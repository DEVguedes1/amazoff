(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    let initialized = false;
    let lastFeedback = null;
    let editingStockProductId = null;
    const searchState = {
        query: '',
        field: 'todos'
    };
    let onlyLowStock = false;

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

    // Normaliza um termo de busca removendo acentos, espaços extras e convertendo para minúsculas.
    function normalizeSearchTerm(value) {
        if (typeof value !== 'string') {
            return '';
        }
        return value
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    // Verifica se há uma pesquisa textual ativa na página de gerenciamento.
    function hasActiveSearch() {
        return normalizeSearchTerm(searchState.query).length > 0;
    }

    // Retorna uma cópia do estado atual de pesquisa (termo e critério selecionado).
    function getSearchState() {
        return {
            query: searchState.query,
            field: searchState.field
        };
    }

    // Verifica se um produto atende ao critério de busca por ID, nome, categoria ou todos.
    function matchesSearch(product, state) {
        const activeState = state || searchState;
        const term = normalizeSearchTerm(activeState.query);
        if (!term) {
            return true;
        }

        const field = activeState.field || 'todos';
        const idTerm = term.replace(/^#/, '');
        const matchesId = idTerm.length > 0 && String(product.id) === idTerm;
        const matchesName = typeof product.nome === 'string' && normalizeSearchTerm(product.nome).indexOf(term) !== -1;
        const matchesCategory = typeof product.categoria === 'string' && normalizeSearchTerm(product.categoria).indexOf(term) !== -1;

        if (field === 'id') {
            return matchesId;
        }
        if (field === 'nome') {
            return matchesName;
        }
        if (field === 'categoria') {
            return matchesCategory;
        }
        return matchesId || matchesName || matchesCategory;
    }

    // Filtra a lista de produtos de acordo com o critério e termo de pesquisa atuais.
    function filterProducts(products) {
        if (!Array.isArray(products)) {
            return [];
        }
        if (!hasActiveSearch()) {
            return products;
        }
        return products.filter(function (product) {
            return matchesSearch(product, searchState);
        });
    }

    // Sincroniza os valores do input e do seletor de critério com o estado de pesquisa.
    function syncSearchControls() {
        const searchInput = getElement('admin-search-input');
        if (searchInput && searchInput.value !== searchState.query) {
            searchInput.value = searchState.query;
        }

        const searchField = getElement('admin-search-field');
        if (searchField && searchField.value !== searchState.field) {
            searchField.value = searchState.field;
        }
    }

    // Atualiza o termo ou critério de busca administrativa e re-renderiza a tabela.
    function setSearch(partial) {
        const next = partial || {};
        if (Object.prototype.hasOwnProperty.call(next, 'query')) {
            searchState.query = typeof next.query === 'string' ? next.query : '';
        }
        if (Object.prototype.hasOwnProperty.call(next, 'field')) {
            const validFields = ['todos', 'id', 'nome', 'categoria'];
            const candidate = typeof next.field === 'string' ? next.field.trim().toLowerCase() : 'todos';
            searchState.field = validFields.indexOf(candidate) !== -1 ? candidate : 'todos';
        }
        syncSearchControls();
        render();
    }

    // Limpa a pesquisa ativa na página de gerenciamento e restaura todos os produtos.
    function clearSearch() {
        searchState.query = '';
        searchState.field = 'todos';
        syncSearchControls();
        render();
    }

    // Obtém o limite atual configurado para alerta de estoque baixo na store.
    function getCurrentLowStockThreshold() {
        if (namespace.store && typeof namespace.store.getLowStockThreshold === 'function') {
            return namespace.store.getLowStockThreshold();
        }
        return 5;
    }

    // Verifica se um produto está abaixo ou igual ao limite atual de estoque baixo.
    function isLowStockProduct(product) {
        if (!product || typeof product.estoque !== 'number') {
            return false;
        }
        return product.estoque <= getCurrentLowStockThreshold();
    }

    // Informa se o filtro "Mostrar apenas estoque baixo" está ativo.
    function isOnlyLowStockActive() {
        return onlyLowStock;
    }

    // Ativa ou desativa o filtro de produtos com estoque baixo e re-renderiza a tabela.
    function setOnlyLowStock(enabled) {
        onlyLowStock = Boolean(enabled);
        render();
    }

    // Valida e altera o limite configurável de estoque baixo na store, atualizando a tabela.
    function updateLowStockThreshold(rawValue) {
        const cleaned = rawValue === undefined || rawValue === null ? '' : String(rawValue).trim();
        const numeric = cleaned === '' ? NaN : Number(cleaned);
        if (!Number.isInteger(numeric) || numeric < 0) {
            setFeedback('error', 'Informe um limite inteiro maior ou igual a zero para estoque baixo.');
            render();
            return false;
        }
        if (namespace.store && typeof namespace.store.setLowStockThreshold === 'function') {
            namespace.store.setLowStockThreshold(numeric);
        }
        render();
        return true;
    }

    // Limpa simultaneamente a busca textual e o filtro de estoque baixo na tabela administrativa.
    function resetAllFilters() {
        searchState.query = '';
        searchState.field = 'todos';
        onlyLowStock = false;
        syncSearchControls();
        render();
    }

    // Cria a tag visual de alerta para itens sem estoque ou com estoque baixo.
    function createStockStatusBadge(product) {
        if (!isLowStockProduct(product)) {
            return null;
        }
        const isOut = product.estoque === 0;
        const label = isOut ? 'Sem estoque' : 'Estoque baixo';
        const badge = createElement(
            'span',
            'admin-stock-badge ' + (isOut ? 'is-out' : 'is-low'),
            label
        );
        return badge;
    }

    // Monta os controles de filtro "Mostrar apenas estoque baixo" e limite configurável.
    function createLowStockControls(lowStockCount, threshold) {
        const wrapper = createElement('div', 'admin-inventory-controls');

        const toggleLabel = createElement('label', 'admin-low-stock-toggle');
        const checkbox = createElement('input', 'admin-low-stock-toggle__checkbox');
        checkbox.type = 'checkbox';
        checkbox.id = 'admin-only-low-stock';
        checkbox.checked = onlyLowStock;
        const toggleText = createElement(
            'span',
            'admin-low-stock-toggle__text',
            'Mostrar apenas estoque baixo (' + lowStockCount + ')'
        );
        toggleLabel.appendChild(checkbox);
        toggleLabel.appendChild(toggleText);

        const configGroup = createElement('div', 'admin-low-stock-config');
        const configLabel = createElement('label', 'admin-low-stock-config__label', 'Limite (<=):');
        configLabel.setAttribute('for', 'admin-low-stock-threshold');

        const thresholdInput = createElement('input', 'form-input admin-low-stock-config__input');
        thresholdInput.type = 'number';
        thresholdInput.id = 'admin-low-stock-threshold';
        thresholdInput.min = '0';
        thresholdInput.step = '1';
        thresholdInput.value = String(threshold);
        thresholdInput.setAttribute('aria-label', 'Limite de unidades para estoque baixo');

        configGroup.appendChild(configLabel);
        configGroup.appendChild(thresholdInput);

        wrapper.appendChild(toggleLabel);
        wrapper.appendChild(configGroup);
        return wrapper;
    }

    // Monta a barra superior com contagem, controles de estoque baixo e botões de ação.
    function createToolbar(visibleCount, totalCount, lowStockCount) {
        const total = totalCount === undefined ? visibleCount : totalCount;
        const lowCount = lowStockCount === undefined ? 0 : lowStockCount;
        const threshold = getCurrentLowStockThreshold();
        const filteringActive = hasActiveSearch() || onlyLowStock;

        const toolbar = createElement('div', 'admin-toolbar');
        const metaGroup = createElement('div', 'admin-toolbar__meta');
        const countText = filteringActive
            ? 'Exibindo ' + visibleCount + ' de ' + total + (total === 1 ? ' produto' : ' produtos')
            : (total === 1 ? '1 produto cadastrado' : total + ' produtos cadastrados');
        const countEl = createElement('p', 'admin-count', countText);
        metaGroup.appendChild(countEl);
        metaGroup.appendChild(createLowStockControls(lowCount, threshold));

        const actions = createElement('div', 'admin-toolbar__actions');
        if (hasActiveSearch()) {
            const clearBtn = createElement('button', 'btn btn--secondary', 'Limpar busca');
            clearBtn.type = 'button';
            clearBtn.setAttribute('data-admin-action', 'clear-search');
            actions.appendChild(clearBtn);
        }

        const newBtn = createElement('button', 'btn btn--buy admin-new-btn', 'Novo Produto');
        newBtn.type = 'button';
        newBtn.setAttribute('data-admin-action', 'create');
        actions.appendChild(newBtn);

        toolbar.appendChild(metaGroup);
        toolbar.appendChild(actions);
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

    // Retorna o código do produto atualmente com o editor rápido de estoque aberto ou null.
    function getEditingStockProductId() {
        return editingStockProductId;
    }

    // Abre o controle rápido de edição de estoque na linha do produto selecionado.
    function openStockEditor(productId) {
        if (!namespace.store || typeof namespace.store.getById !== 'function') {
            return false;
        }
        const product = typeof namespace.store.getOwnedProduct === 'function'
            ? namespace.store.getOwnedProduct(productId)
            : namespace.store.getById(productId);
        if (!product) {
            setFeedback('error', 'Produto não encontrado para ajuste de estoque.');
            return false;
        }
        editingStockProductId = product.id;
        render();
        return true;
    }

    // Fecha o controle rápido de estoque inline sem alterar a quantidade armazenada.
    function cancelStockEditor() {
        editingStockProductId = null;
        render();
    }

    // Ajusta em +1 ou -1 o valor digitado no input rápido de estoque respeitando o mínimo zero.
    function handleStockStep(productId, delta) {
        const input = getElement('stock-input-' + productId);
        if (!input) {
            return false;
        }
        const current = Number(String(input.value || '').trim());
        const base = Number.isFinite(current) && current >= 0 ? Math.trunc(current) : 0;
        const next = Math.max(0, base + Number(delta || 0));
        input.value = String(next);
        if (input.classList) {
            input.classList.remove('is-invalid');
        }
        return true;
    }

    // Valida e salva a nova quantidade em estoque do produto diretamente pela tabela administrativa.
    async function handleStockSave(productId, explicitValue) {
        if (!namespace.store || typeof namespace.store.updateStock !== 'function') {
            setFeedback('error', 'Serviço de armazenamento indisponível.');
            return false;
        }

        const input = getElement('stock-input-' + productId);
        const rawValue = explicitValue !== undefined
            ? String(explicitValue).trim()
            : (input ? String(input.value || '').trim() : '');

        const numericStock = rawValue === '' ? NaN : Number(rawValue);
        if (!Number.isInteger(numericStock) || numericStock < 0) {
            if (input && input.classList) {
                input.classList.add('is-invalid');
            }
            setFeedback('error', 'Informe uma quantidade inteira de estoque maior ou igual a zero.');
            return false;
        }

        let updatedProduct;
        try {
            updatedProduct = await namespace.store.updateStock(productId, numericStock);
        } catch (err) {
            setFeedback('error', err && err.message ? err.message : 'Não foi possível atualizar o estoque.');
            return false;
        }

        editingStockProductId = null;
        setFeedback('success', 'Estoque de "' + updatedProduct.nome + '" (#' + updatedProduct.id + ') atualizado para ' + updatedProduct.estoque + ' un.');
        render();
        return true;
    }

    // Cria a célula da tabela com controles rápidos (-/+, input, Salvar e Cancelar) para estoque.
    function createStockEditorCell(product) {
        const cell = createElement('td', 'admin-table__cell admin-table__stock');
        const editor = createElement('div', 'stock-inline-editor');

        const stepper = createElement('div', 'stock-inline-editor__stepper');
        const minusBtn = createElement('button', 'btn btn--secondary stock-inline-editor__step-btn', '-');
        minusBtn.type = 'button';
        minusBtn.setAttribute('aria-label', 'Diminuir estoque de ' + product.nome);
        minusBtn.setAttribute('data-admin-action', 'stock-step');
        minusBtn.setAttribute('data-product-id', String(product.id));
        minusBtn.setAttribute('data-step', '-1');

        const input = createElement('input', 'form-input stock-inline-editor__input');
        input.id = 'stock-input-' + product.id;
        input.type = 'number';
        input.min = '0';
        input.step = '1';
        input.value = String(product.estoque);
        input.setAttribute('aria-label', 'Quantidade em estoque de ' + product.nome);
        input.setAttribute('data-stock-input', String(product.id));

        const plusBtn = createElement('button', 'btn btn--secondary stock-inline-editor__step-btn', '+');
        plusBtn.type = 'button';
        plusBtn.setAttribute('aria-label', 'Aumentar estoque de ' + product.nome);
        plusBtn.setAttribute('data-admin-action', 'stock-step');
        plusBtn.setAttribute('data-product-id', String(product.id));
        plusBtn.setAttribute('data-step', '1');

        stepper.appendChild(minusBtn);
        stepper.appendChild(input);
        stepper.appendChild(plusBtn);

        const controls = createElement('div', 'stock-inline-editor__controls');
        const saveBtn = createElement('button', 'btn btn--buy admin-action-btn', 'Salvar');
        saveBtn.type = 'button';
        saveBtn.setAttribute('data-admin-action', 'stock-save');
        saveBtn.setAttribute('data-product-id', String(product.id));

        const cancelBtn = createElement('button', 'btn btn--secondary admin-action-btn', 'Cancelar');
        cancelBtn.type = 'button';
        cancelBtn.setAttribute('data-admin-action', 'stock-cancel');
        cancelBtn.setAttribute('data-product-id', String(product.id));

        controls.appendChild(saveBtn);
        controls.appendChild(cancelBtn);

        editor.appendChild(stepper);
        editor.appendChild(controls);
        cell.appendChild(editor);
        return cell;
    }

    // Monta uma linha da tabela administrativa com dados do produto, alerta de estoque e botões.
    function createProductRow(product) {
        const lowStock = isLowStockProduct(product);
        const row = createElement(
            'tr',
            lowStock ? 'admin-table__row admin-table__row--low-stock' : 'admin-table__row'
        );
        row.setAttribute('data-product-id', String(product.id));
        if (lowStock) {
            row.setAttribute('data-low-stock', 'true');
        }

        const idCell = createElement('td', 'admin-table__cell admin-table__id', '#' + product.id);

        const nameCell = createElement('td', 'admin-table__cell');
        nameCell.appendChild(createElement('span', 'admin-product-name', product.nome));
        if (product.marca) {
            nameCell.appendChild(createElement('span', 'admin-product-brand', product.marca));
        }

        const categoryCell = createElement('td', 'admin-table__cell', product.categoria || '—');
        const priceCell = createElement('td', 'admin-table__cell admin-table__price', formatPrice(product.preco));

        let stockCell;
        if (editingStockProductId === product.id) {
            stockCell = createStockEditorCell(product);
        } else {
            const stockClass = product.estoque === 0
                ? 'admin-table__cell admin-table__stock admin-stock-out'
                : (lowStock ? 'admin-table__cell admin-table__stock admin-stock-low' : 'admin-table__cell admin-table__stock');
            stockCell = createElement('td', stockClass);
            const stockWrap = createElement('div', 'admin-stock-cell-content');
            stockWrap.appendChild(createElement('span', 'admin-stock-qty', product.estoque + ' un.'));
            const badge = createStockStatusBadge(product);
            if (badge) {
                stockWrap.appendChild(badge);
            }
            stockCell.appendChild(stockWrap);
        }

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
    async function handleDelete(productId) {
        if (!namespace.store) {
            return false;
        }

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

        if (removed && typeof removed.then === 'function') {
            try { await removed; } catch (err) { setFeedback('error', err.message || 'Não foi possível excluir o produto.'); return false; }
        }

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

    // Exibe um aviso em alert todo em letras minúsculas para funcionalidades de próximos passos.
    function notifyUpcomingFeature(message) {
        if (typeof window !== 'undefined' && typeof window.alert === 'function') {
            window.alert(String(message || '').toLowerCase());
        }
    }

    // Roteia as ações da tabela administrativa (criar, editar, estoque, excluir e filtros).
    function handleAction(action, productId, triggerEl) {
        if (action === 'clear-search') {
            clearSearch();
            return true;
        }
        if (action === 'reset-filters') {
            resetAllFilters();
            return true;
        }
        if (action === 'delete') {
            return handleDelete(productId);
        }
        if (action === 'stock') {
            return openStockEditor(productId);
        }
        if (action === 'stock-step') {
            const stepDelta = triggerEl ? Number(triggerEl.getAttribute('data-step')) : 0;
            return handleStockStep(productId, stepDelta);
        }
        if (action === 'stock-save') {
            return handleStockSave(productId);
        }
        if (action === 'stock-cancel') {
            cancelStockEditor();
            return true;
        }

        if ((action === 'create' || action === 'edit') && editingStockProductId !== null) {
            editingStockProductId = null;
            render();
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

        let allItems;
        let lowStockItems;
        let items;
        if (!Array.isArray(products)) {
            allItems = namespace.store && typeof namespace.store.getProductsForCurrentUser === 'function'
                ? namespace.store.getProductsForCurrentUser()
                : [];
            lowStockItems = namespace.store && typeof namespace.store.getLowStockForCurrentUser === 'function'
                ? namespace.store.getLowStockForCurrentUser()
                : allItems.filter(isLowStockProduct);
            const baseItems = onlyLowStock ? lowStockItems : allItems;
            items = filterProducts(baseItems);
        } else {
            const ownedIds = new Set(namespace.store && typeof namespace.store.getProductsForCurrentUser === 'function'
                ? namespace.store.getProductsForCurrentUser().map(function (product) { return product.id; })
                : products.map(function (product) { return product.id; }));
            allItems = products.filter(function (product) { return ownedIds.has(product.id); });
            lowStockItems = products.filter(isLowStockProduct);
            lowStockItems = lowStockItems.filter(function (product) { return ownedIds.has(product.id); });
            items = allItems;
        }

        const filteringActive = hasActiveSearch() || onlyLowStock;

        clearElement(target);
        target.appendChild(createToolbar(items.length, allItems.length, lowStockItems.length));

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
            const emptyTitle = filteringActive ? 'Nenhum produto encontrado' : 'Nenhum produto cadastrado';
            let emptyText = 'Cadastre um novo produto para iniciar o controle de catálogo e estoque.';
            if (hasActiveSearch() && onlyLowStock) {
                emptyText = 'Nenhum produto com estoque baixo corresponde à busca informada.';
            } else if (onlyLowStock) {
                emptyText = 'Nenhum produto está com estoque abaixo ou igual ao limite configurado (' + getCurrentLowStockThreshold() + ' un.).';
            } else if (hasActiveSearch()) {
                emptyText = 'Nenhum produto encontrado para a busca informada.';
            }
            emptyBox.appendChild(createElement('h2', 'placeholder-title', emptyTitle));
            emptyBox.appendChild(createElement('p', 'placeholder-text', emptyText));
            if (filteringActive) {
                const emptyResetBtn = createElement(
                    'button',
                    'btn btn--secondary admin-empty__clear',
                    hasActiveSearch() && !onlyLowStock ? 'Limpar busca' : 'Mostrar todos os produtos'
                );
                emptyResetBtn.type = 'button';
                emptyResetBtn.setAttribute('data-admin-action', hasActiveSearch() && !onlyLowStock ? 'clear-search' : 'reset-filters');
                emptyBox.appendChild(emptyResetBtn);
            }
            target.appendChild(emptyBox);
            return;
        }

        target.appendChild(createProductsTable(items));
    }

    // Recarrega o estado salvo na sessão ao retornar à página administrativa pelo histórico (bfcache).
    async function refreshFromSession() {
        if (namespace.store && typeof namespace.store.reload === 'function') {
            await namespace.store.reload();
        }
        render();
    }

    // Vincula eventos de clique, teclado, estoque baixo e pesquisa na página administrativa.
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
                handleAction(action, productId, actionTrigger);
            });

            adminRoot.addEventListener('change', function (event) {
                const target = event.target;
                if (!target) {
                    return;
                }
                if (target.id === 'admin-only-low-stock') {
                    setOnlyLowStock(Boolean(target.checked));
                    return;
                }
                if (target.id === 'admin-low-stock-threshold') {
                    updateLowStockThreshold(target.value);
                }
            });

            adminRoot.addEventListener('keydown', function (event) {
                if (event.target && event.target.id === 'admin-low-stock-threshold' && event.key === 'Enter') {
                    event.preventDefault();
                    updateLowStockThreshold(event.target.value);
                    return;
                }
                const stockInput = event.target && typeof event.target.closest === 'function'
                    ? event.target.closest('[data-stock-input]')
                    : null;
                if (!stockInput) {
                    return;
                }
                if (event.key === 'Enter') {
                    event.preventDefault();
                    handleStockSave(stockInput.getAttribute('data-stock-input'));
                } else if (event.key === 'Escape') {
                    event.preventDefault();
                    cancelStockEditor();
                }
            });
        }

        const searchInput = getElement('admin-search-input');
        if (searchInput && typeof searchInput.addEventListener === 'function') {
            searchInput.addEventListener('input', function (event) {
                setSearch({ query: event.target.value });
            });
        }

        const searchField = getElement('admin-search-field');
        if (searchField && typeof searchField.addEventListener === 'function') {
            searchField.addEventListener('change', function (event) {
                setSearch({ field: event.target.value });
            });
        }

        const searchForm = getElement('admin-search-form');
        if (searchForm && typeof searchForm.addEventListener === 'function') {
            searchForm.addEventListener('submit', function (event) {
                event.preventDefault();
                setSearch({
                    query: searchInput ? searchInput.value : searchState.query,
                    field: searchField ? searchField.value : searchState.field
                });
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

    // Inicializa os eventos e renderiza a tabela administrativa pela primeira vez.
    function init() {
        if (initialized) {
            return;
        }
        initialized = true;
        const current = namespace.account && typeof namespace.account.currentUser === 'function' ? namespace.account.currentUser() : null;
        if (!current) {
            const root = getElement('admin-root');
            if (root) {
                clearElement(root);
                const gate = createElement('section', 'surface-card empty-state');
                gate.appendChild(createElement('h2', 'placeholder-title', 'Entre para acessar sua loja'));
                gate.appendChild(createElement('p', 'placeholder-text', 'Faça login para cadastrar e gerenciar seus produtos.'));
                const button = createElement('button', 'btn btn--buy', 'Entrar'); button.type = 'button'; button.setAttribute('data-account-login', 'true'); gate.appendChild(button);
                root.appendChild(gate);
            }
            if (namespace.account && typeof namespace.account.openAuth === 'function') namespace.account.openAuth('login');
            return;
        }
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
        getEditingStockProductId: getEditingStockProductId,
        openStockEditor: openStockEditor,
        cancelStockEditor: cancelStockEditor,
        handleStockStep: handleStockStep,
        handleStockSave: handleStockSave,
        createStockEditorCell: createStockEditorCell,
        normalizeSearchTerm: normalizeSearchTerm,
        hasActiveSearch: hasActiveSearch,
        getSearchState: getSearchState,
        matchesSearch: matchesSearch,
        filterProducts: filterProducts,
        syncSearchControls: syncSearchControls,
        setSearch: setSearch,
        clearSearch: clearSearch,
        getCurrentLowStockThreshold: getCurrentLowStockThreshold,
        isLowStockProduct: isLowStockProduct,
        isOnlyLowStockActive: isOnlyLowStockActive,
        setOnlyLowStock: setOnlyLowStock,
        updateLowStockThreshold: updateLowStockThreshold,
        resetAllFilters: resetAllFilters,
        createStockStatusBadge: createStockStatusBadge,
        createLowStockControls: createLowStockControls,
        refreshFromSession: refreshFromSession,
        render: render,
        bindEvents: bindEvents,
        init: init
    };

    namespace.admin = adminApi;

    if (typeof document !== 'undefined') {
        const start = function () { namespace.waitForStore(init); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
        else start();
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = adminApi;
    }
}(typeof globalThis !== 'undefined' ? globalThis : window));
