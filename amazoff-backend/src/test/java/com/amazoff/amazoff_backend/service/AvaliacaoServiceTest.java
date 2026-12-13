package com.amazoff.amazoff_backend.service;

import com.amazoff.amazoff_backend.exception.RegraNegocioException;
import com.amazoff.amazoff_backend.model.Review;
import com.amazoff.amazoff_backend.repository.AvaliacaoRepository;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AvaliacaoServiceTest {
    private final AvaliacaoRepository repository = mock(AvaliacaoRepository.class);
    private final ProdutoService produtos = mock(ProdutoService.class);
    private final ClienteService clientes = mock(ClienteService.class);
    private final AvaliacaoService service = new AvaliacaoService(repository, produtos, clientes);

    @Test
    void associaAvaliacaoAoProdutoDepoisDeConfirmarSuaExistencia() {
        String id = "018f0000-0000-7000-8000-000000000011";
        when(repository.salvar(any(Review.class))).thenAnswer(call -> call.getArgument(0));

        Review review = service.cadastrar("autor", id, 4.5, "Muito bom");

        assertEquals("autor", review.getAutorId());
        verify(clientes).buscar("autor");
        assertEquals(id, review.getProdutoId());
        assertEquals(4.5, review.getNota());
        verify(produtos).buscarPorId(id);
        verify(repository).salvar(review);
    }

    @Test
    void consultaPeloAutor() {
        service.listarPorCliente("autor");
        verify(clientes).buscar("autor");
        verify(repository).listarPorCliente("autor");
    }

    @Test
    void rejeitaNotaForaDaEscalaAntesDePersistir() {
        assertThrows(RegraNegocioException.class, () -> service.cadastrar("autor", "018f0000-0000-7000-8000-000000000012", 6, "Ruim"));
        verifyNoInteractions(repository, produtos, clientes);
    }

    @Test
    void calculaMediaApenasComAvaliacoesDoProdutoERepresentaListaVazia() {
        String id = "018f0000-0000-7000-8000-000000000013";
        when(repository.listarPorProduto(id)).thenReturn(java.util.List.of(
                new Review(id, 4.0, "A"), new Review(id, 2.0, "B")));
        assertEquals(3.0, service.calcularMediaPorProduto(id).orElseThrow());
        when(repository.listarPorProduto(id)).thenReturn(java.util.List.of());
        assertTrue(service.calcularMediaPorProduto(id).isEmpty());
    }
}
