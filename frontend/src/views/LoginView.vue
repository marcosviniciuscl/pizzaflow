<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Lock, LogIn } from '@lucide/vue';
import { useAuthStore } from '@/stores/auth';
import Campo from '@/components/Campo.vue';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const email = ref('');
const senha = ref('');
const erro = ref('');
const enviando = ref(false);

async function entrar() {
  erro.value = '';
  if (!email.value || !senha.value) {
    erro.value = 'Informe e-mail e senha.';
    return;
  }
  enviando.value = true;
  try {
    const usuario = await auth.login(email.value, senha.value);
    const destino =
      route.query.redirecionar && typeof route.query.redirecionar === 'string'
        ? route.query.redirecionar
        : usuario.papel === 'root'
          ? '/root'
          : usuario.papel === 'admin'
            ? '/admin'
            : usuario.papel === 'staff'
              ? '/painel'
              : '/';
    router.push(destino);
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Falha no login.';
  } finally {
    enviando.value = false;
  }
}

const demos = [
  { papel: 'Root', email: 'root@demo.com' },
  { papel: 'Admin', email: 'admin@roma.com' },
  { papel: 'Staff', email: 'staff@roma.com' },
];
</script>

<template>
  <div class="mx-auto flex max-w-md flex-col px-4 py-16">
    <div class="mb-8 text-center">
      <span class="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-tomate text-3xl shadow-lg">🍕</span>
      <h1 class="text-3xl font-black text-stone-800">Bem-vindo de volta</h1>
      <p class="mt-1 text-stone-500">Acesse o painel da sua pizzaria</p>
    </div>

    <form class="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-lg" @submit.prevent="entrar">
      <div class="space-y-4">
        <Campo v-model="email" label="E-mail" type="email" placeholder="voce@pizzaria.com" required />
        <Campo v-model="senha" label="Senha" type="password" placeholder="••••••" required />
      </div>

      <p v-if="erro" class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-600">{{ erro }}</p>

      <button
        type="submit"
        :disabled="enviando"
        class="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-tomate px-6 py-3.5 text-base font-black text-white shadow-lg transition hover:bg-tomate-escuro disabled:opacity-60"
      >
        <LogIn class="size-5" /> {{ enviando ? 'Entrando…' : 'Entrar' }}
      </button>

      <div class="mt-6 rounded-2xl bg-orange-50 p-4 text-sm">
        <p class="mb-2 flex items-center gap-1.5 font-black text-stone-700">
          <Lock class="size-4" /> Contas de demonstração
        </p>
        <p class="text-stone-500">Senha: <b class="text-stone-700">123456</b></p>
        <ul class="mt-2 space-y-1 text-stone-600">
          <li v-for="d in demos" :key="d.email">
            <b>{{ d.papel }}</b> — {{ d.email }}
          </li>
        </ul>
      </div>
    </form>
  </div>
</template>
