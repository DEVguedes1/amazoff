# AmazOFF — Frontend

Frontend de loja virtual feito com HTML, CSS e JavaScript puro. O catálogo inicial é carregado do JSON por `fetch`, portanto use um servidor HTTP local. No diretório raiz do repositório, execute `node server.js` e abra `http://127.0.0.1:3000/`. Inicie o Riak e o backend Java conforme o [guia do carrinho](../docs/database/riak-carrinho.md).

## Páginas

- `index.html`: catálogo, pesquisa, categorias, detalhes e avaliações.
- `gerenciamento.html`: CRUD existente, busca administrativa, estoque rápido e limite de estoque baixo configurável.
- `perfil.html`: dados da conta, métricas, avaliações e histórico local de compras; inclui acesso ao gerenciamento.
- `configuracoes.html`: nome, e-mail, foto e troca de senha.
- `loja.html?id=<storeId>`: página pública, somente leitura, da loja e de seus produtos.
- `carrinho.html`: quantidades, remoção, subtotal e confirmação da compra simulada.

Todos os usuários podem comprar e gerenciar produtos. Não há papéis distintos de cliente e vendedor.

## Organização

- `js/products-data.json`: fallback local completo com 150 produtos, 10 itens em cada uma das 15 categorias.
- `js/data.js`: carrega até 150 produtos da DummyJSON, adapta os campos ao modelo AmazOFF e mantém o JSON como fallback offline.
- `js/store.js`: validação e operações de catálogo, avaliações, estoque e compra atômica local.
- `js/catalog.js`, `product-details.js`, `admin.js`, `product-form.js`: módulos existentes da vitrine, detalhes e gerenciamento, preservados.
- `js/account.js`: interface comum de conta, cadastro/login, carrinho, perfil, configurações e pedidos.
- `css/style.css`: identidade AmazOFF baseada nos tokens do sistema visual existente, com regras responsivas.

## Persistência e fluxos

Produtos e limite de estoque baixo persistem nas chaves `amazoff:products:v2` e `amazoff:lowStockThreshold:v2` em `localStorage`. A store lê as chaves anteriores `v1` e também dados antigos em `sessionStorage`. O catálogo remoto fica em cache por 30 minutos; sem conexão, são usados o cache remoto salvo, um snapshot persistido ou o catálogo JSON local. Ao sincronizar a API, produtos de usuários são mantidos e não são substituídos; estado local de estoque, vendas e avaliações dos itens remotos também é preservado. Produtos JSON antigos são arquivados, não apagados, enquanto histórico e carrinho podem continuar resolvendo seus IDs.

Usuários, sessão, lojas e pedidos ficam em `amazoff:users:v1`, `amazoff:current-user:v1`, `amazoff:stores:v1` e `amazoff:orders:v1`. O carrinho usa o [backend Java e o Riak](../docs/database/riak-carrinho.md). Cada usuário recebe uma loja (`storeId`) no cadastro; o nome inicial é “Loja de [nome]” e pode ser alterado, junto com a descrição, nas configurações. A foto de perfil aceita JPEG, PNG e WebP até 8 MB, é redimensionada para no máximo 640 px e comprimida para até 320 KB antes de ser salva como Data URL no perfil. A prévia, substituição e remoção são locais.

Cada produto possui `storeId`. Itens DummyJSON usam a loja fixa e sem proprietário “Catálogo de demonstração DummyJSON”; eles não representam vendedores e não podem ser editados nem removidos por usuários. Produtos novos recebem a loja do usuário autenticado. A vitrine e os detalhes são públicos e mostram o link “Vendido por”. A página `loja.html` lista produtos e avaliações agregadas dos produtos daquela loja. O gerenciamento filtra para a loja do usuário. A store verifica a sessão e a propriedade antes de criar, editar, excluir ou alterar estoque; a associação original é preservada nas edições.

Produtos persistidos antigos sem associação confiável são ligados a `store-legacy`, sem proprietário. Assim continuam visíveis no catálogo, sem serem atribuídos indevidamente a um usuário. Produtos novos e modificações legadas continuam no `localStorage`; `products-data.json` não é alterado.

A senha é guardada como hash SHA-256 pelo Web Crypto quando disponível; o fallback é apenas um hash local simples. Avaliações podem ser ligadas ao usuário atual.

O botão de carrinho abre um modal para revisar o produto, escolher a quantidade e confirmar a adição; uma nova adição atualiza a quantidade da linha existente, sem duplicar o produto. No carrinho, cada linha pode ser selecionada individualmente ou em conjunto; a seleção e as quantidades ficam persistidas no Riak junto com o carrinho. O resumo considera apenas os itens selecionados. A compra valida o estoque de todos eles antes de atualizar qualquer produto, reduz estoque, atualiza quantidade vendida e grava o pedido no histórico. Após o sucesso, somente os produtos comprados saem do carrinho; os demais permanecem. Não há cobrança ou pagamento.

## Limitações

Autenticação e autorização são demonstrações inteiramente no navegador. A verificação de propriedade na store melhora o comportamento da interface, mas o usuário pode alterar o `localStorage`; não protege contas, lojas nem dados reais. A compra é uma simulação sem pagamento, reserva de estoque entre dispositivos ou confirmação de vendedor. A integração futura deve mover autenticação, autorização, catálogo e pedidos para um backend, mantendo validações de segurança no servidor.

## Verificação

Checagem de sintaxe: `for f in js/*.js; do node --check "$f"; done` (a partir de `frontend/`). O endpoint é `https://dummyjson.com/products?limit=150`; as categorias da API são apresentadas em português. Se a API falhar, o catálogo continua funcional com os dados JSON e placeholders discretos para imagens locais ausentes. Verificações da integração cobrem mapeamento, cache, fallback offline, busca, filtros, estoque, avaliações, compra e preservação de produtos dos usuários.
