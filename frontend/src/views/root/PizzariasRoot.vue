<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Pencil, Plus, Trash2, UserPlus } from '@lucide/vue';
import { root } from '@/api';
import type { Pizzaria } from '@/types';
import BaseModal from '@/components/BaseModal.vue';
import Campo from '@/components/Campo.vue';

const pizzarias = ref<Pizzaria[]>([]);
const erro = ref('');
const aviso = ref('');
const modal = ref(false);
const modalAdmin = ref(false);
const salvando = ref(false);

const form = ref({
  id: null as number | null,
  slug: '',
  nome: '',
  descricao: '',
  endereco: '',
  telefone: '',
  horario: '',
  logo_emoji: '🍕',
  cor: '#e11d48',
  ativa: true,
});

const adminForm = ref({ pizzaria_id: null as number | null, nome: '', email: '', senha: '' });

async function carregar() {
  try {
    pizzarias.value = await root.pizzarias();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha ao carregar pizzarias.';
  }
}
onMounted(carregar);

function avisar(msg: string) {
  aviso.value = msg;
  setTimeout(() => (aviso.value = ''), 2500);
}

function abrirNova() {
  form.value = {
    id: null,
    slug: '',
    nome: '',
    descricao: '',
    endereco: '',
    telefone: '',
    horario: '',
    logo_emoji: '🍕',
    cor: '#e11d48',
    ativa: true,
  };
  modal.value = true;
}

function abrirEdicao(p: Pizzaria) {
  form.value = {
    id: p.id,
    slug: p.slug,
    nome: p.nome,
    descricao: p.descricao,
    endereco: p.endereco,
    telefone: p.telefone,
    horario: p.horario,
    logo_emoji: p.logo_emoji,
    cor: p.cor,
    ativa: !!p.ativa,
  };
  modal.value = true;
}

async function salvar() {
  erro.value = '';
  if (form.value.nome.trim().length < 2 || !form.value.slug.trim()) {
    erro.value = 'Informe nome e slug (ex.: minha-pizzaria).';
    return;
  }
  salvando.value = true;
  try {
    if (form.value.id) {
      await root.editarPizzaria(form.value.id, { ...form.value });
      avisar('Pizzaria atualizada!');
    } else {
      await root.criarPizzaria({ ...form.value });
      avisar('Pizzaria criada!');
    }
    modal.value = false;
    await carregar();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível salvar.';
  } finally {
    salvando.value = false;
  }
}

async function alternarAtiva(p: Pizzaria) {
  await root.editarPizzaria(p.id, { ativa: !p.ativa });
  await carregar();
}

async function excluir(p: Pizzaria) {
  if (!window.confirm(`Excluir "${p.nome}"? Todos os dados da pizzaria serão apagados.`)) return;
  try {
    await root.excluirPizzaria(p.id);
    await carregar();
    avisar('Pizzaria excluída.');
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Erro.';
  }
}

function abrirAdmin(p: Pizzaria) {
  adminForm.value = { pizzaria_id: p.id, nome: '', email: '', senha: '' };
  modalAdmin.value = true;
}

async function criarAdmin() {
  erro.value = '';
  if (!adminForm.value.nome || !adminForm.value.email.includes('@') || adminForm.value.senha.length < 6) {
    erro.value = 'Preencha nome, e-mail válido e senha (6+ caracteres).';
    return;
  }
  salvando.value = true;
  try {
    await root.criarUsuario({
      nome: adminForm.value.nome.trim(),
      email: adminForm.value.email.trim(),
      senha: adminForm.value.senha,
      papel: 'admin',
      pizzaria_id: adminForm.value.pizzaria_id,
    });
    modalAdmin.value = false;
    avisar('Administrador criado!');
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível criar.';
  } finally {
    salvando.value = false;
  }
}
</script>

