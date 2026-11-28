(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    const LOW_STOCK_THRESHOLD = 5;
    let initialized = false;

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

    function getAvailabilityMeta(estoque) {
        const numericStock = Number(estoque);
        if (!Number.isFinite(numericStock) || numericStock <= 0) {
            return {
                status: 'out',
                label: 'Indisponível'
            };
        }
        if (numericStock <= LOW_STOCK_THRESHOLD) {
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

    function createProductCard(product) {
        const card = createElement('article', 'surface-card product-card');
        if (product && product.id !== undefined && product.id !== null) {
            card.setAttribute('data-product-id', String(product.id));
        }

        const media = createMediaElement(product);
        const body = createElement('div', 'product-card__body');

        const meta = createElement('div', 'product-card__meta');
        const category = createElement('span', 'product-card__category', product && product.categoria ? product.categoria : 'Sem categoria');
        const brand = createElement('span', 'product-card__brand', product && product.marca ? product.marca : 'Marca não informada');
        meta.appendChild(category);
        meta.appendChild(brand);

        const title = createElement('h2', 'product-card__title', product && product.nome ? product.nome : 'Produto sem nome');
        const price = createElement('p', 'product-card__price', formatPrice(product ? product.preco : 0));

        const availability = getAvailabilityMeta(product ? product.estoque : 0);
        const availabilityEl = createElement(
            'p',
            'product-card__availability is-' + availability.status,
            availability.label
        );

        body.appendChild(meta);
        body.appendChild(title);
        body.appendChild(price);
        body.appendChild(availabilityEl);

        card.appendChild(media);
        card.appendChild(body);
        return card;
    }

    function render(products, container) {
        if (typeof document === 'undefined') {
            return;
        }

        const target = container || document.getElementById('catalog-root');
        if (!target) {
            return;
        }

        let items = products;
        if (!Array.isArray(items)) {
            items = namespace.store && typeof namespace.store.getAll === 'function'
                ? namespace.store.getAll()
                : [];
        }

        clearElement(target);

        if (items.length === 0) {
            const emptyBox = createElement('div', 'surface-card catalog-empty');
            const emptyTitle = createElement('h2', 'placeholder-title', 'Nenhum produto encontrado');
            const emptyText = createElement('p', 'placeholder-text', 'Nenhum produto disponível no catálogo.');
            emptyBox.appendChild(emptyTitle);
            emptyBox.appendChild(emptyText);
            target.appendChild(emptyBox);
            return;
        }

        const summaryText = items.length === 1
            ? 'Exibindo 1 produto'
            : 'Exibindo ' + items.length + ' produtos';
        const summary = createElement('p', 'catalog-summary', summaryText);

        const grid = createElement('div', 'catalog-grid');
        items.forEach(function (product) {
            grid.appendChild(createProductCard(product));
        });

        target.appendChild(summary);
        target.appendChild(grid);
    }

    function init() {
        if (initialized) {
            return;
        }
        initialized = true;

        render();

        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('amazoff:viewchange', function (event) {
                if (event && event.detail && event.detail.view === 'vitrine') {
                    render();
                }
            });
        }
    }

    const catalogApi = {
        LOW_STOCK_THRESHOLD: LOW_STOCK_THRESHOLD,
        formatPrice: formatPrice,
        getAvailabilityMeta: getAvailabilityMeta,
        createFallbackElement: createFallbackElement,
        createProductCard: createProductCard,
        render: render,
        init: init
    };

    namespace.catalog = catalogApi;

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = catalogApi;
    }
}(typeof globalThis !== 'undefined' ? globalThis : window));
