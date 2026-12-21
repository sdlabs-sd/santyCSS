#!/usr/bin/env node
/**
 * SantyCSS Migration Tool  —  npx santycss migrate
 *
 * By default, rewrites pre-2.10 SantyCSS class names to the v2.10 grammar
 * (add-padding-24 → padding-24); that work lives in scripts/migrate.js.
 * --from=tailwind or --from=bootstrap converts another framework instead.
 *
 * Every run is a preview unless you pass --write (v2.13). A path is required.
 *
 * Usage:
 *   npx santycss migrate src/ --diff                  # preview every rename
 *   npx santycss migrate src/ --write                 # update old SantyCSS names
 *   npx santycss migrate src/ --check                 # CI: fail if old names remain
 *   npx santycss migrate --from=tailwind src/         # preview a Tailwind conversion
 *   npx santycss migrate --from=tailwind src/ --write # convert Tailwind classes
 *   npx santycss migrate --from=bootstrap --file=a.html --write
 *   npx santycss migrate --from=tailwind src/ --report  # list every unmapped class
 *
 * Symbolic links inside a folder are skipped, so a run never writes outside it.
 */

'use strict';

const fs   = require('fs');
const path = require('path');

// ─── Tailwind → SantyCSS static mappings ─────────────────────────────────────
const STATIC_MAP = {
  // Display
  'flex':               'make-flex',
  'inline-flex':        'make-inline-flex',
  'grid':               'make-grid',
  'block':              'make-block',
  'inline-block':       'make-inline-block',
  'inline':             'make-inline',
  'hidden':             'make-hidden',
  'contents':           'make-contents',

  // Flex / Grid alignment
  'items-start':        'align-start',
  'items-center':       'align-center',
  'items-end':          'align-end',
  'items-stretch':      'align-stretch',
  'items-baseline':     'align-baseline',
  'justify-start':      'justify-start',
  'justify-center':     'justify-center',
  'justify-end':        'justify-end',
  'justify-between':    'justify-between',
  'justify-around':     'justify-around',
  'justify-evenly':     'justify-evenly',
  'self-auto':          'self-auto',
  'self-start':         'self-start',
  'self-center':        'self-center',
  'self-end':           'self-end',
  'self-stretch':       'self-stretch',
  'flex-col':           'flex-column',
  'flex-row':           'flex-row',
  'flex-wrap':          'flex-wrap',
  'flex-nowrap':        'flex-nowrap',
  'flex-wrap-reverse':  'flex-wrap-reverse',
  'flex-1':             'flex-equal',
  'flex-auto':          'flex-auto',
  'flex-none':          'flex-none',
  'flex-grow':          'flex-grow',
  'flex-shrink':        'flex-shrink',
  'flex-shrink-0':      'flex-shrink-none',
  'flex-grow-0':        'flex-grow-none',

  // Typography
  'font-thin':          'text-thin',
  'font-light':         'text-light',
  'font-normal':        'text-normal',
  'font-medium':        'text-medium',
  'font-semibold':      'text-semibold',
  'font-bold':          'text-bold',
  'font-extrabold':     'text-extra-bold',
  'font-black':         'text-black-weight',
  'text-xs':            'set-text-12',
  'text-sm':            'set-text-14',
  'text-base':          'set-text-16',
  'text-lg':            'set-text-18',
  'text-xl':            'set-text-20',
  'text-2xl':           'set-text-24',
  'text-3xl':           'set-text-30',
  'text-4xl':           'set-text-36',
  'text-5xl':           'set-text-48',
  'text-6xl':           'set-text-60',
  'text-7xl':           'set-text-72',
  'text-left':          'text-left',
  'text-center':        'text-center',
  'text-right':         'text-right',
  'text-justify':       'text-justify',
  'uppercase':          'text-uppercase',
  'lowercase':          'text-lowercase',
  'capitalize':         'text-capitalize',
  'normal-case':        'text-no-transform',
  'italic':             'text-italic',
  'not-italic':         'text-not-italic',
  'underline':          'text-underline',
  'line-through':       'text-strikethrough',
  'no-underline':       'text-no-decoration',
  'truncate':           'text-truncate',
  'break-words':        'text-break-word',
  'break-all':          'text-break-all',
  'whitespace-nowrap':  'text-nowrap',
  'whitespace-normal':  'text-wrap',
  'leading-none':       'line-height-none',
  'leading-tight':      'line-height-tight',
  'leading-snug':       'line-height-snug',
  'leading-normal':     'line-height-normal',
  'leading-relaxed':    'line-height-relaxed',
  'leading-loose':      'line-height-loose',
  'tracking-tighter':   'letter-space-tight',
  'tracking-tight':     'letter-space-snug',
  'tracking-normal':    'letter-space-normal',
  'tracking-wide':      'letter-space-wide',
  'tracking-wider':     'letter-space-wider',
  'tracking-widest':    'letter-space-widest',

  // Borders. Radii (rounded-*) are not here: Tailwind v3 and v4 disagree on
  // them, so lib/tailwind-map.js maps them for the detected version.
  'border':         'add-border-1',
  'border-0':       'add-border-0',
  'border-2':       'add-border-2',
  'border-4':       'add-border-4',
  'border-8':       'add-border-8',
  'border-t':       'add-border-top-1',
  'border-b':       'add-border-bottom-1',
  'border-l':       'add-border-left-1',
  'border-r':       'add-border-right-1',
  'border-solid':   'border-solid',
  'border-dashed':  'border-dashed',
  'border-dotted':  'border-dotted',
  'border-none':    'border-none',

  // Shadows (shadow-*) are version-aware too: see lib/tailwind-map.js.

  // Sizing
  'w-full':    'set-width-full',
  'w-screen':  'set-width-screen',
  'w-auto':    'set-width-auto',
  'w-min':     'set-width-min',
  'w-max':     'set-width-max',
  'w-fit':     'set-width-fit',
  'h-full':    'set-height-full',
  'h-screen':  'set-height-screen',
  'h-auto':    'set-height-auto',
  'h-min':     'set-height-min',
  'h-max':     'set-height-max',
  'h-fit':     'set-height-fit',
  'min-w-0':   'min-width-0',
  'min-w-full':'min-width-full',
  'max-w-full':'max-width-full',
  'max-w-none':'max-width-none',
  'max-h-full':'max-height-full',
  'max-h-screen':'max-height-screen',

  // Position
  'static':   'position-static',
  'relative': 'position-relative',
  'absolute': 'position-absolute',
  'fixed':    'position-fixed',
  'sticky':   'position-sticky',
  'inset-0':  'pin-all-0',
  'top-0':    'pin-top-0',
  'bottom-0': 'pin-bottom-0',
  'left-0':   'pin-left-0',
  'right-0':  'pin-right-0',

  // Overflow
  'overflow-auto':    'overflow-auto',
  'overflow-hidden':  'overflow-hidden',
  'overflow-scroll':  'overflow-scroll',
  'overflow-visible': 'overflow-visible',
  'overflow-x-auto':  'overflow-x-auto',
  'overflow-x-hidden':'overflow-x-hidden',
  'overflow-y-auto':  'overflow-y-auto',
  'overflow-y-hidden':'overflow-y-hidden',

  // Misc
  'container':         'container',
  'mx-auto':           'add-margin-x-auto',
  'cursor-pointer':    'cursor-pointer',
  'cursor-default':    'cursor-default',
  'cursor-not-allowed':'cursor-not-allowed',
  'cursor-wait':       'cursor-wait',
  'cursor-text':       'cursor-text',
  'cursor-move':       'cursor-move',
  'pointer-events-none':'pointer-events-none',
  'pointer-events-auto':'pointer-events-auto',
  'select-none':       'user-select-none',
  'select-text':       'user-select-text',
  'select-all':        'user-select-all',
  'select-auto':       'user-select-auto',
  'visible':           'make-visible',
  'invisible':         'make-invisible',
  'opacity-0':         'opacity-0',
  'opacity-25':        'opacity-25',
  'opacity-50':        'opacity-50',
  'opacity-75':        'opacity-75',
  'opacity-100':       'opacity-100',
  'transition':        'transition-all',
  'transition-all':    'transition-all',
  'transition-colors': 'transition-colors',
  'transition-opacity':'transition-opacity',
  'transition-transform':'transition-transform',
  'sr-only':           'sr-only',
  'not-sr-only':       'not-sr-only',
  'list-none':         'list-none',
  'list-disc':         'list-disc',
  'list-decimal':      'list-decimal',
  'appearance-none':   'appearance-none',
  'resize-none':       'resize-none',
  'resize':            'resize',
  'resize-y':          'resize-y',
  'resize-x':          'resize-x',
  'object-cover':      'object-fit-cover',
  'object-contain':    'object-fit-contain',
  'object-fill':       'object-fit-fill',
  'object-none':       'object-fit-none',
  'object-scale-down': 'object-fit-scale',
  'isolate':           'isolate',
  'isolation-auto':    'isolation-auto',
  'z-0':   'z-0',
  'z-10':  'z-10',
  'z-20':  'z-20',
  'z-30':  'z-30',
  'z-40':  'z-40',
  'z-50':  'z-50',
  'z-auto':'z-auto',
  'table':          'make-table',
  'table-auto':     'table-auto',
  'table-fixed':    'table-fixed',
  'border-collapse':'border-collapse',
  'border-separate':'border-separate',
  'aspect-auto':     'aspect-auto',
  'aspect-square':   'aspect-square',
  'aspect-video':    'aspect-video',
};

