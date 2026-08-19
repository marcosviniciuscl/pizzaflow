<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ChevronDown } from '@lucide/vue';
import { admin } from '@/api';
import { formatarDataHora, formatarPreco, STATUS_LABEL } from '@/utils/format';
import BadgeStatus from '@/components/BadgeStatus.vue';
import type { Pedido } from '@/types';

const pedidos = ref<Pedido[]>([]);
const filtro = ref<string>('todos');
const expandido = ref<number | null>(null);
const erro = ref('');

const OPCOES: Array<{ valor: string; label: string }> = [
  { valor: 'todos', label: 'Todos os status' },
  ...Object.entries(STATUS_LABEL).map(([valor, label]) => ({ valor, label })),
];

async function carregar() {
  try {
    pedidos.value = await admin.pedidos(filtro.value === 'todos' ? undefined : { status: filtro.value });
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao carregar pedidos.';
  }
}
onMounted(carregar);

function resumo(p: Pedido): string {
  return p.itens.map((i) => `${i.quantidade}× ${i.item_nome}`).join(', ');
}
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h3 class="font-black text-stone-800">Histórico de pedidos</h3>
      <select
        v-model="filtro"
        class="rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-bold text-stone-600 outline-none focus:border-tomate"
        @change="carregar"
      >
        <option v-for="o in OPCOES" :key="o.valor" :value="o.valor">{{ o.label }}</option>
      </select>
    </div>

    <p v-if="erro" class="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{{ erro }}</p>

    <div class="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm">
      <div v-if="pedidos.length === 0" class="p-10 text-center text-sm font-bold text-stone-300">
        Nenhum pedido encontrado
      </div>
      <div v-for="p in pedidos" :key="p.id" class="border-b border-stone-100 last:border-0">
        <button class="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-stone-50/70" @click="expandido = expandido === p.id ? null : p.id">
          <span class="w-24 shrink-0 font-black text-stone-700">{{ p.codigo }}</span>
          <span class="hidden w-32 shrink-0 truncate text-sm font-bold text-stone-600 sm:block">{{ p.cliente_nome }}</span>
          <span class="hidden flex-1 truncate text-xs text-stone-400 md:block">{{ resumo(p) }}</span>
          <BadgeStatus :status="p.status" />
          <span class="hidden w-24 shrink-0 text-right text-sm font-black text-stone-700 sm:block">{{ formatarPreco(p.total) }}</span>
          <span class="hidden w-28 shrink-0 text-right text-xs text-stone-400 lg:block">{{ formatarDataHora(p.criado_em) }}</span>
          <ChevronDown class="size-4 shrink-0 text-stone-300 transition" :class="expandido === p.id ? 'rotate-180' : ''" />
        </button>
        <div v-if="expandido === p.id" class="border-t border-stone-100 bg-stone-50/50 px-5 py-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <p class="text-xs font-black uppercase tracking-wide text-stone-400">Cliente</p>
              <p class="mt-1 text-sm font-bold text-stone-700">{{ p.cliente_nome }} · {{ p.cliente_telefone }}</p>
              <p class="mt-1 text-xs text-stone-500">
                {{ p.tipo === 'entrega' ? '🛵 Entrega' : '🛍️ Retirada' }}
                <span v-if="p.tipo === 'entrega' && p.endereco"> — {{ p.endereco }}</span>
              </p>
            </div>
            <div>
              <p class="text-xs font-black uppercase tracking-wide text-stone-400">Itens</p>
              <ul class="mt-1 space-y-0.5 text-sm text-stone-600">
                <li v-for="(item, i) in p.itens" :key="i">
                  {{ item.quantidade }}× {{ item.emoji }} {{ item.item_nome }}
                  <span v-if="item.tamanho_nome" class="text-stone-400">({{ item.tamanho_nome }})</span>
                  <span class="text-stone-400">— {{ formatarPreco(item.preco_unitario * item.quantidade) }}</span>
                  <span v-if="item.observacao" class="block text-xs text-stone-400">Obs: {{ item.observacao }}</span>
                </li>
              </ul>
              <p class="mt-2 text-sm font-black text-stone-700">Total: {{ formatarPreco(p.total) }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
