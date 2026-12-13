# Arquitetura consolidada de persistência

## 1. Escopo e autoridade

Este documento consolida o desenho técnico-alvo de persistência a partir das decisões da equipe e do estado inspecionado do backend. Ele especifica contratos; não afirma que bancos, repositórios ou fluxos ainda ausentes já estejam implementados.

Decisões fixadas para o projeto:

- Java 21, Spring Boot e Gradle.
- Riak armazena carrinhos temporários com duração de 48 horas.
- MongoDB armazena Clientes, Produtos e Avaliações permanentes.
- Avaliação é agregado separado e referencia Produto por `produtoId`.
- Cassandra armazena dois agregados independentes: Eventos gerais e Métricas diárias.
- Gravação de evento e gravação de métrica são operações separadas.
- ABB e tabela Hash permanecem implementações manuais e indexam os Produtos persistidos.
- Menu de terminal e futura API Web chamam os mesmos serviços de aplicação.

Os detalhes de índice, concorrência, particionamento e implantação ainda sujeitos a validação estão identificados como pendências. As configurações-alvo de desenvolvimento local são registradas abaixo; não representam requisitos de produção.

## Identidade e categoria do Produto

`Produto.id` é o único código do Produto em ED e BD. Gerar uma vez como UUID v7 e persistir no MongoDB como `_id` BSON do tipo String, usando exatamente a representação canônica de ED-001: texto `8-4-4-4-12`, versão 7, variante RFC (`8`, `9`, `a` ou `b`), sem espaços ASCII nas extremidades e letras hexadecimais minúsculas. A ABB, a Hash, MongoDB e todas as referências `produtoId` devem usar esse mesmo valor; não criar campo de código, ObjectId alternativo ou mapeamento concorrente.

Na classe Java existente, `Produto.categoria` é `String`. Essa é a representação canônica do modelo nesta consolidação: persistir como campo BSON string `categoria` na coleção `produtos`. Não introduzir `categoriaId` nem coleção de categorias. Regras de normalização de caixa, acentos e espaços não estão definidas aqui.

## Configuração-alvo de desenvolvimento local

| Serviço | Porta |
|---|---:|
| MongoDB | 27017 |
| Riak Protocol Buffers | 8087 |
| Riak HTTP | 8098 |
| Cassandra CQL | 9042 |

MongoDB usa o banco `amazoff`, com coleções `clientes`, `produtos` e `avaliacoes`. Produto usa UUID v7 textual canônico como `_id`. Índices planejados: categoria em Produtos e `produtoId` em Avaliações; índice único em email de Clientes somente se a regra de unicidade for aprovada. Produtos devem ter controle de versão para evitar sobrescrita concorrente. A instância local é standalone.

Riak usa o bucket lógico `carrinhos`, um nó local e sem replicação entre nós no ambiente acadêmico. Cassandra usa keyspace `amazoff`, `SimpleStrategy` com fator de replicação 1 e consistência `ONE` para leitura e escrita; eventos individuais e métricas diárias ficam em tabelas separadas. O particionamento dos eventos por produto e dia UTC é o desenho a validar na prática. Estas configurações atendem desenvolvimento e demonstração acadêmica, não produção.

### Compose disponível e conferência

O repositório contém `compose.riak.yml`, não `docker-compose.yml`. Ele define somente o serviço `riak`, com imagem `kefirgames/riak:2.9.2`, `platform: linux/amd64`, hostname `riak`, `RIAK_STORAGE_BACKEND=bitcask` e `RIAK_RING_SIZE=16`. A tag está fixada no arquivo; não foi verificada a disponibilidade/compatibilidade prática da imagem. Publica HTTP em `127.0.0.1:8098:8098`; não publica a porta Protocol Buffers 8087. Monta volume nomeado `riak-data` em `/var/lib/riak` e monta `docker/riak/cart.conf.sh` como somente leitura em `/etc/riak/prestart.d/zz-amazoff-cart.sh`. O script configura defaults `n_val/r/w/dw=1`, `allow_mult=false`, `last_write_wins=false` e `bitcask.expiry=2d`. Não há healthcheck declarado no Compose.

