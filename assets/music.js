/* Nex 博客 · 右下角播放块（歌词 + 胶囊同一板块）
   公开音乐接口直连，不落盘；旧歌词碎成粒子飞出 */
(function () {
  'use strict';
  if (/[?&]nomusic=1/.test(location.search)) return;
  if (window.__nxmInit) return;
  window.__nxmInit = true;

  var TRACKS = [
    { i: '486188225',  n: '刚好遇见你', a: '李玉刚' },
    { i: '1330348068', n: '起风了', a: '买辣椒也用券' },
    { i: '28815250',   n: '平凡之路', a: '朴树' },
    { i: '1357375695', n: '海阔天空', a: 'Beyond' },
    { i: '66842',      n: '十年', a: '陈奕迅' },
    { i: '254574',     n: '后来', a: '刘若英' },
    { i: '156374',     n: '突然的自我', a: '伍佰' },
    { i: '28285910',   n: '岁月神偷', a: '金玟岐' },
    { i: '516823132',  n: '大鱼', a: '周深' },
    { i: '436514312',  n: '成都', a: '赵雷' },
    { i: '25706282',   n: '夜空中最亮的星', a: '逃跑计划' },
    { i: '256621',     n: '至少还有你', a: '林忆莲' },
    { i: '28949444',   n: '喜欢你', a: '邓紫棋' },
    { i: '449818741',  n: '光年之外', a: '邓紫棋' },
    { i: '32507038',   n: '演员', a: '薛之谦' },
    { i: '523251118',  n: '说散就散', a: '袁娅维' },
    { i: '108914',     n: '江南', a: '林俊杰' },
    { i: '27646198',   n: '董小姐', a: '宋冬野' },
    { i: '3343236872', n: '小幸运', a: '田馥甄' }
  ];

  var FONT = '-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';

  var CSS = [
    '#nxm{--ease:cubic-bezier(.32,.72,0,1);--spring:cubic-bezier(.22,1,.36,1);',
    'position:fixed;right:10px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9990;',
    'display:flex;flex-direction:column;align-items:flex-end;gap:6px;',
    'max-width:calc(100vw - 20px);padding:9px 11px 7px;box-sizing:border-box;',
    'background:rgba(120,125,132,.42);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);',
    'border:1px solid rgba(255,255,255,.30);border-radius:20px;box-shadow:0 10px 28px rgba(25,35,48,.20);',
    'font:500 12.5px/1 ' + FONT + ';',
    'opacity:0;transform:translateY(8px) scale(.97);',
    'transition:opacity .5s var(--ease),transform .62s var(--spring),width .75s var(--ease),padding .35s var(--ease)}',
    '#nxm.on{opacity:1;transform:none}',
    '#nxm.nolyr{gap:0}#nxm.nolyr .lyr{display:none}',
    '#nxm .lyr{position:relative;align-self:stretch;width:100%;height:18px;overflow:hidden;',
    'font-size:11.8px;line-height:18px;color:#fff;letter-spacing:.01em;text-align:right;',
    'text-shadow:0 1px 3px rgba(12,28,45,.70);opacity:0;transition:opacity .45s var(--ease)}',
    '#nxm .lyr.on{opacity:1}',
    '#nxm .ln{position:absolute;left:0;top:0;width:100%;text-align:right;white-space:nowrap;',
    'overflow:hidden;text-overflow:ellipsis;will-change:transform,opacity}',
    '#nxm .row{display:flex;align-items:center;gap:3px;align-self:stretch;width:100%}',
    '#nxm .b{flex:none;width:25px;height:25px;display:grid;place-items:center;border:0;border-radius:50%;',
    'background:transparent;color:rgba(255,255,255,.94);cursor:pointer;padding:0;outline:none;',
    '-webkit-tap-highlight-color:transparent;',
    'transition:color .3s var(--ease),background .3s var(--ease),transform .45s var(--spring)}',
    '#nxm .b:active{transform:scale(.88)}',
    '@media(hover:hover) and (pointer:fine){#nxm .b:hover{color:#fff;background:rgba(255,255,255,.16)}}',
    '#nxm .b svg{width:12.5px;height:12.5px;display:block}',
    '#nxm .play{position:relative;width:28px;height:28px;background:rgba(255,255,255,.93);color:#3c4147}',
    '@media(hover:hover) and (pointer:fine){#nxm .play:hover{background:#fff;color:#222}}',
    '#nxm .play .ic{position:absolute;inset:0;display:grid;place-items:center;',
    'transition:opacity .42s var(--ease),transform .52s var(--spring)}',
    '#nxm .play .ic svg{width:11.5px;height:11.5px;display:block}',
    '#nxm .play .i-pause{opacity:0;transform:scale(.55)}',
    '#nxm .play.is-on .i-play{opacity:0;transform:scale(.55)}',
    '#nxm .play.is-on .i-pause{opacity:1;transform:scale(1)}',
    '#nxm .div{flex:none;width:1.5px;height:16px;margin:0 8px;border-radius:2px;background:#fff;opacity:.9;',
    'transition:opacity .42s var(--ease),height .42s var(--ease)}',
    '#nxm.switching .div{height:11px;opacity:.55}',
    '#nxm .nm{flex:1 1 auto;min-width:0;max-width:118px;overflow:hidden;padding-right:2px;',
    'color:#fff;white-space:nowrap;text-overflow:ellipsis;letter-spacing:.01em;font-size:12.5px;',
    'text-shadow:0 1px 2px rgba(0,0,0,.18);',
    'transition:opacity .38s var(--ease),transform .38s var(--ease),filter .38s var(--ease)}',
    '#nxm .nm.swap{opacity:0;transform:translateY(4px);filter:blur(2px)}',
    '#nxm .nm.roll{-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 9px,#000 calc(100% - 9px),transparent 100%);',
    'mask-image:linear-gradient(90deg,transparent 0,#000 9px,#000 calc(100% - 9px),transparent 100%)}',
    '#nxm .nrun{display:inline-block;white-space:nowrap;animation:nxmMarq var(--nxmdur,9s) linear infinite}',
    '#nxm .nrun > i{font-style:normal;display:inline-block;vertical-align:top}',
    '#nxm .nrun > i + i{margin-left:var(--nxmgap,26px)}',
    '#nxm.wait .play{animation:nxmp 2.1s ease-in-out infinite}',
    '@keyframes nxmp{0%,100%{box-shadow:0 0 0 0 rgba(255,255,255,.5)}50%{box-shadow:0 0 0 7px rgba(255,255,255,0)}}',
    '@keyframes nxmMarq{from{transform:translateX(0)}to{transform:translateX(calc(-1 * (var(--nxma) + var(--nxmgap))))}}',
    '#nxm .art{display:none}',
    /* 桌面：塞进独立卡片，变成宽版现在播放 */
    '#nxm.in-card{position:static;right:auto;bottom:auto;width:100%!important;max-width:none;',
    'padding:0;background:none;border:0;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;',
    'gap:14px;align-items:stretch;opacity:1;transform:none;transition:none}',
    '#nxm.in-card .lyr{height:26px;font-size:15.5px;line-height:26px;text-align:left;color:var(--ink-2);',
    'letter-spacing:.01em;text-shadow:none}',
    '#nxm.in-card .ln{text-align:left;text-overflow:clip}',
    '#nxm.in-card .row{gap:4px}',
    '#nxm.in-card .b{width:34px;height:34px;color:var(--ink-2)}',
    '#nxm.in-card .b svg{width:15px;height:15px}',
    '#nxm.in-card .play{width:40px;height:40px;background:var(--teal);color:#fff;',
    'box-shadow:0 10px 22px -14px rgba(14,165,183,.95)}',
    '@media(hover:hover) and (pointer:fine){#nxm.in-card .play:hover{background:var(--teal-deep);color:#fff}',
    '#nxm.in-card .b:hover{color:var(--ink);background:rgba(26,47,70,.06)}}',
    '#nxm.in-card .div{height:18px;margin:0 10px;background:rgba(26,47,70,.16)}',
    '#nxm.in-card .nm{flex:0 1 auto;max-width:56%;font-size:13.5px;color:var(--ink);text-shadow:none;padding-right:0}',
    '#nxm.in-card .art{display:block;flex:none;margin-left:8px;font-size:12px;color:var(--ink-3);letter-spacing:.04em;',
    'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:32%}',
    '#nxm.in-card .art::before{content:"·";margin-right:6px;opacity:.55}',
    '#nxm .eq{display:none}',
    '#nxm .tm{display:none}',
    '#nxm.in-card .tm{display:block;margin-left:auto;font-size:11.5px;color:var(--ink-3);',
    'font-variant-numeric:tabular-nums;letter-spacing:.03em;white-space:nowrap;padding-left:12px}',
    '#nxm.in-card .eq{display:flex;align-items:flex-end;gap:3px;height:17px;margin-left:10px;padding-right:2px}',
    '#nxm.in-card .eq i{display:block;width:3px;border-radius:2px;background:var(--teal);',
    'height:100%;transform-origin:50% 100%;animation:nxmEq 1.15s ease-in-out infinite;opacity:.9}',
    '#nxm.in-card .eq i:nth-child(2){animation-delay:.16s}',
    '#nxm.in-card .eq i:nth-child(3){animation-delay:.32s}',
    '#nxm.in-card .eq i:nth-child(4){animation-delay:.48s}',
    '#nxm.in-card .eq.is-off i{animation-play-state:paused;transform:scaleY(.3);opacity:.45}',
    '@keyframes nxmEq{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}'
  ].join('');

  var style = document.createElement('style');
  style.id = 'nxm-style';
  style.textContent = CSS;
  document.head.appendChild(style);

  var ICON = {
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 6h2v12H7zM20 6v12L10 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 6h2v12h-2zM4 6v12l10-6z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'
  };

  var wrap = document.createElement('div');
  wrap.id = 'nxm';
  wrap.className = 'nolyr';
  wrap.innerHTML =
    '<span class="lyr" id="nxmLyr"><span class="ln" id="nxmLyrA"></span><span class="ln" id="nxmLyrB"></span></span>' +
    '<span class="row">' +
      '<button class="b" data-a="prev" type="button" aria-label="上一首">' + ICON.prev + '</button>' +
      '<button class="b play" data-a="toggle" type="button" aria-label="播放">' +
        '<span class="ic i-play">' + ICON.play + '</span>' +
        '<span class="ic i-pause">' + ICON.pause + '</span>' +
      '</button>' +
      '<button class="b" data-a="next" type="button" aria-label="下一首">' + ICON.next + '</button>' +
      '<i class="div" aria-hidden="true"></i>' +
      '<span class="nm" id="nxmName"><span class="nrun" id="nxmRun"></span></span>' +
    '</span>';

  var audio = new Audio();
  audio.preload = 'auto';
  audio.volume = 0.55;
  audio.setAttribute('playsinline', '');
  audio.setAttribute('webkit-playsinline', '');
  try { audio.playsInline = true; } catch (e) {}

  var rowEl = wrap.querySelector('.row');
  var artEl = document.createElement('span');
  artEl.className = 'art';
  rowEl.appendChild(artEl);

  var tmEl = document.createElement('span');
  tmEl.className = 'tm';
  tmEl.setAttribute('aria-hidden', 'true');
  tmEl.textContent = '00:00';
  rowEl.appendChild(tmEl);

  var eqEl = document.createElement('span');
  eqEl.className = 'eq';
  eqEl.setAttribute('aria-hidden', 'true');
  eqEl.innerHTML = '<i></i><i></i><i></i><i></i>';
  rowEl.appendChild(eqEl);

  var nameEl = wrap.querySelector('#nxmName');
  var nameRun = wrap.querySelector('#nxmRun');
  var lyrEl = wrap.querySelector('#nxmLyr');
  var playBtn = wrap.querySelector('[data-a="toggle"]');

  var idx = 0, fails = 0, cache = {}, curURL = '', curName = '';
  var AUTO = !!(document.currentScript && document.currentScript.getAttribute('data-nxm-auto') === '1');

  var swapTimer = null, swTimer = null, rollTimer = null, lyricReq = 0;
  var lines = [], lineIdx = -1, lastLine = '', lyrSlotW = 0;

  /* ---------- 宽度：真实文本测量 + 平滑伸缩 ---------- */
  var meas = document.createElement('span');
  meas.setAttribute('aria-hidden', 'true');
  meas.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;pointer-events:none';
  wrap.appendChild(meas);

  var padH = 0, otherRow = 0, NAME_MAX = 118, LYR_MAX = 200;

  function textW(el, text) {
    var cs = window.getComputedStyle(el);
    meas.style.font = cs.font || (cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily);
    meas.style.letterSpacing = cs.letterSpacing || 'normal';
    meas.textContent = text || '';
    return meas.offsetWidth;
  }

  function measureChrome() {
    var cs = window.getComputedStyle(wrap);
    padH = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) +
           parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    otherRow = Math.max(0, wrap.offsetWidth - nameEl.offsetWidth - padH);
  }

  function targetWidth(name, lyricText) {
    var nameW = Math.min(textW(nameEl, name || '') + 3, NAME_MAX);
    var lyrW = lyricText ? Math.min(lyrSlotW || LYR_MAX, LYR_MAX) : 0;   /* 整首歌用统一槽宽，逐句不抖动 */
    var rowNeed = otherRow + nameW;
    var need = Math.max(rowNeed, lyrW);
    var w = Math.ceil(need + padH);
    return Math.min(w, window.innerWidth - 20);
  }

  var deskMQ = window.matchMedia('(min-width:1024px) and (hover:hover) and (pointer:fine)');
  var cardHost = document.getElementById('musicCard');
  var slotEl = document.getElementById('musicSlot');
  var inCard = null;

  function place() {
    var want = !!(cardHost && slotEl && deskMQ.matches);
    if (want === inCard) return;
    inCard = want;
    if (want) { slotEl.appendChild(wrap); wrap.classList.add('in-card'); cardHost.classList.add('is-in'); }
    else { document.body.appendChild(wrap); wrap.classList.remove('in-card'); }
    wrap.style.width = '';
    measureChrome();
    if (curName) morphTo(curName, lastLine, false);
  }

  function morphTo(name, lyricText, animate) {
    if (inCard) return;
    var target = targetWidth(name, lyricText);
    if (!animate) { wrap.style.width = target + 'px'; return; }
    if (Math.abs(wrap.offsetWidth - target) <= 2) return;
    wrap.style.width = target + 'px';
  }

  /* ---------- 歌名：超长无缝跑马灯 ---------- */
  function applyName(text) {
    nameRun.style.animation = 'none';
    nameEl.classList.remove('roll');
    nameRun.innerHTML = '<i>' + text + '</i>';
    clearTimeout(rollTimer);
    rollTimer = setTimeout(function () {
      var a = nameRun.firstChild.getBoundingClientRect().width;
      if (a <= nameEl.clientWidth + 1) return;
      var gap = 28;
      nameRun.innerHTML = '<i>' + text + '</i><i aria-hidden="true">' + text + '</i>';
      nameRun.style.setProperty('--nxma', Math.ceil(a) + 'px');
      nameRun.style.setProperty('--nxmgap', gap + 'px');
      nameRun.style.setProperty('--nxmdur', Math.max(7, Math.round((a + gap) / 26)) + 's');
      nameRun.style.animation = '';
      nameEl.classList.add('roll');
    }, 560);
  }

  function paint() {
    var t = TRACKS[idx];
    wrap.setAttribute('aria-label', '音乐播放器：' + t.n + ' · ' + t.a);
    artEl.textContent = t.a;
    emit('nxmchange', { i: idx, n: t.n, a: t.a });
    if (!curName) { curName = t.n; applyName(t.n); morphTo(t.n, lastLine, false); return; }
    if (curName === t.n) return;
    clearTimeout(swapTimer);
    nameEl.classList.add('swap');
    morphTo(t.n, lastLine, true);
    swapTimer = setTimeout(function () {
      curName = t.n;
      applyName(t.n);
      morphTo(t.n, lastLine, true);
      requestAnimationFrame(function () { nameEl.classList.remove('swap'); });
    }, 165);
  }

  function emit(name, data) {
    try { wrap.dispatchEvent(new CustomEvent(name, { detail: data || {}, bubbles: true })); } catch (e) {}
  }

  function setIcon(playing) {
    emit(playing ? 'nxmplay' : 'nxmpause', { i: idx });
    playBtn.classList.toggle('is-on', !!playing);
    if (eqEl) eqEl.classList.toggle('is-off', !playing);
    playBtn.setAttribute('aria-label', playing ? '暂停' : '播放');
  }

  /* ---------- 歌词 ---------- */
  function parseLRC(txt) {
    var out = [], re = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g, rows = txt.split(/\r?\n/);
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i], tags = [], m;
      re.lastIndex = 0;
      while ((m = re.exec(row))) {
        var mm = parseInt(m[1], 10), ss = parseInt(m[2], 10);
        var frac = m[3] ? parseInt((m[3] + '00').slice(0, 3), 10) / 1000 : 0;
        tags.push(mm * 60 + ss + frac);
      }
      var text = row.replace(re, '').trim();
      if (!tags.length || !text) continue;
      if (/^(作词|作曲|编曲|制作人|音乐总监|钢琴|吉他|贝斯|键盘|鼓|和声|录音|混音|母带|监制|出品|发行|统筹|企划|OP|SP|词|曲)\s*[:：]/.test(text)) continue;
      if (/^[\s\-—–_~.、…·]*$/.test(text)) continue;
      if (/^.{0,14}[:：]/.test(text)) continue;
      if (/^[A-Za-z\s\-—~·.,!?'"]+$/.test(text) && text.replace(/[^A-Za-z]/g, '').length < 9) continue;
      for (var k = 0; k < tags.length; k++) out.push({ t: tags[k], s: text });
    }
    out.sort(function (a, b) { return a.t - b.t; });
    return out;
  }

  function loadLyric(t, token) {
    lines = []; lineIdx = -1; lastLine = ''; lyrSlotW = 0;
    clearLyric();
    morphTo(t.n, '', true);
    fetch('/api/music/lyric?id=' + encodeURIComponent(t.i), { credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (token !== lyricReq) return;
        if (j && j.ok && j.lrc) {
          var parsed = parseLRC(j.lrc);
          if (parsed.length) {
            lines = parsed;
            var mx = 0;
            for (var q = 0; q < parsed.length; q++) {
              mx = Math.max(mx, Math.min(textW(lyrEl, parsed[q].s) + 3, LYR_MAX));
            }
            lyrSlotW = Math.max(130, Math.round(mx));
          }
        }
      })
      .catch(function () {});
  }

  var lyrA = wrap.querySelector('#nxmLyrA');
  var lyrB = wrap.querySelector('#nxmLyrB');
  var activeLn = null;
  var SLIDE = 'cubic-bezier(.32,.06,.18,1)';

  function clearLyric() {
    [lyrA, lyrB].forEach(function (el) {
      el.getAnimations().forEach(function (a) { a.cancel(); });
      el.textContent = '';
      el.style.transform = '';
      el.style.opacity = '';
    });
    activeLn = null;
    lyrEl.classList.remove('on');
    wrap.classList.add('nolyr');
  }

  function showLine(text) {
    if (text === lastLine) return;
    lastLine = text;
    if (!text) { clearLyric(); morphTo(curName, '', true); return; }

    var next = activeLn === lyrA ? lyrB : lyrA;
    var prev = activeLn;
    [lyrA, lyrB].forEach(function (el) { el.getAnimations().forEach(function (a) { a.cancel(); }); });
    next.textContent = text;
    next.style.transform = '';
    next.style.opacity = '';

    wrap.classList.remove('nolyr');
    lyrEl.classList.add('on');
    morphTo(curName, text, true);

    var D = 720;
    if (prev && prev.textContent) {
      prev.style.transform = 'translateY(0)';
      prev.style.opacity = '1';
      next.style.transform = 'translateY(55%)';
      next.style.opacity = '0';
      var outAnim = prev.animate(
        [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-55%)', opacity: 0 }],
        { duration: D, easing: SLIDE, fill: 'forwards' }
      );
      outAnim.onfinish = function () {
        if (activeLn !== prev) { prev.textContent = ''; prev.style.opacity = '0'; }
      };
      next.animate(
        [{ transform: 'translateY(55%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: D, easing: SLIDE, fill: 'forwards' }
      );
    } else {
      next.style.transform = 'translateY(35%)';
      next.style.opacity = '0';
      next.animate(
        [{ transform: 'translateY(35%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: 820, easing: SLIDE, fill: 'forwards' }
      );
    }
    activeLn = next;
  }

  function syncLyric() {
    if (!lines.length) return;
    var t = audio.currentTime + 0.12, k = -1;
    for (var i = 0; i < lines.length; i++) { if (lines[i].t <= t) k = i; else break; }
    if (k !== lineIdx) { lineIdx = k; if (k >= 0) showLine(lines[k].s); }
  }

  /* ---------- 播放控制 ---------- */
  function resolve(t) {
    if (cache[t.i]) return Promise.resolve(cache[t.i]);
    return fetch('/api/music/track?id=' + encodeURIComponent(t.i), { cache: 'no-store', credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok && j.url) { cache[t.i] = j.url; return j.url; }
        throw new Error('no url');
      })
      .catch(function () {
        var u = 'https://api.injahow.cn/meting/?type=url&id=' + encodeURIComponent(t.i);
        cache[t.i] = u;
        return u;
      });
  }

  var unlockArmed = false;
  var unlockEvents = ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown', 'wheel', 'scroll'];
  function armUnlock() {
    if (unlockArmed) return;
    unlockArmed = true;
    var unlock = function () {
      unlockEvents.forEach(function (ev) { document.removeEventListener(ev, unlock, true); });
      unlockArmed = false;
      audio.muted = false;
      audio.volume = 0.55;
      var go = function () {
        if (audio.paused) {
          try { audio.play().then(function () { setIcon(true); wrap.classList.remove('wait'); }).catch(function () {}); } catch (e) {}
        } else {
          setIcon(true);
          wrap.classList.remove('wait');
        }
      };
      try { go(); } catch (e) {}
    };
    unlockEvents.forEach(function (ev) { document.addEventListener(ev, unlock, true); });
  }

  function waitReady() {
    return new Promise(function (resolve) {
      if (audio.readyState >= 2) return resolve(true);
      var done = false;
      var fin = function () { if (done) return; done = true; cleanup(); resolve(true); };
      var cleanup = function () {
        audio.removeEventListener('canplay', fin);
        audio.removeEventListener('loadeddata', fin);
      };
      audio.addEventListener('canplay', fin);
      audio.addEventListener('loadeddata', fin);
      setTimeout(function () { if (!done) { done = true; cleanup(); resolve(audio.readyState >= 2); } }, 2500);
    });
  }

  function tryMutedPlay() {
    wrap.classList.add('wait');
    armUnlock();
    audio.muted = true;
    return new Promise(function (resolve) {
      var done = false, tries = 0;
      var attempt = function () {
        if (done) return;
        if (audio.readyState < 2) return;
        tries++;
        audio.muted = true;
        try {
          var pr = audio.play();
          if (pr && pr.then) {
            pr.then(function () { if (!done) { done = true; cleanup(); resolve(true); } })
              .catch(function () {
                if (!done && tries < 12) setTimeout(attempt, 500);
                else if (!done) { done = true; cleanup(); resolve(null); }
              });
          } else { done = true; cleanup(); resolve(true); }
        } catch (e) {
          if (tries < 12) setTimeout(attempt, 500); else { done = true; cleanup(); resolve(null); }
        }
      };
      var go = function () { setTimeout(attempt, 30); };
      var cleanup = function () {
        audio.removeEventListener('canplay', go);
        audio.removeEventListener('loadeddata', go);
      };
      if (audio.readyState >= 2) go();
      else {
        audio.addEventListener('canplay', go);
        audio.addEventListener('loadeddata', go);
        setTimeout(function () { if (!done) { done = true; cleanup(); resolve(null); } }, 8000);
      }
    });
  }

  /* 进入即播放：先尝试有声播放；被浏览器自动播放策略拦截时静音起播，并在首次任意交互时立即解锁声音 */
  function requestPlay() {
    var p;
    try { p = audio.play(); } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).catch(function (err) {
      var denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      if (denied) {
        if (!audio.muted) return tryMutedPlay();
        return null;
      }
      throw err;
    });
  }

  function playAt(k) {
    idx = (k + TRACKS.length) % TRACKS.length;
    paint();
    wrap.classList.add('switching');
    clearTimeout(swTimer);
    swTimer = setTimeout(function () { wrap.classList.remove('switching'); }, 520);
    lyricReq++;
    loadLyric(TRACKS[idx], lyricReq);
    var t = TRACKS[idx];
    resolve(t).then(function (url) {
      curURL = url;
      audio.src = url;
      audio.load();
      return waitReady().then(function () { return requestPlay(); });
    }).then(function () {
      fails = 0;
      setIcon(!audio.paused);
      var nx = TRACKS[(idx + 1) % TRACKS.length];
      if (!cache[nx.i]) resolve(nx).catch(function () {});
    }).catch(function () {
      setIcon(false);
      fails++;
      if (fails <= 4) setTimeout(function () { playAt(idx + 1); }, 400);
    });
  }

  function togglePlay() {
    if (audio.paused) {
      if (audio.muted) { audio.muted = false; audio.volume = 0.55; wrap.classList.remove('wait'); }
      requestPlay().then(function () { setIcon(!audio.paused); }).catch(function () { playAt(idx); });
    } else { audio.pause(); setIcon(false); }
  }

  wrap.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]');
    if (!b) return;
    try { b.blur(); } catch (err) {}
    var a = b.getAttribute('data-a');
    if (a === 'prev') playAt(idx - 1);
    else if (a === 'next') playAt(idx + 1);
    else if (a === 'toggle') togglePlay();
  });

  eqEl.classList.add('is-off');

  audio.addEventListener('ended', function () { playAt(idx + 1); });
  var lyricTimer = null;
  function fmtTime(v) {
    if (!isFinite(v) || v < 0) v = 0;
    var m = Math.floor(v / 60), q = Math.floor(v % 60);
    return (m < 10 ? '0' : '') + m + ':' + (q < 10 ? '0' : '') + q;
  }

  audio.addEventListener('timeupdate', function () {
    if (tmEl) tmEl.textContent = fmtTime(audio.currentTime) + ' / ' + fmtTime(audio.duration);
    if (lyricTimer) return;
    lyricTimer = setTimeout(function () { lyricTimer = null; syncLyric(); }, 80);
  });
  audio.addEventListener('error', function () {
    if (!curURL) return;
    var t = TRACKS[idx];
    var fb = 'https://api.injahow.cn/meting/?type=url&id=' + encodeURIComponent(t.i);
    if (curURL !== fb) {
      delete cache[t.i];
      curURL = fb;
      audio.src = fb;
      audio.load();
      waitReady().then(function () { return requestPlay(); }).then(function () { setIcon(!audio.paused); }).catch(function () {});
    } else {
      fails++;
      if (fails <= 4) playAt(idx + 1);
    }
  });

  function mount() {
    document.body.appendChild(wrap);
    document.body.appendChild(audio);
    place();
    measureChrome();
    idx = Math.floor(Math.random() * TRACKS.length);
    paint();
    wrap.classList.add('on');
    if (!AUTO) { setIcon(false); return; }
    /* 无手势自动播放：先静音起播保证各浏览器都能进页即播，首次任意交互立刻恢复声音 */
    audio.muted = true;
    armUnlock();
    var autoStarted = false;
    var startAuto = function () {
      if (autoStarted) return; autoStarted = true;
      playAt(idx);
    };
    if (document.readyState === 'complete') setTimeout(startAuto, 60);
    else {
      window.addEventListener('load', function () { setTimeout(startAuto, 60); }, { once: true });
      setTimeout(startAuto, 1800);
    }
  }

  window.addEventListener('resize', function () { place(); morphTo(curName, lastLine, false); });
  if (deskMQ.addEventListener) deskMQ.addEventListener('change', function () { place(); });

  window.NXM = {
    tracks: TRACKS,
    play: function (i) { playAt(i); },
    next: function () { playAt(idx + 1); },
    prev: function () { playAt(idx - 1); },
    toggle: togglePlay,
    index: function () { return idx; },
    isPlaying: function () { return !audio.paused; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
