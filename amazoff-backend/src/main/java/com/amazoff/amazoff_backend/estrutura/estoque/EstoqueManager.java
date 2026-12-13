package com.amazoff.amazoff_backend.estrutura.estoque;

import com.amazoff.amazoff_backend.estrutura.abb.BuscaBinaria;
import com.amazoff.amazoff_backend.estrutura.hash.ProdutoHashTable;
import com.amazoff.amazoff_backend.model.Produto;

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

    /** Atualiza o mesmo objeto referenciado pela ABB e pela tabela hash. */
    public boolean atualizarProduto(Produto atualizado) {
        if (atualizado == null) throw new IllegalArgumentException("Produto obrigatório.");
        Produto hash = produtoHashTable.buscar(atualizado.getId());
        Produto arvore = buscaBinaria.buscar(atualizado.getId());
        if (hash == null && arvore == null) return false;
        if (hash == null || hash != arvore) throw new IllegalStateException("As estruturas estão inconsistentes.");
        hash.setNome(atualizado.getNome());
        hash.setDescricao(atualizado.getDescricao());
        hash.setPreco(atualizado.getPreco());
        hash.setCategoria(atualizado.getCategoria());
        hash.setMarca(atualizado.getMarca());
        hash.setImagem(atualizado.getImagem());
        hash.setEstoque(atualizado.getEstoque());
        hash.setQuantidadeVendida(atualizado.getQuantidadeVendida());
        hash.setVersao(atualizado.getVersao());
        return true;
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

        // Primeiro remove da ABB.
        Produto removidoArvore = buscaBinaria.remover(id);

        if (removidoArvore != produtoHash) {
            throw new IllegalStateException(
                    "Falha ao remover o produto da ABB."
            );
        }

        try {
            // Depois remove da Hash Table.
            Produto removidoHash = produtoHashTable.remover(id);

            if (removidoHash != produtoHash) {
                throw new IllegalStateException(
                        "Falha ao remover o produto da Hash Table."
                );
            }

            return removidoHash;

        } catch (RuntimeException erro) {

            // Tenta restaurar a ABB caso a remoção da Hash falhe.
            try {
                boolean restaurado = buscaBinaria.inserir(produtoHash);

                if (!restaurado) {
                    throw new IllegalStateException(
                            "Não foi possível restaurar o produto na ABB."
                    );
                }

            } catch (RuntimeException erroRestauracao) {
                erro.addSuppressed(erroRestauracao);
            }

            throw erro;
        }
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

        return List.copyOf(produtosBaixoEstoque);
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
