import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '../db/database.js';
import { escopoPizzaria, requireAuth, requirePapel } from '../middleware/auth.js';

const router = Router();

// ---------------------------------------------------------------------------
// Painel ADMIN da pizzaria — cardápio, equipe, recursos e histórico.
// Admin gerencia apenas a própria pizzaria; root pode escolher via ?pizzaria_id=.
// ---------------------------------------------------------------------------

router.use(requireAuth, requirePapel('admin', 'root'));

function escopo(res: import('express').Response, req: import('express').Request): number | null {
  const id = escopoPizzaria(req);
  if (!id) {
    res.status(400).json({ erro: 'Informe ?pizzaria_id= (apenas root) ou acesse como admin da pizzaria.' });
  }
  return id;
}

// ------------------------------ Configuração -------------------------------

router.get('/config', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const pizzaria = db
    .prepare('SELECT * FROM pizzarias WHERE id = ?')
    .get(pizzariaId) as Record<string, unknown> | undefined;
  if (!pizzaria) {
    res.status(404).json({ erro: 'Pizzaria não encontrada.' });
    return;
  }
  res.json({ pizzaria });
});

const configSchema = z.object({
  nome: z.string().min(2).max(80).optional(),
  descricao: z.string().max(500).optional(),
  endereco: z.string().max(200).optional(),
  telefone: z.string().max(30).optional(),
  horario: z.string().max(80).optional(),
  logo_emoji: z.string().max(8).optional(),
  cor: z.string().max(20).optional(),
});

router.patch('/config', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const body = configSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const d = body.data;
  const campos: string[] = [];
  const valores: unknown[] = [];
  for (const chave of ['nome', 'descricao', 'endereco', 'telefone', 'horario', 'logo_emoji', 'cor'] as const) {
    if (d[chave] !== undefined) {
      campos.push(`${chave} = ?`);
      valores.push(d[chave]);
    }
  }
  if (campos.length > 0) {
    valores.push(pizzariaId);
    db.prepare(`UPDATE pizzarias SET ${campos.join(', ')} WHERE id = ?`).run(...valores);
  }
  res.json({ ok: true });
});

// ------------------------------ Categorias ---------------------------------

router.get('/categorias', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const categorias = db
    .prepare('SELECT * FROM categorias WHERE pizzaria_id = ? ORDER BY ordem, nome')
    .all(pizzariaId);
  res.json({ categorias });
});

const categoriaSchema = z.object({
  nome: z.string().min(1, 'Informe o nome da categoria.').max(40),
  ordem: z.number().int().min(0).optional().default(0),
});

router.post('/categorias', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const body = categoriaSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const r = db
    .prepare('INSERT INTO categorias (pizzaria_id, nome, ordem) VALUES (?, ?, ?)')
    .run(pizzariaId, body.data.nome, body.data.ordem);
  res.status(201).json({ ok: true, id: r.lastInsertRowid });
});

router.patch('/categorias/:id', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const id = Number(req.params.id);
  const existe = db.prepare('SELECT id FROM categorias WHERE id = ? AND pizzaria_id = ?').get(id, pizzariaId);
  if (!existe) {
    res.status(404).json({ erro: 'Categoria não encontrada.' });
    return;
  }
  const body = categoriaSchema.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const campos: string[] = [];
  const valores: unknown[] = [];
  if (body.data.nome !== undefined) {
    campos.push('nome = ?');
    valores.push(body.data.nome);
  }
  if (body.data.ordem !== undefined) {
    campos.push('ordem = ?');
    valores.push(body.data.ordem);
  }
  if (campos.length > 0) {
    valores.push(id);
    db.prepare(`UPDATE categorias SET ${campos.join(', ')} WHERE id = ?`).run(...valores);
  }
  res.json({ ok: true });
});

