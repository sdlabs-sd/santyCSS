'use strict';
/**
 * SantyCSS MCP server (stdio, no dependencies)  —  npx santycss mcp
 *
 *   { "mcpServers": { "santycss": { "command": "npx", "args": ["-y", "santycss", "mcp"] } } }
 *
 * Read-only and deterministic: every answer comes from the class registry of
 * the installed version. No network, no file access, no model.
 * Protocol: newline-delimited JSON-RPC 2.0.
 */
const tools = require('./tools');

const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const str = description => ({ type: 'string', description });
const MAX_INPUT = 20000;

// Markup for the components of santy-next.css, checked by test/registry.js.
const COMPONENTS = {
  button: '<button class="button button-primary button-lg">Save</button>',
  card: '<article class="card"><h3 class="card-title">Title</h3><p class="card-text">Text</p><div class="card-footer"><a class="button button-outline" href="#">Open</a></div></article>',
  navbar: '<nav class="navbar navbar-sticky"><a class="navbar-brand" href="/">Brand</a><input class="navbar-toggle" type="checkbox" aria-label="Menu"><ul class="navbar-links"><li><a class="navbar-link" href="/" aria-current="page">Home</a></li></ul><div class="navbar-actions"><a class="button button-primary button-sm" href="#">Sign up</a></div></nav>',
  input: '<label class="input-label" for="email">Email</label><input class="input" id="email" type="email" aria-describedby="email-hint"><span class="input-hint" id="email-hint">We never share it.</span>',
  badge: '<span class="badge badge-success badge-dot">Live</span>',
  alert: '<div class="alert alert-warning" role="status"><div><strong class="alert-title">Heads up</strong><p>Your trial ends soon.</p></div></div>',
  modal: '<button class="button" popovertarget="confirm">Open</button><div class="modal" id="confirm" popover role="dialog" aria-labelledby="confirm-title"><div class="modal-panel"><div class="modal-header"><h3 class="modal-title" id="confirm-title">Delete it?</h3></div><div class="modal-body">This can\'t be undone.</div><div class="modal-footer"><button class="button button-danger" popovertarget="confirm">Delete</button></div></div></div>',
  tabs: '<div class="tabs"><input class="tabs-input" type="radio" name="t" id="t1" checked><label class="tabs-item" for="t1">One</label><div class="tabs-panel">First</div><input class="tabs-input" type="radio" name="t" id="t2"><label class="tabs-item" for="t2">Two</label><div class="tabs-panel">Second</div></div>',
  pricing: '<div class="pricing"><div class="pricing-plan pricing-featured"><h3 class="pricing-name">Pro</h3><p class="pricing-price">$24<span class="pricing-period">/mo</span></p><ul class="pricing-features"><li>Everything</li></ul><a class="button button-primary button-block" href="#">Buy</a></div></div>',
};

function convertTailwind(input) {
  const migrate = require('../migrate.js');
  const converted = [];
  const unmapped = [];
  const out = [];
  for (const cls of input.split(/\s+/).filter(Boolean)) {
    const to = migrate.convertToken(cls);
    if (to) { converted.push({ from: cls, to }); out.push(to); } else { unmapped.push(cls); }
  }
  const classes = [...new Set(out.join(' ').split(' ').filter(Boolean))];
  return { classes: classes.join(' '), converted, unmapped, needsBuildStep: classes.filter(c => !(tools.validate(c).bundles || []).includes('next')) };
}

