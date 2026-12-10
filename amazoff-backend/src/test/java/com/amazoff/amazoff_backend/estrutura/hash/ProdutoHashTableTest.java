package com.amazoff.amazoff_backend.estrutura.hash;

import com.amazoff.amazoff_backend.model.Produto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class ProdutoHashTableTest {

    private ProdutoHashTable tabela;

    @BeforeEach
    void configurar() {
        tabela = new ProdutoHashTable();
    }

    private Produto criarProduto() {
        return new Produto(
                "Produto teste",
                "Descrição teste",
                new BigDecimal("10.00"),
                "Categoria",
                "Marca",
                "imagem.png",
                20
        );
    }

    @Test
    void deveIniciarVazia() {
        assertEquals(0, tabela.getTamanho());
        assertEquals(16, tabela.getCapacidade());
    }

    @Test
    void deveInserirProduto() {
        Produto produto = criarProduto();

        assertTrue(tabela.inserir(produto));
        assertEquals(1, tabela.getTamanho());
        assertSame(produto, tabela.buscar(produto.getId()));
    }

    @Test
    void naoDeveInserirProdutoComIdDuplicado() {
        Produto produto = criarProduto();

        assertTrue(tabela.inserir(produto));
        assertFalse(tabela.inserir(produto));

        assertEquals(1, tabela.getTamanho());
    }

    @Test
    void deveBuscarProdutoIgnorandoDiferencaEntreMaiusculasEMinusculas() {
        Produto produto = criarProduto();

        tabela.inserir(produto);

        assertSame(
                produto,
                tabela.buscar(produto.getId().toUpperCase())
        );
    }

    @Test
    void deveRetornarNullQuandoProdutoNaoExistir() {
        assertNull(tabela.buscar(
                "018f0000-0000-7000-8000-000000000000"
        ));
    }

    @Test
    void deveRemoverProduto() {
        Produto produto = criarProduto();

        tabela.inserir(produto);

        Produto removido = tabela.remover(produto.getId());

        assertSame(produto, removido);
        assertNull(tabela.buscar(produto.getId()));
        assertEquals(0, tabela.getTamanho());
    }

    @Test
    void deveRetornarNullAoRemoverProdutoInexistente() {
        assertNull(tabela.remover(
                "018f0000-0000-7000-8000-000000000000"
        ));

        assertEquals(0, tabela.getTamanho());
    }

    @Test
    void deveTratarColisoesEManterOsDemaisProdutosAposRemocao() {
        Produto[] produtos = criarProdutosComColisao(3);

        for (Produto produto : produtos) {
            assertTrue(tabela.inserir(produto));
        }

        assertEquals(3, tabela.getTamanho());

        // Remove a entrada do meio da corrente.
        Produto removido = tabela.remover(produtos[1].getId());

        assertSame(produtos[1], removido);

        // Os outros dois produtos continuam acessíveis.
        assertSame(produtos[0], tabela.buscar(produtos[0].getId()));
        assertSame(produtos[2], tabela.buscar(produtos[2].getId()));

        assertNull(tabela.buscar(produtos[1].getId()));
        assertEquals(2, tabela.getTamanho());
    }

    @Test
    void naoDeveInserirProdutoNulo() {
        assertThrows(
                IllegalArgumentException.class,
                () -> tabela.inserir(null)
        );

        assertEquals(0, tabela.getTamanho());
    }

    @Test
    void deveRejeitarIdInvalidoNaBusca() {
        assertThrows(
                IllegalArgumentException.class,
                () -> tabela.buscar("id-invalido")
        );
    }

    /**
     * Gera produtos até encontrar três IDs que resultem
     * no mesmo índice da Hash Table.
     */
    private Produto[] criarProdutosComColisao(int quantidade) {
        Map<Integer, Produto[]> encontrados = new HashMap<>();

        for (int tentativa = 0; tentativa < 10_000; tentativa++) {
            Produto produto = criarProduto();

            int hash = 0x811C9DC5;

            for (byte valor : produto.getId().getBytes(StandardCharsets.US_ASCII)) {
                hash ^= valor & 0xFF;
                hash *= 0x01000193;
            }

            int indice = (int) (
                    Integer.toUnsignedLong(hash) % tabela.getCapacidade()
            );

            Produto[] grupo = encontrados.get(indice);

            if (grupo == null) {
                encontrados.put(indice, new Produto[]{produto});
                continue;
            }

            Produto[] ampliado = new Produto[grupo.length + 1];
            System.arraycopy(grupo, 0, ampliado, 0, grupo.length);
            ampliado[grupo.length] = produto;

            if (ampliado.length == quantidade) {
                return ampliado;
            }

            encontrados.put(indice, ampliado);
        }

        fail("Não foi possível gerar produtos com colisão.");
        return new Produto[0];
    }


    @Test
    void naoDeveRedimensionarAntesDeUltrapassarFatorDeCarga() {
        for (int i = 0; i < 12; i++) {
            assertTrue(tabela.inserir(criarProduto()));
        }

        assertEquals(12, tabela.getTamanho());
        assertEquals(16, tabela.getCapacidade());
    }

    @Test
    void deveRedimensionarAoUltrapassarFatorDeCarga() {
        Produto[] produtos = new Produto[13];

        for (int i = 0; i < produtos.length; i++) {
            produtos[i] = criarProduto();
            assertTrue(tabela.inserir(produtos[i]));
        }

        assertEquals(13, tabela.getTamanho());
        assertEquals(32, tabela.getCapacidade());
    }

    @Test
    void devePreservarTodosOsProdutosAposRedimensionamento() {
        Produto[] produtos = new Produto[13];

        for (int i = 0; i < produtos.length; i++) {
            produtos[i] = criarProduto();
            tabela.inserir(produtos[i]);
        }

        for (Produto produto : produtos) {
            assertSame(
                    produto,
                    tabela.buscar(produto.getId())
            );
        }

        assertEquals(13, tabela.getTamanho());
        assertEquals(32, tabela.getCapacidade());
    }


    @Test
    void deveRemoverPrimeiroElementoDaCorrente() {
        Produto[] produtos = criarProdutosComColisao(3);

        for (Produto produto : produtos) {
            tabela.inserir(produto);
        }

        // Como a inserção ocorre no início da corrente,
        // o último produto inserido será o primeiro.
        Produto removido = tabela.remover(produtos[2].getId());

        assertSame(produtos[2], removido);
        assertSame(produtos[0], tabela.buscar(produtos[0].getId()));
        assertSame(produtos[1], tabela.buscar(produtos[1].getId()));
        assertEquals(2, tabela.getTamanho());
    }

    @Test
    void deveRemoverUltimoElementoDaCorrente() {
        Produto[] produtos = criarProdutosComColisao(3);

        for (Produto produto : produtos) {
            tabela.inserir(produto);
        }

        Produto removido = tabela.remover(produtos[0].getId());

        assertSame(produtos[0], removido);
        assertSame(produtos[1], tabela.buscar(produtos[1].getId()));
        assertSame(produtos[2], tabela.buscar(produtos[2].getId()));
        assertEquals(2, tabela.getTamanho());
    }

    @Test
    void naoDeveAlterarTamanhoAoRemoverProdutoInexistente() {
        tabela.inserir(criarProduto());

        int tamanhoAnterior = tabela.getTamanho();

        assertNull(tabela.remover(
                "018f0000-0000-7000-8000-000000000000"
        ));

        assertEquals(tamanhoAnterior, tabela.getTamanho());
    }

    @Test
    void naoDeveInserirProdutoComIdInvalido() {
        Produto produto = criarProduto();

        // Produto gera seu próprio ID, portanto verificamos
        // a validação utilizando a entrada nula e a busca inválida.
        assertThrows(
                IllegalArgumentException.class,
                () -> tabela.inserir(null)
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> tabela.buscar("id-invalido")
        );

        assertEquals(0, tabela.getTamanho());
    }

    @Test
    void deveRedimensionarMaisDeUmaVez() {
        Produto[] produtos = new Produto[25];

        for (int i = 0; i < produtos.length; i++) {
            produtos[i] = criarProduto();
            tabela.inserir(produtos[i]);
        }

        assertEquals(25, tabela.getTamanho());
        assertEquals(64, tabela.getCapacidade());

        for (Produto produto : produtos) {
            assertSame(produto, tabela.buscar(produto.getId()));
        }
    }

    @Test
    void naoDeveInserirIdDuplicadoAposRedimensionamento() {
        Produto[] produtos = new Produto[13];

        for (int i = 0; i < produtos.length; i++) {
            produtos[i] = criarProduto();
            tabela.inserir(produtos[i]);
        }

        assertEquals(32, tabela.getCapacidade());

        assertFalse(tabela.inserir(produtos[0]));

        assertEquals(13, tabela.getTamanho());
        assertSame(produtos[0], tabela.buscar(produtos[0].getId()));
    }
}