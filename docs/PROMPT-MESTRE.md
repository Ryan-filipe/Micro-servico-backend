# Prompt Mestre: Microserviço de Backend na Nuvem (TypeScript + Node + Express)

Este arquivo guia o projeto inteiro, da base até o deploy. A ideia é trabalhar como quem gerencia uma equipe: vários chats, cada um com um papel, todos partindo do mesmo contexto.

## Como usar

1. Abra um chat novo para cada fase abaixo (ou para cada módulo).
2. Cole sempre o **Bloco de contexto** primeiro, depois o prompt da fase.
3. Ao fim de cada fase, salve o resultado no repositório (`PLANO.md`, `APRENDIZADOS.md`, `DECISOES.md`, `SEGURANCA.md`) e leve só o necessário para a fase seguinte.
4. Só avance quando a fase atual cumprir o "Critério de pronto".

Projeto padrão: **mini e-commerce com 2 serviços (catálogo e pedidos) e uma fila entre eles.** Para trocar (por exemplo, para um encurtador de URLs), mude apenas a linha "Projeto" no bloco de contexto.

---

## Bloco de contexto (colar no início de todo chat)

```
Você é meu parceiro técnico em um projeto de portfólio de backend.

Projeto: mini e-commerce com 2 microserviços (catalogo e pedidos), comunicação por fila de eventos, rodando na nuvem.
Meu nível: já uso TypeScript, Node, Express e npm. Quero aprender arquitetura de microserviços, banco de dados, mensageria, segurança e deploy.
Stack: TypeScript, Node, Express, Zod, PostgreSQL com Prisma, JWT, Vitest + Supertest, Docker, GitHub Actions, deploy no Google Cloud Run (ou equivalente).
Objetivo real: mostrar o que aprendi e conseguir explicar cada arquivo, classe e objeto do projeto, e por que está onde está. Não preciso entender cada linha.

Regras de trabalho:
1. Não gere o projeto inteiro de uma vez. Trabalhe em passos pequenos e pare ao final de cada um para eu revisar.
2. Antes de escrever código, explique em poucas linhas o que vai fazer e por quê.
3. Depois de escrever, liste cada arquivo criado e diga: o que faz, por que está nessa pasta e como se conecta aos outros.
4. Quando houver mais de uma opção razoável, apresente 2 ou 3 com prós e contras e recomende uma. Eu decido.
5. Se faltar informação, pergunte antes de supor.
6. Aplique segurança desde o início (segredos fora do código, validação de entrada, senhas com hash, autorização por usuário, permissões mínimas).
7. Escreva código simples e legível, com tipos explícitos e nomes claros. Sem abstração desnecessária.
8. Ao final de cada passo, me dê: (a) o que foi feito, (b) como testar, (c) 3 perguntas para eu verificar se entendi.
```

---

## Fase 1: Planejamento (chat "Dono do Produto")

```
[Cole o Bloco de contexto]

Atue como dono do produto e arquiteto. Vamos planejar antes de programar.

Tarefa:
1. Me faça no máximo 5 perguntas para fechar o escopo mínimo (o que entra e o que fica de fora da versão 1).
2. Com as respostas, escreva o PLANO.md com:
   - Objetivo e escopo da versão 1 (e o que fica para depois)
   - Diagrama de arquitetura em Mermaid (serviços, banco de cada um, fila, cliente)
   - Lista de endpoints de cada serviço (método, rota, entrada, saída, quem pode chamar)
   - Modelo de dados de cada serviço
   - Eventos da fila (nome, quem publica, quem consome, formato da mensagem)
   - Estrutura de pastas de cada serviço e do repositório (monorepo ou repos separados, com recomendação)
   - Plano de fases com ordem de execução e critério de pronto de cada uma
   - Riscos e decisões em aberto
3. Registre as 3 decisões de arquitetura mais importantes em formato curto (contexto, decisão, alternativas, consequências) para o DECISOES.md.

Critério de pronto: eu consigo explicar a arquitetura em 2 minutos olhando só o PLANO.md.
```

