import http from './http';
import type {
  Categoria,
  ItemCardapio,
  MenuResponse,
  Pedido,
  Pizzaria,
  Recurso,
  StatusPedido,
  Usuario,
} from '@/types';

// ------------------------------- Público ----------------------------------

export const listarPizzarias = async () => {
  const { data } = await http.get<{ pizzarias: Pizzaria[] }>('/public/pizzarias');
  return data.pizzarias;
};

export const getMenu = async (slug: string) => {
  const { data } = await http.get<MenuResponse>(`/public/pizzarias/${slug}/menu`);
  return data;
};

export const criarPedido = async (
  slug: string,
  dados: {
    cliente_nome: string;
    cliente_telefone: string;
    tipo: 'entrega' | 'retirada';
    endereco: string;
    itens: Array<{
      item_id: number;
      tamanho_id?: number | null;
      quantidade: number;
      observacao: string;
    }>;
  },
) => {
  const { data } = await http.post<{ codigo: string; total: number; status: string }>(
    `/public/pizzarias/${slug}/pedidos`,
    dados,
  );
  return data;
};

export const getPedidoPublico = async (codigo: string) => {
  const { data } = await http.get(`/public/pedidos/${codigo}`);
  return data;
};

// -------------------------------- Auth -------------------------------------

export const login = async (email: string, senha: string) => {
  const { data } = await http.post<{ token: string; usuario: Usuario }>('/auth/login', { email, senha });
  return data;
};

export const getMe = async () => {
  const { data } = await http.get<{ usuario: Usuario }>('/auth/me');
  return data.usuario;
};

// ---------------------------- Pedidos (staff) ------------------------------

export const getKanban = async (pizzariaId?: number) => {
  const { data } = await http.get<{ pizzaria: Pizzaria; pedidos: Pedido[] }>('/pedidos/kanban', {
    params: pizzariaId ? { pizzaria_id: pizzariaId } : undefined,
  });
  return data;
};

export const mudarStatusPedido = async (id: number, status: StatusPedido, pizzariaId?: number) => {
  const { data } = await http.patch(`/pedidos/${id}/status`, { status }, {
    params: pizzariaId ? { pizzaria_id: pizzariaId } : undefined,
  });
  return data;
};

/** SSE com Bearer token via fetch (EventSource não envia headers). */
export function streamEventos(
  url: string,
  token: string,
  aoEvento: (tipo: string, dados: unknown) => void,
  aoErro: () => void,
): () => void {
  let parado = false;
  let controller = new AbortController();

  const conectar = async () => {
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error('SSE falhou');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!parado) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocos = buffer.split('\n\n');
        buffer = blocos.pop() ?? '';
        for (const bloco of blocos) {
          let tipo = 'mensagem';
          let dados: unknown = null;
          for (const linha of bloco.split('\n')) {
            if (linha.startsWith('event: ')) tipo = linha.slice(7).trim();
            else if (linha.startsWith('data: ')) {
              try {
                dados = JSON.parse(linha.slice(6));
              } catch {
                /* comentário/ping */
              }
            }
          }
          aoEvento(tipo, dados);
        }
      }
    } catch {
      /* conexão caiu */
    }
    if (!parado) {
      aoErro();
      setTimeout(() => {
        if (!parado) {
          controller = new AbortController();
          void conectar();
        }
      }, 3000);
    }
  };

  void conectar();
  return () => {
    parado = true;
    controller.abort();
  };
}

// -------------------------------- Admin ------------------------------------

export const admin = {
  config: () => http.get('/admin/config').then((r) => r.data),
  salvarConfig: (dados: Record<string, unknown>) => http.patch('/admin/config', dados),

  categorias: () => http.get('/admin/categorias').then((r) => r.data.categorias),
  criarCategoria: (dados: { nome: string; ordem?: number }) => http.post('/admin/categorias', dados),
  editarCategoria: (id: number, dados: { nome?: string; ordem?: number }) =>
    http.patch(`/admin/categorias/${id}`, dados),
  excluirCategoria: (id: number) => http.delete(`/admin/categorias/${id}`),

  itens: async () => {
    const { data } = await http.get<{ itens: ItemCardapio[] }>('/admin/itens');
    return data.itens;
  },
  criarItem: (dados: Record<string, unknown>) => http.post('/admin/itens', dados),
  editarItem: (id: number, dados: Record<string, unknown>) => http.patch(`/admin/itens/${id}`, dados),
  excluirItem: (id: number) => http.delete(`/admin/itens/${id}`),
  criarTamanho: (itemId: number, dados: { nome: string; preco: number }) =>
    http.post(`/admin/itens/${itemId}/tamanhos`, dados),
  editarTamanho: (id: number, dados: { nome?: string; preco?: number }) =>
    http.patch(`/admin/tamanhos/${id}`, dados),
  excluirTamanho: (id: number) => http.delete(`/admin/tamanhos/${id}`),

  usuarios: () => http.get('/admin/usuarios').then((r) => r.data.usuarios),
  criarUsuario: (dados: { nome: string; email: string; senha: string; papel?: string }) =>
    http.post('/admin/usuarios', dados),
  editarUsuario: (id: number, dados: { nome?: string; senha?: string; ativo?: boolean }) =>
    http.patch(`/admin/usuarios/${id}`, dados),
  excluirUsuario: (id: number) => http.delete(`/admin/usuarios/${id}`),

  recursos: async () => {
    const { data } = await http.get<{ recursos: Recurso[] }>('/admin/recursos');
    return data.recursos;
  },
  salvarRecursos: (recurso_ids: number[]) => http.put('/admin/recursos', { recurso_ids }),

  pedidos: (params?: { status?: string; limite?: number }) =>
    http.get('/admin/pedidos', { params }).then((r) => r.data.pedidos),
};

// --------------------------------- Root ------------------------------------

export const root = {
  pizzarias: async () => {
    const { data } = await http.get<{ pizzarias: Pizzaria[] }>('/root/pizzarias');
    return data.pizzarias;
  },
  criarPizzaria: (dados: Record<string, unknown>) => http.post('/root/pizzarias', dados),
  editarPizzaria: (id: number, dados: Record<string, unknown>) => http.patch(`/root/pizzarias/${id}`, dados),
  excluirPizzaria: (id: number) => http.delete(`/root/pizzarias/${id}`),

  usuarios: async () => {
    const { data } = await http.get<{ usuarios: Usuario[] }>('/root/usuarios');
    return data.usuarios;
  },
  criarUsuario: (dados: Record<string, unknown>) => http.post('/root/usuarios', dados),
  editarUsuario: (id: number, dados: Record<string, unknown>) => http.patch(`/root/usuarios/${id}`, dados),
  excluirUsuario: (id: number) => http.delete(`/root/usuarios/${id}`),

  recursos: async () => {
    const { data } = await http.get<{ recursos: Recurso[] }>('/root/recursos');
    return data.recursos;
  },
  criarRecurso: (dados: Record<string, unknown>) => http.post('/root/recursos', dados),
  editarRecurso: (id: number, dados: Record<string, unknown>) => http.patch(`/root/recursos/${id}`, dados),
  excluirRecurso: (id: number) => http.delete(`/root/recursos/${id}`),
};

// Re-export de conveniência para as views
export type { Categoria };
