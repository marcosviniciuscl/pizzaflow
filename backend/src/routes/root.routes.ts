import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '../db/database.js';
import { requireAuth, requirePapel } from '../middleware/auth.js';

const router = Router();

// ---------------------------------------------------------------------------
// Painel do ROOT — acesso total: pizzarias, usuários e catálogo de recursos.
// ---------------------------------------------------------------------------

const pizzariaSchema = z.object({
  slug: z.string().min(2, 'Slug muito curto.').max(40).regex(/^[a-z0-9-]+$/, 'Slug: apenas letras minúsculas, números e hífens.'),
  nome: z.string().min(2, 'Informe o nome.'),
  descricao: z.string().max(500).optional().default(''),
  endereco: z.string().max(200).optional().default(''),
  telefone: z.string().max(30).optional().default(''),
  horario: z.string().max(80).optional().default(''),
  logo_emoji: z.string().max(8).optional().default('🍕'),
  cor: z.string().max(20).optional().default('#e11d48'),
  ativa: z.boolean().optional().default(true),
});

const usuarioSchema = z.object({
  nome: z.string().min(2, 'Informe o nome.'),
  email: z.string().email('E-mail inválido.'),
  senha: z.string().min(6, 'A senha precisa de ao menos 6 caracteres.'),
  papel: z.enum(['root', 'admin', 'staff', 'cliente']),
  pizzaria_id: z.number().int().positive().nullable().optional(),
  ativo: z.boolean().optional().default(true),
});

const recursoSchema = z.object({
  chave: z.string().min(2).max(40).regex(/^[a-z0-9-_]+$/),
  nome: z.string().min(2, 'Informe o nome.'),
  descricao: z.string().max(200).optional().default(''),
  icone: z.string().max(8).optional().default('⭐'),
});

function semSenha(u: Record<string, unknown>) {
  const { senha_hash: _ignorado, ...resto } = u;
  return resto;
}

// ----------------------------- Pizzarias -----------------------------------

router.get('/pizzarias', requireAuth, requirePapel('root'), (_req, res) => {
  const pizzarias = db
    .prepare(
      `SELECT p.*,
         (SELECT COUNT(*) FROM usuarios u WHERE u.pizzaria_id = p.id AND u.ativo = 1) AS usuarios_ativos,
         (SELECT COUNT(*) FROM pedidos o WHERE o.pizzaria_id = p.id) AS total_pedidos
       FROM pizzarias p ORDER BY p.nome`,
    )
    .all() as Array<Record<string, unknown>>;
  res.json({ pizzarias: pizzarias.map(semSenha) });
});

