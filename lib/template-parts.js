'use strict';
/**
 * Split a class attribute into plain stretches and server/template syntax:
 * {{ x }}, {% x %}, <?php … ?>, <% … %> and ${…}.
 *
 *   splitTemplateParts('a {{ b }} c')  →  ['a ', '{{ b }}', ' c']
 *
 * Odd indexes are template parts, as with String#split on a capturing regex.
 * The regex the migrators used before v2.13 (`\{\{[\s\S]*?\}\}|…`) retried
 * its lazy match from every opener, so an attribute with many unclosed `{{`
 * took seconds. This walks the text once: an opener without a closer ends
 * the search, and the rest is plain text.
 */

const PAIRS = [['{{', '}}'], ['{%', '%}'], ['<?', '?>'], ['<%', '%>'], ['${', '}']];

function splitTemplateParts(text) {
  const parts = [];
  let plainStart = 0;
  let i = 0;
  // Next position of each opener, refreshed only once i passes it, so an
  // opener that never appears is searched for once, not once per part.
  const next = PAIRS.map(() => -2);
  while (i < text.length) {
    // The earliest opener from i.
    let best = -1;
    let pair = null;
    PAIRS.forEach((p, k) => {
      if (next[k] !== -1 && next[k] < i) next[k] = text.indexOf(p[0], i);
      const at = next[k];
      if (at !== -1 && (best === -1 || at < best)) { best = at; pair = p; }
    });
    if (best === -1) break;
    const close = text.indexOf(pair[1], best + pair[0].length);
    if (close === -1) break; // unclosed: everything after is plain text
    const end = close + pair[1].length;
    parts.push(text.slice(plainStart, best), text.slice(best, end));
    plainStart = i = end;
  }
  parts.push(text.slice(plainStart));
  return parts;
}

module.exports = { splitTemplateParts };
