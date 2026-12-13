# Documentação das Funções e Trechos — `frontend/`

> Para o fluxo atual de usuários, carrinho, compras, persistência e páginas, consulte o [README do frontend](README.md).

Este documento registra as funções e trechos de código adicionados ao frontend do **AmazOFF** a partir do **Passo 6**.

---

## `frontend/js/store.js`

### `ProductStore.prototype.remove(id)`
- **O que faz:** Remove um produto existente do array em memória `this._products` a partir do seu identificador numérico único.
- **Como funciona:** Converte e valida o `id` com `parsePositiveId(id)`. Se o identificador for inválido ou nenhum produto corresponder, retorna `false` sem alterar o estado (evitando simular sucesso para itens inexistentes). Quando encontrado, remove o elemento com `splice` e retorna `true`.

---

## `frontend/js/admin.js`

### `getElement(id)`
- **O que faz:** Busca um elemento no DOM pelo atributo `id`.
- **Como funciona:** Verifica se `document` e `document.getElementById` existem (garantindo segurança também em testes no Node) e retorna o elemento ou `null`.

### `createElement(tag, className, text)`
- **O que faz:** Cria um elemento HTML de forma segura sem usar `innerHTML`.
- **Como funciona:** Instancia a tag via `document.createElement`, aplica `className` se informado e define `textContent` quando `text` é fornecido.

### `clearElement(element)`
- **O que faz:** Limpa todos os nós filhos de um container DOM antes de uma nova renderização.
- **Como funciona:** Usa `replaceChildren()` quando disponível e faz fallback para remoção em loop via `removeChild`.

### `formatPrice(value)`
- **O que faz:** Formata um valor numérico como moeda brasileira (`R$`).
- **Como funciona:** Reutiliza `AmazOFF.catalog.formatPrice` quando carregado e possui fallback com `toFixed(2)` substituindo ponto por vírgula.

### `setFeedback(type, message)`
- **O que faz:** Atualiza e exibe mensagens de retorno na área administrativa (`#admin-feedback`).
- **Como funciona:** Armazena o último estado em `lastFeedback` (para sobreviver a re-renderizações imediatas) e alterna as classes `.is-success`, `.is-error` ou `.is-info` e o atributo `hidden`.

### `confirmDelete(product)`
- **O que faz:** Solicita confirmação explícita antes de remover um produto.
- **Como funciona:** Invoca `window.confirm` exibindo nome e código `#id` do produto, retornando `true` como fallback caso `window.confirm` não exista no ambiente.

### `createToolbar(totalProducts)`
- **O que faz:** Constrói a barra superior da aba Gerenciamento.
- **Como funciona:** Exibe o contador de produtos cadastrados (`.admin-count`) e o botão `+ Novo Produto` com `data-admin-action="create"`.

### `createActionButton(label, action, productId, extraClass)`
- **O que faz:** Cria um botão padronizado para ações de linha na tabela administrativa.
- **Como funciona:** Define classe visual (ex.: `btn--secondary` ou `btn--danger`) e os atributos `data-admin-action` e `data-product-id` usados pela delegação de eventos.

### `createProductRow(product)`
- **O que faz:** Monta uma linha `<tr>` da tabela para um produto.
- **Como funciona:** Renderiza as colunas **ID** (`#id`), **Nome** (nome e marca), **Categoria**, **Preço** formatado, **Estoque** (com destaque `.admin-stock-out` quando `0`) e **Ações** (`Editar`, `Estoque` e `Excluir`).

### `createProductsTable(products)`
- **O que faz:** Monta a tabela HTML completa dentro de um card de superfície (`.surface-card.admin-table-wrap`).
- **Como funciona:** Cria o cabeçalho (`<thead>` com colunas `ID`, `Nome`, `Categoria`, `Preço`, `Estoque`, `Ações`) e preenche o corpo (`<tbody>`) chamando `createProductRow` para cada item.

