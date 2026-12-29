const cards = [
  { title: 'Readable', text: 'Class names are whole words with pixel values.' },
  { title: 'Small', text: 'The build keeps only the classes you use.' },
  { title: 'Yours', text: 'Change the theme with CSS variables.' },
];

export default function Page() {
  return (
    <main className="shell padding-y-48">
      <h1 className="text-size-32 text-bold color-text">Hello, SantyCSS</h1>
      <p className="text-size-16 color-text-muted margin-top-8">Edit this page and save to see it change.</p>
      <div className="display-grid grid-columns-1 md:grid-columns-3 gap-24 margin-top-24">
        {cards.map(({ title, text }) => (
          <article key={title} className="card padding-24 on-hover:shadow-lg transition-normal">
            <h2 className="text-size-18 text-semibold color-text">{title}</h2>
            <p className="text-size-14 color-text-muted margin-top-8">{text}</p>
          </article>
        ))}
      </div>
      <button className="button button-primary margin-top-37" type="button">Get started</button>
    </main>
  );
}
