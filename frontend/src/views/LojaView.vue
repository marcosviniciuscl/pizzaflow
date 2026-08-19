<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Clock, MapPin, Minus, Phone, Plus, ShoppingBag, X } from '@lucide/vue';
import { getMenu } from '@/api';
import { useCarrinhoStore } from '@/stores/carrinho';
import { formatarPreco } from '@/utils/format';
import type { ItemCardapio, MenuResponse } from '@/types';
import BaseModal from '@/components/BaseModal.vue';
import Campo from '@/components/Campo.vue';

const route = useRoute();
const router = useRouter();
const slug = route.params.slug as string;
const carrinho = useCarrinhoStore();

const dados = ref<MenuResponse | null>(null);
const erro = ref('');
const carregando = ref(true);

const itemSelecionado = ref<ItemCardapio | null>(null);
const tamanhoId = ref<number | null>(null);
const quantidade = ref(1);
const observacao = ref('');

const carrinhoAberto = ref(false);

onMounted(async () => {
  carrinho.carregar(slug);
  try {
    dados.value = await getMenu(slug);
    document.title = `${dados.value.pizzaria.nome} — PizzaFlow`;
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Pizzaria não encontrada.';
  } finally {
    carregando.value = false;
  }
});

const categorias = computed(() => dados.value?.menu ?? []);

function abrirItem(item: ItemCardapio) {
  itemSelecionado.value = item;
  tamanhoId.value = item.tamanhos[0]?.id ?? null;
  quantidade.value = 1;
  observacao.value = '';
}

function precoExibicao(item: ItemCardapio): string {
  if (item.tamanhos.length === 0) return formatarPreco(item.preco);
  const menor = Math.min(...item.tamanhos.map((t) => t.preco));
  return `a partir de ${formatarPreco(menor)}`;
}

function adicionar(item: ItemCardapio) {
  const tamanho = item.tamanhos.find((t) => t.id === tamanhoId.value) ?? null;
  carrinho.adicionar({
    item_id: item.id,
    nome: item.nome,
    emoji: item.emoji,
    preco_unitario: tamanho?.preco ?? item.preco,
    tamanho_id: tamanho?.id ?? null,
    tamanho_nome: tamanho?.nome ?? null,
    quantidade: quantidade.value,
    observacao: observacao.value.trim(),
  });
  itemSelecionado.value = null;
  carrinhoAberto.value = true;
}

