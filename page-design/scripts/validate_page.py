#!/usr/bin/env python3
"""
validate_page.py —— 样板页静态校验（对应 references/validation-rules.md 的 CLI）

用法：
    python scripts/validate_page.py samples/S01_antd-table
    python scripts/validate_page.py samples/S01_antd-table/index.html
    python scripts/validate_page.py samples/S01_antd-table --json

负责文本层面能查的项：
    V01/V02 对比度（读取 meta.json 的 palette 逐对计算）
    V04 图片替代文本、图标按钮可访问名称
    V05 不只靠颜色（状态标签带文字）
    V06 间距为 4/8 倍数（建议级）
    V10 交互状态样式定义齐全
    V13 h1 唯一
    V14 无外部网络依赖
    V15 无占位废话
    V16 基础语义
    V17 资源完整 + 命名规范 + meta.json 字段齐全
运行时项（焦点、横向滚动、真实对比度、伪交互、截图）由 scripts/verify_page.mjs 负责。
"""
import json
import re
import sys
from pathlib import Path

try:  # Windows 控制台默认 GBK，统一按 UTF-8 输出
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except (AttributeError, ValueError):
    pass

RED, YELLOW, GREEN, RESET = "", "", "", ""

results = []  # (level, id, ok, message)


def add(level, vid, ok, message):
    results.append((level, vid, ok, message))


# ---------------------------------------------------------------- 工具
def relative_luminance(hex_color):
    h = hex_color.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)


def contrast(fg, bg):
    la, lb = relative_luminance(fg), relative_luminance(bg)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


BANNED = [
    "lorem ipsum", "lorem", "todo", "待补充", "xxx", "示例文本", "test1", "test2",
    "张三", "李四", "王五", "占位文本", "placeholder text", "敬请期待", "即将上线",
]
# 只查「成功提示」本身，不查"已完成"这类正常叙述（例如项目描述里的"已完成一半"）
SUCCESS_FAKE = [
    "保存成功", "提交成功", "操作成功", "删除成功", "导出成功", "创建成功",
    "更新成功", "修改成功", "设置成功", "发布成功", "上传成功", "复制成功",
    "已保存", "已提交审核",
]


def read(path):
    for enc in ("utf-8", "utf-8-sig", "gbk"):
        try:
            return path.read_text(encoding=enc)
        except UnicodeDecodeError:
            continue
    return path.read_text(encoding="utf-8", errors="replace")


def png_size(path):
    """读 PNG IHDR 的宽高（大端）。"""
    try:
        data = path.read_bytes()
        if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n":
            return None
        return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    except OSError:
        return None


# ---------------------------------------------------------------- 定位文件
LIB_MODE = "--lib" in sys.argv


