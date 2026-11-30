#!/usr/bin/env node
/**
 * verify_page.mjs —— 样板页运行时校验（CDP，无第三方依赖）
 *
 * 用法：
 *   node scripts/verify_page.mjs samples/S01_antd-table
 *   node scripts/verify_page.mjs samples/S01_antd-table --screenshot
 *   node scripts/verify_page.mjs samples/S01_antd-table --json
 *
 * 负责静态工具查不了的项：
 *   V03 焦点可见（真的按 Tab 走一遍）
 *   V07 1440×900 无横向滚动（并顺带查 1200/1024/768/640 是否破版）
 *   V01/V02 渲染后实际对比度（取计算后的 color / background-color）
 *   V11 loading / empty 状态可达性
 *   V14 无外部网络请求（抓 Network 层，而不是搜字符串）
 *   V17 资源加载失败
 *   §6 伪交互：点击是否弹「样板页面，功能未实现」、Esc 是否可关
 *   §7.3 交互状态与本地筛选/排序/分页是否真的生效
 *   screenshot.png 生成（等字体渲染完成后再截，避免白图）
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Users/Administrator/AppData/Local/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe',
  'C:/Users/Administrator/AppData/Local/ms-playwright/chromium_headless_shell-1181/chrome-win/headless_shell.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].filter(Boolean);

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
const wantShot = args.includes('--screenshot');
const asJson = args.includes('--json');
const viewportOnly = args.includes('--viewport'); // 默认整页：--full 是默认行为
const widthArg = args.find((a) => a.startsWith('--width='));
const outArg = args.find((a) => a.startsWith('--out='));
const SHOT_W = widthArg ? Number(widthArg.split('=')[1]) : 1440;
const SHOT_H = 900;

if (!dir) {
  console.error('用法：node scripts/verify_page.mjs <样板目录> [--screenshot] [--json]');
  process.exit(2);
}

const sampleDir = path.resolve(dir);
const htmlPath = path.join(sampleDir, 'index.html');
const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');

const results = [];
const record = (level, id, ok, message) => results.push({ level, id, ok, message });

/* ------------------------------------------------------------------ */
/* CDP 客户端                                                          */
/* ------------------------------------------------------------------ */
const PORT = 9400 + Math.floor(Math.random() * 400);
const PROFILE = path.join(os.tmpdir(), `dsh-verify-${Date.now()}`);

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function launch() {
  let lastErr;
  for (const exe of CHROME_CANDIDATES) {
    try { await fs.access(exe); } catch { continue; }
    const child = spawn(exe, [
      '--disable-gpu', '--hide-scrollbars', '--no-sandbox', '--no-first-run',
      '--disable-breakpad', '--disable-crash-reporter',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE}`,
      '--window-size=1440,900',
      fileUrl
    ], { stdio: ['ignore', 'ignore', 'pipe'] });

    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
        const list = await res.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) { return { child, wsUrl: page.webSocketDebuggerUrl, exe }; }
      } catch { /* 端口还没起来 */ }
      await sleep(200);
    }
    child.kill();
    lastErr = new Error(`浏览器启动超时：${exe}`);
  }
  throw lastErr || new Error('找不到可用的 Chromium 内核');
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
        if (msg.error) { reject(new Error(msg.error.message)); } else { resolve(msg.result); }
      } else if (msg.method) {
        const list = this.handlers.get(msg.method) || [];
        list.forEach((fn) => fn(msg.params));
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
    if (!this.handlers.has(method)) { this.handlers.set(method, []); }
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

/* ------------------------------------------------------------------ */
/* 页面内检查脚本                                                       */
/* ------------------------------------------------------------------ */
const IN_PAGE = {
  structure: `(() => {
    const out = {};
    out.lang = document.documentElement.lang;
    out.title = document.title.trim();
    out.viewport = !!document.querySelector('meta[name="viewport"]');
    out.h1 = document.querySelectorAll('h1').length;
    const menuBtn = document.querySelector('#btn-menu');
    out.menuBtnDisplay = menuBtn ? getComputedStyle(menuBtn).display : 'missing';
    out.headingSeq = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      .filter(h => h.offsetParent !== null || h.classList.contains('sr-only'))
      .map(h => Number(h.tagName[1]));
    out.imgsNoAlt = [...document.querySelectorAll('img')].filter(i => !i.hasAttribute('alt')).length;
    const ids = new Set([...document.querySelectorAll('symbol[id],[id]')].map(n => n.id));
    out.brokenUse = [...document.querySelectorAll('use')]
      .map(u => (u.getAttribute('href') || '').trim())
      .filter(h => h.startsWith('#') && !ids.has(h.slice(1)));
    out.brokenAnchors = [...document.querySelectorAll('a[href^="#"]')]
      .map(a => (a.getAttribute('href') || '').slice(1))
      .filter(h => h && !document.getElementById(h));
    out.emptyTexts = [...document.querySelectorAll('*')].filter(el => {
      if (el.children.length) return false;
      const t = (el.textContent || '').trim();
      return t === '' && !el.matches('svg,use,path,circle,rect,line,polyline,br,hr,img,input,select,textarea,option,script,style,meta,link');
    }).length;
    return out;
  })()`,

  a11yNames: `(() => {
    const accName = (el) => {
      const labelledby = el.getAttribute('aria-labelledby');
      if (labelledby) {
        const txt = labelledby.split(/\\s+/).map(id => document.getElementById(id)?.textContent || '').join(' ').trim();
        if (txt) return txt;
      }
      const aria = el.getAttribute('aria-label');
      if (aria && aria.trim()) return aria.trim();
      if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') {
        if (el.id) {
          const lb = document.querySelector('label[for="' + el.id + '"]');
          if (lb) return (lb.textContent || '').trim() || (lb.querySelector('.sr-only') ? 'sr' : '');
        }
        const wrap = el.closest('label');
        if (wrap) return (wrap.textContent || '').trim();
        if (el.getAttribute('title')) return el.getAttribute('title');
        return '';
      }
      const text = (el.innerText || el.textContent || '').trim();
      if (text) return text;
      return el.getAttribute('title') || '';
    };
    const focusables = [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')];
    const unnamed = focusables.filter(el => {
      if (el.offsetParent === null) return false;
      const name = accName(el);
      if (el.tagName === 'INPUT' && el.type === 'checkbox') return !name;
      return !name;
    }).map(el => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).join('.') : ''));
    const shown = focusables.filter(el => el.offsetParent !== null).length;
    return { total: focusables.length, visible: shown, unnamed };
  })()`,

  overflow: `(() => {
    const de = document.documentElement;
    const offenders = [];
    if (de.scrollWidth > de.clientWidth) {
      const vw = de.clientWidth;
      [...document.querySelectorAll('body *')].forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > vw + 1.5 && getComputedStyle(el).position !== 'fixed') {
          const style = getComputedStyle(el);
          if (style.overflowX === 'auto' || style.overflowX === 'scroll') return;
          offenders.push({
            sel: el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).join('.') : ''),
            right: Math.round(r.right)
          });
        }
      });
    }
    return {
      scrollWidth: de.scrollWidth,
      clientWidth: de.clientWidth,
      layoutWidth: (() => {
        const shell = document.querySelector('.app, .shell, .stage');
        return shell ? Math.round(shell.getBoundingClientRect().width) : 0;
      })(),
      offenders: offenders.slice(0, 8)
    };
  })()`,

  contrast: `(() => {
    const parse = (s) => {
      const m = String(s).match(/rgba?\\(([^)]+)\\)/);
      if (!m) return null;
      const p = m[1].split(',').map(Number);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
    const ratio = (a, b) => {
      const la = lum(a), lb = lum(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    const over = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1
    });
    const effBg = (el) => {
      const layers = [];
      let n = el;
      while (n && n.nodeType === 1) {
        const c = parse(getComputedStyle(n).backgroundColor);
        if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
        n = n.parentElement;
      }
      let bg = { r: 255, g: 255, b: 255, a: 1 };
      for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
      return bg;
    };
    const violations = [];
    const seen = new Set();
    [...document.querySelectorAll('body *')].forEach(el => {
      if (el.closest('svg')) return;
      if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return;
      if (el.closest('[aria-hidden="true"]')) return;
      if (el.disabled) return;
      if (el.closest(':disabled')) return;
      const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join('');
      if (!own) return;
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || Number(st.opacity) === 0) return;
      const fg = parse(st.color);
      if (!fg) return;
      const bg = effBg(el);
      const text = over(fg, bg);
      const r = ratio(text, bg);
      const size = parseFloat(st.fontSize);
      const weight = Number(st.fontWeight) || 400;
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const need = large ? 3 : 4.5;
      if (r < need) {
        const key = el.tagName + '|' + el.className + '|' + Math.round(r * 100);
        if (!seen.has(key)) {
          seen.add(key);
          violations.push({
            el: el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).join('.') : ''),
            text: own.slice(0, 14),
            color: st.color,
            bg: 'rgb(' + Math.round(bg.r) + ',' + Math.round(bg.g) + ',' + Math.round(bg.b) + ')',
            ratio: Number(r.toFixed(2)),
            need,
            size: st.fontSize,
            weight
          });
        }
      }
    });
    return { minRatio: violations.length ? Math.min(...violations.map(v => v.ratio)) : null, violations };
  })()`,

  states: `(async () => {
    const out = {};
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const visible = (sel) => {
      const n = document.querySelector(sel);
      if (!n) return false;
      const st = getComputedStyle(n);
      return n.getClientRects().length > 0 && st.display !== 'none' && st.visibility !== 'hidden';
    };
    const cardCount = () => document.querySelectorAll('#cards .card').length;
    const rowCount = () => document.querySelectorAll('#tbody tr').length;
    const itemCount = () => Math.max(cardCount(), rowCount());
    const totalOf = () => {
      const m = ((document.querySelector('#result-count') || {}).textContent || '').match(/\\d+/);
      return m ? Number(m[0]) : -1;
    };
    const firstName = () => {
      const card = document.querySelector('#cards .card__name-btn');
      if (card) return card.textContent.trim();
      const cell = document.querySelector('#tbody .project-cell__name, #tbody .user-cell__name');
      if (cell) return cell.textContent.trim();
      const row = document.querySelector('#tbody tr td');
      return row ? row.textContent.trim() : '';
    };

    out.initialItems = itemCount();
    out.initialTotal = totalOf();
    const listEl = document.querySelector('#view-list');
    out.initialView = (!listEl || listEl.hidden) ? 'card' : 'list';
    // 详情页没有分页列表，列表条数检查不适用
    out.hasList = !!document.querySelector('#cards') || !!document.querySelector('#pager');

    // 1) 搜索无结果 -> 空状态 -> 清除恢复
    const q = document.querySelector('#q');
    out.hasSearch = !!q;
    if (q) {
      q.value = '__不存在的关键词__';
      q.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(450);
      // 有的样板是输入即搜（防抖），有的是点「查询」/回车提交，两种都触发
      const form = q.closest('form');
      if (form) {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await sleep(300);
      }
      out.emptyVisible = visible('#empty');
      out.emptyTitle = ((document.querySelector('#empty .empty__title') || {}).textContent || '');
      const clear = document.querySelector('#btn-clear-filters');
      if (clear) { clear.click(); await sleep(350); }
      out.afterClearItems = itemCount();
      out.afterClearTotal = totalOf();
    }

    // 2) 筛选
    const statusSel = document.querySelector('#status');
    out.hasFilter = !!(statusSel && statusSel.options.length > 1);
    if (out.hasFilter) {
      const before = totalOf();
      statusSel.value = statusSel.options[1].value;
      statusSel.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(220);
      out.filteredTotal = totalOf();
      out.filterOptionLabel = statusSel.options[1].text;
      out.filterWorks = out.filteredTotal > 0 && out.filteredTotal < before;
      statusSel.value = '';
      statusSel.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(200);
    }

    // 3) 排序
    const sortSel = document.querySelector('#sort');
    out.hasSort = !!(sortSel && sortSel.options.length > 1);
    if (out.hasSort) {
      const before = firstName();
      sortSel.selectedIndex = sortSel.options.length - 1;
      sortSel.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(220);
      out.sortChanged = before !== firstName();
      out.sortValue = sortSel.value;
      sortSel.selectedIndex = 0;
      sortSel.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep(200);
    }

    // 4) 视图切换
    const toggles = Array.prototype.slice.call(document.querySelectorAll('[data-view]'));
    out.hasViewToggle = toggles.length >= 2;
    if (out.hasViewToggle) {
      const listBtn = toggles.filter(b => b.getAttribute('data-view') === 'list')[0];
      const cardBtn = toggles.filter(b => b.getAttribute('data-view') === 'card')[0];
      if (listBtn) {
        listBtn.click();
        await sleep(240);
        out.listVisible = visible('#view-list');
        const cardView = document.querySelector('#view-card');
        out.cardHidden = !cardView || cardView.hidden;
        out.listRows = rowCount();
        out.listScrollable = !!document.querySelector('#table-wrap') &&
          document.querySelector('#table-wrap').scrollWidth > document.querySelector('#table-wrap').clientWidth + 1;
        if (cardBtn) {
          cardBtn.click();
          await sleep(200);
          out.backToCard = !document.querySelector('#view-card').hidden;
        }
      }
    }

    // 4b) 展开/收起区块（展开更多字段、查看全部记录等）
    const toggleBtns = Array.prototype.slice.call(
      document.querySelectorAll('[aria-expanded][aria-controls]'));
    out.expandables = [];
    for (const btn of toggleBtns) {
      if (btn.id === 'btn-menu') { continue; }   // 抽屉开关单独测
      const box = document.getElementById(btn.getAttribute('aria-controls'));
      if (!box) { continue; }
      const before = box.hidden;
      btn.click();
      await sleep(130);
      const after = box.hidden;
      out.expandables.push({
        id: btn.id || btn.className,
        before,
        after,
        expanded: btn.getAttribute('aria-expanded'),
        ok: before !== after
      });
      if (box.hidden !== before) { btn.click(); await sleep(130); }
    }

    // 4c) 趋势周期 / 图表切换
    const rangeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-range]'));
    out.rangeToggle = null;
    if (rangeBtns.length > 1) {
      const chartEl = document.querySelector('#chart, [data-chart]');
      const beforeHtml = chartEl ? chartEl.innerHTML : '';
      rangeBtns[1].click();
      await sleep(300);
      const afterHtml = chartEl ? chartEl.innerHTML : '';
      out.rangeToggle = {
        changed: beforeHtml !== afterHtml && afterHtml.length > 0,
        pressed: rangeBtns[1].getAttribute('aria-pressed'),
        firstUnpressed: rangeBtns[0].getAttribute('aria-pressed')
      };
      rangeBtns[0].click();
      await sleep(250);
    }

    // 5) 分页
    const next = document.querySelector('[data-next]');
    out.nextExists = !!next && !next.disabled;
    if (next) {
      next.click();
      await sleep(220);
      out.pageCurrent = ((document.querySelector('.pager__num[aria-current="page"]') || {}).textContent || '');
      out.pageItems = itemCount();
    }

    // 6) 刷新 -> 骨架屏
    const refresh = document.querySelector('#btn-refresh');
    out.hasRefresh = !!refresh;
    if (refresh) {
      refresh.click();
      await sleep(90);
      const t1 = document.querySelector('table');
      out.loadingBusy = t1 ? t1.getAttribute('aria-busy') : null;
      out.skeletonCount = document.querySelectorAll('.sk').length;
      await sleep(900);
      const t2 = document.querySelector('table');
      out.afterLoadingBusy = t2 ? t2.getAttribute('aria-busy') : null;
    }

    // 7) 伪交互单点验证
    const pseudo = document.querySelector('[data-pseudo]');
    out.hasPseudo = !!pseudo;
    if (pseudo) {
      pseudo.click();
      await sleep(90);
      out.modalVisible = visible('#modal');
      out.modalTitle = ((document.querySelector('#modal-title') || {}).textContent || '');
      const dialog = document.querySelector('#modal [role="dialog"]');
      out.modalRole = !!dialog;
      out.modalAriaModal = dialog ? dialog.getAttribute('aria-modal') : null;
      out.modalFocusInside = document.activeElement ? !!document.activeElement.closest('#modal') : false;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await sleep(90);
      out.modalClosedByEsc = !visible('#modal');
    }
    return out;
  })()`,

  anchors: `(async () => {
    // 只看"锚点导航组"：同一个 nav 里至少 2 个指向存在 id 的锚点（skip-link 不算）
    const navs = [...document.querySelectorAll('nav')].filter(n =>
      [...n.querySelectorAll('a[href^="#"]')].filter(a => {
        const h = a.getAttribute('href');
        return h && h.length > 1 && document.getElementById(h.slice(1));
      }).length >= 2);
    if (navs.length === 0) return null;
    const links = [...navs[0].querySelectorAll('a[href^="#"]')].filter(a => {
      const h = a.getAttribute('href');
      return h && h.length > 1 && document.getElementById(h.slice(1));
    });
    if (links.length < 2) return null;
    const out = { total: links.length, clickItems: [], scrollItems: [], focusTag: 'none', focusOnSection: false };

    // A. 点击锚点：点击后自身必须高亮 + aria-current（含贴底区块）
    for (const a of links) {
      a.click();
      await new Promise(r => setTimeout(r, 480));
      out.clickItems.push({
        href: a.getAttribute('href'),
        active: a.classList.contains('is-active'),
        current: a.getAttribute('aria-current')
      });
    }
    // 等点击抑制期过去，再测滚动
    await new Promise(r => setTimeout(r, 1100));

    const ae = document.activeElement;
    out.focusTag = ae ? ae.tagName.toLowerCase() : 'none';
    out.focusOnSection = !!ae && ae.tagName === 'SECTION';

    // B. 滚到"能顶到阈值线"的区块断言高亮；贴底的区块顶不上去，标记 unreachable
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    for (const a of links) {
      const t = document.getElementById(a.getAttribute('href').slice(1));
      const topAbs = t.getBoundingClientRect().top + window.scrollY;
      const want = Math.max(0, topAbs - 40);
      const reachable = want <= maxScroll - 4;
      window.scrollTo({ top: want, behavior: 'instant' });
      await new Promise(r => setTimeout(r, 340));
      out.scrollItems.push({
        href: a.getAttribute('href'),
        reachable,
        active: a.classList.contains('is-active'),
        current: a.getAttribute('aria-current')
      });
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    await new Promise(r => setTimeout(r, 240));
    return out;
  })()`,

  formValidation: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const forms = [...document.querySelectorAll('form')];
    if (!forms.length) return null;
    const results = [];
    for (const form of forms) {
      const controls = [...form.querySelectorAll('input, select, textarea')];
      const required = controls.filter(el => el.required &&
        ['submit', 'button', 'reset'].indexOf(el.type) === -1);
      if (required.length < 3) continue;
      // 表单在隐藏的 tabpanel 里时，先切到对应标签
      const panel = form.closest('[role="tabpanel"]');
      if (panel && panel.hidden) {
        const tab = document.querySelector('[role="tab"][aria-controls="' + panel.id + '"]');
        if (tab) { tab.click(); await sleep(240); }
      }
      const submitBtn = form.querySelector('#btn-submit, #btn-save, button[type="submit"]');
      if (!submitBtn) continue;
      const out = { formId: form.id || '', required: required.length };
      const modalEl = document.querySelector('#modal');

      // 先清空所有字段，保证「空提交」场景成立（编辑器类页面通常预填数据）
      for (const el of controls) {
        if (['submit', 'button', 'reset'].indexOf(el.type) !== -1) continue;
        if (el.type === 'checkbox' || el.type === 'radio') {
          if (el.checked) {
            el.checked = false;
            el.dispatchEvent(new Event('change', { bubbles: true }));
          }
          continue;
        }
        if (el.tagName === 'SELECT') {
          el.value = '';
          el.dispatchEvent(new Event('change', { bubbles: true }));
          continue;
        }
        el.value = '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      await sleep(180);

      // 1) 空表单提交：必须拦下、汇总错误、不弹"未实现"
      submitBtn.click();
      await sleep(900);
      out.invalidAfterEmpty = form.querySelectorAll('[aria-invalid="true"]').length;
      // 错误汇总可能在表单内，也可能在表单外（两种都支持）
      const summaryEl = form.querySelector('#error-summary, .error-summary') ||
        document.querySelector('#error-summary, .error-summary');
      out.errorSummaryVisible = !!summaryEl && !summaryEl.hidden &&
        summaryEl.getClientRects().length > 0 && getComputedStyle(summaryEl).display !== 'none';
      out.summaryItems = summaryEl
        ? summaryEl.querySelectorAll('#error-list li, .error-summary li').length : 0;
      const sumRect = summaryEl ? summaryEl.getBoundingClientRect() : null;
      const stickyBottom = (() => {
        let bottom = 0;
        document.querySelectorAll('*').forEach(el => {
          const st = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          if ((st.position === 'sticky' || st.position === 'fixed') &&
              r.top <= 4 && r.height > 10 && r.height <= 220 &&
              st.display !== 'none' && st.visibility !== 'hidden' &&
              r.width >= window.innerWidth * 0.4) {
            bottom = Math.max(bottom, r.bottom);
          }
        });
        return Math.round(bottom);
      })();
      out.summaryTop = sumRect ? Math.round(sumRect.top) : null;
      out.summaryBottom = sumRect ? Math.round(sumRect.bottom) : null;
      out.stickyBottom = stickyBottom;
      out.summaryFullyVisible = !!sumRect && sumRect.height > 0 &&
        sumRect.top >= stickyBottom - 1 && sumRect.bottom <= window.innerHeight + 1;
      out.focusIsSummary = !!(summaryEl && document.activeElement === summaryEl);
      const invalidRows = [...new Set(
        [...form.querySelectorAll('[aria-invalid="true"]')]
          .map(el => el.closest('[data-field]')).filter(Boolean))];
      out.invalidRows = invalidRows.length;
      out.rowsWithText = invalidRows.filter(row => {
        const err = row.querySelector('.field__error, .row__error, .textfield__error');
        return err && !err.hidden && err.textContent.trim().length > 0 &&
          err.getClientRects().length > 0;
      }).length;
      out.modalAfterEmpty = !!(modalEl && !modalEl.hidden);
      out.focusIdAfterEmpty = document.activeElement
        ? (document.activeElement.id || document.activeElement.tagName.toLowerCase()) : 'none';
      out.focusInForm = !!(document.activeElement && form.contains(document.activeElement));

      // 2) 按 data-demo-* 填入合法值
      let filled = 0, skipped = 0;
      for (const el of controls) {
        if (['submit', 'button', 'reset'].indexOf(el.type) !== -1) continue;
        if (el.type === 'checkbox') {
          if (el.getAttribute('data-demo-checked') === 'true' && !el.checked) {
            el.checked = true;
            el.dispatchEvent(new Event('change', { bubbles: true }));
            filled++;
          }
          continue;
        }
        if (el.type === 'radio') {
          const anyChecked = form.querySelector('input[name="' + el.name + '"]:checked');
          if (el.required && !anyChecked) {
            el.checked = true;
            el.dispatchEvent(new Event('change', { bubbles: true }));
            filled++;
          }
          continue;
        }
        const demo = el.getAttribute('data-demo-value');
        if (demo == null) { if (el.required) skipped++; continue; }
        el.value = demo;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        filled++;
      }
      out.filled = filled;
      out.skipped = skipped;
      await sleep(240);
      out.invalidAfterFill = form.querySelectorAll('[aria-invalid="true"]').length;

      // 3) 再提交：全部通过后才允许弹统一提示
      submitBtn.click();
      await sleep(440);
      out.modalAfterValid = !!modalEl && !modalEl.hidden;
      out.modalTitle = ((document.querySelector('#modal-title') || {}).textContent || '').trim();
      out.summaryStillVisible = !!summaryEl && !summaryEl.hidden;
      if (out.modalAfterValid) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await sleep(180);
        out.modalClosed = !!modalEl && modalEl.hidden;
      }
      results.push(out);
      if (results.length >= 2) break;
    }
    return results.length ? results : null;
  })()`,

  fillDemo: `(() => {
    const form = document.querySelector('form');
    if (!form) return 0;
    let filled = 0;
    form.querySelectorAll('input, select, textarea').forEach(el => {
      if (['submit', 'button', 'reset'].indexOf(el.type) !== -1) return;
      if (el.type === 'checkbox') {
        if (el.getAttribute('data-demo-checked') === 'true' && !el.checked) {
          el.checked = true;
          el.dispatchEvent(new Event('change', { bubbles: true }));
          filled++;
        }
        return;
      }
      if (el.type === 'radio') {
        const anyChecked = form.querySelector('input[name="' + el.name + '"]:checked');
        if (el.required && !anyChecked) {
          el.checked = true;
          el.dispatchEvent(new Event('change', { bubbles: true }));
          filled++;
        }
        return;
      }
      const demo = el.getAttribute('data-demo-value');
      if (demo == null) return;
      el.value = demo;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      filled++;
    });
    return filled;
  })()`,

  keyboardProbe: `(() => {
    const form = document.querySelector('form');
    if (!form) return null;
    const summaryEl = document.querySelector('#error-summary, .error-summary');
    const modalEl = document.querySelector('#modal');
    const ae = document.activeElement;
    const group = ae ? ae.closest('[data-group]') : null;
    return {
      summaryVisible: !!summaryEl && !summaryEl.hidden && summaryEl.getClientRects().length > 0,
      invalid: form.querySelectorAll('[aria-invalid="true"]').length,
      modalOpen: !!modalEl && !modalEl.hidden,
      modalTitle: ((document.querySelector('#modal-title') || {}).textContent || '').trim(),
      focusId: ae ? (ae.id || ae.tagName.toLowerCase()) : 'none',
      focusGroup: group ? group.getAttribute('data-group') : null
    };
  })()`,

  tabs: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    if (tabs.length < 2) return null;
    const panelOf = t => document.getElementById(t.getAttribute('aria-controls'));
    const selIndex = () => tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
    const start = selIndex();
    if (start === -1) return null;
    const other = tabs[(start + 1) % tabs.length];
    other.click();
    await sleep(220);
    const clickOk = other.getAttribute('aria-selected') === 'true' &&
      !panelOf(other).hidden && panelOf(tabs[start]).hidden;
    other.focus();
    other.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await sleep(220);
    const back = tabs[start];
    const arrowOk = back.getAttribute('aria-selected') === 'true' && !panelOf(back).hidden;
    back.click();
    await sleep(160);
    return { total: tabs.length, clickOk, arrowOk };
  })()`,

  passwordToggle: `(() => {
    const btn = document.querySelector('.textfield__toggle');
    if (!btn) return null;
    const field = btn.closest('.textfield');
    const input = field ? field.querySelector('.textfield__input') : null;
    if (!input) return null;
    const before = input.type;
    btn.click();
    const after = input.type;
    const pressed = btn.getAttribute('aria-pressed');
    btn.click();
    return { before, after, pressed, restored: input.type };
  })()`,

  captcha: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const btn = document.getElementById('btn-captcha');
    const codeEl = document.getElementById('captcha-code');
    if (!btn || !codeEl) return null;
    const before = codeEl.textContent.trim();
    btn.click();
    await sleep(160);
    const after = codeEl.textContent.trim();
    return { before, after, changed: before !== after, digits: /^\\d{4}$/.test(after) };
  })()`,

  fontSize: `(() => {
    const btns = [...document.querySelectorAll('[data-font-size]')];
    if (btns.length < 2) return null;
    const target = document.querySelector('[data-reading]') ||
      document.querySelector('article') || document.querySelector('main');
    if (!target) return null;
    const sizes = {};
    for (const b of btns) {
      b.click();
      sizes[b.getAttribute('data-font-size')] = parseFloat(getComputedStyle(target).fontSize);
    }
    const pressed = btns.filter(b => b.getAttribute('aria-pressed') === 'true').length;
    const def = btns.filter(b => b.getAttribute('data-font-size') === 'default')[0] || btns[0];
    def.click();
    const restored = parseFloat(getComputedStyle(target).fontSize);
    return {
      keys: Object.keys(sizes),
      values: Object.values(sizes),
      distinct: new Set(Object.values(sizes)).size,
      pressed,
      restored
    };
  })()`,

  backToTop: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const btn = document.getElementById('btn-top');
    if (!btn) return null;
    window.scrollTo({ top: 0, behavior: 'instant' });
    await sleep(320);
    const beforeHidden = btn.hidden;
    window.scrollTo({ top: 1400, behavior: 'instant' });
    await sleep(320);
    const visibleAfterScroll = !btn.hidden && btn.getClientRects().length > 0;
    btn.click();
    await sleep(1400);
    return { beforeHidden, visibleAfterScroll, finalY: Math.round(window.scrollY) };
  })()`,

  readingProgress: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const pct = document.getElementById('progress-percent');
    const bar = document.getElementById('progress-bar');
    if (!pct || !bar) return null;
    window.scrollTo({ top: 0, behavior: 'instant' });
    await sleep(280);
    const startText = (pct.textContent || '').trim();
    const startWidth = parseFloat(getComputedStyle(bar).width) || 0;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    await sleep(380);
    const endText = (pct.textContent || '').trim();
    const endWidth = parseFloat(getComputedStyle(bar).width) || 0;
    return {
      startText, endText, startWidth, endWidth,
      endPct: parseInt(endText, 10),
      changed: startText !== endText,
      grew: endWidth > startWidth
    };
  })()`,

  docSearch: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const input = document.getElementById('doc-search');
    if (!input) return null;
    const empty = document.getElementById('doc-empty');
    const visibleLinks = () => [...document.querySelectorAll('.doc-nav__link')]
      .filter(a => a.getClientRects().length > 0).length;
    const before = visibleLinks();
    input.value = '__不存在的文档__';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(320);
    const after = visibleLinks();
    const emptyVisible = !!empty && !empty.hidden && empty.getClientRects().length > 0;
    const clear = document.getElementById('btn-clear-empty') || document.getElementById('btn-clear-search');
    if (clear) clear.click();
    await sleep(320);
    return { before, after, emptyVisible, restored: visibleLinks() };
  })()`,

  versionSwitch: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const sel = document.querySelector('[data-version-select]');
    if (!sel || sel.options.length < 2) return null;
    const label = document.querySelector('[data-version-label]');
    const cell = document.getElementById('param-page-size');
    const notice = document.getElementById('version-notice');
    const beforeLabel = label ? label.textContent.trim() : '';
    const beforeCell = cell ? cell.textContent.trim() : '';
    const beforeNotice = notice ? notice.textContent.trim() : '';
    sel.value = sel.options[1].value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(260);
    const out = {
      beforeLabel,
      afterLabel: label ? label.textContent.trim() : '',
      cellChanged: (cell ? cell.textContent.trim() : '') !== beforeCell,
      noticeChanged: (notice ? notice.textContent.trim() : '') !== beforeNotice
    };
    sel.value = sel.options[0].value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(200);
    return out;
  })()`,

  copyCode: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const btn = document.querySelector('.code-copy');
    if (!btn) return null;
    const label = btn.querySelector('.code-copy__label');
    const before = label ? label.textContent.trim() : '';
    btn.click();
    await sleep(700);
    const after = label ? label.textContent.trim() : '';
    return { before, after, ok: after === '已复制' || after === '复制失败' };
  })()`,

  chartTooltip: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const point = document.querySelector('[data-chart-point]');
    const tip = document.getElementById('chart-tip');
    if (!point || !tip) return null;
    point.focus();
    await sleep(260);
    const visible = !tip.hidden && tip.getClientRects().length > 0;
    const text = (tip.textContent || '').trim();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(220);
    return { visible, text, closed: tip.hidden };
  })()`,

  kpiConsistency: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const btns = [...document.querySelectorAll('[data-range]')];
    const amount = document.querySelector('[data-kpi="amount"]');
    if (btns.length < 2 || !amount) return null;
    const points = () => [...document.querySelectorAll('[data-chart-point]')]
      .map(p => Number(p.getAttribute('data-value')));
    const sum = arr => arr.reduce((a, b) => a + b, 0);
    const out = { checks: [] };
    for (const idx of [0, btns.length - 1]) {
      btns[idx].click();
      await sleep(400);
      const vals = points();
      out.checks.push({
        count: vals.length,
        sum: Math.round(sum(vals) * 10) / 10,
        kpi: Number(amount.getAttribute('data-value'))
      });
    }
    const pcts = [...document.querySelectorAll('[data-channel-percent]')]
      .map(el => parseFloat(el.textContent));
    out.pctSum = Math.round(pcts.reduce((a, b) => a + b, 0) * 10) / 10;
    btns[0].click();
    await sleep(300);
    return out;
  })()`,

  chipFilter: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const chips = [...document.querySelectorAll('[data-filter-chip]')];
    if (chips.length < 2) return null;
    const count = () => document.querySelectorAll('#cards .card').length;
    const total = () => {
      const el = document.getElementById('result-count');
      const m = el ? (el.textContent || '').match(/\\d+/) : null;
      return m ? Number(m[0]) : -1;
    };
    const before = total();
    const beforeCards = count();
    chips[1].click();
    await sleep(320);
    const after = total();
    const afterCards = count();
    const pressed = chips.filter(c => c.getAttribute('aria-pressed') === 'true').length;
    chips[0].click();
    await sleep(320);
    return { before, beforeCards, after, afterCards, pressed, restored: total() };
  })()`,

  bookmark: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const btn = document.querySelector('[data-bookmark]');
    if (!btn) return null;
    const before = btn.getAttribute('aria-pressed');
    const beforeLabel = btn.getAttribute('aria-label') || '';
    btn.click();
    await sleep(180);
    const after = btn.getAttribute('aria-pressed');
    const afterLabel = btn.getAttribute('aria-label') || '';
    btn.click();
    await sleep(180);
    return { before, after, beforeLabel, afterLabel, restored: btn.getAttribute('aria-pressed') };
  })()`,

  metricSwitch: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const chips = [...document.querySelectorAll('[data-metric]')];
    if (chips.length < 2) return null;
    const chart = document.getElementById('trend-chart');
    const hint = document.getElementById('trend-hint');
    if (!chart) return null;
    const beforeHtml = chart.innerHTML;
    const beforeHint = hint ? hint.textContent : '';
    chips[1].click();
    await sleep(380);
    const pts = [...document.querySelectorAll('[data-chart-point]')]
      .map(p => Number(p.getAttribute('data-value')));
    const sum = Math.round(pts.reduce((a, b) => a + b, 0) * 10) / 10;
    const kpi = document.querySelector('[data-kpi="revenue"]');
    const pressed = chips.filter(c => c.getAttribute('aria-pressed') === 'true').length;
    const out = {
      chartChanged: chart.innerHTML !== beforeHtml,
      hintChanged: (hint ? hint.textContent : '') !== beforeHint,
      pressed,
      count: pts.length,
      sum,
      kpi: kpi ? Number(kpi.getAttribute('data-value')) : -1
    };
    chips[0].click();
    await sleep(320);
    return out;
  })()`,

  legendToggle: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const btns = [...document.querySelectorAll('[data-legend]')];
    if (btns.length < 2) return null;
    const prevBtn = btns.filter(b => b.getAttribute('data-legend') === 'prev')[0] || btns[1];
    const curBtn = btns.filter(b => b.getAttribute('data-legend') === 'cur')[0] || btns[0];
    const series = () => document.querySelector('[data-series="prev"]');
    const before = prevBtn.getAttribute('aria-pressed');
    prevBtn.click();
    await sleep(280);
    const el = series();
    const hiddenNow = el ? getComputedStyle(el).display === 'none' : false;
    const after = prevBtn.getAttribute('aria-pressed');
    prevBtn.click();
    await sleep(280);
    const el2 = series();
    return {
      before, after, hiddenNow, restored: prevBtn.getAttribute('aria-pressed'),
      visibleAgain: el2 ? getComputedStyle(el2).display !== 'none' : false,
      curBefore: curBtn.getAttribute('aria-pressed')
    };
  })()`,

  livePreview: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const titleInput = document.getElementById('field-title');
    const previewTitle = document.getElementById('preview-title');
    const summaryInput = document.getElementById('field-summary');
    const previewSummary = document.getElementById('preview-summary');
    if (!titleInput || !previewTitle) return null;
    const reset = document.getElementById('btn-reset');
    if (reset) { reset.click(); await sleep(200); }
    const beforeTitle = previewTitle.textContent.trim();
    const beforeSummary = previewSummary ? previewSummary.textContent.trim() : '';
    titleInput.value = '实时预览测试标题';
    titleInput.dispatchEvent(new Event('input', { bubbles: true }));
    if (summaryInput) {
      summaryInput.value = '实时预览测试摘要，用来确认右侧同步更新。';
      summaryInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await sleep(300);
    const afterTitle = previewTitle.textContent.trim();
    const afterSummary = previewSummary ? previewSummary.textContent.trim() : '';
    const out = {
      beforeTitle,
      afterTitle,
      titleChanged: afterTitle !== beforeTitle && afterTitle.indexOf('实时预览测试标题') !== -1,
      summaryChanged: afterSummary !== beforeSummary && afterSummary.indexOf('实时预览测试摘要') !== -1
    };
    if (reset) { reset.click(); await sleep(200); }
    return out;
  })()`,

  recordSwitch: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const title = document.getElementById('field-title');
    const preview = document.getElementById('preview-title');
    if (!title || !preview) return null;
    const reset = document.getElementById('btn-reset');
    if (reset) { reset.click(); await sleep(220); }
    const items = [...document.querySelectorAll('[data-record]')];
    if (items.length < 2) return null;
    const firstVal = title.value;
    const firstPreview = preview.textContent.trim();
    items[1].click();
    await sleep(320);
    const secondVal = title.value;
    const secondPreview = preview.textContent.trim();
    const active = [...document.querySelectorAll('[data-record]')]
      .filter(i => i.getAttribute('aria-current') === 'true').length;
    const afterSwitch = [...document.querySelectorAll('[data-record]')];
    afterSwitch[0].click();
    await sleep(320);
    return {
      count: items.length,
      firstVal, secondVal, firstPreview, secondPreview,
      active,
      backVal: title.value
    };
  })()`,

  previewMode: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const btns = [...document.querySelectorAll('[data-preview-mode]')];
    if (btns.length < 2) return null;
    const frame = document.getElementById('preview-frame');
    if (!frame) return null;
    const beforeWidth = frame.getBoundingClientRect().width;
    btns[1].click();
    await sleep(320);
    const afterWidth = frame.getBoundingClientRect().width;
    const pressed = btns.filter(b => b.getAttribute('aria-pressed') === 'true').length;
    const mode = frame.getAttribute('data-mode');
    btns[0].click();
    await sleep(320);
    return {
      beforeWidth: Math.round(beforeWidth),
      afterWidth: Math.round(afterWidth),
      changed: Math.abs(afterWidth - beforeWidth) > 4,
      pressed, mode,
      restored: btns[0].getAttribute('aria-pressed')
    };
  })()`,

  pricingToggle: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const btns = [...document.querySelectorAll('[data-plan-toggle]')];
    const cards = [...document.querySelectorAll('[data-plan][data-monthly]')];
    if (btns.length < 2 || cards.length === 0) return null;
    const read = () => cards.map(c => ({
      monthly: Number(c.getAttribute('data-monthly')),
      shown: Number(((c.querySelector('[data-price]') || {}).textContent || '').replace(/[^\\d]/g, '')),
      unit: ((c.querySelector('[data-price-unit]') || {}).textContent || '').trim(),
      note: ((c.querySelector('[data-price-note]') || {}).textContent || '').trim()
    }));
    const monthlyState = read();
    btns[1].click();
    await sleep(300);
    const annualState = read();
    const pressed = btns.filter(b => b.getAttribute('aria-pressed') === 'true').length;
    btns[0].click();
    await sleep(240);
    return { monthlyState, annualState, pressed, restored: read() };
  })()`,

  carousel: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const text = document.getElementById('quote-text');
    const idxEl = document.getElementById('quote-index');
    const next = document.querySelector('[data-carousel-next]');
    const prev = document.querySelector('[data-carousel-prev]');
    const dots = [...document.querySelectorAll('[data-carousel-dot]')];
    if (!text || !idxEl || !next) return null;
    const before = text.textContent.trim();
    const beforeIdx = idxEl.textContent.trim();
    next.click();
    await sleep(240);
    const after = text.textContent.trim();
    const afterIdx = idxEl.textContent.trim();
    next.click();
    await sleep(240);
    const third = text.textContent.trim();
    const activeDots = dots.filter(d => d.getAttribute('aria-current') === 'true').length;
    if (prev) { prev.click(); await sleep(240); }
    return {
      before, after, third, beforeIdx, afterIdx,
      changed: after !== before,
      thirdChanged: third !== after,
      total: dots.length, activeDots,
      back: text.textContent.trim()
    };
  })()`,

  stickyClearance: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const links = [...document.querySelectorAll('nav a[href^="#"]')].filter(a => {
      const id = a.getAttribute('href').slice(1);
      return id && document.getElementById(id);
    });
    if (links.length < 2) return null;
    const stickyBottom = () => {
      let bottom = 0;
      document.querySelectorAll('*').forEach(el => {
        const st = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if ((st.position === 'sticky' || st.position === 'fixed') &&
            r.top <= 4 && r.height > 10 && r.height <= 220 &&
            st.display !== 'none' && st.visibility !== 'hidden' &&
            r.width >= window.innerWidth * 0.4) {
          bottom = Math.max(bottom, r.bottom);
        }
      });
      return Math.round(bottom);
    };
    const barEl = [...document.querySelectorAll('.anchors, .nav')]
      .filter(el => getComputedStyle(el).position === 'sticky')[0] || null;
    const results = [];
    for (const a of links) {
      const id = a.getAttribute('href').slice(1);
      const target = document.getElementById(id);
      if (!target) continue;
      window.scrollTo({ top: 0, behavior: 'instant' });
      await sleep(120);
      a.click();
      await sleep(950);
      const rect = target.getBoundingClientRect();
      results.push({
        id,
        top: Math.round(rect.top),
        stickyBottom: stickyBottom(),
        atBottom: Math.abs(document.documentElement.scrollHeight - (window.scrollY + window.innerHeight)) < 4
      });
    }
    return {
      barOverflow: barEl ? { scrollWidth: barEl.scrollWidth, clientWidth: barEl.clientWidth } : null,
      results
    };
  })()`,

  initialSpy: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const links = [...document.querySelectorAll('nav a[href^="#"]')].filter(a => {
      const id = a.getAttribute('href').slice(1);
      return id && document.getElementById(id);
    });
    if (links.length < 2) return null;
    window.scrollTo({ top: 0, behavior: 'instant' });
    await sleep(320);
    const active = links.filter(a => a.classList.contains('is-active') || a.getAttribute('aria-current') === 'true');
    return {
      count: active.length,
      info: active.map(a => {
        const t = document.getElementById(a.getAttribute('href').slice(1));
        const r = t.getBoundingClientRect();
        return { href: a.getAttribute('href'), top: Math.round(r.top), inView: r.top < window.innerHeight && r.bottom > 0 };
      })
    };
  })()`,

  chartTicks: `(() => {
    const svgs = [...document.querySelectorAll('svg')].filter(s => s.querySelectorAll('text').length >= 3);
    const out = [];
    for (const svg of svgs) {
      const allTexts = [...svg.querySelectorAll('text')];
      const axisTexts = allTexts.filter(t => t.getAttribute('text-anchor') === 'end');
      const source = axisTexts.length >= 3 ? axisTexts : allTexts;
      const texts = source.map(t => t.textContent.trim());
      const nums = texts.filter(t => /^-?[\\d,]+(\\.\\d+)?$/.test(t)).map(t => Number(t.replace(/,/g, '')));
      if (nums.length < 3) continue;
      const diffs = nums.slice(1).map((n, i) => Math.round((n - nums[i]) * 1000) / 1000);
      const step = diffs.length ? Math.abs(diffs[0]) : 0;
      const stepOk = step > 0 && diffs.every(d => Math.abs(Math.abs(d) - step) < 1e-6);
      const exp = step > 0 ? Math.pow(10, Math.floor(Math.log10(step))) : 1;
      const f = step > 0 ? step / exp : 0;
      const niceOk = [1, 2, 5, 10].some(k => Math.abs(f - k) < 0.01);
      const hasComma = texts.some(t => t.includes(','));
      const commaOk = !nums.some(n => Math.abs(n) >= 1000) || hasComma;
      out.push({ count: nums.length, values: nums.slice(0, 6), step, ok: stepOk && niceOk && commaOk, hasComma });
    }
    return out.length ? out : null;
  })()`,

  listCount: `(() => {
    const countEl = document.getElementById('result-count');
    if (!countEl) return null;
    const m = (countEl.textContent || '').match(/\\d+/);
    if (!m) return null;
    const n = Number(m[0]);
    const list = document.querySelector('#log-list, #alert-list, .logs, .alerts');
    if (!list) return null;
    const sel = document.getElementById('status');
    return { n, items: list.children.length, allValue: sel ? sel.value === '' : true, selectId: sel ? sel.id : '' };
  })()`,

  codeHint: `(() => {
    const blocks = [...document.querySelectorAll('.code-block, .code-tabs__panel')];
    const out = [];
    for (const block of blocks) {
      const pre = block.querySelector('pre');
      if (!pre) continue;
      const scrollable = pre.scrollWidth > pre.clientWidth + 1;
      const copy = block.querySelector('.code-copy');
      let overlap = false;
      if (copy) {
        const br = copy.getBoundingClientRect();
        const pr = pre.getBoundingClientRect();
        overlap = !(br.right <= pr.left + 2 || br.left >= pr.right - 2 ||
          br.bottom <= pr.top + 2 || br.top >= pr.bottom - 2);
      }
      const scope = block.closest('.code-block') || block;
      const hint = scope.querySelector('.code-hint') || block.querySelector('.code-hint');
      const hintVisible = !!hint && !hint.hidden && hint.getClientRects().length > 0 && hint.textContent.trim().length >= 6;
      const fade = scope.querySelector('.code-block__fade');
      out.push({
        scrollable,
        overlap,
        hintVisible,
        fadeOpacity: fade ? Number(getComputedStyle(fade).opacity) : -1
      });
    }
    return out.length ? out : null;
  })()`,

  themeSelect: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const trigger = document.querySelector('[data-theme-select]');
    const menu = document.getElementById('theme-menu');
    if (!trigger || !menu) return null;
    const items = [...menu.querySelectorAll('[data-theme-value]')];
    const values = items.map(i => i.getAttribute('data-theme-value'));
    const root = document.documentElement;
    const label = () => trigger.getAttribute('aria-label') || '';
    const readStored = () => { try { return localStorage.getItem('theme'); } catch (e) { return null; } };
    const currentText = () => ((trigger.querySelector('[data-theme-current]') || {}).textContent || '').trim();
    const state = () => ({
      theme: root.dataset.theme || '',
      choice: root.dataset.themeChoice || '',
      stored: readStored(),
      label: label(),
      current: currentText(),
      expanded: trigger.getAttribute('aria-expanded'),
      menuHidden: menu.hidden
    });
    const initial = state();
    trigger.click();
    await sleep(160);
    const opened = state();
    const darkItem = items.filter(i => i.getAttribute('data-theme-value') === 'dark')[0];
    darkItem.click();
    await sleep(340);
    const afterDark = state();
    trigger.click();
    await sleep(160);
    const checkedDark = items.filter(i => i.getAttribute('aria-checked') === 'true')
      .map(i => i.getAttribute('data-theme-value'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(160);
    const afterEsc = state();
    trigger.click();
    await sleep(160);
    items.filter(i => i.getAttribute('data-theme-value') === 'light')[0].click();
    await sleep(340);
    const afterLight = state();
    return {
      optionCount: items.length,
      values,
      initial, opened, afterDark, checkedDark, afterEsc, afterLight,
      hasThemeCss: !!document.querySelector('link[href*="theme.css"]'),
      hasThemeJs: !!window.dshTheme
    };
  })()`,

  focusWalk: `(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return { none: true };
    const st = getComputedStyle(el);
    const visibleRing = (st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) >= 2) ||
                        (st.boxShadow && st.boxShadow !== 'none');
    return {
      tag: el.tagName.toLowerCase(),
      cls: typeof el.className === 'string' ? el.className.trim().split(/\\s+/).join('.') : '',
      id: el.id || '',
      name: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24),
      visibleRing,
      focusVisible: (() => { try { return el.matches(':focus-visible'); } catch (e) { return true; } })(),
      outline: st.outlineStyle + ' ' + st.outlineWidth + ' ' + st.outlineColor,
      boxShadow: st.boxShadow === 'none' ? '' : 'yes'
    };
  })()`,

  footnote: `(() => {
    const p = document.querySelector('.footnote');
    if (!p) return { exists: false };
    const t = (p.innerText || p.textContent || '').replace(/\\s+/g, ' ').trim();
    const m = t.match(/除(.+?)外/);
    const r = p.getBoundingClientRect();
    return {
      exists: true,
      text: t,
      hasDemoData: t.indexOf('演示用假数据') !== -1,
      hasExcept: !!m,
      exceptList: m ? m[1].split(/[、,，]/).map(s => s.trim()).filter(Boolean) : [],
      bottom: Math.round(r.bottom + window.scrollY),
      rendered: r.height > 0 && getComputedStyle(p).visibility !== 'hidden'
    };
  })()`,

  scrollHint: `(() => {
    const wrap = document.querySelector('#table-wrap');
    const hint = document.querySelector('#table-hint');
    const fade = document.querySelector('.table-scroll__fade');
    if (!wrap) return { hasWrap: false };
    const scrollable = wrap.scrollWidth > wrap.clientWidth + 1;
    return {
      hasWrap: true,
      scrollable,
      overflow: wrap.scrollWidth - wrap.clientWidth,
      hintExists: !!hint,
      hintVisible: !!hint && hint.getClientRects().length > 0,
      hintText: hint ? (hint.textContent || '').trim() : '',
      fadeOpacity: fade ? Number(getComputedStyle(fade).opacity) : -1
    };
  })()`,

  clickableAudit: `(() => {
    // "真交互"白名单：必须逐一对应 meta.json 的 interactions
    const REAL = [
      '.skip-link', '#btn-menu', '#btn-refresh', '#btn-sort-login', '#btn-reset',
      '#check-all', '.row-check', '#btn-clear-sel', '#btn-clear-filters', '#page-size',
      '[data-prev]', '[data-next]', '.pager__num', '#modal-ok', '.modal__scrim',
      '.nav__link[aria-current="page"]', '#q', '#dept', '#role', '#status', '#sort',
      '#filters button[type="submit"]', '[data-view]', '#btn-more-fields', '#btn-log-more',
      '[data-range]', '[aria-expanded][aria-controls]',
      'form input', 'form select', 'form textarea', 'form button[type="submit"]',
      '#btn-submit', '#btn-save', '#btn-reset',
      '[role="tab"]', '.textfield__toggle', '#btn-captcha', '[data-font-size]', '#btn-top',
      '#doc-search', '#btn-clear-search', '#btn-clear-empty', '#doc-version', '.code-copy',
      '#btn-clear-q',
      '[data-chart-point]', '[data-filter-chip]', '[data-bookmark]',
      '[data-metric]', '[data-legend]', '[data-record]', '[data-preview-mode]',
      '[data-plan-toggle]', '[data-carousel-prev]', '[data-carousel-next]', '[data-carousel-dot]',
      '[data-theme-select]', '[data-theme-value]',
      'a[href^="#"]:not([data-pseudo])'
    ].join(',');
    const els = [...document.querySelectorAll('button, a[href], input, select, [data-modal-close]')];
    const unknown = [];
    let pseudo = 0, real = 0, disabled = 0;
    els.forEach(el => {
      if (el.disabled) { disabled++; return; }
      if (el.closest('[data-pseudo]')) { pseudo++; return; }
      if (el.matches(REAL)) { real++; return; }
      unknown.push(el.tagName.toLowerCase() +
        (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).join('.') : '') +
        (el.id ? '#' + el.id : '') + ' “' + (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 12) + '”');
    });
    return { total: els.length, pseudo, real, disabled, unknown };
  })()`,

  pseudoSweep: `(async () => {
    const out = { attempted: 0, skippedDisabled: [], failed: [], titles: {} };
    const nodes = [...document.querySelectorAll('[data-pseudo]')];
    for (const node of nodes) {
      if (node.disabled) { out.skippedDisabled.push(node.getAttribute('data-pseudo')); continue; }
      node.click();
      await new Promise(r => setTimeout(r, 20));
      const modal = document.querySelector('#modal');
      const title = (document.querySelector('#modal-title') || {}).textContent || '';
      const shown = !!modal && !modal.hidden && modal.getClientRects().length > 0;
      out.attempted++;
      out.titles[title] = (out.titles[title] || 0) + 1;
      if (!shown || title !== '样板页面，功能未实现') {
        out.failed.push((node.getAttribute('data-pseudo') || node.tagName) + ' → shown=' + shown + ' title=“' + title + '”');
      }
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await new Promise(r => setTimeout(r, 15));
    }
    const left = document.querySelector('#modal');
    out.allClosed = !!left && (left.hidden === true || getComputedStyle(left).display === 'none');
    return out;
  })()`,

  pageMetrics: `(() => {
    const f = document.querySelector('.footnote');
    return {
      scrollHeight: document.documentElement.scrollHeight,
      clientWidth: document.documentElement.clientWidth,
      footnoteBottom: f ? Math.round(f.getBoundingClientRect().bottom + window.scrollY) : null
    };
  })()`
};

function waitForLoad(cdp, timeout = 8000) {
  return new Promise((resolve) => {
    let done = false;
    cdp.on('Page.loadEventFired', () => { if (!done) { done = true; resolve(); } });
    setTimeout(() => { if (!done) { done = true; resolve(); } }, timeout);
  });
}

function pngSize(buf) {
  // PNG IHDR：宽高在 16..24 字节，大端
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

async function pressKey(cdp, { key, code, keyCode, modifiers = 0 }) {
  const base = { key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode, modifiers };
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

/* ------------------------------------------------------------------ */
/* 主流程                                                              */
/* ------------------------------------------------------------------ */
let chrome;
let cdp;
const consoleErrors = [];
const pageErrors = [];
const requests = [];
const failedRequests = [];

try {
  await fs.access(htmlPath);
  let meta = {};
  try {
    meta = JSON.parse(await fs.readFile(path.join(sampleDir, 'meta.json'), 'utf8'));
  } catch {
    meta = {};
  }
  const strategy = String(meta.layout_width_strategy || 'responsive');
  const launched = await launch();
  chrome = launched.child;

  const ws = await new Promise((resolve, reject) => {
    const socket = new WebSocket(launched.wsUrl);
    socket.addEventListener('open', () => resolve(socket));
    socket.addEventListener('error', reject);
  });
  cdp = new CDP(ws);

  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') {
      consoleErrors.push(p.args.map((a) => a.value ?? a.description ?? a.type).join(' '));
    }
  });
  cdp.on('Runtime.exceptionThrown', (p) => {
    pageErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || '未捕获异常');
  });
  cdp.on('Network.requestWillBeSent', (p) => requests.push(p.request.url));
  cdp.on('Network.loadingFailed', (p) => {
    failedRequests.push(`${p.type} ${p.errorText} ${p.requestId}`);
  });

  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');

  const loadPromise = new Promise((resolve) => {
    let done = false;
    cdp.on('Page.loadEventFired', () => { if (!done) { done = true; resolve(); } });
    setTimeout(() => { if (!done) { done = true; resolve(); } }, 8000);
  });
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 900, deviceScaleFactor: 1, mobile: false
  });
  await cdp.send('Page.navigate', { url: fileUrl });
  await loadPromise;
  await evaluate(cdp, 'document.fonts.ready.then(() => true)', true).catch(() => {});
  await sleep(350);

  /* ---------- 静态结构 ---------- */
  const s = await evaluate(cdp, IN_PAGE.structure);
  record('红线', 'V16 基础语义', s.lang === 'zh-CN' && !!s.title && s.viewport,
    `lang=${s.lang} title="${s.title}" viewport=${s.viewport}`);
  record('红线', 'V04 图标/图片替代文本', s.imgsNoAlt === 0 && s.brokenUse.length === 0,
    `无 alt 的 img：${s.imgsNoAlt}，未解析的图标引用：${s.brokenUse.join(',') || '无'}`);
  record('红线', 'V21 锚点目标存在', s.brokenAnchors.length === 0,
    s.brokenAnchors.length
      ? `href 指向的 id 不存在：${[...new Set(s.brokenAnchors)].join(', ')}`
      : '所有页内锚点都有对应 id');
  record('红线', 'V13 标题层级', s.h1 === 1, `h1 数量 = ${s.h1}`);
  const noDrawer = s.menuBtnDisplay === 'missing';
  record('红线', '§7.4 桌面端不出现抽屉按钮', noDrawer || s.menuBtnDisplay === 'none',
    noDrawer ? '本样板无侧栏抽屉（阅读型布局）' : `#btn-menu display=${s.menuBtnDisplay}（≤1024 才应显示）`);
  const seq = s.headingSeq;
  let jump = null;
  for (let i = 1; i < seq.length; i++) {
    if (seq[i] - seq[i - 1] > 1) { jump = `${seq[i - 1]} → ${seq[i]}`; break; }
  }
  record('建议', 'V13 不跳级', !jump, jump ? `存在跳级：${jump}` : `标题序列 ${seq.join(',')}`);

  /* ---------- 可访问名称 ---------- */
  const named = await evaluate(cdp, IN_PAGE.a11yNames);
  record('红线', 'V04 控件可访问名称', named.unnamed.length === 0,
    named.unnamed.length ? `无名称控件：${named.unnamed.join(' / ')}` : `可见可聚焦元素 ${named.visible} 个均有名称`);

  /* ---------- V19 底部说明条 ---------- */
  const foot = await evaluate(cdp, IN_PAGE.footnote);
  record('红线', 'V19 底部说明条存在', !!(foot.exists && foot.rendered),
    foot.exists ? foot.text : '缺少 .footnote 说明条');
  record('红线', 'V19 说明条含「演示用假数据」与「除……外」',
    !!(foot.hasDemoData && foot.hasExcept),
    foot.hasExcept ? `除：${foot.exceptList.join(' / ')}` : '缺「除……外」清单');
  const interactions = Array.isArray(meta.interactions) ? meta.interactions : [];
  const unlisted = foot.hasExcept
    ? foot.exceptList.filter((item) => !interactions.some((line) => String(line).includes(item)))
    : [];
  record('红线', 'V19 除…外清单在 interactions 里都有对应',
    foot.hasExcept && unlisted.length === 0 && interactions.length > 0,
    unlisted.length ? `说明条写了但 interactions 没有：${unlisted.join(' / ')}`
      : `${foot.exceptList.length} 项全部落在 interactions（共 ${interactions.length} 条）`);

  /* ---------- V20 可点元素分类：不许有第三个去处 ---------- */
  const audit = await evaluate(cdp, IN_PAGE.clickableAudit);
  record('红线', 'V20 无可点元素缺归属', audit.unknown.length === 0,
    audit.unknown.length ? `既非真交互也非伪交互：${audit.unknown.join(' / ')}`
      : `${audit.total} 个可点元素：真交互 ${audit.real}、伪交互 ${audit.pseudo}、禁用 ${audit.disabled}`);
  const pseudoList = Array.isArray(meta.pseudo_interactions) ? meta.pseudo_interactions : [];
  record('红线', 'V20 meta 两个清单都存在且非空',
    interactions.length > 0 && pseudoList.length > 0,
    `interactions ${interactions.length} 条 / pseudo_interactions ${pseudoList.length} 条`);
  const pseudoTriggers = pseudoList.map((p) => String(p.trigger || '')).join(' ');
  const pseudoTokens = [...pseudoTriggers.matchAll(/「([^」]+)」/g)].map((m) => m[1]);
  const overlap = pseudoTokens.filter((token) => interactions.some((line) => String(line).includes(token)));
  record('红线', 'V20 两个清单无重叠', overlap.length === 0,
    overlap.length ? `既真做又弹提示：${overlap.join(' / ')}` : '无重叠');

  /* ---------- 多宽度横向溢出（按 meta 的宽度策略判定） ---------- */
  let fixedLayoutWidth = 0;
  for (const w of [1440, 1200, 1024, 768, 640, 375, 320]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: w, height: 900, deviceScaleFactor: 1, mobile: false
    });
    await sleep(160);
    const o = await evaluate(cdp, IN_PAGE.overflow);
    if (w === 1440) { fixedLayoutWidth = o.layoutWidth || 0; }

    if (strategy === 'fixed') {
      if (w === 1440) {
        const ok = o.scrollWidth <= o.clientWidth;
        record('红线', 'V07 1440×900 无横向滚动', ok,
          ok ? `1440 宽下无横向滚动（固定 ${fixedLayoutWidth}px 容器居中、两侧留白）`
             : `1440px 溢出 ${o.scrollWidth - o.clientWidth}px`);
      } else {
        const sameWidth = fixedLayoutWidth > 0 && Math.abs((o.layoutWidth || 0) - fixedLayoutWidth) <= 1;
        const scrolls = o.scrollWidth > o.clientWidth;
        const expectScroll = w < fixedLayoutWidth;
        record('建议', `V07 ${w}px 固定宽度策略`, sameWidth && (expectScroll ? scrolls : !scrolls),
          `${expectScroll ? '窄于固定宽度 → 按设计出横向滚动' : '宽于固定宽度 → 无横向滚动'}；` +
          `布局宽 ${o.layoutWidth}px（保持 ${fixedLayoutWidth}px，未压缩变形）`);
      }
      continue;
    }

    const ok = o.scrollWidth <= o.clientWidth;
    const detail = ok ? `${w}px 无横向滚动` :
      `${w}px 溢出 ${o.scrollWidth - o.clientWidth}px：${o.offenders.map((x) => x.sel + '@' + x.right).join(', ')}`;
    const isRed = w === 1440 || w === 320;
    record(isRed ? '红线' : '建议',
      w === 1440 ? 'V07 1440×900 无横向滚动'
        : (w === 320 ? 'V07 320px 不破版（小屏不得横向溢出）' : `V07 ${w}px 不破版`),
      ok, detail);
  }
  if (strategy === 'fixed') {
    record('建议', '§7.4 窄屏重排 / 横滑提示', true,
      'fixed 策略：不做窄屏重排、不需要表格横滑提示（窄屏横向滚动是设计要求）');
  } else {
  /* ---------- §7.4 窄屏可横滑暗示（渐变 + 文字，不只靠颜色） ---------- */
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 375, height: 900, deviceScaleFactor: 1, mobile: false
  });
  await sleep(200);
  // §7.4 建议级：窄屏每页条数要收敛，别让手机用户滑很久
  const narrow = await evaluate(cdp, `(() => {
    const cards = document.querySelectorAll('#cards .card').length;
    const rows = document.querySelectorAll('#tbody tr').length;
    return { cards, rows, items: Math.max(cards, rows),
      pages: document.querySelectorAll('.pager__num').length,
      scrollHeight: document.documentElement.scrollHeight };
  })()`);
  if (narrow.pages > 1) {
    const narrowOk = narrow.cards > 0 ? narrow.items <= 6 : narrow.scrollHeight <= 2400;
    record('建议', '§7.4 窄屏每页条数收敛', narrowOk,
      `375 宽：${narrow.cards > 0 ? narrow.items + ' 张卡片' : narrow.items + ' 行'}，整页 ${narrow.scrollHeight}px`);
  }
  // 带卡片/列表切换的样板：先切到「列表」，表格才存在
  const defaultView = await evaluate(cdp,
    `(() => { const l = document.querySelector('#view-list'); return (!l || l.hidden) ? 'card' : 'list'; })()`);
  const hasListToggle = await evaluate(cdp, `!!document.querySelector('[data-view="list"]')`);
  if (hasListToggle) {
    await evaluate(cdp, `(() => { const b = document.querySelector('[data-view="list"]'); if (b) b.click(); return true; })()`);
    await sleep(250);
  }
  const hint375 = await evaluate(cdp, IN_PAGE.scrollHint);
  const hintOk = !hint375.scrollable ||
    (hint375.hintVisible && hint375.hintText.length >= 6 && hint375.fadeOpacity > 0.5);
  record(hint375.scrollable ? '红线' : '建议', '§7.4 375 窄屏可横滑有渐变 + 文字提示', hintOk,
    hint375.scrollable
      ? `表格溢出 ${hint375.overflow}px → 文字「${hint375.hintText}」${hint375.hintVisible ? '可见' : '不可见'}，渐变 opacity=${hint375.fadeOpacity}`
      : '375px 下表格未溢出，不需要横滑暗示');

  // 滚到末尾时渐变必须消失，否则会误导"后面还有内容"
  if (hint375.scrollable) {
    await evaluate(cdp, `(() => { const w = document.querySelector('#table-wrap'); if (w) { w.scrollLeft = w.scrollWidth; } return true; })()`);
    await sleep(250);
    const hintEnd = await evaluate(cdp, IN_PAGE.scrollHint);
    record('建议', '§7.4 滚到末尾时渐变收起', hintEnd.fadeOpacity < 0.5,
      `末尾渐变 opacity=${hintEnd.fadeOpacity}`);
  }
  if (hasListToggle && defaultView === 'card') {
    await evaluate(cdp, `(() => { const b = document.querySelector('[data-view="card"]'); if (b) b.click(); return true; })()`);
    await sleep(200);
  }
  }

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 900, deviceScaleFactor: 1, mobile: false
  });
  await sleep(180);

  /* ---------- 渲染后对比度 ---------- */
  const contrast = await evaluate(cdp, IN_PAGE.contrast);
  record('红线', 'V01/V02 渲染后对比度',
    contrast.violations.length === 0,
    contrast.violations.length === 0
      ? '所有正文级文字达标（最低见 meta.json）'
      : contrast.violations.slice(0, 6).map((v) =>
          `${v.el}「${v.text}」${v.color} on ${v.bg} = ${v.ratio}:1（需 ${v.need}）`).join('；'));

  /* ---------- 主题下拉 + 热切换 + 暗色对比度（§18 / 红线 33·34） ---------- */
  const hasThemeSelect = await evaluate(cdp, `(() => !!document.querySelector('[data-theme-select]'))()`);
  if (hasThemeSelect) {
    const themeProbe = await evaluate(cdp, IN_PAGE.themeSelect, true);
    if (themeProbe) {
      record('红线', 'V27 主题下拉选择可用（跟随系统 / 浅色 / 深色）',
        themeProbe.optionCount >= 3 &&
          themeProbe.values.indexOf('auto') !== -1 &&
          themeProbe.values.indexOf('light') !== -1 &&
          themeProbe.values.indexOf('dark') !== -1 &&
          themeProbe.initial.menuHidden === true && themeProbe.initial.expanded === 'false' &&
          themeProbe.opened.menuHidden === false && themeProbe.opened.expanded === 'true' &&
          themeProbe.afterEsc.menuHidden === true,
        `${themeProbe.optionCount} 个选项：${themeProbe.values.join(' / ')}；打开 / 关闭 / Esc 正常`);
      record('红线', 'V27 选择深色主题即时生效',
        themeProbe.afterDark.theme === 'dark' && themeProbe.afterDark.choice === 'dark' &&
          themeProbe.afterDark.stored === 'dark' &&
          themeProbe.checkedDark.length === 1 && themeProbe.checkedDark[0] === 'dark' &&
          themeProbe.afterDark.label.indexOf('深色') !== -1 &&
          themeProbe.afterDark.current.indexOf('深色') !== -1 &&
          themeProbe.initial.current.indexOf('跟随系统') !== -1 &&
          themeProbe.hasThemeCss && themeProbe.hasThemeJs,
        `theme=${themeProbe.afterDark.theme}, choice=${themeProbe.afterDark.choice}, ` +
          `stored=${themeProbe.afterDark.stored}, aria-checked=${themeProbe.checkedDark.join(',')}`);
      record('红线', 'V27 选择浅色主题恢复',
        themeProbe.afterLight.theme === 'light' && themeProbe.afterLight.choice === 'light' &&
          themeProbe.afterLight.stored === 'light' &&
          themeProbe.afterLight.current.indexOf('浅色') !== -1,
        `theme=${themeProbe.afterLight.theme}, choice=${themeProbe.afterLight.choice}, stored=${themeProbe.afterLight.stored}`);
    }

    // 「跟随系统」：auto 下系统切暗 / 切亮都应自动跟随
    await evaluate(cdp, `(async () => {
      if (window.dshTheme) { window.dshTheme.set('auto'); }
      await new Promise(r => setTimeout(r, 220));
      return true;
    })()`, true);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
    await sleep(340);
    const autoDark = await evaluate(cdp, `(() => ({
      theme: document.documentElement.dataset.theme || '',
      choice: document.documentElement.dataset.themeChoice || ''
    }))()`);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
    await sleep(340);
    const autoLight = await evaluate(cdp, `(() => ({
      theme: document.documentElement.dataset.theme || '',
      choice: document.documentElement.dataset.themeChoice || ''
    }))()`);
    record('红线', 'V27「跟随系统」自动跟随深浅色',
      autoDark.choice === 'auto' && autoDark.theme === 'dark' &&
        autoLight.choice === 'auto' && autoLight.theme === 'light',
      `系统暗色 → ${autoDark.theme}；系统浅色 → ${autoLight.theme}`);

    // 暗色对比度
    await evaluate(cdp, `(async () => {
      if (window.dshTheme) { window.dshTheme.set('dark'); }
      await new Promise(r => setTimeout(r, 320));
      return true;
    })()`, true);
    await sleep(160);
    const darkContrast = await evaluate(cdp, IN_PAGE.contrast);
    record('红线', 'V01/V02 暗色主题对比度',
      darkContrast.violations.length === 0,
      darkContrast.violations.length === 0
        ? '暗色主题下所有正文级文字达标'
        : darkContrast.violations.slice(0, 6).map((v) =>
            `${v.el}「${v.text}」${v.color} on ${v.bg} = ${v.ratio}:1（需 ${v.need}）`).join('；'));

    // 复位为浅色，供后续截图与测试
    await evaluate(cdp, `(async () => {
      if (window.dshTheme) { window.dshTheme.set('light'); }
      await new Promise(r => setTimeout(r, 220));
      return true;
    })()`, true);
    await sleep(140);
  }

  /* ---------- Tab 键盘走查 ---------- */
  await evaluate(cdp, 'document.body.focus(); true');
  const focusIssues = [];
  const focusStops = [];
  for (let i = 0; i < 34; i++) {
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9
    });
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9
    });
    await sleep(25);
    const f = await evaluate(cdp, IN_PAGE.focusWalk);
    if (f.none) { break; }
    focusStops.push(`${f.tag}${f.cls ? '.' + f.cls : ''}`);
    if (!f.visibleRing) { focusIssues.push(`${f.tag}${f.cls ? '.' + f.cls : ''}${f.id ? '#' + f.id : ''} (${f.name}) outline=${f.outline} focusVisible=${f.focusVisible}`); }
  }
  record('红线', 'V03 焦点可见（Tab 实走）', focusIssues.length === 0,
    focusIssues.length ? `无可见焦点：${focusIssues.slice(0, 5).join('；')}` : `连续 ${focusStops.length} 个焦点位均可见`);

  /* ---------- V21 锚点跳转与 scrollspy ---------- */
  const anchorTest = await evaluate(cdp, IN_PAGE.anchors, true);
  if (anchorTest) {
    const badClick = anchorTest.clickItems.filter((i) => !i.active || i.current !== 'true');
    record('红线', 'V21 点击锚点后自身高亮', badClick.length === 0,
      badClick.length
        ? `点击后没高亮：${badClick.map((b) => b.href).join(', ')}`
        : `${anchorTest.total} 个锚点点下去都变高亮并带 aria-current`);

    const reachable = anchorTest.scrollItems.filter((i) => i.reachable);
    const badScroll = reachable.filter((i) => !i.active || i.current !== 'true');
    const unreachable = anchorTest.scrollItems.length - reachable.length;
    record('红线', 'V21 滚动 scrollspy 生效', badScroll.length === 0 && reachable.length > 0,
      badScroll.length
        ? `滚到这些区块时没高亮：${badScroll.map((b) => b.href).join(', ')}`
        : `${reachable.length} 个可顶到阈值线的区块都正确高亮` +
          (unreachable ? `（${unreachable} 个贴底区块按"到底点亮最后一个"规则）` : ''));

    record('红线', 'V21 跳转不套整块焦点框', !anchorTest.focusOnSection,
      `点锚点后 activeElement=${anchorTest.focusTag}`);
  }

  /* ---------- 锚点净空（四档）/ 首屏 scrollspy / 代码块（§16.3/16.2/红线32） ---------- */
  const clearanceRows = [];
  for (const cw of [1440, 768, 375, 320]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: cw, height: 900, deviceScaleFactor: 1, mobile: false
    });
    await sleep(220);
    const r = await evaluate(cdp, IN_PAGE.stickyClearance, true);
    if (r) { clearanceRows.push({ w: cw, ...r }); }
  }
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 900, deviceScaleFactor: 1, mobile: false
  });
  await sleep(200);
  if (clearanceRows.length) {
    const clrBad = [];
    for (const row of clearanceRows) {
      if (row.barOverflow && row.barOverflow.scrollWidth > row.barOverflow.clientWidth + 1) {
        clrBad.push(`${row.w}px 锚点条横向溢出 ${row.barOverflow.scrollWidth - row.barOverflow.clientWidth}px`);
      }
      for (const item of row.results) {
        if (item.atBottom) { continue; }
        if (item.top - item.stickyBottom < 8) {
          clrBad.push(`${row.w}px #${item.id} 顶部 ${item.top} < 吸顶底 ${item.stickyBottom}+8`);
        }
      }
    }
    record('红线', 'V21 锚点净空 ≥8px（1440/768/375/320）', clrBad.length === 0,
      clrBad.length ? clrBad.slice(0, 6).join('；')
        : '四档锚点跳转后目标均在吸顶栏下方 ≥8px，锚点条无横向溢出');
  }
  const spy0 = await evaluate(cdp, IN_PAGE.initialSpy, true);
  if (spy0) {
    const mislit = spy0.info.filter((i) => !i.inView);
    record('红线', 'V21 首屏 scrollspy 不误亮', mislit.length === 0,
      mislit.length
        ? `首屏误亮：${mislit.map((i) => `${i.href}(top ${i.top})`).join(', ')}`
        : (spy0.count === 0 ? '首屏无匹配锚点时不亮任何项' : `首屏高亮 ${spy0.count} 项且目标都在视口内`));
  }

  const codeHintRows = [];
  for (const cw of [1440, 375]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: cw, height: 900, deviceScaleFactor: 1, mobile: false
    });
    await sleep(260);
    const r = await evaluate(cdp, IN_PAGE.codeHint);
    if (r) { codeHintRows.push({ w: cw, blocks: r }); }
  }
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 900, deviceScaleFactor: 1, mobile: false
  });
  await sleep(200);
  if (codeHintRows.length) {
    const codeBad = [];
    for (const row of codeHintRows) {
      row.blocks.forEach((b, idx) => {
        if (b.overlap) { codeBad.push(`${row.w}px 第 ${idx + 1} 个代码块：复制按钮遮挡代码区`); }
        if (b.scrollable && !b.hintVisible && !(b.fadeOpacity > 0.5)) {
          codeBad.push(`${row.w}px 第 ${idx + 1} 个代码块：可横滑但无渐变/文字提示`);
        }
      });
    }
    record('红线', '代码块复制按钮不遮挡 + 横滑有提示', codeBad.length === 0,
      codeBad.length ? codeBad.slice(0, 5).join('；')
        : `${codeHintRows[0].blocks.length} 个代码块：无遮挡，可横滑时有提示`);
  }


  /* ---------- 真实网络请求 ---------- */
  const external = requests.filter((u) => !u.startsWith('file://') && !u.startsWith('data:') && !u.startsWith('blob:'));
  record('红线', 'V14 无外部网络依赖', external.length === 0,
    external.length ? `外部请求：${external.slice(0, 5).join(', ')}` : `${requests.length} 个请求全部来自本地文件`);
  record('红线', 'V17 资源完整', failedRequests.length === 0,
    failedRequests.length ? `加载失败：${failedRequests.join(', ')}` : 'CSS / JS / 图标引用全部加载成功');
  record('红线', '控制台无报错', consoleErrors.length === 0 && pageErrors.length === 0,
    [...pageErrors, ...consoleErrors].slice(0, 4).join('；') || '无 JS 异常');

  /* ---------- 状态与交互 ---------- */
  const st = await evaluate(cdp, IN_PAGE.states, true);
  const checks = [];
  if (st.hasList) {
    checks.push(['V11 初始内容有数据', st.initialItems >= 6, `${st.initialItems} 条（${st.initialView} 视图）`]);
  }
  if (st.hasSearch) {
    checks.push(['V11 空状态可达', !!st.emptyVisible && !!st.emptyTitle, `标题「${st.emptyTitle}」`]);
    checks.push(['清除/重置筛选恢复列表', st.afterClearItems >= 6,
      `${st.afterClearItems} 条 / ${st.afterClearTotal}`]);
  }
  if (st.hasFilter) {
    checks.push([`筛选真的生效（${st.filterOptionLabel}）`, !!st.filterWorks,
      `筛选后共 ${st.filteredTotal} 条`]);
  }
  if (st.hasSort) {
    checks.push(['排序真的生效', !!st.sortChanged, `排序值 ${st.sortValue}`]);
  }
  if (st.hasViewToggle) {
    checks.push(['视图切换真的生效',
      !!st.listVisible && !!st.cardHidden && st.listRows >= 6 && !!st.backToCard,
      `列表 ${st.listRows} 行，切回卡片 = ${!!st.backToCard}`]);
  }
  if (st.nextExists) {
    checks.push(['分页真的生效', st.pageCurrent === '2' && st.pageItems >= 6,
      `第 ${st.pageCurrent} 页 / ${st.pageItems} 条`]);
  }
  if (st.hasRefresh) {
    checks.push(['V11 加载态（骨架屏）',
      st.loadingBusy === 'true' && st.skeletonCount > 0 && st.afterLoadingBusy === 'false',
      `骨架 ${st.skeletonCount} 块，aria-busy true→false`]);
  }
  if (st.hasPseudo) {
    checks.push(['§6 伪交互文案统一',
      st.modalVisible && st.modalTitle === '样板页面，功能未实现', `「${st.modalTitle}」`]);
    checks.push(['§6 弹层语义与焦点',
      st.modalRole && st.modalAriaModal === 'true' && st.modalFocusInside,
      'role=dialog aria-modal，焦点入层']);
    checks.push(['§6 Esc 可关闭', st.modalClosedByEsc, `Esc 后关闭 = ${st.modalClosedByEsc}`]);
  }
  if (Array.isArray(st.expandables) && st.expandables.length > 0) {
    const bad = st.expandables.filter((x) => !x.ok);
    checks.push(['展开/收起区块真的生效', bad.length === 0,
      st.expandables.map((x) => `${x.id}: hidden ${x.before}→${x.after}`).join('；')]);
  }
  if (st.rangeToggle) {
    checks.push(['图表周期切换真的生效',
      st.rangeToggle.changed && st.rangeToggle.pressed === 'true' && st.rangeToggle.firstUnpressed === 'false',
      `图表重绘=${st.rangeToggle.changed}，aria-pressed=${st.rangeToggle.pressed}`]);
  }
  for (const [label, ok, detail] of checks) {
    record('红线', label, ok, detail);
  }

  /* ---------- 图表刻度 / 列表条数（§16.5 / 红线31） ---------- */
  const tickProbe = await evaluate(cdp, IN_PAGE.chartTicks);
  if (Array.isArray(tickProbe) && tickProbe.length > 0) {
    const badTicks = tickProbe.filter((t) => !t.ok);
    record('红线', '图表 Y 轴刻度取整（1/2/5×10ⁿ）', badTicks.length === 0,
      badTicks.length
        ? `刻度不合格：${badTicks.map((t) => t.values.join(' / ')).join('；')}`
        : `刻度合格：${tickProbe.map((t) => t.values.join(' / ')).join('；')}`);
  }
  const listProbe = await evaluate(cdp, IN_PAGE.listCount);
  if (listProbe && listProbe.allValue) {
    record('红线', '列表条数与「共 N 条」一致', listProbe.n === listProbe.items,
      `文案 ${listProbe.n} 条 / 实际渲染 ${listProbe.items} 条`);
  }

  /* ---------- 表单校验链路（有表单的页面，最多测 2 个） ---------- */
  const formTests = await evaluate(cdp, IN_PAGE.formValidation, true);
  if (Array.isArray(formTests)) {
    formTests.forEach((formTest, index) => {
      const tag = formTests.length > 1 ? `表单 ${index + 1}（${formTest.formId || '未命名'}）` : '表单';
      record('红线', `${tag}空提交被拦下并汇总错误`,
        formTest.invalidAfterEmpty >= 3 && formTest.errorSummaryVisible &&
          formTest.summaryItems >= 3 && !formTest.modalAfterEmpty,
        `${formTest.invalidAfterEmpty} 个字段标记错误，汇总 ${formTest.summaryItems} 条，未弹"未实现"`);
      record('红线', `${tag}空提交后错误汇总焦点与可见性`,
        formTest.focusIsSummary && formTest.summaryFullyVisible,
        `activeElement=${formTest.focusIdAfterEmpty}，汇总 top=${formTest.summaryTop}（吸顶底 ${formTest.stickyBottom}），完整可见=${formTest.summaryFullyVisible}`);
      record('红线', `${tag}错误字段都有可见文案`,
        formTest.invalidRows > 0 && formTest.rowsWithText === formTest.invalidRows,
        `${formTest.rowsWithText}/${formTest.invalidRows} 个错误字段有可见文案`);
      record('红线', `${tag}合法数据提交才走伪交互`,
        formTest.invalidAfterFill === 0 && formTest.modalAfterValid &&
          formTest.modalTitle === '样板页面，功能未实现' && formTest.modalClosed === true,
        `填 ${formTest.filled} 个字段后校验通过 → 弹「${formTest.modalTitle}」并 Esc 关闭`);
    });
  }

  /* ---------- Tab 切换 / 密码显示 / 验证码（检测到才测） ---------- */
  const tabsProbe = await evaluate(cdp, IN_PAGE.tabs, true);
  if (tabsProbe) {
    record('红线', 'Tab 切换真的生效（点击切面板）', tabsProbe.clickOk,
      `${tabsProbe.total} 个标签：点击后 aria-selected 与面板同步`);
    record('红线', 'Tab 支持方向键切换', tabsProbe.arrowOk,
      '←/→/Home/End 切换并同步 aria-selected');
  }
  const pwdProbe = await evaluate(cdp, IN_PAGE.passwordToggle);
  if (pwdProbe) {
    record('红线', '密码显示切换生效',
      pwdProbe.before === 'password' && pwdProbe.after === 'text' &&
        pwdProbe.pressed === 'true' && pwdProbe.restored === 'password',
      `type ${pwdProbe.before}→${pwdProbe.after}，aria-pressed=${pwdProbe.pressed}，再点恢复`);
  }
  const captchaProbe = await evaluate(cdp, IN_PAGE.captcha, true);
  if (captchaProbe) {
    record('红线', '验证码换一张生效',
      captchaProbe.changed && captchaProbe.digits,
      `${captchaProbe.before} → ${captchaProbe.after}（4 位数字）`);
  }

  /* ---------- 阅读辅助：字号 / 进度 / 回到顶部（检测到才测） ---------- */
  const fontProbe = await evaluate(cdp, IN_PAGE.fontSize);
  if (fontProbe) {
    record('红线', '字号切换生效',
      fontProbe.distinct >= 2 && fontProbe.pressed === 1,
      `各档正文 ${fontProbe.values.join(' / ')}px，distinct=${fontProbe.distinct}，aria-pressed 唯一`);
  }
  const progressProbe = await evaluate(cdp, IN_PAGE.readingProgress, true);
  if (progressProbe) {
    record('红线', '阅读进度随滚动更新',
      progressProbe.changed && progressProbe.grew && progressProbe.endPct >= 90,
      `${progressProbe.startText} → ${progressProbe.endText}（进度条 ${Math.round(progressProbe.startWidth)}px → ${Math.round(progressProbe.endWidth)}px）`);
  }
  const topProbe = await evaluate(cdp, IN_PAGE.backToTop, true);
  if (topProbe) {
    record('红线', '回到顶部可用',
      topProbe.beforeHidden === true && topProbe.visibleAfterScroll === true && topProbe.finalY < 40,
      `初始隐藏=${topProbe.beforeHidden}，滚动后出现=${topProbe.visibleAfterScroll}，点击后 y=${topProbe.finalY}`);
  }

  /* ---------- 文档站：搜索 / 版本 / 复制（检测到才测） ---------- */
  const docSearchProbe = await evaluate(cdp, IN_PAGE.docSearch, true);
  if (docSearchProbe) {
    record('红线', '文档搜索过滤 + 空状态 + 清除恢复',
      docSearchProbe.before >= 5 && docSearchProbe.after === 0 &&
        docSearchProbe.emptyVisible && docSearchProbe.restored >= 5,
      `导航项 ${docSearchProbe.before} → 0（空状态可见=${docSearchProbe.emptyVisible}）→ 清除后 ${docSearchProbe.restored}`);
  }
  const versionProbe = await evaluate(cdp, IN_PAGE.versionSwitch, true);
  if (versionProbe) {
    record('红线', '版本切换同步标签 / 提示 / 参数说明',
      !!versionProbe.afterLabel && versionProbe.afterLabel !== versionProbe.beforeLabel &&
        versionProbe.cellChanged && versionProbe.noticeChanged,
      `版本 ${versionProbe.beforeLabel} → ${versionProbe.afterLabel}，参数说明与提示均同步`);
  }
  const copyProbe = await evaluate(cdp, IN_PAGE.copyCode, true);
  if (copyProbe) {
    record('红线', '代码复制有真实反馈',
      copyProbe.ok && copyProbe.after !== copyProbe.before,
      `按钮文案「${copyProbe.before}」→「${copyProbe.after}」（失败会如实提示，不假装成功）`);
  }

  /* ---------- 仪表板：图表提示 / KPI 数据自洽（检测到才测） ---------- */
  const tooltipProbe = await evaluate(cdp, IN_PAGE.chartTooltip, true);
  if (tooltipProbe) {
    record('红线', '图表数据点提示可用',
      tooltipProbe.visible && tooltipProbe.text.length >= 6 && tooltipProbe.closed === true,
      `聚焦数据点显示「${tooltipProbe.text}」，Esc 关闭=${tooltipProbe.closed}`);
  }
  const kpiProbe = await evaluate(cdp, IN_PAGE.kpiConsistency, true);
  if (kpiProbe) {
    const aligned = kpiProbe.checks.every((c2) => Math.abs(c2.sum - c2.kpi) <= 0.6);
    const countsDiffer = kpiProbe.checks.length >= 2 &&
      kpiProbe.checks[0].count !== kpiProbe.checks[kpiProbe.checks.length - 1].count;
    const pctOk = kpiProbe.pctSum >= 99.5 && kpiProbe.pctSum <= 100.5;
    record('红线', 'KPI 与趋势图 / 渠道占比数据自洽',
      aligned && countsDiffer && pctOk,
      kpiProbe.checks.map((c2) => `${c2.count} 点合计 ${c2.sum} ≈ KPI ${c2.kpi}`).join('；') +
        `；渠道占比合计 ${kpiProbe.pctSum}%`);
  }

  /* ---------- 内容索引：分类 chip / 收藏（检测到才测） ---------- */
  const chipProbe = await evaluate(cdp, IN_PAGE.chipFilter, true);
  if (chipProbe) {
    record('红线', '分类筛选 chip 真的生效',
      chipProbe.before > chipProbe.after && chipProbe.after > 0 &&
        chipProbe.pressed === 1 && chipProbe.restored === chipProbe.before,
      `共 ${chipProbe.before} 篇 → ${chipProbe.after} 篇（卡片 ${chipProbe.afterCards} 张）→ 恢复 ${chipProbe.restored} 篇，aria-pressed 唯一`);
  }
  const bookmarkProbe = await evaluate(cdp, IN_PAGE.bookmark, true);
  if (bookmarkProbe) {
    record('红线', '收藏切换生效',
      bookmarkProbe.before === 'false' && bookmarkProbe.after === 'true' &&
        bookmarkProbe.restored === 'false' &&
        bookmarkProbe.afterLabel !== bookmarkProbe.beforeLabel,
      `aria-pressed ${bookmarkProbe.before} → ${bookmarkProbe.after}，标签「${bookmarkProbe.beforeLabel}」→「${bookmarkProbe.afterLabel}」`);
  }

  /* ---------- 指标切换 / 图例切换（检测到才测） ---------- */
  const metricProbe = await evaluate(cdp, IN_PAGE.metricSwitch, true);
  if (metricProbe) {
    record('红线', '指标切换真的生效',
      metricProbe.chartChanged && metricProbe.hintChanged && metricProbe.pressed === 1 &&
        metricProbe.count === 30,
      `图表重绘=${metricProbe.chartChanged}，单位提示更新=${metricProbe.hintChanged}，` +
        `${metricProbe.count} 个数据点，aria-pressed 唯一`);
    record('红线', '指标切换后 KPI 与趋势数据自洽',
      metricProbe.kpi > 0 && Math.abs(metricProbe.sum - metricProbe.kpi) <= 0.5,
      `切到「收入」后 30 天数据点合计 ${metricProbe.sum} ≈ KPI 近 30 天收入 ${metricProbe.kpi} 万元`);
  }
  const legendProbe = await evaluate(cdp, IN_PAGE.legendToggle, true);
  if (legendProbe) {
    record('红线', '图例切换真的生效',
      legendProbe.before === 'true' && legendProbe.after === 'false' &&
        legendProbe.hiddenNow && legendProbe.restored === 'true' && legendProbe.visibleAgain &&
        legendProbe.curBefore === 'true',
      `「上期」图例 ${legendProbe.before} → ${legendProbe.after}，上期序列隐藏=${legendProbe.hiddenNow}，再点恢复=${legendProbe.visibleAgain}`);
  }

  /* ---------- 落地页：定价周期 / 评价轮播（检测到才测） ---------- */
  const pricingProbe = await evaluate(cdp, IN_PAGE.pricingToggle, true);
  if (pricingProbe) {
    const okAnnual = pricingProbe.annualState.every((s) =>
      s.shown === Math.round(s.monthly * 12 * 0.8) && s.unit.indexOf('年') !== -1 && s.note.indexOf('省') !== -1);
    const okMonthly = pricingProbe.monthlyState.every((s) => s.shown === s.monthly);
    const okRestore = pricingProbe.restored.every((s, i) => s.shown === pricingProbe.monthlyState[i].shown);
    record('红线', '定价周期切换按同一公式重算',
      okAnnual && okMonthly && okRestore && pricingProbe.pressed === 1,
      `月付 ${pricingProbe.monthlyState.map((s) => '¥' + s.shown).join(' / ')} → ` +
        `年付 ${pricingProbe.annualState.map((s) => '¥' + s.shown).join(' / ')}（= 月付×12×0.8），恢复=${okRestore}`);
  }
  const carouselProbe = await evaluate(cdp, IN_PAGE.carousel, true);
  if (carouselProbe) {
    record('红线', '客户评价轮播真的生效',
      carouselProbe.changed && carouselProbe.thirdChanged &&
        carouselProbe.beforeIdx !== carouselProbe.afterIdx &&
        carouselProbe.activeDots === 1 && carouselProbe.total >= 2 &&
        carouselProbe.back === carouselProbe.after,
      `第 ${carouselProbe.beforeIdx} 条 → 第 ${carouselProbe.afterIdx} 条（继续下一条变化=${carouselProbe.thirdChanged}），圆点 aria-current 唯一，上一条回到第 ${carouselProbe.afterIdx} 条`);
  }

  /* ---------- 未保存修改状态（有 dirty 状态条的页面） ---------- */
  const dirtyProbe = await evaluate(cdp, `(async () => {
    const state = document.getElementById('dirty-state');
    if (!state) return null;
    const form = document.querySelector('form');
    const reset = document.getElementById('btn-reset');
    // 先回到干净状态，避免前面的测试已经把表单改脏
    if (reset) reset.click();
    await new Promise(r => setTimeout(r, 180));
    const before = state.textContent.trim();
    const field = form
      ? form.querySelector('input[type="text"], input:not([type]), textarea')
      : null;
    if (field) {
      field.value = 'x';
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await new Promise(r => setTimeout(r, 150));
    const after = state.textContent.trim();
    if (reset) reset.click();
    await new Promise(r => setTimeout(r, 180));
    const afterReset = state.textContent.trim();
    return { before, after, afterReset };
  })()`, true);
  if (dirtyProbe) {
    record('红线', '未保存修改状态提示',
      dirtyProbe.after !== dirtyProbe.before && dirtyProbe.afterReset === dirtyProbe.before,
      `「${dirtyProbe.before}」→ 输入后「${dirtyProbe.after}」→ 重置后「${dirtyProbe.afterReset}」`);
  }

  /* ---------- 编辑器：实时预览 / 记录切换 / 预览模式（检测到才测） ---------- */
  const livePreviewProbe = await evaluate(cdp, IN_PAGE.livePreview, true);
  if (livePreviewProbe) {
    record('红线', '实时预览随输入更新',
      livePreviewProbe.titleChanged && livePreviewProbe.summaryChanged,
      `标题预览「${livePreviewProbe.beforeTitle.slice(0, 12)}…」→「${livePreviewProbe.afterTitle.slice(0, 12)}…」，摘要同步=${livePreviewProbe.summaryChanged}`);
  }
  const recordSwitchProbe = await evaluate(cdp, IN_PAGE.recordSwitch, true);
  if (recordSwitchProbe) {
    record('红线', '记录切换同步表单与预览',
      recordSwitchProbe.secondVal !== recordSwitchProbe.firstVal &&
        recordSwitchProbe.secondPreview !== recordSwitchProbe.firstPreview &&
        recordSwitchProbe.active === 1 &&
        recordSwitchProbe.backVal === recordSwitchProbe.firstVal,
      `共 ${recordSwitchProbe.count} 条：标题「${recordSwitchProbe.firstVal.slice(0, 10)}…」→「${recordSwitchProbe.secondVal.slice(0, 10)}…」，aria-current 唯一，切回一致`);
  }
  const previewModeProbe = await evaluate(cdp, IN_PAGE.previewMode, true);
  if (previewModeProbe) {
    record('红线', '预览模式切换生效',
      previewModeProbe.changed && previewModeProbe.pressed === 1 &&
        previewModeProbe.mode === 'mobile' && previewModeProbe.restored === 'true',
      `预览宽度 ${previewModeProbe.beforeWidth}px → ${previewModeProbe.afterWidth}px（移动模式 ${previewModeProbe.mode}），aria-pressed 唯一`);
  }

  /* ---------- 键盘优先：Ctrl+S / Alt+数字 / Enter ---------- */
  const keyboardFirst = await evaluate(cdp,
    `(() => { const f = document.querySelector('form[data-keyboard-first="true"]'); return !!f; })()`);
  if (keyboardFirst) {
    await evaluate(cdp, `(() => { const r = document.getElementById('btn-reset'); if (r) r.click(); return true; })()`);
    await sleep(250);

    // Ctrl+S 空表单：必须被校验拦下
    await pressKey(cdp, { key: 's', code: 'KeyS', keyCode: 83, modifiers: 2 });
    await sleep(500);
    const kbEmpty = await evaluate(cdp, IN_PAGE.keyboardProbe);
    record('红线', 'Ctrl+S 触发提交前校验（空表单被拦下）',
      kbEmpty.summaryVisible && kbEmpty.invalid >= 3 && !kbEmpty.modalOpen,
      `汇总可见=${kbEmpty.summaryVisible}，标记错误的控件 ${kbEmpty.invalid} 个，未弹"未实现"`);
    record('红线', 'Ctrl+S 后焦点到第一个错误字段',
      !!kbEmpty.focusId && kbEmpty.focusId !== 'body',
      `activeElement=${kbEmpty.focusId}`);

    // 填合法值后再 Ctrl+S：才允许弹统一提示
    const filledByKb = await evaluate(cdp, IN_PAGE.fillDemo, true);
    await sleep(250);
    await pressKey(cdp, { key: 's', code: 'KeyS', keyCode: 83, modifiers: 2 });
    await sleep(550);
    const kbValid = await evaluate(cdp, IN_PAGE.keyboardProbe);
    record('红线', 'Ctrl+S 合法提交走伪交互',
      filledByKb > 0 && kbValid.modalOpen && kbValid.modalTitle === '样板页面，功能未实现',
      `填 ${filledByKb} 个字段 → 弹「${kbValid.modalTitle}」`);
    await pressKey(cdp, { key: 'Escape', code: 'Escape', keyCode: 27, modifiers: 0 });
    await sleep(200);

    // Alt+2 跳到第 2 分组
    await pressKey(cdp, { key: '2', code: 'Digit2', keyCode: 50, modifiers: 1 });
    await sleep(350);
    const kbJump = await evaluate(cdp, IN_PAGE.keyboardProbe);
    record('红线', 'Alt+数字跳转到对应分组', kbJump.focusGroup === '2',
      `Alt+2 后焦点在第 ${kbJump.focusGroup} 组（${kbJump.focusId}）`);

    // Enter 字段间前进（建议级）
    await evaluate(cdp, `(() => { const f = document.getElementById('customer-name'); if (f) f.focus(); return true; })()`);
    const beforeEnter = await evaluate(cdp, `document.activeElement ? document.activeElement.id : 'none'`);
    await pressKey(cdp, { key: 'Enter', code: 'Enter', keyCode: 13, modifiers: 0 });
    await sleep(300);
    const afterEnter = await evaluate(cdp,
      `document.activeElement ? (document.activeElement.id || document.activeElement.tagName.toLowerCase()) : 'none'`);
    record('建议', 'Enter 在字段间前进', beforeEnter !== afterEnter, `${beforeEnter} → ${afterEnter}`);
  }

  /* ---------- §6 逐个点遍所有伪交互 ---------- */
  const sweep = await evaluate(cdp, IN_PAGE.pseudoSweep, true);
  record('红线', '§6 每个伪交互元素都弹统一提示',
    sweep.failed.length === 0 && sweep.attempted > 0,
    sweep.failed.length
      ? `失败 ${sweep.failed.length} 个：${sweep.failed.slice(0, 4).join('；')}`
      : `逐个点了 ${sweep.attempted} 个，全部弹「样板页面，功能未实现」`);
  record('红线', '§6 扫完后弹层全部关闭', sweep.allClosed === true,
    sweep.allClosed ? 'Esc 每次都关掉了' : '有弹层没关掉');
  if (sweep.skippedDisabled.length) {
    record('建议', '§6 禁用态按钮未参与点击', true,
      `跳过禁用：${sweep.skippedDisabled.join(' / ')}`);
  }

  /* ---------- 截图：回到初始状态，整页截（默认 --full） ---------- */
  if (wantShot) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: SHOT_W, height: SHOT_H, deviceScaleFactor: 1, mobile: false
    });
    // 交互测试会把页面翻到第 2 页并勾选，截图必须回到刚打开时的样子
    const reloaded = waitForLoad(cdp);
    await cdp.send('Page.navigate', { url: fileUrl });
    await reloaded;
    await evaluate(cdp, 'document.fonts.ready.then(() => true)', true).catch(() => {});
    await sleep(400);

    const before = await evaluate(cdp, IN_PAGE.pageMetrics);
    const fullHeight = Math.max(SHOT_H, before.scrollHeight);
    const shotParams = { format: 'png', fromSurface: true, captureBeyondViewport: !viewportOnly };
    if (!viewportOnly) {
      shotParams.clip = { x: 0, y: 0, width: SHOT_W, height: fullHeight, scale: 1 };
    }
    const shot = await cdp.send('Page.captureScreenshot', shotParams);
    const buf = Buffer.from(shot.data, 'base64');
    const outPath = outArg ? path.resolve(outArg.split('=')[1]) : path.join(sampleDir, 'screenshot.png');
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, buf);

    const dims = pngSize(buf);
    const kb = Math.round(buf.length / 1024);
    record('红线', `V18 截图 ${dims.width}×${dims.height}${viewportOnly ? '（视口，违规用法）' : '（整页）'}`,
      dims.width === SHOT_W && buf.length > 20000 && buf.length !== 5787,
      `${kb}KB → ${path.relative(process.cwd(), outPath)}`);
    if (!viewportOnly) {
      record('红线', 'V18 整页高度覆盖 scrollHeight',
        dims.height >= before.scrollHeight - 1,
        `PNG 高 ${dims.height}px ≥ scrollHeight ${before.scrollHeight}px`);
      record('红线', 'V18 说明条截进图里了',
        before.footnoteBottom !== null && before.footnoteBottom <= dims.height,
        before.footnoteBottom === null ? '找不到说明条' : `说明条底部 ${before.footnoteBottom}px ≤ 图高 ${dims.height}px`);
    }

    // 暗色主题整页截图（screenshot-dark.png，§18）
    const hasThemeForShot = await evaluate(cdp, `(() => !!document.querySelector('[data-theme-select]'))()`);
    if (hasThemeForShot) {
      await evaluate(cdp, `(async () => {
        if (window.dshTheme) { window.dshTheme.set('dark'); } else { document.documentElement.dataset.theme = 'dark'; }
        await new Promise(r => setTimeout(r, 380));
        return true;
      })()`, true);
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
      await sleep(260);
      const darkBefore = await evaluate(cdp, IN_PAGE.pageMetrics);
      const darkHeight = Math.max(SHOT_H, darkBefore.scrollHeight);
      const darkShot = await cdp.send('Page.captureScreenshot', {
        format: 'png', fromSurface: true, captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: SHOT_W, height: darkHeight, scale: 1 }
      });
      const darkBuf = Buffer.from(darkShot.data, 'base64');
      const darkPath = path.join(sampleDir, 'screenshot-dark.png');
      await fs.writeFile(darkPath, darkBuf);
      const darkDims = pngSize(darkBuf);
      record('红线', `V18 暗色截图 ${darkDims.width}×${darkDims.height}（整页）`,
        darkDims.width === SHOT_W && darkBuf.length > 20000,
        `${Math.round(darkBuf.length / 1024)}KB → ${path.relative(process.cwd(), darkPath)}`);
      await evaluate(cdp, `(async () => {
        if (window.dshTheme) { window.dshTheme.set('light'); } else { document.documentElement.dataset.theme = 'light'; }
        await new Promise(r => setTimeout(r, 200));
        return true;
      })()`, true).catch(() => {});
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
    }
  }
} catch (err) {
  record('红线', '校验器异常', false, err.message);
} finally {
  if (cdp) { try { cdp.ws.close(); } catch { /* ignore */ } }
  if (chrome) { try { chrome.kill(); } catch { /* ignore */ } }
  await sleep(200);
  try { await fs.rm(PROFILE, { recursive: true, force: true }); } catch { /* ignore */ }
}

/* ------------------------------------------------------------------ */
/* 汇总                                                               */
/* ------------------------------------------------------------------ */
const reds = results.filter((r) => r.level === '红线' && !r.ok);
const fails = results.filter((r) => !r.ok && r.level !== '红线');

if (asJson) {
  console.log(JSON.stringify({ sample: path.basename(sampleDir), results, pass: reds.length === 0 }, null, 2));
} else {
  console.log(`\n样板：${path.basename(sampleDir)}`);
  console.log('─'.repeat(72));
  for (const r of results) {
    const mark = r.ok ? '通过' : (r.level === '红线' ? '红线' : '建议');
    console.log(`[${mark}] ${r.id}：${r.message}`);
  }
  console.log('─'.repeat(72));
  console.log(`通过 ${results.filter((r) => r.ok).length} / ${results.length}，红线问题 ${reds.length} 条，建议 ${fails.length} 条`);
  console.log(reds.length === 0 ? '结论：红线全过，可以提交验收。' : '结论：存在红线问题，不许交付。');
}

process.exit(reds.length === 0 ? 0 : 1);
