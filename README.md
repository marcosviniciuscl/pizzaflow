# 🍕 PizzaFlow

Plataforma **multi-pizzaria** para pedidos online: o cliente monta o pedido pelo cardápio digital, o funcionário acompanha e move os pedidos num **kanban em tempo real**, e você administra tudo (pizzarias, cardápios, equipes e recursos) pelos painéis **admin** e **root**.

## ✨ Funcionalidades

**Lado do cliente (sem cadastro)**
- Landing com catálogo de pizzarias ativas
- Loja com cardápio por categorias, seleção de **sabores, tamanhos (P/M/G) e bebidas**, observações e carrinho persistente
- Checkout com **entrega ou retirada**
- Acompanhamento do pedido com timeline em **tempo real** (atualiza sozinho)

**Lado da pizzaria (funcionários)**
- **Kanban de pedidos**: Pendente → Aceito → Em preparo → Pronto → Entregue
- Transições validadas (só ±1 passo ou cancelamento), drag & drop e botões
- **Tempo real via Server-Sent Events (SSE)** — pedido novo aparece na hora

**Painel administrativo (admin da pizzaria)**
- Cardápio: categorias, itens, tamanhos, disponibilidade
- Histórico de pedidos com filtro por status
- Equipe: criar/editar/desativar funcionários
- Recursos: ativar/desativar recursos da pizzaria (entrega, Pix, retirada…)
- Configurações: nome, endereço, horário, cor da marca

**Painel Root (acesso total)**
- CRUD de pizzarias (slug, ativação, criação de administradores)
- CRUD de usuários com papéis: **root, admin, staff, cliente**
- Catálogo global de recursos

## 🧱 Stack

| Camada | Tecnologia |
|---|---|
| Frontend | Vue 3 + Vite 8 + TypeScript + Pinia + Vue Router + Tailwind CSS v4 + @lucide/vue |
| Backend | Node.js 22 + Express 5 + TypeScript |
| Banco | SQLite (better-sqlite3) — arquivo único, sem servidor |
| Auth | JWT (Bearer) + bcrypt + papéis por rota |
| Tempo real | Server-Sent Events (SSE) |
| Deploy | Docker multi-estágio + Docker Compose + Dokploy (Traefik) |

## 📁 Estrutura

```
pizzaflow/
├── backend/            # API Express (TypeScript)
│   ├── src/
│   │   ├── db/         # SQLite (DDL idempotente) + seed de demonstração
│   │   ├── middleware/ # auth JWT + papéis + escopo de pizzaria
│   │   ├── routes/     # auth, public (loja), pedidos (kanban/SSE), admin, root
│   │   └── events/     # hub SSE por pizzaria
│   └── Dockerfile
├── frontend/           # SPA Vue 3 + Tailwind
│   ├── src/views/      # Landing, Loja, Checkout, Acompanhar, Painel (kanban), Admin, Root
│   └── Dockerfile
├── docker-compose.yml          # execução local
└── docker-compose.dokploy.yml  # deploy no Dokploy (Traefik)
```

## 🚀 Rodando localmente

Requisitos: Node.js ≥ 20.

```bash
npm install
npm run dev            # backend em :3000 + frontend em :5173
```

O frontend em desenvolvimento usa o proxy do Vite (`/api` → `localhost:3000`).

### Contas de demonstração (criadas automaticamente no primeiro boot)

| Papel | E-mail | Senha |
|---|---|---|
| Root | `root@demo.com` | `123456` |
| Admin (Roma Pizza) | `admin@roma.com` | `123456` |
| Admin (Napoli Trattoria) | `admin@napoli.com` | `123456` |
| Staff (Roma Pizza) | `staff@roma.com` | `123456` |

O seed roda apenas quando o banco está vazio (`SEED_ON_START=true`). Para desativar em produção, mude a variável.

## 🐳 Docker (local)

```bash
docker compose up --build
# frontend em http://localhost (porta 80, configurável via FRONTEND_PORT)
```

O SQLite fica no volume `backend-data` — não é perdido entre rebuilds.

## ☁️ Deploy no Dokploy

1. No Dokploy, crie um projeto do tipo **Docker Compose**.
2. Cole o conteúdo de `docker-compose.dokploy.yml` como o compose do projeto.
3. Defina as variáveis de ambiente (pelo menos):
   - `DOMAIN` — domínio da aplicação (ex.: `pizzaflow.appeasy.work`)
   - `JWT_SECRET` — **troque** o segredo padrão!
   - `SEED_ON_START` — `false` depois do primeiro deploy
4. Deploy. O Traefik emite o certificado TLS automaticamente.

> O repositório contém os dois arquivos compose; você pode subir ambos e usar o de Dokploy como override (`docker compose -f docker-compose.yml -f docker-compose.dokploy.yml up -d`).

## 🔐 Modelo de permissões

- **root** — acesso total: pizzarias, usuários e catálogo de recursos (pode operar qualquer pizzaria via `?pizzaria_id=`)
- **admin** — gestão completa da própria pizzaria (cardápio, equipe, recursos, histórico)
- **staff** — kanban de pedidos da pizzaria
- **cliente** — faz pedidos na loja (sem login)

## 🗄️ Banco de dados

SQLite single-file (`backend/data/pizzaflow.sqlite`). O DDL é idempotente e roda a cada boot — adequado para a versão inicial. A camada de dados está isolada em `backend/src/db/`, facilitando uma futura migração para Postgres (ex.: Drizzle ORM) quando o projeto precisar de multi-instância.

## 📄 Licença

MIT
