<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Pencil, Plus, Trash2 } from '@lucide/vue';
import { root } from '@/api';
import { useAuthStore } from '@/stores/auth';
import type { Pizzaria, Usuario } from '@/types';
import BaseModal from '@/components/BaseModal.vue';
import Campo from '@/components/Campo.vue';

const auth = useAuthStore();
const usuarios = ref<Usuario[]>([]);
const pizzarias = ref<Pizzaria[]>([]);
const erro = ref('');
const aviso = ref('');
const modal = ref(false);
const salvando = ref(false);

const form = ref({
  id: null as number | null,
  nome: '',
  email: '',
  senha: '',
  papel: 'admin' as 'root' | 'admin' | 'staff' | 'cliente',
  pizzaria_id: null as number | null,
  ativo: true,
});

const PAPEIS = [
  { valor: 'root', label: 'Root', cor: 'bg-purple-50 text-purple-600' },
  { valor: 'admin', label: 'Admin', cor: 'bg-red-50 text-red-600' },
  { valor: 'staff', label: 'Staff', cor: 'bg-blue-50 text-blue-600' },
  { valor: 'cliente', label: 'Cliente', cor: 'bg-stone-100 text-stone-500' },
];

async function carregar() {
  try {
    [usuarios.value, pizzarias.value] = await Promise.all([root.usuarios(), root.pizzarias()]);
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao carregar usuários.';
  }
}
onMounted(carregar);

function avisar(msg: string) {
  aviso.value = msg;
  setTimeout(() => (aviso.value = ''), 2500);
}

function abrirNovo() {
  form.value = {
    id: null,
    nome: '',
    email: '',
    senha: '',
    papel: 'admin',
    pizzaria_id: pizzarias.value[0]?.id ?? null,
    ativo: true,
  };
  modal.value = true;
}

function abrirEdicao(u: Usuario) {
  form.value = {
    id: u.id,
    nome: u.nome,
    email: u.email,
    senha: '',
    papel: u.papel,
    pizzaria_id: u.pizzaria_id,
    ativo: u.ativo,
  };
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
    if (form.value.id) {
      await root.editarUsuario(form.value.id, {
        nome: form.value.nome.trim(),
        ...(form.value.senha ? { senha: form.value.senha } : {}),
        papel: form.value.papel,
        pizzaria_id: form.value.pizzaria_id,
        ativo: form.value.ativo,
      });
      avisar('Usuário atualizado!');
    } else {
      if (form.value.senha.length < 6) {
        erro.value = 'A senha precisa de ao menos 6 caracteres.';
        return;
      }
      await root.criarUsuario({
        nome: form.value.nome.trim(),
        email: form.value.email.trim(),
        senha: form.value.senha,
        papel: form.value.papel,
        pizzaria_id: form.value.pizzaria_id,
      });
      avisar('Usuário criado!');
    }
    modal.value = false;
    await carregar();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível salvar.';
  } finally {
    salvando.value = false;
  }
}

async function excluir(u: Usuario) {
  if (u.id === auth.usuario?.id) {
    erro.value = 'Você não pode remover o próprio usuário.';
    return;
  }
  if (!window.confirm(`Remover "${u.nome}"?`)) return;
  try {
    await root.excluirUsuario(u.id);
    await carregar();
    avisar('Usuário removido.');
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Erro.';
  }
}

function papelLabel(papel: string): string {
  return PAPEIS.find((p) => p.valor === papel)?.label ?? papel;
}
function papelCor(papel: string): string {
  return PAPEIS.find((p) => p.valor === papel)?.cor ?? 'bg-stone-100 text-stone-500';
}
</script>

<template>
  <div>
    <div class="mb-4 flex items-center justify-between">
      <h3 class="font-black text-stone-800">
        Usuários
        <span class="ml-1 text-sm font-bold text-stone-400">({{ usuarios.length }})</span>
      </h3>
      <button
        class="flex items-center gap-2 rounded-xl bg-tomate px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-tomate-escuro"
        @click="abrirNovo"
      >
        <Plus class="size-4" /> Novo usuário
      </button>
    </div>

    <p v-if="erro" class="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{{ erro }}</p>
    <p v-if="aviso" class="mb-4 rounded-2xl bg-green-50 p-4 text-sm font-bold text-green-600">{{ aviso }}</p>

    <div class="overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm">
      <div v-if="usuarios.length === 0" class="p-10 text-center text-sm font-bold text-stone-300">Nenhum usuário</div>
      <div v-for="u in usuarios" :key="u.id" class="flex items-center gap-4 border-b border-stone-100 px-5 py-4 last:border-0" :class="!u.ativo ? 'opacity-50' : ''">
        <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-50 text-lg">
          {{ u.papel === 'root' ? '👑' : u.papel === 'admin' ? '🧑‍💼' : u.papel === 'staff' ? '👨‍🍳' : '🙂' }}
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate font-black text-stone-700">
            {{ u.nome }}
            <span v-if="u.id === auth.usuario?.id" class="text-xs font-bold text-tomate">(você)</span>
          </p>
          <p class="truncate text-xs text-stone-400">{{ u.email }} · {{ u.pizzaria_nome ?? '—' }}</p>
        </div>
        <span class="shrink-0 rounded-full px-2.5 py-1 text-xs font-black" :class="papelCor(u.papel)">
          {{ papelLabel(u.papel) }}
        </span>
        <button class="grid size-9 shrink-0 place-items-center rounded-xl bg-stone-100 text-stone-500 hover:bg-stone-200" @click="abrirEdicao(u)">
          <Pencil class="size-4" />
        </button>
        <button class="grid size-9 shrink-0 place-items-center rounded-xl bg-red-50 text-red-400 hover:bg-red-100" @click="excluir(u)">
          <Trash2 class="size-4" />
        </button>
      </div>
    </div>

    <BaseModal v-if="modal" :titulo="form.id ? 'Editar usuário' : 'Novo usuário'" @fechar="modal = false">
      <div class="space-y-4">
        <Campo v-model="form.nome" label="Nome" required />
        <Campo v-model="form.email" label="E-mail" type="email" required />
        <Campo v-model="form.senha" label="Senha" type="password" :placeholder="form.id ? 'Deixe em branco para manter' : 'Mínimo 6 caracteres'" />
        <label class="block">
          <span class="mb-1.5 block text-sm font-bold text-stone-600">Papel</span>
          <select v-model="form.papel" class="w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-tomate">
            <option v-for="p in PAPEIS" :key="p.valor" :value="p.valor">{{ p.label }}</option>
          </select>
        </label>
        <label v-if="form.papel !== 'root'" class="block">
          <span class="mb-1.5 block text-sm font-bold text-stone-600">Pizzaria</span>
          <select v-model.number="form.pizzaria_id" class="w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-tomate">
            <option v-for="p in pizzarias" :key="p.id" :value="p.id">{{ p.logo_emoji }} {{ p.nome }}</option>
          </select>
        </label>
        <label v-if="form.id" class="flex cursor-pointer items-center gap-3">
          <button class="relative h-6 w-11 rounded-full transition" :class="form.ativo ? 'bg-green-500' : 'bg-stone-300'" @click="form.ativo = !form.ativo">
            <span class="absolute top-0.5 size-5 rounded-full bg-white shadow transition-all" :class="form.ativo ? 'left-[22px]' : 'left-0.5'" />
          </button>
          <span class="text-sm font-bold text-stone-600">Usuário ativo</span>
        </label>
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
