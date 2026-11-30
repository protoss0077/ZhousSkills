/* ==========================================================================
   S02 · arco-cardlist —— 项目列表（卡片 / 列表双视图）
   真实实现的交互：搜索、筛选、排序、视图切换、翻页、刷新（骨架屏）、空状态
   需要后端/跳转的操作：统一走「样板页面，功能未实现」提示层
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------- 演示数据：18 个项目 ---------------- */
  var PROJECTS = [
    { id: 'p18', name: 'Zhous 协同办公平台', code: 'PRJ-2026-018', status: 'active',   dept: '产品研发', owner: '陈思远', progress: 68,  updated: '2026-11-24 14:32', cover: 'a', members: ['陈', '林', '赵', '谢'], desc: '统一日程、文档与审批入口，先覆盖 6 个事业部的日常协作流程。' },
    { id: 'p17', name: '数据中台二期',     code: 'PRJ-2026-017', status: 'active',   dept: '数据智能', owner: '周牧之', progress: 42,  updated: '2026-11-24 10:15', cover: 'b', members: ['周', '陆', '唐'],       desc: '补齐实时链路与指标口径，把 12 张核心报表迁到新模型上。' },
    { id: 'p16', name: '智能客服知识库',   code: 'PRJ-2026-016', status: 'paused',   dept: '客户成功', owner: '沈知微', progress: 55,  updated: '2026-11-23 17:40', cover: 'c', members: ['沈', '方'],             desc: '沉淀高频问题与话术，工单一次解决率目标从 61% 提到 78%。' },
    { id: 'p04', name: '门店数字化改造',   code: 'PRJ-2025-112', status: 'pending',  dept: '市场增长', owner: '林雨桐', progress: 0,   updated: '2026-11-23 09:22', cover: 'd', members: ['林'],                  desc: '替换 240 家门店的收银与库存终端，等待区域试点验收后启动。' },
    { id: 'p15', name: '会员增长体系',     code: 'PRJ-2026-015', status: 'active',   dept: '市场增长', owner: '秦朗',   progress: 81,  updated: '2026-11-22 16:08', cover: 'e', members: ['秦', '何', '洪'],       desc: '整合积分、等级与权益，重构会员中心的触达与召回策略。' },
    { id: 'p06', name: '供应链可视化平台', code: 'PRJ-2025-109', status: 'archived', dept: '数据智能', owner: '唐砚',   progress: 100, updated: '2026-11-21 15:55', cover: 'f', members: ['唐', '白'],             desc: '打通采购、仓储与物流节点，已在三个区域完成验收归档。' },
    { id: 'p14', name: '移动端体验改版',   code: 'PRJ-2026-014', status: 'active',   dept: '产品研发', owner: '谢云舟', progress: 37,  updated: '2026-11-21 11:30', cover: 'a', members: ['谢', '郑', '龚'],       desc: '重做首页与下单链路，首屏加载时间目标从 2.4s 降到 1.1s。' },
    { id: 'p08', name: '财务共享中心',     code: 'PRJ-2025-108', status: 'active',   dept: '财务中心', owner: '顾明轩', progress: 72,  updated: '2026-11-20 18:12', cover: 'b', members: ['顾', '许', '卫'],       desc: '费用报销、对公付款统一到共享中心，月结周期缩短到 3 天。' },
    { id: 'p09', name: '安全合规审计系统', code: 'PRJ-2026-013', status: 'paused',   dept: '数据智能', owner: '陆景行', progress: 26,  updated: '2026-11-20 10:44', cover: 'c', members: ['陆', '傅'],             desc: '补齐操作审计与数据分级，等保三级测评整改项暂缓推进。' },
    { id: 'p12', name: '客户画像引擎',     code: 'PRJ-2026-012', status: 'active',   dept: '数据智能', owner: '白露',   progress: 63,  updated: '2026-11-19 16:20', cover: 'd', members: ['白', '江'],             desc: '把 40 余个标签收敛成统一画像，支撑精准营销与风控名单。' },
    { id: 'p11', name: '内容推荐算法',     code: 'PRJ-2026-011', status: 'pending',  dept: '数据智能', owner: '曹砚秋', progress: 0,   updated: '2026-11-19 09:05', cover: 'e', members: ['曹'],                  desc: '冷启动与多样性策略待评审，评审通过后排入下个迭代。' },
    { id: 'p07', name: '客服工单重构',     code: 'PRJ-2025-106', status: 'archived', dept: '客户成功', owner: '傅净',   progress: 100, updated: '2026-11-18 17:33', cover: 'f', members: ['傅', '罗'],             desc: '工单流转从 5 级压到 2 级，平均响应时间下降 38%，已归档。' },
    { id: 'p13', name: '渠道结算系统',     code: 'PRJ-2026-010', status: 'active',   dept: '财务中心', owner: '许南乔', progress: 48,  updated: '2026-11-18 11:16', cover: 'a', members: ['许', '卫'],             desc: '对账、开票、打款三流合一，覆盖 36 家渠道商的月度结算。' },
    { id: 'p02', name: '员工培训平台',     code: 'PRJ-2026-009', status: 'paused',   dept: '人力资源', owner: '苏晚晴', progress: 33,  updated: '2026-11-17 15:02', cover: 'b', members: ['苏', '罗'],             desc: '课程、考试与学分体系已完成一半，预算调整后暂停排期。' },
    { id: 'p03', name: '仓储调度优化',     code: 'PRJ-2025-105', status: 'pending',  dept: '数据智能', owner: '洪嘉树', progress: 0,   updated: '2026-11-16 14:47', cover: 'c', members: ['洪'],                  desc: '波次拣选与 AGV 路径算法选型中，等待仓储侧确认试点仓。' },
    { id: 'p10', name: '合同电子签',       code: 'PRJ-2026-008', status: 'active',   dept: '财务中心', owner: '卫子衿', progress: 59,  updated: '2026-11-16 09:38', cover: 'd', members: ['卫', '顾'],             desc: '对接第三方签章服务，覆盖销售与采购两类标准合同模板。' },
    { id: 'p05', name: '经营分析看板',     code: 'PRJ-2026-007', status: 'active',   dept: '数据智能', owner: '温以宁', progress: 74,  updated: '2026-11-15 16:25', cover: 'e', members: ['温', '周', '白'],       desc: '给管理层提供收入、成本、人效三张日报，替代手工汇总表。' },
    { id: 'p01', name: '海外站点本地化',   code: 'PRJ-2025-104', status: 'archived', dept: '市场增长', owner: '何予安', progress: 100, updated: '2026-11-14 10:12', cover: 'f', members: ['何', '苏'],             desc: '完成东南亚四国语言与支付本地化，站点已全量上线并归档。' }
  ];

  var STATUS = {
    active:   { label: '进行中', cls: 'tag--active' },
    pending:  { label: '待启动', cls: 'tag--pending' },
    paused:   { label: '已暂停', cls: 'tag--paused' },
    archived: { label: '已归档', cls: 'tag--archived' }
  };

  var PAGE_SIZE_DESKTOP = 9;
  var PAGE_SIZE_TABLET = 6;   // ≤768：手机上 9 张卡整页近 2800px，太长
  var PAGE_SIZE_PHONE = 5;    // ≤480

  /* 窄屏收敛每页条数：375 宽整页约 1800px，不用滑很久 */
  function pageSize() {
    if (window.matchMedia('(max-width: 480px)').matches) { return PAGE_SIZE_PHONE; }
    if (window.matchMedia('(max-width: 768px)').matches) { return PAGE_SIZE_TABLET; }
    return PAGE_SIZE_DESKTOP;
  }

  var currentPageSize = pageSize();

  /* ---------------- 状态 ---------------- */
  var state = {
    filters: { q: '', status: '', dept: '' },
    sort: 'updated',
    view: 'card',
    page: 1,
    loading: false
  };

  /* ---------------- DOM ---------------- */
  var $ = function (sel) { return document.querySelector(sel); };

  var el = {
    q:            $('#q'),
    status:       $('#status'),
    dept:         $('#dept'),
    sort:         $('#sort'),
    reset:        $('#btn-reset'),
    refresh:      $('#btn-refresh'),
    resultCount:  $('#result-count'),
    segmented:    $('.segmented'),
    viewCard:     $('#view-card'),
    viewList:     $('#view-list'),
    cards:        $('#cards'),
    tbody:        $('#tbody'),
    table:        $('#project-table'),
    tableScroll:  $('#table-scroll'),
    tableWrap:    $('#table-wrap'),
    tableHint:    $('#table-hint'),
    empty:        $('#empty'),
    clearFilters: $('#btn-clear-filters'),
    pager:        $('#pager'),
    modal:        $('#modal'),
    modalDesc:    $('#modal-desc'),
    modalOk:      $('#modal-ok'),
    menu:         $('#btn-menu'),
    sider:        $('#sider'),
    scrim:        $('#sider-scrim')
  };

  var lastFocus = null;
  var searchTimer = null;

  /* ---------------- 工具 ---------------- */
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function avatarClass(text) {
    var n = 0;
    for (var i = 0; i < text.length; i++) { n += text.charCodeAt(i); }
    return 'avatar--' + 'abcde'.charAt(n % 5);
  }

  function matches(project) {
    var f = state.filters;
    if (f.status && project.status !== f.status) { return false; }
    if (f.dept && project.dept !== f.dept) { return false; }
    if (f.q) {
      var needle = f.q.toLowerCase();
      var hay = (project.name + ' ' + project.code + ' ' + project.owner).toLowerCase();
      if (hay.indexOf(needle) === -1) { return false; }
    }
    return true;
  }

  function currentRows() {
    var rows = PROJECTS.filter(matches);
    rows.sort(function (a, b) {
      if (state.sort === 'progress') {
        if (b.progress !== a.progress) { return b.progress - a.progress; }
        return b.updated.localeCompare(a.updated);
      }
      if (state.sort === 'name') {
        return a.name.localeCompare(b.name, 'zh-Hans-CN');
      }
      return b.updated.localeCompare(a.updated);
    });
    return rows;
  }

  function pageCount(total) {
    return Math.max(1, Math.ceil(total / currentPageSize));
  }

  function currentPageRows(rows) {
    var start = (state.page - 1) * currentPageSize;
    return rows.slice(start, start + currentPageSize);
  }

  /* ---------------- 渲染：卡片 ---------------- */
  function cardHtml(project) {
    var st = STATUS[project.status];
    var doneCls = project.progress >= 100 ? ' progress__bar--done' : '';
    var avatars = project.members.slice(0, 3).map(function (name) {
      return '<span class="avatar ' + avatarClass(name) + '" aria-hidden="true">' + esc(name) + '</span>';
    }).join('');
    var more = project.members.length > 3
      ? '<span class="avatar avatar--more" aria-hidden="true">+' + (project.members.length - 3) + '</span>'
      : '';

    return '' +
      '<article class="card" data-id="' + project.id + '">' +
        '<div class="card__top">' +
          '<span class="card__cover cover--' + project.cover + '" aria-hidden="true">' +
            '<svg class="icon" focusable="false"><use href="#i-folder"></use></svg>' +
          '</span>' +
          '<div class="card__id">' +
            '<h3 class="card__name">' +
              '<button type="button" class="card__name-btn" data-pseudo="查看详情" data-pseudo-target="' + esc(project.name) + '">' +
                esc(project.name) +
              '</button>' +
            '</h3>' +
            '<p class="card__code">' + esc(project.code) + '</p>' +
          '</div>' +
          '<button type="button" class="icon-btn card__more" data-pseudo="更多操作" data-pseudo-target="' + esc(project.name) + '"' +
            ' aria-label="' + esc(project.name) + ' 更多操作">' +
            '<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-more"></use></svg>' +
          '</button>' +
        '</div>' +
        '<div class="card__tags">' +
          '<span class="tag ' + st.cls + '"><span class="tag__dot" aria-hidden="true"></span>' + st.label + '</span>' +
          '<span class="chip">' + esc(project.dept) + '</span>' +
        '</div>' +
        '<p class="card__desc">' + esc(project.desc) + '</p>' +
        '<div class="card__progress">' +
          '<div class="progress" role="progressbar" aria-label="' + esc(project.name) + ' 完成度"' +
            ' aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + project.progress + '">' +
            '<span class="progress__bar' + doneCls + '" style="width:' + project.progress + '%"></span>' +
          '</div>' +
          '<span class="card__pct">' + project.progress + '%</span>' +
        '</div>' +
        '<div class="card__foot">' +
          '<div class="avatars" aria-label="协作成员 ' + project.members.length + ' 人">' + avatars + more + '</div>' +
          '<time class="card__updated" datetime="' + project.updated.replace(' ', 'T') + '">' +
            project.updated.slice(5) + ' 更新</time>' +
        '</div>' +
      '</article>';
  }

  function cardSkeletonHtml() {
    var out = '';
    for (var i = 0; i < currentPageSize; i++) {
      out += '<article class="card" aria-hidden="true">' +
        '<div class="card__top"><span class="sk sk--circle"></span>' +
          '<div class="card__id"><span class="sk sk--line sk--w60"></span>' +
          '<span class="sk sk--line-sm sk--w40" style="margin-top:8px"></span></div>' +
        '</div>' +
        '<div class="card__tags"><span class="sk sk--tag"></span></div>' +
        '<span class="sk sk--line"></span><span class="sk sk--line sk--w60"></span>' +
        '<span class="sk sk--bar"></span>' +
        '<div class="card__foot"><span class="sk sk--avatar"></span><span class="sk sk--line-sm sk--w40"></span></div>' +
      '</article>';
    }
    return out;
  }

  /* ---------------- 渲染：列表 ---------------- */
  function rowHtml(project) {
    var st = STATUS[project.status];
    var doneCls = project.progress >= 100 ? ' progress__bar--done' : '';
    return '' +
      '<tr data-id="' + project.id + '">' +
        '<td class="col-project">' +
          '<div class="project-cell">' +
            '<span class="card__cover cover--' + project.cover + '" aria-hidden="true">' +
              '<svg class="icon" focusable="false"><use href="#i-folder"></use></svg>' +
            '</span>' +
            '<span class="project-cell__text">' +
              '<span class="project-cell__name">' + esc(project.name) + '</span>' +
              '<span class="project-cell__code">' + esc(project.code) + '</span>' +
            '</span>' +
          '</div>' +
        '</td>' +
        '<td class="col-status"><span class="tag ' + st.cls + '">' +
          '<span class="tag__dot" aria-hidden="true"></span>' + st.label + '</span></td>' +
        '<td class="col-dept">' + esc(project.dept) + '</td>' +
        '<td class="col-owner"><span class="owner-cell">' +
          '<span class="avatar ' + avatarClass(project.owner) + '" aria-hidden="true">' + esc(project.owner.charAt(0)) + '</span>' +
          esc(project.owner) + '</span></td>' +
        '<td class="col-progress"><span class="progress-cell">' +
          '<span class="progress" role="progressbar" aria-label="' + esc(project.name) + ' 完成度"' +
            ' aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + project.progress + '">' +
            '<span class="progress__bar' + doneCls + '" style="width:' + project.progress + '%"></span>' +
          '</span>' +
          '<span class="progress-cell__pct">' + project.progress + '%</span></span></td>' +
        '<td class="col-updated"><time class="card__updated" datetime="' + project.updated.replace(' ', 'T') + '">' +
          project.updated + '</time></td>' +
        '<td class="col-actions"><span class="row-actions">' +
          '<button type="button" class="row-link" data-pseudo="查看详情" data-pseudo-target="' + esc(project.name) + '">查看</button>' +
          '<button type="button" class="row-link row-link--danger" data-pseudo="删除" data-pseudo-target="' + esc(project.name) + '">删除</button>' +
        '</span></td>' +
      '</tr>';
  }

  function rowSkeletonHtml() {
    var out = '';
    for (var i = 0; i < currentPageSize; i++) {
      out += '<tr aria-hidden="true">' +
        '<td class="col-project"><div class="project-cell">' +
          '<span class="sk sk--circle"></span>' +
          '<span class="project-cell__text"><span class="sk sk--line sk--w60"></span>' +
          '<span class="sk sk--line-sm sk--w40" style="margin-top:8px"></span></span>' +
        '</div></td>' +
        '<td class="col-status"><span class="sk sk--tag"></span></td>' +
        '<td class="col-dept"><span class="sk sk--line sk--w60"></span></td>' +
        '<td class="col-owner"><span class="sk sk--line sk--w60"></span></td>' +
        '<td class="col-progress"><span class="sk sk--bar"></span></td>' +
        '<td class="col-updated"><span class="sk sk--line"></span></td>' +
        '<td class="col-actions"><span class="sk sk--line sk--w40"></span></td>' +
      '</tr>';
    }
    return out;
  }

  /* ---------------- 分页 ---------------- */
  function pagerHtml(total) {
    var pages = pageCount(total);
    var nums = [];
    for (var i = 1; i <= pages; i++) {
      nums.push('<button type="button" class="pager__num" data-page="' + i + '"' +
        (i === state.page ? ' aria-current="page"' : '') + ' aria-label="第 ' + i + ' 页">' + i + '</button>');
    }
    return '' +
      '<nav class="pager" aria-label="分页导航">' +
        '<span class="pager__total">共 ' + total + ' 条</span>' +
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
        '</div>' +
      '</nav>';
  }

  /* ---------------- 窄屏横滑暗示 ---------------- */
  function updateTableScroll() {
    var wrap = el.tableWrap;
    if (!wrap) { return; }
    var listVisible = !el.viewList.hidden;
    var scrollable = listVisible && wrap.scrollWidth > wrap.clientWidth + 1;
    el.tableScroll.classList.toggle('is-scrollable', scrollable);
    el.tableHint.hidden = !scrollable;
    var atEnd = wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 2;
    el.tableScroll.classList.toggle('is-end', atEnd);
  }

  /* ---------------- 主渲染 ---------------- */
  function render() {
    var rows = currentRows();
    var total = rows.length;
    var pages = pageCount(total);
    if (state.page > pages) { state.page = pages; }

    el.table.setAttribute('aria-busy', state.loading ? 'true' : 'false');

    var isCard = state.view === 'card';
    el.viewCard.hidden = !isCard;
    el.viewList.hidden = isCard;

    if (total === 0 && !state.loading) {
      el.viewCard.hidden = true;
      el.viewList.hidden = true;
      el.empty.hidden = false;
      el.cards.innerHTML = '';
      el.tbody.innerHTML = '';
    } else {
      el.empty.hidden = true;
      var pageRows = currentPageRows(rows);

      if (isCard) {
        el.cards.innerHTML = state.loading
          ? cardSkeletonHtml()
          : pageRows.map(cardHtml).join('');
      } else {
        el.tbody.innerHTML = state.loading
          ? rowSkeletonHtml()
          : pageRows.map(rowHtml).join('');
      }
    }

    el.resultCount.textContent = '共 ' + total + ' 条';
    var caption = document.querySelector('#project-table caption');
    if (caption) { caption.textContent = '项目列表，共 ' + total + ' 个项目，可按最近更新、进度或名称排序'; }
    el.pager.innerHTML = pagerHtml(total);
    el.pager.hidden = total === 0;
    updateTableScroll();
  }

  function syncViewButtons() {
    Array.prototype.forEach.call(el.segmented.querySelectorAll('[data-view]'), function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-view') === state.view ? 'true' : 'false');
    });
  }

  function focusCurrentPage() {
    var current = el.pager.querySelector('.pager__num[aria-current="page"]');
    if (current) { current.focus(); }
  }

  /* ---------------- 伪交互提示层 ---------------- */
  function openModal(action, target) {
    lastFocus = document.activeElement;
    var label = target ? action + ' ' + target : action;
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

  /* ---------------- 抽屉导航（≤1024） ---------------- */
  function isDrawerMode() {
    return window.matchMedia('(max-width: 1024px)').matches;
  }

  function openDrawer() {
    el.sider.classList.add('is-open');
    el.scrim.hidden = false;
    el.menu.setAttribute('aria-expanded', 'true');
    var first = el.sider.querySelector('.nav__link');
    if (first) { first.focus(); }
  }

  function closeDrawer(restoreFocus) {
    if (!el.sider.classList.contains('is-open')) { return; }
    el.sider.classList.remove('is-open');
    el.scrim.hidden = true;
    el.menu.setAttribute('aria-expanded', 'false');
    if (restoreFocus !== false) { el.menu.focus(); }
  }

  /* ---------------- 事件：筛选与排序 ---------------- */
  function applyFilters() {
    state.filters.q = el.q.value.trim();
    state.filters.status = el.status.value;
    state.filters.dept = el.dept.value;
    state.page = 1;
    render();
  }

  el.q.addEventListener('input', function () {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(applyFilters, 200);
  });

  [el.status, el.dept].forEach(function (select) {
    select.addEventListener('change', applyFilters);
  });

  el.sort.addEventListener('change', function () {
    state.sort = el.sort.value;
    state.page = 1;
    render();
  });

  el.reset.addEventListener('click', function () {
    el.q.value = '';
    el.status.value = '';
    el.dept.value = '';
    el.sort.value = 'updated';
    state.sort = 'updated';
    applyFilters();
    el.q.focus();
  });

  el.clearFilters.addEventListener('click', function () {
    el.reset.click();
  });

  /* ---------------- 事件：视图切换 ---------------- */
  el.segmented.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-view]');
    if (!btn) { return; }
    state.view = btn.getAttribute('data-view');
    state.page = 1;
    syncViewButtons();
    render();
  });

  /* ---------------- 事件：刷新 ---------------- */
  el.refresh.addEventListener('click', function () {
    if (state.loading) { return; }
    state.loading = true;
    el.refresh.classList.add('is-spinning');
    render();
    window.setTimeout(function () {
      state.loading = false;
      el.refresh.classList.remove('is-spinning');
      render();
    }, 700);
  });

  /* ---------------- 事件：分页 ---------------- */
  el.pager.addEventListener('click', function (e) {
    var prev = e.target.closest('[data-prev]');
    var next = e.target.closest('[data-next]');
    var num = e.target.closest('[data-page]');
    if (prev && !prev.disabled) { state.page -= 1; render(); focusCurrentPage(); return; }
    if (next && !next.disabled) { state.page += 1; render(); focusCurrentPage(); return; }
    if (num) { state.page = Number(num.dataset.page); render(); focusCurrentPage(); }
  });

  /* ---------------- 事件：伪交互统一入口 ---------------- */
  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-pseudo]');
    if (trigger) {
      e.preventDefault();
      if (trigger.closest('.sider')) { closeDrawer(); }
      openModal(trigger.getAttribute('data-pseudo'), trigger.getAttribute('data-pseudo-target'));
      return;
    }
    if (e.target.closest('[data-modal-close]')) {
      closeModal();
    }
  });

  /* ---------------- 事件：键盘 ---------------- */
  document.addEventListener('keydown', function (e) {
    if (!el.modal.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') {
        var focusables = el.modal.querySelectorAll('button, [href], input, select, textarea');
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
    if (e.key === 'Escape' && el.sider.classList.contains('is-open')) {
      closeDrawer();
    }
  });

  /* ---------------- 事件：抽屉 / 尺寸 ---------------- */
  el.menu.addEventListener('click', function () {
    if (el.sider.classList.contains('is-open')) { closeDrawer(); }
    else { openDrawer(); }
  });

  el.scrim.addEventListener('click', function () { closeDrawer(); });

  window.addEventListener('resize', function () {
    if (!isDrawerMode()) { closeDrawer(false); }
    updateTableScroll();
    var ps = pageSize();
    if (ps !== currentPageSize) {
      currentPageSize = ps;
      state.page = 1;
      render();
    }
  });

  el.tableWrap.addEventListener('scroll', updateTableScroll, { passive: true });

  el.sider.addEventListener('click', function (e) {
    var link = e.target.closest('.nav__link');
    if (link && link.getAttribute('aria-current') === 'page') { e.preventDefault(); }
  });

  /* ---------------- 启动 ---------------- */
  syncViewButtons();
  render();
})();
