package com.amazoff.amazoff_backend.api;

import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.amazoff.amazoff_backend.model.EventoMetricaProduto;
import com.amazoff.amazoff_backend.model.MetricaDiariaProduto;
import com.amazoff.amazoff_backend.service.EventoMetricaService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
public class EventoMetricaController {
    private final EventoMetricaService servico;
    public EventoMetricaController(EventoMetricaService servico) { this.servico = servico; }
    public record EventRequest(@NotBlank String operacaoId, @NotBlank String produtoId,
                               @NotNull TipoEvento tipo, @NotNull Instant ocorridoEm,
                               @Min(0) long quantidadeUnidades) {}
    public record EventResponse(EventoMetricaProduto evento, boolean criado) {}

    @PostMapping("/eventos")
    @ResponseStatus(HttpStatus.CREATED)
    public EventResponse registrar(@Valid @RequestBody EventRequest requisicao) {
        var resultado = servico.registrar(requisicao.operacaoId(), requisicao.produtoId(), requisicao.tipo(), requisicao.ocorridoEm(), requisicao.quantidadeUnidades());
        return new EventResponse(resultado.evento(), resultado.criado());
    }
    @GetMapping("/eventos")
    public List<EventoMetricaProduto> eventos(@RequestParam String produtoId, @RequestParam LocalDate diaUtc) {
        return servico.listar(produtoId, diaUtc);
    }
    @GetMapping("/metricas")
    public List<MetricaDiariaProduto> metricas(@RequestParam String produtoId,
                                               @RequestParam LocalDate inicio, @RequestParam LocalDate fim) {
        return servico.metricas(produtoId, inicio, fim);
    }
}