### `dispatchAdminAction(action, productId)`
- **O que faz:** Dispara o evento customizado `amazoff:admin-action` para permitir que os módulos das próximas etapas (cadastro, edição e estoque) interceptem ações da tabela sem acoplamento rígido.
- **Como funciona:** Cria um `CustomEvent` cancelável com `{ action, productId }` em `detail`, envia via `window.dispatchEvent` e retorna `event.defaultPrevented`.

### `handleDelete(productId)`
- **O que faz:** Executa o fluxo completo de exclusão de um produto a partir da tabela administrativa.
- **Como funciona:** Localiza o item com `store.getById(productId)`, solicita confirmação em `confirmDelete`, remove via `store.remove(product.id)`, fecha o modal de detalhes caso o produto excluído esteja aberto, sincroniza categorias e cards da vitrine (`catalog.populateCategories()` e `catalog.render()`), exibe feedback de sucesso/erro e re-renderiza a tabela.

### `handleAction(action, productId)`
- **O que faz:** Roteia cliques nos botões de ação administrativa.
- **Como funciona:** Encaminha `'delete'` para `handleDelete`; para `'create'`, `'edit'` e `'stock'`, dispara `dispatchAdminAction` e exibe um aviso informativo caso nenhum formulário ainda tenha interceptado o evento.

### `render(products, container)`
- **O que faz:** Renderiza toda a interface da aba **Gerenciamento** dentro de `#admin-root`.
- **Como funciona:** Obtém os produtos de `store.getAll()` (quando não passados por parâmetro), limpa `#admin-root`, insere toolbar, área `#admin-feedback` e a tabela de produtos — ou o estado vazio `.admin-empty` caso não existam itens.

### `bindEvents()`
- **O que faz:** Registra os ouvintes de interação da área administrativa.
- **Como funciona:** Usa delegação de clique em `#admin-root` para capturar botões `[data-admin-action]` e escuta `amazoff:viewchange` para re-renderizar a tabela ao entrar na visão `gerenciamento`.

### `init()`
- **O que faz:** Inicializa o módulo administrativo uma única vez.
- **Como funciona:** Evita múltiplas inicializações com a flag `initialized`, vincula os eventos via `bindEvents()` e realiza a primeira chamada a `render()`.

---

## Atualizações do Passo 7

### `frontend/js/store.js`

#### `normalizeRequiredText(value, fieldLabel)`
- **O que faz:** Valida campos de texto obrigatórios no cadastro e remove espaços extras nas extremidades.
- **Como funciona:** Garante que o valor seja uma string não vazia após `.trim()`; caso contrário lança um erro `VALIDATION_ERROR`.

#### `parseValidPrice(value)`
- **O que faz:** Valida o preço informado para o produto.
- **Como funciona:** Converte o valor para número, exige que seja finito e estritamente maior que zero e arredonda para até duas casas decimais.

#### `parseValidStock(value)`
- **O que faz:** Valida a quantidade de estoque do produto conforme a regra de negócio (sem estoque negativo).
- **Como funciona:** Converte o valor para número e exige que seja um inteiro maior ou igual a zero, lançando `VALIDATION_ERROR` caso contrário.

#### `ProductStore.prototype._computeNextProductId()`
- **O que faz:** Calcula o próximo código numérico sequencial para novos produtos cadastrados sem `id` explícito.
- **Como funciona:** Percorre os produtos iniciais buscando o maior `id` numérico (a partir de `100`) e retorna `maxId + 1`.

#### `ProductStore.prototype.create(productInput)`
- **O que faz:** Valida todos os campos do produto, garante unicidade do `id` e adiciona o novo registro em memória.
- **Como funciona:** Gera ou valida o `id` (rejeitando duplicados com erro `DUPLICATE_ID`), valida `nome`, `categoria`, `marca`, `preco` e `estoque`, preenche `quantidadeVendida: 0`, `criadoEm` em ISO-8601 e `reviews: []`, armazena em `this._products` e retorna uma cópia clonada.

---

### `frontend/js/admin.js`

