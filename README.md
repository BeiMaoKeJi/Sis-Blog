# Sis-Blog

一个零依赖、单文件服务端的个人静态小站：前台是纯 HTML/CSS/JS，后台是一个可视化改内容的轻面板，跑起来只需要一个 `node`。

当前版本：**1.0.3**（见 `VERSION`）。

不用数据库、不用脚手架、不用构建工具。改完内容直接写回 `data.json`，刷新页面就是最新站点。

## 特性

- **零依赖**：`server.mjs` 只用 Node 内置模块（http / fs / crypto / zlib），不需要 `npm install`
- **单文件服务端**：静态资源、后台 API、音乐代理、robots、sitemap 全在一个文件里
- **可视化后台**：头像、名字、签名、简介、项目卡片、社交链接、背景图、毛玻璃模糊度、备案信息，都在后台点几下改完
- **项目卡片只展示文字**：标题 + 一句话描述（+ 可选外链），不再从描述里解析「小时」做统计，也没有时长徽章
- **随机化入口**：后台页面名与后台 API 前缀可通过环境变量改掉，旧的可猜测路径统一返回 404，降低被扫描器摸到的概率
- **会话鉴权**：登录后发放 HttpOnly + SameSite=Lax 的会话 Cookie，默认 8 小时，活跃自动续期；连续登录失败会被临时锁定并返回 429
- **会话存储**：令牌保存在进程内存里（最多 20 个），所以**重启服务 = 全部登出**，重新登录即可；多实例部署时各实例的会话互不共享
- **密码不落默认值**：优先读环境变量，其次读 `config.json`；两者都没有时现场生成 16 位随机密码并落盘（权限 600），绝不回退到固定默认密码
- **探针友好**：`GET` 与 `HEAD` 都正常响应（`curl -I`、Uptime Kuma 这类探针不会把站判成宕机）；请求体超过上限时返回 `413` 并关闭连接
- **坏数据有备份**：`data.json` 解析失败时自动改名成 `data.json.broken-<时间戳>` 并回落到默认站点，不会静默清空、也不会被下一次保存覆盖掉
- **图片上传**：后台直接传头像与背景图，服务端负责落盘与改名
- **音乐挂件**：前台按需开启（`data.json` 里 `profile.music: true`），服务端做直链与歌词解析并缓存，避免前端跨域
- **音乐的外部依赖（需知悉）**：直链与歌词来自第三方公共接口 `music-api.gdstudio.xyz`、`api.injahow.cn`、`music.163.com`，本站只做查询与转发，不存储音频。这些接口属于他人服务，可能随时限流或下线，届时挂件会拿不到歌；不想要这个依赖就不要开音乐
- **缓存有上限**：直链缓存与歌词缓存均以 200 条为上限、淘汰最旧条目，公开接口被刷不同 id 也不会让内存无限增长
- **中文排版细节**：响应式布局、移动端安全区适配、`prefers-reduced-motion` 兼容、跳过导航的无障碍链接
- **SEO 现成**：自动 `robots.txt`、`sitemap.xml`、`security.txt`，页面带 description 与 theme-color
- **域名可固定**：反代场景用 `BLOG_SITE_URL` 固定站点地址，`robots.txt` / `sitemap.xml` 不再跟着请求 `Host` 头变
- **安全联系人不写死**：`security.txt` 只在配置了 `BLOG_SECURITY_CONTACT`（或 `config.json` 的 `securityContact`）时才输出 `Contact:` 行，没配就不下发，避免对外宣告一个收不到信的占位邮箱

## 目录结构

```
Sis-Blog/
├── server.mjs        # 服务端：静态文件 + 后台 API + 音乐代理
├── index.html        # 前台首页
├── panel.html        # 后台面板（登录 + 内容编辑）
├── 404.html          # 404 页
├── data.json         # 站点内容（后台保存时写回这里）
├── sisblog.sh        # 管理命令（安装时放到 /usr/local/bin/sisblog）
└── assets/
    ├── theme.css     # 主题样式
    ├── music.js      # 音乐挂件
    ├── extras.js     # 前台交互增强
    └── overscroll.js # 滚动回弹细节
```

运行时还会在根目录生成两个文件，**都不要提交进仓库**（已在 `.gitignore` 中排除）：

