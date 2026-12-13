package com.amazoff.amazoff_backend.api;

import com.amazoff.amazoff_backend.exception.RecursoNaoEncontradoException;
import com.amazoff.amazoff_backend.exception.RegraNegocioException;
import com.amazoff.amazoff_backend.exception.AplicacaoException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(RecursoNaoEncontradoException.class)
    public ResponseEntity<Map<String, String>> recursoNaoEncontrado(RecursoNaoEncontradoException excecao) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", excecao.getMessage()));
    }

    @ExceptionHandler({RegraNegocioException.class, MethodArgumentNotValidException.class})
    public ResponseEntity<Map<String, String>> requisicaoInvalida(Exception excecao) {
        String mensagem = excecao instanceof MethodArgumentNotValidException invalida
                ? invalida.getBindingResult().getFieldErrors().stream().findFirst()
                    .map(error -> error.getField() + ": valor inválido.").orElse("Requisição inválida.")
                : excecao.getMessage();
        return ResponseEntity.badRequest().body(Map.of("erro", mensagem == null ? "Requisição inválida." : mensagem));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> statusHttp(ResponseStatusException excecao) {
        String mensagem = excecao.getReason() == null ? "Falha na requisição." : excecao.getReason();
        return ResponseEntity.status(excecao.getStatusCode()).body(Map.of("erro", mensagem));
    }

    @ExceptionHandler(AplicacaoException.class)
    public ResponseEntity<Map<String, String>> erroAplicacao(AplicacaoException excecao) {
        return ResponseEntity.status(excecao.getCodigo()).body(Map.of("erro", excecao.getMessage()));
    }
}
