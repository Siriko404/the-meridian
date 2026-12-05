/* AUDIO — Procedural Web Audio API Foley for ONE LAST MERCY.
 * Zero external files, zero CDN, lazy unlock on first gesture, 1-tap mute toggle
 * persisted in localStorage.mercy_mute, 100% fail-safe silent in headless Chromium. */
(function (global) {
  "use strict";

  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let muted = false;
  let listenersBound = false;

  try {
    muted = localStorage.getItem("mercy_mute") === "1";
  } catch (_) {
    muted = false;
  }

  function makeNoise(ac) {
    const len = Math.floor(ac.sampleRate * 1.4);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    let s = 0x9e3779b9;
    for (let i = 0; i < len; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      data[i] = (s / 2147483648) - 1;
    }
    return buf;
  }

  function makeSoftClipCurve(k) {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(k * x);
    }
    return curve;
  }

  function unlock() {
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return false;
      if (!ctx) {
        ctx = new AC();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -6;
        limiter.knee.value = 6;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.08;
        master = ctx.createGain();
        master.gain.value = muted ? 0.0001 : 0.72;
        master.connect(limiter);
        limiter.connect(ctx.destination);
        noiseBuf = makeNoise(ctx);
      }
      if (ctx.state === "suspended") {
        const p = ctx.resume();
        if (p && p.catch) p.catch(() => {});
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function bindUnlock() {
    if (listenersBound || typeof window === "undefined") return;
    listenersBound = true;
    const go = () => { unlock(); };
    try {
      window.addEventListener("pointerdown", go, { capture: true, passive: true });
      window.addEventListener("keydown", go, { capture: true, passive: true });
    } catch (_) {}
  }
  bindUnlock();

  function ready() {
    return !muted && ctx && master && ctx.state === "running";
  }

  function isMuted() { return muted; }

  function setMuted(flag) {
    muted = !!flag;
    try { localStorage.setItem("mercy_mute", muted ? "1" : "0"); } catch (_) {}
    try {
      if (ctx && master) {
        master.gain.setTargetAtTime(muted ? 0.0001 : 0.72, ctx.currentTime, 0.015);
      }
    } catch (_) {}
    try {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("mercy:mutechange", { detail: { muted } }));
      }
    } catch (_) {}
    return muted;
  }

  function toggleMute() {
    unlock();
    return setMuted(!muted);
  }

  function click(pitchScale) {
    try {
      if (!ready()) return;
      const ps = pitchScale || 1.0;
      const t = ctx.currentTime;
      // Crisp bone transient
      const ns = ctx.createBufferSource();
      ns.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 2400 * ps; bp.Q.value = 3.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.15, t + 0.002);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
      ns.connect(bp); bp.connect(ng); ng.connect(master);
      ns.start(t); ns.stop(t + 0.04);

      // Woody bone body
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(420 * ps, t);
      osc.frequency.exponentialRampToValueAtTime(165 * ps, t + 0.028);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.linearRampToValueAtTime(0.11, t + 0.002);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      osc.connect(og); og.connect(master);
      osc.start(t); osc.stop(t + 0.045);
    } catch (_) {}
  }

  function block() {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(170, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.065);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.10, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + 0.09);
    } catch (_) {}
  }

  function drawer(opening) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const dur = opening ? 0.19 : 0.15;
      const ns = ctx.createBufferSource();
      ns.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.Q.value = 1.8;
      bp.frequency.setValueAtTime(opening ? 320 : 1050, t);
      bp.frequency.exponentialRampToValueAtTime(opening ? 1250 : 260, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      ns.connect(bp); bp.connect(g); g.connect(master);
      ns.start(t); ns.stop(t + dur + 0.02);
    } catch (_) {}
  }

  function cylinderTick(i) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const idx = i || 0;
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(1650 + (idx % 3) * 110, t);
      osc.frequency.exponentialRampToValueAtTime(620, t + 0.016);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass"; hp.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.10, t + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
      osc.connect(hp); hp.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + 0.035);
    } catch (_) {}
  }

  function cylinderLock() {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const o1 = ctx.createOscillator();
      o1.type = "triangle";
      o1.frequency.setValueAtTime(520, t);
      o1.frequency.exponentialRampToValueAtTime(180, t + 0.028);
      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.0001, t);
      g1.gain.linearRampToValueAtTime(0.16, t + 0.002);
      g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      o1.connect(g1); g1.connect(master);
      o1.start(t); o1.stop(t + 0.04);

      const o2 = ctx.createOscillator();
      o2.type = "sine";
      o2.frequency.setValueAtTime(1180, t + 0.026);
      o2.frequency.exponentialRampToValueAtTime(840, t + 0.08);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, t + 0.026);
      g2.gain.linearRampToValueAtTime(0.13, t + 0.028);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      o2.connect(g2); g2.connect(master);
      o2.start(t + 0.026); o2.stop(t + 0.10);
    } catch (_) {}
  }

  function blankClick() {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const ns = ctx.createBufferSource();
      ns.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 3400; bp.Q.value = 4.5;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.26, t + 0.001);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
      ns.connect(bp); bp.connect(ng); ng.connect(master);
      ns.start(t); ns.stop(t + 0.04);

      [980, 1475].forEach((hz) => {
        const osc = ctx.createOscillator();
        osc.type = "triangle"; osc.frequency.value = hz;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
        osc.connect(g); g.connect(master);
        osc.start(t); osc.stop(t + 0.09);
      });
    } catch (_) {}
  }

  function liveBang(heavy) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      // Sub-bass punch
      const sub = ctx.createOscillator();
      sub.type = "sine";
      sub.frequency.setValueAtTime(145, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.19);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, t);
      sg.gain.linearRampToValueAtTime(heavy ? 0.56 : 0.46, t + 0.002);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      sub.connect(sg); sg.connect(master);
      sub.start(t); sub.stop(t + 0.31);

      // Saturated muzzle crack
      const ns = ctx.createBufferSource();
      ns.buffer = noiseBuf;
      const sh = ctx.createWaveShaper();
      sh.curve = makeSoftClipCurve(2.8);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.Q.value = 1.2;
      lp.frequency.setValueAtTime(4800, t);
      lp.frequency.exponentialRampToValueAtTime(420, t + 0.24);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(heavy ? 0.42 : 0.34, t + 0.002);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      ns.connect(sh); sh.connect(lp); lp.connect(ng); ng.connect(master);
      ns.start(t); ns.stop(t + 0.35);

      // Dark stone hall tail
      const tail = ctx.createBufferSource();
      tail.buffer = noiseBuf;
      const tlp = ctx.createBiquadFilter();
      tlp.type = "lowpass";
      tlp.frequency.setValueAtTime(720, t);
      tlp.frequency.exponentialRampToValueAtTime(180, t + 0.52);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.0001, t);
      tg.gain.linearRampToValueAtTime(0.15, t + 0.018);
      tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      tail.connect(tlp); tlp.connect(tg); tg.connect(master);
      tail.start(t, 0.25); tail.stop(t + 0.58);
    } catch (_) {}
  }

  function graceShatter(count) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const freqs = [1568, 2093, 2637, 3322];
      freqs.forEach((hz, idx) => {
        const st = t + idx * 0.014;
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(hz, st);
        osc.frequency.exponentialRampToValueAtTime(hz - 45, st + 0.26);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.07, st + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.32);
        osc.connect(g); g.connect(master);
        osc.start(st); osc.stop(st + 0.35);
      });
      if ((count || 1) >= 2) {
        const osc2 = ctx.createOscillator();
        osc2.type = "sine";
        osc2.frequency.setValueAtTime(1396, t + 0.065);
        osc2.frequency.exponentialRampToValueAtTime(1240, t + 0.34);
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.0001, t + 0.065);
        g2.gain.linearRampToValueAtTime(0.08, t + 0.07);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
        osc2.connect(g2); g2.connect(master);
        osc2.start(t + 0.065); osc2.stop(t + 0.38);
      }
    } catch (_) {}
  }

  function relicShimmer(kind) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const notes = kind === "PASSPORT" ? [440, 659.25, 880]
        : (kind === "POISON" || kind === "SHAKEDOWN") ? [311.13, 329.63, 622.25]
        : [392.0, 523.25, 783.99];
      notes.forEach((hz, idx) => {
        const st = t + idx * 0.042;
        const osc = ctx.createOscillator();
        osc.type = "sine"; osc.frequency.value = hz;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.075, st + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.36);
        osc.connect(g); g.connect(master);
        osc.start(st); osc.stop(st + 0.39);
      });
    } catch (_) {}
  }

  function riteGong() {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1400, t);
      lp.frequency.exponentialRampToValueAtTime(320, t + 1.5);
      lp.connect(master);
      [[73.42, 0.28, 1.6], [146.83, 0.16, 1.2], [177.0, 0.10, 0.9], [276.1, 0.06, 0.65]].forEach(([hz, pk, dec]) => {
        const osc = ctx.createOscillator();
        osc.type = "sine"; osc.frequency.value = hz;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(pk, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
        osc.connect(g); g.connect(lp);
        osc.start(t); osc.stop(t + dec + 0.05);
      });
    } catch (_) {}
  }

  function tutorialReward(isFinal) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const seq = isFinal ? [523.25, 783.99, 1046.5] : [523.25, 783.99];
      seq.forEach((hz, idx) => {
        const st = t + idx * 0.075;
        const osc = ctx.createOscillator();
        osc.type = "sine"; osc.frequency.value = hz;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.11, st + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, st + (isFinal ? 0.42 : 0.26));
        osc.connect(g); g.connect(master);
        osc.start(st); osc.stop(st + 0.46);
      });
    } catch (_) {}
  }

  const AUDIO = {
    unlock, isMuted, setMuted, toggleMute,
    click, block, drawer, cylinderTick, cylinderLock,
    blankClick, liveBang, graceShatter, relicShimmer, riteGong, tutorialReward,
  };
  global.AUDIO = AUDIO;
  if (typeof module !== "undefined" && module.exports) module.exports = AUDIO;
})(typeof window !== "undefined" ? window : globalThis);
