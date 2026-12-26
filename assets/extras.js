/* 个人小站 · 附加交互：进度条 / 页脚一句 / 统计 / 时钟 / 歌单 / 最近播放 / 常客 / 倒计时 / 灯箱 / 点击反馈 */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function $(id) { return document.getElementById(id); }

  /* ---------- 顶部阅读进度 ---------- */
  function progress() {
    var bar = document.createElement('div');
    bar.id = 'readbar';
    document.body.appendChild(bar);
    var ticking = false;
    function paint() {
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, h.scrollTop / max)) : 0;
      bar.style.width = (p * 100).toFixed(2) + '%';
      bar.classList.toggle('on', h.scrollTop > 24);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(paint); }
    }, { passive: true });
    paint();
  }

  /* ---------- 页脚轮播短句 ---------- */
  var QUOTES = [
    '把喜欢的事做成能跑起来的东西。',
    '慢一点也没关系，别停就行。',
    '服务器不说话，但它记得每一次重启。',
    '折腾不是为了炫技，是为了少受点气。',
    '今天有在好好活着。',
    '代码写完那一刻，世界安静了两秒。',
    '喜欢的歌，单曲循环也不腻。',
    '愿你的日志里没有 502。'
  ];

  function footerQuotes() {
    var el = $('footQuote');
    if (!el) return;
    var i = Math.floor(Math.random() * QUOTES.length);
    el.textContent = QUOTES[i];
    if (reduce) return;
    setInterval(function () {
      el.classList.add('swap');
      setTimeout(function () {
        i = (i + 1) % QUOTES.length;
        el.textContent = QUOTES[i];
        el.classList.remove('swap');
      }, 480);
    }, 9000);
  }

  /* ---------- 数字条：建站天数 ---------- */
  function stats() {
    var el = $('stDays');
    if (!el) return;
    var start = new Date(2026, 10, 12);
    el.textContent = Math.floor((Date.now() - start.getTime()) / 86400000) + 1;
  }

  /* ---------- 时钟 ---------- */
  function clock() {
    var t = $('clkTime');
    var d = $('clkDate');
    if (!t) return;
    var WD = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function tick() {
      var n = new Date();
      t.innerHTML = p2(n.getHours()) + ':' + p2(n.getMinutes()) + '<span>:' + p2(n.getSeconds()) + '</span>';
      if (d) d.textContent = n.getFullYear() + ' 年 ' + (n.getMonth() + 1) + ' 月 ' + n.getDate() + ' 日 · ' + WD[n.getDay()];
    }
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- 随手一句 ---------- */
  var LINES = [
    '拆坏了再装回去，比买新的有意思。',
    '系统越修越熟，人越睡越少。',
    '能跑起来就先跑起来，好看是后面的事。',
    '我写的界面，先要自己对得起眼睛。',
    '把复杂的事拆成能一口气做完的小块。',
    '少一点炫技，多一点能用。',
    '服务器上的每一行日志，都是它想说的话。',
    '折腾的尽头是稳定，稳定的尽头是无聊。'
  ];

  function quoteBox() {
    var el = $('quoteText');
    var btn = $('quoteBtn');
    if (!el || !btn) return;
    var i = Math.floor(Math.random() * LINES.length);
    el.textContent = LINES[i];
    btn.addEventListener('click', function () {
      try { btn.blur(); } catch (e) {}
      i = (i + 1) % LINES.length;
      if (reduce) { el.textContent = LINES[i]; return; }
      el.classList.add('swap');
      setTimeout(function () {
        el.textContent = LINES[i];
        el.classList.remove('swap');
      }, 320);
    });
  }

  /* ---------- 建站第几天 ---------- */
  function countdown() {
    var num = $('cdDays'), note = $('cdNote'), bar = $('cdBar');
    if (!num) return;
    var start = new Date(2026, 10, 12);
    var day = Math.floor((Date.now() - start.getTime()) / 86400000) + 1;
    var goal = 100;
    num.textContent = day;
    if (bar) bar.style.width = Math.min(100, Math.round((day / goal) * 100)) + '%';
    if (note) {
      note.textContent = day >= goal ? '已经过了 ' + goal + ' 天，还在。'
        : '距离第 ' + goal + ' 天还有 ' + (goal - day) + ' 天';
    }
  }

  /* ---------- 问答手风琴 ---------- */
  function faqAccordion() {
    var items = document.querySelectorAll('.faq-item');
    for (var i = 0; i < items.length; i++) {
      (function (item) {
        var q = item.querySelector('.faq-q');
        var a = item.querySelector('.faq-a');
        if (!q || !a) return;
        a.style.maxHeight = '0px';
        q.addEventListener('click', function () {
          var open = item.classList.contains('open');
          if (open) {
            a.style.maxHeight = a.scrollHeight + 'px';
            void a.offsetHeight;
            item.classList.remove('open');
            a.style.maxHeight = '0px';
            q.setAttribute('aria-expanded', 'false');
          } else {
            item.classList.add('open');
            a.style.maxHeight = a.scrollHeight + 'px';
            q.setAttribute('aria-expanded', 'true');
          }
        });
      })(items[i]);
    }
  }

  /* ---------- 壁纸放大 ---------- */
  function lightbox() {
    var fig = document.querySelector('.bgfig');
    if (!fig) return;
    var img = fig.querySelector('img');
    if (!img) return;
    var box = document.createElement('div');
    box.className = 'lb';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', '背景图预览');
    box.innerHTML = '<img alt="背景图预览">';
    document.body.appendChild(box);
    var big = box.querySelector('img');
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', function () {
      big.src = img.currentSrc || img.src;
      box.classList.add('on');
    });
    box.addEventListener('click', function () { box.classList.remove('on'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') box.classList.remove('on');
    });
  }

  /* ---------- 点击涟漪 ---------- */
  var TAP_SEL = 'button, .hbtn, .qbtn, .soc, .chip, .entry, .game, .pl-i, .rc-i, .pl-toggle, .quote-btn';

  function taps() {
    if (reduce) return;
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var el = e.target.closest(TAP_SEL);
      if (!el) return;
      var cs = window.getComputedStyle(el);
      if (cs.display === 'inline') return;
      var patched = false;
      if (cs.position === 'static') { el.style.position = 'relative'; patched = true; }
      if (cs.overflow === 'visible') { el.style.overflow = 'clip'; patched = true; }
      var rect = el.getBoundingClientRect();
      var size = Math.max(rect.width, rect.height) * 1.05;
      var r = document.createElement('span');
      r.className = 'tap-ripple';
      r.style.width = r.style.height = size + 'px';
      r.style.left = (e.clientX - rect.left - size / 2) + 'px';
      r.style.top = (e.clientY - rect.top - size / 2) + 'px';
      el.appendChild(r);
      setTimeout(function () {
        if (r.parentNode) r.parentNode.removeChild(r);
        if (!el.querySelector('.tap-ripple') && patched) {
          el.style.position = '';
          el.style.overflow = '';
        }
      }, 620);
    }, { passive: true });
  }

  function boot() {
    progress();
    footerQuotes();
    stats();
    clock();
    quoteBox();
    countdown();
    faqAccordion();
    lightbox();
    taps();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
