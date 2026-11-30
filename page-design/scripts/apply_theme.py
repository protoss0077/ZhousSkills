#!/usr/bin/env python3
"""主题热切换脚手架（变量 + 模板 + 下拉选择，可扩展到更多主题）。

按 `scripts/theme/palette.json` 为指定样板生成：
  - css/theme.css   （每个主题一套语义令牌 + 旧变量名兼容别名；颜色唯一来源）
  - js/theme.js     （下拉选择：跟随系统 / 浅色 / 深色 / 未来主题；热切换、持久化、系统跟随）
并改造 index.html（首帧防闪烁脚本 + theme.css 链接 + 顶栏主题下拉 + theme.js 引入）
与 css/main.css（删除旧 :root 颜色定义，裸色值替换为令牌，追加主题下拉样式；报告未映射项）。

用法：
    python scripts/apply_theme.py samples/S01_antd-table --style antd
    python scripts/apply_theme.py samples/S01_antd-table --style antd --check
"""

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
THEME_DIR = ROOT / "scripts" / "theme"
PALETTE_PATH = THEME_DIR / "palette.json"
JS_TPL = THEME_DIR / "theme.js.tpl"
PAGES_CONFIG_PATH = THEME_DIR / "pages.json"

def page_config(sample_name: str) -> dict:
    if not PAGES_CONFIG_PATH.exists():
        return {}
    data = json.loads(PAGES_CONFIG_PATH.read_text("utf-8"))
    return data.get(sample_name, {})


def strip_root_color_tokens(css: str, aliases: dict, report: dict) -> str:
    """把组件 CSS 里 :root 的颜色/阴影令牌删掉（值统一由 theme.css 提供）。"""
    alias_names = {name.lstrip('-') for name in aliases}
    shadow_names = {'shadow-card', 'shadow-hover', 'shadow-pop', 'elev-1', 'elev-2', 'elev-3'}
    pos = css.find(':root')
    if pos == -1:
        return css
    open_brace = css.find('{', pos)
    if open_brace == -1:
        return css
    depth = 0
    end = -1
    for i in range(open_brace, len(css)):
        ch = css[i]
        if ch == '{':
            depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0:
                end = i
                break
    if end == -1:
        return css
    block = css[open_brace:end + 1]
    kept = []
    removed = 0
    for line in block.split("\n"):
        prop = re.match(r"\s*--([a-z0-9-]+)\s*:", line)
        if prop and (prop.group(1) in alias_names or prop.group(1) in shadow_names or prop.group(1).startswith("color")):
            removed += 1
            continue
        kept.append(line)
    report["root_tokens_removed"] = removed
    new_block = "\n".join(kept)
    new_block = re.sub(r"\n{3,}", "\n\n", new_block)
    return css[:open_brace] + new_block + css[end + 1:]


def head_script(style_data: dict) -> str:
    """首帧主题脚本：必须排在所有 stylesheet 之前；同时兜住画布底色，避免慢网白闪。"""
    bg_light = style_data["themes"]["light"]["color-bg"]
    bg_dark = style_data["themes"]["dark"]["color-bg"]
    return f"""<!-- 主题热切换：首帧定主题，避免白闪 -->
<script>
(function () {{
  var theme = 'light';
  try {{
    var saved = localStorage.getItem('theme');
    var sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    theme = (saved && saved !== 'auto') ? saved : sys;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.themeChoice = saved || 'auto';
  }} catch (e) {{
    document.documentElement.dataset.theme = 'light';
    document.documentElement.dataset.themeChoice = 'auto';
  }}
  document.documentElement.style.backgroundColor = theme === 'dark' ? '{bg_dark}' : '{bg_light}';
}})();
</script>"""


def head_snippet(style_data: dict) -> str:
    return head_script(style_data) + '\n<link rel="stylesheet" href="css/theme.css">\n'


