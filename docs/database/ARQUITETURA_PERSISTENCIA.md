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

Os detalhes de índice, concorrência, particionamento, retenção e implantação que não foram decididos pela equipe estão identificados como propostas técnicas ou pendências. Não alterar essas regras por causa deste documento.

## 2. Estado atual verificado

| Área | Estado observado no código |
|---|---|
| Plataforma | `amazoff-backend` usa toolchain Java 21, Gradle, Spring Boot 4.2.0 e starters WebMVC, Validation, Actuator e MongoDB. |
| MongoDB | Há dependência Gradle, mas não foram encontrados URI/configuração de banco, `@Document`, `MongoRepository`, `MongoTemplate`, índices ou operações Mongo. |
| Riak | `RiakCartRepository` implementa HTTP GET/PUT para `amazoff_carrinhos`; `CartService` aplica expiração lógica de 48h e versão local. |
| Cassandra | Não há dependência, conexão, keyspace, tabela CQL ou repositório Cassandra. |
| Modelos | Existem `Cliente`, `Endereco`, `Produto`, `Review`, `Carrinho`, `ItemCarrinho`, `EventoMetricaProduto` e `MetricaDiariaProduto`. Modelos não comprovam persistência. |
| Estruturas de estoque | `BuscaBinaria` e `ProdutoHashTable` são manuais; `EstoqueManager` sincroniza referências em memória, mas inicia vazio e não carrega/grava Produto no MongoDB. Não há método de atualização de estoque no manager. |
| Entradas | `CartMenu` é o único menu de terminal encontrado; `CartController` expõe somente carrinho. Ambos reutilizam `CartService`. |

Logo, o desenho abaixo é alvo de implementação. Hoje, a única integração real com banco no backend é o adaptador HTTP do Riak; os testes de carrinho existentes usam servidor HTTP simulado.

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
- `createdAt`/`updatedAt` e `version` podem ser usados para auditoria/conflito se aprovados; não existem ainda nos contratos de repositório.

Os exemplos são a forma lógica do documento, não classes já mapeadas. Os nomes de campos refletem o contrato do domínio; a compatibilidade com os POJOs atuais ainda requer alinhamento.

### 4.2 `clientes`

Documento lógico:

```json
{
  "_id": "uuid-v7",
  "email": "cliente@example.invalid",
  "senhaHash": "hash-da-credencial",
  "dadosAcesso": {},
  "criadoEm": "Instant",
  "atualizadoEm": "Instant",
  "enderecos": [
    {
      "id": "uuid-v7",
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
  "_id": "uuid-v7",
  "nome": "Produto",
  "descricao": "Descrição",
  "preco": "Decimal128",
  "categoria": "categoria",
  "marca": "marca",
  "imagem": "referência",
  "estoque": 0,
  "quantidadeVendida": 0,
  "criadoEm": "Instant"
}
```

Preço deve ser armazenado como decimal exato (`Decimal128` no MongoDB), não ponto flutuante binário. `_id` é imutável depois da criação. A classe atual chama o campo `categoria`; a especificação conceitual anterior também usa `categoriaId`. A forma final do identificador de categoria depende de confirmar se categoria é texto livre ou referência controlada.

Índices:

- `_id`: índice único implícito.
- `{ categoria: 1, estoque: 1, _id: 1 }`: proposta para filtrar categoria e disponibilidade e produzir ordem estável por ID.
- Índice adicional para nome ou marca só se uma consulta aprovada exigir busca por esses campos.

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
  "_id": "uuid-v7",
  "produtoId": "uuid-v7",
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

MongoDB é a fonte durável de Produtos. O serviço de Produto valida e persiste antes de publicar a alteração nas estruturas em memória. A escrita no banco e a atualização das duas estruturas não são uma transação atômica distribuída.

Contrato inicial:

