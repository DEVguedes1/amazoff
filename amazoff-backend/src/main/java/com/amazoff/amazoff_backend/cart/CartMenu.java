package com.amazoff.amazoff_backend.cart;

import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.amazoff.amazoff_backend.model.EventoMetricaProduto;
import com.amazoff.amazoff_backend.model.MetricaDiariaProduto;
import com.amazoff.amazoff_backend.service.EventoMetricaService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Scanner;
import java.util.UUID;

@Component
@Profile("carrinho-cli")
public class CartMenu implements CommandLineRunner {

    private final CartService service;
    private final EventoMetricaService metricaService;

    public CartMenu(
            CartService service,
            EventoMetricaService metricaService
    ) {
        this.service = service;
        this.metricaService = metricaService;
    }

    @Override
    public void run(String... args) {
        try (var input = new Scanner(System.in)) {
            System.out.print("ID do cliente: ");
            if (!input.hasNextLine()) return;

            String client = input.nextLine().trim();

            while (true) {
                System.out.println(
                        "\n========== AMAZOFF =========="
                                + "\n1. Consultar carrinho"
                                + "\n2. Adicionar produto"
                                + "\n3. Alterar quantidade"
                                + "\n4. Remover produto"
                                + "\n5. Consultar eventos de produto"
                                + "\n6. Consultar métricas diárias"
                                + "\n7. Reprocessar métricas diárias"
                                + "\n0. Sair"
                );

                if (!input.hasNextLine()) return;

                String option = input.nextLine().trim();

                if ("0".equals(option)) return;

                try {
                    switch (option) {
                        case "1" -> consultarCarrinho(client);

                        case "2", "3", "4" -> {
                            var current = service.buscar(client);
                            edit(input, client, current, option);
                        }

                        case "5" -> consultarEventos(input);

                        case "6" -> consultarMetricas(input);

                        case "7" -> reprocessarMetricas(input);

                        default -> System.out.println("Opção inválida.");
                    }

                } catch (ResponseStatusException exception) {
                    System.out.println(exception.getReason());

                } catch (DateTimeParseException exception) {
                    System.out.println(
                            "Data inválida. Utilize o formato AAAA-MM-DD."
                    );

                } catch (IllegalArgumentException | ArithmeticException exception) {
                    System.out.println(
                            "Dados inválidos. Confira os valores informados."
                    );

                } catch (java.util.NoSuchElementException exception) {
                    return;
                }
            }
        }
    }

    private void consultarCarrinho(String client) {
        var current = service.buscar(client);

        System.out.println("Expira em: " + current.expiraEm());

        current.itens().forEach(line ->
                System.out.printf(
                        "%s | %s x %d | unitário: %s%n",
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

    private void consultarEventos(Scanner input) {
        String produtoId = read(input, "ID do produto");
        LocalDate dia = readDate(input, "Data (AAAA-MM-DD)");

        List<EventoMetricaProduto> eventos =
                metricaService.listar(produtoId, dia);

        System.out.println("\n========== EVENTOS ==========");

        if (eventos.isEmpty()) {
            System.out.println("Nenhum evento encontrado.");
            return;
        }

        eventos.forEach(evento ->
                System.out.printf(
                        "Evento: %s | Operação: %s | Tipo: %s"
                                + " | Quantidade: %d | Data: %s%n",
                        evento.getId(),
                        evento.getOperacaoId(),
                        evento.getTipo(),
                        evento.getQuantidadeUnidades(),
                        evento.getOcorridoEm()
                )
        );

        System.out.println("Total de eventos: " + eventos.size());
    }

    private void consultarMetricas(Scanner input) {
        String produtoId = read(input, "ID do produto");
        LocalDate inicio = readDate(input, "Data inicial (AAAA-MM-DD)");
        LocalDate fim = readDate(input, "Data final (AAAA-MM-DD)");

        List<MetricaDiariaProduto> metricas =
                metricaService.metricas(produtoId, inicio, fim);

        System.out.println("\n========== MÉTRICAS DIÁRIAS ==========");

        if (metricas.isEmpty()) {
            System.out.println("Nenhuma métrica encontrada.");
            return;
        }

        exibirMetricas(metricas);

    }

    private void reprocessarMetricas(Scanner input) {
        String produtoId = read(input, "ID do produto");
        LocalDate inicio = readDate(input, "Data inicial (AAAA-MM-DD)");
        LocalDate fim = readDate(input, "Data final (AAAA-MM-DD)");

        if (fim.isBefore(inicio)) {
            throw new IllegalArgumentException(
                    "A data final não pode ser anterior à inicial."
            );
        }

        long dias = ChronoUnit.DAYS.between(inicio, fim) + 1;

        if (dias > 366) {
            throw new IllegalArgumentException(
                    "O período máximo permitido é de 366 dias."
            );
        }

        List<MetricaDiariaProduto> reconstruidas = new ArrayList<>();

        for (LocalDate dia = inicio;
             !dia.isAfter(fim);
             dia = dia.plusDays(1)) {

            reconstruidas.add(
                    metricaService.reconstruir(produtoId, dia)
            );
        }

        System.out.println(
                "\nMétricas reconstruídas para " + reconstruidas.size()
                        + " dia(s)."
        );

        exibirMetricas(reconstruidas);
    }

    private void exibirMetricas(List<MetricaDiariaProduto> metricas) {
        metricas.forEach(metrica ->
                System.out.printf(
                        "Dia: %s | Visualizações: %d"
                                + " | Adições: %d | Remoções: %d"
                                + " | Agregado em: %s%n",
                        metrica.getDiaUtc(),
                        metrica.getVisualizacoes(),
                        metrica.getAdicoesCarrinho(),
                        metrica.getRemocoesCarrinho(),
                        metrica.getAgregadoEm()
                )
        );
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
            int quantity = Integer.parseInt(
                    read(input, "Quantidade")
            );

            if (quantity <= 0) {
                throw new IllegalArgumentException();
            }

            String name = existing == null
                    ? read(input, "Nome")
                    : existing.nomeProdutoCapturado();

            BigDecimal price = existing == null
                    ? new BigDecimal(
                    read(input, "Preço unitário (ex. 19.90)")
            )
                    : existing.precoUnitario();

            long quantidadeAdicionada = quantity;

            if ("2".equals(option) && existing != null) {
                quantity = Math.addExact(
                        existing.quantidade(),
                        quantity
                );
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

    private LocalDate readDate(Scanner input, String label) {
        return LocalDate.parse(read(input, label));
    }

    private String read(Scanner input, String label) {
        System.out.print(label + ": ");
        return input.nextLine().trim();
    }
}