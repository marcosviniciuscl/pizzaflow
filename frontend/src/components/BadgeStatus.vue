<script setup lang="ts">
import { computed } from 'vue';
import { STATUS_COR, STATUS_LABEL } from '@/utils/format';

const props = defineProps<{ status: string }>();

const cor = computed(() => STATUS_COR[props.status] ?? '#78716c');
const label = computed(() => STATUS_LABEL[props.status] ?? props.status);
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-black"
    :style="{ backgroundColor: cor + '1a', color: cor }"
  >
    <span class="size-1.5 rounded-full" :style="{ backgroundColor: cor }" />
    {{ label }}
  </span>
</template>
