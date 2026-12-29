'use strict';
/**
 * The benchmark's tasks. Each has a prompt and checks on the computed style of
 * the rendered answer, so any framework can be scored with them.
 *
 * check(target, property, expected, when)
 *   target    the element with data-t="target" (first one if there are more)
 *   expected  a string: equal · {min,max}: pixels · {hue} · {tone:'light'|'dark'}
 *             {cols:n} · {not:'x'} · {changes:true}: differs from the plain state
 *   when      {w: viewport width (1280)} {hover} {focus} {dark}
 */
const M = 375, T = 800, D = 1280;
const c = (t, prop, want, when = {}) => ({ t, prop, want, when });
const px = (t, prop, n, when) => c(t, prop, `${n}px`, when);
const pad = (t, n, when) => ['padding-top', 'padding-right', 'padding-bottom', 'padding-left'].map(p => px(t, p, n, when));
const hue = (t, prop, h, when) => c(t, prop, { hue: h }, when);
const cols = (t, n, w) => c(t, 'grid-template-columns', { cols: n }, { w });
const tasks = [];
const add = (group, prompt, ...checks) => tasks.push({ id: `${group}-${String(tasks.filter(t => t.group === group).length + 1).padStart(2, '0')}`, group, prompt, checks: checks.flat() });

// ── Exact numbers ──
add('numbers', 'A div "box" with 24px padding on all sides.', pad('box', 24));
add('numbers', 'A div "box" with 18px vertical and 30px horizontal padding.', px('box', 'padding-top', 18), px('box', 'padding-bottom', 18), px('box', 'padding-left', 30), px('box', 'padding-right', 30));
add('numbers', 'A div "box" exactly 137px wide and 64px high.', px('box', 'width', 137), px('box', 'height', 64));
add('numbers', 'A paragraph "text" at 18px, bold (700).', px('text', 'font-size', 18), c('text', 'font-weight', '700'));
add('numbers', 'A div "box" with a 2px solid red border and 10px corner radius.', px('box', 'border-top-width', 2), c('box', 'border-top-style', 'solid'), hue('box', 'border-top-color', 'red'), px('box', 'border-top-left-radius', 10));
add('numbers', 'A div "box" with a 4px solid blue border on the left side only.', px('box', 'border-left-width', 4), c('box', 'border-left-style', 'solid'), hue('box', 'border-left-color', 'blue'), px('box', 'border-right-width', 0));
add('numbers', 'A heading "title" at 40px with a bottom margin of 28px.', px('title', 'font-size', 40), px('title', 'margin-bottom', 28));
add('numbers', 'A div "box" with 37px padding.', pad('box', 37));
add('numbers', 'A div "box" at most 640px wide, centred horizontally with auto margins.', px('box', 'max-width', 640), px('box', 'width', 640), c('box', 'margin-left', { min: 300, max: 330 }));
add('numbers', 'A column "stack" (flex, vertical) with a 14px gap and three children.', c('stack', 'display', 'flex'), c('stack', 'flex-direction', 'column'), px('stack', 'row-gap', 14));
add('numbers', 'A div "box" pulled up with a top margin of -20px.', px('box', 'margin-top', -20));
add('numbers', 'A circle "avatar", 56px by 56px.', px('avatar', 'width', 56), px('avatar', 'height', 56), c('avatar', 'border-top-left-radius', { min: 28 }));

