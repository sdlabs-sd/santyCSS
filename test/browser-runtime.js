#!/usr/bin/env node
/**
 * Behaviour tests for the runtime layer (santy.js, santy-elements.js) in a
 * real browser. Each test loads a small page, drives it the way a user would,
 * and checks what happened: focus, inert, scroll lock, open state.
 *
 *   node test/browser-runtime.js
 *
 * Needs Playwright with Chromium. Without it the browser part is skipped and
 * only the plain Node checks run.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SANTY_JS = path.join(ROOT, 'santy.js');
const ELEMENTS_JS = path.join(ROOT, 'packages', 'elements', 'santy-elements.js');
const CSS = [path.join(ROOT, 'dist', 'santy.css'), path.join(ROOT, 'santy.css')].find(f => fs.existsSync(f));

let passed = 0, failed = 0;
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function eq(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg || 'values differ'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

/* ─── plain Node checks (no browser) ─────────────────────────────────────── */

const nodeTests = [];
function nodeTest(name, fn) { nodeTests.push({ name, fn }); }

nodeTest('Vue: the default import is itself installable (app.use(SantyCSS))', () => {
  const v = require(path.join(ROOT, 'packages', 'vue', 'index.js'));
  assert(typeof v.install === 'function', 'module.exports.install missing');
  assert(typeof v.default.install === 'function', 'module.exports.default.install missing');
  const registered = [];
  v.install({ component: (n) => registered.push(n), config: { globalProperties: {} } });
  assert(registered.includes('SantyModal'), 'install did not register SantyModal');
});

nodeTest('overlay APIs expose destroy(); carousel exposes destroy()', () => {
  delete require.cache[SANTY_JS];
  const S = require(SANTY_JS);
  for (const k of ['modal', 'drawer', 'sheet', 'offcanvas', 'bottomSheet']) {
    assert(typeof S[k].destroy === 'function', `Santy.${k}.destroy missing`);
  }
  assert(typeof S.carousel.destroy === 'function', 'Santy.carousel.destroy missing');
});

nodeTest('type declarations ship for every runtime export', () => {
  for (const f of ['dist/santy.d.ts', 'dist/santy-elements.d.ts', 'dist/santy-scroll.d.ts',
                   'packages/react/index.d.ts', 'packages/vue/index.d.ts',
                   'packages/elements/santy-elements.d.ts']) {
    assert(fs.existsSync(path.join(ROOT, f)), `${f} missing`);
  }
  const dts = fs.readFileSync(path.join(ROOT, 'index.d.ts'), 'utf8');
  assert(/interface Window[\s\S]*Santy\?:/.test(dts), 'window.Santy not declared');
  assert(/'danger'/.test(dts), "ToastOptions.variant lacks 'danger'");
  assert(/destroy\(target: ElementRef\): void/.test(dts), 'OverlayAPI.destroy not declared');
});

/* ─── browser tests ──────────────────────────────────────────────────────── */

let browser;
async function load(body, { html = '', elements = false, viewport, colorScheme, before } = {}) {
  const page = await browser.newPage({ viewport: viewport || { width: 1024, height: 700 }, colorScheme });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.errors = errors;
  await page.setContent(`<!doctype html><html${html}><head></head><body>${body}</body></html>`);
  if (CSS) await page.addStyleTag({ path: CSS });
  if (before) await page.evaluate(before);
  await page.addScriptTag({ path: SANTY_JS });
  if (elements) await page.addScriptTag({ path: ELEMENTS_JS });
  await page.waitForTimeout(50);
  return page;
}
const active = (p) => p.evaluate(() => document.activeElement.id || document.activeElement.tagName);
const isOpen = (p, sel) => p.evaluate(s => document.querySelector(s).classList.contains('open'), sel);

const MODAL = `<button id="trig" data-santy-toggle="modal" data-santy-target="#m">Open</button>
  <input id="other"><button id="after">after</button>
  <div class="modal-overlay" id="m"><div class="modal-box" id="box"><h2 class="modal-title">Title</h2>
    <input id="field" value="some text to select"><button id="close" data-santy-dismiss>Close</button></div></div>`;

test('focus returns to the trigger when a modal closes (Esc and dismiss button)', async () => {
  const p = await load(MODAL);
  await p.click('#trig'); await p.waitForTimeout(300);
  assert(['field', 'close'].includes(await active(p)), 'focus did not move into the modal');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  eq(await active(p), 'trig', 'after Esc');
  await p.click('#trig'); await p.waitForTimeout(300);
  await p.click('#close'); await p.waitForTimeout(300);
  eq(await active(p), 'trig', 'after dismiss button');
  await p.close();
});

