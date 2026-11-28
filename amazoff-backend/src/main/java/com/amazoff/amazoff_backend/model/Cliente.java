package com.amazoff.amazoff_backend.model;

import com.github.f4b6a3.uuid.UuidCreator;

import java.time.Instant;
import java.util.HashMap;

public class Cliente {
    private String id;
    private String email;
    private String senhaHash;
    private HashMap<String,String> accessData;
    private Instant criadoEm;
    private Instant atualizadoEm;

    public Cliente() {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
    }

    public Cliente(String email, String senhaHash, HashMap<String, String> accessData,
                   Instant criadoEm) {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.email = email;
        this.senhaHash = senhaHash;
        this.accessData = accessData;
        this.criadoEm = criadoEm;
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

    public HashMap<String, String> getAccessData() {
        return accessData;
    }

    public void setAccessData(HashMap<String, String> accessData) {
        this.accessData = accessData;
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
}
