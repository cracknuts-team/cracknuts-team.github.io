/* 多语言：中文简体为源文。按纯文本匹配文本块，替换为对应语言的 HTML。
   语言包 assets/i18n/<lang>.js 以 <script> 方式按需加载（file:// 下也可用）。 */
(function () {
  'use strict';
  var LANGS = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語', de: 'Deutsch', mn: 'Монгол' };
  var FMT = { BR: 1, B: 1, STRONG: 1, EM: 1, SMALL: 1 };
  var CJK = /[\u3400-\u9fff]/;
  var dict = {};
  window.I18N = window.I18N || {};
  window.T = function (s) { return (dict[s] !== undefined ? dict[s] : s); };
  var norm = function (s) { return s.replace(/\s+/g, ' ').trim(); };
  var isFmt = function (el) { return FMT[el.tagName] || (el.tagName === 'SPAN' && (el.classList.contains('serif') || el.classList.contains('ph'))); };
  var allFmt = function (el) {
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 1 && (!isFmt(c) || !allFmt(c))) return false;
    }
    return true;
  };
  // 第一次遍历时记下每个文本块的中文原文，之后切换语言都从原文出发
  var blocks = null, texts = [], attrs = [];
  function collect() {
    blocks = [];
    (function walk(el) {
      for (var c = el.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { if (CJK.test(c.nodeValue)) texts.push([c, norm(c.nodeValue), c.nodeValue]); continue; }
        if (c.nodeType !== 1) continue;
        var tag = c.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || c.classList.contains('lang')) continue;
        if (tag === 'svg') { c.querySelectorAll('text').forEach(function (t) { if (CJK.test(t.textContent)) texts.push([t.firstChild, norm(t.textContent), t.textContent]); }); continue; }
        if (allFmt(c) && CJK.test(c.textContent)) blocks.push([c, norm(c.textContent), c.innerHTML]);
        else walk(c);
      }
    })(document.body);
    document.querySelectorAll('[alt],[aria-label],[placeholder]').forEach(function (el) {
      ['alt', 'aria-label', 'placeholder'].forEach(function (a) {
        var v = el.getAttribute(a); if (v && CJK.test(v)) attrs.push([el, a, v]);
      });
    });
    attrs.push([document, 'title', document.title]);
    var d = document.querySelector('meta[name="description"]');
    if (d) attrs.push([d, 'content', d.content]);
  }
  // 译文只保留标签，把原文里同名标签的属性（href、class、style…）按顺序接回去
  function graft(html, orig) {
    if (html.indexOf('<') < 0) return html;
    var o = document.createElement('div'); o.innerHTML = orig;
    var n = document.createElement('div'); n.innerHTML = html;
    var pool = {};
    o.querySelectorAll('*').forEach(function (e) { (pool[e.tagName] = pool[e.tagName] || []).push(e); });
    n.querySelectorAll('*').forEach(function (e) {
      var src = (pool[e.tagName] || []).shift(); if (!src) return;
      for (var i = 0; i < src.attributes.length; i++) {
        var at = src.attributes[i]; if (!e.hasAttribute(at.name)) e.setAttribute(at.name, at.value);
      }
    });
    return n.innerHTML;
  }
  // 标题和属性是纯文本：把译文里的 &amp; 等实体还原
  var decode = function (s) { var d = document.createElement('textarea'); d.innerHTML = s; return d.value; };
  function apply(lang) {
    dict = (lang === 'zh-CN') ? {} : (window.I18N[lang] || {});
    if (!blocks) collect();
    blocks.forEach(function (b) {
      var t = dict[b[1]];
      b[0].innerHTML = (t !== undefined) ? graft(t, b[2]) : b[2];
    });
    texts.forEach(function (t) {
      var v = dict[t[1]];
      if (v === undefined) { t[0].nodeValue = t[2]; return; }
      var m = t[2].match(/^\s*/)[0], n = t[2].match(/\s*$/)[0];
      t[0].nodeValue = m + v + n;
    });
    attrs.forEach(function (a) {
      var v = norm(a[2]), t = dict[v] !== undefined ? decode(dict[v]) : a[2];
      if (a[0] === document) document.title = t; else a[0].setAttribute(a[1], t);
    });
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
    var cur = document.querySelector('.lang__cur'); if (cur) cur.textContent = LANGS[lang];
    document.querySelectorAll('.lang__menu button').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-lang') === lang)); });
    document.dispatchEvent(new Event('langchange'));
    window.dispatchEvent(new Event('resize'));
  }
  function load(lang, done) {
    if (lang === 'zh-CN' || window.I18N[lang]) return done();
    var s = document.createElement('script');
    s.src = 'assets/i18n/' + lang + '.js';
    s.onload = done; s.onerror = function () { console.warn('missing language pack', lang); done(); };
    document.head.appendChild(s);
  }
  function set(lang) {
    if (!LANGS[lang]) lang = 'zh-CN';
    try { localStorage.setItem('lang', lang); } catch (e) {}
    load(lang, function () { apply(lang); });
  }
  // 语言菜单
  function menu() {
    var host = document.querySelector('.nav'); if (!host) return;
    var wrap = document.createElement('div');
    wrap.className = 'lang';
    var html = '<button class="lang__btn" aria-haspopup="true" aria-expanded="false" aria-label="Language / 语言">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>' +
      '<span class="lang__cur">简体中文</span></button><ul class="lang__menu" role="menu">';
    Object.keys(LANGS).forEach(function (k) {
      html += '<li><button role="menuitemradio" data-lang="' + k + '" lang="' + k + '">' + LANGS[k] + '</button></li>';
    });
    wrap.innerHTML = html + '</ul>';
    host.appendChild(wrap);
    var btn = wrap.querySelector('.lang__btn');
    btn.addEventListener('click', function (e) { e.stopPropagation(); var o = wrap.classList.toggle('is-open'); btn.setAttribute('aria-expanded', String(o)); });
    wrap.querySelectorAll('.lang__menu button').forEach(function (b) {
      b.addEventListener('click', function () { wrap.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); set(b.getAttribute('data-lang')); });
    });
    document.addEventListener('click', function () { wrap.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); });
  }
  menu();
  var saved = 'zh-CN';
  try { saved = localStorage.getItem('lang') || 'en'; } catch (e) {}
  set(saved);
})();
