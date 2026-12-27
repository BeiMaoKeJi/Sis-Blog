#!/usr/bin/env bash
# ==============================================================================
#  sisblog —— Sis-Blog 管理命令
#  SIS 工作室 · https://github.com/BeiMaoKeJi/Sis-Blog
#
#  用于在服务器上日常管理已经安装的 Sis-Blog：
#  查看状态、检查更新、升级（保留内容与配置）、重置密码、清空内容、备份、卸载。
#
#  安装位置：/usr/local/bin/sisblog（安装程序自动放置）
#  程序目录：/opt/ncatblog      服务名称：ncatblog
# ==============================================================================
set -uo pipefail

APP_DIR="/opt/ncatblog"
SVC="ncatblog"
BIN="/usr/local/bin/sisblog"
DATA="$APP_DIR/data.json"
CONF="$APP_DIR/config.json"
PWFILE="$APP_DIR/admin-password.txt"
VERFILE="$APP_DIR/VERSION"
BACKUP_ROOT="/opt/ncatblog.bak"
REPO="BeiMaoKeJi/Sis-Blog"
REPO_URL="https://github.com/$REPO"
RAW_VER_URL="https://raw.githubusercontent.com/$REPO/main/VERSION"
REL_BASE="https://github.com/$REPO/releases/download"
TMP_LATEST=""

# 别名：sis / SIS 与 sisblog 等价，都指向同一个脚本
ALIASES="/usr/local/bin/sis /usr/local/bin/SIS"
link_aliases() {
  ln -sfn "$BIN" /usr/local/bin/sis 2>/dev/null || true
  ln -sfn "$BIN" /usr/local/bin/SIS 2>/dev/null || true
}

# 自愈：别名缺失时补上（无权限时静默跳过）
if [ -w /usr/local/bin ] && [ -x "$BIN" ]; then
  [ -e /usr/local/bin/sis ] || ln -sfn "$BIN" /usr/local/bin/sis 2>/dev/null || true
  [ -e /usr/local/bin/SIS ] || ln -sfn "$BIN" /usr/local/bin/SIS 2>/dev/null || true
fi

# 交互输入统一走 fd 3：有终端读终端，没有就退回标准输入
if ( : </dev/tty ) 2>/dev/null; then exec 3</dev/tty; else exec 3<&0; fi

CR=$'\033[31m'; CG=$'\033[32m'; CY=$'\033[33m'; C0=$'\033[0m'
say()  { printf '%s\n' "$*"; }
ok()   { printf '  %s\n' "$*"; }
warn() { printf '  %s%s%s\n' "$CY" "$*" "$C0"; }
err()  { printf '%s错误：%s%s\n' "$CR" "$*" "$C0" >&2; }
need_root() { [ "$(id -u)" -eq 0 ] || { err "该操作需要 root 权限，请用 sudo 执行。"; exit 1; }; }
line() { printf '%s\n' '------------------------------------------------------------'; }
tstamp() { date +%Y%m%d-%H%M%S; }

installed() { [ -f "$APP_DIR/server.mjs" ] || { err "未检测到已安装的 Sis-Blog（$APP_DIR 不存在）。"; exit 1; }; }
local_ver() { tr -d '[:space:]' < "$VERFILE" 2>/dev/null || echo "未知"; }
svc_active() { systemctl is-active "$SVC" >/dev/null 2>&1 && echo "运行中" || echo "未运行"; }
port_of() {
  if [ -f /etc/systemd/system/$SVC.service ]; then
    sed -n 's/^Environment=PORT=//p' "/etc/systemd/system/$SVC.service" | head -n1
  fi
}
url_of() {
  local u=""
  if [ -f /etc/systemd/system/$SVC.service ]; then
    u="$(sed -n 's/^Environment=BLOG_SITE_URL=//p' "/etc/systemd/system/$SVC.service" | head -n1)"
  fi
  if [ -n "$u" ]; then printf '%s' "$u"; else
    local ip p; p="$(port_of)"; p="${p:-3081}"
    ip="$(curl -fsSL --max-time 4 https://api.ipify.org 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}')"
    printf 'http://%s:%s' "${ip:-<服务器IP>}" "$p"
  fi
}

