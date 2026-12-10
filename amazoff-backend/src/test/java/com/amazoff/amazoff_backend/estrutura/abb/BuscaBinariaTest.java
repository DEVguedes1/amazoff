package com.amazoff.amazoff_backend.estrutura.abb;

import com.amazoff.amazoff_backend.estrutura.abb.BuscaBinaria;
import com.amazoff.amazoff_backend.model.Produto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class BuscaBinariaTest {

    private BuscaBinaria arvore;

    @BeforeEach
    void setUp() {
        arvore = new BuscaBinaria();
    }

    private Produto criarProduto(String nome) {
        return new Produto(
                nome,
                "Descrição de " + nome,
                new BigDecimal("10.00"),
                "Categoria",
                "Marca",
                "imagem.png",
                10
        );
    }

    @Test
    void deveIniciarComArvoreVazia() {
        assertNull(arvore.getRaiz());
        assertEquals(0, arvore.getTamanho());
        assertTrue(arvore.listarEmOrdem().isEmpty());
    }

    @Test
    void deveInserirProdutoNaArvore() {
        Produto produto = criarProduto("Produto A");

        assertTrue(arvore.inserir(produto));
        assertEquals(1, arvore.getTamanho());
        assertSame(produto, arvore.getRaiz().getProduto());
    }

    @Test
    void naoDeveInserirProdutoNulo() {
        assertThrows(
                IllegalArgumentException.class,
                () -> arvore.inserir(null)
        );

        assertEquals(0, arvore.getTamanho());
    }

    @Test
    void naoDeveInserirProdutoComIdDuplicado() {
        Produto produto = criarProduto("Produto A");

        assertTrue(arvore.inserir(produto));
        assertFalse(arvore.inserir(produto));

        assertEquals(1, arvore.getTamanho());
    }

    @Test
    void deveBuscarProdutoExistente() {
        Produto produto = criarProduto("Produto A");
        arvore.inserir(produto);

        assertSame(produto, arvore.buscar(produto.getId()));
    }

    @Test
    void deveRetornarNuloAoBuscarProdutoInexistente() {
        assertNull(arvore.buscar(criarProduto("Produto inexistente").getId()));
    }

    @Test
    void deveRejeitarIdInvalidoNaBusca() {
        assertThrows(
                IllegalArgumentException.class,
                () -> arvore.buscar("id-invalido")
        );
    }

    @Test
    void deveRemoverNoFolha() {
        Produto raiz = criarProduto("Raiz");
        Produto folha = criarProduto("Folha");

        arvore.inserir(raiz);
        arvore.inserir(folha);

        assertSame(folha, arvore.remover(folha.getId()));
        assertEquals(1, arvore.getTamanho());
        assertNull(arvore.buscar(folha.getId()));
        assertSame(raiz, arvore.buscar(raiz.getId()));
    }

    @Test
    void deveRemoverNoComUmFilho() {
        Produto raiz = criarProduto("Raiz");
        Produto filho = criarProduto("Filho");

        arvore.inserir(raiz);
        arvore.inserir(filho);

        assertSame(raiz, arvore.remover(raiz.getId()));
        assertEquals(1, arvore.getTamanho());
        assertSame(filho, arvore.buscar(filho.getId()));
    }

    @Test
    void deveRemoverNoComDoisFilhos() {
        Produto raiz = criarProduto("Raiz");
        Produto filhoEsquerdo = criarProduto("Esquerdo");
        Produto filhoDireito = criarProduto("Direito");

        List<Produto> produtos = new ArrayList<>(
                List.of(raiz, filhoEsquerdo, filhoDireito)
        );

        produtos.sort(Comparator.comparing(Produto::getId));

        arvore.inserir(produtos.get(1));
        arvore.inserir(produtos.get(0));
        arvore.inserir(produtos.get(2));

        Produto removido = arvore.remover(produtos.get(1).getId());

        assertSame(produtos.get(1), removido);
        assertEquals(2, arvore.getTamanho());

        assertNull(arvore.buscar(produtos.get(1).getId()));
        assertSame(produtos.get(0), arvore.buscar(produtos.get(0).getId()));
        assertSame(produtos.get(2), arvore.buscar(produtos.get(2).getId()));
    }

    @Test
    void deveRemoverRaizComUmFilho() {
        Produto raiz = criarProduto("Raiz");
        Produto filho = criarProduto("Filho");

        arvore.inserir(raiz);
        arvore.inserir(filho);

        arvore.remover(raiz.getId());

        assertSame(filho, arvore.getRaiz().getProduto());
        assertEquals(1, arvore.getTamanho());
    }

    @Test
    void deveRemoverUltimoProdutoDaArvore() {
        Produto produto = criarProduto("Produto A");
        arvore.inserir(produto);

        assertSame(produto, arvore.remover(produto.getId()));

        assertNull(arvore.getRaiz());
        assertEquals(0, arvore.getTamanho());
    }

    @Test
    void naoDeveAlterarTamanhoAoRemoverProdutoInexistente() {
        Produto produto = criarProduto("Produto A");
        arvore.inserir(produto);

        Produto inexistente = criarProduto("Inexistente");

        assertNull(arvore.remover(inexistente.getId()));
        assertEquals(1, arvore.getTamanho());
    }

    @Test
    void deveListarProdutosEmOrdemCrescenteDeId() {
        List<Produto> produtos = new ArrayList<>();

        for (int i = 0; i < 7; i++) {
            produtos.add(criarProduto("Produto " + i));
        }

        for (Produto produto : produtos) {
            assertTrue(arvore.inserir(produto));
        }

        List<Produto> resultado = arvore.listarEmOrdem();

        List<Produto> esperado = new ArrayList<>(produtos);
        esperado.sort(Comparator.comparing(Produto::getId));

        assertEquals(7, resultado.size());

        for (int i = 0; i < esperado.size(); i++) {
            assertSame(esperado.get(i), resultado.get(i));
        }
    }

    @Test
    void deveRetornarListaVaziaAoPercorrerArvoreVazia() {
        assertTrue(arvore.listarEmOrdem().isEmpty());
    }

    @Test
    void deveAtualizarTamanhoAposInsercoesERemocoes() {
        Produto primeiro = criarProduto("Primeiro");
        Produto segundo = criarProduto("Segundo");
        Produto terceiro = criarProduto("Terceiro");

        arvore.inserir(primeiro);
        arvore.inserir(segundo);
        arvore.inserir(terceiro);

        assertEquals(3, arvore.getTamanho());

        arvore.remover(segundo.getId());

        assertEquals(2, arvore.getTamanho());

        arvore.remover(primeiro.getId());
        arvore.remover(terceiro.getId());

        assertEquals(0, arvore.getTamanho());
    }
}