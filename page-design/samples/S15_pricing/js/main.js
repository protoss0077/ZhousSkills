/* ==========================================================================
   S15 · arco-pricing —— 方案对比 / 定价表
   真实交互：定价周期切换、仅看差异、客户评价轮播、FAQ 展开收起
   需要后端/跳转的动作：统一走「样板页面，功能未实现」提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ---------------- 定价数据（直接读取卡片的 data-monthly，单一数据源） ---------------- */
  var PLANS = Array.prototype.map.call(
    document.querySelectorAll('[data-plan][data-monthly]'),
    function (card) {
      return {
        id: card.getAttribute('data-plan'),
        monthly: Number(card.getAttribute('data-monthly'))
      };
    }
  );

  var ANNUAL_RATE = 0.8;   // 年付 8 折：年付金额 = 月付 × 12 × 0.8，四舍五入到元

  var state = {
    billing: 'monthly',
    quote: 0
  };

  var el = {
    topbar: $('.topbar'),
    billingBtns: $$('[data-plan-toggle]'),
    billingHint: $('#billing-hint'),
    diffOnly: $('#diff-only'),
    table: $('#cmp-table'),
    quoteText: $('#quote-text'),
    quoteAuthor: $('#quote-author'),
    quoteRole: $('#quote-role'),
    quoteIndex: $('#quote-index'),
    dots: $$('[data-carousel-dot]'),
    prev: $('[data-carousel-prev]'),
    next: $('[data-carousel-next]'),
    modal: $('#modal'),
    modalDesc: $('#modal-desc'),
    modalOk: $('#modal-ok')
  };

  /* ---------------- 工具 ---------------- */
  function priceText(value) {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function planCard(id) {
    return document.querySelector('[data-plan="' + id + '"]');
  }

  function annualTotal(monthly) {
    return Math.round(monthly * 12 * ANNUAL_RATE);
  }

  /* ---------------- 定价周期切换 ---------------- */
  function renderBilling() {
    var isAnnual = state.billing === 'annual';

    el.billingBtns.forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-plan-toggle') === state.billing ? 'true' : 'false');
    });

    PLANS.forEach(function (plan) {
      var card = planCard(plan.id);
      if (!card) { return; }
      var total = annualTotal(plan.monthly);
      var saved = plan.monthly * 12 - total;
      var perMonth = Math.round(total / 12);

      card.querySelector('[data-price]').textContent = priceText(isAnnual ? total : plan.monthly);
      card.querySelector('[data-price-unit]').textContent = isAnnual ? '元/年' : '元/月';
      card.querySelector('[data-price-note]').textContent = isAnnual
        ? '较月付省 ¥' + priceText(saved)
        : '按月扣款，可随时取消';
      card.querySelector('[data-permonth]').textContent = isAnnual
        ? '折合 ¥' + perMonth + '/月，一次付清 12 个月'
        : '每次结算 1 个月';
    });

    el.billingHint.innerHTML = isAnnual
      ? '当前按<b>年付</b>结算：一次付清 12 个月，三档分别省 ¥238 / ¥718 / ¥2,158。'
      : '当前按<b>月付</b>结算：每月扣款，可随时取消。';
  }

  el.billingBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = btn.getAttribute('data-plan-toggle');
      if (state.billing === next) { return; }
      state.billing = next;
      renderBilling();
    });
  });

  /* ---------------- 仅看差异 ---------------- */
  function renderDiffOnly() {
    var onlyDiff = !!(el.diffOnly && el.diffOnly.checked);
    $$('#cmp-table tbody tr').forEach(function (row) {
      row.hidden = onlyDiff && row.getAttribute('data-same') === 'true';
    });
  }

  if (el.diffOnly) {
    el.diffOnly.addEventListener('change', renderDiffOnly);
  }

  /* ---------------- 客户评价轮播 ---------------- */
  var QUOTES = [
    {
      text: '把 6 个事业部的周报从 3 天压到 2 小时，团队版的价格几乎可以忽略。',
      author: '陈思远',
      role: 'Zhous 数据平台负责人'
    },
    {
      text: '权限和审批流是我们选它的主要原因，上线两周就通过了内控评审。',
      author: '林雨桐',
      role: 'Zhous 财务共享中心'
    },
    {
      text: '私有化部署后数据不出内网，SLA 也写进了合同，采购流程一次过。',
      author: '周牧之',
      role: 'Zhous 智算一体机'
    }
  ];

  function renderQuote() {
    var quote = QUOTES[state.quote];
    el.quoteText.textContent = quote.text;
    el.quoteAuthor.textContent = quote.author;
    el.quoteRole.textContent = quote.role;
    el.quoteIndex.textContent = (state.quote + 1) + ' / ' + QUOTES.length;
    el.dots.forEach(function (dot, index) {
      var on = index === state.quote;
      dot.classList.toggle('is-active', on);
      dot.setAttribute('aria-current', on ? 'true' : 'false');
    });
  }

  function moveQuote(step) {
    state.quote = (state.quote + step + QUOTES.length) % QUOTES.length;
    renderQuote();
  }

  el.prev.addEventListener('click', function () { moveQuote(-1); });
  el.next.addEventListener('click', function () { moveQuote(1); });
  el.dots.forEach(function (dot) {
    dot.addEventListener('click', function () {
      state.quote = Number(dot.getAttribute('data-carousel-dot'));
      renderQuote();
    });
  });

  /* ---------------- FAQ 展开收起 ---------------- */
  $$('.faq__btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var panel = document.getElementById(btn.getAttribute('aria-controls'));
      if (!panel) { return; }
      var expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      panel.hidden = expanded;
    });
  });

  /* ---------------- 伪交互提示层 ---------------- */
  var lastFocus = null;

  function openModal(label) {
    lastFocus = document.activeElement;
    el.modalDesc.textContent = '「' + label + '」需要接入真实业务逻辑，本样板仅演示界面与交互。';
    el.modal.hidden = false;
    el.modalOk.focus();
  }

  function closeModal() {
    if (el.modal.hidden) { return; }
    el.modal.hidden = true;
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
    if (e.target.closest('[data-modal-close]')) {
      closeModal();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (el.modal.hidden) { return; }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key !== 'Tab') { return; }
    var focusables = el.modal.querySelectorAll('button, [href], input, select, textarea');
    var list = Array.prototype.filter.call(focusables, function (node) {
      return !node.disabled && !node.closest('svg') && node.getClientRects().length > 0;
    });
    if (!list.length) { return; }
    var first = list[0];
    var last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------------- 吸顶高度动态同步（锚点/跳过链接净空） ---------------- */
  function syncStickyOffset() {
    var h = el.topbar ? el.topbar.offsetHeight : 0;
    document.documentElement.style.setProperty('--sticky-offset', (h + 8) + 'px');
  }

  window.addEventListener('resize', syncStickyOffset);

  /* ---------------- 启动 ---------------- */
  syncStickyOffset();
  renderBilling();
  renderQuote();
  renderDiffOnly();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncStickyOffset).catch(function () {});
  }
})();
