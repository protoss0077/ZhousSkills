/* ==========================================================================
   S03 · antd-detail —— 订单详情
   真实实现的交互：页内锚点跳转、展开更多字段、展开全部操作记录、
                  窄屏表格横滑提示、抽屉导航、伪交互提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };

  var el = {
    moreFields:  $('#btn-more-fields'),
    moreFieldsBox: $('#more-fields'),
    logMore:     $('#btn-log-more'),
    logMoreBox:  $('#timeline-more'),
    tableScroll: $('#table-scroll'),
    tableWrap:   $('#table-wrap'),
    tableHint:   $('#table-hint'),
    modal:       $('#modal'),
    modalDesc:   $('#modal-desc'),
    modalOk:     $('#modal-ok'),
    menu:        $('#btn-menu'),
    sider:       $('#sider'),
    scrim:       $('#sider-scrim')
  };

  var lastFocus = null;

  /* ---------------- 可展开区块 ---------------- */
  function bindToggle(button, box, collapsedText, expandedText) {
    if (!button || !box) { return; }
    var label = button.querySelector('[data-label]');
    button.addEventListener('click', function () {
      var expanded = button.getAttribute('aria-expanded') === 'true';
      var next = !expanded;
      button.setAttribute('aria-expanded', next ? 'true' : 'false');
      box.hidden = !next;
      if (label) { label.textContent = next ? expandedText : collapsedText; }
      updateTableScroll();
    });
  }

  bindToggle(el.moreFields, el.moreFieldsBox, '展开更多', '收起');
  bindToggle(el.logMore, el.logMoreBox, '查看全部 8 条', '收起');

  /* ---------------- 窄屏表格横滑提示 ---------------- */
  function updateTableScroll() {
    var wrap = el.tableWrap;
    if (!wrap) { return; }
    var scrollable = wrap.scrollWidth > wrap.clientWidth + 1;
    el.tableScroll.classList.toggle('is-scrollable', scrollable);
    el.tableHint.hidden = !scrollable;
    var atEnd = wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 2;
    el.tableScroll.classList.toggle('is-end', atEnd);
  }

  el.tableWrap.addEventListener('scroll', updateTableScroll, { passive: true });
  window.addEventListener('resize', updateTableScroll);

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

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-pseudo]');
    if (trigger) {
      e.preventDefault();
      if (trigger.closest('.sider')) { closeDrawer(); }
      openModal(trigger.getAttribute('data-pseudo'));
      return;
    }
    if (e.target.closest('[data-modal-close]')) {
      closeModal();
    }
  });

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

  el.menu.addEventListener('click', function () {
    if (el.sider.classList.contains('is-open')) { closeDrawer(); }
    else { openDrawer(); }
  });

  el.scrim.addEventListener('click', function () { closeDrawer(); });

  window.addEventListener('resize', function () {
    if (!isDrawerMode()) { closeDrawer(false); }
  });

  /* 页内锚点：scrollspy 高亮当前区块（.is-active + aria-current）。
     不给目标区块加 tabindex/focus，避免鼠标用户点锚点后看到整块蓝框。 */
  (function initScrollSpy() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.anchors__item'));
    var targets = links.map(function (a) { return document.querySelector(a.getAttribute('href')); })
      .filter(Boolean);
    if (links.length === 0 || targets.length === 0) { return; }
    var ticking = false;
    var suppressUntil = 0;

    function setActive(href) {
      links.forEach(function (a) {
        var on = a.getAttribute('href') === href;
        a.classList.toggle('is-active', on);
        if (on) { a.setAttribute('aria-current', 'true'); }
        else { a.removeAttribute('aria-current'); }
      });
    }

    function update() {
      // 用户刚点过锚点：先尊重点击意图，等滚动停下来再交回滚动位置决定
      if (Date.now() < suppressUntil) { return; }
      var sticky = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sticky-offset'), 10);
      var offset = (sticky || 120) + 8;
      var pos = window.scrollY + offset;
      var current = null;
      targets.forEach(function (t) {
        var top = t.getBoundingClientRect().top + window.scrollY;
        if (top <= pos) { current = t; }
      });
      // 滚到底时，靠后的区块无法再顶到阈值线，直接点亮最后一个
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = targets[targets.length - 1];
      }
      if (current) {
        setActive('#' + current.id);
      } else {
        links.forEach(function (a) {
          a.classList.remove('is-active');
          a.removeAttribute('aria-current');
        });
      }
    }

    function onScroll() {
      if (ticking) { return; }
      ticking = true;
      window.requestAnimationFrame(function () { ticking = false; update(); });
    }

    links.forEach(function (a) {
      a.addEventListener('click', function () {
        setActive(a.getAttribute('href'));
        suppressUntil = Date.now() + 900;
      });
    });

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  })();

  /* ---------------- 吸顶栈高度动态同步（通-3） ---------------- */
  (function syncStickyOffset() {
    function sync() {
      var top = document.querySelector('.topbar');
      var anchors = document.querySelector('.anchors');
      if (!top) { return; }
      var h = top.offsetHeight + (anchors ? anchors.offsetHeight : 0) + 8;
      document.documentElement.style.setProperty('--sticky-offset', h + 'px');
    }
    window.addEventListener('resize', sync);
    sync();
  })();

  /* ---------------- 启动 ---------------- */
  updateTableScroll();
})();
