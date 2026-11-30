#!/usr/bin/env node
/**
 * shot_all.mjs —— one Chrome, full-page light + dark screenshots.
 * 无参数跑全量（samples/ + samples/_review/），带路径只跑指定页。
 * Closes Chrome and CDP targets when done.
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

const CHROME = await findChrome();
const ROOT = process.cwd();
const PORT = 9700 + Math.floor(Math.random() * 100);
const PROFILE = path.join(os.tmpdir(), `pd-shots-${Date.now()}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, opts) {
  const r = await fetch(url, opts);
  return r.json();
}

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = new Map();
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id) {
        const p = this.pending.get(msg.id);
        if (p) { this.pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); }
      } else if (msg.method) {
        const list = this.events.get(msg.method) || [];
        list.forEach((fn) => fn(msg.params));
      }
    };
  }
  ready() { return new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; }); }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); rej(new Error('CDP timeout ' + method)); } }, 60000);
    });
  }
  once(method) {
    return new Promise((res) => {
      const fn = (params) => {
        const arr = this.events.get(method) || [];
        this.events.set(method, arr.filter((x) => x !== fn));
        res(params);
      };
      const arr = this.events.get(method) || [];
      arr.push(fn);
      this.events.set(method, arr);
    });
  }
  close() { try { this.ws.close(); } catch {} }
}

/* 用法：
 *   node scripts/shot_all.mjs                    # 全量：samples/ + samples/_review/
 *   node scripts/shot_all.mjs samples/S01_antd-table [更多页...]   # 只出指定页
 */
const argvPages = process.argv.slice(2).filter((a) => !a.startsWith('-'));

const pages = [];
if (argvPages.length) {
  for (const p of argvPages) {
    const abs = path.resolve(ROOT, p);
    const st = await fs.stat(abs).catch(() => null);
    if (!st || !st.isDirectory()) { console.error('不是目录：' + p); process.exit(2); }
    pages.push(abs);
  }
} else {
  for (const base of ['samples', 'samples/_review']) {
    const entries = await fs.readdir(path.join(ROOT, base), { withFileTypes: true }).catch(() => []);
    for (const e of entries) {
      if (e.isDirectory() && /^S\d\d_/.test(e.name)) pages.push(path.join(ROOT, base, e.name));
    }
  }
}
pages.sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
if (!pages.length) { console.error('no pages'); process.exit(2); }

const chrome = spawn(CHROME, [
  '--disable-gpu', '--hide-scrollbars', '--no-sandbox', '--no-first-run',
  '--disable-breakpad', '--disable-crash-reporter',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1440,900', 'about:blank'
], { stdio: ['ignore', 'ignore', 'ignore'] });

let version;
for (let i = 0; i < 100; i++) {
  try { version = await getJson(`http://127.0.0.1:${PORT}/json/version`); break; } catch { await sleep(200); }
}
if (!version) { chrome.kill(); throw new Error('Chrome not started'); }
console.log('chrome', version.Browser);

async function shoot(pageDir, name) {
  const metaPath = path.join(pageDir, 'meta.json');
  let meta = {};
  try { meta = JSON.parse((await fs.readFile(metaPath, 'utf8')).replace(/^\uFEFF/, '')); } catch {}
  const dual = meta.color_mode === 'auto' || (meta.themes || []).includes('dark');
  const url = 'file:///' + path.join(pageDir, 'index.html').replace(/\\/g, '/');
  const created = await getJson(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  const cdp = new Cdp(created.webSocketDebuggerUrl);
  await cdp.ready();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url });
  await sleep(500);
  await cdp.send('Runtime.evaluate', { expression: 'document.fonts && document.fonts.ready', awaitPromise: true });
  await sleep(400);

  async function capture(file) {
    const size = await cdp.send('Runtime.evaluate', { expression: `(() => ({w: Math.max(document.documentElement.scrollWidth, 1440), h: Math.max(document.documentElement.scrollHeight, 900)}))()`, returnByValue: true });
    const { w, h } = size.result.value;
    const shot = await cdp.send('Page.captureScreenshot', {
      format: 'png', fromSurface: true, captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: 1440, height: h, scale: 1 }
    });
    const buf = Buffer.from(shot.data, 'base64');
    await fs.writeFile(file, buf);
    return { w: 1440, h, bytes: buf.length };
  }

  // force light for deterministic screenshot
  await cdp.send('Runtime.evaluate', { expression: `(() => { try { if (window.dshTheme) window.dshTheme.set('light'); document.documentElement.setAttribute('data-theme','light'); document.documentElement.setAttribute('data-theme-choice','light'); } catch(e){} })()` });
  await sleep(250);
  const light = await capture(path.join(pageDir, 'screenshot.png'));

  let dark = null;
  if (dual) {
    await cdp.send('Runtime.evaluate', { expression: `(() => { try { if (window.dshTheme) window.dshTheme.set('dark'); document.documentElement.setAttribute('data-theme','dark'); document.documentElement.setAttribute('data-theme-choice','dark'); } catch(e){} })()` });
    await sleep(300);
    dark = await capture(path.join(pageDir, 'screenshot-dark.png'));
  }
  cdp.close();
  await fetch(`http://127.0.0.1:${PORT}/json/close/${created.id}`).catch(() => {});
  console.log(name, 'light', light.h, light.bytes, 'dark', dark ? dark.h + '/' + dark.bytes : '-');
}

try {
  for (const p of pages) await shoot(p, path.basename(p));
} finally {
  for (let i = 0; i < 20; i++) { if (chrome.exitCode !== null) break; chrome.kill(); await sleep(100); }
  console.log('done; chrome killed');
}
