<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import { X } from '@lucide/vue';

defineProps<{ titulo: string }>();
const emit = defineEmits<{ fechar: [] }>();

function aoTeclar(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('fechar');
}
onMounted(() => window.addEventListener('keydown', aoTeclar));
onUnmounted(() => window.removeEventListener('keydown', aoTeclar));
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div class="absolute inset-0 bg-stone-900/50 backdrop-blur-sm" @click="emit('fechar')" />
      <div class="animar-surgir relative w-full max-w-lg overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div class="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <h3 class="text-lg font-black text-stone-800">{{ titulo }}</h3>
          <button
            class="grid size-9 place-items-center rounded-xl text-stone-400 transition hover:bg-stone-100 hover:text-stone-600"
            @click="emit('fechar')"
          >
            <X class="size-5" />
          </button>
        </div>
        <div class="max-h-[70vh] overflow-y-auto px-6 py-5">
          <slot />
        </div>
        <div v-if="$slots.footer" class="border-t border-stone-100 bg-stone-50/60 px-6 py-4">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