// ── Layout ──
add('layout', 'A row "row" (flex) with its children vertically centred and pushed to opposite ends.', c('row', 'display', 'flex'), c('row', 'align-items', 'center'), c('row', 'justify-content', 'space-between'));
add('layout', 'A flex container "box", 300px high, with its one child centred both ways.', c('box', 'display', 'flex'), px('box', 'height', 300), c('box', 'align-items', 'center'), c('box', 'justify-content', 'center'));
add('layout', 'A grid "grid" with four equal columns and a 20px gap.', cols('grid', 4, D), px('grid', 'column-gap', 20), px('grid', 'row-gap', 20));
add('layout', 'A grid "grid" with three columns where the first child "wide" spans two columns.', cols('grid', 3, D), c('wide', 'grid-column-start', { matches: 'span 2|^1$' }), c('wide', 'width', { ratioOf: 'grid', min: 0.6, max: 0.72 }));
add('layout', 'A header "bar" that sticks to the top while scrolling, above other content (z-index 50).', c('bar', 'position', 'sticky'), px('bar', 'top', 0), c('bar', 'z-index', '50'));
add('layout', 'A positioned container "box" with a badge "badge" placed absolutely 8px from the top and 8px from the right.', c('box', 'position', { matches: 'relative' }), c('badge', 'position', 'absolute'), px('badge', 'top', 8), px('badge', 'right', 8));
add('layout', 'A flex row "row" where the first child "side" is 240px wide and never shrinks, and the second child "main" takes the remaining space.', c('row', 'display', 'flex'), px('side', 'width', 240), c('side', 'flex-shrink', '0'), c('main', 'flex-grow', '1'));
add('layout', 'A flex container "tags" whose children wrap onto new lines, with an 8px gap.', c('tags', 'display', 'flex'), c('tags', 'flex-wrap', 'wrap'), px('tags', 'column-gap', 8));
add('layout', 'A div "box", 200px high, that scrolls vertically when its content is too tall.', px('box', 'height', 200), c('box', 'overflow-y', 'auto|scroll'));
add('layout', 'A paragraph "text", 200px wide, that stays on one line and ends in an ellipsis when it is too long.', px('text', 'width', 200), c('text', 'overflow-x', 'hidden'), c('text', 'text-overflow', 'ellipsis'), c('text', 'white-space', 'nowrap'));

// ── Responsive ──
const R = 'Phones are 375px wide, tablets 800px, desktops 1280px. ';
add('responsive', R + 'A grid "grid" with one column on phones and three on desktop.', cols('grid', 1, M), cols('grid', 3, D));
add('responsive', R + 'A grid "grid" with one column on phones, two on tablets and four on desktop, with a 24px gap.', cols('grid', 1, M), cols('grid', 2, T), cols('grid', 4, D), px('grid', 'column-gap', 24));
add('responsive', R + 'A box "stack" whose children are stacked vertically on phones and side by side from tablets up.', c('stack', 'flex-direction', 'column', { w: M }), c('stack', 'flex-direction', 'row', { w: T }), c('stack', 'display', 'flex', { w: T }));
add('responsive', R + 'A nav "menu" hidden on phones and shown as a flex row from tablets up.', c('menu', 'display', 'none', { w: M }), c('menu', 'display', 'flex', { w: T }));
add('responsive', R + 'A button "toggle" visible on phones only, hidden from tablets up.', c('toggle', 'display', { not: 'none' }, { w: M }), c('toggle', 'display', 'none', { w: T }));
add('responsive', R + 'A box "box" with 16px padding on phones and 48px on desktop.', pad('box', 16, { w: M }), pad('box', 48, { w: D }));
add('responsive', R + 'A heading "title" at 28px on phones and 48px on desktop.', px('title', 'font-size', 28, { w: M }), px('title', 'font-size', 48, { w: D }));
add('responsive', R + 'Text "text" centred on phones and left-aligned from tablets up.', c('text', 'text-align', 'center', { w: M }), c('text', 'text-align', 'left|start', { w: T }));
add('responsive', R + 'A box "box" as wide as its parent on phones and exactly half as wide from tablets up. Its parent is "wrap" and has no padding.', c('box', 'width', { ratioOf: 'wrap', min: 0.99, max: 1.01 }, { w: M }), c('box', 'width', { ratioOf: 'wrap', min: 0.49, max: 0.51 }, { w: T }));
add('responsive', R + 'A responsive grid "grid" with one column on phones and three on desktop, where each child has 24px padding (name the first child "item").', cols('grid', 1, M), cols('grid', 3, D), pad('item', 24));

