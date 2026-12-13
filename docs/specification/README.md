# Especificação integrada do AmazOFF

## 1. Finalidade e proveniência

Este documento consolida a especificação funcional e técnica das três disciplinas, preservando suas entregas separadas. A fonte oficial disponível para esta consolidação é o conteúdo transcrito pela equipe na solicitação de auditoria: requisitos de Tecnologias Web, Projeto 3 de Estrutura de Dados e Algoritmos e Aplicação Azul de Banco de Dados II. Os arquivos citados como anexos (`06_amazoff(2).pdf` e `[2026.2] PROJETO - Persistência poliglota orientada a agregados com NoSQL(1).docx`) não estão no repositório; conferir as transcrições contra os originais é uma pendência documental.

Convenções: **OFICIAL** identifica requisito transcrito da disciplina; **DECISÃO DE PROJETO** identifica regra necessária para tornar o requisito implementável, sujeita à aprovação quando indicada; **RECOMENDAÇÃO** não altera o escopo oficial.

## 2. Limites entre disciplinas

| Disciplina | Entrega e armazenamento | Responsabilidade própria |
|---|---|---|
| Tecnologias Web (TW) | Aplicação web em JavaScript; registros em arrays e objetos em memória; atualização dinâmica da interface. Sem backend, banco ou autenticação nesta entrega. | CRUD, catálogo, detalhes, pesquisa, filtros, avaliações, comentários e média conforme esta etapa. |
| Estrutura de Dados e Algoritmos (ED) | Sistema de estoque com ABB e tabela hash implementadas pelo grupo. A linguagem e a integração com outras entregas não estão especificadas na transcrição. | Cadastro, busca por código, atualização de estoque, remoção, ordenação crescente e alerta de estoque baixo. |
| Banco de Dados II (BD) | Aplicação Java com Gradle, interface de terminal, DAO/Repository e ao menos dois bancos permitidos simultaneamente em localhost:porta. | E-commerce Azul orientado a agregados: clientes, catálogo, carrinhos efêmeros e métricas agregadas. |

Compartilhar conceitos e nomes de domínio não faz uma entrega satisfazer automaticamente outra. A aplicação BD não é backend exigido para TW. ABB/hash não substituem persistência BD; banco algum substitui as estruturas obrigatórias ED. O projeto Java em `amazoff-backend/` permanece na localização existente e agora usa Gradle; a configuração Spring Boot foi preservada, mas não prova sozinha atendimento a menus de terminal e persistência poliglota.

## 3. Requisitos por disciplina

### 3.1 Tecnologias Web — requisitos oficiais

| ID | Requisito | Critério de aceitação verificável |
|---|---|---|
| TW-01 | Cadastrar produto | Submeter os campos do produto e vê-lo no estado em memória e catálogo, sem recarregar a página. |
| TW-02 | Editar produto | Alterar produto existente e ver os dados atualizados no catálogo/detalhe; inexistente não é apresentado como sucesso. |
| TW-03 | Excluir produto | Remover produto existente do estado e da interface; inexistente não é apresentado como sucesso. |
| TW-04 | Exibir catálogo | Mostrar produtos do estado corrente em cartões/lista. |
| TW-05 | Exibir dados do catálogo | Cada cartão mostra nome, preço, imagem, categoria e marca; ausência de imagem tem estado visual definido na implementação. |
| TW-06 | Acessar/exibir detalhe completo | Selecionar produto abre detalhe com todos os atributos definidos no modelo TW. |
| TW-07 | Pesquisar por nome | Consulta por nome reduz os resultados conforme a regra de comparação documentada na seção 4. |
| TW-08 | Filtrar por categoria | Seleção de categoria mostra somente produtos daquela categoria; filtro pode ser removido. |
| TW-09 | Registrar nota e comentário | Criar avaliação vinculada ao produto e refletir a nova avaliação no estado em memória. |
| TW-10 | Visualizar avaliações | Detalhe lista as avaliações daquele produto, incluindo nota, comentário e data. |
| TW-11 | Exibir média | Média corresponde às notas existentes; sem avaliações apresenta estado “sem avaliações”, não uma média fictícia. |
| TW-12 | Tela de catálogo | Existe tela/visão de catálogo utilizável. |
| TW-13 | Tela de cadastro | Existe formulário para TW-01. |
| TW-14 | Tela de edição | Existe formulário preenchido para TW-02. |
| TW-15 | Tela de detalhes | Existe tela/visão para TW-06 e TW-10. |
| TW-16 | Tela de avaliação | Existe fluxo/tela para TW-09. |
| TW-17 | Atualização dinâmica e armazenamento em memória | Operações alteram arrays/objetos JavaScript e atualizam interface dinamicamente; recarga/persistência não é exigida. |

Os critérios acima operacionalizam a transcrição da disciplina. Validações de domínio ainda não fornecidas (por exemplo escala da nota e campos obrigatórios) constam como pendências, não são requisitos oficiais presumidos.

### 3.2 Estrutura de Dados e Algoritmos — requisitos oficiais

| ID | Requisito | Critério de aceitação verificável |
|---|---|---|
| ED-01 | Cadastrar produto | Produto é inserido na ABB e hash por `Product.id`; id duplicado é recusado sem alterar estado. |
| ED-02 | Consultar por código (`Product.id`) | Hash devolve o produto associado ao id; inexistente retorna resultado ausente explícito. |
| ED-03 | Atualizar quantidade em estoque | Produto existente tem quantidade atualizada; quantidade inválida e id ausente não alteram as estruturas. |
| ED-04 | Remover produto | Produto existente é removido da ABB e hash; inexistente retorna resultado ausente explícito. |
| ED-05 | Listar em ordem crescente de `id` (código) | Percurso in-order devolve todos os produtos exatamente uma vez em ordem crescente. |
| ED-06 | Identificar estoque baixo | Comparar quantidade com limite configurado; limite é parâmetro até aprovação de valor oficial. |
| ED-07 | ABB | Implementação própria: inserção, busca, remoção (folha, um filho, dois filhos) e percurso in-order. |
| ED-08 | Tabela hash | Implementação própria com hash determinística e colisões por encadeamento separado. |
| ED-09 | Consistência ABB/hash | Ambas indexam o mesmo produto lógico; operações são atômicas do ponto de vista do módulo ou restauram estado em falha parcial. |

Não usar coleções ordenadas, arrays ou árvores de biblioteca como substitutas da ABB/hash. Coleções auxiliares internas são permitidas apenas se não eliminarem a implementação exigida.

### 3.3 Banco de Dados II — requisitos oficiais transcritos

