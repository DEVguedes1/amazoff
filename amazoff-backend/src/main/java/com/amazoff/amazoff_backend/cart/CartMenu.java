package com.amazoff.amazoff_backend.cart;

import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.amazoff.amazoff_backend.model.Produto;
import com.amazoff.amazoff_backend.service.ProdutoService;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Scanner;
import java.util.UUID;

public class CartMenu {

    private final CartService service;
    private final ProdutoService produtos;

    public CartMenu(CartService service, ProdutoService produtos) {
        this.service = service;
        this.produtos = produtos;
    }

    public void interagir(Scanner input, String client) {
            while (true) {
                System.out.println(
                        "\n========== AMAZOFF =========="
                                + "\n1. Consultar carrinho"
                                + "\n2. Adicionar produto"
                                + "\n3. Alterar quantidade"
                                + "\n4. Remover produto"
                                + "\n5. Alternar seleção"
                                + "\n6. Limpar carrinho"
                                + "\n0. Voltar"
                );

                if (!input.hasNextLine()) return;

                String option = input.nextLine().trim();

                if ("0".equals(option)) return;

                try {
                    switch (option) {
                        case "1" -> consultarCarrinho(client);

                        case "6" -> {
                            var atual = service.buscar(client);
                            if ("s".equalsIgnoreCase(read(input, "Remover todos os itens? s/N")))
                                service.substituir(client, new CartService.Update(atual.id(), atual.versao(), List.of()));
                        }
                        case "2", "3", "4", "5" -> {
                            var current = service.buscar(client);
                            edit(input, client, current, option);
                        }

                        default -> System.out.println("Opção inválida.");
                    }

                } catch (IllegalArgumentException | ArithmeticException exception) {
                    System.out.println(
                            "Dados inválidos. Confira os valores informados."
                    );

                } catch (RuntimeException exception) {
                    System.out.println("Falha ao acessar o serviço: " + exception.getMessage());

                }
            }
    }

    private void consultarCarrinho(String client) {
        var current = service.buscar(client);

        System.out.println("Expira em: " + current.expiraEm());

        current.itens().forEach(line ->
                System.out.printf(
                        "[%s] %s | %s x %d | unitário: %s%n",
                        line.selecionado() ? "x" : " ",
                        line.produtoId(),
                        line.nomeProdutoCapturado(),
                        line.quantidade(),
                        line.precoUnitario()
                )
        );

        System.out.println("Total selecionado: " + current.itens().stream().filter(CartService.Line::selecionado)
                .map(i -> i.precoUnitario().multiply(BigDecimal.valueOf(i.quantidade())))
                .reduce(BigDecimal.ZERO, BigDecimal::add));
        if (current.itens().isEmpty()) {
            System.out.println("Carrinho vazio.");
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

        if ("5".equals(option)) {
            lines.set(lines.indexOf(existing), new CartService.Line(product, existing.quantidade(),
                    existing.precoUnitario(), existing.nomeProdutoCapturado(), !existing.selecionado()));
            update = new CartService.Update(current.id(), current.versao(), lines);
        } else if ("4".equals(option)) {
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
            int quantity = Integer.parseInt(
                    read(input, "Quantidade")
            );

            if (quantity <= 0) {
                throw new IllegalArgumentException();
            }

            Produto cadastro = produtos.buscarPorId(product);
            String name = existing == null ? cadastro.getNome() : existing.nomeProdutoCapturado();
            BigDecimal price = existing == null ? cadastro.getPreco() : existing.precoUnitario();

            if ("2".equals(option) && existing != null) {
                quantity = Math.addExact(
                        existing.quantidade(),
                        quantity
                );
            }

            if (quantity > cadastro.getEstoque()) throw new IllegalArgumentException("Estoque insuficiente.");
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

            long delta = quantity - (existing == null ? 0L : existing.quantidade());
            if (delta == 0) return;
            update = new CartService.Update(current.id(), current.versao(), lines,
                    UUID.randomUUID().toString(), delta > 0 ? TipoEvento.ADICAO : TipoEvento.REMOCAO,
                    product, Math.abs(delta));
        }

        service.substituir(client, update);
        System.out.println("Carrinho atualizado.");
    }

    private String read(Scanner input, String label) {
        System.out.print(label + ": ");
        return input.nextLine().trim();
    }
}
