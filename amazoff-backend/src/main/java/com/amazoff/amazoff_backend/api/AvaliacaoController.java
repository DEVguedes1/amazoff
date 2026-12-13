package com.amazoff.amazoff_backend.api;

import com.amazoff.amazoff_backend.model.Review;
import com.amazoff.amazoff_backend.service.AvaliacaoService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/avaliacoes")
public class AvaliacaoController {
    private final AvaliacaoService servico;
    public AvaliacaoController(AvaliacaoService servico) { this.servico = servico; }
    public record AvaliacaoRequest(@NotBlank String produtoId, @DecimalMin("1.0") @DecimalMax("5.0") double nota,
                                   @NotBlank String comentario) {}
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Review cadastrar(@Valid @RequestBody AvaliacaoRequest request,
                             @SessionAttribute(name = "clienteId", required = false) String autorId) {
        if (autorId == null) throw new org.springframework.web.server.ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Entre novamente para avaliar.");
        return servico.cadastrar(autorId, request.produtoId(), request.nota(), request.comentario());
    }
    @GetMapping(params = {"autorId", "!produtoId"})
    public List<Review> listarPorCliente(@RequestParam String autorId) {
        return servico.listarPorCliente(autorId);
    }
    @GetMapping(params = {"produtoId", "!autorId"})
    public List<Review> listarPorProduto(@RequestParam String produtoId) { return servico.listarPorProduto(produtoId); }
}
