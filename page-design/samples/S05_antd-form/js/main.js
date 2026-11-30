/* ==========================================================================
   S05 · antd-form —— 新建客户服务申请
   真实实现的交互：失焦校验、输入时纠正、必填进度、提交前校验 + 错误汇总、
                  高级设置展开、费用实时预览、分组锚点 + scrollspy、重置、伪交互提示层
   ========================================================================== */
(function () {
  'use strict';

  var form = document.getElementById('applicant-form');
  if (!form) { return; }

  /* ---------------- 字段取值 ---------------- */
  function val(id) {
    var el = document.getElementById(id);
    return el ? String(el.value) : '';
  }
  function checkedValue(name) {
    var el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : '';
  }
  function checkedCount(name) {
    return form.querySelectorAll('input[name="' + name + '"]:checked').length;
  }
  function wrapOf(key) { return form.querySelector('[data-field="' + key + '"]'); }

  /* 汇总链接 / 聚焦时要用到"该字段的第一个控件" */
  var FIELD_CONTROL = {
    'level': '#level-standard',
    'products': '#product-1',
    'confirm': '#confirm',
    'billing': '#billing-yearly'
  };
  function controlOf(key) {
    return document.querySelector(FIELD_CONTROL[key] || ('#' + key));
  }

  /* ---------------- 校验规则 ---------------- */
  var REQUIRED = [
    { key: 'customer-name', label: '客户名称', check: function () {
      return val('customer-name').trim().length >= 2 ? '' : '请填写客户名称（至少 2 个字）';
    } },
    { key: 'credit-code', label: '统一社会信用代码', check: function () {
      var v = val('credit-code').trim().toUpperCase();
      return /^[0-9A-HJ-NPQRTUWXY]{18}$/.test(v) ? '' : '请填写 18 位统一社会信用代码（不含 I、O、S、V、Z）';
    } },
    { key: 'industry', label: '所属行业', check: function () {
      return val('industry') ? '' : '请选择所属行业';
    } },
    { key: 'level', label: '客户等级', check: function () {
      return checkedValue('level') ? '' : '请选择客户等级';
    } },
    { key: 'contact-name', label: '联系人姓名', check: function () {
      return val('contact-name').trim() ? '' : '请填写联系人姓名';
    } },
    { key: 'contact-phone', label: '手机号', check: function () {
      return /^1[3-9]\d{9}$/.test(val('contact-phone').trim()) ? '' : '请填写 11 位手机号，如 13801234567';
    } },
    { key: 'contact-email', label: '邮箱', check: function () {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('contact-email').trim()) ? '' : '请填写有效邮箱地址';
    } },
    { key: 'products', label: '开通产品', check: function () {
      return checkedCount('products') > 0 ? '' : '请至少选择 1 个开通产品';
    } },
    { key: 'region', label: '服务区域', check: function () {
      return val('region') ? '' : '请选择服务区域';
    } },
    { key: 'seats', label: '预计坐席数', check: function () {
      var raw = val('seats');
      var n = Number(raw);
      return (raw !== '' && n >= 10 && n <= 5000) ? '' : '预计坐席数需在 10–5000 之间';
    } },
    { key: 'start-date', label: '服务开始日期', check: function () {
      return val('start-date') ? '' : '请选择服务开始日期';
    } },
    { key: 'contract-no', label: '合同编号', check: function () {
      return /^HT-\d{4}-\d{4}$/.test(val('contract-no').trim()) ? '' : '合同编号格式应为 HT-年份-4 位序号，如 HT-2026-0518';
    } },
    { key: 'amount', label: '合同金额', check: function () {
      var raw = val('amount');
      return (raw !== '' && Number(raw) > 0) ? '' : '请填写大于 0 的合同金额';
    } },
    { key: 'billing', label: '计费方式', check: function () {
      return checkedValue('billing') ? '' : '请选择计费方式';
    } },
    { key: 'confirm', label: '授权确认', check: function () {
      var el = document.getElementById('confirm');
      return el && el.checked ? '' : '请确认客户授权材料齐全';
    } }
  ];

  var OPTIONAL = [
    { key: 'discount', label: '折扣', check: function () {
      var raw = val('discount');
      if (raw === '') { return ''; }
      var n = Number(raw);
      return (n >= 0 && n <= 100) ? '' : '折扣需在 0–100 之间';
    } }
  ];

  /* ---------------- 错误展示 ---------------- */
  function setError(key, msg) {
    var wrap = wrapOf(key);
    if (!wrap) { return; }
    wrap.classList.add('is-error');
    var err = wrap.querySelector('.field__error');
    if (err) { err.textContent = msg; err.hidden = false; }
    Array.prototype.forEach.call(wrap.querySelectorAll('input, select, textarea'), function (el) {
      el.setAttribute('aria-invalid', 'true');
      if (err && err.id) {
        var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        if (ids.indexOf(err.id) === -1) { ids.push(err.id); }
        el.setAttribute('aria-describedby', ids.join(' '));
      }
    });
  }

  function clearError(key) {
    var wrap = wrapOf(key);
    if (!wrap) { return; }
    wrap.classList.remove('is-error');
    var err = wrap.querySelector('.field__error');
    if (err) { err.textContent = ''; err.hidden = true; }
    Array.prototype.forEach.call(wrap.querySelectorAll('input, select, textarea'), function (el) {
      el.removeAttribute('aria-invalid');
      if (err && err.id) {
        var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
          .filter(function (x) { return x !== err.id; });
        if (ids.length) { el.setAttribute('aria-describedby', ids.join(' ')); }
        else { el.removeAttribute('aria-describedby'); }
      }
    });
  }

  function validateOne(rule) {
    var msg = rule.check();
    if (msg) { setError(rule.key, msg); return msg; }
    clearError(rule.key);
    return '';
  }

  function validateAll() {
    var errors = [];
    REQUIRED.concat(OPTIONAL).forEach(function (rule) {
      var msg = validateOne(rule);
      if (msg) { errors.push({ key: rule.key, label: rule.label, msg: msg }); }
    });
    return errors;
  }

  /* ---------------- 错误汇总 ---------------- */
  var summary = document.getElementById('error-summary');
  var summaryList = document.getElementById('error-list');
  var summaryCount = document.getElementById('error-count');

  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function showSummary(errors) {
    summaryCount.textContent = String(errors.length);
    summaryList.innerHTML = errors.map(function (e) {
      var ctrl = controlOf(e.key);
      var id = ctrl ? ctrl.id : e.key;
      return '<li><a href="#' + id + '">' + esc(e.label) + '：' + esc(e.msg) + '</a></li>';
    }).join('');
    summary.hidden = false;
    summary.setAttribute('tabindex', '-1');
  }

  function hideSummary() { summary.hidden = true; }

  summaryList.addEventListener('click', function (e) {
    var link = e.target.closest('a');
    if (!link) { return; }
    var target = document.querySelector(link.getAttribute('href'));
    if (!target) { return; }
    e.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });

  /* ---------------- 必填进度 ---------------- */
  var progressText = document.getElementById('progress-text');
  var progressBar = document.getElementById('progress-bar');
  var progressWrap = document.getElementById('progress-wrap');

  function updateProgress() {
    var total = REQUIRED.length;
    var passed = REQUIRED.filter(function (rule) { return rule.check() === ''; }).length;
    progressText.textContent = passed + ' / ' + total;
    progressBar.style.width = (total ? (passed / total) * 100 : 0) + '%';
    progressWrap.setAttribute('aria-valuenow', String(passed));
    progressWrap.setAttribute('aria-valuemax', String(total));
  }

  /* ---------------- 费用预览 ---------------- */
  var feeEl = document.getElementById('preview-fee');

  function updatePreview() {
    var amountRaw = val('amount');
    var discountRaw = val('discount');
    var amount = Number(amountRaw);
    var discount = discountRaw === '' ? 0 : Number(discountRaw);
    if (!amountRaw || !(amount > 0) || isNaN(discount) || discount < 0 || discount > 100) {
      feeEl.textContent = '—';
      return;
    }
    var fee = amount * (1 - discount / 100);
    feeEl.textContent = '¥' + fee.toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  /* ---------------- 备注字数 ---------------- */
  var remark = document.getElementById('remark');
  var remarkCounter = document.getElementById('remark-counter');

  function updateCounter() {
    if (remark && remarkCounter) { remarkCounter.textContent = String(remark.value.length); }
  }

  /* ---------------- 实时反馈 ---------------- */
  form.addEventListener('input', function (e) {
    var wrap = e.target.closest('[data-field]');
    if (wrap && wrap.classList.contains('is-error')) {
      var key = wrap.getAttribute('data-field');
      var rule = REQUIRED.concat(OPTIONAL).filter(function (r) { return r.key === key; })[0];
      if (rule) { validateOne(rule); }
    }
    hideSummary();
    updateProgress();
    updatePreview();
    updateCounter();
  });

  form.addEventListener('change', function (e) {
    var wrap = e.target.closest('[data-field]');
    if (wrap && wrap.classList.contains('is-error')) {
      var key = wrap.getAttribute('data-field');
      var rule = REQUIRED.concat(OPTIONAL).filter(function (r) { return r.key === key; })[0];
      if (rule) { validateOne(rule); }
    }
    hideSummary();
    updateProgress();
    updatePreview();
  });

  /* 失焦即时校验 */
  form.addEventListener('focusout', function (e) {
    var wrap = e.target.closest('[data-field]');
    if (!wrap) { return; }
    var key = wrap.getAttribute('data-field');
    var rule = REQUIRED.concat(OPTIONAL).filter(function (r) { return r.key === key; })[0];
    if (rule) { validateOne(rule); }
  });

  /* ---------------- 提交 ---------------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var errors = validateAll();
    if (errors.length > 0) {
      showSummary(errors);
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    hideSummary();
    openModal('提交申请');
  });

  /* ---------------- 重置 ---------------- */
  var resetBtn = document.getElementById('btn-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      form.reset();
      REQUIRED.concat(OPTIONAL).forEach(function (rule) { clearError(rule.key); });
      hideSummary();
      updateProgress();
      updatePreview();
      updateCounter();
      var first = document.getElementById('customer-name');
      if (first) { first.focus(); }
    });
  }

  /* ---------------- 高级设置 ---------------- */
  var advancedBtn = document.getElementById('btn-advanced');
  var advancedBox = document.getElementById('advanced-fields');
  if (advancedBtn && advancedBox) {
    var advancedLabel = advancedBtn.querySelector('[data-label]');
    advancedBtn.addEventListener('click', function () {
      var expanded = advancedBtn.getAttribute('aria-expanded') === 'true';
      var next = !expanded;
      advancedBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      advancedBox.hidden = !next;
      if (advancedLabel) { advancedLabel.textContent = next ? '收起高级设置' : '展开高级设置'; }
    });
  }

  /* ---------------- 伪交互提示层 ---------------- */
  var modal = document.getElementById('modal');
  var modalDesc = document.getElementById('modal-desc');
  var modalOk = document.getElementById('modal-ok');
  var lastFocus = null;

  function openModal(action, target) {
    lastFocus = document.activeElement;
    var label = target ? action + ' ' + target : action;
    modalDesc.textContent = '「' + label + '」需要接入真实业务逻辑，本样板仅演示界面与交互。';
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
      openModal(trigger.getAttribute('data-pseudo'), trigger.getAttribute('data-pseudo-target'));
      return;
    }
    if (e.target.closest('[data-modal-close]')) { closeModal(); }
  });

  document.addEventListener('keydown', function (e) {
    if (!modal || modal.hidden) { return; }
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
    if (e.key === 'Tab') {
      var focusables = modal.querySelectorAll('button, [href], input, select, textarea');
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

  /* ---------------- 分组锚点 + scrollspy ---------------- */
  (function initScrollSpy() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.anchors__item'));
    var targets = links.map(function (a) { return document.querySelector(a.getAttribute('href')); })
      .filter(Boolean);
    if (links.length === 0 || targets.length === 0) { return; }
    var ticking = false;
    var suppressUntil = 0;

    function setActive(href) {
      links.forEach(function (a) {
        var on = a.getAttribute('href') === href;
        a.classList.toggle('is-active', on);
        if (on) { a.setAttribute('aria-current', 'true'); }
        else { a.removeAttribute('aria-current'); }
      });
    }

    function update() {
      if (Date.now() < suppressUntil) { return; }
      var sticky = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sticky-offset'), 10);
      var offset = (sticky || 120) + 4;
      var pos = window.scrollY + offset;
      var current = targets[0];
      targets.forEach(function (t) {
        var top = t.getBoundingClientRect().top + window.scrollY;
        if (top <= pos) { current = t; }
      });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = targets[targets.length - 1];
      }
      setActive('#' + current.id);
    }

    function onScroll() {
      if (ticking) { return; }
      ticking = true;
      window.requestAnimationFrame(function () { ticking = false; update(); });
    }

    links.forEach(function (a) {
      a.addEventListener('click', function () {
        setActive(a.getAttribute('href'));
        suppressUntil = Date.now() + 900;
      });
    });

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  })();

  /* ---------------- 吸顶栈高度动态同步（通-3） ---------------- */
  (function syncStickyOffset() {
    function sync() {
      var top = document.querySelector('.topbar');
      var anchors = document.querySelector('.anchors');
      if (!top) { return; }
      var h = top.offsetHeight + (anchors ? anchors.offsetHeight : 0) + 8;
      document.documentElement.style.setProperty('--sticky-offset', (h + 9) + 'px');
    }
    window.addEventListener('resize', sync);
    sync();
  })();

  /* ---------------- 启动 ---------------- */
  updateProgress();
  updatePreview();
  updateCounter();
})();
