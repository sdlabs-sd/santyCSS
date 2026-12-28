'use strict';
/**
 * SantyCSS class registry: the versioned, machine-readable description of
 * every class, derived from the CSS the build just wrote (never by hand).
 *
 * build.js writes it to dist/santy-registry.json. The class reference search,
 * the homepage CSS tab, the validator, the style generator, the CLI, the MCP
 * server, the ESLint rule and llms-full.txt all read it, so they agree with
 * the CSS and with each other.
 *
 *   {
 *     version, schema, grammar,
 *     policy:      { deprecatedSince, removedIn },
 *     variantSets: [["md","lg",…], …],
 *     classes: {
 *       "padding-24": {
 *         css: "padding: 24px",        declarations of its own plain rule
 *         rules: ["…"],                other rules it takes part in (states, children, media)
 *         category: "spacing",
 *         bundles: "next classic",     which CDN files contain it
 *         variants: [3, 7]             indexes into variantSets: the variants the next and the
 *                                      classic files ship (-1: none; a build step adds any)
 *       }
 *     },
 *     deprecated: { "add-padding-24": "padding-24" },      same CSS, new name
 *     classicComponents: { "make-button": "button" },      replaced, looks different
 *     tokens: { "--santy-…": { light: "…", dark: "…" } }
 *   }
 *
 * No dates or absolute paths, so the same source always gives the same file.
 */
const { walk, splitSelectors, selectorClasses, unescape } = require('./aliases');

const TOKEN = /\.((?:[A-Za-z0-9_-]|\\.)+)/g;
// The classic component starters (STABILITY.md): deprecated, but their
// replacements look different, so tools must not swap them silently.
const CLASSIC_COMPONENTS = {
  'make-button': 'button', 'make-card': 'card', 'make-badge': 'badge', 'make-alert': 'alert',
  'make-input': 'input', 'make-navbar': 'navbar', 'make-modal': 'modal',
};

// Markers other rules look at (.dark .card, .group:hover .x). Listing every rule
// that mentions one would repeat a good part of the bundle under its name.
const MARKERS = new Set(['light', 'dark', 'group', 'peer']);
const baseOf = cls => cls.slice(cls.lastIndexOf(':') + 1);
const squash = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();

const CATEGORIES = [
  ['spacing', /^(padding|margin|gap|space|spacing)(-|$)/],
  ['sizing', /^(width|height|min-(width|height)|max-(width|height)|size|aspect)(-|$)/],
  ['typography', /^(text|font|line-height|letter-spacing|list|drop-cap|word|hyphens|whitespace)(-|$)/],
  ['colors', /^(color|background|gradient|from|via|to|accent|caret|fill|stroke)(-|$)/],
  ['borders', /^(border|radius|outline|divide|ring)(-|$)/],
  ['layout', /^(display|flex|grid|align|justify|place|order|column|columns|container|object|overflow|visibility|float|clear|clearfix|isolate|box|shell|row|col)(-|$)/],
  ['positioning', /^(position|top|bottom|left|right|inset|z-index)(-|$)/],
  ['animations', /^(animation|animate|keyframe)(-|$)/],
  ['effects', /^(shadow|opacity|blur|brightness|contrast|saturate|grayscale|sepia|invert|hue|backdrop|filter|mix|mask|transition|duration|ease|delay|scale|rotate|translate|skew|transform|perspective|cursor|select|pointer|touch|scroll|snap|will-change)(-|$)/],
];
function categoryOf(name) {
  for (const [cat, re] of CATEGORIES) if (re.test(name)) return cat;
  return 'components';
}

/** Map(base class → { own: [declarations], rules: [text] }) for one stylesheet. */
function collect(css) {
  const map = new Map();
  const entry = c => map.get(c) || (map.set(c, { own: [], rules: [] }), map.get(c));
  walk(css, (prelude, body, ctx) => {
    const decl = squash(body).replace(/;\s*$/, '');
    if (!decl) return null;
    const bySelector = new Map();
    for (const raw of splitSelectors(prelude)) {
      const sel = squash(raw);
      for (const [, tok] of sel.matchAll(TOKEN)) {
        const cls = unescape(tok);
        if (cls.includes(':') || /^\d/.test(cls)) continue; // variants are derived, not listed
        if (!bySelector.has(cls)) bySelector.set(cls, new Set());
        bySelector.get(cls).add(sel);
      }
    }
    for (const [cls, sels] of bySelector) {
      const plain = !ctx.length && [...sels].some(s => s === '.' + cls);
      if (plain) entry(cls).own.push(decl);
      const rest = [...sels].filter(s => !(plain && s === '.' + cls));
      if (MARKERS.has(cls)) entry(cls); // listed, without the rules
      if (!rest.length || MARKERS.has(cls)) continue;
      let text = `${rest.join(', ')} { ${decl} }`;
      for (let i = ctx.length - 1; i >= 0; i--) text = `${squash(ctx[i])} { ${text} }`;
      entry(cls).rules.push(text);
    }
    return null;
  });
  return map;
}

