import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '../db/database.js';
import { assinarToken, requireAuth } from '../middleware/auth.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().email('E-mail inválido.'),
  senha: z.string().min(1, 'Informe a senha.'),
});

function usuarioPublico(u: {
  id: number;
  nome: string;
  email: string;
  papel: string;
  pizzaria_id: number | null;
  ativo: number;
}) {
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    papel: u.papel,
    pizzaria_id: u.pizzaria_id,
    ativo: !!u.ativo,
  };
}

router.post('/login', (req, res) => {
  const body = loginSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ erro: body.error.issues[0]?.message ?? 'Dados inválidos.' });
    return;
  }
  const { email, senha } = body.data;
  const usuario = db
    .prepare('SELECT * FROM usuarios WHERE email = ?')
    .get(email.toLowerCase().trim()) as
    | { id: number; nome: string; email: string; senha_hash: string; papel: string; pizzaria_id: number | null; ativo: number }
    | undefined;

  if (!usuario || !bcrypt.compareSync(senha, usuario.senha_hash)) {
    res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
    return;
  }
  if (!usuario.ativo) {
    res.status(403).json({ erro: 'Usuário desativado. Fale com o administrador.' });
    return;
  }
  const pub = usuarioPublico(usuario);
  const token = assinarToken({ ...pub, papel: pub.papel as 'root' | 'admin' | 'staff' | 'cliente' });
  res.json({ token, usuario: pub });
});

router.get('/me', requireAuth, (req, res) => {
  const u = req.usuario!;
  const linha = db
    .prepare('SELECT * FROM usuarios WHERE id = ?')
    .get(u.id) as { id: number; nome: string; email: string; papel: string; pizzaria_id: number | null; ativo: number } | undefined;
  if (!linha) {
    res.status(401).json({ erro: 'Usuário não encontrado.' });
    return;
  }
  res.json({ usuario: usuarioPublico(linha) });
});

export default router;
