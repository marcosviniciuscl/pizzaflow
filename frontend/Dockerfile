# syntax=docker/dockerfile:1

# =============================================================================
# PizzaFlow frontend — imagem multi-estágio (contexto de build: raiz do monorepo)
#
#   docker build -f frontend/Dockerfile .
#
# Estágio 1 (build): compila a aplicação Vue (Vite) para frontend/dist/.
# Estágio 2 (runtime): Nginx servindo os estáticos + proxy reverso da API.
# =============================================================================

# ---- Estágio 1: build ----
FROM node:22-alpine AS build

WORKDIR /app

ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

COPY package.json package-lock.json ./
COPY frontend/package.json ./frontend/package.json
RUN npm ci --no-audit --no-fund

COPY frontend ./frontend
RUN npm run build -w frontend

# ---- Estágio 2: Nginx ----
FROM nginx:alpine

COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /app/frontend/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
