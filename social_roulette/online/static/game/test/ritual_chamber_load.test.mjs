/**
 * One Last Mercy — Track 2 Deliverable Unit & Contract Test Suite
 * File: deliverables/ritual_chamber_load.test.mjs
 *
 * Deterministic Node test suite (`node:test` + `node:assert/strict`) loading
 * `./ritual_chamber_load.js` via `createRequire(import.meta.url)` so it runs
 * cleanly from any working directory (`node --test deliverables/ritual_chamber_load.test.mjs`).
 *
 * Covers:
 *   - Frozen UMD exports & constants (VERSION, DURATION_MS, MIN_HOLD_MS, MAX_HOLD_MS)
 *   - Payload normalization ({live,total}, {live,blank}, {blank,total}, isReload) & immutability
 *   - Strict RangeError validation guards (negative, non-integer, NaN, overflow, total<=0)
 *   - Edge shell counts (2..12, live=0 with 0 crimson, blank=0, isReload)
 *   - getEyeMod purity, determinism, 7-key schema, monochrome guard, neutral re-open at t=1.0
 *   - Strict zero-hint cutoff at t >= 0.98 (0 fillRect calls + zeroHintsCleared===true)
 *   - reducedMotion: true instant decree at t=0.00/0.02 and 0 pixels at t>=0.96
 *   - All 6 canonical viewports (375x667..1920x1080) x shell counts 2..12 no-clip/no-overlap
 *   - Strict 1-bit Canvas2D spy audit (integer fillRect only, 0 AA/gradients/alpha<1, 6-color palette)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODULE_PATH = path.resolve(__dirname, '../js/ritual_chamber_load.js');
const ChamberLoad = require('../js/ritual_chamber_load.js');

/* ============================================================================
 * CANONICAL CONSTANTS, VIEWPORTS & SPY CANVAS2D HARNESS
 * ============================================================================ */

const ALLOWED_PALETTE = new Set([
  '#000000',
  '#FFFFFF',
  '#444444',
  '#666666',
  '#888888',
  '#C8102E',
]);

const FORBIDDEN_CTX_METHODS = [
  'stroke',
  'strokeRect',
  'arc',
  'ellipse',
  'lineTo',
  'bezierCurveTo',
  'quadraticCurveTo',
  'fillText',
  'strokeText',
  'createLinearGradient',
  'createRadialGradient',
];

const VIEWPORTS = [
  { name: 'compact-mobile',  width: 375,  height: 667,  isMobile: true,  pixelScale: 1, safeRect: { x: 6,  y: 46, w: 363,  h: 525 } },
  { name: 'standard-mobile', width: 390,  height: 844,  isMobile: true,  pixelScale: 1, safeRect: { x: 6,  y: 50, w: 378,  h: 684 } },
  { name: 'large-mobile',    width: 430,  height: 932,  isMobile: true,  pixelScale: 1, safeRect: { x: 6,  y: 50, w: 418,  h: 772 } },
  { name: 'tablet',          width: 768,  height: 1024, isMobile: false, pixelScale: 2, safeRect: { x: 12, y: 56, w: 744,  h: 846 } },
  { name: 'desktop-std',     width: 1280, height: 720,  isMobile: false, pixelScale: 2, safeRect: { x: 16, y: 58, w: 1248, h: 558 } },
  { name: 'desktop-wide',    width: 1920, height: 1080, isMobile: false, pixelScale: 3, safeRect: { x: 24, y: 66, w: 1872, h: 892 } },
];

function makeGeom(vp) {
  return {
    width: vp.width,
    height: vp.height,
    cx: Math.floor(vp.width / 2),
    cy: Math.floor(vp.height / 2),
    eyeRx: (vp.isMobile ? 44 : 60) * vp.pixelScale,
    eyeRy: (vp.isMobile ? 21 : 28) * vp.pixelScale,
    pixelScale: vp.pixelScale,
    isMobile: vp.isMobile,
    safeRect: { ...vp.safeRect },
  };
}