| ID | Requisito | Critério de aceitação verificável |
|---|---|---|
| BD-01 | Aplicação Azul de e-commerce de grande porte | O domínio e menus simulam as operações descritas nesta seção. |
| BD-02 | Java e Gradle | Projeto da disciplina é uma aplicação Java construída com Gradle. |
| BD-03 | Persistência poliglota orientada a agregados | Integra simultaneamente pelo menos dois entre Riak, MongoDB e Cassandra, com justificativa por agregado. |
| BD-04 | Clientes | Cadastra cliente, atualiza dados de acesso, e-mail, senha e endereços de entrega. |
| BD-05 | Produtos e catálogo | Mantém descrição, avaliações/comentários, quantidade vendida, categorias e estoque; permite busca rápida por categoria e disponibilidade de estoque. |
| BD-06 | Carrinho associado ao cliente | Adiciona/remove produtos, atualiza quantidades e valores; acesso rápido; TTL de 48 horas; não exige durabilidade permanente. |
| BD-07 | Métricas de produto | Registra visualizações, adições e remoções ao carrinho para todos usuários. |
| BD-08 | Agregação de métricas | Agrega as métricas em janelas de 24 horas. A fronteira temporal e o atraso tolerado são decisões a registrar. |
| BD-09 | Arquitetura de dados | Documenta agregados/variantes, associações, eventos de leitura/escrita, opções de menu, banco e justificativa/configuração. |
| BD-10 | Semântica operacional dos bancos | Documenta disponibilidade, consistência, durabilidade, consistência eventual, quóruns, versões/conflitos Riak, chaves Cassandra, shard key/índices MongoDB e estratégia de agregação/materialized views. |
| BD-11 | Aplicação de terminal | Menus executam e demonstram os eventos de leitura e escrita dos agregados. |
| BD-12 | DAO ou Repository | Existem componentes de leitura/escrita para cada agregado e banco utilizado. |
| BD-13 | Bancos locais | Bancos exigidos ficam acessíveis em IP:PORTA padrão sobre localhost. |

## 4. Regras de negócio consolidadas

As regras abaixo distinguem requisito transcrito de recomendação/decisão de projeto. Critérios que dependem de uma pendência são marcados como provisórios e não devem ser tratados como regra oficial adicional.

| ID | Descrição | Disciplina / RF | Entidades | Condição de aplicação | Comportamento esperado | Critério de aceitação |
|---|---|---|---|---|---|---|
| RN-01 | Um produto possui exatamente um `id` único; o “código” de ED é esse mesmo `id`. | TW-01–03, TW-06; ED-01–05; BD-05 | Produto | Criar ou localizar produto em qualquer entrega. | Rejeitar duplicidade; referências externas usam valor de Produto.id; não criar segundo código. | Busca por id/código retorna o mesmo produto e duplicado não cria segundo registro. |
| RN-02 | Estoque não pode ser negativo. | ED-03, ED-06; BD-05 (consulta de disponibilidade) | Produto | Atualização/consulta de estoque. **Regra de projeto recomendada**, confirmar com ED. | Recusar quantidade negativa; não alterar estoque em atualização inválida. | Quantidade negativa não é persistida; saldo consultado corresponde ao valor mantido. |
| RN-03 | Recomenda-se manter `Produto.id` imutável após cadastro; registrar a recomendação como decisão técnica a confirmar. | TW-01–03, ED-01–05, BD-05 (decisão técnica) | Produto e referências | Edição de atributos do produto. | A recomendação é preservar o id para manter referências e índices. | Editar outros atributos preserva o id; a adoção da imutabilidade continua sujeita à confirmação da equipe. |
| RN-04 | Média é soma das notas dividida pela contagem; lista vazia não possui média. | TW-09–11; BD-05 | Avaliação, Produto | Exibir agregação de avaliações. | Calcular a partir das notas; representar ausência sem nota/média fabricada. | Média confere com conjunto de avaliações; vazio mostra “sem avaliações”. Escala e arredondamento aguardam confirmação. |
| RN-05 | Avaliação contém nota, comentário e data e pertence a um produto. | TW-09–10; BD-05 | Avaliação, Produto | Criar/listar avaliação. | Vincular pelo Produto.id e apresentar no detalhe daquele produto. | Avaliação de um produto não aparece associada a outro; validação da escala depende de decisão. |
| RN-06 | Carrinho pertence a cliente, tem TTL de 48 horas e não precisa de durabilidade permanente. | BD-06 | Cliente, Carrinho | Abrir, alterar ou expirar carrinho. | Duração lógica de 48 horas desde a criação; alterações não renovam o prazo no desenho atual. | Carrinho fica acessível durante o TTL especificado e não após expiração. |
| RN-07 | Item registra produto, quantidade e valor do produto no carrinho. | BD-06 | Carrinho, ItemCarrinho, Produto | Adição/remoção/alteração de quantidade. | Quantidade e preço unitário ficam no item; subtotal é derivado. O preço é uma captura no momento da adição, recomendação a confirmar. | Ler carrinho devolve os itens/quantidades/preços gravados; validações seguem decisões registradas. |
| RN-08 | Registrar visualizações, adições e remoções por produto; agregar a cada 24h entre todos os usuários. | BD-07–08 | EventoMetricaProduto, MetricaDiariaProduto, Produto, Carrinho | Ação correspondente ocorre ou janela de agregação é executada. | O requisito acadêmico da frequência diária permanece registrado; a decisão técnica do projeto agrega a cada cinco minutos. Contabilizar ações bem-sucedidas por tipo, com dia UTC e projeção convergente. | Três tipos são consultáveis; operação repetida não duplica eventos. |
| RN-09 | Segurança de dados de acesso. | BD-04 | Cliente | Cadastro/atualização e exibição de credenciais. | Recomendação técnica: nunca guardar/exibir senha em texto simples; algoritmo e requisitos de segurança não foram especificados na transcrição. | Nenhum menu revela senha; armazenamento seguro requer decisão técnica antes de implementar. |
| RN-10 | Disponibilidade de estoque é consulta do saldo; não há requisito transcrito de reserva ou checkout. | BD-05 | Produto | Consulta de disponibilidade. | Informar o saldo existente; não inferir reserva, decremento de compra ou fluxo de venda. | Resultado coincide com o atributo de estoque; operações de checkout não aparecem como obrigatórias. |

Busca TW por nome: recomendação inicial é comparação sem distinção de caixa e com trim; tratamento de acentos fica a decidir. No modelo canônico de Produto do backend e MongoDB, `categoria` é String/BSON string. Não usar `categoriaId` ou uma segunda representação de categoria nesse agregado; regras de normalização do texto continuam pendentes.

## 5. Modelo conceitual integrado

