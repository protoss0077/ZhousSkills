// 按《主题配色设计引导》做亮/暗双主题审查：令牌、表面阶梯、控件边框、文本对比度。
// 用法：node scripts/audit_color_guide.mjs [S01 S15 ...]（不带参数=全部 S*）
import { spawn } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';

const CHROME = 'C:/Users/Administrator/AppData/Local/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe';
const ROOT = path.resolve('samples');
const PORT = 9950 + Math.floor(Math.random() * 40);
const PROFILE = path.join(os.tmpdir(), 'color-guide-' + Date.now());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const entries = (await fs.readdir(ROOT, { withFileTypes: true }))
  .filter((d) => d.isDirectory() && /^S\d{2}_/.test(d.name))
  .map((d) => d.name)
  .filter((n) => process.argv.length <= 2 || process.argv.slice(2).some((x) => n.startsWith(x)))
  .sort();

const child = spawn(CHROME, [
  '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=1440,900', 'about:blank'
], { stdio: ['ignore', 'ignore', 'ignore'] });

let wsUrl;
for (let i = 0; i < 150; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const t = list.find((x) => x.webSocketDebuggerUrl);
    if (t) { wsUrl = t.webSocketDebuggerUrl; break; }
  } catch {}
  await sleep(120);
}
if (!wsUrl) { console.error('chrome not ready'); process.exit(1); }
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
});
const send = (method, params = {}) => new Promise((resolve) => {
  const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  return r.result?.result?.value;
};
await send('Runtime.enable');
await send('Page.enable');

const auditExpr = `(() => {
  const parse = (s) => {
    const m = String(s).match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x.trim()));
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const lum = (c) => {
    const f = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const over = (fg, bg) => {
    const a = fg[3];
    return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
  };
  const bgOf = (el) => {
    let node = el, result = [255, 255, 255, 1];
    const chain = [];
    while (node && node.nodeType === 1) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c && c[3] > 0) chain.push(c);
      if (c && c[3] >= 1) break;
      node = node.parentElement;
    }
    for (let i = chain.length - 1; i >= 0; i--) result = over(chain[i], result);
    return result;
  };
  const visible = (el) => {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
  };
  const token = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const required = ['--color-bg','--color-surface','--color-surface-2','--color-surface-3','--color-text','--color-text-2','--color-text-3','--color-text-disabled','--color-divider','--color-border-container','--color-border-ctl','--color-border-ctl-hover','--color-accent','--color-accent-strong','--color-accent-bg','--color-accent-bg-2','--color-on-accent','--color-success','--color-success-bg','--color-success-line','--color-warn','--color-warn-bg','--color-warn-line','--color-danger','--color-danger-bg','--color-danger-line','--color-info','--color-info-bg','--color-info-line'];
  const missing = required.filter((n) => !token(n));
  const ctlSel = 'input:not([type="hidden"]),textarea,select,button,[role="button"],a.btn,.btn,.icon-btn,.theme-select__trigger';
  const ctl = [...document.querySelectorAll(ctlSel)].filter((el) => visible(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true');
  const badBorders = [];
  for (const el of ctl) {
    const cs = getComputedStyle(el);
    const bw = parseFloat(cs.borderTopWidth) || 0;
    if (bw <= 0 || cs.borderTopStyle === 'none') continue;
    const bc = parse(cs.borderTopColor);
    if (!bc || bc[3] === 0) continue;
    const bg = bgOf(el);
    const parentBg = el.parentElement ? bgOf(el.parentElement) : bg;
    const borderRatio = ratio(over(bc, parentBg), parentBg);
    const fillRatio = ratio(bg, parentBg);
    const rr = Math.max(borderRatio, fillRatio);
    if (rr < 2.95) {
      badBorders.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 50), text: (el.textContent || '').trim().slice(0, 20), border: cs.borderTopColor, bg: 'rgb(' + parentBg.slice(0, 3).map(Math.round).join(',') + ')', ratio: +rr.toFixed(2), borderRatio: +borderRatio.toFixed(2), fillRatio: +fillRatio.toFixed(2) });
    }
  }
  const containers = [...document.querySelectorAll('.card,.panel,.section,.auth,.workspace,.editor,.preview,.rail')].filter(visible);
  const badContainers = [];
  for (const el of containers) {
    const cs = getComputedStyle(el);
    const bw = parseFloat(cs.borderTopWidth) || 0;
    if (bw <= 0 || cs.borderTopStyle === 'none') continue;
    const bc = parse(cs.borderTopColor);
    if (!bc || bc[3] === 0) continue;
    const own = bgOf(el);
    const parentBg = el.parentElement ? bgOf(el.parentElement) : own;
    const rr = ratio(over(bc, parentBg), parentBg);
    if (rr > 1.6 || rr < 1.05) badContainers.push({ cls: (el.className || '').toString().slice(0, 50), border: cs.borderTopColor, bg: 'rgb(' + parentBg.slice(0, 3).map(Math.round).join(',') + ')', ratio: +rr.toFixed(2) });
  }
  const textBad = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const ownText = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
    if (!ownText) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || el.closest('[disabled],[aria-disabled="true"]')) continue;
    const fg = parse(cs.color); if (!fg) continue;
    const bg = bgOf(el);
    const size = parseFloat(cs.fontSize) || 16;
    const bold = (parseInt(cs.fontWeight, 10) || 400) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const rr = ratio(over(fg, bg), bg);
    const need = large ? 3 : 4.5;
    if (rr < need - 0.01) textBad.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 40), text: ownText.slice(0, 22), color: cs.color, bg: 'rgb(' + bg.slice(0, 3).map(Math.round).join(',') + ')', size, ratio: +rr.toFixed(2), need });
  }
  return {
    theme: document.documentElement.getAttribute('data-theme'),
    colorScheme: getComputedStyle(document.documentElement).colorScheme,
    missingTokens: missing,
    tokens: { bg: token('--color-bg'), surface: token('--color-surface'), text: token('--color-text'), text3: token('--color-text-3'), borderCtl: token('--color-border-ctl'), divider: token('--color-divider') },
    controls: ctl.length,
    badBorders: badBorders.slice(0, 12),
    badBorderCount: badBorders.length,
    badContainers: badContainers.slice(0, 8),
    badContainerCount: badContainers.length,
    badTextCount: textBad.length,
    badText: textBad.slice(0, 10)
  };
})()`;

const results = [];
for (const name of entries) {
  const url = 'file:///' + path.join(ROOT, name, 'index.html').replace(/\\/g, '/');
  await send('Page.navigate', { url });
  await sleep(900);
  for (const theme of ['light', 'dark']) {
    await evaluate(`window.dshTheme && window.dshTheme.set('${theme}')`);
    await sleep(500);
    const r = await evaluate(auditExpr);
    results.push({ page: name, theme, ...r });
    console.log(`${name} ${theme}: controls=${r.controls} borders<3=${r.badBorderCount} containers=${r.badContainerCount} text<AA=${r.badTextCount} missing=${r.missingTokens.length}`);
  }
}

await fs.writeFile('reviews/配色审查_原始数据.json', JSON.stringify(results, null, 2), 'utf8');
console.log('\nWrote reviews/配色审查_原始数据.json');
ws.close();
child.kill();
await sleep(300);
await fs.rm(PROFILE, { recursive: true, force: true });