MongoDB e Cassandra não estão configurados neste Compose nem em outro arquivo equivalente encontrado. Portanto, as portas e parâmetros desses serviços são alvos documentados, ainda sem serviço Compose a conferir. A porta Riak 8087 também não está publicada no arquivo existente. A configuração Riak foi preservada; validar conectividade PBC, retomada após reinício, comportamento da imagem/tag e persistência do volume em execução real permanece pendente. A expiração física Bitcask é manutenção e não altera a validade lógica descrita adiante.

## 2. Estado atual verificado

| Área | Estado observado no código |
|---|---|
| Plataforma | `amazoff-backend` usa Java 21 e Gradle. Spring Boot compõe a entrada HTTP; `cli` usa classpath isolado sem bibliotecas Spring. |
| MongoDB | Repositórios Java com driver síncrono para Cliente, Produto e Avaliação. Produto cria índices por categoria e estoque, filtra no Mongo, mantém versão otimista e reconstrói ABB/Hash a partir dos documentos. Avaliação indexa produto, data e ID. |
| Riak | `RiakCartRepository` implementa HTTP GET/PUT para `amazoff_carrinhos`; `CartService` aplica expiração lógica de 48h, versão e outbox de eventos pendentes. Novos itens capturam produto e preço do MongoDB. |
| Cassandra | Driver Java, conexão CQL preguiçosa, criação de keyspace/tabelas, reserva idempotente de eventos, consulta por operação e agregação/reprocessamento de métricas. A execução contra nó ativo ainda precisa de validação. |
| Modelos | Existem `Cliente`, `Endereco`, `Produto`, `Review`, `Carrinho`, `ItemCarrinho`, `EventoMetricaProduto` e `MetricaDiariaProduto`. Modelos não comprovam persistência. |
| Estruturas de estoque | `BuscaBinaria` e `ProdutoHashTable` são manuais. `ProdutoService` carrega documentos persistidos no `EstoqueManager`, compartilha referências e atualiza/remove índices após confirmar escritas MongoDB. |
| Entradas | `CliApplication` constrói os serviços Java sem Spring; submenus cobrem os seis agregados. A API usa os mesmos serviços via `ServiceConfig`; controller e CLI compartilham `CartService`. |

O código contém integrações MongoDB, Riak e Cassandra. Os testes incluem MongoDB local e servidor HTTP simulado para Riak, além de testes unitários de outbox, idempotência e agregação. Riak e Cassandra ainda não foram validados contra serviços ativos nesta execução.

## 3. Mapa de agregados e limites

| Agregado | Raiz e conteúdo | Persistência | Referências |
|---|---|---|---|
| Cliente | `Cliente`; endereços pertencem ao ciclo de vida do Cliente | Documento MongoDB `clientes`; endereços embutidos no documento | Identificador próprio; Carrinho pode referenciá-lo por `clienteId` |
| Produto | `Produto`; catálogo, preço, categoria, saldo e quantidade vendida | Documento MongoDB `produtos` | `produtoId` é referenciado por Avaliação, ItemCarrinho, Evento e Métrica |
| Avaliação | `Review`/Avaliação individual | Documento separado na coleção `avaliacoes` | Guarda `produtoId`; não embute o Produto |
| Carrinho | `Carrinho` e seus `ItemCarrinho` | Um objeto Riak por chave de cliente | Carrinho guarda `clienteId`; cada item guarda `produtoId` e dados capturados |
| Evento geral | Evento individual imutável, atualmente `EventoMetricaProduto` | Linha própria na tabela Cassandra `eventos_produto` | Guarda `produtoId` e `operacaoId` |
| Métrica diária | Projeção agregada por produto e dia UTC | Linha própria na tabela Cassandra `metricas_diarias_produto` | Chave lógica `produtoId + diaUtc`; não é consulta agregada ad hoc sobre eventos |

