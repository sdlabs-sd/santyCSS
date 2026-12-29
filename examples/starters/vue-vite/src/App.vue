<script setup>
const cards = [
  { title: 'Readable', text: 'Class names are whole words with pixel values.' },
  { title: 'Small', text: 'The build keeps only the classes you use.' },
  { title: 'Yours', text: 'Change the theme with CSS variables.' },
];
</script>

<template>
  <main class="shell padding-y-48">
    <h1 class="text-size-32 text-bold color-text">Hello, SantyCSS</h1>
    <p class="text-size-16 color-text-muted margin-top-8">Edit this page and save to see it change.</p>
    <div class="display-grid grid-columns-1 md:grid-columns-3 gap-24 margin-top-24">
      <article v-for="card in cards" :key="card.title" class="card padding-24 on-hover:shadow-lg transition-normal">
        <h2 class="text-size-18 text-semibold color-text">{{ card.title }}</h2>
        <p class="text-size-14 color-text-muted margin-top-8">{{ card.text }}</p>
      </article>
    </div>
    <button class="button button-primary margin-top-37" type="button">Get started</button>
  </main>
</template>
