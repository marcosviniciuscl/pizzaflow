<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Save } from '@lucide/vue';
import { admin } from '@/api';
import type { Pizzaria } from '@/types';
import Campo from '@/components/Campo.vue';

const pizzaria = ref<Pizzaria | null>(null);
const form = ref({
  nome: '',
  descricao: '',
  endereco: '',
  telefone: '',
  horario: '',
  logo_emoji: '🍕',
  cor: '#e11d48',
});
const erro = ref('');
const aviso = ref('');
const salvando = ref(false);

onMounted(async () => {
  try {
    const dados = await admin.config();
    pizzaria.value = dados.pizzaria;
    form.value = {
      nome: dados.pizzaria.nome,
      descricao: dados.pizzaria.descricao,
      endereco: dados.pizzaria.endereco,
      telefone: dados.pizzaria.telefone,
      horario: dados.pizzaria.horario,
      logo_emoji: dados.pizzaria.logo_emoji,
      cor: dados.pizzaria.cor,
    };
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao carregar configurações.';
  }
});

async function salvar() {
  erro.value = '';
  if (form.value.nome.trim().length < 2) {
    erro.value = 'Informe o nome da pizzaria.';
    return;
  }
  salvando.value = true;
  try {
    await admin.salvarConfig({
      nome: form.value.nome.trim(),
      descricao: form.value.descricao.trim(),
      endereco: form.value.endereco.trim(),
      telefone: form.value.telefone.trim(),
      horario: form.value.horario.trim(),
      logo_emoji: form.value.logo_emoji.trim() || '🍕',
      cor: form.value.cor,
    });
    aviso.value = 'Configurações salvas!';
    setTimeout(() => (aviso.value = ''), 2500);
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível salvar.';
  } finally {
    salvando.value = false;
  }
}
</script>

<template>
  <div>
    <h3 class="mb-1 font-black text-stone-800">Configurações da pizzaria</h3>
    <p class="mb-5 text-sm text-stone-500">Estas informações aparecem na loja online.</p>

    <p v-if="erro" class="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{{ erro }}</p>
    <p v-if="aviso" class="mb-4 rounded-2xl bg-green-50 p-4 text-sm font-bold text-green-600">{{ aviso }}</p>

    <div class="max-w-2xl rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm">
      <div class="mb-5 flex items-center gap-4">
        <span class="grid size-16 place-items-center rounded-2xl bg-orange-50 text-4xl">{{ form.logo_emoji || '🍕' }}</span>
        <div>
          <p class="text-sm text-stone-400">Pré-visualização</p>
          <p class="text-lg font-black" :style="{ color: form.cor }">{{ form.nome || 'Sua pizzaria' }}</p>
        </div>
      </div>

      <div class="space-y-4">
        <div class="grid grid-cols-[100px_1fr] gap-3">
          <Campo v-model="form.logo_emoji" label="Emoji" :maxlength="8" />
          <Campo v-model="form.nome" label="Nome da pizzaria" required />
        </div>
        <Campo v-model="form.descricao" label="Descrição" textarea :maxlength="500" />
        <Campo v-model="form.endereco" label="Endereço" />
        <div class="grid grid-cols-2 gap-3">
          <Campo v-model="form.telefone" label="Telefone" />
          <Campo v-model="form.horario" label="Horário de funcionamento" placeholder="Ter–Dom, 18h às 23h" />
        </div>
        <label class="block">
          <span class="mb-1.5 block text-sm font-bold text-stone-600">Cor da marca</span>
          <div class="flex items-center gap-3">
            <input v-model="form.cor" type="color" class="h-11 w-16 cursor-pointer rounded-xl border border-stone-200 bg-white p-1" />
            <input
              v-model="form.cor"
              class="w-32 rounded-xl border border-stone-200 px-3 py-2 text-sm font-bold uppercase outline-none focus:border-tomate"
            />
          </div>
        </label>
      </div>

      <button
        :disabled="salvando"
        class="mt-6 flex items-center gap-2 rounded-2xl bg-tomate px-6 py-3 font-black text-white shadow-lg transition hover:bg-tomate-escuro disabled:opacity-60"
        @click="salvar"
      >
        <Save class="size-5" /> {{ salvando ? 'Salvando…' : 'Salvar alterações' }}
      </button>
    </div>
  </div>
</template>
