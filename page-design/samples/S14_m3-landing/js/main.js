/* ==========================================================================
   S14 · m3-landing —— Zhous · 指标平台（落地页）
   真实实现的交互：产品演示 Tab 切换、定价周期切换（价格同公式重算）、
                  客户评价轮播、FAQ 折叠、页面导航锚点 + scrollspy、统一提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var byId = function (id) { return document.getElementById(id); };

  /* ==================== 一、产品演示 Tab ==================== */
  $$('.mock__tabs').forEach(function (wrap) {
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
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activate(i, false); });
    });

    wrap.addEventListener('keydown', function (e) {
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

  /* ==================== 二、定价周期切换 ==================== */
  // 年付 = 月付 × 12 × 0.8（四舍五入到元）；年省 = 月付 × 12 − 年付
  var ANNUAL_DISCOUNT = 0.8;
  var planCards = $$('[data-plan][data-monthly]');
  var planToggles = $$('[data-plan-toggle]');
  var billing = { cycle: 'monthly' };

  function annualPrice(monthly) { return Math.round(monthly * 12 * ANNUAL_DISCOUNT); }
  function savingOf(monthly) { return monthly * 12 - annualPrice(monthly); }

  function renderBilling() {
    planCards.forEach(function (card) {
      var monthly = Number(card.getAttribute('data-monthly'));
      var priceEl = card.querySelector('[data-price]');
      var unitEl = card.querySelector('[data-price-unit]');
      var noteEl = card.querySelector('[data-price-note]');
      if (!priceEl || !unitEl || !noteEl) { return; }
      var annual = annualPrice(monthly);
      var saving = savingOf(monthly);
      if (billing.cycle === 'annual') {
        priceEl.textContent = annual.toLocaleString('zh-CN');
        unitEl.textContent = '/年';
        noteEl.textContent = '约 ¥' + Math.round(annual / 12).toLocaleString('zh-CN') + '/月（年省 ¥' + saving.toLocaleString('zh-CN') + '）';
      } else {
        priceEl.textContent = String(monthly);
        unitEl.textContent = '/月';
        noteEl.textContent = '年付 ¥' + annual.toLocaleString('zh-CN') + '/年（年省 ¥' + saving.toLocaleString('zh-CN') + '）';
      }
    });
    planToggles.forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-plan-toggle') === billing.cycle ? 'true' : 'false');
    });
  }

  planToggles.forEach(function (btn) {
    btn.addEventListener('click', function () {
      billing.cycle = btn.getAttribute('data-plan-toggle');
      renderBilling();
    });
  });

  /* ==================== 三、客户评价轮播 ==================== */
  var QUOTES = [
    { text: '口径统一之后，每周的经营会从三小时缩短到四十分钟，讨论终于回到业务本身。', author: '— Zhous · 数据负责人' },
    { text: '指标评审流程把业务和数据的分歧摆到桌面上，反而更容易达成一致。', author: '— Zhous · 数据治理负责人' },
    { text: '从试点到全公司推广只用了六周，学习成本比预期低很多。', author: '— Zhous · 数字化总监' }
  ];
  var quoteIndex = 0;
  var quoteText = byId('quote-text');
  var quoteAuthor = byId('quote-author');
  var quoteIndexEl = byId('quote-index');
  var carouselDots = $$('[data-carousel-dot]');

  function renderQuote() {
    var quote = QUOTES[quoteIndex];
    if (!quote) { return; }
    if (quoteText) { quoteText.textContent = quote.text; }
    if (quoteAuthor) { quoteAuthor.textContent = quote.author; }
    if (quoteIndexEl) { quoteIndexEl.textContent = String(quoteIndex + 1); }
    carouselDots.forEach(function (dot) {
      var on = Number(dot.getAttribute('data-index')) === quoteIndex;
      dot.setAttribute('aria-current', on ? 'true' : 'false');
    });
  }

  function stepQuote(delta) {
    quoteIndex = (quoteIndex + delta + QUOTES.length) % QUOTES.length;
    renderQuote();
  }

  var prevBtn = $('[data-carousel-prev]');
  var nextBtn = $('[data-carousel-next]');
  if (prevBtn) { prevBtn.addEventListener('click', function () { stepQuote(-1); }); }
  if (nextBtn) { nextBtn.addEventListener('click', function () { stepQuote(1); }); }
  carouselDots.forEach(function (dot) {
    dot.addEventListener('click', function () {
      quoteIndex = Number(dot.getAttribute('data-index')) || 0;
      renderQuote();
    });
  });

  /* ==================== 四、FAQ 折叠 ==================== */
  $$('.faq__toggle').forEach(function (toggle) {
    toggle.addEventListener('click', function () {
      var panel = document.getElementById(toggle.getAttribute('aria-controls'));
      if (!panel) { return; }
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', open ? 'false' : 'true');
      panel.hidden = open;
    });
  });

  /* ==================== 五、页面导航锚点 + scrollspy ==================== */
  var navLinks = $$('.nav__link');
  var navTargets = navLinks.map(function (link) {
    return document.getElementById(link.getAttribute('href').slice(1));
  }).filter(Boolean);
  var suppressUntil = 0;

  function setActiveNav(hash) {
    navLinks.forEach(function (link) {
      var on = link.getAttribute('href') === hash;
      link.classList.toggle('is-active', on);
      if (on) { link.setAttribute('aria-current', 'true'); }
      else { link.removeAttribute('aria-current'); }
    });
  }

  function headerOffset() {
    var header = $('.site-header');
    return (header ? header.offsetHeight : 64) + 20;
  }

  function updateSpy() {
    if (Date.now() < suppressUntil || navTargets.length === 0) { return; }
    var offset = headerOffset();
    var pos = window.scrollY + offset;
    var current = null;
    navTargets.forEach(function (target) {
      var top = target.getBoundingClientRect().top + window.scrollY;
      if (top <= pos) { current = target; }
    });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      current = navTargets[navTargets.length - 1];
    }
    if (current) { setActiveNav('#' + current.id); }
    else { setActiveNav(''); }
  }

  navLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      setActiveNav(link.getAttribute('href'));
      suppressUntil = Date.now() + 900;
    });
  });

  /* ==================== 六、伪交互提示层 ==================== */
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
      var list = Array.prototype.filter.call(
        modal.querySelectorAll('button, [href]'),
        function (node) { return !node.disabled && !node.closest('svg') && node.getClientRects().length > 0; });
      if (list.length === 0) { return; }
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ==================== 吸顶栈高度动态同步（通-3） ==================== */
  (function syncStickyOffset() {
    function sync() {
      var header = document.querySelector('.site-header');
      if (!header) { return; }
      document.documentElement.style.setProperty('--sticky-offset', (header.offsetHeight + 16) + 'px');
    }
    window.addEventListener('resize', sync);
    sync();
  })();

  /* ==================== 启动 ==================== */
  renderBilling();
  renderQuote();
  updateSpy();

  var spyTicking = false;
  window.addEventListener('scroll', function () {
    if (spyTicking) { return; }
    spyTicking = true;
    window.requestAnimationFrame(function () { spyTicking = false; updateSpy(); });
  }, { passive: true });
  window.addEventListener('resize', updateSpy);
})();
