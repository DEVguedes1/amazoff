package com.amazoff.amazoff_backend.exception;

/** Uma escrita foi confirmada e outra etapa distribuída permanece pendente para retry. */
public class OperacaoParcialException extends AplicacaoException {
    public OperacaoParcialException(String mensagem, Throwable causa) { super(503, mensagem, causa); }
}
