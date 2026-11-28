(function (global) {
    'use strict';

    const namespace = global.AmazOFF || (global.AmazOFF = {});
    const VALID_VIEWS = Object.freeze({
        vitrine: 'Vitrine / Catálogo',
        gerenciamento: 'Gerenciamento'
    });

    let currentView = 'vitrine';
    let initialized = false;

    function isValidView(viewName) {
        return typeof viewName === 'string' && Object.prototype.hasOwnProperty.call(VALID_VIEWS, viewName);
    }

    function resolveViewFromHash(hash) {
        if (typeof hash !== 'string') {
            return 'vitrine';
        }
        const cleaned = hash.replace(/^#\/?/, '').trim().toLowerCase();
        return isValidView(cleaned) ? cleaned : 'vitrine';
    }

    function updateDomForView(viewName) {
        if (typeof document === 'undefined') {
            return;
        }

        const sections = document.querySelectorAll('[data-view-section]');
        sections.forEach(function (section) {
            const target = section.getAttribute('data-view-section');
            section.hidden = target !== viewName;
        });

        const navButtons = document.querySelectorAll('[data-view]');
        navButtons.forEach(function (button) {
            const target = button.getAttribute('data-view');
            const active = target === viewName;
            button.classList.toggle('is-active', active);
            if (active) {
                button.setAttribute('aria-current', 'page');
            } else {
                button.removeAttribute('aria-current');
            }
        });

        if (typeof document.getElementById === 'function') {
            const modeLabel = document.getElementById('header-current-mode');
            if (modeLabel) {
                modeLabel.textContent = VALID_VIEWS[viewName];
            }
        }

        document.title = 'AmazOFF — ' + VALID_VIEWS[viewName];
    }

    function syncHash(viewName) {
        if (typeof window === 'undefined') {
            return;
        }
        const expectedHash = '#' + viewName;
        if (window.location.hash === expectedHash) {
            return;
        }
        try {
            if (window.history && typeof window.history.replaceState === 'function') {
                window.history.replaceState(null, '', expectedHash);
                return;
            }
        } catch (err) {
            // Fallback seguro para ambientes restritivos sob file://
        }
        window.location.hash = expectedHash;
    }

    function dispatchViewChange(viewName) {
        if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function' || typeof CustomEvent !== 'function') {
            return;
        }
        window.dispatchEvent(new CustomEvent('amazoff:viewchange', {
            detail: { view: viewName }
        }));
    }

    function navigate(viewName, options) {
        const opts = options || {};
        const updateHash = opts.updateHash !== false;
        const resolved = isValidView(viewName) ? viewName : 'vitrine';

        currentView = resolved;
        updateDomForView(resolved);

        if (updateHash) {
            syncHash(resolved);
        }

        dispatchViewChange(resolved);
        return resolved;
    }

    function bindEvents() {
        if (typeof document === 'undefined' || typeof window === 'undefined') {
            return;
        }

        document.addEventListener('click', function (event) {
            if (!event.target || typeof event.target.closest !== 'function') {
                return;
            }

            const backToTop = event.target.closest('.back-to-top-link');
            if (backToTop) {
                event.preventDefault();
                if (typeof window.scrollTo === 'function') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
                return;
            }

            const trigger = event.target.closest('[data-view], [data-view-target]');
            if (!trigger) {
                return;
            }

            const targetView = trigger.getAttribute('data-view') || trigger.getAttribute('data-view-target');
            if (!isValidView(targetView)) {
                return;
            }

            if (trigger.tagName === 'A') {
                event.preventDefault();
            }

            navigate(targetView, { updateHash: true });
        });

        window.addEventListener('hashchange', function () {
            const hashView = resolveViewFromHash(window.location.hash);
            if (hashView !== currentView) {
                navigate(hashView, { updateHash: false });
            }
        });
    }

    function init() {
        if (initialized) {
            return;
        }
        initialized = true;

        bindEvents();

        const initialView = typeof window !== 'undefined'
            ? resolveViewFromHash(window.location.hash)
            : 'vitrine';
        navigate(initialView, { updateHash: true });
    }

    const appApi = {
        VALID_VIEWS: VALID_VIEWS,
        getCurrentView: function () { return currentView; },
        resolveViewFromHash: resolveViewFromHash,
        navigate: navigate,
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
