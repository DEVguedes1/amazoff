# AmazOFF — Validação do Projeto (Especificação Oficial e Passo 12)

> **Atualização funcional e visual:** esta validação descreve versões anteriores. A versão atual carrega 150 produtos de `js/products-data.json` via `fetch`, associa produtos a lojas, usa uma navbar única e botões principais em azul-escuro. Para relação usuário–loja–produto, fotos locais, execução HTTP, armazenamento e limitações atuais, consulte [README.md](README.md). As referências abaixo ao armazenamento exclusivo em sessão e às duas páginas descrevem o estado anterior.

Este documento consolida a verificação e validação final do frontend da plataforma **AmazOFF**, confrontando a implementação entregue em `frontend/` com o documento anexo **AmazOFF — Especificação do Projeto** (páginas 1 e 2) e com o **Passo 12 — Estilização final (CSS)** definido pelas diretrizes de [DESIGN.md](../.agents/DESIGN.md) e [ui.md](../.agents/rules/ui.md).

---

## 1. Visão Geral e Premissas Arquiteturais

Conforme a **Descrição do Projeto** e a **Orientação Geral** da especificação anexa:

- **Aplicação Web de Comércio Eletrônico:** estruturada em duas páginas integradas:
  - Vitrine / Catálogo para o cliente ([index.html](index.html)).
  - Painel de Gerenciamento Administrativo ([gerenciamento.html](gerenciamento.html)).
- **Armazenamento em Memória (sem banco de dados ou autenticação):** os produtos e avaliações são mantidos em memória por meio de arrays e objetos JavaScript em [data.js](js/data.js) e [store.js](js/store.js) (`ProductStore`).
- **Sincronização entre Páginas e Recarregamento (`F5`):** as alterações realizadas em memória são espelhadas em `sessionStorage` (`amazoff:products:v1` e `amazoff:lowStockThreshold:v1`) e recarregadas via `reload()` no retorno por histórico (`pageshow`), mantendo consistência imediata entre `index.html`, `gerenciamento.html` e recarregamentos na mesma sessão do navegador.
- **Atualização Dinâmica da Interface:** todas as operações de cadastro, edição, exclusão, busca, filtros, ajuste de estoque e envio de avaliação atualizam o DOM dinamicamente sem recarregamento forçado.

---

## 2. Validação das Funcionalidades da Especificação

| Categoria (PDF) | Requisito no PDF | Implementação Validada | Arquivo(s) / Símbolo(s) | Status |
|---|---|---|---|---|
| **Produtos (CRUD)** | Cadastrar produtos | Modal `#product-form-dialog` com validação no DOM (`validateFormData`) e persistência via `store.create()` | [gerenciamento.html](gerenciamento.html), [product-form.js](js/product-form.js), [store.js](js/store.js) | Validado |
| **Produtos (CRUD)** | Editar produtos | Modal preenchido via `openEdit(productId)` preservando `#product-id` imutável e atualização via `store.update()` | [product-form.js](js/product-form.js), [store.js](js/store.js) | Validado |
| **Produtos (CRUD)** | Excluir produtos | Botão `Excluir` com confirmação (`window.confirm`) e remoção via `store.remove(id)` com limpeza de estado | [admin.js](js/admin.js), [store.js](js/store.js) | Validado |
| **Listagem** | Exibir catálogo de produtos; visualizar preços, imagens e categorias | Grade `.catalog-grid` exibindo nome, marca, categoria, preço formatado em `R$`, imagem (com fallback `.product-card__fallback`), média de notas e disponibilidade | [index.html](index.html), [catalog.js](js/catalog.js) | Validado |
| **Interação** | Avaliar produtos com notas; adicionar comentários; visualizar avaliações | Formulário `#product-review-form` (notas `1` a `5` + comentário obrigatório), envio via `store.addReview()` e listagem `.review-list` ordenada da mais recente para a mais antiga | [index.html](index.html), [product-details.js](js/product-details.js), [store.js](js/store.js) | Validado |
| **Complementar** | Visualizar detalhes dos produtos | Modal `#product-detail-dialog` exibindo foto/fallback, código `#id`, categoria, marca, preço, disponibilidade, descrição e especificações | [product-details.js](js/product-details.js) | Validado |
| **Complementar** | Pesquisar produtos por nome | Barra `#catalog-search-form` na vitrine utilizando `store.list()` com `normalizeSearchText()` (busca insensível a acentos e maiúsculas/minúsculas) | [catalog.js](js/catalog.js), [store.js](js/store.js) | Validado |
| **Complementar** | Filtrar por categoria | Select `#catalog-category-select` e botões rápidos `#catalog-category-buttons`, combináveis com a pesquisa textual e botão `#catalog-clear-filters` | [catalog.js](js/catalog.js), [store.js](js/store.js) | Validado |
| **Complementar** | Exibir média das avaliações | Cálculo dinâmico via `store.getAverageRating(productId)` exibido nos cards e nos detalhes (`"Sem avaliações"` quando não há registros) | [store.js](js/store.js), [catalog.js](js/catalog.js), [product-details.js](js/product-details.js) | Validado |

