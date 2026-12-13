# Menus CLI do Amazoff

O menu CLI instancia os mesmos serviços e repositórios Java usados pelo backend, sem iniciar Spring nem servidor HTTP. Seu runtime contém somente as bibliotecas de driver, JSON e UUID necessárias. No diretório `amazoff-backend`, execute:

```bash
./gradlew cli
```

Com Windows: `gradlew.bat cli`. O comando requer as configurações e bancos correspondentes disponíveis; URLs e credenciais podem ser ajustadas pelas variáveis descritas em `application.properties`. O backend HTTP continua iniciado pelo comando habitual `./gradlew bootRun`.

O menu principal oferece MongoDB (Cliente, Produto/Catálogo e Review/Avaliação), Riak KV (Carrinho) e Apache Cassandra (EventoMetricaProduto e MetricaDiariaProduto). Os submenus aceitam retorno sem reiniciar o processo. O carrinho persiste por chave de cliente, com versão, expiração lógica de 48 horas e outbox Riak para repetir o mesmo evento se Cassandra estiver indisponível. Novos itens usam preço e nome lidos do catálogo MongoDB.

Autentique-se em MongoDB → Cliente → Autenticar. A sessão permite gerenciar endereços por ID, publicar avaliações e abrir o carrinho do cliente. A opção 4 do menu principal encerra a sessão. As avaliações podem ser consultadas por produto ou cliente. Avaliações antigas sem autor continuam disponíveis por produto.

Em Cassandra → EventoMetricaProduto, a opção 5 reprocessa até 366 dias UTC, incluindo as duas datas, sem inserir novamente os eventos.

Observações sobre a persistência

- Eventos Cassandra podem ser consultados por produto e dia, intervalo de dias ou UUID da operação; não há consulta de intervalo horário dentro de uma partição.
- A compra simulada chama `ProdutoService.registrarVenda`; esse serviço não registra evento Cassandra de compra.
- A consolidação agendada e o reprocessamento manual chamam `EventoMetricaService.reconstruir` por dia, que substitui a projeção a partir dos eventos persistidos.
