package com.amazoff.amazoff_backend.model;

import com.github.f4b6a3.uuid.UuidCreator;

public class Endereco {
    private String id;
    private Cliente cliente;
    private String rua;
    private String bairro;
    private String cidade;
    private String estado;
    private String pais;
    private String codigoPostal;
    private String numero;
    private String complemento;
    private String destinatario;
    private String entregaInstrucao;

    public Endereco() {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
    }

    public Endereco(Cliente cliente, String rua, String bairro, String cidade,
                    String estado, String pais, String codigoPostal, String numero,
                    String complemento, String destinatario, String entregaInstrucao) {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.cliente = cliente;
        this.rua = rua;
        this.bairro = bairro;
        this.cidade = cidade;
        this.estado = estado;
        this.pais = pais;
        this.codigoPostal = codigoPostal;
        this.numero = numero;
        this.complemento = complemento;
        this.destinatario = destinatario;
        this.entregaInstrucao = entregaInstrucao;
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

    public String getRua() {
        return rua;
    }

    public void setRua(String rua) {
        this.rua = rua;
    }

    public String getBairro() {
        return bairro;
    }

    public void setBairro(String bairro) {
        this.bairro = bairro;
    }

    public String getCidade() {
        return cidade;
    }

    public void setCidade(String cidade) {
        this.cidade = cidade;
    }

    public String getEstado() {
        return estado;
    }

    public void setEstado(String estado) {
        this.estado = estado;
    }

    public String getPais() {
        return pais;
    }

    public void setPais(String pais) {
        this.pais = pais;
    }

    public String getCodigoPostal() {
        return codigoPostal;
    }

    public void setCodigoPostal(String codigoPostal) {
        this.codigoPostal = codigoPostal;
    }

    public String getNumero() {
        return numero;
    }

    public void setNumero(String numero) {
        this.numero = numero;
    }

    public String getComplemento() {
        return complemento;
    }

    public void setComplemento(String complemento) {
        this.complemento = complemento;
    }

    public String getDestinatario() {
        return destinatario;
    }

    public void setDestinatario(String destinatario) {
        this.destinatario = destinatario;
    }

    public String getEntregaInstrucao() {
        return entregaInstrucao;
    }

    public void setEntregaInstrucao(String entregaInstrucao) {
        this.entregaInstrucao = entregaInstrucao;
    }
}
