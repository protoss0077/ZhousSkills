/* ==========================================================================
   S30 · git-scm-home —— 交互脚本
   真的做：主导航锚点跳转 + scrollspy 当前位置、页头字标回顶部、搜索面板
           展开/收起、搜索空提交校验、搜索框清除按钮、移动端导航折叠、
           关闭提示条
   做不了（跨页 / 需要后端）：统一走底部提示条「样板页面，功能未实现」
   本页为单浅色，没有主题脚本，也没有任何 alert / confirm
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  };

  var TOAST_MS = 6000;

  /* ==================== 一、统一提示条 ==================== */
  var toast = $('#toast');
  var toastDesc = $('#toast-desc');
  var toastClose = $('#toast-close');
  var toastTimer = null;

  function hideToast() {
    window.clearTimeout(toastTimer);
    toastTimer = null;
    if (toast) { toast.hidden = true; }
  }

  function showToast(detail) {
    if (!toast) { return; }
    if (toastDesc) { toastDesc.textContent = detail || ''; }
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, TOAST_MS);
  }

  if (toastClose) {
    toastClose.addEventListener('click', hideToast);
  }

  /* ==================== 二、导航 / 搜索 / 菜单 ==================== */
  var header = $('#site-header');
  var searchToggle = $('#search-toggle');
  var searchPanel = $('#search-panel');
  var searchForm = $('#search-form');
  var searchInput = $('#search-input');
  var searchClear = $('#btn-clear-search');
  var searchError = $('#search-error');

  var menuToggle = $('#btn-menu');
  var menuPanel = $('#mobile-menu');
  var menuScrim = $('#menu-scrim');

  function searchIsOpen() {
    return !!searchPanel && !searchPanel.hidden;
  }

  function menuIsOpen() {
    return !!menuPanel && !menuPanel.hidden;
  }

  function syncClearState() {
    if (searchClear && searchInput) {
      searchClear.disabled = searchInput.value.trim() === '';
    }
  }

  function showSearchError() {
    if (!searchForm || !searchInput) { return; }
    searchForm.classList.add('is-error');
    searchInput.setAttribute('aria-invalid', 'true');
    if (searchError) { searchError.hidden = false; }
    searchInput.focus();
  }

  function clearSearchError() {
    if (!searchForm || !searchInput) { return; }
    searchForm.classList.remove('is-error');
    searchInput.removeAttribute('aria-invalid');
    if (searchError) { searchError.hidden = true; }
  }

  function openSearch() {
    if (!searchPanel || !searchToggle) { return; }
    if (menuIsOpen()) { closeMenu(false); }
    searchPanel.hidden = false;
    searchToggle.setAttribute('aria-expanded', 'true');
    searchToggle.setAttribute('aria-label', '收起搜索');
    syncClearState();
    if (searchInput) { searchInput.focus(); }
  }

  function closeSearch(restoreFocus) {
    if (!searchPanel || !searchToggle) { return; }
    searchPanel.hidden = true;
    searchToggle.setAttribute('aria-expanded', 'false');
    searchToggle.setAttribute('aria-label', '展开搜索');
    if (restoreFocus !== false) { searchToggle.focus(); }
  }

  if (searchToggle) {
    searchToggle.addEventListener('click', function () {
      if (searchIsOpen()) { closeSearch(true); } else { openSearch(); }
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      syncClearState();
      if (searchForm && searchForm.classList.contains('is-error')) { clearSearchError(); }
    });
  }

  if (searchClear) {
    searchClear.addEventListener('click', function () {
      if (!searchInput) { return; }
      searchInput.value = '';
      syncClearState();
      clearSearchError();
      searchInput.focus();
    });
  }

  if (searchForm) {
    searchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var keyword = searchInput ? searchInput.value.trim() : '';
      if (!keyword) {
        showSearchError();
        return;
      }
      clearSearchError();
      showToast('搜索「' + keyword + '」需要真实的搜索后端，本样板不跳转到结果页。');
    });
  }

  function openMenu() {
    if (!menuPanel || !menuToggle) { return; }
    if (searchIsOpen()) { closeSearch(false); }
    menuPanel.hidden = false;
    if (menuScrim) { menuScrim.hidden = false; }
    menuToggle.setAttribute('aria-expanded', 'true');
    menuToggle.setAttribute('aria-label', '关闭导航菜单');
    /* 开合图标由 CSS 按 aria-expanded 切换 display，不再用 hidden（SVG 上不可靠） */
    var first = $('.mobile-menu__link', menuPanel);
    if (first) { first.focus(); }
  }

  function closeMenu(restoreFocus) {
    if (!menuPanel || !menuToggle) { return; }
    menuPanel.hidden = true;
    if (menuScrim) { menuScrim.hidden = true; }
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', '打开导航菜单');
    if (restoreFocus !== false) { menuToggle.focus(); }
  }

  function menuLinks() {
    return menuPanel ? $$('.mobile-menu__link', menuPanel) : [];
  }

  if (menuToggle) {
    menuToggle.addEventListener('click', function () {
      if (menuIsOpen()) { closeMenu(true); } else { openMenu(); }
    });
  }
  if (menuScrim) {
    menuScrim.addEventListener('click', function () { closeMenu(true); });
  }

  /* 点菜单里的真锚点：先关菜单与遮罩，让浏览器继续做锚点跳转；
     焦点在跳转结束后回触发器（片段导航会把焦点丢给 body，这里补回来） */
  if (menuPanel) {
    menuPanel.addEventListener('click', function (e) {
      var link = e.target && e.target.closest ? e.target.closest('a') : null;
      if (!link || link.hasAttribute('data-pseudo')) { return; }
      closeMenu(false);
      window.setTimeout(function () {
        if (menuToggle) {
          try { menuToggle.focus({ preventScroll: true }); } catch (err) { menuToggle.focus(); }
        }
      }, 0);
    });
  }

  /* 菜单内焦点陷阱 + 方向键：Tab/Shift+Tab 在 5 个链接间循环，外部焦点拉回首个 */
  document.addEventListener('keydown', function (e) {
    if (!menuIsOpen()) { return; }
    var links = menuLinks();
    if (!links.length) { return; }
    var first = links[0];
    var last = links[links.length - 1];
    var active = document.activeElement;
    var inside = !!menuPanel && menuPanel.contains(active);

    if (e.key === 'Tab') {
      if (!inside) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }
      if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      }
      return;
    }

    var index = links.indexOf(active);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      (index < 0 ? first : links[(index + 1) % links.length]).focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      (index < 0 ? last : links[(index - 1 + links.length) % links.length]).focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      first.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      last.focus();
    }
  });

  /* 点面板外部收起搜索 */
  document.addEventListener('click', function (e) {
    if (!searchIsOpen()) { return; }
    if (header && header.contains(e.target)) { return; }
    closeSearch(false);
  });

  /* Esc：先收搜索，再收菜单，最后收提示条 */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') { return; }
    if (searchIsOpen()) {
      closeSearch(true);
      return;
    }
    if (menuIsOpen()) {
      closeMenu(true);
      return;
    }
    if (toast && !toast.hidden) { hideToast(); }
  });

  window.addEventListener('resize', function () {
    if (menuIsOpen() && window.innerWidth > 900) { closeMenu(false); }
  });

  /* ==================== 三、伪交互统一处理 ==================== */
  document.addEventListener('click', function (e) {
    var trigger = e.target && e.target.closest ? e.target.closest('[data-pseudo]') : null;
    if (!trigger) { return; }
    e.preventDefault();
    var label = trigger.getAttribute('data-pseudo') || '该入口';
    showToast('「' + label + '」需要真实的页面跳转或站点后端，本样板只演示界面与交互。');
    if (menuIsOpen()) { closeMenu(true); }
  });

  /* ==================== 四、scrollspy：可视区中线 ==================== */
  var spyLinks = $$('[data-spy]');
  var spyTargets = [];
  ['about', 'documentation', 'downloads', 'community'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) { spyTargets.push(el); }
  });
  var spyTicking = false;

  function paintSpy(activeId) {
    var matched = [];
    spyLinks.forEach(function (link) {
      var on = link.getAttribute('data-spy') === activeId;
      link.classList.toggle('is-active', on);
      link.removeAttribute('aria-current');
      if (on) { matched.push(link); }
    });
    /* 桌面导航与移动菜单各有一份同名链接：两份都保留 .is-active 供样式用，
       aria-current 只写到当前可见的那一份（都不可见时写移动菜单那份，
       这样 375 下打开菜单仍有正确的当前位置语义）。 */
    var visible = matched.filter(function (link) { return link.offsetParent !== null; });
    var primary = visible[0] || matched[matched.length - 1];
    if (primary) { primary.setAttribute('aria-current', 'true'); }
  }

  /* 判定线：视口高度的一半。区块命中的条件是 rect.top <= mid <= rect.bottom。
     相邻区块首尾相接时可能在同一像素同时命中，取 top 更贴近吸顶线下沿的那个；
     无命中时取最后一个 top <= mid 的区块；滚到底固定最后一块（页脚 Community）。 */
  function updateSpy() {
    if (!spyTargets.length) { return; }
    var mid = window.innerHeight * 0.5;
    var line = header ? header.clientHeight : 64;
    var atBottom = window.pageYOffset + window.innerHeight >=
      document.documentElement.scrollHeight - 2;

    if (atBottom) {
      paintSpy(spyTargets[spyTargets.length - 1].id);
      return;
    }

    /* 末块是页脚里的 Community 列（只有 200 多 px 高），底边贴到视口底时
       它的 top 仍在中线以下，纯中线永远命不中；完整进入视口后按末块收尾，
       与「滚到底点亮最后一块」是同一收尾逻辑。 */
    var lastTarget = spyTargets[spyTargets.length - 1];
    var lastRect = lastTarget.getBoundingClientRect();
    if (lastRect.top >= 0 && lastRect.bottom <= window.innerHeight + 1) {
      paintSpy(lastTarget.id);
      return;
    }

    var hit = null;
    var hitDistance = Infinity;
    var lastPassed = null;

    for (var i = 0; i < spyTargets.length; i++) {
      var target = spyTargets[i];
      var rect = target.getBoundingClientRect();
      if (rect.top <= mid) { lastPassed = target; }
      if (rect.top <= mid && rect.bottom >= mid) {
        var distance = Math.abs(rect.top - line);
        if (distance < hitDistance) {
          hit = target;
          hitDistance = distance;
        }
      }
    }

    if (hit) {
      paintSpy(hit.id);
    } else {
      paintSpy(lastPassed ? lastPassed.id : '');
    }
  }

  function onSpyScroll() {
    if (spyTicking) { return; }
    spyTicking = true;
    window.requestAnimationFrame(function () {
      spyTicking = false;
      updateSpy();
    });
  }

  window.addEventListener('scroll', onSpyScroll, { passive: true });
  window.addEventListener('resize', onSpyScroll);
  window.addEventListener('load', updateSpy);

  /* ==================== 五、初始化 ==================== */
  syncClearState();
  updateSpy();
})();
