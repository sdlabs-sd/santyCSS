/* Menu, dark mode and copy buttons for the guides and the utility reference. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function icons(dark) {
    if (!$('dark-icon-moon')) return;
    $('dark-icon-moon').style.display = dark ? 'none' : '';
    $('dark-icon-sun').style.display = dark ? '' : 'none';
  }
  window.toggleDark = function () {
    var dark = document.documentElement.classList.toggle('dark');
    icons(dark);
    try { localStorage.setItem('scb-dark', dark ? '1' : '0'); } catch (e) { /* private mode */ }
  };
  window.toggleResources = function () {
    var open = $('navDropdown').classList.toggle('open');
    $('navResBtn').classList.toggle('open', open);
    $('navResBtn').setAttribute('aria-expanded', String(open));
  };
  function closeResources() {
    $('navDropdown').classList.remove('open');
    $('navResBtn').classList.remove('open');
    $('navResBtn').setAttribute('aria-expanded', 'false');
  }
  window.toggleMobileNav = function () {
    var open = $('main-nav').classList.toggle('nav-open');
    $('ham-icon').style.display = open ? 'none' : 'block';
    $('ham-close').style.display = open ? 'block' : 'none';
  };
  document.addEventListener('click', function (e) {
    if (!$('navResources').contains(e.target)) closeResources();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && $('navDropdown').classList.contains('open')) { closeResources(); $('navResBtn').focus(); }
  });
  try {
    if (localStorage.getItem('scb-dark') === '1') { document.documentElement.classList.add('dark'); icons(true); }
  } catch (e) { /* private mode */ }
  document.querySelectorAll('[data-copy-code]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      navigator.clipboard.writeText(btn.parentElement.querySelector('pre').textContent).then(function () {
        btn.textContent = 'Copied';
        setTimeout(function () { btn.textContent = 'Copy'; }, 1500);
      });
    });
  });
})();