function normalizeHex(raw) {
  if (typeof raw !== 'string') return String(raw);
  const s = raw.trim().toUpperCase();
  if (/^#[0-9A-F]{3}$/.test(s)) {
    return '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  }
  return s;
}

function stripJsComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

function createSpyCtx(width = 1280, height = 720, safeRect = null) {
  let _fillStyle = '#000000';
  let _globalAlpha = 1;
  let _shadowBlur = 0;
  let _filter = 'none';
  let _imageSmoothingEnabled = false;
  const stack = [];

  const stats = {
    fillRectCalls: 0,
    crimsonCalls: 0,
    nonIntegerCalls: [],
    nonPositiveCalls: [],
    illegalColors: [],
    fractionalAlphaCalls: 0,
    forbiddenMethodCalls: [],
    viewportClipViolations: [],
    safeRectClipViolations: [],
    saveCount: 0,
    restoreCount: 0,
  };

  const ctx = {
    canvas: { width, height },
    get fillStyle() { return _fillStyle; },
    set fillStyle(v) { _fillStyle = v; },
    get globalAlpha() { return _globalAlpha; },
    set globalAlpha(v) {
      _globalAlpha = v;
      if (typeof v !== 'number' || v < 1) {
        stats.fractionalAlphaCalls++;
      }
    },
    get shadowBlur() { return _shadowBlur; },
    set shadowBlur(v) {
      _shadowBlur = v;
      if (Number(v) > 0) stats.forbiddenMethodCalls.push(`shadowBlur=${v}`);
    },
    get filter() { return _filter; },
    set filter(v) {
      _filter = v;
      if (v && v !== 'none') stats.forbiddenMethodCalls.push(`filter=${v}`);
    },
    get imageSmoothingEnabled() { return _imageSmoothingEnabled; },
    set imageSmoothingEnabled(v) { _imageSmoothingEnabled = Boolean(v); },
    save() {
      stats.saveCount++;
      stack.push({ _fillStyle, _globalAlpha, _shadowBlur, _filter, _imageSmoothingEnabled });
    },
    restore() {
      stats.restoreCount++;
      const top = stack.pop();
      if (top) {
        _fillStyle = top._fillStyle;
        _globalAlpha = top._globalAlpha;
        _shadowBlur = top._shadowBlur;
        _filter = top._filter;
        _imageSmoothingEnabled = top._imageSmoothingEnabled;
      }
    },
    fillRect(x, y, w, h) {
      stats.fillRectCalls++;
      if (_globalAlpha < 1) stats.fractionalAlphaCalls++;
      const norm = normalizeHex(_fillStyle);
      if (!ALLOWED_PALETTE.has(norm)) {
        stats.illegalColors.push(String(_fillStyle));
      }
      if (norm === '#C8102E') stats.crimsonCalls++;
      if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(w) || !Number.isInteger(h)) {
        stats.nonIntegerCalls.push({ x, y, w, h });
      }
      if (!(w > 0 && h > 0)) {
        stats.nonPositiveCalls.push({ x, y, w, h });
      }
      if (x < 0 || y < 0 || x + w > width || y + h > height) {
        stats.viewportClipViolations.push({ x, y, w, h, width, height });
      }
      if (safeRect) {
        if (x < safeRect.x || y < safeRect.y || x + w > safeRect.x + safeRect.w || y + h > safeRect.y + safeRect.h) {
          stats.safeRectClipViolations.push({ x, y, w, h, safeRect });
        }
      }
    },
  };

  for (const method of FORBIDDEN_CTX_METHODS) {
    ctx[method] = function () {
      stats.forbiddenMethodCalls.push(method);
    };
  }

  return { ctx, stats };
}

function rectsOverlap(a, b) {
  return !(
    a.x + a.w <= b.x ||
    b.x + b.w <= a.x ||
    a.y + a.h <= b.y ||
    b.y + b.h <= a.y
  );
}

function rectInside(inner, outer) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

/* ============================================================================
 * 1. UMD EXPORT, FROZEN CONSTANTS & STATIC PURITY (T01 - T04)
 * ============================================================================ */

test('T01: Exports frozen UMD contract constants and functions', () => {
  assert.equal(typeof ChamberLoad, 'object');
  assert.notEqual(ChamberLoad, null);
  assert.equal(ChamberLoad.VERSION, '1.0.0');
  assert.equal(ChamberLoad.DURATION_MS, 3600);
  assert.equal(ChamberLoad.MIN_HOLD_MS, 3200);
  assert.equal(ChamberLoad.MAX_HOLD_MS, 4000);
  assert.equal(typeof ChamberLoad.getEyeMod, 'function');
  assert.equal(typeof ChamberLoad.render, 'function');
});

test('T02: Exported API is frozen and duration satisfies MIN_HOLD_MS <= DURATION_MS <= MAX_HOLD_MS', () => {
  assert.equal(Object.isFrozen(ChamberLoad), true);
  assert.ok(ChamberLoad.MIN_HOLD_MS <= ChamberLoad.DURATION_MS);
  assert.ok(ChamberLoad.DURATION_MS <= ChamberLoad.MAX_HOLD_MS);
});

test('T03: Browser UMD global attaches window.OLMRitualChamberLoad without CommonJS', () => {
  const src = fs.readFileSync(MODULE_PATH, 'utf8');
  const sandbox = { window: {} };
  sandbox.globalThis = sandbox.window;
  vm.runInNewContext(src, sandbox, { filename: 'ritual_chamber_load.js' });
  const api = sandbox.window.OLMRitualChamberLoad;
  assert.equal(typeof api, 'object');
  assert.equal(api.VERSION, '1.0.0');
  assert.equal(api.DURATION_MS, 3600);
  assert.equal(typeof api.render, 'function');
  assert.equal(typeof api.getEyeMod, 'function');
});