1. Criar/atualizar/remover no repositório MongoDB.
2. Após confirmação do banco, aplicar a mesma mudança pelo único `EstoqueManager` e suas estruturas manuais.
3. Se a atualização em memória falhar após commit MongoDB, não retornar sucesso como se os índices estivessem atualizados: reconstruir os índices a partir do MongoDB ou deixar o serviço indisponível para operações de estoque até a reconstrução.
4. No startup, carregar Produtos persistidos e reconstruir ABB/Hash antes de aceitar operações que dependam dos índices. Falha de leitura ou construção deve impedir declarar o índice pronto.
5. Não criar cópias alternativas `TreeMap`/`HashMap`. As estruturas existentes são os índices em memória; MongoDB permanece a fonte durável.

Controle de escrita concorrente e recuperação após falha do processo ainda requerem decisão de implementação (por exemplo, versão otimista ou serialização por ID). Não presumir que o lock local atual do carrinho resolve concorrência de Produtos.

## 5. Riak: Carrinho

### 5.1 Organização e chave

- Bucket: `amazoff_carrinhos`.
- Uma chave por cliente: `clienteId`.
- O valor é o agregado Carrinho com ID próprio, cliente, versão, datas, status e lista de itens.
- Cada item guarda `produtoId`, quantidade, preço unitário capturado, nome capturado e seleção; não armazena Produto inteiro.
- O desenho atual permite um carrinho corrente por chave de cliente. Histórico de vários carrinhos não é indexado no Riak.

### 5.2 Duração

A duração lógica é 48 horas a partir da criação, como implementado hoje; leitura e edição não renovam `expiraEm`. Após o prazo, o serviço não devolve o carrinho como ativo. O Bitcask está configurado com expiração física `2d` contada da escrita, o que é limpeza de armazenamento, não a fonte da validade funcional. A expiração lógica do domínio deve prevalecer.

### 5.3 Leitura, escrita e concorrência

- Leitura por chave com quórum `r`, devolvendo ausência distinta de erro.
- Escrita completa do agregado com `w` e `dw`; valores atuais vêm das propriedades `amazoff.riak.r/w` e do Compose local.
- Repassar o `X-Riak-Vclock` obtido na leitura para a escrita subsequente.
- A versão local e a comparação de ID/versão evitam atualizações obsoletas observadas por uma instância.
- Conflito: não mesclar automaticamente itens concorrentes. Reler e reaplicar a intenção ou devolver conflito explícito (HTTP 409) para o cliente resolver.
- O lock em memória não coordena múltiplas instâncias. Vclock, política do bucket e estratégia de resolução precisam ser testados em Riak real antes de alegar proteção distribuída.

### 5.4 Indisponibilidade

- Falha de rede, timeout ou resposta inesperada não equivale a carrinho vazio; propagar falha de dependência (o adaptador atual usa HTTP 503).
- Não confirmar alteração antes de confirmação da escrita no Riak.
- Uma leitura 404 é ausência; uma escrita/read falha deve permanecer erro observável.
- O carrinho não tem fallback durável em MongoDB ou navegador como fonte de verdade. A UI pode informar indisponibilidade, mas não deve sobrescrever silenciosamente o estado do Riak.

## 6. Cassandra: eventos e métricas em agregados separados

Os exemplos abaixo especificam consultas suportadas pelo desenho; nomes de keyspace/partições físicas e fator de replicação permanecem dependentes da configuração de implantação. Tipos/nomes das colunas devem ser mantidos consistentes com os modelos de domínio.

### 6.1 Eventos gerais

Cada linha representa uma ação individual, não um contador agregado:

```text
evento_id          text       (UUID v7 do evento)
operacao_id        text       (chave estável de idempotência da ação)
produto_id         text
tipo               text       (VISUALIZACAO | ADICAO | REMOCAO)
ocorrido_em        timestamp
dia_utc            date       (derivado de ocorrido_em em UTC)
quantidade_unidades bigint    (quando aplicável; não é contador de ações)
```

Tabela lógica:

```sql
CREATE TABLE eventos_produto (
    produto_id text,
    dia_utc date,
    ocorrido_em timestamp,
    operacao_id text,
    evento_id text,
    tipo text,
    quantidade_unidades bigint,
    PRIMARY KEY ((produto_id, dia_utc), ocorrido_em, operacao_id)
) WITH CLUSTERING ORDER BY (ocorrido_em DESC, operacao_id ASC);
```

