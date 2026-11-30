/* ==========================================================================
   S09 · antd-docs —— API 文档页
   真实实现的交互：文档搜索（过滤 + 空状态 + 清除）、导航分组折叠、
                  页内目录跳转 + scrollspy、请求示例 Tab 切换、代码复制、
                  文档版本切换（标签 / 提示 / 参数说明同步）、窄屏抽屉、统一提示层
   ========================================================================== */
(function () {
  'use strict';

  (function syncStickyOffset() {
    var topbar = document.querySelector('.topbar');
    if (!topbar) { return; }
    var sync = function () { document.documentElement.style.setProperty('--sticky-offset', (topbar.offsetHeight + 8) + 'px'); };
    sync();
    window.addEventListener('resize', sync);
  })();

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var byId = function (id) { return document.getElementById(id); };
  var ESC = function (node, cls, on) { if (node) { node.classList.toggle(cls, on); } };

  /* ==================== 一、文档搜索 ==================== */
  var searchInput = byId('doc-search');
  var clearBtn = byId('btn-clear-search');
  var clearEmptyBtn = byId('btn-clear-empty');
  var docEmpty = byId('doc-empty');
  var searchStatus = byId('search-status');
  var navGroups = $$('.doc-nav__group');
  var navLinks = $$('.doc-nav__link');

  // 记录各分组默认展开状态，清空搜索后恢复
  var defaultExpanded = {};
  navGroups.forEach(function (group, index) {
    var toggle = group.querySelector('.doc-nav__toggle');
    var list = group.querySelector('.doc-nav__list');
    var key = list ? list.id : 'group-' + index;
    defaultExpanded[key] = toggle ? toggle.getAttribute('aria-expanded') === 'true' : true;
    group.setAttribute('data-group-key', key);
  });

  function applySearch() {
    var q = (searchInput ? searchInput.value : '').trim().toLowerCase();
    var matches = 0;

    navGroups.forEach(function (group) {
      var toggle = group.querySelector('.doc-nav__toggle');
      var list = group.querySelector('.doc-nav__list');
      var items = list ? Array.prototype.slice.call(list.querySelectorAll('li')) : [];
      var groupMatches = 0;

      items.forEach(function (item) {
        var link = item.querySelector('.doc-nav__link');
        if (!link) {
          // 当前页条目不是链接，也要参与过滤
          var current = item.querySelector('.doc-nav__current');
          var currentText = current ? current.textContent.trim().toLowerCase() : '';
          var currentHit = !q || currentText.indexOf(q) !== -1;
          item.hidden = !currentHit;
          if (currentHit) { groupMatches++; }
          return;
        }
        var text = link.textContent.trim().toLowerCase();
        var hit = !q || text.indexOf(q) !== -1;
        item.hidden = !hit;
        if (hit) { groupMatches++; }
      });

      matches += groupMatches;
      group.hidden = q !== '' && groupMatches === 0;

      if (q !== '' && groupMatches > 0 && toggle && list) {
        list.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
      } else if (q === '' && toggle && list) {
        var key = list.id;
        var expanded = defaultExpanded[key] !== false;
        list.hidden = !expanded;
        toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      }
    });

    if (docEmpty) { docEmpty.hidden = !(q !== '' && matches === 0); }
    if (clearBtn) { clearBtn.hidden = q === ''; }
    if (searchStatus) {
      searchStatus.textContent = q === '' ? '' :
        (matches === 0 ? '没有匹配的文档' : '找到 ' + matches + ' 篇文档');
    }
  }

  function clearSearch(focus) {
    if (searchInput) { searchInput.value = ''; }
    applySearch();
    if (focus && searchInput) { searchInput.focus(); }
  }

  if (searchInput) {
    searchInput.addEventListener('input', applySearch);
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && searchInput.value !== '') {
        e.preventDefault();
        clearSearch(true);
      }
    });
  }
  if (clearBtn) { clearBtn.addEventListener('click', function () { clearSearch(true); }); }
  if (clearEmptyBtn) { clearEmptyBtn.addEventListener('click', function () { clearSearch(true); }); }

  /* ==================== 二、导航分组折叠 ==================== */
  $$('.doc-nav__toggle').forEach(function (toggle) {
    toggle.addEventListener('click', function () {
      var list = document.getElementById(toggle.getAttribute('aria-controls'));
      if (!list) { return; }
      var next = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', next ? 'true' : 'false');
      list.hidden = !next;
    });
  });

  /* ==================== 三、代码复制 ==================== */
  var copyTimers = {};

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; })
        .catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch (err) {
      return false;
    }
  }

  // 代码块工具栏化：复制按钮移入独立标题栏，避免遮挡首行；横滑时给渐隐 + 文字提示
  function updateCodeHints() {
    $$('.code-block').forEach(function (block) {
      var scroll = block.querySelector('.code-scroll');
      var pre = block.querySelector('pre.code');
      var fade = block.querySelector('.code-block__fade');
      var hint = block.querySelector('.code-hint');
      if (!scroll || !pre) { return; }
      var scrollable = pre.scrollWidth > pre.clientWidth + 1;
      if (fade) { fade.classList.toggle('is-on', scrollable); }
      if (hint) { hint.hidden = !scrollable; }
    });
  }

  $$('.code-block').forEach(function (block) {
    var pre = block.querySelector('pre.code');
    var btn = block.querySelector('.code-copy');
    if (!pre || !btn) { return; }
    var bar = document.createElement('div');
    bar.className = 'code-block__bar';
    var lang = document.createElement('span');
    lang.className = 'code-block__lang';
    lang.textContent = pre.getAttribute('data-lang') || '代码';
    var scroll = document.createElement('div');
    scroll.className = 'code-scroll';
    pre.parentNode.insertBefore(scroll, pre);
    scroll.appendChild(pre);
    btn.parentNode.removeChild(btn);
    bar.appendChild(lang);
    bar.appendChild(btn);
    block.insertBefore(bar, block.firstChild);
    var fade = document.createElement('span');
    fade.className = 'code-block__fade';
    fade.setAttribute('aria-hidden', 'true');
    scroll.appendChild(fade);
    var hint = document.createElement('p');
    hint.className = 'code-hint';
    hint.hidden = true;
    hint.textContent = '左右滑动查看完整代码';
    block.appendChild(hint);
  });
  updateCodeHints();
  window.addEventListener('resize', updateCodeHints);

  $$('.code-copy').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var block = btn.closest('.code-block');
      var code = block ? block.querySelector('pre.code') : null;
      var label = btn.querySelector('.code-copy__label');
      if (!code || !label) { return; }
      copyText(code.innerText.replace(/\n$/, '')).then(function (ok) {
        btn.classList.toggle('is-done', ok);
        btn.classList.toggle('is-failed', !ok);
        label.textContent = ok ? '已复制' : '复制失败';
        window.clearTimeout(copyTimers[btn.id || 'copy']);
        var timerKey = btn.id || 'copy';
        copyTimers[timerKey] = window.setTimeout(function () {
          label.textContent = '复制';
          btn.classList.remove('is-done', 'is-failed');
        }, 1600);
      });
    });
  });

  /* ==================== 四、请求示例 Tab ==================== */
  $$('.code-tabs').forEach(function (wrap) {
    var tabs = Array.prototype.slice.call(wrap.querySelectorAll('[role="tab"]'));
    if (tabs.length === 0) { return; }
    var panels = tabs.map(function (tab) {
      return document.getElementById(tab.getAttribute('aria-controls'));
    });

    function activate(index, focus) {
      tabs.forEach(function (tab, i) {
        var on = i === index;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
        if (panels[i]) { panels[i].hidden = !on; }
      });
      if (focus && tabs[index]) { tabs[index].focus(); }
      if (typeof updateCodeHints === 'function') { updateCodeHints(); }
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activate(i, false); });
    });

    wrap.querySelector('[role="tablist"]').addEventListener('keydown', function (e) {
      var current = tabs.findIndex(function (tab) { return tab.getAttribute('aria-selected') === 'true'; });
      if (current === -1) { return; }
      var next = null;
      if (e.key === 'ArrowRight') { next = (current + 1) % tabs.length; }
      else if (e.key === 'ArrowLeft') { next = (current - 1 + tabs.length) % tabs.length; }
      else if (e.key === 'Home') { next = 0; }
      else if (e.key === 'End') { next = tabs.length - 1; }
      if (next !== null) { e.preventDefault(); activate(next, true); }
    });
  });

  /* ==================== 五、文档版本切换 ==================== */
  var VERSIONS = {
    'v2.4': { max: 100, def: 20, notice: '当前查看 v2.4 文档：page_size 上限为 100。' },
    'v2.3': { max: 50, def: 20, notice: '当前查看 v2.3 文档：page_size 上限为 50。' },
    'v1.9': { max: 20, def: 10, notice: '当前查看 v1.9 文档：page_size 上限为 20，默认 10。' }
  };
  var versionSelect = byId('doc-version');
  var versionLabel = $('[data-version-label]');
  var versionNotice = byId('version-notice');
  var pageSizeCell = byId('param-page-size');

  if (versionSelect) {
    versionSelect.addEventListener('change', function () {
      var meta = VERSIONS[versionSelect.value] || VERSIONS['v2.4'];
      if (versionLabel) { versionLabel.textContent = versionSelect.value; }
      if (versionNotice) { versionNotice.textContent = meta.notice; }
      if (pageSizeCell) {
        pageSizeCell.textContent = '每页条数，默认 ' + meta.def + '，最大 ' + meta.max;
      }
    });
  }

  /* ==================== 六、阅读时长（按正文实际字数计算） ==================== */
  var readTime = byId('read-time');
  var docEl = $('.doc');
  if (readTime && docEl) {
    var text = String(docEl.innerText || '');
    var words = text.replace(/\s+/g, '').length;
    readTime.textContent = String(Math.max(1, Math.round(words / 400)));
  }

  /* ==================== 七、表格横滑提示 ==================== */
  var tableWrap = byId('table-wrap');
  var tableFrame = tableWrap ? tableWrap.parentElement : null;
  var tableHint = byId('table-hint');

  function updateTableHint() {
    if (!tableWrap || !tableFrame) { return; }
    var scrollable = tableWrap.scrollWidth > tableWrap.clientWidth + 1;
    tableFrame.classList.toggle('is-scrollable', scrollable);
    if (tableHint) { tableHint.hidden = !scrollable; }
    if (!scrollable) { tableFrame.classList.remove('is-end'); }
  }

  if (tableWrap && tableFrame) {
    tableWrap.addEventListener('scroll', function () {
      var atEnd = tableWrap.scrollLeft + tableWrap.clientWidth >= tableWrap.scrollWidth - 2;
      tableFrame.classList.toggle('is-end', atEnd);
    }, { passive: true });
  }

  /* ==================== 八、页内目录 scrollspy ==================== */
  var tocLinks = $$('.toc__link');
  var spyTargets = tocLinks.map(function (link) {
    return document.getElementById(link.getAttribute('href').slice(1));
  }).filter(Boolean);
  var suppressUntil = 0;

  function setActiveSpy(hash) {
    tocLinks.forEach(function (link) {
      var on = link.getAttribute('href') === hash;
      link.classList.toggle('is-active', on);
      if (on) { link.setAttribute('aria-current', 'true'); }
      else { link.removeAttribute('aria-current'); }
    });
  }

  function updateSpy() {
    if (Date.now() < suppressUntil || tocLinks.length === 0) { return; }
    var offset = 88;
    var pos = window.scrollY + offset;
    var current = spyTargets[0];
    spyTargets.forEach(function (target) {
      var top = target.getBoundingClientRect().top + window.scrollY;
      if (top <= pos) { current = target; }
    });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      current = spyTargets[spyTargets.length - 1];
    }
    if (current) { setActiveSpy('#' + current.id); }
  }

  tocLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      setActiveSpy(link.getAttribute('href'));
      suppressUntil = Date.now() + 900;
    });
  });

  /* ==================== 九、窄屏抽屉 ==================== */
  var menuBtn = byId('btn-menu');
  var scrim = byId('drawer-scrim');
  var sider = byId('sider');

  function isDrawerMode() { return window.innerWidth <= 1024; }

  function syncDrawerA11y() {
    if (!sider) { return; }
    var hidden = isDrawerMode() && !document.body.classList.contains('drawer-open');
    if (hidden) {
      sider.setAttribute('inert', '');
      sider.setAttribute('aria-hidden', 'true');
    } else {
      sider.removeAttribute('inert');
      sider.removeAttribute('aria-hidden');
    }
  }

  function setDrawer(open) {
    document.body.classList.toggle('drawer-open', open);
    if (menuBtn) { menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    if (scrim) { scrim.hidden = !open; }
    syncDrawerA11y();
    if (open && searchInput) { searchInput.focus(); }
  }
  syncDrawerA11y();

  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      setDrawer(menuBtn.getAttribute('aria-expanded') !== 'true');
    });
  }
  if (scrim) { scrim.addEventListener('click', function () { setDrawer(false); }); }
  if (sider) {
    sider.addEventListener('click', function (e) {
      if (e.target.closest('[data-pseudo]')) { setDrawer(false); }
    });
  }
  window.addEventListener('resize', function () {
    if (window.innerWidth > 1024) { setDrawer(false); }
    syncDrawerA11y();
  });

  /* ==================== 十、伪交互提示层 ==================== */
  var modal = byId('modal');
  var modalDesc = byId('modal-desc');
  var modalOk = byId('modal-ok');
  var lastFocus = null;

  function openModal(action) {
    lastFocus = document.activeElement;
    modalDesc.textContent = '「' + action + '」需要接入真实业务逻辑，本样板仅演示界面与交互。';
    modal.hidden = false;
    modalOk.focus();
  }

  function closeModal() {
    if (!modal || modal.hidden) { return; }
    modal.hidden = true;
    if (lastFocus && document.contains(lastFocus) && lastFocus.getClientRects().length > 0 && !lastFocus.closest('[inert]')) { lastFocus.focus(); }
    else if (menuBtn) { menuBtn.focus(); }
    lastFocus = null;
  }

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-pseudo]');
    if (trigger) {
      e.preventDefault();
      openModal(trigger.getAttribute('data-pseudo'));
      return;
    }
    if (e.target.closest('[data-modal-close]')) { closeModal(); }
  });

  document.addEventListener('keydown', function (e) {
    if (modal && !modal.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') {
        var list = Array.prototype.filter.call(
          modal.querySelectorAll('button, [href]'),
          function (node) { return !node.disabled && !node.closest('svg') && node.getClientRects().length > 0; });
        if (list.length === 0) { return; }
        var first = list[0];
        var last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    if (e.key === 'Escape' && document.body.classList.contains('drawer-open')) {
    var themeMenuEl = document.getElementById('theme-menu');
    if (themeMenuEl && !themeMenuEl.hidden) { return; }
      e.preventDefault();
      setDrawer(false);
      if (menuBtn) { menuBtn.focus(); }
    }
  });

  /* ==================== 启动 ==================== */
  applySearch();
  updateTableHint();
  updateSpy();

  var spyTicking = false;
  window.addEventListener('scroll', function () {
    if (spyTicking) { return; }
    spyTicking = true;
    window.requestAnimationFrame(function () { spyTicking = false; updateSpy(); });
  }, { passive: true });

  window.addEventListener('resize', function () {
    updateTableHint();
    updateSpy();
  });
  window.addEventListener('load', function () {
    updateTableHint();
    updateSpy();
  });
})();
