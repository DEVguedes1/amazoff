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
    private final AvaliacaoService service = new AvaliacaoService(repository, produtos);

    @Test
    void associaAvaliacaoAoProdutoDepoisDeConfirmarSuaExistencia() {
        String id = "018f0000-0000-7000-8000-000000000011";
        when(repository.salvar(any(Review.class))).thenAnswer(call -> call.getArgument(0));

        Review review = service.cadastrar(id, 4.5, "Muito bom");

        assertEquals(id, review.getProdutoId());
        assertEquals(4.5, review.getNota());
        verify(produtos).buscarPorId(id);
        verify(repository).salvar(review);
    }

    @Test
    void rejeitaNotaForaDaEscalaAntesDePersistir() {
        assertThrows(RegraNegocioException.class, () -> service.cadastrar("018f0000-0000-7000-8000-000000000012", 6, "Ruim"));
        verifyNoInteractions(repository, produtos);
    }
}
