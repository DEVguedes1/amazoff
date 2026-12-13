package com.amazoff.amazoff_backend;

import com.amazoff.amazoff_backend.cart.CartMenu;
import com.amazoff.amazoff_backend.model.Cliente;
import com.amazoff.amazoff_backend.model.Endereco;
import com.amazoff.amazoff_backend.model.Produto;
import com.amazoff.amazoff_backend.model.Enum.TipoEvento;
import com.amazoff.amazoff_backend.service.AvaliacaoService;
import com.amazoff.amazoff_backend.service.ClienteService;
import com.amazoff.amazoff_backend.service.EventoMetricaService;
import com.amazoff.amazoff_backend.service.ProdutoService;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Scanner;
import java.util.UUID;

/** Interface de terminal Java pura; delega validações e operações aos serviços da aplicação. */
public final class CliMenu {
    private final ClienteService clientes;
    private final ProdutoService produtos;
    private final AvaliacaoService avaliacoes;
    private final EventoMetricaService metricas;
    private final CartMenu carrinho;
    private String clienteId;

    public CliMenu(ClienteService clientes, ProdutoService produtos, AvaliacaoService avaliacoes,
                   EventoMetricaService metricas, CartMenu carrinho) {
        this.clientes = clientes;
        this.produtos = produtos;
        this.avaliacoes = avaliacoes;
        this.metricas = metricas;
        this.carrinho = carrinho;
    }

    public void interagir(Scanner in) {
        while (true) {
            System.out.println("\n=== AMAZOFF | Banco de dados ===\n1. MongoDB\n2. Riak KV\n3. Apache Cassandra\n4. Encerrar sessão\n0. Sair");
            String op = read(in, "> ");
            if (op == null || op.equals("0")) return;
            try {
                switch (op) {
                    case "1" -> mongo(in);
                    case "2" -> carrinho.interagir(in, clienteAtual());
                    case "4" -> clienteId = null;
                    case "3" -> cassandra(in);
                    default -> System.out.println("Opção inválida.");
                }
            } catch (RuntimeException e) { erro(e); }
        }
    }

    private void mongo(Scanner in) {
        while (true) {
            System.out.println("\n=== MongoDB ===\n1. Cliente\n2. Produto / Catálogo\n3. Review / Avaliação\n0. Voltar");
            String op = read(in, "> ");
            if (op == null || op.equals("0")) return;
            try {
                switch (op) {
                    case "1" -> cliente(in);
                    case "2" -> produto(in);
                    case "3" -> review(in);
                    default -> System.out.println("Opção inválida.");
                }
            } catch (RuntimeException e) { erro(e); }
        }
    }

    private void cliente(Scanner in) {
        while (true) {
            System.out.println("\n=== MongoDB | Cliente ===\n1. Cadastrar\n2. Autenticar\n3. Consultar perfil por ID\n4. Atualizar cadastro\n5. Consultar endereços\n6. Adicionar endereço\n7. Editar endereço\n8. Remover endereço\n0. Voltar");
            String op = read(in, "> ");
            if (op == null || op.equals("0")) return;
            try {
                switch (op) {
                    case "1" -> exibirCliente(clientes.cadastrar(prompt(in, "Nome"), prompt(in, "E-mail"),
                            prompt(in, "Senha"), prompt(in, "Foto (opcional)"), enderecos(in)));
                    case "2" -> {
                        clienteId = null;
                        Cliente autenticado = clientes.autenticar(prompt(in, "E-mail"), prompt(in, "Senha"));
                        clienteId = autenticado.getId();
                        System.out.println("Autenticação concluída.");
                        exibirCliente(autenticado);
                    }
                    case "3" -> exibirCliente(clientes.buscar(prompt(in, "ID do cliente")));
                    case "4" -> atualizarCliente(in);
                    case "5" -> exibirEnderecos(clientes.listarEnderecos(clienteAtual()));
                    case "6" -> exibirCliente(clientes.adicionarEndereco(clienteAtual(), lerEndereco(in)));
                    case "7" -> exibirCliente(clientes.atualizarEndereco(clienteAtual(), prompt(in, "ID do endereço"), lerEndereco(in)));
                    case "8" -> exibirCliente(clientes.removerEndereco(clienteAtual(), prompt(in, "ID do endereço")));
                    default -> System.out.println("Opção inválida.");
                }
            } catch (RuntimeException e) { erro(e); }
        }
    }

