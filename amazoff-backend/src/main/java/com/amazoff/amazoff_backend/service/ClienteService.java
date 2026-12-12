package com.amazoff.amazoff_backend.service;

import com.amazoff.amazoff_backend.exception.RecursoNaoEncontradoException;
import com.amazoff.amazoff_backend.exception.RegraNegocioException;
import com.amazoff.amazoff_backend.model.Cliente;
import com.amazoff.amazoff_backend.model.Endereco;
import com.amazoff.amazoff_backend.repository.ClienteRepository;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

import static org.springframework.http.HttpStatus.CONFLICT;

@Service
public class ClienteService {
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private final ClienteRepository repository;
    private final PasswordHasher passwordHasher = new PasswordHasher();

    public ClienteService(ClienteRepository repository) { this.repository = repository; }

    public Cliente cadastrar(String nome, String email, String senha, String foto, List<Endereco> enderecos) {
        validarPerfil(nome, email);
        validarSenha(senha);
        String emailNormalizado = normalizarEmail(email);
        if (repository.existeEmail(emailNormalizado, null)) throw new ResponseStatusException(CONFLICT, "Este e-mail já está cadastrado.");
        Cliente cliente = new Cliente();
        cliente.setEmail(emailNormalizado);
        cliente.setSenhaHash(passwordHasher.hash(senha));
        cliente.setCriadoEm(Instant.now());
        cliente.setAtualizadoEm(cliente.getCriadoEm());
        HashMap<String, String> dados = new HashMap<>();
        dados.put("nome", nome.trim());
        if (foto != null && !foto.isBlank()) dados.put("foto", foto.trim());
        cliente.setDadosAcesso(dados);
        cliente.setEnderecos(validarEnderecos(enderecos));
        return repository.salvar(cliente);
    }

    public Cliente autenticar(String email, String senha) {
        if (email == null || !EMAIL.matcher(email.trim()).matches() || senha == null) throw new RegraNegocioException("E-mail ou senha inválidos.");
        Cliente cliente = repository.converterParaCliente(repository.buscarDocumentoPorEmail(normalizarEmail(email)));
        if (cliente == null || !passwordHasher.matches(senha, cliente.getSenhaHash())) throw new RegraNegocioException("E-mail ou senha inválidos.");
        return cliente;
    }

    public Cliente buscar(String id) {
        if (id == null || id.isBlank()) throw new RegraNegocioException("ID do cliente é obrigatório.");
        Cliente cliente = repository.converterParaCliente(repository.buscarDocumentoPorId(id));
        if (cliente == null) throw new RecursoNaoEncontradoException("Cliente não encontrado: " + id);
        return cliente;
    }

    public List<Cliente> listar() { return repository.listarDocumentos().stream().map(repository::converterParaCliente).toList(); }

    public Cliente atualizar(String id, String nome, String email, String senha, String foto, List<Endereco> enderecos) {
        Cliente cliente = buscar(id);
        validarPerfil(nome, email);
        if (senha != null && !senha.isBlank()) validarSenha(senha);
        String emailNormalizado = normalizarEmail(email);
        if (repository.existeEmail(emailNormalizado, id)) throw new ResponseStatusException(CONFLICT, "Este e-mail já está cadastrado.");
        cliente.setEmail(emailNormalizado);
        HashMap<String, String> dados = cliente.getDadosAcesso() == null ? new HashMap<>() : cliente.getDadosAcesso();
        dados.put("nome", nome.trim());
        if (foto == null || foto.isBlank()) dados.remove("foto"); else dados.put("foto", foto.trim());
        cliente.setDadosAcesso(dados);
        if (senha != null && !senha.isBlank()) cliente.setSenhaHash(passwordHasher.hash(senha));
        if (enderecos != null) cliente.setEnderecos(validarEnderecos(enderecos));
        cliente.setAtualizadoEm(Instant.now());
        return repository.salvar(cliente);
    }

    public void remover(String id) {
        if (id == null || id.isBlank()) throw new RegraNegocioException("ID do cliente é obrigatório.");
        if (repository.remover(id) == null) throw new RecursoNaoEncontradoException("Cliente não encontrado: " + id);
    }

    private void validarPerfil(String nome, String email) {
        if (nome == null || nome.isBlank() || nome.trim().length() > 160) throw new RegraNegocioException("Nome deve conter entre 1 e 160 caracteres.");
        if (email == null || email.length() > 254 || !EMAIL.matcher(email.trim()).matches()) throw new RegraNegocioException("Informe um e-mail válido.");
    }
    private void validarSenha(String senha) {
        if (senha == null || senha.length() < 6 || senha.length() > 200) throw new RegraNegocioException("A senha deve conter entre 6 e 200 caracteres.");
    }
    private String normalizarEmail(String email) { return email.trim().toLowerCase(Locale.ROOT); }
    private ArrayList<Endereco> validarEnderecos(List<Endereco> enderecos) {
        ArrayList<Endereco> result = new ArrayList<>();
        if (enderecos == null) return result;
        if (enderecos.size() > 20) throw new RegraNegocioException("O cliente pode ter no máximo 20 endereços.");
        long defaults = enderecos.stream().filter(Endereco::isPadrao).count();
        if (defaults > 1) throw new RegraNegocioException("Somente um endereço pode ser padrão.");
        for (Endereco e : enderecos) {
            if (e == null || estaEmBranco(e.getDestinatario()) || estaEmBranco(e.getRua()) || estaEmBranco(e.getNumero()) || estaEmBranco(e.getBairro())
                    || estaEmBranco(e.getCidade()) || estaEmBranco(e.getEstado()) || estaEmBranco(e.getCodigoPostal()) || estaEmBranco(e.getPais())) {
                throw new RegraNegocioException("Endereço exige destinatário, rua, número, bairro, cidade, estado, código postal e país.");
            }
            result.add(e);
        }
        return result;
    }
    private boolean estaEmBranco(String valor) { return valor == null || valor.isBlank(); }
}
