# AGENTS.md

Instruções permanentes para o agente de código neste repositório. Leia este arquivo inteiro antes de qualquer tarefa.

## Projeto

Mini e-commerce de portfólio com 2 microserviços (`catalogo` e `pedidos`), comunicação por fila de eventos, rodando na nuvem.

O objetivo do dono do projeto é aprender backend e conseguir explicar cada arquivo, classe e objeto: o que faz e por que está onde está. Ele não precisa entender cada linha, mas precisa entender a estrutura. Priorize clareza e simplicidade sobre esperteza.

Nível do dono: já usa TypeScript, Node, Express e npm. Está aprendendo arquitetura de microserviços, banco de dados, mensageria, segurança e deploy.

## Stack

- TypeScript (modo estrito), Node.js 22 LTS ou mais novo, Express
- Validação: Zod
- Banco: PostgreSQL com Prisma (um banco ou esquema por serviço)
- Autenticação: JWT; senhas com argon2 ou bcrypt
- Fila: RabbitMQ (local via Docker); equivalente gerenciado na nuvem
- Testes: Vitest + Supertest
- Documentação da API: OpenAPI/Swagger
- Container: Docker; local com Docker Compose
- CI/CD: GitHub Actions
- Deploy: Google Cloud Run (ou equivalente definido no PLANO.md)
- Dependências aprovadas: `helmet`, `cors`, `express-rate-limit`, `pino` (logs), `jose` (JWT), `@node-rs/argon2` (hash de senhas, dependência de execução apenas de pedidos), `@prisma/client`, `@prisma/adapter-pg` e `pg` como dependências de execução dos serviços catálogo e pedidos; `prisma` e `@types/pg` como dependências de desenvolvimento dos serviços catálogo e pedidos; ESLint com suporte a TypeScript.

Não adicione dependências fora desta lista sem perguntar antes e explicar o motivo.

## Comandos

Cada serviço tem os mesmos scripts no `package.json`. Use sempre estes, não invente variações:

- `npm ci` instala as dependências a partir do lockfile
- `npm run dev` roda em modo de desenvolvimento
- `npm run build` compila
- `npm run lint` roda o ESLint
- `npm test` roda os testes
- `docker compose up` sobe o ambiente local completo (a partir da raiz)

Se um script ainda não existir porque a fase não chegou lá, diga isso em vez de criá-lo por conta própria.

## Como trabalhar (regras para o agente)

1. **Uma fase por vez, de ponta a ponta.** Execute todos os passos da fase pedida sem parar entre eles, na ordem do prompt da fase. Ao cumprir o critério de pronto da fase, pare e relate. Nunca avance para a próxima fase sozinho.
2. **Explique antes de codar.** Em poucas linhas: o que vai fazer e por quê.
3. **Explique depois de codar.** Liste cada arquivo criado ou alterado, o que faz, por que está nessa pasta e como se conecta aos outros.
4. **Mudanças pequenas e revisáveis.** Prefira diffs pequenos. Não reformate nem reorganize arquivos que não fazem parte da tarefa.
5. **Decida sozinho nas dúvidas pequenas.** Quando houver mais de uma opção razoável, escolha a recomendada e registre a escolha e o motivo no relatório final. Só pare e pergunte se estiver realmente bloqueado ou se a decisão for cara de desfazer (trocar de banco ou de fila, mudar a arquitetura do PLANO.md).
6. **Git:** trabalhe em uma branch por fase (`fase-N-nome`) e faça um commit pequeno e com mensagem clara a cada passo concluído. Nunca faça push, merge na `main` ou deploy sem eu pedir. Não rode comandos destrutivos (apagar dados, `rm -rf`, `git reset --hard`, drop de banco).
7. **Teste o que fizer.** Escreva ou atualize testes junto com o código e rode `npm run lint` e `npm test` antes de dizer que terminou. Se algo falhar, diga o que falhou em vez de esconder.
8. **Fecho de cada passo.** Entregue: (a) o que foi feito, (b) como testar, (c) 3 perguntas para eu verificar se entendi.

## Segurança (vale para todo código)

- Nunca colocar segredos, chaves, tokens ou senhas no código, em testes, em logs ou em commits. Ler tudo de variáveis de ambiente, validadas com Zod na inicialização. Manter `.env` fora do Git e atualizar o `.env.example` (só os nomes das variáveis).
- Não ler nem exibir o conteúdo de `.env` ou de arquivos de credenciais.
- Validar toda entrada (body, query, params, mensagens da fila) com Zod.
- Usar o Prisma ou queries parametrizadas; nunca montar SQL com concatenação de texto.
- Autorização por dono do recurso: cada usuário só acessa os próprios dados. Todo endpoint protegido precisa de teste para o caso de acesso negado.
- Rotas entre serviços nunca ficam abertas; exigir autenticação de serviço.
- Erros devolvidos ao cliente não podem expor stack trace nem detalhes internos.
- Logs estruturados, sem dados sensíveis (senha, token, documento, cartão).
- Usar `helmet`, CORS com origens específicas (nunca `*`), rate limit (principalmente no login) e limite de tamanho do body.
- Dockerfile com build em múltiplos estágios, imagem enxuta e usuário não-root.
- Permissões mínimas no banco e na nuvem (IAM).

## Estilo de código

- Código simples e legível, com tipos explícitos e nomes claros em inglês (ou conforme o PLANO.md).
- Camadas separadas: rotas, controllers, serviços (regra de negócio) e repositórios (acesso ao banco). Cada camada com uma responsabilidade.
- Sem abstração desnecessária e sem código morto.
- Comentários explicam o *porquê*, não o *quê*.

## Critério de pronto de qualquer tarefa

- Lint e testes passando
- Nenhum segredo no código
- Documentação atualizada, se a tarefa mudou algo que ela descreve
- Relatório final no formato da regra 8

## Documentação que este projeto mantém

- `README.md`: história do projeto e como rodar
- `PLANO.md`: escopo, arquitetura, endpoints, fases
- `DECISOES.md`: decisões de arquitetura, curtas (contexto, decisão, alternativas, consequências)
- `SEGURANCA.md`: riscos e medidas adotadas, com o local no código
- `APRENDIZADOS.md`: o que o dono aprendeu em cada fase (escrito por ele, com as palavras dele)
- `docs/ia/`: registro do fluxo de trabalho com IA

Quando uma tarefa tomar uma decisão de arquitetura, proponha o texto do `DECISOES.md`, mas não o adicione sem eu aprovar. O `APRENDIZADOS.md` é do dono do projeto: não escreva nele.
