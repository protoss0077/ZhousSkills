#!/bin/bash
export AGENT_BROWSER_HEADED=1
S="/Coze/Drive/无情剑/browser/screenshots/site-ref"
J="/Coze/Drive/CLI和前端Agent_Skill打磨/.page_design/samples/_review/_newsites"
L="$J/_logs"
mkdir -p "$S" "$J" "$L"

run_site() {
  local slug="$1"; local url="$2"
  echo "=== $slug START ==="
  timeout 90  agent-browser --session "$slug" set viewport 1440 900
  echo "vp1440_rc=$?"
  timeout 120 agent-browser --session "$slug" open "$url"
  echo "open_rc=$?"
  timeout 60  agent-browser --session "$slug" tab 0
  echo "tab_rc=$?"
  timeout 90  agent-browser --session "$slug" wait --load networkidle
  echo "idle_rc=$?"
  timeout 30  agent-browser --session "$slug" wait 1500
  echo "wait_rc=$?"
  timeout 90  agent-browser --session "$slug" screenshot "$S/${slug}_1440.png"
  echo "shot1440_rc=$?"
  timeout 180 agent-browser --session "$slug" screenshot --full "$S/${slug}_full.png"
  echo "shotfull_rc=$?"
  timeout 90  agent-browser --session "$slug" eval --stdin < "$J/extract_tokens.js" > "$J/${slug}.json"
  echo "eval_rc=$?"
  timeout 60  agent-browser --session "$slug" set viewport 375 812
  echo "vp375_rc=$?"
  timeout 30  agent-browser --session "$slug" wait 800
  echo "wait2_rc=$?"
  timeout 90  agent-browser --session "$slug" screenshot "$S/${slug}_375.png"
  echo "shot375_rc=$?"
  timeout 30  agent-browser --session "$slug" close
  echo "close_rc=$?"
  echo "=== $slug END ==="
}

run_site "python-org"  "https://www.python.org/"
run_site "python-docs" "https://docs.python.org/zh-cn/3.15/"
run_site "git-scm"     "https://git-scm.com/"
run_site "git-book"    "https://git-scm.com/book/zh/v2/%E8%B5%B7%E6%AD%A5-%E5%AE%89%E8%A3%85-Git"

echo "ALL_DONE"
ls -la "$S"
