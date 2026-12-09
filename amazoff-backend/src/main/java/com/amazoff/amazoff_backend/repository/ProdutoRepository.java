package com.amazoff.amazoff_backend.repository;

import com.amazoff.amazoff_backend.model.Produto;
import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import com.mongodb.client.model.Filters;
import com.mongodb.client.model.FindOneAndUpdateOptions;
import com.mongodb.client.model.ReturnDocument;
import com.mongodb.client.model.Updates;
import org.bson.Document;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Repository
public class ProdutoRepository {
    private final MongoCollection<Document> collection;

    public ProdutoRepository(MongoDatabase database) {
        this.collection = database.getCollection("produtos", Document.class);
    }

    private Document paraDocumento(Produto produto){
        Document document = new Document("_id",produto.getId())
                .append("nome",produto.getNome())
                .append("descricao",produto.getDescricao())
                .append("preco",produto.getPreco())
                .append("categoria",produto.getCategoria())
                .append("marca",produto.getMarca())
                .append("imagem",produto.getImagem())
                .append("estoque",produto.getEstoque())
                .append("quantidadeVendida",produto.getQuantidadeVendida())
                .append("criadoEm",produto.getCriadoEm());

        return document;
    }

    public void salvar(Produto produto){
        Objects.requireNonNull(produto);

        Document produtoDocument = this.paraDocumento(produto);
        collection.insertOne(produtoDocument);
    }

    public Document buscarPorId(String id){
        return collection.find(
                Filters.eq("_id",Objects.requireNonNull(id))
        ).first();
    }

    public List<Document> listarTodos(){
        return collection.find().into(new ArrayList<>());
    }

    public Document removerPorId(String id){
        Objects.requireNonNull(id);

        return collection.findOneAndDelete(Filters.eq("_id",id));
    }

    public Document atualizar(String id, Produto produto){
        Objects.requireNonNull(id);
        Objects.requireNonNull(produto);

        return collection.findOneAndUpdate(
                Filters.eq("_id", id),
                Updates.combine(
                        Updates.set("nome", produto.getNome()),
                        Updates.set("descricao", produto.getDescricao()),
                        Updates.set("preco", produto.getPreco()),
                        Updates.set("categoria", produto.getCategoria()),
                        Updates.set("marca", produto.getMarca()),
                        Updates.set("imagem", produto.getImagem()),
                        Updates.set("estoque", produto.getEstoque()),
                        Updates.set("quantidadeVendida", produto.getQuantidadeVendida())
                        ),
                new FindOneAndUpdateOptions().returnDocument(ReturnDocument.AFTER));
    }
}
