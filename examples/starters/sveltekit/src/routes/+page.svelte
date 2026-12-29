<script>
  const cards = [
    { title: 'Readable', text: 'Class names are whole words with pixel values.' },
    { title: 'Small', text: 'The build keeps only the classes you use.' },
    { title: 'Yours', text: 'Change the theme with CSS variables.' },
  ];
</script>

<svelte:head><title>SantyCSS + SvelteKit</title></svelte:head>

<main class="shell padding-y-48">
  <h1 class="text-size-32 text-bold color-text">Hello, SantyCSS</h1>
  <p class="text-size-16 color-text-muted margin-top-8">Edit this page and save to see it change.</p>
  <div class="display-grid grid-columns-1 md:grid-columns-3 gap-24 margin-top-24">
    {#each cards as { title, text }}
      <article class="card padding-24 on-hover:shadow-lg transition-normal">
        <h2 class="text-size-18 text-semibold color-text">{title}</h2>
        <p class="text-size-14 color-text-muted margin-top-8">{text}</p>
      </article>
    {/each}
  </div>
  <button class="button button-primary margin-top-37" type="button">Get started</button>
</main>
