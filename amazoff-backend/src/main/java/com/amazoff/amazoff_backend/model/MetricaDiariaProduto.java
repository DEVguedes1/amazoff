package com.amazoff.amazoff_backend.model;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;

public class MetricaDiariaProduto {

    private String produtoId;
    private LocalDate diaUtc;
    private long visualizacoes;
    private long adicoesCarrinho;
    private long remocoesCarrinho;
    private Instant agregadoEm;

    public MetricaDiariaProduto() {
    }

    public MetricaDiariaProduto(String produtoId, LocalDate diaUtc,
                                long visualizacoes,
                                long adicoesCarrinho,
                                long remocoesCarrinho,
                                Instant agregadoEm) {

        this.produtoId = Objects.requireNonNull(produtoId);
        this.diaUtc = Objects.requireNonNull(diaUtc);
        this.visualizacoes = visualizacoes;
        this.adicoesCarrinho = adicoesCarrinho;
        this.remocoesCarrinho = remocoesCarrinho;
        this.agregadoEm = Objects.requireNonNull(agregadoEm);
    }

    public String getProdutoId() { return produtoId; }

    public LocalDate getDiaUtc() { return diaUtc; }

    public long getVisualizacoes() { return visualizacoes; }
    public void setVisualizacoes(long visualizacoes) {
        this.visualizacoes = visualizacoes;
    }

    public long getAdicoesCarrinho() { return adicoesCarrinho; }
    public void setAdicoesCarrinho(long adicoesCarrinho) {
        this.adicoesCarrinho = adicoesCarrinho;
    }

    public long getRemocoesCarrinho() { return remocoesCarrinho; }
    public void setRemocoesCarrinho(long remocoesCarrinho) {
        this.remocoesCarrinho = remocoesCarrinho;
    }

    public Instant getAgregadoEm() { return agregadoEm; }
    public void setAgregadoEm(Instant agregadoEm) {
        this.agregadoEm = Objects.requireNonNull(agregadoEm);
    }
}
