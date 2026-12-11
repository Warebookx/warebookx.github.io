function pixelFx(o) {
  var wrap = o.wrap, cv = o.cv;
  if (!wrap || !cv) return;
  var ctx = cv.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLORS = ['#3ddc84', '#2f7bff', '#8a5cf6', '#e8262a', '#ff8a1f'];
  var GAP = 2;
  var cell, cols, rows, w, h, dpr, lv, ci, keep, blocked;
  var raf = 0, last = 0, visible = true;
  var ptr = { cx: null, cy: null };
  var t0 = 0, fase = 0, fijos = [];
  var prev = [null, null, null];
  var agents = [
    { a: 0.00031, b: 0.00047, p: 0.0, q: 1.3 },
    { a: 0.00023, b: 0.00039, p: 2.1, q: 0.4 },
    { a: 0.00041, b: 0.00027, p: 4.0, q: 2.6 }
  ];

  function colorAt(x) { return Math.min(4, Math.floor(x / cols * 5)); }
  function light(x, y, c, amt) {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return;
    var i = y * cols + x;
    if (blocked[i]) return;
    if (amt >= lv[i]) { lv[i] = amt; ci[i] = c; }
  }
  function line(x0, y0, x1, y1, amt) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (var s = 0; s <= n; s++) {
      var x = Math.round(x0 + (x1 - x0) * s / n);
      var y = Math.round(y0 + (y1 - y0) * s / n);
      light(x, y, colorAt(x), amt);
    }
  }
  function rowAt(k) { return Math.round((o.yMin + k * (o.yMax - o.yMin)) * (rows - 1)); }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function recolocar() {
    var k, n = o.fijosN || 12, intentos = 0;
    for (k = 0; k < fijos.length; k++) keep[fijos[k]] = 0;
    fijos = [];
    while (fijos.length < n && intentos++ < 300) {
      var x = Math.floor(Math.random() * cols), y = rowAt(Math.random());
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      var i = y * cols + x;
      if (blocked[i] || keep[i]) continue;
      lv[i] = 0.75; ci[i] = colorAt(x); keep[i] = 1; fijos.push(i);
    }
  }

  function setup() {
    w = cv.clientWidth; h = cv.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cell = w < 480 ? o.cellSmall : o.cellBig;
    cols = Math.ceil(w / cell); rows = Math.ceil(h / cell);
    lv = new Float32Array(cols * rows);
    ci = new Uint8Array(cols * rows);
    keep = new Uint8Array(cols * rows);
    blocked = new Uint8Array(cols * rows);
    fase = -1; fijos = [];
    prev = [null, null, null];
    /* zonas con letras: ninguna luz se enciende debajo */
    var cr = cv.getBoundingClientRect();
    var els = wrap.querySelectorAll(o.avoid);
    for (var e = 0; e < els.length; e++) {
      var r = els[e].getBoundingClientRect();
      if (!r.width || !r.height) continue;
      var x0 = Math.max(0, Math.floor((r.left - cr.left - 4) / cell));
      var x1 = Math.min(cols - 1, Math.floor((r.right - cr.left + 4) / cell));
      var y0 = Math.max(0, Math.floor((r.top - cr.top - 4) / cell));
      var y1 = Math.min(rows - 1, Math.floor((r.bottom - cr.top + 4) / cell));
      for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) blocked[yy * cols + xx] = 1;
    }
    if (reduce) {
      for (var k = 0; k < 18; k++) {
        var x = Math.floor(Math.random() * cols);
        var y = rowAt(Math.random());
        light(x, y, colorAt(x), 0.75);
        if (y >= 0 && y < rows && lv[y * cols + x] > 0) keep[y * cols + x] = 1;
      }
    }
    kick();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var s = cell - GAP, i, x, y;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) ctx.rect(x * cell, y * cell, s, s);
    ctx.fill();
    for (i = 0; i < lv.length; i++) {
      var a = lv[i];
      if (a <= 0) continue;
      x = i % cols; y = (i / cols) | 0;
      ctx.globalAlpha = a * o.max;
      ctx.fillStyle = COLORS[ci[i]];
      ctx.fillRect(x * cell, y * cell, s, s);
    }
    ctx.globalAlpha = 1;
  }

  function frame(t) {
    raf = 0;
    if (!lv) return;
    var dt = Math.min(t - last, 64); last = t;
    var f = Math.exp(-dt / 320), lit = false, i;
    for (i = 0; i < lv.length; i++) {
      if (keep[i] || lv[i] <= 0) continue;
      lv[i] *= f;
      if (lv[i] < 0.03) lv[i] = 0; else lit = true;
    }
    if (!reduce) {
      if (o.fijar) {
        if (!t0) t0 = t;
        var f2 = Math.floor((t - t0) / o.fijar);
        if (f2 !== fase) { fase = f2; if (fase >= 1) recolocar(); }
      }
      if (o.agents) {
        for (var g = 0; g < agents.length; g++) {
          var A = agents[g];
          var x = Math.round((Math.sin(t * A.a + A.p) * 0.5 + 0.5) * (cols - 1));
          var y = rowAt(Math.sin(t * A.b + A.q) * 0.5 + 0.5);
          if (prev[g]) line(prev[g][0], prev[g][1], x, y, 0.9); else light(x, y, colorAt(x), 0.9);
          prev[g] = [x, y];
        }
      }
      if (o.sparkles && (!o.fijar || fase < 1) && Math.random() < dt * 0.012) {
        light(Math.floor(Math.random() * cols), rowAt(Math.random()), Math.floor(Math.random() * 5), 0.8);
      }
    }
    draw();
    if ((!reduce && visible) || lit) raf = requestAnimationFrame(frame);
  }

  wrap.addEventListener('pointermove', function (e) {
    if (!lv) return;
    var r = cv.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    if (y >= 0 && y < r.height) {
      var cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      if (ptr.cx !== null) line(ptr.cx, ptr.cy, cx, cy, 1); else light(cx, cy, colorAt(cx), 1);
      ptr.cx = cx; ptr.cy = cy;
    } else { ptr.cx = null; }
    kick();
  });
  wrap.addEventListener('pointerleave', function () { ptr.cx = null; });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      visible = en[0].isIntersecting;
      if (visible) { last = performance.now(); kick(); }
    }).observe(wrap);
  }
  if ('ResizeObserver' in window) new ResizeObserver(setup).observe(cv);
  else window.addEventListener('resize', setup);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(setup);
  setup();
}

