'use strict';
/**
 * Tailwind → SantyCSS, one base class at a time (no variants, no `!`).
 *
 *   twToSanty('px-2.5')          → 'padding-x-10'
 *   twToSanty('-translate-y-1/2') → 'translate-y-minus-1-of-2'
 *   twToSanty('bg-white/10')     → 'background-white/10'
 *   twToSanty('w-[calc(100%-32px)]') → 'width-[calc(100%-32px)]'
 *
 * It only proposes a name. migrate.js keeps it if the bundle has it or the
 * generator (santy-jit.js) can build it, and reports it otherwise.
 *
 * Tailwind's spacing scale is 4px a step, so p-4 is padding-16; SantyCSS
 * numbers are pixels.
 */

const TEXT_PX = { xs: 12, sm: 14, base: 16, lg: 18, xl: 20, '2xl': 24, '3xl': 30, '4xl': 36,
  '5xl': 48, '6xl': 60, '7xl': 72, '8xl': 96, '9xl': 128 };
// Tailwind's large text sizes also set a tight line height. SantyCSS's
// text-size-* set only the size (the base line height is 1.5), so the migrator
// adds these unless the class list sets its own leading-*.
const TEXT_LH = { xl: 'line-height-[1.4]', '2xl': 'line-height-[calc(4/3)]', '3xl': 'line-height-[1.2]',
  '4xl': 'line-height-[calc(10/9)]', '5xl': 'line-height-none', '6xl': 'line-height-none', '7xl': 'line-height-none',
  '8xl': 'line-height-none', '9xl': 'line-height-none' };
// Tailwind v4 renamed the small end of several scales one step down: v4
// rounded-xs / shadow-xs / blur-xs are v3's -sm, and v4's -sm is v3's bare
// class. A bare `ring` became 1px instead of 3px. setVersion() picks the scale.
//
//   radius:  SantyCSS px, so v4 rounded-sm → radius-4 (v3: radius-2)
//   blur, backdrop-blur: SantyCSS has the same px as Tailwind v3 for each
//            name (blur-sm 4px, blur 8px), so v4 blur-sm → blur, blur-xs → blur-sm
//   shadow:  SantyCSS names follow Tailwind v3's (shadow-sm, shadow, shadow-md),
//            so v4 shadow-sm → shadow, shadow-xs → shadow-sm, shadow-2xs →
//            shadow-xs. The values are SantyCSS's own (themed in santy-next),
//            not Tailwind's exact box-shadows.
const RADIUS_V3 = { none: 0, xs: 2, sm: 2, '': 4, md: 6, lg: 8, xl: 12, '2xl': 16, '3xl': 24, '4xl': 32 };
const RADIUS_V4 = { ...RADIUS_V3, sm: 4 };
const SHADOW_V3 = { '2xs': 'xs', xs: 'xs', sm: 'sm', '': '', md: 'md', lg: 'lg', xl: 'xl', '2xl': '2xl', inner: 'inner', none: 'none' };
const SHADOW_V4 = { ...SHADOW_V3, '2xs': 'xs', xs: 'sm', sm: '' };
const BLUR_V3 = { none: 'none', xs: 'sm', sm: 'sm', '': '', md: 'md', lg: 'lg', xl: 'xl', '2xl': '2xl', '3xl': '3xl' };
const BLUR_V4 = { ...BLUR_V3, xs: 'sm', sm: '' };
let RADIUS_PX = RADIUS_V3;
let SHADOW = SHADOW_V3;
let BLUR = BLUR_V3;
let RING_DEFAULT = 3;
function setVersion(v) {
  const four = +v >= 4;
  RADIUS_PX = four ? RADIUS_V4 : RADIUS_V3;
  SHADOW = four ? SHADOW_V4 : SHADOW_V3;
  BLUR = four ? BLUR_V4 : BLUR_V3;
  RING_DEFAULT = four ? 1 : 3;
}
const MAX_W_PX = { '3xs': 256, '2xs': 288, xs: 320, sm: 384, md: 448, lg: 512, xl: 576, '2xl': 672,
  '3xl': 768, '4xl': 896, '5xl': 1024, '6xl': 1152, '7xl': 1280 };
