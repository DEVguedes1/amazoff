package com.amazoff.amazoff_backend.model;

import com.github.f4b6a3.uuid.UuidCreator;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;

public class Cliente {
    private String id;
    private String email;
    private String senhaHash;
    private HashMap<String,String> dadosAcesso;
    private Instant criadoEm;
    private Instant atualizadoEm;
    private ArrayList<Endereco> enderecos;

    public Cliente() {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
    }

    public Cliente(String email, String senhaHash, HashMap<String, String> dadosAcesso,
                   Instant criadoEm, Instant atualizadoEm, ArrayList<Endereco> enderecos) {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.email = email;
        this.senhaHash = senhaHash;
        this.dadosAcesso = dadosAcesso;
        this.criadoEm = criadoEm;
        this.atualizadoEm = atualizadoEm;
        this.enderecos = enderecos;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getSenhaHash() {
        return senhaHash;
    }

    public void setSenhaHash(String senhaHash) {
        this.senhaHash = senhaHash;
    }

    public HashMap<String, String> getDadosAcesso() {
        return dadosAcesso;
    }

    public void setDadosAcesso(HashMap<String, String> dadosAcesso) {
        this.dadosAcesso = dadosAcesso;
    }

    public Instant getCriadoEm() {
        return criadoEm;
    }

    public void setCriadoEm(Instant criadoEm) { this.criadoEm = criadoEm; }

    public Instant getAtualizadoEm() {
        return atualizadoEm;
    }

    public void setAtualizadoEm(Instant atualizadoEm) {
        this.atualizadoEm = atualizadoEm;
    }

    public ArrayList<Endereco> getEnderecos() {
        return enderecos;
    }

    public void setEnderecos(ArrayList<Endereco> enderecos) {
        this.enderecos = enderecos;
    }
}
