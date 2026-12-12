# Banco de Dados II — Persistência poliglota

## Decisões consolidadas

| Agregado | Banco | Limite e referência |
|---|---|---|
| Cliente | MongoDB | Cliente e Endereços como um agregado; Endereços são subdocumentos |
| Produto | MongoDB | Catálogo durável; `_id` é o mesmo UUID v7 textual canônico usado como código na ABB e Hash |
| Avaliação | MongoDB | Documento separado com referência `produtoId` |
| Carrinho | Riak KV | Chave `clienteId`, validade lógica de 48 horas, itens internos referenciam Produtos por ID |
| Evento geral | Cassandra | Eventos individuais, gravados separadamente das métricas |
| Métrica diária | Cassandra | Projeção independente por produto e dia UTC |

O desenho de coleções, documentos, índices, tabelas, chaves, consultas, contratos de serviço e pendências está em [Arquitetura consolidada de persistência](ARQUITETURA_PERSISTENCIA.md).

## Estado da implementação

- **Riak:** há configuração Docker, repositório HTTP, `CartService`, API e menu de carrinho. O prazo lógico é calculado desde a criação; não é renovado ao editar. Os testes existentes usam servidor HTTP simulado e não comprovam execução contra Riak real.
- **MongoDB:** a configuração, os repositórios e serviços de Cliente, Produto e Avaliação estão implementados. Os testes cobrem o repositório de Produto com MongoDB local; os demais fluxos ainda precisam de testes de integração com o banco.
- **Cassandra:** há driver, configuração, criação de tabelas e repositório de eventos/métricas. O funcionamento contra um nó Cassandra ativo ainda não foi validado; testes unitários não comprovam a conexão nem a execução das LWT.
- **Estruturas de Dados:** ABB, Hash e `EstoqueManager` funcionam em memória; não carregam Produtos do MongoDB nem persistem alterações.
- **Menus:** somente o carrinho possui menu CLI. Menu e API atuais reutilizam o mesmo `CartService`; os demais serviços ainda precisam ser implementados.

Esta documentação descreve a implementação observada e suas limitações. Riak não foi validado contra serviço ativo nesta auditoria; Cassandra também não estava disponível. Recuperação após reinício, conflitos distribuídos, deduplicação e reparo após falha parcial, expiração/substituição no Riak e particionamento Cassandra dependem de validação prática.

## Semântica de eventos e métricas

- `VISUALIZACAO`: abertura explícita de detalhes de produto.
- `ADICAO`: ação bem-sucedida de adicionar ao carrinho.
- `REMOCAO`: ação bem-sucedida de remover do carrinho; expiração e alteração de quantidade não contam como remoção.
- Métricas contam ações, não visitantes únicos nem unidades. `quantidadeUnidades` é um atributo separado do evento.
- `operacaoId` é UUID estável gerado na origem e reutilizado em retries; a aplicação implementa deduplicação, trata conteúdo diferente como conflito e só confirma a ação registrada após confirmar a gravação do evento. O identificador sozinho não garante idempotência.
- Eventos individuais são fonte de reconstrução e têm retenção mínima de 30 dias. A agregação ocorre a cada cinco minutos, usa `ocorridoEm` em UTC e substitui totais recalculados, serializando por produto/dia. Atrasos são permitidos e a projeção deve convergir. Cassandra não fornece transação geral entre a tabela de eventos e a de métricas.

As portas e configurações locais, bem como a conferência do Compose Riak existente, estão descritas na [arquitetura de persistência](ARQUITETURA_PERSISTENCIA.md#configuração-alvo-de-desenvolvimento-local). MongoDB usa `amazoff` e coleções `clientes`, `produtos`, `avaliacoes`; a implementação Riak usa o bucket `amazoff_carrinhos` para o agregado lógico `carrinhos`; Cassandra usa keyspace `amazoff`.

## Requisitos da disciplina

A especificação acadêmica local registra Java/Gradle, menu de terminal, DAO/Repository e integração de pelo menos dois entre Riak, MongoDB e Cassandra. A decisão de arquitetura do projeto seleciona os três, mas a integração real ainda não está completa. Consulte a [especificação integrada](../specification/README.md) e o [guia do carrinho Riak](riak-carrinho.md).
