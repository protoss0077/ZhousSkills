/* ==========================================================================
   S20 · gov-approval —— 政务多步审批
   真实实现：四步审批流程状态、上一步/下一步、申请信息校验、错误汇总聚焦、
             确认页汇总同步、材料清单与回执信息一致、伪交互提示层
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

  var form = document.getElementById('approval-form');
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
    { key: 'apply-item', label: '申请事项', step: 1, check: function () {
      return val('apply-item') ? '' : '请选择申请事项';
    } },
    { key: 'applicant', label: '申请人', step: 1, check: function () {
      var v = val('applicant');
      if (!v) { return '请输入申请人姓名'; }
      if (v.length < 2 || v.length > 20) { return '申请人姓名需为 2–20 个字符'; }
      return '';
    } },
    { key: 'apply-phone', label: '联系电话', step: 1, check: function () {
      var v = val('apply-phone');
      if (!v) { return '请输入联系电话'; }
      return /^1[3-9]\d{9}$/.test(v) ? '' : '联系电话需为 11 位手机号，且以 1 开头';
    } },
    { key: 'apply-id', label: '证件号码', step: 1, check: function () {
      var v = val('apply-id');
      if (!v) { return '请输入证件号码'; }
      return /^\d{17}[\dXx]$/.test(v) ? '' : '身份证号需为 18 位，末位可为 X';
    } },
    { key: 'apply-address', label: '通讯地址', step: 1, check: function () {
      var v = val('apply-address');
      if (!v) { return '请输入通讯地址'; }
      return v.length >= 6 ? '' : '通讯地址至少 6 个字符';
    } },
    { key: 'materials-confirm', label: '材料承诺', step: 2, check: function () {
      return isChecked('materials-confirm') ? '' : '请勾选材料真实性承诺';
    } },
    { key: 'confirm-submit', label: '提交确认', step: 3, check: function () {
      return isChecked('confirm-submit') ? '' : '请勾选确认后再提交审批';
    } }
  ];

  var STEP_FIELDS = {
    1: ['apply-item', 'applicant', 'apply-phone', 'apply-id', 'apply-address'],
    2: ['materials-confirm'],
    3: ['confirm-submit']
  };

  var STEP_META = {
    1: { title: '申请信息', desc: '核对申请信息，确认无误后进入材料上传。', chip: '申请信息核对中', rail: '申请信息' },
    2: { title: '材料上传', desc: '请核对材料清单与文件状态，确认后继续。', chip: '材料上传中', rail: '材料上传' },
    3: { title: '审批确认', desc: '请核对受理信息、经办人与承诺时限，确认后提交审批。', chip: '待提交', rail: '审批确认' }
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
    summary.scrollIntoView({ block: 'start', inline: 'start' });
  }

  /* ---------------- 步骤 ---------------- */
  var currentStep = 2;
  var maxStep = 2;
  var stepEls = $all('.flow__step');
  var panels = $all('.step-panel');
  var prevBtn = document.getElementById('btn-prev');
  var nextBtn = document.getElementById('btn-next');
  var railStep = document.getElementById('rail-step');
  var stepChip = document.getElementById('step-chip');
  var stepIndicator = document.getElementById('step-indicator');
  var workspaceTitle = document.getElementById('workspace-title');
  var workspaceDesc = document.getElementById('workspace-desc');

  function populateConfirm() {
    $all('[data-confirm]', form).forEach(function (dd) {
      var key = dd.getAttribute('data-confirm');
      var value = val(key);
      dd.textContent = value || '—';
    });
  }

  function isStepValid(step) {
    var keys = STEP_FIELDS[step] || [];
    return keys.every(function (key) {
      var rule = ruleOf(key);
      return !!(rule && rule.check() === '');
    });
  }

  function goStep(n, opts) {
    var options = opts || {};
    form.classList.remove('is-reviewing');
    currentStep = Math.max(1, Math.min(3, n));
    if (currentStep > maxStep) { maxStep = currentStep; }

    panels.forEach(function (panel) {
      var step = Number(panel.id.replace('step-', ''));
      panel.hidden = step !== currentStep;
    });

    var step1Done = maxStep >= 2 && isStepValid(1);
    var step2Done = maxStep >= 3 && isStepValid(2);

    stepEls.forEach(function (li) {
      var step = Number(li.getAttribute('data-step'));
      var current = step === currentStep;
      var reached = step <= maxStep;
      var done = !current && ((step === 1 && step1Done) || (step === 2 && step2Done));
      var text = current ? '进行中' : (done ? '已完成' : (reached ? '待复核' : '未开始'));
      li.classList.toggle('is-done', done);
      li.classList.toggle('is-current', current);
      li.classList.toggle('is-pending', !done && !current && reached);
      if (current) { li.setAttribute('aria-current', 'step'); }
      else { li.removeAttribute('aria-current'); }
      var mark = li.querySelector('.flow__mark');
      if (mark) { mark.textContent = current ? String(step) : (done ? '✓' : String(step)); }
      var status = li.querySelector('.flow__status');
      if (status) { status.textContent = text; }
    });

    var meta = STEP_META[currentStep];
    if (meta) {
      if (stepIndicator) { stepIndicator.textContent = '第 ' + currentStep + ' 步 / 共 4 步'; }
      if (workspaceTitle) { workspaceTitle.textContent = meta.title; }
      if (workspaceDesc) { workspaceDesc.textContent = meta.desc; }
      if (stepChip) { stepChip.textContent = meta.chip; }
      if (railStep) { railStep.textContent = meta.rail; }
    }

    if (prevBtn) { prevBtn.hidden = currentStep === 1; }
    if (nextBtn) {
      nextBtn.hidden = currentStep === 3;
      if (currentStep === 1) { nextBtn.setAttribute('aria-label', '下一步：材料上传'); }
      if (currentStep === 2) { nextBtn.setAttribute('aria-label', '下一步：审批确认'); }
    }
    if (currentStep === 3) { populateConfirm(); }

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

  /* 防止失焦浮现的错误文案插入导致按钮位移，吞掉首次点击 */
  ['btn-prev', 'btn-next', 'btn-submit'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) { el.addEventListener('mousedown', function (e) { e.preventDefault(); }); }
  });

  /* 步骤 1/2 字段内 Enter：只校验当前步骤并前进，不触发表单整表提交 */
  form.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) { return; }
    var target = e.target;
    if (!target || ['INPUT', 'SELECT', 'TEXTAREA'].indexOf(target.tagName) === -1) { return; }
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
      // 跨步骤错误：展开全部步骤，确保每条错误文案都在屏幕内可见
      form.classList.add('is-reviewing');
      panels.forEach(function (panel) { panel.hidden = false; });
      showSummary(errors);
      focusSummary();
      return;
    }
    form.classList.remove('is-reviewing');
    hideSummary();
    goStep(currentStep, { focus: false });
    openModal('提交审批');
  });

  form.addEventListener('focusout', function (e) {
    var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
    if (!wrap || !form.contains(wrap)) { return; }
    var rule = ruleOf(wrap.getAttribute('data-field'));
    if (rule) { validateOne(rule); }
  });

  form.addEventListener('input', function (e) {
    var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
    if (wrap) {
      var rule = ruleOf(wrap.getAttribute('data-field'));
      if (rule && wrap.classList.contains('is-error')) { validateOne(rule); }
    }
    refreshSummary();
    if (currentStep === 3) { populateConfirm(); }
  });

  form.addEventListener('change', function (e) {
    var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
    if (wrap) {
      var rule = ruleOf(wrap.getAttribute('data-field'));
      if (rule) { validateOne(rule); }
    }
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

  /* ---------------- 启动 ---------------- */
  goStep(2, { focus: false });
})();
