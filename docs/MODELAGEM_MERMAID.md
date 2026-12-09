# Modelagem do AmazOFF

Os diagramas abaixo apresentam as entregas separadas. O modelo detalhado, regras, operações e pendências estão em [`docs/specification/README.md`](specification/README.md). A distribuição MongoDB (Cliente, Produto e Avaliação), Riak KV (Carrinho) e Cassandra (Evento individual e Métrica diária) está definida; as configurações-alvo locais e validações práticas constam na arquitetura de persistência.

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
    CONTRATOS --> MDB[(MongoDB: Cliente, Produto e Avaliação)]
    CONTRATOS --> RIAK[(Riak KV: Carrinho)]
    CONTRATOS --> CASS[(Cassandra: Evento e Métrica)]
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
| Produto | `id: String`; `nome: String`; `descricao: String`; `preco: Decimal`; `categoria: String`; `marca: String`; `imagem: String`; `estoque: Integer`; `quantidadeVendida: Long`; `criadoEm: Instant` | `id` é o único código usado pela ABB e Hash; persiste como MongoDB `_id` String e UUID v7 textual canônico de ED-001, idêntico em todas as referências `produtoId`. `categoria` é String/BSON string. Quantidade vendida significa unidades em vendas confirmadas; sem checkout no escopo, carrinho não a incrementa e o valor não é inferido. |
| Avaliacao | `id: String`; `produtoId: String`; `nota: Decimal`; `comentario: String`; `criadaEm: Instant` | Pertence a um Produto por id. Média é calculada da soma das notas dividida pela contagem; sem avaliações, não há média. Escala, edição e exclusão aguardam confirmação. |
| Carrinho | `id: String`; `clienteId: String`; `criadoEm: Instant`; `atualizadoEm: Instant`; `expiraEm: Instant`; `itens: ItemCarrinho[]`; `status: ATIVO/EXPIRADO` | Bucket lógico Riak `carrinhos`, chave `clienteId`; um carrinho ativo por cliente. Validade lógica de 48h desde criação, sem renovação; expirado não reativa; novo substitui o anterior sem histórico. Limpeza física oportunista ao acessar expirado. |
| ItemCarrinho | `produtoId: String`; `quantidade: Integer`; `precoUnitario: Decimal`; `nomeProdutoCapturado: String?` | Estrutura interna de Carrinho. Quantidade positiva. Preço capturado ao adicionar, sem atualização automática; subtotal derivado. |
| EventoMetricaProduto | `id: String`; `produtoId: String`; `tipo: VISUALIZACAO/ADICAO/REMOCAO`; `ocorridoEm: Instant`; `operacaoId: UUID`; `quantidadeUnidades: Integer?` | UUID estável gerado na origem e reutilizado em retries. A aplicação garante deduplicação; mesmo identificador com conteúdo diferente é conflito. Gravação confirmada antes de considerar ação registrada. |
| MetricaDiariaProduto | `produtoId: String`; `diaUtc: LocalDate`; `visualizacoes: Long`; `adicoesCarrinho: Long`; `remocoesCarrinho: Long`; `agregadaEm: Instant` | Projeção por produto e dia UTC. Contadores somam ações deduplicadas, não visitantes únicos nem unidades vendidas. Pode ser reconstruída dos eventos retidos. |

O dia UTC corresponde ao intervalo fechado no início e aberto no fim: das 00:00 UTC inclusivas até as 00:00 UTC do dia seguinte, exclusivas. Eventos atrasados são atribuídos à data UTC de `ocorridoEm`. Agregação ocorre a cada cinco minutos, serializada por produto/dia; reprocessar substitui os totais recalculados, sem soma duplicada. Atrasos são permitidos e a projeção converge. Eventos individuais são retidos por pelo menos 30 dias. Cassandra não oferece transação geral entre eventos e métricas.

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
| Adicionar ItemCarrinho | Produto/preço e Carrinho ativo | Item, Carrinho e evento ADICAO | Validar quantidade e produto; capturar preço; UUID estável e deduplicação da operação; estoque não reservado. |
| Remover ItemCarrinho | Carrinho e item | Carrinho e evento REMOCAO | Contar uma ação bem-sucedida com UUID estável e deduplicação; não alterar estoque. |
| Alterar quantidade | Carrinho e item | Item e Carrinho | Quantidade positiva; alteração não é evento ADICAO/REMOCAO. |
| Expirar Carrinho | Carrinhos com `expiraEm <= agora` | Estado expirado ou remoção física | Não conta remoção métrica; carrinho expirado não pode ser reaberto como ativo. |
| Registrar visualização | Produto | Evento VISUALIZACAO | Uma ação por abertura explícita de detalhe, não por resultado de busca. |
| Agregar métricas | Eventos por Produto, janela e operação | MetricaDiariaProduto por produto e `diaUtc` | Recalcular/substituir totais a cada cinco minutos; serializar por produto/dia; evento deduplicado por estratégia da aplicação. |

Para consistência, durabilidade esperada, referências e falhas por operação, consulte a matriz completa na seção 6.3 da [especificação](specification/README.md). As configurações físicas e operacionais dos bancos permanecem pendentes.

## Distribuição de persistência definida

```mermaid
flowchart TB
  MENU[Menu de terminal] --> CASOS[Operações BD conceituais]
  CASOS --> CLIENTE[Agregado Cliente]
  CASOS --> PRODUTO[Agregado Produto]
  CASOS --> AVALIACAO[Agregado Avaliação]
  CASOS --> CARRINHO[Agregado Carrinho]
  CASOS --> EVENTOS[Agregado Evento geral]
  CASOS --> METRICAS[Agregado Métrica diária]
  CLIENTE --> MDB[(MongoDB)]
  PRODUTO --> MDB
  AVALIACAO --> MDB
  CARRINHO --> RIAK[(Riak KV)]
  EVENTOS --> CASS[(Cassandra)]
  METRICAS --> CASS
```

Os três bancos e suas responsabilidades estão definidos. Configurações-alvo, estado do Compose e pendências de validação prática estão em [arquitetura de persistência](database/ARQUITETURA_PERSISTENCIA.md). A arquitetura não significa que as integrações estejam implementadas. Não há API REST obrigatória na especificação acadêmica transcrita; o menu de terminal reutiliza os serviços de aplicação, sem duplicar regras.
