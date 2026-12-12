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
import java.util.ArrayList;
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
        assertTrue(service.buscar("cliente-1").itens().isEmpty());
        var created = service.substituir("cliente-1", update(null, 0, 2));
        assertEquals(created, service.buscar("cliente-1"));
        assertNull(writeClock);
        var persisted = json.readValue(stored, Carrinho.class);
        assertEquals(Duration.ofHours(48), Duration.between(persisted.getCriadoEm(), persisted.getExpiraEm()));

        var edited = service.substituir("cliente-1", update(created.id(), created.versao(), 3));
        assertEquals("opaque-clock", writeClock);
        assertEquals(created.expiraEm(), edited.expiraEm());
        assertEquals(3, edited.itens().getFirst().quantidade());
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> service.substituir("cliente-1", update(created.id(), created.versao(), 4)))
                .getStatusCode().value());

        var empty = service.substituir("cliente-1", new CartService.Update(edited.id(), edited.versao(), List.of()));
        assertTrue(empty.itens().isEmpty());
        assertEquals(empty, service.buscar("cliente-1"));
    }

    @Test
    void hidesExpiredCartAndRejectsAnUpdateToItsOldVersion() {
        var created = service.substituir("cliente-1", update(null, 0, 2));
        var expired = json.readValue(stored, Carrinho.class);
        expired.setExpiraEm(Instant.EPOCH);
        stored = json.writeValueAsString(expired);

        assertNull(service.buscar("cliente-1").id());
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> service.substituir("cliente-1", update(created.id(), created.versao(), 4)))
                .getStatusCode().value());
        var recreated = service.substituir("cliente-1", update(null, 0, 5));
        assertNotEquals(created.id(), recreated.id());
        assertEquals("opaque-clock", writeClock);
        assertEquals(5, recreated.itens().getFirst().quantidade());
    }

    @Test
    void replacesItemsAndDoesNotRenewExpirationOrPersistAnUnchangedSnapshot() {
        var lines = List.of(
                new CartService.Line("018f0000-0000-7000-8000-000000000099", 2, new BigDecimal("19.90"), "Produto A", true),
                new CartService.Line("018f0000-0000-7000-8000-000000000100", 1, new BigDecimal("5.00"), "Produto B", false));
        var created = service.substituir("cliente-1", new CartService.Update(null, 0, lines));
        Instant deadline = created.expiraEm();

        var unchanged = service.substituir("cliente-1", new CartService.Update(created.id(), created.versao(), lines));
        assertEquals(created, unchanged);
        assertNull(writeClock);

        var changed = service.substituir("cliente-1", new CartService.Update(created.id(), created.versao(), List.of(
                new CartService.Line("018f0000-0000-7000-8000-000000000100", 4, new BigDecimal("5.00"), "Produto B", true))));
        assertEquals(deadline, changed.expiraEm());
        assertEquals(1, changed.itens().size());
        assertEquals("018f0000-0000-7000-8000-000000000100", changed.itens().getFirst().produtoId());
        assertEquals(4, changed.itens().getFirst().quantidade());
        assertEquals(changed, service.buscar("cliente-1"));
    }

    @Test
    void rejeitaChavesEItensInvalidos() {
        assertEquals(400, assertThrows(ResponseStatusException.class,
                () -> service.buscar("cliente com espaço")).getStatusCode().value());

        var invalidLines = new ArrayList<List<CartService.Line>>();
        invalidLines.add(null);
        invalidLines.add(List.of(new CartService.Line("99", 0, new BigDecimal("1.00"), "Produto", true)));
        invalidLines.add(List.of(new CartService.Line("99", 1, new BigDecimal("-1.00"), "Produto", true)));
        invalidLines.add(List.of(new CartService.Line("99", 1, new BigDecimal("1.001"), "Produto", true)));
        invalidLines.add(List.of(new CartService.Line("99", 1, new BigDecimal("1.00"), " ", true)));
        invalidLines.add(List.of(
                new CartService.Line("99", 1, new BigDecimal("1.00"), "Produto", true),
                new CartService.Line("99", 2, new BigDecimal("1.00"), "Produto", true)));
        List<CartService.Line> tooMany = new ArrayList<>();
        for (int i = 0; i <= 200; i++) {
            tooMany.add(new CartService.Line("produto-" + i, 1, BigDecimal.ONE, "Produto", true));
        }
        invalidLines.add(tooMany);

        for (List<CartService.Line> lines : invalidLines) {
            assertEquals(400, assertThrows(ResponseStatusException.class,
                    () -> service.substituir("cliente-1", new CartService.Update(null, 0, lines)))
                    .getStatusCode().value());
        }
    }

    private CartService.Update update(String id, long version, int quantity) {
        return new CartService.Update(id, version, List.of(
                new CartService.Line("018f0000-0000-7000-8000-000000000099", quantity, new BigDecimal("19.90"), "Produto de teste", true)));
    }
}