Chave de partição: `(produto_id, dia_utc)`. Clustering: `ocorrido_em`, depois `operacao_id` como desempate determinístico. Isso suporta leitura dos eventos de um produto em um dia e intervalo temporal dentro da partição. Um período de vários dias é consultado por partição diária; não se faz scan global.

`operacao_id` deve ser gerado uma vez por ação lógica e preservado em qualquer retry, junto com o mesmo `ocorrido_em`, `produto_id` e tipo. Repetir a mesma chave primária é upsert da mesma linha, não incremento. O evento não deve gerar novo ID/chave ao repetir uma tentativa. Cassandra não impõe unicidade global de `operacao_id`; deduplicação adicional além dessa chave e estabilidade dos dados requer confirmação se o domínio precisar localizar operação sem conhecer produto/data.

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

A chave lógica do agregado continua sendo `(produto_id, dia_utc)`; `mes_utc` é apenas bucket técnico de partição para limitar o intervalo da partição. Consulta de um dia usa produto, mês UTC e dia; intervalo de datas percorre os buckets mensais necessários.

Atualização e idempotência:

1. Ler/reler os eventos deduplicados do produto/dia na tabela de eventos.
2. Calcular contagens absolutas: uma visualização por evento `VISUALIZACAO`, uma adição por evento `ADICAO`, uma remoção por evento `REMOCAO`. `quantidade_unidades` não multiplica esses totais.
3. Gravar/substituir os três totais e `agregado_em` na tabela de métricas separada. Não usar incrementos de contador em retry.
4. Serializar atualizações por produto/dia ou usar controle condicional aprovado, para impedir que um cálculo antigo sobrescreva uma projeção mais nova.
5. Reexecutar o cálculo deve produzir os mesmos valores para o mesmo conjunto de eventos. Eventos atrasados são atribuídos ao dia UTC de `ocorrido_em` e exigem recalcular essa partição.

### 6.3 Limites e consultas

- Evento: buscar eventos de um produto/dia (ou intervalo dentro do dia); ler vários dias consultando as partições correspondentes.
- Métrica: buscar produto/dia ou intervalo de dias do produto por mês UTC.
- Não consultar Cassandra por categoria de Produto; essa consulta pertence ao MongoDB.
- Os agregados são gravados por contratos/repositorios separados. Escrever um evento não implica que a projeção diária já tenha sido atualizada.
- Tamanho máximo da partição, volume por produto/dia, retenção de eventos, replicação e consistência de leitura/escrita precisam ser definidos após estimar volume e ambiente. Não há Cassandra configurado hoje.

## 7. Contratos entre serviços e repositórios

Contratos conceituais; não significam classes existentes:

| Serviço de aplicação | Portas de repositório e responsabilidade |
|---|---|
| `ClienteService` | `ClienteRepository`: salvar, buscar por ID/email, atualizar agregado. Endereços mudam através do Cliente. |
| `ProdutoService` | `ProdutoRepository`: salvar, buscar por ID, consultar categoria/disponibilidade, atualizar e remover. Persiste MongoDB e mantém os índices manuais via `EstoqueManager`. |
| `AvaliacaoService` | `AvaliacaoRepository` e `ProdutoRepository`: verificar Produto, salvar/listar avaliações separadamente e calcular média em consulta. |
| `CarrinhoService` | `CarrinhoRepository` Riak: ler/escrever o agregado usando chave do cliente, expiração e vclock. O serviço atual já é compartilhado por API e menu de carrinho. |
| `EventoService` | `EventoRepository` Cassandra: gravar/consultar evento individual idempotente por operação. |
| `AgregacaoMetricaService` | `EventoRepository` para leitura e `MetricaDiariaRepository` Cassandra para substituição idempotente da projeção. |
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
| Ação no carrinho + evento | Primeiro confirmar a mutação do Carrinho no Riak; depois gravar o Evento com `operacaoId` estável | Se evento falhar, indicar que o carrinho foi salvo e a métrica está pendente; retry/reconciliação deve usar a mesma operação e não repetir a ação de negócio. O mecanismo de fila/retry ainda não está definido. |
| Evento + métrica diária | Persistir Evento na tabela própria; atualizar a projeção em operação separada | Se a projeção falhar, manter o Evento e recalcular a partição diária. Se evento falhar, não publicar contagem sem fonte. |
| Cliente/Produto + Avaliação | Validar referência e gravar o documento Avaliação separado | Corrida com exclusão de Produto e política de exclusão de Produto/Avaliação ainda precisam ser decididas; não assumir cascata/transação multi-documento. |

