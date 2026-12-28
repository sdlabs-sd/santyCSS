/**
 * Class lookup for the site's pages, on top of dist/santy-tools.js and
 * dist/santy-registry.json: the same data the CLI, MCP server and ESLint rule
 * use, so a search here shows the CSS that actually ships.
 *
 *   SantyLookup.attach({ input, output, limit, count, onResult })
 *   SantyLookup.cssFor(html, tools) → { css, unknown, deprecated }
 */
(function () {
'use strict';

function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function styles() {
  if (document.getElementById('santy-lookup-css')) return;
  var s = el('style');
  s.id = 'santy-lookup-css';
  s.textContent =
    '.sl-item{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:12px 14px;margin:0 0 8px;text-align:left}' +
    '.sl-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px}' +
    '.sl-name{font:600 13px ui-monospace,monospace;color:#1d4ed8;background:#eff6ff;border:0;border-radius:6px;padding:4px 9px;cursor:pointer;overflow-wrap:anywhere;text-align:left}' +
    '.sl-name:focus-visible{outline:3px solid #2563eb;outline-offset:2px}' +
    '.sl-tag{font-size:11.5px;font-weight:600;border-radius:99px;padding:2px 9px;background:#f3f4f6;color:#374151}' +
    '.sl-tag.ok{background:#dcfce7;color:#166534}.sl-tag.old{background:#fef3c7;color:#92400e}' +
    '.sl-css{margin:8px 0 0;font:12.5px/1.6 ui-monospace,monospace;color:#374151;white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto;background:none;padding:0}' +
    '.sl-note{margin:6px 0 0;font-size:13px;color:#4b5563;line-height:1.5}' +
    '.dark .sl-item{background:#1f2937;border-color:#374151}.dark .sl-css,.dark .sl-note{color:#d1d5db}';
  document.head.appendChild(s);
}

function nameButton(name) {
  var b = el('button', 'sl-name', name);
  b.type = 'button';
  b.title = 'Copy ' + name;
  b.addEventListener('click', function () {
    navigator.clipboard.writeText(name).then(function () {
      b.textContent = 'Copied ' + name;
      setTimeout(function () { b.textContent = name; }, 1200);
    }, function () {});
  });
  return b;
}

function item(r) {
  var box = el('div', 'sl-item');
  var head = el('div', 'sl-head');
  head.appendChild(nameButton(r.class));
  if (r.status === 'deprecated') {
    head.appendChild(el('span', 'sl-tag old', r.looksDifferent ? 'Classic component' : 'Deprecated alias'));
    head.appendChild(el('span', 'sl-note', 'use'));
    head.appendChild(nameButton(r.replacement));
  } else {
    head.appendChild(el('span', 'sl-tag ok', 'Current'));
    if (r.category) head.appendChild(el('span', 'sl-tag', r.category));
    if (r.bundles && r.bundles.length === 0) head.appendChild(el('span', 'sl-tag old', 'Build step or JIT only'));
    else if (r.bundles && r.bundles.indexOf('next') < 0) head.appendChild(el('span', 'sl-tag old', 'santy.css only'));
  }
  box.appendChild(head);
  if (r.css) {
    var lines = r.css.split('\n');
    box.appendChild(el('pre', 'sl-css', lines.slice(0, 8).join('\n') + (lines.length > 8 ? '\n/* … ' + (lines.length - 8) + ' more rules */' : '')));
  }
  if (r.aliases) box.appendChild(el('p', 'sl-note', 'Old names that still work: ' + r.aliases.join(', ')));
  if (r.looksDifferent) box.appendChild(el('p', 'sl-note', r.message));
  return box;
}

/** Wire an input to a results box. The registry loads on first focus or typing. */
function attach(opts) {
  var input = opts.input, output = opts.output, limit = opts.limit || 12, timer;
  styles();
  function run() {
    var q = input.value.trim();
    if (!q) {
      output.textContent = '';
      if (opts.onResult) opts.onResult(null);
      return;
    }
    SantyTools.load().then(function (tools) {
      if (input.value.trim() !== q) return; // typed on while loading
      var res = tools.search(q, limit);
      output.textContent = '';
      res.results.forEach(function (r) { output.appendChild(item(r)); });
      if (!res.results.length) {
        var p = el('p', 'sl-note', 'No SantyCSS class matches “' + q + '”.' + (res.suggestions.length ? ' Did you mean ' : ''));
        res.suggestions.forEach(function (s) { p.appendChild(nameButton(s)); p.appendChild(document.createTextNode(' ')); });
        output.appendChild(p);
      } else if (res.total > res.results.length) {
        output.appendChild(el('p', 'sl-note', (res.total - res.results.length) + ' more. Type more of the name to narrow it down.'));
      }
      if (opts.onResult) opts.onResult(res);
    }).catch(function () {
      output.textContent = '';
      output.appendChild(el('p', 'sl-note', 'The class registry could not be loaded. Check your connection and try again.'));
      if (opts.onResult) opts.onResult({ error: true, total: 0, results: [] });
    });
  }
  input.addEventListener('focus', function () { SantyTools.load().catch(function () {}); }, { once: true });
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 80); });
  if (input.value) run();
  return run;
}

/** Real CSS for every SantyCSS class in some HTML, plus the names that have none. */
function cssFor(html, tools) {
  var doc = new DOMParser().parseFromString(html, 'text/html');
  var seen = {}, out = { css: '', unknown: [], deprecated: [], count: 0 };
  var own = Array.from(doc.querySelectorAll('style')).map(function (s) { return s.textContent; }).join('\n');
  var rules = [];
  doc.querySelectorAll('[class]').forEach(function (n) {
    n.classList.forEach(function (c) {
      if (seen['$' + c]) return;
      seen['$' + c] = 1;
      var r = tools.validate(c);
      if (r.status === 'unknown' || r.status === 'invalid-variant') {
        if (own.indexOf('.' + c) < 0) out.unknown.push(r);
        return;
      }
      if (r.status === 'deprecated') out.deprecated.push(r);
      out.count++;
      // Old names still work; the CSS is shown under the name to use now.
      if (r.css) rules.push(r.css);
    });
  });
  out.css = rules.filter(function (r, i) { return rules.indexOf(r) === i; }).join('\n');
  return out;
}

window.SantyLookup = { attach: attach, cssFor: cssFor, item: item };
})();
