package com.amazoff.amazoff_backend.exception;

public class RecursoNaoEncontradoException extends AplicacaoException {

    public RecursoNaoEncontradoException(String mensagem) {
        super(404, mensagem);
    }
}