#### `notifyUpcomingFeature(message)`
- **O que faz:** Exibe um aviso em `window.alert` todo em letras minúsculas para funcionalidades ainda previstas nos próximos passos.
- **Como funciona:** Verifica a existência de `window.alert` e converte a mensagem recebida com `.toLowerCase()`.

#### `handleAction(action, productId)` *(atualização)*
- **O que faz:** Passou a acionar `notifyUpcomingFeature(...)` com textos simples e genéricos em minúsculas (`editar`, `estoque`, etc.) quando uma ação ainda não possui formulário integrado, evitando exibir avisos informativos na página.

---

### `frontend/js/product-form.js`

#### `getElement(id)`
- **O que faz:** Localiza elementos do modal e formulário no DOM pelo atributo `id`.

#### `createElement(tag, className, text)`
- **O que faz:** Cria elementos HTML (como os itens `<li>` da lista suspensa de categorias) sem uso de `innerHTML`.

#### `clearElement(element)`
- **O que faz:** Limpa filhos de um container DOM antes de repopular as opções de categoria.

#### `getExistingCategories()`
- **O que faz:** Obtém da `AmazOFF.store` a lista ordenada das categorias já cadastradas para alimentar o seletor do formulário.

#### `renderCategoryOptions(categories, filter)`
- **O que faz:** Filtra e renderiza dinamicamente os itens `<li>` no dropdown `#product-category-dropdown`, permitindo selecionar uma categoria via `mousedown` ou ocultando a lista quando não há correspondência.

#### `clearFieldErrors()`
- **O que faz:** Remove a classe `.is-invalid`, o atributo `aria-invalid` e os textos de erro individuais do formulário.

#### `showFieldError(fieldKey, message)`
- **O que faz:** Destaca visualmente o campo inválido (`.is-invalid`) e preenche a mensagem de erro correspondente abaixo do input.

#### `setFormFeedback(message)`
- **O que faz:** Exibe ou oculta o alerta resumido `#product-form-feedback` quando há erro de validação ou falha de domínio no envio.

#### `readFormData()`
- **O que faz:** Coleta os valores atuais dos campos do `<form id="product-form">`.

#### `validateFormData(data)`
- **O que faz:** Executa as validações no DOM antes de chamar a store (campos obrigatórios `nome`, `marca` e `categoria`, `preco > 0` e `estoque` inteiro `>= 0`).

#### `resetForm()`
- **O que faz:** Limpa todos os inputs e estados de erro do formulário ao abrir um novo cadastro.

#### `openCreate()`
- **O que faz:** Atualiza as sugestões de categoria, reseta os campos e abre o modal `<dialog id="product-form-dialog">` para criação de produto.

#### `close()`
- **O que faz:** Fecha o modal `<dialog id="product-form-dialog">` e limpa quaisquer erros pendentes.

#### `handleSubmit(event)`
- **O que faz:** Intercepta o envio do formulário, valida os dados no DOM, chama `AmazOFF.store.create(values)`, fecha o modal e sincroniza imediatamente a tabela administrativa e a vitrine pública.

#### `bindEvents()`
- **O que faz:** Escuta o evento `amazoff:admin-action` para interceptar a ação `'create'`, além do clique no botão fechar/backdrop e do `submit` do formulário.

#### `init()`
- **O que faz:** Inicializa os ouvintes do módulo de formulário uma única vez no carregamento da página.

---

## Separação em Páginas (`index.html` e `gerenciamento.html`) + Persistência de Sessão

A aplicação passou a operar com duas páginas independentes na raiz de `frontend/`:
- **`index.html` (Home):** exclusiva para a **Vitrine / Catálogo**, busca, filtros por categoria e modal de detalhes/avaliações.
- **`gerenciamento.html`:** página dedicada ao **Gerenciamento**, com tabela administrativa, exclusão e modal de cadastro.

### `frontend/js/store.js`

#### `getDefaultStorage()`
- **O que faz:** Obtém com segurança o objeto `sessionStorage` do navegador quando disponível.
- **Como funciona:** Executa a leitura dentro de `try/catch` para não falhar em ambientes restritos ou testes no Node, retornando `null` caso não exista.