`Endereco` é subdocumento de Cliente; `ItemCarrinho` é subdocumento de Carrinho. Avaliação não é subdocumento de Produto. Eventos e métricas não são incorporados em Produto nem entre si.

```mermaid
flowchart LR
  CLI[Menu de terminal] --> SVC[Serviços de aplicação]
  API[API Web futura] --> SVC
  SVC --> MONGO[Repositórios MongoDB]
  SVC --> RIAK[Repositório Riak]
  SVC --> EVENT[Repositório de eventos Cassandra]
  SVC --> DAILY[Repositório de métricas Cassandra]
  SVC --> INV[EstoqueManager]
  INV --> ABB[ABB manual]
  INV --> HASH[Hash manual]
  MONGO --> PROD[(Produtos persistidos)]
  EVENT --> EVENTS[(Eventos individuais)]
  DAILY --> METRICS[(Métricas diárias)]
```

O fluxo do menu e o da API devem passar pelos mesmos serviços. Controladores e menus adaptam entrada/saída; não contêm regras de negócio nem acessam repositórios diretamente.

## 4. MongoDB: documentos, índices e operações

### 4.1 Convenções comuns

- Coleções: `clientes`, `produtos`, `avaliacoes`.
- Usar `_id` como identificador de domínio (`String` UUID v7 já gerado pelos modelos) para preservar referências e a chave das estruturas ED. Não criar um segundo código de Produto.
- Armazenar referências cruzadas como strings de ID; evitar copiar documentos de agregados relacionados.
- `Endereco` é embutido em Cliente; endereço é atualizado através do documento Cliente.
- Todos os documentos são duráveis. Remoção em uma coleção não deve apagar silenciosamente documentos de outro agregado.
- Os documentos de Produto terão controle de versão para concorrência otimista; detalhes de mapeamento ainda não existem nos contratos de repositório. Campos de auditoria adicionais dependem de aprovação.

Os exemplos são a forma lógica do documento, não classes já mapeadas. O ID de Produto e cada referência a ele devem usar a mesma string UUID v7 canônica descrita acima.

### 4.2 `clientes`

Documento lógico:

```json
{
  "_id": "018f0000-0000-7000-8000-00000000000a",
  "email": "cliente@example.invalid",
  "senhaHash": "hash-da-credencial",
  "dadosAcesso": {},
  "criadoEm": "Instant",
  "atualizadoEm": "Instant",
  "enderecos": [
    {
      "id": "018f0000-0000-7000-8000-00000000000b",
      "destinatario": "Nome",
      "rua": "Rua",
      "numero": "10",
      "complemento": null,
      "bairro": "Centro",
      "cidade": "Cidade",
      "estado": "UF",
      "codigoPostal": "00000-000",
      "pais": "BR",
      "instrucaoEntrega": null,
      "padrao": true
    }
  ]
}
```

`dadosAcesso` não deve duplicar email, senha/hash ou endereços. Credenciais nunca são armazenadas em texto puro. O método de hash e validações de cadastro ainda precisam de decisão de segurança da equipe.

Índices:

- `_id`: índice único fornecido pelo MongoDB.
- `{ email: 1 }`: índice de consulta; só deve ser `unique` após confirmação da regra de email único.

Operações de serviço/repositório:

- Criar Cliente e consultar por ID.
- Localizar por email para fluxo de acesso.
- Atualizar email, dados de acesso e senha hash.
- Adicionar, atualizar e remover endereço modificando o agregado Cliente.
- Listar Clientes apenas se houver caso de uso acadêmico aprovado.

### 4.3 `produtos`

Documento lógico:

```json
{
  "_id": "018f0000-0000-7000-8000-00000000000a",
  "nome": "Produto",
  "descricao": "Descrição",
  "preco": "Decimal128",
  "categoria": "informatica",
  "marca": "marca",
  "imagem": "referência",
  "estoque": 0,
  "quantidadeVendida": 0,
  "criadoEm": "Instant"
}
```

Preço deve ser armazenado como decimal exato (`Decimal128` no MongoDB), não ponto flutuante binário. `_id` é imutável depois da criação. `categoria` é BSON string, correspondente a `Produto.categoria`; não existe `categoriaId` nesta representação.

