package com.amazoff.amazoff_backend.estrutura.hash;

// O valor guarda uma referência ao objeto Produto, e não uma cópia dele.
// Isso será importante para manter a Hash Table e a ABB sincronizadas.

import com.amazoff.amazoff_backend.model.Produto;

import java.util.Objects;

/**
 * Representa um elemento armazenado na Hash Table.
 *
 * Cada entrada mantém a chave do produto, a referência
 * ao próprio objeto Produto e o próximo nó da corrente.
 */
public class HashEntrada {

    private String chave;
    private Produto valor;
    private HashEntrada proximo;

    public HashEntrada(String chave, Produto valor, HashEntrada proximo) {
        this.chave = Objects.requireNonNull(chave, "Chave obrigatória.");
        this.valor = Objects.requireNonNull(valor, "Produto obrigatório.");
        this.proximo = proximo;
    }

    public String getChave() {
        return chave;
    }

    public Produto getValor() {
        return valor;
    }

    public HashEntrada getProximo() {
        return proximo;
    }

    public void setProximo(HashEntrada proximo) {
        this.proximo = proximo;
    }
}