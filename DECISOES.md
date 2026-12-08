# Decisões de arquitetura

## 1. Monorepo para os dois serviços

- **Contexto:** Catálogo e pedidos são serviços separados, mas o portfólio exige validar localmente e em CI o fluxo que atravessa ambos.
- **Decisão:** Manter os dois serviços e a infraestrutura local no mesmo repositório, em pastas próprias, preservando bancos e dependências de negócio separados.
- **Alternativas:** Repositórios separados; monorepo com lógica de negócio compartilhada.
- **Consequências:** Um único clone simplifica execução e mudanças coordenadas; CI pode precisar filtrar serviços alterados. Não compartilhar modelos internos nem unir os bancos.

## 2. Usuários em pedidos e JWT verificável localmente pelo catálogo

- **Contexto:** Pedidos precisa relacionar usuários aos pedidos, enquanto catálogo deve autorizar operações administrativas sem depender do banco de usuários ou ficar indisponível quando pedidos estiver fora.
- **Decisão:** Guardar usuários, hash de senha e papel no banco do serviço de pedidos. Emitir JWT assinado após login, com `sub`, `role`, `iss`, `aud` e expiração. Catálogo valida assinatura e claims localmente usando chave pública obtida por configuração segura; o seed cria admin e cadastro público só cria customer.
- **Alternativas:** Banco de identidade compartilhado; introspecção remota de cada token no serviço de pedidos; segredo HMAC compartilhado pelos serviços.
- **Consequências:** Serviços mantêm autonomia e catálogo não precisa acessar usuários; exige proteger/rotacionar a chave privada e controlar duração/revogação de tokens. Assinatura assimétrica evita dar ao catálogo capacidade de emitir tokens.

## 3. Confirmação de estoque atômica e assíncrona

- **Contexto:** Vários pedidos podem disputar as últimas unidades e o pedido não pode ser confirmado antes de o catálogo efetivar o débito.
- **Decisão:** Pedidos persiste como pendente (valor no código: `pending`) e publica `order.created.v1`; catálogo debita todos os itens atomicamente e publica `stock.processed.v1` com resultado confirmado ou rejeitado (valores no código: `confirmed` e `rejected`); pedidos aplica o resultado somente pelo evento de retorno na fila. Usar outbox, idempotência, retry limitado e DLQ.
- **Alternativas:** Chamada síncrona que tenta debitar estoque durante a criação; reserva com expiração; débito item a item sem transação; callback HTTP para comunicar o resultado.
- **Consequências:** Evita estoque negativo e mantém autonomia dos serviços, mas introduz consistência eventual, estados pendentes e necessidade de operação confiável da fila e reprocessamento. A fila é o único canal de retorno do resultado.