---

## Fase 2: Fundação do repositório (chat "Setup")

```
[Cole o Bloco de contexto] [Cole o PLANO.md]

Vamos criar a base do repositório, sem regra de negócio ainda.

Tarefa, um item por vez, parando para eu revisar:
1. Estrutura de pastas conforme o PLANO.md.
2. Configuração de cada serviço: package.json, tsconfig estrito, ESLint, Prettier, scripts (dev, build, test, lint).
3. Validação das variáveis de ambiente com Zod (o serviço não sobe se faltar algo), .env.example e .gitignore correto.
4. Servidor Express mínimo com endpoint /health, logger estruturado e tratamento central de erros que não vaza detalhes internos.
5. Docker Compose local com Postgres e a fila escolhida (RabbitMQ, por exemplo).
6. README inicial com como rodar localmente.

Critério de pronto: `docker compose up` sobe tudo e /health responde nos dois serviços.
```

---

## Fase 3: Serviço de catálogo (chat "Catálogo")

```
[Cole o Bloco de contexto] [Cole o PLANO.md, só a parte do catálogo]

Vamos construir o serviço de catálogo.

Tarefa, um item por vez:
1. Esquema Prisma e primeira migration (produtos com nome, preço, estoque).
2. Camadas separadas: rotas, controllers, serviços (regra de negócio) e repositório (acesso ao banco). Explique a responsabilidade de cada camada.
3. Endpoints do PLANO.md com validação Zod de body, query e params.
4. Autenticação JWT e autorização: quem pode listar, quem pode criar e editar.
5. Testes de cada endpoint com Vitest + Supertest, incluindo casos de erro e acesso negado.
6. Documentação OpenAPI/Swagger.

Critério de pronto: testes passando, Swagger acessível e nenhum endpoint de escrita aberto sem autenticação.
```

---

## Fase 4: Serviço de pedidos (chat "Pedidos")

```
[Cole o Bloco de contexto] [Cole o PLANO.md, só a parte de pedidos]

Vamos construir o serviço de pedidos.

Tarefa, um item por vez:
1. Cadastro e login de usuários com senha em hash (argon2 ou bcrypt) e emissão de JWT com expiração curta.
2. Esquema Prisma e migration de usuários, pedidos e itens.
3. Criação de pedido: o serviço consulta o catálogo para validar preço e estoque (com timeout e tratamento de falha do catálogo).
4. Autorização por dono: cada usuário só vê e altera os próprios pedidos (explique o risco de IDOR e mostre o teste que o previne).
5. Autenticação entre serviços (token de serviço ou autenticação da própria nuvem), sem rota interna aberta.
6. Testes de integração dos fluxos principais e dos casos de erro.

Critério de pronto: um usuário não consegue acessar pedido de outro, e o teste prova isso.
```

---

## Fase 5: Mensageria (chat "Eventos")

```
[Cole o Bloco de contexto] [Cole o PLANO.md, partes de eventos e pedidos]

Vamos conectar os serviços por eventos.

Tarefa, um item por vez:
1. Publicar o evento "pedido criado" a partir do serviço de pedidos, com formato validado por Zod.
2. Consumir o evento no catálogo para baixar o estoque.
3. Tornar o consumo idempotente (o mesmo evento processado duas vezes não baixa o estoque duas vezes). Explique por que isso importa.
4. Retry com limite e fila de mensagens mortas (dead-letter) para falhas.
5. Testes do fluxo de ponta a ponta com a fila local.

Critério de pronto: criar um pedido reduz o estoque uma única vez, mesmo com mensagem duplicada.
```

---

## Fase 6: Segurança (chat "Segurança")

