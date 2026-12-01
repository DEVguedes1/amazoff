# AmazOFF — Guia Técnico de Apresentação (Dividido para 3 Integrantes)

Este documento organiza todo o conteúdo técnico do projeto **AmazOFF** em **3 partes equilibradas**, seguindo a ordem natural de uma demonstração ao vivo. Cada integrante tem:
- os arquivos e linhas exatas para abrir se o professor pedir;
- os trechos reais do código e a **origem de cada variável/parâmetro**;
- um **gancho de transição** para passar a palavra ao próximo integrante.

> **Base considerada:** `frontend/AMAZOFF.md` (requisitos oficiais da disciplina) + `frontend/README.md` (catálogo inicial de 150 produtos em JSON, `localStorage`, carrinho, contas e lojas).

---

## Roteiro Geral da Apresentação (3 Integrantes)

| Integrante | Bloco | O que apresenta na tela | Principais arquivos que domina | Tempo sugerido |
|---|---|---|---|---|
| **Integrante 1** | **Arquitetura, Dados & Home** | Abertura do projeto, `index.html`, carregamento dos 150 produtos, persistência, busca/filtros sem acento e fallback de imagem | `index.html`, `js/data.js`, `js/store.js` (persistência e busca), `js/catalog.js` | ~4 min |
| **Integrante 2** | **Jornada do Cliente: Detalhes, Avaliações, Conta & Carrinho** | Modal `<dialog>` de detalhes, postagem de avaliação e média dinâmica, login/lojas, adicionar ao carrinho e compra atômica em `carrinho.html` | `index.html` (modal), `carrinho.html`, `js/product-details.js`, `js/account.js`, `js/store.js` (reviews, lojas e `purchase`) | ~4 min |
| **Integrante 3** | **Gerenciamento: CRUD & Estoque** | `gerenciamento.html`: criar produto (com upload otimizado), editar (ID imutável), excluir, estoque rápido inline e alerta de estoque baixo | `gerenciamento.html`, `js/admin.js`, `js/product-form.js`, `js/store.js` (CRUD e estoque) | ~4 min |

### Arquitetura em 1 frase (fala de abertura do Integrante 1)
Todos os scripts usam o padrão **IIFE** (função autoexecutável) para não poluir o escopo global e compartilham um único objeto global chamado `window.AmazOFF` (referenciado nos arquivos como `namespace`), separado por responsabilidade: dados (`data.js`), regras de negócio e persistência (`store.js`), vitrine (`catalog.js`), detalhes/avaliações (`product-details.js`), conta/carrinho (`account.js`) e painel admin (`admin.js` + `product-form.js`).

---

## Índice por Integrante

