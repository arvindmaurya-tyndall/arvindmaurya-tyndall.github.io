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

  /* Acoustic-to-optical conversion in the metal-diaphragm cavity hydrophone (after Fig. 1 of Maurya et al., APL Eng. Phys. 2026):
     pressure wave -> diaphragm deflection -> cavity length change -> spectrum shift -> tracked wavelength -> FFT */
  Demos.acoustic = function (box, reduce) {
    box.classList.add("tall", "xxtall");
    var st = setup(box, "Acoustic pressure deflects a metal diaphragm, changing the length of a fibre cavity; the reflected spectrum shifts, a tracked peak wavelength follows the sound, and its FFT returns the acoustic frequency");
    var F = 2000, Pk = 1.0, L0 = 40, vo = readout(st), dirty = true;
    slider(st, "Acoustic frequency", 200, 16000, 50, F, function (v) { return v >= 1000 ? (v / 1000).toFixed(2) + " kHz" : v.toFixed(0) + " Hz"; }, function (v) { F = v; dirty = true; });
    slider(st, "Pressure amplitude", 0.1, 2, 0.05, Pk, function (v) { return v.toFixed(2) + " kPa"; }, function (v) { Pk = v; dirty = true; });
    slider(st, "Cavity length", 18, 80, 1, L0, function (v) { return v.toFixed(0) + " µm"; }, function (v) { L0 = v; dirty = true; });
    note(box, "Illustration after Fig. 1 of Maurya et al., APL Eng. Phys. 1, 016101 (2026). Sound travelling through the liquid reaches a 90 µm metal foil glued over the 6 mm hole of a square flange and excites its fundamental mode. Behind the foil, the cleaved fibre in an FC connector ferrule faces it across an air cavity of length L. Light is partly reflected at the fibre tip (about 4%) and partly at the foil, and the two returning beams interfere, I = Iin² + Ir² + 2·Iin·Ir·cos(4πL/λ). When L changes the fringes shift. One fringe peak is tracked in real time, so the tracked wavelength follows the acoustic waveform and its FFT gives the frequency. The fringe spacing is FSR = λ²/2nL, and sensitivity grows with FSR (about 179 pm/kPa per nm of FSR in the paper), so cavity length sets the sensitivity. Motion is slowed and the diaphragm deflection, which is nanometres in reality, is enlarged for display.");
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

  /* Vortex shedding flowmeter, following the dual-probe setup: trapezoidal bluff body, two SMF-PCF-SMF probes across the pipe,
     one source and one detector, ITS from the first zero crossing of the autocorrelation, vc = L / ITS */
  Demos.vortex = function (box, reduce) {
    box.classList.add("tall", "xtall");
    var st = setup(box, "Vortices shed by a trapezoidal bluff body load two metal-encapsulated fibre probes across the pipe; the summed wavelength shift is autocorrelated to give the integral time scale and the convection velocity");
    var U = 0.76, vo = readout(st);
    slider(st, "Flow velocity", 0.29, 1.97, 0.01, U, function (x) { return x.toFixed(2) + " m/s · " + (x * Math.PI * 0.0118 * 0.0118 * 3600).toFixed(2) + " m³/h"; }, function (x) { U = x; });
    note(box, "Illustration of the dual-probe vortex flowmeter (Maurya et al., IEEE Trans. Instrum. Meas. 72, 7006408, 2023). A 6 mm trapezoidal bluff body sheds vortices in a 23.6 mm pipe. Two metal-encapsulated SMF-PCF-SMF needle probes stand across the pipe 6 mm and 21 mm downstream. Each passing vortex loads the probe, which moves by nanometres to microns, and the strain shifts the interference spectrum. One source and one detector record the summed wavelength shift. The first zero crossing of its autocorrelation gives the integral time scale (ITS), and vc = L/ITS with L = 15 mm. Each vortex gains strength over a formation length of about one body width, where P-1 sits, then decays as it travels: its core spreads, so peak vorticity drops faster than circulation, and P-2 sees a weaker, less regular vortex. Decay is slower at higher Reynolds number. The strip above the pipe tracks both quantities. The colour map and decay curves are a simplified model guided by the CFD contours in the paper, not a CFD result.");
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
    note(box, "Illustration of the fibre weigh-in-motion system (Chatterjee, Maurya et al., IEEE Trans. Intell. Transp. Syst., 2025). Two SMF-PCF-SMF probes lie under the road across the lane, wired in parallel to one interrogator channel, so each axle gives two wavelength shifts, one per probe. Speed is the probe spacing divided by the time between shifts 1 and 3, and wheelbase is speed times the time between shifts 1 and 2. Shift height follows wheel load at about 40 pm per 100 kg. ANN models take the processed signal and return speed, weight, wheelbase and class. The paper used a 5.8 m spacing; here it is 8 m so that even a bus clears the first probe before reaching the second.");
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

  window.Demos = Demos;
})();