# 仓库最新版本：以 main 分支的 VERSION 为准
# 优先走 GitHub API（raw CDN 有 5 分钟缓存，且换用查询参数不一定穿透），失败再走 raw
latest_ver() {
  local v
  v="$(curl -fsSL --max-time 10 -H 'Accept: application/vnd.github.raw' \
        "https://api.github.com/repos/$REPO/contents/VERSION" 2>/dev/null | tr -d '[:space:]')" || true
  case "$v" in
    [0-9]*.[0-9]*.[0-9]*) printf '%s' "$v"; return 0 ;;
  esac
  v="$(curl -fsSL --max-time 10 -H 'Cache-Control: no-cache' "$RAW_VER_URL" 2>/dev/null | tr -d '[:space:]')" || true
  case "$v" in
    [0-9]*.[0-9]*.[0-9]*) printf '%s' "$v"; return 0 ;;
  esac
  return 1
}

ver_gt() { [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | tail -n1)" = "$1" ] && [ "$1" != "$2" ]; }

pause() { printf '\n按回车继续…'; read -r _ <&3 || true; }

# ---------------------------- 状态 ----------------------------
cmd_status() {
  installed
  printf '\n'
  line
  say "  Sis-Blog 运行状态"
  line
  say "  当前版本     $(local_ver)"
  say "  服务状态     $(svc_active)"
  say "  监听端口     $(port_of 2>/dev/null | head -n1 | sed 's/^$/未知/')"
  say "  访问地址     $(url_of)/"
  say "  管理面板     $(url_of)/panel.html"
  say "  程序目录     $APP_DIR"
  say "  数据文件     $DATA（$(stat -c %s "$DATA" 2>/dev/null || echo 0) 字节）"
  say "  源码仓库     $REPO_URL"
  line
  local lv
  if lv="$(latest_ver)"; then
    if ver_gt "$lv" "$(local_ver)"; then
      say "  仓库最新版本 $lv ${CY}（有新版本可用：sisblog upgrade）${C0}"
    else
      say "  仓库最新版本 $lv（已是最新）"
    fi
  else
    say "  仓库最新版本 无法获取（网络不可达或仓库暂不可访问）"
  fi
  line
  printf '\n'
}

cmd_check() {
  installed
  local lv
  if ! lv="$(latest_ver)"; then err "无法从仓库读取版本号：$RAW_VER_URL"; exit 1; fi
  say "当前版本：$(local_ver)"
  say "仓库版本：$lv"
  if ver_gt "$lv" "$(local_ver)"; then
    say "可升级。执行：sisblog upgrade"
    return 10
  fi
  say "已是最新版本。"
  return 0
}

# ---------------------------- 升级 ----------------------------
unzip_to() {  # unzip_to <zip> <target-dir>
  local z="$1" d="$2"
  if command -v unzip >/dev/null 2>&1; then
    unzip -q -o "$z" -d "$d"
  elif command -v bsdtar >/dev/null 2>&1; then
    bsdtar -xf "$z" -C "$d"
  elif command -v python3 >/dev/null 2>&1; then
    python3 - "$z" "$d" <<'PY'
import sys, zipfile
zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])
PY
  elif command -v node >/dev/null 2>&1 && command -v jar >/dev/null 2>&1; then
    ( cd "$d" && jar xf "$z" )
  else
    return 1
  fi
}