    private void atualizarCliente(Scanner in) {
        String id = prompt(in, "ID do cliente");
        clientes.buscar(id);
        String senha = prompt(in, "Nova senha (vazio mantém)");
        exibirCliente(clientes.atualizar(id, prompt(in, "Nome"), prompt(in, "E-mail"), senha,
                prompt(in, "Foto (vazio remove)"), enderecos(in)));
    }

    private List<Endereco> enderecos(Scanner in) {
        if (!prompt(in, "Cadastrar endereços agora? (s/N)").equalsIgnoreCase("s")) return null;
        int count = integer(in, "Quantidade de endereços (0-20)");
        if (count < 0 || count > 20) throw new IllegalArgumentException("Quantidade deve estar entre 0 e 20.");
        List<Endereco> result = new ArrayList<>();
        for (int i = 0; i < count; i++) result.add(lerEndereco(in));
        return result;
    }

    private Endereco lerEndereco(Scanner in) {
        Endereco e = new Endereco();
        e.setDestinatario(prompt(in, "Destinatário")); e.setRua(prompt(in, "Rua"));
        e.setNumero(prompt(in, "Número")); e.setBairro(prompt(in, "Bairro"));
        e.setCidade(prompt(in, "Cidade")); e.setEstado(prompt(in, "Estado"));
        e.setCodigoPostal(prompt(in, "Código postal")); e.setPais(prompt(in, "País"));
        e.setComplemento(prompt(in, "Complemento (opcional)"));
        e.setInstrucaoEntrega(prompt(in, "Instrução (opcional)"));
        e.setPadrao(prompt(in, "Endereço padrão? (s/N)").equalsIgnoreCase("s"));
        return e;
    }

    private String clienteAtual() {
        if (clienteId == null) throw new IllegalStateException("Autentique-se em MongoDB > Cliente.");
        return clienteId;
    }

    private void exibirCliente(Cliente c) {
        System.out.printf("ID: %s | Nome: %s | E-mail: %s | Criado: %s | Atualizado: %s%n",
                c.getId(), c.getDadosAcesso() == null ? "" : c.getDadosAcesso().get("nome"),
                c.getEmail(), c.getCriadoEm(), c.getAtualizadoEm());
        exibirEnderecos(c.getEnderecos());
    }

    private void exibirEnderecos(List<Endereco> enderecos) {
        if (enderecos == null || enderecos.isEmpty()) { System.out.println("Nenhum endereço cadastrado."); return; }
        enderecos.forEach(e -> System.out.printf("ID: %s | %s, %s - %s, %s/%s, %s | destinatário: %s | padrão: %s%n",
                e.getId(), e.getRua(), e.getNumero(), e.getBairro(), e.getCidade(), e.getEstado(), e.getPais(),
                e.getDestinatario(), e.isPadrao()));
    }

