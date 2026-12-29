/**
 * SantyCSS class validator: one deterministic answer to "is this class real,
 * and what CSS does it produce?" for the CLI, the MCP server, the ESLint rule,
 * the style generator and the website.
 *
 * createTools({ registry, jit, naming, convert }) → {
 *   validate(cls)      { class, status, css, replacement, message, bundles, … }
 *   validateAll(list)  { valid, results, summary }
 *   css(cls)           real CSS text for one class, or null
 *   search(query, n)   ranked matches: names, old names, variants, declarations
 * }
 *
 * Statuses:
 *   valid            a current name (`bundles` says which CDN files have it;
 *                    empty means the build step or the JIT has to generate it)
 *   deprecated       a pre-2.10 alias that still works; `replacement` is the new name
 *                    (`looksDifferent: true` when the CSS is not the same: classic
 *                    components such as make-button)
 *   invalid-variant  the class exists, but a variant in front of it does not
 *   unknown          no such class; `suggestions` lists the closest real ones, and
 *                    `likelyTypo` is set when it is one edit from a real name or a
 *                    Tailwind class, so tools can ignore your own class names
 *
 * No I/O and no dependencies: build.js bundles this file for the browser
 * (dist/santy-tools.js), and lib/tools.js loads it in Node.
 */
'use strict';