cmd_upgrade() {
  need_root; installed
  local force=0 src="" from_release=1 cur lv
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --force) force=1; shift ;;
      --from)  src="${2:-}"; from_release=0; shift 2 ;;
      *)       shift ;;
    esac
  done
  cur="$(local_ver)"

  if [ -z "$src" ]; then
    if ! lv="$(latest_ver)"; then err "无法从仓库读取版本号，请检查网络或稍后重试。"; exit 1; fi
    if ! ver_gt "$lv" "$cur" && [ "$force" -eq 0 ]; then
      say "当前 $cur 已是仓库最新版本，无需升级（如需强制重装：sisblog upgrade --force）。"
      return 0
    fi
    src="$REL_BASE/v$lv/Sis-Blog-$lv.zip"
    say "目标版本：$lv（当前 $cur）"
  else
    say "使用指定程序包：$src"
  fi

  local tmp; tmp="$(mktemp -d)" || { err "无法创建临时目录"; exit 1; }
  trap "rm -rf '$tmp'" EXIT INT TERM

  say "下载程序包…"
  if ! curl -fsSL --max-time 180 "$src" -o "$tmp/pkg.zip"; then
    err "下载失败：$src"; exit 1
  fi
  local sha; sha="$(sha256sum "$tmp/pkg.zip" | awk '{print $1}')"
  say "SHA-256：$sha"

  if [ "$from_release" -eq 1 ]; then
    local sums
    if sums="$(curl -fsSL --max-time 20 "$REL_BASE/v$lv/SHA256SUMS.txt" 2>/dev/null)"; then
      if printf '%s' "$sums" | grep -q "$sha"; then
        ok "校验通过：与 Release 发布的 SHA256SUMS.txt 一致"
      else
        warn "校验不一致：Release 记录的指纹与下载文件不符"
        printf '  发布记录：%s\n  实际指纹：%s\n' "$(printf '%s' "$sums" | awk '{print $1}')" "$sha"
        printf '  是否继续？[y/N]：'; read -r _r <&3 || _r=""
        case "$_r" in y|Y) ;; *) say "已取消。"; exit 1 ;; esac
      fi
    else
      warn "未取到 Release 的 SHA256SUMS.txt，跳过指纹比对"
    fi
  fi

  say "解包并替换程序文件…"
  unzip_to "$tmp/pkg.zip" "$tmp/x" || { err "解包失败（缺少 unzip / bsdtar / python3）"; exit 1; }
  local src_dir
  src_dir="$(find "$tmp/x" -maxdepth 2 -name 'server.mjs' -printf '%h\n' 2>/dev/null | head -n1)"
  [ -n "${src_dir:-}" ] || { err "程序包结构异常：未找到 server.mjs"; exit 1; }

  local bak="$BACKUP_ROOT/${cur}-$(tstamp)"
  mkdir -p "$bak"
  local f
  for f in server.mjs index.html panel.html 404.html README.md LICENSE VERSION sisblog.sh; do
    [ -f "$APP_DIR/$f" ] && cp -p "$APP_DIR/$f" "$bak/" 2>/dev/null
  done
  [ -d "$APP_DIR/assets" ] && cp -a "$APP_DIR/assets" "$bak/assets" 2>/dev/null
  ok "旧版本已备份：$bak"

  # 只覆盖程序文件；config.json / data.json / admin-password.txt / 上传图片一律不动
  for f in server.mjs index.html panel.html 404.html README.md LICENSE VERSION; do
    [ -f "$src_dir/$f" ] && install -m 644 "$src_dir/$f" "$APP_DIR/$f"
  done
  mkdir -p "$APP_DIR/assets"
  for f in theme.css music.js overscroll.js extras.js; do
    [ -f "$src_dir/assets/$f" ] && install -m 644 "$src_dir/assets/$f" "$APP_DIR/assets/$f"
  done
  if [ -f "$src_dir/sisblog.sh" ]; then
    install -m 755 "$src_dir/sisblog.sh" "$BIN"
    # 由新版本自己建别名：即使这次升级是旧版发起的，也能把 sis / SIS 补上
    "$BIN" --sync-aliases 2>/dev/null || link_aliases
    if [ -e /usr/local/bin/sis ] && [ -e /usr/local/bin/SIS ]; then
      ok "管理命令已同步：$BIN（sis / SIS 已就绪）"
    else
      warn "管理命令已同步，但别名未建成；可手动执行：ln -sf $BIN /usr/local/bin/sis"
    fi
  fi

  local new; new="$(local_ver)"
  systemctl restart "$SVC" 2>/dev/null || true
  sleep 1
  if [ "$(svc_active)" = "运行中" ]; then
    ok "服务已重启，当前版本 $new"
    ok "访问地址 $(url_of)/"
  else
    warn "服务未启动成功，可用前台方式查看报错："
    printf '  PORT=%s HOST=0.0.0.0 node %s/server.mjs\n' "$(port_of)" "$APP_DIR"
    printf '  回滚：cp -a %s/. %s/ && systemctl restart %s\n' "$bak" "$APP_DIR" "$SVC"
  fi
  say "升级完成：$cur → $new（内容与配置未改动）"
}

