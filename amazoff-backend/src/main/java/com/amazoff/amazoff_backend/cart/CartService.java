package com.amazoff.amazoff_backend.cart;

import com.amazoff.amazoff_backend.model.Carrinho;
import com.amazoff.amazoff_backend.model.Enum.Status;
import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.amazoff.amazoff_backend.model.ItemCarrinho;
import com.amazoff.amazoff_backend.service.EventoMetricaService;
import com.amazoff.amazoff_backend.service.ProdutoService;
import com.amazoff.amazoff_backend.exception.ConflitoException;
import com.amazoff.amazoff_backend.exception.InfraestruturaException;
import com.amazoff.amazoff_backend.exception.RegraNegocioException;
import com.amazoff.amazoff_backend.exception.OperacaoParcialException;
import com.amazoff.amazoff_backend.model.Produto;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.IntStream;

public class CartService {
    private static final Duration TTL = Duration.ofHours(48);

    private final RiakCartRepository repositorio;
    private final EventoMetricaService eventoMetricaService;
    private final ProdutoService produtoService;
    private final Clock clock = Clock.systemUTC();
    private final List<Object> locks =
            IntStream.range(0, 64).mapToObj(i -> new Object()).toList();

    // Mantém compatibilidade com os testes e usos sem Cassandra.
    public CartService(RiakCartRepository repositorio) {
        this(repositorio, null, null);
    }

    public CartService(RiakCartRepository repositorio,
                       EventoMetricaService eventoMetricaService) {
        this(repositorio, eventoMetricaService, null);
    }

    public CartService(RiakCartRepository repositorio, EventoMetricaService eventoMetricaService,
                       ProdutoService produtoService) {
        this.repositorio = repositorio;
        this.eventoMetricaService = eventoMetricaService;
        this.produtoService = produtoService;
    }

    public record Line(String produtoId, int quantidade, BigDecimal precoUnitario,
                       String nomeProdutoCapturado, boolean selecionado) {}

    public record Snapshot(String id, long versao, Instant expiraEm, List<Line> itens) {}

    public record Update(
            String id,
            long versao,
            List<Line> itens,
            String operacaoId,
            TipoEvento tipoEvento,
            String produtoId,
            long quantidadeUnidades
    ) {
        // Compatibilidade com o formato anterior do carrinho.
        public Update(String id, long versao, List<Line> itens) {
            this(id, versao, itens, null, null, null, 0);
        }
    }

    public Snapshot buscar(String clienteId) {
        validarChave(clienteId);
        synchronized (locks.get(Math.floorMod(clienteId.hashCode(), locks.size()))) {
            var armazenado = repositorio.buscar(clienteId);
            processarEventosPendentes(clienteId, armazenado.carrinho());
            return criarResumo(ativo(repositorio.buscar(clienteId).carrinho(), clock.instant()));
        }
    }

    public Snapshot substituir(String clienteId, Update update) {
        validarChave(clienteId);

        if (update == null) {
            throw new RegraNegocioException("Atualização inválida.");
        }

        validarItens(update.itens());
        validarEvento(update);

        synchronized (locks.get(Math.floorMod(clienteId.hashCode(), locks.size()))) {
            var armazenado = repositorio.buscar(clienteId);
            processarEventosPendentes(clienteId, armazenado.carrinho());
            armazenado = repositorio.buscar(clienteId);
            Instant agora = clock.instant();

            Carrinho carrinho = ativo(armazenado.carrinho(), agora);
            Snapshot atual = criarResumo(carrinho);

            if (!Objects.equals(atual.id(), update.id())
                    || atual.versao() != update.versao()) {
                throw new ConflitoException("O carrinho mudou ou expirou. Confira os itens e tente novamente.");
            }

            if (atual.itens().equals(update.itens())) {
                return atual;
            }

            if (carrinho == null) {
                carrinho = new Carrinho(
                        clienteId,
                        agora.plus(TTL),
                        Status.ATIVO
                );
                carrinho.setCriadoEm(agora);
            }

            Carrinho destino = carrinho;

            var itens = update.itens().stream().map(linha -> {
                var item = destino.getItens().stream()
                        .filter(anterior ->
                                anterior.getProdutoId().equals(linha.produtoId()))
                        .findFirst()
                        .orElseGet(() -> {
                            Line capturada = capturarProduto(linha);
                            return new ItemCarrinho(capturada.produtoId(), capturada.quantidade(),
                                    capturada.precoUnitario(), capturada.nomeProdutoCapturado());
                        });

                item.setQuantidade(linha.quantidade());
                item.setSelecionado(linha.selecionado());
                return item;
            }).toList();

            carrinho.setItens(itens);
            carrinho.setAtualizadoEm(agora);
            carrinho.setVersao(carrinho.getVersao() + 1);

            if (update.tipoEvento() != null) {
                if (eventoMetricaService == null) throw new InfraestruturaException("Serviço de métricas Cassandra não configurado.");
                Instant instanteEvento = agora;
                var eventoPendente = new com.amazoff.amazoff_backend.model.EventoMetricaProduto(
                        update.operacaoId(), update.produtoId(), update.tipoEvento(), instanteEvento,
                        update.quantidadeUnidades());
                eventoPendente.setId(update.operacaoId());
                var pendentes = new java.util.ArrayList<>(carrinho.getEventosPendentesMetricas());
                pendentes.add(eventoPendente);
                carrinho.setEventosPendentesMetricas(pendentes);
            }

            // Carrinho e outbox são gravados juntos no Riak antes de chamar Cassandra.
            repositorio.salvar(carrinho, armazenado.relogioVetorial());
            processarEventosPendentes(clienteId, carrinho);
            return criarResumo(ativo(repositorio.buscar(clienteId).carrinho(), clock.instant()));
        }
    }

