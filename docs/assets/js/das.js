/* Illustrative DAS simulation: subsea cable scene plus a scrolling waterfall that shares the distance axis.
   Physics is simplified and time is compressed. Not measured data. */
(function () {
  "use strict";
  var N = 220;            // channels along the cable
  var R = 200;            // waterfall rows kept
  var L = 40;             // cable length shown, km
  var DT = 0.045;         // simulated seconds per row
  var X0 = 0.085;         // fraction of width where the cable starts (shore)
  var t = 0, events = [], scene, wf, sctx, wctx, off, octx, img, lut, running = false, visible = true;
  var lastAuto = 0, cycle = ["ship", "whale", "quake"], cycleIdx = 0, rowVals = new Float32Array(N), glow = new Float32Array(N);
  var captions = {
    ship: "Ship: a moving source leaves a slanted track. Its slope is the speed along the cable (time compressed here).",
    whale: "Whale call: each call arrives first at the closest point of cable, giving a hyperbola with its apex above the animal.",
    quake: "Earthquake: a distant source sweeps the whole cable almost at once. The P wave comes first, then a stronger S wave and a long coda.",
    idle: "Each column of the waterfall is a few metres of fibre. Trigger an event to see its signature."
  };

  function rnd() { return Math.random() * 2 - 1; }
  function gauss() { return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 0.87; }
  function xKm(i) { return (i / (N - 1)) * L; }

  function buildLut() {
    lut = new Uint8ClampedArray(256 * 3);
    var base = [5, 12, 23], pos = [255, 176, 72], pos2 = [255, 236, 200], neg = [79, 209, 224], neg2 = [214, 250, 255];
    for (var k = 0; k < 256; k++) {
      var v = (k - 127.5) / 127.5, a = Math.min(1, Math.abs(v)), c1 = v > 0 ? pos : neg, c2 = v > 0 ? pos2 : neg2, out = [];
      for (var j = 0; j < 3; j++) {
        var m = a < 0.7 ? base[j] + (c1[j] - base[j]) * (a / 0.7) : c1[j] + (c2[j] - c1[j]) * ((a - 0.7) / 0.3);
        out.push(m);
      }
      lut[k * 3] = out[0]; lut[k * 3 + 1] = out[1]; lut[k * 3 + 2] = out[2];
    }
  }

  /* event factories, all in km and seconds */
  function addEvent(type) {
    if (type === "ship") {
      var dir = Math.random() < 0.5 ? 1 : -1;
      events.push({ type: "ship", t0: t, x0: dir > 0 ? 6 + Math.random() * 6 : 34 - Math.random() * 6, v: dir * (2.2 + Math.random() * 0.8), dur: 6.5 });
    } else if (type === "whale") {
      events.push({ type: "whale", t0: t, xw: 12 + Math.random() * 20, d: 1.2 + Math.random() * 0.8, c: 1.5, every: 1.6, calls: 4, len: 0.28, f: 7 });
    } else if (type === "quake") {
      events.push({ type: "quake", t0: t, xe: L + 70, D: 55, vp: 12, vs: 7, dur: 9 });
    }
  }

  function field(i, now) {
    var x = xKm(i), v = gauss() * 0.06;
    // ocean microseism, strongest in shallow water near shore
    v += 0.11 * Math.exp(-x / 7) * Math.sin(2 * Math.PI * (0.35 * now - x / 3.2));
    for (var k = 0; k < events.length; k++) {
      var e = events[k], tt = now - e.t0;
      if (e.type === "ship") {
        if (tt < 0 || tt > e.dur) continue;
        var xs = e.x0 + e.v * tt, dx = x - xs, env = Math.min(1, tt / 0.6, (e.dur - tt) / 0.6);
        v += env * (0.75 * Math.exp(-(dx * dx) / 0.9) * gauss() + 0.25 * Math.exp(-(dx * dx) / 6) * Math.sin(40 * now + dx));
      } else if (e.type === "whale") {
        var r = Math.sqrt((x - e.xw) * (x - e.xw) + e.d * e.d), amp = 1.1 / (1 + 0.18 * (r - e.d));
        for (var c = 0; c < e.calls; c++) {
          var ta = c * e.every + r / e.c, s = tt - ta;
          if (s > 0 && s < e.len) v += amp * Math.sin(Math.PI * s / e.len) * Math.sin(2 * Math.PI * e.f * s);
        }
      } else if (e.type === "quake") {
        var rq = Math.sqrt((e.xe - x) * (e.xe - x) + e.D * e.D), rmin = Math.sqrt((e.xe - L) * (e.xe - L) + e.D * e.D);
        var tp = 0.3 + (rq - rmin) / e.vp, ts = 1.0 + (rq - rmin) / e.vs;
        var sp = tt - tp, ss = tt - ts;
        if (sp > 0 && sp < 1.4) v += 0.45 * Math.exp(-sp * 2.5) * Math.sin(2 * Math.PI * 3.5 * sp);
        if (ss > 0 && ss < 6) v += (1.15 * Math.exp(-ss * 2.2) * Math.sin(2 * Math.PI * 2 * ss) + 0.5 * Math.exp(-ss * 0.55) * gauss());
      }
    }
    return v;
  }

  function step() {
    t += DT;
    events = events.filter(function (e) {
      var age = t - e.t0;
      return e.type === "whale" ? age < e.calls * e.every + 30 / e.c : age < e.dur + 8;
    });
    var d = img.data;
    d.copyWithin(N * 4, 0, (R - 1) * N * 4);
    for (var i = 0; i < N; i++) {
      var v = field(i, t);
      rowVals[i] = v;
      glow[i] = Math.max(glow[i] * 0.93, Math.min(1, Math.abs(v) - 0.12));
      var k = Math.max(0, Math.min(255, Math.round(127.5 + v * 127.5))) * 3;
      d[i * 4] = lut[k]; d[i * 4 + 1] = lut[k + 1]; d[i * 4 + 2] = lut[k + 2]; d[i * 4 + 3] = 255;
    }
  }

  function size(c) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), r = c.getBoundingClientRect();
    c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr));
    return dpr;
  }
  function resize() { size(scene); size(wf); draw(); }

  function seabedY(fx, H) { // fx 0..1 along width
    var shelf = Math.min(1, Math.max(0, (fx - X0) / 0.35));
    return H * (0.36 + 0.42 * (1 - Math.pow(1 - shelf, 2))) + Math.sin(fx * 23) * H * 0.012;
  }

  function drawScene() {
    var W = scene.width, H = scene.height, g = sctx, s = H / 170;
    g.clearRect(0, 0, W, H);
    var sky = g.createLinearGradient(0, 0, 0, H * 0.3);
    sky.addColorStop(0, "#0b1a2e"); sky.addColorStop(1, "#10243d");
    g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.3);
    var sea = g.createLinearGradient(0, H * 0.28, 0, H);
    sea.addColorStop(0, "#0e3553"); sea.addColorStop(1, "#061526");
    g.fillStyle = sea; g.fillRect(0, H * 0.28, W, H);
    // surface ripple
    g.strokeStyle = "rgba(140,200,230,.35)"; g.lineWidth = 1 * s; g.beginPath();
    for (var x = 0; x <= W; x += 6 * s) g.lineTo(x, H * 0.28 + Math.sin(x / (18 * s) + t * 2) * 1.5 * s);
    g.stroke();
    // land and seabed
    g.fillStyle = "#1a2a33"; g.beginPath(); g.moveTo(0, H);
    g.lineTo(0, H * 0.22); g.lineTo(W * X0 * 0.8, H * 0.22); g.lineTo(W * X0 * 1.15, H * 0.36);
    for (var p = X0 * 1.15; p <= 1.001; p += 0.01) g.lineTo(W * p, seabedY(p, H) + 6 * s);
    g.lineTo(W, H); g.closePath(); g.fill();
    // cable
    var x0 = W * X0, x1 = W - 4 * s;
    function cy(px) { var fx = px / W; return fx < X0 * 1.15 ? H * 0.22 + (H * 0.36 - H * 0.22) * Math.max(0, (fx - X0 * 0.8) / (X0 * 0.35)) : seabedY(fx, H) + 4 * s; }
    g.lineWidth = 2 * s; g.strokeStyle = "rgba(230,237,246,.35)"; g.beginPath();
    for (var i = 0; i < N; i++) { var px = x0 + (x1 - x0) * i / (N - 1); i ? g.lineTo(px, cy(px)) : g.moveTo(px, cy(px)); }
    g.stroke();
    // strained sections glow with current signal
    for (var j = 0; j < N; j++) {
      if (glow[j] <= 0.02) continue;
      var qx = x0 + (x1 - x0) * j / (N - 1), v = rowVals[j];
      g.fillStyle = (v >= 0 ? "rgba(255,176,72," : "rgba(79,209,224,") + Math.min(0.9, glow[j]).toFixed(2) + ")";
      g.fillRect(qx - 1.5 * s, cy(qx) - 3 * s, 3 * s, 6 * s);
    }
    // laser pulse travelling outwards
    var ph = (t * 0.55) % 1, ppx = x0 + (x1 - x0) * ph;
    var gr = g.createRadialGradient(ppx, cy(ppx), 0, ppx, cy(ppx), 12 * s);
    gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(0.3, "rgba(79,209,224,.6)"); gr.addColorStop(1, "rgba(79,209,224,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(ppx, cy(ppx), 12 * s, 0, 7); g.fill();
    // interrogator hut
    g.fillStyle = "#223a52"; g.fillRect(W * X0 * 0.18, H * 0.22 - 20 * s, 30 * s, 20 * s);
    g.fillStyle = "#4fd1e0"; g.fillRect(W * X0 * 0.18 + 5 * s, H * 0.22 - 14 * s, 6 * s, 3 * s);
    g.fillStyle = "rgba(230,237,246,.7)"; g.font = (10 * s) + "px PlexMono, monospace";
    g.fillText("interrogator", 4 * s, H * 0.22 - 26 * s);
    // event sprites
    events.forEach(function (e) {
      var tt = t - e.t0;
      if (e.type === "ship" && tt <= e.dur) {
        var sx = x0 + (x1 - x0) * ((e.x0 + e.v * tt) / L), sy = H * 0.28;
        g.fillStyle = "#e6edf6"; g.beginPath();
        g.moveTo(sx - 16 * s, sy - 2 * s); g.lineTo(sx + 16 * s, sy - 2 * s); g.lineTo(sx + 11 * s, sy + 5 * s); g.lineTo(sx - 12 * s, sy + 5 * s); g.closePath(); g.fill();
        g.fillRect(sx - 6 * s, sy - 9 * s, 10 * s, 7 * s);
        g.strokeStyle = "rgba(255,176,72,.45)"; g.lineWidth = 1 * s;
        for (var k = 1; k <= 3; k++) { var rr = ((tt * 30 + k * 14) % 42) * s; g.beginPath(); g.arc(sx, sy + 6 * s, rr, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
      } else if (e.type === "whale") {
        var wx = x0 + (x1 - x0) * (e.xw / L), wy = H * 0.5;
        g.fillStyle = "#9fb6c9"; g.beginPath(); g.ellipse(wx, wy, 18 * s, 6 * s, 0, 0, 7); g.fill();
        g.beginPath(); g.moveTo(wx + 16 * s, wy); g.lineTo(wx + 26 * s, wy - 6 * s); g.lineTo(wx + 26 * s, wy + 6 * s); g.closePath(); g.fill();
        g.lineWidth = 1.2 * s;
        for (var c = 0; c < e.calls; c++) {
          var age = tt - c * e.every;
          if (age < 0 || age > 2.4) continue;
          g.strokeStyle = "rgba(79,209,224," + (0.7 * (1 - age / 2.4)).toFixed(2) + ")";
          g.beginPath(); g.arc(wx, wy, (8 + age * 55) * s, 0, 7); g.stroke();
        }
      } else if (e.type === "quake" && tt < 7) {
        g.lineWidth = 1.5 * s;
        for (var q = 0; q < 4; q++) {
          var a = tt - q * 0.35; if (a < 0) continue;
          g.strokeStyle = "rgba(255,176,72," + Math.max(0, 0.6 - a * 0.09).toFixed(2) + ")";
          g.beginPath(); g.arc(W * 1.25, H * 1.6, (a * 0.32 + 0.35) * W, Math.PI, 1.5 * Math.PI); g.stroke();
        }
      }
    });
  }

  function drawWaterfall() {
    var W = wf.width, H = wf.height, g = wctx, x0 = W * X0, x1 = W - 4 * (W / wf.getBoundingClientRect().width || 1);
    octx.putImageData(img, 0, 0);
    g.fillStyle = "#050c17"; g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    // newest row at the bottom; older rows move up
    g.save(); g.translate(0, H); g.scale(1, -1);
    g.drawImage(off, x0, 0, x1 - x0, H);
    g.restore();
    var s = W / (wf.getBoundingClientRect().width || W);
    g.fillStyle = "rgba(230,237,246,.45)"; g.font = (10 * s) + "px PlexMono, monospace";
    g.strokeStyle = "rgba(230,237,246,.12)"; g.lineWidth = 1;
    for (var km = 0; km <= L; km += 10) {
      var px = x0 + (x1 - x0) * km / L;
      g.beginPath(); g.moveTo(px, 0); g.lineTo(px, H); g.stroke();
      if (km < L) g.fillText(km + " km", px + 3 * s, 14 * s);
    }
  }

  function draw() { if (sctx) { drawScene(); drawWaterfall(); } }

  var lastFrame = 0;
  function loop(ts) {
    if (!running) return;
    if (visible && !document.hidden) {
      if (ts - lastFrame > 28) { // about 35 rows per second
        lastFrame = ts;
        step();
        if (t - lastAuto > 8.5 && events.length === 0) autoNext();
        draw();
      }
    }
    requestAnimationFrame(loop);
  }

  function setActive(type) {
    document.querySelectorAll("[data-event]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-event") === type); });
    var cap = document.getElementById("dasCaption"); if (cap) cap.textContent = captions[type] || captions.idle;
  }
  function trigger(type, manual) {
    addEvent(type); setActive(type); lastAuto = t + (manual ? 6 : 0);
    cycleIdx = (cycle.indexOf(type) + 1) % cycle.length;
  }
  function autoNext() { trigger(cycle[cycleIdx], false); }

  function staticSnapshot() {
    // fill the buffer with all three signatures for users who prefer reduced motion
    addEvent("quake"); events[0].t0 = 0.2;
    for (var r = 0; r < R; r++) {
      if (r === 40) { addEvent("whale"); events[events.length - 1].xw = 26; }
      if (r === 95) { addEvent("ship"); var e = events[events.length - 1]; e.x0 = 6; e.v = 2.6; }
      step();
    }
    setActive("idle");
    var cap = document.getElementById("dasCaption");
    if (cap) cap.textContent = "Static view of all three signatures: a tilted earthquake front, whale-call hyperbolas and a slanted ship track. " + captions.idle.split(".")[1] + ".";
    draw();
  }

  window.DAS = {
    init: function (reduce) {
      scene = document.getElementById("dasScene"); wf = document.getElementById("dasWaterfall");
      if (!scene || !wf || !scene.getContext) return;
      sctx = scene.getContext("2d"); wctx = wf.getContext("2d");
      off = document.createElement("canvas"); off.width = N; off.height = R; octx = off.getContext("2d");
      img = octx.createImageData(N, R);
      for (var i = 3; i < img.data.length; i += 4) { img.data[i - 3] = 5; img.data[i - 2] = 12; img.data[i - 1] = 23; img.data[i] = 255; }
      buildLut();
      size(scene); size(wf);
      window.addEventListener("resize", resize);
      document.querySelectorAll("[data-event]").forEach(function (b) {
        b.addEventListener("click", function () {
          var type = b.getAttribute("data-event");
          if (reduce) { events = []; addEvent(type); for (var r = 0; r < R; r++) step(); setActive(type); draw(); }
          else trigger(type, true);
        });
      });
      if (reduce) { staticSnapshot(); return; }
      // prefill a little background so the panel never looks empty
      for (var r = 0; r < R; r++) step();
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(scene);
      }
      running = true; lastAuto = t - 7; requestAnimationFrame(loop);
    }
  };
})();