test('T04: Source code obeys zero-dependency and 1-bit Canvas2D static purity rules', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const code = stripJsComments(raw);
  assert.equal(/\brequire\s*\(/.test(code), false, 'Zero runtime require() calls');
  assert.equal(/^\s*import\s+/m.test(code), false, 'Zero ES module imports');
  assert.equal(/https?:\/\//i.test(code), false, 'Zero external URLs');
  assert.equal(/#555555/i.test(code), false, 'Zero #555555 on Canvas2D');
  const forbiddenPatterns = [
    /\.stroke\s*\(/,
    /\.strokeRect\s*\(/,
    /\.arc\s*\(/,
    /\.ellipse\s*\(/,
    /\.fillText\s*\(/,
    /\.strokeText\s*\(/,
    /\.createLinearGradient\s*\(/,
    /\.createRadialGradient\s*\(/,
  ];
  for (const re of forbiddenPatterns) {
    assert.equal(re.test(code), false, `Forbidden Canvas2D pattern matched: ${re}`);
  }
});

/* ============================================================================
 * 2. PAYLOAD NORMALIZATION & IMMUTABILITY (T05 - T09)
 * ============================================================================ */

test('T05: Normalizes { live, total } payload accurately', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const res = ChamberLoad.render(ctx, makeGeom(VIEWPORTS[4]), { live: 3, total: 5 }, 0.55);
  assert.equal(res.liveCount, 3);
  assert.equal(res.blankCount, 2);
  assert.equal(res.totalCount, 5);
});

test('T06: Normalizes { live, blank } payload accurately', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const res = ChamberLoad.render(ctx, makeGeom(VIEWPORTS[4]), { live: 4, blank: 4 }, 0.55);
  assert.equal(res.liveCount, 4);
  assert.equal(res.blankCount, 4);
  assert.equal(res.totalCount, 8);
});

test('T07: Normalizes { blank, total } payload accurately', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const res = ChamberLoad.render(ctx, makeGeom(VIEWPORTS[4]), { blank: 2, total: 5 }, 0.55);
  assert.equal(res.liveCount, 3);
  assert.equal(res.blankCount, 2);
  assert.equal(res.totalCount, 5);
});

test('T08: Normalizes { live, blank, total, isReload: true } and signed zero -0', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const res = ChamberLoad.render(ctx, makeGeom(VIEWPORTS[4]), { live: -0, blank: 4, total: 4, isReload: true }, 0.55);
  assert.equal(Object.is(res.liveCount, 0), true);
  assert.equal(res.blankCount, 4);
  assert.equal(res.totalCount, 4);
});

test('T09: Never mutates frozen payload, geom, safeRect, or opts', () => {
  const { ctx } = createSpyCtx(375, 667);
  const geom = makeGeom(VIEWPORTS[0]);
  Object.freeze(geom.safeRect);
  Object.freeze(geom);
  const payload = Object.freeze({ live: 3, blank: 2, total: 5, isReload: true });
  const opts = Object.freeze({ reducedMotion: false });
  assert.doesNotThrow(() => ChamberLoad.render(ctx, geom, payload, 0.55, opts));
  assert.doesNotThrow(() => ChamberLoad.getEyeMod(0.55, payload));
});

/* ============================================================================
 * 3. STRICT RangeError VALIDATION GUARDS (T10 - T16)
 * ============================================================================ */

test('T10: Throws RangeError on null, undefined, primitive, array, or incomplete payload', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const geom = makeGeom(VIEWPORTS[4]);
  for (const bad of [null, undefined, 5, '3L/2B', [], {}, { live: 3 }, { blank: 2 }, { total: 5 }]) {
    assert.throws(() => ChamberLoad.render(ctx, geom, bad, 0.55), RangeError);
  }
});

test('T11: Throws RangeError on negative live, blank, or total counts', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const geom = makeGeom(VIEWPORTS[4]);
  const bads = [
    { live: -1, blank: 3 },
    { live: 3, blank: -1 },
    { live: -1, total: 4 },
    { live: 2, total: -2 },
    { live: -2, blank: -2, total: -4 },
  ];
  for (const bad of bads) {
    assert.throws(() => ChamberLoad.render(ctx, geom, bad, 0.55), RangeError);
  }
});

test('T12: Throws RangeError on non-integer floats, NaN, Infinity, strings, booleans', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const geom = makeGeom(VIEWPORTS[4]);
  const bads = [
    { live: 1.5, blank: 2 },
    { live: 2, blank: 2.25 },
    { live: NaN, blank: 2 },
    { live: 2, total: NaN },
    { live: Infinity, blank: 2 },
    { live: 2, total: -Infinity },
    { live: '2', blank: 2 },
    { live: true, blank: 2 },
  ];
  for (const bad of bads) {
    assert.throws(() => ChamberLoad.render(ctx, geom, bad, 0.55), RangeError);
  }
});

test('T13: Throws RangeError when live > total or blank > total', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const geom = makeGeom(VIEWPORTS[4]);
  assert.throws(() => ChamberLoad.render(ctx, geom, { live: 6, total: 5 }, 0.55), RangeError);
  assert.throws(() => ChamberLoad.render(ctx, geom, { blank: 7, total: 5 }, 0.55), RangeError);
});

test('T14: Throws RangeError when live + blank !== total', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const geom = makeGeom(VIEWPORTS[4]);
  assert.throws(() => ChamberLoad.render(ctx, geom, { live: 3, blank: 3, total: 5 }, 0.55), RangeError);
  assert.throws(() => ChamberLoad.render(ctx, geom, { live: 1, blank: 1, total: 4 }, 0.55), RangeError);
});

test('T15: Throws RangeError when total <= 0', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const geom = makeGeom(VIEWPORTS[4]);
  assert.throws(() => ChamberLoad.render(ctx, geom, { live: 0, blank: 0 }, 0.55), RangeError);
  assert.throws(() => ChamberLoad.render(ctx, geom, { live: 0, total: 0 }, 0.55), RangeError);
  assert.throws(() => ChamberLoad.render(ctx, geom, { live: 0, blank: 0, total: 0 }, 0.55), RangeError);
});

