package com.amazoff.amazoff_backend.model;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class EstoqueManagerTest {

    private Produto criarProduto(String nome, int estoque) {
        return new Produto(
                nome,
                "Descrição de " + nome,
                new BigDecimal("100.00"),
                "Categoria",
                "Marca",
                "imagem.png",
                estoque
        );
    }

    @Test
    void deveInicializarComEstruturasVazias() {
        EstoqueManager manager = new EstoqueManager();

        assertEquals(0, manager.listarProdutosEmOrdem().size());
        assertEquals(0, manager.listarProdutosComEstoqueBaixo().size());
        assertEquals(0, manager.getLimiteEstoqueBaixo());
    }

    @Test
    void deveInserirProdutoNasDuasEstruturas() {
        EstoqueManager manager = new EstoqueManager();
        Produto produto = criarProduto("Notebook", 10);

        assertTrue(manager.inserirProduto(produto));

        assertSame(produto, manager.buscarProduto(produto.getId()));
        assertEquals(1, manager.listarProdutosEmOrdem().size());
    }

    @Test
    void naoDeveInserirProdutoDuplicado() {
        EstoqueManager manager = new EstoqueManager();
        Produto produto = criarProduto("Mouse", 20);

        assertTrue(manager.inserirProduto(produto));
        assertFalse(manager.inserirProduto(produto));

        assertSame(produto, manager.buscarProduto(produto.getId()));
        assertEquals(1, manager.listarProdutosEmOrdem().size());
    }

    @Test
    void naoDeveInserirProdutoNulo() {
        EstoqueManager manager = new EstoqueManager();

        assertThrows(
                IllegalArgumentException.class,
                () -> manager.inserirProduto(null)
        );
    }

    @Test
    void deveBuscarProdutoPeloId() {
        EstoqueManager manager = new EstoqueManager();
        Produto produto = criarProduto("Teclado", 15);

        manager.inserirProduto(produto);

        assertSame(produto, manager.buscarProduto(produto.getId()));
    }

    @Test
    void deveRetornarNullAoBuscarProdutoInexistente() {
        EstoqueManager manager = new EstoqueManager();

        Produto produto = criarProduto("Monitor", 8);

        assertNull(manager.buscarProduto(produto.getId()));
    }

    @Test
    void deveRemoverProdutoDasDuasEstruturas() {
        EstoqueManager manager = new EstoqueManager();
        Produto produto = criarProduto("Headset", 12);

        manager.inserirProduto(produto);

        Produto removido = manager.removerProduto(produto.getId());

        assertSame(produto, removido);
        assertNull(manager.buscarProduto(produto.getId()));
        assertTrue(manager.listarProdutosEmOrdem().isEmpty());
    }

    @Test
    void deveRetornarNullAoRemoverProdutoInexistente() {
        EstoqueManager manager = new EstoqueManager();
        Produto produto = criarProduto("Webcam", 5);

        assertNull(manager.removerProduto(produto.getId()));
        assertTrue(manager.listarProdutosEmOrdem().isEmpty());
    }

    @Test
    void deveListarProdutosEmOrdemCrescenteDeId() {
        EstoqueManager manager = new EstoqueManager();

        Produto primeiro = criarProduto("Produto A", 10);
        Produto segundo = criarProduto("Produto B", 20);
        Produto terceiro = criarProduto("Produto C", 30);

        manager.inserirProduto(primeiro);
        manager.inserirProduto(segundo);
        manager.inserirProduto(terceiro);

        List<Produto> resultado = manager.listarProdutosEmOrdem();

        List<Produto> esperado = new ArrayList<>(
                List.of(primeiro, segundo, terceiro)
        );

        esperado.sort(Comparator.comparing(Produto::getId));

        assertEquals(esperado, resultado);
    }

    @Test
    void deveListarProdutosComEstoqueBaixo() {
        EstoqueManager manager = new EstoqueManager(
                new BuscaBinaria(),
                new ProdutoHashTable(),
                5
        );

        Produto estoqueBaixo = criarProduto("Produto A", 3);
        Produto estoqueNoLimite = criarProduto("Produto B", 5);
        Produto estoqueNormal = criarProduto("Produto C", 20);

        manager.inserirProduto(estoqueBaixo);
        manager.inserirProduto(estoqueNoLimite);
        manager.inserirProduto(estoqueNormal);

        List<Produto> resultado =
                manager.listarProdutosComEstoqueBaixo();

        assertEquals(2, resultado.size());
        assertTrue(resultado.contains(estoqueBaixo));
        assertTrue(resultado.contains(estoqueNoLimite));
        assertFalse(resultado.contains(estoqueNormal));
    }

    @Test
    void deveAtualizarLimiteDeEstoqueBaixo() {
        EstoqueManager manager = new EstoqueManager();

        manager.setLimiteEstoqueBaixo(10);

        assertEquals(10, manager.getLimiteEstoqueBaixo());
    }

    @Test
    void naoDeveAceitarLimiteDeEstoqueNegativo() {
        EstoqueManager manager = new EstoqueManager();

        assertThrows(
                IllegalArgumentException.class,
                () -> manager.setLimiteEstoqueBaixo(-1)
        );
    }

    @Test
    void naoDeveInicializarComEstruturasDeTamanhosDiferentes() {
        BuscaBinaria arvore = new BuscaBinaria();
        ProdutoHashTable tabela = new ProdutoHashTable();

        Produto produto = criarProduto("Produto", 10);

        arvore.inserir(produto);

        assertThrows(
                IllegalArgumentException.class,
                () -> new EstoqueManager(arvore, tabela, 5)
        );
    }
    @Test
    void deveInicializarQuandoEstruturasPossuemOsMesmosProdutos() {

        BuscaBinaria arvore = new BuscaBinaria();
        ProdutoHashTable tabela = new ProdutoHashTable();

        Produto produto = criarProduto("Produto A", 10);

        arvore.inserir(produto);
        tabela.inserir(produto);

        EstoqueManager manager = new EstoqueManager(arvore, tabela, 5);

        assertEquals(1, manager.listarProdutosEmOrdem().size());
        assertSame(produto, manager.buscarProduto(produto.getId()));
    }

    @Test
    void naoDeveInicializarQuandoEstruturasPossuemProdutosDiferentes() {

        BuscaBinaria arvore = new BuscaBinaria();
        ProdutoHashTable tabela = new ProdutoHashTable();

        Produto produtoArvore = criarProduto("Produto A", 10);
        Produto produtoHash = criarProduto("Produto B", 20);

        arvore.inserir(produtoArvore);
        tabela.inserir(produtoHash);

        assertThrows(
                IllegalArgumentException.class,
                () -> new EstoqueManager(arvore, tabela, 5)
        );
    }
}