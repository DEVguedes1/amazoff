package com.amazoff.amazoff_backend;

import com.amazoff.amazoff_backend.cart.CartMenu;
import com.amazoff.amazoff_backend.service.AvaliacaoService;
import com.amazoff.amazoff_backend.service.ClienteService;
import com.amazoff.amazoff_backend.service.EventoMetricaService;
import com.amazoff.amazoff_backend.service.ProdutoService;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.Scanner;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.*;

class CliMenuTest {
    private CliMenu menu(ClienteService clientes, ProdutoService produtos, AvaliacaoService avaliacoes, EventoMetricaService eventos) {
            return new CliMenu(clientes, produtos, avaliacoes, eventos, mock(CartMenu.class));
    }

    @Test void navegaPeloBancoEVoltaAoMenuPrincipal() {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        PrintStream original = System.out;
        try {
            System.setOut(new PrintStream(output, true, StandardCharsets.UTF_8));
            menu(mock(ClienteService.class), mock(ProdutoService.class), mock(AvaliacaoService.class), mock(EventoMetricaService.class))
                    .interagir(new Scanner("1\n0\n0\n"));
        } finally { System.setOut(original); }
        String text = output.toString(StandardCharsets.UTF_8);
        assertTrue(text.contains("Apache Cassandra"));
        assertTrue(text.contains("Cliente"));
        assertTrue(text.indexOf("=== MongoDB ===") < text.lastIndexOf("Banco de dados"));
    }

    @Test void entradaInvalidaNaoEncerraMenu() {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        PrintStream original = System.out;
        try {
            System.setOut(new PrintStream(output, true, StandardCharsets.UTF_8));
            menu(mock(ClienteService.class), mock(ProdutoService.class), mock(AvaliacaoService.class), mock(EventoMetricaService.class))
                    .interagir(new Scanner("x\n0\n"));
        } finally { System.setOut(original); }
        assertTrue(output.toString(StandardCharsets.UTF_8).contains("Opção inválida"));
        assertTrue(output.toString(StandardCharsets.UTF_8).contains("Banco de dados"));
    }

    @Test void selecionaRiakEVoltaSemReiniciar() {
        CartMenu carrinho = mock(CartMenu.class);
        ClienteService clientes = mock(ClienteService.class);
        var cliente = new com.amazoff.amazoff_backend.model.Cliente();
        cliente.setId("cliente-1");
        when(clientes.autenticar("a@b.com", "senha123")).thenReturn(cliente);
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        PrintStream original = System.out;
        try {
            System.setOut(new PrintStream(output, true, StandardCharsets.UTF_8));
            new CliMenu(clientes, mock(ProdutoService.class), mock(AvaliacaoService.class),
                    mock(EventoMetricaService.class), carrinho)
                    .interagir(new Scanner("2\n1\n1\n2\na@b.com\nsenha123\n0\n0\n2\n4\n2\n0\n"));
        } finally { System.setOut(original); }
        verify(carrinho, only()).interagir(any(Scanner.class), eq("cliente-1"));
        assertTrue(output.toString(StandardCharsets.UTF_8).contains("Banco de dados"));
    }

    @Test void cadastroChamaServicoEPermiteVoltarMesmoAposFalha() {
        ClienteService clientes = mock(ClienteService.class);
        when(clientes.cadastrar(anyString(), anyString(), anyString(), anyString(), any())).thenThrow(new RuntimeException("Mongo indisponível"));
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        PrintStream original = System.out;
        try {
            System.setOut(new PrintStream(output, true, StandardCharsets.UTF_8));
            menu(clientes, mock(ProdutoService.class), mock(AvaliacaoService.class), mock(EventoMetricaService.class))
                    .interagir(new Scanner("1\n1\n1\nNome\na@b.com\nsenha123\n\nn\n0\n0\n"));
        } finally { System.setOut(original); }
        verify(clientes).cadastrar("Nome", "a@b.com", "senha123", "", null);
        assertTrue(output.toString(StandardCharsets.UTF_8).contains("Mongo indisponível"));
        assertTrue(output.toString(StandardCharsets.UTF_8).contains("Banco de dados"));
    }
}