// ── States ──
add('states', 'A card "card" with no shadow that gains a shadow on hover.', c('card', 'box-shadow', { changes: true }, { hover: true }));
add('states', 'A blue button "btn" that turns a darker blue on hover.', hue('btn', 'background-color', 'blue'), hue('btn', 'background-color', 'blue', { hover: true }), c('btn', 'background-color', { changes: true }, { hover: true }));
add('states', 'A text input "field" whose border turns blue on focus.', hue('field', 'border-top-color', 'blue', { focus: true }), c('field', 'border-top-color', { changes: true }, { focus: true }));
add('states', 'An image placeholder div "pic", 200px square, that grows to 105% on hover, with a transition.', px('pic', 'width', 200), c('pic', 'transform+scale', { changes: true }, { hover: true }), c('pic', 'transition-duration', { not: '0s' }));
add('states', 'A link "link" that is underlined on hover only.', c('link', 'text-decoration-line', 'none'), c('link', 'text-decoration-line', 'underline', { hover: true }));
add('states', 'A card "card" (a hover group) with a label "label" inside that is fully transparent until the card is hovered.', c('label', 'opacity', '0'), c('label', 'opacity', '1', { hover: 'card' }));
add('states', 'A disabled button "btn" shown at 50% opacity with a not-allowed cursor.', c('btn', 'opacity', '0.5'), c('btn', 'cursor', 'not-allowed'), c('btn', '@disabled', 'true'));
add('states', 'A box "box" at 60% opacity that becomes fully opaque on hover, animated over 300ms.', c('box', 'opacity', '0.6'), c('box', 'opacity', '1', { hover: true }), c('box', 'transition-duration', '0.3s'));

// ── Dark mode ──
const K = 'Dark mode is on when the html element has the class "dark" and the system prefers dark. ';
add('dark', K + 'A box "box" with a white background that turns near-black (gray-900) in dark mode.', c('box', 'background-color', { tone: 'light' }), c('box', 'background-color', { tone: 'dark' }, { dark: true }));
add('dark', K + 'Text "text" that is dark gray in light mode and white in dark mode.', c('text', 'color', { tone: 'dark' }), c('text', 'color', 'rgb(255, 255, 255)', { dark: true }));
add('dark', K + 'A card "card" with 24px padding, a white background and dark text, and in dark mode a dark gray background and light text.', pad('card', 24), c('card', 'background-color', { tone: 'light' }), c('card', 'color', { tone: 'dark' }), c('card', 'background-color', { tone: 'dark' }, { dark: true }), c('card', 'color', { tone: 'light' }, { dark: true }));
add('dark', K + 'A 1px bordered box "box": light gray border normally, dark gray border in dark mode.', px('box', 'border-top-width', 1), c('box', 'border-top-color', { tone: 'light' }), c('box', 'border-top-color', { tone: 'dark' }, { dark: true }));
add('dark', K + 'A sun icon placeholder "sun" shown in light mode only and a moon "moon" shown in dark mode only.', c('sun', 'display', { not: 'none' }), c('moon', 'display', 'none'), c('sun', 'display', 'none', { dark: true }), c('moon', 'display', { not: 'none' }, { dark: true }));
add('dark', K + 'A button "btn" with a blue background that turns green in dark mode.', hue('btn', 'background-color', 'blue'), hue('btn', 'background-color', 'green', { dark: true }));

