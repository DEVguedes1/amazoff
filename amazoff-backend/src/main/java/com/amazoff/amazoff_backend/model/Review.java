package com.amazoff.amazoff_backend.model;

import com.github.f4b6a3.uuid.UuidCreator;

import java.time.Instant;
import java.util.Objects;

public class Review {

    private String id;
    private String produtoId;
    private String autorId;
    private double nota;

    public String getAutorId() { return autorId; }
    public void setAutorId(String autorId) { this.autorId = autorId; }
    private String comentario;
    private Instant criadoEm;

    public Review() {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.criadoEm = Instant.now();
    }

    public Review(String produtoId, double nota, String comentario) {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.produtoId = Objects.requireNonNull(produtoId);
        this.nota = nota;
        this.comentario = comentario;
        this.criadoEm = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getProdutoId() { return produtoId; }
    public void setProdutoId(String produtoId) {
        this.produtoId = Objects.requireNonNull(produtoId);
    }

    public double getNota() { return nota; }
    public void setNota(double nota) { this.nota = nota; }

    public String getComentario() { return comentario; }
    public void setComentario(String comentario) {
        this.comentario = comentario;
    }

    public Instant getCriadoEm() { return criadoEm; }
    public void setCriadoEm(Instant criadoEm) { this.criadoEm = Objects.requireNonNull(criadoEm); }
}
