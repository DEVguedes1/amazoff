package com.amazoff.amazoff_backend.model;

public class Bucket {
    private String id;
    private Produto produto;
    private HashEntrada proximo;

    public Bucket() {
        this.id = produto.getId();
    }

    public Bucket(Produto produto, HashEntrada proximo) {
        this.id = produto.getId();
        this.produto = produto;
        this.proximo = proximo;
    }

    public String getId() {
        return id;
    }

    public Produto getProduto() {
        return produto;
    }

    public void setProduto(Produto produto) {
        this.produto = produto;
        this.id = produto.getId();
    }

    public HashEntrada getProximo() {
        return proximo;
    }

    public void setProximo(HashEntrada proximo) {
        this.proximo = proximo;
    }
}
