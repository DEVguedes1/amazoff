(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    let initialized = false;
    let editingProductId = null;
    let selectedImage = '';
    let imageProcessing = false;
    let imageSelectionToken = 0;
    const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
    const MAX_STORED_IMAGE_BYTES = 320 * 1024;
    const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

    const FIELD_IDS = {
        nome: 'product-name',
        marca: 'product-brand',
        categoria: 'product-category',
        preco: 'product-price',
        estoque: 'product-stock',
        imagem: 'product-image',
        descricao: 'product-description'
    };

    // Busca um elemento no DOM pelo atributo id quando document estiver disponível.
    function getElement(id) {
        if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
            return null;
        }
        return document.getElementById(id);
    }

    function setImagePreview(source) {
        const preview = getElement('product-image-preview');
        const removeButton = getElement('product-image-remove');
        if (!preview) return;
        clearElement(preview);
        if (source) {
            const image = createElement('img', 'product-image-picker__image');
            image.src = source;
            image.alt = 'Prévia da imagem do produto';
            preview.appendChild(image);
        } else {
            preview.appendChild(createElement('span', '', 'Sem imagem'));
        }
        if (removeButton) removeButton.hidden = !source;
    }

    async function optimizeImage(file) {
        if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) throw new Error('Escolha uma imagem JPEG, PNG ou WebP.');
        if (file.size > MAX_IMAGE_BYTES) throw new Error('A imagem deve ter no máximo 8 MB.');
        if (typeof createImageBitmap !== 'function') throw new Error('Este navegador não permite otimizar a imagem.');
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext('2d');
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        let blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.78));
        if (!blob || !blob.type.includes('webp')) blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.72));
        if (!blob) throw new Error('Não foi possível processar esta imagem.');
        if (blob.size > MAX_STORED_IMAGE_BYTES) {
            const smaller = document.createElement('canvas');
            smaller.width = Math.max(1, Math.round(canvas.width * 0.7));
            smaller.height = Math.max(1, Math.round(canvas.height * 0.7));
            smaller.getContext('2d').drawImage(canvas, 0, 0, smaller.width, smaller.height);
            blob = await new Promise(resolve => smaller.toBlob(resolve, 'image/jpeg', 0.58));
        }
        if (!blob || blob.size > MAX_STORED_IMAGE_BYTES) throw new Error('Não foi possível reduzir a imagem o suficiente. Escolha outra.');
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
            reader.readAsDataURL(blob);
        });
    }

    function setImageFeedback(message, isError) {
        const feedback = getElement('product-image-feedback');
        if (!feedback) return;
        feedback.textContent = message;
        feedback.classList.toggle('is-error', Boolean(isError));
        feedback.classList.toggle('is-success', Boolean(message) && !isError);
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

    // Remove todos os nós filhos de um elemento antes de repopular opções.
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

    // Obtém a lista atual de categorias cadastradas na store.
    function getExistingCategories() {
        if (!namespace.store || typeof namespace.store.getCategories !== 'function') {
            return [];
        }
        return namespace.store.getCategories();
    }

    // Normaliza termos de categoria removendo acentos, espaços extras e diferenças de caixa.
    function normalizeCategoryTerm(value) {
        return String(value || '')
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    // Filtra e renderiza as opções do dropdown customizado de categorias do formulário.
    function renderCategoryOptions(categories, filter = '') {
        const categoryInput = getElement('product-category');
        const categoryDropdown = getElement('product-category-dropdown');
        if (!categoryInput || !categoryDropdown) {
            return;
        }

        const source = Array.isArray(categories) ? categories : [];
        const term = normalizeCategoryTerm(filter);
        const filtered = source.filter(function (cat) {
            return normalizeCategoryTerm(cat).indexOf(term) !== -1;
        });

        clearElement(categoryDropdown);

        if (filtered.length === 0) {
            categoryDropdown.hidden = true;
            return;
        }

        filtered.forEach(function (cat) {
            const li = createElement('li', null, cat);
            li.addEventListener('mousedown', function (e) {
                // mousedown dispara antes do blur do input
                e.preventDefault();
                categoryInput.value = cat;
                categoryDropdown.hidden = true;
            });
            categoryDropdown.appendChild(li);
        });

        categoryDropdown.hidden = false;
    }

    // Limpa todas as marcações de erro individuais dos campos do formulário.
    function clearFieldErrors() {
        Object.keys(FIELD_IDS).forEach(function (key) {
            const input = getElement(FIELD_IDS[key]);
            if (input && input.classList) {
                input.classList.remove('is-invalid');
                if (typeof input.removeAttribute === 'function') {
                    input.removeAttribute('aria-invalid');
                }
            }
            const errorEl = getElement('error-product-' + key);
            if (errorEl) {
                errorEl.textContent = '';
            }
        });
        setFormFeedback('');
    }

    // Exibe uma mensagem de erro abaixo do campo inválido e destaca o input correspondente.
    function showFieldError(fieldKey, message) {
        const input = getElement(FIELD_IDS[fieldKey]);
        if (input && input.classList) {
            input.classList.add('is-invalid');
            if (typeof input.setAttribute === 'function') {
                input.setAttribute('aria-invalid', 'true');
            }
        }
        const errorEl = getElement('error-product-' + fieldKey);
        if (errorEl) {
            errorEl.textContent = String(message);
        }
    }

    // Exibe ou oculta a mensagem de erro geral no rodapé do formulário de produto.
    function setFormFeedback(message) {
        const feedbackEl = getElement('product-form-feedback');
        if (!feedbackEl) {
            return;
        }
        if (!message) {
            feedbackEl.textContent = '';
            feedbackEl.hidden = true;
            return;
        }
        feedbackEl.textContent = String(message);
        feedbackEl.hidden = false;
    }

    // Lê os valores digitados nos campos do formulário de cadastro de produto.
    function readFormData() {
        return {
            nome: getElement(FIELD_IDS.nome) ? String(getElement(FIELD_IDS.nome).value || '') : '',
            marca: getElement(FIELD_IDS.marca) ? String(getElement(FIELD_IDS.marca).value || '') : '',
            categoria: getElement(FIELD_IDS.categoria) ? String(getElement(FIELD_IDS.categoria).value || '') : '',
            preco: getElement(FIELD_IDS.preco) ? String(getElement(FIELD_IDS.preco).value || '') : '',
            estoque: getElement(FIELD_IDS.estoque) ? String(getElement(FIELD_IDS.estoque).value || '') : '',
            imagem: selectedImage,
            descricao: getElement(FIELD_IDS.descricao) ? String(getElement(FIELD_IDS.descricao).value || '') : ''
        };
    }

    // Valida os campos obrigatórios, preço maior que zero e estoque inteiro não negativo.
    function validateFormData(data) {
        const errors = {};
        const nome = typeof data.nome === 'string' ? data.nome.trim() : '';
        const marca = typeof data.marca === 'string' ? data.marca.trim() : '';
        const categoria = typeof data.categoria === 'string' ? data.categoria.trim() : '';
        const precoRaw = typeof data.preco === 'string' ? data.preco.trim().replace(',', '.') : data.preco;
        const estoqueRaw = typeof data.estoque === 'string' ? data.estoque.trim() : data.estoque;
        const imagem = typeof data.imagem === 'string' ? data.imagem.trim() : '';
        const descricao = typeof data.descricao === 'string' ? data.descricao.trim() : '';

        if (!nome) {
            errors.nome = 'Informe o nome do produto.';
        }
        if (!marca) {
            errors.marca = 'Informe a marca do produto.';
        }
        if (!categoria) {
            errors.categoria = 'Informe a categoria do produto.';
        }

        const preco = precoRaw === '' ? NaN : Number(precoRaw);
        const roundedPreco = Math.round(preco * 100) / 100;
        if (!Number.isFinite(preco) || roundedPreco <= 0) {
            errors.preco = 'Informe um preço válido maior que zero.';
        }

        const estoque = estoqueRaw === '' ? NaN : Number(estoqueRaw);
        if (!Number.isInteger(estoque) || estoque < 0) {
            errors.estoque = 'Informe uma quantidade inteira de estoque maior ou igual a zero.';
        }

        const valid = Object.keys(errors).length === 0;
        return {
            valid: valid,
            errors: errors,
            values: {
                nome: nome,
                marca: marca,
                categoria: categoria,
                preco: valid ? roundedPreco : preco,
                estoque: estoque,
                imagem: imagem,
                descricao: descricao
            }
        };
    }

    // Limpa os valores dos campos e remove mensagens de erro do formulário.
    function resetForm() {
        Object.keys(FIELD_IDS).forEach(function (key) {
            const input = getElement(FIELD_IDS[key]);
            if (input) {
                input.value = '';
            }
        });
        selectedImage = '';
        imageProcessing = false;
        imageSelectionToken++;
        setImagePreview('');
        setImageFeedback('JPEG, PNG ou WebP. Até 8 MB antes da otimização.', false);
        const categoryDropdown = getElement('product-category-dropdown');
        if (categoryDropdown) {
            categoryDropdown.hidden = true;
        }
        clearFieldErrors();
    }

    // Prepara o formulário limpo e abre o modal para cadastrar um novo produto.
    function openCreate() {
        editingProductId = null;
        resetForm();
        setFormMode('create');

        const dialog = getElement('product-form-dialog');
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

    // Retorna o código do produto atualmente carregado em edição ou null no modo cadastro.
    function getEditingProductId() {
        return editingProductId;
    }

    // Configura título, botão de envio e exibição do código imutável conforme o modo do formulário.
    function setFormMode(mode, productId) {
        const isEdit = mode === 'edit';
        const titleEl = getElement('product-form-title');
        if (titleEl) {
            titleEl.textContent = isEdit ? 'Editar produto #' + productId : 'Novo produto';
        }

        const submitEl = getElement('product-form-submit');
        if (submitEl) {
            submitEl.textContent = isEdit ? 'Salvar alterações' : 'Salvar produto';
        }

        const idField = getElement('product-id-field');
        const idInput = getElement('product-id');
        if (idField) {
            idField.hidden = !isEdit;
        }
        if (idInput) {
            idInput.value = isEdit ? '#' + productId : '';
        }
    }

    // Preenche os campos do formulário com os dados atuais do produto selecionado.
    function fillForm(product) {
        if (!product || typeof product !== 'object') {
            return;
        }
        const values = {
            nome: product.nome || '',
            marca: product.marca || '',
            categoria: product.categoria || '',
            preco: product.preco !== undefined && product.preco !== null ? String(product.preco) : '',
            estoque: product.estoque !== undefined && product.estoque !== null ? String(product.estoque) : '',
            imagem: product.imagem || '',
            descricao: product.descricao || ''
        };

        Object.keys(FIELD_IDS).forEach(function (key) {
            const input = getElement(FIELD_IDS[key]);
            if (input && key !== 'imagem') {
                input.value = values[key];
            }
        });
        selectedImage = values.imagem;
        setImagePreview(selectedImage);
        setImageFeedback(selectedImage ? 'Imagem atual mantida. Selecione outra para substituir.' : 'JPEG, PNG ou WebP. Até 8 MB antes da otimização.', false);
    }

    // Carrega o produto selecionado na store e abre o modal preenchido para edição.
    function openEdit(productId) {
        if (!namespace.store || typeof namespace.store.getById !== 'function') {
            return false;
        }

        const product = typeof namespace.store.getOwnedProduct === 'function'
            ? namespace.store.getOwnedProduct(productId)
            : namespace.store.getById(productId);
        if (!product) {
            if (namespace.admin && typeof namespace.admin.setFeedback === 'function') {
                namespace.admin.setFeedback('error', 'Produto não encontrado para edição.');
            }
            return false;
        }

        editingProductId = product.id;
        resetForm();
        setFormMode('edit', product.id);
        fillForm(product);

        const dialog = getElement('product-form-dialog');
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

    // Fecha o modal de cadastro ou edição e limpa o estado pendente do formulário.
    function close() {
        editingProductId = null;
        const dialog = getElement('product-form-dialog');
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
        const categoryDropdown = getElement('product-category-dropdown');
        if (categoryDropdown) {
            categoryDropdown.hidden = true;
        }
        clearFieldErrors();
    }

    // Valida os dados do formulário no submit, cria ou atualiza o produto na store e atualiza a tela.
    async function handleSubmit(event) {
        if (event && typeof event.preventDefault === 'function') {
            event.preventDefault();
        }

        clearFieldErrors();
        if (imageProcessing) {
            setFormFeedback('Aguarde a otimização da imagem antes de salvar.');
            return false;
        }
        const rawData = readFormData();
        const validation = validateFormData(rawData);

        if (!validation.valid) {
            Object.keys(validation.errors).forEach(function (fieldKey) {
                showFieldError(fieldKey, validation.errors[fieldKey]);
            });
            setFormFeedback('Corrija os campos destacados antes de salvar o produto.');
            return false;
        }

        if (!namespace.store) {
            setFormFeedback('Serviço de armazenamento indisponível.');
            return false;
        }

        const targetEditId = editingProductId;
        let savedProduct;
        try {
            if (targetEditId !== null) {
                if (typeof namespace.store.update !== 'function') {
                    setFormFeedback('Atualização de produto indisponível.');
                    return false;
                }
                savedProduct = await namespace.store.update(targetEditId, validation.values);
            } else {
                if (typeof namespace.store.create !== 'function') {
                    setFormFeedback('Serviço de armazenamento indisponível.');
                    return false;
                }
                savedProduct = await namespace.store.create(validation.values);
            }
        } catch (err) {
            setFormFeedback(err && err.message ? err.message : 'Não foi possível salvar o produto.');
            return false;
        }

        close();

        if (namespace.admin) {
            if (typeof namespace.admin.setFeedback === 'function') {
                const actionVerb = targetEditId !== null ? 'atualizado' : 'cadastrado';
                namespace.admin.setFeedback(
                    'success',
                    'Produto "' + savedProduct.nome + '" (#' + savedProduct.id + ') ' + actionVerb + ' com sucesso.'
                );
            }
            if (typeof namespace.admin.render === 'function') {
                namespace.admin.render();
            }
        }

        if (namespace.catalog) {
            if (typeof namespace.catalog.populateCategories === 'function') {
                namespace.catalog.populateCategories();
            }
            if (typeof namespace.catalog.render === 'function') {
                namespace.catalog.render();
            }
        }

        return true;
    }

    // Registra os ouvintes do modal, do formulário e das ações create/edit vindas da aba administrativa.
    function bindEvents() {
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('amazoff:admin-action', function (event) {
                if (!event || !event.detail) {
                    return;
                }
                if (event.detail.action === 'create') {
                    if (typeof event.preventDefault === 'function') {
                        event.preventDefault();
                    }
                    openCreate();
                    return;
                }
                if (event.detail.action === 'edit') {
                    if (typeof event.preventDefault === 'function') {
                        event.preventDefault();
                    }
                    openEdit(event.detail.productId);
                }
            });
        }

        const dialog = getElement('product-form-dialog');
        if (dialog && typeof dialog.addEventListener === 'function') {
            dialog.addEventListener('click', function (event) {
                if (event.target === dialog) {
                    close();
                    return;
                }
                const closeBtn = event.target && typeof event.target.closest === 'function'
                    ? event.target.closest('[data-close-product-form]')
                    : null;
                if (closeBtn) {
                    close();
                }
            });

            dialog.addEventListener('close', function () {
                editingProductId = null;
                const categoryDropdown = getElement('product-category-dropdown');
                if (categoryDropdown) {
                    categoryDropdown.hidden = true;
                }
                clearFieldErrors();
            });
        }

        const form = getElement('product-form');
        if (form && typeof form.addEventListener === 'function') {
            form.addEventListener('submit', handleSubmit);
        }

        const imageInput = getElement(FIELD_IDS.imagem);
        if (imageInput) imageInput.addEventListener('change', async function () {
            const file = imageInput.files && imageInput.files[0];
            if (!file) return;
            const selectionToken = ++imageSelectionToken;
            imageProcessing = true;
            try {
                const optimized = await optimizeImage(file);
                if (selectionToken !== imageSelectionToken) return;
                selectedImage = optimized;
                setImagePreview(selectedImage);
                setImageFeedback('Prévia pronta. A imagem foi otimizada para armazenamento local.', false);
            } catch (error) {
                if (selectionToken !== imageSelectionToken) return;
                imageInput.value = '';
                setImageFeedback(error.message || 'Não foi possível usar esta imagem.', true);
            } finally {
                if (selectionToken === imageSelectionToken) imageProcessing = false;
            }
        });
        const removeImageButton = getElement('product-image-remove');
        if (removeImageButton) removeImageButton.addEventListener('click', function () {
            imageSelectionToken++;
            imageProcessing = false;
            selectedImage = '';
            if (imageInput) imageInput.value = '';
            setImagePreview('');
            setImageFeedback('Imagem removida. O produto usará a imagem padrão.', false);
        });

        const categoryInput = getElement('product-category');
        const categoryDropdown = getElement('product-category-dropdown');
        if (categoryInput && categoryDropdown && typeof categoryInput.addEventListener === 'function') {
            categoryInput.addEventListener('focus', function () {
                renderCategoryOptions(getExistingCategories(), categoryInput.value);
            });

            categoryInput.addEventListener('input', function () {
                renderCategoryOptions(getExistingCategories(), categoryInput.value);
            });

            categoryInput.addEventListener('blur', function () {
                categoryDropdown.hidden = true;
            });
        }
    }

    // Inicializa o módulo de formulário de produto uma única vez.
    function init() {
        if (initialized) {
            return;
        }
        initialized = true;
        bindEvents();
    }

    const productFormApi = {
        getExistingCategories: getExistingCategories,
        renderCategoryOptions: renderCategoryOptions,
        getEditingProductId: getEditingProductId,
        setFormMode: setFormMode,
        fillForm: fillForm,
        clearFieldErrors: clearFieldErrors,
        showFieldError: showFieldError,
        setFormFeedback: setFormFeedback,
        readFormData: readFormData,
        validateFormData: validateFormData,
        resetForm: resetForm,
        openCreate: openCreate,
        openEdit: openEdit,
        close: close,
        handleSubmit: handleSubmit,
        bindEvents: bindEvents,
        init: init
    };

    namespace.productForm = productFormApi;

    if (typeof document !== 'undefined') {
        const start = function () { namespace.waitForStore(init); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
        else start();
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = productFormApi;
    }
}(typeof globalThis !== 'undefined' ? globalThis : window));
