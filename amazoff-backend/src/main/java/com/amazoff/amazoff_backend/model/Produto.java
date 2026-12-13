package com.amazoff.amazoff_backend.model;

import com.github.f4b6a3.uuid.UuidCreator;

import java.math.BigDecimal;
import java.time.Instant;

public class Produto {

    private String id;
    private String nome;
    private String descricao;
    private BigDecimal preco;
    private String categoria;
    private String marca;
    private String imagem;
    private int estoque;
    private long quantidadeVendida;
    private Instant criadoEm;
    private long versao;

    public Produto() {
        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.criadoEm = Instant.now();
        this.quantidadeVendida = 0L;
    }

    public Produto(String nome, String descricao, BigDecimal preco,
                   String categoria, String marca, String imagem,
                   int estoque) {

        this.id = UuidCreator.getTimeOrderedEpoch().toString();
        this.nome = nome;
        this.descricao = descricao;
        this.preco = preco;
        this.categoria = categoria;
        this.marca = marca;
        this.imagem = imagem;
        this.estoque = estoque;
        this.quantidadeVendida = 0L;
        this.criadoEm = Instant.now();
    }

    public Produto(String id, String nome, String descricao, BigDecimal preco,
                   String categoria, String marca, String imagem, int estoque,
                   long quantidadeVendida, Instant criadoEm) {
        this(id, nome, descricao, preco, categoria, marca, imagem, estoque, quantidadeVendida, criadoEm, 0);
    }

    public Produto(String id, String nome, String descricao, BigDecimal preco,
                   String categoria, String marca, String imagem, int estoque,
                   long quantidadeVendida, Instant criadoEm, long versao) {
        this.id = id;
        this.nome = nome;
        this.descricao = descricao;
        this.preco = preco;
        this.categoria = categoria;
        this.marca = marca;
        this.imagem = imagem;
        this.estoque = estoque;
        this.quantidadeVendida = quantidadeVendida;
        this.criadoEm = criadoEm;
        this.versao = versao;
    }

    public String getId() { return id; }

    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }

    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) {
        this.descricao = descricao;
    }

    public BigDecimal getPreco() { return preco; }
    public void setPreco(BigDecimal preco) { this.preco = preco; }

    public String getCategoria() { return categoria; }
    public void setCategoria(String categoria) {
        this.categoria = categoria;
    }

    public String getMarca() { return marca; }
    public void setMarca(String marca) { this.marca = marca; }

    public String getImagem() { return imagem; }
    public void setImagem(String imagem) { this.imagem = imagem; }

    public int getEstoque() { return estoque; }
    public void setEstoque(int estoque) { this.estoque = estoque; }

    public long getQuantidadeVendida() { return quantidadeVendida; }
    public void setQuantidadeVendida(long quantidadeVendida) {
        this.quantidadeVendida = quantidadeVendida;
    }

    public Instant getCriadoEm() { return criadoEm; }
    public long getVersao() { return versao; }
    public void setVersao(long versao) { this.versao = versao; }
}