// Tailwind's named max-widths in px (only the ones SantyCSS has survive the
// classmap check below; the rest are reported as unmapped).
const MAX_W_PX   = { xs: 320, sm: 384, md: 448, lg: 512, xl: 576, '2xl': 672,
                     '3xl': 768, '4xl': 896, '5xl': 1024, '6xl': 1152, '7xl': 1280 };

// ─── Dynamic pattern converters ──────────────────────────────────────────────
// Each returns { from, to } or null if no match
const DYNAMIC_PATTERNS = [
  // gap-{n} → gap-{n*4}
  { re: /^gap-(\d+)$/,     fn: m => `gap-${+m[1]*4}` },
  { re: /^gap-x-(\d+)$/,   fn: m => `gap-x-${+m[1]*4}` },
  { re: /^gap-y-(\d+)$/,   fn: m => `gap-y-${+m[1]*4}` },

  // padding
  { re: /^p-(\d+)$/,       fn: m => `add-padding-${+m[1]*4}` },
  { re: /^px-(\d+)$/,      fn: m => `add-padding-x-${+m[1]*4}` },
  { re: /^py-(\d+)$/,      fn: m => `add-padding-y-${+m[1]*4}` },
  { re: /^pt-(\d+)$/,      fn: m => `add-padding-top-${+m[1]*4}` },
  { re: /^pb-(\d+)$/,      fn: m => `add-padding-bottom-${+m[1]*4}` },
  { re: /^pl-(\d+)$/,      fn: m => `add-padding-left-${+m[1]*4}` },
  { re: /^pr-(\d+)$/,      fn: m => `add-padding-right-${+m[1]*4}` },

  // margin
  { re: /^m-(\d+)$/,       fn: m => `add-margin-${+m[1]*4}` },
  { re: /^mx-(\d+)$/,      fn: m => `add-margin-x-${+m[1]*4}` },
  { re: /^my-(\d+)$/,      fn: m => `add-margin-y-${+m[1]*4}` },
  { re: /^mt-(\d+)$/,      fn: m => `add-margin-top-${+m[1]*4}` },
  { re: /^mb-(\d+)$/,      fn: m => `add-margin-bottom-${+m[1]*4}` },
  { re: /^ml-(\d+)$/,      fn: m => `add-margin-left-${+m[1]*4}` },
  { re: /^mr-(\d+)$/,      fn: m => `add-margin-right-${+m[1]*4}` },
  { re: /^-m-(\d+)$/,      fn: m => `subtract-margin-${+m[1]*4}` },
  { re: /^-mt-(\d+)$/,     fn: m => `subtract-margin-top-${+m[1]*4}` },
  { re: /^-mb-(\d+)$/,     fn: m => `subtract-margin-bottom-${+m[1]*4}` },
  { re: /^-ml-(\d+)$/,     fn: m => `subtract-margin-left-${+m[1]*4}` },
  { re: /^-mr-(\d+)$/,     fn: m => `subtract-margin-right-${+m[1]*4}` },
  { re: /^-mx-(\d+)$/,     fn: m => `subtract-margin-left-${+m[1]*4} subtract-margin-right-${+m[1]*4}` },
  { re: /^-my-(\d+)$/,     fn: m => `subtract-margin-top-${+m[1]*4} subtract-margin-bottom-${+m[1]*4}` },

  // width / height fixed values
  { re: /^w-(\d+)$/, fn: m => `set-width-${+m[1]*4}` },
  { re: /^h-(\d+)$/, fn: m => `set-height-${+m[1]*4}` },
  { re: /^min-w-\[(\d+)px\]$/, fn: m => `min-width-${m[1]}` },
  { re: /^max-w-\[(\d+)px\]$/, fn: m => `max-width-${m[1]}` },

  // max-w-{size}
  { re: /^max-w-(xs|sm|md|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl)$/, fn: m => `max-width-${MAX_W_PX[m[1]]}` },

  // grid-cols-{n}
  { re: /^grid-cols-(\d+)$/,  fn: m => `grid-cols-${m[1]}` },
  { re: /^grid-rows-(\d+)$/,  fn: m => `grid-rows-${m[1]}` },
  { re: /^col-span-(\d+|full)$/, fn: m => `span-col-${m[1]}` },
  { re: /^row-span-(\d+|full)$/, fn: m => `span-row-${m[1]}` },

  // text color — text-{color}-{shade}
  { re: /^text-([a-z]+)-(\d+)$/, fn: m => `color-${m[1]}-${m[2]}` },

  // bg color — bg-{color}-{shade}
  { re: /^bg-([a-z]+)-(\d+)$/,   fn: m => `background-${m[1]}-${m[2]}` },

  // border color — border-{color}-{shade}
  { re: /^border-([a-z]+)-(\d+)$/, fn: m => `border-color-${m[1]}-${m[2]}` },

  // opacity-{n}
  { re: /^opacity-(\d+)$/, fn: m => `opacity-${m[1]}` },

  // z-index
  { re: /^z-(\d+)$/, fn: m => `z-${m[1]}` },

  // space-x / space-y (approximate with gap)
  // SantyCSS has its own space-x-/space-y- (margin between children), so these
  // map one-to-one. Before v2.10.1 space-y-1 became gap-y-4, which does
  // nothing on a block container.
  { re: /^space-x-(\d+)$/, fn: m => `space-x-${+m[1]*4}` },
  { re: /^space-y-(\d+)$/, fn: m => `space-y-${+m[1]*4}` },

  // white / black / transparent have no shade number
  { re: /^text-(white|black|transparent|current)$/,   fn: m => `color-${m[1]}` },
  { re: /^bg-(white|black|transparent|current)$/,     fn: m => `background-${m[1]}` },
  { re: /^border-(white|black|transparent|current)$/, fn: m => `border-color-${m[1]}` },

];

