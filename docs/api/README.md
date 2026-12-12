# API e comunicação entre entregas

O backend atual expõe API HTTP sob `/api` para produtos, clientes, avaliações, carrinhos, eventos e métricas. O frontend encaminha essas rotas para o backend Java. A presença desses endpoints não substitui os requisitos acadêmicos de CLI ou armazenamento definidos pelas disciplinas.

Os contratos atuais estão definidos nos Controllers Java e em `frontend/js/api.js`; não há autenticação por token ou autorização de usuário. Consulte [especificação integrada](../specification/README.md) para os requisitos acadêmicos independentes da API.
