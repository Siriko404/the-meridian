/* ============================================================================
 * ONE LAST MERCY — Track 2: Signature CHAMBER_LOAD Ritual (Layer 5B)
 * "The Obsidian Meridian Reliquary" (Wave 8 Deep Museum-Grade Craft Polish)
 *
 * Standalone, zero-dependency, ES5-safe UMD module (`window.OLMRitualChamberLoad`)
 * Pure 1-Bit Minimal Art Deco x Dark Macabre · 100% Integer ctx.fillRect
 * Constitutional 6-Color Palette: #000000, #FFFFFF, #444444, #666666, #888888, #C8102E
 * Strict Zero-Hint Cutoff: tNorm >= 0.98 (or >= 0.96 reducedMotion) emits 0 draw calls.
 * ============================================================================ */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.OLMRitualChamberLoad = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  /* ==========================================================================
   * 1. FROZEN CONTRACT CONSTANTS & 6-TOKEN 1-BIT PALETTE
   * ========================================================================== */
  var VERSION = '1.0.0';
  var DURATION_MS = 3600;
  var MIN_HOLD_MS = 3200;
  var MAX_HOLD_MS = 4000;

  var PALETTE = Object.freeze({
    BLACK: '#000000',
    WHITE: '#FFFFFF',
    GRAY_DARK: '#444444',
    GRAY_MID: '#666666',
    GRAY_LIGHT: '#888888',
    CRIMSON: '#C8102E'
  });

  var SPRITE_COLOR = Object.freeze({
    K: PALETTE.BLACK,
    W: PALETTE.WHITE,
    D: PALETTE.GRAY_DARK,
    M: PALETTE.GRAY_MID,
    L: PALETTE.GRAY_LIGHT,
    R: PALETTE.CRIMSON
  });

  var FINIAL_COL = Object.freeze({
    K: PALETTE.BLACK,
    W: PALETTE.WHITE,
    L: PALETTE.GRAY_LIGHT,
    M: PALETTE.GRAY_MID,
    D: PALETTE.GRAY_DARK
  });

  /* Canonical 64-entry Bayer 8x8 matrix (normalized half-step thresholds) */
  var RAW_BAYER_8X8 = [
     0, 32,  8, 40,  2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44,  4, 36, 14, 46,  6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
     3, 35, 11, 43,  1, 33,  9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47,  7, 39, 13, 45,  5, 37,
    63, 31, 55, 23, 61, 29, 53, 21
  ];

  var BAYER_8X8 = (function () {
    var out = new Array(64);
    for (var i = 0; i < 64; i++) {
      out[i] = (RAW_BAYER_8X8[i] + 0.5) / 64;
    }
    return Object.freeze(out);
  })();

  var DISSOLVE_STEPS = Object.freeze([0.75, 0.50, 0.25, 0.125, 0.0625]);

  /* ==========================================================================
   * 2. ES5 NUMERIC & INTEGER HELPERS
   * ========================================================================== */
  function isFiniteNum(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function isInt(v) {
    return typeof v === 'number' && isFinite(v) && Math.floor(v) === v;
  }

  function normZero(v) {
    return v === 0 ? 0 : v;
  }

  function toInt(v) {
    var n = Math.floor(Number(v) || 0) | 0;
    return n === 0 ? 0 : n;
  }

  function toRoundInt(v) {
    var n = Math.round(Number(v) || 0) | 0;
    return n === 0 ? 0 : n;
  }

  function clamp(v, lo, hi) {
    if (v < lo) { return lo; }
    if (v > hi) { return hi; }
    return normZero(v);
  }

  function clamp01(v) {
    if (!isFiniteNum(v)) { return 0; }
    if (v <= 0) { return 0; }
    if (v >= 1) { return 1; }
    return normZero(v);
  }

  function safeClampInt(v, lo, hi) {
    var iv = toRoundInt(v);
    var ilo = toRoundInt(lo);
    var ihi = toRoundInt(hi);
    if (ilo > ihi) { return Math.floor((ilo + ihi) / 2); }
    if (iv < ilo) { return ilo; }
    if (iv > ihi) { return ihi; }
    return normZero(iv);
  }

  function lerp(a, b, u) {
    return a + (b - a) * u;
  }

  function round4(v) {
    return normZero(Math.round(v * 10000) / 10000);
  }

  function quantizeStep(a, b, u, steps) {
    var cu = clamp01(u);
    var idx = Math.floor(cu * steps);
    if (idx > steps) { idx = steps; }
    var frac = steps > 0 ? idx / steps : 1;
    return round4(lerp(a, b, frac));
  }

  function evenStep(a, b, u) {
    var cu = clamp01(u);
    var raw = lerp(a, b, cu);
    var snapped = Math.round(raw / 2) * 2;
    var lo = a < b ? a : b;
    var hi = a < b ? b : a;
    if (snapped < lo) { snapped = lo; }
    if (snapped > hi) { snapped = hi; }
    return normZero(snapped);
  }

  function sanitizeTNormEye(tNorm) {
    if (typeof tNorm !== 'number' || isNaN(tNorm)) { return 0; }
    if (tNorm <= 0) { return 0; }
    if (tNorm >= 1) { return 1; }
    return normZero(tNorm);
  }

  function sanitizeTNormRender(tNorm) {
    if (!isFiniteNum(tNorm)) { return 1; }
    if (tNorm <= 0) { return 0; }
    if (tNorm >= 1) { return 1; }
    return normZero(tNorm);
  }

  /* ==========================================================================
   * 3. PAYLOAD & GEOMETRY NORMALIZATION (FAIL-CLOSED RANGEERROR CONTRACT)
   * ========================================================================== */
  function normalizePayload(payload) {
    if (payload === null || payload === undefined || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new RangeError('OLMRitualChamberLoad: payload must be a non-null plain object');
    }

    var hasLive = payload.live !== undefined && payload.live !== null;
    var hasBlank = payload.blank !== undefined && payload.blank !== null;
    var hasTotal = payload.total !== undefined && payload.total !== null;
    var providedCount = (hasLive ? 1 : 0) + (hasBlank ? 1 : 0) + (hasTotal ? 1 : 0);

    if (providedCount < 2) {
      throw new RangeError('OLMRitualChamberLoad: payload requires at least two of { live, blank, total }');
    }

    if (hasLive && !isInt(payload.live)) {
      throw new RangeError('OLMRitualChamberLoad: payload.live must be a finite integer');
    }
    if (hasBlank && !isInt(payload.blank)) {
      throw new RangeError('OLMRitualChamberLoad: payload.blank must be a finite integer');
    }
    if (hasTotal && !isInt(payload.total)) {
      throw new RangeError('OLMRitualChamberLoad: payload.total must be a finite integer');
    }

    var live;
    var blank;
    var total;

    if (hasLive && hasBlank && hasTotal) {
      live = payload.live;
      blank = payload.blank;
      total = payload.total;
      if (live + blank !== total) {
        throw new RangeError('OLMRitualChamberLoad: payload mismatch (live + blank !== total)');
      }
    } else if (hasLive && hasTotal) {
      live = payload.live;
      total = payload.total;
      blank = total - live;
    } else if (hasLive && hasBlank) {
      live = payload.live;
      blank = payload.blank;
      total = live + blank;
    } else {
      blank = payload.blank;
      total = payload.total;
      live = total - blank;
    }

    if (live < 0 || blank < 0 || total <= 0 || live > total || blank > total) {
      throw new RangeError('OLMRitualChamberLoad: counts out of range (live=' + live + ', blank=' + blank + ', total=' + total + ')');
    }

    return {
      live: normZero(live),
      blank: normZero(blank),
      total: normZero(total),
      isReload: Boolean(payload.isReload)
    };
  }

  /* Exact OLMLayout 6-tier chrome presets */
  var CHROME_PRESETS = Object.freeze({
    'compact-mobile':  Object.freeze({ padX: 6,  topChrome: 46, botChrome: 96,  pxScale: 1 }),
    'standard-mobile': Object.freeze({ padX: 6,  topChrome: 50, botChrome: 110, pxScale: 1 }),
    'large-mobile':    Object.freeze({ padX: 6,  topChrome: 50, botChrome: 110, pxScale: 1 }),
    'tablet':          Object.freeze({ padX: 12, topChrome: 56, botChrome: 122, pxScale: 2 }),
    'desktop-std':     Object.freeze({ padX: 16, topChrome: 58, botChrome: 104, pxScale: 2 }),
    'desktop-wide':    Object.freeze({ padX: 24, topChrome: 66, botChrome: 122, pxScale: 3 })
  });

  function classifyViewport(width, height) {
    var w = width | 0;
    var h = height | 0;
    if (w < 385 || (w < 600 && h < 700)) { return 'compact-mobile'; }
    if (w < 420) { return 'standard-mobile'; }
    if (w < 600) { return 'large-mobile'; }
    if (w < 1024) { return 'tablet'; }
    if (w < 1600) { return 'desktop-std'; }
    return 'desktop-wide';
  }

  function normalizeGeom(geom, ctx) {
    var g = (geom !== null && geom !== undefined && typeof geom === 'object') ? geom : {};
    var canvas = (ctx && ctx.canvas) ? ctx.canvas : null;

    var rawW = isFiniteNum(g.width) && g.width > 0
      ? g.width
      : (canvas && isFiniteNum(canvas.width) && canvas.width > 0 ? canvas.width : 1280);
    var rawH = isFiniteNum(g.height) && g.height > 0
      ? g.height
      : (canvas && isFiniteNum(canvas.height) && canvas.height > 0 ? canvas.height : 720);

    var width = Math.max(240, toRoundInt(rawW));
    var height = Math.max(320, toRoundInt(rawH));
    var tier = classifyViewport(width, height);
    var chrome = CHROME_PRESETS[tier];
    var isMobile = typeof g.isMobile === 'boolean' ? g.isMobile : (width < 768);

    var defaultScale = width >= 1600 ? 3 : (width >= 600 ? 2 : 1);
    var pixelScale = isFiniteNum(g.pixelScale) && g.pixelScale > 0
      ? Math.max(1, toRoundInt(g.pixelScale))
      : defaultScale;

    var safeRect = null;
    var sr = g.safeRect;
    if (sr !== null && sr !== undefined && typeof sr === 'object') {
      var srW = isFiniteNum(sr.w) ? sr.w : (isFiniteNum(sr.width) ? sr.width : NaN);
      var srH = isFiniteNum(sr.h) ? sr.h : (isFiniteNum(sr.height) ? sr.height : NaN);
      if (isFiniteNum(sr.x) && isFiniteNum(sr.y) && isFiniteNum(srW) && isFiniteNum(srH) && srW > 0 && srH > 0) {
        var x1 = clamp(toRoundInt(sr.x), 0, width);
        var y1 = clamp(toRoundInt(sr.y), 0, height);
        var x2 = clamp(toRoundInt(sr.x + srW), 0, width);
        var y2 = clamp(toRoundInt(sr.y + srH), 0, height);
        if (x2 > x1 && y2 > y1) {
          safeRect = { x: normZero(x1), y: normZero(y1), w: normZero(x2 - x1), h: normZero(y2 - y1) };
        }
      }
    }
    if (!safeRect) {
      var sx = chrome.padX;
      var sy = chrome.topChrome;
      var sw = Math.max(120, width - chrome.padX * 2);
      var sh = Math.max(120, height - chrome.topChrome - chrome.botChrome);
      if (sx + sw > width) { sw = Math.max(1, width - sx); }
      if (sy + sh > height) { sh = Math.max(1, height - sy); }
      safeRect = { x: normZero(sx), y: normZero(sy), w: normZero(sw), h: normZero(sh) };
    }

    var cx = isFiniteNum(g.cx)
      ? clamp(toRoundInt(g.cx), 0, width)
      : toInt(safeRect.x + Math.floor(safeRect.w / 2));
    var cy = isFiniteNum(g.cy)
      ? clamp(toRoundInt(g.cy), 0, height)
      : toInt(safeRect.y + Math.floor(safeRect.h / 2));

    var eyeRx = isFiniteNum(g.eyeRx) && g.eyeRx > 0
      ? Math.max(1, toRoundInt(g.eyeRx))
      : Math.max(1, toRoundInt((isMobile ? 44 : 60) * pixelScale));
    var eyeRy = isFiniteNum(g.eyeRy) && g.eyeRy > 0
      ? Math.max(1, toRoundInt(g.eyeRy))
      : Math.max(1, toRoundInt((isMobile ? 21 : 28) * pixelScale));

    return {
      width: normZero(width),
      height: normZero(height),
      tier: tier,
      cx: normZero(cx),
      cy: normZero(cy),
      eyeRx: normZero(eyeRx),
      eyeRy: normZero(eyeRy),
      pixelScale: normZero(pixelScale),
      isMobile: isMobile,
      safeRect: safeRect
    };
  }

  /* ==========================================================================
   * 4. PURE, DETERMINISTIC LAYER 1 EYE SYNC (`getEyeMod`)
   *    Frame-locked to Act 4A shutter slam (t=0.88), invisible swap [0.88,0.92),
   *    and exact neutral idle settled by t >= 0.96 (zero-diff for rm=1 @ t=0.97).
   * ========================================================================== */
  function makeEyeMod(state, open, gazeX, gazeY, pupilScale, sunburstScale, irisTickCount) {
    return {
      state: state,
      open: round4(clamp(open, 0, 1)),
      gazeX: round4(clamp(gazeX, -0.25, 0.25)),
      gazeY: round4(clamp(gazeY, 0, 0.08)),
      pupilScale: round4(clamp(pupilScale, 0.80, 1.20)),
      sunburstScale: round4(clamp(sunburstScale, 0.48, 1.02)),
      irisTickCount: normZero(clamp(Math.round(irisTickCount / 2) * 2, 0, 24))
    };
  }

  function getEyeMod(tNorm, payload, opts) {
    var t = sanitizeTNormEye(tNorm);
    var p = (payload !== null && payload !== undefined && typeof payload === 'object') ? payload : null;
    var o = (opts !== null && opts !== undefined && typeof opts === 'object') ? opts : null;

    var reducedMotion = Boolean((o && o.reducedMotion) || (p && p.reducedMotion));
    if (reducedMotion) {
      if (t < 0.96) {
        return makeEyeMod('watchful', 0.96, 0, 0.04, 1.05, 0.90, 24);
      }
      return makeEyeMod('idle', 0.88, 0, 0, 1.00, 0.82, 24);
    }

    var isReload = Boolean(p && p.isReload);
    var act2SunburstPeak = isReload ? 1.02 : 1.00;
    var u;
    var openVal;

    /* Act 1A [0.00, 0.05): Seam Awaken */
    if (t < 0.05) {
      u = t / 0.05;
      return makeEyeMod('idle', 0, 0, 0, 0.92, lerp(0.48, 0.64, u), 0);
    }
    /* Act 1B [0.05, 0.14): Gate Dilate */
    if (t < 0.14) {
      u = (t - 0.05) / 0.09;
      openVal = quantizeStep(0.16, 1.00, u, 6);
      return makeEyeMod(
        'watchful',
        openVal,
        0,
        lerp(0, 0.04, u),
        lerp(0.92, 1.16, u),
        lerp(0.64, 0.92, u),
        evenStep(2, 12, u)
      );
    }
    /* Act 2 [0.14, 0.38): Consecration */
    if (t < 0.38) {
      u = (t - 0.14) / 0.24;
      return makeEyeMod(
        'watchful',
        1.00,
        0,
        0.06,
        lerp(1.16, 1.08, u),
        lerp(0.92, act2SunburstPeak, u),
        evenStep(12, 24, u)
      );
    }
    /* Act 3 [0.38, 0.84): Decree Hold */
    if (t < 0.84) {
      u = (t - 0.38) / 0.46;
      return makeEyeMod('watchful', 0.96, 0, 0.06, 1.05, lerp(0.94, 0.88, u), 24);
    }
    /* Act 4A [0.84, 0.88): Blink Close locked frame-for-frame to shutter slam */
    if (t < 0.88) {
      u = (t - 0.84) / 0.04;
      openVal = quantizeStep(0.96, 0.00, u, 4);
      return makeEyeMod(
        'watchful',
        openVal,
        0,
        lerp(0.06, 0, u),
        lerp(1.05, 1.00, u),
        lerp(0.88, 0.78, u),
        openVal <= 0.02 ? 0 : evenStep(24, 0, u)
      );
    }
    /* Act 4B [0.88, 0.92): Sealed Obsidian Seam — invisible watchful -> idle swap */
    if (t < 0.92) {
      return makeEyeMod('idle', 0, 0, 0, 1.00, 0.78, 0);
    }
    /* Act 4C [0.92, 0.96): Neutral Re-Open synchronized to Bayer-8x8 dissolve */
    if (t < 0.96) {
      u = (t - 0.92) / 0.04;
      openVal = quantizeStep(0.00, 0.88, u, 4);
      return makeEyeMod(
        'idle',
        openVal,
        0,
        0,
        1.00,
        lerp(0.78, 0.82, u),
        openVal <= 0.02 ? 0 : evenStep(4, 24, u)
      );
    }
    /* Act 4D [0.96, 1.00]: Exact Payload-Invariant Neutral Idle */
    return makeEyeMod('idle', 0.88, 0, 0, 1.00, 0.82, 24);
  }

  /* ==========================================================================
   * 5. DETERMINISTIC 1-BIT ART DECO 6x8 BITMAP FONT & DUAL-SILHOUETTE SPRITES
   * ========================================================================== */
  var FONT_HEIGHT = 8;

  var FONT_6X8 = Object.freeze({
    'A': [0x0C, 0x1E, 0x33, 0x33, 0x33, 0x3F, 0x33, 0x33],
    'B': [0x3E, 0x33, 0x33, 0x3E, 0x33, 0x33, 0x33, 0x3E],
    'C': [0x1F, 0x31, 0x30, 0x30, 0x30, 0x30, 0x31, 0x1F],
    'D': [0x3E, 0x33, 0x33, 0x33, 0x33, 0x33, 0x33, 0x3E],
    'E': [0x3F, 0x31, 0x30, 0x3E, 0x30, 0x30, 0x31, 0x3F],
    'F': [0x3F, 0x31, 0x30, 0x3E, 0x30, 0x30, 0x30, 0x30],
    'G': [0x1F, 0x31, 0x30, 0x37, 0x33, 0x33, 0x33, 0x1F],
    'H': [0x33, 0x33, 0x33, 0x3F, 0x33, 0x33, 0x33, 0x33],
    'I': [0x3F, 0x0C, 0x0C, 0x0C, 0x0C, 0x0C, 0x0C, 0x3F],
    'J': [0x1F, 0x06, 0x06, 0x06, 0x06, 0x26, 0x36, 0x1C],
    'K': [0x33, 0x36, 0x3C, 0x38, 0x3C, 0x36, 0x33, 0x33],
    'L': [0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x31, 0x3F],
    'M': [0x33, 0x3F, 0x2D, 0x2D, 0x2D, 0x33, 0x33, 0x33],
    'N': [0x31, 0x39, 0x2D, 0x2D, 0x27, 0x27, 0x23, 0x23],
    'O': [0x1E, 0x33, 0x33, 0x33, 0x33, 0x33, 0x33, 0x1E],
    'P': [0x3E, 0x33, 0x33, 0x3E, 0x30, 0x30, 0x30, 0x30],
    'Q': [0x1E, 0x33, 0x33, 0x33, 0x33, 0x35, 0x36, 0x1D],
    'R': [0x3E, 0x33, 0x33, 0x3E, 0x36, 0x33, 0x33, 0x33],
    'S': [0x1F, 0x31, 0x30, 0x1E, 0x03, 0x03, 0x23, 0x3E],
    'T': [0x3F, 0x2D, 0x0C, 0x0C, 0x0C, 0x0C, 0x0C, 0x1E],
    'U': [0x33, 0x33, 0x33, 0x33, 0x33, 0x33, 0x33, 0x1E],
    'V': [0x33, 0x33, 0x33, 0x12, 0x12, 0x1E, 0x0C, 0x0C],
    'W': [0x33, 0x33, 0x33, 0x2D, 0x2D, 0x2D, 0x3F, 0x33],
    'X': [0x33, 0x33, 0x1E, 0x0C, 0x1E, 0x33, 0x33, 0x33],
    'Y': [0x33, 0x33, 0x1E, 0x0C, 0x0C, 0x0C, 0x0C, 0x1E],
    'Z': [0x3F, 0x23, 0x06, 0x0C, 0x18, 0x30, 0x31, 0x3F],
    '0': [0x1E, 0x33, 0x27, 0x2D, 0x2D, 0x39, 0x33, 0x1E],
    '1': [0x0E, 0x1E, 0x36, 0x0C, 0x0C, 0x0C, 0x0C, 0x3F],
    '2': [0x1E, 0x33, 0x03, 0x0E, 0x18, 0x30, 0x31, 0x3F],
    '3': [0x3E, 0x23, 0x03, 0x0E, 0x03, 0x03, 0x33, 0x1E],
    '4': [0x06, 0x0E, 0x16, 0x26, 0x3F, 0x06, 0x06, 0x0F],
    '5': [0x3F, 0x30, 0x30, 0x3E, 0x03, 0x03, 0x33, 0x1E],
    '6': [0x1E, 0x30, 0x30, 0x3E, 0x33, 0x33, 0x33, 0x1E],
    '7': [0x3F, 0x23, 0x06, 0x0C, 0x0C, 0x0C, 0x0C, 0x0C],
    '8': [0x1E, 0x33, 0x33, 0x1E, 0x33, 0x33, 0x33, 0x1E],
    '9': [0x1E, 0x33, 0x33, 0x1F, 0x03, 0x03, 0x23, 0x1E],
    '\u00B7': [0x00, 0x00, 0x0C, 0x1E, 0x1E, 0x0C, 0x00, 0x00],
    '/': [0x03, 0x06, 0x06, 0x0C, 0x0C, 0x18, 0x18, 0x30],
    ':': [0x00, 0x0C, 0x0C, 0x00, 0x00, 0x0C, 0x0C, 0x00],
    '-': [0x00, 0x00, 0x00, 0x1E, 0x1E, 0x00, 0x00, 0x00],
    '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x0C, 0x0C],
    '+': [0x00, 0x0C, 0x0C, 0x3F, 0x3F, 0x0C, 0x0C, 0x00],
    '!': [0x0C, 0x0C, 0x0C, 0x0C, 0x0C, 0x00, 0x0C, 0x0C],
    '(': [0x06, 0x0C, 0x18, 0x18, 0x18, 0x18, 0x0C, 0x06],
    ')': [0x18, 0x0C, 0x06, 0x06, 0x06, 0x06, 0x0C, 0x18],
    ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]
  });

  function glyphSpan(ch) {
    if (ch === ' ') { return [0, 0, 3]; }
    if (ch === '\u00B7') { return [1, 5, 4]; }
    if (ch === ':' || ch === '.' || ch === '!') { return [2, 4, 2]; }
    if (ch === '(' || ch === ')') { return [1, 5, 4]; }
    return [0, 6, 6];
  }

  function measureText(str, px, tracking) {
    var s = Math.max(1, toRoundInt(px || 1));
    var trk = tracking !== undefined ? (tracking | 0) : 1;
    var text = String(str || '').toUpperCase();
    if (!text.length) { return 0; }
    var logicalW = 0;
    for (var i = 0; i < text.length; i++) {
      logicalW += glyphSpan(text.charAt(i))[2];
      if (i < text.length - 1) { logicalW += trk; }
    }
    return logicalW * s;
  }

  function drawText(ctx, str, x, y, px, color, tracking, dissolveFn) {
    var s = Math.max(1, toRoundInt(px || 1));
    var trk = tracking !== undefined ? (tracking | 0) : 1;
    var text = String(str || '').toUpperCase();
    var startX = toRoundInt(x);
    var baseY = toRoundInt(y);
    if (!text.length) { return { x: startX, y: baseY, w: 0, h: FONT_HEIGHT * s }; }

    var cursorX = startX;
    ctx.fillStyle = color || PALETTE.WHITE;

    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      var rows = FONT_6X8[ch] || FONT_6X8[' '];
      var span = glyphSpan(ch);
      var cStart = span[0];
      var cEnd = span[1];
      var adv = span[2];

      if (cEnd > cStart) {
        for (var r = 0; r < FONT_HEIGHT; r++) {
          var mask = rows[r];
          if (!mask) { continue; }
          var py = baseY + r * s;
          if (!dissolveFn) {
            var runStart = -1;
            for (var c = cStart; c <= cEnd; c++) {
              var on = c < cEnd && (((mask >> (5 - c)) & 1) === 1);
              if (on && runStart < 0) {
                runStart = c;
              } else if (!on && runStart >= 0) {
                ctx.fillRect(cursorX + (runStart - cStart) * s, py, (c - runStart) * s, s);
                runStart = -1;
              }
            }
          } else {
            var gy = Math.floor(py / s);
            for (var c2 = cStart; c2 < cEnd; c2++) {
              if (((mask >> (5 - c2)) & 1) === 1) {
                var pxX = cursorX + (c2 - cStart) * s;
                if (dissolveFn(Math.floor(pxX / s), gy)) {
                  ctx.fillRect(pxX, py, s, s);
                }
              }
            }
          }
        }
      }
      cursorX += (adv + (i < text.length - 1 ? trk : 0)) * s;
    }

    return { x: startX, y: baseY, w: cursorX - startX, h: FONT_HEIGHT * s };
  }

  /* Wave 8 Upgraded 13x24 Occult Cartridge Sprites (2.55x interior contrast,
   * unified crimson hull-to-flange connection, chamfered hollow BLANK crown) */
  var SHELL_W = 13;
  var SHELL_H = 24;

  var LIVE_SHELL_13X24 = Object.freeze([
    '....WWWWW....',
    '...WWRRRWW...',
    '..WWRRRRRRR..',
    '.WWRRRRRRRRR.',
    '.RWRRRRRRRRR.',
    '.RWRRRRRRRRR.',
    '.RWRRRWRRRRR.',
    '.RRRRWWWRRRR.',
    '.RRRWWKWWRRR.',
    '.RRWWKWKWWRR.',
    '.RRRWWKWWRRR.',
    '.RRRRWWWRRRR.',
    '.RWRRRWRRRRR.',
    '.RWRRRRRRRRR.',
    '.RWRRRRRRRRR.',
    '.RRRRRRRRRRR.',
    '.RRRRRRRRRRR.',
    '..RRRRRRRRR..',
    '..KRRRRRRRK..',
    '..KKRRRRRKK..',
    'WWWWLLLLLWWWW',
    'WWRRRRRRRRRWW',
    'LLKKKRRRKKKLL',
    'WWKKKWWWKKKWW'
  ]);

  var BLANK_SHELL_13X24 = Object.freeze([
    '....WWWWW....',
    '...WWWWWWW...',
    '..WWKKKKKWW..',
    '.WWKDKKKDKWW.',
    '.WWKKKKKKKWW.',
    '.WWKKKKKKKWW.',
    '.WWKKKKKKKWW.',
    '.WWKKKKKKKWW.',
    '.WWKKKKKKKWW.',
    '.WWKKKKKKKWW.',
    '.WWDKKKKKDWW.',
    '.WWKKKKKKKWW.',
    '.WWKKKKKKKWW.',
    '.WWKKKKKKKWW.',
    '.WWKKKKKKKWW.',
    '.WWKKKKKKKWW.',
    '.WWKKKKKKKWW.',
    '.WWKDKKKDKWW.',
    '..WWKKKKKWW..',
    '..WWKKKKKWW..',
    'WWWWWWWWWWWWW',
    'WWKKKKKKKKKWW',
    'WWMDKKKKKDMWW',
    'WWWKKKKKKKWWW'
  ]);

  var MINI_W = 7;
  var MINI_H = 12;

  var LIVE_ICON_7X12 = Object.freeze([
    '..WWW..',
    '.WRRRR.',
    '.WRRRR.',
    '.RRWRR.',
    '.RWWWR.',
    '.RRWRR.',
    '.WRRRR.',
    '.RRRRR.',
    '..KRK..',
    'WWLLLWW',
    'WRRRRRW',
    'WWKWKWW'
  ]);

  var BLANK_ICON_7X12 = Object.freeze([
    '..WWW..',
    '.WWWWW.',
    '.WKKKW.',
    '.WKKKW.',
    '.WKKKW.',
    '.WKKKW.',
    '.WKKKW.',
    '.WWWWW.',
    '..WKW..',
    'WWWWWWW',
    'WKKKKKW',
    'WWKKKWW'
  ]);

  /* Wave 8 Stepped Art Deco Corner Sunburst & Chevron Finial Matrices */
  var CORNER_FINIAL_11 = Object.freeze([
    'WWWWWWWWWWW',
    'WKKKKKKKKKK',
    'WKMMMMMMMD.',
    'WKMKKKKKK..',
    'WKMKWWKL...',
    'WKMKWK.KL..',
    'WKMKK.W....',
    'WKMKLK.W...',
    'WKMK.L..W..',
    'WKD......L.',
    'WK........D'
  ]);

  var CORNER_FINIAL_19 = Object.freeze([
    'WWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWW',
    'WWKKKKKKKKKKKKKKKKK',
    'WWKKKKKKKKKKKKKKKKK',
    'WWKKLLLLLLLLLLLLMD.',
    'WWKKLKKKKKKKKKKKK..',
    'WWKKLKMMMMMMMD.....',
    'WWKKLKMKKKKKK......',
    'WWKKLKMKWWWKL......',
    'WWKKLKMKWKWK.L.....',
    'WWKKLKMKWWWK..L....',
    'WWKKLKMKKKKW...D...',
    'WWKKLKMKL...W......',
    'WWKKLKD..L...W.....',
    'WWKKLK....L...W....',
    'WWKKLK.....D...L...',
    'WWKKMK..........L..',
    'WWKKD............D.',
    'WWKK..............D'
  ]);

  function resolveSpriteHex(ch, flash, muted) {
    if (flash) { return ch === 'K' ? PALETTE.BLACK : PALETTE.WHITE; }
    if (muted) {
      if (ch === 'K') { return PALETTE.BLACK; }
      if (ch === 'D') { return PALETTE.GRAY_DARK; }
      return PALETTE.GRAY_MID;
    }
    return SPRITE_COLOR[ch] || PALETTE.WHITE;
  }

  function plotMatrix(ctx, matrix, x, y, scale, opts) {
    var o = opts || {};
    var s = Math.max(1, toRoundInt(scale || 1));
    var rows = matrix.length;
    var cols = matrix[0].length;
    var bx = toRoundInt(x);
    var by = toRoundInt(y);
    var dissolveFn = typeof o.dissolveFn === 'function' ? o.dissolveFn : null;
    var flash = Boolean(o.flash);
    var muted = Boolean(o.muted);
    var reveal = o.reveal !== undefined ? clamp01(o.reveal) : 1;
    if (reveal <= 0) { return { x: bx, y: by, w: cols * s, h: rows * s, scale: s }; }

    var maxRow = Math.ceil(rows * reveal);
    var lastColor = '';

    for (var r = 0; r < maxRow; r++) {
      var row = matrix[r];
      var py = by + r * s;
      if (!dissolveFn) {
        var c = 0;
        while (c < cols) {
          var ch = row.charAt(c);
          if (ch === '.') { c++; continue; }
          var hex = resolveSpriteHex(ch, flash, muted);
          var end = c + 1;
          while (end < cols) {
            var nextCh = row.charAt(end);
            if (nextCh === '.') { break; }
            if (resolveSpriteHex(nextCh, flash, muted) !== hex) { break; }
            end++;
          }
          if (hex !== lastColor) {
            ctx.fillStyle = hex;
            lastColor = hex;
          }
          ctx.fillRect(bx + c * s, py, (end - c) * s, s);
          c = end;
        }
      } else {
        var gy = Math.floor(py / s);
        for (var c2 = 0; c2 < cols; c2++) {
          var ch2 = row.charAt(c2);
          if (ch2 === '.') { continue; }
          var pxX = bx + c2 * s;
          if (!dissolveFn(Math.floor(pxX / s), gy)) { continue; }
          var hex2 = resolveSpriteHex(ch2, flash, muted);
          if (hex2 !== lastColor) {
            ctx.fillStyle = hex2;
            lastColor = hex2;
          }
          ctx.fillRect(pxX, py, s, s);
        }
      }
    }

    return { x: bx, y: by, w: cols * s, h: rows * s, scale: s };
  }

  function resolveShellBox(x, y, w, h, px) {
    var s = Math.max(1, toRoundInt(px || 1));
    if (w > 0 && h > 0) {
      var maxFit = Math.max(1, Math.min(Math.floor(w / SHELL_W), Math.floor(h / SHELL_H)));
      if (s > maxFit) { s = maxFit; }
    }
    var drawW = SHELL_W * s;
    var drawH = SHELL_H * s;
    var dx = w > 0 ? Math.floor(x + (w - drawW) / 2) : toRoundInt(x);
    var dy = h > 0 ? Math.floor(y + (h - drawH) / 2) : toRoundInt(y);
    return { dx: dx, dy: dy, s: s };
  }

  function drawLiveShell(ctx, x, y, w, h, px, opts) {
    var box = resolveShellBox(x, y, w, h, px);
    return plotMatrix(ctx, LIVE_SHELL_13X24, box.dx, box.dy, box.s, opts);
  }

  function drawBlankShell(ctx, x, y, w, h, px, opts) {
    var box = resolveShellBox(x, y, w, h, px);
    return plotMatrix(ctx, BLANK_SHELL_13X24, box.dx, box.dy, box.s, opts);
  }

  function drawMiniShellIcon(ctx, x, y, px, isLive, opts) {
    var s = Math.max(1, toRoundInt(px || 1));
    return plotMatrix(ctx, isLive ? LIVE_ICON_7X12 : BLANK_ICON_7X12, x, y, s, opts);
  }

  /* ==========================================================================
   * 6. BAYER-8x8 & CLIPPED INTEGER RASTERIZER (ALTAR, FINIALS, SIGIL, SPARKS)
   * ========================================================================== */
  function bayerPass(gx, gy, density) {
    if (density <= 0) { return false; }
    if (density >= 1) { return true; }
    var ix = (gx | 0) & 7;
    var iy = (gy | 0) & 7;
    return density > BAYER_8X8[(iy << 3) | ix];
  }

  function fillBayerRect(ctx, x, y, w, h, step, density, color) {
    var d = clamp01(density);
    if (!ctx || d <= 0) { return; }

    var x0 = toInt(x);
    var y0 = toInt(y);
    var rw = toInt(w);
    var rh = toInt(h);
    if (rw <= 0 || rh <= 0) { return; }

    var s = Math.max(1, toInt(step) || 1);
    if (color) { ctx.fillStyle = color; }

    if (d >= 1) {
      ctx.fillRect(x0, y0, rw, rh);
      return;
    }

    var x1 = x0 + rw;
    var y1 = y0 + rh;
    var gxStart = Math.floor(x0 / s);
    var gyStart = Math.floor(y0 / s);

    for (var py = y0, gy = gyStart; py < y1; py += s, gy += 1) {
      var ch = Math.min(s, y1 - py);
      var runStart = -1;
      for (var px = x0, gx = gxStart; px < x1; px += s, gx += 1) {
        if (bayerPass(gx, gy, d)) {
          if (runStart < 0) { runStart = px; }
        } else if (runStart >= 0) {
          ctx.fillRect(runStart, py, px - runStart, ch);
          runStart = -1;
        }
      }
      if (runStart >= 0) {
        ctx.fillRect(runStart, py, x1 - runStart, ch);
      }
    }
  }

  function fillClipped(ctx, x, y, w, h, color, clip, density, step) {
    var x0 = toInt(x);
    var y0 = toInt(y);
    var x1 = x0 + toInt(w);
    var y1 = y0 + toInt(h);
    if (clip) {
      if (x0 < clip.x) { x0 = clip.x; }
      if (y0 < clip.y) { y0 = clip.y; }
      if (x1 > clip.x + clip.w) { x1 = clip.x + clip.w; }
      if (y1 > clip.y + clip.h) { y1 = clip.y + clip.h; }
    }
    var rw = x1 - x0;
    var rh = y1 - y0;
    if (rw <= 0 || rh <= 0) { return; }
    if (density >= 1) {
      ctx.fillStyle = color;
      ctx.fillRect(x0, y0, rw, rh);
    } else if (density > 0) {
      fillBayerRect(ctx, x0, y0, rw, rh, step, density, color);
    }
  }

  function drawDottedBorder(ctx, x, y, w, h, color, clip, density, step) {
    var ix = toInt(x);
    var iy = toInt(y);
    var iw = toInt(w);
    var ih = toInt(h);
    if (iw < 2 || ih < 2) { return; }
    for (var dx = 0; dx < iw; dx += 3) {
      fillClipped(ctx, ix + dx, iy, 1, 1, color, clip, density, step);
      fillClipped(ctx, ix + dx, iy + ih - 1, 1, 1, color, clip, density, step);
    }
    for (var dy = 2; dy < ih - 1; dy += 3) {
      fillClipped(ctx, ix, iy + dy, 1, 1, color, clip, density, step);
      fillClipped(ctx, ix + iw - 1, iy + dy, 1, 1, color, clip, density, step);
    }
  }

  function drawSteppedOctagonFill(ctx, x, y, w, h, chamfer, color, clip, density, step) {
    var c = Math.max(0, Math.min(toInt(chamfer), Math.floor(Math.min(w, h) / 4)));
    if (c < 2) {
      fillClipped(ctx, x, y, w, h, color, clip, density, step);
      return;
    }
    var s1 = Math.max(1, Math.floor(c / 3));
    var s2 = Math.max(1, Math.floor((c * 2) / 3));

    fillClipped(ctx, x + c,  y,          w - 2 * c,  s1,      color, clip, density, step);
    fillClipped(ctx, x + s2, y + s1,     w - 2 * s2, s2 - s1, color, clip, density, step);
    fillClipped(ctx, x + s1, y + s2,     w - 2 * s1, c - s2,  color, clip, density, step);
    fillClipped(ctx, x,      y + c,      w,          h - 2 * c, color, clip, density, step);
    fillClipped(ctx, x + s1, y + h - c,  w - 2 * s1, c - s2,  color, clip, density, step);
    fillClipped(ctx, x + s2, y + h - s2, w - 2 * s2, s2 - s1, color, clip, density, step);
    fillClipped(ctx, x + c,  y + h - s1, w - 2 * c,  s1,      color, clip, density, step);
  }

  function drawDiamond(ctx, cx, cy, r, color, filled, clip, density, step) {
    var rad = toInt(r);
    if (rad < 0) { return; }
    for (var dy = -rad; dy <= rad; dy++) {
      var span = rad - Math.abs(dy);
      if (filled || span === 0) {
        fillClipped(ctx, cx - span, cy + dy, span * 2 + 1, 1, color, clip, density, step);
      } else {
        fillClipped(ctx, cx - span, cy + dy, 1, 1, color, clip, density, step);
        fillClipped(ctx, cx + span, cy + dy, 1, 1, color, clip, density, step);
      }
    }
  }

  function drawCornerFinial(ctx, ox, oy, dirX, dirY, size, clip, density, step) {
    var mat = toInt(size) >= 18 ? CORNER_FINIAL_19 : CORNER_FINIAL_11;
    var n = mat.length;
    for (var r = 0; r < n; r++) {
      var row = mat[r];
      for (var c = 0; c < n; c++) {
        var ch = row.charAt(c);
        if (ch === '.') { continue; }
        var px = dirX > 0 ? (ox + c) : (ox - c);
        var py = dirY > 0 ? (oy + r) : (oy - r);
        fillClipped(ctx, px, py, 1, 1, FINIAL_COL[ch], clip, density, step);
      }
    }
  }

  function drawMeridianCrests(ctx, fx, fy, fw, fh, cx, clip, density, step, jewelAlt) {
    var crestR = fw >= 480 ? 5 : 4;
    var wingW = fw >= 480 ? 38 : 22;
    var tier2W = Math.floor(wingW * 0.65);
    var tier3W = Math.floor(wingW * 0.85);
    var jewelCol = jewelAlt ? PALETTE.GRAY_LIGHT : PALETTE.WHITE;

    /* Top Occult Meridian Crown (3-tier ziggurat wings + diamond oculus + satellite pips) */
    fillClipped(ctx, cx - wingW, fy - 1, wingW * 2 + 1, 4, PALETTE.BLACK, clip, density, step);
    fillClipped(ctx, cx - wingW, fy, wingW - crestR - 3, 2, PALETTE.WHITE, clip, density, step);
    fillClipped(ctx, cx + crestR + 4, fy, wingW - crestR - 3, 2, PALETTE.WHITE, clip, density, step);
    fillClipped(ctx, cx - tier2W, fy - 2, tier2W * 2 + 1, 1, PALETTE.GRAY_LIGHT, clip, density, step);
    fillClipped(ctx, cx - tier3W, fy + 3, tier3W * 2 + 1, 1, PALETTE.GRAY_DARK, clip, density, step);

    drawDiamond(ctx, cx, fy + 1, crestR + 2, PALETTE.BLACK, true, clip, density, step);
    drawDiamond(ctx, cx, fy + 1, crestR, PALETTE.WHITE, false, clip, density, step);
    if (crestR >= 4) {
      drawDiamond(ctx, cx, fy + 1, crestR - 2, PALETTE.GRAY_LIGHT, false, clip, density, step);
    }
    fillClipped(ctx, cx, fy, 1, 3, jewelCol, clip, density, step);

    var satOff = crestR + 6;
    drawDiamond(ctx, cx - satOff, fy + 1, 2, PALETTE.BLACK, true, clip, density, step);
    drawDiamond(ctx, cx + satOff, fy + 1, 2, PALETTE.BLACK, true, clip, density, step);
    drawDiamond(ctx, cx - satOff, fy + 1, 1, PALETTE.GRAY_LIGHT, true, clip, density, step);
    drawDiamond(ctx, cx + satOff, fy + 1, 1, PALETTE.GRAY_LIGHT, true, clip, density, step);

    /* Bottom Meridian Corbel Anchor (inverted 2-tier corbel + hollow lozenge + plumb needle) */
    var botY = fy + fh - 1;
    var corbelW = Math.floor(wingW * 0.55);
    var botR = Math.max(2, crestR - 1);
    fillClipped(ctx, cx - wingW, botY - 1, wingW * 2 + 1, 3, PALETTE.BLACK, clip, density, step);
    fillClipped(ctx, cx - wingW, botY - 1, wingW - botR - 3, 2, PALETTE.WHITE, clip, density, step);
    fillClipped(ctx, cx + botR + 4, botY - 1, wingW - botR - 3, 2, PALETTE.WHITE, clip, density, step);
    fillClipped(ctx, cx - corbelW, botY + 2, corbelW * 2 + 1, 1, PALETTE.GRAY_MID, clip, density, step);

    drawDiamond(ctx, cx, botY, botR + 1, PALETTE.BLACK, true, clip, density, step);
    drawDiamond(ctx, cx, botY, botR, PALETTE.WHITE, false, clip, density, step);
    fillClipped(ctx, cx, botY, 1, 1, jewelCol, clip, density, step);
    fillClipped(ctx, cx, botY - botR - 3, 1, 3, PALETTE.GRAY_MID, clip, density, step);
  }

  function drawObsidianShroud(ctx, layout, openProgress, dissolveDensity, jewelAlt) {
    var b = layout.bounds;
    var open = clamp01(openProgress);
    var density = clamp01(dissolveDensity);
    if (open <= 0 || density <= 0 || b.w <= 0 || b.h <= 0) { return; }

    var clip = b;
    var step = Math.max(1, Math.min(3, layout.px || 1));
    var moat = layout.moat;
    var bw = Math.max(2, Math.min(3, Math.floor(layout.frame / 3) || 2));
    var cx = layout.slabCx;

    /* Pure stepped-octagon #000000 staging shroud (preserves chamfered silhouette in Act 4B) */
    var outerChamfer = Math.min(12, Math.max(6, moat + 4));
    drawSteppedOctagonFill(ctx, b.x, b.y, b.w, b.h, outerChamfer, PALETTE.BLACK, clip, density, step);

    /* Chamfer-inset ordered Bayer-8x8 ceremonial veil fringe along straight octagon edges */
    var fringe = Math.min(moat, 3);
    if (fringe >= 2 && b.w > outerChamfer * 2 + 4 && b.h > outerChamfer * 2 + 4) {
      fillBayerRect(ctx, b.x + outerChamfer, b.y, b.w - outerChamfer * 2, fringe, step, 0.5 * density, PALETTE.BLACK);
      fillBayerRect(ctx, b.x + outerChamfer, b.y + b.h - fringe, b.w - outerChamfer * 2, fringe, step, 0.5 * density, PALETTE.BLACK);
      fillBayerRect(ctx, b.x, b.y + outerChamfer, fringe, b.h - outerChamfer * 2, step, 0.5 * density, PALETTE.BLACK);
      fillBayerRect(ctx, b.x + b.w - fringe, b.y + outerChamfer, fringe, b.h - outerChamfer * 2, step, 0.5 * density, PALETTE.BLACK);
    }

    var fx = b.x + moat;
    var fy = b.y + moat;
    var fw = b.w - 2 * moat;
    var fh = b.h - 2 * moat;
    if (fw < 16 || fh < 16) { return; }

    var notch = Math.min(6, Math.max(3, bw + 2));

    fillClipped(ctx, fx + notch, fy, fw - 2 * notch, bw, PALETTE.WHITE, clip, density, step);
    fillClipped(ctx, fx + notch, fy + fh - bw, fw - 2 * notch, bw, PALETTE.WHITE, clip, density, step);
    fillClipped(ctx, fx, fy + notch, bw, fh - 2 * notch, PALETTE.WHITE, clip, density, step);
    fillClipped(ctx, fx + fw - bw, fy + notch, bw, fh - 2 * notch, PALETTE.WHITE, clip, density, step);

    for (var nc = 0; nc < notch; nc++) {
      fillClipped(ctx, fx + notch - nc, fy + nc, bw, 1, PALETTE.WHITE, clip, density, step);
      fillClipped(ctx, fx + fw - notch - bw + nc, fy + nc, bw, 1, PALETTE.WHITE, clip, density, step);
      fillClipped(ctx, fx + notch - nc, fy + fh - 1 - nc, bw, 1, PALETTE.WHITE, clip, density, step);
      fillClipped(ctx, fx + fw - notch - bw + nc, fy + fh - 1 - nc, bw, 1, PALETTE.WHITE, clip, density, step);
    }

    var gutter = bw + 2;
    var ix = fx + gutter;
    var iy = fy + gutter;
    var iw = fw - 2 * gutter;
    var ih = fh - 2 * gutter;
    if (iw > 8 && ih > 8) {
      fillClipped(ctx, ix, iy, iw, 1, PALETTE.GRAY_MID, clip, density, step);
      fillClipped(ctx, ix, iy + ih - 1, iw, 1, PALETTE.GRAY_MID, clip, density, step);
      fillClipped(ctx, ix, iy, 1, ih, PALETTE.GRAY_MID, clip, density, step);
      fillClipped(ctx, ix + iw - 1, iy, 1, ih, PALETTE.GRAY_MID, clip, density, step);
    }

    var finInset = bw + 2;
    var finSize = Math.min(layout.finialPx, Math.floor(Math.min(fw, fh) / 4));
    drawCornerFinial(ctx, fx + finInset, fy + finInset, 1, 1, finSize, clip, density, step);
    drawCornerFinial(ctx, fx + fw - 1 - finInset, fy + finInset, -1, 1, finSize, clip, density, step);
    drawCornerFinial(ctx, fx + finInset, fy + fh - 1 - finInset, 1, -1, finSize, clip, density, step);
    drawCornerFinial(ctx, fx + fw - 1 - finInset, fy + fh - 1 - finInset, -1, -1, finSize, clip, density, step);

    drawMeridianCrests(ctx, fx, fy, fw, fh, cx, clip, density, step, jewelAlt);
  }

  /* Standalone Act 1 Parting Twin-Gate Shutters (called strictly AFTER meridian backdrop) */
  function drawAct1Shutters(ctx, layout, openProgress) {
    var open = clamp01(openProgress);
    if (open >= 1) { return; }

    var b = layout.bounds;
    var clip = b;
    var step = Math.max(1, Math.min(3, layout.px || 1));
    var moat = layout.moat;
    var bw = Math.max(2, Math.min(3, Math.floor(layout.frame / 3) || 2));
    var cx = layout.slabCx;

    var fx = b.x + moat;
    var fy = b.y + moat;
    var fw = b.w - 2 * moat;
    var fh = b.h - 2 * moat;
    var gutter = bw + 2;
    var ix = fx + gutter;
    var iy = fy + gutter;
    var iw = fw - 2 * gutter;
    var ih = fh - 2 * gutter;
    if (iw <= 8 || ih <= 8) { return; }

    var halfInner = Math.floor(iw / 2);
    var shutterW = Math.max(0, Math.floor(halfInner * (1 - open)));
    if (shutterW > 0 && ih > 4) {
      var leftX = ix;
      var rightX = ix + iw - shutterW;

      /* Solid fluted obsidian gate leaves */
      fillClipped(ctx, leftX, iy, shutterW, ih, PALETTE.BLACK, clip, 1, step);
      fillClipped(ctx, rightX, iy, shutterW, ih, PALETTE.BLACK, clip, 1, step);

      /* Bold #FFFFFF 2px stepped leading bevels + #888888 secondary accent rail */
      fillClipped(ctx, leftX + shutterW - 2, iy, 2, ih, PALETTE.WHITE, clip, 1, step);
      fillClipped(ctx, rightX, iy, 2, ih, PALETTE.WHITE, clip, 1, step);
      if (shutterW >= 6) {
        fillClipped(ctx, leftX + shutterW - 5, iy + 4, 1, ih - 8, PALETTE.GRAY_LIGHT, clip, 1, step);
        fillClipped(ctx, rightX + 4, iy + 4, 1, ih - 8, PALETTE.GRAY_LIGHT, clip, 1, step);
      }

      /* Vertical Art Deco fluting across shutter armor */
      for (var fl = 8; fl < shutterW - 6; fl += 6) {
        fillClipped(ctx, leftX + fl, iy + 4, 1, ih - 8, PALETTE.GRAY_DARK, clip, 1, step);
        fillClipped(ctx, rightX + shutterW - 1 - fl, iy + 4, 1, ih - 8, PALETTE.GRAY_DARK, clip, 1, step);
      }

      /* Crisp Bayer-8x8 parting ritual veil curtain along aperture edges */
      var veilW = Math.min(20, Math.max(6, Math.floor(halfInner * 0.16)));
      var veilDensity = clamp01(0.45 * (1 - open) + 0.18);
      var lVeilW = Math.min(veilW, Math.max(0, cx - (leftX + shutterW)));
      if (lVeilW > 0) {
        fillBayerRect(ctx, leftX + shutterW, iy, lVeilW, ih, step, veilDensity, PALETTE.BLACK);
      }
      var rVeilX = Math.max(cx, rightX - veilW);
      var rVeilW = Math.max(0, rightX - rVeilX);
      if (rVeilW > 0) {
        fillBayerRect(ctx, rVeilX, iy, rVeilW, ih, step, veilDensity, PALETTE.BLACK);
      }
    }

    /* Retracting North/South Meridian Lock Bolts during early summoning */
    if (open < 0.55) {
      var boltFrac = 1 - open / 0.55;
      var boltLen = Math.max(4, Math.floor((ih * 0.26) * boltFrac));
      fillClipped(ctx, cx - 1, iy, 3, boltLen, PALETTE.WHITE, clip, 1, step);
      fillClipped(ctx, cx - 1, iy + ih - boltLen, 3, boltLen, PALETTE.WHITE, clip, 1, step);
    }
  }

  /* Occult Meridian Sigil Backdrop — strictly clipped inside Cartridge Bay (0 text bleed) */
  function drawOccultMeridianBackdrop(ctx, layout, density) {
    if (density <= 0) { return; }
    var b = layout.bounds;
    var bw = Math.max(2, Math.min(3, Math.floor(layout.frame / 3) || 2));
    var inset = layout.moat + bw + 4;
    var ix = b.x + inset;
    var iw = b.w - 2 * inset;

    /* Strictly constrain Y to the Cartridge Alcove Bay between top & bottom dividers */
    var bayTop = Math.max(b.y + inset, layout.ruleTopCy + 5);
    var bayBot = Math.min(b.y + b.h - inset, layout.ruleBotCy - 5);
    var ih = bayBot - bayTop;
    if (iw < 24 || ih < 20) { return; }

    var rcx = layout.slabCx;
    var rcy = bayTop + Math.floor(ih / 2);

    var innerClip = { x: ix, y: bayTop, w: iw, h: ih };
    var col = PALETTE.GRAY_DARK;
    var step = Math.max(1, Math.min(3, layout.px || 1));

    var maxRx = Math.floor(iw / 2) - 4;
    var maxRy = Math.floor(ih / 2) - 2;

    for (var x = rcx - maxRx; x <= rcx + maxRx; x += 4) {
      if (Math.abs(x - rcx) > 6) {
        fillClipped(ctx, x, rcy, 1, 1, col, innerClip, density, step);
      }
    }
    for (var y = rcy - maxRy; y <= rcy + maxRy; y += 4) {
      if (Math.abs(y - rcy) > 6) {
        fillClipped(ctx, rcx, y, 1, 1, col, innerClip, density, step);
      }
    }

    var outerR = Math.max(12, Math.min(Math.floor(iw * 0.34), Math.floor(ih * 0.44)));
    var radii = [outerR, Math.max(8, Math.floor(outerR * 0.62))];

    for (var ri = 0; ri < radii.length; ri++) {
      var r = radii[ri];
      var flat = Math.max(4, Math.floor(r * 0.42));
      var diag = r - flat;

      fillClipped(ctx, rcx - flat, rcy - r, flat * 2 + 1, 1, col, innerClip, density, step);
      fillClipped(ctx, rcx - flat, rcy + r, flat * 2 + 1, 1, col, innerClip, density, step);
      fillClipped(ctx, rcx - r, rcy - flat, 1, flat * 2 + 1, col, innerClip, density, step);
      fillClipped(ctx, rcx + r, rcy - flat, 1, flat * 2 + 1, col, innerClip, density, step);

      for (var d = 1; d < diag; d++) {
        fillClipped(ctx, rcx - flat - d, rcy - r + d, 1, 1, col, innerClip, density, step);
        fillClipped(ctx, rcx + flat + d, rcy - r + d, 1, 1, col, innerClip, density, step);
        fillClipped(ctx, rcx - flat - d, rcy + r - d, 1, 1, col, innerClip, density, step);
        fillClipped(ctx, rcx + flat + d, rcy + r - d, 1, 1, col, innerClip, density, step);
      }
    }

    var diaR = Math.max(6, Math.floor(outerR * 0.34));
    drawDiamond(ctx, rcx, rcy, diaR, col, false, innerClip, density, step);
    fillClipped(ctx, rcx - 1, rcy - 1, 3, 3, col, innerClip, density, step);
  }

  /* Double-Flute Header Lintel Wings (plus compact diamond studs for RELOAD titles) */
  function drawHeaderWings(ctx, layout, density, step) {
    var hb = layout.headerBox;
    var inner = layout.innerBox;
    if (inner.w <= 0) { return; }

    var wingCy = hb.y + Math.floor(hb.h / 2);
    var clip = layout.bounds;
    var moat = 10;
    var edgePad = 6;
    var leftStart = inner.x + edgePad;
    var leftEnd = hb.x - moat;
    var rightStart = hb.x + hb.w + moat;
    var rightEnd = inner.x + inner.w - edgePad;

    if (hb.w / inner.w < 0.66) {
      if (leftEnd - leftStart >= 14) {
        var lSpan = leftEnd - leftStart;
        fillClipped(ctx, leftStart, wingCy, lSpan - 4, 1, PALETTE.GRAY_LIGHT, clip, density, step);
        fillClipped(ctx, leftStart + 4, wingCy - 2, Math.max(0, lSpan - 12), 1, PALETTE.GRAY_DARK, clip, density, step);
        fillClipped(ctx, leftStart + 4, wingCy + 2, Math.max(0, lSpan - 12), 1, PALETTE.GRAY_DARK, clip, density, step);
        drawDiamond(ctx, leftEnd - 2, wingCy, 1, PALETTE.WHITE, true, clip, density, step);
        if (layout.px >= 3) { fillClipped(ctx, leftEnd - 2, wingCy, 1, 1, PALETTE.BLACK, clip, density, step); }
      }
      if (rightEnd - rightStart >= 14) {
        var rSpan = rightEnd - rightStart;
        fillClipped(ctx, rightStart + 4, wingCy, rSpan - 4, 1, PALETTE.GRAY_LIGHT, clip, density, step);
        fillClipped(ctx, rightStart + 8, wingCy - 2, Math.max(0, rSpan - 12), 1, PALETTE.GRAY_DARK, clip, density, step);
        fillClipped(ctx, rightStart + 8, wingCy + 2, Math.max(0, rSpan - 12), 1, PALETTE.GRAY_DARK, clip, density, step);
        drawDiamond(ctx, rightStart + 2, wingCy, 1, PALETTE.WHITE, true, clip, density, step);
        if (layout.px >= 3) { fillClipped(ctx, rightStart + 2, wingCy, 1, 1, PALETTE.BLACK, clip, density, step); }
      }
    } else if (hb.x - inner.x >= 8 && (inner.x + inner.w) - (hb.x + hb.w) >= 8) {
      /* Compact ceremonial diamond studs flanking wide RELOAD titles */
      drawDiamond(ctx, hb.x - 6, wingCy, 1, PALETTE.WHITE, true, clip, density, step);
      drawDiamond(ctx, hb.x + hb.w + 5, wingCy, 1, PALETTE.WHITE, true, clip, density, step);
    }
  }

  /* Crisp Stepped Altar-Niche End Brackets when chamber is sparse (N = 2..4) */
  function drawSparseRackBrackets(ctx, layout, density, step) {
    var rb = layout.rackBox;
    var inner = layout.innerBox;
    if (inner.w <= 0 || rb.w / inner.w >= 0.62) { return; }

    var moat = 16;
    var leftX = rb.x - moat;
    var rightX = rb.x + rb.w + moat;
    if (leftX < inner.x + 6 || rightX > inner.x + inner.w - 6) { return; }

    var arm = Math.min(10, Math.floor(rb.h * 0.22));
    var clip = layout.bounds;
    var midY = rb.y + Math.floor(rb.h / 2);

    /* Left stepped bracket [ */
    fillClipped(ctx, leftX, rb.y + 4, 1, Math.max(4, rb.h - 8), PALETTE.GRAY_MID, clip, density, step);
    fillClipped(ctx, leftX, rb.y + 4, arm, 1, PALETTE.GRAY_LIGHT, clip, density, step);
    fillClipped(ctx, leftX, rb.y + rb.h - 5, arm, 1, PALETTE.GRAY_LIGHT, clip, density, step);
    drawDiamond(ctx, leftX - 3, midY, 1, PALETTE.GRAY_MID, true, clip, density, step);

    /* Right stepped bracket ] */
    fillClipped(ctx, rightX, rb.y + 4, 1, Math.max(4, rb.h - 8), PALETTE.GRAY_MID, clip, density, step);
    fillClipped(ctx, rightX - arm + 1, rb.y + 4, arm, 1, PALETTE.GRAY_LIGHT, clip, density, step);
    fillClipped(ctx, rightX - arm + 1, rb.y + rb.h - 5, arm, 1, PALETTE.GRAY_LIGHT, clip, density, step);
    drawDiamond(ctx, rightX + 3, midY, 1, PALETTE.GRAY_MID, true, clip, density, step);
  }

  /* Tapered Art Deco Spear & Triple-Diamond Sacred Divider */
  function drawSacredDivider(ctx, layout, ruleCy, density) {
    var inner = layout.innerBox;
    var clip = layout.bounds;
    var step = Math.max(1, Math.min(3, layout.px || 1));
    var cx = layout.slabCx;
    var diaR = layout.px >= 3 ? 4 : 3;

    fillClipped(ctx, inner.x, ruleCy - 1, 2, 2, PALETTE.GRAY_MID, clip, density, step);
    fillClipped(ctx, inner.x + inner.w - 2, ruleCy - 1, 2, 2, PALETTE.GRAY_MID, clip, density, step);
    fillClipped(ctx, inner.x + 3, ruleCy, Math.max(0, inner.w - 6), 1, PALETTE.GRAY_LIGHT, clip, density, step);

    var coreInset = Math.floor(inner.w * 0.14);
    fillClipped(ctx, inner.x + coreInset, ruleCy, Math.max(0, inner.w - coreInset * 2), 1, PALETTE.WHITE, clip, density, step);
    var bevelHalf = Math.min(48, Math.floor(inner.w * 0.22));
    fillClipped(ctx, cx - bevelHalf, ruleCy - 1, bevelHalf * 2 + 1, 1, PALETTE.WHITE, clip, density, step);
    fillClipped(ctx, inner.x + 10, ruleCy + 2, Math.max(0, inner.w - 20), 1, PALETTE.GRAY_DARK, clip, density, step);

    var moatHalf = diaR + 9;
    fillClipped(ctx, cx - moatHalf, ruleCy - 2, moatHalf * 2 + 1, 5, PALETTE.BLACK, clip, density, step);
    drawDiamond(ctx, cx, ruleCy, diaR + 1, PALETTE.BLACK, true, clip, density, step);
    drawDiamond(ctx, cx, ruleCy, diaR, PALETTE.WHITE, false, clip, density, step);
    fillClipped(ctx, cx, ruleCy, 1, 1, PALETTE.WHITE, clip, density, step);
    drawDiamond(ctx, cx - diaR - 5, ruleCy, 1, PALETTE.GRAY_LIGHT, true, clip, density, step);
    drawDiamond(ctx, cx + diaR + 5, ruleCy, 1, PALETTE.GRAY_LIGHT, true, clip, density, step);
  }

  function drawCounterDivider(ctx, liveBox, blankBox, clip, density, step) {
    var gap = blankBox.x - (liveBox.x + liveBox.w);
    if (gap < 10) { return; }
    var mx = Math.floor((liveBox.x + liveBox.w + blankBox.x) / 2);
    var topY = Math.min(liveBox.y, blankBox.y) + 2;
    var botY = Math.max(liveBox.y + liveBox.h, blankBox.y + blankBox.h) - 2;
    var h = botY - topY;
    if (h < 10) { return; }
    var cy = topY + Math.floor(h / 2);

    fillClipped(ctx, mx, topY, 1, h, PALETTE.GRAY_DARK, clip, density, step);
    fillClipped(ctx, mx - 1, topY, 3, 1, PALETTE.GRAY_MID, clip, density, step);
    fillClipped(ctx, mx - 1, botY - 1, 3, 1, PALETTE.GRAY_MID, clip, density, step);
    drawDiamond(ctx, mx, cy, 2, PALETTE.BLACK, true, clip, density, step);
    drawDiamond(ctx, mx, cy, 1, PALETTE.GRAY_LIGHT, true, clip, density, step);
  }

  function drawConsecrationSpark(ctx, box, px, localT) {
    var t = clamp01(localT);
    if (t <= 0 || t >= 1) { return; }

    var bx = toInt(box.x);
    var by = toInt(box.y);
    var bw = toInt(box.w);
    var bh = toInt(box.h);
    if (bw <= 0 || bh <= 0) { return; }

    var u = Math.max(1, toInt(px) || 1);
    var clip = { x: bx, y: by, w: bw, h: bh };
    var cx = bx + Math.floor(bw / 2);
    var cy = by + Math.floor(bh / 2);

    var isLive = box.kind === 'live';
    var accent = isLive ? PALETTE.CRIMSON : PALETTE.WHITE;
    var core = PALETTE.WHITE;

    if (t < 0.32) {
      var r1 = Math.max(u * 2, Math.floor(Math.min(bw, bh) * 0.22));
      drawDiamond(ctx, cx, cy, r1, accent, true, clip, 1, u);
      fillClipped(ctx, cx - u, cy - u, u * 2, u * 2, core, clip, 1, u);
    } else if (t < 0.70) {
      var armX = Math.max(u * 2, Math.floor(bw * 0.46));
      var armY = Math.max(u * 2, Math.floor(bh * 0.44));
      var thick = Math.max(1, u);

      fillClipped(ctx, cx - armX, cy - Math.floor(thick / 2), armX * 2, thick, accent, clip, 1, u);
      fillClipped(ctx, cx - Math.floor(thick / 2), cy - armY, thick, armY * 2, accent, clip, 1, u);

      var innerX = Math.max(u, Math.floor(armX * 0.55));
      var innerY = Math.max(u, Math.floor(armY * 0.55));
      fillClipped(ctx, cx - innerX, cy - Math.floor(thick / 2), innerX * 2, thick, core, clip, 1, u);
      fillClipped(ctx, cx - Math.floor(thick / 2), cy - innerY, thick, innerY * 2, core, clip, 1, u);

      var dOff = Math.max(u * 2, Math.floor(Math.min(bw, bh) * 0.24));
      fillClipped(ctx, cx - dOff - u, cy - dOff - u, u, u, core, clip, 1, u);
      fillClipped(ctx, cx + dOff,     cy - dOff - u, u, u, core, clip, 1, u);
      fillClipped(ctx, cx - dOff - u, cy + dOff,     u, u, core, clip, 1, u);
      fillClipped(ctx, cx + dOff,     cy + dOff,     u, u, core, clip, 1, u);
    } else {
      var frac = (t - 0.70) / 0.30;
      var spreadX = Math.floor(bw * (0.28 + 0.18 * frac));
      var spreadY = Math.floor(bh * (0.28 + 0.18 * frac));
      var tick = Math.max(1, u);

      fillClipped(ctx, cx - spreadX, cy - Math.floor(tick / 2), tick * 2, tick, accent, clip, 1, u);
      fillClipped(ctx, cx + spreadX - tick * 2, cy - Math.floor(tick / 2), tick * 2, tick, accent, clip, 1, u);
      fillClipped(ctx, cx - Math.floor(tick / 2), cy - spreadY, tick, tick * 2, core, clip, 1, u);
      fillClipped(ctx, cx - Math.floor(tick / 2), cy + spreadY - tick * 2, tick, tick * 2, core, clip, 1, u);
    }
  }

  /* ==========================================================================
   * 7. STRICT-INTEGER 6-VIEWPORT GEOMETRY & SYMMETRIC SHELL RACK LAYOUT
   * ========================================================================== */
  var TIER_SPECS = Object.freeze({
    'compact-mobile': Object.freeze({
      k: 2, shellGapX: 14, shellGapY: 14,
      sTitle: 2, sCounter: 2, iconGap: 6, counterGapX: 16, counterPadX: 10, counterPadY: 6,
      padX: 24, padY: 26, moat: 8, frame: 6, ruleH: 4,
      gapTR: 10, gapRR: 14, gapKR: 14, gapRC: 12,
      minInnerW: 288, finialBase: 11, finialScale: 1
    }),
    'standard-mobile': Object.freeze({
      k: 2, shellGapX: 16, shellGapY: 16,
      sTitle: 2, sCounter: 2, iconGap: 6, counterGapX: 18, counterPadX: 10, counterPadY: 6,
      padX: 26, padY: 28, moat: 8, frame: 6, ruleH: 4,
      gapTR: 12, gapRR: 16, gapKR: 16, gapRC: 12,
      minInnerW: 300, finialBase: 11, finialScale: 1
    }),
    'large-mobile': Object.freeze({
      k: 2, shellGapX: 18, shellGapY: 18,
      sTitle: 2, sCounter: 2, iconGap: 8, counterGapX: 22, counterPadX: 12, counterPadY: 8,
      padX: 30, padY: 30, moat: 8, frame: 6, ruleH: 4,
      gapTR: 12, gapRR: 18, gapKR: 18, gapRC: 14,
      minInnerW: 324, finialBase: 11, finialScale: 1
    }),
    'tablet': Object.freeze({
      k: 3, shellGapX: 24, shellGapY: 22,
      sTitle: 3, sCounter: 3, iconGap: 10, counterGapX: 28, counterPadX: 14, counterPadY: 8,
      padX: 38, padY: 36, moat: 8, frame: 9, ruleH: 6,
      gapTR: 16, gapRR: 24, gapKR: 24, gapRC: 16,
      minInnerW: 440, finialBase: 19, finialScale: 1
    }),
    'desktop-std': Object.freeze({
      k: 3, shellGapX: 24, shellGapY: 16,
      sTitle: 3, sCounter: 3, iconGap: 10, counterGapX: 28, counterPadX: 14, counterPadY: 6,
      padX: 42, padY: 26, moat: 6, frame: 9, ruleH: 6,
      gapTR: 12, gapRR: 16, gapKR: 16, gapRC: 12,
      minInnerW: 460, finialBase: 11, finialScale: 1
    }),
    'desktop-wide': Object.freeze({
      k: 4, shellGapX: 36, shellGapY: 28,
      sTitle: 4, sCounter: 4, iconGap: 14, counterGapX: 40, counterPadX: 20, counterPadY: 10,
      padX: 60, padY: 48, moat: 10, frame: 12, ruleH: 8,
      gapTR: 20, gapRR: 28, gapKR: 28, gapRC: 20,
      minInnerW: 660, finialBase: 19, finialScale: 1
    })
  });

  function decomposeShellRows(total) {
    var n = Math.max(1, total | 0);
    if (n <= 6) {
      return { rows: 1, topCols: n, botCols: 0 };
    }
    return {
      rows: 2,
      topCols: Math.floor((n + 1) / 2),
      botCols: Math.floor(n / 2)
    };
  }

  function computeLayout(normGeom, normPayload) {
    var W = normGeom.width;
    var H = normGeom.height;
    var sr = normGeom.safeRect;
    var base = TIER_SPECS[normGeom.tier] || TIER_SPECS['desktop-std'];

    var total = normPayload.total;
    var live = normPayload.live;
    var blank = normPayload.blank;
    var isReload = normPayload.isReload;

    var titleText = isReload ? ('RELOAD \u00B7 ' + total + ' SHELLS') : (total + ' SHELLS');
    var liveText = live + ' LIVE';
    var blankText = blank + ' BLANK';

    var rowPlan = decomposeShellRows(total);
    var rows = rowPlan.rows;
    var topCols = rowPlan.topCols;
    var botCols = rowPlan.botCols;

    var k = base.k;
    /* Widen inter-shell gap ~1.35x for sparse chambers (total <= 3) */
    var shellGapX = total <= 3 ? Math.round(base.shellGapX * 1.35) : base.shellGapX;
    var shellGapY = base.shellGapY;
    var sTitle = base.sTitle;
    var sCounter = base.sCounter;
    var iconGap = base.iconGap;
    var counterGapX = base.counterGapX;
    var counterPadX = base.counterPadX;
    var counterPadY = base.counterPadY;
    var padX = base.padX;
    var padY = base.padY;
    var moat = base.moat;
    var frame = base.frame;
    var ruleH = base.ruleH;
    var gapTR = base.gapTR;
    var gapRR = base.gapRR;
    var gapKR = base.gapKR;
    var gapRC = base.gapRC;
    var minInnerW = base.minInnerW;
    var finialScale = base.finialScale;

    var boundLeft = Math.max(sr.x + (sr.w >= 40 ? 4 : 0), Math.min(10, sr.x + Math.floor(sr.w * 0.05)));
    var boundRight = Math.min(sr.x + sr.w - (sr.w >= 40 ? 4 : 0), Math.max(W - 10, sr.x + sr.w - Math.floor(sr.w * 0.05)));
    if (W >= 375 && sr.x <= 10 && sr.x + sr.w >= W - 10) {
      boundLeft = Math.max(10, sr.x + 4);
      boundRight = Math.min(W - 10, sr.x + sr.w - 4);
    }
    var availW = Math.max(1, boundRight - boundLeft);

    var boundTop = Math.max(sr.y + (sr.h >= 40 ? 4 : 0), Math.min(10, sr.y));
    var boundBot = Math.min(sr.y + sr.h - (sr.h >= 40 ? 4 : 0), Math.max(H - 10, sr.y + sr.h));
    if (H >= 320 && sr.y >= 10 && sr.y + sr.h <= H - 10) {
      boundTop = sr.y + 4;
      boundBot = sr.y + sr.h - 4;
    }
    var availH = Math.max(1, boundBot - boundTop);

    function measureAll() {
      var sW = 15 * k;
      var sH = 25 * k;
      var rW = topCols * sW + (topCols - 1) * shellGapX;
      var rH = rows * sH + (rows - 1) * shellGapY;
      var tW = measureText(titleText, sTitle, 1);
      var tH = FONT_HEIGHT * sTitle;

      /* Monumental mini icon parity (3x on 1920x1080, 2x tablet/720p, 1x mobile) */
      var iconScale = Math.max(1, Math.round((FONT_HEIGHT * sCounter) / MINI_H));
      var iW = MINI_W * iconScale;
      var iH = MINI_H * iconScale;
      var cTextH = FONT_HEIGHT * sCounter;
      var cInnerH = Math.max(cTextH, iH);
      var cH = cInnerH + counterPadY * 2;

      var lTextW = measureText(liveText, sCounter, 1);
      var bTextW = measureText(blankText, sCounter, 1);
      var lGroupW = iW + iconGap + lTextW;
      var bGroupW = iW + iconGap + bTextW;
      var lW = lGroupW + counterPadX * 2;
      var bW = bGroupW + counterPadX * 2;
      var cW = lW + counterGapX + bW;

      var inW = Math.max(minInnerW, tW, rW, cW);
      var totW = inW + padX * 2;
      var totH = padY + tH + gapTR + ruleH + gapRR + rH + gapKR + ruleH + gapRC + cH + padY;

      return {
        shellW: sW, shellH: sH, rackW: rW, rackH: rH,
        titleW: tW, titleH: tH,
        iconScale: iconScale, iconW: iW, iconH: iH,
        counterTextH: cTextH, counterH: cH,
        liveTextW: lTextW, blankTextW: bTextW,
        liveGroupW: lGroupW, blankGroupW: bGroupW,
        liveW: lW, blankW: bW, counterW: cW,
        innerW: inW, totalW: totW, totalH: totH
      };
    }

    var m = measureAll();

    /* Defensive shrink-to-fit cascade */
    if (m.totalW > availW) {
      minInnerW = Math.min(minInnerW, Math.max(0, availW - padX * 2));
      m = measureAll();
    }
    if (m.totalW > availW) {
      var minPadX = Math.max(8, moat + frame + 2);
      padX = Math.max(minPadX, Math.floor((availW - Math.max(m.titleW, m.rackW, m.counterW)) / 2));
      counterGapX = Math.min(counterGapX, 12);
      counterPadX = Math.min(counterPadX, 6);
      minInnerW = 0;
      m = measureAll();
    }
    while (m.totalW > availW && (sCounter > 1 || shellGapX > 6 || sTitle > 1 || k > 1)) {
      if (m.counterW >= m.rackW && m.counterW >= m.titleW && sCounter > 1) {
        sCounter -= 1;
        iconGap = Math.max(3, Math.floor(iconGap * 0.75));
      } else if (m.rackW >= m.titleW && shellGapX > 6) {
        shellGapX = Math.max(6, shellGapX - 4);
      } else if (m.titleW >= m.rackW && sTitle > 1) {
        sTitle -= 1;
      } else if (k > 1) {
        k -= 1;
      } else if (sCounter > 1) {
        sCounter -= 1;
      } else {
        break;
      }
      m = measureAll();
    }

    if (m.totalH > availH) {
      padY = Math.max(moat + frame + 2, Math.floor(padY * 0.75));
      gapTR = Math.max(6, Math.floor(gapTR * 0.5));
      gapRR = Math.max(8, Math.floor(gapRR * 0.5));
      gapKR = Math.max(8, Math.floor(gapKR * 0.5));
      gapRC = Math.max(6, Math.floor(gapRC * 0.5));
      shellGapY = Math.max(6, Math.floor(shellGapY * 0.5));
      counterPadY = Math.max(4, Math.floor(counterPadY * 0.5));
      m = measureAll();
    }
    while (m.totalH > availH && (k > 1 || sCounter > 1 || sTitle > 1)) {
      if (k > 1) { k -= 1; }
      else if (sCounter > 1) { sCounter -= 1; }
      else if (sTitle > 1) { sTitle -= 1; }
      m = measureAll();
    }

    var bwEff = Math.max(2, Math.min(3, Math.floor(frame / 3) || 2));
    var maxFinial = Math.max(11, padY - moat - (bwEff + 2) - 4);
    var finialPx = Math.min(base.finialBase * finialScale, maxFinial);

    var bx = safeClampInt(normGeom.cx - Math.floor(m.totalW / 2), boundLeft, boundRight - m.totalW);
    var by = safeClampInt(normGeom.cy - Math.floor(m.totalH / 2), boundTop, boundBot - m.totalH);
    bx = safeClampInt(bx, sr.x, sr.x + sr.w - m.totalW);
    by = safeClampInt(by, sr.y, sr.y + sr.h - m.totalH);

    var slabCx = bx + Math.floor(m.totalW / 2);

    var titleY = by + padY;
    var ruleTopY = titleY + m.titleH + gapTR;
    var rackY = ruleTopY + ruleH + gapRR;
    var ruleBotY = rackY + m.rackH + gapKR;
    var counterY = ruleBotY + ruleH + gapRC;

    var ruleTopCy = ruleTopY + Math.floor(ruleH / 2);
    var ruleBotCy = ruleBotY + Math.floor(ruleH / 2);

    var titleX = slabCx - Math.floor(m.titleW / 2);
    var headerBox = {
      x: titleX,
      y: titleY,
      w: m.titleW,
      h: m.titleH,
      text: titleText,
      scale: sTitle
    };

    var rackX = slabCx - Math.floor(m.rackW / 2);
    var rackBox = {
      x: rackX,
      y: rackY,
      w: m.rackW,
      h: m.rackH,
      rows: rows,
      topCols: topCols,
      botCols: botCols,
      shellW: m.shellW,
      shellH: m.shellH,
      shellGapX: shellGapX,
      shellGapY: shellGapY
    };

    var shellBoxes = new Array(total);
    for (var i = 0; i < total; i++) {
      var row = i < topCols ? 0 : 1;
      var col = row === 0 ? i : (i - topCols);
      var colsInRow = row === 0 ? topCols : botCols;
      var rowW = colsInRow * m.shellW + (colsInRow - 1) * shellGapX;
      var rowX0 = slabCx - Math.floor(rowW / 2);
      shellBoxes[i] = {
        index: i,
        kind: i < live ? 'live' : 'blank',
        row: row,
        col: col,
        x: rowX0 + col * (m.shellW + shellGapX),
        y: rackY + row * (m.shellH + shellGapY),
        w: m.shellW,
        h: m.shellH,
        isLive: i < live
      };
    }

    /* Mathematically centered [miniIcon + iconGap + labelText] inside each counter slab */
    var counterX = slabCx - Math.floor(m.counterW / 2);
    var liveGroupStartX = counterX + Math.floor((m.liveW - m.liveGroupW) / 2);
    var liveBox = {
      x: counterX,
      y: counterY,
      w: m.liveW,
      h: m.counterH,
      iconX: liveGroupStartX,
      iconY: counterY + Math.floor((m.counterH - m.iconH) / 2),
      iconScale: m.iconScale,
      textX: liveGroupStartX + m.iconW + iconGap,
      textY: counterY + Math.floor((m.counterH - m.counterTextH) / 2),
      text: liveText,
      count: live,
      scale: sCounter
    };

    var blankX = counterX + m.liveW + counterGapX;
    var blankGroupStartX = blankX + Math.floor((m.blankW - m.blankGroupW) / 2);
    var blankBox = {
      x: blankX,
      y: counterY,
      w: m.blankW,
      h: m.counterH,
      iconX: blankGroupStartX,
      iconY: counterY + Math.floor((m.counterH - m.iconH) / 2),
      iconScale: m.iconScale,
      textX: blankGroupStartX + m.iconW + iconGap,
      textY: counterY + Math.floor((m.counterH - m.counterTextH) / 2),
      text: blankText,
      count: blank,
      scale: sCounter
    };

    return {
      tier: normGeom.tier,
      isMobile: normGeom.isMobile,
      px: normGeom.pixelScale,
      shellScale: k,
      moat: moat,
      frame: frame,
      padX: padX,
      padY: padY,
      finialPx: finialPx,
      slabCx: slabCx,
      safeRect: sr,
      bounds: { x: bx, y: by, w: m.totalW, h: m.totalH },
      innerBox: { x: bx + padX, y: by + padY, w: m.innerW, h: m.totalH - padY * 2 },
      headerBox: headerBox,
      rackBox: rackBox,
      rackY: rackY,
      rackH: m.rackH,
      ruleTopCy: ruleTopCy,
      ruleBotCy: ruleBotCy,
      liveCounterBox: liveBox,
      blankCounterBox: blankBox,
      counterGapX: counterGapX,
      shellBoxes: shellBoxes
    };
  }

  /* ==========================================================================
   * 8. 4-ACT TIMELINE STATE MACHINE & RENDER ORCHESTRATOR
   * ========================================================================== */
  function getStageInfo(tNorm, reducedMotion) {
    var t = sanitizeTNormRender(tNorm);
    var rm = Boolean(reducedMotion);

    if (rm) {
      if (t >= 0.96) {
        return { stage: 'cleared', t: t, gateOpen: 0, sealProgress: 1, dissolveDensity: 0, reducedMotion: true };
      }
      return { stage: 'decree', t: t, gateOpen: 1, sealProgress: 0, dissolveDensity: 1, reducedMotion: true };
    }

    if (t >= 0.98) {
      return { stage: 'cleared', t: t, gateOpen: 0, sealProgress: 1, dissolveDensity: 0, reducedMotion: false };
    }

    if (t < 0.14) {
      var u1 = t / 0.14;
      var gateStep = Math.min(4, Math.floor(u1 * 4) + 1) / 4;
      return { stage: 'summon', t: t, gateOpen: gateStep, sealProgress: 0, dissolveDensity: 1, reducedMotion: false };
    }

    if (t < 0.38) {
      return { stage: 'deal', t: t, gateOpen: 1, sealProgress: 0, dissolveDensity: 1, reducedMotion: false };
    }

    if (t < 0.84) {
      return { stage: 'decree', t: t, gateOpen: 1, sealProgress: 0, dissolveDensity: 1, reducedMotion: false };
    }

    var sealProgress = t < 0.88 ? clamp01((t - 0.84) / 0.04) : 1;
    var dissolveDensity = 1;
    if (t >= 0.88) {
      var uDis = (t - 0.88) / 0.10;
      var stepIdx = Math.min(DISSOLVE_STEPS.length - 1, Math.floor(uDis * DISSOLVE_STEPS.length));
      dissolveDensity = DISSOLVE_STEPS[stepIdx];
    }

    return {
      stage: 'seal',
      t: t,
      gateOpen: 1,
      sealProgress: sealProgress,
      dissolveDensity: dissolveDensity,
      reducedMotion: false
    };
  }

  function computeShellDealProgress(stageInfo, index, total) {
    if (stageInfo.stage === 'summon' || stageInfo.stage === 'cleared') { return 0; }
    if (stageInfo.stage === 'decree' || stageInfo.stage === 'seal') { return 1; }
    var n = Math.max(1, total);
    var dtSnap = Math.min(0.035, 0.20 / n);
    var span = Math.max(0, 0.20 - dtSnap);
    var triggerT = 0.14 + (n === 1 ? 0 : (index / (n - 1)) * span);
    if (stageInfo.t < triggerT) { return 0; }
    if (stageInfo.t >= triggerT + dtSnap) { return 1; }
    return (stageInfo.t - triggerT) / dtSnap;
  }

  function drawCounterSlab(ctx, box, isLive, active, clip, density, step, dissolveFn, lockFlash) {
    var borderColor = active ? (isLive ? PALETTE.CRIMSON : PALETTE.WHITE) : PALETTE.GRAY_MID;
    var textColor = active ? (isLive ? PALETTE.CRIMSON : PALETTE.WHITE) : PALETTE.GRAY_LIGHT;

    fillClipped(ctx, box.x, box.y, box.w, box.h, PALETTE.BLACK, clip, density, step);
    if (active) {
      fillClipped(ctx, box.x + 1, box.y, Math.max(1, box.w - 2), 2, borderColor, clip, density, step);
      fillClipped(ctx, box.x + 1, box.y + box.h - 2, Math.max(1, box.w - 2), 2, borderColor, clip, density, step);
      fillClipped(ctx, box.x, box.y + 1, 2, Math.max(1, box.h - 2), borderColor, clip, density, step);
      fillClipped(ctx, box.x + box.w - 2, box.y + 1, 2, Math.max(1, box.h - 2), borderColor, clip, density, step);
      /* Subtle 1px #FFFFFF inner corner ticks on active LIVE slab for glance contrast */
      if (isLive) {
        fillClipped(ctx, box.x + 3, box.y + 3, 1, 1, PALETTE.WHITE, clip, density, step);
        fillClipped(ctx, box.x + box.w - 4, box.y + 3, 1, 1, PALETTE.WHITE, clip, density, step);
        fillClipped(ctx, box.x + 3, box.y + box.h - 4, 1, 1, PALETTE.WHITE, clip, density, step);
        fillClipped(ctx, box.x + box.w - 4, box.y + box.h - 4, 1, 1, PALETTE.WHITE, clip, density, step);
      }
    } else {
      drawDottedBorder(ctx, box.x, box.y, box.w, box.h, PALETTE.GRAY_MID, clip, density, step);
    }

    if (lockFlash) {
      fillClipped(ctx, box.x, box.y, 2, 2, PALETTE.WHITE, clip, density, step);
      fillClipped(ctx, box.x + box.w - 2, box.y, 2, 2, PALETTE.WHITE, clip, density, step);
      fillClipped(ctx, box.x, box.y + box.h - 2, 2, 2, PALETTE.WHITE, clip, density, step);
      fillClipped(ctx, box.x + box.w - 2, box.y + box.h - 2, 2, 2, PALETTE.WHITE, clip, density, step);
    }

    drawMiniShellIcon(ctx, box.iconX, box.iconY, box.iconScale, isLive, {
      muted: !active,
      dissolveFn: dissolveFn
    });
    drawText(ctx, box.text, box.textX, box.textY, box.scale, textColor, 1, dissolveFn);
  }

  function render(ctx, geom, payload, tNorm, opts) {
    if (!ctx || typeof ctx.fillRect !== 'function') {
      throw new TypeError('OLMRitualChamberLoad: ctx with fillRect() is required');
    }

    var o = (opts && typeof opts === 'object') ? opts : {};

    /* 1. Validate payload BEFORE any early exit (fail-closed contract) */
    var normPayload = normalizePayload(payload);
    var normGeom = normalizeGeom(geom, ctx);
    var stageInfo = getStageInfo(tNorm, Boolean(o.reducedMotion));

    /* 2. Hard Zero-Hint Cutoff: ZERO canvas draw calls when cleared */
    if (stageInfo.stage === 'cleared') {
      return {
        stage: 'cleared',
        bounds: null,
        shellBoxes: [],
        liveCount: normPayload.live,
        blankCount: normPayload.blank,
        totalCount: normPayload.total,
        zeroHintsCleared: true
      };
    }

    var layout = computeLayout(normGeom, normPayload);
    var density = stageInfo.dissolveDensity;
    var step = Math.max(1, Math.min(3, layout.px || 1));
    var dissolveFn = density < 1 ? function (gx, gy) { return bayerPass(gx, gy, density); } : null;
    var jewelAlt = !stageInfo.reducedMotion &&
      stageInfo.stage === 'decree' &&
      ((Math.floor(((stageInfo.t - 0.38) * 3.6) * 2) & 1) === 1);

    var hasSave = typeof ctx.save === 'function';
    var hasRestore = typeof ctx.restore === 'function';
    if (hasSave) { ctx.save(); }

    var telemetryShellBoxes = [];

    try {
      ctx.imageSmoothingEnabled = false;

      /* 3a. Stepped Obsidian Reliquary Monolith, Corner Finials & Differentiated Crests */
      drawObsidianShroud(ctx, layout, stageInfo.gateOpen, density, jewelAlt);

      /* 3b. Occult Meridian Sigil Backdrop (strictly clipped to Cartridge Bay) */
      if (stageInfo.stage !== 'summon' || stageInfo.gateOpen >= 0.5) {
        drawOccultMeridianBackdrop(ctx, layout, density);
      }

      /* 3c. Act 1 Parting Twin-Gate Shutters (strictly AFTER meridian backdrop so zero bleed) */
      if (stageInfo.stage === 'summon' && stageInfo.gateOpen < 1 && density >= 1) {
        drawAct1Shutters(ctx, layout, stageInfo.gateOpen);
      }

      var isSealedDissolve = (stageInfo.stage === 'seal' && stageInfo.sealProgress >= 1);

      if (!isSealedDissolve && stageInfo.stage !== 'summon') {
        /* Top Monumental Decree Header + Double-Flute Lintel Wings */
        var hb = layout.headerBox;
        drawHeaderWings(ctx, layout, density, step);
        drawText(ctx, hb.text, hb.x, hb.y, hb.scale, PALETTE.WHITE, 1, dissolveFn);

        /* Tapered Spear & Triple-Diamond Sacred Dividers */
        drawSacredDivider(ctx, layout, layout.ruleTopCy, density);
        drawSacredDivider(ctx, layout, layout.ruleBotCy, density);

        /* Optional Sparse-Rack Altar Niche Brackets (N = 2..4) */
        drawSparseRackBrackets(ctx, layout, density, step);

        /* Symmetric 1- or 2-Row Shell Rack */
        var baseBoxes = layout.shellBoxes;
        for (var i = 0; i < baseBoxes.length; i++) {
          var sb = baseBoxes[i];
          var prog = computeShellDealProgress(stageInfo, i, baseBoxes.length);
          var visible = prog > 0;

          telemetryShellBoxes.push({
            index: sb.index,
            kind: sb.kind,
            x: sb.x,
            y: sb.y,
            w: sb.w,
            h: sb.h,
            row: sb.row,
            col: sb.col,
            visible: visible
          });

          /* Minimal #444444 bay plinth tick beneath each slot */
          fillClipped(ctx, sb.x + 2, sb.y + sb.h + 2, Math.max(2, sb.w - 4), 1, PALETTE.GRAY_DARK, layout.bounds, density, step);

          if (!visible) { continue; }

          var shellOpts = {
            reveal: prog,
            flash: stageInfo.stage === 'deal' && prog < 0.45,
            dissolveFn: dissolveFn
          };
          if (sb.kind === 'live') {
            drawLiveShell(ctx, sb.x, sb.y, sb.w, sb.h, layout.shellScale, shellOpts);
          } else {
            drawBlankShell(ctx, sb.x, sb.y, sb.w, sb.h, layout.shellScale, shellOpts);
          }

          if (stageInfo.stage === 'deal' && prog > 0 && prog < 1) {
            drawConsecrationSpark(ctx, sb, layout.px, prog);
          }
        }

        /* Monumental Dual Decree Counters + Act 2 Dotted Anticipation Plinths */
        if (stageInfo.stage === 'deal' && stageInfo.t < 0.34) {
          drawDottedBorder(ctx, layout.liveCounterBox.x, layout.liveCounterBox.y, layout.liveCounterBox.w, layout.liveCounterBox.h, PALETTE.GRAY_DARK, layout.bounds, density, step);
          drawDottedBorder(ctx, layout.blankCounterBox.x, layout.blankCounterBox.y, layout.blankCounterBox.w, layout.blankCounterBox.h, PALETTE.GRAY_DARK, layout.bounds, density, step);
          drawCounterDivider(ctx, layout.liveCounterBox, layout.blankCounterBox, layout.bounds, density, step);
        } else {
          var counterLockFlash = (stageInfo.stage === 'deal' && stageInfo.t >= 0.34 && stageInfo.t < 0.37);
          drawCounterSlab(ctx, layout.liveCounterBox, true, normPayload.live > 0, layout.bounds, density, step, dissolveFn, counterLockFlash);
          drawCounterSlab(ctx, layout.blankCounterBox, false, normPayload.blank > 0, layout.bounds, density, step, dissolveFn, counterLockFlash);
          drawCounterDivider(ctx, layout.liveCounterBox, layout.blankCounterBox, layout.bounds, density, step);
        }

        /* Act 4A (0.84..0.88): Twin Obsidian Shutters Slam Inward Over Rack & Counters */
        if (stageInfo.stage === 'seal' && stageInfo.sealProgress > 0) {
          var b = layout.bounds;
          var inOff = layout.moat + 4;
          var slX = b.x + inOff;
          var slY = b.y + inOff;
          var slW = b.w - inOff * 2;
          var slH = b.h - inOff * 2;
          var shutSteps = Math.max(1, Math.ceil(stageInfo.sealProgress * 3)) / 3;
          var shutW = Math.min(Math.floor(slW / 2), toInt((slW / 2) * shutSteps));
          if (shutW > 0 && slH > 4) {
            fillClipped(ctx, slX, slY, shutW, slH, PALETTE.BLACK, b, 1, step);
            fillClipped(ctx, slX + slW - shutW, slY, shutW, slH, PALETTE.BLACK, b, 1, step);
            fillClipped(ctx, slX + shutW - 2, slY + 2, 2, slH - 4, PALETTE.WHITE, b, 1, step);
            fillClipped(ctx, slX + slW - shutW, slY + 2, 2, slH - 4, PALETTE.WHITE, b, 1, step);
          }
        }
      } else if (isSealedDissolve) {
        /* Act 4B (0.88..0.98): Sealed Monochrome Seam Dissolving Cleanly (0% Crimson, 0 Legible Counts) */
        var sb2 = layout.bounds;
        var midX = layout.slabCx;
        var midY = sb2.y + Math.floor(sb2.h / 2);
        var seamTop = sb2.y + layout.moat + 6;
        var seamH = Math.max(4, sb2.h - (layout.moat + 6) * 2);
        fillClipped(ctx, midX - 1, seamTop, 2, seamH, PALETTE.GRAY_LIGHT, sb2, density, step);
        drawDiamond(ctx, midX, midY, 4, PALETTE.WHITE, false, sb2, density, step);
      }
    } finally {
      if (hasRestore) { ctx.restore(); }
    }

    return {
      stage: stageInfo.stage,
      bounds: layout.bounds,
      shellBoxes: telemetryShellBoxes,
      liveCount: normPayload.live,
      blankCount: normPayload.blank,
      totalCount: normPayload.total,
      zeroHintsCleared: false
    };
  }

  return Object.freeze({
    VERSION: VERSION,
    DURATION_MS: DURATION_MS,
    MIN_HOLD_MS: MIN_HOLD_MS,
    MAX_HOLD_MS: MAX_HOLD_MS,
    getEyeMod: getEyeMod,
    render: render
  });
});