/* Barra de arriba: solo las luces tipo estrellas */
pixelFx({
  wrap: document.querySelector('nav'),
  cv: document.getElementById('px-nav'),
  avoid: '.logo, ul a',
  cellBig: 12, cellSmall: 10, max: 0.65, yMin: 0.1, yMax: 1,
  agents: false, sparkles: true, fijar: 30000, fijosN: 14
});

/* Pie de página: solo las luces que van de lado a lado */
pixelFx({
  wrap: document.querySelector('footer'),
  cv: document.getElementById('px-foot'),
  avoid: '.foot-row > *',
  cellBig: 16, cellSmall: 12, max: 0.9, yMin: 0, yMax: 1,
  agents: true, sparkles: false
});

/* Logo sobre la línea de colores: sigue al ratón y toma su color */
function rider(nav) {
  var el = nav && nav.querySelector('.nav-rider');
  if (!el) return;
  var mono = el.querySelector('.mono');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STOPS = [[61, 220, 132], [47, 123, 255], [138, 92, 246], [232, 38, 42], [255, 138, 31]];
  var x = 0, tx = 0, s = 0, ts = 0, raf = 0;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lineColor(u) {
    u = clamp(u, 0, 1) * 4;
    var i = Math.min(3, Math.floor(u)), f = u - i;
    return STOPS[i].map(function (c, k) { return Math.round(c + (STOPS[i + 1][k] - c) * f); });
  }
  function shade(c, f) {
    return f <= 1 ? c.map(function (v) { return Math.round(v * f); })
                  : c.map(function (v) { return Math.round(v + (255 - v) * (f - 1)); });
  }
  function rgb(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
  function apply() {
    var w = nav.clientWidth || 1;
    var c = lineColor(0.5 + x / w);
    el.style.setProperty('--lx', x.toFixed(1) + 'px');
    el.style.setProperty('--c0', rgb(c));
    el.style.setProperty('--c1', rgb(shade(c, 0.72)));
    el.style.setProperty('--c2', rgb(shade(c, 1.35)));
    el.style.setProperty('--c3', rgb(shade(c, 0.9)));
    el.style.setProperty('--c4', rgb(shade(c, 0.55)));
    el.style.setProperty('--glow', 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (0.4 * s).toFixed(2) + ')');
    mono.style.opacity = s.toFixed(3);
  }
  function step() {
    raf = 0;
    if (reduce) { x = tx; s = ts; } else { x += (tx - x) * 0.14; s += (ts - s) * 0.14; }
    apply();
    if (!reduce && (Math.abs(tx - x) > 0.3 || Math.abs(ts - s) > 0.01)) raf = requestAnimationFrame(step);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(step); }

  nav.addEventListener('pointermove', function (e) {
    var r = nav.getBoundingClientRect(), w = r.width;
    tx = clamp(e.clientX - r.left - w / 2, -(w / 2 - 30), w / 2 - 30);
    var d = Math.abs(tx) / (w / 2);
    var k = clamp((d - 0.12) / 0.58, 0, 1);
    ts = k * k * (3 - 2 * k);
    kick();
  });
  nav.addEventListener('pointerleave', function () { tx = 0; ts = 0; kick(); });
  apply();
}
rider(document.querySelector('nav'));
