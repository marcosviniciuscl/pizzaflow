<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Bike, Check, MapPin, Store } from '@lucide/vue';
import { getPedidoPublico } from '@/api';
import { formatarPreco, formatarDataHora } from '@/utils/format';
import BadgeStatus from '@/components/BadgeStatus.vue';

const route = useRoute();
const codigo = (route.params.codigo as string).toUpperCase();

interface PedidoPublico {
  codigo: string;
  status: string;
  tipo: 'entrega' | 'retirada';
  endereco: string;
  total: number;
  criado_em: string;
  cliente_nome: string;
  pizzaria: { nome: string; slug: string; cor: string; logo_emoji: string };
  itens: Array<{
    item_nome: string;
    tamanho_nome: string | null;
    emoji: string;
    quantidade: number;
    preco_unitario: number;
    observacao: string;
  }>;
}

const pedido = ref<PedidoPublico | null>(null);
const erro = ref('');
let timer: number | undefined;

const etapas = ['pendente', 'aceito', 'preparando', 'pronto', 'entregue'] as const;
const ETAPA_LABEL: Record<string, string> = {
  pendente: 'Recebido',
  aceito: 'Aceito',
  preparando: 'Preparando',
  pronto: 'Pronto para sair',
  entregue: 'Entregue',
};
const ETAPA_DESC: Record<string, string> = {
  pendente: 'Seu pedido chegou até nós',
  aceito: 'A pizzaria confirmou',
  preparando: 'No forno, caprichado',
  pronto: 'Aguardando entrega/retirada',
  entregue: 'Bom apetite! 🎉',
};

const etapaAtual = computed(() => {
  const idx = etapas.indexOf(pedido.value?.status as (typeof etapas)[number]);
  return idx;
});

const cancelado = computed(() => pedido.value?.status === 'cancelado');

async function buscar() {
  try {
    pedido.value = await getPedidoPublico(codigo);
    document.title = `Pedido ${codigo} — PizzaFlow`;
  } catch {
    erro.value = 'Pedido não encontrado. Confira o código.';
  }
}

onMounted(() => {
  buscar();
  timer = window.setInterval(buscar, 4000);
});
onUnmounted(() => window.clearInterval(timer));
</script>

<template>
  <div class="mx-auto max-w-2xl px-4 py-12">
    <div v-if="erro" class="rounded-3xl border border-stone-200 bg-white p-10 text-center">
      <p class="text-5xl">🔍</p>
      <p class="mt-3 font-black text-stone-700">{{ erro }}</p>
      <RouterLink to="/" class="mt-4 inline-block rounded-xl bg-tomate px-5 py-2.5 text-sm font-bold text-white">
        Voltar ao início
      </RouterLink>
    </div>

    <template v-else-if="pedido">
      <div class="text-center">
        <span class="text-5xl">{{ pedido.pizzaria.logo_emoji }}</span>
        <h1 class="mt-3 text-2xl font-black text-stone-800">{{ pedido.pizzaria.nome }}</h1>
        <p class="mt-1 text-stone-500">Pedido <b class="text-stone-700">{{ pedido.codigo }}</b></p>
        <div class="mt-3 flex items-center justify-center gap-2">
          <BadgeStatus :status="pedido.status" />
        </div>
      </div>

      <!-- Banner de cancelamento -->
      <div v-if="cancelado" class="mt-8 rounded-3xl border-2 border-red-200 bg-red-50 p-6 text-center">
        <p class="text-4xl">😢</p>
        <p class="mt-2 text-lg font-black text-red-600">Este pedido foi cancelado</p>
        <p class="text-sm text-red-400">Se você já pagou, o estorno será processado pela pizzaria.</p>
      </div>

      <!-- Timeline de progresso -->
      <div v-else class="mt-10 rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-8">
        <div class="flex items-center">
          <template v-for="(etapa, i) in etapas" :key="etapa">
            <div class="flex flex-col items-center">
              <div
                class="grid size-11 place-items-center rounded-full border-2 transition"
                :class="
                  i < etapaAtual
                    ? 'border-green-500 bg-green-500 text-white'
                    : i === etapaAtual
                      ? 'border-tomate bg-tomate text-white shadow-lg'
                      : 'border-stone-200 bg-white text-stone-300'
                "
              >
                <Check v-if="i < etapaAtual" class="size-5" />
                <span v-else class="text-sm font-black">{{ i + 1 }}</span>
              </div>
              <span
                class="mt-2 hidden text-center text-xs font-bold sm:block"
                :class="i <= etapaAtual ? 'text-stone-800' : 'text-stone-300'"
              >
                {{ ETAPA_LABEL[etapa] }}
              </span>
            </div>
            <div
              v-if="i < etapas.length - 1"
              class="mx-1 h-1 flex-1 rounded-full sm:mx-2"
              :class="i < etapaAtual ? 'bg-green-500' : 'bg-stone-200'"
            />
          </template>
        </div>
        <p class="mt-4 text-center text-sm font-bold text-stone-500">
          {{ ETAPA_DESC[pedido.status] ?? '' }}
        </p>
      </div>

      <!-- Detalhes -->
      <div class="mt-8 grid gap-6 sm:grid-cols-2">
        <div class="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm">
          <h2 class="mb-3 font-black text-stone-800">Itens</h2>
          <div class="space-y-3">
            <div v-for="(item, i) in pedido.itens" :key="i" class="flex items-start gap-3">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-xl">{{ item.emoji }}</span>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-black text-stone-700">
                  {{ item.quantidade }}× {{ item.item_nome }}
                  <span v-if="item.tamanho_nome" class="font-bold text-stone-400">({{ item.tamanho_nome }})</span>
                </p>
                <p v-if="item.observacao" class="text-xs text-stone-400">Obs: {{ item.observacao }}</p>
              </div>
              <span class="shrink-0 text-sm font-black text-stone-600">
                {{ formatarPreco(item.preco_unitario * item.quantidade) }}
              </span>
            </div>
          </div>
          <div class="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
            <span class="font-bold text-stone-500">Total</span>
            <span class="text-xl font-black" :style="{ color: pedido.pizzaria.cor }">{{ formatarPreco(pedido.total) }}</span>
          </div>
        </div>

        <div class="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm">
          <h2 class="mb-3 font-black text-stone-800">Entrega</h2>
          <div class="space-y-3 text-sm text-stone-600">
            <p class="flex items-center gap-2">
              <span class="grid size-9 place-items-center rounded-xl bg-stone-100">
                {{ pedido.tipo === 'entrega' ? '🛵' : '🛍️' }}
              </span>
              {{ pedido.tipo === 'entrega' ? 'Entrega em domicílio' : 'Retirada no balcão' }}
            </p>
            <p v-if="pedido.tipo === 'entrega' && pedido.endereco" class="flex items-center gap-2">
              <MapPin class="size-5 shrink-0 text-stone-400" /> {{ pedido.endereco }}
            </p>
            <p class="flex items-center gap-2">
              <Bike v-if="pedido.tipo === 'entrega'" class="size-5 shrink-0 text-stone-400" />
              <Store v-else class="size-5 shrink-0 text-stone-400" />
              {{ pedido.pizzaria.nome }} — veja o horário de funcionamento
            </p>
            <p class="flex items-center gap-2 text-stone-400">
              Pedido feito em {{ formatarDataHora(pedido.criado_em) }}
            </p>
          </div>
        </div>
      </div>

      <p class="mt-6 text-center text-sm text-stone-400">
        Esta página atualiza sozinha conforme o pedido avança. 🍕
      </p>
    </template>
  </div>
</template>
