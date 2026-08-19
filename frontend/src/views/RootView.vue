<script setup lang="ts">
import { ref, watch } from 'vue';
import { Building2, Puzzle, Users } from '@lucide/vue';
import { useAuthStore } from '@/stores/auth';
import PizzariasRoot from './root/PizzariasRoot.vue';
import UsuariosRoot from './root/UsuariosRoot.vue';
import RecursosRoot from './root/RecursosRoot.vue';

const auth = useAuthStore();
const aba = ref<'pizzarias' | 'usuarios' | 'recursos'>('pizzarias');

const ABAS = [
  { id: 'pizzarias' as const, label: 'Pizzarias', icone: Building2 },
  { id: 'usuarios' as const, label: 'Usuários', icone: Users },
  { id: 'recursos' as const, label: 'Recursos', icone: Puzzle },
];

watch(aba, () => window.scrollTo({ top: 0 }));
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8">
    <h1 class="text-2xl font-black text-stone-800">Painel Root</h1>
    <p class="mt-0.5 text-sm text-stone-500">Acesso total — {{ auth.usuario?.nome }}</p>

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
      <PizzariasRoot v-if="aba === 'pizzarias'" />
      <UsuariosRoot v-else-if="aba === 'usuarios'" />
      <RecursosRoot v-else />
    </div>
  </div>
</template>
