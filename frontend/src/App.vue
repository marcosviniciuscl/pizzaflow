<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, RouterView } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { Pizza } from '@lucide/vue';

const auth = useAuthStore();

const linkPainel = computed(() => {
  const papel = auth.usuario?.papel;
  if (papel === 'root') return '/root';
  if (papel === 'admin') return '/admin';
  if (papel === 'staff') return '/painel';
  return '/login';
});

const nomePainel = computed(() => {
  const papel = auth.usuario?.papel;
  if (papel === 'root') return 'Painel Root';
  if (papel === 'admin') return 'Painel Admin';
  if (papel === 'staff') return 'Painel de Pedidos';
  return 'Entrar';
});
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-stone-200/70 bg-white/80 backdrop-blur">
    <div class="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
      <RouterLink to="/" class="flex items-center gap-2 font-black text-stone-800">
        <span class="grid size-9 place-items-center rounded-xl bg-tomate text-xl text-white shadow-sm">
          <Pizza class="size-5" />
        </span>
        <span class="text-lg tracking-tight">
          Pizza<span class="text-tomate">Flow</span>
        </span>
      </RouterLink>
      <nav class="flex items-center gap-3">
        <RouterLink
          v-if="!auth.token"
          to="/login"
          class="rounded-xl px-4 py-2 text-sm font-bold text-stone-600 transition hover:bg-stone-100"
        >
          Entrar
        </RouterLink>
        <template v-else>
          <RouterLink
            :to="linkPainel"
            class="rounded-xl bg-tomate px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-tomate-escuro"
          >
            {{ nomePainel }}
          </RouterLink>
          <button
            @click="auth.logout()"
            class="rounded-xl px-3 py-2 text-sm font-bold text-stone-500 transition hover:bg-stone-100"
          >
            Sair
          </button>
        </template>
      </nav>
    </div>
  </header>

  <main>
    <RouterView />
  </main>

  <footer class="mt-16 border-t border-stone-200 bg-white py-6 text-center text-sm text-stone-400">
    🍕 PizzaFlow — pedidos online para a sua pizzaria
  </footer>
</template>
