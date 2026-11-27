/*!
 * Origami crane that folds as you scroll.
 * A sheet of washi paper in the bottom-right corner folds one step at a time
 * as the visitor scrolls; the finished crane rests there at the end of the page.
 */
(function () {
  'use strict';
  var NS_ = {};
// Origami crane fold engine: builds a list of transitions (each a list of faces
// with from/to points) by applying fold operations to a flat paper model.
(function (global) {
  function area(p) { var a = 0; for (var i = 0; i < p.length; i++) { var j = (i + 1) % p.length; a += p[i][0] * p[j][1] - p[j][0] * p[i][1]; } return a / 2; }
  function side(pt, a, b) { return (b[0] - a[0]) * (pt[1] - a[1]) - (b[1] - a[1]) * (pt[0] - a[0]); }
  // Split polygon by line a-b: returns [positive side, negative side]
  function split(poly, a, b) {
    var pos = [], neg = [];
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length];
      var sp = side(p, a, b), sq = side(q, a, b);
      if (sp >= 0) pos.push(p); if (sp <= 0) neg.push(p);
      if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
        var t = sp / (sp - sq);
        var x = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        pos.push(x); neg.push(x);
      }
    }
    return [pos.length > 2 && Math.abs(area(pos)) > 0.01 ? pos : null, neg.length > 2 && Math.abs(area(neg)) > 0.01 ? neg : null];
  }
  // Rotate point about line a-b by angle (degrees), projected flat
  function foldPt(p, a, b, deg) {
    var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); dx /= L; dy /= L;
    var t = (p[0] - a[0]) * dx + (p[1] - a[1]) * dy;
    var fx = a[0] + dx * t, fy = a[1] + dy * t;
    var c = Math.cos(deg * Math.PI / 180);
    return [fx + (p[0] - fx) * c, fy + (p[1] - fy) * c];
  }
  function clone(f, extra) { var o = {}; for (var k in f) o[k] = f[k]; for (k in extra) o[k] = extra[k]; return o; }

  // state: array of faces {pts, s (side 'f'|'b'), tag, shade}
  // fold op: {tags, a, b, move:[x,y] (point on moving side), deg, clip:{a,b,keep:[x,y]},
  //           place:'top'|'above:<tag>'|'below:<tag>', side:'f'|'b' override, tag:new tag, shade}
  function fold(state, op) {
    var stay = [], moving = [], trans = [];
    state.forEach(function (f0, fi) {
      var f = clone(f0, { z0: fi });
      if (op.tags && op.tags.indexOf(f.tag) < 0) { stay.push(f); return; }
      var parts = [f.pts], outside = [];
      if (op.clip) {
        var c = split(f.pts, op.clip.a, op.clip.b);
        var keepPos = side(op.clip.keep, op.clip.a, op.clip.b) > 0;
        parts = [keepPos ? c[0] : c[1]].filter(Boolean);
        var o = keepPos ? c[1] : c[0]; if (o) outside.push(o);
      }
      outside.forEach(function (p) { stay.push(clone(f, { pts: p })); });
      parts.forEach(function (p) {
        var s = split(p, op.a, op.b);
        var movePos = side(op.move, op.a, op.b) > 0;
        var st = movePos ? s[1] : s[0], mv = movePos ? s[0] : s[1];
        if (st) stay.push(clone(f, { pts: st }));
        if (mv) moving.push(clone(f, { pts: mv }));
      });
    });
    // record stays as static faces in transition, moving ones animate
    var out = [];
    var mvOut = moving.slice().reverse().map(function (f) {
      var to = f.pts.map(function (p) { return foldPt(p, op.a, op.b, op.deg); });
      var flipped = (area(to) > 0) !== (area(f.pts) > 0);
      var endSide = op.side || (flipped ? (f.s === 'f' ? 'b' : 'f') : f.s);
      return { z0: f.z0, from: f.pts, to: to, s0: f.s, s1: endSide, shade0: f.shade, shade1: op.shade != null ? op.shade : f.shade, tag: op.tag || f.tag };
    });
    var stOut = stay.map(function (f) { return { z0: f.z0, from: f.pts, to: f.pts, s0: f.s, s1: f.s, shade0: f.shade, shade1: f.shade, tag: f.tag }; });
    var place = op.place || 'top';
    if (place === 'top') out = stOut.concat(mvOut);
    else if (place === 'bottom') out = mvOut.concat(stOut);
    else {
      var mode = place.split(':')[0], tg = place.split(':')[1];
      var idx = -1;
      stOut.forEach(function (f, i) { if (f.tag === tg) { if (mode === 'above') idx = i; else if (idx < 0) idx = i - 0.5; } });
      var cut = mode === 'above' ? idx + 1 : Math.ceil(idx);
      out = stOut.slice(0, cut).concat(mvOut, stOut.slice(cut));
    }
    // z0: stacking before the fold (movers keep their place), z1: after
    var order = out.map(function (f, i) { return { f: f, k: f.z0 + (mvOut.indexOf(f) >= 0 ? 0.5 - mvOut.indexOf(f) * 0.01 : 0) + i * 1e-4 }; });
    order.sort(function (a, b) { return a.k - b.k; }).forEach(function (o, r) { o.f.z0 = r; });
    out.forEach(function (f, i) { f.z1 = i; });
    return out;
  }
  function flat(tr) { tr.forEach(function (f, i) { f.z0 = i; f.z1 = i; }); return tr; }
  function endState(trans) { return trans.map(function (t) { return { pts: t.to, s: t.s1, tag: t.tag, shade: t.shade1 }; }); }

  // ---------- The crane ----------
  var r2 = Math.SQRT2;
  var T = [0, 0], P = [-14.64, 14.64], Pp = [14.64, 14.64], B = [0, 50], M = [0, 14.64], TOP = [0, -20.71];
  var steps = [];
  var S = [{ pts: [[0, -50], [50, 0], [0, 50], [-50, 0]], s: 'f', tag: 'paper', shade: 1 }];
  var names = [];

  function push(trans, name) { if (trans[0].z1 == null || trans.merged) flat(trans); steps.push(trans); names.push(name); S = endState(trans); }

  // 1. Fold in half along the diagonal
  push(fold(S, { a: [-60, 0], b: [60, 0], move: [0, -10], deg: 180 }), 'Fold in half');
  // 2. Fold in half again
  push(fold(S, { a: [0, -60], b: [0, 60], move: [10, 20], deg: 180 }), 'Fold again');
  // 3. Squash into a square base (morph)
  push([
    { from: [[-50, 0], [-25, 25], [0, 0]], to: [[-25, 25], [0, 50], [0, 0]], s0: 'b', s1: 'f', shade0: 1, shade1: 0.94, tag: 'front' },
    { from: [[0, 0], [-25, 25], [0, 50]], to: [[0, 0], [0, 50], [25, 25]], s0: 'b', s1: 'f', shade0: 1, shade1: 1, tag: 'front' }
  ], 'Squash into a square');
  // 4. Kite folds: lower edges to the centre
  var kl = fold(S, { tags: ['front'], a: B, b: P, move: [-24, 25], deg: 180, shade: 0.9, tag: 'flap' });
  S = endState(kl);
  var k2 = fold(S, { tags: ['front'], a: B, b: Pp, move: [24, 25], deg: 180, shade: 0.9, tag: 'flap' });
  // merge both kite folds into one transition (match by order: kl stays + both movers)
  var kite = k2.map(function (t) {
    // faces that were movers in kl: find their origin
    return t;
  });
  // For faces that moved in kl, use kl's from-points
  var klMovers = kl.filter(function (t) { return t.tag === 'flap'; });
  kite = k2.map(function (t) {
    if (t.tag === 'flap' && t.from === t.to) {
      var m = klMovers.shift(); return m;
    }
    return t;
  });
  push(flat(kite), 'Fold edges to the centre');
  // 5. Petal fold: lower point of the front lifts up, kite flaps tuck inside
  (function () {
    var tr = [];
    tr.push({ from: [P, B, Pp], to: [P, B, Pp], s0: 'f', s1: 'f', shade0: 0.86, shade1: 0.86, tag: 'legs' });
    tr.push({ from: [P, T, Pp], to: [P, TOP, Pp], s0: 'f', s1: 'f', shade0: 0.7, shade1: 0.7, tag: 'backwing', hidden: true });
    S.forEach(function (f) {
      if (f.tag === 'flap') {
        // tuck: collapse onto the hinge line B-P / B-P'
        var hinge = f.pts[0][0] < 0 || f.pts.some(function (p) { return p[0] < -1; }) ? P : Pp;
        var to = f.pts.map(function (p) {
          var dx = hinge[0] - B[0], dy = hinge[1] - B[1], L2 = dx * dx + dy * dy;
          var t = ((p[0] - B[0]) * dx + (p[1] - B[1]) * dy) / L2;
          return [B[0] + dx * t, B[1] + dy * t];
        });
        tr.push({ from: f.pts, to: to, s0: f.s, s1: f.s, shade0: f.shade, shade1: f.shade, tag: 'gone' });
      }
    });
    var front = S.filter(function (f) { return f.tag === 'front'; });
    var lifted = fold(front, { a: P, b: Pp, move: [0, 40], deg: 180, side: 'f', shade: 1, tag: 'wing' });
    lifted.forEach(function (t) { if (t.tag !== 'wing') t.tag = 'hiddenfront'; tr.push(t); });
    flat(tr);
    // before: flaps sit on top of the kite; after: the lifted petal is on top
    var nF = tr.filter(function (f) { return f.tag === 'gone'; }).length;
    tr.forEach(function (f) { if (f.tag === 'gone') f.z0 += 100; });
    push(tr, 'Petal fold');
  })();
  // Drop collapsed and covered faces
  S = S.filter(function (f) { return f.tag !== 'gone' && f.tag !== 'hiddenfront'; });
  // 6. Narrow the legs
  var Q = [-7.03, 14.64], Qp = [7.03, 14.64];
  (function () {
    var a = fold(S, { tags: ['legs'], a: B, b: Q, move: [-12, 18], deg: 180, side: 'f', shade: 0.78, tag: 'legflap', place: 'above:legs' });
    var s1 = endState(a);
    var b = fold(s1, { tags: ['legs'], a: B, b: Qp, move: [12, 18], deg: 180, side: 'f', shade: 0.78, tag: 'legflap', place: 'above:legs' });
    var aMov = a.filter(function (t) { return t.tag === 'legflap'; });
    b = b.map(function (t) { return (t.tag === 'legflap' && t.from === t.to) ? aMov.shift() : t; });
    push(flat(b), 'Fold the legs narrow');
  })();
  // re-tag leg pieces by side so neck/tail can fold separately
  // 7. Inside-reverse-fold neck and tail
  (function () {
    var H = [-3.5, 17], ang = -18 * Math.PI / 180, u = [Math.cos(ang), Math.sin(ang)];
    var a = fold(S, { tags: ['legs', 'legflap'], clip: { a: [0, -60], b: [0, 80], keep: [-5, 30] }, a: H, b: [H[0] + u[0] * 10, H[1] + u[1] * 10], move: [-2, 45], deg: 180, side: 'f', shade: 0.9, tag: 'neck', place: 'below:wing' });
    var s1 = endState(a);
    var H2 = [3.5, 17], u2 = [Math.cos(-ang), Math.sin(-ang)];
    var b = fold(s1, { tags: ['legs', 'legflap'], clip: { a: [0, -60], b: [0, 80], keep: [5, 30] }, a: H2, b: [H2[0] - u2[0] * 10, H2[1] - u2[1] * 10], move: [2, 45], deg: 180, side: 'f', shade: 0.9, tag: 'tail', place: 'below:wing' });
    var aMov = a.filter(function (t) { return t.tag === 'neck'; });
    b = b.map(function (t) { return (t.tag === 'neck' && t.from === t.to) ? aMov.shift() : t; });
    push(flat(b), 'Fold up the neck and tail');
  })();
  // 8. Head
  (function () {
    // neck tip direction
    var tip = null;
    S.forEach(function (f) { if (f.tag === 'neck') f.pts.forEach(function (p) { if (!tip || p[1] < tip[1]) tip = p; }); });
    var H = [-3.5, 17], v = [tip[0] - H[0], tip[1] - H[1]], L = Math.hypot(v[0], v[1]); v = [v[0] / L, v[1] / L];
    var w = [-0.95, 0.31];
    var d = [v[0] + w[0], v[1] + w[1]];
    var c = [tip[0] - v[0] * 7, tip[1] - v[1] * 7];
    push(fold(S, { tags: ['neck'], a: c, b: [c[0] + d[0], c[1] + d[1]], move: tip, deg: 180, side: 'f', shade: 0.8, tag: 'head', place: 'above:neck' }), 'Fold the head');
  })();
  // 9. Wings: front wing down, back wing tilts up
  (function () {
    var a = fold(S, { tags: ['wing'], a: P, b: Pp, move: [0, 0], deg: 118, side: 'f', shade: 1.08, tag: 'wing' });
    var s1 = endState(a);
    var b = fold(s1, { tags: ['backwing'], a: P, b: Pp, move: [0, 0], deg: 30, side: 'f', shade: 0.72, tag: 'backwing', place: 'bottom' });
    var aMov = a.filter(function (t) { return t.tag === 'wing' && t.from !== t.to; });
    b = b.map(function (t) { return (t.tag === 'wing' && t.from === t.to && aMov.length) ? aMov.shift() : t; });
    push(flat(b), 'Open the wings');
  })();

  // Per-step resting transform (rotation, then fit)
  var rot = [-14, -6, 0, 0, 0, 0, 0, 0, 0, -4];
  function bbox(faces, useTo, deg) {
    var c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    faces.forEach(function (f) { if (f.hidden) return; (useTo ? f.to : f.from).forEach(function (p) {
      var x = p[0] * c - p[1] * s, y = p[0] * s + p[1] * c;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }); });
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, size: Math.max(x1 - x0, y1 - y0) };
  }
  var rest = [];
  rest.push(bbox(steps[0], false, rot[0]));
  steps.forEach(function (st, i) { rest.push(bbox(st, true, rot[i + 1])); });
  var base = rest[0].size;
  rest.forEach(function (r, i) { r.rot = rot[i]; r.scale = Math.min(1.75, base / r.size) / base; });

  global.Crane = { steps: steps, rest: rest, names: ['Square sheet'].concat(names), area: area };
})(NS_);

