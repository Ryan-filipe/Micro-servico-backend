FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY services/catalogo/package.json ./services/catalogo/package.json
COPY services/pedidos/package.json ./services/pedidos/package.json
COPY services/pedidos/tsconfig.json ./services/pedidos/tsconfig.json
COPY services/pedidos/prisma ./services/pedidos/prisma
COPY services/pedidos/prisma.config.ts ./services/pedidos/prisma.config.ts
COPY tsconfig.base.json ./tsconfig.base.json

RUN npm ci
RUN npm run prisma:generate --workspace=@micro-servico/pedidos

COPY services/pedidos/src ./services/pedidos/src
RUN npm run build --workspace=@micro-servico/pedidos

FROM node:22-alpine AS runtime-deps

WORKDIR /app

COPY package.json package-lock.json ./
COPY services/catalogo/package.json ./services/catalogo/package.json
COPY services/pedidos/package.json ./services/pedidos/package.json

RUN npm ci --omit=dev --workspace=services/pedidos --include-workspace-root=false \
    && npm cache clean --force

FROM node:22-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY --from=runtime-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=runtime-deps --chown=node:node /app/package.json ./package.json
COPY --from=runtime-deps --chown=node:node /app/services/pedidos/package.json ./services/pedidos/package.json
COPY --from=build --chown=node:node /app/services/pedidos/dist ./services/pedidos/dist

USER node
EXPOSE 3000
CMD ["node", "services/pedidos/dist/server.js"]
