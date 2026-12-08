# Mini e-commerce de microsserviços

Repositório em monorepo para dois serviços independentes: `catalogo` e `pedidos`. Nesta fase há apenas a fundação técnica e o endpoint `GET /health` em cada serviço; as regras de negócio serão implementadas nas fases seguintes.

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

Depois de copiar o arquivo, edite `.env`: defina `CATALOGO_DB_PASSWORD` e `PEDIDOS_DB_PASSWORD` com senhas locais; coloque a senha do catálogo também na `DATABASE_URL`; e substitua `JWT_PUBLIC_KEY` por uma chave pública RS256 em PEM codificada em Base64. O catálogo recebe somente a chave pública. Mantenha a chave privada fora do repositório, para uso exclusivo do serviço emissor.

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

Em outro PowerShell, verifique os health checks:

```powershell
curl.exe http://localhost:3001/health
curl.exe http://localhost:3002/health
```

Cada resposta informa `status: "ok"` e o nome do serviço. Para encerrar, pressione `Ctrl+C` no terminal do Compose. `docker compose down` remove os containers, mas mantém os volumes locais dos bancos.

## Qualidade

Os comandos da raiz percorrem os dois workspaces npm:

```powershell
npm run lint
npm run build
npm test
```

Cada serviço também tem scripts `dev`, `build`, `start`, `lint` e `test` próprios no respectivo `package.json`. A raiz centraliza dependências de desenvolvimento e lockfile; as dependências de execução ficam nos manifests de cada serviço.

## Estrutura

- `services/catalogo`: API e schema futuro do catálogo, com banco próprio.
- `services/pedidos`: API e schema futuro de pedidos, com banco próprio.
- `docker-compose.yml`: ambiente local dos serviços, bancos e fila.
- `docs/`: documentação e registros do projeto.
- `PLANO.md`: escopo, arquitetura, endpoints e fases.
- `DECISOES.md`: decisões de arquitetura aprovadas.
#
