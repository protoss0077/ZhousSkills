/* ==========================================================================
   S26 · gov-portal —— 公共服务门户（办事入口枢纽）
   真实实现：服务关键词搜索 + 主题分类筛选（计数同步、空状态可恢复）、
             通知公告分类筛选（条数同源）、便民服务展开收起、
             进度查询字段校验、伪交互提示层与焦点陷阱、吸顶偏移同步
   ========================================================================== */
(function () {
  'use strict';

  function $(selector, scope) { return (scope || document).querySelector(selector); }
  function $all(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  /* ---------------- 吸顶偏移（高度变化时同步） ---------------- */
  var topbar = $('.topbar');
  function syncStickyOffset() {
    if (!topbar) { return; }
    var h = topbar.offsetHeight;
    document.documentElement.style.setProperty('--header-h', h + 'px');
    document.documentElement.style.setProperty('--sticky-offset', (h + 8) + 'px');
  }
  window.addEventListener('resize', syncStickyOffset);
  syncStickyOffset();

  /* ---------------- 伪交互提示层 ---------------- */
  var modal = document.getElementById('modal');
  var modalDesc = document.getElementById('modal-desc');
  var modalOk = document.getElementById('modal-ok');
  var lastFocus = null;

  function openModal(action) {
    if (!modal) { return; }
    lastFocus = document.activeElement;
    if (modalDesc) {
      modalDesc.textContent = '「' + action + '」需要接入真实业务逻辑，本样板仅演示界面与交互。';
    }
    modal.hidden = false;
    document.body.classList.add('is-modal-open');
    if (modalOk) { modalOk.focus(); }
  }

  function closeModal() {
    if (!modal || modal.hidden) { return; }
    modal.hidden = true;
    document.body.classList.remove('is-modal-open');
    if (lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === 'function') {
      lastFocus.focus();
    }
    lastFocus = null;
  }

  document.addEventListener('click', function (e) {
    var pseudo = e.target.closest ? e.target.closest('[data-pseudo]') : null;
    if (pseudo) {
      e.preventDefault();
      openModal(pseudo.getAttribute('data-pseudo'));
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
    if (e.key !== 'Tab') { return; }
    var focusables = $all('button, [href], input, select, textarea', modal).filter(function (node) {
      return !node.disabled && node.getClientRects().length > 0;
    });
    if (!focusables.length) { return; }
    e.preventDefault();
    var index = focusables.indexOf(document.activeElement);
    var next;
    if (e.shiftKey) {
      next = index <= 0 ? focusables[focusables.length - 1] : focusables[index - 1];
    } else {
      next = (index === -1 || index === focusables.length - 1) ? focusables[0] : focusables[index + 1];
    }
    next.focus();
  });

  document.addEventListener('focusin', function (e) {
    if (!modal || modal.hidden) { return; }
    if (!modal.contains(e.target) && modalOk) { modalOk.focus(); }
  });

  /* ---------------- 高频服务：搜索 + 分类 ---------------- */
  var tiles = $all('.tile');
  var chips = $all('[data-filter-chip]');
  var resultNum = document.getElementById('result-num');
  var servicesEmpty = document.getElementById('services-empty');
  var searchState = { query: '', cat: 'all' };
  var searchForms = [$('#top-search'), $('#hero-search')].filter(Boolean);

  function tileMatchesQuery(tile) {
    if (!searchState.query) { return true; }
    var haystack = [
      tile.getAttribute('data-keywords') || '',
      (tile.querySelector('.tile__name') || {}).textContent || '',
      (tile.querySelector('.tile__meta') || {}).textContent || ''
    ].join(' ').toLowerCase();
    return haystack.indexOf(searchState.query.toLowerCase()) !== -1;
  }

  function tileMatches(tile) {
    if (searchState.cat !== 'all' && tile.getAttribute('data-cat') !== searchState.cat) {
      return false;
    }
    return tileMatchesQuery(tile);
  }

  function updateChipCounts() {
    var queryMatches = tiles.filter(tileMatchesQuery);
    chips.forEach(function (chip) {
      var category = chip.getAttribute('data-filter-chip');
      var count = category === 'all'
        ? queryMatches.length
        : queryMatches.filter(function (tile) {
            return tile.getAttribute('data-cat') === category;
          }).length;
      var num = chip.querySelector('.chip__num');
      if (num) { num.textContent = String(count); }
    });
  }

  function applyServiceFilter() {
    var count = 0;
    tiles.forEach(function (tile) {
      var match = tileMatches(tile);
      tile.hidden = !match;
      if (match) { count += 1; }
    });
    updateChipCounts();
    if (resultNum) { resultNum.textContent = String(count); }
    if (servicesEmpty) { servicesEmpty.hidden = count !== 0; }
  }

  function setSearchError(form, message) {
    var input = form.querySelector('.search__input');
    var error = form.querySelector('.search__error');
    if (input) { input.setAttribute('aria-invalid', 'true'); }
    if (error) {
      error.textContent = message;
      error.hidden = false;
    }
  }

  function clearSearchError(form) {
    var input = form.querySelector('.search__input');
    var error = form.querySelector('.search__error');
    if (input) { input.removeAttribute('aria-invalid'); }
    if (error) {
      error.textContent = '';
      error.hidden = true;
    }
  }

  function clearAllSearchErrors() {
    searchForms.forEach(clearSearchError);
  }

  function syncSearchInputs(value, except) {
    $all('.search__input').forEach(function (input) {
      if (input !== except) { input.value = value; }
    });
  }

  function searchMessage(input) {
    if (!input.value.trim()) { return '请输入服务名称、职能或关键词后再搜索'; }
    return '';
  }

  searchForms.forEach(function (form) {
    var input = form.querySelector('.search__input');
    if (!input) { return; }

    input.addEventListener('input', function () {
      input.setAttribute('data-dirty', 'true');
      searchState.query = input.value.trim();
      syncSearchInputs(input.value, input);
      clearAllSearchErrors();
      applyServiceFilter();
    });

    input.addEventListener('blur', function () {
      if (input.getAttribute('data-dirty') === 'true') {
        var message = searchMessage(input);
        if (message) { setSearchError(form, message); }
      }
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var message = searchMessage(input);
      if (message) {
        setSearchError(form, message);
        input.focus();
        return;
      }
      searchState.query = input.value.trim();
      syncSearchInputs(input.value, input);
      clearAllSearchErrors();
      applyServiceFilter();
      var services = document.getElementById('services');
      if (services) { services.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    });
  });

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      searchState.cat = chip.getAttribute('data-filter-chip');
      chips.forEach(function (item) {
        item.setAttribute('aria-pressed', item === chip ? 'true' : 'false');
      });
      applyServiceFilter();
    });
  });

  var clearSearchBtn = document.getElementById('btn-clear-search');
  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', function () {
      searchState.query = '';
      searchState.cat = 'all';
      $all('.search__input').forEach(function (input) {
        input.value = '';
        input.removeAttribute('data-dirty');
      });
      chips.forEach(function (chip) {
        chip.setAttribute('aria-pressed', chip.getAttribute('data-filter-chip') === 'all' ? 'true' : 'false');
      });
      clearAllSearchErrors();
      applyServiceFilter();
      var heroInput = $('#hero-search .search__input');
      if (heroInput) { heroInput.focus(); }
    });
  }

  applyServiceFilter();

  /* ---------------- 办事进度查询 ---------------- */
  var progressForm = document.getElementById('progress-form');
  if (progressForm) {
    var progressInput = document.getElementById('progress-no');
    var progressField = document.getElementById('progress-field');
    var progressError = document.getElementById('progress-error');

    function progressMessage() {
      var value = progressInput.value.trim();
      if (!value) { return '请输入受理编号或身份证号'; }
      if (value.length < 6) { return '受理编号或身份证号至少 6 位'; }
      return '';
    }

    function setProgressError(message) {
      if (progressField) { progressField.classList.add('is-error'); }
      if (progressError) {
        progressError.textContent = message;
        progressError.hidden = false;
      }
      progressInput.setAttribute('aria-invalid', 'true');
    }

    function clearProgressError() {
      if (progressField) { progressField.classList.remove('is-error'); }
      if (progressError) {
        progressError.textContent = '';
        progressError.hidden = true;
      }
      progressInput.removeAttribute('aria-invalid');
    }

    progressInput.addEventListener('blur', function () {
      var message = progressMessage();
      if (message) { setProgressError(message); }
    });

    progressInput.addEventListener('input', function () {
      if (progressField && progressField.classList.contains('is-error')) {
        var message = progressMessage();
        if (message) { setProgressError(message); } else { clearProgressError(); }
      }
    });

    progressForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var message = progressMessage();
      if (message) {
        setProgressError(message);
        progressInput.focus();
        return;
      }
      clearProgressError();
      openModal('查询进度');
    });
  }

  /* ---------------- 通知公告分类筛选 ---------------- */
  var notices = $all('.notice');
  var noticeCount = document.getElementById('notice-count');

  function updateNoticeCount() {
    if (!noticeCount) { return; }
    var visible = notices.filter(function (item) { return !item.hidden; }).length;
    noticeCount.textContent = '共 ' + visible + ' 条';
  }

  function filterNotices(category) {
    notices.forEach(function (item) {
      item.hidden = category !== 'all' && item.getAttribute('data-cat') !== category;
    });
    updateNoticeCount();
  }

  if (notices.length) {
    var noticeCounts = { all: notices.length };
    notices.forEach(function (item) {
      var category = item.getAttribute('data-cat');
      noticeCounts[category] = (noticeCounts[category] || 0) + 1;
    });
    $all('[data-count-for]').forEach(function (el) {
      var count = noticeCounts[el.getAttribute('data-count-for')] || 0;
      el.textContent = String(count);
    });
    $all('input[name="notice-cat"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        if (radio.checked) { filterNotices(radio.value); }
      });
    });
    updateNoticeCount();
  }

  /* ---------------- 便民服务展开收起 ---------------- */
  var moreBtn = document.getElementById('btn-convenience-more');
  var moreBox = document.getElementById('convenience-more');
  if (moreBtn && moreBox) {
    moreBtn.addEventListener('click', function () {
      var open = moreBtn.getAttribute('aria-expanded') === 'true';
      moreBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
      moreBox.hidden = open;
      var label = moreBtn.querySelector('.more-btn__label');
      if (label) {
        label.textContent = open ? '展开长者与网点服务' : '收起长者与网点服务';
      }
    });
  }
})();
