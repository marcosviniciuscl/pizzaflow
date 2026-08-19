import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { db } from './db/database.js';
import { seed } from './db/seed.js';
import authRoutes from './routes/auth.routes.js';
import publicRoutes from './routes/public.routes.js';
import pedidosRoutes from './routes/pedidos.routes.js';
import adminRoutes from './routes/admin.routes.js';
import rootRoutes from './routes/root.routes.js';

if (env.seedOnStart) seed();

export const app = express();

app.use(cors({ origin: env.corsOrigin.split(',').map((o) => o.trim()) }));
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', banco: 'sqlite', agora: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/pedidos', pedidosRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/root', rootRoutes);

app.use((_req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

// Middleware de erro global — evita que o processo caia com exceções não tratadas
app.use(
  (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[erro]', err);
    res.status(500).json({ erro: 'Erro interno do servidor.' });
  },
);

export function iniciar() {
  const server = app.listen(env.port, () => {
    console.log(`🍕 PizzaFlow API ouvindo em http://localhost:${env.port}`);
    console.log(`   Banco SQLite: ${env.databasePath}`);
  });
  return server;
}
