package com.amazoff.amazoff_backend.exception;

public class InfraestruturaException extends AplicacaoException {
    public InfraestruturaException(String mensagem) { super(503, mensagem); }
    public InfraestruturaException(String mensagem, Throwable causa) { super(503, mensagem, causa); }
}
