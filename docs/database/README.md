# Banco de Dados II — Modelagem e persistência poliglota

## Requisitos da disciplina

A Aplicação Azul exige aplicação Java com Gradle, interface de terminal, DAO ou Repository e integração simultânea de pelo menos dois entre Riak, MongoDB e Apache Cassandra. O carrinho usa [Riak KV](riak-carrinho.md). A distribuição dos demais agregados é uma proposta de arquitetura. A modelagem completa está em [`docs/specification/README.md`](../specification/README.md), e os diagramas em [`docs/MODELAGEM_MERMAID.md`](../MODELAGEM_MERMAID.md).

## Agregados e relações do domínio

| Agregado ou modelo | Limite e ciclo de vida | Referências e consistência |
|---|---|---|
| Cliente | Raiz que mantém os dados do cliente e zero ou muitos Enderecos. | Endereco é estrutura interna e só muda dentro de Cliente. Email único é recomendação a confirmar. |
| Produto | Raiz do catálogo, com id único recomendado imutável. Avaliações podem ser consultadas por produto. | Os demais agregados guardam `produtoId`, não cópia integral de Produto. Disponibilidade é leitura de estoque; não há reserva ou venda no escopo. |
| Avaliacao | Pertence a um único Produto e segue política explícita de retenção/exclusão a decidir. | Guarda `produtoId`. Média é derivada das notas; não persiste duplicata por padrão. |
| Carrinho | Agregado efêmero de um Cliente; contém zero ou muitos ItemCarrinho; expira em 48h. | Guarda `clienteId`. O prazo de 48h começa na criação e as alterações preservam `expiraEm`. A API verifica ID e versão, e envia o relógio vetorial ao Riak. |
| ItemCarrinho | Estrutura interna de Carrinho; quantidade positiva e preço capturado na adição. | Guarda `produtoId`, quantidade e preço unitário, não objeto Produto. Subtotal é derivado. |
| EventoMetricaProduto | Registro individual e imutável de visualização, adição ou remoção bem-sucedida. | Guarda `produtoId` e `operacaoId` para deduplicação. Conta ações; quantidade de unidades, quando presente, é campo separado. |
| MetricaDiariaProduto | Projeção por `produtoId` e `diaUtc`. | `visualizacoes`, `adicoesCarrinho` e `remocoesCarrinho` contam ações deduplicadas, não pessoas ou unidades. É reconstruível a partir de eventos retidos. |

As relações detalhadas, atributos, campos obrigatórios, regras de consistência e matriz de operações estão na especificação. Recomendações ainda não aprovadas não são requisitos oficiais.

## Distribuição e estado da implementação

| Agregado | Banco sugerido | Motivo e decisões ainda necessárias |
|---|---|---|
| Cliente e endereços | MongoDB | Documento poderia agrupar o agregado; índices e unicidade de email aguardam definição. |
| Produto e avaliações | MongoDB | Adequado como candidato para catálogo e busca por categoria; definir índices, shard key e se avaliações ficam incorporadas ou em coleção própria. |
| Carrinho | Riak KV | Implementado. Bucket `amazoff_carrinhos`, chave `clienteId`, prazo de 48h e relógio vetorial. Local N=R=W=DW=1. Produção fictícia N=3, R=W=DW=2. |
| Eventos e métricas diárias | Cassandra | Consulta temporal por produto/dia é candidata; definir partição, agrupamento temporal, replicação, consistência e materialização idempotente. |

MongoDB e Cassandra permanecem como propostas para cumprir a persistência poliglota. A especificação exige integrar pelo menos dois bancos.

## Semântica das métricas

- `VISUALIZACAO`: uma abertura explícita dos detalhes do produto; resultados de busca não contam e não se identificam visitantes únicos.
- `ADICAO`: uma ação bem-sucedida de adicionar ao carrinho.
- `REMOCAO`: uma ação bem-sucedida de remover do carrinho; expiração e alteração de quantidade não contam como remoção.
- Contadores diários medem ações, não unidades. `quantidadeUnidades` é dado separado de um evento de adição/remoção.
- `diaUtc` deriva de `ocorridoEm`, em intervalo UTC inclusivo no início e exclusivo no próximo dia. Eventos atrasados entram no dia de ocorrência; reprocessar deve substituir ou deduplicar, nunca somar novamente.
- Recomendação ainda sujeita a aprovação: manter eventos individuais por pelo menos 30 dias para permitir atraso e reprocessamento, depois remover os eventos já consolidados sem apagar a projeção diária.

## Parâmetros do relatório técnico

O relatório de arquitetura registra os parâmetros do Riak e indica as configurações propostas para os demais agregados:

- MongoDB: shard key, índices, read/write concern, coleções e limites do ambiente local.
- Riak: chave, TTL, N/R/W/DW, siblings/Vector Clocks e resolução de conflitos.
- Cassandra: chave de partição, ordenação/clustering, keyspace, fator de replicação, nível de consistência, retenção e agregação repetível.
- Integração: referências por identificador, durabilidade, disponibilidade, comportamento em falha e consistência entre agregados; não presumir transação distribuída.
- Ambiente: versão, IP e porta local dos bancos aprovados, além das limitações de cluster.

O [guia do Riak](riak-carrinho.md) descreve a execução do Repository, da API e do menu do carrinho.