router.delete('/categorias/:id', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const r = db
    .prepare('DELETE FROM categorias WHERE id = ? AND pizzaria_id = ?')
    .run(Number(req.params.id), pizzariaId);
  if (r.changes === 0) {
    res.status(404).json({ erro: 'Categoria não encontrada.' });
    return;
  }
  res.json({ ok: true });
});

// -------------------------------- Itens ------------------------------------

router.get('/itens', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const itens = db
    .prepare(
      `SELECT i.*, c.nome AS categoria_nome
       FROM itens i LEFT JOIN categorias c ON c.id = i.categoria_id
       WHERE i.pizzaria_id = ? ORDER BY i.nome`,
    )
    .all(pizzariaId) as Array<Record<string, unknown>>;
  const tamanhos = db
    .prepare(
      `SELECT t.* FROM tamanhos t JOIN itens i ON i.id = t.item_id WHERE i.pizzaria_id = ? ORDER BY t.preco`,
    )
    .all(pizzariaId);
  const porItem = new Map<number, unknown[]>();
  for (const t of tamanhos as Array<{ item_id: number }>) {
    const lista = porItem.get(t.item_id) ?? [];
    lista.push(t);
    porItem.set(t.item_id, lista);
  }
  res.json({ itens: itens.map((i) => ({ ...i, tamanhos: porItem.get(i.id as number) ?? [] })) });
});

const itemSchema = z.object({
  categoria_id: z.number().int().positive().nullable().optional(),
  nome: z.string().min(1, 'Informe o nome do item.').max(60),
  descricao: z.string().max(200).optional().default(''),
  preco: z.number().int().positive('Preço inválido.'),
  emoji: z.string().max(8).optional().default('🍕'),
  disponivel: z.boolean().optional().default(true),
});

