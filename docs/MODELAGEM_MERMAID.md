# Modelagem do AmazOFF

Os diagramas abaixo apresentam as entregas separadas. O modelo detalhado, regras, operações e decisões pendentes estão em [`docs/specification/README.md`](specification/README.md). A distribuição de bancos é apenas uma proposta, ainda sem aprovação.

## Entregas separadas

```mermaid
flowchart LR
  subgraph TW[Tecnologias Web]
    U[Interface] --> JS[Serviços JavaScript]
    JS --> MEM[(Vetores e objetos em memória)]
    JS --> U
  end
  subgraph ED[Estrutura de Dados]
    IM[Gerenciador de Estoque] --> ABB[Árvore de Busca Binária própria]
    IM --> HASH[Tabela Hash própria]
  end
  subgraph BD[Banco de Dados II]
    CLI[Terminal e menus] --> CASOS[Operações conceituais]
    CASOS --> CONTRATOS[Contratos de leitura e escrita]
    CONTRATOS -. bancos ainda não aprovados .-> MDB[(MongoDB proposto)]
    CONTRATOS -. bancos ainda não aprovados .-> RIAK[(Riak proposto)]
    CONTRATOS -. bancos ainda não aprovados .-> CASS[(Cassandra proposto)]
  end
```

As operações e contratos BD são descritos para orientar trabalho futuro; este diagrama não afirma que essas camadas ou integrações estejam implementadas.

## Modelo conceitual da Aplicação Azul

```mermaid
erDiagram
  CLIENTE ||--o{ ENDERECO : contem
  CLIENTE ||--o{ CARRINHO : possui
  CARRINHO ||--o{ ITEM_CARRINHO : contem
  PRODUTO ||--o{ AVALIACAO : recebe
  PRODUTO ||--o{ ITEM_CARRINHO : referenciado_por
  PRODUTO ||--o{ EVENTO_METRICA_PRODUTO : origina
  PRODUTO ||--o{ METRICA_DIARIA_PRODUTO : agregado_em
```

`Endereco` pertence ao agregado `Cliente`; `ItemCarrinho` pertence ao agregado `Carrinho`. Carrinho guarda `clienteId`; ItemCarrinho, Avaliacao, EventoMetricaProduto e MetricaDiariaProduto guardam `produtoId`. São referências por identificador, não cópias do objeto completo. A cardinalidade zero para muitos permite que um Cliente ainda não tenha endereços ou carrinhos e que Produto ainda não tenha avaliações, itens referenciadores ou métricas.

## Atributos e responsabilidades

| Modelo | Atributos lógicos | Responsabilidade e relações |
|---|---|---|
| Cliente | `id: String`; `email: String`; `senhaHash: String`; `dadosAcesso: Map<String,String>`; `criadoEm: Instant`; `atualizadoEm: Instant`; `enderecos: Endereco[]` | Raiz do agregado que controla seus endereços. Email único é recomendação a confirmar. `dadosAcesso` não duplica email, senha/hash ou endereço. |
| Endereco | `id: String`; `destinatario: String`; `rua: String`; `numero: String`; `complemento: String?`; `bairro: String`; `cidade: String`; `estado: String`; `codigoPostal: String`; `pais: String`; `instrucaoEntrega: String?`; `padrao: Boolean` | Estrutura interna de Cliente, zero ou muitos. Um endereço padrão no máximo é recomendação. Campos obrigatórios: destinatário, rua, número, bairro, cidade, estado, código postal e país. |
| Produto | `id: String`; `nome: String`; `descricao: String`; `preco: Decimal`; `categoriaId: String`; `marca: String`; `imagem: String`; `estoque: Integer`; `quantidadeVendida: Long`; `criadoEm: Instant` | Identificador único. Recomenda-se imutável. Quantidade vendida significa unidades em vendas confirmadas; sem checkout no escopo, carrinho não a incrementa e o valor não é inferido. |
| Avaliacao | `id: String`; `produtoId: String`; `nota: Decimal`; `comentario: String`; `criadaEm: Instant` | Pertence a um Produto por id. Média é calculada da soma das notas dividida pela contagem; sem avaliações, não há média. Escala, edição e exclusão aguardam confirmação. |
| Carrinho | `id: String`; `clienteId: String`; `criadoEm: Instant`; `atualizadoEm: Instant`; `expiraEm: Instant`; `itens: ItemCarrinho[]`; `status: ATIVO/EXPIRADO` | Agregado efêmero. TTL de 48h desde criação. Recomenda-se renovar após cada alteração bem-sucedida; consultas não renovam. A aprovação desta recomendação continua pendente. |
| ItemCarrinho | `produtoId: String`; `quantidade: Integer`; `precoUnitario: Decimal`; `nomeProdutoCapturado: String?` | Estrutura interna de Carrinho. Quantidade positiva. Preço capturado ao adicionar, sem atualização automática; subtotal derivado. |
| EventoMetricaProduto | `id: String`; `produtoId: String`; `tipo: VISUALIZACAO/ADICAO/REMOCAO`; `ocorridoEm: Instant`; `operacaoId: String`; `quantidadeUnidades: Integer?` | Evento individual imutável de uma ação; `operacaoId` permite deduplicação. Conta ações, não pessoas ou unidades. |
| MetricaDiariaProduto | `produtoId: String`; `diaUtc: LocalDate`; `visualizacoes: Long`; `adicoesCarrinho: Long`; `remocoesCarrinho: Long`; `agregadaEm: Instant` | Projeção por produto e dia UTC. Contadores somam ações deduplicadas, não visitantes únicos nem unidades vendidas. Pode ser reconstruída dos eventos retidos. |

