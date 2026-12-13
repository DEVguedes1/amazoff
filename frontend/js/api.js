(function (global) {
    'use strict';
    const base = String(global.AMAZOFF_API_BASE || '/api').replace(/\/+$/, '');

    async function request(path, options) {
        let response;
        try {
            response = await fetch(base + path, Object.assign({ credentials: 'include', headers: { Accept: 'application/json' } }, options || {}));
        } catch (_) {
            throw new Error('Não foi possível conectar ao backend AmazOFF.');
        }
        if (!response.ok) {
            let message = 'A operação não foi concluída (HTTP ' + response.status + ').';
            try { const body = await response.json(); message = body.erro || body.message || message; } catch (_) { /* A resposta pode não ter JSON. */ }
            const error = new Error(message); error.status = response.status; throw error;
        }
        if (response.status === 204) return null;
        return response.json();
    }
    function json(method, data) {
        return { method: method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) };
    }
    const chaveFilaEventos = 'amazoff:event-outbox:v1';
    function lerFilaEventos() { try { const eventos = JSON.parse(global.localStorage.getItem(chaveFilaEventos) || '[]'); return Array.isArray(eventos) ? eventos : []; } catch (_) { return []; } }
    function salvarFilaEventos(eventos) { try { global.localStorage.setItem(chaveFilaEventos, JSON.stringify(eventos.slice(-500))); } catch (_) { /* Evento permanecerá pendente apenas na memória desta tentativa. */ } }
    global.AmazOFF = global.AmazOFF || {};
    global.AmazOFF.api = {
        request: request,
        produtos: {
            listar: () => request('/produtos'),
            buscar: id => request('/produtos/' + encodeURIComponent(id)),
            cadastrar: dados => request('/produtos', json('POST', dados)),
            atualizar: (id, dados) => request('/produtos/' + encodeURIComponent(id), json('PUT', dados)),
            remover: id => request('/produtos/' + encodeURIComponent(id), { method: 'DELETE' }),
            definirEstoque: (id, quantidade) => request('/produtos/' + encodeURIComponent(id) + '/estoque', json('PUT', { quantidade: quantidade })),
            vender: (id, quantidade) => request('/produtos/' + encodeURIComponent(id) + '/vendas', json('POST', { quantidade: quantidade }))
        },
        avaliacoes: {
            porCliente: id => request('/avaliacoes?autorId=' + encodeURIComponent(id)),
            listar: id => request('/avaliacoes?produtoId=' + encodeURIComponent(id)),
            cadastrar: dados => request('/avaliacoes', json('POST', dados))
        },
        clientes: {
            cadastrar: dados => request('/clientes', json('POST', dados)),
            sair: () => request('/clientes/sessao', { method: 'DELETE' }),
            autenticar: dados => request('/clientes/sessao', json('POST', dados)),
            buscar: id => request('/clientes/' + encodeURIComponent(id)),
            atualizar: (id, dados) => request('/clientes/' + encodeURIComponent(id), json('PUT', dados)),
            remover: id => request('/clientes/' + encodeURIComponent(id), { method: 'DELETE' })
        },
        metricas: {
            async registrar(evento) {
                const eventoPendente = Object.assign({ operacaoId: global.crypto.randomUUID(), ocorridoEm: new Date().toISOString(), quantidadeUnidades: 0 }, evento);
                try { await request('/eventos', json('POST', eventoPendente)); global.AmazOFF.metricasPendentes = false; return { persistido: true }; }
                catch (erro) { salvarFilaEventos(lerFilaEventos().concat(eventoPendente)); global.AmazOFF.metricasPendentes = true; return { persistido: false, erro: erro }; }
            },
            async enviarPendentes() {
                const pendentes = [];
                for (const evento of lerFilaEventos()) {
                    try { await request('/eventos', json('POST', evento)); }
                    catch (_) { pendentes.push(evento); }
                }
                salvarFilaEventos(pendentes);
                global.AmazOFF.metricasPendentes = pendentes.length > 0;
                return pendentes.length;
            }
        }
    };
}(typeof globalThis !== 'undefined' ? globalThis : window));
