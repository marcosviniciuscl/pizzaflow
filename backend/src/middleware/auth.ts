import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export type Papel = 'root' | 'admin' | 'staff' | 'cliente';

export interface UsuarioAutenticado {
  id: number;
  nome: string;
  email: string;
  papel: Papel;
  pizzaria_id: number | null;
  ativo: boolean;
}

declare module 'express-serve-static-core' {
  interface Request {
    usuario?: UsuarioAutenticado;
  }
}

export function assinarToken(usuario: UsuarioAutenticado): string {
  return jwt.sign(
    {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      papel: usuario.papel,
      pizzaria_id: usuario.pizzaria_id,
    },
    env.jwtSecret,
    { expiresIn: '7d' },
  );
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ erro: 'Não autenticado.' });
    return;
  }
  try {
    const payload = jwt.verify(header.slice(7), env.jwtSecret) as jwt.JwtPayload;
    if (!payload.id || !payload.papel) {
      res.status(401).json({ erro: 'Token inválido.' });
      return;
    }
    req.usuario = {
      id: payload.id as number,
      nome: payload.nome as string,
      email: payload.email as string,
      papel: payload.papel as Papel,
      pizzaria_id: (payload.pizzaria_id as number | null) ?? null,
      ativo: true,
    };
    next();
  } catch {
    res.status(401).json({ erro: 'Sessão expirada. Faça login novamente.' });
  }
}

/** Exige que o usuário tenha um dos papéis informados. */
export function requirePapel(...papeis: Papel[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const u = req.usuario;
    if (!u || !papeis.includes(u.papel)) {
      res.status(403).json({ erro: 'Acesso negado para o seu perfil.' });
      return;
    }
    next();
  };
}

/**
 * Define o escopo de pizzaria da requisição:
 * - staff/admin: sempre a própria pizzaria (não aceitam query param);
 * - root: pode escolher via ?pizzaria_id= (obrigatório quando o dado exige).
 * Retorna null se o root não informou pizzaria_id.
 */
export function escopoPizzaria(req: Request): number | null {
  const u = req.usuario!;
  if (u.papel === 'root') {
    const id = Number(req.query.pizzaria_id ?? req.body?.pizzaria_id ?? '');
    return Number.isInteger(id) && id > 0 ? id : null;
  }
  return u.pizzaria_id;
}

/** Middleware que exige pizzaria no escopo (staff/admin/root com ?pizzaria_id=). */
export function requirePizzaria(req: Request, res: Response, next: NextFunction) {
  const id = escopoPizzaria(req);
  if (!id) {
    res.status(400).json({ erro: 'Informe ?pizzaria_id= (apenas root) ou acesse como admin/staff da pizzaria.' });
    return;
  }
  req.pizzariaId = id;
  next();
}

declare module 'express-serve-static-core' {
  interface Request {
    pizzariaId?: number;
  }
}
