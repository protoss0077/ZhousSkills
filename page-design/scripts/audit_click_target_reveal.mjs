#!/usr/bin/env node
/**
 * audit_click_target_reveal.mjs —— M6 补充量测：把默认隐藏的弹层/菜单/抽屉打开后再量
 *
 * 用法：node scripts/audit_click_target_reveal.mjs samples/S21_settings [more...]
 *
 * 默认隐藏的元素按任务书要求不计入首屏统计；本脚本只作为补充回归，
 * 确认打开主题菜单 / 伪交互弹层 / 消息抽屉后，其中的可交互元素也 ≥32（1440）/ ≥44（375）。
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


const dirs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!dirs.length) {
  console.error('用法：node scripts/audit_click_target_reveal.mjs <样板目录...>');
  process.exit(2);
}

const PORT = 9900 + Math.floor(Math.random() * 400);
const PROFILE = path.join(os.tmpdir(), `pd-targetr-${Date.now()}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const exe = await findChrome();

const child = spawn(exe, [
  '--disable-gpu', '--hide-scrollbars', '--no-sandbox', '--no-first-run',
  '--disable-breakpad', '--disable-crash-reporter',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1440,900', 'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'] });

let wsUrl;
const deadline = Date.now() + 20000;
while (Date.now() < deadline) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
  } catch {}
  await sleep(150);
}
if (!wsUrl) { child.kill(); throw new Error('浏览器启动超时'); }

const ws = await new WebSocket(wsUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve);
  ws.addEventListener('error', reject);
});
let seq = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
});
const send = (method, params = {}) => {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    setTimeout(() => {
      if (pending.has(id)) { pending.delete(id); reject(new Error(`CDP 超时：${method}`)); }
    }, 30000);
  });
};
const evaluate = async (expression, awaitPromise = false) => {
  const res = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, userGesture: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  return res.result.value;
};

await send('Runtime.enable');
await send('Page.enable');

const MEASURE_IN = (selector, T) => `(() => {
  const root = document.querySelector(${JSON.stringify(selector)});
  if (!root) return { missing: true, total: 0, visible: 0, minW: null, minH: null, below: [] };
  const els = [...root.querySelectorAll('button, a, [role="button"], [tabindex]')];
  const items = [];
  for (const el of els) {
    const cs = getComputedStyle(el);
    const visible = el.checkVisibility
      ? el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true })
      : (cs.display !== 'none' && cs.visibility !== 'hidden' && el.offsetParent !== null);
    if (!visible) continue;
    const r = el.getBoundingClientRect();
    items.push({ tag: el.tagName.toLowerCase(), cls: String(el.className || '').trim().replace(/\\s+/g, '.'),
      text: (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 30),
      w: +r.width.toFixed(2), h: +r.height.toFixed(2) });
  }
  const minW = items.length ? Math.min(...items.map((x) => x.w)) : null;
  const minH = items.length ? Math.min(...items.map((x) => x.h)) : null;
  return { total: els.length, visible: items.length, minW, minH, below: items.filter((x) => x.w < ${T} || x.h < ${T}) };
})()`;

const stepsFor = (dir) => {
  const list = [
    { name: '主题菜单', setup: "document.querySelector('[data-theme-select]').click()", sel: '#theme-menu' },
    { name: '伪交互弹层', setup: "document.querySelector('.topbar [data-pseudo], .brand[data-pseudo], [data-pseudo]').click()", sel: '#modal' }
  ];
  if (/S22/.test(dir)) list.push({ name: '消息抽屉', setup: "document.querySelector('.msg__open').click()", sel: '#msg-drawer' });
  return list;
};

const out = [];
try {
  for (const dir of dirs) {
    const sampleDir = path.resolve(dir);
    const fileUrl = 'file:///' + path.join(sampleDir, 'index.html').replace(/\\/g, '/');
    const pageOut = { dir: path.basename(sampleDir), viewports: {} };

    for (const [label, width, height, T] of [['1440', 1440, 900, 32], ['375', 375, 812, 44]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
      const loaded = new Promise((resolve) => {
        let done = false;
        ws.addEventListener('message', function onMsg(ev) {
          const msg = JSON.parse(ev.data);
          if (msg.method === 'Page.loadEventFired' && !done) {
            done = true; ws.removeEventListener('message', onMsg); resolve();
          }
        });
        setTimeout(() => { if (!done) { done = true; resolve(); } }, 8000);
      });
      await send('Page.navigate', { url: fileUrl });
      await loaded;
      await evaluate('document.fonts.ready.then(() => true)', true).catch(() => {});
      await sleep(350);

      const steps = [];
      for (const step of stepsFor(dir)) {
        await evaluate(step.setup).catch(() => {});
        await sleep(350);
        const mres = await evaluate(MEASURE_IN(step.sel, T));
        steps.push({ name: step.name, sel: step.sel, threshold: T, ...mres });
        // 关闭：Esc + 复位
        await evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));document.querySelectorAll('.modal,.drawer').forEach(function(n){n.hidden=true;});").catch(() => {});
        await sleep(150);
      }
      pageOut.viewports[label] = steps;
      await send('Emulation.clearDeviceMetricsOverride');
    }
    out.push(pageOut);
  }
} finally {
  try { ws.close(); } catch {}
  child.kill();
  await sleep(300);
  try { child.kill('SIGKILL'); } catch {}
  await fs.rm(PROFILE, { recursive: true, force: true }).catch(() => {});
}

for (const p of out) {
  console.log(`\n=== ${p.dir} ===`);
  for (const w of ['1440', '375']) {
    for (const s of p.viewports[w]) {
      console.log(`  ${w} ${s.name} (${s.sel}, >=${s.threshold}): visible=${s.visible} minW=${s.minW} minH=${s.minH} below=${s.below.length}`);
      for (const b of s.below) console.log(`      ${b.w}x${b.h} <${b.tag}>.${b.cls} "${b.text}"`);
    }
  }
}
