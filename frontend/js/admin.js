(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    let initialized = false;
    let lastFeedback = null;

    // Busca um elemento no DOM pelo id quando o documento estiver disponível.
    function getElement(id) {
        if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
            return null;
        }
        return document.getElementById(id);
    }

    // Cria um elemento HTML aplicando classe CSS e texto seguro via textContent.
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

    // Remove todos os nós filhos de um elemento para re-renderização limpa.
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

    // Formata um valor numérico em Real brasileiro reutilizando o módulo de catálogo.
    function formatPrice(value) {
        if (namespace.catalog && typeof namespace.catalog.formatPrice === 'function') {
            return namespace.catalog.formatPrice(value);
        }
        const numeric = Number(value);
        const safe = Number.isFinite(numeric) ? numeric : 0;
        return 'R$ ' + safe.toFixed(2).replace('.', ',');
    }

    // Exibe ou oculta a mensagem de feedback na área administrativa.
    function setFeedback(type, message) {
        if (!message) {
            lastFeedback = null;
        } else {
            lastFeedback = {
                type: type || 'info',
                message: String(message)
            };
        }

        const feedbackEl = getElement('admin-feedback');
        if (!feedbackEl) {
            return;
        }

        feedbackEl.className = 'admin-feedback';
        if (!lastFeedback) {
            feedbackEl.textContent = '';
            feedbackEl.hidden = true;
            return;
        }

        feedbackEl.classList.add('is-' + lastFeedback.type);
        feedbackEl.textContent = lastFeedback.message;
        feedbackEl.hidden = false;
    }

    // Solicita confirmação do usuário antes de excluir definitivamente um produto.
    function confirmDelete(product) {
        if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
            const label = product && product.nome ? product.nome : '#' + (product ? product.id : '');
            return window.confirm('Deseja excluir o produto "' + label + '" (Código #' + product.id + ')?');
        }
        return true;
    }

    // Monta a barra superior com a contagem de produtos e o botão de novo cadastro.
    function createToolbar(totalProducts) {
        const toolbar = createElement('div', 'admin-toolbar');
        const countText = totalProducts === 1
            ? '1 produto cadastrado'
            : totalProducts + ' produtos cadastrados';
        const countEl = createElement('p', 'admin-count', countText);

        const newBtn = createElement('button', 'btn btn--buy admin-new-btn', '+ Novo Produto');
        newBtn.type = 'button';
        newBtn.setAttribute('data-admin-action', 'create');

        toolbar.appendChild(countEl);
        toolbar.appendChild(newBtn);
        return toolbar;
    }

    // Cria um botão de ação da linha administrativa com atributos de ação e produto.
    function createActionButton(label, action, productId, extraClass) {
        const btn = createElement('button', 'btn admin-action-btn ' + (extraClass || 'btn--secondary'), label);
        btn.type = 'button';
        btn.setAttribute('data-admin-action', action);
        btn.setAttribute('data-product-id', String(productId));
        return btn;
    }

    // Monta uma linha da tabela administrativa com dados do produto e botões de ação.
    function createProductRow(product) {
        const row = createElement('tr', 'admin-table__row');
        row.setAttribute('data-product-id', String(product.id));

        const idCell = createElement('td', 'admin-table__cell admin-table__id', '#' + product.id);

        const nameCell = createElement('td', 'admin-table__cell');
        nameCell.appendChild(createElement('span', 'admin-product-name', product.nome));
        if (product.marca) {
            nameCell.appendChild(createElement('span', 'admin-product-brand', product.marca));
        }

        const categoryCell = createElement('td', 'admin-table__cell', product.categoria || '—');
        const priceCell = createElement('td', 'admin-table__cell admin-table__price', formatPrice(product.preco));

        const stockClass = product.estoque === 0
            ? 'admin-table__cell admin-table__stock admin-stock-out'
            : 'admin-table__cell admin-table__stock';
        const stockCell = createElement('td', stockClass, product.estoque + ' un.');

        const actionsCell = createElement('td', 'admin-table__cell admin-table__actions');
        const actionsGroup = createElement('div', 'admin-actions');
        actionsGroup.appendChild(createActionButton('Editar', 'edit', product.id, 'btn--secondary'));
        actionsGroup.appendChild(createActionButton('Estoque', 'stock', product.id, 'btn--secondary'));
        actionsGroup.appendChild(createActionButton('Excluir', 'delete', product.id, 'btn--danger'));
        actionsCell.appendChild(actionsGroup);

        row.appendChild(idCell);
        row.appendChild(nameCell);
        row.appendChild(categoryCell);
        row.appendChild(priceCell);
        row.appendChild(stockCell);
        row.appendChild(actionsCell);
        return row;
    }

    // Constrói a tabela completa de gerenciamento dentro de um container de superfície.
    function createProductsTable(products) {
        const wrapper = createElement('div', 'surface-card admin-table-wrap');
        const table = createElement('table', 'admin-table');

        const thead = createElement('thead');
        const headerRow = createElement('tr');
        ['ID', 'Nome', 'Categoria', 'Preço', 'Estoque', 'Ações'].forEach(function (label) {
            const th = createElement('th', 'admin-table__head', label);
            th.scope = 'col';
            headerRow.appendChild(th);
        });
        thead.appendChild(headerRow);

        const tbody = createElement('tbody');
        products.forEach(function (product) {
            tbody.appendChild(createProductRow(product));
        });

        table.appendChild(thead);
        table.appendChild(tbody);
        wrapper.appendChild(table);
        return wrapper;
    }

    // Emite um evento customizado cancelável para integrar formulários das próximas etapas.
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

    // Executa a exclusão de um produto na store e sincroniza a vitrine e o modal de detalhes.
    function handleDelete(productId) {
        if (!namespace.store) {
            return false;
        }

        const product = namespace.store.getById(productId);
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

        setFeedback('success', 'Produto "' + product.nome + '" (#' + product.id + ') excluído com sucesso.');
        render();
        return true;
    }

    // Exibe um aviso em alert todo em letras minúsculas para funcionalidades de próximos passos.
    function notifyUpcomingFeature(message) {
        if (typeof window !== 'undefined' && typeof window.alert === 'function') {
            window.alert(String(message || '').toLowerCase());
        }
    }

    // Roteia as ações da tabela administrativa (criar, editar, estoque e excluir).
    function handleAction(action, productId) {
        if (action === 'delete') {
            return handleDelete(productId);
        }

        const handledByListener = dispatchAdminAction(action, productId);
        if (handledByListener) {
            return true;
        }

        if (action === 'create') {
            notifyUpcomingFeature('funcionalidade de cadastro ainda não implementada.');
            return true;
        }
        if (action === 'edit') {
            notifyUpcomingFeature('funcionalidade de edição ainda não implementada.');
            return true;
        }
        if (action === 'stock') {
            notifyUpcomingFeature('funcionalidade de estoque ainda não implementada.');
            return true;
        }

        return false;
    }

    // Renderiza a barra superior, feedback e tabela de produtos dentro de #admin-root.
    function render(products, container) {
        if (typeof document === 'undefined') {
            return;
        }

        const target = container || getElement('admin-root');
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
        target.appendChild(createToolbar(items.length));

        const feedbackEl = createElement('p', 'admin-feedback');
        feedbackEl.id = 'admin-feedback';
        feedbackEl.setAttribute('role', 'status');
        if (lastFeedback) {
            feedbackEl.classList.add('is-' + lastFeedback.type);
            feedbackEl.textContent = lastFeedback.message;
            feedbackEl.hidden = false;
        } else {
            feedbackEl.hidden = true;
        }
        target.appendChild(feedbackEl);

        if (items.length === 0) {
            const emptyBox = createElement('div', 'surface-card admin-empty');
            emptyBox.appendChild(createElement('h2', 'placeholder-title', 'Nenhum produto cadastrado'));
            emptyBox.appendChild(createElement('p', 'placeholder-text', 'Cadastre um novo produto para iniciar o controle de catálogo e estoque.'));
            target.appendChild(emptyBox);
            return;
        }

        target.appendChild(createProductsTable(items));
    }

    // Vincula eventos de clique nos botões administrativos e atualização ao trocar de visão.
    function bindEvents() {
        const adminRoot = getElement('admin-root');
        if (adminRoot && typeof adminRoot.addEventListener === 'function') {
            adminRoot.addEventListener('click', function (event) {
                const actionTrigger = event.target && typeof event.target.closest === 'function'
                    ? event.target.closest('[data-admin-action]')
                    : null;
                if (!actionTrigger) {
                    return;
                }
                const action = actionTrigger.getAttribute('data-admin-action');
                const productId = actionTrigger.getAttribute('data-product-id');
                handleAction(action, productId);
            });
        }

        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('amazoff:viewchange', function (event) {
                if (event && event.detail && event.detail.view === 'gerenciamento') {
                    render();
                }
            });
        }
    }

    // Inicializa os eventos e renderiza a tabela administrativa pela primeira vez.
    function init() {
        if (initialized) {
            return;
        }
        initialized = true;
        bindEvents();
        render();
    }

    const adminApi = {
        getElement: getElement,
        createElement: createElement,
        clearElement: clearElement,
        formatPrice: formatPrice,
        setFeedback: setFeedback,
        confirmDelete: confirmDelete,
        createToolbar: createToolbar,
        createActionButton: createActionButton,
        createProductRow: createProductRow,
        createProductsTable: createProductsTable,
        dispatchAdminAction: dispatchAdminAction,
        notifyUpcomingFeature: notifyUpcomingFeature,
        handleDelete: handleDelete,
        handleAction: handleAction,
        render: render,
        bindEvents: bindEvents,
        init: init
    };

    namespace.admin = adminApi;

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = adminApi;
    }
}(typeof globalThis !== 'undefined' ? globalThis : window));
