package com.amazoff.amazoff_backend.model;

public class BuscaBinaria {
    private NoArvore raiz;
    private int tamanho;

    public BuscaBinaria() {
    }

    public BuscaBinaria(NoArvore raiz, int tamanho) {
        this.raiz = raiz;
        this.tamanho = tamanho;
    }

    public NoArvore getRaiz() {
        return raiz;
    }

    public void setRaiz(NoArvore raiz) {
        this.raiz = raiz;
    }

    public int getTamanho() {
        return tamanho;
    }

    public void setTamanho(int tamanho) {
        this.tamanho = tamanho;
    }
}
