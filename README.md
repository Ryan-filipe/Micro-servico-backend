# Mini e-commerce de microsserviços

Repositório em monorepo para dois serviços independentes: `catalogo` e `pedidos`. O catálogo oferece leitura pública de produtos, CRUD administrativo protegido por JWT RS256 e persistência própria em PostgreSQL. Pedidos ainda contém apenas a fundação técnica e `GET /health`.

## Requisitos

- Node.js 22 ou mais novo e npm
- Docker Desktop com Docker Compose ativo

## Rodar localmente

Na raiz do repositório:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Depois de copiar o arquivo, edite `.env`: defina `CATALOGO_DB_PASSWORD` e `PEDIDOS_DB_PASSWORD` com senhas locais; coloque a senha do catálogo também na `DATABASE_URL`; e substitua `JWT_PUBLIC_KEY` por uma chave pública RS256 em PEM codificada em Base64. O catálogo recebe somente a chave pública. Mantenha a chave privada fora do repositório, para uso exclusivo do serviço emissor. O arquivo `.env` é local e não deve ser commitado.

Para criar uma chave local fora do repositório, use OpenSSL:

```powershell
New-Item -ItemType Directory -Path "$HOME\.keys\micro-servico" -Force
Set-Location "$HOME\.keys\micro-servico"
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out pedidos-private.pem
openssl pkey -in pedidos-private.pem -pubout -out pedidos-public.pem
$publicKey = [Convert]::ToBase64String([IO.File]::ReadAllBytes("pedidos-public.pem"))
$publicKey | Set-Clipboard
```

Mantenha `pedidos-private.pem` fora do repositório e configure o emissor para assinar com ela. Cole o conteúdo da área de transferência em `JWT_PUBLIC_KEY` no `.env`; não coloque a chave privada no catálogo. Em produção, armazene e distribua chaves por um gerenciador de segredos.

O comando `npm run dev` executa `docker compose up`. O Compose constrói os dois serviços e inicia dois PostgreSQL separados e RabbitMQ. Todas as conexões aos bancos exigem senha SCRAM vinda do `.env`, e as portas do host ficam vinculadas a `127.0.0.1`. O catálogo usa seu banco nesta fase; pedidos e RabbitMQ ainda não têm lógica de negócio conectada.

As portas padrão são:

| Componente | Endereço local |
|---|---|
| Catálogo | `http://localhost:3001` |
| Pedidos | `http://localhost:3002` |
| PostgreSQL do catálogo | `localhost:5433` |
| PostgreSQL de pedidos | `localhost:5434` |
| RabbitMQ AMQP | `localhost:5672` |
| RabbitMQ Management | `http://localhost:15672` |

As portas, o nível de log e as configurações locais podem ser ajustados no `.env`. Os valores do `.env.example` são exemplos ou placeholders; substitua os marcadores antes de iniciar.

## Catálogo: migrações e CRUD

O Prisma 7 lê `DATABASE_URL` do `.env` da raiz ao executar comandos localmente. A configuração valida a URL e permite gerar o client sem `.env` em builds que recebem as variáveis pelo ambiente. Para aplicar migrações pendentes:

```powershell
npm run prisma:migrate:deploy --workspace=@micro-servico/catalogo
```

Durante desenvolvimento, `npm run prisma:migrate:dev --workspace=@micro-servico/catalogo` cria uma migração a partir de alterações no schema. O banco também impede `price` e `stock` negativos por constraints `CHECK`; o endpoint de escrita valida os campos com Zod.

Leitura é pública e retorna apenas produtos ativos:

```powershell
curl.exe "http://localhost:3001/products?page=1&limit=20"
curl.exe "http://localhost:3001/products/<productId>"
```

Escritas exigem um JWT válido do emissor configurado, com `iss=pedidos`, `aud=micro-servico-api`, expiração e `role=admin`. O login emissor será entregue na Fase 4; até lá, use um token admin RS256 emitido por uma ferramenta/serviço de desenvolvimento que assine com a chave privada correspondente à pública configurada. No PowerShell, defina `$env:ADMIN_TOKEN` com esse token e use:

```powershell
curl.exe -X POST "http://localhost:3001/products" -H "Authorization: Bearer $env:ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"name":"Café","description":"Grãos torrados","price":2590,"stock":12}'
curl.exe -X PATCH "http://localhost:3001/products/<productId>" -H "Authorization: Bearer $env:ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"stock":15}'
curl.exe -X DELETE "http://localhost:3001/products/<productId>" -H "Authorization: Bearer $env:ADMIN_TOKEN"
```

O `DELETE` é lógico. A operação interna de baixa de estoque usa uma única atualização condicional (`stock >= quantidade` e decremento na mesma instrução), impedindo que requisições concorrentes levem o estoque abaixo de zero. A suíte inclui teste concorrente contra o PostgreSQL local.

Em outro PowerShell, verifique os health checks:

```powershell
curl.exe http://localhost:3001/health
curl.exe http://localhost:3002/health
```

Cada resposta informa `status: "ok"` e o nome do serviço. Para encerrar, pressione `Ctrl+C` no terminal do Compose. `docker compose down` remove os containers, mas mantém os volumes locais dos bancos.

## Qualidade

Os comandos da raiz percorrem os dois workspaces npm. Os testes do catálogo carregam o `.env` local quando presente, conectam ao PostgreSQL do Compose para testar concorrência e também geram chaves RS256 temporárias em memória para validar autenticação:

```powershell
npm run lint
npm run build
npm test
```

Cada serviço também tem scripts `dev`, `build`, `start`, `lint` e `test` próprios no respectivo `package.json`. A raiz centraliza dependências de desenvolvimento e lockfile; as dependências de execução ficam nos manifests de cada serviço.

## Estrutura

- `services/catalogo`: API, camadas de produto, autenticação JWT, schema/migrações Prisma e banco próprio.
- `services/pedidos`: API e schema futuro de pedidos, com banco próprio.
- `docker-compose.yml`: ambiente local dos serviços, bancos e fila.
- `docs/`: documentação e registros do projeto.
- `PLANO.md`: escopo, arquitetura, endpoints e fases.
- `DECISOES.md`: decisões de arquitetura aprovadas.
#
