/*!
 * Seasonal pixel sky behind the quote board.
 * The sky follows the season in Maryland (Dec-Feb winter, Mar-May spring,
 * Jun-Aug summer, Sep-Nov autumn) and the site's light/dark mode.
 * It only moves while the cranes fly over, then holds still.
 * Original art drawn from code for this site.
 */
(function () {
  'use strict';
  var NS_ = {};
// Seasonal colour-cycling pixel scene (original art, drawn from code).
// Sky only, four seasons. Stars twinkle by rotating palette entries; petals / leaves / snow / fireflies are particles.
// It only moves while the cranes fly over, then holds still.
(function (global) {
  var W = 320, H = 77;
  var BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  function hash(a, b) { var h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; }
  function hex(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  // ---------- Colours ----------
  var LIGHT = {
    spring: { sky: ['#9fd3ee', '#acd9f0', '#b9dff2', '#c6e5f4', '#d2ebf6', '#dcf0f8', '#e6f4fa', '#eef8fc'],
      sun: '#fff4c2', glow: '#fdeeb0', cloud: ['#ffffff', '#e4eff5'], far: ['#b9d3c6', '#a8c5b7'], mid: ['#9fcb98', '#8cba87'],
      ground: ['#8cc06d', '#79ad5c', '#62954a'], trunk: '#6b4f3a', canopy: ['#f8cfdd', '#efa3c0', '#d9819f'],
      white: '#ffffff', pine: ['#4f8f5c', '#3f7b4d', '#2f663e'], flower: '#f7b6cc' },
    summer: { sky: ['#5aaee6', '#6bb7e9', '#7dc0ec', '#8fc9ef', '#a2d2f2', '#b4dbf4', '#c6e4f6', '#d6ecf8'],
      sun: '#fff6b8', glow: '#ffe680', cloud: ['#ffffff', '#e2eef6'], far: ['#94b9a6', '#84ab98'], mid: ['#64a562', '#549354'],
      ground: ['#56a043', '#468e37', '#36772b'], trunk: '#5e4330', canopy: ['#5fae48', '#43933a', '#2f7a2c'],
      white: '#ffffff', pine: ['#3f8a4e', '#2f7540', '#225f33'], flower: '#f5d547' },
    autumn: { sky: ['#9fc3de', '#adcbe0', '#bcd3e1', '#cbdbe1', '#d9e0de', '#e6e3d6', '#efe4cc', '#f5e2c2'],
      sun: '#ffe1b0', glow: '#f9c98a', cloud: ['#fff8ee', '#eadfd0'], far: ['#bba98e', '#aa977d'], mid: ['#bd9058', '#a87c49'],
      ground: ['#ad9d5c', '#988950', '#7d6f3f'], trunk: '#5a3f2c', canopy: ['#f4ab44', '#e0702c', '#b8461f'],
      white: '#fff4e6', pine: ['#4c7a52', '#3d6845', '#2f5538'], flower: '#d9772f' },
    winter: { sky: ['#b6c8da', '#bfcfdf', '#c8d6e3', '#d1dce7', '#dae3ec', '#e2e9f0', '#e9eef4', '#f0f3f7'],
      sun: '#fffdf2', glow: '#f1f2ea', cloud: ['#f7f9fb', '#dde4eb'], far: ['#d3dbe4', '#c2ccd7'], mid: ['#e4e9ef', '#d0d8e1'],
      ground: ['#f6f8fb', '#e4e9ef', '#cfd7e0'], trunk: '#5d4a3d', canopy: ['#000000', '#000000', '#000000'],
      white: '#ffffff', pine: ['#45705f', '#365e50', '#294b40'], flower: '#ffffff' }
  };
  var NIGHT_SKY = {
    spring: ['#0d1430', '#111a3a', '#152044', '#1a274e', '#1f2e57', '#253660', '#2b3e68', '#324670'],
    summer: ['#0a1230', '#0e183a', '#121f45', '#17264f', '#1c2e59', '#223662', '#283f6b', '#2f4874'],
    autumn: ['#0f1328', '#141932', '#1a1f3b', '#202644', '#272d4c', '#2f3453', '#383b58', '#41425c'],
    winter: ['#101a2c', '#142035', '#19263e', '#1e2d47', '#243450', '#2b3c59', '#334561', '#3b4e69']
  };
  function night(c) { return [c[0] * 0.3 + 10, c[1] * 0.34 + 14, c[2] * 0.48 + 30]; }

  function palette(season, dark, bg) {
    var S = LIGHT[season], P = [];
    for (var i = 0; i < 64; i++) P.push([0, 0, 0]);
    var sky = (dark ? NIGHT_SKY[season] : S.sky).map(hex);
    for (i = 0; i < 8; i++) P[1 + i] = sky[i];
    var f = dark ? function (h) { return night(hex(h)); } : hex;
    P[9] = dark ? hex('#eef0e2') : hex(S.sun);
    P[10] = dark ? mix(sky[1], hex('#eef0e2'), 0.25) : hex(S.glow);
    P[11] = dark ? mix(sky[2], hex(S.cloud[0]), 0.18) : hex(S.cloud[0]);
    P[12] = dark ? mix(sky[2], hex(S.cloud[1]), 0.12) : hex(S.cloud[1]);
    P[13] = f(S.far[0]); P[14] = f(S.far[1]); P[15] = f(S.mid[0]); P[16] = f(S.mid[1]);
    P[17] = f(S.ground[0]); P[18] = f(S.ground[1]); P[19] = f(S.ground[2]);
    P[20] = f(S.trunk); P[21] = f(S.canopy[0]); P[22] = f(S.canopy[1]); P[23] = f(S.canopy[2]);
    P[24] = f(S.white); P[25] = f(S.pine[0]); P[26] = f(S.pine[1]); P[27] = f(S.pine[2]);
    // meadow: grass tufts (54-61) catch a band of light that travels with the wind
    var g0 = P[17], g1 = P[18];
    var tD = season === 'winter' ? f('#d4dce6') : mix(g1, [0, 0, 0], 0.18), tL = season === 'winter' ? f('#ffffff') : mix(g0, [255, 255, 230], 0.35);
    var band = [tD, tD, tD, tD, tD, mix(tD, tL, 0.5), tL, mix(tD, tL, 0.5)];
    for (i = 0; i < 8; i++) P[54 + i] = band[i];
    P[28] = f(S.flower);
    var s0 = sky[2];
    if (dark) { P[50] = mix(s0, [255, 255, 240], 0.35); P[51] = [250, 250, 235]; P[52] = mix(s0, [255, 255, 240], 0.35); P[53] = s0; }
    else { P[50] = P[51] = P[52] = P[53] = s0; }
    // keep it quiet: blend everything a little toward the page background
    if (bg) { var b = hex(bg), k = dark ? 0.12 : 0.16; for (i = 0; i < 64; i++) P[i] = mix(P[i], b, k); }
    return P;
  }
  var CYCLES = [];   // stars stay still (no twinkle)

  // ---------- Landscape (index buffer) ----------
  var SUN = { x: 300, y: 9 };
  function build(season, dark) {
    var B = new Uint8Array(W * H), R = rng(season.length * 97 + (dark ? 7 : 0));
    function set(x, y, v) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) B[y * W + x] = v; }
    function get(x, y) { return B[y * W + x]; }
    var skyH = H;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var v = Math.min(7.99, y / skyH * 8), lo = Math.floor(v), fr = v - lo;
      B[y * W + x] = 1 + Math.min(7, lo + (fr * 16 > BAYER[y & 3][x & 3] ? 1 : 0));
    }
    // stars (only matter at night; same colour as the sky by day)
    if (dark) for (var i = 0; i < 70; i++) set(R() * W, R() * H, 50 + (i & 3));
    // sun / moon with a dithered glow
    for (y = -9; y <= 9; y++) for (x = -9; x <= 9; x++) {
      var d = Math.sqrt(x * x + y * y);
      if (d <= 4.6) set(SUN.x + x, SUN.y + y, 9);
      else if (d <= 7.5 && ((x + y) & 1) === 0) set(SUN.x + x, SUN.y + y, 10);
    }
    if (dark) for (y = -5; y <= 5; y++) for (x = -5; x <= 5; x++) {   // crescent
      if (Math.sqrt((x - 2.2) * (x - 2.2) + (y + 1.4) * (y + 1.4)) <= 3.9 && Math.sqrt(x * x + y * y) <= 4.6) set(SUN.x + x, SUN.y + y, 1 + Math.min(7, Math.floor((SUN.y + y) / skyH * 8)));
    }
    // clouds
    var clouds = season === 'winter' ? [[50, 9, 1.25], [140, 6, 1.4], [228, 11, 1.1], [92, 13, 0.8], [22, 66, 1.2], [118, 70, 1.3], [205, 65, 1.1], [278, 71, 1.2]]
      : [[58, 8, 1], [150, 5, 1.1], [232, 11, 0.9], [18, 64, 0.9], [112, 69, 1.1], [200, 66, 0.8], [284, 70, 1]];
    clouds.forEach(function (c) {
      var parts = [[0, 0, 5], [5, -2, 4], [10, 0, 4.5], [-5, 1, 3.5], [14, 1.5, 3]];
      parts.forEach(function (p) {
        var r = p[2] * c[2];
        for (var yy = -r; yy <= r; yy++) for (var xx = -r * 1.6; xx <= r * 1.6; xx++) {
          if ((xx * xx) / (2.56 * r * r) + (yy * yy) / (r * r) <= 1) set(c[0] + p[0] * c[2] + xx, c[1] + p[1] + yy, yy > r * 0.15 ? 12 : 11);
        }
      });
    });
    return B;
  }

  // ---------- Particles ----------
  function makeParticles(season, dark, seed) {
    var R = rng(seed || 11), out = [];
    // at night only summer has anything moving (fireflies); no petals, leaves or snow
    var n = { spring: dark ? 0 : 16, summer: 14, autumn: dark ? 0 : 18, winter: dark ? 0 : 60 }[season];
    for (var i = 0; i < n; i++) {
      var p = { x: R() * W, y: 4 + R() * (H - 8), ph: R() * 6.28, sp: 0.5 + R() * 0.8, big: R() < 0.3, c: Math.floor(R() * 3) };
      if (season === 'summer') { p.hx = R() * W; p.hy = 6 + R() * (H - 10); p.a = R() * 6.28; p.turn = (R() - 0.5) * 2; }
      out.push(p);
    }
    return out;
  }
  function stepParticles(ps, season, dt, dark) {
    ps.forEach(function (p) {
      p.ph += dt * 0.0016 * p.sp;
      if (season === 'winter') { p.y += dt * 0.006 * p.sp; p.x += Math.sin(p.ph) * 0.03 + dt * 0.0012; }
      else if (season === 'spring') { p.x += dt * 0.009 * p.sp; p.y += dt * 0.004 * p.sp + Math.sin(p.ph * 2) * 0.05; }
      else if (season === 'autumn') { p.x += dt * 0.006 * p.sp + Math.sin(p.ph) * 0.12; p.y += dt * 0.005 * p.sp; }
      else if (dark) {
        // fireflies: each wanders on its own curving path, drifting across the sky
        p.a += (Math.sin(p.ph * 1.3) * 0.9 + p.turn * 0.4) * dt * 0.0012;
        p.x += Math.cos(p.a) * dt * 0.011 * p.sp; p.y += Math.sin(p.a) * dt * 0.006 * p.sp;
        if (p.y < 2) { p.y = 2; p.a = -p.a; } if (p.y > H - 3) { p.y = H - 3; p.a = -p.a; }
      }
      else { p.hx += dt * 0.003 * p.sp; if (p.hx > W) p.hx -= W; p.x = p.hx + Math.sin(p.ph * 0.7) * 5; p.y = p.hy + Math.sin(p.ph * 0.5 + 1) * 3; }
      if (p.y > H) { p.y -= H + 2; } if (p.x > W) p.x -= W; if (p.x < 0) p.x += W;
    });
  }
  var PCOL = {
    spring: [[248, 205, 220], [253, 230, 238], [240, 180, 202]],
    autumn: [[232, 124, 48], [198, 80, 32], [242, 168, 66]],
    winter: [[255, 255, 255], [240, 245, 252], [226, 234, 244]]
  };

  // ---------- Renderer ----------
  function Scene(canvas, opts) {
    canvas.width = W; canvas.height = H;
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.img = this.ctx.createImageData(W, H);
    this.opts = {}; this.set(opts || {});
  }
  var cache = {};
  Scene.prototype.set = function (o) {
    var changed = false;
    for (var k in o) if (this.opts[k] !== o[k]) { this.opts[k] = o[k]; changed = true; }
    if (!changed && this.buf) return;
    var key = this.opts.season + (this.opts.dark ? 'D' : 'L');
    this.buf = cache[key] || (cache[key] = build(this.opts.season, this.opts.dark));
    this.pal = palette(this.opts.season, this.opts.dark, this.opts.bg);
    this.parts = makeParticles(this.opts.season, this.opts.dark, this.opts.seed);
  };
  Scene.prototype.draw = function (now, dt, active) {
    var P = this.pal, L = P.slice(), still = this.opts.still || !active;
    if (!still) this.clock = (this.clock || 0) + (dt || 0);
    now = this.clock || 0;
    CYCLES.forEach(function (c) {
      var sh = still ? 0 : Math.floor(now / c.ms) % c.n;
      for (var i = 0; i < c.n; i++) L[c.a + i] = P[c.a + ((i + sh) % c.n)];
    });
    var d = this.img.data, B = this.buf;
    for (var i = 0, j = 0; i < B.length; i++, j += 4) { var c = L[B[i]]; d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255; }
    var season = this.opts.season, dark = this.opts.dark;
    if (!still && dt) stepParticles(this.parts, season, Math.min(dt, 100), dark);
    var put = function (x, y, col, a) {
      x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return;
      var k = (y * W + x) * 4; d[k] += (col[0] - d[k]) * a; d[k + 1] += (col[1] - d[k + 1]) * a; d[k + 2] += (col[2] - d[k + 2]) * a;
    };
    this.parts.forEach(function (p, i) {
      if (season === 'summer' && !dark) { put(p.x, p.y, [255, 252, 225], 0.85); return; }
      if (season === 'summer') {
        var a = 0.7 + 0.3 * Math.sin(p.ph * 1.6 + i);
        put(p.x, p.y, [238, 255, 150], a);
        put(p.x - 1, p.y, [200, 240, 110], a * 0.22); put(p.x + 1, p.y, [200, 240, 110], a * 0.22);
        put(p.x, p.y - 1, [200, 240, 110], a * 0.22); put(p.x, p.y + 1, [200, 240, 110], a * 0.22);
        return;
      }
      var col = PCOL[season][p.c], alpha = dark ? 0.7 : 0.92;
      put(p.x, p.y, col, alpha);
      if (p.big) put(p.x + (season === 'winter' ? 0 : 1), p.y + (season === 'winter' ? 1 : 0), col, alpha * (season === 'autumn' && Math.sin(p.ph * 3) > 0 ? 0.4 : 0.85));
    });
    this.ctx.putImageData(this.img, 0, 0);
  };
  function seasonFor(date) {
    var m;
    try { m = Number(new Intl.DateTimeFormat('en-US', { month: 'numeric', timeZone: 'America/New_York' }).format(date)); }
    catch (e) { m = date.getMonth() + 1; }
    return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
  }
  global.Seasons = { Scene: Scene, W: W, H: H, seasonFor: seasonFor };
})(NS_);

  // ---------- Page controller ----------
  function start() {
    var board = document.querySelector('.flipboard');
    var section = board ? board.closest('.home-section') : document.getElementById('demo');
    if (!section) return;                                   // homepage only
    var S = NS_.Seasons;
    var holder = section.querySelector('.home-section-bg');
    if (!holder) { holder = document.createElement('div'); holder.className = 'home-section-bg'; section.insertBefore(holder, section.firstChild); }
    var canvas = document.createElement('canvas');
    canvas.className = 'season-sky';
    canvas.setAttribute('aria-hidden', 'true');
    holder.appendChild(canvas);
    section.classList.add('has-season-sky');

    // Season from today's date in Maryland. For testing: add ?season=summer to the URL.
    var forced = (location.search.match(/[?&]season=(spring|summer|autumn|winter)\b/) || [])[1];
    var season = forced || S.seasonFor(new Date());
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    function isDark() { return document.body.classList.contains('dark'); }
    function opts() {
      var dark = isDark();
      return { season: season, dark: dark, bg: dark ? '#272935' : '#ffffff', still: !!(reduce && reduce.matches) };
    }
    var scene = new S.Scene(canvas, opts());
    var until = 0, raf = 0, last = 0;
    function still() { scene.draw(0, 0, false); }
    function loop(now) {
      raf = 0;
      if (now >= until) { still(); return; }                // cranes have gone: hold still
      if (now - last >= 33) { scene.draw(now, last ? now - last : 0, true); last = now; }
      raf = requestAnimationFrame(loop);
    }
    // The crane fly-by (intro or the triple-tap photo trick) wakes the sky up
    document.addEventListener('cranes:fly', function (e) {
      if (reduce && reduce.matches) return;
      var ms = (e.detail && e.detail.duration) || 13000;
      until = performance.now() + ms; last = 0;
      if (!raf) raf = requestAnimationFrame(loop);
    });
    function refresh() { scene.set(opts()); if (!raf) still(); }
    window.addEventListener('wcThemeChange', function () { setTimeout(refresh, 0); });
    new MutationObserver(refresh).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    still();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
