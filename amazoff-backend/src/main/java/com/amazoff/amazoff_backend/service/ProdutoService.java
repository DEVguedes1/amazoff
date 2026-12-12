package com.amazoff.amazoff_backend.service;

import com.amazoff.amazoff_backend.exception.RecursoNaoEncontradoException;
import com.amazoff.amazoff_backend.exception.RegraNegocioException;
import com.amazoff.amazoff_backend.model.Produto;
import com.amazoff.amazoff_backend.repository.ProdutoRepository;
import org.bson.Document;
import org.bson.types.Decimal128;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.UUID;

@Service
public class ProdutoService {
    private final ProdutoRepository produtoRepository;

    public ProdutoService(ProdutoRepository produtoRepository) {
        this.produtoRepository = produtoRepository;
    }

    public Produto converterParaProduto(Document documento) {
        if (documento == null) return null;
        Object id = documento.get("_id");
        if (id == null) throw new RegraNegocioException("Documento de produto sem _id.");
        String nome = documento.getString("nome");
        String descricao = documento.getString("descricao");
        Object preco = documento.get("preco");
        BigDecimal precoConvertido = null;
        if (preco instanceof Decimal128 decimal) precoConvertido = decimal.bigDecimalValue();
        else if (preco instanceof BigDecimal decimal) precoConvertido = decimal;
        else if (preco instanceof Number number) precoConvertido = new BigDecimal(number.toString());
        String categoria = documento.getString("categoria");
        String marca = documento.getString("marca");
        String imagem = documento.getString("imagem");
        int estoque = numeroComoInteiro(documento.get("estoque"), 0);
        long quantidadeVendida = numeroComoLongo(documento.get("quantidadeVendida"), 0);
        Object criadoEm = documento.get("criadoEm");
        Instant criadoConvertido = criadoEm instanceof Date date ? date.toInstant()
                : criadoEm instanceof Instant instant ? instant : null;
        return new Produto(id.toString(), nome, descricao, precoConvertido, categoria, marca,
                imagem, estoque, quantidadeVendida, criadoConvertido);
    }

    public Produto salvar(Produto produto) {
        if (produto == null) throw new RegraNegocioException("O produto é obrigatório.");
        validarDados(produto, true);
        validarId(produto.getId());
        produtoRepository.salvar(produto);
        return produto;
    }

    public Produto buscarPorId(String id) {
        validarId(id);
        Produto produto = converterParaProduto(produtoRepository.buscarPorId(id));
        if (produto == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
        return produto;
    }

    public List<Produto> listarTodos() {
        List<Produto> produtos = new ArrayList<>();
        for (Document documento : produtoRepository.listarTodos()) {
            Produto produto = converterParaProduto(documento);
            if (produto != null) produtos.add(produto);
        }
        return produtos;
    }

    public Produto atualizar(String id, Produto dados) {
        validarId(id);
        if (dados == null) throw new RegraNegocioException("Os dados do produto são obrigatórios.");
        validarDados(dados, false);
        Document atualizado = produtoRepository.atualizar(id, dados);
        if (atualizado == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
        return converterParaProduto(atualizado);
    }

    public Produto remover(String id) {
        validarId(id);
        Produto removido = converterParaProduto(produtoRepository.removerPorId(id));
        if (removido == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
        return removido;
    }

    public Produto baixarEstoque(String id, int quantidade) {
        validarId(id);
        validarQuantidade(quantidade);
        Document atualizado = produtoRepository.baixarEstoque(id, quantidade);
        if (atualizado == null) {
            if (produtoRepository.buscarPorId(id) == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
            throw new RegraNegocioException("Estoque insuficiente para a baixa solicitada.");
        }
        return converterParaProduto(atualizado);
    }

    public Produto reporEstoque(String id, int quantidade) {
        validarId(id);
        validarQuantidade(quantidade);
        Document atualizado = produtoRepository.reporEstoque(id, quantidade);
        if (atualizado == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
        return converterParaProduto(atualizado);
    }

    public Produto definirEstoque(String id, int quantidade) {
        validarId(id);
        if (quantidade < 0) throw new RegraNegocioException("Estoque não pode ser negativo.");
        Document atualizado = produtoRepository.definirEstoque(id, quantidade);
        if (atualizado == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
        return converterParaProduto(atualizado);
    }

    public Produto registrarVenda(String id, int quantidade) {
        validarId(id);
        validarQuantidade(quantidade);
        Document atualizado = produtoRepository.registrarVenda(id, quantidade);
        if (atualizado == null) {
            if (produtoRepository.buscarPorId(id) == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
            throw new RegraNegocioException("Estoque insuficiente para a venda solicitada.");
        }
        return converterParaProduto(atualizado);
    }

    private void validarDados(Produto produto, boolean incluirEstoque) {
        if (produto.getNome() == null || produto.getNome().isBlank()) throw new RegraNegocioException("Nome do produto é obrigatório.");
        if (produto.getCategoria() == null || produto.getCategoria().isBlank()) throw new RegraNegocioException("Categoria é obrigatória.");
        if (produto.getMarca() == null || produto.getMarca().isBlank()) throw new RegraNegocioException("Marca é obrigatória.");
        if (produto.getPreco() == null || produto.getPreco().compareTo(BigDecimal.ZERO) <= 0) throw new RegraNegocioException("Preço deve ser maior que zero.");
        if (produto.getPreco().scale() > 2) throw new RegraNegocioException("Preço deve ter no máximo duas casas decimais.");
        if (incluirEstoque && produto.getEstoque() < 0) throw new RegraNegocioException("Estoque não pode ser negativo.");
    }

    private void validarQuantidade(int quantidade) {
        if (quantidade <= 0) throw new RegraNegocioException("A quantidade deve ser maior que zero.");
    }

    private void validarId(String id) {
        if (id == null) throw new RegraNegocioException("O ID do produto é obrigatório.");
        try {
            UUID uuid = UUID.fromString(id);
            String canonical = uuid.toString();
            if (uuid.version() != 7 || uuid.variant() != 2 || !canonical.equals(id)) {
                throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException exception) {
            throw new RegraNegocioException("ID do produto deve ser um UUID v7 canônico.");
        }
    }

    private int numeroComoInteiro(Object valor, int padrao) {
        return valor instanceof Number numero ? numero.intValue() : padrao;
    }

    private long numeroComoLongo(Object valor, long padrao) {
        return valor instanceof Number numero ? numero.longValue() : padrao;
    }
}
