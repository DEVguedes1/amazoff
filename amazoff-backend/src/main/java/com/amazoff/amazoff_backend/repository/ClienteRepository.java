package com.amazoff.amazoff_backend.repository;

import com.amazoff.amazoff_backend.model.Cliente;
import com.amazoff.amazoff_backend.model.Endereco;
import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import com.mongodb.client.model.Filters;
import com.mongodb.client.model.ReplaceOptions;
import org.bson.Document;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;

@Repository
public class ClienteRepository {
    private final MongoCollection<Document> collection;
    public ClienteRepository(MongoDatabase database) { collection = database.getCollection("clientes"); }

    public Cliente salvar(Cliente cliente) {
        collection.replaceOne(Filters.eq("_id", cliente.getId()), paraDocumento(cliente), new ReplaceOptions().upsert(true));
        return cliente;
    }
    public Document buscarDocumentoPorId(String id) { return collection.find(Filters.eq("_id", id)).first(); }
    public Document buscarDocumentoPorEmail(String email) { return collection.find(Filters.eq("email", email)).first(); }
    public boolean existeEmail(String email, String ignorarId) {
        Document found = collection.find(Filters.and(Filters.eq("email", email), Filters.ne("_id", ignorarId))).first();
        return found != null;
    }
    public List<Document> listarDocumentos() { return collection.find().into(new ArrayList<>()); }
    public Document remover(String id) { return collection.findOneAndDelete(Filters.eq("_id", id)); }

    public Document paraDocumento(Cliente cliente) {
        List<Document> enderecos = cliente.getEnderecos() == null ? List.of() : cliente.getEnderecos().stream().map(this::paraEndereco).toList();
        Map<String, String> dados = cliente.getDadosAcesso() == null ? Map.of() : cliente.getDadosAcesso();
        return new Document("_id", cliente.getId()).append("email", cliente.getEmail())
                .append("senhaHash", cliente.getSenhaHash()).append("dadosAcesso", new Document(dados))
                .append("criadoEm", cliente.getCriadoEm() == null ? null : Date.from(cliente.getCriadoEm()))
                .append("atualizadoEm", cliente.getAtualizadoEm() == null ? null : Date.from(cliente.getAtualizadoEm()))
                .append("enderecos", enderecos);
    }
    public Cliente converterParaCliente(Document documento) {
        if (documento == null) return null;
        Cliente cliente = new Cliente();
        cliente.setId(documento.getString("_id"));
        cliente.setEmail(documento.getString("email"));
        cliente.setSenhaHash(documento.getString("senhaHash"));
        Document dados = documento.get("dadosAcesso", Document.class);
        java.util.HashMap<String, String> dadosAcesso = new java.util.HashMap<>();
        if (dados != null) dados.forEach((chave, valor) -> { if (valor instanceof String texto) dadosAcesso.put(chave, texto); });
        cliente.setDadosAcesso(dadosAcesso);
        cliente.setEnderecos(documento.getList("enderecos", Document.class, List.of()).stream().map(this::converterParaEndereco).collect(java.util.stream.Collectors.toCollection(ArrayList::new)));
        Object criado = documento.get("criadoEm");
        if (criado instanceof Date date) cliente.setCriadoEm(date.toInstant());
        if (documento.get("atualizadoEm") instanceof Date date) cliente.setAtualizadoEm(date.toInstant());
        return cliente;
    }
    private Document paraEndereco(Endereco e) {
        return new Document("id", e.getId()).append("rua", e.getRua()).append("bairro", e.getBairro())
                .append("cidade", e.getCidade()).append("estado", e.getEstado()).append("pais", e.getPais())
                .append("codigoPostal", e.getCodigoPostal()).append("numero", e.getNumero())
                .append("complemento", e.getComplemento()).append("destinatario", e.getDestinatario())
                .append("instrucaoEntrega", e.getInstrucaoEntrega()).append("padrao", e.isPadrao());
    }
    private Endereco converterParaEndereco(Document d) {
        Endereco e = new Endereco(); e.setId(d.getString("id")); e.setRua(d.getString("rua")); e.setBairro(d.getString("bairro"));
        e.setCidade(d.getString("cidade")); e.setEstado(d.getString("estado")); e.setPais(d.getString("pais"));
        e.setCodigoPostal(d.getString("codigoPostal")); e.setNumero(d.getString("numero")); e.setComplemento(d.getString("complemento"));
        e.setDestinatario(d.getString("destinatario")); e.setInstrucaoEntrega(d.getString("instrucaoEntrega"));
        e.setPadrao(Boolean.TRUE.equals(d.getBoolean("padrao"))); return e;
    }
}
