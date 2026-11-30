/* ==========================================================================
   S07 · m3-login —— 登录 / 注册
   真实实现的交互：登录/注册 Tab 切换（点击 + 方向键）、密码显示切换、
                  验证码换一张、两个表单的失焦校验 + 提交前校验 + 错误汇总、
                  统一伪交互提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var byId = function (id) { return document.getElementById(id); };

  /* ==================== 一、登录 / 注册 Tab ==================== */
  var tabLogin = byId('tab-login');
  var tabRegister = byId('tab-register');
  var panelLogin = byId('panel-login');
  var panelRegister = byId('panel-register');
  var pageTitle = byId('page-title');
  var pageSubtitle = byId('page-subtitle');
  var tablist = $('[role="tablist"]');

  var TABS = [
    { key: 'login', tab: tabLogin, panel: panelLogin,
      title: '登录 Zhous 账户', subtitle: '使用手机号或邮箱登录，或创建一个新账户' },
    { key: 'register', tab: tabRegister, panel: panelRegister,
      title: '创建 Zhous 账户', subtitle: '填写基本信息，几分钟即可开始使用' }
  ];

  function activateTab(key, moveFocus) {
    TABS.forEach(function (item) {
      var on = item.key === key;
      item.tab.setAttribute('aria-selected', on ? 'true' : 'false');
      item.tab.tabIndex = on ? 0 : -1;
      item.panel.hidden = !on;
      if (on) {
        pageTitle.textContent = item.title;
        pageSubtitle.textContent = item.subtitle;
        document.title = (key === 'login' ? '登录' : '注册') + ' · Zhous 账户';
      }
    });
    if (moveFocus) {
      var target = TABS.filter(function (item) { return item.key === key; })[0];
      if (target) { target.tab.focus(); }
    }
  }

  if (tablist && TABS.every(function (item) { return !!item.tab; })) {
    TABS.forEach(function (item) {
      item.tab.addEventListener('click', function () { activateTab(item.key, false); });
    });

    tablist.addEventListener('keydown', function (e) {
      var current = TABS.filter(function (item) {
        return item.tab.getAttribute('aria-selected') === 'true';
      })[0];
      if (!current) { return; }
      var index = TABS.indexOf(current);
      var next = null;
      if (e.key === 'ArrowRight') { next = TABS[(index + 1) % TABS.length]; }
      else if (e.key === 'ArrowLeft') { next = TABS[(index - 1 + TABS.length) % TABS.length]; }
      else if (e.key === 'Home') { next = TABS[0]; }
      else if (e.key === 'End') { next = TABS[TABS.length - 1]; }
      if (next) {
        e.preventDefault();
        activateTab(next.key, true);
      }
    });
  }

  /* ==================== 二、密码显示切换 ==================== */
  Array.prototype.forEach.call(document.querySelectorAll('.textfield__toggle'), function (btn) {
    var field = btn.closest('.textfield');
    var input = field ? field.querySelector('.textfield__input') : null;
    if (!input) { return; }
    var base = btn.id === 'toggle-reg-confirm' ? '确认密码' : '密码';
    btn.addEventListener('click', function () {
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-pressed', show ? 'true' : 'false');
      btn.setAttribute('aria-label', (show ? '隐藏' : '显示') + base);
    });
  });

  /* ==================== 三、验证码 ==================== */
  var captchaCodeEl = byId('captcha-code');
  var captchaBtn = byId('btn-captcha');
  var currentCode = captchaCodeEl ? captchaCodeEl.textContent.trim() : '';

  function randomCode() {
    var out = '';
    for (var i = 0; i < 4; i++) { out += String(Math.floor(Math.random() * 10)); }
    return out;
  }

  if (captchaBtn && captchaCodeEl) {
    captchaBtn.addEventListener('click', function () {
      currentCode = randomCode();
      captchaCodeEl.textContent = currentCode;
      captchaBtn.setAttribute('aria-label', '验证码 ' + currentCode + '，点击换一张');
    });
  }

  /* ==================== 四、统一错误展示工具 ==================== */
  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function val(id) {
    var el = byId(id);
    return el ? String(el.value) : '';
  }

  function createFormController(opts) {
    var form = byId(opts.formId);
    if (!form) { return null; }

    var summary = byId(opts.summaryId);
    var summaryCount = byId(opts.countId);
    var summaryList = byId(opts.listId);
    var rules = opts.rules;

    function rowOf(key) { return form.querySelector('[data-field="' + key + '"]'); }
    function controlOf(key) { return byId(key); }
    function ruleOf(key) {
      return rules.filter(function (r) { return r.key === key; })[0];
    }

    function setError(key, msg) {
      var row = rowOf(key);
      if (!row) { return; }
      row.classList.add('is-error');
      var err = row.querySelector('.textfield__error');
      if (err) { err.textContent = msg; err.hidden = false; }
      Array.prototype.forEach.call(row.querySelectorAll('input'), function (el) {
        el.setAttribute('aria-invalid', 'true');
        if (err && err.id) {
          var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
          if (ids.indexOf(err.id) === -1) { ids.push(err.id); }
          el.setAttribute('aria-describedby', ids.join(' '));
        }
      });
    }

    function clearError(key) {
      var row = rowOf(key);
      if (!row) { return; }
      row.classList.remove('is-error');
      var err = row.querySelector('.textfield__error');
      if (err) { err.textContent = ''; err.hidden = true; }
      Array.prototype.forEach.call(row.querySelectorAll('input'), function (el) {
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
      rules.forEach(function (rule) {
        var msg = validateOne(rule);
        if (msg) { errors.push({ key: rule.key, label: rule.label, msg: msg }); }
      });
      return errors;
    }

    function hideSummary() { if (summary) { summary.hidden = true; } }

    function showSummary(errors) {
      if (!summary || !summaryList || !summaryCount) { return; }
      summaryCount.textContent = String(errors.length);
      summaryList.innerHTML = errors.map(function (e) {
        var ctrl = controlOf(e.key);
        var id = ctrl ? ctrl.id : e.key;
        return '<li><a href="#' + id + '">' + esc(e.label) + '：' + esc(e.msg) + '</a></li>';
      }).join('');
      summary.hidden = false;
      summary.setAttribute('tabindex', '-1');
    }

    if (summaryList) {
      summaryList.addEventListener('click', function (e) {
        var link = e.target.closest('a');
        if (!link) { return; }
        var target = document.querySelector(link.getAttribute('href'));
        if (!target) { return; }
        e.preventDefault();
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
    }

    function revalidate(row) {
      if (!row) { return; }
      var key = row.getAttribute('data-field');
      if (row.classList.contains('is-error')) {
        var rule = ruleOf(key);
        if (rule) { validateOne(rule); }
      }
      // 密码改动时，已填写的确认密码需要一起复验（即使密码行当前无错误）
      if (key === 'reg-password') {
        var confirmRule = ruleOf('reg-confirm');
        if (confirmRule && val('reg-confirm') !== '') { validateOne(confirmRule); }
      }
    }

    form.addEventListener('input', function (e) {
      revalidate(e.target.closest('[data-field]'));
      hideSummary();
    });

    form.addEventListener('change', function (e) {
      revalidate(e.target.closest('[data-field]'));
      hideSummary();
    });

    form.addEventListener('focusout', function (e) {
      var row = e.target.closest('[data-field]');
      if (!row) { return; }
      var rule = ruleOf(row.getAttribute('data-field'));
      if (rule) { validateOne(rule); }
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var errors = validateAll();
      if (errors.length > 0) {
        showSummary(errors);
        if (summary) {
          summary.focus({ preventScroll: true });
          summary.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }
        return;
      }
      hideSummary();
      openModal(opts.action);
    });

    return {
      validateAll: validateAll,
      hideSummary: hideSummary,
      focusFirst: function () {
        var first = form.querySelector('input');
        if (first) { first.focus(); }
      }
    };
  }

  /* ==================== 五、校验规则 ==================== */
  var PHONE = /^1[3-9]\d{9}$/;
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  createFormController({
    formId: 'login-form',
    summaryId: 'login-summary',
    countId: 'login-error-count',
    listId: 'login-error-list',
    action: '登录',
    rules: [
      { key: 'login-account', label: '手机号或邮箱', check: function () {
        var v = val('login-account').trim();
        if (!v) { return '请输入手机号或邮箱'; }
        return (PHONE.test(v) || EMAIL.test(v)) ? '' : '手机号或邮箱格式不正确';
      } },
      { key: 'login-password', label: '密码', check: function () {
        var v = val('login-password');
        if (!v) { return '请输入密码'; }
        return v.length >= 6 ? '' : '密码至少 6 位';
      } },
      { key: 'login-captcha', label: '验证码', check: function () {
        var v = val('login-captcha').trim();
        if (!v) { return '请输入验证码'; }
        if (!/^\d{4}$/.test(v)) { return '验证码为 4 位数字'; }
        return v === currentCode ? '' : '验证码不正确，请重新输入';
      } }
    ]
  });

  createFormController({
    formId: 'register-form',
    summaryId: 'register-summary',
    countId: 'register-error-count',
    listId: 'register-error-list',
    action: '创建账户',
    rules: [
      { key: 'reg-name', label: '姓名', check: function () {
        return val('reg-name').trim().length >= 2 ? '' : '请填写姓名（至少 2 个字）';
      } },
      { key: 'reg-phone', label: '手机号', check: function () {
        var v = val('reg-phone').trim();
        if (!v) { return '请输入手机号'; }
        return PHONE.test(v) ? '' : '手机号格式不正确';
      } },
      { key: 'reg-email', label: '邮箱', check: function () {
        var v = val('reg-email').trim();
        if (!v) { return '请输入邮箱'; }
        return EMAIL.test(v) ? '' : '邮箱格式不正确';
      } },
      { key: 'reg-password', label: '密码', check: function () {
        var v = val('reg-password');
        if (!v) { return '请设置密码'; }
        if (v.length < 8) { return '密码至少 8 位'; }
        return (/[A-Za-z]/.test(v) && /\d/.test(v)) ? '' : '密码需同时包含字母和数字';
      } },
      { key: 'reg-confirm', label: '确认密码', check: function () {
        var v = val('reg-confirm');
        if (!v) { return '请再次输入密码'; }
        return v === val('reg-password') ? '' : '两次输入的密码不一致';
      } },
      { key: 'reg-terms', label: '服务条款', check: function () {
        var el = byId('reg-terms');
        return el && el.checked ? '' : '请先阅读并同意服务条款与隐私政策';
      } }
    ]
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
})();
