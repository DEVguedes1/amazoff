(function (global) {
    'use strict';

    /**
     * Dados mock iniciais alinhados ao contrato JSON de Produto.java e Review.java.
     * As avaliações referenciam produtoId para evitar referência circular no JSON.
     */
    const INITIAL_PRODUCTS = [
        {
            id: 101,
            nome: 'Notebook AmazOFF Pro 15',
            descricao: 'Notebook ultrafino de 15,6 polegadas com processador octa-core, 16 GB de RAM e SSD NVMe de 512 GB.',
            preco: 4899.9,
            categoria: 'Eletrônicos',
            marca: 'TechNova',
            imagem: 'https://placehold.co/600x400/131921/FF9900?text=Notebook+Pro+15',
            estoque: 12,
            quantidadeVendida: 34,
            criadoEm: '2026-09-10T14:30:00Z',
            reviews: [
                {
                    id: 1,
                    produtoId: 101,
                    nota: 5,
                    comentario: 'Desempenho excelente para programação e compilação rápida.',
                    criadoEm: '2026-09-18T10:15:00Z'
                },
                {
                    id: 2,
                    produtoId: 101,
                    nota: 4,
                    comentario: 'Tela muito nítida e bateria dura o expediente inteiro.',
                    criadoEm: '2026-10-02T19:40:00Z'
                }
            ]
        },
        {
            id: 102,
            nome: 'Teclado Mecânico Tactile K8',
            descricao: 'Teclado mecânico ABNT2 com switches táteis silenciosos, keycaps PBT e conexão USB-C removível.',
            preco: 349.5,
            categoria: 'Periféricos',
            marca: 'KeyForge',
            imagem: 'https://placehold.co/600x400/232F3E/FFFFFF?text=Teclado+K8',
            estoque: 4,
            quantidadeVendida: 58,
            criadoEm: '2026-09-12T09:00:00Z',
            reviews: [
                {
                    id: 3,
                    produtoId: 102,
                    nota: 5,
                    comentario: 'Digitação confortável e construção bem sólida.',
                    criadoEm: '2026-09-25T16:20:00Z'
                },
                {
                    id: 4,
                    produtoId: 102,
                    nota: 5,
                    comentario: 'Layout ABNT2 perfeito para uso diário.',
                    criadoEm: '2026-10-05T11:05:00Z'
                },
                {
                    id: 5,
                    produtoId: 102,
                    nota: 4,
                    comentario: 'Ótimo custo-benefício pelo acabamento.',
                    criadoEm: '2026-10-14T08:50:00Z'
                }
            ]
        },
        {
            id: 103,
            nome: 'Mouse Sem Fio ErgoPulse',
            descricao: 'Mouse ergonômico sem fio com sensor óptico de 4000 DPI, 6 botões programáveis e bateria recarregável.',
            preco: 189.9,
            categoria: 'Periféricos',
            marca: 'KeyForge',
            imagem: '',
            estoque: 22,
            quantidadeVendida: 91,
            criadoEm: '2026-09-15T11:20:00Z',
            reviews: [
                {
                    id: 6,
                    produtoId: 103,
                    nota: 4,
                    comentario: 'Muito leve e confortável para longas jornadas.',
                    criadoEm: '2026-10-01T13:10:00Z'
                }
            ]
        },
        {
            id: 104,
            nome: 'Headset Studio Wave ANC',
            descricao: 'Fone de ouvido circum-auricular com cancelamento ativo de ruído, Bluetooth 5.3 e microfone removível.',
            preco: 629.0,
            categoria: 'Áudio',
            marca: 'SoundPeak',
            imagem: 'https://placehold.co/600x400/131921/FEBD69?text=Headset+ANC',
            estoque: 0,
            quantidadeVendida: 47,
            criadoEm: '2026-09-20T17:45:00Z',
            reviews: [
                {
                    id: 7,
                    produtoId: 104,
                    nota: 5,
                    comentario: 'Isolamento acústico impressionante em ambientes barulhentos.',
                    criadoEm: '2026-10-08T20:00:00Z'
                },
                {
                    id: 8,
                    produtoId: 104,
                    nota: 3,
                    comentario: 'Áudio excelente, mas aperta um pouco nas primeiras horas.',
                    criadoEm: '2026-10-19T14:30:00Z'
                }
            ]
        },
        {
            id: 105,
            nome: 'Caixa de Som Portátil Pulse Mini',
            descricao: 'Caixa Bluetooth resistente à água (IP67) com 20 W RMS e autonomia de até 12 horas.',
            preco: 279.9,
            categoria: 'Áudio',
            marca: 'SoundPeak',
            imagem: 'https://placehold.co/600x400/232F3E/FFD814?text=Pulse+Mini',
            estoque: 15,
            quantidadeVendida: 29,
            criadoEm: '2026-10-01T10:00:00Z',
            reviews: []
        },
        {
            id: 106,
            nome: 'Lâmpada Inteligente Wi-Fi RGB',
            descricao: 'Lâmpada LED 10W compatível com assistentes de voz, controle de temperatura de cor e agendamento por aplicativo.',
            preco: 64.9,
            categoria: 'Casa Inteligente',
            marca: 'DomusTech',
            imagem: 'https://placehold.co/600x400/131921/FFFFFF?text=Lampada+Wi-Fi',
            estoque: 3,
            quantidadeVendida: 120,
            criadoEm: '2026-10-04T15:10:00Z',
            reviews: [
                {
                    id: 9,
                    produtoId: 106,
                    nota: 4,
                    comentario: 'Configuração simples no Wi-Fi 2.4 GHz e bom brilho.',
                    criadoEm: '2026-10-12T21:15:00Z'
                }
            ]
        },
        {
            id: 107,
            nome: 'Tomada Inteligente com Medidor',
            descricao: 'Plugue inteligente de 16A com monitoramento de consumo em tempo real e proteção contra sobrecarga.',
            preco: 89.0,
            categoria: 'Casa Inteligente',
            marca: 'DomusTech',
            imagem: 'https://placehold.co/600x400/232F3E/FEBD69?text=Tomada+Smart',
            estoque: 9,
            quantidadeVendida: 41,
            criadoEm: '2026-10-07T08:30:00Z',
            reviews: []
        },
        {
            id: 108,
            nome: 'Estruturas de Dados na Prática',
            descricao: 'Guia ilustrado sobre árvores binárias de busca, tabelas hash, análise assintótica e projetos aplicados.',
            preco: 119.9,
            categoria: 'Livros',
            marca: 'Editora Algoritmo',
            imagem: 'https://placehold.co/600x400/131921/FF9900?text=Livro+ED',
            estoque: 5,
            quantidadeVendida: 63,
            criadoEm: '2026-10-10T12:00:00Z',
            reviews: [
                {
                    id: 10,
                    produtoId: 108,
                    nota: 5,
                    comentario: 'Explicações claras de ABB e hash com exemplos diretos.',
                    criadoEm: '2026-10-21T18:05:00Z'
                },
                {
                    id: 11,
                    produtoId: 108,
                    nota: 5,
                    comentario: 'Indispensável para revisão de algoritmos.',
                    criadoEm: '2026-10-25T09:40:00Z'
                }
            ]
        }
    ];

    function deepFreeze(value) {
        if (value && typeof value === 'object' && !Object.isFrozen(value)) {
            Object.freeze(value);
            Object.keys(value).forEach(function (key) {
                deepFreeze(value[key]);
            });
        }
        return value;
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

    function cloneInitialProducts() {
        return INITIAL_PRODUCTS.map(cloneProduct);
    }

    deepFreeze(INITIAL_PRODUCTS);

    const dataApi = {
        INITIAL_PRODUCTS: INITIAL_PRODUCTS,
        cloneInitialProducts: cloneInitialProducts
    };

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    namespace.data = dataApi;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = dataApi;
    }
}(typeof globalThis !== 'undefined' ? globalThis : window));
