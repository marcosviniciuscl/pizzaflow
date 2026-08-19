<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, Clock, MapPin, Phone } from '@lucide/vue';
import { listarPizzarias } from '@/api';
import type { Pizzaria } from '@/types';

const pizzarias = ref<Pizzaria[]>([]);
const erro = ref('');

onMounted(async () => {
  try {
    pizzarias.value = await listarPizzarias();
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível carregar as pizzarias.';
  }
});
</script>

<template>
  <div>
    <!-- Hero -->
    <section class="relative overflow-hidden bg-gradient-to-br from-tomate via-tomate-escuro to-stone-900 text-white">
      <div class="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-3xl" />
      <div class="pointer-events-none absolute -bottom-32 left-1/4 size-96 rounded-full bg-queijo/20 blur-3xl" />
      <div class="relative mx-auto max-w-6xl px-4 py-20 text-center sm:py-28">
        <div class="mx-auto mb-6 grid size-20 place-items-center rounded-3xl bg-white/15 text-5xl shadow-xl backdrop-blur">
          🍕
        </div>
        <h1 class="mx-auto max-w-2xl text-4xl font-black leading-tight tracking-tight sm:text-6xl">
          Sua pizza favorita,
          <span class="text-queijo">a poucos toques</span> de distância
        </h1>
        <p class="mx-auto mt-5 max-w-xl text-lg text-white/80">
          Escolha a pizzaria, monte seu pedido e acompanhe cada etapa — do forno até a sua porta.
        </p>
        <a
          href="#pizzarias"
          class="mt-8 inline-flex items-center gap-2 rounded-2xl bg-white px-7 py-3.5 text-base font-black text-tomate shadow-lg transition hover:scale-[1.02]"
        >
          Ver pizzarias <ArrowRight class="size-5" />
        </a>
      </div>
    </section>

    <!-- Lista de pizzarias -->
    <section id="pizzarias" class="mx-auto max-w-6xl px-4 py-14">
      <div class="mb-8 flex items-end justify-between">
        <div>
          <h2 class="text-2xl font-black text-stone-800 sm:text-3xl">Pizzarias parceiras</h2>
          <p class="mt-1 text-stone-500">Peça direto de onde você confia</p>
        </div>
      </div>

      <p v-if="erro" class="rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-600">{{ erro }}</p>

      <div v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <RouterLink
          v-for="p in pizzarias"
          :key="p.id"
          :to="`/p/${p.slug}`"
          class="group relative overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
        >
          <div
            class="absolute inset-x-0 top-0 h-1.5"
            :style="{ backgroundColor: p.cor }"
          />
          <div class="mb-4 flex items-start justify-between">
            <span class="grid size-16 place-items-center rounded-2xl bg-orange-50 text-4xl">
              {{ p.logo_emoji }}
            </span>
            <span
              class="rounded-full px-3 py-1 text-xs font-black text-white"
              :style="{ backgroundColor: p.cor }"
            >
              Ver cardápio
            </span>
          </div>
          <h3 class="text-xl font-black text-stone-800">{{ p.nome }}</h3>
          <p class="mt-1 line-clamp-2 text-sm text-stone-500">{{ p.descricao }}</p>
          <div class="mt-4 space-y-1.5 text-sm text-stone-600">
            <p v-if="p.endereco" class="flex items-center gap-2">
              <MapPin class="size-4 text-stone-400" /> {{ p.endereco }}
            </p>
            <p v-if="p.telefone" class="flex items-center gap-2">
              <Phone class="size-4 text-stone-400" /> {{ p.telefone }}
            </p>
            <p v-if="p.horario" class="flex items-center gap-2">
              <Clock class="size-4 text-stone-400" /> {{ p.horario }}
            </p>
          </div>
        </RouterLink>
      </div>
    </section>
  </div>
</template>
