package com.amazoff.amazoff_backend.config;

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
import com.mongodb.client.MongoDatabase;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

/** Adaptador de composição Spring usado apenas pela camada HTTP. */
@Configuration
public class ServiceConfig {
    @Bean public ProdutoRepository produtoRepository(MongoDatabase database) { return new ProdutoRepository(database); }
    @Bean public ClienteRepository clienteRepository(MongoDatabase database) { return new ClienteRepository(database); }
    @Bean public AvaliacaoRepository avaliacaoRepository(MongoDatabase database) { return new AvaliacaoRepository(database); }
    @Bean(destroyMethod = "close") public CassandraEventoRepository cassandraEventoRepository(
            @Value("${amazoff.cassandra.contact-point:127.0.0.1:9042}") String point,
            @Value("${amazoff.cassandra.local-datacenter:datacenter1}") String dc) {
        return new CassandraEventoRepository(point, dc);
    }
    @Bean public RiakCartRepository riakCartRepository(
            @Value("${amazoff.riak.url:http://127.0.0.1:8098}") String url,
            @Value("${amazoff.riak.r:1}") int r, @Value("${amazoff.riak.w:1}") int w) {
        return new RiakCartRepository(tools.jackson.databind.json.JsonMapper.builder().build(), url, r, w);
    }
    @Bean public ProdutoService produtoService(ProdutoRepository repository) { return new ProdutoService(repository); }
    @Bean public ClienteService clienteService(ClienteRepository repository) { return new ClienteService(repository); }
    @Bean public AvaliacaoService avaliacaoService(AvaliacaoRepository repository, ProdutoService produtos, ClienteService clientes) {
        return new AvaliacaoService(repository, produtos, clientes);
    }
    @Bean public EventoMetricaService eventoMetricaService(CassandraEventoRepository repository, ProdutoService produtos) {
        return new EventoMetricaService(repository, produtos);
    }
    @Bean public CartService cartService(RiakCartRepository repository, EventoMetricaService eventos, ProdutoService produtos) {
        return new CartService(repository, eventos, produtos);
    }
    @Bean(destroyMethod = "close") public MetricaScheduler metricaScheduler(EventoMetricaService service,
            @Value("${amazoff.cassandra.aggregate-delay-ms:300000}") long interval) {
        return new MetricaScheduler(service, Duration.ofMillis(interval));
    }
}
