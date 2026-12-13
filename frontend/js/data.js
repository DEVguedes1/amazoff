(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    let products = [];
    let fallbackProducts = [];
    let seedProducts = [];
    let catalogSource = 'local-json';
    const DUMMYJSON_URL = 'https://dummyjson.com/products?limit=150';
    const DUMMYJSON_CACHE_KEY = 'amazoff:dummyjson-catalog:v1';
    const DUMMYJSON_CACHE_TTL = 30 * 60 * 1000;
    const DUMMYJSON_PRODUCT_ID_OFFSET = 200000;
    const DUMMYJSON_STORE_ID = 'store-dummyjson-demo';
    const PRODUCTS_STORAGE_KEY = 'amazoff:products:v2';
    const AMAZOFF_STORE_ID = 'store-amazoff';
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
        { id: AMAZOFF_STORE_ID, ownerId: null, nome: 'Amazoff', descricao: 'Produtos com fotografia disponíveis no catálogo Amazoff.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' },
        { id: DUMMYJSON_STORE_ID, ownerId: null, nome: 'Catálogo de demonstração DummyJSON', descricao: 'Produtos e imagens da API pública DummyJSON; não representa um vendedor do marketplace.', imagem: '', criadoEm: '2026-12-01T12:00:00Z' },
        { id: 'store-legacy', ownerId: null, nome: 'AmazOFF — catálogo anterior', descricao: 'Produtos antigos sem informação confiável sobre o publicador.', imagem: '', criadoEm: '2026-01-01T12:00:00Z' }
    ];
    const CATEGORY_TRANSLATIONS = {
        beauty: 'Beleza',
        fragrances: 'Fragrâncias',
        furniture: 'Móveis',
        groceries: 'Mercearia',
        'home-decoration': 'Decoração para casa',
        'kitchen-accessories': 'Acessórios de cozinha',
        laptops: 'Notebooks',
        'mens-shirts': 'Camisetas masculinas',
        'mens-shoes': 'Calçados masculinos',
        'mens-watches': 'Relógios masculinos',
        'mobile-accessories': 'Acessórios para celular',
        motorcycle: 'Motocicletas',
        'skin-care': 'Cuidados com a pele',
        smartphones: 'Celulares',
        'sports-accessories': 'Acessórios esportivos',
        sunglasses: 'Óculos de sol',
        tablets: 'Tablets',
        tops: 'Blusas e camisetas',
        vehicle: 'Veículos',
        'womens-bags': 'Bolsas femininas',
        'womens-dresses': 'Vestidos femininos',
        'womens-jewellery': 'Joias femininas',
        'womens-shoes': 'Calçados femininos',
        'womens-watches': 'Relógios femininos'
    };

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
            return !item || (typeof item.id !== 'string' && !Number.isInteger(Number(item.id))) || !String(item.id).trim() || !item.nome || !item.categoria;
        })) {
            throw new Error('O arquivo products-data.json possui produtos inválidos.');
        }
        const ids = new Set(rows.map(function (item) { return String(item.id); }));
        if (ids.size !== rows.length) throw new Error('O arquivo products-data.json contém IDs duplicados.');
        const storeIds = new Set(INITIAL_STORES.map(function (store) { return store.id; }));
        products = rows.map(function (item) {
            const product = cloneProduct(item);
            product.id = typeof item.id === 'string' ? item.id : Number(item.id);
            if (!product.storeId || !storeIds.has(product.storeId)) product.storeId = 'store-legacy';
            return product;
        });
    }

    function validateFallbackProducts(rows) {
        setProducts(rows);
        seedProducts = products.map(cloneProduct);
        fallbackProducts = products.map(cloneProduct);
    }

    function normalizeCategory(value) {
        const category = value.trim().toLowerCase();
        return CATEGORY_TRANSLATIONS[category] || category.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').replace(/^./, function (letter) {
            return letter.toLocaleUpperCase('pt-BR');
        });
    }

    function isDummyJsonImageUrl(value) {
        if (typeof value !== 'string' || !value.trim()) return false;
        try {
            const imageUrl = new URL(value);
            return imageUrl.protocol === 'https:' && imageUrl.hostname === 'cdn.dummyjson.com' &&
                !/\.svg(?:$|[?#])/i.test(imageUrl.pathname);
        } catch (error) {
            return false;
        }
    }

    function mapDummyJsonProducts(rows) {
        if (!Array.isArray(rows)) throw new Error('A resposta DummyJSON não contém uma lista de produtos.');
        const ids = new Set();
        return rows.slice(0, 150).map(function (item) {
            const apiProductId = Number(item && item.id);
            if (!item || !Number.isInteger(apiProductId) || apiProductId < 1 ||
                typeof item.title !== 'string' || !item.title.trim() ||
                typeof item.category !== 'string' || !item.category.trim() ||
                !Number.isFinite(Number(item.price)) || Number(item.price) <= 0 ||
                !Number.isInteger(Number(item.stock)) || Number(item.stock) < 0) {
                throw new Error('A resposta DummyJSON contém um produto inválido.');
            }
            if (ids.has(apiProductId)) throw new Error('A resposta DummyJSON contém IDs duplicados.');
            ids.add(apiProductId);

            const candidates = [item.thumbnail].concat(Array.isArray(item.images) ? item.images : []);
            const images = Array.from(new Set(candidates.filter(isDummyJsonImageUrl)));
            return {
                id: DUMMYJSON_PRODUCT_ID_OFFSET + apiProductId,
                apiProductId: apiProductId,
                origem: 'dummyjson',
                nome: item.title.trim(),
                descricao: typeof item.description === 'string' ? item.description.trim() : '',
                preco: Math.round(Number(item.price) * 100) / 100,
                categoria: normalizeCategory(item.category),
                marca: typeof item.brand === 'string' && item.brand.trim() ? item.brand.trim() : '',
                imagem: images[0] || '',
                imagens: images,
                avaliacaoExterna: Number.isFinite(Number(item.rating)) ? Number(item.rating) : null,
                estoque: Number(item.stock),
                storeId: DUMMYJSON_STORE_ID,
                quantidadeVendida: 0,
                criadoEm: item.meta && typeof item.meta.createdAt === 'string'
                    ? item.meta.createdAt
                    : new Date().toISOString(),
                reviews: []
            };
        });
    }

    function updateCatalogStatus(state, message) {
        if (typeof document === 'undefined') return;
        const status = document.getElementById('catalog-source-status');
        if (!status) return;
        status.dataset.state = state;
        status.textContent = message;
        status.hidden = !message;
    }

    function readDummyJsonCache() {
        try {
            if (!global.localStorage) return null;
            const raw = global.localStorage.getItem(DUMMYJSON_CACHE_KEY);
            if (!raw) return null;
            const cached = JSON.parse(raw);
            if (!cached || !Array.isArray(cached.products) || !Number.isFinite(cached.savedAt)) return null;
            return {
                products: mapDummyJsonProducts(cached.products),
                savedAt: cached.savedAt,
                fresh: Date.now() - cached.savedAt < DUMMYJSON_CACHE_TTL
            };
        } catch (error) {
            return null;
        }
    }

    function readStoredDummyJsonCatalog() {
        try {
            if (!global.localStorage) return [];
            const saved = JSON.parse(global.localStorage.getItem(PRODUCTS_STORAGE_KEY) || '[]');
            if (!Array.isArray(saved)) return [];
            const productsByApiId = new Map();
            saved.forEach(function (product) {
                if (product && product.origem === 'dummyjson' && Number.isInteger(product.apiProductId)) {
                    productsByApiId.set(product.apiProductId, product);
                }
            });
            return Array.from(productsByApiId.values()).filter(function (product) {
                return Number.isInteger(product.id) && product.storeId === DUMMYJSON_STORE_ID &&
                    typeof product.nome === 'string' && product.nome.trim();
            }).map(cloneProduct);
        } catch (error) {
            return [];
        }
    }

    function writeDummyJsonCache(rows) {
        try {
            if (!global.localStorage) return false;
            global.localStorage.setItem(DUMMYJSON_CACHE_KEY, JSON.stringify({
                savedAt: Date.now(),
                products: rows
            }));
            return true;
        } catch (error) {
            return false;
        }
    }

    function setCatalog(rows, source) {
        setProducts(rows);
        catalogSource = source;
    }

    async function loadBrowserCatalog(sourceUrl) {
        updateCatalogStatus('loading', 'Carregando produtos do catálogo de demonstração…');

        let fallbackError = null;
        try {
            const response = await fetch(sourceUrl);
            if (!response.ok) throw new Error('HTTP ' + response.status + ' ao carregar products-data.json.');
            validateFallbackProducts(await response.json());
        } catch (error) {
            fallbackError = error;
            fallbackProducts = [];
        }

        const cached = readDummyJsonCache();
        if (cached && cached.fresh) {
            setCatalog(cached.products, 'dummyjson-cache');
            updateCatalogStatus('ready', 'Catálogo de demonstração: ' + products.length + ' produtos do cache DummyJSON.');
            return namespace.data;
        }

        let apiError;
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timeoutId = controller ? global.setTimeout(function () { controller.abort(); }, 12000) : null;
        try {
            const response = await fetch(DUMMYJSON_URL, controller ? { signal: controller.signal } : undefined);
            if (!response.ok) throw new Error('HTTP ' + response.status + ' ao consultar DummyJSON.');
            const payload = await response.json();
            const mapped = mapDummyJsonProducts(payload && payload.products);
            if (mapped.length === 0) throw new Error('DummyJSON retornou zero produtos.');
            setCatalog(mapped, 'dummyjson');
            if (!writeDummyJsonCache(payload.products.slice(0, 150)) && typeof console !== 'undefined') {
                console.warn('O catálogo DummyJSON foi carregado, mas não pôde ser armazenado em cache local.');
            }
            updateCatalogStatus('ready', 'Catálogo de demonstração: ' + mapped.length + ' produtos carregados do DummyJSON.');
            return namespace.data;
        } catch (error) {
            apiError = error;
        } finally {
            if (timeoutId !== null) global.clearTimeout(timeoutId);
        }

        if (cached) {
            setCatalog(cached.products, 'dummyjson-cache');
            updateCatalogStatus(
                'offline',
                'DummyJSON indisponível (' + apiError.message + '). Exibindo ' + products.length + ' produtos do cache local.'
            );
            return namespace.data;
        }
        const storedDummyJson = readStoredDummyJsonCatalog();
        if (storedDummyJson.length) {
            setCatalog(storedDummyJson, 'dummyjson-cache');
            updateCatalogStatus(
                'offline',
                'DummyJSON indisponível (' + apiError.message + '). Exibindo ' + products.length + ' produtos salvos localmente.'
            );
            return namespace.data;
        }
        if (fallbackProducts.length) {
            setCatalog(fallbackProducts, 'local-json');
            updateCatalogStatus(
                'offline',
                'DummyJSON indisponível (' + apiError.message + '). Exibindo catálogo local com ' + products.length + ' produtos.'
            );
            return namespace.data;
        }

        setCatalog([], 'empty');
        const details = [apiError && apiError.message, fallbackError && fallbackError.message].filter(Boolean).join('; ');
        updateCatalogStatus('error', 'Não foi possível carregar o catálogo online ou local. ' + details);
        return namespace.data;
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

    async function loadBackendCatalog() {
        updateCatalogStatus('loading', 'Carregando produtos do AmazOFF…');
        const api = namespace.api;
        if (!api || !api.produtos) throw new Error('Serviço HTTP do backend indisponível.');
        try {
            const rows = await api.produtos.listar();
            if (!Array.isArray(rows)) throw new Error('O backend não retornou uma lista de produtos.');
            setProducts(rows.map(function (row) { return Object.assign({}, row, { reviews: [], storeId: row.storeId || 'store-legacy' }); }));
            catalogSource = 'backend';
            updateCatalogStatus('ready', products.length ? products.length + ' produtos carregados do backend.' : 'Nenhum produto cadastrado.');
            return namespace.data;
        } catch (error) {
            setProducts([]);
            catalogSource = 'backend-error';
            updateCatalogStatus('error', error.message || 'Não foi possível carregar o catálogo do backend.');
            throw error;
        }
    }

    namespace.data = {
        get INITIAL_PRODUCTS() { return products; },
        cloneInitialProducts: function () { return products.map(cloneProduct); },
        cloneFallbackProducts: function () { return fallbackProducts.map(cloneProduct); },
        get catalogSource() { return catalogSource; },
        isDummyJsonCatalogActive: function () { return false; },
        isBackendCatalogActive: function () { return catalogSource === 'backend'; },
        isLegacySeedProduct: function (product) {
            if (!product || product.origem === 'dummyjson') return false;
            return seedProducts.some(function (seed) {
                return Number(seed.id) === Number(product.id);
            });
        },
        INITIAL_STORES: INITIAL_STORES,
        cloneInitialStores: function () { return INITIAL_STORES.map(function (store) { return Object.assign({}, store); }); }
    };

    if (typeof document === 'undefined' && typeof require === 'function') {
        validateFallbackProducts(require('./products-data.json'));
        catalogSource = 'local-json';
        namespace.dataReady = Promise.resolve(namespace.data);
    } else {
        const source = document.currentScript && document.currentScript.src
            ? new URL('products-data.json', document.currentScript.src).href
            : 'js/products-data.json';
        namespace.dataReady = loadBackendCatalog();
    }

    namespace.showDataError = showLoadError;
    namespace.waitForStore = function (callback) {
        return (namespace.storeReady || namespace.dataReady).then(callback).catch(function (error) {
            showLoadError(error);
        });
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = namespace.data;
}(typeof globalThis !== 'undefined' ? globalThis : window));
