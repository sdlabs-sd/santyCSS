/*! santy-scroll.js — SantyCSS Scroll Observer v2.2
 * Activates when-visible: viewport-entry animations via IntersectionObserver.
 *
 * CDN: <script src="https://cdn.jsdelivr.net/npm/santycss@2/dist/santy-scroll.js"></script>
 *
 * Modifiers read from element classes:
 *   enter-at-{15|25|50|75}  — threshold (default: 0.15)
 *   enter-repeat            — re-trigger on every viewport entry
 *
 * Elements added later (client-side rendering, infinite lists) are picked up
 * automatically. Without IntersectionObserver every element is shown at once.
 */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var SELECTOR = '[class*="when-visible:"]';
  var observers = {};
  var seen = typeof WeakSet === 'function' ? new WeakSet() : null;

  function getThreshold(el) {
    if (el.classList.contains('enter-at-75')) return 0.75;
    if (el.classList.contains('enter-at-50')) return 0.50;
    if (el.classList.contains('enter-at-25')) return 0.25;
    return 0.15;
  }

  function observerFor(threshold, repeat) {
    var key = threshold + (repeat ? 'r' : '');
    if (observers[key]) return observers[key];
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          if (!repeat) obs.unobserve(entry.target);
        } else if (repeat) {
          entry.target.classList.remove('is-visible');
        }
      });
    }, { threshold: threshold });
    observers[key] = obs;
    return obs;
  }

  function watch(el) {
    if (seen) { if (seen.has(el)) return; seen.add(el); }
    else { if (el.__santyScroll) return; el.__santyScroll = true; }
    if (typeof IntersectionObserver !== 'function') { el.classList.add('is-visible'); return; }
    observerFor(getThreshold(el), el.classList.contains('enter-repeat')).observe(el);
  }

  function scan(root) {
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1 && root.matches && root.matches(SELECTOR)) watch(root);
    if (root.querySelectorAll) root.querySelectorAll(SELECTOR).forEach(watch);
  }

  function init() {
    scan(document);
    if (typeof MutationObserver === 'function' && document.body) {
      new MutationObserver(function (records) {
        records.forEach(function (r) {
          if (r.type === 'attributes') scan(r.target);
          else r.addedNodes.forEach(scan);
        });
      }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}());
