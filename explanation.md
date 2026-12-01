# AmazOFF — Guia Técnico para Apresentação (`explanation.md`)

Este documento reúne respostas diretas, trechos reais do código (com arquivo e intervalo de linhas) e a **origem de cada variável/parâmetro** para responder às principais perguntas que o professor pode fazer durante a apresentação do projeto.

> **Base de requisitos considerada:** `frontend/AMAZOFF.md` (validação da especificação oficial da disciplina: CRUD de produtos, vitrine/catálogo, detalhes do produto, avaliações com média, busca por nome, filtro por categoria, controle de estoque e identidade visual) + evolução atual documentada em `frontend/README.md` (catálogo inicial de 150 produtos em JSON, `localStorage`, carrinho, contas e lojas).

---

## Índice Rápido

1. [Como os produtos aparecem na Home (`index.html`)?](#1-como-os-produtos-aparecem-na-home-indexhtml)
2. [Onde estão salvos os produtos?](#2-onde-estão-salvos-os-produtos)
3. [Como adicionar no carrinho (e finalizar a compra)?](#3-como-adicionar-no-carrinho-e-finalizar-a-compra)
4. [Como funciona o modal de detalhes do produto?](#4-como-funciona-o-modal-de-detalhes-do-produto)
5. [Como posta uma avaliação (e atualiza a média)?](#5-como-posta-uma-avaliação-e-atualiza-a-média)
6. [Quando cria um novo produto, como é? E a edição?](#6-quando-cria-um-novo-produto-como-é-e-a-edição)
7. [Como é a exclusão de um produto?](#7-como-é-a-exclusão-de-um-produto)
8. [Outras perguntas prováveis do professor](#8-outras-perguntas-prováveis-do-professor)
   - [8.1 Busca por nome e filtro por categoria (sem acento)](#81-como-funciona-a-busca-por-nome-e-o-filtro-por-categoria-inclusive-sem-acento)
   - [8.2 Imagens ausentes ou quebradas (fallback)](#82-como-vocês-lidam-com-imagens-ausentes-ou-quebradas)
   - [8.3 Estoque rápido inline e alerta de estoque baixo](#83-como-funciona-o-ajuste-rápido-de-estoque-e-o-alerta-de-estoque-baixo)
   - [8.4 Por que precisa rodar em servidor HTTP local?](#84-por-que-precisa-rodar-em-servidor-http-local-e-não-abrindo-o-html-direto)
   - [8.5 Contas, lojas e limitações de ser 100% frontend](#85-como-funciona-a-relação-usuário--loja--produto-e-quais-são-as-limitações)
9. [Mapa rápido: Requisitos da disciplina (`AMAZOFF.md`) × Código](#9-mapa-rápido-requisitos-da-disciplina-amazoffmd--código)

---

## Arquitetura em 1 frase (para abrir a explicação)

Todos os scripts usam o padrão **IIFE** (função autoexecutável) para não poluir o escopo global e compartilham um único objeto global chamado `window.AmazOFF` (referenciado nos arquivos como `namespace`), dividido por responsabilidade:
- `data.js`: carrega os 150 produtos iniciais (`products-data.json`) e as lojas mockadas;
- `store.js`: regra de negócio, validações, CRUD, avaliações, estoque e persistência em `localStorage`;
- `catalog.js` e `product-details.js`: vitrine, filtros, modal de detalhes e envio de avaliações (`index.html`);
- `admin.js` e `product-form.js`: tabela administrativa, busca, estoque rápido e modal de cadastro/edição (`gerenciamento.html`);
- `account.js`: login/cadastro, header, carrinho (`carrinho.html`), perfil, configurações e loja pública.

---

## 1. Como os produtos aparecem na Home (`index.html`)?

### Resumo do fluxo
1. `index.html` carrega os scripts com `defer` em ordem de dependência (`data.js` → `store.js` → `account.js` → `catalog.js` → `product-details.js` → `app.js`).
2. `data.js` faz um `fetch` para `js/products-data.json` e expõe a Promise `AmazOFF.dataReady`.
3. `store.js` aguarda `dataReady`, instancia `ProductStore` (carregando do `localStorage` ou dos dados iniciais) e expõe `AmazOFF.storeReady`.
4. `catalog.js` aguarda `AmazOFF.waitForStore(init)`, popula os filtros de categoria, registra os eventos e chama `render()`.
5. `render()` pede a lista filtrada à store (`namespace.store.list(filterState)`), monta um `<article>` por produto via `createProductCard(product)` e injeta tudo dentro da `<div id="catalog-root">`.

### Trechos de código

**1) Carregamento dos scripts e container da vitrine** — `frontend/index.html` (linhas 8–13 e 79)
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

**2) Espera assíncrona pela store e inicialização da vitrine** — `frontend/js/catalog.js` (linhas 484–495 e 516–520)
```js
function init() {
    if (initialized) {
        return;
    }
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

**3) Renderização dos cards na Home** — `frontend/js/catalog.js` (linhas 349–404)
```js
function render(products, container) {
    if (typeof document === 'undefined') {
        return;
    }

    const target = container || getElement('catalog-root');
    if (!target) {
        return;
    }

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
    // ... (se items.length === 0, renderiza estado vazio com botão "Limpar filtros")

    const summary = createElement('p', 'catalog-summary', buildSummaryText(items.length));
    const grid = createElement('div', 'catalog-grid');
    items.forEach(function (product) {
        grid.appendChild(createProductCard(product));
    });

    target.appendChild(summary);
    target.appendChild(grid);
}
```

**4) Montagem de cada card de produto** — `frontend/js/catalog.js` (linhas 241–311)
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
    // ... cria media (imagem ou fallback), categoria, marca, botão do título, nota média, preço formatado,
    // disponibilidade, botão "Ver detalhes" (data-open-details) e botão de carrinho (data-add-cart)
    return card;
}
```

### De onde vem cada valor/variável?
- `namespace`: criado no topo do arquivo (`const namespace = global.AmazOFF || (global.AmazOFF = {})`, linha 4); aponta para `window.AmazOFF`.
- `namespace.waitForStore(init)`: definido em `frontend/js/data.js` (linhas 86–90); aguarda `namespace.storeReady` (criado em `store.js` linhas 711–715 após o `fetch` do JSON terminar).
- `products` e `container` em `render(products, container)`: parâmetros opcionais (usados em testes ou renderizações customizadas). Na execução normal da Home, `init()` chama `render()` sem argumentos, então `target` cai no elemento `#catalog-root` de `index.html` (linha 79) e `items` é buscado de `namespace.store.list(filterState)`.
- `filterState`: objeto local de `catalog.js` (linhas 8–11) com `{ search: '', categoria: '' }`, atualizado sempre que o usuário digita na busca ou escolhe uma categoria.
- `product` em `createProductCard(product)`: cada objeto retornado pelo array `items` de `store.list()` (cópia clonada do produto na store).
- `availability`: retornado por `getAvailabilityMeta(product.estoque)` (`catalog.js` linhas 34–53), que compara o estoque com o limite configurado na store (`resolveLowStockThreshold()`, padrão `5`) e devolve `{ status: 'out' | 'low' | 'available', label: '...' }`.

---

## 2. Onde estão salvos os produtos?

### Resumo do fluxo
Os produtos têm **duas camadas**:
1. **Catálogo inicial (somente leitura):** `frontend/js/products-data.json` contém 150 produtos mockados (10 por categoria, 15 categorias). O arquivo JSON **nunca é modificado** pelo navegador.
2. **Estado vivo em memória + persistência no navegador (`localStorage`):** a classe `ProductStore` (`frontend/js/store.js`) mantém os produtos em memória no array `this._products` e espelha toda alteração no `localStorage` sob a chave `'amazoff:products:v2'`.

> **Importante para a apresentação:** Na especificação inicial (`AMAZOFF.md`), os dados ficavam em memória / `sessionStorage` (`v1`). Na versão atual (`frontend/README.md`), foi migrado para `localStorage` (`v2`) para não perder cadastros ao fechar a aba, mantendo compatibilidade de leitura com chaves antigas `v1` e `sessionStorage`.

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

**2) Carregamento na inicialização da `ProductStore` (memória + `localStorage`)** — `frontend/js/store.js` (linhas 5–13, 147–170, 233–276)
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
// Salva o estado atual dos produtos para manter alterações entre páginas e recarregamentos.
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
- `source` em `data.js` (linha 70): URL absoluta de `products-data.json` resolvida a partir do endereço do próprio `<script src="js/data.js">` (`document.currentScript.src`).
- `rows`: array JSON retornado por `response.json()`, validado em `setProducts(rows)` (`data.js` linhas 33–46) quanto a IDs únicos e `storeId` válido.
- `this._storage`: vem de `getDefaultStorage()` (`store.js` linhas 111–120), que retorna `window.localStorage` (ou `null` em ambientes sem storage).
- `stored`: vem de `this._loadFromStorage()` (`store.js` linhas 233–264), que lê `amazoff:products:v2` (com fallback para a chave legada `v1` e `sessionStorage`), faz `JSON.parse` e valida se todos os itens têm `id` positivo e `nome`.
- `this._products`: cópia profunda (`source.map(cloneProduct)`) usada em memória para todas as operações. Sempre que um produto é criado, editado, excluído, avaliado ou comprado, `_saveToStorage()` grava `JSON.stringify(this._products)` no `localStorage`.

---

## 3. Como adicionar no carrinho (e finalizar a compra)?

### Resumo do fluxo
1. Na renderização de cada card (`catalog.js`), o botão do ícone de carrinho recebe o atributo `data-add-cart="<id>"` (e fica `disabled` se o estoque for `0`).
2. `account.js` registra um listener global de clique no `document` (**event delegation**). Quando o clique vem de um elemento com `[data-add-cart]`, ele chama `addCart(add.dataset.addCart)`.
3. `addCart(id)` consulta o produto na store, verifica se há estoque disponível, incrementa a quantidade (ou insere `{ id, quantidade: 1 }`) na chave `amazoff:cart:v1` do `localStorage`, atualiza o contador `#cart-count` no cabeçalho (`refreshHeader()`) e exibe um toast `"Adicionado ao carrinho"`.
4. Na página `carrinho.html`, `renderCart(root)` lista os itens, permite mudar quantidade ou remover, e ao clicar em **Finalizar compra**, chama `store.purchase(cart)` que valida todos os itens de forma atômica, abate o estoque, incrementa `quantidadeVendida`, grava o pedido em `amazoff:orders:v1` e limpa o carrinho.

### Trechos de código

**1) Criação do botão no card da vitrine** — `frontend/js/catalog.js` (linhas 290–299)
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

**2) Captura do clique e feedback visual (toast)** — `frontend/js/account.js` (linhas 245–258)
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

**3) Inserção no carrinho e atualização do contador no header** — `frontend/js/account.js` (linhas 122 e 168–173)
```js
const count = document.getElementById('cart-count'); if (count) count.textContent = read(keys.cart, []).reduce((sum, row) => sum + row.quantidade, 0);
```
```js
function addCart(id) {
    const product = window.AmazOFF.store.getById(id); if (!product || product.estoque < 1) { alert('Este produto está sem estoque.'); return; }
    const cart = read(keys.cart, []); const row = cart.find(x => x.id === product.id);
    if (row) { if (row.quantidade >= product.estoque) { alert('Quantidade máxima disponível: ' + product.estoque + '.'); return; } row.quantidade++; } else cart.push({ id: product.id, quantidade: 1 });
    write(keys.cart, cart); refreshHeader();
}
```

**4) Finalização de compra atômica na store** — `frontend/js/store.js` (linhas 654–676)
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
- `add`: elemento `<button>` encontrado por `e.target.closest('[data-add-cart]')` no clique.
- `add.dataset.addCart`: lê o atributo HTML `data-add-cart` colocado por `catalog.js` linha 297 (contém o `product.id` como string).
- `product` em `addCart(id)`: buscado em tempo real na store via `window.AmazOFF.store.getById(id)` para garantir que o estoque checado seja o atual.
- `cart`: array lido de `localStorage` via `read(keys.cart, [])` (`account.js` linha 4), usando a chave `'amazoff:cart:v1'`.
- `row`: item já existente no array `cart` com o mesmo `id`, ou `undefined` se for a primeira unidade desse produto.
- `items` em `store.purchase(items)`: array `cart` passado pelo handler do botão `#checkout` em `account.js` linha 239 (`window.AmazOFF.store.purchase(cart)`).

---

## 4. Como funciona o modal de detalhes do produto?

### Resumo do fluxo
1. O modal usa a tag HTML nativa `<dialog id="product-detail-dialog">` em `frontend/index.html` (linhas 84–138).
2. Tanto o título do produto quanto o botão **"Ver detalhes"** no card recebem `data-open-details="<id>"`.
3. `catalog.js` escuta cliques em `#catalog-root` (event delegation) e chama `namespace.productDetails.open(productId)`. (Também é possível abrir direto pela URL `index.html?produto=<id>`, tratado em `catalog.js` linhas 493–494.)
4. `product-details.js` busca o produto na store, monta o conteúdo dentro de `#product-detail-content` (foto/fallback, loja vendedora, nota média, preço, estoque, descrição, ficha técnica `<dl>` e histórico de avaliações), guarda `currentProductId`, reseta o formulário de avaliação e chama `dialog.showModal()`.
5. O modal fecha clicando em **"Fechar"** (`[data-close-detail]`), clicando fora da caixa (backdrop: `event.target === dialog`) ou apertando `Escape` (evento nativo `close` do `<dialog>`).

### Trechos de código

**1) Disparo ao clicar no card** — `frontend/js/catalog.js` (linhas 459–473)
```js
const catalogRoot = getElement('catalog-root');
if (catalogRoot) {
    catalogRoot.addEventListener('click', function (event) {
        const detailTrigger = event.target && typeof event.target.closest === 'function'
            ? event.target.closest('[data-open-details]')
            : null;
        if (!detailTrigger) {
            return;
        }
        const productId = detailTrigger.getAttribute('data-open-details');
        if (productId && namespace.productDetails && typeof namespace.productDetails.open === 'function') {
            namespace.productDetails.open(productId);
        }
    });
}
```

**2) Abertura do `<dialog>`** — `frontend/js/product-details.js` (linhas 292–315)
```js
function open(productId) {
    const product = renderProductDetails(productId);
    if (!product) {
        return false;
    }

    currentProductId = product.id;
    resetReviewForm();

    const dialog = getElement('product-detail-dialog');
    if (dialog) {
        if (typeof dialog.showModal === 'function') {
            if (!dialog.open) {
                dialog.showModal();
            }
        } else {
            dialog.open = true;
            if (typeof dialog.setAttribute === 'function') {
                dialog.setAttribute('open', '');
            }
        }
    }
    return true;
}
```

**3) Montagem do conteúdo do modal** — `frontend/js/product-details.js` (linhas 177–277, resumido nos pontos-chave)
```js
function renderProductDetails(productId) {
    const content = getElement('product-detail-content');
    if (!content || !namespace.store) {
        return null;
    }

    const product = namespace.store.getById(productId);
    clearElement(content);
    // ...
    const average = namespace.store.getAverageRating(product.id);
    const reviews = Array.isArray(product.reviews) ? product.reviews : [];
    // ... monta detail-media, detail-meta, link "Vendido por" (store.getStoreById(product.storeId)),
    // título, média de avaliações, preço, disponibilidade, aviso de esgotado (se estoque === 0),
    // descrição, ficha técnica (detail-specs) e:
    content.appendChild(grid);
    content.appendChild(renderReviewsSection(reviews, average));

    return product;
}
```

**4) Fechamento (botão, backdrop e tecla `Escape`)** — `frontend/js/product-details.js` (linhas 388–407)
```js
const dialog = getElement('product-detail-dialog');
if (dialog && typeof dialog.addEventListener === 'function') {
    dialog.addEventListener('click', function (event) {
        if (event.target === dialog) {
            close();
            return;
        }
        const closeBtn = event.target && typeof event.target.closest === 'function'
            ? event.target.closest('[data-close-detail]')
            : null;
        if (closeBtn) {
            close();
        }
    });

    dialog.addEventListener('close', function () {
        currentProductId = null;
        resetReviewForm();
    });
}
```

### De onde vem cada valor/variável?
- `detailTrigger`: botão do título ou botão `"Ver detalhes"` clicado dentro de `#catalog-root` (ambos criados em `catalog.js` linhas 270 e 287 com `data-open-details`).
- `productId`: string vinda do atributo `data-open-details` (ou da query string `?produto=` em `catalog.js` linha 493).
- `currentProductId`: variável de módulo em `product-details.js` (linha 5) que guarda o `id` numérico do produto atualmente aberto no modal — é ela que o formulário de avaliação usa para saber **qual** produto está sendo avaliado.
- `content` e `dialog`: elementos `#product-detail-content` e `#product-detail-dialog` declarados em `frontend/index.html` (linhas 85 e 102).
- `average`: retornado por `namespace.store.getAverageRating(product.id)` (`store.js` linhas 466–478), ou `null` quando o produto ainda não tem avaliações.
- `shop`: retornado por `namespace.store.getStoreById(product.storeId)` (`store.js` linhas 347–350) para montar o link `"Vendido por: <nome>"` apontando para `loja.html?id=...`.

---

## 5. Como posta uma avaliação (e atualiza a média)?

### Resumo do fluxo
1. Dentro do próprio `<dialog id="product-detail-dialog">` em `index.html` (linhas 104–136) existe o `<form id="product-review-form">` com `<select id="review-score">` (1 a 5) e `<textarea id="review-comment">`.
2. Ao enviar, `handleReviewSubmit` (`product-details.js`) previne o recarregamento da página (`event.preventDefault()`), valida nota e comentário e chama `namespace.store.addReview(currentProductId, {...})`.
3. `store.addReview()` valida novamente no domínio, cria o objeto da avaliação com `id` sequencial e `criadoEm` em ISO, adiciona em `product.reviews` e persiste no `localStorage`.
4. Em seguida, `handleReviewSubmit` re-renderiza o modal (`renderProductDetails(currentProductId)`) — exibindo a nova avaliação no topo da lista (`.slice().reverse()` na linha 157) — e chama `namespace.catalog.render()` para atualizar imediatamente a média de estrelas no card da Home.

### Trechos de código

**1) Envio do formulário de avaliação** — `frontend/js/product-details.js` (linhas 333–385)
```js
function handleReviewSubmit(event) {
    if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
    }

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

**2) Gravação da avaliação e cálculo dinâmico da média na store** — `frontend/js/store.js` (linhas 466–511)
```js
getAverageRating(productId) {
    const product = this._findProductById(productId);
    if (!product) {
        throw createDomainError('PRODUCT_NOT_FOUND', 'Produto não encontrado.');
    }
    if (!Array.isArray(product.reviews) || product.reviews.length === 0) {
        return null;
    }
    const total = product.reviews.reduce(function (sum, review) {
        return sum + review.nota;
    }, 0);
    return Math.round((total / product.reviews.length) * 100) / 100;
}

addReview(productId, reviewInput) {
    const product = this._findProductById(productId);
    if (!product) {
        throw createDomainError('PRODUCT_NOT_FOUND', 'Produto não encontrado para avaliação.');
    }
    // ... valida reviewInput, nota entre 1 e 5 e comentário não vazio ...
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
- `scoreValue` e `commentValue`: lidos dos campos `#review-score` e `#review-comment` do formulário em `index.html` (linhas 110 e 122).
- `autorId` e `autorNome`: vêm de `namespace.account.currentUser()` (`account.js` linhas 6–10 e 264). Se o visitante não estiver logado, ficam `null` e `''` (ou seja, qualquer visitante pode avaliar, e se estiver logado a avaliação aparece também no perfil dele).
- `this._nextReviewId`: calculado na inicialização da store em `_computeNextReviewId()` (`store.js` linhas 394–406) pegando `maiorId + 1` entre todas as avaliações existentes.
- Por que a média não é um campo fixo salvo no produto? Porque `getAverageRating` calcula dinamicamente a partir de `product.reviews`, evitando inconsistência (explicado em `AMAZOFF.md` linha 79).

---

## 6. Quando cria um novo produto, como é? E a edição?

### Pré-requisito no Gerenciamento (`gerenciamento.html`)
Antes de cadastrar ou editar, `admin.js` (`init()`, linhas 852–873) verifica se há usuário logado (`namespace.account.currentUser()`). Se não houver, exibe um aviso e abre o modal de login. Quando logado, a tabela exibe **apenas os produtos da loja daquele usuário** (`store.getProductsForCurrentUser()`).

### Comunicação desacoplada entre `admin.js` e `product-form.js`
Em vez de `admin.js` chamar `product-form.js` diretamente, ele dispara um **evento customizado** (`CustomEvent('amazoff:admin-action')`) em `admin.js` (linhas 556–566). O `product-form.js` escuta esse evento (linhas 506–523) e decide se chama `openCreate()` ou `openEdit(productId)`. Isso desacopla a tabela do modal de formulário.

### A) Fluxo de Criação (`Novo Produto`)
1. Clique no botão **"Novo Produto"** (`data-admin-action="create"`, `admin.js` linha 325) → `handleAction` → `dispatchAdminAction('create')`.
2. `product-form.js` recebe `action === 'create'` e chama `openCreate()` (linhas 295–314):
   - define `editingProductId = null`;
   - limpa todos os inputs e erros (`resetForm()`);
   - configura `setFormMode('create')`: título `"Novo produto"`, botão `"Salvar produto"`, campo `#product-id-field` **oculto**;
   - abre `<dialog id="product-form-dialog">`.
3. Se o usuário escolher uma foto (`#product-image`, `type="file"`), `optimizeImage(file)` (`product-form.js` linhas 48–77) redimensiona a imagem num `<canvas>` (máx. 1200 px), converte para WebP/JPEG até 320 KB e salva o Data URL na variável `selectedImage`.
4. No campo Categoria (`#product-category`), ao focar ou digitar, `renderCategoryOptions()` (linhas 131–163) exibe um autocomplete customizado (`#product-category-dropdown`) insensível a acentos.
5. No submit (`handleSubmit`, linhas 429–501):
   - lê o formulário (`readFormData()`) e valida no DOM (`validateFormData()`, linhas 227–272);
   - como `targetEditId === null`, chama `namespace.store.create(validation.values)` (`store.js` linhas 532–580);
   - a store revalida os dados, obtém a loja do usuário (`this._getOwnedStore()`), gera o `id` sequencial (`this._nextProductId++`), cria o objeto com `storeId: ownerStore.id`, `quantidadeVendida: 0`, `reviews: []`, adiciona em `this._products` e salva no `localStorage`;
   - fecha o modal, mostra feedback de sucesso e re-renderiza a tabela (`namespace.admin.render()`).

### B) Fluxo de Edição (`Editar`)
1. Clique no botão **"Editar"** na linha do produto (`data-admin-action="edit"` e `data-product-id="<id>"`, `admin.js` linha 516) → `dispatchAdminAction('edit', productId)`.
2. `product-form.js` recebe `action === 'edit'` e chama `openEdit(productId)` (linhas 371–405):
   - busca o produto verificando propriedade (`store.getOwnedProduct(productId)`);
   - guarda `editingProductId = product.id`;
   - limpa o formulário (`resetForm()`);
   - configura `setFormMode('edit', product.id)`: título `"Editar produto #<id>"`, botão `"Salvar alterações"`, e **exibe** `#product-id-field` com `#product-id` em modo `readonly` (`gerenciamento.html` linha 106) para deixar claro que o código é imutável;
   - preenche todos os inputs e a prévia da imagem via `fillForm(product)` (linhas 345–368);
   - abre o mesmo `<dialog id="product-form-dialog">`.
3. No submit (`handleSubmit`, linhas 455–464):
   - faz as mesmas validações de DOM;
   - como `targetEditId !== null`, chama `namespace.store.update(targetEditId, validation.values)` (`store.js` linhas 583–632);
   - `store.update()` verifica se o produto existe e pertence ao usuário (`this._requireOwnedProduct(numericId)`), garante a regra **RN-03** (impede alteração de `id` lançando `IMMUTABLE_ID`), valida os campos editados, substitui `this._products[index] = updated`, salva no `localStorage` e re-renderiza a tabela.

### Trechos de código

**1) Disparo do evento customizado e escuta no formulário**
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

**2) Submit unificado (cria ou edita conforme `editingProductId`)** — `frontend/js/product-form.js` (linhas 439–489)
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
// Exibe feedback de sucesso ('atualizado' ou 'cadastrado') e chama namespace.admin.render()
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
- `editingProductId` (`product-form.js` linha 6): variável de estado do módulo; fica `null` em `openCreate()` e recebe `product.id` em `openEdit(productId)`. É ela que decide se o submit chama `store.create()` ou `store.update()`.
- `targetEditId` (`product-form.js` linha 455): cópia local de `editingProductId` feita antes de `close()` (pois `close()` zera `editingProductId = null`), usada depois para escolher o verbo `'atualizado'` ou `'cadastrado'` na mensagem de sucesso.
- `rawData`: objeto retornado por `readFormData()` (linhas 214–224), lendo `.value` de cada input mapeado em `FIELD_IDS` (linhas 14–22) e a string Data URL da variável `selectedImage`.
- `validation`: retornado por `validateFormData(rawData)` (linhas 227–272) com `{ valid, errors, values }`. `values` já traz `nome/marca/categoria` sem espaços extras, `preco` arredondado para 2 casas decimais e `estoque` convertido em inteiro.
- `ownerStore`: retornado por `this._getOwnedStore()` (`store.js` linhas 299–305), que lê a sessão em `amazoff:current-user:v1` e encontra a loja cujo `ownerId` bate com o usuário logado.
- `savedProduct`: cópia clonada do produto criado/atualizado retornada por `store.create()` ou `store.update()`.

---

## 7. Como é a exclusão de um produto?

### Resumo do fluxo
1. Na tabela de gerenciamento, cada linha tem um botão **"Excluir"** com `data-admin-action="delete"` e `data-product-id="<id>"` (`admin.js` linha 518).
2. O event delegation em `#admin-root` (`admin.js` linhas 769–779) captura o clique e chama `handleAction('delete', productId)` → `handleDelete(productId)`.
3. `handleDelete(productId)` verifica se o produto existe e pertence ao usuário (`store.getOwnedProduct(productId)`), pede confirmação via `window.confirm(...)` (`confirmDelete`), e chama `namespace.store.remove(product.id)`.
4. `store.remove(id)` valida o ID, encontra o índice no array `this._products`, checa novamente se o usuário é dono (`this._ownsProduct`), remove com `splice(index, 1)` e persiste com `this._saveToStorage()`.
5. De volta ao `admin.js`, se o modal de detalhes ou o editor de estoque inline estivessem abertos para esse produto, eles são fechados/limpos; o feedback de sucesso é exibido e a tabela é re-renderizada (`render()`).

### Trechos de código

**1) Confirmação e exclusão no painel administrativo** — `frontend/js/admin.js` (linhas 87–93 e 569–618)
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

    if (!confirmDelete(product)) {
        return false;
    }

    const removed = typeof namespace.store.remove === 'function'
        ? namespace.store.remove(product.id)
        : false;

    if (!removed) {
        setFeedback('error', 'Não foi possível excluir o produto selecionado.');
        return false;
    }

    if (namespace.productDetails &&
        typeof namespace.productDetails.getCurrentProductId === 'function' &&
        namespace.productDetails.getCurrentProductId() === product.id &&
        typeof namespace.productDetails.close === 'function') {
        namespace.productDetails.close();
    }

    if (namespace.catalog) {
        if (typeof namespace.catalog.populateCategories === 'function') {
            namespace.catalog.populateCategories();
        }
        if (typeof namespace.catalog.render === 'function') {
            namespace.catalog.render();
        }
    }

    if (editingStockProductId === product.id) {
        editingStockProductId = null;
    }

    setFeedback('success', 'Produto "' + product.nome + '" (#' + product.id + ') excluído com sucesso.');
    render();
    return true;
}
```

**2) Remoção definitiva na store** — `frontend/js/store.js` (linhas 514–529)
```js
remove(id) {
    const numericId = parsePositiveId(id);
    if (numericId === null) {
        return false;
    }
    const index = this._products.findIndex(function (product) {
        return product.id === numericId;
    });
    if (index === -1) {
        return false;
    }
    if (!this._ownsProduct(this._products[index])) return false;
    this._products.splice(index, 1);
    this._saveToStorage();
    return true;
}
```

### De onde vem cada valor/variável?
- `productId`: lido do atributo `data-product-id` do botão clicado em `admin.js` (linha 777).
- `product`: objeto retornado por `namespace.store.getOwnedProduct(productId)` (`store.js` linhas 363–366), que retorna `null` caso o produto não exista ou não pertença à loja do usuário logado.
- `removed`: booleano retornado por `store.remove(product.id)` (`true` se removeu e salvou, `false` se falhou).
- `numericId` e `index`: em `store.remove(id)`, `parsePositiveId(id)` converte e valida o ID como inteiro positivo; `index` é a posição do produto em `this._products` usada pelo `splice(index, 1)`.

---

## 8. Outras perguntas prováveis do professor

### 8.1 Como funciona a busca por nome e o filtro por categoria (inclusive sem acento)?
- Na vitrine (`catalog.js` linhas 415–457), digitar em `#catalog-search-input`, mudar `#catalog-category-select` ou clicar nos botões de categoria chama `setFilters(...)` (linhas 330–340), que atualiza `filterState` e chama `render()`.
- A filtragem acontece em `store.list(filters)` (`frontend/js/store.js` linhas 422–439), usando `normalizeSearchText()` (linhas 68–77):
```js
function normalizeSearchText(value) {
    if (typeof value !== 'string') { return ''; }
    return value
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}
```
- **Explicação:** `.normalize('NFD')` separa letra e acento (ex.: `é` → `e` + acento agudo) e a regex `/[\u0300-\u036f]/g` remove os acentos. Assim, buscar `"eletronicos"` encontra `"Eletrônicos"`.
- No gerenciamento (`admin.js` linhas 121–144), a busca é ainda mais completa: permite filtrar por `todos`, `id`, `nome` ou `categoria`, também sem acento.