test('T16: Validates invalid payload even at tNorm >= 0.98 before zero-hint early exit', () => {
  const { ctx } = createSpyCtx(1280, 720);
  const geom = makeGeom(VIEWPORTS[4]);
  assert.throws(() => ChamberLoad.render(ctx, geom, { live: -1, blank: 4 }, 0.99), RangeError);
  assert.throws(() => ChamberLoad.render(ctx, geom, { live: 3, blank: 3, total: 5 }, 1.0), RangeError);
});

/* ============================================================================
 * 4. EDGE SHELL COUNTS, RELOAD & MINIMAL MOCK CTX (T17 - T21)
 * ============================================================================ */

test('T17: Handles every total = 2..12 at t = 0.55 with exact shellBoxes count and grouping', () => {
  const geom = makeGeom(VIEWPORTS[4]);
  for (let total = 2; total <= 12; total++) {
    const live = Math.ceil(total / 2);
    const blank = total - live;
    const { ctx, stats } = createSpyCtx(1280, 720, geom.safeRect);
    const res = ChamberLoad.render(ctx, geom, { live, blank, total }, 0.55);
    assert.equal(res.totalCount, total);
    assert.equal(res.liveCount, live);
    assert.equal(res.blankCount, blank);
    assert.equal(res.zeroHintsCleared, false);
    assert.equal(res.shellBoxes.length, total);
    const liveBoxes = res.shellBoxes.filter((b) => String(b.kind || b.type).toLowerCase() === 'live');
    const blankBoxes = res.shellBoxes.filter((b) => String(b.kind || b.type).toLowerCase() === 'blank');
    assert.equal(liveBoxes.length, live);
    assert.equal(blankBoxes.length, blank);
    assert.ok(stats.fillRectCalls > 0);
  }
});

test('T18: Zero-LIVE edge case (live = 0) emits exact 0 #C8102E crimson fillRect calls', () => {
  for (const vp of [VIEWPORTS[0], VIEWPORTS[4]]) {
    for (const blank of [4, 12]) {
      const geom = makeGeom(vp);
      const { ctx, stats } = createSpyCtx(vp.width, vp.height, geom.safeRect);
      const res = ChamberLoad.render(ctx, geom, { live: 0, blank, total: blank }, 0.55);
      assert.equal(res.liveCount, 0);
      assert.equal(res.blankCount, blank);
      assert.equal(stats.crimsonCalls, 0, `Expected 0 crimson draws for 0L/${blank}B on ${vp.name}`);
      assert.equal(stats.illegalColors.length, 0);
    }
  }
});

test('T19: Zero-BLANK edge case (blank = 0) emits crimson LIVE shells with zero clipping', () => {
  for (const vp of [VIEWPORTS[0], VIEWPORTS[4]]) {
    for (const live of [4, 12]) {
      const geom = makeGeom(vp);
      const { ctx, stats } = createSpyCtx(vp.width, vp.height, geom.safeRect);
      const res = ChamberLoad.render(ctx, geom, { live, blank: 0, total: live }, 0.55);
      assert.equal(res.liveCount, live);
      assert.equal(res.blankCount, 0);
      assert.ok(stats.crimsonCalls > 0, `Expected crimson draws for ${live}L/0B on ${vp.name}`);
      assert.equal(stats.viewportClipViolations.length, 0);
      assert.equal(stats.safeRectClipViolations.length, 0);
    }
  }
});

test('T20: Reload variant (isReload: true) renders cleanly for 2, 5, 12 shells on mobile 375px and desktop 1920px', () => {
  for (const vp of [VIEWPORTS[0], VIEWPORTS[5]]) {
    for (const cfg of [
      { live: 1, blank: 1, total: 2, isReload: true },
      { live: 3, blank: 2, total: 5, isReload: true },
      { live: 6, blank: 6, total: 12, isReload: true },
      { live: 0, blank: 12, total: 12, isReload: true },
    ]) {
      const geom = makeGeom(vp);
      const { ctx, stats } = createSpyCtx(vp.width, vp.height, geom.safeRect);
      const res = ChamberLoad.render(ctx, geom, cfg, 0.55);
      assert.equal(res.totalCount, cfg.total);
      assert.equal(stats.viewportClipViolations.length, 0);
      assert.equal(stats.safeRectClipViolations.length, 0);
      assert.equal(stats.forbiddenMethodCalls.length, 0);
    }
  }
});

test('T21: Minimal mock ctx ({ fillStyle, fillRect } only) works; null ctx throws TypeError', () => {
  let count = 0;
  const minimalCtx = {
    fillStyle: '#000000',
    fillRect(x, y, w, h) {
      assert.ok(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(w) && Number.isInteger(h));
      count++;
    },
  };
  const res = ChamberLoad.render(minimalCtx, { width: 375, height: 667 }, { live: 2, blank: 2 }, 0.55);
  assert.equal(res.totalCount, 4);
  assert.ok(count > 0);
  assert.throws(() => ChamberLoad.render(null, { width: 375, height: 667 }, { live: 2, blank: 2 }, 0.55), TypeError);
});

/* ============================================================================
 * 5. getEyeMod(tNorm, payload) CONTRACT & SYNC (T22 - T26)
 * ============================================================================ */