router.post('/itens', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const body = itemSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const d = body.data;
  if (d.categoria_id) {
    const cat = db.prepare('SELECT id FROM categorias WHERE id = ? AND pizzaria_id = ?').get(d.categoria_id, pizzariaId);
    if (!cat) {
      res.status(400).json({ erro: 'Categoria inválida para esta pizzaria.' });
      return;
    }
  }
  const r = db
    .prepare(
      `INSERT INTO itens (pizzaria_id, categoria_id, nome, descricao, preco, emoji, disponivel)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(pizzariaId, d.categoria_id ?? null, d.nome, d.descricao, d.preco, d.emoji, d.disponivel ? 1 : 0);
  res.status(201).json({ ok: true, id: r.lastInsertRowid });
});

router.patch('/itens/:id', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const id = Number(req.params.id);
  const existe = db.prepare('SELECT id FROM itens WHERE id = ? AND pizzaria_id = ?').get(id, pizzariaId);
  if (!existe) {
    res.status(404).json({ erro: 'Item não encontrado.' });
    return;
  }
  const body = itemSchema.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const d = body.data;
  if (d.categoria_id) {
    const cat = db.prepare('SELECT id FROM categorias WHERE id = ? AND pizzaria_id = ?').get(d.categoria_id, pizzariaId);
    if (!cat) {
      res.status(400).json({ erro: 'Categoria inválida para esta pizzaria.' });
      return;
    }
  }
  const campos: string[] = [];
  const valores: unknown[] = [];
  for (const chave of ['categoria_id', 'nome', 'descricao', 'preco', 'emoji'] as const) {
    if (d[chave] !== undefined) {
      campos.push(`${chave} = ?`);
      valores.push(d[chave]);
    }
  }
  if (d.disponivel !== undefined) {
    campos.push('disponivel = ?');
    valores.push(d.disponivel ? 1 : 0);
  }
  if (campos.length > 0) {
    valores.push(id);
    db.prepare(`UPDATE itens SET ${campos.join(', ')} WHERE id = ?`).run(...valores);
  }
  res.json({ ok: true });
});

router.delete('/itens/:id', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const r = db
    .prepare('DELETE FROM itens WHERE id = ? AND pizzaria_id = ?')
    .run(Number(req.params.id), pizzariaId);
  if (r.changes === 0) {
    res.status(404).json({ erro: 'Item não encontrado.' });
    return;
  }
  res.json({ ok: true });
});

// ------------------------------ Tamanhos -----------------------------------

const tamanhoSchema = z.object({
  nome: z.string().min(1, 'Informe o tamanho.').max(20),
  preco: z.number().int().positive('Preço inválido.'),
});

router.post('/itens/:id/tamanhos', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const itemId = Number(req.params.id);
  const item = db.prepare('SELECT id FROM itens WHERE id = ? AND pizzaria_id = ?').get(itemId, pizzariaId);
  if (!item) {
    res.status(404).json({ erro: 'Item não encontrado.' });
    return;
  }
  const body = tamanhoSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const r = db
    .prepare('INSERT INTO tamanhos (item_id, nome, preco) VALUES (?, ?, ?)')
    .run(itemId, body.data.nome, body.data.preco);
  res.status(201).json({ ok: true, id: r.lastInsertRowid });
});

router.patch('/tamanhos/:id', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const id = Number(req.params.id);
  const existe = db
    .prepare('SELECT t.id FROM tamanhos t JOIN itens i ON i.id = t.item_id WHERE t.id = ? AND i.pizzaria_id = ?')
    .get(id, pizzariaId);
  if (!existe) {
    res.status(404).json({ erro: 'Tamanho não encontrado.' });
    return;
  }
  const body = tamanhoSchema.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const campos: string[] = [];
  const valores: unknown[] = [];
  if (body.data.nome !== undefined) {
    campos.push('nome = ?');
    valores.push(body.data.nome);
  }
  if (body.data.preco !== undefined) {
    campos.push('preco = ?');
    valores.push(body.data.preco);
  }
  if (campos.length > 0) {
    valores.push(id);
    db.prepare(`UPDATE tamanhos SET ${campos.join(', ')} WHERE id = ?`).run(...valores);
  }
  res.json({ ok: true });
});

router.delete('/tamanhos/:id', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const r = db
    .prepare('DELETE FROM tamanhos WHERE id = ? AND item_id IN (SELECT id FROM itens WHERE pizzaria_id = ?)')
    .run(Number(req.params.id), pizzariaId);
  if (r.changes === 0) {
    res.status(404).json({ erro: 'Tamanho não encontrado.' });
    return;
  }
  res.json({ ok: true });
});

// ------------------------------- Equipe ------------------------------------

router.get('/usuarios', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const usuarios = db
    .prepare(
      `SELECT id, nome, email, papel, ativo, criado_em FROM usuarios
       WHERE pizzaria_id = ? AND papel != 'admin' ORDER BY nome`,
    )
    .all(pizzariaId);
  res.json({ usuarios });
});

const staffSchema = z.object({
  nome: z.string().min(2, 'Informe o nome.').max(80),
  email: z.string().email('E-mail inválido.'),
  senha: z.string().min(6, 'A senha precisa de ao menos 6 caracteres.'),
  papel: z.enum(['staff', 'admin']).optional().default('staff'),
});

router.post('/usuarios', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const body = staffSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const d = body.data;
  if (req.usuario!.papel !== 'root' && d.papel === 'admin') {
    res.status(403).json({ erro: 'Apenas o root pode criar administradores.' });
    return;
  }
  const existe = db.prepare('SELECT id FROM usuarios WHERE email = ?').get(d.email.toLowerCase().trim());
  if (existe) {
    res.status(409).json({ erro: 'Já existe um usuário com este e-mail.' });
    return;
  }
  const r = db
    .prepare('INSERT INTO usuarios (nome, email, senha_hash, papel, pizzaria_id, ativo) VALUES (?, ?, ?, ?, ?, 1)')
    .run(d.nome, d.email.toLowerCase().trim(), bcrypt.hashSync(d.senha, 10), d.papel, pizzariaId);
  res.status(201).json({ ok: true, id: r.lastInsertRowid });
});

router.patch('/usuarios/:id', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const id = Number(req.params.id);
  const alvo = db
    .prepare('SELECT * FROM usuarios WHERE id = ? AND pizzaria_id = ?')
    .get(id, pizzariaId) as { id: number; papel: string } | undefined;
  if (!alvo) {
    res.status(404).json({ erro: 'Usuário não encontrado.' });
    return;
  }
  if (req.usuario!.papel !== 'root' && (alvo.papel === 'admin' || alvo.papel === 'root')) {
    res.status(403).json({ erro: 'Você não pode editar administradores.' });
    return;
  }
  const body = z
    .object({
      nome: z.string().min(2).max(80).optional(),
      senha: z.string().min(6).optional(),
      ativo: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const campos: string[] = [];
  const valores: unknown[] = [];
  if (body.data.nome !== undefined) {
    campos.push('nome = ?');
    valores.push(body.data.nome);
  }
  if (body.data.senha !== undefined) {
    campos.push('senha_hash = ?');
    valores.push(bcrypt.hashSync(body.data.senha, 10));
  }
  if (body.data.ativo !== undefined) {
    campos.push('ativo = ?');
    valores.push(body.data.ativo ? 1 : 0);
  }
  if (campos.length > 0) {
    valores.push(id);
    db.prepare(`UPDATE usuarios SET ${campos.join(', ')} WHERE id = ?`).run(...valores);
  }
  res.json({ ok: true });
});

router.delete('/usuarios/:id', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const id = Number(req.params.id);
  if (id === req.usuario!.id) {
    res.status(400).json({ erro: 'Você não pode remover o próprio usuário.' });
    return;
  }
  const alvo = db
    .prepare('SELECT papel FROM usuarios WHERE id = ? AND pizzaria_id = ?')
    .get(id, pizzariaId) as { papel: string } | undefined;
  if (!alvo) {
    res.status(404).json({ erro: 'Usuário não encontrado.' });
    return;
  }
  if (req.usuario!.papel !== 'root' && alvo.papel === 'admin') {
    res.status(403).json({ erro: 'Você não pode remover administradores.' });
    return;
  }
  db.prepare('DELETE FROM usuarios WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ------------------------------ Recursos -----------------------------------

router.get('/recursos', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const recursos = db
    .prepare(
      `SELECT r.*, CASE WHEN pr.recurso_id IS NULL THEN 0 ELSE 1 END AS habilitado
       FROM recursos r
       LEFT JOIN pizzaria_recursos pr ON pr.recurso_id = r.id AND pr.pizzaria_id = ?
       ORDER BY r.nome`,
    )
    .all(pizzariaId);
  res.json({ recursos });
});

router.put('/recursos', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const body = z.object({ recurso_ids: z.array(z.number().int().positive()) }).safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: 'Informe a lista de recursos habilitados.' });
    return;
  }
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM pizzaria_recursos WHERE pizzaria_id = ?').run(pizzariaId);
    const ins = db.prepare('INSERT INTO pizzaria_recursos (pizzaria_id, recurso_id) VALUES (?, ?)');
    for (const rid of body.data.recurso_ids) {
      ins.run(pizzariaId, rid);
    }
  });
  tx();
  res.json({ ok: true });
});

// ---------------------------- Histórico ------------------------------------

router.get('/pedidos', (req, res) => {
  const pizzariaId = escopo(res, req);
  if (!pizzariaId) return;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const limite = Math.min(Number(req.query.limite ?? 100) || 100, 500);

  const pedidos = status
    ? db
        .prepare('SELECT * FROM pedidos WHERE pizzaria_id = ? AND status = ? ORDER BY criado_em DESC LIMIT ?')
        .all(pizzariaId, status, limite)
    : db
        .prepare('SELECT * FROM pedidos WHERE pizzaria_id = ? ORDER BY criado_em DESC LIMIT ?')
        .all(pizzariaId, limite);
  res.json({ pedidos });
});

export default router;
