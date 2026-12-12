package com.amazoff.amazoff_backend.cart;

import com.amazoff.amazoff_backend.model.Carrinho;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import static org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE;

@Repository
public class RiakCartRepository {
    private final HttpClient clienteHttp = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
    private final JsonMapper mapeadorJson;
    private final String caminhoChaves;
    private final int r;
    private final int w;

    public RiakCartRepository(JsonMapper mapeadorJson, @Value("${amazoff.riak.url}") String url,
                              @Value("${amazoff.riak.r}") int r, @Value("${amazoff.riak.w}") int w) {
        this.mapeadorJson = mapeadorJson;
        this.caminhoChaves = url.replaceFirst("/+$", "") + "/buckets/amazoff_carrinhos/keys/";
        this.r = r;
        this.w = w;
    }

    record StoredCart(Carrinho carrinho, String relogioVetorial) {}

    StoredCart buscar(String clienteId) {
        var resposta = enviar(criarRequisicao(clienteId, "?r=" + r + "&notfound_ok=false&basic_quorum=true").GET().build());
        if (resposta.statusCode() == 404) return new StoredCart(null, null);
        exigirEstado(resposta, 200);
        String relogioVetorial = resposta.headers().firstValue("X-Riak-Vclock")
                .orElseThrow(() -> new ResponseStatusException(SERVICE_UNAVAILABLE, "Riak retornou um carrinho sem relógio vetorial."));
        return new StoredCart(mapeadorJson.readValue(resposta.body(), Carrinho.class), relogioVetorial);
    }

    void salvar(Carrinho carrinho, String relogioVetorial) {
        var requisicao = criarRequisicao(carrinho.getClienteId(), "?w=" + w + "&dw=" + w)
                .header("Content-Type", "application/json");
        if (relogioVetorial != null) requisicao.header("X-Riak-Vclock", relogioVetorial);
        exigirEstado(enviar(requisicao.PUT(HttpRequest.BodyPublishers.ofString(mapeadorJson.writeValueAsString(carrinho))).build()), 204);
    }

    private HttpRequest.Builder criarRequisicao(String chave, String consulta) {
        return HttpRequest.newBuilder(URI.create(caminhoChaves + chave + consulta)).timeout(Duration.ofSeconds(4));
    }

    private HttpResponse<String> enviar(HttpRequest requisicao) {
        try {
            return clienteHttp.send(requisicao, HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException excecao) {
            Thread.currentThread().interrupt();
            throw indisponivel(excecao);
        } catch (IOException excecao) {
            throw indisponivel(excecao);
        }
    }

    private void exigirEstado(HttpResponse<String> resposta, int esperado) {
        if (resposta.statusCode() != esperado) {
            throw new ResponseStatusException(SERVICE_UNAVAILABLE, "Resposta inesperada do Riak: HTTP " + resposta.statusCode());
        }
    }

    private ResponseStatusException indisponivel(Exception causa) {
        return new ResponseStatusException(SERVICE_UNAVAILABLE, "Riak indisponível.", causa);
    }
}
