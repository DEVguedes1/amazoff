(function () {
    'use strict';
    const keys = { users: 'amazoff:users:v1', user: 'amazoff:current-user:v1', cart: 'amazoff:cart:v1', orders: 'amazoff:orders:v1' };
    const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (_) { return fallback; } };
    const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
    const user = () => {
        const session = read(keys.user, null); if (!session) return null;
        const users = read(keys.users, []);
        return (Array.isArray(users) && users.find(person => String(person.id) === String(session.id))) || session;
    };
    const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
    const allProducts = () => window.AmazOFF.store.getAll();
    const initials = name => (name || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
    const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
    const MAX_STORED_PHOTO_BYTES = 320 * 1024;
    const acceptedPhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];
    async function digest(value) {
        if (window.crypto && window.crypto.subtle && window.TextEncoder) {
            const bytes = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
            return Array.from(new Uint8Array(bytes)).map(n => n.toString(16).padStart(2, '0')).join('');
        }
        let hash = 2166136261;
        for (let i = 0; i < value.length; i++) { hash ^= value.charCodeAt(i); hash = Math.imul(hash, 16777619); }
        return 'fallback:' + (hash >>> 0).toString(16);
    }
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
        const users = read(keys.users, []);
        if (!Array.isArray(users)) return;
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
                const a = document.createElement('a'); a.textContent = label; a.href = href; a.addEventListener('click', e => { if (href[0] === '#') { e.preventDefault(); menu.hidden = true; if (href === '#logout') { localStorage.removeItem(keys.user); refreshHeader(); location.href = 'index.html'; } else openAuth(href.slice(1)); } }); menu.append(a);
            });
            button.addEventListener('click', () => { menu.hidden = !menu.hidden; }); slot.append(button, menu);
        }
        const count = document.getElementById('cart-count'); if (count) count.textContent = read(keys.cart, []).reduce((sum, row) => sum + row.quantidade, 0);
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
                const users = read(keys.users, []); const email = String(f.get('email')).trim().toLowerCase();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFeedback(feedback, 'Informe um e-mail válido.', 'error'); return; }
                const password = String(f.get('senha') || '');
                if (!password || password.length < 6) { setFeedback(feedback, 'A senha deve ter pelo menos 6 caracteres.', 'error'); return; }
                if (dialog.dataset.mode === 'register') {
                    if (!String(f.get('nome')).trim()) { setFeedback(feedback, 'Informe seu nome completo.', 'error'); return; }
                    if (users.some(x => x.email === email)) { setFeedback(feedback, 'Este e-mail já está cadastrado.', 'error'); return; }
                    if (password !== f.get('confirmacao')) { setFeedback(feedback, 'As senhas não conferem.', 'error'); return; }
                    let userId = Date.now(); while (users.some(person => String(person.id) === String(userId))) userId++;
                    const newUser = { id: userId, nome: String(f.get('nome')).trim(), email, foto: String(f.get('foto') || ''), criadoEm: new Date().toISOString(), senhaHash: await digest(password) };
                    users.push(newUser); write(keys.users, users);
                    let shop;
                    try { shop = window.AmazOFF.store.ensureUserStore(newUser.id); }
                    catch (error) { users.pop(); write(keys.users, users); setFeedback(feedback, error.message, 'error'); return; }
                    newUser.storeId = shop.id;
                    setFeedback(feedback, 'Conta e loja criadas. Faça login para continuar.', 'success'); dialog.dataset.mode = 'login'; setAuthMode(dialog, 'login', true); return;
                }
                const passwordHash = await digest(f.get('senha'));
                const found = users.find(x => x.email === email && x.senhaHash === passwordHash);
                if (!found) { setFeedback(feedback, 'E-mail ou senha inválidos.', 'error'); return; }
                write(keys.user, { id: found.id }); ensureUserStores(); dialog.close(); refreshHeader(); renderPage();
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
    function addCart(id) {
        const product = window.AmazOFF.store.getById(id); if (!product || product.estoque < 1) { alert('Este produto está sem estoque.'); return; }
        const cart = read(keys.cart, []); const row = cart.find(x => x.id === product.id);
        if (row) { if (row.quantidade >= product.estoque) { alert('Quantidade máxima disponível: ' + product.estoque + '.'); return; } row.quantidade++; } else cart.push({ id: product.id, quantidade: 1 });
        write(keys.cart, cart); refreshHeader();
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
        else if (page === 'cart') renderCart(root);
        else if (page === 'store') renderStore(root);
    }
    function renderSettings(root, current) {
        if (!current) { root.innerHTML = '<section class="surface-card empty-state"><h1>Entre para editar sua conta</h1><button class="btn btn--buy" data-login>Entrar</button></section>'; root.querySelector('[data-login]').onclick = () => openAuth('login'); return; }
        const shop = window.AmazOFF.store.getStoreById(current.storeId);
        root.innerHTML = '<section class="surface-card account-section"><p class="eyebrow">PREFERÊNCIAS</p><h1>Configurações da conta</h1><form id="settings-form" class="account-form"><label>Nome completo<input name="nome" required value="' + escapeAttr(current.nome) + '"></label><label>E-mail<input name="email" type="email" required value="' + escapeAttr(current.email) + '"></label><div><span class="photo-picker__label">Foto de perfil</span><div id="settings-photo-picker"></div></div><hr><h2>Minha loja</h2><label>Nome da loja<input name="storeName" required value="' + escapeAttr(shop ? shop.nome : '') + '"></label><label>Descrição da loja<textarea name="storeDescription" rows="3">' + escapeHtml(shop ? shop.descricao : '') + '</textarea></label><p><a href="loja.html?id=' + encodeURIComponent(shop ? shop.id : '') + '">Visualizar loja pública</a></p><hr><label>Senha atual<input name="senhaAtual" type="password"></label><label>Nova senha<input name="senhaNova" type="password" minlength="6"></label><p class="form-feedback" role="status"></p><button class="btn btn--buy">Salvar alterações</button></form></section>';
        root.querySelector('#settings-photo-picker').append(createPhotoPicker(current.foto || '', initials(current.nome)));
        root.querySelector('form').addEventListener('submit', async e => {
            e.preventDefault(); const f = new FormData(e.currentTarget); const users = read(keys.users, []); const found = users.find(x => x.id === current.id); const email = String(f.get('email')).trim().toLowerCase(); const feedback = root.querySelector('.form-feedback');
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFeedback(feedback, 'Informe um e-mail válido.', 'error'); return; } if (users.some(x => x.id !== current.id && x.email === email)) { setFeedback(feedback, 'Este e-mail já está em uso.', 'error'); return; }
            if (f.get('senhaNova')) { if (!f.get('senhaAtual') || found.senhaHash !== await digest(f.get('senhaAtual'))) { setFeedback(feedback, 'A senha atual não confere.', 'error'); return; } if (String(f.get('senhaNova')).length < 6) { setFeedback(feedback, 'A nova senha deve ter pelo menos 6 caracteres.', 'error'); return; } found.senhaHash = await digest(f.get('senhaNova')); }
            try { window.AmazOFF.store.updateOwnStore({ nome: String(f.get('storeName')).trim(), descricao: String(f.get('storeDescription') || '').trim() }); }
            catch (error) { setFeedback(feedback, error.message, 'error'); return; }
            found.nome = String(f.get('nome')).trim(); found.email = email; found.foto = String(f.get('foto') || ''); found.storeId = current.storeId; write(keys.users, users); write(keys.user, { id: found.id }); setFeedback(feedback, 'Alterações salvas.', 'success'); refreshHeader();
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
    function renderCart(root) {
        const cart = read(keys.cart, []); let total = 0; root.innerHTML = '<section class="cart-layout"><div class="surface-card account-section"><p class="eyebrow">SUA SELEÇÃO</p><h1>Carrinho de compras</h1><div id="cart-items"></div></div><aside class="surface-card cart-summary"><h2>Resumo do pedido</h2><p>Subtotal <b id="cart-total"></b></p><p class="form-feedback" role="alert" id="cart-feedback"></p><button class="btn btn--buy" id="checkout">Finalizar compra</button><a href="index.html">Continuar comprando</a></aside></section>';
        const items = root.querySelector('#cart-items');
        if (!cart.length) items.innerHTML = '<div class="empty-state"><h2>Seu carrinho está vazio</h2><p>Encontre algo especial para levar para casa.</p><a class="btn btn--buy" href="index.html">Explorar catálogo</a></div>';
        cart.forEach(row => { const p = window.AmazOFF.store.getById(row.id); if (!p) return; total += p.preco * row.quantidade; const item = document.createElement('article'); item.className = 'cart-row'; item.innerHTML = '<img src="' + escapeAttr(p.imagem) + '" alt=""><div><b>' + escapeHtml(p.nome) + '</b><p>' + money(p.preco) + '</p><label>Quantidade <input type="number" min="1" max="' + p.estoque + '" value="' + row.quantidade + '" data-quantity="' + p.id + '"></label></div><button class="text-button danger-text" data-remove="' + p.id + '">Remover</button>'; items.append(item); });
        root.querySelector('#cart-total').textContent = money(total);
        items.addEventListener('change', e => { const id = Number(e.target.dataset.quantity); if (!id) return; const p = window.AmazOFF.store.getById(id); const n = Number(e.target.value); if (!Number.isInteger(n) || n < 1 || n > p.estoque) { e.target.value = cart.find(x => x.id === id).quantidade; root.querySelector('#cart-feedback').textContent = 'Quantidade inválida para o estoque disponível.'; return; } cart.find(x => x.id === id).quantidade = n; write(keys.cart, cart); renderPage(); refreshHeader(); });
        items.addEventListener('click', e => { const btn = e.target.closest('[data-remove]'); if (!btn) return; write(keys.cart, cart.filter(x => x.id !== Number(btn.dataset.remove))); renderPage(); refreshHeader(); });
        root.querySelector('#checkout').addEventListener('click', () => { if (!user()) { openAuth('login'); return; } if (!cart.length) return; if (!confirm('Confirmar compra simulada no valor de ' + money(total) + '?')) return; try { window.AmazOFF.store.reload(); const purchased = window.AmazOFF.store.purchase(cart); const orders = read(keys.orders, []); orders.push({ id: Date.now(), userId: user().id, items: purchased, total: purchased.reduce((sum, item) => sum + item.preco * item.quantidade, 0), criadoEm: new Date().toISOString() }); write(keys.orders, orders); write(keys.cart, []); renderPage(); refreshHeader(); alert('Compra realizada! Seu pedido foi registrado no histórico.'); } catch (err) { root.querySelector('#cart-feedback').textContent = err.message; } });
    }
    function escapeHtml(value) { return String(value || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    function escapeAttr(value) { return escapeHtml(value); }
    function init() {
        ensureUserStores();
        document.addEventListener('click', e => {
            if (e.target.closest('[data-account-login]')) { openAuth('login'); return; }
            if (!e.target.closest('#account-slot')) document.querySelectorAll('.account-menu').forEach(m => m.hidden = true);
            const add = e.target.closest('[data-add-cart]');
            if (add && !add.disabled) {
                addCart(add.dataset.addCart);
                add.classList.add('is-added');
                add.setAttribute('aria-label', 'Produto adicionado ao carrinho');
                const toast = document.getElementById('cart-feedback-toast') || document.body.appendChild(document.createElement('div'));
                toast.id = 'cart-feedback-toast'; toast.className = 'cart-feedback-toast'; toast.setAttribute('role', 'status'); toast.textContent = 'Adicionado ao carrinho'; toast.hidden = false;
                clearTimeout(toast._timer); toast._timer = setTimeout(() => { toast.hidden = true; }, 1300);
                setTimeout(() => { if (document.body.contains(add)) { add.classList.remove('is-added'); add.setAttribute('aria-label', add.dataset.label || 'Adicionar ao carrinho'); } }, 1300);
            }
        });
        refreshHeader(); renderPage();
        if (document.body.dataset.page === 'management' && !user()) openAuth('login');
    }
    const start = function () { window.AmazOFF.waitForStore(init); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    window.AmazOFF = window.AmazOFF || {}; window.AmazOFF.account = { openAuth, refreshHeader, renderPage, currentUser: user };
}());
