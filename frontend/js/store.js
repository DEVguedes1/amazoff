(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    const STORAGE_KEY = 'amazoff:products:v2';
    const STORES_STORAGE_KEY = 'amazoff:stores:v1';
    const USERS_STORAGE_KEY = 'amazoff:users:v1';
    const SESSION_STORAGE_KEY = 'amazoff:current-user:v1';
    const LEGACY_STORAGE_KEY = 'amazoff:products:v1';
    const THRESHOLD_STORAGE_KEY = 'amazoff:lowStockThreshold:v2';
    const LEGACY_THRESHOLD_STORAGE_KEY = 'amazoff:lowStockThreshold:v1';
    const DEFAULT_LOW_STOCK_THRESHOLD = 5;
    const DUMMYJSON_PRODUCT_ID_OFFSET = 200000;
    const DUMMYJSON_STORE_ID = 'store-dummyjson-demo';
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
            autorId: review.autorId || null,
            autorNome: review.autorNome || '',
            criadoEm: review.criadoEm
        };
    }

    function cloneProduct(product) {
        const clone = Object.assign({}, product, {
            storeId: product.storeId || 'store-legacy',
            reviews: Array.isArray(product.reviews) ? product.reviews.map(cloneReview) : []
        });
        if (Array.isArray(product.imagens)) clone.imagens = product.imagens.slice();
        return clone;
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

    // Retorna localStorage quando disponível no navegador, com fallback seguro para null.
    function getDefaultStorage() {
        try {
            if (typeof global !== 'undefined' && global.localStorage) {
                return global.localStorage;
            }
        } catch (err) {
            return null;
        }
        return null;
    }

    function getLegacySessionValue(key) {
        try {
            return typeof global !== 'undefined' && global.sessionStorage ? global.sessionStorage.getItem(key) : null;
        } catch (err) { return null; }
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

    function normalizeProductId(id) {
        if (id === undefined || id === null || String(id).trim() === '') return null;
        return String(id).trim();
    }

    /**
     * Store em memória com espelhamento persistente para manter estado entre páginas e recarregamentos.
     */
    class ProductStore {
        constructor(options) {
            const config = options || {};
            const hasCustomProducts = Array.isArray(config.initialProducts);
            this._backend = !hasCustomProducts && typeof dataModule.isBackendCatalogActive === 'function' && dataModule.isBackendCatalogActive();
            this._storage = Object.prototype.hasOwnProperty.call(config, 'storage')
                ? config.storage
                : (hasCustomProducts ? null : getDefaultStorage());
            this._stores = this._loadStores();

            let source;
            let needsSeedSave = false;
            if (hasCustomProducts) {
                source = config.initialProducts;
            } else {
                const stored = this._backend ? null : this._loadFromStorage();
                const initialProducts = dataModule.cloneInitialProducts();
                if (this._backend || !stored) {
                    source = initialProducts;
                    needsSeedSave = false;
                } else if (dataModule.isDummyJsonCatalogActive()) {
                    const storedDemoByApiId = new Map(stored.filter(function (product) {
                        return product.origem === 'dummyjson' && Number.isInteger(product.apiProductId);
                    }).map(function (product) {
                        return [product.apiProductId, product];
                    }));
                    const localProducts = stored.filter(function (product) {
                        return product.origem !== 'dummyjson';
                    }).map(function (product) {
                        if (dataModule.isLegacySeedProduct(product)) {
                            return Object.assign({}, product, { catalogArchived: true });
                        }
                        return product;
                    });
                    const usedIds = new Set(localProducts.map(function (product) { return product.id; }));
                    let alternateId = Math.max.apply(null, Array.from(usedIds).concat([DUMMYJSON_PRODUCT_ID_OFFSET])) + 1;
                    const refreshedDemoProducts = initialProducts.map(function (product) {
                        const previous = storedDemoByApiId.get(product.apiProductId);
                        let id = previous && !usedIds.has(previous.id) ? previous.id : product.id;
                        if (usedIds.has(id)) {
                            while (usedIds.has(alternateId)) alternateId += 1;
                            id = alternateId++;
                        }
                        usedIds.add(id);
                        if (!previous) return Object.assign({}, product, { id: id });
                        return Object.assign({}, product, {
                            id: id,
                            estoque: previous.estoque,
                            quantidadeVendida: previous.quantidadeVendida || 0,
                            criadoEm: previous.criadoEm || product.criadoEm,
                            reviews: Array.isArray(previous.reviews) ? previous.reviews : []
                        });
                    });
                    source = refreshedDemoProducts.concat(localProducts);
                    needsSeedSave = JSON.stringify(source.map(cloneProduct)) !==
                        JSON.stringify(stored.map(cloneProduct));
                } else {
                    const seedIds = new Set(initialProducts.map(function (product) { return product.id; }));
                    const storedById = new Map(stored.filter(function (product) {
                        return product.origem !== 'dummyjson';
                    }).map(function (product) { return [product.id, product]; }));
                    const localSeeds = initialProducts.map(function (product) {
                        const previous = storedById.get(product.id);
                        if (!previous) return product;
                        const restored = Object.assign({}, product, previous);
                        delete restored.catalogArchived;
                        return restored;
                    });
                    const userProducts = stored.filter(function (product) {
                        return product.origem !== 'dummyjson' && !seedIds.has(product.id);
                    });
                    const archivedDemoProducts = stored.filter(function (product) {
                        return product.origem === 'dummyjson';
                    }).map(function (product) {
                        return Object.assign({}, product, { catalogArchived: true });
                    });
                    source = localSeeds.concat(userProducts, archivedDemoProducts);
                    needsSeedSave = JSON.stringify(source.map(cloneProduct)) !==
                        JSON.stringify(stored.map(cloneProduct));
                }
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
            if (!hasCustomProducts && this._storage && typeof this._storage.setItem === 'function') {
                if (needsSeedSave || this._needsStoreMigration) this._saveToStorage();
            }
        }

        // Carrega o limite de estoque baixo salvo na sessão, retornando null quando ausente ou inválido.
        _loadThresholdFromStorage() {
            if (!this._storage || typeof this._storage.getItem !== 'function') {
                return null;
            }
            try {
                const current = this._storage.getItem(THRESHOLD_STORAGE_KEY);
                const raw = current || this._storage.getItem(LEGACY_THRESHOLD_STORAGE_KEY) || getLegacySessionValue(LEGACY_THRESHOLD_STORAGE_KEY);
                if (raw === null || raw === undefined || String(raw).trim() === '') {
                    return null;
                }
                const parsed = Number(String(raw).trim());
                if (!Number.isInteger(parsed) || parsed < 0) return null;
                if (!current) { try { this._storage.setItem(THRESHOLD_STORAGE_KEY, String(parsed)); } catch (err) { /* Dados antigos seguem legíveis mesmo sem espaço para migrar. */ } }
                return parsed;
            } catch (err) {
                return null;
            }
        }

        // Persiste o limite configurável de estoque baixo.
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

        // Recarrega produtos e limite salvo (suporte a bfcache).
        reload() {
            if (this._backend) {
                return global.AmazOFF.api.produtos.listar().then(function (rows) {
                    this._products = rows.map(function (row) { return Object.assign({}, cloneProduct(row), { storeId: row.storeId || 'store-legacy' }); });
                    return this.getAll();
                }.bind(this));
            }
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
                const current = this._storage.getItem(STORAGE_KEY);
                const raw = current || this._storage.getItem(LEGACY_STORAGE_KEY) || getLegacySessionValue(LEGACY_STORAGE_KEY);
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
                if (!valid) return null;
                this._needsStoreMigration = parsed.some(function (item) {
                    return !item.storeId || !this._stores.some(function (store) { return store.id === item.storeId; });
                }, this);
                const normalized = parsed.map(function (item) {
                    const product = cloneProduct(item);
                    if (!product.storeId || !this._stores.some(function (store) { return store.id === product.storeId; })) product.storeId = 'store-legacy';
                    return product;
                }, this);
                if (!current) { try { this._storage.setItem(STORAGE_KEY, JSON.stringify(normalized)); } catch (err) { /* Dados antigos seguem legíveis mesmo sem espaço para migrar. */ } }
                return normalized;
            } catch (err) {
                return null;
            }
        }

        // Salva o estado atual dos produtos para manter alterações entre páginas e recarregamentos.
        _saveToStorage() {
            if (this._backend) return;
            if (!this._storage || typeof this._storage.setItem !== 'function') {
                return;
            }
            try {
                this._storage.setItem(STORAGE_KEY, JSON.stringify(this._products));
            } catch (err) {
                // Ignora falhas de quota ou restrição de storage sem quebrar o fluxo em memória
            }
        }

        _loadStores() {
            const defaults = typeof dataModule.cloneInitialStores === 'function' ? dataModule.cloneInitialStores() : [];
            if (!this._storage || typeof this._storage.getItem !== 'function') return defaults;
            try {
                const saved = JSON.parse(this._storage.getItem(STORES_STORAGE_KEY) || '[]');
                const byId = new Map(defaults.map(function (store) { return [store.id, store]; }));
                if (Array.isArray(saved)) saved.forEach(function (store) { if (store && store.id) byId.set(store.id, Object.assign({}, store)); });
                if (byId.has(DUMMYJSON_STORE_ID)) {
                    byId.set(DUMMYJSON_STORE_ID, Object.assign({}, byId.get(DUMMYJSON_STORE_ID), {
                        ownerId: null,
                        nome: 'Catálogo de demonstração DummyJSON',
                        descricao: 'Produtos e imagens da API pública DummyJSON; não representa um vendedor do marketplace.'
                    }));
                }
                return Array.from(byId.values());
            } catch (err) { return defaults; }
        }

        _saveStores() {
            if (!this._storage || typeof this._storage.setItem !== 'function') return;
            try { this._storage.setItem(STORES_STORAGE_KEY, JSON.stringify(this._stores)); } catch (err) { /* Mantém as lojas disponíveis em memória. */ }
        }

        _getCurrentUser() {
            if (!this._storage || typeof this._storage.getItem !== 'function') return null;
            try { return JSON.parse(this._storage.getItem(SESSION_STORAGE_KEY) || 'null'); } catch (err) { return null; }
        }

        _getOwnedStore() {
            if (this._backend) return this._stores.find(function (store) { return store.id === 'store-legacy'; }) || this._stores[0];
            const current = this._getCurrentUser();
            if (!current || current.id === undefined) throw createDomainError('AUTH_REQUIRED', 'Entre na sua conta para gerenciar produtos.');
            const shop = this._stores.find(function (store) { return String(store.ownerId) === String(current.id); });
            if (!shop) throw createDomainError('STORE_NOT_FOUND', 'Sua loja não foi encontrada. Entre novamente na sua conta.');
            return shop;
        }

        _ownsProduct(product) {
            if (this._backend) return !!product;
            if (!product) return false;
            const current = this._getCurrentUser();
            if (!current) return false;
            const shop = this._stores.find(function (store) { return store.id === product.storeId; });
            return !!shop && shop.ownerId !== null && String(shop.ownerId) === String(current.id);
        }

        _requireOwnedProduct(id) {
            const product = this._findProductById(id);
            if (!product) throw createDomainError('NOT_FOUND', 'Produto não encontrado.');
            if (!this._ownsProduct(product)) throw createDomainError('FORBIDDEN', 'Você só pode alterar produtos da sua própria loja.');
            return product;
        }

        // Cria (ou recupera) a loja que pertence a uma conta cadastrada.
        ensureUserStore(userId) {
            if (!this._storage || typeof this._storage.getItem !== 'function') throw createDomainError('STORAGE_UNAVAILABLE', 'Armazenamento local indisponível.');
            let users;
            try { users = JSON.parse(this._storage.getItem(USERS_STORAGE_KEY) || '[]'); } catch (err) { users = []; }
            const owner = Array.isArray(users) && users.find(function (user) { return String(user.id) === String(userId); });
            if (!owner) throw createDomainError('USER_NOT_FOUND', 'A conta proprietária da loja não existe.');
            let shop = this._stores.find(function (item) { return String(item.ownerId) === String(owner.id); });
            if (!shop) {
                shop = { id: 'store-user-' + owner.id, ownerId: owner.id, nome: 'Loja de ' + owner.nome, descricao: 'Produtos publicados por ' + owner.nome + '.', imagem: '', criadoEm: new Date().toISOString() };
                this._stores.push(shop);
            }
            owner.storeId = shop.id;
            this._storage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
            this._saveStores();
            const current = this._getCurrentUser();
            if (current && String(current.id) === String(owner.id)) {
                current.storeId = shop.id;
                this._storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(current));
            }
            return Object.assign({}, shop);
        }

        getStores() { return this._stores.map(function (store) { return Object.assign({}, store); }); }

        getStoreById(storeId) {
            const shop = this._stores.find(function (item) { return item.id === String(storeId); });
            return shop ? Object.assign({}, shop) : null;
        }

        getProductsByStore(storeId) {
            return this._products.filter(function (product) {
                return product.storeId === String(storeId) && product.catalogArchived !== true;
            }).map(cloneProduct);
        }

        getProductsForCurrentUser() {
            const current = this._getCurrentUser();
            if (!current) return [];
            const shop = this._stores.find(function (item) { return String(item.ownerId) === String(current.id); });
            return shop ? this.getProductsByStore(shop.id) : [];
        }

        getOwnedProduct(id) {
            const product = this._findProductById(id);
            return this._ownsProduct(product) ? cloneProduct(product) : null;
        }

        getLowStockForCurrentUser() {
            const ownedIds = new Set(this.getProductsForCurrentUser().map(function (product) { return product.id; }));
            return this.getLowStock().filter(function (product) { return ownedIds.has(product.id); });
        }

        updateOwnStore(patch) {
            const shop = this._getOwnedStore();
            if (!patch || typeof patch !== 'object') throw createDomainError('VALIDATION_ERROR', 'Dados da loja inválidos.');
            if (Object.prototype.hasOwnProperty.call(patch, 'nome')) shop.nome = normalizeRequiredText(patch.nome, 'Nome da loja');
            if (Object.prototype.hasOwnProperty.call(patch, 'descricao')) shop.descricao = typeof patch.descricao === 'string' ? patch.descricao.trim() : '';
            if (Object.prototype.hasOwnProperty.call(patch, 'imagem')) shop.imagem = typeof patch.imagem === 'string' ? patch.imagem : '';
            this._saveStores();
            return Object.assign({}, shop);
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
            const productId = normalizeProductId(id);
            if (productId === null) {
                return null;
            }
            return this._products.find(function (product) {
                return String(product.id) === productId;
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
                    if (product.catalogArchived === true) return false;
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
                if (product.catalogArchived === true) return;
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

        setReviews(productId, reviews) {
            const product = this._findProductById(productId);
            if (!product) return false;
            product.reviews = Array.isArray(reviews) ? reviews.map(cloneReview) : [];
            return true;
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
                autorId: reviewInput.autorId || null,
                autorNome: typeof reviewInput.autorNome === 'string' ? reviewInput.autorNome : '',
                criadoEm: new Date().toISOString()
            };

            if (this._backend) {
                return global.AmazOFF.api.avaliacoes.cadastrar({ produtoId: String(product.id), nota: newReview.nota, comentario: newReview.comentario })
                    .then(function (saved) { product.reviews.push(saved); return cloneReview(saved); });
            }

            product.reviews.push(newReview);
            this._saveToStorage();
            return cloneReview(newReview);
        }

        // Remove um produto existente pelo código único (id), retornando false se não encontrado.
        remove(id) {
            const productId = normalizeProductId(id);
            if (productId === null) {
                return false;
            }
            const index = this._products.findIndex(function (product) {
                return String(product.id) === productId;
            });
            if (index === -1) {
                return false;
            }
            if (!this._ownsProduct(this._products[index])) return false;
            if (this._backend) {
                return global.AmazOFF.api.produtos.remover(productId).then(function () {
                    this._products.splice(index, 1);
                    return true;
                }.bind(this));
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
            const ownerStore = this._getOwnedStore();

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
                storeId: ownerStore.id,
                quantidadeVendida: 0,
                criadoEm: new Date().toISOString(),
                reviews: []
            };

            if (this._backend) {
                return global.AmazOFF.api.produtos.cadastrar({
                    nome: nome, descricao: descricao, preco: preco, categoria: categoria,
                    marca: marca, imagem: imagem, estoque: estoque
                }).then(function (saved) {
                    saved.storeId = ownerStore.id;
                    saved.reviews = [];
                    this._products.push(saved);
                    return cloneProduct(saved);
                }.bind(this));
            }

            this._products.push(newProduct);
            this._saveToStorage();
            return cloneProduct(newProduct);
        }

        // Atualiza os dados editáveis de um produto existente mantendo o código (id) imutável.
        update(id, patch) {
            const productId = normalizeProductId(id);
            if (productId === null) {
                throw createDomainError('NOT_FOUND', 'Produto não encontrado para atualização.');
            }
            const index = this._products.findIndex(function (product) {
                return String(product.id) === productId;
            });
            if (index === -1) {
                throw createDomainError('NOT_FOUND', 'Produto não encontrado para atualização.');
            }
            if (!patch || typeof patch !== 'object') {
                throw createDomainError('VALIDATION_ERROR', 'Campos de atualização inválidos.');
            }

            const current = this._requireOwnedProduct(productId);

            // RN-03: id do produto é imutável após o cadastro.
            if (patch.id !== undefined && patch.id !== null && patch.id !== '' && String(patch.id).replace(/^#/, '') !== String(current.id)) {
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

            if (this._backend) {
                return global.AmazOFF.api.produtos.atualizar(productId, {
                    nome: updated.nome, descricao: updated.descricao, preco: updated.preco,
                    categoria: updated.categoria, marca: updated.marca, imagem: updated.imagem,
                    estoque: updated.estoque
                }).then(function (saved) {
                    saved.storeId = current.storeId;
                    saved.reviews = current.reviews || [];
                    this._products[index] = saved;
                    return cloneProduct(saved);
                }.bind(this));
            }
            this._products[index] = updated;
            this._saveToStorage();
            return cloneProduct(updated);
        }

        // Atualiza apenas a quantidade em estoque de um produto existente validando inteiro >= 0.
        updateStock(id, quantidade) {
            const productId = normalizeProductId(id);
            if (productId === null) {
                throw createDomainError('NOT_FOUND', 'Produto não encontrado para atualização de estoque.');
            }
            const index = this._products.findIndex(function (product) {
                return String(product.id) === productId;
            });
            if (index === -1) {
                throw createDomainError('NOT_FOUND', 'Produto não encontrado para atualização de estoque.');
            }
            this._requireOwnedProduct(productId);

            const validStock = parseValidStock(quantidade);
            if (this._backend) {
                return global.AmazOFF.api.produtos.definirEstoque(productId, validStock).then(function (saved) {
                    saved.storeId = this._products[index].storeId;
                    saved.reviews = this._products[index].reviews || [];
                    this._products[index] = saved;
                    return cloneProduct(saved);
                }.bind(this));
            }
            this._products[index].estoque = validStock;
            this._saveToStorage();
            return cloneProduct(this._products[index]);
        }

        purchase(items) {
            if (!Array.isArray(items) || !items.length) throw createDomainError('VALIDATION_ERROR', 'O carrinho está vazio.');
            const grouped = new Map();
            items.forEach((item) => {
                const id = normalizeProductId(item && item.id);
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
            if (this._backend) {
                return checked.reduce(function (promise, item) {
                    return promise.then(function (results) {
                        return global.AmazOFF.api.produtos.vender(String(item.product.id), item.quantity).then(function (saved) {
                            saved.storeId = item.product.storeId;
                            saved.reviews = item.product.reviews || [];
                            const index = this._products.findIndex(function (product) { return String(product.id) === String(saved.id); });
                            if (index >= 0) this._products[index] = saved;
                            results.push({ id: saved.id, nome: saved.nome, preco: saved.preco, quantidade: item.quantity, storeId: saved.storeId });
                            return results;
                        }.bind(this));
                    }.bind(this));
                }.bind(this), Promise.resolve([]));
            }
            checked.forEach(function (item) {
                item.product.estoque -= item.quantity;
                item.product.quantidadeVendida = (item.product.quantidadeVendida || 0) + item.quantity;
            });
            this._saveToStorage();
            return checked.map(function (item) { return { id: item.product.id, nome: item.product.nome, preco: item.product.preco, quantidade: item.quantity, storeId: item.product.storeId }; });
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
                    return product.catalogArchived !== true && product.estoque <= targetLimit;
                })
                .map(cloneProduct);
        }
    }

    namespace.ProductStore = ProductStore;
    let storeInstance = null;
    if (typeof document === 'undefined') {
        storeInstance = new ProductStore();
        namespace.store = storeInstance;
        namespace.storeReady = Promise.resolve(storeInstance);
    } else {
        namespace.storeReady = namespace.dataReady.then(function () {
            storeInstance = new ProductStore();
            namespace.store = storeInstance;
            return storeInstance;
        });
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            ProductStore: ProductStore,
            store: storeInstance
        };
    }
}(typeof globalThis !== 'undefined' ? globalThis : window));