test('T22: getEyeMod returns exact 7 required keys with finite valid ranges across t = 0..1', () => {
  const expectedKeys = ['gazeX', 'gazeY', 'irisTickCount', 'open', 'pupilScale', 'state', 'sunburstScale'];
  const payload = { live: 3, blank: 2, total: 5, isReload: false };
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const mod = ChamberLoad.getEyeMod(t, payload);
    assert.deepEqual(Object.keys(mod).sort(), expectedKeys);
    assert.ok(mod.state === 'idle' || mod.state === 'watchful', `Unexpected state: ${mod.state}`);
    assert.ok(Number.isFinite(mod.open) && mod.open >= 0 && mod.open <= 1.06);
    assert.ok(Number.isFinite(mod.gazeX) && mod.gazeX >= -1 && mod.gazeX <= 1);
    assert.ok(Number.isFinite(mod.gazeY) && mod.gazeY >= -1 && mod.gazeY <= 1);
    assert.ok(Number.isFinite(mod.pupilScale) && mod.pupilScale > 0 && mod.pupilScale <= 1.30);
    assert.ok(Number.isFinite(mod.sunburstScale) && mod.sunburstScale > 0 && mod.sunburstScale <= 1.30);
    assert.ok(Number.isInteger(mod.irisTickCount) && mod.irisTickCount >= 0 && mod.irisTickCount <= 24);
  }
});

test('T23: getEyeMod is pure, deterministic, and never mutates frozen payload', () => {
  const payload = Object.freeze({ live: 4, blank: 4, total: 8, isReload: true });
  const a = ChamberLoad.getEyeMod(0.42, payload);
  const b = ChamberLoad.getEyeMod(0.42, payload);
  assert.deepEqual(a, b);
  assert.notEqual(a, b, 'Must return a fresh object each call');
});

test('T24: getEyeMod safely handles omitted/null payload and out-of-range or NaN tNorm', () => {
  for (const t of [-1, -0.1, 0, 0.5, 1, 1.5, NaN, Infinity, -Infinity]) {
    for (const p of [undefined, null]) {
      const mod = ChamberLoad.getEyeMod(t, p);
      assert.ok(mod.state === 'idle' || mod.state === 'watchful');
      assert.ok(Number.isFinite(mod.open) && mod.open >= 0 && mod.open <= 1.06);
      assert.ok(Number.isFinite(mod.gazeX) && Number.isFinite(mod.gazeY));
      assert.ok(Number.isFinite(mod.pupilScale) && mod.pupilScale > 0);
      assert.ok(Number.isFinite(mod.sunburstScale) && mod.sunburstScale > 0);
      assert.ok(Number.isInteger(mod.irisTickCount) && mod.irisTickCount >= 0 && mod.irisTickCount <= 24);
    }
  }
});

test('T25: getEyeMod stays strictly monochrome (never emits live/judgment crimson state)', () => {
  const allLive = { live: 6, blank: 0, total: 6 };
  for (let i = 0; i <= 50; i++) {
    const mod = ChamberLoad.getEyeMod(i / 50, allLive);
    assert.notEqual(mod.state, 'live');
    assert.notEqual(mod.state, 'judgment');
  }
});

test('T26: getEyeMod settles to neutral idle open Eye at t = 1.0 independent of shell counts', () => {
  const m1 = ChamberLoad.getEyeMod(1.0, { live: 1, blank: 1, total: 2 });
  const m2 = ChamberLoad.getEyeMod(1.0, { live: 6, blank: 0, total: 6, isReload: true });
  const m3 = ChamberLoad.getEyeMod(1.0, null);
  assert.deepEqual(m1, m2);
  assert.deepEqual(m1, m3);
  assert.equal(m1.state, 'idle');
  assert.ok(m1.open >= 0.75 && m1.open <= 1.0, `Expected neutral re-opened Eye at t=1.0, got open=${m1.open}`);
  assert.equal(m1.gazeX, 0);
  assert.equal(m1.gazeY, 0);
  assert.equal(m1.irisTickCount, 24);
});

/* ============================================================================
 * 6. ZERO-HINT CUTOFF, REDUCED MOTION & 4-ACT CADENCE (T27 - T31)
 * ============================================================================ */

test('T27: Strict zero-hint cutoff at t = 0.98, 0.99, 1.0, 1.5 emits 0 fillRect calls', () => {
  const geom = makeGeom(VIEWPORTS[4]);
  for (const t of [0.98, 0.99, 1.0, 1.5]) {
    const { ctx, stats } = createSpyCtx(1280, 720, geom.safeRect);
    const res = ChamberLoad.render(ctx, geom, { live: 3, blank: 2, total: 5 }, t);
    assert.equal(stats.fillRectCalls, 0, `Expected 0 fillRect calls at t=${t}`);
    assert.equal(res.zeroHintsCleared, true);
    assert.equal(res.bounds, null);
    assert.deepEqual(res.shellBoxes, []);
    assert.equal(res.liveCount, 3);
    assert.equal(res.blankCount, 2);
    assert.equal(res.totalCount, 5);
  }
});

