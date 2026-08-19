<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { admin } from '@/api';
import type { Recurso } from '@/types';

const recursos = ref<Recurso[]>([]);
const erro = ref('');
const salvando = ref(false);

async function carregar() {
  try {
    recursos.value = await admin.recursos();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao carregar recursos.';
  }
}
onMounted(carregar);

async function alternar(r: Recurso) {
  salvando.value = true;
  try {
    const ids = recursos.value
      .filter((x) => x.habilitado)
      .map((x) => x.id);
    if (r.habilitado) {
      await admin.salvarRecursos(ids.filter((id) => id !== r.id));
    } else {
      await admin.salvarRecursos([...ids, r.id]);
    }
    await carregar();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao salvar.';
  } finally {
    salvando.value = false;
  }
}
</script>

<template>
  <div>
    <h3 class="mb-1 font-black text-stone-800">Recursos da pizzaria</h3>
    <p class="mb-5 text-sm text-stone-500">Ative os recursos que esta pizzaria oferece aos clientes.</p>

    <p v-if="erro" class="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{{ erro }}</p>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div
        v-for="r in recursos"
        :key="r.id"
        class="flex items-start gap-4 rounded-3xl border p-5 shadow-sm transition"
        :class="r.habilitado ? 'border-tomate/30 bg-white' : 'border-stone-200/80 bg-stone-50/60 opacity-70'"
      >
        <span class="grid size-12 shrink-0 place-items-center rounded-2xl bg-orange-50 text-2xl">{{ r.icone }}</span>
        <div class="min-w-0 flex-1">
          <p class="font-black text-stone-800">{{ r.nome }}</p>
          <p class="mt-0.5 text-xs text-stone-400">{{ r.descricao }}</p>
        </div>
        <button
          :disabled="salvando"
          class="relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50"
          :class="r.habilitado ? 'bg-green-500' : 'bg-stone-300'"
          @click="alternar(r)"
        >
          <span class="absolute top-0.5 size-5 rounded-full bg-white shadow transition-all" :class="r.habilitado ? 'left-[22px]' : 'left-0.5'" />
        </button>
      </div>
    </div>
  </div>
</template>
