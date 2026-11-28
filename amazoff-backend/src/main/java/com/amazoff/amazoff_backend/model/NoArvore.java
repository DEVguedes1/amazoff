package com.amazoff.amazoff_backend.model;

public class NoArvore {
    private Produto produto;
    private NoArvore esquerda;
    private NoArvore direita;

    public NoArvore() {
    }

    public NoArvore(Produto produto, NoArvore esquerda, NoArvore direita) {
        this.produto = produto;
        this.esquerda = esquerda;
        this.direita = direita;
    }

    public Produto getProduto() {
        return produto;
    }

    public void setProduto(Produto produto) {
        this.produto = produto;
    }

    public NoArvore getEsquerda() {
        return esquerda;
    }

    public void setEsquerda(NoArvore esquerda) {
        this.esquerda = esquerda;
    }

    public NoArvore getDireita() {
        return direita;
    }

    public void setDireita(NoArvore direita) {
        this.direita = direita;
    }
}
