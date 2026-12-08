# Plano do mini e-commerce

## Objetivo e escopo da versão 1

Construir um mini e-commerce de portfólio para demonstrar dois microserviços, persistência isolada por serviço, autenticação, autorização e comunicação assíncrona por eventos. O foco é manter uma arquitetura pequena que o dono consiga explicar e operar.

### Incluído

- Catálogo público para consultar produtos disponíveis.
- Operações de criar, editar e remover produtos restritas a administradores autenticados.
- Cadastro e login de clientes no serviço de pedidos. Administradores são criados por seed, sem endpoint de cadastro de administrador.
- Criação de pedido por cliente autenticado, com itens e quantidades. O serviço de pedidos consulta o catálogo para obter preço e disponibilidade atuais antes de aceitar a solicitação.
- Pedidos pertencem ao usuário que os criou; cada usuário pode consultar somente os próprios pedidos.
- Confirmação assíncrona de estoque: pedidos começam como `pendente`; o catálogo tenta baixar o estoque atomicamente e publica o resultado. O pedido muda para `confirmado` se a baixa ocorrer ou `rejeitado` se não houver estoque suficiente ou a baixa falhar por concorrência.
- RabbitMQ local e uma fila gerenciada compatível na nuvem, a definir na fase de deploy.
- Execução local com Docker Compose, documentação OpenAPI, testes automatizados e pipeline CI.
- Deploy planejado no Google Cloud Run. A escolha de banco e fila gerenciados, seus custos e configuração ficam para a fase de deploy.

### Fora da versão 1

- Pagamentos, entrega/frete, cupons e cancelamento de pedidos.
- Painel de administração ou interface web; chamadas à API podem ser feitas por cliente HTTP.
- Cadastro público de administradores.
- Múltiplos papéis além de `customer` e `admin`.
- Detalhamento de produtos com imagens, categorias ou variantes.
- Escolha/configuração de serviços gerenciados e estimativa de custos de nuvem antes da fase de deploy.

## Arquitetura

```mermaid
flowchart LR
    C[Cliente HTTP] -->|HTTPS / JWT de usuário| P[Serviço de pedidos]
    C -->|HTTPS / leitura pública| K[Serviço de catálogo]
    P -->|consulta autenticada de produtos| K
    P -->|order.created.v1| Q[(RabbitMQ / fila gerenciada)]
    Q -->|order.created.v1| K
    K -->|stock.processed.v1: confirmado ou rejeitado| Q
    Q -->|stock.processed.v1| P
    P --> DBP[(PostgreSQL de pedidos)]
    K --> DBK[(PostgreSQL de catálogo)]
```

O serviço de pedidos é dono dos usuários, credenciais, papéis e pedidos. O catálogo é dono dos produtos e do estoque. Cada serviço acessa apenas seu próprio banco. Tokens de usuário são assinados com RS256 pelo serviço de pedidos, usam `iss=pedidos` e `aud=micro-servico-api`, e incluem expiração. O catálogo verifica assinatura, emissor, audiência e expiração localmente com apenas a chave pública configurada em `JWT_PUBLIC_KEY` (PEM codificado em Base64); nunca recebe a chave privada nem consulta o banco de usuários. A verificação fixa RS256 e não aceita o algoritmo indicado pelo token como política.

As chamadas do cliente ao serviço de pedidos usam JWT de usuário. O catálogo permite consulta pública de produtos, protege escritas com papel `admin`, e protege sua rota interna de consulta de produto usada por pedidos com autenticação de serviço. A fila usa credenciais próprias e mensagens validadas. O serviço de pedidos confia no papel `role` do JWT somente após validar sua assinatura e demais claims.

### Ciclo de pedido e estoque

1. O cliente autenticado envia os produtos e quantidades ao serviço de pedidos.
2. Pedidos consulta o catálogo por uma rota interna autenticada para validar existência, preço e disponibilidade. Indisponibilidade do catálogo resulta em erro controlado e não cria pedido.
3. Pedidos grava o pedido em estado pendente e publica `order.created.v1`, contendo identificadores e quantidades. A mensagem não é fonte de preço; o pedido persiste os preços unitários validados para preservar o valor aceito.
4. Catálogo consome o evento e tenta debitar todos os itens atomicamente: ou todas as quantidades são debitadas, ou nenhuma. Atualizações concorrentes devem impedir estoque negativo.
5. Catálogo publica `stock.processed.v1`, com resultado confirmado ou rejeitado e motivo seguro quando rejeitado. Resultado rejeitado cobre estoque insuficiente, inclusive disputa simultânea pelo último item.
6. Pedidos consome o resultado e atualiza o estado do pedido. Processamento repetido dos eventos não pode duplicar pedido nem baixar estoque novamente.

