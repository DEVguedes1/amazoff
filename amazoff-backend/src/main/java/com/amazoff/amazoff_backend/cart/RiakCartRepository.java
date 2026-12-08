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
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
    private final JsonMapper json;
    private final String keys;
    private final int r;
    private final int w;

    public RiakCartRepository(JsonMapper json, @Value("${amazoff.riak.url}") String url,
                              @Value("${amazoff.riak.r}") int r, @Value("${amazoff.riak.w}") int w) {
        this.json = json;
        this.keys = url.replaceFirst("/+$", "") + "/buckets/amazoff_carrinhos/keys/";
        this.r = r;
        this.w = w;
    }

    record StoredCart(Carrinho cart, String vectorClock) {}

    StoredCart find(String clienteId) {
        var response = send(request(clienteId, "?r=" + r + "&notfound_ok=false&basic_quorum=true").GET().build());
        if (response.statusCode() == 404) return new StoredCart(null, null);
        requireStatus(response, 200);
        String vectorClock = response.headers().firstValue("X-Riak-Vclock")
                .orElseThrow(() -> new ResponseStatusException(SERVICE_UNAVAILABLE, "Riak retornou um carrinho sem relógio vetorial."));
        return new StoredCart(json.readValue(response.body(), Carrinho.class), vectorClock);
    }

    void save(Carrinho cart, String vectorClock) {
        var request = request(cart.getClienteId(), "?w=" + w + "&dw=" + w)
                .header("Content-Type", "application/json");
        if (vectorClock != null) request.header("X-Riak-Vclock", vectorClock);
        requireStatus(send(request.PUT(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(cart))).build()), 204);
    }

    private HttpRequest.Builder request(String key, String query) {
        return HttpRequest.newBuilder(URI.create(keys + key + query)).timeout(Duration.ofSeconds(4));
    }

    private HttpResponse<String> send(HttpRequest request) {
        try {
            return client.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw unavailable(exception);
        } catch (IOException exception) {
            throw unavailable(exception);
        }
    }

    private void requireStatus(HttpResponse<String> response, int expected) {
        if (response.statusCode() != expected) {
            throw new ResponseStatusException(SERVICE_UNAVAILABLE, "Resposta inesperada do Riak: HTTP " + response.statusCode());
        }
    }

    private ResponseStatusException unavailable(Exception cause) {
        return new ResponseStatusException(SERVICE_UNAVAILABLE, "Riak indisponível.", cause);
    }
}
