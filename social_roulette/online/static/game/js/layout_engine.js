/*
 * One Last Mercy — Phase 2C Responsive Layout Engine & Zero-Zoom Guard
 * Module: layout_engine.js (UMD / IIFE -> window.OLMLayout + CommonJS module.exports)
 * Dependencies: ZERO (pure ES2020, file://-safe, zero CDN, zero CSS transform: scale())
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.OLMLayout = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  const VERSION = "1.0.0-phase2c";

  const VIEWPORT_META_CONTENT =
    "width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover";

  const VIEWPORT_TIERS = Object.freeze([
    "compact-mobile",
    "standard-mobile",
    "large-mobile",
    "tablet",
    "desktop-std",
    "desktop-wide",
  ]);

  const CHROME_PRESETS = Object.freeze({
    "compact-mobile":  Object.freeze({ padX: 6,  padTop: 4,  topBarH: 40, timerBarH: 2, whispersH: 28, dockH: 68, padBot: 4,  dockMaxW: null, youW: 122, dockGap: 5,  secondaryW: 54,  ctrlGap: 4, youPortraitScale: 1 }),
    "standard-mobile": Object.freeze({ padX: 6,  padTop: 6,  topBarH: 42, timerBarH: 2, whispersH: 30, dockH: 72, padBot: 6,  dockMaxW: null, youW: 130, dockGap: 6,  secondaryW: 58,  ctrlGap: 4, youPortraitScale: 1 }),
    "large-mobile":    Object.freeze({ padX: 6,  padTop: 6,  topBarH: 42, timerBarH: 2, whispersH: 30, dockH: 72, padBot: 6,  dockMaxW: null, youW: 142, dockGap: 8,  secondaryW: 64,  ctrlGap: 4, youPortraitScale: 1 }),
    "tablet":          Object.freeze({ padX: 12, padTop: 10, topBarH: 44, timerBarH: 2, whispersH: 34, dockH: 84, padBot: 10, dockMaxW: 744,  youW: 228, dockGap: 10, secondaryW: 120, ctrlGap: 8, youPortraitScale: 2 }),
    "desktop-std":     Object.freeze({ padX: 16, padTop: 12, topBarH: 44, timerBarH: 2, whispersH: 32, dockH: 84, padBot: 12, dockMaxW: 880,  youW: 248, dockGap: 12, secondaryW: 150, ctrlGap: 8, youPortraitScale: 2 }),
    "desktop-wide":    Object.freeze({ padX: 24, padTop: 16, topBarH: 48, timerBarH: 2, whispersH: 36, dockH: 88, padBot: 16, dockMaxW: 960,  youW: 264, dockGap: 14, secondaryW: 160, ctrlGap: 8, youPortraitScale: 2 }),
  });

  const EYE_BASE_PRESETS = Object.freeze({
    compact_12p: Object.freeze({ w: 145, h: 97,  cx: 72, cy: 48, hw: 44, hh: 21 }),
    sanctum_5p:  Object.freeze({ w: 193, h: 129, cx: 96, cy: 64, hw: 60, hh: 28 }),
  });

  const ALTAR_PLAQUE_GAP = 4;
  const ALTAR_PLAQUE_HEIGHT = 23;
  const ALTAR_ZONE_HEIGHT = ALTAR_PLAQUE_GAP + ALTAR_PLAQUE_HEIGHT; // 27px
  const RING_INSET = 4;
  const SUPERELLIPSE_SAMPLES = 720;

  const INTERACTIVE_SELECTOR = [
    "button",
    "a",
    "input",
    "textarea",
    "select",
    "label",
    '[role="button"]',
    '[role="option"]',
    '[role="tab"]',
    '[role="menuitem"]',
    '[tabindex]:not([tabindex="-1"])',
    '[contenteditable="true"]',
    '[data-interactive="true"]',
    ".ol-scroll-y",
    ".olm-shell-scroll-y",
    ".olm-body",
    "canvas",
  ].join(", ");

  const ZOOM_KEYS = new Set(["+", "=", "-", "_", "0"]);
  const ZOOM_CODES = new Set([
    "Equal",
    "Minus",
    "Digit0",
    "NumpadAdd",
    "NumpadSubtract",
    "Numpad0",
  ]);

  const _tokenCache = typeof WeakMap === "function" ? new WeakMap() : null;

  /* ------------------------------------------------------------------------
   * 1. Viewport Classification & Chrome Metrics
   * ------------------------------------------------------------------------ */

  /**
   * Deterministic 6-tier viewport classifier.
   * Note: H < 700 only downgrades mobile widths (W < 600), preventing short
   * desktop windows (e.g. 1280x680) from misclassifying as compact-mobile.
   */
  function classifyViewport(w, h) {
    const W = Math.round(Number(w) || 0);
    const H = Math.round(Number(h) || 0);
    if (W < 385 || (W < 600 && H < 700)) return "compact-mobile";
    if (W < 600) return W >= 420 ? "large-mobile" : "standard-mobile";
    if (W < 1024) return "tablet";
    if (W < 1600) return "desktop-std";
    return "desktop-wide";
  }

  function tierToMode(tier) {
    if (tier === "desktop-std" || tier === "desktop-wide") return "desktop";
    if (tier === "tablet") return "tablet";
    return "mobile";
  }

  function normalizeViewportDims(w, h) {
    const W = Math.max(240, Math.round(Number(w) || 390));
    const H = Math.max(320, Math.round(Number(h) || 844));
    return { W, H };
  }

  function computeChromeMetrics(w, h) {
    const { W, H } = normalizeViewportDims(w, h);
    const tier = classifyViewport(W, H);
    const mode = tierToMode(tier);
    const orientation = W >= H ? "landscape" : "portrait";
    const c = CHROME_PRESETS[tier];

    const innerW = Math.max(120, W - 2 * c.padX);
    const topBarY = c.padTop;
    const timerBarY = topBarY + c.topBarH;
    const stageY = timerBarY + c.timerBarH;
    const totalChromeH = c.padTop + c.topBarH + c.timerBarH + c.whispersH + c.dockH + c.padBot;
    const stageH = Math.max(120, H - totalChromeH);

    const dockW = c.dockMaxW ? Math.min(c.dockMaxW, innerW) : innerW;
    const dockX = Math.floor((W - dockW) / 2);
    const dockGap = c.dockGap;
    const youW = Math.min(c.youW, Math.max(96, dockW - 180 - dockGap));
    const youPortraitScale = c.youPortraitScale;
    const youPortraitPx = 36 * youPortraitScale;
    const controlsW = Math.max(180, dockW - youW - dockGap);
    const controlGap = c.ctrlGap;
    const secondaryW = Math.min(c.secondaryW, Math.max(44, Math.floor((controlsW - 80 - 2 * controlGap) / 2)));
    const actionW = Math.max(80, controlsW - 2 * secondaryW - 2 * controlGap);

    const whispersY = stageY + stageH;
    const dockY = whispersY + c.whispersH;

    const topBar = { x: c.padX, y: topBarY, w: innerW, h: c.topBarH };
    const timerBar = { x: c.padX, y: timerBarY, w: innerW, h: c.timerBarH };
    const stage = {
      x: c.padX,
      y: stageY,
      w: innerW,
      h: stageH,
      cx: c.padX + Math.floor(innerW / 2),
      cy: stageY + Math.floor(stageH / 2),
    };
    const whispers = { x: dockX, y: whispersY, w: dockW, h: c.whispersH };
    const dock = {
      x: dockX,
      y: dockY,
      w: dockW,
      h: c.dockH,
      gap: dockGap,
      youW,
      youPortraitScale,
      youPortraitPx,
      controlsW,
      controlGap,
      actionW,
      secondaryW,
      wingW: secondaryW,
      podiumW: actionW,
    };
    const seizeOverride = { x: dock.x, y: dock.y, w: dock.w, h: dock.h };

    return {
      width: W,
      height: H,
      tier,
      mode,
      orientation,
      padX: c.padX,
      padTop: c.padTop,
      padBot: c.padBot,
      totalChromeH,
      topBar,
      timerBar,
      stage,
      whispers,
      eventBar: whispers,
      dock,
      seizeOverride,
    };
  }

  /* ------------------------------------------------------------------------
   * 2. Parametric Sanctum Solver (computeSanctumGeometry)
   * ------------------------------------------------------------------------ */

  function selectSeatSpec(tier, seatCount, scaleOverride) {
    let scale = scaleOverride;
    if (!scale) {
      if (tier === "compact-mobile") scale = seatCount <= 6 ? 2 : 1;
      else if (tier === "standard-mobile") scale = seatCount <= 7 ? 2 : 1;
      else if (tier === "large-mobile") scale = 2;
      else if (tier === "tablet") scale = seatCount <= 8 ? 3 : 2;
      else if (tier === "desktop-std") scale = 2;
      else scale = 3;
    }

    // All seatW and seatH values are strictly even integers so half-dimensions are exact.
    if (scale === 1) {
      return { portraitScale: 1, portraitPx: 36, w: 44, h: 64, pipPlacement: "bottom", pipSize: "compact" };
    }
    if (scale === 2) {
      if (tier === "compact-mobile") {
        return { portraitScale: 2, portraitPx: 72, w: 76, h: 104, pipPlacement: "bottom", pipSize: "compact" };
      }
      if (tier === "standard-mobile") {
        return { portraitScale: 2, portraitPx: 72, w: 76, h: 106, pipPlacement: "bottom", pipSize: "standard" };
      }
      if (tier === "large-mobile") {
        return { portraitScale: 2, portraitPx: 72, w: 80, h: 108, pipPlacement: "bottom", pipSize: "standard" };
      }
      return { portraitScale: 2, portraitPx: 72, w: 92, h: 104, pipPlacement: "right", pipSize: "standard" };
    }
    return { portraitScale: 3, portraitPx: 108, w: 132, h: 146, pipPlacement: "right", pipSize: "standard" };
  }

  function selectEyeSpec(tier, seatCount, forceCompact1x) {
    let preset = "compact_12p";
    let scale = 1;
    if (!forceCompact1x) {
      if (tier === "tablet") {
        preset = "sanctum_5p";
        scale = 1;
      } else if (tier === "desktop-std") {
        if (seatCount <= 8) {
          preset = "compact_12p";
          scale = 2;
        } else {
          preset = "sanctum_5p";
          scale = 1;
        }
      } else if (tier === "desktop-wide") {
        if (seatCount <= 8) {
          preset = "sanctum_5p";
          scale = 2;
        } else {
          preset = "compact_12p";
          scale = 2;
        }
      }
    }
    const base = EYE_BASE_PRESETS[preset];
    return { preset, scale, w: base.w * scale, h: base.h * scale };
  }

  function computeSouthGapRad(ringCount) {
    return ringCount <= 5 ? 0.56 : (ringCount <= 7 ? 0.42 : 0.30);
  }

  function sampleSuperellipseSeats(cx, cy, rx, ry, expN, seatCount, seatSpec, excludeSelf) {
    const M = SUPERELLIPSE_SAMPLES;
    const xs = new Float64Array(M + 1);
    const ys = new Float64Array(M + 1);
    const S = new Float64Array(M + 1);
    const p = 2 / expN;
    const southGapRad = excludeSelf ? computeSouthGapRad(seatCount) : 0;
    const startT = excludeSelf ? (Math.PI / 2 + southGapRad) : (Math.PI / 2);
    const tSpan = excludeSelf ? (2 * Math.PI - 2 * southGapRad) : (2 * Math.PI);

    for (let k = 0; k <= M; k++) {
      const t = startT + (tSpan * k) / M;
      const ct = Math.cos(t);
      const st = Math.sin(t);
      const x = cx + rx * (ct >= 0 ? 1 : -1) * Math.pow(Math.abs(ct), p);
      const y = cy + ry * (st >= 0 ? 1 : -1) * Math.pow(Math.abs(st), p);
      xs[k] = x;
      ys[k] = y;
      if (k > 0) {
        S[k] = S[k - 1] + Math.hypot(x - xs[k - 1], y - ys[k - 1]);
      }
    }

    const totalLen = S[M];
    const halfW = seatSpec.w >> 1;
    const halfH = seatSpec.h >> 1;
    const seats = new Array(seatCount);

    for (let i = 0; i < seatCount; i++) {
      const target = excludeSelf
        ? (seatCount <= 1 ? totalLen / 2 : (i * totalLen) / (seatCount - 1))
        : (i * totalLen) / seatCount;
      let lo = 0;
      let hi = M;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (S[mid] < target) lo = mid + 1;
        else hi = mid;
      }

      let x;
      let y;
      if (lo === 0 || S[lo] === target) {
        x = xs[lo];
        y = ys[lo];
      } else {
        const prev = lo - 1;
        const span = S[lo] - S[prev] || 1;
        const frac = (target - S[prev]) / span;
        x = xs[prev] + (xs[lo] - xs[prev]) * frac;
        y = ys[prev] + (ys[lo] - ys[prev]) * frac;
      }

      const xi = Math.round(x);
      const yi = Math.round(y);
      seats[i] = {
        index: i,
        cx: xi,
        cy: yi,
        x: xi - halfW,
        y: yi - halfH,
        w: seatSpec.w,
        h: seatSpec.h,
        portraitScale: seatSpec.portraitScale,
        portraitPx: seatSpec.portraitPx,
        pipPlacement: seatSpec.pipPlacement,
      };
    }

    return seats;
  }

  /**
   * Exact integer Chebyshev AABB separation gap between two integer boxes.
   * Positive => strictly separated; 0 => touching; negative => overlap depth.
   */
  function aabbGap(a, b) {
    const gx = Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w));
    const gy = Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h));
    return Math.max(gx, gy);
  }

  function measureRenderedMetrics(seats, stage, eye, excludeSelf) {
    let minSeatGap = Infinity;
    for (let i = 0; i < seats.length; i++) {
      for (let j = i + 1; j < seats.length; j++) {
        const g = aabbGap(seats[i], seats[j]);
        if (g < minSeatGap) minSeatGap = g;
      }
    }

    let minEyeClr = Infinity;
    let minEdge = Infinity;
    for (let i = 0; i < seats.length; i++) {
      const s = seats[i];
      const ec = aabbGap(s, eye);
      if (ec < minEyeClr) minEyeClr = ec;
      const edge = Math.min(
        s.x - stage.x,
        (stage.x + stage.w) - (s.x + s.w),
        s.y - stage.y,
        (stage.y + stage.h) - (s.y + s.h)
      );
      if (edge < minEdge) minEdge = edge;
    }

    // When excludeSelf is true, South is vacated (no bottom-center seat blocking Altar Plaque).
    const southGap = excludeSelf
      ? ((stage.y + stage.h) - (eye.y + eye.h))
      : (seats[0].y - (eye.y + eye.h));

    return { minSeatGap, minEyeClr, southGap, minEdge };
  }

  /**
   * Pure deterministic integer geometry solver for the Live Match Sanctum.
   * Opt-in opts.excludeSelf removes YOU from the opponent ring (horseshoe arc)
   * while preserving 100% backward compatibility for 3-arg callers/tests.
   */
  function computeSanctumGeometry(w, h, seatCount, opts) {
    const excludeSelf = Boolean(opts && opts.excludeSelf);
    const N = Math.max(5, Math.min(12, Math.round(Number(seatCount) || 5)));
    const ringCount = excludeSelf ? Math.max(4, N - 1) : N;
    const southGapRad = excludeSelf ? computeSouthGapRad(ringCount) : 0;
    const chrome = computeChromeMetrics(w, h);
    const { width: W, height: H, tier, mode, orientation, stage } = chrome;
    const isDesktop = mode === "desktop";

    const reqGap = isDesktop ? 16 : 6;
    const reqEyeClr = 18;

    let seatSpec = selectSeatSpec(tier, ringCount, null);
    let eyeSpec = selectEyeSpec(tier, ringCount, false);
    let expN = (
      ringCount <= 6 ||
      (tier === "standard-mobile" && ringCount <= 7) ||
      ((tier === "large-mobile" || tier === "tablet" || isDesktop) && ringCount <= 8)
    ) ? 2.6 : 2.8;

    const ringCy = excludeSelf ? Math.floor(stage.y + stage.h * 0.50) : stage.cy;
    const eyeCy = excludeSelf ? Math.floor(stage.y + stage.h * 0.52) : stage.cy;

    let result = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const rx = Math.max(0, Math.floor((stage.w - seatSpec.w) / 2) - RING_INSET);
      const maxRyTop = ringCy - stage.y - Math.ceil(seatSpec.h / 2) - RING_INSET;
      const maxRyBot = (stage.y + stage.h) - ringCy - Math.ceil(seatSpec.h / 2) - RING_INSET;
      const ry = Math.max(0, Math.min(maxRyTop, maxRyBot));

      const eyeX = Math.floor(stage.cx - eyeSpec.w / 2);
      const eyeY = Math.floor(eyeCy - eyeSpec.h / 2);
      const eye = {
        preset: eyeSpec.preset,
        scale: eyeSpec.scale,
        cx: stage.cx,
        cy: eyeCy,
        x: eyeX,
        y: eyeY,
        w: eyeSpec.w,
        h: eyeSpec.h,
        altarPlaqueY: eyeY + eyeSpec.h + ALTAR_PLAQUE_GAP,
        altarPlaqueH: ALTAR_PLAQUE_HEIGHT,
      };

      const seats = sampleSuperellipseSeats(stage.cx, ringCy, rx, ry, expN, ringCount, seatSpec, excludeSelf);
      const m = measureRenderedMetrics(seats, stage, eye, excludeSelf);
      const passed =
        m.minSeatGap >= reqGap &&
        m.minEyeClr >= reqEyeClr &&
        m.minEdge >= 0 &&
        m.southGap >= ALTAR_ZONE_HEIGHT;

      result = {
        viewport: { width: W, height: H, tier, mode, orientation },
        excludeSelf,
        seatCount: N,
        totalSeatCount: N,
        ringSeatCount: ringCount,
        chrome: {
          padX: chrome.padX,
          padTop: chrome.padTop,
          padBot: chrome.padBot,
          totalChromeH: chrome.totalChromeH,
          topBar: chrome.topBar,
          timerBar: chrome.timerBar,
          whispers: chrome.whispers,
          eventBar: chrome.eventBar,
          dock: chrome.dock,
          seizeOverride: chrome.seizeOverride,
        },
        stage,
        ring: { cx: stage.cx, cy: ringCy, rx, ry, expN, inset: RING_INSET, excludeSelf, southGapRad },
        seatSpec,
        eye,
        seats,
        metrics: {
          minSeatGap: m.minSeatGap,
          minEyeClr: m.minEyeClr,
          southGap: m.southGap,
          minEdge: m.minEdge,
          reqGap,
          reqEyeClr,
          reqSouthGap: ALTAR_ZONE_HEIGHT,
          passed,
        },
      };

      if (passed) break;

      if (seatSpec.portraitScale > 1) {
        seatSpec = selectSeatSpec(tier, ringCount, seatSpec.portraitScale - 1);
        expN = 2.8;
      } else if (eyeSpec.scale > 1 || eyeSpec.preset !== "compact_12p") {
        eyeSpec = selectEyeSpec(tier, ringCount, true);
      } else {
        break;
      }
    }

    return result;
  }

  /* ------------------------------------------------------------------------
   * 3. Shell Screen Geometry Budgets (computeShellGeometry)
   * ------------------------------------------------------------------------ */

  function computeShellGeometry(w, h, screenName) {
    const { W, H } = normalizeViewportDims(w, h);
    const tier = classifyViewport(W, H);
    const mode = tierToMode(tier);
    const orientation = W >= H ? "landscape" : "portrait";
    const isDesktop = mode === "desktop";
    const screen = String(screenName || "landing").toLowerCase();

    const baseInset =
      tier === "compact-mobile" ? 8 :
      mode === "mobile" ? 12 :
      tier === "tablet" ? 20 :
      tier === "desktop-std" ? 16 : 24;

    if (screen === "landing") {
      const inset = baseInset;
      const innerW = W - 2 * inset;
      const innerH = H - 2 * inset;
      const diptychLeftW = isDesktop ? Math.round(innerW * 0.57) : innerW;
      const diptychRightW = isDesktop ? Math.max(0, innerW - diptychLeftW - 1) : 0;
      const crestScale = tier === "compact-mobile" ? 1 : (tier === "desktop-wide" ? 3 : 2);
      const portraitGridScale = mode === "mobile" ? 1 : 2;
      const heroShrineScale = tier === "desktop-wide" ? 4 : 3;
      return {
        screen: "landing",
        viewport: { width: W, height: H, tier, mode, orientation },
        layout: isDesktop ? "diptych" : "monolith",
        inset,
        innerW,
        innerH,
        crestScale,
        crestW: 161 * crestScale,
        crestH: 93 * crestScale,
        portraitGridScale,
        portraitGridPx: 36 * portraitGridScale,
        heroShrineScale,
        heroShrinePx: 36 * heroShrineScale,
        diptychLeftW,
        diptychRightW,
      };
    }

    if (screen === "dashboard") {
      const inset = baseInset;
      const maxW = tier === "desktop-wide" ? 1120 : (isDesktop ? 960 : Math.min(460, W - 2 * inset));
      return {
        screen: "dashboard",
        viewport: { width: W, height: H, tier, mode, orientation },
        layout: isDesktop ? "two-wing" : "stack",
        inset,
        maxW,
        portraitScale: tier === "compact-mobile" ? 1 : 2,
      };
    }

    if (screen === "lobby") {
      const inset = tier === "tablet" ? 16 : baseInset;
      const headerH = tier === "compact-mobile" ? 76 : 92;
      const controlsH = tier === "compact-mobile" ? 96 : 108;
      const cols = mode === "mobile" ? 3 : (tier === "tablet" ? 4 : 6);
      const maxRows = mode === "mobile" ? 4 : (tier === "tablet" ? 3 : 2);
      const gap = mode === "mobile" ? 8 : (tier === "tablet" ? 12 : (tier === "desktop-std" ? 14 : 18));
      const portraitScale = mode === "mobile" ? 1 : (tier === "desktop-wide" ? 3 : 2);
      return {
        screen: "lobby",
        viewport: { width: W, height: H, tier, mode, orientation },
        inset,
        headerH,
        controlsH,
        cols,
        maxRows,
        gap,
        portraitScale,
        portraitPx: 36 * portraitScale,
      };
    }

    if (screen === "winner") {
      const isUltraCompact = W < 340 || H < 600;
      const inset = isUltraCompact
        ? 6
        : (tier === "compact-mobile" ? 8 : (mode === "mobile" ? 12 : (tier === "desktop-wide" ? 24 : 16)));
      // Step down to 5x (180x180) on short desktop heights (H <= 840, e.g. 1280x800) per Wave 7 D-01.
      const shrineScale = isUltraCompact ? 4 : ((mode === "mobile" || H <= 840) ? 5 : 6);
      const eyePreset =
        (isUltraCompact || tier === "compact-mobile" || tier === "standard-mobile" || tier === "desktop-std" || H <= 840)
          ? "compact_12p"
          : "sanctum_5p";
      const crestScale =
        (isUltraCompact || tier === "compact-mobile") ? 1 :
        (tier === "tablet" || tier === "desktop-wide") ? 3 : 2;
      return {
        screen: "winner",
        viewport: { width: W, height: H, tier, mode, orientation },
        inset,
        shrineScale,
        shrinePx: 36 * shrineScale,
        eyePreset,
        eyeW: EYE_BASE_PRESETS[eyePreset].w,
        eyeH: EYE_BASE_PRESETS[eyePreset].h,
        crestScale,
        crestW: 161 * crestScale,
        crestH: 93 * crestScale,
        showColonnades: isDesktop,
      };
    }

    // "match" or default
    return {
      screen: "match",
      viewport: { width: W, height: H, tier, mode, orientation },
      chrome: computeChromeMetrics(W, H),
    };
  }

  /* ------------------------------------------------------------------------
   * 4. CSS Custom Property & Attribute Application (applyGeometryTokens)
   * ------------------------------------------------------------------------ */

  function applyGeometryTokens(rootEl, geom) {
    if (!geom || !geom.viewport || !geom.chrome || !geom.stage || !geom.seatSpec || !geom.eye) {
      return {};
    }

    const tokens = {
      "--olm-vw": geom.viewport.width + "px",
      "--olm-vh": geom.viewport.height + "px",
      "--olm-pad-x": geom.chrome.padX + "px",
      "--olm-pad-top": geom.chrome.padTop + "px",
      "--olm-pad-bot": geom.chrome.padBot + "px",
      "--olm-topbar-h": geom.chrome.topBar.h + "px",
      "--olm-timer-h": geom.chrome.timerBar.h + "px",
      "--olm-whispers-h": geom.chrome.whispers.h + "px",
      "--olm-dock-h": geom.chrome.dock.h + "px",
      "--olm-dock-w": geom.chrome.dock.w + "px",
      "--olm-dock-wing-w": geom.chrome.dock.wingW + "px",
      "--olm-dock-podium-w": geom.chrome.dock.podiumW + "px",
      "--olm-stage-x": geom.stage.x + "px",
      "--olm-stage-y": geom.stage.y + "px",
      "--olm-stage-w": geom.stage.w + "px",
      "--olm-stage-h": geom.stage.h + "px",
      "--olm-stage-cx": geom.stage.cx + "px",
      "--olm-stage-cy": geom.stage.cy + "px",
      "--olm-seat-w": geom.seatSpec.w + "px",
      "--olm-seat-h": geom.seatSpec.h + "px",
      "--olm-portrait-scale": String(geom.seatSpec.portraitScale),
      "--olm-portrait-px": geom.seatSpec.portraitPx + "px",
      "--olm-eye-x": geom.eye.x + "px",
      "--olm-eye-y": geom.eye.y + "px",
      "--olm-eye-w": geom.eye.w + "px",
      "--olm-eye-h": geom.eye.h + "px",
      "--olm-eye-scale": String(geom.eye.scale),
      "--olm-altar-y": geom.eye.altarPlaqueY + "px",
      "--olm-altar-h": geom.eye.altarPlaqueH + "px",
      "--olm-rx": geom.ring.rx + "px",
      "--olm-ry": geom.ring.ry + "px",
      "--olm-dock-you-w": geom.chrome.dock.youW + "px",
      "--olm-dock-controls-w": geom.chrome.dock.controlsW + "px",
      "--olm-dock-action-w": geom.chrome.dock.actionW + "px",
      "--olm-dock-secondary-w": geom.chrome.dock.secondaryW + "px",
      "--olm-dock-gap": geom.chrome.dock.gap + "px",
      "--olm-dock-ctrl-gap": geom.chrome.dock.controlGap + "px",
      "--olm-you-portrait-px": geom.chrome.dock.youPortraitPx + "px",
      "--olm-eventbar-h": geom.chrome.whispers.h + "px",
    };

    const attrs = {
      "data-olm-tier": geom.viewport.tier,
      "data-olm-mode": geom.viewport.mode,
      "data-olm-orientation": geom.viewport.orientation,
      "data-olm-seats": String(geom.seatCount),
      "data-olm-portrait-scale": String(geom.seatSpec.portraitScale),
      "data-olm-pip-placement": geom.seatSpec.pipPlacement,
    };

    if (rootEl && rootEl.style && typeof rootEl.style.setProperty === "function") {
      let prev = _tokenCache ? _tokenCache.get(rootEl) : null;
      if (!prev) {
        prev = Object.create(null);
        if (_tokenCache) _tokenCache.set(rootEl, prev);
      }

      const tokenKeys = Object.keys(tokens);
      for (let i = 0; i < tokenKeys.length; i++) {
        const k = tokenKeys[i];
        const v = tokens[k];
        if (prev[k] !== v) {
          rootEl.style.setProperty(k, v);
          prev[k] = v;
        }
      }

      if (typeof rootEl.setAttribute === "function") {
        const attrKeys = Object.keys(attrs);
        for (let i = 0; i < attrKeys.length; i++) {
          const ak = attrKeys[i];
          const av = attrs[ak];
          if (prev[ak] !== av) {
            rootEl.setAttribute(ak, av);
            prev[ak] = av;
          }
        }
      }
    }

    return tokens;
  }

  /* ------------------------------------------------------------------------
   * 5. Target Normalization Helpers (Shared by Solver & Zero-Zoom Guards)
   * ------------------------------------------------------------------------ */

  function normalizeElement(target) {
    if (!target) return null;
    if (target.nodeType === 3) return target.parentElement || null;
    return target.nodeType === 1 ? target : null;
  }

  function isEditableTarget(target) {
    const el = normalizeElement(target);
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable === true;
  }

  function isInteractiveTarget(target) {
    const el = normalizeElement(target);
    if (!el) return false;
    if (isEditableTarget(el)) return true;
    return typeof el.closest === "function" ? Boolean(el.closest(INTERACTIVE_SELECTOR)) : false;
  }

  /* ------------------------------------------------------------------------
   * 6. Live Viewport Solver (attachViewportSolver)
   * ------------------------------------------------------------------------ */

  function attachViewportSolver(rootEl, opts) {
    const options = Object.assign(
      {
        seatCount: 5,
        screen: null,
        excludeSelf: null,
        fixedWidth: null,
        fixedHeight: null,
        syncDocumentRoot: null,
        installZoomGuards: false,
        onLayout: null,
      },
      opts || {}
    );

    const doc = (rootEl && rootEl.ownerDocument) || (typeof document !== "undefined" ? document : null);
    const win = (doc && doc.defaultView) || (typeof window !== "undefined" ? window : null);

    const isRootDoc = Boolean(
      doc && (!rootEl || rootEl === doc.documentElement || rootEl === doc.body)
    );
    const syncDocRoot = options.syncDocumentRoot === null ? isRootDoc : Boolean(options.syncDocumentRoot);

    let zoomHandle = null;
    if (options.installZoomGuards && doc) {
      zoomHandle = installZeroZoomGuards(doc);
    }

    let lastFullHeight = win ? Math.round(win.innerHeight || (doc && doc.documentElement ? doc.documentElement.clientHeight : 844) || 844) : 844;
    let lastKey = "";
    let currentGeom = null;
    let currentShellGeom = null;
    let rafId = null;
    let orientationTimer = null;
    let destroyed = false;

    function readViewportDimensions() {
      if (options.fixedWidth > 0 && options.fixedHeight > 0) {
        return { w: Math.round(options.fixedWidth), h: Math.round(options.fixedHeight) };
      }

      if (!isRootDoc && rootEl && typeof rootEl.getBoundingClientRect === "function") {
        const rect = rootEl.getBoundingClientRect();
        if (rect && rect.width >= 240 && rect.height >= 320) {
          return { w: Math.round(rect.width), h: Math.round(rect.height) };
        }
      }

      const innerW = win ? Math.round(win.innerWidth || (doc && doc.documentElement ? doc.documentElement.clientWidth : 390) || 390) : 390;
      const innerH = win ? Math.round(win.innerHeight || (doc && doc.documentElement ? doc.documentElement.clientHeight : 844) || 844) : 844;
      const vv = win && win.visualViewport ? win.visualViewport : null;

      let w = vv ? Math.round(vv.width) : innerW;
      let h = vv ? Math.round(vv.height) : innerH;

      const editableFocused = Boolean(doc && isEditableTarget(doc.activeElement));
      const coarseMode = tierToMode(classifyViewport(w, Math.max(h, innerH)));

      // Freeze stage height on mobile when virtual keyboard shrinks visualViewport < 80% of innerHeight.
      if (editableFocused && coarseMode === "mobile" && vv && h < innerH * 0.8) {
        h = Math.max(lastFullHeight, innerH);
      } else if (!editableFocused && innerH >= 320) {
        lastFullHeight = Math.max(h, innerH);
      }

      return { w, h };
    }

    function solve(force) {
      if (destroyed) return currentGeom;
      const { w, h } = readViewportDimensions();
      const seatCount = Math.max(5, Math.min(12, Math.round(Number(options.seatCount) || 5)));
      const screen = options.screen || "";
      const excludeSelf = options.excludeSelf !== null ? Boolean(options.excludeSelf) : (screen === "live");
      const key = w + "x" + h + ":" + seatCount + ":" + screen + ":" + (excludeSelf ? "1" : "0");

      if (!force && key === lastKey && currentGeom) {
        return currentGeom;
      }

      lastKey = key;
      currentGeom = computeSanctumGeometry(w, h, seatCount, { excludeSelf });
      currentShellGeom = screen ? computeShellGeometry(w, h, screen) : null;

      if (rootEl) {
        applyGeometryTokens(rootEl, currentGeom);
      }
      if (syncDocRoot && doc && doc.documentElement && doc.documentElement !== rootEl) {
        applyGeometryTokens(doc.documentElement, currentGeom);
      }

      if (typeof options.onLayout === "function") {
        options.onLayout(currentGeom, currentShellGeom);
      }
      return currentGeom;
    }

    function scheduleSolve() {
      if (destroyed) return;
      if (rafId !== null) return;
      if (win && typeof win.requestAnimationFrame === "function") {
        rafId = win.requestAnimationFrame(function () {
          rafId = null;
          solve(false);
        });
      } else {
        solve(false);
      }
    }

    function onOrientationChange() {
      if (destroyed) return;
      if (win) {
        lastFullHeight = Math.round(win.innerHeight || lastFullHeight);
      }
      scheduleSolve();
      if (orientationTimer !== null && win && typeof win.clearTimeout === "function") {
        win.clearTimeout(orientationTimer);
      }
      if (win && typeof win.setTimeout === "function") {
        orientationTimer = win.setTimeout(function () {
          orientationTimer = null;
          if (!destroyed) {
            lastFullHeight = Math.round(win.innerHeight || lastFullHeight);
            solve(false);
          }
        }, 120);
      }
    }

    function onVisualViewportScroll() {
      if (destroyed || !win || !win.visualViewport) return;
      const vv = win.visualViewport;
      const editableFocused = Boolean(doc && isEditableTarget(doc.activeElement));
      if (!editableFocused && (vv.offsetTop !== 0 || vv.offsetLeft !== 0 || win.scrollY !== 0 || win.scrollX !== 0)) {
        if (typeof win.scrollTo === "function") {
          win.scrollTo(0, 0);
        }
      }
      scheduleSolve();
    }

    let resizeObserver = null;
    if (rootEl && typeof ResizeObserver === "function") {
      resizeObserver = new ResizeObserver(function () {
        scheduleSolve();
      });
      resizeObserver.observe(rootEl);
    }

    if (win) {
      if (typeof win.addEventListener === "function") {
        win.addEventListener("resize", scheduleSolve, { passive: true });
        win.addEventListener("orientationchange", onOrientationChange, { passive: true });
      }
      if (win.visualViewport && typeof win.visualViewport.addEventListener === "function") {
        win.visualViewport.addEventListener("resize", scheduleSolve, { passive: true });
        win.visualViewport.addEventListener("scroll", onVisualViewportScroll, { passive: true });
      }
    }

    // Synchronous initial solve so first paint has zero FOUC / jitter.
    solve(true);

    return {
      getGeometry: function () {
        return currentGeom;
      },
      getShellGeometry: function () {
        return currentShellGeom;
      },
      update: function (nextOpts) {
        if (destroyed) return currentGeom;
        if (nextOpts && typeof nextOpts === "object") {
          Object.assign(options, nextOpts);
        }
        return solve(true);
      },
      forceSolve: function () {
        return solve(true);
      },
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        if (resizeObserver) {
          resizeObserver.disconnect();
          resizeObserver = null;
        }
        if (rafId !== null && win && typeof win.cancelAnimationFrame === "function") {
          win.cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (orientationTimer !== null && win && typeof win.clearTimeout === "function") {
          win.clearTimeout(orientationTimer);
          orientationTimer = null;
        }
        if (win) {
          if (typeof win.removeEventListener === "function") {
            win.removeEventListener("resize", scheduleSolve);
            win.removeEventListener("orientationchange", onOrientationChange);
          }
          if (win.visualViewport && typeof win.visualViewport.removeEventListener === "function") {
            win.visualViewport.removeEventListener("resize", scheduleSolve);
            win.visualViewport.removeEventListener("scroll", onVisualViewportScroll);
          }
        }
        if (zoomHandle && typeof zoomHandle.destroy === "function") {
          zoomHandle.destroy();
          zoomHandle = null;
        }
      },
    };
  }

  /* ------------------------------------------------------------------------
   * 7. Zero-Zoom Defense-in-Depth Guard (installZeroZoomGuards)
   * ------------------------------------------------------------------------ */

  function isZoomKey(e) {
    if (!e) return false;
    return ZOOM_KEYS.has(e.key) || ZOOM_CODES.has(e.code);
  }

  function installZeroZoomGuards(doc) {
    const targetDoc = doc || (typeof document !== "undefined" ? document : null);
    if (!targetDoc) {
      throw new Error("OLMLayout.installZeroZoomGuards requires a valid Document");
    }

    // Idempotent sentinel: return existing active handle without duplicating listeners.
    if (targetDoc.__olmZeroZoomHandle && targetDoc.__olmZeroZoomHandle.isInstalled) {
      return targetDoc.__olmZeroZoomHandle;
    }

    const telemetry = {
      metaEnforced: 0,
      gesture: 0,
      pinch: 0,
      doubleTap: 0,
      ctrlWheel: 0,
      ctrlKeyZoom: 0,
      totalBlocked: 0,
      lastBlockedType: null,
      lastBlockedAt: null,
    };

    function record(type) {
      telemetry[type] += 1;
      telemetry.totalBlocked += 1;
      telemetry.lastBlockedType = type;
      telemetry.lastBlockedAt = Date.now();
    }

    // Layer 1: Enforce strict viewport meta tag.
    if (typeof targetDoc.querySelector === "function") {
      let meta = targetDoc.querySelector('meta[name="viewport"]');
      if (!meta && typeof targetDoc.createElement === "function" && targetDoc.head) {
        meta = targetDoc.createElement("meta");
        meta.setAttribute("name", "viewport");
        targetDoc.head.appendChild(meta);
      }
      if (meta && typeof meta.setAttribute === "function") {
        meta.setAttribute("content", VIEWPORT_META_CONTENT);
        telemetry.metaEnforced += 1;
      }
    }

    // Layer 3: Cross-browser event guards (non-interfering with buttons/inputs/scroll).
    let lastTouchEndTime = -Infinity;
    let lastTouchEndX = 0;
    let lastTouchEndY = 0;

    function onGesture(e) {
      if (e && typeof e.preventDefault === "function") {
        e.preventDefault();
      }
      record("gesture");
    }

    function onTouchPinch(e) {
      if (e && e.touches && e.touches.length > 1) {
        if (typeof e.preventDefault === "function") {
          e.preventDefault();
        }
        record("pinch");
      }
    }

    function onTouchEnd(e) {
      if (!e) return;
      if (e.touches && e.touches.length > 0) {
        lastTouchEndTime = -Infinity;
        return;
      }
      if (isInteractiveTarget(e.target)) {
        lastTouchEndTime = -Infinity;
        return;
      }

      const now = Date.now();
      const touch = (e.changedTouches && e.changedTouches.length > 0) ? e.changedTouches[0] : null;
      const x = touch ? Number(touch.clientX || 0) : 0;
      const y = touch ? Number(touch.clientY || 0) : 0;
      const dt = now - lastTouchEndTime;
      const dist = Math.hypot(x - lastTouchEndX, y - lastTouchEndY);

      if (dt >= 0 && dt < 300 && dist < 40) {
        if (typeof e.preventDefault === "function") {
          e.preventDefault();
        }
        record("doubleTap");
        lastTouchEndTime = -Infinity;
        return;
      }

      lastTouchEndTime = now;
      lastTouchEndX = x;
      lastTouchEndY = y;
    }

    function onWheel(e) {
      if (e && (e.ctrlKey || e.metaKey)) {
        if (typeof e.preventDefault === "function") {
          e.preventDefault();
        }
        record("ctrlWheel");
      }
    }

    function onKeyDown(e) {
      if (e && (e.ctrlKey || e.metaKey) && !e.altKey && isZoomKey(e)) {
        if (typeof e.preventDefault === "function") {
          e.preventDefault();
        }
        record("ctrlKeyZoom");
      }
    }

    const activeCaptureOpts = { passive: false, capture: true };
    const keyCaptureOpts = { capture: true };

    if (typeof targetDoc.addEventListener === "function") {
      targetDoc.addEventListener("gesturestart", onGesture, activeCaptureOpts);
      targetDoc.addEventListener("gesturechange", onGesture, activeCaptureOpts);
      targetDoc.addEventListener("gestureend", onGesture, activeCaptureOpts);
      targetDoc.addEventListener("touchstart", onTouchPinch, activeCaptureOpts);
      targetDoc.addEventListener("touchmove", onTouchPinch, activeCaptureOpts);
      targetDoc.addEventListener("touchend", onTouchEnd, activeCaptureOpts);
      targetDoc.addEventListener("wheel", onWheel, activeCaptureOpts);
      targetDoc.addEventListener("keydown", onKeyDown, keyCaptureOpts);
    }

    function getSnapshot() {
      return Object.assign({}, telemetry);
    }

    function resetCounters() {
      telemetry.gesture = 0;
      telemetry.pinch = 0;
      telemetry.doubleTap = 0;
      telemetry.ctrlWheel = 0;
      telemetry.ctrlKeyZoom = 0;
      telemetry.totalBlocked = 0;
      telemetry.lastBlockedType = null;
      telemetry.lastBlockedAt = null;
    }

    function teardown() {
      if (!handle.isInstalled) return;
      handle.isInstalled = false;
      if (typeof targetDoc.removeEventListener === "function") {
        targetDoc.removeEventListener("gesturestart", onGesture, true);
        targetDoc.removeEventListener("gesturechange", onGesture, true);
        targetDoc.removeEventListener("gestureend", onGesture, true);
        targetDoc.removeEventListener("touchstart", onTouchPinch, true);
        targetDoc.removeEventListener("touchmove", onTouchPinch, true);
        targetDoc.removeEventListener("touchend", onTouchEnd, true);
        targetDoc.removeEventListener("wheel", onWheel, true);
        targetDoc.removeEventListener("keydown", onKeyDown, true);
      }
      if (targetDoc.__olmZeroZoomHandle === handle) {
        delete targetDoc.__olmZeroZoomHandle;
      }
    }

    const handle = {
      isInstalled: true,
      telemetry,
      getStats: getSnapshot,
      getTelemetry: getSnapshot,
      resetStats: resetCounters,
      resetTelemetry: resetCounters,
      uninstall: teardown,
      destroy: teardown,
    };

    try {
      Object.defineProperty(targetDoc, "__olmZeroZoomHandle", {
        value: handle,
        configurable: true,
        writable: true,
        enumerable: false,
      });
    } catch (_) {
      targetDoc.__olmZeroZoomHandle = handle;
    }

    return handle;
  }

  return Object.freeze({
    VERSION,
    VIEWPORT_META_CONTENT,
    VIEWPORT_TIERS,
    CHROME_PRESETS,
    EYE_BASE_PRESETS,
    classifyViewport,
    computeChromeMetrics,
    computeSanctumGeometry,
    computeShellGeometry,
    applyGeometryTokens,
    attachViewportSolver,
    installZeroZoomGuards,
  });
});