- [**PARTE 1 — Integrante 1: Arquitetura, Dados & Home**](#parte-1--integrante-1-arquitetura-dados--home)
  - [1.1 Onde estão salvos os produtos?](#11-onde-estão-salvos-os-produtos)
  - [1.2 Por que precisa rodar em servidor HTTP local?](#12-por-que-precisa-rodar-em-servidor-http-local-e-não-abrindo-o-html-direto)
  - [1.3 Como os produtos aparecem na Home (`index.html`)?](#13-como-os-produtos-aparecem-na-home-indexhtml)
  - [1.4 Busca por nome, filtro por categoria (sem acento) e fallback de imagem](#14-busca-por-nome-filtro-por-categoria-sem-acento-e-fallback-de-imagem)
- [**PARTE 2 — Integrante 2: Jornada do Cliente (Detalhes, Avaliações, Conta & Carrinho)**](#parte-2--integrante-2-jornada-do-cliente-detalhes-avaliações-conta--carrinho)
  - [2.1 Como funciona o modal de detalhes do produto?](#21-como-funciona-o-modal-de-detalhes-do-produto)
  - [2.2 Como posta uma avaliação (e atualiza a média)?](#22-como-posta-uma-avaliação-e-atualiza-a-média)
  - [2.3 Contas, lojas e limitações client-side](#23-como-funciona-a-relação-usuário--loja--produto-e-quais-são-as-limitações)
  - [2.4 Como adicionar no carrinho (e finalizar a compra)?](#24-como-adicionar-no-carrinho-e-finalizar-a-compra)
- [**PARTE 3 — Integrante 3: Gerenciamento (CRUD & Estoque)**](#parte-3--integrante-3-gerenciamento-crud--estoque)
  - [3.1 Quando cria um novo produto, como é? E a edição?](#31-quando-cria-um-novo-produto-como-é-e-a-edição)
  - [3.2 Como é a exclusão de um produto?](#32-como-é-a-exclusão-de-um-produto)
  - [3.3 Estoque rápido inline e alerta de estoque baixo](#33-como-funciona-o-ajuste-rápido-de-estoque-e-o-alerta-de-estoque-baixo)
- [**Mapa Rápido: Requisitos (`AMAZOFF.md`) × Código × Responsável**](#mapa-rápido-requisitos-da-disciplina-amazoffmd--código--responsável)

---
---

# PARTE 1 — Integrante 1: Arquitetura, Dados & Home

> **Arquivos para deixar abertos:** `frontend/index.html`, `frontend/js/data.js`, `frontend/js/store.js`, `frontend/js/catalog.js`.
> **Objetivo na fala:** explicar onde os dados vivem, por que rodamos em servidor HTTP, como os cards aparecem na Home e como a busca/filtros funcionam.

## 1.1 Onde estão salvos os produtos?

### Resumo do fluxo
Os produtos têm **duas camadas**:
1. **Catálogo inicial (somente leitura):** `frontend/js/products-data.json` contém 150 produtos mockados (10 por categoria, 15 categorias). O arquivo JSON **nunca é modificado** pelo navegador.
2. **Estado vivo em memória + persistência no navegador (`localStorage`):** a classe `ProductStore` (`frontend/js/store.js`) mantém os produtos em memória no array `this._products` e espelha toda alteração no `localStorage` sob a chave `'amazoff:products:v2'`.

> **Ponto importante se o professor comparar com `AMAZOFF.md`:** na versão inicial descrita em `AMAZOFF.md`, os dados ficavam em memória/`sessionStorage` (`v1`). Na versão atual (`frontend/README.md`), migramos para `localStorage` (`v2`) para não perder cadastros ao fechar a aba, mantendo compatibilidade de leitura com chaves antigas `v1` e `sessionStorage`.

### Tabela de chaves salvas no `localStorage`
| Chave no `localStorage` | Arquivo que define | O que guarda |
|---|---|---|
| `amazoff:products:v2` | `store.js` (linha 5) | Lista completa de produtos e suas `reviews` |
| `amazoff:products-json-seeded:v1` | `store.js` (linha 6) | Flag `'true'` indicando que os 150 produtos do JSON já foram mesclados uma vez |
| `amazoff:stores:v1` | `store.js` (linha 7) | Lojas (iniciais + lojas criadas para cada usuário) |
| `amazoff:lowStockThreshold:v2` | `store.js` (linha 11) | Limite configurável de estoque baixo (padrão `5`) |
| `amazoff:users:v1` | `store.js` (L8) / `account.js` (L3) | Contas cadastradas (com `senhaHash` em SHA-256) |
| `amazoff:current-user:v1` | `store.js` (L9) / `account.js` (L3) | Sessão do usuário logado (`{ id }`) |
| `amazoff:cart:v1` | `account.js` (linha 3) | Itens no carrinho (`[{ id, quantidade }]`) |
| `amazoff:orders:v1` | `account.js` (linha 3) | Histórico de compras finalizadas |

### Trechos de código

**1) Leitura do JSON inicial via `fetch`** — `frontend/js/data.js` (linhas 70–82)
```js
const source = document.currentScript && document.currentScript.src
    ? new URL('products-data.json', document.currentScript.src).href
    : 'js/products-data.json';
namespace.dataReady = fetch(source).then(function (response) {
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
}).then(function (rows) {
    setProducts(rows);
    return namespace.data;
}).catch(function (error) {
    showLoadError(error);
    throw error;
});
```

**2) Inicialização da `ProductStore` (memória + `localStorage`)** — `frontend/js/store.js` (linhas 5–6, 147–170 e 267–276)
```js
const STORAGE_KEY = 'amazoff:products:v2';
const SEED_STORAGE_KEY = 'amazoff:products-json-seeded:v1';
...
class ProductStore {
    constructor(options) {
        const config = options || {};
        const hasCustomProducts = Array.isArray(config.initialProducts);
        this._storage = Object.prototype.hasOwnProperty.call(config, 'storage')
            ? config.storage
            : (hasCustomProducts ? null : getDefaultStorage());
        this._stores = this._loadStores();

        let source;
        let needsSeedSave = false;
        if (hasCustomProducts) {
            source = config.initialProducts;
        } else {
            const stored = this._loadFromStorage();
            source = stored || dataModule.cloneInitialProducts();
            if (stored && this._storage && !hasSeededInitialProducts(this._storage)) {
                const existingIds = new Set(source.map(function (product) { return product.id; }));
                dataModule.cloneInitialProducts().forEach(function (product) {
                    if (!existingIds.has(product.id)) { source.push(product); needsSeedSave = true; }
                });
            }
        }
        this._products = source.map(cloneProduct);
```
```js
_saveToStorage() {
    if (!this._storage || typeof this._storage.setItem !== 'function') {
        return;
    }
    try {
        this._storage.setItem(STORAGE_KEY, JSON.stringify(this._products));
    } catch (err) {
        // Ignora falhas de quota ou restrição de storage sem quebrar o fluxo em memória
    }
}
```

### De onde vem cada valor/variável?
- `source` (`data.js` linha 70): URL absoluta de `products-data.json` resolvida a partir do endereço do próprio `<script src="js/data.js">` (`document.currentScript.src`).
- `rows`: array JSON retornado por `response.json()`, validado em `setProducts(rows)` (`data.js` linhas 33–46) quanto a IDs únicos e `storeId` válido.
- `this._storage`: vem de `getDefaultStorage()` (`store.js` linhas 111–120), que retorna `window.localStorage` (ou `null` em ambientes sem storage).
- `stored`: vem de `this._loadFromStorage()` (`store.js` linhas 233–264), que lê `amazoff:products:v2` (com fallback para `v1` e `sessionStorage`), faz `JSON.parse` e valida integridade.
- `this._products`: cópia profunda (`source.map(cloneProduct)`) usada em memória. Toda operação de escrita chama `_saveToStorage()` para gravar `JSON.stringify(this._products)` no `localStorage`.

---

## 1.2 Por que precisa rodar em servidor HTTP local (e não abrindo o HTML direto)?

- `frontend/js/data.js` (linha 73) carrega `js/products-data.json` usando `fetch(source)`.
- Navegadores bloqueiam `fetch()` para arquivos locais via protocolo `file://` por política de CORS.
- Por isso iniciamos com `python3 -m http.server 8000 --directory frontend` e acessamos `http://localhost:8000/`. Se alguém abrir via `file://`, `showLoadError()` (`data.js` linhas 48–57) exibe um alerta amigável explicando o motivo.

---

## 1.3 Como os produtos aparecem na Home (`index.html`)?

### Resumo do fluxo
1. `index.html` carrega os scripts com `defer` em ordem de dependência (`data.js` → `store.js` → `account.js` → `catalog.js` → `product-details.js` → `app.js`).
2. `data.js` cria a Promise `AmazOFF.dataReady` após o `fetch` do JSON.
3. `store.js` aguarda `dataReady`, instancia `ProductStore` e cria `AmazOFF.storeReady`.
4. `catalog.js` aguarda `AmazOFF.waitForStore(init)`, popula os filtros de categoria, registra os eventos e chama `render()`.
5. `render()` pede a lista filtrada à store (`namespace.store.list(filterState)`), monta um `<article>` por produto via `createProductCard(product)` e injeta tudo em `<div id="catalog-root">`.

### Trechos de código

**1) Scripts e container da vitrine** — `frontend/index.html` (linhas 8–13 e 79)
```html
<script defer src="js/data.js"></script>
<script defer src="js/store.js"></script>
<script defer src="js/account.js"></script>
<script defer src="js/catalog.js"></script>
<script defer src="js/product-details.js"></script>
<script defer src="js/app.js"></script>
...
<div id="catalog-root" class="catalog-root" aria-live="polite"></div>
```

**2) Espera pela store e inicialização** — `frontend/js/catalog.js` (linhas 484–495 e 516–520)
```js
function init() {
    if (initialized) { return; }
    initialized = true;

    populateCategories();
    bindEvents();
    render();
    const productId = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('produto') : null;
    if (productId && namespace.productDetails) namespace.productDetails.open(productId);
}
...
if (typeof document !== 'undefined') {
    const start = function () { namespace.waitForStore(init); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
}
```

**3) Renderização da grade e criação de cada card** — `frontend/js/catalog.js` (linhas 241–258 e 349–404)
```js
function render(products, container) {
    if (typeof document === 'undefined') { return; }

    const target = container || getElement('catalog-root');
    if (!target) { return; }

    let items = products;
    if (!Array.isArray(items)) {
        if (namespace.store && typeof namespace.store.list === 'function') {
            items = namespace.store.list(filterState);
        } else if (namespace.store && typeof namespace.store.getAll === 'function') {
            items = namespace.store.getAll();
        } else {
            items = [];
        }
    }

    clearElement(target);
    // Se items.length === 0, renderiza estado vazio com botão "Limpar filtros" (linhas 372-394)

    const summary = createElement('p', 'catalog-summary', buildSummaryText(items.length));
    const grid = createElement('div', 'catalog-grid');
    items.forEach(function (product) {
        grid.appendChild(createProductCard(product));
    });

    target.appendChild(summary);
    target.appendChild(grid);
}
```
```js
function createProductCard(product) {
    const availability = getAvailabilityMeta(product ? product.estoque : 0);
    const cardClass = availability.status === 'out'
        ? 'surface-card product-card product-card--out'
        : 'surface-card product-card';
    const card = createElement('article', cardClass);
    if (product && product.id !== undefined && product.id !== null) {
        card.setAttribute('data-product-id', String(product.id));
    }
    // Monta imagem/fallback, categoria, marca, título (data-open-details), média, preço,
    // disponibilidade, botão "Ver detalhes" (data-open-details) e botão carrinho (data-add-cart)
    return card;
}
```

### De onde vem cada valor/variável?
- `namespace`: criado no topo do arquivo (`global.AmazOFF || (global.AmazOFF = {})`, linha 4); aponta para `window.AmazOFF`.
- `namespace.waitForStore(init)`: definido em `data.js` (linhas 86–90); espera `namespace.storeReady` (`store.js` linhas 711–715).
- `products` e `container` em `render(products, container)`: parâmetros opcionais. Na Home, `init()` chama `render()` sem argumentos, então `target` cai em `#catalog-root` (`index.html` linha 79) e `items` vem de `namespace.store.list(filterState)`.
- `filterState`: objeto local em `catalog.js` (linhas 8–11) com `{ search: '', categoria: '' }`.
- `availability`: retornado por `getAvailabilityMeta(product.estoque)` (`catalog.js` linhas 34–53), que compara o estoque com o limite da store (`resolveLowStockThreshold()`, padrão `5`) e devolve `{ status: 'out' | 'low' | 'available', label }`.

---

## 1.4 Busca por nome, filtro por categoria (sem acento) e fallback de imagem

- **Busca e filtros (`catalog.js` L415–L457 + `store.js` L68–L77 e L422–L439):** digitar em `#catalog-search-input`, mudar `#catalog-category-select` ou clicar nos botões de categoria chama `setFilters(...)`, que atualiza `filterState` e chama `render()`. A filtragem ocorre em `store.list(filters)` usando `normalizeSearchText()`:
```js
function normalizeSearchText(value) {
    if (typeof value !== 'string') { return ''; }
    return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
```
  > `.normalize('NFD')` separa letra e acento e a regex remove os acentos — assim `"eletronicos"` encontra `"Eletrônicos"`.
- **Fallback de imagem (`catalog.js` L173–L207):** se `product.imagem` estiver vazio, renderiza `createFallbackElement(product)` (`"Sem imagem"` + categoria). Se houver imagem mas falhar ao carregar, `img.onerror` substitui automaticamente pelo mesmo fallback visual.

> **Gancho de transição para o Integrante 2:** *"Agora que os produtos estão carregados e filtrados na vitrine, o [Nome do Integrante 2] vai mostrar toda a jornada do cliente: modal de detalhes, envio de avaliações, conta/loja e o fluxo do carrinho até a compra."*

---
---

# PARTE 2 — Integrante 2: Jornada do Cliente (Detalhes, Avaliações, Conta & Carrinho)

> **Arquivos para deixar abertos:** `frontend/index.html` (linhas 84–138), `frontend/carrinho.html`, `frontend/js/product-details.js`, `frontend/js/account.js`, `frontend/js/store.js` (linhas 294–343, 458–511 e 654–676).
> **Objetivo na fala:** mostrar o uso do `<dialog>` nativo para detalhes, o envio de avaliação com recálculo dinâmico da média, a relação conta–loja e o fluxo de carrinho + compra atômica.

## 2.1 Como funciona o modal de detalhes do produto?

### Resumo do fluxo
1. O modal usa a tag HTML nativa `<dialog id="product-detail-dialog">` em `frontend/index.html` (linhas 84–138).
2. Tanto o título do produto quanto o botão **"Ver detalhes"** no card recebem `data-open-details="<id>"`.
3. `catalog.js` usa **event delegation** em `#catalog-root` e chama `namespace.productDetails.open(productId)`. (Também abre direto pela URL `index.html?produto=<id>`, tratado em `catalog.js` linhas 493–494.)
4. `product-details.js` busca o produto na store, monta o conteúdo em `#product-detail-content` (foto/fallback, link `"Vendido por"`, nota média, preço, estoque, aviso de esgotado se `estoque === 0`, descrição, ficha técnica `<dl>` e histórico de avaliações), guarda `currentProductId`, reseta o formulário de avaliação e chama `dialog.showModal()`.
5. Fecha clicando em **"Fechar"** (`[data-close-detail]`), clicando fora da caixa (`event.target === dialog`) ou apertando `Escape` (evento nativo `close` do `<dialog>`).

### Trechos de código

**1) Disparo ao clicar no card** — `frontend/js/catalog.js` (linhas 459–473)
```js
const catalogRoot = getElement('catalog-root');
if (catalogRoot) {
    catalogRoot.addEventListener('click', function (event) {
        const detailTrigger = event.target && typeof event.target.closest === 'function'
            ? event.target.closest('[data-open-details]')
            : null;
        if (!detailTrigger) { return; }
        const productId = detailTrigger.getAttribute('data-open-details');
        if (productId && namespace.productDetails && typeof namespace.productDetails.open === 'function') {
            namespace.productDetails.open(productId);
        }
    });
}
```

**2) Abertura do `<dialog>` e renderização** — `frontend/js/product-details.js` (linhas 177–203, 272–277 e 292–315)
```js
function renderProductDetails(productId) {
    const content = getElement('product-detail-content');
    if (!content || !namespace.store) { return null; }

    const product = namespace.store.getById(productId);
    clearElement(content);
    // ...
    const average = namespace.store.getAverageRating(product.id);
    const reviews = Array.isArray(product.reviews) ? product.reviews : [];
    // ... monta mídia, categoria/marca, link da loja (getStoreById), título, nota média,
    // preço, disponibilidade, descrição e ficha técnica (detail-specs) ...
    content.appendChild(grid);
    content.appendChild(renderReviewsSection(reviews, average));
    return product;
}

function open(productId) {
    const product = renderProductDetails(productId);
    if (!product) { return false; }

    currentProductId = product.id;
    resetReviewForm();

    const dialog = getElement('product-detail-dialog');
    if (dialog) {
        if (typeof dialog.showModal === 'function') {
            if (!dialog.open) { dialog.showModal(); }
        } else {
            dialog.open = true;
            if (typeof dialog.setAttribute === 'function') { dialog.setAttribute('open', ''); }
        }
    }
    return true;
}
```

**3) Fechamento (botão, backdrop e `Escape`)** — `frontend/js/product-details.js` (linhas 388–407)
```js
const dialog = getElement('product-detail-dialog');
if (dialog && typeof dialog.addEventListener === 'function') {
    dialog.addEventListener('click', function (event) {
        if (event.target === dialog) { close(); return; }
        const closeBtn = event.target && typeof event.target.closest === 'function'
            ? event.target.closest('[data-close-detail]')
            : null;
        if (closeBtn) { close(); }
    });

    dialog.addEventListener('close', function () {
        currentProductId = null;
        resetReviewForm();
    });
}
```

### De onde vem cada valor/variável?
- `detailTrigger`: botão do título ou `"Ver detalhes"` clicado dentro de `#catalog-root` (`catalog.js` linhas 270 e 287).
- `productId`: string vinda do atributo `data-open-details` (ou de `?produto=` na URL em `catalog.js` linha 493).
- `currentProductId`: variável de módulo em `product-details.js` (linha 5) que guarda o `id` numérico do produto aberto — usada pelo formulário de avaliação para saber **qual** produto avaliar.
- `content` e `dialog`: elementos `#product-detail-content` e `#product-detail-dialog` em `frontend/index.html` (linhas 85 e 102).
- `average`: retornado por `namespace.store.getAverageRating(product.id)` (`store.js` linhas 466–478), ou `null` quando não há avaliações.
- `shop`: retornado por `namespace.store.getStoreById(product.storeId)` (`store.js` linhas 347–350) para montar o link `"Vendido por: <nome>"`.

---

## 2.2 Como posta uma avaliação (e atualiza a média)?

### Resumo do fluxo
1. Dentro do `<dialog>` (`index.html` linhas 104–136) está o `<form id="product-review-form">` com `#review-score` (1 a 5) e `#review-comment`.
2. Ao enviar, `handleReviewSubmit` (`product-details.js`) chama `event.preventDefault()`, valida nota e comentário e chama `namespace.store.addReview(currentProductId, {...})`.
3. `store.addReview()` revalida no domínio, cria o objeto com `id` sequencial e `criadoEm` em ISO, adiciona em `product.reviews` e salva no `localStorage`.
4. `handleReviewSubmit` re-renderiza o modal (`renderProductDetails(currentProductId)`) — exibindo a avaliação mais recente no topo (`.slice().reverse()`, linha 157) — e chama `namespace.catalog.render()` para atualizar a média de estrelas no card da Home imediatamente.

### Trechos de código

**1) Envio do formulário de avaliação** — `frontend/js/product-details.js` (linhas 333–385)
```js
function handleReviewSubmit(event) {
    if (event && typeof event.preventDefault === 'function') { event.preventDefault(); }

    if (currentProductId === null || !namespace.store) {
        setFormFeedback('error', 'Selecione um produto antes de enviar uma avaliação.');
        return false;
    }

    const scoreEl = getElement('review-score');
    const commentEl = getElement('review-comment');
    const scoreValue = scoreEl ? Number(scoreEl.value) : NaN;
    const commentValue = commentEl ? String(commentEl.value || '') : '';

    if (!Number.isFinite(scoreValue) || scoreValue < 1 || scoreValue > 5) {
        setFormFeedback('error', 'Selecione uma nota válida entre 1 e 5.');
        return false;
    }
    if (!commentValue.trim()) {
        setFormFeedback('error', 'Escreva um comentário antes de enviar sua avaliação.');
        return false;
    }

    try {
        namespace.store.addReview(currentProductId, {
            nota: scoreValue,
            comentario: commentValue,
            autorId: namespace.account && namespace.account.currentUser() ? namespace.account.currentUser().id : null,
            autorNome: namespace.account && namespace.account.currentUser() ? namespace.account.currentUser().nome : ''
        });
    } catch (err) {
        setFormFeedback('error', err && err.message ? err.message : 'Não foi possível registrar a avaliação.');
        return false;
    }

    if (scoreEl) { scoreEl.value = '5'; }
    if (commentEl) { commentEl.value = ''; }

    renderProductDetails(currentProductId);
    setFormFeedback('success', 'Avaliação registrada com sucesso!');

    if (namespace.catalog && typeof namespace.catalog.render === 'function') {
        namespace.catalog.render();
    }
    return true;
}
```

**2) Gravação da avaliação e cálculo dinâmico da média** — `frontend/js/store.js` (linhas 466–511)
```js
getAverageRating(productId) {
    const product = this._findProductById(productId);
    if (!product) { throw createDomainError('PRODUCT_NOT_FOUND', 'Produto não encontrado.'); }
    if (!Array.isArray(product.reviews) || product.reviews.length === 0) { return null; }
    const total = product.reviews.reduce(function (sum, review) { return sum + review.nota; }, 0);
    return Math.round((total / product.reviews.length) * 100) / 100;
}

addReview(productId, reviewInput) {
    const product = this._findProductById(productId);
    if (!product) { throw createDomainError('PRODUCT_NOT_FOUND', 'Produto não encontrado para avaliação.'); }
    // ... valida nota (1..5) e comentário não vazio ...
    const newReview = {
        id: this._nextReviewId++,
        produtoId: product.id,
        nota: Math.round(nota * 10) / 10,
        comentario: reviewInput.comentario.trim(),
        autorId: reviewInput.autorId || null,
        autorNome: typeof reviewInput.autorNome === 'string' ? reviewInput.autorNome : '',
        criadoEm: new Date().toISOString()
    };
    product.reviews.push(newReview);
    this._saveToStorage();
    return cloneReview(newReview);
}
```

### De onde vem cada valor/variável?
- `currentProductId`: salvo quando `open(productId)` abriu o modal (`product-details.js` linha 298).
- `scoreValue` e `commentValue`: lidos de `#review-score` e `#review-comment` em `index.html` (linhas 110 e 122).
- `autorId` e `autorNome`: vêm de `namespace.account.currentUser()` (`account.js` linhas 6–10). Se o visitante não estiver logado, ficam `null` e `''` — qualquer visitante pode avaliar, e se estiver logado a avaliação aparece também no perfil.
- `this._nextReviewId`: calculado em `_computeNextReviewId()` (`store.js` linhas 394–406) pegando `maiorId + 1` das avaliações existentes.
- **Por que a média é calculada dinamicamente?** Para evitar inconsistência de dado redundante (`AMAZOFF.md` linha 79).

---

## 2.3 Como funciona a relação usuário–loja–produto e quais são as limitações?

- Ao criar conta (`account.js` linhas 139–150), a senha passa por `digest(password)` (`account.js` linhas 17–25, usando Web Crypto `SHA-256`) e `store.ensureUserStore(newUser.id)` (`store.js` linhas 323–343) cria automaticamente uma loja (`store-user-<id>`) vinculada ao usuário.
- Todo produto criado recebe `storeId: ownerStore.id`, e todas as operações de escrita (`create`, `update`, `updateStock`, `remove`) validam a propriedade na store (`_getOwnedStore` / `_requireOwnedProduct` / `_ownsProduct`, `store.js` linhas 299–320).
- **Transparência sobre limitações:** como esta entrega é 100% frontend com `localStorage`, autenticação, autorização e checkout são simulações client-side (um usuário poderia editar o `localStorage` no DevTools). Numa integração futura com backend (`amazoff-backend/`), essas validações migrariam para o servidor.

---

## 2.4 Como adicionar no carrinho (e finalizar a compra)?

### Resumo do fluxo
1. Na renderização de cada card (`catalog.js` linhas 290–299), o botão de carrinho recebe `data-add-cart="<id>"` (e fica `disabled` se `estoque === 0`).
2. `account.js` registra um listener global de clique no `document` (**event delegation**). Quando o clique vem de `[data-add-cart]`, chama `addCart(add.dataset.addCart)` e exibe o toast `"Adicionado ao carrinho"`.
3. `addCart(id)` consulta o produto na store, valida o estoque disponível, incrementa a quantidade (ou adiciona `{ id, quantidade: 1 }`) em `amazoff:cart:v1` no `localStorage` e chama `refreshHeader()` para atualizar o badge `#cart-count`.
4. Em `carrinho.html`, `renderCart(root)` lista os itens, permite mudar quantidades (validando contra `p.estoque`) ou remover, e no clique em `#checkout` chama `store.purchase(cart)`:
   - valida **todos** os itens antes de alterar qualquer produto (compra atômica);
   - subtrai `estoque` e incrementa `quantidadeVendida`;
   - grava o pedido em `amazoff:orders:v1` e limpa `amazoff:cart:v1`.

### Trechos de código

**1) Botão de carrinho no card da vitrine** — `frontend/js/catalog.js` (linhas 290–299)
```js
const buyBtn = createElement('button', 'product-card__cart-btn');
buyBtn.type = 'button';
buyBtn.disabled = availability.status === 'out';
const cartLabel = availability.status === 'out' ? 'Produto sem estoque' : 'Adicionar ' + product.nome + ' ao carrinho';
buyBtn.setAttribute('aria-label', cartLabel);
buyBtn.setAttribute('data-label', cartLabel);
buyBtn.title = availability.status === 'out' ? 'Produto sem estoque' : 'Adicionar ao carrinho';
buyBtn.setAttribute('data-add-cart', String(product.id));
buyBtn.innerHTML = '<svg class="cart-icon" ...></svg>';
actions.appendChild(buyBtn);
```

**2) Event delegation + toast visual** — `frontend/js/account.js` (linhas 245–258)
```js
document.addEventListener('click', e => {
    if (e.target.closest('[data-account-login]')) { openAuth('login'); return; }
    if (!e.target.closest('#account-slot')) document.querySelectorAll('.account-menu').forEach(m => m.hidden = true);
    const add = e.target.closest('[data-add-cart]');
    if (add && !add.disabled) {
        addCart(add.dataset.addCart);
        add.classList.add('is-added');
        add.setAttribute('aria-label', 'Produto adicionado ao carrinho');
        const toast = document.getElementById('cart-feedback-toast') || document.body.appendChild(document.createElement('div'));
        toast.id = 'cart-feedback-toast'; toast.className = 'cart-feedback-toast'; toast.setAttribute('role', 'status'); toast.textContent = 'Adicionado ao carrinho'; toast.hidden = false;
        clearTimeout(toast._timer); toast._timer = setTimeout(() => { toast.hidden = true; }, 1300);
        setTimeout(() => { if (document.body.contains(add)) { add.classList.remove('is-added'); add.setAttribute('aria-label', add.dataset.label || 'Adicionar ao carrinho'); } }, 1300);
    }
});
```

**3) `addCart(id)` e contador no header** — `frontend/js/account.js` (linhas 122 e 168–173)
```js
const count = document.getElementById('cart-count');
if (count) count.textContent = read(keys.cart, []).reduce((sum, row) => sum + row.quantidade, 0);
```
```js
function addCart(id) {
    const product = window.AmazOFF.store.getById(id); if (!product || product.estoque < 1) { alert('Este produto está sem estoque.'); return; }
    const cart = read(keys.cart, []); const row = cart.find(x => x.id === product.id);
    if (row) { if (row.quantidade >= product.estoque) { alert('Quantidade máxima disponível: ' + product.estoque + '.'); return; } row.quantidade++; } else cart.push({ id: product.id, quantidade: 1 });
    write(keys.cart, cart); refreshHeader();
}
```

**4) Compra atômica na store** — `frontend/js/store.js` (linhas 654–676)
```js
purchase(items) {
    if (!Array.isArray(items) || !items.length) throw createDomainError('VALIDATION_ERROR', 'O carrinho está vazio.');
    const grouped = new Map();
    items.forEach((item) => {
        const id = parsePositiveId(item && item.id);
        const quantity = parseValidStock(item && item.quantidade);
        if (id === null || quantity < 1) throw createDomainError('VALIDATION_ERROR', 'Item ou quantidade inválida no carrinho.');
        grouped.set(id, (grouped.get(id) || 0) + quantity);
    });
    const checked = Array.from(grouped.entries()).map(([id, quantity]) => {
        const product = this._findProductById(id);
        if (!product || quantity < 1 || quantity > product.estoque) {
            throw createDomainError('STOCK_ERROR', 'Estoque insuficiente para ' + (product ? product.nome : 'um produto') + '. Revise o carrinho.');
        }
        return { product: product, quantity: quantity };
    });
    checked.forEach(function (item) {
        item.product.estoque -= item.quantity;
        item.product.quantidadeVendida = (item.product.quantidadeVendida || 0) + item.quantity;
    });
    this._saveToStorage();
    return checked.map(function (item) { return { id: item.product.id, nome: item.product.nome, preco: item.product.preco, quantidade: item.quantity, storeId: item.product.storeId }; });
}
```

### De onde vem cada valor/variável?
- `add`: `<button>` encontrado por `e.target.closest('[data-add-cart]')` no clique.
- `add.dataset.addCart`: lê o atributo `data-add-cart` definido em `catalog.js` linha 297 (string com o `product.id`).
- `product` em `addCart(id)`: buscado em tempo real em `window.AmazOFF.store.getById(id)` para validar o estoque atual.
- `cart`: array lido de `localStorage` via `read(keys.cart, [])` (`account.js` linha 4), chave `'amazoff:cart:v1'`.
- `row`: item já existente no carrinho com o mesmo `id`, ou `undefined` se for a primeira unidade.
- `items` em `store.purchase(items)`: array `cart` enviado pelo botão `#checkout` em `account.js` linha 239.

> **Gancho de transição para o Integrante 3:** *"Com toda a jornada do cliente concluída — dos detalhes e avaliações até a compra —, o [Nome do Integrante 3] vai apresentar o painel de gerenciamento da loja: cadastro, edição, exclusão e controle de estoque."*

---
---

# PARTE 3 — Integrante 3: Gerenciamento (CRUD & Estoque)

> **Arquivos para deixar abertos:** `frontend/gerenciamento.html`, `frontend/js/admin.js`, `frontend/js/product-form.js`, `frontend/js/store.js` (linhas 514–652 e 679–701).
> **Objetivo na fala:** explicar o CRUD completo (com destaque para o desacoplamento por `CustomEvent`, upload/otimização de imagem, **ID imutável** na edição, confirmação na exclusão e controle rápido de estoque).

## 3.1 Quando cria um novo produto, como é? E a edição?

### Pré-requisito de acesso e comunicação desacoplada
- `admin.js` (`init()`, linhas 852–873) exige usuário logado e lista apenas os produtos da loja dele (`store.getProductsForCurrentUser()`).
- Em vez de `admin.js` chamar `product-form.js` diretamente, ele dispara um **`CustomEvent('amazoff:admin-action')`** (`admin.js` linhas 556–566). O `product-form.js` escuta esse evento (linhas 506–523) e chama `openCreate()` ou `openEdit(productId)`.

### A) Fluxo de Criação (`Novo Produto`)
1. Clique em **"Novo Produto"** (`data-admin-action="create"`, `admin.js` linha 325) → `dispatchAdminAction('create')`.
2. `product-form.js` chama `openCreate()` (linhas 295–314): define `editingProductId = null`, limpa campos (`resetForm()`), configura `setFormMode('create')` (oculta `#product-id-field`) e abre `<dialog id="product-form-dialog">`.
3. Se escolher foto (`#product-image`), `optimizeImage(file)` (`product-form.js` linhas 48–77) redimensiona em `<canvas>` (máx. 1200 px), comprime em WebP/JPEG até 320 KB e salva o Data URL em `selectedImage`.
4. No campo Categoria (`#product-category`), `renderCategoryOptions()` (linhas 131–163) exibe um autocomplete insensível a acentos.
5. No submit (`handleSubmit`, linhas 429–501): lê (`readFormData`) e valida no DOM (`validateFormData`, linhas 227–272). Como `targetEditId === null`, chama `namespace.store.create(validation.values)` (`store.js` linhas 532–580), que revalida, pega a loja do usuário (`_getOwnedStore()`), gera `id` sequencial (`this._nextProductId++`), adiciona em `this._products`, persiste no `localStorage` e re-renderiza a tabela (`admin.render()`).

### B) Fluxo de Edição (`Editar`)
1. Clique em **"Editar"** na linha (`data-admin-action="edit"`, `data-product-id="<id>"`, `admin.js` linha 516) → `dispatchAdminAction('edit', productId)`.
2. `product-form.js` chama `openEdit(productId)` (linhas 371–405): busca produto do usuário (`store.getOwnedProduct(productId)`), guarda `editingProductId = product.id`, limpa erros, chama `setFormMode('edit', product.id)` (exibe `#product-id` como `readonly`, `gerenciamento.html` linha 106), preenche os campos via `fillForm(product)` (linhas 345–368) e abre o modal.
3. No submit (`handleSubmit`, linhas 455–464): como `targetEditId !== null`, chama `namespace.store.update(targetEditId, validation.values)` (`store.js` linhas 583–632), que verifica propriedade (`_requireOwnedProduct`), aplica a regra **RN-03** (impede alteração de `id` lançando `IMMUTABLE_ID`), valida campos, substitui `this._products[index] = updated`, salva no `localStorage` e re-renderiza a tabela.

### Trechos de código

**1) Disparo e escuta do evento customizado**
- `frontend/js/admin.js` (linhas 556–566):
```js
function dispatchAdminAction(action, productId) {
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function' || typeof CustomEvent !== 'function') {
        return false;
    }
    const event = new CustomEvent('amazoff:admin-action', {
        detail: { action: action, productId: productId },
        cancelable: true
    });
    window.dispatchEvent(event);
    return event.defaultPrevented;
}
```
- `frontend/js/product-form.js` (linhas 506–523):
```js
window.addEventListener('amazoff:admin-action', function (event) {
    if (!event || !event.detail) { return; }
    if (event.detail.action === 'create') {
        if (typeof event.preventDefault === 'function') { event.preventDefault(); }
        openCreate();
        return;
    }
    if (event.detail.action === 'edit') {
        if (typeof event.preventDefault === 'function') { event.preventDefault(); }
        openEdit(event.detail.productId);
    }
});
```

