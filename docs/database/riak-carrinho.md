# Carrinho de compras no Riak KV

## Executar localmente

Requisitos: Docker Compose, JDK 21 e Node.js para a interface web.

```bash
docker compose -f compose.riak.yml up -d riak
curl --fail http://127.0.0.1:8098/ping
```

Aguarde o retorno `OK` do Riak. Em terminais separados, a partir da raiz:

```bash
cd amazoff-backend
bash gradlew bootRun
```

```bash
node server.js
```

Abra `http://127.0.0.1:3000`. O servidor Node encaminha apenas o endpoint
de carrinho ao backend Java (`http://127.0.0.1:8080`).
`RIAK_URL`, `RIAK_R`, `RIAK_W` e `AMAZOFF_BACKEND_URL` permitem ajustar os
endereços e quóruns. O Compose usa um nó, com N=R=W=DW=1.

### Menu de terminal

```bash
cd amazoff-backend
bash gradlew bootRun --args='--spring.profiles.active=carrinho-cli --spring.main.web-application-type=none'
```

Informe um identificador de cliente, por exemplo `bd2-demo`. Use **1** para
consultar, **2** para adicionar (identificador, quantidade, nome e preço),
**3** para alterar quantidade, **4** para remover e **0** para sair.
O menu aceita dados de demonstração digitados pelo operador.

## Modelo, expiração e consistência

- Chave: `clienteId`, no bucket `amazoff_carrinhos`. O valor JSON guarda o
  identificador e a versão do carrinho, suas datas e a lista de produtos,
  quantidades, preços unitários em decimal e seleção para a compra simulada.
  O carrinho web usa um identificador local do visitante ou da conta demo.
- A API Java calcula `expiraEm = criadoEm + 48h` e recusa atualização
  com ID/versão vencidos. Alterar itens ou consultar o carrinho não muda o
  prazo. Após a expiração, a API retorna um carrinho vazio e uma nova
  alteração pode criar outro. A migração do carrinho legado no navegador,
  que não tinha timestamp, cria um carrinho com validade nova de 48h.
- O Bitcask da instância dedicada usa `bitcask.expiry = 2d` para
  expirar a versão armazenada após o período contado desde sua última
  escrita e recuperar espaço por compactação. A API aplica o prazo
  funcional mesmo quando ainda há bytes armazenados.
- O repository repassa o `X-Riak-Vclock` da leitura na escrita.
  Uma instância do backend serializa as alterações por chave e recusa
  versões obsoletas com HTTP 409. Em produção fictícia, Riak com três
  nós e N=3, R=2, W=2, DW=2. Com `allow_mult=false` e
  `last_write_wins=false`, o Riak mantém o histórico causal e resolve
  versões concorrentes por timestamp. Com múltiplas instâncias de
  backend ou escritores externos, alterações concorrentes podem se
  sobrepor. O número de versão da API não é um compare-and-set distribuído.
- O backend local confia no identificador da conta demo. O catálogo, o login
  e a compra simulada ainda usam o navegador, com validação de estoque e sem
  transação distribuída com o Riak. Para produção, obtenha a identidade da
  sessão autenticada no backend e os preços e o estoque do catálogo no servidor.

## Testes

```bash
cd amazoff-backend
bash gradlew test
```

Os testes do repositório usam um servidor HTTP que simula o contrato do Riak.
Para demonstrar com o Riak, adicione um item pelo menu, consulte-o em nova
execução com a mesma chave, altere a quantidade e remova-o. Na interface web,
faça o mesmo e recarregue a página para conferir a persistência.
