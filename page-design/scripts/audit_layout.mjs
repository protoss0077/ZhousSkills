#!/usr/bin/env node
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
const PORT = 9850 + Math.floor(Math.random() * 40);
const PROFILE = path.join(os.tmpdir(), `pd-layout-${Date.now()}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pages = [];
for (const base of ['samples', 'samples/_review']) {
  const es = await fs.readdir(path.join(ROOT, base), { withFileTypes: true }).catch(() => []);
  for (const e of es) if (e.isDirectory() && /^S\d\d_/.test(e.name)) pages.push(path.join(ROOT, base, e.name));
}
pages.sort((a, b) => path.basename(a).localeCompare(path.basename(b)));

const child = spawn(CHROME, ['--disable-gpu','--hide-scrollbars','--no-sandbox','--no-first-run',`--remote-debugging-port=${PORT}`,`--user-data-dir=${PROFILE}`,'about:blank'], { stdio: 'ignore' });
let version;
for (let i=0;i<100;i++){ try { version=await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; } catch { await sleep(150); } }
if(!version){ child.kill(); throw new Error('no chrome'); }

class Cdp {
  constructor(url){ this.ws=new WebSocket(url); this.id=0; this.pending=new Map(); this.events=new Map(); this.ws.onmessage=(ev)=>{const m=JSON.parse(ev.data); if(m.id){const p=this.pending.get(m.id); if(p){this.pending.delete(m.id); m.error?p.reject(new Error(JSON.stringify(m.error))):p.resolve(m.result);}} else if(m.method){(this.events.get(m.method)||[]).forEach(fn=>fn(m.params));}}; }
  ready(){return new Promise((r,j)=>{this.ws.onopen=r;this.ws.onerror=j;});}
  send(method,params={}){const id=++this.id;return new Promise((res,rej)=>{this.pending.set(id,{resolve:res,reject:rej});this.ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(this.pending.has(id)){this.pending.delete(id);rej(new Error('timeout '+method));}},60000);});}
  close(){try{this.ws.close();}catch{}}
}

const out = {};
try {
  for (const p of pages) {
    const name = path.basename(p);
    const url = 'file:///' + path.join(p, 'index.html').replace(/\\/g, '/');
    const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, {method:'PUT'})).json();
    const c = new Cdp(t.webSocketDebuggerUrl); await c.ready();
    await c.send('Page.enable'); await c.send('Runtime.enable');
    await c.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await c.send('Page.navigate',{url}); await sleep(500);
    await c.send('Runtime.evaluate',{expression:'document.fonts && document.fonts.ready',awaitPromise:true});
    out[name] = {};
    for (const w of [1440,1024,768,375,320]) {
      await c.send('Emulation.setDeviceMetricsOverride',{width:w,height:900,deviceScaleFactor:1,mobile:false});
      await sleep(120);
      const r = await c.send('Runtime.evaluate',{expression:'(() => ({h:document.documentElement.scrollHeight, sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}))()',returnByValue:true});
      out[name][w] = r.result.value;
    }
    c.close();
    await fetch(`http://127.0.0.1:${PORT}/json/close/${t.id}`).catch(()=>{});
    console.log(name, JSON.stringify(out[name]));
  }
} finally {
  child.kill();
  await sleep(200);
  console.log('chrome killed');
}
await fs.writeFile('layout_audit.json', JSON.stringify(out, null, 2), 'utf8');
