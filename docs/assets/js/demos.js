/* Interactive models of the physics behind each research area. Simulated signals, not measured data. */
(function () {
  "use strict";
  var AMBER = "#f2a03d", CYAN = "#4fd1e0", TXT = "rgba(230,237,246,.75)", GRID = "rgba(230,237,246,.1)";

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function setup(box, label) {
    var c = el("canvas"); c.setAttribute("role", "img"); c.setAttribute("aria-label", label);
    box.appendChild(c);
    var ctl = el("div", "ctl"); box.appendChild(ctl);
    var g = c.getContext("2d"), st = { c: c, g: g, ctl: ctl, W: 0, H: 0, s: 1 };
    function fit() {
      var dpr = Math.min(2, window.devicePixelRatio || 1), r = c.getBoundingClientRect();
      c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr));
      st.W = c.width; st.H = c.height; st.s = dpr;
    }
    fit(); st.fit = fit;
    return st;
  }
  function slider(st, label, min, max, stepv, val, fmt, on) {
    var l = el("label"); l.appendChild(el("span", null, label));
    var r = el("input"); r.type = "range"; r.min = min; r.max = max; r.step = stepv; r.value = val; r.setAttribute("aria-label", label);
    var o = el("output", null, fmt(+val));
    r.addEventListener("input", function () { o.textContent = fmt(+r.value); on(+r.value); });
    l.appendChild(r); l.appendChild(o); st.ctl.appendChild(l);
    return r;
  }
  var TC = Object.getOwnPropertyDescriptor(Node.prototype, "textContent");
  function readout(st) {
    // skip DOM writes when the text has not changed (readouts are set every frame)
    var o = el("output"), cur = ""; st.ctl.appendChild(o);
    Object.defineProperty(o, "textContent", { configurable: true, get: function () { return cur; }, set: function (v) { v = String(v); if (v !== cur) { cur = v; TC.set.call(o, v); } } });
    return o;
  }
  function note(box, text) { box.appendChild(el("p", "cap", text)); }
  /* One pending rAF per demo. The loop stops while the canvas is off screen or the tab is hidden,
     and the canvas size is only re-checked on the first frame and after a resize. */
  function animate(st, reduce, frame) {
    var vis = true, last = 0, raf = 0, sized = false;
    function ensure() {
      var want = Math.round(st.c.getBoundingClientRect().width * Math.min(2, window.devicePixelRatio || 1));
      if (want > 2 && Math.abs(want - st.c.width) > 1) st.fit();
      return want > 2;
    }
    function running() { return vis && !document.hidden; }
    function loop(ts) {
      raf = 0; if (!running()) return;
      if (!sized) sized = ensure();
      if (sized) { last = ts; frame(ts / 1000, false); }
      raf = requestAnimationFrame(loop);
    }
    function start() { if (!raf && running()) raf = requestAnimationFrame(reduce ? once : loop); }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    function once() { raf = 0; if (ensure()) { sized = true; frame(0, true); } else raf = requestAnimationFrame(once); }
    function resized() { st.fit(); sized = st.c.getBoundingClientRect().width > 2; if (sized && (reduce || !running())) frame(reduce ? 0 : last / 1000, true); }
    if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { vis = e[e.length - 1].isIntersecting; if (vis && !reduce) start(); else if (!reduce) stop(); }).observe(st.c);
    if ("ResizeObserver" in window) new ResizeObserver(resized).observe(st.c); else window.addEventListener("resize", resized);
    document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else if (!reduce) start(); });
    if (reduce) { raf = requestAnimationFrame(once); return; }
    start();
  }
  function axes(st, xl, yl) {
    var g = st.g, s = st.s;
    g.fillStyle = "#050c17"; g.fillRect(0, 0, st.W, st.H);
    g.strokeStyle = GRID; g.lineWidth = 1;
    for (var i = 1; i < 6; i++) { var y = st.H * i / 6; g.beginPath(); g.moveTo(0, y); g.lineTo(st.W, y); g.stroke(); }
    g.fillStyle = TXT; g.font = (10.5 * s) + "px PlexMono, monospace";
    if (xl) g.fillText(xl, st.W - g.measureText(xl).width - 8 * s, st.H - 8 * s);
    if (yl) g.fillText(yl, 8 * s, 14 * s);
  }
  function plot(st, f, color, width, y0, ys) {
    var g = st.g; g.strokeStyle = color; g.lineWidth = width * st.s; g.beginPath();
    for (var x = 0; x <= st.W; x += 2) { var y = y0 - f(x / st.W) * ys; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }

  var Demos = {};

  /* Reconfigurable cascaded fibre interferometer: nanoscale (Vernier) and microscale (single-cavity) operation.
     Both air-gap cavities stay in series (source, circulator, reference cavity, circulator, sensing cavity, interrogator).
     Spectrum R_C = R_R + R_S with R = cos(4πL/λ). Nanoscale: FSR_R = 1.450 nm, FSR_S = 1.356 nm (L_S = 885.87 µm), δ = 0.094 nm,
     M = FSR_R/δ ≈ 15.4, envelope period FSR_R·FSR_S/δ ≈ 20.9 nm; the envelope dip moves M·λ·ΔL/L_S (≈ 27 pm/nm).
     Microscale: the reference mirror moves back, FSR_R becomes very small so δ ≈ FSR_S, the Vernier envelope fades
     and the spectrum behaves as that of the sensing cavity alone; L_S = λiλi+1 / 2n·FSR_S (1–1000 µm, 0.2 µm). */
  Demos.vernier = function (box, reduce) {
    box.classList.add("tall", "xxxtall");
    var st = setup(box, "Two fibre cavities in series. In nanoscale mode their fringe combs have nearly equal spacing and form a slow envelope whose dip moves about 15 times further than a single fringe, resolving 10 nanometre steps of the target. In microscale mode the reference mirror moves back, the envelope washes out, and the fringe spacing of the sensing cavity gives its absolute length over micrometres to a millimetre.");
    var LAM = 1550, FSRR = 1.45, LR0 = LAM * LAM / (2 * FSRR), LFAR = 10e6, LSREF = 885.87e3, SIGW = 0.08298, SIGL = 200 / 3;
    var B0 = 1525, B1 = 1570, DIPA = 1534, DIPB = 1566, RES = 0.175;
    var del = 0.094, fsrS, LS0, LRv, D, kD, M, S, Sx, rangeV, lod;
    function config() { // δ is set with the sensing cavity length for a fixed FSR_R
      fsrS = FSRR - del; LS0 = LAM * LAM / (2 * fsrS);
      kD = Math.max(0, Math.round(2 * (LS0 - LR0) / DIPA - 0.5)); D = (kD + 0.5) * DIPA / 2; LRv = LS0 - D; // fine trim (< 1 µm) puts the tracked dip near 1534 nm
      M = FSRR / del; S = M * LAM / LS0; Sx = DIPA / D; rangeV = Math.min(1000, (DIPB - DIPA) / Sx); lod = 3 * SIGW / S;
    }
    config();
    function vmax() { return Math.floor(rangeV / 10 + 1e-6) * 10; }
    function vis(fsr) { var x = Math.PI * RES / fsr; return Math.exp(-x * x / (4 * Math.LN2)); } // fringe visibility after the interrogator's ~175 pm resolution
    function ease(x) { x = Math.max(0, Math.min(1, x)); return 0.5 - 0.5 * Math.cos(Math.PI * x); }
    function LRof(u) { return u <= 0 ? LRv : LRv * Math.pow(LFAR / LRv, ease(u)); }

    /* automatic sequence */
    var T10 = 0.8, DT10 = 0.9, DT100 = 0.6, TR = 2.5, DTU = 0.6, NU = 18;
    function microStep(j) { return j <= 1 ? j : j <= 10 ? 2 - j : j - 18; } // ×100 µm: up to ~987 µm, down to ~87 µm, back to rest
    function seq() {
      var n100 = Math.max(0, Math.floor(vmax() / 100)), t100 = T10 + 5 * DT10, tV = t100 + n100 * DT100 + 0.8, tU0 = tV + TR + 0.4, tU1 = tU0 + NU * DTU + 0.4;
      return { n100: n100, t100: t100, tV: tV, tU0: tU0, tU1: tU1, total: tU1 + TR };
    }
    function sim(tc, o) {
      var q = seq(), top = LS0 + (q.n100 ? 100 * q.n100 : 50);
      if (tc < q.tV) {
        var dl = 0; o.k = 0;
        if (tc >= T10 && tc < q.t100) { o.k = Math.min(5, Math.floor((tc - T10) / DT10) + 1); dl = 10 * o.k; }
        else if (tc >= q.t100) { o.k = 5 + Math.min(q.n100, Math.floor((tc - q.t100) / DT100) + 1); dl = q.n100 ? 100 * (o.k - 5) : 50; }
        o.u = 0; o.L = LS0 + dl; return o;
      }
      o.k = 0;
      if (tc < q.tV + TR) { o.u = (tc - q.tV) / TR; o.L = top; return o; }
      if (tc < q.tU1) {
        var j = tc < q.tU0 - 0.4 ? 0 : Math.min(NU, Math.floor((tc - (q.tU0 - 0.4)) / DTU) + 1);
        o.u = 1; o.L = (j === NU ? LS0 : top) + 100e3 * microStep(j); return o;
      }
      o.u = 1 - (tc - q.tU1) / TR; o.L = LS0; return o;
    }

    /* controls */
    var auto = true, u = 0, uT = 0, mode = 0, L = LS0, stepK = 0, t0 = -1, lastT = 0, lastPos = "", lastRo = "", SIM = { u: 0, L: LS0, k: 0 };
    var seg = el("div", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Operating mode");
    var btns = [["auto", "Automatic"], ["v", "Nanoscale"], ["s", "Microscale"]].map(function (b) {
      var x = el("button", null, b[1]); x.type = "button"; x.setAttribute("data-k", b[0]); seg.appendChild(x); return x;
    });
    st.ctl.appendChild(seg);
    var pos = slider(st, "Target shift", 0, 1000, 10, 0, function (v) { return mode ? (v / 1000).toFixed(1) + " µm" : v.toFixed(0) + " nm"; }, function (v) {
      auto = false; L = mode ? v : LS0 + Math.min(v, vmax()); sync(); redraw();
    });
    var posOut = pos.nextSibling, posLab = pos.previousSibling;
    var det = slider(st, "Detuning δ", 0.04, 0.44, 0.002, del, function (v) { return v.toFixed(3) + " nm"; }, function (v) {
      var dl = L - LS0; del = v; config(); pos.max = vmax(); L = LS0 + Math.min(Math.max(0, dl), vmax()); lastPos = ""; nH = 0; sync(); redraw();
    });
    var ro = readout(st); ro.className = "wide";
    note(box, "Two air-gap fibre cavities are read in series: a reference cavity on a stage and a sensing cavity formed by the target. In nanoscale mode their fringe spacings are 1.450 and 1.356 nm, so δ = 0.094 nm and the sum shows an envelope of period about 20.9 nm. Its dip moves M ≈ 15.4 times further than one fringe, about 27 pm against 1.75 pm per nm, resolving 10 nm steps up to 1000 nm. In microscale mode the reference cavity is lengthened until δ approaches FSR_S, the envelope fades, and the fringe spacing gives the length, 1 to 1000 µm at 0.2 µm. Motion is enlarged, the 10 mm reference gap is illustrative, and the noise is simulated.");

    /* history of set and measured values (30 samples/s, last 12 s), preallocated */
    var NH = 360, hT = new Float64Array(NH), hSet = new Float64Array(NH), hMe = new Float64Array(NH), nH = 0, iH = 0, nextS = 0;
    function push(t, set, me) { hT[iH] = t; hSet[iH] = set; hMe[iH] = me; iH = (iH + 1) % NH; if (nH < NH) nH++; }
    function sample(t) { if (mode) push(t, L / 1000, (L + SIGL * gauss()) / 1000); else push(t, L - LS0, (L - LS0) + SIGW / Sx * gauss()); }

    function setMode(m) {
      if (m === mode) return; mode = m; nH = 0; lastPos = "";
      if (mode) { pos.min = 50e3; pos.max = 1000e3; pos.step = 200; posLab.textContent = "Cavity length"; pos.setAttribute("aria-label", "Cavity length"); det.disabled = true; }
      else { pos.min = 0; pos.max = vmax(); pos.step = 10; posLab.textContent = "Target shift"; pos.setAttribute("aria-label", "Target shift"); det.disabled = false; }
    }
    function sync() {
      var v = mode ? Math.round(L / 200) * 200 : Math.round(L - LS0), sv = String(v);
      if (sv !== lastPos) { lastPos = sv; pos.value = sv; posOut.textContent = mode ? (L / 1000).toFixed(1) + " µm" : v.toFixed(0) + " nm"; }
      det.disabled = mode === 1 || (u > 0.001 && u < 0.999);
      for (var i = 0; i < 3; i++) { var k = btns[i].getAttribute("data-k"), on = k === "auto" ? auto : !auto && (k === "s") === (uT === 1); btns[i].setAttribute("aria-pressed", on ? "true" : "false"); }
    }
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-k");
        if (k === "auto") { auto = true; t0 = -1; if (reduce) { sim(T10 + 3.3 * DT10, SIM); u = uT = 0; setMode(0); L = SIM.L; } }
        else {
          auto = false; uT = k === "s" ? 1 : 0;
          if (uT === 0 && mode === 1) L = LS0;
          if (reduce) {
            u = uT; setMode(uT); nH = 0;
            if (uT) { var q = seq(); for (var tq2 = q.tU0 - 0.4; tq2 <= q.tU0 + 4.5 * DTU; tq2 += 1 / 30) { sim(tq2, SIM); L = SIM.L; sample(tq2); } lastT = tq2; }
            else L = LS0;
          }
        }
        sync(); redraw();
      });
    });
    var frameFn = null;
    function redraw() { if (reduce && frameFn) { lastT += 1 / 30; sample(lastT); frameFn(lastT, true); } }
    sync();
    if (reduce) { // static frame: nanoscale mode during the 10 nm staircase, history filled from the sequence
      for (var tq = 0; tq <= T10 + 3.3 * DT10; tq += 1 / 30) { sim(tq, SIM); L = SIM.L; stepK = SIM.k; sample(tq); }
      lastT = tq; sync();
    }

    function frameBox(g, s, r, title, right, rc) {
      g.strokeStyle = GRID; g.lineWidth = 1; g.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1);
      g.fillStyle = TXT; mono(g, s, 10.5); g.fillText(title, r[0] + 8 * s, r[1] + 15 * s);
      if (right) { mono(g, s, 9.5); g.fillStyle = rc || AMBER; g.fillText(right, r[0] + r[2] - g.measureText(right).width - 8 * s, r[1] + 15 * s); }
    }
    function path(g, a) { g.beginPath(); g.moveTo(a[0], a[1]); for (var i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]); g.stroke(); }
    function niceStep(x) { var p = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), m = [1, 2, 2.5, 5, 10]; for (var i = 0; i < 5; i++) if (m[i] * p >= x - 1e-9) return m[i] * p; return 10 * p; }
    function rtext(g, t, x, y) { g.fillText(t, x - g.measureText(t).width, y); }
    var P1 = [0, 0, 0, 0], P2 = [0, 0, 0, 0, 0, 0];

    frameFn = function (time) {
      var dt = Math.min(0.05, Math.max(0, time - lastT));
      if (!reduce) {
        lastT = time;
        if (auto) { if (t0 < 0) t0 = time; sim((time - t0) % seq().total, SIM); u = SIM.u; uT = u > 0.5 ? 1 : 0; L = SIM.L; stepK = SIM.k; }
        else { if (u < uT) u = Math.min(uT, u + dt / TR); else if (u > uT) u = Math.max(uT, u - dt / TR); stepK = 0; }
        if (u >= 0.5 && mode === 0) setMode(1); else if (u < 0.5 && mode === 1) { setMode(0); if (!auto) L = LS0; }
        sync();
        if (time >= nextS && (u < 0.001 || u > 0.999)) { sample(time); nextS = time + 1 / 30; }
      }
      var g = st.g, s = st.s, W = st.W, H = st.H, wide = W / s >= 520, nar = W / s < 340, gap = 8 * s, A, B, C, E, fs = wide ? 10 : 9;
      var LR = LRof(u), fsrRn = u <= 0 ? FSRR : LAM * LAM / (2 * LR), vR = vis(fsrRn), vS = vis(LAM * LAM / (2 * L)), aV = 1 - ease(u), aS = ease(u), dL = L - LS0;
      var stable = u < 0.001 ? 0 : u > 0.999 ? 1 : -1;
      g.fillStyle = "#050c17"; g.fillRect(0, 0, W, H);
      if (wide) { A = [0, 0, W, H * 0.3]; B = [0, H * 0.3 + gap, W, H * 0.4 - gap]; C = [0, H * 0.7 + gap, W * 0.58 - gap / 2, H * 0.3 - gap]; E = [W * 0.58 + gap / 2, H * 0.7 + gap, W * 0.42 - gap / 2, H * 0.3 - gap]; }
      else { A = [0, 0, W, H * 0.25]; B = [0, H * 0.25 + gap, W, H * 0.37 - gap]; C = [0, H * 0.62 + gap, W, H * 0.18 - gap]; E = [0, H * 0.8 + gap, W, H * 0.2 - gap]; }

      /* ---------- A: optical layout, both cavities always in series ---------- */
      var mtxt = stable === 0 ? (wide ? "nanoscale mode · FSR_R ≈ FSR_S" : "nanoscale · Vernier") : stable === 1 ? (wide ? "microscale mode · δ ≈ FSR_S" : "microscale · single cavity") : (wide ? "reconfiguring · reference mirror moving" : "reconfiguring");
      frameBox(g, s, A, wide ? "two cavities in series" : "layout", mtxt, stable === 1 ? CYAN : AMBER);
      var ax = A[0], ay = A[1], aw = A[2], ah = A[3], cy = ay + ah * 0.55, yR = ay + ah * 0.32, yS = ay + ah * 0.8;
      mono(g, s, 8.5); var srcW = wide ? Math.max(g.measureText("broadband").width, g.measureText("source").width) : g.measureText("SLED").width;
      var intW = g.measureText("interrogator").width; mono(g, s, 8); intW = Math.max(intW, g.measureText("1525–1570 nm").width);
      var xL0 = ax + 8 * s, xL1 = xL0 + srcW + 12 * s, xC1 = Math.max(ax + aw * 0.19, xL1 + 22 * s), xC2 = ax + aw * 0.6, xI1 = ax + aw - 8 * s, xI0 = Math.min(ax + aw * 0.8, xI1 - intW - 12 * s), cr = 9 * s;
      var gBase = aw * (wide ? 0.08 : 0.1), tR = xC1 + aw * 0.06, tS = xC2 + aw * 0.06;
      var farPx = aw * (wide ? 0.13 : 0.12), gR = gBase * LRv / LSREF + farPx * Math.log(LR / LRv) / Math.log(LFAR / LRv);
      var gS = mode ? gBase * L / LSREF : gBase * (LS0 / LSREF + 0.3 * dL / 1000);
      var flow = -((reduce ? 0 : time) * 26 * s) % (12 * s);
      function fibre(a) {
        g.lineCap = "round"; g.strokeStyle = "rgba(79,209,224,.5)"; g.lineWidth = 2 * s; path(g, a);
        g.setLineDash([3 * s, 9 * s]); g.lineDashOffset = flow; g.strokeStyle = "#e9fbff"; g.lineWidth = 1.5 * s; path(g, a); g.setLineDash([]);
      }
      P1[0] = xL1; P1[1] = cy; P1[2] = xC1 - cr; P1[3] = cy; fibre(P1);
      P1[0] = xC1 + cr; P1[2] = xC2 - cr; fibre(P1);
      P1[0] = xC2 + cr; P1[2] = xI0; fibre(P1);
      P2[0] = xC1; P2[1] = cy - cr; P2[2] = xC1; P2[3] = yR; P2[4] = tR - 14 * s; P2[5] = yR; fibre(P2);
      P2[0] = xC2; P2[1] = cy + cr; P2[3] = yS; P2[2] = xC2; P2[4] = tS - 14 * s; P2[5] = yS; fibre(P2);
      g.fillStyle = "#1a2c44"; g.fillRect(xL0, cy - 13 * s, xL1 - xL0, 26 * s); g.fillRect(xI0, cy - 16 * s, xI1 - xI0, 32 * s);
      g.fillStyle = TXT; mono(g, s, fs - 0.5); g.textAlign = "center";
      mono(g, s, 8.5); if (wide) { g.fillText("broadband", (xL0 + xL1) / 2, cy - 2 * s); g.fillText("source", (xL0 + xL1) / 2, cy + 9 * s); } else g.fillText("SLED", (xL0 + xL1) / 2, cy + 3 * s);
      mono(g, s, 8.5); g.fillText("interrogator", (xI0 + xI1) / 2, cy - 3 * s); mono(g, s, 8); g.fillText("1525–1570 nm", (xI0 + xI1) / 2, cy + 9 * s);
      for (var ci = 0; ci < 2; ci++) {
        var xc = ci ? xC2 : xC1;
        g.fillStyle = "#0b1626"; g.strokeStyle = TXT; g.lineWidth = 1.2 * s; g.beginPath(); g.arc(xc, cy, cr, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = CYAN; g.beginPath(); g.arc(xc, cy, cr - 3.5 * s, -2.4, 0.6); g.stroke();
        g.fillStyle = TXT; mono(g, s, 8); g.fillText(ci ? "C2" : "C1", xc, cy + 3 * s);
      }
      g.textAlign = "left";
      function cavity(xt, y, gp, light, stageW) {
        g.fillStyle = "#9fb6c9"; g.fillRect(xt - 14 * s, y - 4 * s, 14 * s, 8 * s);
        g.fillStyle = "rgba(79,209,224," + (0.08 + 0.2 * light).toFixed(3) + ")"; g.fillRect(xt, y - 3 * s, gp, 6 * s);
        g.fillStyle = "#1f3047"; g.fillRect(xt - 2 * s, y + 13 * s, stageW, 4 * s);                 // stage rail
        g.fillStyle = "#d9e3ee"; g.fillRect(xt + gp, y - 11 * s, 3.5 * s, 22 * s);                  // mirror or sample
        g.fillStyle = "#30465f"; g.fillRect(xt + gp + 3.5 * s, y - 9 * s, 9 * s, 22 * s);             // carriage
      }
      cavity(tR, yR, gR, vR, gBase * LRv / LSREF + farPx + 16 * s);
      cavity(tS, yS, gS, vS, gBase * 1.2 + 14 * s);
      if (LR > 1.3 * LRv) { // break marks: the long reference gap is not to scale
        var bx0 = tR + gR * 0.55; g.strokeStyle = TXT; g.lineWidth = 1.2 * s; g.beginPath();
        g.moveTo(bx0 - 4 * s, yR + 6 * s); g.lineTo(bx0, yR - 6 * s); g.moveTo(bx0 + 1 * s, yR + 6 * s); g.lineTo(bx0 + 5 * s, yR - 6 * s); g.stroke();
      }
      mono(g, s, fs - 0.5);
      var lr = LR < 2e6 ? (LR / 1000).toFixed(1) + " µm" : (LR / 1e6).toFixed(1) + " mm";
      g.fillStyle = TXT; g.fillText((wide ? "reference cavity · L_R ≈ " : "ref. L_R ≈ ") + lr + (wide ? " · FSR_R " + fsrRn.toFixed(3) + " nm" : ""), tR - 14 * s, yR - 15 * s);
      var sl = wide ? "sensing cavity · target on nano stage" : "sensing cavity";
      var lt = mode ? "L_S = " + (L / 1000).toFixed(1) + " µm" : "L_S ≈ " + (LS0 / 1000).toFixed(2) + " µm + " + dL.toFixed(0) + " nm";
      var lx = tS + gS + 18 * s;
      if (wide && lx + 250 * s < xI1) { g.fillText(sl, lx, yS - 3 * s); g.fillStyle = mode ? CYAN : AMBER; g.fillText(lt, lx, yS + 10 * s); if (!mode) { g.fillStyle = "rgba(230,237,246,.5)"; mono(g, s, 9); g.fillText("motion enlarged", lx, yS + 22 * s); } }
      else { rtext(g, sl, xC2 - 8 * s, yS - 3 * s); g.fillStyle = mode ? CYAN : AMBER; rtext(g, lt, xC2 - 8 * s, yS + 10 * s); }

      /* ---------- B: spectra, R_C = R_R + R_S ---------- */
      var bx = B[0] + 10 * s, bw = B[2] - 20 * s, NPX = Math.max(2, Math.round(bw)), X = function (l) { return bx + (l - B0) / (B1 - B0) * bw; };
      function curve(f, top, hgt, color, w) {
        g.strokeStyle = color; g.lineWidth = w * s; g.beginPath();
        for (var i = 0; i <= NPX; i++) { var l = B0 + (B1 - B0) * i / NPX, y = top + hgt * (1 - f(l)); i ? g.lineTo(bx + bw * i / NPX, y) : g.moveTo(bx, y); }
        g.stroke();
      }
      var pR = 4 * Math.PI * LR, pS = 4 * Math.PI * L, pS0 = 4 * Math.PI * LS0;
      var dip0 = 2 * D / (kD + 0.5), dip = 2 * (D + dL) / (kD + 0.5), dlS = 1550 * dL / LS0, dlC = dip - dip0, fsrC = dip * dip / (2 * (D + dL)), fsrC0 = FSRR * fsrS / del;
      var inS = dip + fsrC / 2 <= B1 - 1 ? dip + fsrC / 2 : dip - fsrC / 2, band = bw * FSRR / (B1 - B0);
      frameBox(g, s, B, wide ? "reflection spectra · R_C = R_R + R_S" : "spectra · R_C = R_R + R_S", null);
      mono(g, s, 9); g.fillStyle = "rgba(230,237,246,.5)";
      g.fillText("1525 nm", bx, B[1] + B[3] - 5 * s); rtext(g, "1570 nm", bx + bw, B[1] + B[3] - 5 * s);
      var bandLab = aV > 0.5 && dip > B0 + 2 && dip < B1 - 2, near = function (l) { return Math.abs(X(l) - X(1550)) < 44 * s; };
      g.textAlign = "center"; if (!(bandLab && (near(dip) || near(inS)))) g.fillText("1550", X(1550), B[1] + B[3] - 5 * s); g.textAlign = "left";
      var top0 = B[1] + 22 * s, hAll = B[3] - 40 * s, rs = hAll * 0.25, r1 = top0, r2 = r1 + rs, r3 = r2 + rs, h3 = hAll - 2 * rs, ch = rs - 15 * s;
      // comb bands: out of step at the dip, in step half an envelope period away (nanoscale mode)
      if (aV > 0.02) {
        g.globalAlpha = aV;
        if (dip > B0 && dip < B1) { g.fillStyle = "rgba(242,160,61,.10)"; g.fillRect(X(dip) - band / 2, r1 + 2 * s, band, hAll - 4 * s); }
        if (inS > B0 && inS < B1) { g.fillStyle = "rgba(79,209,224,.07)"; g.fillRect(X(inS) - band / 2, r1 + 2 * s, band, hAll - 4 * s); }
        g.globalAlpha = 1;
      }
      curve(function (l) { return 0.5 + 0.5 * vR * Math.cos(pR / l); }, r1 + 12 * s, ch, "rgba(230,237,246,.6)", 1);
      curve(function (l) { return 0.5 + 0.5 * vS * Math.cos(pS / l); }, r2 + 12 * s, ch, CYAN, 1);
      var t3 = r3 + 14 * s, hh3 = h3 - 18 * s;
      curve(function (l) { return 0.5 + 0.25 * (vR * Math.cos(pR / l) + vS * Math.cos(pS / l)); }, t3, hh3, "rgba(79,209,224,.75)", 1);
      function env(sg, base) { return function (l) { var c = Math.cos((base ? pS0 : pS) / l - pR / l); return 0.5 + sg * 0.25 * Math.sqrt(Math.max(0, vR * vR + vS * vS + 2 * vR * vS * c)); }; }
      g.setLineDash([5 * s, 4 * s]);
      if (aV > 0.02 && Math.abs(dL) > 0.5) { g.globalAlpha = aV; curve(env(1, true), t3, hh3, "rgba(230,237,246,.4)", 1); g.globalAlpha = 1; }
      curve(env(1, false), t3, hh3, AMBER, 1.8); curve(env(-1, false), t3, hh3, "rgba(242,160,61,.55)", 1.2);
      g.setLineDash([]);
      mono(g, s, 9.5); g.fillStyle = TXT;
      g.fillText((nar ? "reference · FSR_R " : "reference comb · FSR_R ") + fsrRn.toFixed(3) + " nm" + (vR < 0.2 ? (nar ? " · weak" : " · fine, weak fringes") : ""), bx, r1 + 8 * s);
      g.fillText((nar ? "sensing · " : "sensing comb · FSR_S ") + (LAM * LAM / (2 * L)).toFixed(3) + " nm", bx, r2 + 8 * s);
      g.fillText(aV > 0.5 ? (wide ? "sum · fine fringes, dashed envelope, period " + fsrC0.toFixed(1) + " nm" : "sum · period " + fsrC0.toFixed(1) + " nm") : (wide ? "sum · envelope faded, single-cavity fringes" : nar ? "sum · single cavity" : "sum · single-cavity fringes"), bx, r3 + 8 * s);
      if (aV > 0.02) {
        g.globalAlpha = aV;
        mono(g, s, 9); g.textAlign = "center"; var yAx = B[1] + B[3] - 5 * s, edge = function (l) { return X(l) > bx + 70 * s && X(l) < bx + bw - 70 * s; };
        if (bandLab && edge(dip)) { g.fillStyle = "rgba(242,160,61,.95)"; g.fillText("out of step", X(dip), yAx); }
        if (inS > B0 && inS < B1 && edge(inS)) { g.fillStyle = "rgba(79,209,224,.95)"; g.fillText("in step", X(inS), yAx); }
        g.textAlign = "left";
        var mo = Math.round(2 * LS0 / 1552), fr0 = 2 * LS0 / mo, fr1 = 2 * L / mo;   // one sensing fringe: rest and now
        g.strokeStyle = "rgba(230,237,246,.5)"; g.lineWidth = 1; g.setLineDash([2 * s, 2 * s]); g.beginPath(); g.moveTo(X(fr0), r2 + 11 * s); g.lineTo(X(fr0), r2 + 12 * s + ch); g.stroke(); g.setLineDash([]);
        g.strokeStyle = "#fff"; g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(X(fr1), r2 + 11 * s); g.lineTo(X(fr1), r2 + 12 * s + ch); g.stroke();
        var yb = t3 + hh3, xd = X(Math.min(B1, dip)), ya = t3 + hh3 * 0.62;
        g.strokeStyle = "rgba(230,237,246,.5)"; g.lineWidth = 1; g.setLineDash([2 * s, 2 * s]); g.beginPath(); g.moveTo(X(dip0), t3); g.lineTo(X(dip0), yb); g.stroke(); g.setLineDash([]);
        g.fillStyle = AMBER; g.beginPath(); g.moveTo(xd, yb - 4 * s); g.lineTo(xd - 4.5 * s, yb + 4 * s); g.lineTo(xd + 4.5 * s, yb + 4 * s); g.closePath(); g.fill();
        if (xd - X(dip0) > 8 * s) { g.strokeStyle = AMBER; g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(X(dip0), ya); g.lineTo(xd - 3 * s, ya); g.moveTo(xd - 7 * s, ya - 3 * s); g.lineTo(xd - 3 * s, ya); g.lineTo(xd - 7 * s, ya + 3 * s); g.stroke(); }
        mono(g, s, 9.5); g.fillStyle = "#fff"; rtext(g, (nar ? "Δλ_S " : "fringe Δλ_S ") + dlS.toFixed(3) + " nm", bx + bw, r2 + 8 * s);
        g.fillStyle = AMBER; rtext(g, (wide ? "envelope dip Δλ_C " : "dip Δλ_C ") + dlC.toFixed(2) + " nm", bx + bw, r3 + 8 * s);
        g.globalAlpha = 1;
      }
      if (aS > 0.02) { // microscale: two consecutive dips of the sum give FSR_S and L_S
        g.globalAlpha = aS;
        var mm = Math.floor(2 * L / 1550 - 0.5), la = 2 * L / (mm + 0.5), lb = 2 * L / (mm + 1.5); // two dips straddling 1550 nm
        var fsr = la - lb, xa = X(lb), xb = X(la), yt = t3 + 2 * s;
        g.strokeStyle = CYAN; g.lineWidth = 1.4 * s; g.setLineDash([3 * s, 3 * s]); g.beginPath(); g.moveTo(xa, yt); g.lineTo(xa, t3 + hh3 + 2 * s); g.moveTo(xb, yt); g.lineTo(xb, t3 + hh3 + 2 * s); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.moveTo(xa, yt); g.lineTo(xb, yt); g.stroke();
        mono(g, s, 9.5); g.fillStyle = CYAN; var ft = "FSR " + fsr.toFixed(3) + " nm", fx = xb + 6 * s; if (fx + g.measureText(ft).width > bx + bw) fx = xa - g.measureText(ft).width - 6 * s; g.fillText(ft, fx, yt + 10 * s);
        g.fillText("λi", xa - g.measureText("λi").width - 3 * s, t3 + hh3 + 2 * s); g.fillText("λi+1", xb + 3 * s, t3 + hh3 + 2 * s);
        rtext(g, (wide ? "L_S = λi·λi+1 / 2·FSR = " : "L_S = ") + (la * lb / (2 * fsr) / 1000).toFixed(1) + " µm", bx + bw, r3 + 8 * s);
        g.globalAlpha = 1;
      }

      /* ---------- C: tracked value against time ---------- */
      frameBox(g, s, C, mode ? "length from fringe spacing" : "shift from envelope dip", null);
      var cx = C[0] + 50 * s, cw = C[2] - 60 * s, ctop = C[1] + 40 * s, chh = C[3] - 60 * s, win = 12, tNow = lastT, lo = 1e9, hi = -1e9, k, j;
      for (k = 0; k < nH; k++) { j = (iH - 1 - k + NH) % NH; if (tNow - hT[j] > win) break; if (hSet[j] < lo) lo = hSet[j]; if (hSet[j] > hi) hi = hSet[j]; }
      if (hi < lo) { lo = mode ? L / 1000 : dL; hi = lo; }
      var mins = mode ? 50 : 40; if (hi - lo < mins) { var mv = (lo + hi) / 2; lo = mv - mins / 2; hi = mv + mins / 2; }
      var tstep = niceStep((hi - lo) / 2); lo = Math.floor(lo / tstep + 1e-9) * tstep; hi = Math.ceil(hi / tstep - 1e-9) * tstep; var nT = Math.round((hi - lo) / tstep);
      var Yc = function (v) { return ctop + chh - (v - lo) / (hi - lo) * chh; }, Xc = function (t) { return cx + cw - (tNow - t) / win * cw; };
      mono(g, s, 9); var un = mode ? " µm" : " nm";
      for (k = 0; k <= nT; k++) {
        var yy = ctop + chh * (1 - k / nT); g.strokeStyle = GRID; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, yy); g.lineTo(cx + cw, yy); g.stroke();
        if (nT <= 4 || k % 2 === 0) { g.fillStyle = "rgba(230,237,246,.55)"; rtext(g, String(Math.round(lo + k * tstep)) + (k === nT || k === 0 ? un : ""), cx - 4 * s, yy + 3.5 * s); }
      }
      g.fillText("last 12 s", cx, C[1] + C[3] - 6 * s);
      function series(arr, color, w, dash) {
        if (!nH) return; g.strokeStyle = color; g.lineWidth = w * s; if (dash) g.setLineDash(dash); g.beginPath(); var first = true;
        for (var q2 = nH - 1; q2 >= 0; q2--) { var jj = (iH - 1 - q2 + NH) % NH; if (tNow - hT[jj] > win) continue; var xq = Xc(hT[jj]), yq = Math.max(ctop - 2 * s, Math.min(ctop + chh + 2 * s, Yc(arr[jj]))); if (first) { g.moveTo(xq, yq); first = false; } else g.lineTo(xq, yq); }
        g.stroke(); g.setLineDash([]);
      }
      series(hMe, mode ? CYAN : AMBER, 1.2);
      series(hSet, "rgba(255,255,255,.7)", 1, [3 * s, 3 * s]);
      mono(g, s, 9.5); var lastMe = nH ? hMe[(iH - 1 + NH) % NH] : 0;
      var ct = stable < 0 ? "reconfiguring" : mode ? "set " + (L / 1000).toFixed(1) + " · read " + lastMe.toFixed(1) + " µm" : "set " + dL.toFixed(0) + " · read " + lastMe.toFixed(0) + " nm";
      g.fillStyle = mode ? CYAN : AMBER; g.fillText(ct, C[0] + 8 * s, C[1] + 29 * s);
      if (!mode && auto && stepK > 0) { g.fillStyle = "rgba(230,237,246,.6)"; rtext(g, stepK <= 5 ? "10 nm steps" : "100 nm steps", C[0] + C[2] - 8 * s, C[1] + C[3] - 6 * s); }
      if (mode && auto && stable === 1) { g.fillStyle = "rgba(230,237,246,.6)"; rtext(g, "100 µm steps", C[0] + C[2] - 8 * s, C[1] + C[3] - 6 * s); }

      /* ---------- E: active mode, range, sensitivity, resolution ---------- */
      var ex = E[0] + 8 * s, ey = E[1] + 32 * s, lh = 14 * s;
      if (!mode) {
        frameBox(g, s, E, wide ? "nanoscale mode · Vernier" : "nanoscale mode", null);
        mono(g, s, 9.5);
        var bwid = E[2] - 16 * s, full = 30, bar = function (v) { return Math.max(1.5 * s, Math.min(1, Math.abs(v) / full) * bwid); };
        g.fillStyle = "rgba(230,237,246,.08)"; g.fillRect(ex, ey - 6 * s, bwid, 6 * s); g.fillRect(ex, ey + 18 * s, bwid, 6 * s);
        g.fillStyle = "#fff"; g.fillRect(ex, ey - 6 * s, bar(dlS), 6 * s); g.fillStyle = AMBER; g.fillRect(ex, ey + 18 * s, bar(dlC), 6 * s);
        g.fillStyle = TXT; g.fillText("fringe shift " + dlS.toFixed(3) + " nm", ex, ey + 11 * s);
        g.fillText("dip shift " + dlC.toFixed(2) + " nm ≈ " + M.toFixed(1) + " × fringe", ex, ey + 35 * s);
        var yl = ey + 35 * s + lh + 2 * s;
        g.fillText("δ " + del.toFixed(3) + " nm · M = FSR_R/δ ≈ " + M.toFixed(1), ex, yl);
        g.fillText("sensitivity M·λ/L_S ≈ " + (S * 1000).toFixed(1) + " pm/nm", ex, yl + lh);
        g.fillText("range " + Math.max(10, Math.ceil(lod / 10) * 10) + "–" + vmax() + " nm · LOD 3σ/S ≈ " + lod.toFixed(0) + " nm", ex, yl + 2 * lh);
      } else {
        frameBox(g, s, E, wide ? "microscale mode · single cavity" : "microscale mode", null);
        mono(g, s, 9.5);
        var px = E[0] + E[2] * 0.6, pw = E[0] + E[2] - 10 * s - px, ptop = E[1] + 26 * s, ph = E[3] - 46 * s, fsrN = LAM * LAM / (2 * L);
        g.fillStyle = TXT;
        g.fillText("FSR_R " + fsrRn.toFixed(3) + " nm", ex, ey - 2 * s);
        g.fillText("FSR_S " + fsrN.toFixed(3) + " nm", ex, ey - 2 * s + lh);
        g.fillText("L = λiλi+1 / 2·FSR", ex, ey - 2 * s + 2 * lh);
        g.fillText("range 1–1000 µm", ex, ey - 2 * s + 3 * lh);
        g.fillText("resolution 0.2 µm", ex, ey - 2 * s + 4 * lh);
        g.fillText("dFSR/dL ≈ " + (-fsrN / (L / 1000) * 1000).toFixed(1) + " pm/µm", ex, ey - 2 * s + 5 * lh);
        var Xf = function (f) { return px + (f - 1) / 24 * pw; }, Yl = function (l) { return ptop + ph - (l - 50) / 950 * ph; };
        g.strokeStyle = GRID; g.lineWidth = 1; g.strokeRect(px, ptop, pw, ph);
        g.strokeStyle = "rgba(79,209,224,.7)"; g.lineWidth = 1.3 * s; g.beginPath();
        for (k = 0; k <= 60; k++) { var lq = 50 + 950 * k / 60, fq = LAM * LAM / (2 * lq * 1000); k ? g.lineTo(Xf(fq), Yl(lq)) : g.moveTo(Xf(fq), Yl(lq)); }
        g.stroke();
        g.fillStyle = AMBER; g.beginPath(); g.arc(Xf(fsrN), Yl(L / 1000), 3.5 * s, 0, 7); g.fill();
        mono(g, s, 8.5); g.fillStyle = "rgba(230,237,246,.55)"; rtext(g, "L 50–1000 µm", px + pw - 4 * s, ptop + 11 * s);
        rtext(g, "FSR 1–25 nm", px + pw, ptop + ph + 11 * s);
      }

      var rt = stable < 0 ? "Reconfiguring: reference mirror moving, L_R " + lr
        : mode ? "Microscale mode · L_S " + (L / 1000).toFixed(1) + " µm · FSR_S " + (LAM * LAM / (2 * L)).toFixed(3) + " nm · range 1–1000 µm · resolution 0.2 µm"
        : "Nanoscale mode · shift " + dL.toFixed(0) + " nm · envelope dip " + dlC.toFixed(2) + " nm · M " + M.toFixed(1) + " · " + (S * 1000).toFixed(1) + " pm/nm · range up to " + vmax() + " nm";
      if (rt !== lastRo) { lastRo = rt; ro.textContent = rt; }
    };
    animate(st, reduce, frameFn);
  };

  /* Acoustic-to-optical conversion in the metal-diaphragm cavity hydrophone (after Fig. 1 of Maurya et al., APL Eng. Phys. 2026):
     pressure wave -> diaphragm deflection -> cavity length change -> spectrum shift -> tracked wavelength -> FFT */
  Demos.acoustic = function (box, reduce) {
    box.classList.add("tall", "xxtall");
    var st = setup(box, "Acoustic pressure deflects a metal diaphragm, changing the length of a fibre cavity; the reflected spectrum shifts, a tracked peak wavelength follows the sound, and its FFT returns the acoustic frequency");
    var F = 2000, Pk = 1.0, L0 = 40, vo = readout(st), dirty = true;
    slider(st, "Acoustic frequency", 200, 16000, 50, F, function (v) { return v >= 1000 ? (v / 1000).toFixed(2) + " kHz" : v.toFixed(0) + " Hz"; }, function (v) { F = v; dirty = true; });
    slider(st, "Pressure amplitude", 0.1, 2, 0.05, Pk, function (v) { return v.toFixed(2) + " kPa"; }, function (v) { Pk = v; dirty = true; });
    slider(st, "Cavity length", 18, 80, 1, L0, function (v) { return v.toFixed(0) + " µm"; }, function (v) { L0 = v; dirty = true; });
    note(box, "Sound travelling through the liquid reaches a 90 µm metal foil glued over the 6 mm hole of a square flange and excites its fundamental mode. Behind the foil, the cleaved fibre in an FC connector ferrule faces it across an air cavity of length L. Light is partly reflected at the fibre tip (about 4%) and partly at the foil, and the two returning beams interfere, I = Iin² + Ir² + 2·Iin·Ir·cos(4πL/λ). When L changes the fringes shift. One fringe peak is tracked in real time, so the tracked wavelength follows the acoustic waveform and its FFT gives the frequency. The fringe spacing is FSR = λ²/2nL, and sensitivity grows with FSR (about 179 pm/kPa per nm of FSR), so cavity length sets the sensitivity. Time is slowed and the nanometre-scale foil deflection is enlarged for visibility.");
    var VIS = 0.9, lastT = 0, tv = 0, fftDb = null, fftF = 0, NB = 0, FMAX = 20000;
    function fsr() { return 1550 * 1550 / (2 * L0 * 1000); }       // nm, n = 1 (air cavity)
    function sens() { return 0.179 * fsr(); }                       // nm per kPa
    function mOrd() { return Math.round(2 * L0 * 1000 / 1536); }
    function peak(dL) { return 2 * (L0 * 1000 + dL) / mOrd(); }      // tracked fringe peak, nm
    function dLof(p) { return -sens() * p * (L0 * 1000) / peak(0); } // nm; positive pressure pushes the diaphragm in, cavity shortens
    function hash(i) { var x = Math.sin(i * 12.9898) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }
    function computeFFT() {
      var fs = 48000, N = 2048, A = sens() * Pk, re, im, k, n, x = new Float64Array(N);
      for (n = 0; n < N; n++) x[n] = A * Math.sin(2 * Math.PI * F * n / fs) + 0.004 * A * hash(n + 7) + 0.0006 * hash(n * 3 + 1);
      var m = 0; for (n = 0; n < N; n++) m += x[n]; m /= N;
      NB = Math.floor(FMAX / (fs / N)); fftDb = new Float32Array(NB); var mx = 1e-12;
      for (k = 1; k < NB; k++) { re = 0; im = 0; var w = 2 * Math.PI * k / N; for (n = 0; n < N; n++) { var h = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / (N - 1)), v = (x[n] - m) * h; re += v * Math.cos(w * n); im -= v * Math.sin(w * n); } fftDb[k] = Math.hypot(re, im); if (fftDb[k] > mx) { mx = fftDb[k]; fftF = k * fs / N; } }
      for (k = 1; k < NB; k++) fftDb[k] = Math.max(-70, 20 * Math.log10(fftDb[k] / mx + 1e-9));
      // refine the peak with a parabola through the three highest bins
      var kp = Math.round(fftF / (fs / N)); if (kp > 1 && kp < NB - 1) { var a = fftDb[kp - 1], b = fftDb[kp], c = fftDb[kp + 1], d = 0.5 * (a - c) / (a - 2 * b + c || 1); fftF = (kp + d) * fs / N; }
    }
    animate(st, reduce, function (time) {
      var dt = reduce ? 0 : Math.min(0.05, Math.max(0, time - lastT)); lastT = time; tv += dt; if (reduce) tv = 0.28 / VIS;
      if (dirty) { computeFFT(); dirty = false; }
      var g = st.g, s = st.s, W = st.W, H = st.H, narrow = W / s < 520;
      g.fillStyle = "#050c17"; g.fillRect(0, 0, W, H); mono(g, s, 9.5);
      var ph = 2 * Math.PI * VIS * tv, pNow = Pk * Math.sin(ph), dL = dLof(pNow), lam0 = peak(0), lam = peak(dL), dlam = lam - lam0;
      var badge = function (n, x, y, label) { g.fillStyle = AMBER; g.beginPath(); g.arc(x, y, 6.5 * s, 0, 7); g.fill(); g.fillStyle = "#050c17"; g.textAlign = "center"; g.fillText(String(n), x, y + 3.3 * s); g.textAlign = "left"; if (label) { g.fillStyle = TXT; g.fillText(label, x + 10 * s, y + 3.3 * s); } };
      // ---------- top: the real sensor in see-through cross-section, sound arriving from the water ----------
      // after Fig. S1: FC connector sensing head (ferrule with cleaved fibre) mated to a square flange; 90 µm metal foil over a 6 mm hole
      var tY0 = 24 * s, devY1 = narrow ? H * 0.25 : H * 0.46, tY1 = narrow ? H * 0.45 : devY1;
      var cy = (tY0 + devY1) / 2 + 2 * s, half = (devY1 - tY0) / 2 - 2 * s, hh = half * 0.5, fo = half * 0.92;
      var devR = narrow ? W - 8 * s : W * 0.6, wx0 = 8 * s, uu = (devR - wx0) / 100;
      var xf = wx0 + 34 * uu, fl = 6 * uu, xt = xf + fl;
      g.fillStyle = "rgba(40,110,170,.18)"; g.fillRect(wx0, tY0, xf - wx0, devY1 - tY0);
      // pressure wave travelling towards the foil: p(x, t) = sin(ωt − k(x − x_foil)); at the foil it equals the live pressure
      var lamD = (xf - wx0) / (1.2 + F / 3000), kx = 2 * Math.PI / lamD;
      for (var xx = wx0; xx < xf - 1 * s; xx += 3 * s) {
        var pr = Math.sin(ph - kx * (xx - xf)), a2 = 0.1 + 0.5 * Math.max(0, pr);
        g.fillStyle = "rgba(240,90,70," + a2.toFixed(2) + ")";
        for (var yy = tY0 + 4 * s; yy < devY1 - 2 * s; yy += 5 * s) g.fillRect(xx, yy, 1.6 * s, 1.6 * s);
      }
      g.strokeStyle = "#6aa8ff"; g.lineWidth = 1.6 * s; g.beginPath();
      for (xx = wx0; xx <= xf - 2 * s; xx += 2 * s) { var yv = cy - Math.sin(ph - kx * (xx - xf)) * hh * 0.9; xx === wx0 ? g.moveTo(xx, yv) : g.lineTo(xx, yv); }
      g.stroke();
      g.strokeStyle = "rgba(230,237,246,.7)"; g.lineWidth = 1.2 * s;
      for (var ar = 0; ar < 3; ar++) { var axp = wx0 + (xf - wx0) * (0.2 + 0.3 * ar), ayp = devY1 - 7 * s; g.beginPath(); g.moveTo(axp - 8 * s, ayp); g.lineTo(axp + 4 * s, ayp); g.moveTo(axp + 1 * s, ayp - 3 * s); g.lineTo(axp + 4 * s, ayp); g.lineTo(axp + 1 * s, ayp + 3 * s); g.stroke(); }
      badge(1, wx0 + 8 * s, tY0 - 11 * s, narrow ? "sound in" : "sound arrives");
      // square flange (see-through metal) with the foil glued on its water side
      var metal = function (x, y, w, h) { var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, "rgba(150,162,176,.55)"); gr.addColorStop(0.5, "rgba(225,232,240,.45)"); gr.addColorStop(1, "rgba(120,132,146,.55)"); g.fillStyle = gr; g.fillRect(x, y, w, h); g.strokeStyle = "rgba(230,237,246,.6)"; g.lineWidth = 1 * s; g.strokeRect(x, y, w, h); };
      metal(xf, cy - fo, fl, fo - hh); metal(xf, cy + hh, fl, fo - hh);
      g.fillStyle = "rgba(230,237,246,.04)"; g.fillRect(xf, cy - hh, fl, 2 * hh);
      // stiff 90 µm metal foil, clamped flat on the flange; only a small deflection at the centre of the hole (clamped-plate mode shape)
      var bowM = pNow / (Pk || 1) * Math.min(1, Pk + 0.25) * 2.6 * s, ft = 3.2 * s, xfb = xf - 1.6 * s;
      g.fillStyle = "rgba(242,160,61,.35)"; g.fillRect(xfb, cy - fo, 1.6 * s, fo - hh); g.fillRect(xfb, cy + hh, 1.6 * s, fo - hh);
      var plate = function (x0, yA, yB, c0, half, t, d) { var off = function (y) { var r = (y - c0) / half; return Math.abs(r) < 1 ? d * Math.pow(1 - r * r, 2) : 0; }; var n = 48, y;
        g.beginPath(); for (var j = 0; j <= n; j++) { y = yA + (yB - yA) * j / n; j ? g.lineTo(x0 - t + off(y), y) : g.moveTo(x0 - t + off(y), y); } for (j = n; j >= 0; j--) { y = yA + (yB - yA) * j / n; g.lineTo(x0 + off(y), y); } g.closePath();
        var gm = g.createLinearGradient(x0 - t, 0, x0, 0); gm.addColorStop(0, "rgba(170,182,196,.95)"); gm.addColorStop(0.5, "rgba(240,244,248,.95)"); gm.addColorStop(1, "rgba(140,152,166,.95)"); g.fillStyle = gm; g.fill(); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 0.8 * s; g.stroke(); return off; };
      plate(xfb, cy - fo, cy + fo, cy, hh, ft, bowM);
      badge(2, xf - 1 * s, tY0 - 11 * s, narrow ? "" : "diaphragm");
      // FC sensing head, drawn see-through: coupling nut, body, crimp sleeve, boot, cable; ferrule and fibre visible inside
      var nh = Math.min(fo * 0.98, hh * 1.7), ghost = function (x, y, w, h, fill) { g.fillStyle = fill || "rgba(200,212,226,.09)"; g.fillRect(x, y, w, h); g.strokeStyle = "rgba(220,230,240,.45)"; g.lineWidth = 1 * s; g.strokeRect(x, y, w, h); };
      ghost(xt, cy - nh, 20 * uu, 2 * nh);
      g.strokeStyle = "rgba(220,230,240,.14)"; for (var kn = 1; kn < 10; kn++) { var xk = xt + 20 * uu * kn / 10; g.beginPath(); g.moveTo(xk, cy - nh); g.lineTo(xk, cy + nh); g.stroke(); }
      ghost(xt + 20 * uu, cy - nh * 0.62, 12 * uu, 2 * nh * 0.62);
      ghost(xt + 32 * uu, cy - nh * 0.36, 6 * uu, 2 * nh * 0.36);
      var bx0 = xt + 38 * uu, bx1 = xt + 54 * uu;
      g.fillStyle = "rgba(235,110,60,.22)"; g.strokeStyle = "rgba(240,140,90,.7)"; g.beginPath(); g.moveTo(bx0, cy - nh * 0.4); g.lineTo(bx1, cy - nh * 0.18); g.lineTo(bx1, cy + nh * 0.18); g.lineTo(bx0, cy + nh * 0.4); g.closePath(); g.fill(); g.stroke();
      for (var rb = 1; rb < 6; rb++) { var xr2 = bx0 + (bx1 - bx0) * rb / 6, hr = nh * (0.4 - 0.22 * rb / 6); g.beginPath(); g.moveTo(xr2, cy - hr); g.lineTo(xr2, cy + hr); g.stroke(); }
      g.fillStyle = "rgba(232,212,104,.35)"; g.fillRect(bx1, cy - 2.4 * s, devR - bx1, 4.8 * s);
      var fr = hh * 0.42;
      g.fillStyle = "rgba(245,245,240,.28)"; g.fillRect(xt, cy - fr, 30 * uu, 2 * fr); g.strokeStyle = "rgba(245,245,240,.75)"; g.strokeRect(xt, cy - fr, 30 * uu, 2 * fr);
      g.fillStyle = "rgba(150,200,240,.35)"; g.fillRect(xt, cy - 1.8 * s, devR - xt, 3.6 * s);
      g.strokeStyle = "rgba(255,120,90,.95)"; g.lineWidth = 1 * s; g.beginPath(); g.moveTo(xt, cy); g.lineTo(devR, cy); g.stroke();
      g.strokeStyle = "rgba(190,230,255,.95)"; g.lineWidth = 1.6 * s; g.beginPath(); g.moveTo(xt, cy - fr); g.lineTo(xt, cy + fr); g.stroke();
      // light: in along the core, part reflected at the cleaved tip, the rest crosses the cavity and returns from the foil
      var dia = xfb + bowM;
      // red pulses run in along the fibre, leave the tip, cross the air gap, bounce off the foil and couple back into the tip
      // (the gap is drawn on a stretched time scale so the bounce is visible)
      var Lf = devR - xt, Lc = Math.max(1, xt - dia), CW = Math.max(1, Lf * 0.55 / Lc), tot = 2 * Lf + 2 * Lc * CW;
      for (var pp = 0; pp < 6; pp++) {
        var d = ((tv * 0.45 + pp / 6) % 1) * tot, px, py, out = false, al = 0.95;
        if (d < Lf) { px = devR - d; py = cy - 1 * s; }
        else if (d < Lf + Lc * CW) { px = xt - (d - Lf) / CW; py = cy - 1 * s; }
        else if (d < Lf + 2 * Lc * CW) { px = dia + (d - Lf - Lc * CW) / CW; py = cy + 1 * s; out = true; }
        else { px = xt + (d - Lf - 2 * Lc * CW); py = cy + 1 * s; out = true; }
        // colours match the zoom: red light reaches the foil and returns red, amber tip reflection, white sum heading back to the detector
        var nearFoil = Math.abs(px - dia) < 2.5 * s, inFibreOut = out && px >= xt;
        if (nearFoil) { g.fillStyle = "rgba(255,110,80,.4)"; g.beginPath(); g.arc(dia, cy, 4.5 * s, 0, 7); g.fill(); }
        g.fillStyle = !out ? "rgba(255,90,60,.95)" : (inFibreOut ? "#ffffff" : "rgba(255,90,60,.95)"); g.beginPath(); g.arc(px, py, (inFibreOut ? 2.2 : 1.9) * s, 0, 7); g.fill();
        if (d > Lf && d < 2 * Lf) { g.fillStyle = AMBER; g.beginPath(); g.arc(xt + (d - Lf), cy + 1 * s, 1.5 * s, 0, 7); g.fill(); }
      }
      if (!narrow) {
        g.fillStyle = "rgba(230,237,246,.55)"; g.textAlign = "center";
        g.textAlign = "right"; g.fillText("flange", xt - 1 * s, devY1 + 10 * s); g.textAlign = "left"; g.fillText("ferrule · FC connector", xt + 3 * s, devY1 + 10 * s);
        g.textAlign = "center"; g.fillText("boot", (bx0 + bx1) / 2, devY1 + 10 * s); g.textAlign = "left";
      }
      // zoom: the two reflections and their interference
      var ix0 = narrow ? 8 * s : W * 0.635, ix1 = W - 8 * s, iy0 = narrow ? devY1 + 22 * s : tY0, iy1 = narrow ? tY1 - 4 * s : devY1;
      g.strokeStyle = "rgba(230,237,246,.18)"; g.setLineDash([2 * s, 3 * s]); g.beginPath();
      if (narrow) { g.moveTo(xf, cy + hh); g.lineTo(ix0, iy0); g.moveTo(xt, cy + hh); g.lineTo(ix1, iy0); } else { g.moveTo(xt, cy - hh); g.lineTo(ix0, iy0); g.moveTo(xt, cy + hh); g.lineTo(ix0, iy1); }
      g.stroke(); g.setLineDash([]);
      g.fillStyle = "#08121f"; g.fillRect(ix0, iy0, ix1 - ix0, iy1 - iy0); g.strokeStyle = "rgba(230,237,246,.3)"; g.lineWidth = 1 * s; g.strokeRect(ix0, iy0, ix1 - ix0, iy1 - iy0);
      var iw = ix1 - ix0, xT = ix0 + iw * 0.4, bowI = bowM / (2.6 * s) * 3 * s, xF = ix0 + 20 * s + bowI, iyc = (iy0 + iy1) / 2 + 5 * s, rowH = Math.min(11 * s, (iy1 - iy0 - 26 * s) / 4.4);
      g.fillStyle = "rgba(150,200,240,.10)"; g.fillRect(xT, iy0 + 16 * s, ix1 - 2 * s - xT, iy1 - iy0 - 20 * s);
      g.strokeStyle = "rgba(190,230,255,.9)"; g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(xT, iy0 + 16 * s); g.lineTo(xT, iy1 - 4 * s); g.stroke();
      plate(ix0 + 20 * s, iy0 + 16 * s, iy1 - 4 * s, (iy0 + iy1) / 2 + 6 * s, (iy1 - iy0) / 2, 6 * s, bowI);
      var phiT = 4 * Math.PI * (L0 * 1000 + dL) / 1550, phi = ((phiT % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      var kd = 2 * Math.PI / (20 * s), wd = 5, amp = rowH * 0.36, t5 = tv * wd;
      var wave = function (xa, xb, y, col, fn, lw) { g.strokeStyle = col; g.lineWidth = (lw || 1.3) * s; g.beginPath(); for (var x = xa; x <= xb; x += 1.2 * s) { var v = fn(x); x === xa ? g.moveTo(x, y - v * amp) : g.lineTo(x, y - v * amp); } g.stroke(); };
      // two returning beams only: the foil reflection crosses the cavity, passes the tip and superimposes on the tip reflection inside the fibre
      amp = Math.min(rowH * 0.75, (iy1 - iy0) * 0.13); var yW = iyc - 2 * s, Asum = Math.sqrt(2 + 2 * Math.cos(phi));
      var RED = "rgba(255,90,60,.95)", aT = function (x) { return t5 + kd * xT - kd * (x - xT); };
      wave(xF, ix1 - 3 * s, yW, RED, function (x) { return Math.sin(aT(x) - phi); }, 1.5);
      wave(xT, ix1 - 3 * s, yW, AMBER, function (x) { return Math.sin(aT(x)); }, 1.5);
      // after the tip both reflections travel together; their sum is the interference signal sent to the detector
      wave(xT, ix1 - 3 * s, yW, "rgba(255,255,255,.95)", function (x) { return Math.sin(aT(x)) + Math.sin(aT(x) - phi); }, 2.2);
      g.fillStyle = AMBER; g.beginPath(); g.arc(xT, yW - Math.sin(aT(xT)) * amp, 2.2 * s, 0, 7); g.fill();
      g.fillStyle = RED; g.beginPath(); g.arc(xF, yW - Math.sin(aT(xF) - phi) * amp, 2.2 * s, 0, 7); g.fill();
      var arr = function (x, y, col) { g.strokeStyle = col; g.lineWidth = 1.2 * s; g.beginPath(); g.moveTo(x - 8 * s, y); g.lineTo(x, y); g.moveTo(x - 3 * s, y - 3 * s); g.lineTo(x, y); g.lineTo(x - 3 * s, y + 3 * s); g.stroke(); };
      arr((xF + xT) / 2 + 4 * s, yW + amp + 7 * s, RED); arr(ix1 - 8 * s, yW + amp + 7 * s, "rgba(230,237,246,.7)");
      g.fillStyle = "rgba(230,237,246,.6)"; var lx = (xF + xT) / 2;
      g.textAlign = "center"; if (!narrow) g.fillText("L", lx, iy1 - 20 * s); g.textAlign = "left";
      var lgx = xF + 8 * s, lgy = iy1 - 6 * s;
      [["tip", AMBER], ["foil", RED], ["sum", "#fff"], [phi < 1 || phi > 5.28 ? "in phase" : (phi > 2.14 && phi < 4.14 ? "cancelling" : "partial"), "rgba(230,237,246,.75)"]].forEach(function (lg) { g.fillStyle = lg[1]; g.fillText(lg[0], lgx, lgy); lgx += g.measureText(lg[0] + "  ").width; });
      badge(3, ix0 + 9 * s, iy0 + 9 * s, "Δφ = 4πL/λ = " + phi.toFixed(2) + " rad");
      var bwI = 34 * s, bxI = ix1 - bwI - 6 * s, byI = iy0 + 6 * s;
      g.fillStyle = "rgba(230,237,246,.1)"; g.fillRect(bxI, byI, bwI, 5 * s); g.fillStyle = "#fff"; g.fillRect(bxI, byI, bwI * Asum * Asum / 4, 5 * s);
      g.fillStyle = "rgba(230,237,246,.55)"; g.textAlign = "right"; g.fillText("I", bxI - 3 * s, byI + 5 * s); g.textAlign = "left";
      // ---------- bottom panels ----------
      var bY0 = tY1 + 34 * s, x0 = 8 * s, x3 = W - 8 * s, gp = 14 * s, pS, pT, pF, rS, rB;
      if (narrow) { var mid = bY0 + (H - 14 * s - bY0) * 0.48; rS = [bY0, mid - 14 * s]; rB = [mid + 26 * s, H - 14 * s]; pS = [x0, x3]; pT = [x0, (x0 + x3) / 2 - gp / 2]; pF = [(x0 + x3) / 2 + gp / 2, x3]; }
      else { rS = rB = [bY0, H - 16 * s]; var w3 = (x3 - x0 - 2 * gp) / 3; pS = [x0, x0 + w3]; pT = [x0 + w3 + gp, x0 + 2 * w3 + gp]; pF = [x0 + 2 * w3 + 2 * gp, x3]; }
      g.strokeStyle = GRID; g.lineWidth = 1 * s; g.strokeRect(pS[0], rS[0], pS[1] - pS[0], rS[1] - rS[0]); g.strokeRect(pT[0], rB[0], pT[1] - pT[0], rB[1] - rB[0]); g.strokeRect(pF[0], rB[0], pF[1] - pF[0], rB[1] - rB[0]);
      // (4) output spectrum: rest (dashed) and live, tracked peak
      var l0 = 1500, l1 = 1600, SX = function (l) { return pS[0] + (pS[1] - pS[0]) * (l - l0) / (l1 - l0); };
      var spec = function (Lnm, l) { var env = Math.exp(-Math.pow((l - 1550) / 55, 2)); return env * (0.5 + 0.42 * Math.cos(4 * Math.PI * Lnm / l)); };
      var sy = function (v) { return rS[1] - 4 * s - v * (rS[1] - rS[0] - 16 * s); };
      [[L0 * 1000, "rgba(140,220,120,.7)", true], [L0 * 1000 + dL, "#5a8cff", false]].forEach(function (cv) {
        g.strokeStyle = cv[1]; g.lineWidth = 1.4 * s; if (cv[2]) g.setLineDash([3 * s, 3 * s]); g.beginPath();
        for (var l = l0; l <= l1; l += 0.25) { var yv2 = sy(spec(cv[0], l)); l === l0 ? g.moveTo(SX(l), yv2) : g.lineTo(SX(l), yv2); }
        g.stroke(); g.setLineDash([]);
      });
      var yk = sy(spec(L0 * 1000 + dL, lam));
      g.strokeStyle = AMBER; g.setLineDash([2 * s, 2 * s]); g.beginPath(); g.moveTo(SX(lam), yk); g.lineTo(SX(lam), rS[1]); g.stroke(); g.setLineDash([]);
      g.fillStyle = AMBER; g.beginPath(); g.arc(SX(lam), yk, 2.8 * s, 0, 7); g.fill();
      badge(4, pS[0] + 7 * s, rS[0] - 11 * s, "spectrum · FSR " + fsr().toFixed(1) + " nm");
      g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("1500", pS[0] + 2 * s, rS[1] + 11 * s); g.textAlign = "right"; g.fillText("1600 nm", pS[1], rS[1] + 11 * s); g.textAlign = "left";
      // (5) tracked wavelength vs true time; playback slowed
      var nCyc = 3, Tw = nCyc / F, phT = ph / (2 * Math.PI * F); // current true time within the waveform
      var A = sens() * Pk, ty = (rB[0] + rB[1]) / 2, tsy = (rB[1] - rB[0]) / 2 - 8 * s, ymax = Math.max(1, A * 1.15);
      g.strokeStyle = GRID; g.beginPath(); g.moveTo(pT[0], ty); g.lineTo(pT[1], ty); g.stroke();
      g.strokeStyle = CYAN; g.lineWidth = 1.4 * s; g.beginPath();
      for (var i = 0; i <= 160; i++) { var tt = phT - Tw + Tw * i / 160, v = -A * Math.sin(2 * Math.PI * F * tt) + 0.01 * A * hash(Math.round(tt * 48000)); var px = pT[0] + (pT[1] - pT[0]) * i / 160, py = ty - v / ymax * tsy; i ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke(); g.fillStyle = AMBER; g.beginPath(); g.arc(pT[1], ty - dlam / ymax * tsy, 2.8 * s, 0, 7); g.fill();
      badge(5, pT[0] + 7 * s, rB[0] - 11 * s, narrow ? "δλ(t)" : "tracked δλ(t)");
      g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("±" + (A >= 10 ? A.toFixed(0) : A.toFixed(1)) + " nm", pT[0] + 3 * s, rB[0] + 11 * s);
      g.textAlign = "right"; g.fillText((Tw * 1000).toFixed(Tw < 0.002 ? 2 : 1) + " ms", pT[1], rB[1] + 11 * s); g.textAlign = "left";
      // (6) FFT of the tracked signal
      if (fftDb) {
        var FX = function (f) { return pF[0] + (pF[1] - pF[0]) * f / FMAX; }, fy = function (d) { return rB[1] - 3 * s - (d + 70) / 70 * (rB[1] - rB[0] - 16 * s); };
        g.strokeStyle = "#e6edf6"; g.lineWidth = 1.1 * s; g.beginPath();
        for (var k2 = 1; k2 < NB; k2++) { var fx = FX(k2 * 48000 / 2048), fyv = fy(fftDb[k2]); k2 === 1 ? g.moveTo(fx, fyv) : g.lineTo(fx, fyv); }
        g.stroke();
        g.fillStyle = AMBER; g.textAlign = FX(fftF) > (pF[0] + pF[1]) / 2 ? "right" : "left"; g.fillText((fftF / 1000).toFixed(2) + " kHz", FX(fftF) + (g.textAlign === "left" ? 4 : -4) * s, rB[0] + 22 * s); g.textAlign = "left";
        g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("0", pF[0] + 2 * s, rB[1] + 11 * s); g.textAlign = "right"; g.fillText("20 kHz", pF[1], rB[1] + 11 * s); g.textAlign = "left";
      }
      badge(6, pF[0] + 7 * s, rB[0] - 11 * s, "FFT");
      if (!narrow) { g.fillStyle = "rgba(230,237,246,.5)"; g.textAlign = "right"; g.fillText("slowed ×" + Math.round(F / VIS).toLocaleString("en-GB") + " · deflection exaggerated", W - 8 * s, 12 * s); g.textAlign = "left"; }
      vo.textContent = "p " + (pNow >= 0 ? "+" : "−") + Math.abs(pNow).toFixed(2) + " kPa · δL " + (dL >= 0 ? "+" : "−") + Math.abs(dL).toFixed(0) + " nm · δλ " + (dlam >= 0 ? "+" : "−") + Math.abs(dlam).toFixed(2) + " nm · " + (sens()).toFixed(1) + " nm/kPa · FFT " + (fftF / 1000).toFixed(2) + " kHz";
    });
  };

  /* Minnaert resonance of a gas bubble in water */
  Demos.minnaert = function (box, reduce) {
    var st = setup(box, "A pulsating bubble and its Minnaert resonance frequency");
    var R = 1.0, fo = readout(st);
    slider(st, "Bubble radius", 0.2, 5, 0.05, R, function (v) { return v.toFixed(2) + " mm"; }, function (v) { R = v; });
    note(box, "A bubble rings at the Minnaert frequency f = (1/2πR)·√(3γP₀/ρ), about 3.3 kHz for a 1 mm bubble in water at one atmosphere. A fibre hydrophone hears this as a short decaying tone.");
    var gamma = 1.4, P0 = 101325, rho = 998;
    animate(st, reduce, function (time) {
      var f = Math.sqrt(3 * gamma * P0 / rho) / (2 * Math.PI * R * 1e-3);
      fo.textContent = "f ≈ " + (f >= 1000 ? (f / 1000).toFixed(2) + " kHz" : f.toFixed(0) + " Hz");
      var g = st.g, s = st.s, W = st.W, H = st.H;
      axes(st, "time →", "pressure");
      var cx = W * 0.18, cy = H * 0.5, period = 1.6, ph = reduce ? 0.15 : (time % period);
      var vis = 0.6 + 6 / (R + 0.6);           // slow the visible oscillation for display
      var amp = Math.exp(-ph * 3) * Math.sin(2 * Math.PI * vis * ph);
      var rad = (10 + R * 7) * s * (1 + 0.18 * amp);
      var gr = g.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, rad * 0.1, cx, cy, rad);
      gr.addColorStop(0, "rgba(230,250,255,.9)"); gr.addColorStop(1, "rgba(79,209,224,.15)");
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.fill();
      g.strokeStyle = CYAN; g.lineWidth = 1.2 * s; g.stroke();
      for (var k = 0; k < 3; k++) {
        var rr = rad + ((ph * 90 + k * 26) % 78) * s;
        g.strokeStyle = "rgba(79,209,224," + (0.4 * (1 - (rr - rad) / (78 * s))).toFixed(2) + ")";
        g.beginPath(); g.arc(cx, cy, rr, -0.6, 0.6); g.stroke();
      }
      var x0 = W * 0.36, y0 = H * 0.5;
      g.strokeStyle = AMBER; g.lineWidth = 1.8 * s; g.beginPath();
      var cycles = 4 + 26 / (R + 0.3);
      for (var x = x0; x <= W - 10 * s; x += 2) {
        var u = (x - x0) / (W - x0), y = y0 - Math.exp(-u * 4) * Math.sin(2 * Math.PI * cycles * u) * H * 0.3;
        x === x0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
      g.strokeStyle = "rgba(242,160,61,.3)"; g.setLineDash([4 * s, 4 * s]); g.beginPath();
      g.moveTo(x0 + (ph / period) * (W - x0 - 10 * s), H * 0.12); g.lineTo(x0 + (ph / period) * (W - x0 - 10 * s), H * 0.88); g.stroke(); g.setLineDash([]);
    });
  };

  /* Fibre-tip Fabry-Perot surface imaging, following Maurya, Bartarya and Jha, J. Phys. D 58, 325102 (2025):
     cleaved SMF-28 tip held 500 µm above the sample, 256-pixel spectrum at 175 pm, spline interpolation,
     FSR from consecutive dips, L = λiλi+1 / (2n·FSR), z = L0 − L, raster scan builds the X, Y, Z matrix */
  Demos.profile = function (box, reduce) {
    box.classList.add("tall", "xxxtall");
    var st = setup(box, "A fibre tip held 500 micrometres above a calibration grid; the stage raster-scans the grid, each spectrum gives a free spectral range and a cavity length, and the heights fill a two-dimensional map and a line profile");
    var N = 64, SPAN = 500, L0 = 500, PITCH = 130, DUTY = 0.42, STEP = 7.5, RAMP = 10, NREF = 1;
    var SPEEDS = [["Slow", 4], ["Normal", 32], ["Fast", 256]], rate = 4, ro = readout(st);
    var seg = el("div", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Scan speed");
    seg.appendChild(el("span", "lab", "Scan speed"));
    var sbtn = SPEEDS.map(function (sp0) {
      var b = el("button", null, sp0[0]); b.type = "button"; b.setAttribute("aria-pressed", sp0[1] === rate ? "true" : "false");
      b.addEventListener("click", function () { rate = sp0[1]; sbtn.forEach(function (x, i) { x.setAttribute("aria-pressed", SPEEDS[i][1] === rate ? "true" : "false"); }); });
      seg.appendChild(b); return b;
    });
    st.ctl.insertBefore(seg, ro);
    note(box, "The cleaved end face of an SMF-28 fibre (about 3.5% reflection) and the sample surface form a low-finesse Fabry-Perot cavity. The tip stays 500 µm above the sample, where the effective spot is about 6.8 µm, while a 3-axis stage moves the sample in a raster pattern. At each point the 256-pixel spectrum (175 pm spacing) is spline-interpolated, and consecutive dips λi and λi+1 give FSR = λiλi+1 / 2nL. The cavity length L is averaged over all dip pairs and the height is z = 500 µm − L, so every point adds one entry to the X, Y, Z matrix behind the map. The sample is a 500 × 500 µm SiO2 calibration grid with a nominal Ra of 3.35 µm. A measured centre line gives 3.30 µm, with 0.2 µm depth resolution. Spectra, noise and grid shape here are simulated.");

    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function hTrue(x, y) {
      var u = ((x % PITCH) + PITCH) % PITCH;
      var z = 1.5 + STEP * clamp(Math.min(u / RAMP, (PITCH * DUTY + RAMP - u) / RAMP), 0, 1);
      return z + 0.12 * Math.sin(0.11 * y + 0.05 * x) + 0.08 * Math.sin(0.37 * x - 0.07 * y);
    }
    var NP = 256, lam = new Float64Array(NP), env = new Float64Array(NP);
    for (var i = 0; i < NP; i++) { lam[i] = 1525 + 0.175 * i; env[i] = Math.exp(-Math.pow((lam[i] - 1547.5) / 22, 2)); }
    var raw = new Float64Array(NP), SUB = 8, I0 = 18, I1 = 238, sp = [], dips = [], lastL = L0, lastZ = 0;
    function measure(z) {
      var L = (L0 - z) * 1000; // nm
      for (var k = 0; k < NP; k++) raw[k] = env[k] * (1 + 0.6 * Math.cos(4 * Math.PI * NREF * L / lam[k])) + 0.004 * gauss();
      // source-normalised, Catmull-Rom spline between pixels
      sp = [];
      for (var j = I0; j < I1; j++) {
        var p0 = raw[j - 1] / env[j - 1], p1 = raw[j] / env[j], p2 = raw[j + 1] / env[j + 1], p3 = raw[j + 2] / env[j + 2];
        for (var q = 0; q < SUB; q++) {
          var t = q / SUB, t2 = t * t, t3 = t2 * t;
          sp.push([lam[j] + 0.175 * t, 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)]);
        }
      }
      dips = [];
      for (var m = 2; m < sp.length - 2; m++) {
        if (sp[m][1] < sp[m - 1][1] && sp[m][1] <= sp[m + 1][1] && sp[m][1] < 0.75) {
          var a = sp[m - 1][1], b = sp[m][1], c = sp[m + 1][1], den = a - 2 * b + c, off = den ? 0.5 * (a - c) / den : 0;
          if (!dips.length || sp[m][0] - dips[dips.length - 1] > 1) dips.push(sp[m][0] + off * 0.175 / SUB);
        }
      }
      var sum = 0, cnt = 0;
      for (var d = 0; d + 1 < dips.length; d++) { var fsr = dips[d + 1] - dips[d]; sum += dips[d] * dips[d + 1] / (2 * NREF * fsr); cnt++; }
      lastL = cnt ? sum / cnt / 1000 : L0; lastZ = L0 - lastL; lastPairs = cnt;
      return lastZ;
    }
    var lastPairs = 0, map = new Float32Array(N * N), done = 0, acc = 0, hold = 0, lastT = 0;
    var phase = 0, prevX = 0, wrote = -1, wroteT = -9, curZ = 0;
    function begin() { var P = pxy(done); curZ = measure(hTrue(P.x, P.y)); }
    function reset(startRow) { // the slow scan starts just above the centre line so the profile builds while you watch
      for (var k = 0; k < N * N; k++) map[k] = NaN; done = 0;
      for (var k1 = 0; k1 < startRow * N; k1++) { var Q = pxy(k1); map[k1] = measure(hTrue(Q.x, Q.y)); }
      done = startRow * N; phase = 0; prevX = pxy(done).x; begin();
    }
    reset(0);
    // Slow follows each point for the first few, then eases to a line-by-line pace so the whole map
    // finishes in about 75 s: 24 points at 4/s, a ramp to 64/s over the next 96, then 64/s.
    function effRate() {
      if (rate !== 4) return rate;
      if (done < 24) return 4;
      if (done < 120) return 4 * Math.pow(16, (done - 24) / 96);
      return 64;
    }
    function pxy(k) { return { ix: k % N, iy: Math.floor(k / N), x: (k % N + 0.5) * SPAN / N, y: (Math.floor(k / N) + 0.5) * SPAN / N }; }
    if (reduce) { for (var k0 = 0; k0 < N * N; k0++) { var P0 = pxy(k0); map[k0] = measure(hTrue(P0.x, P0.y)); } done = N * N; var Pm = pxy((N / 2) * N + 20); measure(hTrue(Pm.x, Pm.y)); }

    var STOPS = [[11, 26, 46], [31, 111, 181], [79, 209, 224], [242, 160, 61], [255, 241, 214]];
    function cmap(t) {
      t = clamp(t, 0, 1) * (STOPS.length - 1); var i0 = Math.min(STOPS.length - 2, Math.floor(t)), f = t - i0, a = STOPS[i0], b = STOPS[i0 + 1];
      return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * f) + "," + Math.round(a[1] + (b[1] - a[1]) * f) + "," + Math.round(a[2] + (b[2] - a[2]) * f) + ")";
    }
    function frameBox(g, s, x, y, w, h, title) {
      g.strokeStyle = GRID; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      g.fillStyle = TXT; mono(g, s, 10.5); g.fillText(title, x + 8 * s, y + 15 * s);
    }

    animate(st, reduce, function (time) {
      var dt = Math.min(0.05, Math.max(0, time - lastT)); lastT = time;
      if (!reduce) {
        if (done >= N * N) { hold += dt; if (hold > 2.5) { hold = 0; reset(0); } }
        else {
          phase += dt * effRate();
          while (phase >= 1 && done < N * N) { map[done] = curZ; wrote = done; wroteT = time; prevX = pxy(done).x; done++; phase -= 1; if (done < N * N) begin(); }
        }
      }
      var cur = pxy(Math.min(done, N * N - 1)), er = effRate(), slow = !reduce && er <= 8 && done < N * N;
      var mv = slow ? Math.min(1, phase / 0.3) : 1, curX = cur.ix === 0 ? cur.x : prevX + (cur.x - prevX) * (0.5 - 0.5 * Math.cos(Math.PI * mv));
      var acq = slow ? Math.max(0, Math.min(1, (phase - 0.3) / 0.3)) : 1; // spectrum is read once the stage has settled
      if (reduce) cur = pxy((N / 2) * N + 20);
      var g = st.g, s = st.s, W = st.W, H = st.H, wide = W / s >= 600;
      g.fillStyle = "#050c17"; g.fillRect(0, 0, W, H);
      var gap = 8 * s, A, B, Cm, D;
      if (wide) {
        var lw = W * 0.5 - gap / 2;
        A = [0, 0, lw, H * 0.5 - gap / 2]; B = [0, H * 0.5 + gap / 2, lw, H * 0.5 - gap / 2];
        Cm = [lw + gap, 0, W - lw - gap, H * 0.66 - gap / 2]; D = [lw + gap, H * 0.66 + gap / 2, W - lw - gap, H * 0.34 - gap / 2];
      } else {
        A = [0, 0, W, H * 0.22]; B = [0, H * 0.22 + gap, W, H * 0.22]; Cm = [0, H * 0.44 + 2 * gap, W, H * 0.39]; D = [0, H * 0.83 + 3 * gap, W, H * 0.17 - 3 * gap];
      }

      /* panel A: side view, probe fixed, sample moves under it */
      frameBox(g, s, A[0], A[1], A[2], A[3], "side view · tip fixed, stage scans");
      var ax = A[0], ay = A[1], aw = A[2], ah = A[3], cx = ax + aw * 0.5, tipY = ay + ah * 0.42, baseY = ay + ah * 0.8, kz = ah * 0.16 / 9, win = 300;
      g.fillStyle = "#1a2c44"; g.fillRect(ax + 10 * s, baseY + 4 * s, aw - 20 * s, ah * 0.1);
      g.fillStyle = TXT; mono(g, s, 9.5); g.fillText("XYZ stage", ax + 16 * s, baseY + 4 * s + ah * 0.1 - 3 * s);
      var dir = (cur.iy % 2 === 0 || true) ? -1 : 1;
      g.strokeStyle = AMBER; g.lineWidth = 1.5 * s; g.beginPath(); var arX = ax + aw - 30 * s, arY = baseY + 4 * s + ah * 0.05;
      g.moveTo(arX + 14 * s, arY); g.lineTo(arX - 14 * s, arY); g.lineTo(arX - 8 * s, arY - 4 * s); g.moveTo(arX - 14 * s, arY); g.lineTo(arX - 8 * s, arY + 4 * s); g.stroke();
      g.fillStyle = "#30465f"; g.beginPath(); g.moveTo(ax + 10 * s, baseY + 4 * s);
      for (var xx = ax + 10 * s; xx <= ax + aw - 10 * s; xx += 2) { var xu = curX + (xx - cx) / aw * win; g.lineTo(xx, baseY - (xu < 0 || xu > SPAN ? 0 : hTrue(xu, cur.y)) * kz); }
      g.lineTo(ax + aw - 10 * s, baseY + 4 * s); g.closePath(); g.fill();
      var surfY = baseY - hTrue(curX, cur.y) * kz;
      g.fillStyle = "#9fb6c9"; g.fillRect(cx - 7 * s, ay + 24 * s, 14 * s, tipY - ay - 24 * s);
      g.strokeStyle = CYAN; g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(cx, ay + 24 * s); g.lineTo(cx, tipY); g.stroke();
      g.fillStyle = "rgba(79,209,224,.18)"; g.beginPath(); g.moveTo(cx - 2 * s, tipY); g.lineTo(cx + 2 * s, tipY); g.lineTo(cx + 9 * s, surfY); g.lineTo(cx - 9 * s, surfY); g.closePath(); g.fill();
      g.fillStyle = CYAN; g.beginPath(); g.arc(cx, surfY, 2.5 * s, 0, 7); g.fill();
      g.strokeStyle = "rgba(230,237,246,.55)"; g.lineWidth = 1; var lx = cx - 22 * s; g.beginPath(); g.moveTo(lx, tipY); g.lineTo(lx, surfY); g.moveTo(lx - 3 * s, tipY + 4 * s); g.lineTo(lx, tipY); g.lineTo(lx + 3 * s, tipY + 4 * s); g.moveTo(lx - 3 * s, surfY - 4 * s); g.lineTo(lx, surfY); g.lineTo(lx + 3 * s, surfY - 4 * s); g.stroke();
      g.fillStyle = TXT; mono(g, s, 10); g.globalAlpha = 0.25 + 0.75 * acq;
      var lt = "L = " + lastL.toFixed(1) + " µm"; g.fillText(lt, lx - g.measureText(lt).width - 6 * s, (tipY + surfY) / 2 + 4 * s);
      g.globalAlpha = 1; g.fillText("SMF-28 tip", cx + 12 * s, ay + 34 * s);
      g.fillText("end face R ≈ 3.5%", cx + 12 * s, tipY - 2 * s);
      g.fillText("spot ≈ 6.8 µm", cx + 14 * s, surfY - 6 * s);
      mono(g, s, 9); g.fillStyle = "rgba(230,237,246,.5)"; if (aw / s > 440) g.fillText("heights not to scale", ax + aw - g.measureText("heights not to scale").width - 8 * s, ay + 15 * s);

      /* panel B: live spectrum, spline, dips, FSR */
      frameBox(g, s, B[0], B[1], B[2], B[3], "256-pixel spectrum · 175 pm/pixel");
      var bx = B[0] + 10 * s, bw = B[2] - 20 * s, by0 = B[1] + B[3] - 30 * s, bh = B[3] - 62 * s, l0 = 1525, l1 = 1570;
      var X = function (l) { return bx + (l - l0) / (l1 - l0) * bw; };
      if (slow) { mono(g, s, 9.5); g.fillStyle = acq < 1 ? "rgba(230,237,246,.6)" : AMBER; var stt = acq <= 0 ? "stage moving" : acq < 1 ? "reading spectrum" : "dips found"; g.fillText(stt, B[0] + B[2] - g.measureText(stt).width - 8 * s, B[1] + 15 * s); }
      g.globalAlpha = acq; g.fillStyle = "rgba(230,237,246,.55)";
      for (var k2 = 0; k2 < NP; k2++) { g.fillRect(X(lam[k2]) - 0.8 * s, by0 - raw[k2] / 1.7 * bh - 0.8 * s, 1.6 * s, 1.6 * s); }
      g.strokeStyle = CYAN; g.lineWidth = 1.3 * s; g.beginPath();
      for (var m2 = 0; m2 < sp.length; m2++) { var ii = (sp[m2][0] - 1525) / 0.175, e = Math.exp(-Math.pow((sp[m2][0] - 1547.5) / 22, 2)), yv = by0 - sp[m2][1] * e / 1.7 * bh; m2 ? g.lineTo(X(sp[m2][0]), yv) : g.moveTo(X(sp[m2][0]), yv); }
      g.stroke();
      var mid = 0; for (var d2 = 0; d2 < dips.length; d2++) if (Math.abs(dips[d2] - 1547) < Math.abs(dips[mid] - 1547)) mid = d2;
      g.strokeStyle = "rgba(242,160,61,.6)"; g.lineWidth = 1;
      for (var d3 = 0; d3 < dips.length; d3++) { g.beginPath(); g.moveTo(X(dips[d3]), by0 + 2 * s); g.lineTo(X(dips[d3]), by0 + 7 * s); g.stroke(); }
      if (dips.length > mid + 1 && acq >= 1) {
        var xa = X(dips[mid]), xb = X(dips[mid + 1]), yb = B[1] + 26 * s;
        g.strokeStyle = AMBER; g.lineWidth = 1.5 * s; g.setLineDash([3 * s, 3 * s]);
        g.beginPath(); g.moveTo(xa, yb); g.lineTo(xa, by0 + 7 * s); g.moveTo(xb, yb); g.lineTo(xb, by0 + 7 * s); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.moveTo(xa, yb); g.lineTo(xb, yb); g.stroke();
        g.fillStyle = AMBER; mono(g, s, 10);
        g.fillText("λi", xa - g.measureText("λi").width - 3 * s, by0 + 18 * s); g.fillText("λi+1", xb + 3 * s, by0 + 18 * s);
        g.fillText("FSR " + (dips[mid + 1] - dips[mid]).toFixed(3) + " nm", xb + 6 * s, yb + 4 * s);
      }
      g.fillStyle = TXT; mono(g, s, 10);
      g.globalAlpha = 1; var ftxt = "L = λiλi+1 / 2n·FSR, mean of " + lastPairs + " pairs";
      g.fillText(ftxt, B[0] + 8 * s, B[1] + B[3] - 6 * s);
      var ztxt = "z = 500 − L = " + lastZ.toFixed(2) + " µm";
      if (B[2] / s > 420) g.fillText(ztxt, B[0] + B[2] - g.measureText(ztxt).width - 8 * s, B[1] + B[3] - 6 * s);

      /* panel C: 2D height map from the X, Y, Z matrix */
      frameBox(g, s, Cm[0], Cm[1], Cm[2], Cm[3], "height map · X, Y, Z matrix");
      var size = Math.min(Cm[2] - 70 * s, Cm[3] - 44 * s), mx = Cm[0] + (Cm[2] - size) / 2 - 12 * s, my = Cm[1] + 24 * s, cs = size / N;
      g.fillStyle = "#0b1626"; g.fillRect(mx, my, size, size);
      for (var k3 = 0; k3 < done; k3++) { var v = map[k3]; if (v !== v) continue; g.fillStyle = cmap(v / 10); g.fillRect(mx + (k3 % N) * cs, my + Math.floor(k3 / N) * cs, Math.ceil(cs), Math.ceil(cs)); }
      if (slow && phase > 0.7) { g.globalAlpha = Math.min(1, (phase - 0.7) / 0.25); g.fillStyle = cmap(curZ / 10); g.fillRect(mx + cur.ix * cs, my + cur.iy * cs, Math.ceil(cs), Math.ceil(cs)); g.globalAlpha = 1; }
      if (!reduce && wrote >= 0 && time - wroteT < 0.5 && rate <= 32) { var wp = pxy(wrote), gr = (time - wroteT) / 0.5; g.strokeStyle = "rgba(242,160,61," + (1 - gr).toFixed(2) + ")"; g.lineWidth = 1.5 * s; g.strokeRect(mx + wp.ix * cs - 2 * s - 3 * s * gr, my + wp.iy * cs - 2 * s - 3 * s * gr, cs + 4 * s + 6 * s * gr, cs + 4 * s + 6 * s * gr); }
      g.strokeStyle = "#fff"; g.lineWidth = 1.5 * s; g.strokeRect(mx + cur.ix * cs - 1, my + cur.iy * cs - 1, cs + 2, cs + 2);
      g.strokeStyle = "rgba(242,160,61,.8)"; g.lineWidth = 1; g.setLineDash([4 * s, 3 * s]); var cyl = my + (N / 2 + 0.5) * cs;
      g.beginPath(); g.moveTo(mx, cyl); g.lineTo(mx + size, cyl); g.stroke(); g.setLineDash([]);
      for (var c2 = 0; c2 < 40; c2++) { g.fillStyle = cmap(1 - c2 / 39); g.fillRect(mx + size + 10 * s, my + c2 * size / 40, 8 * s, size / 40 + 1); }
      g.fillStyle = TXT; mono(g, s, 9.5);
      g.fillText("10 µm", mx + size + 22 * s, my + 8 * s); g.fillText("0", mx + size + 22 * s, my + size);
      g.fillText("X 0–500 µm", mx, my + size + 13 * s);
      g.save(); g.translate(mx - 5 * s, my + size); g.rotate(-Math.PI / 2); g.fillText("Y 0–500 µm", 0, 0); g.restore();

      /* panel D: centre line profile and Ra */
      frameBox(g, s, D[0], D[1], D[2], D[3], "centre line profile");
      var row = N / 2, have = done > (row + 1) * N - 1 ? N : done > row * N ? done - row * N : 0;
      var dx = D[0] + 10 * s, dw = D[2] - 20 * s, dy0 = D[1] + D[3] - 8 * s, dh = D[3] - 34 * s;
      g.strokeStyle = "rgba(230,237,246,.25)"; g.setLineDash([2 * s, 3 * s]); g.beginPath();
      for (var x3 = 0; x3 <= dw; x3 += 2) { var hz = hTrue(x3 / dw * SPAN, (row + 0.5) * SPAN / N); x3 ? g.lineTo(dx + x3, dy0 - hz / 10 * dh) : g.moveTo(dx + x3, dy0 - hz / 10 * dh); }
      g.stroke(); g.setLineDash([]);
      if (have > 1) {
        g.strokeStyle = AMBER; g.lineWidth = 1.8 * s; g.beginPath();
        for (var c3 = 0; c3 < have; c3++) { var zz = map[row * N + c3], X3 = dx + (c3 + 0.5) / N * dw; c3 ? g.lineTo(X3, dy0 - zz / 10 * dh) : g.moveTo(X3, dy0 - zz / 10 * dh); }
        g.stroke();
      }
      if (have === N) {
        var mean = 0; for (var c4 = 0; c4 < N; c4++) mean += map[row * N + c4]; mean /= N;
        var ra = 0; for (var c5 = 0; c5 < N; c5++) ra += Math.abs(map[row * N + c5] - mean); ra /= N;
        g.fillStyle = AMBER; mono(g, s, 10); var rt = "Ra = " + ra.toFixed(2) + " µm (simulated)"; g.fillText(rt, D[0] + D[2] - g.measureText(rt).width - 8 * s, D[1] + 15 * s);
      }
      ro.textContent = "point " + Math.min(done, N * N) + " / " + N * N + " · z = " + lastZ.toFixed(2) + " µm" + (reduce || done >= N * N ? "" : rate === 4 ? (er <= 8 ? " · following each point" : " · line by line") : "");
    });
  };

  /* Virtual-Vernier pulse patch, following Maurya, Mishra and Jha, J. Lightwave Technol. 44(23), 10487 (2026):
     two aligned SMFs with a ~440 µm air gap, gold-coated distal facet, embedded in PDMS on the radial artery.
     Arterial expansion deforms the PDMS and modulates the cavity optical path, shifting the fringes (FSR_S = 2.98 nm).
     A software reference comb (FSR_R) is cascaded with the measured spectrum; the envelope dip moves M = FSR_R/δ times further. */
  Demos.pulse = function (box, reduce) {
    box.classList.add("tall", "xxxtall");
    var st = setup(box, "A PDMS fibre patch over the radial artery; each heartbeat changes the air-cavity length, shifts the fringes, and the virtual Vernier envelope magnifies the shift so the systolic peak, tidal wave, dicrotic notch and dicrotic wave become visible");
    var hr = 73, fsrS = 2.98, fsrR = 2.74, ro = readout(st);
    slider(st, "Heart rate", 50, 110, 1, hr, function (v) { return v + " bpm"; }, function (v) { hr = v; });
    slider(st, "Virtual FSR", 2.6, 2.86, 0.01, fsrR, function (v) { return v.toFixed(2) + " nm"; }, function (v) { fsrR = v; });
    note(box, "Two aligned SMFs with an air gap of about 440 µm sit in a 0.3 mm PDMS patch, and the far fibre facet is gold-coated. Light enters and returns through the same fibre via a circulator to a 256-pixel interrogator running at 150 frames/s. On the radial artery, each pressure wave deforms the PDMS and changes the cavity length, and with it the optical path 2nL. A fringe of order m moves by Δλ/λ = ΔL/L. A single-cavity trace moves by only about ±0.02 nm per beat, a cavity change of a few nanometres, and its secondary features sit in the noise. Software multiplies the measured comb (FSR 2.98 nm) by a virtual reference comb (2.74 nm). The upper envelope of the product has a dip that moves M = FSR_R/δ times further than the fringes, about 11.4× for δ = 0.24 nm. A smaller δ gives more magnification but less range. Both traces carry the same wavelength noise, so the larger envelope shift lifts the tidal wave, dicrotic notch and dicrotic wave above it. The cavity change and fringe shift are enlarged for visibility, and the gap is drawn widening during systole for illustration.");

    function gs(x, c, w) { return Math.exp(-Math.pow((x - c) / w, 2)); }
    function rawp(f) {
      var S = f < 0.15 ? gs(f, 0.15, 0.055) : gs(f, 0.15, 0.085);
      var sig = 1 / (1 + Math.exp(-(f - 0.12) / 0.03));
      return S + 0.40 * gs(f, 0.285, 0.05) - 0.10 * gs(f, 0.40, 0.016) + 0.16 * gs(f, 0.44, 0.035) + 0.34 * Math.exp(-Math.max(f - 0.2, 0) / 0.38) * sig;
    }
    var R0 = rawp(0), R1 = rawp(1), PMAX = 0;
    function pw(f) { return rawp(f) - (R0 + (R1 - R0) * f); }
    // locate the features on the model curve itself
    var F = { S: 0, T: 0, DN: 0, DW: 0 }, best;
    for (var q = 0; q <= 1000; q++) { var v0 = pw(q / 1000); if (v0 > PMAX) { PMAX = v0; F.S = q / 1000; } }
    best = 9; for (q = 370; q <= 430; q++) { var v1 = pw(q / 1000); if (v1 < best) { best = v1; F.DN = q / 1000; } }
    best = -9; for (q = Math.round(F.DN * 1000); q <= 500; q++) { var v2 = pw(q / 1000); if (v2 > best) { best = v2; F.DW = q / 1000; } }
    best = 9; for (q = 240; q <= 340; q++) { var sl = Math.abs(pw((q + 1) / 1000) - pw((q - 1) / 1000)); if (sl < best) { best = sl; F.T = q / 1000; } }
    function p(f) { return pw(f) / PMAX; }

    var V = 0.9, ETAB = [];
    for (var e = 0; e <= 256; e++) { var psi = 2 * Math.PI * e / 256, mx = 0; for (var th = 0; th < 256; th++) { var tt = 2 * Math.PI * th / 256, pr = (1 + V * Math.cos(tt + psi)) * (1 - V * Math.cos(tt)); if (pr > mx) mx = pr; } ETAB.push(mx); }
    function envAt(psi) { var u = ((psi / (2 * Math.PI)) % 1 + 1) % 1 * 256, i0 = Math.floor(u); return ETAB[i0] + (ETAB[Math.min(256, i0 + 1)] - ETAB[i0]) * (u - i0); }
    function hash(n) { var x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }
    function nz(n) { return (hash(n) + hash(n + 0.37) + hash(n + 0.71) - 1.5) * 1.4; }

    var LD = 1552, DLMAX = 120, l0 = 1525, l1 = 1570, FS = 150;
    animate(st, reduce, function (time) {
      var per = 60 / hr, now = reduce ? (3 + F.S) * per : time, ph = ((now % per) + per) % per / per, pc = p(ph);
      var dL = DLMAX * pc, dlam = 1547 * dL / 440e3; // nm, enlarged
      var delta = fsrS - fsrR, M = fsrR / delta, envShift = dlam * fsrR / (fsrR - fsrS);
      ro.textContent = "δ = " + delta.toFixed(2) + " nm · M ≈ " + M.toFixed(1) + " · envelope period " + (fsrS * fsrR / delta).toFixed(0) + " nm";
      var g = st.g, s = st.s, W = st.W, H = st.H, wide = W / s >= 600, gap = 8 * s, A, B, T1, T2;
      g.fillStyle = "#050c17"; g.fillRect(0, 0, W, H);
      if (wide) {
        A = [0, 0, W * 0.44, H * 0.47]; B = [W * 0.44 + gap, 0, W * 0.56 - gap, H * 0.47];
        T1 = [0, H * 0.47 + gap, W, H * 0.22]; T2 = [0, H * 0.69 + 2 * gap, W, H * 0.31 - 2 * gap];
      } else {
        A = [0, 0, W, H * 0.27]; B = [0, H * 0.27 + gap, W, H * 0.28]; T1 = [0, H * 0.55 + 2 * gap, W, H * 0.18]; T2 = [0, H * 0.73 + 3 * gap, W, H * 0.27 - 3 * gap];
      }
      function frameBox(r, title) { g.strokeStyle = GRID; g.lineWidth = 1; g.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1); g.fillStyle = TXT; mono(g, s, 10.5); g.fillText(title, r[0] + 8 * s, r[1] + 15 * s); }

      /* A: wrist cross-section, artery, PDMS patch, fibre cavity */
      frameBox(A, "patch on the radial artery");
      var ax = A[0], ay = A[1], aw = A[2], ah = A[3], cx = ax + aw * 0.55, skinY = ay + ah * 0.66, bump = ah * 0.08 * pc;
      function skin(x) { return skinY - bump * Math.exp(-Math.pow((x - cx) / (aw * 0.16), 2)); }
      g.fillStyle = "#2a2230"; g.beginPath(); g.moveTo(ax + 1, ay + ah - 1); for (var x = ax + 1; x <= ax + aw - 1; x += 2) g.lineTo(x, skin(x)); g.lineTo(ax + aw - 1, ay + ah - 1); g.closePath(); g.fill();
      var ar = ah * 0.085 * (1 + 0.2 * pc), acy = skinY + ah * 0.19;
      g.fillStyle = "#7a2f3a"; g.beginPath(); g.arc(cx, acy, ar, 0, 7); g.fill();
      g.strokeStyle = "rgba(255,180,180,.5)"; g.lineWidth = 1; g.beginPath(); g.arc(cx, acy, ar, 0, 7); g.stroke();
      var pt = ah * 0.13, px0 = ax + aw * 0.12, px1 = ax + aw * 0.95;
      g.fillStyle = "rgba(79,209,224,.16)"; g.beginPath();
      for (x = px0; x <= px1; x += 2) { var yy = skin(x) - pt; x === px0 ? g.moveTo(x, yy) : g.lineTo(x, yy); }
      for (x = px1; x >= px0; x -= 2) g.lineTo(x, skin(x)); g.closePath(); g.fill();
      var gpx = 10 * s + 18 * s * pc, fy = function (x) { return skin(x) - pt / 2; };
      g.strokeStyle = "#cfd8e3"; g.lineWidth = 3 * s; g.beginPath();
      for (x = ax + 4 * s; x <= cx - gpx / 2; x += 2) { x === ax + 4 * s ? g.moveTo(x, fy(x)) : g.lineTo(x, fy(x)); } g.stroke();
      g.beginPath(); for (x = cx + gpx / 2; x <= px1 - 10 * s; x += 2) { x === cx + gpx / 2 ? g.moveTo(x, fy(x)) : g.lineTo(x, fy(x)); } g.stroke();
      g.strokeStyle = "#e0b64a"; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(cx + gpx / 2, fy(cx) - 3 * s); g.lineTo(cx + gpx / 2, fy(cx) + 3 * s); g.stroke();
      g.strokeStyle = AMBER; g.lineWidth = 1.2 * s; g.beginPath(); g.moveTo(cx - gpx / 2, fy(cx) - 1 * s); g.lineTo(cx + gpx / 2 - 2 * s, fy(cx) - 1 * s); g.moveTo(cx + gpx / 2 - 2 * s, fy(cx) + 1.5 * s); g.lineTo(cx - gpx / 2, fy(cx) + 1.5 * s); g.stroke();
      g.fillStyle = TXT; mono(g, s, 9.5);
      var la = "air gap L ≈ 440 µm"; g.fillText(la, cx - gpx / 2 - g.measureText(la).width - 8 * s, fy(cx) - pt / 2 - 14 * s);
      g.fillText("gold-coated facet", cx + gpx / 2 + 8 * s, fy(cx) - pt / 2 - 14 * s);
      g.fillText("PDMS patch", px1 - g.measureText("PDMS patch").width, skin(px1) + 13 * s);
      g.fillText("radial artery", cx + ar + 6 * s, acy + 4 * s);
      g.fillText("← SLED / circulator / I-MON", ax + 6 * s, fy(ax) + 16 * s);
      g.fillStyle = AMBER; var dt = "ΔL = " + (dL >= 0 ? "+" : "") + dL.toFixed(0) + " nm (enlarged)"; g.fillText(dt, ax + 8 * s, ay + 30 * s);
      g.fillStyle = TXT; g.fillText("optical path 2n(L + ΔL)", ax + 8 * s, ay + 43 * s);

      /* B: spectra */
      frameBox(B, "normalised spectra · 1525–1570 nm");
      var bx = B[0] + 10 * s, bw = B[2] - 20 * s, rows = 3, rh = (B[3] - 40 * s) / rows, X = function (l) { return bx + (l - l0) / (l1 - l0) * bw; };
      var Is = function (l) { return 1 - V * Math.cos(2 * Math.PI * (l - LD - dlam) / fsrS); }, Ir = function (l) { return 1 + V * Math.cos(2 * Math.PI * (l - LD) / fsrR); };
      var psiAt = function (l) { return 2 * Math.PI * ((l - LD - dlam) / fsrS - (l - LD) / fsrR); };
      function curve(f, top, hgt, max, color, w) {
        g.strokeStyle = color; g.lineWidth = w * s; g.beginPath();
        for (var xp = 0; xp <= bw; xp += 1) { var l = l0 + xp / bw * (l1 - l0), y = top + hgt - f(l) / max * hgt; xp ? g.lineTo(bx + xp, y) : g.moveTo(bx + xp, y); }
        g.stroke();
      }
      var r1 = B[1] + 22 * s, r2 = r1 + rh, r3 = r2 + rh, hgt = rh - 14 * s;
      curve(Is, r1 + 10 * s, hgt, 1.9, CYAN, 1.1);
      curve(Ir, r2 + 10 * s, hgt, 1.9, "rgba(230,237,246,.6)", 1.1);
      curve(function (l) { return Is(l) * Ir(l); }, r3 + 10 * s, hgt, 3.7, "rgba(79,209,224,.45)", 0.9);
      curve(function (l) { return envAt(psiAt(l)); }, r3 + 10 * s, hgt, 3.7, AMBER, 2);
      g.fillStyle = TXT; mono(g, s, 9.5);
      g.fillText("measured sensing comb · FSR " + fsrS.toFixed(2) + " nm", bx, r1 + 6 * s);
      g.fillText("virtual reference (software) · FSR " + fsrR.toFixed(2) + " nm", bx, r2 + 6 * s);
      g.fillText("cascaded product and upper envelope", bx, r3 + 6 * s);
      // fringe tick in row 1: rest vs now
      var fr = LD + fsrS / 2, xr0 = X(fr), xr1 = X(fr + dlam);
      g.strokeStyle = "rgba(230,237,246,.45)"; g.lineWidth = 1; g.setLineDash([2 * s, 2 * s]); g.beginPath(); g.moveTo(xr0, r1 + 10 * s); g.lineTo(xr0, r1 + 10 * s + hgt); g.stroke(); g.setLineDash([]);
      g.strokeStyle = CYAN; g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(xr1, r1 + 10 * s); g.lineTo(xr1, r1 + 10 * s + hgt); g.stroke();
      var dipL = LD + envShift, xd0 = X(LD), xd1 = X(dipL), ydip = r3 + 10 * s + hgt;
      g.strokeStyle = "rgba(230,237,246,.45)"; g.lineWidth = 1; g.setLineDash([2 * s, 2 * s]); g.beginPath(); g.moveTo(xd0, r3 + 10 * s); g.lineTo(xd0, ydip); g.stroke(); g.setLineDash([]);
      g.fillStyle = AMBER; g.beginPath(); g.moveTo(xd1, ydip - 3 * s); g.lineTo(xd1 - 4 * s, ydip + 4 * s); g.lineTo(xd1 + 4 * s, ydip + 4 * s); g.closePath(); g.fill();
      mono(g, s, 9.5); var dtx = "Δλ " + dlam.toFixed(2) + " nm"; g.fillStyle = CYAN; g.fillText(dtx, B[0] + B[2] - g.measureText(dtx).width - 8 * s, r1 + 6 * s); g.fillStyle = AMBER;
      var et = "envelope dip " + (envShift >= 0 ? "+" : "") + envShift.toFixed(1) + " nm = M·Δλ"; g.fillText(et, B[0] + B[2] - g.measureText(et).width - 8 * s, B[1] + B[3] - 6 * s);

      /* traces: single cavity vs virtual Vernier, sampled at 150 frames/s */
      var win = 3, n0 = Math.floor((now - win) * FS), n1 = Math.floor(now * FS), SIG = 0.22;
      function trace(r, title, sub, gain, color, labels) {
        frameBox(r, title); g.fillStyle = "rgba(230,237,246,.5)"; mono(g, s, 9); g.fillText(sub, r[0] + 8 * s, r[1] + 28 * s);
        var tx = r[0] + 10 * s, tw = r[2] - 20 * s, top = r[1] + 36 * s, th = r[3] - 44 * s, lo = -0.45, hi = 1.25;
        var Y = function (v) { return top + th - (v - lo) / (hi - lo) * th; }, Xt = function (t) { return tx + (t - (now - win)) / win * tw; };
        var val = function (n) { var t = n / FS, f = ((t % per) + per) % per / per; return p(f) + SIG * nz(n) / gain; };
        if (labels) {
          var tb = (Math.floor(now / per) - 1) * per;
          if (Xt(tb) > tx) {
            g.fillStyle = "rgba(242,160,61,.07)"; g.fillRect(Xt(tb), top, Xt(tb + F.DN * per) - Xt(tb), th);
            g.fillStyle = "rgba(79,209,224,.05)"; g.fillRect(Xt(tb + F.DN * per), top, Xt(tb + per) - Xt(tb + F.DN * per), th);
            g.fillStyle = TXT; mono(g, s, 9); var w1 = g.measureText("systole").width; g.fillText("systole", (Xt(tb) + Xt(tb + F.DN * per) - w1) / 2, top + th - 3 * s); g.fillText("diastole", Xt(tb + F.DN * per) + 6 * s, top + th - 3 * s);
          }
        }
        g.strokeStyle = color; g.lineWidth = 1.4 * s; g.beginPath();
        for (var n = n0; n <= n1; n++) { var xq = Xt(n / FS), yq = Y(val(n)); n === n0 ? g.moveTo(xq, yq) : g.lineTo(xq, yq); }
        g.stroke();
        if (labels) {
          var tb2 = (Math.floor(now / per) - 1) * per;
          [["S", F.S, -1], ["T", F.T, -1], ["DN", F.DN, 1], ["DW", F.DW, -1]].forEach(function (L) {
            if (labels.indexOf(L[0]) < 0) return;
            var xq = Xt(tb2 + L[1] * per); if (xq < tx + 4 * s) return;
            var yq = Y(p(L[1])), off = L[2] * 15 * s;
            g.fillStyle = "#fff"; g.beginPath(); g.arc(xq, yq, 2.6 * s, 0, 7); g.fill();
            g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1; g.beginPath(); g.moveTo(xq, yq + L[2] * 4 * s); g.lineTo(xq + (L[0] === "DW" ? 6 : L[0] === "T" ? 6 : 0) * s, yq + off * 0.7); g.stroke();
            g.fillStyle = AMBER; mono(g, s, 10.5); var tw2 = g.measureText(L[0]).width;
            g.fillText(L[0], xq - tw2 / 2 + (L[0] === "DW" ? 10 : L[0] === "T" ? 10 : 0) * s, yq + off + (L[2] > 0 ? 6 : 0) * s);
          });
        }
      }
      trace(T1, "single cavity · fringe shift", "T, DN and DW lie within the noise", 1, "rgba(79,209,224,.85)", ["S"]);
      trace(T2, "virtual Vernier · envelope-dip shift (M ≈ " + M.toFixed(1) + "×)", (T2[2] / s > 480 ? "S systolic peak · T tidal wave · DN dicrotic notch · DW dicrotic wave" : "S systolic · T tidal · DN notch · DW dicrotic wave"), Math.abs(M), AMBER, ["S", "T", "DN", "DW"]);
    });
  };

  function gauss() { var u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function mono(g, s, px) { g.font = (px * s) + "px PlexMono, monospace"; }

  /* Vortex shedding flowmeter, following the dual-probe setup: trapezoidal bluff body, two SMF-PCF-SMF probes across the pipe,
     one source and one detector, ITS from the first zero crossing of the autocorrelation, vc = L / ITS */
  Demos.vortex = function (box, reduce) {
    box.classList.add("tall", "xtall");
    var st = setup(box, "Vortices shed by a trapezoidal bluff body load two metal-encapsulated fibre probes across the pipe; the summed wavelength shift is autocorrelated to give the integral time scale and the convection velocity");
    var U = 0.76, vo = readout(st);
    slider(st, "Flow velocity", 0.29, 1.97, 0.01, U, function (x) { return x.toFixed(2) + " m/s · " + (x * Math.PI * 0.0118 * 0.0118 * 3600).toFixed(2) + " m³/h"; }, function (x) { U = x; });
    note(box, "Dual-probe vortex flowmeter. A 6 mm trapezoidal bluff body sheds vortices in a 23.6 mm pipe. Two metal-encapsulated SMF-PCF-SMF needle probes stand across the pipe 6 mm and 21 mm downstream. Each passing vortex loads the probe, which moves by nanometres to microns, and the strain shifts the interference spectrum. One source and one detector record the summed wavelength shift. The first zero crossing of its autocorrelation gives the integral time scale (ITS), and vc = L/ITS with L = 15 mm. Each vortex gains strength over a formation length of about one body width, where P-1 sits, then decays as it travels: its core spreads, so peak vorticity drops faster than circulation, and P-2 sees a weaker, less regular vortex. Decay is slower at higher Reynolds number. The strip above the pipe tracks both quantities. The vorticity map and decay curves are a reduced-order model informed by the reported CFD contours.");
    var Dp = 23.6, d = 6, Lb = 4.5, xf0 = 9, xr = xf0 + Lb, xp1 = xr + 6, Ls = 15, xp2 = xp1 + Ls, XL = 75, St = 0.285, KV = 1 / 40, fs = 4000, nu = 1e-6;
    function vc() { return 0.95 * U; }
    function freq() { return St * U / (d / 1000); }
    function amp() { return Math.max(0.5, 22.4 * U - 6.2); } // pm, from the reported amplitude-velocity slope
    // vortex life cycle along the pipe, in bluff-body widths xi = (x - rear face) / d:
    // circulation builds up over the formation length (about one width, where P-1 sits), then decays downstream;
    // the core spreads by turbulent diffusion, so peak vorticity falls faster than circulation.
    // Higher Reynolds number gives stronger, longer-lived vortices (as in the CFD contours at Re 10 000 and 15 000).
    var XIF = 1.0;
    function lam() { return 2 + 2.4 * (U - 0.29) / 1.68; }
    function gamRaw(x) { var xi = (x - xr) / d; if (xi <= 0) return 0; return (1 - Math.exp(-xi / 0.3)) * Math.exp(-Math.max(0, xi - XIF) / lam()); }
    function gam(x) { return gamRaw(x) / gamRaw(xr + XIF * d); }
    function rc2(x) { return 0.64 + 1.5 * Math.max(0, (x - xr) / d); }
    function wpk(x) { return gam(x) * rc2(xr + XIF * d) / rc2(x); }
    function gainU() { return 0.62 + 0.38 * (U - 0.29) / 1.68; }
    // ---- signal at the detector (real time) ----
    var RB = 2048, sh = new Float64Array(RB), wp = 0, ph = 0, ph2 = 0;
    var CB = 6000, comb = new Float32Array(CB), cp = 0, filled = 0, NL = 400, R = new Float32Array(NL + 1), est = { t0: 0, its: 0 }, frames = 0, dlam = 0;
    function sample() {
      var f = freq();
      ph += 2 * Math.PI * f / fs + Math.sqrt(0.3 * f / fs) * gauss();
      wp = (wp + 1) % RB; sh[wp] = ph;
      var d1 = Math.round(6 / 1000 / vc() * fs), d2 = d1 + Math.round(Ls / 1000 / vc() * fs), A = amp();
      // P-2 sees the same vortex after it has decayed: smaller load, a little less phase-coherent, more small-scale turbulence
      var r2 = gam(xp2) / gam(xp1), loss = 1 - r2;
      ph2 += Math.sqrt(0.02 * loss * f / fs) * gauss() - ph2 * 0.002;
      var s1 = A * gam(xp1) * Math.sin(sh[(wp - d1 + RB * 4) % RB]) + (0.35 + 0.08 * A) * gauss();
      var s2 = A * r2 * gam(xp1) * Math.sin(sh[(wp - d2 + RB * 4) % RB] + ph2) + (0.35 + 0.08 * A + 0.12 * A * loss) * gauss();
      dlam = s1 + s2; comb[cp] = dlam; cp = (cp + 1) % CB; filled = Math.min(CB, filled + 1);
    }
    function acf() {
      var n = filled, x = new Float32Array(n), m = 0, i, l;
      for (i = 0; i < n; i++) { x[i] = comb[(cp - n + i + CB * 2) % CB]; m += x[i]; }
      m /= n; var r0 = 0; for (i = 0; i < n; i++) { x[i] -= m; r0 += x[i] * x[i]; }
      for (l = 0; l <= NL; l++) { var acc = 0; for (i = 0; i + l < n; i++) acc += x[i] * x[i + l]; R[l] = acc / (r0 || 1) * n / (n - l); }
      var Rs = new Float32Array(NL + 1), hw = 3;
      for (l = 0; l <= NL; l++) { var a = 0, c = 0; for (var k = l - hw; k <= l + hw; k++) if (k >= 0 && k <= NL) { a += R[k]; c++; } Rs[l] = a / c; }
      var zc = []; for (l = 1; l <= NL && zc.length < 2; l++) if ((Rs[l - 1] > 0) !== (Rs[l] > 0)) zc.push((l - 1) + Rs[l - 1] / (Rs[l - 1] - Rs[l]));
      if (zc.length === 2) { est.t0 = zc[0] / fs; est.its = (zc[0] + (zc[1] - zc[0])) / fs; est.f = fs / (2 * (zc[1] - zc[0])); }
    }
    // ---- simplified wake (slow motion) ----
    var vort = [], phv = 0, side = 1, lastT = 0, defl = [0, 0];
    var NX = 200, NY = 64, off = document.createElement("canvas"); off.width = NX; off.height = NY;
    var octx = off.getContext("2d"), img = octx.createImageData(NX, NY), lut = [];
    (function () {
      var stops = [[0, [8, 18, 52]], [0.12, [20, 50, 150]], [0.3, [30, 120, 230]], [0.45, [40, 200, 230]], [0.6, [90, 220, 120]], [0.75, [230, 230, 60]], [0.88, [245, 140, 40]], [1, [225, 40, 30]]];
      for (var k = 0; k < 256; k++) { var u = k / 255, j2 = 0; while (j2 < stops.length - 2 && u > stops[j2 + 1][0]) j2++; var a = stops[j2], b = stops[j2 + 1], f2 = (u - a[0]) / (b[0] - a[0]); lut.push([0, 1, 2].map(function (c) { return Math.round(a[1][c] + (b[1][c] - a[1][c]) * f2); })); }
    })();
    function stepWake(dt) {
      var fv = freq() * KV, vcv = vc() * 1000 * KV;
      phv += 2 * fv * dt;
      while (phv >= 1) { phv -= 1; vort.push({ x: xr + 3, y: side * d * 0.32, s: side, age: 0 }); side = -side; }
      vort.forEach(function (v) { v.x += vcv * dt * Math.min(1, 0.35 + v.age * 0.9); v.age += dt; v.y += (v.s * 0.12 * Dp - v.y) * Math.min(1, dt * 0.8); });
      vort = vort.filter(function (v) { return v.x < XL + 6; });
      [xp1, xp2].forEach(function (xp, k) {
        var q = 0; vort.forEach(function (v) { var rc = Math.sqrt(rc2(v.x)); q += -v.s * gam(v.x) * Math.exp(-Math.pow((v.x - xp) / (rc + 1.2), 2)); });
        defl[k] += (q - defl[k]) * Math.min(1, dt * 10);
      });
    }
    function blobs() {
      var b = [], grow = phv;
      // shed vortices: a core plus a rolled-up spiral arm, decaying downstream
      vort.forEach(function (v, n) {
        var rc = Math.sqrt(rc2(v.x)) * 1.15, G = gainU() * Math.pow(wpk(v.x), 0.6);
        if (G < 0.015) return;
        b.push({ x: v.x, y: v.y, r: rc * 0.55, g: 1.15 * G });
        for (var k = 0; k < 16; k++) {
          var th = k / 16 * 3.4 * Math.PI, rr = rc * (0.35 + 0.75 * k / 16), a = -v.s * (th + v.age * 1.4) + (v.s > 0 ? Math.PI : 0);
          b.push({ x: v.x + rr * Math.cos(a), y: v.y + rr * Math.sin(a) * 0.8, r: 0.6, g: G * (0.75 - 0.35 * k / 16) });
        }
        // braid: thin stretched sheet towards the previous vortex of opposite sign
        var pv = vort[n - 1];
        if (pv) for (var m = 1; m < 14; m++) { var u = m / 14; b.push({ x: v.x + (pv.x - v.x) * u, y: v.y + (pv.y - v.y) * u, r: 0.6, g: 0.22 * G }); }
      });
      // forming vortex and the two separated shear layers
      var fx = xr + 1 + 2 * grow, fy = side * d * (0.42 - 0.1 * grow);
      b.push({ x: fx, y: fy, r: 1 + 0.7 * grow, g: 0.6 + 0.5 * grow });
      [1, -1].forEach(function (sg) {
        var tx = sg === side ? fx : xr + 2.5, ty = sg === side ? fy : sg * d * 0.5;
        for (var k = 0; k <= 10; k++) { var u = k / 10; b.push({ x: xr + (tx - xr) * u, y: sg * d * 0.5 + (ty - sg * d * 0.5) * u + sg * 0.4 * Math.sin(Math.PI * u), r: 0.5, g: 1 }); }
        for (k = 0; k <= 6; k++) { var u2 = k / 6; b.push({ x: xf0 + Lb * u2, y: sg * (d * 0.5 - u2 * d * 0.16 + 0.35), r: 0.4, g: 0.85 }); }
      });
      return b;
    }
    function inBody(x, y) { if (x < xf0 || x > xr) return false; var hw = d / 2 - (x - xf0) / Lb * d * 0.32; return Math.abs(y) <= hw; }
    var field = new Float32Array(NX * NY), cw = XL / NX, chh = Dp / NY;
    function renderField() {
      var b = blobs(), dd = img.data, i, j;
      for (j = 0; j < NY; j++) { var y = -Dp / 2 + (j + 0.5) * chh, wall = 0.3 * Math.exp(-(Dp / 2 - Math.abs(y)) / 0.6); for (i = 0; i < NX; i++) field[j * NX + i] = wall; }
      for (var k = 0; k < b.length; k++) {
        var o = b[k], rr = o.r * o.r, ext = 3 * o.r;
        var i0 = Math.max(0, Math.floor((o.x - ext) / cw)), i1 = Math.min(NX - 1, Math.ceil((o.x + ext) / cw));
        var j0 = Math.max(0, Math.floor((o.y - ext + Dp / 2) / chh)), j1 = Math.min(NY - 1, Math.ceil((o.y + ext + Dp / 2) / chh));
        for (j = j0; j <= j1; j++) { var dy = -Dp / 2 + (j + 0.5) * chh - o.y; for (i = i0; i <= i1; i++) { var dx = (i + 0.5) * cw - o.x; field[j * NX + i] += o.g * Math.exp(-(dx * dx + dy * dy) / rr); } }
      }
      for (j = 0; j < NY; j++) {
        var yy = -Dp / 2 + (j + 0.5) * chh;
        for (i = 0; i < NX; i++) {
          var p = (j * NX + i) * 4, c = inBody((i + 0.5) * cw, yy) ? [235, 240, 248] : lut[Math.max(0, Math.min(255, Math.round(Math.min(1, field[j * NX + i]) * 255)))];
          dd[p] = c[0]; dd[p + 1] = c[1]; dd[p + 2] = c[2]; dd[p + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0);
    }
    if (reduce) { for (var q = 0; q < CB + 400; q++) sample(); for (q = 0; q < 600; q++) stepWake(0.02); acf(); }
    animate(st, reduce, function (time) {
      var dt = reduce ? 0 : Math.min(0.05, Math.max(0, time - lastT)); lastT = time;
      if (!reduce) { var ns = Math.min(400, Math.round(dt * fs)); for (var q = 0; q < ns; q++) sample(); stepWake(dt); if (++frames % 10 === 0 && filled > 3000) acf(); }
      var g = st.g, s = st.s, W = st.W, H = st.H, narrow = W / s < 520;
      g.fillStyle = "#050c17"; g.fillRect(0, 0, W, H); mono(g, s, 9.5);
      // pipe with vorticity
      var bandH = 30 * s, lead = bandH + 26 * s, pipeH = Math.min(H * 0.4, (W - 16 * s) / XL * Dp), ppm = pipeH / Dp, ox = (W - XL * ppm) / 2, top = lead;
      var X = function (mm) { return ox + mm * ppm; }, Y = function (mm) { return top + (mm + Dp / 2) * ppm; };
      renderField();
      g.imageSmoothingEnabled = true; g.drawImage(off, X(0), Y(-Dp / 2), XL * ppm, Dp * ppm);
      g.strokeStyle = "rgba(230,237,246,.7)"; g.lineWidth = 2 * s;
      g.beginPath(); g.moveTo(X(0), Y(-Dp / 2)); g.lineTo(X(XL), Y(-Dp / 2)); g.moveTo(X(0), Y(Dp / 2)); g.lineTo(X(XL), Y(Dp / 2)); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.4 * s;
      for (var a = -1; a <= 1; a++) { var ay = Y(a * Dp * 0.3); g.beginPath(); g.moveTo(X(1), ay); g.lineTo(X(6), ay); g.lineTo(X(4.8), ay - 3 * s); g.moveTo(X(6), ay); g.lineTo(X(4.8), ay + 3 * s); g.stroke(); }
      // probes: rigid metal-encapsulated needles across the pipe; the real tip motion is nanometres to microns,
      // so it is shown as a strain glow on the PCF section and a displacement readout, not as visible bending
      [xp1, xp2].forEach(function (xp, k) {
        var x = X(xp), rw = Math.max(3 * s, 1.3 * ppm), yt = Y(-Dp / 2) - 15 * s, yb = Y(Dp / 2) + 8 * s, q = defl[k];
        var gr = g.createLinearGradient(x - rw / 2, 0, x + rw / 2, 0);
        gr.addColorStop(0, "#6b7684"); gr.addColorStop(0.45, "#e9eef4"); gr.addColorStop(1, "#59636f");
        g.fillStyle = gr; g.fillRect(x - rw / 2, yt, rw, yb - yt);
        var y0 = Y(-Dp * 0.18), y1 = Y(Dp * 0.18), on = Math.min(1, Math.abs(q) * 1.4);
        g.fillStyle = "rgba(242,160,61," + (0.25 + 0.75 * on).toFixed(2) + ")"; g.fillRect(x - rw * 0.22, y0, rw * 0.44, y1 - y0);
        if (on > 0.05) { g.fillStyle = "rgba(242,160,61," + (0.25 * on).toFixed(2) + ")"; g.beginPath(); g.arc(x, Y(0), rw * 2.2, 0, 7); g.fill(); }
        var nm = Math.abs(q) * (60 + 520 * U * U);
        g.fillStyle = TXT; g.fillText("P-" + (k + 1), x + rw / 2 + 3 * s, Y(-Dp / 2) - 6 * s); g.fillStyle = AMBER; g.fillText("Γ " + Math.round(gam(xp) * 100) + "%", x + rw / 2 + 3 * s + g.measureText("P-1 ").width, Y(-Dp / 2) - 6 * s);
        g.fillStyle = "rgba(230,237,246,.85)"; g.fillText((nm >= 1000 ? (nm / 1000).toFixed(2) + " µm" : nm.toFixed(0) + " nm"), x + rw / 2 + 3 * s, Y(Dp / 2) - 4 * s);
      });
      // decay strip: circulation and peak vorticity of a vortex along the pipe, aligned with the drawing below
      var bb = 6 * s + bandH, bh = bandH - 4 * s;
      g.strokeStyle = GRID; g.lineWidth = 1 * s; g.beginPath(); g.moveTo(X(xr), bb); g.lineTo(X(XL), bb); g.stroke();
      [[gam, AMBER], [wpk, CYAN]].forEach(function (cv, k) {
        g.beginPath();
        for (var xm = xr; xm <= XL + 0.01; xm += 0.5) { var py = bb - Math.min(1, cv[0](xm)) * bh; xm === xr ? g.moveTo(X(xm), py) : g.lineTo(X(xm), py); }
        if (!k) { g.lineTo(X(XL), bb); g.lineTo(X(xr), bb); g.closePath(); g.fillStyle = "rgba(242,160,61,.12)"; g.fill(); }
        g.strokeStyle = cv[1]; g.lineWidth = 1.4 * s; g.stroke();
      });
      g.textAlign = "right";
      g.fillStyle = AMBER; g.fillText(narrow ? "Γ" : "Γ circulation", X(xr) - 4 * s, bb - bh + 8 * s);
      g.fillStyle = CYAN; g.fillText(narrow ? "ω" : "ω peak", X(xr) - 4 * s, bb - 2 * s);
      g.textAlign = "left";
      [xp1, xp2].forEach(function (xp, k) {
        var gv = gam(xp), py = bb - gv * bh;
        g.strokeStyle = "rgba(230,237,246,.25)"; g.setLineDash([2 * s, 3 * s]); g.beginPath(); g.moveTo(X(xp), bb - bh); g.lineTo(X(xp), Y(-Dp / 2) - 15 * s); g.stroke(); g.setLineDash([]);
        g.fillStyle = AMBER; g.beginPath(); g.arc(X(xp), py, 2.6 * s, 0, 7); g.fill();
      });
      if (!narrow) { g.fillStyle = "rgba(230,237,246,.55)"; g.textAlign = "right"; g.fillText("vortex decay downstream", X(XL), bb - bh + 8 * s); g.textAlign = "left"; }
      // dimensions and labels
      var dy0 = Y(Dp / 2) + 9 * s;
      g.strokeStyle = "rgba(230,237,246,.45)"; g.lineWidth = 1 * s;
      g.beginPath(); g.moveTo(X(xr), dy0); g.lineTo(X(xp1), dy0); g.moveTo(X(xp1), dy0 + 6 * s); g.lineTo(X(xp2), dy0 + 6 * s); g.stroke();
      g.fillStyle = TXT; g.textAlign = "center";
      g.fillText("6 mm", X((xr + xp1) / 2), dy0 + 11 * s); g.fillText("L = 15 mm", X((xp1 + xp2) / 2), dy0 + 17 * s);
      g.textAlign = "right"; g.fillStyle = "rgba(230,237,246,.55)"; if (!narrow) g.fillText("D 23.6 mm · slow motion ×1/40", X(XL), Y(-Dp / 2) - 6 * s);
      // vorticity colour bar
      var cbw = 60 * s, cbx = X(XL) - cbw, cby = Y(Dp / 2) + 8 * s;
      for (var c2 = 0; c2 < cbw; c2++) { var cc = lut[Math.round(c2 / cbw * 255)]; g.fillStyle = "rgb(" + cc[0] + "," + cc[1] + "," + cc[2] + ")"; g.fillRect(cbx + c2, cby, 1, 5 * s); }
      g.fillStyle = "rgba(230,237,246,.55)"; g.fillText("|ω|", cbx - 4 * s, cby + 6 * s); g.textAlign = "left";
      // lower panels
      var yb0 = Y(Dp / 2) + 40 * s, yb1 = H - 16 * s, gap = 12 * s, x0 = 8 * s, x3 = W - 8 * s, wsp = narrow ? 0 : (x3 - x0) * 0.26;
      var pS = [x0, x0 + wsp - gap], pT = [narrow ? x0 : x0 + wsp, 0], pA = [0, x3];
      var rest = x3 - pT[0]; pT[1] = pT[0] + rest * 0.5 - gap / 2; pA[0] = pT[1] + gap;
      g.strokeStyle = GRID; g.lineWidth = 1 * s;
      if (!narrow) g.strokeRect(pS[0], yb0, pS[1] - pS[0], yb1 - yb0);
      g.strokeRect(pT[0], yb0, pT[1] - pT[0], yb1 - yb0); g.strokeRect(pA[0], yb0, pA[1] - pA[0], yb1 - yb0);
      g.fillStyle = TXT;
      // spectrum: one interference fringe moving with the summed shift (exaggerated)
      if (!narrow) {
        g.fillText("spectrum, shift ×50", pS[0] + 2 * s, yb0 - 5 * s);
        var sx = function (u) { return pS[0] + (pS[1] - pS[0]) * u; }, shiftNm = dlam / 1000 * 50, span = 8;
        g.strokeStyle = "rgba(230,237,246,.3)"; g.setLineDash([3 * s, 3 * s]); g.beginPath(); g.moveTo(sx(0.5), yb0 + 4 * s); g.lineTo(sx(0.5), yb1 - 4 * s); g.stroke(); g.setLineDash([]);
        g.strokeStyle = AMBER; g.lineWidth = 1.5 * s; g.beginPath();
        for (var u = 0; u <= 1.0001; u += 0.01) { var lam = (u - 0.5) * span - shiftNm, tr = 0.5 + 0.42 * Math.cos(2 * Math.PI * lam / 4 + Math.PI), py = yb1 - 6 * s - tr * (yb1 - yb0 - 14 * s); u ? g.lineTo(sx(u), py) : g.moveTo(sx(u), py); }
        g.stroke(); g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("λ", pS[1] - 10 * s, yb1 + 12 * s);
      }
      // summed wavelength shift
      g.fillStyle = TXT; g.fillText("Δλ, P-1 + P-2", pT[0] + 2 * s, yb0 - 5 * s);
      var nT = Math.round(0.12 * fs), mx = 3; for (var i = 0; i < nT; i++) mx = Math.max(mx, Math.abs(comb[(cp - nT + i + CB * 2) % CB]));
      mx = Math.ceil(mx / 5) * 5;
      var ym = (yb0 + yb1) / 2, ys = (yb1 - yb0) / 2 - 5 * s;
      g.strokeStyle = CYAN; g.lineWidth = 1.2 * s; g.beginPath();
      for (i = 0; i < nT; i += 2) { var v = comb[(cp - nT + i + CB * 2) % CB], px = pT[0] + (pT[1] - pT[0]) * i / (nT - 1), py2 = ym - v / mx * ys; i ? g.lineTo(px, py2) : g.moveTo(px, py2); }
      g.stroke();
      g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("±" + mx + " pm", pT[0] + 3 * s, yb0 + 11 * s); g.textAlign = "right"; g.fillText("120 ms", pT[1], yb1 + 12 * s); g.textAlign = "left";
      // autocorrelation with first zero crossing and ITS
      g.fillStyle = TXT; g.fillText("autocorrelation", pA[0] + 2 * s, yb0 - 5 * s);
      var maxLag = NL / fs, LX = function (lag) { return pA[0] + (pA[1] - pA[0]) * lag / maxLag; }, ry0 = (yb0 + yb1) / 2, rs = (yb1 - yb0) / 2 - 5 * s;
      g.strokeStyle = GRID; g.beginPath(); g.moveTo(pA[0], ry0); g.lineTo(pA[1], ry0); g.stroke();
      g.strokeStyle = "#e6edf6"; g.lineWidth = 1.4 * s; g.beginPath();
      for (var l = 0; l <= NL; l++) { var px3 = LX(l / fs), py3 = ry0 - R[l] * rs; l ? g.lineTo(px3, py3) : g.moveTo(px3, py3); }
      g.stroke();
      if (est.its) {
        g.setLineDash([3 * s, 3 * s]); g.lineWidth = 1 * s;
        g.strokeStyle = CYAN; g.beginPath(); g.moveTo(LX(est.t0), yb0 + 2 * s); g.lineTo(LX(est.t0), yb1); g.stroke();
        g.strokeStyle = AMBER; g.beginPath(); g.moveTo(LX(est.its), yb0 + 2 * s); g.lineTo(LX(est.its), yb1); g.stroke(); g.setLineDash([]);
        g.fillStyle = CYAN; g.fillText("τ0", LX(est.t0) + 3 * s, yb1 - 4 * s); g.fillStyle = AMBER; g.fillText("ITS", LX(est.its) + 3 * s, yb0 + 11 * s);
      }
      g.fillStyle = "rgba(230,237,246,.5)"; g.textAlign = "right"; g.fillText("lag 0–100 ms", pA[1], yb1 + 12 * s); g.textAlign = "left";
      var vcEst = est.its ? Ls / 1000 / est.its : 0;
      vo.textContent = "f " + (est.f || 0).toFixed(0) + " Hz · ITS " + (est.its * 1000).toFixed(1) + " ms · vc " + vcEst.toFixed(2) + " m/s · Re " + (Math.round(U * Dp / 1000 / nu / 100) * 100).toLocaleString("en-GB");
    });
  };
  Demos.flow = Demos.vortex;

  /* Weigh-in-motion traffic sensing, following the parallel two-probe arrangement: one output signal, 2 shifts per axle,
     speed from the first and third shifts, wheelbase from the first and second, ANN models for the features */
  /* side-view vehicle silhouettes; x in metres from the front bumper (true scale, so wheels sit on the real axles),
     y in metres above the road (lightly exaggerated so small vehicles stay readable) */
  function drawVehicle(g, s, c, xf, gy, ppm, hk) {
    var P = function (x, y) { return [xf - x * ppm, gy - y * hk]; };
    var poly = function (pts, fill, stroke) { g.beginPath(); pts.forEach(function (q, i) { var p = P(q[0], q[1]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } };
    var line = function (pts) { g.beginPath(); pts.forEach(function (q, i) { var p = P(q[0], q[1]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke(); };
    var dot = function (x, y, r, fill) { var p = P(x, y); g.beginPath(); g.arc(p[0], p[1], Math.max(1.2 * s, r * hk), 0, 7); g.fillStyle = fill; g.fill(); };
    var wheel = function (x, r, spokes) {
      var p = P(x, r), rr = Math.max(2 * s, r * hk);
      g.beginPath(); g.arc(p[0], p[1], rr, 0, 7); g.fillStyle = spokes ? "rgba(5,12,23,.2)" : "#0b0f15"; g.fill();
      g.strokeStyle = "#cfd8e3"; g.lineWidth = (spokes ? 1 : 1.4) * s; g.stroke();
      g.beginPath(); g.arc(p[0], p[1], Math.max(0.8 * s, rr * (spokes ? 0.12 : 0.4)), 0, 7); g.fillStyle = "#8a96a6"; g.fill();
    };
    var body = c.c, tint = "rgba(255,255,255,.07)", glass = "rgba(170,205,240,.28)";
    g.lineJoin = "round"; g.lineCap = "round"; g.lineWidth = 1.3 * s;
    if (c.n === "bicycle") {
      wheel(0.35, 0.34, true); wheel(1.45, 0.34, true);
      g.strokeStyle = body; g.lineWidth = 1.4 * s;
      line([[1.45, 0.34], [0.95, 0.3], [1.12, 0.86], [1.45, 0.34]]); line([[0.95, 0.3], [0.52, 0.86], [1.12, 0.86]]); line([[0.35, 0.34], [0.5, 0.95], [0.42, 1.0]]);
      g.strokeStyle = "#e6edf6"; g.lineWidth = 1.6 * s;
      line([[1.15, 0.92], [0.78, 1.45]]); line([[0.82, 1.4], [0.46, 1.0]]); line([[1.15, 0.92], [0.9, 0.62], [0.98, 0.3]]);
      dot(0.72, 1.6, 0.13, "#e6edf6");
    } else if (c.n === "motorcycle") {
      wheel(0.4, 0.3); wheel(1.75, 0.3);
      g.strokeStyle = "#cfd8e3"; g.lineWidth = 1.4 * s; line([[0.4, 0.3], [0.62, 0.98]]); line([[1.75, 0.3], [1.3, 0.5]]);
      g.lineWidth = 1.2 * s;
      poly([[0.62, 0.8], [0.95, 0.98], [1.3, 0.88], [1.95, 0.9], [2.05, 0.75], [1.35, 0.68], [1.2, 0.42], [0.82, 0.42]], body, null);
      g.strokeStyle = "#e6edf6"; g.lineWidth = 1.8 * s;
      line([[1.35, 0.95], [1.0, 1.42]]); line([[1.02, 1.36], [0.62, 1.02]]); line([[1.35, 0.95], [1.05, 0.62], [1.15, 0.38]]);
      dot(0.9, 1.52, 0.15, body); dot(0.86, 1.52, 0.07, "#0b0f15");
    } else if (c.n === "car") {
      poly([[0, 0.35], [0, 0.7], [0.15, 0.78], [1.05, 0.88], [1.75, 1.42], [3.05, 1.44], [3.85, 0.98], [4.2, 0.92], [4.2, 0.35]], tint, body);
      poly([[1.15, 0.92], [1.78, 1.34], [2.35, 1.35], [2.35, 0.92]], glass, null); poly([[2.45, 0.92], [2.45, 1.35], [3.0, 1.36], [3.65, 0.95]], glass, null);
      dot(0.05, 0.62, 0.06, "#f4e9b0"); dot(4.17, 0.7, 0.06, "#e0503c");
      wheel(0.85, 0.31); wheel(3.35, 0.31);
    } else if (c.n === "van") {
      poly([[0, 0.35], [0, 0.98], [0.55, 1.12], [1.05, 2.0], [1.3, 2.2], [5.4, 2.2], [5.4, 0.35]], tint, body);
      poly([[0.68, 1.18], [1.12, 1.95], [1.55, 1.95], [1.55, 1.2]], glass, null);
      for (var w = 0; w < 4; w++) { var xa = 1.75 + w * 0.88; poly([[xa, 1.35], [xa, 1.9], [xa + 0.74, 1.9], [xa + 0.74, 1.35]], glass, null); }
      g.strokeStyle = "rgba(230,237,246,.35)"; g.lineWidth = 1 * s; line([[1.65, 0.45], [1.65, 1.25]]);
      dot(0.04, 0.85, 0.06, "#f4e9b0"); dot(5.37, 0.8, 0.07, "#e0503c");
      wheel(0.9, 0.35); wheel(4.25, 0.35);
    } else {
      poly([[0, 0.4], [0, 2.75], [0.2, 2.98], [9.5, 2.98], [9.5, 0.4]], tint, body);
      poly([[0.04, 1.35], [0.04, 2.6], [0.32, 2.6], [0.32, 1.35]], glass, null);
      g.fillStyle = AMBER; var dpos = P(0.4, 2.85); g.fillRect(dpos[0] - 1.2 * ppm, dpos[1], 1.2 * ppm, Math.max(1.5 * s, 0.18 * hk));
      [[0.45, 1.25], [4.6, 5.4]].forEach(function (dr) { poly([[dr[0], 0.48], [dr[0], 2.45], [dr[1], 2.45], [dr[1], 0.48]], "rgba(170,205,240,.14)", "rgba(230,237,246,.4)"); });
      [[1.45, 4.45], [5.6, 9.25]].forEach(function (seg) { var n = Math.round((seg[1] - seg[0]) / 1.0), wd = (seg[1] - seg[0]) / n; for (var k = 0; k < n; k++) poly([[seg[0] + k * wd + 0.06, 1.6], [seg[0] + k * wd + 0.06, 2.5], [seg[0] + (k + 1) * wd - 0.06, 2.5], [seg[0] + (k + 1) * wd - 0.06, 1.6]], glass, null); });
      g.strokeStyle = body; g.lineWidth = 1 * s; line([[0.3, 1.0], [9.45, 1.0]]);
      dot(0.04, 0.7, 0.08, "#f4e9b0"); dot(9.46, 0.75, 0.09, "#e0503c");
      wheel(1.9, 0.5); wheel(7.5, 0.5);
    }
    g.lineCap = "butt";
  }
  Demos.traffic = function (box, reduce) {
    box.classList.add("tall");
    var st = setup(box, "Vehicles cross two buried fibre probes wired in parallel; the single output signal shows two wavelength shifts per axle, from which speed, wheelbase, weight and class are found");
    var rate = 10, vo = readout(st);
    slider(st, "Traffic", 4, 30, 1, rate, function (x) { return x + " veh/min"; }, function (x) { rate = x; });
    note(box, "Fibre-optic weigh-in-motion. Two SMF-PCF-SMF probes lie under the road across the lane, wired in parallel to one interrogator channel, so each axle gives two wavelength shifts, one per probe. Speed is the probe spacing divided by the time between shifts 1 and 3, and wheelbase is speed times the time between shifts 1 and 2. Shift height follows wheel load at about 40 pm per 100 kg. ANN models take the processed signal and return speed, weight, wheelbase and class. The reported probe spacing was 5.8 m; 8 m is used here so that a bus clears the first probe before reaching the second.");
    var CL = [
      { n: "bicycle", len: 1.8, wd: 0.6, ax: [0.35, 1.45], ld: [35, 50], v: [12, 20], p: 0.16, c: "#9fe3c0" },
      { n: "motorcycle", len: 2.1, wd: 0.8, ax: [0.4, 1.75], ld: [80, 140], v: [20, 45], p: 0.26, c: "#c6a6ff" },
      { n: "car", len: 4.2, wd: 1.8, ax: [0.85, 3.35], ld: [750, 550], v: [20, 45], p: 0.34, c: CYAN },
      { n: "van", len: 5.4, wd: 2.0, ax: [0.9, 4.25], ld: [1300, 1700], v: [20, 40], p: 0.14, c: "#8fb4ff" },
      { n: "bus", len: 9.5, wd: 2.5, ax: [1.9, 7.5], ld: [3000, 6000], v: [18, 35], p: 0.10, c: AMBER }];
    var P1 = 4, P2 = 12, X0 = -6, X1 = 26, T = 0, lastT = 0, veh = [], hits = [], hist = [], cur = null, noise = new Float32Array(8192);
    for (var i = 0; i < 8192; i++) noise[i] = gauss();
    function pick() { var r = Math.random(), a = 0; for (var k = 0; k < CL.length; k++) { a += CL[k].p; if (r < a) return k; } return 2; }
    function spawn() {
      var last = veh[veh.length - 1]; if (last && last.x - CL[last.k].len < X0 + 9) return;
      // keep one vehicle over the probes at a time, as the method assumes
      if (veh.some(function (o) { return !o.done; }) && veh.length) return;
      var k = pick(), c = CL[k], v = (c.v[0] + Math.random() * (c.v[1] - c.v[0])) / 3.6;
      veh.push({ id: Math.random(), k: k, x: X0, v: v, done: false, sh: [] });
    }
    function amp(axleKg) { return 0.4 * axleKg / 2; } // pm, one wheel track over each probe
    function infer(o) {
      var sh = o.sh.slice().sort(function (a, b) { return a.t - b.t; }), n = sh.length / 2;
      var t1 = sh[0].t, t2 = sh[1].t, t3 = sh[n].t;
      var spd = (P2 - P1) / (t3 - t1) * (1 + 0.015 * gauss()), wb = spd * (sh[n - 1].t - t1) * (1 + 0.02 * gauss());
      var wt = 0; for (var k = 0; k < n; k++) wt += 2 * sh[k].a / 0.4; wt *= 1 + 0.04 * gauss();
      var sc = CL.map(function (q) {
        var qw = q.ld.reduce(function (a, b) { return a + b; }, 0), qb = q.ax[q.ax.length - 1] - q.ax[0];
        var dd = Math.pow((wb - qb) / 0.4, 2) + Math.pow(Math.log(wt / qw) / 0.3, 2);
        return Math.exp(-dd / 2);
      });
      var sum = sc.reduce(function (a, b) { return a + b; }, 0) || 1; sc = sc.map(function (x) { return x / sum; });
      var best = 0; sc.forEach(function (x, k) { if (x > sc[best]) best = k; });
      sh.forEach(function (h, k) { h.num = k + 1; });
      cur = { t: T, k: best, p: sc, spd: spd * 3.6, wb: wb, wt: wt, id: o.id, seed: wb * 3.1 + Math.log(wt) };
      hist.push({ t: T, k: best, spd: spd * 3.6 });
      vo.textContent = CL[best].n + " · " + (spd * 3.6).toFixed(0) + " km/h · wheelbase " + wb.toFixed(2) + " m · " + (wt < 1000 ? wt.toFixed(0) + " kg" : (wt / 1000).toFixed(1) + " t") + " · " + Math.round(sc[best] * 100) + "%";
    }
    function update(dt) {
      T += dt;
      if (Math.random() < rate / 60 * dt * 1.6) spawn();
      veh.forEach(function (o) {
        var x0 = o.x, c = CL[o.k]; o.x += o.v * dt;
        c.ax.forEach(function (a, j) {
          [P1, P2].forEach(function (P, pi) {
            if (x0 - a < P && o.x - a >= P) { var h = { t: T - (o.x - a - P) / o.v, p: pi, a: amp(c.ld[j]), w: 0.3 / o.v, id: o.id }; hits.push(h); o.sh.push(h); }
          });
        });
        if (!o.done && o.sh.length === 2 * c.ax.length) { o.done = true; infer(o); }
      });
      veh = veh.filter(function (o) { return o.x - CL[o.k].len < X1 + 1; });
      hits = hits.filter(function (h) { return T - h.t < 6; });
      hist = hist.filter(function (h) { return T - h.t < 60; });
    }
    if (reduce) { for (var q = 0; q < 1600; q++) update(0.05); }
    animate(st, reduce, function (time) {
      var dt = reduce ? 0 : Math.min(0.05, Math.max(0, time - lastT)); lastT = time;
      if (!reduce) update(dt);
      var g = st.g, s = st.s, W = st.W, H = st.H, narrow = W / s < 560;
      g.fillStyle = "#050c17"; g.fillRect(0, 0, W, H); mono(g, s, 9.5);
      var L0 = 8 * s, L1 = narrow ? W - 8 * s : W * 0.6, rY0 = 18 * s, rY1 = narrow ? H * 0.27 : H * 0.36;
      var XM = function (m) { return L0 + (L1 - L0) * (m - X0) / (X1 - X0); }, ppm = (L1 - L0) / (X1 - X0), cyR = (rY0 + rY1) / 2;
      // road in side view, probes buried just under the surface
      var gy = rY1 - 12 * s;
      g.fillStyle = "#0a1422"; g.fillRect(L0, rY0, L1 - L0, gy - rY0);
      g.fillStyle = "#1b2532"; g.fillRect(L0, gy, L1 - L0, rY1 - gy);
      g.strokeStyle = "rgba(230,237,246,.45)"; g.lineWidth = 1 * s; g.beginPath(); g.moveTo(L0, gy); g.lineTo(L1, gy); g.stroke();
      [P1, P2].forEach(function (P, k) {
        var on = hits.some(function (h) { return h.p === k && Math.abs(T - h.t) < 0.12; });
        g.fillStyle = on ? (k ? AMBER : CYAN) : (k ? "rgba(242,160,61,.55)" : "rgba(79,209,224,.55)");
        g.fillRect(XM(P) - 4 * s, gy + 3 * s, 8 * s, 3 * s);
        if (on) { g.fillStyle = k ? "rgba(242,160,61,.25)" : "rgba(79,209,224,.25)"; g.beginPath(); g.arc(XM(P), gy + 4.5 * s, 9 * s, 0, 7); g.fill(); }
        g.strokeStyle = "rgba(230,237,246,.12)"; g.setLineDash([2 * s, 4 * s]); g.beginPath(); g.moveTo(XM(P), rY0); g.lineTo(XM(P), gy); g.stroke(); g.setLineDash([]);
        g.fillStyle = TXT; g.textAlign = "center"; g.fillText("S" + (k + 1), XM(P), rY1 + 11 * s); g.textAlign = "left";
      });
      g.strokeStyle = "rgba(230,237,246,.45)"; g.lineWidth = 1 * s; g.beginPath(); g.moveTo(XM(P1), rY0 - 7 * s); g.lineTo(XM(P2), rY0 - 7 * s); g.stroke();
      g.fillStyle = "rgba(230,237,246,.65)"; g.textAlign = "center"; g.fillText("8 m", XM((P1 + P2) / 2), rY0 - 10 * s); g.textAlign = "left";
      g.save(); g.beginPath(); g.rect(L0, rY0, L1 - L0, rY1 - rY0); g.clip();
      var hk = Math.min(ppm * 1.5, (gy - rY0 - 6 * s) / 3.1);
      veh.forEach(function (o) { drawVehicle(g, s, CL[o.k], XM(o.x), gy, ppm, hk); });
      g.restore();
      // single output signal from the two parallel probes
      var tY0 = rY1 + 30 * s, tY1 = narrow ? H * 0.6 : H - 18 * s, win = 4, mx = 25;
      hits.forEach(function (h) { if (T - h.t < win) mx = Math.max(mx, h.a); });
      g.fillStyle = TXT; g.fillText("one output: S1 ∥ S2, Δλ", L0, tY0 - 8 * s);
      g.fillStyle = "rgba(230,237,246,.5)"; g.textAlign = "right"; g.fillText("peak " + Math.round(mx) + " pm", L1, tY0 - 8 * s); g.textAlign = "left";
      g.strokeStyle = GRID; g.strokeRect(L0, tY0, L1 - L0, tY1 - tY0);
      var base = tY1 - 6 * s, hgt = tY1 - tY0 - 22 * s;
      g.strokeStyle = "#e6edf6"; g.lineWidth = 1.2 * s; g.beginPath();
      for (var x = 0; x <= L1 - L0; x += 1.2 * s) {
        var tt = T - win + x / (L1 - L0) * win, v = 0;
        hits.forEach(function (h) { var u = (tt - h.t) / h.w; if (u > -4 && u < 4) v += h.a * Math.exp(-u * u); });
        v += 2.66 * noise[(Math.floor(tt * 500)) & 8191];
        var y = base - v / mx * hgt; x ? g.lineTo(L0 + x, y) : g.moveTo(L0 + x, y);
      }
      g.stroke();
      // numbered shifts for the latest classified vehicle
      hits.forEach(function (h) {
        if (!h.num || T - h.t > win) return;
        var px = L0 + (h.t - (T - win)) / win * (L1 - L0), py = base - h.a / mx * hgt;
        g.fillStyle = h.p ? AMBER : CYAN; g.textAlign = "center"; g.fillText(String(h.num), px, Math.max(tY0 + 10 * s, py - 5 * s)); g.textAlign = "left";
      });
      g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("last 4 s", L1 - 50 * s, tY1 + 12 * s);
      g.fillStyle = CYAN; g.fillText("S1", L0 + 2 * s, tY1 + 12 * s); g.fillStyle = AMBER; g.fillText("S2", L0 + 22 * s, tY1 + 12 * s);
      // ANN panel
      var N0 = narrow ? 8 * s : W * 0.64, N1 = W - 8 * s, nY0 = narrow ? H * 0.68 : 18 * s, nY1 = narrow ? H - 8 * s : H * 0.66;
      var age = cur ? T - cur.t : 9, layers = [5, 5, 5, 5, 5], nL = layers.length;
      var lx = function (k) { return N0 + 30 * s + (N1 - N0 - 112 * s) * k / (nL - 1); }, ny = function (n, j) { return nY0 + 14 * s + (nY1 - nY0 - 22 * s) * (j + 0.5) / n; };
      var act = function (k, j) { if (!cur) return 0.15; return 0.5 + 0.5 * Math.sin(cur.seed * (k + 1.3) + j * 2.1 + k); };
      for (var k = 0; k < nL - 1; k++) for (var a = 0; a < 5; a++) for (var b = 0; b < 5; b++) {
        var lit = Math.max(0, 1 - Math.abs(age * 3 - (k + 0.5)));
        g.strokeStyle = "rgba(79,209,224," + (0.06 + 0.4 * lit * act(k, a)).toFixed(2) + ")"; g.lineWidth = 1 * s;
        g.beginPath(); g.moveTo(lx(k), ny(5, a)); g.lineTo(lx(k + 1), ny(5, b)); g.stroke();
      }
      for (k = 0; k < nL; k++) for (a = 0; a < 5; a++) {
        var on = Math.max(0, 1 - Math.abs(age * 3 - k)) * act(k, a) + 0.15;
        g.fillStyle = "rgba(79,209,224," + Math.min(1, on).toFixed(2) + ")"; g.beginPath(); g.arc(lx(k), ny(5, a), 3.4 * s, 0, 7); g.fill();
      }
      // input glyph: a tiny copy of the signal
      g.strokeStyle = "rgba(230,237,246,.6)"; g.lineWidth = 1 * s; g.beginPath();
      for (var q2 = 0; q2 <= 20; q2++) { var gx = N0 + 2 * s + q2 * 1.1 * s, gy = (nY0 + nY1) / 2 - (q2 % 5 === 2 ? 10 : 0) * s; q2 ? g.lineTo(gx, gy) : g.moveTo(gx, gy); }
      g.stroke();
      var ox = lx(nL - 1) + 10 * s, bw = N1 - ox - 62 * s;
      CL.forEach(function (c, j) {
        var y = ny(5, j), p = cur && age > 1.4 ? cur.p[j] : 0;
        g.fillStyle = "rgba(230,237,246,.08)"; g.fillRect(ox, y - 4 * s, bw, 8 * s);
        g.fillStyle = c.c; g.fillRect(ox, y - 4 * s, bw * p, 8 * s);
        g.fillStyle = cur && age > 1.4 && cur.k === j ? "#fff" : TXT; g.fillText(c.n, ox + bw + 5 * s, y + 3 * s);
      });
      g.fillStyle = "rgba(230,237,246,.55)"; g.fillText("signal → ANN → class", N0 + 2 * s, nY0 + 2 * s);
      // traffic statistics
      if (!narrow) {
        var sY0 = H * 0.74, sY1 = H - 16 * s, n = hist.length, ms = n ? hist.reduce(function (a2, h) { return a2 + h.spd; }, 0) / n : 0, span = Math.min(60, T) || 1;
        g.fillStyle = TXT; g.fillText("last min: " + (n / span * 60).toFixed(0) + " veh/min · " + ms.toFixed(0) + " km/h avg", N0 + 2 * s, sY0);
        var cw = (N1 - N0) / CL.length, mc = 1; CL.forEach(function (c, j) { mc = Math.max(mc, hist.filter(function (h) { return h.k === j; }).length); });
        CL.forEach(function (c, j) {
          var cnt = hist.filter(function (h) { return h.k === j; }).length, hb = (sY1 - sY0 - 14 * s) * cnt / mc;
          g.fillStyle = c.c; g.globalAlpha = 0.8; g.fillRect(N0 + j * cw + 4 * s, sY1 - hb, cw - 8 * s, hb); g.globalAlpha = 1;
          g.fillStyle = "rgba(230,237,246,.6)"; g.textAlign = "center"; g.fillText(String(cnt), N0 + j * cw + cw / 2, sY1 - hb - 3 * s); g.textAlign = "left";
        });
      }
      if (!cur) vo.textContent = "waiting for the first vehicle";
    });
  };

  /* Phase-sensitive OTDR, the principle behind distributed acoustic sensing.
     Pulse 50 ns (c·τ/2n = 5.1 m), n = 1.468, sampling 100 MS/s (channel spacing c/2n·fs = 1.02 m),
     maximum pulse rate c/2nL, acoustic band half of that. Backscatter of each channel is a coherent sum of
     random scatterers inside the pulse, so intensity speckle and fading come out of the model.
     Phase change over the gauge: Δφ = 4π·n·ξ·ΔL/λ with ξ = 0.78 at 1550 nm (1 rad ≈ 108 nm of stretch). */
  Demos.otdr = function (box, reduce) {
    box.classList.add("das-demo");
    var st = setup(box, "Simulated phase-sensitive OTDR: a pulse travels along the fibre, Rayleigh backscatter returns from every point, and the phase change over a gauge length becomes one row of a waterfall of distance against time");
    var C0 = 299792458, NG = 1.468, LAM = 1550e-9, XI = 0.78, KPH = 4 * Math.PI * NG * XI / LAM;
    var TAU = 50e-9, PL = C0 * TAU / (2 * NG), FS = 100e6, DZ = C0 / (2 * NG * FS), DS = 0.2;
    var NR = 120, ROWS_PER_S = 40, NCOL = 300, CYC = 3.2;
    var src = "tap", Lkm = 50, G = 10, posF = 0.6;
    var L = Lkm * 1000, zD = posF * L, wc = zD;
    var SRC = [["tap", "Tap"], ["ship", "Vessel"], ["whale", "Whale"], ["quake", "Quake"]];

    /* ---------- controls ---------- */
    var seg = el("div", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Source");
    var sbt = SRC.map(function (d) { var b = el("button", null, d[1]); b.type = "button"; b.setAttribute("aria-pressed", d[0] === src ? "true" : "false"); seg.appendChild(b); b.addEventListener("click", function () { setSrc(d[0]); }); return b; });
    st.ctl.appendChild(seg);
    var posS = slider(st, "Position", 0, 1000, 1, posF * 1000, function (v) { return (v / 1000 * Lkm).toFixed(Lkm < 10 ? 2 : 1) + " km"; }, function (v) { posF = v / 1000; zD = posF * L; wc = zD; place(); dirty(); });
    var posOut = posS.nextSibling;
    slider(st, "Gauge length", 2, 50, 1, G, function (v) { return v + " m"; }, function (v) { G = v; dirty(); });
    slider(st, "Cable length", 1, 100, 1, Lkm, function (v) { return v + " km"; }, function (v) { Lkm = v; L = v * 1000; zD = posF * L; wc = zD; posOut.textContent = (zD / 1000).toFixed(Lkm < 10 ? 2 : 1) + " km"; reset(); dirty(); });
    var ro = readout(st); ro.className = "wide"; ro.setAttribute("aria-live", "polite");
    note(box, "Simulated phase-sensitive OTDR: each pulse travels down the cable, light scattered back is timed to give distance, and the phase change over the gauge length becomes one row of the waterfall. Strain values are illustrative and pulse flight is slowed for viewing.");

    // on narrow screens the application chips scroll sideways; make that row reachable by keyboard only then
    function chipsTab() { var u = document.getElementById("dasApps"); if (!u) return; if (u.scrollWidth > u.clientWidth + 1) u.setAttribute("tabindex", "0"); else u.removeAttribute("tabindex"); }
    chipsTab(); window.addEventListener("resize", chipsTab);
    function fmtN(v) { return Math.round(v).toLocaleString("en-GB"); }
    function hz(v) { return v >= 1000 ? (v / 1000).toFixed(2) + " kHz" : v.toFixed(0) + " Hz"; }
    function status() {
      var f = C0 / (2 * NG * L), nm = LAM / (4 * Math.PI * NG * XI) * 1e9;
      if (box.clientWidth < 520) { ro.textContent = Lkm + " km · pulses " + hz(f) + " · band " + hz(f / 2) + " · " + fmtN(L / DZ) + " ch at " + DZ.toFixed(2) + " m · resolution ≈ G + pulse = " + (G + PL).toFixed(1) + " m · 1 rad ≈ " + nm.toFixed(0) + " nm (ξ 0.78, 1550 nm)"; return; }
      ro.textContent = Lkm + " km: pulse rate up to " + hz(f) + ", acoustic band " + hz(f / 2) + ", " + fmtN(L / DZ) + " channels at " + DZ.toFixed(2) + " m · resolution ≈ G + pulse = " + (G + PL).toFixed(1) + " m · 1 rad ≈ " + nm.toFixed(0) + " nm stretch over G (" + (nm / G).toFixed(1) + " nε, ξ 0.78, 1550 nm)";
    }

    /* ---------- seeded random numbers (positions keep their scatterers while you drag) ---------- */
    function hu(n) { n = n | 0; n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n ^= n >>> 16; return ((n >>> 0) + 0.5) / 4294967296; }
    function hg(n) { return Math.sqrt(-2 * Math.log(hu(n * 2 + 1))) * Math.cos(2 * Math.PI * hu(n * 2 + 2)); }

    /* ---------- tap mode: zoomed window, scatterer model ---------- */
    var fdD, PADM = 30, PADC = Math.round(PADM / DZ), ZW, w0, nCh, NS, sRe, sIm, e0r, e0i, e1r, e1i, I0, I1, dph, pr, pi2;
    function tapWindow() {
      ZW = Math.min(400, L); w0 = Math.max(0, Math.min(L - ZW, wc - ZW / 2)); nCh = Math.floor(ZW / DZ);
      var extra = (50 + 2 * PADM) / DZ + 2, nE = nCh + Math.ceil(extra);
      NS = Math.ceil((nE * DZ + PL + 2) / DS) + 2;
      sRe = new Float32Array(NS); sIm = new Float32Array(NS); pr = new Float64Array(NS + 1); pi2 = new Float64Array(NS + 1);
      var gi0 = Math.floor((w0 - PADM) / DS);
      for (var j = 0; j < NS; j++) { sRe[j] = hg(gi0 + j); sIm[j] = hg(gi0 + j + 7777777); }
      e0r = new Float32Array(nE); e0i = new Float32Array(nE); e1r = new Float32Array(nE); e1i = new Float32Array(nE); I0 = new Float32Array(nE); I1 = new Float32Array(nE); dph = new Float32Array(nCh); fdD = new Uint8Array(nCh);
      field(0, e0r, e0i, 11);
      for (var c = 0; c < nCh; c++) I0[c] = (e0r[c + PADC] * e0r[c + PADC] + e0i[c + PADC] * e0i[c + PADC]) / (2 * PL / DS);
    }
    var NOISE = 0.12;
    function field(eps, er, ei, seed) { // backscattered field of every channel for a strain eps in a 2 m section at zD
      var gi0 = Math.floor((w0 - PADM) / DS), a = zD - 1;
      pr[0] = 0; pi2[0] = 0;
      for (var j = 0; j < NS; j++) {
        var z = (gi0 + j) * DS, u = eps * Math.min(2, Math.max(0, z - a)), ph = KPH * u, c = Math.cos(ph), sn = Math.sin(ph);
        pr[j + 1] = pr[j] + sRe[j] * c - sIm[j] * sn; pi2[j + 1] = pi2[j] + sRe[j] * sn + sIm[j] * c;
      }
      var off = (w0 - PADM) / DS - gi0, np = PL / DS;
      for (var ch = 0; ch < er.length; ch++) {
        var j0 = Math.floor(off + ch * DZ / DS), j1 = Math.min(NS, Math.floor(j0 + np));
        er[ch] = pr[j1] - pr[j0] + NOISE * (seed ? hg(seed * 100003 + ch) : gauss());
        ei[ch] = pi2[j1] - pi2[j0] + NOISE * (seed ? hg(seed * 100003 + ch + 50000) : gauss());
      }
    }
    function wrap(p) { while (p > Math.PI) p -= 2 * Math.PI; while (p < -Math.PI) p += 2 * Math.PI; return p; }
    var EPS_T = 1.8 / (KPH * 2), FT = 2;
    function tapRow(ts) {
      field(EPS_T * Math.sin(2 * Math.PI * FT * ts), e1r, e1i, 0);
      var gch = Math.max(1, Math.round(G / DZ));
      for (var c = 0; c < nCh; c++) I1[c] = (e1r[c + PADC] * e1r[c + PADC] + e1i[c + PADC] * e1i[c + PADC]) / (2 * PL / DS);
      for (var ch = 0; ch < nCh; ch++) {
        // gauge [k0, k1] centred on the displayed channel: centre of [z(k0), z(k1) + pulse] = z(ch)
        var k0 = Math.round(ch + PADC - PL / (2 * DZ) - gch / 2), k = k0 + gch;
        var pa = Math.atan2(e1i[k] * e0r[k] - e1r[k] * e0i[k], e1r[k] * e0r[k] + e1i[k] * e0i[k]);
        var pb = Math.atan2(e1i[k0] * e0r[k0] - e1r[k0] * e0i[k0], e1r[k0] * e0r[k0] + e1i[k0] * e0i[k0]);
        dph[ch] = wrap(pa - pb);
        var A0 = e0r[k0] * e0r[k0] + e0i[k0] * e0i[k0], A1 = e0r[k] * e0r[k] + e0i[k] * e0i[k];
        fdD[ch] = Math.min(A0, A1) / (2 * PL / DS) < 0.04 ? 1 : 0;
      }
      return dph;
    }

    /* ---------- signature modes: full cable, one sample channel per column ---------- */
    var amp = new Float32Array(NCOL), rowv = new Float32Array(NCOL), sig = { xv: 0, dir: 1, tCall: 0, tQ: 0 };
    var VS = 6, CW = 1500, RW = 2000, VP = 8000, VSS = 4500, FW = 18;
    var EPS = { ship: 1.2e-8, whale: 1.6e-8, P: 1.2e-8, S: 2.4e-8 }, WI = 8;
    function dtRow() { return src === "tap" ? 0.025 : src === "ship" ? 10 : src === "whale" ? 0.2 : Math.max(0.1, (L / VSS + 6) / NR); }
    function quakePeriod() { return L / VSS + 9; }
    function ricker(t, f) { var a = Math.PI * f * t; a *= a; return (1 - 2 * a) * Math.exp(-a); }
    function sigVal(x, ts) {
      if (src === "ship") { var d = (x - sig.xv) / 600; return d * d > 9 ? 0 : EPS.ship * Math.exp(-d * d) * gauss(); }
      if (src === "whale") {
        var R = Math.sqrt(RW * RW + (x - zD) * (x - zD)), wv = 0; // repeated calls, one every WI seconds
        for (var kc = 0; kc < 4; kc++) { if (sig.tCall - kc * WI < sig.w0) break; var tau = ts - (sig.tCall - kc * WI) - R / CW; if (tau >= 0 && tau <= 1) wv += EPS.whale * Math.sqrt(RW / R) * Math.sin(Math.PI * tau) * Math.cos(2 * Math.PI * FW * tau); }
        return wv;
      }
      var tp = ts - sig.tQ - (L - x) / VP, tsv = ts - sig.tQ - (L - x) / VSS;
      var v = EPS.P * ricker(tp - 0.3, 2) + EPS.S * ricker(tsv - 0.4, 1);
      if (tsv > 0.8) v += EPS.S * 0.35 * Math.exp(-(tsv - 0.8) / 3) * gauss();
      return v;
    }
    function sigRow(ts) {
      var dt = dtRow();
      if (src === "ship") { sig.xv += sig.dir * VS * dt; if (sig.xv > 0.98 * L) sig.dir = -1; if (sig.xv < 0.02 * L) sig.dir = 1; zD = sig.xv; posF = zD / L; if (!drag) { posS.value = String(Math.round(posF * 1000)); posOut.textContent = (zD / 1000).toFixed(Lkm < 10 ? 2 : 1) + " km"; } }
      if (src === "whale" && ts - sig.tCall > WI) sig.tCall += WI;
      if (src === "quake" && ts - sig.tQ > quakePeriod()) sig.tQ = ts + 0.5;
      var kg = KPH * G;
      for (var c = 0; c < NCOL; c++) { var x = (c + 0.5) / NCOL * L; rowv[c] = wrap(kg * sigVal(x, ts) + 0.035 * gauss() / Math.max(0.3, amp[c])); }
      return rowv;
    }

    /* ---------- waterfall buffer (same colour scale as the hero panel) ---------- */
    var LUT = new Uint8ClampedArray(256 * 3);
    (function () {
      var S = [[0, [214, 250, 255]], [0.15, [79, 209, 224]], [0.4, [10, 40, 60]], [0.5, [5, 12, 23]], [0.6, [70, 40, 10]], [0.85, [255, 176, 72]], [1, [255, 236, 200]]];
      for (var i = 0; i < 256; i++) {
        var t = i / 255, k = 0; while (k < S.length - 2 && t > S[k + 1][0]) k++;
        var f = (t - S[k][0]) / (S[k + 1][0] - S[k][0]);
        for (var c = 0; c < 3; c++) LUT[i * 3 + c] = S[k][1][c] + (S[k + 1][1][c] - S[k][1][c]) * f;
      }
    })();
    var off = document.createElement("canvas"), og = off.getContext("2d"), oimg = null, nCols = 0, tSim = 0, rowsDone = 0, acc = 0, lastT = 0;
    function reset() {
      if (src === "tap") tapWindow();
      for (var c = 0; c < NCOL; c++) amp[c] = Math.sqrt(-Math.log(hu(c * 31 + 5 + Lkm * 977)));
      nCols = src === "tap" ? nCh : NCOL; off.width = nCols; off.height = NR; og.fillStyle = "#050c17"; og.fillRect(0, 0, nCols, NR);
      oimg = og.createImageData(nCols, 1); rowsDone = 0;
      if (src === "ship") { sig.xv = zD; sig.dir = posF > 0.7 ? -1 : 1; }
      if (src === "whale") sig.tCall = sig.w0 = tSim + 0.3;
      if (src === "quake") sig.tQ = tSim + 0.3;
      status();
    }
    function pushRow() {
      var dt = dtRow(); tSim += dt;
      var v = src === "tap" ? tapRow(tSim) : sigRow(tSim), d = oimg.data;
      for (var c = 0; c < nCols; c++) { var q = Math.max(0, Math.min(255, Math.round(127.5 + 127.5 * v[c] / 2))) * 3; d[c * 4] = LUT[q]; d[c * 4 + 1] = LUT[q + 1]; d[c * 4 + 2] = LUT[q + 2]; d[c * 4 + 3] = 255; }
      og.drawImage(off, 0, -1); og.putImageData(oimg, 0, NR - 1); rowsDone++;
    }
    function fill() { for (var r = 0; r < NR; r++) pushRow(); }
    function place() { if (src === "ship") sig.xv = zD; if (src === "tap" && (zD < w0 + 0.1 * ZW || zD > w0 + 0.9 * ZW)) { wc = zD; tapWindow(); } }
    function setSrc(k) {
      src = k; sbt.forEach(function (b, i) { b.setAttribute("aria-pressed", SRC[i][0] === k ? "true" : "false"); });
      posS.disabled = k === "quake"; zD = posF * L; wc = zD; reset(); dirty();
      var hero = { ship: "ship", whale: "whale", quake: "quake" }[k];
      if (hero && window.DAS && window.DAS.trigger) window.DAS.trigger(hero);
    }
    var frameFn = null;
    function dirty() { if (reduce && frameFn) { if (src === "tap") tapWindow(); fill(); frameFn(0, true); } }
    tapWindow(); reset(); fill();

    /* ---------- drag the disturbance ---------- */
    var drag = false, geo = null;
    function fromX(px, inStrip) {
      if (!geo) return;
      var u = Math.max(0, Math.min(1, (px - geo.x0) / (geo.x1 - geo.x0)));
      if (src === "tap" && !inStrip) zD = w0 + u * ZW; else { zD = u * L; wc = zD; }
      posF = zD / L; posS.value = String(Math.round(posF * 1000)); posOut.textContent = (zD / 1000).toFixed(Lkm < 10 ? 2 : 1) + " km";
      place(); if (src === "tap" && inStrip) tapWindow(); dirty();
    }
    function pt(e) { var r = st.c.getBoundingClientRect(); return [(e.clientX - r.left) * st.s, (e.clientY - r.top) * st.s]; }
    st.c.addEventListener("pointerdown", function (e) { if (src === "quake") return; var p = pt(e); drag = p[1] < (geo ? geo.aB : 0) ? "strip" : "zoom"; try { st.c.setPointerCapture(e.pointerId); } catch (x) {} fromX(p[0], drag === "strip"); });
    st.c.addEventListener("pointermove", function (e) { if (drag) fromX(pt(e)[0], drag === "strip"); });
    st.c.addEventListener("pointerup", function () { drag = false; });
    st.c.addEventListener("pointercancel", function () { drag = false; });

    /* ---------- stages ---------- */
    var stage = -1;
    function setStage(k) {
      if (k === stage) return; stage = k;
      var li = document.querySelectorAll("#dasSteps li");
      for (var i = 0; i < li.length; i++) { li[i].classList.toggle("on", i === k); if (i === k) li[i].setAttribute("aria-current", "step"); else li[i].removeAttribute("aria-current"); }
    }

    function rtext(g, t, x, y) { g.fillText(t, x - g.measureText(t).width, y); }
    function bk(g, t, x, y, s) { g.fillStyle = "rgba(5,12,23,.8)"; g.fillRect(x - 3 * s, y - 9 * s, g.measureText(t).width + 6 * s, 12 * s); }
    function lbl(g, t, x, y, x0, x1) { var w = g.measureText(t).width; g.fillText(t, Math.max(x0, Math.min(x1 - w, x - w / 2)), y); }

    frameFn = function (time) {
      var dt = Math.min(0.1, Math.max(0, time - lastT)); lastT = time;
      if (!reduce) { acc += dt * ROWS_PER_S; var n = 0; while (acc >= 1 && n < 4) { pushRow(); acc -= 1; n++; } if (acc > 4) acc = 0; }
      var g = st.g, s = st.s, W = st.W, H = st.H, narrow = W / s < 420, fs = narrow ? 8.5 : 9.5;
      var ph = reduce ? CYC * 0.86 : time % CYC, stg = ph < 0.5 ? 0 : ph < 2.4 ? 1 : 2; setStage(stg);
      g.fillStyle = "#050c17"; g.fillRect(0, 0, W, H);
      var x0 = (narrow ? 46 : 66) * s, x1 = W - 8 * s, xw = x1 - x0, tap = src === "tap";
      var hA = 50 * s, hB = 46 * s, hD = 50 * s, gap = 5 * s;
      var aY = 0, bY = hA + gap, dY = H - hD, cY = bY + hB + gap, hC = dY - gap - cY;
      geo = { x0: x0, x1: x1, aB: hA };
      var Xk = function (z) { return x0 + z / L * xw; }, Xz = function (z) { return tap ? x0 + (z - w0) / ZW * xw : Xk(z); };
      var mono9 = function () { mono(g, s, fs); };

      /* A: whole cable */
      g.strokeStyle = GRID; g.lineWidth = 1; g.strokeRect(0.5, aY + 0.5, W - 1, hA - 1);
      var stTxt = [narrow ? "1 send · 50 ns pulse, 5.1 m width" : "1 send · 50 ns coherent pulse: 10.2 m long in the fibre, 5.1 m spatial width", "", narrow ? "3 listen · phase over G" : "3 listen · phase change over gauge G gives one row"];
      var q = Math.max(0, Math.min(1, (ph - 0.5) / 1.9)), zArr;
      if (tap) { var a0 = w0 / L, a1 = (w0 + ZW) / L; zArr = (q < 0.3 ? q / 0.3 * a0 : q < 0.8 ? a0 + (q - 0.3) / 0.5 * (a1 - a0) : a1 + (q - 0.8) / 0.2 * (1 - a1)) * L; }
      else zArr = q * L;
      if (stg !== 1) zArr = stg === 0 ? 0 : L;
      var tus = 2 * NG * zArr / C0 * 1e6;
      stTxt[1] = narrow ? "2 scatter · z = " + (zArr / 1000).toFixed(1) + " km, t = " + tus.toFixed(0) + " µs" : "2 scatter · light from z = " + (zArr / 1000).toFixed(1) + " km returns at t = 2nz/c = " + tus.toFixed(0) + " µs";
      mono(g, s, fs + 0.5); g.fillStyle = stg === 1 ? CYAN : AMBER; g.fillText(stTxt[stg], 8 * s, aY + 13 * s);
      mono(g, s, fs - 0.5); g.fillStyle = "rgba(230,237,246,.5)"; rtext(g, "simulated", W - 8 * s, aY + 13 * s);
      var fy = aY + 27 * s;
      g.fillStyle = "#1a2c44"; g.fillRect(4 * s, fy - 7 * s, x0 - 10 * s, 14 * s);
      if (stg === 0) { g.fillStyle = "rgba(242,160,61," + (0.35 + 0.4 * Math.sin(ph * 12) * Math.sin(ph * 12)).toFixed(2) + ")"; g.fillRect(4 * s, fy - 7 * s, x0 - 10 * s, 14 * s); }
      g.fillStyle = TXT; mono(g, s, narrow ? 6.5 : 7); g.textAlign = "center"; g.fillText(narrow ? "DAS unit" : "interrogator", (x0 - 6 * s) / 2 + 2 * s, fy + 2.5 * s); g.textAlign = "left";
      g.strokeStyle = "rgba(79,209,224,.45)"; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(x0 - 6 * s, fy); g.lineTo(x1, fy); g.stroke();
      if (tap) { g.fillStyle = "rgba(242,160,61,.14)"; g.fillRect(Xk(w0), fy - 6 * s, Math.max(2 * s, Xk(w0 + ZW) - Xk(w0)), 12 * s); }
      if (stg >= 1) { // light returning from everywhere the pulse has passed
        var zp = Math.min(L, 2 * zArr);
        g.strokeStyle = "rgba(79,209,224,.9)"; g.lineWidth = 2 * s; g.setLineDash([2 * s, 4 * s]); g.lineDashOffset = (reduce ? 0 : time * 30 * s);
        g.beginPath(); g.moveTo(x0, fy); g.lineTo(Xk(stg === 2 ? L : zp), fy); g.stroke(); g.setLineDash([]);
        if (stg === 1) {
          g.fillStyle = CYAN; g.beginPath(); g.moveTo(Xk(zArr), fy - 6 * s); g.lineTo(Xk(zArr) - 4 * s, fy - 11 * s); g.lineTo(Xk(zArr) + 4 * s, fy - 11 * s); g.closePath(); g.fill();
          if (2 * zArr < L) { g.fillStyle = "#fff"; g.fillRect(Xk(zp) - 1.5 * s, fy - 3 * s, 6 * s, 6 * s); }
        }
      } else { g.fillStyle = "#fff"; g.fillRect(x0 - 4 * s + ph * 8 * s, fy - 3 * s, 6 * s, 6 * s); }
      // source marker
      if (src !== "quake") { var xm = Xk(zD); g.fillStyle = AMBER; g.beginPath(); g.moveTo(xm, fy + 4 * s); g.lineTo(xm - 4 * s, fy + 10 * s); g.lineTo(xm + 4 * s, fy + 10 * s); g.closePath(); g.fill(); }
      else { g.strokeStyle = AMBER; g.lineWidth = 1.5 * s; for (var wv = 0; wv < 3; wv++) { var xq = x1 - (6 + wv * 6) * s; g.beginPath(); g.moveTo(xq, fy + 3 * s); g.lineTo(xq, fy + 10 * s); g.stroke(); } }
      mono(g, s, fs - 0.5); g.fillStyle = "rgba(230,237,246,.55)";
      g.fillText("0", x0, aY + hA - 3 * s); rtext(g, Lkm + " km", x1, aY + hA - 3 * s);
      var mtxt = src === "tap" ? (narrow ? "tap · drag" : "tap at " + (zD / 1000).toFixed(2) + " km · drag to move") : src === "ship" ? "vessel" : src === "whale" ? (narrow ? "whale" : "whale, closest point") : (narrow ? "plane wave" : "quake, plane wave");
      g.fillStyle = AMBER; if (src !== "quake") lbl(g, mtxt, Xk(zD), aY + hA - 3 * s, x0 + 14 * s, x1 - g.measureText(Lkm + " km").width - 10 * s); else rtext(g, mtxt, x1 - g.measureText(Lkm + " km").width - 10 * s, aY + hA - 3 * s);

      /* B: backscatter intensity, reference and current pulse */
      g.strokeStyle = GRID; g.lineWidth = 1; g.strokeRect(0.5, bY + 0.5, W - 1, hB - 1);
      var by0 = bY + hB - 4 * s, bh = hB - 19 * s, cut;
      function tr(arr, n, color, upto, X) { g.strokeStyle = color; g.lineWidth = 1 * s; g.beginPath(); for (var c = 0; c < n && c <= upto; c++) { var x = X(c), y = by0 - Math.min(1, arr[c] / 3.2) * bh; c ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      if (tap) {
        var Xc = function (c) { return x0 + c / nCh * xw; };
        cut = stg === 0 ? -1 : stg === 2 ? nCh : Math.floor((zArr - w0) / DZ);
        tr(I0, nCh, "rgba(230,237,246,.45)", nCh, Xc); tr(I1, nCh, CYAN, cut, Xc);
        g.fillStyle = "rgba(242,160,61,.12)"; g.fillRect(Xz(zD - 1 - PL), by0 - bh, Math.max(2 * s, Xz(zD + 1) - Xz(zD - 1 - PL)), bh);
        for (var c2 = 0; c2 < nCh; c2++) if (I0[c2] < 0.04) { g.fillStyle = "rgba(255,120,120,.8)"; g.fillRect(Xc(c2) - 1 * s, by0 + 1 * s, 2 * s, 3 * s); }
      } else {
        var Xs = function (c) { return x0 + (c + 0.5) / NCOL * xw; }, A2 = new Float32Array(NCOL);
        for (var c3 = 0; c3 < NCOL; c3++) A2[c3] = amp[c3] * amp[c3];
        cut = stg === 0 ? -1 : stg === 2 ? NCOL : Math.floor(zArr / L * NCOL);
        tr(A2, NCOL, "rgba(230,237,246,.45)", NCOL, Xs); tr(A2, NCOL, CYAN, cut, Xs);
        for (var c4 = 0; c4 < NCOL; c4++) if (A2[c4] < 0.04) { g.fillStyle = "rgba(255,120,120,.8)"; g.fillRect(Xs(c4) - 1 * s, by0 + 1 * s, 2 * s, 3 * s); }
      }
      mono(g, s, fs); var btx = narrow ? "backscatter |E|²" : "backscatter intensity · reference pulse (grey), new pulse (cyan)"; bk(g, btx, 8 * s, bY + 10 * s, s); g.fillStyle = TXT; g.fillText(btx, 8 * s, bY + 10 * s);
      mono(g, s, fs - 1); var ftx = narrow ? "▪ fading" : "▪ fading: weak backscatter, noisy phase"; bk(g, ftx, x1 - g.measureText(ftx).width, bY + 10 * s, s); g.fillStyle = "rgba(255,150,150,.85)"; rtext(g, ftx, x1, bY + 10 * s);

      /* C: waterfall, distance across, time down, newest row at the bottom as in the hero panel */
      g.imageSmoothingEnabled = !tap; g.drawImage(off, 0, 0, nCols, NR, x0, cY, xw, hC); g.imageSmoothingEnabled = true;
      g.strokeStyle = GRID; g.lineWidth = 1; g.strokeRect(x0 + 0.5, cY + 0.5, xw - 1, hC - 1);
      var dtr = dtRow(), span = NR * dtr, rowH = hC / NR, Yt = function (tt) { return cY + hC - (tSim - tt) / dtr * rowH; };
      mono(g, s, fs - 1); g.fillStyle = "rgba(230,237,246,.6)"; g.textAlign = "right";
      g.fillText("now", x0 - 4 * s, cY + hC - 2 * s);
      var tl = span > 120 ? "-" + (span / 60).toFixed(0) + " min" : "-" + span.toFixed(span < 10 ? 1 : 0) + " s";
      g.fillText(tl, x0 - 4 * s, cY + 9 * s); g.textAlign = "left";
      // km or m ticks on the waterfall
      mono(g, s, fs - 1); g.fillStyle = "rgba(230,237,246,.6)";
      var tk = tap ? (zD / 1000).toFixed(2) + " km ± " + (ZW / 2).toFixed(0) + " m" : "distance 0–" + Lkm + " km";
      g.fillStyle = "rgba(5,12,23,.72)"; g.fillRect(x0 + 2 * s, cY + 2 * s, g.measureText(tk).width + 6 * s, 11 * s);
      g.fillStyle = "rgba(230,237,246,.8)"; g.fillText(tk, x0 + 5 * s, cY + 10 * s);
      // fitted signatures
      g.save(); g.beginPath(); g.rect(x0, cY, xw, hC); g.clip();
      g.setLineDash([2 * s, 5 * s]); g.lineWidth = 1 * s; g.strokeStyle = "rgba(255,255,255,.55)"; g.fillStyle = "#fff"; mono(g, s, fs - 0.5);
      var sigTxt = "";
      if (src === "ship") {
        var tA = tSim - Math.min(span, rowsDone * dtr), xA = zD - sig.dir * VS * (tSim - tA);
        g.beginPath(); g.moveTo(Xk(xA), Yt(tA)); g.lineTo(Xk(zD), Yt(tSim)); g.stroke();
        sigTxt = (narrow ? "slope = speed " : "track slope = speed along cable ") + VS.toFixed(1) + " m/s (" + (VS * 1.94384).toFixed(1) + " kn)";
      } else if (src === "whale") {
        for (var kc2 = 0; kc2 < 4; kc2++) { var tcw = sig.tCall - kc2 * WI, t0w = tcw + RW / CW; if (tcw < sig.w0) break;
        if (t0w <= tSim && t0w > tSim - span) {
          g.beginPath(); var first = true;
          for (var xx = 0; xx <= 60; xx++) { var xm2 = xx / 60 * L, ta = tcw + Math.sqrt(RW * RW + (xm2 - zD) * (xm2 - zD)) / CW; if (ta > tSim) { first = true; continue; } if (first) { g.moveTo(Xk(xm2), Yt(ta)); first = false; } else g.lineTo(Xk(xm2), Yt(ta)); }
          g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(Xk(zD), Yt(t0w), 2.5 * s, 0, 7); g.fill(); g.setLineDash([2 * s, 5 * s]);
        } }
        sigTxt = narrow ? "apex " + (zD / 1000).toFixed(1) + " km · r 2.0 km · c 1500 m/s" : "apex = closest point " + (zD / 1000).toFixed(1) + " km · t = t0 + √(r² + (x − x0)²)/c, r 2.0 km, c 1500 m/s";
      } else if (src === "quake") {
        [[VP, "P"], [VSS, "S"]].forEach(function (w) {
          var ta = sig.tQ + (w[1] === "P" ? 0.3 : 0.4), tb = ta + L / w[0];
          g.beginPath(); g.moveTo(Xk(L), Yt(ta)); g.lineTo(Xk(0), Yt(tb)); g.stroke();
        });
        sigTxt = "moveout: apparent velocity P " + (VP / 1000).toFixed(1) + " km/s, S " + (VSS / 1000).toFixed(1) + " km/s";
      } else sigTxt = (narrow ? "" : "2 Hz tap, 2 m section · ") + "width ≈ G + pulse = " + (G + PL).toFixed(1) + " m";
      g.setLineDash([]);
      g.fillStyle = "rgba(5,12,23,.72)"; var sw = g.measureText(sigTxt).width; g.fillRect(x0 + 2 * s, cY + hC - 17 * s, Math.min(xw - 4 * s, sw + 8 * s), 14 * s);
      g.fillStyle = "#fff"; g.fillText(sigTxt, x0 + 6 * s, cY + hC - 6 * s); g.restore();

      /* D: phase change over the gauge, the newest row */
      g.strokeStyle = GRID; g.lineWidth = 1; g.strokeRect(0.5, dY + 0.5, W - 1, hD - 1);
      var dh = (hD - 19 * s) / 2, dmid = dY + 15 * s + dh;
      g.strokeStyle = "rgba(230,237,246,.15)"; g.beginPath(); g.moveTo(x0, dmid); g.lineTo(x1, dmid); g.stroke();
      var vv = tap ? dph : rowv, nv = tap ? nCh : NCOL, fd = function (c) { return tap ? fdD[c] : amp[c] * amp[c] < 0.04; }, absv = [];
      for (var c6 = 0; c6 < nv; c6++) if (!fd(c6)) absv.push(Math.abs(vv[c6]));
      absv.sort(function (a, b) { return a - b; });
      var vmax = absv.length ? absv[Math.min(absv.length - 1, Math.floor(0.98 * absv.length))] : Math.PI; // robust level, faded channels left out
      var RNG = [0.1, 0.2, 0.5, 1, 2], rg = Math.PI; for (var r6 = 0; r6 < RNG.length; r6++) if (vmax <= RNG[r6]) { rg = RNG[r6]; break; }
      var rgT = rg === Math.PI ? "π" : String(rg), alpha = stg === 2 ? Math.min(1, (ph - 2.4) / 0.25) : 0.6;
      var aD = reduce ? 1 : alpha, Xd = function (c) { return x0 + (c + 0.5) / nv * xw; }, Yd = function (c) { return dmid - Math.max(-1, Math.min(1, vv[c] / rg)) * dh; };
      for (var pass = 0; pass < 2; pass++) { // pass 0: faded channels, dim; pass 1: the rest
        g.globalAlpha = pass ? aD : aD * 0.3; g.strokeStyle = AMBER; g.lineWidth = 1.2 * s; g.beginPath();
        for (var c5 = 1; c5 < nv; c5++) { var f5 = !!(fd(c5) || fd(c5 - 1)); if (f5 === !pass) { g.moveTo(Xd(c5 - 1), Yd(c5 - 1)); g.lineTo(Xd(c5), Yd(c5)); } }
        g.stroke();
      }
      g.globalAlpha = 1;
      mono(g, s, fs); g.fillStyle = TXT; g.fillText(narrow ? "Δφ over G = " + G + " m · ±" + rgT + " rad" : "phase change Δφ over gauge G = " + G + " m · newest row · scale ±" + rgT + " rad", 8 * s, dY + 10 * s);
      mono(g, s, fs - 1); g.fillStyle = "rgba(230,237,246,.55)"; g.textAlign = "right"; g.fillText("+" + rgT, x0 - 4 * s, dmid - dh + 6 * s); g.fillText("−" + rgT, x0 - 4 * s, dmid + dh); g.textAlign = "left";
      if (stg === 2 && !reduce) { // the row joins the waterfall
        g.strokeStyle = "rgba(242,160,61,.8)"; g.lineWidth = 1.5 * s; var ax = x0 - 14 * s - (narrow ? 0 : 0);
        g.beginPath(); g.moveTo(x1 - 10 * s, dY + 4 * s); g.lineTo(x1 - 10 * s, cY + hC - 3 * s); g.moveTo(x1 - 14 * s, cY + hC + 2 * s); g.lineTo(x1 - 10 * s, cY + hC - 3 * s); g.lineTo(x1 - 6 * s, cY + hC + 2 * s); g.stroke();
      }
      if (tap) { // gauge bracket at the tap
        var gx0 = Xz(zD - 1 - G / 2 - PL / 2), gx1 = Xz(zD + 1 + G / 2 + PL / 2), yb = dY + hD - 6 * s;
        g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 1; g.beginPath(); g.moveTo(gx0, yb - 4 * s); g.lineTo(gx0, yb); g.lineTo(gx1, yb); g.lineTo(gx1, yb - 4 * s); g.stroke();
        mono(g, s, fs - 1); var gw = g.measureText("G + pulse").width, gxl = Math.max(x0, Math.min(x1 - gw, gx1 + 4 * s)); // label beside the bracket, on a dark backing
        g.fillStyle = "rgba(5,12,23,.8)"; g.fillRect(gxl - 2 * s, yb - 8 * s, gw + 4 * s, 10 * s); g.fillStyle = "rgba(255,255,255,.8)"; g.fillText("G + pulse", gxl, yb);
      }
      // colour bar as in the hero panel
      var cbw = (narrow ? 40 : 64) * s, cbx = x1 - cbw - 9 * s, cby = dY + 5 * s;
      for (var k = 0; k < 64; k++) { var q2 = Math.round(k / 63 * 255) * 3; g.fillStyle = "rgb(" + LUT[q2] + "," + LUT[q2 + 1] + "," + LUT[q2 + 2] + ")"; g.fillRect(cbx + k / 64 * cbw, cby, cbw / 64 + 1, 5 * s); }
      mono(g, s, fs - 1.5); g.fillStyle = "rgba(230,237,246,.6)"; rtext(g, "strain  −", cbx - 3 * s, cby + 5.5 * s); g.fillText("+", cbx + cbw + 3 * s, cby + 5.5 * s);
    };
    animate(st, reduce, frameFn);
  };

  window.Demos = Demos;
})();
