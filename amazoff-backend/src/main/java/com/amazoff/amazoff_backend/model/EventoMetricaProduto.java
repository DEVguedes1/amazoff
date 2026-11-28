package com.amazoff.amazoff_backend.model;

import java.time.Instant;

public class EventoMetricaProduto {
    private Long id;
    private Produto produto;
    private TipoEvento tipoEvento;
    private Instant ocorreuEm;
    private int quantidade;
    private Instant inicioJanela;

    public EventoMetricaProduto() {
    }

    public EventoMetricaProduto(Produto produto, TipoEvento tipoEvento, Instant ocorreuEm,
                                int quantidade, Instant inicioJanela) {
        this.produto = produto;
        this.tipoEvento = tipoEvento;
        this.ocorreuEm = ocorreuEm;
        this.quantidade = quantidade;
        this.inicioJanela = inicioJanela;
    }

    public Long getId() {
        return id;
    }

    public Produto getProduto() {
        return produto;
    }

    public void setProduto(Produto produto) {
        this.produto = produto;
    }

    public TipoEvento getTipoEvento() {
        return tipoEvento;
    }

    public void setTipoEvento(TipoEvento tipoEvento) {
        this.tipoEvento = tipoEvento;
    }

    public Instant getOcorreuEm() {
        return ocorreuEm;
    }

    public void setOcorreuEm(Instant ocorreuEm) {
        this.ocorreuEm = ocorreuEm;
    }

    public int getQuantidade() {
        return quantidade;
    }

    public void setQuantidade(int quantidade) {
        this.quantidade = quantidade;
    }

    public Instant getInicioJanela() {
        return inicioJanela;
    }

    public void setInicioJanela(Instant inicioJanela) {
        this.inicioJanela = inicioJanela;
    }
}