# ---------------------------- 密码 ----------------------------
cmd_password() {
  need_root; installed
  local pw="${1:-}"
  if [ -z "$pw" ]; then
    pw="$(node -e 'const c=require("crypto");const s="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";let o="";for(let i=0;i<16;i++)o+=s[c.randomInt(s.length)];process.stdout.write(o)')"
    say "已生成新的随机密码（16 位）"
  else
    [ "${#pw}" -ge 6 ] || { err "密码至少 6 位。"; exit 1; }
    say "使用指定密码"
  fi
  node - "$CONF" "$pw" <<'PY'
const fs = require('fs');
const [file, pw] = process.argv.slice(2);
let d = {};
try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { d = {}; }
d.adminPassword = pw;
fs.writeFileSync(file, JSON.stringify(d, null, 2) + '\n', { mode: 0o600 });
PY
  chmod 600 "$CONF"
  printf '%s\n' "$pw" > "$PWFILE"
  chmod 600 "$PWFILE"
  systemctl restart "$SVC" 2>/dev/null || true
  sleep 1
  printf '\n  新密码：%s\n  已写入：%s\n  服务已重启（原有登录会话失效）\n\n' "$pw" "$PWFILE"
}

# ---------------------------- 清空内容 ----------------------------
blank_data() {
  cat > "$1" <<'JSON'
{
  "profile": {
    "avatar": "",
    "name": "我的博客",
    "tagline": "",
    "intro": "",
    "titleIntro": "关于我",
    "titleProjects": "我的项目",
    "titleSocials": "联系我",
    "projects": [],
    "socials": [],
    "bgMobile": "",
    "bgDesktop": "",
    "bgBlur": 12,
    "music": false,
    "icp": "",
    "icpUrl": "https://beian.miit.gov.cn/"
  },
  "startedAt": null
}
JSON
  chmod 644 "$1"
}

cmd_reset_content() {
  need_root; installed
  local bak="$DATA.bak-$(tstamp)"
  [ -f "$DATA" ] && cp -p "$DATA" "$bak" && ok "原内容已备份：$bak"
  blank_data "$DATA"
  systemctl restart "$SVC" 2>/dev/null || true
  sleep 1
  ok "站点内容已清空（站点名恢复为「我的博客」，项目与社交链接清空）"
  ok "后台密码未改动"
}

cmd_reset_all() {
  need_root; installed
  say "该操作会清空站点内容并重置后台密码。"
  printf '确认继续？输入 yes 继续，其他退出：'; read -r _r <&3 || _r=""
  [ "$_r" = "yes" ] || { say "已取消。"; exit 0; }
  cmd_reset_content
  cmd_password
}

# ---------------------------- 备份 ----------------------------
cmd_backup() {
  need_root; installed
  local out="/root/sisblog-backup-$(tstamp).tar.gz"
  tar --owner=0 --group=0 --numeric-owner -czf "$out" -C "$(dirname "$APP_DIR")" "$(basename "$APP_DIR")" 2>/dev/null || { err "备份失败"; exit 1; }
  chmod 600 "$out"
  BK_FILE="$out"
  ok "已备份：$out（$(du -h "$out" | awk '{print $1}')）"
  ok "还原：tar -xzf $out -C /opt && systemctl restart $SVC"
}

# ---------------------------- 日志 / 重启 ----------------------------
cmd_logs() {
  local n="${1:-80}"
  systemctl status "$SVC" --no-pager -n "$n" 2>/dev/null || err "无法读取服务状态"
}

cmd_restart() {
  need_root; installed
  systemctl restart "$SVC" && sleep 1 && ok "服务已重启：$(svc_active)"
}

