package com.amazoff.amazoff_backend.model;

import java.math.BigDecimal;

public class itemCarrinho {
    private Long id;
    private Produto produto;
    private int quantidade;
    private BigDecimal precoUnitario;
    private String VisaoGeralProduto;

    public itemCarrinho() {
    }

    public itemCarrinho(Produto produto, int quantidade, BigDecimal precoUnitario, String visaoGeralProduto) {
        this.produto = produto;
        this.quantidade = quantidade;
        this.precoUnitario = precoUnitario;
        VisaoGeralProduto = visaoGeralProduto;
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

    public int getQuantidade() {
        return quantidade;
    }

    public void setQuantidade(int quantidade) {
        this.quantidade = quantidade;
    }

    public BigDecimal getPrecoUnitario() {
        return precoUnitario;
    }

    public void setPrecoUnitario(BigDecimal precoUnitario) {
        this.precoUnitario = precoUnitario;
    }

    public String getVisaoGeralProduto() {
        return VisaoGeralProduto;
    }

    public void setVisaoGeralProduto(String visaoGeralProduto) {
        VisaoGeralProduto = visaoGeralProduto;
    }
}
