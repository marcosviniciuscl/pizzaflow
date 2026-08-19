<script setup lang="ts">
defineProps<{
  label: string;
  modelValue: string;
  type?: string;
  placeholder?: string;
  textarea?: boolean;
  required?: boolean;
  maxlength?: number;
  disabled?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [valor: string] }>();
</script>

<template>
  <label class="block">
    <span class="mb-1.5 block text-sm font-bold text-stone-600">
      {{ label }}<span v-if="required" class="text-tomate"> *</span>
    </span>
    <textarea
      v-if="textarea"
      :value="modelValue"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :disabled="disabled"
      rows="3"
      class="w-full resize-none rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm text-stone-800 outline-none transition focus:border-tomate focus:ring-2 focus:ring-tomate/20 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-400"
      @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
    />
    <input
      v-else
      :value="modelValue"
      :type="type ?? 'text'"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :disabled="disabled"
      class="w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm text-stone-800 outline-none transition focus:border-tomate focus:ring-2 focus:ring-tomate/20 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-400"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
  </label>
</template>
