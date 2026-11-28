(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    let initialized = false;

    // Identifica a página atual ('gerenciamento' ou 'vitrine') com base na URL.
    function getCurrentPage() {
        if (typeof window === 'undefined' || !window.location || typeof window.location.pathname !== 'string') {
            return 'vitrine';
        }
        return window.location.pathname.toLowerCase().indexOf('gerenciamento') !== -1
            ? 'gerenciamento'
            : 'vitrine';
    }

    // Intercepta o clique em "Voltar ao topo" para rolar a página suavemente ao início.
    function scrollToTop(event) {
        if (event && typeof event.preventDefault === 'function') {
            event.preventDefault();
        }
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    // Registra os ouvintes de interação compartilhados entre as páginas da aplicação.
    function bindEvents() {
        if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
            return;
        }

        document.addEventListener('click', function (event) {
            if (!event.target || typeof event.target.closest !== 'function') {
                return;
            }
            const backToTop = event.target.closest('.back-to-top-link');
            if (backToTop) {
                scrollToTop(event);
            }
        });
    }

    // Inicializa os comportamentos compartilhados da página uma única vez.
    function init() {
        if (initialized) {
            return;
        }
        initialized = true;
        bindEvents();
    }

    const appApi = {
        getCurrentPage: getCurrentPage,
        scrollToTop: scrollToTop,
        bindEvents: bindEvents,
        init: init
    };

    namespace.app = appApi;

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = appApi;
    }
}(typeof globalThis !== 'undefined' ? globalThis : window));