const SCREEN_PX = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 };
const LEADING = { none: 'none', tight: 'tight', snug: 'snug', normal: 'normal', relaxed: 'relaxed', loose: 'loose' };
const TRACKING = { tighter: 'tighter', tight: 'tight', normal: 'normal', wide: 'wide', wider: 'wider', widest: 'widest' };
const DIR = { t: 'top', b: 'bottom', l: 'left', r: 'right', tr: 'top-right', tl: 'top-left', br: 'bottom-right', bl: 'bottom-left' };
const SIDE = { t: 'top', b: 'bottom', l: 'left', r: 'right', x: 'x', y: 'y', s: 'start', e: 'end' };
const CORNER = { t: 'top', b: 'bottom', l: 'left', r: 'right', s: 'start', e: 'end',
  tl: 'top-left', tr: 'top-right', bl: 'bottom-left', br: 'bottom-right' };
const ORIGIN = { center: 'center', top: 'top', 'top-right': 'top-right', right: 'right', 'bottom-right': 'bottom-right',
  bottom: 'bottom', 'bottom-left': 'bottom-left', left: 'left', 'top-left': 'top-left' };
const WEIGHT = { thin: 'thin', extralight: 'extra-light', light: 'light', normal: 'normal', medium: 'medium',
  semibold: 'semibold', bold: 'bold', extrabold: 'extra-bold', black: 'black-weight' };
