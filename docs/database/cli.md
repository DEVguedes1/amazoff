# Menus CLI do Amazoff

O menu CLI usa o mesmo contexto Spring, serviços e repositórios da aplicação e inicia sem servidor HTTP. No diretório `amazoff-backend`, execute:

```bash
./gradlew cli
```

Com Windows: `gradlew.bat cli`. O comando requer as configurações e bancos correspondentes disponíveis; URLs e credenciais podem ser ajustadas pelas variáveis descritas em `application.properties`. O backend HTTP continua iniciado pelo comando habitual `./gradlew bootRun`.

O menu principal oferece MongoDB (Cliente, Produto/Catálogo e Review/Avaliação), Riak KV (Carrinho) e Apache Cassandra (EventoMetricaProduto e MetricaDiariaProduto). Os submenus aceitam retorno sem reiniciar o processo. O carrinho continua persistindo no Riak por chave de cliente, com versão e expiração lógica já aplicadas pelo serviço.

Limitações alinhadas ao backend atual:

- Reviews não armazenam autoria nem possuem consulta por cliente.
- Eventos Cassandra podem ser consultados por produto e dia; o CLI faz consulta por intervalo iterando os dias, pois o serviço não expõe consulta de partição por intervalo.
- A criação de carrinho usa os dados de nome/preço fornecidos na operação, comportamento exigido pelo serviço atual; a CLI não inventa integração de catálogo.
- A compra simulada chama `ProdutoService.registrarVenda`; esse serviço não registra evento Cassandra de compra.
- A consolidação e o reprocessamento de métricas chamam `EventoMetricaService.reconstruir` por dia, que substitui a projeção a partir dos eventos persistidos.