---

### 8.2 Como vocês lidam com imagens ausentes ou quebradas?
- Em `frontend/js/catalog.js` (linhas 187–207) e `frontend/js/product-details.js` (linhas 99–117):
  - Se `product.imagem` estiver vazio, renderiza diretamente `createFallbackElement(product)` (uma `<div>` estilizada com `"Sem imagem"` e a categoria do produto).
  - Se houver URL/Data URL, cria `<img loading="lazy">` e define `img.onerror`: caso a imagem falhe ao carregar, o container é limpo e substituído pelo mesmo fallback visual, sem deixar ícone de imagem quebrada.

---

### 8.3 Como funciona o ajuste rápido de estoque e o alerta de estoque baixo?
- **Ajuste inline:** clicar em **"Estoque"** (`data-admin-action="stock"`) chama `openStockEditor(productId)` (`admin.js` linhas 348–362), que define `editingStockProductId = product.id` e re-renderiza a tabela trocando a célula de estoque por controles `-`, input numérico, `+`, **Salvar** e **Cancelar** (`createStockEditorCell`, linhas 422–472). Também aceita `Enter` para salvar e `Escape` para cancelar (`admin.js` linhas 807–813). Ao salvar, `handleStockSave` chama `store.updateStock(productId, numericStock)` (`store.js` linhas 635–652).
- **Estoque baixo:** o limite padrão é `5`, mas pode ser alterado no input `#admin-low-stock-threshold` (`updateLowStockThreshold`, `admin.js` linhas 223–236), persistido em `amazoff:lowStockThreshold:v2`. Linhas com `estoque <= limite` recebem destaque visual e selo `"Estoque baixo"` ou `"Sem estoque"`, e podem ser isoladas pelo checkbox `"Mostrar apenas estoque baixo"`.