    private void produto(Scanner in) {
        while (true) {
            System.out.println("\n=== MongoDB | Produto / Catálogo ===\n1. Listar produtos e filtrar\n2. Consultar por ID\n3. Cadastrar\n4. Editar\n5. Remover\n6. Consultar estoque\n7. Definir estoque\n8. Simular compra (grava estoque/vendidos)\n9. Listar estoque baixo\n0. Voltar");
            String op = read(in, "> ");
            if (op == null || op.equals("0")) return;
            try {
                switch (op) {
                    case "1" -> listarProdutos(in);
                    case "2" -> consultarDetalheProduto(prompt(in, "ID do produto"));
                    case "3" -> exibirProduto(produtos.salvar(lerProduto(in, true)));
                    case "4" -> editarProduto(in);
                    case "5" -> exibirProduto(produtos.remover(prompt(in, "ID do produto")));
                    case "6" -> System.out.println("Estoque: " + produtos.buscarPorId(prompt(in, "ID do produto")).getEstoque());
                    case "7" -> exibirProduto(produtos.definirEstoque(prompt(in, "ID do produto"), integer(in, "Novo estoque")));
                    case "8" -> exibirProduto(produtos.registrarVenda(prompt(in, "ID do produto"), integer(in, "Quantidade da compra")));
                    case "9" -> {
                        List<Produto> baixos = produtos.listarProdutosComEstoqueBaixo(integer(in, "Limite de estoque baixo"));
                        if (baixos.isEmpty()) System.out.println("Nenhum produto abaixo ou no limite.");
                        else baixos.forEach(this::exibirProduto);
                    }
                    default -> System.out.println("Opção inválida.");
                }
            } catch (RuntimeException e) { erro(e); }
        }
    }

    private void listarProdutos(Scanner in) {
        String categoria = prompt(in, "Categoria (vazio todas)");
        String disponibilidade = prompt(in, "Disponibilidade: todos, disponíveis ou indisponíveis");
        Boolean disponivel = switch (disponibilidade.toLowerCase()) {
            case "", "todos" -> null;
            case "disponíveis", "disponiveis", "sim" -> true;
            case "indisponíveis", "indisponiveis", "não", "nao" -> false;
            default -> throw new IllegalArgumentException("Informe todos, disponíveis ou indisponíveis.");
        };
        String nome = prompt(in, "Nome contém (vazio todos)");
        List<Produto> encontrados = produtos.listar(categoria, disponivel).stream()
                .filter(p -> nome.isBlank() || p.getNome().toLowerCase().contains(nome.toLowerCase())).toList();
        if (encontrados.isEmpty()) System.out.println("Nenhum produto encontrado.");
        else encontrados.forEach(this::exibirProduto);
    }

    private void editarProduto(Scanner in) {
        String id = prompt(in, "ID do produto");
        Produto atual = produtos.buscarPorId(id);
        Produto dados = lerProduto(in, false);
        dados.setEstoque(atual.getEstoque());
        exibirProduto(produtos.atualizar(id, dados));
    }

    private void consultarDetalheProduto(String id) {
        Produto produto = produtos.buscarPorId(id);
        try {
            metricas.registrar(UUID.randomUUID().toString(), produto.getId(), TipoEvento.VISUALIZACAO, Instant.now(), 0);
        } catch (RuntimeException falhaMetrica) {
            System.out.println("Produto consultado; falha ao registrar evento de visualização: " + falhaMetrica.getMessage());
        }
        exibirProduto(produto);
    }

    private Produto lerProduto(Scanner in, boolean incluirEstoque) {
        Produto p = new Produto();
        p.setNome(prompt(in, "Nome")); p.setDescricao(prompt(in, "Descrição"));
        p.setPreco(new BigDecimal(prompt(in, "Preço (ex. 19.90)")));
        p.setCategoria(prompt(in, "Categoria")); p.setMarca(prompt(in, "Marca"));
        p.setImagem(prompt(in, "Imagem (opcional)"));
        if (incluirEstoque) p.setEstoque(integer(in, "Estoque inicial"));
        return p;
    }

    private void exibirProduto(Produto p) {
        System.out.printf("ID: %s | %s | %s | categoria: %s | marca: %s | preço: %s | estoque: %d | vendidos: %d%n",
                p.getId(), p.getNome(), p.getDescricao(), p.getCategoria(), p.getMarca(), p.getPreco(),
                p.getEstoque(), p.getQuantidadeVendida());
    }

