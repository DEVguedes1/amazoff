package com.amazoff.amazoff_backend.model;

import com.github.f4b6a3.uuid.UuidCreator;

import java.math.BigDecimal;
import java.util.Objects;

public class ItemCarrinho {

    private String id;
    private String produtoId;
    private int quantidade;
    private BigDecimal precoUnitario;
    private String nomeProdutoCapturado;
    private boolean selecionado = true;

    public ItemCarrinho() {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
    }

    public ItemCarrinho(String produtoId, int quantidade,
                        BigDecimal precoUnitario,
                        String nomeProdutoCapturado) {

        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.produtoId = Objects.requireNonNull(produtoId);
        setQuantidade(quantidade);
        setPrecoUnitario(precoUnitario);
        this.nomeProdutoCapturado =
                Objects.requireNonNull(nomeProdutoCapturado);
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public boolean isSelecionado() { return selecionado; }
    public void setSelecionado(boolean selecionado) { this.selecionado = selecionado; }

    public String getProdutoId() { return produtoId; }
    public void setProdutoId(String produtoId) {
        this.produtoId = Objects.requireNonNull(produtoId);
    }

    public int getQuantidade() { return quantidade; }
    public void setQuantidade(int quantidade) {
        if (quantidade <= 0) {
            throw new IllegalArgumentException(
                    "A quantidade deve ser maior que zero.");
        }
        this.quantidade = quantidade;
    }

    public BigDecimal getPrecoUnitario() { return precoUnitario; }
    public void setPrecoUnitario(BigDecimal precoUnitario) {
        Objects.requireNonNull(precoUnitario);

        if (precoUnitario.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException(
                    "O preço não pode ser negativo.");
        }

        this.precoUnitario = precoUnitario;
    }

    public String getNomeProdutoCapturado() {
        return nomeProdutoCapturado;
    }

    public void setNomeProdutoCapturado(String nomeProdutoCapturado) {
        this.nomeProdutoCapturado =
                Objects.requireNonNull(nomeProdutoCapturado);
    }
}
