/* ==========================================================================
   S17 · arco-search —— 搜索结果页
   真实交互：关键词搜索、分类 / 时间 / 状态筛选、清除筛选、折叠筛选、分页
   需要后端/跳转的动作：统一走「样板页面，功能未实现」提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ---------------- 演示数据：18 条公开信息 ---------------- */
  var TODAY = Date.UTC(2026, 10, 30);
  var DAY = 86400000;
  var PAGE_SIZE = 6;

  var CAT_LABEL = { policy: '政策文件', guide: '办事指南', catalog: '数据目录', news: '新闻动态' };
  var STATUS_LABEL = { active: '现行有效', deprecated: '已废止', draft: '征求意见' };

  var ITEMS = [
    { cat: 'policy', title: '《Zhous 数据开放管理办法》实施细则（2026 年修订）', summary: '明确开放目录编制、申请受理与异议处理的时限，新增 12 类免于开放的情形。', source: 'Zhous 数据管理局', date: '2026-11-28', code: 'ZF-2026-018', status: 'active' },
    { cat: 'policy', title: '关于促进数据要素流通的若干措施', summary: '从供给、交易、收益分配三端提出 18 条措施，试点数据资产入表与作价出资。', source: 'Zhous 数据管理局', date: '2026-11-20', code: 'ZF-2026-015', status: 'active' },
    { cat: 'policy', title: '政务数据共享目录（第三批）', summary: '新增 236 个共享事项，覆盖 28 个市级部门，明确共享方式与责任边界。', source: 'Zhous 政务服务中心', date: '2026-11-12', code: 'ZF-2026-011', status: 'active' },
    { cat: 'policy', title: '公共数据授权运营试点工作方案', summary: '拟在交通、医疗、金融三个领域开放授权运营，公开征求意见至 12 月 10 日。', source: 'Zhous 数据管理局', date: '2026-11-26', code: 'ZF-2026-017', status: 'draft' },
    { cat: 'policy', title: '2025 年数据资源普查实施方案', summary: '已由 2026 年修订版替代，自 2026 年 7 月 1 日起停止执行。', source: 'Zhous 大数据中心', date: '2025-06-18', code: 'ZF-2025-006', status: 'deprecated' },
    { cat: 'policy', title: '政务信息化项目验收规范（试行）', summary: '统一验收材料清单与专家评审流程，明确数据共享与安全评估的前置要求。', source: 'Zhous 政务服务中心', date: '2026-10-30', code: 'ZF-2026-009', status: 'active' },

    { cat: 'guide', title: '数据开放平台账号申请指南', summary: '面向企业、社会组织与科研机构，材料齐全后 3 个工作日内开通账号。', source: 'Zhous 数据管理局', date: '2026-11-25', code: 'BS-2026-024', status: 'active' },
    { cat: 'guide', title: '公共数据依申请开放办理指南', summary: '列明申请条件、材料清单与 20 个工作日办结时限，附申请表下载入口。', source: 'Zhous 政务服务中心', date: '2026-11-18', code: 'BS-2026-021', status: 'active' },
    { cat: 'guide', title: '政务数据共享需求对接流程', summary: '需求提出、评估、授权、调用四步流程，附各部门数据专员联系方式。', source: 'Zhous 大数据中心', date: '2026-11-05', code: 'BS-2026-018', status: 'active' },
    { cat: 'guide', title: '数据资源目录编制指引', summary: '统一目录元数据 26 个字段与命名规则，公开征求意见至 12 月 12 日。', source: 'Zhous 数据管理局', date: '2026-11-29', code: 'BS-2026-026', status: 'draft' },
    { cat: 'guide', title: '数据安全事件报告操作指引', summary: '已由《数据安全事件应急预案》替代，原指引自 2026 年 1 月起停用。', source: 'Zhous 大数据中心', date: '2025-11-12', code: 'BS-2025-017', status: 'deprecated' },

    { cat: 'catalog', title: '交通运输数据集（2026 年 11 月版）', summary: '含公交线路、站点、班次与实时到站信息，每日 06:00 更新。', source: 'Zhous 交通运输局', date: '2026-11-27', code: 'SJ-2026-112', status: 'active' },
    { cat: 'catalog', title: '气象观测数据集（逐小时）', summary: '覆盖 42 个观测站，字段含温度、湿度、风速与降水量，逐小时更新。', source: 'Zhous 气象台', date: '2026-11-24', code: 'SJ-2026-108', status: 'active' },
    { cat: 'catalog', title: '公共服务设施数据集', summary: '收录 3,120 个教育、医疗、文化设施点位，含开放时间与联系方式。', source: 'Zhous 大数据中心', date: '2026-11-15', code: 'SJ-2026-104', status: 'active' },
    { cat: 'catalog', title: '人口基础数据集（脱敏版）', summary: '因统计口径调整停止更新，历史数据保留只读访问。', source: 'Zhous 统计局', date: '2025-09-03', code: 'SJ-2025-076', status: 'deprecated' },

    { cat: 'news', title: '数据开放平台新增 42 个数据集', summary: '覆盖交通、气象与公共服务，累计开放数据集达 386 个，接口调用量月增 18%。', source: 'Zhous 数据管理局', date: '2026-11-29', code: 'XW-2026-058', status: 'active' },
    { cat: 'news', title: '数据要素市场化配置改革实施方案印发', summary: '提出 2027 年底前建成区域数据交易枢纽，明确数据产权与收益分配安排。', source: 'Zhous 政务门户', date: '2026-11-21', code: 'XW-2026-052', status: 'active' },
    { cat: 'news', title: '2026 年数据开放工作推进会召开', summary: '部署四季度重点任务，明确 12 项考核指标与季度通报机制。', source: 'Zhous 政务门户', date: '2026-11-08', code: 'XW-2026-047', status: 'active' }
  ];

  var state = {
    q: '',
    cats: [],
    time: 'any',
    status: '',
    page: 1
  };

  var el = {
    topbar: $('.topbar'),
    form: $('#search-form'),
    q: $('#q'),
    clearQ: $('#btn-clear-q'),
    filtersForm: $('#filters'),
    catInputs: $$('input[name="cat"]'),
    timeInputs: $$('input[name="time"]'),
    status: $('#status'),
    clearFilters: $('#btn-clear-filters'),
    filterToggle: $('#btn-filter-toggle'),
    filterBody: $('#filters-body'),
    filterToggleText: $('.filters__toggle-text'),
    cards: $('#cards'),
    resultCount: $('#result-count'),
    pageInfo: $('#page-info'),
    resultsSub: $('.results-sub'),
    empty: $('#empty'),
    emptyTitle: $('#empty-title'),
    emptyDesc: $('#empty-desc'),
    clearEmpty: $('#btn-clear-empty'),
    pager: $('#pager'),
    modal: $('#modal'),
    modalDesc: $('#modal-desc'),
    modalOk: $('#modal-ok')
  };

  /* ---------------- 工具 ---------------- */
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function escRe(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlight(text, q) {
    var safe = esc(text);
    if (!q) { return safe; }
    try {
      return safe.replace(new RegExp('(' + escRe(esc(q)) + ')', 'gi'), '<mark>$1</mark>');
    } catch (e) {
      return safe;
    }
  }

  function daysAgo(dateStr) {
    var parts = dateStr.split('-').map(Number);
    return Math.round((TODAY - Date.UTC(parts[0], parts[1] - 1, parts[2])) / DAY);
  }

  function matches(item) {
    if (state.cats.length && state.cats.indexOf(item.cat) === -1) { return false; }
    if (state.status && item.status !== state.status) { return false; }
    if (state.time !== 'any' && daysAgo(item.date) > Number(state.time)) { return false; }
    if (state.q) {
      var hay = (item.title + ' ' + item.summary + ' ' + item.source + ' ' + item.code + ' ' + CAT_LABEL[item.cat]).toLowerCase();
      if (hay.indexOf(state.q.toLowerCase()) === -1) { return false; }
    }
    return true;
  }

  /* ---------------- 渲染 ---------------- */
  function tagHtml(item) {
    return '<div class="result__tags">' +
        '<span class="tag tag--cat">' + esc(CAT_LABEL[item.cat]) + '</span>' +
        '<span class="tag tag--' + item.status + '"><span class="tag__dot" aria-hidden="true"></span>' +
          esc(STATUS_LABEL[item.status]) + '</span>' +
        '<span class="tag">' + esc(item.code) + '</span>' +
      '</div>';
  }

  function rowHtml(item) {
    return '<li class="card result">' +
        tagHtml(item) +
        '<h3 class="result__title"><button type="button" data-pseudo="打开检索结果">' +
          highlight(item.title, state.q) + '</button></h3>' +
        '<p class="result__summary">' + highlight(item.summary, state.q) + '</p>' +
        '<p class="result__meta">' +
          '<span>来源：' + esc(item.source) + '</span>' +
          '<span>发布日期：<time datetime="' + esc(item.date) + '">' + esc(item.date) + '</time></span>' +
          '<span>编号：' + esc(item.code) + '</span>' +
        '</p>' +
      '</li>';
  }

  function pagerHtml(total, pages) {
    var nums = [];
    for (var i = 1; i <= pages; i++) {
      nums.push('<button type="button" class="pager__num" data-page="' + i + '"' +
        (i === state.page ? ' aria-current="page"' : '') + ' aria-label="第 ' + i + ' 页">' + i + '</button>');
    }
    return '<span class="pager__total">共 ' + total + ' 条</span>' +
      '<div class="pager__pages">' +
        '<button type="button" class="pager__btn" data-prev aria-label="上一页"' +
          (state.page <= 1 ? ' disabled' : '') + '>' +
          '<svg class="icon icon--sm" aria-hidden="true" focusable="false"><use href="#i-left"></use></svg>' +
        '</button>' +
        nums.join('') +
        '<button type="button" class="pager__btn" data-next aria-label="下一页"' +
          (state.page >= pages ? ' disabled' : '') + '>' +
          '<svg class="icon icon--sm" aria-hidden="true" focusable="false"><use href="#i-right"></use></svg>' +
        '</button>' +
      '</div>';
  }

  function render() {
    var rows = ITEMS.filter(matches);
    var total = rows.length;
    var pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > pages) { state.page = pages; }
    if (state.page < 1) { state.page = 1; }

    var start = (state.page - 1) * PAGE_SIZE;
    var pageRows = rows.slice(start, start + PAGE_SIZE);
    var hasResult = total > 0;

    el.cards.innerHTML = pageRows.map(rowHtml).join('');
    el.cards.hidden = !hasResult;
    el.pager.hidden = !hasResult;
    el.empty.hidden = hasResult;

    el.resultCount.textContent = '共 ' + total + ' 条结果';
    if (hasResult) {
      el.pageInfo.textContent = '第 ' + (start + 1) + '–' + (start + pageRows.length) + ' 条 · 共 ' + pages + ' 页';
    } else {
      el.pageInfo.textContent = '没有匹配结果';
    }

    if (hasResult) {
      el.pager.innerHTML = pagerHtml(total, pages);
    } else {
      el.pager.innerHTML = '';
      el.emptyTitle.textContent = state.q
        ? '没有找到与「' + state.q + '」相关的结果'
        : '没有找到匹配的结果';
      el.emptyDesc.textContent = state.q
        ? '当前关键词与筛选条件下没有结果，试着缩短关键词，或清除全部条件重新检索。'
        : '当前筛选条件下没有结果，清除全部条件可查看全部 18 条公开信息。';
    }

    /* 空态下「订阅此检索」没有可订阅的结果，隐藏避免误导 */
    if (el.resultsSub) { el.resultsSub.hidden = !hasResult; }

    syncClearQ();
  }

  function focusCurrentPage() {
    var current = el.pager.querySelector('.pager__num[aria-current="page"]');
    if (current) { current.focus(); }
  }

  function syncClearQ() {
    if (!el.clearQ) { return; }
    el.clearQ.hidden = el.q.value.length === 0;
  }

  /* 分类条数：与内置 18 条数据同源统计，不手写数字 */
  function syncCatCounts() {
    $$('[data-cat-count]').forEach(function (node) {
      var key = node.getAttribute('data-cat-count');
      node.textContent = ITEMS.filter(function (item) { return item.cat === key; }).length;
    });
  }

  /* ---------------- 筛选与搜索 ---------------- */
  function applySearch(keepPage) {
    state.q = el.q.value.trim();
    state.cats = el.catInputs.filter(function (input) { return input.checked; })
      .map(function (input) { return input.value; });
    var timeInput = el.timeInputs.filter(function (input) { return input.checked; })[0];
    state.time = timeInput ? timeInput.value : 'any';
    state.status = el.status.value;
    if (!keepPage) { state.page = 1; }
    render();
  }

  var searchTimer = null;

  el.q.addEventListener('input', function () {
    syncClearQ();
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(function () { applySearch(false); }, 240);
  });

  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    window.clearTimeout(searchTimer);
    applySearch(false);
  });

  el.clearQ.addEventListener('click', function () {
    el.q.value = '';
    syncClearQ();
    window.clearTimeout(searchTimer);
    applySearch(false);
    el.q.focus();
  });

  el.catInputs.forEach(function (input) {
    input.addEventListener('change', function () { applySearch(false); });
  });

  el.timeInputs.forEach(function (input) {
    input.addEventListener('change', function () { applySearch(false); });
  });

  el.status.addEventListener('change', function () { applySearch(false); });

  function resetAll() {
    el.q.value = '';
    el.catInputs.forEach(function (input) { input.checked = false; });
    el.timeInputs.forEach(function (input) { input.checked = input.value === 'any'; });
    el.status.value = '';
    state.page = 1;
    window.clearTimeout(searchTimer);
    applySearch(false);
    el.q.focus();
  }

  el.clearFilters.addEventListener('click', resetAll);
  el.clearEmpty.addEventListener('click', resetAll);

  /* ---------------- 分页 ---------------- */
  el.pager.addEventListener('click', function (e) {
    var prev = e.target.closest('[data-prev]');
    var next = e.target.closest('[data-next]');
    var num = e.target.closest('[data-page]');
    if (prev && !prev.disabled) { state.page -= 1; render(); focusCurrentPage(); return; }
    if (next && !next.disabled) { state.page += 1; render(); focusCurrentPage(); return; }
    if (num) { state.page = Number(num.getAttribute('data-page')); render(); focusCurrentPage(); }
  });

  /* ---------------- 折叠筛选 ---------------- */
  function setFilters(expanded) {
    el.filterToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    el.filterBody.hidden = !expanded;
    el.filterToggleText.textContent = expanded ? '收起' : '展开';
  }

  el.filterToggle.addEventListener('click', function () {
    setFilters(el.filterToggle.getAttribute('aria-expanded') !== 'true');
  });

  var narrowQuery = window.matchMedia('(max-width: 900px)');
  function syncFiltersMode() {
    setFilters(!narrowQuery.matches);
  }
  if (narrowQuery.addEventListener) {
    narrowQuery.addEventListener('change', syncFiltersMode);
  }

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

  /* ---------------- 吸顶高度动态同步 ---------------- */
  function syncStickyOffset() {
    var h = el.topbar ? el.topbar.offsetHeight : 0;
    document.documentElement.style.setProperty('--sticky-offset', (h + 8) + 'px');
  }

  window.addEventListener('resize', syncStickyOffset);

  /* ---------------- 启动 ---------------- */
  syncStickyOffset();
  syncFiltersMode();
  syncCatCounts();
  render();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncStickyOffset).catch(function () {});
  }
})();
