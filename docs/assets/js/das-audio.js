/* Sonification for the DAS panel. Every sound feeds one shared mix: per-event gain, a mix bus that
   scales with the number of active sounds, then a compressor and limiter, so several events merge
   without clipping. Low and infrasonic signals are shifted up into the audible range. */
(function () {
  "use strict";
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, bus, comp, master, noiseBuf = null;
  /* level trims in dB, set from measured RMS so each sound sits at a similar level on its own */
  var TRIM = { airgun: 20, dolphin: 7, trawl: 6, humpback: -3, ship: -3, cable: -4, swell: 11, fence: 9, longboard: 6, manhole: 7, walk: 3, whale: 2, anchor: 2, quake: 0, car: 0, run: 0, construction: -1 };
  var EXCITE = { quake: 1.0, anchor: 0.75, walk: 0.4, run: 0.4, ship: 0.3, whale: 0.15, airgun: 0.4, construction: 0.25 };
  var on = {}, voices = {}, seen = {}, paused = false;

  function setup() {
    if (ctx || !AC) return !!ctx;
    ctx = new AC();
    bus = ctx.createGain();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = 0.7;
    bus.connect(comp); comp.connect(master); master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function now() { return ctx.currentTime; }
  function noise() { var n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.loopStart = Math.random(); return n; }
  function filt(type, f, q) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; return b; }
  function chain(nodes) { for (var i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; }

  /* one voice per event type: its gain is the only thing that touches the mix */
  function voice(type) {
    if (voices[type]) return voices[type];
    var g = ctx.createGain(), tr = ctx.createGain(); g.gain.value = 0; tr.gain.value = Math.pow(10, (TRIM[type] || 0) / 20); g.connect(tr); tr.connect(bus);
    if (EXCITE[type]) {          // harmonics of the low part, so small speakers still carry it
      var ws = ctx.createWaveShaper(), cur = new Float32Array(1024);
      for (var j = 0; j < 1024; j++) { var xx = j / 511.5 - 1; cur[j] = Math.tanh(4 * xx); }
      ws.curve = cur; var pre = ctx.createGain(); pre.gain.value = 3;
      var hp = filt("highpass", 230, 0.7), hp2 = filt("highpass", 230, 0.7), eg = ctx.createGain(); eg.gain.value = EXCITE[type];
      chain([g, filt("lowpass", 200), pre, ws, hp, hp2, eg, tr]);
    }
    var v = { g: g, srcs: [], level: 0 };
    voices[type] = v; remix();
    return v;
  }
  function remix() {
    var n = 0; for (var k in voices) if (voices[k].level > 0) n++;
    bus.gain.setTargetAtTime(1 / Math.sqrt(Math.max(1, n)), now(), 0.08);
  }
  function setLevel(type, lv) {
    var v = voices[type]; if (!v) return;
    if (Math.abs(lv - v.level) < 0.01) return;
    var was = v.level > 0; v.level = lv;
    v.g.gain.setTargetAtTime(lv, now(), 0.12);
    if (was !== lv > 0) remix();
  }
  function kill(type) {
    var v = voices[type]; if (!v) return;
    var t0 = now();
    v.g.gain.setTargetAtTime(0, t0, 0.08);
    v.srcs.forEach(function (n) { try { n.stop(t0 + 0.5); } catch (e) {} });
    setTimeout(function () { v.g.disconnect(); }, 700);
    delete voices[type]; remix();
  }
  /* continuous beds for moving or working sources */
  function bed(type) {
    var v = voice(type); if (v.srcs.length) return v;
    var n, o, lfo, lg, out;
    if (type === "ship") {
      o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = 52;
      var o2 = ctx.createOscillator(); o2.frequency.value = 104;
      n = noise(); var nf = filt("lowpass", 260), ng = ctx.createGain(); ng.gain.value = 0.5;
      var amp = ctx.createGain(); amp.gain.value = 0.5;
      lfo = ctx.createOscillator(); lfo.frequency.value = 6.5; lg = ctx.createGain(); lg.gain.value = 0.3; chain([lfo, lg, amp.gain]);
      var lp = filt("lowpass", 420); chain([o, lp]); o2.connect(lp); chain([n, nf, ng, lp]); chain([lp, amp, v.g]);
      var hn = noise(), hf2 = filt("bandpass", 600, 1.2), hg2 = ctx.createGain(); hg2.gain.value = 0.35; chain([hn, hf2, hg2, amp]); o2.type = "triangle";
      v.srcs = [o, o2, n, lfo, hn];
    } else if (type === "trawl") {
      n = noise(); var tf = filt("bandpass", 320, 0.9), tg = ctx.createGain(); tg.gain.value = 0.6;
      lfo = ctx.createOscillator(); lfo.frequency.value = 1.7; lg = ctx.createGain(); lg.gain.value = 0.3; chain([lfo, lg, tg.gain]);
      chain([n, tf, tg, v.g]); v.srcs = [n, lfo];
    } else if (type === "car" || type === "longboard") {
      n = noise(); var bp = filt("bandpass", type === "car" ? 700 : 380, type === "car" ? 0.6 : 1.4), ga = ctx.createGain(); ga.gain.value = type === "car" ? 0.9 : 0.7;
      chain([n, bp, ga, v.g]); v.srcs = [n];
      if (type === "car") { o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = 38; var cf = filt("lowpass", 160), cg = ctx.createGain(); cg.gain.value = 0.35; chain([o, cf, cg, v.g]); v.srcs.push(o); }
    } else if (type === "construction") {
      o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = 72; var hf = filt("lowpass", 300), hg = ctx.createGain(); hg.gain.value = 0.25;
      chain([o, hf, hg, v.g]); v.srcs = [o];
    } else if (type === "swell") {
      n = noise(); var sf = filt("lowpass", 700), sg = ctx.createGain(); sg.gain.value = 0.2;
      lfo = ctx.createOscillator(); lfo.frequency.value = 0.1; lg = ctx.createGain(); lg.gain.value = 0.2; chain([lfo, lg, sg.gain]);
      chain([n, sf, sg, v.g]); v.srcs = [n, lfo];
    } else if (type === "cable") {
      n = noise(); var kf = filt("bandpass", 1400, 2), kg = ctx.createGain(); kg.gain.value = 0.2;
      lfo = ctx.createOscillator(); lfo.frequency.value = 0.9; lg = ctx.createGain(); lg.gain.value = 0.2; chain([lfo, lg, kg.gain]);
      o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = 220; var og = ctx.createGain(); og.gain.value = 0.15; chain([lfo, og.gain]);
      chain([n, kf, kg, v.g]); chain([o, og, v.g]); v.srcs = [n, lfo, o];
    }
    v.srcs.forEach(function (s) { s.start(); });
    return v;
  }
  /* short one-off sounds, all routed through the event's voice */
  function env(g, t0, a, peak, dec) { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec); }
  function burst(type, f, q, kind, peak, dec, delay) {
    var v = voice(type), t0 = now() + (delay || 0), n = noise(), b = filt(kind, f, q), g = ctx.createGain();
    env(g, t0, 0.004, peak, dec); chain([n, b, g, v.g]); n.start(t0); n.stop(t0 + dec + 0.1);
  }
  function tone(type, f0, f1, peak, dur, wave, delay) {
    var v = voice(type), t0 = now() + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = wave || "sine"; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.15, dur / 4)); g.gain.linearRampToValueAtTime(0, t0 + dur);
    chain([o, g, v.g]); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function clang(type, base, peak) {
    [1, 2.76, 5.4, 8.93].forEach(function (r, i) {
      var v = voice(type), t0 = now(), o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = base * r; env(g, t0, 0.002, peak / (i + 1), 0.9 / (1 + i * 0.5)); chain([o, g, v.g]); o.start(t0); o.stop(t0 + 1.2);
    });
  }
  function thud(type, peak) { tone(type, 120, 45, peak, 0.12); burst(type, 220, 0.8, "lowpass", peak * 0.6, 0.08); burst(type, 650, 1.2, "bandpass", peak * 1.4, 0.05); burst(type, 320, 1, "bandpass", peak * 1.2, 0.07); }

  function cue(ev, kind) {
    var A = Math.min(1.5, ev.cueA || 0.6);
    if (ev.type === "walk") thud("walk", 0.6 * A);
    else if (ev.type === "run") thud("run", 0.75 * A);
    else if (ev.type === "longboard") burst("longboard", 2500, 3, "bandpass", 0.5, 0.03);
    else if (ev.type === "construction") { clang("construction", 310, 0.25); thud("construction", 0.6); }
    else if (ev.type === "manhole") { clang("manhole", 190, 0.4 * A); thud("manhole", 0.6); }
    else if (ev.type === "fence") for (var i = 0; i < 4; i++) burst("fence", 2800 + Math.random() * 1500, 6, "bandpass", 0.5, 0.06, i * 0.05 * Math.random() * 2);
    else if (ev.type === "cable") burst("cable", 900, 2, "bandpass", 0.5, 0.05);
  }

  window.DASAudio = {
    /* called from a click, so the browser lets the audio start */
    toggle: function (type, want) {
      if (!setup()) return false;
      if (ctx.state === "suspended" && !paused) ctx.resume();
      on[type] = want;
      if (!want) kill(type);
      return true;
    },
    debug: function () { return { ctx: ctx, master: master, voices: voices }; },
    pause: function (p) {
      paused = p; if (!ctx) return;
      if (p) ctx.suspend(); else if (Object.keys(on).some(function (k) { return on[k]; })) ctx.resume();
    },
    sync: function (events) {
      if (!ctx) return;
      for (var k in voices) if (!events.some(function (e) { return e.type === k; })) kill(k);
    },
    tick: function (events, t, scale) {
      if (!ctx || paused) return;
      var live = {};
      events.forEach(function (ev) {
        var type = ev.type; live[type] = 1;
        if (!on[type]) { ev.cue = null; return; }
        var tt = t - ev.t0, key = type + ev.t0;
        if (type === "ship") {
          bed("ship"); var near = 1 / (1 + Math.abs(ev.y) * 1.5);
          setLevel("ship", 0.5 * near * Math.min(1, tt / 40 + 0.2));
        } else if (type === "car" || type === "longboard" || type === "construction" || type === "swell" || type === "cable" || type === "trawl") {
          bed(type);
          var lv = type === "swell" ? 0.6 * Math.min(1, tt / 6, (ev.life - tt) / 6) : type === "cable" ? (tt < 7.5 ? 0.6 : 0) : 0.55;
          setLevel(type, Math.max(0, lv));
        } else { voice(type); setLevel(type, 0.8); }
        if (ev.cue) { cue(ev, ev.cue); ev.cue = null; }
        if (type === "fence" && ev.burst && tt < 8 && Math.random() < 0.3) burst("fence", 3000, 4, "bandpass", 0.25, 0.05);
        if (type === "manhole" && tt > 1.2 && tt < 4.6 && Math.random() < 0.5) burst("manhole", 1800, 1.5, "bandpass", 0.18, 0.12);
        var s = seen[key] || (seen[key] = {});
        if (type === "whale") {
          for (var c = 0; c < ev.calls; c++) {
            var at = 0.4 + c * ev.every + ev.d / ev.c;
            if (tt >= at && !s["c" + c]) { s["c" + c] = 1; tone("whale", 280, 205, 0.6, Math.max(0.8, ev.len * 0.8)); }
          }
        } else if (type === "humpback") {
          var rh = ev.d;
          ev.units.forEach(function (un, k) { if (tt >= un.at + rh / ev.c && !s["u" + k]) { s["u" + k] = 1; var f0 = 90 + un.f * 40, f1 = un.up ? f0 * 1.6 : f0 * 0.6; tone("humpback", f0, f1, 0.45, un.len * 1.3, "triangle"); tone("humpback", f0 * 2, f1 * 2, 0.12, un.len * 1.3); } });
        } else if (type === "dolphin") {
          ev.trains.forEach(function (tr, k) {
            if (tt >= tr.at + ev.d / ev.c && !s["t" + k]) { s["t" + k] = 1; var gap = Math.max(0.008, tr.gap * 3); for (var c2 = 0; c2 < tr.n; c2++) burst("dolphin", 4500, 1.5, "bandpass", 0.5, 0.004, c2 * gap); if (Math.random() < 0.5) tone("dolphin", 5000, 9000, 0.06, 0.5); }
          });
        } else if (type === "airgun") {
          for (var sh = 0; sh < ev.shots; sh++) { var at2 = 0.4 + sh * ev.every; if (tt >= at2 && !s["g" + sh]) { s["g" + sh] = 1; burst("airgun", 160, 0.7, "lowpass", 0.8, 0.6); burst("airgun", 400, 0.8, "bandpass", 0.7, 0.35); burst("airgun", 900, 1, "bandpass", 0.3, 0.15); [0.35, 0.7, 1.05].forEach(function (dl, m) { burst("airgun", 200, 0.7, "lowpass", 0.4 / (m + 1), 0.4, dl); }); } }
        } else if (type === "anchor") {
          if (tt < ev.fall && Math.random() < 0.6) burst("anchor", 2200 + Math.random() * 1800, 5, "bandpass", 0.3, 0.05);
          var ti = ev.fall + ev.h / ev.c;
          if (tt >= ti && !s.i) { s.i = 1; burst("anchor", 180, 0.8, "lowpass", 1.0, 1.2); tone("anchor", 90, 40, 0.7, 1.1); clang("anchor", 140, 0.35); burst("anchor", 420, 1, "bandpass", 0.8, 0.6); }
          if (tt >= ti + 1.3 && !s.j) { s.j = 1; burst("anchor", 260, 0.8, "lowpass", 0.4, 0.8); }
        } else if (type === "quake") {
          var rmin = Math.sqrt((ev.xe - 12) * (ev.xe - 12) + ev.yo * ev.yo), tS = 0.6 + rmin / ev.vs - rmin / ev.vp;
          if (tt >= 0.6 && !s.p) { s.p = 1; burst("quake", 140, 0.7, "lowpass", 0.6, 1.6); tone("quake", 70, 45, 0.4, 1.5); burst("quake", 420, 0.9, "bandpass", 0.5, 1.4); }
          if (tt >= tS && !s.s) { s.s = 1; burst("quake", 110, 0.7, "lowpass", 1.0, 4); tone("quake", 50, 32, 0.7, 4); burst("quake", 300, 0.8, "bandpass", 0.9, 3.5); for (var cr = 0; cr < 10; cr++) burst("quake", 900 + Math.random() * 900, 3, "bandpass", 0.35, 0.05, Math.random() * 2.5); }
        }
      });
      for (var k in voices) if (!live[k]) kill(k);
    }
  };
})();