test('nested overlays: the inner modal is usable and closing it restores the outer state', async () => {
  const p = await load(`<main id="main"><a href="#">bg</a>
    <button id="t1" data-santy-toggle="drawer" data-santy-target="#d">Drawer</button></main>
    <div class="drawer-overlay" id="d"><div class="drawer"><button id="t2" data-santy-toggle="modal" data-santy-target="#m">Modal</button></div></div>
    <div class="modal-overlay" id="m"><div class="modal-box"><input id="inp"><button data-santy-dismiss id="close">x</button></div></div>`);
  await p.click('#t1'); await p.waitForTimeout(300);
  await p.click('#t2'); await p.waitForTimeout(300);
  const s = await p.evaluate(() => ({
    modalInert: document.getElementById('m').inert,
    drawerInert: document.getElementById('d').inert,
    mainInert: document.getElementById('main').inert,
  }));
  eq(s.modalInert, false, 'inner modal inert');
  eq(s.drawerInert, true, 'outer drawer should be inert under the modal');
  eq(s.mainInert, true, 'page should be inert');
  await p.click('#inp', { timeout: 1000 });
  await p.keyboard.type('ok');
  eq(await p.evaluate(() => document.getElementById('inp').value), 'ok', 'typing into the inner modal');
  await p.click('#close'); await p.waitForTimeout(300);
  const after = await p.evaluate(() => ({
    drawerOpen: document.getElementById('d').classList.contains('open'),
    drawerInert: document.getElementById('d').inert,
    mainInert: document.getElementById('main').inert,
    active: document.activeElement.id,
  }));
  eq(after.drawerOpen, true, 'drawer still open');
  eq(after.drawerInert, false, 'drawer usable again');
  eq(after.mainInert, true, 'page still inert behind the drawer');
  eq(after.active, 't2', 'focus back on the drawer button');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  eq(await p.evaluate(() => document.getElementById('main').inert), false, 'page released after the last overlay closes');
  eq(await active(p), 't1', 'focus back on the drawer trigger');
  await p.close();
});

test('removing an open modal releases scroll lock, inert and the Tab trap', async () => {
  const p = await load(MODAL);
  await p.click('#trig'); await p.waitForTimeout(300);
  eq(await p.evaluate(() => document.body.style.overflow), 'hidden', 'scroll locked while open');
  await p.evaluate(() => document.getElementById('m').remove());
  await p.waitForTimeout(50);
  const s = await p.evaluate(() => ({ overflow: document.body.style.overflow, inert: document.getElementById('trig').inert }));
  eq(s.overflow, '', 'scroll lock released');
  eq(s.inert, false, 'background released');
  await p.focus('#other');
  await p.keyboard.press('Tab');
  eq(await active(p), 'after', 'Tab moves normally');
  await p.close();
});

test('Santy.modal.destroy() closes without cancelable events and releases page state', async () => {
  const p = await load(MODAL);
  await p.click('#trig'); await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const m = document.getElementById('m');
    let hide = 0;
    m.addEventListener('santy:hide', (e) => { hide++; e.preventDefault(); });
    Santy.modal.destroy(m);
    return { hide, open: m.classList.contains('open'), overflow: document.body.style.overflow, inert: document.getElementById('trig').inert, isOpen: Santy.modal.isOpen(m) };
  });
  eq(r.hide, 0, 'santy:hide fired');
  eq(r.open, false, 'still open');
  eq(r.overflow, '', 'scroll lock');
  eq(r.inert, false, 'inert');
  eq(r.isOpen, false, 'isOpen');
  // It can be opened again afterwards.
  await p.click('#trig'); await p.waitForTimeout(300);
  eq(await isOpen(p, '#m'), true, 'reopens after destroy');
  await p.close();
});