**2) Submit unificado (cria ou edita)** — `frontend/js/product-form.js` (linhas 439–476)
```js
const rawData = readFormData();
const validation = validateFormData(rawData);

if (!validation.valid) {
    Object.keys(validation.errors).forEach(function (fieldKey) {
        showFieldError(fieldKey, validation.errors[fieldKey]);
    });
    setFormFeedback('Corrija os campos destacados antes de salvar o produto.');
    return false;
}
...
const targetEditId = editingProductId;
let savedProduct;
try {
    if (targetEditId !== null) {
        savedProduct = namespace.store.update(targetEditId, validation.values);
    } else {
        savedProduct = namespace.store.create(validation.values);
    }
} catch (err) {
    setFormFeedback(err && err.message ? err.message : 'Não foi possível salvar o produto.');
    return false;
}
close();
```

**3) `create()` e `update()` na store** — `frontend/js/store.js` (linhas 532–580 e 583–632)
```js
// CREATE (trecho principal)
const ownerStore = this._getOwnedStore();
// ... gera resolvedId via this._nextProductId++ ...
const newProduct = {
    id: resolvedId, nome: nome, descricao: descricao, preco: preco,
    categoria: categoria, marca: marca, imagem: imagem, estoque: estoque,
    storeId: ownerStore.id, quantidadeVendida: 0,
    criadoEm: new Date().toISOString(), reviews: []
};
this._products.push(newProduct);
this._saveToStorage();
return cloneProduct(newProduct);
```
```js
// UPDATE (trecho principal)
const current = this._requireOwnedProduct(numericId);
// RN-03: id do produto é imutável após o cadastro.
if (patch.id !== undefined && patch.id !== null && patch.id !== '' && Number(patch.id) !== current.id) {
    throw createDomainError('IMMUTABLE_ID', 'O código (id) do produto é imutável após o cadastro.');
}
const updated = cloneProduct(current);
// ... valida e aplica apenas os campos presentes em patch ...
this._products[index] = updated;
this._saveToStorage();
return cloneProduct(updated);
```

