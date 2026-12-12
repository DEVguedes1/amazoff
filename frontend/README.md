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

No navegador, o catálogo de produtos é carregado pela API Java; as operações de cadastro, edição, remoção, estoque e venda são enviadas ao backend. `products-data.json` permanece como dado legado e não substitui a API na execução web.

Cadastro, sessão e atualização básica do perfil usam a API de Cliente. O carrinho usa o [backend Java e o Riak](../docs/database/riak-carrinho.md). Dados de loja, foto de perfil e histórico de pedidos ainda têm armazenamento local; não há endpoints de loja ou pedidos nesta API.

Cada produto possui `storeId`. Itens DummyJSON usam a loja fixa e sem proprietário “Catálogo de demonstração DummyJSON”; eles não representam vendedores e não podem ser editados nem removidos por usuários. Produtos novos recebem a loja do usuário autenticado. A vitrine e os detalhes são públicos e mostram o link “Vendido por”. A página `loja.html` lista produtos e avaliações agregadas dos produtos daquela loja. O gerenciamento filtra para a loja do usuário. A store verifica a sessão e a propriedade antes de criar, editar, excluir ou alterar estoque; a associação original é preservada nas edições.

Produtos persistidos antigos sem associação confiável são ligados a `store-legacy`, sem proprietário. Assim continuam visíveis no catálogo, sem serem atribuídos indevidamente a um usuário. Produtos novos e modificações legadas continuam no `localStorage`; `products-data.json` não é alterado.

O backend armazena senha com PBKDF2-HMAC-SHA256. As avaliações são consultadas e cadastradas na API e associadas por `produtoId`; a API ainda não persiste autoria da avaliação.

O botão de carrinho envia inclusões, remoções e alterações ao backend/Riak; cada alteração bem-sucedida pode registrar um evento de métrica na API. A compra simulada envia vendas ao backend MongoDB e atualiza o carrinho depois. Não há persistência de pedido na API, pagamento nem transação distribuída entre a sequência de vendas e o carrinho; o histórico do pedido continua local.

## Limitações

O endpoint de sessão verifica credenciais, mas não emite token nem protege endpoints por autorização. A API ainda não tem entidades de loja ou pedido. A compra é uma simulação sem pagamento, reserva conjunta de estoque ou transação distribuída; Riak e Cassandra ainda dependem de validação contra serviços ativos.

## Verificação

Checagem de sintaxe do frontend: `for f in js/*.js; do node --check "$f"; done` (a partir de `frontend/`). O catálogo é fornecido por `/api/produtos`; a interface exibe erro de conexão quando o backend não está acessível, sem tratar o JSON legado como substituto persistido da API. Os testes automatizados Java são executados em `amazoff-backend` com `./gradlew test`.
