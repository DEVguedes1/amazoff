package com.amazoff.amazoff_backend.service;

import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.amazoff.amazoff_backend.model.EventoMetricaProduto;
import com.amazoff.amazoff_backend.repository.CassandraEventoRepository;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class EventoMetricaServiceTest {
    private final CassandraEventoRepository repository = mock(CassandraEventoRepository.class);
    private final ProdutoService produtos = mock(ProdutoService.class);
    private final EventoMetricaService service = new EventoMetricaService(repository, produtos);

    @Test
    void derivaDiaEmUtcEContaAcoesSemMultiplicarPelasUnidades() {
        String productId = "018f0000-0000-7000-8000-000000000021";
        String operationId = "c09d39b4-2d5e-4d10-b356-9899af0ba77b";
        Instant occurred = Instant.parse("2025-05-02T00:30:00Z");
        when(repository.salvarIdempotente(any(), any())).thenReturn(true);
        when(repository.listar(productId, LocalDate.parse("2025-05-02"))).thenReturn(List.of(
                new EventoMetricaProduto(operationId, productId, TipoEvento.ADICAO, occurred, 7)));

        var result = service.registrar(operationId, productId, TipoEvento.ADICAO, occurred, 7);

        assertTrue(result.criado());
        verify(repository).salvarIdempotente(any(EventoMetricaProduto.class), eq(LocalDate.parse("2025-05-02")));
        verify(repository).substituirMetrica(argThat(metric -> metric.getAdicoesCarrinho() == 1
                && metric.getVisualizacoes() == 0 && metric.getRemocoesCarrinho() == 0));
    }

    @Test
    void rejeitaProdutoIdQueNaoSejaUuidV7Canonico() {
        assertThrows(RuntimeException.class, () -> service.listar("123", LocalDate.now()));
        verifyNoInteractions(repository);
    }
}