### De onde vem cada valor/variável?
- `editingProductId` (`product-form.js` linha 6): `null` em `openCreate()` e `product.id` em `openEdit(productId)`. Decide entre `create()` e `update()`.
- `targetEditId` (`product-form.js` linha 455): cópia local feita antes de `close()` (pois `close()` zera `editingProductId`), usada depois na mensagem de sucesso (`'atualizado'` vs `'cadastrado'`).
- `rawData`: retornado por `readFormData()` (linhas 214–224), lendo os inputs de `FIELD_IDS` (linhas 14–22) e a variável `selectedImage`.
- `validation`: retornado por `validateFormData(rawData)` (linhas 227–272) com `{ valid, errors, values }` já higienizados.
- `ownerStore`: retornado por `this._getOwnedStore()` (`store.js` linhas 299–305) a partir da sessão atual.

---

## 3.2 Como é a exclusão de um produto?

### Resumo do fluxo
1. Botão **"Excluir"** (`admin.js` linha 518) com `data-admin-action="delete"` e `data-product-id="<id>"`.
2. Event delegation em `#admin-root` (`admin.js` linhas 769–779) → `handleAction('delete', productId)` → `handleDelete(productId)`.
3. `handleDelete(productId)` checa se o produto pertence ao usuário (`store.getOwnedProduct`), pede confirmação via `window.confirm` (`confirmDelete`), chama `store.remove(product.id)`.
4. `store.remove(id)` valida o ID, checa propriedade (`_ownsProduct`), remove com `this._products.splice(index, 1)` e salva no `localStorage`.
5. `handleDelete` limpa estados pendentes (fecha modal de detalhes se estivesse aberto, limpa `editingStockProductId`), mostra feedback de sucesso e chama `render()`.

