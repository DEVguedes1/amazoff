package com.amazoff.amazoff_backend.estrutura.hash;

import com.amazoff.amazoff_backend.model.Produto;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import java.nio.charset.StandardCharsets;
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
            "^ *([0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}) *$",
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
     */

    private int calcularIndice(String chave) {
        return calcularIndice(chave, capacidade);
    }

    private int calcularIndice(String chave, int capacidadeTabela) {
        int hash = 0x811C9DC5;

        for (byte valor : chave.getBytes(StandardCharsets.US_ASCII)) {
            hash ^= valor & 0xFF;
            hash *= 0x01000193;
        }

        return (int) (Integer.toUnsignedLong(hash) % capacidadeTabela);
    }

    /**
     * Duplica a capacidade da Hash Table e redistribui
     * todas as entradas nos novos buckets.
     *
     * As referências aos objetos Produto são preservadas.
     */
    private void redimensionar() {

        // Impede estouro ao dobrar a capacidade.
        if (capacidade > Integer.MAX_VALUE / 2) {
            throw new IllegalStateException(
                    "Não é possível aumentar mais a capacidade da Hash Table."
            );
        }

        int novaCapacidade = capacidade * 2;

        // Cria uma estrutura temporária sem alterar a tabela atual.
        ArrayList<Bucket> novosBuckets = new ArrayList<>();

        for (int i = 0; i < novaCapacidade; i++) {
            novosBuckets.add(new Bucket());
        }

        // Redistribui as entradas nos novos buckets.
        for (Bucket bucketAntigo : buckets) {

            HashEntrada atual = bucketAntigo.getPrimeiraEntrada();

            while (atual != null) {

                int novoIndice = calcularIndice(
                        atual.getChave(),
                        novaCapacidade
                );

                Bucket novoBucket = novosBuckets.get(novoIndice);

                HashEntrada novaEntrada = new HashEntrada(
                        atual.getChave(),
                        atual.getValor(),
                        novoBucket.getPrimeiraEntrada()
                );

                novoBucket.setPrimeiraEntrada(novaEntrada);

                atual = atual.getProximo();
            }
        }

        // Publica a nova estrutura somente depois da redistribuição.
        this.buckets = novosBuckets;
        this.capacidade = novaCapacidade;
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

        // Verifica duplicidade antes de qualquer redimensionamento.
        int indice = calcularIndice(chave);
        Bucket bucket = buckets.get(indice);
        HashEntrada atual = bucket.getPrimeiraEntrada();

        while (atual != null) {
            if (atual.getChave().equals(chave)) {
                return false;
            }

            atual = atual.getProximo();
        }

        // Redimensiona antes de inserir caso a próxima entrada
        // ultrapasse o fator de carga máximo.
        if (tamanho + 1 > capacidade * fatorCarga.doubleValue()) {
            redimensionar();
        }

        // Recalcula o índice porque a capacidade pode ter mudado.
        indice = calcularIndice(chave);
        bucket = buckets.get(indice);

        HashEntrada novaEntrada = new HashEntrada(
                chave,
                produto,
                bucket.getPrimeiraEntrada()
        );

        bucket.setPrimeiraEntrada(novaEntrada);
        tamanho++;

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