package com.amazoff.amazoff_backend.model;

import java.time.Instant;
import java.time.LocalDate;

public class MetricaDiariaProduto {
    private Produto produto;
    private LocalDate dataUTC;
    private Long vizualizacoes;
    //quantidade de vezes que o produto foi adicionado ao carrinho.
    private Long AddCarrinhos;
    //quantidade de vezes que o produto foi removido ao carrinho.
    private Long removeCarrinhos;
    private Instant agregadoEm;

    public MetricaDiariaProduto() {
    }

    public MetricaDiariaProduto(Produto produto, LocalDate dataUTC, Long vizualizacoes, Long addCarrinhos, Long removeCarrinhos, Instant agregadoEm) {
        this.produto = produto;
        this.dataUTC = dataUTC;
        this.vizualizacoes = vizualizacoes;
        AddCarrinhos = addCarrinhos;
        this.removeCarrinhos = removeCarrinhos;
        this.agregadoEm = agregadoEm;
    }

    public Produto getProduto() {
        return produto;
    }

    public void setProduto(Produto produto) {
        this.produto = produto;
    }

    public LocalDate getDataUTC() {
        return dataUTC;
    }

    public void setDataUTC(LocalDate dataUTC) {
        this.dataUTC = dataUTC;
    }

    public Long getVizualizacoes() {
        return vizualizacoes;
    }

    public void setVizualizacoes(Long vizualizacoes) {
        this.vizualizacoes = vizualizacoes;
    }

    public Long getAddCarrinhos() {
        return AddCarrinhos;
    }

    public void setAddCarrinhos(Long addCarrinhos) {
        AddCarrinhos = addCarrinhos;
    }

    public Long getRemoveCarrinhos() {
        return removeCarrinhos;
    }

    public void setRemoveCarrinhos(Long removeCarrinhos) {
        this.removeCarrinhos = removeCarrinhos;
    }

    public Instant getAgregadoEm() {
        return agregadoEm;
    }

    public void setAgregadoEm(Instant agregadoEm) {
        this.agregadoEm = agregadoEm;
    }
}