test('<santy-modal>: a child accordion or dropdown closing does not close the modal', async () => {
  const p = await load(`<santy-modal id="m"><div class="modal-box">
      <div class="accordion"><div class="accordion-item"><button class="accordion-header" id="ah">Section</button><div class="accordion-body open">Body</div></div></div>
      <santy-dropdown id="dd"><button class="dropdown-toggle" id="ddt">Menu</button><div class="dropdown-menu"><a class="dropdown-item" href="#">x</a></div></santy-dropdown>
    </div></santy-modal>`, { elements: true });
  await p.evaluate(() => {
    window.__closed = 0;
    const m = document.getElementById('m');
    // The dropdown's own "closed" bubbles through; count only the modal's.
    m.addEventListener('closed', (e) => { if (e.target === m) window.__closed++; });
  });
  await p.evaluate(() => { document.getElementById('m').open = true; }); await p.waitForTimeout(300);
  await p.click('#ah'); await p.waitForTimeout(400);
  eq(await isOpen(p, '#m'), true, 'modal open after accordion collapse');
  await p.click('#ddt'); await p.waitForTimeout(50); await p.click('#ddt'); await p.waitForTimeout(300);
  const s = await p.evaluate(() => ({ open: document.getElementById('m').classList.contains('open'), attr: document.getElementById('m').hasAttribute('open'), closed: window.__closed }));
  eq(s.open, true, 'modal open after dropdown close');
  eq(s.attr, true, 'open attribute kept');
  eq(s.closed, 0, '"closed" relayed from a child');
  await p.close();
});

test('<santy-modal> removed while open releases the page', async () => {
  const p = await load(`<button id="b">b</button><santy-modal id="m" open><div class="modal-box"><button>x</button></div></santy-modal>`, { elements: true });
  await p.waitForTimeout(300);
  eq(await p.evaluate(() => document.body.style.overflow), 'hidden', 'locked while open');
  await p.evaluate(() => document.getElementById('m').remove()); await p.waitForTimeout(50);
  eq(await p.evaluate(() => document.body.style.overflow), '', 'released');
  eq(await p.evaluate(() => document.getElementById('b').inert), false, 'inert released');
  await p.close();
});

test('santy-elements: define(prefix) registers extra tags; <santy-tabs>.value accepts quotes', async () => {
  const p = await load(`<santy-tabs id="tabs"><div class="tabs"><button class="tabs-item active" data-value="a">A</button><button class="tabs-item" data-value='b"c'>B</button></div></santy-tabs>`,
  );
  // Load the elements as a CommonJS module to reach define().
  await p.evaluate(() => { window.module = { exports: {} }; });
  await p.addScriptTag({ path: ELEMENTS_JS });
  const r = await p.evaluate(() => {
    const SE = window.module.exports;
    delete window.module;
    const out = {};
    try { out.defined = SE.define('x-'); } catch (e) { out.err = e.message; }
    out.xModal = !!customElements.get('x-modal');
    try { document.getElementById('tabs').value = 'b"c'; out.tabs = 'ok'; } catch (e) { out.tabs = e.message; }
    out.active = document.querySelector('.tabs-item.active').textContent;
    return out;
  });
  assert(!r.err, 'define threw: ' + r.err);
  eq(r.xModal, true, '<x-modal> registered');
  eq(r.tabs, 'ok', 'value setter');
  eq(r.active, 'B', 'tab activated');
  await p.close();
});

test('overlays inside #root still make the rest of the page inert', async () => {
  const p = await load(`<div id="root"><nav><a id="nav" href="#">Nav</a></nav>
    <div><button id="trig" data-santy-toggle="modal" data-santy-target="#m">Open</button>
    <div class="modal-overlay" id="m"><div class="modal-box"><button data-santy-dismiss>Close</button></div></div></div></div>
    <footer id="foot">f</footer>`);
  await p.click('#trig'); await p.waitForTimeout(300);
  const s = await p.evaluate(() => ({
    nav: !!document.getElementById('nav').closest('[inert]'),
    trig: !!document.getElementById('trig').closest('[inert]'),
    foot: document.getElementById('foot').inert,
    modal: !!document.getElementById('m').closest('[inert]'),
  }));
  eq(s.nav, true, 'nav inert'); eq(s.trig, true, 'sibling inert'); eq(s.foot, true, 'footer inert'); eq(s.modal, false, 'modal not inert');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  eq(await p.evaluate(() => document.querySelectorAll('[inert]').length), 0, 'all inert removed');
  await p.close();
});