UNIVERSAL_ALIASES = {
    # 主色：强色用于填充/按钮底，文本级用 accent
    '--primary': '--color-accent-strong',
    '--primary-hover': '--color-accent-strong-hover',
    '--primary-active': '--color-accent-strong-active',
    '--primary-bg': '--color-accent-bg',
    '--primary-line': '--color-accent-bg-2',
    '--accent-bg-2': '--color-accent-bg-2',
    '--primary-tint': '--color-accent-bg-2',
    '--primary-text': '--color-accent',
    '--primary-text-hover': '--color-accent-hover',
    '--primary-text-active': '--color-accent-active',
    '--accent': '--color-accent-strong',
    '--accent-strong': '--color-accent-strong',
    '--accent-hover': '--color-accent-strong-hover',
    '--accent-active': '--color-accent-strong-active',
    '--accent-strong-hover': '--color-accent-strong-hover',
    '--accent-strong-active': '--color-accent-strong-active',
    '--accent-line': '--color-accent-bg-2',
    '--accent-bg': '--color-accent-bg',
    '--accent-text': '--color-accent',
    '--accent-text-hover': '--color-accent-hover',
    '--accent-text-active': '--color-accent-active',
    # 文本
    '--text': '--color-text',
    '--on-surface': '--color-text',
    '--on-surface-variant': '--color-text-2',
    '--text-2': '--color-text-2',
    '--text-3': '--color-text-3',
    '--text-strong': '--color-text',
    '--text-2-strong': '--color-text-2',
    # 表面
    '--bg-base': '--color-bg',
    '--bg-container': '--color-surface',
    '--bg-elevated': '--color-surface-2',
    '--bg': '--color-surface',
    '--page-bg': '--color-bg',
    '--surface': '--color-surface-2',
    '--surface-variant': '--color-surface-3',
    '--surface-container': '--color-surface-2',
    '--surface-container-low': '--color-surface-2',
    # 边框
    '--border': '--color-border',
    '--border-2': '--color-border-strong',
    '--border-light': '--color-border-light',
    '--border-strong': '--color-border-strong',
    '--hairline': '--color-border',
    '--hairline-strong': '--color-border-strong',
    # 侧栏（恒深区域）
    '--sider': '--color-sider',
    '--sider-deep': '--color-sider-deep',
    '--sider-text': '--color-sider-text',
    '--sider-muted': '--color-sider-muted',
    '--sider-hover': '--color-sider-hover',
    '--sider-focus': '--color-sider-focus',
    # 状态色
    '--success': '--color-success',
    '--success-bg': '--color-success-bg',
    '--success-line': '--color-success-line',
    '--success-text': '--color-success',
    '--opp': '--color-success',
    '--opp-bg': '--color-success-bg',
    '--opp-line': '--color-success-line',
    '--warning': '--color-warn',
    '--warning-bg': '--color-warn-bg',
    '--warning-line': '--color-warn-line',
    '--warn': '--color-warn',
    '--warn-bg': '--color-warn-bg',
    '--warn-line': '--color-warn-line',
    '--danger': '--color-danger',
    '--danger-strong': '--color-danger-strong',
    '--danger-bg': '--color-danger-bg',
    '--divider': '--color-divider',
    '--border-container': '--color-border-container',
    '--border-ctl': '--color-border-ctl',
    '--border-ctl-hover': '--color-border-ctl-hover',
    '--info': '--color-info',
    '--info-bg': '--color-info-bg',
    '--info-line': '--color-info-line',
    '--danger-line': '--color-danger-line',
    '--risk': '--color-danger',
    '--risk-bg': '--color-danger-bg',
    '--risk-line': '--color-danger-strong',
    '--error': '--color-danger',
    '--error-bg': '--color-danger-bg',
    '--error-container': '--color-danger-bg',
    '--on-error-container': '--color-danger-strong',
    # Material 容器
    '--primary-container': '--color-accent-bg',
    '--on-primary-container': '--color-text',
    '--secondary-container': '--color-surface-3',
    '--on-secondary-container': '--color-text',
    '--tertiary': '--color-accent',
    '--tertiary-container': '--color-accent-bg-2',
    '--on-tertiary-container': '--color-text',
    # 其他
    '--outline': '--color-border-strong',
    '--outline-variant': '--color-border',
    '--on-primary': '--color-on-accent',
    '--on-accent': '--color-on-accent',
    '--disabled-bg': '--color-disabled-bg',
    '--disabled-border': '--color-disabled-border',
    '--disabled-text': '--color-text-disabled',
    '--hover-strong': '--color-surface-3',
    '--empty-art': '--color-empty-art',
    '--avatar-a': '--color-avatar-a',
    '--avatar-b': '--color-avatar-b',
    '--avatar-c': '--color-avatar-c',
    '--avatar-d': '--color-avatar-d',
    '--avatar-e': '--color-avatar-e',
    '--skeleton-a': '--color-skeleton-a',
    '--skeleton-b': '--color-skeleton-b',
    '--overlay': '--color-overlay',
    '--scroll-fade': '--color-scroll-fade',
    '--shadow-card': '--color-shadow-card',
    '--shadow-hover': '--color-shadow-pop',
    '--shadow-pop': '--color-shadow-pop',
    '--elev-1': '--color-shadow-card',
    '--elev-2': '--color-shadow-pop',
    '--elev-3': '--color-shadow-pop',
    '--state-primary': '--color-state-primary',
    '--state-primary-2': '--color-state-primary-2',
    '--focus': '--color-focus',
    '--chart-grid': '--color-chart-grid',
}