    private void processarEventosPendentes(String clienteId, Carrinho carrinho) {
        if (carrinho == null || carrinho.getEventosPendentesMetricas() == null
                || carrinho.getEventosPendentesMetricas().isEmpty()) return;
        if (eventoMetricaService == null) throw new InfraestruturaException("Há eventos pendentes, mas Cassandra não está configurado.");
        try {
            for (var evento : carrinho.getEventosPendentesMetricas()) {
                eventoMetricaService.registrar(evento.getOperacaoId(), evento.getProdutoId(), evento.getTipo(),
                        evento.getOcorridoEm(), evento.getQuantidadeUnidades());
            }
        } catch (RuntimeException falha) {
            throw new OperacaoParcialException("Carrinho foi persistido no Riak; evento Cassandra permanece pendente e será repetido no próximo acesso.", falha);
        }
        carrinho.setEventosPendentesMetricas(List.of());
        var estadoAtual = repositorio.buscar(clienteId);
        repositorio.salvar(carrinho, estadoAtual.relogioVetorial());
    }

    private Line capturarProduto(Line linha) {
        if (produtoService == null) return linha;
        Produto produto = produtoService.buscarPorId(linha.produtoId());
        if (produto.getPreco() == null || produto.getPreco().signum() < 0) {
            throw new RegraNegocioException("Produto sem preço válido para inclusão no carrinho.");
        }
        return new Line(linha.produtoId(), linha.quantidade(), produto.getPreco(), produto.getNome(), linha.selecionado());
    }

    private void validarEvento(Update update) {
        boolean possuiMetadados = update.operacaoId() != null
                || update.tipoEvento() != null
                || update.produtoId() != null
                || update.quantidadeUnidades() != 0;

        if (!possuiMetadados) {
            return;
        }

        if (update.operacaoId() == null
                || update.tipoEvento() == null
                || update.produtoId() == null
                || update.quantidadeUnidades() <= 0
                || (update.tipoEvento() != TipoEvento.ADICAO
                && update.tipoEvento() != TipoEvento.REMOCAO)
                || !uuidProdutoCanonico(update.produtoId())) {
            throw new RegraNegocioException("Dados da operação de métricas inválidos.");
        }

        try {
            UUID.fromString(update.operacaoId());
        } catch (IllegalArgumentException exception) {
            throw new RegraNegocioException("Identificador da operação inválido.");
        }
    }

    private Carrinho ativo(Carrinho carrinho, Instant agora) {
        return carrinho != null
                && carrinho.getStatus() == Status.ATIVO
                && carrinho.getExpiraEm().isAfter(agora)
                ? carrinho : null;
    }

    private Snapshot criarResumo(Carrinho carrinho) {
        if (carrinho == null) {
            return new Snapshot(null, 0, null, List.of());
        }

        return new Snapshot(
                carrinho.getId(),
                carrinho.getVersao(),
                carrinho.getExpiraEm(),
                carrinho.getItens().stream()
                        .map(item -> new Line(
                                item.getProdutoId(),
                                item.getQuantidade(),
                                item.getPrecoUnitario(),
                                item.getNomeProdutoCapturado(),
                                item.isSelecionado()
                        )).toList()
        );
    }

    private void validarChave(String chave) {
        if (chave == null || !chave.matches("[A-Za-z0-9_-]{1,80}")) {
            throw new RegraNegocioException("Identificador de cliente inválido.");
        }
    }

    private void validarItens(List<Line> itens) {
        if (itens == null || itens.size() > 200) {
            throw new RegraNegocioException("O carrinho aceita até 200 produtos distintos.");
        }

        var identificadores = new HashSet<String>();

        for (Line item : itens) {
            if (item == null
                    || item.produtoId() == null
                    || item.produtoId().isBlank()
                    || item.produtoId().length() > 80
                    || !identificadores.add(item.produtoId())
                    || !uuidProdutoCanonico(item.produtoId())
                    || item.quantidade() <= 0
                    || item.precoUnitario() == null
                    || item.precoUnitario().signum() < 0
                    || item.precoUnitario().compareTo(
                    new BigDecimal("999999999.99")) > 0
                    || item.precoUnitario().stripTrailingZeros().scale() > 2
                    || item.nomeProdutoCapturado() == null
                    || item.nomeProdutoCapturado().isBlank()
                    || item.nomeProdutoCapturado().length() > 300) {
                throw new RegraNegocioException("Item, quantidade ou preço inválido.");
            }
        }
    }

    private boolean uuidProdutoCanonico(String id) {
        try {
            UUID uuid = UUID.fromString(id);
            return uuid.version() == 7
                    && uuid.variant() == 2
                    && uuid.toString().equals(id);
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }
}
