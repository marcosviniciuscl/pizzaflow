import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { ItemCarrinho } from '@/types';

const chave = (slug: string) => `pizzaflow_carrinho_${slug}`;

export const useCarrinhoStore = defineStore('carrinho', () => {
  const itens = ref<ItemCarrinho[]>([]);
  let slugAtual = '';

  function carregar(slug: string) {
    slugAtual = slug;
    try {
      itens.value = JSON.parse(localStorage.getItem(chave(slug)) ?? '[]') as ItemCarrinho[];
    } catch {
      itens.value = [];
    }
  }

  function salvar() {
    if (slugAtual) localStorage.setItem(chave(slugAtual), JSON.stringify(itens.value));
  }

  function adicionar(item: ItemCarrinho) {
    const existente = itens.value.find(
      (i) =>
        i.item_id === item.item_id &&
        i.tamanho_id === item.tamanho_id &&
        i.observacao === item.observacao,
    );
    if (existente) {
      existente.quantidade += item.quantidade;
    } else {
      itens.value.push({ ...item });
    }
    salvar();
  }

  function alterarQuantidade(index: number, delta: number) {
    const item = itens.value[index];
    if (!item) return;
    item.quantidade = Math.max(1, item.quantidade + delta);
    salvar();
  }

  function remover(index: number) {
    itens.value.splice(index, 1);
    salvar();
  }

  function limpar() {
    itens.value = [];
    salvar();
  }

  const total = computed(() => itens.value.reduce((s, i) => s + i.preco_unitario * i.quantidade, 0));
  const quantidadeTotal = computed(() => itens.value.reduce((s, i) => s + i.quantidade, 0));

  return { itens, total, quantidadeTotal, carregar, adicionar, alterarQuantidade, remover, limpar };
});
