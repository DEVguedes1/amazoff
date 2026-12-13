package com.amazoff.amazoff_backend.repository;

import com.amazoff.amazoff_backend.model.Produto;
import com.mongodb.client.MongoClient;
import com.mongodb.client.MongoClients;
import com.mongodb.client.MongoDatabase;
import org.bson.Document;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;

/** Integration tests; requires a reachable MongoDB instance. */
class ProdutoRepositoryTest {
    private MongoClient client;
    private String databaseName;
    private MongoDatabase database;
    private ProdutoRepository repository;

    @BeforeEach
    void setUp() {
        String uri = System.getProperty("amazoff.mongodb.uri",
                System.getenv().getOrDefault("MONGODB_URI", "mongodb://127.0.0.1:27017/amazoff"));
        client = MongoClients.create(uri);
        databaseName = "amazoff_test_" + UUID.randomUUID().toString().replace("-", "");
        database = client.getDatabase(databaseName);
        repository = new ProdutoRepository(database);
    }

    @AfterEach
    void tearDown() {
        if (client != null) {
            client.getDatabase(databaseName).drop();
            client.close();
        }
    }

    @Test
    void salvaBuscaListaERemoveProduto() {
        Produto produto = produto("Teclado", 9, 2);

        repository.salvar(produto);

        Document encontrado = repository.buscarPorId(produto.getId());
        assertEquals(produto.getId(), encontrado.getString("_id"));
        assertEquals("Teclado", encontrado.getString("nome"));
        assertEquals(9, ((Number) encontrado.get("estoque")).intValue());
        assertEquals(2L, ((Number) encontrado.get("quantidadeVendida")).longValue());
        assertNotNull(encontrado.get("criadoEm"));
        assertEquals(List.of(produto.getId()), repository.listarTodos().stream()
                .map(document -> document.getString("_id")).toList());

        Document removido = repository.removerPorId(produto.getId());
        assertEquals(produto.getId(), removido.getString("_id"));
        assertNull(repository.buscarPorId(produto.getId()));
        assertNull(repository.removerPorId(produto.getId()));
    }

    @Test
    void atualizarAlteraSomenteCamposDescritivos() {
        Produto salvo = produto("Original", 15, 4);
        repository.salvar(salvo);
        Instant criadoEmOriginal = repository.buscarPorId(salvo.getId()).getDate("criadoEm").toInstant();

        Produto alterado = new Produto("Atualizado", "Nova descrição", new BigDecimal("25.00"),
                "Nova categoria", "Nova marca", "nova.png", 1);
        Document resultado = repository.atualizar(salvo.getId(), alterado);

        assertEquals(salvo.getId(), resultado.getString("_id"));
        assertEquals("Atualizado", resultado.getString("nome"));
        assertEquals("Nova descrição", resultado.getString("descricao"));
        assertEquals("Nova categoria", resultado.getString("categoria"));
        assertEquals("Nova marca", resultado.getString("marca"));
        assertEquals("nova.png", resultado.getString("imagem"));
        assertEquals(15, ((Number) resultado.get("estoque")).intValue());
        assertEquals(4L, ((Number) resultado.get("quantidadeVendida")).longValue());
        assertEquals(criadoEmOriginal, resultado.getDate("criadoEm").toInstant());
        assertEquals(1L, ((Number) resultado.get("versao")).longValue());
        assertNull(repository.atualizar(salvo.getId(), alterado, 0));
        assertNull(repository.atualizar(UUID.randomUUID().toString(), alterado));
    }

    @Test
    void baixaEstoqueSemPermitirSaldoNegativo() {
        Produto produto = produto("Mouse", 5, 0);
        repository.salvar(produto);

        Document baixa = repository.baixarEstoque(produto.getId(), 3);
        assertEquals(2, ((Number) baixa.get("estoque")).intValue());
        assertNull(repository.baixarEstoque(produto.getId(), 3));
        assertEquals(2, ((Number) repository.buscarPorId(produto.getId()).get("estoque")).intValue());
        assertNull(repository.baixarEstoque(UUID.randomUUID().toString(), 1));
    }

