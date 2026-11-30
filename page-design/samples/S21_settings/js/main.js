/* ==========================================================================
   S21 · hig-settings —— 设置 / 配置页
   真实实现的交互：分组导航切换（tab 键盘）、表单即时校验与保存前汇总、
                   未保存状态提示、重置、主题入口、统一伪交互提示层
   ========================================================================== */
(function () {
  'use strict';

  var $$ = function (sel, ctx) {
    return Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  };
  var byId = function (id) { return document.getElementById(id); };

  /* ==================== 一、元素引用 ==================== */
  var form = byId('settings-form');
  var tabs = $$('.nav-item[role="tab"]');
  var panels = tabs.map(function (tab) { return byId(tab.getAttribute('aria-controls')); });
  var dirtyState = byId('dirty-state');
  var errorSummary = byId('error-summary');
  var errorCount = byId('error-count');
  var errorList = byId('error-list');
  var resetBtn = byId('btn-reset');
  var topSaveBtn = byId('btn-save');
  var currentTheme = byId('current-theme');
  var openThemeBtn = byId('btn-open-theme');
  var densityStandard = byId('density-standard');
  var densityCompact = byId('density-compact');
  var motionSwitch = byId('pref-motion');
  var languageSelect = byId('language-select');

  var DENSITY_KEY = 'settings-density';
  var MOTION_KEY = 'settings-motion';

  var modal = byId('modal');
  var modalDesc = byId('modal-desc');
  var modalOk = byId('modal-ok');

  if (!form) { return; }

  var controls = $$('input, select', form);
  var snapshot = [];

  function captureSnapshot() {
    snapshot = controls.map(function (el) {
      return { checked: !!el.checked, value: el.value };
    });
  }

  /* ==================== 二、粘性偏移 ==================== */
  function syncStickyOffset() {
    var topbar = document.querySelector('.topbar');
    var h = topbar ? topbar.offsetHeight : 0;
    document.documentElement.style.setProperty('--sticky-offset', (h + 8) + 'px');
  }
  window.addEventListener('resize', syncStickyOffset);
  syncStickyOffset();

  /* ==================== 三、分组导航（tab） ==================== */
  function activePanel() {
    for (var i = 0; i < panels.length; i++) {
      if (panels[i] && !panels[i].hidden) { return panels[i]; }
    }
    return null;
  }

  function syncRequired() {
    var panel = activePanel();
    $$('[data-required]').forEach(function (el) {
      el.required = !!panel && el.closest('.tabpanel') === panel;
    });
  }

  function activateTab(index, moveFocus) {
    if (index < 0 || index >= tabs.length) { return; }
    tabs.forEach(function (tab, i) {
      var on = i === index;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (panel, i) {
      if (panel) { panel.hidden = i !== index; }
    });
    clearAllErrors();
    syncRequired();
    if (moveFocus) { tabs[index].focus(); }
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () { activateTab(index, false); });
    tab.addEventListener('keydown', function (e) {
      var next = -1;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        next = (index + 1) % tabs.length;
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        next = (index - 1 + tabs.length) % tabs.length;
      } else if (e.key === 'Home') {
        next = 0;
      } else if (e.key === 'End') {
        next = tabs.length - 1;
      }
      if (next >= 0) {
        e.preventDefault();
        activateTab(next, true);
      }
    });
  });

  /* ==================== 四、未保存状态 ==================== */
  function updateDirty() {
    var dirty = controls.some(function (el, i) {
      if (el.type === 'checkbox' || el.type === 'radio') {
        return el.checked !== snapshot[i].checked;
      }
      return el.value !== snapshot[i].value;
    });
    if (dirtyState) {
      dirtyState.textContent = dirty ? '未保存' : '未修改';
      dirtyState.classList.toggle('is-dirty', dirty);
    }
  }

  /* ==================== 五、外观偏好（实际生效 + 持久化） ==================== */
  function readPref(key) {
    try { return localStorage.getItem(key); } catch (err) { return null; }
  }

  function writePref(key, value) {
    try { localStorage.setItem(key, value); } catch (err) { /* 隐私模式忽略 */ }
  }

  function syncDensityClass() {
    var compact = !!(densityCompact && densityCompact.checked);
    document.documentElement.classList.toggle('is-compact', compact);
  }

  function syncMotionClass() {
    var reduce = !!(motionSwitch && motionSwitch.checked);
    document.documentElement.classList.toggle('reduce-motion', reduce);
  }

  function persistAppearance() {
    writePref(DENSITY_KEY, densityCompact && densityCompact.checked ? 'compact' : 'standard');
    writePref(MOTION_KEY, motionSwitch && motionSwitch.checked ? 'on' : 'off');
  }

  function restoreAppearance() {
    var density = readPref(DENSITY_KEY);
    if (density === 'compact' && densityCompact) {
      densityCompact.checked = true;
    } else if (density === 'standard' && densityStandard) {
      densityStandard.checked = true;
    }
    if (readPref(MOTION_KEY) === 'on' && motionSwitch) {
      motionSwitch.checked = true;
    }
    syncDensityClass();
    syncMotionClass();
  }

  if (densityStandard) {
    densityStandard.addEventListener('change', function () {
      syncDensityClass();
      persistAppearance();
    });
  }
  if (densityCompact) {
    densityCompact.addEventListener('change', function () {
      syncDensityClass();
      persistAppearance();
    });
  }
  if (motionSwitch) {
    motionSwitch.addEventListener('change', function () {
      syncMotionClass();
      persistAppearance();
    });
  }
  if (languageSelect) {
    var languageValue = languageSelect.value;
    languageSelect.addEventListener('change', function () {
      var next = languageSelect.value;
      if (next === languageValue) { return; }
      languageSelect.value = languageValue;
      if (next) { openModal('界面语言'); }
    });
  }

  /* ==================== 六、校验 ==================== */
  var LABELS = {
    'account-name': '姓名',
    'account-email': '联系邮箱',
    'workspace-name': '工作区名称'
  };

  function messageFor(el) {
    var value = String(el.value || '').trim();
    if (el.id === 'account-name') {
      return value.length >= 2 ? '' : '请填写姓名（至少 2 个字）';
    }
    if (el.id === 'account-email') {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
        ? '' : '请输入有效的邮箱地址，例如 chen.siyuan@zhous.cn';
    }
    if (el.id === 'workspace-name') {
      return value.length >= 2 ? '' : '请填写工作区名称（至少 2 个字）';
    }
    return value ? '' : '请填写此项';
  }

  function fieldError(el) {
    var row = el.closest('[data-field]');
    return row ? row.querySelector('.field__error') : null;
  }

  function setError(el, msg) {
    var row = el.closest('[data-field]');
    if (!row) { return; }
    row.classList.add('is-error');
    el.setAttribute('aria-invalid', 'true');
    var err = fieldError(el);
    if (err) {
      err.textContent = msg;
      err.hidden = false;
      if (err.id) {
        var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        if (ids.indexOf(err.id) === -1) { ids.push(err.id); }
        el.setAttribute('aria-describedby', ids.join(' '));
      }
    }
  }

  function clearError(el) {
    var row = el.closest('[data-field]');
    if (!row) { return; }
    row.classList.remove('is-error');
    el.removeAttribute('aria-invalid');
    var err = fieldError(el);
    if (err) {
      err.textContent = '';
      err.hidden = true;
    }
  }

  function clearAllErrors() {
    $$('.setting.is-error', form).forEach(function (row) {
      row.classList.remove('is-error');
    });
    $$('[aria-invalid="true"]', form).forEach(function (el) {
      el.removeAttribute('aria-invalid');
    });
    $$('.field__error', form).forEach(function (err) {
      err.textContent = '';
      err.hidden = true;
    });
    if (errorSummary) { errorSummary.hidden = true; }
  }

  function validateField(el) {
    var msg = messageFor(el);
    if (msg) { setError(el, msg); } else { clearError(el); }
    return msg;
  }

  function validatePanel() {
    var panel = activePanel();
    if (!panel) { return []; }
    var errors = [];
    $$('[data-required]', panel).forEach(function (el) {
      var msg = validateField(el);
      if (msg) {
        errors.push({ id: el.id, label: LABELS[el.id] || '设置项', msg: msg });
      }
    });
    return errors;
  }

  function firstInvalidPanel() {
    for (var i = 0; i < panels.length; i++) {
      var bad = $$('[data-required]', panels[i]).some(function (el) {
        return !!messageFor(el);
      });
      if (bad) { return i; }
    }
    return -1;
  }

  function showSummary(errors) {
    if (!errorSummary || !errorList || !errorCount) { return; }
    errorCount.textContent = String(errors.length);
    errorList.innerHTML = errors.map(function (item) {
      return '<li><a href="#' + item.id + '">' + item.label + '：' + item.msg + '</a></li>';
    }).join('');
    errorSummary.hidden = false;
  }

  if (errorList) {
    errorList.addEventListener('click', function (e) {
      var link = e.target.closest('a');
      if (!link) { return; }
      e.preventDefault();
      var target = byId((link.getAttribute('href') || '').slice(1));
      if (!target) { return; }
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }

  /* ==================== 七、表单事件 ==================== */
  form.addEventListener('input', function (e) {
    var el = e.target;
    if (!el || !el.matches('input, select')) { return; }
    if (el.closest('.setting.is-error')) { validateField(el); }
    if (errorSummary) { errorSummary.hidden = true; }
    updateDirty();
  });

  form.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.matches('input, select')) { return; }
    if (el.closest('.setting.is-error')) { validateField(el); }
    if (errorSummary) { errorSummary.hidden = true; }
    updateDirty();
  });

  form.addEventListener('focusout', function (e) {
    var el = e.target;
    if (!el || !el.matches('input, select')) { return; }
    if (el.type === 'checkbox' || el.type === 'radio') { return; }
    if (!el.required) { return; }
    validateField(el);
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var badIndex = firstInvalidPanel();
    if (badIndex !== -1) {
      if (activePanel() !== panels[badIndex]) {
        activateTab(badIndex, false);
      }
      var errors = validatePanel();
      if (errors.length > 0) {
        showSummary(errors);
        if (errorSummary) {
          errorSummary.focus({ preventScroll: true });
          errorSummary.scrollIntoView({ block: 'start', inline: 'start', behavior: 'smooth' });
        }
        return;
      }
    }
    if (errorSummary) { errorSummary.hidden = true; }
    openModal('保存设置');
  });

  /* ==================== 八、重置 ==================== */
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      controls.forEach(function (el, i) {
        if (el.type === 'checkbox' || el.type === 'radio') {
          el.checked = snapshot[i].checked;
        } else {
          el.value = snapshot[i].value;
        }
      });
      clearAllErrors();
      syncRequired();
      syncDensityClass();
      syncMotionClass();
      persistAppearance();
      updateDirty();
    });
  }

  /* ==================== 九、保存快捷键 ==================== */
  document.addEventListener('keydown', function (e) {
    if (!(e.metaKey || e.ctrlKey) || String(e.key).toLowerCase() !== 's') { return; }
    if (modal && !modal.hidden) {
      e.preventDefault();
      return;
    }
    if (!topSaveBtn) { return; }
    e.preventDefault();
    topSaveBtn.click();
  });

  /* ==================== 十、主题入口与当前主题 ==================== */
  function themeLabel(choice) {
    if (choice === 'dark') { return '深色'; }
    if (choice === 'light') { return '浅色'; }
    return '跟随系统';
  }

  function syncThemeLabel() {
    var choice = (window.dshTheme && window.dshTheme.getChoice) ?
      window.dshTheme.getChoice() : (document.documentElement.dataset.themeChoice || 'auto');
    if (currentTheme) { currentTheme.textContent = themeLabel(choice); }
  }

  document.addEventListener('themechange', syncThemeLabel);
  syncThemeLabel();

  if (openThemeBtn) {
    var themeMenu = byId('theme-menu');
    openThemeBtn.addEventListener('click', function (e) {
      var trigger = document.querySelector('[data-theme-select]');
      if (!trigger) { return; }
      e.stopPropagation();
      trigger.click();
    });
    if (themeMenu && window.MutationObserver) {
      new MutationObserver(function () {
        openThemeBtn.setAttribute('aria-expanded', themeMenu.hidden ? 'false' : 'true');
      }).observe(themeMenu, { attributes: true, attributeFilter: ['hidden'] });
    }
  }

  /* ==================== 十一、伪交互提示层 ==================== */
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
    if (lastFocus && document.contains(lastFocus)) {
      try { lastFocus.focus(); } catch (err) { /* 元素已不可聚焦时忽略 */ }
    }
    lastFocus = null;
  }

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest ? e.target.closest('[data-pseudo]') : null;
    if (trigger) {
      e.preventDefault();
      openModal(trigger.getAttribute('data-pseudo') || '该操作');
      return;
    }
    if (e.target.closest && e.target.closest('[data-modal-close]')) {
      closeModal();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (!modal || modal.hidden) { return; }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key === 'Tab') {
      var focusables = $$('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', modal)
        .filter(function (el) {
          return el.getClientRects().length > 0 && !el.closest('svg') && el.tabIndex >= 0;
        });
      if (!focusables.length) { return; }
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  /* ==================== 启动 ==================== */
  restoreAppearance();
  captureSnapshot();
  syncRequired();
  updateDirty();
})();

