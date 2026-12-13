package com.amazoff.amazoff_backend.service;

import com.amazoff.amazoff_backend.exception.RegraNegocioException;
import com.amazoff.amazoff_backend.model.Cliente;
import com.amazoff.amazoff_backend.model.Endereco;
import com.amazoff.amazoff_backend.repository.ClienteRepository;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ClienteServiceTest {
    private final ClienteRepository repository = mock(ClienteRepository.class);
    private final ClienteService service = new ClienteService(repository);

    @Test
    void rejeitaEnderecoNuloSemGravar() {
        assertThrows(RegraNegocioException.class, () -> service.cadastrar("Ana", "ana@example.com",
                "senha-segura", null, java.util.Collections.singletonList(null)));
        verify(repository, never()).salvar(any());
    }

    @Test
    void cadastraClienteComHashEEnderecosSemExporSenha() {
        when(repository.existeEmail("ana@example.com", null)).thenReturn(false);
        when(repository.salvar(any(Cliente.class))).thenAnswer(call -> call.getArgument(0));
        Endereco address = new Endereco("Rua A", "Centro", "São Paulo", "SP", "BR", "01000-000", "10", null, "Ana", null, true);

        Cliente saved = service.cadastrar("Ana", "ANA@example.com", "senha-segura", "foto.webp", List.of(address));

        assertEquals("ana@example.com", saved.getEmail());
        assertTrue(saved.getSenhaHash().startsWith("pbkdf2-sha256$"));
        assertNotEquals("senha-segura", saved.getSenhaHash());
        assertEquals("Ana", saved.getDadosAcesso().get("nome"));
        assertEquals(1, saved.getEnderecos().size());
        verify(repository).salvar(saved);
    }

    @Test
    void rejeitaCadastroSemNomeOuComMaisDeUmEnderecoPadrao() {
        assertThrows(RegraNegocioException.class, () -> service.cadastrar(" ", "a@b.com", "123456", null, List.of()));
        Endereco first = new Endereco("Rua A", "Centro", "Cidade", "SP", "BR", "01000", "1", null, "A", null, true);
        Endereco second = new Endereco("Rua B", "Centro", "Cidade", "SP", "BR", "02000", "2", null, "A", null, true);
        assertThrows(RegraNegocioException.class,
                () -> service.cadastrar("Ana", "ana@example.com", "123456", null, new ArrayList<>(List.of(first, second))));
        verify(repository, never()).salvar(any());
    }
}
