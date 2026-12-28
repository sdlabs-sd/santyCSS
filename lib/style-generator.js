/**
 * Plain-English prompt → SantyCSS classes. A rule engine, no model involved.
 *
 *   generateStyles('grid with one column on mobile and three on desktop, 24px padding', tools)
 *   → { classes: 'display-grid grid-columns-1 lg:grid-columns-3 padding-24',
 *       matched: [{ text, classes }], assumed: [...], unsupported: [...], … }
 *
 * Three promises, each covered by test/registry.js:
 *   1. A number in the prompt is used as written, or reported. Never rounded
 *      or replaced by a default.
 *   2. Every class returned passes the validator.
 *   3. What the rules don't understand is listed in `unsupported`, and every
 *      value the prompt left open is listed in `assumed`.
 *
 * Each rule consumes the words it understood; whatever is left at the end is
 * what gets reported.
 */
'use strict';

const NUMBERS = { a: 1, one: 1, single: 1, two: 2, double: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const NUM = '(\\d+(?:\\.\\d+)?|one|single|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const LEN = '(\\d+(?:\\.\\d+)?)\\s*(px|pixels?|rem|em|%|percent)?';
const toNumber = w => (/^\d/.test(w) ? parseFloat(w) : NUMBERS[w]);

// Mobile first: a phone value is the base, larger screens add a breakpoint.
const DEVICES = [
  [/^(?:mobiles?|phones?|small(?: screens?| devices?)?|smartphones?)$/, ''],
  [/^(?:tablets?|medium(?: screens?| devices?)?)$/, 'md:'],
  [/^(?:desktops?|laptops?|computers?|large(?: screens?| devices?)?|larger screens?|big screens?)$/, 'lg:'],
  [/^(?:wide(?: screens?)?|widescreens?|extra large(?: screens?)?)$/, 'xl:'],
];
const DEVICE = '(mobiles?|phones?|smartphones?|small(?: screens?| devices?)?|tablets?|medium(?: screens?| devices?)?|desktops?|laptops?|computers?|larger screens?|large(?: screens?| devices?)|big screens?|widescreens?|wide(?: screens?)?|extra large(?: screens?)?)';
const devicePrefix = d => { for (const [re, p] of DEVICES) if (re.test(d)) return p; return null; };

const COLORS = 'blue|red|green|yellow|purple|pink|orange|gray|grey|indigo|cyan|teal|rose|violet|emerald|amber|lime|sky|slate|zinc|neutral|stone';
const COLOR = `(?:(light|dark|pale|deep|bright)\\s+)?(${COLORS}|white|black)(?:[- ](50|[1-9]00|950))?`;

const SIDES = { horizontal: 'x', vertical: 'y', top: 'top', bottom: 'bottom', left: 'left', right: 'right' };
const SIDE = '(horizontal|vertical|top|bottom|left|right)';

const FILLER = new Set(('a an the and or with without of on in at to for from by as is are be it its that this which has have having also then '
  + 'some very nice modern simple clean beautiful responsive design component element box section block div container layout item items style styled looking '
  + 'i want need make create build please me my give add using use around inside each every all screen screens device devices px pixels size sized '
  + 'effect effects mode when while shows show slightly plus so should wide-ish just only but').split(' '));

function generateStyles(prompt, tools) {
  const { validate } = tools;
  let text = ' ' + String(prompt).toLowerCase().replace(/[“”"'`]/g, '').replace(/[,;.](?!\d)|[()!?]/g, ' , ').replace(/\s+/g, ' ') + ' ';
  const classes = [];
  const matched = [];
  const assumed = [];
  const unsupported = [];

  const push = (src, list) => {
    const good = [];
    for (const c of list) {
      const r = validate(c);
      if (r.status !== 'valid') { unsupported.push({ text: src.trim(), reason: `no SantyCSS class for this (${c})` }); continue; }
      good.push(c);
      if (!classes.includes(c)) classes.push(c);
    }
    if (good.length) matched.push({ text: src.trim(), classes: good });
  };
  const reject = (src, reason) => unsupported.push({ text: src.trim(), reason });
  /** Run a rule on every match and remove the words it understood. */
  const rule = (pattern, fn) => {
    const re = new RegExp(`(?<![\\w-])${pattern}(?![\\w-])`, 'g');
    let hit = false;
    text = text.replace(re, (...m) => {
      const groups = m.slice(1, m.findIndex((v, i) => i > 0 && typeof v === 'number'));
      const keep = fn(groups, m[0]);
      if (keep === false) return m[0];
      hit = true;
      return typeof keep === 'string' ? ` ${keep} ` : ' , ';
    });
    text = text.replace(/\s+/g, ' ');
    return hit;
  };
  const has = pattern => new RegExp(`(?<![\\w-])(?:${pattern})(?![\\w-])`).test(text);

  /** A length as whole px, or null after reporting why it can't be used. */
  const px = (n, unit, src) => {
    const v = parseFloat(n) * (/^r?em$/.test(unit || '') ? 16 : 1);
    if (/%|percent/.test(unit || '')) { reject(src, 'percentages are not supported for this property'); return null; }
    if (!Number.isInteger(v)) { reject(src, 'SantyCSS lengths are whole pixels'); return null; }
    if (unit && /em$/.test(unit)) assumed.push(`${n}${unit} = ${v}px (16px root font size)`);
    return v;
  };

  // A class name in the prompt is used as it is.
  rule('[a-z][a-z0-9]*(?::[a-z0-9-]+|-[a-z0-9]+)[a-z0-9:-]*', (g, m) => {
    const r = validate(m.trim());
    if (r.status === 'valid' && /[-:]/.test(m)) push(m, [m.trim()]);
    else if (r.status === 'deprecated' && !r.looksDifferent) push(m, [r.replacement]);
    else return false;
  });

  const isButton = has('btn|button|cta') && !has('no button');
  const isCard = has('cards?');
  const component = isButton ? 'button' : isCard ? 'card' : has('badge|tag|chip') ? 'badge' : has('alert|notification') ? 'alert' : has('input|text field') ? 'input' : has('nav(?:bar|igation)?') ? 'navbar' : null;

  // ── Per-device values: "16px padding on mobile and 32px on desktop" ────────
  // The second value may leave the property out, so the clause is read whole.
  const spread = (propRe, unitRe, make) => {
    const one = `(?:${propRe}\\s+(?:of\\s+)?)?${unitRe}(?:\\s*-?\\s*${propRe})?\\s+(?:on|at|for)\\s+(?:a\\s+)?${DEVICE}`;
    const re = new RegExp(`(?<![\\w-])${one}(?:\\s*(?:,|and|then|to|,\\s*and)*\\s*${one})*(?![\\w-])`, 'g');
    text = text.replace(re, m => {
      if (!new RegExp(propRe).test(m)) return m;
      const out = [];
      let ok = true;
      for (const g of m.matchAll(new RegExp(`(?<![\\w-])${one}`, 'g'))) {
        const vals = g.slice(1).filter(v => v !== undefined);
        const dev = devicePrefix(vals[vals.length - 1]);
        const c = make(vals, g[0]);
        if (c === null || dev === null) { ok = false; continue; }
        out.push([dev, c]);
      }
      if (out.length) {
        const order = ['', 'md:', 'lg:', 'xl:'];
        out.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
        push(m, out.map(([d, c]) => d + c));
      }
      return ok || out.length ? ' , ' : m;
    });
  };

  const COLS = '(?:-?\\s*col(?:umn)?s?)';
  const gridish = has('grid') || new RegExp(`${NUM}${COLS}`).test(text);
  if (gridish) {
    // Drop a filler "grid" between number and device, then read each pair.
    const pair = `(?:(?:grid|with|of)\\s+)*${NUM}${COLS}?(?:\\s+grid)?\\s+(?:on|at|for)\\s+(?:a\\s+)?${DEVICE}`;
    const found = [];
    const src = [];
    rule(pair, ([n, d], m) => { found.push([devicePrefix(d), toNumber(n)]); src.push(m.trim()); });
    // "mobile: 1 column", "on mobile 1 column"
    rule(`(?:on\\s+)?${DEVICE}\\s*:?\\s*${NUM}${COLS}`, ([d, n], m) => { found.push([devicePrefix(d), toNumber(n)]); src.push(m.trim()); });
    if (found.length) {
      const order = ['', 'md:', 'lg:', 'xl:'];
      found.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
      if (found[0][0] !== '') {
        // "3 columns on desktop" says nothing about phones; a "2-column grid" elsewhere does.
        let base = null;
        rule(`${NUM}${COLS}`, ([n]) => { base = toNumber(n); });
        if (base === null) { base = 1; assumed.push('1 column below the first breakpoint you named'); }
        found.unshift(['', base]);
      }
      push(src.join(' + '), ['display-grid', ...found.map(([d, n]) => `${d}grid-columns-${n}`)]);
    } else {
      let cols = null;
      rule(`${NUM}${COLS}(?:\\s+grid)?`, ([n], m) => { cols = toNumber(n); push(m, ['display-grid', `grid-columns-${cols}`]); });
      if (cols === null) { push('grid', ['display-grid']); assumed.push('no column count given, so the grid has none'); }
    }
    rule('grid', () => {});
  }

  const LENP = '(\\d+(?:\\.\\d+)?)\\s*(px|pixels?|rem|em)?';
  const makeLen = name => (v, src) => { const n = px(v[0], v.length > 2 ? v[1] : null, src); return n === null ? null : `${name}-${n}`; };
  spread('(?:padding|padded)', LENP, makeLen('padding'));
  spread('margin', LENP, makeLen('margin'));
  spread('gap', LENP, makeLen('gap'));
  spread('(?:text|font size|font)', LENP, makeLen('text-size'));
  rule(`(?:hidden|hide|not visible)\\s+(?:on|at|for)\\s+${DEVICE}`, ([d], m) => {
    const p = devicePrefix(d);
    push(m, p === '' ? ['on-mobile:display-none'] : p === 'md:' ? ['on-tablet:display-none'] : [`${p}display-none`]);
  });
  // ── Hover (before the plain rules, so "hover shadow" isn't a resting shadow) ─
  const HOVER = '(?:on hover|hover|hovering|when hovered|on-hover)';
  let hover = false;
  const hov = (body, fn) => {
    const run = (g, m) => { const r = fn(g, m); if (r !== false) hover = true; return r; };
    rule(`${HOVER}\\s+(?:a\\s+|to\\s+|with\\s+)*${body}`, run);
    rule(`${body}\\s+(?:effect\\s+)?${HOVER}`, run);
  };
  const shadowSize = w => (/small|subtle|soft|light/.test(w || '') ? 'sm' : /medium/.test(w || '') ? 'md' : /extra large|huge|xl/.test(w || '') ? 'xl' : 'lg');
  const SHADOW = '(?:(small|subtle|soft|light|medium|large|big|deep|heavy|strong|extra large|huge|xl)\\s+)?shadow';
  hov(SHADOW, ([w], m) => { push(m, [`on-hover:shadow-${shadowSize(w)}`]); if (!w) assumed.push('hover shadow size: lg'); });
  hov('scale\\s+(?:to\\s+|of\\s+)?(\\d+)\\s*(?:%|percent)?', ([n], m) => push(m, [`on-hover:scale-${n}`]));
  hov('(?:scales?|grows?|zooms?|enlarges?)(?:\\s+up)?', (g, m) => { push(m, ['on-hover:scale-105']); assumed.push('hover scale: 105%'); });
  hov('(?:lifts?|raises?|floats?)', (g, m) => { push(m, ['on-hover:translate-y-minus-4', 'on-hover:shadow-lg']); assumed.push('lift: 4px up with a large shadow'); });
  hov('(?:fades?|dims?)', (g, m) => { push(m, ['on-hover:opacity-75']); assumed.push('hover opacity: 75%'); });
  const shadeOf = (mod, color, shade, fallback) => shade || (/dark|deep/.test(mod || '') ? '800' : /light|pale/.test(mod || '') ? '100' : fallback);
  const colorName = c => (c === 'grey' ? 'gray' : c);
  const paint = (family, [mod, color, shade], fallback, m, prefix = '') => {
    const c = colorName(color);
    if (c === 'white' || c === 'black') return push(m, [`${prefix}${family}-${c}`]);
    push(m, [`${prefix}${family}-${c}-${shadeOf(mod, c, shade, fallback)}`]);
    if (!shade) assumed.push(`${c} shade: ${shadeOf(mod, c, shade, fallback)}`);
  };
  hov(`(?:background|bg)\\s+${COLOR}`, (g, m) => paint('background', g, '600', m, 'on-hover:'));
  hov(`${COLOR}\\s+(?:background|bg)`, (g, m) => paint('background', g, '600', m, 'on-hover:'));
  hov(`${COLOR}\\s+text`, (g, m) => paint('color', g, '600', m, 'on-hover:'));
  if (hover) push('hover', ['transition-all']);

  // ── Dark mode ────────────────────────────────────────────────────────────
  rule('(?:dark mode|dark theme|night mode)(?:\\s+support)?', (g, m) => {
    push(m, ['dark:background-gray-900', 'dark:color-white']);
    assumed.push('dark mode colours: gray-900 background, white text');
  });

  // ── Exact lengths ────────────────────────────────────────────────────────
  const box = (word, name) => {
    const f = ([side1, n, u, side2], m) => {
      const v = px(n, u, m);
      if (v === null) return;
      const s = SIDES[side1 || side2];
      push(m, [`${name}${s ? '-' + s : ''}-${v}`]);
    };
    rule(`(?:${SIDE}\\s+)?${LEN}\\s*(?:of\\s+)?(?:${SIDE}\\s+)?${word}`, f);
    rule(`(?:${SIDE}\\s+)?${word}(?:\\s*(?:of|:|is|=))?\\s+${LEN}`, ([s, n, u], m) => f([s, n, u], m));
    rule(`${word}\\s+${SIDE}\\s+${LEN}`, ([s, n, u], m) => f([s, n, u], m));
  };
  const plain = (word, name, opts = {}) => {
    const f = ([n, u], m) => {
      if (opts.percent && /%|percent/.test(u || '')) {
        const p = +n === 100 ? 'full' : { 50: '1-of-2', 25: '1-of-4', 75: '3-of-4', 20: '1-of-5' }[+n];
        push(m, [p ? `${name}-${p}` : `${name}-[${n}%]`]);
        return;
      }
      const v = px(n, u, m);
      if (v !== null) push(m, [`${name}-${v}`]);
    };
    rule(`${LEN}\\s*(?:of\\s+)?${word}`, f);
    rule(`${word}(?:\\s*(?:of|:|is|=|to))?\\s+${LEN}`, f);
  };
  box('(?:padding|padded)', 'padding');
  box('margins?', 'margin');
  plain('gaps?|spacing'.replace(/^/, '(?:') + ')', 'gap');
  plain('(?:max(?:imum)?[- ]width)', 'max-width');
  plain('(?:min(?:imum)?[- ]width)', 'min-width');
  plain('(?:max(?:imum)?[- ]height)', 'max-height');
  plain('(?:min(?:imum)?[- ]height)', 'min-height');
  plain('(?:border[- ]radius|rounded corners?|corner radius|radius|rounded)', 'radius');
  plain('(?:line[- ]height)', 'line-height');
  plain('(?:letter[- ]spacing)', 'letter-spacing');
  plain('(?:font[- ]size|text size)', 'text-size');
  // "18px bold blue text": the size applies to the text, the words between stay.
  const TYPE = `(?:bold|semi[- ]?bold|italic|uppercase|underlined|cent(?:er|re)ed|${COLOR.replace(/\((?!\?)/g, '(?:')})`;
  rule(`${LEN}\\s+((?:${TYPE}\\s+){1,4}(?:text|font|heading|title))`, ([n, u, tail], m) => {
    const v = px(n, u, m);
    if (v !== null) push(`${n}${u || ''} text`, [`text-size-${v}`]);
    return tail;
  });
  // "blue text centered" is about the text, not the box.
  rule('text\\s+(?:is\\s+)?center(?:ed)?', (g, m) => { push(m, ['text-center']); return 'text'; });
  rule('(large|big|small|tiny) text', ([w], m) => {
    if (classes.some(c => /^text-size-/.test(c))) return;
    const v = /large|big/.test(w) ? 24 : 12;
    push(m, [`text-size-${v}`]);
    assumed.push(`text size: ${v}px`);
  });
  rule(`${LEN}\\s+(?:text|font)`, ([n, u], m) => { const v = px(n, u, m); if (v !== null) push(m, [`text-size-${v}`]); });
  rule('(?:opacity)(?:\\s+(?:of|to))?\\s+(\\d+)\\s*(?:%|percent)?', ([n], m) => push(m, [`opacity-${n}`]));
  rule('(\\d+)\\s*(?:%|percent)?\\s+(?:opacity|opaque)', ([n], m) => push(m, [`opacity-${n}`]));

  // ── Borders ──────────────────────────────────────────────────────────────
  // "2px blue left border", "blue left border", "border left red-500"
  const border = (n, u, side, color, m) => {
    const w = n === undefined ? (side ? 4 : 1) : px(n, u, m);
    if (w === null) return;
    if (n === undefined) assumed.push(`border width: ${w}px`);
    const list = [`border${side ? '-' + side : ''}-${w}`];
    if (color[1]) {
      const c = colorName(color[1]);
      const sh = shadeOf(color[0], c, color[2], '500');
      list.push(/white|black/.test(c) ? `border-color-${c}` : `border-color-${c}-${sh}`);
      if (!color[2] && !/white|black/.test(c)) assumed.push(`${c} shade: ${sh}`);
    }
    push(m, list);
  };
  const BSIDE = '(top|bottom|left|right)';
  rule(`(?:${LEN}\\s+)?(?:solid\\s+)?(?:${COLOR}\\s+)?(?:${BSIDE}\\s+)?(?:accent\\s+)?border(?:\\s+(?:on the\\s+)?${BSIDE})?(?:\\s+${COLOR})?(?:\\s+(?:of\\s+)?${LEN})?`,
    ([n, u, a, b, c, s1, s2, a2, b2, c2, n2, u2], m) => border(n === undefined ? n2 : n, u || u2, s1 || s2, b ? [a, b, c] : [a2, b2, c2], m));

  // ── Width / height ───────────────────────────────────────────────────────
  rule('full[- ]?width', (g, m) => push(m, component === 'button' ? ['button-block'] : ['width-full']));
  rule('full[- ]?screen(?:\\s+height)?|(?:full|viewport)[- ]height', (g, m) => push(m, ['height-screen']));
  plain('(?:width|wide)', 'width', { percent: true });
  plain('(?:height|tall|high)', 'height');

  // ── Components ───────────────────────────────────────────────────────────
  if (component) {
    const out = [component];
    const colorWord = (text.match(new RegExp(`(?<![\\w-])(${COLORS}|black)(?![\\w-])(?!\\s+(?:text|background|bg))`)) || [])[1];
    const variant = has('outlined?') ? 'outline' : has('ghost') ? 'ghost'
      : has('success') ? 'success' : has('danger|delete|error|destructive') ? 'danger' : has('warning') ? 'warning' : has('info') ? 'info'
        : has('secondary') ? 'secondary' : has('primary') ? 'primary'
          : colorWord === 'green' ? 'success' : colorWord === 'red' ? 'danger' : component === 'button' && !colorWord ? 'primary' : null;
    if (variant) {
      if (validate(`${component}-${variant}`).status === 'valid') out.push(`${component}-${variant}`);
      else reject(variant, `${component} has no "${variant}" variant`);
      if (component === 'button' && variant === 'primary' && !has('primary')) assumed.push('button variant: primary');
      if (colorWord === 'green' || colorWord === 'red') { if (/success|danger/.test(variant)) text = text.replace(new RegExp(`(?<![\\w-])${colorWord}(?![\\w-])`), ' '); }
    }
    const size = has('large|big|lg|xl') ? 'lg' : has('small|sm|tiny') ? 'sm' : null;
    // "large shadow" sizes the shadow, not the component.
    const sized = size && !new RegExp('(?:large|big|small|deep)\\s+(?:shadow|text|font|gap|padding|margin)').test(text);
    if (sized && validate(`${component}-${size}`).status === 'valid') { out.push(`${component}-${size}`); text = text.replace(/(?<![\w-])(?:large|big|lg|xl|small|sm|tiny)(?![\w-])/, ' '); }
    if (has('pill') && validate(`${component}-pill`).status === 'valid') { out.push(`${component}-pill`); rule('pill(?:[- ]shaped)?', () => {}); }
    push(component, out);
    rule('(?:btn|button|cta|cards?|badge|tag|chip|alert|notification|input|text field|nav(?:bar|igation)?|outlined?|ghost|success|danger|delete|error|destructive|warning|info|secondary|primary)', () => {});
  }

  // ── Colours ──────────────────────────────────────────────────────────────
  rule(`${COLOR}\\s+(?:text|heading|title|label)`, (g, m) => paint('color', g, '700', m));
  rule(`(?:text|heading|title)(?:\\s+colou?r)?\\s+${COLOR}`, (g, m) => paint('color', g, '700', m));
  rule(`${COLOR}\\s+(?:background|bg)`, (g, m) => paint('background', g, '500', m));
  rule(`(?:background|bg)(?:\\s+colou?r)?\\s+${COLOR}`, (g, m) => paint('background', g, '500', m));
  rule('dark (?:background|bg)', (g, m) => { push(m, ['background-gray-900', 'color-white']); assumed.push('dark background: gray-900 with white text'); });
  rule('transparent(?:\\s+(?:background|bg))?', (g, m) => push(m, ['background-transparent']));

  // ── Words without a number: a default, and it is reported as one ──────────
  const SIZE = '(?:(extra small|tiny|small|medium|large|big|generous|huge)\\s+)?';
  const step = (w, s, m, l) => (/tiny|extra small|small/.test(w || '') ? s : /large|big|generous|huge/.test(w || '') ? l : m);
  const dflt = (pattern, name, s, md, l) => rule(SIZE + pattern, ([w], m) => {
    const v = step(w, s, md, l);
    push(m, [`${name}-${v}`]);
    assumed.push(`${name}: ${v}px`);
  });
  dflt('(?:padding|padded)', 'padding', 12, 24, 32);
  dflt('margins?', 'margin', 8, 16, 32);
  dflt('gaps?', 'gap', 8, 16, 32);
  rule('pill(?:[- ]shaped)?', (g, m) => push(m, ['radius-pill']));
  rule('circle|circular', (g, m) => push(m, ['radius-circle']));
  dflt('(?:rounded(?:\\s+corners?)?|round corners?)', 'radius', 4, 12, 24);
  rule('no shadow', (g, m) => push(m, ['shadow-none']));
  rule(SHADOW, ([w], m) => {
    const s = w ? shadowSize(w) : 'md';
    push(m, [`shadow-${s}`]);
    if (!w) assumed.push('shadow size: md');
  });

  // ── Layout and type keywords ─────────────────────────────────────────────
  const KEYWORDS = [
    ['(?:flex column|vertical stack|stacked|stack|vertical(?:ly)?)', ['display-flex', 'flex-column']],
    ['(?:flexbox|flex(?: row)?|horizontal(?:ly)?|in a row|row)', ['display-flex']],
    ['(?:center(?:ed)? text|text center(?:ed)?)', ['text-center']],
    ['(?:space between|justify between|spread out)', ['justify-between']],
    ['(?:center(?:ed)?|middle)', gridish || has('text only') ? ['align-center', 'justify-center'] : ['display-flex', 'align-center', 'justify-center']],
    ['(?:wraps?|wrapping)', ['flex-wrap']],
    ['(?:semi[- ]?bold)', ['text-semibold']],
    ['bold', ['text-bold']],
    ['italic', ['text-italic']],
    ['underlined?', ['text-underline']],
    ['(?:uppercase|all caps)', ['text-uppercase']],
    ['sticky(?:\\s+top)?', ['position-sticky', 'top-0', 'z-index-50']],
    ['fixed', ['position-fixed']],
    ['(?:hide overflow|overflow hidden|no overflow)', ['overflow-hidden']],
    ['(?:scroll(?:able|ing)?)', ['overflow-y-auto']],
    ['(?:clickable|pointer(?: cursor)?)', ['cursor-pointer']],
    ['(?:smooth(?: transitions?)?|transitions?|animated)', ['transition-all']],
    ['fades? in|fade-in', ['animation-fade-in']],
    ['slides? up|slide-up', ['animation-slide-up']],
    ['zooms? in|zoom-in', ['animation-zoom-in']],
    ['bounc(?:e|es|ing)', ['animation-bounce']],
    ['spin(?:s|ning)?', ['animation-spin']],
    ['puls(?:e|es|ing)', ['animation-pulse']],
    ['hidden', ['display-none']],
  ];
  for (const [re, list] of KEYWORDS) rule(re, (g, m) => push(m, list));

  // A lone colour word: the accent for a component, else a background.
  rule(COLOR, (g, m) => {
    if (component && classes.some(c => c === component + '-outline' || c === component + '-ghost') && !/white|black/.test(g[1])) {
      const sh = shadeOf(g[0], g[1], g[2], '600');
      push(m, [`color-${colorName(g[1])}-${sh}`, `border-color-${colorName(g[1])}-${sh}`]);
      assumed.push(`${colorName(g[1])} shade: ${sh}`);
    } else if (component && !/card|input|navbar/.test(component) && !/white|black/.test(g[1])) {
      push(m, [`background-${colorName(g[1])}-${shadeOf(g[0], g[1], g[2], '600')}`, 'color-white']);
      assumed.push(`${colorName(g[1])} ${component}: a custom background with white text`);
    } else { paint('background', g, '500', m); assumed.push(`"${m.trim()}" read as the background colour`); }
  });

  // ── What is left was not understood ──────────────────────────────────────
  for (const part of text.split(',')) {
    const words = part.trim().split(/\s+/).filter(w => w && !FILLER.has(w));
    if (words.length && !/^[:=-]*$/.test(words.join(''))) reject(words.join(' '), 'not understood');
  }

  const results = classes.map(validate);
  return {
    version: tools.version,
    prompt: String(prompt),
    classes: classes.join(' '),
    matched,
    assumed: [...new Set(assumed)],
    unsupported,
    needsBuildStep: results.filter(r => !r.bundles.includes('next')).map(r => r.class),
    css: results.map(r => r.css).join('\n'),
  };
}

module.exports = { generateStyles };