const COLOR_NAMES = /^(?:(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-(?:50|[1-9]00|950)|white|black|transparent|current|inherit)$/;

const num = n => String(Math.round(n * 1000) / 1000);

/** Spacing value → SantyCSS value: 4 → 16, 2.5 → 10, px → 1, 1/2 → 1-of-2, [13px] → 13. */
function spacing(v, { fractions = true, keywords = [] } = {}) {
  if (/^\d+(\.\d+)?$/.test(v)) return num(+v * 4);
  if (v === 'px') return '1';
  if (v === '0') return '0';
  if (fractions && /^\d+\/\d+$/.test(v)) return v.replace('/', '-of-');
  if (keywords.includes(v)) return v;
  const m = v.match(/^\[(-?\d+(?:\.\d+)?)(px|rem)?\]$/);
  if (m && (m[2] || m[1] === '0')) return num(m[2] === 'rem' ? +m[1] * 16 : +m[1]);
  if (/^\[.+\]$/.test(v)) return v; // any other arbitrary value: kept as width-[…]
  return null;
}

/** text-red-500/50, bg-[#fff], ring-white/10 → the colour part, or null. */
function colorPart(v) {
  const m = v.match(/^(.+?)(\/(\d+|\[\d*\.?\d+\]))?$/);
  let base = m[1];
  let alpha = m[3];
  if (alpha && alpha[0] === '[') {
    const a = parseFloat(alpha.slice(1, -1));
    alpha = String(Math.round(a <= 1 ? a * 100 : a));
  }
  const isColor = COLOR_NAMES.test(base) ||
    /^\[(#[0-9a-fA-F]{3,8}|(rgb|rgba|hsl|hsla|oklch|color)\(.*\)|var\(--[\w-]+\))\]$/.test(base);
  if (!isColor) return null;
  return base + (alpha ? '/' + alpha : '');
}

function arbitrary(v) { return /^\[.+\]$/.test(v) ? v : null; }

const RULES = [
  // ── spacing ──
  [/^(-?)([pm])([xytblrse]?)-(.+)$/, (neg, pm, side, v) => {
    const val = spacing(v, { fractions: false, keywords: pm === 'm' && !neg ? ['auto'] : [] });
    if (val == null) return null;
    const prop = pm === 'p' ? 'padding' : 'margin';
    const s = side ? '-' + SIDE[side] : '';
    if (neg) return /^\[/.test(val) ? null : `${prop}${s}-minus-${val}`;
    return `${prop}${s}-${val}`;
  }],
  [/^(gap-x|gap-y|gap)-(.+)$/, (p, v) => { const val = spacing(v, { fractions: false }); return val && `${p}-${val}`; }],
  [/^(-?)space-([xy])-(.+)$/, (neg, a, v) => { const val = spacing(v, { fractions: false }); return val && !/\[/.test(val) && `space-${a}-${neg ? 'minus-' : ''}${val}`; }],

  // ── sizing ──
  [/^(w|h|size)-(.+)$/, (p, v) => {
    const name = { w: 'width', h: 'height', size: 'size' }[p];
    const kw = { full: 'full', screen: 'screen', auto: 'auto', min: 'min', max: 'max', fit: 'fit',
      dvh: 'dvh', svh: 'svh', lvh: 'lvh', dvw: 'dvw', svw: 'svw', lvw: 'lvw' };
    if (kw[v]) return `${name}-${kw[v]}`;
    const val = spacing(v);
    return val && `${name}-${val}`;
  }],
  [/^(min|max)-(w|h)-(.+)$/, (mm, wh, v) => {
    const name = `${mm}-${wh === 'w' ? 'width' : 'height'}`;
    if (['full', 'screen', 'min', 'max', 'fit', 'none', 'dvh', 'svh', 'lvh', 'auto'].includes(v)) return `${name}-${v}`;
    if (mm === 'max' && wh === 'w') {
      if (MAX_W_PX[v]) return `${name}-${MAX_W_PX[v]}`;
      const s = v.match(/^screen-(sm|md|lg|xl|2xl)$/);
      if (s) return `${name}-${SCREEN_PX[s[1]]}`;
      if (v === 'prose') return `${name}-[65ch]`;
    }
    const val = spacing(v);
    return val && `${name}-${val}`;
  }],

  // ── position ──
  [/^(-?)(top|right|bottom|left|inset-x|inset-y|inset|start|end)-(.+)$/, (neg, side, v) => {
    const val = spacing(v, { keywords: neg ? [] : ['auto', 'full'] });
    if (val == null) return null;
    if (neg && val === 'full') return `${side}-minus-full`;
    if (neg) return /^\[/.test(val) ? null : `${side}-minus-${val}`;
    return `${side}-${val}`;
  }],
  [/^(-?)translate-([xy])-(.+)$/, (neg, a, v) => {
    const val = spacing(v, { keywords: ['full'] });
    if (val == null) return null;
    if (neg) return /^\[/.test(val) ? null : `translate-${a}-minus-${val}`;
    return `translate-${a}-${val}`;
  }],
  [/^(-?)rotate-(\d+)$/, (neg, n) => (neg ? `rotate-minus-${n}` : `rotate-${n}`)],
  [/^scale-(x-|y-)?(\d+)$/, (a, n) => `scale-${a || ''}${n}`],
  [/^origin-(.+)$/, v => (ORIGIN[v] ? `transform-origin-${ORIGIN[v]}` : arbitrary(v) && `transform-origin-${v}`)],
  [/^(-?)z-(.+)$/, (neg, v) => {
    if (v === 'auto') return 'z-index-auto';
    const n = /^\d+$/.test(v) ? v : (v.match(/^\[(\d+)\]$/) || [])[1];
    return n != null ? (neg ? `z-index-minus-${n}` : `z-index-${n}`) : null;
  }],

  // ── typography ──
  [/^text-(.+)$/, v => {
    if (TEXT_PX[v]) return `text-size-${TEXT_PX[v]}`;
    const c = colorPart(v);
    if (c) return `color-${c}`;
    const m = v.match(/^\[(\d+(?:\.\d+)?)(px|rem)\]$/);
    if (m) return `text-size-${num(m[2] === 'rem' ? +m[1] * 16 : +m[1])}`;
    if (/^\[(\d|clamp|calc|min|max|var)/.test(v)) return `text-size-${v}`;
    if (['start', 'end', 'left', 'right', 'center', 'justify', 'wrap', 'nowrap', 'balance', 'pretty', 'ellipsis', 'clip'].includes(v)) return `text-${v}`;
    return null;
  }],
  [/^font-(.+)$/, v => (WEIGHT[v] ? `text-${WEIGHT[v]}` : ['mono', 'sans', 'serif'].includes(v) ? `font-${v}` :
    /^\[\d+\]$/.test(v) ? `text-weight-${v}` : arbitrary(v) && `font-${v}`)],
  [/^leading-(.+)$/, v => {
    if (LEADING[v]) return `line-height-${LEADING[v]}`;
    if (/^\d+(\.\d+)?$/.test(v)) return `line-height-[${num(+v * 4)}px]`;
    return arbitrary(v) && `line-height-${v}`;
  }],
  [/^tracking-(.+)$/, v => (TRACKING[v] ? `letter-spacing-${TRACKING[v]}` : arbitrary(v) && `letter-spacing-${v}`)],
  [/^whitespace-(.+)$/, v => ({ nowrap: 'text-nowrap', normal: 'text-wrap', pre: 'text-pre', 'pre-line': 'text-pre-line',
    'pre-wrap': 'text-pre-wrap', 'break-spaces': 'text-break-spaces' })[v] || null],
  [/^break-(words|all|keep|normal)$/, v => ({ words: 'text-break-word', all: 'text-break-all', keep: 'text-break-keep', normal: 'text-break-normal' })[v]],
  [/^line-clamp-(\d+)$/, n => `line-clamp-${n}`],
  [/^underline-offset-(\d+)$/, n => `underline-offset-${n}`],
  [/^decoration-(.+)$/, v => {
    if (/^\d+$/.test(v)) return `decoration-${v}`;
    if (['solid', 'dashed', 'dotted', 'wavy'].includes(v)) return `decoration-${v}`;
    const c = colorPart(v);
    return c && `decoration-color-${c}`;
  }],
  [/^(placeholder|caret|accent)-(.+)$/, (p, v) => {
    const c = colorPart(v);
    if (!c) return null;
    return p === 'placeholder' ? `on-placeholder:color-${c}` : `${p}-color-${c}`;
  }],
  [/^list-(.+)$/, v => (['none', 'disc', 'decimal', 'inside', 'outside'].includes(v) ? `list-${v}` : null)],
  [/^(antialiased)$/, () => 'font-smoothing'],
  [/^(tabular-nums|proportional-nums)$/, v => v],

  // ── backgrounds ──
  [/^bg-(gradient|linear)-to-(t|b|l|r|tr|tl|br|bl)$/, (_, d) => `gradient-to-${DIR[d]}`],
  [/^bg-(.+)$/, v => {
    const c = colorPart(v);
    if (c) return `background-${c}`;
    if (/^\[(url|linear-gradient|radial-gradient|conic-gradient)\(/.test(v)) return `background-${v}`;
    if (['cover', 'contain', 'auto', 'fixed', 'local', 'scroll', 'center', 'top', 'bottom', 'left', 'right',
      'repeat', 'repeat-x', 'repeat-y', 'repeat-round', 'repeat-space'].includes(v)) return `background-${v}`;
    if (v === 'no-repeat') return 'background-repeat-none';
    if (/^clip-(text|border|padding|content)$/.test(v)) return `background-${v}`;
    return null;
  }],
  [/^(from|via|to)-(.+)$/, (p, v) => { const c = colorPart(v); return c && `${p}-${c}`; }],

  // ── borders ──
  [/^border(?:-([xytblrse]))?(?:-(\d+))?$/, (s, n) => `border-${s ? SIDE[s] + '-' : ''}${n || 1}`],
  [/^border-([xytblrse])-\[(\d+(?:\.\d+)?)px\]$/, (s, n) => `border-${SIDE[s]}-${n}`],
  [/^border-([tblr])-(.+)$/, (s, v) => { const c = colorPart(v); return c && `border-${SIDE[s]}-color-${c}`; }],
  [/^border-(.+)$/, v => {
    const c = colorPart(v);
    if (c) return `border-color-${c}`;
    if (['solid', 'dashed', 'dotted', 'double', 'hidden', 'none'].includes(v)) return `border-${v}`;
    const m = v.match(/^\[(\d+(?:\.\d+)?)px\]$/);
    return m ? `border-${m[1]}` : null;
  }],
  [/^rounded(?:-(t|b|l|r|s|e|tl|tr|bl|br))?(?:-(none|xs|sm|md|lg|xl|2xl|3xl|4xl|full|\[\d+px\]))?$/, (c, size = '') => {
    let px;
    if (size === 'full') px = 'full';
    else if (/^\[/.test(size)) px = size.slice(1, -3);
    else px = String(RADIUS_PX[size]);
    if (!c) return px === 'full' ? 'radius-pill' : `radius-${px}`;
    return `radius-${CORNER[c]}-${px}`;
  }],
  [/^ring(?:-(\d+))?$/, n => `ring-${n || RING_DEFAULT}`],
  // ring-offset-N maps to SantyCSS's ring-offset-N, which is only close: it
  // draws its own N px white gap plus a 2px ring in the primary colour, in
  // place of ring-N and the ring colour. migrate.js reports it as
  // approximate. ring-inset and ring-offset-<colour> stay unmapped (reported):
  // SantyCSS's ring-inset sets a variable no ring reads.
  [/^ring-offset-(\d+)$/, n => `ring-offset-${n}`],
  [/^ring-(inset|offset-.+)$/, () => null],
  [/^ring-(.+)$/, v => { const c = colorPart(v); return c && `ring-color-${c}`; }],
  [/^outline(?:-(\d+))?$/, n => (n ? `outline-${n}` : 'outline')],
  [/^outline-(.+)$/, v => {
    if (['none', 'dashed', 'hidden'].includes(v)) return `outline-${v}`;
    const m = v.match(/^offset-(\d+)$/);
    if (m) return `outline-offset-${m[1]}`;
    const c = colorPart(v);
    return c && `outline-color-${c}`;
  }],
  [/^divide-([xy])(?:-(\d+))?$/, (a, n) => `divide-${a}${n && n !== '1' ? '-' + n : ''}`],
  [/^divide-(.+)$/, v => { const c = colorPart(v); return c && `divide-color-${c}`; }],
  [/^(fill|stroke)-(.+)$/, (p, v) => { const c = colorPart(v); return c && `${p}-${c}`; }],
  [/^backdrop-saturate-(\d+)$/, n => `[backdrop-filter:saturate(${n}%)]`],
  [/^overflow-(x|y)-clip$/, a => `[overflow-${a}:clip]`],

  // ── effects ──
  [/^shadow(?:-(.+))?$/, (v = '') => {
    if (v in SHADOW) return SHADOW[v] ? `shadow-${SHADOW[v]}` : 'shadow';
    return arbitrary(v) && `shadow-${v}`;
  }],
  [/^(backdrop-)?blur(?:-(none|xs|sm|md|lg|xl|2xl|3xl))?$/, (bd, v = '') => {
    const name = BLUR[v];
    if (name == null) return null;
    if (!bd && (name === '2xl' || name === '3xl')) return `[filter:blur(${name === '2xl' ? 40 : 64}px)]`;
    return `${bd || ''}blur${name ? '-' + name : ''}`;
  }],
  [/^opacity-(\d+)$/, n => `opacity-${n}`],
  [/^opacity-\[(0?\.\d+|1)\]$/, n => `opacity-${Math.round(+n * 100)}`],

  // ── transitions ──
  [/^duration-(\d+)$/, n => `transition-duration-${n}`],
  [/^delay-(\d+)$/, n => `transition-delay-${n}`],
  [/^ease-(linear|in|out|in-out)$/, e => `transition-ease-${e}`],
  [/^transition-(all|colors|opacity|shadow|transform|none)$/, v => `transition-${v}`],

  // ── flex & grid ──
  [/^(shrink|grow)(?:-(\d+))?$/, (p, n) => {
    const name = p === 'shrink' ? 'flex-shrink' : 'flex-grow';
    if (n === '0') return `${name}-none`;
    return n && n !== '1' ? `${name}-${n}` : name;
  }],
  [/^flex-(shrink|grow)-(\d+)$/, (p, n) => (n === '0' ? `flex-${p}-none` : `flex-${p}-${n}`)],
  [/^basis-(.+)$/, v => { const val = spacing(v, { keywords: ['full', 'auto'] }); return val && `flex-basis-${val}`; }],
  [/^order-(.+)$/, v => (/^(\d+|first|last|none)$/.test(v) ? `order-${v}` : null)],
  [/^(col|row)-(start|end)-(\d+)$/, (a, b, n) => `${a}-${b}-${n}`],
  [/^grid-(cols|rows)-\[(.+)\]$/, (a, v) => `grid-${a}-[${v}]`],
  [/^(place-items|place-content|place-self|auto-cols|auto-rows)-(.+)$/, (p, v) => `${p}-${v}`],
  [/^items-(start|center|end|stretch|baseline)$/, v => `align-${v}`],
  [/^justify-(items|self)-(.+)$/, (p, v) => `justify-${p}-${v}`],
  [/^align-(top|middle|bottom|baseline|text-top|text-bottom)$/, v => `vertical-align-${v}`],
  [/^float-(left|right|none|start|end)$/, v => `float-${v}`],
  [/^clear-(both|left|right|none)$/, v => `clear-${v}`],
  [/^box-(border|content)$/, v => `box-${v}`],
  [/^object-(.+)$/, v => (['top', 'bottom', 'left', 'right', 'center'].includes(v) ? `object-position-${v}` : null)],
  [/^aspect-\[(\d+)\/(\d+)\]$/, (a, b) => `aspect-[${a}/${b}]`],
  [/^content-\[(.*)\]$/, v => `content-[${v}]`],
  [/^content-none$/, () => 'content-none'],
  [/^transform-none$/, () => 'transform-none'],
  [/^snap-(x|y)$/, v => `scroll-snap-${v}-proximity`],
  [/^snap-(center|start|end|none)$/, v => `scroll-snap-${v}`],
  [/^animate-(spin|ping|pulse|bounce|none)$/, v => `animate-${v}`],
  // Arbitrary properties keep their form: [scrollbar-width:none]
  [/^(\[(?:[a-z-]+|--[\w-]+):[^\]]+\])$/, v => v],
];

/** Classes whose name and meaning are the same in both. */
const SAME = new Set([
  'group', 'peer', 'sr-only', 'not-sr-only', 'truncate', 'isolate', 'container', 'invisible', 'visible',
  'outline-none', 'transition', 'grow', 'shrink', 'shadow', 'blur', 'grayscale', 'invert', 'sepia',
  'text-balance', 'text-pretty', 'text-wrap', 'text-nowrap', 'text-ellipsis', 'text-clip', 'scroll-smooth',
]);
const SAME_PREFIX = /^(cursor|overflow|overscroll|pointer-events|select|backdrop-blur|blur|aspect|columns|break-(?:before|after|inside)|grid-flow|touch|will-change|appearance|resize|table|object-fit|scroll-snap|snap|mix-blend|bg-blend|drop-shadow|brightness|contrast|saturate|hue-rotate)-/;

function twToSanty(tw) {
  if (/^(constructor|__proto__|prototype|toString|valueOf|hasOwnProperty)$/.test(tw)) return null;
  for (const [re, fn] of RULES) {
    const m = tw.match(re);
    if (m) {
      const out = fn(...m.slice(1));
      if (out) return out;
    }
  }
  return null;
}

/** Mappings that are only close, which the migrator lists for a check by hand. */
const APPROXIMATE = [
  [/^ring-offset-\d+$/, 'SantyCSS draws the gap plus a 2px primary-colour ring itself; ring-N and the ring colour are overridden'],
];

module.exports = { twToSanty, setVersion, spacing, colorPart, SAME, SAME_PREFIX, TEXT_LH, APPROXIMATE };