    private void review(Scanner in) {
        while (true) {
            System.out.println("\n=== MongoDB | Review / Avaliação ===\n1. Consultar avaliações por produto\n2. Publicar avaliação\n3. Calcular média por produto\n4. Consultar avaliações por cliente\n0. Voltar");
            String op = read(in, "> ");
            if (op == null || op.equals("0")) return;
            try {
                String produtoId;
                switch (op) {
                    case "1", "4" -> {
                        var lista = op.equals("1") ? avaliacoes.listarPorProduto(prompt(in, "ID do produto"))
                                : avaliacoes.listarPorCliente(prompt(in, "ID do cliente"));
                        if (lista.isEmpty()) System.out.println("Nenhuma avaliação encontrada.");
                        else lista.forEach(r -> System.out.printf("ID: %s | Produto: %s | Autor: %s | Nota: %.1f | %s | %s%n",
                                r.getId(), r.getProdutoId(), r.getAutorId() == null ? "Sem registro" : r.getAutorId(), r.getNota(), r.getComentario(), r.getCriadoEm()));
                    }
                    case "2" -> {
                        var r = avaliacoes.cadastrar(clienteAtual(), prompt(in, "ID do produto"),
                                Double.parseDouble(prompt(in, "Nota (1-5)")), prompt(in, "Comentário"));
                        System.out.println("Avaliação publicada: " + r.getId() + " | " + r.getCriadoEm());
                    }
                    case "3" -> {
                        produtoId = prompt(in, "ID do produto");
                        var media = avaliacoes.calcularMediaPorProduto(produtoId);
                        if (media.isPresent()) System.out.printf("Média: %.2f%n", media.getAsDouble());
                        else System.out.println("Produto sem avaliações.");
                    }
                    default -> System.out.println("Opção inválida.");
                }
            } catch (RuntimeException e) { erro(e); }
        }
    }

    private void cassandra(Scanner in) {
        while (true) {
            System.out.println("\n=== Apache Cassandra ===\n1. EventoMetricaProduto\n2. MetricaDiariaProduto\n0. Voltar");
            String op = read(in, "> ");
            if (op == null || op.equals("0")) return;
            try {
                switch (op) {
                    case "1" -> eventos(in);
                    case "2" -> metricas(in);
                    default -> System.out.println("Opção inválida.");
                }
            } catch (RuntimeException e) { erro(e); }
        }
    }

    private void eventos(Scanner in) {
        while (true) {
            System.out.println("\n=== Cassandra | EventoMetricaProduto ===\n1. Registrar evento\n2. Consultar por produto e dia\n3. Consultar por intervalo\n4. Consultar por UUID da operação\n5. Reprocessar eventos\nTipos: VISUALIZACAO, ADICAO, REMOCAO\n0. Voltar");
            String op = read(in, "> ");
            if (op == null || op.equals("0")) return;
            try {
                if (op.equals("1")) registrarEvento(in);
                else if (op.equals("2") || op.equals("3")) consultarEventos(in, op.equals("2"));
                else if (op.equals("5")) {
                    long total = metricas.reprocessarEventos(prompt(in, "ID do produto"),
                            LocalDate.parse(prompt(in, "Início UTC (AAAA-MM-DD)")),
                            LocalDate.parse(prompt(in, "Fim UTC (AAAA-MM-DD)")));
                    System.out.println("Eventos processados: " + total);
                }
                else if (op.equals("4")) exibirEvento(metricas.buscarPorOperacao(prompt(in, "UUID da operação")));
                else System.out.println("Opção inválida.");
            } catch (RuntimeException e) { erro(e); }
        }
    }

    private void registrarEvento(Scanner in) {
        String operacao = prompt(in, "UUID da operação (vazio gera um novo)");
        if (operacao.isBlank()) operacao = UUID.randomUUID().toString();
        String produto = prompt(in, "ID do produto");
        TipoEvento tipo = TipoEvento.valueOf(prompt(in, "Tipo do evento").toUpperCase());
        String instanteTexto = prompt(in, "Instante ISO-8601 (vazio usa agora)");
        Instant instante = instanteTexto.isBlank() ? Instant.now() : Instant.parse(instanteTexto);
        long unidades = Long.parseLong(prompt(in, "Quantidade de unidades (visualização pode ser 0)"));
        var resultado = metricas.registrar(operacao, produto, tipo, instante, unidades);
        System.out.printf("Evento %s: %s | operação %s | produto %s | %s%n",
                resultado.criado() ? "registrado" : "já existente (idempotente)",
                resultado.evento().getId(), operacao, produto, instante);
    }

