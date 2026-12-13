package com.amazoff.amazoff_backend.api;

import com.amazoff.amazoff_backend.model.Cliente;
import com.amazoff.amazoff_backend.model.Endereco;
import com.amazoff.amazoff_backend.service.ClienteService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/clientes")
public class ClienteController {
    private final ClienteService servico;
    public ClienteController(ClienteService servico) { this.servico = servico; }

    public record ClienteRequest(@NotBlank String nome, @NotBlank @Email String email,
                                 String senha, String foto, List<Endereco> enderecos) {}
    public record LoginRequest(@NotBlank @Email String email, @NotBlank String senha) {}
    public record ClienteResponse(String id, String nome, String email, String foto,
                                  Instant criadoEm, Instant atualizadoEm, List<Endereco> enderecos) {
        static ClienteResponse from(Cliente cliente) {
            Map<String, String> dados = cliente.getDadosAcesso() == null ? Map.of() : cliente.getDadosAcesso();
            return new ClienteResponse(cliente.getId(), dados.getOrDefault("nome", ""), cliente.getEmail(),
                    dados.get("foto"), cliente.getCriadoEm(), cliente.getAtualizadoEm(),
                    cliente.getEnderecos() == null ? List.of() : List.copyOf(cliente.getEnderecos()));
        }
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ClienteResponse cadastrar(@Valid @RequestBody ClienteRequest request) {
        return ClienteResponse.from(servico.cadastrar(request.nome(), request.email(), request.senha(), request.foto(), request.enderecos()));
    }
    @PostMapping("/sessao")
    public ClienteResponse autenticar(@Valid @RequestBody LoginRequest request, jakarta.servlet.http.HttpServletRequest http) {
        Cliente cliente = servico.autenticar(request.email(), request.senha());
        HttpSession anterior = http.getSession(false);
        if (anterior != null) anterior.invalidate();
        http.getSession().setAttribute("clienteId", cliente.getId());
        return ClienteResponse.from(cliente);
    }
    @DeleteMapping("/sessao")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void sair(jakarta.servlet.http.HttpServletRequest http) {
        HttpSession sessao = http.getSession(false);
        if (sessao != null) sessao.invalidate();
    }
    @GetMapping
    public List<ClienteResponse> listar() { return servico.listar().stream().map(ClienteResponse::from).toList(); }
    @GetMapping("/{id}")
    public ClienteResponse buscar(@PathVariable String id) { return ClienteResponse.from(servico.buscar(id)); }
    @PutMapping("/{id}")
    public ClienteResponse atualizar(@PathVariable String id, @Valid @RequestBody ClienteRequest request) {
        return ClienteResponse.from(servico.atualizar(id, request.nome(), request.email(), request.senha(), request.foto(), request.enderecos()));
    }
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remover(@PathVariable String id) { servico.remover(id); }
}