// Renders the crane at progress x in [0, steps]
(function (global) {
  var NS = 'http://www.w3.org/2000/svg';
  function ease(t) { return t < 0 ? 0 : t > 1 ? 1 : (1 - Math.cos(Math.PI * t)) / 2; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function shadeHex(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function c(v) { return Math.max(0, Math.min(255, Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1)))); }
    return 'rgb(' + c(r) + ',' + c(g) + ',' + c(b) + ')';
  }
  var uid = 0;
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  // Paper look: fibre grain over the whole model, a soft shadow under every
  // layer, and a light-to-shade gradient across each face.
  function create(svg) {
    var id = 'oc' + (++uid);
    svg.setAttribute('viewBox', '-50 -50 100 100');
    var defs = el('defs', {}, svg);
    var gr = el('filter', { id: id + 'g', x: '-5%', y: '-5%', width: '110%', height: '110%', 'color-interpolation-filters': 'sRGB' }, defs);
    el('feTurbulence', { type: 'fractalNoise', baseFrequency: '1.1 0.55', numOctaves: '3', seed: '7', result: 'n' }, gr);
    el('feColorMatrix', { in: 'n', type: 'matrix', values: '0.16 0.16 0.16 0 0.75  0.16 0.16 0.16 0 0.75  0.16 0.16 0.16 0 0.75  0 0 0 0 1', result: 'g' }, gr);
    el('feBlend', { in: 'SourceGraphic', in2: 'g', mode: 'multiply', result: 'b' }, gr);
    el('feComposite', { in: 'b', in2: 'SourceGraphic', operator: 'in' }, gr);
    var sh = el('filter', { id: id + 's', x: '-25%', y: '-25%', width: '150%', height: '150%' }, defs);
    el('feDropShadow', { dx: '0.3', dy: '0.8', stdDeviation: '0.9', 'flood-color': '#0a1a3a', 'flood-opacity': '0.3' }, sh);
    // Washi print on the coloured side: seigaiha (overlapping waves)
    var pat = el('pattern', { id: id + 'p', width: '8', height: '4', patternUnits: 'userSpaceOnUse' }, defs);
    var bg = el('rect', { width: '8', height: '4' }, pat);
    var waves = [];
    [[0, 0], [8, 0], [4, 2], [0, 4], [8, 4]].forEach(function (c) {
      [4, 2.85, 1.7, 0.6].forEach(function (rad) {
        waves.push(el('circle', { cx: c[0], cy: c[1], r: rad, 'stroke-width': '0.32' }, pat));
      });
    });
    var g = el('g', { filter: 'url(#' + id + 'g)' }, svg);
    return { svg: svg, g: g, defs: defs, id: id, polys: [], shades: [], grads: [], bg: bg, waves: waves, pcol: '' };
  }
  function rgba(k) {
    return k < 1 ? 'rgba(10,20,40,' + (1 - k).toFixed(3) + ')' : 'rgba(255,255,255,' + Math.min(0.6, k - 1).toFixed(3) + ')';
  }
  function setPattern(view, colors) {
    if (view.pcol === colors.f) return;
    view.pcol = colors.f;
    view.bg.setAttribute('fill', colors.f);
    view.waves.forEach(function (c) { c.setAttribute('fill', colors.f); c.setAttribute('stroke', colors.wave || 'rgba(255,255,255,.42)'); });
  }
  // colors: {f, b, line}
  function draw(view, x, colors) {
    var C = global.Crane, n = C.steps.length;
    x = Math.max(0, Math.min(n, x));
    var i = Math.min(n - 1, Math.floor(x)), local = x - i;
    // hold at both ends of each step so each shape is readable
    var t = ease((local - 0.12) / 0.76);
    if (x >= n) { i = n - 1; t = 1; }
    var st = C.steps[i], r0 = C.rest[i], r1 = C.rest[i + 1];
    var rot = mix(r0.rot, r1.rot, t) * Math.PI / 180, sc = mix(r0.scale, r1.scale, t) * 88;
    var cx = mix(r0.cx, r1.cx, t), cy = mix(r0.cy, r1.cy, t);
    var cr = Math.cos(rot), sr = Math.sin(rot);
    while (view.polys.length < st.length) {
      var k0 = view.polys.length;
      var lg = el('linearGradient', { id: view.id + 'l' + k0, x1: '0', y1: '0', x2: '1', y2: '1' }, view.defs);
      view.grads.push([el('stop', { offset: '0' }, lg), el('stop', { offset: '1' }, lg)]);
      var fg = el('g', {}, view.g);
      view.polys.push(el('polygon', { 'stroke-linejoin': 'round', 'stroke-width': '0.45', filter: 'url(#' + view.id + 's)' }, fg));
      view.shades.push(el('polygon', { fill: 'url(#' + view.id + 'l' + k0 + ')' }, fg));
    }
    setPattern(view, colors);
    view.polys.forEach(function (p, k) { p.parentNode.style.display = k < st.length ? '' : 'none'; });
    var ord = st.slice().sort(function (a, b) { return t < 0.5 ? a.z0 - b.z0 : a.z1 - b.z1; });
    ord.forEach(function (f, k) {
      var pts = f.from.map(function (a, j) { var b = f.to[j]; return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; });
      var A = C.area(pts), A0 = C.area(f.from), A1 = C.area(f.to), Amax = Math.max(Math.abs(A0), Math.abs(A1), 0.001);
      var sideNow = f.s0;
      if (f.s0 !== f.s1) {
        var crossed = (A0 > 0) !== (A1 > 0);
        sideNow = crossed ? (((A > 0) === (A0 > 0)) ? f.s0 : f.s1) : (t < 0.5 ? f.s0 : f.s1);
      }
      var fore = 0.8 + 0.2 * Math.min(1, Math.abs(A) / Amax);
      var k2 = mix(f.shade0, f.shade1, t) * fore;
      var poly = view.polys[k];
      var ptsStr = pts.map(function (q) {
        var X = (q[0] - cx), Y = (q[1] - cy);
        return ((X * cr - Y * sr) * sc).toFixed(2) + ',' + ((X * sr + Y * cr) * sc).toFixed(2);
      }).join(' ');
      poly.setAttribute('points', ptsStr);
      view.shades[k].setAttribute('points', ptsStr);
      var base = sideNow === 'f' ? colors.f : colors.b;
      poly.setAttribute('fill', sideNow === 'f' ? 'url(#' + view.id + 'p)' : base);
      view.grads[k][0].setAttribute('stop-color', rgba(k2 * 1.07));
      view.grads[k][1].setAttribute('stop-color', rgba(k2 * 0.9));
      poly.setAttribute('stroke', shadeHex(base, Math.min(1.25, k2 * 1.2)));
    });
  }
  global.CraneView = { create: create, draw: draw };
})(NS_);

  // ---------- Page controller ----------
  function start() {
    if (!document.querySelector('.home-section')) return;   // homepage only
    var C = NS_;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'paper-crane');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    document.body.appendChild(svg);
    document.body.classList.add('has-paper-crane');
    var view = C.CraneView.create(svg);
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

    var LIGHT = { f: '#4a80c9', b: '#f3efe6', line: '', wave: 'rgba(255,255,255,.42)' };
    var DARK  = { f: '#5b93e6', b: '#ebe6da', line: '', wave: 'rgba(255,255,255,.38)' };

    function progress() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
    }
    var raf = 0;
    function draw() {
      raf = 0;
      var x = progress() * C.Crane.steps.length;
      if (reduce && reduce.matches) x = Math.round(x);       // whole steps, no in-between motion
      C.CraneView.draw(view, x, document.body.classList.contains('dark') ? DARK : LIGHT);
    }
    function queue() { if (!raf) raf = requestAnimationFrame(draw); }

    // Solid while scrolling, translucent the moment scrolling stops
    // (except at the very end, where the finished crane stays solid).
    var timer = 0, hasEnd = 'onscrollend' in window;
    function rest() { svg.setAttribute('data-rest', progress() > 0.995 ? '0' : '1'); }
    function wake(delay) {
      svg.setAttribute('data-rest', '0');
      clearTimeout(timer);
      if (delay >= 0) timer = setTimeout(rest, delay);
    }
    window.addEventListener('scroll', function () { wake(hasEnd ? -1 : 90); queue(); }, { passive: true });
    window.addEventListener('scrollend', function () { wake(0); });
    window.addEventListener('resize', queue);
    window.addEventListener('wcThemeChange', function () { setTimeout(queue, 0); });   // dark/light switch
    new MutationObserver(queue).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    draw();
    wake(700);   // visible for a moment on load, then fades
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