O dia UTC corresponde ao intervalo fechado no início e aberto no fim: das 00:00 UTC inclusivas até as 00:00 UTC do dia seguinte, exclusivas. Eventos atrasados são atribuídos à data UTC de `ocorridoEm`. Reprocessar uma janela deve substituir ou recalcular a projeção sem duplicar operações. Retenção recomendada para eventos individuais: pelo menos 30 dias, ainda sujeita à aprovação da equipe.

## Modelos internos da Estrutura de Dados

```mermaid
classDiagram
  class Produto {
    String id
    String nome
    String descricao
    Decimal preco
    String categoria
    String marca
    String imagem
    Integer estoque
    Instant criadoEm
  }
  class Avaliacao {
    String id
    String produtoId
    Decimal nota
    String comentario
    Instant criadaEm
  }
  class NoArvore {
    Produto produto
    NoArvore esquerdo
    NoArvore direito
  }
  class TabelaHashProduto {
    Balde[] baldes
    inserir(Produto)
    buscar(id)
    remover(id)
  }
  class GerenciadorEstoque {
    cadastrar(Produto)
    buscar(id)
    atualizarEstoque(id, quantidade)
    excluir(id)
    listarPorCodigo()
    listarEstoqueBaixo()
  }
  class ArvoreBuscaBinaria {
    inserir(Produto)
    buscar(id)
    remover(id)
    percorrerEmOrdem()
  }
  GerenciadorEstoque --> ArvoreBuscaBinaria
  GerenciadorEstoque --> TabelaHashProduto
  NoArvore --> Produto
  Produto --> Avaliacao
```

Este diagrama preserva o escopo conceitual de ED; não altera a implementação dessa disciplina. O identificador do Produto é o mesmo código usado pela árvore e pela tabela hash.

## Operações de leitura e escrita BD

| Operação | Leitura | Escrita | Regra essencial |
|---|---|---|---|
| Cadastrar/atualizar Cliente | Cliente por id/email | Agregado Cliente e Enderecos internos | Gravar como unidade; evitar duplicidade de email se aprovada; não expor senha. |
| Cadastrar/consultar/atualizar Produto | Produto por id, categoria ou disponibilidade | Agregado Produto | ID imutável recomendado; atualizações concorrentes não podem sobrescrever sem detecção. |
| Abrir/consultar Carrinho | Carrinho ativo por cliente e produtos atuais | Criação de Carrinho vazio quando necessário | TTL 48h; distinguir ausência de falha do banco. |
| Adicionar ItemCarrinho | Produto/preço e Carrinho ativo | Item, Carrinho e evento ADICAO | Validar quantidade e produto; capturar preço; operação idempotente; estoque não reservado. |
| Remover ItemCarrinho | Carrinho e item | Carrinho e evento REMOCAO | Contar uma ação bem-sucedida; não alterar estoque. |
| Alterar quantidade | Carrinho e item | Item e Carrinho | Quantidade positiva; alteração não é evento ADICAO/REMOCAO. |
| Expirar Carrinho | Carrinhos com `expiraEm <= agora` | Estado expirado ou remoção física | Não conta remoção métrica; carrinho expirado não pode ser reaberto como ativo. |
| Registrar visualização | Produto | Evento VISUALIZACAO | Uma ação por abertura explícita de detalhe, não por resultado de busca. |
| Agregar métricas | Eventos por Produto, janela e operação | MetricaDiariaProduto por produto e `diaUtc` | Deduplicar por `operacaoId`; atrasos e reprocessamento não podem duplicar contadores. |

Para consistência, durabilidade esperada, referências e falhas por operação, consulte a matriz completa na seção 6.3 da [especificação](specification/README.md). A escolha de bancos permanece pendente.

## Proposta de distribuição, não aprovada

```mermaid
flowchart TB
  MENU[Menu de terminal] --> CASOS[Operações BD conceituais]
  CASOS --> CLIENTE[Agregado Cliente]
  CASOS --> PRODUTO[Agregado Produto]
  CASOS --> CARRINHO[Agregado Carrinho]
  CASOS --> METRICAS[Eventos e métricas]
  CLIENTE -. sugestão .-> MDB[(MongoDB)]
  PRODUTO -. sugestão .-> MDB
  CARRINHO -. sugestão .-> RIAK[(Riak)]
  METRICAS -. sugestão .-> CASS[(Cassandra)]
```

MongoDB, Riak e Cassandra são sugestões; a equipe precisa aprovar pelo menos dois bancos permitidos e atualizar os desenhos de configuração em tarefa própria. Não há API REST obrigatória na especificação transcrita. Os nomes e modelos documentados não afirmam que os componentes estejam implementados no backend.
