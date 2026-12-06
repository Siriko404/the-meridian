/* ============================================================================
 * ONE LAST MERCY — Phase 2D (Pro): 1-Bit Integer-Pixel Micro-FX Engine
 * File: micro_fx.js
 * Exports: window.OLMMicroFX (UMD/IIFE) + CommonJS module.exports
 * Version: 2.0.0-phase2d
 *
 * Strictly zero-dependency, file://-safe, 1-bit monochrome + arterial crimson.
 *   - Frozen 7-token palette ONLY (#000000, #FFFFFF, #444444-#888888, #C8102E)
 *   - Integer fillRect & Bresenham rasterization ONLY (zero subpixel blur)
 *   - Zero fractional opacity (globalAlpha locked to 1)
 *   - Deterministic Mulberry32 PRNG + closed-form analytical kinematics
 * ============================================================================ */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module && typeof module.exports === "object") {
    module.exports = api;
  }
  if (typeof define === "function" && define.amd) {
    define(function () { return api; });
  }
  if (root) {
    root.OLMMicroFX = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  var VERSION = "2.0.0-phase2d";
  var DEFAULT_SEED = 0x4F4C4D31; // "OLM1"

  // ---------------------------------------------------------------------------
  // 1. FROZEN 7-TOKEN PALETTE & CANONICAL EFFECT TYPES
  // ---------------------------------------------------------------------------
  var PALETTE = Object.freeze({
    ABYSS:     "#000000",
    STARK:     "#FFFFFF",
    ASH_DARK:  "#444444",
    ASH_SLATE: "#555555",
    ASH_MID:   "#666666",
    ASH_LIGHT: "#888888",
    ARTERIAL:  "#C8102E"
  });

  var TYPES = Object.freeze({
    PIP_SHATTER:      "pip_shatter",
    PIP_FORGE:        "pip_forge",
    CLAIMED_DISSOLVE: "claimed_dissolve",
    STATUS_STAMP:     "status_stamp",
    SELECTION_SNAP:   "selection_snap"
  });

  var VALID_TYPE_SET = Object.freeze({
    pip_shatter:      true,
    pip_forge:        true,
    claimed_dissolve: true,
    status_stamp:     true,
    selection_snap:   true
  });

  // Exact deco_art.js parity Bayer 4x4 ordered dither matrix
  var BAYER_4X4 = new Uint8Array([
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ]);

  // ---------------------------------------------------------------------------
  // 2. PURE INTEGER MATH, BAYER THRESHOLD & DETERMINISTIC PRNG
  // ---------------------------------------------------------------------------
  function snapInt(v) {
    if (typeof v !== "number" || !Number.isFinite(v)) return 0;
    var r = Math.round(v);
    return r === 0 ? 0 : r;
  }

  function safeDuration(val, fallback, minMs) {
    var d = (val !== undefined && val !== null) ? Number(val) : fallback;
    if (!Number.isFinite(d)) d = fallback;
    return Math.max(minMs, d);
  }

  function clamp01(u) {
    if (typeof u !== "number" || Number.isNaN(u) || u <= 0) return 0;
    if (u >= 1) return 1;
    return u;
  }

  function easeOutQuad(u) {
    var inv = 1 - u;
    return 1 - inv * inv;
  }

  function easeOutCubic(u) {
    var inv = 1 - u;
    return 1 - inv * inv * inv;
  }

  function easeInCubic(u) {
    return u * u * u;
  }

  function bayer4Bit(x, y, density) {
    if (density <= 0) return 0;
    if (density >= 1) return 1;
    var idx = (((y & 3) << 2) | (x & 3));
    return density > (BAYER_4X4[idx] + 0.5) / 16 ? 1 : 0;
  }

  function hashString32(str) {
    var h = 0x811c9dc5;
    var s = String(str);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function mixSeed32(a, b) {
    var h = ((a >>> 0) ^ 0x9e3779b9) >>> 0;
    h = Math.imul(h ^ (b >>> 0), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
  }

  function hashSeed(strOrNum, salt) {
    var base = typeof strOrNum === "number" ? (strOrNum >>> 0) : hashString32(String(strOrNum));
    if (salt === undefined || salt === null) return base;
    return mixSeed32(base, Number(salt) >>> 0);
  }

  function createPRNG(seed) {
    var state = (seed >>> 0) || 0x6d2b79f5;
    return function next() {
      state = (state + 0x6d2b79f5) | 0;
      var t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function normalizeDir(dx, dy) {
    var nx = Number(dx) || 0;
    var ny = Number(dy) || 0;
    var len = Math.sqrt(nx * nx + ny * ny);
    if (len > 1e-6) {
      return { dirX: nx / len, dirY: ny / len };
    }
    return { dirX: 0, dirY: 0 };
  }

  // ---------------------------------------------------------------------------
  // 3. STRICT 1-BIT INTEGER RASTERIZATION PRIMITIVES (fillRect ONLY)
  // ---------------------------------------------------------------------------
  function pxRect(ctx, stateCache, x, y, w, h, color) {
    var iw = snapInt(w);
    var ih = snapInt(h);
    if (iw <= 0 || ih <= 0) return;
    var ix = snapInt(x);
    var iy = snapInt(y);
    if (stateCache.fillStyle !== color) {
      ctx.fillStyle = color;
      stateCache.fillStyle = color;
    }
    ctx.fillRect(ix, iy, iw, ih);
  }

  function drawBresenham(ctx, stateCache, x0, y0, x1, y1, thickness, color) {
    var ix0 = snapInt(x0);
    var iy0 = snapInt(y0);
    var ix1 = snapInt(x1);
    var iy1 = snapInt(y1);
    var t = Math.max(1, snapInt(thickness));
    var off = t >> 1;

    if (stateCache.fillStyle !== color) {
      ctx.fillStyle = color;
      stateCache.fillStyle = color;
    }

    var dx = Math.abs(ix1 - ix0);
    var sx = ix0 < ix1 ? 1 : -1;
    var dy = -Math.abs(iy1 - iy0);
    var sy = iy0 < iy1 ? 1 : -1;
    var err = dx + dy;

    for (;;) {
      ctx.fillRect(ix0 - off, iy0 - off, t, t);
      if (ix0 === ix1 && iy0 === iy1) break;
      var e2 = err << 1;
      if (e2 >= dy) { err += dy; ix0 += sx; }
      if (e2 <= dx) { err += dx; iy0 += sy; }
    }
  }

  function drawHollowPixelRect(ctx, stateCache, x, y, w, h, thick, color, dotted) {
    var ix = snapInt(x);
    var iy = snapInt(y);
    var iw = snapInt(w);
    var ih = snapInt(h);
    var t = Math.max(1, snapInt(thick));
    if (iw <= 0 || ih <= 0) return;

    if (!dotted) {
      pxRect(ctx, stateCache, ix, iy, iw, t, color);
      pxRect(ctx, stateCache, ix, iy + ih - t, iw, t, color);
      pxRect(ctx, stateCache, ix, iy, t, ih, color);
      pxRect(ctx, stateCache, ix + iw - t, iy, t, ih, color);
      return;
    }

    // Corner-safe 1-bit dotted rhythm: t x t squares every 2 * t pixels (zero 2x corner dashes)
    var step = t * 2;
    var x2 = ix + iw - t;
    var y2 = iy + ih - t;
    pxRect(ctx, stateCache, ix, iy, t, t, color);
    if (iw > t) pxRect(ctx, stateCache, x2, iy, t, t, color);
    if (ih > t) pxRect(ctx, stateCache, ix, y2, t, t, color);
    if (iw > t && ih > t) pxRect(ctx, stateCache, x2, y2, t, t, color);
    var px, py;
    for (px = ix + step; px <= x2 - step; px += step) {
      pxRect(ctx, stateCache, px, iy, t, t, color);
      if (ih > t) pxRect(ctx, stateCache, px, y2, t, t, color);
    }
    for (py = iy + step; py <= y2 - step; py += step) {
      pxRect(ctx, stateCache, ix, py, t, t, color);
      if (iw > t) pxRect(ctx, stateCache, x2, py, t, t, color);
    }
  }

  function drawCornerBracket(ctx, stateCache, corner, vx, vy, armLen, thick, color, dotted) {
    var ivx = snapInt(vx);
    var ivy = snapInt(vy);
    var arm = Math.max(1, snapInt(armLen));
    var t = Math.max(1, snapInt(thick));

    if (!dotted) {
      if (corner === "tl") {
        pxRect(ctx, stateCache, ivx, ivy, arm, t, color);
        pxRect(ctx, stateCache, ivx, ivy, t, arm, color);
      } else if (corner === "tr") {
        pxRect(ctx, stateCache, ivx - arm + 1, ivy, arm, t, color);
        pxRect(ctx, stateCache, ivx - t + 1, ivy, t, arm, color);
      } else if (corner === "bl") {
        pxRect(ctx, stateCache, ivx, ivy - t + 1, arm, t, color);
        pxRect(ctx, stateCache, ivx, ivy - arm + 1, t, arm, color);
      } else { // "br"
        pxRect(ctx, stateCache, ivx - arm + 1, ivy - t + 1, arm, t, color);
        pxRect(ctx, stateCache, ivx - t + 1, ivy - arm + 1, t, arm, color);
      }
      return;
    }

    var step = t * 2;
    var d;
    if (corner === "tl") {
      for (d = 0; d <= arm - t; d += step) {
        pxRect(ctx, stateCache, ivx + d, ivy, t, t, color);
        pxRect(ctx, stateCache, ivx, ivy + d, t, t, color);
      }
    } else if (corner === "tr") {
      for (d = 0; d <= arm - t; d += step) {
        pxRect(ctx, stateCache, ivx - t + 1 - d, ivy, t, t, color);
        pxRect(ctx, stateCache, ivx - t + 1, ivy + d, t, t, color);
      }
    } else if (corner === "bl") {
      for (d = 0; d <= arm - t; d += step) {
        pxRect(ctx, stateCache, ivx + d, ivy - t + 1, t, t, color);
        pxRect(ctx, stateCache, ivx, ivy - t + 1 - d, t, t, color);
      }
    } else { // "br"
      for (d = 0; d <= arm - t; d += step) {
        pxRect(ctx, stateCache, ivx - t + 1 - d, ivy - t + 1, t, t, color);
        pxRect(ctx, stateCache, ivx - t + 1, ivy - t + 1 - d, t, t, color);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. STATUS CLASS RESOLUTION (09_micro_fx_api_blueprint.md §5.1)
  // ---------------------------------------------------------------------------
  function resolveStatusColors(statusInput, lethalFlag) {
    var key = String(statusInput || "SWORN").toUpperCase();
    // SHADE Lock Law overrides opts.lethal: 0% #FFFFFF, 0% #C8102E
    if (key === "SHADE" || key === "DISCONNECTED" || key === "BOT") {
      return {
        statusClass: "SHADE",
        primary: PALETTE.ASH_MID,
        secondary: PALETTE.ASH_DARK,
        flashColor: PALETTE.ASH_MID
      };
    }
    if (
      key === "BLEEDING" || key === "VENOM" || key === "POISONED" ||
      key === "AIMING" || key === "TARGETED" ||
      lethalFlag === true
    ) {
      return {
        statusClass: "LETHAL",
        primary: PALETTE.ARTERIAL,
        secondary: PALETTE.STARK,
        flashColor: PALETTE.STARK
      };
    }
    return {
      statusClass: "STANDARD",
      primary: PALETTE.STARK,
      secondary: PALETTE.ASH_LIGHT,
      flashColor: PALETTE.STARK
    };
  }

  // ---------------------------------------------------------------------------
  // 5. DETERMINISTIC EFFECT BUILDERS (CALLED ONCE IN spawn)
  // ---------------------------------------------------------------------------
  function buildPipShatter(id, seed, opts, s) {
    var rng = createPRNG(seed);
    var count = opts.count != null ? snapInt(opts.count) : 12;
    if (count < 6) count = 6;
    if (count > 20) count = 20;
    var spread = (typeof opts.spread === "number" && Number.isFinite(opts.spread) && opts.spread > 0) ? opts.spread : 1.0;
    var durationMs = safeDuration(opts.durationMs, 420, 32);

    var shards = new Array(count);
    for (var i = 0; i < count; i++) {
      var baseAngle = (i / count) * Math.PI * 2 + (rng() - 0.5) * (Math.PI * 2 / count) * 0.72;
      var speed = (28 + rng() * 44) * s * spread;
      shards[i] = Object.freeze({
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed - 18 * s,
        g: 190 * s,
        color: (i % 3 === 0) ? PALETTE.STARK : PALETTE.ARTERIAL,
        startSize: (i % 4 === 3) ? 1 : 2,
        stepDownT: 0.48 + rng() * 0.14,
        blinkT: 0.72 + rng() * 0.10,
        lifeEnd: 0.84 + rng() * 0.16,
        phase: i & 1
      });
    }

    return {
      id: id,
      type: TYPES.PIP_SHATTER,
      seed: seed,
      x: snapInt(opts.x || 0),
      y: snapInt(opts.y || 0),
      w: 0,
      h: 0,
      scale: s,
      durationMs: durationMs,
      elapsedMs: 0,
      seekLocked: false,
      shards: Object.freeze(shards)
    };
  }

  function buildPipForge(id, seed, opts, s) {
    var rng = createPRNG(seed);
    var durationMs = safeDuration(opts.durationMs, 480, 32);
    var INV_SQRT2 = 0.70710678;

    var motes = [
      Object.freeze({ dx:  1, dy:  0, rStart: 16 * s, size: 2 * s, cardinal: true,  delayT: 0 }),
      Object.freeze({ dx: -1, dy:  0, rStart: 16 * s, size: 2 * s, cardinal: true,  delayT: 0 }),
      Object.freeze({ dx:  0, dy:  1, rStart: 16 * s, size: 2 * s, cardinal: true,  delayT: 0 }),
      Object.freeze({ dx:  0, dy: -1, rStart: 16 * s, size: 2 * s, cardinal: true,  delayT: 0 }),
      Object.freeze({ dx:  INV_SQRT2, dy:  INV_SQRT2, rStart: 12 * s, size: 1 * s, cardinal: false, delayT: 0.04 + rng() * 0.04 }),
      Object.freeze({ dx: -INV_SQRT2, dy:  INV_SQRT2, rStart: 12 * s, size: 1 * s, cardinal: false, delayT: 0.04 + rng() * 0.04 }),
      Object.freeze({ dx:  INV_SQRT2, dy: -INV_SQRT2, rStart: 12 * s, size: 1 * s, cardinal: false, delayT: 0.04 + rng() * 0.04 }),
      Object.freeze({ dx: -INV_SQRT2, dy: -INV_SQRT2, rStart: 12 * s, size: 1 * s, cardinal: false, delayT: 0.04 + rng() * 0.04 })
    ];

    return {
      id: id,
      type: TYPES.PIP_FORGE,
      seed: seed,
      x: snapInt(opts.x || 0),
      y: snapInt(opts.y || 0),
      w: 0,
      h: 0,
      scale: s,
      durationMs: durationMs,
      elapsedMs: 0,
      seekLocked: false,
      motes: Object.freeze(motes)
    };
  }

  function buildClaimedDissolve(id, seed, opts, s) {
    var rng = createPRNG(seed);
    var rect = opts.rect || null;
    var ix = snapInt(rect && rect.x != null ? rect.x : (opts.x || 0));
    var iy = snapInt(rect && rect.y != null ? rect.y : (opts.y || 0));
    var iw = Math.max(4, snapInt(rect && rect.w != null ? rect.w : (opts.w != null ? opts.w : 36 * s)));
    var ih = Math.max(4, snapInt(rect && rect.h != null ? rect.h : (opts.h != null ? opts.h : 36 * s)));
    var durationMs = safeDuration(opts.durationMs, 720, 32);
    var bayerCellSize = Math.max(1, snapInt(opts.bayerCellSize != null ? opts.bayerCellSize : s));

    var emberCount = 16;
    var embers = new Array(emberCount);
    var spanW = Math.max(1, iw - 6 * s);
    for (var i = 0; i < emberCount; i++) {
      var spawnT = 0.10 + (i / emberCount) * 0.32 + (rng() - 0.5) * 0.03;
      if (spawnT < 0.10) spawnT = 0.10;
      if (spawnT > 0.44) spawnT = 0.44;
      embers[i] = Object.freeze({
        spawnT: spawnT,
        lifeDur: 0.42 + rng() * 0.14,
        x0: ix + 3 * s + Math.floor(rng() * spanW),
        y0: iy + Math.floor((0.25 + rng() * 0.65) * ih),
        vy: -(18 + rng() * 24) * s,
        swayAmp: (1 + Math.floor(rng() * 2)) * s,
        swayFreq: 5 + rng() * 5,
        swayPhase: rng() * Math.PI * 2,
        isBright: (i & 1) === 0,
        phase: i & 1
      });
    }

    return {
      id: id,
      type: TYPES.CLAIMED_DISSOLVE,
      seed: seed,
      x: ix,
      y: iy,
      w: iw,
      h: ih,
      scale: s,
      bayerCellSize: bayerCellSize,
      durationMs: durationMs,
      elapsedMs: 0,
      seekLocked: false,
      embers: Object.freeze(embers)
    };
  }

  function buildStatusStamp(id, seed, opts, s) {
    var ix = snapInt(opts.x || 0);
    var iy = snapInt(opts.y || 0);
    var iw = Math.max(3, snapInt(opts.w != null ? opts.w : 9 * s));
    var ih = Math.max(3, snapInt(opts.h != null ? opts.h : 9 * s));
    var durationMs = safeDuration(opts.durationMs, 360, 32);
    var colors = resolveStatusColors(opts.status, opts.lethal);

    return {
      id: id,
      type: TYPES.STATUS_STAMP,
      seed: seed,
      x: ix,
      y: iy,
      w: iw,
      h: ih,
      scale: s,
      durationMs: durationMs,
      elapsedMs: 0,
      seekLocked: false,
      statusClass: colors.statusClass,
      primary: colors.primary,
      secondary: colors.secondary,
      flashColor: colors.flashColor
    };
  }

  function buildSelectionSnap(id, seed, opts, s) {
    var rect = opts.rect || null;
    var ix = snapInt(rect && rect.x != null ? rect.x : (opts.x || 0));
    var iy = snapInt(rect && rect.y != null ? rect.y : (opts.y || 0));
    var iw = Math.max(8, snapInt(rect && rect.w != null ? rect.w : (opts.w != null ? opts.w : 80)));
    var ih = Math.max(8, snapInt(rect && rect.h != null ? rect.h : (opts.h != null ? opts.h : 112)));
    var durationMs = safeDuration(opts.durationMs, 320, 32);
    var isLethal = opts.lethal === true || String(opts.mode || "").toLowerCase() === "aiming";

    return {
      id: id,
      type: TYPES.SELECTION_SNAP,
      seed: seed,
      x: ix,
      y: iy,
      w: iw,
      h: ih,
      scale: s,
      durationMs: durationMs,
      elapsedMs: 0,
      seekLocked: false,
      isLethal: isLethal,
      persist: opts.persist === true,
      primary: isLethal ? PALETTE.ARTERIAL : PALETTE.STARK,
      tickColor: PALETTE.STARK
    };
  }

  // ---------------------------------------------------------------------------
  // 6. ANALYTICAL EFFECT RENDERERS (PURE FUNCTIONS OF elapsedMs / durationMs)
  // ---------------------------------------------------------------------------
  function renderPipShatter(ctx, stateCache, fx) {
    var tNorm = clamp01(fx.elapsedMs / fx.durationMs);
    var s = fx.scale;
    var ix = fx.x;
    var iy = fx.y;
    var frameIdx = Math.floor(fx.elapsedMs / 33) | 0;

    // 1. Impact Flash Cross (tNorm in [0.00, 0.16])
    if (tNorm <= 0.16) {
      var p = tNorm / 0.16;
      var arm = snapInt((3 + 4 * p) * s);
      pxRect(ctx, stateCache, ix - 2 * s, iy - 2 * s, 5 * s, 5 * s, PALETTE.ABYSS);
      pxRect(ctx, stateCache, ix - arm, iy, arm * 2 + s, s, PALETTE.STARK);
      pxRect(ctx, stateCache, ix, iy - arm, s, arm * 2 + s, PALETTE.STARK);
      var coreColor = tNorm < 0.08 ? PALETTE.STARK : PALETTE.ARTERIAL;
      pxRect(ctx, stateCache, ix - s, iy, 3 * s, s, coreColor);
      pxRect(ctx, stateCache, ix, iy - s, s, 3 * s, coreColor);
    }

    // 2. 45-degree Corner Micro-Sparks (tNorm in [0.08, 0.56])
    if (tNorm >= 0.08 && tNorm <= 0.56) {
      var q = (tNorm - 0.08) / 0.48;
      if (q < 0.72 || ((frameIdx & 1) === 0)) {
        var d = snapInt((3 + 9 * easeOutQuad(q)) * s);
        var spSz = q < 0.42 ? 2 * s : s;
        pxRect(ctx, stateCache, ix - d, iy - d, spSz, spSz, PALETTE.STARK);
        pxRect(ctx, stateCache, ix + d, iy + d, spSz, spSz, PALETTE.STARK);
        pxRect(ctx, stateCache, ix + d, iy - d, spSz, spSz, PALETTE.ARTERIAL);
        pxRect(ctx, stateCache, ix - d, iy + d, spSz, spSz, PALETTE.ARTERIAL);
      }
    }

    // 3. Ballistic Shards (tNorm in [0.04, 1.00]) — proportional delay fix (F4)
    if (tNorm >= 0.04) {
      var dt = Math.max(0, (tNorm - 0.04) * (fx.durationMs / 1000));
      var shards = fx.shards;
      for (var i = 0; i < shards.length; i++) {
        var sh = shards[i];
        if (tNorm > sh.lifeEnd) continue;
        if (tNorm >= sh.blinkT && (((frameIdx + sh.phase) & 1) !== 0)) continue;
        var px = snapInt(ix + sh.vx * dt);
        var py = snapInt(iy + sh.vy * dt + 0.5 * sh.g * dt * dt);
        var sz = (tNorm < sh.stepDownT ? sh.startSize : 1) * s;
        pxRect(ctx, stateCache, px, py, sz, sz, sh.color);
      }
    }
  }

  function renderPipForge(ctx, stateCache, fx) {
    var tNorm = clamp01(fx.elapsedMs / fx.durationMs);
    var s = fx.scale;
    var ix = fx.x;
    var iy = fx.y;

    // Phase A: Converging Cross-Diamond Motes (tNorm in [0.00, 0.48])
    if (tNorm <= 0.48) {
      var motes = fx.motes;
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        if (tNorm < m.delayT) continue;
        var pM = clamp01((tNorm - m.delayT) / (0.48 - m.delayT));
        var r = m.rStart * (1 - easeInCubic(pM));
        var mx = snapInt(ix + m.dx * r);
        var my = snapInt(iy + m.dy * r);
        if (m.cardinal && r > 3 * s) {
          var tx = snapInt(ix + m.dx * (r + 2 * s));
          var ty = snapInt(iy + m.dy * (r + 2 * s));
          pxRect(ctx, stateCache, tx, ty, s, s, PALETTE.ASH_LIGHT);
        }
        pxRect(ctx, stateCache, mx, my, m.size, m.size, PALETTE.STARK);
      }
    }

    // Phase B: Stepped Cross-Diamond Bloom (tNorm in [0.32, 0.78]) — sharp at 0.35 & peak at 0.55 (0% #C8102E)
    if (tNorm >= 0.32 && tNorm <= 0.78) {
      var pB = (tNorm - 0.32) / 0.46;
      var rDiaCells = pB < 0.42 ? snapInt(2 + 4 * (pB / 0.42)) : 6;
      var density = 1.0;
      if (pB >= 0.80) density = 0.25;
      else if (pB >= 0.62) density = 0.50;

      for (var cy = -rDiaCells; cy <= rDiaCells; cy++) {
        var maxCx = rDiaCells - Math.abs(cy);
        for (var cx = -maxCx; cx <= maxCx; cx++) {
          if (density >= 1.0 || bayer4Bit(cx + 16, cy + 16, density) === 1) {
            pxRect(ctx, stateCache, ix + cx * s, iy + cy * s, s, s, PALETTE.STARK);
          }
        }
      }

      if (pB >= 0.05 && pB <= 0.88) {
        var rayEnv = pB < 0.45 ? (pB - 0.05) / 0.40 : 1 - (pB - 0.45) / 0.43;
        var vCells = snapInt(11 * clamp01(rayEnv));
        var hCells = snapInt(8 * clamp01(rayEnv));
        if (vCells > 0) {
          pxRect(ctx, stateCache, ix, iy - vCells * s, s, (vCells * 2 + 1) * s, PALETTE.STARK);
        }
        if (hCells > 0) {
          pxRect(ctx, stateCache, ix - hCells * s, iy, (hCells * 2 + 1) * s, s, PALETTE.STARK);
        }
      }
    }

    // Phase C: Expanding #FFFFFF Stepped Flash Ring (tNorm in [0.40, 0.96]) — logical cell perimeter fix (F1)
    if (tNorm >= 0.40 && tNorm <= 0.96) {
      var q = (tNorm - 0.40) / 0.56;
      var rRingCells = snapInt(4 + 10 * easeOutQuad(q));
      if (q >= 0.78) {
        // 4 cardinal apex pixels only
        pxRect(ctx, stateCache, ix + rRingCells * s, iy, s, s, PALETTE.STARK);
        pxRect(ctx, stateCache, ix - rRingCells * s, iy, s, s, PALETTE.STARK);
        pxRect(ctx, stateCache, ix, iy + rRingCells * s, s, s, PALETTE.STARK);
        pxRect(ctx, stateCache, ix, iy - rRingCells * s, s, s, PALETTE.STARK);
      } else {
        var stipple = q >= 0.48;
        var stepIdx = 0;
        // Traverse diamond perimeter in deterministic clockwise order: 4 * rRingCells unique cells
        for (var k = 0; k < rRingCells; k++) {
          var pts = [
            [ k, -(rRingCells - k)],
            [ rRingCells - k,  k],
            [-k,  rRingCells - k],
            [-(rRingCells - k), -k]
          ];
          for (var side = 0; side < 4; side++) {
            if (!stipple || (((k + side) & 1) === 0)) {
              pxRect(ctx, stateCache, ix + pts[side][0] * s, iy + pts[side][1] * s, s, s, PALETTE.STARK);
            }
            stepIdx++;
          }
        }
      }
    }
  }

  function renderClaimedDissolve(ctx, stateCache, fx) {
    var tNorm = clamp01(fx.elapsedMs / fx.durationMs);
    var s = fx.scale;
    var ix = fx.x;
    var iy = fx.y;
    var iw = fx.w;
    var ih = fx.h;
    var cell = fx.bayerCellSize;
    var frameIdx = Math.floor(fx.elapsedMs / 33) | 0;

    // Layer 1: Sweeping Bayer 4x4 Shroud Curtain (scaled cell fix F4)
    var curtainP = easeOutQuad(clamp01(tNorm / 0.55));
    var curtainH = snapInt(ih * curtainP);
    if (curtainH > 0) {
      var curtainY = iy + curtainH;
      var rows = Math.ceil(curtainH / cell);
      var cols = Math.ceil(iw / cell);
      for (var row = 0; row < rows; row++) {
        var py = iy + row * cell;
        if (py >= curtainY) break;
        var ch = Math.min(cell, curtainY - py);
        var distFromEdge = curtainY - 1 - py;
        var density;
        if (curtainP >= 1.0) density = 0.625;
        else if (distFromEdge < 2 * s) density = 0.25;
        else if (distFromEdge < 4 * s) density = 0.50;
        else density = 0.625;

        for (var col = 0; col < cols; col++) {
          if (bayer4Bit(col, row, density) === 1) {
            var px = ix + col * cell;
            var cw = Math.min(cell, ix + iw - px);
            pxRect(ctx, stateCache, px, py, cw, ch, PALETTE.ABYSS);
          }
        }
      }
    }

    // Layer 2: Animated 2px * s #C8102E Diagonal Verdict Slash (tNorm in [0.18, 1.00])
    if (tNorm >= 0.18) {
      var sx0 = ix + iw - 3 * s;
      var sy0 = iy + 3 * s;
      var sx1 = ix + 3 * s;
      var sy1 = iy + ih - 3 * s;
      var u = easeOutCubic(clamp01((tNorm - 0.18) / 0.32));
      var tx = snapInt(sx0 + (sx1 - sx0) * u);
      var ty = snapInt(sy0 + (sy1 - sy0) * u);

      // Pass 1: Obsidian cutout halo
      drawBresenham(ctx, stateCache, sx0, sy0, tx, ty, 4 * s, PALETTE.ABYSS);
      // Pass 2: Arterial verdict core
      drawBresenham(ctx, stateCache, sx0, sy0, tx, ty, 2 * s, PALETTE.ARTERIAL);

      // Cutting glint while slash is actively traveling
      if (u > 0.02 && u < 0.98) {
        pxRect(ctx, stateCache, tx - s, ty, 3 * s, s, PALETTE.STARK);
        pxRect(ctx, stateCache, tx, ty - s, s, 3 * s, PALETTE.STARK);
      }
    }

    // Layer 3: Rising #FFFFFF / #666666 Soul Embers (tNorm in [0.10, 1.00])
    if (tNorm >= 0.10) {
      var embers = fx.embers;
      var durSec = fx.durationMs / 1000;
      for (var i = 0; i < embers.length; i++) {
        var em = embers[i];
        if (tNorm < em.spawnT || tNorm > em.spawnT + em.lifeDur) continue;
        var age = (tNorm - em.spawnT) / em.lifeDur;
        if (age >= 0.78 && (((frameIdx + em.phase) & 1) !== 0)) continue;

        var localSec = (tNorm - em.spawnT) * durSec;
        var ex = snapInt(em.x0 + Math.round(Math.sin(localSec * em.swayFreq + em.swayPhase) * em.swayAmp));
        var ey = snapInt(em.y0 + em.vy * localSec);

        var ew, eh, eCol;
        if (age < 0.45) {
          ew = 2 * s;
          eh = em.isBright ? 2 * s : 1 * s;
          eCol = em.isBright ? PALETTE.STARK : PALETTE.ASH_MID;
        } else if (age < 0.65) {
          ew = s;
          eh = s;
          eCol = em.isBright ? PALETTE.STARK : PALETTE.ASH_MID;
        } else {
          ew = s;
          eh = s;
          eCol = PALETTE.ASH_MID;
        }
        pxRect(ctx, stateCache, ex, ey, ew, eh, eCol);
      }
    }
  }

  function renderStatusStamp(ctx, stateCache, fx) {
    var tNorm = clamp01(fx.elapsedMs / fx.durationMs);
    var s = fx.scale;
    var bw = fx.w;
    var bh = fx.h;
    var bx = snapInt(fx.x - bw / 2);
    var by = snapInt(fx.y - bh / 2);

    // Phase A: Stepped Corner-Bracket Snap (tNorm in [0.00, 0.48])
    if (tNorm <= 0.48) {
      var pad, thick;
      if (tNorm < 0.11) { pad = 7 * s; thick = 1 * s; }
      else if (tNorm < 0.22) { pad = 4 * s; thick = 1 * s; }
      else if (tNorm < 0.32) { pad = 2 * s; thick = 2 * s; }
      else { pad = 0; thick = 2 * s; }

      var armLen = Math.max(3 * s, snapInt(Math.min(bw, bh) * 0.4));
      var rx = bx - pad;
      var ry = by - pad;
      var rw = bw + pad * 2;
      var rh = bh + pad * 2;

      if (tNorm >= 0.32) {
        // 1*s #000000 outer cutout backing on flush lock
        drawCornerBracket(ctx, stateCache, "tl", rx - s, ry - s, armLen + s, thick + s, PALETTE.ABYSS, false);
        drawCornerBracket(ctx, stateCache, "tr", rx + rw - 1 + s, ry - s, armLen + s, thick + s, PALETTE.ABYSS, false);
        drawCornerBracket(ctx, stateCache, "bl", rx - s, ry + rh - 1 + s, armLen + s, thick + s, PALETTE.ABYSS, false);
        drawCornerBracket(ctx, stateCache, "br", rx + rw - 1 + s, ry + rh - 1 + s, armLen + s, thick + s, PALETTE.ABYSS, false);
      }

      var brkColor = (fx.statusClass === "LETHAL" && tNorm >= 0.32 && tNorm <= 0.38) ? fx.flashColor : fx.primary;
      drawCornerBracket(ctx, stateCache, "tl", rx, ry, armLen, thick, brkColor, false);
      drawCornerBracket(ctx, stateCache, "tr", rx + rw - 1, ry, armLen, thick, brkColor, false);
      drawCornerBracket(ctx, stateCache, "bl", rx, ry + rh - 1, armLen, thick, brkColor, false);
      drawCornerBracket(ctx, stateCache, "br", rx + rw - 1, ry + rh - 1, armLen, thick, brkColor, false);
    }

    // Phase B: Expanding 1px * s Square Ripple (tNorm in [0.24, 1.00]) — +2px wider sweep (Critique #11)
    if (tNorm >= 0.24) {
      var q = (tNorm - 0.24) / 0.76;
      var exp = snapInt((2 + 11 * easeOutQuad(q)) * s);
      var sx = bx - exp;
      var sy = by - exp;
      var sw = bw + exp * 2;
      var sh = bh + exp * 2;

      if (q < 0.48) {
        drawHollowPixelRect(ctx, stateCache, sx, sy, sw, sh, s, fx.primary, false);
        // Stepped 1*s outer corner accent studs during peak snap
        pxRect(ctx, stateCache, sx - s, sy - s, s, s, fx.primary);
        pxRect(ctx, stateCache, sx + sw, sy - s, s, s, fx.primary);
        pxRect(ctx, stateCache, sx - s, sy + sh, s, s, fx.primary);
        pxRect(ctx, stateCache, sx + sw, sy + sh, s, s, fx.primary);
      } else if (q < 0.78) {
        drawHollowPixelRect(ctx, stateCache, sx, sy, sw, sh, s, fx.primary, true);
      } else {
        var tickArm = 2 * s;
        drawCornerBracket(ctx, stateCache, "tl", sx, sy, tickArm, s, fx.primary, false);
        drawCornerBracket(ctx, stateCache, "tr", sx + sw - 1, sy, tickArm, s, fx.primary, false);
        drawCornerBracket(ctx, stateCache, "bl", sx, sy + sh - 1, tickArm, s, fx.primary, false);
        drawCornerBracket(ctx, stateCache, "br", sx + sw - 1, sy + sh - 1, tickArm, s, fx.primary, false);
      }
    }

    // Secondary Inner Echo Ripple (tNorm in [0.42, 0.94])
    if (tNorm >= 0.42 && tNorm <= 0.94) {
      var q2 = (tNorm - 0.42) / 0.52;
      var exp2 = snapInt((1 + 6 * easeOutQuad(q2)) * s);
      drawHollowPixelRect(ctx, stateCache, bx - exp2, by - exp2, bw + exp2 * 2, bh + exp2 * 2, s, fx.secondary, true);
    }
  }

  function renderSelectionSnap(ctx, stateCache, fx) {
    var tNorm = clamp01(fx.elapsedMs / fx.durationMs);
    var s = fx.scale;
    var ix = fx.x;
    var iy = fx.y;
    var iw = fx.w;
    var ih = fx.h;

    var armLen = Math.max(6 * s, snapInt(Math.min(iw, ih) * 0.22));
    var u = easeOutCubic(clamp01(tNorm / 0.50));
    var off = snapInt(12 * s * (1 - u));

    var thick, dotted;
    if (tNorm < 0.72 || fx.persist) {
      thick = 2 * s;
      dotted = false;
    } else if (tNorm < 0.88) {
      thick = 1 * s;
      dotted = false;
    } else {
      thick = 1 * s;
      dotted = true;
    }

    var rx = ix - off;
    var ry = iy - off;
    var rw = iw + off * 2;
    var rh = ih + off * 2;

    // Exact draw order (Critique Fix #10):
    // 1. Exterior 1*s #000000 cutout moat along exterior faces of the 4 brackets
    if (thick >= 2 * s && !dotted) {
      pxRect(ctx, stateCache, rx - s, ry - s, armLen + s, s, PALETTE.ABYSS);
      pxRect(ctx, stateCache, rx - s, ry - s, s, armLen + s, PALETTE.ABYSS);

      pxRect(ctx, stateCache, rx + rw - armLen, ry - s, armLen + s, s, PALETTE.ABYSS);
      pxRect(ctx, stateCache, rx + rw, ry - s, s, armLen + s, PALETTE.ABYSS);

      pxRect(ctx, stateCache, rx - s, ry + rh, armLen + s, s, PALETTE.ABYSS);
      pxRect(ctx, stateCache, rx - s, ry + rh - armLen, s, armLen + s, PALETTE.ABYSS);

      pxRect(ctx, stateCache, rx + rw - armLen, ry + rh, armLen + s, s, PALETTE.ABYSS);
      pxRect(ctx, stateCache, rx + rw, ry + rh - armLen, s, armLen + s, PALETTE.ABYSS);
    }

    // 2. 4 Corner Brackets in primary
    drawCornerBracket(ctx, stateCache, "tl", rx, ry, armLen, thick, fx.primary, dotted);
    drawCornerBracket(ctx, stateCache, "tr", rx + rw - 1, ry, armLen, thick, fx.primary, dotted);
    drawCornerBracket(ctx, stateCache, "bl", rx, ry + rh - 1, armLen, thick, fx.primary, dotted);
    drawCornerBracket(ctx, stateCache, "br", rx + rw - 1, ry + rh - 1, armLen, thick, fx.primary, dotted);

    // 3. 1*s Outward Corner Lugs in primary (tNorm in [0.28, 0.74])
    if (tNorm >= 0.28 && tNorm <= 0.74) {
      pxRect(ctx, stateCache, rx - s, ry - s, s, s, fx.primary);
      pxRect(ctx, stateCache, rx + rw, ry - s, s, s, fx.primary);
      pxRect(ctx, stateCache, rx - s, ry + rh, s, s, fx.primary);
      pxRect(ctx, stateCache, rx + rw, ry + rh, s, s, fx.primary);
    }

    // 4. Cardinal Lock Ticks in tickColor (tNorm in [0.32, 0.68])
    if (tNorm >= 0.32 && tNorm <= 0.68) {
      var midX = snapInt(rx + rw / 2);
      var midY = snapInt(ry + rh / 2);
      pxRect(ctx, stateCache, midX - s, ry - 2 * s, 3 * s, s, fx.tickColor);
      pxRect(ctx, stateCache, midX - s, ry + rh + s, 3 * s, s, fx.tickColor);
      pxRect(ctx, stateCache, rx - 2 * s, midY - s, s, 3 * s, fx.tickColor);
      pxRect(ctx, stateCache, rx + rw + s, midY - s, s, 3 * s, fx.tickColor);
    }
  }

  // ---------------------------------------------------------------------------
  // 7. STATELESS ANALYTICAL CAMERA TRAUMA (Critique Fix #8)
  // ---------------------------------------------------------------------------
  function evalTrauma(seed, amp, elapsedMs, durationMs, dirX, dirY, stepMs) {
    if (!amp || amp <= 0 || !durationMs || durationMs <= 0) {
      return { dx: 0, dy: 0 };
    }
    var tau = clamp01(elapsedMs / durationMs);
    if (tau >= 1) return { dx: 0, dy: 0 };

    var env = (1 - tau) * (1 - tau);
    var step = Math.floor(elapsedMs / stepMs) | 0;
    var jx, jy;

    if (step === 0 && (dirX !== 0 || dirY !== 0)) {
      jx = dirX;
      jy = dirY;
    } else {
      var hx = mixSeed32(seed, (step * 2 + 1) >>> 0);
      var hy = mixSeed32(seed, (step * 2 + 2) >>> 0);
      jx = (hx / 4294967295) * 2 - 1;
      jy = (hy / 4294967295) * 2 - 1;
      if (step === 0 && Math.abs(jx) < 0.75 && Math.abs(jy) < 0.75) {
        jx = jx >= 0 ? 1 : -1;
        jy = jy >= 0 ? 0.5 : -0.5;
      }
    }

    var dx = snapInt(jx * amp * env);
    var dy = snapInt(jy * amp * env);

    // Non-zero initial punch guarantee on step === 0 when amp >= 1 (Defect F3 fix)
    if (step === 0 && amp >= 1 && dx === 0 && dy === 0) {
      dx = jx >= 0 ? 1 : -1;
    }

    return { dx: dx, dy: dy };
  }

  // ---------------------------------------------------------------------------
  // 8. ENGINE FACTORY (createEngine)
  // ---------------------------------------------------------------------------
  function createEngine(config) {
    var cfg = config || {};
    var baseSeed = (cfg.seed !== undefined && cfg.seed !== null) ? (Number(cfg.seed) >>> 0) : DEFAULT_SEED;
    var maxActive = Math.max(1, snapInt(cfg.maxActive != null ? cfg.maxActive : 64));
    var maxTraumas = Math.max(1, snapInt(cfg.maxTraumas != null ? cfg.maxTraumas : 16));
    var maxCameraOffset = Math.max(0, snapInt(cfg.maxCameraOffset != null ? cfg.maxCameraOffset : 8));
    var traumaStepMs = Math.max(1, snapInt(cfg.traumaStepMs != null ? cfg.traumaStepMs : 24));

    var effects = [];
    var traumas = [];
    var nextId = 1;

    function evictOldestUnlocked(list) {
      for (var i = 0; i < list.length; i++) {
        if (!list[i].seekLocked) {
          list.splice(i, 1);
          return;
        }
      }
      if (list.length > 0) list.shift();
    }

    function getCameraOffset() {
      var sumDx = 0;
      var sumDy = 0;
      var i, fx, tr, off;

      // Locked formula (Critique Fix #8): sum per-source integer roundInt offsets, then clamp
      for (i = 0; i < effects.length; i++) {
        fx = effects[i];
        if (fx.traumaAmp > 0) {
          off = evalTrauma(fx.seed, fx.traumaAmp, fx.elapsedMs, fx.traumaDurationMs, fx.dirX, fx.dirY, traumaStepMs);
          sumDx += off.dx;
          sumDy += off.dy;
        }
      }
      for (i = 0; i < traumas.length; i++) {
        tr = traumas[i];
        off = evalTrauma(tr.seed, tr.amp, tr.elapsedMs, tr.durationMs, tr.dirX, tr.dirY, traumaStepMs);
        sumDx += off.dx;
        sumDy += off.dy;
      }

      if (sumDx > maxCameraOffset) sumDx = maxCameraOffset;
      else if (sumDx < -maxCameraOffset) sumDx = -maxCameraOffset;
      if (sumDy > maxCameraOffset) sumDy = maxCameraOffset;
      else if (sumDy < -maxCameraOffset) sumDy = -maxCameraOffset;

      return {
        dx: snapInt(sumDx),
        dy: snapInt(sumDy)
      };
    }

    function spawn(type, opts) {
      if (typeof type !== "string" || !VALID_TYPE_SET[type]) {
        throw new Error("OLMMicroFX: unknown effect type: " + String(type));
      }
      var o = opts || {};
      var id = nextId++;
      var seed = (o.seed !== undefined && o.seed !== null)
        ? (Number(o.seed) >>> 0)
        : mixSeed32(hashString32(type), mixSeed32(baseSeed, id));
      var s = Math.max(1, snapInt(o.scale != null ? o.scale : 1));

      var fx;
      if (type === TYPES.PIP_SHATTER) {
        fx = buildPipShatter(id, seed, o, s);
      } else if (type === TYPES.PIP_FORGE) {
        fx = buildPipForge(id, seed, o, s);
      } else if (type === TYPES.CLAIMED_DISSOLVE) {
        fx = buildClaimedDissolve(id, seed, o, s);
      } else if (type === TYPES.STATUS_STAMP) {
        fx = buildStatusStamp(id, seed, o, s);
      } else {
        fx = buildSelectionSnap(id, seed, o, s);
      }

      // Attach camera trauma fields (default 0 except selection_snap: 4 lethal / 2 standard)
      var defaultTrauma = 0;
      if (type === TYPES.SELECTION_SNAP) {
        defaultTrauma = fx.isLethal ? 4 : 2;
      }
      var rawTrauma = o.trauma !== undefined && o.trauma !== null ? Number(o.trauma) : defaultTrauma;
      if (!Number.isFinite(rawTrauma) || rawTrauma < 0) rawTrauma = 0;
      var traumaAmp = Math.min(maxCameraOffset, snapInt(rawTrauma));
      var defaultTraumaDur = traumaAmp >= 3 ? 260 : 180;
      var traumaDur = safeDuration(o.traumaDurationMs, defaultTraumaDur, 24);
      var dir = normalizeDir(o.dirX, o.dirY);

      fx.traumaAmp = traumaAmp;
      fx.traumaDurationMs = traumaDur;
      fx.dirX = dir.dirX;
      fx.dirY = dir.dirY;

      if (effects.length >= maxActive) {
        evictOldestUnlocked(effects);
      }
      effects.push(fx);
      return id;
    }

    function addCameraTrauma(magnitude, seed, opts) {
      var mag = Number(magnitude);
      if (!Number.isFinite(mag) || mag <= 0) return 0;
      var amp = Math.min(maxCameraOffset, Math.max(1, snapInt(mag)));
      if (amp <= 0) return 0;
      var o = opts || {};
      var id = nextId++;
      var resolvedSeed = (seed !== undefined && seed !== null)
        ? (Number(seed) >>> 0)
        : mixSeed32(hashString32("camera_trauma"), mixSeed32(baseSeed, id));
      var defaultDur = amp >= 3 ? 220 : 150;
      var durationMs = safeDuration(o.durationMs, defaultDur, 24);
      var dir = normalizeDir(o.dirX, o.dirY);

      if (traumas.length >= maxTraumas) {
        evictOldestUnlocked(traumas);
      }
      traumas.push({
        id: id,
        type: "camera_trauma",
        seed: resolvedSeed,
        amp: amp,
        durationMs: durationMs,
        elapsedMs: 0,
        seekLocked: false,
        dirX: dir.dirX,
        dirY: dir.dirY
      });
      return id;
    }

    function update(dtMs) {
      var dt = (typeof dtMs === "number" && Number.isFinite(dtMs) && dtMs > 0) ? dtMs : 0;
      var i;

      for (i = effects.length - 1; i >= 0; i--) {
        var fx = effects[i];
        if (dt > 0) {
          fx.seekLocked = false;
          fx.elapsedMs += dt;
        }
        if (!fx.seekLocked && fx.elapsedMs >= fx.durationMs) {
          effects.splice(i, 1);
        }
      }

      for (i = traumas.length - 1; i >= 0; i--) {
        var tr = traumas[i];
        if (dt > 0) {
          tr.seekLocked = false;
          tr.elapsedMs += dt;
        }
        if (!tr.seekLocked && tr.elapsedMs >= tr.durationMs) {
          traumas.splice(i, 1);
        }
      }

      return effects.length | 0;
    }

    function render(ctx) {
      if (!ctx || effects.length === 0) return;

      ctx.save();
      try {
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
        ctx.shadowColor = "transparent";
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;

        var stateCache = { fillStyle: null };
        for (var i = 0; i < effects.length; i++) {
          var fx = effects[i];
          if (fx.type === TYPES.PIP_SHATTER) {
            renderPipShatter(ctx, stateCache, fx);
          } else if (fx.type === TYPES.PIP_FORGE) {
            renderPipForge(ctx, stateCache, fx);
          } else if (fx.type === TYPES.CLAIMED_DISSOLVE) {
            renderClaimedDissolve(ctx, stateCache, fx);
          } else if (fx.type === TYPES.STATUS_STAMP) {
            renderStatusStamp(ctx, stateCache, fx);
          } else if (fx.type === TYPES.SELECTION_SNAP) {
            renderSelectionSnap(ctx, stateCache, fx);
          }
        }
      } finally {
        ctx.restore();
      }
    }

    function seek(effectId, tNorm) {
      var target = null;
      var i;
      for (i = 0; i < effects.length; i++) {
        if (effects[i].id === effectId) {
          target = effects[i];
          break;
        }
      }
      if (!target) {
        for (i = 0; i < traumas.length; i++) {
          if (traumas[i].id === effectId) {
            target = traumas[i];
            break;
          }
        }
      }
      if (!target) return null;

      var rawT = Number(tNorm);
      var u = Number.isFinite(rawT) ? clamp01(rawT) : (rawT === Infinity ? 1 : 0);
      target.elapsedMs = u * target.durationMs;
      target.seekLocked = true;

      return {
        id: target.id,
        type: target.type,
        tNorm: u,
        elapsedMs: target.elapsedMs,
        durationMs: target.durationMs,
        cameraOffset: getCameraOffset()
      };
    }

    function clear() {
      effects.length = 0;
      traumas.length = 0;
    }

    function getActiveCount() {
      return effects.length | 0;
    }

    function listEffects() {
      var out = new Array(effects.length);
      for (var i = 0; i < effects.length; i++) {
        var fx = effects[i];
        out[i] = {
          id: fx.id,
          type: fx.type,
          x: fx.x,
          y: fx.y,
          w: fx.w,
          h: fx.h,
          scale: fx.scale,
          seed: fx.seed,
          elapsedMs: fx.elapsedMs,
          durationMs: fx.durationMs,
          tNorm: clamp01(fx.elapsedMs / fx.durationMs),
          seekLocked: fx.seekLocked
        };
      }
      return out;
    }

    return Object.freeze({
      spawn: spawn,
      update: update,
      render: render,
      seek: seek,
      addCameraTrauma: addCameraTrauma,
      getCameraOffset: getCameraOffset,
      clear: clear,
      getActiveCount: getActiveCount,
      listEffects: listEffects
    });
  }

  // ---------------------------------------------------------------------------
  // 9. DEFAULT SINGLETON & MODULE EXPORT
  // ---------------------------------------------------------------------------
  var defaultEngine = createEngine();

  var OLMMicroFX = Object.freeze({
    VERSION: VERSION,
    TYPES: TYPES,
    EFFECT_TYPES: TYPES,
    PALETTE: PALETTE,
    BAYER_4X4: BAYER_4X4,
    bayer4Bit: bayer4Bit,
    snapInt: snapInt,
    createPRNG: createPRNG,
    hashString32: hashString32,
    mixSeed32: mixSeed32,
    hashSeed: hashSeed,
    createEngine: createEngine,
    getDefaultEngine: function () { return defaultEngine; },
    spawn: function (type, opts) { return defaultEngine.spawn(type, opts); },
    update: function (dtMs) { return defaultEngine.update(dtMs); },
    render: function (ctx) { return defaultEngine.render(ctx); },
    seek: function (effectId, tNorm) { return defaultEngine.seek(effectId, tNorm); },
    addCameraTrauma: function (magnitude, seed, opts) { return defaultEngine.addCameraTrauma(magnitude, seed, opts); },
    getCameraOffset: function () { return defaultEngine.getCameraOffset(); },
    clear: function () { return defaultEngine.clear(); },
    getActiveCount: function () { return defaultEngine.getActiveCount(); },
    listEffects: function () { return defaultEngine.listEffects(); }
  });

  return OLMMicroFX;
});
