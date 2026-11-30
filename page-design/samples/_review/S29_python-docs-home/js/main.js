/* ==========================================================================
   S29 · python-docs-home —— 交互脚本
   真实实现：≤960 折叠/展开侧栏目录、关闭提示条
   需要页面跳转或后端的功能：统一走底部提示条「样板页面，功能未实现」
   本页是单浅色复刻，主题「自动 / 明亮 / 黑暗」只做展示，点击给示意提示。
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };

  var sidebar = $('.sidebar');
  var toggle = $('#toc-toggle');

  /* ==================== 一、统一提示条 ==================== */
  var toast = $('#toast');
  var toastDesc = $('#toast-desc');
  var toastClose = $('#toast-close');
  var toastTimer = null;

  function hideToast() {
    window.clearTimeout(toastTimer);
    toastTimer = null;
    if (toast) { toast.hidden = true; }
  }

  function showToast(text) {
    if (!toast || !toastDesc) { return; }
    toastDesc.textContent = text;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, 6000);
  }

  if (toastClose) {
    toastClose.addEventListener('click', hideToast);
  }

  /* ==================== 二、侧栏目录折叠（≤960） ==================== */
  function sidebarIsOpen() {
    return !!sidebar && sidebar.classList.contains('is-open');
  }

  function setSidebar(open) {
    if (!sidebar || !toggle) { return; }
    sidebar.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      setSidebar(!sidebarIsOpen());
    });
  }

  window.addEventListener('resize', function () {
    if (window.innerWidth > 960 && sidebarIsOpen()) { setSidebar(false); }
  });

  /* ==================== 三、伪交互统一处理 ==================== */
  function messageFor(el) {
    var kind = el.getAttribute('data-pseudo') || '';
    var label = el.getAttribute('data-label') || '该链接';
    if (kind === '主题切换') {
      return '示意交互：切换到「' + label + '」主题（本样板为单浅色复刻，不实际切换主题）。';
    }
    if (kind === '下载') {
      return '示意交互：' + label + '（样板页不下载文件）。';
    }
    if (kind === '各版本文档') {
      return '示意交互：打开各版本文档列表（样板页不跳转）。';
    }
    return '示意交互：打开《' + label + '》（样板页不跳转）。';
  }

  document.addEventListener('click', function (e) {
    var target = e.target && e.target.closest ? e.target.closest('[data-pseudo]') : null;
    if (!target) { return; }
    e.preventDefault();
    showToast(messageFor(target));
    if (sidebarIsOpen() && window.innerWidth <= 960) {
      setSidebar(false);
      if (toggle) { toggle.focus(); }
    }
  });

  /* ==================== 四、Esc 关闭 ==================== */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') { return; }
    if (toast && !toast.hidden) {
      hideToast();
      return;
    }
    if (sidebarIsOpen()) {
      setSidebar(false);
      if (toggle) { toggle.focus(); }
    }
  });
})();