### Trechos de código

**1) Confirmação e exclusão no painel** — `frontend/js/admin.js` (linhas 87–93 e 569–618)
```js
function confirmDelete(product) {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
        const label = product && product.nome ? product.nome : '#' + (product ? product.id : '');
        return window.confirm('Deseja excluir o produto "' + label + '" (Código #' + product.id + ')?');
    }
    return true;
}
```
```js
function handleDelete(productId) {
    if (!namespace.store) { return false; }

    const product = typeof namespace.store.getOwnedProduct === 'function'
        ? namespace.store.getOwnedProduct(productId)
        : namespace.store.getById(productId);
    if (!product) {
        setFeedback('error', 'Produto não encontrado para exclusão.');
        return false;
    }

    if (!confirmDelete(product)) { return false; }

    const removed = typeof namespace.store.remove === 'function'
        ? namespace.store.remove(product.id)
        : false;
    if (!removed) {
        setFeedback('error', 'Não foi possível excluir o produto selecionado.');
        return false;
    }

    // Fecha modal de detalhes se for o mesmo produto, atualiza vitrine e limpa editor inline de estoque
    if (editingStockProductId === product.id) { editingStockProductId = null; }
    setFeedback('success', 'Produto "' + product.nome + '" (#' + product.id + ') excluído com sucesso.');
    render();
    return true;
}
```

