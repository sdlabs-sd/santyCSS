#!/usr/bin/env node
/**
 * Score benchmark answers — node bench/score.js [answers-dir] [--json=out.json] [--failures]
 *
 * Reads <model>.<setup>.json files (task id → HTML). For each: checks every
 * class against the framework, builds the CSS with the framework's own build
 * step, renders each answer in Chromium and compares computed styles with the
 * checks in tasks.js. No model is called and nothing is judged by a model.
 *
 * Needs playwright and, for *.tailwind.json, tailwindcss@4 (npm install --no-save).
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const tasks = require('./tasks');
const { generate } = require('../lib/generate');
const santy = require('../lib/tools');

const args = process.argv.slice(2);
const dir = path.resolve(args.find(a => !a.startsWith('--')) || path.join(__dirname, 'answers'));
const jsonOut = (args.find(a => a.startsWith('--json=')) || '').slice(7);

const classesOf = html => [...html.matchAll(/\sclass=(?:"([^"]*)"|'([^']*)')/g)].flatMap(m => (m[1] || m[2] || '').split(/\s+/)).filter(Boolean);
const clean = html => html.replace(/\sstyle=("[^"]*"|'[^']*')/g, '').replace(/<(style|script)[\s\S]*?<\/\1>/g, '');

async function buildSanty(answers) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'santy-bench-'));
  const file = path.join(tmp, 'all.html');
  fs.writeFileSync(file, Object.values(answers).join('\n'));
  const { css } = generate({ base: 'next', content: [file], minify: true });
  fs.rmSync(tmp, { recursive: true, force: true });
  return { css, valid: c => santy.validate(c).status === 'valid' };
}
async function buildTailwind(answers) {
  const entry = require.resolve('tailwindcss/package.json');
  const root = path.dirname(entry);
  const { compile } = require('tailwindcss');
  const load = async id => ({ path: id, base: root, content: fs.readFileSync(path.join(root, id === 'tailwindcss' ? 'index.css' : id), 'utf8') });
  // The "dark" class turns dark mode on, as the tasks say.
  const input = '@import "tailwindcss";\n@custom-variant dark (&:where(.dark, .dark *));';
  const make = () => compile(input, { base: root, loadStylesheet: load });
  const names = [...new Set(Object.values(answers).flatMap(classesOf))];
  const probe = await make();
  let size = probe.build([]).length;
  const ok = new Set(['group', 'peer']);
  for (const n of names) {
    const next = probe.build([n]).length;
    if (next !== size || /^(group|peer)\//.test(n)) ok.add(n);
    size = next;
  }
  let css = (await make()).build(names);
  try { css = String(require('lightningcss').transform({ filename: 'a.css', code: Buffer.from(css), minify: true }).code); } catch (_) { /* size is then unminified */ }
  return { css, valid: c => ok.has(c) };
}

