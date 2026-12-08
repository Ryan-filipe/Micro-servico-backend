FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY services/catalogo/package.json ./services/catalogo/package.json
COPY services/catalogo/tsconfig.json ./services/catalogo/tsconfig.json
COPY services/catalogo/prisma ./services/catalogo/prisma
COPY services/catalogo/prisma.config.ts ./services/catalogo/prisma.config.ts
COPY services/pedidos/package.json ./services/pedidos/package.json
COPY tsconfig.base.json ./tsconfig.base.json

RUN npm ci
RUN npm run prisma:generate --workspace=@micro-servico/catalogo

COPY services/catalogo/src ./services/catalogo/src
RUN npm run build --workspace=@micro-servico/catalogo

FROM node:22-alpine AS runtime-deps

WORKDIR /app

COPY package.json package-lock.json ./
COPY services/catalogo/package.json ./services/catalogo/package.json
COPY services/pedidos/package.json ./services/pedidos/package.json

RUN npm ci --omit=dev --workspace=services/catalogo --include-workspace-root=false \
    && npm cache clean --force

FROM node:22-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY --from=runtime-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=runtime-deps --chown=node:node /app/package.json ./package.json
COPY --from=runtime-deps --chown=node:node /app/services/catalogo/package.json ./services/catalogo/package.json
COPY --from=build --chown=node:node /app/services/catalogo/dist ./services/catalogo/dist

USER node
EXPOSE 3000
CMD ["node", "services/catalogo/dist/server.js"]