// ─── Source framework selection (v2.9.0) ─────────────────────────────────────
// Tailwind has been supported since v2.4.0; Bootstrap is new. `--from=` picks
// the dialect, so the two maps never have to be merged (they disagree on
// several class names — `text-primary` and `d-flex` mean different things).
const bootstrap = require('./lib/bootstrap-map');

let SOURCE = 'tailwind';

// ─── Every class SantyCSS ships ──────────────────────────────────────────────
// A mapping that produces a class SantyCSS doesn't have silently strips the
// style from the user's markup, which is worse than leaving the original class
// and reporting it. So every output is checked against the classmap.
let KNOWN = null;
try {
  KNOWN = new Set(require('./dist/santy-classmap.json').classes);
} catch (e) { /* classmap not built — skip the check */ }

function exists(out) {
  return !KNOWN || out.split(' ').every(c => KNOWN.has(c));
}

// ─── Classes the generator can build ─────────────────────────────────────────
// Anything the bundle lacks but `santycss generate` (or the Vite / PostCSS
// plugin, or santy-jit.js in the browser) can write: padding-10,
// dark:on-hover:background-neutral-800, width-[calc(100%-32px)]. The engine is
// the generator's own, with the bundle's rules as a fallback for any base
// class, so a class accepted here is one the build will produce.
// Tailwind conversions target santy-next.css, the recommended bundle and the
// generator's default base, so a converted class works there.
let JIT = null;
function jit() {
  if (!JIT) {
    const engine = require('./santy-jit.js');
    let simple = new Map();
    let next = null;
    try {
      const { simpleRules, resolveBase, fullSimple } = require('./lib/generate');
      const { selectorClasses } = require('./lib/aliases');
      const css = fs.readFileSync(resolveBase('next'), 'utf8');
      simple = simpleRules(css);
      next = selectorClasses(css);
    } catch (e) { /* bundle not built: the engine alone */ }
    const full = (() => { try { return require('./lib/generate').fullSimple(); } catch (e) { return new Map(); } })();
    JIT = { engine, next, lookup: name => simple.get(name) || full.get(name) || null, cache: new Map() };
  }
  return JIT;
}
function jitRule(cls) {
  const j = jit();
  if (!j.cache.has(cls)) j.cache.set(cls, j.engine.generateRule(cls, { lookup: j.lookup }));
  return j.cache.get(cls);
}
const inNext = c => { const n = jit().next; return n ? n.has(c) : !!(KNOWN && KNOWN.has(c)); };

/** Every class in `out` is in santy-next.css, or the generator can build it. */
function producible(out) {
  return out.split(' ').every(c => inNext(c) || !!jitRule(c));
}
/** Classes in `out` that only exist once the generator has run. */
function needsBuild(out) {
  return out.split(' ').filter(c => !inNext(c));
}

