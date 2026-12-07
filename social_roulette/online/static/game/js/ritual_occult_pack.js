/* ============================================================================
 * ONE LAST MERCY — TRACK 3: STANDALONE 1-BIT OCCULT RITUAL OVERHAUL PACK
 * File: ritual_occult_pack.js (Zero-Dependency UMD: window.OLMRitualOccultPack)
 * Part 00: UMD Header, Locked 1-Bit Palette, Bayer-8x8 & Clipped Primitives
 * ============================================================================ */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.OLMRitualOccultPack = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var VERSION = '1.0.0';

  var SUPPORTED_RITUALS = Object.freeze([
    'CHALICE',
    'SHOT_BLANK',
    'SHOT_LIVE',
    'OATH',
    'PURGE',
    'TOLL',
    'VENOM',
    'OMEN',
    'TRADE_EXCHANGE',
    'CONVERT',
    'SOUL_CLAIMED',
    'WINNER_JUDGMENT'
  ]);

  var SUPPORTED_SET = Object.freeze({
    CHALICE: true,
    SHOT_BLANK: true,
    SHOT_LIVE: true,
    OATH: true,
    PURGE: true,
    TOLL: true,
    VENOM: true,
    OMEN: true,
    TRADE_EXCHANGE: true,
    CONVERT: true,
    SOUL_CLAIMED: true,
    WINNER_JUDGMENT: true
  });

  var BANNED_RITES = Object.freeze({
    VISION: true,
    DRAGNET: true,
    INQUEST: true,
    WARRANT: true,
    SEIZE: true,
    HANDLER: true
  });

  // Strict lethal/venom/harvest crimson allowlist; the other 9 rituals are 0% crimson.
  var CRIMSON_ALLOWED = Object.freeze({
    SHOT_LIVE: true,
    VENOM: true,
    SOUL_CLAIMED: true
  });

  // Strict 6-Token 1-Bit Minimal Art Deco x Dark Macabre Palette (0.0% warm/gold, 0 #555/#777).
  var PALETTE = Object.freeze({
    ABYSS:     '#000000',
    STARK:     '#FFFFFF',
    ASH_DARK:  '#444444',
    ASH_MID:   '#666666',
    ASH_LIGHT: '#888888',
    ARTERIAL:  '#C8102E'
  });

  var ALLOWED_HEX_MAP = Object.freeze({
    '#000000': '#000000',
    '#000':    '#000000',
    '#FFFFFF': '#FFFFFF',
    '#FFF':    '#FFFFFF',
    '#444444': '#444444',
    '#444':    '#444444',
    '#666666': '#666666',
    '#666':    '#666666',
    '#888888': '#888888',
    '#888':    '#888888',
    '#C8102E': '#C8102E'
  });

  // Shared handler registry populated by 02_rituals_a.js .. 05_rituals_d.js
  var RITUAL_HANDLERS = Object.create(null);

  // Canonical 8x8 Ordered Bayer Threshold Matrix (0..63, half-step centered)
  var BAYER_8X8 = new Uint8Array([
     0, 32,  8, 40,  2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44,  4, 36, 14, 46,  6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
     3, 35, 11, 43,  1, 33,  9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47,  7, 39, 13, 45,  5, 37,
    63, 31, 55, 23, 61, 29, 53, 21
  ]);

  /* --------------------------------------------------------------------------
   * Math, Timing & Bayer Helpers
   * -------------------------------------------------------------------------- */
  function toInt(v) {
    return Math.round(Number(v) || 0) | 0;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function clampInt(v, lo, hi) {
    var iv = toInt(v);
    var ilo = toInt(lo);
    var ihi = toInt(hi);
    return iv < ilo ? ilo : (iv > ihi ? ihi : iv);
  }

  function snapOdd(n) {
    var i = toInt(n);
    return i <= 1 ? 1 : (i | 1);
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function smoothstep(edge0, edge1, x) {
    var span = edge1 - edge0;
    var t = span === 0 ? (x >= edge1 ? 1 : 0) : clamp((x - edge0) / span, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function phaseT(tNorm, t0, t1) {
    var span = t1 - t0;
    if (span <= 0) return tNorm >= t1 ? 1 : 0;
    return clamp((tNorm - t0) / span, 0, 1);
  }

  function bayer8Bit(gx, gy, intensity) {
    if (intensity <= 0) return 0;
    if (intensity >= 1) return 1;
    var idx = ((gy & 7) << 3) | (gx & 7);
    return intensity > (BAYER_8X8[idx] + 0.5) / 64 ? 1 : 0;
  }

  function normalizeColor(hex, allowCrimson) {
    if (typeof hex !== 'string') {
      throw new TypeError('[OLMRitualOccultPack] Color must be a hex string');
    }
    var norm = ALLOWED_HEX_MAP[hex.trim().toUpperCase()];
    if (!norm) {
      throw new RangeError('[OLMRitualOccultPack] Illegal non-palette color: ' + hex);
    }
    if (norm === PALETTE.ARTERIAL && !allowCrimson) {
      throw new RangeError('[OLMRitualOccultPack] Crimson (#C8102E) forbidden on this ritual');
    }
    return norm;
  }

  /* --------------------------------------------------------------------------
   * Crisp 1-Bit Occult Bitmap Glyphs & 3x5 Micro-Font
   * Legend: '#' = primary ink color, '0' = #000000 knockout, '.' = transparent
   * -------------------------------------------------------------------------- */
  var GLYPH_BITMAPS = Object.freeze({
    PLUS_ONE: Object.freeze([
      '........##.',
      '..#....###.',
      '..#.....##.',
      '#####...##.',
      '..#.....##.',
      '..#.....##.',
      '.......####'
    ]),
    CHALICE: Object.freeze([
      '.#########.',
      '.#0000000#.',
      '.##00#00##.',
      '..##000##..',
      '...#####...',
      '....###....',
      '.....#.....',
      '.....#.....',
      '....###....',
      '...#####...',
      '.#########.'
    ]),
    FANG: Object.freeze([
      '.##...##.',
      '.###.###.',
      '.##0#0##.',
      '.##...##.',
      '..#...#..',
      '..#...#..',
      '....#....',
      '...###...',
      '..##0##..',
      '..#####..',
      '...###...',
      '....#....'
    ]),
    SCALE: Object.freeze([
      '.......#.......',
      '......###......',
      '.#############.',
      '.#.....#.....#.',
      '#.#....#....#.#',
      '###....#....###',
      '###....#....###',
      '.#.....#.....#.',
      '......###......',
      '....#######....'
    ]),
    CROWN: Object.freeze([
      '.......#.......',
      '.#....###....#.',
      '.##...###...##.',
      '.###.##0##.###.',
      '.#####0#0#####.',
      '.#############.',
      '..###########..',
      '..##0##0##0##..',
      '.#############.'
    ]),
    SKULL: Object.freeze([
      '..#######..',
      '.#########.',
      '###########',
      '##00###00##',
      '##00###00##',
      '###########',
      '.####0####.',
      '..#######..',
      '..#0#0#0#..',
      '..#######..'
    ]),
    ECLIPSE: Object.freeze([
      '....#####....',
      '..###000###..',
      '.##0000000##.',
      '.#000000000#.',
      '#00000000000#',
      '#00000#00000#',
      '#0000###0000#',
      '#00000#00000#',
      '#00000000000#',
      '.#000000000#.',
      '.##0000000##.',
      '..###000###..',
      '....#####....'
    ]),
    SHIELD: Object.freeze([
      '###########',
      '#0000#0000#',
      '#000###000#',
      '#0000#0000#',
      '#00#####00#',
      '.#000#000#.',
      '.#000#000#.',
      '..#00#00#..',
      '...#0#0#...',
      '....###....',
      '.....#.....'
    ]),
    SHELL: Object.freeze([
      '...###...',
      '..#####..',
      '.##000##.',
      '.#00000#.',
      '.#00000#.',
      '.#00000#.',
      '.#######.',
      '.#00000#.',
      '#########',
      '#########'
    ]),
    CROSS: Object.freeze([
      '##.....##',
      '###...###',
      '.###.###.',
      '..#####..',
      '...###...',
      '..#####..',
      '.###.###.',
      '###...###',
      '##.....##'
    ]),
    PADLOCK: Object.freeze([
      '..#####..',
      '.##...##.',
      '.#.....#.',
      '#########',
      '#0000000#',
      '#000#000#',
      '#000#000#',
      '#0000000#',
      '#########'
    ]),
    PRISM: Object.freeze([
      '.....#.....',
      '....###....',
      '...##0##...',
      '..##0#0##..',
      '.##0###0##.',
      '##0##0##0##',
      '.##0###0##.',
      '..##0#0##..',
      '...##0##...',
      '....###....',
      '.....#.....'
    ])
  });

  var FONT_3X5 = Object.freeze({
    '+': ['...', '.#.', '###', '.#.', '...'],
    '-': ['...', '...', '###', '...', '...'],
    '0': ['###', '#.#', '#.#', '#.#', '###'],
    '1': ['.#.', '##.', '.#.', '.#.', '###'],
    '2': ['###', '..#', '###', '#..', '###'],
    '3': ['###', '..#', '###', '..#', '###'],
    '4': ['#.#', '#.#', '###', '..#', '..#'],
    '5': ['###', '#..', '###', '..#', '###'],
    '6': ['###', '#..', '###', '#.#', '###'],
    '7': ['###', '..#', '..#', '.#.', '.#.'],
    '8': ['###', '#.#', '###', '#.#', '###'],
    '9': ['###', '#.#', '###', '..#', '###'],
    'A': ['.#.', '#.#', '###', '#.#', '#.#'],
    'B': ['##.', '#.#', '##.', '#.#', '##.'],
    'C': ['###', '#..', '#..', '#..', '###'],
    'D': ['##.', '#.#', '#.#', '#.#', '##.'],
    'E': ['###', '#..', '##.', '#..', '###'],
    'F': ['###', '#..', '##.', '#..', '#..'],
    'G': ['###', '#..', '#.#', '#.#', '###'],
    'H': ['#.#', '#.#', '###', '#.#', '#.#'],
    'I': ['###', '.#.', '.#.', '.#.', '###'],
    'K': ['#.#', '#.#', '##.', '#.#', '#.#'],
    'L': ['#..', '#..', '#..', '#..', '###'],
    'M': ['#.#', '###', '###', '#.#', '#.#'],
    'N': ['###', '#.#', '#.#', '#.#', '#.#'],
    'O': ['###', '#.#', '#.#', '#.#', '###'],
    'P': ['###', '#.#', '###', '#..', '#..'],
    'R': ['##.', '#.#', '##.', '#.#', '#.#'],
    'S': ['###', '#..', '###', '..#', '###'],
    'T': ['###', '.#.', '.#.', '.#.', '.#.'],
    'U': ['#.#', '#.#', '#.#', '#.#', '###'],
    'V': ['#.#', '#.#', '#.#', '#.#', '.#.'],
    'W': ['#.#', '#.#', '###', '###', '#.#'],
    'X': ['#.#', '#.#', '.#.', '#.#', '#.#'],
    'Y': ['#.#', '#.#', '.#.', '.#.', '.#.'],
    ' ': ['...', '...', '...', '...', '...']
  });

  /* --------------------------------------------------------------------------
   * Clipped Integer Pixel Plotter & Bounds / Crimson Tracker
   * All Layer 5B drawing MUST route exclusively through createPlotter().
   * -------------------------------------------------------------------------- */
  function createPlotter(ctx, W, H, allowCrimson) {
    var vw = Math.max(1, toInt(W));
    var vh = Math.max(1, toInt(H));
    var canCrimson = Boolean(allowCrimson);
    var crimsonUsed = false;
    var lastColor = null;
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;

    function rawRect(x, y, w, h, color) {
      var norm = normalizeColor(color, canCrimson);
      var ix0 = toInt(x);
      var iy0 = toInt(y);
      var ix1 = toInt(x + w);
      var iy1 = toInt(y + h);
      if (ix0 < 0) ix0 = 0;
      if (iy0 < 0) iy0 = 0;
      if (ix1 > vw) ix1 = vw;
      if (iy1 > vh) iy1 = vh;
      if (ix1 <= ix0 || iy1 <= iy0) return;

      if (lastColor !== norm) {
        ctx.fillStyle = norm;
        lastColor = norm;
      }
      ctx.fillRect(ix0, iy0, ix1 - ix0, iy1 - iy0);

      if (norm === PALETTE.ARTERIAL) {
        crimsonUsed = true;
      }
      if (ix0 < minX) minX = ix0;
      if (iy0 < minY) minY = iy0;
      if (ix1 > maxX) maxX = ix1;
      if (iy1 > maxY) maxY = iy1;
    }

    function px(x, y, size, color) {
      var s = Math.max(1, toInt(size != null ? size : 1));
      rawRect(x, y, s, s, color);
    }

    function hline(x0, x1, y, thick, color, on, off) {
      var a = toInt(Math.min(x0, x1));
      var b = toInt(Math.max(x0, x1));
      var iy = toInt(y);
      var th = Math.max(1, toInt(thick != null ? thick : 1));
      if (!on || !off) {
        rawRect(a, iy, (b - a) + 1, th, color);
        return;
      }
      var period = on + off;
      var step = Math.max(1, th);
      var idx = 0;
      for (var x = a; x <= b; x += step) {
        if ((idx % period) < on) {
          rawRect(x, iy, Math.min(step, b - x + 1), th, color);
        }
        idx++;
      }
    }

    function vline(x, y0, y1, thick, color, on, off) {
      var ix = toInt(x);
      var a = toInt(Math.min(y0, y1));
      var b = toInt(Math.max(y0, y1));
      var th = Math.max(1, toInt(thick != null ? thick : 1));
      if (!on || !off) {
        rawRect(ix, a, th, (b - a) + 1, color);
        return;
      }
      var period = on + off;
      var step = Math.max(1, th);
      var idx = 0;
      for (var y = a; y <= b; y += step) {
        if ((idx % period) < on) {
          rawRect(ix, y, th, Math.min(step, b - y + 1), color);
        }
        idx++;
      }
    }

    function frame(x, y, w, h, thick, color, on, off) {
      var ix = toInt(x);
      var iy = toInt(y);
      var iw = toInt(w);
      var ih = toInt(h);
      var th = Math.max(1, toInt(thick != null ? thick : 1));
      if (iw <= 0 || ih <= 0) return;
      hline(ix, ix + iw - 1, iy, th, color, on, off);
      hline(ix, ix + iw - 1, iy + ih - th, th, color, on, off);
      vline(ix, iy, iy + ih - 1, th, color, on, off);
      vline(ix + iw - th, iy, iy + ih - 1, th, color, on, off);
    }

    function knockoutFrame(x, y, w, h, thick, color, ko) {
      var th = Math.max(1, toInt(thick != null ? thick : 1));
      var rim = Math.max(1, toInt(ko != null ? ko : th));
      frame(x - rim, y - rim, w + rim * 2, h + rim * 2, th + rim * 2, PALETTE.ABYSS);
      frame(x, y, w, h, th, color);
    }

    function ditherRect(x, y, w, h, intensity, color, cellSize) {
      var ix0 = Math.max(0, toInt(x));
      var iy0 = Math.max(0, toInt(y));
      var ix1 = Math.min(vw, toInt(x + w));
      var iy1 = Math.min(vh, toInt(y + h));
      if (ix1 <= ix0 || iy1 <= iy0 || intensity <= 0) return;
      var cell = Math.max(1, toInt(cellSize != null ? cellSize : 1));
      var norm = normalizeColor(color, canCrimson);
      if (intensity >= 1) {
        rawRect(ix0, iy0, ix1 - ix0, iy1 - iy0, norm);
        return;
      }
      for (var py = iy0; py < iy1; py += cell) {
        var gy = Math.floor(py / cell);
        var rh = Math.min(cell, iy1 - py);
        for (var px0 = ix0; px0 < ix1; px0 += cell) {
          var gx = Math.floor(px0 / cell);
          if (bayer8Bit(gx, gy, intensity)) {
            rawRect(px0, py, Math.min(cell, ix1 - px0), rh, norm);
          }
        }
      }
    }

    function ditherBand(x, y, w, h, iStart, iEnd, color, opts) {
      var o = opts || {};
      var horizontal = Boolean(o.horizontal);
      var cell = Math.max(1, toInt(o.cellSize != null ? o.cellSize : 1));
      var ix0 = Math.max(0, toInt(x));
      var iy0 = Math.max(0, toInt(y));
      var ix1 = Math.min(vw, toInt(x + w));
      var iy1 = Math.min(vh, toInt(y + h));
      if (ix1 <= ix0 || iy1 <= iy0) return;
      var norm = normalizeColor(color, canCrimson);
      var spanX = Math.max(1, ix1 - ix0);
      var spanY = Math.max(1, iy1 - iy0);

      for (var py = iy0; py < iy1; py += cell) {
        var gy = Math.floor(py / cell);
        var rh = Math.min(cell, iy1 - py);
        var ty = (py - iy0) / spanY;
        for (var px0 = ix0; px0 < ix1; px0 += cell) {
          var gx = Math.floor(px0 / cell);
          var t = horizontal ? ((px0 - ix0) / spanX) : ty;
          var inten = lerp(iStart, iEnd, t);
          if (bayer8Bit(gx, gy, inten)) {
            rawRect(px0, py, Math.min(cell, ix1 - px0), rh, norm);
          }
        }
      }
    }

    function steppedLine(x0, y0, x1, y1, thick, color, on, off, knockout) {
      var ix0 = toInt(x0);
      var iy0 = toInt(y0);
      var ix1 = toInt(x1);
      var iy1 = toInt(y1);
      var th = Math.max(1, toInt(thick != null ? thick : 1));
      var half = th >> 1;

      if (knockout) {
        var ko = Math.max(1, toInt(typeof knockout === 'number' ? knockout : Math.max(1, th >> 1)));
        steppedLine(ix0, iy0, ix1, iy1, th + ko * 2, PALETTE.ABYSS, on, off, false);
      }

      var dx = Math.abs(ix1 - ix0);
      var dy = Math.abs(iy1 - iy0);
      var sx = ix0 < ix1 ? 1 : -1;
      var sy = iy0 < iy1 ? 1 : -1;
      var err = dx - dy;
      var period = (on && off) ? (on + off) : 0;
      var step = 0;

      while (true) {
        if (!period || ((Math.floor(step / th) % period) < on)) {
          rawRect(ix0 - half, iy0 - half, th, th, color);
        }
        if (ix0 === ix1 && iy0 === iy1) break;
        var e2 = err << 1;
        if (e2 > -dy) { err -= dy; ix0 += sx; }
        if (e2 < dx)  { err += dx; iy0 += sy; }
        step++;
      }
    }

    function steppedBeam(x0, y0, x1, y1, w0, w1, color, opts) {
      var o = opts || {};
      var norm = normalizeColor(color, canCrimson);
      var ditherScale = Math.max(1, toInt(o.ditherScale != null ? o.ditherScale : 1));
      var peak = o.peak != null ? clamp(o.peak, 0.05, 1.0) : 0.85;
      var fluteRays = o.fluteRays != null ? o.fluteRays : 3;
      var tReveal = o.tReveal != null ? clamp(o.tReveal, 0, 1) : 1;
      if (tReveal <= 0) return;

      var sx = toInt(x0), sy = toInt(y0);
      var ex = toInt(lerp(x0, x1, tReveal));
      var ey = toInt(lerp(y0, y1, tReveal));
      var dx = ex - sx, dy = ey - sy;
      var len = Math.hypot(dx, dy);
      if (len < 1) return;
      var ux = dx / len, uy = dy / len;
      var nx = -uy, ny = ux;

      var hw0 = Math.max(1, (w0 || 2) * 0.5);
      var hw1 = Math.max(1, (w1 || w0 || 4) * 0.5);
      var maxHW = Math.max(hw0, hw1) + ditherScale * 2;

      var bx0 = Math.max(0, toInt(Math.min(sx, ex) - maxHW));
      var by0 = Math.max(0, toInt(Math.min(sy, ey) - maxHW));
      var bx1 = Math.min(vw, toInt(Math.max(sx, ex) + maxHW));
      var by1 = Math.min(vh, toInt(Math.max(sy, ey) + maxHW));

      var coreColor = o.coreColor ? normalizeColor(o.coreColor, canCrimson) : null;
      var coreRatio = o.coreRatio != null ? clamp(o.coreRatio, 0, 0.9) : 0.32;

      for (var py = by0; py < by1; py += ditherScale) {
        var gy = Math.floor(py / ditherScale);
        var rh = Math.min(ditherScale, by1 - py);
        for (var px0 = bx0; px0 < bx1; px0 += ditherScale) {
          var rx = px0 - sx;
          var ry = py - sy;
          var along = rx * ux + ry * uy;
          if (along < 0 || along > len) continue;
          var t = along / len;
          var hw = lerp(hw0, hw1, t);
          var perp = Math.abs(rx * nx + ry * ny);
          if (perp > hw) continue;

          var uLat = perp / (hw || 1);
          var iLat = Math.pow(Math.max(0, 1 - uLat * uLat), 1.45);
          var iRib = fluteRays > 0 ? (0.76 + 0.24 * Math.cos(Math.PI * fluteRays * uLat)) : 1.0;
          var inten = peak * iLat * iRib;
          var gx = Math.floor(px0 / ditherScale);
          if (bayer8Bit(gx, gy, inten)) {
            var c = (coreColor && uLat <= coreRatio && inten > 0.65) ? coreColor : norm;
            rawRect(px0, py, Math.min(ditherScale, bx1 - px0), rh, c);
          }
        }
      }

      if (o.rimColor) {
        var rimThick = Math.max(1, toInt(o.rimThick != null ? o.rimThick : ditherScale));
        var rimKo = o.knockout ? rimThick : false;
        steppedLine(sx + nx * hw0, sy + ny * hw0, ex + nx * hw1, ey + ny * hw1, rimThick, o.rimColor, 0, 0, rimKo);
        steppedLine(sx - nx * hw0, sy - ny * hw0, ex - nx * hw1, ey - ny * hw1, rimThick, o.rimColor, 0, 0, rimKo);
      }
      if (o.coreWidth && coreColor) {
        steppedLine(sx, sy, ex, ey, o.coreWidth, coreColor, 0, 0, o.knockout ? 1 : false);
      }
    }

    function steppedRing(cx, cy, rx, ry, thick, color, on, off, knockout) {
      var icx = toInt(cx);
      var icy = toInt(cy);
      var irx = Math.max(1, toInt(rx));
      var iry = Math.max(1, toInt(ry != null ? ry : rx));
      var th = Math.max(1, toInt(thick != null ? thick : 1));
      var half = th >> 1;

      if (knockout) {
        var ko = Math.max(1, toInt(typeof knockout === 'number' ? knockout : Math.max(1, th >> 1)));
        steppedRing(icx, icy, irx, iry, th + ko * 2, PALETTE.ABYSS, on, off, false);
      }

      var steps = Math.max(24, Math.round(2 * Math.PI * Math.max(irx, iry) / Math.max(1, th * 0.85)));
      var period = (on && off) ? (on + off) : 0;
      var lastX = -999999;
      var lastY = -999999;
      for (var i = 0; i < steps; i++) {
        if (period && ((i % period) >= on)) continue;
        var a = (i * Math.PI * 2) / steps;
        var x = toInt(icx + Math.cos(a) * irx);
        var y = toInt(icy + Math.sin(a) * iry);
        if (x === lastX && y === lastY) continue;
        lastX = x;
        lastY = y;
        rawRect(x - half, y - half, th, th, color);
      }
    }

    function steppedArc(cx, cy, rx, ry, a0, a1, thick, color, on, off, knockout) {
      var icx = toInt(cx);
      var icy = toInt(cy);
      var irx = Math.max(1, toInt(rx));
      var iry = Math.max(1, toInt(ry != null ? ry : rx));
      var th = Math.max(1, toInt(thick != null ? thick : 1));
      var half = th >> 1;

      if (knockout) {
        var ko = Math.max(1, toInt(typeof knockout === 'number' ? knockout : Math.max(1, th >> 1)));
        steppedArc(icx, icy, irx, iry, a0, a1, th + ko * 2, PALETTE.ABYSS, on, off, false);
      }

      var span = Math.abs(a1 - a0);
      if (span < 1e-4) return;
      var steps = Math.max(12, Math.round(span * Math.max(irx, iry) / Math.max(1, th * 0.85)));
      var period = (on && off) ? (on + off) : 0;
      var lastX = -999999;
      var lastY = -999999;
      for (var i = 0; i <= steps; i++) {
        if (period && ((i % period) >= on)) continue;
        var a = a0 + (a1 - a0) * (i / steps);
        var x = toInt(icx + Math.cos(a) * irx);
        var y = toInt(icy + Math.sin(a) * iry);
        if (x === lastX && y === lastY) continue;
        lastX = x;
        lastY = y;
        rawRect(x - half, y - half, th, th, color);
      }
    }

    function steppedDiamond(cx, cy, rx, ry, color, filled, thick, knockout) {
      var icx = toInt(cx);
      var icy = toInt(cy);
      var irx = Math.max(1, toInt(rx));
      var iry = Math.max(1, toInt(ry != null ? ry : rx));
      var th = Math.max(1, toInt(thick != null ? thick : 1));

      if (filled) {
        if (knockout) {
          var ko = Math.max(1, toInt(typeof knockout === 'number' ? knockout : th));
          steppedDiamond(icx, icy, irx + ko, iry + ko, PALETTE.ABYSS, true, th, false);
        }
        for (var dy = -iry; dy <= iry; dy++) {
          var span = Math.floor(irx * (1 - Math.abs(dy) / (iry + 0.0001)));
          if (span >= 0) {
            rawRect(icx - span, icy + dy, span * 2 + 1, 1, color);
          }
        }
        return;
      }

      var koArg = knockout || false;
      steppedLine(icx, icy - iry, icx + irx, icy, th, color, 0, 0, koArg);
      steppedLine(icx + irx, icy, icx, icy + iry, th, color, 0, 0, koArg);
      steppedLine(icx, icy + iry, icx - irx, icy, th, color, 0, 0, koArg);
      steppedLine(icx - irx, icy, icx, icy - iry, th, color, 0, 0, koArg);
    }

    function octagon(cx, cy, hw, hh, chamfer, color, filled, thick, knockout) {
      var icx = toInt(cx);
      var icy = toInt(cy);
      var ihw = Math.max(2, toInt(hw));
      var ihh = Math.max(2, toInt(hh != null ? hh : hw));
      var ch = clampInt(chamfer != null ? chamfer : Math.round(Math.min(ihw, ihh) * 0.34), 1, Math.min(ihw, ihh) - 1);
      var th = Math.max(1, toInt(thick != null ? thick : 1));

      if (filled) {
        if (knockout) {
          var ko = Math.max(1, toInt(typeof knockout === 'number' ? knockout : th));
          octagon(icx, icy, ihw + ko, ihh + ko, ch + ko, PALETTE.ABYSS, true, th, false);
        }
        var lim = ihw + ihh - ch;
        for (var dy = -ihh; dy <= ihh; dy++) {
          var ady = Math.abs(dy);
          var maxDx = Math.min(ihw, lim - ady);
          if (maxDx >= 0) {
            rawRect(icx - maxDx, icy + dy, maxDx * 2 + 1, 1, color);
          }
        }
        return;
      }

      var pts = [
        [icx - (ihw - ch), icy - ihh],
        [icx + (ihw - ch), icy - ihh],
        [icx + ihw, icy - (ihh - ch)],
        [icx + ihw, icy + (ihh - ch)],
        [icx + (ihw - ch), icy + ihh],
        [icx - (ihw - ch), icy + ihh],
        [icx - ihw, icy + (ihh - ch)],
        [icx - ihw, icy - (ihh - ch)]
      ];
      var koArg = knockout || false;
      for (var i = 0; i < 8; i++) {
        var a = pts[i];
        var b = pts[(i + 1) & 7];
        steppedLine(a[0], a[1], b[0], b[1], th, color, 0, 0, koArg);
      }
    }

    function steppedOctagram(cx, cy, r, thick, color, knockout) {
      var icx = toInt(cx);
      var icy = toInt(cy);
      var ir = Math.max(3, toInt(r));
      var sq = Math.max(2, toInt(ir * 0.7071));
      var th = Math.max(1, toInt(thick != null ? thick : 1));
      var koArg = knockout || false;
      // Axis-aligned square
      steppedLine(icx - sq, icy - sq, icx + sq, icy - sq, th, color, 0, 0, koArg);
      steppedLine(icx + sq, icy - sq, icx + sq, icy + sq, th, color, 0, 0, koArg);
      steppedLine(icx + sq, icy + sq, icx - sq, icy + sq, th, color, 0, 0, koArg);
      steppedLine(icx - sq, icy + sq, icx - sq, icy - sq, th, color, 0, 0, koArg);
      // 45-degree rotated diamond
      steppedDiamond(icx, icy, ir, ir, color, false, th, koArg);
    }

    function bayerRadial(cx, cy, rx, ry, color, opts) {
      var o = opts || {};
      var norm = normalizeColor(color, canCrimson);
      var icx = toInt(cx);
      var icy = toInt(cy);
      var irx = Math.max(1, toInt(rx));
      var iry = Math.max(1, toInt(ry != null ? ry : rx));
      var dot = Math.max(1, toInt(o.dotSize != null ? o.dotSize : 1));
      var peak = o.peak != null ? clamp(o.peak, 0.05, 1.0) : 0.75;
      var power = o.power != null ? o.power : 1.5;
      var rawInner = o.innerR != null ? o.innerR : 0;
      var innerR = clamp(rawInner > 1 ? rawInner / Math.max(irx, iry) : rawInner, 0, 0.95);

      var x0 = Math.max(0, icx - irx);
      var y0 = Math.max(0, icy - iry);
      var x1 = Math.min(vw, icx + irx);
      var y1 = Math.min(vh, icy + iry);

      for (var py = y0; py < y1; py += dot) {
        var gy = Math.floor(py / dot);
        var dy = (py - icy) / iry;
        var rh = Math.min(dot, y1 - py);
        for (var px0 = x0; px0 < x1; px0 += dot) {
          var dx = (px0 - icx) / irx;
          var dist = Math.hypot(dx, dy);
          if (dist > 1 || dist < innerR) continue;
          var t = (dist - innerR) / (1 - innerR || 1);
          var inten = peak * Math.pow(Math.max(0, 1 - t), power);
          var gx = Math.floor(px0 / dot);
          if (bayer8Bit(gx, gy, inten)) {
            rawRect(px0, py, Math.min(dot, x1 - px0), rh, norm);
          }
        }
      }
    }

    function cornerBrackets(x, y, w, h, arm, thick, color, knockout) {
      var ix = toInt(x), iy = toInt(y), iw = toInt(w), ih = toInt(h);
      var th = Math.max(1, toInt(thick != null ? thick : 1));
      var a = clampInt(arm != null ? arm : Math.round(Math.min(iw, ih) * 0.28), th * 2, Math.max(th * 2, Math.min(iw, ih) >> 1));
      var x1 = ix + iw - 1;
      var y1 = iy + ih - 1;

      if (knockout) {
        var ko = Math.max(1, toInt(typeof knockout === 'number' ? knockout : th));
        cornerBrackets(ix - ko, iy - ko, iw + ko * 2, ih + ko * 2, a + ko, th + ko * 2, PALETTE.ABYSS, false);
      }

      // Top-left
      hline(ix, ix + a, iy, th, color);
      vline(ix, iy, iy + a, th, color);
      // Top-right
      hline(x1 - a, x1, iy, th, color);
      vline(x1 - th + 1, iy, iy + a, th, color);
      // Bottom-left
      hline(ix, ix + a, y1 - th + 1, th, color);
      vline(ix, y1 - a, y1, th, color);
      // Bottom-right
      hline(x1 - a, x1, y1 - th + 1, th, color);
      vline(x1 - th + 1, y1 - a, y1, th, color);
    }

    function zigguratCorner(x, y, w, h, scale, color, knockout) {
      var s = Math.max(1, toInt(scale != null ? scale : 1));
      var arm = s * 5;
      cornerBrackets(x, y, w, h, arm, s, color, knockout);
      cornerBrackets(x + s * 2, y + s * 2, Math.max(4, w - s * 4), Math.max(4, h - s * 4), s * 3, s, color, false);
    }

    function drawBitmapGlyph(glyphOrRows, cx, cy, scale, color, opts) {
      var rows = typeof glyphOrRows === 'string' ? GLYPH_BITMAPS[glyphOrRows.toUpperCase()] : glyphOrRows;
      if (!rows || !rows.length) return { x: toInt(cx), y: toInt(cy), w: 0, h: 0 };
      var o = opts || {};
      var s = Math.max(1, toInt(scale != null ? scale : 1));
      var rh = rows.length;
      var rw = rows[0].length;
      var totalW = rw * s;
      var totalH = rh * s;
      var x0 = o.topLeft ? toInt(cx) : toInt(cx - totalW / 2);
      var y0 = o.topLeft ? toInt(cy) : toInt(cy - totalH / 2);
      var norm = normalizeColor(color || PALETTE.STARK, canCrimson);
      var knockout = o.knockout !== false;

      if (knockout) {
        for (var ky = 0; ky < rh; ky++) {
          var krow = rows[ky];
          for (var kx = 0; kx < rw; kx++) {
            var kch = krow[kx];
            if (kch === '#' || kch === '0') {
              rawRect(x0 + kx * s - s, y0 + ky * s - s, s * 3, s * 3, PALETTE.ABYSS);
            }
          }
        }
      }

      for (var y = 0; y < rh; y++) {
        var row = rows[y];
        for (var x = 0; x < rw; x++) {
          var ch = row[x];
          if (ch === '#') {
            rawRect(x0 + x * s, y0 + y * s, s, s, norm);
          } else if (ch === '0') {
            rawRect(x0 + x * s, y0 + y * s, s, s, PALETTE.ABYSS);
          }
        }
      }
      return { x: x0, y: y0, w: totalW, h: totalH };
    }

    function bitmap(x, y, rows, scale, color, bgKnockout) {
      return drawBitmapGlyph(rows, x, y, scale, color, { topLeft: true, knockout: bgKnockout !== false });
    }

    function glyphText(cx, cy, text, scale, color, knockout) {
      var str = String(text || '').toUpperCase();
      if (!str.length) return { x: toInt(cx), y: toInt(cy), w: 0, h: 0 };
      var s = Math.max(1, toInt(scale != null ? scale : 1));
      var charW = 3 * s;
      var gap = s;
      var totalW = str.length * charW + (str.length - 1) * gap;
      var totalH = 5 * s;
      var x0 = toInt(cx - totalW / 2);
      var y0 = toInt(cy - totalH / 2);
      var useKo = knockout !== false;

      if (useKo) {
        rawRect(x0 - s, y0 - s, totalW + s * 2, totalH + s * 2, PALETTE.ABYSS);
      }
      for (var i = 0; i < str.length; i++) {
        var g = FONT_3X5[str[i]] || FONT_3X5[' '];
        var gx0 = x0 + i * (charW + gap);
        for (var ry = 0; ry < 5; ry++) {
          var row = g[ry];
          for (var rx = 0; rx < 3; rx++) {
            if (row[rx] === '#') {
              rawRect(gx0 + rx * s, y0 + ry * s, s, s, color || PALETTE.STARK);
            }
          }
        }
      }
      return { x: x0, y: y0, w: totalW, h: totalH };
    }

    function getBounds() {
      if (minX === Infinity || maxX <= minX || maxY <= minY) {
        return { x: 0, y: 0, w: 0, h: 0 };
      }
      return {
        x: minX,
        y: minY,
        w: maxX - minX,
        h: maxY - minY
      };
    }

    function getCrimsonUsed() {
      return Boolean(canCrimson && crimsonUsed);
    }

    return {
      width: vw,
      height: vh,
      allowCrimson: canCrimson,
      px: px,
      rect: rawRect,
      hline: hline,
      vline: vline,
      frame: frame,
      knockoutFrame: knockoutFrame,
      ditherRect: ditherRect,
      ditherBand: ditherBand,
      line: steppedLine,
      steppedLine: steppedLine,
      beam: steppedBeam,
      steppedBeam: steppedBeam,
      ring: steppedRing,
      steppedRing: steppedRing,
      arc: steppedArc,
      steppedArc: steppedArc,
      diamond: steppedDiamond,
      steppedDiamond: steppedDiamond,
      octagon: octagon,
      steppedOctagram: steppedOctagram,
      bayerRadial: bayerRadial,
      cornerBrackets: cornerBrackets,
      zigguratCorner: zigguratCorner,
      bitmap: bitmap,
      drawBitmapGlyph: drawBitmapGlyph,
      glyphText: glyphText,
      getBounds: getBounds,
      getCrimsonUsed: getCrimsonUsed
    };
  }

  // =========================================================================
  // 01_anchors_eyemod.js — Geometry Normalization, Strict Seat-ID Anchors &
  //                        getEyeMod Pose Curves (12 Track 3 Rituals)
  // =========================================================================
  // Relies on closure-scoped bindings from 00_header_primitives.js:
  //   SUPPORTED_RITUALS, SUPPORTED_SET, BANNED_RITES, CRIMSON_ALLOWED,
  //   toInt, clamp, clampInt, lerp, smoothstep, phaseT
  // and hoisted assertSupportedRitual from 06_umd_footer.js.

  const MONOCHROME_RITUALS = Object.freeze({
    CHALICE: true,
    SHOT_BLANK: true,
    OATH: true,
    PURGE: true,
    TOLL: true,
    OMEN: true,
    TRADE_EXCHANGE: true,
    CONVERT: true,
    WINNER_JUDGMENT: true
  });

  const SEAT_ID_RE = /^\d+$/;

  const ACTOR_KEYS = Object.freeze([
    'actor', 'actorId', 'shooter', 'shooterId', 'shooterSeat',
    'caster', 'casterId', 'casterSeat', 'seatA', 'from', 'seat', 'seatId'
  ]);

  const TARGET_KEYS = Object.freeze([
    'target', 'targetId', 'targetSeat', 'seatB', 'to'
  ]);

  const WINNER_KEYS = Object.freeze([
    'winner', 'winnerId', 'winnerSeat',
    'target', 'targetId', 'targetSeat',
    'actor', 'actorId'
  ]);

  const SELF_DEFAULT_TARGET_RITUALS = Object.freeze({
    CHALICE: true
  });

  function _validateEyeModRitual(raw) {
    if (typeof assertSupportedRitual === 'function') {
      return assertSupportedRitual(raw);
    }
    const canon = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
    if (BANNED_RITES[canon]) {
      throw new RangeError('[OLMRitualOccultPack] Anonymous Rite rituals are strictly forbidden: ' + canon);
    }
    if (!SUPPORTED_SET[canon]) {
      throw new RangeError('[OLMRitualOccultPack] Unsupported ritual type: ' + String(raw));
    }
    return canon;
  }

  function _firstFinite() {
    for (let i = 0; i < arguments.length; i++) {
      const v = arguments[i];
      if (typeof v === 'number' && Number.isFinite(v)) return v;
    }
    return null;
  }

  function normalizeGeom(geom, ctx, opts) {
    const g = (geom && typeof geom === 'object') ? geom : {};
    const o = (opts && typeof opts === 'object') ? opts : {};
    const canvasW = (ctx && ctx.canvas && Number.isFinite(ctx.canvas.width)) ? ctx.canvas.width : null;
    const canvasH = (ctx && ctx.canvas && Number.isFinite(ctx.canvas.height)) ? ctx.canvas.height : null;

    const rawW = _firstFinite(
      g.width, g.w, g.W, g.stageW,
      g.viewport && g.viewport.width,
      canvasW,
      1280
    );
    const rawH = _firstFinite(
      g.height, g.h, g.H, g.stageH,
      g.viewport && g.viewport.height,
      canvasH,
      720
    );
    const width = Math.max(240, toInt(rawW));
    const height = Math.max(240, toInt(rawH));

    const rawCx = _firstFinite(
      g.cx, g.eyeCenterX,
      g.eye && g.eye.cx,
      g.stage && g.stage.cx,
      width >> 1
    );
    const rawCy = _firstFinite(
      g.cy, g.eyeCenterY,
      g.eye && g.eye.cy,
      g.stage && g.stage.cy,
      Math.round(height * 0.44)
    );
    const cx = clampInt(rawCx, 0, width);
    const cy = clampInt(rawCy, 0, height);

    const rawScale = _firstFinite(
      o.pixelScale, g.pixelScale, g.k,
      g.eye && g.eye.scale,
      g.scale,
      width >= 1024 ? 2 : 1
    );
    const pixelScale = Math.max(1, toInt(rawScale));

    const rawEyeRx = _firstFinite(
      g.eyeRx, g.hw,
      (g.eye && Number.isFinite(g.eye.w)) ? g.eye.w / 2 : null,
      g.eyeRadius,
      60 * pixelScale
    );
    const eyeRx = Math.max(12, toInt(rawEyeRx));

    const rawEyeRy = _firstFinite(
      g.eyeRy, g.hh,
      (g.eye && Number.isFinite(g.eye.h)) ? g.eye.h / 2 : null,
      Math.round(eyeRx * 0.5)
    );
    const eyeRy = Math.max(8, toInt(rawEyeRy));

    const rawEyeRadius = _firstFinite(g.eyeRadius, Math.max(eyeRx, eyeRy));
    const eyeRadius = Math.max(12, toInt(rawEyeRadius));

    const dpr = (typeof g.dpr === 'number' && Number.isFinite(g.dpr) && g.dpr > 0) ? g.dpr : 1;

    const srcSafe = (o.safeRect && typeof o.safeRect === 'object')
      ? o.safeRect
      : ((g.safeRect && typeof g.safeRect === 'object') ? g.safeRect : null);
    let sx = 0, sy = 0, sw = width, sh = height;
    if (srcSafe && Number.isFinite(srcSafe.x) && Number.isFinite(srcSafe.y) &&
        Number.isFinite(srcSafe.w) && Number.isFinite(srcSafe.h)) {
      sx = clampInt(srcSafe.x, 0, width);
      sy = clampInt(srcSafe.y, 0, height);
      const sx1 = clampInt(srcSafe.x + srcSafe.w, sx, width);
      const sy1 = clampInt(srcSafe.y + srcSafe.h, sy, height);
      sw = Math.max(0, sx1 - sx);
      sh = Math.max(0, sy1 - sy);
    }

    return {
      width: width,
      height: height,
      W: width,
      H: height,
      cx: cx,
      cy: cy,
      pixelScale: pixelScale,
      eyeRx: eyeRx,
      eyeRy: eyeRy,
      eyeRadius: eyeRadius,
      dpr: dpr,
      safeRect: { x: sx, y: sy, w: sw, h: sh },
      reducedMotion: Boolean(o.reducedMotion || g.reducedMotion)
    };
  }

  function normalizeSeatId(rawId) {
    if (rawId === null || rawId === undefined || typeof rawId === 'boolean') return null;
    if (typeof rawId === 'number') {
      if (!Number.isInteger(rawId) || rawId < 0) return null;
      return String(rawId);
    }
    if (typeof rawId === 'string') {
      const trimmed = rawId.trim();
      if (!SEAT_ID_RE.test(trimmed)) return null;
      return String(Number(trimmed));
    }
    return null;
  }

  function pickFirstSeatId(payload, keys) {
    if (!payload || typeof payload !== 'object') return null;
    for (let i = 0; i < keys.length; i++) {
      const v = payload[keys[i]];
      if (v !== undefined && v !== null) {
        const norm = normalizeSeatId(v);
        if (norm !== null) return norm;
      }
    }
    return null;
  }

  function extractSeatIds(ritualType, payload) {
    const p = (payload && typeof payload === 'object') ? payload : {};
    if (ritualType === 'WINNER_JUDGMENT') {
      const winnerKey = pickFirstSeatId(p, WINNER_KEYS);
      return { actorKey: null, targetKey: winnerKey, isSelf: false };
    }
    const actorKey = pickFirstSeatId(p, ACTOR_KEYS);
    if (ritualType === 'OMEN' || ritualType === 'PURGE') {
      return { actorKey: actorKey, targetKey: null, isSelf: false };
    }
    let targetKey = pickFirstSeatId(p, TARGET_KEYS);
    if (targetKey === null && SELF_DEFAULT_TARGET_RITUALS[ritualType]) {
      targetKey = actorKey;
    }
    if (targetKey === null && (ritualType === 'SHOT_BLANK' || ritualType === 'SHOT_LIVE') && p.selfShot === true) {
      targetKey = actorKey;
    }
    const isSelf = Boolean(
      (actorKey !== null && targetKey !== null && actorKey === targetKey) ||
      (ritualType === 'SHOT_BLANK' && p.selfShot === true)
    );
    return { actorKey: actorKey, targetKey: targetKey, isSelf: isSelf };
  }

  function resolveAnchor(anchorsById, rawId, geom, opts) {
    if (Array.isArray(anchorsById)) {
      if (opts && opts.strict) {
        throw new TypeError('[OLMRitualOccultPack] anchorsById must be an ID-keyed map, NEVER an Array');
      }
      return null;
    }
    if (!anchorsById || typeof anchorsById !== 'object') {
      if (opts && opts.strict) {
        throw new RangeError('[OLMRitualOccultPack] Missing anchorsById map');
      }
      return null;
    }

    const key = normalizeSeatId(rawId);
    if (key === null) return null;

    if (!Object.prototype.hasOwnProperty.call(anchorsById, key)) {
      if (opts && opts.strict) {
        throw new RangeError('[OLMRitualOccultPack] Seat ID not found in anchorsById: ' + key);
      }
      return null;
    }

    const raw = anchorsById[key];
    if (!raw || typeof raw !== 'object') {
      throw new RangeError('[OLMRitualOccultPack] Invalid anchor object for seat ID: ' + key);
    }

    // Detect host-side visual-slot mis-keying immediately
    const declaredId = (raw.id !== undefined && raw.id !== null) ? raw.id : raw.seatId;
    if (declaredId !== undefined && declaredId !== null) {
      const normDeclared = normalizeSeatId(declaredId);
      if (normDeclared !== null && normDeclared !== key) {
        throw new RangeError(
          '[OLMRitualOccultPack] Rotated-seat map corruption: key "' + key +
          '" holds anchor with id "' + normDeclared + '"'
        );
      }
    }

    // Authoritative frameRect extraction (guarantees 0px anchor drift)
    const rectSrc = raw.frameRect || raw.flashRect || raw.recoilBounds || null;
    let fx, fy, fw, fh;
    if (rectSrc &&
        Number.isFinite(rectSrc.x) && Number.isFinite(rectSrc.y) &&
        Number.isFinite(rectSrc.w) && Number.isFinite(rectSrc.h)) {
      fx = toInt(rectSrc.x);
      fy = toInt(rectSrc.y);
      fw = Math.max(16, toInt(rectSrc.w));
      fh = Math.max(16, toInt(rectSrc.h));
    } else {
      const rawW = Number.isFinite(raw.w) ? raw.w : (Number.isFinite(raw.halfW) ? raw.halfW * 2 : 72);
      const rawH = Number.isFinite(raw.h) ? raw.h : (Number.isFinite(raw.halfH) ? raw.halfH * 2 : rawW);
      fw = Math.max(16, toInt(rawW));
      fh = Math.max(16, toInt(rawH));
      const hasCenter = (raw.center && Number.isFinite(raw.center.x) && Number.isFinite(raw.center.y)) ||
                        (Number.isFinite(raw.cx) && Number.isFinite(raw.cy));
      if (hasCenter) {
        const cX = toInt(Number.isFinite(raw.cx) ? raw.cx : raw.center.x);
        const cY = toInt(Number.isFinite(raw.cy) ? raw.cy : raw.center.y);
        fx = toInt(cX - fw / 2);
        fy = toInt(cY - fh / 2);
      } else if (Number.isFinite(raw.x) && Number.isFinite(raw.y)) {
        fx = toInt(raw.x);
        fy = toInt(raw.y);
      } else {
        throw new RangeError('[OLMRitualOccultPack] Anchor for seat ' + key + ' lacks frameRect and coordinates');
      }
    }

    const cx = toInt(fx + fw / 2);
    const cy = toInt(fy + fh / 2);
    const halfW = toInt(fw / 2);
    const halfH = toInt(fh / 2);
    const minSide = Math.min(fw, fh);
    const u = Math.max(1, Math.round(minSide / 36));
    const isYou = Boolean(raw.isYou);

    const gW = geom ? _firstFinite(geom.width, geom.W) : null;
    const gH = geom ? _firstFinite(geom.height, geom.H) : null;
    const isDock = Boolean(
      raw.dock || raw.isDock || isYou ||
      (gW !== null && gH !== null &&
        (fy + fh) >= (gH - Math.max(24, Math.round(gH * 0.14))) &&
        fx <= Math.round(gW * 0.35))
    );

    return Object.freeze({
      id: Number(key),
      key: key,
      cx: cx,
      cy: cy,
      x: cx,
      y: cy,
      w: fw,
      h: fh,
      halfW: halfW,
      halfH: halfH,
      u: u,
      dock: isDock,
      isDock: isDock,
      isYou: isYou,
      center: Object.freeze({ x: cx, y: cy }),
      frameRect: Object.freeze({ x: fx, y: fy, w: fw, h: fh }),
      sightlineRoot: raw.sightlineRoot || null,
      crownApex: raw.crownApex || null
    });
  }

  function resolvePayloadSeats(ritualType, payload, anchorsById, geom, opts) {
    const ids = extractSeatIds(ritualType, payload);
    const actorAnchor = ids.actorKey !== null
      ? resolveAnchor(anchorsById, ids.actorKey, geom, opts)
      : null;
    const targetAnchor = ids.targetKey !== null
      ? (ids.targetKey === ids.actorKey && actorAnchor
          ? actorAnchor
          : resolveAnchor(anchorsById, ids.targetKey, geom, opts))
      : null;
    return {
      actorId: ids.actorKey !== null ? Number(ids.actorKey) : null,
      targetId: ids.targetKey !== null ? Number(ids.targetKey) : null,
      actorKey: ids.actorKey,
      targetKey: ids.targetKey,
      isSelf: ids.isSelf,
      actorAnchor: actorAnchor,
      targetAnchor: targetAnchor
    };
  }

  // ---- Layout & Zero-Clip Helpers ----

  function seatUnit(anchor, g) {
    const minDim = Math.min(anchor.w, anchor.h);
    const k = g && g.pixelScale ? g.pixelScale : 1;
    const u = clampInt(Math.round(minDim / 36), 1, k * 2);
    const rimPad = Math.max(2 * u, Math.round(minDim * 0.08));
    return { u: u, rimPad: rimPad, minDim: minDim };
  }

  function rayToFrameEdge(ox, oy, anchor, pad) {
    const p = Number.isFinite(pad) ? pad : 0;
    const dx = anchor.cx - ox;
    const dy = anchor.cy - oy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-6) {
      return { x: anchor.cx, y: anchor.frameRect.y - toInt(p), ux: 0, uy: -1, dist: 0 };
    }
    const ux = dx / dist;
    const uy = dy / dist;
    const tHitX = Math.abs(ux) > 1e-6 ? (anchor.halfW + p) / Math.abs(ux) : Infinity;
    const tHitY = Math.abs(uy) > 1e-6 ? (anchor.halfH + p) / Math.abs(uy) : Infinity;
    const tHit = Math.min(tHitX, tHitY, dist * 0.48);
    return {
      x: toInt(anchor.cx - ux * tHit),
      y: toInt(anchor.cy - uy * tHit),
      ux: ux,
      uy: uy,
      dist: dist
    };
  }

  function clampedFrameBox(anchor, pad, g) {
    const p = toInt(pad || 0);
    const k = g && g.pixelScale ? g.pixelScale : 1;
    const margin = Math.max(2, k);
    const W = g.width;
    const H = g.height;
    const fr = anchor.frameRect;
    const x0 = clampInt(fr.x - p, margin, W - margin);
    const y0 = clampInt(fr.y - p, margin, H - margin);
    const x1 = clampInt(fr.x + fr.w + p, x0, W - margin);
    const y1 = clampInt(fr.y + fr.h + p, y0, H - margin);
    return { x0: x0, y0: y0, x1: x1, y1: y1, w: x1 - x0, h: y1 - y0 };
  }

  function placeCrestAbove(anchor, crestW, crestH, gap, g) {
    const k = g && g.pixelScale ? g.pixelScale : 1;
    const margin = Math.max(2, k);
    const W = g.width;
    const H = g.height;
    const cw = Math.max(1, toInt(crestW));
    const ch = Math.max(1, toInt(crestH));
    const gp = Math.max(2, toInt(gap || 4));
    const fr = anchor.frameRect;
    const isNearBottom = Boolean(anchor.isDock || anchor.dock || anchor.isYou) ||
                         (fr.y + fr.h + ch + gp > H - margin);
    const isNearTop = (fr.y - ch - gp < margin);

    let y;
    if (!isNearTop) {
      y = fr.y - gp - ch;
    } else if (!isNearBottom) {
      y = fr.y + fr.h + gp;
    } else {
      y = Math.max(margin, fr.y + margin);
    }

    const x = clampInt(anchor.cx - (cw >> 1), margin, Math.max(margin, W - margin - cw));
    y = clampInt(y, margin, Math.max(margin, H - margin - ch));
    return { x: x, y: y };
  }

  function gazeVector(g, anchor) {
    if (!anchor || !g) return { gazeX: 0, gazeY: 0 };
    const dx = anchor.cx - g.cx;
    const dy = anchor.cy - g.cy;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) return { gazeX: 0, gazeY: 0 };
    return {
      gazeX: clamp((dx / d) * 0.9, -1, 1),
      gazeY: clamp((dy / d) * 0.85, -1, 1)
    };
  }

  function _gazeToPoint(g, px, py) {
    const dx = px - g.cx;
    const dy = py - g.cy;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) return { gazeX: 0, gazeY: 0 };
    return {
      gazeX: clamp((dx / d) * 0.9, -1, 1),
      gazeY: clamp((dy / d) * 0.85, -1, 1)
    };
  }

  // ---- getEyeMod(ritualType, tNorm, geom, anchorsById, payload) ----

  function getEyeMod(ritualType, tNorm, geom, anchorsById, payload) {
    const canon = _validateEyeModRitual(ritualType);
    const t = clamp(Number.isFinite(tNorm) ? tNorm : 0.5, 0, 1);
    const g = normalizeGeom(geom, null, null);
    const p = (payload && typeof payload === 'object') ? payload : {};
    const seats = resolvePayloadSeats(canon, p, anchorsById, g);

    const primaryAnchor = seats.targetAnchor || seats.actorAnchor || null;
    const gv = gazeVector(g, primaryAnchor);

    let state = 'idle';
    let open = 0.88;
    let gazeX = 0;
    let gazeY = 0;
    let pupilScale = 1.0;
    let sunburstScale = 0.82;
    let irisTickCount = 24;

    switch (canon) {
      case 'CHALICE': {
        // Act 1 (0.00-0.22): pause/gather inside iris; Act 2-3 (0.22-0.82): cathedral beam; Act 4: settle
        const gazeW = t < 0.14 ? phaseT(t, 0.0, 0.14) : (t > 0.82 ? 1 - phaseT(t, 0.82, 1.0) : 1);
        gazeX = gv.gazeX * gazeW;
        gazeY = gv.gazeY * gazeW;
        if (t < 0.22) {
          const u = phaseT(t, 0.0, 0.22);
          state = 'watchful';
          open = lerp(0.88, 0.78, u);
          pupilScale = lerp(1.00, 0.74, u);
          sunburstScale = lerp(0.82, 0.96, u);
          irisTickCount = Math.round(lerp(18, 24, u));
        } else if (t < 0.82) {
          const u = phaseT(t, 0.22, 0.82);
          state = u < 0.75 ? 'judgment' : 'watchful';
          open = u < 0.25 ? lerp(0.78, 1.04, u / 0.25) : lerp(1.04, 0.96, (u - 0.25) / 0.75);
          pupilScale = u < 0.25 ? lerp(0.74, 1.18, u / 0.25) : lerp(1.18, 1.02, (u - 0.25) / 0.75);
          sunburstScale = u < 0.35 ? lerp(0.96, 1.18, u / 0.35) : lerp(1.18, 0.94, (u - 0.35) / 0.65);
          irisTickCount = 24;
        } else {
          const u = phaseT(t, 0.82, 1.0);
          state = 'idle';
          open = lerp(0.96, 0.88, u);
          pupilScale = lerp(1.02, 1.00, u);
          sunburstScale = lerp(0.94, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'SHOT_BLANK': {
        // High-tension chamber-click misfire (strictly monochrome, never 'live')
        const gazeW = t < 0.12 ? phaseT(t, 0.0, 0.12) : (t > 0.78 ? 1 - phaseT(t, 0.78, 1.0) : 1);
        gazeX = gv.gazeX * gazeW;
        gazeY = gv.gazeY * gazeW;
        if (t < 0.32) {
          const u = phaseT(t, 0.0, 0.32);
          state = 'watchful';
          open = lerp(0.88, 1.00, u);
          pupilScale = lerp(1.00, 0.64, u);
          sunburstScale = lerp(0.82, 0.96, u);
          irisTickCount = Math.round(lerp(24, 12, u));
        } else if (t < 0.72) {
          const u = phaseT(t, 0.32, 0.72);
          state = 'watchful';
          // Sharp dry-fire recoil flutter at 0.32-0.44, then hollow relief + self-blank bonus lift
          open = u < 0.25 ? lerp(1.00, 0.66, u / 0.25) : lerp(0.66, 0.98, (u - 0.25) / 0.75);
          pupilScale = u < 0.25 ? lerp(0.64, 1.12, u / 0.25) : lerp(1.12, 0.94, (u - 0.25) / 0.75);
          sunburstScale = seats.isSelf ? lerp(0.96, 1.06, Math.sin(u * Math.PI)) : lerp(0.96, 0.88, u);
          irisTickCount = u < 0.30 ? 8 : 24;
        } else {
          const u = phaseT(t, 0.72, 1.0);
          state = 'idle';
          open = lerp(0.98, 0.88, u);
          pupilScale = lerp(0.94, 1.00, u);
          sunburstScale = lerp(0.88, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'SHOT_LIVE': {
        // Heavy crimson lethal strike ('live' permitted)
        const gazeW = t < 0.10 ? phaseT(t, 0.0, 0.10) : (t > 0.86 ? 1 - phaseT(t, 0.86, 1.0) : 1);
        gazeX = gv.gazeX * gazeW;
        gazeY = gv.gazeY * gazeW;
        if (t < 0.16) {
          const u = phaseT(t, 0.0, 0.16);
          state = u < 0.65 ? 'watchful' : 'live';
          open = lerp(0.88, 1.04, u);
          pupilScale = lerp(1.00, 0.60, u);
          sunburstScale = lerp(0.82, 1.08, u);
          irisTickCount = 24;
        } else if (t < 0.56) {
          const u = phaseT(t, 0.16, 0.56);
          state = 'live';
          open = 1.06;
          pupilScale = lerp(0.60, 0.58, u);
          sunburstScale = lerp(1.08, 1.24, u);
          irisTickCount = 24;
        } else if (t < 0.86) {
          const u = phaseT(t, 0.56, 0.86);
          state = 'live';
          open = lerp(1.06, 0.96, u);
          pupilScale = lerp(1.22, 0.98, u);
          sunburstScale = lerp(1.24, 0.96, u);
          irisTickCount = 24;
        } else {
          const u = phaseT(t, 0.86, 1.0);
          state = 'idle';
          open = lerp(0.96, 0.88, u);
          pupilScale = lerp(0.98, 1.00, u);
          sunburstScale = lerp(0.96, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'OATH': {
        // Pact thread actor -> target + ward seal (strictly monochrome)
        const vA = gazeVector(g, seats.actorAnchor || primaryAnchor);
        const vT = gazeVector(g, seats.targetAnchor || primaryAnchor);
        if (t < 0.22) {
          const u = phaseT(t, 0.0, 0.22);
          state = 'watchful';
          gazeX = lerp(0, vA.gazeX, u);
          gazeY = lerp(0, vA.gazeY, u);
          open = lerp(0.88, 0.96, u);
          pupilScale = lerp(1.00, 0.84, u);
          sunburstScale = lerp(0.82, 0.94, u);
          irisTickCount = 24;
        } else if (t < 0.82) {
          const u = phaseT(t, 0.22, 0.82);
          const sweep = smoothstep(0.0, 0.45, u);
          state = u > 0.35 ? 'judgment' : 'watchful';
          gazeX = lerp(vA.gazeX, vT.gazeX, sweep);
          gazeY = lerp(vA.gazeY, vT.gazeY, sweep);
          open = lerp(0.96, 0.98, Math.sin(u * Math.PI));
          pupilScale = lerp(0.84, 0.90, u);
          sunburstScale = lerp(0.94, 1.02, Math.sin(u * Math.PI));
          irisTickCount = 24;
        } else {
          const u = phaseT(t, 0.82, 1.0);
          state = 'idle';
          gazeX = lerp(vT.gazeX, 0, u);
          gazeY = lerp(vT.gazeY, 0, u);
          open = lerp(0.96, 0.88, u);
          pupilScale = lerp(0.90, 1.00, u);
          sunburstScale = lerp(0.94, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'PURGE': {
        // Neutral monochrome severance — STRICTLY ignores payload.ejected / payload.private
        // Wave 7 polish: taut clinical horizontal slit (open -> 0.44) snapping open at t=0.54
        const gazeW = t < 0.18 ? phaseT(t, 0.0, 0.18) : (t > 0.82 ? 1 - phaseT(t, 0.82, 1.0) : 1);
        gazeX = gv.gazeX * 0.55 * gazeW;
        gazeY = gv.gazeY * 0.55 * gazeW;
        if (t < 0.24) {
          const u = phaseT(t, 0.0, 0.24);
          state = 'watchful';
          open = lerp(0.88, 0.94, u);
          pupilScale = lerp(1.00, 0.72, u);
          sunburstScale = lerp(0.82, 0.94, u);
          irisTickCount = 16;
        } else if (t < 0.54) {
          const u = phaseT(t, 0.24, 0.54);
          state = 'judgment';
          open = lerp(0.94, 0.44, smoothstep(0.0, 0.85, u));
          pupilScale = lerp(0.72, 0.62, u);
          sunburstScale = lerp(0.94, 1.06, u);
          irisTickCount = 12;
        } else if (t < 0.64) {
          const u = phaseT(t, 0.54, 0.64);
          state = 'judgment';
          open = lerp(0.44, 0.98, smoothstep(0.0, 1.0, u));
          pupilScale = lerp(0.62, 0.96, u);
          sunburstScale = lerp(1.06, 0.94, u);
          irisTickCount = 24;
        } else if (t < 0.82) {
          const u = phaseT(t, 0.64, 0.82);
          state = 'watchful';
          open = lerp(0.98, 0.92, u);
          pupilScale = lerp(0.96, 0.98, u);
          sunburstScale = lerp(0.94, 0.86, u);
          irisTickCount = 24;
        } else {
          const u = phaseT(t, 0.82, 1.0);
          state = 'idle';
          open = lerp(0.92, 0.88, u);
          pupilScale = lerp(0.98, 1.00, u);
          sunburstScale = lerp(0.86, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'TOLL': {
        // Stepped Art Deco tithe demand onto target (strictly monochrome)
        const gazeW = t < 0.16 ? phaseT(t, 0.0, 0.16) : (t > 0.82 ? 1 - phaseT(t, 0.82, 1.0) : 1);
        gazeX = gv.gazeX * gazeW;
        gazeY = gv.gazeY * gazeW;
        if (t < 0.22) {
          const u = phaseT(t, 0.0, 0.22);
          state = 'watchful';
          open = lerp(0.88, 0.98, u);
          pupilScale = lerp(1.00, 0.76, u);
          sunburstScale = lerp(0.82, 0.96, u);
          irisTickCount = 24;
        } else if (t < 0.82) {
          const u = phaseT(t, 0.22, 0.82);
          state = 'judgment';
          open = lerp(0.98, 0.94, u);
          pupilScale = lerp(0.76, 0.88, u);
          sunburstScale = lerp(0.96, 1.04, Math.sin(u * Math.PI));
          irisTickCount = 24;
        } else {
          const u = phaseT(t, 0.82, 1.0);
          state = 'idle';
          open = lerp(0.94, 0.88, u);
          pupilScale = lerp(0.88, 1.00, u);
          sunburstScale = lerp(0.96, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'VENOM': {
        // Crimson + stark alchemical fang/vial drop ('live' permitted)
        const gazeW = t < 0.14 ? phaseT(t, 0.0, 0.14) : (t > 0.84 ? 1 - phaseT(t, 0.84, 1.0) : 1);
        gazeX = gv.gazeX * gazeW;
        gazeY = gv.gazeY * gazeW;
        if (t < 0.18) {
          const u = phaseT(t, 0.0, 0.18);
          state = 'watchful';
          open = lerp(0.88, 1.00, u);
          pupilScale = lerp(1.00, 0.66, u);
          sunburstScale = lerp(0.82, 0.98, u);
          irisTickCount = 24;
        } else if (t < 0.82) {
          const u = phaseT(t, 0.18, 0.82);
          state = 'live';
          open = u < 0.50 ? lerp(1.00, 1.06, u / 0.50) : lerp(1.06, 0.96, (u - 0.50) / 0.50);
          pupilScale = u < 0.45 ? lerp(0.66, 0.60, u / 0.45) : lerp(0.60, 1.12, (u - 0.45) / 0.55);
          sunburstScale = lerp(0.98, 1.16, Math.sin(u * Math.PI));
          irisTickCount = 24;
        } else {
          const u = phaseT(t, 0.82, 1.0);
          state = 'idle';
          open = lerp(0.96, 0.88, u);
          pupilScale = lerp(1.12, 1.00, u);
          sunburstScale = lerp(0.98, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'OMEN': {
        // Neutral monochrome prism/astrolabe scan — STRICTLY ignores payload.scan / payload.allLive
        const gazeW = t < 0.16 ? phaseT(t, 0.0, 0.16) : (t > 0.84 ? 1 - phaseT(t, 0.84, 1.0) : 1);
        gazeX = gv.gazeX * gazeW;
        gazeY = gv.gazeY * gazeW;
        if (t < 0.20) {
          const u = phaseT(t, 0.0, 0.20);
          state = 'watchful';
          open = lerp(0.88, 0.98, u);
          pupilScale = lerp(1.00, 0.78, u);
          sunburstScale = lerp(0.82, 0.96, u);
          irisTickCount = Math.round(lerp(8, 16, u));
        } else if (t < 0.84) {
          const u = phaseT(t, 0.20, 0.84);
          state = 'watchful';
          const wave = Math.sin(u * Math.PI * 2);
          open = 0.98 + 0.04 * Math.sin(u * Math.PI);
          pupilScale = 0.78 + 0.08 * wave;
          sunburstScale = 0.96 + 0.08 * Math.sin(u * Math.PI);
          irisTickCount = Math.round(16 + 8 * Math.sin(u * Math.PI));
        } else {
          const u = phaseT(t, 0.84, 1.0);
          state = 'idle';
          open = lerp(0.98, 0.88, u);
          pupilScale = lerp(0.78, 1.00, u);
          sunburstScale = lerp(0.96, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'TRADE_EXCHANGE': {
        // Dual synchronized courier arcs — STRICTLY ignores payload.items, 0% crimson
        const aAnc = seats.actorAnchor || primaryAnchor;
        const bAnc = seats.targetAnchor || primaryAnchor;
        const vA = gazeVector(g, aAnc);
        const vB = gazeVector(g, bAnc);
        const vM = (aAnc && bAnc)
          ? _gazeToPoint(g, (aAnc.cx + bAnc.cx) * 0.5, (aAnc.cy + bAnc.cy) * 0.5)
          : vA;

        if (t < 0.18) {
          const u = phaseT(t, 0.0, 0.18);
          state = 'watchful';
          open = lerp(0.88, 0.98, u);
          gazeX = lerp(0, vA.gazeX, u);
          gazeY = lerp(0, vA.gazeY, u);
          pupilScale = lerp(1.00, 0.84, u);
          sunburstScale = lerp(0.82, 0.92, u);
          irisTickCount = Math.round(lerp(16, 24, u));
        } else if (t < 0.40) {
          const u = phaseT(t, 0.18, 0.40);
          state = 'watchful';
          open = lerp(0.98, 1.00, u);
          gazeX = lerp(vA.gazeX, vM.gazeX, u);
          gazeY = lerp(vA.gazeY, vM.gazeY, u);
          pupilScale = lerp(0.84, 0.80, u);
          sunburstScale = lerp(0.92, 0.98, u);
          irisTickCount = 24;
        } else if (t < 0.62) {
          const u = phaseT(t, 0.40, 0.62);
          state = 'watchful';
          open = 1.00;
          gazeX = lerp(vM.gazeX, vB.gazeX, u);
          gazeY = lerp(vM.gazeY, vB.gazeY, u);
          pupilScale = lerp(0.80, 0.86, u);
          sunburstScale = lerp(0.98, 0.94, u);
          irisTickCount = 24;
        } else if (t < 0.82) {
          const u = phaseT(t, 0.62, 0.82);
          state = 'watchful';
          open = lerp(1.00, 0.94, u);
          gazeX = vB.gazeX;
          gazeY = vB.gazeY;
          pupilScale = lerp(0.86, 0.96, u);
          sunburstScale = lerp(0.94, 0.88, u);
          irisTickCount = 24;
        } else {
          const u = phaseT(t, 0.82, 1.0);
          state = 'idle';
          open = lerp(0.94, 0.88, u);
          gazeX = lerp(vB.gazeX, 0, u);
          gazeY = lerp(vB.gazeY, 0, u);
          pupilScale = lerp(0.96, 1.00, u);
          sunburstScale = lerp(0.88, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'CONVERT': {
        // Polarity-inversion sigil flip (Saint <-> Sinner, never 'live')
        if (t < 0.20) {
          const u = phaseT(t, 0.0, 0.20);
          state = 'watchful';
          open = lerp(0.88, 0.98, u);
          gazeX = lerp(0, gv.gazeX, u);
          gazeY = lerp(0, gv.gazeY, u);
          pupilScale = lerp(1.00, 0.86, u);
          sunburstScale = lerp(0.82, 0.94, u);
          irisTickCount = 24;
        } else if (t < 0.49) {
          const u = phaseT(t, 0.20, 0.49);
          state = t < 0.44 ? 'watchful' : 'judgment';
          open = lerp(0.98, 0.72, u);
          gazeX = gv.gazeX;
          gazeY = gv.gazeY;
          pupilScale = lerp(0.86, 0.68, u);
          sunburstScale = lerp(0.94, 0.86, u);
          irisTickCount = 12;
        } else if (t < 0.64) {
          const u = phaseT(t, 0.49, 0.64);
          state = 'judgment';
          open = lerp(0.72, 1.02, u);
          gazeX = gv.gazeX;
          gazeY = gv.gazeY;
          pupilScale = lerp(0.68, 1.14, u);
          sunburstScale = lerp(0.86, 1.10, u);
          irisTickCount = Math.round(lerp(12, 24, u));
        } else if (t < 0.84) {
          const u = phaseT(t, 0.64, 0.84);
          state = 'judgment';
          open = lerp(1.02, 0.94, u);
          gazeX = gv.gazeX;
          gazeY = gv.gazeY;
          pupilScale = lerp(1.14, 1.04, u);
          sunburstScale = lerp(1.10, 1.02, u);
          irisTickCount = 24;
        } else {
          const u = phaseT(t, 0.84, 1.0);
          state = 'idle';
          open = lerp(0.94, 0.88, u);
          gazeX = lerp(gv.gazeX, 0, u);
          gazeY = lerp(gv.gazeY, 0, u);
          pupilScale = lerp(1.04, 1.00, u);
          sunburstScale = lerp(1.02, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'SOUL_CLAIMED': {
        // Monumental crimson + obsidian harvest guillotine ('live' permitted)
        const gazeW = t < 0.10 ? phaseT(t, 0.0, 0.10) : (t > 0.86 ? 1 - phaseT(t, 0.86, 1.0) : 1);
        gazeX = gv.gazeX * gazeW;
        gazeY = gv.gazeY * gazeW;
        if (t < 0.14) {
          const u = phaseT(t, 0.0, 0.14);
          state = u < 0.55 ? 'judgment' : 'live';
          open = lerp(0.88, 1.04, u);
          pupilScale = lerp(1.00, 0.58, u);
          sunburstScale = lerp(0.82, 1.12, u);
          irisTickCount = 24;
        } else if (t < 0.55) {
          const u = phaseT(t, 0.14, 0.55);
          state = 'live';
          open = 1.06;
          pupilScale = lerp(0.58, 0.62, u);
          sunburstScale = lerp(1.12, 1.25, u);
          irisTickCount = 24;
        } else if (t < 0.86) {
          const u = phaseT(t, 0.55, 0.86);
          state = 'live';
          open = lerp(1.06, 0.94, u);
          pupilScale = lerp(1.26, 0.98, u);
          sunburstScale = lerp(1.25, 0.96, u);
          irisTickCount = 24;
        } else {
          const u = phaseT(t, 0.86, 1.0);
          state = 'idle';
          open = lerp(0.94, 0.88, u);
          pupilScale = lerp(0.98, 1.00, u);
          sunburstScale = lerp(0.96, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }

      case 'WINNER_JUDGMENT': {
        // Cathedral coronation sunburst onto winner (strictly monochrome, never 'live')
        const gazeW = t < 0.12 ? phaseT(t, 0.0, 0.12) : (t > 0.88 ? 1 - phaseT(t, 0.88, 1.0) : 1);
        gazeX = gv.gazeX * gazeW;
        gazeY = gv.gazeY * gazeW;
        if (t < 0.24) {
          const u = phaseT(t, 0.0, 0.24);
          state = 'judgment';
          open = lerp(0.88, 1.02, u);
          pupilScale = lerp(1.00, 0.92, u);
          sunburstScale = lerp(0.82, 1.12, u);
          irisTickCount = 24;
        } else if (t < 0.88) {
          const u = phaseT(t, 0.24, 0.88);
          state = 'judgment';
          open = lerp(1.02, 1.04, Math.sin(u * Math.PI));
          pupilScale = lerp(0.92, 1.16, Math.sin(u * Math.PI));
          sunburstScale = lerp(1.12, 1.22, Math.sin(u * Math.PI));
          irisTickCount = 24;
        } else {
          const u = phaseT(t, 0.88, 1.0);
          state = 'idle';
          open = lerp(1.02, 0.88, u);
          pupilScale = lerp(0.92, 1.00, u);
          sunburstScale = lerp(1.12, 0.82, u);
          irisTickCount = 24;
        }
        break;
      }
    }

    // Fail-closed crimson state guard: 'live' strictly restricted to CRIMSON_ALLOWED
    if (state === 'live' && !CRIMSON_ALLOWED[canon]) {
      state = 'watchful';
    }

    return {
      state: state,
      open: clamp(open, 0.0, 1.06),
      gazeX: clamp(gazeX, -1.0, 1.0),
      gazeY: clamp(gazeY, -1.0, 1.0),
      pupilScale: clamp(pupilScale, 0.56, 1.30),
      sunburstScale: clamp(sunburstScale, 0.40, 1.25),
      irisTickCount: clampInt(irisTickCount, 0, 24)
    };
  }

/* ============================================================================
 * 02_rituals_a.js — Track 3 Occult Ritual Renderers (Group A)
 * Registers: RITUAL_HANDLERS.CHALICE, RITUAL_HANDLERS.SHOT_BLANK, RITUAL_HANDLERS.SHOT_LIVE
 * Primitives: ONLY closure-scoped helpers from 00_header_primitives.js & 01_anchors_eyemod.js
 * Palette: Strictly 6-token lock (#000000, #FFFFFF, #444444, #666666, #888888, #C8102E)
 *   - CHALICE:    0% crimson (crimsonUsed === false)
 *   - SHOT_BLANK: 0% crimson (crimsonUsed === false), 0% Relic leak
 *   - SHOT_LIVE:  crimson allowed (crimsonUsed === true)
 * ============================================================================ */
(function () {
  "use strict";

  // 9x9 pixel-art Chalice cup bitmap ('#' = foreground, '0' = #000000 knockout, '.' = transparent)
  var BITMAP_CHALICE_9X9 = [
    "#########",
    "#0000000#",
    "#0#####0#",
    ".#0###0#.",
    "..#####..",
    "...###...",
    "....#....",
    "...###...",
    ".#######."
  ];

  // Twin lateral wing-chevron bitmaps for SHOT_BLANK self-shot bonus pulse (strictly neutral, 0% Relic hint)
  var BITMAP_WING_LEFT_7X7 = [
    "..#..#.",
    ".#..#..",
    "#..#...",
    "#..#...",
    "#..#...",
    ".#..#..",
    "..#..#."
  ];

  var BITMAP_WING_RIGHT_7X7 = [
    ".#..#..",
    "..#..#.",
    "...#..#",
    "...#..#",
    "...#..#",
    "..#..#.",
    ".#..#.."
  ];

  function easeInQuad(t) {
    var c = clamp(t, 0, 1);
    return c * c;
  }

  function easeOutQuad(t) {
    var c = clamp(t, 0, 1);
    return 1 - (1 - c) * (1 - c);
  }

  function easeInCubic(t) {
    var c = clamp(t, 0, 1);
    return c * c * c;
  }

  function easeOutCubic(t) {
    var c = clamp(t, 0, 1);
    var inv = 1 - c;
    return 1 - inv * inv * inv;
  }

  function computeScaleContext(anchor, g) {
    var su = seatUnit(anchor, g);
    var k = Math.max(1, Math.min(3, toInt(g.pixelScale || 1)));
    var minDim = su.minDim;
    var u = minDim < 60 ? 1 : (minDim < 100 ? 2 : 3);
    var uCrest = g.width < 480 ? 1 : (g.height <= 720 ? Math.min(2, u) : u);
    var margin = Math.max(2, 2 * k);
    var ko = k;
    var fr = anchor.frameRect;
    var availL = Math.max(0, fr.x - margin - ko);
    var availR = Math.max(0, (g.width - margin - ko) - (fr.x + fr.w));
    var availT = Math.max(0, fr.y - margin - ko);
    var availB = Math.max(0, (g.height - margin - ko) - (fr.y + fr.h));
    var maxCenterR = Math.max(
      Math.min(anchor.halfW, anchor.halfH),
      Math.min(
        anchor.cx - margin - ko,
        (g.width - margin - ko) - anchor.cx,
        anchor.cy - margin - ko,
        (g.height - margin - ko) - anchor.cy
      )
    );
    return {
      k: k,
      u: u,
      uCrest: uCrest,
      minDim: minDim,
      rimPad: su.rimPad,
      margin: margin,
      ko: ko,
      availL: availL,
      availR: availR,
      availT: availT,
      availB: availB,
      maxCenterR: maxCenterR
    };
  }

  function drawKnockoutLine(draw, x0, y0, x1, y1, thick, color, ko, on, off) {
    draw.steppedLine(x0, y0, x1, y1, thick, color, on || 0, off || 0, ko || 0);
  }

  function drawCrossMote(draw, cx, cy, arm, thick, color, ko) {
    draw.hline(cx - arm - ko, cx + arm + ko, cy, thick + 2 * ko, PALETTE.ABYSS);
    draw.vline(cx, cy - arm - ko, cy + arm + ko, thick + 2 * ko, PALETTE.ABYSS);
    draw.hline(cx - arm, cx + arm, cy, thick, color);
    draw.vline(cx, cy - arm, cy + arm, thick, color);
  }

  function drawDirectionalChevron(draw, cx, cy, ux, uy, size, thick, bodyColor, tipColor, ko) {
    var px = -uy;
    var py = ux;
    var bx = toInt(cx - ux * size);
    var by = toInt(cy - uy * size);
    var lx = toInt(bx + px * size);
    var ly = toInt(by + py * size);
    var rx = toInt(bx - px * size);
    var ry = toInt(by - py * size);
    draw.line(lx, ly, cx, cy, thick + 2 * ko, PALETTE.ABYSS);
    draw.line(rx, ry, cx, cy, thick + 2 * ko, PALETTE.ABYSS);
    draw.line(lx, ly, cx, cy, thick, bodyColor);
    draw.line(rx, ry, cx, cy, thick, bodyColor);
    draw.px(cx - (thick >> 1), cy - (thick >> 1), thick, tipColor);
  }

  function drawSteppedDissolveRect(draw, x, y, w, h, step, density, color) {
    if (density <= 0) return;
    var s = Math.max(1, step);
    var x0 = toInt(x);
    var y0 = toInt(y);
    var x1 = toInt(x + w);
    var y1 = toInt(y + h);
    for (var py = y0; py < y1; py += s) {
      var gy = Math.floor(py / s);
      for (var px = x0; px < x1; px += s) {
        if (bayer8Bit(Math.floor(px / s), gy, density)) {
          draw.rect(px, py, Math.min(s, x1 - px), Math.min(s, y1 - py), color);
        }
      }
    }
  }

  /* --------------------------------------------------------------------------
   * RITUAL 1: CHALICE — Divine Light From Inside the Eye (0% Crimson)
   * -------------------------------------------------------------------------- */
  RITUAL_HANDLERS.CHALICE = function (draw, g, seats, payload, tNorm, opts) {
    var target = seats.targetAnchor || seats.actorAnchor;
    if (!target) return;
    if (g.reducedMotion) tNorm = 0.56;
    if (tNorm >= 0.98) return;

    var sc = computeScaleContext(target, g);
    var k = sc.k;
    var u = sc.u;
    var s = sc.uCrest;
    var fr = target.frameRect;
    var ecx = g.cx;
    var ecy = g.cy;
    var ri = Math.max(12 * k, toInt(g.eyeRadius * 0.42));

    // ---- ACT 1 (0.00 .. 0.22): Luminous white pressure strictly inside Eye ----
    // Per Wave 2 Critic P0-2: ZERO brackets on target.frameRect in Act 1 (divorced from SHOT_BLANK).
    if (tNorm < 0.22) {
      var u1 = phaseT(tNorm, 0.00, 0.22);
      var e1 = easeInCubic(u1);
      var rGather = Math.max(6 * k, toInt(ri * 0.88));

      draw.bayerRadial(ecx, ecy, rGather, rGather, PALETTE.STARK, {
        peak: 0.14 + 0.46 * e1,
        power: 1.45,
        dotSize: k
      });

      var rCore = Math.max(2 * k, toInt(lerp(ri * 0.62, ri * 0.28, e1)));
      draw.diamond(ecx, ecy, rCore + 2 * k, rCore + 2 * k, PALETTE.ABYSS, false, k);
      draw.diamond(ecx, ecy, rCore, rCore, PALETTE.STARK, false, u1 >= 0.65 ? 2 * k : k);

      var rSpark = Math.max(k, toInt(lerp(k, ri * 0.22, e1)));
      draw.diamond(ecx, ecy, rSpark, rSpark, PALETTE.STARK, true, k);

      // 4 converging cardinal liturgical needles with mandatory #000000 knockout rim
      var needleR = toInt(lerp(ri * 1.10, ri * 0.38, e1));
      var needleLen = Math.max(3 * k, 4 * k);
      drawKnockoutLine(draw, ecx, ecy - needleR - needleLen, ecx, ecy - needleR, k, PALETTE.STARK, k);
      drawKnockoutLine(draw, ecx, ecy + needleR, ecx, ecy + needleR + needleLen, k, PALETTE.STARK, k);
      drawKnockoutLine(draw, ecx - needleR - needleLen, ecy, ecx - needleR, ecy, k, PALETTE.STARK, k);
      drawKnockoutLine(draw, ecx + needleR, ecy, ecx + needleR + needleLen, ecy, k, PALETTE.STARK, k);
      return;
    }

    // ---- ACT 2-3 (0.22 .. 0.82) & ACT 4 Dissolve (0.82 .. 0.98) ----
    var uBeam = phaseT(tNorm, 0.22, 0.36);
    var uHold = phaseT(tNorm, 0.36, 0.72);
    var uTaper = phaseT(tNorm, 0.72, 0.82);
    var uFade = phaseT(tNorm, 0.82, 0.96);

    // 1. Stepped Cathedral Beam directly from inside Eye (g.cx, g.cy) -> target.frameRect
    if (tNorm < 0.90) {
      var reach = easeOutCubic(uBeam);
      var shrink = tNorm < 0.72 ? 1.0 : lerp(1.0, 0.38, phaseT(tNorm, 0.72, 0.90));
      var w0 = Math.max(2 * k, toInt(ri * 0.30 * shrink));
      var w1 = Math.max(8 * k, toInt(sc.minDim * 0.46 * shrink));

      var beamPeak;
      if (tNorm < 0.36) beamPeak = lerp(0.32, 0.54, uBeam);
      else if (tNorm < 0.72) beamPeak = 0.52 + 0.05 * Math.sin(uHold * Math.PI * 2);
      else if (tNorm < 0.82) beamPeak = lerp(0.52, 0.24, uTaper);
      else beamPeak = lerp(0.24, 0.0, phaseT(tNorm, 0.82, 0.90));

      var edgeHit = rayToFrameEdge(ecx, ecy, target, k);
      var beamColor = tNorm < 0.82 ? PALETTE.STARK : PALETTE.ASH_LIGHT;

      // Beam terminates cleanly at target frameRect outer edge (0 notching of white frame corner)
      draw.beam(ecx, ecy, edgeHit.x, edgeHit.y, w0, w1, beamColor, {
        ditherScale: k,
        peak: beamPeak,
        fluteRays: 3,
        rimColor: tNorm < 0.82 ? PALETTE.STARK : PALETTE.ASH_LIGHT,
        coreColor: beamColor,
        coreWidth: 0,
        tReveal: reach
      });

      // Crisp cathedral central spine stopping cleanly at frameRect outer edge (never bisecting portrait face)
      if (tNorm < 0.84) {
        var spineX = toInt(lerp(ecx, edgeHit.x, reach));
        var spineY = toInt(lerp(ecy, edgeHit.y, reach));
        drawKnockoutLine(draw, ecx, ecy, spineX, spineY, tNorm < 0.72 ? 2 * k : k, beamColor, k);

        // Architectural flanking cathedral echo rails stopping cleanly at outer edge
        if (tNorm >= 0.26 && tNorm < 0.78) {
          var px = -edgeHit.uy;
          var py = edgeHit.ux;
          var o0 = w0 + 2 * k;
          var o1 = w1 + 2 * k;
          var lx0 = toInt(ecx + px * o0);
          var ly0 = toInt(ecy + py * o0);
          var lx1 = toInt(lerp(lx0, edgeHit.x + px * o1, reach));
          var ly1 = toInt(lerp(ly0, edgeHit.y + py * o1, reach));
          var rx0 = toInt(ecx - px * o0);
          var ry0 = toInt(ecy - py * o0);
          var rx1 = toInt(lerp(rx0, edgeHit.x - px * o1, reach));
          var ry1 = toInt(lerp(ry0, edgeHit.y - py * o1, reach));
          drawKnockoutLine(draw, lx0, ly0, lx1, ly1, k, PALETTE.ASH_DARK, k, 1, 2);
          drawKnockoutLine(draw, rx0, ry0, rx1, ry1, k, PALETTE.ASH_DARK, k, 1, 2);
        }

        // Double-stepped origin aperture crown + 4 cardinal flare ticks anchored strictly inside Eye center
        var rCrown = Math.max(3 * k, toInt(w0 * 1.35));
        draw.diamond(ecx, ecy, rCrown + 2 * k, rCrown + 2 * k, PALETTE.ABYSS, false, k);
        draw.diamond(ecx, ecy, rCrown + k, rCrown + k, PALETTE.ASH_LIGHT, false, k);
        draw.diamond(ecx, ecy, rCrown, rCrown, beamColor, false, k);
        var flareLen = 3 * k;
        drawKnockoutLine(draw, ecx, ecy - rCrown - flareLen, ecx, ecy - rCrown - k, k, beamColor, k);
        drawKnockoutLine(draw, ecx, ecy + rCrown + k, ecx, ecy + rCrown + flareLen, k, beamColor, k);
        drawKnockoutLine(draw, ecx - rCrown - flareLen, ecy, ecx - rCrown - k, ecy, k, beamColor, k);
        drawKnockoutLine(draw, ecx + rCrown + k, ecy, ecx + rCrown + flareLen, ecy, k, beamColor, k);
      }
    }

    // 2. Target frameRect Cathedral Double-Border & Rising Motes (0.34 .. 0.88)
    if (tNorm >= 0.34 && tNorm < 0.88) {
      var frameBox = clampedFrameBox(target, Math.min(sc.rimPad, Math.max(2 * k, 3 * u)), g);
      var fColor = tNorm < 0.76 ? PALETTE.STARK : (tNorm < 0.84 ? PALETTE.ASH_LIGHT : PALETTE.ASH_DARK);
      var fThick = tNorm < 0.74 ? 2 * k : k;

      // Knockout collar + crisp stepped border
      draw.frame(frameBox.x0 - k, frameBox.y0 - k, frameBox.w + 2 * k, frameBox.h + 2 * k, fThick + 2 * k, PALETTE.ABYSS);
      draw.frame(frameBox.x0, frameBox.y0, frameBox.w, frameBox.h, fThick, fColor);

      // Twin fluted side light rails (strictly inside viewport clearances)
      var railTop = frameBox.y0 + 2 * k;
      var railBot = frameBox.y1 - 2 * k;
      if (railBot > railTop) {
        if (sc.availL >= 4 * k) {
          var lRailX = Math.max(sc.margin + k, fr.x - 4 * k);
          drawKnockoutLine(draw, lRailX, railTop, lRailX, railBot, k, fColor, k);
        }
        if (sc.availR >= 4 * k) {
          var rRailX = Math.min(g.width - sc.margin - 2 * k, fr.x + fr.w + 3 * k);
          drawKnockoutLine(draw, rRailX, railTop, rRailX, railBot, k, fColor, k);
        }
      }

      // Stepped plinth bar beneath frameRect (clamped to viewport bottom & sides)
      if (sc.availB >= 2 * k && tNorm < 0.82) {
        var plinthY = Math.min(g.height - sc.margin - 2 * k, fr.y + fr.h + 2 * k);
        var pX0 = Math.max(sc.margin + k, fr.x - 3 * k);
        var pX1 = Math.min(g.width - sc.margin - k, fr.x + fr.w + 3 * k);
        var pH = tNorm < 0.58 ? 2 * k : k;
        draw.hline(pX0 - k, pX1 + k, plinthY, pH + 2 * k, PALETTE.ABYSS);
        draw.hline(pX0, pX1, plinthY, pH, fColor);
      }

      // 6 rising cross-diamond motes in viewport-safe outer lanes
      if (tNorm >= 0.42 && tNorm < 0.86) {
        var uMote = phaseT(tNorm, 0.42, 0.86);
        var laneR = Math.min(g.width - sc.margin - 3 * u, fr.x + fr.w + 5 * k);
        var laneL = sc.availL >= 6 * k ? Math.max(sc.margin + 3 * u, fr.x - 5 * k) : Math.min(g.width - sc.margin - 3 * u, fr.x + fr.w + 9 * k);
        for (var m = 0; m < 6; m++) {
          var stagger = (m % 3) * 0.16;
          var mp = clamp((uMote - stagger) / 0.68, 0, 1);
          if (mp <= 0 || mp >= 1) continue;
          var mx = (m < 3) ? laneL : laneR;
          var my = clampInt(fr.y + fr.h - toInt(mp * (fr.h + 14 * u)), sc.margin + 2 * u, g.height - sc.margin - 2 * u);
          var mArm = (m % 2 === 0) ? 2 * u : u;
          drawCrossMote(draw, mx, my, mArm, k, mp < 0.72 ? PALETTE.STARK : PALETTE.ASH_LIGHT, k);
        }
      }
    }

    // 3. Floating Pixel-Bitmap '+1' Chalice/Diamond Grace Crest Above Portrait (0.42 .. 0.96)
    if (tNorm >= 0.42 && tNorm < 0.96) {
      var uCrest = phaseT(tNorm, 0.42, 0.82);
      var uCrestFade = phaseT(tNorm, 0.86, 0.96);
      var liftGap = toInt((4 + 8 * easeOutCubic(uCrest)) * k);

      // Full visual envelope including finials (2*s), apex (3*s), and knockout (2*k)
      var cartW = 25 * s;
      var cartH = 15 * s;
      var envW = cartW + 4 * s + 2 * k;
      var envH = cartH + 4 * s + 2 * k;
      var pos = placeCrestAbove(target, envW, envH, liftGap, g);

      var cxCart = pos.x + 2 * s + k;
      var cyCart = pos.y + 3 * s + k;
      var midX = cxCart + (cartW >> 1);
      var midY = cyCart + (cartH >> 1);
      var hw = cartW >> 1;
      var hh = cartH >> 1;
      var cham = Math.max(2 * s, 3 * s);

      if (uCrestFade <= 0) {
        // Solid #000000 stepped octagonal cartouche knockout backing (2*k collar on 375px mobile)
        var colPad = s === 1 ? 2 * k : k;
        draw.octagon(midX, midY, hw + colPad, hh + colPad, cham, PALETTE.ABYSS, true, k);
        // Crisp #FFFFFF stepped cartouche rim
        draw.octagon(midX, midY, hw, hh, cham, PALETTE.STARK, false, Math.max(2, s));

        // Top grace diamond apex & left/right finials (all strictly inside envW x envH)
        var apexY = cyCart - 2 * s;
        draw.diamond(midX, apexY, 2 * s + k, 2 * s + k, PALETTE.ABYSS, true, k);
        draw.diamond(midX, apexY, 2 * s, 2 * s, PALETTE.STARK, true, k);
        draw.diamond(cxCart - s, midY, s + k, s + k, PALETTE.ABYSS, true, k);
        draw.diamond(cxCart - s, midY, s, s, PALETTE.STARK, true, k);
        draw.diamond(cxCart + cartW + s - 1, midY, s + k, s + k, PALETTE.ABYSS, true, k);
        draw.diamond(cxCart + cartW + s - 1, midY, s, s, PALETTE.STARK, true, k);

        // Left: 9x9 pixel-art Chalice cup bitmap (ZERO fillText)
        draw.bitmap(cxCart + 2 * s, cyCart + 3 * s, BITMAP_CHALICE_9X9, s, PALETTE.STARK, true);

        // Right: pixel-bitmap '+1' using FONT_3X5 glyphText (ZERO fillText)
        draw.glyphText(cxCart + 18 * s, cyCart + 7 * s, "+1", s, PALETTE.STARK, true);
      } else {
        // Ordered Bayer-8x8 dissolve of crest
        var crestDensity = 1 - uCrestFade;
        drawSteppedDissolveRect(draw, cxCart, cyCart, cartW, cartH, s, crestDensity * 0.65, PALETTE.ASH_LIGHT);
        if (crestDensity > 0.35) {
          draw.glyphText(cxCart + 18 * s, cyCart + 7 * s, "+1", s, PALETTE.ASH_LIGHT, true);
        }
      }
    }
  };

  /* --------------------------------------------------------------------------
   * RITUAL 2: SHOT_BLANK — High-Tension Occult Misfire (0% Crimson, 0% Relic Leak)
   * -------------------------------------------------------------------------- */
  RITUAL_HANDLERS.SHOT_BLANK = function (draw, g, seats, payload, tNorm, opts) {
    var target = seats.targetAnchor || seats.actorAnchor;
    if (!target) return;
    if (g.reducedMotion) tNorm = 0.52;
    if (tNorm >= 0.90) return;

    var actor = seats.actorAnchor;
    // STRICT SECRECY GATE: NEVER inspect payload.received / payload.relic / payload.item / payload.bonus
    var isSelfShot = Boolean(
      payload.selfShot === true ||
      (seats.actorId != null && seats.targetId != null && String(seats.actorId) === String(seats.targetId))
    );

    var sc = computeScaleContext(target, g);
    var k = sc.k;
    var u = sc.u;
    var fr = target.frameRect;

    // ---- ACT 1 (0.00 .. 0.32) + Recoil Sightline Echo (0.32 .. 0.58) ----
    if (tNorm < 0.58) {
      var u1 = phaseT(tNorm, 0.00, 0.32);
      var reach = easeOutQuad(phaseT(tNorm, 0.00, 0.20));

      var ox = g.cx;
      var oy = g.cy;
      if (!isSelfShot && actor && String(actor.id) !== String(target.id)) {
        var exitA = rayToFrameEdge(target.cx, target.cy, actor, 2 * k);
        ox = exitA.x;
        oy = exitA.y;
      }

      var endX = toInt(lerp(ox, target.cx, reach));
      var endY = toInt(lerp(oy, target.cy, reach));

      if (tNorm < 0.32) {
        if (tNorm < 0.20) {
          drawKnockoutLine(draw, ox, oy, endX, endY, k, PALETTE.STARK, k, 1, 2);
        } else {
          // Solid hairline trigger lock + 3 perpendicular stepped rangefinder ticks
          drawKnockoutLine(draw, ox, oy, target.cx, target.cy, k, PALETTE.STARK, k);
          var dx = target.cx - ox;
          var dy = target.cy - oy;
          var dist = Math.hypot(dx, dy) || 1;
          var px = -dy / dist;
          var py = dx / dist;
          var tickH = 3 * k;
          for (var ti = 1; ti <= 3; ti++) {
            var tf = ti * 0.25;
            var mx = toInt(lerp(ox, target.cx, tf));
            var my = toInt(lerp(oy, target.cy, tf));
            drawKnockoutLine(
              draw,
              toInt(mx - px * tickH), toInt(my - py * tickH),
              toInt(mx + px * tickH), toInt(my + py * tickH),
              k, PALETTE.STARK, k
            );
          }
        }
      } else {
        // Dotted #888888 recoil sightline echo (0.32 .. 0.58) stopping cleanly at target outer edge
        var echoHit = rayToFrameEdge(ox, oy, target, k);
        var recoilOff = tNorm < 0.45 ? 3 : 5;
        drawKnockoutLine(draw, ox, oy, echoHit.x, echoHit.y, k, PALETTE.ASH_LIGHT, k, 1, recoilOff);
      }

      // Per Wave 2 Critic P0-2: 45-degree diagonal sniper ticks (divorced from square L-brackets)
      if (tNorm >= 0.04 && tNorm < 0.32) {
        var uClamp = easeInQuad(phaseT(tNorm, 0.04, 0.32));
        var desiredPad = toInt(lerp(7 * u, 2 * u, uClamp));
        var padL = Math.min(desiredPad, sc.availL);
        var padR = Math.min(desiredPad, sc.availR);
        var padT = Math.min(desiredPad, sc.availT);
        var padB = Math.min(desiredPad, sc.availB);
        var tickLen = Math.max(4 * k, 5 * u);
        var thick = tNorm >= 0.24 ? 2 * k : k;

        var x0 = fr.x - padL;
        var y0 = fr.y - padT;
        var x1 = fr.x + fr.w + padR;
        var y1 = fr.y + fr.h + padB;

        // 4 diagonal corner crosshairs pointing inward toward target.cx, target.cy
        drawKnockoutLine(draw, x0, y0, x0 + tickLen, y0 + tickLen, thick, PALETTE.STARK, k);
        drawKnockoutLine(draw, x1, y0, x1 - tickLen, y0 + tickLen, thick, PALETTE.STARK, k);
        drawKnockoutLine(draw, x0, y1, x0 + tickLen, y1 - tickLen, thick, PALETTE.STARK, k);
        drawKnockoutLine(draw, x1, y1, x1 - tickLen, y1 - tickLen, thick, PALETTE.STARK, k);

        // Self-shot cardinal vernier hairline ticks (strictly edge-clamped)
        if (isSelfShot) {
          var vLen = Math.max(3 * k, 4 * u);
          if (sc.availT >= vLen + k) {
            drawKnockoutLine(draw, target.cx, y0 - vLen, target.cx, y0, k, PALETTE.STARK, k);
          }
          if (sc.availB >= vLen + k) {
            drawKnockoutLine(draw, target.cx, y1, target.cx, y1 + vLen, k, PALETTE.STARK, k);
          }
          if (sc.availL >= vLen + k) {
            drawKnockoutLine(draw, x0 - vLen, target.cy, x0, target.cy, k, PALETTE.STARK, k);
          }
          if (sc.availR >= vLen + k) {
            drawKnockoutLine(draw, x1, target.cy, x1 + vLen, target.cy, k, PALETTE.STARK, k);
          }
        }
      }
    }

    // ---- ACT 2-3 (0.32 .. 0.72): Hollow #FFFFFF Dry-Fire Shock-Ring & Snapped Trigger Cross ----
    if (tNorm >= 0.32 && tNorm < 0.72) {
      // 1. Quantized 8-step hollow shock-ring (capped to maxCenterR so 0 clipping on dock)
      if (tNorm < 0.68) {
        var uRing = phaseT(tNorm, 0.32, 0.68);
        var step8 = Math.floor(uRing * 8) / 8;
        var minHalf = Math.min(target.halfW, target.halfH);
        var rStart = Math.max(6 * k, toInt(minHalf * 0.48));
        var rEndRaw = toInt(minHalf * 1.44) + 4 * k;
        var rEnd = Math.max(rStart + 2 * k, Math.min(rEndRaw, sc.maxCenterR - 2 * k));
        var rMain = toInt(lerp(rStart, rEnd, easeOutCubic(step8)));

        var ringThick = tNorm < 0.56 ? 2 * k : k;
        var ringColor = tNorm < 0.60 ? PALETTE.STARK : PALETTE.ASH_LIGHT;
        var ringOn = tNorm < 0.60 ? 0 : 1;
        var ringOff = tNorm < 0.60 ? 0 : 2;

        // Gapless #000000 knockout rim via steppedRing so hollow white ring pops over Saint plates
        draw.steppedRing(target.cx, target.cy, rMain, rMain, ringThick, ringColor, ringOn, ringOff, Math.max(2, k + 1));

        // Secondary inner echo ring with #000000 knockout (0.38 .. 0.58)
        if (tNorm >= 0.38 && tNorm < 0.58 && rMain > 6 * k) {
          var rEcho = rMain - 5 * k;
          draw.steppedRing(target.cx, target.cy, rEcho, rEcho, k, PALETTE.ASH_LIGHT, 1, 2, k);
        }

        // 8 rational-slope percussion ticks with mandatory #000000 knockout rim (0.34 .. 0.56)
        if (tNorm >= 0.34 && tNorm < 0.56) {
          var pLen = Math.min(5 * k, Math.max(2 * k, sc.maxCenterR - rMain - 2 * k));
          if (pLen >= 2 * k) {
            var pColor = tNorm < 0.46 ? PALETTE.STARK : PALETTE.ASH_LIGHT;
            var dirs = [
              [1, 0], [-1, 0], [0, 1], [0, -1],
              [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707]
            ];
            for (var di = 0; di < dirs.length; di++) {
              var ddx = dirs[di][0];
              var ddy = dirs[di][1];
              var rx0 = toInt(target.cx + ddx * (rMain + 2 * k));
              var ry0 = toInt(target.cy + ddy * (rMain + 2 * k));
              var rx1 = toInt(target.cx + ddx * (rMain + 2 * k + pLen));
              var ry1 = toInt(target.cy + ddy * (rMain + 2 * k + pLen));
              drawKnockoutLine(draw, rx0, ry0, rx1, ry1, k, pColor, k);
            }
          }
        }
      }

      // 2. Snapped Trigger Cross-Glyph at target center (0.34 .. 0.72)
      if (tNorm >= 0.34) {
        var rVoid = Math.max(3 * k, 3 * u);
        var armInner = rVoid + 2 * u;
        var armOuter = rVoid + 7 * u;
        var cThick = tNorm < 0.50 ? 2 * k : k;
        var cColor = tNorm < 0.58 ? PALETTE.STARK : (tNorm < 0.66 ? PALETTE.ASH_LIGHT : PALETTE.ASH_MID);
        var cOn = tNorm < 0.66 ? 0 : 1;
        var cOff = tNorm < 0.66 ? 0 : 2;

        // Empty #000000 void diamond at center with 2*k moat + crisp white rim
        draw.diamond(target.cx, target.cy, rVoid + 2 * k, rVoid + 2 * k, PALETTE.ABYSS, true, k);
        draw.diamond(target.cx, target.cy, rVoid, rVoid, cColor, false, k);

        // Horizontal arms
        drawKnockoutLine(draw, target.cx - armOuter, target.cy, target.cx - armInner, target.cy, cThick, cColor, k, cOn, cOff);
        drawKnockoutLine(draw, target.cx + armInner, target.cy, target.cx + armOuter, target.cy, cThick, cColor, k, cOn, cOff);

        // Snapped vertical striker bar (upper offset +u right, lower offset -u left)
        drawKnockoutLine(draw, target.cx + u, target.cy - armOuter - u, target.cx + u, target.cy - armInner, cThick, cColor, k, cOn, cOff);
        drawKnockoutLine(draw, target.cx - u, target.cy + armInner, target.cx - u, target.cy + armOuter + u, cThick, cColor, k, cOn, cOff);
      }
    }

    // ---- SELF-SHOT NEUTRAL BONUS-SIGIL PULSE (0.44 .. 0.86, ZERO Relic Leak) ----
    // Per Wave 2 Critic P0-2: Twin lateral wing-chevrons ('<<' / '>>') + 4 corner equilibrium pips
    // (relocated off top-cartouche slot so CHALICE owns the tall top cartouche exclusively).
    if (isSelfShot && tNorm >= 0.44 && tNorm < 0.86) {
      var inPulse1 = tNorm >= 0.44 && tNorm < 0.60;
      var inPulse2 = tNorm >= 0.65 && tNorm < 0.80;
      var inFade = tNorm >= 0.80;
      if (inPulse1 || inPulse2 || inFade) {
        var wScale = sc.uCrest;
        var wingColor = inFade ? PALETTE.ASH_LIGHT : PALETTE.STARK;
        var wingW = 7 * wScale;
        var wingH = 7 * wScale;
        var wingY = clampInt(target.cy - (wingH >> 1), sc.margin + k, g.height - sc.margin - wingH - k);

        // Right wing chevron '>>' (always fits; on dock right side is wide open)
        var rWingX = clampInt(fr.x + fr.w + 3 * k, sc.margin + k, g.width - sc.margin - wingW - k);
        draw.bitmap(rWingX, wingY, BITMAP_WING_RIGHT_7X7, wScale, wingColor, true);

        // Left wing chevron '<<' (if bottom-left dock has tight left margin, stack second wing on open right flank — never invading CHALICE top slot)
        if (sc.availL >= wingW + 3 * k) {
          var lWingX = fr.x - 3 * k - wingW;
          draw.bitmap(lWingX, wingY, BITMAP_WING_LEFT_7X7, wScale, wingColor, true);
        } else {
          var altX = clampInt(rWingX + wingW + 2 * k, sc.margin + k, g.width - sc.margin - wingW - k);
          draw.bitmap(altX, wingY, BITMAP_WING_RIGHT_7X7, wScale, wingColor, true);
        }

        // 4 clamped corner equilibrium diamond pips
        var eqBox = clampedFrameBox(target, Math.min(3 * k, sc.rimPad), g);
        var pipR = Math.max(k, 2 * wScale);
        var corners = [
          [eqBox.x0, eqBox.y0],
          [eqBox.x1, eqBox.y0],
          [eqBox.x0, eqBox.y1],
          [eqBox.x1, eqBox.y1]
        ];
        for (var ci = 0; ci < corners.length; ci++) {
          draw.diamond(corners[ci][0], corners[ci][1], pipR + k, pipR + k, PALETTE.ABYSS, true, k);
          draw.diamond(corners[ci][0], corners[ci][1], pipR, pipR, wingColor, true, k);
        }
      }
    }
  };

  /* --------------------------------------------------------------------------
   * RITUAL 3: SHOT_LIVE — Heavy Occult/Alchemical Lethal Strike (Crimson Allowed)
   * -------------------------------------------------------------------------- */
  RITUAL_HANDLERS.SHOT_LIVE = function (draw, g, seats, payload, tNorm, opts) {
    var target = seats.targetAnchor || seats.actorAnchor;
    if (!target) return;
    if (g.reducedMotion) tNorm = 0.58;
    if (tNorm >= 0.96) return;

    var actor = seats.actorAnchor;
    var hasDistinctActor = Boolean(actor && String(actor.id) !== String(target.id));
    var damage = clampInt(Number(payload.damage) || 1, 1, 3);
    var isHeavy = Boolean(damage >= 2 || payload.poisoned === true);

    var sc = computeScaleContext(target, g);
    var k = sc.k;
    var u = sc.u;
    var fr = target.frameRect;
    var ecx = g.cx;
    var ecy = g.cy;

    // ---- ACT 1 (0.00 .. 0.18): Lethal Lock & Alchemical Condense ----
    if (tNorm < 0.18) {
      var u1 = phaseT(tNorm, 0.00, 0.18);
      var e1 = easeOutCubic(u1);

      // Converging crimson corner-spears (strictly per-side clamped — zero dock overflow)
      var desPad = toInt(lerp(sc.minDim * 0.26, sc.minDim * 0.06, e1));
      var padL = Math.min(desPad, sc.availL);
      var padR = Math.min(desPad, sc.availR);
      var padT = Math.min(desPad, sc.availT);
      var padB = Math.min(desPad, sc.availB);
      var arm = Math.max(5 * k, toInt(sc.minDim * 0.30));

      draw.cornerBrackets(
        fr.x - padL,
        fr.y - padT,
        fr.w + padL + padR,
        fr.h + padT + padB,
        arm,
        2 * u,
        PALETTE.ARTERIAL,
        true
      );

      // 4 cardinal alchemical tick-needles at target.frameRect midpoints (0.10 .. 0.18)
      if (tNorm >= 0.10) {
        var nLen = Math.max(3 * k, 4 * u);
        if (sc.availT >= nLen) drawKnockoutLine(draw, target.cx, fr.y - nLen, target.cx, fr.y, k, PALETTE.STARK, k);
        if (sc.availB >= nLen) drawKnockoutLine(draw, target.cx, fr.y + fr.h, target.cx, fr.y + fr.h + nLen, k, PALETTE.STARK, k);
        if (sc.availL >= nLen) drawKnockoutLine(draw, fr.x - nLen, target.cy, fr.x, target.cy, k, PALETTE.STARK, k);
        if (sc.availR >= nLen) drawKnockoutLine(draw, fr.x + fr.w, target.cy, fr.x + fr.w + nLen, target.cy, k, PALETTE.STARK, k);
      }

      // Shooter muzzle diamond + priming thread into Eye
      if (hasDistinctActor) {
        var exitA = rayToFrameEdge(ecx, ecy, actor, 2 * k);
        var rMuz = Math.max(2 * u, toInt(lerp(2 * u, 5 * u, u1)));
        draw.diamond(exitA.x, exitA.y, rMuz + k, rMuz + k, PALETTE.ABYSS, true, k);
        draw.diamond(exitA.x, exitA.y, rMuz, rMuz, PALETTE.ARTERIAL, true, k);
        drawKnockoutLine(draw, exitA.x, exitA.y, ecx, ecy, k, PALETTE.ARTERIAL, k, 2, 2);
      }

      // Eye arterial pressure condensation
      var rCond = Math.max(10 * k, toInt(g.eyeRadius * 0.65));
      draw.bayerRadial(ecx, ecy, rCond, rCond, PALETTE.ARTERIAL, {
        peak: 0.24 + 0.36 * u1,
        power: 1.5,
        dotSize: k,
        innerR: 0.43
      });
      return;
    }

    // ---- ACT 2 (0.18 .. 0.52) & Beam Afterglow (0.52 .. 0.64): Armored Crimson Lance ----
    if (tNorm < 0.64) {
      // Shooter-to-Eye relay conduit (distinct actor, 0.18 .. 0.38)
      if (hasDistinctActor && tNorm < 0.38) {
        var rConduit = easeOutQuad(phaseT(tNorm, 0.18, 0.26));
        var exitA2 = rayToFrameEdge(ecx, ecy, actor, 2 * k);
        var cxEnd = toInt(lerp(exitA2.x, ecx, rConduit));
        var cyEnd = toInt(lerp(exitA2.y, ecy, rConduit));
        drawKnockoutLine(draw, exitA2.x, exitA2.y, cxEnd, cyEnd, 2 * u, PALETTE.ARTERIAL, k);
        draw.line(exitA2.x, exitA2.y, cxEnd, cyEnd, k, PALETTE.STARK);
      }

      // Sovereign Alchemical Lance from Eye (g.cx, g.cy) -> target (tcx, tcy)
      var lanceStart = hasDistinctActor ? 0.22 : 0.18;
      if (tNorm >= lanceStart) {
        var reach2 = easeOutCubic(phaseT(tNorm, lanceStart, lanceStart + 0.10));
        var isAfterglow = tNorm >= 0.52;
        var bodyW = isAfterglow
          ? (tNorm < 0.58 ? 3 * u : u)
          : 5 * u;
        var spineW = isAfterglow ? u : (u >= 2 && tNorm >= 0.32 && tNorm < 0.48 ? 2 * u : u);
        var wakePeak = isAfterglow
          ? lerp(0.32, 0.08, phaseT(tNorm, 0.52, 0.64))
          : (tNorm >= 0.32 && tNorm < 0.46 ? 0.54 : 0.38);

        // Bayer-8x8 arterial wake + knockout sheath
        draw.beam(ecx, ecy, target.cx, target.cy, bodyW + 2 * u, bodyW + 3 * u, PALETTE.ARTERIAL, {
          ditherScale: k,
          peak: wakePeak,
          fluteRays: 2,
          rimColor: PALETTE.ABYSS,
          coreColor: PALETTE.STARK,
          coreWidth: spineW,
          tReveal: reach2
        });

        var lxEnd = toInt(lerp(ecx, target.cx, reach2));
        var lyEnd = toInt(lerp(ecy, target.cy, reach2));
        // Armored 3-layer lance: #000000 sheath -> #C8102E arterial body -> #FFFFFF razor core spine
        draw.line(ecx, ecy, lxEnd, lyEnd, bodyW + 2 * u, PALETTE.ABYSS);
        draw.line(ecx, ecy, lxEnd, lyEnd, bodyW, PALETTE.ARTERIAL);
        draw.line(ecx, ecy, lxEnd, lyEnd, spineW, PALETTE.STARK);

        // 3 marching crimson/white stepped chevron nodes along the lance (0.22 .. 0.62, visible at peak t=0.55)
        if (tNorm < 0.62 && reach2 > 0.30) {
          var ldx = target.cx - ecx;
          var ldy = target.cy - ecy;
          var lDist = Math.hypot(ldx, ldy) || 1;
          var lux = ldx / lDist;
          var luy = ldy / lDist;
          for (var ch = 0; ch < 3; ch++) {
            var frac = ((ch / 3) + (tNorm - lanceStart) * 2.8) % 1;
            if (frac < 0.14 || frac > Math.min(0.88, reach2)) continue;
            var chX = toInt(lerp(ecx, target.cx, frac));
            var chY = toInt(lerp(ecy, target.cy, frac));
            var chevSz = isAfterglow ? 3 * u : 5 * u;
            drawDirectionalChevron(draw, chX, chY, lux, luy, chevSz, Math.max(k, u), PALETTE.ARTERIAL, PALETTE.STARK, k);
            draw.diamond(chX, chY, Math.max(k, u), Math.max(k, u), PALETTE.STARK, true, k);
          }
        }

        // Pre-impact contact diamond flare at target center (0.32 .. 0.52)
        if (tNorm >= 0.32 && tNorm < 0.52) {
          var uPre = phaseT(tNorm, 0.32, 0.52);
          var rPre = toInt(lerp(4 * u, Math.min(sc.minDim * 0.28, sc.maxCenterR - 2 * k), uPre));
          draw.diamond(target.cx, target.cy, rPre + 2 * k, rPre + 2 * k, PALETTE.ABYSS, true, k);
          draw.diamond(target.cx, target.cy, rPre, rPre, PALETTE.ARTERIAL, true, k);
          draw.diamond(target.cx, target.cy, Math.max(2 * u, rPre >> 1), Math.max(2 * u, rPre >> 1), PALETTE.STARK, true, k);
        }
      }
    }

    // ---- ACT 3 (0.52 .. 0.78): Core Flash + Stepped Occult Blood-Sigil & 8-Axis Fracture ----
    if (tNorm >= 0.52 && tNorm < 0.78) {
      var u3 = phaseT(tNorm, 0.52, 0.78);
      var rLimit = Math.max(Math.min(target.halfW, target.halfH), sc.maxCenterR - 2 * k);

      // Sub-beat 3A: Blinding #FFFFFF true 8-point occult star flash (0.52 .. 0.60)
      if (tNorm < 0.60) {
        var rCore = Math.min(toInt(sc.minDim * 0.30), rLimit);
        var rSpike = Math.min(toInt(sc.minDim * 0.54), rLimit);
        var rDiag = toInt(rSpike * 0.72 * 0.707);
        draw.diamond(target.cx, target.cy, rCore + 2 * u, rCore + 2 * u, PALETTE.ABYSS, true, k);
        // Diagonal 45-degree impact spikes (#000000 knockout -> #C8102E body -> #FFFFFF core)
        drawKnockoutLine(draw, target.cx - rDiag, target.cy - rDiag, target.cx + rDiag, target.cy + rDiag, Math.max(k, u), PALETTE.ARTERIAL, k);
        drawKnockoutLine(draw, target.cx + rDiag, target.cy - rDiag, target.cx - rDiag, target.cy + rDiag, Math.max(k, u), PALETTE.ARTERIAL, k);
        draw.line(target.cx - rDiag, target.cy - rDiag, target.cx + rDiag, target.cy + rDiag, k, PALETTE.STARK);
        draw.line(target.cx + rDiag, target.cy - rDiag, target.cx - rDiag, target.cy + rDiag, k, PALETTE.STARK);
        // Cardinal spikes (#000000 knockout -> #C8102E flanks -> #FFFFFF core spine)
        drawKnockoutLine(draw, target.cx - rSpike, target.cy, target.cx + rSpike, target.cy, 2 * u, PALETTE.ARTERIAL, u);
        drawKnockoutLine(draw, target.cx, target.cy - rSpike, target.cx, target.cy + rSpike, 2 * u, PALETTE.ARTERIAL, u);
        draw.line(target.cx - rSpike, target.cy, target.cx + rSpike, target.cy, u, PALETTE.STARK);
        draw.line(target.cx, target.cy - rSpike, target.cx, target.cy + rSpike, u, PALETTE.STARK);
        draw.diamond(target.cx, target.cy, rCore, rCore, PALETTE.STARK, true, k);
      }

      // Sub-beat 3B: Stepped Occult Blood-Sigil & Geometric Impact Fracture (0.55 .. 0.78)
      if (tNorm >= 0.55) {
        var uSig = phaseT(tNorm, 0.55, 0.78);
        var rSigil = Math.min(toInt(sc.minDim * 0.52), rLimit);
        var cham = Math.max(2 * u, toInt(rSigil * 0.36));

        // Annular Bayer-8x8 blood-mist halo strictly outside inner core
        var rHalo = Math.min(toInt(sc.minDim * 0.66), sc.maxCenterR);
        draw.bayerRadial(target.cx, target.cy, rHalo, rHalo, PALETTE.ARTERIAL, {
          peak: lerp(0.48, 0.24, uSig),
          power: 1.4,
          dotSize: k,
          innerR: 0.64
        });

        // Octagonal blood-sigil ring (#000000 knockout + #C8102E body + inner stark counter-octagon + cardinal diamond cusp studs)
        draw.octagon(target.cx, target.cy, rSigil + u, rSigil + u, cham, PALETTE.ABYSS, false, 4 * u);
        draw.octagon(target.cx, target.cy, rSigil, rSigil, cham, PALETTE.ARTERIAL, false, 2 * u);
        if (rSigil > 6 * u) {
          var rInOct = rSigil - 3 * u;
          var chamIn = Math.max(k, toInt(rInOct * 0.36));
          draw.octagon(target.cx, target.cy, rInOct, rInOct, chamIn, PALETTE.STARK, false, k);
        }
        var studR = Math.max(2 * k, 2 * u);
        var studs = [
          [target.cx, target.cy - rSigil],
          [target.cx, target.cy + rSigil],
          [target.cx - rSigil, target.cy],
          [target.cx + rSigil, target.cy]
        ];
        for (var sti = 0; sti < studs.length; sti++) {
          draw.diamond(studs[sti][0], studs[sti][1], studR + k, studR + k, PALETTE.ABYSS, true, k);
          draw.diamond(studs[sti][0], studs[sti][1], studR, studR, PALETTE.STARK, true, k);
        }

        // 8 asymmetric jagged stepped fracture bolts radiating outward
        var rFracMajor = Math.min(toInt(lerp(sc.minDim * 0.44, sc.minDim * 0.74, easeOutQuad(uSig))), rLimit);
        var rFracMinor = Math.min(toInt(sc.minDim * 0.54), rLimit);
        var rInner = Math.max(3 * u, toInt(sc.minDim * 0.14));
        var fracAngles = [0.0, 0.785, 1.571, 2.356, 3.142, 3.927, 4.712, 5.498];
        for (var fi = 0; fi < fracAngles.length; fi++) {
          var ang = fracAngles[fi];
          var isMajor = (fi % 2 === 0);
          var rTip = isMajor ? rFracMajor : rFracMinor;
          if (rTip <= rInner + 2 * u) continue;
          var ca = Math.cos(ang);
          var sa = Math.sin(ang);
          var rMid = (rInner + rTip) >> 1;
          var jag = (fi % 2 === 0 ? 1 : -1) * 2 * u;

          var xStart = toInt(target.cx + ca * rInner);
          var yStart = toInt(target.cy + sa * rInner);
          var xMid = toInt(target.cx + ca * rMid - sa * jag);
          var yMid = toInt(target.cy + sa * rMid + ca * jag);
          var xTip = toInt(target.cx + ca * rTip);
          var yTip = toInt(target.cy + sa * rTip);

          drawKnockoutLine(draw, xStart, yStart, xMid, yMid, isMajor ? 2 * u : u, PALETTE.ARTERIAL, u);
          drawKnockoutLine(draw, xMid, yMid, xTip, yTip, u, PALETTE.ARTERIAL, k);
          if (uSig < 0.65) {
            draw.px(xStart - (u >> 1), yStart - (u >> 1), u, PALETTE.STARK);
          }
        }

        // Heavy-hit / poisoned double-damage outer diamond frame
        if (isHeavy && tNorm >= 0.56 && tNorm < 0.76) {
          var rHeavy = Math.min(toInt(sc.minDim * 0.64), rLimit);
          draw.diamond(target.cx, target.cy, rHeavy + u, rHeavy + u, PALETTE.ABYSS, false, 2 * u);
          draw.diamond(target.cx, target.cy, rHeavy, rHeavy, PALETTE.ARTERIAL, false, u);
        }

        // 2-3 flying shattered Grace pip shards outside target's upper-right edge (viewport-clamped)
        var drift = toInt(easeOutCubic(uSig) * 12 * u);
        var shardCount = Math.max(2, Math.min(3, damage + 1));
        var useRightFlank = sc.availR >= 10 * u;
        var baseShardX = useRightFlank ? (fr.x + fr.w + 4 * u) : (fr.x - 4 * u);
        var dirSign = useRightFlank ? 1 : -1;
        for (var si = 0; si < shardCount; si++) {
          var shX = clampInt(
            baseShardX + dirSign * (toInt(drift * (0.45 + si * 0.25)) + si * 5 * u),
            sc.margin + 3 * u,
            g.width - sc.margin - 3 * u
          );
          var shY = clampInt(
            fr.y + toInt(si * 6 * u) - toInt(drift * (0.65 - si * 0.14)) - 2 * u,
            sc.margin + 3 * u,
            g.height - sc.margin - 3 * u
          );
          var shR = Math.max(2 * k, (si === 0 ? 3 : 2) * u);
          draw.diamond(shX, shY, shR + k, shR + k, PALETTE.ABYSS, true, k);
          draw.diamond(shX, shY, shR, shR, PALETTE.ARTERIAL, true, k);
          draw.px(shX - (k >> 1), shY - shR + k, k, PALETTE.STARK);
          // Tiny trailing bone-white fracture mote behind each shard
          var trX = clampInt(shX - dirSign * (shR + 2 * k), sc.margin + k, g.width - sc.margin - k);
          var trY = clampInt(shY + 2 * k, sc.margin + k, g.height - sc.margin - k);
          draw.px(trX - k, trY - k, 3 * k, PALETTE.ABYSS);
          draw.px(trX, trY, k, PALETTE.STARK);
        }
      }
      return;
    }

    // ---- ACT 4 (0.78 .. 0.96): Arterial Afterburn & Stepped Dissolve ----
    var u4 = phaseT(tNorm, 0.78, 0.96);
    var rFade = Math.min(toInt(sc.minDim * 0.52), Math.max(Math.min(target.halfW, target.halfH), sc.maxCenterR - 2 * k));
    var chamFade = Math.max(2 * u, toInt(rFade * 0.36));

    if (u4 < 0.35) {
      draw.octagon(target.cx, target.cy, rFade + u, rFade + u, chamFade, PALETTE.ABYSS, false, 2 * u);
      draw.octagon(target.cx, target.cy, rFade, rFade, chamFade, PALETTE.ARTERIAL, false, 2 * u);
      draw.bayerRadial(target.cx, target.cy, rFade, rFade, PALETTE.ARTERIAL, { peak: 0.30, power: 1.5, dotSize: k, innerR: 0.50 });
    } else if (u4 < 0.70) {
      draw.octagon(target.cx, target.cy, rFade + k, rFade + k, chamFade, PALETTE.ABYSS, false, u + 2 * k);
      draw.octagon(target.cx, target.cy, rFade, rFade, chamFade, PALETTE.ARTERIAL, false, u);
      draw.bayerRadial(target.cx, target.cy, rFade, rFade, PALETTE.ARTERIAL, { peak: 0.18, power: 1.6, dotSize: k, innerR: 0.50 });
    } else {
      draw.bayerRadial(target.cx, target.cy, rFade, rFade, PALETTE.ASH_DARK, { peak: 0.14, power: 1.8, dotSize: k, innerR: 0.50 });
    }
  };
})();

  // =========================================================================
  // 03_rituals_b.js — Layer 5B Occult Rituals Group B: OATH, PURGE, TOLL
  // Strict 0% Crimson · Zero #555555 · Zero Interior Portrait Occlusion
  // Zero Forbidden Canvas2D APIs · Strict anchorsById[String(id)] Only
  // =========================================================================
  (function () {
    'use strict';

    var ABYSS = PALETTE.ABYSS;
    var STARK = PALETTE.STARK;
    var ASH_DARK = PALETTE.ASH_DARK;
    var ASH_MID = PALETTE.ASH_MID;
    var ASH_LIGHT = PALETTE.ASH_LIGHT;

    function easeOutCubic(u) {
      var inv = 1 - clamp(u, 0, 1);
      return 1 - inv * inv * inv;
    }

    function easeInOutCubic(u) {
      var x = clamp(u, 0, 1);
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    // Unified seat-proportional stroke & knockout scale (k in 1..3)
    function unitK(g) {
      return clampInt(g.pixelScale || 1, 1, 3);
    }

    // Draw a solid foreground line with mandatory 1*k #000000 knockout sheath
    function koLine(draw, x0, y0, x1, y1, thick, color, k, on, off) {
      var t = Math.max(1, toInt(thick));
      // Solid #000000 knockout sheath prevents stipple phase desync over #FFFFFF plates
      draw.line(x0, y0, x1, y1, t + 2 * k, ABYSS, 0, 0);
      draw.line(x0, y0, x1, y1, t, color, on, off);
    }

    // Draw a horizontal bar with mandatory 1*k #000000 knockout rim
    function koRect(draw, x, y, w, h, color, k) {
      var iw = toInt(w);
      var ih = toInt(h);
      if (iw <= 0 || ih <= 0) return;
      draw.rect(toInt(x) - k, toInt(y) - k, iw + 2 * k, ih + 2 * k, ABYSS);
      draw.rect(toInt(x), toInt(y), iw, ih, color);
    }

    // Draw a Bayer-8x8 dissolved rectangle (pure integer fillRect cells)
    function bayerDissolveRect(draw, x, y, w, h, color, density, cell) {
      if (density <= 0) return;
      if (density >= 1) {
        draw.rect(x, y, w, h, color);
        return;
      }
      var step = Math.max(1, toInt(cell));
      var x0 = toInt(x);
      var y0 = toInt(y);
      var x1 = x0 + toInt(w);
      var y1 = y0 + toInt(h);
      for (var yy = y0; yy < y1; yy += step) {
        var gy = Math.floor(yy / step);
        var rh = Math.min(step, y1 - yy);
        for (var xx = x0; xx < x1; xx += step) {
          var gx = Math.floor(xx / step);
          if (bayer8Bit(gx, gy, density)) {
            draw.rect(xx, yy, Math.min(step, x1 - xx), rh, color);
          }
        }
      }
    }

    // Draw a stepped diamond with mandatory #000000 knockout rim
    function koDiamond(draw, cx, cy, rx, ry, color, filled, thick, k) {
      var t = Math.max(1, toInt(thick || k));
      draw.diamond(cx, cy, rx + k, ry + k, ABYSS, filled, t + 2 * k);
      draw.diamond(cx, cy, rx, ry, color, filled, t);
    }

    // Draw a closed chamfered octagon perimeter from exact asymmetric clamped box
    function drawClosedOctagonBox(draw, x0, y0, x1, y1, chamfer, thick, color, k, density) {
      var w = x1 - x0;
      var h = y1 - y0;
      if (w < 8 || h < 8) return;
      var c = clampInt(chamfer, 2 * k, Math.min(w >> 2, h >> 2));
      var pts = [
        [x0 + c, y0], [x1 - c, y0],
        [x1, y0 + c], [x1, y1 - c],
        [x1 - c, y1], [x0 + c, y1],
        [x0, y1 - c], [x0, y0 + c]
      ];
      var t = Math.max(1, toInt(thick));
      var d = density != null ? density : 1;
      var stipOn = d >= 0.95 ? 0 : Math.max(1, Math.round(d * 4));
      var stipOff = d >= 0.95 ? 0 : Math.max(1, 4 - Math.round(d * 4));
      for (var i = 0; i < 8; i++) {
        var a = pts[i];
        var b = pts[(i + 1) & 7];
        draw.line(a[0], a[1], b[0], b[1], t + 2 * k, ABYSS, 0, 0);
      }
      for (var j = 0; j < 8; j++) {
        var p = pts[j];
        var q = pts[(j + 1) & 7];
        draw.line(p[0], p[1], q[0], q[1], t, color, stipOn, stipOff);
      }
    }

    // 11x13 Art Deco Heraldic Shield-Crest bitmap for OATH ('#'=color, '0'=ABYSS, '.'=transparent)
    var OATH_SHIELD_BMP = [
      '..0000000..',
      '.0#######0.',
      '0##00000##0',
      '0#000#000#0',
      '0#00###00#0',
      '0#0##0##0#0',
      '0#00###00#0',
      '0#000#000#0',
      '.0#00#00#0.',
      '.0##000##0.',
      '..0##0##0..',
      '...0###0...',
      '....0#0....'
    ];

    // 9x9 Stepped Art Deco Coin-Padlock Seal bitmap for TOLL
    var TOLL_PADLOCK_BMP = [
      '..00000..',
      '.0#####0.',
      '.0#000#0.',
      '0#######0',
      '0#00#00#0',
      '0#00#00#0',
      '0#00#00#0',
      '0#######0',
      '.0000000.'
    ];

    // =========================================================================
    // 1. OATH — Closed 8-Sided Double-Rail Shield Perimeter & Twin Pact Thread
    //    STRICTLY 0% CRIMSON · 0% Interior Portrait Occlusion
    // =========================================================================
    RITUAL_HANDLERS.OATH = function (draw, g, seats, payload, rawT, opts) {
      var tNorm = (opts && opts.reducedMotion) ? 0.62 : clamp(rawT, 0, 1);
      var target = seats.targetAnchor;
      var actor = seats.actorAnchor;
      if (!target || tNorm >= 0.97) return;

      var k = unitK(g);
      var margin = Math.max(2, 2 * k);
      var fr = target.frameRect;
      var su = seatUnit(target, g);
      var minSide = su.minDim;
      var uCrest = g.width < 480 ? 1 : (g.height <= 720 ? Math.min(2, k) : k);

      // Independent edge-safe clearance for closed octagonal ward
      var basePad = Math.max(4 * k, Math.round(minSide * 0.11));
      var act1 = phaseT(tNorm, 0.00, 0.18);
      var act2 = phaseT(tNorm, 0.18, 0.52);
      var act3 = phaseT(tNorm, 0.52, 0.78);
      var act4 = phaseT(tNorm, 0.78, 0.97);

      // Dissolve color & density stepping in Act 4
      var mainCol = STARK;
      var subCol = ASH_LIGHT;
      var dissolve = 1;
      if (tNorm >= 0.78) {
        if (act4 < 0.35) { mainCol = ASH_LIGHT; subCol = ASH_MID; dissolve = 0.72; }
        else if (act4 < 0.70) { mainCol = ASH_MID; subCol = ASH_DARK; dissolve = 0.40; }
        else { mainCol = ASH_DARK; subCol = ASH_DARK; dissolve = 0.18; }
      }

      // --- ACT 1: Actor Oath Diamond-Seal + Target Perimeter Glints (0.00..0.24) ---
      if (actor && tNorm < 0.85) {
        var aFr = actor.frameRect;
        var aMin = Math.min(aFr.w, aFr.h);
        var sealR = Math.max(2 * k, Math.round(lerp(2 * k, 5 * k, easeOutCubic(act1))));
        var sealPos = placeCrestAbove(actor, sealR * 2 + 4 * k, sealR * 2 + 4 * k, 3 * k, g);
        var scx = sealPos.x + sealR + 2 * k;
        var scy = sealPos.y + sealR + 2 * k;
        if (tNorm < 0.55) {
          koDiamond(draw, scx, scy, sealR, sealR, tNorm < 0.18 ? STARK : ASH_LIGHT, false, k, k);
          draw.px(scx, scy, k, STARK);
          // Twin horizontal wing-ticks
          var wingLen = Math.max(3 * k, Math.round(4 * k * easeOutCubic(act1)));
          koRect(draw, scx - sealR - 2 * k - wingLen, scy, wingLen, k, ASH_LIGHT, k);
          koRect(draw, scx + sealR + 3 * k, scy, wingLen, k, ASH_LIGHT, k);
        }
        // Subtle reciprocal single-rail corner echo around distinct actor in Act 3
        if (String(actor.id) !== String(target.id) && tNorm >= 0.52 && tNorm < 0.86) {
          var aBox = clampedFrameBox(actor, Math.max(2 * k, Math.round(aMin * 0.07)), g);
          var aArm = Math.max(5 * k, Math.round(aMin * 0.18));
          draw.cornerBrackets(aBox.x0, aBox.y0, aBox.w, aBox.h, aArm, k, ASH_LIGHT, true);
        }
      }

      if (tNorm >= 0.08 && tNorm < 0.36) {
        var previewPad = Math.max(6 * k, Math.round(minSide * 0.22));
        var pBox = clampedFrameBox(target, previewPad, g);
        var gSz = 2 * k;
        koRect(draw, pBox.x0, pBox.y0, gSz, gSz, ASH_LIGHT, k);
        koRect(draw, pBox.x1 - gSz, pBox.y0, gSz, gSz, ASH_LIGHT, k);
        koRect(draw, pBox.x0, pBox.y1 - gSz, gSz, gSz, ASH_LIGHT, k);
        koRect(draw, pBox.x1 - gSz, pBox.y1 - gSz, gSz, gSz, ASH_LIGHT, k);
      }

      // --- ACT 2–4: Twin-Strand Dotted/Stepped Pact Thread (0.18..0.90) ---
      if (tNorm >= 0.18 && tNorm < 0.90) {
        var hasDistinctActor = Boolean(actor && String(actor.id) !== String(target.id));
        var sx, sy;
        if (hasDistinctActor) {
          var aEdge = rayToFrameEdge(target.cx, target.cy, actor, 2 * k);
          sx = aEdge.x;
          sy = aEdge.y;
        } else {
          // Self-oath: project from Eye perimeter toward target
          var dxE = target.cx - g.cx;
          var dyE = target.cy - g.cy;
          var dE = Math.hypot(dxE, dyE) || 1;
          sx = toInt(g.cx + (dxE / dE) * (g.eyeRx + 3 * k));
          sy = toInt(g.cy + (dyE / dE) * (g.eyeRy + 3 * k));
        }
        var tEdge = rayToFrameEdge(sx, sy, target, basePad);
        var ex = tEdge.x;
        var ey = tEdge.y;

        // Sanctum-curved pact elbow: bias 15% inward toward open ring corridor (avoids intervening seats)
        // while still guaranteeing strict clearance outside Eye core
        var midX = toInt((sx + ex) * 0.5);
        var midY = toInt((sy + ey) * 0.5);
        var elbowX = hasDistinctActor ? toInt(lerp(midX, g.cx, 0.16)) : midX;
        var elbowY = hasDistinctActor ? toInt(lerp(midY, g.cy, 0.16)) : midY;
        var eyePadX = g.eyeRx + 6 * k;
        var eyePadY = g.eyeRy + 6 * k;
        if (Math.abs(elbowX - g.cx) < eyePadX && Math.abs(elbowY - g.cy) < eyePadY) {
          var goUp = elbowY <= g.cy;
          elbowY = clampInt(
            goUp ? (g.cy - eyePadY - 4 * k) : (g.cy + eyePadY + 4 * k),
            margin + 4 * k,
            g.height - margin - 4 * k
          );
        }
        elbowX = clampInt(elbowX, margin + 4 * k, g.width - margin - 4 * k);
        elbowY = clampInt(elbowY, margin + 4 * k, g.height - margin - 4 * k);

        // Advance along thread in Act 2; retract from actor into target in Act 4
        var headFrac = tNorm < 0.42 ? easeOutCubic(phaseT(tNorm, 0.18, 0.42)) : 1;
        var tailFrac = tNorm > 0.78 ? easeOutCubic(phaseT(tNorm, 0.78, 0.90)) : 0;

        if (headFrac > tailFrac + 0.02) {
          // Piecewise interpolation across (sx,sy) -> (elbowX,elbowY) -> (ex,ey)
          var seg1Dx = elbowX - sx;
          var seg1Dy = elbowY - sy;
          var seg2Dx = ex - elbowX;
          var seg2Dy = ey - elbowY;
          var samplePt = function (f) {
            if (f <= 0.5) {
              var u1 = f * 2;
              return { x: toInt(sx + seg1Dx * u1), y: toInt(sy + seg1Dy * u1) };
            }
            var u2 = (f - 0.5) * 2;
            return { x: toInt(elbowX + seg2Dx * u2), y: toInt(elbowY + seg2Dy * u2) };
          };

          var pStart = samplePt(tailFrac);
          var pEnd = samplePt(headFrac);
          var threadCol = tNorm >= 0.78 ? ASH_MID : STARK;
          var strandCol = tNorm >= 0.78 ? ASH_DARK : ASH_LIGHT;
          var onRun = 2;
          var offRun = 3;

          // Perpendicular offset for twin-strand visual separation from TOLL
          var tdx = ex - sx;
          var tdy = ey - sy;
          var tLen = Math.hypot(tdx, tdy) || 1;
          var nx = Math.round((-tdy / tLen) * 2 * k);
          var ny = Math.round((tdx / tLen) * 2 * k);

          if (tailFrac < 0.5 && headFrac > 0.5) {
            koLine(draw, pStart.x, pStart.y, elbowX, elbowY, k, threadCol, k, onRun, offRun);
            koLine(draw, elbowX, elbowY, pEnd.x, pEnd.y, k, threadCol, k, onRun, offRun);
            draw.line(pStart.x + nx, pStart.y + ny, elbowX + nx, elbowY + ny, k, strandCol, 1, offRun);
            draw.line(elbowX + nx, elbowY + ny, pEnd.x + nx, pEnd.y + ny, k, strandCol, 1, offRun);
          } else {
            koLine(draw, pStart.x, pStart.y, pEnd.x, pEnd.y, k, threadCol, k, onRun, offRun);
            draw.line(pStart.x + nx, pStart.y + ny, pEnd.x + nx, pEnd.y + ny, k, strandCol, 1, offRun);
          }

          // Midpoint Pact-Knot Keystone diamond
          if (headFrac >= 0.50 && tailFrac <= 0.50) {
            var knotFlash = tNorm >= 0.48 && tNorm <= 0.58;
            var knotR = Math.max(3 * k, 4 * k);
            koDiamond(draw, elbowX, elbowY, knotR, knotR, knotFlash ? STARK : threadCol, knotFlash, k, k);
            if (!knotFlash) {
              draw.px(elbowX, elbowY, k, ASH_LIGHT);
            }
          }
        }
      }

      // --- ACT 2–4: Closed 8-Sided Double-Rail Shield Perimeter (0.36..0.97) ---
      if (tNorm >= 0.36) {
        var curPad;
        if (tNorm < 0.52) {
          var uClose = easeOutCubic(phaseT(tNorm, 0.36, 0.52));
          curPad = Math.round(lerp(Math.max(8 * k, minSide * 0.22), basePad, uClose));
        } else if (tNorm < 0.58) {
          // 3-step snap-lock contraction (1.18x -> 1.08x -> 1.00x)
          var snapStep = tNorm < 0.54 ? 1.18 : (tNorm < 0.56 ? 1.08 : 1.00);
          curPad = Math.round(basePad * snapStep);
        } else {
          curPad = basePad;
        }

        // Clamped outer ward box (independently edge-safe for bottom-left dock!)
        var outerBox = clampedFrameBox(target, curPad, g);
        var outerChamfer = Math.max(5 * k, Math.round(Math.min(outerBox.w, outerBox.h) * 0.16));
        var outerThick = tNorm >= 0.78 && act4 >= 0.35 ? k : 2 * k;

        // Pass 1: Closed 8-sided outer ward rail
        drawClosedOctagonBox(
          draw, outerBox.x0, outerBox.y0, outerBox.x1, outerBox.y1,
          outerChamfer, outerThick, mainCol, k, dissolve
        );

        // Pass 2: Inner parallel filigree octagon rail (strictly outside portrait well!)
        if (tNorm >= 0.48 && dissolve > 0.25) {
          var innerPad = Math.max(k, curPad - 3 * k);
          var innerBox = clampedFrameBox(target, innerPad, g);
          var innerChamfer = Math.max(3 * k, outerChamfer - 2 * k);
          drawClosedOctagonBox(
            draw, innerBox.x0, innerBox.y0, innerBox.x1, innerBox.y1,
            innerChamfer, k, subCol, k, dissolve
          );
        }

        // Rim-only Bayer-8x8 ward shimmer (strictly in thin channel OUTSIDE frameRect, 0px inside portrait!)
        if (tNorm >= 0.54 && tNorm <= 0.74) {
          var shimDens = 0.22;
          // Top strip between outerBox.y0 and fr.y
          if (fr.y > outerBox.y0 + k) {
            bayerDissolveRect(draw, outerBox.x0 + outerChamfer, outerBox.y0 + k, outerBox.w - 2 * outerChamfer, fr.y - outerBox.y0 - k, STARK, shimDens, k);
          }
          // Bottom strip between fr.y + fr.h and outerBox.y1
          if (outerBox.y1 > fr.y + fr.h + k) {
            bayerDissolveRect(draw, outerBox.x0 + outerChamfer, fr.y + fr.h, outerBox.w - 2 * outerChamfer, outerBox.y1 - (fr.y + fr.h) - k, STARK, shimDens, k);
          }
        }

        // Cardinal ward lock rivets (left, right, and bottom shield-point chevron)
        if (tNorm >= 0.52 && dissolve > 0.25) {
          var rivR = Math.max(2 * k, 3 * k);
          var midYBox = toInt((outerBox.y0 + outerBox.y1) * 0.5);
          koDiamond(draw, outerBox.x0, midYBox, rivR, rivR, mainCol, true, k, k);
          koDiamond(draw, outerBox.x1, midYBox, rivR, rivR, mainCol, true, k, k);

          // Downward stepped shield-point chevron at bottom-center (clamped safely for dock!)
          var chevCx = toInt((outerBox.x0 + outerBox.x1) * 0.5);
          var chevY = Math.min(g.height - margin - 4 * k, outerBox.y1);
          var chevSpan = Math.max(5 * k, Math.round(outerBox.w * 0.16));
          koLine(draw, chevCx - chevSpan, chevY - 2 * k, chevCx, chevY + 2 * k, k, mainCol, k);
          koLine(draw, chevCx + chevSpan, chevY - 2 * k, chevCx, chevY + 2 * k, k, mainCol, k);
        }

        // 4 diagonal octagonal chamfer finials (reinforces protective cathedral ward silhouette)
        if (tNorm >= 0.52 && dissolve > 0.25) {
          var chMid = outerChamfer >> 1;
          var finR = Math.max(k, 2 * k);
          koDiamond(draw, outerBox.x0 + chMid, outerBox.y0 + chMid, finR, finR, subCol, true, k, k);
          koDiamond(draw, outerBox.x1 - chMid, outerBox.y0 + chMid, finR, finR, subCol, true, k, k);
          koDiamond(draw, outerBox.x0 + chMid, outerBox.y1 - chMid, finR, finR, subCol, true, k, k);
          koDiamond(draw, outerBox.x1 - chMid, outerBox.y1 - chMid, finR, finR, subCol, true, k, k);
        }

        // --- Heraldic Stepped Shield-Crest Pediment (Top-Center, Edge-Safe) ---
        if (tNorm >= 0.50 && dissolve > 0.20) {
          var crestScale = Math.max(1, uCrest);
          var crestW = 11 * crestScale;
          var crestH = 13 * crestScale;
          var wingW = 4 * k;
          var envW = crestW + 2 * wingW + 6 * k;
          var envH = crestH + 4 * k;
          var crestPos = placeCrestAbove(target, envW, envH, Math.max(3 * k, curPad + k), g);
          var bx = crestPos.x + wingW + 3 * k;
          var by = crestPos.y + k;
          if (tNorm < 0.78 || act4 < 0.35) {
            // Stepped pediment plinth + twin horizontal sanctuary wing-ticks
            koRect(draw, bx - 2 * k, by + crestH - k, crestW + 4 * k, 2 * k, mainCol, k);
            koRect(draw, bx - wingW - 2 * k, by + (crestH >> 1), wingW, k, subCol, k);
            koRect(draw, bx + crestW + 2 * k, by + (crestH >> 1), wingW, k, subCol, k);
            draw.bitmap(bx, by, OATH_SHIELD_BMP, crestScale, mainCol, true);
          } else {
            // Dissolved crest silhouette in late Act 4
            bayerDissolveRect(draw, bx + crestScale, by + crestScale, crestW - 2 * crestScale, crestH - 3 * crestScale, mainCol, dissolve, k);
          }
        }
      }
    };

    // =========================================================================
    // 2. PURGE — Monochrome Occult Severance of Veiled Neutral Shell
    //    STRICTLY 0% CRIMSON · ZERO READ OF payload.ejected / shell / live!
    // =========================================================================
    RITUAL_HANDLERS.PURGE = function (draw, g, seats, _payloadIgnored, rawT, opts) {
      // Secrecy invariant: NEVER read _payloadIgnored (ejected / shell / live / private).
      var tNorm = (opts && opts.reducedMotion) ? 0.58 : clamp(rawT, 0, 1);
      if (tNorm >= 0.98) return;

      var k = unitK(g);
      var margin = Math.max(2, 2 * k);
      var cx = g.cx;
      var cy = g.cy;
      var hw = g.eyeRx;
      var hh = g.eyeRy;

      // Altar cleavage plane strictly below Eye lower rim and inside viewport
      var altarMinY = cy + hh + 12 * k;
      var altarMaxY = Math.max(altarMinY, g.height - Math.max(24, 18 * k));
      var altarY = clampInt(cy + hh + Math.round(hh * 0.75) + 6 * k, altarMinY, altarMaxY);

      var shellW = snapOdd(clampInt(Math.round(hw * 0.42), 15 * k, 25 * k));
      var shellH = snapOdd(Math.round(shellW * 1.45));
      var halfSW = shellW >> 1;
      var halfSH = shellH >> 1;

      var cleaveHalfW = Math.max(
        24 * k,
        Math.min(cx - margin - 8 * k, g.width - cx - margin - 8 * k, Math.round(hw * 1.40))
      );
      var leftCapX = cx - cleaveHalfW;
      var rightCapX = cx + cleaveHalfW;
      var bladeLen = Math.max(12 * k, Math.round(cleaveHalfW * 0.42));
      var bladeHalfH = Math.max(2, 2 * k);
      var wakeLen = Math.round(cleaveHalfW * 0.80);

      var dissolve = tNorm >= 0.80 ? (1 - phaseT(tNorm, 0.80, 0.98)) : 1;

      // Helper: draw veiled neutral cartridge shell (full, upper-half, or lower-half)
      // 100% neutral monochrome texture (50% Bayer-8x8 ASH_LIGHT shroud + hollow lozenge mystery seal)
      var drawVeiledShell = function (scx, scy, partMode, clipTopY, dens) {
        if (dens <= 0.02) return;
        var sx0 = toInt(scx) - halfSW;
        var sy0 = toInt(scy) - halfSH;
        var sx1 = sx0 + shellW;
        var sy1 = sy0 + shellH;
        var midY = toInt(scy);

        var yStart = partMode === 'lower' ? midY : sy0;
        var yEnd = partMode === 'upper' ? midY : sy1;
        if (clipTopY != null && yStart < clipTopY) yStart = clipTopY;
        if (yEnd <= yStart) return;

        var flangeH = 3 * k;
        var crownH = 4 * k;

        // 1. Knockout backing for visible span
        if (dens >= 0.85) {
          draw.rect(sx0 - k, yStart - k, shellW + 2 * k, (yEnd - yStart) + 2 * k, ABYSS);
        }

        // 2. Veiled neutral body interior (50% Bayer-8x8 ASH_LIGHT shroud — zero LIVE/BLANK cue)
        var bodyY0 = Math.max(yStart, sy0 + crownH);
        var bodyY1 = Math.min(yEnd, sy1 - flangeH);
        if (bodyY1 > bodyY0) {
          bayerDissolveRect(draw, sx0 + k, bodyY0, shellW - 2 * k, bodyY1 - bodyY0, ASH_LIGHT, 0.50 * dens, k);
          // Crisp vertical STARK side rails
          bayerDissolveRect(draw, sx0, bodyY0, k, bodyY1 - bodyY0, STARK, dens, k);
          bayerDissolveRect(draw, sx1 - k, bodyY0, k, bodyY1 - bodyY0, STARK, dens, k);
        }

        // 3. Neutral stepped 2-tier flat-topped veiled crown + hollow mystery lozenge (upper part)
        if (partMode !== 'lower' && sy0 + crownH > yStart) {
          var cY1 = Math.max(yStart, sy0 + 2 * k);
          var cH1 = Math.min(yEnd, sy0 + crownH) - cY1;
          if (cH1 > 0) {
            bayerDissolveRect(draw, sx0 + k, cY1, shellW - 2 * k, cH1, STARK, dens, k);
            bayerDissolveRect(draw, sx0 + 2 * k, cY1, shellW - 4 * k, cH1, ABYSS, dens, k);
          }
          if (sy0 >= yStart && sy0 + 2 * k <= yEnd) {
            bayerDissolveRect(draw, sx0 + 2 * k, sy0, shellW - 4 * k, 2 * k, STARK, dens, k);
          }
          // Neutral Art Deco shroud band + enlarged 3*k hollow mystery lozenge (0% LIVE/BLANK hint)
          var bandY = sy0 + crownH + 2 * k;
          if (bandY >= yStart + k && bandY + 2 * k <= yEnd - k && dens >= 0.45) {
            koRect(draw, sx0 + k, bandY, shellW - 2 * k, k, STARK, k);
          }
          var lozY = sy0 + crownH + Math.max(3 * k, ((bodyY1 - (sy0 + crownH)) >> 1));
          if (lozY >= yStart + 3 * k && lozY <= yEnd - 3 * k && dens >= 0.45) {
            koDiamond(draw, scx, lozY, 3 * k, 3 * k, STARK, false, k, k);
          }
        }

        // 4. Neutral base flange (bottom 3*k rows — all shells have a flanged rim)
        if (partMode !== 'upper' && yEnd > sy1 - flangeH) {
          var fY0 = Math.max(yStart, sy1 - flangeH);
          var fH = yEnd - fY0;
          if (fH > 0) {
            bayerDissolveRect(draw, sx0 - k, fY0, shellW + 2 * k, fH, STARK, dens, k);
            bayerDissolveRect(draw, sx0 + 2 * k, fY0 + k, shellW - 4 * k, Math.max(k, fH - 2 * k), ASH_DARK, dens, k);
          }
        }

        // 5. Surgical white bevel along freshly severed edge
        if (partMode === 'upper' && dens >= 0.35) {
          bayerDissolveRect(draw, sx0 - k, yEnd - k, shellW + 2 * k, k, STARK, dens, k);
        } else if (partMode === 'lower' && dens >= 0.35) {
          bayerDissolveRect(draw, sx0 - k, yStart, shellW + 2 * k, k, STARK, dens, k);
        }
      };

      // --- ACT 1: Eye Aperture Release, Shell Descent & Tension Hairline (0.00..0.24) ---
      var apertureY = cy + hh + 2 * k;
      if (tNorm < 0.62) {
        koRect(draw, cx - halfSW - 4 * k, apertureY, shellW + 8 * k, 2 * k, tNorm < 0.24 ? STARK : ASH_MID, k);
      }

      // Optional neutral monochrome caster invocation tick (actorAnchor -> halfway to altar)
      if (seats.actorAnchor && tNorm < 0.24) {
        var invEdge = rayToFrameEdge(cx, altarY, seats.actorAnchor, 2 * k);
        var invMidX = toInt(lerp(invEdge.x, cx, 0.48));
        var invMidY = toInt(lerp(invEdge.y, altarY, 0.48));
        koLine(draw, invEdge.x, invEdge.y, invMidX, invMidY, k, ASH_MID, k, 2, 4);
      }

      if (tNorm < 0.48) {
        // Plumb line from aperture to descending shell
        if (tNorm < 0.24) {
          draw.vline(cx, apertureY + 2 * k, altarY, k, ASH_MID, 1, 2);
        }

        // Veiled shell extrudes out of Eye altar, holds with subtle +/-k tremor before cleave
        var uDesc = easeOutCubic(phaseT(tNorm, 0.00, 0.22));
        var shellY = toInt(lerp(apertureY + 2 * k, altarY, uDesc));
        var tremorX = (tNorm >= 0.38 && tNorm < 0.48) ? (((Math.floor(tNorm * 50) & 1) === 0) ? k : -k) : 0;
        drawVeiledShell(cx + tremorX, shellY, 'full', apertureY + 2 * k, 1);

        // Horizontal severance tension hairline + diamond end-caps
        if (tNorm >= 0.06) {
          var uLine = phaseT(tNorm, 0.06, 0.22);
          var curSpan = Math.round(cleaveHalfW * uLine);
          var lineCol = tNorm < 0.16 ? ASH_MID : STARK;
          koRect(draw, cx - curSpan, altarY, curSpan * 2, k, lineCol, k);
          if (tNorm >= 0.20) {
            koDiamond(draw, leftCapX, altarY, 3 * k, 3 * k, STARK, false, k, k);
            koDiamond(draw, rightCapX, altarY, 3 * k, 3 * k, STARK, false, k, k);
          }
        }
      }

      // --- ACT 3 & 4: Clean Bisection, Void-Seam & 12 Lateral Shards (0.48..0.98) ---
      // Starts at 0.48 so peak frame (0.50..0.64) shows dramatic cleaved halves + exiting blade together!
      if (tNorm >= 0.48) {
        // Cleaved shell halves shearing apart laterally (clamped strictly out of Eye & viewport!)
        var uSplit = easeOutCubic(phaseT(tNorm, 0.48, 0.80));
        var dxSplit = Math.round(lerp(5 * k, 20 * k, uSplit));
        var dySplit = Math.round(lerp(3 * k, 10 * k, uSplit));
        var upperY = Math.max(apertureY + halfSH + 2 * k, altarY - dySplit);
        var lowerY = Math.min(g.height - margin - halfSH - 2 * k, altarY + dySplit);

        drawVeiledShell(cx + dxSplit, upperY, 'upper', apertureY + 2 * k, dissolve);
        drawVeiledShell(cx - dxSplit, lowerY, 'lower', null, dissolve);

        // Tapered diamond severance flash strictly along the severed gap (0.48..0.54)
        if (tNorm < 0.54) {
          var flashW = Math.min(cleaveHalfW, halfSW + 14 * k);
          koDiamond(draw, cx, altarY, flashW, 2 * k, STARK, true, k, k);
        }

        // Horizontal obsidian void-seam slit (0.52..0.82)
        if (tNorm >= 0.52 && tNorm < 0.82) {
          var seamHalf = Math.round(cleaveHalfW * (1 - phaseT(tNorm, 0.62, 0.82)));
          if (seamHalf > 2 * k) {
            var rimCol = tNorm < 0.74 ? STARK : ASH_MID;
            draw.rect(cx - seamHalf, altarY - k, seamHalf * 2, 2 * k, ABYSS);
            draw.rect(cx - seamHalf, altarY - 2 * k, seamHalf * 2, k, rimCol);
            draw.rect(cx - seamHalf, altarY + k, seamHalf * 2, k, rimCol);
          }
        }

        // 12 deterministic amplified lateral pixel shards with mandatory #000000 knockout halos
        // Seeded ONLY from numeric actorId ^ 0x50555247 (NEVER _payloadIgnored!)
        if (tNorm < 0.94) {
          var slopes = [
            [-4, -1], [-3, -1], [-2, -1], [-1, 0], [-3, 1], [-4, 1],
            [4, -1],  [3, -1],  [2, -1],  [1, 0],  [3, 1],  [4, 1]
          ];
          var seedBase = ((seats.actorId | 0) ^ 0x50555247) >>> 0;
          var uDebris = easeOutCubic(phaseT(tNorm, 0.48, 0.90));
          for (var si = 0; si < slopes.length; si++) {
            var h = (Math.imul(seedBase ^ (si + 1) * 0x9e3779b1, 0x85ebca6b) >>> 0);
            var reach = (18 + (h % 32)) * k * uDebris;
            var sl = slopes[si];
            var slLen = Math.hypot(sl[0], sl[1]) || 1;
            var px = clampInt(cx + (sl[0] / slLen) * reach, margin + 2 * k, g.width - margin - 5 * k);
            var py = clampInt(altarY + (sl[1] / slLen) * reach, apertureY + 4 * k, g.height - margin - 5 * k);
            var sw = ((si % 3) === 0 ? 4 : 3) * k;
            var sh = ((si % 2) === 0 ? 2 : 1) * k;
            var sCol = tNorm < 0.76 ? ((si & 1) ? STARK : ASH_LIGHT) : ((si & 1) ? ASH_MID : ASH_DARK);
            if (dissolve >= 0.85 || bayer8Bit(si, Math.floor(tNorm * 32), dissolve)) {
              koRect(draw, px, py, sw, sh, sCol, k);
            }
          }
        }
      }

      // --- ACT 2–3 OVERLAP: Sculpted Occult Severance Blade & Bayer-8x8 Wake (0.22..0.64) ---
      // Drawn ABOVE cleaved halves so peak frame (0.50..0.64) showcases the razor spear prow emerging!
      if (tNorm >= 0.22 && tNorm < 0.64) {
        var uBlade = easeInOutCubic(phaseT(tNorm, 0.22, 0.64));
        var bladeFade = tNorm > 0.56 ? (1 - phaseT(tNorm, 0.56, 0.64)) : 1;
        // Edge-safe blade travel strictly clamped inside [leftCapX, rightCapX - 8*k]
        var bladeTipX = toInt(lerp(leftCapX + 4 * k, rightCapX - 8 * k, uBlade));
        var bladeBackX = Math.max(leftCapX, bladeTipX - Math.max(bladeLen, 16 * k));
        var actualBladeW = bladeTipX - bladeBackX;

        // Tapered Bayer-8x8 comet wake behind hilt (clamped to leftCapX)
        var wakeStartX = Math.max(leftCapX, bladeBackX - wakeLen);
        var wakeSpan = bladeBackX - wakeStartX;
        if (wakeSpan > 2 * k) {
          var segs = 6;
          for (var wi = 0; wi < segs; wi++) {
            var wf0 = wi / segs;
            var wf1 = (wi + 1) / segs;
            var wx0 = toInt(wakeStartX + wakeSpan * wf0);
            var wx1 = toInt(wakeStartX + wakeSpan * wf1);
            var wHalfH = Math.max(k, Math.round(lerp(k, 6 * k, wf1)));
            var wDens = lerp(0.10, 0.48, wf1) * bladeFade;
            bayerDissolveRect(draw, wx0, altarY - wHalfH, wx1 - wx0, wHalfH * 2 + k, STARK, wDens, k);
          }
        }

        // Primary horizontal razor blade with #000000 knockout sheath
        if (actualBladeW > 0 && bladeFade > 0.15) {
          var bHalf = bladeHalfH + k;
          koRect(draw, bladeBackX, altarY - bHalf, actualBladeW, bHalf * 2 + k, STARK, k);
          // Interior #444444 fuller groove + hilt guard diamond
          draw.rect(bladeBackX + k, altarY, Math.max(k, actualBladeW - 2 * k), k, ASH_DARK);
          draw.rect(bladeBackX, altarY - bHalf - k, actualBladeW, k, ASH_LIGHT);
          draw.rect(bladeBackX, altarY + bHalf + k, actualBladeW, k, ASH_LIGHT);
          koDiamond(draw, bladeBackX, altarY, 3 * k, 4 * k, STARK, false, k, k);
        }

        // Amplified 4-step Art Deco spear prow ahead of bladeTipX (strictly <= rightCapX)
        if (bladeFade > 0.15) {
          koRect(draw, bladeTipX, altarY - bladeHalfH, 2 * k, bladeHalfH * 2 + k, STARK, k);
          koRect(draw, bladeTipX + 2 * k, altarY - Math.max(k, bladeHalfH - k), 2 * k, Math.max(k, (bladeHalfH - k) * 2 + k), STARK, k);
          koRect(draw, bladeTipX + 4 * k, altarY - k, 2 * k, 3 * k, STARK, k);
          koRect(draw, bladeTipX + 6 * k, altarY, 2 * k, k, STARK, k);
        }
      }

      // Amplified Twin Opposing Art Deco Scissor-Chevrons framing the cut (0.44..0.74)
      if (tNorm >= 0.44 && tNorm < 0.74) {
        var uScis = tNorm < 0.54 ? easeOutCubic(phaseT(tNorm, 0.44, 0.54)) : 1;
        var scisGap = Math.round(lerp(16 * k, 4 * k, uScis));
        var scisSpan = 12 * k;
        var scisThick = tNorm < 0.64 ? 2 * k : k;
        var scisCol = tNorm < 0.64 ? STARK : ASH_LIGHT;
        // Upper chevron pointing down + apex diamond
        koLine(draw, cx - scisSpan, altarY - scisGap - 6 * k, cx, altarY - scisGap, scisThick, scisCol, k);
        koLine(draw, cx + scisSpan, altarY - scisGap - 6 * k, cx, altarY - scisGap, scisThick, scisCol, k);
        // Lower chevron pointing up + apex diamond
        koLine(draw, cx - scisSpan, altarY + scisGap + 6 * k, cx, altarY + scisGap, scisThick, scisCol, k);
        koLine(draw, cx + scisSpan, altarY + scisGap + 6 * k, cx, altarY + scisGap, scisThick, scisCol, k);
      }
    };

    // =========================================================================
    // 3. TOLL — Wide Overhanging Art Deco Balance-Scale & Horizontal Vise Jaws
    //    STRICTLY 0% CRIMSON · ZERO L-Corner Brackets · 0% Portrait Occlusion
    // =========================================================================
    RITUAL_HANDLERS.TOLL = function (draw, g, seats, payload, rawT, opts) {
      var tNorm = (opts && opts.reducedMotion) ? 0.66 : clamp(rawT, 0, 1);
      var target = seats.targetAnchor;
      var actor = seats.actorAnchor;
      if (!target || tNorm >= 0.98) return;

      var k = unitK(g);
      var margin = Math.max(2, 2 * k);
      var fr = target.frameRect;
      var uCrest = g.width < 480 ? 1 : (g.height <= 720 ? Math.min(2, k) : k);

      // Clamped outer frame box for horizontal vise jaws
      var moatPad = Math.max(2 * k, Math.round(fr.w * 0.06));
      var bBox = clampedFrameBox(target, moatPad, g);
      var bx0 = bBox.x0;
      var by0 = bBox.y0;
      var bx1 = bBox.x1;
      var by1 = bBox.y1;
      var bw = bBox.w;
      var bh = bBox.h;

      // Wide overhanging balance-scale dimensions (horizontally clamped including pan half-width!)
      var scaleHalfW = clampInt(Math.round(fr.w * 0.70), 22 * k, 62 * k);
      var panHalfW = Math.max(5 * k, Math.round(scaleHalfW * 0.28));
      var maxAllowedHalfW = Math.max(12 * k, ((g.width - 2 * margin - 4 * k) >> 1) - panHalfW);
      if (scaleHalfW > maxAllowedHalfW) scaleHalfW = maxAllowedHalfW;

      var scaleH = clampInt(Math.round(fr.h * 0.40), 16 * k, 38 * k);
      var coinR = clampInt(Math.round(fr.w * 0.10), 3 * k, 8 * k);
      var panDropH = Math.max(10 * k, Math.round(scaleH * 0.50) + 4 * k);
      var totalScaleW = (scaleHalfW + panHalfW + 2 * k) * 2;
      var totalScaleH = scaleH + 8 * k;

      // Edge-aware pediment placement (prefers above; guarantees >= 4*k clearance above vise jaw!)
      var pedPos = placeCrestAbove(target, totalScaleW, totalScaleH, moatPad + 5 * k, g);
      var scaleCx = clampInt(
        target.cx,
        margin + scaleHalfW + panHalfW + 2 * k,
        g.width - margin - scaleHalfW - panHalfW - 2 * k
      );
      var beamY = clampInt(pedPos.y + Math.round(scaleH * 0.30), margin + 7 * k, g.height - margin - panDropH - 6 * k);

      var dissolve = tNorm >= 0.82 ? (1 - phaseT(tNorm, 0.82, 0.98)) : 1;
      var jawCol = tNorm >= 0.82 ? (dissolve > 0.5 ? ASH_LIGHT : ASH_MID) : STARK;

      // --- ACT 1–2: Stepped Notched-Coin Demand Conduit (0.00..0.72) ---
      if (tNorm < 0.72) {
        var condDissolve = tNorm > 0.58 ? (1 - phaseT(tNorm, 0.58, 0.72)) : 1;
        var hasDistinctActor = Boolean(actor && String(actor.id) !== String(target.id));
        var segAFrac = hasDistinctActor ? easeOutCubic(phaseT(tNorm, 0.04, 0.14)) : 0;
        var segBFrac = easeOutCubic(phaseT(tNorm, hasDistinctActor ? 0.12 : 0.06, 0.24));

        var drawNotchedConduit = function (x0, y0, x1, y1, frac) {
          if (frac <= 0.02) return;
          var ex = toInt(lerp(x0, x1, frac));
          var ey = toInt(lerp(y0, y1, frac));
          var stipOn = condDissolve >= 0.95 ? 0 : Math.max(1, Math.round(condDissolve * 3));
          var stipOff = condDissolve >= 0.95 ? 0 : Math.max(1, 3 - Math.round(condDissolve * 3));
          var cCol = condDissolve > 0.5 ? STARK : ASH_MID;
          koLine(draw, x0, y0, ex, ey, k, cCol, k, stipOn, stipOff);

          // Evenly spaced hollow notched coin-ticks along conduit
          var dist = Math.hypot(ex - x0, ey - y0);
          var stepPx = Math.max(12 * k, 14 * k);
          var count = Math.floor(dist / stepPx);
          for (var ci = 1; ci <= count; ci++) {
            var f = (ci * stepPx) / (dist || 1);
            var tx = toInt(lerp(x0, ex, f));
            var ty = toInt(lerp(y0, ey, f));
            koDiamond(draw, tx, ty, 2 * k, 2 * k, cCol, false, k, k);
          }
        };

        // Zero-Stomp Eye-Altar Fulcrum Relay: anchor conduit segments strictly to Eye outer rim
        var dxOut = scaleCx - g.cx;
        var dyOut = beamY - g.cy;
        var dOut = Math.hypot(dxOut, dyOut) || 1;
        var eyeOutX = clampInt(g.cx + (dxOut / dOut) * (g.eyeRx + 4 * k), margin + 4 * k, g.width - margin - 4 * k);
        var eyeOutY = clampInt(g.cy + (dyOut / dOut) * (g.eyeRy + 4 * k), margin + 4 * k, g.height - margin - 4 * k);

        if (hasDistinctActor && tNorm < 0.36) {
          // Actor ignition pulse
          if (tNorm < 0.18) {
            var pR = Math.max(3 * k, Math.round(coinR * (0.7 + 0.5 * easeOutCubic(phaseT(tNorm, 0.00, 0.14)))));
            koDiamond(draw, actor.cx, actor.cy, pR, pR, STARK, false, k, k);
          }
          var aStart = rayToFrameEdge(g.cx, g.cy, actor, 2 * k);
          var dxIn = aStart.x - g.cx;
          var dyIn = aStart.y - g.cy;
          var dIn = Math.hypot(dxIn, dyIn) || 1;
          var eyeInX = clampInt(g.cx + (dxIn / dIn) * (g.eyeRx + 4 * k), margin + 4 * k, g.width - margin - 4 * k);
          var eyeInY = clampInt(g.cy + (dyIn / dIn) * (g.eyeRy + 4 * k), margin + 4 * k, g.height - margin - 4 * k);
          drawNotchedConduit(aStart.x, aStart.y, eyeInX, eyeInY, segAFrac);
          koDiamond(draw, eyeInX, eyeInY, 3 * k, 3 * k, ASH_LIGHT, false, k, k);
        }
        // Stepped Eye-altar fulcrum relay keystone at Eye exit rim (never bisects iris!)
        koDiamond(draw, eyeOutX, eyeOutY, 4 * k, 4 * k, STARK, false, k, k);
        draw.px(eyeOutX, eyeOutY, k, STARK);
        drawNotchedConduit(eyeOutX, eyeOutY, scaleCx, beamY, segBFrac);

        // Leading Art Deco Coin-Tithe Token racing along Eye-rim -> Target conduit (0.12..0.28)
        if (tNorm >= 0.12 && tNorm <= 0.28) {
          var uCoin = easeOutCubic(phaseT(tNorm, 0.12, 0.28));
          var tokX = toInt(lerp(eyeOutX, scaleCx, uCoin));
          var tokY = toInt(lerp(eyeOutY, beamY, uCoin));
          draw.octagon(tokX, tokY, coinR + k, coinR + k, Math.max(k, coinR >> 1), ABYSS, true, k);
          draw.octagon(tokX, tokY, coinR, coinR, Math.max(k, coinR >> 1), STARK, false, k);
          draw.vline(tokX, tokY - Math.max(k, coinR - 2 * k), tokY + Math.max(k, coinR - 2 * k), k, STARK);
        }
      }

      // --- ACT 2–4: Wide Overhanging Art Deco Balance-Scale Pediment (0.22..0.98) ---
      if (tNorm >= 0.22) {
        var uBuild = easeOutCubic(phaseT(tNorm, 0.22, 0.34));
        var retractY = tNorm >= 0.82 ? -Math.round(phaseT(tNorm, 0.82, 0.98) * 6 * k) : 0;
        var curBeamY = clampInt(beamY + retractY, margin + 5 * k, g.height - margin - panDropH - 4 * k);

        // 3-tier ziggurat fulcrum crown & iron pillar
        var fulcH = Math.max(4 * k, Math.round(scaleH * 0.42 * uBuild));
        if (dissolve >= 0.30) {
          koRect(draw, scaleCx - k, curBeamY - 2 * k, 2 * k, fulcH + 2 * k, jawCol, k);
          koRect(draw, scaleCx - 6 * k, curBeamY - 4 * k, 12 * k, 2 * k, jawCol, k);
          koRect(draw, scaleCx - 3 * k, curBeamY - 6 * k, 6 * k, 2 * k, jawCol, k);
        }

        // Tilting rational-slope balance crossbeam (locks dead-level at t = 0.52)
        if (tNorm >= 0.26) {
          var uTilt = phaseT(tNorm, 0.26, 0.52);
          var maxTilt = Math.max(3 * k, Math.round(scaleHalfW * 0.20));
          var tiltPx = tNorm < 0.52
            ? Math.round(Math.sin(uTilt * Math.PI * 2.5) * (1 - uTilt) * maxTilt)
            : 0;
          var curHalfW = Math.max(8 * k, Math.round(scaleHalfW * easeOutCubic(phaseT(tNorm, 0.26, 0.36))));
          var lx = scaleCx - curHalfW;
          var rx = scaleCx + curHalfW;
          var ly = clampInt(curBeamY + tiltPx, margin + 2 * k, g.height - margin - panDropH - 4 * k);
          var ry = clampInt(curBeamY - tiltPx, margin + 2 * k, g.height - margin - panDropH - 4 * k);

          if (dissolve >= 0.85) {
            koLine(draw, lx, ly, rx, ry, 2 * k, jawCol, k);
          } else {
            koLine(draw, lx, ly, rx, ry, k, jawCol, k, Math.max(1, Math.round(dissolve * 3)), 2);
          }

          // Level-lock flash across fulcrum at t = 0.52..0.56
          if (tNorm >= 0.52 && tNorm < 0.56) {
            koRect(draw, lx, curBeamY - k, rx - lx, 2 * k, STARK, k);
          }

          // Twin stepped V-rigging chains + deeper trapezoidal iron scale pans (+4*k flank drop)
          var lPanY = Math.min(g.height - margin - 5 * k, ly + panDropH);
          var rPanY = Math.min(g.height - margin - 5 * k, ry + panDropH);
          var drawPan = function (px, topY, botY) {
            koLine(draw, px, topY + k, px - panHalfW + k, botY, k, ASH_LIGHT, k, 1, 2);
            koLine(draw, px, topY + k, px + panHalfW - k, botY, k, ASH_LIGHT, k, 1, 2);
            if (dissolve >= 0.85) {
              // Stepped trapezoidal pan bowl (#FFFFFF rim + #000000 mat + #444444 underside bevel)
              koRect(draw, px - panHalfW, botY, panHalfW * 2, 2 * k, jawCol, k);
              koRect(draw, px - panHalfW + 2 * k, botY + 2 * k, Math.max(2 * k, (panHalfW - 2 * k) * 2), 2 * k, ASH_DARK, k);
              draw.rect(px - panHalfW + 2 * k, botY + k, Math.max(2 * k, (panHalfW - 2 * k) * 2), k, ABYSS);
            } else {
              bayerDissolveRect(draw, px - panHalfW, botY, panHalfW * 2, 2 * k, jawCol, dissolve, k);
            }
          };
          drawPan(lx, ly, lPanY);
          drawPan(rx, ry, rPanY);

          // Visible notched Art Deco coin-tithe discs resting/dropping cleanly in both scale pans (0.36..0.84)
          if (tNorm >= 0.36 && dissolve > 0.35) {
            var uDrop = easeOutCubic(phaseT(tNorm, 0.36, 0.50));
            var cR = Math.max(3 * k, coinR);
            var lCoinY = toInt(lerp(ly + 3 * k, lPanY - cR - k, uDrop));
            var rCoinY = toInt(lerp(ry + 3 * k, rPanY - cR - k, uDrop));
            var drawCoinDisc = function (cxC, cyC) {
              draw.octagon(cxC, cyC, cR + k, cR + k, Math.max(k, cR >> 1), ABYSS, true, k);
              draw.octagon(cxC, cyC, cR, cR, Math.max(k, cR >> 1), jawCol, false, k);
              draw.vline(cxC, cyC - Math.max(k, cR - 2 * k), cyC + Math.max(k, cR - 2 * k), k, jawCol);
            };
            drawCoinDisc(lx, lCoinY);
            drawCoinDisc(rx, rCoinY);
          }
        }
      }

      // --- ACT 3–4: Horizontal Top & Bottom Iron Vise Jaws (0.52..0.98) ---
      // Strictly NO L-corner brackets (hard silhouette divorce from OATH) & 0% interior portrait occlusion!
      if (tNorm >= 0.52) {
        var uClamp = easeOutCubic(phaseT(tNorm, 0.52, 0.64));
        var availT = Math.max(0, by0 - margin - 4 * k);
        var availB = Math.max(0, (g.height - margin - 4 * k) - by1);
        var wantDrop = clampInt(Math.round(fr.h * 0.32), 10 * k, 32 * k);
        var dropT = Math.round(Math.min(wantDrop, availT) * (1 - uClamp));
        var dropB = Math.round(Math.min(wantDrop, availB) * (1 - uClamp));

        // 2-frame mechanical clunk bounce at 0.64..0.70
        var bounce = 0;
        if (tNorm >= 0.64 && tNorm < 0.66) bounce = 2 * k;
        else if (tNorm >= 0.66 && tNorm < 0.68) bounce = -k;

        var jawExt = Math.min(4 * k, Math.max(0, bx0 - margin - k), Math.max(0, (g.width - margin - k) - bx1));
        var jx0 = bx0 - jawExt;
        var jw = bw + 2 * jawExt;
        var jawH = Math.max(2 * k, 3 * k);

        var topJawY = clampInt(by0 - dropT - jawH + bounce, margin + k, by0);
        var botJawY = clampInt(by1 + dropB - bounce, by1, g.height - margin - jawH - k);

        if (dissolve >= 0.85) {
          // Upper horizontal vise bar + descending outer return cheeks + inward clamping teeth
          koRect(draw, jx0, topJawY, jw, jawH, jawCol, k);
          draw.rect(jx0 + 2 * k, topJawY + k, Math.max(k, jw - 4 * k), k, ASH_DARK);
          var cheekH = 4 * k;
          koRect(draw, jx0, topJawY + jawH, 2 * k, cheekH, jawCol, k);
          koRect(draw, jx0 + jw - 2 * k, topJawY + jawH, 2 * k, cheekH, jawCol, k);
          var toothW = 2 * k;
          koRect(draw, jx0 + Math.round(jw * 0.26), topJawY + jawH, toothW, k, ASH_LIGHT, k);
          koRect(draw, jx0 + Math.round(jw * 0.74) - toothW, topJawY + jawH, toothW, k, ASH_LIGHT, k);

          // Lower horizontal vise bar + rising outer return cheeks + upward clamping teeth
          koRect(draw, jx0, botJawY, jw, jawH, jawCol, k);
          draw.rect(jx0 + 2 * k, botJawY + k, Math.max(k, jw - 4 * k), k, ASH_DARK);
          koRect(draw, jx0, botJawY - cheekH, 2 * k, cheekH, jawCol, k);
          koRect(draw, jx0 + jw - 2 * k, botJawY - cheekH, 2 * k, cheekH, jawCol, k);
          koRect(draw, jx0 + Math.round(jw * 0.26), botJawY - k, toothW, k, ASH_LIGHT, k);
          koRect(draw, jx0 + Math.round(jw * 0.74) - toothW, botJawY - k, toothW, k, ASH_LIGHT, k);
        } else {
          bayerDissolveRect(draw, jx0, topJawY, jw, jawH, jawCol, dissolve, k);
          bayerDissolveRect(draw, jx0, botJawY, jw, jawH, jawCol, dissolve, k);
        }

        // Vertical tithe weight-gauge rails strictly outside left/right edges (with #000000 knockout!)
        if (tNorm >= 0.60 && dissolve > 0.30) {
          var leftRailX = bx0 - 3 * k;
          var rightRailX = bx1 + 2 * k;
          var railY0 = topJawY + jawH + 2 * k;
          var railY1 = botJawY - 2 * k;
          if (railY1 > railY0 + 6 * k) {
            if (leftRailX >= margin + k) {
              koLine(draw, leftRailX, railY0, leftRailX, railY1, k, ASH_LIGHT, k, 1, 2);
              for (var ni = 1; ni <= 3; ni++) {
                var ny = toInt(lerp(railY0, railY1, ni / 4));
                koRect(draw, Math.max(margin, leftRailX - 2 * k), ny, 3 * k, k, jawCol, k);
              }
            }
            if (rightRailX <= g.width - margin - 2 * k) {
              koLine(draw, rightRailX, railY0, rightRailX, railY1, k, ASH_LIGHT, k, 1, 2);
              for (var nj = 1; nj <= 3; nj++) {
                var ny2 = toInt(lerp(railY0, railY1, nj / 4));
                koRect(draw, Math.min(g.width - margin - 3 * k, rightRailX), ny2, 3 * k, k, jawCol, k);
              }
            }
          }
        }

        // Centered Coin-Padlock Seal seated on upper vise lintel (0.62..0.90)
        if (tNorm >= 0.62 && dissolve > 0.30) {
          var lockScale = Math.max(1, uCrest);
          var lockW = 9 * lockScale;
          var lockH = 9 * lockScale;
          var lxPos = clampInt(target.cx - (lockW >> 1), margin + k, g.width - margin - lockW - k);
          // Seat Coin-Padlock on lower vise lintel when top clearance is tight (avoids fulcrum collision)
          var useLowerLock = availT < 18 * k;
          var lyPos = clampInt(
            useLowerLock ? (botJawY - (lockH >> 1)) : (topJawY - (lockH >> 1)),
            margin + k,
            g.height - margin - lockH - k
          );
          draw.bitmap(lxPos, lyPos, TOLL_PADLOCK_BMP, lockScale, jawCol, true);
        }

        // Expanding rectangular lock shock-frame with mandatory #000000 knockout rim (0.64..0.82)
        if (tNorm >= 0.64 && tNorm < 0.82) {
          var exp = Math.round(phaseT(tNorm, 0.64, 0.82) * 8 * k);
          var sBox = clampedFrameBox(target, moatPad + exp, g);
          var shCol = tNorm < 0.74 ? STARK : ASH_LIGHT;
          draw.frame(sBox.x0 - k, sBox.y0 - k, sBox.w + 2 * k, sBox.h + 2 * k, k + 2 * k, ABYSS, 2, 2);
          draw.frame(sBox.x0, sBox.y0, sBox.w, sBox.h, k, shCol, 2, 2);
        }
      }
    };
  })();

  // ============================================================================
  // 04_rituals_c.js — Track 3 Occult Ritual Renderers: VENOM, OMEN, TRADE_EXCHANGE
  // Pure 1-Bit Minimal Art Deco x Dark Macabre · Layer 5B · Zero-Dependency
  // ============================================================================
  (function () {
    'use strict';

    function easeOutCubic(u) {
      const c = clamp(u, 0, 1);
      const inv = 1 - c;
      return 1 - inv * inv * inv;
    }

    function computeClearances(anchor, g, ko) {
      const fr = anchor.frameRect;
      const k = g.pixelScale;
      const margin = Math.max(2, 2 * k);
      const availL = Math.max(0, fr.x - margin - ko);
      const availR = Math.max(0, (g.width - margin - ko) - (fr.x + fr.w));
      const availT = Math.max(0, fr.y - margin - ko);
      const availB = Math.max(0, (g.height - margin - ko) - (fr.y + fr.h));
      return { margin: margin, availL: availL, availR: availR, availT: availT, availB: availB };
    }

    function clampedOctagonVertices(anchor, desiredPad, chamferRatio, g, ko) {
      const fr = anchor.frameRect;
      const cl = computeClearances(anchor, g, ko);
      const x0 = fr.x - Math.min(desiredPad, cl.availL);
      const x1 = fr.x + fr.w + Math.min(desiredPad, cl.availR);
      const y0 = fr.y - Math.min(desiredPad, cl.availT);
      const y1 = fr.y + fr.h + Math.min(desiredPad, cl.availB);
      const w = Math.max(8, x1 - x0);
      const h = Math.max(8, y1 - y0);
      const ch = clampInt(Math.round(Math.min(w, h) * chamferRatio), 2, Math.floor(Math.min(w, h) * 0.34));
      return {
        x0: x0, y0: y0, x1: x1, y1: y1, ch: ch,
        topMid: { x: toInt((x0 + x1) * 0.5), y: y0 },
        botMid: { x: toInt((x0 + x1) * 0.5), y: y1 },
        rightPath: [
          { x: toInt((x0 + x1) * 0.5), y: y0 },
          { x: x1 - ch, y: y0 },
          { x: x1, y: y0 + ch },
          { x: x1, y: y1 - ch },
          { x: x1 - ch, y: y1 },
          { x: toInt((x0 + x1) * 0.5), y: y1 }
        ],
        leftPath: [
          { x: toInt((x0 + x1) * 0.5), y: y0 },
          { x: x0 + ch, y: y0 },
          { x: x0, y: y0 + ch },
          { x: x0, y: y1 - ch },
          { x: x0 + ch, y: y1 },
          { x: toInt((x0 + x1) * 0.5), y: y1 }
        ],
        ring8: [
          { x: toInt((x0 + x1) * 0.5), y: y0 },
          { x: x1 - Math.round(ch * 0.5), y: y0 + Math.round(ch * 0.5) },
          { x: x1, y: toInt((y0 + y1) * 0.5) },
          { x: x1 - Math.round(ch * 0.5), y: y1 - Math.round(ch * 0.5) },
          { x: toInt((x0 + x1) * 0.5), y: y1 },
          { x: x0 + Math.round(ch * 0.5), y: y1 - Math.round(ch * 0.5) },
          { x: x0, y: toInt((y0 + y1) * 0.5) },
          { x: x0 + Math.round(ch * 0.5), y: y0 + Math.round(ch * 0.5) }
        ]
      };
    }

    // Dithered block writer that respects Bayer-8x8 dissolve when alphaMask < 1
    function stampBlock(draw, x, y, w, h, color, k, alphaMask) {
      if (alphaMask >= 0.999) {
        draw.rect(x, y, w, h, color);
        return;
      }
      if (alphaMask <= 0.001) return;
      const ix0 = toInt(x);
      const iy0 = toInt(y);
      const iw = toInt(w);
      const ih = toInt(h);
      const step = Math.max(1, k);
      for (let py = iy0; py < iy0 + ih; py += step) {
        const gy = Math.floor(py / step);
        const bh = Math.min(step, iy0 + ih - py);
        for (let px = ix0; px < ix0 + iw; px += step) {
          const gx = Math.floor(px / step);
          if (bayer8Bit(gx, gy, alphaMask)) {
            draw.rect(px, py, Math.min(step, ix0 + iw - px), bh, color);
          }
        }
      }
    }

    function drawPolylineSegment(draw, pts, progress, thick, color, knockoutColor, k, alphaMask, scaleNotchColor) {
      if (pts.length < 2 || progress <= 0 || alphaMask <= 0.001) return null;
      const segLens = [];
      let totalLen = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        segLens.push(d);
        totalLen += d;
      }
      if (totalLen < 1) return pts[0];
      const targetDist = totalLen * clamp(progress, 0, 1);
      let acc = 0;
      let headPt = pts[0];
      const activeSegs = [];
      for (let i = 0; i < segLens.length; i++) {
        const len = segLens[i];
        if (acc >= targetDist) break;
        const p0 = pts[i];
        const p1 = pts[i + 1];
        if (acc + len <= targetDist) {
          activeSegs.push([p0.x, p0.y, p1.x, p1.y]);
          headPt = p1;
          acc += len;
        } else {
          const frac = len > 0 ? (targetDist - acc) / len : 0;
          const hx = toInt(lerp(p0.x, p1.x, frac));
          const hy = toInt(lerp(p0.y, p1.y, frac));
          activeSegs.push([p0.x, p0.y, hx, hy]);
          headPt = { x: hx, y: hy };
          acc = targetDist;
          break;
        }
      }
      const stippleOn = alphaMask >= 0.999 ? 1 : (alphaMask > 0.55 ? 2 : 1);
      const stippleOff = alphaMask >= 0.999 ? 0 : (alphaMask > 0.55 ? 1 : 2);
      if (knockoutColor) {
        for (let i = 0; i < activeSegs.length; i++) {
          const s = activeSegs[i];
          draw.line(s[0], s[1], s[2], s[3], thick + 2 * k, knockoutColor, stippleOn, stippleOff);
        }
      }
      for (let i = 0; i < activeSegs.length; i++) {
        const s = activeSegs[i];
        draw.line(s[0], s[1], s[2], s[3], thick, color, stippleOn, stippleOff);
        if (scaleNotchColor && alphaMask > 0.45) {
          const dx = s[2] - s[0];
          const dy = s[3] - s[1];
          const d = Math.hypot(dx, dy);
          const pitch = Math.max(6 * k, 6);
          const count = Math.floor(d / pitch);
          const nx = d > 0 ? -dy / d : 0;
          const ny = d > 0 ? dx / d : 0;
          for (let j = 1; j <= count; j++) {
            const f = (j * pitch) / d;
            const side = (j & 1) ? 1 : -1;
            const sx = toInt(s[0] + dx * f + nx * side * k);
            const sy = toInt(s[1] + dy * f + ny * side * k);
            draw.px(sx, sy, k, scaleNotchColor);
          }
        }
      }
      return headPt;
    }

    function drawKnockoutLine(draw, x0, y0, x1, y1, thick, color, k, on, off) {
      draw.line(x0, y0, x1, y1, thick + 2 * k, PALETTE.ABYSS, on, off);
      draw.line(x0, y0, x1, y1, thick, color, on, off);
    }

    function drawTeardrop(draw, cx, cy, scale, color, k, alphaMask) {
      if (alphaMask <= 0.001) return;
      const s = Math.max(1, scale);
      const rows = [
        '..#..',
        '.###.',
        '#####',
        '#####',
        '.###.'
      ];
      const ox = toInt(cx - (5 * s) / 2);
      const oy = toInt(cy - (5 * s) / 2);
      // Pass 1: #000000 knockout silhouette
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          if (rows[r][c] === '#') {
            stampBlock(draw, ox + c * s - k, oy + r * s - k, s + 2 * k, s + 2 * k, PALETTE.ABYSS, k, alphaMask);
          }
        }
      }
      // Pass 2: crimson drop body
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          if (rows[r][c] === '#') {
            stampBlock(draw, ox + c * s, oy + r * s, s, s, color, k, alphaMask);
          }
        }
      }
      // Pass 3: crisp #FFFFFF specular highlight
      stampBlock(draw, ox + s, oy + 2 * s, s, s, PALETTE.STARK, k, alphaMask);
    }

    function drawSteppedDiamondRim(draw, cx, cy, rx, ry, thick, color, k, alphaMask) {
      if (alphaMask <= 0.001) return;
      const pts = [
        { x: cx, y: cy - ry },
        { x: cx + rx, y: cy },
        { x: cx, y: cy + ry },
        { x: cx - rx, y: cy },
        { x: cx, y: cy - ry }
      ];
      drawPolylineSegment(draw, pts, 1, thick, color, PALETTE.ABYSS, k, alphaMask, null);
    }

    // ==========================================================================
    // 1. VENOM — Alchemical Fang/Vial Drop Sigil & Serpent Bleed Lash
    // ==========================================================================
    function drawVenomVialAndFangs(draw, anchor, g, t, k, alphaMask) {
      const fr = anchor.frameRect;
      const su = seatUnit(anchor, g);
      const minDim = su.minDim;
      const u = Math.max(1, Math.min(3, minDim < 60 ? 1 : (minDim < 100 ? 2 : 3)));
      const acx = anchor.cx;
      const topY = fr.y + Math.round(fr.h * 0.12);

      // 1. Stepped Alchemical Vial Body (upper half of frameRect)
      const vialW = snapOdd(Math.min(Math.round(fr.w * 0.44), 9 * u));
      const vialH = Math.max(7 * u, Math.round(fr.h * 0.34));
      const neckW = snapOdd(Math.max(3 * u, Math.round(vialW * 0.42)));
      const neckH = Math.max(2 * u, Math.round(vialH * 0.25));
      const bodyY = topY + neckH;
      const bodyH = Math.max(4 * u, vialH - neckH);

      const uFill = easeOutCubic(phaseT(t, 0.18, 0.46));

      // Sculpted Chamfered Octagonal Alchemical Ampoule (knockout + abyss recess)
      const bodyCy = bodyY + (bodyH >> 1);
      const ampRx = Math.max(3 * k, vialW >> 1);
      const ampRy = Math.max(3 * k, bodyH >> 1);
      const ampCh = Math.max(2 * k, Math.round(Math.min(ampRx, ampRy) * 0.38));

      // Stepped cork/stopper collar + neck knockout
      stampBlock(draw, acx - (neckW >> 1) - 2 * k, topY - 2 * k, neckW + 4 * k, neckH + 3 * k, PALETTE.ABYSS, k, alphaMask);
      draw.octagon(acx, bodyCy, ampRx + k, ampRy + k, ampCh, PALETTE.ABYSS, true, k);

      // Rising arterial liquid inside octagonal ampoule + Bayer-8x8 specular bubbles
      const innerH = Math.max(2 * k, bodyH - 2 * k);
      const fillH = Math.round(innerH * 0.84 * uFill);
      if (fillH > 0) {
        const liqY = bodyY + bodyH - k - fillH;
        const liqBot = bodyY + bodyH - k;
        for (let py = liqY; py < liqBot; py += k) {
          const dy = Math.abs(py - bodyCy);
          const maxSpan = Math.min(ampRx - k, (ampRx + ampRy - ampCh - k) - dy);
          if (maxSpan <= 0) continue;
          stampBlock(draw, acx - maxSpan, py, maxSpan * 2, k, PALETTE.ARTERIAL, k, alphaMask);
          if (py === liqY) {
            stampBlock(draw, acx - maxSpan, py, maxSpan * 2, k, PALETTE.STARK, k, alphaMask);
          } else {
            const gy = Math.floor(py / k);
            for (let bx = acx - maxSpan + k; bx < acx + maxSpan - k; bx += k) {
              if (bayer8Bit(Math.floor(bx / k), gy, 0.22 * alphaMask)) {
                draw.px(bx, py, k, PALETTE.STARK);
              }
            }
          }
        }
      }

      // Stepped stopper collar & neck walls (#FFFFFF / #888888)
      stampBlock(draw, acx - (neckW >> 1) - k, topY - k, neckW + 2 * k, 2 * k, PALETTE.STARK, k, alphaMask);
      stampBlock(draw, acx - (neckW >> 1), topY + k, neckW, k, PALETTE.ASH_LIGHT, k, alphaMask);
      stampBlock(draw, acx - (neckW >> 1), topY + k, k, neckH, PALETTE.STARK, k, alphaMask);
      stampBlock(draw, acx + (neckW >> 1) - k + 1, topY + k, k, neckH, PALETTE.STARK, k, alphaMask);
      // Chamfered octagonal glass rim (#FFFFFF)
      draw.octagon(acx, bodyCy, ampRx, ampRy, ampCh, PALETTE.STARK, false, k);
      // Upper-left specular glass facet
      stampBlock(draw, acx - ampRx + 2 * k, bodyY + 2 * k, k, Math.max(k, Math.round(bodyH * 0.34)), PALETTE.STARK, k, alphaMask);

      // 2. Bolder (+1*k) 6-Tier Razor-Tapered Ivory-to-Crimson Viper Fangs flanking ampoule
      if (t >= 0.14) {
        const uFang = easeOutCubic(phaseT(t, 0.14, 0.40));
        const fangSpread = Math.round(fr.w * 0.34);
        const fangTopY = bodyY + Math.round(bodyH * 0.20);
        const fangH = Math.max(10 * k, Math.round(fr.h * 0.46 * uFang));
        const tiers = 6;
        const tierH = Math.max(k, Math.ceil(fangH / tiers));
        const margin = Math.max(2, 2 * k);
        for (let side = -1; side <= 1; side += 2) {
          let tipX = acx + side * fangSpread;
          let tipY = fangTopY + fangH;
          for (let ti = 0; ti < tiers; ti++) {
            // +1*k bolder silhouette across all 6 tiers for instant <0.5s 375px readability
            const wTier = Math.max(k, (tiers - ti + 1) * k);
            const curveIn = Math.round(ti * ti * 0.35 * k) * (-side);
            const fx = clampInt(
              acx + side * fangSpread + curveIn - (side > 0 ? wTier : 0),
              margin + k,
              g.width - margin - wTier - k
            );
            const fy = clampInt(fangTopY + ti * tierH, margin + k, g.height - margin - tierH - k);
            const col = ti >= tiers - 2 ? PALETTE.ARTERIAL : PALETTE.STARK;
            stampBlock(draw, fx - k, fy - k, wTier + 2 * k, tierH + 2 * k, PALETTE.ABYSS, k, alphaMask);
            stampBlock(draw, fx, fy, wTier, tierH, col, k, alphaMask);
            if (ti === tiers - 1) {
              tipX = fx + (wTier >> 1);
              tipY = fy + tierH;
            }
          }
          // Hanging venom micro-beads directly off both fang tips (0.42..0.76)
          if (t >= 0.42 && t <= 0.76) {
            const beadOff = Math.round(phaseT(t, 0.42, 0.76) * 4 * k);
            const by = clampInt(tipY + k + beadOff, margin + 2 * k, g.height - margin - 3 * k);
            const bx = clampInt(tipX - k, margin + k, g.width - margin - 3 * k);
            stampBlock(draw, bx - k, by - k, 4 * k, 4 * k, PALETTE.ABYSS, k, alphaMask);
            stampBlock(draw, bx, by, 2 * k, 2 * k, PALETTE.ARTERIAL, k, alphaMask);
            draw.px(bx, by, k, PALETTE.STARK);
          }
        }
      }

      // 3. Suspended Descending Crimson Venom Drop
      if (t >= 0.30) {
        const uDrop = easeOutCubic(phaseT(t, 0.30, 0.56));
        const startY = bodyY + bodyH + 2 * k;
        const endY = fr.y + Math.round(fr.h * 0.78);
        const rawY = lerp(startY, endY, uDrop);
        const quantY = Math.round(rawY / (2 * k)) * (2 * k);
        const dropScale = Math.max(1, Math.min(2, u));
        drawTeardrop(draw, acx, quantY, dropScale, PALETTE.ARTERIAL, k, alphaMask);
      }
    }

    function drawVenomBleedLash(draw, originPt, targetAnchor, g, t, k, alphaMask) {
      const margin = Math.max(2, 2 * k);
      const ox = originPt.x;
      const oy = originPt.y;
      const tx = targetAnchor.cx;
      const ty = targetAnchor.cy;
      const dx = tx - ox;
      const dy = ty - oy;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const amp = Math.round(Math.min(24 * k, dist * 0.16));

      // 5-vertex stepped serpent whip (every vertex strictly clamped inside viewport)
      const offsets = [0, amp, -Math.round(amp * 0.7), Math.round(amp * 0.45), 0];
      const verts = [];
      for (let i = 0; i < 5; i++) {
        const s = i / 4;
        const vx = clampInt(ox + dx * s + nx * offsets[i], margin + 2 * k, g.width - margin - 2 * k);
        const vy = clampInt(oy + dy * s + ny * offsets[i], margin + 2 * k, g.height - margin - 2 * k);
        verts.push({ x: vx, y: vy });
      }

      if (t >= 0.22 && t <= 0.84) {
        const uHead = easeOutCubic(phaseT(t, 0.22, 0.52));
        const headPt = drawPolylineSegment(draw, verts, uHead, 2 * k, PALETTE.ARTERIAL, PALETTE.ABYSS, k, alphaMask, PALETTE.STARK);
        if (headPt && t <= 0.62) {
          draw.px(headPt.x - k, headPt.y - k, 3 * k, PALETTE.ABYSS);
          draw.px(headPt.x, headPt.y, k, PALETTE.STARK);
        }

        // 3 detaching venom droplets along the whip
        const dropFrac = [0.30, 0.55, 0.78];
        for (let i = 0; i < dropFrac.length; i++) {
          const sf = dropFrac[i];
          if (uHead >= sf) {
            const idxF = sf * 4;
            const i0 = Math.min(3, Math.floor(idxF));
            const lf = idxF - i0;
            const bx = toInt(lerp(verts[i0].x, verts[i0 + 1].x, lf));
            const by = toInt(lerp(verts[i0].y, verts[i0 + 1].y, lf));
            const dt = phaseT(t, 0.28 + i * 0.06, 0.80);
            const fallY = clampInt(by + Math.floor(dt * dt * 16 * k), margin + 3 * k, g.height - margin - 3 * k);
            drawTeardrop(draw, bx, fallY, Math.max(1, k), PALETTE.ARTERIAL, k, alphaMask);
          }
        }
      }

      // Act 3 Bleed Impact Crest on targetAnchor (twin fang-bite V puncture + dripping corners)
      if (t >= 0.54) {
        const fr = targetAnchor.frameRect;
        const cl = computeClearances(targetAnchor, g, k);
        const slashW = Math.max(6 * k, Math.round(fr.w * 0.26));
        const slashH = Math.max(8 * k, Math.round(fr.h * 0.30));
        const topY = fr.y + Math.round(fr.h * 0.16);
        const flashOn = t >= 0.56 && t <= 0.65;

        // Twin diagonal fang-bite V slashes
        drawKnockoutLine(draw, targetAnchor.cx - slashW, topY, targetAnchor.cx - k, topY + slashH, 2 * k, PALETTE.ARTERIAL, k, 1, 0);
        drawKnockoutLine(draw, targetAnchor.cx + slashW, topY, targetAnchor.cx + k, topY + slashH, 2 * k, PALETTE.ARTERIAL, k, 1, 0);
        if (flashOn) {
          draw.line(targetAnchor.cx - slashW, topY, targetAnchor.cx - k, topY + slashH, k, PALETTE.STARK, 1, 0);
          draw.line(targetAnchor.cx + slashW, topY, targetAnchor.cx + k, topY + slashH, k, PALETTE.STARK, 1, 0);
        }

        // Two clamped descending crimson teardrops from lower corners
        const uDrip = phaseT(t, 0.56, 0.86);
        const maxDrop = Math.min(Math.floor(uDrip * uDrip * 12 * k), Math.max(0, cl.availB - 3 * k));
        const dY = clampInt(fr.y + fr.h - 2 * k + maxDrop, margin + 3 * k, g.height - margin - 3 * k);
        const dXL = clampInt(fr.x + Math.round(fr.w * 0.22), margin + 3 * k, g.width - margin - 3 * k);
        const dXR = clampInt(fr.x + Math.round(fr.w * 0.78), margin + 3 * k, g.width - margin - 3 * k);
        drawTeardrop(draw, dXL, dY, Math.max(1, k), PALETTE.ARTERIAL, k, alphaMask);
        drawTeardrop(draw, dXR, dY, Math.max(1, k), PALETTE.ARTERIAL, k, alphaMask);
      }
    }

    RITUAL_HANDLERS.VENOM = function (draw, g, seats, payload, tNorm, opts) {
      const t = (opts && opts.reducedMotion) ? 0.60 : clamp(tNorm, 0, 1);
      if (t >= 0.97) return;
      const k = g.pixelScale;
      const alphaMask = t > 0.82 ? (1 - phaseT(t, 0.82, 0.96)) : 1;
      if (alphaMask <= 0.001) return;

      const isBleed = Boolean(payload && (payload.bleed === true || payload.tick === true || payload.mode === 'bleeding'));
      const actor = seats.actorAnchor;
      const hasDistinctTarget = Boolean(seats.actorId != null && seats.targetId != null && String(seats.actorId) !== String(seats.targetId));
      const target = (seats.targetAnchor && (isBleed || hasDistinctTarget)) ? seats.targetAnchor : null;

      if (!actor && !target) return;

      if (actor) {
        const su = seatUnit(actor, g);
        const pad = Math.max(3 * k, Math.round(su.minDim * 0.09));
        const cl = computeClearances(actor, g, k);

        // Act 1: Stepped serpent corner fang-brackets snapping inward (0.00..0.20)
        const uLock = easeOutCubic(phaseT(t, 0.00, 0.20));
        const extra = Math.round((1 - uLock) * 6 * k);
        const bL = actor.frameRect.x - Math.min(pad + extra, cl.availL);
        const bT = actor.frameRect.y - Math.min(pad + extra, cl.availT);
        const bR = actor.frameRect.x + actor.frameRect.w + Math.min(pad + extra, cl.availR);
        const bB = actor.frameRect.y + actor.frameRect.h + Math.min(pad + extra, cl.availB);
        const arm = Math.max(4 * k, Math.round(actor.frameRect.w * 0.24));

        draw.cornerBrackets(bL, bT, bR - bL, bB - bT, arm, 2 * k, PALETTE.ARTERIAL, true);
        // Inner white corner fangs pointing diagonally inward
        const tooth = Math.max(k, Math.round(1.5 * k));
        stampBlock(draw, bL + 2 * k, bT + 2 * k, tooth, tooth, PALETTE.STARK, k, alphaMask);
        stampBlock(draw, bR - 2 * k - tooth, bT + 2 * k, tooth, tooth, PALETTE.STARK, k, alphaMask);
        stampBlock(draw, bL + 2 * k, bB - 2 * k - tooth, tooth, tooth, PALETTE.STARK, k, alphaMask);
        stampBlock(draw, bR - 2 * k - tooth, bB - 2 * k - tooth, tooth, tooth, PALETTE.STARK, k, alphaMask);

        // Act 2: Twin counter-coiling stepped octagonal perimeter rails (0.18..0.82+)
        if (t >= 0.16) {
          const uCoil = easeOutCubic(phaseT(t, 0.16, 0.54));
          const oct = clampedOctagonVertices(actor, pad, 0.22, g, 2 * k);
          const headR = drawPolylineSegment(draw, oct.rightPath, uCoil, 2 * k, PALETTE.ARTERIAL, PALETTE.ABYSS, k, alphaMask, PALETTE.STARK);
          const headL = drawPolylineSegment(draw, oct.leftPath, uCoil, 2 * k, PALETTE.ARTERIAL, PALETTE.ABYSS, k, alphaMask, PALETTE.STARK);
          if (uCoil < 0.99 && headR && headL) {
            draw.px(headR.x, headR.y, k, PALETTE.STARK);
            draw.px(headL.x, headL.y, k, PALETTE.STARK);
          }
        }

        // Act 3: Double Heartbeat Bayer-8x8 Diamond-Clipped Crimson Aura Ring (0.58..0.82)
        if (t >= 0.56 && t <= 0.88) {
          const pulse1 = (t >= 0.58 && t <= 0.65);
          const pulse2 = (t >= 0.70 && t <= 0.77);
          const isPulse = pulse1 || pulse2;
          const maxClear = Math.max(4 * k, Math.min(cl.availL, cl.availR, cl.availT, cl.availB));
          const rInner = Math.round(su.minDim * 0.5) + Math.max(k, Math.round(pad * 0.4));
          const rOuter = rInner + Math.min(isPulse ? 7 * k : 4 * k, Math.max(2 * k, maxClear));
          const peakDens = (isPulse ? 0.34 : 0.20) * alphaMask;

          const xMin = Math.max(cl.margin, actor.cx - rOuter);
          const xMax = Math.min(g.width - cl.margin, actor.cx + rOuter);
          const yMin = Math.max(cl.margin, actor.cy - rOuter);
          const yMax = Math.min(g.height - cl.margin, actor.cy + rOuter);
          const span = Math.max(1, rOuter - rInner);
          for (let py = yMin; py <= yMax; py += k) {
            const gy = Math.floor(py / k);
            const ady = Math.abs(py - actor.cy);
            for (let px = xMin; px <= xMax; px += k) {
              const md = Math.abs(px - actor.cx) + ady;
              if (md < rInner || md > rOuter) continue;
              const fall = 1 - (md - rInner) / span;
              if (bayer8Bit(Math.floor(px / k), gy, peakDens * fall)) {
                draw.px(px, py, k, PALETTE.ARTERIAL);
              }
            }
          }
          if (isPulse) {
            const rx = Math.min(actor.halfW + Math.min(pad, cl.availL, cl.availR), g.width >> 1);
            const ry = Math.min(actor.halfH + Math.min(pad, cl.availT, cl.availB), g.height >> 1);
            drawSteppedDiamondRim(draw, actor.cx, actor.cy, rx, ry, k, PALETTE.STARK, k, alphaMask);
          }
        }

        // Centerpiece Alchemical Fang & Vial Drop Sigil
        drawVenomVialAndFangs(draw, actor, g, t, k, alphaMask);
      }

      // Mode B: Venomous crimson lash toward target when bleed or distinct target present
      if (target) {
        const originPt = (actor && hasDistinctTarget)
          ? { x: actor.cx, y: actor.cy }
          : { x: g.cx, y: g.cy };
        drawVenomBleedLash(draw, originPt, target, g, t, k, alphaMask);
      }
    };

    // ==========================================================================
    // 2. OMEN — Neutral Monochrome Occult Prism & Astrolabe Shimmer
    // STRICTLY 0% CRIMSON · ZERO #555555 · ZERO READ OF payload.scan / allLive!
    // ==========================================================================
    function drawOmenPrism(draw, anchor, g, t, k, alphaMask, isChime) {
      const fr = anchor.frameRect;
      const acx = anchor.cx;
      const prismCy = fr.y + Math.round(fr.h * 0.34);
      const rx = Math.max(5 * k, Math.round(fr.w * 0.20));
      const ry = Math.max(7 * k, Math.round(fr.h * 0.25));

      // Pass 1: #000000 knockout diamond silhouette
      for (let dy = -ry - k; dy <= ry + k; dy += k) {
        const span = Math.round((rx + k) * (1 - Math.abs(dy) / (ry + k + 0.001)));
        if (span >= 0) {
          stampBlock(draw, acx - span, prismCy + dy, span * 2 + k, k, PALETTE.ABYSS, k, alphaMask);
        }
      }

      // Pass 2: Bayer-8x8 faceted monochrome interior (left #666666, right #FFFFFF)
      for (let dy = -ry + k; dy <= ry - k; dy += k) {
        const span = Math.round((rx - k) * (1 - Math.abs(dy) / (ry + 0.001)));
        const gy = Math.floor((prismCy + dy) / k);
        for (let dx = -span; dx <= span; dx += k) {
          const px = acx + dx;
          const py = prismCy + dy;
          const gx = Math.floor(px / k);
          const isLeft = dx < 0;
          const dens = (isLeft ? 0.40 : (isChime ? 0.42 : 0.26)) * alphaMask;
          if (bayer8Bit(gx, gy, dens)) {
            draw.px(px, py, k, isLeft ? PALETTE.ASH_MID : PALETTE.STARK);
          }
        }
      }

      // Pass 3: Double-faceted occult prism (outer #FFFFFF shell + 1k #000000 groove + 0.55x inner #FFFFFF diamond)
      drawSteppedDiamondRim(draw, acx, prismCy, rx, ry, k, PALETTE.STARK, k, alphaMask);
      const inRx = Math.max(2 * k, Math.round(rx * 0.55));
      const inRy = Math.max(3 * k, Math.round(ry * 0.55));
      drawSteppedDiamondRim(draw, acx, prismCy, inRx, inRy, k, PALETTE.STARK, k, alphaMask);
      stampBlock(draw, acx, prismCy - ry + k, k, Math.max(k, 2 * ry - k), PALETTE.STARK, k, alphaMask);
      stampBlock(draw, acx - rx + k, prismCy, Math.max(k, 2 * rx - k), k, PALETTE.ASH_LIGHT, k, alphaMask);

      // Act 2-3: 4 exact 1:1 diagonal refraction rays active across t=0.44..0.82 (covers t=0.55 showcase!)
      if (t >= 0.44) {
        const rayLen = (isChime ? 8 : 5) * k;
        const shX = Math.round(rx * 0.55);
        const shY = Math.round(ry * 0.45);
        const dirs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
        const margin = Math.max(2, 2 * k);
        for (let i = 0; i < 4; i++) {
          const sx = acx + dirs[i][0] * shX;
          const sy = prismCy + dirs[i][1] * shY;
          const ex = clampInt(sx + dirs[i][0] * rayLen, margin + k, g.width - margin - k);
          const ey = clampInt(sy + dirs[i][1] * rayLen, margin + k, g.height - margin - k);
          drawKnockoutLine(draw, sx, sy, ex, ey, k, isChime ? PALETTE.STARK : PALETTE.ASH_LIGHT, k, 1, 0);
        }
      }
    }

    RITUAL_HANDLERS.OMEN = function (draw, g, seats, _payloadIgnored, tNorm, opts) {
      // STRICT SECRECY ALLOWLIST: NEVER inspect _payloadIgnored!
      const actor = seats.actorAnchor;
      if (!actor) return;

      const t = (opts && opts.reducedMotion) ? 0.62 : clamp(tNorm, 0, 1);
      if (t >= 0.97) return;

      const k = g.pixelScale;
      const fr = actor.frameRect;
      const su = seatUnit(actor, g);
      const pad = Math.max(3 * k, Math.round(su.minDim * 0.09));
      const cl = computeClearances(actor, g, 2 * k);
      const alphaMask = t > 0.82 ? (1 - phaseT(t, 0.82, 0.96)) : 1;
      if (alphaMask <= 0.001) return;

      const chime1 = (t >= 0.52 && t <= 0.60);
      const chime2 = (t >= 0.68 && t <= 0.76);
      const isChime = chime1 || chime2;

      // Act 1: 4 stepped astrolabe corner verniers + equinox axis hairlines (with #000000 knockout)
      const uIn = easeOutCubic(phaseT(t, 0.00, 0.18));
      const uContract = t > 0.82 ? phaseT(t, 0.82, 0.96) : 0;
      const vExtra = Math.round((1 - uIn) * 6 * k) - Math.round(uContract * pad);
      const vPad = Math.max(0, pad + vExtra);
      const vx0 = fr.x - Math.min(vPad, cl.availL);
      const vy0 = fr.y - Math.min(vPad, cl.availT);
      const vx1 = fr.x + fr.w + Math.min(vPad, cl.availR);
      const vy1 = fr.y + fr.h + Math.min(vPad, cl.availB);
      const arm = Math.max(4 * k, Math.round(fr.w * 0.22));

      draw.cornerBrackets(vx0, vy0, vx1 - vx0, vy1 - vy0, arm, k, PALETTE.ASH_LIGHT, true);
      // Inner 2k white corner pips
      const pip = 2 * k;
      stampBlock(draw, vx0 + k, vy0 + k, pip, pip, PALETTE.STARK, k, alphaMask);
      stampBlock(draw, vx1 - k - pip, vy0 + k, pip, pip, PALETTE.STARK, k, alphaMask);
      stampBlock(draw, vx0 + k, vy1 - k - pip, pip, pip, PALETTE.STARK, k, alphaMask);
      stampBlock(draw, vx1 - k - pip, vy1 - k - pip, pip, pip, PALETTE.STARK, k, alphaMask);

      // Equinox axis dotted cross-hair needles (with mandatory #000000 knockout)
      const needle = 4 * k;
      const nT = Math.min(needle, cl.availT);
      const nB = Math.min(needle, cl.availB);
      const nL = Math.min(needle, cl.availL);
      const nR = Math.min(needle, cl.availR);
      if (nT >= k) drawKnockoutLine(draw, actor.cx, fr.y - nT, actor.cx, fr.y, k, PALETTE.ASH_MID, k, 1, 2);
      if (nB >= k) drawKnockoutLine(draw, actor.cx, fr.y + fr.h, actor.cx, fr.y + fr.h + nB, k, PALETTE.ASH_MID, k, 1, 2);
      if (nL >= k) drawKnockoutLine(draw, fr.x - nL, actor.cy, fr.x, actor.cy, k, PALETTE.ASH_MID, k, 1, 2);
      if (nR >= k) drawKnockoutLine(draw, fr.x + fr.w, actor.cy, fr.x + fr.w + nR, actor.cy, k, PALETTE.ASH_MID, k, 1, 2);

      // Act 2–4: Dual counter-rotating stepped octagonal astrolabe rings (8 fixed octant pips)
      if (t >= 0.14) {
        const uRot = phaseT(t, 0.14, 0.82);
        const outerPad = Math.max(k, Math.round((pad + 3 * k) * (1 - uContract * 0.7)));
        const innerPad = Math.max(k, Math.round(pad * 0.5 * (1 - uContract * 0.6)));
        const octOut = clampedOctagonVertices(actor, outerPad, 0.28, g, 2 * k);
        const octIn = clampedOctagonVertices(actor, innerPad, 0.24, g, k);

        // Outer meridian ring (#888888 + #000000 knockout)
        drawPolylineSegment(draw, octOut.rightPath, 1, k, PALETTE.ASH_LIGHT, PALETTE.ABYSS, k, alphaMask, null);
        drawPolylineSegment(draw, octOut.leftPath, 1, k, PALETTE.ASH_LIGHT, PALETTE.ABYSS, k, alphaMask, null);

        // Inner astrolabe stepped ring (#FFFFFF 2-on/2-off + #000000 knockout)
        const inPts = octIn.rightPath.concat(octIn.leftPath.slice(0).reverse());
        for (let i = 0; i < inPts.length - 1; i++) {
          drawKnockoutLine(draw, inPts[i].x, inPts[i].y, inPts[i + 1].x, inPts[i + 1].y, k, PALETTE.STARK, k, 2, 2);
        }

        // Fixed 8 symmetric radial vernier bridge ticks + octant compass pips (architectural constant — NEVER leaks scan count!)
        const cwIdx = Math.floor(uRot * 8) & 7;
        const ccwIdx = (8 - cwIdx) & 7;
        for (let i = 0; i < 8; i++) {
          const ptOut = octOut.ring8[i];
          const ptIn = octIn.ring8[i];
          drawKnockoutLine(draw, ptIn.x, ptIn.y, ptOut.x, ptOut.y, k, PALETTE.ASH_LIGHT, k, 1, 0);
          const lit = isChime || i === cwIdx || i === ccwIdx;
          const pCol = lit ? PALETTE.STARK : PALETTE.ASH_LIGHT;
          stampBlock(draw, ptOut.x - 2 * k, ptOut.y - 2 * k, 4 * k, 4 * k, PALETTE.ABYSS, k, alphaMask);
          stampBlock(draw, ptOut.x - k, ptOut.y - k, 2 * k, 2 * k, pCol, k, alphaMask);
        }
        // Clamped 3*k hollow #FFFFFF apex sighting finial (dock-safe via placeCrestAbove)
        const finR = 3 * k;
        const finPos = placeCrestAbove(actor, finR * 2 + 4 * k, finR * 2 + 4 * k, Math.max(2 * k, outerPad), g);
        drawSteppedDiamondRim(draw, finPos.x + finR + 2 * k, finPos.y + finR + 2 * k, finR, finR, k, PALETTE.STARK, k, alphaMask);
      }

      // Act 2: Bayer-8x8 vertical crystal scan shimmer curtain sweeping down & back up (0.18..0.60)
      if (t >= 0.18 && t <= 0.62) {
        const uSweep = phaseT(t, 0.18, 0.60);
        const pingPong = uSweep < 0.5 ? (uSweep * 2) : (2 - uSweep * 2);
        const bandH = Math.max(6 * k, Math.round(fr.h * 0.24));
        const bandY = fr.y + Math.round(pingPong * Math.max(0, fr.h - bandH));
        const centerY = bandY + (bandH >> 1);
        const bx0 = fr.x + k;
        const bx1 = fr.x + fr.w - k;
        const halfBand = Math.max(1, bandH * 0.5);

        for (let py = bandY; py < bandY + bandH; py += k) {
          const gy = Math.floor(py / k);
          const distNorm = Math.abs(py - centerY) / halfBand;
          const dens = 0.28 * (1 - distNorm) * alphaMask;
          const col = (py < centerY) ? PALETTE.STARK : PALETTE.ASH_LIGHT;
          for (let px = bx0; px < bx1; px += k) {
            if (bayer8Bit(Math.floor(px / k), gy, dens)) {
              draw.px(px, py, k, col);
            }
          }
        }
        // Crisp center scanline (#FFFFFF) + #000000 underside knockout
        stampBlock(draw, bx0, centerY + k, Math.max(1, bx1 - bx0), k, PALETTE.ABYSS, k, alphaMask);
        stampBlock(draw, bx0, centerY, Math.max(1, bx1 - bx0), k, PALETTE.STARK, k, alphaMask);
      }

      // Act 2-3: Subtle octagonal Bayer-8x8 monochrome shimmer halo (0.48..0.88, active at t=0.55)
      if (t >= 0.48 && t <= 0.88) {
        const haloDens = (isChime ? 0.24 : 0.14) * alphaMask;
        const haloCol = isChime ? PALETTE.ASH_LIGHT : PALETTE.ASH_MID;
        const rIn = Math.round(su.minDim * 0.5) + k;
        const maxC = Math.max(3 * k, Math.min(cl.availL, cl.availR, cl.availT, cl.availB));
        const rOut = rIn + Math.min(pad + 3 * k, maxC);
        const xMin = Math.max(cl.margin, actor.cx - rOut);
        const xMax = Math.min(g.width - cl.margin, actor.cx + rOut);
        const yMin = Math.max(cl.margin, actor.cy - rOut);
        const yMax = Math.min(g.height - cl.margin, actor.cy + rOut);
        for (let py = yMin; py <= yMax; py += k) {
          const gy = Math.floor(py / k);
          const ady = Math.abs(py - actor.cy);
          for (let px = xMin; px <= xMax; px += k) {
            const adx = Math.abs(px - actor.cx);
            const octDist = Math.max(adx, ady, Math.round((adx + ady) * 0.72));
            if (octDist < rIn || octDist > rOut) continue;
            if (bayer8Bit(Math.floor(px / k), gy, haloDens)) {
              draw.px(px, py, k, haloCol);
            }
          }
        }
      }

      // Centerpiece Occult Art Deco Prism Crest
      if (t >= 0.16) {
        drawOmenPrism(draw, actor, g, t, k, alphaMask, isChime);
      }
    };

    // ==========================================================================
    // 3. TRADE_EXCHANGE — Dual Synchronized Art Deco Courier Arcs
    // STRICTLY 0% CRIMSON · ZERO #555555 · ZERO READ OF payload.items / bluff!
    // ==========================================================================
    function evalQuadPoint(p0, ctrl, p1, s) {
      const inv = 1 - s;
      return {
        x: toInt(inv * inv * p0.x + 2 * inv * s * ctrl.x + s * s * p1.x),
        y: toInt(inv * inv * p0.y + 2 * inv * s * ctrl.y + s * s * p1.y)
      };
    }

    function sampleArcWaypoints(p0, ctrl, p1, steps) {
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        pts.push(evalQuadPoint(p0, ctrl, p1, i / steps));
      }
      return pts;
    }

    function drawCourierPacket(draw, px, py, pktR, u, k, alphaMask) {
      if (alphaMask <= 0.001) return;
      // 1. #000000 Knockout Moat Diamond
      draw.diamond(px, py, pktR + 2 * u, pktR + 2 * u, PALETTE.ABYSS, true, 1);
      // 2. #FFFFFF Outer Bevel Diamond
      draw.diamond(px, py, pktR, pktR, PALETTE.STARK, true, 1);
      // 3. #000000 Sealed Envelope Interior
      const inR = Math.max(u, pktR - u);
      draw.diamond(px, py, inR, inR, PALETTE.ABYSS, true, 1);
      // 4. Crisp widened #FFFFFF Envelope Flap Chevron (V-fold)
      const vxL = px - Math.max(u, pktR - u);
      const vxR = px + Math.max(u, pktR - u);
      const flapY = py + Math.round(pktR * 0.28);
      draw.line(vxL, py, px, flapY, Math.max(u, k), PALETTE.STARK, 1, 0);
      draw.line(vxR, py, px, flapY, Math.max(u, k), PALETTE.STARK, 1, 0);
      // 5. Central wax-seal lozenge with 1*k #000000 contrast border
      stampBlock(draw, px - u - k, py - u - k, 2 * u + 2 * k, 2 * u + 2 * k, PALETTE.ABYSS, k, alphaMask);
      stampBlock(draw, px - u, py - u, 2 * u, 2 * u, PALETTE.STARK, k, alphaMask);
    }

    function drawCourierWake(draw, p0, ctrl, p1, sHead, pktR, u, k, alphaMask) {
      for (let j = 1; j <= 5; j++) {
        const sj = sHead - 0.035 * j;
        if (sj < 0) break;
        const pt = evalQuadPoint(p0, ctrl, p1, sj);
        const r = Math.max(u, pktR - j * u);
        const dens = (0.66 - 0.11 * j) * alphaMask;
        const col = j <= 2 ? PALETTE.STARK : PALETTE.ASH_LIGHT;
        for (let dy = -r; dy <= r; dy += k) {
          const span = r - Math.abs(dy);
          const gy = Math.floor((pt.y + dy) / k);
          for (let dx = -span; dx <= span; dx += k) {
            if (bayer8Bit(Math.floor((pt.x + dx) / k), gy, dens)) {
              draw.px(pt.x + dx, pt.y + dy, k, col);
            }
          }
        }
      }
    }

    function drawExchangeFulcrum(draw, mx, my, pktR, u, k, alphaMask) {
      if (alphaMask <= 0.001) return;
      const r = snapOdd(pktR + 3 * u);
      // Knockout moat + hollow #FFFFFF diamond
      draw.diamond(mx, my, r + 2 * u, r + 2 * u, PALETTE.ABYSS, true, 1);
      drawSteppedDiamondRim(draw, mx, my, r, r, u, PALETTE.STARK, k, alphaMask);
      // Opposing horizontal exchange arrows (<- / ->) inside fulcrum
      const arrHalf = Math.max(3 * u, Math.round(r * 0.52));
      draw.hline(mx - arrHalf, mx + arrHalf, my - u, u, PALETTE.STARK, 1, 0);
      draw.hline(mx - arrHalf, mx + arrHalf, my + u, u, PALETTE.STARK, 1, 0);
      // Right arrowhead on upper rail
      draw.px(mx + arrHalf - u, my - 2 * u, u, PALETTE.STARK);
      // Left arrowhead on lower rail
      draw.px(mx - arrHalf + u, my + 2 * u, u, PALETTE.STARK);
      // 4 cardinal 2u diamond pips
      const pOff = r + u;
      stampBlock(draw, mx - u, my - pOff - u, 2 * u, 2 * u, PALETTE.STARK, k, alphaMask);
      stampBlock(draw, mx - u, my + pOff - u, 2 * u, 2 * u, PALETTE.STARK, k, alphaMask);
      stampBlock(draw, mx - pOff - u, my - u, 2 * u, 2 * u, PALETTE.STARK, k, alphaMask);
      stampBlock(draw, mx + pOff - u, my - u, 2 * u, 2 * u, PALETTE.STARK, k, alphaMask);
    }

    function drawReceiptSeal(draw, anchor, g, t, u, k, alphaMask) {
      const su = seatUnit(anchor, g);
      const box = clampedFrameBox(anchor, su.rimPad, g);
      // Crisp 2u #FFFFFF perimeter flash on receipt lock (0.62..0.69)
      if (t >= 0.62 && t <= 0.70) {
        draw.frame(box.x0 - k, box.y0 - k, box.w + 2 * k, box.h + 2 * k, 2 * u + 2 * k, PALETTE.ABYSS, 1, 0);
        draw.frame(box.x0, box.y0, box.w, box.h, 2 * u, PALETTE.STARK, 1, 0);
      }
      // Expanding clamped Bayer-8x8 monochrome halo (0.62..0.86)
      const uH = phaseT(t, 0.62, 0.84);
      const haloPad = su.rimPad + Math.round(uH * 5 * u);
      const hBox = clampedFrameBox(anchor, haloPad, g);
      const dens = lerp(0.48, 0.14, uH) * alphaMask;
      const fr = anchor.frameRect;
      for (let py = hBox.y0; py <= hBox.y1; py += k) {
        const gy = Math.floor(py / k);
        for (let px = hBox.x0; px <= hBox.x1; px += k) {
          if (px >= fr.x && px < fr.x + fr.w && py >= fr.y && py < fr.y + fr.h) continue;
          if (bayer8Bit(Math.floor(px / k), gy, dens)) {
            draw.px(px, py, k, uH < 0.5 ? PALETTE.STARK : PALETTE.ASH_LIGHT);
          }
        }
      }
    }

    RITUAL_HANDLERS.TRADE_EXCHANGE = function (draw, g, seats, _payloadIgnored, tNorm, opts) {
      // STRICT SECRECY ALLOWLIST: NEVER inspect _payloadIgnored (zero items/bluff leak)!
      const A = seats.actorAnchor;
      const B = seats.targetAnchor;
      if (!A || !B) return;

      const t = (opts && opts.reducedMotion) ? 0.50 : clamp(tNorm, 0, 1);
      if (t >= 0.97) return;

      const k = g.pixelScale;
      const suA = seatUnit(A, g);
      const suB = seatUnit(B, g);
      const u = Math.max(1, Math.min(suA.u, suB.u));
      const alphaMask = t > 0.82 ? (1 - phaseT(t, 0.82, 0.96)) : 1;
      if (alphaMask <= 0.001) return;

      // Degenerate self-trade guard
      if (String(A.id) === String(B.id)) {
        drawExchangeFulcrum(draw, A.cx, A.cy, snapOdd(6 * u), u, k, alphaMask);
        return;
      }

      const margin = Math.max(2, 2 * k);
      const boxA = clampedFrameBox(A, suA.rimPad, g);
      const boxB = clampedFrameBox(B, suB.rimPad, g);
      const armA = Math.max(4 * k, Math.round(A.frameRect.w * 0.24));
      const armB = Math.max(4 * k, Math.round(B.frameRect.w * 0.24));

      // Stage I–IV: Synchronized stepped ziggurat corner brackets on both seats
      const bracketCol = t > 0.88 ? PALETTE.ASH_DARK : (t > 0.82 ? PALETTE.ASH_LIGHT : PALETTE.STARK);
      draw.cornerBrackets(boxA.x0, boxA.y0, boxA.w, boxA.h, armA, Math.max(k, u), bracketCol, true);
      draw.cornerBrackets(boxB.x0, boxB.y0, boxB.w, boxB.h, armB, Math.max(k, u), bracketCol, true);

      // Compute exact frameRect exit/entry ports & viewport-clamped dual courier arcs
      const portA = rayToFrameEdge(B.cx, B.cy, A, suA.rimPad);
      const portB = rayToFrameEdge(A.cx, A.cy, B, suB.rimPad);
      const dx = portB.x - portA.x;
      const dy = portB.y - portA.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const midX = toInt((portA.x + portB.x) * 0.5);
      const midY = toInt((portA.y + portB.y) * 0.5);

      const pktR = snapOdd(clampInt(Math.round(Math.min(A.frameRect.w, B.frameRect.w) * 0.16), Math.max(5 * k, 5 * u), Math.max(11 * k, 11 * u)));
      const bow = clampInt(Math.round(dist * 0.21), 14 * u, Math.round(Math.min(g.width, g.height) * 0.17));
      const padC = margin + pktR + 2 * u;
      const c1 = {
        x: clampInt(midX + nx * bow, padC, Math.max(padC, g.width - padC)),
        y: clampInt(midY + ny * bow, padC, Math.max(padC, g.height - padC))
      };
      const c2 = {
        x: clampInt(midX - nx * bow, padC, Math.max(padC, g.width - padC)),
        y: clampInt(midY - ny * bow, padC, Math.max(padC, g.height - padC))
      };

      const segCount = clampInt(Math.round(dist / (3 * u)), 18, 44);
      const arcAB = sampleArcWaypoints(portA, c1, portB, segCount);
      const arcBA = sampleArcWaypoints(portB, c2, portA, segCount);

      // Helper: stamp crisp directional chevron along an arc at normalized frac
      const drawArcChevron = function (p0, ctrl, p1, frac, col) {
        const pt = evalQuadPoint(p0, ctrl, p1, frac);
        const ptPrev = evalQuadPoint(p0, ctrl, p1, Math.max(0, frac - 0.04));
        const cdx = pt.x - ptPrev.x;
        const cdy = pt.y - ptPrev.y;
        const clen = Math.hypot(cdx, cdy) || 1;
        const ux = cdx / clen;
        const uy = cdy / clen;
        const pxn = -uy;
        const pyn = ux;
        const armL = Math.max(4 * k, 4 * u);
        const lx = clampInt(pt.x - ux * armL + pxn * armL, margin + k, g.width - margin - k);
        const ly = clampInt(pt.y - uy * armL + pyn * armL, margin + k, g.height - margin - k);
        const rx = clampInt(pt.x - ux * armL - pxn * armL, margin + k, g.width - margin - k);
        const ry = clampInt(pt.y - uy * armL - pyn * armL, margin + k, g.height - margin - k);
        drawKnockoutLine(draw, lx, ly, pt.x, pt.y, Math.max(k, u), col, k, 1, 0);
        drawKnockoutLine(draw, rx, ry, pt.x, pt.y, Math.max(k, u), col, k, 1, 0);
      };

      // Stage I (0.00..0.18): Continuous alternating bead guide tracks (zero stipple-restart clumping!)
      const guideProg = t < 0.18 ? easeOutCubic(phaseT(t, 0.00, 0.18)) : 1;
      const guideCol = t > 0.85 ? PALETTE.ASH_DARK : PALETTE.ASH_LIGHT;
      const guideSteps = Math.max(2, Math.round(segCount * 0.5 * guideProg));
      const limitSegs = t < 0.18 ? guideSteps : segCount;
      for (let i = 0; i < limitSegs; i += 2) {
        drawKnockoutLine(draw, arcAB[i].x, arcAB[i].y, arcAB[i + 1].x, arcAB[i + 1].y, Math.max(k, u), guideCol, k, 1, 0);
        drawKnockoutLine(draw, arcBA[i].x, arcBA[i].y, arcBA[i + 1].x, arcBA[i + 1].y, Math.max(k, u), guideCol, k, 1, 0);
      }

      // Stage II (0.18..0.68): Thick 2*k synchronized stepped rails + mid-flight packets at t=0.55 + bidirectional chevrons
      if (t >= 0.18 && t <= 0.84) {
        const s = t <= 0.68 ? smoothstep(0.18, 0.68, t) : 1;
        const railCol = t <= 0.72 ? PALETTE.STARK : PALETTE.ASH_LIGHT;
        const railThick = Math.max(2 * k, u + k);
        drawPolylineSegment(draw, arcAB, s, railThick, railCol, PALETTE.ABYSS, k, alphaMask, null);
        drawPolylineSegment(draw, arcBA, s, railThick, railCol, PALETTE.ABYSS, k, alphaMask, null);

        // Bidirectional chevrons at 33% & 67% along both arcs
        if (s >= 0.35 && alphaMask > 0.40) {
          drawArcChevron(portA, c1, portB, 0.33, railCol);
          drawArcChevron(portB, c2, portA, 0.33, railCol);
        }
        if (s >= 0.68 && alphaMask > 0.40) {
          drawArcChevron(portA, c1, portB, 0.67, railCol);
          drawArcChevron(portB, c2, portA, 0.67, railCol);
        }

        if (t <= 0.70) {
          drawCourierWake(draw, portA, c1, portB, s, pktR, u, k, alphaMask);
          drawCourierWake(draw, portB, c2, portA, s, pktR, u, k, alphaMask);
          const pt1 = evalQuadPoint(portA, c1, portB, s);
          const pt2 = evalQuadPoint(portB, c2, portA, s);
          drawCourierPacket(draw, pt1.x, pt1.y, pktR, u, k, alphaMask);
          drawCourierPacket(draw, pt2.x, pt2.y, pktR, u, k, alphaMask);
        }
      }

      // Midpoint Exchange Knot Fulcrum (full 1.0 across 0.36..0.60, fading 0.60..0.72)
      if (t >= 0.32 && t <= 0.72) {
        const fAlpha = t < 0.36 ? phaseT(t, 0.32, 0.36) : (t <= 0.60 ? 1 : (1 - phaseT(t, 0.60, 0.72)));
        drawExchangeFulcrum(draw, midX, midY, pktR, u, k, clamp(fAlpha, 0, 1) * alphaMask);
      }

      // Stage III (0.66..0.88): Synchronized Stepped Receipt Seal on both A and B
      if (t >= 0.66) {
        drawReceiptSeal(draw, A, g, t, u, k, alphaMask);
        drawReceiptSeal(draw, B, g, t, u, k, alphaMask);
      }
    };
  })();

  // =========================================================================
  // 05_rituals_d.js — Track 3 Layer 5B Rituals Group D (Wave 7 Deep Polish):
  //                   CONVERT, SOUL_CLAIMED, WINNER_JUDGMENT
  // =========================================================================
  (function () {
    'use strict';

    // Rational integer slopes for crisp 1-bit Art Deco sunbursts (0% AA)
    var SUNBURST_SLOPES_13 = [
      [0, -1], [1, -4], [-1, -4], [1, -3], [-1, -3],
      [1, -2], [-1, -2], [1, -1], [-1, -1],
      [2, -1], [-2, -1], [1, 0], [-1, 0]
    ];

    var RADIAL_SLOPES_12 = [
      [0, -1], [1, -2], [1, -1], [2, -1],
      [1, 0], [2, 1], [1, 1], [1, 2],
      [0, 1], [-1, 2], [-1, 1], [-2, 1]
    ];

    function easeOutQuad(x) {
      var t = clamp(x, 0, 1);
      return 1 - (1 - t) * (1 - t);
    }

    function easeOutCubic(x) {
      var t = clamp(x, 0, 1);
      var inv = 1 - t;
      return 1 - inv * inv * inv;
    }

    function easeInOutCubic(x) {
      var t = clamp(x, 0, 1);
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function inOctagon(dx, dy, rx, ry, ch) {
      var adx = Math.abs(dx);
      var ady = Math.abs(dy);
      return adx <= rx && ady <= ry && (adx + ady) <= (rx + ry - ch);
    }

    function clampRayEndpoint(ox, oy, dx, dy, maxLen, margin, W, H) {
      var mag = Math.hypot(dx, dy) || 1;
      var ux = dx / mag;
      var uy = dy / mag;
      var lim = maxLen;
      if (ux > 1e-6) lim = Math.min(lim, (W - margin - ox) / ux);
      else if (ux < -1e-6) lim = Math.min(lim, (margin - ox) / ux);
      if (uy > 1e-6) lim = Math.min(lim, (H - margin - oy) / uy);
      else if (uy < -1e-6) lim = Math.min(lim, (margin - oy) / uy);
      lim = Math.max(0, lim);
      return { x: toInt(ox + ux * lim), y: toInt(oy + uy * lim), ux: ux, uy: uy, len: lim };
    }

    function dissolvePass(px, py, cell, keepRatio) {
      if (keepRatio >= 1) return true;
      if (keepRatio <= 0) return false;
      return bayer8Bit(Math.floor(px / cell), Math.floor(py / cell), keepRatio) === 1;
    }

    /* ======================================================================
     * 1. CONVERT — Stepped Art Deco Polarity-Inversion Sigil (Saint <-> Sinner)
     *    STRICT: 0% CRIMSON (#C8102E FORBIDDEN)
     * ====================================================================== */
    function drawSplitMedallion(draw, cx, cy, rx, ry, chX, u, saintIsLeft, edgeCol, keepRatio) {
      var step = Math.max(1, u);
      var pad = step * 2;
      var outerCh = chX + step;
      for (var dy = -ry - pad; dy <= ry + pad; dy += step) {
        for (var dx = -rx - pad; dx <= rx + pad; dx += step) {
          var px = cx + dx;
          var py = cy + dy;
          if (keepRatio < 1 && !dissolvePass(px, py, step, keepRatio)) continue;

          if (!inOctagon(dx, dy, rx + pad, ry + pad, outerCh)) continue;

          // Outer #000000 knockout moat
          if (!inOctagon(dx, dy, rx + step, ry + step, chX)) {
            draw.rect(px, py, step, step, PALETTE.ABYSS);
            continue;
          }

          // 1u Art Deco chamfered outer rim
          if (!inOctagon(dx, dy, rx, ry, chX)) {
            var onDiag = (Math.abs(dx) + Math.abs(dy)) > (rx + ry - chX - step);
            draw.rect(px, py, step, step, onDiag ? edgeCol : PALETTE.STARK);
            continue;
          }

          // Vertical polarity spine at |dx| < step
          if (Math.abs(dx) < step) {
            var notch = (Math.abs(Math.floor(dy / step)) % 3) === 0;
            draw.rect(px, py, step, step, notch ? PALETTE.ABYSS : edgeCol);
            continue;
          }

          // Dual-tone hemispheres: Saint (#FFFFFF) vs Sinner (#000000)
          var isLeft = dx < 0;
          var isWhiteSide = isLeft ? saintIsLeft : !saintIsLeft;
          draw.rect(px, py, step, step, isWhiteSide ? PALETTE.STARK : PALETTE.ABYSS);
        }
      }

      // Embedded Saint star & Sinner hollow diamond micro-emblems when wide enough
      if (rx >= step * 5 && keepRatio >= 0.45) {
        var embOff = Math.max(step * 2, toInt(rx * 0.46));
        var embR = Math.max(step * 2, toInt(rx * 0.24));
        var whiteX = saintIsLeft ? (cx - embOff) : (cx + embOff);
        var darkX = saintIsLeft ? (cx + embOff) : (cx - embOff);

        // Saint side: #000000 4-point star diamond
        draw.steppedDiamond(whiteX, cy, embR, embR, PALETTE.ABYSS, true, step, false);
        draw.hline(whiteX - embR - step, whiteX + embR + step, cy, step, PALETTE.ABYSS);
        draw.vline(whiteX, cy - embR - step, cy + embR + step, step, PALETTE.ABYSS);

        // Sinner side: #FFFFFF hollow stepped diamond
        draw.steppedDiamond(darkX, cy, embR, embR, PALETTE.STARK, false, step, false);
        draw.px(darkX, cy, step, PALETTE.STARK);
      }
    }

    function drawConvertCorners(draw, box, arm, thick, swapped, edgeCol) {
      var cA = swapped ? PALETTE.ASH_MID : PALETTE.STARK;
      var cB = swapped ? PALETTE.STARK : PALETTE.ASH_MID;
      var x0 = box.x0, y0 = box.y0, x1 = box.x1 - 1, y1 = box.y1 - 1;
      var th = Math.max(1, thick);
      var ko = th;

      // Knockout backing
      draw.cornerBrackets(x0, y0, box.w, box.h, arm, th, PALETTE.ABYSS, ko);

      // TL (cA)
      draw.hline(x0, x0 + arm, y0, th, cA);
      draw.vline(x0, y0, y0 + arm, th, cA);
      // TR (cB)
      draw.hline(x1 - arm, x1, y0, th, cB);
      draw.vline(x1 - th + 1, y0, y0 + arm, th, cB);
      // BL (cB)
      draw.hline(x0, x0 + arm, y1 - th + 1, th, cB);
      draw.vline(x0, y1 - arm, y1, th, cB);
      // BR (cA)
      draw.hline(x1 - arm, x1, y1 - th + 1, th, cA);
      draw.vline(x1 - th + 1, y1 - arm, y1, th, cA);

      // Cardinal midpoint polarity ticks with mandatory #000000 knockout backing
      var mx = toInt((x0 + x1) * 0.5);
      var my = toInt((y0 + y1) * 0.5);
      draw.rect(mx - th * 2, y0 - th * 2, th * 4, th * 4, PALETTE.ABYSS);
      draw.rect(mx - th * 2, y1 - th, th * 4, th * 4, PALETTE.ABYSS);
      draw.rect(x0 - th * 2, my - th * 2, th * 4, th * 4, PALETTE.ABYSS);
      draw.rect(x1 - th, my - th * 2, th * 4, th * 4, PALETTE.ABYSS);

      draw.px(mx - th, y0 - th, th * 2, edgeCol);
      draw.px(mx - th, y1, th * 2, edgeCol);
      draw.px(x0 - th, my - th, th * 2, edgeCol);
      draw.px(x1, my - th, th * 2, edgeCol);
    }

    RITUAL_HANDLERS.CONVERT = function (draw, g, seats, payload, tNorm) {
      var T = seats.targetAnchor || seats.actorAnchor;
      if (!T) return;
      var A = (seats.actorAnchor && seats.actorAnchor.id !== T.id) ? seats.actorAnchor : null;
      var t = g.reducedMotion ? 0.58 : tNorm;
      if (t >= 1.0) return;

      var W = g.width, H = g.height;
      var k = g.pixelScale;
      var margin = Math.max(2, k);
      var su = seatUnit(T, g);
      var u = su.u;
      var rimPad = su.rimPad;
      var minDim = su.minDim;
      var box = clampedFrameBox(T, rimPad, g);

      // Hard 0% crimson lock for CONVERT (Rubric G2)
      var edgeCol = PALETTE.ASH_LIGHT;
      var keepRatio = t > 0.82 ? clamp(1 - (t - 0.82) / 0.18, 0, 1) : 1;
      if (keepRatio <= 0) return;

      // Origin tether (actor or Eye -> target frame edge)
      var ox = A ? A.cx : g.cx;
      var oy = A ? A.cy : g.cy;
      var edgePt = rayToFrameEdge(ox, oy, T, rimPad);
      if (t < 0.68) {
        var tetherProg = t < 0.20 ? easeOutQuad(t / 0.20) : 1;
        var tx = toInt(lerp(ox, edgePt.x, tetherProg));
        var ty = toInt(lerp(oy, edgePt.y, tetherProg));
        draw.steppedLine(ox, oy, tx, ty, u, PALETTE.ASH_LIGHT, 1, 2, u);
        if (t >= 0.20 && t <= 0.62) {
          var pulseP = phaseT(t, 0.20, 0.62);
          var ppx = toInt(lerp(ox, edgePt.x, pulseP));
          var ppy = toInt(lerp(oy, edgePt.y, pulseP));
          draw.steppedDiamond(ppx, ppy, Math.max(2, u * 2), Math.max(2, u * 2), PALETTE.STARK, true, u, u);
        }
      }

      // Stepped polarity-inversion curtain sweep with knockout-backed leading edge (0.20..0.64)
      if (t >= 0.20 && t <= 0.64) {
        var sweepP = smoothstep(0.20, 0.64, t);
        var sweepX = toInt(lerp(box.x0, box.x1, sweepP));
        var bandW = Math.max(4 * u, toInt(box.w * 0.16));
        for (var sy = box.y0; sy < box.y1; sy += u) {
          var zOff = ((Math.abs(sy - T.cy) / (3 * u)) | 0) * u;
          var fx = clampInt(sweepX + (zOff % (3 * u)), box.x0, box.x1 - u);
          // Knockout moat ahead of and behind leading stark bar (pops over white Saint plates)
          if (fx + 2 * u < box.x1) {
            draw.rect(fx + 2 * u, sy, Math.min(u, box.x1 - (fx + 2 * u)), u, PALETTE.ABYSS);
          }
          if (fx - 2 * u >= box.x0) {
            draw.rect(fx - 2 * u, sy, u, u, PALETTE.ABYSS);
          }
          // Leading stark bar
          draw.rect(fx, sy, Math.min(2 * u, box.x1 - fx), u, PALETTE.STARK);
          // Edge accent hairline
          if (fx - u >= box.x0) {
            draw.rect(fx - u, sy, u, u, edgeCol);
          }
          // Trailing Bayer-8x8 polarity shadow
          var trailStart = Math.max(box.x0, fx - bandW);
          for (var sx = trailStart; sx < fx - 2 * u; sx += u) {
            var distFrac = 1 - Math.abs(sx - fx) / (bandW || 1);
            if (bayer8Bit(Math.floor(sx / u), Math.floor(sy / u), distFrac * 0.78)) {
              var checker = ((Math.floor(sx / u) + Math.floor(sy / u)) & 1) === 0;
              draw.rect(sx, sy, u, u, checker ? PALETTE.ABYSS : PALETTE.STARK);
            }
          }
        }
      }

      // Opposing split-polarity perimeter arcs along top & bottom flanks (invert at t=0.495)
      if (t >= 0.18 && keepRatio >= 0.25) {
        var arcSpan = Math.max(6 * u, toInt(box.w * 0.34));
        var topCol = t < 0.495 ? PALETTE.STARK : PALETTE.ASH_LIGHT;
        var botCol = t < 0.495 ? PALETTE.ASH_LIGHT : PALETTE.STARK;
        var topY = Math.max(margin + u, box.y0 - 2 * u);
        var botY = Math.min(H - margin - 2 * u, box.y1 + u);
        draw.steppedLine(T.cx - arcSpan, topY, T.cx + arcSpan, topY, Math.max(1, u), topCol, 0, 0, u);
        draw.steppedLine(T.cx - arcSpan, botY, T.cx + arcSpan, botY, Math.max(1, u), botCol, 0, 0, u);
        // Opposing side-swap arrow tips (top points right, bottom points left)
        draw.steppedLine(T.cx + arcSpan - 2 * u, topY - 2 * u, T.cx + arcSpan, topY, u, topCol, 0, 0, u);
        draw.steppedLine(T.cx - arcSpan + 2 * u, botY + 2 * u, T.cx - arcSpan, botY, u, botCol, 0, 0, u);
      }

      // Stepped Octagonal Split Medallion with 180-deg foreshortening flip
      var baseMedR = snapOdd(clampInt(Math.round(minDim * 0.34), Math.max(7, 5 * u), Math.max(9, Math.floor(minDim * 0.42))));
      var scaleIn = t < 0.20 ? lerp(0.35, 1.0, easeOutCubic(t / 0.20)) : 1.0;
      var medR = snapOdd(Math.max(5, Math.round(baseMedR * scaleIn)));
      var baseCh = Math.max(2 * u, Math.round(medR * 0.36));

      var rx = medR;
      var ry = medR;
      var flipped = t >= 0.49;
      if (t >= 0.34 && t <= 0.64) {
        var flipP = easeInOutCubic((t - 0.34) / 0.30);
        var cosT = Math.cos(Math.PI * flipP);
        rx = Math.max(u, Math.round(medR * Math.abs(cosT)));
        flipped = cosT < 0;
      }
      var chX = Math.max(u, Math.round(baseCh * (rx / (medR || 1))));
      var isTargetRed = (payload.newTeam === 'RED' || payload.team === 'RED');
      var saintIsLeft = isTargetRed ? !flipped : flipped;

      drawSplitMedallion(draw, T.cx, T.cy, rx, ry, chX, u, saintIsLeft, edgeCol, keepRatio);

      // Edge-on apex obelisk flash + 8-ray rational sunburst (0.45..0.54)
      if (t >= 0.45 && t <= 0.54) {
        var apexI = 1 - Math.abs(t - 0.495) / 0.045;
        var spireH = Math.round(medR * (1.15 + 0.25 * apexI));
        draw.rect(T.cx - u * 2, T.cy - spireH - u, u * 4, (spireH + u) * 2, PALETTE.ABYSS);
        draw.rect(T.cx - u, T.cy - spireH, u * 2, spireH * 2, PALETTE.STARK);
        draw.vline(T.cx, T.cy - spireH, T.cy + spireH, u, edgeCol);

        var rayLen = Math.round(minDim * 0.48 * apexI);
        var apexDirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
        for (var ai = 0; ai < apexDirs.length; ai++) {
          var endP = clampRayEndpoint(T.cx, T.cy, apexDirs[ai][0], apexDirs[ai][1], rayLen, margin, W, H);
          draw.steppedLine(T.cx, T.cy, endP.x, endP.y, u, PALETTE.STARK, 0, 0, u);
        }
      }

      // Target perimeter framing & inverted double-border seal
      var arm = Math.max(4 * u, Math.round(minDim * 0.24));
      if (t < 0.64) {
        drawConvertCorners(draw, box, arm, Math.max(1, u), t >= 0.495, edgeCol);
      } else if (keepRatio > 0.15) {
        if (keepRatio >= 0.55) {
          draw.knockoutFrame(box.x0, box.y0, box.w, box.h, Math.max(1, u * 2), PALETTE.STARK, u);
          draw.frame(box.x0 + 3 * u, box.y0 + 3 * u, Math.max(4, box.w - 6 * u), Math.max(4, box.h - 6 * u), u, edgeCol);
        }
        drawConvertCorners(draw, box, arm, Math.max(1, u), true, edgeCol);
      }

      // Dock-safe polarity-flip crest above frameRect starting at t >= 0.50 (visible at t=0.55!)
      if (t >= 0.50 && keepRatio > 0.15) {
        var crestR = Math.max(3, 2 * u);
        var crestW = snapOdd(crestR * 6 + 6 * u);
        var crestH = snapOdd(crestR * 2 + 4 * u);
        var pos = placeCrestAbove(T, crestW + 2 * u, crestH + 2 * u, Math.max(4, rimPad + u), g);
        var cx0 = pos.x + u;
        var cy0 = pos.y + u;
        var ccx = cx0 + (crestW >> 1);
        var ccy = cy0 + (crestH >> 1);
        draw.rect(cx0 - u, cy0 - u, crestW + 2 * u, crestH + 2 * u, PALETTE.ABYSS);
        draw.frame(cx0, cy0, crestW, crestH, u, PALETTE.STARK);
        // Left hollow diamond -> arrow -> Right solid diamond (iconic side-shift glyph)
        draw.steppedDiamond(ccx - crestR * 2, ccy, crestR, crestR, PALETTE.ASH_LIGHT, false, u, false);
        draw.hline(ccx - u * 2, ccx + u * 2, ccy, u, edgeCol);
        draw.steppedDiamond(ccx + crestR * 2, ccy, crestR, crestR, PALETTE.STARK, true, u, false);
      }
    };

    /* ======================================================================
     * 2. SOUL_CLAIMED — Vertical Harvest Guillotine & Inward Obsidian Eclipse
     *    STRICT: ZERO shooter-to-target ballistic beam (divorced from SHOT_LIVE)
     * ====================================================================== */
    RITUAL_HANDLERS.SOUL_CLAIMED = function (draw, g, seats, payload, tNorm) {
      var T = seats.targetAnchor || seats.actorAnchor;
      if (!T) return;
      var t = g.reducedMotion ? 0.58 : tNorm;
      if (t >= 1.0) return;

      var W = g.width, H = g.height;
      var k = g.pixelScale;
      var margin = Math.max(2, k);
      var su = seatUnit(T, g);
      var u = su.u;
      var rimPad = su.rimPad;
      var minDim = su.minDim;
      var fr = T.frameRect;
      var box = clampedFrameBox(T, rimPad, g);

      var keepRatio = t > 0.82 ? clamp(1 - (t - 0.82) / 0.18, 0, 1) : 1;
      if (keepRatio <= 0) return;

      // Dock-safe overhead lintel Y (always strictly >= margin)
      var lintelH = Math.max(3, 3 * u);
      var lintelY = Math.max(margin, fr.y - Math.max(lintelH + 2 * u, Math.round(minDim * 0.18)));
      var pylonW = Math.max(3, 3 * u);
      var leftPylonX = box.x0;
      var rightPylonX = Math.max(box.x0 + pylonW + 2, box.x1 - pylonW);

      // Act 1..3: Twin fluted Art Deco guillotine pylons + overhead ziggurat lintel
      var riseP = t < 0.24 ? easeOutQuad(t / 0.24) : 1.0;
      var pylonTopY = toInt(lerp(box.y1, lintelY, riseP));
      var pylonH = Math.max(0, box.y1 - pylonTopY);

      if (pylonH > 0 && keepRatio >= 0.30) {
        draw.rect(leftPylonX - u, pylonTopY - u, pylonW + 2 * u, pylonH + 2 * u, PALETTE.ABYSS);
        draw.rect(leftPylonX, pylonTopY, u, pylonH, PALETTE.STARK);
        draw.rect(leftPylonX + u, pylonTopY, u, pylonH, PALETTE.ABYSS);
        draw.rect(leftPylonX + 2 * u, pylonTopY, Math.max(1, pylonW - 2 * u), pylonH, PALETTE.ASH_LIGHT);

        draw.rect(rightPylonX - u, pylonTopY - u, pylonW + 2 * u, pylonH + 2 * u, PALETTE.ABYSS);
        draw.rect(rightPylonX, pylonTopY, u, pylonH, PALETTE.ASH_LIGHT);
        draw.rect(rightPylonX + u, pylonTopY, u, pylonH, PALETTE.ABYSS);
        draw.rect(rightPylonX + 2 * u, pylonTopY, Math.max(1, pylonW - 2 * u), pylonH, PALETTE.STARK);
      }

      // Stepped ziggurat overhead lintel
      if (riseP > 0.45 && keepRatio >= 0.35) {
        var lintelSpan = Math.max(pylonW * 2, box.x1 - box.x0);
        draw.rect(box.x0 - u, lintelY - u, lintelSpan + 2 * u, lintelH + 2 * u, PALETTE.ABYSS);
        draw.rect(box.x0, lintelY, lintelSpan, lintelH, PALETTE.STARK);
        draw.hline(box.x0 + u, box.x1 - u - 1, lintelY + u, u, PALETTE.ABYSS);
        draw.steppedDiamond(T.cx, Math.max(margin + u, lintelY), Math.max(2, 2 * u), Math.max(2, 2 * u), PALETTE.ARTERIAL, true, u, u);
      }

      // Act 2 Impact Severance Flash (0.39..0.46)
      if (t >= 0.39 && t <= 0.46) {
        draw.steppedLine(fr.x + fr.w - u, fr.y + u, fr.x + u, fr.y + fr.h - u, Math.max(2, 2 * u), PALETTE.STARK, 0, 0, Math.max(2, 2 * u));
        var sparkLen = Math.max(6 * u, Math.round(minDim * 0.22));
        var mids = [
          [T.cx, fr.y, 0, -1],
          [T.cx, fr.y + fr.h, 0, 1],
          [fr.x, T.cy, -1, 0],
          [fr.x + fr.w, T.cy, 1, 0]
        ];
        for (var si = 0; si < mids.length; si++) {
          var m = mids[si];
          var spEnd = clampRayEndpoint(m[0], m[1], m[2], m[3], sparkLen, margin, W, H);
          draw.steppedLine(m[0], m[1], spEnd.x, spEnd.y, Math.max(1, u), PALETTE.ARTERIAL, 0, 0, u);
        }
      }

      // Act 3..4: Inward-Closing Obsidian Eclipse & Claimed Reliquary Seal (0.44..1.00)
      if (t >= 0.44) {
        var eclP = easeOutCubic(clamp((t - 0.44) / 0.16, 0, 1));
        var maxR = Math.min(
          Math.round(minDim * 0.46),
          Math.max(10, T.cx - margin - 2 * u),
          Math.max(10, W - margin - 2 * u - T.cx),
          Math.max(10, T.cy - margin - 2 * u),
          Math.max(10, H - margin - 2 * u - T.cy)
        );
        var R = Math.max(8, toInt(maxR * eclP));
        var ch = Math.max(2 * u, Math.round(R * 0.38));

        // Obsidian Bayer-8x8 shroud veiling the portrait into an eclipsed reliquary
        var step = Math.max(1, u);
        for (var edy = -R; edy <= R; edy += step) {
          for (var edx = -R; edx <= R; edx += step) {
            if (!inOctagon(edx, edy, R, R, ch)) continue;
            var px = T.cx + edx;
            var py = T.cy + edy;
            var rFrac = Math.hypot(edx, edy) / (R || 1);
            var shroudI = lerp(0.90, 0.62, rFrac) * keepRatio;
            if (bayer8Bit(Math.floor(px / step), Math.floor(py / step), shroudI)) {
              draw.rect(px, py, step, step, PALETTE.ABYSS);
            }
          }
        }

        // Double-stepped arterial crimson octagonal eclipse corona + 4 diagonal mortuary spikes + 4 cardinal cusp flares
        if (keepRatio >= 0.25) {
          draw.octagon(T.cx, T.cy, R + u, R + u, ch, PALETTE.ABYSS, false, Math.max(3, 3 * u), false);
          draw.octagon(T.cx, T.cy, R, R, ch, PALETTE.ARTERIAL, false, Math.max(2, 2 * u), u);
          if (R > 4 * u) {
            draw.octagon(T.cx, T.cy, R - 2 * u, R - 2 * u, Math.max(2, ch - u), PALETTE.ABYSS, false, u, false);
          }

          // 4 diagonal crimson mortuary spikes radiating from eclipse corners (clamped)
          var spikeLen = Math.max(4 * u, Math.round(minDim * 0.14));
          var diagDirs = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
          for (var di = 0; di < 4; di++) {
            var dStart = Math.round(R * 0.72);
            var sx0 = T.cx + diagDirs[di][0] * dStart;
            var sy0 = T.cy + diagDirs[di][1] * dStart;
            var dEnd = clampRayEndpoint(sx0, sy0, diagDirs[di][0], diagDirs[di][1], spikeLen, margin, W, H);
            draw.steppedLine(sx0, sy0, dEnd.x, dEnd.y, Math.max(1, u), PALETTE.ARTERIAL, 0, 0, u);
          }

          var cuspR = Math.max(2, 2 * u);
          draw.steppedDiamond(T.cx, T.cy - R, cuspR, cuspR, PALETTE.STARK, true, u, u);
          draw.steppedDiamond(T.cx, T.cy + R, cuspR, cuspR, PALETTE.STARK, true, u, u);
          draw.steppedDiamond(T.cx - R, T.cy, cuspR, cuspR, PALETTE.STARK, true, u, u);
          draw.steppedDiamond(T.cx + R, T.cy, cuspR, cuspR, PALETTE.STARK, true, u, u);
        }

        // Twin diagonal ironwork reliquary cross-seal bars
        if (eclP > 0.35 && keepRatio >= 0.20) {
          var inPad = Math.max(2, 2 * u);
          var xA = fr.x + inPad, yA = fr.y + inPad;
          var xB = fr.x + fr.w - inPad, yB = fr.y + fr.h - inPad;
          draw.steppedLine(xA, yA, xB, yB, Math.max(2, 2 * u), PALETTE.ARTERIAL, 0, 0, Math.max(2, 2 * u));
          draw.steppedLine(xB, yA, xA, yB, Math.max(2, 2 * u), PALETTE.ARTERIAL, 0, 0, Math.max(2, 2 * u));
          draw.steppedLine(xA, yA, xB, yB, u, PALETTE.STARK, 2, 2, false);
          draw.steppedLine(xB, yA, xA, yB, u, PALETTE.STARK, 2, 2, false);
        }

        // Central Stepped Diamond Blood-Seal with #000000 contrast ring separating crimson & stark inner diamond
        if (eclP > 0.50 && keepRatio >= 0.15) {
          var sealR = snapOdd(Math.max(5 * u, Math.round(minDim * 0.16)));
          draw.steppedDiamond(T.cx, T.cy, sealR, sealR, PALETTE.ARTERIAL, true, u, Math.max(2, 2 * u));
          if (sealR > 3 * u) {
            draw.steppedDiamond(T.cx, T.cy, sealR - u, sealR - u, PALETTE.ABYSS, false, u, false);
          }
          draw.steppedDiamond(T.cx, T.cy, Math.max(2, sealR - 2 * u), Math.max(2, sealR - 2 * u), PALETTE.STARK, false, u, false);
          draw.px(T.cx - (u >> 1), T.cy - (u >> 1), u, PALETTE.STARK);
        }

        // Four stark corner burial clasps framing the claimed reliquary
        if (keepRatio >= 0.30) {
          draw.zigguratCorner(box.x0, box.y0, box.w, box.h, Math.max(1, u), PALETTE.STARK, u);
        }
      }

      // Act 1..3: Poised, Falling & Embedded Severed 30-deg Guillotine Blade (0.10..0.76 — visible at t=0.55!)
      if (t >= 0.10 && t <= 0.76 && keepRatio >= 0.25) {
        var dropP = t < 0.24 ? 0 : (t <= 0.44 ? Math.pow(clamp((t - 0.24) / 0.20, 0, 1), 3) : 1.0);
        var bladeX0 = leftPylonX + pylonW;
        var bladeX1 = Math.max(bladeX0 + 4, rightPylonX - 1);
        var bladeW = bladeX1 - bladeX0;
        var slopeDrop = Math.max(4 * u, Math.round(bladeW * 0.24));
        var startY = lintelY + lintelH + u;
        var endY = Math.max(startY, fr.y + fr.h - slopeDrop - u);
        var curY = toInt(lerp(startY, endY, dropP));

        // Vertical Bayer-8x8 arterial speed-wake during active fall (0.24..0.46)
        if (t >= 0.24 && t <= 0.46 && dropP > 0.05) {
          var wakeH = Math.max(0, curY - startY);
          if (wakeH > 0) {
            draw.ditherBand(bladeX0, startY, bladeW, wakeH, 0.12, 0.44, PALETTE.ARTERIAL, { cellSize: Math.max(1, u) });
          }
        }

        // Diagonal guillotine blade body (#000 knockout, #444 back, #C8102E arterial fuller, #FFF razor edge)
        var bladeThick = Math.max(4, 4 * u);
        for (var bx = bladeX0; bx <= bladeX1; bx += u) {
          var frac = (bx - bladeX0) / (bladeW || 1);
          var edgeY = toInt(curY + frac * slopeDrop);
          draw.rect(bx, edgeY - bladeThick - u, u, bladeThick + 2 * u, PALETTE.ABYSS);
          draw.rect(bx, edgeY - bladeThick, u, Math.max(1, bladeThick - 2 * u), PALETTE.ASH_DARK);
          draw.rect(bx, edgeY - 2 * u, u, u, PALETTE.ARTERIAL);
          draw.rect(bx, edgeY - u, u, u, PALETTE.STARK);
        }
      }
    };

    /* ======================================================================
     * 3. WINNER_JUDGMENT — Cathedral Art Deco Crown & Sunburst Coronation
     *    STRICT: 0% CRIMSON (#C8102E FORBIDDEN) & 0 INTERIOR FACE CROSSING!
     * ====================================================================== */
    function drawCathedralCrown(draw, x, y, w, h, u, keepRatio) {
      if (keepRatio <= 0.10) return;
      var cx = x + (w >> 1);
      var bandH = Math.max(3, 3 * u);
      var bandY = y + h - bandH;
      var midW = snapOdd(Math.max(5 * u, Math.round(w * 0.28)));
      var wingOff = Math.max(4 * u, Math.round(w * 0.32));
      var wingH = Math.max(4 * u, Math.round(h * 0.68));
      var wingTopY = bandY - wingH + bandH;

      // Full #000000 stepped knockout silhouette behind crown + outer ear-finials
      draw.rect(x - u, bandY - 2 * u, w + 2 * u, bandH + 3 * u, PALETTE.ABYSS);
      draw.rect(cx - (midW >> 1) - u, y - u, midW + 2 * u, h + 2 * u, PALETTE.ABYSS);
      draw.rect(cx - wingOff - 2 * u, wingTopY - u, 4 * u, bandY - wingTopY + bandH + u, PALETTE.ABYSS);
      draw.rect(cx + wingOff - 2 * u, wingTopY - u, 4 * u, bandY - wingTopY + bandH + u, PALETTE.ABYSS);

      // Base diadem band (#FFFFFF with #000000 recessed groove + #888888 tooth notches)
      draw.rect(x, bandY, w, bandH, PALETTE.STARK);
      if (bandH >= 3) {
        draw.hline(x + u, x + w - u - 1, bandY + u, Math.max(1, bandH - 2 * u), PALETTE.ABYSS);
        for (var nx = x + u; nx < x + w - u; nx += 2 * u) {
          draw.rect(nx, bandY + u, u, Math.max(1, bandH - 2 * u), PALETTE.ASH_LIGHT);
        }
      }

      // Twin stepped outer ear-finials at left/right ends of diadem band
      draw.rect(x, bandY - 2 * u, u, 2 * u, PALETTE.STARK);
      draw.rect(x + w - u, bandY - 2 * u, u, 2 * u, PALETTE.STARK);

      // Central 3-tier stepped cathedral obelisk spire
      var t1W = midW;
      var t2W = snapOdd(Math.max(3 * u, Math.round(midW * 0.62)));
      var t3W = snapOdd(Math.max(u, Math.round(midW * 0.30)));
      var spireH = Math.max(3, bandY - y);
      var h1 = Math.max(2, Math.round(spireH * 0.36));
      var h2 = Math.max(2, Math.round(spireH * 0.34));
      var h3 = Math.max(1, spireH - h1 - h2);

      draw.rect(cx - (t1W >> 1), bandY - h1, t1W, h1, PALETTE.STARK);
      draw.rect(cx - (t2W >> 1), bandY - h1 - h2, t2W, h2, PALETTE.STARK);
      draw.rect(cx - (t3W >> 1), y, t3W, h3, PALETTE.STARK);
      if (t2W >= 3 * u) {
        draw.vline(cx, y + h3, bandY - u, u, PALETTE.ABYSS);
      }
      // Crown apex hollow diamond jewel
      var jewelR = Math.max(2, 2 * u);
      draw.steppedDiamond(cx, y + jewelR, jewelR, jewelR, PALETTE.STARK, false, u, u);
      draw.px(cx, y + jewelR, u, PALETTE.ABYSS);

      // Twin flanking wing spires + knockout-backed stepped buttress ribs
      var wings = [cx - wingOff, cx + wingOff];
      for (var wi = 0; wi < 2; wi++) {
        var wx = wings[wi];
        draw.rect(wx - u, wingTopY, 2 * u, Math.max(2, bandY - wingTopY), PALETTE.STARK);
        draw.steppedDiamond(wx, wingTopY, Math.max(2, u + 1), Math.max(2, u + 1), PALETTE.STARK, true, u, u);
        var midButtX = toInt((wx + cx) * 0.5);
        var buttY = toInt(lerp(wingTopY, bandY, 0.55));
        draw.steppedLine(Math.min(wx, cx), buttY, Math.max(wx, cx), buttY, u, PALETTE.ASH_LIGHT, 0, 0, u);
        draw.steppedLine(midButtX, buttY, midButtX, bandY, u, PALETTE.ASH_LIGHT, 0, 0, u);
      }
    }

    RITUAL_HANDLERS.WINNER_JUDGMENT = function (draw, g, seats, payload, tNorm) {
      var W_ANC = seats.targetAnchor || seats.actorAnchor;
      if (!W_ANC) return;
      var t = g.reducedMotion ? 0.62 : tNorm;
      if (t >= 1.0) return;

      var W = g.width, H = g.height;
      var k = g.pixelScale;
      var margin = Math.max(2, k);
      var su = seatUnit(W_ANC, g);
      var u = su.u;
      var rimPad = su.rimPad;
      var minDim = su.minDim;
      var fr = W_ANC.frameRect;
      var box = clampedFrameBox(W_ANC, rimPad, g);

      var dissolve = t > 0.84 ? clamp((t - 0.84) / 0.16, 0, 1) : 0;
      var keepRatio = 1 - dissolve;
      if (keepRatio <= 0) return;

      // Exact perimeter landing point so Eye beam & sightline NEVER cross winner's portrait face!
      var beamEdge = rayToFrameEdge(g.cx, g.cy, W_ANC, rimPad);

      // Act 1..4: Eye Cathedral Halo (13 rational-slope rays at Eye center, all knockout-backed)
      var haloGrow = t < 0.20 ? easeOutCubic(t / 0.20) : 1.0;
      var eyeInnerR = Math.max(8, Math.round(g.eyeRadius * 0.68));
      var eyeOuterR = Math.round(g.eyeRadius * (0.72 + 0.56 * haloGrow * (1 - dissolve * 0.45)));
      if (keepRatio >= 0.20) {
        for (var hi = 0; hi < SUNBURST_SLOPES_13.length; hi++) {
          var sl = SUNBURST_SLOPES_13[hi];
          var smag = Math.hypot(sl[0], sl[1]) || 1;
          var sx0 = toInt(g.cx + (sl[0] / smag) * eyeInnerR);
          var sy0 = toInt(g.cy + (sl[1] / smag) * eyeInnerR);
          var rayEnd = clampRayEndpoint(g.cx, g.cy, sl[0], sl[1], eyeOuterR, margin, W, H);
          var isPrimary = (hi % 2) === 0;
          draw.steppedLine(
            sx0, sy0, rayEnd.x, rayEnd.y,
            isPrimary ? Math.max(1, u) : 1,
            isPrimary ? PALETTE.STARK : PALETTE.ASH_LIGHT,
            isPrimary ? 0 : 2,
            isPrimary ? 0 : 2,
            u
          );
        }
      }

      // Act 1 Alignment Sightline stopping cleanly at outer proscenium edge (0.00..0.28)
      if (t < 0.28) {
        var aimP = easeOutQuad(clamp(t / 0.20, 0, 1));
        var ax = toInt(lerp(g.cx, beamEdge.x, aimP));
        var ay = toInt(lerp(g.cy, beamEdge.y, aimP));
        draw.steppedLine(g.cx, g.cy, ax, ay, Math.max(1, u), PALETTE.STARK, 1, 2, u);
      }

      // Act 2..4: Sacred Volumetric Cathedral Sunburst Pillar from Eye -> Winner Proscenium Edge
      if (t >= 0.20) {
        var beamReveal = t < 0.44 ? easeOutCubic((t - 0.20) / 0.24) : 1.0;
        var w0 = Math.max(6 * u, Math.round(g.eyeRadius * 0.26));
        var w1 = Math.max(12 * u, Math.round(minDim * 0.96));
        draw.steppedBeam(g.cx, g.cy, beamEdge.x, beamEdge.y, w0, w1, PALETTE.STARK, {
          ditherScale: Math.max(1, u),
          peak: 0.58 * keepRatio,
          fluteRays: 3,
          tReveal: beamReveal,
          rimColor: keepRatio > 0.35 ? PALETTE.STARK : PALETTE.ASH_LIGHT,
          rimThick: Math.max(1, u),
          coreColor: PALETTE.STARK,
          coreWidth: keepRatio > 0.40 ? Math.max(1, u) : 0,
          knockout: true
        });
      }

      // Act 2..4: Face-Preserving Backlit 12-Ray Sunburst Fan starting OUTSIDE frameRect (0.36..1.00)
      if (t >= 0.36) {
        var fanP = easeOutQuad(clamp((t - 0.36) / 0.22, 0, 1)) * (1 - dissolve * 0.55);
        var rStart = Math.round(minDim * 0.66) + rimPad;
        var maxFan = Math.round(minDim * 0.98 * fanP);
        if (maxFan > rStart + 3 && keepRatio >= 0.15) {
          for (var ri = 0; ri < RADIAL_SLOPES_12.length; ri++) {
            var rsl = RADIAL_SLOPES_12[ri];
            var rEnd = clampRayEndpoint(W_ANC.cx, W_ANC.cy, rsl[0], rsl[1], maxFan, margin, W, H);
            if (rEnd.len <= rStart + 2) continue;
            var rx0 = toInt(W_ANC.cx + rEnd.ux * rStart);
            var ry0 = toInt(W_ANC.cy + rEnd.uy * rStart);
            var rPri = (ri % 2) === 0;
            draw.steppedLine(
              rx0, ry0, rEnd.x, rEnd.y,
              Math.max(1, u),
              rPri ? PALETTE.STARK : PALETTE.ASH_LIGHT,
              rPri ? 0 : 2,
              rPri ? 0 : 2,
              u
            );
            // Outward hollow diamond motes on primary diagonals
            if (rPri && (ri === 2 || ri === 6 || ri === 10 || ri === 0) && rEnd.len > rStart + 6 * u) {
              var moteT = clamp(0.45 + 0.40 * ((t - 0.36) / 0.64), 0.45, 0.90);
              var mx = toInt(lerp(rx0, rEnd.x, moteT));
              var my = toInt(lerp(ry0, rEnd.y, moteT));
              draw.steppedDiamond(mx, my, Math.max(2, u + 1), Math.max(2, u + 1), PALETTE.STARK, false, u, u);
            }
          }
        }
      }

      // Act 3..4: Outer Bayer-8x8 Radiance Collar (0 interior face pixels) + Double-Rail Proscenium + Crown
      if (t >= 0.38) {
        var proP = easeOutCubic(clamp((t - 0.38) / 0.18, 0, 1));
        var radRx = Math.min(Math.round(fr.w * 0.72), Math.max(8, W_ANC.cx - margin), Math.max(8, W - margin - W_ANC.cx));
        var radRy = Math.min(Math.round(fr.h * 0.72), Math.max(8, W_ANC.cy - margin), Math.max(8, H - margin - W_ANC.cy));
        draw.bayerRadial(W_ANC.cx, W_ANC.cy, radRx, radRy, PALETTE.STARK, {
          dotSize: Math.max(1, u),
          peak: 0.32 * proP * keepRatio,
          power: 1.5,
          innerR: 0.86
        });

        // Double-Rail Ziggurat Proscenium with clean #000000 moat channel
        if (keepRatio >= 0.25) {
          draw.knockoutFrame(box.x0, box.y0, box.w, box.h, Math.max(2, 2 * u), PALETTE.STARK, Math.max(1, u));
          draw.frame(box.x0 + 2 * u, box.y0 + 2 * u, Math.max(4, box.w - 4 * u), Math.max(4, box.h - 4 * u), u, PALETTE.ABYSS);
          draw.frame(box.x0 + 3 * u, box.y0 + 3 * u, Math.max(4, box.w - 6 * u), Math.max(4, box.h - 6 * u), u, PALETTE.STARK);
          draw.zigguratCorner(box.x0, box.y0, box.w, box.h, Math.max(1, u), PALETTE.STARK, u);
        }

        // Monumental Dock-Safe 3-Tier Stepped Art Deco Cathedral Crown
        var crownW = snapOdd(clampInt(Math.round(fr.w * 0.86), Math.max(15, 11 * u), Math.max(15, W - margin * 2 - 2 * u)));
        var crownH = Math.max(9, clampInt(Math.round(minDim * 0.34), 9 * u, Math.max(36, 16 * u)));
        var crownPos = placeCrestAbove(W_ANC, crownW + 2 * u, crownH + 2 * u, Math.max(3 * u, rimPad), g);
        var restY = crownPos.y + u;
        var dropY = toInt(lerp(Math.max(margin + u, restY - 5 * u), restY, proP));
        drawCathedralCrown(draw, crownPos.x + u, dropY, crownW, crownH, u, keepRatio);

        // 4 rising diamond coronation motes flanking the crown (clamped inside viewport)
        if (keepRatio >= 0.30) {
          var moteRise = toInt(phaseT(t, 0.38, 0.84) * 8 * u);
          var flanks = [
            [crownPos.x - 3 * u, dropY + crownH - moteRise],
            [crownPos.x + crownW + 5 * u, dropY + crownH - moteRise],
            [crownPos.x - 6 * u, dropY + (crownH >> 1) - (moteRise >> 1)],
            [crownPos.x + crownW + 8 * u, dropY + (crownH >> 1) - (moteRise >> 1)]
          ];
          for (var mi = 0; mi < flanks.length; mi++) {
            var fmx = flanks[mi][0];
            var fmy = flanks[mi][1];
            if (fmx >= margin + 2 * u && fmx <= W - margin - 2 * u && fmy >= margin + 2 * u && fmy <= H - margin - 2 * u) {
              draw.steppedDiamond(fmx, fmy, Math.max(2, u), Math.max(2, u), PALETTE.STARK, mi < 2, u, u);
            }
          }
        }
      }
    };
  })();

  // =========================================================================
  // 06_umd_footer.js — Canonical Ritual Validation, Layer 5B Dispatch &
  //                    Frozen UMD Public Export (window.OLMRitualOccultPack)
  // =========================================================================

  function canonicalizeRitualType(raw) {
    if (typeof raw !== 'string') return '';
    return raw.trim().toUpperCase();
  }

  function assertSupportedRitual(raw) {
    var canon = canonicalizeRitualType(raw);
    if (Object.prototype.hasOwnProperty.call(BANNED_RITES, canon) && BANNED_RITES[canon]) {
      throw new RangeError('[OLMRitualOccultPack] Anonymous Rite rituals are strictly forbidden: ' + canon);
    }
    if (!Object.prototype.hasOwnProperty.call(SUPPORTED_SET, canon) || !SUPPORTED_SET[canon]) {
      throw new RangeError('[OLMRitualOccultPack] Unsupported ritual type: ' + String(raw));
    }
    return canon;
  }

  function supports(ritualType) {
    var canon = canonicalizeRitualType(ritualType);
    return Boolean(
      Object.prototype.hasOwnProperty.call(SUPPORTED_SET, canon) &&
      SUPPORTED_SET[canon] &&
      !(Object.prototype.hasOwnProperty.call(BANNED_RITES, canon) && BANNED_RITES[canon])
    );
  }

  function render(ritualType, ctx, geom, anchorsById, payload, tNorm, opts) {
    // Fail-closed validation BEFORE touching ctx (throws RangeError on all 6 Rites & unknown)
    var canon = assertSupportedRitual(ritualType);
    if (!ctx || typeof ctx.fillRect !== 'function') {
      throw new TypeError('[OLMRitualOccultPack] render requires a valid Canvas2D ctx with fillRect');
    }

    var o = (opts && typeof opts === 'object') ? opts : {};
    var p = (payload && typeof payload === 'object') ? payload : {};
    var t = clamp(Number.isFinite(tNorm) ? tNorm : 0.5, 0, 1);
    var g = normalizeGeom(geom, ctx, o);
    var seats = resolvePayloadSeats(canon, p, anchorsById, g, o);
    var allowCrimson = Boolean(
      Object.prototype.hasOwnProperty.call(CRIMSON_ALLOWED, canon) && CRIMSON_ALLOWED[canon]
    );
    var draw = createPlotter(ctx, g.width, g.height, allowCrimson);
    var handler = RITUAL_HANDLERS[canon];
    if (typeof handler !== 'function') {
      throw new RangeError('[OLMRitualOccultPack] Ritual handler not registered: ' + canon);
    }

    var canSave = typeof ctx.save === 'function' && typeof ctx.restore === 'function';
    if (canSave) ctx.save();
    try {
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;
      handler(draw, g, seats, p, t, o);
    } finally {
      if (canSave) ctx.restore();
    }

    return {
      ritualType: canon,
      actorAnchor: seats.actorAnchor,
      targetAnchor: seats.targetAnchor,
      bounds: draw.getBounds(),
      crimsonUsed: draw.getCrimsonUsed()
    };
  }

  return Object.freeze({
    VERSION: VERSION,
    SUPPORTED_RITUALS: SUPPORTED_RITUALS,
    supports: supports,
    getEyeMod: getEyeMod,
    render: render
  });
});