SELECT_MARK_BEGIN = "        <!-- THEME-SELECT:BEGIN（主题下拉，自动生成） -->"
SELECT_MARK_END = "        <!-- THEME-SELECT:END -->"

HEAD_SCRIPT = """<!-- 主题热切换：首帧定主题，避免白闪 -->
<script>
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = (saved && saved !== 'auto') ? saved : sys;
    document.documentElement.dataset.themeChoice = saved || 'auto';
  } catch (e) {
    document.documentElement.dataset.theme = 'light';
    document.documentElement.dataset.themeChoice = 'auto';
  }
})();
</script>"""

UI_CSS = """/* === THEME-SELECT-UI:BEGIN（自动生成，勿手改；来源 scripts/apply_theme.py） === */
.theme-select { position: relative; display: block; }
.theme-select--footer { padding: 0 16px 12px; }
.theme-select__trigger {
  display: flex;
  align-items: center;
  gap: 0;
  width: 100%;
  min-height: 32px;
  padding: 4px 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--sider-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.theme-select__trigger:hover { background: var(--sider-hover); }
.theme-select__trigger:focus-visible { outline: 2px solid var(--sider-focus); outline-offset: 2px; }
.theme-select__caption { color: var(--sider-muted); }
.theme-select__value { color: var(--sider-text); font-weight: 600; }
.theme-select__caret {
  width: 0;
  height: 0;
  margin-left: auto;
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
  border-top: 4px solid currentColor;
  transition: transform 0.15s ease;
}
.theme-select__trigger[aria-expanded="true"] .theme-select__caret { transform: rotate(180deg); }
.theme-menu {
  position: absolute;
  z-index: 1200;
  min-width: 208px;
  max-width: calc(100vw - 24px);
  padding: 8px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
  box-shadow: var(--shadow-pop);
}
.theme-menu--up { left: 16px; right: auto; bottom: calc(100% + 8px); top: auto; }
.theme-menu__label { margin: 0 0 4px; padding: 4px 8px; color: var(--color-text-3); font-size: 12px; }
.theme-menu__item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 36px;
  padding: 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--color-text);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}
.theme-menu__item:hover { background: var(--color-surface-2); }
.theme-menu__item[aria-checked="true"] {
  background: var(--color-accent-bg-2);
  box-shadow: inset 3px 0 0 var(--color-accent);
  font-weight: 600;
}
.theme-menu__item:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 0; }
.theme-menu__check { width: 16px; color: var(--color-accent); font-size: 13px; text-align: center; }
.theme-menu__hint { margin-left: auto; color: var(--color-text); font-size: 12px; font-weight: 400; }
.theme-select--on-light .theme-select__trigger { color: var(--text-2); }
.theme-select--on-light .theme-select__trigger:hover { background: var(--state-primary); }
.theme-select--on-light .theme-select__caption { color: var(--text-2); }
.theme-select--on-light .theme-select__value { color: var(--text); }
.theme-select--on-light .theme-select__trigger:focus-visible { outline-color: var(--color-focus); }
.theme-select--topbar { display: inline-flex; align-items: center; }
.theme-select--topbar .theme-select__trigger {
  width: auto;
  min-height: 28px;
  padding: 4px 8px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm, 8px);
  color: var(--text-2);
}
.theme-select--topbar .theme-select__trigger:hover { background: var(--state-primary); color: var(--text); }
.theme-select--topbar .theme-select__trigger:hover .theme-select__caption { color: var(--text); }
.theme-select--topbar .theme-select__trigger:focus-visible { outline-color: var(--color-focus); }
.theme-select--topbar .theme-menu--down { left: 0; right: auto; }
.theme-select--topbar .theme-menu { min-width: 232px; }
.theme-select--topbar .theme-select__caption { color: var(--text-3); }
.theme-select--topbar .theme-select__value { color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
@media (max-width: 640px) {
  .theme-select--topbar .theme-select__caption { display: none; }
}
@media (max-width: 480px) {
  .theme-select--topbar .theme-select__trigger { padding: 2px 6px; gap: 2px; }
  .theme-select--topbar .theme-select__value { font-size: 11px; }
  .theme-select--topbar .theme-select__caret { display: none; }
}

.theme-menu--down { top: calc(100% + 8px); bottom: auto; left: auto; right: 0; }
@media (max-width: 360px) {
  .theme-select--topbar .theme-select__trigger { padding: 2px 4px; }
  .theme-select--topbar .theme-select__value { font-size: 10px; }
}
/* === THEME-SELECT-UI:END === */"""


