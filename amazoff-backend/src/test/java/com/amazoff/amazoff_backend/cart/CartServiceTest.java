package com.amazoff.amazoff_backend.cart;

import com.amazoff.amazoff_backend.model.Carrinho;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CartServiceTest {
    private final JsonMapper json = JsonMapper.builder().build();
    private HttpServer riak;
    private CartService service;
    private volatile String stored;
    private volatile String writeClock;

    @BeforeEach
    void startRiakHttpFixture() throws IOException {
        riak = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        riak.createContext("/buckets/amazoff_carrinhos/keys/cliente-1", exchange -> {
            try (exchange) {
                if ("PUT".equals(exchange.getRequestMethod())) {
                    writeClock = exchange.getRequestHeaders().getFirst("X-Riak-Vclock");
                    stored = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                    exchange.sendResponseHeaders(204, -1);
                } else if (stored == null) {
                    exchange.sendResponseHeaders(404, -1);
                } else {
                    byte[] body = stored.getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().set("X-Riak-Vclock", "opaque-clock");
                    exchange.sendResponseHeaders(200, body.length);
                    exchange.getResponseBody().write(body);
                }
            }
        });
        riak.start();
        service = new CartService(new RiakCartRepository(json,
                "http://127.0.0.1:" + riak.getAddress().getPort(), 1, 1));
    }

    @AfterEach
    void stopFixture() {
        riak.stop(0);
    }

    @Test
    void persistsCartFor48HoursAndKeepsItsDeadlineWhenEdited() {
        assertTrue(service.find("cliente-1").itens().isEmpty());
        var created = service.replace("cliente-1", update(null, 0, 2));
        assertEquals(created, service.find("cliente-1"));
        assertNull(writeClock);
        var persisted = json.readValue(stored, Carrinho.class);
        assertEquals(Duration.ofHours(48), Duration.between(persisted.getCriadoEm(), persisted.getExpiraEm()));

        var edited = service.replace("cliente-1", update(created.id(), created.versao(), 3));
        assertEquals("opaque-clock", writeClock);
        assertEquals(created.expiraEm(), edited.expiraEm());
        assertEquals(3, edited.itens().getFirst().quantidade());
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> service.replace("cliente-1", update(created.id(), created.versao(), 4)))
                .getStatusCode().value());

        var empty = service.replace("cliente-1", new CartService.Update(edited.id(), edited.versao(), List.of()));
        assertTrue(empty.itens().isEmpty());
        assertEquals(empty, service.find("cliente-1"));
    }

    @Test
    void hidesExpiredCartAndRejectsAnUpdateToItsOldVersion() {
        var created = service.replace("cliente-1", update(null, 0, 2));
        var expired = json.readValue(stored, Carrinho.class);
        expired.setExpiraEm(Instant.EPOCH);
        stored = json.writeValueAsString(expired);

        assertNull(service.find("cliente-1").id());
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> service.replace("cliente-1", update(created.id(), created.versao(), 4)))
                .getStatusCode().value());
        var recreated = service.replace("cliente-1", update(null, 0, 5));
        assertNotEquals(created.id(), recreated.id());
        assertEquals("opaque-clock", writeClock);
        assertEquals(5, recreated.itens().getFirst().quantidade());
    }

    private CartService.Update update(String id, long version, int quantity) {
        return new CartService.Update(id, version, List.of(
                new CartService.Line("99", quantity, new BigDecimal("19.90"), "Produto de teste", true)));
    }
}
