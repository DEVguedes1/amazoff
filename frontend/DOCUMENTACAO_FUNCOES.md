# Documentação das Funções e Trechos — `frontend/`

Este documento registra as funções e trechos de código adicionados ao frontend do **AmazOFF** a partir do **Passo 6**.

---

## `frontend/js/store.js`

### `ProductStore.prototype.remove(id)`
- **O que faz:** Remove um produto existente do array em memória `this._products` a partir do seu identificador numérico único.
- **Como funciona:** Converte e valida o `id` com `parsePositiveId(id)`. Se o identificador for inválido ou nenhum produto corresponder, retorna `false` sem alterar o estado (evitando simular sucesso para itens inexistentes). Quando encontrado, remove o elemento com `splice` e retorna `true`.

---

## `frontend/js/admin.js`

### `getElement(id)`
- **O que faz:** Busca um elemento no DOM pelo atributo `id`.
- **Como funciona:** Verifica se `document` e `document.getElementById` existem (garantindo segurança também em testes no Node) e retorna o elemento ou `null`.

### `createElement(tag, className, text)`
- **O que faz:** Cria um elemento HTML de forma segura sem usar `innerHTML`.
- **Como funciona:** Instancia a tag via `document.createElement`, aplica `className` se informado e define `textContent` quando `text` é fornecido.

### `clearElement(element)`
- **O que faz:** Limpa todos os nós filhos de um container DOM antes de uma nova renderização.
- **Como funciona:** Usa `replaceChildren()` quando disponível e faz fallback para remoção em loop via `removeChild`.

### `formatPrice(value)`
- **O que faz:** Formata um valor numérico como moeda brasileira (`R$`).
- **Como funciona:** Reutiliza `AmazOFF.catalog.formatPrice` quando carregado e possui fallback com `toFixed(2)` substituindo ponto por vírgula.

### `setFeedback(type, message)`
- **O que faz:** Atualiza e exibe mensagens de retorno na área administrativa (`#admin-feedback`).
- **Como funciona:** Armazena o último estado em `lastFeedback` (para sobreviver a re-renderizações imediatas) e alterna as classes `.is-success`, `.is-error` ou `.is-info` e o atributo `hidden`.

### `confirmDelete(product)`
- **O que faz:** Solicita confirmação explícita antes de remover um produto.
- **Como funciona:** Invoca `window.confirm` exibindo nome e código `#id` do produto, retornando `true` como fallback caso `window.confirm` não exista no ambiente.

### `createToolbar(totalProducts)`
- **O que faz:** Constrói a barra superior da aba Gerenciamento.
- **Como funciona:** Exibe o contador de produtos cadastrados (`.admin-count`) e o botão `+ Novo Produto` com `data-admin-action="create"`.

### `createActionButton(label, action, productId, extraClass)`
- **O que faz:** Cria um botão padronizado para ações de linha na tabela administrativa.
- **Como funciona:** Define classe visual (ex.: `btn--secondary` ou `btn--danger`) e os atributos `data-admin-action` e `data-product-id` usados pela delegação de eventos.

### `createProductRow(product)`
- **O que faz:** Monta uma linha `<tr>` da tabela para um produto.
- **Como funciona:** Renderiza as colunas **ID** (`#id`), **Nome** (nome e marca), **Categoria**, **Preço** formatado, **Estoque** (com destaque `.admin-stock-out` quando `0`) e **Ações** (`Editar`, `Estoque` e `Excluir`).

### `createProductsTable(products)`
- **O que faz:** Monta a tabela HTML completa dentro de um card de superfície (`.surface-card.admin-table-wrap`).
- **Como funciona:** Cria o cabeçalho (`<thead>` com colunas `ID`, `Nome`, `Categoria`, `Preço`, `Estoque`, `Ações`) e preenche o corpo (`<tbody>`) chamando `createProductRow` para cada item.

### `dispatchAdminAction(action, productId)`
- **O que faz:** Dispara o evento customizado `amazoff:admin-action` para permitir que os módulos das próximas etapas (cadastro, edição e estoque) interceptem ações da tabela sem acoplamento rígido.
- **Como funciona:** Cria um `CustomEvent` cancelável com `{ action, productId }` em `detail`, envia via `window.dispatchEvent` e retorna `event.defaultPrevented`.

### `handleDelete(productId)`
- **O que faz:** Executa o fluxo completo de exclusão de um produto a partir da tabela administrativa.
- **Como funciona:** Localiza o item com `store.getById(productId)`, solicita confirmação em `confirmDelete`, remove via `store.remove(product.id)`, fecha o modal de detalhes caso o produto excluído esteja aberto, sincroniza categorias e cards da vitrine (`catalog.populateCategories()` e `catalog.render()`), exibe feedback de sucesso/erro e re-renderiza a tabela.

### `handleAction(action, productId)`
- **O que faz:** Roteia cliques nos botões de ação administrativa.
- **Como funciona:** Encaminha `'delete'` para `handleDelete`; para `'create'`, `'edit'` e `'stock'`, dispara `dispatchAdminAction` e exibe um aviso informativo caso nenhum formulário ainda tenha interceptado o evento.

### `render(products, container)`
- **O que faz:** Renderiza toda a interface da aba **Gerenciamento** dentro de `#admin-root`.
- **Como funciona:** Obtém os produtos de `store.getAll()` (quando não passados por parâmetro), limpa `#admin-root`, insere toolbar, área `#admin-feedback` e a tabela de produtos — ou o estado vazio `.admin-empty` caso não existam itens.

### `bindEvents()`
- **O que faz:** Registra os ouvintes de interação da área administrativa.
- **Como funciona:** Usa delegação de clique em `#admin-root` para capturar botões `[data-admin-action]` e escuta `amazoff:viewchange` para re-renderizar a tabela ao entrar na visão `gerenciamento`.

### `init()`
- **O que faz:** Inicializa o módulo administrativo uma única vez.
- **Como funciona:** Evita múltiplas inicializações com a flag `initialized`, vincula os eventos via `bindEvents()` e realiza a primeira chamada a `render()`.
