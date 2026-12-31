/* DAS simulation: subsea cable scene plus a scrolling waterfall that shares the distance axis.
   Synthetic data from a simple physical model (source levels, spreading, coupling, noise). Not measured data. */
(function () {
  "use strict";
  var N = 240;              // channels: 60 onshore (about 17 m) and 180 subsea (about 61 m)
  var NON = 60;             // onshore channels
  var R = 240;              // waterfall rows kept
  var L = 12;               // cable length, km
  var ON = 1.0;             // onshore section, km
  var X0 = 0.1;             // fraction of width used by the time axis
  var SCALES = {
    min: { dt: 2.5, txt: "10 min window · 2.5 s rows · 17 m onshore, 61 m subsea channels" },
    sec: { dt: 0.06, txt: "14 s window · 60 ms rows · 17 m onshore, 61 m subsea channels" }
  };
  var scale = "min", view = "strain", reduceMotion = false, warming = false;
  var t = 0, rowCount = 0, visible = true, lastAuto = -1e9, frame = 0;
  var head = 0, pixelScale = 1;
  var cycle = ["ship", "whale", "walk", "quake", "car", "fence", "ship", "manhole", "anchor", "dolphin", "run", "airgun", "humpback", "trawl", "construction", "longboard", "swell", "cable"], cycleIdx = 0, active = "idle";
  var events = [], vehicles = [], picks = [];
  var coup = new Float32Array(N), bad = new Uint8Array(N);
  var mu = new Float32Array(N), sd = new Float32Array(N), eSm = new Float32Array(N);
  var vRow = new Float32Array(N), eRow = new Float32Array(N), zRow = new Float32Array(N), zAv = new Float32Array(N), glow = new Float32Array(N);
  var vBuf = new Float32Array(N * R), zBuf = new Float32Array(N * R), rowDt = new Float32Array(R), rowMark = new Uint8Array(R);
  var scene, wf, sctx, wctx, off, octx, img, lutS, lutZ, readEl, capEl;

  var captions = {
    ship: "Ship transit. Propeller and engine noise couples into the cable along a band that follows the vessel, so it leaves a slanted, slightly wandering track. The slope is the speed along the cable. Switch to Detection to see the automatic pick.",
    crossing: "Ship crossing the cable. Noise is strongest where the ship passes overhead and fades with distance either side, so the energy narrows to a waist. The waist marks where and when it crossed.",
    whale: "Fin whale calls. Each call reaches the nearest part of the cable first, so arrivals form hyperbolas. The apex sits above the animal and the curvature follows the speed of sound in water, about 1.5 km/s.",
    quake: "Regional earthquake. The P wave arrives first, then a stronger S wave and a long coda. Both fronts are tilted because the source lies beyond the far end of the cable. The S-P delay gives the distance.",
    dolphin: "Dolphins near the cable. Their echolocation clicks are ultrasonic, far above what DAS samples, so only the strongest close clicks leak in as short broadband bursts on a few channels. The sound here is slowed and lowered so you can hear the trains and buzzes.",
    humpback: "Humpback whale song. Moaning units rising and falling in pitch repeat in phrases; each unit reaches the cable as a short hyperbola like other whale calls, with a pattern that changes from unit to unit.",
    airgun: "Seismic airgun survey. A survey vessel tens of km away fires an airgun every few seconds. Each shot crosses the cable as a nearly flat line, followed by weaker repeats bouncing between seabed and sea surface.",
    trawl: "Bottom trawling over the cable route. Trawl doors dragging on the seabed give a strong, rough band that creeps along slowly with the vessel. Trawling, like anchoring, is a main threat to subsea cables.",
    anchor: "Anchor drop near the cable. Anchoring and dragging are a leading cause of subsea cable damage. The impact on the seabed reaches the fibre as a hyperbola, first at the closest point and then on either side, so its apex shows where it happened. Picked up in real time, this lets an operator warn a vessel before an anchor drags across the cable.",
    swell: "Ocean swell. Long waves of about 10 s period press on the seabed as they pass, so the subsea cable shows slow stripes moving towards the shore. The swell itself sits below the detection band, but each crest makes noise: strongest where waves break near the shore, and further out as the cable rocks under each crest, fading as the water deepens. Detection shows these as slanted pulses once per swell period.",
    car: "Car on the road over the onshore cable. Tyre and engine vibration leave a straight slanted line; at 10 to 20 m/s it crosses the onshore section in about a minute.",
    walk: "Person walking along the cable. Each footstep is a small impact, and its ground wave spreads either side at a few hundred m/s, so steps show as small V shapes about 0.55 s apart that drift with the walker.",
    run: "Person running. Steps are harder and closer together, about 0.33 s apart, and the line of steps moves faster than walking.",
    longboard: "Longboard. The wheels roll continuously and click over pavement joints, giving a steady moving band with a fine comb of clicks.",
    fence: "Someone climbing a fence above the cable. The fence shakes in irregular bursts and couples into a short stretch of fibre that does not move.",
    cable: "Cable handling. Lifting or pulling the fibre gives a very strong, slow signal on a few channels and saturates them, with taps where it is touched.",
    manhole: "Manhole opened and closed. The lid strikes the frame, scrapes as it slides, then strikes again; each impact sends a ground wave both ways.",
    construction: "Construction work. A hammer or breaker strikes at a steady rate and a machine hums, so a fixed spot shows a ladder of V-shaped impacts on top of continuous energy.",
    idle: "Each column is a section of fibre and each row a time step. The onshore road (0 to 1 km, drawn wider) has finer channels. Vertical stripes come from uneven coupling between cable and seabed."
  };
  var LAND = { car: 1, walk: 1, run: 1, longboard: 1, fence: 1, cable: 1, manhole: 1, construction: 1 };

  function rnd() { return Math.random() * 2 - 1; }
  function gauss() { return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.73; }
  function expo() { return -Math.log(1 - Math.random()); }
  function xKm(i) { return i < NON ? (i + 0.5) * ON / NON : ON + (i - NON + 0.5) * (L - ON) / (N - NON); }
  function chanOf(km) { return km <= ON ? km / ON * NON : NON + (km - ON) / (L - ON) * (N - NON); } // fractional channel
  function dt() { return SCALES[scale].dt; }

  /* colour maps */
  function ramp(stops) {
    var out = new Uint8ClampedArray(256 * 3);
    for (var k = 0; k < 256; k++) {
      var f = k / 255, j = 0;
      while (j < stops.length - 2 && f > stops[j + 1][0]) j++;
      var a = stops[j], b = stops[j + 1], u = (f - a[0]) / (b[0] - a[0]);
      for (var c = 0; c < 3; c++) out[k * 3 + c] = a[1][c] + (b[1][c] - a[1][c]) * Math.max(0, Math.min(1, u));
    }
    return out;
  }
  function buildLuts() {
    lutS = ramp([[0, [214, 250, 255]], [0.15, [79, 209, 224]], [0.4, [10, 40, 60]], [0.5, [5, 12, 23]], [0.6, [70, 40, 10]], [0.85, [255, 176, 72]], [1, [255, 236, 200]]]);
    lutZ = ramp([[0, [68, 1, 84]], [0.13, [71, 44, 122]], [0.25, [59, 82, 139]], [0.38, [44, 113, 142]], [0.5, [33, 145, 140]], [0.63, [39, 173, 129]], [0.75, [92, 200, 99]], [0.88, [170, 220, 50]], [1, [253, 231, 37]]]); // viridis
  }
  /* cable coupling: smooth variation plus a few poorly coupled or noisy channels */
  function buildCoupling() {
    var w = 0;
    for (var i = 0; i < N; i++) {
      w = 0.85 * w + 0.15 * rnd();
      coup[i] = Math.max(0.45, 1 + 1.6 * w + 0.18 * rnd());
      bad[i] = Math.random() < 0.035 ? 1 : 0;
      if (xKm(i) < ON) coup[i] *= 1.35;
    }
  }

  /* sources, all in km and real seconds */
  function spawnShip(kind) {
    var dir = Math.random() < 0.5 ? 1 : -1;
    if (kind === "crossing") {
      var side = Math.random() < 0.5 ? 1 : -1, vperp = 5 + Math.random() * 2;
      events.push({ type: "ship", kind: "crossing", t0: t, s: 3 + Math.random() * 6, y: side * 1.7, vpar: dir * (0.8 + Math.random()) / 1000, vperp: -side * vperp / 1000, base: 0, A: 0.12, w: 0.05, life: 620 });
    } else {
      var v = (4.5 + Math.random() * 3) / 1000;
      events.push({ type: "ship", kind: "transit", t0: t, s: dir > 0 ? ON + 0.6 + Math.random() * 2.4 : L - 0.6 - Math.random() * 2.4, y: (Math.random() < 0.5 ? 1 : -1) * (0.07 + Math.random() * 0.2), vpar: dir * v, vperp: rnd() * 0.0002, base: dir * v, A: 0.12, w: 0.016, life: 960 });
    }
    picks = [];
  }
  function spawnWhale() {
    events.push({ type: "whale", t0: t, xw: 3.5 + Math.random() * 7, d: 0.8 + Math.random() * 0.7, c: 1.5, every: 4.6, calls: 3, len: 1.0, life: 3 * 4.6 + 9 });
  }
  function spawnHumpback() {
    var u = []; for (var k = 0; k < 6; k++) u.push({ at: 0.4 + k * 2.2 + Math.random() * 0.4, len: 1.2 + Math.random() * 0.8, f: 3 + Math.random() * 3, up: Math.random() < 0.5 });
    events.push({ type: "humpback", t0: t, xw: 3 + Math.random() * 7, d: 0.6 + Math.random() * 1.2, c: 1.5, units: u, life: 6 * 2.2 + 8 });
  }
  function spawnDolphin() {
    var tr = []; for (var k = 0; k < 7; k++) tr.push({ at: 0.4 + k * 1.6 + Math.random() * 0.5, n: 8 + Math.floor(Math.random() * 25), gap: 0.004 + Math.random() * 0.03 });
    events.push({ type: "dolphin", t0: t, xw: 2 + Math.random() * 8, d: 0.03 + Math.random() * 0.12, vx: (Math.random() < 0.5 ? -1 : 1) * 0.004, c: 1.5, trains: tr, life: 13 });
  }
  function spawnAirgun() { events.push({ type: "airgun", t0: t, xe: Math.random() < 0.5 ? -20 : L + 20, yo: 8 + Math.random() * 15, c: 1.5, every: 5, shots: 3, life: 3 * 5 + 6 }); }
  function spawnTrawl() { events.push({ type: "trawl", t0: t, s: 3 + Math.random() * 6, v: (Math.random() < 0.5 ? -1 : 1) * 0.0018, life: 14 }); }
  function spawnQuake() {
    events.push({ type: "quake", t0: t, xe: L + 55, yo: 45, vp: 6.5, vs: 3.7, life: 30 });
  }
  function spawnLand(type) {
    var dir = Math.random() < 0.5 ? 1 : -1, x = 0.15 + Math.random() * 0.7;
    var ev = { type: type, t0: t, s: x, v: 0, hits: [], next: 0.3, life: 14 };
    if (type === "car") { ev.v = dir * (10 + Math.random() * 8) / 1000; ev.s = dir > 0 ? 0.02 : ON - 0.02; ev.life = 120; ev.A = 0.05; }
    else if (type === "walk") { ev.v = dir * 1.4 / 1000; ev.period = 0.55; ev.A = 0.55; ev.life = 16; }
    else if (type === "run") { ev.v = dir * 3.4 / 1000; ev.period = 0.33; ev.A = 0.9; ev.life = 14; }
    else if (type === "longboard") { ev.v = dir * 5.5 / 1000; ev.period = 0.28; ev.A = 0.25; ev.life = 14; ev.roll = 0.012; }
    else if (type === "fence") { ev.life = 10; }
    else if (type === "cable") { ev.life = 9; }
    else if (type === "manhole") { ev.life = 8; ev.plan = [[0.5, 1.4], [5.2, 1.1]]; }
    else if (type === "construction") { ev.period = 0.7; ev.A = 1.0; ev.life = 16; }
    events.push(ev);
    return ev;
  }
  /* anchor drop (illustrative): the anchor falls, then its seabed impact reaches the cable as a hyperbola,
     with a weaker arrival as the chain settles; distance and wave speed are random each time */
  function spawnAnchor() { events.push({ type: "anchor", t0: t, xa: 2.5 + Math.random() * 5, h: 0.05 + Math.random() * 0.25, c: 0.3 + Math.random() * 0.5, fall: 1.5, life: 12 }); }
  function spawnSwell() { events.push({ type: "swell", t0: t, period: 10, lam: 0.12, life: 40 }); }
  /* ground impacts: each hit spreads both ways at about 250 m/s and fades within a few tens of metres */
  var VG = 0.25, GW = 0.035;
  function addHit(ev, A, at) { ev.hits.push({ t: at, A: A, x: ev.s }); }
  function impactAt(ev, x, now, h) {
    var v = 0;
    for (var k = 0; k < ev.hits.length; k++) {
      var hk = ev.hits[k], d = Math.abs(x - hk.x), arr = hk.t + d / VG, a = now - arr;
      if (a > -h && a < 0.25) { var env = Math.exp(-Math.max(0, a) / 0.06); v += hk.A * Math.exp(-d / GW) * env * Math.sin(2 * Math.PI * 9 * Math.max(0, a) + 0.6); }
    }
    return v;
  }
  function spawnVehicle() {
    var dir = Math.random() < 0.5 ? 1 : -1;
    vehicles.push({ x: dir > 0 ? 0 : ON, v: dir * (11 + Math.random() * 14) / 1000, a: 0.012 + Math.random() * 0.03 });
  }

  /* one row of synthetic data: signed strain v (display) and band energy e (detection) */
  function computeRow() {
    var h = dt(), now = t, cm = Math.random() < 0.01 ? gauss() * 0.14 : 0, i, k;
    for (i = 0; i < N; i++) {
      var x = xKm(i), n0 = 0.0022 * coup[i] * coup[i] * (bad[i] ? 5 : 1);
      var e = n0 * expo(), v = gauss() * Math.sqrt(n0);
      if (x < ON) {
        e += n0 * 1.2 * expo();
        for (k = 0; k < vehicles.length; k++) {
          var dv = x - vehicles[k].x, ee = vehicles[k].a * Math.exp(-dv * dv / 0.0018) * coup[i];
          if (ee > 1e-5) { e += ee * (0.5 + Math.random()); v += gauss() * Math.sqrt(ee); }
        }
      } else if (scale === "sec") {
        v += 0.05 * Math.exp(-(x - ON) / 3) * Math.sin(2 * Math.PI * (0.2 * now - x / 1.4)); // swell and microseism, filtered out of the detection band
      }
      for (k = 0; k < events.length; k++) {
        var ev = events[k], tt = now - ev.t0;
        if (ev.type === "ship") {
          var dx = x - ev.s, r2 = dx * dx + ev.y * ev.y + 0.0025;
          var es = ev.A * ev.w / (r2 + ev.w) * (0.45 + 1.1 * Math.random()) * Math.min(1, coup[i]) * Math.min(1, tt / 40 + 0.05);
          e += es; v += gauss() * Math.sqrt(es);
        } else if (ev.type === "whale") {
          var r = Math.sqrt((x - ev.xw) * (x - ev.xw) + ev.d * ev.d), amp = 0.42 / (1 + 0.45 * (r - ev.d)) * Math.min(1.2, coup[i]);
          for (var c = 0; c < ev.calls; c++) {
            var s = tt - 0.4 - c * ev.every - r / ev.c;
            if (s > 0 && s < ev.len) {
              var w = amp * Math.sin(Math.PI * s / ev.len);
              v += w * Math.sin(2 * Math.PI * 2.6 * s); e += 0.5 * w * w;
            }
          }
        } else if (LAND[ev.type]) {
          if (x > ON + 0.02) continue;
          var dl = x - ev.s, near = Math.exp(-dl * dl / 0.0004) * coup[i];
          if (ev.type === "car") { var ec = 0.05 * Math.exp(-dl * dl / 0.0009) * coup[i]; e += ec * (0.5 + Math.random()); v += gauss() * Math.sqrt(ec) * 1.3; }
          else if (ev.type === "longboard") { var er = ev.roll * near; e += er * (0.5 + Math.random()); v += gauss() * Math.sqrt(er); }
          else if (ev.type === "fence") { if (tt < 8 && ev.burst) { var ef = 0.08 * Math.exp(-dl * dl / 0.0006) * coup[i]; e += ef * expo(); v += gauss() * Math.sqrt(ef) * 1.6; } }
          else if (ev.type === "cable" && tt < 7.5) { var ek = Math.exp(-dl * dl / 0.00025); v += 1.1 * ek * Math.sin(2 * Math.PI * 0.9 * tt) + 0.2 * ek * gauss(); e += 0.4 * ek; }
          else if (ev.type === "manhole" && tt > 1.2 && tt < 4.6) { var em2 = 0.03 * Math.exp(-dl * dl / 0.0003); e += em2 * expo(); v += gauss() * Math.sqrt(em2); }
          else if (ev.type === "construction") { var eh = 0.012 * Math.exp(-dl * dl / 0.002); e += eh * (0.6 + 0.8 * Math.random()); v += gauss() * Math.sqrt(eh); }
          var im = impactAt(ev, x, now, h) * Math.min(1.3, coup[i]); v += im; e += 0.6 * im * im;
        } else if (ev.type === "humpback") {
          var rh = Math.sqrt((x - ev.xw) * (x - ev.xw) + ev.d * ev.d), ah = 0.32 / (1 + 0.45 * (rh - ev.d)) * Math.min(1.2, coup[i]);
          for (var uh = 0; uh < ev.units.length; uh++) {
            var un = ev.units[uh], su = tt - un.at - rh / ev.c;
            if (su > 0 && su < un.len) { var wh = ah * Math.sin(Math.PI * su / un.len), fu = un.f * (un.up ? 1 + 0.4 * su / un.len : 1.3 - 0.4 * su / un.len); v += wh * Math.sin(2 * Math.PI * fu * su); e += 0.5 * wh * wh; }
          }
        } else if (ev.type === "dolphin") {
          var xd = ev.xw + ev.vx * tt, dd = Math.abs(x - xd);
          if (dd < 0.25) {
            var rd = Math.sqrt(dd * dd + ev.d * ev.d), ad = 0.5 * Math.exp(-dd / 0.06) * Math.min(1.2, coup[i]);
            for (var ct = 0; ct < ev.trains.length; ct++) {
              var tr = ev.trains[ct], sd2 = tt - tr.at - rd / ev.c, dur = tr.n * tr.gap;
              if (sd2 > -h && sd2 < dur + h) { var wd = ad * Math.min(1, 0.3 + tr.n * 0.03); v += wd * gauss(); e += 0.6 * wd * wd; }
            }
          }
        } else if (ev.type === "airgun") {
          var rg = Math.sqrt((x - ev.xe) * (x - ev.xe) + ev.yo * ev.yo), rg0 = Math.sqrt(Math.pow(Math.min(Math.abs(ev.xe), Math.abs(ev.xe - L)), 2) + ev.yo * ev.yo), gg = Math.min(1.2, coup[i]);
          for (var sh = 0; sh < ev.shots; sh++) {
            var sa = tt - 0.4 - sh * ev.every - (rg - rg0) / ev.c;
            [[0, 0.5], [0.35, 0.28], [0.7, 0.15]].forEach(function (mu2) { var q = sa - mu2[0]; if (q > -h && q < 0.6) { var wg = mu2[1] * gg * Math.exp(-Math.max(0, q) / 0.12); v += wg * Math.sin(2 * Math.PI * 6 * Math.max(0, q)) + 0.2 * wg * gauss(); e += 0.6 * wg * wg; } });
          }
        } else if (ev.type === "trawl") {
          var dtw = x - ev.s, et = 0.05 * Math.exp(-dtw * dtw / 0.006) * Math.min(1.3, coup[i]) * Math.min(1, tt / 2);
          e += et * expo(); v += gauss() * Math.sqrt(et) * 1.3;
        } else if (ev.type === "anchor") {
          var dxa = Math.abs(x - ev.xa);
          if (dxa < 0.9) {
            var ga = 1.4 * Math.min(1.3, coup[i]) / (1 + dxa / 0.25), ra = Math.sqrt(dxa * dxa + ev.h * ev.h) / ev.c;
            [[0, 1.0], [1.3, 0.35]].forEach(function (ar) {
              var u = tt - ev.fall - ar[0] - ra;
              if (u > -h && u < 2.5) { var uu = Math.max(0, u), wa = ar[1] * ga * Math.exp(-uu / 0.35) * (1 - Math.exp(-uu * 40 - 0.2)); v += wa * (0.8 * Math.sin(2 * Math.PI * 5 * uu) + 0.4 * gauss()); e += 0.7 * wa * wa; }
            });
          }
        } else if (ev.type === "swell") {
          if (x > ON) { var sw = 0.16 * Math.min(1, tt / 6) * Math.min(1, (ev.life - tt) / 6) * Math.exp(-(x - ON) / 7); v += sw * Math.sin(2 * Math.PI * (tt / ev.period + (x - ON) / ev.lam)); e += 0.002 * sw;
            // surf: each swell breaking in shallow water makes broadband noise near the shore, once per period
            var ph = Math.sin(2 * Math.PI * (tt / ev.period + (x - ON) / ev.lam)), surf = 0.045 * Math.pow(Math.max(0, ph), 6) * Math.exp(-(x - ON) / 0.7) * Math.min(1, tt / 4) * Math.min(1, (ev.life - tt) / 4) * Math.min(1.3, coup[i]);
            e += surf * expo(); v += gauss() * Math.sqrt(surf);
            // further out, pressure under each crest rocks loosely coupled cable, weaker as the water deepens
            var rock = 0.012 * Math.pow(Math.max(0, ph), 4) * Math.exp(-(x - ON) / 4.5) * Math.min(1, tt / 4) * Math.min(1, (ev.life - tt) / 4) * Math.min(1.3, coup[i]);
            e += rock * expo(); v += gauss() * Math.sqrt(rock); }
        } else if (ev.type === "quake") {
          var rq = Math.sqrt((ev.xe - x) * (ev.xe - x) + ev.yo * ev.yo), rmin = Math.sqrt((ev.xe - L) * (ev.xe - L) + ev.yo * ev.yo);
          var sp = tt - 0.6 - (rq - rmin) / ev.vp, ss = tt - 0.6 - (rq / ev.vs - rmin / ev.vp), g = Math.min(1.3, coup[i]);
          if (sp > 0 && sp < 9) { var wp = 0.42 * g * Math.exp(-sp / 1.3) * (1 - Math.exp(-sp * 25)); v += wp * Math.sin(2 * Math.PI * 3.1 * sp) + 0.25 * wp * gauss(); e += 0.6 * wp * wp; }
          if (ss > 0 && ss < 20) { var ws = g * (0.85 * Math.exp(-ss / 1.1) + 0.28 * Math.exp(-ss / 4.5)) * (1 - Math.exp(-ss * 18)); v += ws * (0.75 * Math.sin(2 * Math.PI * 1.7 * ss) + 0.35 * gauss()); e += 0.6 * ws * ws; }
        }
      }
      if (cm) { v += cm; e += 0.25 * cm * cm; }
      vRow[i] = v; eRow[i] = e;
    }
    // detection: smooth energy, robust per-channel background, z-score
    for (i = 0; i < N; i++) {
      var em = (eRow[Math.max(0, i - 1)] + eRow[i] + eRow[Math.min(N - 1, i + 1)]) / 3;
      eSm[i] = 0.55 * eSm[i] + 0.45 * em;
      var le = Math.log(eSm[i] + 1e-6), z = (le - mu[i]) / Math.max(0.25, sd[i]);
      var a = warming ? 0.05 : 0.004;
      if (z < 1.5 || warming) { mu[i] += a * (le - mu[i]); sd[i] += a * (Math.abs(le - mu[i]) * 1.25 - sd[i]); }
      zRow[i] = z;
    }
    // averaged view: 3-channel mean, then a running mean over a few rows
    for (i = 0; i < N; i++) {
      var zm = (zRow[Math.max(0, i - 1)] + zRow[i] + zRow[Math.min(N - 1, i + 1)]) / 3;
      zAv[i] += (warming ? 0.5 : 0.2) * (zm - zAv[i]);
    }
  }

  function advanceSources() {
    var h = dt();
    events.forEach(function (ev) {
      if (ev.type !== "ship") return;
      if (ev.kind === "transit") { ev.vpar += gauss() * 0.012 * ev.base; ev.vpar = Math.max(Math.min(ev.vpar, ev.base * 1.15), ev.base * 0.85) || ev.vpar; ev.y += gauss() * 0.0016; }
      ev.s += ev.vpar * h; ev.y += ev.vperp * h;
    });
    events.forEach(function (ev) {
      if (!LAND[ev.type]) return;
      var tt = t - ev.t0;
      ev.s += ev.v * h;
      ev.hits = ev.hits.filter(function (hk) { return t - hk.t < 1; });
      if (ev.period && tt >= ev.next) {                       // steps, clicks or hammer blows
        var A = ev.A * (0.8 + 0.4 * Math.random());
        addHit(ev, A, t); ev.next = tt + ev.period * (0.92 + 0.16 * Math.random()); ev.cue = "hit"; ev.cueA = A;
      } else if (ev.plan && ev.plan.length && tt >= ev.plan[0][0]) { var pl = ev.plan.shift(); addHit(ev, pl[1], t); ev.cue = "clang"; ev.cueA = pl[1]; }
      else if (ev.type === "fence") { ev.burst = Math.random() < (ev.burst ? 0.8 : 0.25); if (ev.burst && Math.random() < 0.35) { addHit(ev, 0.35, t); ev.cue = "rattle"; } }
      else if (ev.type === "cable" && Math.random() < 0.08) { addHit(ev, 0.5, t); ev.cue = "tap"; }
    });
    if (Math.random() < h / 22) spawnVehicle();
    vehicles.forEach(function (c) { c.x += c.v * h; });
    vehicles = vehicles.filter(function (c) { return c.x >= -0.05 && c.x <= ON + 0.05; });
    events = events.filter(function (ev) {
      var age = t - ev.t0;
      if (ev.type === "ship") return age < ev.life && ev.s > -0.5 && ev.s < L + 0.5;
      if (ev.type === "car") return age < ev.life && ev.s > -0.02 && ev.s < ON + 0.02;
      return age < ev.life;
    });
  }

  /* simple tracker: strongest smoothed z on the marine section, kept if continuous */
  function track() {
    var ship = currentShip();
    if (!ship || scale !== "min") return;
    var best = -1, bi = -1, i0 = NON + 4;
    for (var i = i0 + 2; i < N - 2; i++) {
      var zs = (zRow[i - 2] + zRow[i - 1] + zRow[i] + zRow[i + 1] + zRow[i + 2]) / 5;
      if (zs > best) { best = zs; bi = i; }
    }
    if (best < 3.2) return;
    var x = xKm(bi), last = picks[picks.length - 1];
    if (last && rowCount - last.row < 14 && Math.abs(x - last.x) > 0.45) return;
    picks.push({ row: rowCount, t: t, x: x, z: best });
    while (picks.length && rowCount - picks[0].row > R) picks.shift();
  }
  function currentShip() { for (var k = events.length - 1; k >= 0; k--) if (events[k].type === "ship") return events[k]; return null; }
  function speedEstimate() {
    var p = [], last = null;
    for (var k = picks.length - 1; k >= 0; k--) { var q = picks[k]; if (rowCount - q.row > 110) break; if (last && (last.row - q.row > 14 || Math.abs(last.x - q.x) > 0.45)) break; p.push(q); last = q; }
    if (p.length < 14) return null;
    var n = p.length, st = 0, sx = 0, stt = 0, stx = 0;
    p.forEach(function (q) { st += q.t; sx += q.x; stt += q.t * q.t; stx += q.t * q.x; });
    var den = n * stt - st * st; if (!den) return null;
    return (n * stx - st * sx) / den * 1000; // m/s
  }

  function step(batch) {
    t += dt(); rowCount++;
    advanceSources();
    computeRow();
    track();
    // Circular history: write the newest row without shifting two full float buffers.
    head = (head + R - 1) % R;
    vBuf.set(vRow, head * N); zBuf.set(zRow, head * N); rowDt[head] = dt(); rowMark[head] = 0;
    if (!batch) {
      img.data.copyWithin(N * 4, 0, (R - 1) * N * 4);
      paintRow(0);
    }
    for (var i = 0; i < N; i++) glow[i] = Math.max(glow[i] * 0.9, Math.min(1, (view === "detect" ? (zAv[i] - 2) / 3 : Math.abs(vRow[i]) * 2.2 - 0.25)));
  }
  // detection colours: quiet cable sits at one even indigo, only clear detections rise to green and yellow
  function zCol(z) { var q = Math.max(0, Math.min(1, (z + 1.5) / 3.5)), f = Math.max(0, Math.min(1, (z - 2) / 3.5)); return Math.round(255 * Math.min(1, 0.05 + 0.1 * q + 0.85 * Math.pow(f, 1.2))) * 3; }
  function paintRow(r) {
    var d = img.data, o = ((head + r) % R) * N;
    for (var i = 0; i < N; i++) {
      var k = view === "detect" ? zCol(zBuf[o + i]) : Math.max(0, Math.min(255, Math.round(127.5 + vBuf[o + i] / 0.7 * 127.5))) * 3;
      var lut = view === "detect" ? lutZ : lutS, p = (r * N + i) * 4;
      d[p] = lut[k]; d[p + 1] = lut[k + 1]; d[p + 2] = lut[k + 2]; d[p + 3] = 255;
    }
  }
  function repaint() { for (var r = 0; r < R; r++) paintRow(r); }

  /* drawing helpers */
  function size(c) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), r = c.getBoundingClientRect();
    c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr));
    pixelScale = c.width / (r.width || c.width);
  }
  function resize() { size(scene); size(wf); draw(); }
  function px(W, km) { var k = pixelScale, x0 = Math.max(W * X0, 54 * k), x1 = W - 6 * k; return x0 + (x1 - x0) * chanOf(km) / N; }

  function drawScene() {
    var W = scene.width, H = scene.height, g = sctx, s = pixelScale;
    var landY = H * 0.27, seaY = H * 0.31, shore = px(W, ON);
    function bedY(km) { return km <= ON ? landY + 5 * s : seaY + (H * 0.5) * (1 - Math.exp(-(km - ON) / 3.2)) + Math.sin(km * 2.7) * 2 * s + 6 * s; }
    g.clearRect(0, 0, W, H);
    var sky = g.createLinearGradient(0, 0, 0, seaY); sky.addColorStop(0, "#1b1524"); sky.addColorStop(1, "#122a45");
    g.fillStyle = sky; g.fillRect(0, 0, W, seaY);
    var sea = g.createLinearGradient(0, seaY, 0, H); sea.addColorStop(0, "#0e3553"); sea.addColorStop(1, "#061526");
    g.fillStyle = sea; g.fillRect(shore - 10 * s, seaY, W, H);
    g.strokeStyle = "rgba(140,200,230,.35)"; g.lineWidth = s; g.beginPath();
    for (var x = shore; x <= W; x += 6 * s) g.lineTo(x, seaY + Math.sin(x / (18 * s) + t * (scale === "sec" ? 1.2 : 0.06)) * 1.4 * s);
    g.stroke();
    // land, beach, seabed
    g.fillStyle = "#1b2b34"; g.beginPath(); g.moveTo(0, H); g.lineTo(0, landY); g.lineTo(shore - 8 * s, landY); g.lineTo(shore + 14 * s, seaY + 8 * s);
    for (var km = ON + 0.15; km <= L + 0.01; km += 0.1) g.lineTo(px(W, km), bedY(km) + 4 * s);
    g.lineTo(W, H); g.closePath(); g.fill();
    g.fillStyle = "#2a3d48"; g.fillRect(0, landY - 2 * s, shore - 8 * s, 2 * s); // road
    // cable
    g.lineWidth = 2 * s; g.strokeStyle = "rgba(230,237,246,.32)"; g.beginPath();
    for (var i = 0; i < N; i++) { var q = px(W, xKm(i)), y = i ? bedY(xKm(i)) : landY + 5 * s; i ? g.lineTo(q, y) : g.moveTo(px(W, 0), y); }
    g.stroke();
    for (var j = 0; j < N; j++) {
      if (glow[j] <= 0.03) continue;
      var qx = px(W, xKm(j)), v = vRow[j];
      g.fillStyle = (view === "detect" || v >= 0 ? "rgba(255,176,72," : "rgba(79,209,224,") + Math.min(0.9, glow[j]).toFixed(2) + ")";
      g.fillRect(qx - 1.4 * s, bedY(xKm(j)) - 3 * s, 2.8 * s, 6 * s);
    }
    // laser pulse
    var ph = (performance.now() / 1800) % 1, pkm = ph * L, ppx = px(W, pkm), ppy = bedY(pkm);
    var gr = g.createRadialGradient(ppx, ppy, 0, ppx, ppy, 11 * s);
    gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(0.3, "rgba(79,209,224,.55)"); gr.addColorStop(1, "rgba(79,209,224,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(ppx, ppy, 11 * s, 0, 7); g.fill();
    // interrogator and vehicles
    g.fillStyle = "#223a52"; g.fillRect(px(W, 0) - 30 * s, landY - 18 * s, 26 * s, 18 * s);
    g.fillStyle = "#4fd1e0"; g.fillRect(px(W, 0) - 25 * s, landY - 12 * s, 6 * s, 3 * s);
    g.fillStyle = "rgba(230,237,246,.7)"; g.font = (9.5 * s) + "px PlexMono, monospace";
    g.fillText("interrogator", 4 * s, landY - 24 * s);
    vehicles.forEach(function (c) { var cx = px(W, c.x); g.fillStyle = "#c9d4e0"; g.fillRect(cx - 4 * s, landY - 6 * s, 8 * s, 4 * s); });
    // sources
    events.forEach(function (ev) {
      var tt = t - ev.t0;
      if (ev.type === "ship") {
        var sx = px(W, ev.s), near = Math.max(0.35, 1 - Math.abs(ev.y) / 2.2), sy = seaY, k = near * s;
        g.globalAlpha = 0.45 + 0.55 * near;
        g.fillStyle = "#e6edf6"; g.beginPath();
        g.moveTo(sx - 16 * k, sy - 2 * k); g.lineTo(sx + 16 * k, sy - 2 * k); g.lineTo(sx + 11 * k, sy + 5 * k); g.lineTo(sx - 12 * k, sy + 5 * k); g.closePath(); g.fill();
        g.fillRect(sx - 6 * k, sy - 9 * k, 10 * k, 7 * k);
        g.strokeStyle = "rgba(255,176,72,.45)"; g.lineWidth = s;
        for (var n = 1; n <= 3; n++) { var rr = ((performance.now() / 40 + n * 14) % 42) * k; g.beginPath(); g.arc(sx, sy + 6 * k, rr, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
        g.globalAlpha = 1;
        drawPlan(ev, W, H, s);
      } else if (LAND[ev.type]) {
        drawLand(g, ev, px(W, Math.max(0, Math.min(ON, ev.s))), landY - 2 * s, s, tt);
      } else if (ev.type === "humpback" || ev.type === "dolphin") {
        var bx = px(W, ev.type === "dolphin" ? ev.xw + ev.vx * tt : ev.xw), by = ev.type === "dolphin" ? seaY + 14 * s : seaY + (bedY(ev.xw) - seaY) * 0.4, sc = ev.type === "dolphin" ? 0.45 : 1.15;
        g.fillStyle = ev.type === "dolphin" ? "#b9c9d6" : "#7f97ab"; g.beginPath(); g.ellipse(bx, by, 18 * s * sc, 5.5 * s * sc, 0, 0, 7); g.fill();
        g.beginPath(); g.moveTo(bx + 16 * s * sc, by); g.lineTo(bx + 26 * s * sc, by - 6 * s * sc); g.lineTo(bx + 26 * s * sc, by + 6 * s * sc); g.closePath(); g.fill();
        if (ev.type === "dolphin") { g.strokeStyle = "rgba(79,209,224,.6)"; g.lineWidth = s; for (var cc = 1; cc <= 3; cc++) { g.beginPath(); g.arc(bx - 9 * s, by, ((performance.now() / 20 + cc * 6) % 18) * s, 0.7 * Math.PI, 1.3 * Math.PI); g.stroke(); } }
      } else if (ev.type === "airgun") {
        var gx = ev.xe < 0 ? px(W, ON) + 34 * s : W - 30 * s;
        g.fillStyle = "rgba(230,237,246,.55)"; g.fillRect(gx - 10 * s, seaY - 5 * s, 20 * s, 5 * s);
        g.fillStyle = "rgba(230,237,246,.7)"; g.font = (9 * s) + "px PlexMono, monospace"; g.textAlign = ev.xe < 0 ? "left" : "right"; g.fillText("survey " + Math.round(Math.hypot(ev.yo, 20)) + " km away", ev.xe < 0 ? gx - 10 * s : gx + 10 * s, seaY - 9 * s); g.textAlign = "left";
        var ag = (tt - 0.4) % ev.every; if (ag > 0 && ag < 1.5) { g.strokeStyle = "rgba(255,176,72," + (0.7 * (1 - ag / 1.5)).toFixed(2) + ")"; g.beginPath(); g.arc(gx, seaY + 4 * s, (4 + ag * 40) * s, 0, Math.PI); g.stroke(); }
      } else if (ev.type === "trawl") {
        var tx = px(W, ev.s), ty = bedY(ev.s) - 2 * s;
        g.fillStyle = "#e6edf6"; g.fillRect(tx - 12 * s, seaY - 6 * s, 22 * s, 6 * s);
        g.strokeStyle = "rgba(230,237,246,.5)"; g.lineWidth = s; g.beginPath(); g.moveTo(tx - 12 * s, seaY); g.lineTo(tx - 30 * s, ty); g.stroke();
        g.fillStyle = "#ffb048"; g.fillRect(tx - 38 * s, ty - 3 * s, 14 * s, 4 * s);
      } else if (ev.type === "anchor") {
        var ax = px(W, ev.xa), ab = bedY(ev.xa) - 3 * s, f = Math.min(1, tt / ev.fall), ay = seaY + (ab - seaY) * f * f;
        g.fillStyle = "#e6edf6"; g.beginPath(); g.moveTo(ax - 12 * s, seaY - 2 * s); g.lineTo(ax + 12 * s, seaY - 2 * s); g.lineTo(ax + 8 * s, seaY + 4 * s); g.lineTo(ax - 9 * s, seaY + 4 * s); g.closePath(); g.fill();
        g.strokeStyle = "rgba(230,237,246,.6)"; g.lineWidth = s; g.setLineDash([2 * s, 2 * s]); g.beginPath(); g.moveTo(ax, seaY + 4 * s); g.lineTo(ax, ay); g.stroke(); g.setLineDash([]);
        g.strokeStyle = "#ffb048"; g.lineWidth = 1.8 * s; g.beginPath(); g.moveTo(ax, ay - 6 * s); g.lineTo(ax, ay); g.moveTo(ax - 4 * s, ay - 3 * s); g.quadraticCurveTo(ax, ay + 3 * s, ax + 4 * s, ay - 3 * s); g.stroke();
        var ua = tt - ev.fall;
        if (ua > 0 && ua < 4) { g.strokeStyle = "rgba(255,176,72," + (0.7 * (1 - ua / 4)).toFixed(2) + ")"; g.beginPath(); g.arc(ax, ab, (4 + ua * 26) * s, Math.PI, 2 * Math.PI); g.stroke(); }
      } else if (ev.type === "swell") {
        g.strokeStyle = "rgba(170,215,240,.55)"; g.lineWidth = 1.5 * s; g.beginPath();
        for (var xs = shore; xs <= W; xs += 4 * s) g.lineTo(xs, seaY - 1 * s + Math.sin(xs / (30 * s) + tt * 0.63) * 4 * s);
        g.stroke();
      } else if (ev.type === "whale") {
        var wx = px(W, ev.xw), wy = seaY + (bedY(ev.xw) - seaY) * 0.45;
        g.fillStyle = "#9fb6c9"; g.beginPath(); g.ellipse(wx, wy, 18 * s, 5.5 * s, 0, 0, 7); g.fill();
        g.beginPath(); g.moveTo(wx + 16 * s, wy); g.lineTo(wx + 26 * s, wy - 6 * s); g.lineTo(wx + 26 * s, wy + 6 * s); g.closePath(); g.fill();
        g.lineWidth = 1.2 * s;
        for (var c = 0; c < ev.calls; c++) {
          var age = tt - 0.4 - c * ev.every; if (age < 0 || age > 4) continue;
          g.strokeStyle = "rgba(79,209,224," + (0.7 * (1 - age / 4)).toFixed(2) + ")";
          g.beginPath(); g.arc(wx, wy, (8 + age * (W / L) * 1.5 / s * s) , 0, 7); g.stroke();
        }
      } else if (ev.type === "quake" && tt < 18) {
        g.lineWidth = 1.5 * s;
        [[0.6, ev.vp, "255,176,72"], [0.6 + 8.3, ev.vs, "255,120,90"]].forEach(function (ph2) {
          var a = tt - ph2[0]; if (a < 0) return;
          var rad = (W - px(W, 0)) * (0.15 + a * ph2[1] / L * 0.5);
          g.strokeStyle = "rgba(" + ph2[2] + "," + Math.max(0, 0.65 - a * 0.08).toFixed(2) + ")";
          g.beginPath(); g.arc(W * 1.35, H * 1.7, rad + W * 0.35, Math.PI, 1.5 * Math.PI); g.stroke();
        });
      }
    });
  }
  function drawPlan(ev, W, H, s) {
    var bw = Math.min(150 * s, W * 0.3), bh = 54 * s, bx = W - bw - 8 * s, by = 8 * s;
    var g = sctx, cx = function (km) { return bx + 8 * s + (bw - 16 * s) * km / L; }, cy = function (y) { return by + bh / 2 + 4 * s + y / 2.2 * (bh / 2 - 10 * s); };
    g.fillStyle = "rgba(13,10,18,.72)"; g.strokeStyle = "rgba(230,237,246,.18)"; g.lineWidth = s;
    g.beginPath(); g.rect(bx, by, bw, bh); g.fill(); g.stroke();
    g.fillStyle = "rgba(230,237,246,.55)"; g.font = (8.5 * s) + "px PlexMono, monospace"; g.fillText("plan view", bx + 6 * s, by + 11 * s);
    g.strokeStyle = "rgba(230,237,246,.45)"; g.beginPath(); g.moveTo(cx(0), cy(0)); g.lineTo(cx(L), cy(0)); g.stroke();
    var yy = Math.max(-2.2, Math.min(2.2, ev.y));
    g.strokeStyle = "rgba(255,176,72,.5)"; g.setLineDash([2 * s, 2 * s]); g.beginPath();
    g.moveTo(cx(ev.s), cy(yy)); g.lineTo(cx(ev.s + ev.vpar * 240), cy(Math.max(-2.2, Math.min(2.2, ev.y + ev.vperp * 240)))); g.stroke(); g.setLineDash([]);
    g.fillStyle = "#ffb048"; g.beginPath(); g.arc(cx(ev.s), cy(yy), 3 * s, 0, 7); g.fill();
  }

  function fmtAge(a) {
    if (a >= 60) return "-" + (a / 60).toFixed(a < 180 ? 1 : 0) + " min";
    return "-" + a.toFixed(a < 10 ? 1 : 0) + " s";
  }
  function drawWaterfall() {
    var W = wf.width, H = wf.height, g = wctx, s = pixelScale, x0 = px(W, 0), x1 = px(W, L);
    octx.putImageData(img, 0, 0);
    g.fillStyle = "#0d0a12"; g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    g.save(); g.translate(0, H); g.scale(1, -1); g.drawImage(off, x0, 0, x1 - x0, H); g.restore();
    var rowH = H / R;
    // onshore shading
    g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(x0, 0, px(W, ON) - x0, H);
    // distance grid
    g.font = (9.5 * s) + "px PlexMono, monospace"; g.lineWidth = 1;
    for (var km = 0; km <= L; km += 2) {
      var q = px(W, km);
      g.strokeStyle = "rgba(230,237,246,.10)"; g.beginPath(); g.moveTo(q, 0); g.lineTo(q, H); g.stroke();
      if (km < L) { g.fillStyle = "rgba(230,237,246,.55)"; g.fillText(km + (km === 0 ? " km" : ""), q + 3 * s, 12 * s); }
    }
    // time axis from per-row durations (newest at the bottom)
    g.fillStyle = "rgba(230,237,246,.5)"; g.textAlign = "right";
    g.fillText("now", x0 - 4 * s, H - 4 * s);
    var age = 0;
    for (var r = 0; r < R; r++) {
      var row = (head + r) % R;
      age += rowDt[row];
      if ((r + 1) % 60 === 0 && r < R - 10) { var y = H - (r + 1) * rowH; g.fillText(fmtAge(age), x0 - 4 * s, y + 3 * s); g.fillRect(x0 - 3 * s, y, 3 * s, 1); }
      if (rowMark[row]) {
        var ym = H - (r + 0.5) * rowH;
        g.strokeStyle = "rgba(230,237,246,.45)"; g.setLineDash([4 * s, 3 * s]); g.beginPath(); g.moveTo(x0, ym); g.lineTo(x1, ym); g.stroke(); g.setLineDash([]);
        g.textAlign = "left"; g.fillText("time scale changes", x0 + 4 * s, ym - 4 * s); g.textAlign = "right";
      }
    }
    g.textAlign = "left";
    // picked track
    if (view === "detect" && picks.length > 1) {
      g.strokeStyle = "#4fd1e0"; g.lineWidth = 2 * s; g.beginPath();
      var prev = null;
      picks.forEach(function (p) {
        var ago = rowCount - p.row; if (ago >= R) return;
        var X = px(W, p.x), Y = H - (ago + 0.5) * rowH;
        if (prev && p.row - prev.row < 14) g.lineTo(X, Y); else g.moveTo(X, Y);
        prev = p;
      });
      g.stroke();
    }
    // colour bar
    var bw = 74 * s, bh = 6 * s, bx = x1 - bw - 4 * s, by = H - 18 * s, lut = view === "detect" ? lutZ : lutS;
    g.fillStyle = "rgba(13,10,18,.75)"; g.fillRect(bx - 34 * s, by - 13 * s, bw + 38 * s, 30 * s);
    for (var k = 0; k < bw; k++) { var c = view === "detect" ? zCol(k / bw * 5) : Math.round(k / bw * 255) * 3; g.fillStyle = "rgb(" + lut[c] + "," + lut[c + 1] + "," + lut[c + 2] + ")"; g.fillRect(bx + k, by, 1, bh); }
    g.fillStyle = "rgba(230,237,246,.7)"; g.font = (8.5 * s) + "px PlexMono, monospace";
    if (view === "detect") { g.fillText("z", bx - 32 * s, by + 6 * s); g.fillText("0", bx, by - 3 * s); g.textAlign = "right"; g.fillText("5", bx + bw, by - 3 * s); }
    else { g.fillText("strain", bx - 32 * s, by + 6 * s); g.fillText("-", bx, by - 3 * s); g.textAlign = "right"; g.fillText("+", bx + bw, by - 3 * s); }
    g.textAlign = "left";
  }

  /* small figures on the road */
  function person(g, x, y, s, lean, ph) {
    var a = Math.sin(ph) * 3 * s;
    g.strokeStyle = "#e6edf6"; g.lineWidth = 1.5 * s; g.beginPath();
    g.moveTo(x - a, y); g.lineTo(x + lean, y - 7 * s); g.lineTo(x + a, y);
    g.moveTo(x + lean, y - 7 * s); g.lineTo(x + lean * 1.4, y - 14 * s);
    g.moveTo(x + lean * 1.2, y - 11 * s); g.lineTo(x + lean * 1.2 - a, y - 7 * s);
    g.stroke(); g.fillStyle = "#e6edf6"; g.beginPath(); g.arc(x + lean * 1.5, y - 16.5 * s, 2.3 * s, 0, 7); g.fill();
  }
  function drawLand(g, ev, x, y, s, tt) {
    var dir = ev.v < 0 ? -1 : 1;
    if (ev.type === "car") {
      g.fillStyle = "#ffb048"; g.fillRect(x - 9 * s, y - 7 * s, 18 * s, 5 * s); g.fillRect(x - 5 * s, y - 11 * s, 10 * s, 4 * s);
      g.fillStyle = "#0d0a12"; g.beginPath(); g.arc(x - 5 * s, y - 2 * s, 2 * s, 0, 7); g.arc(x + 5 * s, y - 2 * s, 2 * s, 0, 7); g.fill();
    } else if (ev.type === "walk" || ev.type === "run") {
      person(g, x, y, s, dir * (ev.type === "run" ? 3 : 1) * s, tt * (ev.type === "run" ? 19 : 11));
    } else if (ev.type === "longboard") {
      person(g, x, y - 3 * s, s, dir * s, 0);
      g.fillStyle = "#ffb048"; g.fillRect(x - 7 * s, y - 3 * s, 14 * s, 1.6 * s);
    } else if (ev.type === "fence") {
      g.strokeStyle = "#9fb6c9"; g.lineWidth = s; g.beginPath();
      for (var f = -12; f <= 12; f += 4) { g.moveTo(x + f * s, y); g.lineTo(x + f * s, y - 16 * s); }
      g.moveTo(x - 12 * s, y - 14 * s); g.lineTo(x + 12 * s, y - 14 * s); g.moveTo(x - 12 * s, y - 7 * s); g.lineTo(x + 12 * s, y - 7 * s); g.stroke();
      if (tt < 8) person(g, x + 2 * s, y - Math.min(9, tt * 2) * s, s, 0, tt * 6);
    } else if (ev.type === "cable") {
      person(g, x - 4 * s, y, s, 3 * s, 0);
      g.strokeStyle = "#4fd1e0"; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(x - 14 * s, y + 6 * s);
      g.quadraticCurveTo(x, y - 6 * s - Math.sin(tt * 5.6) * 3 * s, x + 14 * s, y + 6 * s); g.stroke();
    } else if (ev.type === "manhole") {
      g.fillStyle = "#566b78"; g.beginPath(); g.ellipse(x, y, 8 * s, 2.2 * s, 0, 0, 7); g.fill();
      var open = tt > 0.5 && tt < 5.2 ? Math.min(1, (tt - 0.5)) : 0;
      g.fillStyle = "#9fb6c9"; g.beginPath(); g.ellipse(x + open * 13 * s, y - 1 * s, 8 * s, 2.2 * s, 0, 0, 7); g.fill();
      person(g, x - 13 * s, y, s, 2 * s, 0);
    } else if (ev.type === "construction") {
      g.fillStyle = "#ffb048"; g.fillRect(x - 12 * s, y - 10 * s, 16 * s, 8 * s); g.fillRect(x - 10 * s, y - 15 * s, 7 * s, 5 * s);
      var ar = Math.sin(tt / ev.period * 2 * Math.PI) * 2 * s;
      g.strokeStyle = "#ffb048"; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(x + 2 * s, y - 9 * s); g.lineTo(x + 10 * s, y - 15 * s); g.lineTo(x + 13 * s, y - 2 * s + ar); g.stroke();
      g.fillStyle = "#0d0a12"; g.fillRect(x - 12 * s, y - 3 * s, 16 * s, 2.5 * s);
    }
  }

  function readout() {
    if (!readEl) return;
    var m = "", ev = events[events.length - 1];
    if (active === "ship" || active === "crossing") {
      var sh = currentShip();
      if (sh && scale === "min") {
        var est = speedEstimate(), truth = Math.abs(sh.vpar * 1000);
        if (sh.kind === "crossing") {
          var apex = picks.reduce(function (a, p) { return !a || p.z > a.z ? p : a; }, null);
          m = apex ? "Strongest response at " + apex.x.toFixed(1) + " km, the crossing point" : "Waiting for the ship to approach the cable";
        } else {
          m = est !== null ? "Estimated speed along cable " + Math.abs(est).toFixed(1) + " m/s (" + (Math.abs(est) * 1.944).toFixed(1) + " kn) · model " + truth.toFixed(1) + " m/s" : "Tracking: building a speed estimate";
        }
      } else m = "Ship has left the cable section";
    } else if (active === "whale" && ev && ev.type === "whale") {
      m = "Apex near " + ev.xw.toFixed(1) + " km · whale " + ev.d.toFixed(1) + " km from cable · moveout at 1.5 km/s";
    } else if (active === "quake" && ev && ev.type === "quake") {
      var rmin = Math.sqrt((ev.xe - L) * (ev.xe - L) + ev.yo * ev.yo), sp = rmin * (1 / ev.vs - 1 / ev.vp);
      m = "S-P delay " + sp.toFixed(1) + " s, so distance about " + (sp * ev.vp * ev.vs / (ev.vp - ev.vs)).toFixed(0) + " km (vp 6.5, vs 3.7 km/s)";
    } else if (LAND[active] && ev && ev.type === active) {
      m = (ev.v ? "Moving at " + Math.abs(ev.v * 1000).toFixed(1) + " m/s" : "Stationary") + " at " + Math.round(ev.s * 1000) + " m from the interrogator" + (ev.period ? " · repeats every " + ev.period.toFixed(2) + " s" : "");
    } else if (active === "anchor" && ev && ev.type === "anchor") {
      m = "Impact apex at " + ev.xa.toFixed(1) + " km · simulated, about " + Math.round(ev.h * 1000) + " m from the cable";
    } else if (active === "swell") {
      m = "Swell period 10 s · slow stripes in Strain, surf pulses near the shore in Detection";
    } else {
      m = "Onshore traffic 0 to 1 km · subsea section 1 to 12 km";
    }
    var text = (view === "detect" ? SCALES[scale].txt.replace("17 m onshore, 61 m subsea channels", "averaged") : SCALES[scale].txt) + "\n" + m;
    if (readEl.textContent !== text) readEl.textContent = text;
  }

  function draw() { if (sctx) { drawScene(); drawWaterfall(); readout(); } }

  var lastFrame = 0, pending = null;
  function syncLoop() {
    if (!visible || document.hidden) {
      if (pending !== null) cancelAnimationFrame(pending);
      pending = null;
    } else if (pending === null) pending = requestAnimationFrame(loop);
  }
  function loop(ts) {
    pending = null;
    if (!visible || document.hidden) return;
    if (ts - lastFrame > 28) {
      lastFrame = ts; frame++;
      step();
      if (frame % 8 === 0) setActive(active, true);
      if (window.DASAudio) { DASAudio.tick(events, t, scale); repeatSounding(); }
      if (!events.length && t - lastAuto > (scale === "min" ? 140 : 4)) autoNext();
      draw();
    }
    syncLoop();
  }

  function setScale(sc) {
    if (sc === scale) return;
    scale = sc; rowMark[head] = 1;
    if (sc === "min") events = events.filter(function (e) { return e.type === "ship" || e.type === "car"; });
  }
  function setActive(type, quiet) {
    active = type;
    var key = type === "crossing" ? "ship" : type;
    document.querySelectorAll("[data-event]").forEach(function (b) {
      var et = b.getAttribute("data-event");
      var on = et === key || events.some(function (e) { return e.type === et; });
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
    if (!quiet && capEl) capEl.textContent = captions[type] || captions.idle;
    if (window.DASAudio) DASAudio.sync(events);
  }
  function trigger(type) {
    // a ship barely moves at the seconds scale, so a short event replaces it unless its sound is on
    if (type !== "ship" && type !== "car" && !document.querySelector('.snd.on[data-sound="ship"]')) events = events.filter(function (e) { return e.type !== "ship"; });
    var shipKind = null;
    if (type === "ship") { shipKind = Math.random() < 0.6 ? "transit" : "crossing"; setScale("min"); events = events.filter(function (e) { return e.type === "car"; }); spawnShip(shipKind);
      if (window.DASAudio) document.querySelectorAll(".snd.on").forEach(function (b) { var k = b.getAttribute("data-sound"); if (k !== "ship" && k !== "car") { DASAudio.toggle(k, false); b.classList.remove("on"); b.setAttribute("aria-pressed", "false"); } }); }
    else if (type === "whale") { setScale("sec"); spawnWhale(); }
    else if (type === "quake") { setScale("sec"); spawnQuake(); }
    else if (type === "humpback" || type === "dolphin" || type === "airgun" || type === "trawl") { setScale("sec"); events = events.filter(function (e) { return e.type !== type; }); ({ humpback: spawnHumpback, dolphin: spawnDolphin, airgun: spawnAirgun, trawl: spawnTrawl })[type](); }
    else if (type === "anchor") { setScale("sec"); events = events.filter(function (e) { return e.type !== "anchor"; }); spawnAnchor(); }
    else if (type === "swell") { setScale("sec"); events = events.filter(function (e) { return e.type !== "swell"; }); spawnSwell(); }
    else if (LAND[type]) { if (type !== "car") setScale("sec"); events = events.filter(function (e) { return e.type !== type; }); spawnLand(type); }
    setActive(shipKind === "crossing" ? "crossing" : type);
    cycleIdx = (cycle.indexOf(type) + 1) % cycle.length;
    lastAuto = t;
  }
  /* while a sound is on, its event repeats so it can be heard; short events wait 1.5 s between repeats */
  var ended = {};
  function repeatSounding() {
    document.querySelectorAll(".snd.on").forEach(function (b) {
      var k = b.getAttribute("data-sound");
      if (events.some(function (e) { return e.type === k; })) { ended[k] = null; return; }
      if (k === "ship" && document.querySelector('.snd.on:not([data-sound="ship"]):not([data-sound="car"])')) return;
      if (ended[k] == null) ended[k] = t;
      if (t - ended[k] > (scale === "min" ? 20 : 1.5)) { ended[k] = null; trigger(k); }
    });
  }
  function autoNext() { trigger(cycle[cycleIdx]); cycleIdx = (cycleIdx + 1) % cycle.length; }

  function setView(v) {
    view = v;
    document.querySelectorAll("[data-view]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-view") === v); b.setAttribute("aria-pressed", b.getAttribute("data-view") === v ? "true" : "false"); });
    repaint(); draw();
  }

  function warm(rows) { for (var r = 0; r < rows; r++) step(true); }
  function settle(rows) { warming = true; warm(rows); warming = false; }

  function staticSnapshot() {
    scale = "min"; events = []; spawnShip("transit");
    var e = events[0]; e.s = 2.2; e.vpar = e.base = 0.0058; e.y = 0.12; e.t0 = t - 60;
    warm(R); setView("detect");
    setActive("ship");
    if (capEl) capEl.textContent = "Static view: a ship transit in the detection view, with the automatic track pick in cyan. " + captions.idle;
  }

  window.DAS = {
    /* lets another panel fire an event here, only while this panel is on screen */
    trigger: function (type) {
      var p = scene && scene.closest(".das-panel"), r = p && p.getBoundingClientRect();
      if (!r || document.hidden || r.bottom < 0 || r.top > window.innerHeight) return;
      trigger(type);
      if (reduceMotion) { warm(R); repaint(); draw(); }
    },
    init: function (reduce) {
      scene = document.getElementById("dasScene"); wf = document.getElementById("dasWaterfall");
      readEl = document.getElementById("dasRead"); capEl = document.getElementById("dasCaption");
      if (!scene || !wf || !scene.getContext) return;
      reduceMotion = !!reduce;
      sctx = scene.getContext("2d"); wctx = wf.getContext("2d");
      off = document.createElement("canvas"); off.width = N; off.height = R; octx = off.getContext("2d");
      img = octx.createImageData(N, R);
      buildLuts(); buildCoupling();
      for (var i = 0; i < N; i++) { mu[i] = Math.log(0.0022 * coup[i] * coup[i] * (bad[i] ? 5 : 1) + 1e-6); sd[i] = 0.5; eSm[i] = Math.exp(mu[i]); }
      size(scene); size(wf);
      window.addEventListener("resize", resize);
      document.querySelectorAll("[data-event]").forEach(function (b) {
        b.addEventListener("click", function () {
          var type = b.getAttribute("data-event");
          trigger(type);
          if (reduceMotion) { warm(R); repaint(); draw(); }
        });
      });
      document.querySelectorAll("[data-sound]").forEach(function (b) {
        b.addEventListener("click", function () {
          var type = b.getAttribute("data-sound"), on = b.getAttribute("aria-pressed") !== "true";
          if (!window.DASAudio || !DASAudio.toggle(type, on)) return;
          b.setAttribute("aria-pressed", String(on)); b.classList.toggle("on", on);
          if (on && !events.some(function (e) { return e.type === type || (type === "ship" && e.type === "ship"); })) { trigger(type); if (reduceMotion) { warm(R); repaint(); draw(); } }
        });
      });
      document.querySelectorAll("[data-view]").forEach(function (b) {
        b.addEventListener("click", function () { setView(b.getAttribute("data-view")); });
      });
      settle(R + 120); // settle the background statistics and fill the screen
      if (reduce) { staticSnapshot(); return; }
      setActive("idle"); repaint(); draw();
      lastAuto = t - 120;
      document.addEventListener("visibilitychange", function () { syncLoop(); if (window.DASAudio) DASAudio.pause(document.hidden || !visible); });
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (es) {
          visible = es[es.length - 1].isIntersecting;
          if (window.DASAudio) DASAudio.pause(!visible);
          scene.closest(".das-panel").classList.toggle("offscreen", !visible);
          syncLoop();
        }).observe(scene.closest(".das-panel"));
      } else syncLoop();
    }
  };
})();
