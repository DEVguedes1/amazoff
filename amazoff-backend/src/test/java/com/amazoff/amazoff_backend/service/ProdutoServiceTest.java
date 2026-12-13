package com.amazoff.amazoff_backend.service;

import com.amazoff.amazoff_backend.exception.RecursoNaoEncontradoException;
import com.amazoff.amazoff_backend.exception.RegraNegocioException;
import com.amazoff.amazoff_backend.model.Produto;
import com.amazoff.amazoff_backend.repository.ProdutoRepository;
import org.bson.Document;
import org.bson.types.Decimal128;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ProdutoServiceTest {
    private final ProdutoRepository repository = mock(ProdutoRepository.class);
    private final ProdutoService service = new ProdutoService(repository);

    @Test
    void converteTodosOsCamposDoDocumentoBson() {
        String id = "018f0000-0000-7000-8000-000000000001";
        Instant created = Instant.parse("2025-04-03T12:30:00Z");
        Document document = new Document("_id", id).append("nome", "Notebook").append("descricao", "Portátil")
                .append("preco", new Decimal128(new BigDecimal("1234.56"))).append("categoria", "Eletrônicos")
                .append("marca", "Marca").append("imagem", "produto.webp").append("estoque", 9)
                .append("quantidadeVendida", 17L).append("criadoEm", Date.from(created));

        Produto produto = service.converterParaProduto(document);

        assertEquals(id, produto.getId());
        assertEquals("Notebook", produto.getNome());
        assertEquals("Portátil", produto.getDescricao());
        assertEquals(new BigDecimal("1234.56"), produto.getPreco());
        assertEquals("Eletrônicos", produto.getCategoria());
        assertEquals("Marca", produto.getMarca());
        assertEquals("produto.webp", produto.getImagem());
        assertEquals(9, produto.getEstoque());
        assertEquals(17L, produto.getQuantidadeVendida());
        assertEquals(created, produto.getCriadoEm());
    }

    @Test
    void retornaExcecaoDeAusenciaERejeitaUuidInvalido() {
        String id = "018f0000-0000-7000-8000-000000000002";
        when(repository.buscarPorId(id)).thenReturn(null);
        assertThrows(RecursoNaoEncontradoException.class, () -> service.buscarPorId(id));
        assertThrows(RegraNegocioException.class, () -> service.buscarPorId(UUID.randomUUID().toString()));
        verify(repository).buscarPorId(id);
    }

    @Test
    void atualizacaoRetornaDocumentoEConservaIdCriacaoEstoqueEVendas() {
        String id = "018f0000-0000-7000-8000-000000000003";
        Instant created = Instant.parse("2025-01-01T00:00:00Z");
        Document updated = new Document("_id", id).append("nome", "Novo").append("descricao", "Descrição")
                .append("preco", new Decimal128(new BigDecimal("20.00"))).append("categoria", "Categoria")
                .append("marca", "Marca").append("imagem", "nova.png").append("estoque", 8)
                .append("quantidadeVendida", 5L).append("criadoEm", Date.from(created)).append("versao", 1L);
        when(repository.buscarPorId(id)).thenReturn(new Document("_id", id).append("nome", "Antigo")
                .append("descricao", "D").append("preco", new Decimal128(new BigDecimal("10.00")))
                .append("categoria", "Categoria").append("marca", "Marca").append("estoque", 8)
                .append("quantidadeVendida", 5L).append("criadoEm", Date.from(created)).append("versao", 0L));
        when(repository.atualizar(eq(id), any(Produto.class), eq(0L))).thenReturn(updated);

        Produto result = service.atualizar(id, product("Novo", 1));

        assertEquals(id, result.getId());
        assertEquals(created, result.getCriadoEm());
        assertEquals(8, result.getEstoque());
        assertEquals(5L, result.getQuantidadeVendida());
        verify(repository).atualizar(eq(id), any(Produto.class), eq(0L));
    }

    @Test
    void baixaEstoqueDiferenciaProdutoAusenteDeSaldoInsuficiente() {
        String id = "018f0000-0000-7000-8000-000000000004";
        when(repository.baixarEstoque(id, 4)).thenReturn(null);
        when(repository.buscarPorId(id)).thenReturn(new Document("_id", id));
        assertThrows(RegraNegocioException.class, () -> service.baixarEstoque(id, 4));
        verify(repository).buscarPorId(id);
    }

    @Test
    void carregaDoMongoEUsaHashParaBuscaDoCatalogoPersistido() {
        String id = "018f0000-0000-7000-8000-000000000015";
        Document persisted = new Document("_id", id).append("nome", "Persistido")
                .append("descricao", "D").append("preco", new Decimal128(new BigDecimal("3.00")))
                .append("categoria", "C").append("marca", "M").append("estoque", 2)
                .append("quantidadeVendida", 0L).append("criadoEm", Date.from(Instant.now()));
        when(repository.listarTodos()).thenReturn(java.util.List.of(persisted));
        ProdutoService carregado = new ProdutoService(repository);

        Produto found = carregado.buscarPorId(id);

        assertEquals("Persistido", found.getNome());
        assertEquals(java.util.List.of(id), carregado.listarTodos().stream().map(Produto::getId).toList());
        verify(repository, never()).buscarPorId(id);
    }

    @Test
    void consultaDeCategoriaEDisponibilidadeVaiAoRepositorioMongo() {
        when(repository.listar("Livros", true)).thenReturn(java.util.List.of(
                new Document("_id", "018f0000-0000-7000-8000-000000000016")
                        .append("nome", "Livro").append("preco", new Decimal128(new BigDecimal("8.00")))
                        .append("categoria", "Livros").append("marca", "M").append("estoque", 4)));
        assertEquals("Livro", service.listar("Livros", true).getFirst().getNome());
        verify(repository).listar("Livros", true);
    }

    private Produto product(String name, int stock) {
        return new Produto(name, "Descrição", new BigDecimal("20.00"), "Categoria", "Marca", "image.png", stock);
    }
}
