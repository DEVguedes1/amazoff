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
     * Store enxuta em memória (somente leitura na fundação de dados).
     */
    class ProductStore {
        constructor(options) {
            const config = options || {};
            const source = Array.isArray(config.initialProducts)
                ? config.initialProducts
                : dataModule.cloneInitialProducts();
            this._products = source.map(cloneProduct);
        }

        getAll() {
            return this._products.map(cloneProduct);
        }

        getById(id) {
            const numericId = parsePositiveId(id);
            if (numericId === null) {
                return null;
            }
            const found = this._products.find(function (product) {
                return product.id === numericId;
            });
            return found ? cloneProduct(found) : null;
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
