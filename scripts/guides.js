'use strict';
/**
 * Renders guides/*.md into the website (build-site.js calls it).
 *
 * A guide starts with title / description / group lines between --- marks.
 * The Markdown is the plain subset the guides use: headings, paragraphs,
 * lists, tables, fenced code, links, bold and inline code. Extras:
 *   {{file:examples/starters/html/index.html}}         that file, as a code block
 *   {{file:site/examples/x.html#cards}}                its "step:cards" region
 *   {{bench:setup}} and {{bench:groups}}               tables from bench/results.json
 *   {{version}}  {{stat:gz:santy-next.min.css}}        figures from the build
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { nav } = require('./site-nav');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'guides');
const { version } = require('../package.json');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = s => s.toLowerCase().replace(/<[^>]+>|`/g, '').replace(/&\w+;/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');
const kb = n => (n < 1024 * 1000 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`);

function fileBlock(ref) {
  const [file, region] = ref.split('#');
  let text = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
  if (region) {
    const m = text.match(new RegExp(`<!-- step:${region} -->\\n([\\s\\S]*?)\\n[ \\t]*<!-- /step -->`));
    if (!m) throw new Error(`${file} has no step "${region}"`);
    text = m[1];
    const pad = Math.min(...text.split('\n').filter(l => l.trim()).map(l => l.match(/^\s*/)[0].length));
    text = text.split('\n').map(l => l.slice(pad)).join('\n');
  }
  return text.replace(/^[ \t]*<!-- \/?step.*-->\n/gm, '').trimEnd();
}

const SETUPS = { 'santy-memory': 'SantyCSS, no reference', 'santy-ref': 'SantyCSS, reference file', 'santy-ref-corrected': 'SantyCSS, reference and one validator round', tailwind: 'Tailwind v4, no reference' };
function benchTable(kind) {
  const { runs } = JSON.parse(fs.readFileSync(path.join(ROOT, 'bench', 'results.json'), 'utf8'));
  const order = Object.keys(SETUPS);
  const sorted = runs.slice().sort((a, b) => order.indexOf(a.setup) - order.indexOf(b.setup) || a.model.localeCompare(b.model));
  const name = m => `Claude ${m[0].toUpperCase()}${m.slice(1)}`;
  if (kind === 'groups') {
    const groups = Object.keys(sorted[0].byGroup);
    return ['| Setup | Model | ' + groups.join(' | ') + ' |', '|---|---|' + groups.map(() => '---|').join(''),
      ...sorted.map(r => `| ${SETUPS[r.setup]} | ${name(r.model)} | ${groups.map(g => r.byGroup[g]).join(' | ')} |`)].join('\n');
  }
  return ['| Setup | Model | Valid classes | Tasks passed | Checks passed | HTML characters | CSS, gzipped |', '|---|---|---|---|---|---|---|',
    ...sorted.map(r => `| ${SETUPS[r.setup]} | ${name(r.model)} | ${(100 * r.validClassRate).toFixed(1)}% | ${r.tasksPassed} of ${r.tasks} | ${r.checksPassed} of ${r.checks} | ${(r.answerChars / 1000).toFixed(1)}k | ${(r.cssGzip / 1024).toFixed(1)} KB |`)].join('\n');
}
function stat(key) {
  const [kind, file] = key.split(':');
  const buf = fs.readFileSync(path.join(ROOT, 'dist', file));
  return kb(kind === 'gz' ? zlib.gzipSync(buf, { level: 9 }).length : buf.length);
}

function inline(s) {
  const code = [];
  return esc(s).replace(/`([^`]+)`/g, (_, c) => `\u0000${code.push(c) - 1}\u0000`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, h) => `<a href="${h}"${/^https?:/.test(h) ? ' rel="noopener"' : ''}>${t}</a>`)
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${code[i]}</code>`);
}
const block = (lang, text) => `<div class="code"><button type="button" class="copy" data-copy-code>Copy</button><pre tabindex="0"><code${lang ? ` class="language-${lang}"` : ''}>${esc(text)}</code></pre></div>`;

