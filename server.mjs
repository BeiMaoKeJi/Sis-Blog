import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3081;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;

// 静态资源类型：原有实现只认图片，新增 css / js，方便外链主题文件
const MUSIC_CACHE = new Map();   // 音乐直链缓存：id -> {url, br, exp}
const LYRIC_CACHE = new Map();   // 歌词缓存：id -> {lrc, exp}
const CACHE_CAP = 200;           // 单缓存最多保留条数：公开接口可被刷不同 id，必须有上限
// 写入缓存并淘汰最旧条目，避免内存随请求量无限增长
function cacheSet(map, k, v, cap = CACHE_CAP) {
  if (map.has(k)) map.delete(k);
  map.set(k, v);
  while (map.size > cap) map.delete(map.keys().next().value);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav'
};
const DATA_FILE = path.join(ROOT, 'data.json');
// 密码来源优先级：环境变量 > config.json；两者都没有时现场生成随机密码并落盘
// （绝不回退到固定默认密码，否则 config.json 丢失后站点会静默用公开密码）
const CONFIG_FILE = path.join(ROOT, 'config.json');
const PASSWORD_FILE = path.join(ROOT, 'admin-password.txt');
let CONFIG = {};
try { CONFIG = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch {}
function genPassword() {
  const cs = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 16; i++) out += cs[crypto.randomInt(cs.length)];
  return out;
}
function resolvePassword() {
  if (process.env.BLOG_ADMIN_PASSWORD) return process.env.BLOG_ADMIN_PASSWORD;
  const cur = typeof CONFIG.adminPassword === 'string' ? CONFIG.adminPassword.trim() : '';
  if (cur.length >= 8) return cur;
  const pw = genPassword();
  CONFIG.adminPassword = pw;
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(CONFIG, null, 2), { mode: 0o600 });
    fs.writeFileSync(PASSWORD_FILE, pw + '\n', { mode: 0o600 });
  } catch (e) {
    console.error('  [警告] 无法写入 config.json：' + e.message);
  }
  console.log('');
  console.log('  \x1b[33m[注意] 未找到后台密码，已生成随机密码\x1b[0m');
  console.log('  后台密码 : ' + pw);
  console.log('  已写入   : ' + CONFIG_FILE + ' 与 ' + PASSWORD_FILE);
  console.log('');
  return pw;
}
const ADMIN_PASSWORD = resolvePassword();
const SESSION_TTL = 8 * 3600 * 1000;          // 后台会话 8 小时
const SESSION_COOKIE = 'bsid';
// 物理文件名与对外路径全部随机化，降低被扫描器枚举的概率
const PAGE_INDEX = process.env.BLOG_PAGE_INDEX || 'index.html';
const PAGE_ADMIN = process.env.BLOG_PAGE_ADMIN || 'panel.html';
const PAGE_404 = process.env.BLOG_PAGE_404 || '404.html';
const ADMIN_API = process.env.BLOG_ADMIN_API || '/api/tzq0t';
const ADMIN_PAGE_PATHS = new Set(['/' + PAGE_ADMIN, '/' + PAGE_ADMIN.replace(/\.html$/, '')]);
const OLD_ADMIN_PATHS = new Set(['/admin.html', '/api/admin/login', '/api/admin/ping', '/api/admin/save', '/api/admin/upload', '/api/admin/logout']);

const DEFAULTS = {
  profile: {
    avatar: '',
    name: '我的博客',
    tagline: '',
    intro: '',
    titleIntro: '关于我',
    titleProjects: '我的项目',
    titleSocials: '联系我',
    projects: [],
    socials: [],
    bgMobile: '',
    bgDesktop: '',
    bgBlur: 12,
    music: false,
    icp: '',
    icpUrl: 'https://beian.miit.gov.cn/'
  },
  startedAt: null
};

