/* ==========================================================================
   S11 · m3-dashboard —— 运营概览（KPI + 图表 + 日志）
   真实实现的交互：指标切换、图例切换（本期 / 上期）、图表数据点提示、
                  日志级别筛选、刷新（骨架屏）、统一伪交互提示层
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
  function token(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function paintSvg(html) {
    var map = {
      '#cac4d0': token('--color-chart-grid'),
      '#49454f': token('--color-text-2'),
      '#79747e': token('--color-border-strong'),
      '#6750a4': token('--color-accent'),
      '#f7f2fa': token('--color-surface-2'),
      '#e7e0ec': token('--color-surface-3'),
      '#1c1b1f': token('--color-text'),
      '#303030': token('--color-border'),
      '#1f1f1f': token('--color-surface')
    };
    var keys = Object.keys(map).sort(function (a, b) { return b.length - a.length; });
    var re = new RegExp(keys.join('|'), 'gi');
    return html.replace(re, function (m) { return map[m.toLowerCase()] || m; });
  }
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var byId = function (id) { return document.getElementById(id); };

  /* ==================== 一、确定性数据（90 天） ==================== */
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = mulberry32(20261126);
  var DAYS = 90;
  var LAST_DAY = new Date(2026, 10, 25);

  function dayLabel(offsetFromEnd) {
    var d = new Date(LAST_DAY.getTime() - offsetFromEnd * 86400000);
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return m + '-' + day;
  }

  var dayData = [];
  for (var i = 0; i < DAYS; i++) {
    var active = Math.round(10800 + i * 6 + rand() * 620);
    var revenue = Math.round((118 + i * 0.32 + rand() * 9) * 10) / 10;
    var total = Math.round(372 + rand() * 24);
    var tasks = Math.round(total * (0.9 + rand() * 0.07));
    var resp = Math.round(190 + rand() * 62);
    dayData.push({
      date: dayLabel(DAYS - 1 - i),
      active: active,
      revenue: revenue,
      tasks: tasks,
      total: total,
      resp: resp
    });
  }

  function sliceLast(n, offset) {
    var end = dayData.length - (offset || 0);
    return dayData.slice(end - n, end);
  }
  function sumOf(days, key) {
    return days.reduce(function (acc, d) { return acc + d[key]; }, 0);
  }
  function round1(n) { return Math.round(n * 10) / 10; }

  /* ==================== 二、KPI ==================== */
  var METRICS = {
    active: { label: '活跃用户', unit: '人', field: 'active', decimals: 0 },
    revenue: { label: '收入', unit: '万元', field: 'revenue', decimals: 1 },
    tasks: { label: '任务量', unit: '单', field: 'tasks', decimals: 0 }
  };

  function pctDelta(cur, prev) {
    if (!prev) { return 0; }
    return round1(((cur - prev) / prev) * 100);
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

  var latest = dayData[dayData.length - 1];
  var yesterday = dayData[dayData.length - 2];
  var revenue30 = round1(sumOf(sliceLast(30), 'revenue'));
  var prevRevenue30 = round1(sumOf(sliceLast(30, 30), 'revenue'));
  var week = sliceLast(7);
  var prevWeek = sliceLast(7, 7);
  var rate7 = round1((sumOf(week, 'tasks') / sumOf(week, 'total')) * 100);
  var prevRate7 = round1((sumOf(prevWeek, 'tasks') / sumOf(prevWeek, 'total')) * 100);
  var resp7 = Math.round(
    week.reduce(function (acc, d) { return acc + d.resp * d.tasks; }, 0) / sumOf(week, 'tasks'));
  var prevResp7 = Math.round(
    prevWeek.reduce(function (acc, d) { return acc + d.resp * d.tasks; }, 0) / sumOf(prevWeek, 'tasks'));

  var kpiActive = byId('kpi-active');
  var kpiRevenue = byId('kpi-revenue');
  var kpiRate = byId('kpi-rate');
  var kpiResp = byId('kpi-resp');

  if (kpiActive) {
    kpiActive.textContent = latest.active.toLocaleString('zh-CN');
    kpiActive.setAttribute('data-value', String(latest.active));
    renderDelta(byId('kpi-active-delta'), pctDelta(latest.active, yesterday.active), '%', true);
  }
  if (kpiRevenue) {
    kpiRevenue.textContent = revenue30.toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    kpiRevenue.setAttribute('data-value', String(revenue30));
    renderDelta(byId('kpi-revenue-delta'), pctDelta(revenue30, prevRevenue30), '%', true);
  }
  if (kpiRate) {
    kpiRate.textContent = rate7.toFixed(1);
    kpiRate.setAttribute('data-value', String(rate7));
    renderDelta(byId('kpi-rate-delta'), round1(rate7 - prevRate7), ' 个百分点', true);
  }
  if (kpiResp) {
    kpiResp.textContent = String(resp7);
    kpiResp.setAttribute('data-value', String(resp7));
    renderDelta(byId('kpi-resp-delta'), pctDelta(resp7, prevResp7), '%', false);
  }

  /* ==================== 三、趋势图（指标切换 + 图例切换） ==================== */
  var trendSvg = byId('trend-chart');
  var chartWrap = byId('chart-wrap');
  var chartTip = byId('chart-tip');
  var trendHint = byId('trend-hint');
  var state = { metric: 'active', legend: { cur: true, prev: true } };

  function hideTip() { if (chartTip) { chartTip.hidden = true; } }

  function showTip(cx, cy, text) {
    if (!chartTip || !chartWrap) { return; }
    chartTip.textContent = text;
    chartTip.style.left = (16 + cx) + 'px';
    chartTip.style.top = (16 + cy - 8) + 'px';
    chartTip.hidden = false;
  }

  function niceStep(v) {
    if (v <= 0) { return 1; }
    var exp = Math.pow(10, Math.floor(Math.log10(v)));
    var f = v / exp;
    var nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return nice * exp;
  }

  function metricValue(d, metricKey) {
    var conf = METRICS[metricKey];
    return d[conf.field];
  }

  function renderTrend() {
    if (!trendSvg || !chartWrap) { return; }
    var metricKey = state.metric;
    var conf = METRICS[metricKey];
    var width = Math.max(300, chartWrap.clientWidth - 32);
    var height = 220;
    var padL = 52, padR = 12, padT = 16, padB = 26;
    var innerW = width - padL - padR;
    var innerH = height - padT - padB;

    var curDays = sliceLast(30);
    var prevDays = sliceLast(30, 30);
    var curVals = curDays.map(function (d) { return metricValue(d, metricKey); });
    var prevVals = prevDays.map(function (d) { return metricValue(d, metricKey); });
    var allVals = curVals.concat(prevVals);
    var lo = Math.min.apply(null, allVals);
    var hi = Math.max.apply(null, allVals);
    var pad = (hi - lo) * 0.15 || hi * 0.05;
    var step = niceStep((hi + pad - Math.max(0, lo - pad)) / 2);
    var yMax = Math.ceil((hi + pad) / step) * step;
    var yMin = Math.floor(Math.max(0, lo - pad) / step) * step;
    var n = curVals.length;

    trendSvg.setAttribute('width', String(width));
    trendSvg.setAttribute('height', String(height));
    trendSvg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    trendSvg.setAttribute('aria-label',
      conf.label + '趋势图，近 30 天，本期最高 ' +
      Math.max.apply(null, curVals).toFixed(conf.decimals) + ' ' + conf.unit);

    function px(i) { return padL + (innerW * i) / (n - 1); }
    function py(v) { return padT + innerH * (1 - (v - yMin) / (yMax - yMin)); }

    var parts = [];
    for (var gv = yMin; gv <= yMax + 1e-9; gv += step) {
      var gy = py(gv);
      parts.push('<line x1="' + padL + '" y1="' + gy + '" x2="' + (width - padR) +
        '" y2="' + gy + '" stroke="#cac4d0" stroke-width="1"/>');
      parts.push('<text x="' + (padL - 8) + '" y="' + (gy + 4) +
        '" fill="#49454f" font-size="11" text-anchor="end">' + Math.round(gv).toLocaleString('zh-CN') + '</text>');
    }

    function pathFor(vals) {
      var d = '';
      vals.forEach(function (v, i) { d += (i === 0 ? 'M' : 'L') + px(i).toFixed(1) + ' ' + py(v).toFixed(1) + ' '; });
      return d.trim();
    }

    // 上期（虚线）
    parts.push('<path data-series="prev" d="' + pathFor(prevVals) + '" fill="none" stroke="#79747e" ' +
      'stroke-width="2" stroke-dasharray="6 6" stroke-linejoin="round"' +
      (state.legend.prev ? '' : ' style="display:none"') + '/>');

    // 本期（实线 + 面积）
    var area = pathFor(curVals) + ' L' + px(n - 1).toFixed(1) + ' ' + (padT + innerH) +
      ' L' + px(0).toFixed(1) + ' ' + (padT + innerH) + ' Z';
    parts.push('<path data-series="cur-area" d="' + area + '" fill="#6750a4" fill-opacity="0.14"' +
      (state.legend.cur ? '' : ' style="display:none"') + '/>');
    parts.push('<path data-series="cur" d="' + pathFor(curVals) + '" fill="none" stroke="#6750a4" ' +
      'stroke-width="2.4" stroke-linejoin="round"' +
      (state.legend.cur ? '' : ' style="display:none"') + '/>');

    // 数据点（仅本期，可聚焦显示提示）
    curDays.forEach(function (d, i) {
      var value = metricValue(d, metricKey);
      var label = d.date + ' · ' + conf.label + ' ' + value.toFixed(conf.decimals) + ' ' + conf.unit;
      parts.push('<circle data-chart-point data-value="' + value + '" cx="' + px(i).toFixed(1) +
        '" cy="' + py(value).toFixed(1) + '" r="4" fill="#6750a4" stroke="#f7f2fa" stroke-width="2" ' +
        'tabindex="0" role="img" aria-label="' + label + '"' +
        (state.legend.cur ? '' : ' style="display:none"') + '/>');
    });

    var ticks = [0, Math.floor((n - 1) / 2), n - 1];
    ticks.forEach(function (ti, index) {
      var anchor = index === 0 ? 'start' : (index === ticks.length - 1 ? 'end' : 'middle');
      parts.push('<text x="' + px(ti).toFixed(1) + '" y="' + (height - 8) +
        '" fill="#49454f" font-size="11" text-anchor="' + anchor + '">' + curDays[ti].date + '</text>');
    });

    trendSvg.innerHTML = paintSvg(parts.join(''));
    if (trendHint) { trendHint.textContent = '近 30 天 · 单位：' + conf.unit; }
  }

  if (trendSvg) {
    trendSvg.addEventListener('pointerover', function (e) {
      var point = e.target.closest('[data-chart-point]');
      if (!point) { return; }
      showTip(Number(point.getAttribute('cx')), Number(point.getAttribute('cy')), point.getAttribute('aria-label'));
    });
    trendSvg.addEventListener('pointerout', function () { hideTip(); });
    trendSvg.addEventListener('focusin', function (e) {
      var point = e.target.closest('[data-chart-point]');
      if (!point) { return; }
      showTip(Number(point.getAttribute('cx')), Number(point.getAttribute('cy')), point.getAttribute('aria-label'));
    });
    trendSvg.addEventListener('focusout', function () { hideTip(); });
  }

  var metricChips = $$('[data-metric]');
  metricChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      state.metric = chip.getAttribute('data-metric');
      metricChips.forEach(function (other) {
        other.setAttribute('aria-pressed', other === chip ? 'true' : 'false');
      });
      hideTip();
      renderTrend();
    });
  });

  var legendBtns = $$('[data-legend]');
  legendBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-legend');
      state.legend[key] = !state.legend[key];
      btn.setAttribute('aria-pressed', state.legend[key] ? 'true' : 'false');
      hideTip();
      renderTrend();
    });
  });

  /* ==================== 四、任务完成率仪表 ==================== */
  function renderGauge(svg, rate, label) {
    if (!svg) { return; }
    var r = 46;
    var c = 2 * Math.PI * r;
    var len = c * Math.min(1, Math.max(0, rate / 100));
    svg.innerHTML = paintSvg(
      '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#e7e0ec" stroke-width="12"/>' +
      '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#6750a4" stroke-width="12" ' +
        'stroke-linecap="round" stroke-dasharray="' + len.toFixed(1) + ' ' + (c - len).toFixed(1) + '" ' +
        'transform="rotate(-90 60 60)"/>' +
      '<text x="60" y="60" text-anchor="middle" fill="#1c1b1f" font-size="20" font-weight="700">' +
        rate.toFixed(1) + '%</text>' +
      '<text x="60" y="78" text-anchor="middle" fill="#49454f" font-size="11">完成率</text>');
    svg.setAttribute('aria-label', label + '任务完成率 ' + rate.toFixed(1) + '%');
  }

  var monthDays = sliceLast(30);
  var quarterDays = sliceLast(90);
  var rateMonth = round1((sumOf(monthDays, 'tasks') / sumOf(monthDays, 'total')) * 100);
  var rateQuarter = round1((sumOf(quarterDays, 'tasks') / sumOf(quarterDays, 'total')) * 100);
  function renderGauges() {
    renderGauge(byId('gauge-week'), rate7, '本周');
    renderGauge(byId('gauge-month'), rateMonth, '本月');
    renderGauge(byId('gauge-quarter'), rateQuarter, '近 90 天');
  }
  renderGauges();
  document.addEventListener('themechange', function () { renderTrend(); renderGauges(); });

  /* ==================== 五、操作日志 ==================== */
  var LOGS = [
    { level: 'info', title: '沈知微 发布了「11 月经营周报」', meta: '工作区 / 经营分析', time: '19:42' },
    { level: 'warn', title: '数据源「订单库」同步延迟 4 分钟', meta: '系统监控', time: '19:35' },
    { level: 'info', title: '顾清和 更新了指标「有效订单」口径', meta: '指标中心', time: '19:18' },
    { level: 'error', title: '看板「渠道实时」查询失败（超时 30s）', meta: '数据服务', time: '18:56' },
    { level: 'info', title: '林一舟 导出了 11 月收入明细', meta: '数据导出', time: '18:40' },
    { level: 'warn', title: '近 1 小时错误率升至 1.6%', meta: '系统监控', time: '18:22' },
    { level: 'info', title: '沈知微 修改了任务「Q4 指标评审」截止时间', meta: '任务中心', time: '17:58' },
    { level: 'info', title: '系统自动归档 30 天前的临时看板', meta: '系统任务', time: '17:30' },
    { level: 'error', title: '导出任务 #7742 失败：文件超过 2GB', meta: '数据导出', time: '17:05' },
    { level: 'warn', title: '指标「支付成功率」环比下降 0.2 个百分点', meta: '指标告警', time: '16:48' }
  ];
  var LEVEL_LABEL = { info: '信息', warn: '警告', error: '错误' };

  var logList = byId('log-list');
  var logEmpty = byId('log-empty');
  var resultCount = byId('result-count');
  var statusSelect = byId('status');

  function renderLogs() {
    if (!logList) { return; }
    var level = statusSelect ? statusSelect.value : '';
    var items = LOGS.filter(function (item) { return !level || item.level === level; });
    var visible = items;
    logList.innerHTML = visible.map(function (item) {
      return '<li class="log-row">' +
        '<span class="tag tag--' + item.level + '">' + LEVEL_LABEL[item.level] + '</span>' +
        '<span><span class="log-row__title">' + item.title + '</span><br>' +
        '<span class="log-row__meta">' + item.meta + '</span></span>' +
        '<span class="log-row__time">' + item.time + '</span>' +
        '</li>';
    }).join('');
    if (resultCount) { resultCount.textContent = '共 ' + items.length + ' 条'; }
    if (logEmpty) { logEmpty.hidden = items.length !== 0; }
  }

  if (statusSelect) { statusSelect.addEventListener('change', renderLogs); }

  /* ==================== 六、刷新（骨架屏） ==================== */
  var refreshBtn = byId('btn-refresh');
  var taskTable = document.querySelector('.table');
  var taskBody = byId('task-body');
  var tableFrame = byId('table-wrap') ? byId('table-wrap').parentElement : null;
  var tableHint = byId('table-hint');
  var originalRows = taskBody ? taskBody.innerHTML : '';
  var loading = false;

  function skeletonRows() {
    var cells = '';
    for (var c = 0; c < 4; c++) { cells += '<td><span class="sk"></span></td>'; }
    var rows = '';
    for (var r = 0; r < 4; r++) { rows += '<tr>' + cells + '</tr>'; }
    return rows;
  }

  if (refreshBtn && taskTable && taskBody) {
    refreshBtn.addEventListener('click', function () {
      if (loading) { return; }
      loading = true;
      refreshBtn.disabled = true;
      taskTable.setAttribute('aria-busy', 'true');
      taskBody.innerHTML = skeletonRows();
      window.setTimeout(function () {
        taskBody.innerHTML = originalRows;
        taskTable.setAttribute('aria-busy', 'false');
        refreshBtn.disabled = false;
        loading = false;
      }, 700);
    });
  }

  /* ==================== 七、表格横滑提示 ==================== */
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

  /* ==================== 八、伪交互提示层 ==================== */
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
    if (e.key === 'Escape' && chartTip && !chartTip.hidden) { hideTip(); }
  });

  /* ==================== 启动 ==================== */
  renderTrend();
  renderLogs();
  updateTableHint();

  var resizeTicking = false;
  window.addEventListener('resize', function () {
    if (resizeTicking) { return; }
    resizeTicking = true;
    window.requestAnimationFrame(function () {
      resizeTicking = false;
      renderTrend();
      updateTableHint();
    });
  });
  window.addEventListener('load', function () {
    renderTrend();
    updateTableHint();
  });
})();
