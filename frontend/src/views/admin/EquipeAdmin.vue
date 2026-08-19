<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Pencil, Plus, Trash2 } from '@lucide/vue';
import { admin } from '@/api';
import type { Usuario } from '@/types';
import BaseModal from '@/components/BaseModal.vue';
import Campo from '@/components/Campo.vue';

const usuarios = ref<Usuario[]>([]);
const erro = ref('');
const aviso = ref('');
const modal = ref(false);
const salvando = ref(false);

const form = ref({ nome: '', email: '', senha: '' });
const editando = ref<Usuario | null>(null);

async function carregar() {
  try {
    usuarios.value = await admin.usuarios();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao carregar a equipe.';
  }
}
onMounted(carregar);

function avisar(msg: string) {
  aviso.value = msg;
  setTimeout(() => (aviso.value = ''), 2500);
}

function abrirNovo() {
  editando.value = null;
  form.value = { nome: '', email: '', senha: '' };
  modal.value = true;
}

function abrirEdicao(u: Usuario) {
  editando.value = u;
  form.value = { nome: u.nome, email: u.email, senha: '' };
  modal.value = true;
}

async function salvar() {
  erro.value = '';
  if (form.value.nome.trim().length < 2 || !form.value.email.includes('@')) {
    erro.value = 'Preencha nome e e-mail válidos.';
    return;
  }
  salvando.value = true;
  try {
    if (editando.value) {
      await admin.editarUsuario(editando.value.id, {
        nome: form.value.nome.trim(),
        ...(form.value.senha ? { senha: form.value.senha } : {}),
      });
      avisar('Usuário atualizado!');
    } else {
      if (form.value.senha.length < 6) {
        erro.value = 'A senha precisa de ao menos 6 caracteres.';
        return;
      }
      await admin.criarUsuario({
        nome: form.value.nome.trim(),
        email: form.value.email.trim(),
        senha: form.value.senha,
        papel: 'staff',
      });
      avisar('Funcionário criado!');
    }
    modal.value = false;
    await carregar();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível salvar.';
  } finally {
    salvando.value = false;
  }
}

async function alternarAtivo(u: Usuario) {
  await admin.editarUsuario(u.id, { ativo: !u.ativo });
  await carregar();
}

async function excluir(u: Usuario) {
  if (!window.confirm(`Remover "${u.nome}" da equipe?`)) return;
  try {
    await admin.excluirUsuario(u.id);
    await carregar();
    avisar('Usuário removido.');
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Erro.';
  }
}
</script>

<template>
  <div>
    <div class="mb-4 flex items-center justify-between">
      <h3 class="font-black text-stone-800">
        Equipe
        <span class="ml-1 text-sm font-bold text-stone-400">({{ usuarios.length }})</span>
      </h3>
      <button
        class="flex items-center gap-2 rounded-xl bg-tomate px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-tomate-escuro"
        @click="abrirNovo"
      >
        <Plus class="size-4" /> Novo funcionário
      </button>
    </div>

    <p v-if="erro" class="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{{ erro }}</p>
    <p v-if="aviso" class="mb-4 rounded-2xl bg-green-50 p-4 text-sm font-bold text-green-600">{{ aviso }}</p>

    <div class="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm">
      <div v-if="usuarios.length === 0" class="p-10 text-center text-sm font-bold text-stone-300">
        Nenhum funcionário cadastrado
      </div>
      <div v-for="u in usuarios" :key="u.id" class="flex items-center gap-4 border-b border-stone-100 px-5 py-4 last:border-0" :class="!u.ativo ? 'opacity-50' : ''">
        <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-50 text-lg">
          {{ u.papel === 'staff' ? '👨‍🍳' : '🧑‍💼' }}
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate font-black text-stone-700">{{ u.nome }}</p>
          <p class="truncate text-xs text-stone-400">{{ u.email }} · {{ u.papel }}</p>
        </div>
        <button
          class="shrink-0 rounded-xl px-3 py-1.5 text-xs font-black transition"
          :class="u.ativo ? 'bg-green-50 text-green-600 hover:bg-green-100' : 'bg-stone-100 text-stone-400 hover:bg-stone-200'"
          @click="alternarAtivo(u)"
        >
          {{ u.ativo ? 'Ativo' : 'Inativo' }}
        </button>
        <button class="grid size-9 shrink-0 place-items-center rounded-xl bg-stone-100 text-stone-500 hover:bg-stone-200" @click="abrirEdicao(u)">
          <Pencil class="size-4" />
        </button>
        <button class="grid size-9 shrink-0 place-items-center rounded-xl bg-red-50 text-red-400 hover:bg-red-100" @click="excluir(u)">
          <Trash2 class="size-4" />
        </button>
      </div>
    </div>

    <BaseModal v-if="modal" :titulo="editando ? 'Editar funcionário' : 'Novo funcionário'" @fechar="modal = false">
      <div class="space-y-4">
        <Campo v-model="form.nome" label="Nome" required />
        <Campo v-model="form.email" label="E-mail" type="email" required />
        <Campo v-model="form.senha" label="Senha" type="password" :placeholder="editando ? 'Deixe em branco para manter' : 'Mínimo 6 caracteres'" required />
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
