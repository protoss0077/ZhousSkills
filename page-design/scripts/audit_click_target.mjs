#!/usr/bin/env node
/**
 * audit_click_target.mjs —— M6 点击目标量测（CDP，无第三方依赖）
 *
 * 用法：
 *   node scripts/audit_click_target.mjs samples/S21_settings [more dirs...] [--json] [--dump]
 *
 * 对每个页面在 1440×900 与 375×812 两档量所有
 *   button / a / [role=button] / [tabindex]
 * 的 getBoundingClientRect()，先过滤 display:none / visibility:hidden（含祖先）。
 * 输出：元素总数、宽高最小值、<32（1440）/ <44（375）清单。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

/* ---------- Chromium 定位（跨平台；可用 CHROME_PATH 环境变量覆盖） ---------- */
async function findChrome() {
  const fixed = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  ].filter(Boolean);
  for (const p of fixed) { try { await fs.access(p); return p; } catch {} }
  // Playwright / Puppeteer 缓存：目录名带版本号，动态扫描
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    process.env.HOME && path.join(process.env.HOME, '.cache/ms-playwright'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ms-playwright')
  ].filter(Boolean);
  const inner = [
    'chrome-linux/headless_shell', 'chrome-linux/chrome',
    'chrome-win/headless_shell.exe', 'chrome-win/chrome.exe',
    'chrome-headless-shell-win64/chrome-headless-shell.exe',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium'
  ];
  for (const root of roots) {
    let dirs = [];
    try { dirs = await fs.readdir(root); } catch { continue; }
    for (const d of dirs.filter((x) => /^(chromium|chromium_headless_shell)-/.test(x))) {
      for (const rel of inner) {
        const p = path.join(root, d, rel);
        try { await fs.access(p); return p; } catch {}
      }
    }
  }
  throw new Error('找不到 Chromium 内核；请设置 CHROME_PATH 指向 chrome / chromium 可执行文件');
}


const args = process.argv.slice(2);
const dirs = args.filter((a) => !a.startsWith('--'));
const asJson = args.includes('--json');
const dumpAll = args.includes('--dump');
const shotDir = (args.find((a) => a.startsWith('--shot')) || '').split('=')[1] || '';
const noMobile = args.includes('--no-mobile');

if (!dirs.length) {
  console.error('用法：node scripts/audit_click_target.mjs <样板目录...> [--json] [--dump]');
  process.exit(2);
}

const PORT = 9500 + Math.floor(Math.random() * 400);
const PROFILE = path.join(os.tmpdir(), `pd-target-${Date.now()}`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const exe = await findChrome();

  const child = spawn(exe, [
    '--disable-gpu', '--hide-scrollbars', '--no-sandbox', '--no-first-run',
    '--disable-breakpad', '--disable-crash-reporter',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--window-size=1440,900',
    'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return { child, wsUrl: page.webSocketDebuggerUrl, exe };
    } catch { /* 端口还没起来 */ }
    await sleep(150);
  }
  child.kill();
  throw lastErr || new Error(`浏览器启动超时：${exe}`);
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        (this.handlers.get(msg.method) || []).forEach((fn) => fn(msg.params));
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error(`CDP 超时：${method}`)); }
      }, 30000);
    });
  }
  on(method, fn) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(fn);
  }
}

async function evaluate(cdp, expression, awaitPromise = false) {
  const res = await cdp.send('Runtime.evaluate', {
    expression, awaitPromise, returnByValue: true, userGesture: true
  });
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  }
  return res.result.value;
}

