'use strict';
/**
 * `@apply` support for SantyCSS (v2.9.0)
 *
 * Compose utilities into a semantic class, the way Tailwind's @apply does:
 *
 *   .card-promo {
 *     @apply add-padding-24 round-corners-12 add-shadow-md background-white;
 *     border-top: 3px solid var(--santy-primary);
 *   }
 *
 * becomes
 *
 *   .card-promo {
 *     padding: 24px;
 *     border-radius: 12px;
 *     box-shadow: …;
 *     background-color: #fff;
 *     border-top: 3px solid var(--santy-primary);
 *   }
 *
 * Implemented by indexing the generated stylesheet and inlining each utility's
 * declarations; classes the stylesheet lacks (padding-13, arbitrary values)
 * come from the JIT engine. Utilities that only exist inside a media query or
 * with a pseudo-class cannot be flattened into a plain rule, so those are
 * left as `@apply …;` and reported rather than silently dropped.
 */

/** Strip CSS comments so they cannot confuse the brace scanner. */
function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/**
 * Index every top-level `.class { … }` rule into { className: declarations }.
 *
 * Only rules at nesting depth 0 are indexed: anything inside `@media`,
 * `@supports` or `@container` is conditional and cannot be inlined safely.
 * Selectors carrying a combinator or pseudo-class are skipped for the same reason.
 */
function buildIndex(css) {
  const src = stripComments(css);
  const index = Object.create(null);
  let depth = 0;
  let i = 0;
  let ruleStart = 0;

  while (i < src.length) {
    const ch = src[i];

    if (ch === '{') {
      if (depth === 0) {
        const prelude = src.slice(ruleStart, i).trim();
        const bodyStart = i + 1;
        // Find the matching close brace.
        let d = 1;
        let j = bodyStart;
        while (j < src.length && d > 0) {
          if (src[j] === '{') d++;
          else if (src[j] === '}') d--;
          j++;
        }
        const body = src.slice(bodyStart, j - 1);

        if (!prelude.startsWith('@')) {
          for (let sel of prelude.split(',')) {
            sel = sel.trim();
            // A lone class selector, nothing else: `.add-padding-24`
            const m = /^\.((?:[\w-]|\\.)+)$/.exec(sel);
            if (!m) continue;
            const name = m[1].replace(/\\/g, '');
            const decls = body.trim().replace(/;\s*$/, '');
            if (!decls) continue;
            // Later definitions win, matching cascade order.
            index[name] = decls;
          }
          i = j;
          ruleStart = i;
          continue;
        }
        // At-rule: skip its whole block, we do not index conditional utilities.
        i = j;
        ruleStart = i;
        continue;
      }
      depth++;
    } else if (ch === '}') {
      if (depth > 0) depth--;
      ruleStart = i + 1;
    }
    i++;
  }

  return index;
}

// The JIT engine (santy-jit.js) builds plain classes the stylesheet lacks
// (padding-13, width-[calc(100%-2rem)]), using the index for anything else.
let jitEngine;
function jit() {
  if (jitEngine === undefined) {
    try {
      const engine = require('../santy-jit.js');
      jitEngine = engine && typeof engine.generateRule === 'function' ? engine : null;
    } catch (e) { jitEngine = null; }
  }
  return jitEngine;
}

/** True when `name` carries a variant (`md:x`, `on-hover:x`), ignoring colons inside [...]. */
function hasVariant(name) {
  let depth = 0;
  for (const c of name) {
    if (c === '[') depth++;
    else if (c === ']') depth--;
    else if (c === ':' && depth === 0) return true;
  }
  return false;
}

/**
 * Declarations for a class the index lacks, from the JIT, or null. Only a
 * rule that is exactly `.<the class>{…}` can be inlined; anything with a
 * pseudo-element, a child selector or a media query cannot.
 */
function generatedDecls(name, index) {
  const engine = jit();
  if (!engine || hasVariant(name)) return null;
  let rule;
  try { rule = engine.generateRule(name, { lookup: n => index[n] || null }); } catch (e) { return null; }
  if (!rule) return null;
  const open = rule.indexOf('{');
  const sel = rule.slice(0, open).trim();
  if (!/^\.(?:[\w-]|\\.)+$/.test(sel) || sel.slice(1).replace(/\\(.)/g, '$1') !== name) return null;
  const body = rule.slice(open + 1, rule.lastIndexOf('}'));
  if (body.includes('{')) return null;
  return body.trim().replace(/;\s*$/, '') || null;
}

/** The JIT builds some rule for `name`, inlinable or not. */
function generatesAnything(name, index) {
  const engine = jit();
  try { return !!(engine && engine.generateRule(name, { lookup: n => index[n] || null })); } catch (e) { return false; }
}

/** Declarations `@apply <name>` would inline, or null when it can't. */
function resolveApply(name, index) {
  return index[name] || generatedDecls(name, index);
}

/**
 * Expand every `@apply …;` in `css` using `index`.
 * Returns { css, warnings }. A class that can't be inlined (a variant, or a
 * name neither the index nor the JIT knows) is left in place as
 * `@apply <class>;` with a warning, so nothing disappears silently.
 */
function expandApply(css, index) {
  const warnings = [];

  const out = css.replace(/@apply\s+([^;{}]+);?/g, (match, list) => {
    const classes = list.trim().split(/\s+/).filter(Boolean);
    const decls = [];
    const left = [];

    for (const raw of classes) {
      // `!important` suffix, Tailwind style.
      const important = raw.endsWith('!');
      const name = important ? raw.slice(0, -1) : raw;

      const found = resolveApply(name, index);
      if (!found) {
        left.push(raw);
        warnings.push(
          hasVariant(name)
            ? `@apply ${name}: variant utilities cannot be inlined — they need a media query or pseudo-class. Left as \`@apply ${name};\`. Write the variant on the element instead.`
            : generatesAnything(name, index)
              ? `@apply ${name}: this utility styles children or a pseudo-element, so it cannot be inlined into one rule. Left as \`@apply ${name};\`. Put the class on the element instead.`
              : `@apply ${name}: unknown class. Left as \`@apply ${name};\`.`
        );
        continue;
      }
      decls.push(
        important
          ? found.split(';').filter(Boolean).map(d => d.trim() + ' !important').join('; ')
          : found
      );
    }

    return (decls.length ? decls.join('; ') + ';' : '') + (left.length ? `${decls.length ? ' ' : ''}@apply ${left.join(' ')};` : '');
  });

  return { css: out, warnings };
}

module.exports = { buildIndex, expandApply, resolveApply, hasVariant, stripComments };
