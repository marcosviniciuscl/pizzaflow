<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Bike, CheckCircle2, Store, Trash2 } from '@lucide/vue';
import { criarPedido } from '@/api';
import { useCarrinhoStore } from '@/stores/carrinho';
import { formatarPreco } from '@/utils/format';
import Campo from '@/components/Campo.vue';

const route = useRoute();
const router = useRouter();
const slug = route.params.slug as string;
const carrinho = useCarrinhoStore();

const nome = ref('');
const telefone = ref('');
const tipo = ref<'entrega' | 'retirada'>('entrega');
const endereco = ref('');
const erro = ref('');
const enviando = ref(false);

onMounted(() => carrinho.carregar(slug));

const total = computed(() => carrinho.total);

function validar(): string {
  if (nome.value.trim().length < 2) return 'Informe seu nome.';
  if (telefone.value.trim().length < 8) return 'Informe um telefone válido.';
  if (tipo.value === 'entrega' && endereco.value.trim().length < 5) return 'Informe o endereço de entrega.';
  return '';
}

async function confirmar() {
  erro.value = '';
  const problema = validar();
  if (problema) {
    erro.value = problema;
    return;
  }
  enviando.value = true;
  try {
    const resultado = await criarPedido(slug, {
      cliente_nome: nome.value.trim(),
      cliente_telefone: telefone.value.trim(),
      tipo: tipo.value,
      endereco: endereco.value.trim(),
      itens: carrinho.itens.map((i) => ({
        item_id: i.item_id,
        tamanho_id: i.tamanho_id,
        quantidade: i.quantidade,
        observacao: i.observacao,
      })),
    });
    carrinho.limpar();
    router.push(`/p/${slug}/pedido/${resultado.codigo}`);
  } catch (e) {
    erro.value = e instanceof Error ? e.message : 'Não foi possível enviar o pedido.';
  } finally {
    enviando.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-10">
    <button class="mb-6 flex items-center gap-2 text-sm font-bold text-stone-500 hover:text-stone-700" @click="router.back()">
      <ArrowLeft class="size-4" /> Voltar ao cardápio
    </button>

    <h1 class="text-3xl font-black text-stone-800">Finalizar pedido</h1>

    <div v-if="carrinho.itens.length === 0" class="mt-10 rounded-3xl border border-stone-200 bg-white p-10 text-center">
      <p class="text-5xl">🛒</p>
      <p class="mt-3 font-black text-stone-700">Seu carrinho está vazio</p>
      <RouterLink :to="`/p/${slug}`" class="mt-4 inline-block rounded-xl bg-tomate px-5 py-2.5 text-sm font-bold text-white">
        Escolher pizzas
      </RouterLink>
    </div>

    <div v-else class="mt-8 grid gap-6 md:grid-cols-5">
      <!-- Formulário -->
      <div class="space-y-4 md:col-span-3">
        <div class="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm">
          <h2 class="mb-4 font-black text-stone-800">Seus dados</h2>
          <div class="space-y-4">
            <Campo v-model="nome" label="Nome" placeholder="Como quer ser chamado?" required />
            <Campo v-model="telefone" label="Telefone" placeholder="(11) 99999-9999" required />
          </div>
        </div>

        <div class="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm">
          <h2 class="mb-4 font-black text-stone-800">Como prefere receber?</h2>
          <div class="grid grid-cols-2 gap-3">
            <button
              class="flex items-center gap-3 rounded-2xl border-2 p-4 transition"
              :class="tipo === 'entrega' ? 'border-tomate bg-tomate/5' : 'border-stone-200 hover:border-stone-300'"
              @click="tipo = 'entrega'"
            >
              <Bike class="size-6 text-tomate" />
              <span class="text-left">
                <span class="block font-black text-stone-800">Entrega</span>
                <span class="block text-xs text-stone-400">Leva até você</span>
              </span>
            </button>
            <button
              class="flex items-center gap-3 rounded-2xl border-2 p-4 transition"
              :class="tipo === 'retirada' ? 'border-tomate bg-tomate/5' : 'border-stone-200 hover:border-stone-300'"
              @click="tipo = 'retirada'"
            >
              <Store class="size-6 text-tomate" />
              <span class="text-left">
                <span class="block font-black text-stone-800">Retirada</span>
                <span class="block text-xs text-stone-400">Busco no balcão</span>
              </span>
            </button>
          </div>
          <div class="mt-4">
            <Campo
              v-model="endereco"
              label="Endereço de entrega"
              placeholder="Rua, número, bairro, complemento…"
              textarea
              required
            />
          </div>
        </div>
      </div>

      <!-- Resumo -->
      <div class="md:col-span-2">
        <div class="sticky top-24 rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm">
          <h2 class="mb-4 font-black text-stone-800">Resumo</h2>
          <div class="space-y-3">
            <div v-for="(item, i) in carrinho.itens" :key="i" class="flex items-start justify-between gap-2 text-sm">
              <div class="min-w-0">
                <p class="font-bold text-stone-700">
                  {{ item.quantidade }}× {{ item.nome }}
                  <span v-if="item.tamanho_nome" class="text-stone-400">({{ item.tamanho_nome }})</span>
                </p>
                <p v-if="item.observacao" class="truncate text-xs text-stone-400">{{ item.observacao }}</p>
              </div>
              <span class="shrink-0 font-black text-stone-700">{{ formatarPreco(item.preco_unitario * item.quantidade) }}</span>
            </div>
          </div>
          <div class="mt-4 flex items-center justify-between border-t border-stone-100 pt-4">
            <span class="font-bold text-stone-500">Total</span>
            <span class="text-2xl font-black text-tomate">{{ formatarPreco(total) }}</span>
          </div>

          <p v-if="erro" class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-600">{{ erro }}</p>

          <button
            :disabled="enviando"
            class="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-tomate py-3.5 font-black text-white shadow-lg transition hover:bg-tomate-escuro disabled:opacity-60"
            @click="confirmar"
          >
            <CheckCircle2 class="size-5" /> {{ enviando ? 'Enviando…' : 'Confirmar pedido' }}
          </button>
          <button class="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl py-2 text-sm font-bold text-stone-400 hover:text-red-500" @click="carrinho.limpar(); router.push(`/p/${slug}`)">
            <Trash2 class="size-4" /> Esvaziar carrinho
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
