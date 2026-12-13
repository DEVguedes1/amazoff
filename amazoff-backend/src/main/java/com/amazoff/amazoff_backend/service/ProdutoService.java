package com.amazoff.amazoff_backend.service;

import com.amazoff.amazoff_backend.exception.RecursoNaoEncontradoException;
import com.amazoff.amazoff_backend.exception.RegraNegocioException;
import com.amazoff.amazoff_backend.exception.ConflitoException;
import com.amazoff.amazoff_backend.model.Produto;
import com.amazoff.amazoff_backend.repository.ProdutoRepository;
import com.amazoff.amazoff_backend.estrutura.abb.BuscaBinaria;
import com.amazoff.amazoff_backend.estrutura.estoque.EstoqueManager;
import com.amazoff.amazoff_backend.estrutura.hash.ProdutoHashTable;
import org.bson.Document;
import org.bson.types.Decimal128;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;

public class ProdutoService {
    private final ProdutoRepository produtoRepository;
    private EstoqueManager estoqueManager;

    public ProdutoService(ProdutoRepository produtoRepository) {
        this(produtoRepository, new EstoqueManager(new BuscaBinaria(), new ProdutoHashTable(), 0));
    }

    public ProdutoService(ProdutoRepository produtoRepository, EstoqueManager estoqueManager) {
        this.produtoRepository = produtoRepository;
        this.estoqueManager = estoqueManager;
        carregarIndices();
    }

    private synchronized void carregarIndices() {
        for (Document documento : produtoRepository.listarTodos()) {
            Produto produto = converterParaProduto(documento);
            if (produto != null && !estoqueManager.inserirProduto(produto)) {
                throw new RegraNegocioException("Produto duplicado ao reconstruir os índices de estoque.");
            }
        }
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
                imagem, estoque, quantidadeVendida, criadoConvertido,
                numeroComoLongo(documento.get("versao"), 0));
    }

    public synchronized Produto salvar(Produto produto) {
        if (produto == null) throw new RegraNegocioException("O produto é obrigatório.");
        validarDados(produto, true);
        validarId(produto.getId());
        produtoRepository.salvar(produto);
        try {
            if (!estoqueManager.inserirProduto(produto)) throw new RegraNegocioException("Produto já cadastrado nos índices.");
        } catch (RuntimeException falhaIndice) {
            reconstruirIndices();
            throw falhaIndice;
        }
        return produto;
    }

    public synchronized Produto buscarPorId(String id) {
        validarId(id);
        Produto produto = estoqueManager.buscarProduto(id);
        if (produto == null) {
            produto = converterParaProduto(produtoRepository.buscarPorId(id));
            if (produto != null && !estoqueManager.inserirProduto(produto)) {
                produto = estoqueManager.buscarProduto(id);
            }
        }
        if (produto == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
        return produto;
    }

    public List<Produto> listarTodos() {
        return estoqueManager.listarProdutosEmOrdem();
    }

    public List<Produto> listar(String categoria, Boolean disponivel) {
        return produtoRepository.listar(categoria, disponivel).stream()
                .map(this::converterParaProduto).filter(java.util.Objects::nonNull).toList();
    }

    public synchronized Produto atualizar(String id, Produto dados) {
        validarId(id);
        if (dados == null) throw new RegraNegocioException("Os dados do produto são obrigatórios.");
        validarDados(dados, false);
        Produto atual = buscarPorId(id);
        Document atualizado = produtoRepository.atualizar(id, dados, atual.getVersao());
        if (atualizado == null) {
            if (produtoRepository.buscarPorId(id) == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
            throw new ConflitoException("Produto foi alterado por outra operação. Recarregue os dados e tente novamente.");
        }
        Produto produto = converterParaProduto(atualizado);
        atualizarIndice(produto);
        return produto;
    }

    public synchronized Produto remover(String id) {
        validarId(id);
        Produto removido = converterParaProduto(produtoRepository.removerPorId(id));
        if (removido == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
        estoqueManager.removerProduto(id);
        return removido;
    }

    public synchronized Produto baixarEstoque(String id, int quantidade) {
        validarId(id);
        validarQuantidade(quantidade);
        Document atualizado = produtoRepository.baixarEstoque(id, quantidade);
        if (atualizado == null) {
            if (produtoRepository.buscarPorId(id) == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
            throw new RegraNegocioException("Estoque insuficiente para a baixa solicitada.");
        }
        Produto produto = converterParaProduto(atualizado); atualizarIndice(produto); return produto;
    }

    public synchronized Produto reporEstoque(String id, int quantidade) {
        validarId(id);
        validarQuantidade(quantidade);
        Document atualizado = produtoRepository.reporEstoque(id, quantidade);
        if (atualizado == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
        Produto produto = converterParaProduto(atualizado); atualizarIndice(produto); return produto;
    }

    public synchronized Produto definirEstoque(String id, int quantidade) {
        validarId(id);
        if (quantidade < 0) throw new RegraNegocioException("Estoque não pode ser negativo.");
        Document atualizado = produtoRepository.definirEstoque(id, quantidade);
        if (atualizado == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
        Produto produto = converterParaProduto(atualizado); atualizarIndice(produto); return produto;
    }

    public synchronized Produto registrarVenda(String id, int quantidade) {
        validarId(id);
        validarQuantidade(quantidade);
        Document atualizado = produtoRepository.registrarVenda(id, quantidade);
        if (atualizado == null) {
            if (produtoRepository.buscarPorId(id) == null) throw new RecursoNaoEncontradoException("Produto não encontrado: " + id);
            throw new RegraNegocioException("Estoque insuficiente para a venda solicitada.");
        }
        Produto produto = converterParaProduto(atualizado); atualizarIndice(produto); return produto;
    }

    public List<Produto> listarProdutosComEstoqueBaixo() { return estoqueManager.listarProdutosComEstoqueBaixo(); }

    public synchronized List<Produto> listarProdutosComEstoqueBaixo(int limite) {
        estoqueManager.setLimiteEstoqueBaixo(limite);
        return estoqueManager.listarProdutosComEstoqueBaixo();
    }

    private void atualizarIndice(Produto atualizado) {
        if (!estoqueManager.atualizarProduto(atualizado)) {
            reconstruirIndices();
        }
    }

    private void reconstruirIndices() {
        estoqueManager = new EstoqueManager(new BuscaBinaria(), new ProdutoHashTable(), 5);
        carregarIndices();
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