#### `ProductStore.prototype._loadFromStorage()`
- **O que faz:** Restaura a lista de produtos gravada na sessão atual ao abrir outra página ou recarregar com F5.
- **Como funciona:** Lê `amazoff:products:v1` do `sessionStorage`, faz `JSON.parse`, valida que todos os itens possuem `id` inteiro positivo e `nome` em texto e retorna cópias clonadas; se estiver vazio ou corrompido, retorna `null` para usar o seed inicial.

#### `ProductStore.prototype._saveToStorage()`
- **O que faz:** Espelha o array em memória `this._products` no `sessionStorage` após cada alteração (`create`, `remove`, `addReview`).
- **Como funciona:** Serializa `this._products` com `JSON.stringify` dentro de `try/catch` para garantir que alterações feitas em `gerenciamento.html` permaneçam visíveis em `index.html` e após F5.

---

### `frontend/js/app.js`

#### `getCurrentPage()`
- **O que faz:** Identifica qual página está aberta (`'gerenciamento'` ou `'vitrine'`) a partir de `window.location.pathname`.

#### `scrollToTop(event)`
- **O que faz:** Intercepta o clique no link `"Voltar ao topo"` do rodapé e rola suavemente para o topo da página sem alterar a URL.

#### `bindEvents()`
- **O que faz:** Registra o ouvinte delegado de clique para `.back-to-top-link` compartilhado entre as duas páginas.

#### `init()`
- **O que faz:** Inicializa os comportamentos compartilhados da página uma única vez no carregamento.

---

## Barra de Pesquisa na Página de Gerenciamento

Adicionada a barra de busca em `gerenciamento.html` (`#admin-search-form`) para filtrar os produtos da tabela administrativa por **ID**, **Nome**, **Categoria** ou **Todos**.

### `frontend/js/admin.js`

#### `normalizeSearchTerm(value)`
- **O que faz:** Padroniza o texto digitado removendo espaços extras nas extremidades e convertendo para letras minúsculas.

#### `hasActiveSearch()`
- **O que faz:** Indica se existe algum termo de pesquisa ativo no estado da tabela administrativa.

#### `getSearchState()`
- **O que faz:** Retorna uma cópia do estado atual de pesquisa (`{ query, field }`).

#### `matchesSearch(product, state)`
- **O que faz:** Verifica se o produto corresponde ao termo buscado considerando o critério escolhido (`id` com suporte opcional ao prefixo `#`, `nome`, `categoria` ou `todos`).

#### `filterProducts(products)`
- **O que faz:** Filtra o array de produtos retornado pela store aplicando `matchesSearch` quando há busca ativa.

#### `syncSearchControls()`
- **O que faz:** Mantém o input `#admin-search-input` e o seletor `#admin-search-field` sincronizados com `searchState`.

#### `setSearch(partial)`
- **O que faz:** Atualiza o termo e/ou o critério selecionado (`todos`, `id`, `nome`, `categoria`), sincroniza os controles e re-renderiza a tabela.

#### `clearSearch()`
- **O que faz:** Limpa o termo de busca, redefine o critério para `'todos'` e exibe novamente todos os produtos cadastrados.

---

## Atualizações do Passo 8 (Edição de Produto)

### `frontend/js/store.js`

#### `ProductStore.prototype.update(id, patch)`
- **O que faz:** Atualiza os atributos editáveis de um produto já existente em memória, preservando o `id` imutável e os demais metadados/avaliações.
- **Como funciona:** Localiza o produto pelo `id` (lançando `NOT_FOUND` caso não exista), rejeita tentativas de alteração de `id` (`IMMUTABLE_ID`), valida os campos informados (`nome`, `categoria`, `marca`, `preco`, `estoque`, `descricao`, `imagem`), grava a atualização em `this._products` e sincroniza o `sessionStorage` via `_saveToStorage()`.

---

### `frontend/js/product-form.js`

