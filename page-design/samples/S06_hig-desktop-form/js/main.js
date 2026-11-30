/* ==========================================================================
   S06 · hig-desktop-form —— 编辑客户档案（桌面感，键盘优先）
   真实实现的交互：失焦校验、提交前校验 + 错误汇总、Ctrl/⌘+S 保存校验、
                  Enter 字段间前进、Alt+1–4 跳分组、? 快捷键面板、
                  未保存修改提示、展开高级字段、重置、伪交互提示层
   ========================================================================== */
(function () {
  'use strict';

  var form = document.getElementById('customer-form');
  if (!form) { return; }

  var $ = function (sel) { return document.querySelector(sel); };

  /* ---------------- 取值与控件定位 ---------------- */
  function val(id) {
    var el = document.getElementById(id);
    return el ? String(el.value) : '';
  }
  function checkedValue(name) {
    var el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : '';
  }
  function wrapOf(key) { return form.querySelector('[data-field="' + key + '"]'); }

  var FIELD_CONTROL = {
    'level': '#level-standard',
    'billing': '#billing-yearly'
  };
  function controlOf(key) { return document.querySelector(FIELD_CONTROL[key] || ('#' + key)); }

  /* ---------------- 校验规则 ---------------- */
  var REQUIRED = [
    { key: 'customer-name', label: '客户名称', check: function () {
      return val('customer-name').trim().length >= 2 ? '' : '请填写客户名称（至少 2 个字）';
    } },
    { key: 'industry', label: '所属行业', check: function () {
      return val('industry') ? '' : '请选择所属行业';
    } },
    { key: 'level', label: '客户等级', check: function () {
      return checkedValue('level') ? '' : '请选择客户等级';
    } },
    { key: 'contact-name', label: '联系人', check: function () {
      return val('contact-name').trim() ? '' : '请填写联系人姓名';
    } },
    { key: 'contact-phone', label: '手机号', check: function () {
      return /^1[3-9]\d{9}$/.test(val('contact-phone').trim()) ? '' : '请填写 11 位手机号，如 13801234567';
    } },
    { key: 'contact-email', label: '邮箱', check: function () {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('contact-email').trim()) ? '' : '请填写有效邮箱地址';
    } },
    { key: 'province', label: '省市', check: function () {
      return val('province') ? '' : '请选择省市';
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
    { key: 'effective-date', label: '生效日期', check: function () {
      return /^\d{4}-\d{2}-\d{2}$/.test(val('effective-date').trim()) ? '' : '请按 YYYY-MM-DD 填写生效日期';
    } }
  ];

  var OPTIONAL = [
    { key: 'postcode', label: '邮编', check: function () {
      var raw = val('postcode').trim();
      return (raw === '' || /^\d{6}$/.test(raw)) ? '' : '邮编应为 6 位数字';
    } },
    { key: 'credit-limit', label: '信用额度', check: function () {
      var raw = val('credit-limit');
      return (raw === '' || Number(raw) >= 0) ? '' : '信用额度不能为负数';
    } }
  ];

  var ALL_RULES = REQUIRED.concat(OPTIONAL);

  /* ---------------- 错误展示 ---------------- */
  function setError(key, msg) {
    var row = wrapOf(key);
    if (!row) { return; }
    row.classList.add('is-error');
    var err = row.querySelector('.row__error');
    if (!err) {
      err = document.createElement('p');
      err.className = 'row__error';
      err.id = 'err-' + key;
      (row.querySelector('.row__control') || row).appendChild(err);
    }
    err.textContent = msg;
    err.hidden = false;
    var group = row.querySelector('[role="radiogroup"]');
    if (group && row.querySelectorAll('input[type="radio"]').length) {
      group.setAttribute('aria-invalid', 'true');
      if (err.id) {
        var gids = (group.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        if (gids.indexOf(err.id) === -1) { gids.push(err.id); }
        group.setAttribute('aria-describedby', gids.join(' '));
      }
      return;
    }
    Array.prototype.forEach.call(row.querySelectorAll('input, select, textarea'), function (el) {
      el.setAttribute('aria-invalid', 'true');
      if (err && err.id) {
        var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        if (ids.indexOf(err.id) === -1) { ids.push(err.id); }
        el.setAttribute('aria-describedby', ids.join(' '));
      }
    });
  }

  function clearError(key) {
    var row = wrapOf(key);
    if (!row) { return; }
    row.classList.remove('is-error');
    var err = row.querySelector('.row__error');
    if (err) { err.textContent = ''; err.hidden = true; }
    var group = row.querySelector('[role="radiogroup"]');
    if (group && row.querySelectorAll('input[type="radio"]').length) {
      group.removeAttribute('aria-invalid');
      if (err && err.id) {
        var gids = (group.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
          .filter(function (x) { return x !== err.id; });
        if (gids.length) { group.setAttribute('aria-describedby', gids.join(' ')); }
        else { group.removeAttribute('aria-describedby'); }
      }
      return;
    }
    Array.prototype.forEach.call(row.querySelectorAll('input, select, textarea'), function (el) {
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
    ALL_RULES.forEach(function (rule) {
      var msg = validateOne(rule);
      if (msg) { errors.push({ key: rule.key, label: rule.label, msg: msg }); }
    });
    return errors;
  }

  /* ---------------- 错误汇总 ---------------- */
  var summary = $('#error-summary');
  var summaryList = $('#error-list');
  var summaryCount = $('#error-count');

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

  /* ---------------- 未保存修改状态 ---------------- */
  var dirtyState = $('#dirty-state');
  var dirty = false;

  function setDirty(next) {
    dirty = next;
    if (!dirtyState) { return; }
    dirtyState.textContent = dirty ? '有未保存的修改' : '未修改';
    dirtyState.classList.toggle('is-dirty', dirty);
  }

  /* ---------------- 备注字数 ---------------- */
  var remark = $('#remark');
  var remarkCounter = $('#remark-counter');
  function updateCounter() {
    if (remark && remarkCounter) { remarkCounter.textContent = String(remark.value.length); }
  }

  /* ---------------- 保存（点击 / Ctrl+S 共用） ---------------- */
  var modal = $('#modal');
  var modalDesc = $('#modal-desc');
  var modalOk = $('#modal-ok');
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

  function save() {
    var errors = validateAll();
    if (errors.length > 0) {
      showSummary(errors);
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    hideSummary();
    openModal('保存客户资料');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    save();
  });

  /* ---------------- 输入 / 失焦 ---------------- */
  form.addEventListener('input', function (e) {
    var row = e.target.closest('[data-field]');
    if (row && row.classList.contains('is-error')) {
      var key = row.getAttribute('data-field');
      var rule = ALL_RULES.filter(function (r) { return r.key === key; })[0];
      if (rule) { validateOne(rule); }
    }
    hideSummary();
    setDirty(true);
    updateCounter();
  });

  form.addEventListener('change', function (e) {
    var row = e.target.closest('[data-field]');
    if (row && row.classList.contains('is-error')) {
      var key = row.getAttribute('data-field');
      var rule = ALL_RULES.filter(function (r) { return r.key === key; })[0];
      if (rule) { validateOne(rule); }
    }
    hideSummary();
    setDirty(true);
  });

  form.addEventListener('focusout', function (e) {
    var row = e.target.closest('[data-field]');
    if (!row) { return; }
    var key = row.getAttribute('data-field');
    var rule = ALL_RULES.filter(function (r) { return r.key === key; })[0];
    if (rule) { validateOne(rule); }
  });

  /* ---------------- 高级字段 ---------------- */
  var advancedBtn = $('#btn-advanced');
  var advancedBox = $('#advanced-fields');
  if (advancedBtn && advancedBox) {
    var advancedLabel = advancedBtn.querySelector('[data-label]');
    advancedBtn.addEventListener('click', function () {
      var expanded = advancedBtn.getAttribute('aria-expanded') === 'true';
      var next = !expanded;
      advancedBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      advancedBox.hidden = !next;
      if (advancedLabel) { advancedLabel.textContent = next ? '收起高级字段' : '展开高级字段'; }
    });
  }

  /* ---------------- 重置 ---------------- */
  var resetBtn = $('#btn-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      form.reset();
      ALL_RULES.forEach(function (rule) { clearError(rule.key); });
      hideSummary();
      setDirty(false);
      updateCounter();
      var first = $('#customer-name');
      if (first) { first.focus(); }
    });
  }

  /* ---------------- 快捷键面板 ---------------- */
  var shortcutsBtn = $('#btn-shortcuts');
  var shortcutsPanel = $('#shortcut-panel');

  function setShortcutsOpen(open) {
    if (!shortcutsPanel || !shortcutsBtn) { return; }
    shortcutsPanel.hidden = !open;
    shortcutsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function toggleShortcuts() {
    setShortcutsOpen(shortcutsPanel.hidden);
  }
  if (shortcutsBtn) {
    shortcutsBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleShortcuts();
    });
  }

  /* ---------------- 键盘 ---------------- */
  function focusableControls() {
    return Array.prototype.filter.call(
      form.querySelectorAll('input, select, textarea'),
      function (el) {
        if (el.disabled || el.type === 'hidden') { return false; }
        return el.offsetParent !== null;
      }
    );
  }

  function focusNext(current) {
    var list = focusableControls();
    var index = list.indexOf(current);
    if (index === -1) { return; }
    var next = list[index + 1];
    if (next) {
      next.focus();
      next.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } else {
      var saveBtn = $('#btn-save');
      if (saveBtn) { saveBtn.focus(); }
    }
  }

  function jumpToGroup(n) {
    var group = form.querySelector('[data-group="' + n + '"]');
    if (!group) { return; }
    var first = Array.prototype.filter.call(
      group.querySelectorAll('input, select, textarea'),
      function (el) { return el.offsetParent !== null; }
    )[0];
    if (!first) { return; }
    first.focus();
    group.scrollIntoView({ block: 'center', behavior: 'smooth' });
    group.classList.add('is-kb-focus');
    window.setTimeout(function () { group.classList.remove('is-kb-focus'); }, 700);
  }

  document.addEventListener('keydown', function (e) {
    // 弹层优先
    if (modal && !modal.hidden) {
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
      return;
    }

    // Ctrl / ⌘ + S：保存并校验
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      save();
      return;
    }

    // ? 打开/关闭快捷键面板
    if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      toggleShortcuts();
      return;
    }

    // Esc 关闭面板
    if (e.key === 'Escape') {
      if (shortcutsPanel && !shortcutsPanel.hidden) { e.preventDefault(); setShortcutsOpen(false); }
      return;
    }

    // Alt + 1–4 跳到分组
    if (e.altKey && !e.ctrlKey && !e.metaKey && /^[1-4]$/.test(e.key)) {
      e.preventDefault();
      jumpToGroup(Number(e.key));
      return;
    }

    // Enter 在文本类字段间前进（textarea / select / 按钮保持原生行为）
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var el = document.activeElement;
      if (!el || !form.contains(el)) { return; }
      var tag = el.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') { return; }
      if (el.type === 'submit' || el.type === 'checkbox' || el.type === 'radio') { return; }
      e.preventDefault();
      focusNext(el);
    }
  });

  /* ---------------- 面板：点外部关闭 ---------------- */
  document.addEventListener('click', function (e) {
    if (shortcutsPanel && !shortcutsPanel.hidden &&
        !shortcutsPanel.contains(e.target) && !shortcutsBtn.contains(e.target)) {
      setShortcutsOpen(false);
    }
  });

  /* ---------------- 伪交互统一入口 ---------------- */
  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-pseudo]');
    if (trigger) {
      e.preventDefault();
      openModal(trigger.getAttribute('data-pseudo'));
      return;
    }
    if (e.target.closest('[data-modal-close]')) { closeModal(); }
  });

  /* ---------------- 启动 ---------------- */
  setDirty(false);
  updateCounter();
})();
