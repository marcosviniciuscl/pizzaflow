<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Pencil, Plus, Trash2 } from '@lucide/vue';
import { root } from '@/api';
import type { Recurso } from '@/types';
import BaseModal from '@/components/BaseModal.vue';
import Campo from '@/components/Campo.vue';

const recursos = ref<Recurso[]>([]);
const erro = ref('');
const aviso = ref('');
const modal = ref(false);
const salvando = ref(false);

const form = ref({ id: null as number | null, chave: '', nome: '', descricao: '', icone: '⭐' });

async function carregar() {
  try {
    recursos.value = await root.recursos();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao carregar recursos.';
  }
}
onMounted(carregar);

function avisar(msg: string) {
  aviso.value = msg;
  setTimeout(() => (aviso.value = ''), 2500);
}

function abrirNovo() {
  form.value = { id: null, chave: '', nome: '', descricao: '', icone: '⭐' };
  modal.value = true;
}
function abrirEdicao(r: Recurso) {
  form.value = { id: r.id, chave: r.chave, nome: r.nome, descricao: r.descricao, icone: r.icone };
  modal.value = true;
}

async function salvar() {
  erro.value = '';
  if (!form.value.chave.trim() || form.value.nome.trim().length < 2) {
    erro.value = 'Informe chave e nome do recurso.';
    return;
  }
  salvando.value = true;
  try {
    if (form.value.id) {
      await root.editarRecurso(form.value.id, { ...form.value });
      avisar('Recurso atualizado!');
    } else {
      await root.criarRecurso({ ...form.value });
      avisar('Recurso criado!');
    }
    modal.value = false;
    await carregar();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível salvar.';
  } finally {
    salvando.value = false;
  }
}

async function excluir(r: Recurso) {
  if (!window.confirm(`Excluir o recurso "${r.nome}"? As pizzarias perdem esse recurso.`)) return;
  try {
    await root.excluirRecurso(r.id);
    await carregar();
    avisar('Recurso excluído.');
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Erro.';
  }
}
</script>

<template>
  <div>
    <div class="mb-4 flex items-center justify-between">
      <h3 class="font-black text-stone-800">
        Catálogo de recursos
        <span class="ml-1 text-sm font-bold text-stone-400">({{ recursos.length }})</span>
      </h3>
      <button
        class="flex items-center gap-2 rounded-xl bg-tomate px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-tomate-escuro"
        @click="abrirNovo"
      >
        <Plus class="size-4" /> Novo recurso
      </button>
    </div>

    <p v-if="erro" class="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{{ erro }}</p>
    <p v-if="aviso" class="mb-4 rounded-2xl bg-green-50 p-4 text-sm font-bold text-green-600">{{ aviso }}</p>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="r in recursos" :key="r.id" class="rounded-3xl border border-stone-200/80 bg-white p-5 shadow-sm">
        <div class="flex items-start gap-4">
          <span class="grid size-12 shrink-0 place-items-center rounded-2xl bg-orange-50 text-2xl">{{ r.icone }}</span>
          <div class="min-w-0 flex-1">
            <p class="font-black text-stone-800">{{ r.nome }}</p>
            <p class="mt-0.5 text-xs text-stone-400">{{ r.descricao }}</p>
            <p class="mt-1 text-[10px] font-black uppercase tracking-wide text-stone-300">chave: {{ r.chave }}</p>
          </div>
        </div>
        <div class="mt-3 flex items-center justify-between border-t border-stone-100 pt-3">
          <span class="text-xs font-bold text-stone-400">{{ r.pizzarias_ativas ?? 0 }} pizzarias usam</span>
          <div class="flex gap-1.5">
            <button class="grid size-8 place-items-center rounded-lg bg-stone-100 text-stone-500 hover:bg-stone-200" @click="abrirEdicao(r)">
              <Pencil class="size-3.5" />
            </button>
            <button class="grid size-8 place-items-center rounded-lg bg-red-50 text-red-400 hover:bg-red-100" @click="excluir(r)">
              <Trash2 class="size-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <BaseModal v-if="modal" :titulo="form.id ? 'Editar recurso' : 'Novo recurso'" @fechar="modal = false">
      <div class="space-y-4">
        <div class="grid grid-cols-[100px_1fr] gap-3">
          <Campo v-model="form.icone" label="Ícone" :maxlength="8" />
          <Campo v-model="form.nome" label="Nome" required />
        </div>
        <Campo v-model="form.chave" label="Chave (identificador)" placeholder="entrega" :disabled="!!form.id" />
        <Campo v-model="form.descricao" label="Descrição" textarea :maxlength="200" />
      </div>
      <template #footer>
        <button
          :disabled="salvando"
          class="w-full rounded-2xl bg-tomate py-3 font-black text-white shadow-lg transition hover:bg-tomate-escuro disabled:opacity-60"
          @click="salvar"
        >
          {{ salvando ? 'Salvando…' : 'Salvar' }}
        </button>
      </template>
    </BaseModal>
  </div>
</template>