#### `getEditingProductId()`
- **O que faz:** Retorna o `id` do produto atualmente carregado no formulário de edição, ou `null` quando o modal está em modo de criação.

#### `setFormMode(mode, productId)`
- **O que faz:** Alterna o texto do cabeçalho do modal, o rótulo do botão de envio e a exibição do campo somente leitura `#product-id-field` entre cadastro e edição.

#### `fillForm(product)`
- **O que faz:** Preenche todos os inputs editáveis do formulário com os dados atuais do produto selecionado.

#### `openEdit(productId)`
- **O que faz:** Busca o produto pelo `id` na store, exibe erro caso não seja encontrado, carrega seus dados no formulário em modo edição e abre `#product-form-dialog`.

#### `handleSubmit(event)` *(atualização)*
- **O que faz:** Após validar no DOM, decide entre chamar `store.update(editingProductId, values)` (no modo edição) ou `store.create(values)` (no modo cadastro), exibindo feedback correspondente e atualizando a tabela administrativa.

---

## Atualizações do Passo 9 (Atualização Rápida de Estoque)

### `frontend/js/store.js`

#### `ProductStore.prototype.updateStock(id, quantidade)`
- **O que faz:** Atualiza exclusivamente a quantidade em estoque de um produto existente em memória.
- **Como funciona:** Valida o `id` (lançando `NOT_FOUND` se ausente), valida a nova quantidade com `parseValidStock` (inteiro `>= 0`), atualiza `estoque`, persiste no `sessionStorage` via `_saveToStorage()` e retorna uma cópia clonada do produto.

---

### `frontend/js/admin.js`

#### `getEditingStockProductId()`
- **O que faz:** Retorna o `id` do produto cujo editor rápido de estoque está aberto na tabela, ou `null` caso nenhum esteja em edição.

#### `openStockEditor(productId)`
- **O que faz:** Localiza o produto na store, ativa o modo de edição rápida inline na respectiva linha da tabela e re-renderiza `#admin-root`.

#### `cancelStockEditor()`
- **O que faz:** Fecha o editor rápido de estoque sem alterar o saldo atual do produto.

#### `handleStockStep(productId, delta)`
- **O que faz:** Incrementa ou decrementa em `+1` ou `-1` o valor exibido no input rápido de estoque, respeitando o limite mínimo de `0`.

#### `handleStockSave(productId, explicitValue)`
- **O que faz:** Valida que o valor informado é um inteiro `>= 0`, chama `store.updateStock(productId, quantidade)`, fecha o editor inline, exibe mensagem de sucesso e atualiza a tabela.

#### `createStockEditorCell(product)`
- **O que faz:** Monta a célula `<td>` contendo os botões `-` e `+`, o input numérico e os botões `Salvar` e `Cancelar` para atualização rápida de estoque na linha.

---

## Atualizações do Passo 10 (Identificação e Filtro de Estoque Baixo)

### `frontend/js/store.js`

#### `ProductStore.prototype.getLowStockThreshold()`
- **O que faz:** Retorna o limite numérico atualmente configurado para identificar produtos com estoque baixo (padrão `5`).

#### `ProductStore.prototype.setLowStockThreshold(threshold)`
- **O que faz:** Altera o limite configurável de estoque baixo validando que seja um inteiro maior ou igual a zero.

#### `ProductStore.prototype.getLowStock(threshold)`
- **O que faz:** Filtra e retorna cópias clonadas de todos os produtos cujo `estoque` é menor ou igual ao limite configurado (ou ao parâmetro `threshold` informado).

---

### `frontend/js/admin.js`

#### `getCurrentLowStockThreshold()`
- **O que faz:** Consulta na store o limite atual configurado para alerta de estoque baixo, com fallback seguro para `5`.

#### `isLowStockProduct(product)`
- **O que faz:** Indica se o produto está com quantidade em estoque menor ou igual ao limite configurado.

#### `isOnlyLowStockActive()`
- **O que faz:** Informa se o filtro `"Mostrar apenas estoque baixo"` está marcado.