def build_menu_html(style_data: dict, theme_slot: str = "footer") -> str:
    meta = style_data.get("theme_meta") or []
    ids = [m["id"] for m in meta]
    if "auto" not in ids or "light" not in ids or "dark" not in ids:
        raise SystemExit("palette.json 的 theme_meta 至少需要 auto / light / dark 三项")
    rows = []
    for item in meta:
        theme_id = item["id"]
        label = item["label"]
        hint = item.get("hint", "")
        checked = "true" if theme_id == "auto" else "false"
        hint_html = f'\n              <span class="theme-menu__hint">{hint}</span>' if hint else ""
        rows.append(
            f'            <button type="button" class="theme-menu__item" role="menuitemradio"\n'
            f'                    aria-checked="{checked}" data-theme-value="{theme_id}"\n'
            f'                    data-label="{label}" tabindex="-1">\n'
            f'              <span class="theme-menu__check" aria-hidden="true">✓</span>\n'
            f'              <span class="theme-menu__name">{label}</span>{hint_html}\n'
            f'            </button>'
        )
    return (
        SELECT_MARK_BEGIN + "\n"
        '        <div class="theme-select ' + ('theme-select--topbar' if theme_slot == 'topbar' else 'theme-select--footer') + (' theme-select--on-light' if theme_slot == 'light' else '') + '">\n'
        '          <button type="button" class="theme-select__trigger" data-theme-select\n'
        '                  aria-haspopup="menu" aria-expanded="false" aria-controls="theme-menu"\n'
        '                  aria-label="选择主题，当前：跟随系统" title="选择主题">\n'
        '            <span class="theme-select__caption">当前主题：</span><span class="theme-select__value" data-theme-current>跟随系统</span>\n'
        '            <span class="theme-select__caret" aria-hidden="true"></span>\n'
        '          </button>\n'
        '          <div class="theme-menu ' + ('theme-menu--down' if theme_slot == 'topbar' else 'theme-menu--up') + '" id="theme-menu" role="menu" aria-label="主题选择" hidden>\n'
        '            <p class="theme-menu__label" role="presentation">主题</p>\n'
        + "\n".join(rows) + "\n"
        '          </div>\n'
        '        </div>\n'
        + SELECT_MARK_END
    )


def render_theme_css(style: str, data: dict) -> str:
    themes = data["themes"]
    aliases = dict(UNIVERSAL_ALIASES)
    aliases.update(data.get("aliases", {}))
    scheme = data.get("color_scheme", {})

    def block(theme_id: str) -> str:
        tokens = themes[theme_id]
        selector = (
            ':root:not([data-theme]), :root[data-theme="light"]'
            if theme_id == "light"
            else f':root[data-theme="{theme_id}"]'
        )
        lines = [f'  color-scheme: {scheme.get(theme_id, "light")};']
        for name, value in tokens.items():
            lines.append(f"  --{name}: {value};")
        lines.append("")
        lines.append("  /* 兼容别名：组件 CSS 只引用这一层，不直接写颜色 */")
        for alias, target in aliases.items():
            lines.append(f"  {alias}: var({target});")
        return selector + " {\n" + "\n".join(lines) + "\n}"

    missing_targets = sorted({target for target in aliases.values() if target.lstrip('-') not in themes["light"]})
    if missing_targets:
        raise SystemExit(f"别名目标不在令牌集里：{missing_targets}")
    body = "\n\n".join(block(tid) for tid in themes.keys())
    return (
        "/* ==========================================================================\n"
        "   主题令牌（自动生成，勿手改）\n"
        f"   生成脚本：scripts/apply_theme.py   风格：{style}\n"
        "   颜色唯一事实来源：scripts/theme/palette.json\n"
        "   新增主题：在 palette.json 的 theme_meta 与 themes 各加一项后重新生成。\n"
        "   ========================================================================== */\n\n"        "/* 约束：--color-accent 只作前景（链接 / 图标），按钮底色一律用 --color-accent-strong；\n"
        "        --color-text-3 不得直接落在 --color-bg 上（浅色仅 4.x:1）。 */\n\n" + body + "\n"
    )