function rolarPara(categoriaId: number) {
  document.getElementById(`cat-${categoriaId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const cor = computed(() => dados.value?.pizzaria.cor ?? '#e11d48');
</script>

<template>
  <div v-if="carregando" class="mx-auto max-w-6xl px-4 py-24 text-center text-stone-400">
    <p class="text-4xl">🍕</p>
    <p class="mt-3 font-bold">Carregando cardápio…</p>
  </div>

  <div v-else-if="erro" class="mx-auto max-w-6xl px-4 py-24 text-center">
    <p class="text-5xl">😕</p>
    <p class="mt-4 text-lg font-black text-stone-700">{{ erro }}</p>
    <RouterLink to="/" class="mt-4 inline-block rounded-xl bg-tomate px-5 py-2.5 text-sm font-bold text-white">
      Voltar para o início
    </RouterLink>
  </div>

  <template v-else-if="dados">
    <!-- Cabeçalho da pizzaria -->
    <section class="relative overflow-hidden text-white" :style="{ backgroundColor: cor }">
      <div class="pointer-events-none absolute -right-16 -top-16 size-72 rounded-full bg-white/10 blur-2xl" />
      <div class="relative mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <div class="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <span class="grid size-20 shrink-0 place-items-center rounded-3xl bg-white/20 text-5xl shadow-lg backdrop-blur">
            {{ dados.pizzaria.logo_emoji }}
          </span>
          <div>
            <h1 class="text-3xl font-black tracking-tight sm:text-4xl">{{ dados.pizzaria.nome }}</h1>
            <p class="mt-1 max-w-2xl text-white/85">{{ dados.pizzaria.descricao }}</p>
            <div class="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/85">
              <span v-if="dados.pizzaria.endereco" class="flex items-center gap-1.5">
                <MapPin class="size-4" /> {{ dados.pizzaria.endereco }}
              </span>
              <span v-if="dados.pizzaria.telefone" class="flex items-center gap-1.5">
                <Phone class="size-4" /> {{ dados.pizzaria.telefone }}
              </span>
              <span v-if="dados.pizzaria.horario" class="flex items-center gap-1.5">
                <Clock class="size-4" /> {{ dados.pizzaria.horario }}
              </span>
            </div>
            <div v-if="dados.recursos.length" class="mt-3 flex flex-wrap gap-1.5">
              <span
                v-for="r in dados.recursos"
                :key="r.id"
                class="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold backdrop-blur"
              >
                {{ r.icone }} {{ r.nome }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Navegação de categorias -->
    <nav class="sticky top-14 z-30 border-b border-stone-200/70 bg-white/90 backdrop-blur">
      <div class="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3">
        <button
          v-for="c in categorias"
          :key="c.id"
          class="shrink-0 rounded-full border border-stone-200 px-4 py-1.5 text-sm font-bold text-stone-600 transition hover:border-tomate hover:text-tomate"
          @click="rolarPara(c.id)"
        >
          {{ c.nome }}
        </button>
      </div>
    </nav>

    <!-- Cardápio -->
    <div class="mx-auto max-w-6xl px-4 py-10">
      <section v-for="c in categorias" :id="`cat-${c.id}`" :key="c.id" class="mb-12 scroll-mt-28">
        <h2 class="mb-5 flex items-center gap-3 text-2xl font-black text-stone-800">
          {{ c.nome }}
          <span class="h-px flex-1 bg-stone-200" />
        </h2>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <button
            v-for="item in c.itens"
            :key="item.id"
            class="group flex items-center gap-4 rounded-2xl border border-stone-200/80 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            @click="abrirItem(item)"
          >
            <span class="grid size-14 shrink-0 place-items-center rounded-xl bg-orange-50 text-3xl transition group-hover:scale-105">
              {{ item.emoji }}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate font-black text-stone-800">{{ item.nome }}</span>
              <span class="mt-0.5 line-clamp-1 block text-xs text-stone-400">{{ item.descricao }}</span>
              <span class="mt-1 block text-sm font-black" :style="{ color: cor }">{{ precoExibicao(item) }}</span>
            </span>
            <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-tomate/10 text-tomate transition group-hover:bg-tomate group-hover:text-white">
              <Plus class="size-5" />
            </span>
          </button>
        </div>
      </section>
    </div>

    <!-- Botão flutuante do carrinho -->
    <button
      v-if="carrinho.quantidadeTotal > 0"
      class="fixed bottom-6 right-6 z-40 flex items-center gap-3 rounded-full py-3 pl-5 pr-6 text-white shadow-2xl transition hover:scale-105"
      :style="{ backgroundColor: cor }"
      @click="carrinhoAberto = true"
    >
      <span class="relative">
        <ShoppingBag class="size-6" />
        <span class="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full bg-white text-[11px] font-black" :style="{ color: cor }">
          {{ carrinho.quantidadeTotal }}
        </span>
      </span>
      <span class="text-sm font-black">Ver carrinho · {{ formatarPreco(carrinho.total) }}</span>
    </button>

    <!-- Modal de seleção do item -->
    <BaseModal v-if="itemSelecionado" :titulo="itemSelecionado.nome" @fechar="itemSelecionado = null">
      <div class="text-center">
        <span class="text-6xl">{{ itemSelecionado.emoji }}</span>
        <p class="mt-2 text-sm text-stone-500">{{ itemSelecionado.descricao }}</p>
      </div>

      <div v-if="itemSelecionado.tamanhos.length" class="mt-5">
        <p class="mb-2 text-sm font-bold text-stone-600">Tamanho</p>
        <div class="grid gap-2" :style="{ gridTemplateColumns: `repeat(${Math.min(itemSelecionado.tamanhos.length, 3)}, 1fr)` }">
          <button
            v-for="t in itemSelecionado.tamanhos"
            :key="t.id"
            class="rounded-2xl border-2 px-3 py-3 text-center transition"
            :class="tamanhoId === t.id ? 'border-tomate bg-tomate/5' : 'border-stone-200 hover:border-stone-300'"
            @click="tamanhoId = t.id"
          >
            <span class="block font-black text-stone-800">{{ t.nome }}</span>
            <span class="block text-sm font-bold text-tomate">{{ formatarPreco(t.preco) }}</span>
          </button>
        </div>
      </div>

      <div class="mt-5">
        <Campo v-model="observacao" label="Observação (opcional)" placeholder="Ex.: sem cebola, bem assada…" :maxlength="200" />
      </div>

      <template #footer>
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2 rounded-xl border border-stone-200 p-1">
            <button class="grid size-8 place-items-center rounded-lg text-stone-500 hover:bg-stone-100" @click="quantidade = Math.max(1, quantidade - 1)">
              <Minus class="size-4" />
            </button>
            <span class="w-6 text-center font-black">{{ quantidade }}</span>
            <button class="grid size-8 place-items-center rounded-lg text-stone-500 hover:bg-stone-100" @click="quantidade += 1">
              <Plus class="size-4" />
            </button>
          </div>
          <button
            class="flex-1 rounded-2xl py-3 font-black text-white shadow-lg transition hover:brightness-110"
            :style="{ backgroundColor: cor }"
            @click="adicionar(itemSelecionado)"
          >
            Adicionar · {{ formatarPreco((itemSelecionado.tamanhos.find((t) => t.id === tamanhoId)?.preco ?? itemSelecionado.preco) * quantidade) }}
          </button>
        </div>
      </template>
    </BaseModal>

    <!-- Drawer do carrinho -->
    <Teleport to="body">
      <div v-if="carrinhoAberto" class="fixed inset-0 z-50">
        <div class="absolute inset-0 bg-stone-900/50 backdrop-blur-sm" @click="carrinhoAberto = false" />
        <aside class="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl">
          <div class="flex items-center justify-between border-b border-stone-100 px-6 py-4">
            <h3 class="text-lg font-black text-stone-800">Seu pedido</h3>
            <button class="grid size-9 place-items-center rounded-xl text-stone-400 hover:bg-stone-100" @click="carrinhoAberto = false">
              <X class="size-5" />
            </button>
          </div>

          <div class="flex-1 overflow-y-auto px-6 py-4">
            <div v-if="carrinho.itens.length === 0" class="py-16 text-center text-stone-400">
              <p class="text-5xl">🛒</p>
              <p class="mt-3 font-bold">Carrinho vazio</p>
            </div>
            <div v-else class="space-y-3">
              <div v-for="(item, i) in carrinho.itens" :key="i" class="flex items-start gap-3 rounded-2xl border border-stone-100 bg-stone-50/50 p-3">
                <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-2xl shadow-sm">{{ item.emoji }}</span>
                <div class="min-w-0 flex-1">
                  <p class="font-black text-stone-800">
                    {{ item.nome }}
                    <span v-if="item.tamanho_nome" class="text-sm font-bold text-stone-400">({{ item.tamanho_nome }})</span>
                  </p>
                  <p v-if="item.observacao" class="truncate text-xs text-stone-400">Obs: {{ item.observacao }}</p>
                  <div class="mt-1.5 flex items-center justify-between">
                    <div class="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-1 py-0.5">
                      <button class="grid size-6 place-items-center rounded text-stone-500 hover:bg-stone-100" @click="carrinho.alterarQuantidade(i, -1)">
                        <Minus class="size-3.5" />
                      </button>
                      <span class="w-5 text-center text-sm font-black">{{ item.quantidade }}</span>
                      <button class="grid size-6 place-items-center rounded text-stone-500 hover:bg-stone-100" @click="carrinho.alterarQuantidade(i, 1)">
                        <Plus class="size-3.5" />
                      </button>
                    </div>
                    <span class="text-sm font-black text-stone-700">{{ formatarPreco(item.preco_unitario * item.quantidade) }}</span>
                  </div>
                </div>
                <button class="text-stone-300 transition hover:text-red-500" @click="carrinho.remover(i)">
                  <X class="size-4" />
                </button>
              </div>
            </div>
          </div>

          <div class="border-t border-stone-100 px-6 py-4">
            <div class="mb-3 flex items-center justify-between">
              <span class="font-bold text-stone-500">Total</span>
              <span class="text-2xl font-black" :style="{ color: cor }">{{ formatarPreco(carrinho.total) }}</span>
            </div>
            <button
              :disabled="carrinho.itens.length === 0"
              class="w-full rounded-2xl py-3.5 font-black text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
              :style="{ backgroundColor: cor }"
              @click="router.push(`/p/${slug}/checkout`)"
            >
              Finalizar pedido
            </button>
          </div>
        </aside>
      </div>
    </Teleport>
  </template>
</template>