### Funcionalidades Adicionais Entregues Além do Mínimo do PDF
- **Atualização rápida de estoque inline:** botões `-` / `+`, entrada numérica, `Salvar` e `Cancelar` diretamente na tabela (`openStockEditor`, `handleStockSave`, `store.updateStock()`).
- **Identificação e filtro de estoque baixo:** limite configurável em sessão (padrão `5`), destaque visual na linha e selo (`Estoque baixo` / `Sem estoque`), filtro `"Mostrar apenas estoque baixo"` e `store.getLowStock()`.
- **Sinalização de produto esgotado (`estoque === 0`):** selo `.product-card__out-badge` (`Esgotado`) na vitrine e alerta `.detail-out-notice` nos detalhes.
- **Busca administrativa multifacetada:** filtro por `Todos`, `ID`, `Nome` ou `Categoria` em `#admin-search-form`, também insensível a acentos.

---

## 3. Validação das 5 Telas Necessárias

1. **Catálogo de produtos ([index.html](index.html)):**
   - Exibe todos os produtos cadastrados em formato de grade de cards (`.catalog-grid`) com imagem (ou fallback `.product-card__fallback`), nome, preço (`R$`), categoria, marca, nota média, disponibilidade e acesso aos detalhes (`Ver detalhes` ou clique no título).
   - Exibe estado vazio (`.catalog-empty`) com botão `Limpar filtros` quando a combinação de filtros não retorna resultados.

2. **Cadastrar produto ([gerenciamento.html](gerenciamento.html) — `#product-form-dialog`):**
   - Aberto pelo botão `Novo Produto`, solicita `nome *`, `marca *`, `categoria *` (com autocomplete `#product-category-dropdown` insensível a acento), `preço *`, `estoque inicial *`, `URL da imagem` (opcional) e `descrição` (opcional).
   - Valida no DOM campos obrigatórios, preço finito com arredondamento `>= 0,01` e estoque inteiro `>= 0`.

3. **Editar produto ([gerenciamento.html](gerenciamento.html) — `#product-form-dialog` em modo edição):**
   - Aberto pelo botão `Editar` na linha do produto, preenche os campos com os dados atuais e mantém o campo `#product-id` visível apenas para leitura, garantindo a imutabilidade do `id` tanto na interface quanto em `store.update()`.

4. **Detalhes do produto ([index.html](index.html) — `#product-detail-dialog`):**
   - Apresenta imagem ou fallback, código `#id`, categoria, marca, nome, média de avaliações, preço, disponibilidade, aviso `.detail-out-notice` quando `estoque === 0`, descrição, ficha técnica (`.detail-specs`) e histórico de avaliações.

5. **Avaliar produto ([index.html](index.html) — `#product-review-form`):**
   - Integrado ao modal de detalhes do produto, permite selecionar uma nota de `1` a `5`, escrever um comentário, submeter a avaliação com validação e atualizar imediatamente a lista de avaliações e a média exibida nos detalhes e no card do catálogo.

---

## 4. Estrutura de Dados em Memória (Comparação com o Exemplo do PDF)

O PDF apresenta um modelo ilustrativo em inglês (`products` com `id`, `name`, `description`, `price`, `category`, `brand`, `image`, `stock`, `rating`, `evaluations`, `score`, `comment`, `createdAt`). No projeto AmazOFF, o modelo em memória foi padronizado em português em [data.js](js/data.js) e [store.js](js/store.js) para manter alinhamento direto com o contrato JSON das entidades de domínio do repositório (`Produto.java` e `Review.java`):

| Campo no Exemplo do PDF | Campo Implementado na Store | Observação de Validação |
|---|---|---|
| `id` | `id` | Inteiro positivo sequencial (`101`, `102`, ...), imutável após criação |
| `name` | `nome` | Texto obrigatório validado no DOM e na store |
| `description` | `descricao` | Texto opcional |
| `price` | `preco` | Número positivo com 2 casas decimais (`>= 0,01`) |
| `category` | `categoria` | Texto obrigatório utilizado nos filtros e no autocomplete |
| `brand` | `marca` | Texto obrigatório |
| `image` | `imagem` | URL opcional com fallback automático em ausência ou erro de carregamento (`img.onerror`) |
| `stock` | `estoque` | Inteiro `>= 0` |
| `rating` | Calculado via `store.getAverageRating(id)` | Evita inconsistência de média estática; retorna `null` (`"Sem avaliações"`) quando não há avaliações |
| `evaluations` (`score`, `comment`, `createdAt`) | `reviews` (`id`, `produtoId`, `nota`, `comentario`, `criadoEm`) | Lista normalizada com referência `produtoId` evitando referência circular |
| `createdAt` | `criadoEm` | Timestamp ISO gerado na criação (`new Date().toISOString()`) |

---

## 5. Validação Visual, Identidade e Responsividade (Passo 12)

