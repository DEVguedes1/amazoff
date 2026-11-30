# AmazOFF — Frontend

Frontend de loja virtual feito com HTML, CSS e JavaScript puro. O catálogo inicial é carregado do JSON por `fetch`, portanto use um servidor HTTP local. No diretório raiz do repositório, execute `python3 -m http.server 8000 --directory frontend` e abra `http://localhost:8000/`. Não abra as páginas via `file://`.

## Páginas

- `index.html`: catálogo, pesquisa, categorias, detalhes e avaliações.
- `gerenciamento.html`: CRUD existente, busca administrativa, estoque rápido e limite de estoque baixo configurável.
- `perfil.html`: dados da conta, métricas, avaliações e histórico local de compras; inclui acesso ao gerenciamento.
- `configuracoes.html`: nome, e-mail, foto e troca de senha.
- `loja.html?id=<storeId>`: página pública, somente leitura, da loja e de seus produtos.
- `carrinho.html`: quantidades, remoção, subtotal e confirmação da compra simulada.

Todos os usuários podem comprar e gerenciar produtos. Não há papéis distintos de cliente e vendedor.

## Organização

- `js/products-data.json`: fonte exclusiva dos 150 produtos mockados, com 10 itens em cada uma das 15 categorias.
- `js/data.js`: carrega e valida o JSON com `fetch`, define as lojas iniciais e disponibiliza os dados em `AmazOFF.data`.
- `js/store.js`: validação e operações de catálogo, avaliações, estoque e compra atômica local.
- `js/catalog.js`, `product-details.js`, `admin.js`, `product-form.js`: módulos existentes da vitrine, detalhes e gerenciamento, preservados.
- `js/account.js`: interface comum de conta, cadastro/login, carrinho, perfil, configurações e pedidos.
- `css/style.css`: identidade AmazOFF baseada nos tokens do sistema visual existente, com regras responsivas.

## Persistência e fluxos

Produtos e limite de estoque baixo persistem nas chaves `amazoff:products:v2` e `amazoff:lowStockThreshold:v2` em `localStorage`. A store lê as chaves anteriores `v1` e também dados antigos em `sessionStorage`. No primeiro acesso após esta versão, os 150 itens do JSON são acrescentados uma vez a um catálogo legado, mantendo produtos e alterações já salvos. O JSON fornece apenas o estado inicial; alterações são persistidas localmente e nunca gravadas de volta no arquivo.

Usuários, sessão, lojas, carrinho e pedidos ficam em `amazoff:users:v1`, `amazoff:current-user:v1`, `amazoff:stores:v1`, `amazoff:cart:v1` e `amazoff:orders:v1`. Cada usuário recebe uma loja (`storeId`) no cadastro; o nome inicial é “Loja de [nome]” e pode ser alterado, junto com a descrição, nas configurações. A foto de perfil aceita JPEG, PNG e WebP até 8 MB, é redimensionada para no máximo 640 px e comprimida para até 320 KB antes de ser salva como Data URL no perfil. A prévia, substituição e remoção são locais.

Cada produto possui `storeId`. Os produtos mockados pertencem a lojas fictícias públicas definidas em `data.js`; os produtos novos recebem automaticamente a loja do usuário autenticado. A vitrine e os detalhes são públicos e mostram o link “Vendido por”. A página `loja.html` lista produtos e avaliações agregadas dos produtos daquela loja. O gerenciamento filtra para a loja do usuário. A store verifica a sessão e a propriedade antes de criar, editar, excluir ou alterar estoque; a associação original é preservada nas edições.

Produtos persistidos antigos sem associação confiável são ligados a `store-legacy`, sem proprietário. Assim continuam visíveis no catálogo, sem serem atribuídos indevidamente a um usuário. Produtos novos e modificações legadas continuam no `localStorage`; `products-data.json` não é alterado.

A senha é guardada como hash SHA-256 pelo Web Crypto quando disponível; o fallback é apenas um hash local simples. Avaliações podem ser ligadas ao usuário atual.

O carrinho valida o estoque ao adicionar e alterar quantidades. Na compra, a store valida todos os itens antes de atualizar qualquer produto, reduz estoque, atualiza quantidade vendida e devolve os itens para gravação do pedido. O carrinho é limpo após sucesso. Não há cobrança ou pagamento.

## Limitações

Autenticação e autorização são demonstrações inteiramente no navegador. A verificação de propriedade na store melhora o comportamento da interface, mas o usuário pode alterar o `localStorage`; não protege contas, lojas nem dados reais. A compra é uma simulação sem pagamento, reserva de estoque entre dispositivos ou confirmação de vendedor. A integração futura deve mover autenticação, autorização, catálogo e pedidos para um backend, mantendo validações de segurança no servidor.

## Verificação

Checagem de sintaxe: `for f in js/*.js; do node --check "$f"; done` (a partir de `frontend/`). O catálogo JSON tem 150 IDs únicos distribuídos em 15 categorias. Verificações locais da store cobrem busca, CRUD, estoque, avaliações, atualização de compra, bloqueio por estoque insuficiente e migração de chave antiga. Para validação visual, abra as cinco páginas em viewport desktop e móvel; os fluxos de conta dependem de navegador com `localStorage` e Web Crypto habilitados.
