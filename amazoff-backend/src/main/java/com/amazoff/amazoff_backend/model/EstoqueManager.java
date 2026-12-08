package com.amazoff.amazoff_backend.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Coordena as estruturas de dados utilizadas no gerenciamento
 * do estoque de produtos.
 *
 * A Hash Table é utilizada para buscas por ID.
 * A ABB é utilizada para listagens ordenadas.
 */
public class EstoqueManager {

    private final BuscaBinaria buscaBinaria;
    private final ProdutoHashTable produtoHashTable;
    private int limiteEstoqueBaixo;

    /**
     * Inicializa o gerenciador com estruturas vazias.
     */
    public EstoqueManager() {
        this(new BuscaBinaria(), new ProdutoHashTable(), 0);
    }

    /**
     * Inicializa o gerenciador com estruturas fornecidas.
     */
    public EstoqueManager(
            BuscaBinaria buscaBinaria,
            ProdutoHashTable produtoHashTable,
            int limiteEstoqueBaixo
    ) {
        this.buscaBinaria = Objects.requireNonNull(
                buscaBinaria, "ABB obrigatória."
        );

        this.produtoHashTable = Objects.requireNonNull(
                produtoHashTable, "Hash Table obrigatória."
        );

        definirLimiteEstoqueBaixo(limiteEstoqueBaixo);

        validarEstruturasSincronizadas();
    }

    /**
     * Verifica se as duas estruturas possuem exatamente
     * os mesmos objetos Produto.
     */
    private void validarEstruturasSincronizadas() {

        if (buscaBinaria.getTamanho() != produtoHashTable.getTamanho()) {
            throw new IllegalArgumentException(
                    "As estruturas devem possuir a mesma quantidade de produtos."
            );
        }

        for (Produto produto : buscaBinaria.listarEmOrdem()) {

            Produto produtoHash = produtoHashTable.buscar(produto.getId());

            if (produtoHash != produto) {
                throw new IllegalArgumentException(
                        "As estruturas devem possuir os mesmos produtos."
                );
            }
        }
    }

    /**
     * Insere o mesmo produto nas duas estruturas.
     *
     * Retorna false se o produto já estiver cadastrado.
     */
    public boolean inserirProduto(Produto produto) {

        if (produto == null) {
            throw new IllegalArgumentException("Produto obrigatório.");
        }

        String id = produto.getId();

        Produto produtoHash = produtoHashTable.buscar(id);
        Produto produtoArvore = buscaBinaria.buscar(id);

        if (produtoHash != null || produtoArvore != null) {

            if (produtoHash == produtoArvore) {
                return false;
            }

            throw new IllegalStateException(
                    "As estruturas estão inconsistentes."
            );
        }

        boolean inseridoHash = produtoHashTable.inserir(produto);

        if (!inseridoHash) {
            return false;
        }

        try {
            boolean inseridoArvore = buscaBinaria.inserir(produto);

            if (!inseridoArvore) {
                throw new IllegalStateException(
                        "Não foi possível inserir o produto na ABB."
                );
            }

            return true;

        } catch (RuntimeException erro) {
            produtoHashTable.remover(id);
            throw erro;
        }
    }

    /**
     * Busca um produto pelo ID utilizando a Hash Table.
     */
    public Produto buscarProduto(String id) {
        return produtoHashTable.buscar(id);
    }

    /**
     * Remove o produto das duas estruturas.
     */
    public Produto removerProduto(String id) {

        Produto produtoHash = produtoHashTable.buscar(id);
        Produto produtoArvore = buscaBinaria.buscar(id);

        if (produtoHash == null && produtoArvore == null) {
            return null;
        }

        if (produtoHash == null || produtoArvore == null
                || produtoHash != produtoArvore) {
            throw new IllegalStateException(
                    "As estruturas estão inconsistentes."
            );
        }

        Produto removidoHash = produtoHashTable.remover(id);
        Produto removidoArvore = buscaBinaria.remover(id);

        if (removidoHash != removidoArvore) {
            throw new IllegalStateException(
                    "Falha ao sincronizar a remoção."
            );
        }

        return removidoHash;
    }

    /**
     * Retorna os produtos em ordem crescente de ID.
     */
    public List<Produto> listarProdutosEmOrdem() {
        return List.copyOf(buscaBinaria.listarEmOrdem());
    }

    /**
     * Retorna os produtos cujo estoque está abaixo
     * ou igual ao limite configurado.
     */
    public List<Produto> listarProdutosComEstoqueBaixo() {

        List<Produto> produtosBaixoEstoque = new ArrayList<>();

        for (Produto produto : buscaBinaria.listarEmOrdem()) {

            if (produto.getEstoque() <= limiteEstoqueBaixo) {
                produtosBaixoEstoque.add(produto);
            }
        }

        return produtosBaixoEstoque;
    }

    public int getLimiteEstoqueBaixo() {
        return limiteEstoqueBaixo;
    }

    public void setLimiteEstoqueBaixo(int limiteEstoqueBaixo) {
        definirLimiteEstoqueBaixo(limiteEstoqueBaixo);
    }

    private void definirLimiteEstoqueBaixo(int limite) {

        if (limite < 0) {
            throw new IllegalArgumentException(
                    "O limite de estoque não pode ser negativo."
            );
        }

        this.limiteEstoqueBaixo = limite;
    }
}