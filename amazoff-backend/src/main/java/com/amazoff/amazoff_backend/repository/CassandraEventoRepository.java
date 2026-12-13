package com.amazoff.amazoff_backend.repository;

import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.amazoff.amazoff_backend.model.EventoMetricaProduto;
import com.amazoff.amazoff_backend.model.MetricaDiariaProduto;
import com.amazoff.amazoff_backend.exception.ConflitoException;
import com.amazoff.amazoff_backend.exception.InfraestruturaException;
import com.datastax.oss.driver.api.core.CqlSession;
import com.datastax.oss.driver.api.core.CqlSessionBuilder;
import com.datastax.oss.driver.api.core.cql.Row;
import com.datastax.oss.driver.api.core.type.codec.ExtraTypeCodecs;
import com.datastax.oss.driver.api.core.CqlIdentifier;

import java.net.InetSocketAddress;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public class CassandraEventoRepository implements AutoCloseable {
    private final String host;
    private final int port;
    private final String localDatacenter;
    private volatile CqlSession sessao;

    public CassandraEventoRepository(String contactPoint, String localDatacenter) {
        String[] partes = contactPoint.split(":", 2);
        this.host = partes[0]; this.port = partes.length == 2 ? Integer.parseInt(partes[1]) : 9042;
        this.localDatacenter = localDatacenter;
    }

    public synchronized boolean salvarIdempotente(EventoMetricaProduto event, LocalDate day) {
        CqlSession sessaoAtual = obterSessao();
        UUID operationId = UUID.fromString(event.getOperacaoId());
        var applied = sessaoAtual.execute("INSERT INTO eventos_por_operacao (operacao_id, produto_id, dia_utc, ocorrido_em, tipo, quantidade_unidades) VALUES (?, ?, ?, ?, ?, ?) IF NOT EXISTS",
                operationId, event.getProdutoId(), day, event.getOcorridoEm(), event.getTipo().name(), event.getQuantidadeUnidades());
        Row existing = null;
        boolean inserido = applied.wasApplied();
        if (!inserido) {
            existing = sessaoAtual.execute("SELECT produto_id, dia_utc, ocorrido_em, tipo, quantidade_unidades FROM eventos_por_operacao WHERE operacao_id = ?", operationId).one();
            if (existing == null) throw unavailable("O Cassandra não retornou a operação condicional já existente.", null);
            boolean same = event.getProdutoId().equals(existing.getString("produto_id"))
                    && day.equals(existing.getLocalDate("dia_utc"))
                    && event.getOcorridoEm().equals(existing.getInstant("ocorrido_em"))
                    && event.getTipo().name().equals(existing.getString("tipo"))
                    && event.getQuantidadeUnidades() == existing.getLong("quantidade_unidades");
            if (!same) throw new ConflitoException("Este operacaoId já foi usado com conteúdo diferente.");
        }
        sessaoAtual.execute("INSERT INTO eventos_produto (produto_id, dia_utc, ocorrido_em, operacao_id, evento_id, tipo, quantidade_unidades) VALUES (?, ?, ?, ?, ?, ?, ?)",
                event.getProdutoId(), day, event.getOcorridoEm(), operationId, event.getId(), event.getTipo().name(), event.getQuantidadeUnidades());
        return inserido;
    }

    public List<EventoMetricaProduto> listar(String produtoId, LocalDate day) {
        List<EventoMetricaProduto> events = new ArrayList<>();
        for (Row row : obterSessao().execute("SELECT evento_id, operacao_id, produto_id, tipo, ocorrido_em, quantidade_unidades FROM eventos_produto WHERE produto_id = ? AND dia_utc = ?",
                produtoId, day)) {
            EventoMetricaProduto event = new EventoMetricaProduto(row.getUuid("operacao_id").toString(), row.getString("produto_id"),
                    TipoEvento.valueOf(row.getString("tipo")), row.getInstant("ocorrido_em"), row.getLong("quantidade_unidades"));
            event.setId(row.getString("evento_id")); events.add(event);
        }
        return events;
    }

    public EventoMetricaProduto buscarPorOperacao(UUID operationId) {
        Row row = obterSessao().execute("SELECT produto_id, tipo, ocorrido_em, quantidade_unidades FROM eventos_por_operacao WHERE operacao_id = ?", operationId).one();
        if (row == null) return null;
        EventoMetricaProduto event = new EventoMetricaProduto(operationId.toString(), row.getString("produto_id"),
                TipoEvento.valueOf(row.getString("tipo")), row.getInstant("ocorrido_em"),
                row.getLong("quantidade_unidades"));
        event.setId(operationId.toString());
        return event;
    }

    public void substituirMetrica(MetricaDiariaProduto metric) {
        LocalDate day = metric.getDiaUtc();
        String month = String.format("%04d-%02d", day.getYear(), day.getMonthValue());
        obterSessao().execute("INSERT INTO metricas_diarias_produto (produto_id, mes_utc, dia_utc, visualizacoes, adicoes_carrinho, remocoes_carrinho, agregado_em) VALUES (?, ?, ?, ?, ?, ?, ?)",
                metric.getProdutoId(), month, day, metric.getVisualizacoes(), metric.getAdicoesCarrinho(), metric.getRemocoesCarrinho(), metric.getAgregadoEm());
    }

    public MetricaDiariaProduto buscarMetrica(String produtoId, LocalDate day) {
        String month = String.format("%04d-%02d", day.getYear(), day.getMonthValue());
        Row row = obterSessao().execute("SELECT visualizacoes, adicoes_carrinho, remocoes_carrinho, agregado_em FROM metricas_diarias_produto WHERE produto_id = ? AND mes_utc = ? AND dia_utc = ?",
                produtoId, month, day).one();
        if (row == null) return null;
        return new MetricaDiariaProduto(produtoId, day, row.getLong("visualizacoes"), row.getLong("adicoes_carrinho"),
                row.getLong("remocoes_carrinho"), row.getInstant("agregado_em"));
    }

    public synchronized CqlSession obterSessao() {
        if (sessao != null) return sessao;
        try {
            CqlSessionBuilder builder = CqlSession.builder().addContactPoint(new InetSocketAddress(host, port))
                    .withLocalDatacenter(localDatacenter);
            CqlSession inicializacao = builder.build();
            inicializacao.execute("CREATE KEYSPACE IF NOT EXISTS amazoff WITH replication = {'class':'SimpleStrategy','replication_factor':1}");
            inicializacao.close();
            sessao = builder.withKeyspace(CqlIdentifier.fromCql("amazoff")).build();
            sessao.execute("CREATE TABLE IF NOT EXISTS eventos_por_operacao (operacao_id uuid PRIMARY KEY, produto_id text, dia_utc date, ocorrido_em timestamp, tipo text, quantidade_unidades bigint)");
            sessao.execute("CREATE TABLE IF NOT EXISTS eventos_produto (produto_id text, dia_utc date, ocorrido_em timestamp, operacao_id uuid, evento_id text, tipo text, quantidade_unidades bigint, PRIMARY KEY ((produto_id, dia_utc), operacao_id))");
            sessao.execute("CREATE TABLE IF NOT EXISTS metricas_diarias_produto (produto_id text, mes_utc text, dia_utc date, visualizacoes bigint, adicoes_carrinho bigint, remocoes_carrinho bigint, agregado_em timestamp, PRIMARY KEY ((produto_id, mes_utc), dia_utc)) WITH CLUSTERING ORDER BY (dia_utc DESC)");
            return sessao;
        } catch (RuntimeException exception) {
            throw unavailable("Cassandra indisponível ou sem configuração compatível.", exception);
        }
    }

    @Override public void close() { if (sessao != null) sessao.close(); }

    private InfraestruturaException unavailable(String message, Throwable cause) {
        return cause == null ? new InfraestruturaException(message)
                : new InfraestruturaException(message, cause);
    }
}