// ─── Convert a single class name ─────────────────────────────────────────────
// Every mapping is written against the pre-2.10 names; the naming grammar
// (lib/naming.js) turns them into current ones: make-flex → display-flex.
const naming = require('./lib/naming');
const tw = require('./lib/tailwind-map');
const toGrammar = out => out && out.split(' ').map(c => naming.toNew(c) || c).join(' ');

// Set while converting a class list that has its own leading-* class.
let LIST_HAS_LEADING = false;

function convertClass(cls) {
  const out = withLineHeight(cls, convertClassBase(cls));
  return out;
}

function withLineHeight(cls, out) {
  if (!out || SOURCE !== 'tailwind' || LIST_HAS_LEADING) return out;
  const m = cls.match(/^text-(xl|[2-9]xl)$/);
  return m ? `${out} ${tw.TEXT_LH[m[1]]}` : out;
}

function convertClassBase(cls) {
  const out = toGrammar(rawConvert(cls));
  if (SOURCE !== 'tailwind') return out && exists(out) ? out : null; // null → unmapped
  if (out && producible(out)) return out;
  const wide = tw.twToSanty(cls);
  if (wide && producible(wide)) return wide;
  // Same name, same meaning (group, peer, cursor-pointer, overflow-hidden…)
  if (cls === 'group' || cls === 'peer') return cls;   // markers for group-*/peer-* variants; no CSS of their own
  if ((tw.SAME.has(cls) || tw.SAME_PREFIX.test(cls)) && producible(cls)) return cls;
  return null;
}

function rawConvert(tw) {
  if (SOURCE === 'bootstrap') {
    const out = bootstrap.convert(tw);
    // A passthrough (class already valid in SantyCSS) is not a conversion.
    return out === null || out === tw ? null : out;
  }
  if (Object.prototype.hasOwnProperty.call(STATIC_MAP, tw)) return STATIC_MAP[tw];
  for (const p of DYNAMIC_PATTERNS) {
    const m = tw.match(p.re);
    if (m) return p.fn(m);
  }
  return null;
}

/** True when a class needs no change because SantyCSS already supports it. */
function isPassthrough(cls) {
  return SOURCE === 'bootstrap' && bootstrap.convert(cls) === cls;
}

// ─── Variants (Tailwind prefix → SantyCSS prefix) ────────────────────────────
// One variant per class, as SantyCSS ships them: `hover:bg-x` → `on-hover:background-x`.
const TW_VARIANTS = {
  hover: 'on-hover', focus: 'on-focus', 'focus-visible': 'on-focus-visible',
  'focus-within': 'on-focus-within', active: 'on-active', disabled: 'on-disabled',
  checked: 'on-checked', first: 'on-first', last: 'on-last', odd: 'on-odd', even: 'on-even',
  placeholder: 'on-placeholder', 'placeholder-shown': 'on-placeholder-shown',
  invalid: 'on-invalid', valid: 'on-valid', required: 'on-required', visited: 'on-visited',
  empty: 'on-empty', open: 'on-open', 'read-only': 'on-read-only',
  indeterminate: 'on-indeterminate', autofill: 'on-autofill',
  'group-hover': 'group-hover',
  'peer-checked': 'peer-checked', 'peer-focus': 'peer-focus',
  'peer-hover': 'peer-hover', 'peer-disabled': 'peer-disabled',
  dark: 'dark', print: 'print', 'motion-safe': 'motion-safe', 'motion-reduce': 'motion-reduce',
  rtl: 'rtl', ltr: 'ltr',
  sm: 'sm', md: 'md', lg: 'lg', xl: 'xl', '2xl': 'xxl',
  'max-sm': 'max-sm', 'max-md': 'max-md', 'max-lg': 'max-lg', 'max-xl': 'max-xl', 'max-2xl': 'max-xxl',
};
for (const a of ['busy', 'checked', 'current', 'disabled', 'expanded', 'hidden', 'invalid', 'pressed', 'selected']) {
  TW_VARIANTS[`aria-${a}`] = `aria-${a}`;
}

/** Split `md:hover:bg-x` into ['md', 'hover'] and 'bg-x', ignoring colons inside [...]. */
function splitVariants(cls) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < cls.length; i++) {
    const c = cls[i];
    if (c === '[') depth++;
    else if (c === ']') depth--;
    else if (c === ':' && depth === 0) { parts.push(cls.slice(start, i)); start = i + 1; }
  }
  parts.push(cls.slice(start));
  return { variants: parts.slice(0, -1), base: parts[parts.length - 1] };
}

/** Tailwind variant → SantyCSS variant, or null. */
function convertVariant(v) {
  if (Object.prototype.hasOwnProperty.call(TW_VARIANTS, v)) return TW_VARIANTS[v];
  const { VARIANTS } = jit().engine;
  if (VARIANTS['on-' + v]) return 'on-' + v;                       // focus-visible, first-of-type…
  if (/^(group|peer)-/.test(v) && VARIANTS[v]) return v;            // group-focus, peer-checked…
  if (['before', 'after'].includes(v)) return v;
  if (['marker', 'selection', 'file', 'backdrop', 'first-letter', 'first-line'].includes(v)) return 'on-' + v;
  if (v === '*') return 'children';
  if (/^(group-|peer-)?(data|aria)-\[[\w-]+(=[\w-]+)?\]$/.test(v)) return v;
  if (/^\[.*&.*\]$/.test(v)) return v;                              // [&>li]:, [&::-webkit-scrollbar]:
  if (/^(group|peer|has)-\[[^\]{};]+\]$/.test(v)) return v;        // peer-[:not(:placeholder-shown)]:
  return null;
}

