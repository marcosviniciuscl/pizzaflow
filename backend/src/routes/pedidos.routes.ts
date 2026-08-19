import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database.js';
import { emitirEvento, adicionarCliente } from '../events/hub.js';
import {
  requireAuth,
  requirePapel,
  requirePizzaria,
  escopoPizzaria,
} from '../middleware/auth.js';

const router = Router();

export const ORDEM_STATUS = ['pendente', 'aceito', 'preparando', 'pronto', 'entregue'] as const;
export type StatusPedido = (typeof ORDEM_STATUS)[number] | 'cancelado';

function carregarPedidoCompleto(pedidoId: number, pizzariaId: number) {
  const pedido = db
    .prepare('SELECT * FROM pedidos WHERE id = ? AND pizzaria_id = ?')
    .get(pedidoId, pizzariaId) as
    | {
        id: number;
        codigo: string;
        cliente_nome: string;
        cliente_telefone: string;
        tipo: string;
        endereco: string;
        status: string;
        total: number;
        criado_em: string;
        atualizado_em: string;
      }
    | undefined;
  if (!pedido) return undefined;
  const itens = db
    .prepare(
      `SELECT item_nome, tamanho_nome, emoji, quantidade, preco_unitario, observacao
       FROM pedido_itens WHERE pedido_id = ?`,
    )
    .all(pedidoId);
  return { ...pedido, itens };
}

/**
 * GET /api/pedidos/kanban?pizzaria_id=
 * Pedidos da pizzaria para o quadro kanban (exclui cancelados do fluxo principal).
 */
router.get('/kanban', requireAuth, requirePapel('staff', 'admin', 'root'), requirePizzaria, (req, res) => {
  const pizzariaId = req.pizzariaId!;
  const pedidos = db
    .prepare('SELECT id FROM pedidos WHERE pizzaria_id = ? ORDER BY criado_em DESC LIMIT 200')
    .all(pizzariaId)
    .map((p) => carregarPedidoCompleto((p as { id: number }).id, pizzariaId));
  const pizzaria = db
    .prepare('SELECT id, slug, nome, cor, logo_emoji FROM pizzarias WHERE id = ?')
    .get(pizzariaId) as { id: number; slug: string; nome: string; cor: string; logo_emoji: string } | undefined;
  res.json({ pizzaria, pedidos });
});

const statusSchema = z.object({
  status: z.enum(['pendente', 'aceito', 'preparando', 'pronto', 'entregue', 'cancelado']),
});

/**
 * PATCH /api/pedidos/:id/status
 * Transições: +1/-1 no fluxo principal, ou cancelamento de qualquer etapa
 * (entregue e cancelado são estados finais).
 */
router.patch('/:id/status', requireAuth, requirePapel('staff', 'admin', 'root'), (req, res) => {
  const pizzariaId = escopoPizzaria(req);
  if (!pizzariaId) {
    res.status(400).json({ erro: 'Informe ?pizzaria_id= (apenas root) ou acesse como admin/staff da pizzaria.' });
    return;
  }
  const body = statusSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: 'Status inválido.' });
    return;
  }
  const pedidoId = Number(req.params.id);
  const pedido = carregarPedidoCompleto(pedidoId, pizzariaId);
  if (!pedido) {
    res.status(404).json({ erro: 'Pedido não encontrado.' });
    return;
  }

  const atual = pedido.status;
  const novo = body.data.status;
  const idxAtual = ORDEM_STATUS.indexOf(atual as (typeof ORDEM_STATUS)[number]);
  const idxNovo = ORDEM_STATUS.indexOf(novo as (typeof ORDEM_STATUS)[number]);

  const valido =
    novo === 'cancelado'
      ? idxAtual !== -1 && atual !== 'entregue'
      : novo === 'entregue'
        ? atual === 'pronto'
        : idxAtual !== -1 && idxNovo !== -1 && Math.abs(idxNovo - idxAtual) === 1;

  if (!valido) {
    res.status(400).json({ erro: `Transição inválida de "${atual}" para "${novo}".` });
    return;
  }

  db.prepare(
    `UPDATE pedidos SET status = ?, atualizado_em = datetime('now') WHERE id = ?`,
  ).run(novo, pedidoId);

  emitirEvento(pizzariaId, 'status_pedido', { id: pedidoId, status: novo, codigo: pedido.codigo });
  res.json({ ok: true, id: pedidoId, status: novo });
});

/**
 * GET /api/pedidos/eventos?pizzaria_id=  (Server-Sent Events)
 * Streaming em tempo real para o painel kanban.
 */
router.get('/eventos', requireAuth, requirePapel('staff', 'admin', 'root'), requirePizzaria, (req, res) => {
  const pizzariaId = req.pizzariaId!;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  res.write(`event: conectado\ndata: ${JSON.stringify({ pizzaria_id: pizzariaId })}\n\n`);
  adicionarCliente(pizzariaId, res);

  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25_000);
  res.on('close', () => clearInterval(heartbeat));
});

export default router;