#### `setOnlyLowStock(enabled)`
- **O que faz:** Ativa ou desativa a exibição exclusiva de itens com estoque baixo e re-renderiza a tabela administrativa.

#### `updateLowStockThreshold(rawValue)`
- **O que faz:** Valida o novo limite digitado pelo usuário, atualiza `store.setLowStockThreshold(numeric)` e re-renderiza a tabela com as novas marcações e contagens.

#### `resetAllFilters()`
- **O que faz:** Restaura simultaneamente a busca textual e o filtro de estoque baixo para exibir todos os produtos cadastrados.

#### `createStockStatusBadge(product)`
- **O que faz:** Cria o selo visual (`Estoque baixo` ou `Sem estoque`) exibido na coluna de estoque para produtos dentro do limite crítico.

#### `createLowStockControls(lowStockCount, threshold)`
- **O que faz:** Monta na barra superior o checkbox `"Mostrar apenas estoque baixo (N)"` e o campo numérico do limite configurável (`<=`).

---

## Atualizações do Passo 11 (Testes de Aceitação dos Fluxos Web e Correções)

### `frontend/js/store.js`

#### `normalizeSearchText(value)`
- **O que faz:** Normaliza textos de busca removendo acentos (`NFD`), espaços extras e diferenças de maiúsculas/minúsculas para permitir encontrar produtos com ou sem acentuação na vitrine.

#### `parseValidPrice(value)` e `parseValidStock(value)` *(refinamento de borda)*
- **O que faz:** Rejeita explicitamente entradas vazias (`""`), `null`, booleanos e arrays antes da coerção numérica, além de exigir que o preço arredondado em duas casas decimais seja maior que zero (`>= 0,01`).

#### `ProductStore.prototype._loadThresholdFromStorage()` e `_saveThresholdToStorage()`
- **O que faz:** Persiste e restaura o limite configurável de estoque baixo (`amazoff:lowStockThreshold:v1`) no `sessionStorage`, mantendo o valor configurado após F5 e entre `gerenciamento.html` e `index.html`.

#### `ProductStore.prototype.reload()`
- **O que faz:** Recarrega os produtos e o limite de estoque baixo a partir do `sessionStorage` ao retornar para uma página via cache de histórico do navegador (`bfcache` / `pageshow`).

#### `ProductStore.prototype.create(productInput)` *(correção de atomicidade)*
- **O que faz:** Valida todos os campos obrigatórios e numéricos (`nome`, `categoria`, `marca`, `preco`, `estoque`) antes de incrementar `_nextProductId`, evitando que tentativas inválidas de cadastro consumam códigos sequenciais em memória.

---

### `frontend/js/catalog.js`

#### `resolveLowStockThreshold()`
- **O que faz:** Obtém da store o limite de estoque baixo configurado pelo administrador, mantendo consistência entre os alertas de disponibilidade da vitrine e a tabela administrativa.

#### `refreshFromSession()`
- **O que faz:** Executa `store.reload()`, repopula categorias e re-renderiza os cards da vitrine quando a página é restaurada do `bfcache` (`pageshow`).

---

### `frontend/js/product-details.js`

#### `resetReviewForm()`
- **O que faz:** Limpa o texto de comentário, redefine a nota padrão (`5`) e esconde mensagens anteriores ao abrir outro produto ou fechar o modal (inclusive via tecla `Escape`).

---

### `frontend/js/product-form.js`

#### `normalizeCategoryTerm(value)`
- **O que faz:** Normaliza termos digitados no seletor de categorias removendo acentos para facilitar o filtro de categorias acentuadas (ex.: `eletronicos` encontra `Eletrônicos`), além de limpar o estado de edição ao fechar o `<dialog>` via `Escape`.

---

### `frontend/js/admin.js`

#### `normalizeSearchTerm(value)` *(atualização)* e `refreshFromSession()`
- **O que faz:** Torna a busca administrativa tolerante a ausência de acentos e recarrega o estado da sessão no evento `pageshow`, além de fechar o editor rápido de estoque caso o administrador acione criação ou edição completa.
