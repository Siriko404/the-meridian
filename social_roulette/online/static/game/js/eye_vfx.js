/* ============================================================================
 * ONE LAST MERCY — PHASE 2A: ALL-SEEING EYE VFX ENGINE (window.OLMEyeVFX)
 * File: build/eye_vfx.js (Assembled UMD/IIFE + CommonJS, zero dependencies)
 *
 * Constitution & Hard Invariants:
 *   - 100% integer pixel & ordered Bayer 4x4/8x8 rasterization (0% AA, 0% warm/gold).
 *   - Locked palette: #000000, #FFFFFF, #444444, #666666, #888888, #C8102E (lethal-gated).
 *   - ZERO #555555 on Canvas2D, ZERO ctx.arc/ellipse/lineTo/stroke/bezierCurveTo,
 *     ZERO gradients, ZERO blur shadows, ZERO swallowed render errors in try/catch.
 *   - Cathedral Stage & Seat Monoliths (5p desktop & 12p mobile) rendered via
 *     bundled OLMSeatStage before Eye, ritual VFX, and Altar Plaque.
 *   - Anti-Stomp Law: Stepped Altar Plaque ALWAYS renders strictly below
 *     eyeCenterY + southernFinialOffset + margin with Top-Clamped Obsidian Moat.
 *   - Fail-closed privacy for OMEN and PURGE (zero backdoors; zero Rite Eye VFX).
 * ============================================================================ */
(function (global) {
  "use strict";

  // =========================================================================
  // BUNDLED PART: _part_core
  // =========================================================================
  var _part_core = (function () {
    var module = { exports: {} };
    var exports = module.exports;
/* build/parts/eye_core.js — One Last Mercy Phase 2A Eye Core & Sentient Idle Character
 * Exports: window.OLMEyeCore (browser UMD/IIFE) & module.exports (Node CommonJS).
 *
 * STRICT CONSTITUTION:
 * - 100% integer pixel & ordered Bayer 4x4/8x8 rasterization (0% AA, 0% warm/gold).
 * - Palette locked to: #000000, #FFFFFF, #444444, #666666, #888888, #C8102E (lethal-gated).
 * - ZERO #555555 on Canvas2D, ZERO ctx.arc/ellipse/lineTo/stroke/bezierCurveTo, ZERO gradients/shadows.
 * - Anti-Stomp Law: Stepped Altar Plaque ALWAYS renders strictly below eyeCenterY + southernFinialOffset + margin.
 * - Zero silent try/catch swallowing of render errors.
 */
(function (global) {
  "use strict";

  // =========================================================================
  // 1. LOCKED PALETTE & COLOR GUARD
  // =========================================================================
  const PALETTE = Object.freeze({
    ABYSS: "#000000",
    STARK: "#FFFFFF",
    ASH_DARK: "#444444",
    ASH_MID: "#666666",
    ASH_LIGHT: "#888888",
    ARTERIAL: "#C8102E"
  });

  const RGBA = Object.freeze({
    ABYSS: new Uint8ClampedArray([0, 0, 0, 255]),
    STARK: new Uint8ClampedArray([255, 255, 255, 255]),
    ASH_DARK: new Uint8ClampedArray([68, 68, 68, 255]),
    ASH_MID: new Uint8ClampedArray([102, 102, 102, 255]),
    ASH_LIGHT: new Uint8ClampedArray([136, 136, 136, 255]),
    ARTERIAL: new Uint8ClampedArray([200, 16, 46, 255])
  });

  const HEX_TO_RGBA = Object.freeze({
    "#000000": RGBA.ABYSS,
    "#FFFFFF": RGBA.STARK,
    "#444444": RGBA.ASH_DARK,
    "#666666": RGBA.ASH_MID,
    "#888888": RGBA.ASH_LIGHT,
    "#C8102E": RGBA.ARTERIAL
  });

  function normalizeHex(hex) {
    if (typeof hex !== "string") {
      throw new TypeError("[OLMEyeCore] Color must be a hex string, got: " + typeof hex);
    }
    const h = hex.trim().toUpperCase();
    if (h === "#000") return "#000000";
    if (h === "#FFF") return "#FFFFFF";
    if (h === "#444") return "#444444";
    if (h === "#666") return "#666666";
    if (h === "#888") return "#888888";
    return h;
  }

  function assertAllowedColor(hex, opts) {
    const o = opts || {};
    const norm = normalizeHex(hex);
    if (!HEX_TO_RGBA[norm]) {
      throw new RangeError("[OLMEyeCore] Illegal non-palette color rejected: " + hex);
    }
    if (norm === PALETTE.ARTERIAL && !o.lethal && !o.danger) {
      throw new RangeError("[OLMEyeCore] Arterial Crimson (#C8102E) requires { lethal: true } guard");
    }
    if (o.strict1Bit && norm !== PALETTE.ABYSS && norm !== PALETTE.STARK && norm !== PALETTE.ARTERIAL) {
      throw new RangeError("[OLMEyeCore] Gray color rejected in strict1Bit mode: " + norm);
    }
    return norm;
  }

  function colorToRgba(hex, opts) {
    const norm = assertAllowedColor(hex, opts);
    return HEX_TO_RGBA[norm];
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function snapOdd(n) {
    const i = Math.round(n);
    return i <= 1 ? 1 : (i | 1);
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function createRng(seed) {
    let a = (seed === undefined ? 0x4F4C4D32 : seed) >>> 0;
    return function next() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // =========================================================================
  // 2. ORDERED BAYER 4x4 & 8x8 MATRICES (HALF-STEP CENTERED)
  // =========================================================================
  const BAYER_4X4 = new Uint8Array([
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ]);

  const BAYER_8X8 = new Uint8Array([
     0, 32,  8, 40,  2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44,  4, 36, 14, 46,  6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
     3, 35, 11, 43,  1, 33,  9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47,  7, 39, 13, 45,  5, 37,
    63, 31, 55, 23, 61, 29, 53, 21
  ]);

  function bayer4Bit(x, y, intensity) {
    if (intensity <= 0) return 0;
    if (intensity >= 1) return 1;
    const idx = ((y & 3) << 2) | (x & 3);
    return intensity > (BAYER_4X4[idx] + 0.5) / 16 ? 1 : 0;
  }

  function bayer8Bit(x, y, intensity) {
    if (intensity <= 0) return 0;
    if (intensity >= 1) return 1;
    const idx = ((y & 7) << 3) | (x & 7);
    return intensity > (BAYER_8X8[idx] + 0.5) / 64 ? 1 : 0;
  }

  // =========================================================================
  // 3. INTEGER PIXEL SURFACE & DUAL-TARGET PLOTTER (DOM + HEADLESS NODE)
  // =========================================================================
  function getDecoArt() {
    return (global && global.DecoArt) ? global.DecoArt : null;
  }

  class FallbackPixelSurface {
    constructor(width, height, fillRgba) {
      this.w = Math.max(1, width | 0);
      this.h = Math.max(1, height | 0);
      this.data = new Uint8ClampedArray(this.w * this.h * 4);
      this.clear(fillRgba || RGBA.ABYSS);
    }

    clear(rgba) {
      const c = rgba || RGBA.ABYSS;
      const d = this.data;
      const r = c[0], g = c[1], b = c[2], a = c[3];
      for (let i = 0; i < d.length; i += 4) {
        d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a;
      }
      return this;
    }

    px(x, y, rgba) {
      const xi = x | 0;
      const yi = y | 0;
      if (xi < 0 || xi >= this.w || yi < 0 || yi >= this.h) return;
      const p = (yi * this.w + xi) << 2;
      const d = this.data;
      d[p] = rgba[0]; d[p + 1] = rgba[1]; d[p + 2] = rgba[2]; d[p + 3] = rgba[3];
    }

    fillRect(x, y, w, h, rgba) {
      const x0 = Math.max(0, x | 0);
      const y0 = Math.max(0, y | 0);
      const x1 = Math.min(this.w, (x | 0) + (w | 0));
      const y1 = Math.min(this.h, (y | 0) + (h | 0));
      if (x1 <= x0 || y1 <= y0) return;
      const d = this.data;
      const r = rgba[0], g = rgba[1], b = rgba[2], a = rgba[3];
      for (let yy = y0; yy < y1; yy++) {
        let p = (yy * this.w + x0) << 2;
        for (let xx = x0; xx < x1; xx++) {
          d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = a;
          p += 4;
        }
      }
    }

    toImageData(ctx) {
      if (ctx && typeof ctx.createImageData === "function") {
        const img = ctx.createImageData(this.w, this.h);
        img.data.set(this.data);
        return img;
      }
      return { width: this.w, height: this.h, data: this.data };
    }

    blitTo(ctx, dx, dy) {
      if (!ctx || typeof ctx.putImageData !== "function") return;
      ctx.imageSmoothingEnabled = false;
      ctx.putImageData(this.toImageData(ctx), (dx || 0) | 0, (dy || 0) | 0);
    }
  }

  function createSurface(w, h, fillRgba) {
    const DA = getDecoArt();
    if (DA && typeof DA.PixelSurface === "function") {
      return new DA.PixelSurface(w, h, fillRgba || RGBA.ABYSS);
    }
    return new FallbackPixelSurface(w, h, fillRgba || RGBA.ABYSS);
  }

  function isSurfaceLike(target) {
    return Boolean(target && typeof target.px === "function" && typeof target.fillRect === "function" && target.data);
  }

  function makePlotter(target) {
    if (!target) {
      throw new TypeError("[OLMEyeCore] makePlotter: invalid target");
    }
    if (isSurfaceLike(target)) {
      return {
        isSurface: true,
        w: target.w,
        h: target.h,
        px: function (x, y, hex, opts) {
          target.px(x | 0, y | 0, colorToRgba(hex, opts));
        },
        rect: function (x, y, w, h, hex, opts) {
          target.fillRect(x | 0, y | 0, w | 0, h | 0, colorToRgba(hex, opts));
        }
      };
    }
    let ctx = target;
    if (typeof target.getContext === "function") {
      ctx = target.getContext("2d");
    }
    if (!ctx || typeof ctx.fillRect !== "function") {
      throw new TypeError("[OLMEyeCore] makePlotter: target must be PixelSurface, HTMLCanvasElement, or CanvasRenderingContext2D");
    }
    ctx.imageSmoothingEnabled = false;
    let lastHex = null;
    const setFill = function (hex, opts) {
      const norm = assertAllowedColor(hex, opts);
      if (norm !== lastHex) {
        ctx.fillStyle = norm;
        lastHex = norm;
      }
    };
    return {
      isSurface: false,
      ctx: ctx,
      w: ctx.canvas ? ctx.canvas.width : 0,
      h: ctx.canvas ? ctx.canvas.height : 0,
      px: function (x, y, hex, opts) {
        setFill(hex, opts);
        ctx.fillRect(x | 0, y | 0, 1, 1);
      },
      rect: function (x, y, w, h, hex, opts) {
        const rw = w | 0;
        const rh = h | 0;
        if (rw <= 0 || rh <= 0) return;
        setFill(hex, opts);
        ctx.fillRect(x | 0, y | 0, rw, rh);
      }
    };
  }

  // =========================================================================
  // 4. INTEGER PRIMITIVE DRAW HELPERS (0% AA, 0% WARM/GOLD)
  // =========================================================================
  function drawPixelLine(target, x0, y0, x1, y1, color, opts) {
    if (!isFinite(x0) || !isFinite(y0) || !isFinite(x1) || !isFinite(y1)) return;
    const o = opts || {};
    const norm = assertAllowedColor(color || PALETTE.STARK, o);
    const p = makePlotter(target);
    const thick = Math.max(1, (o.thickness || 1) | 0);
    const dashOn = o.dotted ? (o.dashOn || 1) : (o.dashOn || 0);
    const dashOff = o.dotted ? (o.gap || o.dashOff || 2) : (o.dashOff || 0);
    const period = (dashOn > 0 && dashOff > 0) ? (dashOn + dashOff) : 0;

    let xi0 = Math.round(x0);
    let yi0 = Math.round(y0);
    const xi1 = Math.round(x1);
    const yi1 = Math.round(y1);
    const dx = Math.abs(xi1 - xi0);
    const dy = -Math.abs(yi1 - yi0);
    const sx = xi0 < xi1 ? 1 : -1;
    const sy = yi0 < yi1 ? 1 : -1;
    let err = dx + dy;
    let step = 0;
    const half = thick >> 1;

    const maxSteps = Math.min(8192, dx + Math.abs(dy) + 4);
    while (step <= maxSteps) {
      if (!period || (step % period) < dashOn) {
        if (thick === 1) {
          p.px(xi0, yi0, norm, o);
        } else {
          p.rect(xi0 - half, yi0 - half, thick, thick, norm, o);
        }
      }
      if (xi0 === xi1 && yi0 === yi1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; xi0 += sx; }
      if (e2 <= dx) { err += dx; yi0 += sy; }
      step++;
    }
  }

  // Pure integer Midpoint Ellipse plotter (0% AA — replaces ctx.ellipse / ctx.arc)
  function drawMidpointEllipse(target, cx, cy, rx, ry, color, opts) {
    const o = opts || {};
    const norm = assertAllowedColor(color || PALETTE.ASH_DARK, o);
    const p = makePlotter(target);
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const a = Math.max(1, Math.round(rx));
    const b = Math.max(1, Math.round(ry));
    const dotted = Boolean(o.dotted);
    const dashOn = o.dashOn || 1;
    const dashOff = o.dashOff || 2;
    const period = dotted ? (dashOn + dashOff) : 0;
    let step = 0;

    const maskFn = o.maskFn || null;
    const plot4 = function (x, y) {
      if (!period || (step % period) < dashOn) {
        if (!maskFn || !maskFn(icx + x, icy + y)) p.px(icx + x, icy + y, norm, o);
        if (!maskFn || !maskFn(icx - x, icy + y)) p.px(icx - x, icy + y, norm, o);
        if (!maskFn || !maskFn(icx + x, icy - y)) p.px(icx + x, icy - y, norm, o);
        if (!maskFn || !maskFn(icx - x, icy - y)) p.px(icx - x, icy - y, norm, o);
      }
      step++;
    };

    const a2 = a * a;
    const b2 = b * b;
    let x = 0;
    let y = b;
    let px = 0;
    let py = 2 * a2 * y;

    // Region 1
    let d1 = Math.round(b2 - (a2 * b) + (0.25 * a2));
    while (px < py) {
      plot4(x, y);
      x++;
      px += 2 * b2;
      if (d1 < 0) {
        d1 += b2 + px;
      } else {
        y--;
        py -= 2 * a2;
        d1 += b2 + px - py;
      }
    }

    // Region 2
    let d2 = Math.round(b2 * (x + 0.5) * (x + 0.5) + a2 * (y - 1) * (y - 1) - a2 * b2);
    while (y >= 0) {
      plot4(x, y);
      y--;
      py -= 2 * a2;
      if (d2 > 0) {
        d2 += a2 - py;
      } else {
        x++;
        px += 2 * b2;
        d2 += a2 - py + px;
      }
    }
  }

  function drawDiamond(target, cx, cy, r, color, opts) {
    const o = opts || {};
    const norm = assertAllowedColor(color || PALETTE.STARK, o);
    const p = makePlotter(target);
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const rad = Math.max(0, Math.round(r));
    const hollow = Boolean(o.hollow);
    for (let dy = -rad; dy <= rad; dy++) {
      const span = rad - Math.abs(dy);
      if (hollow) {
        p.px(icx - span, icy + dy, norm, o);
        p.px(icx + span, icy + dy, norm, o);
      } else {
        p.rect(icx - span, icy + dy, span * 2 + 1, 1, norm, o);
      }
    }
  }

  function fillBayerRect(target, x, y, w, h, opts) {
    const o = opts || {};
    const p = makePlotter(target);
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    if (iw <= 0 || ih <= 0) return;

    const matrix = o.matrix === 4 ? 4 : 8;
    const density = clamp(o.density !== undefined ? o.density : 0.25, 0, 1);
    const dotSize = Math.max(1, (o.dotSize || 1) | 0);
    const fg = assertAllowedColor(o.fg || o.color || PALETTE.STARK, o);
    const bg = o.bg === null ? null : assertAllowedColor(o.bg || PALETTE.ABYSS, o);
    const bitFn = matrix === 4 ? bayer4Bit : bayer8Bit;

    if (bg !== null) {
      p.rect(ix, iy, iw, ih, bg, o);
    }
    for (let yy = 0; yy < ih; yy += dotSize) {
      const rh = Math.min(dotSize, ih - yy);
      const by = (iy + yy) / dotSize;
      for (let xx = 0; xx < iw; xx += dotSize) {
        const bx = (ix + xx) / dotSize;
        if (bitFn(bx | 0, by | 0, density)) {
          const rw = Math.min(dotSize, iw - xx);
          p.rect(ix + xx, iy + yy, rw, rh, fg, o);
        }
      }
    }
  }

  function drawDottedRect(target, x, y, w, h, color, opts) {
    const o = opts || {};
    const norm = assertAllowedColor(color || PALETTE.ASH_MID, o);
    const p = makePlotter(target);
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    if (iw < 2 || ih < 2) return;
    const on = Math.max(1, (o.dotOn || 1) | 0);
    const off = Math.max(1, (o.dotOff || 2) | 0);
    const period = on + off;

    for (let dx = 0; dx < iw; dx++) {
      if ((dx % period) < on) {
        p.px(ix + dx, iy, norm, o);
        p.px(ix + dx, iy + ih - 1, norm, o);
      }
    }
    for (let dy = 1; dy < ih - 1; dy++) {
      if ((dy % period) < on) {
        p.px(ix, iy + dy, norm, o);
        p.px(ix + iw - 1, iy + dy, norm, o);
      }
    }
  }

  // Stepped Art Deco Ziggurat Frame (or strict dotted #666666 locked frame with 0% #FFFFFF)
  function drawSteppedFrame(target, x, y, w, h, opts) {
    const o = opts || {};
    const p = makePlotter(target);
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    if (iw < 8 || ih < 8) return;

    const bg = o.bg === null ? null : assertAllowedColor(o.bg || PALETTE.ABYSS, o);
    if (bg !== null) {
      p.rect(ix, iy, iw, ih, bg, o);
    }

    if (o.locked) {
      // Mandatory Dotted-Lock Law: 1px dotted #666666, 0% #FFFFFF
      drawDottedRect(target, ix, iy, iw, ih, PALETTE.ASH_MID, { dotOn: 1, dotOff: 2 });
      return;
    }

    const color = assertAllowedColor(o.color || (o.lethal ? PALETTE.ARTERIAL : PALETTE.STARK), o);
    const step = Math.max(3, (o.notch || 4) | 0);

    // Strict 90-degree orthogonal Art Deco Monument Frame (0px border-radius, zero rounded bevels)
    p.rect(ix, iy, iw, 1, color, o);
    p.rect(ix, iy + ih - 1, iw, 1, color, o);
    p.rect(ix, iy, 1, ih, color, o);
    p.rect(ix + iw - 1, iy, 1, ih, color, o);

    // Crisp 90-degree stepped inner Art Deco corner brackets (2px gutter)
    p.rect(ix + 2, iy + 2, step, 1, color, o);
    p.rect(ix + 2, iy + 2, 1, step, color, o);
    p.rect(ix + iw - 2 - step, iy + 2, step, 1, color, o);
    p.rect(ix + iw - 3, iy + 2, 1, step, color, o);
    p.rect(ix + 2, iy + ih - 3, step, 1, color, o);
    p.rect(ix + 2, iy + ih - 2 - step, 1, step, color, o);
    p.rect(ix + iw - 2 - step, iy + ih - 3, step, 1, color, o);
    p.rect(ix + iw - 3, iy + ih - 2 - step, 1, step, color, o);

    // Inner architectural hairline separated by GUTTER_MIN = 2px
    if (o.innerRule !== false && iw >= 24 && ih >= 14) {
      const innerColor = assertAllowedColor(o.innerColor || (o.lethal ? PALETTE.ARTERIAL : PALETTE.ASH_DARK), o);
      p.rect(ix + step + 4, iy + 2, iw - (step + 4) * 2, 1, innerColor, o);
      p.rect(ix + step + 4, iy + ih - 3, iw - (step + 4) * 2, 1, innerColor, o);
    }
  }

  // =========================================================================
  // 5. CRISP 1-BIT 5x7 BITMAP FONT (0% AA, 0% SUBPIXEL FRINGES)
  // =========================================================================
  // Each glyph is 7 rows of 5-bit masks (MSB = leftmost column, bit 4..0)
  const FONT_5X7 = Object.freeze({
    " ": [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
    "A": [0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
    "B": [0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E],
    "C": [0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E],
    "D": [0x1E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1E],
    "E": [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F],
    "F": [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10],
    "G": [0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F],
    "H": [0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
    "I": [0x0E, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0E],
    "J": [0x07, 0x02, 0x02, 0x02, 0x12, 0x12, 0x0C],
    "K": [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
    "L": [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F],
    "M": [0x11, 0x1B, 0x15, 0x15, 0x11, 0x11, 0x11],
    "N": [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
    "O": [0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E],
    "P": [0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10],
    "Q": [0x0E, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0D],
    "R": [0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11],
    "S": [0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E],
    "T": [0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
    "U": [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E],
    "V": [0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04],
    "W": [0x11, 0x11, 0x11, 0x15, 0x15, 0x1B, 0x11],
    "X": [0x11, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x11],
    "Y": [0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04],
    "Z": [0x1F, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1F],
    "0": [0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E],
    "1": [0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E],
    "2": [0x0E, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1F],
    "3": [0x1E, 0x01, 0x01, 0x0E, 0x01, 0x01, 0x1E],
    "4": [0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02],
    "5": [0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E],
    "6": [0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E],
    "7": [0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
    "8": [0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E],
    "9": [0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C],
    ".": [0x00, 0x00, 0x00, 0x00, 0x00, 0x0C, 0x0C],
    ",": [0x00, 0x00, 0x00, 0x00, 0x04, 0x04, 0x08],
    ":": [0x00, 0x0C, 0x0C, 0x00, 0x0C, 0x0C, 0x00],
    ";": [0x00, 0x04, 0x04, 0x00, 0x04, 0x04, 0x08],
    "-": [0x00, 0x00, 0x00, 0x1F, 0x00, 0x00, 0x00],
    "−": [0x00, 0x00, 0x00, 0x1F, 0x00, 0x00, 0x00],
    "—": [0x00, 0x00, 0x00, 0x1F, 0x00, 0x00, 0x00],
    "+": [0x00, 0x04, 0x04, 0x1F, 0x04, 0x04, 0x00],
    "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
    "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04],
    "?": [0x0E, 0x11, 0x01, 0x06, 0x04, 0x00, 0x04],
    "·": [0x00, 0x00, 0x04, 0x0E, 0x04, 0x00, 0x00],
    "•": [0x00, 0x00, 0x04, 0x0E, 0x04, 0x00, 0x00],
    "×": [0x00, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x00],
    "*": [0x04, 0x15, 0x0E, 0x1F, 0x0E, 0x15, 0x04],
    "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
    ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
    "[": [0x0E, 0x08, 0x08, 0x08, 0x08, 0x08, 0x0E],
    "]": [0x0E, 0x02, 0x02, 0x02, 0x02, 0x02, 0x0E],
    "'": [0x04, 0x04, 0x08, 0x00, 0x00, 0x00, 0x00],
    "%": [0x18, 0x19, 0x02, 0x04, 0x08, 0x13, 0x03],
    "=": [0x00, 0x00, 0x1F, 0x00, 0x1F, 0x00, 0x00],
    "<": [0x02, 0x04, 0x08, 0x10, 0x08, 0x04, 0x02],
    ">": [0x08, 0x04, 0x02, 0x01, 0x02, 0x04, 0x08],
    "#": [0x0A, 0x1F, 0x0A, 0x0A, 0x1F, 0x0A, 0x00],
    "_": [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x1F],
    "&": [0x0C, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0D]
  });

  function measureBitmapText(text, scale, tracking) {
    const str = String(text || "").toUpperCase();
    const sc = Math.max(1, Math.round(scale || 1));
    const tr = tracking !== undefined ? Math.max(0, Math.round(tracking)) : sc;
    if (!str.length) return { width: 0, height: 7 * sc };
    const charW = 5 * sc;
    const width = str.length * charW + (str.length - 1) * tr;
    return { width: width, height: 7 * sc };
  }

  function drawBitmapText(target, text, x, y, color, opts) {
    const o = opts || {};
    const str = String(text || "").toUpperCase();
    if (!str.length) return { width: 0, height: 0 };
    const norm = assertAllowedColor(color || PALETTE.STARK, o);
    const p = makePlotter(target);
    const sc = Math.max(1, Math.round(o.scale || 1));
    const tr = o.tracking !== undefined ? Math.max(0, Math.round(o.tracking)) : sc;
    const m = measureBitmapText(str, sc, tr);
    let cursorX = Math.round(o.alignCenter ? (x - m.width / 2) : x);
    const baseY = Math.round(y);
    const stepX = 5 * sc + tr;

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const glyph = FONT_5X7[ch] || FONT_5X7[" "];
      for (let row = 0; row < 7; row++) {
        const mask = glyph[row];
        if (!mask) continue;
        const py = baseY + row * sc;
        for (let col = 0; col < 5; col++) {
          if (mask & (1 << (4 - col))) {
            p.rect(cursorX + col * sc, py, sc, sc, norm, o);
          }
        }
      }
      cursorX += stepX;
    }
    return m;
  }

  // =========================================================================
  // 6. UNIFIED EYE GEOMETRY AUTHORITY & ANTI-STOMP LAW
  // =========================================================================
  const PRESETS = Object.freeze({
    crest_mini:         Object.freeze({ w: 73,  h: 31,  cy: 15, hw: 26, hh: 11, ri: 8,  beam: false, compact: true  }),
    compact_12p:        Object.freeze({ w: 145, h: 97,  cy: 48, hw: 44, hh: 21, ri: 17, beam: false, compact: true  }),
    sanctum_5p:         Object.freeze({ w: 193, h: 129, cy: 64, hw: 60, hh: 28, ri: 23, beam: false, compact: false }),
    cathedral_judgment: Object.freeze({ w: 193, h: 321, cy: 64, hw: 60, hh: 28, ri: 23, beam: true,  compact: false })
  });

  function rectsIntersect(a, b) {
    if (!a || !b) return false;
    return !(
      (a.x + a.w) <= b.x ||
      (b.x + b.w) <= a.x ||
      (a.y + a.h) <= b.y ||
      (b.y + b.h) <= a.y
    );
  }

  function computeEyeGeometry(presetName, eyeCenterX, eyeCenterY, pixelScale, mode, stageW, stageH) {
    const key = PRESETS[presetName] ? presetName : "sanctum_5p";
    const preset = PRESETS[key];
    const k = Math.max(1, Math.round(pixelScale || 1));
    const cx = Math.round(eyeCenterX !== undefined ? eyeCenterX : ((preset.w - 1) >> 1) * k);
    const cy = Math.round(eyeCenterY !== undefined ? eyeCenterY : preset.cy * k);
    const isMobile = mode === "mobile" || (mode !== "desktop" && (stageW ? stageW < 600 : preset.compact));
    const moatPad = isMobile ? 8 : 12;

    const bufW = preset.w * k;
    const bufH = preset.h * k;
    const hw = preset.hw * k;
    const hh = preset.hh * k;
    const ri = preset.ri * k;

    // Ground truth from deco_art.js _mod_06 L2816-2822:
    // syBase = cy + hh + 11, syBot = cy + hh + 23
    const southernFinialOffset = (preset.hh + 23) * k;
    const syBase = cy + (preset.hh + 11) * k;
    const syBot = cy + southernFinialOffset;
    const nyTop = cy - (preset.hh + 26) * k;

    const margin = 5 * k;
    const plaqueY = cy + (preset.hh + 28) * k; // === syBot + 5*k
    const plaqueH = 23 * k;
    const maxPlaqueW = isMobile
      ? Math.min((stageW || 390) - 24, 229)
      : Math.min((stageW || 960) - 48, 340);

    // Top-Clamped Obsidian Moat (Wave 3 AS-01): never erases South Altar Needle tip
    const moatTop = Math.max(syBot + 2 * k, plaqueY - moatPad);
    const plaqueMoatBottom = plaqueY + plaqueH + moatPad;
    const fulcrumY = plaqueMoatBottom + 10 * k; // Wave 3 AS-05: strictly below plaque moat

    const eyeCoreBBox = {
      x: cx - hw,
      y: cy - hh,
      w: hw * 2 + 1,
      h: hh * 2 + 1 + k
    };

    const southernFinialBBox = {
      x: cx - 2 * k,
      y: syBase,
      w: 5 * k,
      h: 12 * k + 1
    };

    const eyeNoStompBBox = {
      x: cx - (preset.hw + 19) * k,
      y: nyTop,
      w: 2 * (preset.hw + 19) * k + 1,
      h: (2 * preset.hh + 49) * k + 1
    };

    const defaultPlaqueW = snapOdd(Math.min(maxPlaqueW, 185 * k));
    const plaqueBBox = {
      x: Math.round(cx - defaultPlaqueW / 2),
      y: plaqueY,
      w: defaultPlaqueW,
      h: plaqueH
    };

    const plaqueMoatBBox = {
      x: plaqueBBox.x - moatPad,
      y: moatTop,
      w: plaqueBBox.w + moatPad * 2,
      h: (plaqueY + plaqueH + moatPad) - moatTop
    };

    const antiStompOk = (
      plaqueY >= (cy + southernFinialOffset + margin) &&
      moatTop >= (syBot + 2 * k) &&
      !rectsIntersect(plaqueBBox, eyeCoreBBox) &&
      !rectsIntersect(plaqueBBox, southernFinialBBox)
    );

    return {
      preset: key,
      presetDef: preset,
      pixelScale: k,
      mode: isMobile ? "mobile" : "desktop",
      moatPad: moatPad,
      eyeCenterX: cx,
      eyeCenterY: cy,
      bufW: bufW,
      bufH: bufH,
      hw: hw,
      hh: hh,
      ri: ri,
      nyTop: nyTop,
      syBase: syBase,
      syBot: syBot,
      southernFinialOffset: southernFinialOffset,
      margin: margin,
      plaqueY: plaqueY,
      plaqueH: plaqueH,
      maxPlaqueW: maxPlaqueW,
      moatTop: moatTop,
      plaqueMoatBottom: plaqueMoatBottom,
      fulcrumY: fulcrumY,
      eyeCoreBBox: eyeCoreBBox,
      southernFinialBBox: southernFinialBBox,
      eyeNoStompBBox: eyeNoStompBBox,
      plaqueBBox: plaqueBBox,
      plaqueMoatBBox: plaqueMoatBBox,
      antiStompOk: antiStompOk
    };
  }

  // =========================================================================
  // 7. STEPPED ALTAR PLAQUE RENDERER (ANTI-STOMP LAW ENFORCED)
  // =========================================================================
  function drawAltarPlaque(target, geom, text, opts) {
    if (!geom) {
      throw new TypeError("[OLMEyeCore] drawAltarPlaque requires a geometry object from computeEyeGeometry()");
    }
    const o = opts || {};
    const label = String(text || "").trim().toUpperCase();
    if (!label.length) return null;

    const k = geom.pixelScale || 1;
    const locked = Boolean(o.locked);
    const lethal = !locked && Boolean(o.lethal);
    let fontScale = Math.max(1, Math.round(o.fontScale || (geom.mode === "desktop" ? 2 : 1)));
    let tracking = o.tracking !== undefined ? Math.round(o.tracking) : fontScale;
    let m = measureBitmapText(label, fontScale, tracking);
    if (fontScale > 1 && (m.width + 28 * k) > geom.maxPlaqueW) {
      fontScale = 1;
      tracking = o.tracking !== undefined ? Math.round(o.tracking) : 1;
      m = measureBitmapText(label, fontScale, tracking);
    }
    const padX = 14 * k;
    const rawW = m.width + padX * 2;
    const w = snapOdd(clamp(rawW, 95 * k, geom.maxPlaqueW));
    const h = Math.max(geom.plaqueH, m.height + 12 * k);

    // HARD ANTI-STOMP GUARD: Plaque top NEVER rises above eyeCenterY + southernFinialOffset + margin
    const minY = geom.eyeCenterY + geom.southernFinialOffset + geom.margin;
    const y = Math.max(minY, Math.round(o.y !== undefined ? o.y : geom.plaqueY));
    const x = Math.round(geom.eyeCenterX - w / 2);

    // Top-Clamped Obsidian Moat (AS-01): pure #000000 carve without clipping syBot
    const moatPad = geom.moatPad;
    const moatTop = Math.max(geom.syBot + 2 * k, y - moatPad);
    const moatX = x - moatPad;
    const moatW = w + moatPad * 2;
    const moatH = (y + h + moatPad) - moatTop;

    const p = makePlotter(target);
    p.rect(moatX, moatTop, moatW, moatH, PALETTE.ABYSS);

    // Frame & Ink Colors (PC-03: locked cards strictly #666666 with 0% #FFFFFF)
    const frameColor = locked ? PALETTE.ASH_MID : (lethal ? PALETTE.ARTERIAL : PALETTE.STARK);
    const inkColor = locked ? PALETTE.ASH_MID : (lethal ? PALETTE.ARTERIAL : PALETTE.STARK);

    drawSteppedFrame(target, x, y, w, h, {
      locked: locked,
      lethal: lethal,
      color: frameColor,
      innerColor: lethal ? PALETTE.ARTERIAL : PALETTE.ASH_DARK,
      notch: geom.mode === "desktop" ? 5 : 3,
      bg: PALETTE.ABYSS,
      innerRule: !locked
    });

    // Side Art Deco diamond rivets (omitted on locked frames so 0% white / crisp dotted look)
    if (!locked && w >= 120) {
      const cyMid = y + (h >> 1);
      drawDiamond(target, x + 6 * k, cyMid, Math.max(1, k), frameColor, { lethal: lethal });
      drawDiamond(target, x + w - 1 - 6 * k, cyMid, Math.max(1, k), frameColor, { lethal: lethal });
    }

    const textY = y + Math.round((h - m.height) / 2);
    drawBitmapText(target, label, geom.eyeCenterX, textY, inkColor, {
      scale: fontScale,
      tracking: tracking,
      alignCenter: true,
      lethal: lethal
    });

    const plaqueBBox = { x: x, y: y, w: w, h: h };
    const plaqueMoatBBox = { x: moatX, y: moatTop, w: moatW, h: moatH };
    const antiStompOk = (
      plaqueBBox.y >= minY &&
      plaqueMoatBBox.y >= geom.syBot + 2 * k &&
      !rectsIntersect(plaqueBBox, geom.eyeCoreBBox) &&
      !rectsIntersect(plaqueBBox, geom.southernFinialBBox)
    );

    if (!antiStompOk) {
      throw new Error("[OLMEyeCore] Anti-Stomp invariant violated by Altar Plaque placement");
    }

    return {
      text: label,
      plaqueBBox: plaqueBBox,
      plaqueMoatBBox: plaqueMoatBBox,
      antiStompOk: antiStompOk
    };
  }

  // =========================================================================
  // 8. SEAT RING LAYOUTS (5p DESKTOP & 12p MOBILE — ZERO OVERLAP)
  // =========================================================================
  function getSeatPositions(width, height, seatCount, layout) {
    const W = Math.max(160, Math.round(width || 960));
    const H = Math.max(160, Math.round(height || 540));
    const n = clamp(Math.round(seatCount || 5), 2, 12);
    const mode = layout || (W >= 600 ? "desktop_5p" : "mobile_12p");
    const isDesktop = mode === "desktop" || mode === "desktop_5p" || (mode !== "mobile" && mode !== "mobile_12p" && W >= 600);

    const seats = [];
    if (isDesktop && n === 5) {
      // Calibrated 5p Desktop pentagon: clears central Eye + Plaque + Trade Fulcrum on 960x540 & 1280x800
      const cx = (W - 1) >> 1;
      const cy = Math.round(H * 0.46);
      const cardW = 80;
      const cardH = 112;
      const padX = Math.round(cardW / 2) + 14;
      const padY = Math.round(cardH / 2) + 14;
      const rx = Math.min(Math.round(W * 0.40), cx - padX);
      const ry = Math.min(Math.round(H * 0.37), Math.min(cy - padY, H - cy - padY));

      // Seat 0 top-center, proceeding clockwise; bottom pair pushed outward to clear Altar Plaque
      const customAngles = [
        -Math.PI / 2,
        -Math.PI / 10,
        Math.PI * 0.28,
        Math.PI * 0.72,
        Math.PI * 1.10
      ];
      for (let i = 0; i < 5; i++) {
        const ang = customAngles[i];
        const sx = clamp(Math.round(cx + rx * Math.cos(ang)), padX, W - padX);
        const sy = clamp(Math.round(cy + ry * Math.sin(ang)), padY, H - padY);
        seats.push({
          id: i,
          index: i,
          x: sx,
          y: sy,
          angle: ang,
          cardW: cardW,
          cardH: cardH,
          portraitScale: 2,
          side: sx < cx - 8 ? "left" : (sx > cx + 8 ? "right" : "center")
        });
      }
      return seats;
    }

    if (!isDesktop && n === 12) {
      // Calibrated 12p Mobile ellipse (390x620 or 390x844): 42x64 compact 1x cards, zero Eye/Plaque overlap
      const cx = (W - 1) >> 1;
      const cy = Math.round(H * 0.47);
      const cardW = 42;
      const cardH = 64;
      const padX = Math.round(cardW / 2) + 8;
      const padY = Math.round(cardH / 2) + 10;
      const rx = Math.min(Math.round(W * 0.415), cx - padX);
      const ry = Math.min(Math.round(H * 0.415), Math.min(cy - padY, H - cy - padY));

      for (let i = 0; i < 12; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / 12;
        const sx = clamp(Math.round(cx + rx * Math.cos(ang)), padX, W - padX);
        const sy = clamp(Math.round(cy + ry * Math.sin(ang)), padY, H - padY);
        seats.push({
          id: i,
          index: i,
          x: sx,
          y: sy,
          angle: ang,
          cardW: cardW,
          cardH: cardH,
          portraitScale: 1,
          side: sx < cx - 8 ? "left" : (sx > cx + 8 ? "right" : "center")
        });
      }
      return seats;
    }

    // Generic N-seat elliptical ring
    const cx = (W - 1) >> 1;
    const cy = Math.round(H * 0.46);
    const cardW = isDesktop ? 80 : (n <= 6 ? 68 : 42);
    const cardH = isDesktop ? 112 : (n <= 6 ? 96 : 64);
    const padX = Math.round(cardW / 2) + 10;
    const padY = Math.round(cardH / 2) + 12;
    const rx = Math.max(40, Math.min(Math.round(W * 0.40), cx - padX));
    const ry = Math.max(40, Math.min(Math.round(H * 0.39), Math.min(cy - padY, H - cy - padY)));

    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
      const sx = clamp(Math.round(cx + rx * Math.cos(ang)), padX, W - padX);
      const sy = clamp(Math.round(cy + ry * Math.sin(ang)), padY, H - padY);
      seats.push({
        id: i,
        index: i,
        x: sx,
        y: sy,
        angle: ang,
        cardW: cardW,
        cardH: cardH,
        portraitScale: cardW >= 68 ? 2 : 1,
        side: sx < cx - 8 ? "left" : (sx > cx + 8 ? "right" : "center")
      });
    }
    return seats;
  }

  // =========================================================================
  // 9. SENTIENT EYE CHARACTER (6+1 CANONICAL IDLE BEHAVIORS + ALIASES)
  // =========================================================================
  // Wave 3 P0-1 canonical IDs + full alias compatibility for eye_idle_storyboard.md & eyelab.html
  const IDLE_BEHAVIORS = Object.freeze([
    "curious_glance",
    "speaker_tracking",
    "heavy_blink",
    "double_blink",
    "pupil_dilation",
    "impatient_glare",
    "endgame_tension"
  ]);

  const IDLE_ALIASES = Object.freeze({
    curious_glance: "curious_glance",
    curious_glance_low_grace: "curious_glance",
    speaker_tracking: "speaker_tracking",
    heavy_blink: "heavy_blink",
    theatrical_blink: "heavy_blink",
    double_blink: "double_blink",
    suspicious_double_blink: "double_blink",
    pupil_dilation: "pupil_dilation",
    impatient_glare: "impatient_glare",
    impatient_stall_glare: "impatient_glare",
    endgame_tension: "endgame_tension"
  });

  function resolveIdleBehavior(id) {
    if (!id) return null;
    const key = String(id).trim().toLowerCase();
    return IDLE_ALIASES[key] || null;
  }

  // Rational-slope sunburst rays matching DecoArt.Eye _mod_06 L2728-2753
  const SUNBURST_RAYS = Object.freeze([
    [ 0, -1, true,  1.00, 0, 0],
    [ 0,  1, true,  1.00, 0, 0],
    [ 1,  0, true,  1.00, 0, 0],
    [-1,  0, true,  1.00, 0, 0],
    [ 1, -1, true,  0.92, 0, 0],
    [-1, -1, true,  0.92, 0, 0],
    [ 1,  1, true,  0.92, 0, 0],
    [-1,  1, true,  0.92, 0, 0],
    [ 2, -1, true,  0.90, 0, 0],
    [-2, -1, true,  0.90, 0, 0],
    [ 2,  1, true,  0.90, 0, 0],
    [-2,  1, true,  0.90, 0, 0],
    [ 1, -2, true,  0.94, 0, 0],
    [-1, -2, true,  0.94, 0, 0],
    [ 1,  2, true,  0.94, 0, 0],
    [-1,  2, true,  0.94, 0, 0],
    [ 4, -1, false, 0.80, 2, 2],
    [-4, -1, false, 0.80, 2, 2],
    [ 4,  1, false, 0.80, 2, 2],
    [-4,  1, false, 0.80, 2, 2],
    [ 1, -4, false, 0.84, 3, 2],
    [-1, -4, false, 0.84, 3, 2],
    [ 1,  4, false, 0.84, 3, 2],
    [-1,  4, false, 0.84, 3, 2]
  ]);

  const _warnedAnchorKeys = Object.create(null);
  function warnMissingAnchor(reason, seatId) {
    const k = String(reason) + ":" + String(seatId);
    if (_warnedAnchorKeys[k]) return;
    _warnedAnchorKeys[k] = true;
    if (typeof console !== "undefined" && typeof console.warn === "function") {
      console.warn("[OLMEyeVFX] Anchor lookup failed (" + reason + ") for seatId=" + String(seatId));
    }
  }

  /**
   * Canonical exclusive seat-ID anchor resolver.
   * Consumes anchorsById[String(seatId)] ONLY. Zero array-index fallbacks,
   * zero synthetic coordinates, zero hardcoded halfW/halfH.
   * Canonical coordinates: x/y = frameRect top-left; cx/cy = frameRect center.
   */
  function resolveAnchorById(anchorsById, seatId) {
    if (seatId === null || seatId === undefined) return null;
    if (!anchorsById || typeof anchorsById !== "object" || Array.isArray(anchorsById)) {
      warnMissingAnchor("invalid_map", seatId);
      return null;
    }
    const key = String(seatId);
    if (!Object.prototype.hasOwnProperty.call(anchorsById, key)) {
      warnMissingAnchor("missing_key", key);
      return null;
    }
    const raw = anchorsById[key];
    if (!raw || typeof raw !== "object") {
      warnMissingAnchor("empty_entry", key);
      return null;
    }
    let rect = null;
    if (raw.frameRect && Number.isFinite(raw.frameRect.w) && Number.isFinite(raw.frameRect.h)) {
      rect = raw.frameRect;
    } else if (raw.flashRect && Number.isFinite(raw.flashRect.w) && Number.isFinite(raw.flashRect.h)) {
      rect = raw.flashRect;
    } else if (raw.recoilBounds && Number.isFinite(raw.recoilBounds.w) && Number.isFinite(raw.recoilBounds.h)) {
      rect = raw.recoilBounds;
    } else if (Number.isFinite(raw.x) && Number.isFinite(raw.y) && Number.isFinite(raw.w) && Number.isFinite(raw.h)) {
      rect = { x: raw.x, y: raw.y, w: raw.w, h: raw.h };
    }
    let cx = null;
    let cy = null;
    if (Number.isFinite(raw.cx) && Number.isFinite(raw.cy)) {
      cx = Math.round(raw.cx);
      cy = Math.round(raw.cy);
    } else if (raw.center && Number.isFinite(raw.center.x) && Number.isFinite(raw.center.y)) {
      cx = Math.round(raw.center.x);
      cy = Math.round(raw.center.y);
    } else if (raw.portraitCenter && Number.isFinite(raw.portraitCenter.x) && Number.isFinite(raw.portraitCenter.y)) {
      cx = Math.round(raw.portraitCenter.x);
      cy = Math.round(raw.portraitCenter.y);
    } else if (rect && Number.isFinite(rect.x) && Number.isFinite(rect.y)) {
      cx = Math.round(rect.x + rect.w * 0.5);
      cy = Math.round(rect.y + rect.h * 0.5);
    }
    if (cx === null || cy === null || !rect || rect.w <= 0 || rect.h <= 0) {
      warnMissingAnchor("malformed_anchor", key);
      return null;
    }
    const w = Math.round(rect.w);
    const h = Math.round(rect.h);
    const boxX = Number.isFinite(rect.x) ? Math.round(rect.x) : Math.round(cx - w * 0.5);
    const boxY = Number.isFinite(rect.y) ? Math.round(rect.y) : Math.round(cy - h * 0.5);
    const halfW = Number.isFinite(raw.halfW) && raw.halfW > 0 ? Math.round(raw.halfW) : Math.round(w * 0.5);
    const halfH = Number.isFinite(raw.halfH) && raw.halfH > 0 ? Math.round(raw.halfH) : Math.round(h * 0.5);
    return {
      seatId: key,
      id: raw.id !== undefined ? raw.id : seatId,
      cx: cx,
      cy: cy,
      x: boxX,
      y: boxY,
      boxX: boxX,
      boxY: boxY,
      w: w,
      h: h,
      halfW: halfW,
      halfH: halfH,
      frameRect: raw.frameRect || { x: boxX, y: boxY, w: w, h: h },
      portraitCenter: raw.portraitCenter || { x: cx, y: cy },
      center: raw.center || { x: cx, y: cy },
      sightlineRoot: raw.sightlineRoot || null,
      crownApex: raw.crownApex || null,
      pipCenters: raw.pipCenters || null,
      badgeSlots: raw.badgeSlots || null,
      slashEndpoints: raw.slashEndpoints || null,
      flashRect: raw.flashRect || raw.frameRect || { x: boxX, y: boxY, w: w, h: h },
      recoilBounds: raw.recoilBounds || null,
      isDockProjected: Boolean(raw.isDockProjected || raw.inDomDock),
      inDomDock: Boolean(raw.inDomDock || raw.isDockProjected)
    };
  }

  /**
   * Layer 1 Concentric 1-Bit Heartbeat Aura (drawn directly onto stage target in renderBase,
   * strictly clipped against plaqueMoatBBox so expanded rings never clip on _workSurface).
   */
  function drawHeartbeatRings(target, geom, hb, opts) {
    if (!target || !geom || !hb || !hb.active) return;
    const o = opts || {};
    const k = geom.pixelScale || 1;
    const cx = geom.eyeCenterX;
    const cy = geom.eyeCenterY;
    const moatRx = Math.round(geom.hw * 1.15);
    const moatRy = Math.round(geom.hh * 1.46);
    const u = clamp(hb.urgency || 0, 0, 1);
    const phi = hb.phase || 0;
    const isCrimson = Boolean(hb.crimson);
    const ringColor = isCrimson ? PALETTE.ARTERIAL : PALETTE.STARK;
    const plaqueMoat = geom.plaqueMoatBBox || null;
    const maskFn = plaqueMoat
      ? function (x, y) {
          return x >= plaqueMoat.x && x < plaqueMoat.x + plaqueMoat.w &&
                 y >= plaqueMoat.y && y < plaqueMoat.y + plaqueMoat.h;
        }
      : null;

    if (o.reducedMotion) {
      if (phi < 0.14) {
        drawMidpointEllipse(target, cx, cy, moatRx + 4 * k, moatRy + 4 * k, ringColor, {
          dotted: true, dashOn: 1, dashOff: 2, lethal: isCrimson, maskFn: maskFn
        });
      }
      return;
    }

    const dotted = !(u >= 0.85 && phi < 0.08);
    const dashOn = u < 0.55 ? 1 : 2;
    const dashOff = u < 0.55 ? 3 : 2;

    // Primary systolic lub ring: phi in [0.00, 0.38)
    if (phi >= 0 && phi < 0.38) {
      const rExp = Math.round((phi / 0.38) * (6 + 10 * u) * k);
      const rx = moatRx + Math.max(2 * k, rExp);
      const ry = moatRy + Math.max(2 * k, Math.round(rExp * 0.88));
      drawMidpointEllipse(target, cx, cy, rx, ry, ringColor, {
        dotted: dotted, dashOn: dashOn, dashOff: dashOff, lethal: isCrimson, maskFn: maskFn
      });
      if (isCrimson && u >= 0.70 && phi < 0.08) {
        drawMidpointEllipse(target, cx, cy, Math.max(moatRx + k, rx - 2 * k), Math.max(moatRy + k, ry - 2 * k), PALETTE.STARK, {
          dotted: true, dashOn: 1, dashOff: 3, maskFn: maskFn
        });
      }
    }

    // Secondary diastolic dub echo ring: active when u >= 0.40 or crimson action phase, phi in [0.24, 0.56)
    if ((u >= 0.40 || isCrimson) && phi >= 0.24 && phi < 0.56) {
      const rExp2 = Math.round(((phi - 0.24) / 0.32) * (4 + 7 * u) * k);
      const rx2 = moatRx + Math.max(2 * k, rExp2);
      const ry2 = moatRy + Math.max(2 * k, Math.round(rExp2 * 0.88));
      drawMidpointEllipse(target, cx, cy, rx2, ry2, ringColor, {
        dotted: true, dashOn: 1, dashOff: u >= 0.70 ? 2 : 3, lethal: isCrimson, maskFn: maskFn
      });
    }
  }

  function defaultPose() {
    return {
      baseState: "idle",
      open: 0.88,
      lidTilt: 0,
      browDropPx: 0,
      browShadowDepth: 0,
      gazeX: 0,
      gazeY: 0,
      pupilScale: 1.0,
      pupilStyle: "circle",
      slitWidth: 3,
      slitCollarPx: 3,
      slitCollarDensity: 0.50,
      showReticleNotches: false,
      irisTickPulse: 0,
      irisTickPhase: 0,
      irisTickCrimson: false,
      sunburstCrimson: false,
      sunburstReachMult: 0.82,
      sunburstPulsePhase: 0,
      gazeTickAngle: null,
      recoilX: 0
    };
  }

  // Headless Node fallback base-eye rasterizer (identical geometry to DecoArt.Eye _mod_06)
  function rasterizeFallbackBaseEye(surface, preset, state, gazeDx, gazeDy, showSunburst) {
    const W = surface.w;
    const H = surface.h;
    const cx = (W - 1) >> 1;
    const cy = preset.cy;
    const hw = preset.hw;
    const hh = preset.hh;
    const ri = preset.ri;
    const isLive = state === "live";
    const isWatchful = state === "watchful";
    const isJudgment = state === "judgment";
    const open = isLive ? 1.06 : (isWatchful ? 1.00 : (isJudgment ? 0.94 : 0.88));
    const ix = cx + gazeDx;
    const iy = cy + gazeDy;

    surface.clear(RGBA.ABYSS);

    // 1. Orbital sunburst rays (outside inner moat)
    if (showSunburst !== false) {
      const reachMult = isLive ? 1.16 : (isWatchful ? 0.94 : (isJudgment ? 1.02 : 0.82));
      const moatRx = hw * 1.15;
      const moatRy = hh * 1.46;
      const maxRx = Math.min(cx - 2, hw * 1.54 * reachMult);
      const maxRy = Math.min(cy - 2, hh * 2.12 * reachMult);
      for (let i = 0; i < SUNBURST_RAYS.length; i++) {
        const def = SUNBURST_RAYS[i];
        if (isJudgment && def[1] > 0) continue;
        const norm = Math.hypot(def[0], def[1]);
        const ux = def[0] / norm;
        const uy = def[1] / norm;
        const t0 = 1.0 / Math.hypot(ux / moatRx, uy / moatRy);
        const t1 = Math.min(ux !== 0 ? (maxRx * def[3]) / Math.abs(ux) : 1e9, uy !== 0 ? (maxRy * def[3]) / Math.abs(uy) : 1e9);
        if (t1 <= t0 + 2) continue;
        const col = (isLive && def[2]) ? PALETTE.ARTERIAL : PALETTE.STARK;
        drawPixelLine(surface, cx + ux * t0, cy + uy * t0, cx + ux * t1, cy + uy * t1, col, {
          lethal: isLive,
          dashOn: def[4],
          dashOff: def[5]
        });
      }
    }

    // 2. Cardinal finials (exact deco_art.js _mod_06 offsets)
    const fCol = isLive ? PALETTE.ARTERIAL : PALETTE.STARK;
    const nyBase = cy - hh - 13;
    const nyTop = Math.max(2, nyBase - 13);
    drawPixelLine(surface, cx, nyTop, cx, nyBase, fCol, { lethal: isLive });
    surface.fillRect(cx - 2, nyBase - 2, 5, 2, RGBA.STARK);

    if (!isJudgment) {
      const syBase = cy + hh + 11;
      const syBot = Math.min(H - 3, syBase + 12);
      drawPixelLine(surface, cx, syBase, cx, syBot, fCol, { lethal: isLive });
      surface.fillRect(cx - 1, syBase + 2, 3, Math.max(1, syBot - syBase - 4), isLive ? RGBA.ARTERIAL : RGBA.STARK);
      surface.fillRect(cx - 2, syBase, 5, 2, RGBA.STARK);
    }

    // 3. 3-Tier stepped brow
    const t1X = Math.round(hw * 0.36);
    const t2X = Math.round(hw * 0.72);
    const t3X = Math.round(hw * 1.04);
    const yTop1 = Math.round(cy - hh * open - 8);
    const yTop2 = yTop1 + 4;
    const yTop3 = yTop2 + 6;
    surface.fillRect(cx - t1X, yTop1, t1X * 2 + 1, 2, RGBA.STARK);
    surface.fillRect(cx - t1X + 3, yTop1 + 4, (t1X - 3) * 2 + 1, 1, isLive ? RGBA.ARTERIAL : RGBA.STARK);
    for (let s = -1; s <= 1; s += 2) {
      surface.fillRect(cx + s * t1X, yTop1, 1, yTop2 - yTop1 + 1, RGBA.STARK);
      surface.fillRect(s > 0 ? cx + t1X : cx - t2X, yTop2, t2X - t1X + 1, 2, RGBA.STARK);
      surface.fillRect(cx + s * t2X, yTop2, 1, yTop3 - yTop2 + 1, RGBA.STARK);
      drawPixelLine(surface, cx + s * t2X, yTop3, cx + s * t3X, cy - 2, PALETTE.STARK);
    }

    // 4. Almond sclera + 24-tick iris + pupil
    const rBall = hw * 1.08;
    for (let dx = -hw; dx <= hw; dx++) {
      const x = cx + dx;
      const u = dx / hw;
      const arch = Math.pow(Math.max(0, 1 - u * u), 1.35);
      const yUpper = Math.round(cy - hh * open * arch);
      const yLower = Math.round(cy + hh * (0.86 + 0.14 * open) * arch);
      surface.px(x, yUpper - 3, RGBA.STARK);
      surface.px(x, yLower + 3, RGBA.STARK);

      for (let y = yUpper + 1; y < yLower; y++) {
        if (Math.abs(u) >= 0.94) continue;
        const rdx = x - ix;
        const rdy = y - iy;
        const r = Math.hypot(rdx, rdy);
        const rn = r / ri;
        if (r <= ri) {
          if (rn >= 0.91) {
            surface.px(x, y, RGBA.ABYSS);
          } else if (rn >= 0.72) {
            const angDeg = ((Math.atan2(rdy, rdx) * 180 / Math.PI) + 360) % 360;
            const mod15 = angDeg % 15;
            if (Math.min(mod15, 15 - mod15) <= 2.4) {
              surface.px(x, y, isLive ? RGBA.ARTERIAL : RGBA.STARK);
            }
          } else if (rn >= 0.45) {
            const L = 0.65 * (1 - (rn - 0.45) / 0.27);
            if (bayer8Bit(x, y, L)) {
              surface.px(x, y, isLive ? RGBA.ARTERIAL : RGBA.STARK);
            }
          } else if (rn <= (isWatchful ? 0.25 : 0.40)) {
            surface.px(x, y, RGBA.ABYSS);
          }
        } else {
          const nx = (x - cx) / rBall;
          const ny = (y - cy) / rBall;
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          const lSclera = clamp((0.25 + 0.75 * nz) * (1 - 0.5 * Math.pow(u, 4)), 0, 1);
          if (bayer8Bit(x, y, lSclera)) surface.px(x, y, RGBA.STARK);
        }
      }
    }

    // 5. Catchlight
    if (!isJudgment) {
      drawDiamond(surface, ix - Math.round(0.22 * ri), iy - Math.round(0.22 * ri), 2, PALETTE.STARK);
    }
  }

  // Stage B: Integer Articulation Pass on PixelSurface (brow drop, Bayer shadow, stepped lid sweep, pupil, 24-tick pulse, sunburst)
  function applyArticulationPass(surface, preset, pose) {
    const W = surface.w;
    const H = surface.h;
    const cx = (W - 1) >> 1;
    const cy = preset.cy;
    const hw = preset.hw;
    const hh = preset.hh;
    const ri = preset.ri;
    const isLive = pose.baseState === "live";
    const isJudgment = pose.baseState === "judgment";

    const maxGx = Math.round(hw * 0.18);
    const maxGy = Math.round(hh * 0.14);
    const gazeDx = Math.round(clamp(pose.gazeX || 0, -1, 1) * maxGx);
    const gazeDy = Math.round(clamp(pose.gazeY || 0, -1, 1) * maxGy);
    const ix = cx + gazeDx;
    const iy = cy + gazeDy;

    const baseOpen = isLive ? 1.06 : (pose.baseState === "watchful" ? 1.00 : (isJudgment ? 0.94 : 0.88));
    const open = clamp(pose.open !== undefined ? pose.open : baseOpen, 0, 1.06);
    const lidTilt = clamp(Math.round(pose.lidTilt || 0), -2, 2);
    const browDropPx = clamp(Math.round(pose.browDropPx || 0), 0, 4);
    const browShadowDepth = clamp(Math.round(pose.browShadowDepth || 0), 0, 10);
    const pupilScale = clamp(pose.pupilScale !== undefined ? pose.pupilScale : 1.0, 0.55, 1.30);

    // 1. Heightened Sunburst Cadence (endgame_tension / impatient_glare)
    if (pose.sunburstReachMult && pose.sunburstReachMult > 0.84 && !isJudgment) {
      const moatRx = hw * 1.15;
      const moatRy = hh * 1.46;
      const maxRx = Math.min(cx - 2, hw * 1.54 * pose.sunburstReachMult);
      const maxRy = Math.min(cy - 2, hh * 2.12 * pose.sunburstReachMult);
      const phaseParity = (pose.sunburstPulsePhase | 0) & 1;
      for (let i = 0; i < SUNBURST_RAYS.length; i++) {
        const def = SUNBURST_RAYS[i];
        if ((i & 1) !== phaseParity) continue;
        const norm = Math.hypot(def[0], def[1]);
        const ux = def[0] / norm;
        const uy = def[1] / norm;
        const t0 = 1.0 / Math.hypot(ux / moatRx, uy / moatRy);
        const t1 = Math.min(ux !== 0 ? (maxRx * def[3]) / Math.abs(ux) : 1e9, uy !== 0 ? (maxRy * def[3]) / Math.abs(uy) : 1e9);
        if (t1 <= t0 + 3) continue;
        // Extend outer tip only
        const tMid = t0 + (t1 - t0) * 0.65;
        const useCrimson = Boolean((isLive || pose.sunburstCrimson || pose.irisTickCrimson) && def[2] && i < 4);
        drawPixelLine(
          surface,
          cx + ux * tMid, cy + uy * tMid,
          cx + ux * t1, cy + uy * t1,
          useCrimson ? PALETTE.ARTERIAL : PALETTE.STARK,
          { lethal: useCrimson, dashOn: def[4], dashOff: def[5] }
        );
      }
    }

    // 2. Gaze direction tick on outer orbital moat (speaker_tracking)
    if (pose.gazeTickAngle !== null && pose.gazeTickAngle !== undefined) {
      const ux = Math.cos(pose.gazeTickAngle);
      const uy = Math.sin(pose.gazeTickAngle);
      const r0 = 1.0 / Math.hypot(ux / (hw * 1.16), uy / (hh * 1.48));
      const r1 = r0 + 10;
      drawPixelLine(surface, cx + ux * r0, cy + uy * r0, cx + ux * r1, cy + uy * r1, PALETTE.STARK, {
        dotted: true, dashOn: 1, dashOff: 2
      });
    }

    // 3a. Vertical Serpentine / Snake-Slit Pupil (Action / Aiming / FINE_STING — crisp 1-bit integer)
    const isSlitPupil = (pose.pupilStyle === "slit" || pose.pupilStyle === "lancet");
    if (isSlitPupil && !isJudgment && open > 0.20) {
      const rClear = Math.ceil(ri * 0.48);
      for (let dy = -rClear; dy <= rClear; dy++) {
        const y = iy + dy;
        for (let dx = -rClear; dx <= rClear; dx++) {
          const x = ix + dx;
          const rn = Math.hypot(dx, dy) / ri;
          if (rn <= 0.46) {
            surface.px(x, y, bayer8Bit(x, y, 0.25) ? RGBA.ARTERIAL : RGBA.ABYSS);
          }
        }
      }
      const slitHalfH = Math.max(4, Math.round(ri * 0.82));
      const wSlit = clamp(Math.round(pose.slitWidth != null ? pose.slitWidth : 3), 1, 7);
      const collarPx = clamp(Math.round(pose.slitCollarPx != null ? pose.slitCollarPx : 3), 1, 6);
      const collarDens = clamp(pose.slitCollarDensity != null ? pose.slitCollarDensity : 0.50, 0.125, 0.875);
      const maxR = ri * 0.86;
      for (let dy = -slitHalfH; dy <= slitHalfH; dy++) {
        const y = iy + dy;
        const v = Math.abs(dy) / slitHalfH;
        const halfSlit = wSlit <= 1 ? 0 : Math.max(0, Math.floor((wSlit * 0.5) * Math.pow(Math.max(0, 1 - v * v), 0.85)));
        const maxDx = halfSlit + 1 + collarPx;
        for (let dx = -maxDx; dx <= maxDx; dx++) {
          const x = ix + dx;
          if (Math.hypot(dx, dy) > maxR) continue;
          const adx = Math.abs(dx);
          if (adx <= halfSlit) {
            surface.px(x, y, RGBA.ABYSS);
          } else if (adx === halfSlit + 1) {
            surface.px(x, y, RGBA.ARTERIAL);
          } else if (bayer4Bit(x, y, collarDens)) {
            surface.px(x, y, RGBA.ARTERIAL);
          }
        }
      }
    }

    // 3b. Circular Pupil Core Modulation (dilation / constriction / cardinal reticle notches)
    if (!isSlitPupil && !isLive && !isJudgment && (Math.abs(pupilScale - 1.0) > 0.03 || pose.showReticleNotches)) {
      const basePRad = (pose.baseState === "watchful" ? 0.25 : 0.40);
      const pRad = clamp(basePRad * pupilScale, 0.16, 0.52);
      const rMax = Math.ceil(ri * 0.48);
      for (let dy = -rMax; dy <= rMax; dy++) {
        const y = iy + dy;
        for (let dx = -rMax; dx <= rMax; dx++) {
          const x = ix + dx;
          const r = Math.hypot(dx, dy);
          const rn = r / ri;
          if (rn > 0.45) continue;
          if (rn <= pRad) {
            surface.px(x, y, RGBA.ABYSS);
          } else if (rn >= 0.41 && rn <= 0.45) {
            surface.px(x, y, RGBA.STARK);
          } else if (pose.showReticleNotches) {
            const onCardinal = (Math.abs(dx) <= 0.5 || Math.abs(dy) <= 0.5) && rn >= (pRad + 0.04) && rn <= 0.40;
            if (onCardinal) {
              surface.px(x, y, RGBA.STARK);
            } else {
              surface.px(x, y, bayer4Bit(x, y, 0.22) ? RGBA.STARK : RGBA.ABYSS);
            }
          } else {
            surface.px(x, y, RGBA.ABYSS);
          }
        }
      }
    }

    // 4. Rhythmic 24-Tick Iris Pulse (impatient_glare — crimson ONLY if pose.irisTickCrimson === true!)
    if (pose.irisTickPulse > 0.05 && open > 0.20) {
      const useCrimson = Boolean(pose.irisTickCrimson);
      const tickRgba = useCrimson ? RGBA.ARTERIAL : RGBA.STARK;
      const activeIdx = ((pose.irisTickPhase | 0) % 24 + 24) % 24;
      const rOut = Math.ceil(ri * 0.91);
      for (let dy = -rOut; dy <= rOut; dy++) {
        const y = iy + dy;
        for (let dx = -rOut; dx <= rOut; dx++) {
          const x = ix + dx;
          const r = Math.hypot(dx, dy);
          const rn = r / ri;
          if (rn < 0.72 || rn > 0.90) continue;
          const angDeg = ((Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360;
          const tickIdx = Math.round(angDeg / 15) % 24;
          const mod15 = angDeg % 15;
          const distToTick = Math.min(mod15, 15 - mod15);
          if (distToTick <= 2.3) {
            const dIdx = Math.min(Math.abs(tickIdx - activeIdx), 24 - Math.abs(tickIdx - activeIdx));
            if (dIdx <= 2 || pose.irisTickPulse > 0.65) {
              surface.px(x, y, tickRgba);
            }
          }
        }
      }
    }

    // 5. Stepped Eyelid Sweep, Asymmetric Tilt & Deepened Bayer-8x8 Brow Shadow
    if (open < baseOpen - 0.01 || lidTilt !== 0 || browShadowDepth > 0) {
      for (let dx = -hw; dx <= hw; dx++) {
        const x = cx + dx;
        if (x < 0 || x >= W) continue;
        const u = dx / hw;
        const arch = Math.pow(Math.max(0, 1 - u * u), 1.35);
        const yUpperBase = Math.round(cy - hh * baseOpen * arch);
        const yLowerBase = Math.round(cy + hh * (0.86 + 0.14 * baseOpen) * arch);

        const yUpper = Math.min(cy, Math.round(cy - hh * open * arch + lidTilt * u));
        const yLower = Math.max(cy + 1, Math.round(cy + hh * (0.86 + 0.14 * open) * arch));

        if (open <= 0.02) {
          // Sealed Obsidian Seam (theatrical_blink / double_blink pause)
          surface.fillRect(x, yUpperBase - 3, 1, (yLowerBase + 2) - (yUpperBase - 3), RGBA.ABYSS);
          surface.px(x, cy - 2, RGBA.STARK);
          surface.px(x, cy - 1, RGBA.ABYSS);
          surface.px(x, cy, RGBA.ABYSS);
          surface.px(x, cy + 1, RGBA.STARK);
          continue;
        }

        // Mask descending upper lid
        if (yUpper > yUpperBase) {
          surface.fillRect(x, yUpperBase - 3, 1, (yUpper - (yUpperBase - 3)) + 1, RGBA.ABYSS);
          surface.px(x, yUpper - 3, RGBA.STARK);
          surface.px(x, yUpper - 2, RGBA.ABYSS);
          surface.px(x, yUpper - 1, RGBA.ABYSS);
          surface.px(x, yUpper, RGBA.ABYSS);
        }

        // Mask rising lower lid (during narrow squint)
        if (yLower < yLowerBase) {
          surface.fillRect(x, yLower, 1, (yLowerBase - yLower) + 2, RGBA.ABYSS);
        }

        // Deepened Bayer-8x8 Brow / Lash Shadow Apron (endgame_tension / impatient_glare / double_blink)
        if (browShadowDepth > 0) {
          const lashTooth = Math.round(3 * Math.pow(Math.max(0, Math.cos(u * Math.PI * 5.5)), 4));
          const depth = browShadowDepth + lashTooth;
          for (let dy = 1; dy <= depth; dy++) {
            const sy = yUpper + dy;
            if (sy >= yLower - 1) break;
            const occ = 1.0 - (dy / (depth + 1));
            if (bayer8Bit(x, sy, occ * 0.85)) {
              surface.px(x, sy, RGBA.ABYSS);
            }
          }
        }
      }
    }

    // 6. Lowered 3-Tier Stepped Art Deco Brow (suspicious double_blink / impatient_glare / endgame_tension)
    if (browDropPx > 0) {
      const t1X = Math.round(hw * 0.36);
      const t2X = Math.round(hw * 0.72);
      const t3X = Math.round(hw * 1.04);
      const yTopOrig = Math.round(cy - hh * baseOpen - 8);
      const yTop1 = yTopOrig + browDropPx;
      const yTop2 = yTop1 + 4;
      const yTop3 = yTop2 + 6;
      const accentRgba = (isLive || pose.irisTickCrimson) ? RGBA.ARTERIAL : RGBA.STARK;

      // Clear displaced upper brow channel cleanly to #000000
      surface.fillRect(cx - t2X - 1, yTopOrig - 1, (t2X + 1) * 2 + 1, browDropPx + 3, RGBA.ABYSS);

      // Redraw lowered 3-tier stepped brow
      surface.fillRect(cx - t1X, yTop1, t1X * 2 + 1, 2, RGBA.STARK);
      surface.fillRect(cx - t1X + 3, yTop1 + 4, (t1X - 3) * 2 + 1, 1, accentRgba);
      for (let s = -1; s <= 1; s += 2) {
        surface.fillRect(cx + s * t1X, yTop1, 1, yTop2 - yTop1 + 1, RGBA.STARK);
        surface.fillRect(s > 0 ? cx + t1X : cx - t2X, yTop2, t2X - t1X + 1, 2, RGBA.STARK);
        surface.fillRect(cx + s * t2X, yTop2, 1, yTop3 - yTop2 + 1, RGBA.STARK);
        drawPixelLine(surface, cx + s * t2X, yTop3, cx + s * t3X, cy - 2, PALETTE.STARK);
      }
    }

    // 6b. Suppress South Altar Needle in WINNER_JUDGMENT so cathedral beam pours cleanly (C3)
    if (pose.suppressSouthFinial) {
      const syBase = cy + hh + 11;
      const syBot = Math.min(H - 1, syBase + 13);
      surface.fillRect(cx - 3, syBase, 7, Math.max(1, syBot - syBase + 1), RGBA.ABYSS);
    }

    // 6c. 1-Bit Lunar Eclipse Iris Inversion for CONVERT (C3)
    if (typeof pose.eclipseProgress === "number" && isFinite(pose.eclipseProgress) && open > 0.25) {
      const eclOff = Math.round(pose.eclipseProgress * ri * 1.6);
      const ex = ix + eclOff;
      const ey = iy;
      const eclR = Math.round(ri * 0.92);
      const d = surface.data;
      for (let dy = -ri; dy <= ri; dy++) {
        const yy = iy + dy;
        if (yy < 0 || yy >= H) continue;
        for (let dx = -ri; dx <= ri; dx++) {
          const xx = ix + dx;
          if (xx < 0 || xx >= W) continue;
          if (dx * dx + dy * dy > ri * ri) continue;
          const edx = xx - ex;
          const edy = yy - ey;
          if (edx * edx + edy * edy <= eclR * eclR) {
            const pIdx = (yy * W + xx) << 2;
            const isWhite = d[pIdx] > 128;
            const inv = isWhite ? RGBA.ABYSS : RGBA.STARK;
            d[pIdx] = inv[0]; d[pIdx + 1] = inv[1]; d[pIdx + 2] = inv[2]; d[pIdx + 3] = 255;
          }
        }
      }
    }

    // 7. Re-stamp Unshadowed Layer 7 Stepped Diamond Catchlight (unless suppressed by judgment/eclipse)
    if (!isJudgment && !pose.suppressCatchlight && open > 0.34) {
      const sx = ix - Math.round(0.22 * ri);
      const sy = iy - Math.round(0.22 * ri);
      drawDiamond(surface, sx, sy, 2, PALETTE.STARK);
      surface.px(ix + Math.round(0.26 * ri), iy + Math.round(0.24 * ri), RGBA.STARK);
    }
  }

  function createEyeCharacter(opts) {
    const o = opts || {};
    const presetName = PRESETS[o.preset] ? o.preset : "sanctum_5p";
    const preset = PRESETS[presetName];
    const rng = createRng(o.seed);

    let context = {
      phase: "TALK",
      livingCount: 5,
      remainingMs: null,
      phaseRemainingMs: null,
      phaseTotalMs: 60000,
      stallMs: 0,
      viewerSeat: null,
      activeSeat: null,
      currentSeat: null,
      activeSpeakerSeat: null,
      gazeTargetSeat: null,
      youSeat: null,
      isYourMove: false,
      hoverSeat: null,
      allowAimGaze: false,
      held: false,
      reducedMotion: false,
      whisperAgeMs: Infinity,
      winnerSeat: null,
      eyeCenterX: (preset.w - 1) >> 1,
      eyeCenterY: preset.cy,
      anchorsById: null,
      seats: []
    };

    let clockMs = 0;
    let hbPhase = 0;
    let hbBpm = 52;
    let hbUrgency = 0;
    let hbImpulse = 0;
    let hbAmp = 0;
    let hbActive = false;
    let hbCrimson = false;
    let lastPhaseKey = "talk";
    let activeBehavior = "idle";
    let microAction = null; // { type: 'heavy_blink' | 'double_blink' | 'curious_glance' | 'pupil_dilation', elapsedMs, durationMs, targetSeat }
    let nextBlinkInMs = 3800 + Math.round(rng() * 3200);
    let nextDoubleBlinkInMs = 9500 + Math.round(rng() * 6000);
    let nextGlanceInMs = 2600 + Math.round(rng() * 2600);
    let endgameLockTimerMs = 0;
    let endgameTargetIdx = 0;

    let pose = defaultPose();
    let _baseCanvas = null;
    let _baseCacheKey = null;
    let _workSurface = createSurface(preset.w, preset.h, RGBA.ABYSS);

    function normalizePhaseKey(rawPhase) {
      const p = String(rawPhase || "talk").trim().toLowerCase();
      if (p === "aiming") return "aiming";
      if (p === "decision" || p === "decide" || p === "bonus" || p === "tax" || p === "toll") return "decision";
      return "talk";
    }

    function findSeatById(id) {
      if (id === null || id === undefined) return null;
      return resolveAnchorById(context.anchorsById, id);
    }

    function seatToGaze(seat, scaleFactor) {
      if (!seat) return { gx: 0, gy: 0, angle: null };
      const sx = Number.isFinite(seat.cx) ? seat.cx : (seat.center && Number.isFinite(seat.center.x) ? seat.center.x : null);
      const sy = Number.isFinite(seat.cy) ? seat.cy : (seat.center && Number.isFinite(seat.center.y) ? seat.center.y : null);
      if (sx === null || sy === null) return { gx: 0, gy: 0, angle: null };
      const dx = sx - context.eyeCenterX;
      const dy = sy - context.eyeCenterY;
      const dist = Math.hypot(dx, dy);
      if (!isFinite(dist) || dist < 1) return { gx: 0, gy: 0, angle: null };
      const sf = scaleFactor !== undefined ? scaleFactor : 1.0;
      return {
        gx: clamp((dx / dist) * sf, -1, 1),
        gy: clamp((dy / dist) * sf, -1, 1),
        angle: Math.atan2(dy, dx)
      };
    }

    function resolveOrthogonalGazeSeatId(phaseKey, speakerActive) {
      if (context.allowAimGaze && context.hoverSeat !== null && context.hoverSeat !== undefined) {
        return context.hoverSeat;
      }
      if (context.isYourMove && context.youSeat !== null && context.youSeat !== undefined) {
        return context.youSeat;
      }
      if (context.gazeTargetSeat !== null && context.gazeTargetSeat !== undefined) {
        return context.gazeTargetSeat;
      }
      if (phaseKey === "talk" && speakerActive && context.activeSpeakerSeat !== null && context.activeSpeakerSeat !== undefined) {
        return context.activeSpeakerSeat;
      }
      if (context.currentSeat !== null && context.currentSeat !== undefined) {
        return context.currentSeat;
      }
      if (context.activeSeat !== null && context.activeSeat !== undefined) {
        return context.activeSeat;
      }
      return null;
    }

    function hashIntLocal(n) {
      let x = (n | 0) ^ 0x45d9f3b;
      x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
      x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
      return (x ^ (x >>> 16)) >>> 0;
    }

    function getLowGraceSeats() {
      if (!context.seats || !context.seats.length) return [];
      const out = [];
      for (let i = 0; i < context.seats.length; i++) {
        const s = context.seats[i];
        if (s && !s.isClaimed && s.grace >= 1 && s.grace <= 2) out.push(s);
      }
      return out;
    }

    function getLivingSeats() {
      if (!context.seats || !context.seats.length) return [];
      const out = [];
      for (let i = 0; i < context.seats.length; i++) {
        const s = context.seats[i];
        if (s && !s.isClaimed) out.push(s);
      }
      return out;
    }

    // Deterministic evaluator for any of the 7 canonical behaviors at tNorm in [0, 1]
    function evaluateBehaviorAt(canonicalId, tNorm, payload) {
      const t = clamp(tNorm, 0, 1);
      const pay = payload || {};
      const next = defaultPose();
      const targetSeat = findSeatById(pay.targetSeat !== undefined ? pay.targetSeat : context.activeSeat);

      if (canonicalId === "curious_glance") {
        const lowSeats = getLowGraceSeats();
        const lowAnchor = lowSeats.length ? findSeatById(lowSeats[0].id) : null;
        const seat = findSeatById(pay.targetSeat) || lowAnchor || targetSeat || null;
        const g = seatToGaze(seat, 0.78);
        const tiltSign = g.gx >= 0 ? 1 : -1;
        const maxTilt = preset.compact ? 1 : 2;
        if (t < 0.12) {
          const k = t / 0.12;
          next.gazeX = g.gx * k;
          next.gazeY = g.gy * k;
          next.open = lerp(0.88, 0.92, k);
          next.lidTilt = Math.round(tiltSign * k);
          next.pupilScale = lerp(1.00, 0.94, k);
        } else if (t < 0.78) {
          const saccade = (t > 0.41 && t < 0.54) ? 0.08 * tiltSign : 0;
          next.gazeX = clamp(g.gx + saccade, -1, 1);
          next.gazeY = g.gy;
          next.open = 0.92;
          next.lidTilt = tiltSign * maxTilt;
          next.pupilScale = (t > 0.35 && t < 0.60) ? 0.88 : 0.94;
        } else {
          const k = (t - 0.78) / 0.22;
          next.gazeX = g.gx * (1 - k);
          next.gazeY = g.gy * (1 - k);
          next.open = lerp(0.92, 0.88, k);
          next.lidTilt = Math.round(tiltSign * maxTilt * (1 - k));
          next.pupilScale = lerp(0.94, 1.00, k);
        }
        return next;
      }

      if (canonicalId === "speaker_tracking") {
        const spkSeat = findSeatById(pay.speakerSeat !== undefined ? pay.speakerSeat : context.activeSpeakerSeat)
          || targetSeat
          || null;
        const g = seatToGaze(spkSeat, 1.0);
        if (t < 0.06) {
          const k = t / 0.06;
          next.baseState = "watchful";
          next.open = lerp(0.88, 1.00, k);
          next.pupilScale = lerp(1.00, 0.65, k);
          next.gazeX = g.gx * k;
          next.gazeY = g.gy * k;
          next.sunburstReachMult = lerp(0.82, 0.94, k);
          next.showReticleNotches = k > 0.5;
        } else if (t < 0.89) {
          next.baseState = "watchful";
          next.open = 1.00;
          next.pupilScale = 0.65;
          next.gazeX = g.gx;
          next.gazeY = g.gy;
          next.sunburstReachMult = 0.94;
          next.showReticleNotches = true;
          next.gazeTickAngle = g.angle;
        } else {
          const k = (t - 0.89) / 0.11;
          next.baseState = k < 0.5 ? "watchful" : "idle";
          next.open = lerp(1.00, 0.88, k);
          next.pupilScale = lerp(0.65, 1.00, k);
          next.gazeX = g.gx * (1 - k);
          next.gazeY = g.gy * (1 - k);
          next.sunburstReachMult = lerp(0.94, 0.82, k);
          next.showReticleNotches = k < 0.35;
        }
        return next;
      }

      if (canonicalId === "heavy_blink") {
        // 6-step theatrical Art Deco shutter sweep + 90ms obsidian seam pause
        if (t < 0.14) {
          next.open = 0.62;
        } else if (t < 0.26) {
          next.open = 0.26;
        } else if (t < 0.47) {
          next.open = 0.00;
          next.browDropPx = 1;
        } else if (t < 0.63) {
          next.open = 0.34;
        } else if (t < 0.82) {
          next.open = 0.72;
        } else {
          next.open = 0.88;
        }
        return next;
      }

      if (canonicalId === "double_blink") {
        // Twin rapid blink + narrowed stepped brow + pupil constriction
        if (t < 0.04) {
          next.open = 0.32; next.browDropPx = 1; next.pupilScale = 0.90;
        } else if (t < 0.07) {
          next.open = 0.00; next.browDropPx = 1; next.pupilScale = 0.85;
        } else if (t < 0.14) {
          next.open = 0.72; next.browDropPx = 1; next.pupilScale = 0.80;
        } else if (t < 0.18) {
          next.open = 0.24; next.browDropPx = 2; next.pupilScale = 0.74;
        } else if (t < 0.22) {
          next.open = 0.00; next.browDropPx = 3; next.pupilScale = 0.66;
        } else if (t < 0.82) {
          next.open = 0.62;
          next.browDropPx = 3;
          next.browShadowDepth = 4;
          next.pupilScale = 0.66;
          if (t > 0.48 && t < 0.68) next.gazeX = 0.22;
        } else {
          const k = (t - 0.82) / 0.18;
          next.open = lerp(0.62, 0.88, k);
          next.browDropPx = Math.round(3 * (1 - k));
          next.browShadowDepth = Math.round(4 * (1 - k));
          next.pupilScale = lerp(0.66, 1.00, k);
        }
        return next;
      }

      if (canonicalId === "pupil_dilation") {
        // Ambient micro-pupil dilation pulse (0% crimson)
        const step = Math.floor(t * 4) % 4;
        const scales = [0.92, 1.12, 1.24, 1.04];
        next.open = 0.90;
        next.pupilScale = scales[step];
        next.sunburstReachMult = step === 2 ? 0.90 : 0.82;
        return next;
      }

      if (canonicalId === "impatient_glare") {
        // STRICT CRIMSON QUARANTINE (GAP-03): crimson ONLY when remainingMs <= 5000 AND phase !== "TALK"!
        const rem = pay.remainingMs !== undefined ? pay.remainingMs : context.remainingMs;
        const curPhase = String(pay.phase !== undefined ? pay.phase : (context.phase || "TALK")).toUpperCase();
        const isLethalPhase = curPhase !== "TALK";
        const tierB = (isLethalPhase && typeof rem === "number" && rem > 0 && rem <= 5000);
        const g = seatToGaze(targetSeat, 0.92);
        next.gazeX = g.gx;
        next.gazeY = g.gy;
        next.browDropPx = tierB ? 4 : 3;
        next.browShadowDepth = 4;
        next.sunburstReachMult = 0.98;
        next.irisTickCrimson = tierB;
        next.irisTickPhase = Math.floor(t * 24) % 24;

        if (t < 0.30) {
          next.open = 0.74;
          next.pupilScale = 0.72;
          next.irisTickPulse = 1.0;
        } else if (t < 0.76) {
          next.open = 0.72;
          next.pupilScale = 0.70;
          next.irisTickPulse = 0.45;
        } else {
          next.open = 0.74;
          next.pupilScale = 0.74;
          next.irisTickPulse = 0.10;
        }
        return next;
      }

      if (canonicalId === "endgame_tension") {
        // <=3 living: deeper Bayer-8x8 brow shadow + heightened 2x sunburst cadence + micro-pupil dilation + rapid lock
        const living = getLivingSeats();
        const lockSeat = living.length ? living[Math.floor(t * living.length) % living.length] : targetSeat;
        const g = seatToGaze(lockSeat, 0.94);
        const breathStep = Math.floor(t * 4) % 4;
        const dilations = [0.96, 1.10, 1.22, 1.06];
        const burstStep = Math.floor(t * 8) % 8;

        next.baseState = "watchful";
        next.open = 0.94;
        next.browDropPx = 2;
        next.browShadowDepth = 6;
        next.gazeX = g.gx;
        next.gazeY = g.gy;
        next.pupilScale = dilations[breathStep];
        next.showReticleNotches = (t % 0.5) < 0.32;
        next.sunburstReachMult = (burstStep & 1) ? 1.06 : 0.90;
        next.sunburstPulsePhase = burstStep;
        return next;
      }

      return next;
    }

    function setContext(state) {
      if (!state || typeof state !== "object") return;
      context = Object.assign({}, context, state);
    }

    function update(dtMs) {
      const dt = (typeof dtMs === "number" && isFinite(dtMs) && dtMs > 0) ? Math.min(dtMs, 100) : 0;
      clockMs += dt;
      if (isFinite(context.whisperAgeMs)) {
        context.whisperAgeMs += dt;
      }

      const phaseKey = normalizePhaseKey(context.phase);
      const isAimingPhase = (phaseKey === "aiming");
      const isDecisionPhase = (phaseKey === "decision");
      const isActionPhase = (isAimingPhase || isDecisionPhase);

      // Snap hbPhase = 0 on transition into aiming (or talk -> decision) for 0ms systolic lub pulse
      if (phaseKey !== lastPhaseKey) {
        if (isAimingPhase || (lastPhaseKey === "talk" && isDecisionPhase)) {
          hbPhase = 0;
        }
        lastPhaseKey = phaseKey;
      }

      const remRaw = context.phaseRemainingMs !== undefined && context.phaseRemainingMs !== null
        ? context.phaseRemainingMs
        : context.remainingMs;
      const defaultTotal = isAimingPhase ? 5000 : (isDecisionPhase ? 30000 : 60000);
      const totalMs = (typeof context.phaseTotalMs === "number" && isFinite(context.phaseTotalMs) && context.phaseTotalMs > 0)
        ? context.phaseTotalMs
        : defaultTotal;
      const timerActive = Boolean(
        typeof remRaw === "number" && isFinite(remRaw) && remRaw >= 0 &&
        context.winnerSeat === null && !context.held
      );
      const remMs = timerActive ? Math.max(0, remRaw) : null;
      const u = timerActive ? clamp(1 - (remMs / Math.max(1, totalMs)), 0, 1) : 0;

      // Smooth phase-integrated lub-dub BPM oscillator (zero discontinuities across 10s/5s)
      hbUrgency = u;
      hbBpm = isAimingPhase
        ? lerp(108, 168, Math.pow(u, 1.35))
        : (isDecisionPhase
          ? lerp(64, 148, Math.pow(u, 1.55))
          : lerp(52, 142, Math.pow(u, 1.65)));
      if (timerActive || isActionPhase) {
        hbPhase = (hbPhase + (dt / 1000) * (hbBpm / 60)) % 1.0;
        hbActive = true;
      } else {
        hbActive = false;
      }

      const phi = hbPhase;
      const dubEnabled = (u >= 0.40 || isActionPhase);
      if (!hbActive) {
        hbImpulse = 0;
      } else if (phi < 0.08) {
        hbImpulse = 1.00;
      } else if (phi < 0.14) {
        hbImpulse = 0.50;
      } else if (phi < 0.24) {
        hbImpulse = 0.00;
      } else if (phi < 0.29 && dubEnabled) {
        hbImpulse = 0.72;
      } else if (phi < 0.34 && dubEnabled) {
        hbImpulse = 0.35;
      } else {
        hbImpulse = 0.00;
      }
      hbAmp = hbImpulse * (0.35 + 0.65 * u);
      hbCrimson = isActionPhase;

      const endgameActive = (
        typeof context.livingCount === "number" &&
        context.livingCount <= 3 &&
        context.livingCount > 1 &&
        context.winnerSeat === null
      );
      const speakerActive = (
        context.activeSpeakerSeat !== null &&
        context.activeSpeakerSeat !== undefined &&
        context.whisperAgeMs < 3200
      );

      // Advance periodic micro-actions (suppressed in aiming or final 6s urgent talk)
      const suppressBlinks = isAimingPhase || (timerActive && remMs <= 6000);
      nextBlinkInMs -= dt;
      nextDoubleBlinkInMs -= dt;
      nextGlanceInMs -= dt;

      if (microAction) {
        microAction.elapsedMs += dt;
        if (microAction.elapsedMs >= microAction.durationMs || suppressBlinks) {
          microAction = null;
        }
      } else if (!suppressBlinks) {
        if (nextDoubleBlinkInMs <= 0) {
          microAction = { type: "double_blink", elapsedMs: 0, durationMs: 1680 };
          nextDoubleBlinkInMs = (endgameActive ? 5500 : 9500) + Math.round(rng() * (endgameActive ? 3500 : 6500));
          nextBlinkInMs = Math.max(nextBlinkInMs, 2500);
        } else if (nextBlinkInMs <= 0) {
          microAction = { type: "heavy_blink", elapsedMs: 0, durationMs: 440 };
          nextBlinkInMs = (speakerActive ? 5000 : 3800) + Math.round(rng() * 3400);
        } else if (!speakerActive && !context.isYourMove && nextGlanceInMs <= 0) {
          const lowSeats = getLowGraceSeats();
          if (lowSeats.length > 0) {
            const pick = lowSeats[Math.floor(rng() * lowSeats.length)];
            microAction = { type: "curious_glance", elapsedMs: 0, durationMs: 3400, targetSeat: pick.id };
          }
          nextGlanceInMs = (endgameActive ? 2800 : 4500) + Math.round(rng() * 3000);
        }
      }

      // Build unified phase + heartbeat posture
      pose = defaultPose();
      const baseBrow = u < 0.40 ? 0 : (u < 0.68 ? 1 : (u < 0.85 ? 2 : 3));
      const lubBrowBoost = (hbActive && phi < 0.08) ? 1 : 0;
      const baseShadow = u < 0.45 ? 0 : (u < 0.75 ? 2 : (u < 0.90 ? 4 : 6));

      if (isActionPhase) {
        // Instant snap to arterial #C8102E vertical snake-slit pupil (decision & aiming)
        activeBehavior = isAimingPhase ? "aiming_heartbeat" : "action_heartbeat";
        pose.baseState = "live";
        pose.pupilStyle = "slit";
        pose.irisTickCrimson = true;
        pose.sunburstCrimson = true;
        pose.open = isAimingPhase ? 1.06 : lerp(0.98, 1.04, u);
        pose.browDropPx = clamp(Math.max(isAimingPhase ? 2 : 1, baseBrow) + lubBrowBoost, 0, 4);
        pose.browShadowDepth = Math.max(isAimingPhase ? 4 : 2, baseShadow);
        const onLub = hbActive && phi < 0.08;
        const onDub = hbActive && phi >= 0.24 && phi < 0.34;
        pose.slitWidth = (onLub && u < 0.80) ? 5 : ((onDub || u >= 0.80) ? 1 : 3);
        pose.slitCollarPx = (isAimingPhase && timerActive && remMs <= 1500) ? 4 : 3;
        pose.slitCollarDensity = (isAimingPhase && timerActive && remMs <= 1500)
          ? (onLub ? 0.75 : 0.50)
          : (onLub ? 0.625 : 0.45);
        pose.irisTickPulse = 0.55 + 0.45 * hbAmp;
        pose.irisTickPhase = Math.floor(phi * 24) % 24;
        const burstHz = u >= 0.70 ? 12 : 8;
        pose.sunburstPulsePhase = Math.floor((clockMs / 1000) * burstHz) & 1;
        pose.sunburstReachMult = lerp(1.04, 1.18, u);
        if (isAimingPhase && !context.reducedMotion && timerActive && remMs <= 1500 && onLub) {
          pose.recoilX = (hashIntLocal(Math.floor(clockMs / 60)) & 1) ? 1 : -1;
        }
      } else {
        // TALK phase: STRICTLY monochrome #FFFFFF (0% #C8102E)
        activeBehavior = timerActive ? (u >= 0.78 ? "talk_urgent" : (u >= 0.45 ? "talk_alert" : "talk_calm")) : "idle";
        pose.baseState = u < 0.25 ? "idle" : "watchful";
        pose.pupilStyle = "circle";
        pose.irisTickCrimson = false;
        pose.sunburstCrimson = false;
        pose.browDropPx = clamp(baseBrow + lubBrowBoost, 0, 4);
        pose.browShadowDepth = baseShadow;
        if (u < 0.45) {
          pose.open = lerp(0.90, 0.96, u / 0.45);
          pose.pupilScale = lerp(0.94, 0.86, hbAmp);
        } else if (u < 0.78) {
          pose.open = lerp(0.96, 0.86, (u - 0.45) / 0.33);
          pose.pupilScale = lerp(0.86, 0.74, hbAmp);
          pose.showReticleNotches = true;
          pose.irisTickPulse = 0.45 + 0.55 * hbAmp;
          pose.irisTickPhase = Math.floor(phi * 24) % 24;
        } else {
          pose.open = lerp(0.80, 0.74, (u - 0.78) / 0.22);
          pose.pupilScale = lerp(0.72, 0.62, hbAmp);
          pose.showReticleNotches = true;
          pose.irisTickPulse = 0.55 + 0.45 * hbAmp;
          pose.irisTickPhase = Math.floor(phi * 24) % 24;
        }
        pose.sunburstReachMult = lerp(0.82, 0.98, u) + hbAmp * 0.04;
      }

      // Orthogonal gaze lock via strict anchorsById[String(seatId)]
      const gazeSeatId = resolveOrthogonalGazeSeatId(phaseKey, speakerActive);
      const gazeAnchor = findSeatById(gazeSeatId);
      if (gazeAnchor) {
        const gScale = isAimingPhase ? 0.96 : (u >= 0.45 ? 0.96 : 0.92);
        const g = seatToGaze(gazeAnchor, gScale);
        pose.gazeX = g.gx;
        pose.gazeY = g.gy;
        pose.gazeTickAngle = g.angle;
      } else if (endgameActive) {
        endgameLockTimerMs += dt;
        const living = getLivingSeats();
        if (endgameLockTimerMs >= 2000 && living.length > 0) {
          endgameLockTimerMs = 0;
          endgameTargetIdx = (endgameTargetIdx + 1) % living.length;
        }
        if (living.length > 0) {
          const livingAnchor = findSeatById(living[endgameTargetIdx % living.length].id);
          const g = seatToGaze(livingAnchor, 0.94);
          pose.gazeX = g.gx;
          pose.gazeY = g.gy;
          pose.gazeTickAngle = g.angle;
        }
      }

      // Deterministic integer micro-saccades (disabled under reducedMotion)
      if (!context.reducedMotion && timerActive && u >= 0.55) {
        const stepMs = u >= 0.82 ? 90 : 200;
        const h = hashIntLocal(Math.floor(clockMs / stepMs));
        const mag = u >= 0.82 ? 0.09 : 0.05;
        const jx = ((h & 3) - 1) * mag;
        const jy = (((h >> 2) & 3) - 1) * mag;
        pose.gazeX = clamp(pose.gazeX + jx, -1, 1);
        pose.gazeY = clamp(pose.gazeY + jy, -1, 1);
      }

      // Overlay active micro-action (blink / double_blink / curious_glance) without clobbering slit/crimson
      if (microAction) {
        const tMic = clamp(microAction.elapsedMs / microAction.durationMs, 0, 1);
        const mPose = evaluateBehaviorAt(microAction.type, tMic, { targetSeat: microAction.targetSeat });
        if (microAction.type === "heavy_blink") {
          activeBehavior = "heavy_blink";
          pose.open = mPose.open;
          pose.browDropPx = Math.max(pose.browDropPx, mPose.browDropPx);
        } else if (microAction.type === "double_blink") {
          activeBehavior = "double_blink";
          pose.open = mPose.open;
          pose.browDropPx = Math.max(pose.browDropPx, mPose.browDropPx);
          pose.browShadowDepth = Math.max(pose.browShadowDepth, mPose.browShadowDepth);
          pose.pupilScale = Math.min(pose.pupilScale, mPose.pupilScale);
        } else if (microAction.type === "curious_glance" && !speakerActive && !context.isYourMove && !isActionPhase) {
          activeBehavior = "curious_glance";
          pose.gazeX = mPose.gazeX;
          pose.gazeY = mPose.gazeY;
          pose.lidTilt = mPose.lidTilt;
          pose.open = mPose.open;
          pose.pupilScale = mPose.pupilScale;
        }
      }

      // Persistent P2 endgame_tension shadow & sunburst cadence
      if (endgameActive) {
        pose.browDropPx = Math.max(pose.browDropPx, 2);
        pose.browShadowDepth = Math.max(pose.browShadowDepth, 6);
        const burstStep = Math.floor(((clockMs % 1200) / 1200) * 8) % 8;
        pose.sunburstPulsePhase = burstStep;
        pose.sunburstReachMult = Math.max(pose.sunburstReachMult, (burstStep & 1) ? 1.06 : 0.90);
      }
    }

    function seekIdle(behaviorId, payload, tNorm) {
      const canonical = resolveIdleBehavior(behaviorId);
      if (!canonical) {
        throw new RangeError("[OLMEyeCore] Unknown idle behavior: " + behaviorId);
      }
      activeBehavior = canonical;
      pose = evaluateBehaviorAt(canonical, tNorm, payload);
      return pose;
    }

    function rasterizePose(overridePose) {
      const p = overridePose || pose;
      const maxGx = Math.round(preset.hw * 0.18);
      const maxGy = Math.round(preset.hh * 0.14);
      const gazeDx = Math.round(clamp(p.gazeX || 0, -1, 1) * maxGx);
      const gazeDy = Math.round(clamp(p.gazeY || 0, -1, 1) * maxGy);
      const baseKey = presetName + "|" + p.baseState + "|" + gazeDx + "|" + gazeDy;

      const DA = getDecoArt();
      const canUseDomCanvas = (typeof document !== "undefined" && typeof document.createElement === "function");

      if (DA && DA.Eye && typeof DA.Eye.draw === "function" && canUseDomCanvas) {
        if (!_baseCanvas) {
          _baseCanvas = document.createElement("canvas");
          _baseCanvas.width = preset.w;
          _baseCanvas.height = preset.h;
        }
        if (_baseCacheKey !== baseKey) {
          DA.Eye.draw(_baseCanvas, {
            preset: presetName,
            state: p.baseState,
            gazeX: p.gazeX || 0,
            gazeY: p.gazeY || 0,
            showSunburst: true
          });
          _baseCacheKey = baseKey;
        }
        const bctx = _baseCanvas.getContext("2d");
        const img = bctx.getImageData(0, 0, preset.w, preset.h);
        _workSurface.data.set(img.data);
      } else {
        // Pure-integer headless Node fallback (zero DOM dependency)
        rasterizeFallbackBaseEye(_workSurface, preset, p.baseState, gazeDx, gazeDy, true);
      }

      applyArticulationPass(_workSurface, preset, p);
      return _workSurface;
    }

    function renderToTarget(target, geom, overridePose) {
      const surface = rasterizePose(overridePose);
      const g = geom || computeEyeGeometry(presetName, context.eyeCenterX, context.eyeCenterY, 1);
      const k = g.pixelScale || 1;
      const shakeOffset = overridePose && typeof overridePose.recoilX === "number" ? Math.round(overridePose.recoilX * k) : 0;
      const dx = Math.round(g.eyeCenterX - (surface.w * k) / 2) + shakeOffset;
      const dy = Math.round(g.eyeCenterY - (preset.cy * k));

      if (isSurfaceLike(target)) {
        // Blit PixelSurface -> PixelSurface at integer scale k
        const d = surface.data;
        for (let sy = 0; sy < surface.h; sy++) {
          for (let sx = 0; sx < surface.w; sx++) {
            const p = (sy * surface.w + sx) << 2;
            const rgba = d.subarray(p, p + 4);
            if (k === 1) {
              target.px(dx + sx, dy + sy, rgba);
            } else {
              target.fillRect(dx + sx * k, dy + sy * k, k, k, rgba);
            }
          }
        }
        return surface;
      }

      const ctx = typeof target.getContext === "function" ? target.getContext("2d") : target;
      if (!ctx || typeof ctx.putImageData !== "function") {
        throw new TypeError("[OLMEyeCore] renderToTarget: invalid canvas/context target");
      }
      ctx.imageSmoothingEnabled = false;
      if (k === 1) {
        surface.blitTo(ctx, dx, dy);
      } else {
        // Integer-scaled crisp nearest-neighbor blit via offscreen 1x canvas
        const off = document.createElement("canvas");
        off.width = surface.w;
        off.height = surface.h;
        const octx = off.getContext("2d");
        octx.imageSmoothingEnabled = false;
        surface.blitTo(octx, 0, 0);
        ctx.drawImage(off, 0, 0, surface.w, surface.h, dx, dy, surface.w * k, surface.h * k);
      }
      return surface;
    }

    function destroy() {
      _baseCanvas = null;
      _baseCacheKey = null;
      _workSurface = null;
      microAction = null;
      context.seats = [];
    }

    return {
      setContext: setContext,
      update: update,
      seekIdle: seekIdle,
      rasterizePose: rasterizePose,
      renderToTarget: renderToTarget,
      getPose: function () { return Object.assign({}, pose); },
      getHeartbeatState: function () {
        return {
          active: hbActive,
          phase: hbPhase,
          bpm: hbBpm,
          urgency: hbUrgency,
          impulse: hbImpulse,
          amp: hbAmp,
          crimson: hbCrimson
        };
      },
      getState: function () {
        return {
          activeBehavior: activeBehavior,
          pose: Object.assign({}, pose),
          clockMs: clockMs
        };
      },
      destroy: destroy
    };
  }

  // =========================================================================
  // 10. PUBLIC EXPORT (UMD / IIFE + CommonJS)
  // =========================================================================
  const OLMEyeCore = Object.freeze({
    VERSION: "2.0.0-phase2a-core",
    PALETTE: PALETTE,
    RGBA: RGBA,
    PRESETS: PRESETS,
    IDLE_BEHAVIORS: IDLE_BEHAVIORS,
    IDLE_ALIASES: IDLE_ALIASES,
    FONT_5X7: FONT_5X7,
    BAYER_4X4: BAYER_4X4,
    BAYER_8X8: BAYER_8X8,
    bayer4Bit: bayer4Bit,
    bayer8Bit: bayer8Bit,
    clamp: clamp,
    snapOdd: snapOdd,
    lerp: lerp,
    createRng: createRng,
    assertAllowedColor: assertAllowedColor,
    colorToRgba: colorToRgba,
    createSurface: createSurface,
    makePlotter: makePlotter,
    drawPixelLine: drawPixelLine,
    drawMidpointEllipse: drawMidpointEllipse,
    drawDiamond: drawDiamond,
    fillBayerRect: fillBayerRect,
    drawDottedRect: drawDottedRect,
    drawSteppedFrame: drawSteppedFrame,
    measureBitmapText: measureBitmapText,
    drawBitmapText: drawBitmapText,
    rectsIntersect: rectsIntersect,
    computeEyeGeometry: computeEyeGeometry,
    resolveAnchorById: resolveAnchorById,
    drawHeartbeatRings: drawHeartbeatRings,
    drawAltarPlaque: drawAltarPlaque,
    getSeatPositions: getSeatPositions,
    resolveIdleBehavior: resolveIdleBehavior,
    createEyeCharacter: createEyeCharacter
  });

  if (global) {
    global.OLMEyeCore = OLMEyeCore;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = OLMEyeCore;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));

    return module.exports;
  })();
  // =========================================================================
  // BUNDLED PART: _part_stage
  // =========================================================================
  var _part_stage = (function () {
    var module = { exports: {} };
    var exports = module.exports;
/**
 * One Last Mercy — Phase 2A Wave 5: Seat Stage & Art Deco Framing Renderer
 * Exports: window.OLMSeatStage (browser UMD/IIFE) & module.exports (Node CommonJS)
 *
 * Pure 1-bit integer pixel Art Deco stage background & seat-ring renderer
 * supporting both 5p Desktop (960x540 / 1280x800) and 12p Mobile (390x620 / 390x844).
 *
 * STRICT CONSTITUTION:
 * - 100% integer pixel & ordered Bayer 4x4/8x8 rasterization (0% AA, 0% warm/gold).
 * - Palette locked to: #000000, #FFFFFF, #444444, #666666, #888888, #C8102E (lethal-gated).
 * - ZERO #555555 on Canvas2D, ZERO ctx.stroke/arc/ellipse/bezierCurveTo, ZERO gradients/shadows.
 * - Vacuous-Frame Elimination: Stepped cathedral borders, corner ziggurats, fluted pilasters,
 *   meridian ring, and subtle Bayer 4x4 #444444 architectural gridlines guarantee pure_black_pct < 95%.
 * - Anti-Stomp Law: Every seat monolith is strictly outside eyeNoStompBBox AND plaqueMoatBBox.
 * - Zero Chamber/Bullet Hints: NEVER renders any revolver cylinder or persistent bullet counter.
 */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.OLMSeatStage = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  // ===========================================================================
  // 1. LOCKED PALETTE & BAYER 4x4 MATRIX
  // ===========================================================================
  var PAL = Object.freeze({
    ABYSS: "#000000",
    STARK: "#FFFFFF",
    ASH_DARK: "#444444",
    ASH_MID: "#666666",
    ASH_LIGHT: "#888888",
    ARTERIAL: "#C8102E"
  });

  var BAYER_4X4 = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ];

  // Compact 3x5 fallback bitmap font when OLMEyeCore.drawBitmapText is unavailable
  var FONT_3X5 = Object.freeze({
    " ": [0, 0, 0, 0, 0],
    "A": [2, 5, 7, 5, 5], "B": [6, 5, 6, 5, 6], "C": [3, 4, 4, 4, 3],
    "D": [6, 5, 5, 5, 6], "E": [7, 4, 6, 4, 7], "F": [7, 4, 6, 4, 4],
    "G": [3, 4, 5, 5, 3], "H": [5, 5, 7, 5, 5], "I": [7, 2, 2, 2, 7],
    "J": [1, 1, 1, 5, 2], "K": [5, 5, 6, 5, 5], "L": [4, 4, 4, 4, 7],
    "M": [5, 7, 7, 5, 5], "N": [5, 7, 7, 7, 5], "O": [2, 5, 5, 5, 2],
    "P": [6, 5, 6, 4, 4], "Q": [2, 5, 5, 6, 3], "R": [6, 5, 6, 5, 5],
    "S": [3, 4, 2, 1, 6], "T": [7, 2, 2, 2, 2], "U": [5, 5, 5, 5, 2],
    "V": [5, 5, 5, 5, 2], "W": [5, 5, 7, 7, 5], "X": [5, 5, 2, 5, 5],
    "Y": [5, 5, 2, 2, 2], "Z": [7, 1, 2, 4, 7],
    "0": [2, 5, 5, 5, 2], "1": [2, 6, 2, 2, 7], "2": [6, 1, 2, 4, 7],
    "3": [6, 1, 2, 1, 6], "4": [5, 5, 7, 1, 1], "5": [7, 4, 6, 1, 6],
    "6": [3, 4, 6, 5, 2], "7": [7, 1, 2, 2, 2], "8": [2, 5, 2, 5, 2],
    "9": [2, 5, 3, 1, 6], ".": [0, 0, 0, 0, 2], "-": [0, 0, 7, 0, 0],
    "·": [0, 0, 2, 0, 0]
  });

  var DEFAULT_INITIALS = Object.freeze([
    "A.V.", "C.W.", "M.R.", "N.D.", "S.K.", "E.L.",
    "V.B.", "H.T.", "J.O.", "R.P.", "L.M.", "D.F."
  ]);

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function bayer4Bit(x, y, L) {
    if (L <= 0) return 0;
    if (L >= 1) return 1;
    var idx = ((y & 3) << 2) | (x & 3);
    return L > (BAYER_4X4[idx] + 0.5) / 16 ? 1 : 0;
  }

  function rectsIntersect(a, b, pad) {
    if (!a || !b) return false;
    var p = pad || 0;
    return !(
      (a.x + a.w + p) <= b.x ||
      (b.x + b.w + p) <= a.x ||
      (a.y + a.h + p) <= b.y ||
      (b.y + b.h + p) <= a.y
    );
  }

  function pointInBox(x, y, box, pad) {
    if (!box) return false;
    var p = pad || 0;
    return x >= box.x - p && x < box.x + box.w + p && y >= box.y - p && y < box.y + box.h + p;
  }

  // ===========================================================================
  // 2. INTEGER PLOTTER & LOW-LEVEL 1-BIT PRIMITIVES (0% AA)
  // ===========================================================================
  function getPlotter(core, target) {
    if (core && typeof core.makePlotter === "function") {
      return core.makePlotter(target);
    }
    var ctx = target && typeof target.getContext === "function" ? target.getContext("2d") : target;
    if (!ctx || typeof ctx.fillRect !== "function") {
      throw new TypeError("[OLMSeatStage] Invalid canvas/context target");
    }
    ctx.imageSmoothingEnabled = false;
    var lastHex = null;
    function setColor(hex) {
      if (hex !== lastHex) {
        ctx.fillStyle = hex;
        lastHex = hex;
      }
    }
    return {
      isSurface: false,
      ctx: ctx,
      w: ctx.canvas ? ctx.canvas.width : 960,
      h: ctx.canvas ? ctx.canvas.height : 540,
      px: function (x, y, hex) {
        setColor(hex);
        ctx.fillRect(x | 0, y | 0, 1, 1);
      },
      rect: function (x, y, w, h, hex) {
        var iw = w | 0;
        var ih = h | 0;
        if (iw <= 0 || ih <= 0) return;
        setColor(hex);
        ctx.fillRect(x | 0, y | 0, iw, ih);
      }
    };
  }

  function drawLine(core, target, x0, y0, x1, y1, color, opts) {
    if (core && typeof core.drawPixelLine === "function") {
      core.drawPixelLine(target, x0, y0, x1, y1, color, opts);
      return;
    }
    var o = opts || {};
    var p = getPlotter(null, target);
    var th = Math.max(1, (o.thickness || 1) | 0);
    var half = th >> 1;
    var dotted = Boolean(o.dotted);
    var period = dotted ? (1 + Math.max(1, o.gap || 2)) : 0;
    var xi0 = Math.round(x0), yi0 = Math.round(y0);
    var xi1 = Math.round(x1), yi1 = Math.round(y1);
    var dx = Math.abs(xi1 - xi0), dy = -Math.abs(yi1 - yi0);
    var sx = xi0 < xi1 ? 1 : -1, sy = yi0 < yi1 ? 1 : -1;
    var err = dx + dy, step = 0;

    while (true) {
      if (!period || (step % period) === 0) {
        if (th === 1) p.px(xi0, yi0, color, o);
        else p.rect(xi0 - half, yi0 - half, th, th, color, o);
      }
      if (xi0 === xi1 && yi0 === yi1) break;
      var e2 = err << 1;
      if (e2 >= dy) { err += dy; xi0 += sx; }
      if (e2 <= dx) { err += dx; yi0 += sy; }
      step++;
    }
  }

  function drawEllipse(core, target, cx, cy, rx, ry, color, opts) {
    if (core && typeof core.drawMidpointEllipse === "function") {
      core.drawMidpointEllipse(target, cx, cy, rx, ry, color, opts);
      return;
    }
    var o = opts || {};
    var p = getPlotter(null, target);
    var icx = Math.round(cx), icy = Math.round(cy);
    var a = Math.max(1, Math.round(rx)), b = Math.max(1, Math.round(ry));
    var dotted = Boolean(o.dotted);
    var period = dotted ? ((o.dashOn || 1) + (o.dashOff || 2)) : 0;
    var step = 0;

    function plot4(x, y) {
      if (!period || (step % period) < (o.dashOn || 1)) {
        p.px(icx + x, icy + y, color, o);
        p.px(icx - x, icy + y, color, o);
        p.px(icx + x, icy - y, color, o);
        p.px(icx - x, icy - y, color, o);
      }
      step++;
    }

    var a2 = a * a, b2 = b * b;
    var x = 0, y = b, px = 0, py = 2 * a2 * y;
    var d1 = Math.round(b2 - (a2 * b) + (0.25 * a2));
    while (px < py) {
      plot4(x, y);
      x++;
      px += 2 * b2;
      if (d1 < 0) d1 += b2 + px;
      else { y--; py -= 2 * a2; d1 += b2 + px - py; }
    }
    var d2 = Math.round(b2 * (x + 0.5) * (x + 0.5) + a2 * (y - 1) * (y - 1) - a2 * b2);
    while (y >= 0) {
      plot4(x, y);
      y--;
      py -= 2 * a2;
      if (d2 > 0) d2 += a2 - py;
      else { x++; px += 2 * b2; d2 += a2 - py + px; }
    }
  }

  function drawDottedBorder(core, target, x, y, w, h, color) {
    if (core && typeof core.drawDottedRect === "function") {
      core.drawDottedRect(target, x, y, w, h, color, { dotOn: 1, dotOff: 2 });
      return;
    }
    var p = getPlotter(null, target);
    var ix = Math.round(x), iy = Math.round(y);
    var iw = Math.round(w), ih = Math.round(h);
    if (iw < 2 || ih < 2) return;
    for (var dx = 0; dx < iw; dx++) {
      if ((dx % 3) === 0) {
        p.px(ix + dx, iy, color);
        p.px(ix + dx, iy + ih - 1, color);
      }
    }
    for (var dy = 1; dy < ih - 1; dy++) {
      if ((dy % 3) === 0) {
        p.px(ix, iy + dy, color);
        p.px(ix + iw - 1, iy + dy, color);
      }
    }
  }

  function drawText(core, target, text, x, y, color, opts) {
    var o = opts || {};
    var str = String(text || "").toUpperCase();
    if (!str.length) return { width: 0, height: 0 };
    if (core && typeof core.drawBitmapText === "function" && !o.useCompact3x5) {
      return core.drawBitmapText(target, str, x, y, color, o);
    }
    var p = getPlotter(core, target);
    var sc = Math.max(1, Math.round(o.scale || 1));
    var tr = o.tracking !== undefined ? Math.max(0, Math.round(o.tracking)) : sc;
    var totalW = str.length * (3 * sc) + Math.max(0, str.length - 1) * tr;
    var cx = Math.round(o.alignCenter ? (x - totalW / 2) : x);
    var cy = Math.round(y);
    for (var i = 0; i < str.length; i++) {
      var g = FONT_3X5[str[i]] || FONT_3X5[" "];
      for (var row = 0; row < 5; row++) {
        var mask = g[row];
        if (!mask) continue;
        for (var col = 0; col < 3; col++) {
          if (mask & (1 << (2 - col))) {
            p.rect(cx + col * sc, cy + row * sc, sc, sc, color, o);
          }
        }
      }
      cx += 3 * sc + tr;
    }
    return { width: totalW, height: 5 * sc };
  }

  // ===========================================================================
  // 3. GEOMETRY & SAFE-ZONE RESOLUTION (EYE + ALTAR PLAQUE ANTI-STOMP)
  // ===========================================================================
  function resolveGeometry(core, target, state, geomOverride) {
    if (geomOverride && geomOverride.eyeNoStompBBox && geomOverride.plaqueMoatBBox) {
      return geomOverride;
    }
    var s = state || {};
    var W = s.stageW || (target && target.canvas ? target.canvas.width : (target && target.w ? target.w : 960));
    var H = s.stageH || (target && target.canvas ? target.canvas.height : (target && target.h ? target.h : 540));
    var isMobile = s.mode === "mobile" || s.layout === "mobile_12p" || (s.mode !== "desktop" && W < 600);
    var preset = s.preset || (isMobile ? "compact_12p" : "sanctum_5p");
    var k = Math.max(1, Math.round(s.pixelScale || (isMobile ? 1 : (W >= 760 ? 2 : 1))));
    var eyeCx = Math.round(s.eyeCenterX != null ? s.eyeCenterX : (s.eyeCx != null ? s.eyeCx : ((W - 1) >> 1)));
    var eyeCy = Math.round(s.eyeCenterY != null ? s.eyeCenterY : (s.eyeCy != null ? s.eyeCy : (isMobile ? Math.round(H * 0.42) : Math.round(H * 0.415))));

    if (core && typeof core.computeEyeGeometry === "function") {
      return core.computeEyeGeometry(preset, eyeCx, eyeCy, k, isMobile ? "mobile" : "desktop", W, H);
    }

    var hw = (preset === "compact_12p" ? 44 : 60) * k;
    var hh = (preset === "compact_12p" ? 21 : 28) * k;
    var syBot = eyeCy + ((preset === "compact_12p" ? 21 : 28) + 23) * k;
    var nyTop = eyeCy - ((preset === "compact_12p" ? 21 : 28) + 26) * k;
    var plaqueY = eyeCy + ((preset === "compact_12p" ? 21 : 28) + 28) * k;
    var plaqueH = 23 * k;
    var moatPad = isMobile ? 8 : 12;
    var moatTop = Math.max(syBot + 2 * k, plaqueY - moatPad);
    var maxPlaqueW = isMobile ? Math.min(W - 24, 229) : Math.min(W - 48, 340);

    return {
      preset: preset,
      pixelScale: k,
      mode: isMobile ? "mobile" : "desktop",
      moatPad: moatPad,
      eyeCenterX: eyeCx,
      eyeCenterY: eyeCy,
      hw: hw,
      hh: hh,
      nyTop: nyTop,
      syBot: syBot,
      plaqueY: plaqueY,
      plaqueH: plaqueH,
      maxPlaqueW: maxPlaqueW,
      moatTop: moatTop,
      plaqueMoatBottom: plaqueY + plaqueH + moatPad,
      eyeNoStompBBox: {
        x: eyeCx - ((preset === "compact_12p" ? 44 : 60) + 19) * k,
        y: nyTop,
        w: 2 * ((preset === "compact_12p" ? 44 : 60) + 19) * k + 1,
        h: (2 * (preset === "compact_12p" ? 21 : 28) + 49) * k + 1
      },
      plaqueMoatBBox: {
        x: Math.round(eyeCx - maxPlaqueW / 2) - moatPad,
        y: moatTop,
        w: maxPlaqueW + moatPad * 2,
        h: (plaqueY + plaqueH + moatPad) - moatTop
      }
    };
  }

  function getDefaultSeats(count) {
    var n = clamp(Math.round(count || 5), 2, 12);
    var list = [];
    for (var i = 0; i < n; i++) {
      var grace = i === 1 ? 2 : (i === 3 && n >= 5 ? 0 : (i === 0 ? 4 : 3));
      list.push({
        id: i,
        initials: DEFAULT_INITIALS[i % DEFAULT_INITIALS.length],
        team: (i % 2 === 0) ? "RED" : "BLUE",
        grace: grace,
        maxGrace: 5,
        alive: grace > 0,
        claimed: grace <= 0,
        speaking: i === 0,
        portraitIndex: i % 12
      });
    }
    return list;
  }

  function mergeSeatMetadata(positions, stateSeats, state) {
    var s = state || {};
    var activeSpeaker = Number.isInteger(s.activeSpeakerSeat) ? s.activeSpeakerSeat
      : (Number.isInteger(s.speakerSeat) ? s.speakerSeat
      : (Number.isInteger(s.currentSeat) ? s.currentSeat : null));

    return positions.map(function (pos, idx) {
      var raw = null;
      if (Array.isArray(stateSeats)) {
        for (var i = 0; i < stateSeats.length; i++) {
          var item = stateSeats[i];
          if (item && (String(item.id) === String(pos.id) || (item.seat !== undefined && String(item.seat) === String(pos.id)))) {
            raw = item;
            break;
          }
        }
      }
      var grace = raw && raw.grace != null ? raw.grace
        : (raw && raw.cover != null ? raw.cover : 3);
      var maxGrace = raw && raw.maxGrace != null ? raw.maxGrace : 5;
      var claimed = Boolean(
        (raw && (raw.claimed || raw.isClaimed || raw.dead || raw.fallen || raw.alive === false)) ||
        grace <= 0
      );
      var speaking = !claimed && Boolean(
        (raw && (raw.speaking || raw.isSpeaker || raw.activeSpeaker || raw.active)) ||
        (activeSpeaker !== null && activeSpeaker === pos.id)
      );
      var lowGrace = !claimed && grace > 0 && grace <= 2;

      return {
        id: pos.id,
        index: idx,
        x: pos.x,
        y: pos.y,
        angle: pos.angle,
        cardW: pos.cardW,
        cardH: pos.cardH,
        bbox: pos.bbox || { x: pos.x - (pos.cardW >> 1), y: pos.y - (pos.cardH >> 1), w: pos.cardW, h: pos.cardH },
        initials: (raw && raw.initials) ? String(raw.initials) : DEFAULT_INITIALS[idx % DEFAULT_INITIALS.length],
        team: (raw && raw.team) ? String(raw.team).toUpperCase() : ((idx % 2 === 0) ? "RED" : "BLUE"),
        grace: clamp(Math.round(grace), 0, maxGrace),
        maxGrace: maxGrace,
        alive: !claimed,
        claimed: claimed,
        speaking: speaking,
        lowGrace: lowGrace,
        taxed: Boolean(raw && (raw.taxed || raw.shaken)),
        protected: Boolean(raw && (raw.protected || raw.isOath)),
        bleeding: Boolean(raw && (raw.bleeding || raw.poisoned))
      };
    });
  }

  // Resolve seat coordinates and enforce strict non-overlap with Eye + Altar Plaque safe zone
  function resolveSeatLayout(core, target, state, geom) {
    var s = state || {};
    var W = target && target.canvas ? target.canvas.width : (s.stageW || 960);
    var H = target && target.canvas ? target.canvas.height : (s.stageH || 540);
    var isMobile = geom.mode === "mobile";
    var rawSeats = Array.isArray(s.seats) && s.seats.length > 0 ? s.seats : null;
    var n = rawSeats ? rawSeats.length : (s.seatCount || (isMobile ? 12 : 5));
    var layoutMode = isMobile ? "mobile_12p" : "desktop_5p";

    var positions;
    if (core && typeof core.getSeatPositions === "function") {
      positions = core.getSeatPositions(W, H, n, layoutMode);
    } else {
      positions = [];
      var cx = (W - 1) >> 1;
      var cy = Math.round(H * 0.46);
      var rx = Math.round(W * 0.40);
      var ry = Math.round(H * 0.39);
      for (var i = 0; i < n; i++) {
        var ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
        positions.push({
          id: i,
          index: i,
          x: Math.round(cx + rx * Math.cos(ang)),
          y: Math.round(cy + ry * Math.sin(ang)),
          angle: ang,
          cardW: isMobile ? 48 : 92,
          cardH: isMobile ? 50 : 76
        });
      }
    }

    // Calibrated compact Art Deco monolith dimensions so every seat fits cleanly with zero overlap
    var monolithW = isMobile ? (n > 6 ? 48 : 68) : 94;
    var monolithH = isMobile ? (n > 6 ? 48 : 66) : 76;
    var marginX = isMobile ? 14 : 36;
    var marginY = isMobile ? 16 : 20;
    var safePad = 4;

    var resolved = positions.map(function (pos, idx) {
      var cw = monolithW;
      var ch = monolithH;
      var rawMatch = null;
      if (rawSeats) {
        for (var rmi = 0; rmi < rawSeats.length; rmi++) {
          var rItem = rawSeats[rmi];
          if (rItem && String(rItem.id) === String(pos.id)) { rawMatch = rItem; break; }
        }
      }
      var hasExplicitXY = Boolean(rawMatch && isFinite(rawMatch.x) && isFinite(rawMatch.y));
      var sx = hasExplicitXY ? Math.round(rawMatch.x) : clamp(Math.round(pos.x), marginX + (cw >> 1), W - marginX - (cw >> 1));
      var sy = hasExplicitXY ? Math.round(rawMatch.y) : clamp(Math.round(pos.y), marginY + (ch >> 1), H - marginY - (ch >> 1));
      if (hasExplicitXY) {
        return {
          id: rawMatch.id !== undefined ? rawMatch.id : pos.id,
          index: idx,
          x: sx,
          y: sy,
          angle: pos.angle,
          cardW: cw,
          cardH: ch,
          bbox: { x: sx - (cw >> 1), y: sy - (ch >> 1), w: cw, h: ch }
        };
      }

      // Hard Anti-Stomp Push-Out Guard against eyeNoStompBBox & plaqueMoatBBox
      for (var iter = 0; iter < 16; iter++) {
        var box = { x: sx - (cw >> 1), y: sy - (ch >> 1), w: cw, h: ch };
        var hitEye = rectsIntersect(box, geom.eyeNoStompBBox, safePad);
        var hitPlaque = rectsIntersect(box, geom.plaqueMoatBBox, safePad);
        if (!hitEye && !hitPlaque) break;

        var dx = sx - geom.eyeCenterX;
        var dy = sy - geom.eyeCenterY;
        if (Math.abs(dx) < 8) {
          // Top or bottom center seat: push vertically away from safe zone
          sy += (dy <= 0 ? -8 : 8);
        } else {
          // Lateral or lower-diagonal seat: push radially outward
          var len = Math.hypot(dx, dy) || 1;
          sx += Math.round((dx / len) * 10);
          sy += Math.round((dy / len) * 6);
        }
        sx = clamp(sx, marginX + (cw >> 1), W - marginX - (cw >> 1));
        sy = clamp(sy, marginY + (ch >> 1), H - marginY - (ch >> 1));
      }

      return {
        id: pos.id,
        index: pos.index,
        x: sx,
        y: sy,
        angle: pos.angle,
        cardW: cw,
        cardH: ch,
        bbox: { x: sx - (cw >> 1), y: sy - (ch >> 1), w: cw, h: ch }
      };
    });

    return mergeSeatMetadata(resolved, rawSeats || getDefaultSeats(n), s);
  }

  // ===========================================================================
  // 4. ART DECO CATHEDRAL STAGE BACKDROP (VACUOUS-FRAME ELIMINATION)
  // ===========================================================================
  function drawCornerZiggurat(p, cornerX, cornerY, sx, sy, size) {
    // Stepped 1-bit Art Deco ziggurat corner ornament (size = 15 desktop / 9 mobile)
    var s = size;
    // Outer L-brackets
    p.rect(sx > 0 ? cornerX : cornerX - s + 1, cornerY, s, 2, PAL.STARK);
    p.rect(cornerX, sy > 0 ? cornerY : cornerY - s + 1, 2, s, PAL.STARK);
    // Mid step (2px gutter)
    var m = Math.max(5, s - 5);
    var mx = cornerX + sx * 4;
    var my = cornerY + sy * 4;
    p.rect(sx > 0 ? mx : mx - m + 1, my, m, 1, PAL.ASH_LIGHT);
    p.rect(mx, sy > 0 ? my : my - m + 1, 1, m, PAL.ASH_LIGHT);
    // Inner jewel step
    var ix = cornerX + sx * 7;
    var iy = cornerY + sy * 7;
    p.rect(sx > 0 ? ix : ix - 2, sy > 0 ? iy : iy - 2, 3, 3, PAL.ASH_MID);
    p.px(cornerX + sx * 8, cornerY + sy * 8, PAL.STARK);
  }

  function drawFlutedPilaster(p, x, y0, y1) {
    // 9px wide vertical Art Deco fluted pilaster (#444444 / #666666)
    var h = y1 - y0;
    if (h < 24) return;
    // Capital & plinth caps
    p.rect(x - 1, y0, 11, 2, PAL.ASH_MID);
    p.rect(x, y0 + 3, 9, 1, PAL.ASH_DARK);
    p.rect(x - 1, y1 - 2, 11, 2, PAL.ASH_MID);
    p.rect(x, y1 - 4, 9, 1, PAL.ASH_DARK);
    // 3 fluted vertical ribs (2px gutter between ribs)
    p.rect(x + 1, y0 + 5, 1, h - 10, PAL.ASH_MID);
    p.rect(x + 4, y0 + 5, 1, h - 10, PAL.ASH_DARK);
    p.rect(x + 7, y0 + 5, 1, h - 10, PAL.ASH_MID);
    // Subtle 12.5% Bayer 4x4 fluted recess
    for (var yy = y0 + 6; yy < y1 - 6; yy++) {
      if (bayer4Bit(x + 2, yy, 0.25)) p.px(x + 2, yy, PAL.ASH_DARK);
      if (bayer4Bit(x + 6, yy, 0.25)) p.px(x + 6, yy, PAL.ASH_DARK);
    }
  }

  function renderBackdrop(core, target, state, geomOverride) {
    var s = state || {};
    var p = getPlotter(core, target);
    var W = p.w || s.stageW || 960;
    var H = p.h || s.stageH || 540;
    var geom = resolveGeometry(core, target, s, geomOverride);
    var isMobile = geom.mode === "mobile";

    // 1. Pure #000000 Abyss fill
    p.rect(0, 0, W, H, PAL.ABYSS);

    // 2. Subtle 1-bit Bayer 4x4 architectural nave grid (#444444 / #666666)
    // Strictly skips Eye + Altar Plaque Obsidian Moat so zero noise touches sclera or text
    var padX = isMobile ? 8 : 14;
    var padY = isMobile ? 8 : 12;
    var innerX0 = padX + (isMobile ? 4 : 6);
    var innerY0 = padY + (isMobile ? 4 : 6);
    var innerX1 = W - innerX0;
    var innerY1 = H - innerY0;

    // Bounded outer perimeter Bayer-4x4 architectural framing band (strictly 22px edge alcoves, pure #000000 central nave)
    var band = isMobile ? 16 : 26;
    for (var yy = innerY0; yy < innerY1; yy += 2) {
      var inYBand = (yy < innerY0 + band || yy >= innerY1 - band);
      for (var xx = innerX0; xx < innerX1; xx += 2) {
        if (!inYBand && xx >= innerX0 + band && xx < innerX1 - band) continue;
        if (pointInBox(xx, yy, geom.eyeNoStompBBox, 10) || pointInBox(xx, yy, geom.plaqueMoatBBox, 8)) continue;
        if (bayer4Bit(xx >> 1, yy >> 1, 0.25)) {
          p.px(xx, yy, PAL.ASH_DARK);
        }
      }
    }

    // Pure #000000 obsidian central nave (Wave 10 §1.2 #1 — zero interior gridline noise)

    // 3. Stepped Cathedral Proscenium Outer Border & Ziggurat Corners
    var bx = padX, by = padY, bw = W - padX * 2, bh = H - padY * 2;
    // Outer #444444 hairline
    p.rect(bx - 3, by - 3, bw + 6, 1, PAL.ASH_DARK);
    p.rect(bx - 3, by + bh + 2, bw + 6, 1, PAL.ASH_DARK);
    p.rect(bx - 3, by - 3, 1, bh + 6, PAL.ASH_DARK);
    p.rect(bx + bw + 2, by - 3, 1, bh + 6, PAL.ASH_DARK);

    // Monumental stepped Art Deco proscenium rail (2px #FFFFFF desktop / 1px #FFFFFF mobile)
    var railW = isMobile ? 1 : 2;
    p.rect(bx, by, bw, railW, PAL.STARK);
    p.rect(bx, by + bh - railW, bw, railW, PAL.STARK);
    p.rect(bx, by, railW, bh, PAL.STARK);
    p.rect(bx + bw - railW, by, railW, bh, PAL.STARK);

    // Stepped Ziggurat Corners (#FFFFFF / #888888 / #666666)
    var zSize = isMobile ? 9 : 15;
    drawCornerZiggurat(p, bx, by, 1, 1, zSize);
    drawCornerZiggurat(p, bx + bw - 1, by, -1, 1, zSize);
    drawCornerZiggurat(p, bx, by + bh - 1, 1, -1, zSize);
    drawCornerZiggurat(p, bx + bw - 1, by + bh - 1, -1, -1, zSize);

    // Top & bottom center Art Deco pediment crown notches
    var midX = (W - 1) >> 1;
    p.rect(midX - 24, by, 49, 2, PAL.STARK);
    p.rect(midX - 12, by + 3, 25, 1, PAL.ASH_MID);
    p.rect(midX - 24, by + bh - 2, 49, 2, PAL.STARK);
    p.rect(midX - 12, by + bh - 4, 25, 1, PAL.ASH_MID);

    // 4. Flanking Fluted Cathedral Pilasters (Desktop)
    if (!isMobile && W >= 640) {
      drawFlutedPilaster(p, bx + 8, by + 28, by + bh - 28);
      drawFlutedPilaster(p, bx + bw - 17, by + 28, by + bh - 28);
    }

    // 5. Integer Midpoint-Ellipse Meridian Ring (#444444 outer + #666666 dotted inner)
    var ringRx = isMobile ? Math.round(W * 0.415) : Math.round(W * 0.40);
    var ringRy = isMobile ? Math.round(H * 0.415) : Math.round(H * 0.37);
    var ringCy = Math.round(H * 0.465);
    drawEllipse(core, target, midX, ringCy, ringRx, ringRy, PAL.ASH_DARK);
    drawEllipse(core, target, midX, ringCy, ringRx - 4, ringRy - 4, PAL.ASH_MID, { dotted: true, dashOn: 1, dashOff: 3 });

    // 8 Cardinal Art Deco Compass Ticks on Meridian Ring
    for (var ti = 0; ti < 8; ti++) {
      var ang = (ti * Math.PI) / 4;
      var tx0 = Math.round(midX + Math.cos(ang) * (ringRx - 6));
      var ty0 = Math.round(ringCy + Math.sin(ang) * (ringRy - 6));
      var tx1 = Math.round(midX + Math.cos(ang) * (ringRx + 6));
      var ty1 = Math.round(ringCy + Math.sin(ang) * (ringRy + 6));
      if (pointInBox(tx0, ty0, geom.eyeNoStompBBox, 4)) continue;
      drawLine(core, target, tx0, ty0, tx1, ty1, PAL.ASH_MID);
    }

    // 6. Carve clean #000000 Obsidian Moat for Eye + Top-Clamped Altar Plaque
    p.rect(geom.eyeNoStompBBox.x, geom.eyeNoStompBBox.y, geom.eyeNoStompBBox.w, geom.eyeNoStompBBox.h, PAL.ABYSS);
    p.rect(geom.plaqueMoatBBox.x, geom.plaqueMoatBBox.y, geom.plaqueMoatBBox.w, geom.plaqueMoatBBox.h, PAL.ABYSS);

    return geom;
  }

  // ===========================================================================
  // 5. CRISP 1-BIT MONOLITH SEAT PLAQUES (5p DESKTOP & 12p MOBILE)
  // ===========================================================================
  function drawSpeakerChevron(p, x, y, dirY, color) {
    // Crisp 7x4 stepped Art Deco speaker chevron pointing toward seat
    var cx = Math.round(x);
    var cy = Math.round(y);
    p.px(cx, cy, color);
    p.rect(cx - 1, cy - dirY, 3, 1, color);
    p.rect(cx - 2, cy - dirY * 2, 2, 1, color);
    p.rect(cx + 1, cy - dirY * 2, 2, 1, color);
    p.px(cx - 3, cy - dirY * 3, color);
    p.px(cx + 3, cy - dirY * 3, color);
  }

  function drawGracePips(p, cx, y, grace, maxGrace, compact, allowCrimson) {
    var count = clamp(grace, 0, maxGrace);
    var pipW = compact ? 5 : 9;
    var pipH = compact ? 5 : 9;
    var gap = compact ? 2 : 4;
    var totalW = maxGrace * pipW + (maxGrace - 1) * gap;
    var startX = Math.round(cx - totalW / 2);
    var iy = Math.round(y);
    var isCritical = allowCrimson && count > 0 && count <= 2;
    var fillCol = isCritical ? PAL.ARTERIAL : PAL.STARK;
    var fillOpts = isCritical ? { lethal: true } : undefined;

    for (var i = 0; i < maxGrace; i++) {
      var pxX = startX + i * (pipW + gap);
      if (i < count) {
        // Sculpted stepped Art Deco square/chalice pip (notched corners on desktop)
        if (compact) {
          p.rect(pxX + 1, iy, pipW - 2, pipH, fillCol, fillOpts);
          p.rect(pxX, iy + 1, pipW, pipH - 2, fillCol, fillOpts);
        } else {
          p.rect(pxX + 1, iy, pipW - 2, pipH, fillCol, fillOpts);
          p.rect(pxX, iy + 1, pipW, pipH - 2, fillCol, fillOpts);
          // Crisp inner obsidian pinhole glint
          p.px(pxX + (pipW >> 1), iy + (pipH >> 1), PAL.ABYSS);
        }
      } else {
        // Hollow spent pip outline (#444444)
        p.rect(pxX, iy, pipW, 1, PAL.ASH_DARK);
        p.rect(pxX, iy + pipH - 1, pipW, 1, PAL.ASH_DARK);
        p.rect(pxX, iy, 1, pipH, PAL.ASH_DARK);
        p.rect(pxX + pipW - 1, iy, 1, pipH, PAL.ASH_DARK);
      }
    }

    // 5/5 Full Grace halo crown ticks
    if (count === maxGrace && maxGrace >= 5) {
      p.px(startX - 3, iy + (pipH >> 1), PAL.STARK);
      p.px(startX + totalW + 2, iy + (pipH >> 1), PAL.STARK);
    }
  }

  function drawSeatMonolith(core, target, p, seat, isMobile, allowCrimson) {
    var x = seat.bbox.x;
    var y = seat.bbox.y;
    var w = seat.bbox.w;
    var h = seat.bbox.h;
    var cx = seat.x;
    var compact = isMobile && w <= 56;
    var lethalAllowed = allowCrimson !== false;

    // 1. Pure #000000 Obsidian Moat around seat monolith (zero grid bleed)
    var moat = compact ? 3 : 5;
    p.rect(x - moat, y - moat, w + moat * 2, h + moat * 2, PAL.ABYSS);

    // 2. Seat Frame:
    //    - Dead/Claimed: 1px dotted #666666 (0% #FFFFFF active corners)
    //    - Low-Grace (<=2) warning: #C8102E outer stepped accent (if lethalAllowed)
    //    - Living: crisp 1-bit #FFFFFF stepped Art Deco monolith
    if (seat.claimed) {
      drawDottedBorder(core, target, x, y, w, h, PAL.ASH_MID);
    } else {
      var borderCol = (seat.lowGrace && lethalAllowed) ? PAL.ARTERIAL : PAL.STARK;
      var borderOpts = (seat.lowGrace && lethalAllowed) ? { lethal: true } : undefined;
      var notch = compact ? 2 : 3;
      // Stepped octagonal monolith frame
      p.rect(x + notch, y, w - notch * 2, 1, borderCol, borderOpts);
      p.rect(x + notch, y + h - 1, w - notch * 2, 1, borderCol, borderOpts);
      p.rect(x, y + notch, 1, h - notch * 2, borderCol, borderOpts);
      p.rect(x + w - 1, y + notch, 1, h - notch * 2, borderCol, borderOpts);
      for (var s = 1; s < notch; s++) {
        p.px(x + notch - s, y + s, borderCol, borderOpts);
        p.px(x + w - 1 - notch + s, y + s, borderCol, borderOpts);
        p.px(x + notch - s, y + h - 1 - s, borderCol, borderOpts);
        p.px(x + w - 1 - notch + s, y + h - 1 - s, borderCol, borderOpts);
      }

      // Inner architectural divider hairline
      var innerY = y + (compact ? 25 : 40);
      p.rect(x + 3, innerY, w - 6, 1, PAL.ASH_DARK);

      // Saint (RED) 3-stepped crown pediment vs Sinner (BLUE) recessed dark bar
      if (seat.team === "RED" || seat.team === "SAINT") {
        var crownW = compact ? 14 : 26;
        p.rect(cx - (crownW >> 1), y - 2, crownW, 1, borderCol, borderOpts);
        p.rect(cx - ((crownW - 6) >> 1), y - 3, Math.max(4, crownW - 6), 1, borderCol, borderOpts);
      } else {
        p.rect(x + 4, y + 2, w - 8, 1, PAL.ASH_MID);
      }
    }

    // 3. Seat Initials (Engraved 1-bit pixel font)
    var initColor = seat.claimed ? PAL.ASH_MID : PAL.STARK;
    var initY = y + (compact ? 8 : 11);
    drawText(core, target, seat.initials, cx, initY, initColor, {
      scale: compact ? 1 : 2,
      tracking: compact ? 1 : 2,
      alignCenter: true,
      useCompact3x5: compact
    });

    // 4. Low-Grace (<=2) Warning Indicator (Bible §1.2 #2: FADING mortal peril)
    if (seat.lowGrace && lethalAllowed) {
      var warnX = x + w - (compact ? 6 : 9);
      var warnY = y + (compact ? 5 : 7);
      // Stepped #C8102E diamond warning pip
      p.px(warnX, warnY - 2, PAL.ARTERIAL, { lethal: true });
      p.rect(warnX - 1, warnY - 1, 3, 3, PAL.ARTERIAL, { lethal: true });
      p.px(warnX, warnY + 2, PAL.ARTERIAL, { lethal: true });
      p.px(warnX - 2, warnY, PAL.ARTERIAL, { lethal: true });
      p.px(warnX + 2, warnY, PAL.ARTERIAL, { lethal: true });
      if (!compact) {
        drawText(core, target, "FADING", cx, y + 30, PAL.ARTERIAL, {
          scale: 1,
          tracking: 1,
          alignCenter: true,
          useCompact3x5: true,
          lethal: true
        });
      }
    } else if (!seat.claimed && !compact) {
      // Subtle team micro-rubric on desktop monolith
      var teamLabel = (seat.team === "RED" || seat.team === "SAINT") ? "SAINT" : "SINNER";
      drawText(core, target, teamLabel, cx, y + 30, PAL.ASH_LIGHT, {
        scale: 1,
        tracking: 1,
        alignCenter: true,
        useCompact3x5: true
      });
    }

    // 5. Grace Pips Rail (strictly living seats; dead seats show shrouded CLAIMED state)
    if (!seat.claimed) {
      var pipY = y + h - (compact ? 11 : 19);
      drawGracePips(p, cx, pipY, seat.grace, seat.maxGrace, compact, lethalAllowed);
    }

    // 6. Active-Speaker Chevron & Framing Ticks
    if (seat.speaking && !seat.claimed) {
      // Top centered stepped chevron pointing down into monolith
      drawSpeakerChevron(p, cx, y - (compact ? 4 : 6), 1, PAL.STARK);
      // Flanking horizontal speaker pulse bars
      p.rect(x - 4, y + (h >> 1) - 1, 2, 3, PAL.STARK);
      p.rect(x + w + 2, y + (h >> 1) - 1, 2, 3, PAL.STARK);
    }

    // 7. Dead / Shrouded Seat State:
    //    Bayer 4x4 62.5% (10/16) #000000 mourning shroud + 2px #C8102E diagonal verdict slash + CLAIMED
    if (seat.claimed) {
      for (var sy = y + 2; sy < y + h - 2; sy++) {
        for (var sx = x + 2; sx < x + w - 2; sx++) {
          if (bayer4Bit(sx, sy, 0.625)) {
            p.px(sx, sy, PAL.ABYSS);
          } else if (bayer4Bit(sx, sy, 0.25)) {
            p.px(sx, sy, PAL.ASH_DARK);
          }
        }
      }
      var slashColor = lethalAllowed ? PAL.ARTERIAL : PAL.ASH_MID;
      var slashOpts = lethalAllowed ? { thickness: 2, lethal: true } : { thickness: 2 };
      drawLine(core, target, x + 3, y + 3, x + w - 4, y + h - 4, slashColor, slashOpts);

      var stampText = compact ? "DEAD" : "CLAIMED";
      var stampY = y + h - (compact ? 11 : 15);
      // Small obsidian backing strip behind CLAIMED stamp for readability
      p.rect(x + 3, stampY - 2, w - 6, compact ? 9 : 11, PAL.ABYSS);
      drawText(core, target, stampText, cx, stampY, lethalAllowed ? PAL.ARTERIAL : PAL.ASH_MID, {
        scale: 1,
        tracking: 1,
        alignCenter: true,
        useCompact3x5: true,
        lethal: lethalAllowed
      });
    }
  }

  function renderSeats(core, target, state, geomOverride) {
    var s = state || {};
    var p = getPlotter(core, target);
    var geom = resolveGeometry(core, target, s, geomOverride);
    var isMobile = geom.mode === "mobile";
    var allowCrimson = s.allowCrimson !== false;
    var seats = resolveSeatLayout(core, target, s, geom);

    for (var i = 0; i < seats.length; i++) {
      drawSeatMonolith(core, target, p, seats[i], isMobile, allowCrimson);
    }
    return seats;
  }

  // ===========================================================================
  // 6. COMBINED STAGE RENDERER & PUBLIC EXPORT
  // ===========================================================================
  function renderStage(core, target, state, geomOverride) {
    var geom = renderBackdrop(core, target, state, geomOverride);
    var skipSeats = Boolean(state && (state.showSeats === false || state.renderSeats === false || state.externalSeats === true));
    var seats = skipSeats ? resolveSeatLayout(core, target, state, geom) : renderSeats(core, target, state, geom);

    var antiStompOk = true;
    for (var i = 0; i < seats.length; i++) {
      if (rectsIntersect(seats[i].bbox, geom.eyeNoStompBBox, 0) ||
          rectsIntersect(seats[i].bbox, geom.plaqueMoatBBox, 0)) {
        antiStompOk = false;
        break;
      }
    }

    return {
      geom: geom,
      seats: seats,
      safeZone: {
        eyeNoStompBBox: geom.eyeNoStompBBox,
        plaqueMoatBBox: geom.plaqueMoatBBox
      },
      antiStompOk: antiStompOk
    };
  }

  var OLMSeatStage = Object.freeze({
    VERSION: "2.0.0-wave5",
    PALETTE: PAL,
    getDefaultSeats: getDefaultSeats,
    resolveGeometry: resolveGeometry,
    resolveSeatLayout: resolveSeatLayout,
    renderBackdrop: renderBackdrop,
    renderSeats: renderSeats,
    renderStage: renderStage,
    render: renderStage
  });

  return OLMSeatStage;
});

    return module.exports;
  })();
  // =========================================================================
  // BUNDLED PART: _part_relics
  // =========================================================================
  var _part_relics = (function () {
    var module = { exports: {} };
    var exports = module.exports;
/* ============================================================================
 * ONE LAST MERCY — PHASE 2A: RELICS 1–6 RITUAL VFX RENDERERS
 * File: build/parts/rituals_relics.js
 * Export: window.OLMRitualsRelics (UMD/IIFE + CommonJS)
 *
 * Relics: CHALICE (PASSPORT), VENOM (POISON), TOLL (SHAKEDOWN),
 *         PURGE (MAGNET), OMEN (GEIGER), OATH (TERMS)
 *
 * Constitution & Invariants:
 *   - Pure 1-bit integer pixel & ordered Bayer-8x8/4x4 rendering (0 AA, 0 blur,
 *     0 gradients, 0 ctx.stroke/arc/bezierCurveTo, 0 globalAlpha < 1).
 *   - Locked palette: #000000, #FFFFFF, #444444, #666666, #888888, #C8102E.
 *     NEVER passes #555555 to Canvas2D DecoArt calls.
 *   - #C8102E quarantined strictly to VENOM and caster-only all-live OMEN.
 *   - Strict Anti-Stomp: all exterior VFX masked outside Eye Obsidian Moat;
 *     Altar Plaque returned as { title, subtitle, danger } for core.drawAltarPlaque
 *     strictly below the Eye's southern finial (y >= cy + (hh + 28) * k).
 *   - Strict Zero-Leak Privacy: OMEN fail-closed integer check
 *     (viewerSeat === casterSeat); PURGE hides ejected type from non-casters
 *     and NEVER displays bullet/chamber counts.
 * ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.OLMRitualsRelics = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (root) {
  'use strict';

  var ABYSS = '#000000';
  var STARK = '#FFFFFF';
  var ASH_DARK = '#444444';
  var ASH_MID = '#666666';
  var ASH_LIGHT = '#888888';
  var ARTERIAL = '#C8102E';

  var BAYER_4X4 = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ];

  var BAYER_8X8 = [
     0, 32,  8, 40,  2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44,  4, 36, 14, 46,  6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
     3, 35, 11, 43,  1, 33,  9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47,  7, 39, 13, 45,  5, 37,
    63, 31, 55, 23, 61, 29, 53, 21
  ];

  var DURATIONS = {
    CHALICE: 2100,
    VENOM: 2100,
    TOLL: 2200,
    PURGE: 1950,
    OMEN: 3000,
    OATH: 2050
  };

  var WIRE_TO_CANONICAL = {
    CHALICE: 'CHALICE', PASSPORT: 'CHALICE',
    VENOM: 'VENOM',     POISON: 'VENOM',
    TOLL: 'TOLL',       SHAKEDOWN: 'TOLL',
    PURGE: 'PURGE',     MAGNET: 'PURGE',
    OMEN: 'OMEN',       GEIGER: 'OMEN',
    OATH: 'OATH',       TERMS: 'OATH'
  };

  // ---------------------------------------------------------------------------
  // Deterministic Integer Math & Bayer Helpers
  // ---------------------------------------------------------------------------
  function clamp01(v) {
    return v <= 0 ? 0 : (v >= 1 ? 1 : v);
  }

  function seg(t, a, b) {
    if (t <= a) return 0;
    if (t >= b) return 1;
    return (t - a) / (b - a);
  }

  function lerp(a, b, u) {
    return a + (b - a) * u;
  }

  function lerpI(a, b, u) {
    return Math.round(a + (b - a) * u);
  }

  function easeOutCubic(u) {
    var inv = 1 - clamp01(u);
    return 1 - inv * inv * inv;
  }

  function hash2i(seed, idx) {
    var h = (Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((idx | 0) + 1, 0xc2b2ae35)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0;
    return (h & 0xffff) / 65536;
  }

  function bayer4Bit(x, y, density) {
    if (density <= 0) return 0;
    if (density >= 1) return 1;
    var ix = ((x | 0) & 3);
    var iy = ((y | 0) & 3);
    return density > (BAYER_4X4[(iy << 2) | ix] + 0.5) / 16 ? 1 : 0;
  }

  function bayer8Bit(x, y, density) {
    if (density <= 0) return 0;
    if (density >= 1) return 1;
    var ix = ((x | 0) & 7);
    var iy = ((y | 0) & 7);
    return density > (BAYER_8X8[(iy << 3) | ix] + 0.5) / 64 ? 1 : 0;
  }

  function getDecoArt(core) {
    if (core && core.DecoArt) return core.DecoArt;
    if (root && root.DecoArt) return root.DecoArt;
    return null;
  }

  // ---------------------------------------------------------------------------
  // Strict Integer 1-Bit Canvas Primitives (0 AA, 0 stroke/arc/bezier)
  // ---------------------------------------------------------------------------
  function fillRectI(ctx, x, y, w, h, color) {
    var ix = Math.round(x);
    var iy = Math.round(y);
    var iw = Math.round(w);
    var ih = Math.round(h);
    if (iw <= 0 || ih <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(ix, iy, iw, ih);
  }

  function pxI(ctx, x, y, color, maskFn) {
    var ix = Math.round(x);
    var iy = Math.round(y);
    if (maskFn && maskFn(ix, iy)) return;
    ctx.fillStyle = color;
    ctx.fillRect(ix, iy, 1, 1);
  }

  function hlineI(ctx, x0, x1, y, color, on, off, maskFn) {
    var iy = Math.round(y);
    var a = Math.round(Math.min(x0, x1));
    var b = Math.round(Math.max(x0, x1));
    ctx.fillStyle = color;
    if (!off && !maskFn) {
      ctx.fillRect(a, iy, b - a + 1, 1);
      return;
    }
    var period = (on || 1) + (off || 0);
    var runOn = on || 1;
    for (var x = a; x <= b; x++) {
      if (off && ((x - a) % period) >= runOn) continue;
      if (maskFn && maskFn(x, iy)) continue;
      ctx.fillRect(x, iy, 1, 1);
    }
  }

  function vlineI(ctx, x, y0, y1, color, on, off, maskFn) {
    var ix = Math.round(x);
    var a = Math.round(Math.min(y0, y1));
    var b = Math.round(Math.max(y0, y1));
    ctx.fillStyle = color;
    if (!off && !maskFn) {
      ctx.fillRect(ix, a, 1, b - a + 1);
      return;
    }
    var period = (on || 1) + (off || 0);
    var runOn = on || 1;
    for (var y = a; y <= b; y++) {
      if (off && ((y - a) % period) >= runOn) continue;
      if (maskFn && maskFn(ix, y)) continue;
      ctx.fillRect(ix, y, 1, 1);
    }
  }

  function lineBresenham(ctx, x0, y0, x1, y1, color, thickness, dotted, gap, maskFn) {
    var ix0 = Math.round(x0);
    var iy0 = Math.round(y0);
    var ix1 = Math.round(x1);
    var iy1 = Math.round(y1);
    var dx = Math.abs(ix1 - ix0);
    var dy = Math.abs(iy1 - iy0);
    var sx = ix0 < ix1 ? 1 : -1;
    var sy = iy0 < iy1 ? 1 : -1;
    var err = dx - dy;
    var t = Math.max(1, Math.round(thickness || 1));
    var half = t >> 1;
    var step = 0;
    var period = 1 + (gap || 2);
    ctx.fillStyle = color;
    while (true) {
      if (!dotted || (step % period) === 0) {
        if (!maskFn || !maskFn(ix0, iy0)) {
          ctx.fillRect(ix0 - half, iy0 - half, t, t);
        }
      }
      if (ix0 === ix1 && iy0 === iy1) break;
      var e2 = err << 1;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx) { err += dx; iy0 += sy; }
      step++;
      if (step > 4096) break;
    }
  }

  function drawDiamond(ctx, cx, cy, r, color, filled, maskFn) {
    var icx = Math.round(cx);
    var icy = Math.round(cy);
    var ir = Math.round(r);
    if (ir < 0) return;
    ctx.fillStyle = color;
    if (filled) {
      for (var dy = -ir; dy <= ir; dy++) {
        var span = ir - Math.abs(dy);
        if (!maskFn) {
          ctx.fillRect(icx - span, icy + dy, (span << 1) + 1, 1);
        } else {
          for (var dx = -span; dx <= span; dx++) {
            if (!maskFn(icx + dx, icy + dy)) ctx.fillRect(icx + dx, icy + dy, 1, 1);
          }
        }
      }
    } else {
      for (var dy2 = -ir; dy2 <= ir; dy2++) {
        var s = ir - Math.abs(dy2);
        if (!maskFn || !maskFn(icx - s, icy + dy2)) ctx.fillRect(icx - s, icy + dy2, 1, 1);
        if (s > 0 && (!maskFn || !maskFn(icx + s, icy + dy2))) ctx.fillRect(icx + s, icy + dy2, 1, 1);
      }
    }
  }

  function drawCrossMote(ctx, cx, cy, size, hollowDiamond, color, maskFn) {
    var ix = Math.round(cx);
    var iy = Math.round(cy);
    if (size <= 1) {
      pxI(ctx, ix, iy, color, maskFn);
      return;
    }
    if (hollowDiamond) {
      drawDiamond(ctx, ix, iy, size >> 1, color, false, maskFn);
    } else {
      var arm = size >> 1;
      hlineI(ctx, ix - arm, ix + arm, iy, color, 1, 0, maskFn);
      vlineI(ctx, ix, iy - arm, iy + arm, color, 1, 0, maskFn);
    }
  }

  function getOctagonVerts(cx, cy, r, rotated225) {
    // Two discrete integer-snapped vertex tables: 0deg flat-top vs 22.5deg point-top
    var verts = [];
    var baseAngle = rotated225 ? (Math.PI / 8) : 0;
    for (var i = 0; i < 8; i++) {
      var a = baseAngle + i * (Math.PI / 4);
      verts.push({
        x: Math.round(cx + Math.cos(a) * r),
        y: Math.round(cy + Math.sin(a) * r)
      });
    }
    return verts;
  }

  function drawOctagon(ctx, cx, cy, r, rotated225, color, thickness, dotted, gap, maskFn) {
    var verts = getOctagonVerts(cx, cy, r, rotated225);
    for (var i = 0; i < 8; i++) {
      var a = verts[i];
      var b = verts[(i + 1) & 7];
      lineBresenham(ctx, a.x, a.y, b.x, b.y, color, thickness, dotted, gap, maskFn);
    }
  }

  function drawCornerBracket9x9(ctx, x, y, flipX, flipY, color, maskFn) {
    // 9x9 stepped Art Deco ziggurat corner bracket (pure integer pixels)
    var pts = [
      [0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],
      [0,1],[0,2],[0,3],[0,4],[0,5],[0,6],[0,7],[0,8],
      [2,2],[3,2],[4,2],[5,2],[2,3],[2,4],[2,5],
      [4,4]
    ];
    ctx.fillStyle = color;
    for (var i = 0; i < pts.length; i++) {
      var px = x + (flipX ? -pts[i][0] : pts[i][0]);
      var py = y + (flipY ? -pts[i][1] : pts[i][1]);
      if (!maskFn || !maskFn(px, py)) ctx.fillRect(px, py, 1, 1);
    }
  }

  function drawPixelPadlock(ctx, x, y, color) {
    // 9x11 1-bit Art Deco padlock sigil
    var ix = Math.round(x);
    var iy = Math.round(y);
    fillRectI(ctx, ix - 1, iy - 1, 11, 13, ABYSS);
    // Shackle
    hlineI(ctx, ix + 2, ix + 6, iy, color, 1, 0);
    vlineI(ctx, ix + 2, iy + 1, iy + 4, color, 1, 0);
    vlineI(ctx, ix + 6, iy + 1, iy + 4, color, 1, 0);
    // Body
    fillRectI(ctx, ix, iy + 4, 9, 7, color);
    // Keyhole cutout
    fillRectI(ctx, ix + 4, iy + 6, 1, 3, ABYSS);
    fillRectI(ctx, ix + 3, iy + 6, 3, 1, ABYSS);
  }

  // Offscreen scratch canvas for DecoArt.Board.drawStatusMark (avoids B4/PC-01 bug)
  var _statusScratch = null;
  function drawStatusMarkCentered(core, ctx, cx, cy, kind, scale) {
    var s = Math.max(1, Math.round(scale || 2));
    var deco = getDecoArt(core);
    if (deco && deco.Board && typeof deco.Board.drawStatusMark === 'function' && typeof document !== 'undefined') {
      if (!_statusScratch) _statusScratch = document.createElement('canvas');
      var res = deco.Board.drawStatusMark(_statusScratch, kind, { scale: s });
      var w = (res && res.width) || (11 * s);
      var h = (res && res.height) || (11 * s);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(_statusScratch, Math.round(cx - (w >> 1)), Math.round(cy - (h >> 1)));
      return;
    }
    // Pure 1-bit pixel fallback (works identically in headless Node or Canvas)
    var ix = Math.round(cx);
    var iy = Math.round(cy);
    var half = 5 * s;
    fillRectI(ctx, ix - half - s, iy - half - s, (half + s) * 2 + s, (half + s) * 2 + s, ABYSS);
    if (kind === 'BLEEDING') {
      // Crimson blood drop with 1-unit white glint
      var dropRows = [
        [0, 0], [-1, 1], [-1, 1], [-2, 2], [-3, 3], [-3, 3], [-3, 3], [-2, 2], [-1, 1]
      ];
      for (var r = 0; r < dropRows.length; r++) {
        fillRectI(ctx, ix + dropRows[r][0] * s, iy - 4 * s + r * s, (dropRows[r][1] - dropRows[r][0] + 1) * s, s, ARTERIAL);
      }
      fillRectI(ctx, ix - s, iy + s, s, s, STARK);
    } else if (kind === 'TAXED') {
      // Barred coin
      drawOctagon(ctx, ix, iy, 4 * s, false, STARK, s, false, 0);
      lineBresenham(ctx, ix - 3 * s, iy + 3 * s, ix + 3 * s, iy - 3 * s, STARK, s, false, 0);
      vlineI(ctx, ix, iy - 3 * s, iy + 3 * s, STARK, 1, 0);
    } else {
      // PROTECTED / SWORN shield
      hlineI(ctx, ix - 4 * s, ix + 4 * s, iy - 4 * s, STARK, 1, 0);
      vlineI(ctx, ix - 4 * s, iy - 4 * s, iy, STARK, 1, 0);
      vlineI(ctx, ix + 4 * s, iy - 4 * s, iy, STARK, 1, 0);
      lineBresenham(ctx, ix - 4 * s, iy, ix, iy + 4 * s, STARK, s, false, 0);
      lineBresenham(ctx, ix + 4 * s, iy, ix, iy + 4 * s, STARK, s, false, 0);
      drawDiamond(ctx, ix, iy - s, Math.max(1, s), STARK, true);
    }
  }

  // ---------------------------------------------------------------------------
  // Unified Geometry & Anti-Stomp Moat Resolution
  // ---------------------------------------------------------------------------
  function resolveGeometry(core, ctx, state) {
    var W = (ctx && ctx.canvas && ctx.canvas.width) || (state && state.width) || 960;
    var H = (ctx && ctx.canvas && ctx.canvas.height) || (state && state.height) || 540;
    var geo = null;
    if (core && typeof core.getGeometry === 'function') {
      geo = core.getGeometry(state);
    } else if (state && state.eyeGeometry) {
      geo = state.eyeGeometry;
    }

    var preset = (geo && geo.preset) || (state && state.preset) || (W < 600 ? 'compact_12p' : 'sanctum_5p');
    var isCompact = preset === 'compact_12p';
    var k = (geo && geo.pixelScale) || (state && state.pixelScale) || 1;
    var hwBase = isCompact ? 44 : 60;
    var hhBase = isCompact ? 21 : 28;
    var riBase = isCompact ? 17 : 23;

    var cx = (geo && Number.isFinite(geo.cx)) ? geo.cx
      : ((state && Number.isFinite(state.eyeCenterX)) ? state.eyeCenterX : ((W - 1) >> 1));
    var cy = (geo && Number.isFinite(geo.cy)) ? geo.cy
      : ((state && Number.isFinite(state.eyeCenterY)) ? state.eyeCenterY : Math.round(H * 0.44));

    var hw = (geo && geo.hw) || (hwBase * k);
    var hh = (geo && geo.hh) || (hhBase * k);
    var ri = (geo && geo.ri) || (riBase * k);
    var syBot = (geo && geo.syBot) || (cy + (hhBase + 23) * k);
    var yPlaque = (geo && geo.yPlaque) || (cy + (hhBase + 28) * k);
    var hPlaque = (geo && geo.hPlaque) || (23 * k);
    var moatPad = W >= 760 ? 12 : 8;
    var moatTop = Math.max(syBot + 2 * k, yPlaque - moatPad);

    var eyeNoStomp = (geo && geo.eyeNoStompBBox) || {
      x: cx - (hwBase + 19) * k,
      y: cy - (hhBase + 26) * k,
      w: 2 * (hwBase + 19) * k + 1,
      h: (2 * hhBase + 49) * k + 1
    };

    var plaqueMask = {
      x: cx - Math.min((W >> 1) - 8, 120 * k),
      y: moatTop,
      w: Math.min(W - 16, 240 * k),
      h: (yPlaque - moatTop) + hPlaque + moatPad
    };

    return {
      W: W, H: H, k: k, preset: preset,
      cx: cx, cy: cy, hw: hw, hh: hh, ri: ri,
      syBot: syBot, yPlaque: yPlaque, hPlaque: hPlaque,
      moatPad: moatPad, moatTop: moatTop,
      eyeNoStomp: eyeNoStomp,
      plaqueMask: plaqueMask
    };
  }

  function makeExclusionMask(geo, extraBox) {
    var e = geo.eyeNoStomp;
    var p = geo.plaqueMask;
    var ex1 = e.x, ex2 = e.x + e.w;
    var ey1 = e.y, ey2 = e.y + e.h;
    var px1 = p.x, px2 = p.x + p.w;
    var py1 = p.y, py2 = p.y + p.h;
    var bx1 = extraBox ? extraBox.x : 1;
    var bx2 = extraBox ? (extraBox.x + extraBox.w) : 0;
    var by1 = extraBox ? extraBox.y : 1;
    var by2 = extraBox ? (extraBox.y + extraBox.h) : 0;
    return function (x, y) {
      if (x >= ex1 && x <= ex2 && y >= ey1 && y <= ey2) return true;
      if (x >= px1 && x <= px2 && y >= py1 && y <= py2) return true;
      if (extraBox && x >= bx1 && x <= bx2 && y >= by1 && y <= by2) return true;
      return false;
    };
  }

  function toRelicCenterAnchor(a) {
    if (!a) return null;
    return {
      seatId: a.seatId,
      x: a.cx,
      y: a.cy,
      cx: a.cx,
      cy: a.cy,
      halfW: a.halfW,
      halfH: a.halfH,
      boxX: a.x,
      boxY: a.y,
      w: a.w,
      h: a.h,
      frameRect: a.frameRect,
      recoilBounds: a.recoilBounds
    };
  }

  function getSeatAnchor(core, state, seatId) {
    if (seatId === null || seatId === undefined) return null;
    if (core && typeof core.resolveAnchorById === 'function') {
      return toRelicCenterAnchor(core.resolveAnchorById(state && state.anchorsById, seatId));
    }
    if (core && typeof core.getSeatAnchor === 'function') {
      return toRelicCenterAnchor(core.getSeatAnchor(seatId));
    }
    return null;
  }

  function gazeToward(geo, ax, ay) {
    var dx = ax - geo.cx;
    var dy = ay - geo.cy;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    return {
      gx: Math.max(-1, Math.min(1, dx / len)),
      gy: Math.max(-1, Math.min(1, dy / len))
    };
  }

  function isAlmondInside(x, y, cx, cy, hw, hh) {
    var u = (x - cx) / hw;
    if (Math.abs(u) >= 0.98) return false;
    var arch = Math.pow(Math.max(0, 1 - u * u), 1.35) * hh;
    return Math.abs(y - cy) <= arch;
  }

  // ---------------------------------------------------------------------------
  // 1. CHALICE (PASSPORT) — Divine Cathedral Bayer-8x8 Pillar & Grace Ignition
  //    Duration: 2100ms · 0% Crimson · Fully Public
  // ---------------------------------------------------------------------------
  function renderChalice(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var p = payload || {};
    var geo = resolveGeometry(core, ctx, state);
    var casterSeat = Number.isInteger(p.casterSeat) ? p.casterSeat : (Number.isInteger(p.actor) ? p.actor : 0);
    var targetSeat = Number.isInteger(p.targetSeat) ? p.targetSeat : casterSeat;
    var anchor = getSeatAnchor(core, state, targetSeat);
    if (!anchor) {
      return {
        eyeMod: { state: 'watchful', open: 0.94, gazeX: 0, gazeY: 0, beam: false },
        plaque: { text: 'CHALICE', locked: false, lethal: false },
        missingAnchor: true
      };
    }
    var mask = makeExclusionMask(geo, null);
    var seed = (casterSeat * 31 + 17) | 0;

    // Eye Mod: upward tilt in Anticipation -> calm diamond-oculus 'judgment' (beam:false!) -> idle
    var eyeState = 'watchful';
    var gazeX = 0;
    var gazeY = 0;
    if (t < 0.20) {
      var uA = seg(t, 0.00, 0.20);
      eyeState = 'watchful';
      gazeY = -0.85 * easeOutCubic(uA);
    } else if (t < 0.80) {
      var uC = seg(t, 0.20, 0.40);
      var g = gazeToward(geo, anchor.x, anchor.y);
      eyeState = 'judgment';
      gazeX = g.gx * uC;
      gazeY = lerp(-0.60, Math.max(0.25, g.gy), uC);
    } else {
      var uS = seg(t, 0.80, 1.00);
      eyeState = uS > 0.55 ? 'idle' : 'judgment';
      gazeY = lerp(0.25, 0, uS);
    }

    // Stage 1: Upper Sunburst + Stepped Ziggurat Halo Ticks above North Finial
    if (t < 0.85) {
      var sunReach = t < 0.20 ? lerpI(12, 34 * geo.k, seg(t, 0.00, 0.20))
        : (t < 0.80 ? 34 * geo.k : lerpI(34 * geo.k, 0, seg(t, 0.80, 0.85)));
      var northY = geo.eyeNoStomp.y - 3 * geo.k;
      if (sunReach > 4) {
        var raySlopes = [[-2, -1], [-1, -1], [-1, -2], [0, -1], [1, -2], [1, -1], [2, -1]];
        for (var r = 0; r < raySlopes.length; r++) {
          var sx = raySlopes[r][0];
          var sy = raySlopes[r][1];
          var rLen = Math.sqrt(sx * sx + sy * sy);
          var x0 = geo.cx + Math.round((sx / rLen) * 6);
          var y0 = northY + Math.round((sy / rLen) * 4);
          var x1 = geo.cx + Math.round((sx / rLen) * sunReach);
          var y1 = northY + Math.round((sy / rLen) * sunReach);
          lineBresenham(ctx, x0, y0, x1, y1, (r & 1) === 0 ? STARK : ASH_LIGHT, 1, false, 0, mask);
        }
        // 3 stepped halo ticks above north finial
        var tickCol = t < 0.12 ? ASH_LIGHT : STARK;
        hlineI(ctx, geo.cx - 10 * geo.k, geo.cx + 10 * geo.k, northY - 4 * geo.k, tickCol, 1, 0, mask);
        hlineI(ctx, geo.cx - 6 * geo.k, geo.cx + 6 * geo.k, northY - 7 * geo.k, tickCol, 1, 0, mask);
        hlineI(ctx, geo.cx - 2 * geo.k, geo.cx + 2 * geo.k, northY - 10 * geo.k, tickCol, 1, 0, mask);
      }
    }

    // Stage 2–4: Fluted Bayer-8x8 Divine Cathedral Light Pillar (peak strictly <= 0.30)
    if (t >= 0.20) {
      var uChan = seg(t, 0.20, 0.55);
      var uImp = seg(t, 0.55, 0.80);
      var uSet = seg(t, 0.80, 1.00);

      var beamTopY = 6;
      var beamTargetBotY = Math.min(geo.H - 12, anchor.y + anchor.halfH + 8);
      var beamH = Math.round((beamTargetBotY - beamTopY) * (t < 0.55 ? easeOutCubic(uChan) : 1));
      var shrink = t >= 0.80 ? lerp(1.0, 0.45, uSet) : 1.0;
      var wTop = Math.max(8, Math.round((anchor.halfW * 0.42) * shrink));
      var wBot = Math.max(14, Math.round((anchor.halfW + 18) * shrink));

      // Clamped luxury peak <= 0.30 (Wave 3 craft fix)
      var peak = 0;
      if (t < 0.55) {
        peak = lerp(0.12, 0.28, uChan);
      } else if (t < 0.80) {
        peak = lerp(0.28, 0.30, Math.sin(uImp * Math.PI));
      } else {
        peak = uSet < 0.33 ? 0.20 : (uSet < 0.66 ? 0.10 : 0.00);
      }

      if (peak > 0 && beamH > 6) {
        // Contoured octagonal steppedMask around target reliquary (zero face-stomp)
        var mHalfW = anchor.halfW + 6;
        var mHalfH = anchor.halfH + 6;
        var chamfer = 10;
        var dotSize = 2;
        var flutes = 4;

        ctx.fillStyle = STARK;
        for (var y = beamTopY; y < beamTopY + beamH; y += dotSize) {
          var fy = (y - beamTopY) / Math.max(1, beamTargetBotY - beamTopY);
          var halfSpan = Math.round(lerp(wTop, wBot, fy));
          var xStart = anchor.x - halfSpan;
          var xEnd = anchor.x + halfSpan;
          var decay = 1 - 0.30 * fy;

          for (var x = xStart; x <= xEnd; x += dotSize) {
            if (mask(x, y)) continue;
            // Stepped octagonal portrait exclusion moat around target seat
            var adx = Math.abs(x - anchor.x);
            var ady = Math.abs(y - anchor.y);
            if (adx <= mHalfW && ady <= mHalfH && (adx + ady <= mHalfW + mHalfH - chamfer)) {
              continue;
            }
            // Exclude non-target bystander seats strictly via anchorsById (zero Array/hardcoded 40/52)
            var hitOtherSeat = false;
            var byMap = state && state.anchorsById;
            if (byMap && typeof byMap === 'object' && !Array.isArray(byMap)) {
              var targetKey = String(targetSeat);
              var byKeys = Object.keys(byMap);
              for (var siC = 0; siC < byKeys.length; siC++) {
                var bKey = byKeys[siC];
                if (bKey === targetKey) continue;
                var bRaw = byMap[bKey];
                var bBox = bRaw && (bRaw.recoilBounds || bRaw.frameRect || bRaw.flashRect);
                if (!bBox || !Number.isFinite(bBox.x) || !Number.isFinite(bBox.y)) continue;
                if (x >= bBox.x - 6 && x <= bBox.x + bBox.w + 6 && y >= bBox.y - 6 && y <= bBox.y + bBox.h + 6) {
                  hitOtherSeat = true;
                  break;
                }
              }
            }
            if (hitOtherSeat) continue;
            var nx = halfSpan > 0 ? (x - anchor.x) / halfSpan : 0;
            var fluteWave = 0.55 + 0.45 * Math.cos(nx * Math.PI * flutes);
            var edgeFalloff = 1 - Math.abs(nx) * 0.45;
            var intensity = peak * decay * fluteWave * edgeFalloff;
            if (bayer8Bit(x / dotSize, y / dotSize, intensity)) {
              ctx.fillRect(x, y, dotSize, dotSize);
            }
          }
        }

        // Crisp 1px Bresenham boundary rays + #444444 outer echo (GUTTER_MIN = 2px)
        var rayCol = t >= 0.80 ? ASH_MID : STARK;
        lineBresenham(ctx, anchor.x - wTop, beamTopY, anchor.x - wBot, beamTopY + beamH, rayCol, 1, false, 0, mask);
        lineBresenham(ctx, anchor.x + wTop, beamTopY, anchor.x + wBot, beamTopY + beamH, rayCol, 1, false, 0, mask);
        if (t < 0.85) {
          lineBresenham(ctx, anchor.x - wTop - 3, beamTopY, anchor.x - wBot - 3, beamTopY + beamH, ASH_DARK, 1, false, 0, mask);
          lineBresenham(ctx, anchor.x + wTop + 3, beamTopY, anchor.x + wBot + 3, beamTopY + beamH, ASH_DARK, 1, false, 0, mask);
        }
      }
    }

    // Stage 3–4: Stepped Plinth Flash, 6 Choreographed Outer-Lane Motes, Grace Ignition Halo
    if (t >= 0.55) {
      var uI = seg(t, 0.55, 0.80);
      var uS2 = seg(t, 0.80, 1.00);
      var plinthY = Math.min(geo.H - 10, anchor.y + anchor.halfH + 6);

      // 2px #FFFFFF stepped plinth bar ignition (0.55–0.65 -> 1px -> vanish)
      if (t < 0.88) {
        var barH = t < 0.64 ? 2 : 1;
        var barW = Math.round((anchor.halfW + 14) * (t < 0.80 ? 1 : (1 - uS2)));
        fillRectI(ctx, anchor.x - barW, plinthY, barW * 2, barH, t < 0.78 ? STARK : ASH_LIGHT);
      }

      // 6 choreographed rising cross-diamond motes strictly in outer flute lanes
      var moteLife = seg(t, 0.55, 0.96);
      if (moteLife < 1) {
        for (var m = 0; m < 6; m++) {
          var side = (m & 1) === 0 ? -1 : 1;
          var laneOffset = anchor.halfW + 10 + (m >> 1) * 5;
          var mx = anchor.x + side * laneOffset;
          var speed = 28 + Math.round(hash2i(seed, m) * 26);
          var stagger = (m >> 1) * 0.10;
          var localT = clamp01((moteLife - stagger) / (1 - stagger));
          if (localT <= 0) continue;
          var my = Math.round(anchor.y + anchor.halfH - localT * speed);
          var mSize = t < 0.80 ? ((m & 1) === 0 ? 5 : 3) : (uS2 < 0.5 ? 3 : 1);
          var mCol = (m % 3 === 0 || t >= 0.84) ? ASH_LIGHT : STARK;
          drawCrossMote(ctx, mx, my, mSize, (m & 1) === 0, mCol, mask);
        }
      }

      // Pointed Cathedral-Arch Aureole + Twin Fluted Light Rails (Wave 7 C2 distinct silhouette)
      if (t < 0.90) {
        var kC = geo.k || 1;
        var aHalfW = anchor.halfW + 9 * kC;
        var aBaseY = anchor.y + anchor.halfH + 4 * kC;
        var aShoulderY = anchor.y - anchor.halfH - 2 * kC;
        var aApexY = Math.max(8, aShoulderY - 14 * kC);
        var haloCol = t < 0.78 ? STARK : ASH_LIGHT;
        // Twin flanking vertical light rails
        vlineI(ctx, anchor.x - aHalfW, aShoulderY, aBaseY, haloCol, 1, t >= 0.76 ? 2 : 0, mask);
        vlineI(ctx, anchor.x + aHalfW, aShoulderY, aBaseY, haloCol, 1, t >= 0.76 ? 2 : 0, mask);
        vlineI(ctx, anchor.x - aHalfW - 3 * kC, aShoulderY + 4, aBaseY - 4, ASH_DARK, 1, 0, mask);
        vlineI(ctx, anchor.x + aHalfW + 3 * kC, aShoulderY + 4, aBaseY - 4, ASH_DARK, 1, 0, mask);
        // Pointed Gothic-Deco ogive arch crowning the healed seat
        lineBresenham(ctx, anchor.x - aHalfW, aShoulderY, anchor.x, aApexY, haloCol, kC, t >= 0.76, 2, mask);
        lineBresenham(ctx, anchor.x + aHalfW, aShoulderY, anchor.x, aApexY, haloCol, kC, t >= 0.76, 2, mask);
        drawDiamond(ctx, anchor.x, aApexY - 2 * kC, Math.max(2, 2 * kC), STARK, true, mask);
      }
    }

    var plaque = (t >= 0.22 && t <= 0.94) ? {
      title: 'CHALICE · GRACE RESTORED',
      subtitle: (p.newGrace >= 5) ? 'FULL GRACE' : '+1 GRACE',
      danger: false,
      iconIdx: 4
    } : null;

    return {
      eyeMod: { state: eyeState, gazeX: gazeX, gazeY: gazeY, beam: false },
      plaque: plaque
    };
  }

  // ---------------------------------------------------------------------------
  // 2. VENOM (POISON) — Arterial #C8102E Iris Veins & Dripping Crimson Arcs
  //    Duration: 2100ms · #C8102E Permitted ({ lethal: true }) · Public
  // ---------------------------------------------------------------------------
  function renderVenom(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var p = payload || {};
    var geo = resolveGeometry(core, ctx, state);
    var casterSeat = Number.isInteger(p.casterSeat) ? p.casterSeat : (Number.isInteger(p.actor) ? p.actor : 0);
    var isBleeding = p.mode === 'bleeding' || p.tick === true;
    var destSeat = isBleeding && Number.isInteger(p.targetSeat) ? p.targetSeat : casterSeat;
    var anchor = getSeatAnchor(core, state, destSeat);
    if (!anchor) {
      return {
        eyeMod: { state: 'live', open: 0.96, gazeX: 0, gazeY: 0, crimson: true },
        plaque: { text: isBleeding ? 'VENOM · BLEED' : 'VENOM ARMED', locked: false, lethal: true },
        missingAnchor: true
      };
    }
    var g = gazeToward(geo, anchor.x, anchor.y);
    var mask = makeExclusionMask(geo, null);
    var seed = (casterSeat * 53 + 29) | 0;

    var eyeState = t < 0.85 ? 'live' : 'watchful';

    // Post-Eye overlay: 8 arterial #C8102E iris veins clipped strictly inside almond sclera (r > ri)
    var postEye = function (ctx2) {
      if (t > 0.90) return;
      var growth = t < 0.20 ? seg(t, 0.00, 0.20) : (t < 0.80 ? 1 : 1 - seg(t, 0.80, 0.90));
      if (growth <= 0) return;
      var veinDirs = [
        [-2, -1], [-1, -1], [1, -1], [2, -1],
        [-2,  1], [-1,  1], [1,  1], [2,  1]
      ];
      ctx2.fillStyle = ARTERIAL;
      for (var v = 0; v < veinDirs.length; v++) {
        var dx0 = veinDirs[v][0];
        var dy0 = veinDirs[v][1];
        var len = Math.sqrt(dx0 * dx0 + dy0 * dy0);
        var ux = dx0 / len;
        var uy = dy0 / len;
        var rStart = geo.ri + 2;
        var rMax = geo.hw - 3;
        var rEnd = rStart + (rMax - rStart) * growth;
        var steps = Math.max(4, Math.round(rEnd - rStart));
        for (var s = 0; s <= steps; s++) {
          var rad = rStart + s;
          var jag = ((s >> 2) & 1) ? ((v & 1) ? 1 : -1) : 0;
          var vx = Math.round(geo.cx + ux * rad + (-uy) * jag);
          var vy = Math.round(geo.cy + uy * rad + ux * jag);
          if (isAlmondInside(vx, vy, geo.cx, geo.cy, geo.hw - 1, geo.hh - 1)) {
            ctx2.fillRect(vx, vy, 1, 1);
          }
        }
      }
    };
    if (core && core.eyeDrawn) postEye(ctx);

    // Stage 1: Exterior cardinal crimson warning ticks
    if (t < 0.82) {
      var tickLen = t < 0.20 ? lerpI(3, 10 * geo.k, seg(t, 0.00, 0.20)) : 10 * geo.k;
      hlineI(ctx, geo.eyeNoStomp.x - tickLen - 2, geo.eyeNoStomp.x - 2, geo.cy, ARTERIAL, 1, 0);
      hlineI(ctx, geo.eyeNoStomp.x + geo.eyeNoStomp.w + 2, geo.eyeNoStomp.x + geo.eyeNoStomp.w + tickLen + 2, geo.cy, ARTERIAL, 1, 0);
    }

    // Stage 2–4: Twin rational-slope stepped crimson venom arcs + 4 falling droplets
    if (t >= 0.20 && t < 0.94) {
      var uArc = t < 0.55 ? easeOutCubic(seg(t, 0.20, 0.55)) : 1;
      var dissolving = t >= 0.80;
      var retractStart = dissolving ? seg(t, 0.80, 0.94) : 0;

      for (var arcIdx = 0; arcIdx < 2; arcIdx++) {
        var sideSign = arcIdx === 0 ? -1 : 1;
        var startX = geo.cx + sideSign * (geo.hw + 21 * geo.k);
        var startY = geo.cy + (arcIdx === 0 ? -4 : 4);
        var endX = anchor.x;
        var endY = anchor.y;
        // 5-vertex rational-slope stepped arc (no bezierCurveTo!)
        var midX = Math.round(lerp(startX, endX, 0.5));
        var apexY = Math.min(startY, endY) - (26 + arcIdx * 10);
        var pts = [
          { x: startX, y: startY },
          { x: Math.round(lerp(startX, midX, 0.5)), y: Math.round(lerp(startY, apexY, 0.7)) },
          { x: midX, y: apexY },
          { x: Math.round(lerp(midX, endX, 0.55)), y: Math.round(lerp(apexY, endY, 0.45)) },
          { x: endX, y: endY }
        ];

        var segCount = pts.length - 1;
        var tipX = startX, tipY = startY;
        for (var si = 0; si < segCount; si++) {
          var s0 = si / segCount;
          var s1 = (si + 1) / segCount;
          if (uArc <= s0) break;
          if (retractStart >= s1) continue;
          var localStart = Math.max(0, (retractStart - s0) / (s1 - s0));
          var localEnd = Math.min(1, (uArc - s0) / (s1 - s0));
          var ax0 = lerpI(pts[si].x, pts[si + 1].x, localStart);
          var ay0 = lerpI(pts[si].y, pts[si + 1].y, localStart);
          var ax1 = lerpI(pts[si].x, pts[si + 1].x, localEnd);
          var ay1 = lerpI(pts[si].y, pts[si + 1].y, localEnd);
          lineBresenham(ctx, ax0, ay0, ax1, ay1, ARTERIAL, dissolving ? 1 : 2, dissolving, 2, mask);
          tipX = ax1;
          tipY = ay1;
        }
        // 1px #FFFFFF specular lead pixel at advancing tip
        if (!dissolving && uArc > 0.05 && uArc < 0.98) {
          pxI(ctx, tipX, tipY, STARK, mask);
        }

        // Crisp 1px #FFFFFF fang glint at stepped venom arc apex (Wave 7 Tier 2)
        if (!dissolving && uArc > 0.45 && !mask(pts[2].x, pts[2].y)) {
          fillRectI(ctx, pts[2].x, pts[2].y, geo.k, geo.k, STARK);
        }

        // 2 falling venom droplets per arc (scaled by geo.k for desktop parity)
        if (!dissolving && uArc > 0.35) {
          var dk = geo.k || 1;
          for (var d = 0; d < 2; d++) {
            var anchorPt = pts[1 + d];
            var dropT = clamp01((t - 0.28 - d * 0.12 - arcIdx * 0.05) / 0.42);
            if (dropT <= 0 || dropT >= 1) continue;
            var fallPx = Math.floor((dropT * dropT * 22 * dk) / 2) * 2;
            var dx = anchorPt.x;
            var dy = anchorPt.y + 4 * dk + fallPx;
            if (!mask(dx, dy)) {
              fillRectI(ctx, dx, dy, dk, dk, ARTERIAL);
              fillRectI(ctx, dx - dk, dy + dk, 3 * dk, 3 * dk, ARTERIAL);
              fillRectI(ctx, dx, dy + 4 * dk, dk, dk, ARTERIAL);
              fillRectI(ctx, dx - dk, dy + dk, dk, dk, STARK);
            }
          }
        }
      }
    }

    // Stage 3–4: 45deg Diamond-Clipped Bayer-8x8 Crimson Burst + Pulsing BLEEDING Seal
    if (t >= 0.55 && t < 0.95) {
      var uSet2 = seg(t, 0.80, 0.95);
      var pulse1 = (t >= 0.58 && t <= 0.65) ? 1 : 0;
      var pulse2 = (t >= 0.70 && t <= 0.77) ? 1 : 0;
      var isPulse = pulse1 || pulse2;
      var diamondR = (22 + (isPulse ? 4 : 0)) * (geo.k || 1);
      var density = t < 0.80 ? (isPulse ? 0.28 : 0.20) : (uSet2 < 0.5 ? 0.12 : 0);

      // Diamond-clipped Bayer-8x8 burst with 2px obsidian inner cutout
      if (density > 0) {
        ctx.fillStyle = ARTERIAL;
        for (var dyB = -diamondR; dyB <= diamondR; dyB++) {
          var span = diamondR - Math.abs(dyB);
          for (var dxB = -span; dxB <= span; dxB++) {
            var manhattan = Math.abs(dxB) + Math.abs(dyB);
            if (manhattan <= 13) continue; // inner obsidian cutout around status mark
            var px = anchor.x + dxB;
            var py = anchor.y + dyB;
            if (mask(px, py)) continue;
            var fall = 1 - (manhattan - 13) / Math.max(1, diamondR - 13);
            if (bayer8Bit(px, py, density * fall)) {
              ctx.fillRect(px, py, 1, 1);
            }
          }
        }
      }

      // Stepped diamond frame + pulsing white inner ring
      drawDiamond(ctx, anchor.x, anchor.y, diamondR, ARTERIAL, false, mask);
      if (isPulse) {
        drawDiamond(ctx, anchor.x, anchor.y, diamondR - 3, STARK, false, mask);
      }

      // Centered BLEEDING status mark (B4/PC-01 safe!)
      drawStatusMarkCentered(core, ctx, anchor.x, anchor.y, 'BLEEDING', Math.min(3, 1 + (geo.k || 1)));
    }

    var plaque = (t >= 0.22 && t <= 0.94) ? {
      title: isBleeding ? 'VENOM · BLEEDING' : 'VENOM ARMED',
      subtitle: isBleeding ? '-1 GRACE' : 'NEXT LIVE HIT BLEEDS',
      danger: true,
      iconIdx: 11
    } : null;

    return {
      eyeMod: { state: eyeState, gazeX: g.gx, gazeY: g.gy, beam: false },
      plaque: plaque,
      postEye: postEye
    };
  }

  // ---------------------------------------------------------------------------
  // 3. TOLL (SHAKEDOWN) — Stepped Iron Scales, Prison Bars & TAXED Lock
  //    Duration: 2200ms · 0% Crimson · Fully Public
  // ---------------------------------------------------------------------------
  function renderToll(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var p = payload || {};
    var geo = resolveGeometry(core, ctx, state);
    var targetSeat = Number.isInteger(p.targetSeat) ? p.targetSeat : (Number.isInteger(p.target) ? p.target : 1);
    var anchor = getSeatAnchor(core, state, targetSeat);
    if (!anchor) {
      return {
        eyeMod: { state: 'watchful', open: 0.92, gazeX: 0, gazeY: 0 },
        plaque: { text: 'TOLL', locked: false, lethal: false },
        missingAnchor: true
      };
    }
    var g = gazeToward(geo, anchor.x, anchor.y);
    var mask = makeExclusionMask(geo, null);

    var eyeState = t < 0.85 ? 'watchful' : 'idle';

    // Post-Eye judicial glare: 2px #FFFFFF + 2px #000000 lowered brow lintel (Wave 3 B2)
    var postEye = function (ctx2) {
      if (t > 0.88) return;
      var browHalf = Math.round(geo.hw * 0.78);
      var browY = geo.cy - geo.hh - 2;
      fillRectI(ctx2, geo.cx - browHalf, browY, browHalf * 2, 2, STARK);
      fillRectI(ctx2, geo.cx - browHalf, browY + 2, browHalf * 2, 2, ABYSS);
    };
    if (core && core.eyeDrawn) postEye(ctx);

    var pedTopY = anchor.y < 80 ? Math.min(geo.H - 28, anchor.y + anchor.halfH + 14) : Math.max(14, anchor.y - anchor.halfH - 26);
    var scaleW = Math.max(36, anchor.halfW * 2 - 4);
    var scaleHalf = scaleW >> 1;

    // Stage 1–4: Vertical Stepped Architectural Plumb-Shaft from top rail (replaces laser tether!)
    if (t >= 0.14 && t < 0.90) {
      var shaftEndY = t < 0.30 ? lerpI(6, pedTopY, seg(t, 0.14, 0.30)) : pedTopY;
      var shaftCol = t >= 0.80 ? ASH_MID : STARK;
      vlineI(ctx, anchor.x - 1, 6, shaftEndY, ASH_DARK, 1, 0, mask);
      vlineI(ctx, anchor.x, 6, shaftEndY, shaftCol, 1, 0, mask);
      vlineI(ctx, anchor.x + 1, 6, shaftEndY, ASH_DARK, 1, 0, mask);
      for (var sy = 16; sy < shaftEndY - 6; sy += 18) {
        drawDiamond(ctx, anchor.x, sy, 2, shaftCol, false, mask);
      }
    }

    // Stage 1–4: Stepped Iron Scales Pediment above target
    if (t < 0.92) {
      var pedRetract = t >= 0.80 ? Math.round(seg(t, 0.80, 0.92) * 18) : 0;
      var py = pedTopY - pedRetract;
      // 2-tier stepped ziggurat pediment
      fillRectI(ctx, anchor.x - 22, py + 4, 45, 2, STARK);
      fillRectI(ctx, anchor.x - 14, py + 1, 29, 2, STARK);
      fillRectI(ctx, anchor.x - 4, py - 2, 9, 2, STARK);

      // Tilting iron crossbeam (rational slopes [4,-1] <-> [4,1], locking level at 0.20)
      var tiltPx = 0;
      if (t < 0.20) {
        var uT = seg(t, 0.00, 0.20);
        tiltPx = Math.round(Math.sin(uT * Math.PI * 2) * (1 - uT) * 6);
      }
      var beamY = py + 10;
      lineBresenham(ctx, anchor.x - scaleHalf, beamY - tiltPx, anchor.x + scaleHalf, beamY + tiltPx, STARK, 2, false, 0, mask);
      // Hanging stepped pan chains (dotted #888888) + iron pans
      var lx = anchor.x - scaleHalf;
      var ly = beamY - tiltPx;
      var rx = anchor.x + scaleHalf;
      var ry = beamY + tiltPx;
      vlineI(ctx, lx, ly + 2, ly + 10, ASH_LIGHT, 1, 2, mask);
      vlineI(ctx, rx, ry + 2, ry + 10, ASH_LIGHT, 1, 2, mask);
      fillRectI(ctx, lx - 6, ly + 10, 13, 2, STARK);
      fillRectI(ctx, rx - 6, ry + 10, 13, 2, STARK);
    }

    // Stage 2–4: Cathedral Prison Bars Slam (5 vertical fluted iron bars + 8px lozenge lintels)
    if (t >= 0.20 && t < 0.94) {
      var uDrop = t < 0.55 ? easeOutCubic(seg(t, 0.20, 0.55)) : 1;
      // Slam bounce at Impact (0.55–0.62)
      var bounceY = 0;
      if (t >= 0.55 && t < 0.62) {
        bounceY = (t < 0.58) ? 2 : -1;
      }
      var partX = t >= 0.80 ? Math.round(easeOutCubic(seg(t, 0.80, 0.94)) * 22) : 0;
      var barTop = anchor.y - anchor.halfH - 8 + bounceY;
      var fullBarH = anchor.halfH * 2 + 16;
      var curBarH = Math.max(8, Math.round(fullBarH * uDrop));
      var barSpanW = anchor.halfW + 8;

      // Top & bottom 8px lozenge ironwork lintels (h >= 8 guaranteed)
      if (t < 0.88) {
        var lintelCol = t >= 0.80 ? ASH_MID : STARK;
        fillRectI(ctx, anchor.x - barSpanW, barTop - 8, barSpanW * 2, 8, ABYSS);
        hlineI(ctx, anchor.x - barSpanW, anchor.x + barSpanW, barTop - 8, lintelCol, 1, 0, mask);
        hlineI(ctx, anchor.x - barSpanW, anchor.x + barSpanW, barTop - 1, lintelCol, 1, 0, mask);
        for (var lx2 = anchor.x - barSpanW + 6; lx2 <= anchor.x + barSpanW - 6; lx2 += 12) {
          drawDiamond(ctx, lx2, barTop - 4, 2, lintelCol, false, mask);
        }
        if (uDrop >= 0.95) {
          var botY = barTop + curBarH;
          fillRectI(ctx, anchor.x - barSpanW, botY, barSpanW * 2, 8, ABYSS);
          hlineI(ctx, anchor.x - barSpanW, anchor.x + barSpanW, botY, lintelCol, 1, 0, mask);
          hlineI(ctx, anchor.x - barSpanW, anchor.x + barSpanW, botY + 7, lintelCol, 1, 0, mask);
          for (var lx3 = anchor.x - barSpanW + 6; lx3 <= anchor.x + barSpanW - 6; lx3 += 12) {
            drawDiamond(ctx, lx3, botY + 4, 2, lintelCol, false, mask);
          }
        }
      }

      // 18% Bayer-8x8 #444444 prison-cell recess behind bars (Wave 7 C4/Tier 1)
      var tk = geo.k || 1;
      if (t < 0.82) {
        ctx.fillStyle = ASH_DARK;
        for (var ryT = barTop; ryT < barTop + curBarH; ryT += tk) {
          for (var rxT = anchor.x - barSpanW + 2; rxT < anchor.x + barSpanW - 2; rxT += tk) {
            if (!mask(rxT, ryT) && bayer8Bit(rxT / tk, ryT / tk, 0.18)) {
              ctx.fillRect(rxT, ryT, tk, tk);
            }
          }
        }
      }

      // 5 vertical fluted prison bars scaled by geo.k (3*k wide: #FFFFFF | #444444 | #FFFFFF)
      var barSpacing = Math.max(10, Math.floor((barSpanW * 2 - 8) / 4));
      for (var bi = -2; bi <= 2; bi++) {
        var dir = bi < 0 ? -1 : (bi > 0 ? 1 : 0);
        var bx = anchor.x + bi * barSpacing + dir * partX;
        if (t >= 0.80 && bi === 0) continue;
        var bEdge = t >= 0.80 ? ASH_LIGHT : STARK;
        fillRectI(ctx, bx - tk, barTop, tk, curBarH, bEdge);
        fillRectI(ctx, bx, barTop, tk, curBarH, ASH_DARK);
        fillRectI(ctx, bx + tk, barTop, tk, curBarH, bEdge);
      }
    }

    // Stage 3: Stepped Rectangular Iron Shock Frames (Wave 7 C2 distinct silhouette)
    if (t >= 0.55 && t < 0.88) {
      var uRing = seg(t, 0.55, 0.88);
      var sk = geo.k || 1;
      for (var fi = 0; fi < 2; fi++) {
        var exp = Math.round((4 + uRing * 14 + fi * 8) * sk);
        var fx0 = anchor.x - anchor.halfW - exp;
        var fy0 = anchor.y - anchor.halfH - exp;
        var fw = (anchor.halfW + exp) * 2;
        var fh = (anchor.halfH + exp) * 2;
        var fCol = fi === 0 ? STARK : ASH_LIGHT;
        hlineI(ctx, fx0, fx0 + fw, fy0, fCol, 1, fi, mask);
        hlineI(ctx, fx0, fx0 + fw, fy0 + fh, fCol, 1, fi, mask);
        vlineI(ctx, fx0, fy0, fy0 + fh, fCol, 1, fi, mask);
        vlineI(ctx, fx0 + fw, fy0, fy0 + fh, fCol, 1, fi, mask);
      }

      if (t < 0.82) {
        drawStatusMarkCentered(core, ctx, anchor.x, anchor.y, 'TAXED', 2);
        drawPixelPadlock(ctx, anchor.x + 16, anchor.y - 6, STARK);
      }
    }

    var plaque = (t >= 0.26 && t <= 0.94) ? {
      title: 'TOLL · TAXED',
      subtitle: 'PAY RELICS OR SKIP',
      danger: false,
      iconIdx: 22
    } : null;

    return {
      eyeMod: { state: eyeState, gazeX: g.gx, gazeY: g.gy, beam: false },
      plaque: plaque,
      postEye: postEye
    };
  }

  // ---------------------------------------------------------------------------
  // 4. PURGE (MAGNET) — Horizontal Razor Slit & Stark-White Void-Cleave Shatter
  //    Duration: 1950ms · 0% Crimson · ZERO Bullet-Count Leak · ZERO Eye-Stomp
  // ---------------------------------------------------------------------------
  function renderPurge(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var p = payload || {};
    var geo = resolveGeometry(core, ctx, state);
    var viewerSeat = (state && Number.isInteger(state.viewerSeat)) ? state.viewerSeat : null;
    var payloadViewer = Number.isInteger(p.viewerSeat) ? p.viewerSeat : null;
    var casterSeat = Number.isInteger(p.casterSeat) ? p.casterSeat : (Number.isInteger(p.actor) ? p.actor : null);
    var isCaster = viewerSeat !== null
      && casterSeat !== null
      && p.private !== false
      && viewerSeat === casterSeat
      && (payloadViewer === null || payloadViewer === casterSeat);
    var mask = makeExclusionMask(geo, null);
    var seed = ((casterSeat || 0) * 71 + 41) | 0;

    // Anti-Stomp AS-02 Fix: cleavage axis strictly BELOW both Eye AND Altar Plaque moat
    var yCleave = Math.min(geo.H - 22, geo.yPlaque + geo.hPlaque + geo.moatPad + 14 * geo.k);
    var cleaveHalfW = Math.min((geo.W >> 1) - 18, Math.round(geo.hw + 56 * geo.k));

    // Post-Eye horizontal razor-slit shutters (0.00–0.62, snapping open at 0.58–0.64)
    var postEye = function (ctx2) {
      var slitFrac = 0;
      if (t < 0.20) {
        slitFrac = easeOutCubic(seg(t, 0.00, 0.20));
      } else if (t < 0.58) {
        slitFrac = 1;
      } else if (t < 0.66) {
        slitFrac = 1 - seg(t, 0.58, 0.66);
      }
      if (slitFrac <= 0.02) return;

      var openHalf = Math.max(1, Math.round(lerp(geo.hh, 2, slitFrac)));
      ctx2.fillStyle = ABYSS;
      for (var dx = -geo.hw; dx <= geo.hw; dx++) {
        var u = dx / geo.hw;
        if (Math.abs(u) >= 0.99) continue;
        var arch = Math.floor(Math.pow(Math.max(0, 1 - u * u), 1.35) * geo.hh);
        if (arch > openHalf) {
          ctx2.fillRect(geo.cx + dx, geo.cy - arch, 1, arch - openHalf);
          ctx2.fillRect(geo.cx + dx, geo.cy + openHalf + 1, 1, arch - openHalf);
        }
      }
      // 1px #FFFFFF horizontal razor rims
      var rimHalf = Math.round(geo.hw * 0.92);
      hlineI(ctx2, geo.cx - rimHalf, geo.cx + rimHalf, geo.cy - openHalf, STARK, 1, 0);
      hlineI(ctx2, geo.cx - rimHalf, geo.cx + rimHalf, geo.cy + openHalf, STARK, 1, 0);
    };
    if (core && core.eyeDrawn) postEye(ctx);

    // Stage 1: Tension hairline along yCleave
    if (t < 0.56) {
      var lineHalf = t < 0.20 ? lerpI(12, cleaveHalfW, seg(t, 0.00, 0.20)) : cleaveHalfW;
      hlineI(ctx, geo.cx - lineHalf, geo.cx + lineHalf, yCleave, t < 0.16 ? ASH_LIGHT : STARK, 1, 0, mask);
    }

    // Crisp 1px dotted #666666 alignment tick connecting plaque moat bottom to yCleave
    var pk = geo.k || 1;
    if (t >= 0.20 && t < 0.86) {
      var moatBot = geo.yPlaque + geo.hPlaque + geo.moatPad;
      if (yCleave - moatBot > 4) {
        vlineI(ctx, geo.cx, moatBot + 1, yCleave - 4 * pk, ASH_MID, 1, 2, mask);
      }
    }

    // Stage 2: Scaled Stepped Octagonal Round Token + Void-Cleave Blade + Tapered Bayer-8x8 Wake
    if (t >= 0.20 && t < 0.56) {
      var uB = seg(t, 0.20, 0.55);
      if (t >= 0.24) {
        fillRectI(ctx, geo.cx - 4 * pk, yCleave - 5 * pk, 9 * pk, 11 * pk, STARK);
        fillRectI(ctx, geo.cx - 5 * pk, yCleave - 4 * pk, 11 * pk, 9 * pk, STARK);
        fillRectI(ctx, geo.cx - 2 * pk, yCleave - 2 * pk, 5 * pk, 5 * pk, ABYSS);
        fillRectI(ctx, geo.cx, yCleave, pk, pk, STARK);
      }

      var bladeX = lerpI(geo.cx - cleaveHalfW, geo.cx + cleaveHalfW, easeOutCubic(uB));
      var wakeLen = Math.min(72 * pk, Math.max(12 * pk, bladeX - (geo.cx - cleaveHalfW)));
      // Tapered ±5*k Bayer-8x8 wake (dotSize = pk)
      ctx.fillStyle = STARK;
      for (var wx = bladeX - wakeLen; wx < bladeX - 4 * pk; wx += pk) {
        var wf = (wx - (bladeX - wakeLen)) / Math.max(1, wakeLen);
        var dens = 0.08 + 0.30 * wf;
        var halfWy = Math.max(pk, Math.round(5 * pk * wf));
        for (var wy = yCleave - halfWy; wy <= yCleave + halfWy; wy += pk) {
          if (!mask(wx, wy) && bayer8Bit(wx / pk, wy / pk, dens)) {
            ctx.fillRect(wx, wy, pk, pk);
          }
        }
      }
      fillRectI(ctx, bladeX - 22 * pk, yCleave - 2 * pk, 22 * pk, 5 * pk, STARK);
      hlineI(ctx, bladeX - 26 * pk, bladeX - pk, yCleave - 3 * pk, ASH_LIGHT, 1, 0, mask);
      hlineI(ctx, bladeX - 26 * pk, bladeX - pk, yCleave + 3 * pk, ASH_LIGHT, 1, 0, mask);
      drawDiamond(ctx, bladeX + 2 * pk, yCleave, 3 * pk, STARK, true, mask);
    }

    // Twin opposing stepped Art Deco scissor-chevrons at t = 0.55 bisection
    if (t >= 0.52 && t < 0.72) {
      var scGap = Math.round(lerp(12 * pk, 4 * pk, seg(t, 0.52, 0.58)));
      lineBresenham(ctx, geo.cx - 7 * pk, yCleave - scGap - 5 * pk, geo.cx, yCleave - scGap, STARK, pk, false, 0, mask);
      lineBresenham(ctx, geo.cx + 7 * pk, yCleave - scGap - 5 * pk, geo.cx, yCleave - scGap, STARK, pk, false, 0, mask);
      lineBresenham(ctx, geo.cx - 7 * pk, yCleave + scGap + 5 * pk, geo.cx, yCleave + scGap, STARK, pk, false, 0, mask);
      lineBresenham(ctx, geo.cx + 7 * pk, yCleave + scGap + 5 * pk, geo.cx, yCleave + scGap, STARK, pk, false, 0, mask);
    }

    // Stage 3–4: Void-Cleave Bisection + 10 Horizontal-Fan Surgical Pixel Shards
    if (t >= 0.55) {
      var uI = seg(t, 0.55, 0.80);
      var uS = seg(t, 0.80, 0.94);

      // Horizontal flash (0.55–0.59) -> Void-seam split (0.59–0.86)
      if (t < 0.59) {
        fillRectI(ctx, geo.cx - cleaveHalfW, yCleave - 1, cleaveHalfW * 2, 3, STARK);
      } else if (t < 0.86) {
        var seamHalf = Math.round(cleaveHalfW * (1 - seg(t, 0.64, 0.86)));
        if (seamHalf > 2) {
          fillRectI(ctx, geo.cx - seamHalf, yCleave - 1, seamHalf * 2, 2, ABYSS);
          hlineI(ctx, geo.cx - seamHalf, geo.cx + seamHalf, yCleave - 2, t < 0.76 ? STARK : ASH_MID, 1, 0, mask);
          hlineI(ctx, geo.cx - seamHalf, geo.cx + seamHalf, yCleave + 1, t < 0.76 ? STARK : ASH_MID, 1, 0, mask);
        }
      }

      // 10 deterministic pixel shards constrained to shallow horizontal rational slopes
      // ([1,0], [4,±1], [3,±1]) so debris shears laterally and NEVER touches Eye or Plaque!
      if (t < 0.94) {
        var shardSlopes = [
          [-4, -1], [-3, -1], [-1, 0], [-3, 1], [-4, 1],
          [ 4, -1], [ 3, -1], [ 1, 0], [ 3, 1], [ 4, 1]
        ];
        var travel = easeOutCubic(seg(t, 0.55, 0.92));
        for (var i = 0; i < shardSlopes.length; i++) {
          var sx = shardSlopes[i][0];
          var sy = shardSlopes[i][1];
          var mag = Math.sqrt(sx * sx + sy * sy);
          var dist = (16 + Math.round(hash2i(seed, i) * 44)) * travel;
          var px = Math.round(geo.cx + (sx / mag) * dist);
          var py = Math.round(yCleave + (sy / mag) * dist * 0.45);
          if (mask(px, py)) continue;
          var sz = t < 0.80 ? ((i % 3 === 0) ? 3 : 2) : (uS < 0.5 ? 2 : 1);
          var sCol = t < 0.80 ? ((i & 1) === 0 ? STARK : ASH_LIGHT) : (uS < 0.5 ? ASH_MID : ASH_DARK);
          fillRectI(ctx, px - (sz >> 1), py - (sz >> 1), sz, (i % 4 === 1) ? 1 : sz, sCol);
        }
      }
    }

    // Strict Zero-Leak Altar Plaque (0% crimson; ejected identity private to caster; 0 bullet counts)
    var ejectedTag = (isCaster && (p.ejected === 'LIVE' || p.ejected === 'BLANK')) ? p.ejected : null;
    var plaque = (t >= 0.28 && t <= 0.94) ? {
      title: ejectedTag ? ('PURGE · EJECTED ' + ejectedTag) : 'PURGE · ROUND EXPELLED',
      subtitle: 'CHAMBER SHIFTED',
      danger: false,
      iconIdx: 3
    } : null;

    return {
      eyeMod: { state: t < 0.64 ? 'watchful' : 'idle', gazeX: 0, gazeY: 0, beam: false },
      plaque: plaque,
      postEye: postEye
    };
  }

  // ---------------------------------------------------------------------------
  // 5. OMEN (GEIGER) — STRICTLY PRIVATE TO CASTER (ZERO-LEAK DUAL-BRANCH)
  //    Duration: 3000ms (identical on both branches — zero timing side-channel)
  // ---------------------------------------------------------------------------
  function renderOmen(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var p = payload || {};
    var geo = resolveGeometry(core, ctx, state);
    var viewerSeat = (state && Number.isInteger(state.viewerSeat)) ? state.viewerSeat : null;
    var payloadViewer = Number.isInteger(p.viewerSeat) ? p.viewerSeat : null;
    var casterSeat = Number.isInteger(p.casterSeat) ? p.casterSeat : (Number.isInteger(p.actor) ? p.actor : null);

    // Fail-closed strict integer equality check (Wave 8 W8-01 / INV-49)
    var isCaster = viewerSeat !== null
      && casterSeat !== null
      && p.private !== false
      && viewerSeat === casterSeat
      && (payloadViewer === null || payloadViewer === casterSeat);

    var scan = (isCaster && p.scan && Number.isFinite(p.scan.of) && p.scan.of > 0)
      ? p.scan : null;

    var mask = makeExclusionMask(geo, null);

    // =========================================================================
    // BRANCH B: NON-CASTER / OBSERVER / SPECTATOR — 0% LEAK GUARANTEED
    // Strictly ignores payload.scan; ZERO lattice, ZERO reading text, ZERO crimson!
    // =========================================================================
    if (!isCaster) {
      var casterAnchor = casterSeat !== null ? getSeatAnchor(core, state, casterSeat) : null;
      var gB = casterAnchor ? gazeToward(geo, casterAnchor.x, casterAnchor.y) : { gx: 0, gy: 0 };

      // Veiled upper half-lid (top 35% of Eye aperture in #000000 + 1px #666666 edge)
      var postEyeVeil = function (ctx2) {
        if (t < 0.08 || t > 0.90) return;
        var veilY = Math.round(geo.cy - geo.hh * 0.30);
        ctx2.fillStyle = ABYSS;
        for (var dx = -geo.hw; dx <= geo.hw; dx++) {
          var u = dx / geo.hw;
          if (Math.abs(u) >= 0.98) continue;
          var arch = Math.floor(Math.pow(Math.max(0, 1 - u * u), 1.35) * geo.hh);
          var topY = geo.cy - arch;
          if (veilY > topY) {
            ctx2.fillRect(geo.cx + dx, topY, 1, veilY - topY);
          }
        }
        hlineI(ctx2, geo.cx - Math.round(geo.hw * 0.86), geo.cx + Math.round(geo.hw * 0.86), veilY, ASH_MID, 1, 0);
      };
      if (core && core.eyeDrawn) postEyeVeil(ctx);

      // Neutral veiled Eye pulse in monochrome (#666666) strictly outside eyeNoStomp (P1-V3: never touches North Finial)
      var breathe = Math.sin(t * Math.PI);
      var veilDens = 0;
      var outerR = Math.round(Math.max(geo.hw, geo.hh) + 28 * geo.k);
      var innerR = Math.round(Math.max(geo.hw, geo.hh) + 16 * geo.k);

      if (veilDens > 0) {
        ctx.fillStyle = ASH_MID;
        for (var vy = geo.cy - outerR; vy <= geo.cy + outerR; vy++) {
          var ady = Math.abs(vy - geo.cy);
          for (var vx = geo.cx - outerR; vx <= geo.cx + outerR; vx++) {
            var adx = Math.abs(vx - geo.cx);
            var octDist = Math.max(adx, ady, Math.round((adx + ady) * 0.7071));
            if (octDist < innerR || octDist > outerR) continue;
            if (mask(vx, vy)) continue;
            if (bayer8Bit(vx, vy, veilDens)) ctx.fillRect(vx, vy, 1, 1);
          }
        }
      }

      // 1px dotted #666666 octagonal meridian + calm #FFFFFF/#666666 pulse ring at Impact
      if (t >= 0.15 && t <= 0.88) {
        drawOctagon(ctx, geo.cx, geo.cy, outerR + 3, false, ASH_MID, 1, true, 2, mask);
      }
      if (t >= 0.55 && t <= 0.76) {
        var pulseR = outerR + 6 + Math.round(seg(t, 0.55, 0.76) * 8);
        drawOctagon(ctx, geo.cx, geo.cy, pulseR, true, t < 0.66 ? STARK : ASH_MID, 1, true, 2, mask);
      }

      return {
        eyeMod: { state: 'idle', gazeX: gB.gx * 0.4, gazeY: gB.gy * 0.4, beam: false, veiled: true },
        plaque: null, // ZERO reading text, ZERO crimson tell, ZERO lattice
        postEye: postEyeVeil
      };
    }

    // =========================================================================
    // BRANCH A: CASTER ONLY (viewerSeat === casterSeat)
    // =========================================================================
    var ofCount = scan ? Math.max(1, Math.min(2, Math.round(scan.of))) : 2;
    var liveCount = scan ? Math.max(0, Math.min(ofCount, Math.round(scan.live || 0))) : 0;
    var blankCount = ofCount - liveCount;
    var isAllLive = (scan !== null) && (liveCount === ofCount) && (ofCount > 0);
    var accentCol = isAllLive ? ARTERIAL : STARK;

    var eyeStateA = 'watchful';
    if (t >= 0.45 && t < 0.85) {
      eyeStateA = isAllLive ? 'live' : 'watchful';
    } else if (t >= 0.85) {
      eyeStateA = 'idle';
    }

    // 4 mirrored 9x9 integer corner brackets around Eye sanctuary
    var brInset = (t >= 0.55 && t < 0.82) ? 2 : 0;
    var brCol = t < 0.15 ? ASH_LIGHT : (t >= 0.45 && t < 0.82 ? accentCol : (t >= 0.82 ? ASH_MID : STARK));
    if (t < 0.92) {
      var bxL = geo.eyeNoStomp.x - 6 * geo.k + brInset;
      var bxR = geo.eyeNoStomp.x + geo.eyeNoStomp.w + 6 * geo.k - brInset;
      var byT = geo.eyeNoStomp.y - 4 * geo.k + brInset;
      var byB = geo.eyeNoStomp.y + geo.eyeNoStomp.h + 4 * geo.k - brInset;
      drawCornerBracket9x9(ctx, bxL, byT, false, false, brCol);
      drawCornerBracket9x9(ctx, bxR, byT, true, false, brCol);
      drawCornerBracket9x9(ctx, bxL, byB, false, true, brCol);
      drawCornerBracket9x9(ctx, bxR, byB, true, true, brCol);
    }

    // Channel & Impact: Inward Bayer-8x8 Octagonal Scan Bands + 8x8 Crosshair Lattice
    // Strictly masked OUTSIDE eyeNoStomp so the 24-tick iris stays razor-sharp!
    if (t >= 0.18 && t < 0.90) {
      var latHalfW = Math.round(geo.hw + 44 * geo.k);
      var latHalfH = Math.round(geo.hh + 34 * geo.k);

      // 8x8 dotted crosshair lattice strictly outside Eye moat
      var latCol = t >= 0.80 ? ASH_DARK : (t >= 0.55 && isAllLive ? ARTERIAL : ASH_DARK);
      for (var lx = geo.cx - latHalfW; lx <= geo.cx + latHalfW; lx += 16) {
        vlineI(ctx, lx, geo.cy - latHalfH, geo.cy + latHalfH, latCol, 1, 3, mask);
      }
      for (var ly = geo.cy - latHalfH; ly <= geo.cy + latHalfH; ly += 16) {
        hlineI(ctx, geo.cx - latHalfW, geo.cx + latHalfW, ly, latCol, 1, 3, mask);
      }

      // 3 contracting inward Bayer-8x8 octagonal scan waves during Channel (0.20–0.55)
      if (t >= 0.20 && t < 0.62) {
        var uScan = seg(t, 0.20, 0.55);
        var maxR = Math.max(latHalfW, latHalfH) + 8;
        var minR = Math.max(geo.hw, geo.hh) + 18 * geo.k;
        var scanCol = (t >= 0.45 && isAllLive) ? ARTERIAL : STARK;
        ctx.fillStyle = scanCol;
        for (var w = 0; w < 3; w++) {
          var waveU = (uScan * 1.4 - w * 0.22);
          if (waveU < 0 || waveU > 1) continue;
          var rWave = Math.round(lerp(maxR, minR, waveU));
          var bandThick = 8;
          for (var sy2 = geo.cy - rWave; sy2 <= geo.cy + rWave; sy2++) {
            var ady2 = Math.abs(sy2 - geo.cy);
            for (var sx2 = geo.cx - rWave; sx2 <= geo.cx + rWave; sx2++) {
              var adx2 = Math.abs(sx2 - geo.cx);
              var od = Math.max(adx2, ady2, Math.round((adx2 + ady2) * 0.7071));
              if (od < rWave - bandThick || od > rWave) continue;
              if (mask(sx2, sy2)) continue;
              if (bayer8Bit(sx2, sy2, 0.28)) ctx.fillRect(sx2, sy2, 1, 1);
            }
          }
          drawOctagon(ctx, geo.cx, geo.cy, rWave, false, scanCol, 1, false, 0, mask);
        }
      }

      // Impact: crisp cardinal lock ticks
      if (t >= 0.55 && t < 0.84) {
        var tkCol = isAllLive ? ARTERIAL : STARK;
        hlineI(ctx, geo.eyeNoStomp.x - 14 * geo.k, geo.eyeNoStomp.x - 4 * geo.k, geo.cy, tkCol, 1, 0);
        hlineI(ctx, geo.eyeNoStomp.x + geo.eyeNoStomp.w + 4 * geo.k, geo.eyeNoStomp.x + geo.eyeNoStomp.w + 14 * geo.k, geo.cy, tkCol, 1, 0);
      }
    }

    var plaqueA = (t >= 0.45 && t <= 0.94) ? {
      title: 'OMEN · ' + liveCount + ' LIVE · ' + blankCount + ' BLANK',
      subtitle: isAllLive ? 'ALL NEXT LIVE' : ('NEXT ' + ofCount + ' READING'),
      danger: isAllLive,
      iconIdx: 30
    } : null;

    return {
      eyeMod: { state: eyeStateA, gazeX: 0, gazeY: 0, beam: false },
      plaque: plaqueA
    };
  }

  // ---------------------------------------------------------------------------
  // 6. OATH (TERMS) — Interlocking Octagonal Art Deco Ward Rings & SWORN Shield
  //    Duration: 2050ms · 0% Crimson · Fully Public
  // ---------------------------------------------------------------------------
  function renderOath(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var p = payload || {};
    var geo = resolveGeometry(core, ctx, state);
    var casterSeat = Number.isInteger(p.casterSeat) ? p.casterSeat : (Number.isInteger(p.actor) ? p.actor : 0);
    var targetSeat = Number.isInteger(p.targetSeat) ? p.targetSeat : (Number.isInteger(p.target) ? p.target : 1);
    var casterAnchor = getSeatAnchor(core, state, casterSeat);
    var targetAnchor = getSeatAnchor(core, state, targetSeat);
    if (!casterAnchor || !targetAnchor) {
      return {
        eyeMod: { state: 'watchful', open: 0.92, gazeX: 0, gazeY: 0 },
        plaque: { text: 'OATH', locked: false, lethal: false },
        missingAnchor: true
      };
    }
    var mask = makeExclusionMask(geo, null);

    // Eye Mod: alternates gaze caster -> target in Anticipation, locks target in Channel/Impact
    var gazeAnchor = (t < 0.10) ? casterAnchor : targetAnchor;
    var g = gazeToward(geo, gazeAnchor.x, gazeAnchor.y);
    var eyeState = t < 0.85 ? 'watchful' : 'idle';

    // Stage 1: Seed twin nested octagons unfolding around Eye perimeter
    if (t < 0.24) {
      var uUnfold = easeOutCubic(seg(t, 0.00, 0.20));
      var baseEyeR = Math.round(Math.max(geo.hw, geo.hh) + 20 * geo.k);
      var rOuter = Math.round(baseEyeR * lerp(0.75, 1.08, uUnfold));
      var rInner = Math.round(baseEyeR * lerp(0.68, 1.00, uUnfold));
      drawOctagon(ctx, geo.cx, geo.cy, rOuter, false, STARK, 1, false, 0, mask);
      drawOctagon(ctx, geo.cx, geo.cy, rInner, true, ASH_LIGHT, 1, false, 0, mask);
    }

    // Stage 2–4: Interlocking Octagonal Ward Rings (discrete 0deg <-> 22.5deg step-rotations)
    if (t >= 0.20 && t < 0.94) {
      var uMove = t < 0.55 ? easeOutCubic(seg(t, 0.20, 0.55)) : 1;
      var uSet = seg(t, 0.80, 0.94);

      // 4 discrete Art Deco step-rotations alternating 0deg <-> 22.5deg (0.25, 0.33, 0.41, 0.49)
      var stepIdx = 0;
      if (t >= 0.49) stepIdx = 4;
      else if (t >= 0.41) stepIdx = 3;
      else if (t >= 0.33) stepIdx = 2;
      else if (t >= 0.25) stepIdx = 1;
      var rotA = (stepIdx & 1) === 1;
      var rotB = !rotA;

      // Twin parallel Art Deco covenant rails (3px obsidian moat, 0/45/90 stepped elbow, diamond keystone)
      if (t >= 0.24 && t < 0.92) {
        var railFrac = t < 0.55 ? seg(t, 0.24, 0.55) : (t < 0.80 ? 1 : 1 - seg(t, 0.80, 0.92));
        var isImpactFlash = (t >= 0.55 && t <= 0.62);
        var railCol = isImpactFlash ? STARK : ASH_MID;
        var railDotted = !isImpactFlash;
        // Route below Altar Plaque moat if direct chord would cross Eye
        var midX = Math.round((casterAnchor.x + targetAnchor.x) * 0.5);
        var elbowY = Math.min(geo.H - 18, Math.max(geo.yPlaque + geo.hPlaque + geo.moatPad + 10, Math.round((casterAnchor.y + targetAnchor.y) * 0.5)));
        var routePts = [
          { x: casterAnchor.x, y: casterAnchor.y },
          { x: Math.round(lerp(casterAnchor.x, midX, 0.5)), y: elbowY },
          { x: Math.round(lerp(targetAnchor.x, midX, 0.5)), y: elbowY },
          { x: targetAnchor.x, y: targetAnchor.y }
        ];
        for (var offset = -2; offset <= 2; offset += 4) {
          for (var ri2 = 0; ri2 < routePts.length - 1; ri2++) {
            var p0 = routePts[ri2];
            var p1 = routePts[ri2 + 1];
            var xEnd = lerpI(p0.x, p1.x, railFrac);
            var yEnd = lerpI(p0.y, p1.y, railFrac);
            lineBresenham(ctx, p0.x, p0.y + offset, xEnd, yEnd + offset, railCol, 1, railDotted, 2, mask);
          }
        }
        // Centered 7x7 hollow diamond keystone at covenant midpoint
        if (railFrac > 0.5) {
          drawDiamond(ctx, midX, elbowY, 3, isImpactFlash ? STARK : ASH_LIGHT, false, mask);
        }
      }

      // Draw Ring A (caster) and Ring B (target)
      var rings = [
        { ax: casterAnchor.x, ay: casterAnchor.y, hw: casterAnchor.halfW, hh: casterAnchor.halfH, rot: rotA, thick: 2, isTarget: false },
        { ax: targetAnchor.x, ay: targetAnchor.y, hw: targetAnchor.halfW, hh: targetAnchor.halfH, rot: rotB, thick: 1, isTarget: true }
      ];

      for (var k2 = 0; k2 < rings.length; k2++) {
        var rg = rings[k2];
        var rx = lerpI(geo.cx, rg.ax, uMove);
        var ry = lerpI(geo.cy, rg.ay, uMove);
        var lockBaseR = Math.max(rg.hw, rg.hh) + 8;
        // Snap-lock contraction (1.28x -> 1.00x) at Impact 0.55
        var snapScale = t < 0.55 ? 1.24 : (t < 0.60 ? lerp(1.28, 1.00, seg(t, 0.55, 0.60)) : 1.00);
        var rad = Math.round(lockBaseR * snapScale);
        var rCol = t < 0.80 ? STARK : (uSet < 0.4 ? ASH_LIGHT : (uSet < 0.75 ? ASH_MID : ASH_DARK));

        // Octagonal-clipped Bayer-8x8 ward seal inside locked ring during Impact (0.55–0.78)
        if (t >= 0.55 && t < 0.78) {
          var sealR = rad - 2;
          ctx.fillStyle = STARK;
          for (var sy3 = ry - sealR; sy3 <= ry + sealR; sy3++) {
            var ady3 = Math.abs(sy3 - ry);
            for (var sx3 = rx - sealR; sx3 <= rx + sealR; sx3++) {
              var adx3 = Math.abs(sx3 - rx);
              var od3 = Math.max(adx3, ady3, Math.round((adx3 + ady3) * 0.7071));
              if (od3 > sealR || od3 < 14) continue; // 2px obsidian cutout around shield
              if (mask(sx3, sy3)) continue;
              if (bayer8Bit(sx3, sy3, 0.18)) ctx.fillRect(sx3, sy3, 1, 1);
            }
          }
        }

        drawOctagon(ctx, rx, ry, rad, rg.rot, rCol, rg.thick, t >= 0.86, 2, mask);
        drawOctagon(ctx, rx, ry, rad - 3, !rg.rot, t < 0.80 ? ASH_MID : ASH_DARK, 1, false, 0, mask);

        // 4 cardinal diamond keystone glints on snap-lock
        if (t >= 0.55 && t < 0.82) {
          drawDiamond(ctx, rx, ry - rad, 2, STARK, true, mask);
          drawDiamond(ctx, rx, ry + rad, 2, STARK, true, mask);
          drawDiamond(ctx, rx - rad, ry, 2, STARK, true, mask);
          drawDiamond(ctx, rx + rad, ry, 2, STARK, true, mask);
        }

        // SWORN (PROTECTED) shield stamp at Impact
        if (t >= 0.56 && t < 0.88) {
          drawStatusMarkCentered(core, ctx, rx, ry, 'PROTECTED', 2);
        }
      }
    }

    var plaque = (t >= 0.28 && t <= 0.94) ? {
      title: 'OATH · SWORN',
      subtitle: 'TARGET BOUND',
      danger: false,
      iconIdx: 43
    } : null;

    return {
      eyeMod: { state: eyeState, gazeX: g.gx, gazeY: g.gy, beam: false },
      plaque: plaque
    };
  }

  // ---------------------------------------------------------------------------
  // Registry & Public Exports
  // ---------------------------------------------------------------------------
  var RITUALS = {
    CHALICE: {
      name: 'CHALICE', wireName: 'PASSPORT', iconIdx: 4, durationMs: DURATIONS.CHALICE,
      allowCrimson: false, render: renderChalice
    },
    VENOM: {
      name: 'VENOM', wireName: 'POISON', iconIdx: 11, durationMs: DURATIONS.VENOM,
      allowCrimson: true, render: renderVenom
    },
    TOLL: {
      name: 'TOLL', wireName: 'SHAKEDOWN', iconIdx: 22, durationMs: DURATIONS.TOLL,
      allowCrimson: false, render: renderToll
    },
    PURGE: {
      name: 'PURGE', wireName: 'MAGNET', iconIdx: 3, durationMs: DURATIONS.PURGE,
      allowCrimson: false, render: renderPurge
    },
    OMEN: {
      name: 'OMEN', wireName: 'GEIGER', iconIdx: 30, durationMs: DURATIONS.OMEN,
      allowCrimson: true, render: renderOmen
    },
    OATH: {
      name: 'OATH', wireName: 'TERMS', iconIdx: 43, durationMs: DURATIONS.OATH,
      allowCrimson: false, render: renderOath
    }
  };

  function resolve(type) {
    if (!type) return null;
    var key = WIRE_TO_CANONICAL[String(type).toUpperCase()];
    return key ? RITUALS[key] : null;
  }

  return {
    VERSION: '2.0.0-wave4',
    DURATIONS: DURATIONS,
    WIRE_TO_CANONICAL: WIRE_TO_CANONICAL,
    RITUALS: RITUALS,
    resolve: resolve,
    CHALICE: RITUALS.CHALICE,
    VENOM: RITUALS.VENOM,
    TOLL: RITUALS.TOLL,
    PURGE: RITUALS.PURGE,
    OMEN: RITUALS.OMEN,
    OATH: RITUALS.OATH
  };
});

    return module.exports;
  })();
  // =========================================================================
  // BUNDLED PART: _part_match
  // =========================================================================
  var _part_match = (function () {
    var module = { exports: {} };
    var exports = module.exports;
/* ============================================================================
 * ONE LAST MERCY — PHASE 2A: CORE MATCH RITUALS (10–15) VFX RENDERERS
 * File: build/parts/rituals_match.js
 * Export: window.OLMRitualsMatch / module.exports
 *
 * Pure 1-Bit Art Deco × Dark Macabre ("The Monolith Reliquary").
 * Zero anti-aliasing (no ctx.stroke / arc / ellipse / bezierCurveTo),
 * zero fractional opacity, zero CSS gradients/shadows, zero warm/gold pixels,
 * zero #555555 on Canvas2D, deterministic hashInt (zero Math.random).
 * ============================================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.OLMRitualsMatch = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  /* --------------------------------------------------------------------------
   * 1. LOCKED PALETTE & BAYER MATRICES (NO #555555 ON CANVAS2D)
   * -------------------------------------------------------------------------- */
  var PAL = Object.freeze({
    ABYSS: '#000000',
    STARK: '#FFFFFF',
    ASH_DARK: '#444444',
    ASH_MID: '#666666',
    ASH_LIGHT: '#888888',
    ARTERIAL: '#C8102E'
  });

  var BAYER_4X4 = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ];

  var BAYER_8X8 = [
     0, 32,  8, 40,  2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44,  4, 36, 14, 46,  6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
     3, 35, 11, 43,  1, 33,  9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47,  7, 39, 13, 45,  5, 37,
    63, 31, 55, 23, 61, 29, 53, 21
  ];

  /* Rational Art Deco integer slopes [dx, dy] */
  var SLOPES = [
    [0, -1], [1, -4], [1, -3], [1, -2], [1, -1],
    [2, -1], [3, -1], [4, -1], [1, 0],  [4, 1],
    [3, 1],  [2, 1],  [1, 1],  [1, 2],  [1, 3], [1, 4]
  ];

  /* --------------------------------------------------------------------------
   * 2. DETERMINISTIC MATH, BAYER & INTEGER RASTER PRIMITIVES
   * -------------------------------------------------------------------------- */
  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function clamp01(v) {
    return !Number.isFinite(v) ? 0 : (v < 0 ? 0 : (v > 1 ? 1 : v));
  }

  function snapOdd(n) {
    var i = Math.round(n);
    return i <= 1 ? 1 : (i | 1);
  }

  function hashInt(seed) {
    var h = (seed | 0) ^ 0x9e3779b1;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function bayer4Bit(x, y, density) {
    if (density <= 0) return 0;
    if (density >= 1) return 1;
    var idx = ((y & 3) << 2) | (x & 3);
    return density > (BAYER_4X4[idx] + 0.5) / 16 ? 1 : 0;
  }

  function bayer8Bit(x, y, density) {
    if (density <= 0) return 0;
    if (density >= 1) return 1;
    var idx = ((y & 7) << 3) | (x & 7);
    return density > (BAYER_8X8[idx] + 0.5) / 64 ? 1 : 0;
  }

  function pointInBox(x, y, box) {
    return box && x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h;
  }

  function pointInAnyBox(x, y, boxes) {
    if (!boxes || !boxes.length) return false;
    for (var i = 0; i < boxes.length; i++) {
      if (pointInBox(x, y, boxes[i])) return true;
    }
    return false;
  }

  function plotPx(ctx, x, y, size, color, clipBoxes) {
    var ix = Math.round(x);
    var iy = Math.round(y);
    var s = size > 1 ? Math.round(size) : 1;
    if (clipBoxes && clipBoxes.length) {
      if (pointInAnyBox(ix, iy, clipBoxes)) return;
      if (s > 1 && pointInAnyBox(ix + s - 1, iy + s - 1, clipBoxes)) return;
    }
    ctx.fillStyle = color;
    ctx.fillRect(ix, iy, s, s);
  }

  function fillRectInt(ctx, x, y, w, h, color) {
    var ix = Math.round(x);
    var iy = Math.round(y);
    var iw = Math.round(w);
    var ih = Math.round(h);
    if (iw <= 0 || ih <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(ix, iy, iw, ih);
  }

  function strokeRectInt(ctx, x, y, w, h, color, thickness, dotOn, dotOff, clipBoxes) {
    var ix = Math.round(x);
    var iy = Math.round(y);
    var iw = Math.round(w);
    var ih = Math.round(h);
    var t = thickness > 1 ? Math.round(thickness) : 1;
    if (iw <= 0 || ih <= 0) return;
    if (!dotOff && (!clipBoxes || !clipBoxes.length)) {
      ctx.fillStyle = color;
      ctx.fillRect(ix, iy, iw, t);
      ctx.fillRect(ix, iy + ih - t, iw, t);
      ctx.fillRect(ix, iy, t, ih);
      ctx.fillRect(ix + iw - t, iy, t, ih);
      return;
    }
    lineInt(ctx, ix, iy, ix + iw - 1, iy, color, t, dotOn, dotOff, clipBoxes);
    lineInt(ctx, ix, iy + ih - t, ix + iw - 1, iy + ih - t, color, t, dotOn, dotOff, clipBoxes);
    lineInt(ctx, ix, iy, ix, iy + ih - 1, color, t, dotOn, dotOff, clipBoxes);
    lineInt(ctx, ix + iw - t, iy, ix + iw - t, iy + ih - 1, color, t, dotOn, dotOff, clipBoxes);
  }

  function lineInt(ctx, x0, y0, x1, y1, color, thickness, dotOn, dotOff, clipBoxes) {
    var ix0 = Math.round(x0);
    var iy0 = Math.round(y0);
    var ix1 = Math.round(x1);
    var iy1 = Math.round(y1);
    var dx = Math.abs(ix1 - ix0);
    var dy = Math.abs(iy1 - iy0);
    var sx = ix0 < ix1 ? 1 : -1;
    var sy = iy0 < iy1 ? 1 : -1;
    var err = dx - dy;
    var t = thickness > 1 ? Math.round(thickness) : 1;
    var off = t >> 1;
    var onLen = dotOn > 0 ? Math.round(dotOn) : 1;
    var offLen = dotOff > 0 ? Math.round(dotOff) : 0;
    var period = onLen + offLen;
    var step = 0;

    ctx.fillStyle = color;
    while (true) {
      if (offLen === 0 || (step % period) < onLen) {
        var px = ix0 - off;
        var py = iy0 - off;
        if (!clipBoxes || !clipBoxes.length || !pointInAnyBox(ix0, iy0, clipBoxes)) {
          ctx.fillRect(px, py, t, t);
        }
      }
      if (ix0 === ix1 && iy0 === iy1) break;
      var e2 = err << 1;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx)  { err += dx; iy0 += sy; }
      step++;
      if (step > 4096) break;
    }
  }

  function diamondOutline(ctx, cx, cy, r, color, thickness, dotOn, dotOff, clipBoxes) {
    var ir = Math.round(r);
    if (ir <= 0) {
      plotPx(ctx, cx, cy, thickness || 1, color, clipBoxes);
      return;
    }
    var icx = Math.round(cx);
    var icy = Math.round(cy);
    lineInt(ctx, icx, icy - ir, icx + ir, icy, color, thickness, dotOn, dotOff, clipBoxes);
    lineInt(ctx, icx + ir, icy, icx, icy + ir, color, thickness, dotOn, dotOff, clipBoxes);
    lineInt(ctx, icx, icy + ir, icx - ir, icy, color, thickness, dotOn, dotOff, clipBoxes);
    lineInt(ctx, icx - ir, icy, icx, icy - ir, color, thickness, dotOn, dotOff, clipBoxes);
  }

  function diamondFill(ctx, cx, cy, r, color, clipBoxes) {
    var ir = Math.round(r);
    var icx = Math.round(cx);
    var icy = Math.round(cy);
    ctx.fillStyle = color;
    for (var dy = -ir; dy <= ir; dy++) {
      var span = ir - Math.abs(dy);
      var y = icy + dy;
      if (!clipBoxes || !clipBoxes.length) {
        ctx.fillRect(icx - span, y, span * 2 + 1, 1);
      } else {
        for (var dx = -span; dx <= span; dx++) {
          var x = icx + dx;
          if (!pointInAnyBox(x, y, clipBoxes)) {
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }
  }

  function octagonOutline(ctx, cx, cy, r, color, thickness, dotOn, dotOff, clipBoxes) {
    var ir = Math.round(r);
    if (ir <= 2) {
      diamondOutline(ctx, cx, cy, ir, color, thickness, dotOn, dotOff, clipBoxes);
      return;
    }
    var icx = Math.round(cx);
    var icy = Math.round(cy);
    var c = Math.max(1, Math.round(ir * 0.4142));
    var pts = [
      [icx - c, icy - ir], [icx + c, icy - ir],
      [icx + ir, icy - c], [icx + ir, icy + c],
      [icx + c, icy + ir], [icx - c, icy + ir],
      [icx - ir, icy + c], [icx - ir, icy - c]
    ];
    for (var i = 0; i < 8; i++) {
      var a = pts[i];
      var b = pts[(i + 1) & 7];
      lineInt(ctx, a[0], a[1], b[0], b[1], color, thickness, dotOn, dotOff, clipBoxes);
    }
  }

  function fillBayerRectClipped(ctx, x, y, w, h, opts) {
    var ix = Math.round(x);
    var iy = Math.round(y);
    var iw = Math.round(w);
    var ih = Math.round(h);
    if (iw <= 0 || ih <= 0) return;
    var matrix = (opts && opts.matrix === 4) ? 4 : 8;
    var density = opts && opts.density != null ? opts.density : 0.5;
    var dot = opts && opts.dotSize > 1 ? Math.round(opts.dotSize) : 1;
    var fg = (opts && opts.fg) || PAL.STARK;
    var bg = opts && opts.bg !== undefined ? opts.bg : null;
    var clipBoxes = opts && opts.clipBoxes ? opts.clipBoxes : null;
    var bitFn = matrix === 4 ? bayer4Bit : bayer8Bit;

    if (bg) {
      ctx.fillStyle = bg;
      if (!clipBoxes || !clipBoxes.length) {
        ctx.fillRect(ix, iy, iw, ih);
      }
    }
    ctx.fillStyle = fg;
    for (var py = 0; py < ih; py += dot) {
      var gy = iy + py;
      var by = Math.floor(gy / dot);
      var sh = Math.min(dot, ih - py);
      for (var px = 0; px < iw; px += dot) {
        var gx = ix + px;
        if (clipBoxes && clipBoxes.length && pointInAnyBox(gx, gy, clipBoxes)) continue;
        var bx = Math.floor(gx / dot);
        var sw = Math.min(dot, iw - px);
        if (bitFn(bx, by, density)) {
          ctx.fillStyle = fg;
          ctx.fillRect(gx, gy, sw, sh);
        } else if (bg && clipBoxes && clipBoxes.length) {
          ctx.fillStyle = bg;
          ctx.fillRect(gx, gy, sw, sh);
        }
      }
    }
  }

  function drawChevronDown(ctx, cx, cy, scale, color, apexColor) {
    var s = scale > 1 ? Math.round(scale) : 1;
    var icx = Math.round(cx);
    var icy = Math.round(cy);
    /* 7x5 stepped Art Deco V chevron */
    var offsets = [
      [-3, -2], [-2, -2], [2, -2], [3, -2],
      [-2, -1], [-1, -1], [1, -1], [2, -1],
      [-1,  0], [ 0,  0], [1,  0],
      [ 0,  1]
    ];
    ctx.fillStyle = color;
    for (var i = 0; i < offsets.length; i++) {
      ctx.fillRect(icx + offsets[i][0] * s, icy + offsets[i][1] * s, s, s);
    }
    if (apexColor) {
      ctx.fillStyle = apexColor;
      ctx.fillRect(icx, icy + 1 * s, s, s);
    }
  }

  function drawSteppedCornerBrackets(ctx, box, arm, color, thickness) {
    var t = thickness > 1 ? Math.round(thickness) : 1;
    var a = Math.max(3, Math.round(arm));
    var x0 = Math.round(box.x);
    var y0 = Math.round(box.y);
    var x1 = Math.round(box.x + box.w - 1);
    var y1 = Math.round(box.y + box.h - 1);
    /* Top-left */
    fillRectInt(ctx, x0, y0, a, t, color);
    fillRectInt(ctx, x0, y0, t, a, color);
    /* Top-right */
    fillRectInt(ctx, x1 - a + 1, y0, a, t, color);
    fillRectInt(ctx, x1 - t + 1, y0, t, a, color);
    /* Bottom-left */
    fillRectInt(ctx, x0, y1 - t + 1, a, t, color);
    fillRectInt(ctx, x0, y1 - a + 1, t, a, color);
    /* Bottom-right */
    fillRectInt(ctx, x1 - a + 1, y1 - t + 1, a, t, color);
    fillRectInt(ctx, x1 - t + 1, y1 - a + 1, t, a, color);
  }

  /* --------------------------------------------------------------------------
   * 3. UNIFIED GEOMETRY & SEAT ANCHOR RESOLUTION (WAVE 3 P0-1 / AS-01 / AS-03)
   * -------------------------------------------------------------------------- */
  function resolveGeometry(core, ctx, state) {
    var st = state || {};
    var c = core || {};
    var W = (ctx && ctx.canvas && ctx.canvas.width) || st.width || c.width || 960;
    var H = (ctx && ctx.canvas && ctx.canvas.height) || st.height || c.height || 540;

    if (typeof c.getGeometry === 'function') {
      var g = c.getGeometry(st);
      if (g && g.cx != null && g.cy != null) {
        return normalizeGeom(g, W, H);
      }
    }
    if (c.geom && c.geom.cx != null) {
      return normalizeGeom(c.geom, W, H);
    }

    var isCompact = (st.preset === 'compact_12p' || W < 600);
    var hw = isCompact ? 44 : 60;
    var hh = isCompact ? 21 : 28;
    var ri = isCompact ? 17 : 23;
    var k = Math.max(1, Math.round(st.pixelScale || st.scale || c.pixelScale || (W >= 760 ? 2 : 1)));
    var cx = Math.round(st.eyeCenterX != null ? st.eyeCenterX : (st.cx != null ? st.cx : (W >> 1)));
    var cy = Math.round(st.eyeCenterY != null ? st.eyeCenterY : (st.cy != null ? st.cy : Math.round(H * 0.41)));
    var moatPad = (W >= 760) ? 12 : 8;

    return normalizeGeom({
      W: W, H: H, cx: cx, cy: cy, hw: hw, hh: hh, ri: ri, k: k,
      moatPad: moatPad, isCompact: isCompact
    }, W, H);
  }

  function normalizeGeom(raw, W, H) {
    var k = Math.max(1, Math.round(raw.k || raw.pixelScale || raw.scale || 1));
    var hw = raw.hw != null ? raw.hw : 60;
    var hh = raw.hh != null ? raw.hh : 28;
    var ri = raw.ri != null ? raw.ri : 23;
    var cx = Math.round(raw.cx);
    var cy = Math.round(raw.cy);
    var moatPad = raw.moatPad != null ? raw.moatPad : (W >= 760 ? 12 : 8);

    /* Wave 3 P0-1 Ground Truth: South Altar Needle terminates at cy + (hh + 23) * k */
    var syBot = raw.syBot != null ? Math.round(raw.syBot) : (cy + (hh + 23) * k);
    var nyTop = raw.nyTop != null ? Math.round(raw.nyTop) : (cy - (hh + 26) * k);
    var yPlaque = raw.yPlaque != null ? Math.round(raw.yPlaque) : (cy + (hh + 28) * k);
    var hPlaque = raw.hPlaque != null ? Math.round(raw.hPlaque) : (23 * k);
    /* Wave 3 AS-01 Top-Clamp Law: Obsidian Moat never erases Southern Finial */
    var moatTop = Math.max(syBot + 2 * k, yPlaque - moatPad);
    var plaqueMoatBottom = yPlaque + hPlaque + moatPad;
    var maxPlaqueW = Math.min(W - 24, W < 600 ? 229 : 340);

    var eyeNoStomp = raw.eyeNoStompBBox || raw.eyeNoStomp || {
      x: cx - (hw + 19) * k,
      y: nyTop,
      w: 2 * (hw + 19) * k + 1,
      h: (syBot - nyTop) + 1
    };

    var plaqueMoat = {
      x: cx - (maxPlaqueW >> 1) - moatPad,
      y: moatTop,
      w: maxPlaqueW + moatPad * 2,
      h: plaqueMoatBottom - moatTop
    };

    return {
      W: W, H: H, cx: cx, cy: cy, hw: hw, hh: hh, ri: ri, k: k,
      syBot: syBot, nyTop: nyTop,
      yPlaque: yPlaque, hPlaque: hPlaque,
      moatPad: moatPad, moatTop: moatTop,
      plaqueMoatBottom: plaqueMoatBottom,
      maxPlaqueW: maxPlaqueW,
      eyeNoStomp: eyeNoStomp,
      plaqueMoat: plaqueMoat,
      isCompact: !!raw.isCompact || hw <= 44
    };
  }

  function resolveSeat(core, state, seatId) {
    if (seatId === null || seatId === undefined) return null;
    var a = null;
    if (core && typeof core.resolveAnchorById === 'function') {
      a = core.resolveAnchorById(state && state.anchorsById, seatId);
    } else if (core && typeof core.getSeatAnchor === 'function') {
      a = core.getSeatAnchor(seatId);
    }
    if (!a) return null;
    return {
      seatId: a.seatId,
      cx: a.cx,
      cy: a.cy,
      x: a.x,
      y: a.y,
      w: a.w,
      h: a.h,
      halfW: a.halfW,
      halfH: a.halfH,
      portraitCenter: a.portraitCenter,
      flashRect: a.flashRect
    };
  }

  function gazeToward(geom, target) {
    if (!target) return { gx: 0, gy: 0 };
    var dx = target.cx - geom.cx;
    var dy = target.cy - geom.cy;
    var len = Math.hypot(dx, dy) || 1;
    return {
      gx: clamp((dx / len) * 0.9, -1, 1),
      gy: clamp((dy / len) * 0.85, -1, 1)
    };
  }

  function rayStartOutsideBox(cx, cy, tx, ty, box) {
    var dx = tx - cx;
    var dy = ty - cy;
    var len = Math.hypot(dx, dy);
    if (len < 1) return { x: cx, y: cy };
    var ux = dx / len;
    var uy = dy / len;
    var pad = 2;
    var minX = box.x - pad;
    var maxX = box.x + box.w + pad;
    var minY = box.y - pad;
    var maxY = box.y + box.h + pad;
    var tHit = 0;
    if (Math.abs(ux) > 1e-4) {
      var txEdge = ux > 0 ? (maxX - cx) / ux : (minX - cx) / ux;
      if (txEdge > 0) tHit = tHit === 0 ? txEdge : Math.min(tHit, txEdge);
    }
    if (Math.abs(uy) > 1e-4) {
      var tyEdge = uy > 0 ? (maxY - cy) / uy : (minY - cy) / uy;
      if (tyEdge > 0) tHit = tHit === 0 ? tyEdge : Math.min(tHit, tyEdge);
    }
    var dist = Math.min(len, Math.max(1, tHit));
    return {
      x: Math.round(cx + ux * dist),
      y: Math.round(cy + uy * dist)
    };
  }

  function baseEyeMod(overrides) {
    var mod = {
      state: 'idle',
      open: 0.88,
      gazeX: 0,
      gazeY: 0,
      pupilScale: 0.40,
      pupilStyle: 'circle',
      slitWidth: 3,
      slitCollarPx: 0,
      slitCollarDensity: 0,
      browOffset: 0,
      sunburstScale: 0.78,
      irisTickCount: 24,
      irisCrimson: false,
      sunburstCrimson: false,
      suppressCatchlight: false,
      suppressSouthFinial: false,
      eclipseProgress: null,
      catchlightFlash: 0,
      recoilX: 0
    };
    if (overrides) {
      var keys = Object.keys(overrides);
      for (var i = 0; i < keys.length; i++) {
        mod[keys[i]] = overrides[keys[i]];
      }
    }
    return mod;
  }

  function makePlaque(geom, text, opts) {
    var o = opts || {};
    var isDotted = !!o.dotted;
    var isLethal = !!o.lethal;
    /* Wave 3 PC-03: uniform #666666 ink inside any dotted-locked plaque */
    var fg = isDotted ? PAL.ASH_MID : (o.color || PAL.STARK);
    var border = isDotted ? PAL.ASH_MID : (isLethal ? PAL.ARTERIAL : (o.borderColor || PAL.STARK));
    return {
      text: String(text),
      color: fg,
      borderColor: border,
      dotted: isDotted,
      lethal: isLethal,
      dissolveDensity: o.dissolveDensity != null ? clamp01(o.dissolveDensity) : 0,
      invertFlash: !!o.invertFlash,
      y: geom.yPlaque,
      height: geom.hPlaque,
      moatTop: geom.moatTop,
      moatPad: geom.moatPad
    };
  }

  /* --------------------------------------------------------------------------
   * 4. RITUAL (10): CHAMBER_LOAD (3000ms · 0% CRIMSON · ONE-SHOT ZERO HINTS)
   *    Anticipation [0.00..0.10] -> Channel [0.10..0.24] ->
   *    Impact [0.24..0.88] -> Settle [0.88..1.00] (Wave 3 P0-4 timing)
   * -------------------------------------------------------------------------- */
  function renderChamberLoad(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var geom = resolveGeometry(core, ctx, state);
    var p = payload || {};

    /* Wave 3 P0-4 payload normalization ({live, total} or {liveCount, blankCount}) */
    var live = p.live != null ? p.live : (p.liveCount != null ? p.liveCount : 3);
    var blank = p.blankCount != null ? p.blankCount : (p.total != null ? (p.total - live) : (p.blank != null ? p.blank : 3));
    if (!Number.isInteger(live) || !Number.isInteger(blank) || live < 0 || blank < 0) {
      throw new RangeError('CHAMBER_LOAD requires non-negative integer live/blank counts');
    }

    var k = geom.k;
    var cx = geom.cx;
    var cy = geom.cy;
    var hw = geom.hw * k;
    var hh = geom.hh * k;
    var ri = geom.ri * k;
    var eyeMod;
    var plaque = null;
    var clip = [geom.plaqueMoat];

    if (t < 0.10) {
      /* Stage 1: Anticipation — awakening from obsidian seam */
      var u = t / 0.10;
      var step4 = Math.floor(u * 4) / 4;
      var openVal = 0.00 + step4 * 0.14;
      var seamHalfW = Math.max(4 * k, Math.round((4 + (geom.hw - 4) * u) * k));

      /* Subtle Bayer-8x8 orbital awakening halo outside seam */
      fillBayerRectClipped(ctx, cx - hw, cy - hh, hw * 2, hh * 2, {
        matrix: 8, density: 0.0625, dotSize: k, fg: PAL.ASH_DARK, bg: null, clipBoxes: clip
      });
      /* Crisp 1px stark horizontal obsidian seam */
      fillRectInt(ctx, cx - seamHalfW, cy, seamHalfW * 2 + 1, k, PAL.STARK);
      /* Flanking East/West 5x5 stepped diamond finials ignite */
      diamondOutline(ctx, cx - hw - 10 * k, cy, 2 * k, PAL.STARK, k);
      diamondOutline(ctx, cx + hw + 10 * k, cy, 2 * k, PAL.STARK, k);

      eyeMod = baseEyeMod({
        state: 'idle',
        open: openVal,
        browOffset: u < 0.5 ? 2 : 0,
        sunburstScale: 0.40 + u * 0.30,
        irisTickCount: 0
      });
    } else if (t < 0.24) {
      /* Stage 2: Channel — 24-tick radial iris bloom (12 symmetric pairs) */
      var u2 = (t - 0.10) / 0.14;
      var pairsLit = Math.min(12, Math.max(1, Math.ceil(u2 * 12)));
      var ticksLit = pairsLit * 2;
      var open2 = 0.14 + Math.floor(u2 * 6) / 6 * 0.82;

      /* 24-tick radial bloom overlay (strictly 15-deg spacing, zero revolver holes) */
      var rIn = Math.round(ri * 0.74);
      var rOut = Math.round(ri * 1.02);
      for (var i = 0; i < pairsLit; i++) {
        var angA = (-Math.PI / 2) + (i * Math.PI / 12);
        var angB = (-Math.PI / 2) - (i * Math.PI / 12);
        lineInt(ctx,
          cx + Math.cos(angA) * rIn, cy + Math.sin(angA) * rIn,
          cx + Math.cos(angA) * rOut, cy + Math.sin(angA) * rOut,
          PAL.STARK, k
        );
        if (i > 0 && i < 12) {
          lineInt(ctx,
            cx + Math.cos(angB) * rIn, cy + Math.sin(angB) * rIn,
            cx + Math.cos(angB) * rOut, cy + Math.sin(angB) * rOut,
            PAL.STARK, k
          );
        }
      }

      /* 12.5% Bayer-8x8 orbital awakening ring strictly outside eyeNoStomp (Wave 7) */
      fillBayerRectClipped(ctx, geom.eyeNoStomp.x - 10 * k, geom.eyeNoStomp.y - 6 * k, geom.eyeNoStomp.w + 20 * k, geom.eyeNoStomp.h + 12 * k, {
        matrix: 8, density: 0.125, dotSize: k, fg: PAL.STARK, bg: null, clipBoxes: [geom.eyeNoStomp, geom.plaqueMoat]
      });

      /* Expanding concentric 1px meridian ring outside Eye */
      if (u2 >= 0.45) {
        var ringU = (u2 - 0.45) / 0.55;
        var ringStep = Math.floor(ringU * 4) / 4;
        var ringR = Math.round((geom.ri + 6 + ringStep * (geom.hw - geom.ri + 10)) * k);
        octagonOutline(ctx, cx, cy, ringR, PAL.STARK, k, 1, 0, [geom.eyeNoStomp, geom.plaqueMoat]);
      }

      eyeMod = baseEyeMod({
        state: 'watchful',
        open: open2,
        pupilScale: 0.30,
        sunburstScale: 0.70 + u2 * 0.22,
        irisTickCount: ticksLit
      });

      /* Plaque appears cleanly at t >= 0.18 (per prompt & P0-4) */
      if (t >= 0.18) {
        plaque = makePlaque(geom, live + ' LIVE · ' + blank + ' BLANK', {
          color: PAL.STARK, borderColor: PAL.STARK, lethal: false
        });
      }
    } else if (t <= 0.88) {
      /* Stage 3: Impact — solid unobstructed 1920ms Altar Plaque hold */
      var u3 = (t - 0.24) / 0.64;
      /* Brief 80ms octagonal collarette flash at Impact start */
      if (t < 0.28) {
        octagonOutline(ctx, cx, cy, Math.round(ri * 0.62), PAL.STARK, k);
      }
      /* Wave 3 P0-1 / AS-03: Only draw plumb-line strictly between syBot+2*k and yPlaque-2*k if k >= 2 */
      if (k >= 2 && geom.yPlaque - geom.syBot >= 4 * k) {
        lineInt(ctx, cx, geom.syBot + 2 * k, cx, geom.yPlaque - 2 * k, PAL.ASH_MID, 1, 1, 2);
      }

      eyeMod = baseEyeMod({
        state: 'watchful',
        open: 0.96,
        gazeY: 0.06,
        pupilScale: 0.32,
        sunburstScale: 0.90 - u3 * 0.06,
        irisTickCount: 24
      });

      plaque = makePlaque(geom, live + ' LIVE · ' + blank + ' BLANK', {
        color: PAL.STARK, borderColor: PAL.STARK, lethal: false
      });
    } else {
      /* Stage 4: Settle — clean Bayer-8x8 dissolve -> ZERO persistent hints */
      var u4 = (t - 0.88) / 0.12;
      eyeMod = baseEyeMod({
        state: 'idle',
        open: 0.96 - u4 * 0.08,
        gazeY: (1 - u4) * 0.06,
        pupilScale: 0.32 + u4 * 0.08,
        sunburstScale: 0.84 - u4 * 0.06,
        irisTickCount: 24
      });

      /* Dissolve cleanly across (0.88..0.96), then strictly null (zero hints) */
      if (t < 0.96) {
        var dSteps = [0.25, 0.50, 0.75, 0.875];
        var dIdx = Math.min(dSteps.length - 1, Math.floor(((t - 0.88) / 0.08) * dSteps.length));
        plaque = makePlaque(geom, live + ' LIVE · ' + blank + ' BLANK', {
          color: PAL.STARK, borderColor: PAL.STARK, lethal: false,
          dissolveDensity: dSteps[dIdx]
        });
      } else {
        plaque = null;
      }
    }

    return { eyeMod: eyeMod, plaque: plaque };
  }

  /* --------------------------------------------------------------------------
   * 5. RITUAL (11): AIMING (5000ms · #C8102E PERMITTED · ZERO BOT-TARGET LEAK)
   *    Anticipation [0.00..0.12] -> Channel [0.12..0.72] ->
   *    Impact [0.72..0.92] -> Settle [0.92..1.00]
   * -------------------------------------------------------------------------- */
  function renderAiming(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var geom = resolveGeometry(core, ctx, state);
    var p = payload || {};
    var k = geom.k;

    var shooterSeat = p.shooterSeat != null ? p.shooterSeat : (p.actor != null ? p.actor : 0);
    /* Wave 1 Privacy Gate: if targetSeat == null (live bot aiming), NEVER leak target */
    var hasTarget = (p.targetSeat != null || p.target != null);
    var targetSeat = p.targetSeat != null ? p.targetSeat : p.target;

    var shooter = resolveSeat(core, state, shooterSeat);
    var target = hasTarget ? resolveSeat(core, state, targetSeat) : null;

    /* Discrete 5-second countdown (5 -> 1) */
    var totalMs = p.totalMs > 0 ? p.totalMs : 5000;
    var remMs = p.remainingMs != null ? clamp(p.remainingMs, 0, totalMs) : Math.round((1 - t) * totalMs);
    var activeTicks = Math.max(0, Math.min(5, Math.ceil((remMs / totalMs) * 5)));

    /* Pulse cadence: 250ms in Channel, 125ms in Impact */
    var pulseHz = t >= 0.72 ? 8 : 4;
    var pulseOn = (Math.floor(t * (totalMs / 1000) * pulseHz) & 1) === 0;

    /* Gaze tracks shooter -> target (Mode A) or holds shooter (Mode B) */
    var gazeDest = (hasTarget && t >= 0.12) ? target : shooter;
    var gz = gazeToward(geom, gazeDest);

    var clipBoxes = [geom.eyeNoStomp, geom.plaqueMoat];
    var eyeMod;
    var plaqueText = activeTicks > 0 ? ('AIMING · ' + activeTicks + 'S') : 'AIMING';

    /* Wave 3 P1-2: 5 discrete 7x5 countdown chevrons strictly below Altar Plaque moat */
    var yTicks = geom.isCompact ? Math.min(geom.H - 64, geom.plaqueMoatBottom + 4 * k) : Math.min(geom.H - 8 * k, geom.plaqueMoatBottom + 4 * k);
    var tickSpacing = 14 * k;
    if (t >= 0.12 && t < 0.96) {
      for (var c = 0; c < 5; c++) {
        var tx = geom.cx + (c - 2) * tickSpacing;
        if (c < activeTicks) {
          var isFinalUrgent = (activeTicks === 1 && t >= 0.72 && pulseOn);
          drawChevronDown(
            ctx, tx, yTicks, k,
            isFinalUrgent ? PAL.STARK : PAL.ARTERIAL,
            isFinalUrgent ? PAL.ARTERIAL : PAL.STARK
          );
        } else {
          /* Extinguished elapsed tick: dotted #666666 */
          drawChevronDown(ctx, tx, yTicks, k, PAL.ASH_MID, null);
        }
      }
    }

    if (t < 0.12) {
      /* Stage 1: Anticipation — Crimson slit ignition */
      var u1 = t / 0.12;
      eyeMod = baseEyeMod({
        state: 'live',
        open: 0.88 + u1 * 0.18,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilStyle: 'lancet',
        slitWidth: 3,
        slitCollarPx: Math.max(1, Math.round(3 * u1)),
        slitCollarDensity: 0.25 + u1 * 0.25,
        sunburstScale: 0.85 + u1 * 0.20,
        irisCrimson: true,
        sunburstCrimson: true
      });
    } else if (t < 0.92) {
      /* Stage 2 (Channel) & Stage 3 (Impact) — Stepped Art Deco ray + brackets */
      var isImpact = t >= 0.72;
      var rayDest = (hasTarget && target) ? target : shooter;
      if (rayDest) {
        var start = rayStartOutsideBox(geom.cx, geom.cy, rayDest.cx, rayDest.cy, geom.eyeNoStomp);
        var endX = rayDest.cx;
        var endY = rayDest.cy;

        if (!hasTarget || !target) {
          /* Mode B (hidden bot target): short 32*k stepped crimson vector toward shooter only */
          var vx = rayDest.cx - start.x;
          var vy = rayDest.cy - start.y;
          var vLen = Math.hypot(vx, vy) || 1;
          var capLen = Math.min(vLen, 32 * k);
          endX = Math.round(start.x + (vx / vLen) * capLen);
          endY = Math.round(start.y + (vy / vLen) * capLen);
        }

        /* Outer crimson stepped ray */
        var rayThick = (isImpact ? 3 : 2) * k;
        lineInt(ctx, start.x, start.y, endX, endY, PAL.ARTERIAL, rayThick, 1, 0, clipBoxes);

        /* Inner 1px stark core (dotted marching in Channel, solid in Impact) */
        if (isImpact) {
          lineInt(ctx, start.x, start.y, endX, endY, PAL.STARK, k, 1, 0, clipBoxes);
        } else {
          lineInt(ctx, start.x, start.y, endX, endY, PAL.STARK, k, 2 * k, 4 * k, clipBoxes);
        }

        /* Stepped 5x5 crimson chevrons spaced every 24*k along ray */
        var rdx = endX - start.x;
        var rdy = endY - start.y;
        var rLen = Math.hypot(rdx, rdy);
        var stepDist = 24 * k;
        var phaseShift = Math.floor((t * 12) % 4) * (4 * k);
        for (var d = stepDist + phaseShift; d < rLen - 10 * k; d += stepDist) {
          var frac = d / (rLen || 1);
          var mx = Math.round(start.x + rdx * frac);
          var my = Math.round(start.y + rdy * frac);
          if (!pointInAnyBox(mx, my, clipBoxes)) {
            diamondOutline(ctx, mx, my, 2 * k, PAL.ARTERIAL, k, 1, 0, clipBoxes);
          }
        }
      }

      /* Target/Shooter lock brackets */
      if (hasTarget && target) {
        var pad = isImpact ? 0 : 2 * k;
        drawSteppedCornerBrackets(ctx, {
          x: target.x - pad, y: target.y - pad,
          w: target.w + pad * 2, h: target.h + pad * 2
        }, 7 * k, PAL.ARTERIAL, k);
      }
      if (shooter) {
        drawSteppedCornerBrackets(ctx, {
          x: shooter.x - 2 * k, y: shooter.y - 2 * k,
          w: shooter.w + 4 * k, h: shooter.h + 4 * k
        }, 5 * k, PAL.ASH_LIGHT, k);
      }

      if (t >= 0.88) plaqueText = 'TRIGGER LOCKED';

      eyeMod = baseEyeMod({
        state: 'live',
        open: 1.06,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilStyle: 'lancet',
        slitWidth: pulseOn ? 5 : 3,
        slitCollarPx: isImpact ? 4 : 3,
        slitCollarDensity: pulseOn ? 0.625 : 0.375,
        browOffset: isImpact ? 2 : 1,
        sunburstScale: isImpact ? 1.12 : 1.04,
        irisCrimson: true,
        sunburstCrimson: true
      });
    } else {
      /* Stage 4: Settle — taut handoff to shot */
      var u4 = (t - 0.92) / 0.08;
      if (hasTarget && u4 < 0.7) {
        var s4 = rayStartOutsideBox(geom.cx, geom.cy, target.cx, target.cy, geom.eyeNoStomp);
        var midX = Math.round(s4.x + (target.cx - s4.x) * u4);
        var midY = Math.round(s4.y + (target.cy - s4.y) * u4);
        lineInt(ctx, midX, midY, target.cx, target.cy, PAL.ARTERIAL, 2 * k, 1, 0, clipBoxes);
      }
      eyeMod = baseEyeMod({
        state: 'live',
        open: 1.06,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilStyle: 'lancet',
        slitWidth: 3,
        slitCollarPx: 3,
        slitCollarDensity: 0.50,
        browOffset: 2,
        sunburstScale: 1.05,
        irisCrimson: true,
        sunburstCrimson: true
      });
    }

    var plaque = makePlaque(geom, plaqueText, {
      color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true
    });
    return { eyeMod: eyeMod, plaque: plaque };
  }

  /* --------------------------------------------------------------------------
   * 6. RITUAL (12): SHOT_BLANK (1800ms · 0% CRIMSON · SELF-SHOT BONUS TURN)
   *    Anticipation [0.00..0.18] -> Channel [0.18..0.42] ->
   *    Impact [0.42..0.78] -> Settle [0.78..1.00]
   * -------------------------------------------------------------------------- */
  function renderShotBlank(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var geom = resolveGeometry(core, ctx, state);
    var p = payload || {};
    var k = geom.k;

    var actorSeat = p.actor != null ? p.actor : (p.shooterSeat != null ? p.shooterSeat : 0);
    var targetSeat = p.target != null ? p.target : (p.targetSeat != null ? p.targetSeat : actorSeat);
    var isSelfShot = Boolean(p.selfShot || p.bonusTurn || (p.actor != null && p.target != null && p.actor === p.target));

    var target = resolveSeat(core, state, targetSeat);
    if (!target) {
      return {
        eyeMod: baseEyeMod({ state: 'watchful', open: 0.92 }),
        plaque: makePlaque(geom, isSelfShot ? 'BLANK · BONUS TURN' : 'BLANK', { color: PAL.STARK, borderColor: PAL.STARK, lethal: false }),
        missingAnchor: true
      };
    }
    var gz = gazeToward(geom, target);
    var clipBoxes = [geom.eyeNoStomp, geom.plaqueMoat];
    var plaqueText = isSelfShot ? 'BLANK · BONUS TURN' : 'BLANK';

    var eyeMod;
    var plaque = null;

    if (t < 0.18) {
      /* Stage 1: Anticipation — dry-click iris constriction */
      var u1 = t / 0.18;
      var s1 = rayStartOutsideBox(geom.cx, geom.cy, target.cx, target.cy, geom.eyeNoStomp);
      var ex1 = Math.round(s1.x + (target.cx - s1.x) * u1);
      var ey1 = Math.round(s1.y + (target.cy - s1.y) * u1);
      lineInt(ctx, s1.x, s1.y, ex1, ey1, PAL.STARK, k, 1 * k, 2 * k, clipBoxes);

      eyeMod = baseEyeMod({
        state: 'watchful',
        open: 1.00 - u1 * 0.18,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilScale: 0.34 - u1 * 0.16,
        sunburstScale: 0.72
      });
    } else if (t < 0.42) {
      /* Stage 2: Channel — monochrome click-ripple */
      var u2 = (t - 0.18) / 0.24;
      var step6 = Math.floor(u2 * 6) / 6;
      var r1 = Math.round((geom.ri + 4 + step6 * (geom.hw - geom.ri + 18)) * k);
      var r2 = r1 - 10 * k;

      /* 12-ray rational-slope dry-click percussion needles (Wave 7 C2 distinct silhouette) */
      var needleLen = Math.round((10 + step6 * 16) * k);
      for (var ni = 0; ni < 12; ni++) {
        var sl = SLOPES[ni % SLOPES.length];
        var nMag = Math.hypot(sl[0], sl[1]) || 1;
        var sgn = ni >= 6 ? -1 : 1;
        var uxN = (sl[0] / nMag) * sgn;
        var uyN = (sl[1] / nMag) * sgn;
        var nCol = (ni & 1) === 0 ? PAL.STARK : PAL.ASH_LIGHT;
        var er0 = r1 - needleLen;
        lineInt(ctx, geom.cx + uxN * er0, geom.cy + uyN * er0, geom.cx + uxN * r1, geom.cy + uyN * r1, nCol, k, 1, 0, clipBoxes);
        var tr0 = Math.round((6 + step6 * 10) * k);
        var tr1 = tr0 + Math.round(needleLen * 0.7);
        lineInt(ctx, target.cx + uxN * tr0, target.cy + uyN * tr0, target.cx + uxN * tr1, target.cy + uyN * tr1, nCol, k, 1, 0, clipBoxes);
      }

      /* Brief 2px solid white blank beam then dotted */
      var s2 = rayStartOutsideBox(geom.cx, geom.cy, target.cx, target.cy, geom.eyeNoStomp);
      if (t < 0.26) {
        lineInt(ctx, s2.x, s2.y, target.cx, target.cy, PAL.STARK, 2 * k, 1, 0, clipBoxes);
      } else {
        lineInt(ctx, s2.x, s2.y, target.cx, target.cy, PAL.ASH_LIGHT, k, 2 * k, 3 * k, clipBoxes);
      }

      eyeMod = baseEyeMod({
        state: 'watchful',
        open: 1.02,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilScale: 0.34,
        sunburstScale: 0.92
      });

      if (t >= 0.34) {
        plaque = makePlaque(geom, plaqueText, { color: PAL.STARK, borderColor: PAL.STARK });
      }
    } else if (t < 0.78) {
      /* Stage 3: Impact — stark white diamond flash */
      var u3 = (t - 0.42) / 0.36;
      var flashActive = t < 0.54;

      if (flashActive) {
        /* 15x15 (11x11 compact) hollow stark white diamond flash on target */
        var dr = (geom.isCompact ? 5 : 7) * k;
        diamondOutline(ctx, target.cx, target.cy, dr, PAL.STARK, 2 * k, 1, 0, clipBoxes);
        if (t < 0.48) {
          diamondFill(ctx, target.cx, target.cy, 3 * k, PAL.STARK, clipBoxes);
        }
        diamondOutline(ctx, target.cx, target.cy, dr + 6 * k, PAL.ASH_MID, k, 1 * k, 2 * k, clipBoxes);
        /* 4 cardinal needle rays around target diamond */
        var nLen = (geom.isCompact ? 9 : 13) * k;
        lineInt(ctx, target.cx, target.cy - dr - 2 * k, target.cx, target.cy - dr - nLen, PAL.STARK, k, 1, 0, clipBoxes);
        lineInt(ctx, target.cx, target.cy + dr + 2 * k, target.cx, target.cy + dr + nLen, PAL.STARK, k, 1, 0, clipBoxes);
        lineInt(ctx, target.cx - dr - 2 * k, target.cy, target.cx - dr - nLen, target.cy, PAL.STARK, k, 1, 0, clipBoxes);
        lineInt(ctx, target.cx + dr + 2 * k, target.cy, target.cx + dr + nLen, target.cy, PAL.STARK, k, 1, 0, clipBoxes);
      } else if (t < 0.70) {
        /* Stepped echo diamond */
        diamondOutline(ctx, target.cx, target.cy, (geom.isCompact ? 4 : 5) * k, PAL.ASH_LIGHT, k, 1, 0, clipBoxes);
      }

      /* Self-shot Bonus Turn halo pulse */
      if (isSelfShot && ((t >= 0.46 && t < 0.56) || (t >= 0.62 && t < 0.72))) {
        var off = Math.round(target.w * 0.55);
        /* 3-stepped Art Deco bonus-turn crown pediment */
        fillRectInt(ctx, target.cx - 12 * k, target.y - 4 * k, 24 * k, k, PAL.STARK);
        fillRectInt(ctx, target.cx - 8 * k, target.y - 6 * k, 16 * k, k, PAL.STARK);
        fillRectInt(ctx, target.cx - 4 * k, target.y - 8 * k, 8 * k, k, PAL.STARK);
        diamondFill(ctx, target.cx - off, target.cy - off, 2 * k, PAL.STARK, clipBoxes);
        diamondFill(ctx, target.cx + off, target.cy - off, 2 * k, PAL.STARK, clipBoxes);
        diamondFill(ctx, target.cx - off, target.cy + off, 2 * k, PAL.STARK, clipBoxes);
        diamondFill(ctx, target.cx + off, target.cy + off, 2 * k, PAL.STARK, clipBoxes);
      }

      eyeMod = baseEyeMod({
        state: 'watchful',
        open: 0.94,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilScale: 0.34,
        sunburstScale: 0.88 - u3 * 0.06,
        catchlightFlash: flashActive ? 1 : 0
      });

      plaque = makePlaque(geom, plaqueText, { color: PAL.STARK, borderColor: PAL.STARK });
    } else {
      /* Stage 4: Settle — monochrome relaxation */
      var u4 = (t - 0.78) / 0.22;
      eyeMod = baseEyeMod({
        state: 'idle',
        open: 0.94 - u4 * 0.06,
        gazeX: gz.gx * (1 - u4),
        gazeY: gz.gy * (1 - u4),
        pupilScale: 0.34 + u4 * 0.06,
        sunburstScale: 0.82 - u4 * 0.04
      });

      if (t < 0.86) {
        plaque = makePlaque(geom, plaqueText, { color: PAL.STARK, borderColor: PAL.STARK });
      } else if (t < 0.96) {
        plaque = makePlaque(geom, plaqueText, {
          color: PAL.STARK, borderColor: PAL.STARK,
          dissolveDensity: t < 0.91 ? 0.375 : 0.75
        });
      }
    }

    return { eyeMod: eyeMod, plaque: plaque };
  }

  /* --------------------------------------------------------------------------
   * 7. SHARED SOUL_CLAIMED OVERLAY HELPER (BAYER-8x8 SHROUD + VERDICT SLASH + EMBERS)
   * -------------------------------------------------------------------------- */
  function drawSoulClaimedSequence(ctx, geom, target, u, seed, clipBoxes) {
    var k = geom.k;
    var rx = target.x;
    var ry = target.y;
    var rw = target.w;
    var rh = target.h;

    /* 1. Bayer-8x8 Mourning Shroud (descends in 6 horizontal bands to 62.5% = 40/64) */
    var shroudProg = clamp01(u / 0.28);
    var bands = Math.max(1, Math.ceil(shroudProg * 6));
    var shroudH = Math.round((bands / 6) * rh);
    var shroudDensity = u < 0.12 ? 0.25 : (u < 0.22 ? 0.50 : 0.625);
    fillBayerRectClipped(ctx, rx, ry, rw, shroudH, {
      matrix: 4, density: shroudDensity, dotSize: k, fg: PAL.ABYSS, bg: null, clipBoxes: clipBoxes
    });

    /* Fractured 1px dotted #666666 locked border on fallen reliquary */
    if (u >= 0.18) {
      strokeRectInt(ctx, rx, ry, rw, rh, PAL.ASH_MID, k, 1 * k, 2 * k, clipBoxes);
    }

    /* 2. 2px #C8102E Diagonal Verdict Slash (top-left -> bottom-right) */
    if (u >= 0.22) {
      var slashProg = clamp01((u - 0.22) / 0.16);
      var sx0 = rx + 4 * k;
      var sy0 = ry + 4 * k;
      var sx1 = rx + rw - 5 * k;
      var sy1 = ry + rh - 5 * k;
      var curX = Math.round(sx0 + (sx1 - sx0) * slashProg);
      var curY = Math.round(sy0 + (sy1 - sy0) * slashProg);

      /* 1px #000000 shadow undercut for razor contrast */
      lineInt(ctx, sx0, sy0 + 2 * k, curX, curY + 2 * k, PAL.ABYSS, k, 1, 0, clipBoxes);
      /* 2px #C8102E verdict slash + 1px #FFFFFF razor top glint */
      lineInt(ctx, sx0, sy0, curX, curY, PAL.ARTERIAL, 2 * k, 1, 0, clipBoxes);
      lineInt(ctx, sx0, sy0 - k, curX, curY - k, PAL.STARK, 1, 1, 0, clipBoxes);

      /* Leading 5x5 stark white spark at slash tip */
      if (slashProg < 1) {
        diamondFill(ctx, curX, curY, 2 * k, PAL.STARK, clipBoxes);
      }
    }

    /* 3. Rising 1-Bit Soul Pixel Embers (14 deterministic particles, zero alpha) */
    if (u >= 0.42 && u < 0.98) {
      var emberBase = (u - 0.42) / 0.56;
      for (var i = 0; i < 14; i++) {
        var h1 = hashInt(seed + i * 7 + 13);
        var h2 = hashInt(seed + i * 19 + 37);
        var delay = (h1 % 30) / 100; /* stagger 0..0.29 */
        var localT = (emberBase - delay) / (1 - delay);
        if (localT < 0 || localT >= 0.92) continue;

        var spanW = Math.max(4, rw - 12 * k);
        var startX = rx + 6 * k + (h1 % spanW);
        var riseDist = (36 + (h2 % 37)) * k;
        var dy = Math.round(riseDist * localT);
        var driftStep = Math.floor(dy / (8 * k));
        var drift = ((hashInt(seed + i * 31 + driftStep) % 3) - 1) * k;
        var ex = startX + drift;
        var ey = (ry + rh - 8 * k) - dy;

        if (pointInAnyBox(ex, ey, clipBoxes)) continue;

        if (localT < 0.35) {
          /* 3x3 hollow stark white diamond */
          diamondOutline(ctx, ex, ey, k, PAL.STARK, k, 1, 0, clipBoxes);
        } else if (localT < 0.70) {
          /* 2x2 solid stark white square */
          plotPx(ctx, ex, ey, 2 * k, PAL.STARK, clipBoxes);
        } else {
          /* 1x1 muted ash pixel before vanishing */
          plotPx(ctx, ex, ey, k, PAL.ASH_LIGHT, clipBoxes);
        }
      }
    }
  }

  /* --------------------------------------------------------------------------
   * 8. RITUAL (13a): SHOT_LIVE (2200ms · #C8102E PERMITTED)
   *    Anticipation [0.00..0.16] -> Channel [0.16..0.44] ->
   *    Impact [0.44..0.78] -> Settle [0.78..1.00]
   *    Also supports inline soulClaimed sub-stage if payload.soulClaimed === true.
   * -------------------------------------------------------------------------- */
  function renderShotLive(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var geom = resolveGeometry(core, ctx, state);
    var p = payload || {};
    var k = geom.k;

    var targetSeat = p.target != null ? p.target : (p.targetSeat != null ? p.targetSeat : 2);
    var target = resolveSeat(core, state, targetSeat);
    if (!target) {
      return {
        eyeMod: baseEyeMod({ state: 'live', open: 1.04, irisCrimson: true }),
        plaque: makePlaque(geom, 'LIVE', { color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true }),
        missingAnchor: true
      };
    }
    var gz = gazeToward(geom, target);
    var isPoisoned = Boolean(p.poisoned || p.venom);
    var isSoulClaimed = Boolean(p.soulClaimed);
    var seed = (Number(targetSeat) || 2) * 977 + (Number(p.actor) || 0) * 131 + 1301;
    var clipBoxes = [geom.eyeNoStomp, geom.plaqueMoat];

    var livePlaqueText = isPoisoned ? 'LIVE · VENOM' : 'LIVE · -1 GRACE';
    var eyeMod;
    var plaque = null;

    if (t < 0.16) {
      /* Stage 1: Anticipation — crimson lancet flare */
      var u1 = t / 0.16;
      /* Wave 3 AS-03: Upper crosshair spike only (never stab below syBot into plaque!) */
      var spikeH = Math.round(12 * k * u1);
      lineInt(ctx, geom.cx, geom.nyTop - 2 * k, geom.cx, geom.nyTop - 2 * k - spikeH, PAL.STARK, k, 1, 0, clipBoxes);

      eyeMod = baseEyeMod({
        state: 'live',
        open: 1.06,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilStyle: 'lancet',
        slitWidth: 3,
        slitCollarPx: Math.round(3 + u1 * 3),
        slitCollarDensity: 0.50 + u1 * 0.25,
        browOffset: 2,
        sunburstScale: 1.05 + u1 * 0.10,
        irisCrimson: true,
        sunburstCrimson: true
      });
    } else if (t < 0.44) {
      /* Stage 2: Channel — jagged stepped #C8102E judgment lance */
      var u2 = (t - 0.16) / 0.28;
      var reach = clamp01(u2 / 0.42);
      var start = rayStartOutsideBox(geom.cx, geom.cy, target.cx, target.cy, geom.eyeNoStomp);
      var dx = target.cx - start.x;
      var dy = target.cy - start.y;
      var len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len;
      var ny = dx / len;

      /* Build 7-segment deterministic jagged Art Deco polyline */
      var segs = 7;
      var pts = [];
      for (var i = 0; i <= segs; i++) {
        var frac = (i / segs) * reach;
        var disp = (i === 0 || i === segs) ? 0 : (((hashInt(seed + i * 17) % 3) - 1) * 5 * k);
        pts.push([
          Math.round(start.x + dx * frac + nx * disp),
          Math.round(start.y + dy * frac + ny * disp)
        ]);
      }

      /* 3px crimson body + 1px stark white spine */
      for (var j = 0; j < segs; j++) {
        lineInt(ctx, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1], PAL.ARTERIAL, 3 * k, 1, 0, clipBoxes);
        lineInt(ctx, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1], PAL.STARK, k, 1, 0, clipBoxes);
      }

      /* 6 orthogonal impact sparks once lance hits target */
      if (reach >= 1) {
        var spU = clamp01((u2 - 0.42) / 0.58);
        for (var s = 0; s < 6; s++) {
          var slope = SLOPES[(hashInt(seed + s * 29) % SLOPES.length)];
          var sDist = Math.round((6 + spU * 18) * k);
          var sl = Math.hypot(slope[0], slope[1]) || 1;
          var sx = Math.round(target.cx + (slope[0] / sl) * sDist);
          var sy = Math.round(target.cy + (slope[1] / sl) * sDist);
          plotPx(ctx, sx, sy, 2 * k, (s & 1) === 0 ? PAL.ARTERIAL : PAL.STARK, clipBoxes);
        }
      }

      var recoil = (t >= 0.21 && t < 0.27) ? (((Math.floor(t * 60) & 1) === 0) ? 2 * k : -2 * k) : 0;
      eyeMod = baseEyeMod({
        state: 'live',
        open: 1.06,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilStyle: 'lancet',
        slitWidth: 5,
        slitCollarPx: 5,
        slitCollarDensity: 0.75,
        browOffset: 2,
        sunburstScale: 1.15,
        irisCrimson: true,
        sunburstCrimson: true,
        recoilX: recoil
      });

      if (t >= 0.28) {
        plaque = makePlaque(geom, livePlaqueText, {
          color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true
        });
      }
    } else if (t < 0.78) {
      /* Stage 3: Impact — sustained jagged #C8102E judgment lance + plasma sheath + stepped shockwave (P0-V3) */
      var u3 = (t - 0.44) / 0.34;
      var step5 = Math.floor(u3 * 5) / 5;
      if (t < 0.74) {
        var stImp = rayStartOutsideBox(geom.cx, geom.cy, target.cx, target.cy, geom.eyeNoStomp);
        var dxI = target.cx - stImp.x;
        var dyI = target.cy - stImp.y;
        var lenI = Math.hypot(dxI, dyI) || 1;
        var nxI = -dyI / lenI;
        var nyI = dxI / lenI;
        var ptsI = [];
        for (var ii = 0; ii <= 7; ii++) {
          var frI = ii / 7;
          var dpI = (ii === 0 || ii === 7) ? 0 : (((hashInt(seed + ii * 17) % 3) - 1) * 5 * k);
          ptsI.push([Math.round(stImp.x + dxI * frI + nxI * dpI), Math.round(stImp.y + dyI * frI + nyI * dpI)]);
        }
        for (var jj = 0; jj < 7; jj++) {
          lineInt(ctx, ptsI[jj][0], ptsI[jj][1], ptsI[jj + 1][0], ptsI[jj + 1][1], PAL.ARTERIAL, 3 * k, 1, 0, clipBoxes);
          lineInt(ctx, ptsI[jj][0], ptsI[jj][1], ptsI[jj + 1][0], ptsI[jj + 1][1], PAL.STARK, k, 1, 0, clipBoxes);
          var mxP = (ptsI[jj][0] + ptsI[jj + 1][0]) >> 1;
          var myP = (ptsI[jj][1] + ptsI[jj + 1][1]) >> 1;
          fillBayerRectClipped(ctx, mxP - 4 * k, myP - 4 * k, 8 * k, 8 * k, {
            matrix: 8, density: 0.375, dotSize: k, fg: PAL.ARTERIAL, bg: null, clipBoxes: clipBoxes
          });
        }
      }
      var padOut = Math.round((4 + step5 * 18) * k);
      var padIn = Math.max(2 * k, padOut - 6 * k);

      strokeRectInt(ctx, target.x - padOut, target.y - padOut, target.w + padOut * 2, target.h + padOut * 2, PAL.ARTERIAL, 2 * k, 1, 0, clipBoxes);
      strokeRectInt(ctx, target.x - padIn, target.y - padIn, target.w + padIn * 2, target.h + padIn * 2, PAL.STARK, k, 1 * k, 2 * k, clipBoxes);

      /* Outer stage monumental frame crimson shockwave pulse */
      if (t < 0.64) {
        var inset = geom.W >= 760 ? 24 : 16;
        var pulseArm = Math.round(24 + u3 * (Math.min(geom.W, geom.H) * 0.25));
        drawSteppedCornerBrackets(ctx, {
          x: inset, y: inset, w: geom.W - inset * 2, h: geom.H - inset * 2
        }, pulseArm, PAL.ARTERIAL, 2);
      }

      /* Optional inline SOUL_CLAIMED sub-stage when payload.soulClaimed === true */
      if (isSoulClaimed && t >= 0.50) {
        drawSoulClaimedSequence(ctx, geom, target, (t - 0.50) / 0.50, seed, clipBoxes);
      }

      eyeMod = baseEyeMod({
        state: 'live',
        open: t < 0.52 ? 0.92 : 1.00,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilStyle: 'lancet',
        slitWidth: 3,
        slitCollarPx: 4,
        slitCollarDensity: 0.625,
        browOffset: 2,
        sunburstScale: 1.06,
        irisCrimson: true,
        sunburstCrimson: true
      });

      plaque = makePlaque(geom, (isSoulClaimed && t >= 0.56) ? 'SOUL CLAIMED' : livePlaqueText, {
        color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true
      });
    } else {
      /* Stage 4: Settle — crimson cool-down (or hold live if chaining to SOUL_CLAIMED) */
      var u4 = (t - 0.78) / 0.22;
      if (isSoulClaimed) {
        drawSoulClaimedSequence(ctx, geom, target, (t - 0.50) / 0.50, seed, clipBoxes);
      } else if (t < 0.88) {
        var s4 = rayStartOutsideBox(geom.cx, geom.cy, target.cx, target.cy, geom.eyeNoStomp);
        lineInt(ctx, s4.x, s4.y, target.cx, target.cy, PAL.ASH_DARK, k, 3 * k, 5 * k, clipBoxes);
      }

      var holdLive = Boolean(p.killed && !isSoulClaimed);
      eyeMod = baseEyeMod({
        state: holdLive ? 'live' : (u4 < 0.65 ? 'live' : 'watchful'),
        open: holdLive ? 1.00 : (1.00 - u4 * 0.12),
        gazeX: gz.gx * (holdLive ? 1 : (1 - u4)),
        gazeY: gz.gy * (holdLive ? 1 : (1 - u4)),
        pupilStyle: (holdLive || u4 < 0.65) ? 'lancet' : 'circle',
        slitWidth: 3,
        slitCollarPx: holdLive ? 3 : Math.round((1 - u4) * 3),
        slitCollarDensity: holdLive ? 0.50 : Math.max(0, 0.50 * (1 - u4)),
        browOffset: holdLive ? 2 : Math.round((1 - u4) * 2),
        sunburstScale: holdLive ? 1.00 : (1.00 - u4 * 0.22),
        irisCrimson: holdLive || u4 < 0.65,
        sunburstCrimson: holdLive || u4 < 0.45
      });

      if (t < 0.84) {
        plaque = makePlaque(geom, isSoulClaimed ? 'SOUL CLAIMED' : livePlaqueText, {
          color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true
        });
      } else if (t < 0.96) {
        plaque = makePlaque(geom, isSoulClaimed ? 'SOUL CLAIMED' : livePlaqueText, {
          color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true,
          dissolveDensity: t < 0.90 ? 0.375 : 0.75
        });
      }
    }

    return { eyeMod: eyeMod, plaque: plaque };
  }

  /* --------------------------------------------------------------------------
   * 9. RITUAL (13b): SOUL_CLAIMED (2600ms · DEDICATED FULL-BUDGET ELIMINATION)
   *    Anticipation [0.00..0.22] -> Channel [0.22..0.48] ->
   *    Impact [0.48..0.84] -> Settle [0.84..1.00]
   * -------------------------------------------------------------------------- */
  function renderSoulClaimed(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var geom = resolveGeometry(core, ctx, state);
    var p = payload || {};

    var targetSeat = p.target != null ? p.target : (p.targetSeat != null ? p.targetSeat : 2);
    var target = resolveSeat(core, state, targetSeat);
    if (!target) {
      return {
        eyeMod: baseEyeMod({ state: 'live', open: 1.00, irisCrimson: true }),
        plaque: makePlaque(geom, 'SOUL CLAIMED', { color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true }),
        missingAnchor: true
      };
    }
    var gz = gazeToward(geom, target);
    var seed = (Number(targetSeat) || 2) * 1423 + 901;
    var clipBoxes = [geom.eyeNoStomp, geom.plaqueMoat];

    drawSoulClaimedSequence(ctx, geom, target, t, seed, clipBoxes);

    var eyeMod;
    var plaque = null;

    if (t < 0.22) {
      eyeMod = baseEyeMod({
        state: 'live',
        open: 0.96,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilStyle: 'lancet',
        slitWidth: 3,
        slitCollarPx: 3,
        slitCollarDensity: 0.50,
        browOffset: 3,
        sunburstScale: 0.95,
        irisCrimson: true,
        sunburstCrimson: true
      });
    } else if (t < 0.48) {
      eyeMod = baseEyeMod({
        state: 'live',
        open: 0.96,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilStyle: 'lancet',
        slitWidth: 3,
        slitCollarPx: 4,
        slitCollarDensity: 0.625,
        browOffset: 3,
        sunburstScale: (t >= 0.26 && t < 0.34) ? 1.12 : 0.98,
        irisCrimson: true,
        sunburstCrimson: true
      });
      if (t >= 0.28) {
        plaque = makePlaque(geom, 'SOUL CLAIMED', {
          color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true
        });
      }
    } else if (t < 0.84) {
      var u3 = (t - 0.48) / 0.36;
      eyeMod = baseEyeMod({
        state: 'live',
        open: 1.04,
        gazeX: gz.gx,
        gazeY: gz.gy,
        pupilStyle: 'lancet',
        slitWidth: 3,
        slitCollarPx: 4,
        slitCollarDensity: 0.625,
        browOffset: 2,
        sunburstScale: 1.08,
        irisCrimson: true,
        sunburstCrimson: true
      });
      plaque = makePlaque(geom, 'SOUL CLAIMED', {
        color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true
      });
    } else {
      var u4 = (t - 0.84) / 0.16;
      eyeMod = baseEyeMod({
        state: 'idle',
        open: 0.88,
        gazeX: gz.gx * (1 - u4),
        gazeY: gz.gy * (1 - u4),
        pupilScale: 0.40,
        browOffset: Math.round((1 - u4) * 2),
        sunburstScale: 0.78,
        irisCrimson: false,
        sunburstCrimson: false
      });
      if (t < 0.88) {
        plaque = makePlaque(geom, 'SOUL CLAIMED', {
          color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true
        });
      } else if (t < 0.97) {
        plaque = makePlaque(geom, 'SOUL CLAIMED', {
          color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true,
          dissolveDensity: t < 0.92 ? 0.375 : 0.75
        });
      }
    }

    return { eyeMod: eyeMod, plaque: plaque };
  }

  /* --------------------------------------------------------------------------
   * 10. RITUAL (14): TRADE_EXCHANGE (2000ms · 0% CRIMSON · FULCRUM BELOW EYE)
   *     Anticipation [0.00..0.22] -> Channel [0.22..0.54] ->
   *     Impact [0.54..0.84] -> Settle [0.84..1.00]
   *     Wave 3 P0-2 / AS-05: Fulcrum strictly below Altar Plaque moat.
   *     Wave 3 PC-03: TRADE SEVERED uses uniform #666666 ink inside dotted frame.
   * -------------------------------------------------------------------------- */
  function renderTradeExchange(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var geom = resolveGeometry(core, ctx, state);
    var p = payload || {};
    var k = geom.k;

    var seatAId = p.seatA != null ? p.seatA : (p.actor != null ? p.actor : 0);
    var seatBId = p.seatB != null ? p.seatB : (p.target != null ? p.target : 1);
    /* Wave 3 P0-2 outcome normalization */
    var outcome = p.outcome || (p.accepted === false ? 'declined' : 'accepted');
    var isDeclined = (outcome === 'declined' || outcome === 'cancelled');

    /* Fail-closed privacy gate (Wave 8 P1-01): declined/cancelled is strictly parties-only */
    var viewer = Number.isInteger(p.viewerSeat) ? p.viewerSeat : (state && Number.isInteger(state.viewerSeat) ? state.viewerSeat : null);
    var allowPreview = Boolean(p.forcePreview && state && state.mode === 'eyelab');
    if (isDeclined && !allowPreview && (viewer === null || (viewer !== seatAId && viewer !== seatBId))) {
      return { eyeMod: baseEyeMod({ state: 'idle' }), plaque: null, suppressed: true };
    }

    var seatA = resolveSeat(core, state, seatAId);
    var seatB = resolveSeat(core, state, seatBId);
    if (!seatA || !seatB) {
      return {
        eyeMod: baseEyeMod({ state: 'watchful', open: 0.92 }),
        plaque: makePlaque(geom, 'EXCHANGE', { color: PAL.STARK, borderColor: PAL.STARK, lethal: false }),
        missingAnchor: true
      };
    }

    /* Wave 3 P0-2 / AS-05: Diamond fulcrum strictly below Eye AND below plaque moat */
    var rf = (geom.isCompact ? 7 : 9) * k;
    var yFulcrum = geom.isCompact ? Math.min(geom.H - 72, geom.plaqueMoatBottom + rf + 2 * k) : Math.min(geom.H - rf - 4 * k, geom.plaqueMoatBottom + rf + 2 * k);
    var fx = geom.cx;
    var fy = yFulcrum;

    /* Symmetrical twin thread routing around Eye and Altar Plaque moat */
    var leftPierX = geom.eyeNoStomp.x - 2 * k;
    var rightPierX = geom.eyeNoStomp.x + geom.eyeNoStomp.w + 2 * k;
    var pierY = geom.cy + Math.round(geom.hh * k * 0.5);
    var skirtLeftX = Math.min(leftPierX, geom.plaqueMoat.x - 4 * k);
    var skirtRightX = Math.max(rightPierX, geom.plaqueMoat.x + geom.plaqueMoat.w + 4 * k);

    var clipBoxes = [geom.eyeNoStomp, geom.plaqueMoat];
    var seed = (Number(seatAId) || 0) * 313 + (Number(seatBId) || 1) * 617 + 1401;
    var eyeMod;
    var plaque = null;

    if (t < 0.22) {
      /* Stage 1: Anticipation — twin symmetrical dotted threads emerge toward fulcrum */
      var u1 = t / 0.22;
      var ly = Math.round(pierY + (fy - pierY) * u1);
      lineInt(ctx, leftPierX, pierY, skirtLeftX, Math.min(ly, fy), PAL.ASH_LIGHT, k, 2 * k, 2 * k, clipBoxes);
      lineInt(ctx, rightPierX, pierY, skirtRightX, Math.min(ly, fy), PAL.ASH_LIGHT, k, 2 * k, 2 * k, clipBoxes);
      if (u1 > 0.5) {
        var u1b = (u1 - 0.5) / 0.5;
        lineInt(ctx, skirtLeftX, fy, Math.round(skirtLeftX + (fx - rf - skirtLeftX) * u1b), fy, PAL.ASH_LIGHT, k, 2 * k, 2 * k, clipBoxes);
        lineInt(ctx, skirtRightX, fy, Math.round(skirtRightX + (fx + rf - skirtRightX) * u1b), fy, PAL.ASH_LIGHT, k, 2 * k, 2 * k, clipBoxes);
      }
      /* Seed diamond */
      diamondOutline(ctx, fx, fy, Math.max(2 * k, Math.round(rf * 0.35)), PAL.ASH_MID, k, 1, 0, clipBoxes);

      eyeMod = baseEyeMod({ state: 'watchful', open: 0.96, gazeY: 0.14, pupilScale: 0.32 });
      plaque = makePlaque(geom, 'EXCHANGE', { color: PAL.STARK, borderColor: PAL.ASH_LIGHT });
    } else if (t < 0.54) {
      /* Stage 2: Channel — twin luminous threads cross Art Deco diamond fulcrum to both seats */
      var u2 = (t - 0.22) / 0.32;
      /* Eye -> Fulcrum rails */
      lineInt(ctx, leftPierX, pierY, skirtLeftX, fy, PAL.STARK, k, 1, 0, clipBoxes);
      lineInt(ctx, skirtLeftX, fy, fx - rf, fy, PAL.STARK, k, 1, 0, clipBoxes);
      lineInt(ctx, rightPierX, pierY, skirtRightX, fy, PAL.STARK, k, 1, 0, clipBoxes);
      lineInt(ctx, skirtRightX, fy, fx + rf, fy, PAL.STARK, k, 1, 0, clipBoxes);

      /* Fulcrum -> Traders (parallel twin threads offset ±2*k) */
      var ax = Math.round((fx - rf) + (seatA.cx - (fx - rf)) * u2);
      var ay = Math.round(fy + (seatA.cy - fy) * u2);
      var bx = Math.round((fx + rf) + (seatB.cx - (fx + rf)) * u2);
      var by = Math.round(fy + (seatB.cy - fy) * u2);
      lineInt(ctx, fx - rf, fy - 2 * k, ax, ay - 2 * k, PAL.STARK, k, 1, 0, clipBoxes);
      lineInt(ctx, fx - rf, fy + 2 * k, ax, ay + 2 * k, PAL.ASH_MID, k, 1, 0, clipBoxes);
      lineInt(ctx, fx + rf, fy - 2 * k, bx, by - 2 * k, PAL.STARK, k, 1, 0, clipBoxes);
      lineInt(ctx, fx + rf, fy + 2 * k, bx, by + 2 * k, PAL.ASH_MID, k, 1, 0, clipBoxes);

      /* Art Deco diamond fulcrum with Bayer-4x4 interior */
      var curRf = Math.round(rf * (0.45 + u2 * 0.55));
      fillBayerRectClipped(ctx, fx - (curRf >> 1), fy - (curRf >> 1), curRf, curRf, {
        matrix: 4, density: 0.25, dotSize: k, fg: PAL.ASH_DARK, bg: null, clipBoxes: clipBoxes
      });
      diamondOutline(ctx, fx, fy, curRf, PAL.STARK, k, 1, 0, clipBoxes);

      /* Synchronous luminous exchange beads converging on fulcrum */
      var beadA_x = Math.round(seatA.cx + (fx - seatA.cx) * u2);
      var beadA_y = Math.round(seatA.cy + (fy - seatA.cy) * u2);
      var beadB_x = Math.round(seatB.cx + (fx - seatB.cx) * u2);
      var beadB_y = Math.round(seatB.cy + (fy - seatB.cy) * u2);
      diamondFill(ctx, beadA_x, beadA_y, 2 * k, PAL.STARK, clipBoxes);
      diamondFill(ctx, beadB_x, beadB_y, 2 * k, PAL.STARK, clipBoxes);

      var gzCh = u2 < 0.45 ? gazeToward(geom, seatA) : (u2 < 0.85 ? gazeToward(geom, seatB) : { gx: 0, gy: 0.14 });
      eyeMod = baseEyeMod({ state: 'watchful', open: 0.96, gazeX: gzCh.gx, gazeY: gzCh.gy, pupilScale: 0.30 });
      plaque = makePlaque(geom, 'EXCHANGE', { color: PAL.STARK, borderColor: PAL.STARK });
    } else if (t < 0.84) {
      /* Stage 3: Impact — Branch A (accepted geometric seal) vs Branch B (declined severed shards) */
      var u3 = (t - 0.54) / 0.30;
      if (!isDeclined) {
        /* Accepted: taut twin rails + interlocking double-stepped geometric seal */
        lineInt(ctx, fx - rf, fy - 2 * k, seatA.cx, seatA.cy - 2 * k, PAL.STARK, k, 1, 0, clipBoxes);
        lineInt(ctx, fx - rf, fy + 2 * k, seatA.cx, seatA.cy + 2 * k, PAL.STARK, k, 1, 0, clipBoxes);
        lineInt(ctx, fx + rf, fy - 2 * k, seatB.cx, seatB.cy - 2 * k, PAL.STARK, k, 1, 0, clipBoxes);
        lineInt(ctx, fx + rf, fy + 2 * k, seatB.cx, seatB.cy + 2 * k, PAL.STARK, k, 1, 0, clipBoxes);

        diamondFill(ctx, fx, fy, rf, PAL.ABYSS, clipBoxes);
        diamondOutline(ctx, fx, fy, rf, PAL.STARK, 2 * k, 1, 0, clipBoxes);
        var sqR = Math.max(3 * k, Math.round(rf * 0.48));
        strokeRectInt(ctx, fx - sqR, fy - sqR, sqR * 2 + 1, sqR * 2 + 1, PAL.STARK, k, 1, 0, clipBoxes);
        /* Central cross + 4 cardinal lock ticks */
        lineInt(ctx, fx - sqR + k, fy, fx + sqR - k, fy, PAL.STARK, k, 1, 0, clipBoxes);
        lineInt(ctx, fx, fy - sqR + k, fx, fy + sqR - k, PAL.STARK, k, 1, 0, clipBoxes);
        var tickL = 4 * k;
        lineInt(ctx, fx, fy - rf - 2 * k, fx, fy - rf - 2 * k - tickL, PAL.STARK, k, 1, 0, clipBoxes);
        lineInt(ctx, fx, fy + rf + 2 * k, fx, fy + rf + 2 * k + tickL, PAL.STARK, k, 1, 0, clipBoxes);
        lineInt(ctx, fx - rf - 2 * k, fy, fx - rf - 2 * k - tickL, fy, PAL.STARK, k, 1, 0, clipBoxes);
        lineInt(ctx, fx + rf + 2 * k, fy, fx + rf + 2 * k + tickL, fy, PAL.STARK, k, 1, 0, clipBoxes);

        /* Outward diamond pulse */
        if (u3 < 0.5) {
          diamondOutline(ctx, fx, fy, rf + Math.round((u3 / 0.5) * 12 * k), PAL.STARK, k, 1, 0, clipBoxes);
        }

        var blinkOpen = (u3 > 0.15 && u3 < 0.45) ? 0.40 : 0.94;
        eyeMod = baseEyeMod({ state: 'watchful', open: blinkOpen, gazeY: 0.14, pupilScale: 0.34 });
        plaque = makePlaque(geom, 'TRADE SEALED', { color: PAL.STARK, borderColor: PAL.STARK });
      } else {
        /* Declined: fulcrum splits along vertical obsidian cleavage + 12 severed pixel shards */
        var split = Math.max(2 * k, Math.round((2 + Math.floor(u3 * 3) * 2) * k));
        /* Left half of fractured diamond */
        lineInt(ctx, fx - split, fy - rf, fx - split - rf, fy, PAL.ASH_MID, k, 1, 0, clipBoxes);
        lineInt(ctx, fx - split - rf, fy, fx - split, fy + rf, PAL.ASH_MID, k, 1, 0, clipBoxes);
        /* Right half of fractured diamond */
        lineInt(ctx, fx + split, fy - rf, fx + split + rf, fy, PAL.ASH_MID, k, 1, 0, clipBoxes);
        lineInt(ctx, fx + split + rf, fy, fx + split, fy + rf, PAL.ASH_MID, k, 1, 0, clipBoxes);

        /* Recoiling dotted thread stubs */
        var stubFrac = Math.max(0.25, 1 - u3 * 0.65);
        var sxA = Math.round(seatA.cx + ((fx - 12 * k) - seatA.cx) * stubFrac);
        var syA = Math.round(seatA.cy + (fy - seatA.cy) * stubFrac);
        var sxB = Math.round(seatB.cx + ((fx + 12 * k) - seatB.cx) * stubFrac);
        var syB = Math.round(seatB.cy + (fy - seatB.cy) * stubFrac);
        lineInt(ctx, seatA.cx, seatA.cy, sxA, syA, PAL.ASH_MID, k, 1 * k, 2 * k, clipBoxes);
        lineInt(ctx, seatB.cx, seatB.cy, sxB, syB, PAL.ASH_MID, k, 1 * k, 2 * k, clipBoxes);

        /* 12 deterministic severed pixel shards */
        for (var sh = 0; sh < 12; sh++) {
          var sl = SLOPES[hashInt(seed + sh * 23) % SLOPES.length];
          var slLen = Math.hypot(sl[0], sl[1]) || 1;
          var dist = Math.round((6 + (hashInt(seed + sh * 11) % 22) * u3) * k);
          var shx = Math.round(fx + (sl[0] / slLen) * dist * ((sh & 1) === 0 ? 1 : -1));
          var shy = Math.round(fy + (sl[1] / slLen) * dist);
          var shColor = u3 > 0.72 ? PAL.ASH_DARK : ((sh % 3 === 0) ? PAL.STARK : PAL.ASH_MID);
          var shSize = u3 > 0.72 ? k : 2 * k;
          plotPx(ctx, shx, shy, shSize, shColor, clipBoxes);
        }

        eyeMod = baseEyeMod({
          state: 'watchful', open: 1.00, gazeY: 0.14, pupilScale: 0.22,
          recoilX: u3 < 0.25 ? (((Math.floor(u3 * 24) & 1) === 0) ? k : -k) : 0
        });
        /* Wave 3 PC-03: uniform #666666 ink inside 1px dotted #666666 frame */
        plaque = makePlaque(geom, 'TRADE SEVERED', {
          color: PAL.ASH_MID, borderColor: PAL.ASH_MID, dotted: true
        });
      }
    } else {
      /* Stage 4: Settle — Bayer-8x8 dissolve */
      var u4 = (t - 0.84) / 0.16;
      eyeMod = baseEyeMod({
        state: 'idle',
        open: 0.94 - u4 * 0.06,
        gazeY: (1 - u4) * 0.14,
        pupilScale: 0.34 + u4 * 0.06
      });
      if (t < 0.96) {
        plaque = makePlaque(geom, isDeclined ? 'TRADE SEVERED' : 'TRADE SEALED', {
          color: isDeclined ? PAL.ASH_MID : PAL.STARK,
          borderColor: isDeclined ? PAL.ASH_MID : PAL.STARK,
          dotted: isDeclined,
          dissolveDensity: t < 0.90 ? 0.375 : 0.75
        });
      }
    }

    return { eyeMod: eyeMod, plaque: plaque };
  }

  /* --------------------------------------------------------------------------
   * 11. RITUAL (15a): CONVERT (2000ms · 0% CRIMSON · LUNAR ECLIPSE + WAVE)
   *     Anticipation [0.00..0.22] -> Channel [0.22..0.52] ->
   *     Impact [0.52..0.84] -> Settle [0.84..1.00]
   * -------------------------------------------------------------------------- */
  function renderConvert(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var geom = resolveGeometry(core, ctx, state);
    var p = payload || {};
    var k = geom.k;

    var targetSeat = p.target != null ? p.target : (p.targetSeat != null ? p.targetSeat : 2);
    var target = resolveSeat(core, state, targetSeat);
    if (!target) {
      return {
        eyeMod: baseEyeMod({ state: 'watchful', open: 0.94 }),
        plaque: makePlaque(geom, 'CONVERTED', { color: PAL.STARK, borderColor: PAL.STARK, lethal: false }),
        missingAnchor: true
      };
    }
    var gz = gazeToward(geom, target);

    /* Wave 3 P1-4: normalize wire team BLUE/RED -> SAINT/SINNER */
    var rawTeam = String(p.newTeam || p.team || 'SAINT').toUpperCase();
    var teamLabel = (rawTeam === 'RED' || rawTeam === 'SINNER') ? 'SINNER' : 'SAINT';
    var dissolved = Boolean(p.teamsDissolved);
    var impactPlaqueText = dissolved ? 'TEAMS DISSOLVED' : ('TURNED · ' + teamLabel);

    var clipBoxes = [geom.eyeNoStomp, geom.plaqueMoat];
    var eyeMod;
    var plaque = null;

    if (t < 0.22) {
      /* Stage 1: Anticipation — lunar eclipse ingress from West */
      var u1 = t / 0.22;
      var ecl1 = -1.0 + Math.floor(u1 * 5) / 5 * 0.5; /* -1.0 -> -0.5 */
      eyeMod = baseEyeMod({
        state: 'watchful', open: 0.98, gazeX: 0, gazeY: 0,
        pupilScale: 0.32, eclipseProgress: ecl1
      });
    } else if (t < 0.52) {
      /* Stage 2: Channel — total 1-bit lunar eclipse iris inversion */
      var u2 = (t - 0.22) / 0.30;
      var ecl2 = -0.5 + u2 * 1.0; /* sweeps through 0.0 (totality) to +0.5 */

      /* Concentric Bayer-8x8 eclipse corona outside Eye */
      var coronaR = Math.round((geom.hw + 14) * k);
      var coronaFg = (Math.floor(u2 * 6) & 1) === 0 ? PAL.STARK : PAL.ASH_LIGHT;
      octagonOutline(ctx, geom.cx, geom.cy, coronaR, coronaFg, k, 1 * k, 1 * k, clipBoxes);
      octagonOutline(ctx, geom.cx, geom.cy, coronaR + 6 * k, PAL.ASH_MID, k, 1 * k, 2 * k, clipBoxes);

      /* Diamond-ring eclipse glint on Eastern limb at totality */
      if (t >= 0.32 && t <= 0.42) {
        diamondFill(ctx, geom.eyeNoStomp.x + geom.eyeNoStomp.w + 4 * k, geom.cy, 3 * k, PAL.STARK, [geom.plaqueMoat]);
      }

      eyeMod = baseEyeMod({
        state: 'watchful', open: 1.00, gazeX: 0, gazeY: 0,
        pupilScale: 0.30, sunburstScale: 0.96, eclipseProgress: ecl2
      });

      if (t >= 0.36) {
        plaque = makePlaque(geom, dissolved ? 'TEAMS DISSOLVED' : 'ALLEGIANCE TURNED', {
          color: PAL.STARK, borderColor: PAL.STARK,
          invertFlash: (t < 0.40)
        });
      }
    } else if (t < 0.84) {
      /* Stage 3: Impact — stepped concentric Saint <-> Sinner allegiance wave */
      var u3 = (t - 0.52) / 0.32;
      var step6 = Math.floor(u3 * 6) / 6;
      var distToTarget = Math.hypot(target.cx - geom.cx, target.cy - geom.cy);
      var r1 = Math.round((geom.hw + 16) * k + step6 * Math.max(24 * k, distToTarget - geom.hw * k));
      var r2 = r1 - 8 * k;
      var r3 = r1 - 16 * k;

      /* 1-bit Bayer-8x8 lunar-crescent polarity wave (Wave 7 C2 distinct silhouette) */
      var segs = 16;
      for (var ci = 0; ci < segs; ci++) {
        var a0 = -Math.PI * 0.55 + (ci / segs) * Math.PI * 1.1;
        var a1 = -Math.PI * 0.55 + ((ci + 1) / segs) * Math.PI * 1.1;
        /* Leading #FFFFFF lunar arc toward target hemisphere */
        lineInt(ctx, geom.cx + Math.cos(a0) * r1, geom.cy + Math.sin(a0) * r1, geom.cx + Math.cos(a1) * r1, geom.cy + Math.sin(a1) * r1, PAL.STARK, 2 * k, 1, 0, clipBoxes);
        /* Opposing #666666 shadow crescent */
        lineInt(ctx, geom.cx - Math.cos(a0) * r1, geom.cy + Math.sin(a0) * r1, geom.cx - Math.cos(a1) * r1, geom.cy + Math.sin(a1) * r1, PAL.ASH_MID, k, 1 * k, 2 * k, clipBoxes);
      }

      /* Target reliquary vertical 1-bit wipe inversion + 6*k Bayer-8x8 polarity curtain */
      if (t >= 0.62) {
        var wipeU = clamp01((t - 0.62) / 0.14);
        var wipeY = Math.round(target.y + target.h * wipeU);
        fillBayerRectClipped(ctx, target.x, Math.max(target.y, wipeY - 6 * k), target.w, 6 * k, {
          matrix: 8, density: 0.30, dotSize: k, fg: PAL.STARK, bg: null, clipBoxes: clipBoxes
        });
        fillRectInt(ctx, target.x - 2 * k, wipeY, target.w + 4 * k, 2 * k, PAL.STARK);
        octagonOutline(ctx, target.cx, target.cy, Math.round((12 + wipeU * 24) * k), PAL.STARK, k, 1, 0, clipBoxes);
        /* Saint crown pediment vs Sinner obsidian bevel preview */
        if (teamLabel === 'SAINT') {
          fillRectInt(ctx, target.cx - 10 * k, target.y - 4 * k, 20 * k, 2 * k, PAL.STARK);
          diamondFill(ctx, target.cx, target.y - 7 * k, 2 * k, PAL.STARK, clipBoxes);
        } else {
          drawSteppedCornerBrackets(ctx, {
            x: target.x - 3 * k, y: target.y - 3 * k, w: target.w + 6 * k, h: target.h + 6 * k
          }, 6 * k, PAL.ASH_LIGHT, k);
        }
      }

      var ecl3 = Math.min(1.0, 0.5 + u3 * 1.2);
      eyeMod = baseEyeMod({
        state: 'watchful', open: 0.96, gazeX: gz.gx, gazeY: gz.gy,
        pupilScale: 0.34, sunburstScale: 0.90,
        eclipseProgress: ecl3 < 0.98 ? ecl3 : null
      });

      plaque = makePlaque(geom, impactPlaqueText, { color: PAL.STARK, borderColor: PAL.STARK });
    } else {
      /* Stage 4: Settle — polarity equilibrium */
      var u4 = (t - 0.84) / 0.16;
      eyeMod = baseEyeMod({
        state: 'idle',
        open: 0.96 - u4 * 0.08,
        gazeX: gz.gx * (1 - u4),
        gazeY: gz.gy * (1 - u4),
        pupilScale: 0.34 + u4 * 0.06,
        sunburstScale: 0.90 - u4 * 0.12
      });
      if (t < 0.88) {
        plaque = makePlaque(geom, impactPlaqueText, { color: PAL.STARK, borderColor: PAL.STARK });
      } else if (t < 0.97) {
        plaque = makePlaque(geom, impactPlaqueText, {
          color: PAL.STARK, borderColor: PAL.STARK,
          dissolveDensity: t < 0.92 ? 0.375 : 0.75
        });
      }
    }

    return { eyeMod: eyeMod, plaque: plaque };
  }

  /* --------------------------------------------------------------------------
   * 12. RITUAL (15b): WINNER_JUDGMENT (3200ms + HOLD · STRICT 0% CRIMSON LOCK)
   *     Anticipation [0.00..0.24] -> Channel [0.24..0.62] ->
   *     Impact [0.62..0.86] -> Settle [0.86..1.00]
   *     Wave 3 P0-1 & P1-4: suppressSouthFinial=true, suppressCatchlight=true,
   *     descending 5-flute Bayer-8x8 cathedral beam, 0% crimson guaranteed.
   * -------------------------------------------------------------------------- */
  function drawFiveFluteCathedralBeam(ctx, x0, y0, wTop, wBot, height, peak, dotSize, masks) {
    var ih = Math.round(height);
    if (ih <= 0) return;
    var dot = dotSize > 1 ? Math.round(dotSize) : 2;
    var ix0 = Math.round(x0);
    var iy0 = Math.round(y0);
    var fluteRays = 5;

    for (var py = 0; py < ih; py += dot) {
      var v = py / ih; /* 0..1 downward */
      var halfW = Math.round(wTop + (wBot - wTop) * v);
      var vDecay = Math.pow(1 - v * 0.55, 0.85);
      var gy = iy0 + py;
      var by = Math.floor(gy / dot);

      for (var dx = -halfW; dx <= halfW; dx += dot) {
        var gx = ix0 + dx;
        if (masks && masks.length && pointInAnyBox(gx, gy, masks)) continue;
        var u = halfW > 0 ? (dx / halfW) : 0; /* -1..1 */
        var edgeFalloff = Math.max(0, 1 - u * u);
        /* 5 crisp volumetric cathedral flutes */
        var flute = 0.58 + 0.42 * Math.cos(u * Math.PI * fluteRays);
        var intensity = clamp01(peak * vDecay * edgeFalloff * flute);
        var bx = Math.floor(gx / dot);
        if (bayer8Bit(bx, by, intensity)) {
          ctx.fillStyle = PAL.STARK;
          ctx.fillRect(gx, gy, dot, dot);
        }
      }
    }

    /* Crisp 1px Bresenham outer boundary rays (#666666) */
    lineInt(ctx, ix0 - wTop, iy0, ix0 - wBot, iy0 + ih, PAL.ASH_MID, 1, 1, 0, masks);
    lineInt(ctx, ix0 + wTop, iy0, ix0 + wBot, iy0 + ih, PAL.ASH_MID, 1, 1, 0, masks);
  }

  function renderWinnerJudgment(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var geom = resolveGeometry(core, ctx, state);
    var p = payload || {};
    var k = geom.k;

    var hasWinnerSeat = (p.winnerSeat != null || p.winner != null);
    var winnerSeatId = p.winnerSeat != null ? p.winnerSeat : p.winner;
    var winner = hasWinnerSeat ? resolveSeat(core, state, winnerSeatId) : null;

    /* Monumental Descending 5-Flute Cathedral Beam (P0-V2): ALWAYS pours from Eye throat to stage floor */
    var beamCx = geom.cx;
    var beamY0 = geom.cy + geom.hh * k + 4 * k;
    var beamEndY = geom.H - 14;
    var beamTotalH = Math.max(80, beamEndY - beamY0);
    var wTop = (geom.isCompact ? 20 : 28) * k;
    var wBot = Math.round(Math.min(geom.W * 0.42, (geom.isCompact ? 96 : 155) * k));

    /* Tight Carved Obsidian Moats around Eye Core, Actual Plaque Band, and Winner Reliquary */
    var tightPlaqueW = Math.min(geom.maxPlaqueW, 175 * k);
    var tightPlaqueMoat = {
      x: Math.round(geom.cx - tightPlaqueW / 2) - 8,
      y: geom.moatTop,
      w: tightPlaqueW + 16,
      h: (geom.yPlaque + geom.hPlaque + 8) - geom.moatTop
    };
    var eyeCoreMask = {
      x: geom.cx - geom.hw * k - 2 * k,
      y: geom.nyTop,
      w: geom.hw * 2 * k + 4 * k,
      h: (geom.cy + geom.hh * k + 3 * k) - geom.nyTop
    };
    var masks = [eyeCoreMask, tightPlaqueMoat];
    if (winner) {
      masks.push({
        x: winner.x - geom.moatPad,
        y: winner.y - geom.moatPad,
        w: winner.w + geom.moatPad * 2,
        h: winner.h + geom.moatPad * 2
      });
    }

    var eyeMod = baseEyeMod({
      state: 'judgment',
      open: 0.94,
      gazeX: 0,
      gazeY: 0.25,
      pupilStyle: 'diamond_oculus',
      sunburstScale: t < 0.24 ? (0.78 + (t / 0.24) * 0.22) : 1.00,
      irisCrimson: false,
      sunburstCrimson: false,
      /* Wave 3 P0-1 & P1-4: keep diamond oculus & descending beam crisp */
      suppressCatchlight: true,
      suppressSouthFinial: true
    });

    var plaque = null;

    if (t >= 0.24) {
      /* Stage 2–4: Descending 5-flute Bayer-8x8 cathedral beam (12 discrete height steps) */
      var descentU = clamp01((t - 0.24) / 0.38);
      var step12 = Math.max(1, Math.ceil(descentU * 12)) / 12;
      var curH = Math.round(beamTotalH * step12);

      var peak = 0.38;
      if (t >= 0.62 && t < 0.86) {
        var pU = (t - 0.62) / 0.24;
        peak = (pU > 0.25 && pU < 0.75) ? 0.44 : 0.38;
      } else if (t >= 0.86) {
        peak = (Math.floor((t - 0.86) * 20) & 1) === 0 ? 0.38 : 0.34;
      }

      drawFiveFluteCathedralBeam(ctx, beamCx, beamY0, wTop, wBot, curH, peak, 2, masks);
      if (winner && (winner.cy < geom.cy || Math.abs(winner.cx - geom.cx) > 60)) {
        var winH = Math.max(48, (winner.y + winner.h + 16) - 14);
        drawFiveFluteCathedralBeam(ctx, winner.cx, 14, 16 * k, 46 * k, Math.round(winH * step12), peak * 0.75, 2, masks);
      }
    }

    if (t >= 0.62) {
      /* Stage 3–4: Winner crown pediment + calm diamond stars (0% crimson) */
      if (t < 0.74) {
        var haloR = Math.round((geom.ri + 2 + ((t - 0.62) / 0.12) * 8) * k);
        octagonOutline(ctx, geom.cx, geom.cy, haloR, PAL.STARK, k, 1, 0, [geom.plaqueMoat]);
      }
      if (winner) {
        var pedW = snapOdd(winner.w + 8 * k);
        var pedY = winner.y - 8 * k;
        fillRectInt(ctx, winner.cx - (pedW >> 1), pedY + 4 * k, pedW, 2 * k, PAL.STARK);
        fillRectInt(ctx, winner.cx - (pedW >> 1) + 4 * k, pedY + 2 * k, pedW - 8 * k, 2 * k, PAL.STARK);
        diamondFill(ctx, winner.cx, pedY - k, 2 * k, PAL.STARK, [geom.plaqueMoat]);

        /* 4 subtle corner stars outside winner moat */
        var m = geom.moatPad + 4 * k;
        diamondFill(ctx, winner.x - m, winner.y - m, k, PAL.STARK, [geom.eyeNoStomp, geom.plaqueMoat]);
        diamondFill(ctx, winner.x + winner.w + m, winner.y - m, k, PAL.STARK, [geom.eyeNoStomp, geom.plaqueMoat]);
        diamondFill(ctx, winner.x - m, winner.y + winner.h + m, k, PAL.STARK, [geom.eyeNoStomp, geom.plaqueMoat]);
        diamondFill(ctx, winner.x + winner.w + m, winner.y + winner.h + m, k, PAL.STARK, [geom.eyeNoStomp, geom.plaqueMoat]);
      }
    }

    if (t >= 0.56) {
      /* Holds JUDGMENT SEALED permanently (strict 0% crimson) */
      plaque = makePlaque(geom, 'JUDGMENT SEALED', {
        color: PAL.STARK, borderColor: PAL.STARK, lethal: false
      });
    }

    return { eyeMod: eyeMod, plaque: plaque };
  }

  /* --------------------------------------------------------------------------
   * 13. METADATA ATTACHMENT & DUAL-CALLABLE EXPORT SURFACE
   * -------------------------------------------------------------------------- */
  function wrapRitual(fn, meta) {
    var wrapped = function (core, ctx, state, payload, tNorm) {
      return fn(core, ctx, state, payload, tNorm);
    };
    wrapped.render = wrapped;
    wrapped.ritualName = meta.name;
    Object.defineProperty(wrapped, 'name', { value: meta.name, configurable: true });
    wrapped.durationMs = meta.durationMs;
    wrapped.minHoldMs = meta.minHoldMs;
    wrapped.allowCrimson = meta.allowCrimson;
    wrapped.keyframes = meta.keyframes;
    return wrapped;
  }

  /* --------------------------------------------------------------------------
   * 12. RITUAL (15): FINE_STING (1200ms · #C8102E PERMITTED · SHARP FANG-STRIKE)
   *     Anticipation [0.00..0.16] -> Fang-Strike [0.16..0.42] ->
   *     Impact Sting [0.42..0.74] -> Settle [0.74..1.00]
   *     Strictly smaller/sharper than SHOT_LIVE; zero item identity (D14).
   * -------------------------------------------------------------------------- */
  function renderFineSting(core, ctx, state, payload, tNorm) {
    var t = clamp01(tNorm);
    var geom = resolveGeometry(core, ctx, state);
    var p = payload || {};
    var k = geom.k;
    var seatId = p.seat != null ? p.seat : (p.target != null ? p.target : (p.targetSeat != null ? p.targetSeat : p.actor));
    var target = resolveSeat(core, state, seatId);
    var gz = gazeToward(geom, target);
    var clipBoxes = [geom.eyeNoStomp, geom.plaqueMoat];
    var plaque = null;
    var eyeMod;

    if (!target) {
      eyeMod = baseEyeMod({
        state: t < 0.78 ? 'live' : 'watchful',
        open: t < 0.78 ? 1.04 : 0.92,
        pupilStyle: t < 0.78 ? 'slit' : 'circle',
        slitWidth: 1,
        slitCollarPx: 3,
        slitCollarDensity: 0.625,
        browOffset: t < 0.78 ? 4 : 1,
        irisCrimson: t < 0.78,
        sunburstCrimson: t < 0.78
      });
      if (t >= 0.42 && t < 0.92) {
        plaque = makePlaque(geom, 'FINED', { color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true });
      }
      return { eyeMod: eyeMod, plaque: plaque, missingAnchor: true };
    }

    var tx = target.portraitCenter ? target.portraitCenter.x : target.cx;
    var ty = target.portraitCenter ? target.portraitCenter.y : target.cy;
    var start = rayStartOutsideBox(geom.cx, geom.cy, tx, ty, geom.eyeNoStomp);
    var dx = tx - start.x;
    var dy = ty - start.y;
    var dist = Math.hypot(dx, dy) || 1;
    var ux = dx / dist;
    var uy = dy / dist;
    var px = -uy;
    var py = ux;

    if (t < 0.16) {
      var u1 = t / 0.16;
      var prongLen = Math.max(2 * k, Math.round(6 * k * u1));
      var off = 2 * k;
      lineInt(ctx, start.x + px * off, start.y + py * off, start.x + px * off + ux * prongLen, start.y + py * off + uy * prongLen, PAL.ARTERIAL, 1, 1, 0, clipBoxes);
      lineInt(ctx, start.x - px * off, start.y - py * off, start.x - px * off + ux * prongLen, start.y - py * off + uy * prongLen, PAL.ARTERIAL, 1, 1, 0, clipBoxes);
      eyeMod = baseEyeMod({
        state: 'live', open: 1.04, gazeX: gz.gx, gazeY: gz.gy,
        pupilStyle: 'slit', slitWidth: 1, slitCollarPx: 3, slitCollarDensity: 0.625,
        browOffset: 4, irisCrimson: true, sunburstCrimson: true, sunburstScale: 1.08
      });
    } else if (t < 0.42) {
      var strikeU = clamp01((t - 0.16) / 0.18);
      var tailU = t > 0.34 ? clamp01((t - 0.34) / 0.08) : 0;
      var headX = Math.round(start.x + dx * strikeU);
      var headY = Math.round(start.y + dy * strikeU);
      var tailX = Math.round(start.x + dx * tailU);
      var tailY = Math.round(start.y + dy * tailU);
      var railOff = 2 * k;
      lineInt(ctx, tailX, tailY, headX, headY, PAL.ARTERIAL, 1, 2 * k, 4 * k, clipBoxes);
      lineInt(ctx, tailX + px * railOff, tailY + py * railOff, headX, headY, PAL.ARTERIAL, 1, 1, 0, clipBoxes);
      lineInt(ctx, tailX - px * railOff, tailY - py * railOff, headX, headY, PAL.ARTERIAL, 1, 1, 0, clipBoxes);
      lineInt(ctx, tailX, tailY, headX, headY, PAL.STARK, 1, 1, 0, clipBoxes);
      var recoil = (t >= 0.24 && t <= 0.30) ? ((Math.floor(t * 60) & 1) ? k : -k) : 0;
      eyeMod = baseEyeMod({
        state: 'live', open: 1.06, gazeX: gz.gx, gazeY: gz.gy,
        pupilStyle: 'slit', slitWidth: 1, slitCollarPx: 3, slitCollarDensity: 0.75,
        browOffset: 4, irisCrimson: true, sunburstCrimson: true, sunburstScale: 1.14,
        recoilX: recoil
      });
    } else if (t < 0.74) {
      var fangLen = 7 * k;
      var sep = 3 * k;
      lineInt(ctx, tx - sep - fangLen, ty - fangLen, tx - sep, ty, PAL.ARTERIAL, 1, 1, 0, clipBoxes);
      lineInt(ctx, tx + sep + fangLen, ty - fangLen, tx + sep, ty, PAL.ARTERIAL, 1, 1, 0, clipBoxes);
      fillRectInt(ctx, tx - sep, ty, 1, 1, PAL.STARK);
      fillRectInt(ctx, tx + sep, ty, 1, 1, PAL.STARK);
      diamondOutline(ctx, tx, ty, 5 * k, PAL.ARTERIAL, 1, 1, 0, clipBoxes);
      drawSteppedCornerBrackets(ctx, { x: target.x, y: target.y, w: target.w, h: target.h }, 4 * k, PAL.ARTERIAL, 1);
      eyeMod = baseEyeMod({
        state: 'live', open: 1.02, gazeX: gz.gx, gazeY: gz.gy,
        pupilStyle: 'slit', slitWidth: 1, slitCollarPx: 3, slitCollarDensity: 0.625,
        browOffset: 4, irisCrimson: true, sunburstCrimson: true, sunburstScale: 1.06
      });
      plaque = makePlaque(geom, 'FINED', { color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true });
    } else {
      var u4 = (t - 0.74) / 0.26;
      var dissolve = u4 < 0.50 ? 0.50 : 0.75;
      if (u4 < 0.75) {
        diamondOutline(ctx, tx, ty, 5 * k, PAL.ARTERIAL, 1, 1, 2, clipBoxes);
        plaque = makePlaque(geom, 'FINED', {
          color: PAL.STARK, borderColor: PAL.ARTERIAL, lethal: true, dissolveDensity: dissolve
        });
      }
      eyeMod = baseEyeMod({
        state: 'watchful', open: lerp(1.00, 0.90, u4), gazeX: gz.gx * (1 - u4), gazeY: gz.gy * (1 - u4),
        pupilStyle: 'circle', browOffset: Math.round(2 * (1 - u4)), irisCrimson: false, sunburstCrimson: false
      });
    }

    return { eyeMod: eyeMod, plaque: plaque };
  }

  var CHAMBER_LOAD = wrapRitual(renderChamberLoad, {
    name: 'CHAMBER_LOAD', durationMs: 3500, minHoldMs: 3200, allowCrimson: true,
    keyframes: [0.06, 0.20, 0.55, 0.92, 1.00]
  });

  var FINE_STING = wrapRitual(renderFineSting, {
    name: 'FINE_STING', durationMs: 1200, minHoldMs: 1000, allowCrimson: true,
    keyframes: [0.16, 0.42, 0.74, 1.00]
  });

  var AIMING = wrapRitual(renderAiming, {
    name: 'AIMING', durationMs: 5000, minHoldMs: 1600, allowCrimson: true,
    keyframes: [0.08, 0.35, 0.65, 0.90]
  });

  var SHOT_BLANK = wrapRitual(renderShotBlank, {
    name: 'SHOT_BLANK', durationMs: 1800, minHoldMs: 1800, allowCrimson: false,
    keyframes: [0.10, 0.30, 0.50, 0.90]
  });

  var SHOT_LIVE = wrapRitual(renderShotLive, {
    name: 'SHOT_LIVE', durationMs: 2200, minHoldMs: 2200, allowCrimson: true,
    keyframes: [0.10, 0.32, 0.55, 0.90]
  });

  var SOUL_CLAIMED = wrapRitual(renderSoulClaimed, {
    name: 'SOUL_CLAIMED', durationMs: 2600, minHoldMs: 2600, allowCrimson: true,
    keyframes: [0.15, 0.38, 0.68, 0.95]
  });

  var TRADE_EXCHANGE = wrapRitual(renderTradeExchange, {
    name: 'TRADE_EXCHANGE', durationMs: 2000, minHoldMs: 1900, allowCrimson: false,
    keyframes: [0.15, 0.42, 0.70, 0.95]
  });

  var CONVERT = wrapRitual(renderConvert, {
    name: 'CONVERT', durationMs: 2000, minHoldMs: 1900, allowCrimson: false,
    keyframes: [0.15, 0.40, 0.70, 0.95]
  });

  var WINNER_JUDGMENT = wrapRitual(renderWinnerJudgment, {
    name: 'WINNER_JUDGMENT', durationMs: 3200, minHoldMs: 2600, allowCrimson: false,
    keyframes: [0.15, 0.45, 0.78, 1.00]
  });

  var REGISTRY = {
    CHAMBER_LOAD: CHAMBER_LOAD,
    AIMING: AIMING,
    SHOT_BLANK: SHOT_BLANK,
    SHOT_LIVE: SHOT_LIVE,
    SOUL_CLAIMED: SOUL_CLAIMED,
    TRADE_EXCHANGE: TRADE_EXCHANGE,
    CONVERT: CONVERT,
    WINNER_JUDGMENT: WINNER_JUDGMENT,
    FINE_STING: FINE_STING,
    /* Explicit aliases */
    FINE: FINE_STING,
    WINNER: WINNER_JUDGMENT,
    TRADE: TRADE_EXCHANGE,
    FLIP: CONVERT,
    ELIMINATION: SOUL_CLAIMED
  };

  function renderByType(type, core, ctx, state, payload, tNorm) {
    var key = String(type || '').toUpperCase();
    var fn = REGISTRY[key];
    if (!fn) {
      throw new RangeError('OLMRitualsMatch: unknown ritual type "' + type + '"');
    }
    return fn(core, ctx, state, payload, tNorm);
  }

  return Object.freeze({
    VERSION: '2.0.0-wave4-match',
    PALETTE: PAL,
    KEYS: Object.freeze([
      'CHAMBER_LOAD', 'AIMING', 'SHOT_BLANK', 'SHOT_LIVE',
      'SOUL_CLAIMED', 'TRADE_EXCHANGE', 'CONVERT', 'WINNER_JUDGMENT', 'FINE_STING'
    ]),
    CHAMBER_LOAD: CHAMBER_LOAD,
    FINE_STING: FINE_STING,
    FINE: FINE_STING,
    AIMING: AIMING,
    SHOT_BLANK: SHOT_BLANK,
    SHOT_LIVE: SHOT_LIVE,
    SOUL_CLAIMED: SOUL_CLAIMED,
    TRADE_EXCHANGE: TRADE_EXCHANGE,
    CONVERT: CONVERT,
    WINNER_JUDGMENT: WINNER_JUDGMENT,
    /* Aliases */
    WINNER: WINNER_JUDGMENT,
    TRADE: TRADE_EXCHANGE,
    FLIP: CONVERT,
    ELIMINATION: SOUL_CLAIMED,
    render: renderByType,
    has: function (type) {
      return Boolean(REGISTRY[String(type || '').toUpperCase()]);
    }
  });
});

    return module.exports;
  })();
  // =========================================================================
  // UNIFIED EYE RIG ORCHESTRATOR (window.OLMEyeVFX)
  // =========================================================================
  var RITUAL_TYPES = Object.freeze([
    "CHALICE", "VENOM", "TOLL", "PURGE", "OMEN", "OATH",
    "CHAMBER_LOAD", "AIMING", "SHOT_BLANK", "SHOT_LIVE", "SOUL_CLAIMED",
    "TRADE_EXCHANGE", "CONVERT", "WINNER_JUDGMENT", "FINE_STING"
  ]);

  var RITUAL_ALIAS_MAP = Object.freeze({
    CHALICE: "CHALICE", PASSPORT: "CHALICE",
    VENOM: "VENOM", POISON: "VENOM",
    TOLL: "TOLL", SHAKEDOWN: "TOLL",
    PURGE: "PURGE", MAGNET: "PURGE",
    OMEN: "OMEN", GEIGER: "OMEN",
    OATH: "OATH", TERMS: "OATH",
    CHAMBER_LOAD: "CHAMBER_LOAD", ANNOUNCE: "CHAMBER_LOAD", RELOAD: "CHAMBER_LOAD",
    AIMING: "AIMING",
    SHOT_BLANK: "SHOT_BLANK",
    SHOT_LIVE: "SHOT_LIVE",
    SOUL_CLAIMED: "SOUL_CLAIMED", ELIMINATION: "SOUL_CLAIMED",
    TRADE_EXCHANGE: "TRADE_EXCHANGE", TRADE: "TRADE_EXCHANGE", GIFT: "TRADE_EXCHANGE",
    CONVERT: "CONVERT", FLIP: "CONVERT",
    WINNER_JUDGMENT: "WINNER_JUDGMENT", WINNER: "WINNER_JUDGMENT",
    FINE_STING: "FINE_STING", FINE: "FINE_STING"
  });

  var _warnedPluginKeys = Object.create(null);
  function warnPluginOnce(tag, err) {
    if (_warnedPluginKeys[tag]) return;
    _warnedPluginKeys[tag] = true;
    if (typeof console !== "undefined" && typeof console.warn === "function") {
      console.warn("[OLMEyeVFX] Plugin fallback (" + tag + "):", err && err.message ? err.message : err);
    }
  }

  function sanitizePrivatePayload(type, payload, isCaster) {
    var p = payload ? Object.assign({}, payload) : {};
    if ((type === "OMEN" || type === "PURGE") && !isCaster) {
      delete p.scan;
      delete p.ejected;
      delete p.result;
      delete p.you;
      delete p.live;
      delete p.of;
      p.private = false;
    }
    return p;
  }

  function resolveRitualEntry(rawType) {
    if (!rawType) return null;
    var key = String(rawType).trim().toUpperCase();
    var canon = RITUAL_ALIAS_MAP[key];
    if (!canon) return null;

    var relic = _part_relics.resolve(canon);
    if (relic) {
      return {
        canonical: canon,
        family: "relic",
        durationMs: relic.durationMs || 2100,
        allowCrimson: Boolean(relic.allowCrimson),
        render: relic.render
      };
    }
    if (_part_match.has(canon)) {
      var matchFn = _part_match[canon];
      return {
        canonical: canon,
        family: "match",
        durationMs: matchFn.durationMs || 2200,
        allowCrimson: Boolean(matchFn.allowCrimson),
        render: matchFn
      };
    }
    return null;
  }

  function stageNameForT(tNorm, hasRitual) {
    if (!hasRitual) return "IDLE";
    var t = _part_core.clamp(tNorm, 0, 1);
    if (t < 0.20) return "ANTICIPATION";
    if (t < 0.55) return "CHANNEL";
    if (t < 0.80) return "IMPACT";
    return "SETTLE";
  }

  function makeProbeCtx(w, h) {
    var noop = function () {};
    return {
      canvas: { width: w, height: h },
      fillStyle: "#000000",
      imageSmoothingEnabled: false,
      fillRect: noop,
      drawImage: noop,
      putImageData: noop,
      clearRect: noop
    };
  }

  function resolveCasterSeat(payload) {
    if (!payload || typeof payload !== "object") return null;
    if (Number.isInteger(payload.casterSeat)) return payload.casterSeat;
    if (Number.isInteger(payload.actor)) return payload.actor;
    return null;
  }

  function createEyeRig(canvas, opts) {
    if (!canvas) {
      throw new TypeError("[OLMEyeVFX] createEyeRig requires a valid canvas or PixelSurface");
    }
    var isSurfaceTarget = Boolean(
      typeof canvas.px === "function" &&
      typeof canvas.fillRect === "function" &&
      canvas.data
    );
    var ctx = isSurfaceTarget ? null : (typeof canvas.getContext === "function" ? canvas.getContext("2d") : canvas);
    if (!isSurfaceTarget && (!ctx || typeof ctx.fillRect !== "function")) {
      throw new TypeError("[OLMEyeVFX] createEyeRig: canvas must be HTMLCanvasElement, CanvasRenderingContext2D, or PixelSurface");
    }

    var o = opts || {};
    var width = isSurfaceTarget ? canvas.w : (canvas.width || (ctx.canvas ? ctx.canvas.width : 960));
    var height = isSurfaceTarget ? canvas.h : (canvas.height || (ctx.canvas ? ctx.canvas.height : 540));
    var preset = (o.preset && _part_core.PRESETS[o.preset])
      ? o.preset
      : (width < 520 ? "compact_12p" : "sanctum_5p");
    var pixelScale = Math.max(1, Math.round(o.pixelScale || 1));
    var mode = o.mode || (width < 600 ? "mobile" : "desktop");
    var showStage = o.showStage !== false;
    var renderSeats = o.showSeats !== false && o.renderSeats !== false && o.externalSeats !== true;

    // Wave 3 P1-3 safe defaults: centered horizontally, 0.44*H vertically
    var eyeCenterX = Math.round(o.eyeCenterX !== undefined ? o.eyeCenterX : ((width - 1) >> 1));
    var eyeCenterY = Math.round(o.eyeCenterY !== undefined ? o.eyeCenterY : Math.round(height * 0.44));

    if (!isSurfaceTarget && canvas.style) {
      canvas.style.imageRendering = "pixelated";
    }

    var eyeChar = _part_core.createEyeCharacter({
      preset: preset,
      seed: o.seed
    });

    var state = {
      width: width,
      height: height,
      stageW: width,
      stageH: height,
      preset: preset,
      pixelScale: pixelScale,
      mode: mode,
      eyeCenterX: eyeCenterX,
      eyeCenterY: eyeCenterY,
      eyeCx: eyeCenterX,
      eyeCy: eyeCenterY,
      phase: "TALK",
      livingCount: 5,
      remainingMs: 30000,
      stallMs: 0,
      viewerSeat: Number.isInteger(o.viewerSeat) ? o.viewerSeat : null,
      activeSeat: 0,
      activeSpeakerSeat: null,
      whisperAgeMs: Infinity,
      winnerSeat: null,
      seats: _part_stage.resolveSeatLayout(_part_core, null, {
        stageW: width, stageH: height, seatCount: Number.isInteger(o.seatCount) ? o.seatCount : (width < 600 ? 12 : 5), mode: mode, preset: preset
      }, _part_core.computeEyeGeometry(preset, eyeCenterX, eyeCenterY, pixelScale, mode, width, height)),
      assets: o.assets || null
    };
    eyeChar.setContext(state);

    var destroyed = false;
    var ritualSeq = 0;
    var activeRitual = null; // { id, type, entry, payload, elapsedMs, durationMs, tNorm }
    var forcedIdleSeek = null; // { behaviorId, payload, tNorm }
    var lastPlaque = null;
    var lastPrivacyMasked = false;
    var lastSuppressed = false;
    var lastStageName = "IDLE";
    var lastEyeMod = null;
    var lastStageResult = null;
    var lastAnchorsById = null;

    function getCurrentGeometry(geomOverride) {
      var curW = (geomOverride && Number.isFinite(geomOverride.width))
        ? geomOverride.width
        : (isSurfaceTarget ? canvas.w : (canvas.width || (ctx.canvas ? ctx.canvas.width : width)));
      var curH = (geomOverride && Number.isFinite(geomOverride.height))
        ? geomOverride.height
        : (isSurfaceTarget ? canvas.h : (canvas.height || (ctx.canvas ? ctx.canvas.height : height)));
      var cxUse = (geomOverride && Number.isFinite(geomOverride.cx))
        ? Math.round(geomOverride.cx)
        : state.eyeCenterX;
      var cyUse = (geomOverride && Number.isFinite(geomOverride.cy))
        ? Math.round(geomOverride.cy)
        : state.eyeCenterY;
      var presetUse = (geomOverride && geomOverride.eye && geomOverride.eye.preset && _part_core.PRESETS[geomOverride.eye.preset])
        ? geomOverride.eye.preset
        : state.preset;
      var scaleUse = (geomOverride && geomOverride.eye && Number.isFinite(geomOverride.eye.scale))
        ? Math.max(1, Math.round(geomOverride.eye.scale))
        : state.pixelScale;
      state.width = curW;
      state.height = curH;
      state.stageW = curW;
      state.stageH = curH;
      state.eyeCenterX = cxUse;
      state.eyeCenterY = cyUse;
      state.eyeCx = cxUse;
      state.eyeCy = cyUse;
      return _part_core.computeEyeGeometry(
        presetUse,
        cxUse,
        cyUse,
        scaleUse,
        state.mode,
        curW,
        curH
      );
    }

    function buildAdapterFor(family, geom, anchorsById) {
      var p = geom.presetDef;
      var k = geom.pixelScale;
      var activeMap = (anchorsById && typeof anchorsById === "object" && !Array.isArray(anchorsById))
        ? anchorsById
        : lastAnchorsById;
      var seatLookup = function (stOrId, maybeId) {
        var sid = maybeId !== undefined ? maybeId : stOrId;
        return _part_core.resolveAnchorById(activeMap, sid);
      };

      if (family === "relic") {
        var relicGeo = {
          preset: geom.preset,
          pixelScale: k,
          cx: geom.eyeCenterX,
          cy: geom.eyeCenterY,
          hw: geom.hw,
          hh: geom.hh,
          ri: geom.ri,
          syBot: geom.syBot,
          yPlaque: geom.plaqueY,
          hPlaque: geom.plaqueH,
          eyeNoStompBBox: geom.eyeNoStompBBox
        };
        return {
          eyeDrawn: true,
          DecoArt: global && global.DecoArt ? global.DecoArt : null,
          assets: state.assets,
          getGeometry: function () { return relicGeo; },
          getSeatAnchor: seatLookup,
          resolveAnchorById: _part_core.resolveAnchorById
        };
      }

      var unscaledGeo = {
        W: state.width,
        H: state.height,
        stageW: state.width,
        stageH: state.height,
        preset: geom.preset,
        isCompact: p.compact,
        k: k,
        pixelScale: k,
        cx: geom.eyeCenterX,
        cy: geom.eyeCenterY,
        hw: p.hw,
        hh: p.hh,
        ri: p.ri,
        syBot: geom.syBot,
        nyTop: geom.nyTop,
        yPlaque: geom.plaqueY,
        hPlaque: geom.plaqueH,
        moatPad: geom.moatPad,
        moatTop: geom.moatTop,
        plaqueMoatBottom: geom.plaqueMoatBottom,
        maxPlaqueW: geom.maxPlaqueW,
        eyeNoStompBBox: geom.eyeNoStompBBox,
        eyeNoStomp: geom.eyeNoStompBBox,
        plaqueMoatBBox: geom.plaqueMoatBBox,
        plaqueMoat: geom.plaqueMoatBBox
      };
      return {
        eyeDrawn: true,
        DecoArt: global && global.DecoArt ? global.DecoArt : null,
        assets: state.assets,
        geom: unscaledGeo,
        computeEyeGeometry: function () { return unscaledGeo; },
        getGeometry: function () { return unscaledGeo; },
        getSeatAnchor: seatLookup,
        resolveAnchorById: _part_core.resolveAnchorById
      };
    }

    function eyeModToPose(eyeMod) {
      var base = eyeChar.getPose();
      if (!eyeMod) return base;
      var out = Object.assign({}, base);
      if (eyeMod.state) {
        var st = String(eyeMod.state).toLowerCase();
        if (st === "live_threat" || st === "live-crimson") st = "live";
        if (st === "vigilant") st = "watchful";
        out.baseState = st;
      }
      if (typeof eyeMod.open === "number") out.open = eyeMod.open;
      if (typeof eyeMod.gazeX === "number") out.gazeX = eyeMod.gazeX;
      if (typeof eyeMod.gazeY === "number") out.gazeY = eyeMod.gazeY;
      if (typeof eyeMod.browOffset === "number") out.browDropPx = _part_core.clamp(Math.round(eyeMod.browOffset), 0, 4);
      if (typeof eyeMod.browDropPx === "number") out.browDropPx = _part_core.clamp(Math.round(eyeMod.browDropPx), 0, 4);
      if (typeof eyeMod.pupilScale === "number") {
        out.pupilScale = eyeMod.pupilScale <= 0.55
          ? _part_core.clamp(eyeMod.pupilScale / (out.baseState === "watchful" ? 0.25 : 0.40), 0.55, 1.30)
          : _part_core.clamp(eyeMod.pupilScale, 0.55, 1.30);
      }
      if (eyeMod.pupilStyle) out.pupilStyle = String(eyeMod.pupilStyle);
      if (typeof eyeMod.slitWidth === "number") out.slitWidth = eyeMod.slitWidth;
      if (typeof eyeMod.slitCollarPx === "number") out.slitCollarPx = eyeMod.slitCollarPx;
      if (typeof eyeMod.slitCollarDensity === "number") out.slitCollarDensity = eyeMod.slitCollarDensity;
      if (typeof eyeMod.sunburstScale === "number") out.sunburstReachMult = eyeMod.sunburstScale;
      if (typeof eyeMod.eclipseProgress === "number") out.eclipseProgress = eyeMod.eclipseProgress;
      if (eyeMod.suppressCatchlight) out.suppressCatchlight = true;
      if (eyeMod.suppressSouthFinial) out.suppressSouthFinial = true;
      if (typeof eyeMod.recoilX === "number") out.recoilX = eyeMod.recoilX;
      if (typeof eyeMod.shakeX === "number") out.recoilX = eyeMod.shakeX;
      if (eyeMod.cardinalNotches) out.showReticleNotches = true;
      out.irisTickCrimson = Boolean(eyeMod.irisCrimson || eyeMod.crimson);
      out.sunburstCrimson = Boolean(eyeMod.sunburstCrimson || eyeMod.irisCrimson || eyeMod.crimson);
      return out;
    }

    function setContext(nextState) {
      if (destroyed || !nextState || typeof nextState !== "object") return;
      state = Object.assign({}, state, nextState);
      if (nextState.eyeCenterX !== undefined) state.eyeCx = Math.round(nextState.eyeCenterX);
      if (nextState.eyeCenterY !== undefined) state.eyeCy = Math.round(nextState.eyeCenterY);
      if (nextState.eyeCx !== undefined && nextState.eyeCenterX === undefined) state.eyeCenterX = Math.round(nextState.eyeCx);
      if (nextState.eyeCy !== undefined && nextState.eyeCenterY === undefined) state.eyeCenterY = Math.round(nextState.eyeCy);
      if (nextState.anchorsById && typeof nextState.anchorsById === "object" && !Array.isArray(nextState.anchorsById)) {
        lastAnchorsById = nextState.anchorsById;
        state.anchorsById = lastAnchorsById;
      } else if (lastAnchorsById && !state.anchorsById) {
        state.anchorsById = lastAnchorsById;
      }
      eyeChar.setContext(state);
    }

    function triggerRitual(type, payload) {
      if (destroyed) return null;
      var entry = resolveRitualEntry(type);
      if (!entry) {
        throw new RangeError("[OLMEyeVFX] Unknown ritual type: " + String(type));
      }
      var p = payload ? Object.assign({}, payload) : {};
      var dur = (typeof p.durationMs === "number" && p.durationMs > 0) ? p.durationMs : entry.durationMs;
      ritualSeq += 1;
      forcedIdleSeek = null;
      activeRitual = {
        id: ritualSeq,
        type: entry.canonical,
        entry: entry,
        payload: p,
        elapsedMs: 0,
        durationMs: dur,
        tNorm: 0
      };
      return {
        id: activeRitual.id,
        type: activeRitual.type,
        durationMs: activeRitual.durationMs
      };
    }

    function update(dtMs) {
      if (destroyed) return;
      var dt = (typeof dtMs === "number" && isFinite(dtMs) && dtMs > 0) ? Math.min(dtMs, 100) : 0;
      if (activeRitual) {
        activeRitual.elapsedMs += dt;
        if (activeRitual.elapsedMs >= activeRitual.durationMs) {
          activeRitual.payload = null;
          activeRitual = null;
          lastPlaque = null;
          lastStageName = "IDLE";
        } else {
          activeRitual.tNorm = _part_core.clamp(activeRitual.elapsedMs / activeRitual.durationMs, 0, 1);
        }
        return;
      }
      forcedIdleSeek = null;
      eyeChar.update(dt);
    }

    function makeSurfaceCanvasCtxAdapter(surface) {
      var fill = "#000000";
      return {
        canvas: { width: surface.w, height: surface.h },
        imageSmoothingEnabled: false,
        get fillStyle() { return fill; },
        set fillStyle(v) { fill = v; },
        fillRect: function (x, y, w, h) {
          var rgba = _part_core.colorToRgba(fill, { lethal: true });
          surface.fillRect(x | 0, y | 0, w | 0, h | 0, rgba);
        },
        drawImage: function () {},
        putImageData: function () {}
      };
    }

    function drawCathedralStage(drawTarget, geom, stageCrimsonAllowed) {
      // NEVER wipe canvas with ABYSS when showStage === false (protects Layer 0 Sanctum Table!)
      if (!showStage) {
        lastStageResult = null;
        return;
      }
      var stageState = Object.assign({}, state, {
        allowCrimson: Boolean(stageCrimsonAllowed),
        showSeats: state.showSeats !== undefined ? Boolean(state.showSeats) : renderSeats,
        renderSeats: state.renderSeats !== undefined ? Boolean(state.renderSeats) : renderSeats
      });
      lastStageResult = _part_stage.renderStage(_part_core, drawTarget, stageState, geom);
    }

    function evaluateRitualPrivacy(r, st) {
      var casterSeat = resolveCasterSeat(r.payload);
      var viewerSeat = Number.isInteger(st.viewerSeat) ? st.viewerSeat : null;
      var payloadViewer = (r.payload && Number.isInteger(r.payload.viewerSeat)) ? r.payload.viewerSeat : null;
      var payloadPrivateDenied = Boolean(r.payload && r.payload.private === false);
      var isCaster = (
        viewerSeat !== null
        && casterSeat !== null
        && !payloadPrivateDenied
        && viewerSeat === casterSeat
        && (payloadViewer === null || payloadViewer === casterSeat)
      );
      var privacyMasked = Boolean((r.type === "OMEN" || r.type === "PURGE") && !isCaster);
      var ritualCrimsonPermitted = Boolean(r.entry.allowCrimson && !privacyMasked);
      if (r.type === "OMEN") {
        var scanObj = r.payload && r.payload.scan;
        var allLive = Boolean(scanObj && scanObj.of > 0 && scanObj.live === scanObj.of);
        ritualCrimsonPermitted = Boolean(isCaster && allLive);
      }
      return {
        isCaster: isCaster,
        privacyMasked: privacyMasked,
        ritualCrimsonPermitted: ritualCrimsonPermitted
      };
    }

    function resolveDrawTarget(ctxOverride) {
      if (ctxOverride) {
        var isSurf = Boolean(typeof ctxOverride.px === "function" && typeof ctxOverride.fillRect === "function" && ctxOverride.data);
        if (isSurf) return { drawTarget: ctxOverride, ritualCtx: makeSurfaceCanvasCtxAdapter(ctxOverride) };
        var c2d = typeof ctxOverride.getContext === "function" ? ctxOverride.getContext("2d") : ctxOverride;
        return { drawTarget: c2d, ritualCtx: c2d };
      }
      return {
        drawTarget: isSurfaceTarget ? canvas : ctx,
        ritualCtx: isSurfaceTarget ? makeSurfaceCanvasCtxAdapter(canvas) : ctx
      };
    }

    /**
     * LAYER 1: renderBase(ctx, geom, state, now)
     * Renders ONLY Eye sclera/iris/pupil, idle gaze/blinks, active ritual eyeMod,
     * and Layer 1 concentric heartbeat aura — strictly UNDER Layer 2-5 seats.
     */
    function renderBase(ctxOverride, geomOverride, stateOverride, nowOverride) {
      if (destroyed) return null;
      if (stateOverride && typeof stateOverride === "object") {
        if (stateOverride.anchorsById && typeof stateOverride.anchorsById === "object" && !Array.isArray(stateOverride.anchorsById)) {
          lastAnchorsById = stateOverride.anchorsById;
          state.anchorsById = lastAnchorsById;
        }
      }
      var geom = getCurrentGeometry(geomOverride);
      var targets = resolveDrawTarget(ctxOverride);
      var drawTarget = targets.drawTarget;
      var frameState = stateOverride ? Object.assign({}, state, stateOverride, { anchorsById: lastAnchorsById }) : Object.assign({}, state, { anchorsById: lastAnchorsById });
      lastEyeMod = null;

      if (!activeRitual) {
        lastStageName = "IDLE";
        lastPrivacyMasked = false;
        lastSuppressed = false;
        var charSt = eyeChar.getState();
        var idleCrimson = Boolean(charSt.pose && (charSt.pose.irisTickCrimson || charSt.pose.sunburstCrimson));
        drawCathedralStage(drawTarget, geom, idleCrimson);
        // Layer 1 concentric 1-bit heartbeat aura directly on stage canvas (zero _workSurface clip)
        _part_core.drawHeartbeatRings(drawTarget, geom, eyeChar.getHeartbeatState(), {
          reducedMotion: Boolean(frameState.reducedMotion)
        });
        eyeChar.renderToTarget(drawTarget, geom, null);
        return {
          width: state.width,
          height: state.height,
          eyeGeom: geom,
          activeBehavior: charSt.activeBehavior,
          activeRitual: null,
          stageName: "IDLE",
          tNorm: forcedIdleSeek ? forcedIdleSeek.tNorm : 0,
          crimsonPermitted: idleCrimson,
          privacyMasked: false,
          pose: charSt.pose,
          antiStompOk: geom.antiStompOk && (!lastStageResult || lastStageResult.antiStompOk)
        };
      }

      var r = activeRitual;
      var priv = evaluateRitualPrivacy(r, frameState);
      lastStageName = stageNameForT(r.tNorm, true);
      lastPrivacyMasked = priv.privacyMasked;

      drawCathedralStage(drawTarget, geom, priv.ritualCrimsonPermitted);

      // Extract active ritual eyeMod (preferring Track 2 / optional Track 3 getEyeMod hooks)
      var eyeMod = null;
      if (r.type === "CHAMBER_LOAD" && global && global.OLMRitualChamberLoad && typeof global.OLMRitualChamberLoad.getEyeMod === "function") {
        try {
          eyeMod = global.OLMRitualChamberLoad.getEyeMod(r.tNorm, r.payload) || null;
        } catch (errC) {
          warnPluginOnce("OLMRitualChamberLoad.getEyeMod", errC);
          eyeMod = null;
        }
      } else if (r.type !== "CHAMBER_LOAD" && global && global.OLMRitualOccultPack && typeof global.OLMRitualOccultPack.getEyeMod === "function" && (typeof global.OLMRitualOccultPack.supports !== "function" || global.OLMRitualOccultPack.supports(r.type))) {
        try {
          var safePay = sanitizePrivatePayload(r.type, r.payload, priv.isCaster);
          var baseAdapter = buildAdapterFor("match", geom, lastAnchorsById);
          var basePluginGeom = baseAdapter.getGeometry();
          eyeMod = global.OLMRitualOccultPack.getEyeMod(r.type, r.tNorm, basePluginGeom, lastAnchorsById, safePay) || null;
        } catch (errO) {
          warnPluginOnce("OLMRitualOccultPack.getEyeMod:" + r.type, errO);
          eyeMod = null;
        }
      }

      if (!eyeMod) {
        var adapter = buildAdapterFor(r.entry.family, geom, lastAnchorsById);
        var probeCtx = makeProbeCtx(state.width, state.height);
        var probeResult = r.entry.render(adapter, probeCtx, frameState, r.payload, r.tNorm) || {};
        eyeMod = probeResult.eyeMod || null;
      }

      lastEyeMod = eyeMod;
      var ritualPose = eyeModToPose(lastEyeMod);
      eyeChar.renderToTarget(drawTarget, geom, ritualPose);

      void nowOverride;
      return {
        width: state.width,
        height: state.height,
        eyeGeom: geom,
        activeBehavior: null,
        activeRitual: r.type,
        stageName: lastStageName,
        tNorm: r.tNorm,
        crimsonPermitted: priv.ritualCrimsonPermitted,
        privacyMasked: lastPrivacyMasked,
        pose: ritualPose,
        antiStompOk: geom.antiStompOk && (!lastStageResult || lastStageResult.antiStompOk)
      };
    }

    /**
     * LAYER 5B: renderOverlay(ctx, geom, anchorsById, state, now)
     * Also accepts (anchorsById, ctx?, geom?, state?, now?) shorthand for compatibility.
     * Renders ALL active ritual beams, cages, runes, bursts, FINE_STING, CHAMBER_LOAD,
     * Track 2/3 optional plugins, postEye, and Anti-Stomp Altar Plaque — strictly ABOVE seats.
     */
    function renderOverlay(a0, a1, a2, a3, a4) {
      if (destroyed) return null;
      var ctxOverride = null;
      var geomOverride = null;
      var anchorsArg = null;
      var stateOverride = null;
      var nowVal = (typeof performance !== "undefined" && typeof performance.now === "function") ? performance.now() : Date.now();

      var a0IsCtx = Boolean(a0 && (typeof a0.fillRect === "function" || typeof a0.px === "function" || typeof a0.getContext === "function"));
      if (a0IsCtx) {
        ctxOverride = a0;
        geomOverride = a1 || null;
        anchorsArg = a2 || null;
        stateOverride = a3 || null;
        if (typeof a4 === "number" && isFinite(a4)) nowVal = a4;
      } else {
        anchorsArg = a0 || null;
        ctxOverride = a1 || null;
        geomOverride = a2 || null;
        stateOverride = a3 || null;
        if (typeof a4 === "number" && isFinite(a4)) nowVal = a4;
      }

      if (anchorsArg && typeof anchorsArg === "object" && !Array.isArray(anchorsArg)) {
        lastAnchorsById = anchorsArg;
        state.anchorsById = lastAnchorsById;
      } else if (stateOverride && stateOverride.anchorsById && typeof stateOverride.anchorsById === "object" && !Array.isArray(stateOverride.anchorsById)) {
        lastAnchorsById = stateOverride.anchorsById;
        state.anchorsById = lastAnchorsById;
      }
      var activeAnchors = lastAnchorsById;

      lastPlaque = null;
      lastSuppressed = false;

      if (!activeRitual) {
        return {
          width: state.width,
          height: state.height,
          activeRitual: null,
          rendered: false,
          stageName: "IDLE",
          tNorm: forcedIdleSeek ? forcedIdleSeek.tNorm : 0,
          plaque: null,
          antiStompOk: true
        };
      }

      var geom = getCurrentGeometry(geomOverride);
      var targets = resolveDrawTarget(ctxOverride);
      var drawTarget = targets.drawTarget;
      var ritualCtx = targets.ritualCtx;
      var overlayState = stateOverride
        ? Object.assign({}, state, stateOverride, { anchorsById: activeAnchors })
        : Object.assign({}, state, { anchorsById: activeAnchors });

      var r = activeRitual;
      var priv = evaluateRitualPrivacy(r, overlayState);
      lastStageName = stageNameForT(r.tNorm, true);
      lastPrivacyMasked = priv.privacyMasked;

      var adapter = buildAdapterFor(r.entry.family, geom, activeAnchors);
      var unscaledAdapter = r.entry.family === "match" ? adapter : buildAdapterFor("match", geom, activeAnchors);
      var pluginGeom = unscaledAdapter.getGeometry();
      var liveResult = null;
      var pluginHandled = false;

      // Track 2 Frozen Optional Hook: window.OLMRitualChamberLoad.render(ctx, geom, payload, tNorm, opts)
      if (r.type === "CHAMBER_LOAD" && global && global.OLMRitualChamberLoad && typeof global.OLMRitualChamberLoad.render === "function") {
        try {
          var chamberOpts = {
            now: nowVal,
            state: overlayState,
            anchorsById: activeAnchors,
            palette: _part_core.PALETTE,
            core: _part_core,
            allowCrimson: true,
            reducedMotion: Boolean(overlayState.reducedMotion)
          };
          var cRes = global.OLMRitualChamberLoad.render(ritualCtx, pluginGeom, r.payload, r.tNorm, chamberOpts);
          if (cRes !== false && !(cRes && cRes.handled === false)) {
            pluginHandled = true;
            liveResult = (cRes && typeof cRes === "object") ? cRes : {};
          }
        } catch (errCh) {
          warnPluginOnce("OLMRitualChamberLoad.render", errCh);
          pluginHandled = false;
        }
      }

      // Track 3 Frozen Optional Hook: window.OLMRitualOccultPack.render(ritualType, ctx, geom, anchorsById, payload, tNorm, opts)
      if (!pluginHandled && r.type !== "CHAMBER_LOAD" && global && global.OLMRitualOccultPack && typeof global.OLMRitualOccultPack.render === "function" && (typeof global.OLMRitualOccultPack.supports !== "function" || global.OLMRitualOccultPack.supports(r.type))) {
        try {
          var sanitizedPay = sanitizePrivatePayload(r.type, r.payload, priv.isCaster);
          var occultOpts = {
            now: nowVal,
            state: overlayState,
            palette: _part_core.PALETTE,
            core: _part_core,
            resolveAnchor: function (sid) { return _part_core.resolveAnchorById(activeAnchors, sid); },
            isCaster: priv.isCaster,
            privacyMasked: priv.privacyMasked,
            allowCrimson: priv.ritualCrimsonPermitted,
            reducedMotion: Boolean(overlayState.reducedMotion)
          };
          var oRes = global.OLMRitualOccultPack.render(r.type, ritualCtx, pluginGeom, activeAnchors, sanitizedPay, r.tNorm, occultOpts);
          if (oRes !== false && !(oRes && oRes.handled === false)) {
            pluginHandled = true;
            liveResult = (oRes && typeof oRes === "object") ? oRes : {};
          }
        } catch (errOc) {
          warnPluginOnce("OLMRitualOccultPack.render:" + r.type, errOc);
          pluginHandled = false;
        }
      }

      // Built-in fallback renderer
      if (!pluginHandled) {
        liveResult = r.entry.render(adapter, ritualCtx, overlayState, r.payload, r.tNorm) || {};
      }

      if (liveResult && liveResult.suppressed) {
        lastPrivacyMasked = true;
        lastSuppressed = true;
      }
      if (liveResult && typeof liveResult.postEye === "function") {
        liveResult.postEye(ritualCtx);
      }

      // Unified Stepped Altar Plaque with hard Anti-Stomp Law guard
      // CHAMBER_LOAD strictly leaves ZERO persistent hints when tNorm > 0.88
      var plaqueSpec = liveResult ? liveResult.plaque : null;
      if (r.type === "CHAMBER_LOAD" && r.tNorm > 0.88) {
        plaqueSpec = null;
      }
      if (plaqueSpec) {
        var plaqueText = plaqueSpec.text || (
          plaqueSpec.title
            ? (plaqueSpec.subtitle ? (plaqueSpec.title + " · " + plaqueSpec.subtitle) : plaqueSpec.title)
            : ""
        );
        if (plaqueText) {
          var isLocked = Boolean(plaqueSpec.locked || plaqueSpec.dotted);
          var isLethal = !isLocked && Boolean(plaqueSpec.lethal || plaqueSpec.danger) && priv.ritualCrimsonPermitted;
          lastPlaque = _part_core.drawAltarPlaque(drawTarget, geom, plaqueText, {
            locked: isLocked,
            lethal: isLethal
          });
          var dissolve = plaqueSpec.dissolveDensity || plaqueSpec.shutter || 0;
          if (dissolve > 0 && lastPlaque && lastPlaque.plaqueBBox) {
            var pb = lastPlaque.plaqueBBox;
            _part_core.fillBayerRect(drawTarget, pb.x, pb.y, pb.w, pb.h, {
              matrix: 8,
              density: dissolve,
              fg: _part_core.PALETTE.ABYSS,
              bg: null
            });
          }
        }
      }

      var stageAntiStomp = !lastStageResult || lastStageResult.antiStompOk;
      return {
        width: state.width,
        height: state.height,
        activeBehavior: null,
        activeRitual: r.type,
        rendered: true,
        pluginHandled: pluginHandled,
        stageName: lastStageName,
        tNorm: r.tNorm,
        crimsonPermitted: priv.ritualCrimsonPermitted,
        privacyMasked: lastPrivacyMasked,
        suppressed: lastSuppressed,
        plaque: lastPlaque,
        antiStompOk: (lastPlaque ? lastPlaque.antiStompOk : geom.antiStompOk) && stageAntiStomp
      };
    }

    function render(anchorsById) {
      if (destroyed) return null;
      var baseRes = renderBase(null, null, anchorsById ? { anchorsById: anchorsById } : null, null);
      if (!activeRitual) return baseRes;
      return renderOverlay(anchorsById || lastAnchorsById);
    }

    function seekRitual(type, payload, tNorm) {
      if (destroyed) return null;
      var raw = String(type || "").trim();
      var t = _part_core.clamp(typeof tNorm === "number" && isFinite(tNorm) ? tNorm : 0, 0, 1);

      if (raw.toUpperCase().indexOf("IDLE:") === 0) {
        var idleId = raw.slice(5);
        activeRitual = null;
        forcedIdleSeek = { behaviorId: idleId, payload: payload || {}, tNorm: t };
        eyeChar.seekIdle(idleId, payload || {}, t);
        return render();
      }

      var entry = resolveRitualEntry(raw);
      if (!entry) {
        throw new RangeError("[OLMEyeVFX] seekRitual: unknown ritual type: " + raw);
      }
      var p = payload ? Object.assign({}, payload) : {};
      var dur = (typeof p.durationMs === "number" && p.durationMs > 0) ? p.durationMs : entry.durationMs;
      forcedIdleSeek = null;
      activeRitual = {
        id: ++ritualSeq,
        type: entry.canonical,
        entry: entry,
        payload: p,
        elapsedMs: Math.round(t * dur),
        durationMs: dur,
        tNorm: t
      };
      return render();
    }

    function getMetrics() {
      var geom = getCurrentGeometry();
      return {
        preset: geom.preset,
        pixelScale: geom.pixelScale,
        mode: geom.mode,
        eyeCenter: { x: geom.eyeCenterX, y: geom.eyeCenterY },
        southernFinialOffset: geom.southernFinialOffset,
        southernFinialY: geom.syBot,
        eyeCoreBBox: geom.eyeCoreBBox,
        southernFinialBBox: geom.southernFinialBBox,
        eyeNoStompBBox: geom.eyeNoStompBBox,
        plaqueText: lastPlaque ? lastPlaque.text : "",
        plaqueBBox: lastPlaque ? lastPlaque.plaqueBBox : null,
        plaqueMoatBBox: lastPlaque ? lastPlaque.plaqueMoatBBox : null,
        defaultPlaqueBBox: geom.plaqueBBox,
        stageSeats: lastStageResult ? lastStageResult.seats : [],
        antiStompOk: (lastPlaque ? lastPlaque.antiStompOk : geom.antiStompOk) && (!lastStageResult || lastStageResult.antiStompOk)
      };
    }

    function getState() {
      var charSt = eyeChar.getState();
      return {
        destroyed: destroyed,
        activeBehavior: activeRitual ? null : charSt.activeBehavior,
        activeRitual: activeRitual ? activeRitual.type : null,
        stageName: lastStageName,
        tNorm: activeRitual ? activeRitual.tNorm : (forcedIdleSeek ? forcedIdleSeek.tNorm : 0),
        privacyMasked: lastPrivacyMasked,
        suppressed: lastSuppressed,
        plaqueText: lastPlaque ? lastPlaque.text : "",
        plaqueBBox: lastPlaque ? lastPlaque.plaqueBBox : null,
        pose: charSt.pose
      };
    }

    function getDebugState() {
      var metrics = getMetrics();
      var st = getState();
      return Object.assign({}, st, {
        eyeCoreBBox: metrics.eyeCoreBBox,
        southernFinialBBox: metrics.southernFinialBBox,
        southernFinialY: metrics.southernFinialY,
        southernFinialOffset: metrics.southernFinialOffset,
        eyeNoStompBBox: metrics.eyeNoStompBBox,
        plaqueMoatBBox: metrics.plaqueMoatBBox,
        defaultPlaqueBBox: metrics.defaultPlaqueBBox,
        antiStompOk: metrics.antiStompOk,
        plaqueBelowFinial: st.plaqueBBox
          ? (st.plaqueBBox.y >= metrics.southernFinialY + 5 * metrics.pixelScale)
          : true,
        viewerSeat: state.viewerSeat,
        livingCount: state.livingCount,
        remainingMs: state.remainingMs
      });
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      activeRitual = null;
      forcedIdleSeek = null;
      lastPlaque = null;
      lastEyeMod = null;
      lastStageResult = null;
      state.seats = [];
      eyeChar.destroy();
    }

    return Object.freeze({
      setContext: setContext,
      triggerRitual: triggerRitual,
      update: update,
      renderBase: renderBase,
      renderOverlay: renderOverlay,
      render: render,
      seekRitual: seekRitual,
      destroy: destroy,
      getMetrics: getMetrics,
      getState: getState,
      getDebugState: getDebugState
    });
  }

  var OLMEyeVFX = Object.freeze({
    VERSION: "2.0.0-phase2a",
    PALETTE: _part_core.PALETTE,
    PRESETS: _part_core.PRESETS,
    IDLE_BEHAVIORS: _part_core.IDLE_BEHAVIORS,
    IDLE_ALIASES: _part_core.IDLE_ALIASES,
    RITUAL_TYPES: RITUAL_TYPES,
    RITUAL_ALIAS_MAP: RITUAL_ALIAS_MAP,
    SeatStage: _part_stage,
    resolveIdleBehavior: _part_core.resolveIdleBehavior,
    computeEyeGeometry: _part_core.computeEyeGeometry,
    resolveAnchorById: _part_core.resolveAnchorById,
    drawHeartbeatRings: _part_core.drawHeartbeatRings,
    getSeatPositions: function (a, b, c, d) {
      var width, height, seatCount, presetOrLayout;
      if (typeof a === "number" && a <= 12 && typeof b === "number" && b >= 160) {
        seatCount = a; width = b; height = c || 560; presetOrLayout = d;
      } else {
        width = a || 960; height = b || 540; seatCount = c || (width < 600 ? 12 : 5); presetOrLayout = d;
      }
      var isMobile = presetOrLayout === "compact_12p" || presetOrLayout === "mobile_12p" || presetOrLayout === "mobile" || width < 600;
      var preset = isMobile ? "compact_12p" : "sanctum_5p";
      var k = isMobile ? 1 : (width >= 760 ? 2 : 1);
      var cx = (width - 1) >> 1;
      var cy = Math.round(height * 0.44);
      var geom = _part_core.computeEyeGeometry(preset, cx, cy, k, isMobile ? "mobile" : "desktop", width, height);
      return _part_stage.resolveSeatLayout(_part_core, null, {
        stageW: width, stageH: height, seatCount: seatCount, mode: isMobile ? "mobile" : "desktop", preset: preset
      }, geom);
    },
    drawMidpointEllipse: _part_core.drawMidpointEllipse,
    drawAltarPlaque: _part_core.drawAltarPlaque,
    drawBitmapText: _part_core.drawBitmapText,
    createSurface: _part_core.createSurface,
    createEyeRig: createEyeRig
  });

  if (global) {
    global.OLMEyeVFX = OLMEyeVFX;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = OLMEyeVFX;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