def resolve(argv):
    target = Path(argv[0]).resolve()
    if target.is_file():
        target = target.parent
    return target


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    as_json = "--json" in sys.argv
    # --lib：样板库模式。样板库为控制包体积不携带整页截图（58 张约 14MB，
    # 会让 skill 保存超时），截图缺失降级为「建议」；需要截图时跑 scripts/shot_all.mjs 生成。
    # 实际项目产物不要用 --lib，必须带截图。
    if not args:
        print("用法：python scripts/validate_page.py <样板目录 | index.html> [--json]")
        return 2

    root = resolve(args)
    name = root.name

    # --- 命名规范 ---
    # 任务书 3.4：S{两位编号}_{英文短名}，编号的 S 为大写
    naming_ok = bool(re.fullmatch(r"S\d{2}_[a-z0-9-]{2,20}", name))
    add("红线", "命名 样板文件夹", naming_ok,
        f"文件夹 {name}" + ("" if naming_ok else " 不符合 S{两位编号}_{英文短名}，全小写短横线"))

    # --- V17：必需文件 ---
    index = root / "index.html"
    add("红线", "V17 index.html", index.exists(), "index.html 存在" if index.exists() else "缺少 index.html")
    if not index.exists():
        report(name, as_json)
        return 1

    meta_path = root / "meta.json"
    add("红线", "§8 meta.json", meta_path.exists(), "meta.json 存在" if meta_path.exists() else "缺少 meta.json")

    shot = root / "screenshot.png"
    if shot.exists():
        kb = round(shot.stat().st_size / 1024)
        dims = png_size(shot)
        if dims is None:
            add("红线", "V18 截图是 1440 宽整页", False, "screenshot.png 不是有效 PNG")
        else:
            width, height = dims
            add("红线", "V18 截图是 1440 宽整页",
                width == 1440 and shot.stat().st_size > 20000,
                f"{width}×{height}，{kb}KB" +
                ("" if width == 1440 else "（宽度应为 1440）") +
                ("" if shot.stat().st_size > 20000 else "（小于 20KB，疑似白图）"))
            add("建议" if height != 900 else "红线", "V18 不是 900 视口裁切", height != 900,
                f"高度 {height}px" + ("，正好 900px 需人工确认是否整页" if height == 900 else "（整页高度，由 verify_page.mjs 对照 scrollHeight 复核）"))
    else:
        add("建议" if LIB_MODE else "红线", "V18 截图是 1440 宽整页", False,
            "样板库不携带整页截图（控包体积），需要时跑 scripts/shot_all.mjs 生成"
            if LIB_MODE else "缺少 screenshot.png（允许 pending，但必须说明）")

    # --- 文件命名与杂物 ---
    bad_names, clutter, ver_suffix = [], [], []
    for f in root.rglob("*"):
        if not f.is_file():
            continue
        rel = f.relative_to(root).as_posix()
        if not re.fullmatch(r"[a-z0-9._/-]+", f.name):
            bad_names.append(rel)
        if re.search(r"_(v\d+|new|bak|old|copy|final)$", f.stem, re.I):
            ver_suffix.append(rel)
        if f.suffix.lower() in (".md", ".txt", ".tmp", ".log", ".psd", ".ai", ".sketch"):
            clutter.append(rel)
    add("红线", "命名 文件", not bad_names,
        "所有文件名小写英文" if not bad_names else f"不合规：{', '.join(bad_names[:5])}")
    add("红线", "命名 无版本后缀", not ver_suffix,
        "无 _v2/_new/_bak" if not ver_suffix else f"存在版本后缀：{', '.join(ver_suffix)}")
    add("红线", "交付 无杂物", not clutter,
        "无 README/笔记/临时文件" if not clutter else f"存在杂物：{', '.join(clutter)}")

    html = read(index)
    css_files = sorted(root.glob("css/*.css"))
    js_files = sorted(root.glob("js/*.js"))
    source_text = html + "\n" + "\n".join(read(p) for p in css_files + js_files)

    # --- V19：底部说明条（§6.5）---
    foot_m = re.search(
        r'<(?:p|div)[^>]*class="[^"]*\bfootnote\b[^"]*"[^>]*>(.*?)</(?:p|div)>',
        html, re.S | re.I)
    foot_text = ""
    if foot_m:
        foot_text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", foot_m.group(1))).strip()
    demo_ok = "演示用假数据" in foot_text
    except_m = re.search(r"除(.+?)外", foot_text)
    except_items = [s.strip() for s in re.split(r"[、,，]", except_m.group(1))] if except_m else []
    except_items = [s for s in except_items if s]
    add("红线", "V19 底部说明条", bool(foot_m) and demo_ok and bool(except_m),
        f"「{foot_text[:70]}」" if foot_m else "缺少 .footnote 说明条")

    # --- V21：页内锚点（目标存在 / 指向带标题的区块 / scrollspy 证据）---
    # 只算 <a href="#x">，不要把 SVG <use href="#i-x"> 符号也当成锚点
    in_page_anchors = [m.group(1) for m in re.finditer(r'<a\b[^>]*href="#([^"]+)"', html) if m.group(1)]
    broken = []
    for anchor in in_page_anchors:
        if not re.search(r'id=["\']' + re.escape(anchor) + r'["\']', html):
            broken.append(anchor)
    add("红线", "V21 锚点目标存在", not broken,
        f"{len(set(in_page_anchors))} 个页内锚点都有对应 id" if not broken
        else f"href 指向的 id 不存在：{sorted(set(broken))}")

    if len(set(in_page_anchors)) >= 2:
        headingless = []
        for anchor in set(in_page_anchors):
            m = re.search(r'<(\w+)[^>]*id=["\']' + re.escape(anchor) + r'["\'][^>]*>', html)
            if not m:
                continue
            tag = m.group(1).lower()
            # 跳过 skip-link 的目标（main/body 不是内容区块）
            if tag not in ("section", "article", "div", "p", "h1", "h2", "h3", "li"):
                continue
            if not re.search(r"<h[23][\s>]", html[m.start():m.start() + 500]):
                headingless.append(anchor)
        add("建议", "V21 锚点指向带标题的区块", not headingless,
            "锚点目标都有 h2/h3 标题" if not headingless else f"目标区块里找不到 h2/h3：{sorted(headingless)}")
        has_spy = ("aria-current" in source_text) and ("is-active" in source_text)
        add("红线", "V21 锚点 scrollspy 实现", has_spy,
            "代码里有 is-active + aria-current" if has_spy
            else "有锚点导航但找不到 scrollspy 痕迹（.is-active / aria-current）")

    # --- V14：外部网络依赖 ---
    ext_hits = []
    for label, pattern in [
        ("src", r'<script[^>]+src\s*=\s*["\'](https?://[^"\']+)'),
        ("href", r'<link[^>]+href\s*=\s*["\'](https?://[^"\']+)'),
        ("@import", r'@import\s+(?:url\()?["\']?(https?://[^"\')]+)'),
        ("url()", r'url\(\s*["\']?(https?://[^"\')]+)'),
        ("字体", r'<link[^>]+href\s*=\s*["\'][^"\']*fonts\.'),
    ]:
        for m in re.finditer(pattern, html + "\n" + "\n".join(read(p) for p in css_files), re.I):
            ext_hits.append(f"{label}:{m.group(1)[:60]}")
    add("红线", "V14 无外部网络依赖", not ext_hits,
        "无外链资源（断网可开）" if not ext_hits else f"发现外链：{'; '.join(ext_hits[:5])}")

    # --- V16：基础语义 ---
    add("红线", "V16 lang", bool(re.search(r'<html[^>]+lang\s*=\s*["\']zh', html, re.I)), "html lang=zh-CN")
    add("红线", "V16 viewport", bool(re.search(r'<meta[^>]+name\s*=\s*["\']viewport', html, re.I)), "有 viewport meta")
    title_m = re.search(r"<title>(.*?)</title>", html, re.S | re.I)
    add("红线", "V16 title", bool(title_m and title_m.group(1).strip()),
        f"title = 「{title_m.group(1).strip() if title_m else ''}」")

    # --- V13：h1 唯一 ---
    h1 = len(re.findall(r"<h1[\s>]", html, re.I))
    add("红线", "V13 h1 唯一", h1 == 1, f"h1 数量 = {h1}")

    # --- V04：图片 alt ---
    imgs = re.findall(r"<img\b[^>]*>", html, re.I)
    no_alt = [t for t in imgs if not re.search(r"\balt\s*=", t, re.I)]
    add("红线", "V04 图片替代文本", not no_alt,
        f"{len(imgs)} 张图片均有 alt" if not no_alt else f"{len(no_alt)} 张图片缺 alt")

    # 图标按钮（含 svg 且无可见文字的 button）必须有 aria-label
    icon_btns = re.findall(r"<button\b([^>]*)>(.*?)</button>", html, re.S | re.I)
    bad_icon_btn = []
    for attrs, inner in icon_btns:
        has_svg = "<svg" in inner.lower()
        visible_text = re.sub(r"<[^>]+>", "", inner).strip()
        if has_svg and not visible_text and "aria-label" not in attrs.lower():
            bad_icon_btn.append(attrs.strip()[:50])
    add("红线", "V04 图标按钮可访问名称", not bad_icon_btn,
        "图标按钮均有 aria-label" if not bad_icon_btn else f"缺 aria-label：{bad_icon_btn[:3]}")

    # --- V05：状态不只靠颜色（状态标签必须有文字，不能只有一个色点）---
    # 先去掉装饰用的色点 span，否则非贪婪匹配会停在色点的闭合标签上
    html_no_dot = re.sub(
        r'<span[^>]*class="[^"]*tag__dot[^"]*"[^>]*>\s*</span>', "", html, flags=re.I)
    color_only = []
    for m in re.finditer(r'<(\w+)[^>]*class="[^"]*\btag\b[^"]*"[^>]*>(.*?)</\1>',
                         html_no_dot, re.S | re.I):
        inner_text = re.sub(r"<[^>]+>", "", m.group(2)).strip()
        if not inner_text:
            color_only.append(re.sub(r"\s+", " ", m.group(0))[:48])
    add("红线", "V05 不只靠颜色", not color_only,
        "状态标签均带文字" if not color_only else f"仅用颜色表达的状态：{color_only[:3]}")

    # --- V15：占位废话 ---
    low = source_text.lower()
    found = [w for w in BANNED if w in low]
    add("红线", "V15 无占位废话", not found,
        "无 lorem/TODO/待补充/假人名" if not found else f"发现：{found}")
    fake_ok = [w for w in SUCCESS_FAKE if w in source_text]
    add("红线", "§6 不假装成功", not fake_ok,
        "无假的成功提示" if not fake_ok else f"发现假成功文案：{fake_ok}")

    # --- V17：相对路径资源存在 ---
    missing = []
    for m in re.finditer(r'<(?:script|link|img|source)\b[^>]*?(?:src|href)\s*=\s*["\']([^"\']+)["\']', html, re.I):
        ref = m.group(1)
        if re.match(r"^(https?:|data:|#|//)", ref, re.I):
            continue
        if ref.startswith("/"):
            missing.append(f"绝对路径 {ref}")
            continue
        if not (root / ref).exists():
            missing.append(ref)
    add("红线", "V17 相对路径资源完整", not missing,
        "引用的 css/js/图片全部存在且为相对路径" if not missing else f"缺失：{missing[:5]}")

    # --- V10：交互状态样式 ---
    css_all = "\n".join(read(p) for p in css_files)
    has_form_controls = bool(re.search(r"<(?:input|select|textarea)\b", html, re.I))
    states = {
        "hover": ":hover" in css_all,
        "focus-visible": ":focus-visible" in css_all or ":focus" in css_all,
        "disabled": ":disabled" in css_all or "[disabled]" in css_all,
        "active": ":active" in css_all,
    }
    # error 态只对有表单控件的页面要求；纯详情 / 纯展示页不适用
    if has_form_controls:
        states["error"] = ".is-error" in css_all or ".error" in css_all
    missing_states = [k for k, v in states.items() if not v]
    add("红线", "V10 交互状态齐全", not missing_states,
        ("hover/focus/active/disabled" + ("/error" if has_form_controls else "（本页无表单控件，error 态不适用）") + " 均有定义")
        if not missing_states else f"缺状态：{missing_states}")
    # 去掉注释再查，避免把「绝不用 outline:none」这类说明判成违规
    css_code = re.sub(r"/\*.*?\*/", "", css_all, flags=re.S)
    has_bare_outline_none = bool(re.search(r"outline\s*:\s*none", css_code, re.I))
    add("红线", "V03 无 outline:none 裸抹", not has_bare_outline_none,
        "未使用 outline:none" if not has_bare_outline_none else "存在 outline:none 且无替代方案")

    # --- V06：间距（建议级）---
    spacing_vals = [int(v) for v in re.findall(r"(?:padding|margin|gap)\s*:\s*(\d+)px", css_all)]
    bad_spacing = sorted({v for v in spacing_vals if v % 4 != 0})
    add("建议", "V06 间距 4/8 倍数", not bad_spacing,
        f"抽查 {len(spacing_vals)} 个间距值，均为 4 的倍数" if not bad_spacing
        else f"非 4 倍数：{bad_spacing[:8]}")

    # --- meta.json ---
    meta = None
    if meta_path.exists():
        raw_bytes = meta_path.read_bytes()
        has_bom = raw_bytes.startswith(b"\xef\xbb\xbf")
        add("红线", "V23 meta.json 无 BOM", not has_bom,
            "UTF-8 无 BOM" if not has_bom else "文件带 UTF-8 BOM，json.load(encoding='utf-8') 会抛异常")
        try:
            meta = json.loads(raw_bytes.decode("utf-8"))
            add("红线", "§8 meta.json 可解析", True, "JSON 合法")
        except (json.JSONDecodeError, UnicodeDecodeError) as exc:
            add("红线", "§8 meta.json 可解析", False, f"JSON 解析失败：{exc}")

    if meta:
        required = ["id", "name", "task", "style_source", "style_keywords",
                    "layout_width_strategy", "layout_skeleton", "density", "color_mode",
                    "palette", "typography", "spacing_base", "radius", "breakpoints",
                    "best_for", "not_for", "interactions", "pseudo_interactions", "files", "wcag"]
        absent = [k for k in required if k not in meta]
        add("红线", "§8 meta.json 字段齐全", not absent,
            "全部必填字段齐全" if not absent else f"缺字段：{absent}")

        strategy = meta.get("layout_width_strategy")
        add("红线", "§7.4 宽度策略合法", strategy in ("fixed", "fluid", "adaptive", "responsive"),
            f"layout_width_strategy = {strategy}")

        files = meta.get("files", {})
        listed = []
        for k in ("html", "css", "js", "assets"):
            v = files.get(k)
            if isinstance(v, list):
                listed.extend(v)
        not_exist = [p for p in listed if not (root / p).exists()]
        add("红线", "§8 files 与实际一致", not not_exist,
            f"files 列出的 {len(listed)} 个文件都存在" if not not_exist else f"列了但不存在：{not_exist}")
        # 反向：磁盘上有的 html/css/js 是否都列了
        actual = sorted(p.relative_to(root).as_posix() for p in (list(root.glob("*.html")) +
                       list(root.glob("css/*")) + list(root.glob("js/*"))))
        unlisted = [p for p in actual if p not in listed]
        add("建议", "§8 files 无遗漏", not unlisted,
            "磁盘文件均已登记" if not unlisted else f"未登记：{unlisted}")

        # palette 必须真实用到
        palette = meta.get("palette", {})
        unused = []
        for token, value in palette.items():
            if not re.fullmatch(r"#[0-9a-fA-F]{3,8}", str(value)):
                continue
            if str(value).lower() not in source_text.lower():
                unused.append(f"{token}={value}")
        add("红线", "§8 palette 与实际用色一致", not unused,
            f"{len(palette)} 个色值均在代码中出现" if not unused else f"未使用：{unused}")

        # meta 里的 body_contrast 是否与 palette 可复算的自洽
        wcag = meta.get("wcag", {})
        need = ["body_contrast", "large_text_contrast", "focus_visible", "keyboard_reachable"]
        absent_w = [k for k in need if k not in wcag]
        add("红线", "§8 wcag 字段齐全", not absent_w,
            "wcag 字段齐全" if not absent_w else f"缺：{absent_w}")
        try:
            calc = contrast(palette.get("text", "#000000"), palette.get("bg", "#ffffff"))
            declared = float(str(wcag.get("body_contrast", "0")).split(":")[0])
            ok = abs(calc - declared) < 0.6
            add("建议", "§8 body_contrast 可复算", ok,
                f"声明 {declared}:1，复算 {calc:.2f}:1")
        except (ValueError, TypeError):
            add("建议", "§8 body_contrast 可复算", False, "无法复算 body_contrast")

        # 与任务书第二节的指定值对照
        expect = EXPECTED.get(meta.get("id"))
        if expect:
            checks = {
                "style_source": expect["style_source"],
                "layout_skeleton": expect["layout_skeleton"],
                "layout_width_strategy": expect["layout_width_strategy"],
            }
            diff = [f"{k}={meta.get(k)}（应为 {v}）" for k, v in checks.items() if meta.get(k) != v]
            add("红线", "§2 风格/骨架/宽度符合任务书", not diff,
                "与任务书一致" if not diff else f"不一致：{diff}")

        # --- V19 / V20：真交互与伪交互互为补集 ---
        pi = meta.get("pseudo_interactions", [])
        inter = meta.get("interactions", [])
        pi = pi if isinstance(pi, list) else []
        inter = inter if isinstance(inter, list) else []
        add("红线", "V20 两个清单都存在且非空", len(pi) > 0 and len(inter) > 0,
            f"interactions {len(inter)} 条 / pseudo_interactions {len(pi)} 条" if pi and inter
            else "有一侧为空，说明存在没登记的交互")

        triggers = " ".join(str(p.get("trigger", "")) for p in pi if isinstance(p, dict))
        tokens = re.findall(r"「([^」]+)」", triggers)
        pseudo_values = sorted(set(re.findall(r'data-pseudo="([^"]+)"', source_text)))
        unmapped = [v for v in pseudo_values if v not in triggers]
        add("红线", "V20 每个 data-pseudo 都能在 pseudo_interactions 里找到", not unmapped,
            f"{len(pseudo_values)} 个伪交互入口全部有记录" if not unmapped
            else f"未登记：{unmapped}")

        overlap = [t for t in tokens if any(t in str(line) for line in inter)]
        add("红线", "V20 两个清单无重叠", not overlap,
            "无重叠" if not overlap else f"既真做又弹提示：{overlap}")

        bad_except = [i for i in except_items if not any(i in str(line) for line in inter)]
        add("红线", "V19 除…外清单在 interactions 里都有对应",
            bool(except_items) and not bad_except,
            f"{len(except_items)} 项全部对应" if except_items and not bad_except
            else f"说明条写了但 interactions 没有：{bad_except}")

    # --- V25：公司 / 组织名称规范（统一 Zhous，见任务书 §十七）---
    banned_org = re.compile(r"云启|瀚海|某某|城商行|连锁零售|智造集团|速运物流|明川设计")
    org_hits = []
    org_files = [root / "index.html", root / "meta.json"] + list(root.glob("css/*.css")) + list(root.glob("js/*.js"))
    for path_obj in org_files:
        if not path_obj.exists():
            continue
        text = read(path_obj)
        for match in banned_org.finditer(text):
            line_no = text[:match.start()].count("\n") + 1
            org_hits.append(f"{path_obj.name}:{line_no}「{match.group(0)}」")
    add("红线", "V25 公司/组织名称统一为 Zhous",
        not org_hits,
        "未出现非 Zhous 的公司/组织名称" if not org_hits
        else "发现：" + "；".join(org_hits[:6]))

    # --- V26：吸顶高度变化时锚点净空必须动态（任务书 §16.3 / 红线 25）---
    nav_blocks = re.findall(r'<nav\b[^>]*>(.*?)</nav>', html, re.S)
    has_anchor_nav = any(len(re.findall(r'<a[^>]+href="#[A-Za-z]', block)) >= 2 for block in nav_blocks)
    has_sticky = bool(re.search(r"position:\s*(?:sticky|fixed)", css_all))
    hardcoded_sm = sorted(set(re.findall(r"scroll-margin-top:\s*(\d+)px", css_all)))
    dynamic_sm = ("--sticky-offset" in source_text) or bool(re.search(r"scroll-margin-top:\s*calc\(", css_all))
    if has_anchor_nav and has_sticky:
        add("红线", "V26 吸顶高度变化时锚点净空动态", dynamic_sm and not hardcoded_sm,
            "使用 --sticky-offset / calc() 动态计算" if dynamic_sm and not hardcoded_sm
            else f"写死 scroll-margin-top：{hardcoded_sm}（须改为动态变量，见任务书 §16.3）")
    else:
        add("红线", "V26 吸顶高度变化时锚点净空动态", True, "本页无锚点导航或无吸顶栏，不适用")

    # --- V27：主题热切换完整性（任务书 §18 / 红线 33、34）---
    theme_css = root / "css" / "theme.css"
    theme_js = root / "js" / "theme.js"
    meta_obj = {}
    try:
        meta_obj = json.loads((root / "meta.json").read_text("utf-8"))
    except Exception:
        meta_obj = {}
    meta_themes = meta_obj.get("themes", [])
    color_mode = str(meta_obj.get("color_mode") or "").lower()
    # 单套配色（light / dark）不需要主题切换下拉与 dark 截图，豁免 V27 前两项；
    # 第三项「颜色令牌化」仍然检查。
    single_scheme = color_mode in ("light", "dark")
    if theme_css.exists():
        select_ok = (
            "data-theme-select" in html
            and 'id="theme-menu"' in html
            and 'role="menuitemradio"' in html
            and html.count("data-theme-value=") >= 3
            and 'data-theme-value="auto"' in html
            and "data-theme-current" in html
            and "当前主题：" in html
        )
        head_ok = "dataset.themeChoice" in html and "css/theme.css" in html
        js_ok = theme_js.exists() and "dshTheme" in read(theme_js)
        shot_dark = root / "screenshot-dark.png"
        shot_ok = shot_dark.exists() and shot_dark.stat().st_size > 20000
        if single_scheme:
            add("红线", "V27 主题下拉与热切换三件套", True,
                f"单套配色（color_mode={color_mode}），不需要主题切换下拉")
            add("红线", "V27 双主题截图与 meta.themes", True,
                f"单套配色（color_mode={color_mode}），不需要 screenshot-dark.png")
        else:
            add("红线", "V27 主题下拉与热切换三件套", select_ok and head_ok and js_ok,
                "首帧脚本 + theme.css + theme.js + 主题下拉（跟随系统/浅色/深色）齐全"
                if select_ok and head_ok and js_ok
                else f"缺：下拉={not select_ok} 首帧脚本={not head_ok} theme.js={not js_ok}")
            if LIB_MODE:
                add("红线", "V27 双主题截图与 meta.themes",
                    "light" in meta_themes and "dark" in meta_themes,
                    f"样板库不携带整页截图；themes={meta_themes}（截图跑 scripts/shot_all.mjs 生成）")
            else:
                add("红线", "V27 双主题截图与 meta.themes",
                    shot_ok and "light" in meta_themes and "dark" in meta_themes,
                    f"screenshot-dark.png={'有' if shot_ok else '缺'}；themes={meta_themes}")
        others = [p for p in sorted(root.glob("css/*.css")) if p.name != "theme.css"]
        naked = []
        for p in others:
            visible = re.sub(r"/\*.*?\*/", "", read(p), flags=re.S)
            naked += [f"{p.name}:{h}" for h in re.findall(r"#[0-9a-fA-F]{3,8}", visible)]
        add("红线", "V27 颜色令牌化（theme.css 之外无裸色值）", not naked,
            "颜色只在 css/theme.css 定义" if not naked
            else "裸色值：" + "；".join(naked[:6]))
    else:
        add("红线", "V27 主题热切换三件套", True, "未启用主题热切换（不适用）")

    report(name, as_json)
    reds = [r for r in results if r[0] == "红线" and not r[2]]
    return 0 if not reds else 1