/** Runs in the page: the value a check looks at. */
function readValue({ t, prop }) {
  const el = document.querySelector(`[data-t="${t}"]`);
  if (!el) return null;
  const s = getComputedStyle(el);
  const text = e => (e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') || '').split(/\s+/).map(i => i && document.getElementById(i) ? document.getElementById(i).textContent : '').join('') || e.textContent || e.title || '').trim();
  if (prop === '@disabled') return String(!!el.disabled);
  if (prop === '@type') return el.type || '';
  if (prop === '@role') return el.getAttribute('role') || (el.tagName === 'OUTPUT' ? 'status' : '');
  if (prop === '@named') return String(/[a-z]{2}/i.test(text(el) || [...el.querySelectorAll('[aria-label],[alt],title')].map(e => e.getAttribute('aria-label') || e.alt || e.textContent).join('')));
  if (prop === '@labelled') return String(!!(el.labels && [...el.labels].some(l => l.textContent.trim() && l.getBoundingClientRect().width > 2)));
  if (prop === '@visuallyHidden') {
    const r = el.getBoundingClientRect();
    if (s.display === 'none' || s.visibility === 'hidden') return 'removed';
    return String(r.width <= 2 || r.height <= 2 || r.bottom <= 0 || r.right <= 0 || s.opacity === '0' || /inset\(50%\)|rect\(0/.test(s.clipPath + s.clip));
  }
  if (prop === '@overlapPrev') return `${el.previousElementSibling ? el.previousElementSibling.getBoundingClientRect().right - el.getBoundingClientRect().left : 0}px`;
  if (prop.startsWith('@gapFrom:')) {
    const a = document.querySelector(`[data-t="${prop.slice(9)}"]`);
    if (!a) return null;
    const [p, q] = [a, el].map(e => e.getBoundingClientRect());
    return `${Math.max(q.top - p.bottom, p.top - q.bottom)}px`;
  }
  if (prop === 'transform+scale') return `${s.transform} ${s.scale}`;
  if (prop === 'background-color+image') return s.backgroundImage !== 'none' ? (s.backgroundImage.match(/(rgba?|oklch|oklab|lab|lch|color)\([^)]*\)/) || [s.backgroundColor])[0] : s.backgroundColor;
  if (prop === 'width') return `${el.getBoundingClientRect().width}px`;
  return s.getPropertyValue(prop);
}
/** Runs in the page: any CSS colour as [r, g, b, a]. */
function toRgb(v) {
  const x = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  x.fillStyle = v; x.fillRect(0, 0, 1, 1);
  return [...x.getImageData(0, 0, 1, 1).data];
}
function hueOf([r, g, b, a]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (a < 100 || max - min < 10) return 'none';
  const d = max - min;
  const h = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  return h < 20 || h >= 340 ? 'red' : h >= 80 && h < 175 ? 'green' : h >= 195 && h < 262 ? 'blue' : 'other';
}

async function scoreRun(browser, file) {
  const [model, setup] = path.basename(file, '.json').split('.');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const answers = Object.fromEntries(tasks.map(t => [t.id, clean(String(raw[t.id] || ''))]));
  const { css, valid } = await (setup === 'tailwind' ? buildTailwind : buildSanty)(answers);
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const results = [];
  for (const task of tasks) {
    const used = classesOf(answers[task.id]);
    const invalid = [...new Set(used.filter(c => !valid(c)))];
    const failures = [];
    const state = async (when, target) => {
      await page.setViewportSize({ width: when.w || 1280, height: 800 });
      await page.emulateMedia({ colorScheme: when.dark ? 'dark' : 'light' });
      // Away from the content, or the last task's hover would carry over.
      await page.mouse.move(1279, 799);
      await page.setContent(`<!doctype html><html lang="en"${when.dark ? ' class="dark"' : ''}><head><style>${css}</style></head><body style="margin:0">${answers[task.id]}</body></html>`);
      if (when.hover || when.focus) {
        const loc = page.locator(`[data-t="${typeof when.hover === 'string' ? when.hover : target}"]`).first();
        if (!(await loc.count())) return;
        if (when.hover) await loc.hover({ timeout: 1000, force: true }).catch(() => {});
        else { await page.keyboard.press('Tab'); await loc.focus({ timeout: 1000 }).catch(() => {}); }
        await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity).map(a => { a.finish(); return a.finished.catch(() => {}); })));
      }
    };
    const plain = {};
    let last = null;
    for (const k of task.checks) {
      const key = JSON.stringify([k.when, k.when.hover || k.when.focus ? k.t : 0]);
      if (k.want.changes) { await state({ w: k.when.w }, k.t); plain[k.t + k.prop] = await page.evaluate(readValue, k); last = null; }
      if (key !== last) { await state(k.when, k.t); last = key; }
      const got = await page.evaluate(readValue, k);
      const w = k.want;
      let ok = false;
      if (got !== null) {
        if (typeof w === 'string') ok = prop0(got) === w || (w.includes('|') && w.split('|').includes(got)) || (/px$/.test(w) && Math.abs(parseFloat(got) - parseFloat(w)) < 0.6);
        else if (w.matches) ok = new RegExp(w.matches).test(got);
        else if (w.not !== undefined) ok = got !== w.not;
        else if (w.changes) ok = got !== plain[k.t + k.prop];
        else if (w.cols) ok = (await page.evaluate(t => getComputedStyle(document.querySelector(`[data-t="${t}"]`)).display, k.t)) === 'grid' && (got === 'none' ? 1 : got.split(' ').length) === w.cols;
        else if (w.ratioOf) {
          const r = await page.evaluate(t => { const e = document.querySelector(`[data-t="${t}"]`); return e ? e.getBoundingClientRect().width : 0; }, w.ratioOf);
          ok = r > 0 && parseFloat(got) / r >= w.min && parseFloat(got) / r <= (w.max || 1.01);
        } else if (w.hue) ok = hueOf(await page.evaluate(toRgb, got)) === w.hue;
        else if (w.tone) {
          const [r, g, b, a] = await page.evaluate(toRgb, got);
          const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          ok = a > 100 && (w.tone === 'light' ? l > 0.7 : l < 0.4);
        } else { const n = /%$/.test(got) ? 999 : parseFloat(got); ok = n >= (w.min === undefined ? -Infinity : w.min) && n <= (w.max === undefined ? Infinity : w.max); }
      }
      if (!ok) failures.push(`${k.t} ${k.prop} ${JSON.stringify(k.when)}: wanted ${JSON.stringify(w)}, got ${got}`);
    }
    results.push({ id: task.id, group: task.group, checks: task.checks.length, failures, used: used.length, invalid });
  }
  await page.close();
  const sum = f => results.reduce((a, r) => a + f(r), 0);
  const uses = sum(r => r.used);
  const badUses = tasks.reduce((a, t) => a + classesOf(answers[t.id]).filter(c => !valid(c)).length, 0);
  return {
    model, setup,
    classUses: uses, validClassRate: 1 - badUses / uses,
    tasksPassed: results.filter(r => !r.failures.length).length, tasks: tasks.length,
    checksPassed: sum(r => r.checks - r.failures.length), checks: sum(r => r.checks),
    byGroup: Object.fromEntries([...new Set(tasks.map(t => t.group))].map(g => [g, results.filter(r => r.group === g && !r.failures.length).length])),
    answerChars: Object.values(answers).reduce((a, h) => a + h.length, 0),
    cssGzip: zlib.gzipSync(css, { level: 9 }).length,
    invalidClasses: [...new Set(results.flatMap(r => r.invalid))].sort(),
    failures: results.filter(r => r.failures.length).map(r => ({ id: r.id, failures: r.failures })),
  };
}
const prop0 = v => v.trim();

(async () => {
  const files = fs.readdirSync(dir).filter(f => /^[\w-]+\.[\w-]+\.json$/.test(f)).sort();
  const browser = await require('playwright').chromium.launch();
  const runs = [];
  const queue = files.slice();
  await Promise.all([0, 1, 2].map(async () => { for (let f; (f = queue.shift());) runs.push(await scoreRun(browser, path.join(dir, f))); }));
  await browser.close();
  runs.sort((a, b) => (a.setup + a.model < b.setup + b.model ? -1 : 1));
  const pct = n => `${(100 * n).toFixed(1)}%`;
  for (const r of runs) {
    console.log(`${r.setup.padEnd(13)} ${r.model.padEnd(7)} valid classes ${pct(r.validClassRate).padStart(6)} of ${r.classUses}  tasks ${r.tasksPassed}/${r.tasks}  checks ${r.checksPassed}/${r.checks}  CSS ${(r.cssGzip / 1024).toFixed(1)} KB gz`);
    if (args.includes('--failures')) { console.log('   invalid:', r.invalidClasses.join(' ') || '-'); r.failures.forEach(f => console.log(`   ${f.id}: ${f.failures.join(' ; ')}`)); }
  }
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ santycss: santy.version, runs }, null, 1) + '\n');
})();
