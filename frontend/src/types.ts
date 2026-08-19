export type Papel = 'root' | 'admin' | 'staff' | 'cliente';

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  papel: Papel;
  pizzaria_id: number | null;
  ativo: boolean;
  criado_em?: string;
  pizzaria_nome?: string;
}

export interface Pizzaria {
  id: number;
  slug: string;
  nome: string;
  descricao: string;
  endereco: string;
  telefone: string;
  horario: string;
  logo_emoji: string;
  cor: string;
  ativa: boolean | number;
  criado_em?: string;
  usuarios_ativos?: number;
  total_pedidos?: number;
}

export interface Recurso {
  id: number;
  chave: string;
  nome: string;
  descricao: string;
  icone: string;
  habilitado?: boolean | number;
  pizzarias_ativas?: number;
}

export interface Tamanho {
  id: number;
  item_id?: number;
  nome: string;
  preco: number;
}

export interface ItemCardapio {
  id: number;
  categoria_id: number | null;
  nome: string;
  descricao: string;
  preco: number;
  emoji: string;
  disponivel: boolean | number;
  tamanhos: Tamanho[];
}

export interface Categoria {
  id: number;
  nome: string;
  ordem: number;
  itens: ItemCardapio[];
}

export interface MenuResponse {
  pizzaria: Pizzaria;
  recursos: Recurso[];
  menu: Categoria[];
  semCategoria: ItemCardapio[];
}

export type StatusPedido = 'pendente' | 'aceito' | 'preparando' | 'pronto' | 'entregue' | 'cancelado';

export interface PedidoItem {
  item_nome: string;
  tamanho_nome: string | null;
  emoji: string;
  quantidade: number;
  preco_unitario: number;
  observacao: string;
}

export interface Pedido {
  id: number;
  codigo: string;
  pizzaria_id: number;
  cliente_nome: string;
  cliente_telefone: string;
  tipo: 'entrega' | 'retirada';
  endereco: string;
  status: StatusPedido;
  total: number;
  criado_em: string;
  atualizado_em: string;
  itens: PedidoItem[];
}

export interface ItemCarrinho {
  item_id: number;
  nome: string;
  emoji: string;
  preco_unitario: number;
  tamanho_id: number | null;
  tamanho_nome: string | null;
  quantidade: number;
  observacao: string;
}
