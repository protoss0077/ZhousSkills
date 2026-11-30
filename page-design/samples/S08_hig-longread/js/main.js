/* ==========================================================================
   S08 · hig-longread —— 长文阅读页
   真实实现的交互：目录跳转 + scrollspy、字号三档切换、阅读进度（进度条 + 百分比 +
                  剩余分钟）、回到顶部、目录折叠/展开、统一伪交互提示层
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
  var byId = function (id) { return document.getElementById(id); };

  var articleBody = $('[data-reading]');
  var layout = byId('layout');
  var tocPanel = byId('toc-panel');
  var tocBtn = byId('btn-toc');
  var progressBar = byId('progress-bar');
  var progressPercent = byId('progress-percent');
  var remainingMinutes = byId('remaining-minutes');
  var topBtn = byId('btn-top');

  /* ==================== 一、字数与阅读时长（按正文实际字数计算） ==================== */
  var totalWords = 0;
  var totalMinutes = 1;

  function countWords() {
    if (!articleBody) { return; }
    var text = String(articleBody.innerText || articleBody.textContent || '');
    totalWords = text.replace(/\s+/g, '').length;
    totalMinutes = Math.max(1, Math.round(totalWords / 400));
    var wordEl = byId('word-count');
    var minEl = byId('read-minutes');
    if (wordEl) { wordEl.textContent = totalWords.toLocaleString('zh-CN'); }
    if (minEl) { minEl.textContent = String(totalMinutes); }
  }

  /* ==================== 二、阅读进度 ==================== */
  function scrollProgress() {
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    if (max <= 0) { return 0; }
    var ratio = Math.min(1, Math.max(0, window.scrollY / max));
    return ratio;
  }

  var progressTicking = false;
  function updateProgress() {
    var ratio = scrollProgress();
    var pct = Math.round(ratio * 100);
    if (progressBar) { progressBar.style.width = pct + '%'; }
    if (progressPercent) { progressPercent.textContent = pct + '%'; }
    if (remainingMinutes) {
      remainingMinutes.textContent = String(Math.max(0, Math.ceil(totalMinutes * (1 - ratio))));
    }
    if (topBtn) { topBtn.hidden = window.scrollY <= 600; }
  }

  function onScroll() {
    if (progressTicking) { return; }
    progressTicking = true;
    window.requestAnimationFrame(function () {
      progressTicking = false;
      updateProgress();
      updateSpy();
    });
  }

  /* ==================== 三、回到顶部 ==================== */
  if (topBtn) {
    topBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      var first = byId('main-content');
      if (first) { first.focus({ preventScroll: true }); }
    });
  }

  /* ==================== 四、字号三档 ==================== */
  var fontBtns = Array.prototype.slice.call(document.querySelectorAll('[data-font-size]'));
  function setFont(size) {
    document.documentElement.setAttribute('data-font', size);
    fontBtns.forEach(function (btn) {
      var on = btn.getAttribute('data-font-size') === size;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  fontBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setFont(btn.getAttribute('data-font-size'));
    });
  });
  setFont('default');

  /* ==================== 五、目录折叠 ==================== */
  var narrowQuery = window.matchMedia('(max-width: 1200px)');

  function setTocOpen(open) {
    if (!tocPanel || !tocBtn) { return; }
    tocPanel.hidden = !open;
    tocBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (layout) { layout.setAttribute('data-toc', open ? 'shown' : 'hidden'); }
  }

  if (tocBtn) {
    tocBtn.addEventListener('click', function () {
      setTocOpen(tocPanel.hidden);
    });
  }

  var lastNarrow = null;
  function syncTocForWidth() {
    var narrow = narrowQuery.matches;
    if (narrow === lastNarrow) { return; }
    lastNarrow = narrow;
    setTocOpen(!narrow); // 宽屏默认展开，窄屏默认收起
  }

  if (narrowQuery.addEventListener) {
    narrowQuery.addEventListener('change', syncTocForWidth);
  } else if (narrowQuery.addListener) {
    narrowQuery.addListener(syncTocForWidth);
  }
  syncTocForWidth();

  /* ==================== 六、目录 scrollspy ==================== */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc__link'));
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
    var offset = 96; // 顶栏 60 + 呼吸余量
    var pos = window.scrollY + offset;
    var current = spyTargets[0];
    spyTargets.forEach(function (target) {
      var top = target.getBoundingClientRect().top + window.scrollY;
      if (top <= pos) { current = target; }
    });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      current = spyTargets[spyTargets.length - 1];
    }
    setActiveSpy('#' + current.id);
  }

  tocLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      setActiveSpy(link.getAttribute('href'));
      suppressUntil = Date.now() + 900;
    });
  });

  /* ==================== 七、伪交互提示层 ==================== */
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
    if (lastFocus && document.contains(lastFocus)) { lastFocus.focus(); }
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
    if (!modal || modal.hidden) { return; }
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
    if (e.key === 'Tab') {
      var focusables = modal.querySelectorAll('button, [href]');
      var list = Array.prototype.filter.call(focusables, function (node) {
        return !node.disabled && !node.closest('svg') && node.getClientRects().length > 0;
      });
      if (list.length === 0) { return; }
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ==================== 启动 ==================== */
  countWords();
  updateProgress();
  updateSpy();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () {
    updateProgress();
    updateSpy();
  });
  window.addEventListener('load', function () {
    countWords();
    updateProgress();
    updateSpy();
  });
})();