/** Convert one class token, variants included. Returns null when it can't be mapped. */
function convertToken(cls) {
  if (SOURCE !== 'tailwind') return convertClass(cls);
  // Tailwind's important modifier: !flex (v3) or flex! (v4)
  let important = false;
  let body = cls;
  if (/^!/.test(body)) { important = true; body = body.slice(1); }
  const { variants, base: rawBase } = splitVariants(body);
  let base = rawBase;
  if (/^!/.test(base)) { important = true; base = base.slice(1); }
  if (/!$/.test(base)) { important = true; base = base.slice(0, -1); }
  if (!important && !variants.length) return convertClass(base);

  const vs = [];
  for (const v of variants) {
    const sv = convertVariant(v);
    if (!sv) return null;
    vs.push(sv);
  }
  if (important) vs.unshift('important');
  const b = convertClass(base);
  if (!b) return null;
  const out = b.split(' ').map(c => [...vs, c].join(':')).join(' ');
  return producible(out) ? out : null;
}

// A string is treated as a class list only if every token looks like a
// Tailwind class: lowercase, no spaces, no sentence punctuation.
const CLASS_LIKE = /^!?-?[a-z0-9@*[][a-zA-Z0-9:\-[\]/._%#()&>*=,+!'~]*$/;

// Server/template syntax inside a class attribute: {{ x }}, <?php … ?>, <% … %>, {% … %}, ${…}
const { splitTemplateParts } = require('./lib/template-parts');

function convertList(text, ctx, opts = {}) {
  if (opts.report !== false) {
    const parts = splitTemplateParts(text);
    if (parts.length > 1) return parts.map((part, i) => (i % 2 ? part : convertClassTokens(part, ctx, opts))).join('');
  }
  return convertClassTokens(text, ctx, opts);
}

// ─── @apply ───────────────────────────────────────────────────────────────────
// `@apply` can only inline a plain class: one santy-next.css has as a plain
// rule, or one the JIT builds as one (padding-13, width-[calc(…)]). A variant
// (md:, on-hover:) or a child/pseudo utility (space-y-16) can't be inlined,
// so in an @apply list such tokens keep their Tailwind name and are reported.
let APPLY_INDEX = null;
function applyIndex() {
  if (!APPLY_INDEX) {
    try {
      const { buildIndex } = require('./lib/apply');
      APPLY_INDEX = buildIndex(fs.readFileSync(require('./lib/generate').resolveBase('next'), 'utf8'));
    } catch (e) { APPLY_INDEX = Object.create(null); }
  }
  return APPLY_INDEX;
}
/** The @apply form of a converted class list, or null when @apply can't expand it. */
function applyForm(out) {
  const { resolveApply, hasVariant } = require('./lib/apply');
  const res = [];
  for (let c of out.split(' ')) {
    let bang = '';
    // important:x → x! (the form @apply understands)
    if (c.startsWith('important:')) { c = c.slice('important:'.length); bang = '!'; }
    if (hasVariant(c) || !resolveApply(c, applyIndex())) return null;
    res.push(c + bang);
  }
  return res.join(' ');
}

function convertClassTokens(text, ctx, { report = true, quiet = false, apply = false } = {}) {
  // In an attribute every class-like token is converted (templating such as
  // {{ x }} or <?php ?> is left alone). Inside JS expressions a string is
  // only treated as a class list when every token looks like a class.
  const tokens = text.split(/\s+/).filter(Boolean);
  if (!report && (!tokens.length || !tokens.every(t => CLASS_LIKE.test(t)))) return text;
  LIST_HAS_LEADING = tokens.some(t => /(^|:)!?leading-/.test(t));
  const result = text.replace(/\S+/g, cls => {
    if (!CLASS_LIKE.test(cls)) return cls;
    let mapped = convertToken(cls);
    if (mapped && apply) {
      const form = applyForm(mapped);
      if (!form) {
        ctx.applyLeft.add(`${cls} → ${mapped}`);
        ctx.tokens.push({ cls, ok: false });
        return cls;
      }
      mapped = form;
    }
    ctx.tokens.push({ cls, ok: !!mapped });
    if (mapped && SOURCE === 'tailwind') {
      needsBuild(mapped).forEach(c => ctx.generated.add(c));
      for (const c of mapped.split(' ')) {
        const base = splitVariants(c).base;
        const hit = tw.APPROXIMATE.find(([re]) => re.test(base));
        if (hit) ctx.approx.add(`${cls} → ${mapped}: ${hit[1]}`);
      }
    }
    if (mapped && mapped !== cls) {
      ctx.count++;
      ctx.changes.push({ from: cls, to: mapped });
      return mapped;
    }
    // Classes SantyCSS already understands are correct as-is; only flag the
    // ones a human still has to deal with. Inside JS expressions, only flag
    // tokens that are clearly classes (a bare 'primary' may be a prop value).
    if (!mapped && !isPassthrough(cls) && ((report && !quiet) || /[-:]/.test(cls))) ctx.unmapped.add(cls);
    return cls;
  });
  LIST_HAS_LEADING = false;
  return result;
}

/** Index just past the string literal that opens at `i` (', " or `). */
function skipString(src, i) {
  const q = src[i];
  let j = i + 1;
  while (j < src.length && src[j] !== q) j += src[j] === '\\' ? 2 : 1;
  return j + 1;
}

/** Index just past the bracket that closes the one opening at `i`. */
function matchBracket(src, i) {
  const open = src[i], close = { '{': '}', '(': ')', '[': ']' }[open];
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === '"' || c === "'" || c === '`') { j = skipString(src, j) - 1; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return j + 1;
  }
  return -1;
}

/** Convert class lists in every string literal of a JS expression. */
function convertExpr(expr, ctx) {
  let out = '';
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === '"' || ch === "'") {
      const end = skipString(expr, i);
      out += ch + convertList(expr.slice(i + 1, end - 1), ctx, { report: false }) + ch;
      i = end;
    } else if (ch === '`') {
      // Template literal: convert the static parts, recurse into ${...}.
      let j = i + 1, seg = '';
      out += '`';
      while (j < expr.length && expr[j] !== '`') {
        if (expr[j] === '\\') { seg += expr.slice(j, j + 2); j += 2; continue; }
        if (expr[j] === '$' && expr[j + 1] === '{') {
          out += convertList(seg, ctx); seg = '';
          const end = matchBracket(expr, j + 1);
          if (end < 0) { seg = expr.slice(j); j = expr.length; break; }
          out += '${' + convertExpr(expr.slice(j + 2, end - 1), ctx) + '}';
          j = end;
          continue;
        }
        seg += expr[j++];
      }
      out += convertList(seg, ctx) + '`';
      i = j + 1;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

// ─── Loose mode: class lists in any string literal (JS-family files) ────────
// Component libraries keep classes in theme objects and variant maps
// ({ base: "flex items-center gap-2" }), not in class= attributes. In a
// JS/TS/Vue/Svelte file, a string literal is converted when it reads as a
// class list: every token looks like a class, at least two convert (or the
// only one does and has a "-" or ":"), and two thirds or more convert.
// CSS values that are also Tailwind class names ('inline-block',
// 'ease-in-out', 'line-through') are left alone when they stand alone.
const CSS_VALUES = new Set(['inline-block', 'inline-flex', 'inline-grid', 'inline-table', 'table-cell', 'table-row',
  'table-column', 'table-caption', 'table-row-group', 'table-header-group', 'table-footer-group',
  'table-column-group', 'flow-root', 'list-item', 'line-through', 'ease-in', 'ease-out', 'ease-in-out', 'break-all']);

function convertLooseList(text, ctx) {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (!tokens.length || tokens.length > 80 || !tokens.every(t => CLASS_LIKE.test(t))) return text;
  if (tokens.length === 1 && (CSS_VALUES.has(tokens[0]) || !/[-:]/.test(tokens[0]))) return text;
  const ok = tokens.filter(t => convertToken(t)).length;
  if (tokens.length === 1 ? ok !== 1 : ok < 2 || ok * 3 < tokens.length * 2) return text;
  return convertClassTokens(text, ctx, { report: true, quiet: true });
}

/**
 * A static stretch of a template literal: a class list itself, or markup /
 * JSON holding quoted class lists (`{"toggleClasses": "flex gap-2 ${x}"}`).
 */
function convertLooseTemplatePart(seg, ctx) {
  const whole = convertLooseList(seg, ctx);
  if (whole !== seg || !/["']/.test(seg)) return whole;
  const parts = seg.split(/(["'])/);
  return parts.map((part, i) => {
    if (i % 2) return part;
    // The value of a class="…" attribute in markup: every token, as in HTML.
    if (i >= 2 && /(?:^|[\s<])(?:class|className)=$/.test(parts[i - 2])) return convertList(part, ctx);
    return convertLooseList(part, ctx);
  }).join('');
}

/** [start, end) of each top-level string and template literal in JS source. */
function templateRanges(code) {
  const ranges = [];
  let i = 0;
  while (i < code.length) {
    const ch = code[i];
    if (ch === '/' && (code[i + 1] === '/' || code[i + 1] === '*')) {
      const block = code[i + 1] === '*';
      const end = code.indexOf(block ? '*/' : '\n', i + 2);
      i = end < 0 ? code.length : end + (block ? 2 : 0);
    } else if (ch === '"' || ch === "'") {
      const end = skipString(code, i);
      if (end > code.length || code.slice(i + 1, end - 1).includes('\n')) { i++; continue; }
      ranges.push([i, end]);
      i = end;
    } else if (ch === '`') {
      let j = i + 1;
      while (j < code.length && code[j] !== '`') {
        if (code[j] === '\\') { j += 2; continue; }
        if (code[j] === '$' && code[j + 1] === '{') { const end = matchBracket(code, j + 1); j = end < 0 ? code.length : end; continue; }
        j++;
      }
      ranges.push([i, j + 1]);
      i = j + 1;
    } else i++;
  }
  return ranges;
}

/** Convert class-list strings anywhere in a stretch of JS, skipping comments. */
function convertLoose(code, ctx) {
  let out = '';
  let i = 0;
  while (i < code.length) {
    const ch = code[i];
    if (ch === '/' && (code[i + 1] === '/' || code[i + 1] === '*')) {
      const block = code[i + 1] === '*';
      const end = code.indexOf(block ? '*/' : '\n', i + 2);
      const j = end < 0 ? code.length : end + (block ? 2 : 0);
      out += code.slice(i, j); i = j; continue;
    }
    if (ch === '"' || ch === "'") {
      const end = skipString(code, i);
      const body = code.slice(i + 1, end - 1);
      // Unterminated on its line: an apostrophe in text, not a string.
      if (end > code.length || body.includes('\n')) { out += ch; i++; continue; }
      out += ch + convertLooseTemplatePart(body, ctx) + ch;
      i = end; continue;
    }
    if (ch === '`') {
      let j = i + 1;
      let seg = '';
      out += '`';
      while (j < code.length && code[j] !== '`') {
        if (code[j] === '\\') { seg += code.slice(j, j + 2); j += 2; continue; }
        if (code[j] === '$' && code[j + 1] === '{') {
          out += convertLooseTemplatePart(seg, ctx); seg = '';
          const end = matchBracket(code, j + 1);
          if (end < 0) { seg += code.slice(j); j = code.length; break; }
          out += '${' + convertLoose(code.slice(j + 2, end - 1), ctx) + '}';
          j = end; continue;
        }
        seg += code[j++];
      }
      out += convertLooseTemplatePart(seg, ctx) + (j < code.length ? '`' : '');
      i = j + 1; continue;
    }
    out += ch; i++;
  }
  return out;
}

// class="…", className='…', className={…}, :class="…", and cn()/clsx()/cva()
// calls anywhere. One pass, so a string is never converted twice.
const SITE = /(?<![\w:-])(class(?:Name)?=)(["'{])|(?:\bv-bind|(?<![\w-])):class=(["'])|\b(cn|clsx|classnames|classNames|cx|twMerge|twJoin|cva|tv|classList\.(?:add|remove|toggle|replace|contains))\(|(@apply\s+)/g;

function convertContent(source, { loose = false } = {}) {
  const ctx = { count: 0, unmapped: new Set(), changes: [], tokens: [], generated: new Set(), applyLeft: new Set(), approx: new Set() };
  const gap = text => (loose ? convertLoose(text, ctx) : text);
  // In loose mode a string or template literal is converted as a whole by
  // convertLoose, so class="…" inside one ('<svg class="…">') is left to it.
  const templates = loose ? templateRanges(source) : [];
  // Ranges are sorted and disjoint: binary search (a linear scan per site was
  // quadratic on big files).
  const inTemplate = at => {
    let lo = 0, hi = templates.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const [a, b] = templates[mid];
      if (at <= a) hi = mid - 1;
      else if (at >= b) lo = mid + 1;
      else return true;
    }
    return false;
  };
  // An unclosed bracket makes matchBracket scan to the end of the file. After
  // a few, stop trying bracketed sites, so garbage input stays linear.
  let unclosed = 0;
  const bracket = open => {
    if (unclosed > 20) return -1;
    const end = matchBracket(source, open);
    if (end < 0) unclosed++;
    return end;
  };
  let out = '';
  let last = 0;
  SITE.lastIndex = 0;
  let m;
  while ((m = SITE.exec(source)) !== null) {
    const start = m.index;
    if (templates.length && inTemplate(start)) continue;
    let head, body, tail, end;
    if (m[1] && m[2] === '{') {                       // className={expr}
      const open = start + m[0].length - 1;
      end = bracket(open);
      if (end < 0) continue;
      head = source.slice(start, open + 1); body = convertExpr(source.slice(open + 1, end - 1), ctx); tail = '}';
    } else if (m[1]) {                                // class="list"
      const q = m[2];
      const close = source.indexOf(q, start + m[0].length);
      if (close < 0) continue;
      end = close + 1;
      head = m[0]; body = convertList(source.slice(start + m[0].length, close), ctx); tail = q;
    } else if (m[3]) {                                // :class="expr" (Vue)
      const q = m[3];
      const close = source.indexOf(q, start + m[0].length);
      if (close < 0) continue;
      end = close + 1;
      head = m[0]; body = convertExpr(source.slice(start + m[0].length, close), ctx); tail = q;
    } else if (m[5]) {                                // @apply a b c;
      const rest = source.slice(start + m[0].length);
      const len = rest.search(/[;}\n]/);
      end = start + m[0].length + (len < 0 ? rest.length : len);
      head = m[0]; body = convertList(source.slice(start + m[0].length, end), ctx, { apply: true }); tail = '';
    } else {                                          // cn(...), clsx(...), cva(...)
      const open = start + m[0].length - 1;
      end = bracket(open);
      if (end < 0) continue;
      head = m[0]; body = convertExpr(source.slice(open + 1, end - 1), ctx); tail = ')';
    }
    out += gap(source.slice(last, start)) + head + body + tail;
    last = end;
    SITE.lastIndex = end;
  }
  out += gap(source.slice(last));
  return { result: out, unmapped: [...ctx.unmapped], convCount: ctx.count, changes: ctx.changes,
    tokens: ctx.tokens, generated: [...ctx.generated], applyLeft: [...ctx.applyLeft], approx: [...ctx.approx] };
}

// Tailwind and SantyCSS share some names with different meanings (`gap-4` is
// 16px in Tailwind, 4px in SantyCSS). Converting a file that is already
// SantyCSS would change its values, so such files are skipped unless --force.
// Only class names count (class="…", className, :class, cn()/clsx(), @apply):
// before v2.13 CSS declarations in a <style> block (margin-top: 8px) did too,
// so real Tailwind pages were skipped as "already SantyCSS".
const SANTY_ONLY = /^(?:[a-z-]+:)*(?:display|padding|margin|background|radius|text-size|text-weight|border-color|line-height|max-width|min-height)-[\w-]+$/;
function looksLikeSantyCSS(source) {
  const { extractClasses } = require('./lib/purge-core');
  const tokens = [...extractClasses(source, null, { contextsOnly: true })];
  const apply = /@apply\s+([^;}\n]+)/g;
  let m;
  while ((m = apply.exec(source)) !== null) tokens.push(...m[1].trim().split(/\s+/));
  let n = 0;
  for (const t of tokens) if (SANTY_ONLY.test(t) && ++n >= 3) return true;
  return false;
}

// ─── File walker ─────────────────────────────────────────────────────────────
const EXTS = new Set(['.html', '.htm', '.jsx', '.tsx', '.js', '.ts', '.mjs', '.cjs', '.vue', '.svelte', '.php', '.erb', '.astro', '.mdx', '.css']);
// Files whose string literals may hold class lists (theme objects, variant maps).
const LOOSE_EXTS = new Set(['.jsx', '.tsx', '.js', '.ts', '.mjs', '.cjs', '.vue', '.svelte', '.astro']);

function walkDir(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') continue;
    // A symlink can point outside the folder being converted; never follow it.
    if (entry.isSymbolicLink()) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkDir(full));
    else if (entry.isFile() && EXTS.has(path.extname(entry.name))) files.push(full);
  }
  return files;
}

/** Major Tailwind version from the nearest package.json above `start` (default 3). */
function detectTailwindVersion(start) {
  let dir = path.resolve(start);
  if (fs.existsSync(dir) && !fs.statSync(dir).isDirectory()) dir = path.dirname(dir);
  for (;;) {
    const pkg = path.join(dir, 'package.json');
    if (fs.existsSync(pkg)) {
      try {
        const j = JSON.parse(fs.readFileSync(pkg, 'utf8'));
        const v = { ...j.dependencies, ...j.devDependencies }.tailwindcss;
        if (v) { const m = String(v).match(/(\d+)/); return m ? +m[1] : 3; }
      } catch (e) { /* unreadable package.json */ }
    }
    const up = path.dirname(dir);
    if (up === dir) return 3;
    dir = up;
  }
}

// ─── Main ────────────────────────────────────────────────────────────────────
function main(args) {
  const getArg  = (k, def) => { const m = args.find(a => a.startsWith(`--${k}=`)); return m ? m.slice(k.length + 3) : def; };
  const hasFlag = k => args.includes(`--${k}`);

  SOURCE = (getArg('from', 'santycss') || 'santycss').toLowerCase();
  if (SOURCE !== 'tailwind' && SOURCE !== 'bootstrap') {
    if (SOURCE === 'legacy' || SOURCE === 'santy' || SOURCE === 'santycss') {
      return require('./scripts/migrate.js').main(args.filter(a => !a.startsWith('--from=')));
    }
    console.error('Unknown --from=' + SOURCE + '. Leave it out to update SantyCSS names, or use --from=tailwind / --from=bootstrap.');
    return 1;
  }

  // Tailwind v3 and v4 differ on a few names (rounded-sm, ring). --tw=3|4, or
  // read from the nearest package.json.
  if (SOURCE === 'tailwind') tw.setVersion(getArg('tw', null) || detectTailwindVersion(args.filter(a => !a.startsWith('--'))[0] || '.'));

  const isCheck  = hasFlag('check');
  // A preview unless --write (v2.13). --dry-run is still accepted.
  const isDryRun = !hasFlag('write') || hasFlag('dry-run') || isCheck;
  const isReport = hasFlag('report');
  const isDiff   = hasFlag('diff');
  const isForce  = hasFlag('force');

  // Paths can be given positionally (like the SantyCSS-name migrator) or with
  // --input= / --file=. There is no default: before v2.10.1 a missing path,
  // or a positional one, silently converted every file under the current
  // directory.
  const targets = args.filter(a => !a.startsWith('--'));
  if (getArg('input')) targets.push(getArg('input'));
  if (getArg('file'))  targets.push(getArg('file'));
  if (!targets.length) {
    console.error(`Name the files or folders to convert, e.g.\n  npx santycss migrate --from=${SOURCE} src/          (preview)\n  npx santycss migrate --from=${SOURCE} src/ --write  (apply)`);
    return 2;
  }

  const files = [];
  for (const t of targets) {
    if (!fs.existsSync(t)) { console.error(`  ✖ not found: ${t}`); return 2; }
    if (fs.statSync(t).isDirectory()) files.push(...walkDir(path.resolve(t)));
    else files.push(path.resolve(t));
  }
  if (files.length === 0) {
    console.log('No HTML/JSX/TSX/Vue files found.');
    return 0;
  }

  let totalConverted = 0;
  let totalFiles = 0;
  const skipped = [];
  const allUnmapped = new Set();
  const allGenerated = new Set();
  const allApplyLeft = new Set();
  const allApprox = new Set();

  for (const file of [...new Set(files)]) {
    const source = fs.readFileSync(file, 'utf8');
    const rel = path.relative(process.cwd(), file) || file;
    if (SOURCE === 'tailwind' && !isForce && looksLikeSantyCSS(source)) { skipped.push(rel); continue; }
    const loose = SOURCE === 'tailwind' && !hasFlag('strict') && LOOSE_EXTS.has(path.extname(file));
    const { result, unmapped, convCount, changes, generated, applyLeft, approx } = convertContent(source, { loose });
    generated.forEach(c => allGenerated.add(c));
    approx.forEach(c => allApprox.add(c));
    applyLeft.forEach(c => allApplyLeft.add(`${rel}: ${c}`));

    unmapped.forEach(c => allUnmapped.add(c));
    if (convCount === 0) continue;
    totalConverted += convCount;
    totalFiles++;

    console.log(`  ${isDryRun ? '[dry-run]' : '✔ '} ${rel}  (${convCount} replacements)`);
    if (isDiff) changes.forEach(c => console.log(`      ${c.from} → ${c.to}`));
    if (!isDryRun) fs.writeFileSync(file, result, 'utf8');
  }

  console.log(`\n  SantyCSS migrate (${SOURCE})${isDryRun ? ' — preview, nothing written' : ' — done'}`);
  console.log(`  Files changed : ${totalFiles}`);
  console.log(`  Classes mapped: ${totalConverted}`);

  if (skipped.length) {
    console.log(`\n  Skipped ${skipped.length} file(s) that already use SantyCSS class names (pass --force to convert them anyway):`);
    skipped.slice(0, 10).forEach(f => console.log(`    - ${f}`));
    if (skipped.length > 10) console.log(`    … and ${skipped.length - 10} more`);
  }

  if (allUnmapped.size) {
    const list = [...allUnmapped].sort();
    const shown = isReport ? list : list.slice(0, 20);
    console.log(`\n  Left unchanged (${list.length}) — no automatic mapping; check each by hand:`);
    shown.forEach(c => console.log(`    - ${c}`));
    if (shown.length < list.length) console.log(`    … and ${list.length - shown.length} more (--report lists all)`);
  }

  if (allGenerated.size) {
    const list = [...allGenerated].sort();
    console.log(`\n  ${list.length} converted class(es) are not in the prebuilt CSS, e.g. ${list.slice(0, 3).join(', ')}.`);
    console.log('  Build your CSS from your files so they exist (the Vite and PostCSS plugins do this too):');
    console.log('    npx santycss generate "src/**/*.{html,jsx,tsx,vue}" --out=public/santy.css');
  }

  if (allApprox.size) {
    const list = [...allApprox].sort();
    console.log(`\n  Converted approximately (${list.length}) — check how these look:`);
    list.forEach(c => console.log(`    - ${c}`));
  }

  if (allApplyLeft.size) {
    const list = [...allApplyLeft].sort();
    console.log(`\n  Left in @apply (${list.length}): @apply can't inline variants or utilities that style children, so these keep their Tailwind name:`);
    list.slice(0, isReport ? list.length : 20).forEach(c => console.log(`    - ${c}`));
    console.log('  Put the converted class on the element instead.');
  }

  if (isDryRun && !isCheck && totalConverted) {
    console.log(`\n  Preview only. Run again with --write to apply these changes.`);
  }

  if (isCheck && totalConverted) return 1;
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = {
  main,
  convertContent,
  convertClass,
  convertToken,
  setSource(s) { SOURCE = s; },
  setTailwindVersion: v => tw.setVersion(v),
  detectTailwindVersion,
};