Índices:

- `_id`: índice único implícito.
- Índice de `categoria` em Produtos.
- Índice de `estoque` para busca de disponibilidade.
- Índice de `produtoId` em Avaliações.
- Índice único de `email` em Clientes somente se a regra de unicidade for aprovada.
- Índice adicional para nome ou marca só se uma consulta aprovada exigir busca por esses campos.
- Controle de versão de Produto para evitar sobrescrita concorrente.

Produto persiste `versao` (inicialmente zero). Atualizações condicionam a escrita à versão observada e incrementam o contador; mutações atômicas de estoque também avançam a versão. Documentos legados sem `versao` são lidos como versão zero.

Consultas importantes:

- `findById(id)`.
- Listar produtos por categoria.
- Filtrar disponibilidade (`estoque > 0`) para uma categoria ou catálogo.
- Consultar saldo de um produto.
- Listagem paginada; tamanho de página e ordenação funcional ainda não definidos.

Operações:

- Inserir produto com ID gerado uma vez.
- Consultar por ID, categoria e disponibilidade.
- Atualizar campos editáveis sem trocar ID.
- Atualizar estoque por operação explícita do serviço de estoque.
- Remover por ID segundo a política de referências a Avaliações (ver pendências).

Não há reserva de estoque ou operação de checkout presumida. `quantidadeVendida` não pode ser inferida de adições ao carrinho.

### 4.4 `avaliacoes`

Documento lógico:

```json
{
  "_id": "018f0000-0000-7000-8000-00000000000c",
  "produtoId": "018f0000-0000-7000-8000-00000000000a",
  "nota": "Decimal",
  "comentario": "Texto",
  "criadoEm": "Instant"
}
```

O documento guarda referência a Produto, não o objeto Produto. Antes de inserir, o serviço verifica a existência do Produto. A coleção é separada para que avaliações possam ser listadas por produto sem alterar o documento de catálogo.

Índices:

- `_id`: índice único implícito.
- `{ produtoId: 1, criadoEm: -1, _id: -1 }`: listar avaliações de um Produto em ordem cronológica estável.
- Não impor unicidade por produto/cliente enquanto não houver requisito de autoria ou limite de avaliação.

Operações:

- Criar Avaliação para Produto existente.
- Consultar por ID e listar por `produtoId`.
- Atualizar ou remover apenas se a política de ciclo de vida for aprovada.
- Calcular média consultando notas; não manter cópia da média no Produto nesta etapa.

### 4.5 Persistência e consistência MongoDB

MongoDB é a fonte persistente dos Produtos. ABB e Hash são índices auxiliares em memória, não fontes de verdade nem substitutos de persistência. Na inicialização, o serviço carrega os Produtos do MongoDB e insere cada objeto nas duas estruturas manuais antes de liberar operações que dependem do índice.

Contrato de consistência para cadastro, atualização e remoção:

1. Cadastro: persistir no MongoDB; após confirmação, inserir o mesmo objeto em ABB e Hash pelo único `EstoqueManager`.
2. Atualização: preparar o novo estado sem mutar o objeto já indexado, persistir no MongoDB com o mesmo ID e, após confirmação, aplicar o estado ao objeto compartilhado por ABB e Hash; atualização de estoque também deve passar pelo serviço/manager, não por acesso isolado a uma estrutura.
3. Remoção: confirmar remoção no MongoDB e então remover o ID da ABB e Hash. Se a escrita MongoDB falhar, preservar os índices locais.
4. Se a persistência MongoDB falhar, não alterar os índices. Após qualquer commit MongoDB seguido de falha parcial nos índices, não declarar sucesso consistente: suspender operações que dependem dos índices e reconstruir ABB e Hash a partir do estado persistido; só reabrir o serviço após conferir identidade e quantidade nas duas estruturas.
5. No startup, qualquer falha de leitura, UUID inválido, duplicata ou inserção em apenas uma estrutura deve impedir declarar os índices prontos.
6. Não criar cópias alternativas `TreeMap`/`HashMap` para substituir as estruturas manuais. Collections auxiliares não substituem ABB/Hash como índices de Produto.