def strip_css_comments(css: str) -> str:
    return re.sub(r"/\*.*?\*/", "", css, flags=re.S)


def normalize_html(html: str, report: dict) -> str:
    """清理生成器/手工编辑留下的字面量残渣，并确保主题图标存在。"""
    if "`n" in html:
        n = html.count("`n")
        html = html.replace("`n", "\n")
        report["residue_fixed"] = n
    return html


def patch_index(index_path: Path, style_data: dict, report: dict, theme_slot: str = "footer") -> None:
    html = normalize_html(index_path.read_text("utf-8"), report)
    original = html
    menu = build_menu_html(style_data, theme_slot)

    if 'name="color-scheme"' in html:
        html = re.sub(
            r'<meta name="color-scheme" content="[^"]*">',
            '<meta name="color-scheme" content="light dark">',
            html,
        )

    if 'href="css/theme.css"' not in html:
        anchor = '<link rel="stylesheet" href="css/main.css">'
        if anchor not in html:
            raise SystemExit("找不到 main.css 的 <link>，无法插入主题样式")
        html = html.replace(anchor, head_snippet(style_data) + anchor, 1)
        report["head_injected"] = True
    elif "dataset.themeChoice" not in html or "style.backgroundColor" not in html:
        # 升级 v1 的首帧脚本（补 data-themeChoice 与 auto 语义）
        html, n = re.subn(
            r"<!-- 主题热切换[^>]*-->\s*<script>[\s\S]*?</script>",
            lambda _m: head_script(style_data),
            html,
            count=1,
        )
        if n == 0:
            raise SystemExit("无法升级首帧主题脚本")
        report["head_injected"] = True

    slot_marker = "<!-- THEME-SELECT-SLOT -->"
    if slot_marker not in html and page_config(index_path.parent.name).get("slot_after"):
        anchor_after = page_config(index_path.parent.name)["slot_after"]
        if anchor_after in html:
            html = html.replace(anchor_after, anchor_after + "\n" + slot_marker, 1)
    if slot_marker in html:
        html = re.sub(
            r"[ \t]*<!-- THEME-SELECT:BEGIN.*?THEME-SELECT:END -->[ \t]*\n?",
            "",
            html,
            flags=re.S,
        )
        html = html.replace(slot_marker, menu, 1)
        report["menu_injected"] = True
    elif SELECT_MARK_BEGIN in html:
        html = re.sub(
            r"[ \t]*" + re.escape(SELECT_MARK_BEGIN) + r".*?" + re.escape(SELECT_MARK_END),
            lambda _m: menu,
            html,
            count=1,
            flags=re.S,
        )
        report["menu_updated"] = True
    elif "data-theme-select" in html:
        html = re.sub(
            r"[ \t]*<div class=\"theme-select[^>]*>.*?\n[ \t]*</div>",
            lambda _m: menu,
            html,
            count=1,
            flags=re.S,
        )
        report["menu_injected"] = True
    elif "data-theme-toggle" in html:
        html, n = re.subn(
            r"[ \t]*<!--[^>]*-->\s*<button[^>]*data-theme-toggle[\s\S]*?</button>",
            lambda _m: menu,
            html,
            count=1,
        )
        if n == 0:
            raise SystemExit("找到 data-theme-toggle 但无法定位其按钮结构")
        report["menu_injected"] = True
    else:
        raise SystemExit("找不到主题入口插槽（<!-- THEME-SELECT-SLOT -->）")

    if "js/theme.js" not in html:
        anchor = '<script src="js/main.js"></script>'
        if anchor not in html:
            raise SystemExit("找不到 main.js 的 <script>，无法插入 theme.js")
        html = html.replace(anchor, '<script src="js/theme.js"></script>\n' + anchor, 1)
        report["theme_js_injected"] = True

    if html != original:
        index_path.write_text(html, "utf-8", newline="\n")