O plano prevê outbox no serviço de pedidos para não perder o evento entre a gravação do pedido e a publicação. A implementação da consistência, idempotência, tentativas e fila de mensagens mortas será detalhada nas fases de mensageria. A baixa do estoque precisa permanecer atômica no banco do catálogo.

## Endpoints planejados

Formato de sucesso indicado como contrato inicial; envelopes e códigos finais serão definidos ao implementar cada serviço. `JWT customer` e `JWT admin` são tokens emitidos pelo serviço de pedidos. `Serviço autenticado` significa credencial exclusiva entre serviços, além do JWT quando aplicável.

### Serviço de catálogo

| Método e rota | Entrada | Saída | Quem pode chamar |
|---|---|---|---|
| `GET /health` | — | estado de saúde do serviço | infraestrutura/cliente |
| `GET /products` | query opcional: `page`, `limit` | lista paginada de produtos ativos | público |
| `GET /products/:productId` | parâmetro `productId` | produto, preço e disponibilidade | público |
| `POST /products` | body: `name`, `description?`, `price`, `stock` | produto criado | JWT admin |
| `PATCH /products/:productId` | parâmetro e campos alteráveis do produto | produto atualizado | JWT admin |
| `DELETE /products/:productId` | parâmetro `productId` | confirmação de remoção lógica | JWT admin |
| `GET /internal/products/validation` | query com IDs e quantidades | snapshot de preço e disponibilidade para pedido | serviço pedidos autenticado |

O endpoint interno é somente leitura e não substitui a validação transacional da baixa de estoque no consumo do evento. Quantidades/preços enviados pelo cliente nunca são aceitos como fonte autoritativa.

### Serviço de pedidos

| Método e rota | Entrada | Saída | Quem pode chamar |
|---|---|---|---|
| `GET /health` | — | estado de saúde do serviço | infraestrutura/cliente |
| `POST /auth/register` | body: nome, e-mail e senha | usuário criado, sem hash de senha | público; cria somente `customer` |
| `POST /auth/login` | body: e-mail e senha | JWT com `sub`, `role`, `iss`, `aud`, `iat`, `exp` | público, com limite de tentativas |
| `POST /orders` | JWT customer; body com itens `{ productId, quantity }` | pedido pendente com itens e preços registrados | JWT customer |
| `GET /orders` | JWT customer; query opcional de paginação | pedidos do usuário autenticado | JWT customer; escopo pelo dono |
| `GET /orders/:orderId` | JWT customer e parâmetro `orderId` | pedido e itens, ou não encontrado | JWT customer; escopo pelo dono |

O resultado do estoque chega ao serviço de pedidos somente pelo evento `stock.processed.v1` na fila; não existe callback HTTP para esse fluxo. Admins podem autenticar-se, mas operações administrativas do catálogo são feitas diretamente no catálogo com JWT contendo `role=admin`. Não há endpoint de cadastro de admin.

## Modelo de dados

### Banco do catálogo

**Product**

- `id`: UUID, chave primária.
- `name`: texto obrigatório.
- `description`: texto opcional.
- `price`: valor monetário em unidades menores (inteiro, por exemplo centavos), maior que zero.
- `stock`: inteiro não negativo.
- `isActive`: booleano; remoção lógica mantém referências históricas.
- `createdAt`, `updatedAt`: timestamps.

**ProcessedEvent** (idempotência do consumidor)

- `eventId`: UUID, chave única.
- `processedAt`: timestamp.

O registro do evento processado e a baixa de todos os itens ocorrem na mesma transação para evitar débito duplicado.

### Banco de pedidos

**User**

- `id`: UUID, chave primária.
- `name`: texto obrigatório.
- `email`: texto único, normalizado.
- `passwordHash`: hash Argon2 ou bcrypt, nunca a senha original.
- `role`: enum `customer` ou `admin`.
- `createdAt`, `updatedAt`: timestamps.

O seed cria o usuário administrador a partir de variáveis de ambiente validadas; credenciais não são versionadas. O endpoint público de cadastro sempre cria `customer` e não aceita campo `role`.

**Order**

- `id`: UUID, chave primária.
- `userId`: chave estrangeira para `User`.
- `status`: estado descrito no plano como pendente, confirmado ou rejeitado; os valores armazenados e usados no código são `pending`, `confirmed` e `rejected`.
- `totalAmount`: inteiro em unidades menores, calculado pelo serviço.
- `createdAt`, `updatedAt`: timestamps.

**OrderItem**

- `id`: UUID, chave primária.
- `orderId`: chave estrangeira para `Order`.
- `productId`: UUID do catálogo, sem FK entre bancos/serviços.
- `productName`: nome observado no momento do pedido.
- `unitPrice`: preço observado no momento do pedido, em unidades menores.
- `quantity`: inteiro positivo.
- `lineTotal`: preço unitário vezes quantidade.