function createTools({ registry, jit, naming, convert }) {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const classes = registry.classes;
  const names = Object.keys(classes);
  const deprecated = registry.deprecated;
  const classic = registry.classicComponents || {};
  const oldNames = Object.keys(deprecated);
  const aliases = {};
  for (const o of oldNames) (aliases[deprecated[o]] = aliases[deprecated[o]] || []).push(o);
  const variantNames = new Set(Object.keys(jit.VARIANTS));
  registry.variantSets.forEach(set => set.forEach(v => v.split(':').forEach(x => variantNames.add(x))));

  const lookup = n => (own(classes, n) && !classes[n].rules && classes[n].css) || null;
  const generated = cls => {
    try { return jit.generateRules(cls, { lookup }); } catch (e) { return null; }
  };
  const pretty = rule => rule.replace(/\s*\{\s*/g, ' { ').replace(/;?\s*\}/g, '; }').replace(/; \}(?=; \}|\s*;)/g, '; }').replace(/\}; \}/g, '} }').replace(/([;{]) *([\w-]+):(?=\S)/g, '$1 $2: ').replace(/;(?=\S)/g, '; ');

  /** Which CDN files contain this exact class, variants included. */
  function bundlesOf(prefix, base) {
    const e = own(classes, base) ? classes[base] : null;
    if (!e) return [];
    const has = e.bundles.split(' ');
    if (!prefix) return has.filter(Boolean);
    if (!e.variants) return [];
    return ['next', 'classic'].filter((b, i) => e.variants[i] >= 0 && registry.variantSets[e.variants[i]].includes(prefix));
  }

  /** CSS for a current name: the bundle's own rules, or the generator's. */
  function css(cls) {
    const parts = jit.splitVariants(cls);
    const base = parts[parts.length - 1];
    if (parts.length === 1 && own(classes, cls)) {
      const e = classes[cls];
      const own_ = e.css ? [`.${jit.esc(cls)} { ${e.css}; }`] : [];
      return own_.concat(e.rules || []).join('\n');
    }
    const g = generated(cls);
    if (g) return g.rules.map(pretty).join('\n');
    return own(classes, base) && parts.length === 1 ? css(base) : null;
  }

  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      let best = i;
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (row[j] < best) best = row[j];
      }
      if (best > max) return max + 1;
      prev = row;
    }
    return prev[b.length];
  }
  function closest(word, pool, n = 3) {
    const max = word.length < 5 ? 1 : 2;
    const hits = [];
    for (const c of pool) {
      const d = distance(word, c, max);
      if (d <= max) hits.push([d, c]);
    }
    return hits.sort((a, b) => a[0] - b[0] || a[1].length - b[1].length || (a[1] < b[1] ? -1 : 1)).slice(0, n).map(h => h[1]);
  }

  // "property: value" → the simplest class that sets it, built on first use.
  let byDecl = null;
  function declIndex() {
    if (byDecl) return byDecl;
    byDecl = {};
    const size = {};
    for (const n of names) {
      if (classes[n].rules || !classes[n].css || own(classic, n)) continue;
      const decls = [...new Set(classes[n].css.split(/;\s*/).filter(Boolean))];
      if (decls.length > 2) continue;
      for (const d of decls) {
        const cost = decls.length * 100 + n.length;
        if (!own(byDecl, d) || cost < size[d]) { byDecl[d] = n; size[d] = cost; }
      }
    }
    return byDecl;
  }
  /**
   * The class for a name written as raw CSS, which is how people and models
   * guess: white-space-nowrap → text-nowrap, font-size-18 → text-size-18.
   */
  function fromCss(base) {
    const real = n => own(classes, n) || !!generated(n);
    for (const [from, to] of CSS_PREFIXES) {
      if (!base.startsWith(from + '-')) continue;
      let v = base.slice(from.length + 1);
      if (from === 'line-height' && /^\d\.\d+$/.test(v)) v = String(Math.round(v * 100));
      v = v.replace(/^-(?=\d)/, 'minus-').replace(/^(\d+)px$/, '$1');
      if (to + '-' + v !== base && real(to + '-' + v)) return to + '-' + v;
    }
    const index = declIndex();
    for (let i = base.indexOf('-'); i > 0; i = base.indexOf('-', i + 1)) {
      const prop = base.slice(0, i);
      const v = base.slice(i + 1);
      for (const d of [`${prop}: ${v}`, `${prop}: ${v}px`, `${prop}: ${v.replace(/-/g, ' ')}`]) {
        if (own(index, d) && index[d] !== base) return index[d];
      }
    }
    return null;
  }

  /** The current name for an old base name, or null when it isn't an old name. */
  function renamed(base) {
    if (own(deprecated, base)) return deprecated[base];
    if (own(classes, base)) return null;
    // Old spellings with values the bundle lacks: add-padding-137 → padding-137.
    const n = naming.toNew(base);
    return n && (own(classes, n) || generated(n)) ? n : null;
  }

  function validate(cls) {
    const res = { class: cls, status: 'unknown' };
    if (typeof cls !== 'string' || !cls || /\s/.test(cls)) {
      return Object.assign(res, { message: 'Not a single class name.' });
    }
    const parts = jit.splitVariants(cls);
    const base = parts.pop();
    const prefix = parts.join(':');
    const current = renamed(base) || base;
    const name = prefix ? prefix + ':' + current : current;
    const exists = own(classes, current) || !!generated(current);

    if (!exists) {
      const conv = convert ? convert(cls) : null;
      const css_ = conv && conv !== cls ? null : fromCss(base);
      if (conv && conv !== cls) { res.suggestions = [conv]; res.likelyTypo = true; }
      else if (css_) { res.suggestions = [prefix ? prefix + ':' + css_ : css_]; res.likelyTypo = true; }
      else {
        const pool = closest(base, names);
        if (pool.length) {
          res.suggestions = pool.map(s => (prefix ? prefix + ':' + s : s));
          // One letter off a real name. Further away it is as likely your own class.
          res.likelyTypo = base.length > 5 && /[a-z]{3,}-/.test(base) && distance(base, pool[0], 1) === 1;
        }
      }
      res.message = `Unknown class "${cls}".` + (res.suggestions ? ` Did you mean ${res.suggestions.join(', ')}?` : '');
      return res;
    }

    const bundles = bundlesOf(prefix, current);
    const badVariant = parts.find(v => !variantNames.has(v) && !/\[/.test(v));
    const rules = prefix ? generated(name) : true;
    if (badVariant || (!rules && !bundles.length)) {
      res.status = 'invalid-variant';
      if (badVariant) {
        res.variant = badVariant;
        const s = VARIANT_HINTS[badVariant] ? [VARIANT_HINTS[badVariant]] : closest(badVariant, variantNames);
        if (s.length) res.suggestions = s.map(v => parts.map(p => (p === badVariant ? v : p)).join(':') + ':' + current);
        res.message = `Unknown variant "${badVariant}:" in "${cls}".` + (res.suggestions ? ` Did you mean ${res.suggestions[0]}?` : '');
      } else {
        res.variant = prefix;
        res.message = `"${prefix}:" can't be applied to "${current}".`;
      }
      return res;
    }

    res.name = name;
    res.css = css(name);
    res.bundles = bundles;
    if (own(classes, current)) res.category = classes[current].category;
    if (current !== base) {
      return Object.assign(res, {
        status: 'deprecated',
        replacement: name,
        message: `"${cls}" is a deprecated alias of "${name}" (since ${registry.policy.deprecatedSince}, removed in ${registry.policy.removedIn}).`,
      });
    }
    if (own(classic, cls)) {
      return Object.assign(res, {
        status: 'deprecated',
        replacement: classic[cls],
        looksDifferent: true,
        message: `"${cls}" is a classic component (removed in ${registry.policy.removedIn}). Use "${classic[cls]}", which has the current theme's look.`,
      });
    }
    res.status = 'valid';
    if (!prefix && aliases[current]) res.aliases = aliases[current];
    if (!bundles.length) res.message = 'Not in the CDN files: needs the build step (generate, Vite, PostCSS) or the JIT.';
    else if (!bundles.includes('next')) res.message = 'Only in the classic bundle (santy.css), not in santy-next.css.';
    return res;
  }

  function validateAll(input) {
    const list = [...new Set(Array.isArray(input) ? input : String(input).split(/\s+/))].filter(Boolean);
    const results = list.map(validate);
    const summary = { total: results.length, valid: 0, deprecated: 0, 'invalid-variant': 0, unknown: 0 };
    results.forEach(r => { summary[r.status]++; });
    return { version: registry.version, valid: summary.valid === summary.total, summary, results };
  }

  /**
   * Class search. An exact name comes first (current, old, with a variant or
   * with a value only the build step has), then prefix, substring and, for
   * queries like "padding: 24px", declaration matches.
   */
  function search(query, limit = 20) {
    // "padding-{n}", as the reference writes patterns, means every padding-….
    const q = String(query).trim().toLowerCase().replace(/^\./, '').replace(/\{(?!utility|class|cls)[^}]*\}?.*$/, '').replace(/\{.*$/, '');
    if (!q) return { version: registry.version, total: 0, results: [] };
    const seen = new Set();
    const hits = [];
    const add = (rank, r) => { if (!seen.has(r.class)) { seen.add(r.class); hits.push([rank, r]); } };
    const exact = /\s/.test(q) ? null : validate(q);
    if (exact && (exact.status === 'valid' || exact.status === 'deprecated')) add(0, exact);
    if (exact && exact.status === 'deprecated') add(0, validate(exact.replacement));

    const colon = q.lastIndexOf(':');
    const decl = /:\s|\s|;/.test(q) ? q.replace(/\s*:\s*/, ': ').replace(/;$/, '') : null;
    const prefix = !decl && colon > 0 ? q.slice(0, colon) : '';
    const term = prefix ? q.slice(colon + 1) : q;
    const wrap = n => (prefix ? prefix + ':' + n : n);
    const rest = [];
    const words = term.split(/[\s-]+/).filter(Boolean);
    for (const n of names) {
      if (decl) {
        const c = (classes[n].css || '').toLowerCase();
        if (c === decl) rest.push([1, n]);
        else if (c.includes(decl)) rest.push([2, n]);
        else if (words.every(w => n.includes(w))) rest.push([4, n]);
        continue;
      }
      if (n === term) rest.push([1, n]);
      else if (n.startsWith(term)) rest.push([2, n]);
      else if (n.includes(term)) rest.push([3, n]);
      else if ((aliases[n] || []).some(a => a.startsWith(term))) rest.push([3, n]);
      else if (words.length > 1 && words.every(w => n.includes(w))) rest.push([4, n]);
      else if ((aliases[n] || []).some(a => a.includes(term))) rest.push([5, n]);
    }
    const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });
    rest.sort((a, b) => a[0] - b[0] || natural(a[1], b[1]));
    let total = hits.length;
    for (const [rank, n] of rest) {
      const c = wrap(n);
      if (seen.has(c)) continue;
      if (hits.length >= limit) { total++; continue; }
      const r = validate(c);
      if (r.status !== 'valid' && !r.looksDifferent) continue;
      total++;
      add(rank, r);
    }
    return { version: registry.version, total, results: hits.map(h => h[1]), suggestions: hits.length ? [] : (exact && exact.suggestions) || [] };
  }

  return { registry, validate, validateAll, css, search, version: registry.version };
}