test('T28: Active keyframes (0.08, 0.25, 0.55, 0.80, 0.92) draw non-empty 1-bit geometry with zeroHintsCleared=false', () => {
  const geom = makeGeom(VIEWPORTS[4]);
  for (const t of [0.08, 0.25, 0.55, 0.80, 0.92]) {
    const { ctx, stats } = createSpyCtx(1280, 720, geom.safeRect);
    const res = ChamberLoad.render(ctx, geom, { live: 3, blank: 2, total: 5 }, t);
    assert.ok(stats.fillRectCalls > 0, `Expected draws at active keyframe t=${t}`);
    assert.equal(res.zeroHintsCleared, false);
    assert.notEqual(res.bounds, null);
    assert.equal(stats.forbiddenMethodCalls.length, 0);
    assert.equal(stats.fractionalAlphaCalls, 0);
    assert.equal(stats.illegalColors.length, 0);
  }
});

test('T29: reducedMotion: true snaps immediately to full Decree hold at t = 0.00, 0.02, 0.55', () => {
  const geom = makeGeom(VIEWPORTS[0]);
  for (const t of [0.0, 0.02, 0.55]) {
    const { ctx, stats } = createSpyCtx(375, 667, geom.safeRect);
    const res = ChamberLoad.render(ctx, geom, { live: 3, blank: 2, total: 5 }, t, { reducedMotion: true });
    assert.equal(res.zeroHintsCleared, false);
    assert.equal(res.shellBoxes.length, 5);
    assert.ok(res.shellBoxes.every((b) => b.visible !== false));
    assert.ok(stats.fillRectCalls > 0);
    assert.equal(stats.viewportClipViolations.length, 0);
  }
});

test('T30: reducedMotion: true emits 0 pixels at t = 0.96, 0.98, 1.0', () => {
  const geom = makeGeom(VIEWPORTS[0]);
  for (const t of [0.96, 0.98, 1.0]) {
    const { ctx, stats } = createSpyCtx(375, 667, geom.safeRect);
    const res = ChamberLoad.render(ctx, geom, { live: 3, blank: 2, total: 5 }, t, { reducedMotion: true });
    assert.equal(stats.fillRectCalls, 0, `Expected 0 fillRect calls at reducedMotion t=${t}`);
    assert.equal(res.zeroHintsCleared, true);
    assert.equal(res.bounds, null);
    assert.deepEqual(res.shellBoxes, []);
  }
});

test('T31: Act 3 Decree Hold stability across t = 0.55 and t = 0.80 (identical bounds & full shell visibility)', () => {
  const geom = makeGeom(VIEWPORTS[4]);
  const payload = { live: 4, blank: 4, total: 8 };
  const { ctx: c1 } = createSpyCtx(1280, 720, geom.safeRect);
  const { ctx: c2 } = createSpyCtx(1280, 720, geom.safeRect);
  const rEarly = ChamberLoad.render(c1, geom, payload, 0.55);
  const rLate = ChamberLoad.render(c2, geom, payload, 0.80);
  assert.deepEqual(rEarly.bounds, rLate.bounds);
  assert.equal(rEarly.shellBoxes.length, 8);
  assert.equal(rLate.shellBoxes.length, 8);
  assert.ok(rEarly.shellBoxes.every((b) => b.visible !== false));
  assert.ok(rLate.shellBoxes.every((b) => b.visible !== false));
});

/* ============================================================================
 * 7. EXHAUSTIVE 6-VIEWPORT x SHELL COUNTS (2..12) GEOMETRY & PURITY (T32 - T38)
 * ============================================================================ */

function runViewportSweep(vp) {
  const geom = makeGeom(vp);
  const cases = [];
  for (let total = 2; total <= 12; total++) {
    cases.push({ live: Math.ceil(total / 2), blank: Math.floor(total / 2), total, isReload: false });
  }
  cases.push({ live: 0, blank: 12, total: 12, isReload: true });
  cases.push({ live: 12, blank: 0, total: 12, isReload: true });

  for (const payload of cases) {
    const { ctx, stats } = createSpyCtx(vp.width, vp.height, geom.safeRect);
    const res = ChamberLoad.render(ctx, geom, payload, 0.55);

    assert.equal(res.zeroHintsCleared, false);
    assert.notEqual(res.bounds, null);
    assert.ok(Number.isInteger(res.bounds.x) && Number.isInteger(res.bounds.y));
    assert.ok(Number.isInteger(res.bounds.w) && Number.isInteger(res.bounds.h));
    assert.ok(res.bounds.w > 0 && res.bounds.h > 0);

    // Containment inside viewport & safeRect
    assert.equal(
      rectInside(res.bounds, { x: 0, y: 0, w: vp.width, h: vp.height }),
      true,
      `bounds clipped viewport on ${vp.name} (${payload.total} shells): ${JSON.stringify(res.bounds)}`
    );
    assert.equal(
      rectInside(res.bounds, geom.safeRect),
      true,
      `bounds clipped safeRect on ${vp.name} (${payload.total} shells): ${JSON.stringify(res.bounds)}`
    );

    // shellBoxes integrity: integer coords, inside bounds, pairwise disjoint
    assert.equal(res.shellBoxes.length, payload.total);
    for (let i = 0; i < res.shellBoxes.length; i++) {
      const a = res.shellBoxes[i];
      assert.ok(Number.isInteger(a.x) && Number.isInteger(a.y) && Number.isInteger(a.w) && Number.isInteger(a.h));
      assert.ok(a.w > 0 && a.h > 0);
      assert.equal(
        rectInside(a, res.bounds),
        true,
        `shellBox[${i}] outside bounds on ${vp.name} (${payload.total} shells)`
      );
      for (let j = i + 1; j < res.shellBoxes.length; j++) {
        assert.equal(
          rectsOverlap(a, res.shellBoxes[j]),
          false,
          `shellBox[${i}] overlaps shellBox[${j}] on ${vp.name} (${payload.total} shells)`
        );
      }
    }

    // 1-bit Canvas2D spy gates
    assert.equal(stats.nonIntegerCalls.length, 0, `Non-integer fillRect on ${vp.name}`);
    assert.equal(stats.nonPositiveCalls.length, 0, `Non-positive fillRect on ${vp.name}`);
    assert.equal(stats.viewportClipViolations.length, 0, `Viewport clip on ${vp.name}`);
    assert.equal(stats.safeRectClipViolations.length, 0, `safeRect clip on ${vp.name}`);
    assert.equal(stats.forbiddenMethodCalls.length, 0, `Forbidden ctx call on ${vp.name}: ${stats.forbiddenMethodCalls[0]}`);
    assert.equal(stats.fractionalAlphaCalls, 0, `globalAlpha < 1 on ${vp.name}`);
    assert.equal(stats.illegalColors.length, 0, `Illegal color on ${vp.name}: ${stats.illegalColors[0]}`);
    assert.equal(stats.saveCount, stats.restoreCount, `Unbalanced save/restore on ${vp.name}`);
    if (payload.live === 0) {
      assert.equal(stats.crimsonCalls, 0, `Crimson leaked for 0 LIVE on ${vp.name}`);
    }
  }
}

