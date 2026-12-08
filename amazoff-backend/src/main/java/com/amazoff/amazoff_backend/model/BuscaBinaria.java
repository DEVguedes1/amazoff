package com.amazoff.amazoff_backend.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

public class BuscaBinaria {
    private static final Pattern CODIGO = Pattern.compile(
            " *([0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}) *",
            Pattern.CASE_INSENSITIVE);

    private NoArvore raiz;
    private int tamanho;

    public BuscaBinaria() {
    }

    public BuscaBinaria(NoArvore raiz, int tamanho) {
        this.raiz = raiz;
        this.tamanho = tamanho;
    }

    public NoArvore getRaiz() {
        return raiz;
    }

    public void setRaiz(NoArvore raiz) {
        this.raiz = raiz;
    }

    public int getTamanho() {
        return tamanho;
    }

    public void setTamanho(int tamanho) {
        this.tamanho = tamanho;
    }

    public boolean inserir(Produto produto) {
        if (produto == null) {
            throw new IllegalArgumentException("Produto obrigatório.");
        }
        String codigo = normalizarCodigo(produto.getId());
        if (raiz == null) {
            raiz = new NoArvore(produto, null, null);
        } else {
            NoArvore atual = raiz;
            while (true) {
                int comparacao = codigo.compareTo(atual.getProduto().getId());
                if (comparacao == 0) {
                    return false;
                }
                boolean esquerda = comparacao < 0;
                NoArvore filho = esquerda ? atual.getEsquerda() : atual.getDireita();
                if (filho == null) {
                    substituirFilho(atual, esquerda, new NoArvore(produto, null, null));
                    break;
                }
                atual = filho;
            }
        }
        tamanho++;
        return true;
    }

    public Produto buscar(String id) {
        String codigo = normalizarCodigo(id);
        NoArvore atual = raiz;
        while (atual != null) {
            int comparacao = codigo.compareTo(atual.getProduto().getId());
            if (comparacao == 0) {
                return atual.getProduto();
            }
            atual = comparacao < 0 ? atual.getEsquerda() : atual.getDireita();
        }
        return null;
    }

    public Produto remover(String id) {
        String codigo = normalizarCodigo(id);
        NoArvore pai = null;
        NoArvore atual = raiz;
        boolean esquerda = false;
        while (atual != null) {
            int comparacao = codigo.compareTo(atual.getProduto().getId());
            if (comparacao == 0) {
                break;
            }
            pai = atual;
            esquerda = comparacao < 0;
            atual = esquerda ? atual.getEsquerda() : atual.getDireita();
        }
        if (atual == null) {
            return null;
        }

        Produto removido = atual.getProduto();
        if (atual.getEsquerda() != null && atual.getDireita() != null) {
            pai = atual;
            NoArvore sucessor = atual.getDireita();
            esquerda = false;
            while (sucessor.getEsquerda() != null) {
                pai = sucessor;
                sucessor = sucessor.getEsquerda();
                esquerda = true;
            }
            atual.setProduto(sucessor.getProduto());
            atual = sucessor;
        }

        NoArvore filho = atual.getEsquerda() != null ? atual.getEsquerda() : atual.getDireita();
        substituirFilho(pai, esquerda, filho);
        tamanho--;
        return removido;
    }

    private void substituirFilho(NoArvore pai, boolean esquerda, NoArvore filho) {
        if (pai == null) {
            raiz = filho;
        } else if (esquerda) {
            pai.setEsquerda(filho);
        } else {
            pai.setDireita(filho);
        }
    }

    private static String normalizarCodigo(String id) {
        if (id != null) {
            var correspondencia = CODIGO.matcher(id);
            if (correspondencia.matches()) {
                return correspondencia.group(1).toLowerCase(Locale.ROOT);
            }
        }
        throw new IllegalArgumentException("Código de produto deve ser um UUID v7 válido.");
    }


    /**
     * Retorna todos os produtos em ordem crescente de ID.
     *
     * Utiliza o percurso em ordem (in-order):
     * esquerda -> raiz -> direita.
     */
    public List<Produto> listarEmOrdem() {
        List<Produto> produtos = new ArrayList<>();

        percorrerEmOrdem(raiz, produtos);

        return produtos;
    }

    /**
     * Percorre recursivamente a ABB em ordem.
     *
     * A recursividade permite visitar todos os nós
     * respeitando a ordenação da árvore.
     */
    private void percorrerEmOrdem(
            NoArvore atual,
            List<Produto> produtos
    ) {
        if (atual == null) {
            return;
        }

        // 1. Visita a subárvore esquerda.
        percorrerEmOrdem(atual.getEsquerda(), produtos);

        // 2. Visita o nó atual.
        produtos.add(atual.getProduto());

        // 3. Visita a subárvore direita.
        percorrerEmOrdem(atual.getDireita(), produtos);
    }
}