<template>
  <div>
    <div class="mb-4 flex items-center justify-between">
      <h3 class="font-black text-stone-800">
        Pizzarias
        <span class="ml-1 text-sm font-bold text-stone-400">({{ pizzarias.length }})</span>
      </h3>
      <button
        class="flex items-center gap-2 rounded-xl bg-tomate px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-tomate-escuro"
        @click="abrirNova"
      >
        <Plus class="size-4" /> Nova pizzaria
      </button>
    </div>

    <p v-if="erro" class="mb-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{{ erro }}</p>
    <p v-if="aviso" class="mb-4 rounded-2xl bg-green-50 p-4 text-sm font-bold text-green-600">{{ aviso }}</p>

    <div class="grid gap-4 lg:grid-cols-2">
      <div v-for="p in pizzarias" :key="p.id" class="rounded-3xl border p-5 shadow-sm" :class="p.ativa ? 'border-stone-200/80 bg-white' : 'border-stone-200 bg-stone-100/60 opacity-70'">
        <div class="flex items-start gap-4">
          <span class="grid size-14 shrink-0 place-items-center rounded-2xl bg-orange-50 text-3xl">{{ p.logo_emoji }}</span>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <p class="truncate font-black text-stone-800">{{ p.nome }}</p>
              <span class="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-black text-stone-400">/{{ p.slug }}</span>
            </div>
            <p class="mt-1 line-clamp-2 text-xs text-stone-400">{{ p.descricao }}</p>
            <div class="mt-2 flex flex-wrap gap-3 text-xs font-bold text-stone-500">
              <span>👥 {{ p.usuarios_ativos ?? 0 }} usuários</span>
              <span>🧾 {{ p.total_pedidos ?? 0 }} pedidos</span>
              <span :class="p.ativa ? 'text-green-600' : 'text-stone-400'">{{ p.ativa ? '● Ativa' : '○ Inativa' }}</span>
            </div>
          </div>
        </div>
        <div class="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
          <button
            class="flex items-center gap-1.5 rounded-xl bg-tomate/10 px-3 py-1.5 text-xs font-black text-tomate transition hover:bg-tomate/20"
            @click="abrirAdmin(p)"
          >
            <UserPlus class="size-3.5" /> Criar admin
          </button>
          <button class="flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-1.5 text-xs font-black text-stone-600 hover:bg-stone-200" @click="abrirEdicao(p)">
            <Pencil class="size-3.5" /> Editar
          </button>
          <button
            class="rounded-xl px-3 py-1.5 text-xs font-black transition"
            :class="p.ativa ? 'bg-amber-50 text-amber-600 hover:bg-amber-100' : 'bg-green-50 text-green-600 hover:bg-green-100'"
            @click="alternarAtiva(p)"
          >
            {{ p.ativa ? 'Desativar' : 'Ativar' }}
          </button>
          <button class="ml-auto flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-1.5 text-xs font-black text-red-400 hover:bg-red-100" @click="excluir(p)">
            <Trash2 class="size-3.5" /> Excluir
          </button>
        </div>
      </div>
    </div>

    <!-- Modal pizzaria -->
    <BaseModal v-if="modal" :titulo="form.id ? 'Editar pizzaria' : 'Nova pizzaria'" @fechar="modal = false">
      <div class="space-y-4">
        <div class="grid grid-cols-[100px_1fr] gap-3">
          <Campo v-model="form.logo_emoji" label="Emoji" :maxlength="8" />
          <Campo v-model="form.nome" label="Nome" required />
        </div>
        <Campo v-model="form.slug" label="Slug (URL)" placeholder="minha-pizzaria" required :disabled="!!form.id" />
        <Campo v-model="form.descricao" label="Descrição" textarea :maxlength="500" />
        <Campo v-model="form.endereco" label="Endereço" />
        <div class="grid grid-cols-2 gap-3">
          <Campo v-model="form.telefone" label="Telefone" />
          <Campo v-model="form.horario" label="Horário" />
        </div>
        <label class="block">
          <span class="mb-1.5 block text-sm font-bold text-stone-600">Cor da marca</span>
          <input v-model="form.cor" type="color" class="h-11 w-16 cursor-pointer rounded-xl border border-stone-200 bg-white p-1" />
        </label>
        <label class="flex cursor-pointer items-center gap-3">
          <button class="relative h-6 w-11 rounded-full transition" :class="form.ativa ? 'bg-green-500' : 'bg-stone-300'" @click="form.ativa = !form.ativa">
            <span class="absolute top-0.5 size-5 rounded-full bg-white shadow transition-all" :class="form.ativa ? 'left-[22px]' : 'left-0.5'" />
          </button>
          <span class="text-sm font-bold text-stone-600">Pizzaria ativa (visível na loja)</span>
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

    <!-- Modal criar admin -->
    <BaseModal v-if="modalAdmin" titulo="Criar administrador" @fechar="modalAdmin = false">
      <div class="space-y-4">
        <p class="rounded-xl bg-orange-50 p-3 text-sm text-stone-600">
          O administrador gerencia o cardápio, a equipe e os recursos da pizzaria.
        </p>
        <Campo v-model="adminForm.nome" label="Nome" required />
        <Campo v-model="adminForm.email" label="E-mail" type="email" required />
        <Campo v-model="adminForm.senha" label="Senha inicial" type="password" required />
      </div>
      <template #footer>
        <button
          :disabled="salvando"
          class="w-full rounded-2xl bg-tomate py-3 font-black text-white shadow-lg transition hover:bg-tomate-escuro disabled:opacity-60"
          @click="criarAdmin"
        >
          {{ salvando ? 'Criando…' : 'Criar administrador' }}
        </button>
      </template>
    </BaseModal>
  </div>
</template>
