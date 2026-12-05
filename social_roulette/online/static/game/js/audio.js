/* AUDIO — Dark Macabre Procedural Web Audio DSP for ONE LAST MERCY.
 * Zero external files, zero CDN, zero arcade chimes/arpeggios/bleeps.
 * Cold cast iron, heavy timber, dry bone, damp stone vault, distant cathedral knell.
 * Lazy unlock on first gesture, 1-tap mute persisted in localStorage.mercy_mute,
 * 100% fail-safe silent in headless Chromium and Node. */
(function (global) {
  "use strict";

  let ctx = null;
  let master = null;
  let preBus = null;
  let wetBus = null;
  let whiteBuf = null;
  let pinkBuf = null;
  let clipCurve = null;
  let muted = false;
  let listenersBound = false;
  let unlockHandler = null;
  let lastResumePromise = null;

  const MASTER_GAIN = 0.76;
  const GAIN_FLOOR = 0.0001;
  const TICK_JITTER = [0, -140, 90, -70, 115, -105];

  try {
    muted = localStorage.getItem("mercy_mute") === "1";
  } catch (_) {
    muted = false;
  }

  function num(v, fallback) {
    const x = Number(v);
    return Number.isFinite(x) ? x : fallback;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function clampFreq(hz) {
    const sr = (ctx && ctx.sampleRate) ? ctx.sampleRate : 44100;
    const maxHz = Math.min(7200, sr * 0.44);
    return clamp(num(hz, 200), 20, maxHz);
  }

  function clampOffset(buf, off) {
    const dur = (buf && Number.isFinite(buf.duration)) ? buf.duration : 0;
    return clamp(num(off, 0), 0, Math.max(0, dur - 0.05));
  }

  function makeWhiteNoise(ac, seconds) {
    const len = Math.max(1, Math.floor(ac.sampleRate * seconds));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    let s = 0x9e3779b9;
    for (let i = 0; i < len; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      data[i] = (s / 2147483648) - 1;
    }
    return buf;
  }

  function makePinkNoise(ac, seconds) {
    const len = Math.max(1, Math.floor(ac.sampleRate * seconds));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    let s = 0x6a09e667;
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let peak = 0.001;
    for (let i = 0; i < len; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const w = (s / 2147483648) - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      const y = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
      b6 = w * 0.115926;
      data[i] = y;
      const a = y < 0 ? -y : y;
      if (a > peak) peak = a;
    }
    const inv = 1 / peak;
    for (let i = 0; i < len; i++) data[i] *= inv;
    return buf;
  }

  function makeVaultIR(ac, seconds) {
    const sr = ac.sampleRate;
    const len = Math.max(1, Math.floor(sr * seconds));
    const buf = ac.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let s = 0xbb67ae85;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const w = (s / 2147483648) - 1;
      lp += 0.18 * (w - lp);
      const env = Math.exp(-(i / sr) * 5.8);
      data[i] = lp * env * 0.45;
    }
    const taps = [[0.017, 0.35], [0.034, 0.22], [0.059, 0.14]];
    for (let k = 0; k < taps.length; k++) {
      const idx = Math.floor(taps[k][0] * sr);
      if (idx >= 0 && idx < len) data[idx] += taps[k][1];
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

  function unbindUnlock() {
    if (!listenersBound || !unlockHandler || typeof window === "undefined") return;
    listenersBound = false;
    try {
      window.removeEventListener("pointerdown", unlockHandler, { capture: true });
      window.removeEventListener("keydown", unlockHandler, { capture: true });
    } catch (_) {}
  }

  function resetGraph() {
    ctx = null;
    master = null;
    preBus = null;
    wetBus = null;
    whiteBuf = null;
    pinkBuf = null;
    clipCurve = null;
    lastResumePromise = null;
  }

  function unlock() {
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return false;
      if (!ctx) {
        const ac = new AC();
        if (!ac || !ac.sampleRate || ac.sampleRate < 8000) {
          try { if (ac && ac.close) ac.close(); } catch (_) {}
          return false;
        }
        try {
          const lp = ac.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.value = Math.min(7200, ac.sampleRate * 0.44);
          lp.Q.value = 0.7;

          const m = ac.createGain();
          m.gain.value = muted ? 0 : MASTER_GAIN;

          const pBus = ac.createGain();
          pBus.gain.value = 1.0;

          let lastStage = lp;
          try {
            const limiter = ac.createDynamicsCompressor();
            limiter.threshold.value = -8;
            limiter.knee.value = 6;
            limiter.ratio.value = 12;
            limiter.attack.value = 0.002;
            limiter.release.value = 0.09;
            lp.connect(limiter);
            lastStage = limiter;
          } catch (_) {}

          pBus.connect(lp);
          lastStage.connect(m);
          m.connect(ac.destination);

          const wBuf = makeWhiteNoise(ac, 1.0);
          const pBuf = makePinkNoise(ac, 1.0);
          const curve = makeSoftClipCurve(3.2);

          let wBus = pBus;
          try {
            if (typeof ac.createConvolver === "function") {
              const conv = ac.createConvolver();
              conv.buffer = makeVaultIR(ac, 0.50);
              const wGain = ac.createGain();
              wGain.gain.value = 0.22;
              conv.connect(wGain);
              wGain.connect(pBus);
              wBus = conv;
            }
          } catch (_) {
            wBus = pBus;
          }

          ctx = ac;
          master = m;
          preBus = pBus;
          wetBus = wBus;
          whiteBuf = wBuf;
          pinkBuf = pBuf;
          clipCurve = curve;
        } catch (_) {
          try { if (ac && ac.close) ac.close(); } catch (__) {}
          resetGraph();
          return false;
        }
      }
      if (ctx.state === "running") {
        unbindUnlock();
      } else if (ctx.state === "suspended") {
        const p = ctx.resume();
        if (p && typeof p.then === "function") {
          lastResumePromise = p;
          p.then(() => {
            if (ctx && ctx.state === "running") unbindUnlock();
          }).catch(() => {});
        }
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function bindUnlock() {
    if (listenersBound || typeof window === "undefined") return;
    listenersBound = true;
    unlockHandler = () => { unlock(); };
    try {
      window.addEventListener("pointerdown", unlockHandler, { capture: true, passive: true });
      window.addEventListener("keydown", unlockHandler, { capture: true, passive: true });
    } catch (_) {}
  }
  bindUnlock();

  function ready() {
    return !muted && !!ctx && !!master && !!preBus && !!whiteBuf && !!pinkBuf && ctx.state === "running";
  }

  function isMuted() { return muted; }

  function setMuted(flag) {
    muted = !!flag;
    try { localStorage.setItem("mercy_mute", muted ? "1" : "0"); } catch (_) {}
    try {
      if (ctx && master) {
        const t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        if (muted) {
          const cur = Math.max(GAIN_FLOOR, num(master.gain.value, MASTER_GAIN));
          master.gain.setValueAtTime(cur, t);
          master.gain.exponentialRampToValueAtTime(GAIN_FLOOR, t + 0.015);
          master.gain.setValueAtTime(0, t + 0.02);
        } else {
          master.gain.setValueAtTime(GAIN_FLOOR, t);
          master.gain.linearRampToValueAtTime(MASTER_GAIN, t + 0.004);
        }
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
    const nowMuted = setMuted(!muted);
    if (!nowMuted) {
      if (ready()) {
        click(0.92);
      } else if (lastResumePromise && typeof lastResumePromise.then === "function") {
        lastResumePromise.then(() => {
          if (!muted && ready()) click(0.92);
        }).catch(() => {});
      }
    }
    return nowMuted;
  }

  /* ---- Shared Leak-Free DSP Primitives ---- */
  function noiseHit(startTime, opts) {
    const t = Math.max(ctx.currentTime, num(startTime, ctx.currentTime));
    const buf = opts.buf || whiteBuf;
    const attack = Math.max(0.0005, num(opts.attack, 0.002));
    const decay = Math.max(attack + 0.004, num(opts.decay, 0.03));
    const peak = Math.max(GAIN_FLOOR * 2, num(opts.gain, 0.12));
    const atkEnd = t + attack;
    const endTime = t + decay;
    const stopTime = endTime + 0.025;
    const off = clampOffset(buf, opts.offset || 0);

    const src = ctx.createBufferSource();
    src.buffer = buf;
    if (stopTime - t > (buf.duration - off)) src.loop = true;

    let node = src;
    if (opts.saturate && clipCurve && typeof ctx.createWaveShaper === "function") {
      try {
        const sh = ctx.createWaveShaper();
        sh.curve = clipCurve;
        node.connect(sh);
        node = sh;
      } catch (_) {}
    }

    const flt = ctx.createBiquadFilter();
    flt.type = opts.filterType || "bandpass";
    flt.Q.value = clamp(num(opts.Q, 1.5), 0.1, 6.0);
    const f0 = clampFreq(opts.freq || 1000);
    flt.frequency.setValueAtTime(f0, t);
    if (opts.freqEnd != null) {
      flt.frequency.exponentialRampToValueAtTime(clampFreq(opts.freqEnd), endTime);
    }

    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(GAIN_FLOOR, t);
    outGain.gain.linearRampToValueAtTime(peak, atkEnd);
    outGain.gain.exponentialRampToValueAtTime(GAIN_FLOOR, endTime);

    node.connect(flt);
    flt.connect(outGain);
    outGain.connect(preBus);

    let wetSend = null;
    const wetAmt = clamp(num(opts.wet, 0), 0, 1);
    if (wetAmt > 0 && wetBus && wetBus !== preBus) {
      wetSend = ctx.createGain();
      wetSend.gain.value = wetAmt;
      outGain.connect(wetSend);
      wetSend.connect(wetBus);
    }

    src.onended = () => {
      try {
        outGain.disconnect();
        if (wetSend) wetSend.disconnect();
      } catch (_) {}
    };
    src.start(t, off);
    src.stop(stopTime);
  }

  function dampedTone(startTime, opts) {
    const t = Math.max(ctx.currentTime, num(startTime, ctx.currentTime));
    const attack = Math.max(0.001, num(opts.attack, 0.004));
    const decay = Math.max(attack + 0.008, num(opts.decay, 0.15));
    const peak = Math.max(GAIN_FLOOR * 2, num(opts.gain, 0.10));
    const atkEnd = t + attack;
    const endTime = t + decay;
    const stopTime = endTime + 0.03;

    const osc = ctx.createOscillator();
    osc.type = opts.type || "sine";
    const f0 = clampFreq(opts.freq || 60);
    osc.frequency.setValueAtTime(f0, t);
    if (opts.freqEnd != null) {
      osc.frequency.exponentialRampToValueAtTime(clampFreq(opts.freqEnd), endTime);
    }

    let node = osc;
    if (opts.lpFreq != null) {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.Q.value = 0.8;
      lp.frequency.setValueAtTime(clampFreq(opts.lpFreq), t);
      if (opts.lpEnd != null) {
        lp.frequency.exponentialRampToValueAtTime(clampFreq(opts.lpEnd), endTime);
      }
      node.connect(lp);
      node = lp;
    }

    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(GAIN_FLOOR, t);
    outGain.gain.linearRampToValueAtTime(peak, atkEnd);
    outGain.gain.exponentialRampToValueAtTime(GAIN_FLOOR, endTime);

    node.connect(outGain);
    outGain.connect(preBus);

    let wetSend = null;
    const wetAmt = clamp(num(opts.wet, 0), 0, 1);
    if (wetAmt > 0 && wetBus && wetBus !== preBus) {
      wetSend = ctx.createGain();
      wetSend.gain.value = wetAmt;
      outGain.connect(wetSend);
      wetSend.connect(wetBus);
    }

    osc.onended = () => {
      try {
        outGain.disconnect();
        if (wetSend) wetSend.disconnect();
      } catch (_) {}
    };
    osc.start(t);
    osc.stop(stopTime);
  }

  function metallicResonance(startTime, freqs, opts) {
    const q = clamp(num(opts.Q, 5.2), 0.5, 6.0);
    const baseGain = num(opts.gain, 0.12);
    const decay = num(opts.decay, 0.024);
    const wet = num(opts.wet, 0.12);
    const scale = freqs.length > 0 ? (1 / Math.sqrt(freqs.length)) : 1;
    for (let i = 0; i < freqs.length; i++) {
      noiseHit(startTime, {
        buf: whiteBuf,
        offset: (i * 0.11) % 0.7,
        filterType: "bandpass",
        freq: freqs[i],
        Q: q,
        attack: 0.001,
        decay: decay * (1 - i * 0.12),
        gain: baseGain * scale,
        wet: wet,
      });
    }
  }

  /* ---- Exported Dark Macabre Foley & SFX Routines ---- */

  // UI click / iron latch / bolt tick
  function click(pitchScale) {
    try {
      if (!ready()) return;
      const ps = clamp(num(pitchScale, 1.0), 0.75, 1.25);
      const t = ctx.currentTime;
      noiseHit(t, {
        buf: whiteBuf, offset: 0.03, filterType: "bandpass",
        freq: 2100 * ps, Q: 4.8, attack: 0.0015, decay: 0.018, gain: 0.14, wet: 0.06,
      });
      noiseHit(t, {
        buf: whiteBuf, offset: 0.17, filterType: "bandpass",
        freq: 1180 * ps, Q: 5.0, attack: 0.001, decay: 0.022, gain: 0.08, wet: 0.08,
      });
      noiseHit(t, {
        buf: pinkBuf, offset: 0.05, filterType: "lowpass",
        freq: 280 * ps, Q: 1.1, attack: 0.0015, decay: 0.018, gain: 0.12, wet: 0,
      });
    } catch (_) {}
  }

  // Locked / gated action refusal — dead timber/iron thud
  function block() {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      noiseHit(t, {
        buf: pinkBuf, offset: 0.11, filterType: "lowpass",
        freq: 190, Q: 1.4, attack: 0.003, decay: 0.055, gain: 0.17, wet: 0.08,
      });
      dampedTone(t, {
        type: "sine", freq: 88, freqEnd: 54,
        attack: 0.003, decay: 0.048, gain: 0.11, wet: 0,
      });
    } catch (_) {}
  }

  // Stone / iron tray slide
  function drawer(opening) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const isOpen = !!opening;
      const dur = isOpen ? 0.19 : 0.15;
      noiseHit(t, {
        buf: pinkBuf, offset: isOpen ? 0.04 : 0.31, filterType: "bandpass",
        freq: isOpen ? 220 : 720, freqEnd: isOpen ? 760 : 180, Q: 2.0,
        attack: 0.03, decay: dur, gain: 0.11, wet: 0.12,
      });
      noiseHit(t, {
        buf: whiteBuf, offset: 0.22, filterType: "bandpass",
        freq: 1850, Q: 5.0, attack: 0.02, decay: dur * 0.85, gain: 0.026, wet: 0.05,
      });
      noiseHit(t + dur - 0.025, {
        buf: whiteBuf, offset: 0.41, filterType: "bandpass",
        freq: 1500, Q: 4.8, attack: 0.001, decay: 0.016, gain: 0.05, wet: 0.06,
      });
    } catch (_) {}
  }

  // Cold slide ratchet / steel detent (non-monotonic jitter, zero square waves)
  function cylinderTick(i) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const idx = Math.abs(num(i, 0) | 0) % TICK_JITTER.length;
      const jit = TICK_JITTER[idx];
      noiseHit(t, {
        buf: whiteBuf, offset: (idx * 0.13) % 0.7, filterType: "bandpass",
        freq: 2400 + jit, Q: 4.4, attack: 0.001, decay: 0.013, gain: 0.15, wet: 0.08,
      });
      noiseHit(t, {
        buf: whiteBuf, offset: (idx * 0.19 + 0.07) % 0.7, filterType: "bandpass",
        freq: 3800 - jit, Q: 3.9, attack: 0.001, decay: 0.009, gain: 0.07, wet: 0.04,
      });
      noiseHit(t, {
        buf: pinkBuf, offset: 0.08, filterType: "bandpass",
        freq: 340, Q: 2.2, attack: 0.001, decay: 0.015, gain: 0.09, wet: 0,
      });
    } catch (_) {}
  }

  // Heavy steel cylinder lock + cold slide ratchet
  function cylinderLock() {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      noiseHit(t, {
        buf: pinkBuf, offset: 0.02, filterType: "lowpass",
        freq: 310, Q: 1.3, attack: 0.002, decay: 0.042, gain: 0.25, wet: 0.18,
      });
      dampedTone(t, {
        type: "sine", freq: 126, freqEnd: 60,
        attack: 0.002, decay: 0.038, gain: 0.20, wet: 0.08,
      });
      metallicResonance(t + 0.024, [1850, 2950], {
        Q: 5.8, gain: 0.16, decay: 0.026, wet: 0.18,
      });
      noiseHit(t + 0.048, {
        buf: whiteBuf, offset: 0.37, filterType: "bandpass",
        freq: 1900, Q: 5.0, attack: 0.001, decay: 0.014, gain: 0.06, wet: 0.10,
      });
    } catch (_) {}
  }

  // Dead-dry mechanical hammer click on Blank
  function blankClick() {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      noiseHit(t, {
        buf: whiteBuf, offset: 0.05, filterType: "bandpass",
        freq: 3400, Q: 5.8, attack: 0.0008, decay: 0.014, gain: 0.30, wet: 0.14,
      });
      noiseHit(t, {
        buf: whiteBuf, offset: 0.29, filterType: "bandpass",
        freq: 4200, Q: 5.4, attack: 0.0008, decay: 0.010, gain: 0.12, wet: 0.08,
      });
      noiseHit(t + 0.004, {
        buf: pinkBuf, offset: 0.15, filterType: "bandpass",
        freq: 235, Q: 4.5, attack: 0.0015, decay: 0.040, gain: 0.20, wet: 0.16,
      });
      dampedTone(t + 0.004, {
        type: "sine", freq: 168, freqEnd: 108,
        attack: 0.0015, decay: 0.030, gain: 0.11, wet: 0.06,
      });
    } catch (_) {}
  }

  // Heavy muffled visceral low-end gunshot impulse + eerie cold silence tail
  function liveBang(heavy) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const isHeavy = !!heavy;
      // Sub-bass chest thump (45-90 Hz)
      dampedTone(t, {
        type: "sine",
        freq: isHeavy ? 88 : 90,
        freqEnd: isHeavy ? 42 : 46,
        attack: 0.0015,
        decay: isHeavy ? 0.34 : 0.29,
        gain: isHeavy ? 0.60 : 0.48,
        wet: 0.08,
      });
      // Muffled visceral low-passed powder crack
      noiseHit(t, {
        buf: whiteBuf, offset: 0.01, saturate: true, filterType: "lowpass",
        freq: isHeavy ? 2400 : 2700, freqEnd: isHeavy ? 200 : 250, Q: 1.15,
        attack: 0.0015, decay: isHeavy ? 0.32 : 0.27, gain: isHeavy ? 0.44 : 0.36, wet: 0.28,
      });
      // Eerie cold vault silence tail
      noiseHit(t, {
        buf: pinkBuf, offset: 0.14, filterType: "lowpass",
        freq: 460, freqEnd: 105, Q: 0.85,
        attack: 0.022, decay: isHeavy ? 0.88 : 0.74, gain: isHeavy ? 0.20 : 0.16, wet: 0.55,
      });
    } catch (_) {}
  }

  // Dry bone fracture + distant ominous iron undertone
  function graceShatter(count) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const c = Math.max(1, num(count, 1) | 0);
      const bursts = c >= 2 ? 4 : 3;
      const offs = [0, 0.017, 0.039, 0.068];
      const freqs = [2450, 3250, 1900, 3850];
      for (let k = 0; k < bursts; k++) {
        noiseHit(t + offs[k], {
          buf: whiteBuf, offset: 0.09 + k * 0.17, filterType: "bandpass",
          freq: freqs[k], Q: 4.8, attack: 0.001, decay: 0.018 + k * 0.003, gain: 0.13, wet: 0.22,
        });
      }
      const ironDec = c >= 2 ? 0.72 : 0.52;
      dampedTone(t, {
        type: "sine", freq: 92.5, lpFreq: 400, lpEnd: 160,
        attack: 0.006, decay: ironDec, gain: 0.11, wet: 0.36,
      });
      dampedTone(t, {
        type: "sine", freq: 131.8, lpFreq: 400, lpEnd: 160,
        attack: 0.006, decay: ironDec * 0.88, gain: 0.085, wet: 0.36,
      });
      if (c >= 2) {
        dampedTone(t, {
          type: "sine", freq: 46.0,
          attack: 0.025, decay: 0.78, gain: 0.15, wet: 0.10,
        });
      }
    } catch (_) {}
  }

  // Muted iron seal stamp / dark inharmonic relic cast (zero arpeggios, zero fifths)
  function relicShimmer(kind) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const k = String(kind || "").toUpperCase();
      // Heavy muted iron/wax stamp base
      noiseHit(t, {
        buf: pinkBuf, offset: 0.06, filterType: "lowpass",
        freq: 230, Q: 1.3, attack: 0.003, decay: 0.055, gain: 0.22, wet: 0.22,
      });
      if (k === "POISON" || k === "SHAKEDOWN" || k === "TOLL" || k === "VENOM") {
        const partials = [[55.0, 0.10, 0.56], [77.78, 0.09, 0.50], [113.5, 0.06, 0.42]];
        for (let i = 0; i < partials.length; i++) {
          dampedTone(t, {
            type: "sine", freq: partials[i][0], lpFreq: 320, lpEnd: 130,
            attack: 0.012, decay: partials[i][2], gain: partials[i][1], wet: 0.34,
          });
        }
      } else if (k === "PASSPORT" || k === "CHALICE" || k === "TERMS" || k === "OATH") {
        // Dark inharmonic iron/stone resonance (non-diatonic 1.455 ratio, no fifth)
        dampedTone(t, {
          type: "sine", freq: 56.0, lpFreq: 240, lpEnd: 110,
          attack: 0.014, decay: 0.40, gain: 0.08, wet: 0.30,
        });
        dampedTone(t, {
          type: "sine", freq: 81.5, lpFreq: 240, lpEnd: 110,
          attack: 0.014, decay: 0.36, gain: 0.065, wet: 0.30,
        });
      } else {
        // Mechanical / Divination: GEIGER, OMEN, MAGNET, PURGE, default
        metallicResonance(t + 0.01, [1680, 2540], {
          Q: 5.4, gain: 0.09, decay: 0.022, wet: 0.15,
        });
        dampedTone(t, {
          type: "sine", freq: 62.0, lpFreq: 290, lpEnd: 120,
          attack: 0.012, decay: 0.42, gain: 0.08, wet: 0.28,
        });
        dampedTone(t, {
          type: "sine", freq: 91.5, lpFreq: 290, lpEnd: 120,
          attack: 0.012, decay: 0.36, gain: 0.06, wet: 0.28,
        });
      }
    } catch (_) {}
  }

  // Distant ominous iron church knell + slow sub-bass dread drone (38-55 Hz)
  function riteGong() {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      // Heavy felt/iron clapper impact
      noiseHit(t, {
        buf: pinkBuf, offset: 0.03, filterType: "bandpass",
        freq: 250, Q: 1.5, attack: 0.005, decay: 0.070, gain: 0.22, wet: 0.30,
      });
      noiseHit(t, {
        buf: whiteBuf, offset: 0.19, filterType: "bandpass",
        freq: 1120, Q: 5.5, attack: 0.003, decay: 0.036, gain: 0.07, wet: 0.32,
      });
      // Stretched inharmonic cast-iron church bell partials (zero equal-tempered triads)
      const partials = [
        [53.0, 0.20, 2.50],
        [108.4, 0.16, 2.00],
        [109.2, 0.06, 1.85],
        [131.7, 0.11, 1.60],
        [179.4, 0.07, 1.15],
        [248.7, 0.04, 0.80],
      ];
      for (let i = 0; i < partials.length; i++) {
        dampedTone(t, {
          type: "sine",
          freq: partials[i][0],
          lpFreq: 780,
          lpEnd: 160,
          attack: 0.008,
          decay: partials[i][2],
          gain: partials[i][1],
          wet: 0.48,
        });
      }
      // Slow sub-bass dread drone (41.2 + 43.1 Hz -> 1.9 Hz oppressive throb)
      dampedTone(t, {
        type: "sine", freq: 41.2,
        attack: 0.16, decay: 2.60, gain: 0.13, wet: 0.12,
      });
      dampedTone(t, {
        type: "sine", freq: 43.1,
        attack: 0.16, decay: 2.60, gain: 0.13, wet: 0.12,
      });
    } catch (_) {}
  }

  // Cold solemn confirmation (zero ascending intervals, zero major chimes/fifths)
  function tutorialReward(isFinal) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      if (!isFinal) {
        noiseHit(t, {
          buf: whiteBuf, offset: 0.12, filterType: "bandpass",
          freq: 1800, Q: 4.2, attack: 0.001, decay: 0.018, gain: 0.12, wet: 0.10,
        });
        noiseHit(t, {
          buf: pinkBuf, offset: 0.21, filterType: "lowpass",
          freq: 180, Q: 1.2, attack: 0.003, decay: 0.065, gain: 0.14, wet: 0.10,
        });
        dampedTone(t, {
          type: "sine", freq: 58, freqEnd: 46,
          attack: 0.004, decay: 0.11, gain: 0.09, wet: 0.08,
        });
      } else {
        noiseHit(t, {
          buf: pinkBuf, offset: 0.08, filterType: "lowpass",
          freq: 210, Q: 1.3, attack: 0.003, decay: 0.055, gain: 0.20, wet: 0.22,
        });
        noiseHit(t, {
          buf: whiteBuf, offset: 0.27, filterType: "bandpass",
          freq: 1800, Q: 4.4, attack: 0.001, decay: 0.018, gain: 0.11, wet: 0.12,
        });
        const toll = [[53.0, 0.09, 0.72], [108.4, 0.07, 0.60], [179.4, 0.045, 0.44]];
        for (let i = 0; i < toll.length; i++) {
          dampedTone(t, {
            type: "sine", freq: toll[i][0], lpFreq: 460, lpEnd: 150,
            attack: 0.010, decay: toll[i][2], gain: toll[i][1], wet: 0.40,
          });
        }
      }
    } catch (_) {}
  }

  // Trade / Convert / Toll / Fine — low muted iron seal stamp + ominous sub-bass chord
  function ironSeal(heavy) {
    try {
      if (!ready()) return;
      const t = ctx.currentTime;
      const isHeavy = !!heavy;
      noiseHit(t, {
        buf: pinkBuf, offset: 0.18, filterType: "lowpass",
        freq: 210, Q: 1.3, attack: 0.003, decay: 0.052, gain: isHeavy ? 0.26 : 0.19, wet: 0.22,
      });
      dampedTone(t, {
        type: "sine", freq: 49.0, lpFreq: 280, lpEnd: 120,
        attack: 0.010, decay: isHeavy ? 0.58 : 0.42, gain: 0.12, wet: 0.30,
      });
      dampedTone(t, {
        type: "sine", freq: 71.8, lpFreq: 280, lpEnd: 120,
        attack: 0.010, decay: isHeavy ? 0.52 : 0.38, gain: 0.09, wet: 0.30,
      });
    } catch (_) {}
  }

  const AUDIO = {
    unlock, isMuted, setMuted, toggleMute,
    click, block, drawer, cylinderTick, cylinderLock,
    blankClick, liveBang, graceShatter, relicShimmer, riteGong, tutorialReward,
    ironSeal,
  };
  global.AUDIO = AUDIO;
  if (typeof module !== "undefined" && module.exports) module.exports = AUDIO;
})(typeof window !== "undefined" ? window : globalThis);
