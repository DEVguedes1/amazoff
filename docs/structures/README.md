    # Estruturas de Dados e Algoritmos

    ## Escopo obrigatório

    O Projeto 3 exige ABB para organização/listagem crescente por código e tabela hash para consulta rápida por código. Ambas devem ser implementadas pelo grupo; bibliotecas de árvores/listas ordenadas não substituem as estruturas. A especificação completa de entidades, métodos, erros, critérios e pendências está em [`docs/specification/README.md`](../specification/README.md).

    ## Contrato estrutural

    - `Product.id` é o identificador único nas três disciplinas. Na ED, a “consulta pelo código” usa esse mesmo `id`; não existe campo separado ou identificador concorrente. A representação e a comparação estão definidas na ED-001 abaixo.
    - `BinarySearchTree` usa nós próprios (`product`, `left`, `right`), inserção, busca, remoção (folha, um filho, dois filhos) e percurso in-order.
    - `ProductHashTable` usa função determinística, buckets e encadeamento separado; inserir, consultar, remover e atualizar por código. A ED-002 define capacidade, fator de carga e redimensionamento.
    - `InventoryManager` coordena ambas; recomenda-se guardar referências ao mesmo produto lógico, rejeitar código duplicado e evitar divergência após falha parcial.
    - Quantidade negativa deve ser rejeitada como recomendação de regra; limiar e semântica de estoque baixo ainda precisam de aprovação.

    ## ED-001 — Contrato da chave do produto

    - `Product.id` (em Java, `Produto.id`) é o código único do produto. Gerar um UUID v7 textual uma única vez no cadastro. Ao restaurar registros, preservar o ID canônico existente. Não criar um segundo código; IDs legados externos, se existirem, exigem uma decisão de migração para esse identificador único.
    - Na entrada do módulo, retirar espaços ASCII U+0020 das extremidades e converter A–F para minúsculas. Validar o formato UUID `8-4-4-4-12`, versão 7 e variante RFC (`8`, `9`, `a` ou `b` no primeiro caractere do quarto grupo).
    - Na ABB, comparar as chaves canônicas em ordem lexicográfica ASCII. Na tabela hash, aplicar igualdade e hash à mesma chave canônica. Comparação zero na ABB equivale a igualdade na hash. Códigos distintos do mesmo milissegundo têm ordem definida pelo código completo.
    - Rejeitar chave inválida antes de consultar ou alterar índices. Rejeitar cadastro duplicado sem alterar nenhum índice. Atualizações preservam o ID. Consulta ou remoção com chave válida e inexistente devolve ausência explícita.
    - Os IDs numéricos do protótipo Web ficam no módulo Web. Se houver integração, definir como referenciar o mesmo `Product.id`.

    | Caso | Resultado esperado |
    |---|---|
    | ` 018f0000-0000-7000-8000-00000000000A ` | Chave canônica `018f0000-0000-7000-8000-00000000000a`. |
    | Inserir a chave acima novamente com caixa diferente | Duplicado. Os dois índices mantêm o estado anterior. |
    | Comparar `018f0000-0000-7000-8000-00000000000a` com `018f0000-0000-7000-8000-00000000000b` | O primeiro vem antes do segundo. |
    | Nulo, vazio, espaços internos, dígito inválido, versão 4 ou variante fora de `8/9/a/b` | Entrada inválida. |
    | Tentar trocar a chave em uma edição | Edição rejeitada. A chave original continua válida. |

    ## ED-002 — Dimensionamento e colisões

    - **Função:** utilizar `String.hashCode()` do Java sobre a chave canônica definida em ED-001. Calcular o índice do bucket com `Math.floorMod(chave.hashCode(), capacidade)`, garantindo um índice não negativo dentro da capacidade da tabela.
    - **Colisões:** cada posição aponta para o início de uma cadeia própria de entradas. Percorrer a cadeia comparando o ID canônico completo. Colisão de índice entre IDs diferentes preserva ambos. Cadastro duplicado e atualização de produto existente mantêm a quantidade de entradas.
    - **Capacidade:** iniciar com 16 buckets. Crescer para o dobro antes de inserir uma nova chave quando a inserção faria a carga ultrapassar 0,75. Com capacidade 16, a 12ª entrada cabe e a 13ª exige crescimento. Verificar duplicidade antes de decidir pelo crescimento. A primeira versão mantém a capacidade após remoções.
    - **Rehash:** recalcular a posição de cada entrada para a nova capacidade, preservando as referências aos produtos. Publicar a nova tabela somente depois de reconstruída. Se a capacidade não puder crescer, devolver erro e preservar a tabela existente.
    - **Complexidade:** para o tamanho fixo de chave definido em ED-001, busca, inserção e remoção custam O(1) esperado com distribuição adequada e O(n) no pior caso de colisões. Um crescimento custa O(n). Dobrar a capacidade mantém o custo esperado amortizado de inserção em O(1).

    | Cenário para ED-003 e ED-004 | Resultado esperado |
    |---|---|
    | Inserir dois IDs distintos que produzam o mesmo índice com `String.hashCode()` e capacidade 16 | Ambos permanecem armazenados no mesmo bucket, e cada busca devolve seu próprio produto. |
    | Remover um dos IDs da colisão | O outro continua consultável. Cobrir remoção na cabeça e depois da cabeça. |
    | Tentar duplicar ou atualizar uma chave com 12 entradas | A capacidade permanece 16 e a contagem permanece 12. |
    | Inserir a 13ª chave distinta | A capacidade passa a 32. Todos os produtos continuam consultáveis após o rehash. |

    ## Complexidades esperadas

    `BuscaBinaria`, no módulo Java `amazoff-backend`, implementa inserção, busca e remoção por código. A inserção devolve `false` para duplicatas. Busca e remoção devolvem a referência original do produto ou `null` para um código válido ausente. As operações rejeitam códigos inválidos e mantêm a contagem de elementos. Em uma remoção com dois filhos, a árvore usa o sucessor em ordem crescente para preservar a ordenação.

    Se `h` é a altura da ABB: busca/inserção/remoção custam O(h), O(log n) quando a árvore tem altura logarítmica e O(n) no pior caso degenerado. In-order custa O(n). Hash tem O(1) esperado sob distribuição adequada e O(n) no pior caso de colisões. Rehash custa O(n) quando ocorrer. Não se promete balanceamento automático.

    ## Consistência operacional

    Cadastro verifica duplicidade e registra em ambas; se a segunda operação falhar, compensar/remover a primeira ou sinalizar erro sem deixar divergência silenciosa. Atualização altera o produto compartilhado. Remoção localiza e exclui dos dois índices. Produto inexistente retorna resultado explícito e não altera estado. Os testes automatizados cobrem colisões na Hash e os três casos de remoção da ABB, além da consistência entre as estruturas.

    ## Separação entre disciplinas

    Hash e ABB são requisito de ED. Arrays/objetos em memória são requisito de armazenamento da primeira entrega Web e não substituem as estruturas exigidas em ED. Persistência NoSQL de BD é outra entrega e não substitui as implementações próprias. Linguagem e compartilhamento de código entre etapas ED não estão definidos na informação oficial disponível.

    Na integração de persistência definida para o projeto, MongoDB é a fonte persistente dos Produtos; ABB e Hash são índices auxiliares em memória. Na inicialização, carregar Produtos do MongoDB e inserir cada Produto nas duas estruturas antes de liberar operações de estoque. Cadastro, atualização e remoção devem manter documento MongoDB, ABB e Hash coerentes; falhas parciais exigem bloquear o uso inconsistente e reconstruir os índices a partir do MongoDB. Não substituir as estruturas manuais por `TreeMap` ou `HashMap`. Esse fluxo ainda não está implementado; contratos e recuperação estão em [`docs/database/ARQUITETURA_PERSISTENCIA.md`](../database/ARQUITETURA_PERSISTENCIA.md).

    BD deve persistir `Produto.id` como String UUID v7 na mesma forma canônica de ED-001: formato `8-4-4-4-12`, versão 7, variante RFC, espaços ASCII de extremidade removidos e letras minúsculas. O valor persistido como `_id` MongoDB e todos os `produtoId` de referência são o mesmo código consultado pela ABB e Hash, sem segundo identificador.