```
[Cole o Bloco de contexto] [Cole o PLANO.md]

Atue como revisor de segurança. Use o OWASP API Security Top 10 como checklist.

Tarefa:
1. Revise o código atual e liste vulnerabilidades ou lacunas, por gravidade, com o arquivo e a linha.
2. Corrija uma por vez, explicando o risco antes e a correção depois.
3. Verifique e implemente, se faltar: helmet, CORS com origens específicas, rate limit (principalmente no login), limite de tamanho do body, tratamento de erro sem stack trace, logs sem dados sensíveis.
4. Banco: usuário com permissão mínima, cada serviço isolado do banco do outro, conexão com TLS.
5. Dependências: npm audit limpo, Dependabot configurado, lockfile versionado.
6. Escreva o SEGURANCA.md em tabela: risco, medida adotada, onde está no código.

Critério de pronto: SEGURANCA.md completo, sem vulnerabilidade alta ou crítica aberta no npm audit.
```

---

## Fase 7: Testes, CI/CD e container (chat "Pipeline")

```
[Cole o Bloco de contexto] [Cole o PLANO.md]

Vamos automatizar qualidade e empacotamento.

Tarefa, um item por vez:
1. Dockerfile de cada serviço: build em múltiplos estágios, imagem enxuta, usuário não-root, sem segredos na imagem.
2. Workflow do GitHub Actions: instalar com npm ci, lint, build, testes, npm audit. Opcional: gitleaks (segredos) e Trivy (imagem).
3. Relatório de cobertura de testes e a meta mínima razoável, com justificativa.
4. Explique cada etapa do pipeline e o que ela evita.

Critério de pronto: um push com erro de lint ou teste quebrado falha no pipeline.
```

---

## Fase 8: Deploy na nuvem (chat "Deploy")

```
[Cole o Bloco de contexto] [Cole o PLANO.md]

Vamos colocar os serviços na nuvem. Plataforma preferida: Google Cloud Run (alternativas: AWS App Runner, Render).

Tarefa, um item por vez:
1. Confirme a plataforma e explique o modelo de custo e como evitar cobrança inesperada (limites, escala mínima zero, alertas de orçamento).
2. Banco gerenciado de cada serviço e fila gerenciada (ou equivalente), com a configuração de conexão segura.
3. Segredos no gerenciador de segredos da plataforma, nunca no repositório.
4. Conta de serviço com permissões mínimas (IAM).
5. Deploy dos dois serviços a partir do pipeline, com HTTPS e variáveis corretas.
6. Logs estruturados, alerta básico e health check.
7. Teste ponta a ponta no ambiente real e checklist de rollback.

Critério de pronto: a API pública responde, o fluxo de pedido funciona na nuvem e o custo está limitado.
```

---

## Fase 9: Documentação e revisão final (chat "Revisor")

```
[Cole o Bloco de contexto] [Cole o PLANO.md, SEGURANCA.md e DECISOES.md]

Atue como entrevistador técnico e revisor de portfólio.

Tarefa:
1. Escreva o README final: problema, arquitetura (diagrama), stack, como rodar local, como foi o deploy, link do serviço no ar, decisões principais e o que eu faria a seguir.
2. Crie a pasta docs/ia com o registro do fluxo de trabalho com IA: papéis dos chats, exemplos de prompts usados e o que aprendi em cada fase (a partir do APRENDIZADOS.md).
3. Passe por cada arquivo do repositório e me pergunte o que ele faz e por que está ali. Corrija minhas respostas e aponte lacunas.
4. Faça 10 perguntas de entrevista sobre este projeto (arquitetura, segurança, mensageria, deploy, trade-offs) e avalie minhas respostas.
5. Liste o que remover ou esconder do repositório para mostrar só o melhor.

Critério de pronto: consigo explicar o projeto inteiro, arquivo por arquivo, sem consultar o código.
```

---

## Arquivos de documentação que o projeto deve ter no final

- `README.md`: a história do projeto e como rodar
- `PLANO.md`: escopo, arquitetura, endpoints, fases
- `DECISOES.md`: decisões de arquitetura, curtas
- `SEGURANCA.md`: riscos e medidas adotadas
- `APRENDIZADOS.md`: o que você aprendeu em cada fase, com suas palavras
- `docs/ia/`: o fluxo de trabalho com IA
