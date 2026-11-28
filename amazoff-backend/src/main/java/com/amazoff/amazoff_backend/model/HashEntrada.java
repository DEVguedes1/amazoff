package com.amazoff.amazoff_backend.model;

public class HashEntrada {
    private String chave;
    private Produto valor;
    private HashEntrada proximo;

    public HashEntrada() {
    }

    public HashEntrada(String chave, Produto valor, HashEntrada proximo) {
        this.chave = chave;
        this.valor = valor;
        this.proximo = proximo;
    }

    public String getChave() {
        return chave;
    }

    public void setChave(String chave) {
        this.chave = chave;
    }

    public Produto getValor() {
        return valor;
    }

    public void setValor(Produto valor) {
        this.valor = valor;
    }

    public HashEntrada getProximo() {
        return proximo;
    }

    public void setProximo(HashEntrada proximo) {
        this.proximo = proximo;
    }
}
