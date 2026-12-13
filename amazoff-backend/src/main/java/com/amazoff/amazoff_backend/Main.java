package com.amazoff.amazoff_backend;

import com.amazoff.amazoff_backend.estrutura.abb.BuscaBinaria;
import com.amazoff.amazoff_backend.estrutura.hash.ProdutoHashTable;
import com.amazoff.amazoff_backend.estrutura.estoque.EstoqueManager;
import com.amazoff.amazoff_backend.model.Produto;

import java.math.BigDecimal;
import java.util.List;

public class Main {

    public static void main(String[] args) {

        EstoqueManager estoqueManager = new EstoqueManager(
                new BuscaBinaria(),
                new ProdutoHashTable(),
                5
        );

        System.out.println("\n========== DEMONSTRAÇÃO AMAZOFF ==========\n");

        // 1. Cadastro de produtos
        Produto produtoA = criarProduto("Teclado", 20);
        Produto produtoB = criarProduto("Mouse", 15);
        Produto produtoC = criarProduto("Monitor", 3);

        estoqueManager.inserirProduto(produtoA);
        estoqueManager.inserirProduto(produtoB);
        estoqueManager.inserirProduto(produtoC);

        System.out.println("1. PRODUTOS CADASTRADOS");
        exibirProdutos(estoqueManager.listarProdutosEmOrdem());

        // 2. Consulta por código
        System.out.println("\n2. CONSULTA POR CÓDIGO");

        Produto encontrado = estoqueManager.buscarProduto(produtoA.getId());

        if (encontrado != null) {
            System.out.println("Produto encontrado:");
            exibirProduto(encontrado);
        } else {
            System.out.println("Produto não encontrado.");
        }

        // 3. Atualização do estoque
        System.out.println("\n3. ATUALIZAÇÃO DO ESTOQUE");

        if (encontrado != null) {
            encontrado.setEstoque(2);

            System.out.println("Estoque atualizado:");
            exibirProduto(encontrado);
        }

        // 4. Listagem crescente
        System.out.println("\n4. PRODUTOS EM ORDEM CRESCENTE");

        exibirProdutos(estoqueManager.listarProdutosEmOrdem());

        // 5. Produtos com estoque baixo
        System.out.println("\n5. PRODUTOS COM ESTOQUE BAIXO");

        exibirProdutos(estoqueManager.listarProdutosComEstoqueBaixo());

        // 6. Remoção
        System.out.println("\n6. REMOÇÃO DE PRODUTO");

        Produto removido = estoqueManager.removerProduto(produtoB.getId());

        if (removido != null) {
            System.out.println("Produto removido:");
            exibirProduto(removido);
        } else {
            System.out.println("Produto não encontrado para remoção.");
        }

        // 7. Verificação após remoção
        System.out.println("\n7. ESTOQUE APÓS A REMOÇÃO");

        exibirProdutos(estoqueManager.listarProdutosEmOrdem());

        System.out.println("\n========== FIM DA DEMONSTRAÇÃO ==========");
    }

    private static Produto criarProduto(String nome, int quantidade) {
        Produto produto = new Produto();

        produto.setNome(nome);
        produto.setDescricao("Produto de demonstração");
        produto.setPreco(new BigDecimal("99.90"));
        produto.setCategoria("Eletrônicos");
        produto.setMarca("AmazOFF");
        produto.setImagem("");
        produto.setEstoque(quantidade);

        return produto;
    }

    private static void exibirProdutos(List<Produto> produtos) {
        if (produtos.isEmpty()) {
            System.out.println("Nenhum produto encontrado.");
            return;
        }

        for (Produto produto : produtos) {
            exibirProduto(produto);
        }
    }

    private static void exibirProduto(Produto produto) {
        System.out.println(
                "ID: " + produto.getId()
                        + " | Nome: " + produto.getNome()
                        + " | Estoque: " + produto.getEstoque()
        );
    }
}
