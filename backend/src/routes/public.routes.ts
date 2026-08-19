import { Router } from 'express';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import { db } from '../db/database.js';
import { emitirEvento } from '../events/hub.js';

const router = Router();

// ---------------------------------------------------------------------------
// Endpoints públicos (loja do cliente) — não exigem autenticação.
// ---------------------------------------------------------------------------

const PIZZARIA_SELECT = `
  SELECT id, slug, nome, descricao, endereco, telefone, horario, logo_emoji, cor, ativa
  FROM pizzarias`;

function pizzariaPorSlug(slug: string) {
  return db.prepare(`${PIZZARIA_SELECT} WHERE slug = ?`).get(slug) as
    | {
        id: number;
        slug: string;
        nome: string;
        descricao: string;
        endereco: string;
        telefone: string;
        horario: string;
        logo_emoji: string;
        cor: string;
        ativa: number;
      }
    | undefined;
}

function recursosDaPizzaria(pizzariaId: number) {
  return db
    .prepare(
      `SELECT r.id, r.chave, r.nome, r.descricao, r.icone
       FROM recursos r
       JOIN pizzaria_recursos pr ON pr.recurso_id = r.id
       WHERE pr.pizzaria_id = ?
       ORDER BY r.nome`,
    )
    .all(pizzariaId);
}

/** GET /api/public/pizzarias — lista de lojas ativas */
router.get('/pizzarias', (_req, res) => {
  const pizzarias = db
    .prepare(`${PIZZARIA_SELECT} WHERE ativa = 1 ORDER BY nome`)
    .all() as Array<Record<string, unknown>>;
  res.json({ pizzarias });
});

/** GET /api/public/pizzarias/:slug — detalhe + recursos habilitados */
router.get('/pizzarias/:slug', (req, res) => {
  const pizzaria = pizzariaPorSlug(req.params.slug);
  if (!pizzaria || !pizzaria.ativa) {
    res.status(404).json({ erro: 'Pizzaria não encontrada.' });
    return;
  }
  res.json({ pizzaria, recursos: recursosDaPizzaria(pizzaria.id) });
});

/** GET /api/public/pizzarias/:slug/menu — cardápio completo */
router.get('/pizzarias/:slug/menu', (req, res) => {
  const pizzaria = pizzariaPorSlug(req.params.slug);
  if (!pizzaria || !pizzaria.ativa) {
    res.status(404).json({ erro: 'Pizzaria não encontrada.' });
    return;
  }
  const categorias = db
    .prepare('SELECT id, nome FROM categorias WHERE pizzaria_id = ? ORDER BY ordem, nome')
    .all(pizzaria.id) as Array<{ id: number; nome: string }>;

  const itens = db
    .prepare(
      `SELECT id, categoria_id, nome, descricao, preco, emoji, disponivel
       FROM itens WHERE pizzaria_id = ? ORDER BY nome`,
    )
    .all(pizzaria.id) as Array<{
    id: number;
    categoria_id: number | null;
    nome: string;
    descricao: string;
    preco: number;
    emoji: string;
    disponivel: number;
  }>;

  const tamanhos = db
    .prepare(
      `SELECT t.id, t.item_id, t.nome, t.preco
       FROM tamanhos t JOIN itens i ON i.id = t.item_id
       WHERE i.pizzaria_id = ? ORDER BY t.preco`,
    )
    .all(pizzaria.id) as Array<{ id: number; item_id: number; nome: string; preco: number }>;

  const tamanhosPorItem = new Map<number, typeof tamanhos>();
  for (const t of tamanhos) {
    const lista = tamanhosPorItem.get(t.item_id) ?? [];
    lista.push(t);
    tamanhosPorItem.set(t.item_id, lista);
  }

  const menu = categorias.map((c) => ({
    ...c,
    itens: itens
      .filter((i) => i.categoria_id === c.id)
      .map((i) => ({
        ...i,
        tamanhos: tamanhosPorItem.get(i.id) ?? [],
      })),
  }));

  // Itens sem categoria (caso alguém exclua a categoria)
  const semCategoria = itens
    .filter((i) => i.categoria_id === null)
    .map((i) => ({ ...i, tamanhos: tamanhosPorItem.get(i.id) ?? [] }));

  res.json({
    pizzaria,
    recursos: recursosDaPizzaria(pizzaria.id),
    menu,
    semCategoria,
  });
});

// ---------------------------------------------------------------------------
// Criação de pedido
// ---------------------------------------------------------------------------

const pedidoSchema = z.object({
  cliente_nome: z.string().min(2, 'Informe seu nome.').max(80),
  cliente_telefone: z.string().min(8, 'Informe um telefone válido.').max(20),
  tipo: z.enum(['entrega', 'retirada']),
  endereco: z.string().max(200).optional().default(''),
  itens: z
    .array(
      z.object({
        item_id: z.number().int().positive(),
        tamanho_id: z.number().int().positive().optional().nullable(),
        quantidade: z.number().int().min(1).max(50).default(1),
        observacao: z.string().max(200).optional().default(''),
      }),
    )
    .min(1, 'Adicione ao menos um item ao pedido.'),
});

