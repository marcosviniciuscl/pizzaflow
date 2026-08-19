import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { db } from './database.js';

// ---------------------------------------------------------------------------
// Dados de demonstração — criados apenas quando o banco está vazio.
//
// Credenciais demo:
//   root@demo.com        / 123456   (acesso total)
//   admin@roma.com       / 123456   (admin da Roma Pizza)
//   admin@napoli.com     / 123456   (admin da Napoli Trattoria)
//   staff@roma.com       / 123456   (funcionário da Roma Pizza)
// ---------------------------------------------------------------------------

function hashSenha(senha: string): string {
  return bcrypt.hashSync(senha, 10);
}

function criarCodigoPedido(): string {
  return `PZ-${nanoid(6).toUpperCase()}`;
}

export function seed() {
  const root = db
    .prepare('SELECT id FROM usuarios WHERE email = ?')
    .get('root@demo.com');
  if (root) return;

  console.log('[seed] Criando dados de demonstração…');

  const tx = db.transaction(() => {
    // ---- Recursos disponíveis no catálogo global ----
    const recursos = [
      ['entrega', 'Delivery', 'Entrega em domicílio', '🛵'],
      ['retirada', 'Retirada no balcão', 'Cliente busca o pedido', '🛍️'],
      ['pix', 'Pagamento via Pix', 'Pix na entrega ou retirada', '💠'],
      ['cartao', 'Cartão de crédito/débito', 'Pagamento com cartão', '💳'],
      ['fidelidade', 'Programa de fidelidade', 'Pontos por pedido', '⭐'],
      ['promocoes', 'Promoções e combos', 'Ofertas especiais no cardápio', '🔥'],
    ] as const;
    const insRecurso = db.prepare(
      'INSERT INTO recursos (chave, nome, descricao, icone) VALUES (?, ?, ?, ?)',
    );
    for (const [chave, nome, descricao, icone] of recursos) {
      insRecurso.run(chave, nome, descricao, icone);
    }

    const recursoId = (chave: string) =>
      (db.prepare('SELECT id FROM recursos WHERE chave = ?').get(chave) as { id: number }).id;

    // ---- Pizzarias ----
    const insPizzaria = db.prepare(
      `INSERT INTO pizzarias (slug, nome, descricao, endereco, telefone, horario, logo_emoji, cor, ativa)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    );
    const roma = insPizzaria.run(
      'roma',
      'Roma Pizza',
      'A verdadeira pizza italiana, assada no forno a lenha. Massa fina e crocante, ingredientes frescos.',
      'Rua das Flores, 123 – Centro',
      '(11) 99999-0001',
      'Ter–Dom, 18h às 23h30',
      '🍕',
      '#e11d48',
    ).lastInsertRowid as number;
    const napoli = insPizzaria.run(
      'napoli',
      'Napoli Trattoria',
      'Tradição napolitana com um toque brasileiro. Pizzas artesanais e sobremesas caseiras.',
      'Av. Paulista, 2000 – Loja 4',
      '(11) 99999-0002',
      'Qui–Dom, 17h às 23h',
      '🇮🇹',
      '#16a34a',
    ).lastInsertRowid as number;

    // Recursos habilitados por pizzaria
    const insPizzariaRecurso = db.prepare(
      'INSERT OR IGNORE INTO pizzaria_recursos (pizzaria_id, recurso_id) VALUES (?, ?)',
    );
    for (const chave of ['entrega', 'retirada', 'pix', 'cartao', 'fidelidade']) {
      insPizzariaRecurso.run(roma, recursoId(chave));
    }
    for (const chave of ['entrega', 'retirada', 'pix', 'promocoes']) {
      insPizzariaRecurso.run(napoli, recursoId(chave));
    }

    // ---- Usuários ----
    const insUsuario = db.prepare(
      `INSERT INTO usuarios (nome, email, senha_hash, papel, pizzaria_id, ativo)
       VALUES (?, ?, ?, ?, ?, 1)`,
    );
    insUsuario.run('Root', 'root@demo.com', hashSenha('123456'), 'root', null);
    insUsuario.run('Carlos Admin', 'admin@roma.com', hashSenha('123456'), 'admin', roma);
    insUsuario.run('Giovanna Admin', 'admin@napoli.com', hashSenha('123456'), 'admin', napoli);
    insUsuario.run('Pedro Cozinha', 'staff@roma.com', hashSenha('123456'), 'staff', roma);

    // ---- Cardápio da Roma Pizza ----
    const insCategoria = db.prepare(
      'INSERT INTO categorias (pizzaria_id, nome, ordem) VALUES (?, ?, ?)',
    );
    const catPizzas = insCategoria.run(roma, 'Pizzas', 1).lastInsertRowid as number;
    const catBebidas = insCategoria.run(roma, 'Bebidas', 2).lastInsertRowid as number;
    const catSobremesas = insCategoria.run(roma, 'Sobremesas', 3).lastInsertRowid as number;

    const insItem = db.prepare(
      `INSERT INTO itens (pizzaria_id, categoria_id, nome, descricao, preco, emoji, disponivel)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
    );
    const insTamanho = db.prepare(
      'INSERT INTO tamanhos (item_id, nome, preco) VALUES (?, ?, ?)',
    );

    const itemPizza = (
      nome: string,
      descricao: string,
      emoji: string,
      precos: [number, number, number],
    ) => {
      const id = insItem.run(roma, catPizzas, nome, descricao, precos[0], emoji).lastInsertRowid as number;
      insTamanho.run(id, 'P', precos[0]);
      insTamanho.run(id, 'M', precos[1]);
      insTamanho.run(id, 'G', precos[2]);
      return id;
    };

    itemPizza('Margherita', 'Molho de tomate, mussarela, manjericão fresco', '🍕', [3200, 4200, 5400]);
    itemPizza('Calabresa', 'Calabresa fatiada, cebola e orégano', '🌶️', [3400, 4400, 5600]);
    itemPizza('Portuguesa', 'Presunto, ovos, cebola, ervilha e azeitona', '🍳', [3600, 4600, 5800]);
    itemPizza('Quatro Queijos', 'Mussarela, gorgonzola, parmesão e catupiry', '🧀', [3800, 4800, 6000]);
    itemPizza('Frango com Catupiry', 'Frango desfiado com catupiry cremoso', '🍗', [3600, 4600, 5800]);
    itemPizza('Pepperoni', 'Fatias generosas de pepperoni e mussarela', '🌭', [3900, 4900, 6200]);

    const itemBebida = (nome: string, descricao: string, emoji: string, preco: number) => {
      const id = insItem.run(roma, catBebidas, nome, descricao, preco, emoji).lastInsertRowid as number;
      return id;
    };
    itemBebida('Coca-Cola 2L', 'Gelada, garrafa 2 litros', '🥤', 1400);
    itemBebida('Guaraná Antarctica 2L', 'Gelado, garrafa 2 litros', '🥤', 1200);
    itemBebida('Suco de Laranja', 'Suco natural 500ml', '🍊', 800);
    itemBebida('Água Mineral', 'Garrafa 500ml', '💧', 400);
    itemBebida('Heineken Lata', 'Lata 350ml', '🍺', 800);

    const itemSobremesa = (nome: string, descricao: string, emoji: string, preco: number) => {
      const id = insItem.run(roma, catSobremesas, nome, descricao, preco, emoji).lastInsertRowid as number;
      return id;
    };
    itemSobremesa('Brownie com Sorvete', 'Brownie quente com bola de sorvete de creme', '🍫', 1600);
    itemSobremesa('Petit Gâteau', 'Bolinho de chocolate com centro cremoso', '🍰', 1800);
    itemSobremesa('Pudim Caseiro', 'Pudim de leite condensado', '🍮', 1000);

    // ---- Cardápio da Napoli ----
    const catNapoli = insCategoria.run(napoli, 'Pizzas', 1).lastInsertRowid as number;
    const catBebNapoli = insCategoria.run(napoli, 'Bebidas', 2).lastInsertRowid as number;
    const itemNapoli = (
      nome: string,
      descricao: string,
      emoji: string,
      preco: number,
      categoria: number,
    ) => insItem.run(napoli, categoria, nome, descricao, preco, emoji).lastInsertRowid as number;
    const marg = itemNapoli('Margherita DOP', 'Mozzarella di bufala e tomate San Marzano', '🍕', 4500, catNapoli);
    insTamanho.run(marg, 'Único', 4500);
    const diavola = itemNapoli('Diavola', 'Salame picante e pimenta calabresa', '🌶️', 4800, catNapoli);
    insTamanho.run(diavola, 'Único', 4800);
    const prosciutto = itemNapoli('Prosciutto e Rúcula', 'Presunto cru e rúcula fresca', '🥓', 5200, catNapoli);
    insTamanho.run(prosciutto, 'Único', 5200);
    itemNapoli('Prosecco', 'Taça 150ml', '🍾', 1800, catBebNapoli);
    itemNapoli('Limonata', 'Limão siciliano 300ml', '🍋', 1000, catBebNapoli);

    // ---- Pedidos de demonstração (Roma Pizza) ----
    const insPedido = db.prepare(
      `INSERT INTO pedidos (codigo, pizzaria_id, cliente_nome, cliente_telefone, tipo, endereco, status, total, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insPedidoItem = db.prepare(
      `INSERT INTO pedido_itens (pedido_id, item_nome, tamanho_nome, emoji, quantidade, preco_unitario, observacao)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );

    const pedido = (
      cliente: string,
      fone: string,
      tipo: string,
      endereco: string,
      status: string,
      minutosAtras: number,
      itens: Array<[string, string | null, string, number, number, string]>,
    ) => {
      const criadoEm = new Date(Date.now() - minutosAtras * 60_000)
        .toISOString()
        .replace('T', ' ')
        .slice(0, 19);
      const total = itens.reduce((s, [, , , qtd, preco]) => s + qtd * preco, 0);
      const pid = insPedido.run(
        criarCodigoPedido(),
        roma,
        cliente,
        fone,
        tipo,
        endereco,
        status,
        total,
        criadoEm,
      ).lastInsertRowid as number;
      for (const [nome, tam, emoji, qtd, preco, obs] of itens) {
        insPedidoItem.run(pid, nome, tam, emoji, qtd, preco, obs);
      }
    };

    pedido('Ana Souza', '(11) 98888-1111', 'entrega', 'Rua A, 100 – Centro', 'pendente', 4, [
      ['Calabresa', 'G', '🌶️', 1, 5600, 'Bem assada'],
      ['Coca-Cola 2L', null, '🥤', 1, 1400, ''],
    ]);
    pedido('Bruno Lima', '(11) 98888-2222', 'retirada', '', 'pendente', 8, [
      ['Margherita', 'M', '🍕', 2, 4200, ''],
    ]);
    pedido('Carla Mendes', '(11) 98888-3333', 'entrega', 'Rua B, 250 – Jardins', 'aceito', 15, [
      ['Quatro Queijos', 'G', '🧀', 1, 6000, ''],
      ['Portuguesa', 'M', '🍳', 1, 4600, ''],
      ['Heineken Lata', null, '🍺', 2, 800, ''],
    ]);
    pedido('Diego Rocha', '(11) 98888-4444', 'retirada', '', 'preparando', 22, [
      ['Frango com Catupiry', 'P', '🍗', 1, 3600, ''],
      ['Suco de Laranja', null, '🍊', 1, 800, ''],
    ]);
    pedido('Elisa Prado', '(11) 98888-5555', 'entrega', 'Rua C, 30 – Moema', 'pronto', 30, [
      ['Pepperoni', 'G', '🌭', 1, 6200, 'Sem cebola'],
      ['Guaraná Antarctica 2L', null, '🥤', 1, 1200, ''],
    ]);
    pedido('Fábio Nunes', '(11) 98888-6666', 'entrega', 'Rua D, 77 – Vila Nova', 'entregue', 70, [
      ['Margherita', 'G', '🍕', 1, 5400, ''],
      ['Brownie com Sorvete', null, '🍫', 2, 1600, ''],
    ]);
    pedido('Gustavo Reis', '(11) 98888-7777', 'retirada', '', 'cancelado', 55, [
      ['Calabresa', 'M', '🌶️', 1, 4400, ''],
    ]);
  });

  tx();
  console.log('[seed] Pronto! Acesse com root@demo.com / 123456');
}
