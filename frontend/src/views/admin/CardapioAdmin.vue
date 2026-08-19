<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Pencil, Plus, Trash2, X } from '@lucide/vue';
import { admin } from '@/api';
import { formatarPreco } from '@/utils/format';
import type { Categoria, ItemCardapio } from '@/types';
import BaseModal from '@/components/BaseModal.vue';
import Campo from '@/components/Campo.vue';

const categorias = ref<Categoria[]>([]);
const itens = ref<ItemCardapio[]>([]);
const filtroCategoria = ref<number | 'todas'>('todas');
const erro = ref('');
const aviso = ref('');

const novaCategoria = ref('');
const modalItem = ref(false);
const salvando = ref(false);

interface FormItem {
  id: number | null;
  categoria_id: number | null;
  nome: string;
  descricao: string;
  emoji: string;
  preco: string;
  disponivel: boolean;
  tamanhos: Array<{ id: number | null; nome: string; preco: string }>;
}

const form = ref<FormItem>({
  id: null,
  categoria_id: null,
  nome: '',
  descricao: '',
  emoji: '🍕',
  preco: '',
  disponivel: true,
  tamanhos: [],
});

async function carregar() {
  try {
    [categorias.value, itens.value] = await Promise.all([admin.categorias(), admin.itens()]);
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao carregar o cardápio.';
  }
}
onMounted(carregar);

function avisar(msg: string) {
  aviso.value = msg;
  setTimeout(() => (aviso.value = ''), 2500);
}

async function adicionarCategoria() {
  const nome = novaCategoria.value.trim();
  if (!nome) return;
  try {
    await admin.criarCategoria({ nome, ordem: categorias.value.length });
    novaCategoria.value = '';
    await carregar();
    avisar('Categoria criada!');
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Erro.';
  }
}

async function renomearCategoria(cat: Categoria) {
  const nome = window.prompt('Novo nome da categoria:', cat.nome);
  if (!nome || nome.trim() === cat.nome) return;
  try {
    await admin.editarCategoria(cat.id, { nome: nome.trim() });
    await carregar();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Erro.';
  }
}

async function excluirCategoria(cat: Categoria) {
  if (!window.confirm(`Excluir a categoria "${cat.nome}"? Os itens dela ficam sem categoria.`)) return;
  try {
    await admin.excluirCategoria(cat.id);
    await carregar();
    avisar('Categoria excluída.');
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Erro.';
  }
}

function abrirNovoItem() {
  form.value = {
    id: null,
    categoria_id: filtroCategoria.value === 'todas' ? (categorias.value[0]?.id ?? null) : filtroCategoria.value,
    nome: '',
    descricao: '',
    emoji: '🍕',
    preco: '',
    disponivel: true,
    tamanhos: [],
  };
  modalItem.value = true;
}

function abrirEdicao(item: ItemCardapio) {
  form.value = {
    id: item.id,
    categoria_id: item.categoria_id,
    nome: item.nome,
    descricao: item.descricao,
    emoji: item.emoji,
    preco: (item.preco / 100).toString().replace('.', ','),
    disponivel: !!item.disponivel,
    tamanhos: item.tamanhos.map((t) => ({
      id: t.id,
      nome: t.nome,
      preco: (t.preco / 100).toString().replace('.', ','),
    })),
  };
  modalItem.value = true;
}

function adicionarLinhaTamanho() {
  form.value.tamanhos.push({ id: null, nome: '', preco: '' });
}
function removerTamanho(index: number) {
  form.value.tamanhos.splice(index, 1);
}