/** POST /api/public/pizzarias/:slug/pedidos */
router.post('/pizzarias/:slug/pedidos', (req, res) => {
  const pizzaria = pizzariaPorSlug(req.params.slug);
  if (!pizzaria || !pizzaria.ativa) {
    res.status(404).json({ erro: 'Pizzaria não encontrada.' });
    return;
  }
  const body = pedidoSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados do pedido inválidos.' });
    return;
  }
  const { cliente_nome, cliente_telefone, tipo, endereco, itens } = body.data;

  if (tipo === 'entrega' && !endereco.trim()) {
    res.status(400).json({ erro: 'Informe o endereço de entrega.' });
    return;
  }

  const tx = db.transaction(() => {
    let total = 0;
    const linhas: Array<{
      item_nome: string;
      tamanho_nome: string | null;
      emoji: string;
      quantidade: number;
      preco_unitario: number;
      observacao: string;
    }> = [];

    for (const item of itens) {
      const registro = db
        .prepare('SELECT * FROM itens WHERE id = ? AND pizzaria_id = ? AND disponivel = 1')
        .get(item.item_id, pizzaria.id) as
        | { id: number; nome: string; emoji: string; preco: number }
        | undefined;
      if (!registro) {
        throw new Error(`Item #${item.item_id} não está disponível nesta pizzaria.`);
      }

      let preco = registro.preco;
      let tamanhoNome: string | null = null;
      if (item.tamanho_id) {
        const tamanho = db
          .prepare('SELECT * FROM tamanhos WHERE id = ? AND item_id = ?')
          .get(item.tamanho_id, registro.id) as { nome: string; preco: number } | undefined;
        if (!tamanho) {
          throw new Error('Tamanho selecionado inválido para este item.');
        }
        preco = tamanho.preco;
        tamanhoNome = tamanho.nome;
      }

      total += preco * item.quantidade;
      linhas.push({
        item_nome: registro.nome,
        tamanho_nome: tamanhoNome,
        emoji: registro.emoji,
        quantidade: item.quantidade,
        preco_unitario: preco,
        observacao: item.observacao ?? '',
      });
    }

    const codigo = `PZ-${nanoid(6).toUpperCase()}`;
    const agora = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const resultado = db
      .prepare(
        `INSERT INTO pedidos (codigo, pizzaria_id, cliente_nome, cliente_telefone, tipo, endereco, status, total, criado_em, atualizado_em)
         VALUES (?, ?, ?, ?, ?, ?, 'pendente', ?, ?, ?)`,
      )
      .run(codigo, pizzaria.id, cliente_nome, cliente_telefone, tipo, endereco, total, agora, agora);

    const pedidoId = resultado.lastInsertRowid as number;
    const insItem = db.prepare(
      `INSERT INTO pedido_itens (pedido_id, item_nome, tamanho_nome, emoji, quantidade, preco_unitario, observacao)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const linha of linhas) {
      insItem.run(pedidoId, linha.item_nome, linha.tamanho_nome, linha.emoji, linha.quantidade, linha.preco_unitario, linha.observacao);
    }

    emitirEvento(pizzaria.id, 'novo_pedido', { codigo });
    return { codigo, total };
  });

  try {
    const resultado = tx();
    res.status(201).json({
      codigo: resultado.codigo,
      total: resultado.total,
      status: 'pendente',
      pizzaria: { slug: pizzaria.slug, nome: pizzaria.nome, cor: pizzaria.cor, logo_emoji: pizzaria.logo_emoji },
    });
  } catch (erro) {
    res.status(400).json({ erro: erro instanceof Error ? erro.message : 'Não foi possível criar o pedido.' });
  }
});

/** GET /api/public/pedidos/:codigo — acompanhamento do pedido */
router.get('/pedidos/:codigo', (req, res) => {
  const pedido = db
    .prepare(
      `SELECT p.*, pz.nome AS pizzaria_nome, pz.slug AS pizzaria_slug, pz.cor AS pizzaria_cor, pz.logo_emoji AS pizzaria_logo
       FROM pedidos p JOIN pizzarias pz ON pz.id = p.pizzaria_id
       WHERE p.codigo = ?`,
    )
    .get(req.params.codigo.toUpperCase()) as
    | {
        codigo: string;
        status: string;
        tipo: string;
        endereco: string;
        total: number;
        criado_em: string;
        cliente_nome: string;
        pizzaria_nome: string;
        pizzaria_slug: string;
        pizzaria_cor: string;
        pizzaria_logo: string;
      }
    | undefined;

  if (!pedido) {
    res.status(404).json({ erro: 'Pedido não encontrado.' });
    return;
  }

  const itens = db
    .prepare(
      `SELECT item_nome, tamanho_nome, emoji, quantidade, preco_unitario, observacao
       FROM pedido_itens WHERE pedido_id = (SELECT id FROM pedidos WHERE codigo = ?)`,
    )
    .all(req.params.codigo.toUpperCase());

  res.json({
    codigo: pedido.codigo,
    status: pedido.status,
    tipo: pedido.tipo,
    endereco: pedido.endereco,
    total: pedido.total,
    criado_em: pedido.criado_em,
    cliente_nome: pedido.cliente_nome,
    pizzaria: {
      nome: pedido.pizzaria_nome,
      slug: pedido.pizzaria_slug,
      cor: pedido.pizzaria_cor,
      logo_emoji: pedido.pizzaria_logo,
    },
    itens,
  });
});

export default router;