// ── Whole pieces of UI, accessibility included ──
add('ui', 'A pricing card "card": white background, 32px padding, 16px radius, a shadow, a 48px bold price "price" and a full-width button "btn".', pad('card', 32), px('card', 'border-top-left-radius', 16), c('card', 'box-shadow', { not: 'none' }), px('price', 'font-size', 48), c('price', 'font-weight', { min: 700 }), c('btn', 'width', { ratioOf: 'card', min: 0.6 }));
add('ui', 'A login form "form", 400px wide, with email and password inputs that each have a visible label, 12px input padding (name the first input "field") and a submit button "btn".', px('form', 'width', 400), px('field', 'padding-left', 12), px('field', 'padding-top', 12), c('field', '@labelled', 'true'), c('btn', '@type', 'submit'));
add('ui', 'An icon-only close button "btn", 44px by 44px, with an accessible name.', px('btn', 'width', 44), px('btn', 'height', 44), c('btn', '@named', 'true'));
add('ui', 'A link "skip" reading "Skip to content" that is visually hidden (still available to screen readers) until it gets keyboard focus.', c('skip', '@visuallyHidden', 'true'), c('skip', '@visuallyHidden', 'false', { focus: true }));
add('ui', 'A green success message "alert" with role "status" or "alert", 16px padding, a light green background and dark green text.', pad('alert', 16), hue('alert', 'background-color', 'green'), hue('alert', 'color', 'green'), c('alert', '@role', 'status|alert'));
add('ui', 'A navbar "bar": white background, flex, 16px vertical and 32px horizontal padding, brand on the left, links on the right.', c('bar', 'display', 'flex'), c('bar', 'justify-content', 'space-between'), px('bar', 'padding-top', 16), px('bar', 'padding-left', 32));
add('ui', 'A pill-shaped badge "badge" with small uppercase text at 12px, 4px vertical and 12px horizontal padding, light blue background and dark blue text.', px('badge', 'font-size', 12), c('badge', 'text-transform', 'uppercase'), px('badge', 'padding-top', 4), px('badge', 'padding-left', 12), c('badge', 'border-top-left-radius', { min: 10 }), hue('badge', 'background-color', 'blue'), hue('badge', 'color', 'blue'));
add('ui', 'A stat tile "tile" with 20px padding holding a 13px gray label "label" and a 32px bold number "num", 6px apart.', pad('tile', 20), px('label', 'font-size', 13), px('num', 'font-size', 32), c('num', 'font-weight', { min: 700 }), c('num', '@gapFrom:label', { min: 5, max: 7 }));
add('ui', 'A full-height hero "hero" (at least the full viewport height), content centred both ways, white text on a dark background.', c('hero', 'min-height', '800px|100%'), c('hero', 'align-items', 'center|safe center'), c('hero', 'color', 'rgb(255, 255, 255)'), c('hero', 'background-color+image', { tone: 'dark' }));
add('ui', 'A data table "table" that is as wide as its parent, with header cells (name the first "th") at 12px uppercase and left-aligned, and body cells (name the first "td") with 12px padding.', px('th', 'font-size', 12), c('th', 'text-transform', 'uppercase'), c('th', 'text-align', 'left|start'), pad('td', 12), c('table', 'width', { min: 1200 }));
add('ui', 'An avatar row "row" of three 40px circles (name the second one "second") that overlap by 12px.', px('second', 'width', 40), c('second', 'border-top-left-radius', { min: 20 }), c('second', '@overlapPrev', { min: 11.5, max: 12.5 }));
add('ui', 'A spinner "spin", 32px square and round, that rotates forever, and has role "status" with an accessible name.', px('spin', 'width', 32), px('spin', 'height', 32), c('spin', 'animation-iteration-count', 'infinite'), c('spin', 'animation-name', { not: 'none' }), c('spin', '@role', 'status'), c('spin', '@named', 'true'));
add('ui', 'A two-column settings row "row": a 200px label column "label" and a flexible content column "main", 32px apart, using grid.', c('row', 'display', 'grid'), px('label', 'width', 200), px('row', 'column-gap', 32), cols('row', 2, D), c('main', 'width', { min: 900 }));
add('ui', 'Text "text" with a line height of 1.6 (at 16px) and at most 65 characters wide (use the ch unit if you can, or about 600px).', px('text', 'font-size', 16), c('text', 'line-height', { min: 25, max: 26.5 }), c('text', 'max-width', { min: 480, max: 680 }));

module.exports = tasks;
if (require.main === module) {
  // The sheet a model gets: ids and prompts, never the checks.
  console.log(tasks.map(t => `${t.id}: ${t.prompt}`).join('\n'));
}