// CSS property names that differ from the word SantyCSS uses for them.
const CSS_PREFIXES = [
  ['font-size', 'text-size'], ['font-weight', 'text-weight'], ['border-radius', 'radius'], ['border-width', 'border'],
  ['border-left-width', 'border-left'], ['border-right-width', 'border-right'], ['border-top-width', 'border-top'], ['border-bottom-width', 'border-bottom'],
  ['grid-template-columns', 'grid-columns'], ['grid-template-rows', 'grid-rows'], ['background-color', 'background'], ['transition-duration', 'transition'],
  ['line-height', 'line-height'], ['margin', 'margin'], ['margin-top', 'margin-top'], ['margin-right', 'margin-right'], ['margin-bottom', 'margin-bottom'], ['margin-left', 'margin-left'],
];

// Variants people (and models) bring from other frameworks.
const VARIANT_HINTS = {
  'on-group-hover': 'group-hover', hover: 'on-hover', focus: 'on-focus', active: 'on-active', disabled: 'on-disabled', checked: 'on-checked',
  first: 'on-first', last: 'on-last', odd: 'on-odd', even: 'on-even', '2xl': 'xxl',
  'focus-visible': 'on-focus-visible', 'focus-within': 'on-focus-within', mobile: 'on-mobile', tablet: 'on-tablet', desktop: 'on-desktop',
};

module.exports = { createTools };