**OutboxEvent**

- `id`: UUID, identificador do evento.
- `aggregateId`: ID do pedido.
- `eventType`: tipo do evento.
- `payload`: JSON validado.
- `createdAt`, `publishedAt`: timestamps para publicação confiável e retry.

**ConsumedEvent**

- `eventId`: UUID único para deduplicar resultados da fila.
- `processedAt`: timestamp.

## Eventos da fila

Os envelopes são versionados e incluem `eventId`, `eventType`, `occurredAt`, `version` e `data`. Todo payload é validado com Zod na entrada do consumidor.

| Evento | Publicador | Consumidor | Formato inicial de `data` |
|---|---|---|---|
| `order.created.v1` | pedidos | catálogo | `{ orderId, items: [{ productId, quantity }] }` |
| `stock.processed.v1` | catálogo | pedidos | `{ orderId, outcome: "confirmed" \| "rejected", reasonCode? }` |

O catálogo calcula o resultado dentro da operação atômica. Para `confirmed`, todas as linhas de estoque foram decrementadas; para `rejected`, nenhuma foi alterada. `reasonCode` é uma enumeração segura, como `INSUFFICIENT_STOCK` ou `PRODUCT_UNAVAILABLE`, sem detalhes internos.

Regras de entrega previstas: consumidores idempotentes por `eventId`; retry limitado para falhas transitórias; dead-letter queue após esgotar retries; confirmação da mensagem somente após persistência do resultado. Eventos duplicados não podem alterar duas vezes o estado nem o estoque.

## Estrutura do repositório

Recomendação: **monorepo**, porque são dois serviços pequenos desenvolvidos e testados juntos, compartilham contratos de eventos e infraestrutura local, e o fluxo ponta a ponta precisa ser verificável num único repositório. Manter limites claros: cada serviço possui banco, código e configuração próprios; evitar compartilhar lógica de negócio.

```text
.
├── services/
│   ├── catalogo/
│   │   ├── prisma/
│   │   └── src/
│   │       ├── config/       # ambiente e dependências externas
│   │       ├── routes/       # caminhos HTTP
│   │       ├── controllers/  # entrada/saída HTTP
│   │       ├── services/     # regras de catálogo e estoque
│   │       ├── repositories/ # PostgreSQL/Prisma
│   │       ├── middleware/   # JWT, papel, erros
│   │       ├── messaging/    # publicação e consumo de eventos
│   │       └── app.ts
│   └── pedidos/
│       ├── prisma/
│       └── src/
│           ├── config/
│           ├── routes/
│           ├── controllers/
│           ├── services/
│           ├── repositories/
│           ├── middleware/
│           ├── messaging/
│           └── app.ts
├── docs/
│   └── ia/
├── docker-compose.yml
├── README.md
├── PLANO.md
├── DECISOES.md
└── SEGURANCA.md
```

Arquivos de Docker, CI e documentação ficam na raiz por se aplicarem ao conjunto; código e schema de cada serviço permanecem dentro de seu limite. Detalhes do workspace npm serão definidos na fase de fundação.

## Plano de fases

| Fase | Entrega | Critério de pronto |
|---|---|---|
| 1. Planejamento | Este plano, contratos preliminares e decisões aprovadas | Dono consegue explicar a arquitetura em dois minutos olhando o plano |
| 2. Fundação | Estrutura do monorepo, configuração dos dois serviços, validação de ambiente, health checks, logs, erros, Compose e README inicial | `docker compose up` inicia dependências e ambos `/health` respondem |
| 3. Catálogo | Schema/migration, CRUD protegido, leitura pública, validações, documentação e testes | Leitura funciona, escrita exige admin e testes cobrem validação e acesso negado |
| 4. Pedidos | Usuários, seed admin, login/JWT, pedidos, snapshot de preço, autorização por dono e testes | Cliente cria e consulta pedidos próprios; acesso a pedido alheio é negado |
| 5. Mensageria | Outbox, eventos, baixa atômica, confirmação/rejeição, idempotência, retry e DLQ | Concorrência pelo último item não causa estoque negativo; pedido termina confirmado ou rejeitado sem duplicar baixa |
| 6. Segurança | Revisão OWASP, hardening HTTP, permissões e `SEGURANCA.md` | Sem lacuna alta/crítica conhecida no escopo e medidas documentadas com localização |
| 7. Testes, CI e containers | Dockerfiles multi-stage, workflow, auditoria e meta de cobertura | Pipeline falha com lint, build ou teste inválido; imagens executam como não-root |
| 8. Deploy | Cloud Run, banco/fila gerenciados, segredos, IAM, observabilidade e rollback | Fluxo ponta a ponta funciona no ambiente implantado e limites de custo são configurados |
| 9. Documentação e revisão | README final, registro de IA e revisão guiada do projeto | Dono explica estrutura e fluxo completo e responde às perguntas de revisão |

