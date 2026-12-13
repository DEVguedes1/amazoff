package com.amazoff.amazoff_backend.repository;

import com.amazoff.amazoff_backend.model.Review;
import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import com.mongodb.client.model.Filters;
import org.bson.Document;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

@Repository
public class AvaliacaoRepository {
    private final MongoCollection<Document> collection;
    public AvaliacaoRepository(MongoDatabase database) {
        collection = database.getCollection("avaliacoes");
        collection.createIndex(new Document("autorId", 1).append("criadoEm", -1).append("_id", -1));
        collection.createIndex(new Document("produtoId", 1).append("criadoEm", -1).append("_id", -1));
    }
    public Review salvar(Review review) {
        collection.insertOne(paraDocumento(review)); return review;
    }
    public List<Review> listarPorProduto(String produtoId) {
        return listar("produtoId", produtoId);
    }
    public List<Review> listarPorCliente(String autorId) {
        return listar("autorId", autorId);
    }
    private List<Review> listar(String campo, String id) {
        return collection.find(Filters.eq(campo, id)).sort(new Document("criadoEm", -1).append("_id", -1))
                .into(new ArrayList<>()).stream().map(this::converterParaAvaliacao).toList();
    }
    public Document paraDocumento(Review review) {
        return new Document("_id", review.getId()).append("produtoId", review.getProdutoId()).append("nota", review.getNota())
                .append("autorId", review.getAutorId()).append("comentario", review.getComentario()).append("criadoEm", Date.from(review.getCriadoEm()));
    }
    private Review converterParaAvaliacao(Document documento) {
        Review avaliacao = new Review(); avaliacao.setId(documento.getString("_id")); avaliacao.setProdutoId(documento.getString("produtoId"));
        avaliacao.setAutorId(documento.getString("autorId"));
        Object nota = documento.get("nota"); if (nota instanceof Number numero) avaliacao.setNota(numero.doubleValue());
        avaliacao.setComentario(documento.getString("comentario"));
        Object criadoEm = documento.get("criadoEm"); if (criadoEm instanceof Date data) avaliacao.setCriadoEm(data.toInstant());
        return avaliacao;
    }
}
