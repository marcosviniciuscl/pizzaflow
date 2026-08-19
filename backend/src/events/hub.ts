import type { Response } from 'express';

// ---------------------------------------------------------------------------
// Hub de eventos em tempo real (Server-Sent Events).
// Cada pizzaria tem um conjunto de conexões SSE abertas (painel kanban).
// Quando um pedido é criado ou muda de status, o hub notifica os clientes.
// ---------------------------------------------------------------------------

const clientes = new Map<number, Set<Response>>();

export function adicionarCliente(pizzariaId: number, res: Response) {
  if (!clientes.has(pizzariaId)) clientes.set(pizzariaId, new Set());
  clientes.get(pizzariaId)!.add(res);
  res.on('close', () => {
    clientes.get(pizzariaId)?.delete(res);
    if (clientes.get(pizzariaId)?.size === 0) clientes.delete(pizzariaId);
  });
}

export function emitirEvento(pizzariaId: number, tipo: string, dados: unknown) {
  const payload = `event: ${tipo}\ndata: ${JSON.stringify(dados)}\n\n`;
  for (const res of clientes.get(pizzariaId) ?? []) {
    res.write(payload);
  }
}