function expand(md) {
  return md.replace(/\{\{version\}\}/g, version).replace(/\{\{stat:([^}]+)\}\}/g, (_, k) => stat(k)).replace(/\{\{bench:(\w+)\}\}/g, (_, k) => benchTable(k))
    .replace(/^\{\{file:([^}]+)\}\}$/gm, (_, f) => `\`\`\`${path.extname(f.split('#')[0]).slice(1)}\n${fileBlock(f)}\n\`\`\``);
}
function markdown(md) {
  const lines = md.split('\n');
  const out = [];
  const toc = [];
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    let m;
    if (!l.trim()) { i++; continue; }
    if ((m = l.match(/^```(\w*)$/))) {
      const body = [];
      for (i++; lines[i] !== '```'; i++) { if (i >= lines.length) throw new Error('unclosed code block'); body.push(lines[i]); }
      i++;
      out.push(block(m[1], body.join('\n')));
    } else if ((m = l.match(/^(##+) (.+)$/))) {
      const id = slug(m[2]);
      if (m[1].length === 2) toc.push([id, inline(m[2])]);
      out.push(`<h${m[1].length} id="${id}">${inline(m[2])}</h${m[1].length}>`);
      i++;
    } else if (l.startsWith('|')) {
      const rows = [];
      for (; lines[i] && lines[i].startsWith('|'); i++) rows.push(lines[i].replace(/^\||\|\s*$/g, '').split(/(?<!\\)\|/).map(c => inline(c.trim().replace(/\\\|/g, '|'))));
      const [head, , ...body] = rows;
      out.push(`<div class="table-scroll" tabindex="0" role="region" aria-label="Table: ${head[0].replace(/<[^>]+>/g, '')}"><table><thead><tr>${head.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if (/^(- |\d+\. )/.test(l)) {
      const tag = l.startsWith('- ') ? 'ul' : 'ol';
      const items = [];
      for (; lines[i] && /^(- |\d+\. |  )/.test(lines[i]); i++) {
        if (/^(- |\d+\. )/.test(lines[i])) items.push(lines[i].replace(/^(- |\d+\. )/, ''));
        else items[items.length - 1] += ' ' + lines[i].trim();
      }
      out.push(`<${tag}>${items.map(t => `<li>${inline(t)}</li>`).join('')}</${tag}>`);
    } else {
      const p = [];
      for (; lines[i] && lines[i].trim() && !/^(```|#|\||- |\d+\. )/.test(lines[i]); i++) p.push(lines[i]);
      if (!p.length) throw new Error(`can't render: ${l}`);
      out.push(`<p>${inline(p.join(' '))}</p>`);
    }
  }
  return { html: out.join('\n'), toc };
}

function load() {
  return fs.readdirSync(DIR).filter(f => f.endsWith('.md')).map(f => {
    const [, front, body] = fs.readFileSync(path.join(DIR, f), 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const meta = Object.fromEntries(front.split('\n').map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
    return { name: f.slice(0, -3), order: Number(meta.order || 99), ...meta, body: expand(body) };
  }).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

const GROUPS = ['Start', 'Frameworks', 'Build', 'AI', 'Project'];
function page(g, guides, content, toc) {
  const file = `guides/${g.name}.html`;
  const url = `https://santycss.com/${file}`;
  const list = GROUPS.map(name => `<h2>${name}</h2><ul>${guides.filter(x => x.group === name).map(x => `<li><a href="${x.name}.html"${x === g ? ' aria-current="page"' : ''}>${esc(x.short || x.title)}</a></li>`).join('')}</ul>`).join('\n');
  const ld = { '@context': 'https://schema.org', '@type': 'TechArticle', headline: g.title, description: g.description, url, about: { '@type': 'SoftwareApplication', name: 'SantyCSS', softwareVersion: version, applicationCategory: 'DeveloperApplication' } };
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(g.title)} | SantyCSS</title>
  <meta name="description" content="${esc(g.description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="SantyCSS">
  <meta property="og:title" content="${esc(g.title)}">
  <meta property="og:description" content="${esc(g.description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="https://santycss.com/assest/og.png">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
  <link rel="icon" type="image/png" href="../assest/santy_css.png">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/santycss@${version}/dist/santy.css">
  <link rel="stylesheet" href="../site.css">
  <link rel="stylesheet" href="../guides.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="container display-flex align-center justify-between padding-y-14">
    <a href="../index.html" class="brand"><img src="../assest/logo-192.webp" alt="" width="36" height="36">SantyCSS <span class="ver">v${version}</span></a>
    <button class="nav-hamburger" type="button" aria-label="Toggle menu" onclick="toggleMobileNav()">
      <svg id="ham-icon" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      <svg id="ham-close" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" style="display:none" aria-hidden="true"><path d="M6 18L18 6M6 6l12 12"/></svg>
    </button>
    ${nav(file, '../')}
  </div>
</header>
<div class="guide container">
  <aside class="guide-list" aria-label="Guides">
${list}
  </aside>
  <main id="main" class="prose">
    <h1>${esc(g.title)}</h1>
    <p class="lead">${inline(g.description)}</p>
${toc.length > 2 ? `<nav class="toc" aria-label="On this page"><strong>On this page</strong><ul>${toc.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ul></nav>` : ''}
${content}
    <p class="edit"><a href="https://github.com/sdlabs-sd/santyCSS/blob/main/${g.name === 'index' ? 'scripts/guides.js' : `guides/${g.name}.md`}">Suggest a change to this page</a></p>
  </main>
</div>
<script src="../site-nav.js"></script>
</body>
</html>
`;
}

function build(out) {
  const guides = load();
  const bad = guides.filter(g => !GROUPS.includes(g.group));
  if (bad.length) throw new Error(`unknown group in ${bad.map(g => g.name)}`);
  fs.mkdirSync(path.join(out, 'guides'), { recursive: true });
  for (const g of guides) {
    const { html, toc } = markdown(g.body);
    fs.writeFileSync(path.join(out, 'guides', `${g.name}.html`), page(g, guides, html, toc));
  }
  const index = { name: 'index', title: 'SantyCSS guides', description: 'Set up SantyCSS in your framework, build your first page, move an existing site over, and use it with AI tools.' };
  const cards = GROUPS.map(n => `<h2 id="${slug(n)}">${n}</h2>\n<div class="cards">${guides.filter(g => g.group === n).map(g => `<a href="${g.name}.html"><strong>${esc(g.title)}</strong><span>${esc(g.description)}</span></a>`).join('')}</div>`).join('\n');
  fs.writeFileSync(path.join(out, 'guides', 'index.html'), page(index, guides, cards, []));
  return ['index', ...guides.map(g => g.name)].map(n => `guides/${n}.html`);
}
module.exports = { build, load };
