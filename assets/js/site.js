/* 观爻 · 全站交互 */
(function () {
  'use strict';

  var header = document.getElementById('siteHeader');
  var toggle = document.getElementById('navToggle');
  var nav = document.getElementById('siteNav');

  function closeNav(returnFocus) {
    if (!nav || !toggle) return;
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', '打开导航');
    document.body.classList.remove('nav-open');
    if (returnFocus) toggle.focus();
  }
  function openNav() {
    if (!nav || !toggle) return;
    nav.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', '关闭导航');
    document.body.classList.add('nav-open');
  }
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      if (toggle.getAttribute('aria-expanded') === 'true') closeNav(true);
      else openNav();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeNav(true);
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeNav(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 920) closeNav(false);
    });
  }

  if (header) {
    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  var filterRoot = document.querySelector('[data-gua-filter]');
  if (filterRoot) {
    var buttons = Array.prototype.slice.call(filterRoot.querySelectorAll('[data-filter]'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-palace]'));
    var count = document.querySelector('[data-filter-count]');
    function applyFilter(key) {
      var shown = 0;
      cards.forEach(function (card) {
        var ok = key === 'all' || card.getAttribute('data-palace') === key;
        card.hidden = !ok;
        if (ok) shown++;
      });
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === key));
      });
      if (count) count.textContent = '显示 ' + shown + ' / ' + cards.length + ' 卦';
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () { applyFilter(b.getAttribute('data-filter')); });
    });
    applyFilter('all');
  }
})();