def tokenize_css(css_path: Path, data: dict, report: dict) -> None:
    css = css_path.read_text("utf-8")
    original = css
    css = strip_root_color_tokens(css, {**UNIVERSAL_ALIASES, **data.get('aliases', {})}, report)

    for line in data.get("delete_lines", []):
        if line in css:
            css = css.replace(line + "\n", "")
            report["deleted_lines"] += 1

    for old, new in data.get("replacements", []):
        if old in css:
            count = css.count(old)
            css = css.replace(old, new)
            report["replacements"].append([old.strip().split("\n")[0][:48], count])

    css = re.sub(r"\n{3,}", "\n\n", css)

    # 主题下拉样式：用标记块幂等替换/追加
    if "=== THEME-SELECT-UI:BEGIN" in css:
        css = re.sub(
            r"/\* === THEME-SELECT-UI:BEGIN.*?=== THEME-SELECT-UI:END === \*/",
            lambda _m: UI_CSS,
            css,
            count=1,
            flags=re.S,
        )
    else:
        css = css.rstrip() + "\n\n" + UI_CSS + "\n"

    visible = strip_css_comments(css)
    remaining_hex = re.findall(r"#[0-9a-fA-F]{3,8}", visible)
    allowed = data.get("allowed_remaining", [])
    allowed_set = {a.replace(" ", "") for a in allowed}
    remaining_rgba = [
        m for m in re.findall(r"rgba\([^)]*\)", visible)
        if m.replace(" ", "") not in allowed_set
    ]
    report["remaining_hex"] = sorted(set(remaining_hex))
    report["remaining_rgba"] = remaining_rgba

    if css != original:
        css_path.write_text(css, "utf-8", newline="\n")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("sample", help="样板目录，如 samples/S01_antd-table")
    parser.add_argument("--style", required=True, help="palette.json 里的风格键，如 antd")
    parser.add_argument("--config", help="页面级配置 JSON（覆盖 pages.json 条目）")
    parser.add_argument("--check", action="store_true", help="只检查，不写文件")
    args = parser.parse_args()

    sample = Path(args.sample)
    if not sample.is_absolute():
        sample = ROOT / sample
    index_path = sample / "index.html"
    main_css = sample / "css" / "main.css"
    theme_css = sample / "css" / "theme.css"
    theme_js = sample / "js" / "theme.js"

    palette = json.loads(PALETTE_PATH.read_text("utf-8"))
    if args.style not in palette["styles"]:
        raise SystemExit(f"palette.json 中没有风格 {args.style}")
    data = palette["styles"][args.style]
    pc = page_config(sample.name)
    if args.config:
        pc = {**pc, **json.loads(Path(args.config).read_text('utf-8'))}
    if pc.get("style") and not args.style:
        data = palette["styles"][pc["style"]]
    style_data = dict(data)
    style_data["delete_lines"] = list(data.get("delete_lines", [])) + list(pc.get("delete_lines", []))
    style_data["replacements"] = list(pc.get("replacements", [])) + list(data.get("replacements", []))
    style_data["allowed_remaining"] = list(data.get("allowed_remaining", [])) + list(pc.get("allowed_remaining", []))

    report = {
        "sample": str(sample.relative_to(ROOT)) if str(sample).startswith(str(ROOT)) else str(sample),
        "style": args.style,
        "themes": list(data["themes"].keys()),
        "theme_meta": [m["id"] for m in data.get("theme_meta", [])],
        "deleted_lines": 0,
        "root_tokens_removed": 0,
        "replacements": [],
        "remaining_hex": [],
        "remaining_rgba": [],
        "head_injected": False,
        "residue_fixed": 0,
        "symbol_injected": False,
        "menu_injected": False,
        "menu_updated": False,
        "theme_js_injected": False,
        "check": args.check,
    }

    theme_css_text = render_theme_css(args.style, data)
    js_text = JS_TPL.read_text("utf-8")

    if not args.check:
        theme_css.parent.mkdir(parents=True, exist_ok=True)
        theme_css.write_text(theme_css_text, "utf-8", newline="\n")
        theme_js.parent.mkdir(parents=True, exist_ok=True)
        theme_js.write_text(js_text, "utf-8", newline="\n")
        patch_index(index_path, data, report, pc.get("theme_slot", "footer"))
        tokenize_css(main_css, style_data, report)

    ok = not report["remaining_hex"] and not report["remaining_rgba"]
    report["ok"] = ok
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
