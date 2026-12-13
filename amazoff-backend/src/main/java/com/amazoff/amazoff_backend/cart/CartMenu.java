package com.amazoff.amazoff_backend.cart;

import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.amazoff.amazoff_backend.model.EventoMetricaProduto;
import com.amazoff.amazoff_backend.model.MetricaDiariaProduto;
import com.amazoff.amazoff_backend.service.EventoMetricaService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import com.amazoff.amazoff_backend.model.Endereco;
import com.amazoff.amazoff_backend.model.Produto;
import com.amazoff.amazoff_backend.service.AvaliacaoService;
import com.amazoff.amazoff_backend.service.ClienteService;
import com.amazoff.amazoff_backend.service.ProdutoService;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Scanner;
import java.util.UUID;

@Component
@Profile("carrinho-cli")
public class CartMenu implements CommandLineRunner {

    private final CartService service;
    private final EventoMetricaService metricaService;

    private final ClienteService clientes;
    private final ProdutoService produtos;
    private final AvaliacaoService avaliacoes;
    private String clienteId;

    public CartMenu(CartService service, EventoMetricaService metricaService,
                    ClienteService clientes, ProdutoService produtos, AvaliacaoService avaliacoes) {
        this.service = service;
        this.metricaService = metricaService;
        this.clientes = clientes;
        this.produtos = produtos;
        this.avaliacoes = avaliacoes;
    }

    @Override
    public void run(String... args) {
        Scanner input = new Scanner(System.in);
        while (true) {
            try {
                switch (read(input, "1 MongoDB | 2 Riak (carrinho) | 3 Cassandra | 4 Logout | 0 Sair")) {
                    case "1" -> mongo(input);
                    case "2" -> carrinho(input, autenticado());
                    case "3" -> cassandra(input);
                    case "4" -> clienteId = null;
                    case "0" -> { return; }
                    default -> System.out.println("Opção inválida.");
                }
            } catch (java.util.NoSuchElementException fim) {
                return;
            } catch (ResponseStatusException erro) {
                System.out.println(erro.getReason());
            } catch (RuntimeException erro) {
                System.out.println("Operação interrompida. " + erro.getMessage());
            }
        }
    }

    private String autenticado() {
        if (clienteId == null) throw new IllegalStateException("Entre pelo menu MongoDB > Clientes.");
        return clienteId;
    }

    private String senha(Scanner in) {
        return System.console() == null ? read(in, "Senha (visível neste terminal)")
                : new String(System.console().readPassword("Senha: "));
    }

    private void mongo(Scanner in) {
        switch (read(in, "1 Clientes | 2 Endereços | 3 Produtos | 4 Avaliações | 0 Voltar")) {
            case "1" -> {
                switch (read(in, "1 Cadastrar | 2 Entrar | 3 Perfil | 4 Atualizar")) {
                    case "1" -> System.out.println(clientes.cadastrar(read(in, "Nome"), read(in, "Email"),
                            senha(in), null, List.of()).getId());
                    case "2" -> {
                        clienteId = null;
                        clienteId = clientes.autenticar(read(in, "Email"), senha(in)).getId();
                        System.out.println("Cliente conectado: " + clienteId);
                    }
                    case "3" -> {
                        var c = clientes.buscar(autenticado());
                        System.out.println(c.getId() + " | " + c.getDadosAcesso().get("nome") + " | " + c.getEmail());
                    }
                    case "4" -> {
                        var c = clientes.buscar(autenticado());
                        clientes.atualizar(c.getId(), read(in, "Nome"), read(in, "Email"), null,
                                c.getDadosAcesso().get("foto"), null);
                    }
                    default -> System.out.println("Opção inválida.");
                }
            }
            case "2" -> enderecos(in, autenticado());
            case "3" -> catalogo(in);
            case "4" -> {
                var reviews = switch (read(in, "1 Por produto | 2 Por cliente | 3 Avaliar")) {
                    case "1" -> avaliacoes.listarPorProduto(read(in, "Produto"));
                    case "2" -> avaliacoes.listarPorCliente(read(in, "Cliente"));
                    case "3" -> List.of(avaliacoes.cadastrar(autenticado(), read(in, "Produto"),
                            Double.parseDouble(read(in, "Nota")), read(in, "Comentário")));
                    default -> throw new IllegalArgumentException("Opção inválida.");
                };
                reviews.forEach(r -> System.out.printf("%s | %s | %.1f | %s%n", r.getProdutoId(),
                        r.getAutorId() == null ? "Sem autor registrado" : r.getAutorId(), r.getNota(), r.getComentario()));
            }
            case "0" -> { }
            default -> System.out.println("Opção inválida.");
        }
    }

