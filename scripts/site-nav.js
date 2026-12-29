#!/usr/bin/env node
/**
 * The website's menu, in one place.
 *
 *   node scripts/site-nav.js            write it into every page of site/
 *   node scripts/site-nav.js --check    exit 1 when a page has another menu
 *
 * The guides (scripts/guides.js) call nav() directly.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const SITE = path.join(__dirname, '..', 'site');
const LINKS = [['docs.html', 'Docs'], ['classes.html', 'Classes'], ['components.html', 'Components'], ['templates.html', 'Templates']];
const RESOURCES = [
  ['guides/index.html', 'Guides'], ['reference.html', 'Utility reference'], ['index.html#ai-generator', 'Style generator'],
  ['guides/ai-benchmark.html', 'AI benchmark'], ['snippets.html', 'Snippets'], ['animations.html', 'Animations'], ['icons.html', 'Icons'],
  ['webflow.html', 'Webflow'], ['changelog.html', 'Changelog'], ['guides/roadmap.html', 'Roadmap'], ['index.html#feedback', 'Feedback'],
];
const BOX = 'display:inline-flex;align-items:center;justify-content:center;gap:5px;background:#f3f4f6;border:1px solid #e5e7eb;border-radius:8px;color:#374151;';

/** `here`: the page's path from the site root. `root`: '' or '../'. `dark`: the page has toggleDark(). */
function nav(here, root = '', dark = true) {
  const current = h => (h === here ? ' aria-current="page"' : '');
  const inResources = RESOURCES.some(([h]) => h === here);
  return `<nav id="main-nav" class="display-flex align-center gap-20" aria-label="Main">
${LINKS.map(([h, t]) => `      <a href="${root}${h}" class="nav-link color-gray-600 text-no-decoration text-size-14 text-semibold"${current(h)}>${t}</a>`).join('\n')}
      <div class="nav-resources" id="navResources">
        <button class="nav-resources-btn${inResources ? ' nav-resources-btn-active' : ''}" id="navResBtn" type="button" onclick="toggleResources()" aria-expanded="false" aria-controls="navDropdown">
          Resources
          <svg width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
        </button>
        <div class="nav-dropdown" id="navDropdown">
${RESOURCES.map(([h, t]) => `          <a href="${root}${h}"${current(h)}>${t}</a>`).join('\n')}
        </div>
      </div>
      <a href="https://github.com/sdlabs-sd/santyCSS" target="_blank" rel="noopener" style="${BOX}padding:5px 12px;font-size:13px;font-weight:600;text-decoration:none;">GitHub</a>
${dark ? `      <button id="dark-toggle" type="button" onclick="toggleDark()" title="Toggle dark mode" aria-label="Toggle dark mode" style="${BOX}width:34px;height:34px;cursor:pointer;">
        <svg id="dark-icon-moon" width="16" height="16" fill="none" stroke="#374151" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>
        <svg id="dark-icon-sun" width="16" height="16" fill="none" stroke="#374151" stroke-width="2" viewBox="0 0 24 24" style="display:none" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/></svg>
      </button>
` : ''}      <a href="${root}playground.html" class="make-button style-primary size-small">Playground</a>
    </nav>`;
}

/** Pages with the shared menu, and each page's HTML with the current one. */
function pages() {
  return fs.readdirSync(SITE).filter(f => f.endsWith('.html')).map(f => {
    const html = fs.readFileSync(path.join(SITE, f), 'utf8');
    if (!html.includes('<nav id="main-nav"')) return null;
    const eol = html.includes('\r\n') ? '\r\n' : '\n';
    const next = html.replace(/<nav id="main-nav"[\s\S]*?<\/nav>/, () => nav(f, '', html.includes('function toggleDark') || html.includes('src="site-nav.js"')).replace(/\n/g, eol));
    return { f, html, next };
  }).filter(Boolean);
}
module.exports = { nav, LINKS, RESOURCES };

if (require.main === module) {
  const stale = pages().filter(p => p.html !== p.next);
  if (process.argv.includes('--check')) {
    if (stale.length) { console.error(`Old menu in ${stale.map(p => p.f).join(', ')}. Run node scripts/site-nav.js.`); process.exit(1); }
    console.log('Every page has the shared menu.');
  } else {
    stale.forEach(p => fs.writeFileSync(path.join(SITE, p.f), p.next));
    console.log(`Menu written to ${stale.length} page(s).`);
  }
}
