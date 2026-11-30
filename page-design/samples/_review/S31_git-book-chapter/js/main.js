/* ==========================================================================
   S31 · git-book-chapter —— 交互脚本
   真的做：skip-link、Chapters ▾ 下拉（roving 焦点 + 方向键）、章节树与文内
           小节锚点跳转、scrollspy 当前位置、移动端章节树折叠、关闭提示条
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
  var MOBILE_QUERY = '(max-width: 1020px)';

  var header = $('#site-header');
  var toast = $('#toast');
  var toastDesc = $('#toast-desc');
  var toastClose = $('#toast-close');
  var toastTimer = null;
  var lastToastTrigger = null;

  function isMobile() {
    return window.matchMedia(MOBILE_QUERY).matches;
  }

  function isVisible(el) {
    return !!el && el.isConnected && el.getClientRects().length > 0;
  }

  function focusWithoutScroll(el) {
    if (!el) { return; }
    try {
      el.focus({ preventScroll: true });
    } catch (err) {
      el.focus();
    }
  }

  /* ==================== 一、统一提示条 ==================== */
  function hideToast(focusBack) {
    var hadFocus = !!(toast && toast.contains(document.activeElement));
    window.clearTimeout(toastTimer);
    toastTimer = null;
    if (toast) { toast.hidden = true; }
    /* 焦点原本在 toast 上时（如关闭按钮），隐藏后必须把焦点交回触发者，
       否则会掉到 body，下一次 Tab 从页面开头重新开始。 */
    if ((focusBack || hadFocus) && isVisible(lastToastTrigger)) {
      focusWithoutScroll(lastToastTrigger);
    }
  }

  function showToast(detail, trigger) {
    if (!toast) { return; }
    lastToastTrigger = trigger || document.activeElement;
    if (toastDesc) { toastDesc.textContent = detail || ''; }
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { hideToast(false); }, TOAST_MS);
  }

  if (toastClose) {
    toastClose.addEventListener('click', function () { hideToast(true); });
  }

  /* ==================== 二、Chapters ▾ 下拉（roving 焦点） ==================== */
  var chapters = $('#chapters');
  var chaptersBtn = $('#btn-chapters');
  var chaptersPanel = $('#chapters-panel');
  var panelLinks = chaptersPanel ? $$('a[href]', chaptersPanel) : [];
  var rovingIndex = 0;

  function chaptersOpen() {
    return !!chaptersPanel && !chaptersPanel.hidden;
  }

  function scrollPanelTo(link) {
    var box = $('.chapters__columns', chaptersPanel);
    if (!box || box.scrollHeight <= box.clientHeight + 1) { return; }
    var lr = link.getBoundingClientRect();
    var br = box.getBoundingClientRect();
    if (lr.top < br.top) {
      box.scrollTop -= (br.top - lr.top) + 8;
    } else if (lr.bottom > br.bottom) {
      box.scrollTop += (lr.bottom - br.bottom) + 8;
    }
  }

  /* 面板内只保留一个 Tab 停靠点；↑↓/Home/End 循环移动，只滚面板不滚页面 */
  function applyRoving(index, moveFocus) {
    if (!panelLinks.length) { return; }
    var count = panelLinks.length;
    rovingIndex = ((index % count) + count) % count;
    panelLinks.forEach(function (link, i) {
      if (i === rovingIndex) {
        link.setAttribute('tabindex', '0');
      } else {
        link.setAttribute('tabindex', '-1');
      }
    });
    if (moveFocus) {
      var active = panelLinks[rovingIndex];
      focusWithoutScroll(active);
      scrollPanelTo(active);
    }
  }

  function openChapters() {
    if (!chaptersPanel || !chaptersBtn) { return; }
    if (isMobile() && sidebarOpen()) { setSidebar(false, false); }
    chaptersPanel.hidden = false;
    chaptersBtn.setAttribute('aria-expanded', 'true');
    chaptersBtn.setAttribute('aria-label', '收起 Chapters 章节下拉');
    applyRoving(rovingIndex, false);
  }

  function closeChapters(focusBack) {
    if (!chaptersPanel || !chaptersBtn) { return; }
    chaptersPanel.hidden = true;
    chaptersBtn.setAttribute('aria-expanded', 'false');
    chaptersBtn.setAttribute('aria-label', '展开 Chapters 章节下拉');
    if (focusBack) { chaptersBtn.focus(); }
  }

  if (chaptersBtn) {
    chaptersBtn.addEventListener('click', function () {
      if (chaptersOpen()) { closeChapters(true); } else { openChapters(); }
    });

    /* 触发器上按 ↓/↑：展开并进入面板首/尾项，页面不滚动 */
    chaptersBtn.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') { return; }
      e.preventDefault();
      var toLast = e.key === 'ArrowUp';
      if (!chaptersOpen()) { openChapters(); }
      applyRoving(toLast ? panelLinks.length - 1 : 0, true);
    });
  }

  if (chaptersPanel) {
    chaptersPanel.addEventListener('keydown', function (e) {
      var index = panelLinks.indexOf(document.activeElement);
      if (index < 0) { return; }
      var next = -1;
      if (e.key === 'ArrowDown') {
        next = index + 1;
      } else if (e.key === 'ArrowUp') {
        next = index - 1;
      } else if (e.key === 'Home') {
        next = 0;
      } else if (e.key === 'End') {
        next = panelLinks.length - 1;
      } else {
        return;
      }
      e.preventDefault();
      applyRoving(next, true);
    });

    /* Tab 离开面板即收起；Shift+Tab 回到触发器也收起。
       延迟到下一个任务再收起，先让浏览器把焦点交给下一个元素，避免焦点掉到 body。 */
    chaptersPanel.addEventListener('focusout', function (e) {
      var to = e.relatedTarget;
      if (to && chaptersPanel.contains(to)) { return; }
      if (!chaptersOpen()) { return; }
      window.setTimeout(function () {
        if (chaptersOpen()) { closeChapters(false); }
      }, 0);
    });
  }

  /* ==================== 三、移动端章节树折叠 ==================== */
  var sidebar = $('#book-sidebar');
  var sidebarBtn = $('#btn-sidebar');

  function sidebarOpen() {
    return !!sidebar && sidebar.classList.contains('is-open');
  }

  function setSidebar(open, focusBack) {
    if (!sidebar || !sidebarBtn) { return; }
    sidebar.classList.toggle('is-open', open);
    sidebarBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    sidebarBtn.setAttribute('aria-label', open ? '收起侧边章节目录' : '展开侧边章节目录');
    if (focusBack) { sidebarBtn.focus(); }
  }

  if (sidebarBtn) {
    sidebarBtn.addEventListener('click', function () {
      if (sidebarOpen()) {
        setSidebar(false, true);
      } else {
        if (chaptersOpen()) { closeChapters(false); }
        setSidebar(true, false);
      }
    });
  }

  /* ==================== 四、伪交互统一处理 ==================== */
  document.addEventListener('click', function (e) {
    var trigger = e.target && e.target.closest ? e.target.closest('[data-pseudo]') : null;
    if (!trigger) { return; }
    e.preventDefault();

    var kind = trigger.getAttribute('data-pseudo') || '';
    var name = (trigger.textContent || '').replace(/\s+/g, ' ').trim();
    var num = trigger.querySelector('.toc__num');
    if (num) {
      name = num.textContent.trim() + ' ' +
        trigger.textContent.replace(num.textContent, '').replace(/\s+/g, ' ').trim();
    }
    if (kind === '上一节' || kind === '下一节') {
      var dir = trigger.querySelector('.pager__dir');
      if (dir) { name = dir.textContent.replace(/\s+/g, ' ').trim(); }
    }

    var detail;
    if (kind === '上一节') {
      detail = '「' + name + '」需要跳转到 1.4 命令行，本样板只演示界面与交互。';
    } else if (kind === '下一节') {
      detail = '「' + name + '」需要跳转到 1.6 初次运行 Git 前的配置，本样板只演示界面与交互。';
    } else if (kind === '章节跳转') {
      detail = '「' + name + '」需要跳转到 Pro Git 的对应章节页，本样板只演示界面与交互。';
    } else if (kind === '外部链接') {
      detail = '「' + name + '」需要打开外部站点，本样板不跳转，只演示界面与交互。';
    } else {
      detail = '「' + name + '」需要真实的页面跳转，本样板只演示界面与交互。';
    }

    var panelWasOpen = chaptersOpen();
    if (panelWasOpen) {
      closeChapters(false);
      showToast(detail, chaptersBtn);
      /* 面板已收起，焦点不能留在被隐藏的链接上；交给 toast 关闭按钮，
         下一次 Tab 不会从侧栏 About 重新开始。 */
      focusWithoutScroll(toastClose || chaptersBtn);
    } else {
      showToast(detail, trigger);
    }
  });

  /* 点面板外部收起：Chapters 下拉 / 移动端章节树 */
  document.addEventListener('click', function (e) {
    if (!chaptersOpen()) { return; }
    if (chapters && chapters.contains(e.target)) { return; }
    closeChapters(false);
  });

  document.addEventListener('click', function (e) {
    if (!sidebarOpen()) { return; }
    if ((sidebar && sidebar.contains(e.target)) ||
        (sidebarBtn && sidebarBtn.contains(e.target))) { return; }
    setSidebar(false, false);
  });

  /* 移动端点了章节目录里的锚点：把折叠面板收起（鼠标点击才收，键盘保留焦点） */
  if (sidebar) {
    sidebar.addEventListener('click', function (e) {
      var link = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!link) { return; }
      if (e.detail > 0 && isMobile() && sidebarOpen()) { setSidebar(false, false); }
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') { return; }
    if (chaptersOpen()) {
      closeChapters(true);
      return;
    }
    if (sidebarOpen()) {
      setSidebar(false, true);
      return;
    }
    if (toast && !toast.hidden) { hideToast(true); }
  });

  /* ==================== 五、scrollspy：本章小节当前位置 ==================== */
  var spyLinks = $$('.tree__section[data-spy]');
  var chapterLink = $('.tree__current');
  var spyTargets = [];
  spyLinks.forEach(function (link) {
    var id = link.getAttribute('data-spy');
    var el = id ? document.getElementById(id) : null;
    if (el) { spyTargets.push(el); }
  });

  var lastSpyClickId = '';
  var lastSpyClickAt = 0;
  var SPY_CLICK_WINDOW = 900;
  var spyTicking = false;

  /* aria-current 同时只保留一个：无小节时在 1.5 章节项，有小节时移到该小节 */
  function paintSpy(activeId) {
    if (chapterLink) {
      if (activeId) {
        chapterLink.removeAttribute('aria-current');
      } else {
        chapterLink.setAttribute('aria-current', 'true');
      }
    }
    spyLinks.forEach(function (link) {
      var on = link.getAttribute('data-spy') === activeId;
      link.classList.toggle('is-active', on);
      if (on) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function updateSpy() {
    if (!spyTargets.length) { return; }
    /* 阅读线：顶部条下方约 88px（总高 144px）。章节标题越过这条线才点亮，
       既不会在页首误亮，也让页面末尾两个贴底小节有一段可点亮区间。 */
    var offset = (header ? header.offsetHeight : 56) + 88;
    var activeId = '';

    for (var i = 0; i < spyTargets.length; i++) {
      if (spyTargets[i].getBoundingClientRect().top - offset <= 0) {
        activeId = spyTargets[i].id;
      }
    }

    var scrollBottom = window.pageYOffset + window.innerHeight;
    if (scrollBottom >= document.documentElement.scrollHeight - 4) {
      activeId = spyTargets[spyTargets.length - 1].id;
    }

    /* 刚点过某个小节：在抑制期内以点击项为准，避免平滑滚动途中闪跳 */
    if (Date.now() - lastSpyClickAt < SPY_CLICK_WINDOW && lastSpyClickId) {
      activeId = lastSpyClickId;
    }

    paintSpy(activeId);
  }

  function onSpyScroll() {
    if (spyTicking) { return; }
    spyTicking = true;
    window.requestAnimationFrame(function () {
      spyTicking = false;
      updateSpy();
    });
  }

  spyLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      lastSpyClickId = link.getAttribute('data-spy') || '';
      lastSpyClickAt = Date.now();
      paintSpy(lastSpyClickId);
    });
  });

  /* 点当前章节项回章首：立刻把 aria-current 收回章节项（随后 scrollspy 继续接管） */
  if (chapterLink) {
    chapterLink.addEventListener('click', function () {
      lastSpyClickId = '';
      lastSpyClickAt = 0;
      spyLinks.forEach(function (link) {
        link.classList.remove('is-active');
        link.removeAttribute('aria-current');
      });
      chapterLink.setAttribute('aria-current', 'true');
    });
  }

  /* ==================== 六、吸顶偏移随顶部条高度同步 ==================== */
  function syncStickyOffset() {
    var h = header ? header.offsetHeight : 56;
    document.documentElement.style.setProperty('--sticky-offset', (h + 8) + 'px');
  }

  window.addEventListener('resize', function () {
    syncStickyOffset();
    if (!isMobile() && sidebarOpen()) { setSidebar(false, false); }
  });

  window.addEventListener('scroll', onSpyScroll, { passive: true });
  window.addEventListener('load', function () {
    syncStickyOffset();
    updateSpy();
  });

  /* ==================== 七、初始化 ==================== */
  syncStickyOffset();
  updateSpy();
})();
