package com.amazoff.amazoff_backend.cart;

import com.amazoff.amazoff_backend.model.Carrinho;
import com.amazoff.amazoff_backend.model.Enum.Status;
import com.amazoff.amazoff_backend.model.ItemCarrinho;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.stream.IntStream;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;

@Service
public class CartService {
    private static final Duration TTL = Duration.ofHours(48);
    private final RiakCartRepository repository;
    private final Clock clock = Clock.systemUTC();
    private final List<Object> locks = IntStream.range(0, 64).mapToObj(i -> new Object()).toList();

    public CartService(RiakCartRepository repository) {
        this.repository = repository;
    }

    public record Line(String produtoId, int quantidade, BigDecimal precoUnitario,
                       String nomeProdutoCapturado, boolean selecionado) {}
    public record Snapshot(String id, long versao, Instant expiraEm, List<Line> itens) {}
    public record Update(String id, long versao, List<Line> itens) {}

    public Snapshot find(String clienteId) {
        validateKey(clienteId);
        return snapshot(active(repository.find(clienteId).cart(), clock.instant()));
    }

    public Snapshot replace(String clienteId, Update update) {
        validateKey(clienteId);
        validateLines(update.itens());
        synchronized (locks.get(Math.floorMod(clienteId.hashCode(), locks.size()))) {
            var stored = repository.find(clienteId);
            Instant now = clock.instant();
            Carrinho cart = active(stored.cart(), now);
            Snapshot current = snapshot(cart);
            if (!Objects.equals(current.id(), update.id()) || current.versao() != update.versao()) {
                throw new ResponseStatusException(CONFLICT, "O carrinho mudou ou expirou. Confira os itens e tente novamente.");
            }
            if (current.itens().equals(update.itens())) return current;

            if (cart == null) {
                cart = new Carrinho(clienteId, now.plus(TTL), Status.ATIVO);
                cart.setCriadoEm(now);
            }
            Carrinho target = cart;
            var items = update.itens().stream().map(line -> {
                var item = target.getItens().stream().filter(old -> old.getProdutoId().equals(line.produtoId()))
                        .findFirst().orElseGet(() -> new ItemCarrinho(line.produtoId(), line.quantidade(),
                                line.precoUnitario(), line.nomeProdutoCapturado()));
                item.setQuantidade(line.quantidade());
                item.setSelecionado(line.selecionado());
                return item;
            }).toList();
            cart.setItens(items);
            cart.setAtualizadoEm(now);
            cart.setVersao(cart.getVersao() + 1);
            repository.save(cart, stored.vectorClock());
            return snapshot(cart);
        }
    }

    private Carrinho active(Carrinho cart, Instant now) {
        return cart != null && cart.getStatus() == Status.ATIVO && cart.getExpiraEm().isAfter(now) ? cart : null;
    }

    private Snapshot snapshot(Carrinho cart) {
        if (cart == null) return new Snapshot(null, 0, null, List.of());
        return new Snapshot(cart.getId(), cart.getVersao(), cart.getExpiraEm(), cart.getItens().stream()
                .map(item -> new Line(item.getProdutoId(), item.getQuantidade(), item.getPrecoUnitario(),
                        item.getNomeProdutoCapturado(), item.isSelecionado())).toList());
    }

    private void validateKey(String key) {
        if (key == null || !key.matches("[A-Za-z0-9_-]{1,80}")) {
            throw new ResponseStatusException(BAD_REQUEST, "Identificador de cliente inválido.");
        }
    }

    private void validateLines(List<Line> items) {
        if (items == null || items.size() > 200) {
            throw new ResponseStatusException(BAD_REQUEST, "O carrinho aceita até 200 produtos distintos.");
        }
        var ids = new HashSet<String>();
        for (Line item : items) {
            if (item == null || item.produtoId() == null || item.produtoId().isBlank()
                    || item.produtoId().length() > 80 || !ids.add(item.produtoId())
                    || item.quantidade() <= 0 || item.precoUnitario() == null
                    || item.precoUnitario().signum() < 0 || item.precoUnitario().compareTo(new BigDecimal("999999999.99")) > 0
                    || item.precoUnitario().stripTrailingZeros().scale() > 2
                    || item.nomeProdutoCapturado() == null || item.nomeProdutoCapturado().isBlank()
                    || item.nomeProdutoCapturado().length() > 300) {
                throw new ResponseStatusException(BAD_REQUEST, "Item, quantidade ou preço inválido.");
            }
        }
    }
}