# 任务书第二节的硬约束（编号 -> 指定风格/骨架/宽度策略）
EXPECTED = {
    "S01": {"style_source": "Ant Design", "layout_skeleton": "双栏 + 表格", "layout_width_strategy": "responsive"},
    "S02": {"style_source": "Arco Design", "layout_skeleton": "双栏 + 卡片", "layout_width_strategy": "responsive"},
    "S03": {"style_source": "Ant Design", "layout_skeleton": "双栏 + 单栏正文", "layout_width_strategy": "responsive"},
    "S04": {"style_source": "Apple HIG", "layout_skeleton": "双栏 + 单栏正文", "layout_width_strategy": "fluid"},
    "S05": {"style_source": "Ant Design", "layout_skeleton": "单栏（窄版心）", "layout_width_strategy": "responsive"},
    "S06": {"style_source": "Apple HIG", "layout_skeleton": "双栏 + 单栏", "layout_width_strategy": "fixed"},
    "S07": {"style_source": "Material 3", "layout_skeleton": "单栏（居中卡片）", "layout_width_strategy": "fixed"},
    "S08": {"style_source": "Apple HIG", "layout_skeleton": "三栏 + 单栏正文", "layout_width_strategy": "fluid"},
    "S09": {"style_source": "Ant Design", "layout_skeleton": "三栏", "layout_width_strategy": "responsive"},
    "S10": {"style_source": "Material 3", "layout_skeleton": "卡片", "layout_width_strategy": "responsive"},
    "S11": {"style_source": "Material 3", "layout_skeleton": "仪表板", "layout_width_strategy": "responsive"},
    "S12": {"style_source": "Ant Design 暗色", "layout_skeleton": "仪表板", "layout_width_strategy": "responsive"},
    "S13": {"style_source": "Apple HIG", "layout_skeleton": "三栏", "layout_width_strategy": "fixed"},
    "S14": {"style_source": "Material 3", "layout_skeleton": "通栏 Hero + 卡片", "layout_width_strategy": "responsive"},
    "S15": {"style_source": "Arco Design", "layout_skeleton": "卡片（三列对比）", "layout_width_strategy": "responsive"},
    "S16": {"style_source": "政务/门户", "layout_skeleton": "杂志编辑", "layout_width_strategy": "fluid"},
    "S17": {"style_source": "Arco Design", "layout_skeleton": "双栏 + 列表", "layout_width_strategy": "responsive"},
    "S18": {"style_source": "政务 + WCAG AA", "layout_skeleton": "双等分", "layout_width_strategy": "fixed"},
    "S19": {"style_source": "Ant Design", "layout_skeleton": "单栏 + 步骤条", "layout_width_strategy": "responsive"},
    "S20": {"style_source": "政务 + WCAG AA", "layout_skeleton": "双栏 + 步骤条", "layout_width_strategy": "fixed"},
    "S21": {"style_source": "Apple HIG", "layout_skeleton": "双栏", "layout_width_strategy": "fixed"},
    "S22": {"style_source": "Arco Design", "layout_skeleton": "双栏 + 列表", "layout_width_strategy": "responsive"},
    "S23": {"style_source": "Material 3", "layout_skeleton": "单栏（居中）", "layout_width_strategy": "responsive"},
    "S24": {"style_source": "Arco Design", "layout_skeleton": "单栏（居中）", "layout_width_strategy": "responsive"},
    "S25": {"style_source": "Ant Design", "layout_skeleton": "对应骨架", "layout_width_strategy": "responsive"},
    "S26": {"style_source": "政务 + WCAG AA", "layout_skeleton": "便当盒 + 卡片", "layout_width_strategy": "fixed"},
    "S27": {"style_source": "政务 + WCAG AA", "layout_skeleton": "单栏 + 锚点导航", "layout_width_strategy": "fixed"},
}


def report(name, as_json):
    reds = [r for r in results if r[0] == "红线" and not r[2]]
    if as_json:
        print(json.dumps({
            "sample": name,
            "pass": len(reds) == 0,
            "results": [{"level": l, "id": i, "ok": ok, "message": m} for l, i, ok, m in results],
        }, ensure_ascii=False, indent=2))
        return
    print(f"\n样板：{name}")
    print("─" * 72)
    for level, vid, ok, message in results:
        mark = "通过" if ok else ("红线" if level == "红线" else "建议")
        print(f"[{mark}] {vid}：{message}")
    print("─" * 72)
    suggestions = [r for r in results if r[0] == "建议" and not r[2]]
    print(f"通过 {len([r for r in results if r[2]])} / {len(results)}，"
          f"红线问题 {len(reds)} 条，建议 {len(suggestions)} 条")
    print("结论：红线全过，可以提交验收。" if not reds else "结论：存在红线问题，不许交付。")


if __name__ == "__main__":
    sys.exit(main())