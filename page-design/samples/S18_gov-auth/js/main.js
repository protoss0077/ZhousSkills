/* ==========================================================================
   S18 · gov-auth —— 登录 / 注册
   真实实现：登录-注册 Tab 切换（点击 + 方向键）、密码可见性、验证码刷新、
             两套表单的失焦校验 / 提交校验 / 错误汇总聚焦与跳转、记住我、
             伪交互提示层、主题吸顶偏移同步
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------- 基础工具 ---------------- */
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

  /* ---------------- 吸顶偏移（通-3） ---------------- */
  (function syncStickyOffset() {
    function sync() {
      var top = document.querySelector('.topbar');
      if (!top) { return; }
      var h = top.offsetHeight + 8;
      document.documentElement.style.setProperty('--sticky-offset', h + 'px');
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
    if (e.target.closest('[data-modal-close]')) {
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

  /* ---------------- 登录 / 注册 Tab ---------------- */
  var tabs = $all('[role="tab"]');
  var panels = tabs.map(function (tab) {
    return document.getElementById(tab.getAttribute('aria-controls'));
  });

  function activateTab(tab, moveFocus) {
    tabs.forEach(function (t, i) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      t.classList.toggle('is-active', on);
      if (panels[i]) { panels[i].hidden = !on; }
    });
    if (moveFocus) { tab.focus(); }
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () { activateTab(tab, false); });
    tab.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight') { next = tabs[(index + 1) % tabs.length]; }
      else if (e.key === 'ArrowLeft') { next = tabs[(index - 1 + tabs.length) % tabs.length]; }
      else if (e.key === 'Home') { next = tabs[0]; }
      else if (e.key === 'End') { next = tabs[tabs.length - 1]; }
      if (next) {
        e.preventDefault();
        activateTab(next, true);
      }
    });
  });

  /* ---------------- 密码可见性 ---------------- */
  $all('.textfield__toggle').forEach(function (btn) {
    var field = btn.closest('.textfield');
    var input = field ? field.querySelector('.textfield__input') : null;
    if (!input) { return; }
    var eye = btn.querySelector('.icon--eye');
    var eyeOff = btn.querySelector('.icon--eye-off');
    btn.addEventListener('click', function () {
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-pressed', show ? 'true' : 'false');
      btn.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
      if (eye) { eye.hidden = show; }
      if (eyeOff) { eyeOff.hidden = !show; }
    });
  });

  /* ---------------- 验证码 ---------------- */
  var captchaCode = document.getElementById('captcha-code');
  var captchaInput = document.getElementById('login-captcha');
  var captchaBtn = document.getElementById('btn-captcha');

  function setCaptcha(code) {
    if (!captchaCode) { return; }
    captchaCode.textContent = code;
    captchaCode.setAttribute('aria-label', '图形验证码：' + code);
  }

  function nextCaptcha() {
    var prev = captchaCode ? captchaCode.textContent.trim() : '';
    var code = prev;
    while (code === prev) {
      code = String(Math.floor(1000 + Math.random() * 9000));
    }
    return code;
  }

  if (captchaBtn && captchaCode) {
    captchaBtn.addEventListener('click', function () {
      setCaptcha(nextCaptcha());
      if (captchaInput) {
        captchaInput.value = '';
        var wrap = captchaInput.closest('[data-field]');
        if (wrap) { clearError(wrap); }
        captchaInput.focus();
        var loginForm = document.getElementById('login-form');
        if (loginForm) { refreshSummary(loginForm); }
      }
    });
  }

  /* ---------------- 校验规则 ---------------- */
  function passwordRule(key, label) {
    return {
      key: key,
      label: label,
      check: function () {
        var v = val(key);
        if (!v) { return '请输入' + label; }
        if (v.length < 8 || v.length > 20) { return label + '需为 8–20 位'; }
        if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) { return label + '需同时包含字母和数字'; }
        return '';
      }
    };
  }

  var RULES = {
    'login-form': [
      { key: 'login-account', label: '登录账号', check: function () {
        var v = val('login-account');
        if (!v) { return '请输入账号、手机号或身份证号'; }
        if (/^\d{17}[\dXx]$/.test(v)) { return ''; }
        if (/^1[3-9]\d{9}$/.test(v)) { return ''; }
        if (/^\d{17}[A-Za-z]$/.test(v)) { return '身份证号末位只能为数字或 X'; }
        if (/^\d+$/.test(v)) { return '账号格式不正确：数字账号需为 11 位手机号或 18 位身份证号'; }
        if (/\s/.test(v)) { return '统一账号不能包含空格'; }
        if (v.length < 4 || v.length > 30) { return '统一账号需为 4–30 个字符'; }
        return '';
      } },
      passwordRule('login-password', '密码'),
      { key: 'login-captcha', label: '验证码', check: function () {
        var v = val('login-captcha');
        if (!v) { return '请输入验证码'; }
        if (!/^\d{4}$/.test(v)) { return '验证码为 4 位数字'; }
        var code = captchaCode ? captchaCode.textContent.trim() : '';
        if (v !== code) { return '验证码不正确，请重新输入或换一张'; }
        return '';
      } }
    ],
    'register-form': [
      { key: 'register-name', label: '姓名', check: function () {
        var v = val('register-name');
        if (!v) { return '请输入姓名'; }
        if (v.length < 2 || v.length > 20) { return '姓名需为 2–20 个字符'; }
        return '';
      } },
      { key: 'register-phone', label: '手机号', check: function () {
        var v = val('register-phone');
        if (!v) { return '请输入手机号'; }
        return /^1[3-9]\d{9}$/.test(v) ? '' : '手机号需为 11 位，且以 1 开头';
      } },
      { key: 'register-email', label: '电子邮箱', check: function () {
        var v = val('register-email');
        if (!v) { return '请输入电子邮箱'; }
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : '请输入有效的电子邮箱地址';
      } },
      passwordRule('register-password', '设置密码'),
      { key: 'register-confirm', label: '确认密码', check: function () {
        var v = val('register-confirm');
        if (!v) { return '请再次输入密码'; }
        return v === val('register-password') ? '' : '两次输入的密码不一致';
      } },
      { key: 'register-terms', label: '服务协议', check: function () {
        return isChecked('register-terms') ? '' : '请阅读并勾选同意服务协议与隐私政策';
      } }
    ]
  };

  var FORM_IDS = Object.keys(RULES);

  function wrapOf(form, key) {
    return form.querySelector('[data-field="' + key + '"]');
  }

  function ensureDescribedBy(el, errId) {
    var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (ids.indexOf(errId) === -1) { ids.push(errId); }
    el.setAttribute('aria-describedby', ids.join(' '));
  }

  function setError(form, key, message) {
    var wrap = wrapOf(form, key);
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

  function clearError(wrap) {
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

  function ruleOf(form, key) {
    var list = RULES[form.id] || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === key) { return list[i]; }
    }
    return null;
  }

  function validateOne(form, rule) {
    var message = rule.check();
    if (message) {
      setError(form, rule.key, message);
      return message;
    }
    clearError(wrapOf(form, rule.key));
    return '';
  }

  function validateForm(form) {
    var errors = [];
    (RULES[form.id] || []).forEach(function (rule) {
      var message = validateOne(form, rule);
      if (message) {
        errors.push({ key: rule.key, label: rule.label, message: message });
      }
    });
    return errors;
  }

  /* ---------------- 错误汇总 ---------------- */
  function summaryParts(form) {
    var summary = form.querySelector('.error-summary');
    return {
      summary: summary,
      list: summary ? summary.querySelector('.error-summary__list') : null,
      count: summary ? summary.querySelector('.error-summary__title strong') : null
    };
  }

  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function showSummary(form, errors) {
    var parts = summaryParts(form);
    if (!parts.summary || !parts.list) { return; }
    if (parts.count) { parts.count.textContent = String(errors.length); }
    parts.list.innerHTML = errors.map(function (err) {
      return '<li><a href="#" data-error-target="' + esc(err.key) + '">' +
        esc(err.label) + '：' + esc(err.message) + '</a></li>';
    }).join('');
    parts.summary.hidden = false;
    parts.summary.setAttribute('tabindex', '-1');
  }

  function hideSummary(form) {
    var parts = summaryParts(form);
    if (parts.summary) { parts.summary.hidden = true; }
  }

  function refreshSummary(form) {
    var parts = summaryParts(form);
    if (!parts.summary || parts.summary.hidden) { return; }
    var errors = [];
    (RULES[form.id] || []).forEach(function (rule) {
      var message = rule.check();
      if (message) { errors.push({ key: rule.key, label: rule.label, message: message }); }
    });
    if (errors.length) { showSummary(form, errors); }
    else { hideSummary(form); }
  }

  function focusSummary(form) {
    var parts = summaryParts(form);
    if (!parts.summary) { return; }
    parts.summary.focus({ preventScroll: true });
    parts.summary.scrollIntoView({ block: 'start' });
  }

  $all('form').forEach(function (form) {
    var rules = RULES[form.id];
    if (!rules) { return; }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var errors = validateForm(form);
      if (errors.length) {
        showSummary(form, errors);
        focusSummary(form);
        return;
      }
      hideSummary(form);
      openModal(form.id === 'login-form' ? '登录并进入' : '完成注册');
    });

    form.addEventListener('focusout', function (e) {
      var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
      if (!wrap || !form.contains(wrap)) { return; }
      var rule = ruleOf(form, wrap.getAttribute('data-field'));
      if (rule) { validateOne(form, rule); }
    });

    form.addEventListener('input', function (e) {
      var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
      if (wrap) {
        var rule = ruleOf(form, wrap.getAttribute('data-field'));
        if (rule && wrap.classList.contains('is-error')) { validateOne(form, rule); }
      }
      refreshSummary(form);
    });

    form.addEventListener('change', function (e) {
      var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
      if (wrap) {
        var rule = ruleOf(form, wrap.getAttribute('data-field'));
        if (rule) { validateOne(form, rule); }
      }
      refreshSummary(form);
    });
  });

  /* ---------------- 错误汇总链接：切到对应表单并聚焦字段 ---------------- */
  document.addEventListener('click', function (e) {
    var link = e.target.closest ? e.target.closest('a[data-error-target]') : null;
    if (!link) { return; }
    e.preventDefault();
    var target = document.getElementById(link.getAttribute('data-error-target'));
    if (!target) { return; }
    var panel = target.closest('[role="tabpanel"]');
    if (panel && panel.hidden) {
      var tab = document.querySelector('[role="tab"][aria-controls="' + panel.id + '"]');
      if (tab) { activateTab(tab, false); }
    }
    if (typeof target.focus === 'function') { target.focus({ preventScroll: true }); }
    target.scrollIntoView({ block: 'center' });
  });
})();
