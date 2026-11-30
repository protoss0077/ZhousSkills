/* ==========================================================================
   S28 · python-org-home —— 交互脚本
   真实实现：Hero 轮播（箭头 / 圆点 / 键盘 / 6 秒自动播放 / 悬停暂停 /
             暂停按钮 / 页面切后台停表）、汉堡菜单开合、搜索框空提交校验、
             关闭提示条
   需要后端或页面跳转的动作：统一走底部提示条「样板页面，功能未实现」
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var AUTOPLAY_MS = 6000;

  /* 代码块只在真的能横滑时才显示文字提示 + 右缘渐变（tasks §7.4 / 红线 32） */
  function syncCodeHints() {
    var slideList = $$('.slide');
    for (var i = 0; i < slideList.length; i++) {
      var slide = slideList[i];
      if (slide.hidden) { continue; }
      var box = slide.querySelector('.slide__code');
      var hint = slide.querySelector('.code-hint');
      if (!box || !hint) { continue; }
      var scrollable = box.scrollWidth > box.clientWidth + 1;
      hint.hidden = !scrollable;
      box.classList.toggle('is-scrollable', scrollable);
    }
  }

  /* ==================== 一、统一提示条 ==================== */
  var toast = $('#toast');
  var toastDesc = $('#toast-desc');
  var toastClose = $('#toast-close');
  var toastTimer = null;

  function hideToast() {
    window.clearTimeout(toastTimer);
    toastTimer = null;
    if (!toast) { return; }
    toast.hidden = true;
  }

  function showToast(detail) {
    if (!toast) { return; }
    if (toastDesc) { toastDesc.textContent = detail || ''; }
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, 6000);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && toast && !toast.hidden) { hideToast(); }
  });

  if (toastClose) {
    toastClose.addEventListener('click', function () {
      hideToast();
    });
  }

  /* ==================== 二、Hero 轮播 ==================== */
  var carousel = $('#hero-carousel');
  var slides = $$('.slide');
  var dots = $$('.carousel__dot');
  var prevBtn = $('#carousel-prev');
  var nextBtn = $('#carousel-next');
  var pauseBtn = $('#carousel-pause');
  var pauseIcon = pauseBtn ? pauseBtn.querySelector('.carousel__pause-icon') : null;
  var playIcon = pauseBtn ? pauseBtn.querySelector('.carousel__play-icon') : null;

  if (carousel && slides.length) {
    var state = {
      index: 0,
      paused: false,        /* 用户按了暂停 */
      hovered: false,       /* 鼠标停在 Hero 上 */
      focusInContent: false,/* 焦点在 slide 内容（CTA/正文/代码）上：不把焦点所在内容换走；
                              焦点在轮播控件（圆点/箭头/暂停）上不算，控件获焦不阻止自动播放 */
      docHidden: false,
      timer: null
    };

    function stopTimer() {
      if (state.timer !== null) {
        window.clearInterval(state.timer);
        state.timer = null;
      }
    }

    function canAutoPlay() {
      return !state.paused && !state.hovered && !state.focusInContent && !state.docHidden;
    }

    /* 每次手动操作都重新起表，避免「刚点完立刻跳走」 */
    function restartTimer() {
      stopTimer();
      if (!canAutoPlay()) { return; }
      state.timer = window.setInterval(function () {
        go(state.index + 1);
      }, AUTOPLAY_MS);
    }

    function go(index, focusDot) {
      var count = slides.length;
      var next = ((index % count) + count) % count;
      state.index = next;

      var prevActive = document.activeElement;
      var focusedDotIndex = -1;
      dots.forEach(function (dot, i) { if (dot === prevActive) { focusedDotIndex = i; } });

      slides.forEach(function (slide, i) {
        var active = i === next;
        slide.hidden = !active;
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
      });

      dots.forEach(function (dot, i) {
        var active = i === next;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-selected', active ? 'true' : 'false');
        dot.tabIndex = active ? 0 : -1;
      });

      /* 自动切换时若焦点停在某个圆点上，把焦点跟到新当前圆点，
         避免焦点落在 tabindex=-1 的元素上；点圆点本身不需要搬 */
      if ((focusDot || (focusedDotIndex !== -1 && focusedDotIndex !== next)) && dots[next]) {
        dots[next].focus();
      }

      syncCodeHints();
      restartTimer();
    }

    dots.forEach(function (dot, i) {
      dot.addEventListener('click', function () {
        go(i, false);
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', function () { go(state.index - 1); });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () { go(state.index + 1); });
    }

    /* 键盘左右箭头：焦点落在 Hero 内任意位置时生效 */
    carousel.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') { return; }
      if (e.altKey || e.ctrlKey || e.metaKey) { return; }
      e.preventDefault();
      var target = e.target;
      var fromDot = target && target.classList && target.classList.contains('carousel__dot');
      go(state.index + (e.key === 'ArrowRight' ? 1 : -1), fromDot);
    });

    /* 悬停暂停，移出恢复 */
    carousel.addEventListener('mouseenter', function () {
      state.hovered = true;
      stopTimer();
    });
    carousel.addEventListener('mouseleave', function () {
      state.hovered = false;
      restartTimer();
    });

    /* 只有「焦点在 slide 内容上」才停表（防止把焦点所在内容换走）；
       焦点在圆点 / 箭头 / 暂停这些轮播控件上时不停表 */
    function focusInSlideContent() {
      var active = document.activeElement;
      if (!active || !carousel.contains(active)) { return false; }
      if (active.closest && active.closest('.carousel__controls')) { return false; }
      return true;
    }

    function updateFocusPause() {
      var inContent = focusInSlideContent();
      if (inContent === state.focusInContent) { return; }
      state.focusInContent = inContent;
      if (inContent) {
        stopTimer();
      } else {
        restartTimer();
      }
    }

    carousel.addEventListener('focusin', updateFocusPause);
    carousel.addEventListener('focusout', function () {
      window.setTimeout(updateFocusPause, 0);
    });

    /* 暂停 / 播放按钮，aria-pressed 同步 */
    function renderPause() {
      if (!pauseBtn) { return; }
      pauseBtn.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
      pauseBtn.setAttribute('aria-label', state.paused ? '播放自动播放' : '暂停自动播放');
      if (pauseIcon) { pauseIcon.hidden = state.paused; }
      if (playIcon) { playIcon.hidden = !state.paused; }
    }

    if (pauseBtn) {
      pauseBtn.addEventListener('click', function () {
        state.paused = !state.paused;
        renderPause();
        /* 显式点「播放」= 用户此刻要它动：清掉当前的 hover 暂停，立即起表 */
        if (!state.paused) { state.hovered = false; }
        restartTimer();
      });
    }

    /* 页面切到后台停表，回来再起表；只有真正的显隐变化才动表，
       避免重复事件把 6 秒倒计时重置 */
    document.addEventListener('visibilitychange', function () {
      var hidden = document.hidden;
      if (hidden === state.docHidden) { return; }
      state.docHidden = hidden;
      if (hidden) {
        stopTimer();
      } else {
        restartTimer();
      }
    });

    renderPause();
    go(0, false);

    window.addEventListener('resize', function () { syncCodeHints(); });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncCodeHints).catch(function () {});
    }
  }

  /* ==================== 三、汉堡菜单 ==================== */
  var menuToggle = $('#menu-toggle');
  var menuPanel = $('#mobile-menu');
  var menuScrim = $('#menu-scrim');
  var menuOpenIcon = menuToggle ? menuToggle.querySelector('.menu-toggle__open') : null;
  var menuCloseIcon = menuToggle ? menuToggle.querySelector('.menu-toggle__close') : null;

  function menuIsOpen() {
    return !!menuPanel && !menuPanel.hidden;
  }

  function openMenu() {
    if (!menuPanel || !menuToggle) { return; }
    menuPanel.hidden = false;
    if (menuScrim) { menuScrim.hidden = false; }
    menuToggle.setAttribute('aria-expanded', 'true');
    menuToggle.setAttribute('aria-label', '关闭导航菜单');
    if (menuOpenIcon) { menuOpenIcon.hidden = true; }
    if (menuCloseIcon) { menuCloseIcon.hidden = false; }
    var first = menuPanel.querySelector('.mobile-menu__link');
    if (first) { first.focus(); }
  }

  function closeMenu(restoreFocus) {
    if (!menuPanel || !menuToggle) { return; }
    menuPanel.hidden = true;
    if (menuScrim) { menuScrim.hidden = true; }
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', '打开导航菜单');
    if (menuOpenIcon) { menuOpenIcon.hidden = false; }
    if (menuCloseIcon) { menuCloseIcon.hidden = true; }
    if (restoreFocus !== false) { menuToggle.focus(); }
  }

  if (menuToggle) {
    menuToggle.addEventListener('click', function () {
      if (menuIsOpen()) { closeMenu(true); } else { openMenu(); }
    });
  }
  if (menuScrim) {
    menuScrim.addEventListener('click', function () { closeMenu(true); });
  }
  /* 菜单打开时把焦点圈在面板里：Tab / Shift+Tab 首尾循环，Esc 关闭 */
  function menuFocusables() {
    if (!menuPanel) { return []; }
    var nodes = menuPanel.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(nodes, function (el) {
      return el.tabIndex !== -1 && el.offsetParent !== null;
    });
  }

  document.addEventListener('keydown', function (e) {
    if (!menuIsOpen()) { return; }
    if (e.key === 'Escape') { closeMenu(true); return; }
    if (e.key !== 'Tab') { return; }
    var items = menuFocusables();
    if (!items.length) { return; }
    var first = items[0];
    var last = items[items.length - 1];
    var active = document.activeElement;
    var inside = menuPanel.contains(active);
    if (e.shiftKey) {
      if (!inside || active === first) {
        e.preventDefault();
        last.focus();
      }
    } else if (!inside || active === last) {
      e.preventDefault();
      first.focus();
    }
  });
  window.addEventListener('resize', function () {
    if (menuIsOpen() && window.innerWidth > 1024) { closeMenu(false); }
  });

  /* ==================== 四、搜索框校验 ==================== */
  var searchForm = $('#site-search');
  var searchInput = $('#q');
  var searchError = $('#search-error');

  function showSearchError() {
    if (!searchForm || !searchInput) { return; }
    searchForm.classList.add('is-error');
    if (searchError) { searchError.hidden = false; }
    searchInput.setAttribute('aria-invalid', 'true');
    searchInput.focus();
  }

  function hideSearchError() {
    if (!searchForm || !searchInput) { return; }
    searchForm.classList.remove('is-error');
    if (searchError) { searchError.hidden = true; }
    searchInput.removeAttribute('aria-invalid');
  }

  if (searchForm && searchInput) {
    searchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var value = searchInput.value.trim();
      if (!value) {
        showSearchError();
        return;
      }
      hideSearchError();
      showToast('搜索关键词「' + value + '」：示意交互，本样板不跳转到搜索结果页。');
    });
    searchInput.addEventListener('input', function () {
      if (searchForm.classList.contains('is-error')) { hideSearchError(); }
    });
  }

  /* ==================== 五、伪交互统一处理 ==================== */
  document.addEventListener('click', function (e) {
    var target = e.target.closest ? e.target.closest('[data-pseudo]') : null;
    if (!target) { return; }
    e.preventDefault();
    var label = target.getAttribute('data-pseudo') || '该链接';
    showToast('「' + label + '」需要真实的页面跳转或后端接口，本样板只演示界面与交互。');
    if (target.closest && target.closest('.mobile-menu')) { closeMenu(true); }
  });
})();
