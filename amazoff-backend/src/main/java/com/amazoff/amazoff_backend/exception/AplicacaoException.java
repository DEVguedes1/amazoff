package com.amazoff.amazoff_backend.exception;

/** Erro de aplicação independente de qualquer transporte (HTTP ou terminal). */
public class AplicacaoException extends RuntimeException {
    private final int codigo;

    public AplicacaoException(int codigo, String mensagem) {
        super(mensagem);
        this.codigo = codigo;
    }

    public AplicacaoException(int codigo, String mensagem, Throwable causa) {
        super(mensagem, causa);
        this.codigo = codigo;
    }

    public int getCodigo() { return codigo; }
}
