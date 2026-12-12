package com.amazoff.amazoff_backend.model;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class ProdutoTest {

    @Test
    void construtorPadraoGeraUuidV7EInicializaCamposEsperados() {
        Instant antes = Instant.now();

        Produto produto = new Produto();

        Instant depois = Instant.now();
        UUID id = UUID.fromString(produto.getId());
        assertEquals(7, id.version());
        assertEquals(2, id.variant());
        assertNotNull(produto.getCriadoEm());
        assertFalse(produto.getCriadoEm().isBefore(antes));
        assertFalse(produto.getCriadoEm().isAfter(depois));
        assertEquals(0L, produto.getQuantidadeVendida());
        assertNull(produto.getNome());
        assertNull(produto.getDescricao());
        assertNull(produto.getPreco());
        assertNull(produto.getCategoria());
        assertNull(produto.getMarca());
        assertNull(produto.getImagem());
        assertEquals(0, produto.getEstoque());
    }

    @Test
    void construtorParametrizadoGeraUuidV7EInicializaOsAtributos() {
        Instant antes = Instant.now();
        BigDecimal preco = new BigDecimal("129.90");

        Produto produto = new Produto("Notebook", "Descrição", preco,
                "Eletrônicos", "Marca", "notebook.png", 12);

        Instant depois = Instant.now();
        assertEquals(7, UUID.fromString(produto.getId()).version());
        assertEquals("Notebook", produto.getNome());
        assertEquals("Descrição", produto.getDescricao());
        assertSame(preco, produto.getPreco());
        assertEquals("Eletrônicos", produto.getCategoria());
        assertEquals("Marca", produto.getMarca());
        assertEquals("notebook.png", produto.getImagem());
        assertEquals(12, produto.getEstoque());
        assertEquals(0L, produto.getQuantidadeVendida());
        assertNotNull(produto.getCriadoEm());
        assertFalse(produto.getCriadoEm().isBefore(antes));
        assertFalse(produto.getCriadoEm().isAfter(depois));
    }

    @Test
    void gettersESettersPreservamOsValoresDefinidos() {
        Produto produto = new Produto();
        BigDecimal preco = new BigDecimal("8.75");

        produto.setNome("Mouse");
        produto.setDescricao("Sem fio");
        produto.setPreco(preco);
        produto.setCategoria("Acessórios");
        produto.setMarca("Marca X");
        produto.setImagem("mouse.png");
        produto.setEstoque(7);
        produto.setQuantidadeVendida(3);

        assertEquals("Mouse", produto.getNome());
        assertEquals("Sem fio", produto.getDescricao());
        assertSame(preco, produto.getPreco());
        assertEquals("Acessórios", produto.getCategoria());
        assertEquals("Marca X", produto.getMarca());
        assertEquals("mouse.png", produto.getImagem());
        assertEquals(7, produto.getEstoque());
        assertEquals(3L, produto.getQuantidadeVendida());
    }
}
