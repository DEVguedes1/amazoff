package com.amazoff.amazoff_backend.model;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Nesta etapa, a Hash Table utiliza composição e encadeamento, não uma hierarquia de tipos.

/**
 * Implementa a Hash Table de produtos.
 *
 * Utiliza encadeamento separado para tratar colisões.
 * A chave utilizada é o ID (UUID v7) do produto.
 */
public class ProdutoHashTable {

    private static final int CAPACIDADE_INICIAL = 16;

    private static final BigDecimal FATOR_CARGA_MAXIMO =
            new BigDecimal("0.75");

    private static final Pattern UUID_V7 = Pattern.compile(
            "^\\s*([0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\\s*$",
            Pattern.CASE_INSENSITIVE
    );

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
     * Inicializa os buckets vazios da tabela.
     */
    private void inicializarBuckets() {
        this.buckets = new ArrayList<>();

        for (int i = 0; i < capacidade; i++) {
            buckets.add(new Bucket());
        }
    }

    /**
     * Normaliza e valida o ID utilizado como chave.
     */
    private String normalizarId(String id) {
        if (id == null) {
            throw new IllegalArgumentException("ID do produto obrigatório.");
        }

        Matcher correspondencia = UUID_V7.matcher(id);

        if (!correspondencia.matches()) {
            throw new IllegalArgumentException(
                    "ID do produto deve ser um UUID v7 válido."
            );
        }

        return correspondencia.group(1).toLowerCase(Locale.ROOT);
    }

    /**
     * Calcula a posição da chave na tabela.
     *
     * Math.floorMod evita índices negativos.
     */
    private int calcularIndice(String chave) {
        return Math.floorMod(chave.hashCode(), capacidade);
    }

    /**
     * Duplica a capacidade da Hash Table e redistribui
     * todas as entradas nos novos buckets.
     *
     * As referências aos objetos Produto são preservadas.
     */
    private void redimensionar() {

        // Guarda os buckets existentes antes da expansão.
        ArrayList<Bucket> bucketsAntigos = buckets;

        // Duplica a capacidade.
        capacidade *= 2;

        // Cria os novos buckets vazios.
        inicializarBuckets();

        // Percorre todos os buckets antigos.
        for (Bucket bucketAntigo : bucketsAntigos) {

            HashEntrada atual = bucketAntigo.getPrimeiraEntrada();

            while (atual != null) {

                // Calcula novamente o índice considerando
                // a nova capacidade.
                int novoIndice = calcularIndice(atual.getChave());

                Bucket novoBucket = buckets.get(novoIndice);

                // Cria uma nova entrada preservando o mesmo Produto.
                HashEntrada novaEntrada = new HashEntrada(
                        atual.getChave(),
                        atual.getValor(),
                        novoBucket.getPrimeiraEntrada()
                );

                novoBucket.setPrimeiraEntrada(novaEntrada);

                atual = atual.getProximo();
            }
        }
    }

    /**
     * Insere um produto na Hash Table.
     *
     * Retorna false caso já exista um produto com o mesmo ID.
     */
    public boolean inserir(Produto produto) {
        if (produto == null) {
            throw new IllegalArgumentException("Produto obrigatório.");
        }

        String chave = normalizarId(produto.getId());
        int indice = calcularIndice(chave);

        Bucket bucket = buckets.get(indice);
        HashEntrada atual = bucket.getPrimeiraEntrada();

        // Verifica duplicidade percorrendo a corrente.
        while (atual != null) {
            if (atual.getChave().equals(chave)) {
                return false;
            }

            atual = atual.getProximo();
        }

        // POLIMORFISMO NÃO É NECESSÁRIO NESTA OPERAÇÃO:
        // a estrutura utiliza composição entre Bucket e HashEntrada.
        // A nova entrada é adicionada ao início da corrente.
        HashEntrada novaEntrada = new HashEntrada(
                chave,
                produto,
                bucket.getPrimeiraEntrada()
        );

        bucket.setPrimeiraEntrada(novaEntrada);
        tamanho++;

        // Verifica se o fator de carga ultrapassou o limite.
        if (tamanho > capacidade * fatorCarga.doubleValue()) {
            redimensionar();
        }

        return true;
    }

    /**
     * Busca um produto pelo seu ID.
     *
     * Retorna null caso o produto não seja encontrado.
     */
    public Produto buscar(String id) {
        String chave = normalizarId(id);
        int indice = calcularIndice(chave);

        HashEntrada atual = buckets.get(indice).getPrimeiraEntrada();

        while (atual != null) {
            if (atual.getChave().equals(chave)) {
                return atual.getValor();
            }

            atual = atual.getProximo();
        }

        return null;
    }

    /**
     * Remove um produto pelo seu ID.
     *
     * Retorna o produto removido ou null caso não seja encontrado.
     */
    public Produto remover(String id) {
        String chave = normalizarId(id);
        int indice = calcularIndice(chave);

        Bucket bucket = buckets.get(indice);

        HashEntrada atual = bucket.getPrimeiraEntrada();
        HashEntrada anterior = null;

        while (atual != null) {
            if (atual.getChave().equals(chave)) {

                if (anterior == null) {
                    // Remove o primeiro elemento da corrente.
                    bucket.setPrimeiraEntrada(atual.getProximo());
                } else {
                    // Remove um elemento que está no meio ou no fim.
                    anterior.setProximo(atual.getProximo());
                }

                tamanho--;

                return atual.getValor();
            }

            anterior = atual;
            atual = atual.getProximo();
        }

        return null;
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