package com.amazoff.amazoff_backend.cart;

import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Scanner;
import java.util.UUID;

@Component
@Profile("carrinho-cli")
public class CartMenu implements CommandLineRunner {
    private final CartService service;

    public CartMenu(CartService service) {
        this.service = service;
    }

    @Override
    public void run(String... args) {
        try (var input = new Scanner(System.in)) {
            System.out.print("ID do cliente: ");
            if (!input.hasNextLine()) return;

            String client = input.nextLine().trim();

            while (true) {
                System.out.println(
                        "\n1. Consultar carrinho  2. Adicionar produto"
                                + "  3. Alterar quantidade  4. Remover produto  0. Sair"
                );

                if (!input.hasNextLine()) return;

                String option = input.nextLine().trim();
                if ("0".equals(option)) return;

                try {
                    var current = service.buscar(client);

                    switch (option) {
                        case "1" -> {
                            System.out.println("Expira em: " + current.expiraEm());
                            current.itens().forEach(line ->
                                    System.out.printf(
                                            "%s | %s × %d | unitário: %s%n",
                                            line.produtoId(),
                                            line.nomeProdutoCapturado(),
                                            line.quantidade(),
                                            line.precoUnitario()
                                    )
                            );

                            if (current.itens().isEmpty()) {
                                System.out.println("Carrinho vazio.");
                            }
                        }
                        case "2", "3", "4" ->
                                edit(input, client, current, option);
                        default -> System.out.println("Opção inválida.");
                    }
                } catch (ResponseStatusException exception) {
                    System.out.println(exception.getReason());
                } catch (IllegalArgumentException | ArithmeticException exception) {
                    System.out.println(
                            "Dados inválidos. Confira a quantidade e o preço."
                    );
                } catch (java.util.NoSuchElementException exception) {
                    return;
                }
            }
        }
    }

    private void edit(
            Scanner input,
            String client,
            CartService.Snapshot current,
            String option
    ) {
        String product = read(input, "ID do produto");

        var lines = new ArrayList<>(current.itens());

        var existing = lines.stream()
                .filter(line -> line.produtoId().equals(product))
                .findFirst()
                .orElse(null);

        if (existing == null && !"2".equals(option)) {
            System.out.println("Produto ausente do carrinho.");
            return;
        }

        CartService.Update update;

        if ("4".equals(option)) {
            lines.remove(existing);

            update = new CartService.Update(
                    current.id(),
                    current.versao(),
                    lines,
                    UUID.randomUUID().toString(),
                    TipoEvento.REMOCAO,
                    product,
                    existing.quantidade()
            );
        } else {
            int quantity = Integer.parseInt(read(input, "Quantidade"));

            if (quantity <= 0) {
                throw new IllegalArgumentException();
            }

            String name = existing == null
                    ? read(input, "Nome")
                    : existing.nomeProdutoCapturado();

            BigDecimal price = existing == null
                    ? new BigDecimal(read(
                    input,
                    "Preço unitário (ex. 19.90)"
            ))
                    : existing.precoUnitario();

            long quantidadeAdicionada = quantity;

            if ("2".equals(option) && existing != null) {
                quantity = Math.addExact(existing.quantidade(), quantity);
            }

            var line = new CartService.Line(
                    product,
                    quantity,
                    price,
                    name,
                    existing == null || existing.selecionado()
            );

            if (existing == null) {
                lines.add(line);
            } else {
                lines.set(lines.indexOf(existing), line);
            }

            if ("2".equals(option)) {
                update = new CartService.Update(
                        current.id(),
                        current.versao(),
                        lines,
                        UUID.randomUUID().toString(),
                        TipoEvento.ADICAO,
                        product,
                        quantidadeAdicionada
                );
            } else {
                update = new CartService.Update(
                        current.id(),
                        current.versao(),
                        lines
                );
            }
        }

        service.substituir(client, update);
        System.out.println("Carrinho atualizado.");
    }

    private String read(Scanner input, String label) {
        System.out.print(label + ": ");
        return input.nextLine().trim();
    }
}