package com.amazoff.amazoff_backend.model;

import com.github.f4b6a3.uuid.UuidCreator;

import java.time.Instant;
import java.util.ArrayList;

public class Carrinho {
    private String id;
    private Cliente cliente;
    private Instant criadoEm;
    private Instant atualizadoEm;
    private Instant expiraEm;
    private ArrayList<itemCarrinho> items;
    private Status status;

    public Carrinho() {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
    }

    public Carrinho(Cliente cliente, Instant criadoEm, Instant atualizadoEm,
                    Instant expiraEm, ArrayList<itemCarrinho> items, Status status) {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.cliente = cliente;
        this.criadoEm = criadoEm;
        this.atualizadoEm = atualizadoEm;
        this.expiraEm = expiraEm;
        this.items = items;
        this.status = status;
    }

    public String getId() {
        return id;
    }

    public Cliente getCliente() {
        return cliente;
    }

    public void setCliente(Cliente cliente) {
        this.cliente = cliente;
    }

    public Instant getCriadoEm() {
        return criadoEm;
    }

    public Instant getAtualizadoEm() {
        return atualizadoEm;
    }

    public void setAtualizadoEm(Instant atualizadoEm) {
        this.atualizadoEm = atualizadoEm;
    }

    public Instant getExpiraEm() {
        return expiraEm;
    }

    public void setExpiraEm(Instant expiraEm) {
        this.expiraEm = expiraEm;
    }

    public ArrayList<itemCarrinho> getItems() {
        return items;
    }

    public void setItems(ArrayList<itemCarrinho> items) {
        this.items = items;
    }

    public Status getStatus() {
        return status;
    }

    public void setStatus(Status status) {
        this.status = status;
    }
}
