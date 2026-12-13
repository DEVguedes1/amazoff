package com.amazoff.amazoff_backend.model;

import com.amazoff.amazoff_backend.model.Enum.Status;
import com.amazoff.amazoff_backend.model.EventoMetricaProduto;
import com.github.f4b6a3.uuid.UuidCreator;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

public class Carrinho {

    private String id;
    private String clienteId;
    private Instant criadoEm;
    private Instant atualizadoEm;
    private Instant expiraEm;
    private List<ItemCarrinho> itens;
    private Status status;
    private long versao;
    private List<EventoMetricaProduto> eventosPendentesMetricas = new ArrayList<>();

    public Carrinho() {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.criadoEm = Instant.now();
        this.atualizadoEm = this.criadoEm;
        this.itens = new ArrayList<>();
        this.versao = 0L;
    }

    public Carrinho(String clienteId, Instant expiraEm, Status status) {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.clienteId = clienteId;
        this.criadoEm = Instant.now();
        this.atualizadoEm = this.criadoEm;
        this.expiraEm = expiraEm;
        this.itens = new ArrayList<>();
        this.status = status;
        this.versao = 0L;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getClienteId() { return clienteId; }
    public void setClienteId(String clienteId) {
        this.clienteId = clienteId;
    }

    public Instant getCriadoEm() { return criadoEm; }
    public void setCriadoEm(Instant criadoEm) { this.criadoEm = criadoEm; }

    public Instant getAtualizadoEm() { return atualizadoEm; }
    public void setAtualizadoEm(Instant atualizadoEm) {
        this.atualizadoEm = atualizadoEm;
    }

    public Instant getExpiraEm() { return expiraEm; }
    public void setExpiraEm(Instant expiraEm) {
        this.expiraEm = expiraEm;
    }

    public List<ItemCarrinho> getItens() { return itens; }
    public void setItens(List<ItemCarrinho> itens) {
        this.itens = new ArrayList<>(itens);
    }

    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }

    public long getVersao() { return versao; }
    public void setVersao(long versao) { this.versao = versao; }

    public List<EventoMetricaProduto> getEventosPendentesMetricas() { return eventosPendentesMetricas; }
    public void setEventosPendentesMetricas(List<EventoMetricaProduto> eventos) {
        this.eventosPendentesMetricas = eventos == null ? new ArrayList<>() : new ArrayList<>(eventos);
    }
}
