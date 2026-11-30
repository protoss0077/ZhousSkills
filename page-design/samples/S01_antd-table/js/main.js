/* ==========================================================================
   S01 · antd-table —— 用户管理列表
   真实实现的交互：筛选、排序、勾选、分页、每页条数、刷新（骨架屏）、空状态
   需要后端/跳转的操作：统一走「样板页面，功能未实现」提示层
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------- 演示数据：24 名成员 ---------------- */
  var USERS = [
    { id: 'u01', name: '陈思远', mail: 'chensiyuan@zhous.com',   phone: '13801234567', dept: '产品研发', role: '超级管理员', status: 'enable',  login: '2026-11-24 14:32' },
    { id: 'u02', name: '林雨桐', mail: 'linyutong@zhous.com',    phone: '13902345678', dept: '市场增长', role: '运营管理员', status: 'enable',  login: '2026-11-24 11:08' },
    { id: 'u03', name: '赵怀安', mail: 'zhaohuaian@zhous.com',   phone: '13503456789', dept: '产品研发', role: '运营管理员', status: 'enable',  login: '2026-11-24 09:47' },
    { id: 'u04', name: '周牧之', mail: 'zhoumuzhi@zhous.com',    phone: '13604567890', dept: '数据智能', role: '内容编辑',   status: 'enable',  login: '2026-11-23 18:26' },
    { id: 'u05', name: '沈知微', mail: 'shenzhiwei@zhous.com',   phone: '15005678901', dept: '客户成功', role: '运营管理员', status: 'enable',  login: '2026-11-23 16:05' },
    { id: 'u06', name: '顾明轩', mail: 'gumingxuan@zhous.com',   phone: '15106789012', dept: '财务中心', role: '财务专员',   status: 'enable',  login: '2026-11-23 10:12' },
    { id: 'u07', name: '苏晚晴', mail: 'suwanqing@zhous.com',    phone: '15807890123', dept: '人力资源', role: '运营管理员', status: 'enable',  login: '2026-11-22 17:41' },
    { id: 'u08', name: '郑砚清', mail: 'zhengyanqing@zhous.com', phone: '15908901234', dept: '产品研发', role: '只读成员',   status: 'enable',  login: '2026-11-22 15:20' },
    { id: 'u09', name: '何予安', mail: 'heyuan@zhous.com',       phone: '18609012345', dept: '市场增长', role: '内容编辑',   status: 'enable',  login: '2026-11-22 09:03' },
    { id: 'u10', name: '温以宁', mail: 'wenyining@zhous.com',    phone: '18700123456', dept: '客户成功', role: '运营管理员', status: 'disable', login: '2026-11-24 08:15' },
    { id: 'u11', name: '陆景行', mail: 'lujingxing@zhous.com',   phone: '18801234567', dept: '数据智能', role: '运营管理员', status: 'enable',  login: '2026-11-21 13:56' },
    { id: 'u12', name: '许南乔', mail: 'xunanqiao@zhous.com',    phone: '18902345678', dept: '财务中心', role: '财务专员',   status: 'enable',  login: '2026-11-21 09:31' },
    { id: 'u13', name: '谢云舟', mail: 'xieyunzhou@zhous.com',   phone: '13303456789', dept: '产品研发', role: '运营管理员', status: 'enable',  login: '2026-11-20 16:44' },
    { id: 'u14', name: '江玥然', mail: 'jiangyueran@zhous.com',  phone: '13404567890', dept: '人力资源', role: '只读成员',   status: 'disable', login: '2026-11-20 11:27' },
    { id: 'u15', name: '秦朗',   mail: 'qinlang@zhous.com',      phone: '18005678901', dept: '市场增长', role: '运营管理员', status: 'enable',  login: '2026-11-19 18:02' },
    { id: 'u16', name: '方晓棠', mail: 'fangxiaotang@zhous.com', phone: '18106789012', dept: '客户成功', role: '内容编辑',   status: 'pending', login: '' },
    { id: 'u17', name: '唐砚',   mail: 'tangyan@zhous.com',      phone: '18207890123', dept: '数据智能', role: '只读成员',   status: 'enable',  login: '2026-11-19 09:15' },
    { id: 'u18', name: '白露',   mail: 'bailu@zhous.com',        phone: '18308901234', dept: '财务中心', role: '财务专员',   status: 'enable',  login: '2026-11-18 17:33' },
    { id: 'u19', name: '龚雨森', mail: 'gongyusen@zhous.com',    phone: '18409012345', dept: '产品研发', role: '运营管理员', status: 'enable',  login: '2026-11-18 10:48' },
    { id: 'u20', name: '洪嘉树', mail: 'hongjiashu@zhous.com',   phone: '18500123456', dept: '市场增长', role: '只读成员',   status: 'pending', login: '' },
    { id: 'u21', name: '罗青禾', mail: 'luoqinghe@zhous.com',    phone: '13701234568', dept: '人力资源', role: '运营管理员', status: 'enable',  login: '2026-11-17 15:22' },
    { id: 'u22', name: '傅净',   mail: 'fujing@zhous.com',       phone: '14702345679', dept: '客户成功', role: '访客',       status: 'disable', login: '2026-11-16 09:40' },
    { id: 'u23', name: '曹砚秋', mail: 'caoyanqiu@zhous.com',    phone: '15703456780', dept: '数据智能', role: '运营管理员', status: 'pending', login: '2026-11-23 17:00' },
    { id: 'u24', name: '卫子衿', mail: 'weizijin@zhous.com',     phone: '16704567891', dept: '财务中心', role: '财务专员',   status: 'enable',  login: '2026-11-15 14:07' }
  ];

  var STATUS = {
    enable:  { label: '启用',   cls: 'tag--enable' },
    disable: { label: '停用',   cls: 'tag--disable' },
    pending: { label: '待审核', cls: 'tag--pending' }
  };

  /* ---------------- 状态 ---------------- */
  var state = {
    filters: { q: '', dept: '', role: '', status: '' },
    page: 1,
    pageSize: 10,
    sortDir: 'desc',
    selected: new Set(),
    loading: false
  };

  /* ---------------- DOM ---------------- */
  var $ = function (sel) { return document.querySelector(sel); };

  var el = {
    form:        $('#filters'),
    q:           $('#q'),
    dept:        $('#dept'),
    role:        $('#role'),
    status:      $('#status'),
    tbody:       $('#tbody'),
    table:       $('#user-table'),
    tableScroll: $('#table-scroll'),
    tableHint:   $('#table-hint'),
    tableWrap:   $('#table-wrap'),
    empty:       $('#empty'),
    pager:       $('#pager'),
    resultCount: $('#result-count'),
    selCount:    $('#sel-count'),
    clearSel:    $('#btn-clear-sel'),
    batchEnable: $('#btn-batch-enable'),
    batchDisable:$('#btn-batch-disable'),
    checkAll:    $('#check-all'),
    sortBtn:     $('#btn-sort-login'),
    thLogin:     $('#th-login'),
    refresh:     $('#btn-refresh'),
    clearFilters:$('#btn-clear-filters'),
    modal:       $('#modal'),
    modalDesc:   $('#modal-desc'),
    modalOk:     $('#modal-ok'),
    menu:        $('#btn-menu'),
    sider:       $('#sider'),
    scrim:       $('#sider-scrim'),
    topbar:      $('.topbar'),
    resetBtn:    $('#btn-reset')
  };

  var lastFocus = null;

  /* ---------------- 工具 ---------------- */
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function avatarClass(user) {
    var n = 0;
    for (var i = 0; i < user.id.length; i++) { n += user.id.charCodeAt(i); }
    return 'avatar--' + 'abcde'.charAt(n % 5);
  }

  function matches(user) {
    var f = state.filters;
    if (f.dept && user.dept !== f.dept) { return false; }
    if (f.role && user.role !== f.role) { return false; }
    if (f.status && user.status !== f.status) { return false; }
    if (f.q) {
      var needle = f.q.toLowerCase();
      var hay = (user.name + ' ' + user.mail + ' ' + user.phone).toLowerCase();
      if (hay.indexOf(needle) === -1) { return false; }
    }
    return true;
  }

  function currentRows() {
    var rows = USERS.filter(matches);
    rows.sort(function (a, b) {
      if (!a.login && !b.login) { return 0; }
      if (!a.login) { return 1; }          // 从未登录始终排在最后
      if (!b.login) { return -1; }
      return state.sortDir === 'asc'
        ? a.login.localeCompare(b.login)
        : b.login.localeCompare(a.login);
    });
    return rows;
  }

  function pageCount(total) {
    return Math.max(1, Math.ceil(total / state.pageSize));
  }

  /* ---------------- 渲染 ---------------- */
  function rowHtml(user) {
    var st = STATUS[user.status];
    var checked = state.selected.has(user.id);
    var actions = user.status === 'pending'
      ? '<button type="button" class="row-link" data-pseudo="审核" data-pseudo-target="' + esc(user.name) + '">审核</button>' +
        '<button type="button" class="row-link row-link--danger" data-pseudo="删除" data-pseudo-target="' + esc(user.name) + '">删除</button>'
      : '<button type="button" class="row-link" data-pseudo="编辑" data-pseudo-target="' + esc(user.name) + '">编辑</button>' +
        '<button type="button" class="row-link row-link--danger" data-pseudo="删除" data-pseudo-target="' + esc(user.name) + '">删除</button>';

    return '' +
      '<tr data-id="' + user.id + '"' + (checked ? ' class="is-selected"' : '') + '>' +
        '<td class="col-check">' +
          '<input type="checkbox" class="row-check" data-id="' + user.id + '"' +
            (checked ? ' checked' : '') + ' aria-label="选择 ' + esc(user.name) + '">' +
        '</td>' +
        '<td class="col-user">' +
          '<div class="user-cell">' +
            '<span class="avatar ' + avatarClass(user) + '" aria-hidden="true">' + esc(user.name.charAt(0)) + '</span>' +
            '<span class="user-cell__text">' +
              '<span class="user-cell__name">' + esc(user.name) + '</span>' +
              '<span class="user-cell__mail">' + esc(user.mail) + '</span>' +
            '</span>' +
          '</div>' +
        '</td>' +
        '<td class="col-dept">' + esc(user.dept) + '</td>' +
        '<td class="col-role">' + esc(user.role) + '</td>' +
        '<td class="col-status"><span class="tag ' + st.cls + '">' +
          '<span class="tag__dot" aria-hidden="true"></span>' + st.label + '</span></td>' +
        '<td class="col-login">' +
          (user.login ? '<span class="mono">' + user.login + '</span>'
                      : '<span class="muted">从未登录</span>') +
        '</td>' +
        '<td class="col-actions"><span class="row-actions">' + actions + '</span></td>' +
      '</tr>';
  }

  function skeletonHtml() {
    var rows = '';
    for (var i = 0; i < state.pageSize; i++) {
      rows += '' +
        '<tr aria-hidden="true">' +
          '<td class="col-check"><span class="sk sk--check"></span></td>' +
          '<td class="col-user"><div class="user-cell">' +
            '<span class="sk sk--circle"></span>' +
            '<span class="user-cell__text">' +
              '<span class="sk sk--line sk--w60"></span>' +
              '<span class="sk sk--line-sm sk--w40"></span>' +
            '</span>' +
          '</div></td>' +
          '<td class="col-dept"><span class="sk sk--line sk--w60"></span></td>' +
          '<td class="col-role"><span class="sk sk--line sk--w60"></span></td>' +
          '<td class="col-status"><span class="sk sk--tag"></span></td>' +
          '<td class="col-login"><span class="sk sk--line"></span></td>' +
          '<td class="col-actions"><span class="sk sk--line sk--w40"></span></td>' +
        '</tr>';
    }
    return rows;
  }

  function pageNumbers(total) {
    var pages = pageCount(total);
    var out = [];
    var i;
    if (pages <= 7) {
      for (i = 1; i <= pages; i++) { out.push(i); }
      return out;
    }
    out.push(1);
    if (state.page > 4) { out.push('…'); }
    for (i = Math.max(2, state.page - 1); i <= Math.min(pages - 1, state.page + 1); i++) { out.push(i); }
    if (state.page < pages - 3) { out.push('…'); }
    out.push(pages);
    return out;
  }

  function pagerHtml(total) {
    var pages = pageCount(total);
    var nums = pageNumbers(total).map(function (p) {
      if (p === '…') { return '<span class="pager__ellipsis" aria-hidden="true">…</span>'; }
      return '<button type="button" class="pager__num" data-page="' + p + '"' +
        (p === state.page ? ' aria-current="page"' : '') + ' aria-label="第 ' + p + ' 页">' + p + '</button>';
    }).join('');

    var sizeOptions = [10, 20, 50].map(function (n) {
      return '<option value="' + n + '"' + (n === state.pageSize ? ' selected' : '') + '>' + n + '</option>';
    }).join('');

    return '' +
      '<nav class="pager" aria-label="分页导航">' +
        '<span class="pager__total">共 ' + total + ' 条</span>' +
        '<label class="pager__size">每页' +
          '<select class="select" id="page-size" aria-label="每页显示条数">' + sizeOptions + '</select>条' +
        '</label>' +
        '<div class="pager__pages">' +
          '<button type="button" class="pager__btn" data-prev aria-label="上一页"' +
            (state.page <= 1 ? ' disabled' : '') + '>' +
            '<svg class="icon icon--sm" aria-hidden="true" focusable="false"><use href="#i-left"></use></svg>' +
          '</button>' +
          nums +
          '<button type="button" class="pager__btn" data-next aria-label="下一页"' +
            (state.page >= pages ? ' disabled' : '') + '>' +
            '<svg class="icon icon--sm" aria-hidden="true" focusable="false"><use href="#i-right"></use></svg>' +
          '</button>' +
        '</div>' +
      '</nav>';
  }

  function syncSelection() {
    var count = state.selected.size;
    el.selCount.textContent = String(count);
    el.clearSel.hidden = count === 0;
    el.batchEnable.disabled = count === 0;
    el.batchDisable.disabled = count === 0;

    var pageIds = currentPageIds();
    var onPage = pageIds.filter(function (id) { return state.selected.has(id); }).length;
    if (el.checkAll) {
      el.checkAll.checked = pageIds.length > 0 && onPage === pageIds.length;
      el.checkAll.indeterminate = onPage > 0 && onPage < pageIds.length;
      el.checkAll.disabled = pageIds.length === 0;
    }
  }

  function currentPageIds() {
    var rows = currentRows();
    var total = rows.length;
    var pages = pageCount(total);
    if (state.page > pages) { state.page = pages; }
    var start = (state.page - 1) * state.pageSize;
    return rows.slice(start, start + state.pageSize).map(function (u) { return u.id; });
  }

  function render() {
    var rows = currentRows();
    var total = rows.length;
    var pages = pageCount(total);
    if (state.page > pages) { state.page = pages; }

    el.table.setAttribute('aria-busy', state.loading ? 'true' : 'false');

    if (state.loading) {
      el.tbody.innerHTML = skeletonHtml();
      el.empty.hidden = true;
      el.table.hidden = false;
    } else {
      var start = (state.page - 1) * state.pageSize;
      var pageRows = rows.slice(start, start + state.pageSize);
      el.tbody.innerHTML = pageRows.map(rowHtml).join('');
      el.empty.hidden = total !== 0;
      el.table.hidden = total === 0;
    }

    el.resultCount.textContent = '共 ' + total + ' 条';
    el.pager.innerHTML = pagerHtml(total);
    el.pager.hidden = total === 0;
    el.thLogin.setAttribute('aria-sort', state.sortDir === 'asc' ? 'ascending' : 'descending');
    el.thLogin.classList.toggle('is-asc', state.sortDir === 'asc');
    syncSelection();
    updateTableScroll();
  }

  function focusCurrentPage() {
    var current = el.pager.querySelector('.pager__num[aria-current="page"]');
    if (current) { current.focus(); }
  }

  /* 窄屏可横滑暗示：只有真的能横滑时才亮渐变 + 出文字提示；滚到末尾收起渐变 */
  function updateTableScroll() {
    var wrap = el.tableWrap;
    if (!wrap) { return; }
    var scrollable = wrap.scrollWidth > wrap.clientWidth + 1;
    el.tableScroll.classList.toggle('is-scrollable', scrollable);
    el.tableHint.hidden = !scrollable;
    var atEnd = wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 2;
    el.tableScroll.classList.toggle('is-end', atEnd);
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

  /* ---------------- 吸顶栈偏移（跳转目标净空，通-1） ---------------- */
  function syncStickyOffset() {
    if (!el.topbar) { return; }
    document.documentElement.style.setProperty('--sticky-offset', (el.topbar.offsetHeight + 8) + 'px');
  }
  window.addEventListener('resize', syncStickyOffset);
  syncStickyOffset();

  /* ---------------- 抽屉导航（≤1024） ---------------- */
  function isDrawerMode() {
    return window.matchMedia('(max-width: 1024px)').matches;
  }

  function syncDrawerA11y() {
    var hidden = isDrawerMode() && !el.sider.classList.contains('is-open');
    if (hidden) {
      el.sider.setAttribute('inert', '');
      el.sider.setAttribute('aria-hidden', 'true');
    } else {
      el.sider.removeAttribute('inert');
      el.sider.removeAttribute('aria-hidden');
    }
  }

  function openDrawer() {
    el.sider.classList.add('is-open');
    syncDrawerA11y();
    el.scrim.hidden = false;
    el.menu.setAttribute('aria-expanded', 'true');
    el.menu.setAttribute('aria-label', '关闭导航菜单');
    var first = el.sider.querySelector('.nav__link');
    if (first) { first.focus(); }
  }

  function closeDrawer(restoreFocus) {
    if (!el.sider.classList.contains('is-open')) { return; }
    el.sider.classList.remove('is-open');
    syncDrawerA11y();
    el.scrim.hidden = true;
    el.menu.setAttribute('aria-expanded', 'false');
    el.menu.setAttribute('aria-label', '打开导航菜单');
    if (restoreFocus !== false) { el.menu.focus(); }
  }

  /* ---------------- 事件 ---------------- */
  function applyFiltersFromInputs() {
    state.filters.q = el.q.value.trim();
    state.filters.dept = el.dept.value;
    state.filters.role = el.role.value;
    state.filters.status = el.status.value;
    state.page = 1;
    render();
  }

  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    applyFiltersFromInputs();
  });

  [el.dept, el.role, el.status].forEach(function (select) {
    select.addEventListener('change', applyFiltersFromInputs);
  });

  el.form.addEventListener('reset', function () {
    window.setTimeout(function () {
      state.filters = { q: '', dept: '', role: '', status: '' };
      state.page = 1;
      render();
    }, 0);
  });

  el.sortBtn.addEventListener('click', function () {
    state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
    render();
  });

  el.refresh.addEventListener('click', function () {
    if (state.loading) { return; }
    state.loading = true;
    el.refresh.classList.add('is-spinning');
    render();
    window.setTimeout(function () {
      state.loading = false;
      el.refresh.classList.remove('is-spinning');
      render();
    }, 750);
  });

  el.checkAll.addEventListener('change', function () {
    var ids = currentPageIds();
    ids.forEach(function (id) {
      if (el.checkAll.checked) { state.selected.add(id); }
      else { state.selected.delete(id); }
    });
    render();
  });

  el.tbody.addEventListener('change', function (e) {
    var box = e.target.closest('.row-check');
    if (!box) { return; }
    var id = box.dataset.id;
    if (box.checked) { state.selected.add(id); }
    else { state.selected.delete(id); }
    var row = box.closest('tr');
    if (row) { row.classList.toggle('is-selected', box.checked); }
    syncSelection();
  });

  el.clearSel.addEventListener('click', function () {
    state.selected.clear();
    render();
  });

  el.pager.addEventListener('click', function (e) {
    var prev = e.target.closest('[data-prev]');
    var next = e.target.closest('[data-next]');
    var num = e.target.closest('[data-page]');
    if (prev && !prev.disabled) { state.page -= 1; render(); focusCurrentPage(); return; }
    if (next && !next.disabled) { state.page += 1; render(); focusCurrentPage(); return; }
    if (num) { state.page = Number(num.dataset.page); render(); focusCurrentPage(); }
  });

  el.pager.addEventListener('change', function (e) {
    if (e.target.id !== 'page-size') { return; }
    state.pageSize = Number(e.target.value);
    state.page = 1;
    render();
    var size = el.pager.querySelector('#page-size');
    if (size) { size.focus(); }
  });

  el.clearFilters.addEventListener('click', function () {
    state.filters = { q: '', dept: '', role: '', status: '' };
    el.form.reset();
    state.page = 1;
    render();
    el.q.focus();
  });

  /* 所有伪交互统一入口 */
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

  /* 弹层焦点兜底：Tab 不跑到背景页面 */
  document.addEventListener('keydown', function (e) {
    if (!el.modal.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') {
        e.preventDefault();
        var focusables = el.modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        var list = Array.prototype.filter.call(focusables, function (node) {
          return !node.disabled && node.getClientRects().length > 0;
        });
        if (list.length === 0) { return; }
        var idx = list.indexOf(document.activeElement);
        var next;
        if (e.shiftKey) {
          next = idx <= 0 ? list[list.length - 1] : list[idx - 1];
        } else {
          next = (idx === -1 || idx === list.length - 1) ? list[0] : list[idx + 1];
        }
        next.focus();
      }
      return;
    }
    if (e.key === 'Escape' && el.sider.classList.contains('is-open')) {
      // 主题菜单打开时，Esc 先交给 theme.js 关菜单，不连带关闭抽屉
      var themeMenu = document.getElementById('theme-menu');
      if (themeMenu && !themeMenu.hidden) { return; }
      closeDrawer();
    }
  });

  el.menu.addEventListener('click', function () {
    if (el.sider.classList.contains('is-open')) { closeDrawer(); }
    else { openDrawer(); }
  });

  el.scrim.addEventListener('click', function () { closeDrawer(); });

  window.addEventListener('resize', function () {
    if (!isDrawerMode()) { closeDrawer(false); }
    syncDrawerA11y();
    syncStickyOffset();
    updateTableScroll();
  });

  el.tableWrap.addEventListener('scroll', updateTableScroll, { passive: true });

  /* 键盘用户：导航链接被点击后不需要焦点跳跃 */
  el.sider.addEventListener('click', function (e) {
    if (e.target.closest('.nav__link') && e.target.closest('.nav__link').getAttribute('aria-current') === 'page') {
      e.preventDefault();
    }
  });

  /* ---------------- 启动 ---------------- */
  syncDrawerA11y();
  render();
})();