function parseCentavos(valor: string): number | null {
  const n = Number(valor.replace('.', '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}

async function salvarItem() {
  erro.value = '';
  if (form.value.nome.trim().length < 1) {
    erro.value = 'Informe o nome do item.';
    return;
  }
  const temTamanhos = form.value.tamanhos.length > 0;
  const precoBase = parseCentavos(form.value.preco);
  if (!temTamanhos && !precoBase) {
    erro.value = 'Informe o preço (ou adicione tamanhos).';
    return;
  }
  salvando.value = true;
  try {
    const dados = {
      nome: form.value.nome.trim(),
      descricao: form.value.descricao.trim(),
      emoji: form.value.emoji.trim() || '🍕',
      preco: precoBase ?? 0,
      disponivel: form.value.disponivel,
      categoria_id: form.value.categoria_id,
    };

    let itemId: number;
    if (form.value.id) {
      await admin.editarItem(form.value.id, dados);
      itemId = form.value.id;
    } else {
      const r = await admin.criarItem(dados);
      itemId = (r.data as { id: number }).id;
    }

    // Sincroniza tamanhos (cria/atualiza/exclui por diff)
    const atuais = itens.value.find((i) => i.id === itemId)?.tamanhos ?? [];
    const novosIds: number[] = [];
    for (const t of form.value.tamanhos) {
      const preco = parseCentavos(t.preco);
      if (!t.nome.trim() || !preco) continue;
      if (t.id && atuais.some((a) => a.id === t.id)) {
        await admin.editarTamanho(t.id, { nome: t.nome.trim(), preco });
      } else {
        const r = await admin.criarTamanho(itemId, { nome: t.nome.trim(), preco });
        novosIds.push((r.data as { id: number }).id);
      }
    }
    // ids que existiam mas não estão mais no form → excluir
    const idsForm = form.value.tamanhos.map((t) => t.id).filter((x): x is number => x !== null);
    for (const t of atuais) {
      if (!idsForm.includes(t.id)) await admin.excluirTamanho(t.id);
    }
    void novosIds;

    modalItem.value = false;
    await carregar();
    avisar(form.value.id ? 'Item atualizado!' : 'Item criado!');
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível salvar.';
  } finally {
    salvando.value = false;
  }
}

async function excluirItem(item: ItemCardapio) {
  if (!window.confirm(`Excluir "${item.nome}" do cardápio?`)) return;
  try {
    await admin.excluirItem(item.id);
    await carregar();
    avisar('Item excluído.');
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Erro.';
  }
}

async function alternarDisponivel(item: ItemCardapio) {
  await admin.editarItem(item.id, { disponivel: !item.disponivel });
  await carregar();
}

const itensFiltrados = () =>
  filtroCategoria.value === 'todas'
    ? itens.value
    : itens.value.filter((i) => i.categoria_id === filtroCategoria.value);
</script>

<template>
  <div>
    <p v-if="erro" class="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{{ erro }}</p>
    <p v-if="aviso" class="mb-4 rounded-2xl bg-green-50 p-4 text-sm font-bold text-green-600">{{ aviso }}</p>

    <div class="grid gap-6 lg:grid-cols-4">
      <!-- Categorias -->
      <div class="rounded-3xl border border-stone-200/80 bg-white p-5 shadow-sm lg:col-span-1">
        <h3 class="mb-3 font-black text-stone-800">Categorias</h3>
        <div class="space-y-2">
          <button
            v-for="cat in categorias"
            :key="cat.id"
            class="group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-bold transition"
            :class="filtroCategoria === cat.id ? 'bg-tomate text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'"
            @click="filtroCategoria = filtroCategoria === cat.id ? 'todas' : cat.id"
          >
            <span class="truncate">{{ cat.nome }}</span>
            <span class="flex shrink-0 gap-1 opacity-0 transition group-hover:opacity-100">
              <button
                class="grid size-6 place-items-center rounded-md"
                :class="filtroCategoria === cat.id ? 'bg-white/20 text-white' : 'bg-white text-stone-400'"
                @click.stop="renomearCategoria(cat)"
              >
                <Pencil class="size-3.5" />
              </button>
              <button
                class="grid size-6 place-items-center rounded-md"
                :class="filtroCategoria === cat.id ? 'bg-white/20 text-white' : 'bg-white text-stone-400'"
                @click.stop="excluirCategoria(cat)"
              >
                <Trash2 class="size-3.5" />
              </button>
            </span>
          </button>
          <button
            v-if="categorias.length === 0"
            class="w-full rounded-xl border-2 border-dashed border-stone-200 p-3 text-xs font-bold text-stone-400"
          >
            Nenhuma categoria ainda
          </button>
        </div>
        <div class="mt-3 flex gap-2">
          <input
            v-model="novaCategoria"
            placeholder="Nova categoria…"
            class="min-w-0 flex-1 rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-tomate"
            @keyup.enter="adicionarCategoria"
          />
          <button class="grid size-9 shrink-0 place-items-center rounded-xl bg-tomate text-white" @click="adicionarCategoria">
            <Plus class="size-4" />
          </button>
        </div>
      </div>

      <!-- Itens -->
      <div class="lg:col-span-3">
        <div class="mb-4 flex items-center justify-between">
          <h3 class="font-black text-stone-800">
            Itens
            <span class="ml-1 text-sm font-bold text-stone-400">({{ itensFiltrados().length }})</span>
          </h3>
          <button
            class="flex items-center gap-2 rounded-xl bg-tomate px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-tomate-escuro"
            @click="abrirNovoItem"
          >
            <Plus class="size-4" /> Novo item
          </button>
        </div>

        <div class="space-y-3">
          <div
            v-for="item in itensFiltrados()"
            :key="item.id"
            class="flex items-center gap-4 rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm"
            :class="!item.disponivel ? 'opacity-50' : ''"
          >
            <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-orange-50 text-2xl">{{ item.emoji }}</span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <p class="truncate font-black text-stone-800">{{ item.nome }}</p>
                <span v-if="!item.disponivel" class="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-black text-stone-400">
                  INDISPONÍVEL
                </span>
              </div>
              <p class="truncate text-xs text-stone-400">
                {{ item.tamanhos.length ? item.tamanhos.map((t) => `${t.nome} ${formatarPreco(t.preco)}`).join(' · ') : formatarPreco(item.preco) }}
              </p>
            </div>
            <button
              class="shrink-0 rounded-xl px-3 py-1.5 text-xs font-black transition"
              :class="item.disponivel ? 'bg-green-50 text-green-600 hover:bg-green-100' : 'bg-stone-100 text-stone-400 hover:bg-stone-200'"
              @click="alternarDisponivel(item)"
            >
              {{ item.disponivel ? 'Disponível' : 'Oculto' }}
            </button>
            <button class="grid size-9 shrink-0 place-items-center rounded-xl bg-stone-100 text-stone-500 transition hover:bg-stone-200" @click="abrirEdicao(item)">
              <Pencil class="size-4" />
            </button>
            <button class="grid size-9 shrink-0 place-items-center rounded-xl bg-red-50 text-red-400 transition hover:bg-red-100" @click="excluirItem(item)">
              <Trash2 class="size-4" />
            </button>
          </div>
          <div v-if="itensFiltrados().length === 0" class="rounded-2xl border-2 border-dashed border-stone-200 p-10 text-center text-sm font-bold text-stone-300">
            Nenhum item nesta categoria
          </div>
        </div>
      </div>
    </div>

    <!-- Modal item -->
    <BaseModal v-if="modalItem" :titulo="form.id ? 'Editar item' : 'Novo item'" @fechar="modalItem = false">
      <div class="space-y-4">
        <div class="grid grid-cols-[80px_1fr] gap-3">
          <Campo v-model="form.emoji" label="Emoji" :maxlength="8" />
          <Campo v-model="form.nome" label="Nome" required />
        </div>
        <Campo v-model="form.descricao" label="Descrição" textarea :maxlength="200" />
        <div class="grid grid-cols-2 gap-3">
          <label class="block">
            <span class="mb-1.5 block text-sm font-bold text-stone-600">Categoria</span>
            <select v-model.number="form.categoria_id" class="w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-tomate">
              <option :value="null">Sem categoria</option>
              <option v-for="c in categorias" :key="c.id" :value="c.id">{{ c.nome }}</option>
            </select>
          </label>
          <Campo v-model="form.preco" label="Preço (R$)" placeholder="Ex.: 39,90" />
        </div>

        <!-- Tamanhos -->
        <div>
          <div class="mb-2 flex items-center justify-between">
            <span class="text-sm font-bold text-stone-600">Tamanhos (opcional)</span>
            <button class="flex items-center gap-1 text-xs font-black text-tomate" @click="adicionarLinhaTamanho">
              <Plus class="size-3.5" /> adicionar
            </button>
          </div>
          <div v-if="form.tamanhos.length" class="space-y-2">
            <div v-for="(t, i) in form.tamanhos" :key="i" class="flex items-center gap-2">
              <input
                v-model="t.nome"
                placeholder="Tamanho (P, M, G…)"
                class="w-28 rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-tomate"
              />
              <input
                v-model="t.preco"
                placeholder="Preço"
                class="min-w-0 flex-1 rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-tomate"
              />
              <button class="grid size-8 shrink-0 place-items-center rounded-lg text-stone-300 hover:bg-red-50 hover:text-red-500" @click="removerTamanho(i)">
                <X class="size-4" />
              </button>
            </div>
          </div>
          <p v-else class="rounded-xl bg-stone-50 p-3 text-xs text-stone-400">
            Sem tamanhos = preço único (ex.: bebidas e sobremesas).
          </p>
        </div>

        <label class="flex cursor-pointer items-center gap-3">
          <button
            class="relative h-6 w-11 rounded-full transition"
            :class="form.disponivel ? 'bg-green-500' : 'bg-stone-300'"
            @click="form.disponivel = !form.disponivel"
          >
            <span class="absolute top-0.5 size-5 rounded-full bg-white shadow transition-all" :class="form.disponivel ? 'left-[22px]' : 'left-0.5'" />
          </button>
          <span class="text-sm font-bold text-stone-600">Disponível no cardápio</span>
        </label>

        <p v-if="erro" class="rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-600">{{ erro }}</p>
      </div>

      <template #footer>
        <button
          :disabled="salvando"
          class="w-full rounded-2xl bg-tomate py-3 font-black text-white shadow-lg transition hover:bg-tomate-escuro disabled:opacity-60"
          @click="salvarItem"
        >
          {{ salvando ? 'Salvando…' : form.id ? 'Salvar alterações' : 'Criar item' }}
        </button>
      </template>
    </BaseModal>
  </div>
</template>
