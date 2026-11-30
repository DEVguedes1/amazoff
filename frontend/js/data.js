(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    let products = [];
    const INITIAL_STORES = [
        { id: 'store-vision', ownerId: null, nome: 'Vision Store', descricao: 'Especialistas em telas e entretenimento para sua casa.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-pixelpro', ownerId: null, nome: 'PixelPro', descricao: 'Monitores e imagem para trabalho, criação e jogos.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-technova', ownerId: null, nome: 'TechNova', descricao: 'Computadores e notebooks para todas as rotinas.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-mobile-center', ownerId: null, nome: 'Mobile Center', descricao: 'Dispositivos móveis e tecnologia para acompanhar você.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-keyforge', ownerId: null, nome: 'KeyForge', descricao: 'Periféricos para produtividade e jogos.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-soundpeak', ownerId: null, nome: 'SoundPeak', descricao: 'Áudio para ouvir, trabalhar e aproveitar cada momento.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-urbana', ownerId: null, nome: 'Urbana', descricao: 'Roupas confortáveis para o cotidiano.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-move', ownerId: null, nome: 'Move', descricao: 'Calçados e acessórios para seguir em movimento.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-casaforma', ownerId: null, nome: 'CasaForma', descricao: 'Móveis funcionais para deixar a casa do seu jeito.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-brasa', ownerId: null, nome: 'Brasa & Lar', descricao: 'Eletrodomésticos que simplificam o dia a dia.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-amazoff-market', ownerId: null, nome: 'AmazOFF Market', descricao: 'Acessórios úteis para trabalho, lazer e viagem.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-livros', ownerId: null, nome: 'Livraria Horizonte', descricao: 'Leituras para aprender, imaginar e descobrir.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-casa-conecta', ownerId: null, nome: 'Casa Conecta', descricao: 'Tecnologia simples para uma casa mais inteligente.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: 'store-legacy', ownerId: null, nome: 'AmazOFF — catálogo anterior', descricao: 'Produtos antigos sem informação confiável sobre o publicador.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' }
    ];

    function cloneReview(review) {
        return Object.assign({}, review);
    }

    function cloneProduct(product) {
        return Object.assign({}, product, {
            reviews: Array.isArray(product.reviews) ? product.reviews.map(cloneReview) : []
        });
    }

    function setProducts(rows) {
        if (!Array.isArray(rows) || rows.some(function (item) {
            return !item || !Number.isInteger(Number(item.id)) || !item.nome || !item.categoria;
        })) {
            throw new Error('O arquivo products-data.json possui produtos inválidos.');
        }
        const ids = new Set(rows.map(function (item) { return Number(item.id); }));
        if (ids.size !== rows.length) throw new Error('O arquivo products-data.json contém IDs duplicados.');
        const storeIds = new Set(INITIAL_STORES.map(function (store) { return store.id; }));
        if (rows.some(function (item) { return !item.storeId || !storeIds.has(item.storeId); })) {
            throw new Error('Todos os produtos mockados devem apontar para uma loja inicial válida.');
        }
        products = rows.map(cloneProduct);
    }

    function showLoadError(error) {
        if (typeof document === 'undefined' || !document.body) return;
        if (document.querySelector('.data-load-error')) return;
        const message = document.createElement('p');
        message.className = 'data-load-error';
        message.setAttribute('role', 'alert');
        message.textContent = 'Não foi possível carregar o catálogo. Inicie o frontend por um servidor HTTP local e recarregue a página. Detalhe: ' + error.message;
        const target = document.querySelector('.app-main .container') || document.body;
        target.prepend(message);
    }

    namespace.data = {
        get INITIAL_PRODUCTS() { return products; },
        cloneInitialProducts: function () { return products.map(cloneProduct); },
        INITIAL_STORES: INITIAL_STORES,
        cloneInitialStores: function () { return INITIAL_STORES.map(function (store) { return Object.assign({}, store); }); }
    };

    if (typeof document === 'undefined' && typeof require === 'function') {
        setProducts(require('./products-data.json'));
        namespace.dataReady = Promise.resolve(namespace.data);
    } else {
        const source = document.currentScript && document.currentScript.src
            ? new URL('products-data.json', document.currentScript.src).href
            : 'js/products-data.json';
        namespace.dataReady = fetch(source).then(function (response) {
            if (!response.ok) throw new Error('HTTP ' + response.status);
            return response.json();
        }).then(function (rows) {
            setProducts(rows);
            return namespace.data;
        }).catch(function (error) {
            showLoadError(error);
            throw error;
        });
    }

    namespace.showDataError = showLoadError;
    namespace.waitForStore = function (callback) {
        return (namespace.storeReady || namespace.dataReady).then(callback).catch(function (error) {
            showLoadError(error);
        });
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = namespace.data;
}(typeof globalThis !== 'undefined' ? globalThis : window));