**2) Remoção definitiva na store** — `frontend/js/store.js` (linhas 514–529)
```js
remove(id) {
    const numericId = parsePositiveId(id);
    if (numericId === null) { return false; }
    const index = this._products.findIndex(function (product) { return product.id === numericId; });
    if (index === -1) { return false; }
    if (!this._ownsProduct(this._products[index])) return false;
    this._products.splice(index, 1);
    this._saveToStorage();
    return true;
}
```

### De onde vem cada valor/variável?
- `productId`: lido de `data-product-id` do botão clicado em `admin.js` (linha 777).
- `product`: retornado por `namespace.store.getOwnedProduct(productId)` (`store.js` linhas 363–366).
- `removed`: booleano retornado por `store.remove(product.id)`.
- `numericId` e `index`: em `store.remove`, `parsePositiveId(id)` valida o ID e `index` é a posição no array `this._products` para o `splice(index, 1)`.

---

## 3.3 Como funciona o ajuste rápido de estoque e o alerta de estoque baixo?

- **Ajuste inline:** clicar em **"Estoque"** (`data-admin-action="stock"`) chama `openStockEditor(productId)` (`admin.js` linhas 348–362), guarda `editingStockProductId = product.id` e re-renderiza a linha com `-`, input numérico, `+`, **Salvar** e **Cancelar** (`createStockEditorCell`, linhas 422–472). Aceita `Enter` para salvar e `Escape` para cancelar (`admin.js` linhas 807–813). Ao salvar, chama `store.updateStock(productId, numericStock)` (`store.js` linhas 635–652).
- **Estoque baixo:** limite padrão `5`, configurável em `#admin-low-stock-threshold` (`updateLowStockThreshold`, `admin.js` linhas 223–236) e salvo em `amazoff:lowStockThreshold:v2`. Itens com `estoque <= limite` ganham selo `"Estoque baixo"` ou `"Sem estoque"` e podem ser filtrados pelo checkbox `"Mostrar apenas estoque baixo"`.
- **Busca administrativa:** em `gerenciamento.html`, `admin.js` (linhas 121–144) também permite buscar por `todos`, `id`, `nome` ou `categoria` sem acento.

