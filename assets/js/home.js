/* 首页的滚动时刻。每个舞台的节拍都写成进度窗口，改一个窗口就知道哪一拍动了。 */
(function () {
  'use strict';
  var S = window.Site;
  var range = S.range, clamp = S.clamp, lerp = S.lerp, ease = S.easeOutCubic, sm = S.smoothstep;

  /* 关键帧插值：[p, ...values]，相邻两帧之间用 smoothstep，数值相同即为“停顿” */
  function keyframes(list) {
    return function (p) {
      if (p <= list[0][0]) return list[0].slice(1);
      for (var i = 0; i < list.length - 1; i++) {
        var a = list[i], b = list[i + 1];
        if (p <= b[0]) {
          var t = sm(range(p, a[0], b[0]));
          var out = [];
          for (var k = 1; k < a.length; k++) out.push(lerp(a[k], b[k], t));
          return out;
        }
      }
      return list[list.length - 1].slice(1);
    };
  }

  /* =========================================================
     01 · 一体机镜头推进（真实照片上的虚拟镜头，canvas 绘制）
     ========================================================= */
  (function film() {
    var stage = document.getElementById('lab-film');
    if (!stage) return;
    var canvas = stage.querySelector('canvas');
    var ctx = canvas.getContext('2d');
    var hero = stage.querySelector('.film__hero');
    var cards = Array.prototype.slice.call(stage.querySelectorAll('.film__card'));
    var hudX = stage.querySelector('[data-hud="x"]');
    var hudY = stage.querySelector('[data-hud="y"]');
    var hudZ = stage.querySelector('[data-hud="z"]');
    var hudBeat = stage.querySelector('[data-hud="beat"]');
    var bar = stage.querySelector('.film__bar > span');
    var img = new Image();
    img.decoding = 'async';
    img.src = canvas.getAttribute('data-src');

    // 镜头：[进度, 焦点x, 焦点y(相对照片), 可见高度占照片比例]
    // 0.00–0.08  全景停留，首屏文案离场
    // 0.08–0.22  推近中部 EDU-EV 扩展板        0.22–0.34 停：卡片 01
    // 0.34–0.48  横移到左侧机械臂              0.48–0.60 停：卡片 02
    // 0.60–0.74  上移到顶部 O1 控制器与双摄像头  0.74–0.86 停：卡片 03
    // 0.86–1.00  拉回全景
    var CAM = keyframes([
      [0.00, 0.50, 0.50, 1.00],
      [0.08, 0.50, 0.50, 1.00],
      [0.22, 0.53, 0.625, 0.24],
      [0.34, 0.53, 0.625, 0.24],
      [0.48, 0.21, 0.72, 0.44],
      [0.60, 0.21, 0.72, 0.44],
      [0.74, 0.52, 0.50, 0.25],
      [0.86, 0.52, 0.50, 0.25],
      [1.00, 0.50, 0.53, 0.98]
    ]);
    // 主体在屏幕上的位置：卡片在右侧时主体偏左
    var CARD_WIN = [[0.21, 0.35], [0.47, 0.61], [0.73, 0.87]];
    var BEATS = ['WIDE · 整机', 'EDU-EV · 扩展板', 'ARM · 机械臂', 'O1 · 控制器'];
    var PAPER = '#efebe4';
    var lastP = 0, lastBeat = -1;
    document.addEventListener('langchange', function () { lastBeat = -1; });

    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
    }
    function paint(p) {
      var W = canvas.width, H = canvas.height;
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, W, H);
      if (!img.complete || !img.naturalWidth) return;
      var cam = CAM(p);
      var portrait = W / H < 0.8;
      var iw = img.naturalWidth, ih = img.naturalHeight;
      // 全景时整机高度约占屏幕 92%（竖屏时以宽度为准）
      var s = (H * 0.92) / (ih * cam[2]);
      if (portrait) s = Math.max(s, 0);
      // 主体在屏幕上的目标位置：桌面端首屏偏右，停顿时偏左；手机端始终居中偏上
      var heroOut = range(p, 0.02, 0.1);
      var sx, sy;
      if (portrait) { sx = 0.5; sy = lerp(0.62, 0.36, range(p, 0.04, 0.16)) ; if (p > 0.88) sy = lerp(0.36, 0.5, range(p, 0.88, 1)); }
      else {
        sx = lerp(0.71, 0.5, heroOut);
        for (var i = 0; i < CARD_WIN.length; i++) {
          var w = CARD_WIN[i];
          var k = sm(range(p, w[0], w[0] + 0.05)) * (1 - sm(range(p, w[1] - 0.05, w[1])));
          sx = lerp(sx, 0.34, k);
        }
        sy = 0.5;
      }
      if (portrait) s = (H * 0.62) / (ih * cam[2]);
      var dw = iw * s, dh = ih * s;
      var dx = sx * W - cam[0] * dw;
      var dy = sy * H - cam[1] * dh;
      ctx.drawImage(img, dx, dy, dw, dh);
      // 照片边缘羽化进纸白底色
      var f = Math.min(dw, dh) * 0.12;
      edge(dx, dy, dw, f, 'down');
      edge(dx, dy + dh - f, dw, f, 'up');
      edgeV(dx, dy, f, dh, 'right');
      edgeV(dx + dw - f, dy, f, dh, 'left');
      return cam;
    }
    function edge(x, y, w, h, dir) {
      var g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(dir === 'down' ? 0 : 1, PAPER);
      g.addColorStop(dir === 'down' ? 1 : 0, 'rgba(239,235,228,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    }
    function edgeV(x, y, w, h, dir) {
      var g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(dir === 'right' ? 0 : 1, PAPER);
      g.addColorStop(dir === 'right' ? 1 : 0, 'rgba(239,235,228,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    }
    function render(p) {
      lastP = p;
      var cam = paint(p);
      // 首屏文案
      var out = range(p, 0.015, 0.075);
      hero.style.opacity = String(1 - out);
      hero.style.transform = 'translate3d(0,' + (-out * 6) + 'vh,0)';
      hero.style.visibility = out >= 1 ? 'hidden' : 'visible';
      // 卡片落在停顿上
      cards.forEach(function (c, i) {
        var w = CARD_WIN[i];
        var tin = ease(range(p, w[0] + 0.01, w[0] + 0.05));
        var tout = range(p, w[1] - 0.04, w[1]);
        var v = tin * (1 - tout);
        c.style.opacity = String(v);
        c.style.transform = 'translate3d(' + ((1 - tin) * 40) + 'px,' + (tout * -30) + 'px,0)';
        c.style.visibility = v <= 0.001 ? 'hidden' : 'visible';
      });
      if (cam) {
        hudX.textContent = cam[0].toFixed(3);
        hudY.textContent = cam[1].toFixed(3);
        hudZ.textContent = (1 / cam[2]).toFixed(2) + 'x';
      }
      var beat = p < 0.15 || p > 0.93 ? 0 : p < 0.41 ? 1 : p < 0.67 ? 2 : 3;
      if (beat !== lastBeat) { lastBeat = beat; hudBeat.textContent = T(BEATS[beat]); }
      bar.style.transform = 'scaleX(' + p + ')';
    }
    size();
    img.onload = function () { paint(lastP); };
    if ('ResizeObserver' in window) new ResizeObserver(function () { size(); render(lastP); }).observe(canvas);
    S.drive(stage, render);
    render(0);
  })();

  /* =========================================================
     教育的四次变革：每个时代占一段进度，交叉淡入；“谁能学到”随之变长
     ========================================================= */
  (function eras() {
    var stage = document.getElementById('eras');
    if (!stage) return;
    var items = Array.prototype.slice.call(stage.querySelectorAll('.era'));
    var rail = Array.prototype.slice.call(stage.querySelectorAll('.eras__rail li'));
    var bar = stage.querySelector('.eras__bar > span');
    var who = stage.querySelector('.eras__who');
    // 0.04–0.94 四个时代各占约 0.225；每段开头 0.05 淡入，末尾 0.05 淡出（最后一段不淡出）
    var WHO = ['少数拜师的人', '读得到书的人', '连上网络的人', '每一个人'];
    var REACH = [0.08, 0.3, 0.62, 1];
    var current = -1; document.addEventListener('langchange', function () { current = -1; });
    S.drive(stage, function (p) {
      var u = range(p, 0.04, 0.94) * items.length;
      var i = clamp(Math.floor(u), 0, items.length - 1);
      items.forEach(function (el, n) {
        var local = u - n;
        var vin = n === 0 ? 1 : ease(range(local, 0, 0.22));
        var vout = n === items.length - 1 ? 0 : range(local, 0.78, 1);
        var v = local < 0 ? 0 : local > 1 && n < items.length - 1 ? 0 : vin * (1 - vout);
        el.style.opacity = String(v);
        el.style.visibility = v <= 0.001 ? 'hidden' : 'visible';
        el.style.transform = 'translate3d(0,' + ((1 - vin) * 30 - vout * 30) + 'px,0)';
      });
      rail.forEach(function (li, n) { li.style.setProperty('--k', clamp(u - n).toFixed(3)); });
      var prev = REACH[Math.max(0, i - 1)];
      var k = i === 0 ? 1 : ease(range(u - i, 0, 0.4));
      bar.style.transform = 'scaleX(' + lerp(prev, REACH[i], k).toFixed(3) + ')';
      if (i !== current) {
        current = i;
        who.textContent = T(WHO[i]);
        rail.forEach(function (li, n) { li.classList.toggle('is-on', n === i); });
      }
    });
  })();

  /* =========================================================
     课程横向卷轴
     ========================================================= */
  document.querySelectorAll('[data-reel]').forEach(function (stage) {
    var track = stage.querySelector('.reel__track');
    var cards = Array.prototype.slice.call(stage.querySelectorAll('.reel__card'));
    var bar = stage.querySelector('.reel__bar > span');
    var now = stage.querySelector('.reel__now');
    var FOCUS = innerWidth < 768 ? 0.5 : 0.62;
    S.drive(stage, function (p) {
      var vw = innerWidth;
      var k = range(p, 0.05, 0.95);
      var travel = Math.max(0, track.offsetLeft + track.scrollWidth - vw * 0.94);
      track.style.transform = 'translate3d(' + (-k * travel) + 'px,0,0)';
      var rects = cards.map(function (c) { return c.getBoundingClientRect(); });
      var best = 1e9, nearest = 0;
      rects.forEach(function (r, i) {
        var off = (r.left + r.width / 2 - vw * FOCUS) / vw;
        var a = clamp(Math.abs(off) * 1.6);
        cards[i].style.opacity = String(1 - a * 0.5);
        cards[i].style.transform = 'scale(' + (1 - a * 0.06) + ')';
        if (Math.abs(off) < best) { best = Math.abs(off); nearest = i; }
      });
      bar.style.transform = 'scaleX(' + k + ')';
      now.textContent = String(nearest + 1).padStart(2, '0');
    });
  });

  /* =========================================================
     02 开篇：不安全 → AI 分析 → 已防护
     ========================================================= */
  (function secure() {
    var stage = document.getElementById('secure');
    if (!stage) return;
    var q = function (s) { return stage.querySelector(s); };
    var qa = function (s) { return Array.prototype.slice.call(stage.querySelectorAll(s)); };
    var leak = q('.sec__leak'), probe = q('.sec__probe'), mark = q('.sec__q');
    var bot = q('.sec__bot'), wave = q('.sec__wave'), hit = q('.sec__hit');
    var shield = q('.sec__shield'), check = q('.sec__check'), attacker = q('.sec__attacker');
    var chip = q('.sec__chip'), shards = qa('.shard'), pins = q('.sec__pins'), boom = q('.sec__boom');
    var label = q('.sec__chip-label'), treasure = q('.sec__treasure'), loots = qa('.loot'), sack = q('.sec__sack');
    var title = q('.sec__step-title'), body = q('.sec__step-body'), status = q('.sec__status-text');
    var ticks = qa('.sec__ticks span');
    var STEPS = [
      ['状态：已防护', '今天的防线', '芯片加了防护，有人守着，看上去万无一失。'],
      ['状态：AI 攻击中', '对手带着 AI 来了', 'AI 让侧信道分析的门槛骤降：采集、对齐、定位泄漏，过去要专家花几周，现在 AI 帮着几小时就能完成。防护罩被一点点拆开。'],
      ['状态：已失守', '芯片被攻破', '芯片被炸开，密钥和数据被一并带走。只有同样掌握 AI，提前找出泄漏、加固设计，才能守住安全边界。']
    ];
    var FLY = [[-80, -70, -40], [80, -70, 40], [-80, 60, 30], [80, 60, -30]];
    var LOOT = [[290, 6], [250, 2], [282, 36]];
    // 0.00–0.12  安全：防护罩完整、打勾，守护者在旁
    // 0.12–0.24  攻击者带着 AI 伙伴从右侧走来
    // 0.24–0.44  探头贴近，比特泄露，AI 绘出波形并圈出泄漏点
    // 0.44–0.52  防护罩被拆开，勾消失
    // 0.52–0.57  芯片抖动；0.57–0.62 炸开、闪光
    // 0.63–0.80  闪光过后金币和密钥出现，飞进攻击者的钱袋
    // 0.80–0.92  攻击者扛着钱袋离开；守护者头上冒出感叹号
    var current = -1; document.addEventListener('langchange', function () { current = -1; });
    S.drive(stage, function (p) {
      var arrive = ease(range(p, 0.12, 0.24));
      var run = ease(range(p, 0.8, 0.92));
      attacker.style.opacity = String(arrive);
      attacker.style.transform = 'translate3d(' + ((1 - arrive) * 160 + run * 150) + 'px,0,0)';
      bot.style.opacity = String(arrive);
      bot.style.transform = 'translate3d(' + ((1 - arrive) * 160 + run * 150) + 'px,0,0)';
      var probing = ease(range(p, 0.24, 0.3)) * (1 - run);
      probe.style.opacity = String(probing);
      wave.style.strokeDashoffset = String(1 - ease(range(p, 0.28, 0.42)));
      wave.style.opacity = String(1 - range(p, 0.8, 0.86));
      hit.style.opacity = String(ease(range(p, 0.4, 0.44)) * (1 - range(p, 0.6, 0.66)));
      var broken = ease(range(p, 0.44, 0.52));
      shield.style.strokeDashoffset = String(broken);
      shield.style.opacity = String(1 - broken * 0.6);
      check.style.opacity = String(1 - ease(range(p, 0.44, 0.48)));
      leak.style.opacity = String(ease(range(p, 0.28, 0.32)) * (1 - range(p, 0.56, 0.6)));
      var shake = range(p, 0.52, 0.57) * (1 - range(p, 0.57, 0.58));
      chip.style.transform = 'translate3d(' + (shake ? Math.sin(p * 900) * 6 * shake : 0).toFixed(2) + 'px,0,0)';
      var blow = ease(range(p, 0.57, 0.62));
      shards.forEach(function (sh, i) {
        var f = FLY[i];
        sh.style.transform = 'translate(' + (f[0] * blow) + 'px,' + (f[1] * blow) + 'px) rotate(' + (f[2] * blow) + 'deg)';
        sh.style.opacity = String(1 - 0.5 * blow);
      });
      pins.style.opacity = String(1 - blow);
      label.style.opacity = String(1 - blow);
      var flash = range(p, 0.57, 0.59) * (1 - range(p, 0.59, 0.63));
      boom.style.opacity = String(flash * 0.95);
      boom.style.transform = 'scale(' + (0.4 + flash * 1) + ')';
      // 闪光结束后财宝才显现
      treasure.style.opacity = String(ease(range(p, 0.62, 0.65)));
      var grab = range(p, 0.66, 0.8);
      loots.forEach(function (l, i) {
        var k = ease(clamp(grab * 1.4 - i * 0.2));
        var arc = Math.sin(k * Math.PI) * -80;
        l.style.transform = 'translate(' + (LOOT[i][0] * k) + 'px,' + (LOOT[i][1] * k + arc) + 'px) scale(' + (1 - 0.45 * k) + ')';
        l.style.opacity = String(k > 0.92 ? Math.max(0, 1 - (k - 0.92) * 12) : 1);
      });
      sack.style.opacity = String(ease(range(p, 0.64, 0.68)));
      mark.style.opacity = String(ease(range(p, 0.62, 0.68)));
      var i = p < 0.2 ? 0 : p < 0.56 ? 1 : 2;
      if (i !== current) {
        current = i;
        stage.setAttribute('data-sec', ['safe', 'attack', 'lost'][i]);
        status.textContent = T(STEPS[i][0]);
        title.textContent = T(STEPS[i][1]);
        body.textContent = T(STEPS[i][2]);
        ticks.forEach(function (t, n) { t.classList.toggle('is-on', n <= i); });
      }
    });
  })();

  /* =========================================================
     02 · 进入实验室：纸白 → 墨色，S1 转正放大，标注依次出现
     ========================================================= */
  (function lab() {
    var stage = document.getElementById('enter-lab');
    if (!stage) return;
    var pin = stage.querySelector('.stage__pin');
    var board = stage.querySelector('.lab__board');
    var title = stage.querySelector('.lab__title');
    var intro = stage.querySelector('.lab__intro');
    var callouts = Array.prototype.slice.call(stage.querySelectorAll('.callout'));
    var nums = Array.prototype.slice.call(stage.querySelectorAll('[data-count]'));
    // 0.00–0.22  底色由纸白过渡到墨色，章节标题淡入
    // 0.10–0.45  S1 板卡从倾斜转正、放大
    // 0.40–0.85  四处标注依次出现
    // 0.40–0.80  读数计数
    var paper = [7, 8, 11], ink = [7, 8, 11];
    S.drive(stage, function (p) {
      var t = sm(range(p, 0, 0.22));
      var c = paper.map(function (v, i) { return Math.round(lerp(v, ink[i], t)); });
      pin.style.backgroundColor = 'rgb(' + c.join(',') + ')';
      pin.style.color = '#ece9e3';
      intro.style.opacity = String(1 - range(p, 0.28, 0.38));
      title.style.opacity = String(ease(range(p, 0.3, 0.42)));
      title.style.transform = 'translate3d(0,' + ((1 - ease(range(p, 0.3, 0.42))) * 20) + 'px,0)';
      var b = ease(range(p, 0.1, 0.45));
      board.style.transform = 'translate3d(0,' + lerp(12, 0, b) + 'vh,0) rotate(' + lerp(-10, 0, b) + 'deg) scale(' + lerp(0.7, 1, b) + ')';
      board.style.opacity = String(lerp(0.4, 1, b));
      callouts.forEach(function (el, i) {
        var a = ease(range(p, 0.42 + i * 0.1, 0.5 + i * 0.1));
        el.style.opacity = String(a);
        el.style.transform = 'translate3d(0,' + ((1 - a) * 10) + 'px,0)';
      });
      var n = ease(range(p, 0.4, 0.8));
      nums.forEach(function (el) {
        var to = parseFloat(el.getAttribute('data-count'));
        el.textContent = Math.round(to * n).toLocaleString('en-US');
      });
    });
  })();

  /* =========================================================
     测试流程自绘路径
     ========================================================= */
  (function flow() {
    var stage = document.getElementById('test-flow');
    if (!stage) return;
    var legs = Array.prototype.slice.call(stage.querySelectorAll('.flow__legs path'));
    var nodes = Array.prototype.slice.call(stage.querySelectorAll('.flow__node'));
    var rider = stage.querySelector('.flow__rider');
    var stepT = stage.querySelector('.flow__step-title');
    var stepB = stage.querySelector('.flow__step-body');
    var ticks = Array.prototype.slice.call(stage.querySelectorAll('.flow__ticks span'));
    var traces = stage.querySelector('[data-hud="traces"]');
    var STEPS = JSON.parse(stage.getAttribute('data-steps'));
    var current = -1; document.addEventListener('langchange', function () { current = -1; });
    S.drive(stage, function (p) {
      var u = range(p, 0.06, 0.9) * legs.length;
      var active = clamp(Math.floor(u), 0, legs.length - 1);
      legs.forEach(function (path, i) {
        var k = ease(clamp(u - i));
        path.style.strokeDashoffset = String(1 - k);
        if (i === active) {
          var pt = path.getPointAtLength(path.getTotalLength() * k);
          rider.setAttribute('transform', 'translate(' + pt.x + ' ' + pt.y + ')');
        }
      });
      nodes.forEach(function (n, i) { n.classList.toggle('is-on', u >= i - 0.02); });
      var stepIdx = clamp(Math.floor(u + 0.02), 0, STEPS.length - 1);
      if (stepIdx !== current) {
        current = stepIdx;
        stepT.textContent = T(STEPS[stepIdx][0]);
        stepB.textContent = T(STEPS[stepIdx][1]);
        ticks.forEach(function (t, i) { t.classList.toggle('is-on', i <= stepIdx); });
      }
      traces.textContent = Math.round(ease(range(u, 2, 3.2)) * 50000).toLocaleString('en-US');
    });
  })();

  /* =========================================================
     HVABMS116：16 节电芯逐节点亮，再串成菊花链
     ========================================================= */
  (function bms() {
    var stage = document.getElementById('bms-stage');
    if (!stage) return;
    var cells = Array.prototype.slice.call(stage.querySelectorAll('.cell'));
    var chips = Array.prototype.slice.call(stage.querySelectorAll('.chain__chip'));
    var vEl = stage.querySelector('[data-hud="cells"]');
    var nEl = stage.querySelector('[data-hud="devices"]');
    var tEl = stage.querySelector('[data-hud="total"]');
    var phaseA = stage.querySelector('.bms__a');
    var phaseB = stage.querySelector('.bms__b');
    // 0.05–0.45 16 节电芯逐节测量（电压条升起）
    // 0.48–0.58 单芯片视图让位给菊花链
    // 0.58–0.92 菊花链 16 颗器件逐个接入，电芯总数累加
    var volts = [3.912, 3.905, 3.918, 3.909, 3.921, 3.902, 3.915, 3.911, 3.907, 3.919, 3.913, 3.904, 3.916, 3.91, 3.906, 3.92];
    S.drive(stage, function (p) {
      var u = range(p, 0.05, 0.45) * cells.length;
      var lit = 0;
      cells.forEach(function (c, i) {
        var k = ease(clamp(u - i));
        c.style.setProperty('--k', k.toFixed(3));
        if (k > 0.5) lit++;
      });
      vEl.textContent = String(lit).padStart(2, '0');
      var sw = sm(range(p, 0.48, 0.58));
      phaseA.style.opacity = String(1 - sw);
      phaseA.style.transform = 'scale(' + lerp(1, 0.94, sw) + ')';
      phaseB.style.opacity = String(sw);
      phaseB.style.transform = 'scale(' + lerp(1.04, 1, sw) + ')';
      phaseA.style.visibility = sw >= 1 ? 'hidden' : 'visible';
      phaseB.style.visibility = sw <= 0 ? 'hidden' : 'visible';
      var d = range(p, 0.58, 0.92) * chips.length;
      var on = 0;
      chips.forEach(function (c, i) { var k = clamp(d - i); c.style.opacity = String(0.15 + 0.85 * k); if (k > 0.5) on++; });
      nEl.textContent = String(Math.max(1, on)).padStart(2, '0');
      tEl.textContent = String(Math.max(16, on * 16));
      stage.style.setProperty('--avg', (volts.slice(0, Math.max(1, lit)).reduce(function (a, b) { return a + b; }, 0) / Math.max(1, lit)).toFixed(3));
      var avg = stage.querySelector('[data-hud="avg"]');
      if (avg) avg.textContent = lit ? (volts.slice(0, lit).reduce(function (a, b) { return a + b; }, 0) / lit).toFixed(3) + ' V' : '—';
    });
  })();

  /* =========================================================
     ASMOSH80：一路导通 → 过载限流 → 过温关断 → 自动恢复 → 开路诊断
     ========================================================= */
  (function smos() {
    var stage = document.getElementById('smos-stage');
    if (!stage) return;
    var STATES = JSON.parse(stage.getAttribute('data-states'));
    var label = stage.querySelector('.smos__state');
    var body = stage.querySelector('.smos__body');
    var idx = stage.querySelector('[data-hud="state"]');
    var iEl = stage.querySelector('[data-hud="current"]');
    var tEl = stage.querySelector('[data-hud="temp"]');
    var stEl = stage.querySelector('[data-hud="status"]');
    var ticks = Array.prototype.slice.call(stage.querySelectorAll('.smos__ticks span'));
    var current = -1; document.addEventListener('langchange', function () { current = -1; });
    S.drive(stage, function (p) {
      var u = range(p, 0.05, 0.95) * STATES.length;
      var i = clamp(Math.floor(u), 0, STATES.length - 1);
      var local = u - i;
      var s = STATES[i];
      // 电流与结温在每个状态内向目标值平滑过渡
      var prev = STATES[Math.max(0, i - 1)];
      var k = ease(clamp(local * 2));
      var amp = lerp(prev[3], s[3], k);
      var temp = lerp(prev[4], s[4], k);
      iEl.textContent = amp.toFixed(2) + ' A';
      tEl.textContent = Math.round(temp) + ' °C';
      stage.style.setProperty('--flow', s[5]);
      stage.style.setProperty('--amp', clamp(amp / 8).toFixed(3));
      stage.style.setProperty('--heat', clamp((temp - 25) / 150).toFixed(3));
      if (i !== current) {
        current = i;
        stage.setAttribute('data-state', s[0]);
        label.textContent = T(s[1]);
        body.textContent = T(s[2]);
        idx.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(STATES.length).padStart(2, '0');
        stEl.textContent = s[6];
        ticks.forEach(function (t, n) { t.classList.toggle('is-on', n <= i); });
      }
    });
  })();
})();