test('combobox: Esc closes the list, not the modal around it', async () => {
  const p = await load(`<button id="trig" data-santy-toggle="modal" data-santy-target="#m">Open</button>
    <div class="modal-overlay" id="m"><div class="modal-box">
     <div class="combobox" id="cb"><div class="combobox-control"><input class="combobox-input" id="ci"></div>
       <ul class="combobox-list"><li class="combobox-option">Apple</li></ul></div></div></div>`);
  await p.click('#trig'); await p.waitForTimeout(300);
  await p.click('#ci'); await p.keyboard.press('ArrowDown');
  eq(await isOpen(p, '#cb'), true, 'combobox opened');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  eq(await isOpen(p, '#cb'), false, 'combobox closed by Esc');
  eq(await isOpen(p, '#m'), true, 'modal still open');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  eq(await isOpen(p, '#m'), false, 'second Esc closes the modal');
  await p.close();
});

test('combobox filter matches label text, keeps labels and escapes nothing', async () => {
  const p = await load(`<div class="combobox" id="cb"><div class="combobox-control"><input class="combobox-input"></div>
    <ul class="combobox-list"><li class="combobox-option" data-value="us"><span class="combobox-option-label">United States</span></li>
    <li class="combobox-option" id="rd">R&amp;D &lt;lab&gt;</li></ul></div>`);
  const r = await p.evaluate(() => {
    const cb = document.getElementById('cb');
    const out = {};
    out.united = Santy.combobox.filter(cb, 'United');
    out.byValue = Santy.combobox.filter(cb, 'us'); // data-value only
    Santy.combobox.filter(cb, '');
    out.label = cb.querySelector('.combobox-option-label').textContent;
    Santy.combobox.filter(cb, '<lab');
    const rd = document.getElementById('rd');
    out.rdText = rd.textContent;
    out.mark = rd.querySelector('mark') && rd.querySelector('mark').textContent;
    Santy.combobox.filter(cb, 'D');
    out.rdText2 = rd.textContent;
    out.marks = rd.querySelectorAll('mark').length;
    Santy.combobox.filter(cb, '');
    out.marksAfterClear = rd.querySelectorAll('mark').length;
    return out;
  });
  eq(r.united, 1, '"United" matches the label');
  eq(r.byValue, 0, '"us" (the data-value) does not match');
  eq(r.label, 'United States', 'label not overwritten by data-value');
  eq(r.rdText, 'R&D <lab>', 'special characters stay literal');
  eq(r.mark, '<lab', 'match highlighted');
  eq(r.rdText2, 'R&D <lab>', 'text intact after re-filter');
  eq(r.marks, 1, 'one highlight');
  eq(r.marksAfterClear, 0, 'highlight removed when the query is cleared');
  await p.close();
});

test('dragging a selection out of a modal does not close it; a real backdrop click does', async () => {
  const p = await load(MODAL);
  await p.click('#trig'); await p.waitForTimeout(300);
  const bx = await p.locator('#field').boundingBox();
  await p.evaluate(() => { window.seen = []; for (const t of ['pointerdown', 'mousedown', 'pointerup', 'pointercancel', 'dragstart', 'dragend', 'mouseup', 'click']) document.addEventListener(t, e => seen.push(t + ':' + (e.target.id || e.target.nodeName)), true); });
  await p.mouse.move(bx.x + 5, bx.y + 5); await p.mouse.down();
  await p.mouse.move(5, 5, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300);
  eq(await isOpen(p, '#m'), true, 'open after drag-out');
  await p.mouse.click(5, 5); await p.waitForTimeout(300);
  eq(await isOpen(p, '#m'), false, 'backdrop click closes (' + (await p.evaluate(() => seen.join(' '))) + ')');
  await p.close();
});

test('tooltip appends to aria-describedby and restores it', async () => {
  const p = await load(`<input id="pw" aria-describedby="hint" data-santy-tooltip="Must be 8 chars"><p id="hint">Hint</p>`);
  await p.focus('#pw'); await p.waitForTimeout(50);
  const during = await p.evaluate(() => document.getElementById('pw').getAttribute('aria-describedby'));
  assert(/^hint santy-tip-\d+$/.test(during), 'during: ' + during);
  await p.evaluate(() => document.getElementById('pw').blur()); await p.waitForTimeout(300);
  eq(await p.evaluate(() => document.getElementById('pw').getAttribute('aria-describedby')), 'hint', 'after');
  await p.close();
});

test('tooltip is removed when its anchor is removed', async () => {
  const p = await load(`<button id="x" data-santy-tooltip="Delete row">X</button>`);
  await p.hover('#x'); await p.waitForTimeout(50);
  await p.evaluate(() => document.getElementById('x').remove());
  await p.mouse.move(400, 400); await p.waitForTimeout(400);
  eq(await p.evaluate(() => document.querySelectorAll('.santy-tip').length), 0, 'orphan tooltips');
  await p.close();
});

