# Arquitetura do AmazOFF

## Escopo e referência

A especificação detalhada está em [`docs/specification/README.md`](../specification/README.md). As três disciplinas têm objetivos e ambientes próprios; não se deve fundi-las em uma única arquitetura de execução sem decisão da equipe.

## Entregas

| Entrega | Organização lógica | Dados e fluxo |
|---|---|---|
| Tecnologias Web | Interface HTML/CSS/JavaScript e operações locais | Serviços JavaScript manipulam vetores e objetos em memória e atualizam a tela. Esta etapa não exige API, backend ou banco. |
| Estrutura de Dados e Algoritmos | Gerenciador de estoque, árvore de busca binária e tabela hash próprias | Um mesmo Produto é referenciado nas duas estruturas; hash consulta por código/id e árvore lista em ordem. Linguagem e compartilhamento ainda dependem de confirmação. |
| Banco de Dados II | Aplicação Java/Gradle com interface de terminal, operações de aplicação e DAO ou Repository | Menus executam leituras e escritas nos agregados; requisito de ao menos dois bancos permitidos. Modelagem conceitual não significa implementação. |

## Responsabilidades conceituais do módulo BD

- **Menus de terminal:** recebem opções e dados, acionam operações e mostram resultado/erro; não concentram regras nem acessam bancos diretamente.
- **Operações de aplicação:** coordenam validações, regras e atualizações de Cliente, Produto, Carrinho e Métricas.
- **Agregados:** definem limites de consistência local; sua forma física pode variar por banco.
- **DAO/Repository:** contrato de leitura e escrita de agregados; cada implementação futura encapsula o banco escolhido.
- **Adaptadores de banco:** isolam configuração e protocolo específicos de Riak, MongoDB ou Cassandra, somente para bancos aprovados.

## Fluxos conceituais

**Web:** ação na interface → operação JavaScript → vetores/objetos em memória → atualização da tela.

**Estrutura de Dados:** operação → gerenciador de estoque → árvore e tabela hash → resultado. Cadastro e remoção devem preservar coerência entre as estruturas.

**Banco de Dados II:** menu de terminal → operação de aplicação → DAO/Repository → banco(s) local(is) → resultado exibido. A especificação de domínio e os contratos ainda são documentação; a integração não está implementada.

## Estado e decisões

O projeto Java está em `amazoff-backend/` e usa Gradle. Serviços, repositórios, modelos, ABB/Hash e CLI são Java sem dependência de Spring; Spring Boot compõe a camada HTTP e seu wiring. Há menus de terminal e persistência implementada para MongoDB, Riak e Cassandra, sujeita à validação em cada serviço ativo.

A distribuição MongoDB (Cliente/Produto/Avaliação), Riak (Carrinho) e Cassandra (Eventos gerais e Métricas diárias) está implementada como decisão técnica do projeto. A especificação detalhada de coleções, chaves, consultas, contratos e validações restantes está em [`docs/database/ARQUITETURA_PERSISTENCIA.md`](../database/ARQUITETURA_PERSISTENCIA.md). Não assumir integração HTTP obrigatória para a entrega Web: isso permanece fora dos requisitos acadêmicos transcritos.
