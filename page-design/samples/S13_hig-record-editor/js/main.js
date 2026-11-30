/* ==========================================================================
   S13 · hig-record-editor —— 单条记录编辑器（分栏 + 实时预览）
   真实实现的交互：实时预览、记录切换、预览模式切换、失焦校验 + 提交前校验、
                  未保存修改提示、重置、统一伪交互提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var byId = function (id) { return document.getElementById(id); };

  /* ==================== 一、记录数据 ==================== */
  var RECORDS = [
    {
      id: 'r1',
      title: 'Zhous：指标平台落地实践（2026）',
      category: '客户案例',
      customer: 'Zhous',
      summary: '从 300 个指标到 1,200 个统一口径指标，三年演进的组织与工具改造。',
      points: '一期：梳理 300 个分散指标，统一命名与口径\n二期：上线指标平台，支持自助取数\n三期：建立指标治理机制与评审流程',
      tags: '#指标平台 #数据治理 #客户案例',
      visible: true,
      featured: true,
      order: 1,
      status: 'published',
      updated: '2026-11-24'
    },
    {
      id: 'r2',
      title: 'Zhous：统一指标口径的三次返工',
      category: '客户案例',
      customer: 'Zhous',
      summary: '口径统一不是文档工作，而是组织协作方式的改造。',
      points: '第一次返工：只改了文档，没改系统\n第二次返工：口径评审缺少业务方\n第三次：建立双周口径评审会',
      tags: '#指标体系 #银行',
      visible: false,
      featured: false,
      order: 2,
      status: 'draft',
      updated: '2026-11-22'
    },
    {
      id: 'r3',
      title: 'Zhous：会员数据中台落地',
      category: '客户案例',
      customer: 'Zhous',
      summary: '会员标签、实时圈选与营销触达的一体化落地过程与踩坑记录。',
      points: '统一会员 ID，打通线上与门店\n搭建实时标签体系\n营销触达从 T+1 降到分钟级',
      tags: '#会员 #数据中台',
      visible: true,
      featured: false,
      order: 3,
      status: 'published',
      updated: '2026-11-18'
    }
  ];

  var CATEGORY_OPTIONS = ['客户案例', '研究报告', '方法论'];
  var currentId = RECORDS[0].id;

  /* ==================== 二、元素引用 ==================== */
  var form = byId('record-form');
  var recordList = byId('record-list');
  var recordCount = byId('record-count');
  var dirtyState = byId('dirty-state');
  var summaryCounter = byId('summary-counter');
  var errorSummary = byId('error-summary');
  var errorCount = byId('error-count');
  var errorList = byId('error-list');
  var previewFrame = byId('preview-frame');
  var previewTitle = byId('preview-title');
  var previewCategory = byId('preview-category');
  var previewSummary = byId('preview-summary');
  var previewTags = byId('preview-tags');
  var previewCustomer = byId('preview-customer');
  var previewPoints = byId('preview-points');
  var previewStatus = byId('preview-status');
  var previewUpdated = byId('preview-updated');

  var FIELDS = ['field-title', 'field-category', 'field-customer', 'field-summary',
    'field-points', 'field-tags', 'field-order'];

  function field(id) { return byId(id); }
  function valueOf(id) {
    var el = field(id);
    return el ? String(el.value) : '';
  }
  function currentRecord() {
    return RECORDS.filter(function (r) { return r.id === currentId; })[0] || RECORDS[0];
  }

  /* ==================== 三、未保存修改状态 ==================== */
  var dirty = false;
  function setDirty(next) {
    dirty = next;
    if (!dirtyState) { return; }
    dirtyState.textContent = dirty ? '有未保存的修改' : '未修改';
    dirtyState.classList.toggle('is-dirty', dirty);
  }

  /* ==================== 四、记录列表 ==================== */
  function statusLabel(status) { return status === 'published' ? '已发布' : '草稿'; }

  function renderRecords() {
    if (!recordList) { return; }
    recordList.innerHTML = RECORDS.map(function (record) {
      var active = record.id === currentId;
      return '<li>' +
        '<button type="button" class="record" data-record="' + record.id + '"' +
          (active ? ' aria-current="true"' : '') + '>' +
          '<span class="record__title">' + record.title + '</span>' +
          '<span class="record__meta">' +
            '<span class="record__status record__status--' + record.status + '">' +
              statusLabel(record.status) + '</span>' +
            '<span class="record__time">更新于 ' + record.updated + '</span>' +
          '</span>' +
        '</button>' +
      '</li>';
    }).join('');
    if (recordCount) { recordCount.textContent = '共 ' + RECORDS.length + ' 条'; }
  }

  /* ==================== 五、预览同步 ==================== */
  function tagsOf(raw) {
    return String(raw || '').split(/[\s,，]+/).filter(Boolean).slice(0, 4);
  }

  function syncPreview() {
    var record = currentRecord();
    var title = valueOf('field-title').trim();
    var category = valueOf('field-category');
    var customer = valueOf('field-customer').trim();
    var summary = valueOf('field-summary').trim();
    var tags = tagsOf(valueOf('field-tags'));
    var visibleEl = byId('field-visible');
    var visible = visibleEl ? visibleEl.checked : false;
    var points = valueOf('field-points').split(/\n+/).map(function (line) { return line.trim(); })
      .filter(Boolean).slice(0, 3);

    if (previewTitle) { previewTitle.textContent = title || '（未填写标题）'; }
    if (previewCategory) { previewCategory.textContent = category || '未选择分类'; }
    if (previewSummary) { previewSummary.textContent = summary || '（未填写摘要）'; }
    if (previewCustomer) {
      previewCustomer.textContent = customer ? '客户：' + customer : '客户：未填写';
    }
    if (previewTags) {
      previewTags.innerHTML = tags.map(function (tag) {
        return '<span>' + tag + '</span>';
      }).join('');
    }
    if (previewPoints) {
      previewPoints.textContent = points.join('\n');
      previewPoints.hidden = points.length === 0;
    }
    if (previewStatus) {
      previewStatus.textContent = visible ? '已发布' : '草稿';
      previewStatus.className = 'tag tag--' + (visible ? 'published' : 'draft');
    }
    if (previewUpdated) { previewUpdated.textContent = '更新于 ' + record.updated; }
    if (summaryCounter) { summaryCounter.textContent = String(valueOf('field-summary').trim().length); }
  }

  /* ==================== 六、载入记录 ==================== */
  function loadRecord(id, options) {
    var record = RECORDS.filter(function (r) { return r.id === id; })[0];
    if (!record) { return; }
    currentId = id;

    FIELDS.forEach(function (key) {
      var el = field(key);
      if (!el) { return; }
      var map = {
        'field-title': record.title,
        'field-category': record.category,
        'field-customer': record.customer,
        'field-summary': record.summary,
        'field-points': record.points,
        'field-tags': record.tags,
        'field-order': record.order
      };
      el.value = String(map[key] === undefined ? '' : map[key]);
    });
    var visibleEl = byId('field-visible');
    var featuredEl = byId('field-featured');
    if (visibleEl) { visibleEl.checked = !!record.visible; }
    if (featuredEl) { featuredEl.checked = !!record.featured; }

    clearAllErrors();
    syncPreview();
    renderRecords();
    if (!options || !options.keepDirty) { setDirty(false); }
  }

  /* ==================== 七、校验 ==================== */
  var RULES = [
    { key: 'field-title', label: '标题', check: function () {
      var v = valueOf('field-title').trim();
      return v.length >= 4 ? '' : '请填写标题（至少 4 个字）';
    } },
    { key: 'field-category', label: '分类', check: function () {
      return valueOf('field-category') ? '' : '请选择分类';
    } },
    { key: 'field-customer', label: '客户名称', check: function () {
      return valueOf('field-customer').trim() ? '' : '请填写客户名称';
    } },
    { key: 'field-summary', label: '摘要', check: function () {
      var n = valueOf('field-summary').trim().length;
      if (n === 0) { return '请填写摘要'; }
      return (n >= 10 && n <= 120) ? '' : '摘要需在 10–120 字之间（当前 ' + n + ' 字）';
    } },
    { key: 'field-order', label: '排序号', check: function () {
      var raw = valueOf('field-order').trim();
      if (raw === '') { return ''; }
      return (/^\d+$/.test(raw) && Number(raw) >= 1 && Number(raw) <= 99)
        ? '' : '请输入 1–99 的整数';
    } }
  ];

  function ruleOf(key) {
    return RULES.filter(function (r) { return r.key === key; })[0];
  }
  function rowOf(key) { return form.querySelector('[data-field="' + key + '"]'); }

  function setError(key, msg) {
    var row = rowOf(key);
    if (!row) { return; }
    row.classList.add('is-error');
    var err = row.querySelector('.field__error');
    if (err) { err.textContent = msg; err.hidden = false; }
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
    var row = rowOf(key);
    if (!row) { return; }
    row.classList.remove('is-error');
    var err = row.querySelector('.field__error');
    if (err) { err.textContent = ''; err.hidden = true; }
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

  function clearAllErrors() {
    RULES.forEach(function (rule) { clearError(rule.key); });
    if (errorSummary) { errorSummary.hidden = true; }
  }

  function validateOne(rule) {
    var msg = rule.check();
    if (msg) { setError(rule.key, msg); return msg; }
    clearError(rule.key);
    return '';
  }

  function validateAll() {
    var errors = [];
    RULES.forEach(function (rule) {
      var msg = validateOne(rule);
      if (msg) { errors.push({ key: rule.key, label: rule.label, msg: msg }); }
    });
    return errors;
  }

  function showSummary(errors) {
    if (!errorSummary || !errorList || !errorCount) { return; }
    errorCount.textContent = String(errors.length);
    errorList.innerHTML = errors.map(function (e) {
      return '<li><a href="#' + e.key + '">' + e.label + '：' + e.msg + '</a></li>';
    }).join('');
    errorSummary.hidden = false;
  }

  if (errorList) {
    errorList.addEventListener('click', function (e) {
      var link = e.target.closest('a');
      if (!link) { return; }
      var target = document.querySelector(link.getAttribute('href'));
      if (!target) { return; }
      e.preventDefault();
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }

  /* ==================== 八、表单事件 ==================== */
  form.addEventListener('input', function (e) {
    var row = e.target.closest('[data-field]');
    if (row && row.classList.contains('is-error')) {
      var rule = ruleOf(row.getAttribute('data-field'));
      if (rule) { validateOne(rule); }
    }
    if (errorSummary) { errorSummary.hidden = true; }
    setDirty(true);
    syncPreview();
  });

  form.addEventListener('change', function (e) {
    var row = e.target.closest('[data-field]');
    if (row && row.classList.contains('is-error')) {
      var rule = ruleOf(row.getAttribute('data-field'));
      if (rule) { validateOne(rule); }
    }
    setDirty(true);
    syncPreview();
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
      if (errorSummary) {
        errorSummary.focus({ preventScroll: true });
        errorSummary.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
      return;
    }
    if (errorSummary) { errorSummary.hidden = true; }
    openModal('保存记录');
  });

  /* ==================== 九、重置 ==================== */
  var resetBtn = byId('btn-reset');
  var saveBtn = byId('btn-save');
  [saveBtn, resetBtn].forEach(function (btn) {
    if (btn) { btn.addEventListener('mousedown', function (e) { e.preventDefault(); }); }
  });
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      loadRecord(currentId, { keepDirty: false });
      var first = field('field-title');
      if (first) { first.focus(); }
    });
  }

  /* ==================== 十、记录切换 ==================== */
  if (recordList) {
    recordList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-record]');
      if (!btn) { return; }
      var id = btn.getAttribute('data-record');
      if (id === currentId) { return; }
      loadRecord(id, { keepDirty: false });
    });
  }

  /* ==================== 十一、预览模式切换 ==================== */
  var modeBtns = $$('[data-preview-mode]');
  modeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var mode = btn.getAttribute('data-preview-mode');
      if (previewFrame) { previewFrame.setAttribute('data-mode', mode); }
      modeBtns.forEach(function (other) {
        other.setAttribute('aria-pressed', other === btn ? 'true' : 'false');
      });
    });
  });

  /* ==================== 十二、伪交互提示层 ==================== */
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

  /* ==================== 启动 ==================== */
  setDirty(false);
  loadRecord(currentId);
})();