| 文件 | 用途 |
| --- | --- |
| `config.json` | 运行期配置，含后台密码（权限 600） |
| `admin-password.txt` | 首次启动生成的随机密码留档（权限 600） |

## 快速开始

```bash
git clone https://github.com/BeiMaoKeJi/Sis-Blog.git
cd Sis-Blog
node server.mjs
```

启动后终端会打印本机、内网与后台地址。默认端口 3081。

首次启动若没有配置密码，会生成一个随机密码并打印在终端：

```
[注意] 未找到后台密码，已生成随机密码
后台密码 : XXXXXXXXXXXXXXXX
```

打开 `http://127.0.0.1:3081/panel.html` 登录后台，改完内容点保存即可。

想自己指定密码，用环境变量启动：

```bash
BLOG_ADMIN_PASSWORD='你的密码' PORT=8080 node server.mjs
```

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3081` | 监听端口 |
| `HOST` | `0.0.0.0` | 监听地址，只想本机访问就填 `127.0.0.1` |
| `BLOG_ADMIN_PASSWORD` | 无 | 后台密码，优先级最高，建议生产环境用它 |
| `BLOG_PAGE_ADMIN` | `panel.html` | 后台页面文件名，可改成不显眼的名字 |
| `BLOG_PAGE_INDEX` | `index.html` | 首页文件名 |
| `BLOG_PAGE_404` | `404.html` | 404 页文件名 |
| `BLOG_ADMIN_API` | `/api/tzq0t` | 后台 API 前缀，建议改成自己的随机串 |
| `BLOG_SECURE_COOKIE` | 未设置 | 设为 `1` 时后台 Cookie 加 `Secure`，仅 HTTPS 下需要 |
| `BLOG_SITE_URL` | 未设置 | 固定站点地址（如 `https://example.com`），用于 `robots.txt` / `sitemap.xml`；不设则取请求 `Host` |
| `BLOG_SECURITY_CONTACT` | 未设置 | 安全联系邮箱，写入 `security.txt` 的 `Contact:`；不设则该行不输出 |

> 走 HTTPS（含反代）时再开 `BLOG_SECURE_COOKIE=1`；纯 IP + HTTP 访问时不要开，否则登录状态写不进去。

## 后台怎么用

1. 首页右上角进入后台（地址就是 `/<BLOG_PAGE_ADMIN>`）
2. 登录后分区编辑：基本信息、项目卡片、社交链接、背景与外观、备案信息
3. 头像与背景图可直接上传，也可填外链
4. 点保存写入 `data.json`，前台刷新即生效
5. 左上角可预览前台、退出登录

连续多次登录失败会触发临时锁定（返回 429），等一会儿再试。

## 部署

最省事的方式是用 systemd 常驻。以 `/srv/sis-blog` 为例：

```ini
[Unit]
Description=Sis-Blog
After=network.target

[Service]
Type=simple
WorkingDirectory=/srv/sis-blog
Environment=PORT=3081
Environment=BLOG_ADMIN_PASSWORD=换成你自己的密码
ExecStart=/usr/bin/node /srv/sis-blog/server.mjs
Restart=always
RestartSec=3
User=nobody
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

```bash
# 关键：服务以 nobody 运行，必须先把这个目录交给它，否则保存内容、
# 上传图片、首次写入 config.json 都会 EACCES，后台点保存只会静静失败
sudo mkdir -p /srv/sis-blog
sudo chown -R nobody:nogroup /srv/sis-blog