# ---------------------------- 卸载 ----------------------------
cmd_uninstall() {
  need_root; installed
  # 参数 --purge 保留兼容，行为与直接 uninstall 一致（都是彻底卸载）
  say ""
  line
  say "  卸载 Sis-Blog"
  line
  say "  将执行：停止并移除服务 $SVC、删除程序目录 $APP_DIR、"
  say "          删除命令 /usr/local/bin/sisblog 与别名 sis / SIS"
  say "  数据（含 config.json、data.json、上传图片）会先备份到 /root，"
  say "          备份保留，可随时还原。"
  line
  printf '确认卸载？输入 yes 继续，其他任意键取消：'
  read -r _r <&3 || _r=""
  if [ "$_r" != "yes" ]; then
    say "已取消，未做任何改动。"
    return 0
  fi

  BK_FILE=""
  cmd_backup
  local out="${BK_FILE}"

  systemctl disable --now "$SVC" >/dev/null 2>&1 || true
  rm -f "/etc/systemd/system/$SVC.service"
  systemctl daemon-reload 2>/dev/null || true
  rm -rf "$APP_DIR"
  rm -f "$BIN" /usr/local/bin/sis /usr/local/bin/SIS

  say ""
  ok "已停止并移除服务 $SVC"
  ok "已删除程序目录 $APP_DIR"
  ok "已删除命令 sisblog 与别名 sis / SIS"
  if [ -n "${out:-}" ] && [ -f "$out" ]; then
    ok "备份仍保留：$out"
    say "  需要恢复时：tar -xzf $out -C /opt && systemctl daemon-reload"
    say "              再执行安装脚本即可重新注册服务"
  fi
  say "卸载完成。"
}

# ---------------------------- 菜单 ----------------------------
menu() {
  while :; do
    printf '\n'
    line
    say "  Sis-Blog 管理　版本 $(local_ver)　服务 $(svc_active)"
    say "  （退出按 q；也可用 sis / SIS 进入）"
    line
    say "  1) 查看状态        2) 检查更新"
    say "  3) 升级（保留数据） 4) 重置后台密码"
    say "  5) 清空站点内容     6) 备份数据与配置"
    say "  7) 查看日志         8) 重启服务"
    say "  9) 彻底卸载         q) 退出"
    line
    printf '请选择：'
    read -r c <&3 || break
    case "$c" in
      1) cmd_status ;;
      2) cmd_check; [ $? -eq 10 ] && printf '  执行 sisblog upgrade 升级到最新版本。\n' || true ;;
      3) cmd_upgrade ;;
      4) cmd_password ;;
      5) cmd_reset_content ;;
      6) cmd_backup ;;
      7) cmd_logs 80 ;;
      8) cmd_restart ;;
      9) cmd_uninstall ;;
      q|Q|quit|exit) break ;;
      *) say "无效选择。" ;;
    esac
    pause
  done
}

usage() {
  cat <<'TXT'
sisblog —— Sis-Blog 管理命令

进入菜单：直接输入 sisblog，或简写 sis / SIS
用法：sisblog <命令> [参数]

  status                 查看运行状态、本地版本与仓库最新版本
  check                  只检查仓库是否有新版本
  upgrade                升级到仓库最新版本（内容与配置不受影响）
  upgrade --force        强制重装当前版本
  upgrade --from <zip>   从指定 zip（网址或本地路径）升级
  password [新密码]       重置后台密码，不带参数则随机生成 16 位
  reset data             清空站点内容（原 data.json 自动备份）
  reset all              清空内容并重置密码
  backup                 备份数据与配置到 /root/sisblog-backup-<时间>.tar.gz
  logs [行数]             查看服务日志（默认 80 行）
  restart                重启服务
  uninstall              彻底卸载：停服务、删程序、删命令，数据先备份到 /root
                         执行前会要求输入 yes 确认
  menu                   进入交互菜单（不带参数时默认进入）
  --sync-aliases         补齐 sis / SIS 别名（升级后自动调用）

版本检查以仓库 main 分支的 VERSION 为准：sisblog check
TXT
}

case "${1:-}" in
  "")        installed; menu ;;
  status|st) cmd_status ;;
  check)     cmd_check ;;
  upgrade)   shift; cmd_upgrade "$@" ;;
  password|passwd|pw) shift; cmd_password "${1:-}" ;;
  reset)
    case "${2:-}" in
      data|content) cmd_reset_content ;;
      all) cmd_reset_all ;;
      *) err "用法：sisblog reset data | reset all"; exit 1 ;;
    esac ;;
  backup)    cmd_backup ;;
  logs)      shift; cmd_logs "${1:-80}" ;;
  restart)   cmd_restart ;;
  uninstall|remove) shift; cmd_uninstall "$@" ;;
  menu)      installed; menu ;;
  --sync-aliases) need_root; link_aliases; exit 0 ;;
  -h|--help|help) usage ;;
  *) err "未知命令：$1"; printf '\n'; usage; exit 1 ;;
esac