As três representações — documento MongoDB, ABB e Hash — devem refletir o mesmo conjunto lógico de Produtos. A escrita MongoDB e as mudanças de memória não formam transação atômica; inicialização/reconstrução é a recuperação definida para falha do processo. O controle otimista evita sobrescrita de edição concorrente, mas escritas diretas externas ao serviço exigem reinício/reconstrução dos índices.

## 5. Riak: Carrinho

### 5.1 Organização e chave

- Bucket lógico: `carrinhos`.
- A implementação usa o nome concreto `amazoff_carrinhos` como nome do bucket lógico `carrinhos`.
- Uma chave por cliente: `clienteId`.
- O valor é o agregado Carrinho com ID próprio, cliente, versão, datas, status e lista de itens.
- Cada item guarda `produtoId` no formato UUID v7 canônico de `Produto.id`, quantidade, preço unitário capturado, nome capturado e seleção; não armazena Produto inteiro.
- Há um carrinho ativo por cliente. Um carrinho novo substitui o anterior; esta entrega não mantém histórico.

### 5.2 Duração

A validade lógica é de 48 horas desde `criadoEm`; alterações não renovam `expiraEm`. Toda leitura e alteração verifica a expiração. Carrinho expirado não pode ser reativado; criar novo substitui o anterior. Ao acessar um carrinho expirado, pode-se removê-lo fisicamente de forma oportunista. Expiração lógica é a regra de negócio; limpeza física é manutenção. Não depender de TTL físico nativo sem validar suporte e comportamento na versão efetivamente utilizada. O Compose atual configura `bitcask.expiry=2d` desde a escrita, mas isso não define a validade funcional.

### 5.3 Leitura, escrita e concorrência

- Leitura por chave com quórum `r`, devolvendo ausência distinta de erro.
- Escrita completa do agregado com `w` e `dw`; valores atuais vêm das propriedades `amazoff.riak.r/w` e do Compose local.
- Repassar o `X-Riak-Vclock` obtido na leitura para a escrita subsequente.
- A versão local e a comparação de ID/versão evitam atualizações obsoletas observadas por uma instância.
- Conflito: não mesclar automaticamente itens concorrentes. Reler e reaplicar a intenção ou devolver conflito explícito (HTTP 409) para o cliente resolver.
- O lock em memória não coordena múltiplas instâncias. Vclock, política do bucket e estratégia de resolução precisam ser testados em Riak real antes de alegar proteção distribuída.
- A lista `eventosPendentesMetricas` no agregado é uma outbox Riak: o evento guarda UUID e instante antes da tentativa Cassandra; novas leituras repetem a mesma operação idempotente e removem a pendência após confirmação.

### 5.4 Indisponibilidade

- Falha de rede, timeout ou resposta inesperada não equivale a carrinho vazio; propagar falha de dependência (o adaptador atual usa HTTP 503).
- Não confirmar alteração antes de confirmação da escrita no Riak.
- Uma leitura 404 é ausência; uma escrita/read falha deve permanecer erro observável.
- O carrinho não tem fallback durável em MongoDB ou navegador como fonte de verdade. A UI pode informar indisponibilidade, mas não deve sobrescrever silenciosamente o estado do Riak.

## 6. Cassandra: eventos e métricas em agregados separados

O keyspace-alvo é `amazoff`, com `SimpleStrategy`, fator de replicação 1 e consistência de leitura/escrita `ONE`, para desenvolvimento local. Eventos e métricas são tabelas separadas. A partição de eventos por produto e dia UTC é o desenho a validar por execução e volume.

### 6.1 Eventos gerais

Cada linha representa uma ação individual, não um contador agregado:

```text
evento_id          text       (identidade persistida do evento)
operacao_id        uuid       (UUID estável gerado na origem da operação)
produto_id         text
tipo               text       (VISUALIZACAO | ADICAO | REMOCAO)
ocorrido_em        timestamp
dia_utc            date       (derivado de ocorrido_em em UTC)
quantidade_unidades bigint    (quando aplicável; não é contador de ações)
```

Tabela lógica:

```sql
CREATE TABLE eventos_por_operacao (
    operacao_id uuid PRIMARY KEY,
    produto_id text,
    dia_utc date,
    ocorrido_em timestamp,
    tipo text,
    quantidade_unidades bigint
);

CREATE TABLE eventos_produto (
    produto_id text,
    dia_utc date,
    ocorrido_em timestamp,
    operacao_id uuid,
    evento_id text,
    tipo text,
    quantidade_unidades bigint,
    PRIMARY KEY ((produto_id, dia_utc), operacao_id)
);
```

Chave de partição: `(produto_id, dia_utc)`; chave de linha: `operacao_id`. Assim a chave de armazenamento identifica deterministicamente uma operação dentro do produto/dia e retries com a mesma chave não criam outra linha. Consultas de intervalo de datas percorrem as partições diárias correspondentes; o desenho físico e seus limites precisam de validação prática.

`eventos_por_operacao` é o registro canônico, chaveado pelo UUID da operação; `eventos_produto` é a forma de consulta particionada por Produto/dia UTC. A aplicação tenta reservar a operação condicionalmente (`IF NOT EXISTS`), compara o conteúdo se já existir e trata conteúdo divergente como conflito; em seguida grava/repara a linha de consulta com a mesma chave. UUID estável é gerado na origem e reutilizado em todas as repetições, preservando produto, data/hora e conteúdo. O identificador isolado não garante idempotência: a aplicação precisa executar essa estratégia, inclusive em retries concorrentes. Como Cassandra não tem transação geral entre tabelas, a ação só é confirmada após o registro canônico e a linha de consulta estarem persistidos; retries completam gravações parciais sem criar outra operação. Não usar incrementos cegos de contadores como idempotência. Validar LWT, reparo após falha e desempenho em execução prática. `produto_id` usa o UUID v7 textual canônico de `Produto.id`.

### 6.2 Métricas diárias

Cada linha é uma projeção absoluta por produto e dia UTC, armazenada independentemente dos eventos:

```text
produto_id         text
mes_utc            text       (bucket técnico yyyy-MM derivado de dia_utc)
dia_utc            date
visualizacoes      bigint
adicoes_carrinho   bigint
remocoes_carrinho  bigint
agregado_em        timestamp
```

Tabela lógica:

```sql
CREATE TABLE metricas_diarias_produto (
    produto_id text,
    mes_utc text,
    dia_utc date,
    visualizacoes bigint,
    adicoes_carrinho bigint,
    remocoes_carrinho bigint,
    agregado_em timestamp,
    PRIMARY KEY ((produto_id, mes_utc), dia_utc)
) WITH CLUSTERING ORDER BY (dia_utc DESC);
```

A chave lógica do agregado é `(produto_id, dia_utc)`; `mes_utc` é apenas bucket técnico de partição. Consulta de um dia usa produto, mês UTC e dia; intervalo de datas percorre os buckets mensais necessários.

Atualização e convergência:

1. A cada cinco minutos, ler/reler os eventos do produto/dia, deduplicados pela chave de operação.
2. Calcular contagens absolutas: uma visualização por evento `VISUALIZACAO`, uma adição por evento `ADICAO`, uma remoção por evento `REMOCAO`. `quantidade_unidades` não multiplica esses totais.
3. Serializar execuções concorrentes da mesma chave `(produtoId, diaUtc)`.
4. Gravar/substituir os três totais absolutos e `agregadaEm`, que registra a última atualização. Reprocessar recalcula e substitui a projeção sem somar novamente eventos já incluídos.
5. Eventos atrasados são atribuídos ao dia UTC de `ocorridoEm`; a projeção converge após a agregação seguinte. Atraso temporário de atualização é permitido.