/** Later declarations of the same property win, as they do in the cascade. */
function mergeDecls(list) {
  if (list.length < 2) return list[0] || '';
  const seen = new Set();
  const out = [];
  for (const d of list.reverse()) {
    if (seen.has(d)) continue;
    seen.add(d);
    out.unshift(d);
  }
  return out.join('; ');
}

/** Theme custom properties with their light and dark values. */
function collectTokens(uiCSS) {
  const tokens = {};
  walk(uiCSS, (prelude, body, ctx) => {
    const sel = squash(prelude);
    if (!/:root|\.dark|\[data-theme/.test(sel)) return null;
    const dark = /prefers-color-scheme:\s*dark/.test(ctx.join(' ')) || (/\.dark|data-theme="?dark/.test(sel) && !/:not\([^)]*dark/.test(sel));
    for (const m of squash(body).matchAll(/(--santy-[\w-]+)\s*:\s*([^;]+)/g)) {
      const t = tokens[m[1]] || (tokens[m[1]] = {});
      const key = dark ? 'dark' : 'light';
      if (t[key] === undefined) t[key] = m[2].trim();
    }
    return null;
  });
  return Object.fromEntries(Object.entries(tokens).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/**
 * @param {object} o { version, nextCSS, fullCSS, uiCSS, deprecated: { old: new } }
 */
function buildRegistry({ version, nextCSS, fullCSS, uiCSS, deprecated = {} }) {
  const next = collect(nextCSS);
  const full = collect(fullCSS);
  const isOld = c => Object.prototype.hasOwnProperty.call(deprecated, c);

  const variantsOf = css => {
    const map = new Map();
    for (const cls of selectorClasses(css)) {
      const base = baseOf(cls);
      if (base === cls) continue;
      if (!map.has(base)) map.set(base, []);
      map.get(base).push(cls.slice(0, -base.length - 1));
    }
    return map;
  };
  const nextVariants = variantsOf(nextCSS);
  const fullVariants = variantsOf(fullCSS);
  const variantSets = [];
  const setIndex = new Map();
  const indexOfSet = list => {
    if (!list) return -1;
    const key = list.sort().join(' ');
    if (!setIndex.has(key)) { setIndex.set(key, variantSets.length); variantSets.push(list); }
    return setIndex.get(key);
  };

  const names = [...new Set([...next.keys(), ...full.keys()])].filter(c => !isOld(c));
  const out = {};
  for (const name of names.sort()) {
    const src = next.get(name) || full.get(name);
    const e = {};
    if (src && src.own.length) e.css = mergeDecls(src.own);
    if (src && src.rules.length) e.rules = [...new Set(src.rules)];
    e.category = categoryOf(name);
    e.bundles = [next.has(name) && 'next', full.has(name) && 'classic'].filter(Boolean).join(' ');
    const sets = [indexOfSet(nextVariants.get(name)), indexOfSet(fullVariants.get(name))];
    if (sets[0] >= 0 || sets[1] >= 0) e.variants = sets;
    out[name] = e;
  }
  return {
    name: 'santycss',
    schema: 1,
    version,
    grammar: 'property-[modifier]-value',
    policy: { deprecatedSince: '2.10.0', removedIn: '3.0.0' },
    count: Object.keys(out).length,
    variantSets,
    classes: out,
    deprecated,
    classicComponents: Object.fromEntries(Object.entries(CLASSIC_COMPONENTS).filter(([o, n]) => out[o] && out[n])),
    tokens: collectTokens(uiCSS),
  };
}

module.exports = { buildRegistry, categoryOf, CLASSIC_COMPONENTS };
