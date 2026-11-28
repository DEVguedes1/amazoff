package com.amazoff.amazoff_backend.model;

import java.time.Instant;
import java.util.HashMap;

public class Cliente {
    private Long id;
    private String email;
    private String senhaHash;
    private HashMap<String,String> accessData;
    private Instant criadoEm;
    private Instant atualizadoEm;

    public Cliente() {
    }

    public Cliente(String email, String senhaHash, HashMap<String, String> accessData,
                   Instant criadoEm) {
        this.email = email;
        this.senhaHash = senhaHash;
        this.accessData = accessData;
        this.criadoEm = criadoEm;
    }

    public void setId(Long id) {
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
