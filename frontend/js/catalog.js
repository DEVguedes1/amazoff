(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    const LOW_STOCK_THRESHOLD = 5;
    let initialized = false;

    const filterState = {
        search: '',
        categoria: ''
    };

    const currencyFormatter = typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function'
        ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
        : null;

    function formatPrice(value) {
        const numeric = Number(value);
        const safeValue = Number.isFinite(numeric) ? numeric : 0;
        if (currencyFormatter) {
            return currencyFormatter.format(safeValue);
        }
        return 'R$ ' + safeValue.toFixed(2).replace('.', ',');
    }

    // Consulta o limite de estoque baixo configurado na store com fallback para 5.
    function resolveLowStockThreshold() {
        if (namespace.store && typeof namespace.store.getLowStockThreshold === 'function') {
            return namespace.store.getLowStockThreshold();
        }
        return LOW_STOCK_THRESHOLD;
    }

    function getAvailabilityMeta(estoque) {
        const numericStock = Number(estoque);
        if (!Number.isFinite(numericStock) || numericStock <= 0) {
            return {
                status: 'out',
                label: 'Indisponível'
            };
        }
        const threshold = resolveLowStockThreshold();
        if (numericStock <= threshold) {
            return {
                status: 'low',
                label: 'Últimas unidades (' + numericStock + ' un.)'
            };
        }
        return {
            status: 'available',
            label: 'Em estoque (' + numericStock + ' un.)'
        };
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);
        if (className) {
            element.className = className;
        }
        if (text !== undefined && text !== null) {
            element.textContent = String(text);
        }
        return element;
    }

    function clearElement(element) {
        if (!element) {
            return;
        }
        if (typeof element.replaceChildren === 'function') {
            element.replaceChildren();
            return;
        }
        while (element.firstChild) {
            element.removeChild(element.firstChild);
        }
    }

    function hasActiveFilters() {
        return filterState.search.trim().length > 0 || filterState.categoria.trim().length > 0;
    }

    function getFilters() {
        return {
            search: filterState.search,
            categoria: filterState.categoria
        };
    }

    function getElement(id) {
        if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
            return null;
        }
        return document.getElementById(id);
    }

    function syncFilterControls() {
        const searchInput = getElement('catalog-search-input');
        if (searchInput && searchInput.value !== filterState.search) {
            searchInput.value = filterState.search;
        }

        const categorySelect = getElement('catalog-category-select');
        if (categorySelect && categorySelect.value !== filterState.categoria) {
            categorySelect.value = filterState.categoria;
        }

        const categoryButtons = getElement('catalog-category-buttons');
        if (categoryButtons && typeof categoryButtons.querySelectorAll === 'function') {
            const buttons = categoryButtons.querySelectorAll('[data-category]');
            buttons.forEach(function (button) {
                const value = button.getAttribute('data-category') || '';
                const active = value === filterState.categoria;
                button.classList.toggle('is-active', active);
                button.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
        }

        const clearButton = getElement('catalog-clear-filters');
        if (clearButton) {
            clearButton.hidden = !hasActiveFilters();
        }
    }

    function populateCategories() {
        if (typeof document === 'undefined') {
            return;
        }

        const categories = namespace.store && typeof namespace.store.getCategories === 'function'
            ? namespace.store.getCategories()
            : [];

        if (filterState.categoria && categories.indexOf(filterState.categoria) === -1) {
            filterState.categoria = '';
        }

        const categorySelect = getElement('catalog-category-select');
        if (categorySelect) {
            clearElement(categorySelect);

            const allOption = createElement('option', null, 'Todas');
            allOption.value = '';
            categorySelect.appendChild(allOption);

            categories.forEach(function (category) {
                const option = createElement('option', null, category);
                option.value = category;
                categorySelect.appendChild(option);
            });
        }

        const categoryButtons = getElement('catalog-category-buttons');
        if (categoryButtons) {
            clearElement(categoryButtons);

            const allButton = createElement('button', 'catalog-filter-btn', 'Todas');
            allButton.type = 'button';
            allButton.setAttribute('data-category', '');
            categoryButtons.appendChild(allButton);

            categories.forEach(function (category) {
                const button = createElement('button', 'catalog-filter-btn', category);
                button.type = 'button';
                button.setAttribute('data-category', category);
                categoryButtons.appendChild(button);
            });
        }

        syncFilterControls();
    }

    function createFallbackElement(product) {
        const category = product && product.categoria ? String(product.categoria) : 'Produto';
        const fallback = createElement('div', 'product-card__fallback');
        fallback.setAttribute('role', 'img');
        fallback.setAttribute('aria-label', 'Imagem indisponível para ' + (product && product.nome ? product.nome : 'produto'));

        const title = createElement('span', 'product-card__fallback-title', 'Sem imagem');
        const subtitle = createElement('span', 'product-card__fallback-category', category);

        fallback.appendChild(title);
        fallback.appendChild(subtitle);
        return fallback;
    }

    function createMediaElement(product) {
        const media = createElement('div', 'product-card__media');
        const imageUrl = product && typeof product.imagem === 'string' ? product.imagem.trim() : '';

        if (!imageUrl) {
            media.appendChild(createFallbackElement(product));
            return media;
        }

        const img = createElement('img', 'product-card__img');
        img.src = imageUrl;
        img.alt = product && product.nome ? String(product.nome) : 'Produto AmazOFF';
        img.loading = 'lazy';
        img.onerror = function () {
            clearElement(media);
            media.appendChild(createFallbackElement(product));
        };

        media.appendChild(img);
        return media;
    }

    function createRatingElement(product) {
        const ratingEl = createElement('p', 'product-card__rating');
        let average = null;

        if (product && product.id !== undefined && namespace.store && typeof namespace.store.getAverageRating === 'function') {
            try {
                average = namespace.store.getAverageRating(product.id);
            } catch (err) {
                average = null;
            }
        }

        if (average === null && product && Number.isFinite(product.avaliacaoExterna)) {
            ratingEl.classList.add('is-external');
            ratingEl.textContent = '★ ' + product.avaliacaoExterna.toFixed(1).replace('.', ',');
            return ratingEl;
        }

        const reviewsCount = product && Array.isArray(product.reviews) ? product.reviews.length : 0;
        if (average === null) {
            ratingEl.classList.add('is-empty');
            ratingEl.textContent = 'Sem avaliações';
            return ratingEl;
        }

        const star = createElement('span', 'product-card__rating-star', '★');
        star.setAttribute('aria-hidden', 'true');
        const label = createElement(
            'span',
            'product-card__rating-text',
            average.toFixed(1).replace('.', ',') + ' (' + reviewsCount + ')'
        );

        ratingEl.appendChild(star);
        ratingEl.appendChild(label);
        return ratingEl;
    }

    function createProductCard(product) {
        const availability = getAvailabilityMeta(product ? product.estoque : 0);
        const cardClass = availability.status === 'out'
            ? 'surface-card product-card product-card--out'
            : 'surface-card product-card';
        const card = createElement('article', cardClass);
        if (product && product.id !== undefined && product.id !== null) {
            card.setAttribute('data-product-id', String(product.id));
        }
        if (availability.status === 'out') {
            card.setAttribute('data-out-of-stock', 'true');
        }

        const media = createMediaElement(product);
        if (availability.status === 'out') {
            media.appendChild(createElement('span', 'product-card__out-badge', 'Esgotado'));
        }
        const body = createElement('div', 'product-card__body');

        const meta = createElement('div', 'product-card__meta');
        const category = createElement('span', 'product-card__category', product && product.categoria ? product.categoria : 'Sem categoria');
        const brand = createElement('span', 'product-card__brand', product && product.marca ? product.marca : 'Marca não informada');
        meta.appendChild(category);
        meta.appendChild(brand);

        const title = createElement('h2', 'product-card__title');
        const titleBtn = createElement('button', 'product-card__title-btn', product && product.nome ? product.nome : 'Produto sem nome');
        titleBtn.type = 'button';
        if (product && product.id !== undefined && product.id !== null) {
            titleBtn.setAttribute('data-open-details', String(product.id));
        }
        title.appendChild(titleBtn);

        const ratingEl = createRatingElement(product);
        const price = createElement('p', 'product-card__price', formatPrice(product ? product.preco : 0));

        const availabilityEl = createElement(
            'p',
            'product-card__availability is-' + availability.status,
            availability.label
        );

        const actions = createElement('div', 'product-card__actions');
        const detailsBtn = createElement('button', 'btn btn--secondary product-card__details-btn', 'Ver detalhes');
        detailsBtn.type = 'button';
        if (product && product.id !== undefined && product.id !== null) {
            detailsBtn.setAttribute('data-open-details', String(product.id));
        }
        actions.appendChild(detailsBtn);
        const buyBtn = createElement('button', 'product-card__cart-btn');
        buyBtn.type = 'button';
        buyBtn.disabled = availability.status === 'out';
        const cartLabel = availability.status === 'out' ? 'Produto sem estoque' : 'Adicionar ' + product.nome + ' ao carrinho';
        buyBtn.setAttribute('aria-label', cartLabel);
        buyBtn.setAttribute('data-label', cartLabel);
        buyBtn.title = availability.status === 'out' ? 'Produto sem estoque' : 'Adicionar ao carrinho';
        buyBtn.setAttribute('data-add-cart', String(product.id));
        buyBtn.innerHTML = '<svg class="cart-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 1.9-1.4L22 8H6M10 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"/></svg>';
        actions.appendChild(buyBtn);

        body.appendChild(meta);
        body.appendChild(title);
        body.appendChild(ratingEl);
        body.appendChild(price);
        body.appendChild(availabilityEl);
        body.appendChild(actions);

        card.appendChild(media);
        card.appendChild(body);
        return card;
    }

    function buildSummaryText(count) {
        const base = count === 1 ? 'Exibindo 1 produto' : 'Exibindo ' + count + ' produtos';
        const parts = [];

        if (filterState.categoria.trim()) {
            parts.push('categoria "' + filterState.categoria.trim() + '"');
        }
        if (filterState.search.trim()) {
            parts.push('busca "' + filterState.search.trim() + '"');
        }

        if (parts.length === 0) {
            return base;
        }
        return base + ' para ' + parts.join(' e ');
    }

    function setFilters(partial) {
        const next = partial || {};
        if (Object.prototype.hasOwnProperty.call(next, 'search')) {
            filterState.search = typeof next.search === 'string' ? next.search : '';
        }
        if (Object.prototype.hasOwnProperty.call(next, 'categoria')) {
            filterState.categoria = typeof next.categoria === 'string' ? next.categoria : '';
        }
        syncFilterControls();
        render();
    }

    function clearFilters() {
        filterState.search = '';
        filterState.categoria = '';
        syncFilterControls();
        render();
    }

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

        if (items.length === 0) {
            const emptyBox = createElement('div', 'surface-card catalog-empty');
            const emptyTitle = createElement('h2', 'placeholder-title', 'Nenhum produto encontrado');
            const emptyText = createElement(
                'p',
                'placeholder-text',
                hasActiveFilters()
                    ? 'Nenhum produto encontrado para os filtros aplicados.'
                    : namespace.store && namespace.store.getAll().length === 0
                        ? 'Nenhum produto com fotografia válida está disponível na loja Amazoff.'
                        : 'Nenhum produto disponível no catálogo.'
            );
            emptyBox.appendChild(emptyTitle);
            emptyBox.appendChild(emptyText);

            if (hasActiveFilters()) {
                const emptyClearBtn = createElement('button', 'btn btn--secondary catalog-empty__clear', 'Limpar filtros');
                emptyClearBtn.type = 'button';
                emptyClearBtn.addEventListener('click', clearFilters);
                emptyBox.appendChild(emptyClearBtn);
            }

            target.appendChild(emptyBox);
            return;
        }

        const summary = createElement('p', 'catalog-summary', buildSummaryText(items.length));
        const grid = createElement('div', 'catalog-grid');
        items.forEach(function (product) {
            grid.appendChild(createProductCard(product));
        });

        target.appendChild(summary);
        target.appendChild(grid);
    }

    // Recarrega os dados da sessão ao retornar à vitrine pelo histórico do navegador (bfcache).
    async function refreshFromSession() {
        if (namespace.store && typeof namespace.store.reload === 'function') {
            await namespace.store.reload();
        }
        populateCategories();
        render();
    }

    function bindEvents() {
        const searchInput = getElement('catalog-search-input');
        if (searchInput) {
            searchInput.addEventListener('input', function (event) {
                setFilters({ search: event.target.value });
            });
        }

        const categorySelect = getElement('catalog-category-select');
        if (categorySelect) {
            categorySelect.addEventListener('change', function (event) {
                setFilters({ categoria: event.target.value });
            });
        }

        const searchForm = getElement('catalog-search-form');
        if (searchForm) {
            searchForm.addEventListener('submit', function (event) {
                event.preventDefault();
                setFilters({
                    search: searchInput ? searchInput.value : filterState.search,
                    categoria: categorySelect ? categorySelect.value : filterState.categoria
                });
            });
        }

        const categoryButtons = getElement('catalog-category-buttons');
        if (categoryButtons) {
            categoryButtons.addEventListener('click', function (event) {
                const button = event.target && typeof event.target.closest === 'function'
                    ? event.target.closest('[data-category]')
                    : null;
                if (!button) {
                    return;
                }
                setFilters({ categoria: button.getAttribute('data-category') || '' });
            });
        }

        const clearButton = getElement('catalog-clear-filters');
        if (clearButton) {
            clearButton.addEventListener('click', clearFilters);
        }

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

        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('pageshow', function (event) {
                if (event && event.persisted) {
                    refreshFromSession();
                }
            });
        }
    }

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

    const catalogApi = {
        LOW_STOCK_THRESHOLD: LOW_STOCK_THRESHOLD,
        formatPrice: formatPrice,
        getAvailabilityMeta: getAvailabilityMeta,
        createFallbackElement: createFallbackElement,
        createProductCard: createProductCard,
        getFilters: getFilters,
        populateCategories: populateCategories,
        syncFilterControls: syncFilterControls,
        setFilters: setFilters,
        clearFilters: clearFilters,
        resolveLowStockThreshold: resolveLowStockThreshold,
        refreshFromSession: refreshFromSession,
        render: render,
        init: init
    };

    namespace.catalog = catalogApi;

    if (typeof document !== 'undefined') {
        const start = function () { namespace.waitForStore(init); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
        else start();
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = catalogApi;
    }
}(typeof globalThis !== 'undefined' ? globalThis : window));