    @Test
    void repoeEstoqueSemAlterarOutrosCampos() {
        Produto produto = produto("Monitor", 2, 6);
        repository.salvar(produto);

        Document reposto = repository.reporEstoque(produto.getId(), 4);

        assertEquals(6, ((Number) reposto.get("estoque")).intValue());
        assertEquals(6L, ((Number) reposto.get("quantidadeVendida")).longValue());
        assertEquals("Monitor", reposto.getString("nome"));
        assertNull(repository.reporEstoque(UUID.randomUUID().toString(), 1));
    }

    @Test
    void registraVendaAtomicaAtualizandoEstoqueEVendas() {
        Produto produto = produto("Headset", 8, 2);
        repository.salvar(produto);

        Document venda = repository.registrarVenda(produto.getId(), 3);

        assertEquals(5, ((Number) venda.get("estoque")).intValue());
        assertEquals(5L, ((Number) venda.get("quantidadeVendida")).longValue());
        assertEquals("Headset", venda.getString("nome"));
        assertNull(repository.registrarVenda(UUID.randomUUID().toString(), 1));
        assertNull(repository.registrarVenda(produto.getId(), 6));
        Document finalizado = repository.buscarPorId(produto.getId());
        assertEquals(5, ((Number) finalizado.get("estoque")).intValue());
        assertEquals(5L, ((Number) finalizado.get("quantidadeVendida")).longValue());
    }

    @Test
    void operacoesConcorrentesNaoVendamAcimaDoEstoqueDisponivel() throws Exception {
        Produto produto = produto("SSD", 10, 0);
        repository.salvar(produto);
        try (var executor = Executors.newFixedThreadPool(8)) {
            List<Callable<Document>> vendas = java.util.stream.IntStream.range(0, 20)
                    .<Callable<Document>>mapToObj(i -> () -> repository.registrarVenda(produto.getId(), 1))
                    .toList();

            long vendasConcluidas = executor.invokeAll(vendas).stream()
                    .mapToLong(future -> {
                        try {
                            return future.get() == null ? 0 : 1;
                        } catch (Exception exception) {
                            throw new RuntimeException(exception);
                        }
                    }).sum();

            assertEquals(10, vendasConcluidas);
        }
        Document finalizado = repository.buscarPorId(produto.getId());
        assertEquals(0, ((Number) finalizado.get("estoque")).intValue());
        assertEquals(10L, ((Number) finalizado.get("quantidadeVendida")).longValue());
    }

    @Test
    void rejeitaIdsEQuantidadesInvalidos() {
        assertThrows(NullPointerException.class, () -> repository.buscarPorId(null));
        assertThrows(IllegalArgumentException.class, () -> repository.buscarPorId(" "));
        assertThrows(IllegalArgumentException.class, () -> repository.buscarPorId("id-invalido"));
        assertThrows(IllegalArgumentException.class, () -> repository.removerPorId("id-invalido"));
        assertThrows(IllegalArgumentException.class,
                () -> repository.baixarEstoque(UUID.randomUUID().toString(), 0));
        assertThrows(IllegalArgumentException.class,
                () -> repository.reporEstoque(UUID.randomUUID().toString(), -1));
        assertThrows(IllegalArgumentException.class,
                () -> repository.registrarVenda(UUID.randomUUID().toString(), 0));
    }

    @Test
    void rejeitaProdutoNuloEValoresDeEstoqueInvalidosAoSalvar() {
        assertThrows(NullPointerException.class, () -> repository.salvar(null));

        Produto semEstoque = produto("Inválido", -1, 0);
        assertThrows(IllegalArgumentException.class, () -> repository.salvar(semEstoque));

        Produto comVendasNegativas = produto("Inválido", 1, -1);
        assertThrows(IllegalArgumentException.class, () -> repository.salvar(comVendasNegativas));
        assertTrue(repository.listarTodos().isEmpty());
    }

    private Produto produto(String nome, int estoque, long vendidos) {
        Produto produto = new Produto(nome, "Descrição", new BigDecimal("10.50"),
                "Categoria", "Marca", "imagem.png", estoque);
        produto.setQuantidadeVendida(vendidos);
        return produto;
    }
}
