<template>
  <div class="rounded-xl border border-gray-200 bg-white p-4 md:p-6 dark:border-neutral-700 dark:bg-neutral-900"
       :class="{ 'ring-2 ring-blue-500': selected, 'opacity-60': disabled }">
    <h3 :class="['text-base font-semibold', selected ? 'text-blue-600' : 'text-gray-800']">{{ title }}</h3>
    <p class="mt-2 text-sm text-gray-600 first-letter:text-2xl">{{ body }}</p>
  </div>
</template>
<script setup>
defineProps({ title: String, body: String, selected: Boolean, disabled: Boolean });
</script>
