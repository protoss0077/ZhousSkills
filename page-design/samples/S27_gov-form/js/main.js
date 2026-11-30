/* ==========================================================================
   S27 · gov-form —— 办事表单（长表单分段）
   真实实现：吸顶偏移、分段锚点 + scrollspy、本地草稿保存/恢复/丢弃、
             失焦与提交校验（必填 / 格式 / 跨字段）、错误汇总聚焦与跳转、
             送达方式条件字段、伪交互提示层
   ========================================================================== */
(function () {
  'use strict';

  function $(selector, scope) { return (scope || document).querySelector(selector); }
  function $all(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }
  function v(id) {
    var el = document.getElementById(id);
    return el ? String(el.value).trim() : '';
  }
  function numOf(id) {
    var raw = v(id);
    if (raw === '') { return null; }
    var n = Number(raw);
    return isFinite(n) ? n : null;
  }
  function checked(id) {
    var el = document.getElementById(id);
    return !!(el && el.checked);
  }
  function radioVal(name) {
    var el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : '';
  }

  var form = document.getElementById('gov-form');
  if (!form) { return; }

  /* ---------------- 吸顶偏移：顶栏 + 锚点条高度动态计算 ---------------- */
  var topbar = $('.topbar');
  var anchors = $('.anchors');
  var stickyOffsetPx = 0;

  function syncStickyOffset() {
    var h = (topbar ? topbar.offsetHeight : 0) + (anchors ? anchors.offsetHeight : 0) + 8;
    stickyOffsetPx = h;
    document.documentElement.style.setProperty('--sticky-offset', h + 'px');
    return h;
  }

  window.addEventListener('resize', syncStickyOffset);
  window.addEventListener('load', syncStickyOffset);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncStickyOffset).catch(function () {});
  }
  syncStickyOffset();

  /* ---------------- 分段锚点 + scrollspy ---------------- */
  var sections = $all('.form-section[id]');
  var navLinks = $all('.anchors__link');
  var spySuppressUntil = 0;
  var spyTicking = false;

  function setActive(id) {
    navLinks.forEach(function (link) {
      var on = link.getAttribute('href') === '#' + id;
      link.classList.toggle('is-active', on);
      if (on) { link.setAttribute('aria-current', 'true'); }
      else { link.removeAttribute('aria-current'); }
    });
  }

  function computeActive() {
    if (Date.now() < spySuppressUntil) { return; }
    var y = window.scrollY || window.pageYOffset || 0;
    var limit = y + stickyOffsetPx + 16;
    var found = null;
    sections.forEach(function (section) {
      var top = section.getBoundingClientRect().top + y;
      if (top <= limit) { found = section; }
    });
    var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (found && maxScroll > 0 && y >= maxScroll - 4) {
      found = sections[sections.length - 1];
    }
    setActive(found ? found.id : '');
  }

  function onScroll() {
    if (spyTicking) { return; }
    spyTicking = true;
    window.requestAnimationFrame(function () {
      spyTicking = false;
      computeActive();
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });

  navLinks.forEach(function (link) {
    link.addEventListener('click', function (e) {
      var id = (link.getAttribute('href') || '').slice(1);
      var target = id ? document.getElementById(id) : null;
      if (!target) { return; }
      e.preventDefault();
      var top = target.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) - syncStickyOffset();
      window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'smooth' });
      setActive(id);
      spySuppressUntil = Date.now() + 900;
      try { history.replaceState(null, '', '#' + id); } catch (err) { /* file:// 忽略 */ }
      window.setTimeout(computeActive, 950);
    });
  });

  /* ---------------- 深链校准：直接打开 #sec-* 时也让开吸顶栈 ---------------- */
  function adjustHashTarget() {
    var hash = window.location.hash;
    if (!hash || hash.length < 2) { return; }
    var target = document.getElementById(hash.slice(1));
    if (!target || !target.classList.contains('form-section')) { return; }
    var y = window.scrollY || window.pageYOffset || 0;
    var top = target.getBoundingClientRect().top + y - syncStickyOffset();
    var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    top = Math.max(0, Math.min(top, maxScroll));
    if (Math.abs(y - top) > 1) {
      window.scrollTo({ top: top, behavior: 'auto' });
    }
    setActive(target.id);
  }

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
    var pseudo = e.target.closest ? e.target.closest('[data-pseudo]') : null;
    if (pseudo) {
      e.preventDefault();
      openModal(pseudo.getAttribute('data-pseudo'));
      return;
    }
    if (e.target.closest && e.target.closest('[data-modal-close]')) { closeModal(); }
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

  /* ---------------- 本地草稿 ---------------- */
  var DRAFT_KEY = 's27-form-draft';
  var draftBanner = document.getElementById('draft-banner');
  var draftTime = document.getElementById('draft-time');
  var draftStatus = document.getElementById('draft-status');
  var draftRestore = document.getElementById('draft-restore');
  var draftDiscard = document.getElementById('draft-discard');
  var saveBtn = document.getElementById('btn-save');
  var saveToast = document.getElementById('save-toast');
  var saveToastText = document.getElementById('save-toast-text');
  var saveToastTimer = null;

  function showSaveToast(text, isError) {
    if (!saveToast) { return; }
    if (saveToastText) { saveToastText.textContent = text; }
    saveToast.classList.toggle('is-error', !!isError);
    saveToast.hidden = false;
    if (saveToastTimer) { window.clearTimeout(saveToastTimer); }
    saveToastTimer = window.setTimeout(function () { saveToast.hidden = true; }, 3000);
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function nowText() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function readDraft() {
    try {
      var raw = localStorage.getItem(DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function collectDraft() {
    var data = { savedAt: nowText(), fields: {}, checks: {} };
    $all('input, select, textarea', form).forEach(function (el) {
      if (!el.name || ['submit', 'button', 'reset'].indexOf(el.type) !== -1) { return; }
      if (el.type === 'checkbox' || el.type === 'radio') {
        data.checks[el.id] = !!el.checked;
      } else {
        data.fields[el.id] = el.value;
      }
    });
    return data;
  }

  function setDraftStatus(text, saved) {
    if (!draftStatus) { return; }
    draftStatus.textContent = text;
    draftStatus.classList.toggle('is-saved', !!saved);
  }

  function saveDraft() {
    var data = collectDraft();
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch (err) {
      setDraftStatus('草稿保存失败：本机存储不可用', false);
      showSaveToast('草稿保存失败：本机存储不可用', true);
      return false;
    }
    if (draftTime) { draftTime.textContent = data.savedAt; }
    setDraftStatus('草稿存于本机 · ' + data.savedAt, true);
    showSaveToast('草稿存于本机 · ' + data.savedAt);
    return true;
  }

  function applyDraft(data) {
    if (!data) { return; }
    $all('input, select, textarea', form).forEach(function (el) {
      if (el.type === 'checkbox' || el.type === 'radio') {
        if (Object.prototype.hasOwnProperty.call(data.checks || {}, el.id)) {
          el.checked = !!data.checks[el.id];
        }
      } else if (Object.prototype.hasOwnProperty.call(data.fields || {}, el.id)) {
        el.value = data.fields[el.id];
      }
    });
    updateConditional();
    clearAllErrors();
    hideSummary();
    updateNoteCount();
    updateRatio();
  }

  function showStoredDraft(data) {
    if (!data || !data.savedAt) { return; }
    if (draftTime) { draftTime.textContent = data.savedAt; }
    if (draftBanner) { draftBanner.hidden = false; }
    setDraftStatus('本地草稿 · ' + data.savedAt, true);
  }

  function bindSpaceAction(link) {
    if (!link) { return; }
    link.addEventListener('keydown', function (e) {
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        link.click();
      }
    });
  }
  bindSpaceAction(draftRestore);
  bindSpaceAction(draftDiscard);

  if (saveBtn) {
    saveBtn.addEventListener('click', function (e) {
      e.preventDefault();
      saveDraft();
    });
  }

  if (draftRestore) {
    draftRestore.addEventListener('click', function (e) {
      e.preventDefault();
      var data = readDraft();
      if (!data) {
        if (draftBanner) { draftBanner.hidden = true; }
        setDraftStatus('本地草稿已不存在', false);
        return;
      }
      applyDraft(data);
      if (draftBanner) { draftBanner.hidden = true; }
      setDraftStatus('已恢复草稿 · ' + data.savedAt, true);
      showSaveToast('已恢复草稿 · ' + data.savedAt);
      var first = document.getElementById('applicant-name');
      if (first) {
        first.focus({ preventScroll: true });
        first.scrollIntoView({ block: 'center', inline: 'nearest' });
      }
    });
  }

  if (draftDiscard) {
    draftDiscard.addEventListener('click', function (e) {
      e.preventDefault();
      try { localStorage.removeItem(DRAFT_KEY); } catch (err) { /* 忽略 */ }
      if (draftBanner) { draftBanner.hidden = true; }
      setDraftStatus('已丢弃本地草稿', false);
      showSaveToast('已丢弃本地草稿');
      if (saveBtn) { saveBtn.focus({ preventScroll: true }); }
    });
  }

  /* ---------------- 条件字段与派生数值 ---------------- */
  var agentFields = document.getElementById('agent-fields');
  var mailField = document.getElementById('mail-field');
  var note = document.getElementById('apply-note');
  var noteCount = document.getElementById('note-count');
  var ratioEl = document.getElementById('equip-ratio');

  function updateConditional() {
    var agent = radioVal('applicantKind') === 'agent';
    if (agentFields) { agentFields.hidden = !agent; }
    if (!agent) { clearError('agent-name'); clearError('agent-phone'); }

    var mail = radioVal('delivery') === 'mail';
    if (mailField) { mailField.hidden = !mail; }
    if (!mail) { clearError('mail-address'); }
  }

  function updateNoteCount() {
    if (!note || !noteCount) { return; }
    noteCount.textContent = String(note.value.trim().length);
  }

  function updateRatio() {
    if (!ratioEl) { return; }
    var total = numOf('total-invest');
    var equip = numOf('equip-invest');
    if (total !== null && total > 0 && equip !== null) {
      ratioEl.textContent = (equip / total * 100).toFixed(1) + '%';
    } else {
      ratioEl.textContent = '—';
    }
  }

  /* ---------------- 校验规则（同一字段只有一套口径） ---------------- */
  function isRealDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) { return false; }
    var y = Number(value.slice(0, 4));
    var m = Number(value.slice(5, 7));
    var d = Number(value.slice(8, 10));
    var dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  var RULES = [
    { key: 'applicant-name', label: '申请人姓名', focus: 'applicant-name', check: function () {
      var val = v('applicant-name');
      if (!val) { return '请输入申请人姓名'; }
      if (!/^[\u4e00-\u9fa5·]{2,20}$/.test(val)) { return '申请人姓名需为 2–20 个汉字'; }
      return '';
    } },
    { key: 'cert-type', label: '证件类型', focus: 'cert-type', check: function () {
      return v('cert-type') ? '' : '请选择证件类型';
    } },
    { key: 'cert-no', label: '证件号码', focus: 'cert-no', check: function () {
      var val = v('cert-no');
      if (!val) { return '请输入证件号码'; }
      if (v('cert-type') === '居民身份证') {
        return /^\d{17}[\dXx]$/.test(val) ? '' : '居民身份证号需为 18 位，末位可为 X';
      }
      return /^[A-Za-z0-9]{6,30}$/.test(val) ? '' : '其他证件号码需为 6–30 位字母或数字';
    } },
    { key: 'applicant-kind', label: '办理方式', focus: 'applicant-kind-self', check: function () {
      return radioVal('applicantKind') ? '' : '请选择本人办理或委托代办';
    } },
    { key: 'agent-name', label: '代理人姓名', focus: 'agent-name', check: function () {
      if (radioVal('applicantKind') !== 'agent') { return ''; }
      var val = v('agent-name');
      if (!val) { return '请输入代理人姓名'; }
      if (!/^[\u4e00-\u9fa5·]{2,20}$/.test(val)) { return '代理人姓名需为 2–20 个汉字'; }
      return '';
    } },
    { key: 'agent-phone', label: '代理人手机号', focus: 'agent-phone', check: function () {
      if (radioVal('applicantKind') !== 'agent') { return ''; }
      var val = v('agent-phone');
      if (!val) { return '请输入代理人手机号'; }
      return /^1[3-9]\d{9}$/.test(val) ? '' : '代理人手机号需为 11 位，且以 1 开头';
    } },
    { key: 'phone', label: '手机号码', focus: 'phone', check: function () {
      var val = v('phone');
      if (!val) { return '请输入手机号码'; }
      return /^1[3-9]\d{9}$/.test(val) ? '' : '手机号码需为 11 位，且以 1 开头';
    } },
    { key: 'email', label: '电子邮箱', focus: 'email', check: function () {
      var val = v('email');
      if (!val) { return '请输入电子邮箱'; }
      return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(val) ? '' : '请输入有效的电子邮箱地址';
    } },
    { key: 'address', label: '通讯地址', focus: 'address', check: function () {
      var val = v('address');
      if (!val) { return '请输入通讯地址'; }
      return val.length >= 6 ? '' : '通讯地址至少 6 个字符';
    } },
    { key: 'postcode', label: '邮政编码', focus: 'postcode', check: function () {
      var val = v('postcode');
      if (!val) { return '请输入邮政编码'; }
      return /^\d{6}$/.test(val) ? '' : '邮政编码需为 6 位数字';
    } },
    { key: 'matter', label: '办理事项', focus: 'matter', check: function () {
      return v('matter') ? '' : '请选择办理事项';
    } },
    { key: 'project-name', label: '项目名称', focus: 'project-name', check: function () {
      var val = v('project-name');
      if (!val) { return '请输入项目名称'; }
      return val.length >= 4 ? '' : '项目名称至少 4 个字符';
    } },
    { key: 'total-invest', label: '项目总投资', focus: 'total-invest', check: function () {
      var n = numOf('total-invest');
      if (n === null) { return '请输入项目总投资'; }
      if (n <= 0) { return '项目总投资需大于 0'; }
      return '';
    } },
    { key: 'equip-invest', label: '设备投资', focus: 'equip-invest', check: function () {
      var n = numOf('equip-invest');
      if (n === null) { return '请输入设备投资'; }
      if (n < 0) { return '设备投资不能为负数'; }
      var total = numOf('total-invest');
      if (total !== null && total > 0 && n > total) { return '设备投资不得超过项目总投资'; }
      return '';
    } },
    { key: 'start-date', label: '计划开工日期', focus: 'start-date', check: function () {
      var val = v('start-date');
      if (!val) { return '请选择计划开工日期'; }
      return isRealDate(val) ? '' : '请选择有效的开工日期（如 2026-12-15）';
    } },
    { key: 'end-date', label: '计划竣工日期', focus: 'end-date', check: function () {
      var val = v('end-date');
      if (!val) { return '请选择计划竣工日期'; }
      if (!isRealDate(val)) { return '请选择有效的竣工日期（如 2027-06-30）'; }
      var start = v('start-date');
      if (isRealDate(start) && val <= start) { return '计划竣工日期须晚于计划开工日期'; }
      return '';
    } },
    { key: 'material-confirm', label: '材料真实性承诺', focus: 'material-confirm', check: function () {
      return checked('material-confirm') ? '' : '请勾选材料真实性承诺';
    } },
    { key: 'delivery', label: '送达方式', focus: 'delivery-electronic', check: function () {
      return radioVal('delivery') ? '' : '请选择送达方式';
    } },
    { key: 'mail-address', label: '邮寄收件地址', focus: 'mail-address', check: function () {
      if (radioVal('delivery') !== 'mail') { return ''; }
      var val = v('mail-address');
      if (!val) { return '请填写邮寄收件地址'; }
      return val.length >= 6 ? '' : '邮寄收件地址至少 6 个字符';
    } },
    { key: 'promise-true', label: '信息与材料承诺', focus: 'promise-true', check: function () {
      return checked('promise-true') ? '' : '请勾选信息与材料真实性承诺';
    } },
    { key: 'promise-read', label: '办事须知知悉', focus: 'promise-read', check: function () {
      return checked('promise-read') ? '' : '请勾选已阅读办事须知';
    } },
    { key: 'sign-name', label: '申请人签名', focus: 'sign-name', check: function () {
      var val = v('sign-name');
      if (!val) { return '请输入申请人签名'; }
      var name = v('applicant-name');
      if (name && val !== name) { return '电子签名须与申请人姓名一致'; }
      return '';
    } },
    { key: 'apply-note', label: '补充说明', focus: 'apply-note', check: function () {
      if (!note) { return ''; }
      return note.value.trim().length > 200 ? '补充说明最多 200 字' : '';
    } }
  ];

  function ruleOf(key) {
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i].key === key) { return RULES[i]; }
    }
    return null;
  }
  function fieldOf(key) { return form.querySelector('[data-field="' + key + '"]'); }

  function ensureDescribed(el, id) {
    if (!el || !id) { return; }
    var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (ids.indexOf(id) === -1) { ids.push(id); }
    el.setAttribute('aria-describedby', ids.join(' '));
  }
  function removeDescribed(el, id) {
    if (!el || !id) { return; }
    var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
      .filter(function (x) { return x !== id; });
    if (ids.length) { el.setAttribute('aria-describedby', ids.join(' ')); }
    else { el.removeAttribute('aria-describedby'); }
  }

  function setError(key, message) {
    var wrap = fieldOf(key);
    if (!wrap) { return; }
    wrap.classList.add('is-error');
    var err = wrap.querySelector('.field__error');
    if (err) {
      err.textContent = message;
      err.hidden = false;
    }
    $all('input, select, textarea', wrap).forEach(function (el) {
      el.setAttribute('aria-invalid', 'true');
      if (err && err.id) { ensureDescribed(el, err.id); }
    });
  }

  function clearError(key) {
    var wrap = fieldOf(key);
    if (!wrap) { return; }
    wrap.classList.remove('is-error');
    var err = wrap.querySelector('.field__error');
    if (err) {
      err.textContent = '';
      err.hidden = true;
    }
    $all('input, select, textarea', wrap).forEach(function (el) {
      el.removeAttribute('aria-invalid');
      if (err && err.id) { removeDescribed(el, err.id); }
    });
  }

  function clearAllErrors() {
    RULES.forEach(function (rule) { clearError(rule.key); });
  }

  function validateKey(key) {
    var rule = ruleOf(key);
    if (!rule) { return ''; }
    var message = rule.check();
    if (message) { setError(key, message); return message; }
    clearError(key);
    return '';
  }

  function validateAll() {
    var errors = [];
    RULES.forEach(function (rule) {
      var message = rule.check();
      if (message) {
        setError(rule.key, message);
        errors.push({ key: rule.key, label: rule.label, focus: rule.focus, message: message });
      } else {
        clearError(rule.key);
      }
    });
    return errors;
  }

  /* ---------------- 错误汇总 ---------------- */
  var summary = document.getElementById('error-summary');
  var summaryList = document.getElementById('error-list');
  var summaryCount = document.getElementById('error-count');

  function renderSummary(errors) {
    if (!summaryList) { return; }
    summaryList.innerHTML = '';
    errors.forEach(function (err) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.setAttribute('href', '#' + err.focus);
      a.setAttribute('data-error-target', err.key);
      a.textContent = err.label + '：' + err.message;
      li.appendChild(a);
      summaryList.appendChild(li);
    });
  }

  function showSummary(errors) {
    if (!summary) { return; }
    if (summaryCount) { summaryCount.textContent = String(errors.length); }
    renderSummary(errors);
    summary.hidden = false;
  }

  function hideSummary() {
    if (summary) { summary.hidden = true; }
    if (summaryList) { summaryList.innerHTML = ''; }
    if (summaryCount) { summaryCount.textContent = '0'; }
  }

  function revalidateActive() {
    $all('.field.is-error', form).forEach(function (wrap) {
      validateKey(wrap.getAttribute('data-field'));
    });
  }

  /* 汇总已出现时全量重算，保证字段文案、aria-invalid 与汇总条数同源 */
  function liveValidate() {
    if (summary && !summary.hidden) {
      var errors = validateAll();
      if (errors.length) { showSummary(errors); }
      else { hideSummary(); }
      return;
    }
    revalidateActive();
  }

  function focusSummary() {
    if (!summary) { return; }
    summary.focus({ preventScroll: true });
    summary.scrollIntoView({ block: 'start', inline: 'start' });
  }

  if (summaryList) {
    summaryList.addEventListener('click', function (e) {
      var link = e.target.closest ? e.target.closest('a[data-error-target]') : null;
      if (!link) { return; }
      e.preventDefault();
      var key = link.getAttribute('data-error-target');
      var rule = ruleOf(key);
      if (!rule) { return; }
      var target = document.getElementById(rule.focus);
      if (!target) { return; }
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'center', inline: 'nearest' });
    });
  }

  /* ---------------- 事件接线 ---------------- */
  form.addEventListener('focusout', function (e) {
    var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
    if (!wrap || !form.contains(wrap)) { return; }
    if (e.target.type === 'radio') { return; }
    if (e.relatedTarget && wrap.contains(e.relatedTarget)) { return; }
    validateKey(wrap.getAttribute('data-field'));
    liveValidate();
  });

  form.addEventListener('input', function (e) {
    var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
    if (wrap && wrap.classList.contains('is-error')) {
      validateKey(wrap.getAttribute('data-field'));
    }
    liveValidate();
    if (e.target.id === 'apply-note') { updateNoteCount(); }
    if (e.target.id === 'total-invest' || e.target.id === 'equip-invest') { updateRatio(); }
  });

  form.addEventListener('change', function (e) {
    updateConditional();
    var wrap = e.target.closest ? e.target.closest('[data-field]') : null;
    if (wrap) { validateKey(wrap.getAttribute('data-field')); }
    liveValidate();
  });

  if (note) { note.addEventListener('input', updateNoteCount); }

  /* 防止失焦插入错误文案导致按钮位移，吞掉首次点击 */
  $all('.form-actions__buttons .btn, button[data-pseudo]', form).forEach(function (btn) {
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var errors = validateAll();
    if (errors.length) {
      showSummary(errors);
      focusSummary();
      return;
    }
    hideSummary();
    openModal('提交申请');
  });

  /* ---------------- 启动 ---------------- */
  showStoredDraft(readDraft());
  updateConditional();
  updateNoteCount();
  updateRatio();
  computeActive();
  adjustHashTarget();

  window.addEventListener('hashchange', adjustHashTarget);
  window.addEventListener('load', function () {
    syncStickyOffset();
    adjustHashTarget();
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      syncStickyOffset();
      adjustHashTarget();
    }).catch(function () {});
  }
})();