---

### 8.4 Por que precisa rodar em servidor HTTP local e não abrindo o HTML direto?
- Porque `frontend/js/data.js` (linha 73) carrega `js/products-data.json` usando `fetch(source)`.
- Navegadores modernos bloqueiam `fetch()` para arquivos locais via protocolo `file://` por política de segurança (CORS).
- Por isso, conforme `frontend/README.md` (linha 3), roda-se com:
  ```bash
  python3 -m http.server 8000 --directory frontend
  ```
  e acessa-se `http://localhost:8000/`. Se alguém abrir via `file://`, `showLoadError()` (`data.js` linhas 48–57) exibe um alerta amigável na página explicando para iniciar um servidor HTTP local.

---

### 8.5 Como funciona a relação usuário–loja–produto e quais são as limitações?
- Ao criar conta (`account.js` linhas 139–150), a senha passa por `digest(password)` (`account.js` linhas 17–25, usando `crypto.subtle.digest('SHA-256', ...)`) e `store.ensureUserStore(newUser.id)` (`store.js` linhas 323–343) cria automaticamente uma loja (`store-user-<id>`).
- Todo produto criado recebe `storeId: ownerStore.id`, e todas as operações de escrita (`create`, `update`, `updateStock`, `remove`) validam a propriedade na store (`_getOwnedStore` / `_requireOwnedProduct` / `_ownsProduct`).
- **Transparência sobre limitações (bom ponto para mostrar maturidade técnica ao professor):** como o projeto atual é 100% frontend com `localStorage`, autenticação, autorização e checkout são simulações client-side (um usuário técnico poderia editar o `localStorage` pelo DevTools). Numa próxima etapa com o backend Java (`amazoff-backend/`), essas regras e persistência migrariam para API + banco de dados.