A revisão final de estilização em [style.css](css/style.css) seguiu integralmente o sistema **Amazon Commerce System** documentado em [DESIGN.md](../.agents/DESIGN.md) e as regras de [ui.md](../.agents/rules/ui.md).

### O que significa usar `.agents/DESIGN.md` e as regras de `.agents/rules/ui.md`

- **Papel do [DESIGN.md](../.agents/DESIGN.md) (Sistema de Design):** funciona como o contrato visual oficial do projeto (**Amazon Commerce System**). Em vez de escolher cores, fontes, espaçamentos ou bordas de forma avulsa a cada tela, toda a interface parte das decisões registradas nele:
  - **Tokens semânticos (`--amz-*`):** definição padronizada de cores de navegação (`#131921` / `#232F3E`), fundo neutro (`#E3E6E6`), superfícies (`#FFFFFF`), destaque de marca e busca (`#FF9900` / `#FEBD69`), botão de ação principal (`#FFD814`), links (`#2162A1`) e alertas de sucesso/erro (`#007600` / `#B12704`).
  - **Tipografia, geometria e hierarquia:** uso de `Arial, sans-serif`, barra de pesquisa dominante no cabeçalho e diretrizes explícitas de *Do / Don't* — como manter cards quadrados (`0px`) separados por bordas sutis sobre o fundo cinza, sem sombras suaves nem arredondamentos excessivos estilo SaaS.
  - **Na prática:** garante consistência visual entre [index.html](index.html) e [gerenciamento.html](gerenciamento.html), orientando inclusive correções como o ajuste da lista `.autocomplete-list` do tema escuro avulso para o padrão claro com tokens `--amz-*`.
- **Papel das regras em [ui.md](../.agents/rules/ui.md) (Disciplina de Desenvolvimento de UI):** estabelece três obrigações práticas para qualquer modificação visual:
  1. **Consultar `DESIGN.md` antes de mexer na interface:** impede a introdução de componentes fora da identidade visual do projeto.
  2. **Reutilizar primitivas existentes:** exige reaproveitar classes compartilhadas já consolidadas no CSS (como `.surface-card`, `.btn`, `.btn--buy`, `.btn--secondary`, `.form-input`) e variáveis `--amz-*`, evitando duplicação de regras e estilos conflitantes.
  3. **Reportar rotas e estados visuais verificados ao concluir:** obriga a conferir explicitamente todas as páginas (`index.html` e `gerenciamento.html`) e seus estados (cards normais, estoque baixo, esgotado, estado vazio, modais e responsividade) antes de considerar a entrega finalizada.

### Tokens, Ajustes e Responsividade Verificados

- **Identidade visual e tokens semânticos:**
  - Cabeçalho em duas camadas (`--amz-nav-dark: #131921` e `--amz-nav-secondary: #232F3E`), marca com acento `--amz-accent: #FF9900`, busca destacada com `--amz-search: #FEBD69`, CTA primário em pílula `--amz-buy: #FFD814`, canvas `--amz-canvas: #E3E6E6`, cards quadrados (`--amz-radius-none: 0px`) sobre `--amz-surface: #FFFFFF` com separação por borda (`--amz-border: #D5D9D9`).
  - Tipografia `Arial, sans-serif` e semântica de status (`--amz-success: #007600`, `--amz-warning: #B12704`, `--amz-error: #B12704`).
- **Ajustes realizados no Passo 12 em [style.css](css/style.css):**
  - Alinhamento do dropdown `#product-category-dropdown` (`.autocomplete-list`) ao tema claro e bordas do Amazon Commerce System, removendo cores escuras e sombra SaaS desalinhadas de `DESIGN.md`.
  - Refinamento do breakpoint `@media (max-width: 480px)` para empilhar especificações (`.detail-specs`) em 1 coluna e organizar as ações do formulário (`.product-form__actions`) verticalmente com largura total.
- **Responsividade e rotas verificadas:**
  - `> 1024px`: grade de 4 colunas no catálogo (`.catalog-grid`).
  - `<= 1024px`: grade de 3 colunas.
  - `<= 768px`: grade de 2 colunas, barra de busca quebrando para segunda linha no header, subnav rolável, modal de detalhes e grid do formulário em 1 coluna.
  - `<= 480px`: grade de 1 coluna, especificação de detalhes em 1 coluna e ações de modal empilhadas.

---

## 6. Resultado da Execução de Aceitação Final

Após os ajustes finais do Passo 12, os fluxos ponta a ponta entre [index.html](index.html) e [gerenciamento.html](gerenciamento.html) foram executados via suíte automatizada de aceitação (cobrindo cadastro → vitrine, validações de borda na store e no DOM, autocomplete e buscas sem acento, filtros combinados, estoque zero, avaliação e recálculo de média, fechamento de `<dialog>` com `Escape`, retorno `bfcache` via `pageshow`, persistência após `F5`, edição com `id` imutável, exclusão e conformidade de comentários/documentação), resultando em **aprovação integral (`ALL_E2E_ACCEPTANCE_TESTS_PASSED`)**.
