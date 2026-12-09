/* 全站共用：一个 rAF 循环 + Lenis 平滑滚动 + 钉住舞台进度 + 显现 + 导航 + 铺满宽度的字标。
   经典脚本（非 module），双击 file:// 打开也能运行。 */
(function () {
  'use strict';
  var clamp = function (v, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var range = function (v, a, b) { return clamp((v - a) / (b - a)); };
  var smoothstep = function (t) { return t * t * (3 - 2 * t); };
  var easeOutCubic = function (t) { return 1 - Math.pow(1 - t, 3); };
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pinProgress(el) {
    var rect = el.getBoundingClientRect();
    var vh = window.innerHeight;
    return { p: clamp(-rect.top / Math.max(1, rect.height - vh)), rect: rect, vh: vh };
  }

  var subs = [];
  var lenis = null;
  function onFrame(fn) { subs.push(fn); }
  function start() {
    if (!reduced && window.Lenis) lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 });
    function loop(t) {
      if (lenis) lenis.raf(t);
      for (var i = 0; i < subs.length; i++) subs[i](t);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }
  /** 只在舞台在屏且进度变化时调用 render(p) */
  function drive(section, render) {
    var last = -1;
    onFrame(function () {
      var r = pinProgress(section);
      if (r.rect.bottom < 0 || r.rect.top > r.vh) return;
      if (Math.abs(r.p - last) < 0.00005) return;
      last = r.p;
      render(r.p, r.rect, r.vh);
    });
  }
  function scrollToTarget(target) {
    if (lenis) lenis.scrollTo(target, { duration: 1.4 });
    else if (typeof target === 'number') window.scrollTo({ top: target });
    else target.scrollIntoView();
  }

  /* ---------- 显现 ---------- */
  function watchReveals() {
    var els = document.querySelectorAll('[data-reveal]');
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (e) { io.observe(e); });
    // 兜底：3 秒后仍未显现的全部显示
    setTimeout(function () { document.querySelectorAll('[data-reveal]:not(.is-in)').forEach(function (e) {
      var r = e.getBoundingClientRect(); if (r.top < innerHeight) e.classList.add('is-in'); }); }, 3000);
  }

  /* ---------- 导航：滚动后变实底；压在深色区块上时变浅字 ---------- */
  function navBehaviour() {
    var nav = document.querySelector('.nav');
    if (!nav) return;
    var toggle = nav.querySelector('.nav__toggle');
    if (toggle) toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    var darks = Array.prototype.slice.call(document.querySelectorAll('[data-nav="dark"]'));
    var lastSolid = null, lastDark = null;
    onFrame(function () {
      var solid = window.scrollY > 40;
      var y = 32, dark = false;
      for (var i = 0; i < darks.length; i++) {
        var r = darks[i].getBoundingClientRect();
        if (r.top <= y && r.bottom >= y) { dark = true; break; }
      }
      if (solid !== lastSolid) { nav.classList.toggle('is-solid', solid); lastSolid = solid; }
      if (dark !== lastDark) { nav.classList.toggle('is-dark', dark); lastDark = dark; }
    });
    document.querySelectorAll('a[href^="#"]:not([data-sub-toggle])').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var t = document.querySelector(a.getAttribute('href'));
        if (t) { e.preventDefault(); scrollToTarget(t); }
      });
    });
  }

  /* ---------- 按容器宽度测量铺满的字标 ---------- */
  function fitText(el) {
    var parent = el.parentElement;
    function fit() {
      el.style.fontSize = '100px';
      var cs = getComputedStyle(parent);
      var avail = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var nat = el.offsetWidth;
      if (nat > 0) el.style.fontSize = (100 * avail / nat) + 'px';
    }
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(parent);
  }

  window.Site = { clamp: clamp, lerp: lerp, range: range, smoothstep: smoothstep, easeOutCubic: easeOutCubic,
    drive: drive, onFrame: onFrame, reduced: reduced, scrollToTarget: scrollToTarget, fitText: fitText };

  document.addEventListener('DOMContentLoaded', function () {
    start();
    watchReveals();
    navBehaviour();
    document.querySelectorAll('[data-fit]').forEach(fitText);
    var y = document.querySelector('[data-year]');
    if (y) y.textContent = new Date().getFullYear();
  });
})();

/* 下拉栏目（车规芯片、下载）：点击只展开/收起菜单，不跳转 */
(function () {
  var toggles = document.querySelectorAll('[data-sub-toggle]');
  function closeAll(except) {
    toggles.forEach(function (t) {
      if (t === except) return;
      t.parentNode.classList.remove('is-open'); t.setAttribute('aria-expanded', 'false');
    });
  }
  toggles.forEach(function (t) {
    t.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var open = !t.parentNode.classList.contains('is-open');
      closeAll(t);
      t.parentNode.classList.toggle('is-open', open); t.setAttribute('aria-expanded', String(open));
      if (!open) t.blur();
    });
  });
  document.addEventListener('click', function () { closeAll(null); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(null); });
})();

/* 联系表单：把填写内容组装成邮件，交给本机邮件程序发送 */
(function () {
  var f = document.querySelector('form[data-mailto]');
  if (!f) return;
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = function (n) { var el = f.elements[n]; return el ? el.value.trim() : ''; };
    var lab = function (n) { var el = f.elements[n]; var s = el && el.closest('label') && el.closest('label').querySelector('span'); return s ? s.textContent : n; };
    var body = ['name', 'org', 'contact', 'topic', 'msg'].map(function (n) { return lab(n) + '：' + v(n); }).join('\n');
    var subject = (document.documentElement.lang.indexOf('zh') === 0 ? '官网咨询 - ' : 'Website enquiry - ') + v('topic') + ' - ' + v('org');
    window.location.href = 'mailto:' + f.getAttribute('data-mailto') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    f.querySelector('.form-msg').hidden = false;
  });
})();