test('T32: Viewport 375x667 (compact-mobile) x shells 2..12 + reload zero-clip, zero-overlap, 1-bit pure', () => {
  runViewportSweep(VIEWPORTS[0]);
});

test('T33: Viewport 390x844 (standard-mobile) x shells 2..12 + reload zero-clip, zero-overlap, 1-bit pure', () => {
  runViewportSweep(VIEWPORTS[1]);
});

test('T34: Viewport 430x932 (large-mobile) x shells 2..12 + reload zero-clip, zero-overlap, 1-bit pure', () => {
  runViewportSweep(VIEWPORTS[2]);
});

test('T35: Viewport 768x1024 (tablet) x shells 2..12 + reload zero-clip, zero-overlap, 1-bit pure', () => {
  runViewportSweep(VIEWPORTS[3]);
});

test('T36: Viewport 1280x720 (desktop-std) x shells 2..12 + reload zero-clip, zero-overlap, 1-bit pure', () => {
  runViewportSweep(VIEWPORTS[4]);
});

test('T37: Viewport 1920x1080 (desktop-wide) x shells 2..12 + reload zero-clip, zero-overlap, 1-bit pure', () => {
  runViewportSweep(VIEWPORTS[5]);
});

test('T38: Defensive partial/null geom derivation and sequential re-entrancy (12 -> 2 -> cleared)', () => {
  for (const partialGeom of [null, undefined, {}, { width: 375, height: 667 }, { width: 1920, height: 1080 }]) {
    const w = (partialGeom && partialGeom.width) || 1280;
    const h = (partialGeom && partialGeom.height) || 720;
    const { ctx, stats } = createSpyCtx(w, h);
    const r12 = ChamberLoad.render(ctx, partialGeom, { live: 6, blank: 6, total: 12 }, 0.55);
    assert.equal(r12.totalCount, 12);
    assert.equal(r12.shellBoxes.length, 12);
    assert.equal(stats.viewportClipViolations.length, 0);

    const { ctx: ctx2, stats: stats2 } = createSpyCtx(w, h);
    const r2 = ChamberLoad.render(ctx2, partialGeom, { live: 1, blank: 1, total: 2 }, 0.55);
    assert.equal(r2.totalCount, 2);
    assert.equal(r2.shellBoxes.length, 2);
    assert.equal(stats2.viewportClipViolations.length, 0);

    const { ctx: ctx3, stats: stats3 } = createSpyCtx(w, h);
    const rEnd = ChamberLoad.render(ctx3, partialGeom, { live: 1, blank: 1, total: 2 }, 0.99);
    assert.equal(rEnd.zeroHintsCleared, true);
    assert.equal(stats3.fillRectCalls, 0);
  }
});

/* ============================================================================
 * 8. WAVE 6-7 REGRESSION TESTS (REDUCED-MOTION EYE SYNC, PATHOLOGICAL FUZZ,
 *    SHIFTED GEOM CLAMPING, EYE CLIFF IMMUNITY & BOUNDS ENVELOPE) (T39 - T43)
 * ============================================================================ */

test('T39: Regression (Wave 7 Pixel Audit) — reducedMotion t=0.96/0.97 clears chamber AND resets getEyeMod to neutral idle', () => {
  const geom = makeGeom(VIEWPORTS[4]);
  const payload = { live: 3, blank: 2, total: 5 };
  const neutralEye = ChamberLoad.getEyeMod(1.0, null);

  for (const t of [0.96, 0.97]) {
    const { ctx, stats } = createSpyCtx(1280, 720, geom.safeRect);
    const res = ChamberLoad.render(ctx, geom, payload, t, { reducedMotion: true });
    assert.equal(stats.fillRectCalls, 0, `Expected 0 chamber draws at reducedMotion t=${t}`);
    assert.equal(res.zeroHintsCleared, true);
    assert.equal(res.bounds, null);

    const modOpts = ChamberLoad.getEyeMod(t, payload, { reducedMotion: true });
    const modPayload = ChamberLoad.getEyeMod(t, { ...payload, reducedMotion: true });
    assert.deepEqual(modOpts, neutralEye, `getEyeMod(t=${t}, payload, {reducedMotion:true}) must match neutral idle Eye`);
    assert.deepEqual(modPayload, neutralEye, `getEyeMod(t=${t}, {..., reducedMotion:true}) must match neutral idle Eye`);
  }
});

