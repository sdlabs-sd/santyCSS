'use strict';
/**
 * llms.txt and llms-full.txt, written into the site by scripts/build-site.js
 * on every deploy. The class list comes from the class registry and the guide
 * from santycss.context.md, so neither can name a class the CSS doesn't have.
 *
 *   llms.txt       what SantyCSS is, and where to read more (llmstxt.org)
 *   llms-full.txt  the guide, every current class, theme tokens and old names
 */
const { COMPONENTS } = require('./mcp-server');

const SITE = 'https://santycss.com/';
const PAGES = [
  ['llms-full.txt', 'Everything in one file', 'The naming rules, every current class, theme tokens and component markup'],
  ['santycss.context.md', 'Prompt file', 'The naming rules and examples, short enough to paste into a chat'],
  ['docs.html', 'Documentation', 'Install, framework setup, build step, migration, configuration'],
  ['guides/index.html', 'Guides', 'React, Next.js, Vue, Nuxt, SvelteKit, Astro, WordPress, production builds, migration, AI tools and a tutorial'],
  ['guides/ai-benchmark.html', 'AI benchmark', 'How often models write valid classes, with and without the prompt file'],
  ['classes.html', 'Class reference', 'Searchable by class, old name or CSS'],
  ['dist/santy-registry.json', 'Class registry', 'Every class with its CSS, variants, files and replacement, as JSON'],
];
const OPTIONAL = [
  ['reference.html', 'Utility reference', 'Naming rules, spacing, colours, variants and theming, by topic'],
  ['components.html', 'Classic components', 'Components of the classic files, for existing projects'],
  ['icons.html', 'Icons', 'The optional icon font'],
  ['animations.html', 'Animations', 'Every animation class, live'],
  ['changelog.html', 'Changelog', 'Releases'],
];

const link = ([url, name, text]) => `- [${name}](${SITE}${url}): ${text}`;

function llmsTxt(registry) {
  return `# SantyCSS

> A utility-first CSS framework whose class names are whole words with literal pixel values: \`padding-24\` is 24px of padding. It has its own theme and components, and needs no build step.

Version ${registry.version}. Every class is \`property-[modifier]-value\`: \`display-flex\`, \`radius-12\`, \`md:grid-columns-3\`, \`on-hover:shadow-lg\`.
New projects load one file: \`<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-next.min.css">\`, or \`import 'santycss/css/next'\` after \`npm install santycss\`.
Names from before 2.10 (\`make-flex\`, \`add-padding-24\`) are deprecated. Don't write them in new code.

## Docs

${PAGES.map(link).join('\n')}

## Optional

${OPTIONAL.map(link).join('\n')}
`;
}

/** 'padding-{0-20, 24, 32}' for a list of numbers, runs of 3 or more joined. */
function ranges(nums) {
  const out = [];
  const list = [...new Set(nums)].sort((a, b) => a - b);
  for (let i = 0; i < list.length;) {
    let j = i;
    while (list[j + 1] === list[j] + 1) j++;
    if (j - i >= 2) out.push(`${list[i]}-${list[j]}`);
    else for (let k = i; k <= j; k++) out.push(list[k]);
    i = j + 1;
  }
  return out.join(', ');
}

/** Class names as lines: numbered families folded, the rest listed. */
function classLines(names) {
  const families = new Map();
  for (const name of names) {
    const m = name.match(/^(.*-)(\d+)$/);
    const key = m && String(+m[2]) === m[2] ? m[1] : name;
    if (!families.has(key)) families.set(key, []);
    families.get(key).push(key === name ? null : +m[2]);
  }
  const folded = [];
  const single = [];
  for (const [key, nums] of families) {
    if (nums.length > 2) folded.push(`${key}{${ranges(nums)}}`);
    else for (const n of nums) single.push(n === null ? key : key + n);
  }
  return [...folded, ...(single.length ? [single.join(' ')] : [])].join('\n');
}

function llmsFullTxt(registry, context) {
  const next = Object.entries(registry.classes).filter(([, e]) => e.bundles.split(' ').includes('next'));
  const byCategory = new Map();
  for (const [name, e] of next) {
    if (!byCategory.has(e.category)) byCategory.set(e.category, []);
    byCategory.get(e.category).push(name);
  }
  const variants = new Map();
  for (const [, e] of next) {
    if (!e.variants || e.variants[0] < 0) continue;
    for (const v of registry.variantSets[e.variants[0]]) variants.set(v, (variants.get(v) || 0) + 1);
  }
  const old = Object.entries(registry.deprecated).filter(([o]) => !o.includes(':'));
  return `${context.replace(/<!--.*?-->/g, '').trimEnd()}

---

# Reference, generated from the SantyCSS ${registry.version} class registry

## Every class in santy-next.css (${next.length})

\`padding-{0-3, 8}\` stands for \`padding-0\`, \`padding-1\`, \`padding-2\`, \`padding-3\` and \`padding-8\`. The build step also generates other numbers.

${[...byCategory].map(([c, names]) => `### ${c}\n\n\`\`\`\n${classLines(names)}\n\`\`\``).join('\n\n')}

## Variants in santy-next.css

The number of classes each prefix is ready-made for. The build step adds any variant to any class.

${[...variants].map(([v, n]) => `- \`${v}:\` ${n}`).join('\n')}

## Component markup

${Object.entries(COMPONENTS).map(([name, html]) => `### ${name}\n\n\`\`\`html\n${html}\n\`\`\``).join('\n\n')}

## Theme tokens

${Object.entries(registry.tokens).map(([t, v]) => `- \`${t}\`: ${v.light || v.dark}${v.dark && v.light && v.dark !== v.light ? ` (dark: ${v.dark})` : ''}`).join('\n')}

## Old names and their replacements (deprecated since ${registry.policy.deprecatedSince}, removed in ${registry.policy.removedIn})

\`\`\`
${old.map(([o, n]) => `${o} -> ${n}`).join('\n')}
\`\`\`
`;
}

module.exports = { llmsTxt, llmsFullTxt };
