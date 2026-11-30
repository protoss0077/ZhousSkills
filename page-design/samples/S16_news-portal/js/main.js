/* ==========================================================================
   S16 · gov-news-portal —— 新闻门户首页
   真实交互：频道标签切换（含方向键）、榜单周期切换、更多要闻展开收起、回到顶部
   需要后端/跳转的动作：统一走「样板页面，功能未实现」提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ---------------- 新闻数据：4 个频道 × 6 条 + 更多 4 条 = 28 条 ---------------- */
  var CHANNELS = [
    { key: 'top', label: '要闻' },
    { key: 'gov', label: '政务' },
    { key: 'life', label: '民生' },
    { key: 'biz', label: '产业' }
  ];

  var NEWS = {
    top: [
      {
        cat: '要闻',
        title: 'Zhous 政务服务大厅下月起推行「一窗通办」，平均办理时长压减至 18 分钟',
        summary: '首批整合 26 个部门的 148 个事项，材料一次提交、后台并联审批；企业开办与不动产登记两个高频场景先行试点。',
        source: 'Zhous 政务门户',
        time: '11-30 09:12',
        iso: '2026-11-30T09:12'
      },
      {
        cat: '民生',
        title: '2026 年重点民生实事项目完成进度达 87%，3 项提前收官',
        source: 'Zhous 政务服务中心',
        time: '11-30 08:40',
        iso: '2026-11-30T08:40'
      },
      {
        cat: '数据',
        title: 'Zhous 数据开放平台新增 42 个数据集，覆盖交通、气象与公共服务',
        source: 'Zhous 数据管理局',
        time: '11-29 18:05',
        iso: '2026-11-29T18:05'
      },
      {
        cat: '民生',
        title: '冬季供暖保障工作启动，38 支应急抢修队伍 24 小时待命',
        source: 'Zhous 城市运行中心',
        time: '11-29 16:22',
        iso: '2026-11-29T16:22'
      },
      {
        cat: '要闻',
        title: '第五届城市治理创新论坛在 Zhous 会展中心开幕',
        source: 'Zhous 政务门户',
        time: '11-29 11:30',
        iso: '2026-11-29T11:30'
      },
      {
        cat: '交通',
        title: '轨道交通 6 号线二期进入试运行，预计 12 月中旬开通',
        source: 'Zhous 交通运输局',
        time: '11-28 17:48',
        iso: '2026-11-28T17:48'
      }
    ],
    gov: [
      {
        cat: '政策',
        title: '《Zhous 数据要素市场化配置改革实施方案》正式印发',
        summary: '明确数据产权、流通交易与收益分配三项制度安排，2027 年底前建成区域数据交易枢纽。',
        source: 'Zhous 数据管理局',
        time: '11-30 10:05',
        iso: '2026-11-30T10:05'
      },
      {
        cat: '公告',
        title: '关于公开征求《城市更新条例（草案）》意见的公告',
        source: 'Zhous 司法局',
        time: '11-30 09:00',
        iso: '2026-11-30T09:00'
      },
      {
        cat: '公开',
        title: '2026 年第四季度政府信息公开工作年度报告发布',
        source: 'Zhous 政务公开办',
        time: '11-29 15:10',
        iso: '2026-11-29T15:10'
      },
      {
        cat: '改革',
        title: '市级部门权责清单动态调整，取消 26 项证明事项',
        source: 'Zhous 机构编制办',
        time: '11-29 10:36',
        iso: '2026-11-29T10:36'
      },
      {
        cat: '服务',
        title: '政务服务「跨省通办」新增 58 项高频事项',
        source: 'Zhous 政务服务中心',
        time: '11-28 14:20',
        iso: '2026-11-28T14:20'
      },
      {
        cat: '通知',
        title: '关于开展 2026 年度政务新媒体检查的通知',
        source: 'Zhous 网信办',
        time: '11-28 09:15',
        iso: '2026-11-28T09:15'
      }
    ],
    life: [
      {
        cat: '民生',
        title: '老旧小区加装电梯补贴标准上调，最高补助 28 万元',
        summary: '补贴覆盖设计与施工两部分，业主同意比例降至三分之二；首批 64 个小区纳入今年改造清单。',
        source: 'Zhous 住房保障中心',
        time: '11-30 08:30',
        iso: '2026-11-30T08:30'
      },
      {
        cat: '医疗',
        title: '12 家社区卫生服务中心延长门诊至 20:00',
        source: 'Zhous 卫生健康委',
        time: '11-29 17:35',
        iso: '2026-11-29T17:35'
      },
      {
        cat: '教育',
        title: '中小学课后服务新增 36 门科普课程',
        source: 'Zhous 教育局',
        time: '11-29 13:12',
        iso: '2026-11-29T13:12'
      },
      {
        cat: '市场',
        title: '菜市场改造完成 21 家，价格监测每日发布',
        source: 'Zhous 商务局',
        time: '11-28 16:06',
        iso: '2026-11-28T16:06'
      },
      {
        cat: '气象',
        title: '寒潮蓝色预警：未来 48 小时最低气温降至 -6℃',
        source: 'Zhous 气象台',
        time: '11-30 07:30',
        iso: '2026-11-30T07:30'
      },
      {
        cat: '热线',
        title: '12345 热线 11 月受理诉求 4.7 万件，办结率 96.3%',
        source: 'Zhous 便民热线中心',
        time: '11-28 10:44',
        iso: '2026-11-28T10:44'
      }
    ],
    biz: [
      {
        cat: '算力',
        title: 'Zhous 智算中心一期算力上线，可满足 200P 训练需求',
        summary: '一期部署 512 张加速卡，面向本地制造、生物医药与金融机构提供普惠算力，单价较市场低 12%。',
        source: 'Zhous 数据管理局',
        time: '11-30 09:40',
        iso: '2026-11-30T09:40'
      },
      {
        cat: '工业',
        title: '前三季度全市规上工业增加值同比增长 6.8%',
        source: 'Zhous 统计局',
        time: '11-29 14:18',
        iso: '2026-11-29T14:18'
      },
      {
        cat: '外贸',
        title: '跨境电商综试区出口额突破 180 亿元',
        source: 'Zhous 商务局',
        time: '11-29 09:05',
        iso: '2026-11-29T09:05'
      },
      {
        cat: '项目',
        title: '12 个重大项目集中签约，总投资 246 亿元',
        source: 'Zhous 投资促进局',
        time: '11-28 15:30',
        iso: '2026-11-28T15:30'
      },
      {
        cat: '补贴',
        title: '中小企业数字化转型补贴开始申报，单家企业最高 80 万元',
        source: 'Zhous 工信局',
        time: '11-28 11:02',
        iso: '2026-11-28T11:02'
      },
      {
        cat: '港口',
        title: '港口 1—11 月集装箱吞吐量同比增长 9.2%',
        source: 'Zhous 港务集团',
        time: '11-27 16:40',
        iso: '2026-11-27T16:40'
      }
    ]
  };

  var MORE_NEWS = [
    { cat: '生态', title: '沿江生态廊道三期贯通，新增绿地 46 公顷', source: 'Zhous 园林局', time: '11-27 15:20', iso: '2026-11-27T15:20' },
    { cat: '住房', title: '保障性租赁住房新筹集 1.2 万套（间）', source: 'Zhous 住房保障中心', time: '11-27 11:08', iso: '2026-11-27T11:08' },
    { cat: '文化', title: '公共图书馆延长开放至 21:00，新增夜间自习区', source: 'Zhous 文旅局', time: '11-26 18:30', iso: '2026-11-26T18:30' },
    { cat: '安全', title: '冬季安全生产专项检查启动，覆盖 1,860 家企业', source: 'Zhous 应急管理局', time: '11-26 09:50', iso: '2026-11-26T09:50' }
  ];

  var RANK = {
    week: [
      { title: '「一窗通办」下月推行：148 个事项一次提交', source: 'Zhous 政务门户', time: '11-30 09:12', iso: '2026-11-30T09:12', reads: '4.8 万' },
      { title: '轨道交通 6 号线二期进入试运行', source: 'Zhous 交通运输局', time: '11-28 17:48', iso: '2026-11-28T17:48', reads: '3.9 万' },
      { title: '老旧小区加装电梯补贴最高 28 万元', source: 'Zhous 住房保障中心', time: '11-30 08:30', iso: '2026-11-30T08:30', reads: '3.2 万' },
      { title: '数据开放平台新增 42 个数据集', source: 'Zhous 数据管理局', time: '11-29 18:05', iso: '2026-11-29T18:05', reads: '2.7 万' },
      { title: '寒潮蓝色预警：最低气温降至 -6℃', source: 'Zhous 气象台', time: '11-30 07:30', iso: '2026-11-30T07:30', reads: '2.4 万' }
    ],
    month: [
      { title: '数据要素市场化配置改革实施方案印发', source: 'Zhous 数据管理局', time: '11-30 10:05', iso: '2026-11-30T10:05', reads: '12.6 万' },
      { title: '智算中心一期算力上线：512 张加速卡', source: 'Zhous 数据管理局', time: '11-30 09:40', iso: '2026-11-30T09:40', reads: '10.2 万' },
      { title: '前三季度规上工业增加值增长 6.8%', source: 'Zhous 统计局', time: '11-29 14:18', iso: '2026-11-29T14:18', reads: '8.7 万' },
      { title: '政务服务「跨省通办」新增 58 项', source: 'Zhous 政务服务中心', time: '11-28 14:20', iso: '2026-11-28T14:20', reads: '7.1 万' },
      { title: '保障性租赁住房新筹集 1.2 万套（间）', source: 'Zhous 住房保障中心', time: '11-27 11:08', iso: '2026-11-27T11:08', reads: '6.4 万' }
    ]
  };

  var el = {
    topbar: $('.topbar'),
    tabs: $$('[role="tab"]'),
    tablist: $('.tabs'),
    panels: {
      top: $('#panel-top'),
      gov: $('#panel-gov'),
      life: $('#panel-life'),
      biz: $('#panel-biz')
    },
    moreBtn: $('#btn-more'),
    morePanel: $('#more-panel'),
    rankList: $('#rank-list'),
    rankInputs: $$('input[name="rank-period"]'),
    backtop: $('#btn-top'),
    modal: $('#modal'),
    modalDesc: $('#modal-desc'),
    modalOk: $('#modal-ok')
  };

  /* ---------------- 渲染：头条 + 次条 ---------------- */
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function metaHtml(item) {
    return '<p class="meta">' +
      '<span class="meta__source">' + esc(item.source) + '</span>' +
      '<span class="meta__dot" aria-hidden="true">·</span>' +
      '<time datetime="' + esc(item.iso) + '">' + esc(item.time) + '</time>' +
      '</p>';
  }

  function leadHtml(item, channelLabel) {
    return '<article class="lead">' +
        '<div class="lead__cover">' +
          '<svg class="lead__seal" aria-hidden="true" focusable="false"><use href="#i-seal"></use></svg>' +
          '<span class="lead__watermark" aria-hidden="true">' + esc(channelLabel) + '</span>' +
          '<span class="lead__tag">' + esc(channelLabel) + ' · 头条</span>' +
        '</div>' +
        '<div class="lead__body">' +
          '<p class="lead__kicker">' + esc(item.cat) + ' / 今日关注</p>' +
          '<h3 class="lead__title"><button type="button" data-pseudo="打开头条报道">' + esc(item.title) + '</button></h3>' +
          '<p class="lead__summary">' + esc(item.summary) + '</p>' +
          metaHtml(item) +
        '</div>' +
      '</article>';
  }

  function briefHtml(item) {
    return '<li class="brief">' +
        '<span class="tag">' + esc(item.cat) + '</span>' +
        '<h3 class="brief__title"><button type="button" data-pseudo="打开报道">' + esc(item.title) + '</button></h3>' +
        '<p class="brief__meta"><span>' + esc(item.source) + '</span>' +
          '<time datetime="' + esc(item.iso) + '">' + esc(item.time) + '</time></p>' +
      '</li>';
  }

  function renderChannels() {
    CHANNELS.forEach(function (channel) {
      var panel = el.panels[channel.key];
      var items = NEWS[channel.key] || [];
      if (!panel || !items.length) { return; }
      var lead = items[0];
      var briefs = items.slice(1);
      panel.innerHTML = leadHtml(lead, channel.label) +
        '<ul class="briefs" aria-label="' + esc(channel.label) + '次条">' +
        briefs.map(briefHtml).join('') + '</ul>';
    });
  }

  function renderMore() {
    if (!el.morePanel) { return; }
    el.morePanel.innerHTML = '<ul class="briefs">' + MORE_NEWS.map(briefHtml).join('') + '</ul>';
  }

  /* ---------------- 频道标签切换 ---------------- */
  function activateTab(index, focus) {
    el.tabs.forEach(function (tab, i) {
      var on = i === index;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.setAttribute('tabindex', on ? '0' : '-1');
      tab.classList.toggle('is-active', on);
      var panel = document.getElementById(tab.getAttribute('aria-controls'));
      if (panel) { panel.hidden = !on; }
    });
    if (focus && el.tabs[index]) { el.tabs[index].focus(); }
  }

  el.tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () { activateTab(index, false); });
  });

  if (el.tablist) {
    el.tablist.addEventListener('keydown', function (e) {
      var current = el.tabs.findIndex(function (tab) { return tab.getAttribute('aria-selected') === 'true'; });
      if (current < 0) { return; }
      var next = null;
      if (e.key === 'ArrowRight') { next = (current + 1) % el.tabs.length; }
      else if (e.key === 'ArrowLeft') { next = (current - 1 + el.tabs.length) % el.tabs.length; }
      else if (e.key === 'Home') { next = 0; }
      else if (e.key === 'End') { next = el.tabs.length - 1; }
      if (next === null) { return; }
      e.preventDefault();
      activateTab(next, true);
    });
  }

  /* ---------------- 榜单周期切换 ---------------- */
  function renderRank(period) {
    var rows = RANK[period] || RANK.week;
    el.rankList.innerHTML = rows.map(function (row, index) {
      return '<li class="rank__item">' +
          '<span class="rank__num" aria-hidden="true">' + ('0' + (index + 1)).slice(-2) + '</span>' +
          '<div class="rank__body">' +
            '<button type="button" class="rank__title-btn" data-pseudo="查看榜单条目">' + esc(row.title) + '</button>' +
            '<p class="rank__meta"><span>' + esc(row.source) + '</span>' +
              '<time datetime="' + esc(row.iso) + '">' + esc(row.time) + '</time>' +
              '<span>' + esc(row.reads) + '阅读</span></p>' +
          '</div>' +
        '</li>';
    }).join('');
  }

  el.rankInputs.forEach(function (input) {
    input.addEventListener('change', function () {
      if (input.checked) { renderRank(input.value); }
    });
  });

  /* ---------------- 更多要闻展开收起 ---------------- */
  function setMore(expanded) {
    if (!el.moreBtn || !el.morePanel) { return; }
    el.moreBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    el.morePanel.hidden = !expanded;
    el.moreBtn.textContent = expanded ? '收起' : '展开全部 4 条';
  }

  if (el.moreBtn) {
    el.moreBtn.addEventListener('click', function () {
      setMore(el.moreBtn.getAttribute('aria-expanded') !== 'true');
    });
  }

  /* ---------------- 回到顶部 ---------------- */
  var BACKTOP_OFFSET = 240;
  var topTick = false;

  function syncBacktop() {
    topTick = false;
    if (!el.backtop) { return; }
    el.backtop.hidden = window.scrollY <= BACKTOP_OFFSET;
  }

  window.addEventListener('scroll', function () {
    if (topTick) { return; }
    topTick = true;
    window.requestAnimationFrame(syncBacktop);
  }, { passive: true });

  if (el.backtop) {
    el.backtop.addEventListener('click', function () {
      window.scrollTo({ top: 0 });
      el.backtop.hidden = true;
    });
  }

  /* ---------------- 伪交互提示层 ---------------- */
  var lastFocus = null;

  function openModal(label) {
    lastFocus = document.activeElement;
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

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-pseudo]');
    if (trigger) {
      e.preventDefault();
      openModal(trigger.getAttribute('data-pseudo'));
      return;
    }
    if (e.target.closest('[data-modal-close]')) {
      closeModal();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (el.modal.hidden) { return; }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key !== 'Tab') { return; }
    var focusables = el.modal.querySelectorAll('button, [href], input, select, textarea');
    var list = Array.prototype.filter.call(focusables, function (node) {
      return !node.disabled && !node.closest('svg') && node.getClientRects().length > 0;
    });
    if (!list.length) { return; }
    var first = list[0];
    var last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------------- 吸顶高度动态同步 ---------------- */
  function syncStickyOffset() {
    var h = el.topbar ? el.topbar.offsetHeight : 0;
    document.documentElement.style.setProperty('--sticky-offset', (h + 8) + 'px');
  }

  window.addEventListener('resize', syncStickyOffset);

  /* ---------------- 启动 ---------------- */
  syncStickyOffset();
  syncBacktop();
  renderChannels();
  renderMore();
  renderRank('week');
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncStickyOffset).catch(function () {});
  }
})();
