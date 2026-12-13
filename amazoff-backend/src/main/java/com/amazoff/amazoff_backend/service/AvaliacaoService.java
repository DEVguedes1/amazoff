package com.amazoff.amazoff_backend.service;

import com.amazoff.amazoff_backend.exception.RegraNegocioException;
import com.amazoff.amazoff_backend.model.Review;
import com.amazoff.amazoff_backend.repository.AvaliacaoRepository;

import java.util.List;

public class AvaliacaoService {
    private final AvaliacaoRepository repository;
    private final ProdutoService produtos;
    public AvaliacaoService(AvaliacaoRepository repository, ProdutoService produtos) {
        this.repository = repository; this.produtos = produtos;
    }
    public Review cadastrar(String produtoId, double nota, String comentario) {
        if (!Double.isFinite(nota) || nota < 1 || nota > 5) throw new RegraNegocioException("A nota deve estar entre 1 e 5.");
        if (comentario == null || comentario.isBlank() || comentario.trim().length() > 2000) throw new RegraNegocioException("O comentário deve conter entre 1 e 2000 caracteres.");
        produtos.buscarPorId(produtoId);
        return repository.salvar(new Review(produtoId, nota, comentario.trim()));
    }
    public List<Review> listarPorProduto(String produtoId) {
        produtos.buscarPorId(produtoId);
        return repository.listarPorProduto(produtoId);
    }

    public java.util.OptionalDouble calcularMediaPorProduto(String produtoId) {
        return listarPorProduto(produtoId).stream().mapToDouble(Review::getNota).average();
    }
}
