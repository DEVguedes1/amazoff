package com.amazoff.amazoff_backend.service;

import java.time.Duration;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/** Agendador Java puro para reconciliar projeções Cassandra periodicamente. */
public final class MetricaScheduler implements AutoCloseable {
    private final ScheduledExecutorService executor = Executors.newSingleThreadScheduledExecutor(task -> {
        Thread thread = new Thread(task, "amazoff-metrica-diaria");
        thread.setDaemon(true);
        return thread;
    });

    public MetricaScheduler(EventoMetricaService service, Duration intervalo) {
        long millis = Math.max(1, intervalo.toMillis());
        executor.scheduleWithFixedDelay(service::reconciliarParticoesRecentes,
                millis, millis, TimeUnit.MILLISECONDS);
    }

    @Override public void close() { executor.shutdownNow(); }
}
