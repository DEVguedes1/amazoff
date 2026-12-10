package com.amazoff.amazoff_backend.estrutura.hash;

/*
    1. Antes, Bucket armazenava id, Produto e HashEntrada, misturando
a responsabilidade de posição da tabela com a de elemento da corrente.
    2. Agora, ele apenas aponta para o início da corrente. Isso também elimina
o NullPointerException do construtor padrão antigo.
*/

/**
 * Representa uma posição da Hash Table.
 *
 * Cada Bucket aponta para o primeiro nó de uma corrente
 * utilizada no tratamento de colisões por encadeamento separado.
 */
public class Bucket {

    private HashEntrada primeiraEntrada;

    public Bucket() {
        this.primeiraEntrada = null;
    }

    public HashEntrada getPrimeiraEntrada() {
        return primeiraEntrada;
    }

    public void setPrimeiraEntrada(HashEntrada primeiraEntrada) {
        this.primeiraEntrada = primeiraEntrada;
    }
}