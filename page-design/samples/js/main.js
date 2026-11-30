/* ==========================================================================
   样板库汇总页 · 数据与交互
   31 条样板数据全部内置（不 fetch，file:// 双击可开）。
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* 数据                                                                */
  /* ------------------------------------------------------------------ */

  var STYLE_GROUPS = [
    { key: 'ant', label: 'Ant Design' },
    { key: 'arco', label: 'Arco Design' },
    { key: 'hig', label: 'Apple HIG' },
    { key: 'm3', label: 'Material 3' },
    { key: 'gov', label: '政务 + WCAG AA' },
    { key: 'portal', label: '门户' },
    { key: 'fidelity', label: 'Site Fidelity' }
  ];

  var TASK_TYPES = [
    { key: 'all', label: '全部' },
    { key: 'data', label: '数据类' },
    { key: 'content', label: '内容类' },
    { key: 'flow', label: '流程类' },
    { key: 'state', label: '状态类' },
    { key: 'portal', label: '门户类' },
    { key: 'fidelity', label: '复刻类' }
  ];

  // 风格族 → 品牌色（与 theme/palette.json 一致，用于缩略色块）
  var GROUP_COLOR = {
    ant: '#0958d9', arco: '#165dff', hig: '#0058c7',
    m3: '#6750a4', gov: '#0b4f9e', portal: '#0b4f9e', fidelity: '#d94b3a'
  };

  var SAMPLES = [
    {
      id: 'S01', name: 'antd-table', group: 'ant', style: 'Ant Design',
      taskType: 'data', task: '数据列表/表格（筛选+工具条+分页）',
      skeleton: '双栏 + 表格', density: 'compact', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '16.48:1', wcagMin: '5.43:1',
      dir: 'S01_antd-table'
    },
    {
      id: 'S02', name: 'arco-cardlist', group: 'arco', style: 'Arco Design',
      taskType: 'data', task: '数据列表/表格（卡片视图切换）',
      skeleton: '双栏 + 卡片', density: 'standard', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '16.13:1', wcagMin: '4.62:1',
      dir: 'S02_arco-cardlist'
    },
    {
      id: 'S03', name: 'antd-detail', group: 'ant', style: 'Ant Design',
      taskType: 'data', task: '数据详情（字段+关联+操作）',
      skeleton: '双栏 + 单栏正文', density: 'compact', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '16.48:1', wcagMin: '4.83:1',
      dir: 'S03_antd-detail'
    },
    {
      id: 'S04', name: 'hig-reading', group: 'hig', style: 'Apple HIG',
      taskType: 'content', task: '数据详情（阅读型，图文混排）',
      skeleton: '双栏 + 单栏正文', density: 'comfortable', width: 'fluid',
      color: '浅', font: '无衬线', wcagBody: '16.83:1', wcagMin: '4.66:1',
      dir: 'S04_hig-reading'
    },
    {
      id: 'S05', name: 'antd-form', group: 'ant', style: 'Ant Design',
      taskType: 'data', task: '数据录入/表单（分组+校验）',
      skeleton: '单栏（窄版心）', density: 'compact', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '16.48:1', wcagMin: '4.83:1',
      dir: 'S05_antd-form'
    },
    {
      id: 'S06', name: 'hig-desktop-form', group: 'hig', style: 'Apple HIG',
      taskType: 'data', task: '数据录入/表单（桌面感，键盘优先）',
      skeleton: '双栏 + 单栏', density: 'comfortable', width: 'fixed',
      color: '浅', font: '无衬线', wcagBody: '16.83:1', wcagMin: '4.66:1',
      dir: 'S06_hig-desktop-form'
    },
    {
      id: 'S07', name: 'm3-login', group: 'm3', style: 'Material 3',
      taskType: 'flow', task: '登录/注册（单卡居中）',
      skeleton: '单栏（居中卡片）', density: 'comfortable', width: 'fixed',
      color: '浅', font: '无衬线', wcagBody: '16.71:1', wcagMin: '5.29:1',
      dir: 'S07_m3-login'
    },
    {
      id: 'S08', name: 'hig-longread', group: 'hig', style: 'Apple HIG',
      taskType: 'content', task: '内容阅读（长文，带目录）',
      skeleton: '三栏 + 单栏正文', density: 'comfortable', width: 'fluid',
      color: '浅', font: '无衬线', wcagBody: '16.83:1', wcagMin: '4.66:1',
      dir: 'S08_hig-longread'
    },
    {
      id: 'S09', name: 'antd-docs', group: 'ant', style: 'Ant Design',
      taskType: 'content', task: '文档站（侧导航+正文+右目录）',
      skeleton: '三栏', density: 'compact', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '16.48:1', wcagMin: '4.83:1',
      dir: 'S09_antd-docs'
    },
    {
      id: 'S10', name: 'm3-content-cards', group: 'm3', style: 'Material 3',
      taskType: 'content', task: '内容索引/信息流（卡片流）',
      skeleton: '卡片', density: 'comfortable', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '16.71:1', wcagMin: '5.60:1',
      dir: 'S10_m3-content-cards'
    },
    {
      id: 'S11', name: 'm3-dashboard', group: 'm3', style: 'Material 3',
      taskType: 'data', task: '监控仪表板（KPI+图表+日志）',
      skeleton: '仪表板', density: 'comfortable', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '16.71:1', wcagMin: '5.14:1',
      dir: 'S11_m3-dashboard'
    },
    {
      id: 'S12', name: 'antd-dark-dashboard', group: 'ant', style: 'Ant Design 暗色',
      taskType: 'data', task: '监控仪表板（深色，高密度）',
      skeleton: '仪表板', density: 'compact', width: 'responsive',
      color: '深', font: '无衬线', wcagBody: '14.76:1', wcagMin: '4.84:1',
      dir: 'S12_antd-dark-dashboard'
    },
    {
      id: 'S13', name: 'hig-record-editor', group: 'hig', style: 'Apple HIG',
      taskType: 'data', task: '单条记录编辑器（分栏+实时预览）',
      skeleton: '三栏', density: 'comfortable', width: 'fixed',
      color: '浅', font: '无衬线', wcagBody: '16.83:1', wcagMin: '4.65:1',
      dir: 'S13_hig-record-editor'
    },
    {
      id: 'S14', name: 'm3-landing', group: 'm3', style: 'Material 3',
      taskType: 'content', task: '落地页/产品介绍',
      skeleton: '通栏 Hero + 卡片', density: 'comfortable', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '16.71:1', wcagMin: '5.84:1',
      dir: 'S14_m3-landing'
    },
    {
      id: 'S15', name: 'arco-pricing', group: 'arco', style: 'Arco Design',
      taskType: 'content', task: '方案对比/定价表',
      skeleton: '卡片（三列对比）', density: 'standard', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '15.18:1', wcagMin: '4.62:1',
      dir: 'S15_pricing'
    },
    {
      id: 'S16', name: 'gov-news-portal', group: 'portal', style: '门户（政务风）',
      taskType: 'portal', task: '新闻门户首页（头条+次条+榜单）',
      skeleton: '杂志编辑', density: 'standard', width: 'fluid',
      color: '浅', font: '无衬线', wcagBody: '17.40:1', wcagMin: '5.58:1',
      dir: 'S16_news-portal'
    },
    {
      id: 'S17', name: 'arco-search', group: 'arco', style: 'Arco Design',
      taskType: 'data', task: '搜索结果页（筛选+结果+空状态）',
      skeleton: '双栏 + 列表', density: 'standard', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '15.18:1', wcagMin: '4.62:1',
      dir: 'S17_search-results'
    },
    {
      id: 'S18', name: 'gov-auth', group: 'gov', style: '政务 + WCAG AA',
      taskType: 'flow', task: '登录/注册（政务风格，高对比）',
      skeleton: '双等分', density: 'standard', width: 'fixed',
      color: '浅', font: '无衬线', wcagBody: '17.40:1', wcagMin: '5.16:1',
      dir: 'S18_gov-auth'
    },
    {
      id: 'S19', name: 'wizard', group: 'ant', style: 'Ant Design',
      taskType: 'flow', task: '多步向导（步骤条+表单）',
      skeleton: '单栏 + 步骤条', density: 'standard', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '16.48:1', wcagMin: '4.77:1',
      dir: 'S19_wizard'
    },
    {
      id: 'S20', name: 'gov-approval', group: 'gov', style: '政务 + WCAG AA',
      taskType: 'flow', task: '多步向导（政务审批流程）',
      skeleton: '双栏 + 步骤条', density: 'standard', width: 'fixed',
      color: '浅', font: '无衬线', wcagBody: '17.40:1', wcagMin: '5.16:1',
      dir: 'S20_gov-approval'
    },
    {
      id: 'S21', name: 'hig-settings', group: 'hig', style: 'Apple HIG',
      taskType: 'data', task: '设置/配置页（分组+侧导航）',
      skeleton: '双栏', density: 'comfortable', width: 'fixed',
      color: '浅', font: '无衬线', wcagBody: '14.70:1', wcagMin: '5.15:1',
      dir: 'S21_settings'
    },
    {
      id: 'S22', name: 'arco-notifications', group: 'arco', style: 'Arco Design',
      taskType: 'data', task: '通知/消息中心',
      skeleton: '双栏 + 列表', density: 'standard', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '14.70:1', wcagMin: '4.67:1',
      dir: 'S22_notifications'
    },
    {
      id: 'S23', name: 'm3-empty-states', group: 'm3', style: 'Material 3',
      taskType: 'state', task: '空状态（首次使用/无数据/无权限）',
      skeleton: '单栏（居中）', density: 'comfortable', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '14.70:1', wcagMin: '5.02:1',
      dir: 'S23_empty-states'
    },
    {
      id: 'S24', name: 'arco-error-pages', group: 'arco', style: 'Arco Design',
      taskType: 'state', task: '错误页（404 / 500 / 网络失败）',
      skeleton: '单栏（居中）', density: 'standard', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '14.63:1', wcagMin: '5.15:1',
      dir: 'S24_error-pages'
    },
    {
      id: 'S25', name: 'antd-skeletons', group: 'ant', style: 'Ant Design',
      taskType: 'state', task: '加载骨架屏（列表/卡片/详情三套）',
      skeleton: '对应骨架', density: 'compact', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '14.70:1', wcagMin: '5.02:1',
      dir: 'S25_skeletons'
    },
    {
      id: 'S26', name: 'gov-portal', group: 'gov', style: '政务 + WCAG AA',
      taskType: 'portal', task: '公共服务门户（办事入口枢纽）',
      skeleton: '便当盒 + 卡片', density: 'standard', width: 'fixed',
      color: '浅', font: '无衬线', wcagBody: '14.70:1', wcagMin: '5.02:1',
      dir: 'S26_gov-portal'
    },
    {
      id: 'S27', name: 'gov-form', group: 'gov', style: '政务 + WCAG AA',
      taskType: 'flow', task: '办事表单（长表单分段）',
      skeleton: '单栏 + 锚点导航', density: 'standard', width: 'fixed',
      color: '浅', font: '无衬线', wcagBody: '14.70:1', wcagMin: '5.02:1',
      dir: 'S27_gov-form'
    },
    {
      id: 'S28', name: 'python-org-home', group: 'fidelity', style: 'Site Fidelity',
      taskType: 'fidelity', task: '官网首页（复刻）',
      skeleton: '通栏 Hero + 卡片', density: 'standard', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '15.91:1', wcagMin: '4.84:1',
      dir: '_review/S28_python-org-home'
    },
    {
      id: 'S29', name: 'python-docs-home', group: 'fidelity', style: 'Site Fidelity',
      taskType: 'fidelity', task: '文档站（复刻）',
      skeleton: '双栏 + 单栏正文', density: 'standard', width: 'responsive',
      color: '浅', font: '无衬线', wcagBody: '15.91:1', wcagMin: '5.04:1',
      dir: '_review/S29_python-docs-home'
    },
    {
      id: 'S30', name: 'git-scm-home', group: 'fidelity', style: 'Site Fidelity',
      taskType: 'fidelity', task: '官网首页（复刻）',
      skeleton: '通栏 Hero + 卡片', density: 'comfortable', width: 'responsive',
      color: '浅', font: '衬线', wcagBody: '11.40:1', wcagMin: '4.67:1',
      dir: '_review/S30_git-scm-home'
    },
    {
      id: 'S31', name: 'git-book-chapter', group: 'fidelity', style: 'Site Fidelity',
      taskType: 'fidelity', task: '长文阅读（复刻）',
      skeleton: '三栏 + 单栏正文', density: 'comfortable', width: 'responsive',
      color: '浅', font: '衬线', wcagBody: '11.40:1', wcagMin: '4.67:1',
      dir: '_review/S31_git-book-chapter'
    }
  ];

  var TOTAL = SAMPLES.length;

  /* ------------------------------------------------------------------ */
  /* 工具                                                                */
  /* ------------------------------------------------------------------ */

  var $ = function (sel) { return document.querySelector(sel); };

  function groupLabel(key) {
    for (var i = 0; i < STYLE_GROUPS.length; i += 1) {
      if (STYLE_GROUPS[i].key === key) { return STYLE_GROUPS[i].label; }
    }
    return key;
  }

  function taskLabel(key) {
    for (var i = 0; i < TASK_TYPES.length; i += 1) {
      if (TASK_TYPES[i].key === key) { return TASK_TYPES[i].label; }
    }
    return key;
  }

  function widthLabel(value) {
    if (value === 'responsive') { return '响应式'; }
    if (value === 'fluid') { return '流式'; }
    if (value === 'fixed') { return '固定'; }
    return value;
  }

  function colorLabel(value) {
    return value === '深' ? '深色' : '浅色';
  }

  var state = {
    q: '',
    group: 'all',
    task: 'all',
    view: 'grid'
  };

  var expanded = {};
  var currentSample = null;
  var lastFocus = null;
  var drawerOpen = false;
  var navOpen = false;
  var drawerTimer = 0;
  var toastTimer = 0;
  var toastHideTimer = 0;

  /* ------------------------------------------------------------------ */
  /* DOM                                                                 */
  /* ------------------------------------------------------------------ */

  var navEl = $('#sider-nav');
  var chipsEl = $('#chips');
  var cardsEl = $('#cards');
  var rowsEl = $('#rows');
  var viewGrid = $('#view-grid');
  var viewList = $('#view-list');
  var emptyEl = $('#empty');
  var emptyTitle = $('#empty-title');
  var emptyDesc = $('#empty-desc');
  var btnEmptySearch = $('#btn-empty-search');
  var btnEmptyReset = $('#btn-empty-reset');
  var resultEl = $('#result-count');
  var resetBtn = $('#btn-reset');
  var qEl = $('#q');
  var btnSearchClear = $('#btn-search-clear');
  var menuBtn = $('#btn-menu');
  var sider = $('#sider');
  var siderScrim = $('#sider-scrim');
  var siderClose = $('#btn-sider-close');
  var drawer = $('#drawer');
  var drawerPanel = $('#drawer-panel');
  var drawerClose = $('#drawer-close');
  var drawerFrame = $('#drawer-frame');

  function fitShot() {
    var wrap = drawerFrame.parentNode;
    var w = wrap.clientWidth || 900;
    var s = Math.min(1, w / 1440);
    wrap.style.setProperty('--shot-scale', String(s));
  }
  window.addEventListener('resize', function () { if (drawerFrame.src) fitShot(); });
  var drawerOpenLink = $('#drawer-open');
  var drawerCopy = $('#drawer-copy');
  var drawerPath = $('#drawer-path');
  var toast = $('#toast');

  /* ------------------------------------------------------------------ */
  /* 导航与 chips 渲染                                                    */
  /* ------------------------------------------------------------------ */

  function countByGroup(key) {
    var n = 0;
    for (var i = 0; i < SAMPLES.length; i += 1) {
      if (SAMPLES[i].group === key) { n += 1; }
    }
    return n;
  }

  function countByTask(key) {
    var n = 0;
    for (var i = 0; i < SAMPLES.length; i += 1) {
      if (SAMPLES[i].taskType === key) { n += 1; }
    }
    return n;
  }

  function renderNav() {
    var html = '<button type="button" class="nav-all is-active" data-group="all" aria-pressed="true">'
      + '<span>全部样板</span><span class="nav-all__count">' + TOTAL + '</span></button>';

    STYLE_GROUPS.forEach(function (g) {
      var items = SAMPLES.filter(function (s) { return s.group === g.key; });
      html += '<div class="navgroup" data-row="' + g.key + '">'
        + '<button type="button" class="navgroup__filter" data-group="' + g.key + '" aria-pressed="false">'
        + '<span class="navgroup__name">' + g.label + '</span>'
        + '<span class="navgroup__count">' + items.length + '</span>'
        + '</button>'
        + '<button type="button" class="navgroup__toggle" data-toggle="' + g.key + '"'
        + ' aria-expanded="false" aria-controls="sublist-' + g.key + '"'
        + ' aria-label="展开 ' + g.label + ' 样板列表">'
        + '<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-chevron"></use></svg>'
        + '</button></div>'
        + '<ul class="sublist" id="sublist-' + g.key + '" hidden>';

      items.forEach(function (s) {
        html += '<li><button type="button" class="sublink" data-open="' + s.id + '">'
          + '<span class="sublink__id">' + s.id + '</span>'
          + '<span class="sublink__name">' + s.name + '</span>'
          + '</button></li>';
      });

      html += '</ul>';
    });

    navEl.innerHTML = html;
  }

  function syncNav() {
    var all = navEl.querySelector('.nav-all');
    if (all) {
      all.classList.toggle('is-active', state.group === 'all');
      all.setAttribute('aria-pressed', String(state.group === 'all'));
    }

    STYLE_GROUPS.forEach(function (g) {
      var row = navEl.querySelector('[data-row="' + g.key + '"]');
      var btn = row ? row.querySelector('.navgroup__filter') : null;
      var toggle = row ? row.querySelector('.navgroup__toggle') : null;
      var list = document.getElementById('sublist-' + g.key);
      var open = expanded[g.key] === true;

      if (row) { row.classList.toggle('is-active', state.group === g.key); }
      if (btn) { btn.setAttribute('aria-pressed', String(state.group === g.key)); }
      if (toggle) {
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', (open ? '收起 ' : '展开 ') + g.label + ' 样板列表');
      }
      if (list) { list.hidden = !open; }
    });
  }

  function renderChips() {
    var html = '';
    TASK_TYPES.forEach(function (t) {
      var n = t.key === 'all' ? TOTAL : countByTask(t.key);
      html += '<button type="button" class="chip' + (t.key === 'all' ? ' is-active' : '') + '"'
        + ' data-task="' + t.key + '" aria-pressed="' + (t.key === 'all' ? 'true' : 'false') + '">'
        + t.label + '<span class="chip__count">' + n + '</span></button>';
    });
    chipsEl.innerHTML = html;
  }

  function syncChips() {
    var chips = chipsEl.querySelectorAll('[data-task]');
    for (var i = 0; i < chips.length; i += 1) {
      var on = chips[i].getAttribute('data-task') === state.task;
      chips[i].classList.toggle('is-active', on);
      chips[i].setAttribute('aria-pressed', String(on));
    }
  }

  /* ------------------------------------------------------------------ */
  /* 筛选与渲染                                                          */
  /* ------------------------------------------------------------------ */

  function matches(s) {
    if (state.group !== 'all' && s.group !== state.group) { return false; }
    if (state.task !== 'all' && s.taskType !== state.task) { return false; }

    var q = state.q.trim().toLowerCase();
    if (!q) { return true; }

    var hay = [
      s.id, s.name, s.style, s.task, s.skeleton, s.density,
      groupLabel(s.group), taskLabel(s.taskType)
    ].join(' ').toLowerCase();

    return hay.indexOf(q) !== -1;
  }

  function cardHTML(s) {
    return '<button type="button" class="card" data-open="' + s.id + '"'
      + ' aria-haspopup="dialog" aria-label="查看 ' + s.id + ' ' + s.name + ' 的截图与规格">'
      + '<span class="card__thumb card__thumb--tone" style="--tone:' + (GROUP_COLOR[s.group] || '#4a4a4a') + '">'
      + '<span class="card__tone-id">' + s.id + '</span>'
      + '<span class="card__status">已交付</span>'
      + '</span>'
      + '<span class="card__body">'
      + '<span class="card__top"><span class="card__id">' + s.id + '</span>'
      + '<span class="card__name">' + s.name + '</span></span>'
      + '<span class="card__task">' + s.task + '</span>'
      + '<span class="card__meta">' + s.style + ' · ' + s.skeleton + ' · ' + s.density + '</span>'
      + '<span class="card__foot">'
      + '<span class="tag">' + taskLabel(s.taskType) + '</span>'
      + '<span class="card__cue">查看截图'
      + '<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-arrow"></use></svg>'
      + '</span></span></span></button>';
  }

  function rowHTML(s) {
    return '<button type="button" class="row" data-open="' + s.id + '"'
      + ' aria-haspopup="dialog" aria-label="查看 ' + s.id + ' ' + s.name + ' 的截图与规格">'
      + '<span class="row__thumb row__thumb--tone" style="--tone:' + (GROUP_COLOR[s.group] || '#4a4a4a') + '"></span>'
      + '<span class="row__id">' + s.id + '</span>'
      + '<span class="row__name"><strong>' + s.name + '</strong><small>' + s.style + '</small></span>'
      + '<span class="row__task">' + s.task + '</span>'
      + '<span class="row__skeleton">' + s.skeleton + '</span>'
      + '<span class="row__status tag tag--ok"><span class="status-dot" aria-hidden="true"></span>已交付</span>'
      + '</button>';
  }

  function render() {
    var list = SAMPLES.filter(matches);
    var n = list.length;

    resultEl.textContent = n === TOTAL ? ('共 ' + TOTAL + ' 个样板') : ('共 ' + n + ' 个样板');
    resetBtn.hidden = !(state.q || state.group !== 'all' || state.task !== 'all');

    if (n === 0) {
      viewGrid.hidden = true;
      viewList.hidden = true;
      emptyEl.hidden = false;

      if (state.q) {
        emptyTitle.textContent = '没有匹配的样板';
        emptyDesc.textContent = '没有找到与“' + state.q + '”匹配的样板。可以换个编号、名称或任务关键词，或清除全部筛选条件。';
        btnEmptySearch.hidden = false;
      } else {
        emptyTitle.textContent = '当前筛选下没有样板';
        emptyDesc.textContent = '风格族与任务类型叠加后没有结果，试试清除全部筛选条件。';
        btnEmptySearch.hidden = true;
      }
      return;
    }

    emptyEl.hidden = true;

    if (state.view === 'grid') {
      viewGrid.hidden = false;
      viewList.hidden = true;
      cardsEl.innerHTML = list.map(cardHTML).join('');
    } else {
      viewGrid.hidden = true;
      viewList.hidden = false;
      rowsEl.innerHTML = list.map(rowHTML).join('');
    }
  }

  function clearSearch(focusSearch) {
    state.q = '';
    qEl.value = '';
    btnSearchClear.hidden = true;
    render();
    if (focusSearch) { qEl.focus(); }
  }

  function resetAll(focusSearch) {
    state.q = '';
    state.group = 'all';
    state.task = 'all';
    expanded = {};
    qEl.value = '';
    btnSearchClear.hidden = true;
    syncNav();
    syncChips();
    render();
    if (focusSearch) { qEl.focus(); }
  }

  /* ------------------------------------------------------------------ */
  /* 截图抽屉                                                            */
  /* ------------------------------------------------------------------ */

  function isMobile() {
    return window.innerWidth <= 960;
  }

  function updateLock() {
    var locked = drawerOpen || navOpen;
    document.documentElement.classList.toggle('is-locked', locked);
    document.body.classList.toggle('is-locked', locked);
  }

  function openDrawer(sample, trigger) {
    var mobile = isMobile();
    var inSider = !!(trigger && trigger.closest && trigger.closest('#sider'));
    lastFocus = (mobile && inSider) ? menuBtn : (trigger || menuBtn);

    if (navOpen) { closeNav(false); }

    currentSample = sample;

    $('#drawer-id').textContent = sample.id;
    $('#drawer-style').textContent = sample.style;
    $('#drawer-title').textContent = sample.name;
    $('#drawer-task').textContent = sample.task;

    $('#spec-skeleton').textContent = sample.skeleton;
    $('#spec-density').textContent = sample.density;
    $('#spec-width').textContent = widthLabel(sample.width);
    $('#spec-color').textContent = colorLabel(sample.color);
    $('#spec-font').textContent = sample.font;
    $('#spec-wcag').textContent = '正文 ' + sample.wcagBody + ' · 最低 ' + sample.wcagMin;

    drawerFrame.src = sample.dir + '/index.html';
    drawerFrame.title = sample.id + ' ' + sample.name + ' 实时预览';
    fitShot();

    var pagePath = sample.dir + '/index.html';
    drawerOpenLink.href = pagePath;
    drawerPath.textContent = pagePath;

    window.clearTimeout(drawerTimer);
    drawer.hidden = false;
    drawerOpen = true;
    updateLock();

    // 先显示再触发过渡，保证 200ms ease-out 生效
    void drawer.offsetWidth;
    drawer.classList.add('is-open');
    window.requestAnimationFrame(function () { drawerClose.focus(); });
  }

  function closeDrawer(restoreFocus) {
    if (!drawerOpen) { return; }
    drawerOpen = false;
    drawer.classList.remove('is-open');

    window.clearTimeout(drawerTimer);
    drawerTimer = window.setTimeout(function () {
      drawer.hidden = true;
      currentSample = null;
      updateLock();
      if (restoreFocus !== false && lastFocus && document.contains(lastFocus)) {
        lastFocus.focus();
      }
    }, 210);
  }

  function openNav() {
    if (navOpen || !isMobile()) { return; }
    navOpen = true;
    sider.classList.add('is-open');
    siderScrim.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    updateLock();
    // 等 200ms 滑入完成后再移入焦点（visibility 过渡期间 focus 会被忽略）
    window.setTimeout(function () {
      if (navOpen) { siderClose.focus(); }
    }, 220);
  }

  function closeNav(restoreFocus) {
    if (!navOpen) { return; }
    navOpen = false;
    sider.classList.remove('is-open');
    siderScrim.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
    updateLock();
    if (restoreFocus && isMobile()) {
      // 等关闭按钮 / 分组按钮的默认聚焦结束后再还给菜单按钮
      window.requestAnimationFrame(function () {
        if (!navOpen) { menuBtn.focus(); }
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* 复制与 toast                                                        */
  /* ------------------------------------------------------------------ */

  function copyText(text) {
    return new Promise(function (resolve) {
      var fallback = function () {
        try {
          var ta = document.createElement('textarea');
          ta.className = 'copy-helper';
          ta.value = text;
          ta.setAttribute('readonly', '');
          document.body.appendChild(ta);
          ta.select();
          ta.setSelectionRange(0, text.length);
          var ok = document.execCommand('copy');
          document.body.removeChild(ta);
          resolve(ok);
        } catch (err) {
          resolve(false);
        }
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          resolve(true);
        }).catch(fallback);
      } else {
        fallback();
      }
    });
  }

  function showToast(message) {
    window.clearTimeout(toastTimer);
    window.clearTimeout(toastHideTimer);
    toast.textContent = message;
    toast.hidden = false;
    void toast.offsetWidth;
    toast.classList.add('is-show');

    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-show');
      toastHideTimer = window.setTimeout(function () { toast.hidden = true; }, 200);
    }, 2400);
  }

  /* ------------------------------------------------------------------ */
  /* 事件                                                                */
  /* ------------------------------------------------------------------ */

  document.addEventListener('click', function (e) {
    var openBtn = e.target.closest('[data-open]');
    if (openBtn) {
      var sample = SAMPLES.filter(function (s) { return s.id === openBtn.getAttribute('data-open'); })[0];
      if (sample) { openDrawer(sample, openBtn); }
    }
  });

  navEl.addEventListener('click', function (e) {
    var toggle = e.target.closest('[data-toggle]');
    if (toggle) {
      var key = toggle.getAttribute('data-toggle');
      expanded[key] = !expanded[key];
      syncNav();
      return;
    }

    var btn = e.target.closest('[data-group]');
    if (!btn) { return; }
    var group = btn.getAttribute('data-group');

    if (group === 'all') {
      state.group = 'all';
      expanded = {};
    } else {
      state.group = group;
      expanded[group] = true;
    }

    syncNav();
    render();

    if (isMobile()) { closeNav(true); }
  });

  chipsEl.addEventListener('click', function (e) {
    var chip = e.target.closest('[data-task]');
    if (!chip) { return; }
    state.task = chip.getAttribute('data-task');
    syncChips();
    render();
  });

  document.querySelectorAll('[data-view]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var view = btn.getAttribute('data-view');
      if (state.view === view) { return; }
      state.view = view;

      document.querySelectorAll('[data-view]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === view));
      });

      render();
    });
  });

  qEl.addEventListener('input', function () {
    state.q = qEl.value;
    btnSearchClear.hidden = !state.q;
    render();
  });

  btnSearchClear.addEventListener('click', function () {
    clearSearch(true);
  });

  resetBtn.addEventListener('click', function () {
    resetAll(true);
  });

  btnEmptySearch.addEventListener('click', function () {
    clearSearch(true);
  });

  btnEmptyReset.addEventListener('click', function () {
    resetAll(true);
  });

  /* 移动端左导航 */
  menuBtn.addEventListener('click', function () {
    if (navOpen) { closeNav(true); } else { openNav(); }
  });
  siderClose.addEventListener('click', function () { closeNav(true); });
  siderScrim.addEventListener('click', function () { closeNav(true); });

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-sider-close]')) { closeNav(true); }
  });

  /* 抽屉关闭 */
  drawerClose.addEventListener('click', function () { closeDrawer(true); });
  document.querySelectorAll('[data-drawer-close]').forEach(function (el) {
    el.addEventListener('click', function () { closeDrawer(true); });
  });

  drawerCopy.addEventListener('click', function () {
    if (!currentSample) { return; }
    var pagePath = currentSample.dir + '/index.html';
    copyText(pagePath).then(function (ok) {
      showToast(ok ? ('已复制：' + pagePath) : '复制失败，请手动选择路径复制');
    });
  });

  function trapFocusWithin(container, e) {
    var nodes = Array.prototype.slice.call(
      container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) { return el.getClientRects().length > 0; });

    if (!nodes.length) { return; }

    var first = nodes[0];
    var last = nodes[nodes.length - 1];

    if (e.shiftKey) {
      if (document.activeElement === first || !container.contains(document.activeElement)) {
        e.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !container.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  }

  /* 键盘：Esc / 抽屉与移动端导航的焦点圈定 */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (drawerOpen) {
        e.preventDefault();
        closeDrawer(true);
        return;
      }
      if (navOpen) {
        e.preventDefault();
        closeNav(true);
        return;
      }
      if (document.activeElement === qEl && qEl.value) {
        e.preventDefault();
        clearSearch(true);
      }
      return;
    }

    if (e.key === 'Tab') {
      if (drawerOpen) {
        trapFocusWithin(drawerPanel, e);
      } else if (navOpen) {
        trapFocusWithin(sider, e);
      }
    }
  });

  /* 视口从移动端回到桌面时收起左导航 */
  window.addEventListener('resize', function () {
    if (!isMobile() && navOpen) { closeNav(false); }
  });

  /* ------------------------------------------------------------------ */
  /* 初始化                                                              */
  /* ------------------------------------------------------------------ */

  $('#total-badge').textContent = TOTAL;
  $('#total-badge').setAttribute('aria-label', '共 ' + TOTAL + ' 个样板');
  $('#sider-status').textContent = TOTAL + ' / ' + TOTAL + ' 已交付';

  renderNav();
  renderChips();
  syncNav();
  syncChips();
  render();
})();