test('T40: Regression (Wave 6 Blind QA) — pathological tNorm boundaries and NaN across normal & reducedMotion', () => {
  const geom = makeGeom(VIEWPORTS[0]);
  const payload = { live: 3, blank: 2, total: 5 };
  const tValues = [-1, 0, 0.139, 0.14, 0.38, 0.84, 0.959, 0.96, 0.979, 0.98, 0.99, 1.0, 2.5, NaN];

  for (const rm of [false, true]) {
    for (const t of tValues) {
      const { ctx, stats } = createSpyCtx(375, 667, geom.safeRect);
      const res = ChamberLoad.render(ctx, geom, payload, t, { reducedMotion: rm });
      const expectCleared = Number.isNaN(t) || t >= (rm ? 0.96 : 0.98);
      assert.equal(res.zeroHintsCleared, expectCleared, `Unexpected zeroHintsCleared at t=${t}, rm=${rm}`);
      if (expectCleared) {
        assert.equal(stats.fillRectCalls, 0, `Expected 0 fillRect at t=${t}, rm=${rm}`);
      } else {
        assert.ok(stats.fillRectCalls > 0, `Expected active draws at t=${t}, rm=${rm}`);
      }
      assert.equal(stats.nonIntegerCalls.length, 0);
      assert.equal(stats.forbiddenMethodCalls.length, 0);
      assert.equal(stats.fractionalAlphaCalls, 0);
      assert.equal(stats.illegalColors.length, 0);
    }
  }
});

test('T41: Regression (Wave 6 Blind QA) — extreme shifted geom { cx:10, cy:10 } and null opts clamp cleanly inside safeRect', () => {
  const vp = VIEWPORTS[0];
  const shiftedGeom = {
    width: vp.width,
    height: vp.height,
    cx: 10,
    cy: 10,
    isMobile: true,
    pixelScale: 1,
    safeRect: { ...vp.safeRect },
  };
  const { ctx, stats } = createSpyCtx(vp.width, vp.height, shiftedGeom.safeRect);
  const res = ChamberLoad.render(ctx, shiftedGeom, { live: 6, blank: 6, total: 12, isReload: true }, 0.55, null);
  assert.equal(res.zeroHintsCleared, false);
  assert.notEqual(res.bounds, null);
  assert.equal(rectInside(res.bounds, shiftedGeom.safeRect), true);
  assert.equal(stats.viewportClipViolations.length, 0);
  assert.equal(stats.safeRectClipViolations.length, 0);
});

test('T42: Regression (Wave 6-7 Eye Sync) — pupilScale > 0.55 cliff immunity and neutral sunburst deactivation at t >= 0.98', () => {
  const payload = { live: 3, blank: 2, total: 5, isReload: true };
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const mod = ChamberLoad.getEyeMod(t, payload);
    assert.ok(
      mod.pupilScale > 0.55 && mod.pupilScale <= 1.30,
      `pupilScale=${mod.pupilScale} at t=${t} crosses eye_vfx.js <=0.55 dual-mode cliff`
    );
    if (t >= 0.98) {
      assert.equal(mod.state, 'idle', `Expected idle state at t=${t}`);
      assert.ok(mod.sunburstScale <= 0.84, `Expected sunburstScale <= 0.84 at t=${t}, got ${mod.sunburstScale}`);
      assert.equal(mod.gazeX, 0);
      assert.equal(mod.gazeY, 0);
    }
  }
});

test('T43: Regression (Wave 6 Blind QA) — every drawn fillRect lies strictly inside returned bounds on 375x667 worst-case 12-shell RELOAD', () => {
  const vp = VIEWPORTS[0];
  const geom = makeGeom(vp);
  for (const payload of [
    { live: 6, blank: 6, total: 12, isReload: true },
    { live: 0, blank: 12, total: 12, isReload: true },
  ]) {
    const drawn = [];
    const spy = {
      canvas: { width: vp.width, height: vp.height },
      fillStyle: '#000000',
      globalAlpha: 1,
      imageSmoothingEnabled: false,
      save() {},
      restore() {},
      fillRect(x, y, w, h) {
        drawn.push({ x, y, w, h });
      },
    };
    const res = ChamberLoad.render(spy, geom, payload, 0.55);
    assert.notEqual(res.bounds, null);
    assert.ok(drawn.length > 0);
    assert.ok(res.bounds.x >= 10 && (vp.width - (res.bounds.x + res.bounds.w)) >= 10, 'Require >= 10px L/R margins on 375px');
    for (const r of drawn) {
      assert.equal(
        rectInside(r, res.bounds),
        true,
        `fillRect ${JSON.stringify(r)} escaped bounds ${JSON.stringify(res.bounds)}`
      );
    }
  }
});