```mermaid
erDiagram
  CLIENTE ||--o{ ENDERECO : possui
  CLIENTE ||--o{ CARRINHO : cria
  CARRINHO ||--o{ ITEM_CARRINHO : contem
  PRODUTO ||--o{ AVALIACAO : recebe
  PRODUTO ||--o{ ITEM_CARRINHO : referenciado_por
  PRODUTO ||--o{ EVENTO_METRICA_PRODUTO : origina
  PRODUTO ||--o{ METRICA_DIARIA_PRODUTO : agregado_em
```

As cardinalidades representam zero ou muitos no lado dependente. Endereco pertence ao agregado Cliente; ItemCarrinho pertence ao agregado Carrinho. As referências de Carrinho para Cliente e de ItemCarrinho, Avaliacao, EventoMetricaProduto e MetricaDiariaProduto para Produto são identificadores, não objetos incorporados. A figura é conceitual: a forma física depende do banco aprovado.

## 6. Classes/entidades, atributos e responsabilidades

`Produto.id` é o identificador único usado em todas as disciplinas. Em ED, “código do produto” significa esse mesmo `id`, nunca um segundo atributo. O [contrato da chave](../structures/README.md#ed-001--contrato-da-chave-do-produto) define UUID v7 textual na forma canônica `8-4-4-4-12`, versão 7, variante RFC, espaços ASCII de extremidade removidos e letras minúsculas. BD deve persistir essa mesma string em MongoDB `_id` e em cada campo de referência `produtoId`; não converter para outro ID. P-02 trata apenas a migração de dados legados da Web. A recomendação de imutabilidade após a criação continua sujeita à confirmação registrada em RN-03. Os tipos abaixo são contratos lógicos e não obrigam compartilhar a mesma classe entre JavaScript e Java.

| Classe/entidade | Módulo | Atributos e tipos lógicos | Relações e invariantes |
|---|---|---|---|
| Produto | TW, ED, BD (representações próprias) | `id: String`; `nome: String`; `descricao: String`; `preco: Decimal`; `categoria: String`; `marca: String`; `imagem: String`; `estoque: Integer`; `quantidadeVendida: Long` (BD); `criadoEm: Instant` | `id` é o único código: UUID v7 textual na representação canônica ED-001, usado pela ABB, Hash, MongoDB e referências `produtoId`. Não introduzir segundo código. `categoria` é String, correspondente ao modelo Java e ao campo BSON `categoria`. `quantidadeVendida` conta unidades confirmadas como vendidas; sem operação de venda/checkout no escopo atual, seu valor não é inferido nem alterado por carrinho. Validações de preço/estoque seguem pendentes. |
| Avaliacao | TW, BD | `id: String`; `produtoId: String`; `nota: Decimal`; `comentario: String`; `criadaEm: Instant` | Pertence a exatamente um Produto. Ciclo de vida vinculado ao produto no domínio; atualização/exclusão e escala da nota dependem de decisão. Média é soma das notas dividida pela quantidade, calculada a partir das avaliações; sem avaliações, não há média. |
| Cliente | BD | `id: String`; `email: String`; `senhaHash: String`; `dadosAcesso: Map<String,String>` (somente atributos adicionais aprovados); `criadoEm: Instant`; `atualizadoEm: Instant`; `enderecos: Endereco[]` | Raiz do agregado que contém 0..N endereços; email é recomendado único, sujeito a aprovação. Senha nunca é armazenada em texto puro. `dadosAcesso` não repete email, senha/hash nem endereço. |
| Endereco | BD, interno a Cliente | `id: String`; `destinatario: String`; `rua: String`; `numero: String`; `complemento: String?`; `bairro: String`; `cidade: String`; `estado: String`; `codigoPostal: String`; `pais: String`; `instrucaoEntrega: String?`; `padrao: Boolean` | Cada endereço pertence a um Cliente; um Cliente pode ter zero ou muitos. Recomendação: no máximo um endereço padrão por cliente. Endereço é criado, atualizado e removido através do agregado Cliente. Recomenda-se exigir destinatário, rua, número, bairro, cidade, estado, código postal e país; complemento e instrução são opcionais. A obrigatoriedade aguarda confirmação (P-06). |
| Carrinho | BD, agregado | `id: String`; `clienteId: String`; `criadoEm: Instant`; `atualizadoEm: Instant`; `expiraEm: Instant`; `itens: ItemCarrinho[]`; `status: ATIVO/EXPIRADO` | Bucket lógico Riak `carrinhos`, chave `clienteId`; um carrinho ativo por cliente. Validade lógica 48h desde `criadoEm`, sem renovação por alterações; expirado não reativa, acesso verifica expiração e pode fazer limpeza física oportunista. Novo substitui anterior, sem histórico nesta entrega. |
| ItemCarrinho | BD, interno a Carrinho | `produtoId: String`; `quantidade: Integer`; `precoUnitario: Decimal`; `nomeProdutoCapturado: String?` | Pertence a exatamente um Carrinho e referencia Produto por id. Quantidade deve ser positiva; preço unitário é capturado na adição (recomendação) e não muda automaticamente. Subtotal é derivado. Captura de nome é opcional e apenas informativa. |
| EventoMetricaProduto | BD, evento individual | `id: String`; `produtoId: String`; `tipo: VISUALIZACAO/ADICAO/REMOCAO`; `ocorridoEm: Instant`; `operacaoId: UUID`; `quantidadeUnidades: Integer?` | Referencia Produto pelo mesmo `Produto.id` UUID v7 canônico. `operacaoId` é UUID estável gerado na origem e reutilizado em retries; a aplicação garante reutilização e deduplicação. Mesmo ID com mesmo conteúdo é repetição; conteúdo diferente é conflito. Só considerar ação registrada após confirmação da persistência do evento. |
| MetricaDiariaProduto | BD, projeção diária | `produtoId: String`; `diaUtc: LocalDate`; `visualizacoes: Long`; `adicoesCarrinho: Long`; `remocoesCarrinho: Long`; `agregadaEm: Instant` | Chave lógica `produtoId + diaUtc`. Contadores representam ações distintas aceitas naquele dia UTC, não visitantes únicos nem unidades. Projeção derivada dos eventos individuais; não equivale a `quantidadeVendida`. |
| TreeNode | ED | `produto: Produto`; `esquerdo: TreeNode?`; `direito: TreeNode?` | Ordenação estrita por `Produto.id`; nenhum nó duplicado pelo mesmo id. |
| BinarySearchTree | ED | `raiz: TreeNode?`; `tamanho: Integer` | Implementação própria, sem balanceamento automático requerido. |
| HashEntry / Bucket | ED | `id: Produto.id`; `produto: Produto`; `proximo: HashEntry?` | Encadeamento separado; chave exatamente igual ao `Produto.id`. |
| ProductHashTable | ED | `buckets: Bucket[]`; `capacity: Integer`; `size: Integer`; `loadFactor: Decimal` | Implementação própria; função hash determinística; crescimento e limite de carga são definidos em [ED-002](../structures/README.md#ed-002--dimensionamento-e-colisões). |
| EstoqueManager | ED | referências a `BinarySearchTree` e `ProductHashTable`; `limiteEstoqueBaixo: Integer` | Coordena operações; nenhuma mudança parcial silenciosa entre índices. |

#### Estado observado nos modelos Java

Os modelos atuais são POJOs; não comprovam mapeamento ou persistência nos bancos. A tabela registra o estado verificado e o trabalho ainda necessário para a camada de persistência.

| Modelo Java atual | Estado observado | Trabalho de persistência ainda necessário |
|---|---|---|
| `Cliente` | Contém email, `senhaHash`, `dadosAcesso`, datas e lista de `Endereco`; o ID é gerado, mas também possui setter. | Mapear o documento MongoDB; decidir imutabilidade do ID, unicidade de email e validar credenciais. |
| `Endereco` | Já contém os campos conceituais, inclusive `padrao` e `instrucaoEntrega`, sem referência circular a Cliente. | Persistir como subdocumento de Cliente; definir validações dos campos. |
| `Produto` | Possui `quantidadeVendida: long`, `categoria: String` e não embute avaliações; não tem setter público para ID. Estoque/preço não têm validação completa. | Mapear MongoDB com `_id` igual ao UUID v7 textual canônico e `categoria` como BSON string; definir índices e regras de validação. |
| `Carrinho` | Guarda `clienteId`, itens, estado, datas e versão; não guarda objeto Cliente. | O agregado é usado pelo adaptador Riak existente; validar concorrência distribuída além do lock local. |
| `ItemCarrinho` | Já referencia `produtoId` e guarda quantidade, preço, nome capturado e seleção. | Não requer cópia de Produto; validar serialização e operação do agregado no Riak. |
| `Review` | Usa nome em inglês, possui `produtoId`, nota, comentário e data; não valida escala da nota. | Persistir separadamente em MongoDB; definir política de edição/exclusão e validação. |
| `EventoMetricaProduto` | Possui ID, `operacaoId`, `produtoId`, tipo, instante e `quantidadeUnidades`. | Criar tabela/repositório Cassandra e validar em execução a deduplicação, recuperação e reprocessamento definidos na arquitetura. `operacaoId` sozinho não garante idempotência. |
| `MetricaDiariaProduto` | Possui `produtoId`, `diaUtc`, contadores e instante da agregação. | Criar tabela/repositório Cassandra separado; definir deduplicação, recuperação e reprocessamento antes de declarar a projeção idempotente. |

O formato e a geração da chave em ED estão documentados no contrato ED-001. A especificação de persistência atualizada está em [`docs/database/ARQUITETURA_PERSISTENCIA.md`](../database/ARQUITETURA_PERSISTENCIA.md).

### 6.1 Operações e assinaturas conceituais — Tecnologias Web

| Componente/método | Parâmetros → retorno | Efeito, regras e erros observáveis |
|---|---|---|
| `RepositorioProduto.criar(entradaProduto)` | entrada → Produto | Valida duplicidade de identificador e dados aceitos; retorna produto ou erro de validação/duplicidade. |
| `RepositorioProduto.atualizar(produtoId, alteracoes)` | id, campos → Produto | Altera estado em memória; erro `NAO_ENCONTRADO` ou validação. |
| `RepositorioProduto.remover(produtoId)` | id → boolean | Remove estado; `false` se ausente. |
| `RepositorioProduto.buscarPorId(produtoId)` | id → Produto? | Consulta por identidade. |
| `RepositorioProduto.listar(filtros)` | filtros opcionais → Produto[] | Catálogo; filtro de nome/categoria e ordenação conforme decisão de interface. |
| `ServicoAvaliacao.adicionar(produtoId, nota, comentario)` | dados → Avaliacao | Exige produto; valida escala quando definida; erro `PRODUTO_NAO_ENCONTRADO`/validação. |
| `ServicoAvaliacao.listarPorProduto(produtoId)` | id → Avaliacao[] | Avaliações do produto. |
| `ServicoAvaliacao.calcularMedia(produtoId)` | id → Decimal? | Ausente quando lista vazia; não persistir média duplicada sem política. |
| `VisaoCatalogo.exibir(produtos)` | Produto[] → void | Atualiza DOM sem recarga após mutações; erros de exibição devem deixar estado consistente. |

### 6.2 Operações conceituais — Estrutura de Dados

| Componente/método | Parâmetros → retorno | Complexidade e erros |
|---|---|---|
| `ArvoreBuscaBinaria.inserir(produto)` | Produto → boolean | O(h), O(n) pior; duplicado retorna falso sem mutação. |
| `ArvoreBuscaBinaria.buscar(id)` | Produto.id → Produto? | O(h), O(n) pior; inexistente retorna ausente. |
| `ArvoreBuscaBinaria.remover(id)` | Produto.id → Produto? | O(h), O(n) pior; contempla folha/um/dois filhos; ausente retorna ausente. |
| `ArvoreBuscaBinaria.percorrerEmOrdem()` | — → Produto[] | O(n) tempo, O(h) pilha recursiva (ou equivalente iterativo). |
| `TabelaHashProduto.inserir(produto)` | Produto → boolean | O(1) médio esperado, O(n) pior; duplicado não substitui silenciosamente. |
| `TabelaHashProduto.buscar(id)` | Produto.id → Produto? | O(1) médio, O(n) pior com colisões. |
| `TabelaHashProduto.remover(id)` | Produto.id → Produto? | O(1) médio, O(n) pior; ausente retorna ausente. |
| `TabelaHashProduto.redimensionarSeNecessario()` | — → void | Reorganização O(n) quando acionada; política de carga/capacidade pendente. |
| `GerenciadorEstoque.cadastrar(produto)` | Produto → Resultado | Verifica em ambos; desfaz primeira inserção se a segunda falhar; código duplicado é erro. |
| `GerenciadorEstoque.buscar(id)` | Produto.id → Produto? | Usa hash para busca rápida pelo código/id único. |
| `GerenciadorEstoque.atualizarEstoque(id, quantidade)` | Produto.id, Integer → Resultado | Quantidade válida; altera produto lógico referenciado por árvore/hash; não encontrado/validação. |
| `GerenciadorEstoque.excluir(id)` | Produto.id → Resultado | Remove ambos; falha parcial exige compensação/consistência reparável. |
| `GerenciadorEstoque.listarPorCodigo()` | — → Produto[] | Usa percurso em ordem da árvore. |
| `GerenciadorEstoque.listarEstoqueBaixo()` | — → Produto[] | Quantidade abaixo/igual ao limite conforme semântica a aprovar; valor do limite pendente. |

`h` é altura da ABB. Em ABB convencional, busca/inserção/remoção são O(log n) quando altura proporcional a log n e O(n) no pior caso degenerado. Hash tem O(1) esperado sob distribuição adequada e O(n) pior caso. A ABB do projeto é convencional. A função hash e a política de redimensionamento seguem ED-002.

Menus mínimos recomendados: clientes (cadastrar, atualizar, consultar); produtos (cadastrar, consultar, atualizar, buscar por categoria, disponibilidade e avaliações); carrinho (criar, consultar, adicionar, remover, alterar quantidade e expirar); métricas (registrar evento, consultar agregado diário e agregar janela). Estes são casos de uso conceituais, não componentes implementados nesta tarefa.

| Operação | Agregado afetado | Dados consultados | Dados alterados | Referências | Consistência, durabilidade e falhas |
|---|---|---|---|---|---|
| Cadastrar cliente | Cliente | Email para verificar duplicidade, se unicidade for aprovada | Cliente e endereços iniciais opcionais | Endereços internos | Gravar o agregado como unidade; não expor senha. Falha de armazenamento retorna erro sem sucesso parcial. Unicidade de email aguarda aprovação. |
| Atualizar cliente/acesso/endereço | Cliente | Cliente atual e endereços | Campos permitidos; endereço é alterado dentro do Cliente | ID do Cliente; ID local do Endereco | Atualização condicional para evitar sobrescrita concorrente; credencial protegida. Ausência, entrada inválida ou conflito não altera o agregado. Durabilidade permanente esperada para dados de cadastro. |
| Cadastrar produto | Produto | ID para duplicidade | Produto | ID próprio | ID único; persistência permanente. Duplicidade, validação ou indisponibilidade falham sem criar registro parcial. |
| Consultar produto e disponibilidade | Produto | Produto por ID e saldo | — | ID do Produto | Leitura consistente com o registro consultado; não reserva estoque. Ausência e indisponibilidade são resultados distintos. |
| Atualizar produto | Produto | Produto atual por ID | Campos editáveis; ID permanece imutável conforme recomendação | ID do Produto | Atualização condicional/versionada para evitar perda silenciosa. Produto tem durabilidade permanente; ausência, conflito e indisponibilidade são reportados. |
| Buscar por categoria | Produto | Produtos que correspondem à categoria | — | Categoria; paginação/limite a definir | Resultado pode refletir consistência do banco aprovado; indisponibilidade e categoria inválida são reportadas. Não modifica dados. |
| Consultar detalhe | Produto e EventoMetricaProduto | Produto pelo ID, avaliações associadas e notas para calcular média | Registra um evento de visualização por ação explícita de abrir detalhes | ID do Produto; ID único da operação | A leitura do produto pode ter sucesso mesmo se o registro métrico falhar; registrar a falha para repetição ou sinalização, sem contar silenciosamente. Política final depende da aprovação da tolerância a falha métrica. |
| Adicionar/consultar avaliações | Avaliacao e Produto | Produto por ID; avaliações do produto | Cria Avaliacao vinculada ao ID; consulta não altera dados | ID do Produto; ID próprio da Avaliacao | Avaliação exige produto existente; impedir associação a outro produto. Durabilidade permanente é recomendada. Validação de nota, edição e exclusão aguardam decisão (P-04). |
| Criar/consultar carrinho | Carrinho | Cliente; carrinho ativo e prazo de expiração | Cria novo carrinho se não houver ativo; consulta verifica validade | ID do Cliente no Carrinho | Um ativo por cliente; novo substitui anterior sem histórico. Expiração lógica 48h desde a criação; acesso sempre valida e expirado não é reativado. |
| Adicionar item | Carrinho e EventoMetricaProduto | Carrinho ativo; Produto e preço atual; item existente | Cria/incrementa ItemCarrinho, atualiza Carrinho e registra evento ADICAO | ID do Cliente, Produto e UUID da operação; ItemCarrinho interno | Persistir/confirmar evento antes de considerar ação registrada. Repetições reutilizam o UUID e são deduplicadas; conteúdo divergente é conflito. Edição não renova expiração; estoque não é reservado. |
| Remover item | Carrinho e EventoMetricaProduto | Carrinho ativo e item | Remove ItemCarrinho e registra evento REMOCAO | ID do Produto e UUID da operação | Conta ação bem-sucedida. Repetições reutilizam o UUID; conteúdo divergente é conflito. Edição não renova expiração; não altera estoque. |
| Alterar quantidade | Carrinho | Carrinho e item atuais | Atualiza quantidade positiva; quantidade zero deve usar remoção explícita | ID do Produto no ItemCarrinho | A edição não renova a expiração de 48h desde a criação. Não registra ADICAO/REMOCAO nesta operação; atualização concorrente requer controle de versão ou serialização por carrinho. Preço capturado não muda. |
| Expirar carrinho | Carrinho | Carrinhos com `expiraEm <= agora` | Marca expirado ou remove, conforme banco e política de retenção | ID do Carrinho | Após o prazo, não é retornado como ativo nem pode ser alterado. Expiração não conta como evento REMOCAO. Dados efêmeros podem ser eliminados; falha de limpeza não pode permitir operação em carrinho expirado. |
| Registrar evento individual | EventoMetricaProduto | Produto existente/identidade válida; UUID da operação | Grava evento imutável e confirma persistência | ID do Produto e operação | UUID gerado na origem e reutilizado em retries. A aplicação garante reutilização e deduplicação; conteúdo divergente para o mesmo UUID é conflito. Retenção mínima 30 dias. |
| Agregar janela diária | MetricaDiariaProduto | Eventos individuais e chave lógica produto/dia UTC | A cada cinco minutos recalcula totais absolutos e substitui projeção | `produtoId` e `diaUtc` | Execuções do mesmo produto/dia são serializadas; eventos atrasados usam dia UTC de `ocorridoEm`. Não incrementar cegamente. Atraso é permitido; a projeção converge após agregação. |
| Consultar métrica diária | MetricaDiariaProduto | Chave Produto + `diaUtc` | — | ID do Produto e data UTC | Leitura pode não refletir eventos ainda dentro do atraso de agregação, que deve ser monitorado. Ausência significa sem projeção; indisponibilidade é erro. |

Os nomes de classes e operações são contratos conceituais em português. A distribuição definida é Cliente, Produto e Avaliação no MongoDB; Carrinho no Riak; Evento individual e Métrica diária em tabelas Cassandra separadas. Eventos são fonte da reconstrução, retidos por pelo menos 30 dias. A camada de acesso a dados ainda deve ser implementada; detalhes operacionais estão em [`docs/database/ARQUITETURA_PERSISTENCIA.md`](../database/ARQUITETURA_PERSISTENCIA.md).

## 7. Agregados e persistência poliglota

A distribuição dos bancos abaixo foi definida como decisão técnica do projeto, posterior à modelagem inicial desta especificação. A decisão fixa responsabilidades e agregados; não afirma que as integrações estejam implementadas nem fecha configuração física de cluster. O desenho detalhado e as pendências operacionais estão em [`docs/database/ARQUITETURA_PERSISTENCIA.md`](../database/ARQUITETURA_PERSISTENCIA.md).

| Agregado | Associações e consultas | Escritas | Banco definido |
|---|---|---|---|
| Cliente | Contém endereços; busca por id e, se aprovada unicidade/índice, email | Cadastro, atualização de acesso e endereços | MongoDB; Cliente e Endereço no mesmo agregado documental. |
| Produto | Busca por id, categoria, disponibilidade e avaliações | Cadastro e atualização | MongoDB; documento de Produto. |
| Avaliacao | Busca por `produtoId`, nota e data | Criação de avaliações | MongoDB; coleção separada referenciando Produto por ID. |
| Carrinho | Busca por cliente e estado ativo; contém itens que referenciam produtos | Criação, adição, remoção, quantidade e expiração | Riak; chave `clienteId`, validade lógica de 48h. |
| EventoMetricaProduto | Busca por produto, período e operação | Persistir evento antes de confirmar ação; UUID estável e deduplicação pela aplicação | Cassandra; tabela de eventos individuais. |
| MetricaDiariaProduto | Busca por produto e `diaUtc` | A cada cinco minutos, recalcular/substituir projeção; serializar por produto/dia | Cassandra; tabela separada com métricas por produto/dia. |

O relatório de arquitetura define documentos e tabelas para implementação. Permanecem validações práticas de versões, índices e capacidade, além do particionamento Cassandra.

### 7.1 Eventos de domínio e limites de contagem

- **VISUALIZACAO:** um evento por abertura explícita dos detalhes de um Produto. Resultado de busca/listagem não conta como visualização. Não identifica pessoa nem representa visitante único.
- **ADICAO:** um evento por operação bem-sucedida de adicionar produto ao Carrinho. Uma repetição técnica não cria nova contagem; a aplicação garante UUID `operacaoId` estável e deduplicação. A métrica conta ações, enquanto `quantidadeUnidades` registra unidades.
- **REMOCAO:** um evento por operação bem-sucedida de remover produto do Carrinho. Não é emitido pela expiração nem pela alteração de quantidade. A contagem de remoções é de ações; `quantidadeUnidades` é dado separado.
- **Alteração de quantidade:** permanece distinta de ADICAO e REMOCAO. Não gera esses eventos automaticamente. Se a equipe quiser métricas para essa operação, isso exige decisão fora do escopo atual.
- **`diaUtc`:** data UTC derivada de `ocorridoEm` do evento. Cada contador diário inclui eventos cuja data UTC corresponde ao `diaUtc` da linha. A janela é o dia civil UTC, das 00:00:00 inclusivo até o dia seguinte às 00:00:00 exclusivo.
- **Deduplicação:** `operacaoId` UUID é gerado na origem e reutilizado em retries. A aplicação garante reutilização e deduplicação; mesmo ID com conteúdo distinto é conflito. O identificador sozinho não garante idempotência.
- **Atualização/reprocessamento:** agregação a cada cinco minutos calcula totais absolutos e substitui a projeção, com execuções serializadas por produto/dia. Eventos atrasados usam o dia UTC de `ocorridoEm`; atraso é permitido e a projeção converge após agregação. Não usar incrementos cegos.
- **Retenção individual:** mínimo de 30 dias para reconstrução de métricas.
- **MetricaDiariaProduto:** `visualizacoes` conta eventos VISUALIZACAO; `adicoesCarrinho` conta operações ADICAO; `remocoesCarrinho` conta operações REMOCAO. Nenhum contador é de visitantes únicos, unidades vendidas ou estoque.

### 7.2 Consistência, ciclo de vida e durabilidade

- Cliente, Produto e Avaliacao têm durabilidade permanente. Endereco segue o ciclo de vida do Cliente e só é alterado dentro desse agregado. Avaliacao referencia Produto por id; produto ausente impede sua criação. Se Produto for removido, recomenda-se manter avaliação histórica ou exigir remoção explícita coordenada; a política de exclusão depende de aprovação.
- Carrinho é efêmero, válido logicamente por 48 horas desde a criação; alterações não renovam `expiraEm`. Toda leitura e alteração verifica expiração. Expirado não reativa; novo carrinho substitui o anterior sem histórico. A limpeza física é oportunista ao acessar expirado e não é a regra de validade.
- Alterações no mesmo Carrinho devem ser serializadas ou protegidas por versão/controle condicional. Conflito não pode sobrescrever silenciosamente alterações concorrentes; quem chama pode reler e reaplicar com o mesmo `operacaoId`, usando a deduplicação da aplicação. O UUID, sozinho, não garante execução única.
- ItemCarrinho armazena `produtoId`, nunca cópia integral de Produto. **Recomendação:** ao adicionar, validar que Produto existe e está ativo; capturar `precoUnitario` vigente. Depois, a captura não é recalculada. Se Produto for removido/inativado, preservar o item já existente até ação explícita do usuário, mas impedir novas adições; equipe deve confirmar essa política antes da implementação.
- Registro de evento e alteração de Carrinho não têm transação distribuída presumida. **Recomendação:** usar o mesmo `operacaoId` em ambos e mecanismo de repetição/reconciliação para fechar falha parcial. Até haver esse mecanismo, a operação deve sinalizar falha métrica e não alegar que os dois efeitos foram confirmados.
- MetricaDiariaProduto é projeção derivada dos eventos retidos. Cassandra não tem transação geral entre tabelas: evento confirmado e atualização métrica são operações separadas, sem atomicidade conjunta.
- Disponibilidade e durabilidade efetivas dependem do banco e configuração escolhidos. Não se presume transação entre bancos, quórum, alta disponibilidade ou consistência eventual como decisão de implementação.

## 8. Critérios de aceitação integrados e rastreabilidade

Os critérios por requisito estão nas seções 3.1–3.3. A matriz abaixo rastreia todos os requisitos oficiais transcritos. `p.` significa pendência explícita que bloqueia o fechamento do critério.

| ID | Disciplina | Requisito | Regra | Entidade/classe | Atributos | Métodos/ops | Critério de aceitação |
|---|---|---|---|---|---|---|---|
| TW-01 | Web | Cadastrar produto | RN-03 | RepositorioProduto/Produto | todos os campos de Produto | `criar` | aparece no estado e interface sem recarga |
| TW-02 | Web | Editar produto | RN-03 | RepositorioProduto/Produto | campos editáveis | `atualizar` | valores atualizados; ausente é erro |
| TW-03 | Web | Excluir produto | — | RepositorioProduto/Produto | produtoId | `remover` | removido; ausente não simula sucesso |
| TW-04 | Web | Catálogo | — | Produto/VisaoCatalogo | lista | `listar`, `exibir` | catálogo reflete estado atual |
| TW-05 | Web | Preço, imagem, categoria, nome, marca | — | Produto | preco,imagem,categoria,nome,marca | `exibir` | campos visíveis por item |
| TW-06 | Web | Detalhe completo | RN-03 | Produto | todos os campos | `buscarPorId`, exibir detalhe | detalhe contém atributos definidos |
| TW-07 | Web | Pesquisa por nome | — | Produto | nome | `listar(filtros)` | resultados seguem comparação aprovada |
| TW-08 | Web | Filtro categoria | — | Produto | categoria | `listar(filtros)` | só categoria selecionada; filtro limpável |
| TW-09 | Web | Avaliar/comentar | RN-05, RN-04 | Avaliacao/Produto | nota,comentario,criadaEm,produtoId | `adicionar` | avaliação associada; validação de escala pendente |
| TW-10 | Web | Visualizar avaliações | RN-05 | Avaliacao/Produto | id,nota,comentario,criadaEm | `listarPorProduto` | lista do produto selecionado |
| TW-11 | Web | Média | RN-04 | Avaliacao/Produto | nota | `calcularMedia` | média correta; vazio sem avaliação |
| TW-12 | Web | Tela catálogo | — | VisaoCatalogo | — | `exibir` | tela disponível |
| TW-13 | Web | Tela cadastro | — | RepositorioProduto/VisaoCatalogo | atributos de Produto | `criar` | formulário submete e atualiza |
| TW-14 | Web | Tela edição | — | RepositorioProduto/VisaoCatalogo | atributos de Produto | `atualizar` | formulário carrega e salva |
| TW-15 | Web | Tela detalhe | — | Produto/Avaliacao | produto e avaliações | `buscarPorId`, `listarPorProduto` | detalhe navegável |
| TW-16 | Web | Tela avaliação | RN-05 | Avaliacao | nota,comentario | `adicionar` | tela registra avaliação |
| TW-17 | Web | Vetores/objetos e interface dinâmica | — | RepositorioProduto/VisaoCatalogo | estado em memória | mutações e `exibir` | estado em memória e interface sincronizados; sem requisito de persistência |
| ED-01 | ED | Cadastro | RN-01 | Produto, GerenciadorEstoque | id | `cadastrar`, `inserir` | presente na ABB e hash; duplicado rejeitado |
| ED-02 | ED | Busca pelo código (= id) | RN-01 | TabelaHashProduto | id | `buscar` | correto ou ausente explícito |
| ED-03 | ED | Atualizar estoque | RN-02 | Produto, GerenciadorEstoque | id,estoque | `atualizarEstoque` | quantidade válida atualiza objeto único |
| ED-04 | ED | Remover | RN-01 | ABB, hash, gerenciador | id | `excluir`, `remover` | ambos removidos; ausente explícito |
| ED-05 | ED | Ordem crescente por id | RN-01 | ABB | id | `percorrerEmOrdem`, `listarPorCodigo` | sequência crescente, sem repetição |
| ED-06 | ED | Estoque baixo | RN-02 | Produto, gerenciador | estoque,limite | `listarEstoqueBaixo` | compara limite aprovado; limite pendente |
| ED-07 | ED | ABB | RN-01 | NoArvore, ArvoreBuscaBinaria | id,esquerdo,direito | inserir/buscar/remover/percorrerEmOrdem | casos folha/1/2 filhos aprovados |
| ED-08 | ED | Tabela hash | RN-01 | EntradaHash, TabelaHashProduto | id,balde,proximo | inserir/buscar/remover | colisões preservam entradas distintas |
| ED-09 | ED | Consistência estruturas | RN-01 | GerenciadorEstoque | mesmas referências | cadastrar/atualizar/excluir | falha não deixa divergência silenciosa |
| BD-01 | BD | Aplicação Azul | — | menus/serviços | agregados BD | menu principal | operações dos requisitos acessíveis |
| BD-02 | BD | Java + Gradle | — | projeto BD | — | Gradle | build Gradle documentado (sem executar nesta tarefa) |
| BD-03 | BD | ≥2 bancos simultâneos | — | repositories/agregados | IDs e chaves | adapters | pelo menos 2 permitidos realmente integrados |
| BD-04 | BD | Cliente, acesso, email, senha e endereços | RN-09 recomendada | Cliente, Endereco | email,senhaHash,dadosAcesso,enderecos | Operações conceituais da seção 6.3 | cadastrar/atualizar/consultar; não expor senha |
| BD-05 | BD | Catálogo, categoria, disponibilidade, avaliações e vendidos | RN-04,RN-10 | Produto, Avaliacao | descricao,categoria,estoque,quantidadeVendida | Operações conceituais da seção 6.3 | busca categoria e consulta saldo; venda não é inferida |
| BD-06 | BD | Carrinho 48h, itens e valores | RN-06,RN-07 | Carrinho, ItemCarrinho | clienteId,produtoId,quantidade,precoUnitario,expiraEm | Operações conceituais da seção 6.3 | itens, acesso por cliente e expiração TTL |
| BD-07 | BD | Visualizações, adições e remoções | RN-08 | EventoMetricaProduto | tipo,produtoId,operacaoId,ocorridoEm | Operações conceituais da seção 6.3 | contagem por ação e produto, sem duplicação |
| BD-08 | BD | Agregação diária | RN-08 | MetricaDiariaProduto | diaUtc,contadores | Operações conceituais da seção 6.3 | totais diários idempotentes; atraso monitorado |
| BD-09 | BD | Relatório arquitetura de dados | — | agregados | leituras/escritas | menu/event map | cada agregado documenta campos exigidos pelo relatório |
| BD-10 | BD | Configuração semântica NoSQL | — | Riak/MongoDB/Cassandra | quóruns/chaves/índices | adaptadores e agregação | parâmetros, consistência e conflitos justificados |
| BD-11 | BD | Interface terminal e menus | — | CLI | comandos | menu handlers | menus disparam eventos e exibem resultado |
| BD-12 | BD | DAO/Repository por agregado/banco | — | contratos de persistência | identificadores dos agregados | gravar/buscar/atualizar | cada agregado tem leitura/escrita via camada exigida |
| BD-13 | BD | Bancos em localhost IP:PORTA | — | ambientes DB | host,port | configuração | serviços acessíveis nos endereços documentados |

### 8.1 Classes justificadas por requisitos

| Classe | Requisitos que justificam |
|---|---|
| Produto | TW-01–08, ED-01–06, BD-05 |
| Avaliacao | TW-09–11, BD-05 |
| ProductStore/CatalogView | TW-01–08, TW-12–17 |
| TreeNode/BinarySearchTree | ED-01, ED-04–07, ED-09 |
| HashEntry/ProductHashTable | ED-01–04, ED-08–09 |
| InventoryManager | ED-01–06, ED-09 |
| Cliente/Endereco e operações conceituais | BD-04 |
| Carrinho/ItemCarrinho e operações conceituais | BD-06 |
| Produto e operações conceituais | BD-05 |
| EventoMetricaProduto/MetricaDiariaProduto e operações conceituais | BD-07–08 |
| Terminal/ManipuladoresMenu | BD-11 |

## 9. Build Java

O módulo Java existente em `amazoff-backend/` usa Gradle Groovy DSL e toolchain Java 21. `settings.gradle` define o nome do projeto e `build.gradle` preserva o plugin Spring Boot 4.2.0 e as dependências anteriormente declaradas: Actuator, MongoDB, Validation, WebMVC, DevTools (configuração de desenvolvimento) e starters de teste. O Wrapper é fixado em Gradle 9.9.2, compatível com o intervalo documentado pelo Spring Boot 4.2 (Gradle 8.14+ ou 9.x). O uso de Gradle não implica que Web exija backend; a aplicação Web permanece JavaScript em memória. A configuração build tampouco conclui a persistência BD: MongoDB é a única dependência de banco declarada; as integrações Riak e Cassandra e os repositórios MongoDB ainda precisam ser concluídos.

## 10. Arquitetura e comunicação

```mermaid
flowchart LR
  subgraph TW[Entrega Tecnologias Web]
    UI[Telas HTML] --> JS[Operações JavaScript]
    JS --> MEM[(Arrays e objetos em memória)]
  end
  subgraph ED[Entrega Estrutura de Dados]
    IM[Gerenciador de Estoque] --> ABB[Árvore de Busca Binária própria]
    IM --> HASH[Tabela Hash própria]
  end
  subgraph BD[Entrega Banco de Dados II]
    CLI[Terminal e menus] --> CASOS[Operações conceituais]
    CASOS --> REPO[Contratos DAO / Repository]
    REPO --> MDB[(MongoDB: Cliente/Produto/Avaliação)]
    REPO --> RIAK[(Riak: Carrinho)]
    REPO --> CAS[(Cassandra: Eventos e Métricas separados)]
  end
```

Os módulos são entregas acadêmicas distintas. A distribuição de bancos é uma decisão técnica do projeto; a implementação permanece parcial. Não há API HTTP exigida nas transcrições fornecidas para TW ou BD. A estrutura atual do repositório (`frontend/`, `amazoff-backend/`, `docs/`) não define módulos Gradle nem localização final BD.

## 11. Pendências e decisões

| ID | Pendência | Por que importa | Responsável pela decisão |
|---|---|---|---|
| P-01 | Conferir as transcrições nos dois arquivos oficiais anexos e arquivá-los/referenciá-los no projeto, respeitando direitos e organização da equipe. | Proveniência/versão dos requisitos. | Equipe/professores |
| P-02 | Ao integrar dados legados da Web, decidir a migração de identificadores numéricos para o único `Produto.id` canônico, sem criar um segundo código. O [contrato da chave em ED](../structures/README.md#ed-001--contrato-da-chave-do-produto) define geração, formato e normalização UUID v7. | Preservar a mesma chave de Produto em frontend integrado, MongoDB, ABB, Hash e referências. | Equipe/professor ED |
| P-03 | Definir limiar e semântica de “estoque baixo” e política de atualização (saldo absoluto/delta). | ED-03/06 e interpretação de estoque. | Professor ED/equipe |
| P-04 | Definir escala, validação, arredondamento e política de edição/duplicidade de avaliações. | Regras de avaliação para TW/BD. | Professor Web/equipe |
| P-06 | Confirmar unicidade de email, campos adicionais em `dadosAcesso`, política de credenciais e se Endereco usa os campos obrigatórios recomendados. | Modelo Cliente, segurança e validações. | Professor BD/equipe |
| P-07 | Confirmar se `quantidadeVendida` será atualizado por alguma operação de venda/checkout futura; a modelagem atual não infere venda nem altera esse campo por operações de carrinho. | Evita misturar interesse/carrinho com unidades vendidas. | Professor BD/equipe |
| P-08 | Conferir se a transcrição oficial exige métricas adicionais além de visualização, adição e remoção. | Não inferir escopo acadêmico ausente. Intervalo de cinco minutos e retenção mínima de 30 dias são decisões técnicas do projeto já registradas. | Equipe/professor BD |
| P-09 | Validar em execução as versões efetivas das imagens e recuperação após reinício; MongoDB/Cassandra ainda precisam de configuração de serviço local. | Portas e parâmetros-alvo de desenvolvimento estão definidos, mas os serviços não estão todos no Compose. | Equipe |
| P-10 | Validar shard key (se aplicável), índices e política read/write concern MongoDB contra volume e consultas finais. | Busca de catálogo e disponibilidade. | Equipe/professor BD |
| P-11 | Validar em execução o particionamento Cassandra por produto/dia UTC, limites de partição e reprocessamento concorrente. | Confirmar o desenho físico diante do volume e comportamento reais. Keyspace, RF 1 e consistência ONE já estão definidos como alvo local. | Equipe |
| P-12 | Validar em Riak real expiração/substituição do carrinho, limpeza oportunista, persistência após reinício e comportamento de conflitos. | Conferir execução da política lógica e configuração atual em instância local. | Equipe |
| P-13 | Confirmar linguagem/forma de integração para ED e se entregas compartilham artefatos. | Transcrição ED não fixa linguagem. | Professor ED/equipe |
| P-14 | Integrar os menus de terminal exigidos à aplicação Java Gradle existente, preservando a estrutura e configuração adotadas. | O scaffold ainda não contém handlers e casos de uso de terminal. | Equipe |
| P-15 | Definir limites de pesquisa, paginação/ordenação Web, campos obrigatórios e validações de produto. | Critérios de aceite detalhados. | Professor Web/equipe |

## 12. Estado de conclusão documental

**Fase de planejamento arquitetural encerrada.** A distribuição dos dados, os contratos principais e as decisões operacionais de desenvolvimento estão definidos. As pendências restantes são validações práticas de infraestrutura e implementação. O próximo trabalho do projeto deve ser a implementação do backend, começando pela persistência de Produto no MongoDB e sua integração com ABB e Hash.

A especificação integrada e a [arquitetura de persistência](../database/ARQUITETURA_PERSISTENCIA.md) registram as decisões. Permanecem as pendências listadas acima, incluindo conferência de requisitos oficiais não disponíveis no repositório, validações práticas e decisões acadêmicas de domínio ainda não aprovadas. Não se inferiram requisitos dos anexos ausentes.
