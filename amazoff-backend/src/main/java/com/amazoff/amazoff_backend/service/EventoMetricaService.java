package com.amazoff.amazoff_backend.service;

import com.amazoff.amazoff_backend.exception.RegraNegocioException;
import com.amazoff.amazoff_backend.exception.RecursoNaoEncontradoException;
import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.amazoff.amazoff_backend.model.EventoMetricaProduto;
import com.amazoff.amazoff_backend.model.MetricaDiariaProduto;
import com.amazoff.amazoff_backend.model.Produto;
import com.amazoff.amazoff_backend.repository.CassandraEventoRepository;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

public class EventoMetricaService {
    public record EventResult(EventoMetricaProduto evento, boolean criado) {}
    private final CassandraEventoRepository repository;
    private final ProdutoService produtos;
    private final Object[] partitionLocks = new Object[128];

    public EventoMetricaService(CassandraEventoRepository repository, ProdutoService produtos) {
        this.repository = repository; this.produtos = produtos;
        for (int i = 0; i < partitionLocks.length; i++) partitionLocks[i] = new Object();
    }

    public EventResult registrar(String operacaoId, String produtoId, TipoEvento tipo, Instant ocorridoEm, long quantidadeUnidades) {
        validarUuid(operacaoId, false);
        validarUuid(produtoId, true);
        if (tipo == null || ocorridoEm == null || quantidadeUnidades < 0
                || (tipo != TipoEvento.VISUALIZACAO && quantidadeUnidades == 0)) {
            throw new RegraNegocioException("Dados do evento inválidos.");
        }
        produtos.buscarPorId(produtoId);
        Instant normalized = ocorridoEm.truncatedTo(ChronoUnit.MILLIS);
        LocalDate day = normalized.atZone(ZoneOffset.UTC).toLocalDate();
        EventoMetricaProduto event = new EventoMetricaProduto(operacaoId, produtoId, tipo, normalized, quantidadeUnidades);
        event.setId(operacaoId);
        boolean created = repository.salvarIdempotente(event, day);
        reconstruir(produtoId, day);
        return new EventResult(event, created);
    }

    public List<EventoMetricaProduto> listar(String produtoId, LocalDate day) {
        validarUuid(produtoId, true);
        if (day == null) throw new RegraNegocioException("Dia UTC é obrigatório.");
        return repository.listar(produtoId, day);
    }

    public EventoMetricaProduto buscarPorOperacao(String operacaoId) {
        validarUuid(operacaoId, false);
        EventoMetricaProduto evento = repository.buscarPorOperacao(UUID.fromString(operacaoId));
        if (evento == null) throw new RecursoNaoEncontradoException("Evento não encontrado para a operação: " + operacaoId);
        return evento;
    }

    public List<MetricaDiariaProduto> metricas(String produtoId, LocalDate start, LocalDate end) {
        validarUuid(produtoId, true);
        produtos.buscarPorId(produtoId);
        if (start == null || end == null || end.isBefore(start) || ChronoUnit.DAYS.between(start, end) > 365) {
            throw new RegraNegocioException("Informe um intervalo de até 366 dias válido.");
        }
        java.util.ArrayList<MetricaDiariaProduto> result = new java.util.ArrayList<>();
        for (LocalDate day = start; !day.isAfter(end); day = day.plusDays(1)) {
            MetricaDiariaProduto metric = repository.buscarMetrica(produtoId, day);
            if (metric != null) result.add(metric);
        }
        return result;
    }

    // Reaplica a projeção dos eventos originais, sem criar novos eventos.
    public long reprocessarEventos(String produtoId, LocalDate inicio, LocalDate fim) {
        validarUuid(produtoId, true);
        if (inicio == null || fim == null || fim.isBefore(inicio) || ChronoUnit.DAYS.between(inicio, fim) > 365)
            throw new RegraNegocioException("Informe um intervalo válido de até 366 dias.");
        produtos.buscarPorId(produtoId);
        long total = 0;
        for (long i = 0; i <= ChronoUnit.DAYS.between(inicio, fim); i++) {
            var dia = reconstruir(produtoId, inicio.plusDays(i));
            total += dia.getVisualizacoes() + dia.getAdicoesCarrinho() + dia.getRemocoesCarrinho();
        }
        return total;
    }

    public MetricaDiariaProduto reconstruir(String produtoId, LocalDate dia) {
        validarUuid(produtoId, true);
        if (dia == null) throw new RegraNegocioException("Dia UTC é obrigatório.");
        int indiceTrava = Math.floorMod(
                (produtoId + ":" + dia).hashCode(),
                partitionLocks.length
        );

        synchronized (partitionLocks[indiceTrava]) {
            List<EventoMetricaProduto> eventos = repository.listar(produtoId, dia);

            long visualizacoes = eventos.stream()
                    .filter(evento -> evento.getTipo() == TipoEvento.VISUALIZACAO)
                    .count();

            long adicoes = eventos.stream()
                    .filter(evento -> evento.getTipo() == TipoEvento.ADICAO)
                    .count();

            long remocoes = eventos.stream()
                    .filter(evento -> evento.getTipo() == TipoEvento.REMOCAO)
                    .count();

            MetricaDiariaProduto metrica = new MetricaDiariaProduto(
                    produtoId,
                    dia,
                    visualizacoes,
                    adicoes,
                    remocoes,
                    Instant.now()
            );

            repository.substituirMetrica(metrica);
            return metrica;
        }
    }

    public void reconciliarParticoesRecentes() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate first = today.minusDays(29);
        try {
            for (Produto produto : produtos.listarTodos()) {
                for (LocalDate day = first; !day.isAfter(today); day = day.plusDays(1)) reconstruir(produto.getId(), day);
            }
        } catch (RuntimeException exception) {
            System.getLogger(getClass().getName()).log(System.Logger.Level.WARNING,
                    "Não foi possível reconciliar projeções Cassandra neste ciclo.", exception);
        }
    }

    private void validarUuid(String value, boolean product) {
        if (value == null) throw new RegraNegocioException(product ? "produtoId é obrigatório." : "operacaoId é obrigatório.");
        try {
            UUID uuid = UUID.fromString(value);
            if (!uuid.toString().equals(value) || (product && (uuid.version() != 7 || uuid.variant() != 2))) throw new IllegalArgumentException();
        } catch (IllegalArgumentException exception) {
            throw new RegraNegocioException(product ? "produtoId deve ser um UUID v7 canônico." : "operacaoId deve ser um UUID válido canônico.");
        }
    }
}
