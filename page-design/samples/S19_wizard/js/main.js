/* ==========================================================================
   S19 · wizard —— 多步向导
   真实实现：四步步骤条状态、上一步/下一步（保留已填数据）、字段失焦校验、
             错误汇总聚焦与跳转、确认页汇总同步、必填进度（与校验同口径）、
             保存草稿到本机浏览器、伪交互提示层
   ========================================================================== */
(function () {
  'use strict';

  function $(selector, scope) { return (scope || document).querySelector(selector); }
  function $all(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }
  function val(id) {
    var el = document.getElementById(id);
    return el ? String(el.value).trim() : '';
  }
  function isChecked(id) {
    var el = document.getElementById(id);
    return !!(el && el.checked);
  }

  var form = document.getElementById('wizard-form');
  if (!form) { return; }

  /* ---------------- 吸顶偏移 ---------------- */
  (function syncStickyOffset() {
    function sync() {
      var top = document.querySelector('.topbar');
      if (!top) { return; }
      document.documentElement.style.setProperty('--sticky-offset', (top.offsetHeight + 8) + 'px');
    }
    window.addEventListener('resize', sync);
    sync();
  })();

  /* ---------------- 伪交互提示层 ---------------- */
  var modal = document.getElementById('modal');
  var modalDesc = document.getElementById('modal-desc');
  var modalOk = document.getElementById('modal-ok');
  var lastFocus = null;

  function openModal(action) {
    if (!modal) { return; }
    lastFocus = document.activeElement;
    if (modalDesc) {
      modalDesc.textContent = '「' + action + '」需要接入真实业务逻辑，本样板仅演示界面与交互。';
    }
    modal.hidden = false;
    document.body.classList.add('is-modal-open');
    if (modalOk) { modalOk.focus(); }
  }

  function closeModal() {
    if (!modal || modal.hidden) { return; }
    modal.hidden = true;
    document.body.classList.remove('is-modal-open');
    if (lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === 'function') {
      lastFocus.focus();
    }
    lastFocus = null;
  }

  document.addEventListener('click', function (e) {
    var pseudo = e.target.closest('[data-pseudo]');
    if (pseudo) {
      e.preventDefault();
      openModal(pseudo.getAttribute('data-pseudo'));
      return;
    }
    if (e.target.closest('[data-modal-close]')) { closeModal(); }
  });

  document.addEventListener('keydown', function (e) {
    if (!modal || modal.hidden) { return; }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key !== 'Tab') { return; }
    var focusables = $all('button, [href], input, select, textarea', modal).filter(function (node) {
      return !node.disabled && node.getClientRects().length > 0;
    });
    if (!focusables.length) { return; }
    e.preventDefault();
    (e.shiftKey ? focusables[focusables.length - 1] : focusables[0]).focus();
  });

  document.addEventListener('focusin', function (e) {
    if (!modal || modal.hidden) { return; }
    if (!modal.contains(e.target) && modalOk) { modalOk.focus(); }
  });

  /* ---------------- 校验规则 ---------------- */
  var RULES = [
    { key: 'project-name', label: '项目名称', step: 1, check: function () {
      var v = val('project-name');
      if (!v) { return '请输入项目名称'; }
      if (v.length < 4 || v.length > 30) { return '项目名称需为 4–30 个字符'; }
      return '';
    } },
    { key: 'department', label: '所属部门', step: 1, check: function () {
      return val('department') ? '' : '请选择所属部门';
    } },
    { key: 'owner', label: '项目负责人', step: 1, check: function () {
      var v = val('owner');
      if (!v) { return '请输入项目负责人'; }
      if (v.length < 2 || v.length > 20) { return '负责人姓名需为 2–20 个字符'; }
      return '';
    } },
    { key: 'budget', label: '预算金额', step: 1, check: function () {
      var raw = val('budget');
      if (!raw) { return '请输入预算金额'; }
      if (!/^\d{1,7}$/.test(raw)) { return '预算金额需为 1–7 位整数（元）'; }
      var n = Number(raw);
      if (!(n >= 1 && n <= 5000000)) { return '预算金额需在 1–5,000,000 元之间'; }
      return '';
    } },
    { key: 'contact-phone', label: '联系电话', step: 2, check: function () {
      var v = val('contact-phone');
      if (!v) { return '请输入联系电话'; }
      return /^1[3-9]\d{9}$/.test(v) ? '' : '联系电话需为 11 位手机号，且以 1 开头';
    } },
    { key: 'contact-email', label: '电子邮箱', step: 2, check: function () {
      var v = val('contact-email');
      if (!v) { return '请输入电子邮箱'; }
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : '请输入有效的电子邮箱地址';
    } },
    { key: 'contact-address', label: '办公地址', step: 2, check: function () {
      var v = val('contact-address');
      if (!v) { return '请输入办公地址'; }
      return v.length >= 6 ? '' : '办公地址至少 6 个字符';
    } },
    { key: 'confirm-submit', label: '提交确认', step: 3, check: function () {
      return isChecked('confirm-submit') ? '' : '请勾选确认后再提交';
    } }
  ];

  var STEP_FIELDS = {
    1: ['project-name', 'department', 'owner', 'budget'],
    2: ['contact-phone', 'contact-email', 'contact-address'],
    3: ['confirm-submit']
  };

  function ruleOf(key) {
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i].key === key) { return RULES[i]; }
    }
    return null;
  }
  function stepOfKey(key) {
    var rule = ruleOf(key);
    return rule ? rule.step : 1;
  }
  function wrapOf(key) { return form.querySelector('[data-field="' + key + '"]'); }

  function ensureDescribedBy(el, errId) {
    var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (ids.indexOf(errId) === -1) { ids.push(errId); }
    el.setAttribute('aria-describedby', ids.join(' '));
  }

  function setError(key, message) {
    var wrap = wrapOf(key);
    if (!wrap) { return; }
    wrap.classList.add('is-error');
    var err = wrap.querySelector('.field__error');
    if (err) {
      err.textContent = message;
      err.hidden = false;
    }
    $all('input, select, textarea', wrap).forEach(function (el) {
      el.setAttribute('aria-invalid', 'true');
      if (err && err.id) { ensureDescribedBy(el, err.id); }
    });
  }

  function clearError(key) {
    var wrap = wrapOf(key);
    if (!wrap) { return; }
    wrap.classList.remove('is-error');
    var err = wrap.querySelector('.field__error');
    if (err) {
      err.textContent = '';
      err.hidden = true;
    }
    $all('input, select, textarea', wrap).forEach(function (el) {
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
    var message = rule.check();
    if (message) { setError(rule.key, message); return message; }
    clearError(rule.key);
    return '';
  }

  function validateKeys(keys) {
    var errors = [];
    keys.forEach(function (key) {
      var rule = ruleOf(key);
      if (!rule) { return; }
      var message = validateOne(rule);
      if (message) { errors.push({ key: key, label: rule.label, message: message }); }
    });
    return errors;
  }

  function validateAll() {
    var errors = [];
    RULES.forEach(function (rule) {
      var message = validateOne(rule);
      if (message) { errors.push({ key: rule.key, label: rule.label, message: message }); }
    });
    return errors;
  }

  /* ---------------- 错误汇总 ---------------- */
  var summary = document.getElementById('error-summary');
  var summaryList = document.getElementById('error-list');
  var summaryCount = document.getElementById('error-count');
  var summaryKeys = null;

  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function showSummary(errors) {
    if (!summary || !summaryList) { return; }
    summaryKeys = errors.map(function (err) { return err.key; });
    if (summaryCount) { summaryCount.textContent = String(errors.length); }
    summaryList.innerHTML = errors.map(function (err) {
      return '<li><a href="#" data-error-target="' + esc(err.key) + '">' +
        esc(err.label) + '：' + esc(err.message) + '</a></li>';
    }).join('');
    summary.hidden = false;
    summary.setAttribute('tabindex', '-1');
  }

  function hideSummary() {
    if (summary) { summary.hidden = true; }
    summaryKeys = null;
    if (summaryList) { summaryList.innerHTML = ''; }
    if (summaryCount) { summaryCount.textContent = '0'; }
  }

  function refreshSummary() {
    if (!summary || summary.hidden || !summaryKeys) { return; }
    var errors = [];
    summaryKeys.forEach(function (key) {
      var rule = ruleOf(key);
      if (!rule) { return; }
      var message = rule.check();
      if (message) { errors.push({ key: key, label: rule.label, message: message }); }
    });
    if (errors.length) { showSummary(errors); }
    else { hideSummary(); }
  }

  function focusSummary() {
    if (!summary) { return; }
    summary.focus({ preventScroll: true });
    summary.scrollIntoView({ block: 'start' });
  }

  /* ---------------- 进度：与校验同一口径 ---------------- */
  var progressText = document.getElementById('progress-text');
  var progressBar = document.getElementById('progress-bar');
  var progressWrap = document.getElementById('form-progress');

  function updateProgress() {
    var total = RULES.length;
    var passed = RULES.filter(function (rule) { return rule.check() === ''; }).length;
    if (progressText) { progressText.textContent = passed + ' / ' + total; }
    if (progressBar) { progressBar.style.width = (total ? (passed / total) * 100 : 0) + '%'; }
    if (progressWrap) {
      progressWrap.setAttribute('aria-valuenow', String(passed));
      progressWrap.setAttribute('aria-valuemax', String(total));
    }
  }

  /* ---------------- 步骤 ---------------- */
  var currentStep = 1;
  var stepEls = $all('.step');
  var panels = $all('.step-panel');
  var prevBtn = document.getElementById('btn-prev');
  var nextBtn = document.getElementById('btn-next');

  var STEP_LABELS = ['基本信息', '联系方式', '确认信息'];

  function formatBudget(raw) {
    if (!raw) { return '—'; }
    var n = Number(raw);
    if (!isFinite(n)) { return raw; }
    return '¥' + n.toLocaleString('zh-CN');
  }

  function populateConfirm() {
    $all('[data-confirm]', form).forEach(function (dd) {
      var key = dd.getAttribute('data-confirm');
      var value = val(key);
      dd.textContent = key === 'budget' ? formatBudget(value) : (value || '—');
    });
  }

  function goStep(n, opts) {
    var options = opts || {};
    form.classList.remove('is-reviewing');
    currentStep = Math.max(1, Math.min(3, n));
    panels.forEach(function (panel) {
      var step = Number(panel.id.replace('step-', ''));
      panel.hidden = step !== currentStep;
    });
    stepEls.forEach(function (li, index) {
      var step = index + 1;
      var done = step < currentStep;
      var current = step === currentStep;
      li.classList.toggle('is-done', done);
      li.classList.toggle('is-current', current);
      li.classList.toggle('is-pending', !done && !current);
      if (current) { li.setAttribute('aria-current', 'step'); }
      else { li.removeAttribute('aria-current'); }
      var mark = li.querySelector('.step__mark');
      if (mark) { mark.textContent = done ? '✓' : String(step); }
      var status = li.querySelector('.step__status');
      if (status) { status.textContent = done ? '已完成' : (current ? '进行中' : '未开始'); }
    });
    if (prevBtn) { prevBtn.hidden = currentStep === 1; }
    if (nextBtn) {
      nextBtn.hidden = currentStep === 3;
      if (currentStep < 3) {
        nextBtn.setAttribute('aria-label', '下一步：' + STEP_LABELS[currentStep]);
      }
    }
    if (currentStep === 3) { populateConfirm(); }
    updateProgress();
    if (options.focus) {
      var panel = panels[currentStep - 1];
      var first = panel ? panel.querySelector('input, select, textarea') : null;
      if (first) { first.focus(); }
    }
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', function (e) {
      e.preventDefault();
      goStep(currentStep - 1, { focus: true });
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', function (e) {
      e.preventDefault();
      if (currentStep >= 3) { return; }
      var errors = validateKeys(STEP_FIELDS[currentStep] || []);
      if (errors.length) {
        showSummary(errors);
        focusSummary();
        return;
      }
      hideSummary();
      goStep(currentStep + 1, { focus: true });
    });
  }

  /* 步骤 1/2 字段内 Enter：只校验当前步骤并前进，不触发表单整表提交 */
  form.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) { return; }
    var target = e.target;
    if (!target || ['INPUT', 'SELECT', 'TEXTAREA'].indexOf(target.tagName) === -1) { return; }
    if (target.type === 'checkbox' || target.type === 'radio') { return; }
    if (currentStep >= 3) { return; }
    e.preventDefault();
    var errors = validateKeys(STEP_FIELDS[currentStep] || []);
    if (errors.length) {
      showSummary(errors);
      focusSummary();
      return;
    }
    hideSummary();
    goStep(currentStep + 1, { focus: true });
  });

  /* ---------------- 提交 ---------------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var errors = validateAll();
    if (errors.length) {
      // 提交前发现跨步骤错误：展开全部步骤，保证每条错误文案都在屏幕内可见
      form.classList.add('is-reviewing');
      panels.forEach(function (panel) { panel.hidden = false; });
      showSummary(errors);
      focusSummary();
      return;
    }
    form.classList.remove('is-reviewing');
    hideSummary();
    goStep(currentStep, { focus: false });
    openModal('提交申请');
  });

  form.addEventListener('focusout', function (e) {
    var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
    if (!wrap || !form.contains(wrap)) { return; }
    var rule = ruleOf(wrap.getAttribute('data-field'));
    if (rule) { validateOne(rule); }
    updateProgress();
  });

  form.addEventListener('input', function (e) {
    var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
    if (wrap) {
      var rule = ruleOf(wrap.getAttribute('data-field'));
      if (rule && wrap.classList.contains('is-error')) { validateOne(rule); }
    }
    updateProgress();
    refreshSummary();
    if (currentStep === 3) { populateConfirm(); }
  });

  form.addEventListener('change', function (e) {
    var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
    if (wrap) {
      var rule = ruleOf(wrap.getAttribute('data-field'));
      if (rule) { validateOne(rule); }
    }
    updateProgress();
    refreshSummary();
    if (currentStep === 3) { populateConfirm(); }
  });

  /* ---------------- 错误汇总链接 ---------------- */
  if (summaryList) {
    summaryList.addEventListener('click', function (e) {
      var link = e.target.closest('a[data-error-target]');
      if (!link) { return; }
      e.preventDefault();
      var key = link.getAttribute('data-error-target');
      var target = document.getElementById(key);
      if (!target) { return; }
      var step = stepOfKey(key);
      if (step !== currentStep) { goStep(step, { focus: false }); }
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'center' });
    });
  }

  /* ---------------- 保存草稿（真实写入本机浏览器） ---------------- */
  var saveBtn = document.getElementById('btn-save');
  var draftStatus = document.getElementById('draft-status');

  function updateDraftStatus(message) {
    if (draftStatus) { draftStatus.textContent = message; }
  }

  if (saveBtn) {
    saveBtn.addEventListener('click', function () {
      var data = {};
      $all('input, select, textarea', form).forEach(function (el) {
        if (!el.name) { return; }
        data[el.name] = el.type === 'checkbox' ? el.checked : el.value;
      });
      try {
        localStorage.setItem('zhous_wizard_draft', JSON.stringify({
          savedAt: new Date().toISOString(),
          step: currentStep,
          data: data
        }));
        var now = new Date();
        var hh = String(now.getHours()).padStart(2, '0');
        var mm = String(now.getMinutes()).padStart(2, '0');
        updateDraftStatus('草稿写入本机浏览器 ' + hh + ':' + mm + '（未提交服务器）');
      } catch (err) {
        updateDraftStatus('浏览器不允许写入本机存储，草稿未写入');
      }
    });
  }

  /* ---------------- 启动 ---------------- */
  goStep(1, { focus: false });
  updateProgress();
})();
