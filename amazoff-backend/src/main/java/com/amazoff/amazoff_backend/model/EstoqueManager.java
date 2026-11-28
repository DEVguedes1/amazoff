package com.amazoff.amazoff_backend.model;

public class EstoqueManager {
    private BuscaBinaria buscaBinaria;
    private ProdutoHashTable produtoHashTable;
    private int limiteEstoqueBaixo;

    public EstoqueManager() {
    }

    public EstoqueManager(BuscaBinaria buscaBinaria, ProdutoHashTable produtoHashTable, int limiteEstoqueBaixo) {
        this.buscaBinaria = buscaBinaria;
        this.produtoHashTable = produtoHashTable;
        this.limiteEstoqueBaixo = limiteEstoqueBaixo;
    }

    public BuscaBinaria getBuscaBinaria() {
        return buscaBinaria;
    }

    public void setBuscaBinaria(BuscaBinaria buscaBinaria) {
        this.buscaBinaria = buscaBinaria;
    }

    public ProdutoHashTable getProdutoHashTable() {
        return produtoHashTable;
    }

    public void setProdutoHashTable(ProdutoHashTable produtoHashTable) {
        this.produtoHashTable = produtoHashTable;
    }

    public int getLimiteEstoqueBaixo() {
        return limiteEstoqueBaixo;
    }

    public void setLimiteEstoqueBaixo(int limiteEstoqueBaixo) {
        this.limiteEstoqueBaixo = limiteEstoqueBaixo;
    }
}