Eventos individuais são a fonte para reconstrução das métricas e devem ser retidos por pelo menos 30 dias. Cassandra não oferece transação geral entre tabelas: gravar evento e atualizar métrica são operações separadas, não uma única operação atômica. Se a projeção falhar, o evento confirmado permanece como fonte para reprocessamento.

### 6.3 Limites e consultas

- Evento: buscar eventos de um produto/dia (ou intervalo dentro do dia); ler vários dias consultando as partições correspondentes.
- Métrica: buscar produto/dia ou intervalo de dias do produto por mês UTC.
- Não consultar Cassandra por categoria de Produto; essa consulta pertence ao MongoDB.
- Os agregados são gravados por contratos/repositorios separados. Escrever um evento não implica que a projeção diária já tenha sido atualizada.
- Limites práticos de tamanho/volume de partição e funcionamento do particionamento diário ainda precisam ser validados. Cassandra não está configurado hoje.

## 7. Contratos entre serviços e repositórios

Contratos conceituais; não significam classes existentes:

| Serviço de aplicação | Portas de repositório e responsabilidade |
|---|---|
| `ClienteService` | `ClienteRepository`: salvar, buscar por ID/email, atualizar agregado. Endereços mudam através do Cliente. |
| `ProdutoService` | `ProdutoRepository`: salvar, buscar por ID, consultar categoria/disponibilidade, atualizar e remover. Persiste MongoDB e mantém os índices manuais via `EstoqueManager`. |
| `AvaliacaoService` | `AvaliacaoRepository` e `ProdutoRepository`: verificar Produto, salvar/listar avaliações separadamente e calcular média em consulta. |
| `CarrinhoService` | `CarrinhoRepository` Riak: ler/escrever o agregado usando chave do cliente, expiração e vclock. O serviço atual já é compartilhado por API e menu de carrinho. |
| `EventoService` | `EventoRepository` Cassandra: gravar/consultar evento individual; exigir UUID estável, confirmar gravação e detectar repetição idêntica ou conflito por conteúdo diferente. |
| `AgregacaoMetricaService` | `EventoRepository` para leitura e `MetricaDiariaRepository` Cassandra para substituir totais absolutos a cada cinco minutos, serializando por produto/dia. |
| `EstoqueManager` | Coordena apenas ABB e Hash manuais; o serviço de Produto usa-o como índice dos Produtos persistidos. Não acessa MongoDB diretamente. |

Forma geral de chamada:

```text
Menu CLI ─┐
          ├─> serviço de aplicação -> validação/regra -> interfaces de repositório
API Web ──┘                                      └──────> EstoqueManager quando necessário
```

O menu não chama DAO diretamente. A API futura não deve duplicar regra nem criar um segundo manager/árvore/hash desconectado.

## 8. Falhas parciais entre bancos

Não existe transação distribuída implícita entre MongoDB, Riak e Cassandra. Os serviços devem expor qual efeito foi confirmado e qual falhou; nunca retornar sucesso total com persistência parcial silenciosa.

| Fluxo | Ordem/contrato | Falha parcial e recuperação |
|---|---|---|
| Produto + índices ED | Confirmar gravação MongoDB; depois atualizar ABB e Hash | Se índice falhar após commit, bloquear uso inconsistente e reconstruir ambos do MongoDB; não simular rollback confirmado no banco. |
| Ação no carrinho + evento | Persistir a mutação e a outbox no Riak; gravar o Evento com UUID e instante estáveis; limpar a outbox após confirmação Cassandra | Se evento falhar, informar que carrinho foi salvo e tentar novamente no próximo acesso. Cassandra deduplica a mesma operação; a outbox permanece se gravação/reparo falhar. |
| Evento + métrica diária | Confirmar Evento na tabela própria; atualizar a projeção absoluta na tabela separada em execução agendada | Não há transação geral entre tabelas. Se a projeção falhar, manter o Evento e recalcular na agregação seguinte. Deduplicar pela estratégia da seção 6; substituir totais, nunca incrementar cegamente. |
| Cliente/Produto + Avaliação | Validar referência e gravar o documento Avaliação separado | Corrida com exclusão de Produto e política de exclusão de Produto/Avaliação ainda precisam ser decididas; não assumir cascata/transação multi-documento. |

