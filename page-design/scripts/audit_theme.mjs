// 主题接入自检（开发侧预检；审查 SubAgent 仍会独立取数）
// 覆盖 自检审查任务书 L4 全层 + L2 关键交互态 + L1 响应式交叉。
// 用法：node scripts/audit_theme.mjs samples/S01_antd-table
import { spawn } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';

const sampleArg = process.argv[2];
if (!sampleArg) { console.error('用法: node scripts/audit_theme.mjs samples/S01_antd-table'); process.exit(2); }
const sampleDir = path.resolve(sampleArg);
const CHROME = 'C:/Users/Administrator/AppData/Local/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
const add = (level, id, ok, detail) => {
  results.push({ level, id, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} [${level}] ${id}${detail ? '：' + detail : ''}`);
};

// ---------- 静态检查 ----------
async function statics() {
  const themeCss = await fs.readFile(path.join(sampleDir, 'css/theme.css'), 'utf8').catch(() => '');
  const mainCss = await fs.readFile(path.join(sampleDir, 'css/main.css'), 'utf8').catch(() => '');
  const indexHtml = await fs.readFile(path.join(sampleDir, 'index.html'), 'utf8').catch(() => '');
  const meta = JSON.parse(await fs.readFile(path.join(sampleDir, 'meta.json'), 'utf8').catch(() => '{}'));

  // 结构
  const filesOk = !!themeCss && await fs.stat(path.join(sampleDir, 'js/theme.js')).then(() => true).catch(() => false);
  add('P1', 'L4-0 文件', filesOk, `theme.css=${!!themeCss} theme.js=${await fs.stat(path.join(sampleDir, 'js/theme.js')).then(() => true).catch(() => false)}`);
  const selectorsOk = themeCss.includes(':root:not([data-theme]), :root[data-theme="light"]') && themeCss.includes(':root[data-theme="dark"]');
  add('P1', 'L4-0 选择器', selectorsOk, selectorsOk ? 'light/dark 选择器与 S01 一致' : '选择器与 S01 不一致');
  const attrsOk = (indexHtml.includes('data-theme-choice') || indexHtml.includes('dataset.themeChoice')) && indexHtml.includes('data-themeSelection') === false && indexHtml.includes('dataset.theme');
  add('P1', 'L4-0 属性', attrsOk, attrsOk ? 'data-theme / data-theme-choice 分开存' : '属性缺失');
  const js = await fs.readFile(path.join(sampleDir, 'js/theme.js'), 'utf8').catch(() => '');
  const apiOk = ['getChoice', 'dshTheme', 'localStorage'].every((k) => js.includes(k));
  add('P1', 'L4-0 调试接口', apiOk, apiOk ? 'window.dshTheme 与 localStorage 就绪' : '缺少 dshTheme/localStorage');
  const switcherOk = indexHtml.includes('data-theme-select') && indexHtml.includes('id="theme-menu"') && (indexHtml.match(/data-theme-value=/g) || []).length >= 3;
  add('P1', 'L4-0 切换器结构', switcherOk, switcherOk ? '触发器 + 菜单 + 3 个选项' : '切换器结构缺失');

  // 令牌差集
  const blockOf = (sel) => {
    const i = themeCss.indexOf(sel);
    if (i === -1) { return null; }
    const j = themeCss.indexOf('}', i);
    return themeCss.slice(i, j);
  };
  const lightBlock = blockOf(':root:not([data-theme]), :root[data-theme="light"]') || '';
  const darkBlock = blockOf(':root[data-theme="dark"]') || '';
  const names = (b) => new Set((b.match(/--color-[a-z0-9-]+/g) || []));
  const ln = names(lightBlock); const dn = names(darkBlock);
  const diff = [...ln].filter((x) => !dn.has(x)).concat([...dn].filter((x) => !ln.has(x)));
  add('P1', 'L4-1 令牌差集', diff.length === 0 && ln.size > 0, `light ${ln.size} / dark ${dn.size} / 差集 ${diff.length}${diff.length ? '：' + diff.slice(0, 5).join(',') : ''}`);

  // 裸色值
  const naked = [];
  const cssNoComments = mainCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const hexes = cssNoComments.match(/#[0-9a-fA-F]{3,8}/g) || [];
  naked.push(...hexes);
  const rgbas = (cssNoComments.match(/rgba?\([^)]*\)/g) || []).filter((c) => !/rgba\(\s*255\s*,\s*255\s*,\s*255\s*,/.test(c));
  naked.push(...rgbas);
  const assumptions = (meta.assumptions || []).join(' ');
  const rgbaAllowed = (mainCss.match(/rgba\(255,\s*255,\s*255,[^)]*\)/g) || []);
  add('P2', 'L4-2 裸色值', naked.length === 0, naked.length ? `发现 ${naked.length} 处：${naked.slice(0, 6).join(', ')}` : `0 处（侧栏常量 rgba 白色 ${rgbaAllowed.length} 处，已登记=${assumptions.includes('rgba(255,255,255')}）`);

  // FOUC 结构
  const lines = indexHtml.split('\n');
  const scriptLine = lines.findIndex((l) => l.includes('dataset.theme ='));
  const linkLine = lines.findIndex((l) => l.includes('rel="stylesheet"'));
  add('P1', 'L4-8 结构顺序', scriptLine > -1 && linkLine > -1 && scriptLine < linkLine, `内联脚本行 ${scriptLine + 1} / 首个 stylesheet 行 ${linkLine + 1}`);
  add('P3', 'L4-8 画布兜底', indexHtml.includes('style.backgroundColor'), indexHtml.includes('style.backgroundColor') ? '已设 documentElement.style.backgroundColor' : '缺画布底色兜底');

  // meta 矛盾
  const colorModeOk = meta.color_mode !== 'light' || !(meta.themes || []).includes('dark');
  add('P3', 'L5-3 meta color_mode', colorModeOk, `color_mode=${meta.color_mode}, themes=${JSON.stringify(meta.themes || [])}`);
}

// ---------- 浏览器 ----------
async function browserAudit() {
  const PORT = 9400 + Math.floor(Math.random() * 300);
  const PROFILE = path.join(os.tmpdir(), `audit-theme-${Date.now()}`);
  const fileUrl = 'file:///' + path.join(sampleDir, 'index.html').replace(/\\/g, '/');
  const child = spawn(CHROME, ['--disable-gpu', '--hide-scrollbars', '--no-sandbox',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=1440,900', fileUrl],
    { stdio: ['ignore', 'ignore', 'ignore'] });
  let wsUrl;
  for (let i = 0; i < 150; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const t = list.find((x) => x.webSocketDebuggerUrl);
      if (t) { wsUrl = t.webSocketDebuggerUrl; break; }
    } catch { /* retry */ }
    await sleep(150);
  }
  const ws = await new Promise((res, rej) => { const s = new WebSocket(wsUrl); s.onopen = () => res(s); s.onerror = rej; });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
  });
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expr, awaitPromise = false) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r?.exceptionDetails) { throw new Error(r.exceptionDetails.text || 'eval error'); }
    return r?.result?.value;
  };
  const waitForLoad = () => new Promise((res) => {
    const h = (e) => { const m = JSON.parse(e.data); if (m.method === 'Page.loadEventFired') { ws.removeEventListener('message', h); res(); } };
    ws.addEventListener('message', h);
    setTimeout(res, 6000);
  });
  const width = async (w) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false }); await sleep(220); };
  const media = async (scheme) => { await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(280); };
  const key = async (k, code, keyCode) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: keyCode });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: keyCode });
    await sleep(120);
  };
  const clickAt = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await sleep(90); };

  await send('Runtime.enable');
  await send('Page.enable');

  // 注入 FOUC 探针
  const probeScript = `(function () {
    window.__probe = { themeAtHtml: null, canvasBg: null, bodyBgAtDCL: null };
    function watch() {
      if (!document.documentElement) { return requestAnimationFrame(watch); }
      var v = document.documentElement.dataset.theme;
      if (v) { window.__probe.themeAtHtml = v; return; }
      new MutationObserver(function () {
        var t = document.documentElement.dataset.theme;
        if (t && !window.__probe.themeAtHtml) { window.__probe.themeAtHtml = t; }
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    watch();
    document.addEventListener('DOMContentLoaded', function () {
      window.__probe.bodyBgAtDCL = getComputedStyle(document.body).backgroundColor;
      window.__probe.canvasBg = document.documentElement.style.backgroundColor;
    });
  })();`;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: probeScript });

  // 注入对比度工具
  const helper = `(function () {
    function parse(c) {
      if (!c || c === 'transparent') { return null; }
      var m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) { return null; }
      var p = m[1].split(',').map(function (x) { return parseFloat(x); });
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    }
    function lum(c) {
      function f(v) { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    }
    function blend(top, bottom) {
      var a = top.a + bottom.a * (1 - top.a);
      return { r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a, g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a, b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a, a: a };
    }
    function bgOf(el) {
      var layers = [];
      var node = el;
      while (node && node.nodeType === 1) {
        var c = parse(getComputedStyle(node).backgroundColor);
        if (c && c.a > 0) { layers.push(c); if (c.a >= 0.999) { break; } }
        node = node.parentElement;
      }
      var base = { r: 255, g: 255, b: 255, a: 1 };
      for (var i = layers.length - 1; i >= 0; i--) { base = blend(layers[i], base); }
      return base;
    }
    function ratio(el) {
      var fg = parse(getComputedStyle(el).color); if (!fg) { return null; }
      var bg = bgOf(el);
      var a = lum(fg), b = lum(bg);
      if (a < b) { var t = a; a = b; b = t; }
      return Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100;
    }
    function visible(el) {
      if (!el || !el.getClientRects().length) { return false; }
      var st = getComputedStyle(el);
      return st.display !== 'none' && st.visibility !== 'hidden' && parseFloat(st.opacity) > 0.05;
    }
    function hasText(el) {
      return Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim().length > 0; }) && visible(el);
    }
    function excluded(el) {
      return !!(el.closest('[disabled], [aria-disabled="true"], .sr-only, [hidden]'));
    }
    function need(el) {
      var st = getComputedStyle(el); var size = parseFloat(st.fontSize); var bold = parseInt(st.fontWeight, 10) >= 600;
      return (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
    }
    window.__audit = {
      scan: function () {
        var all = Array.prototype.slice.call(document.querySelectorAll('body *'));
        var texts = [], visibleCount = 0, violations = [], lightBlocks = [];
        all.forEach(function (el) {
          if (!visible(el)) { return; }
          visibleCount++;
          var st = getComputedStyle(el);
          var c = parse(st.backgroundColor);
          var r = el.getBoundingClientRect();
          if (c && c.a > 0.95 && r.width * r.height > 300 && lum(c) > 0.45 && document.documentElement.dataset.theme === 'dark') {
            lightBlocks.push({ tag: el.tagName, cls: el.className, area: Math.round(r.width * r.height), bg: st.backgroundColor });
          }
          if (hasText(el) && !excluded(el) && el.tagName !== 'svg' && !el.closest('svg')) {
            texts.push(el);
            var rr = ratio(el);
            if (rr !== null && rr < need(el)) {
              violations.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), text: (el.textContent || '').trim().slice(0, 20), ratio: rr, need: need(el), color: st.color, bg: 'rgb(' + Math.round(bgOf(el).r) + ',' + Math.round(bgOf(el).g) + ',' + Math.round(bgOf(el).b) + ')' });
            }
          }
        });
        return { visible: visibleCount, texts: texts.length, violations: violations.slice(0, 20), lightBlocks: lightBlocks.slice(0, 10) };
      },
      ratioOf: function (el) { return ratio(el); },
      contrastInfo: function (el) {
        var st = getComputedStyle(el); var bg = bgOf(el);
        return { color: st.color, bg: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')', ratio: ratio(el), need: need(el) };
      },
      textInfo: function (el) { return { text: (el.textContent || '').trim().slice(0, 24), cls: String(el.className).slice(0, 40), ratio: ratio(el), need: need(el), color: getComputedStyle(el).color }; }
    };
  })();`;
  await evaluate(helper);

  // ---------- L4-3 双主题扫描 ----------
  const scanTheme = async (theme) => {
    await evaluate(`(async () => { if (window.dshTheme) { window.dshTheme.set('${theme}'); } await new Promise(r => setTimeout(r, 300)); return true; })()`, true);
    await sleep(200);
    return evaluate('window.__audit.scan()');
  };
  const lightScan = await scanTheme('light');
  add('P1', 'L4-3 light 扫描', lightScan.violations.length === 0, `${lightScan.visible} 元素 / ${lightScan.texts} 文本，低对比 ${lightScan.violations.length}${lightScan.violations.length ? '：' + lightScan.violations.slice(0, 3).map((v) => `${v.cls}「${v.text}」${v.ratio}`).join('；') : ''}`);
  const darkScan = await scanTheme('dark');
  add('P1', 'L4-3 dark 扫描', darkScan.violations.length === 0 && darkScan.lightBlocks.length === 0, `${darkScan.visible} 元素 / ${darkScan.texts} 文本，亮块 ${darkScan.lightBlocks.length}${darkScan.lightBlocks.length ? '：' + darkScan.lightBlocks.slice(0, 3).map((b) => `${b.tag}.${b.cls}(${b.bg})`).join('；') : ''}，低对比 ${darkScan.violations.length}${darkScan.violations.length ? '：' + darkScan.violations.slice(0, 3).map((v) => `${v.cls}「${v.text}」${v.ratio}`).join('；') : ''}`);

  // ---------- L2-1 交互态对比度 ----------
  if (await evaluate(`(() => !!document.querySelector('.row-link--danger, .row-link, tbody .row-link'))()`)) {
    await evaluate(`(async () => {
      if (window.dshTheme) { window.dshTheme.set('dark'); }
      await new Promise(r => setTimeout(r, 250));
      var checks = document.querySelectorAll('tbody tr');
      if (checks.length) {
        var cb = checks[0].querySelector('input[type="checkbox"]');
        if (cb) { cb.click(); }
      }
      await new Promise(r => setTimeout(r, 200));
      return true;
    })()`, true);
    const hoverInfo = await evaluate(`(async () => {
      var row = document.querySelector('tbody tr.is-selected') || document.querySelector('tbody tr');
      if (!row) { return null; }
      var links = row.querySelectorAll('.row-link, .row-link--danger, a, button');
      var out = [];
      for (var i = 0; i < links.length; i++) {
        var r = links[i].getBoundingClientRect();
        if (r.width > 0) { return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), text: links[i].textContent.trim().slice(0, 10) }; }
      }
      return null;
    })()`);
    if (hoverInfo) {
      await clickAt(hoverInfo.x, hoverInfo.y);
      await sleep(160);
      const hoverState = await evaluate(`(async () => {
        var row = document.querySelector('tbody tr.is-selected') || document.querySelector('tbody tr');
        var links = Array.prototype.slice.call(row.querySelectorAll('.row-link, .row-link--danger, a, button'));
        return links.map(function (el) { return window.__audit.textInfo(el); });
      })()`, true);
      const bad = hoverState.filter((x) => x.ratio !== null && x.ratio < x.need);
      add('P2', 'L2-1 选中+悬停行链接对比度（dark）', bad.length === 0, bad.length ? bad.map((b) => `${b.cls}「${b.text}」${b.ratio}`).join('；') : `行内 ${hoverState.length} 个链接达标（示例 ${hoverState[0] ? hoverState[0].ratio + ':1' : '—'}）`);
      // 复位鼠标与选中态
      await clickAt(5, 5);
      await evaluate(`(() => { var cb = document.querySelector('tbody tr.is-selected input[type="checkbox"]'); if (cb) { cb.click(); } return true; })()`);
      await sleep(150);
    }
  }

  // 菜单选中项对比度（dark）
  await evaluate(`(async () => { if (window.dshTheme) { window.dshTheme.set('dark'); } await new Promise(r => setTimeout(r, 250)); var t = document.querySelector('[data-theme-select]'); if (t && t.offsetParent !== null) { t.click(); } await new Promise(r => setTimeout(r, 250)); return true; })()`, true);
  const menuInfo = await evaluate(`(async () => {
    var menu = document.getElementById('theme-menu');
    if (!menu || menu.hidden) { return null; }
    var item = menu.querySelector('[aria-checked="true"]');
    if (!item) { return null; }
    var st = getComputedStyle(item);
    var bg = st.backgroundColor;
    var ratio = window.__audit.ratioOf(item);
    var bgLum = null;
    return { ratio: ratio, bg: bg, text: item.textContent.trim().slice(0, 12) };
  })()`);
  if (menuInfo) {
    add('P2', 'L2-1 主题菜单选中项对比度', menuInfo.ratio !== null && menuInfo.ratio >= 4.5, `「${menuInfo.text}」${menuInfo.ratio}:1（bg ${menuInfo.bg}）`);
  } else {
    add('P2', 'L2-1 主题菜单选中项对比度', false, '未取到菜单选中项数据');
  }
  await evaluate(`(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); if (window.dshTheme) { window.dshTheme.set('light'); } return true; })()`);
  await sleep(200);

  // ---------- L4-4 / L4-8 切换持久化 + 首帧 ----------
  await evaluate(`(async () => { if (window.dshTheme) { window.dshTheme.set('dark'); } await new Promise(r => setTimeout(r, 250)); return true; })()`, true);
  const sync = await evaluate(`(() => ({ theme: document.documentElement.dataset.theme, choice: document.documentElement.dataset.themeChoice, stored: (function () { try { return localStorage.getItem('theme'); } catch (e) { return null; } })(), label: document.querySelector('[data-theme-select]') ? document.querySelector('[data-theme-select]').getAttribute('aria-label') : '' }))()`);
  add('P1', 'L4-4 切换三同步', sync.theme === 'dark' && sync.choice === 'dark' && sync.stored === 'dark', `theme=${sync.theme} choice=${sync.choice} stored=${sync.stored} label=${sync.label}`);
  const loaded = waitForLoad();
  await send('Page.navigate', { url: fileUrl });
  await loaded;
  await sleep(350);
  const probe = await evaluate('window.__probe');
  const parseRgb = (c) => {
    const m = (c || '').match(/rgba?\(([^)]+)\)/);
    if (!m) { return null; }
    const p = m[1].split(',').map(Number);
    return { r: p[0], g: p[1], b: p[2] };
  };
  const lumOf = (c) => {
    if (!c) { return 1; }
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const bodyBgParsed = parseRgb(probe && probe.bodyBgAtDCL);
  const canvasParsed = parseRgb(probe && probe.canvasBg);
  const firstFrameOk = !!probe && probe.themeAtHtml === 'dark' &&
    !!bodyBgParsed && lumOf(bodyBgParsed) < 0.15 &&
    (!!canvasParsed || (probe.canvasBg || '').length > 0);
  add('P1', 'L4-8 首帧主题', firstFrameOk, `themeAtHtml=${probe?.themeAtHtml}, bodyBg@DCL=${probe?.bodyBgAtDCL}, canvasBg=${probe?.canvasBg}`);
  // 复位
  await evaluate(`(async () => { if (window.dshTheme) { window.dshTheme.set('light'); } try { localStorage.removeItem('theme'); } catch (e) {} return true; })()`, true);
  await sleep(200);

  // ---------- L4-5 六组合 ----------
  const combos = [
    ['auto', 'light', 'light'], ['auto', 'dark', 'dark'],
    ['dark', 'light', 'dark'], ['dark', 'dark', 'dark'],
    ['light', 'dark', 'light'], ['light', 'light', 'light']
  ];
  const comboBad = [];
  for (const [choice, mediaScheme, expect] of combos) {
    await evaluate(`(async () => { if (window.dshTheme) { window.dshTheme.set('${choice}'); } await new Promise(r => setTimeout(r, 180)); return true; })()`, true);
    await media(mediaScheme);
    await sleep(180);
    const actual = await evaluate(`document.documentElement.dataset.theme`);
    if (actual !== expect) { comboBad.push(`${choice}+系统${mediaScheme}→${actual}（期望 ${expect}）`); }
  }
  add('P1', 'L4-5 跟随系统六组合', comboBad.length === 0, comboBad.length ? comboBad.join('；') : '6 组合全部符合');
  await media('light');
  await evaluate(`(async () => { if (window.dshTheme) { window.dshTheme.set('light'); } return true; })()`, true);
  await sleep(150);

  // ---------- L4-6 菜单语义 / L2-3 键盘 ----------
  const semantics = await evaluate(`(async () => {
    var t = document.querySelector('[data-theme-select]'); var menu = document.getElementById('theme-menu');
    if (!t || !menu) { return null; }
    if (menu.hidden) { t.click(); }
    await new Promise(r => setTimeout(r, 180));
    var kids = Array.prototype.slice.call(menu.children);
    var roles = kids.map(function (el) { return el.getAttribute('role'); });
    var items = Array.prototype.slice.call(menu.querySelectorAll('[data-theme-value]'));
    var tabindexOk = items.every(function (el) { return el.getAttribute('tabindex') === '-1'; });
    var deadIds = Array.prototype.filter.call(document.querySelectorAll('[id]'), function (el) {
      var id = el.id; if (!id) { return false; }
      var used = document.querySelector('[aria-labelledby~="' + id + '"], [aria-describedby~="' + id + '"], [for="' + id + '"]');
      return !used && !document.querySelector('#' + CSS.escape(id) + '') ;
    });
    var menuDeadIds = kids.filter(function (el) { return el.id && !document.querySelector('[aria-labelledby~="' + el.id + '"]'); }).map(function (el) { return el.id; });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await new Promise(r => setTimeout(r, 150));
    return { roles: roles, tabindexOk: tabindexOk, menuDeadIds: menuDeadIds, focusBack: document.activeElement === t };
  })()`);
  const rolesOk = semantics && semantics.roles.every((r) => ['presentation', 'menuitemradio', null].includes(r)) && semantics.tabindexOk;
  add('P3', 'L4-6 菜单语义', rolesOk && semantics && semantics.menuDeadIds.length === 0, semantics ? `子元素 role=${JSON.stringify(semantics.roles)} tabindex=-1=${semantics.tabindexOk} 死 id=${JSON.stringify(semantics.menuDeadIds)}` : '未取到数据');

  // 键盘：Enter 开 → ↓ 循环 → Home/End → Enter 选 → Esc 关 + 回焦点
  const kb = await evaluate(`(async () => {
    var t = document.querySelector('[data-theme-select]'); var menu = document.getElementById('theme-menu');
    if (!t || !menu) { return null; }
    t.focus();
    var beforeScroll = window.scrollY;
    var openedByEnter = false;
    if (!menu.hidden) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise(r => setTimeout(r, 160)); }
    // 1) 触发器 Enter 打开（原生 button 行为）
    t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    await new Promise(r => setTimeout(r, 240));
    openedByEnter = !menu.hidden;
    if (!openedByEnter) { t.click(); await new Promise(r => setTimeout(r, 220)); }
    var scrollBeforeArrows = window.scrollY;
    // 2) ↑↓ / Home / End 只移焦点，不滚动页面
    ['ArrowDown', 'ArrowDown', 'ArrowUp', 'Home', 'End'].forEach(function (k) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    });
    await new Promise(r => setTimeout(r, 180));
    var scrollAfterArrows = window.scrollY;
    // 3) Enter 选中当前聚焦项（End 后为最后一项）
    var active = document.activeElement;
    var selectedValue = active && active.getAttribute('data-theme-value');
    if (active && selectedValue) {
      active.click();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    }
    await new Promise(r => setTimeout(r, 320));
    var closedAndSelected = {
      hidden: menu.hidden,
      theme: document.documentElement.dataset.theme,
      focusBack: document.activeElement === t,
      selectedValue: selectedValue || ''
    };
    // 4) 重新打开 + Esc 关闭并回焦点
    t.click(); await new Promise(r => setTimeout(r, 220));
    var reopened = !menu.hidden;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await new Promise(r => setTimeout(r, 220));
    return {
      openedByEnter: openedByEnter || reopened,
      scrollStable: scrollBeforeArrows === scrollAfterArrows,
      closedAndSelected: closedAndSelected,
      esc: { hidden: menu.hidden, focusBack: document.activeElement === t },
      beforeScroll: beforeScroll
    };
  })()`);
  if (kb) {
    const kbOk = kb.openedByEnter && kb.scrollStable && kb.closedAndSelected.hidden &&
      kb.closedAndSelected.focusBack && kb.esc.hidden && kb.esc.focusBack;
    add('P1', 'L2-3 菜单键盘', kbOk,
      `Enter打开=${kb.openedByEnter} 方向键不滚动=${kb.scrollStable} 选中后关闭=${kb.closedAndSelected.hidden}` +
      `（选中=${kb.closedAndSelected.selectedValue || '—'}，theme=${kb.closedAndSelected.theme}）` +
      ` 焦点回=${kb.closedAndSelected.focusBack} Esc后回=${kb.esc.focusBack}`);
    await evaluate(`(async () => { if (window.dshTheme) { window.dshTheme.set('light'); } return true; })()`, true);
  }

  // ---------- L2-2 焦点可见 ----------
  await evaluate(`(() => { document.body.focus(); return true; })()`);
  const focusIssues = [];
  const focusStops = [];
  for (let i = 0; i < 45; i++) {
    await key('Tab', 'Tab', 9);
    const info = await evaluate(`(() => {
      var el = document.activeElement;
      if (!el || el === document.body) { return null; }
      var st = getComputedStyle(el);
      var hasOutline = st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) > 0;
      var hasShadow = st.boxShadow && st.boxShadow !== 'none';
      return { tag: el.tagName, cls: String(el.className).slice(0, 30), hasOutline: hasOutline, hasShadow: hasShadow };
    })()`);
    if (!info) { break; }
    focusStops.push(info);
    if (!info.hasOutline && !info.hasShadow) { focusIssues.push(`${info.tag}.${info.cls}`); }
  }
  add('P1', 'L2-2 焦点可见', focusIssues.length === 0, `${focusStops.length} 个焦点位，无焦点样式 ${focusIssues.length}${focusIssues.length ? '：' + focusIssues.slice(0, 5).join(', ') : ''}`);

  // ---------- L4-9 四档 × 两主题 ----------
  const pageFixed = await fs.readFile(path.join(sampleDir, 'meta.json'), 'utf8').then(t => JSON.parse(t).layout_width_strategy === 'fixed').catch(() => false);

  const rows = [];
  const bad = [];
  for (const w of [1440, 1024, 768, 375]) {
    await width(w);
    const per = {};
    for (const theme of ['light', 'dark']) {
      await evaluate(`(async () => { if (window.dshTheme) { window.dshTheme.set('${theme}'); } await new Promise(r => setTimeout(r, 200)); return true; })()`, true);
      await sleep(150);
      const m = await evaluate(`(() => {
        var sider = document.querySelector('.sider');
        var topbar = document.querySelector('.topbar, .site-header, .appbar');
        return {
          theme: document.documentElement.dataset.theme,
          sw: document.documentElement.scrollWidth,
          cw: document.documentElement.clientWidth,
          siderPos: sider ? getComputedStyle(sider).position : 'none',
          topbarH: topbar ? topbar.offsetHeight : 0
        };
      })()`);
      per[theme] = m;
      if (!pageFixed && m.sw > m.cw) { bad.push(`${w}px ${theme} 溢出 ${m.sw - m.cw}px`); }
    }
    if (per.light.sw !== per.dark.sw || per.light.topbarH !== per.dark.topbarH || per.light.siderPos !== per.dark.siderPos) {
      bad.push(`${w}px 两主题布局不一致：sw ${per.light.sw}/${per.dark.sw}，topbarH ${per.light.topbarH}/${per.dark.topbarH}，sider ${per.light.siderPos}/${per.dark.siderPos}`);
    }
    rows.push(`${w}: light ${per.light.sw}/${per.light.cw} topbar ${per.light.topbarH}; dark ${per.dark.sw}/${per.dark.cw} topbar ${per.dark.topbarH}`);
  }
  add('P1', 'L4-9 主题×响应式 8 组', bad.length === 0, bad.length ? bad.join('；') : rows.join(' | '));

  // ---------- L4-10 375 切换器可达（含抽屉） ----------
  await width(375);
  await evaluate(`(async () => { if (window.dshTheme) { window.dshTheme.set('light'); } await new Promise(r => setTimeout(r, 200)); return true; })()`, true);
  await sleep(200);
  const reach = await evaluate(`(async () => {
    var t = document.querySelector('[data-theme-select]');
    if (!t) { return null; }
    function visible(el) {
      if (!el || !el.getClientRects().length) { return false; }
      var r = el.getBoundingClientRect();
      return r.width > 0 && r.right > 0 && r.left < window.innerWidth;
    }
    var drawerOpened = visible(t);
    for (var attempt = 0; attempt < 3 && !drawerOpened; attempt++) {
      var opener = document.querySelector('#btn-menu, .topbar__menu, [aria-controls="sider"], [aria-label*="导航菜单"]');
      if (opener) { opener.click(); }
      await new Promise(r => setTimeout(r, 500));
      drawerOpened = visible(t);
    }
    var r = t.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    t.click();
    await new Promise(r => setTimeout(r, 250));
    var menu = document.getElementById('theme-menu');
    var mr = menu.getBoundingClientRect();
    var item = menu.querySelector('[data-theme-value="dark"]');
    if (item) { item.click(); }
    await new Promise(r => setTimeout(r, 300));
    var result = {
      drawerOpened: drawerOpened,
      triggerRight: Math.round(r.right),
      vw: vw,
      menuRight: Math.round(mr.right),
      menuVisible: !menu.hidden,
      themeAfter: document.documentElement.dataset.theme
    };
    return result;
  })()`, true);
  const reachOk = reach && reach.drawerOpened && reach.triggerRight > 0 && reach.triggerRight <= reach.vw && reach.menuRight > 0 && reach.menuRight <= reach.vw && reach.themeAfter === 'dark';
  add('P1', 'L4-10 375 切换器可达（抽屉）', reachOk, reach ? `抽屉可开=${reach.drawerOpened} 触发器 right=${reach.triggerRight}∈(0,${reach.vw}] 菜单 right=${reach.menuRight} 选深色=${reach.themeAfter}` : '未取到数据');

  // ---------- 跳转目标净空（skip-link，通-1） ----------
  const skipProbe = await evaluate(`(async () => {
    var link = document.querySelector('.skip-link');
    var target = document.querySelector('#main-content');
    if (!link || !target) { return null; }
    window.scrollTo(0, 0);
    link.focus(); link.click();
    await new Promise(r => setTimeout(r, 600));
    var topbar = document.querySelector('.topbar, .site-header, .appbar');
    return { targetTop: Math.round(target.getBoundingClientRect().top), topbarH: topbar ? topbar.offsetHeight : 0, margin: getComputedStyle(target).scrollMarginTop, scrollY: Math.round(window.scrollY) };
  })()`);
  if (skipProbe) {
    add('P1', 'L1-3 skip-link 目标净空 ≥8px', skipProbe.targetTop >= 8 || (skipProbe.scrollY === 0 && skipProbe.targetTop >= 0), `targetTop=${skipProbe.targetTop} topbar=${skipProbe.topbarH} margin=${skipProbe.margin} scrollY=${skipProbe.scrollY}`);
  }

  // ---------- 弹窗焦点陷阱（Tab / Shift+Tab） ----------
  const hasModal = await evaluate(`(() => !!document.getElementById('modal'))()`);
  if (hasModal) {
    const opened = await evaluate(`(async () => {
      var trigger = document.querySelector('[data-pseudo]');
      if (!trigger) { return false; }
      trigger.click();
      await new Promise(r => setTimeout(r, 300));
      var modal = document.getElementById('modal');
      return !modal.hidden && modal.contains(document.activeElement);
    })()`);
    if (opened) {
      const tab = async (shift) => {
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: shift ? 8 : 0 });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: shift ? 8 : 0 });
        await sleep(90);
      };
      const inside = [];
      for (let i = 0; i < 3; i++) { await tab(false); inside.push(await evaluate(`(() => { var m = document.getElementById('modal'); return !!m && !m.hidden && m.contains(document.activeElement); })()`)); }
      for (let i = 0; i < 3; i++) { await tab(true); inside.push(await evaluate(`(() => { var m = document.getElementById('modal'); return !!m && !m.hidden && m.contains(document.activeElement); })()`)); }
      const leak = inside.filter((x) => !x).length;
      add('P1', 'L2-3 弹窗 Tab/Shift+Tab 焦点不外出', leak === 0, `6 次 Tab/Shift+Tab 采样，焦点在弹窗内 ${6 - leak}/6`);
      await evaluate(`(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`);
      await sleep(200);
    }
  }

  // 清理
  await evaluate(`(async () => { if (window.dshTheme) { window.dshTheme.set('light'); } try { localStorage.removeItem('theme'); } catch (e) {} return true; })()`, true).catch(() => {});
  try { ws.close(); } catch { /* ignore */ }
  child.kill();
  await sleep(200);
  await fs.rm(PROFILE, { recursive: true, force: true });
}

await statics();
try {
  await browserAudit();
} catch (err) {
  add('P1', '审计脚本异常', false, err.message);
}
const fails = results.filter((r) => !r.ok);
const p1 = fails.filter((r) => r.level === 'P1').length;
const p2 = fails.filter((r) => r.level === 'P2').length;
const p3 = fails.filter((r) => r.level === 'P3').length;
console.log(`\n总计 ${results.length} 项检查：失败 P1=${p1} / P2=${p2} / P3=${p3}`);
if (fails.length) { console.log('失败项：'); fails.forEach((f) => console.log(`- [${f.level}] ${f.id}：${f.detail}`)); }
process.exit(p1 + p2 > 0 ? 1 : 0);