Erros de dependência devem ser distintos de entidade inexistente. Indisponibilidade não deve virar resposta vazia ou dados de demonstração.

## 9. Estado atual versus implementação necessária

| Componente | Já existe | Ainda necessário |
|---|---|---|
| Riak | Docker Compose, configuração, repository HTTP, serviço, controller e menu do carrinho | Teste de integração com Riak real; validar comportamento de conflitos/quoruns em cluster; decidir/confirmar política distribuída |
| MongoDB | Starter Gradle e modelos principais | Propriedades/conexão, coleções, mapeamento, repositórios, índices, CRUD, testes com banco e inicialização de índices ED |
| Cassandra | Modelos de evento/métrica | Dependência/configuração, tabelas, repositórios independentes, consultas, agregador idempotente, tratamento de falhas e testes |
| ED | ABB, Hash encadeada, `EstoqueManager` e testes unitários | Serviço de produto persistente, carga no startup, atualização de estoque via manager, reconciliação de índices após erro e integração Mongo |
| CLI/API | `CartMenu` e `CartController` reutilizam `CartService` | Menus e rotas dos serviços permanentes; manter todos os adaptadores chamando a mesma camada |
| Testes | Testes unitários ED e servidor HTTP falso do Riak | Testes Mongo/Cassandra reais ou containers de integração aprovados; testes reais de Riak; falhas e reprocessamentos parciais |

## 10. Pendências que exigem decisão

As decisões fixas da seção 1 não estão pendentes. Permanecem abertas somente detalhes não cobertos por essas decisões ou por evidência suficiente:

1. Cliente: email é único? Quais dados adicionais são aceitos? Política e algoritmo para credenciais.
2. Endereço: campos obrigatórios e limite de endereço padrão por Cliente.
3. Produto: categoria é texto ou ID de catálogo? Validações de preço/estoque, limites de consulta e política de remoção com avaliações.
4. Estoque: limiar e semântica de baixo estoque; atualização absoluta ou delta; regra para quantidade negativa; método concorrente de atualização Mongo e reconstrução de índices.
5. Avaliação: escala, arredondamento da média, edição/exclusão e retenção ao remover Produto.
6. Eventos: lista oficial de tipos e relação com ações reais do sistema; estabilidade/escopo global de `operacaoId`; eventos atrasados e prazo de retenção.
7. Métricas: atraso máximo e periodicidade de agregação; política de serialização/CAS por produto/dia; volume esperado por partição.
8. MongoDB: versão, host/porta, base, segurança, shard key (se aplicável), read/write concern, paginação e política de consistência concorrente. Índices deste documento são proposta inicial derivada das consultas descritas.
9. Cassandra: versão, keyspace, RF, consistência, limite de partição e retenção; confirmar que as consultas acadêmicas são cobertas pelo desenho.
10. Riak: valores de quórum fora do Compose local, política de conflitos em múltiplas instâncias e comportamento após timeout de escrita de resultado incerto.
11. Recuperação: mecanismo operacional para retry/reconciliação de evento métrico após sucesso parcial do carrinho. Nenhum mecanismo de fila ou outro banco está sendo pressuposto.
12. Critério acadêmico: validar a especificação e a configuração final com os requisitos oficiais da disciplina; esta consolidação técnica não substitui aprovação docente.

## Referências do repositório

- [Visão geral de BD2](README.md)
- [Especificação integrada](../specification/README.md)
- [Arquitetura geral](../architecture/README.md)
- [Guia atual do carrinho Riak](riak-carrinho.md)
- [Implementação backend](../../amazoff-backend/src/main/java/com/amazoff/amazoff_backend)
