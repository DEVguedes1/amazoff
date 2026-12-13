package com.amazoff.amazoff_backend.exception;

public class RegraNegocioException extends AplicacaoException {

    public RegraNegocioException(String mensagem) {
        super(400, mensagem);
    }
}