> **Fechamento do Integrante 3:** *"Com isso fechamos o ciclo completo da aplicação — da vitrine, avaliações e compra até o gerenciamento completo de produtos e estoque. Ficamos à disposição para dúvidas."*

---
---

## Mapa Rápido: Requisitos da disciplina (`AMAZOFF.md`) × Código × Responsável

| Requisito (`frontend/AMAZOFF.md`) | Onde está implementado | Integrante |
|---|---|---|
| **Exibir catálogo (preço, imagem, categoria)** | `index.html` (`#catalog-root`), `catalog.js` (`render`, `createProductCard`, `createMediaElement`) | Integrante 1 |
| **Armazenamento / persistência** | `products-data.json`, `data.js` (`fetch`), `store.js` (`ProductStore`, `localStorage`) | Integrante 1 |
| **Pesquisar por nome e filtrar por categoria** | `catalog.js` (`setFilters`, `populateCategories`), `store.js` (`list`, `normalizeSearchText`) | Integrante 1 |
| **Detalhes do produto** | `index.html` (`#product-detail-dialog`), `product-details.js` (`open`, `renderProductDetails`) | Integrante 2 |
| **Avaliar produtos e exibir média** | `product-details.js` (`handleReviewSubmit`, `renderReviewsSection`), `store.js` (`addReview`, `getAverageRating`) | Integrante 2 |
| **Contas, lojas, carrinho e compra (extras)** | `carrinho.html`, `account.js` (`addCart`, `renderCart`, `openAuth`), `store.js` (`ensureUserStore`, `purchase`) | Integrante 2 |
| **Cadastrar produtos** | `gerenciamento.html`, `product-form.js` (`openCreate`, `validateFormData`, `handleSubmit`), `store.js` (`create`) | Integrante 3 |
| **Editar produtos (ID imutável)** | `product-form.js` (`openEdit`, `setFormMode`, `fillForm`), `store.js` (`update` — RN-03 `IMMUTABLE_ID`) | Integrante 3 |
| **Excluir produtos** | `admin.js` (`confirmDelete`, `handleDelete`), `store.js` (`remove`) | Integrante 3 |
| **Estoque inline e estoque baixo (extras)** | `admin.js` (`openStockEditor`, `handleStockSave`, `updateLowStockThreshold`), `store.js` (`updateStock`, `getLowStock`) | Integrante 3 |
