'use strict';
/**
 * A small, conservative CSS minifier for the SantyCSS build.
 *
 * It replaces the old chain of regexes, which deleted the space in
 * `.view-transition-fade ::view-transition-old(root)` and `.a :hover` (turning
 * a descendant selector into a compound one) and dropped `/*! … *\/` banners.
 *
 * What it does:
 *   - keeps strings, url(…) and backslash escapes byte for byte
 *   - keeps `/*! … *\/` comments, drops the others
 *   - collapses whitespace; trims it around `{ } ; ,` everywhere, around the
 *     `> ~ +` combinators in selectors, and after `:` in declarations
 *   - drops the `;` before `}`
 * What it never does: remove a space in a selector other than next to `,` or a
 * combinator (so descendant combinators survive), touch spaces inside a value
 * other than after `,` (so `calc(1px + 2px)` survives), drop empty rules, or
 * reorder/merge anything.
 */

function minifyCSS(css) {
  const n = css.length;
  // 1. Split into segments at top-level `{`, `}`, `;` (outside strings,
  //    parentheses and comments), keeping /*! comments as their own segments.
  const out = [];
  const kept = []; // strings, url(…) and escapes, restored verbatim at the end
  const protect = (text) => { kept.push(text); return '\u0000' + (kept.length - 1) + '\u0001'; };
  let seg = '';
  let depth = 0; // parenthesis depth
  const flush = (term) => {
    out.push({ text: seg, term });
    seg = '';
  };
  for (let i = 0; i < n; i++) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      const stop = end === -1 ? n : end + 2;
      if (css[i + 2] === '!') {
        if (seg.trim()) seg += ' ';
        out.push({ text: seg, term: '' }); seg = '';
        out.push({ comment: css.slice(i, stop) });
      } else {
        seg += ' ';
      }
      i = stop - 1;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && css[j] !== c) { if (css[j] === '\\') j++; j++; }
      seg += protect(css.slice(i, j + 1));
      i = j;
      continue;
    }
    if (c === '\\') {
      // CSS escape: `\:` or a hex escape whose single trailing space belongs to it.
      let j = i + 1;
      if (/[0-9a-fA-F]/.test(css[j] || '')) {
        while (j < n && j - i <= 6 && /[0-9a-fA-F]/.test(css[j])) j++;
        if (css[j] === ' ') j++;
        seg += protect(css.slice(i, j));
        i = j - 1;
      } else {
        seg += protect(css.slice(i, j + 1));
        i = j;
      }
      continue;
    }
    if (c === '(') {
      // url(…) without quotes is opaque.
      if (/url$/i.test(seg) && !/^\s*["']/.test(css.slice(i + 1, i + 3))) {
        const end = css.indexOf(')', i);
        seg += protect(css.slice(i, end + 1));
        i = end;
        continue;
      }
      depth++;
    } else if (c === ')') depth--;
    if (!depth && (c === '{' || c === '}' || c === ';')) { flush(c); continue; }
    seg += c;
  }
  if (seg.trim()) flush('');

  // 2. Minify each segment by role.
  let res = '';
  for (let k = 0; k < out.length; k++) {
    const s = out[k];
    if (s.comment) { res += s.comment + '\n'; continue; }
    let t = s.text.replace(/\s+/g, ' ').trim();
    if (s.term === '{') {
      t = t.startsWith('@') ? atPrelude(t) : selector(t);
    } else if (t) {
      t = declaration(t);
    }
    if (s.term === '}' && res.endsWith(';') && !t) res = res.slice(0, -1);
    res += t + s.term;
  }
  return res.replace(/\u0000(\d+)\u0001/g, (m, i) => kept[+i]).trim();
}

// Protected spans (strings, url(), escapes) are placeholders here, so the
// regexes below never see their whitespace or punctuation.
function selector(t) {
  return t
    .replace(/ ?, ?/g, ',')
    .replace(/ ?([>~+]) ?/g, '$1');
}
function atPrelude(t) {
  return t
    .replace(/ ?, ?/g, ',')
    .replace(/\( /g, '(').replace(/ \)/g, ')')
    .replace(/: /g, ':');
}
function declaration(t) {
  const c = t.indexOf(':');
  if (c === -1) return t;
  const prop = t.slice(0, c).trim();
  let val = t.slice(c + 1).trim();
  val = val.replace(/, /g, ',').replace(/ !important$/i, '!important');
  return prop + ':' + val;
}

module.exports = { minifyCSS };
