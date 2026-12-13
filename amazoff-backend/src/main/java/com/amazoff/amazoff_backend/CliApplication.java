package com.amazoff.amazoff_backend;

import com.amazoff.amazoff_backend.cart.CartMenu;
import com.amazoff.amazoff_backend.cart.CartService;
import com.amazoff.amazoff_backend.cart.RiakCartRepository;
import com.amazoff.amazoff_backend.repository.AvaliacaoRepository;
import com.amazoff.amazoff_backend.repository.CassandraEventoRepository;
import com.amazoff.amazoff_backend.repository.ClienteRepository;
import com.amazoff.amazoff_backend.repository.ProdutoRepository;
import com.amazoff.amazoff_backend.service.AvaliacaoService;
import com.amazoff.amazoff_backend.service.ClienteService;
import com.amazoff.amazoff_backend.service.EventoMetricaService;
import com.amazoff.amazoff_backend.service.MetricaScheduler;
import com.amazoff.amazoff_backend.service.ProdutoService;
import com.mongodb.client.MongoClient;
import com.mongodb.client.MongoClients;
import tools.jackson.databind.json.JsonMapper;

import java.time.Duration;
import java.util.Scanner;

/** Entrada Java pura para executar os menus sem iniciar o servidor HTTP. */
public final class CliApplication {
    private CliApplication() {}
    public static void main(String[] args) {
        String mongoUri = config("MONGODB_URI", "mongodb://127.0.0.1:27017/amazoff");
        String riakUrl = config("RIAK_URL", "http://127.0.0.1:8098");
        int riakR = Integer.parseInt(config("RIAK_R", "1"));
        int riakW = Integer.parseInt(config("RIAK_W", "1"));
        String cassandraPoint = config("CASSANDRA_CONTACT_POINT", "127.0.0.1:9042");
        String cassandraDc = config("CASSANDRA_LOCAL_DATACENTER", "datacenter1");
        long interval = Long.parseLong(config("AMAZOFF_AGGREGATE_DELAY_MS", "300000"));

        try (MongoClient mongo = MongoClients.create(mongoUri);
             CassandraEventoRepository cassandra = new CassandraEventoRepository(cassandraPoint, cassandraDc)) {
            var database = mongo.getDatabase("amazoff");
            ProdutoService produtos = new ProdutoService(new ProdutoRepository(database));
            ClienteService clientes = new ClienteService(new ClienteRepository(database));
            AvaliacaoService avaliacoes = new AvaliacaoService(new AvaliacaoRepository(database), produtos, clientes);
            EventoMetricaService eventos = new EventoMetricaService(cassandra, produtos);
            CartService carrinho = new CartService(
                    new RiakCartRepository(JsonMapper.builder().build(), riakUrl, riakR, riakW), eventos, produtos);
            try (MetricaScheduler scheduler = new MetricaScheduler(eventos, Duration.ofMillis(interval));
                 Scanner input = new Scanner(System.in)) {
                new CliMenu(clientes, produtos, avaliacoes, eventos,
                        new CartMenu(carrinho, produtos)).interagir(input);
            }
        }
    }

    private static String config(String environment, String fallback) {
        String value = System.getenv(environment);
        return value == null || value.isBlank() ? fallback : value;
    }
}
