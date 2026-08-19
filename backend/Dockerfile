# syntax=docker/dockerfile:1

# =============================================================================
# PizzaFlow API — imagem multi-estágio (contexto de build: raiz do monorepo)
#
#   docker build -f backend/Dockerfile .
#
# Estágio 1 (build): instala os workspaces (npm ci na raiz) e compila o
# TypeScript do backend para backend/dist/.
# Estágio 2 (runtime): imagem enxuta, apenas dependências de produção.
# =============================================================================

# ---- Estágio 1: dependências + build ----
FROM node:22-alpine AS build

WORKDIR /app

# Manifests antes do código para aproveitar o cache de camadas do Docker
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
RUN npm ci --no-audit --no-fund

COPY backend ./backend
RUN npm run build -w backend

# ---- Estágio 2: runtime ----
FROM node:22-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

# Apenas dependências de produção (devDependencies ficam fora da imagem)
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=build /app/backend/dist ./backend/dist

# Banco SQLite + dados persistentes
RUN mkdir -p /app/data && chown -R node:node /app/data
VOLUME ["/app/data"]

EXPOSE 3000

USER node

CMD ["node", "backend/dist/server.js"]
