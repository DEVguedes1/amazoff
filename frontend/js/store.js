(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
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

    // Valida que o preço é um número finito estritamente positivo com até 2 casas decimais.
    function parseValidPrice(value) {
        const numeric = Number(value);
        if (!Number.isFinite(numeric) || numeric <= 0) {
            throw createDomainError('VALIDATION_ERROR', 'Preço deve ser um número maior que zero.');
        }
        return Math.round(numeric * 100) / 100;
    }

    // Valida que a quantidade em estoque é um número inteiro maior ou igual a zero.
    function parseValidStock(value) {
        const numeric = Number(value);
        if (!Number.isInteger(numeric) || numeric < 0) {
            throw createDomainError('VALIDATION_ERROR', 'Estoque deve ser um número inteiro maior ou igual a zero.');
        }
        return numeric;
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
     * Store em memória para catálogo, filtros, avaliações e gerenciamento.
     */
    class ProductStore {
        constructor(options) {
            const config = options || {};
            const source = Array.isArray(config.initialProducts)
                ? config.initialProducts
                : dataModule.cloneInitialProducts();
            this._products = source.map(cloneProduct);
            this._nextProductId = this._computeNextProductId();
            this._nextReviewId = this._computeNextReviewId();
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
            const search = typeof opts.search === 'string' ? opts.search.trim().toLowerCase() : '';
            const categoria = typeof opts.categoria === 'string' ? opts.categoria.trim() : '';
            const ignoreCategory = !categoria || categoria.toLowerCase() === 'todas';

            return this._products
                .filter(function (product) {
                    if (search && product.nome.toLowerCase().indexOf(search) === -1) {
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
            return true;
        }

        // Valida os dados de entrada, impede id duplicado e cadastra um novo produto em memória.
        create(productInput) {
            if (!productInput || typeof productInput !== 'object') {
                throw createDomainError('VALIDATION_ERROR', 'Dados do produto são obrigatórios.');
            }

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

            const nome = normalizeRequiredText(productInput.nome, 'Nome do produto');
            const categoria = normalizeRequiredText(productInput.categoria, 'Categoria');
            const marca = normalizeRequiredText(productInput.marca, 'Marca');
            const preco = parseValidPrice(productInput.preco);
            const estoque = parseValidStock(productInput.estoque);
            const descricao = typeof productInput.descricao === 'string' ? productInput.descricao.trim() : '';
            const imagem = typeof productInput.imagem === 'string' ? productInput.imagem.trim() : '';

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
            return cloneProduct(newProduct);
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
