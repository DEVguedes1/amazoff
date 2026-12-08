package com.amazoff.amazoff_backend.model;

import java.math.BigDecimal;
import java.util.ArrayList;

/**
 * Implementa a estrutura base da Hash Table de produtos.
 *
 * Utiliza encadeamento separado para tratar colisões.
 */
public class ProdutoHashTable {

    private static final int CAPACIDADE_INICIAL = 16;

    private static final BigDecimal FATOR_CARGA_MAXIMO =
            new BigDecimal("0.75");

    private ArrayList<Bucket> buckets;
    private int capacidade;
    private int tamanho;
    private BigDecimal fatorCarga;

    public ProdutoHashTable() {
        this.capacidade = CAPACIDADE_INICIAL;
        this.tamanho = 0;
        this.fatorCarga = FATOR_CARGA_MAXIMO;
        inicializarBuckets();
    }

    /**
     * Cria os buckets vazios de acordo com a capacidade atual.
     */
    private void inicializarBuckets() {
        this.buckets = new ArrayList<>();

        for (int i = 0; i < capacidade; i++) {
            buckets.add(new Bucket());
        }
    }

    public ArrayList<Bucket> getBuckets() {
        return buckets;
    }

    public int getCapacidade() {
        return capacidade;
    }

    public int getTamanho() {
        return tamanho;
    }

    public BigDecimal getFatorCarga() {
        return fatorCarga;
    }
}