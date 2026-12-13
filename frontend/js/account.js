(function () {
    'use strict';
    const keys = { guest: 'amazoff:guest-cart-id:v1', users: 'amazoff:users:v1', user: 'amazoff:current-user:v1', cart: 'amazoff:cart:v1', orders: 'amazoff:orders:v1' };
    const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (_) { return fallback; } };
    const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
    const user = () => {
        const session = read(keys.user, null); if (!session) return null;
        if (session.email && session.nome) return session;
        const users = read(keys.users, []);
        return (Array.isArray(users) && users.find(person => String(person.id) === String(session.id))) || session;
    };
    let cartOwner;
    let cartSnapshot;
    let cartBusy = false;
    let expiryTimer;

    function cartKey() {
        const current = user();
        if (current) return 'cliente-' + current.id;
        let guest = read(keys.guest, null);
        if (!guest) {
            guest = 'visitante-' + crypto.randomUUID();
            write(keys.guest, guest);
        }
        return guest;
    }

    async function cartRequest(owner, update) {
        let response;
        try {
            response = await fetch('/api/carrinhos/' + encodeURIComponent(owner), update ? {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(update)
            } : { cache: 'no-store' });
        } catch (_) {
            throw new Error('Não foi possível acessar o carrinho. Tente novamente.');
        }
        if (response.status === 409) throw new Error('O carrinho mudou ou expirou. Confira os itens e tente novamente.');
        if (!response.ok) throw new Error('Não foi possível sincronizar o carrinho.');
        return response.json();
    }

    function acceptCart(owner, snapshot) {
        if (cartKey() !== owner) return;
        cartOwner = owner;
        cartSnapshot = snapshot;
        clearTimeout(expiryTimer);
        if (snapshot.expiraEm) {
            expiryTimer = setTimeout(() => {
                if (cartSnapshot !== snapshot) return;
                cartSnapshot = null;
                refreshHeader();
                reloadCartPage();
            }, Math.max(0, Date.parse(snapshot.expiraEm) - Date.now() + 25));
        }
    }

    function rowsOf(snapshot) {
        return snapshot.itens.map(item => ({
            id: String(item.produtoId),
            quantidade: item.quantidade,
            selected: item.selecionado
        }));
    }

    async function loadCart() {
        const owner = cartKey();
        let snapshot = await cartRequest(owner);
        const legacy = owner.startsWith('visitante-') ? read(keys.cart, null) : null;
        if (Array.isArray(legacy)) {
            if (!snapshot.id) {
                const items = legacy.filter(row => window.AmazOFF.store.getById(row.id))
                    .map(row => toLine(row));
                if (items.length) snapshot = await cartRequest(owner, { id: null, versao: 0, itens: items });
            }
            localStorage.removeItem(keys.cart);
        }
        acceptCart(owner, snapshot);
        return rowsOf(snapshot);
    }

    async function adoptGuestCart(userId) {
        const guest = read(keys.guest, null);
        if (!guest) return;
        const visitorCart = await cartRequest(guest).catch(() => null);
        if (!visitorCart) return;
        if (!visitorCart.itens.length) return;
        const owner = 'cliente-' + userId;
        const accountCart = await cartRequest(owner);
        const lines = new Map(visitorCart.itens.map(line => [line.produtoId, line]));
        accountCart.itens.forEach(line => lines.set(line.produtoId, line));
        await cartRequest(owner, { id: accountCart.id, versao: accountCart.versao, itens: [...lines.values()] });
        // The guest key loses its browser reference and expires independently in Riak.
        localStorage.removeItem(keys.guest);
    }

    function toLine(row, prior) {
        if (prior) return { ...prior, quantidade: row.quantidade, selecionado: row.selected !== false };
        const product = window.AmazOFF.store.getById(row.id);
        return {
            produtoId: String(row.id),
            quantidade: row.quantidade,
            selecionado: row.selected !== false,
            precoUnitario: product.preco,
            nomeProdutoCapturado: product.nome
        };
    }

    async function saveCart(rows) {
        const owner = cartKey();
        if (cartOwner !== owner || !cartSnapshot) throw new Error('Atualize o carrinho e tente novamente.');
        const { id, versao, itens } = cartSnapshot;
        const snapshot = await cartRequest(owner, {
            id, versao,
            itens: rows.map(row => toLine(row, itens.find(item => item.produtoId === String(row.id))))
        });
        acceptCart(owner, snapshot);
    }

    async function reloadCartPage() {
        const root = document.getElementById('account-page');
        const showCart = root && document.body.dataset.page === 'cart';
        if (showCart) root.textContent = 'Carregando carrinho…';
        try {
            const rows = await loadCart();
            refreshHeader();
            if (showCart) renderCart(root, rows);
        } catch (error) {
            if (showCart) {
                root.textContent = error.message + ' ';
                const retry = createAccountElement('button', 'btn btn--secondary', 'Tentar novamente');
                retry.onclick = reloadCartPage;
                root.append(retry);
            }
        }
    }

    const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
    const allProducts = () => window.AmazOFF.store.getAll();
    const initials = name => (name || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
    const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
    const MAX_STORED_PHOTO_BYTES = 320 * 1024;
    const acceptedPhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];
    function setFeedback(element, message, type) {
        if (!element) return;
        element.textContent = message || '';
        element.classList.toggle('is-success', type === 'success' && !!message);
        element.classList.toggle('is-error', type === 'error' && !!message);
    }
    function fileToDataUrl(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
            reader.readAsDataURL(blob);
        });
    }
    async function compressPhoto(file) {
        if (!acceptedPhotoTypes.includes(file.type)) throw new Error('Escolha uma imagem JPEG, PNG ou WebP.');
        if (file.size > MAX_PHOTO_BYTES) throw new Error('A imagem deve ter no máximo 8 MB.');
        if (typeof createImageBitmap !== 'function') throw new Error('Este navegador não permite redimensionar a imagem.');
        const bitmap = await createImageBitmap(file);
        let canvas = document.createElement('canvas');
        const maxSide = 640;
        const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        let blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.78));
        if (!blob || !blob.type.includes('webp')) blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.72));
        if (!blob || blob.size > MAX_STORED_PHOTO_BYTES) {
            const smaller = document.createElement('canvas');
            smaller.width = Math.round(canvas.width * 0.72); smaller.height = Math.round(canvas.height * 0.72);
            smaller.getContext('2d').drawImage(canvas, 0, 0, smaller.width, smaller.height);
            blob = await new Promise(resolve => smaller.toBlob(resolve, 'image/jpeg', 0.62));
        }
        if (!blob || blob.size > MAX_STORED_PHOTO_BYTES) throw new Error('Não foi possível reduzir a foto o suficiente. Escolha outra imagem.');
        return fileToDataUrl(blob);
    }
    function createPhotoPicker(initialPhoto, fallbackText) {
        const wrapper = document.createElement('div'); wrapper.className = 'photo-picker';
        const preview = document.createElement('div'); preview.className = 'photo-picker__preview';
        const avatar = document.createElement('span'); avatar.className = 'avatar avatar--large'; avatar.textContent = fallbackText || '♙';
        const image = document.createElement('img'); image.className = 'photo-picker__image'; image.alt = 'Prévia da foto de perfil'; image.hidden = true;
        preview.append(avatar, image);
        const controls = document.createElement('div'); controls.className = 'photo-picker__controls';
        const input = document.createElement('input'); input.type = 'file'; input.accept = acceptedPhotoTypes.join(','); input.className = 'photo-picker__input'; input.setAttribute('aria-label', 'Selecionar foto de perfil');
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'btn btn--secondary'; remove.textContent = 'Remover foto';
        const feedback = document.createElement('p'); feedback.className = 'photo-picker__feedback'; feedback.setAttribute('role', 'status');
        const hidden = document.createElement('input'); hidden.type = 'hidden'; hidden.name = 'foto'; hidden.value = initialPhoto || '';
        let previewUrl = '';
        function showPhoto(src) { image.src = src; image.hidden = false; avatar.hidden = true; remove.hidden = !src; }
        function clearPhoto() { if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = ''; input.value = ''; hidden.value = ''; image.removeAttribute('src'); image.hidden = true; avatar.hidden = false; remove.hidden = true; setFeedback(feedback, '', ''); }
        if (initialPhoto) showPhoto(initialPhoto); else remove.hidden = true;
        input.addEventListener('change', async () => {
            const file = input.files && input.files[0]; if (!file) return;
            const previousPhoto = hidden.value;
            setFeedback(feedback, '', '');
            const restorePhoto = message => {
                if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = ''; input.value = ''; hidden.value = previousPhoto;
                if (previousPhoto) showPhoto(previousPhoto); else { image.removeAttribute('src'); image.hidden = true; avatar.hidden = false; remove.hidden = true; }
                setFeedback(feedback, message, 'error');
            };
            if (!acceptedPhotoTypes.includes(file.type)) { restorePhoto('Formato não aceito. Use JPEG, PNG ou WebP.'); return; }
            if (file.size > MAX_PHOTO_BYTES) { restorePhoto('Arquivo muito grande. O limite é 8 MB.'); return; }
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            previewUrl = URL.createObjectURL(file); showPhoto(previewUrl);
            try { hidden.value = await compressPhoto(file); setFeedback(feedback, 'Prévia pronta. A imagem foi otimizada para armazenamento local.', 'success'); }
            catch (error) { restorePhoto(error.message); }
        });
        remove.addEventListener('click', clearPhoto);
        controls.append(input, remove, feedback, hidden); wrapper.append(preview, controls);
        return wrapper;
    }
    function ensureUserStores() {
        let users = read(keys.users, []);
        if (!Array.isArray(users)) return;
        const currentBefore = user();
        if (currentBefore && !users.some(person => String(person.id) === String(currentBefore.id))) {
            users = users.concat([{ id: currentBefore.id, nome: currentBefore.nome, email: currentBefore.email, foto: currentBefore.foto || '' }]);
            write(keys.users, users);
        }
        users.forEach(person => window.AmazOFF.store.ensureUserStore(person.id));
        const current = user();
        if (current) {
            const stored = read(keys.users, []).find(person => String(person.id) === String(current.id));
            if (stored) write(keys.user, { id: stored.id });
        }
    }
    function refreshHeader() {
        const slot = document.getElementById('account-slot');
        if (slot) {
            const current = user(); slot.replaceChildren();
            const button = document.createElement('button'); button.className = 'account-trigger'; button.type = 'button';
            if (current && current.foto) { const img = document.createElement('img'); img.src = current.foto; img.alt = ''; button.append(img); }
            else { const avatar = document.createElement('span'); avatar.className = 'avatar'; avatar.textContent = current ? initials(current.nome) : '♙'; button.append(avatar); }
            button.append(document.createTextNode(current ? current.nome.split(' ')[0] : 'Entrar'));
            const menu = document.createElement('div'); menu.className = 'account-menu'; menu.hidden = true;
            (current ? [['Meu perfil', 'perfil.html'], ['Configurações', 'configuracoes.html'], ['Sair', '#logout']] : [['Entrar', '#login'], ['Criar conta', '#register']]).forEach(([label, href]) => {
                const a = document.createElement('a'); a.textContent = label; a.href = href; a.addEventListener('click', async e => { if (href[0] === '#') { e.preventDefault(); menu.hidden = true; if (href === '#logout') {
                    try { await window.AmazOFF.api.clientes.sair(); }
                    catch (error) { window.alert(error.message); return; }
                    localStorage.removeItem(keys.user); refreshHeader(); location.href = 'index.html'; } else openAuth(href.slice(1)); } }); menu.append(a);
            });
            button.addEventListener('click', () => { menu.hidden = !menu.hidden; }); slot.append(button, menu);
        }
        const count = document.getElementById('cart-count'); if (count) count.textContent = cartSnapshot && cartOwner === cartKey() ? cartSnapshot.itens.reduce((sum, row) => sum + row.quantidade, 0) : '—';
    }
    function openAuth(mode) {
        let dialog = document.getElementById('auth-dialog');
        if (!dialog) {
            dialog = document.createElement('dialog'); dialog.id = 'auth-dialog'; dialog.className = 'auth-dialog';
            dialog.innerHTML = '<form id="auth-form" class="account-form"><button type="button" class="dialog-x" data-auth-close aria-label="Fechar">×</button><h2 id="auth-title"></h2><label>Nome completo<input name="nome" autocomplete="name"></label><label>E-mail<input name="email" type="email" required autocomplete="email"></label><label>Senha<input name="senha" type="password" required minlength="6" autocomplete="current-password"></label><label class="confirm-field">Confirmar senha<input name="confirmacao" type="password" minlength="6"></label><div class="photo-field"><span class="photo-picker__label">Foto de perfil (opcional)</span><div id="auth-photo-picker"></div></div><p class="form-feedback" role="alert"></p><button class="btn btn--buy" type="submit">Continuar</button><button class="text-button" type="button" data-auth-switch></button></form>';
            document.body.append(dialog);
            dialog.querySelector('#auth-photo-picker').append(createPhotoPicker('', '♙'));
            dialog.addEventListener('click', e => { if (e.target === dialog || e.target.closest('[data-auth-close]')) dialog.close(); });
            dialog.querySelector('[data-auth-switch]').addEventListener('click', () => openAuth(dialog.dataset.mode === 'login' ? 'register' : 'login'));
            dialog.querySelector('form').addEventListener('submit', async e => {
                e.preventDefault(); const f = new FormData(e.currentTarget); const feedback = dialog.querySelector('.form-feedback');
                const email = String(f.get('email')).trim().toLowerCase();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFeedback(feedback, 'Informe um e-mail válido.', 'error'); return; }
                const password = String(f.get('senha') || '');
                if (!password || password.length < 6) { setFeedback(feedback, 'A senha deve ter pelo menos 6 caracteres.', 'error'); return; }
                if (dialog.dataset.mode === 'register') {
                    if (!String(f.get('nome')).trim()) { setFeedback(feedback, 'Informe seu nome completo.', 'error'); return; }
                    if (password !== f.get('confirmacao')) { setFeedback(feedback, 'As senhas não conferem.', 'error'); return; }
                    let newUser;
                    try { newUser = await window.AmazOFF.api.clientes.cadastrar({ nome: String(f.get('nome')).trim(), email, senha: password, foto: String(f.get('foto') || '') }); }
                    catch (error) { setFeedback(feedback, error.message || 'Não foi possível criar sua conta.', 'error'); return; }
                    setFeedback(feedback, 'Conta e loja criadas. Faça login para continuar.', 'success'); dialog.dataset.mode = 'login'; setAuthMode(dialog, 'login', true); return;
                }
                let found;
                try { found = await window.AmazOFF.api.clientes.autenticar({ email, senha: password }); }
                catch (error) { setFeedback(feedback, error.message || 'E-mail ou senha inválidos.', 'error'); return; }
                try {
                    await adoptGuestCart(found.id);
                } catch (error) {
                    setFeedback(feedback, 'Entre novamente para tentar sincronizar o carrinho: ' + error.message, 'error');
                    return;
                }
                write(keys.user, found); ensureUserStores(); dialog.close(); refreshHeader(); renderPage();
                if (document.body.dataset.page !== 'cart') reloadCartPage();
                if (document.body.dataset.page === 'management') window.location.reload();
            });
        }
        setAuthMode(dialog, mode); if (!dialog.open) dialog.showModal();
    }
    function setAuthMode(dialog, mode, preserveFeedback) {
        dialog.dataset.mode = mode; dialog.querySelector('#auth-title').textContent = mode === 'login' ? 'Acesse sua conta' : 'Crie sua conta';
        dialog.querySelector('[name=nome]').required = mode === 'register'; dialog.querySelector('[name=confirmacao]').required = mode === 'register';
        dialog.querySelector('[name=nome]').parentElement.hidden = mode !== 'register'; dialog.querySelector('.confirm-field').hidden = mode !== 'register'; dialog.querySelector('.photo-field').hidden = mode !== 'register';
        dialog.querySelector('[name=senha]').autocomplete = mode === 'login' ? 'current-password' : 'new-password'; dialog.querySelector('[data-auth-switch]').textContent = mode === 'login' ? 'Criar uma conta' : 'Já tenho conta';
        if (!preserveFeedback) setFeedback(dialog.querySelector('.form-feedback'), '', '');
    }
    async function addCart(id, quantity) {
        const product = window.AmazOFF.store.getById(id);
        const amount = Number(quantity);
        if (!product || product.estoque < 1) return 'Este produto está sem estoque.';
        if (!Number.isInteger(amount) || amount < 1) return 'Informe uma quantidade válida.';

        const cart = await loadCart();
        const row = cart.find(item => item.id === product.id);
        const currentQuantity = row ? Number(row.quantidade) || 0 : 0;
        if (currentQuantity + amount > product.estoque) {
            return 'Há apenas ' + Math.max(0, product.estoque - currentQuantity) + ' unidade(s) disponível(is) para adicionar.';
        }

        if (row) {
            row.quantidade = currentQuantity + amount;
            row.selected = true;
        } else {
            cart.push({ id: product.id, quantidade: amount, selected: true });
        }
        await saveCart(cart);
        const metric = await window.AmazOFF.api.metricas.registrar({ produtoId: String(product.id), tipo: 'ADICAO', quantidadeUnidades: amount });
        if (!metric.persistido) window.AmazOFF.metricasPendentes = true;
        refreshHeader();
        return '';
    }
    function getAddCartDialog() {
        let dialog = document.getElementById('add-cart-dialog');
        if (dialog) return dialog;

        dialog = document.createElement('dialog');
        dialog.id = 'add-cart-dialog';
        dialog.className = 'add-cart-dialog';
        dialog.setAttribute('aria-labelledby', 'add-cart-title');
        dialog.innerHTML = '<div class="add-cart-dialog__content">' +
            '<button type="button" class="dialog-x" data-add-cart-close aria-label="Fechar">×</button>' +
            '<h2 id="add-cart-title">Adicionar ao carrinho</h2>' +
            '<div class="add-cart-product"><div class="add-cart-product__media" data-add-cart-media></div>' +
            '<div class="add-cart-product__info"><h3 data-add-cart-name></h3><p data-add-cart-brand></p>' +
            '<p>Preço unitário <b data-add-cart-price></b></p><p data-add-cart-in-cart></p></div></div>' +
            '<label class="add-cart-quantity-label" for="add-cart-quantity">Quantidade</label>' +
            '<div class="cart-quantity-control add-cart-quantity-control">' +
            '<button type="button" data-add-quantity="-1" aria-label="Diminuir quantidade">−</button>' +
            '<input id="add-cart-quantity" type="number" min="1" step="1" value="1" data-add-cart-quantity>' +
            '<button type="button" data-add-quantity="1" aria-label="Aumentar quantidade">+</button></div>' +
            '<p class="add-cart-total">Total <b data-add-cart-total></b></p>' +
            '<p class="form-feedback" data-add-cart-feedback role="alert" aria-live="polite"></p>' +
            '<button type="button" class="btn btn--buy" data-confirm-add-cart>Adicionar ao carrinho</button></div>';
        document.body.append(dialog);

        dialog.addEventListener('click', async event => {
            if (event.target === dialog) {
                dialog.close();
                return;
            }
            if (event.target.closest('[data-add-cart-close]')) {
                dialog.close();
                return;
            }
            const stepButton = event.target.closest('[data-add-quantity]');
            if (stepButton) {
                const input = dialog.querySelector('[data-add-cart-quantity]');
                const current = Number(input.value) || 0;
                input.value = String(Math.max(1, current + Number(stepButton.dataset.addQuantity)));
                updateAddCartDialog(true);
                return;
            }
            if (event.target.closest('[data-confirm-add-cart]')) {
                const productId = String(dialog.dataset.productId);
                const input = dialog.querySelector('[data-add-cart-quantity]');
                if (cartBusy) return;
                cartBusy = true;
                let error;
                try {
                    error = await addCart(productId, input.value);
                } catch (failure) {
                    error = failure.message;
                } finally {
                    cartBusy = false;
                }
                if (error) {
                    updateAddCartDialog(true);
                    dialog.querySelector('[data-add-cart-feedback]').textContent = error;
                    return;
                }
                dialog.close();
                const toast = document.getElementById('cart-feedback-toast') || document.body.appendChild(document.createElement('div'));
                toast.id = 'cart-feedback-toast';
                toast.className = 'cart-feedback-toast';
                toast.setAttribute('role', 'status');
                toast.textContent = window.AmazOFF.metricasPendentes
                    ? 'Carrinho salvo; sincronização de métricas pendente.'
                    : 'Adicionado ao carrinho';
                toast.hidden = false;
                clearTimeout(toast._timer);
                toast._timer = setTimeout(() => { toast.hidden = true; }, 1300);
            }
        });
        dialog.addEventListener('input', event => {
            if (event.target.matches('[data-add-cart-quantity]')) updateAddCartDialog(true);
        });
        dialog.addEventListener('change', event => {
            if (event.target.matches('[data-add-cart-quantity]')) updateAddCartDialog(true);
        });
        return dialog;
    }
    function updateAddCartDialog(showValidation) {
        const dialog = document.getElementById('add-cart-dialog');
        if (!dialog) return;
        const product = window.AmazOFF.store.getById(dialog.dataset.productId);
        if (!product) return;

        const row = cartSnapshot && cartOwner === cartKey() && rowsOf(cartSnapshot).find(item => item.id === product.id);
        const currentQuantity = row ? Number(row.quantidade) || 0 : 0;
        const available = Math.max(0, product.estoque - currentQuantity);
        const input = dialog.querySelector('[data-add-cart-quantity]');
        const quantity = Number(input.value);
        const valid = Number.isInteger(quantity) && quantity >= 1 && quantity <= available;
        const minus = dialog.querySelector('[data-add-quantity="-1"]');
        const plus = dialog.querySelector('[data-add-quantity="1"]');
        const submit = dialog.querySelector('[data-confirm-add-cart]');

        input.max = String(available);
        minus.disabled = !Number.isInteger(quantity) || quantity <= 1;
        plus.disabled = !valid || quantity >= available;
        submit.disabled = !valid;
        dialog.querySelector('[data-add-cart-total]').textContent = valid ? money(product.preco * quantity) : '—';

        const feedback = dialog.querySelector('[data-add-cart-feedback]');
        if (available === 0) {
            feedback.textContent = 'A quantidade disponível já está no carrinho.';
        } else if (showValidation && !valid) {
            feedback.textContent = 'Escolha uma quantidade entre 1 e ' + available + '.';
        } else {
            feedback.textContent = '';
        }
    }
    function openAddCartDialog(id) {
        const product = window.AmazOFF.store.getById(id);
        if (!product || product.estoque < 1) return;

        const dialog = getAddCartDialog();
        const row = cartSnapshot && cartOwner === cartKey() && rowsOf(cartSnapshot).find(item => item.id === product.id);
        const currentQuantity = row ? Number(row.quantidade) || 0 : 0;
        const imageArea = dialog.querySelector('[data-add-cart-media]');
        imageArea.replaceChildren();
        if (product.imagem) {
            const image = document.createElement('img');
            image.src = product.imagem;
            image.alt = product.nome;
            image.onerror = () => image.replaceWith(createAccountElement('div', 'add-cart-product__placeholder', product.categoria || 'Produto'));
            imageArea.append(image);
        } else {
            imageArea.append(createAccountElement('div', 'add-cart-product__placeholder', product.categoria || 'Produto'));
        }
        dialog.dataset.productId = String(product.id);
        dialog.querySelector('[data-add-cart-name]').textContent = product.nome;
        dialog.querySelector('[data-add-cart-brand]').textContent = [product.marca, product.modelo].filter(Boolean).join(' · ');
        dialog.querySelector('[data-add-cart-price]').textContent = money(product.preco);
        dialog.querySelector('[data-add-cart-in-cart]').textContent = currentQuantity
            ? 'No carrinho: ' + currentQuantity + ' un. · disponíveis para adicionar: ' + Math.max(0, product.estoque - currentQuantity)
            : 'Disponíveis para adicionar: ' + product.estoque + ' un.';
        const input = dialog.querySelector('[data-add-cart-quantity]');
        input.value = '1';
        updateAddCartDialog(false);
        if (!dialog.open) dialog.showModal();
        input.focus();
    }
    function renderPage() {
        const root = document.getElementById('account-page'); if (!root) return;
        const page = document.body.dataset.page; const current = user(); root.replaceChildren();
        if (page === 'profile') {
            if (!current) { root.innerHTML = '<section class="surface-card empty-state"><h1>Entre para ver sua conta</h1><button class="btn btn--buy" data-login>Entrar</button></section>'; root.querySelector('[data-login]').onclick = () => openAuth('login'); return; }
            const orders = read(keys.orders, []).filter(o => o.userId === current.id); const reviews = allProducts().flatMap(p => p.reviews.filter(r => r.autorId === current.id).map(r => ({ product: p.nome, ...r })));
            root.innerHTML = '<section class="profile-hero surface-card"><div class="avatar avatar--large">' + initials(current.nome) + '</div><div><p class="eyebrow">PERFIL PESSOAL</p><h1>' + escapeHtml(current.nome) + '</h1><p>' + escapeHtml(current.email) + '</p><p>Membro desde ' + new Date(current.criadoEm).toLocaleDateString('pt-BR') + '</p></div><div class="profile-hero__actions"><a class="btn btn--secondary" href="loja.html?id=' + encodeURIComponent(current.storeId || '') + '">Minha loja</a><a class="btn btn--buy" href="gerenciamento.html">Gerenciar produtos</a></div></section><section class="stats-grid"><article class="surface-card stat"><b>' + orders.length + '</b><span>Compras realizadas</span></article><article class="surface-card stat"><b>' + orders.length + '</b><span>Pedidos finalizados</span></article><article class="surface-card stat"><b>' + reviews.length + '</b><span>Avaliações publicadas</span></article></section><section class="surface-card account-section"><h2>Histórico de compras</h2><div id="orders-list"></div></section><section class="surface-card account-section"><h2>Suas avaliações</h2><div>' + (reviews.length ? reviews.map(r => '<p><b>' + escapeHtml(r.product) + '</b> · ' + r.nota + '/5 — ' + escapeHtml(r.comentario) + '</p>').join('') : '<p>Suas avaliações aparecerão aqui.</p>') + '</div></section>';
            if (current.foto) { const photo = document.createElement('img'); photo.src = current.foto; photo.alt = 'Foto de ' + current.nome; photo.className = 'avatar avatar--large profile-photo'; photo.onerror = () => photo.replaceWith(Object.assign(document.createElement('span'), { className: 'avatar avatar--large', textContent: initials(current.nome) })); root.querySelector('.profile-hero .avatar').replaceWith(photo); }
            const list = root.querySelector('#orders-list'); if (!orders.length) list.innerHTML = '<p>Suas compras aparecerão aqui.</p>'; else orders.slice().reverse().forEach(o => { const item = document.createElement('article'); item.className = 'order-row'; item.innerHTML = '<b>Pedido #' + o.id + '</b><span>' + new Date(o.criadoEm).toLocaleString('pt-BR') + '</span><span>' + money(o.total) + '</span><span>' + o.items.map(x => escapeHtml(x.nome) + ' × ' + x.quantidade).join(', ') + '</span>'; list.append(item); });
        } else if (page === 'settings') renderSettings(root, current);
        else if (page === 'cart') reloadCartPage();
        else if (page === 'store') renderStore(root);
    }
    function renderSettings(root, current) {
        if (!current) { root.innerHTML = '<section class="surface-card empty-state"><h1>Entre para editar sua conta</h1><button class="btn btn--buy" data-login>Entrar</button></section>'; root.querySelector('[data-login]').onclick = () => openAuth('login'); return; }
        const shop = window.AmazOFF.store.getStoreById(current.storeId);
        root.innerHTML = '<section class="surface-card account-section"><p class="eyebrow">PREFERÊNCIAS</p><h1>Configurações da conta</h1><form id="settings-form" class="account-form"><label>Nome completo<input name="nome" required value="' + escapeAttr(current.nome) + '"></label><label>E-mail<input name="email" type="email" required value="' + escapeAttr(current.email) + '"></label><div><span class="photo-picker__label">Foto de perfil</span><div id="settings-photo-picker"></div></div><hr><h2>Minha loja</h2><label>Nome da loja<input name="storeName" required value="' + escapeAttr(shop ? shop.nome : '') + '"></label><label>Descrição da loja<textarea name="storeDescription" rows="3">' + escapeHtml(shop ? shop.descricao : '') + '</textarea></label><p><a href="loja.html?id=' + encodeURIComponent(shop ? shop.id : '') + '">Visualizar loja pública</a></p><hr><label>Senha atual<input name="senhaAtual" type="password"></label><label>Nova senha<input name="senhaNova" type="password" minlength="6"></label><p class="form-feedback" role="status"></p><button class="btn btn--buy">Salvar alterações</button></form></section>';
        root.querySelector('#settings-photo-picker').append(createPhotoPicker(current.foto || '', initials(current.nome)));
        root.querySelector('form').addEventListener('submit', async e => {
            e.preventDefault(); const f = new FormData(e.currentTarget); const email = String(f.get('email')).trim().toLowerCase(); const feedback = root.querySelector('.form-feedback');
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFeedback(feedback, 'Informe um e-mail válido.', 'error'); return; }
            const nextPassword = String(f.get('senhaNova') || '');
            if (nextPassword && (!f.get('senhaAtual') || nextPassword.length < 6)) { setFeedback(feedback, 'Informe a senha atual e uma nova senha com pelo menos 6 caracteres.', 'error'); return; }
            if (nextPassword) {
                try { await window.AmazOFF.api.clientes.autenticar({ email: current.email, senha: String(f.get('senhaAtual')) }); }
                catch (_) { setFeedback(feedback, 'A senha atual não confere.', 'error'); return; }
            }
            let updated;
            try {
                updated = await window.AmazOFF.api.clientes.atualizar(current.id, {
                    nome: String(f.get('nome')).trim(), email, senha: nextPassword || null,
                    foto: String(f.get('foto') || ''), enderecos: current.enderecos || []
                });
                window.AmazOFF.store.updateOwnStore({ nome: String(f.get('storeName')).trim(), descricao: String(f.get('storeDescription') || '').trim() });
            } catch (error) { setFeedback(feedback, error.message || 'Não foi possível salvar as alterações.', 'error'); return; }
            updated.storeId = current.storeId; write(keys.user, updated);
            const users = read(keys.users, []); const local = users.find(person => String(person.id) === String(current.id));
            if (local) { local.nome = updated.nome; local.email = updated.email; local.foto = updated.foto; write(keys.users, users); }
            setFeedback(feedback, 'Alterações salvas.', 'success'); refreshHeader();
        });
    }
    function renderStore(root) {
        const storeId = new URLSearchParams(window.location.search).get('id');
        const shop = window.AmazOFF.store.getStoreById(storeId);
        if (!shop) { root.innerHTML = '<section class="surface-card empty-state"><h1>Loja não encontrada</h1><a href="index.html">Voltar ao catálogo</a></section>'; return; }
        const products = window.AmazOFF.store.getProductsByStore(shop.id);
        const users = read(keys.users, []); const owner = users.find(person => String(person.id) === String(shop.ownerId));
        const image = shop.imagem || (owner && owner.foto) || '';
        const allReviews = products.flatMap(product => product.reviews || []);
        const average = allReviews.length ? (allReviews.reduce((sum, review) => sum + Number(review.nota || 0), 0) / allReviews.length).toFixed(1).replace('.', ',') : 'Sem avaliações';
        const reviewCards = allReviews.slice().reverse().slice(0, 5).map(review => {
            const product = products.find(item => item.id === review.produtoId);
            return '<article class="store-review"><p><b>' + escapeHtml(product ? product.nome : 'Produto da loja') + '</b> · ' + Number(review.nota) + '/5</p><p>' + escapeHtml(review.comentario) + '</p></article>';
        }).join('');
        root.innerHTML = '<section class="store-profile surface-card"><div class="store-profile__avatar">' + (image ? '<img src="' + escapeAttr(image) + '" alt="">' : '<span>' + escapeHtml(initials(shop.nome)) + '</span>') + '</div><div><p class="eyebrow">LOJA AMAZOFF</p><h1>' + escapeHtml(shop.nome) + '</h1><p>' + escapeHtml(shop.descricao || 'Conheça os produtos publicados por esta loja.') + '</p><p>' + products.length + ' produtos · ' + average + (allReviews.length ? ' (' + allReviews.length + ' avaliações)' : '') + '</p></div></section><section class="store-products"><h2>Produtos da loja</h2><div class="catalog-grid" id="store-products-grid"></div></section><section class="surface-card store-reviews"><h2>Avaliações dos produtos desta loja</h2>' + (reviewCards || '<p>A loja ainda não recebeu avaliações.</p>') + '</section>';
        const grid = root.querySelector('#store-products-grid');
        if (!products.length) { grid.append(createAccountElement('p', 'surface-card store-empty', 'Esta loja ainda não publicou produtos.')); return; }
        products.forEach(product => {
            const card = document.createElement('article'); card.className = 'surface-card store-product-card';
            if (product.imagem) { const img = document.createElement('img'); img.src = product.imagem; img.alt = product.nome; img.loading = 'lazy'; img.onerror = () => img.replaceWith(createAccountElement('div', 'store-product-card__placeholder', product.categoria)); card.append(img); }
            else { const placeholder = createAccountElement('div', 'store-product-card__placeholder', product.categoria); card.append(placeholder); }
            card.append(createAccountElement('p', 'product-card__category', product.categoria));
            card.append(createAccountElement('h3', '', product.nome));
            card.append(createAccountElement('p', 'product-card__price', money(product.preco)));
            card.append(createAccountElement('p', 'product-card__availability ' + (product.estoque ? 'is-available' : 'is-out'), product.estoque ? 'Em estoque (' + product.estoque + ' un.)' : 'Indisponível'));
            const link = document.createElement('a'); link.className = 'btn btn--secondary'; link.href = 'index.html?produto=' + encodeURIComponent(product.id); link.textContent = 'Ver produto'; card.append(link); grid.append(card);
        });
    }
    function createAccountElement(tag, className, text) {
        const element = document.createElement(tag); if (className) element.className = className; element.textContent = text; return element;
    }
    function renderCart(root, cart) {
        const saveAndRender = async rows => {
            if (cartBusy) return;
            cartBusy = true;
            try {
                const before = new Map(cart.map(row => [String(row.id), row]));
                const after = new Set(rows.map(row => String(row.id)));
                await saveCart(rows);
                let metricaPendente = false;
                for (const [removedId, removedRow] of before) {
                    if (!after.has(removedId)) {
                        const result = await window.AmazOFF.api.metricas.registrar({ produtoId: removedId, tipo: 'REMOCAO', quantidadeUnidades: removedRow.quantidade });
                        metricaPendente = metricaPendente || !result.persistido;
                    }
                }
                refreshHeader();
                renderCart(root, rowsOf(cartSnapshot));
                if (metricaPendente) root.querySelector('#cart-feedback').textContent = 'Carrinho salvo; uma métrica aguarda sincronização.';
            } catch (error) {
                await reloadCartPage();
                const feedback = root.querySelector('#cart-feedback');
                if (feedback) feedback.textContent = error.message;
            } finally {
                cartBusy = false;
            }
        };
        root.innerHTML = '<section class="cart-layout"><div class="surface-card account-section"><p class="eyebrow">SUA SELEÇÃO</p><h1>Carrinho de compras</h1>' +
            '<div class="cart-select-all"><label><input id="cart-select-all" type="checkbox"> Selecionar todos</label></div>' +
            '<div id="cart-items"></div></div><aside class="surface-card cart-summary"><h2>Resumo do pedido</h2>' +
            '<p>Produtos selecionados <b id="cart-selected-count"></b></p><p>Total da compra <b id="cart-total"></b></p>' +
            '<p class="form-feedback" role="alert" id="cart-feedback"></p><button class="btn btn--buy" id="checkout">Finalizar compra</button>' +
            '<a href="index.html">Continuar comprando</a></aside></section>';
        const items = root.querySelector('#cart-items');
        const visibleRows = cart.filter(row => window.AmazOFF.store.getById(row.id));
        if (!visibleRows.length) {
            items.innerHTML = '<div class="empty-state"><h2>Seu carrinho está vazio</h2><p>Encontre algo especial para levar para casa.</p><a class="btn btn--buy" href="index.html">Explorar catálogo</a></div>';
            root.querySelector('.cart-select-all').hidden = true;
        }
        visibleRows.forEach(row => {
            const product = window.AmazOFF.store.getById(row.id);
            const atStockLimit = row.quantidade >= product.estoque;
            const item = document.createElement('article');
            item.className = 'cart-row';
            item.innerHTML = (product.imagem
                ? '<img src="' + escapeAttr(product.imagem) + '" alt="">'
                : '<div class="cart-row__image-fallback">Imagem indisponível</div>') +
                '<div class="cart-row__content"><label class="cart-row__selection"><input type="checkbox" data-cart-select="' + product.id + '"' +
                (row.selected !== false ? ' checked' : '') + '> Selecionar para compra</label><b>' + escapeHtml(product.nome) +
                '</b><p class="cart-row__unit-price">' + money(product.preco) + ' cada</p><p class="cart-row__subtotal">Subtotal: ' +
                money(product.preco * row.quantidade) + '</p></div><div class="cart-row__controls">' +
                '<div class="cart-quantity-control"><button type="button" data-quantity-step="-1" data-product-id="' + product.id +
                '" aria-label="Diminuir quantidade de ' + escapeAttr(product.nome) + '"' + (row.quantidade <= 1 ? ' disabled' : '') +
                '>−</button><span data-cart-quantity="' + product.id + '" aria-live="polite">' + row.quantidade +
                '</span><button type="button" data-quantity-step="1" data-product-id="' + product.id +
                '" aria-label="Aumentar quantidade de ' + escapeAttr(product.nome) + '"' + (atStockLimit ? ' disabled' : '') +
                '>+</button></div><p class="cart-row__stock-limit"' + (atStockLimit ? '' : ' hidden') +
                '>Limite de estoque atingido</p><button class="text-button danger-text" data-remove="' + product.id +
                '">Remover</button></div>';
            const image = item.querySelector('img');
            if (image) image.addEventListener('error', () => image.replaceWith(createAccountElement('div', 'cart-row__image-fallback', 'Imagem indisponível')), { once: true });
            items.append(item);
        });

        const updateSummary = () => {
            const selectedRows = visibleRows.filter(row => row.selected !== false);
            const selectedUnits = selectedRows.reduce((sum, row) => sum + Number(row.quantidade), 0);
            const total = selectedRows.reduce((sum, row) => {
                const product = window.AmazOFF.store.getById(row.id);
                return sum + (product ? product.preco * row.quantidade : 0);
            }, 0);
            root.querySelector('#cart-selected-count').textContent = selectedRows.length +
                (selectedRows.length === 1 ? ' produto' : ' produtos') + ' · ' + selectedUnits +
                (selectedUnits === 1 ? ' unidade' : ' unidades');
            root.querySelector('#cart-total').textContent = money(total);
            const selectAll = root.querySelector('#cart-select-all');
            selectAll.checked = visibleRows.length > 0 && selectedRows.length === visibleRows.length;
            selectAll.indeterminate = selectedRows.length > 0 && selectedRows.length < visibleRows.length;
        };
        updateSummary();

        root.querySelector('#cart-select-all').addEventListener('change', event => {
            saveAndRender(cart.map(row => ({ ...row, selected: event.target.checked })));
        });
        items.addEventListener('change', event => {
            const checkbox = event.target.closest('[data-cart-select]');
            if (!checkbox) return;
            saveAndRender(cart.map(row => String(row.id) === String(checkbox.dataset.cartSelect)
                ? { ...row, selected: checkbox.checked } : row));
        });
        items.addEventListener('click', event => {
            const removeButton = event.target.closest('[data-remove]');
            if (removeButton) {
                saveAndRender(cart.filter(row => String(row.id) !== String(removeButton.dataset.remove)));
                return;
            }
            const quantityButton = event.target.closest('[data-quantity-step]');
            if (!quantityButton) return;
            const id = String(quantityButton.dataset.productId);
            const row = cart.find(item => item.id === id);
            const product = window.AmazOFF.store.getById(id);
            if (!row || !product) return;
            const nextQuantity = row.quantidade + Number(quantityButton.dataset.quantityStep);
            if (nextQuantity < 1 || nextQuantity > product.estoque) {
                root.querySelector('#cart-feedback').textContent = 'A quantidade deve ficar entre 1 e ' + product.estoque + '.';
                return;
            }
            saveAndRender(cart.map(item => item.id === id ? { ...item, quantidade: nextQuantity } : item));
        });
        root.querySelector('#checkout').addEventListener('click', async () => {
            if (cartBusy) return;
            const selectedCart = cart.filter(row => row.selected !== false);
            if (!selectedCart.length) {
                root.querySelector('#cart-feedback').textContent = 'Selecione pelo menos um produto para finalizar a compra.';
                return;
            }
            if (!user()) {
                openAuth('login');
                return;
            }
            const selectedTotal = selectedCart.reduce((sum, row) => {
                const product = window.AmazOFF.store.getById(row.id);
                return sum + (product ? product.preco * row.quantidade : 0);
            }, 0);
            if (!confirm('Confirmar compra simulada de ' + selectedCart.length + ' produto(s) no valor de ' + money(selectedTotal) + '?')) return;

            cartBusy = true;
            try {
                await window.AmazOFF.store.reload();
                selectedCart.forEach(row => {
                    const product = window.AmazOFF.store.getById(row.id);
                    if (!product || !Number.isInteger(Number(row.quantidade)) || Number(row.quantidade) < 1 || Number(row.quantidade) > product.estoque) {
                        throw new Error('Estoque insuficiente para ' + (product ? product.nome : 'um produto') + '. Revise o carrinho.');
                    }
                });
                const purchasedIds = new Set(selectedCart.map(item => item.id));
                const remaining = cart.filter(row => !purchasedIds.has(row.id));
                await saveCart(remaining);
                let purchased;
                try {
                    purchased = await window.AmazOFF.store.purchase(selectedCart);
                } catch (error) {
                    await saveCart(cart);
                    throw error;
                }
                const orders = read(keys.orders, []);
                orders.push({
                    id: Date.now(),
                    userId: user().id,
                    items: purchased,
                    total: purchased.reduce((sum, item) => sum + item.preco * item.quantidade, 0),
                    criadoEm: new Date().toISOString()
                });
                write(keys.orders, orders);
                renderCart(root, rowsOf(cartSnapshot));
                refreshHeader();
                alert('Compra realizada! Seu pedido foi registrado no histórico.');
            } catch (error) {
                await reloadCartPage();
                const feedback = root.querySelector('#cart-feedback');
                if (feedback) feedback.textContent = error.message;
            } finally {
                cartBusy = false;
            }
        });
    }
    function escapeHtml(value) { return String(value || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    function escapeAttr(value) { return escapeHtml(value); }
    function init() {
        ensureUserStores();
        window.AmazOFF.api.metricas.enviarPendentes();
        document.addEventListener('click', e => {
            if (e.target.closest('[data-account-login]')) { openAuth('login'); return; }
            if (!e.target.closest('#account-slot')) document.querySelectorAll('.account-menu').forEach(m => m.hidden = true);
            const add = e.target.closest('[data-add-cart]');
            if (add && !add.disabled) {
                openAddCartDialog(add.dataset.addCart);
            }
        });
        refreshHeader(); renderPage();
        if (document.body.dataset.page !== 'cart') reloadCartPage();
        window.addEventListener('pageshow', event => { if (event.persisted) reloadCartPage(); });
        if (document.body.dataset.page === 'management' && !user()) openAuth('login');
    }
    const start = function () { window.AmazOFF.waitForStore(init); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    window.AmazOFF = window.AmazOFF || {}; window.AmazOFF.account = { openAuth, refreshHeader, renderPage, currentUser: user };
}());