router.post('/pizzarias', requireAuth, requirePapel('root'), (req, res) => {
  const body = pizzariaSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const d = body.data;
  const existe = db.prepare('SELECT id FROM pizzarias WHERE slug = ?').get(d.slug);
  if (existe) {
    res.status(409).json({ erro: 'Já existe uma pizzaria com este slug.' });
    return;
  }
  const r = db
    .prepare(
      `INSERT INTO pizzarias (slug, nome, descricao, endereco, telefone, horario, logo_emoji, cor, ativa)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(d.slug, d.nome, d.descricao, d.endereco, d.telefone, d.horario, d.logo_emoji, d.cor, d.ativa ? 1 : 0);
  res.status(201).json({ pizzaria: { id: r.lastInsertRowid, ...d } });
});

router.patch('/pizzarias/:id', requireAuth, requirePapel('root'), (req, res) => {
  const body = pizzariaSchema.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const id = Number(req.params.id);
  const existente = db.prepare('SELECT * FROM pizzarias WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existente) {
    res.status(404).json({ erro: 'Pizzaria não encontrada.' });
    return;
  }
  const d = body.data;
  if (d.slug && d.slug !== existente.slug) {
    const conflito = db.prepare('SELECT id FROM pizzarias WHERE slug = ? AND id != ?').get(d.slug, id);
    if (conflito) {
      res.status(409).json({ erro: 'Já existe uma pizzaria com este slug.' });
      return;
    }
  }
  const campos: string[] = [];
  const valores: unknown[] = [];
  for (const chave of ['slug', 'nome', 'descricao', 'endereco', 'telefone', 'horario', 'logo_emoji', 'cor'] as const) {
    if (d[chave] !== undefined) {
      campos.push(`${chave} = ?`);
      valores.push(d[chave]);
    }
  }
  if (d.ativa !== undefined) {
    campos.push('ativa = ?');
    valores.push(d.ativa ? 1 : 0);
  }
  if (campos.length === 0) {
    res.json({ ok: true });
    return;
  }
  valores.push(id);
  db.prepare(`UPDATE pizzarias SET ${campos.join(', ')} WHERE id = ?`).run(...valores);
  res.json({ ok: true, id });
});

router.delete('/pizzarias/:id', requireAuth, requirePapel('root'), (req, res) => {
  const id = Number(req.params.id);
  const r = db.prepare('DELETE FROM pizzarias WHERE id = ?').run(id);
  if (r.changes === 0) {
    res.status(404).json({ erro: 'Pizzaria não encontrada.' });
    return;
  }
  res.json({ ok: true });
});

// ----------------------------- Usuários ------------------------------------

router.get('/usuarios', requireAuth, requirePapel('root'), (_req, res) => {
  const usuarios = db
    .prepare(
      `SELECT u.id, u.nome, u.email, u.papel, u.pizzaria_id, u.ativo, u.criado_em,
              p.nome AS pizzaria_nome
       FROM usuarios u LEFT JOIN pizzarias p ON p.id = u.pizzaria_id
       ORDER BY u.criado_em DESC`,
    )
    .all();
  res.json({ usuarios });
});

router.post('/usuarios', requireAuth, requirePapel('root'), (req, res) => {
  const body = usuarioSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const d = body.data;
  if (d.papel !== 'root' && !d.pizzaria_id) {
    res.status(400).json({ erro: 'Usuários não-root precisam de uma pizzaria.' });
    return;
  }
  const existe = db.prepare('SELECT id FROM usuarios WHERE email = ?').get(d.email.toLowerCase().trim());
  if (existe) {
    res.status(409).json({ erro: 'Já existe um usuário com este e-mail.' });
    return;
  }
  const r = db
    .prepare(
      `INSERT INTO usuarios (nome, email, senha_hash, papel, pizzaria_id, ativo)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(d.nome, d.email.toLowerCase().trim(), bcrypt.hashSync(d.senha, 10), d.papel, d.pizzaria_id ?? null, d.ativo ? 1 : 0);
  res.status(201).json({ ok: true, id: r.lastInsertRowid });
});

router.patch('/usuarios/:id', requireAuth, requirePapel('root'), (req, res) => {
  const id = Number(req.params.id);
  const body = usuarioSchema.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const existente = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id) as
    | { id: number; papel: string; email: string }
    | undefined;
  if (!existente) {
    res.status(404).json({ erro: 'Usuário não encontrado.' });
    return;
  }
  const d = body.data;
  const campos: string[] = [];
  const valores: unknown[] = [];
  if (d.nome !== undefined) {
    campos.push('nome = ?');
    valores.push(d.nome);
  }
  if (d.email !== undefined) {
    campos.push('email = ?');
    valores.push(d.email.toLowerCase().trim());
  }
  if (d.senha !== undefined) {
    campos.push('senha_hash = ?');
    valores.push(bcrypt.hashSync(d.senha, 10));
  }
  if (d.papel !== undefined) {
    campos.push('papel = ?');
    valores.push(d.papel);
  }
  if (d.pizzaria_id !== undefined) {
    campos.push('pizzaria_id = ?');
    valores.push(d.pizzaria_id);
  }
  if (d.ativo !== undefined) {
    campos.push('ativo = ?');
    valores.push(d.ativo ? 1 : 0);
  }
  if (campos.length === 0) {
    res.json({ ok: true });
    return;
  }
  valores.push(id);
  db.prepare(`UPDATE usuarios SET ${campos.join(', ')} WHERE id = ?`).run(...valores);
  res.json({ ok: true, id });
});

router.delete('/usuarios/:id', requireAuth, requirePapel('root'), (req, res) => {
  const id = Number(req.params.id);
  if (id === req.usuario!.id) {
    res.status(400).json({ erro: 'Você não pode remover o próprio usuário.' });
    return;
  }
  const r = db.prepare('DELETE FROM usuarios WHERE id = ?').run(id);
  if (r.changes === 0) {
    res.status(404).json({ erro: 'Usuário não encontrado.' });
    return;
  }
  res.json({ ok: true });
});

// ----------------------------- Recursos ------------------------------------

router.get('/recursos', requireAuth, requirePapel('root'), (_req, res) => {
  const recursos = db
    .prepare(
      `SELECT r.*, (SELECT COUNT(*) FROM pizzaria_recursos pr WHERE pr.recurso_id = r.id) AS pizzarias_ativas
       FROM recursos r ORDER BY r.nome`,
    )
    .all();
  res.json({ recursos });
});

router.post('/recursos', requireAuth, requirePapel('root'), (req, res) => {
  const body = recursoSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const d = body.data;
  const r = db
    .prepare('INSERT INTO recursos (chave, nome, descricao, icone) VALUES (?, ?, ?, ?)')
    .run(d.chave, d.nome, d.descricao, d.icone);
  res.status(201).json({ ok: true, id: r.lastInsertRowid });
});

router.patch('/recursos/:id', requireAuth, requirePapel('root'), (req, res) => {
  const id = Number(req.params.id);
  const body = recursoSchema.partial().safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const d = body.data;
  const campos: string[] = [];
  const valores: unknown[] = [];
  for (const chave of ['chave', 'nome', 'descricao', 'icone'] as const) {
    if (d[chave] !== undefined) {
      campos.push(`${chave} = ?`);
      valores.push(d[chave]);
    }
  }
  if (campos.length === 0) {
    res.json({ ok: true });
    return;
  }
  valores.push(id);
  db.prepare(`UPDATE recursos SET ${campos.join(', ')} WHERE id = ?`).run(...valores);
  res.json({ ok: true, id });
});

router.delete('/recursos/:id', requireAuth, requirePapel('root'), (req, res) => {
  const r = db.prepare('DELETE FROM recursos WHERE id = ?').run(Number(req.params.id));
  if (r.changes === 0) {
    res.status(404).json({ erro: 'Recurso não encontrado.' });
    return;
  }
  res.json({ ok: true });
});

export default router;