Cada fase tem branch `fase-N-nome`; não fazer push, merge ou deploy sem solicitação explícita.

## Riscos e decisões em aberto

- **Consistência eventual:** um pedido pode permanecer `pending` se um evento ficar retido. Definir timeout/monitoramento e procedimento para mensagens travadas na fase de mensageria.
- **Falha entre gravação e publicação:** usar outbox e retries para evitar pedido pendente sem evento.
- **Concorrência de estoque:** débito precisa ser condicional e transacional por todos os produtos; confirmar isolamento/estratégia no schema do catálogo.
- **JWT entre serviços:** política definida nesta fase: RS256, `iss=pedidos`, `aud=micro-servico-api`, expiração obrigatória e chave pública em `JWT_PUBLIC_KEY` no catálogo. A chave privada permanece no serviço emissor; rotação e armazenamento em produção ficam para as fases de segurança e deploy.
- **PostgreSQL local:** a fundação usava autenticação `trust`; corrigir nesta fase para senha configurada somente no `.env`, com portas locais vinculadas a `127.0.0.1`.
- **Rate limit:** adicionar `express-rate-limit` junto com o login na Fase 4; nesta fase ainda não há rota de login.
- **Autenticação entre serviços:** definir o mecanismo (chave de API, token de serviço ou IAM) na Fase 3, antes de implementar o endpoint interno.
- **Resultado de estoque:** o único caminho de retorno ao serviço de pedidos é o evento `stock.processed.v1` pela fila.
- **Pedido com múltiplos itens:** pedido é confirmado apenas se todo o conjunto puder ser debitado; não há reserva parcial.
- **Administrador inicial:** seed precisa ser repetível sem duplicar usuário e obter senha via ambiente/gerenciador de segredos.
- **Infraestrutura de nuvem:** tipo de banco/fila gerenciada, região, topologia, custo e conectividade são decisões da fase 8; Cloud Run está confirmado.
- **Remoção de produto:** usar remoção lógica para não quebrar pedidos históricos; políticas de edição de produto já referenciado serão explicitadas durante o catálogo.

## Decisões aprovadas para DECISOES.md

### 1. Monorepo para os dois serviços

- **Contexto:** Catálogo e pedidos são serviços separados, mas o portfólio exige validar localmente e em CI o fluxo que atravessa ambos.
- **Decisão:** Manter os dois serviços e a infraestrutura local no mesmo repositório, em pastas próprias, preservando bancos e dependências de negócio separados.
- **Alternativas:** Repositórios separados; monorepo com lógica de negócio compartilhada.
- **Consequências:** Um único clone simplifica execução e mudanças coordenadas; CI pode precisar filtrar serviços alterados. Não compartilhar modelos internos nem unir os bancos.

### 2. Usuários em pedidos e JWT verificável localmente pelo catálogo

- **Contexto:** Pedidos precisa relacionar usuários aos pedidos, enquanto catálogo deve autorizar operações administrativas sem depender do banco de usuários ou ficar indisponível quando pedidos estiver fora.
- **Decisão:** Guardar usuários, hash de senha e papel no banco do serviço de pedidos. Emitir JWT assinado após login, com `sub`, `role`, `iss`, `aud` e expiração. Catálogo valida assinatura e claims localmente usando chave pública obtida por configuração segura; o seed cria admin e cadastro público só cria customer.
- **Alternativas:** Banco de identidade compartilhado; introspecção remota de cada token no serviço de pedidos; segredo HMAC compartilhado pelos serviços (rejeitado, pois daria ao catálogo capacidade de emitir tokens).
- **Consequências:** Serviços mantêm autonomia e catálogo não precisa acessar usuários; exige proteger/rotacionar a chave privada e controlar duração/revogação de tokens. Assinatura assimétrica evita dar ao catálogo capacidade de emitir tokens.

### 3. Confirmação de estoque atômica e assíncrona

- **Contexto:** Vários pedidos podem disputar as últimas unidades e o pedido não pode ser confirmado antes de o catálogo efetivar o débito.
- **Decisão:** Pedidos persiste como pendente (valor no código: `pending`) e publica `order.created.v1`; catálogo debita todos os itens atomicamente e publica `stock.processed.v1` com resultado confirmado ou rejeitado (valores no código: `confirmed` e `rejected`); pedidos aplica o resultado. Usar outbox, idempotência, retry limitado e DLQ.
- **Alternativas:** Chamada síncrona que tenta debitar estoque durante a criação; reserva com expiração; débito item a item sem transação.
- **Consequências:** Evita estoque negativo e mantém autonomia dos serviços, mas introduz consistência eventual, estados pendentes e necessidade de operação confiável da fila e reprocessamento.
