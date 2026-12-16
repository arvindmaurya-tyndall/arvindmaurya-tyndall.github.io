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

  /* Transit-time flow: two sensors, a lag, and the cross-correlation peak */
  Demos.flow = function (box, reduce) {
    var st = setup(box, "Two downstream sensors record the same disturbance with a delay; cross-correlation finds the delay");
    var v = 1.2, gap = 0.3, vo = readout(st);
    slider(st, "Flow velocity", 0.4, 3, 0.05, v, function (x) { return x.toFixed(2) + " m/s"; }, function (x) { v = x; });
    note(box, "Illustration. A disturbance in the fluid passes sensor A, then sensor B a distance d downstream. The peak of their cross-correlation gives the transit time τ, and the velocity is d/τ.");
    var seed = [];
    for (var i = 0; i < 400; i++) seed.push(Math.random() * 2 - 1);
    function sig(u) { // smooth random signal
      var k = u * 60, i0 = Math.floor(k), f = k - i0, a = seed[((i0 % 400) + 400) % 400], b = seed[(((i0 + 1) % 400) + 400) % 400];
      return a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * f));
    }
    animate(st, reduce, function (time) {
      var tau = gap / v, g = st.g, s = st.s, W = st.W, H = st.H, now = reduce ? 2 : time * 0.25;
      vo.textContent = "τ = " + (tau * 1000).toFixed(0) + " ms";
      axes(st, "", "");
      var win = 1.2, lane = function (yc, delay, col, lab) {
        g.strokeStyle = col; g.lineWidth = 1.7 * s; g.beginPath();
        for (var x = 0; x <= W * 0.62; x += 2) {
          var tt = now - win + (x / (W * 0.62)) * win, y = yc - sig(tt - delay) * H * 0.08;
          x ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke(); g.fillStyle = TXT; g.font = (10.5 * s) + "px PlexMono, monospace"; g.fillText(lab, 8 * s, yc - H * 0.12);
      };
      lane(H * 0.3, 0, CYAN, "sensor A");
      lane(H * 0.7, tau, AMBER, "sensor B");
      // correlation panel
      var x0 = W * 0.67, x1 = W - 10 * s, yb = H * 0.82, maxLag = 1.0;
      g.strokeStyle = GRID; g.beginPath(); g.moveTo(x0, yb); g.lineTo(x1, yb); g.stroke();
      g.strokeStyle = "#e6edf6"; g.lineWidth = 1.6 * s; g.beginPath();
      for (var x2 = x0; x2 <= x1; x2 += 2) {
        var lag = (x2 - x0) / (x1 - x0) * maxLag, d = (lag - tau) / 0.06, y = yb - (Math.exp(-d * d) * 0.85 + 0.08 * Math.cos(lag * 25) * Math.exp(-lag)) * H * 0.6;
        x2 === x0 ? g.moveTo(x2, y) : g.lineTo(x2, y);
      }
      g.stroke();
      var xp = x0 + (tau / maxLag) * (x1 - x0);
      g.strokeStyle = AMBER; g.setLineDash([3 * s, 3 * s]); g.beginPath(); g.moveTo(xp, yb); g.lineTo(xp, H * 0.12); g.stroke(); g.setLineDash([]);
      g.fillStyle = TXT; g.fillText("cross-correlation", x0, H * 0.1); g.fillText("lag →", x1 - 34 * s, yb + 14 * s);
    });
  };

  window.Demos = Demos;
})();
