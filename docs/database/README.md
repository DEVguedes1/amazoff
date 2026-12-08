# Banco de Dados II — Persistência poliglota

## Decisões consolidadas

| Agregado | Banco | Limite e referência |
|---|---|---|
| Cliente | MongoDB | Cliente e Endereços como um agregado; Endereços são subdocumentos |
| Produto | MongoDB | Catálogo durável; identificador é o código usado pela ABB e Hash |
| Avaliação | MongoDB | Documento separado com referência `produtoId` |
| Carrinho | Riak KV | Chave `clienteId`, validade lógica de 48 horas, itens internos referenciam Produtos por ID |
| Evento geral | Cassandra | Eventos individuais, gravados separadamente das métricas |
| Métrica diária | Cassandra | Projeção independente por produto e dia UTC |

O desenho de coleções, documentos, índices, tabelas, chaves, consultas, contratos de serviço e pendências está em [Arquitetura consolidada de persistência](ARQUITETURA_PERSISTENCIA.md).

## Estado da implementação

- **Riak:** há configuração Docker, repositório HTTP, `CartService`, API e menu de carrinho. O prazo lógico é calculado desde a criação; não é renovado ao editar. Os testes existentes usam servidor HTTP simulado e não comprovam execução contra Riak real.
- **MongoDB:** o Gradle inclui o starter MongoDB, mas ainda não há configuração de conexão, mapeamento de documentos, repositórios, índices ou operações reais.
- **Cassandra:** os modelos de evento e métrica existem, mas não há dependência, conexão, tabelas nem repositórios.
- **Estruturas de Dados:** ABB, Hash e `EstoqueManager` funcionam em memória; não carregam Produtos do MongoDB nem persistem alterações.
- **Menus:** somente o carrinho possui menu CLI. Menu e API atuais reutilizam o mesmo `CartService`; os demais serviços ainda precisam ser implementados.

Esta documentação define o alvo acordado, sem afirmar que as integrações futuras já funcionam. Os parâmetros de cluster, capacidade e algumas regras de domínio permanecem pendentes conforme detalhado no documento de arquitetura.

## Semântica de eventos e métricas

- `VISUALIZACAO`: abertura explícita de detalhes de produto.
- `ADICAO`: ação bem-sucedida de adicionar ao carrinho.
- `REMOCAO`: ação bem-sucedida de remover do carrinho; expiração e alteração de quantidade não contam como remoção.
- Métricas contam ações, não visitantes únicos nem unidades. `quantidadeUnidades` é um atributo separado do evento.
- `diaUtc` deriva de `ocorridoEm`. Eventos e métricas são agregados separados; a projeção deve ser reprocessável sem duplicar contagens.
- A retenção de eventos e atraso máximo da agregação ainda precisam de decisão.

## Requisitos da disciplina

A especificação acadêmica local registra Java/Gradle, menu de terminal, DAO/Repository e integração de pelo menos dois entre Riak, MongoDB e Cassandra. A decisão de arquitetura do projeto seleciona os três, mas a integração real ainda não está completa. Consulte a [especificação integrada](../specification/README.md) e o [guia do carrinho Riak](riak-carrinho.md).