test('theme.init keeps a server-rendered data-theme or .dark, else follows the OS', async () => {
  let p = await load('<p>x</p>', { html: ' data-theme="ocean"', colorScheme: 'dark' });
  eq(await p.evaluate(() => document.documentElement.getAttribute('data-theme')), 'ocean', 'data-theme kept');
  await p.close();
  p = await load('<p>x</p>', { html: ' class="dark"', colorScheme: 'light' });
  const d = await p.evaluate(() => ({ dark: document.documentElement.classList.contains('dark'), get: Santy.theme.get() }));
  eq(d.dark, true, '.dark kept'); eq(d.get, 'dark', 'theme.get()');
  await p.close();
  p = await load('<p>x</p>', { colorScheme: 'dark' });
  eq(await p.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'no markup theme: follows OS');
  await p.close();
});

test('a menu item that opens a modal closes its dropdown; other toggles close open menus', async () => {
  const p = await load(`<div class="dropdown" id="dd"><button class="dropdown-toggle" id="ddt">Menu</button>
    <div class="dropdown-menu"><button class="dropdown-item" id="del" data-santy-toggle="modal" data-santy-target="#m">Delete</button></div></div>
    <button id="acc" data-santy-toggle="collapse" data-santy-target="#panel">Toggle</button><div id="panel" class="collapse">P</div>
    <div class="modal-overlay" id="m"><div class="modal-box"><button id="close" data-santy-dismiss>Close</button></div></div>`);
  await p.click('#ddt'); await p.waitForTimeout(50);
  await p.click('#del'); await p.waitForTimeout(300);
  eq(await isOpen(p, '#dd'), false, 'dropdown closed behind the modal');
  await p.click('#close'); await p.waitForTimeout(300);
  eq(await active(p), 'ddt', 'focus returns to the menu button');
  await p.click('#ddt'); await p.waitForTimeout(50);
  await p.click('#acc'); await p.waitForTimeout(50);
  eq(await isOpen(p, '#dd'), false, 'clicking another toggle closes the menu');
  await p.close();
});

test('dropdown keeps its placement on scroll; Santy.dropdown.open accepts the toggle', async () => {
  const p = await load(`<div style="height:300px"></div><div style="text-align:right;padding-right:20px">
    <div class="dropdown" id="dd" style="display:inline-block"><button class="dropdown-toggle" id="ddt" style="width:200px">Menu</button>
    <div class="dropdown-menu dropdown-menu-right" style="width:120px"><a class="dropdown-item" href="#">A</a></div></div></div><div style="height:2000px"></div>`);
  await p.evaluate(() => Santy.dropdown.open('#ddt'));
  eq(await isOpen(p, '#dd'), true, 'opened via its toggle');
  const before = await p.evaluate(() => document.querySelector('.dropdown-menu').getAttribute('data-santy-placement'));
  eq(before, 'bottom-end', 'initial placement');
  await p.mouse.wheel(0, 10); await p.waitForTimeout(150);
  eq(await p.evaluate(() => document.querySelector('.dropdown-menu').getAttribute('data-santy-placement')), 'bottom-end', 'after scroll');
  await p.close();
});

test('carousel: stops when removed, has a pause button, off-screen slides are inert', async () => {
  const html = ms => `<div data-santy-carousel-root><div class="carousel" id="c" data-santy-interval="${ms}" style="display:flex;overflow:hidden;width:300px">
    <div class="carousel-item" style="flex:0 0 300px"><a href="#" id="l1">1</a></div><div class="carousel-item" style="flex:0 0 300px"><a href="#" id="l2">2</a></div></div>
    <button id="pp" data-santy-carousel-toggle>Pause</button></div>`;
  // Slow enough that no browser is asked after the first slide has moved on.
  const still = await load(html(60000));
  const inert = await still.evaluate(() => [...document.querySelectorAll('.carousel-item')].map(i => i.inert));
  eq(JSON.stringify(inert), '[false,true]', 'second slide inert while off-screen');
  await still.close();
  const p = await load(html(100));
  await p.click('#pp'); await p.mouse.move(600, 600); await p.waitForTimeout(50);
  const paused = await p.evaluate(() => new Promise(r => {
    let n = 0; const c = document.getElementById('c');
    c.addEventListener('santy:slide', () => n++);
    setTimeout(() => r({ n, pressed: document.getElementById('pp').getAttribute('aria-pressed') }), 350);
  }));
  eq(paused.n, 0, 'no slides while paused');
  eq(paused.pressed, 'true', 'pause button pressed');
  await p.click('#pp'); await p.mouse.move(600, 600);
  const removed = await p.evaluate(() => new Promise(r => {
    const c = document.getElementById('c'); let n = 0;
    setTimeout(() => {
      c.addEventListener('santy:slide', () => n++);
      c.remove();
      setTimeout(() => r({ n, instance: c.__santyCarousel }), 400);
    }, 250);
  }));
  eq(removed.n, 0, 'slides after removal');
  eq(removed.instance, null, 'instance destroyed');
  await p.close();
});

