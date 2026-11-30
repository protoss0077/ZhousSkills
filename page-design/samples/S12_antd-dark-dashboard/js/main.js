/* ==========================================================================
   S12 · antd-dark-dashboard —— 运营监控（深色，高密度）
   真实实现的交互：时间范围切换（KPI / 趋势 / 渠道 / 支付方式按同一份数据重算）、
                  图表数据点提示、告警级别筛选、刷新骨架屏、抽屉开合、统一提示层
   ========================================================================== */
(function () {
  'use strict';

  (function syncStickyOffset() {
    var topbar = document.querySelector('.topbar');
    if (!topbar) { return; }
    var sync = function () { document.documentElement.style.setProperty('--sticky-offset', (topbar.offsetHeight + 8) + 'px'); };
    sync();
    window.addEventListener('resize', sync);
  })();

  var $ = function (sel) { return document.querySelector(sel); };
  function token(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function paintSvg(html) {
    var map = {
      '#303030': token('--color-border'),
      '#a6a6a6': token('--color-text-2'),
      '#1668dc': token('--color-accent'),
      '#1f1f1f': token('--color-surface'),
      '#e6e6e6': token('--color-text'),
      '#141414': token('--color-bg')
    };
    var keys = Object.keys(map).sort(function (a, b) { return b.length - a.length; });
    var re = new RegExp(keys.join('|'), 'gi');
    return html.replace(re, function (m) { return map[m.toLowerCase()] || m; });
  }
  function paymentColors() { return [token('--color-accent'), token('--color-success'), token('--color-warn')]; }
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var byId = function (id) { return document.getElementById(id); };

  /* ==================== 一、确定性数据（60 天） ==================== */
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = mulberry32(20261125);

  var DAYS = 60;
  var CHANNEL_NAMES = ['App', '小程序', 'H5', 'PC'];
  var PAYMENT_NAMES = ['微信支付', '支付宝', '银行卡'];
  var LAST_DAY = new Date(2026, 10, 25); // 2026-11-25

  function dayLabel(offsetFromEnd) {
    var d = new Date(LAST_DAY.getTime() - offsetFromEnd * 86400000);
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return m + '-' + day;
  }

  var dayData = [];
  for (var i = 0; i < DAYS; i++) {
    var idx = i; // 0 = 最早，越大越靠近今天
    var amount = Math.round((360 + idx * 1.4 + rand() * 70) * 10) / 10;
    var orders = Math.round(amount * 41 + rand() * 180);
    var success = Math.round(orders * (0.965 + rand() * 0.025));
    var resp = Math.round(205 + rand() * 75);

    var cw = [0.42, 0.27, 0.18, 0.13];
    var channels = [];
    var rest = orders;
    for (var c = 0; c < 3; c++) {
      var cv = Math.round(orders * cw[c]);
      channels.push(cv);
      rest -= cv;
    }
    channels.push(rest);

    var pw = [0.52, 0.33, 0.15];
    var payments = [];
    var prest = orders;
    for (var p = 0; p < 2; p++) {
      var pv = Math.round(orders * pw[p]);
      payments.push(pv);
      prest -= pv;
    }
    payments.push(prest);

    dayData.push({
      date: dayLabel(DAYS - 1 - i),
      amount: amount,
      orders: orders,
      success: success,
      resp: resp,
      channels: channels,
      payments: payments
    });
  }

  function aggregate(days) {
    var out = {
      amount: 0, orders: 0, success: 0, respW: 0,
      channels: [0, 0, 0, 0], payments: [0, 0, 0]
    };
    days.forEach(function (d) {
      out.amount += d.amount;
      out.orders += d.orders;
      out.success += d.success;
      out.respW += d.resp * d.orders;
      d.channels.forEach(function (v, ci) { out.channels[ci] += v; });
      d.payments.forEach(function (v, pi) { out.payments[pi] += v; });
    });
    out.amount = Math.round(out.amount * 10) / 10;
    out.successRate = out.orders ? Math.round((out.success / out.orders) * 1000) / 10 : 0;
    out.avgResp = out.orders ? Math.round(out.respW / out.orders) : 0;
    return out;
  }

  /* ==================== 二、KPI ==================== */
  var kpiAmount = byId('kpi-amount');
  var kpiOrders = byId('kpi-orders');
  var kpiSuccess = byId('kpi-success');
  var kpiResp = byId('kpi-resp');

  function pctDelta(cur, prev) {
    if (!prev) { return 0; }
    return Math.round(((cur - prev) / prev) * 1000) / 10;
  }

  function renderDelta(el, delta, unit, betterUp) {
    if (!el) { return; }
    if (Math.abs(delta) < 0.05) {
      el.textContent = '与上期持平';
      return;
    }
    var good = (delta > 0) === betterUp;
    var arrow = delta > 0 ? '▲' : '▼';
    el.innerHTML = '<span class="' + (good ? 'up' : 'down') + '">' +
      arrow + ' ' + Math.abs(delta).toFixed(1) + unit + '</span> 较上期';
  }

  function renderKpis(cur, prev) {
    if (kpiAmount) {
      kpiAmount.textContent = cur.amount.toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      kpiAmount.setAttribute('data-value', String(cur.amount));
    }
    if (kpiOrders) {
      kpiOrders.textContent = cur.orders.toLocaleString('zh-CN');
      kpiOrders.setAttribute('data-value', String(cur.orders));
    }
    if (kpiSuccess) {
      kpiSuccess.textContent = cur.successRate.toFixed(1);
      kpiSuccess.setAttribute('data-value', String(cur.successRate));
    }
    if (kpiResp) {
      kpiResp.textContent = String(cur.avgResp);
      kpiResp.setAttribute('data-value', String(cur.avgResp));
    }
    renderDelta(byId('kpi-amount-delta'), pctDelta(cur.amount, prev.amount), '%', true);
    renderDelta(byId('kpi-orders-delta'), pctDelta(cur.orders, prev.orders), '%', true);
    renderDelta(byId('kpi-success-delta'),
      Math.round((cur.successRate - prev.successRate) * 10) / 10, ' 个百分点', true);
    renderDelta(byId('kpi-resp-delta'), pctDelta(cur.avgResp, prev.avgResp), '%', false);
  }

  /* ==================== 三、趋势图 ==================== */
  var trendSvg = byId('trend-chart');
  var chartWrap = byId('chart-wrap');
  var chartTip = byId('chart-tip');

  function hideTip() {
    if (chartTip) { chartTip.hidden = true; }
  }

  function showTip(cx, cy, text) {
    if (!chartTip || !chartWrap) { return; }
    chartTip.textContent = text;
    chartTip.style.left = (16 + cx) + 'px';
    chartTip.style.top = (8 + cy - 8) + 'px';
    chartTip.hidden = false;
  }

  function niceStep(v) {
    if (v <= 0) { return 1; }
    var exp = Math.pow(10, Math.floor(Math.log10(v)));
    var f = v / exp;
    var nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return nice * exp;
  }

  function renderTrend(days) {
    if (!trendSvg || !chartWrap) { return; }
    var width = Math.max(300, chartWrap.clientWidth - 32);
    var height = 200;
    var padL = 46, padR = 12, padT = 16, padB = 24;
    var innerW = width - padL - padR;
    var innerH = height - padT - padB;
    var values = days.map(function (d) { return d.amount; });
    var lo = Math.min.apply(null, values);
    var hi = Math.max.apply(null, values);
    var pad = (hi - lo) * 0.15 || hi * 0.05;
    var step = niceStep((hi + pad - Math.max(0, lo - pad)) / 2);
    var yMax = Math.ceil((hi + pad) / step) * step;
    var yMin = Math.floor(Math.max(0, lo - pad) / step) * step;
    var n = values.length;

    trendSvg.setAttribute('width', String(width));
    trendSvg.setAttribute('height', String(height));
    trendSvg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    trendSvg.setAttribute('aria-label',
      '交易额趋势图，共 ' + n + ' 天，最高 ' + Math.max.apply(null, values).toFixed(1) + ' 万元');

    var parts = [];
    // 网格与 Y 轴标签（通-5：1/2/5×10ⁿ，带千分位，不强制 0 起点）
    for (var gv = yMin; gv <= yMax + 1e-9; gv += step) {
      var gy = py(gv);
      parts.push('<line x1="' + padL + '" y1="' + gy + '" x2="' + (width - padR) +
        '" y2="' + gy + '" stroke="#303030" stroke-width="1"/>');
      parts.push('<text x="' + (padL - 8) + '" y="' + (gy + 4) +
        '" fill="#a6a6a6" font-size="11" text-anchor="end">' + Math.round(gv).toLocaleString('zh-CN') + '</text>');
    }

    function px(i) {
      return n === 1 ? padL + innerW / 2 : padL + (innerW * i) / (n - 1);
    }
    function py(v) {
      return padT + innerH * (1 - (v - yMin) / (yMax - yMin));
    }

    var line = '';
    days.forEach(function (d, di) {
      line += (di === 0 ? 'M' : 'L') + px(di).toFixed(1) + ' ' + py(d.amount).toFixed(1) + ' ';
    });
    var area = line + 'L' + px(n - 1).toFixed(1) + ' ' + (padT + innerH) +
      ' L' + px(0).toFixed(1) + ' ' + (padT + innerH) + ' Z';

    parts.push('<path d="' + area + '" fill="#1668dc" fill-opacity="0.16"/>');
    parts.push('<path d="' + line.trim() + '" fill="none" stroke="#1668dc" stroke-width="2" stroke-linejoin="round"/>');

    days.forEach(function (d, di) {
      var label = d.date + ' · 交易额 ' + d.amount.toFixed(1) + ' 万元';
      parts.push('<circle cx="' + px(di).toFixed(1) + '" cy="' + py(d.amount).toFixed(1) +
        '" r="4" fill="#1668dc" stroke="#1f1f1f" stroke-width="2" ' +
        'tabindex="0" role="img" aria-label="' + label + '" ' +
        'data-chart-point data-value="' + d.amount + '" data-cy="' + py(d.amount).toFixed(1) + '"/>');
    });

    // X 轴标签：首 / 中 / 尾
    var ticks = n <= 2 ? [0, n - 1] : [0, Math.floor((n - 1) / 2), n - 1];
    ticks.forEach(function (ti, index) {
      var anchor = index === 0 ? 'start' : (index === ticks.length - 1 ? 'end' : 'middle');
      parts.push('<text x="' + px(ti).toFixed(1) + '" y="' + (height - 6) +
        '" fill="#a6a6a6" font-size="11" text-anchor="' + anchor + '">' + days[ti].date + '</text>');
    });

    trendSvg.innerHTML = paintSvg(parts.join(''));
  }

  if (trendSvg) {
    var tipTarget = null;

    trendSvg.addEventListener('pointerover', function (e) {
      var point = e.target.closest('[data-chart-point]');
      if (!point) { return; }
      tipTarget = point;
      showTip(Number(point.getAttribute('cx')), Number(point.getAttribute('cy')),
        point.getAttribute('aria-label'));
    });
    trendSvg.addEventListener('pointerout', function () { hideTip(); });
    trendSvg.addEventListener('focusin', function (e) {
      var point = e.target.closest('[data-chart-point]');
      if (!point) { return; }
      tipTarget = point;
      showTip(Number(point.getAttribute('cx')), Number(point.getAttribute('cy')),
        point.getAttribute('aria-label'));
    });
    trendSvg.addEventListener('focusout', function () { hideTip(); });
  }

  /* ==================== 四、渠道与支付方式 ==================== */
  function roundShares(counts) {
    var total = counts.reduce(function (a, b) { return a + b; }, 0) || 1;
    var pcts = counts.map(function (c) { return Math.round((c / total) * 1000) / 10; });
    var diff = Math.round((100 - pcts.reduce(function (a, b) { return a + b; }, 0)) * 10) / 10;
    pcts[pcts.length - 1] = Math.round((pcts[pcts.length - 1] + diff) * 10) / 10;
    return pcts;
  }

  function renderChannels(agg) {
    var pcts = roundShares(agg.channels);
    var rows = $$('#channel-bars .bar');
    rows.forEach(function (row, index) {
      var fill = row.querySelector('.bar__fill');
      var pctEl = row.querySelector('[data-channel-percent]');
      if (fill) { fill.style.width = pcts[index] + '%'; }
      if (pctEl) { pctEl.textContent = pcts[index].toFixed(1) + '%'; }
    });
  }

  var donut = byId('donut');
  var donutLegend = byId('donut-legend');

  function renderDonut(agg) {
    if (!donut) { return; }
    var pcts = roundShares(agg.payments);
    var total = agg.payments.reduce(function (a, b) { return a + b; }, 0) || 1;
    var r = 52;
    var c = 2 * Math.PI * r;
    var offset = 0;
    var parts = ['<circle cx="66" cy="66" r="' + r + '" fill="none" stroke="#303030" stroke-width="16"/>'];

    agg.payments.forEach(function (count, index) {
      var len = (count / total) * c;
      parts.push('<circle cx="66" cy="66" r="' + r + '" fill="none" stroke="' + paymentColors()[index] +
        '" stroke-width="16" stroke-dasharray="' + len.toFixed(2) + ' ' + (c - len).toFixed(2) +
        '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 66 66)"/>');
      offset += len;
    });
    parts.push('<text x="66" y="62" fill="#e6e6e6" font-size="18" font-weight="700" text-anchor="middle">' +
      agg.orders.toLocaleString('zh-CN') + '</text>');
    parts.push('<text x="66" y="82" fill="#a6a6a6" font-size="11" text-anchor="middle">总订单</text>');
    donut.innerHTML = paintSvg(parts.join(''));
    donut.setAttribute('aria-label',
      '支付方式占比：' + PAYMENT_NAMES.map(function (name, index) {
        return name + ' ' + pcts[index].toFixed(1) + '%';
      }).join('，'));

    if (donutLegend) {
      donutLegend.innerHTML = PAYMENT_NAMES.map(function (name, index) {
        return '<li><span class="dot" style="background:' + paymentColors()[index] + '"></span>' +
          name + '<span class="pct">' + pcts[index].toFixed(1) + '%</span></li>';
      }).join('');
    }
  }

  /* ==================== 五、告警 ==================== */
  var ALERTS = [
    { level: 'critical', label: '紧急', title: '支付成功率跌破 97%', time: '19:41' },
    { level: 'critical', label: '紧急', title: 'API 5xx 比例升高至 1.8%', time: '19:36' },
    { level: 'warning', label: '警告', title: '短信通道延迟超过 3s', time: '19:20' },
    { level: 'warning', label: '警告', title: '库存服务响应超过 800ms', time: '19:12' },
    { level: 'warning', label: '警告', title: '缓存命中率降至 91%', time: '18:58' },
    { level: 'warning', label: '警告', title: '消息队列积压 1.2 万条', time: '18:40' },
    { level: 'info', label: '提示', title: '灰度发布 v2.4 已完成 20%', time: '18:22' },
    { level: 'info', label: '提示', title: '数据库只读副本切换完成', time: '17:55' },
    { level: 'info', label: '提示', title: '证书将在 7 天后到期', time: '17:30' }
  ];

  var alertList = byId('alert-list');
  var alertEmpty = byId('alert-empty');
  var resultCount = byId('result-count');
  var statusSelect = byId('status');

  function renderAlerts() {
    if (!alertList) { return; }
    var level = statusSelect ? statusSelect.value : '';
    var items = ALERTS.filter(function (a) { return !level || a.level === level; });
    alertList.innerHTML = items.map(function (a) {
      return '<li class="alert-row">' +
        '<span class="tag tag--' + a.level + '">' + a.label + '</span>' +
        '<span class="alert-row__title">' + a.title + '</span>' +
        '<span class="alert-row__time">' + a.time + '</span>' +
        '<button type="button" class="btn btn--text btn--sm alert-row__action" data-pseudo="处理告警">处理</button>' +
        '</li>';
    }).join('');
    if (resultCount) { resultCount.textContent = '共 ' + items.length + ' 条'; }
    if (alertEmpty) { alertEmpty.hidden = items.length !== 0; }
  }

  if (statusSelect) {
    statusSelect.addEventListener('change', renderAlerts);
  }

  /* ==================== 六、时间范围切换 ==================== */
  var rangeBtns = $$('.range-btn');
  var currentRange = 7;

  function applyRange(n) {
    currentRange = n;
  rangeBtns.forEach(function (btn) {
      btn.setAttribute('aria-pressed', Number(btn.getAttribute('data-range')) === n ? 'true' : 'false');
    });
    var curDays = dayData.slice(dayData.length - n);
    var prevDays = dayData.slice(dayData.length - 2 * n, dayData.length - n);
    var cur = aggregate(curDays);
    var prev = aggregate(prevDays);
    hideTip();
    renderKpis(cur, prev);
    renderTrend(curDays);
    renderChannels(cur);
    renderDonut(cur);
  }

  document.addEventListener('themechange', function () { applyRange(currentRange); });

  rangeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var n = Number(btn.getAttribute('data-range'));
      if (n !== currentRange) { applyRange(n); }
    });
  });

  /* ==================== 七、刷新（骨架屏） ==================== */
  var refreshBtn = byId('btn-refresh');
  var orderTable = document.querySelector('.table');
  var orderBody = byId('order-body');
  var tableFrame = byId('table-wrap') ? byId('table-wrap').parentElement : null;
  var tableHint = byId('table-hint');
  var originalRows = orderBody ? orderBody.innerHTML : '';
  var loading = false;

  function skeletonRows() {
    var cells = '';
    for (var c = 0; c < 6; c++) { cells += '<td><span class="sk"></span></td>'; }
    var rows = '';
    for (var r = 0; r < 5; r++) { rows += '<tr>' + cells + '</tr>'; }
    return rows;
  }

  if (refreshBtn && orderTable && orderBody) {
    refreshBtn.addEventListener('click', function () {
      if (loading) { return; }
      loading = true;
      refreshBtn.disabled = true;
      orderTable.setAttribute('aria-busy', 'true');
      orderBody.innerHTML = skeletonRows();
      window.setTimeout(function () {
        orderBody.innerHTML = originalRows;
        orderTable.setAttribute('aria-busy', 'false');
        refreshBtn.disabled = false;
        loading = false;
      }, 700);
    });
  }

  /* ==================== 八、表格横滑提示 ==================== */
  var tableWrap = byId('table-wrap');

  function updateTableHint() {
    if (!tableWrap || !tableFrame) { return; }
    var scrollable = tableWrap.scrollWidth > tableWrap.clientWidth + 1;
    tableFrame.classList.toggle('is-scrollable', scrollable);
    if (tableHint) { tableHint.hidden = !scrollable; }
    if (!scrollable) { tableFrame.classList.remove('is-end'); }
  }

  if (tableWrap && tableFrame) {
    tableWrap.addEventListener('scroll', function () {
      var atEnd = tableWrap.scrollLeft + tableWrap.clientWidth >= tableWrap.scrollWidth - 2;
      tableFrame.classList.toggle('is-end', atEnd);
    }, { passive: true });
  }

  /* ==================== 九、抽屉 ==================== */
  var menuBtn = byId('btn-menu');
  var scrim = byId('drawer-scrim');
  var sider = byId('sider');

  function isDrawerMode() { return window.innerWidth <= 1024; }
  function syncDrawerA11y() {
    if (!sider) { return; }
    var hidden = isDrawerMode() && !document.body.classList.contains('drawer-open');
    if (hidden) {
      sider.setAttribute('inert', '');
      sider.setAttribute('aria-hidden', 'true');
    } else {
      sider.removeAttribute('inert');
      sider.removeAttribute('aria-hidden');
    }
  }
  function setDrawer(open) {
    document.body.classList.toggle('drawer-open', open);
    if (menuBtn) { menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    if (scrim) { scrim.hidden = !open; }
    syncDrawerA11y();
  }
  syncDrawerA11y();

  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      setDrawer(menuBtn.getAttribute('aria-expanded') !== 'true');
    });
  }
  if (scrim) { scrim.addEventListener('click', function () { setDrawer(false); }); }
  if (sider) {
    sider.addEventListener('click', function (e) {
      if (e.target.closest('[data-pseudo]')) { setDrawer(false); }
    });
  }
  window.addEventListener('resize', function () {
    if (window.innerWidth > 1024) { setDrawer(false); }
    syncDrawerA11y();
  });

  /* ==================== 十、伪交互提示层 ==================== */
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
    if (modal && !modal.hidden) {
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
      return;
    }
    if (e.key === 'Escape') {
      if (chartTip && !chartTip.hidden) { e.preventDefault(); hideTip(); return; }
      if (document.body.classList.contains('drawer-open')) {
        e.preventDefault();
        setDrawer(false);
        if (menuBtn) { menuBtn.focus(); }
      }
    }
  });

  /* ==================== 启动 ==================== */
  applyRange(7);
  renderAlerts();
  updateTableHint();

  var resizeTicking = false;
  window.addEventListener('resize', function () {
    if (resizeTicking) { return; }
    resizeTicking = true;
    window.requestAnimationFrame(function () {
      resizeTicking = false;
      renderTrend(dayData.slice(dayData.length - currentRange));
      updateTableHint();
    });
  });
  window.addEventListener('load', function () {
    renderTrend(dayData.slice(dayData.length - currentRange));
    updateTableHint();
  });
})();
