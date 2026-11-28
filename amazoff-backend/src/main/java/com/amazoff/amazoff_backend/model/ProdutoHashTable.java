package com.amazoff.amazoff_backend.model;

import java.math.BigDecimal;
import java.util.ArrayList;

public class ProdutoHashTable {
    private ArrayList<Bucket> buckets;
    private int capacidade;
    private int tamanho;
    private BigDecimal fatorCarga;

    public ProdutoHashTable() {
    }

    public ProdutoHashTable(ArrayList<Bucket> buckets, int capacidade, int tamanho, BigDecimal fatorCarga) {
        this.buckets = buckets;
        this.capacidade = capacidade;
        this.tamanho = tamanho;
        this.fatorCarga = fatorCarga;
    }

    public ArrayList<Bucket> getBuckets() {
        return buckets;
    }

    public void setBuckets(ArrayList<Bucket> buckets) {
        this.buckets = buckets;
    }

    public int getCapacidade() {
        return capacidade;
    }

    public void setCapacidade(int capacidade) {
        this.capacidade = capacidade;
    }

    public int getTamanho() {
        return tamanho;
    }

    public void setTamanho(int tamanho) {
        this.tamanho = tamanho;
    }

    public BigDecimal getFatorCarga() {
        return fatorCarga;
    }

    public void setFatorCarga(BigDecimal fatorCarga) {
        this.fatorCarga = fatorCarga;
    }
}
