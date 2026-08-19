<script setup lang="ts">
import { ref, watch } from 'vue';
import { BookOpen, ClipboardList, Settings, ShieldCheck, Users } from '@lucide/vue';
import { useAuthStore } from '@/stores/auth';
import CardapioAdmin from './admin/CardapioAdmin.vue';
import PedidosAdmin from './admin/PedidosAdmin.vue';
import EquipeAdmin from './admin/EquipeAdmin.vue';
import RecursosAdmin from './admin/RecursosAdmin.vue';
import ConfigAdmin from './admin/ConfigAdmin.vue';

const auth = useAuthStore();
const aba = ref<'cardapio' | 'pedidos' | 'equipe' | 'recursos' | 'config'>('cardapio');

const ABAS = [
  { id: 'cardapio' as const, label: 'Cardápio', icone: BookOpen },
  { id: 'pedidos' as const, label: 'Pedidos', icone: ClipboardList },
  { id: 'equipe' as const, label: 'Equipe', icone: Users },
  { id: 'recursos' as const, label: 'Recursos', icone: ShieldCheck },
  { id: 'config' as const, label: 'Configurações', icone: Settings },
];

watch(aba, () => window.scrollTo({ top: 0 }));
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8">
    <h1 class="text-2xl font-black text-stone-800">Painel administrativo</h1>
    <p class="mt-0.5 text-sm text-stone-500">
      {{ auth.usuario?.nome }} — {{ auth.usuario?.papel === 'root' ? 'acesso como root (selecione a pizzaria nos dados, se aplicável)' : 'gestão da sua pizzaria' }}
    </p>

    <nav class="kanban-scroll mt-6 flex gap-2 overflow-x-auto border-b border-stone-200 pb-0">
      <button
        v-for="a in ABAS"
        :key="a.id"
        class="flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-black transition"
        :class="aba === a.id ? 'border-tomate text-tomate' : 'border-transparent text-stone-400 hover:text-stone-600'"
        @click="aba = a.id"
      >
        <component :is="a.icone" class="size-4" /> {{ a.label }}
      </button>
    </nav>

    <div class="mt-6">
      <CardapioAdmin v-if="aba === 'cardapio'" />
      <PedidosAdmin v-else-if="aba === 'pedidos'" />
      <EquipeAdmin v-else-if="aba === 'equipe'" />
      <RecursosAdmin v-else-if="aba === 'recursos'" />
      <ConfigAdmin v-else />
    </div>
  </div>
</template>