test('number stepper fires a real input Event', async () => {
  const p = await load(`<div class="number-input"><button class="number-input-btn" id="up" data-santy-step="up">+</button>
    <input class="number-input-field" id="n" type="number" value="1"></div>`);
  const r = await p.evaluate(() => new Promise(res => {
    const n = document.getElementById('n');
    n.addEventListener('input', (e) => res({ type: e.constructor.name, value: n.value }));
    document.getElementById('up').click();
  }));
  eq(r.type, 'Event', 'event class'); eq(r.value, '2', 'value');
  await p.close();
});

test('toast pauses while focus is inside it', async () => {
  const p = await load('<p>x</p>');
  const r = await p.evaluate(() => new Promise(res => {
    const t = Santy.toast('Saved', { duration: 150, action: { label: 'Undo' } });
    t.el.querySelector('.toast-action').focus();
    setTimeout(() => res(document.body.contains(t.el)), 500);
  }));
  eq(r, true, 'toast still present while focused');
  await p.close();
});

test('Santy.collapse.* keeps the trigger aria-expanded in sync', async () => {
  const p = await load(`<button id="t" data-santy-toggle="collapse" data-santy-target="#panel" aria-expanded="false">T</button><div id="panel" class="collapse">P</div>`);
  await p.evaluate(() => Santy.collapse.show('#panel'));
  eq(await p.evaluate(() => document.getElementById('t').getAttribute('aria-expanded')), 'true', 'after show');
  await p.evaluate(() => Santy.collapse.hide('#panel'));
  eq(await p.evaluate(() => document.getElementById('t').getAttribute('aria-expanded')), 'false', 'after hide');
  await p.close();
});

test('speed dial stays open on mouseleave while focus is inside', async () => {
  const p = await load(`<div class="speed-dial" id="sd"><button class="speed-dial-toggle" id="fab">+</button><div class="speed-dial-actions"><button id="act">a</button></div></div>`);
  await p.click('#fab');
  await p.evaluate(() => document.getElementById('fab').focus());
  await p.evaluate(() => document.getElementById('sd').dispatchEvent(new MouseEvent('mouseleave')));
  eq(await isOpen(p, '#sd'), true, 'still open');
  await p.close();
});

test('Santy.init(el) wires el itself (React/Vue ripple buttons)', async () => {
  const p = await load('<div id="host"></div>');
  const r = await p.evaluate(() => {
    const b = document.createElement('button');
    b.setAttribute('data-santy-ripple', '');
    document.getElementById('host').appendChild(b);
    Santy.init(b);
    return !!b.__santyRipple;
  });
  eq(r, true, 'ripple wired on the root element');
  await p.close();
});

/* ─── runner ─────────────────────────────────────────────────────────────── */

(async () => {
  for (const t of nodeTests) {
    try { await t.fn(); passed++; console.log('  ✓ ' + t.name); }
    catch (e) { failed++; console.log('  ✗ ' + t.name + '\n      ' + e.message); }
  }

  // SANTY_BROWSER=firefox or webkit runs the same tests in another engine.
  let chromium;
  try { chromium = require('playwright')[process.env.SANTY_BROWSER || 'chromium']; } catch (e) { chromium = null; }
  if (chromium) {
    try { browser = await chromium.launch(); }
    catch (e) { console.log('  - Chromium could not start, browser tests skipped: ' + e.message.split('\n')[0]); }
  } else {
    console.log('  - playwright not installed, browser tests skipped (npm i -D playwright && npx playwright install chromium)');
  }

  if (browser) {
    for (const t of tests) {
      try { await t.fn(); passed++; console.log('  ✓ ' + t.name); }
      catch (e) { failed++; console.log('  ✗ ' + t.name + '\n      ' + e.message); }
    }
    await browser.close();
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