function loadData() {
  let d = {};
  let raw = null;
  try { raw = fs.readFileSync(DATA_FILE, 'utf8'); } catch (e) { raw = null; }   // 文件不存在属正常首启
  if (raw !== null) {
    try {
      d = JSON.parse(raw);
    } catch (e) {
      // 坏文件先改名备份，避免下次保存把它彻底覆盖掉
      const bak = DATA_FILE + '.broken-' + Date.now();
      try {
        fs.renameSync(DATA_FILE, bak);
        console.error('  [警告] data.json 解析失败，已备份为 ' + path.basename(bak));
      } catch (e2) {}
      d = {};
    }
  }
  d.profile = Object.assign({}, DEFAULTS.profile, d.profile || {});
  if (!d.startedAt) d.startedAt = new Date().toISOString();
  return d;
}
function saveData(d) {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(d, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}
// 反代场景请固定 BLOG_SITE_URL（或 config.json 的 siteUrl），不信任请求 Host
const FIXED_SITE_URL = String(process.env.BLOG_SITE_URL || CONFIG.siteUrl || '').replace(/\/+$/, '');
// 安全联系邮箱：未配置时不输出 Contact 行，绝不下发占位地址
const SECURITY_CONTACT = String(process.env.BLOG_SECURITY_CONTACT || CONFIG.securityContact || '').trim();
function siteBase(req) {
  if (FIXED_SITE_URL) return FIXED_SITE_URL;
  const host = req.headers.host || ('127.0.0.1:' + PORT);
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() || 'http';
  return proto + '://' + host;
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(obj));
}
function sniffImage(buf) {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.length >= 12 && buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return null;
}
const MAX_BODY = 12 * 1024 * 1024; // 8MB 图片 base64 上限约 11MB
// 外链只接受 http(s)，站内素材允许 /assets/<文件名> 这一种相对路径
function httpUrl(v, max = 300) {
  const s2 = String(v || '').trim().slice(0, max);
  return /^https?:\/\//i.test(s2) ? s2 : '';
}
function assetUrl(v, max = 500) {
  const s2 = String(v || '').trim().slice(0, max);
  if (!s2) return '';
  if (/^\/assets\/[A-Za-z0-9._-]+$/.test(s2)) return s2;
  return /^https?:\/\//i.test(s2) ? s2 : '';
}
// 超限时先回 413 再断开连接，避免客户端只看到连接被重置
function readBody(req, res, maxBody = MAX_BODY) {
  return new Promise(resolve => {
    let b = '';
    let size = 0;
    let done = false;
    req.on('data', c => {
      if (done) return;
      size += c.length;
      if (size > maxBody) {
        done = true;
        try {
          res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8', Connection: 'close' });
          res.end(JSON.stringify({ ok: false, msg: '请求体超过上限' }));
        } catch (e) {}
        try { req.destroy(); } catch (e) {}
        resolve(null);
        return;
      }
      b += c;
    });
    req.on('end', () => {
      if (done) return;
      done = true;
      try { resolve(JSON.parse(b || '{}')); } catch (e) { resolve({}); }
    });
    req.on('error', () => { if (!done) { done = true; resolve(null); } });
  });
}

// 发送文件：文本类自动 gzip，缓存压缩结果，减少手机流量

// 音视频走流式 + Range（206），iOS Safari 需要分段请求才能播放
function sendMedia(req, res, code, type, fp, cacheControl) {
  fs.stat(fp, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    const total = st.size;
    const headers = {
      'Content-Type': type,
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': cacheControl || 'public, max-age=604800'
    };
    const range = req.headers.range;
    let start = 0, end = total - 1, status = code;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
      if (m && (m[1] !== '' || m[2] !== '')) {
        if (m[1] === '') {
          start = Math.max(0, total - Number(m[2]));
        } else {
          start = Number(m[1]);
          if (m[2] !== '') end = Math.min(Number(m[2]), total - 1);
        }
        if (!(start >= 0) || start > end || start >= total) {
          res.writeHead(416, { 'Content-Range': 'bytes */' + total, 'Accept-Ranges': 'bytes' });
          res.end();
          return;
        }
        status = 206;
        headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + total;
      }
    }
    headers['Content-Length'] = end - start + 1;
    res.writeHead(status, headers);
    if (req.method === 'HEAD') { res.end(); return; }
    const rs = fs.createReadStream(fp, { start, end });
    rs.on('error', () => { try { res.destroy(); } catch {} });
    rs.pipe(res);
  });
}

