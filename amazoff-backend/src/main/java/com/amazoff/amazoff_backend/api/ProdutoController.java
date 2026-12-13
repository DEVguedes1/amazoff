package com.amazoff.amazoff_backend.api;

import com.amazoff.amazoff_backend.model.Produto;
import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.amazoff.amazoff_backend.service.EventoMetricaService;
import com.amazoff.amazoff_backend.service.ProdutoService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/produtos")
public class ProdutoController {
    private final ProdutoService servico;
    private final EventoMetricaService eventoMetricaService;

    public ProdutoController(
            ProdutoService servico,
            EventoMetricaService eventoMetricaService
    ) {
        this.servico = servico;
        this.eventoMetricaService = eventoMetricaService;
    }

    public record ProdutoRequest(@NotBlank String nome, String descricao,
                                 @NotNull @DecimalMin("0.01") BigDecimal preco,
                                 @NotBlank String categoria, @NotBlank String marca,
                                 String imagem, @Min(0) int estoque) {
        Produto toProduto() {
            return new Produto(nome, descricao, preco, categoria, marca, imagem, estoque);
        }
    }
    public record QuantidadeRequest(@Min(1) int quantidade) {}
    public record DefinicaoEstoqueRequest(@Min(0) int quantidade) {}

    @GetMapping
    public List<Produto> listar() { return servico.listarTodos(); }

    @GetMapping("/{id}")
    public Produto buscar(@PathVariable String id) {
        Produto produto = servico.buscarPorId(id);

        String operacaoId = UUID.randomUUID().toString();

        try {
            eventoMetricaService.registrar(operacaoId, produto.getId(), TipoEvento.VISUALIZACAO, Instant.now(), 0);
        } catch (RuntimeException falhaMetrica) {
            System.getLogger(getClass().getName()).log(System.Logger.Level.WARNING,
                    "Detalhe do produto exibido; evento de visualização pendente para repetição.", falhaMetrica);
        }

        return produto;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Produto criar(@Valid @RequestBody ProdutoRequest requisicao) { return servico.salvar(requisicao.toProduto()); }

    @PutMapping("/{id}")
    public Produto atualizar(@PathVariable String id, @Valid @RequestBody ProdutoRequest requisicao) {
        return servico.atualizar(id, requisicao.toProduto());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remover(@PathVariable String id) { servico.remover(id); }

    @PostMapping("/{id}/estoque/baixas")
    public Produto baixar(@PathVariable String id, @Valid @RequestBody QuantidadeRequest requisicao) {
        return servico.baixarEstoque(id, requisicao.quantidade());
    }

    @PostMapping("/{id}/estoque/reposicoes")
    public Produto repor(@PathVariable String id, @Valid @RequestBody QuantidadeRequest requisicao) {
        return servico.reporEstoque(id, requisicao.quantidade());
    }

    @PutMapping("/{id}/estoque")
    public Produto definirEstoque(@PathVariable String id, @Valid @RequestBody DefinicaoEstoqueRequest requisicao) {
        return servico.definirEstoque(id, requisicao.quantidade());
    }

    @PostMapping("/{id}/vendas")
    public Produto vender(@PathVariable String id, @Valid @RequestBody QuantidadeRequest requisicao) {
        return servico.registrarVenda(id, requisicao.quantidade());
    }
}