    private void enderecos(Scanner in, String id) {
        switch (read(in, "1 Listar | 2 Adicionar | 3 Editar | 4 Remover")) {
            case "1" -> clientes.listarEnderecos(id).forEach(e -> System.out.printf("%s | %s, %s | %s | %s%n",
                    e.getId(), e.getRua(), e.getNumero(), e.getCidade(), e.getCodigoPostal()));
            case "2" -> clientes.adicionarEndereco(id, endereco(in));
            case "3" -> clientes.atualizarEndereco(id, read(in, "ID do endereço"), endereco(in));
            case "4" -> clientes.removerEndereco(id, read(in, "ID do endereço"));
            default -> System.out.println("Opção inválida.");
        }
    }

    private Endereco endereco(Scanner in) {
        return new Endereco(read(in, "Rua"), read(in, "Bairro"), read(in, "Cidade"), read(in, "UF"),
                read(in, "País"), read(in, "CEP"), read(in, "Número"), read(in, "Complemento"),
                read(in, "Destinatário"), read(in, "Instruções"), "s".equalsIgnoreCase(read(in, "Padrão? s/n")));
    }

    private Produto produto(Scanner in, boolean novo) {
        return new Produto(read(in, "Nome"), read(in, "Descrição"), new BigDecimal(read(in, "Preço")),
                read(in, "Categoria"), read(in, "Marca"), read(in, "Imagem"),
                novo ? Integer.parseInt(read(in, "Estoque")) : 0);
    }

    private void catalogo(Scanner in) {
        List<Produto> lista = switch (read(in, "1 Listar | 2 Buscar | 3 Cadastrar | 4 Editar | 5 Definir estoque")) {
            case "1" -> produtos.listarTodos();
            case "2" -> List.of(produtos.buscarPorId(read(in, "ID")));
            case "3" -> List.of(produtos.salvar(produto(in, true)));
            case "4" -> List.of(produtos.atualizar(read(in, "ID"), produto(in, false)));
            case "5" -> List.of(produtos.definirEstoque(read(in, "ID"), Integer.parseInt(read(in, "Estoque"))));
            default -> throw new IllegalArgumentException("Opção inválida.");
        };
        lista.forEach(p -> System.out.printf("%s | %s | %s | estoque %d%n",
                p.getId(), p.getNome(), p.getPreco(), p.getEstoque()));
    }

    private void cassandra(Scanner in) {
        switch (read(in, "1 Consultar eventos | 2 Reprocessar eventos | 3 Consultar métricas | 4 Reconstruir métricas")) {
            case "1" -> consultarEventos(in);
            case "2" -> System.out.println("Eventos processados: " + metricaService.reprocessarEventos(
                    read(in, "Produto"), readDate(in, "Início AAAA-MM-DD"), readDate(in, "Fim AAAA-MM-DD")));
            case "3" -> consultarMetricas(in);
            case "4" -> reprocessarMetricas(in);
            default -> System.out.println("Opção inválida.");
        }
    }

    private void carrinho(Scanner in, String id) {
        String opcao = read(in, "1 Consultar | 2 Adicionar | 3 Quantidade | 4 Remover | 5 Seleção | 6 Limpar");
        switch (opcao) {
            case "1" -> consultarCarrinho(id);
            case "2", "3", "4", "5" -> edit(in, id, service.buscar(id), opcao);
            case "6" -> {
                var atual = service.buscar(id);
                if ("s".equalsIgnoreCase(read(in, "Remover todos os itens? s/n")))
                    service.substituir(id, new CartService.Update(atual.id(), atual.versao(), List.of()));
            }
            default -> System.out.println("Opção inválida.");
        }
    }

    private void consultarCarrinho(String client) {
        var current = service.buscar(client);

        System.out.println("Expira em: " + current.expiraEm());

        current.itens().forEach(line ->
                System.out.printf(
                        "[%s] %s | %s x %d | unitário: %s%n",
                        line.selecionado() ? "x" : " ",
                        line.produtoId(),
                        line.nomeProdutoCapturado(),
                        line.quantidade(),
                        line.precoUnitario()
                )
        );

        System.out.println("Total selecionado: " + current.itens().stream().filter(CartService.Line::selecionado)
                .map(i -> i.precoUnitario().multiply(BigDecimal.valueOf(i.quantidade())))
                .reduce(BigDecimal.ZERO, BigDecimal::add));
        if (current.itens().isEmpty()) {
            System.out.println("Carrinho vazio.");
        }
    }

    private void consultarEventos(Scanner input) {
        String produtoId = read(input, "ID do produto");
        LocalDate dia = readDate(input, "Data (AAAA-MM-DD)");

        List<EventoMetricaProduto> eventos =
                metricaService.listar(produtoId, dia);

        System.out.println("\n========== EVENTOS ==========");

        if (eventos.isEmpty()) {
            System.out.println("Nenhum evento encontrado.");
            return;
        }

        eventos.forEach(evento ->
                System.out.printf(
                        "Evento: %s | Operação: %s | Tipo: %s"
                                + " | Quantidade: %d | Data: %s%n",
                        evento.getId(),
                        evento.getOperacaoId(),
                        evento.getTipo(),
                        evento.getQuantidadeUnidades(),
                        evento.getOcorridoEm()
                )
        );

        System.out.println("Total de eventos: " + eventos.size());
    }

