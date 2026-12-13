# Menus CLI do Amazoff

O menu CLI instancia os mesmos serviços e repositórios Java usados pelo backend, sem iniciar Spring nem servidor HTTP. Seu runtime contém somente as bibliotecas de driver, JSON e UUID necessárias. No diretório `amazoff-backend`, execute:

```bash
./gradlew cli
```

Com Windows: `gradlew.bat cli`. O comando requer as configurações e bancos correspondentes disponíveis; URLs e credenciais podem ser ajustadas pelas variáveis descritas em `application.properties`. O backend HTTP continua iniciado pelo comando habitual `./gradlew bootRun`.

O menu principal oferece MongoDB (Cliente, Produto/Catálogo e Review/Avaliação), Riak KV (Carrinho) e Apache Cassandra (EventoMetricaProduto e MetricaDiariaProduto). Os submenus aceitam retorno sem reiniciar o processo. O carrinho persiste por chave de cliente, com versão, expiração lógica de 48 horas e outbox Riak para repetir o mesmo evento se Cassandra estiver indisponível. Novos itens usam preço e nome lidos do catálogo MongoDB.

Limitações alinhadas ao backend atual:

- Reviews não armazenam autoria nem possuem consulta por cliente.
- Eventos Cassandra podem ser consultados por produto e dia, intervalo de dias ou UUID da operação; não há consulta de intervalo horário dentro de uma partição.
- Reviews não identificam autor, pois não há campo ou vínculo com Cliente no modelo de persistência atual.
- A compra simulada chama `ProdutoService.registrarVenda`; esse serviço não registra evento Cassandra de compra.
- A consolidação agendada e o reprocessamento manual chamam `EventoMetricaService.reconstruir` por dia, que substitui a projeção a partir dos eventos persistidos.
