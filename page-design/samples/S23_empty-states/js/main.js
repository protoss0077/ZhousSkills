/* ==========================================================================
   S23 · m3-empty-states —— 空状态（首次使用 / 无数据 / 无权限）
   真实交互：空态变体切换、载入示例项目、清除筛选、返回空状态、返回项目空间、
             关闭弹层、主题选择（由 js/theme.js 提供）
   需要后端 / 路由的动作：统一走「样板页面，功能未实现」提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ---------------- 演示数据：6 个项目 ----------------
     筛选「状态：进行中 + 负责人：林雨桐（我）」命中 0 个，用于无数据空态。 */
  var DATA = [
    { name: '零售门店客流看板', owner: '陈思远', updated: '2026-11-30', status: '进行中', tone: 'info' },
    { name: '供应链履约日报', owner: '周牧之', updated: '2026-11-28', status: '已完成', tone: 'success' },
    { name: '会员复购率分析', owner: '沈亦然', updated: '2026-11-26', status: '待审核', tone: 'warn' },
    { name: '渠道投放归因', owner: '郑砚舟', updated: '2026-11-24', status: '进行中', tone: 'info' },
    { name: '售后工单质检', owner: '许清和', updated: '2026-11-21', status: '已完成', tone: 'success' },
    { name: '门店补货预测', owner: '林雨桐', updated: '2026-11-18', status: '已完成', tone: 'success' }
  ];

  var TABS = [
    {
      id: 'first-use',
      tab: $('#tab-first-use'),
      panel: $('#panel-first-use'),
      status: '当前：首次使用 · 工作区还没有项目'
    },
    {
      id: 'no-data',
      tab: $('#tab-no-data'),
      panel: $('#panel-no-data'),
      status: '当前：无数据 · 筛选命中 0 / 6 个项目'
    },
    {
      id: 'no-permission',
      tab: $('#tab-no-permission'),
      panel: $('#panel-no-permission'),
      status: '当前：无权限 · 需要项目管理员授予查看者权限'
    }
  ];

  var state = {
    index: 0,
    filled: false,
    source: 'first-use',
    modalFocus: null
  };

  var el = {
    topbar: $('.topbar'),
    tablist: $('.seg'),
    filled: $('#filled-view'),
    filledTitle: $('#filled-title'),
    filledDesc: $('#filled-desc'),
    filledCount: $('#filled-count'),
    list: $('#project-list'),
    status: $('#stage-status'),
    reset: $('#btn-reset'),
    modal: $('#modal'),
    modalDesc: $('#modal-desc'),
    modalOk: $('#modal-ok')
  };

  TABS.forEach(function (item) {
    item.empty = item.panel.querySelector('.empty-card');
  });

  /* ---------------- 工具 ---------------- */
  function setStatus(text) {
    el.status.textContent = text;
  }

  function renderList() {
    el.list.textContent = '';
    DATA.forEach(function (project) {
      var li = document.createElement('li');
      li.className = 'project';

      var main = document.createElement('div');
      main.className = 'project__main';

      var name = document.createElement('p');
      name.className = 'project__name';
      name.textContent = project.name;

      var meta = document.createElement('p');
      meta.className = 'project__meta';
      meta.textContent = project.owner + ' · 更新于 ' + project.updated;

      main.appendChild(name);
      main.appendChild(meta);

      var aside = document.createElement('div');
      aside.className = 'project__aside';

      var tag = document.createElement('span');
      tag.className = 'tag tag--' + project.tone;
      tag.textContent = project.status;

      aside.appendChild(tag);

      li.appendChild(main);
      li.appendChild(aside);
      el.list.appendChild(li);
    });
  }

  /* ---------------- 空态变体切换 ---------------- */
  function setTab(index, options) {
    if (index < 0 || index >= TABS.length) { return; }
    state.index = index;

    if (state.filled) {
      state.filled = false;
      el.filled.hidden = true;
    }

    TABS.forEach(function (item, i) {
      var on = i === index;
      item.tab.setAttribute('aria-selected', on ? 'true' : 'false');
      item.tab.tabIndex = on ? 0 : -1;
      item.panel.hidden = !on;
      if (item.empty) { item.empty.hidden = !on; }
    });

    setStatus(TABS[index].status);

    if (options && options.focus) {
      TABS[index].tab.focus();
    }
  }

  /* ---------------- 真实可达：演示项目列表 ---------------- */
  function showFilled(source) {
    state.filled = true;
    state.source = source;

    TABS[state.index].panel.appendChild(el.filled);
    if (TABS[state.index].empty) { TABS[state.index].empty.hidden = true; }
    el.filled.hidden = false;
    el.filledCount.textContent = DATA.length + ' / ' + DATA.length;
    renderList();

    if (source === 'no-data') {
      el.filledTitle.textContent = '筛选已清除';
      el.filledDesc.textContent =
        '显示全部 ' + DATA.length + ' 个项目；「状态：进行中 · 负责人：林雨桐（我）」条件下为 0 个。';
      setStatus('筛选已清除，显示全部 ' + DATA.length + ' 个项目（演示数据）');
    } else {
      el.filledTitle.textContent = '示例项目';
      el.filledDesc.textContent =
        '以下 ' + DATA.length + ' 个项目为演示数据，刷新后恢复空态。';
      setStatus('已显示 ' + DATA.length + ' 个示例项目（演示数据）');
    }

    el.reset.focus();
  }

  function resetEmpty() {
    state.filled = false;
    el.filled.hidden = true;
    setTab(state.index, { focus: true });
    setStatus(TABS[state.index].status + ' · 已返回空态');
  }

  /* ---------------- 伪交互提示层 ---------------- */
  function openModal(label) {
    state.modalFocus = document.activeElement;
    el.modalDesc.textContent =
      '「' + label + '」需要接入真实业务逻辑，本样板仅演示界面与交互。';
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

  /* ---------------- 事件：分段控件 ---------------- */
  TABS.forEach(function (item, index) {
    item.tab.addEventListener('click', function () {
      setTab(index, { focus: true });
    });
  });

  el.tablist.addEventListener('keydown', function (e) {
    var keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
    if (keys.indexOf(e.key) === -1) { return; }

    var index = state.index;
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
    setTab(next, { focus: true });
  });

  /* ---------------- 事件：点击委托 ---------------- */
  document.addEventListener('click', function (e) {
    var pseudo = e.target.closest('[data-pseudo]');
    if (pseudo) {
      e.preventDefault();
      openModal(pseudo.getAttribute('data-pseudo'));
      return;
    }

    if (e.target.closest('#btn-clear-empty')) {
      showFilled('first-use');
      return;
    }

    if (e.target.closest('#btn-clear-filters')) {
      showFilled('no-data');
      return;
    }

    if (e.target.closest('#btn-reset')) {
      resetEmpty();
      return;
    }

    var back = e.target.closest('#btn-back-space');
    if (back) {
      e.preventDefault();
      setTab(0, { focus: true });
      setStatus('当前：首次使用 · 已返回项目空间');
      return;
    }

    if (e.target.closest('[data-modal-close]')) {
      closeModal();
    }
  });

  /* ---------------- 事件：键盘 ---------------- */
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

  /* ---------------- 吸顶高度动态同步 ---------------- */
  function syncStickyOffset() {
    var h = el.topbar ? el.topbar.offsetHeight : 0;
    document.documentElement.style.setProperty('--sticky-offset', (h + 8) + 'px');
  }

  window.addEventListener('resize', syncStickyOffset);
  if (window.ResizeObserver && el.topbar) {
    new ResizeObserver(syncStickyOffset).observe(el.topbar);
  }

  /* ---------------- 启动 ---------------- */
  el.filled.hidden = true;
  renderList();
  setTab(0, null);
  syncStickyOffset();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncStickyOffset).catch(function () {});
  }
})();