const TOOLS = {
  search_classes: {
    description: 'Find SantyCSS classes by name, old name, words or CSS declaration ("padding-24", "add-padding", "font-size: 18px"). Use it instead of guessing a class name.',
    properties: { query: str('A class name, part of one, or a CSS declaration'), limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Default 20' } },
    required: ['query'],
    run: a => tools.search(a.query, a.limit || 20),
  },
  get_css_rule: {
    description: 'The exact CSS one class produces, variants included (md:on-hover:padding-24), and which CDN files contain it.',
    properties: { class: str('One class name') },
    required: ['class'],
    run: a => tools.validate(a.class),
  },
  validate_classes: {
    description: 'Check class names before you return markup. Reports unknown classes, deprecated aliases with their replacement, and invalid variants.',
    properties: { classes: str('Class names separated by spaces') },
    required: ['classes'],
    run: a => {
      const r = tools.validateAll(a.classes);
      // CSS for every class would drown the diagnostics; get_css_rule has it.
      return { ...r, results: r.results.map(({ css, aliases, ...x }) => x) };
    },
  },
  generate_styles: {
    description: 'Turn a plain-English style description into valid classes with a rule engine. Numbers are used exactly; `assumed` lists defaults it picked and `unsupported` what it could not do.',
    properties: { prompt: str('e.g. "grid with one column on mobile and three on desktop, 24px padding"') },
    required: ['prompt'],
    run: a => tools.generateStyles(a.prompt),
  },
  convert_tailwind: {
    description: 'Convert Tailwind class names to SantyCSS. Classes with no equivalent are listed in `unmapped`, never guessed.',
    properties: { classes: str('Tailwind classes separated by spaces') },
    required: ['classes'],
    run: a => convertTailwind(a.classes),
  },
  get_component: {
    description: `Markup and classes for a component. Names: ${Object.keys(COMPONENTS).join(', ')}.`,
    properties: { name: { type: 'string', enum: Object.keys(COMPONENTS) } },
    required: ['name'],
    run: a => {
      if (!Object.prototype.hasOwnProperty.call(COMPONENTS, a.name)) throw new Error(`Unknown component "${a.name}". Known: ${Object.keys(COMPONENTS).join(', ')}`);
      const all = tools.registry.classes;
      return {
        name: a.name,
        html: COMPONENTS[a.name],
        classes: Object.keys(all).filter(c => (c === a.name || c.startsWith(a.name + '-')) && all[c].bundles.includes('next')),
        requires: 'santy-next.css or santy-ui.css',
      };
    },
  },
  get_theme_tokens: {
    description: 'The --santy-* theme variables with their light and dark values.',
    properties: { filter: str('Optional text the variable name must contain, e.g. "primary"') },
    required: [],
    run: a => {
      const t = tools.registry.tokens;
      return { tokens: Object.fromEntries(Object.entries(t).filter(([k]) => !a.filter || k.includes(a.filter))) };
    },
  },
};

function callTool(name, args) {
  const tool = Object.prototype.hasOwnProperty.call(TOOLS, name) ? TOOLS[name] : null;
  if (!tool) return null;
  try {
    const a = args || {};
    for (const [key, spec] of Object.entries(tool.properties)) {
      if (a[key] === undefined) {
        if (tool.required.includes(key)) throw new Error(`Missing argument: ${key}`);
        continue;
      }
      if (spec.type === 'string' && typeof a[key] !== 'string') throw new Error(`${key} must be a string`);
      if (spec.type === 'integer' && !(Number.isInteger(a[key]) && a[key] >= spec.minimum && a[key] <= spec.maximum)) throw new Error(`${key} must be a whole number from ${spec.minimum} to ${spec.maximum}`);
      if (typeof a[key] === 'string' && a[key].length > MAX_INPUT) throw new Error(`${key} is longer than ${MAX_INPUT} characters`);
    }
    const result = { santycss: tools.version, ...tool.run(a) };
    delete result.version;
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 1) }], structuredContent: result };
  } catch (e) {
    return { isError: true, content: [{ type: 'text', text: e.message }] };
  }
}

/** One JSON-RPC message in, its response out (null for notifications). */
function handle(msg) {
  const isRequest = msg && typeof msg === 'object' && !Array.isArray(msg) && msg.jsonrpc === '2.0' && typeof msg.method === 'string';
  if (!isRequest) {
    // A response to something we never sent needs no answer.
    if (msg && typeof msg === 'object' && ('result' in msg || 'error' in msg)) return null;
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }
  if (msg.id === undefined) return null; // notification
  const ok = result => ({ jsonrpc: '2.0', id: msg.id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id: msg.id, error: { code, message } });
  const params = msg.params || {};
  switch (msg.method) {
    case 'initialize':
      return ok({
        protocolVersion: PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'santycss', version: tools.version },
        instructions: 'SantyCSS classes read property-[modifier]-value with literal pixels (padding-24, display-flex, md:grid-columns-3). Look classes up with search_classes and run validate_classes on your markup before you return it.',
      });
    case 'ping': return ok({});
    case 'tools/list':
      return ok({
        tools: Object.entries(TOOLS).map(([name, t]) => ({
          name,
          description: t.description,
          inputSchema: { type: 'object', properties: t.properties, required: t.required },
          annotations: { readOnlyHint: true, openWorldHint: false },
        })),
      });
    case 'tools/call': {
      const r = callTool(params.name, params.arguments);
      return r ? ok(r) : fail(-32602, `Unknown tool: ${params.name}`);
    }
    default: return fail(-32601, `Method not found: ${msg.method}`);
  }
}

function serve(input = process.stdin, output = process.stdout) {
  const send = m => { if (m) output.write(JSON.stringify(m) + '\n'); };
  require('readline').createInterface({ input, crlfDelay: Infinity }).on('line', line => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch (e) {
      return send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    }
    send(handle(msg));
  });
}

module.exports = { serve, handle, COMPONENTS, TOOLS };
