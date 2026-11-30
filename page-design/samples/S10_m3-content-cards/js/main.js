/* ==========================================================================
   S10 · m3-content-cards —— 内容库（卡片流）
   真实实现的交互：内容搜索、分类筛选（Filter Chip）、分页、收藏切换、
                  统一伪交互提示层
   ========================================================================== */
(function () {
  'use strict';

  (function syncStickyOffset() {
    var appbar = document.querySelector('.appbar');
    if (!appbar) { return; }
    var sync = function () { document.documentElement.style.setProperty('--sticky-offset', (appbar.offsetHeight + 8) + 'px'); };
    sync();
    window.addEventListener('resize', sync);
  })();

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var byId = function (id) { return document.getElementById(id); };

  /* ==================== 一、内容数据 ==================== */
  var ARTICLES = [
    { id: 'a01', cat: '报告', title: '数据要素市场化配置改革观察（2026）', excerpt: '从确权登记到场内流通：三年进展、结构变化与下一阶段的治理重点。', author: 'Zhous 研究院', date: '2026-11-20', minutes: 12, tag: '#数据要素' },
    { id: 'a02', cat: '报告', title: '企业数据资产入表实操问答', excerpt: '围绕确认条件、计量方式与披露口径，梳理入表过程中的 18 个高频问题。', author: '财务研究组', date: '2026-11-14', minutes: 9, tag: '#数据资产' },
    { id: 'a03', cat: '案例', title: 'Zhous：指标平台三年演进', excerpt: '从 300 个指标到统一口径的 1,200 个指标，组织与工具如何同步改造。', author: '客户成功团队', date: '2026-11-08', minutes: 14, tag: '#指标体系' },
    { id: 'a04', cat: '方法', title: '指标体系的四层结构', excerpt: '北极星指标、一级指标、过程指标与质量指标的分层方法与常见误区。', author: '数据产品组', date: '2026-11-03', minutes: 8, tag: '#方法论' },
    { id: 'a05', cat: '报告', title: '2026 年中国 SaaS 支出与渗透率', excerpt: '基于 2,300 家企业的调研，拆解行业渗透率与预算结构的变化。', author: '行业研究组', date: '2026-10-28', minutes: 11, tag: '#SaaS' },
    { id: 'a06', cat: '案例', title: 'Zhous：从 0 到 1 搭建会员数据中台', excerpt: '会员标签体系、实时圈选与营销触达的一体化落地过程与踩坑记录。', author: '客户成功团队', date: '2026-10-22', minutes: 16, tag: '#零售' },
    { id: 'a07', cat: '方法', title: '数据治理的 12 个反模式', excerpt: '从"先建平台再定标准"到"指标口径口头约定"，逐条给出替代做法。', author: '数据治理组', date: '2026-10-16', minutes: 10, tag: '#数据治理' },
    { id: 'a08', cat: '公告', title: '内容库 v2 上线：支持收藏与订阅', excerpt: '收藏夹、订阅推送与阅读进度同步已开放，欢迎体验并反馈。', author: '平台运营', date: '2026-10-11', minutes: 3, tag: '#产品公告' },
    { id: 'a09', cat: '报告', title: '制造业数据空间建设进展', excerpt: '行业数据空间的参与主体、技术路线与跨企业协作的实际难点。', author: '行业研究组', date: '2026-10-04', minutes: 13, tag: '#数据空间' },
    { id: 'a10', cat: '案例', title: '物流企业：实时数仓替换批处理', excerpt: '用 12 周完成链路切换，延迟从 4 小时降到 40 秒，成本反而下降。', author: '客户成功团队', date: '2026-09-26', minutes: 15, tag: '#实时数仓' },
    { id: 'a11', cat: '方法', title: '如何设计一份可验证的数据看板', excerpt: '从问题定义、指标选择到验收标准，给出可复用的看板设计清单。', author: '数据产品组', date: '2026-09-18', minutes: 9, tag: '#数据看板' },
    { id: 'a12', cat: '公告', title: '关于报告引用与转载规范的说明', excerpt: '公开报告的引用格式、数据口径说明与转载授权流程。', author: '平台运营', date: '2026-09-10', minutes: 4, tag: '#引用规范' }
  ];

  var CATEGORY_LABEL = { '报告': '研究报告', '案例': '案例分析', '方法': '方法论', '公告': '公告' };
  var CATEGORY_MARK = { '报告': '报', '案例': '案', '方法': '方', '公告': '告' };
  var COVER_CLASS = { '报告': 'report', '案例': 'case', '方法': 'method', '公告': 'notice' };
  var PAGE_SIZE = 6;

  var state = { category: 'all', query: '', page: 1 };
  var bookmarks = {};

  /* ==================== 二、筛选与渲染 ==================== */
  var cardsEl = byId('cards');
  var emptyEl = byId('empty');
  var countEl = byId('result-count');
  var pagerEl = byId('pager');
  var searchInput = byId('q');
  var clearSearchBtn = byId('btn-clear-q');
  var clearFiltersBtn = byId('btn-clear-filters');

  function labelOf(article) { return CATEGORY_LABEL[article.cat] || article.cat; }

  function filteredArticles() {
    var q = state.query.trim().toLowerCase();
    return ARTICLES.filter(function (a) {
      var catOk = state.category === 'all' || a.cat === state.category;
      if (!catOk) { return false; }
      if (!q) { return true; }
      return (a.title + ' ' + a.excerpt + ' ' + a.tag + ' ' + labelOf(a)).toLowerCase().indexOf(q) !== -1;
    });
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function cardHtml(article) {
    var saved = !!bookmarks[article.id];
    return '<article class="card" data-id="' + article.id + '">' +
      '<div class="card__cover card__cover--' + COVER_CLASS[article.cat] + '" aria-hidden="true">' +
        '<span class="card__cover-mark">' + CATEGORY_MARK[article.cat] + '</span>' +
      '</div>' +
      '<div class="card__body">' +
        '<div class="card__meta-top">' +
          '<span class="card__category">' + labelOf(article) + '</span>' +
          '<button type="button" class="bookmark" data-bookmark="' + article.id + '" ' +
            'aria-pressed="' + (saved ? 'true' : 'false') + '" ' +
            'aria-label="' + (saved ? '已收藏：' : '收藏：') + escapeHtml(article.title) + '">' +
            '<svg class="icon icon--outline" aria-hidden="true" focusable="false"><use href="#i-bookmark"></use></svg>' +
            '<svg class="icon icon--filled" aria-hidden="true" focusable="false"><use href="#i-bookmark-filled"></use></svg>' +
          '</button>' +
        '</div>' +
        '<h3 class="card__title">' + escapeHtml(article.title) + '</h3>' +
        '<p class="card__excerpt">' + escapeHtml(article.excerpt) + '</p>' +
        '<p class="card__meta">' + escapeHtml(article.author) + ' · ' + article.date + ' · ' + article.minutes + ' 分钟</p>' +
        '<div class="card__foot">' +
          '<span class="card__tag">' + escapeHtml(article.tag) + '</span>' +
          '<a class="card__link" href="#" data-pseudo="打开文章">阅读全文</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function renderPager(totalPages) {
    if (!pagerEl) { return; }
    var parts = [];
    parts.push('<button type="button" class="pager__btn" data-prev ' +
      (state.page <= 1 ? 'disabled' : '') + ' aria-label="上一页">' +
      '<svg class="icon icon--sm" aria-hidden="true" focusable="false"><use href="#i-chevron-left"></use></svg></button>');
    for (var p = 1; p <= totalPages; p++) {
      parts.push('<button type="button" class="pager__num"' +
        (p === state.page ? ' aria-current="page"' : '') +
        ' data-page="' + p + '" aria-label="第 ' + p + ' 页">' + p + '</button>');
    }
    parts.push('<button type="button" class="pager__btn" data-next ' +
      (state.page >= totalPages ? 'disabled' : '') + ' aria-label="下一页">' +
      '<svg class="icon icon--sm" aria-hidden="true" focusable="false"><use href="#i-chevron-right"></use></svg></button>');
    pagerEl.innerHTML = parts.join('');
  }

  function render() {
    var list = filteredArticles();
    var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (state.page > totalPages) { state.page = totalPages; }
    if (state.page < 1) { state.page = 1; }
    var start = (state.page - 1) * PAGE_SIZE;
    var pageItems = list.slice(start, start + PAGE_SIZE);

    if (cardsEl) { cardsEl.innerHTML = pageItems.map(cardHtml).join(''); }
    if (emptyEl) { emptyEl.hidden = list.length !== 0; }
    if (pagerEl) { pagerEl.hidden = list.length === 0; }
    if (countEl) { countEl.textContent = '共 ' + list.length + ' 篇'; }
    if (clearSearchBtn) { clearSearchBtn.hidden = state.query.trim() === ''; }
    renderPager(totalPages);
  }

  /* ==================== 三、搜索 ==================== */
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      state.query = searchInput.value;
      state.page = 1;
      render();
    });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && searchInput.value !== '') {
        e.preventDefault();
        searchInput.value = '';
        state.query = '';
        state.page = 1;
        render();
      }
    });
  }
  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', function () {
      if (searchInput) { searchInput.value = ''; }
      state.query = '';
      state.page = 1;
      render();
      if (searchInput) { searchInput.focus(); }
    });
  }
  var searchForm = searchInput ? searchInput.closest('form') : null;
  if (searchForm) {
    searchForm.addEventListener('submit', function (e) { e.preventDefault(); });
  }

  /* ==================== 四、分类筛选 ==================== */
  var chips = $$('[data-filter-chip]');
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      state.category = chip.getAttribute('data-filter-chip');
      state.page = 1;
      chips.forEach(function (other) {
        other.setAttribute('aria-pressed', other === chip ? 'true' : 'false');
      });
      render();
    });
  });

  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener('click', function () {
      state.category = 'all';
      state.query = '';
      state.page = 1;
      if (searchInput) { searchInput.value = ''; }
      chips.forEach(function (chip) {
        chip.setAttribute('aria-pressed', chip.getAttribute('data-filter-chip') === 'all' ? 'true' : 'false');
      });
      render();
    });
  }

  /* ==================== 五、分页 ==================== */
  if (pagerEl) {
    pagerEl.addEventListener('click', function (e) {
      var preview = e.target.closest('[data-prev]');
      var next = e.target.closest('[data-next]');
      var num = e.target.closest('[data-page]');
      if (preview) {
        state.page = Math.max(1, state.page - 1);
        render();
      } else if (next) {
        state.page += 1;
        render();
      } else if (num) {
        state.page = Number(num.getAttribute('data-page'));
        render();
      }
    });
  }

  /* ==================== 六、收藏切换 ==================== */
  if (cardsEl) {
    cardsEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-bookmark]');
      if (!btn) { return; }
      var id = btn.getAttribute('data-bookmark');
      var article = ARTICLES.filter(function (a) { return a.id === id; })[0];
      if (!article) { return; }
      bookmarks[id] = !bookmarks[id];
      var saved = !!bookmarks[id];
      btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
      btn.setAttribute('aria-label', (saved ? '已收藏：' : '收藏：') + article.title);
    });
  }

  /* ==================== 七、伪交互提示层 ==================== */
  var modal = byId('modal');
  var modalDesc = byId('modal-desc');
  var modalOk = byId('modal-ok');
  var lastFocus = null;

  function openModal(action) {
    lastFocus = document.activeElement;
    modalDesc.textContent = '「' + action + '」需要接入真实业务逻辑，本样板仅演示界面与交互。';
    modal.hidden = false;
    modalOk.focus();
  }

  function closeModal() {
    if (!modal || modal.hidden) { return; }
    modal.hidden = true;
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
    if (e.target.closest('[data-modal-close]')) { closeModal(); }
  });

  document.addEventListener('keydown', function (e) {
    if (!modal || modal.hidden) { return; }
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
    if (e.key === 'Tab') {
      var list = Array.prototype.filter.call(
        modal.querySelectorAll('button, [href]'),
        function (node) { return !node.disabled && !node.closest('svg') && node.getClientRects().length > 0; });
      if (list.length === 0) { return; }
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ==================== 启动 ==================== */
  render();
})();
