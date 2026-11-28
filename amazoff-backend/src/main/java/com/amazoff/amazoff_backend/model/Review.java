package com.amazoff.amazoff_backend.model;

import com.github.f4b6a3.uuid.UuidCreator;

import java.time.Instant;

public class Review {
    private String id;
    private Produto produto;
    private double nota;
    private String comentario;
    private Instant criadoEm;

    public Review() {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
    }

    public Review(Produto produto, double nota, String comentario, Instant criadoEm) {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.produto = produto;
        this.nota = nota;
        this.comentario = comentario;
        this.criadoEm = criadoEm;
    }

    public String getId() {
        return id;
    }

    public Produto getProduto() {
        return produto;
    }

    public void setProduto(Produto produto) {
        this.produto = produto;
    }

    public double getNota() {
        return nota;
    }

    public void setNota(double nota) {
        this.nota = nota;
    }

    public String getComentario() {
        return comentario;
    }

    public void setComentario(String comentario) {
        this.comentario = comentario;
    }

    public Instant getCriadoEm() {
        return criadoEm;
    }

}
