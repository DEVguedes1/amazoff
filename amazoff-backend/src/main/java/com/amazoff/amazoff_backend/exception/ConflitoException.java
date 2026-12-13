package com.amazoff.amazoff_backend.exception;

public class ConflitoException extends AplicacaoException {
    public ConflitoException(String mensagem) { super(409, mensagem); }
}
