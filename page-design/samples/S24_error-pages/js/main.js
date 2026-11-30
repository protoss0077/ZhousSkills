/* S24 · error-pages —— 变体切换 / 重试模拟 / 伪交互弹层 / 吸顶偏移同步
 * 说明：除主题选择外，本文件承担页面全部"真交互"。
 *   - 变体切换：tabs（aria-selected + 面板 hidden + 地址栏 hash 三者同步，支持方向键）
 *   - 重试：真实模拟"正在重试 → 再次失败"，同步尝试次数与时间，不假装成功
 *   - 弹层：统一样式，Esc / 遮罩 / 「知道了」都能关，焦点困在层内并回到触发元素
 */
(function () {
  'use strict';

  var root = document.documentElement;

  /* ------------------------------------------------------------ 变体切换 */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.vtabs__tab'));
  var HASHES = ['404', '500', 'network'];
  var TITLES = ['404 页面不存在', '500 服务异常', '网络连接失败'];
  var panels = tabs.map(function (tab) {
    return document.getElementById(tab.getAttribute('aria-controls'));
  });

  function hashIndex() {
    var raw = (window.location.hash || '').replace('#', '').toLowerCase();
    return HASHES.indexOf(raw);
  }

  function setHash(value) {
    if (window.location.hash === '#' + value) { return; }
    try {
      window.history.replaceState(null, '', '#' + value);
    } catch (err) {
      /* file:// 下个别环境禁止 replaceState：退化为 hash 赋值（不刷新页面） */
      window.location.hash = value;
    }
  }

  function select(index, opts) {
    opts = opts || {};
    if (index < 0 || index >= tabs.length) { return; }
    tabs.forEach(function (tab, i) {
      var on = i === index;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (panels[i]) { panels[i].hidden = !on; }
    });
    document.title = TITLES[index] + ' · Zhous 客户中心';
    if (!opts.silentHash) { setHash(HASHES[index]); }
    if (opts.focus) { tabs[index].focus(); }
  }

  var tablist = document.querySelector('.vtabs');
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () {
      select(i);
    });
  });

  if (tablist) {
    tablist.addEventListener('keydown', function (e) {
      var key = e.key;
      if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'ArrowUp' &&
          key !== 'ArrowDown' && key !== 'Home' && key !== 'End') {
        return;
      }
      var active = document.activeElement;
      var index = tabs.indexOf(active);
      if (index === -1) {
        index = tabs.map(function (tab) {
          return tab.getAttribute('aria-selected') === 'true';
        }).indexOf(true);
      }
      if (index === -1) { index = 0; }
      var next = index;
      if (key === 'ArrowRight' || key === 'ArrowDown') { next = (index + 1) % tabs.length; }
      if (key === 'ArrowLeft' || key === 'ArrowUp') { next = (index - 1 + tabs.length) % tabs.length; }
      if (key === 'Home') { next = 0; }
      if (key === 'End') { next = tabs.length - 1; }
      e.preventDefault();
      select(next, { focus: true });
    });
  }

  /* 地址栏 hash 变化（手改 URL / 前进后退）也要同步回界面 */
  window.addEventListener('hashchange', function () {
    var index = hashIndex();
    if (index >= 0) { select(index, { silentHash: true }); }
  });

  var initial = hashIndex();
  /* 首屏按 hash 还原变体；没有 hash 时落到 404，并把当前变体写回地址栏（replaceState，不新增历史记录） */
  select(initial >= 0 ? initial : 0);

  /* ------------------------------------------------------------ 重试模拟 */
  Array.prototype.forEach.call(document.querySelectorAll('[data-retry-panel]'), function (form) {
    var panel = document.getElementById(form.getAttribute('data-retry-panel'));
    if (!panel) { return; }
    var button = form.querySelector('button[type="submit"]');
    var label = button ? button.querySelector('.btn__label') : null;
    var status = panel.querySelector('[role="status"]');
    var counter = panel.querySelector('[data-attempts]');
    var hint = panel.getAttribute('data-retry-hint') || '';
    var attempts = counter ? (Number(counter.getAttribute('data-attempts-start')) || 1) : 1;
    var busy = false;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy || !button) { return; }
      busy = true;
      button.disabled = true;
      button.classList.add('is-busy');
      button.setAttribute('aria-busy', 'true');
      panel.setAttribute('aria-busy', 'true');
      if (label) { label.textContent = '正在重试…'; }
      if (status) { status.textContent = '正在重新发起请求，通常需要 1 秒左右。'; }

      window.setTimeout(function () {
        attempts += 1;
        if (counter) { counter.textContent = String(attempts); }
        var now = new Date();
        var stamp = [now.getHours(), now.getMinutes(), now.getSeconds()].map(function (n) {
          return (n < 10 ? '0' : '') + n;
        }).join(':');
        if (status) {
          /* 如实报失败：不出现"恢复成功"一类假结果 */
          status.textContent = '第 ' + attempts + ' 次尝试仍失败（' + stamp + '）。' + hint;
        }
        busy = false;
        button.disabled = false;
        button.classList.remove('is-busy');
        button.removeAttribute('aria-busy');
        panel.removeAttribute('aria-busy');
        if (label) { label.textContent = '重试'; }
        if (document.activeElement === document.body) { button.focus(); }
      }, 1400);
    });
  });

  /* ------------------------------------------------------------ 伪交互弹层 */
  var modal = document.getElementById('modal');
  var modalDesc = document.getElementById('modal-desc');
  var modalOk = document.getElementById('modal-ok');
  var lastTrigger = null;

  function openModal(name) {
    if (!modal) { return; }
    lastTrigger = document.activeElement;
    if (modalDesc) {
      modalDesc.textContent = '「' + name + '」需要路由或后端支持，本样板只做界面演示。';
    }
    modal.hidden = false;
    document.body.classList.add('is-modal-open');
    if (modalOk) { modalOk.focus(); }
  }

  function closeModal() {
    if (!modal || modal.hidden) { return; }
    modal.hidden = true;
    document.body.classList.remove('is-modal-open');
    if (lastTrigger && typeof lastTrigger.focus === 'function' && lastTrigger.isConnected) {
      lastTrigger.focus();
    }
  }

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest ? e.target.closest('[data-pseudo]') : null;
    if (trigger) {
      openModal(trigger.getAttribute('data-pseudo'));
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
    if (e.key === 'Tab') {
      /* 弹层只有「知道了」一个可聚焦元素：Tab / Shift+Tab 都停在它身上 */
      e.preventDefault();
      if (modalOk) { modalOk.focus(); }
    }
  });

  /* ------------------------------------------------------------ 吸顶偏移 */
  function syncStickyOffset() {
    var top = document.querySelector('.topbar');
    if (!top) { return; }
    root.style.setProperty('--sticky-offset', (top.offsetHeight + 8) + 'px');
  }

  window.addEventListener('resize', syncStickyOffset);
  document.addEventListener('themechange', syncStickyOffset);
  syncStickyOffset();
})();