const gzCache = new Map();   // 文本类 gzip 结果缓存：key 含 mtime+size，套 CACHE_CAP 上限防长期编辑后膨胀
function sendFile(req, res, code, type, fp, cacheControl) {
  if (/^(audio|video)\//.test(type || '')) return sendMedia(req, res, code, type, fp, cacheControl);
  fs.readFile(fp, (err, data) => {
    if (err) {
      const missing = err.code === 'ENOENT' || code === 404;
      res.writeHead(missing ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(missing ? 'not found' : 'err');
      return;
    }
    const headers = {
      'Content-Type': type,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': cacheControl || 'no-store, max-age=0, must-revalidate'
    };
    let body = data;
    const compressible = /^(text\/|application\/json|image\/svg)/.test(type);
    if (compressible) headers['Vary'] = 'Accept-Encoding';
    if (compressible && data.length > 1024 && /\bgzip\b/i.test(req.headers['accept-encoding'] || '')) {
      let st = null;
      try { st = fs.statSync(fp); } catch {}
      const key = fp + ':' + (st ? st.mtimeMs + ':' + st.size : data.length);
      let gz = gzCache.get(key);
      if (!gz) {
        try { gz = zlib.gzipSync(data, { level: 6 }); cacheSet(gzCache, key, gz); } catch { gz = null; }
      }
      if (gz) {
        body = gz;
        headers['Content-Encoding'] = 'gzip';
      }
    }
    headers['Content-Length'] = body.length;
    res.writeHead(code, headers);
    res.end(body);
  });
}

// 同源 + JSON 校验，防跨站提交
function csrfGuard(req) {
  // HEAD 没有 body，必须放行：uptime 探针、curl -I、部分爬虫默认发 HEAD
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  const ct = req.headers['content-type'] || '';
  if (!ct.includes('application/json')) return false;
  const o = req.headers.origin;
  if (!o) return true;
  const host = req.headers.host || '';
  try { const ou = new URL(o); return ou.host === host || host.startsWith('127.0.0.1'); }
  catch { return false; }
}

// 可信客户端 IP：直连取 socket；仅在经本机反代时采信 XFF 第一层，防伪造头
function clientIp(req) {
  const sock = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
  if (sock === '127.0.0.1' || sock === '::1' || sock === '::ffff:127.0.0.1') {
    const xff = req.headers['x-forwarded-for'];
    if (xff) { const first = String(xff).split(',')[0].trim(); if (first) return first; }
  }
  return sock;
}

// 滑动窗口限流
const buckets = new Map();
function rateAllow(key, max, windowMs) {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || b.reset < now) { b = { count: 0, reset: now + windowMs }; buckets.set(key, b); }
  b.count++;
  return b.count <= max;
}

// 后台爆破失败锁定
const fails = new Map();
function failLocked(key) { const f = fails.get(key); return !!(f && f.until > Date.now()); }
function failAdd(key, max, lockMs) {
  const now = Date.now();
  let f = fails.get(key);
  if (!f || f.reset < now) f = { count: 0, reset: now + 10 * 60 * 1000, until: 0 };
  f.count++;
  if (f.count >= max) f.until = now + lockMs;
  fails.set(key, f);
}
function failClear(key) { fails.delete(key); }

// ============ 反爬：临时封禁 + 异常行为计分 ============
const bans = new Map();      // ip -> 解封时间戳
const strikes = new Map();   // ip -> { n, t }

function isBanned(ip) {
  const until = bans.get(ip);
  if (!until) return false;
  if (until < Date.now()) { bans.delete(ip); return false; }
  return true;
}
function banIp(ip, ms) { bans.set(ip, Date.now() + ms); }
function strike(ip, limit = 15, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const s = strikes.get(ip);
  if (!s || now - s.t > windowMs) { strikes.set(ip, { n: 1, t: now }); return; }
  s.n++;
  if (s.n >= limit) { banIp(ip, 30 * 60 * 1000); strikes.delete(ip); }
}

// 扫描器爱探的路径
const PROBE_RE = /^\/(?!\.well-known)(\.|wp-|wordpress|xmlrpc|phpmyadmin|pma|boaform|actuator|vendor\/|cgi-bin|sdk|solr|console)/i;
const SCRIPT_RE = /\.(php|asp|aspx|jsp|cgi|pl|sh|sql|bak|ini|env|git|svn)$/i;

// ============ 后台会话（HttpOnly Cookie，密码不落地客户端） ============
const sessions = new Map();   // sid -> { exp }

function cookieOf(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}
function newSession() {
  const sid = crypto.randomBytes(24).toString('hex');
  sessions.set(sid, { exp: Date.now() + SESSION_TTL });
  return sid;
}
function sessionValid(req) {
  const sid = cookieOf(req, SESSION_COOKIE);
  if (!sid) return false;
  const s = sessions.get(sid);
  if (!s || s.exp < Date.now()) { sessions.delete(sid); return false; }
  s.exp = Date.now() + SESSION_TTL;           // 活跃续期
  return true;
}
function cookieHeader(sid, maxAge) {
  // 仅在 HTTPS 下加 Secure，否则 IP:端口 的 HTTP 访问登录不上
  const secure = process.env.BLOG_SECURE_COOKIE === '1' ? '; Secure' : '';
  return SESSION_COOKIE + '=' + sid + '; Path=/; HttpOnly' + secure + '; SameSite=Lax; Max-Age=' + maxAge;
}

// 后台鉴权：会话校验
function adminAuthorized(req) {
  if (!sessionValid(req)) return { ok: false, locked: false };
  return { ok: true };
}

// ============ HTTP 服务入口 ============
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; media-src 'self' https: http: blob:; connect-src 'self'");
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const u = new URL(req.url, 'http://x');
  const ip = clientIp(req);

  // 已封禁 IP 直接断连，不给任何响应
  if (isBanned(ip)) { req.socket.destroy(); return; }

  // 方法白名单
  if (!['GET', 'HEAD', 'POST', 'OPTIONS'].includes(req.method)) {
    return json(res, 405, { ok: false, msg: 'method not allowed' });
  }

  // 探测隐藏文件 / 脚本后缀：直接拉黑 1 小时并断开
  if (PROBE_RE.test(u.pathname) || SCRIPT_RE.test(u.pathname)) {
    banIp(ip, 60 * 60 * 1000);
    req.socket.destroy();
    return;
  }

  // 旧后台路径探针：只可能是扫描器，计分不立刻封禁（避免误伤自己被封）
  if (OLD_ADMIN_PATHS.has(u.pathname)) {
    strike(ip);
    return json(res, 404, { ok: false, msg: 'not found' });
  }

  if (!csrfGuard(req)) return json(res, 403, { ok: false, msg: '请求来源不安全' });

  // 全局频率限制（按 IP）
  if (!rateAllow('g:' + ip, 120, 60 * 1000)) {
    strike(ip);                                  // 反复触发限流 → 计分，累计封禁
    return json(res, 429, { ok: false, msg: '请求过于频繁，请稍后再试' });
  }

  // 公开：健康检查（内网排障 / 反代探活）
  if (u.pathname === '/api/health' && (req.method === 'GET' || req.method === 'HEAD')) {
    const up = process.uptime();
    return json(res, 200, { ok: true, uptime: Math.round(up), port: PORT });
  }

  // 公开：音乐直链解析（只做"查直链"的代理，音频由 CDN 直推浏览器，不落盘不中转）
  if (u.pathname === '/api/music/track' && req.method === 'GET') {
    const id = String(u.searchParams.get('id') || '').replace(/[^0-9A-Za-z_-]/g, '').slice(0, 32);
    if (!id) return json(res, 400, { ok: false, msg: 'missing id' });
    const hit = MUSIC_CACHE.get(id);
    if (hit && hit.exp > Date.now()) return json(res, 200, { ok: true, url: hit.url, br: hit.br, via: hit.via || 'cache' });
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await fetch('https://music-api.gdstudio.xyz/api.php?types=url&source=netease&br=320&id=' + encodeURIComponent(id), {
          headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://music.163.com/' },
          signal: AbortSignal.timeout(8000)
        });
        const j = await r.json().catch(() => ({}));
        const url = j && typeof j.url === 'string' ? j.url : '';
        if (/^https?:\/\//i.test(url)) {
          const rec = { url, br: Number(j.br) || 0, exp: Date.now() + 8 * 60 * 1000, via: 'cdnsrc' };
          cacheSet(MUSIC_CACHE, id, rec);
          return json(res, 200, { ok: true, url: rec.url, br: rec.br, via: 'api' });
        }
      } catch (e) {}
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1800));
    }
    // 上游限流时退到公开流式接口（浏览器直接播，仍然不经过本站磁盘）
    const alt = 'https://api.injahow.cn/meting/?type=url&id=' + encodeURIComponent(id);
    cacheSet(MUSIC_CACHE, id, { url: alt, br: 0, exp: Date.now() + 3 * 60 * 1000, via: 'alt' });
    return json(res, 200, { ok: true, url: alt, br: 0, via: 'alt' });
  }

  // 公开：歌词（LRC 文本代理，12 小时内存缓存）
  if (u.pathname === '/api/music/lyric' && req.method === 'GET') {
    const id = String(u.searchParams.get('id') || '').replace(/[^0-9A-Za-z_-]/g, '').slice(0, 32);
    if (!id) return json(res, 400, { ok: false, msg: 'missing id' });
    const hit = LYRIC_CACHE.get(id);
    if (hit && hit.exp > Date.now()) return json(res, 200, { ok: true, lrc: hit.lrc });
    const sources = [
      'https://api.injahow.cn/meting/?type=lrc&id=' + encodeURIComponent(id),
      'https://music.163.com/api/song/lyric?id=' + encodeURIComponent(id) + '&lv=1&kv=1&tv=-1'
    ];
    let lrc = '';
    for (const src of sources) {
      try {
        const r = await fetch(src, {
          headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://music.163.com/' },
          signal: AbortSignal.timeout(8000)
        });
        const txt = await r.text();
        let body = txt;
        if (txt.trim().startsWith('{')) {
          try { body = (JSON.parse(txt).lrc || {}).lyric || ''; } catch (e) { body = ''; }
        }
        if (body && body.indexOf('[') === 0 && /\[\d{2}:\d{2}/.test(body)) { lrc = body; break; }
      } catch (e) {}
    }
    if (!lrc) return json(res, 404, { ok: false, msg: 'no lyric' });
    cacheSet(LYRIC_CACHE, id, { lrc, exp: Date.now() + 12 * 60 * 60 * 1000 });
    return json(res, 200, { ok: true, lrc });
  }

  // 公开：读取站点配置
  if (u.pathname === '/api/config' && (req.method === 'GET' || req.method === 'HEAD')) {
    const data = loadData();
    return json(res, 200, { ok: true, data: { profile: data.profile, startedAt: data.startedAt } });
  }

  // 后台：保存配置
  if (u.pathname === ADMIN_API + '/save' && req.method === 'POST') {
    const auth = adminAuthorized(req);
    if (!auth.ok) return json(res, auth.locked ? 429 : 401, { ok: false, msg: auth.locked ? '后台尝试过多，请稍后再试' : '无权限' });
    const body = await readBody(req, res, 256 * 1024);
    if (!body) return;   // 已回 413
    const data = loadData();
    const p = body.profile || {};
    data.profile = {
      avatar: assetUrl(p.avatar),
      name: String(p.name || '').trim().slice(0, 30),
      tagline: String(p.tagline || '').trim().slice(0, 120),
      intro: String(p.intro || '').slice(0, 2000),
      titleIntro: String(p.titleIntro || '').trim().slice(0, 20),
      titleProjects: String(p.titleProjects || '').trim().slice(0, 20),
      titleSocials: String(p.titleSocials || '').trim().slice(0, 20),
      projects: Array.isArray(p.projects) ? p.projects.slice(0, 50).map(x => ({
        title: String(x.title || '').trim().slice(0, 60),
        desc: String(x.desc || '').trim().slice(0, 300),
        link: httpUrl(x.link)
      })) : [],
      socials: Array.isArray(p.socials) ? p.socials.slice(0, 20).map(x => ({
        label: String(x.label || '').trim().slice(0, 30),
        url: httpUrl(x.url)
      })) : [],
      bgMobile: assetUrl(p.bgMobile),
      bgDesktop: assetUrl(p.bgDesktop),
      bgBlur: Math.min(40, Math.max(0, Number(p.bgBlur) || 0)),
      icp: String(p.icp || '').trim().slice(0, 60),
      icpUrl: httpUrl(p.icpUrl) || 'https://beian.miit.gov.cn/'
    };
    saveData(data);
    return json(res, 200, { ok: true });
  }

  // 后台：登录（口令换会话 Cookie，5 次失败锁 15 分钟）
  if (u.pathname === ADMIN_API + '/login' && req.method === 'POST') {
    const akey = 'login:' + ip;
    if (failLocked(akey)) return json(res, 429, { ok: false, msg: '尝试过多，请 15 分钟后再试' });
    const body = await readBody(req, res, 4 * 1024);
    if (!body) return;   // 已回 413
    const pwd = String(body.password || '');
    const a = Buffer.from(pwd), b = Buffer.from(ADMIN_PASSWORD);
    const same = a.length === b.length && crypto.timingSafeEqual(a, b);
    if (!same) {
      failAdd(akey, 5, 15 * 60 * 1000);
      return json(res, 401, { ok: false, msg: '密码不正确' });
    }
    failClear(akey);
    // 只保留最近 20 个会话，防内存膨胀
    if (sessions.size > 20) sessions.delete(sessions.keys().next().value);
    const sid = newSession();
    res.setHeader('Set-Cookie', cookieHeader(sid, Math.floor(SESSION_TTL / 1000)));
    return json(res, 200, { ok: true });
  }

  // 后台：登出
  if (u.pathname === ADMIN_API + '/logout' && req.method === 'POST') {
    const sid = cookieOf(req, SESSION_COOKIE);
    if (sid) sessions.delete(sid);
    res.setHeader('Set-Cookie', cookieHeader('', 0));
    return json(res, 200, { ok: true });
  }

  // 后台：登录态探活
  if (u.pathname === ADMIN_API + '/ping' && req.method === 'GET') {
    const auth = adminAuthorized(req);
    if (!auth.ok) return json(res, auth.locked ? 429 : 401, { ok: false, msg: auth.locked ? '后台尝试过多，请稍后再试' : '无权限' });
    return json(res, 200, { ok: true });
  }

  // 后台图片上传：接收 base64 dataUrl，落盘到 assets，返回访问路径
  if (u.pathname === ADMIN_API + '/upload' && req.method === 'POST') {
    const auth = adminAuthorized(req);
    if (!auth.ok) return json(res, auth.locked ? 429 : 401, { ok: false, msg: auth.locked ? '后台尝试过多，请稍后再试' : '无权限' });
    const body = await readBody(req, res, MAX_BODY);
    if (!body) return;   // 已回 413
    const m = /^data:image\/(png|jpe?g|webp);base64,(.+)$/.exec(body.dataUrl || '');
    if (!m) return json(res, 400, { ok: false, msg: '只支持 PNG / JPG / WebP' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 8 * 1024 * 1024) return json(res, 400, { ok: false, msg: '图片不能超过 8MB' });
    // 按魔数校验，不信任前端声明的 MIME，避免伪造扩展名落盘
    const real = sniffImage(buf);
    if (!real) return json(res, 400, { ok: false, msg: '文件内容不是有效图片' });
    const fname = crypto.randomUUID() + '.' + real;
    fs.writeFileSync(path.join(ROOT, 'assets', fname), buf);
    return json(res, 200, { ok: true, url: '/assets/' + fname });
  }

  // 静态素材
  if (u.pathname.startsWith('/assets/')) {
    const fp = path.join(ROOT, 'assets', path.basename(u.pathname));
    const ext = path.extname(fp).toLowerCase();
    return sendFile(req, res, 200, MIME[ext] || 'application/octet-stream', fp, 'public, max-age=604800');
  }

  if (u.pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  if (u.pathname === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' });
    res.end('User-agent: *\nDisallow: /api/\n\nSitemap: ' + siteBase(req) + '/sitemap.xml\n');
    return;
  }
  if (u.pathname === '/sitemap.xml') {
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400' });
    res.end('<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      '<url><loc>' + siteBase(req) + '/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>' +
      '</urlset>\n');
    return;
  }
  if (u.pathname === '/.well-known/security.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end((SECURITY_CONTACT ? 'Contact: mailto:' + SECURITY_CONTACT + '\n' : '')
      + 'Expires: 2030-12-31T00:00:00.000Z\nPreferred-Languages: zh, en\n');
    return;
  }

  // 静态页
  if (u.pathname === '/' || u.pathname === '/index.html') {
    return sendFile(req, res, 200, 'text/html; charset=utf-8', path.join(ROOT, PAGE_INDEX));
  }
  if (ADMIN_PAGE_PATHS.has(u.pathname)) {
    return sendFile(req, res, 200, 'text/html; charset=utf-8', path.join(ROOT, PAGE_ADMIN));
  }

  if (!(req.method === 'GET' || req.method === 'HEAD') || u.pathname.startsWith('/api/')) {
    return json(res, 404, { ok: false, msg: 'not found' });
  }

  // 其余 GET 请求给一个带样式的 404 页面
  sendFile(req, res, 404, 'text/html; charset=utf-8', path.join(ROOT, PAGE_404));
});

fs.mkdirSync(path.join(ROOT, 'assets'), { recursive: true });

setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
  for (const [k, until] of bans) if (until < now) bans.delete(k);
  for (const [k, s] of strikes) if (now - s.t > 10 * 60 * 1000) strikes.delete(k);
  for (const [k, f] of fails) if (f.until < now && f.reset < now) fails.delete(k);
}, 5 * 60 * 1000);

function lanUrls() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) out.push({ name, address: net.address });
    }
  }
  return out;
}

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  \x1b[36m个人小站已启动\x1b[0m');
  console.log('  本机     http://127.0.0.1:' + PORT);
  for (const n of lanUrls()) {
    console.log('  内网     http://' + n.address + ':' + PORT + '   (' + n.name + ')');
  }
  console.log('  后台     http://127.0.0.1:' + PORT + '/' + PAGE_ADMIN);
  console.log('');
});

