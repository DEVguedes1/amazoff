
package com.amazoff.amazoff_backend.repository;

import com.amazoff.amazoff_backend.model.Produto;
import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import com.mongodb.client.model.Filters;
import com.mongodb.client.model.FindOneAndUpdateOptions;
import com.mongodb.client.model.ReturnDocument;
import com.mongodb.client.model.Updates;
import org.bson.Document;
import org.bson.types.Decimal128;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.Date;

public class ProdutoRepository {

    private final MongoCollection<Document> collection;

    public ProdutoRepository(MongoDatabase database) {
        this.collection = database.getCollection("produtos", Document.class);
        this.collection.createIndex(new Document("categoria", 1));
        this.collection.createIndex(new Document("estoque", 1));
    }

    private void validarId(String id) {
        Objects.requireNonNull(id, "O ID não pode ser nulo.");

        if (id.isBlank()) {
            throw new IllegalArgumentException("O ID não pode ser vazio.");
        }

        try {
            UUID uuid = UUID.fromString(id);

            if (!uuid.toString().equalsIgnoreCase(id)) {
                throw new IllegalArgumentException("Formato de UUID inválido.");
            }
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("ID do produto inválido.", e);
        }
    }

    private void validarQuantidade(int quantidade) {
        if (quantidade <= 0) {
            throw new IllegalArgumentException(
                    "A quantidade deve ser maior que zero."
            );
        }
    }

    private Document paraDocumento(Produto produto) {
        return new Document("_id", produto.getId())
                .append("nome", produto.getNome())
                .append("descricao", produto.getDescricao())
                .append("preco", produto.getPreco() == null ? null : new Decimal128(produto.getPreco()))
                .append("categoria", produto.getCategoria())
                .append("marca", produto.getMarca())
                .append("imagem", produto.getImagem())
                .append("estoque", produto.getEstoque())
                .append("quantidadeVendida", produto.getQuantidadeVendida())
                .append("versao", produto.getVersao())
                .append("criadoEm", produto.getCriadoEm() == null ? null : Date.from(produto.getCriadoEm()));
    }

    public void salvar(Produto produto) {
        Objects.requireNonNull(produto, "O produto não pode ser nulo.");
        validarId(produto.getId());

        if (produto.getEstoque() < 0) {
            throw new IllegalArgumentException("O estoque não pode ser negativo.");
        }

        if (produto.getQuantidadeVendida() < 0) {
            throw new IllegalArgumentException(
                    "A quantidade vendida não pode ser negativa."
            );
        }

        collection.insertOne(paraDocumento(produto));
    }

    public Document buscarPorId(String id) {
        validarId(id);

        return collection.find(Filters.eq("_id", id)).first();
    }

    public List<Document> listarTodos() {
        return collection.find().into(new ArrayList<>());
    }

    public List<Document> listar(String categoria, Boolean disponivel) {
        var filtros = new ArrayList<org.bson.conversions.Bson>();
        if (categoria != null && !categoria.isBlank()) filtros.add(Filters.eq("categoria", categoria));
        if (disponivel != null) filtros.add(disponivel ? Filters.gt("estoque", 0) : Filters.eq("estoque", 0));
        return (filtros.isEmpty() ? collection.find() : collection.find(Filters.and(filtros)))
                .sort(new Document("_id", 1)).into(new ArrayList<>());
    }

    public Document removerPorId(String id) {
        validarId(id);

        return collection.findOneAndDelete(Filters.eq("_id", id));
    }

    public Document atualizar(String id, Produto produto) {
        return atualizar(id, produto, produto.getVersao());
    }

    public Document atualizar(String id, Produto produto, long versaoEsperada) {
        validarId(id);
        Objects.requireNonNull(produto, "O produto não pode ser nulo.");

        if (produto.getEstoque() < 0) {
            throw new IllegalArgumentException("O estoque não pode ser negativo.");
        }

        return collection.findOneAndUpdate(
                Filters.and(Filters.eq("_id", id),
                        versaoEsperada == 0
                                ? Filters.or(Filters.eq("versao", 0), Filters.exists("versao", false))
                                : Filters.eq("versao", versaoEsperada)),
                Updates.combine(
                        Updates.set("nome", produto.getNome()),
                        Updates.set("descricao", produto.getDescricao()),
                        Updates.set("preco", produto.getPreco() == null ? null : new Decimal128(produto.getPreco())),
                        Updates.set("categoria", produto.getCategoria()),
                        Updates.set("marca", produto.getMarca()),
                        Updates.set("imagem", produto.getImagem()),
                        Updates.inc("versao", 1)
                ),
                new FindOneAndUpdateOptions()
                        .returnDocument(ReturnDocument.AFTER)
        );
    }

    public Document baixarEstoque(String id, int quantidade) {
        validarId(id);
        validarQuantidade(quantidade);

        return collection.findOneAndUpdate(
                Filters.and(
                        Filters.eq("_id", id),
                        Filters.gte("estoque", quantidade)
                ),
                Updates.combine(Updates.inc("estoque", -quantidade), Updates.inc("versao", 1)),
                new FindOneAndUpdateOptions()
                        .returnDocument(ReturnDocument.AFTER)
        );
    }

    public Document reporEstoque(String id, int quantidade) {
        validarId(id);
        validarQuantidade(quantidade);

        return collection.findOneAndUpdate(
                Filters.eq("_id", id),
                Updates.combine(Updates.inc("estoque", quantidade), Updates.inc("versao", 1)),
                new FindOneAndUpdateOptions()
                        .returnDocument(ReturnDocument.AFTER)
        );
    }

    public Document definirEstoque(String id, int quantidade) {
        validarId(id);
        if (quantidade < 0) throw new IllegalArgumentException("O estoque não pode ser negativo.");
        return collection.findOneAndUpdate(
                Filters.eq("_id", id),
                Updates.combine(Updates.set("estoque", quantidade), Updates.inc("versao", 1)),
                new FindOneAndUpdateOptions().returnDocument(ReturnDocument.AFTER)
        );
    }

    public Document registrarVenda(String id, int quantidade) {
        validarId(id);
        validarQuantidade(quantidade);

        return collection.findOneAndUpdate(
                Filters.and(
                        Filters.eq("_id", id),
                        Filters.gte("estoque", quantidade)
                ),
                Updates.combine(
                        Updates.inc("estoque", -quantidade),
                        Updates.inc("quantidadeVendida", quantidade),
                        Updates.inc("versao", 1)
                ),
                new FindOneAndUpdateOptions()
                        .returnDocument(ReturnDocument.AFTER)
        );
    }
}