Erros de dependência devem ser distintos de entidade inexistente. Indisponibilidade não deve virar resposta vazia ou dados de demonstração.

## 9. Estado atual versus implementação necessária

| Componente | Já existe | Ainda necessário |
|---|---|---|
| Riak | Docker Compose, configuração, adaptador HTTP, serviço, controller e menu do carrinho | Teste contra Riak ativo; validar expiração, conflitos, quóruns e recuperação em execução real |
| MongoDB | Driver síncrono, configuração, coleções, mapeamentos, repositórios e serviços CRUD | Testes de integração para Cliente e Avaliação; decidir índice único de email; integrar/reconstruir ABB e Hash a partir dos Produtos persistidos |
| Cassandra | Driver, configuração, keyspace/tabelas, repositório de eventos e métricas e reserva idempotente com LWT | Teste contra Cassandra ativo, LWT concorrente, falha entre gravações nas duas tabelas e reparo/reagregação |
| ED | ABB, Hash encadeada, `EstoqueManager` e testes unitários | Serviço de produto persistente, carga no startup, atualização de estoque via manager, reconciliação de índices após erro e integração Mongo |
| CLI/API | API de Produto, Cliente, Avaliação, Carrinho e eventos/métricas; menu e controller do carrinho reutilizam `CartService` | Definir autorização/autenticação da API e completar testes HTTP de contrato |
| Testes | Testes unitários ED e servidor HTTP falso do Riak | Testes Mongo/Cassandra reais ou containers de integração aprovados; testes reais de Riak; falhas e reprocessamentos parciais |

## 10. Pendências de validação e implementação

As decisões arquiteturais desta tarefa estão encerradas. Permanecem apenas decisões acadêmicas ainda sem aprovação e validações práticas/implementação:

1. Cliente: email é único? Quais dados adicionais são aceitos? Política e algoritmo para credenciais.
2. Endereço: campos obrigatórios e limite de endereço padrão por Cliente.
3. Produto: validações de preço/estoque, limites de consulta e política de remoção com avaliações. A categoria canônica já está definida como `String`/BSON string no campo `categoria`; normalização do texto não está definida.
4. Estoque: limiar e semântica de baixo estoque; atualização absoluta ou delta; regra para quantidade negativa; método concorrente de atualização Mongo e reconstrução de índices.
5. Avaliação: escala, arredondamento da média, edição/exclusão e retenção ao remover Produto.
6. Confirmar que a transcrição oficial exige somente os tipos de evento documentados; retenção mínima de 30 dias e agregação a cada cinco minutos são decisões técnicas já fixadas.
7. Validar em execução o teste de idempotência, conflito para mesma chave com conteúdo distinto, reprocessamento de métricas e serialização concorrente por produto/dia.
8. Validar versões efetivas das imagens, conectividade, persistência após reinício e serviços MongoDB/Cassandra locais; suas portas e parâmetros-alvo estão definidos na seção 1.
9. Validar o particionamento Cassandra por produto/dia UTC e limites de partição usando volume representativo.
10. Validar no Riak real expiração lógica, substituição, limpeza oportunista e recuperação após reinício/conflito. O bucket lógico é `carrinhos`; a implementação observada usa `amazoff_carrinhos`.
11. Implementar os adaptadores, persistência, reconstrução ABB/Hash e menu de terminal conforme os contratos deste documento. Não há classe de persistência implementada nesta revisão.
12. Conferir transcrições oficiais ainda não versionadas e decisões acadêmicas de domínio que seguem abertas; esta consolidação não cria requisito oficial.

## Referências do repositório

- [Visão geral de BD2](README.md)
- [Especificação integrada](../specification/README.md)
- [Arquitetura geral](../architecture/README.md)
- [Guia atual do carrinho Riak](riak-carrinho.md)
- [Implementação backend](../../amazoff-backend/src/main/java/com/amazoff/amazoff_backend)