/* 量测表达式：先过滤 display:none / visibility:hidden（含祖先、details 折叠、零尺寸裁剪） */
const MEASURE = `(() => {
  const SEL = 'button, a, [role="button"], [tabindex]';
  const els = [...document.querySelectorAll(SEL)];
  const all = [];
  const hidden = [];
  for (const el of els) {
    const cs = getComputedStyle(el);
    const visible = el.checkVisibility
      ? el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true })
      : (cs.display !== 'none' && cs.visibility !== 'hidden' && el.offsetParent !== null);
    const r = el.getBoundingClientRect();
    const rec = {
      tag: el.tagName.toLowerCase(),
      cls: (el.className && typeof el.className === 'string') ? el.className.trim().replace(/\\s+/g, '.') : '',
      id: el.id || '',
      text: (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 40),
      w: +r.width.toFixed(2),
      h: +r.height.toFixed(2)
    };
    if (!visible) { rec.reason = cs.display === 'none' ? 'display:none' : (cs.visibility === 'hidden' ? 'visibility:hidden' : 'not-rendered'); hidden.push(rec); continue; }
    all.push(rec);
  }
  const widths = all.map((x) => x.w);
  const heights = all.map((x) => x.h);
  const minW = widths.length ? Math.min(...widths) : null;
  const minH = heights.length ? Math.min(...heights) : null;
  const docW = document.documentElement.scrollWidth;
  const winW = window.innerWidth;
  const over = [...document.querySelectorAll('body *')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && (r.right > winW + 0.5 || r.left < -0.5) && getComputedStyle(el).position !== 'fixed';
  }).slice(0, 6).map((el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '.' + String(el.className || '').trim().replace(/\\s+/g, '.'));
  return { total: els.length, visible: all.length, hiddenCount: hidden.length, minW, minH, items: all, hidden, scrollW: docW, winW, overflow: docW > winW + 1 ? over : [] };
})()`;

const launched = await launch();
const ws = await new Promise((resolve, reject) => {
  const socket = new WebSocket(launched.wsUrl);
  socket.addEventListener('open', () => resolve(socket));
  socket.addEventListener('error', reject);
});
const cdp = new CDP(ws);
await cdp.send('Runtime.enable');
await cdp.send('Page.enable');

const report = { exe: launched.exe, pages: [] };

try {
  for (const dir of dirs) {
    const sampleDir = path.resolve(dir);
    const htmlPath = path.join(sampleDir, 'index.html');
    const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');
    const pageOut = { dir: path.basename(sampleDir), viewports: {} };

    for (const [label, width, height, threshold] of [['1440', 1440, 900, 32], ['375', 375, 812, 44]]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width, height, deviceScaleFactor: 1, mobile: width < 500 && !noMobile
      });
      const loadPromise = new Promise((resolve) => {
        let done = false;
        cdp.on('Page.loadEventFired', () => { if (!done) { done = true; resolve(); } });
        setTimeout(() => { if (!done) { done = true; resolve(); } }, 8000);
      });
      await cdp.send('Page.navigate', { url: fileUrl });
      await loadPromise;
      await evaluate(cdp, 'document.fonts.ready.then(() => true)', true).catch(() => {});
      await sleep(400);

      const m = await evaluate(cdp, MEASURE);
      if (shotDir) {
        await fs.mkdir(shotDir, { recursive: true });
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
        await fs.writeFile(path.join(shotDir, `${path.basename(sampleDir)}-${label}.png`), Buffer.from(shot.data, 'base64'));
      }
      const below = m.items
        .filter((x) => x.w < threshold || x.h < threshold)
        .sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h));
      pageOut.viewports[label] = {
        width, height, threshold,
        total: m.total, visible: m.visible, hiddenFiltered: m.hiddenCount,
        minW: m.minW, minH: m.minH,
        scrollW: m.scrollW, winW: m.winW, overflow: m.overflow,
        belowCount: below.length,
        below,
        items: dumpAll ? m.items : undefined,
        hidden: dumpAll ? m.hidden : undefined
      };
      await cdp.send('Emulation.clearDeviceMetricsOverride');
    }
    report.pages.push(pageOut);
  }
} finally {
  try { ws.close(); } catch {}
  launched.child.kill();
  await sleep(400);
  try { launched.child.kill('SIGKILL'); } catch {}
  await fs.rm(PROFILE, { recursive: true, force: true }).catch(() => {});
}

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  for (const p of report.pages) {
    console.log(`\n=== ${p.dir} ===`);
    for (const w of ['1440', '375']) {
      const v = p.viewports[w];
      console.log(`  ${w} (>=${v.threshold}): total=${v.total} visible=${v.visible} hidden=${v.hiddenFiltered} minW=${v.minW} minH=${v.minH} below=${v.belowCount} scrollW=${v.scrollW}/${v.winW}${v.overflow.length ? ' OVERFLOW=' + v.overflow.join(',') : ''}`);
      for (const b of v.below) {
        console.log(`    ${b.w}x${b.h}  <${b.tag}>${b.id ? '#' + b.id : ''}${b.cls ? '.' + b.cls : ''}  "${b.text}"`);
      }
    }
  }
}
