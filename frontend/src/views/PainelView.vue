<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { ChevronDown, ChevronLeft, ChevronRight, Plus, RefreshCw, X } from '@lucide/vue';
import { getKanban, mudarStatusPedido, root as rootApi, streamEventos } from '@/api';
import { useAuthStore } from '@/stores/auth';
import { formatarPreco, tempoDecorrido } from '@/utils/format';
import type { Pedido, Pizzaria, StatusPedido } from '@/types';

const auth = useAuthStore();
const token = computed(() => auth.token ?? '');

const pizzarias = ref<Pizzaria[]>([]);
const pizzariaSelecionada = ref<number | null>(null);
const pizzariaInfo = ref<Pizzaria | null>(null);
const pedidos = ref<Pedido[]>([]);
const carregando = ref(true);
const erro = ref('');
const canceladosAbertos = ref(false);
const arrastandoId = ref<number | null>(null);
let pararStream: (() => void) | null = null;

const COLUNAS: Array<{ status: StatusPedido; titulo: string; cor: string; dica: string }> = [
  { status: 'pendente', titulo: 'Pendentes', cor: '#e11d48', dica: 'Aguardando confirmação' },
  { status: 'aceito', titulo: 'Aceitos', cor: '#f59e0b', dica: 'Confirmados' },
  { status: 'preparando', titulo: 'Em preparo', cor: '#ea580c', dica: 'Na cozinha' },
  { status: 'pronto', titulo: 'Prontos', cor: '#2563eb', dica: 'Aguardando entrega/retirada' },
  { status: 'entregue', titulo: 'Entregues', cor: '#16a34a', dica: 'Finalizados' },
];

const ORDEM = COLUNAS.map((c) => c.status);

const porStatus = computed(() => {
  const mapa = new Map<StatusPedido, Pedido[]>();
  for (const c of COLUNAS) mapa.set(c.status, []);
  for (const p of pedidos.value) {
    if (p.status !== 'cancelado') {
      mapa.get(p.status as StatusPedido)?.push(p);
    }
  }
  return mapa;
});

const cancelados = computed(() => pedidos.value.filter((p) => p.status === 'cancelado'));

async function carregarPizzarias() {
  if (auth.usuario?.papel !== 'root') {
    pizzariaSelecionada.value = auth.usuario?.pizzaria_id ?? null;
    return;
  }
  pizzarias.value = await rootApi.pizzarias();
  if (pizzarias.value.length > 0) {
    pizzariaSelecionada.value = pizzarias.value[0]!.id;
  }
}

async function buscarPedidos() {
  if (!pizzariaSelecionada.value) return;
  carregando.value = true;
  erro.value = '';
  try {
    const dados = await getKanban(pizzariaSelecionada.value);
    pedidos.value = dados.pedidos as Pedido[];
    pizzariaInfo.value = dados.pizzaria;
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao carregar pedidos.';
  } finally {
    carregando.value = false;
  }
}

function iniciarStream() {
  pararStream?.();
  if (!pizzariaSelecionada.value) return;
  pararStream = streamEventos(
    `/api/pedidos/eventos?pizzaria_id=${pizzariaSelecionada.value}`,
    token.value,
    (tipo) => {
      if (tipo === 'novo_pedido' || tipo === 'status_pedido') void buscarPedidos();
    },
    () => void buscarPedidos(),
  );
}

onMounted(async () => {
  await carregarPizzarias();
  await buscarPedidos();
  iniciarStream();
});

onUnmounted(() => pararStream?.());

async function mudarStatus(pedido: Pedido, novo: StatusPedido) {
  try {
    await mudarStatusPedido(pedido.id, novo, auth.usuario?.papel === 'root' ? pizzariaSelecionada.value ?? undefined : undefined);
    void buscarPedidos();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao atualizar o pedido.';
  }
}

function podeVoltar(p: Pedido): boolean {
  return ORDEM.indexOf(p.status as StatusPedido) > 0;
}
function podeAvancar(p: Pedido): boolean {
  const idx = ORDEM.indexOf(p.status as StatusPedido);
  return idx !== -1 && idx < ORDEM.length - 1;
}

function onDragStart(p: Pedido) {
  arrastandoId.value = p.id;
}
function onDrop(status: StatusPedido) {
  if (!arrastandoId.value) return;
  const pedido = pedidos.value.find((p) => p.id === arrastandoId.value);
  arrastandoId.value = null;
  if (pedido && pedido.status !== status) void mudarStatus(pedido, status);
}

function resumoItens(p: Pedido): string {
  return p.itens.map((i) => `${i.quantidade}× ${i.item_nome}${i.tamanho_nome ? ` (${i.tamanho_nome})` : ''}`).join(', ');
}
</script>

