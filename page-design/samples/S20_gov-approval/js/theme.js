/* 主题选择器（模板生成：scripts/apply_theme.py）
 * 交互：顶栏下拉列表选择主题（跟随系统 / 浅色 / 深色 / 以后可扩展更多）。
 * 机制：写 <html data-theme="<resolved>"> 与 <html data-theme-choice="<auto|theme-id>">，
 *       CSS 变量即时切换，不刷新；选择写 localStorage('theme')。
 *       「跟随系统」时监听 prefers-color-scheme 变化。
 * 可访问性：role="menu" + role="menuitemradio" + aria-checked，
 *           ↑/↓/Home/End 移动、Enter/Space 选择、Esc 关闭并回到触发器。
 * 对外 API：window.dshTheme = { get, getChoice, set, list }
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var KEY = 'theme';
  var MEDIA_QUERY = '(prefers-color-scheme: dark)';
  var media = window.matchMedia(MEDIA_QUERY);

  var trigger = null;
  var menu = null;
  var items = [];
  var lastFocus = null;

  function readStored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function writeStored(value) {
    try { localStorage.setItem(KEY, value); } catch (e) { /* 隐私模式忽略 */ }
  }

  function themeIds() {
    return items.map(function (item) { return item.getAttribute('data-theme-value'); });
  }

  function resolve(choice) {
    if (choice && choice !== 'auto' && themeIds().indexOf(choice) !== -1) { return choice; }
    return media.matches ? 'dark' : 'light';
  }

  function currentChoice() {
    var stored = readStored();
    if (stored === 'auto') { return 'auto'; }
    if (stored && themeIds().indexOf(stored) !== -1) { return stored; }
    return 'auto';
  }

  function choiceLabel(choice) {
    if (choice === 'auto') { return '跟随系统'; }
    var item = items.filter(function (el) { return el.getAttribute('data-theme-value') === choice; })[0];
    return item ? item.getAttribute('data-label') || choice : choice;
  }

  function syncUI(choice, resolved) {
    root.dataset.themeChoice = choice;
    if (trigger) {
      trigger.setAttribute('aria-label', '选择主题，当前：' + choiceLabel(choice));
      trigger.setAttribute('title', '选择主题（当前：' + choiceLabel(choice) + '）');
      var current = trigger.querySelector('[data-theme-current]');
      if (current) { current.textContent = choiceLabel(choice); }
    }
    items.forEach(function (item) {
      var on = item.getAttribute('data-theme-value') === choice;
      item.setAttribute('aria-checked', on ? 'true' : 'false');
      var check = item.querySelector('.theme-menu__check');
      if (check) { check.hidden = !on; }
    });
    document.dispatchEvent(new CustomEvent('themechange', {
      detail: { theme: resolved, choice: choice }
    }));
  }

  function syncCanvas() {
    var bg = getComputedStyle(root).getPropertyValue('--color-bg').trim();
    if (bg) { root.style.backgroundColor = bg; }
  }

  function apply(choice, persist) {
    var resolved = resolve(choice);
    root.dataset.theme = resolved;
    syncCanvas();
    if (persist) { writeStored(choice); }
    if (lastResolved !== resolved || lastChoice !== choice) {
      lastResolved = resolved;
      lastChoice = choice;
      syncUI(choice, resolved);
    } else {
      root.dataset.themeChoice = choice;
    }
  }

  var lastResolved = null;
  var lastChoice = null;

  function openMenu() {
    if (!menu || !trigger) { return; }
    lastFocus = document.activeElement;
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    var checked = items.filter(function (item) { return item.getAttribute('aria-checked') === 'true'; })[0];
    (checked || items[0] || trigger).focus();
    var rect = menu.getBoundingClientRect();
    var vw = document.documentElement.clientWidth || window.innerWidth;
    var dx = 0;
    if (rect.left < 8) { dx = 8 - rect.left; }
    if (rect.right > vw - 8) { dx = (vw - 8) - rect.right; }
    if (dx) {
      menu.style.left = (menu.offsetLeft + dx) + 'px';
      menu.style.right = 'auto';
    }
  }

  function closeMenu(returnFocus) {
    if (!menu || menu.hidden) { return; }
    menu.hidden = true;
    menu.style.left = '';
    menu.style.right = '';
    if (trigger) { trigger.setAttribute('aria-expanded', 'false'); }
    if (returnFocus) { (lastFocus || trigger).focus(); }
  }

  function select(choice) {
    apply(choice, true);
    closeMenu(true);
  }

  function moveFocus(step) {
    if (items.length === 0) { return; }
    var index = items.indexOf(document.activeElement);
    if (index === -1) { index = step > 0 ? -1 : 0; }
    var next = (index + step + items.length) % items.length;
    items[next].focus();
  }

  function init() {
    trigger = document.querySelector('[data-theme-select]');
    menu = document.getElementById('theme-menu');
    if (!trigger || !menu) { return; }
    items = Array.prototype.slice.call(menu.querySelectorAll('[data-theme-value]'));

    var choice = currentChoice();
    lastResolved = resolve(choice);
    syncCanvas();
    lastChoice = choice;
    root.dataset.theme = lastResolved;
    root.dataset.themeChoice = choice;
    trigger.setAttribute('aria-expanded', 'false');
    syncUI(choice, lastResolved);

    trigger.addEventListener('click', function (e) {
      e.preventDefault();
      if (menu.hidden) { openMenu(); } else { closeMenu(true); }
    });

    items.forEach(function (item) {
      item.addEventListener('click', function () {
        select(item.getAttribute('data-theme-value'));
      });
    });

    document.addEventListener('click', function (e) {
      if (!menu || menu.hidden) { return; }
      if (menu.contains(e.target) || trigger.contains(e.target)) { return; }
      closeMenu(false);
    });

    document.addEventListener('keydown', function (e) {
      if (!menu || menu.hidden) { return; }
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); moveFocus(1); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); moveFocus(-1); return; }
      if (e.key === 'Home') { e.preventDefault(); if (items[0]) { items[0].focus(); } return; }
      if (e.key === 'End') { e.preventDefault(); if (items.length) { items[items.length - 1].focus(); } return; }
      if (e.key === 'Tab') { closeMenu(false); }
    });

    if (media.addEventListener) {
      media.addEventListener('change', function () {
        if (currentChoice() === 'auto') { apply('auto', false); }
      });
    }

    window.addEventListener('storage', function (e) {
      if (e.key === KEY) { apply(currentChoice(), false); }
    });

    // 首次内联脚本可能已经设置过 data-theme，这里以存储的选择为准再同步一次
    apply(currentChoice(), false);

    window.dshTheme = {
      get: function () { return root.dataset.theme || resolve(currentChoice()); },
      getChoice: function () { return root.dataset.themeChoice || currentChoice(); },
      set: function (choice) { apply(choice, true); },
      list: function () { return themeIds(); }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
