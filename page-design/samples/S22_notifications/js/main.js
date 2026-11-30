/* ==========================================================================
   S22 · arco-notifications —— 通知 / 消息中心
   真实交互：关键词搜索、类型筛选、阅读状态筛选、清除/重置、折叠筛选、
             单条已读切换、全部标为已读、分页翻页、消息详情抽屉、主题选择
   需要后端 / 跳转 / 持久化的动作：统一走「样板页面，功能未实现」提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ---------------- 演示数据：14 条消息（系统 5 / 审批 5 / 评论 4，未读 6） ---------------- */
  var PAGE_SIZE = 6;
  var NARROW_PAGE_SIZE = 5;

  function pageSize() {
    return window.matchMedia('(max-width: 480px)').matches ? NARROW_PAGE_SIZE : PAGE_SIZE;
  }

  var TYPE_LABEL = { system: '系统通知', approval: '审批提醒', comment: '评论回复' };

  var DATA = [
    {
      id: 'm01', code: 'MSG-2026-1130-01', type: 'system', unread: true,
      avatar: '林', avatarTone: 'a', from: '林雨桐 · Zhous 安全中心',
      title: '数据开放平台将于 12 月 3 日 02:00 停机维护',
      summary: '预计 45 分钟，期间开放目录浏览与接口调用暂停，请提前调整定时任务。',
      time: '今天 07:12', iso: '2026-11-30T07:12',
      body: [
        '为完成存储节点扩容，Zhous 开放平台计划于 12 月 3 日（周四）02:00–02:45 进行停机维护。维护期间，开放目录浏览、数据集下载与接口调用将暂停服务。',
        '请在维护窗口前完成定时任务的错峰调整；已排队的调用请求会在服务恢复后按原顺序重试。如需协助，可在「通知设置」中开启维护提醒。'
      ],
      related: '关联服务：Zhous 开放平台 · 维护窗口 02:00–02:45'
    },
    {
      id: 'm02', code: 'MSG-2026-1130-02', type: 'approval', unread: true,
      avatar: '周', avatarTone: 'b', from: '周牧之 · Zhous 审批中心',
      title: '你提交的「数据集调用申请」已通过',
      summary: '审批编号 SP-2026-1182，月度调用额度 50 万次，有效期至 2027-05-31。',
      time: '今天 06:48', iso: '2026-11-30T06:48',
      body: [
        '审批人 周牧之 已于 11 月 30 日 06:48 通过你提交的「数据集调用申请」。审批编号 SP-2026-1182，月度调用额度 50 万次，有效期至 2027 年 5 月 31 日。',
        '额度将在 12 月 1 日 00:00 生效，可在「数据开放平台 / 应用凭证」中查看。超出额度后需要重新提交申请。'
      ],
      related: '关联审批单：SP-2026-1182 · 审批人 周牧之'
    },
    {
      id: 'm03', code: 'MSG-2026-1130-03', type: 'comment', unread: true,
      avatar: '陈', avatarTone: 'c', from: '陈思远 · Zhous 数据管理局',
      title: '在《数据开放管理办法》下回复了你',
      summary: '「第三段的异议处理时限，建议和 11 月 20 日的会议纪要再对一下。」',
      time: '今天 06:15', iso: '2026-11-30T06:15',
      body: [
        '陈思远 在文档《Zhous 数据开放管理办法（2026 年修订）》的第三段下回复了你的评论：',
        '“异议处理的 5 个工作日时限，建议和 11 月 20 日会议纪要里的口径再对一下，纪要写的是 7 个工作日。”',
        '该文档当前处于征求意见阶段，评论会在 12 月 5 日汇总后统一处理。'
      ],
      related: '关联文档：《Zhous 数据开放管理办法（2026 年修订）》'
    },
    {
      id: 'm04', code: 'MSG-2026-1129-04', type: 'system', unread: false,
      avatar: '安', avatarTone: 'd', from: 'Zhous 安全中心',
      title: '检测到一次异地登录尝试，已拦截',
      summary: '登录地为杭州，与你常用的上海不符；二次验证未通过，账号未受影响。',
      time: '昨天 21:40', iso: '2026-11-29T21:40',
      body: [
        '11 月 29 日 21:40，系统检测到一次来自杭州的登录尝试。由于二次验证未通过，登录已被拦截，账号与数据未受影响。',
        '如非本人操作，建议在「账号安全」中修改密码并重新绑定二次验证。'
      ],
      related: '关联账号：chen.siyuan@zhous.example（演示数据）'
    },
    {
      id: 'm05', code: 'MSG-2026-1129-05', type: 'approval', unread: true,
      avatar: '周', avatarTone: 'b', from: '周牧之 · Zhous 营销中心',
      title: '「营销活动数据导出」申请待你审批',
      summary: '申请人周牧之，涉及 3 张明细表、约 12.6 万行数据，请在今天 18:00 前处理。',
      time: '昨天 18:06', iso: '2026-11-29T18:06',
      body: [
        '周牧之 提交了「营销活动数据导出」申请，涉及 3 张明细表、约 12.6 万行数据，用途为双十二活动复盘。',
        '申请已通过数据安全预检，当前等待你审批。审批时限为 11 月 30 日 18:00，超时后流程将自动退回申请人。'
      ],
      related: '关联审批单：SP-2026-1186 · 申请人 周牧之'
    },
    {
      id: 'm06', code: 'MSG-2026-1129-06', type: 'comment', unread: false,
      avatar: '赵', avatarTone: 'e', from: '赵怀安 · Zhous 数据分析平台',
      title: '在你的评论下提到了你',
      summary: '「@你 这块的转化率口径，是按支付订单还是按退款后净额算？」',
      time: '昨天 16:22', iso: '2026-11-29T16:22',
      body: [
        '赵怀安 在「Q4 指标复盘」文档中提到了你：',
        '“@你 这块的转化率口径，是按支付订单还是按退款后净额算？我在看板上看到两个数差 2.3 个百分点。”',
        '该讨论已同步给指标口径小组，结论会更新到文档的「口径说明」一节。'
      ],
      related: '关联文档：「Q4 指标复盘」· 第 2 节'
    },
    {
      id: 'm07', code: 'MSG-2026-1129-07', type: 'system', unread: false,
      avatar: '数', avatarTone: 'a', from: 'Zhous 数据分析平台',
      title: '11 月数据质量周报已生成',
      summary: '核心表完整率 98.7%，发现 12 项异常，其中 3 项待确认。',
      time: '昨天 09:10', iso: '2026-11-29T09:10',
      body: [
        '11 月第 4 周数据质量周报已生成：纳入监测的核心表共 86 张，完整率 98.7%，及时率 99.2%。',
        '本期发现 12 项异常，其中 9 项已自动修复，3 项待业务方确认。异常明细可在「数据质量 / 周报」中查看。'
      ],
      related: '关联报告：DQ-2026-W48'
    },
    {
      id: 'm08', code: 'MSG-2026-1128-08', type: 'approval', unread: true,
      avatar: '郑', avatarTone: 'b', from: '郑砚舟 · Zhous 审批中心',
      title: '「跨部门数据共享」审批已退回补充材料',
      summary: '缺少数据脱敏说明与接收方资质，请在 12 月 2 日 17:00 前补齐。',
      time: '11-28 17:35', iso: '2026-11-28T17:35',
      body: [
        '你提交的「跨部门数据共享」申请已被退回，需补充两份材料：数据脱敏说明、接收方资质证明。',
        '请在 12 月 2 日 17:00 前补齐并重新提交，逾期流程将关闭。审批人 郑砚舟。'
      ],
      related: '关联审批单：SP-2026-1173 · 审批人 郑砚舟'
    },
    {
      id: 'm09', code: 'MSG-2026-1128-09', type: 'comment', unread: true,
      avatar: '沈', avatarTone: 'c', from: '沈亦然 · Zhous 运营后台',
      title: '回复了你的评论「字段口径统一」',
      summary: '「同意先按 trim 后长度统计，下周一起把计数器也改过来。」',
      time: '11-28 15:02', iso: '2026-11-28T15:02',
      body: [
        '沈亦然 回复了你在「字段口径统一」下的评论：',
        '“同意先按 trim 后长度统计，下周一起把计数器也改过来，避免出现计数 7、校验 3 这种两套口径。”',
        '该事项已加入 12 月第 1 周的技术债清单。'
      ],
      related: '关联任务：TECH-2026-219'
    },
    {
      id: 'm10', code: 'MSG-2026-1128-10', type: 'system', unread: false,
      avatar: '运', avatarTone: 'd', from: 'Zhous 运营后台',
      title: '账号权限变更已生效',
      summary: '新增「数据导出」权限，移除「活动配置」权限，变更人林雨桐。',
      time: '11-28 10:20', iso: '2026-11-28T10:20',
      body: [
        '你的账号权限已于 11 月 28 日 10:20 完成变更：新增「数据导出」权限，移除「活动配置」权限。',
        '权限调整由 林雨桐 发起并经安全复核。如与预期不符，请在 24 小时内联系管理员。'
      ],
      related: '关联工单：IAM-2026-0871'
    },
    {
      id: 'm11', code: 'MSG-2026-1127-11', type: 'approval', unread: false,
      avatar: '审', avatarTone: 'b', from: 'Zhous 审批中心',
      title: '「指标口径变更」已抄送给你',
      summary: '变更内容：转化率统一按退款后净额计算，12 月 1 日起生效。',
      time: '11-27 14:18', iso: '2026-11-27T14:18',
      body: [
        '「指标口径变更」审批已完成并抄送给你：转化率统一按退款后净额计算，12 月 1 日起生效。',
        '受影响的看板共 7 个，口径说明已更新；历史数据不回溯，报表中会标注口径切换日期。'
      ],
      related: '关联审批单：SP-2026-1168'
    },
    {
      id: 'm12', code: 'MSG-2026-1127-12', type: 'comment', unread: false,
      avatar: '许', avatarTone: 'e', from: '许清和 · Zhous 数据管理局',
      title: '在「Q4 指标复盘」下回复了你',
      summary: '「退款后净额的口径我补了一版 SQL，放在共享目录第 3 个文件。」',
      time: '11-27 09:46', iso: '2026-11-27T09:46',
      body: [
        '许清和 在「Q4 指标复盘」下回复了你：',
        '“退款后净额的口径我补了一版 SQL，放在共享目录第 3 个文件，和看板上的数对过了，差 0.1% 以内。”',
        '该 SQL 已通过评审，可供后续口径复用。'
      ],
      related: '关联文档：「Q4 指标复盘」· 附录 B'
    },
    {
      id: 'm13', code: 'MSG-2026-1126-13', type: 'system', unread: false,
      avatar: '安', avatarTone: 'a', from: 'Zhous 安全中心',
      title: '本月第 2 次弱口令提醒',
      summary: '检测到 2 个服务账号仍在使用弱口令，请在 12 月 5 日前完成更换。',
      time: '11-26 08:30', iso: '2026-11-26T08:30',
      body: [
        '安全扫描发现 2 个服务账号仍在使用弱口令，存在被撞库的风险，请在 12 月 5 日前完成更换。',
        '更换入口：「账号安全 / 服务账号」。逾期未处理的账号将被限制调用开放接口。'
      ],
      related: '关联扫描：SEC-2026-11-26'
    },
    {
      id: 'm14', code: 'MSG-2026-1125-14', type: 'approval', unread: false,
      avatar: '审', avatarTone: 'b', from: 'Zhous 审批中心',
      title: '「数据集发布」审批已完成',
      summary: '数据集「公共交通刷卡汇总（脱敏）」已发布至开放目录，版本 v1.2。',
      time: '11-25 16:05', iso: '2026-11-25T16:05',
      body: [
        '你关注的「数据集发布」审批已完成：数据集「公共交通刷卡汇总（脱敏）」已发布至开放目录，版本 v1.2。',
        '本次发布包含 2026 年 1–10 月数据，字段说明与脱敏规则已同步更新。'
      ],
      related: '关联数据集：DS-2026-0412 · v1.2'
    }
  ];

  var state = {
    q: '',
    type: 'all',
    view: 'all',
    page: 1,
    openId: null,
    lastFocus: null
  };

  var el = {
    topbar: $('.topbar'),
    bell: $('.bell'),
    badge: $('.bell__badge'),
    form: $('#notif-toolbar'),
    q: $('#q'),
    clearQ: $('#btn-clear-q'),
    readAll: $('#btn-read-all'),
    status: $('#action-hint'),
    filterToggle: $('#btn-filter-toggle'),
    filterBody: $('#filters-body'),
    filterToggleText: $('.panel__toggle-text'),
    viewInputs: $$('input[name="view"]'),
    viewOptions: $$('[data-view-option]'),
    resultCount: $('#result-count'),
    pageInfo: $('#page-info'),
    cards: $('#cards'),
    empty: $('#empty'),
    emptyTitle: $('#empty-title'),
    emptyDesc: $('#empty-desc'),
    clearEmpty: $('#btn-clear-empty'),
    clearFilters: $('#btn-clear-filters'),
    pager: $('#pager'),
    drawer: $('#msg-drawer'),
    drawerClose: $('.drawer__close'),
    drawerTag: $('#drawer-tag'),
    drawerTitle: $('#drawer-title'),
    drawerMeta: $('#drawer-meta'),
    drawerBody: $('#drawer-body'),
    drawerRelated: $('#drawer-related'),
    drawerRead: $('#drawer-read'),
    modal: $('#modal'),
    modalDesc: $('#modal-desc'),
    modalOk: $('#modal-ok')
  };

  var modalFocus = null;
  var searchTimer = null;

  /* ---------------- 工具 ---------------- */
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function escRe(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlight(text, q) {
    var safe = esc(text);
    if (!q) { return safe; }
    try {
      return safe.replace(new RegExp('(' + escRe(esc(q)) + ')', 'gi'), '<mark>$1</mark>');
    } catch (e) {
      return safe;
    }
  }

  function byId(id) {
    for (var i = 0; i < DATA.length; i++) {
      if (DATA[i].id === id) { return DATA[i]; }
    }
    return null;
  }

  function unreadTotal() {
    return DATA.filter(function (m) { return m.unread; }).length;
  }

  function matches(m) {
    if (state.type !== 'all' && m.type !== state.type) { return false; }
    if (state.view === 'unread' && !m.unread) { return false; }
    if (state.view === 'read' && m.unread) { return false; }
    if (state.q) {
      var hay = (m.title + ' ' + m.summary + ' ' + m.from + ' ' + m.code + ' ' + TYPE_LABEL[m.type]).toLowerCase();
      if (hay.indexOf(state.q.toLowerCase()) === -1) { return false; }
    }
    return true;
  }

  /* ---------------- 渲染 ---------------- */
  var leftIcon = '<svg class="icon icon--sm" aria-hidden="true" focusable="false"><use href="#i-left"></use></svg>';
  var rightIcon = '<svg class="icon icon--sm" aria-hidden="true" focusable="false"><use href="#i-right"></use></svg>';

  function rowHtml(m) {
    var unread = m.unread;
    var open = state.openId === m.id;
    return '<li class="card msg' + (unread ? ' is-unread' : '') + (open ? ' is-open' : '') + '" data-id="' + m.id + '">' +
        '<span class="avatar avatar--' + m.avatarTone + '" aria-hidden="true">' + esc(m.avatar) + '</span>' +
        '<div class="msg__main">' +
          '<div class="msg__top">' +
            '<span class="msg__dot" aria-hidden="true"></span>' +
            '<h3 class="msg__title"><button type="button" class="msg__open" data-open-msg="' + m.id + '"' +
              ' aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="msg-drawer">' +
              highlight(m.title, state.q) + '</button></h3>' +
            '<span class="tag tag--' + m.type + '"><span class="tag__dot" aria-hidden="true"></span>' +
              esc(TYPE_LABEL[m.type]) + '</span>' +
            '<span class="tag tag--unread" data-unread-tag' + (unread ? '' : ' hidden') + '>未读</span>' +
          '</div>' +
          '<p class="msg__summary">' + highlight(m.summary, state.q) + '</p>' +
          '<p class="msg__meta">' +
            '<span class="msg__sender">' + esc(m.from) + '</span>' +
            '<time datetime="' + esc(m.iso) + '">' + esc(m.time) + '</time>' +
            '<span class="msg__id">' + esc(m.code) + '</span>' +
          '</p>' +
        '</div>' +
        '<div class="msg__actions">' +
          '<button type="button" class="msg__read" data-bookmark aria-pressed="' + (unread ? 'false' : 'true') + '"' +
            ' aria-label="' + (unread ? '标为已读' : '标为未读') + '">' +
            '<span data-read-text>' + (unread ? '标为已读' : '标为未读') + '</span></button>' +
        '</div>' +
      '</li>';
  }

  function pagerHtml(total, pages) {
    var nums = [];
    for (var i = 1; i <= pages; i++) {
      nums.push('<button type="button" class="pager__num" data-page="' + i + '"' +
        (i === state.page ? ' aria-current="page"' : '') + ' aria-label="第 ' + i + ' 页">' + i + '</button>');
    }
    return '<span class="pager__total">共 ' + total + ' 条</span>' +
      '<div class="pager__pages">' +
        '<button type="button" class="pager__btn" data-prev aria-label="上一页"' +
          (state.page <= 1 ? ' disabled' : '') + '>' + leftIcon + '</button>' +
        nums.join('') +
        '<button type="button" class="pager__btn" data-next aria-label="下一页"' +
          (state.page >= pages ? ' disabled' : '') + '>' + rightIcon + '</button>' +
      '</div>';
  }

  function emptyCopy(total) {
    if (state.q) {
      return {
        title: '没有找到与「' + state.q + '」相关的消息',
        desc: '换一个关键词，或重置筛选条件后重新查看全部 ' + DATA.length + ' 条消息。'
      };
    }
    if (state.view === 'unread' && total === 0 && unreadTotal() === 0) {
      return {
        title: '当前没有未读消息',
        desc: '全部消息都已读，切换到「全部」可查看历史消息。'
      };
    }
    if (state.view === 'read' && total === 0 && unreadTotal() === DATA.length) {
      return {
        title: '当前没有已读消息',
        desc: '还没有读过任何消息，切换到「全部」即可开始处理。'
      };
    }
    return {
      title: '当前筛选条件下没有消息',
      desc: '重置筛选条件可查看全部 ' + DATA.length + ' 条消息。'
    };
  }

  function render() {
    var rows = DATA.filter(matches);
    var total = rows.length;
    var size = pageSize();
    var pages = Math.max(1, Math.ceil(total / size));
    if (state.page > pages) { state.page = pages; }
    if (state.page < 1) { state.page = 1; }

    var start = (state.page - 1) * size;
    var pageRows = rows.slice(start, start + size);
    var has = total > 0;

    el.cards.innerHTML = pageRows.map(rowHtml).join('');
    el.cards.hidden = !has;
    el.empty.hidden = has;
    el.pager.hidden = !has;

    el.resultCount.textContent = '共 ' + total + ' 条消息';
    if (has) {
      el.pageInfo.textContent = '第 ' + (start + 1) + '–' + (start + pageRows.length) + ' 条 · 共 ' + pages + ' 页';
      el.pager.innerHTML = pagerHtml(total, pages);
    } else {
      el.pageInfo.textContent = '没有匹配结果';
      el.pager.innerHTML = '';
      var copy = emptyCopy(total);
      el.emptyTitle.textContent = copy.title;
      el.emptyDesc.textContent = copy.desc;
    }

    syncFilterUI();
    syncCounts();
    syncClearQ();
  }

  function syncRow(m) {
    var row = document.querySelector('.msg[data-id="' + m.id + '"]');
    if (!row) { return; }
    row.classList.toggle('is-unread', m.unread);
    var tag = row.querySelector('[data-unread-tag]');
    if (tag) { tag.hidden = !m.unread; }
    var btn = row.querySelector('[data-bookmark]');
    if (btn) { setReadButton(btn, m); }
  }

  function setReadButton(btn, m) {
    if (!btn) { return; }
    btn.setAttribute('aria-pressed', m.unread ? 'false' : 'true');
    btn.setAttribute('aria-label', m.unread ? '标为已读' : '标为未读');
    var text = btn.querySelector('[data-read-text]');
    if (text) { text.textContent = m.unread ? '标为已读' : '标为未读'; }
  }

  function syncFilterUI() {
    $$('[data-filter-chip]').forEach(function (btn) {
      var on = btn.getAttribute('data-type') === state.type;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    el.viewInputs.forEach(function (input) {
      input.checked = input.value === state.view;
    });
    el.viewOptions.forEach(function (label) {
      var input = label.querySelector('input[name="view"]');
      label.classList.toggle('is-active', !!input && input.checked);
    });
  }

  function syncCounts() {
    var total = DATA.length;
    var unread = unreadTotal();
    var read = total - unread;

    $$('[data-unread-count]').forEach(function (node) { node.textContent = unread; });
    $$('[data-total-count]').forEach(function (node) { node.textContent = total; });

    $$('[data-type-count]').forEach(function (node) {
      var type = node.getAttribute('data-type-count');
      node.textContent = type === 'all'
        ? total
        : DATA.filter(function (m) { return m.type === type; }).length;
    });

    $$('[data-view-count]').forEach(function (node) {
      var view = node.getAttribute('data-view-count');
      node.textContent = view === 'all' ? total : (view === 'unread' ? unread : read);
    });

    if (el.badge) { el.badge.hidden = unread === 0; }
    el.bell.setAttribute('aria-label', unread
      ? '查看未读消息，当前 ' + unread + ' 条未读'
      : '查看未读消息，当前没有未读');
  }

  function syncClearQ() {
    if (!el.clearQ) { return; }
    el.clearQ.hidden = el.q.value.length === 0;
  }

  function setStatus(text) {
    if (el.status) { el.status.textContent = text || ''; }
  }

  function focusCurrentPage() {
    var current = el.pager.querySelector('.pager__num[aria-current="page"]');
    if (current) { current.focus(); }
  }

  /* ---------------- 搜索与筛选 ---------------- */
  function applySearch() {
    state.q = el.q.value.trim();
    state.page = 1;
    render();
  }

  el.q.addEventListener('input', function () {
    syncClearQ();
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(applySearch, 240);
  });

  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (e.submitter && e.submitter.getAttribute('data-action') === 'read-all') {
      markAllRead();
      return;
    }
    window.clearTimeout(searchTimer);
    applySearch();
  });

  el.clearQ.addEventListener('click', function () {
    el.q.value = '';
    syncClearQ();
    window.clearTimeout(searchTimer);
    applySearch();
    el.q.focus();
  });

  $$('[data-filter-chip]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.type = btn.getAttribute('data-type') || 'all';
      state.page = 1;
      render();
    });
  });

  el.viewInputs.forEach(function (input) {
    input.addEventListener('change', function () {
      if (!input.checked) { return; }
      state.view = input.value;
      state.page = 1;
      render();
      setStatus('');
    });
  });

  el.bell.addEventListener('click', function (e) {
    e.preventDefault();
    state.view = 'unread';
    state.page = 1;
    render();
    setStatus('');
  });

  function resetAll() {
    window.clearTimeout(searchTimer);
    el.q.value = '';
    state.q = '';
    state.type = 'all';
    state.view = 'all';
    state.page = 1;
    render();
    setStatus('筛选条件已重置。');
    el.q.focus();
  }

  el.clearFilters.addEventListener('click', resetAll);
  el.clearEmpty.addEventListener('click', resetAll);

  /* ---------------- 分页 ---------------- */
  el.pager.addEventListener('click', function (e) {
    var prev = e.target.closest('[data-prev]');
    var next = e.target.closest('[data-next]');
    var num = e.target.closest('[data-page]');
    if (prev && !prev.disabled) { state.page -= 1; render(); focusCurrentPage(); return; }
    if (next && !next.disabled) { state.page += 1; render(); focusCurrentPage(); return; }
    if (num) { state.page = Number(num.getAttribute('data-page')); render(); focusCurrentPage(); }
  });

  /* ---------------- 折叠筛选 ---------------- */
  function setFilters(expanded) {
    el.filterToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    el.filterBody.hidden = !expanded;
    if (el.filterToggleText) { el.filterToggleText.textContent = expanded ? '收起' : '展开'; }
  }

  el.filterToggle.addEventListener('click', function () {
    setFilters(el.filterToggle.getAttribute('aria-expanded') !== 'true');
  });

  var narrowQuery = window.matchMedia('(max-width: 900px)');
  function syncFiltersMode() {
    setFilters(!narrowQuery.matches);
  }
  if (narrowQuery.addEventListener) {
    narrowQuery.addEventListener('change', syncFiltersMode);
  } else if (narrowQuery.addListener) {
    narrowQuery.addListener(syncFiltersMode);
  }

  /* 每页条数：桌面 6 条，≤480 收敛到 5 条（只影响分页，不改变筛选结果） */
  var narrowPageQuery = window.matchMedia('(max-width: 480px)');
  function syncPageSize() { render(); }
  if (narrowPageQuery.addEventListener) {
    narrowPageQuery.addEventListener('change', syncPageSize);
  } else if (narrowPageQuery.addListener) {
    narrowPageQuery.addListener(syncPageSize);
  }

  /* ---------------- 单条 / 全部已读 ---------------- */
  function toggleRead(id) {
    var m = byId(id);
    if (!m) { return; }
    m.unread = !m.unread;
    var excluded = (state.view === 'unread' && !m.unread) || (state.view === 'read' && m.unread);

    if (excluded) {
      render();
      if (state.openId === id) { fillDrawer(m); }
      setStatus(m.unread ? '已标为未读。' : '已标为已读。');
      if (state.openId === id) { el.drawerRead.focus(); } else { el.q.focus(); }
      return;
    }

    syncRow(m);
    syncCounts();
    if (state.openId === id) { setReadButton(el.drawerRead, m); }
    setStatus(m.unread ? '已标为未读。' : '已标为已读。');
  }

  function markAllRead() {
    var count = unreadTotal();
    if (!count) {
      setStatus('当前没有未读消息。');
      return;
    }
    DATA.forEach(function (m) { m.unread = false; });
    state.page = 1;
    render();
    if (state.openId) { fillDrawer(byId(state.openId)); }
    setStatus('已将 ' + count + ' 条消息标为已读。');
  }

  /* ---------------- 消息详情抽屉 ---------------- */
  function fillDrawer(m) {
    if (!m) { return; }
    el.drawerTag.className = 'tag tag--' + m.type;
    el.drawerTag.textContent = TYPE_LABEL[m.type];
    el.drawerTitle.textContent = m.title;
    el.drawerMeta.innerHTML =
      '<span>' + esc(m.from) + '</span>' +
      '<time datetime="' + esc(m.iso) + '">' + esc(m.time) + '</time>' +
      '<span>' + esc(m.code) + '</span>';
    el.drawerBody.innerHTML = m.body.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
    el.drawerRelated.innerHTML =
      '<p class="drawer__related-label">关联信息</p>' +
      '<p class="drawer__related-value">' + esc(m.related) + '</p>';
    setReadButton(el.drawerRead, m);
  }

  function openDrawer(id, trigger) {
    var m = byId(id);
    if (!m) { return; }
    state.openId = id;
    state.lastFocus = trigger || document.activeElement;
    fillDrawer(m);
    el.drawer.hidden = false;
    el.drawer.removeAttribute('inert');
    el.drawer.removeAttribute('aria-hidden');
    $$('.msg').forEach(function (row) {
      var on = row.getAttribute('data-id') === id;
      row.classList.toggle('is-open', on);
      var btn = row.querySelector('[data-open-msg]');
      if (btn) { btn.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    });
    el.drawerClose.focus();
  }

  function closeDrawer(returnFocus) {
    if (el.drawer.hidden) { return; }
    var id = state.openId;
    el.drawer.hidden = true;
    el.drawer.setAttribute('inert', '');
    el.drawer.setAttribute('aria-hidden', 'true');
    state.openId = null;
    $$('.msg').forEach(function (row) { row.classList.remove('is-open'); });
    $$('[data-open-msg]').forEach(function (btn) { btn.setAttribute('aria-expanded', 'false'); });

    var target = state.lastFocus;
    state.lastFocus = null;
    if (!returnFocus) { return; }
    if (target && document.contains(target) && target.getClientRects().length > 0) {
      target.focus();
      return;
    }
    var fallback = id ? document.querySelector('[data-open-msg="' + id + '"]') : null;
    if (fallback) { fallback.focus(); } else { el.q.focus(); }
  }

  function focusables(root) {
    var nodes = $$('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])');
    return nodes.filter(function (node) {
      return root.contains(node) && node.getClientRects().length > 0 &&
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

  /* ---------------- 伪交互提示层 ---------------- */
  function openModal(label) {
    modalFocus = document.activeElement;
    el.modalDesc.textContent = '「' + label + '」需要接入真实业务逻辑，本样板仅演示界面与交互。';
    el.modal.hidden = false;
    el.modalOk.focus();
  }

  function closeModal() {
    if (el.modal.hidden) { return; }
    el.modal.hidden = true;
    var target = modalFocus;
    modalFocus = null;
    if (target && document.contains(target) && target.getClientRects().length > 0) {
      target.focus();
    }
  }

  /* ---------------- 事件委托 ---------------- */
  document.addEventListener('click', function (e) {
    var openBtn = e.target.closest('[data-open-msg]');
    if (openBtn) {
      var id = openBtn.getAttribute('data-open-msg');
      if (state.openId === id) { closeDrawer(true); } else { openDrawer(id, openBtn); }
      return;
    }

    var readBtn = e.target.closest('[data-bookmark]');
    if (readBtn) {
      var row = readBtn.closest('.msg');
      var readId = row ? row.getAttribute('data-id') : state.openId;
      if (readId) { toggleRead(readId); }
      return;
    }

    if (e.target.closest('[data-close-drawer]')) {
      e.preventDefault();
      closeDrawer(true);
      return;
    }

    var pseudo = e.target.closest('[data-pseudo]');
    if (pseudo) {
      e.preventDefault();
      openModal(pseudo.getAttribute('data-pseudo'));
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
        return;
      }
      var menu = document.getElementById('theme-menu');
      if (menu && !menu.hidden) { return; }
      if (!el.drawer.hidden) {
        e.preventDefault();
        closeDrawer(true);
      }
      return;
    }
    if (e.key !== 'Tab') { return; }
    if (!el.modal.hidden) { trapFocus(el.modal, e); return; }
    if (!el.drawer.hidden) { trapFocus(el.drawer, e); }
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
  syncStickyOffset();
  syncFiltersMode();
  render();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncStickyOffset).catch(function () {});
  }
})();
