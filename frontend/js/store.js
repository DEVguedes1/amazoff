(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    const STORAGE_KEY = 'amazoff:products:v1';
    const THRESHOLD_STORAGE_KEY = 'amazoff:lowStockThreshold:v1';
    const DEFAULT_LOW_STOCK_THRESHOLD = 5;
    let dataModule = namespace.data;

    if (!dataModule && typeof require === 'function') {
        dataModule = require('./data.js');
    }

    if (!dataModule) {
        throw new Error('AmazOFF.data deve ser carregado antes de store.js.');
    }

    function cloneReview(review) {
        return {
            id: review.id,
            produtoId: review.produtoId,
            nota: review.nota,
            comentario: review.comentario,
            criadoEm: review.criadoEm
        };
    }

    function cloneProduct(product) {
        return {
            id: product.id,
            nome: product.nome,
            descricao: product.descricao,
            preco: product.preco,
            categoria: product.categoria,
            marca: product.marca,
            imagem: product.imagem,
            estoque: product.estoque,
            quantidadeVendida: product.quantidadeVendida,
            criadoEm: product.criadoEm,
            reviews: Array.isArray(product.reviews) ? product.reviews.map(cloneReview) : []
        };
    }

    function createDomainError(code, message) {
        const error = new Error(message);
        error.code = code;
        return error;
    }

    // Valida um campo textual obrigatório removendo espaços extras nas pontas.
    function normalizeRequiredText(value, fieldLabel) {
        if (typeof value !== 'string' || value.trim().length === 0) {
            throw createDomainError('VALIDATION_ERROR', fieldLabel + ' é obrigatório.');
        }
        return value.trim();
    }

    // Normaliza textos de busca removendo acentos, espaços extras e diferenças de caixa.
    function normalizeSearchText(value) {
        if (typeof value !== 'string') {
            return '';
        }
        return value
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    // Valida que o preço é um número finito estritamente positivo (>= 0,01) com até 2 casas decimais.
    function parseValidPrice(value) {
        if (value === undefined || value === null || typeof value === 'boolean' || Array.isArray(value)) {
            throw createDomainError('VALIDATION_ERROR', 'Preço deve ser um número maior que zero.');
        }
        if (typeof value === 'string' && value.trim().length === 0) {
            throw createDomainError('VALIDATION_ERROR', 'Preço deve ser um número maior que zero.');
        }
        const numeric = Number(typeof value === 'string' ? value.trim().replace(',', '.') : value);
        const rounded = Math.round(numeric * 100) / 100;
        if (!Number.isFinite(numeric) || rounded <= 0) {
            throw createDomainError('VALIDATION_ERROR', 'Preço deve ser um número maior que zero.');
        }
        return rounded;
    }

    // Valida que a quantidade em estoque é um número inteiro explícito maior ou igual a zero.
    function parseValidStock(value) {
        if (value === undefined || value === null || typeof value === 'boolean' || Array.isArray(value)) {
            throw createDomainError('VALIDATION_ERROR', 'Estoque deve ser um número inteiro maior ou igual a zero.');
        }
        if (typeof value === 'string' && value.trim().length === 0) {
            throw createDomainError('VALIDATION_ERROR', 'Estoque deve ser um número inteiro maior ou igual a zero.');
        }
        const numeric = Number(typeof value === 'string' ? value.trim() : value);
        if (!Number.isInteger(numeric) || numeric < 0) {
            throw createDomainError('VALIDATION_ERROR', 'Estoque deve ser um número inteiro maior ou igual a zero.');
        }
        return numeric;
    }

    // Retorna sessionStorage quando disponível no navegador, com fallback seguro para null.
    function getDefaultStorage() {
        try {
            if (typeof global !== 'undefined' && global.sessionStorage) {
                return global.sessionStorage;
            }
        } catch (err) {
            return null;
        }
        return null;
    }

    function parsePositiveId(id) {
        if (id === undefined || id === null || id === '') {
            return null;
        }
        const numeric = Number(id);
        if (!Number.isInteger(numeric) || numeric <= 0) {
            return null;
        }
        return numeric;
    }

    /**
     * Store em memória com espelhamento em sessionStorage para manter estado entre páginas e F5.
     */
    class ProductStore {
        constructor(options) {
            const config = options || {};
            const hasCustomProducts = Array.isArray(config.initialProducts);
            this._storage = Object.prototype.hasOwnProperty.call(config, 'storage')
                ? config.storage
                : (hasCustomProducts ? null : getDefaultStorage());

            let source;
            if (hasCustomProducts) {
                source = config.initialProducts;
            } else {
                const stored = this._loadFromStorage();
                source = stored || dataModule.cloneInitialProducts();
            }

            this._products = source.map(cloneProduct);
            if (Number.isInteger(config.lowStockThreshold) && config.lowStockThreshold >= 0) {
                this.lowStockThreshold = config.lowStockThreshold;
            } else {
                const storedThreshold = this._loadThresholdFromStorage();
                this.lowStockThreshold = storedThreshold !== null ? storedThreshold : DEFAULT_LOW_STOCK_THRESHOLD;
            }
            this._nextProductId = this._computeNextProductId();
            this._nextReviewId = this._computeNextReviewId();
        }

        // Carrega o limite de estoque baixo salvo na sessão, retornando null quando ausente ou inválido.
        _loadThresholdFromStorage() {
            if (!this._storage || typeof this._storage.getItem !== 'function') {
                return null;
            }
            try {
                const raw = this._storage.getItem(THRESHOLD_STORAGE_KEY);
                if (raw === null || raw === undefined || String(raw).trim() === '') {
                    return null;
                }
                const parsed = Number(String(raw).trim());
                return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
            } catch (err) {
                return null;
            }
        }

        // Persiste o limite configurável de estoque baixo no sessionStorage da sessão atual.
        _saveThresholdToStorage() {
            if (!this._storage || typeof this._storage.setItem !== 'function') {
                return;
            }
            try {
                this._storage.setItem(THRESHOLD_STORAGE_KEY, String(this.lowStockThreshold));
            } catch (err) {
                // Ignora falhas de quota ou restrição de storage
            }
        }

        // Recarrega produtos e limite de estoque baixo a partir do sessionStorage (suporte a bfcache).
        reload() {
            const storedProducts = this._loadFromStorage();
            if (storedProducts !== null) {
                this._products = storedProducts.map(cloneProduct);
                this._nextProductId = this._computeNextProductId();
                this._nextReviewId = this._computeNextReviewId();
            }
            const storedThreshold = this._loadThresholdFromStorage();
            if (storedThreshold !== null) {
                this.lowStockThreshold = storedThreshold;
            }
            return this.getAll();
        }

        // Carrega os produtos persistidos na sessão do navegador, validando sua integridade.
        _loadFromStorage() {
            if (!this._storage || typeof this._storage.getItem !== 'function') {
                return null;
            }
            try {
                const raw = this._storage.getItem(STORAGE_KEY);
                if (!raw) {
                    return null;
                }
                const parsed = JSON.parse(raw);
                if (!Array.isArray(parsed)) {
                    return null;
                }
                const valid = parsed.every(function (item) {
                    return item && typeof item === 'object' && parsePositiveId(item.id) !== null && typeof item.nome === 'string';
                });
                return valid ? parsed.map(cloneProduct) : null;
            } catch (err) {
                return null;
            }
        }

        // Salva o estado atual dos produtos no sessionStorage para manter alterações entre páginas e F5.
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

        // Calcula o próximo código numérico sequencial disponível para novos produtos.
        _computeNextProductId() {
            let maxId = 100;
            this._products.forEach(function (product) {
                if (typeof product.id === 'number' && product.id > maxId) {
                    maxId = product.id;
                }
            });
            return maxId + 1;
        }

        _computeNextReviewId() {
            let maxId = 0;
            this._products.forEach(function (product) {
                if (Array.isArray(product.reviews)) {
                    product.reviews.forEach(function (review) {
                        if (typeof review.id === 'number' && review.id > maxId) {
                            maxId = review.id;
                        }
                    });
                }
            });
            return maxId + 1;
        }

        _findProductById(id) {
            const numericId = parsePositiveId(id);
            if (numericId === null) {
                return null;
            }
            return this._products.find(function (product) {
                return product.id === numericId;
            }) || null;
        }

        getAll() {
            return this._products.map(cloneProduct);
        }

        list(filters) {
            const opts = filters || {};
            const search = normalizeSearchText(opts.search);
            const categoria = typeof opts.categoria === 'string' ? opts.categoria.trim() : '';
            const ignoreCategory = !categoria || categoria.toLowerCase() === 'todas';

            return this._products
                .filter(function (product) {
                    if (search && normalizeSearchText(product.nome).indexOf(search) === -1) {
                        return false;
                    }
                    if (!ignoreCategory && product.categoria !== categoria) {
                        return false;
                    }
                    return true;
                })
                .map(cloneProduct);
        }

        getCategories() {
            const categories = new Set();
            this._products.forEach(function (product) {
                if (typeof product.categoria === 'string' && product.categoria.trim().length > 0) {
                    categories.add(product.categoria.trim());
                }
            });
            return Array.from(categories).sort(function (a, b) {
                return a.localeCompare(b, 'pt-BR');
            });
        }

        getById(id) {
            const found = this._findProductById(id);
            return found ? cloneProduct(found) : null;
        }

        listReviews(productId) {
            const product = this._findProductById(productId);
            if (!product) {
                throw createDomainError('PRODUCT_NOT_FOUND', 'Produto não encontrado.');
            }
            return product.reviews.map(cloneReview);
        }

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
            if (!reviewInput || typeof reviewInput !== 'object') {
                throw createDomainError('VALIDATION_ERROR', 'Dados da avaliação são obrigatórios.');
            }

            const nota = Number(reviewInput.nota);
            if (!Number.isFinite(nota) || nota < 1 || nota > 5) {
                throw createDomainError('VALIDATION_ERROR', 'A nota da avaliação deve estar entre 1 e 5.');
            }

            if (typeof reviewInput.comentario !== 'string' || reviewInput.comentario.trim().length === 0) {
                throw createDomainError('VALIDATION_ERROR', 'Comentário da avaliação é obrigatório.');
            }

            const newReview = {
                id: this._nextReviewId++,
                produtoId: product.id,
                nota: Math.round(nota * 10) / 10,
                comentario: reviewInput.comentario.trim(),
                criadoEm: new Date().toISOString()
            };

            product.reviews.push(newReview);
            this._saveToStorage();
            return cloneReview(newReview);
        }

        // Remove um produto existente pelo código único (id), retornando false se não encontrado.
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
            this._products.splice(index, 1);
            this._saveToStorage();
            return true;
        }

        // Valida os dados de entrada, impede id duplicado e cadastra um novo produto em memória.
        create(productInput) {
            if (!productInput || typeof productInput !== 'object') {
                throw createDomainError('VALIDATION_ERROR', 'Dados do produto são obrigatórios.');
            }

            const nome = normalizeRequiredText(productInput.nome, 'Nome do produto');
            const categoria = normalizeRequiredText(productInput.categoria, 'Categoria');
            const marca = normalizeRequiredText(productInput.marca, 'Marca');
            const preco = parseValidPrice(productInput.preco);
            const estoque = parseValidStock(productInput.estoque);
            const descricao = typeof productInput.descricao === 'string' ? productInput.descricao.trim() : '';
            const imagem = typeof productInput.imagem === 'string' ? productInput.imagem.trim() : '';

            let resolvedId;
            if (productInput.id !== undefined && productInput.id !== null && productInput.id !== '') {
                resolvedId = parsePositiveId(productInput.id);
                if (resolvedId === null) {
                    throw createDomainError('VALIDATION_ERROR', 'Código (id) do produto deve ser um inteiro positivo.');
                }
                if (this._findProductById(resolvedId)) {
                    throw createDomainError('DUPLICATE_ID', 'Já existe um produto cadastrado com o código ' + resolvedId + '.');
                }
                if (resolvedId >= this._nextProductId) {
                    this._nextProductId = resolvedId + 1;
                }
            } else {
                resolvedId = this._nextProductId++;
            }

            const newProduct = {
                id: resolvedId,
                nome: nome,
                descricao: descricao,
                preco: preco,
                categoria: categoria,
                marca: marca,
                imagem: imagem,
                estoque: estoque,
                quantidadeVendida: 0,
                criadoEm: new Date().toISOString(),
                reviews: []
            };

            this._products.push(newProduct);
            this._saveToStorage();
            return cloneProduct(newProduct);
        }

        // Atualiza os dados editáveis de um produto existente mantendo o código (id) imutável.
        update(id, patch) {
            const numericId = parsePositiveId(id);
            if (numericId === null) {
                throw createDomainError('NOT_FOUND', 'Produto não encontrado para atualização.');
            }
            const index = this._products.findIndex(function (product) {
                return product.id === numericId;
            });
            if (index === -1) {
                throw createDomainError('NOT_FOUND', 'Produto não encontrado para atualização.');
            }
            if (!patch || typeof patch !== 'object') {
                throw createDomainError('VALIDATION_ERROR', 'Campos de atualização inválidos.');
            }

            const current = this._products[index];

            // RN-03: id do produto é imutável após o cadastro.
            if (patch.id !== undefined && patch.id !== null && patch.id !== '' && Number(patch.id) !== current.id) {
                throw createDomainError('IMMUTABLE_ID', 'O código (id) do produto é imutável após o cadastro.');
            }

            const updated = cloneProduct(current);

            if (Object.prototype.hasOwnProperty.call(patch, 'nome')) {
                updated.nome = normalizeRequiredText(patch.nome, 'Nome do produto');
            }
            if (Object.prototype.hasOwnProperty.call(patch, 'categoria')) {
                updated.categoria = normalizeRequiredText(patch.categoria, 'Categoria');
            }
            if (Object.prototype.hasOwnProperty.call(patch, 'marca')) {
                updated.marca = normalizeRequiredText(patch.marca, 'Marca');
            }
            if (Object.prototype.hasOwnProperty.call(patch, 'preco')) {
                updated.preco = parseValidPrice(patch.preco);
            }
            if (Object.prototype.hasOwnProperty.call(patch, 'estoque')) {
                updated.estoque = parseValidStock(patch.estoque);
            }
            if (Object.prototype.hasOwnProperty.call(patch, 'descricao')) {
                updated.descricao = typeof patch.descricao === 'string' ? patch.descricao.trim() : '';
            }
            if (Object.prototype.hasOwnProperty.call(patch, 'imagem')) {
                updated.imagem = typeof patch.imagem === 'string' ? patch.imagem.trim() : '';
            }

            this._products[index] = updated;
            this._saveToStorage();
            return cloneProduct(updated);
        }

        // Atualiza apenas a quantidade em estoque de um produto existente validando inteiro >= 0.
        updateStock(id, quantidade) {
            const numericId = parsePositiveId(id);
            if (numericId === null) {
                throw createDomainError('NOT_FOUND', 'Produto não encontrado para atualização de estoque.');
            }
            const index = this._products.findIndex(function (product) {
                return product.id === numericId;
            });
            if (index === -1) {
                throw createDomainError('NOT_FOUND', 'Produto não encontrado para atualização de estoque.');
            }

            const validStock = parseValidStock(quantidade);
            this._products[index].estoque = validStock;
            this._saveToStorage();
            return cloneProduct(this._products[index]);
        }

        // Retorna o limite atual configurado para considerar um produto com estoque baixo.
        getLowStockThreshold() {
            return this.lowStockThreshold;
        }

        // Atualiza o limite configurável de estoque baixo exigindo número inteiro >= 0.
        setLowStockThreshold(threshold) {
            const validThreshold = parseValidStock(threshold);
            this.lowStockThreshold = validThreshold;
            this._saveThresholdToStorage();
            return this.lowStockThreshold;
        }

        // Retorna cópias dos produtos cujo estoque é menor ou igual ao limite configurado ou informado.
        getLowStock(threshold) {
            const targetLimit = threshold === undefined
                ? this.lowStockThreshold
                : parseValidStock(threshold);
            return this._products
                .filter(function (product) {
                    return product.estoque <= targetLimit;
                })
                .map(cloneProduct);
        }
    }

    const storeInstance = new ProductStore();

    namespace.ProductStore = ProductStore;
    namespace.store = storeInstance;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            ProductStore: ProductStore,
            store: storeInstance
        };
    }
}(typeof globalThis !== 'undefined' ? globalThis : window));