    private void consultarMetricas(Scanner input) {
        String produtoId = read(input, "ID do produto");
        LocalDate inicio = readDate(input, "Data inicial (AAAA-MM-DD)");
        LocalDate fim = readDate(input, "Data final (AAAA-MM-DD)");

        List<MetricaDiariaProduto> metricas =
                metricaService.metricas(produtoId, inicio, fim);

        System.out.println("\n========== MÉTRICAS DIÁRIAS ==========");

        if (metricas.isEmpty()) {
            System.out.println("Nenhuma métrica encontrada.");
            return;
        }

        exibirMetricas(metricas);

    }

    private void reprocessarMetricas(Scanner input) {
        String produtoId = read(input, "ID do produto");
        LocalDate inicio = readDate(input, "Data inicial (AAAA-MM-DD)");
        LocalDate fim = readDate(input, "Data final (AAAA-MM-DD)");

        if (fim.isBefore(inicio)) {
            throw new IllegalArgumentException(
                    "A data final não pode ser anterior à inicial."
            );
        }

        long dias = ChronoUnit.DAYS.between(inicio, fim) + 1;

        if (dias > 366) {
            throw new IllegalArgumentException(
                    "O período máximo permitido é de 366 dias."
            );
        }

        List<MetricaDiariaProduto> reconstruidas = new ArrayList<>();

        for (LocalDate dia = inicio;
             !dia.isAfter(fim);
             dia = dia.plusDays(1)) {

            reconstruidas.add(
                    metricaService.reconstruir(produtoId, dia)
            );
        }

        System.out.println(
                "\nMétricas reconstruídas para " + reconstruidas.size()
                        + " dia(s)."
        );

        exibirMetricas(reconstruidas);
    }

    private void exibirMetricas(List<MetricaDiariaProduto> metricas) {
        metricas.forEach(metrica ->
                System.out.printf(
                        "Dia: %s | Visualizações: %d"
                                + " | Adições: %d | Remoções: %d"
                                + " | Agregado em: %s%n",
                        metrica.getDiaUtc(),
                        metrica.getVisualizacoes(),
                        metrica.getAdicoesCarrinho(),
                        metrica.getRemocoesCarrinho(),
                        metrica.getAgregadoEm()
                )
        );
    }

    private void edit(
            Scanner input,
            String client,
            CartService.Snapshot current,
            String option
    ) {
        String product = read(input, "ID do produto");

        var lines = new ArrayList<>(current.itens());

        var existing = lines.stream()
                .filter(line -> line.produtoId().equals(product))
                .findFirst()
                .orElse(null);

        if (existing == null && !"2".equals(option)) {
            System.out.println("Produto ausente do carrinho.");
            return;
        }

        CartService.Update update;

        if ("5".equals(option)) {
            lines.set(lines.indexOf(existing), new CartService.Line(product, existing.quantidade(),
                    existing.precoUnitario(), existing.nomeProdutoCapturado(), !existing.selecionado()));
            update = new CartService.Update(current.id(), current.versao(), lines);
        } else if ("4".equals(option)) {
            lines.remove(existing);

            update = new CartService.Update(
                    current.id(),
                    current.versao(),
                    lines,
                    UUID.randomUUID().toString(),
                    TipoEvento.REMOCAO,
                    product,
                    existing.quantidade()
            );

        } else {
            int quantity = Integer.parseInt(
                    read(input, "Quantidade")
            );

            if (quantity <= 0) {
                throw new IllegalArgumentException();
            }

            Produto cadastro = produtos.buscarPorId(product);
            String name = existing == null ? cadastro.getNome() : existing.nomeProdutoCapturado();
            BigDecimal price = existing == null ? cadastro.getPreco() : existing.precoUnitario();

            if ("2".equals(option) && existing != null) {
                quantity = Math.addExact(
                        existing.quantidade(),
                        quantity
                );
            }

            if (quantity > cadastro.getEstoque()) throw new IllegalArgumentException("Estoque insuficiente.");
            var line = new CartService.Line(
                    product,
                    quantity,
                    price,
                    name,
                    existing == null || existing.selecionado()
            );

            if (existing == null) {
                lines.add(line);
            } else {
                lines.set(lines.indexOf(existing), line);
            }

            long delta = quantity - (existing == null ? 0L : existing.quantidade());
            if (delta == 0) return;
            update = new CartService.Update(current.id(), current.versao(), lines,
                    UUID.randomUUID().toString(), delta > 0 ? TipoEvento.ADICAO : TipoEvento.REMOCAO,
                    product, Math.abs(delta));
        }

        service.substituir(client, update);
        System.out.println("Carrinho atualizado.");
    }

    private LocalDate readDate(Scanner input, String label) {
        return LocalDate.parse(read(input, label));
    }

    private String read(Scanner input, String label) {
        System.out.print(label + ": ");
        return input.nextLine().trim();
    }
}
