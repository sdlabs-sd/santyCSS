/* Lets the keyboard reach code blocks and tables that scroll sideways. Only the
   ones that really overflow become a tab stop, and that changes with the width. */
(function () {
  function update() {
    document.querySelectorAll('pre, .code-block, .code-wrap, .table-wrap').forEach(function (el) {
      if (el.hasAttribute('tabindex') && !el.hasAttribute('data-scroll-focus')) return;
      var scrolls = el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX);
      if (scrolls) { el.setAttribute('tabindex', '0'); el.setAttribute('data-scroll-focus', ''); }
      else if (el.hasAttribute('data-scroll-focus')) { el.removeAttribute('tabindex'); el.removeAttribute('data-scroll-focus'); }
    });
  }
  var timer;
  function later() { clearTimeout(timer); timer = setTimeout(update, 100); }
  update();
  addEventListener('load', update);
  addEventListener('resize', later);
  // Tabs and dropdowns show code that had no size before.
  document.addEventListener('click', later);
})();