---

## 9. Mapa rápido: Requisitos da disciplina (`AMAZOFF.md`) × Código

| Requisito (`frontend/AMAZOFF.md`) | Onde está implementado |
|---|---|
| **Cadastrar produtos** | `gerenciamento.html` (`#product-form-dialog`), `product-form.js` (`openCreate`, `validateFormData`, `handleSubmit`), `store.js` (`create`) |
| **Editar produtos (ID imutável)** | `product-form.js` (`openEdit`, `setFormMode`, `fillForm`), `store.js` (`update` — RN-03 `IMMUTABLE_ID`) |
| **Excluir produtos** | `admin.js` (`confirmDelete`, `handleDelete`), `store.js` (`remove`) |
| **Exibir catálogo (preço, imagem, categoria)** | `index.html` (`#catalog-root`), `catalog.js` (`render`, `createProductCard`, `createMediaElement`) |
| **Detalhes do produto** | `index.html` (`#product-detail-dialog`), `product-details.js` (`open`, `renderProductDetails`) |
| **Avaliar produtos (nota + comentário)** | `index.html` (`#product-review-form`), `product-details.js` (`handleReviewSubmit`, `renderReviewsSection`), `store.js` (`addReview`) |
| **Exibir média das avaliações** | `store.js` (`getAverageRating`), `catalog.js` (`createRatingElement`), `product-details.js` (L199, L226–L233) |
| **Pesquisar produtos por nome** | `index.html` (`#catalog-search-form`), `catalog.js` (`setFilters`), `store.js` (`list`, `normalizeSearchText`) |
| **Filtrar por categoria** | `catalog.js` (`populateCategories`, `setFilters`), `store.js` (`getCategories`, `list`) |
| **Extras entregues** | Carrinho e compra atômica (`account.js`, `store.js:purchase`), contas/lojas (`account.js`, `store.js`), upload com compressão em `<canvas>` (`product-form.js:optimizeImage`), estoque inline e alerta configurável (`admin.js`, `store.js`) |
