(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    let currentProductId = null;
    let initialized = false;

    function getElement(id) {
        if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
            return null;
        }
        return document.getElementById(id);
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

    function formatPrice(value) {
        if (namespace.catalog && typeof namespace.catalog.formatPrice === 'function') {
            return namespace.catalog.formatPrice(value);
        }
        const numeric = Number(value);
        const safe = Number.isFinite(numeric) ? numeric : 0;
        return 'R$ ' + safe.toFixed(2).replace('.', ',');
    }

    function getAvailabilityMeta(estoque) {
        if (namespace.catalog && typeof namespace.catalog.getAvailabilityMeta === 'function') {
            return namespace.catalog.getAvailabilityMeta(estoque);
        }
        const numericStock = Number(estoque);
        if (!Number.isFinite(numericStock) || numericStock <= 0) {
            return { status: 'out', label: 'Indisponível' };
        }
        if (numericStock <= 5) {
            return { status: 'low', label: 'Últimas unidades (' + numericStock + ' un.)' };
        }
        return { status: 'available', label: 'Em estoque (' + numericStock + ' un.)' };
    }

    function formatDate(isoString) {
        if (typeof isoString !== 'string' || !isoString.trim()) {
            return 'Data não informada';
        }
        const parsed = new Date(isoString);
        if (Number.isNaN(parsed.getTime())) {
            return isoString;
        }
        const day = String(parsed.getUTCDate()).padStart(2, '0');
        const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
        const year = parsed.getUTCFullYear();
        return day + '/' + month + '/' + year;
    }

    function formatRating(average) {
        if (average === null || average === undefined) {
            return 'Sem avaliações';
        }
        const numeric = Number(average);
        if (!Number.isFinite(numeric)) {
            return 'Sem avaliações';
        }
        return numeric.toFixed(1).replace('.', ',');
    }

    function createDetailFallback(product) {
        if (namespace.catalog && typeof namespace.catalog.createFallbackElement === 'function') {
            return namespace.catalog.createFallbackElement(product);
        }
        const fallback = createElement('div', 'product-card__fallback');
        fallback.setAttribute('role', 'img');
        fallback.setAttribute('aria-label', 'Imagem indisponível');
        fallback.appendChild(createElement('span', 'product-card__fallback-title', 'Sem imagem'));
        fallback.appendChild(createElement('span', 'product-card__fallback-category', product.categoria || 'Produto'));
        return fallback;
    }

    function createDetailMedia(product) {
        const media = createElement('div', 'detail-media');
        const imageUrl = typeof product.imagem === 'string' ? product.imagem.trim() : '';

        if (!imageUrl) {
            media.appendChild(createDetailFallback(product));
            return media;
        }

        const img = createElement('img', 'detail-media__img');
        img.src = imageUrl;
        img.alt = product.nome || 'Produto AmazOFF';
        img.onerror = function () {
            clearElement(media);
            media.appendChild(createDetailFallback(product));
        };
        media.appendChild(img);
        return media;
    }

    function setFormFeedback(type, message) {
        const feedback = getElement('review-form-feedback');
        if (!feedback) {
            return;
        }
        feedback.className = 'review-form__feedback';
        if (!message) {
            feedback.textContent = '';
            feedback.hidden = true;
            return;
        }
        feedback.classList.add(type === 'success' ? 'is-success' : 'is-error');
        feedback.textContent = String(message);
        feedback.hidden = false;
    }

    function renderReviewsSection(reviews, average) {
        const section = createElement('section', 'detail-reviews');
        section.setAttribute('aria-label', 'Avaliações de clientes');

        const header = createElement('div', 'detail-reviews__header');
        const heading = createElement('h3', 'detail-reviews__title', 'Avaliações dos clientes');
        const summaryText = average === null
            ? 'Sem avaliações'
            : 'Nota média: ' + formatRating(average) + ' (' + reviews.length + (reviews.length === 1 ? ' avaliação)' : ' avaliações)');
        const summary = createElement('p', 'detail-reviews__summary', summaryText);
        header.appendChild(heading);
        header.appendChild(summary);
        section.appendChild(header);

        if (!Array.isArray(reviews) || reviews.length === 0) {
            section.appendChild(
                createElement('p', 'detail-reviews__empty', 'Este produto ainda não possui avaliações.')
            );
            return section;
        }

        const list = createElement('ul', 'review-list');
        reviews.slice().reverse().forEach(function (review) {
            const item = createElement('li', 'review-item');

            const itemTop = createElement('div', 'review-item__top');
            const scoreBadge = createElement('span', 'review-item__score', 'Nota ' + review.nota + ' / 5');
            const dateEl = createElement('span', 'review-item__date', formatDate(review.criadoEm));
            itemTop.appendChild(scoreBadge);
            itemTop.appendChild(dateEl);

            const comment = createElement('p', 'review-item__comment', review.comentario);

            item.appendChild(itemTop);
            item.appendChild(comment);
            list.appendChild(item);
        });

        section.appendChild(list);
        return section;
    }

    function renderProductDetails(productId) {
        const content = getElement('product-detail-content');
        if (!content || !namespace.store) {
            return null;
        }

        const product = namespace.store.getById(productId);
        clearElement(content);

        const codeEl = getElement('detail-product-code');
        if (!product) {
            if (codeEl) {
                codeEl.textContent = 'Produto não encontrado';
            }
            content.appendChild(createElement('p', 'placeholder-text', 'Não foi possível localizar o produto selecionado.'));
            return null;
        }

        if (codeEl) {
            codeEl.textContent = 'Código #' + product.id;
        }

        const average = namespace.store.getAverageRating(product.id);
        const reviews = Array.isArray(product.reviews) ? product.reviews : [];

        const grid = createElement('div', 'detail-grid');
        grid.appendChild(createDetailMedia(product));

        const info = createElement('div', 'detail-info');

        const meta = createElement('div', 'detail-meta');
        meta.appendChild(createElement('span', 'product-card__category', product.categoria || 'Sem categoria'));
        meta.appendChild(createElement('span', 'product-card__brand', product.marca || 'Marca não informada'));
        info.appendChild(meta);

        const shop = typeof namespace.store.getStoreById === 'function' ? namespace.store.getStoreById(product.storeId) : null;
        if (shop) {
            const seller = createElement('p', 'detail-seller');
            seller.appendChild(document.createTextNode('Vendido por: '));
            const sellerLink = createElement('a', null, shop.nome);
            sellerLink.href = 'loja.html?id=' + encodeURIComponent(shop.id);
            seller.appendChild(sellerLink);
            info.appendChild(seller);
        }

        const title = createElement('h2', 'detail-title', product.nome);
        title.id = 'product-detail-title';
        info.appendChild(title);

        const ratingEl = createElement(
            'p',
            'detail-rating',
            average === null
                ? (Number.isFinite(product.avaliacaoExterna)
                    ? '★ ' + formatRating(product.avaliacaoExterna) + ' de 5'
                    : 'Sem avaliações')
                : '★ ' + formatRating(average) + ' de 5 (' + reviews.length + (reviews.length === 1 ? ' avaliação)' : ' avaliações)')
        );
        info.appendChild(ratingEl);

        info.appendChild(createElement('p', 'detail-price', formatPrice(product.preco)));

        const availability = getAvailabilityMeta(product.estoque);
        info.appendChild(
            createElement('p', 'product-card__availability is-' + availability.status, availability.label)
        );

        if (availability.status === 'out') {
            info.appendChild(
                createElement('p', 'detail-out-notice', 'Produto sem estoque no momento — indisponível para pronta entrega.')
            );
        }

        const description = createElement(
            'p',
            'detail-description',
            product.descricao ? product.descricao : 'Sem descrição detalhada cadastrada.'
        );
        info.appendChild(description);

        const specs = createElement('dl', 'detail-specs');
        const specEntries = [
            ['Código', '#' + product.id],
            ['Categoria', product.categoria || '—'],
            ['Marca', product.marca || '—'],
            ['Estoque atual', product.estoque + ' un.'],
            ['Vendidos', (product.quantidadeVendida || 0) + ' un.'],
            ['Cadastrado em', formatDate(product.criadoEm)]
        ];
        specEntries.forEach(function (pair) {
            const row = createElement('div', 'detail-specs__row');
            row.appendChild(createElement('dt', 'detail-specs__term', pair[0]));
            row.appendChild(createElement('dd', 'detail-specs__value', pair[1]));
            specs.appendChild(row);
        });
        info.appendChild(specs);

        grid.appendChild(info);
        content.appendChild(grid);
        content.appendChild(renderReviewsSection(reviews, average));

        return product;
    }

    // Reseta os campos de nota, comentário e feedback do formulário de avaliação no modal.
    function resetReviewForm() {
        const scoreEl = getElement('review-score');
        if (scoreEl) {
            scoreEl.value = '5';
        }
        const commentEl = getElement('review-comment');
        if (commentEl) {
            commentEl.value = '';
        }
        setFormFeedback(null, '');
    }

    async function open(productId) {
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
        try {
            const reviews = await namespace.api.avaliacoes.listar(product.id);
            namespace.store.setReviews(product.id, reviews);
            if (currentProductId === product.id) renderProductDetails(product.id);
        } catch (error) {
            setFormFeedback('error', error.message || 'Não foi possível carregar as avaliações.');
        }
        const metric = await namespace.api.metricas.registrar({ produtoId: product.id, tipo: 'VISUALIZACAO', quantidadeUnidades: 0 });
        if (!metric.persistido) setFormFeedback('error', 'Detalhes abertos; a visualização ficou pendente de sincronização.');
        return true;
    }

    function close() {
        const dialog = getElement('product-detail-dialog');
        if (dialog) {
            if (typeof dialog.close === 'function' && dialog.open) {
                dialog.close();
            } else {
                dialog.open = false;
                if (typeof dialog.removeAttribute === 'function') {
                    dialog.removeAttribute('open');
                }
            }
        }
        currentProductId = null;
        resetReviewForm();
    }

    async function handleReviewSubmit(event) {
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
            await namespace.store.addReview(currentProductId, {
                nota: scoreValue,
                comentario: commentValue,
                autorId: namespace.account && namespace.account.currentUser() ? namespace.account.currentUser().id : null,
                autorNome: namespace.account && namespace.account.currentUser() ? namespace.account.currentUser().nome : ''
            });
        } catch (err) {
            setFormFeedback('error', err && err.message ? err.message : 'Não foi possível registrar a avaliação.');
            return false;
        }

        if (scoreEl) {
            scoreEl.value = '5';
        }
        if (commentEl) {
            commentEl.value = '';
        }

        renderProductDetails(currentProductId);
        setFormFeedback('success', 'Avaliação registrada com sucesso!');

        if (namespace.catalog && typeof namespace.catalog.render === 'function') {
            namespace.catalog.render();
        }
        return true;
    }

    function bindEvents() {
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

        const reviewForm = getElement('product-review-form');
        if (reviewForm && typeof reviewForm.addEventListener === 'function') {
            reviewForm.addEventListener('submit', handleReviewSubmit);
        }
    }

    function init() {
        if (initialized) {
            return;
        }
        initialized = true;
        bindEvents();
    }

    const detailsApi = {
        getCurrentProductId: function () { return currentProductId; },
        formatDate: formatDate,
        formatRating: formatRating,
        renderProductDetails: renderProductDetails,
        resetReviewForm: resetReviewForm,
        handleReviewSubmit: handleReviewSubmit,
        open: open,
        close: close,
        init: init
    };

    namespace.productDetails = detailsApi;

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = detailsApi;
    }
}(typeof globalThis !== 'undefined' ? globalThis : window));
