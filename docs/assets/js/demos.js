/* Small interactive illustrations of the physics behind each research area. Not measured data. */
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
  function readout(st) { var o = el("output"); st.ctl.appendChild(o); return o; }
  function note(box, text) { box.appendChild(el("p", "cap", text)); }
  function animate(st, reduce, frame) {
    var vis = true, last = 0;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe(st.c);
    window.addEventListener("resize", function () { st.fit(); frame(last / 1000, true); });
    function ensure() {
      var want = Math.round(st.c.getBoundingClientRect().width * Math.min(2, window.devicePixelRatio || 1));
      if (want > 2 && Math.abs(want - st.c.width) > 1) st.fit();
      return want > 2;
    }
    if (reduce) {
      var once = function () { if (ensure()) frame(0, true); else requestAnimationFrame(once); };
      requestAnimationFrame(once); return;
    }
    (function loop(ts) { if (vis && !document.hidden && ensure()) { last = ts; frame(ts / 1000, false); } requestAnimationFrame(loop); })(0);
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

  /* Vernier effect: sum of sensing and reference spectra, with the beat envelope */
  Demos.vernier = function (box, reduce) {
    var st = setup(box, "Simulated Vernier spectrum showing a fast fringe pattern modulated by a slow envelope");
    var fsrS = 1.0, fsrR = 1.1, shift = 0, mo = readout(st);
    slider(st, "Reference FSR", 0.8, 1.25, 0.005, fsrR, function (v) { return (v / fsrS).toFixed(3) + "×"; }, function (v) { fsrR = v; });
    slider(st, "Cavity change", 0, 1, 0.005, 0, function (v) { return (v * 100).toFixed(0) + " nm"; }, function (v) { shift = v; });
    note(box, "Illustration. Two combs with slightly different fringe spacing beat to form a slow envelope. A small shift in the sensing comb moves the envelope M times further, where M = FSR_ref / |FSR_ref − FSR_sens|. The virtual approach computes the reference in software.");
    var span = 40;
    animate(st, reduce, function (time) {
      var drift = reduce ? 0 : 0.12 * Math.sin(time * 0.8);
      var d = (shift + drift) * fsrS * 0.5;
      axes(st, "wavelength →", "transmission");
      var a = function (u) { return 2 * Math.PI * (u * span - d) / fsrS; }, b = function (u) { return 2 * Math.PI * (u * span) / fsrR; };
      var y0 = st.H * 0.55, ys = st.H * 0.2;
      plot(st, function (u) { return Math.cos(a(u)) + Math.cos(b(u)); }, "rgba(79,209,224,.75)", 1, y0, ys);
      plot(st, function (u) { return Math.abs(2 * Math.cos((a(u) - b(u)) / 2)); }, AMBER, 2.2, y0, ys);
      var M = fsrR / Math.max(1e-3, Math.abs(fsrR - fsrS));
      mo.textContent = "M ≈ " + (M > 999 ? "∞" : M.toFixed(1));
    });
  };

  /* Minnaert resonance of a gas bubble in water */
  Demos.minnaert = function (box, reduce) {
    var st = setup(box, "A pulsating bubble and its Minnaert resonance frequency");
    var R = 1.0, fo = readout(st);
    slider(st, "Bubble radius", 0.2, 5, 0.05, R, function (v) { return v.toFixed(2) + " mm"; }, function (v) { R = v; });
    note(box, "Illustration. A bubble rings at the Minnaert frequency f = (1/2πR)·√(3γP₀/ρ), about 3.3 kHz for a 1 mm bubble in water at one atmosphere. A fibre hydrophone hears this as a short decaying tone.");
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

  /* Non-contact surface profiling */
  Demos.profile = function (box, reduce) {
    var st = setup(box, "A fibre probe scanning over a stepped surface while a height profile is drawn");
    var speed = 1;
    slider(st, "Scan speed", 0.3, 2.5, 0.1, speed, function (v) { return v.toFixed(1) + "×"; }, function (v) { speed = v; });
    note(box, "Illustration. Light reflected from the surface interferes with a reference inside the probe. Height changes shift the fringes, which are converted to a profile without touching the sample.");
    function surf(u) {
      var h = 0.15 * Math.sin(u * 40) * 0.15;
      if (u > 0.18 && u < 0.32) h += 0.5; if (u > 0.42 && u < 0.5) h -= 0.35;
      if (u > 0.6 && u < 0.85) h += 0.25 + 0.2 * Math.sin((u - 0.6) * 60);
      return h;
    }
    var pos = 0, lastT = 0;
    animate(st, reduce, function (time) {
      var dt = Math.min(0.05, time - lastT); lastT = time;
      pos = reduce ? 0.92 : (pos + dt * 0.09 * speed) % 1;
      var g = st.g, s = st.s, W = st.W, H = st.H;
      axes(st, "position →", "height");
      var base = H * 0.78, sc = H * 0.22, tr = H * 0.34;
      g.fillStyle = "#1c3047"; g.beginPath(); g.moveTo(0, H);
      for (var x = 0; x <= W; x += 2) g.lineTo(x, base - surf(x / W) * sc);
      g.lineTo(W, H); g.closePath(); g.fill();
      g.strokeStyle = AMBER; g.lineWidth = 2 * s; g.beginPath();
      for (var x2 = 0; x2 <= pos * W; x2 += 2) {
        var y = tr - surf(x2 / W) * sc * 0.9 + (Math.random() - 0.5) * 1.2 * s;
        x2 ? g.lineTo(x2, y) : g.moveTo(x2, y);
      }
      g.stroke();
      var px = pos * W, sy = base - surf(pos) * sc;
      g.fillStyle = "#9fb6c9"; g.fillRect(px - 4 * s, H * 0.46, 8 * s, 18 * s);
      g.strokeStyle = "rgba(79,209,224,.85)"; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(px, H * 0.46 + 18 * s); g.lineTo(px, sy); g.stroke();
      g.fillStyle = CYAN; g.beginPath(); g.arc(px, sy, 3 * s, 0, 7); g.fill();
    });
  };

  /* Arterial pulse waveform */
  Demos.pulse = function (box, reduce) {
    var st = setup(box, "A generic arterial pulse waveform with systolic peak and dicrotic notch");
    var hr = 72, ho = readout(st);
    slider(st, "Heart rate", 50, 120, 1, hr, function (v) { return v + " bpm"; }, function (v) { hr = v; });
    note(box, "Illustration of a generic radial pulse. A skin-mounted interferometer converts the small surface displacement into a phase change, resolving features such as the systolic peak and the dicrotic notch.");
    function beat(p) { // p in 0..1 of one cycle
      return 1.0 * Math.exp(-Math.pow((p - 0.15) / 0.06, 2)) + 0.45 * Math.exp(-Math.pow((p - 0.32) / 0.07, 2)) + 0.32 * Math.exp(-Math.pow((p - 0.48) / 0.08, 2));
    }
    animate(st, reduce, function (time) {
      ho.textContent = (60 / hr).toFixed(2) + " s / beat";
      var g = st.g, s = st.s, W = st.W, H = st.H, win = 4, per = 60 / hr, now = reduce ? 3.4 * per : time;
      axes(st, "time →", "displacement");
      var y0 = H * 0.78, ys = H * 0.55;
      g.strokeStyle = AMBER; g.lineWidth = 2 * s; g.beginPath();
      for (var x = 0; x <= W; x += 2) {
        var tt = now - win + (x / W) * win, p = ((tt % per) + per) % per / per;
        var y = y0 - beat(p) * ys;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      // label the last complete beat
      var tStart = Math.floor(now / per) * per - per, xb = function (q) { return ((tStart + q * per) - (now - win)) / win * W; };
      g.fillStyle = TXT; g.font = (10.5 * s) + "px PlexMono, monospace";
      var xs = xb(0.15), xn = xb(0.4);
      if (xs > 0) { g.fillText("systolic peak", xs - 30 * s, y0 - beat(0.15) * ys - 8 * s); }
      if (xn > 0 && xn < W - 70 * s) {
        g.fillText("dicrotic notch", xn - 8 * s, y0 - beat(0.4) * ys + 22 * s);
        g.strokeStyle = "rgba(230,237,246,.4)"; g.lineWidth = 1; g.beginPath(); g.moveTo(xn, y0 - beat(0.4) * ys + 4 * s); g.lineTo(xn, y0 - beat(0.4) * ys + 12 * s); g.stroke();
      }
    });
  };

  function gauss() { var u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function mono(g, s, px) { g.font = (px * s) + "px PlexMono, monospace"; }

  /* Vortex shedding flowmeter: two sensors on one detector, autocorrelation of the sum */
  Demos.vortex = function (box, reduce) {
    box.classList.add("tall");
    var st = setup(box, "A bluff body sheds a vortex street past two fibre sensors read by one detector; the autocorrelation of the summed signal gives the shedding frequency and the convection velocity");
    var U = 0.6, vo = readout(st);
    slider(st, "Flow velocity", 0.3, 2, 0.01, U, function (x) { return x.toFixed(2) + " m/s"; }, function (x) { U = x; });
    note(box, "Illustration. A bluff body sheds vortices at f = St·U/d. Two fibre sensors downstream share one source and one detector, so their signals add. The autocorrelation of the sum oscillates at the shedding period and shows a second peak at the transit time τ between the sensors, which gives the convection velocity vc = L/τ.");
    var Dp = 23.6, d = 5.9, St = 0.2, Ls = 50, xb = 14, x1 = 40, KV = 1 / 40, fs = 2000, nu = 1e-6;
    var RB = 1024, sh = new Float32Array(RB), tb = new Float32Array(RB), wp = 0, ph = 0, tbs = 0;
    var CB = 4096, comb = new Float32Array(CB), cp = 0, filled = 0, R = new Float32Array(501), est = { T: 0, tau: 0 }, frames = 0;
    var vort = [], parts = [], phv = 0, sign = 1, lastT = 0;
    function vc() { return 0.88 * U; }
    function sample() {
      var f = St * U / (d / 1000);
      ph += 2 * Math.PI * f / fs + Math.sqrt(0.3 * f / fs) * gauss();
      tbs = 0.6 * tbs + 0.52 * gauss();
      wp = (wp + 1) % RB; sh[wp] = Math.sin(ph); tb[wp] = tbs;
      var d1 = Math.round((x1 - xb) / 1000 / vc() * fs), d2 = d1 + Math.round(Ls / 1000 / vc() * fs);
      var a = (wp - d1 + RB * 2) % RB, b = (wp - d2 + RB * 2) % RB;
      var s1 = sh[a] + tb[a], s2 = 0.8 * (sh[b] + 0.8 * tb[b]) + 0.35 * gauss();
      comb[cp] = s1 + s2 + 0.25 * gauss(); cp = (cp + 1) % CB; filled = Math.min(CB, filled + 1);
    }
    function acf() {
      var n = filled, x = new Float32Array(n), m = 0, i, l;
      for (i = 0; i < n; i++) { x[i] = comb[(cp - n + i + CB * 2) % CB]; m += x[i]; }
      m /= n; for (i = 0; i < n; i++) x[i] -= m;
      var maxL = Math.min(500, n - 1), r0 = 0;
      for (i = 0; i < n; i++) r0 += x[i] * x[i];
      for (l = 0; l <= maxL; l++) { var acc = 0; for (i = 0; i + l < n; i++) acc += x[i] * x[i + l]; R[l] = acc / (r0 || 1); }
      // shedding period: first maximum after the first zero crossing
      var Rs = new Float32Array(maxL + 1), hw = 6;
      for (l = 0; l <= maxL; l++) { var a = 0, c = 0; for (var k2 = l - hw; k2 <= l + hw; k2++) if (k2 >= 0 && k2 <= maxL) { a += R[k2]; c++; } Rs[l] = a / c; }
      var z = 1; while (z < maxL && Rs[z] > 0) z++;
      var z2 = z; while (z2 < maxL && Rs[z2] <= 0) z2++;
      var pk = z2, z3 = z2; while (z3 < maxL && Rs[z3] > 0) { if (Rs[z3] > Rs[pk]) pk = z3; z3++; }
      est.T = pk / fs;
      // transit time: sharp secondary peak after removing the slow oscillation
      var best = -1, bl = 0, w = 8;
      for (l = 12; l <= maxL - w; l++) {
        var sm = 0; for (var k = -w; k <= w; k++) if (k) sm += R[l + k];
        var hp = R[l] - sm / (2 * w);
        if (hp > best) { best = hp; bl = l; }
      }
      est.tau = bl / fs;
    }
    function seedParts() { parts = []; for (var i = 0; i < 150; i++) parts.push({ x: Math.random() * 125, y: (Math.random() - 0.5) * Dp * 0.92 }); }
    seedParts();
    function stepVisual(dt) {
      var f = St * U / (d / 1000), vcv = vc() * 1000 * KV, Uv = U * 1000 * KV;
      phv += f * KV * dt * 2;
      while (phv >= 1) { phv -= 1; sign = -sign; vort.push({ x: xb + d * 1.1, y: sign * 0.15 * Dp, s: sign, age: 0 }); }
      vort.forEach(function (v) { v.x += vcv * dt; v.age += dt; });
      vort = vort.filter(function (v) { return v.x < 135; });
      parts.forEach(function (p) {
        var yy = 2 * p.y / Dp, u = Uv * (1 - Math.pow(Math.abs(yy), 8)), w = 0;
        if (p.x > xb - d && p.x < xb + 3 * d && Math.abs(p.y) < d * 0.9) u *= 0.25;
        vort.forEach(function (v) {
          var rc = Math.min(0.08 * Dp + v.age * 0.4, 0.13 * Dp), dx = p.x - v.x, dy = p.y - v.y, r2 = dx * dx + dy * dy + 1e-3;
          var G = 2 * Math.PI * rc * 1.1 * Uv, q = G / (2 * Math.PI * r2) * (1 - Math.exp(-r2 / (rc * rc)));
          u += -q * dy * v.s; w += q * dx * v.s;
        });
        p.vx = u; p.vy = w; p.x += u * dt; p.y += w * dt;
        if (Math.abs(p.y) > Dp * 0.48) p.y = Math.sign(p.y) * Dp * 0.48;
        if (p.x > xb - d * 0.5 && p.x < xb + d * 0.5 && Math.abs(p.y) < d / 2) p.y = Math.sign(p.y || 1) * d * 0.55;
        if (p.x > 125) { p.x = Math.random() * 6; p.y = (Math.random() - 0.5) * Dp * 0.92; }
      });
    }
    if (reduce) { for (var q = 0; q < CB + 200; q++) sample(); for (q = 0; q < 900; q++) stepVisual(0.02); acf(); }
    animate(st, reduce, function (time) {
      var dt = reduce ? 0 : Math.min(0.05, Math.max(0, time - lastT)); lastT = time;
      if (!reduce) { var ns = Math.min(200, Math.round(dt * fs)); for (var q = 0; q < ns; q++) sample(); stepVisual(dt); if (++frames % 8 === 0 && filled > 1500) acf(); }
      var g = st.g, s = st.s, W = st.W, H = st.H;
      g.fillStyle = "#050c17"; g.fillRect(0, 0, W, H);
      var top = H * 0.06, ph0 = H * 0.42, ppm = Math.min((W - 16 * s) / 125, ph0 / Dp), ox = (W - 125 * ppm) / 2, cy = top + ph0 / 2;
      var X = function (mm) { return ox + mm * ppm; }, Y = function (mm) { return cy + mm * ppm; };
      // pipe
      g.fillStyle = "rgba(79,209,224,.05)"; g.fillRect(X(0), Y(-Dp / 2), 125 * ppm, Dp * ppm);
      g.strokeStyle = "rgba(230,237,246,.45)"; g.lineWidth = 1.5 * s;
      g.beginPath(); g.moveTo(X(0), Y(-Dp / 2)); g.lineTo(X(125), Y(-Dp / 2)); g.moveTo(X(0), Y(Dp / 2)); g.lineTo(X(125), Y(Dp / 2)); g.stroke();
      // tracers
      g.lineWidth = 1 * s;
      parts.forEach(function (p) {
        var sp = Math.hypot(p.vx || 0, p.vy || 0), a = Math.min(0.85, 0.25 + Math.abs(p.vy || 0) / (U * 1000 * KV + 1e-6) * 1.4);
        g.strokeStyle = "rgba(230,237,246," + a.toFixed(2) + ")";
        g.beginPath(); g.moveTo(X(p.x), Y(p.y)); g.lineTo(X(p.x - (p.vx || 0) * 0.12), Y(p.y - (p.vy || 0) * 0.12)); g.stroke();
      });
      // vortices
      vort.forEach(function (v) {
        var rc = Math.min(0.08 * Dp + v.age * 0.4, 0.13 * Dp) * ppm, fade = Math.max(0, 1 - (v.x - 20) / 115);
        g.strokeStyle = (v.s > 0 ? "rgba(79,209,224," : "rgba(242,160,61,") + (0.75 * fade).toFixed(2) + ")"; g.lineWidth = 1.4 * s;
        g.beginPath();
        for (var k = 0; k <= 60; k++) { var th = k / 60 * 4 * Math.PI, rr = rc * (0.15 + 0.85 * k / 60), a = -v.s * th - v.age * 3 * v.s; var px = X(v.x) + rr * Math.cos(a), py = Y(v.y) + rr * Math.sin(a); k ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.stroke();
      });
      // bluff body
      g.fillStyle = "#9aa7b8"; g.beginPath();
      g.moveTo(X(xb - d * 0.35), Y(-d / 2)); g.lineTo(X(xb + d * 0.35), Y(-d * 0.3)); g.lineTo(X(xb + d * 0.35), Y(d * 0.3)); g.lineTo(X(xb - d * 0.35), Y(d / 2)); g.closePath(); g.fill();
      // sensors
      mono(g, s, 10);
      [x1, x1 + Ls].forEach(function (xs, k) {
        var near = 0; vort.forEach(function (v) { near = Math.max(near, Math.exp(-Math.pow((v.x - xs) / 4, 2))); });
        g.strokeStyle = "#e6edf6"; g.lineWidth = 1.6 * s; g.beginPath(); g.moveTo(X(xs), Y(-Dp / 2) - 8 * s); g.lineTo(X(xs), Y(-Dp * 0.18)); g.stroke();
        g.fillStyle = "rgba(242,160,61," + (0.35 + 0.65 * near).toFixed(2) + ")"; g.beginPath(); g.arc(X(xs), Y(-Dp * 0.18), (2.5 + 3 * near) * s, 0, 7); g.fill();
        g.fillStyle = TXT; g.fillText("P" + (k + 1), X(xs) + 5 * s, Y(-Dp / 2) - 4 * s);
      });
      g.strokeStyle = "rgba(230,237,246,.35)"; g.lineWidth = 1 * s; g.beginPath(); g.moveTo(X(x1), Y(Dp / 2) + 7 * s); g.lineTo(X(x1 + Ls), Y(Dp / 2) + 7 * s); g.stroke();
      g.fillStyle = TXT; g.textAlign = "center"; g.fillText("L = 50 mm", X(x1 + Ls / 2), Y(Dp / 2) + 19 * s); g.textAlign = "left";
      g.fillText("flow →", X(1), Y(-Dp / 2) - 4 * s);
      g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("slow motion ×1/40", X(1), Y(Dp / 2) + 19 * s);
      // lower panels
      var yb0 = H * 0.6, yb1 = H - 16 * s, xs0 = 8 * s, xs1 = W * 0.46, xa0 = W * 0.53, xa1 = W - 8 * s;
      g.strokeStyle = GRID; g.strokeRect(xs0, yb0, xs1 - xs0, yb1 - yb0); g.strokeRect(xa0, yb0, xa1 - xa0, yb1 - yb0);
      g.fillStyle = TXT; mono(g, s, 9.5);
      g.fillText("one detector: P1 + P2", xs0 + 4 * s, yb0 - 5 * s); g.fillText("autocorrelation", xa0 + 4 * s, yb0 - 5 * s);
      g.strokeStyle = CYAN; g.lineWidth = 1.2 * s; g.beginPath();
      var nT = 400, ym = (yb0 + yb1) / 2, ys = (yb1 - yb0) / 9;
      for (var i = 0; i < nT; i++) { var v = comb[(cp - nT + i + CB * 2) % CB], px = xs0 + (xs1 - xs0) * i / (nT - 1), py = ym - Math.max(-4.2, Math.min(4.2, v)) * ys; i ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke(); g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("200 ms", xs1 - 40 * s, yb1 + 12 * s);
      var maxLag = 0.25, LX = function (lag) { return xa0 + (xa1 - xa0) * lag / maxLag; }, ry0 = yb0 + (yb1 - yb0) * 0.55, rs = (yb1 - yb0) * 0.42;
      g.strokeStyle = GRID; g.beginPath(); g.moveTo(xa0, ry0); g.lineTo(xa1, ry0); g.stroke();
      g.strokeStyle = "#e6edf6"; g.lineWidth = 1.4 * s; g.beginPath();
      for (var l = 0; l <= 500; l++) { var px2 = LX(l / fs), py2 = ry0 - R[l] * rs; l ? g.lineTo(px2, py2) : g.moveTo(px2, py2); }
      g.stroke();
      if (est.T) {
        g.setLineDash([3 * s, 3 * s]); g.lineWidth = 1 * s;
        g.strokeStyle = CYAN; g.beginPath(); g.moveTo(LX(est.T), yb0 + 2 * s); g.lineTo(LX(est.T), yb1); g.stroke();
        g.strokeStyle = AMBER; g.beginPath(); g.moveTo(LX(est.tau), yb0 + 2 * s); g.lineTo(LX(est.tau), yb1); g.stroke(); g.setLineDash([]);
        g.fillStyle = CYAN; g.fillText("T", LX(est.T) + 3 * s, yb1 - 4 * s); g.fillStyle = AMBER; g.fillText("τ", LX(est.tau) + 3 * s, yb0 + 12 * s);
      }
      g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("lag 0–250 ms", xa1 - 70 * s, yb1 + 12 * s);
      var fEst = est.T ? 1 / est.T : 0, vcEst = est.tau ? Ls / 1000 / est.tau : 0;
      vo.textContent = "f " + fEst.toFixed(0) + " Hz · vc " + vcEst.toFixed(2) + " m/s · model " + vc().toFixed(2) + " · Re " + (Math.round(U * Dp / 1000 / nu / 100) * 100).toLocaleString("en-GB");
    });
  };
  Demos.flow = Demos.vortex;

  /* Weigh-in-motion traffic sensing: two buried probes, axle peaks, a small network, live flow statistics */
  Demos.traffic = function (box, reduce) {
    box.classList.add("tall");
    var st = setup(box, "Vehicles cross two buried fibre probes; axle peaks give speed, wheelbase and load, and a small network assigns a class and builds live traffic statistics");
    var rate = 14, vo = readout(st);
    slider(st, "Traffic", 4, 40, 1, rate, function (x) { return x + " veh/min"; }, function (x) { rate = x; });
    note(box, "Illustration. Two probes sit under the road a known distance apart. Each axle gives a peak. The delay between probes gives speed, the gap between axle peaks gives wheelbase, and peak height tracks axle load. A small neural network turns these features into a vehicle class, and the counts build a live picture of traffic flow.");
    var CL = [
      { n: "bicycle", len: 1.8, wd: 0.6, ax: [0.35, 1.45], ld: [0.04, 0.05], v: [12, 22], p: 0.14, c: "#9fe3c0" },
      { n: "motorbike", len: 2.1, wd: 0.8, ax: [0.4, 1.8], ld: [0.12, 0.16], v: [25, 50], p: 0.18, c: "#c6a6ff" },
      { n: "car", len: 4.4, wd: 1.8, ax: [0.9, 3.5], ld: [0.75, 0.6], v: [25, 55], p: 0.38, c: CYAN },
      { n: "van", len: 5.2, wd: 2.0, ax: [0.9, 4.0], ld: [1.1, 1.2], v: [25, 50], p: 0.14, c: "#8fb4ff" },
      { n: "bus", len: 11, wd: 2.5, ax: [2.5, 8.5], ld: [4, 8], v: [20, 40], p: 0.08, c: AMBER },
      { n: "truck", len: 9.5, wd: 2.5, ax: [1.4, 5.4, 6.7], ld: [6, 6, 6], v: [20, 40], p: 0.08, c: "#ff8a7a" }];
    var P1 = 10, P2 = 12, X0 = -4, X1 = 26, T = 0, lastT = 0, veh = [], hits = [], hist = [], cur = null, counts = CL.map(function () { return 0; });
    var noise = new Float32Array(4096); for (var i = 0; i < 4096; i++) noise[i] = gauss();
    function pick() { var r = Math.random(), a = 0; for (var k = 0; k < CL.length; k++) { a += CL[k].p; if (r < a) return k; } return 2; }
    function spawn() {
      var last = veh[veh.length - 1]; if (last && last.x - CL[last.k].len < X0 + 5) return;
      var k = pick(), c = CL[k], v = (c.v[0] + Math.random() * (c.v[1] - c.v[0])) / 3.6;
      veh.push({ k: k, x: X0, v: v, passed: c.ax.map(function () { return [0, 0]; }), done: false, t1: [] });
    }
    function amp(load) { return 30 * Math.pow(load, 0.6); }
    function infer(o) {
      var c = CL[o.k], t1 = o.t1, spd = (P2 - P1) / (o.t2[0] - t1[0]), wb = spd * (t1[t1.length - 1] - t1[0]);
      var wt = o.areas.reduce(function (a, b) { return a + b; }, 0);
      spd *= 1 + 0.02 * gauss(); wb *= 1 + 0.03 * gauss(); wt *= 1 + 0.05 * gauss();
      // class scores from distance to class templates in (wheelbase, log weight, axles)
      var sc = CL.map(function (q) {
        var qw = q.ld.reduce(function (a, b) { return a + b; }, 0), qb = q.ax[q.ax.length - 1] - q.ax[0];
        var dd = Math.pow((wb - qb) / 0.45, 2) + Math.pow(Math.log(wt / qw) / 0.35, 2) + (q.ax.length !== t1.length ? 9 : 0);
        return Math.exp(-dd / 2);
      });
      var sum = sc.reduce(function (a, b) { return a + b; }, 0) || 1; sc = sc.map(function (x) { return x / sum; });
      var best = 0; sc.forEach(function (x, k) { if (x > sc[best]) best = k; });
      cur = { t: T, k: best, p: sc, spd: spd * 3.6, wb: wb, wt: wt, ax: t1.length, dt: o.t2[0] - t1[0], feats: [Math.min(1, (o.t2[0] - t1[0]) / 0.6), Math.min(1, wb / 7), Math.min(1, Math.log(1 + wt * 20) / Math.log(400)), t1.length / 3] };
      counts[best]++; hist.push({ t: T, k: best, spd: spd * 3.6 });
      vo.textContent = CL[best].n + " · " + (spd * 3.6).toFixed(0) + " km/h · wheelbase " + wb.toFixed(1) + " m · " + (wt < 1 ? (wt * 1000).toFixed(0) + " kg" : wt.toFixed(1) + " t") + " · " + Math.round(sc[best] * 100) + "%";
    }
    function update(dt) {
      T += dt;
      if (Math.random() < rate / 60 * dt) spawn();
      veh.forEach(function (o, idx) {
        var lead = veh[idx - 1]; if (lead && lead.x - CL[lead.k].len - o.x < 4) o.v = Math.min(o.v, lead.v);
        var x0 = o.x; o.x += o.v * dt;
        var c = CL[o.k];
        c.ax.forEach(function (a, j) {
          [P1, P2].forEach(function (P, pi) {
            var before = x0 - a, after = o.x - a;
            if (before < P && after >= P) {
              var tp = T - (after - P) / o.v; hits.push({ t: tp, p: pi, a: amp(c.ld[j]), w: 0.35 / o.v });
              if (pi === 0) o.t1.push(tp); else { (o.t2 = o.t2 || []).push(tp); (o.areas = o.areas || []).push(c.ld[j]); }
            }
          });
        });
        if (!o.done && o.t2 && o.t2.length === c.ax.length) { o.done = true; infer(o); }
      });
      veh = veh.filter(function (o) { return o.x - CL[o.k].len < X1 + 1; });
      hits = hits.filter(function (h) { return T - h.t < 4; });
      hist = hist.filter(function (h) { return T - h.t < 60; });
    }
    if (reduce) { for (var q = 0; q < 1400; q++) update(0.05); }
    animate(st, reduce, function (time) {
      var dt = reduce ? 0 : Math.min(0.05, Math.max(0, time - lastT)); lastT = time;
      if (!reduce) update(dt);
      var g = st.g, s = st.s, W = st.W, H = st.H, narrow = W / s < 560;
      g.fillStyle = "#050c17"; g.fillRect(0, 0, W, H); mono(g, s, 9.5);
      var L0 = 8 * s, L1 = narrow ? W - 8 * s : W * 0.58, rY0 = 16 * s, rY1 = narrow ? H * 0.28 : H * 0.42;
      var XM = function (m) { return L0 + (L1 - L0) * (m - X0) / (X1 - X0); }, ppm = (L1 - L0) / (X1 - X0), cyR = (rY0 + rY1) / 2;
      // road
      g.fillStyle = "#17202c"; g.fillRect(L0, rY0, L1 - L0, rY1 - rY0);
      g.strokeStyle = "rgba(230,237,246,.35)"; g.setLineDash([8 * s, 8 * s]); g.lineWidth = 1 * s; g.beginPath(); g.moveTo(L0, rY0 + 3 * s); g.lineTo(L1, rY0 + 3 * s); g.moveTo(L0, rY1 - 3 * s); g.lineTo(L1, rY1 - 3 * s); g.stroke(); g.setLineDash([]);
      [P1, P2].forEach(function (P, k) {
        var on = hits.some(function (h) { return h.p === k && Math.abs(T - h.t) < 0.12; });
        g.strokeStyle = on ? AMBER : "rgba(242,160,61,.45)"; g.lineWidth = (on ? 3 : 1.5) * s; g.beginPath(); g.moveTo(XM(P), rY0); g.lineTo(XM(P), rY1); g.stroke();
        g.fillStyle = TXT; g.fillText("P" + (k + 1), XM(P) - 6 * s, rY1 + 11 * s);
      });
      var lanePx = (rY1 - rY0) * 0.8, sc = Math.min(ppm, lanePx / 2.6);
      g.save(); g.beginPath(); g.rect(L0, rY0, L1 - L0, rY1 - rY0); g.clip();
      veh.forEach(function (o) {
        var c = CL[o.k], xf = XM(o.x), len = c.len * ppm, wd = c.wd * sc;
        g.fillStyle = "rgba(255,255,255,.08)"; g.strokeStyle = c.c; g.lineWidth = 1.3 * s;
        g.beginPath(); g.rect(xf - len, cyR - wd / 2, len, wd); g.fill(); g.stroke();
        g.fillStyle = "#e6edf6";
        c.ax.forEach(function (a) { var xa = xf - a * ppm; g.fillRect(xa - 2 * s, cyR - wd / 2 - 1.5 * s, 4 * s, 3 * s); g.fillRect(xa - 2 * s, cyR + wd / 2 - 1.5 * s, 4 * s, 3 * s); });
      });
      g.restore();
      g.fillStyle = "rgba(230,237,246,.6)"; g.textAlign = "center"; g.fillText("2 m", XM((P1 + P2) / 2), rY0 - 4 * s); g.textAlign = "left";
      // probe traces
      var tY0 = rY1 + 18 * s, tY1 = narrow ? H * 0.58 : H - 16 * s, win = 3, th = (tY1 - tY0) / 2, mx = 20;
      hits.forEach(function (h) { if (T - h.t < win) mx = Math.max(mx, h.a); });
      [0, 1].forEach(function (pi) {
        var yb = tY0 + th * (pi + 1) - 3 * s;
        g.strokeStyle = GRID; g.beginPath(); g.moveTo(L0, yb); g.lineTo(L1, yb); g.stroke();
        g.strokeStyle = pi ? AMBER : CYAN; g.lineWidth = 1.2 * s; g.beginPath();
        for (var x = 0; x <= L1 - L0; x += 1.5 * s) {
          var tt = T - win + x / (L1 - L0) * win, v = 0;
          hits.forEach(function (h) { if (h.p === pi) { var u = (tt - h.t) / h.w; if (u > -4 && u < 4) v += h.a * Math.exp(-u * u); } });
          v += 0.6 * noise[(Math.floor(tt * 400) + pi * 997) & 4095];
          var y = yb - Math.max(0, v) / mx * (th - 6 * s); x ? g.lineTo(L0 + x, y) : g.moveTo(L0 + x, y);
        }
        g.stroke(); g.fillStyle = TXT; g.fillText("P" + (pi + 1) + " Δλ", L0 + 3 * s, yb - th + 14 * s);
      });
      g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("last 3 s", L1 - 52 * s, tY1 + 11 * s);
      // network panel
      var N0 = narrow ? 8 * s : W * 0.62, N1 = W - 8 * s, nY0 = narrow ? H * 0.64 : 14 * s, nY1 = narrow ? H - 10 * s : H * 0.68;
      var age = cur ? T - cur.t : 9, layers = [4, 6, 6], lx = function (k) { return N0 + 52 * s + (N1 - N0 - 128 * s) * k / 2; };
      var labs = ["Δt", "axle Δt", "load", "axles"], act = function (k, j) { if (!cur) return 0.1; var f = cur.feats; return k === 0 ? f[j] : 0.5 + 0.5 * Math.sin(f[0] * 7 * (j + 1) + f[1] * 5 * (k + 1) + f[2] * 3 + j * 1.7); };
      var ny = function (n, j) { return nY0 + 10 * s + (nY1 - nY0 - 20 * s) * (j + 0.5) / n; };
      for (var k = 0; k < 2; k++) for (var a = 0; a < layers[k]; a++) for (var b = 0; b < layers[k + 1]; b++) {
        var lit = Math.max(0, 1 - Math.abs(age * 2.2 - (k + 0.5)));
        g.strokeStyle = "rgba(79,209,224," + (0.07 + 0.35 * lit * act(k, a)).toFixed(2) + ")"; g.lineWidth = 1 * s;
        g.beginPath(); g.moveTo(lx(k), ny(layers[k], a)); g.lineTo(lx(k + 1), ny(layers[k + 1], b)); g.stroke();
      }
      for (k = 0; k < 3; k++) for (a = 0; a < layers[k]; a++) {
        var on = Math.max(0, 1 - Math.abs(age * 2.2 - k)) * act(k, a) + 0.15;
        g.fillStyle = "rgba(79,209,224," + Math.min(1, on).toFixed(2) + ")"; g.beginPath(); g.arc(lx(k), ny(layers[k], a), 3.6 * s, 0, 7); g.fill();
        if (k === 0) { g.fillStyle = TXT; g.textAlign = "right"; g.fillText(labs[a], lx(0) - 7 * s, ny(4, a) + 3 * s); g.textAlign = "left"; }
      }
      var ox = lx(2) + 10 * s, bw = N1 - ox - 52 * s;
      CL.forEach(function (c, j) {
        var y = ny(6, j), p = cur && age > 0.9 ? cur.p[j] : 0;
        g.fillStyle = "rgba(230,237,246,.08)"; g.fillRect(ox, y - 4 * s, bw, 8 * s);
        g.fillStyle = c.c; g.fillRect(ox, y - 4 * s, bw * p, 8 * s);
        g.fillStyle = cur && age > 0.9 && cur.k === j ? "#fff" : TXT; g.fillText(c.n, ox + bw + 5 * s, y + 3 * s);
      });
      g.fillStyle = "rgba(230,237,246,.5)"; g.fillText("features → network → class", N0 + 2 * s, nY0 + 2 * s);
      // flow statistics
      if (!narrow) {
        var sY0 = H * 0.76, sY1 = H - 14 * s, n = hist.length, ms = n ? hist.reduce(function (a2, h) { return a2 + h.spd; }, 0) / n : 0;
        var span = Math.min(60, T) || 1, flow = n / span * 60;
        g.fillStyle = TXT; g.fillText("last min: " + flow.toFixed(0) + " veh/min · " + ms.toFixed(0) + " km/h avg", N0 + 2 * s, sY0);
        var cw = (N1 - N0) / CL.length, mc = 1; CL.forEach(function (c, j) { mc = Math.max(mc, hist.filter(function (h) { return h.k === j; }).length); });
        CL.forEach(function (c, j) {
          var cnt = hist.filter(function (h) { return h.k === j; }).length, hb = (sY1 - sY0 - 12 * s) * cnt / mc;
          g.fillStyle = c.c; g.globalAlpha = 0.8; g.fillRect(N0 + j * cw + 3 * s, sY1 - hb, cw - 6 * s, hb); g.globalAlpha = 1;
          g.fillStyle = "rgba(230,237,246,.6)"; g.textAlign = "center"; g.fillText(String(cnt), N0 + j * cw + cw / 2, sY1 - hb - 3 * s); g.textAlign = "left";
        });
      }
      if (!cur) vo.textContent = "waiting for the first vehicle";
    });
  };

  window.Demos = Demos;
})();
