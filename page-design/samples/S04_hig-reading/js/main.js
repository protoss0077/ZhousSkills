/* ==========================================================================
   S04 · hig-reading —— 客户健康度报告
   真实实现的交互：趋势周期切换（SVG 重绘）、展开全部服务记录、
                  页内锚点跳转（跳转后焦点交给目标区块）、伪交互提示层
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  function token(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  /* ---------------- 图表数据 ---------------- */
  var SERIES = {
    6: [
      { label: '6月',  v: 182 },
      { label: '7月',  v: 194 },
      { label: '8月',  v: 188 },
      { label: '9月',  v: 205 },
      { label: '10月', v: 212 },
      { label: '11月', v: 218 }
    ],
    12: [
      { label: '12月', v: 142 },
      { label: '1月',  v: 150 },
      { label: '2月',  v: 158 },
      { label: '3月',  v: 171 },
      { label: '4月',  v: 165 },
      { label: '5月',  v: 174 },
      { label: '6月',  v: 182 },
      { label: '7月',  v: 194 },
      { label: '8月',  v: 188 },
      { label: '9月',  v: 205 },
      { label: '10月', v: 212 },
      { label: '11月', v: 218 }
    ]
  };

  var THRESHOLD = 200;

  function niceStep(v) {
    if (v <= 0) { return 1; }
    var exp = Math.pow(10, Math.floor(Math.log10(v)));
    var f = v / exp;
    var nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return nice * exp;
  }
  var currentMonths = 6;

  var chartHost = $('#chart');

  function renderChart(months) {
    if (!chartHost) { return; }
    var data = SERIES[months] || SERIES[6];
    var vals = data.map(function (d) { return d.v; }).concat([THRESHOLD]);
    var lo = Math.min.apply(null, vals);
    var hi = Math.max.apply(null, vals);
    var pad = (hi - lo) * 0.15 || hi * 0.05;
    var step = niceStep((hi + pad - Math.max(0, lo - pad)) / 2);
    var Y_MAX = Math.ceil((hi + pad) / step) * step;
    var Y_MIN = Math.floor(Math.max(0, lo - pad) / step) * step;
    var width = Math.max(260, Math.round(chartHost.getBoundingClientRect().width - 32));
    var height = 240;
    var padL = 44;
    var padR = 8;
    var padT = 16;
    var padB = 28;
    var plotW = width - padL - padR;
    var plotH = height - padT - padB;

    var yOf = function (v) {
      return padT + plotH * (1 - (v - Y_MIN) / (Y_MAX - Y_MIN));
    };
    var xOf = function (i) {
      return data.length === 1 ? padL + plotW / 2 : padL + (plotW * i) / (data.length - 1);
    };

    var cGrid = token('--color-chart-grid');
    var cText2 = token('--color-text-2');
    var cAccent = token('--color-accent');
    var cText = token('--color-text');
    var out = [];
    // 显式给 width/height：只写 viewBox 会让 SVG 的固有宽度变成 445px（150px 高 × 比例），
    // 在 375 宽屏上把整页撑出横向滚动
    out.push('<svg width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height +
      '" role="img" ' +
      'aria-label="月活用户趋势：从 ' + data[0].v + ' 人上升到 ' + data[data.length - 1].v +
      ' 人，告警阈值为 ' + THRESHOLD + ' 人">');

    // 网格线 + Y 轴刻度（通-5：1/2/5×10ⁿ，带千分位，不强制 0 起点）
    for (var tick = Y_MIN; tick <= Y_MAX + 0.001; tick += step) {
      var y = yOf(tick).toFixed(1);
      out.push('<line x1="' + padL + '" y1="' + y + '" x2="' + (width - padR) + '" y2="' + y +
        '" stroke="' + cGrid + '" stroke-width="1"/>');
      out.push('<text x="' + (padL - 8) + '" y="' + (Number(y) + 4).toFixed(1) +
        '" text-anchor="end" font-size="11" fill="' + cText2 + '">' + Number(tick).toLocaleString('zh-CN') + '</text>');
    }

    // 告警阈值虚线
    var yThr = yOf(THRESHOLD);
    out.push('<line x1="' + padL + '" y1="' + yThr.toFixed(1) + '" x2="' + (width - padR) +
      '" y2="' + yThr.toFixed(1) + '" stroke="' + cText2 + '" stroke-width="1.5" stroke-dasharray="5 4"/>');
    out.push('<text x="' + (width - padR) + '" y="' + (yThr - 8).toFixed(1) +
      '" text-anchor="end" font-size="11" fill="' + cText2 + '">告警阈值 ' + THRESHOLD + '</text>');

    // 面积 + 折线
    var points = data.map(function (d, i) { return [xOf(i), yOf(d.v)]; });
    var linePath = points.map(function (p, i) {
      return (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    }).join(' ');
    var areaPath = linePath + ' L' + points[points.length - 1][0].toFixed(1) + ' ' + (height - padB) +
      ' L' + points[0][0].toFixed(1) + ' ' + (height - padB) + ' Z';

    out.push('<defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + cAccent + '" stop-opacity="0.18"/>' +
      '<stop offset="100%" stop-color="' + cAccent + '" stop-opacity="0"/>' +
      '</linearGradient></defs>');
    out.push('<path d="' + areaPath + '" fill="url(#areaFill)"/>');
    out.push('<path d="' + linePath + '" fill="none" stroke="' + cAccent + '" stroke-width="2.5" ' +
      'stroke-linecap="round" stroke-linejoin="round"/>');

    // 数据点
    points.forEach(function (p, i) {
      out.push('<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) +
        '" r="' + (i === points.length - 1 ? 4.5 : 3.5) + '" fill="' + cAccent + '"/>');
    });

    // 末点数值标注
    var last = points[points.length - 1];
    out.push('<text x="' + (last[0] - 8).toFixed(1) + '" y="' + (last[1] - 12).toFixed(1) +
      '" text-anchor="middle" font-size="12" font-weight="600" fill="' + cText + '">' +
      data[data.length - 1].v + '</text>');

    // X 轴标签（窄屏自动稀疏；首尾贴边对齐，避免「11月」被右边缘裁掉）
    var maxLabels = Math.max(3, Math.floor((width - 52) / 44));
    var labStep = Math.ceil(data.length / maxLabels);
    data.forEach(function (d, i) {
      if (i % labStep !== 0 && i !== data.length - 1) { return; }
      var anchor = i === 0 ? 'start' : (i === data.length - 1 ? 'end' : 'middle');
      out.push('<text x="' + xOf(i).toFixed(1) + '" y="' + (height - 8) +
        '" text-anchor="' + anchor + '" font-size="11" fill="' + cText2 + '">' + d.label + '</text>');
    });

    out.push('</svg>');
    chartHost.innerHTML = out.join('');
  }

  /* ---------------- 趋势周期切换 ---------------- */
  var rangeButtons = Array.prototype.slice.call(document.querySelectorAll('[data-range]'));

  document.addEventListener('themechange', function () { renderChart(currentMonths); });

  rangeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      currentMonths = Number(btn.getAttribute('data-range')) === 12 ? 12 : 6;
      rangeButtons.forEach(function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      renderChart(currentMonths);
    });
  });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () { renderChart(currentMonths); }, 150);
  });

  /* ---------------- 展开全部服务记录 ---------------- */
  var recordsBtn = $('#btn-records');
  var recordsMore = $('#records-more');

  if (recordsBtn && recordsMore) {
    var recordsLabel = recordsBtn.querySelector('[data-label]');
    recordsBtn.addEventListener('click', function () {
      var expanded = recordsBtn.getAttribute('aria-expanded') === 'true';
      var next = !expanded;
      recordsBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      recordsMore.hidden = !next;
      if (recordsLabel) { recordsLabel.textContent = next ? '收起服务记录' : '展开全部 12 条'; }
    });
  }

  /* ---------------- 伪交互提示层 ---------------- */
  var modal = $('#modal');
  var modalDesc = $('#modal-desc');
  var modalOk = $('#modal-ok');
  var lastFocus = null;

  function openModal(action, target) {
    lastFocus = document.activeElement;
    var label = target ? action + ' ' + target : action;
    modalDesc.textContent = '「' + label + '」需要接入真实业务逻辑，本样板仅演示界面与交互。';
    modal.hidden = false;
    modalOk.focus();
  }

  function closeModal() {
    if (modal.hidden) { return; }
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
    if (e.target.closest('[data-modal-close]')) {
      closeModal();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (modal.hidden) { return; }
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
    if (e.key === 'Tab') {
      var focusables = modal.querySelectorAll('button, [href], input, select, textarea');
      var list = Array.prototype.filter.call(focusables, function (node) {
        return !node.disabled && !node.closest('svg') && node.getClientRects().length > 0;
      });
      if (list.length === 0) { return; }
      var first = list[0];
      var last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* 页内锚点：scrollspy 高亮当前区块（.is-active + aria-current）。
     跳转后不再给整块加 tabindex/focus —— 那会让鼠标用户看到半个屏幕的蓝框；
     位置反馈交给高亮，不靠焦点框。 */
  (function syncStickyOffset() {
    var topbar = document.querySelector('.topbar');
    if (!topbar) { return; }
    var sync = function () { document.documentElement.style.setProperty('--sticky-offset', (topbar.offsetHeight + 9) + 'px'); };
    sync();
    window.addEventListener('resize', sync);
  })();

  (function initScrollSpy() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.rail__nav a'));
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
      // 刚点过锚点：先尊重点击意图，滚动停下后再交回滚动位置决定
      if (Date.now() < suppressUntil) { return; }
      var sticky = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sticky-offset'), 10);
      var offset = (sticky || 64) + 8;
      var pos = window.scrollY + offset;
      var current = null;
      targets.forEach(function (t) {
        var top = t.getBoundingClientRect().top + window.scrollY;
        if (top <= pos) { current = t; }
      });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = targets[targets.length - 1];
      }
      if (current) { setActive('#' + current.id); } else { links.forEach(function (a) { a.classList.remove('is-active'); a.removeAttribute('aria-current'); }); }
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

  /* ---------------- 启动 ---------------- */
  renderChart(currentMonths);
})();
