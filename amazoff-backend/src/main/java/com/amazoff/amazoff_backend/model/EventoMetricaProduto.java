package com.amazoff.amazoff_backend.model;

import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.github.f4b6a3.uuid.UuidCreator;

import java.time.Instant;
import java.util.Objects;

public class EventoMetricaProduto {

    private String id;
    private String operacaoId;
    private String produtoId;
    private TipoEvento tipo;
    private Instant ocorridoEm;
    private long quantidadeUnidades;

    public EventoMetricaProduto() {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
    }

    public EventoMetricaProduto(String operacaoId, String produtoId,
                                TipoEvento tipo, Instant ocorridoEm,
                                long quantidadeUnidades) {

        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.operacaoId = Objects.requireNonNull(operacaoId);
        this.produtoId = Objects.requireNonNull(produtoId);
        this.tipo = Objects.requireNonNull(tipo);
        this.ocorridoEm = Objects.requireNonNull(ocorridoEm);

        if (quantidadeUnidades < 0) {
            throw new IllegalArgumentException(
                    "A quantidade de unidades não pode ser negativa.");
        }

        this.quantidadeUnidades = quantidadeUnidades;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOperacaoId() { return operacaoId; }
    public void setOperacaoId(String operacaoId) {
        this.operacaoId = Objects.requireNonNull(operacaoId);
    }

    public String getProdutoId() { return produtoId; }
    public void setProdutoId(String produtoId) {
        this.produtoId = Objects.requireNonNull(produtoId);
    }

    public TipoEvento getTipo() { return tipo; }
    public void setTipo(TipoEvento tipo) {
        this.tipo = Objects.requireNonNull(tipo);
    }

    public Instant getOcorridoEm() { return ocorridoEm; }
    public void setOcorridoEm(Instant ocorridoEm) {
        this.ocorridoEm = Objects.requireNonNull(ocorridoEm);
    }

    public long getQuantidadeUnidades() {
        return quantidadeUnidades;
    }

    public void setQuantidadeUnidades(long quantidadeUnidades) {
        if (quantidadeUnidades < 0) {
            throw new IllegalArgumentException(
                    "A quantidade de unidades não pode ser negativa.");
        }
        this.quantidadeUnidades = quantidadeUnidades;
    }
}