<template>
  <div class="mx-auto max-w-[1500px] px-4 py-8">
    <!-- Cabeçalho -->
    <div class="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-black text-stone-800">Pedidos em tempo real</h1>
        <p v-if="pizzariaInfo" class="mt-0.5 text-sm text-stone-500">
          {{ pizzariaInfo.logo_emoji }} {{ pizzariaInfo.nome }} — kanban ao vivo
        </p>
      </div>
      <div class="flex items-center gap-3">
        <select
          v-if="auth.usuario?.papel === 'root'"
          v-model.number="pizzariaSelecionada"
          class="rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-bold text-stone-700 outline-none focus:border-tomate"
          @change="buscarPedidos(); iniciarStream()"
        >
          <option v-for="p in pizzarias" :key="p.id" :value="p.id">{{ p.logo_emoji }} {{ p.nome }}</option>
        </select>
        <button
          class="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-bold text-stone-600 transition hover:bg-stone-50"
          @click="buscarPedidos()"
        >
          <RefreshCw class="size-4" /> Atualizar
        </button>
      </div>
    </div>

    <p v-if="erro" class="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{{ erro }}</p>

    <!-- Kanban -->
    <div class="kanban-scroll flex gap-4 overflow-x-auto pb-4">
      <div
        v-for="col in COLUNAS"
        :key="col.status"
        class="flex w-72 shrink-0 flex-col rounded-3xl border border-stone-200/70 bg-stone-100/70"
        @dragover.prevent
        @drop="onDrop(col.status)"
      >
        <div class="flex items-center justify-between px-4 pb-2 pt-4">
          <div class="flex items-center gap-2">
            <span class="size-2.5 rounded-full" :style="{ backgroundColor: col.cor }" />
            <h2 class="font-black text-stone-700">{{ col.titulo }}</h2>
            <span class="rounded-full bg-white px-2 py-0.5 text-xs font-black text-stone-400">
              {{ porStatus.get(col.status)?.length ?? 0 }}
            </span>
          </div>
        </div>
        <p class="px-4 pb-3 text-[11px] font-bold uppercase tracking-wide text-stone-400">{{ col.dica }}</p>

        <div class="flex flex-col gap-3 px-3 pb-3">
          <div
            v-for="p in porStatus.get(col.status)"
            :key="p.id"
            draggable="true"
            class="animar-surgir cursor-grab rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm transition hover:shadow-md active:cursor-grabbing"
            :class="arrastandoId === p.id ? 'opacity-50' : ''"
            @dragstart="onDragStart(p)"
          >
            <div class="flex items-start justify-between gap-2">
              <div>
                <p class="font-black text-stone-800">{{ p.codigo }}</p>
                <p class="text-sm font-bold text-stone-600">{{ p.cliente_nome }}</p>
              </div>
              <span
                class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black uppercase"
                :class="p.tipo === 'entrega' ? 'bg-blue-50 text-blue-600' : 'bg-purple-50 text-purple-600'"
              >
                {{ p.tipo === 'entrega' ? '🛵 entrega' : '🛍️ retirada' }}
              </span>
            </div>

            <p class="mt-2 line-clamp-3 text-xs leading-relaxed text-stone-500">{{ resumoItens(p) }}</p>
            <p v-if="p.tipo === 'entrega' && p.endereco" class="mt-1 truncate text-xs font-bold text-stone-400">
              📍 {{ p.endereco }}
            </p>

            <div class="mt-3 flex items-center justify-between border-t border-stone-100 pt-2.5">
              <span class="text-xs font-bold text-stone-400">{{ tempoDecorrido(p.criado_em) }}</span>
              <span class="text-sm font-black text-stone-800">{{ formatarPreco(p.total) }}</span>
            </div>

            <div class="mt-3 flex items-center gap-1.5">
              <button
                v-if="podeVoltar(p)"
                class="grid size-8 place-items-center rounded-lg bg-stone-100 text-stone-500 transition hover:bg-stone-200"
                title="Voltar"
                @click="mudarStatus(p, ORDEM[ORDEM.indexOf(p.status as StatusPedido) - 1] as StatusPedido)"
              >
                <ChevronLeft class="size-4" />
              </button>
              <button
                v-if="podeAvancar(p)"
                class="grid size-8 place-items-center rounded-lg text-white transition hover:brightness-110"
                :style="{ backgroundColor: col.cor }"
                title="Avançar"
                @click="mudarStatus(p, ORDEM[ORDEM.indexOf(p.status as StatusPedido) + 1] as StatusPedido)"
              >
                <ChevronRight class="size-4" />
              </button>
              <button
                v-if="p.status !== 'entregue' && p.status !== 'cancelado'"
                class="ml-auto grid size-8 place-items-center rounded-lg text-stone-300 transition hover:bg-red-50 hover:text-red-500"
                title="Cancelar pedido"
                @click="mudarStatus(p, 'cancelado')"
              >
                <X class="size-4" />
              </button>
            </div>
          </div>

          <div v-if="(porStatus.get(col.status)?.length ?? 0) === 0" class="rounded-2xl border-2 border-dashed border-stone-200 p-6 text-center text-xs font-bold text-stone-300">
            Nenhum pedido aqui
          </div>
        </div>
      </div>
    </div>

    <!-- Cancelados -->
    <div class="mt-6 overflow-hidden rounded-3xl border border-stone-200/70 bg-white">
      <button class="flex w-full items-center justify-between px-5 py-4 text-left" @click="canceladosAbertos = !canceladosAbertos">
        <span class="flex items-center gap-2 font-black text-stone-600">
          <X class="size-4 text-stone-400" /> Cancelados
          <span class="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-black text-stone-400">{{ cancelados.length }}</span>
        </span>
        <ChevronDown class="size-5 text-stone-400 transition" :class="canceladosAbertos ? 'rotate-180' : ''" />
      </button>
      <div v-if="canceladosAbertos" class="grid gap-3 border-t border-stone-100 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
        <div v-for="p in cancelados" :key="p.id" class="rounded-2xl bg-stone-50 p-4">
          <div class="flex items-center justify-between">
            <p class="font-black text-stone-500 line-through">{{ p.codigo }}</p>
            <span class="text-xs font-bold text-stone-400">{{ tempoDecorrido(p.criado_em) }}</span>
          </div>
          <p class="mt-1 text-sm font-bold text-stone-500">{{ p.cliente_nome }}</p>
          <p class="mt-1 text-xs text-stone-400">{{ resumoItens(p) }}</p>
        </div>
      </div>
    </div>

    <p v-if="!carregando && pedidos.length === 0" class="mt-8 text-center text-stone-400">
      <Plus class="mx-auto mb-2 size-6" />
      Nenhum pedido ainda. Quando um cliente fizer um pedido, ele aparece aqui na hora.
    </p>
  </div>
</template>