    private void consultarEventos(Scanner in, boolean apenasDia) {
        String produto = prompt(in, "ID do produto");
        LocalDate inicio = LocalDate.parse(prompt(in, "Data inicial AAAA-MM-DD"));
        LocalDate fim = apenasDia ? inicio : LocalDate.parse(prompt(in, "Data final AAAA-MM-DD"));
        validarPeriodo(inicio, fim);
        int total = 0;
        for (LocalDate dia = inicio; !dia.isAfter(fim); dia = dia.plusDays(1)) {
            var encontrados = metricas.listar(produto, dia);
            total += encontrados.size();
            encontrados.forEach(this::exibirEvento);
        }
        if (total == 0) System.out.println("Nenhum evento encontrado no período.");
    }

    private void exibirEvento(com.amazoff.amazoff_backend.model.EventoMetricaProduto event) {
        System.out.printf("Evento: %s | Operação: %s | Produto: %s | Tipo: %s | Unidades: %d | Instante: %s%n",
                event.getId(), event.getOperacaoId(), event.getProdutoId(), event.getTipo(),
                event.getQuantidadeUnidades(), event.getOcorridoEm());
    }

    private void metricas(Scanner in) {
        while (true) {
            System.out.println("\n=== Cassandra | MetricaDiariaProduto ===\n1. Consultar relatório diário/intervalo\n2. Consolidar período\n3. Reprocessar período (idempotente)\n0. Voltar");
            String op = read(in, "> ");
            if (op == null || op.equals("0")) return;
            try {
                String id = prompt(in, "ID do produto");
                LocalDate inicio = LocalDate.parse(prompt(in, "Data inicial AAAA-MM-DD"));
                LocalDate fim = op.equals("1") ? inicio : LocalDate.parse(prompt(in, "Data final AAAA-MM-DD"));
                validarPeriodo(inicio, fim);
                if (op.equals("1")) exibirMetricas(metricas.metricas(id, inicio, fim));
                else if (op.equals("2") || op.equals("3")) {
                    for (LocalDate dia = inicio; !dia.isAfter(fim); dia = dia.plusDays(1)) {
                        exibirMetrica(metricas.reconstruir(id, dia));
                    }
                } else System.out.println("Opção inválida.");
            } catch (RuntimeException e) { erro(e); }
        }
    }

    private void validarPeriodo(LocalDate inicio, LocalDate fim) {
        if (fim.isBefore(inicio) || java.time.temporal.ChronoUnit.DAYS.between(inicio, fim) > 365)
            throw new IllegalArgumentException("Intervalo inválido (máximo de 366 dias).");
    }

    private void exibirMetricas(List<com.amazoff.amazoff_backend.model.MetricaDiariaProduto> valores) {
        if (valores.isEmpty()) System.out.println("Nenhuma métrica encontrada.");
        else valores.forEach(this::exibirMetrica);
    }

    private void exibirMetrica(com.amazoff.amazoff_backend.model.MetricaDiariaProduto m) {
        System.out.printf("Dia: %s | Visualizações: %d | Adições: %d | Remoções: %d | Agregado em: %s%n",
                m.getDiaUtc(), m.getVisualizacoes(), m.getAdicoesCarrinho(), m.getRemocoesCarrinho(), m.getAgregadoEm());
    }

    private String prompt(Scanner in, String label) {
        String value = read(in, label + ": ");
        if (value == null) throw new IllegalStateException("Entrada encerrada.");
        return value;
    }

    private String read(Scanner in, String label) {
        System.out.print(label);
        return in.hasNextLine() ? in.nextLine().trim() : null;
    }

    private int integer(Scanner in, String label) { return Integer.parseInt(prompt(in, label)); }

    private void erro(RuntimeException exception) {
        String message = exception.getMessage();
        if (message == null || message.isBlank()) message = "Falha de conexão ou operação indisponível.";
        System.out.println("Erro: " + message);
    }
}
