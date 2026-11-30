/* ==========================================================================
   S25 · antd-skeletons —— 加载骨架屏（列表 / 卡片 / 详情三套）
   真实交互：视图 tab 切换（aria-selected / hidden / hash 同步）、
             加载中 / 已加载切换、重新加载 1.2s 模拟、关闭弹层；
             主题选择由 js/theme.js 提供
   需要后端 / 路由的动作：统一走「样板页面，功能未实现」提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ---------------- 演示数据：8 个项目 ----------------
     列表渲染 8 条；卡片取前 6 条作为「重点项目」；
     详情使用第 1 条，保证同一项目的进度 / 负责人 / 更新时间三处一致。 */
  var DATA = [
    { name: '客户数据中台二期', id: 'PRJ-2026-0148', dept: '零售事业部', owner: '陈思远', avatar: 'a', progress: 72, status: '进行中', tone: 'info', updated: '11-30 09:12', iso: '2026-11-30T09:12', boards: 3 },
    { name: '零售门店客流看板', id: 'PRJ-2026-0139', dept: '零售事业部', owner: '林雨桐', avatar: 'b', progress: 100, status: '已完成', tone: 'success', updated: '11-29 18:40', iso: '2026-11-29T18:40', boards: 5 },
    { name: '供应链预警模型', id: 'PRJ-2026-0152', dept: '供应链中心', owner: '赵怀安', avatar: 'c', progress: 46, status: '进行中', tone: 'info', updated: '11-30 08:26', iso: '2026-11-30T08:26', boards: 2 },
    { name: '会员分层运营', id: 'PRJ-2026-0161', dept: '会员增长部', owner: '周牧之', avatar: 'd', progress: 0, status: '待审核', tone: 'warn', updated: '11-28 16:05', iso: '2026-11-28T16:05', boards: 1 },
    { name: '结算对账自动化', id: 'PRJ-2026-0126', dept: '财务数字化', owner: '苏晚晴', avatar: 'e', progress: 88, status: '进行中', tone: 'info', updated: '11-30 07:52', iso: '2026-11-30T07:52', boards: 4 },
    { name: '渠道归因分析', id: 'PRJ-2026-0118', dept: '市场运营部', owner: '顾清和', avatar: 'a', progress: 100, status: '已完成', tone: 'success', updated: '11-27 15:18', iso: '2026-11-27T15:18', boards: 2 },
    { name: '售后工单主题库', id: 'PRJ-2026-0107', dept: '客户服务部', owner: '沈知微', avatar: 'b', progress: 34, status: '已暂停', tone: 'neutral', updated: '11-26 11:43', iso: '2026-11-26T11:43', boards: 1 },
    { name: '门店补货预测', id: 'PRJ-2026-0094', dept: '供应链中心', owner: '秦亦舟', avatar: 'c', progress: 61, status: '进行中', tone: 'info', updated: '11-30 09:05', iso: '2026-11-30T09:05', boards: 3 }
  ];
  var CARDS = DATA.slice(0, 6);

  var TABS = [
    { key: 'list', tab: $('#tab-list'), panel: $('#view-list') },
    { key: 'card', tab: $('#tab-card'), panel: $('#view-card') },
    { key: 'detail', tab: $('#tab-detail'), panel: $('#view-detail') }
  ];

  var state = {
    loading: true,
    pending: false,
    tab: 'list',
    timer: null,
    modalFocus: null
  };

  var el = {
    topbar: $('.topbar'),
    tbody: $('#tbody'),
    table: $('#project-table'),
    listRegion: $('#list-region'),
    listCount: $('#list-count'),
    cardRegion: $('#card-region'),
    cardCount: $('#card-count'),
    cards: $('#cards'),
    detailRegion: $('#detail-region'),
    detailSkeleton: $('[data-detail-skeleton]'),
    detailLoaded: $('[data-detail-loaded]'),
    tablist: $('.tabs'),
    btnReset: $('#btn-reset'),
    status: $('#load-status'),
    tableWrap: $('#table-wrap'),
    tableFrame: $('#table-frame'),
    tableHint: $('#table-hint'),
    modal: $('#modal'),
    modalDesc: $('#modal-desc'),
    modalOk: $('#modal-ok')
  };

  /* ---------------- 骨架与真实内容的模板 ---------------- */
  function skeletonRow() {
    return '<tr class="sk-row" aria-hidden="true">' +
      '<td><span class="sk sk--line" style="width: 74%"></span>' +
        '<span class="sk sk--line-sm" style="width: 44%"></span></td>' +
      '<td><span class="person-skel"><span class="sk sk--avatar"></span>' +
        '<span class="sk sk--line" style="width: 64px"></span></span></td>' +
      '<td><span class="sk sk--bar"></span></td>' +
      '<td><span class="sk sk--tag"></span></td>' +
      '<td><span class="sk sk--line" style="width: 72%"></span></td>' +
    '</tr>';
  }

  function rowHtml(p) {
    return '<tr class="data-row">' +
      '<td><span class="cell-title">' + p.name + '</span>' +
        '<span class="cell-sub">' + p.id + ' · ' + p.dept + '</span></td>' +
      '<td><span class="person">' +
        '<span class="avatar avatar--' + p.avatar + '" aria-hidden="true">' + p.owner.charAt(0) + '</span>' +
        '<span class="person__name">' + p.owner + '</span></span></td>' +
      '<td><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" ' +
          'aria-valuenow="' + p.progress + '" aria-label="' + p.name + ' 进度">' +
        '<span class="progress__track"><span class="progress__fill" style="width: ' + p.progress + '%"></span></span>' +
        '<span class="progress__num">' + p.progress + '%</span></div></td>' +
      '<td><span class="tag tag--' + p.tone + '"><span class="tag__dot" aria-hidden="true"></span>' + p.status + '</span></td>' +
      '<td><time datetime="' + p.iso + '">' + p.updated + '</time></td>' +
    '</tr>';
  }

  function skeletonCard() {
    return '<article class="card project-card card--sk is-skeleton" aria-hidden="true">' +
      '<div class="project-card__head">' +
        '<span class="sk sk--line" style="width: 58%"></span>' +
        '<span class="sk sk--tag"></span>' +
      '</div>' +
      '<span class="sk sk--line-sm" style="width: 42%"></span>' +
      '<div class="project-card__progress">' +
        '<span class="sk sk--bar"></span>' +
      '</div>' +
      '<div class="project-card__foot">' +
        '<span class="sk sk--line-sm" style="width: 64%"></span>' +
      '</div>' +
    '</article>';
  }

  function cardHtml(p) {
    return '<article class="card project-card">' +
      '<div class="project-card__head">' +
        '<h3 class="project-card__title">' + p.name + '</h3>' +
        '<span class="tag tag--' + p.tone + '"><span class="tag__dot" aria-hidden="true"></span>' + p.status + '</span>' +
      '</div>' +
      '<p class="project-card__meta">负责人 ' + p.owner + ' · ' + p.dept + '</p>' +
      '<div class="project-card__progress">' +
        '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" ' +
          'aria-valuenow="' + p.progress + '" aria-label="' + p.name + ' 进度">' +
          '<span class="progress__track"><span class="progress__fill" style="width: ' + p.progress + '%"></span></span>' +
          '<span class="progress__num">' + p.progress + '%</span>' +
        '</div>' +
      '</div>' +
      '<p class="project-card__foot">更新于 ' + p.updated + ' · 关联 ' + p.boards + ' 个看板</p>' +
    '</article>';
  }

  /* ---------------- 视图名称与状态文案 ---------------- */
  var VIEW_LABEL = { list: '列表视图', card: '卡片视图', detail: '详情视图' };

  function statusText() {
    var view = VIEW_LABEL[state.tab];
    if (state.pending) {
      return '当前：' + view + ' · 正在重新加载（1.2s）';
    }
    if (state.loading) {
      return '当前：' + view + ' · 加载中（骨架屏）';
    }
    if (state.tab === 'list') {
      return '当前：' + view + ' · 已加载（' + DATA.length + ' 个项目）';
    }
    if (state.tab === 'card') {
      return '当前：' + view + ' · 已加载（' + CARDS.length + ' 个重点项目）';
    }
    return '当前：' + view + ' · 已加载（项目详情）';
  }

  /* ---------------- 渲染：列表 ---------------- */
  function renderTable() {
    if (state.loading) {
      el.tbody.innerHTML = new Array(DATA.length + 1).join(skeletonRow());
      el.table.setAttribute('aria-busy', 'true');
      el.listRegion.setAttribute('aria-busy', 'true');
      el.listCount.textContent = '共 ' + DATA.length + ' 个项目 · 加载中';
    } else {
      el.tbody.innerHTML = DATA.map(rowHtml).join('');
      el.table.setAttribute('aria-busy', 'false');
      el.listRegion.setAttribute('aria-busy', 'false');
      el.listCount.textContent = '共 ' + DATA.length + ' 个项目 · 已加载 ' + DATA.length + ' 条';
    }
  }

  /* ---------------- 渲染：卡片 ---------------- */
  function renderCards() {
    if (state.loading) {
      el.cards.innerHTML = CARDS.map(skeletonCard).join('');
      el.cardRegion.setAttribute('aria-busy', 'true');
      el.cardCount.textContent = CARDS.length + ' 个重点项目（共 ' + DATA.length + ' 个项目）· 加载中';
    } else {
      el.cards.innerHTML = CARDS.map(cardHtml).join('');
      el.cardRegion.setAttribute('aria-busy', 'false');
      el.cardCount.textContent = CARDS.length + ' 个重点项目（共 ' + DATA.length + ' 个项目）· 已加载';
    }
  }

  /* ---------------- 渲染：详情 ---------------- */
  function renderDetail() {
    el.detailRegion.setAttribute('aria-busy', state.loading ? 'true' : 'false');
    el.detailSkeleton.hidden = !state.loading;
    el.detailLoaded.hidden = state.loading;
  }

  function applyState() {
    $$('.state-switch__btn').forEach(function (btn) {
      var on = btn.getAttribute('data-view') === (state.loading ? 'loading' : 'loaded');
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    el.btnReset.classList.toggle('is-busy', state.pending);
    el.btnReset.setAttribute('aria-busy', state.pending ? 'true' : 'false');
    el.status.textContent = statusText();
    renderTable();
    renderCards();
    renderDetail();
    if (state.tab === 'list') {
      window.requestAnimationFrame(updateTableScroll);
    }
  }

  /* ---------------- 加载状态切换 / 1.2s 模拟 ---------------- */
  function clearTimer() {
    if (state.timer) {
      window.clearTimeout(state.timer);
      state.timer = null;
    }
    state.pending = false;
  }

  function setLoading(loading) {
    clearTimer();
    state.loading = loading;
    applyState();
  }

  function reload() {
    clearTimer();
    state.loading = true;
    state.pending = true;
    applyState();
    state.timer = window.setTimeout(function () {
      state.timer = null;
      state.pending = false;
      state.loading = false;
      applyState();
    }, 1200);
  }

  /* ---------------- 视图切换：aria-selected / hidden / hash ---------------- */
  function hashKey() {
    var raw = (window.location.hash || '').replace('#', '');
    return TABS.some(function (t) { return t.key === raw; }) ? raw : '';
  }

  function syncHash(key) {
    if (window.history && window.history.replaceState) {
      try {
        window.history.replaceState(null, '', '#' + key);
        return;
      } catch (e) { /* file:// 个别环境不允许 replaceState，退回 hash 赋值 */ }
    }
    if (window.location.hash !== '#' + key) {
      window.location.hash = key;
    }
  }

  function setTab(key, options) {
    var target = TABS.filter(function (t) { return t.key === key; })[0];
    if (!target) { return; }
    options = options || {};
    state.tab = key;
    TABS.forEach(function (t) {
      var on = t.key === key;
      t.tab.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tab.tabIndex = on ? 0 : -1;
      t.panel.hidden = !on;
    });
    if (!options.skipHash) { syncHash(key); }
    el.status.textContent = statusText();
    if (key === 'list') {
      window.requestAnimationFrame(updateTableScroll);
    }
    if (options.focus) { target.tab.focus(); }
  }

  /* ---------------- 窄屏横滑提示：渐变 + 文字，滚到末尾收起渐变 ---------------- */
  function updateTableScroll() {
    if (!el.tableWrap || !el.tableFrame) { return; }
    if (el.tableWrap.offsetParent === null) { return; }
    var scrollable = el.tableWrap.scrollWidth > el.tableWrap.clientWidth + 1;
    var atEnd = el.tableWrap.scrollLeft + el.tableWrap.clientWidth >= el.tableWrap.scrollWidth - 2;
    el.tableFrame.classList.toggle('is-scrollable', scrollable);
    el.tableFrame.classList.toggle('is-end', atEnd);
    if (el.tableHint) { el.tableHint.hidden = !scrollable; }
  }

  /* ---------------- 伪交互提示层 ---------------- */
  function openModal(label, trigger) {
    state.modalFocus = (trigger && trigger.focus) ? trigger : document.activeElement;
    el.modalDesc.textContent = '「' + label + '」需要接入真实业务逻辑，本样板只演示界面与交互。';
    el.modal.hidden = false;
    el.modalOk.focus();
  }

  function closeModal() {
    if (el.modal.hidden) { return; }
    el.modal.hidden = true;
    var target = state.modalFocus;
    state.modalFocus = null;
    if (target && document.contains(target) && target.getClientRects().length > 0) {
      target.focus();
    }
  }

  function focusables(root) {
    return $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
      .filter(function (node) {
        return root.contains(node) &&
          node.getClientRects().length > 0 &&
          getComputedStyle(node).visibility !== 'hidden';
      });
  }

  function trapFocus(root, e) {
    var list = focusables(root);
    if (!list.length) { return; }
    var first = list[0];
    var last = list[list.length - 1];
    var active = document.activeElement;
    if (e.shiftKey && (active === first || !root.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !root.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ---------------- 事件：视图 tab ---------------- */
  TABS.forEach(function (item) {
    item.tab.addEventListener('click', function () {
      setTab(item.key, { focus: true });
    });
  });

  el.tablist.addEventListener('keydown', function (e) {
    var keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
    if (keys.indexOf(e.key) === -1) { return; }
    var index = TABS.map(function (t) { return t.key; }).indexOf(state.tab);
    var next = index;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      next = (index - 1 + TABS.length) % TABS.length;
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      next = (index + 1) % TABS.length;
    } else if (e.key === 'Home') {
      next = 0;
    } else if (e.key === 'End') {
      next = TABS.length - 1;
    }
    e.preventDefault();
    setTab(TABS[next].key, { focus: true });
  });

  /* ---------------- 事件：加载状态 ---------------- */
  $$('.state-switch__btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setLoading(btn.getAttribute('data-view') !== 'loaded');
    });
  });
  el.btnReset.addEventListener('click', reload);

  /* ---------------- 事件：伪交互 / 弹层 ---------------- */
  document.addEventListener('click', function (e) {
    var pseudo = e.target.closest('[data-pseudo]');
    if (pseudo) {
      e.preventDefault();
      openModal(pseudo.getAttribute('data-pseudo'), pseudo);
      return;
    }
    if (e.target.closest('[data-modal-close]')) {
      closeModal();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!el.modal.hidden) {
        e.preventDefault();
        closeModal();
      }
      return;
    }
    if (e.key === 'Tab' && !el.modal.hidden) {
      trapFocus(el.modal, e);
    }
  }, true);

  /* ---------------- 事件：hash 同步（前进 / 后退 / 手改地址） ---------------- */
  window.addEventListener('hashchange', function () {
    var key = hashKey();
    if (key && key !== state.tab) {
      setTab(key, { skipHash: true });
    }
  });

  /* ---------------- 吸顶高度动态同步 ---------------- */
  function syncStickyOffset() {
    var h = el.topbar ? el.topbar.offsetHeight : 0;
    document.documentElement.style.setProperty('--sticky-offset', (h + 8) + 'px');
  }
  window.addEventListener('resize', syncStickyOffset);
  if (window.ResizeObserver && el.topbar) {
    new ResizeObserver(syncStickyOffset).observe(el.topbar);
  }

  /* ---------------- 表格横滑状态 ---------------- */
  if (el.tableWrap) {
    el.tableWrap.addEventListener('scroll', updateTableScroll, { passive: true });
  }
  window.addEventListener('resize', function () {
    window.requestAnimationFrame(updateTableScroll);
  });

  /* ---------------- 启动 ---------------- */
  applyState();
  setTab(hashKey() || 'list', { skipHash: true });
  if (!window.location.hash) { syncHash(state.tab); }
  syncStickyOffset();
  window.requestAnimationFrame(updateTableScroll);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      syncStickyOffset();
      updateTableScroll();
    }).catch(function () {});
  }
})();