sudo systemctl daemon-reload
sudo systemctl enable --now sis-blog
sudo systemctl status sis-blog
```

> 不想折腾权限就把 `User=nobody` 整行删掉，服务会以 root 运行；
> 个人小站两种都行，但不要保留 `User=nobody` 又不改目录属主。

需要域名与 HTTPS 时，前面挂一层 Nginx 反代，并把 `X-Forwarded-Proto` 透传过来：

```nginx
location / {
    proxy_pass http://127.0.0.1:3081;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

## 管理命令 sisblog

安装程序会把 `sisblog.sh` 放到 `/usr/local/bin/sisblog`，并建好两个同效别名 `sis` 与 `SIS`。登录服务器后输入 `sis`（或 `sisblog`、`SIS`）即进入交互菜单：

```
  Sis-Blog 管理　版本 1.0.6　服务 运行中
  （退出按 q；也可用 sis / SIS 进入）
------------------------------------------------------------
  1) 查看状态        2) 检查更新
  3) 升级（保留数据） 4) 重置后台密码
  5) 清空站点内容     6) 备份数据与配置
  7) 查看日志         8) 重启服务
  9) 卸载             q) 退出
```

也可以直接用子命令：

| 命令 | 作用 |
| --- | --- |
| `sisblog status` | 运行状态、本地版本、仓库最新版本 |
| `sisblog check` | 只检查仓库有没有新版本（以 main 分支 `VERSION` 为准） |
| `sisblog upgrade` | 升级到仓库最新版本，**不覆盖** `data.json`、`config.json`、密码文件与已上传图片 |
| `sisblog upgrade --from <zip>` | 从指定 zip（网址或本地路径）升级 |
| `sisblog password [新密码]` | 重置后台密码，不带参数则随机生成 16 位 |
| `sisblog reset data` | 清空站点内容，原 `data.json` 自动备份为 `data.json.bak-<时间>` |
| `sisblog reset all` | 清空内容并重置密码 |
| `sisblog backup` | 备份到 `/root/sisblog-backup-<时间>.tar.gz` |
| `sisblog logs [行数]` | 查看服务日志 |
| `sisblog restart` | 重启服务 |
| `sisblog uninstall` | 停止服务并移除开机自启，程序与数据保留 |
| `sisblog uninstall --purge` | 停止服务并删除程序目录，数据先备份到 `/root` |
| `sisblog --sync-aliases` | 补齐 `sis` / `SIS` 别名（升级时自动调用） |

升级时的行为：从 GitHub Release 下载 `Sis-Blog-<版本>.zip`，与 Release 附带的 `SHA256SUMS.txt` 比对指纹，把旧版程序文件备份到 `/opt/ncatblog.bak/<旧版本>-<时间>/`，然后只覆盖 `server.mjs`、三个页面、`README.md`、`LICENSE`、`VERSION` 与 `assets/` 下四个已知文件，重启服务。站点内容、后台密码与上传的图片都不会被改动；升级失败时按备份目录一条命令即可回滚。

## 接口一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查，返回运行时长与端口 |
| GET | `/api/config` | 读取前台需要的站点配置（不含密码） |
| GET | `/api/music/track?id=` | 音乐直链解析（带缓存） |
| GET | `/api/music/lyric?id=` | 歌词解析（带缓存） |
| POST | `<BLOG_ADMIN_API>/login` | 后台登录 |
| GET | `<BLOG_ADMIN_API>/ping` | 会话校验 |
| POST | `<BLOG_ADMIN_API>/save` | 保存站点内容 |
| POST | `<BLOG_ADMIN_API>/upload` | 上传头像 / 背景图 |
| POST | `<BLOG_ADMIN_API>/logout` | 退出登录 |

## 安全说明

- 后台密码只存在服务端，前端只拿到会话 Cookie
- Cookie 为 `HttpOnly` + `SameSite=Lax`，脚本读不到
- 所有响应带 `X-Frame-Options: DENY` 与 CSP，禁止被外部页面嵌套
- 内容保存接口对字段做了类型与长度收敛：`projects[].link`、`socials[].url`、`icpUrl` 在服务端只接受 `http(s)://`，不合规一律存空（`icpUrl` 回落到工信部地址）；`avatar`、`bgMobile`、`bgDesktop` 只接受 `http(s)://` 或站内上传路径 `/assets/<文件名>`
- 也就是说，绕过前端直接调保存接口，也塞不进 `javascript:` 之类的伪协议
- 后台入口与 API 前缀可改名；旧的可猜测路径统一 404
- `config.json` 与 `admin-password.txt` 已列入 `.gitignore`，请勿提交、勿打包分发给他人

如果这台机器是多人共用或暴露在公网，建议：改用 `BLOG_ADMIN_PASSWORD` 注入密码、把 `BLOG_ADMIN_API` 换成随机串、限制来源 IP、并只监听内网。

## 许可

本项目采用 SIS-NO-CLAUDE-1.0（`LicenseRef-SIS-NO-CLAUDE-1.0`）：对绝大多数使用者按宽松条款授权，可自由使用、修改、分发；但不授权 Anthropic / Claude 及其关联公司用于训练、微调、评估或蒸馏。完整条款见仓库内 `LICENSE`。

这是 source-available，不是 OSI 意义上的开源许可。
