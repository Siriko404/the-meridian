import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PACK_PATH = path.join(__dirname, '..', 'js', 'ritual_occult_pack.js');
const require = createRequire(import.meta.url);
const pack = require('../js/ritual_occult_pack.js');

// ============================================================================
// Constants & Fixtures
// ============================================================================
const EXPECTED_RITUALS = Object.freeze([
  'CHALICE', 'SHOT_BLANK', 'SHOT_LIVE',
  'OATH', 'PURGE', 'TOLL',
  'VENOM', 'OMEN', 'TRADE_EXCHANGE',
  'CONVERT', 'SOUL_CLAIMED', 'WINNER_JUDGMENT'
]);

const BANNED_RITES = Object.freeze([
  'VISION', 'DRAGNET', 'INQUEST', 'WARRANT', 'SEIZE', 'HANDLER'
]);

const STRICT_MONO_7 = Object.freeze([
  'CHALICE', 'SHOT_BLANK', 'PURGE', 'OMEN', 'OATH', 'TRADE_EXCHANGE', 'WINNER_JUDGMENT'
]);

const ALL_MONO_9 = Object.freeze([
  'CHALICE', 'SHOT_BLANK', 'PURGE', 'OMEN', 'OATH', 'TOLL', 'TRADE_EXCHANGE', 'CONVERT', 'WINNER_JUDGMENT'
]);

const CRIMSON_RITUALS = Object.freeze([
  'SHOT_LIVE', 'VENOM', 'SOUL_CLAIMED'
]);

const ALLOWED_ASH_HEX = new Set(['#444444', '#666666', '#888888']);

const VIEWPORTS = Object.freeze([
  { name: '375x667',   width: 375,  height: 667,  pixelScale: 1, cx: 187, cy: 308, eyeRx: 72,  eyeRy: 48,  eyeRadius: 72,  dock: { x: 6,   y: 599, w: 363, h: 64 }, seatW: 76,  seatH: 104 },
  { name: '390x844',   width: 390,  height: 844,  pixelScale: 1, cx: 195, cy: 392, eyeRx: 72,  eyeRy: 48,  eyeRadius: 72,  dock: { x: 6,   y: 766, w: 378, h: 72 }, seatW: 76,  seatH: 106 },
  { name: '768x1024',  width: 768,  height: 1024, pixelScale: 1, cx: 384, cy: 479, eyeRx: 96,  eyeRy: 64,  eyeRadius: 96,  dock: { x: 84,  y: 938, w: 600, h: 76 }, seatW: 132, seatH: 146 },
  { name: '1024x768',  width: 1024, height: 768,  pixelScale: 2, cx: 512, cy: 361, eyeRx: 145, eyeRy: 97,  eyeRadius: 145, dock: { x: 212, y: 698, w: 600, h: 58 }, seatW: 92,  seatH: 104 },
  { name: '1280x720',  width: 1280, height: 720,  pixelScale: 2, cx: 640, cy: 337, eyeRx: 145, eyeRy: 97,  eyeRadius: 145, dock: { x: 340, y: 650, w: 600, h: 58 }, seatW: 92,  seatH: 104 },
  { name: '1920x1080', width: 1920, height: 1080, pixelScale: 2, cx: 960, cy: 512, eyeRx: 193, eyeRy: 129, eyeRadius: 193, dock: { x: 620, y: 996, w: 680, h: 68 }, seatW: 132, seatH: 146 }
]);

const VP_DESKTOP = VIEWPORTS[4]; // 1280x720
const VP_MOBILE = VIEWPORTS[0];  // 375x667
const VP_WIDE = VIEWPORTS[5];    // 1920x1080

function normalizeHexColor(val) {
  if (typeof val !== 'string') return null;
  const s = val.trim().toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(s)) return s;
  if (/^#[0-9A-F]{3}$/.test(s)) {
    return '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  }
  return null;
}

// Strict 6-token Canvas2D palette classifier (#000000, #FFFFFF, #444444, #666666, #888888, #C8102E)
// Explicitly rejects #555555, #777777, and all warm/gold/amber/sepia hues.
function classifyHexColor(hex) {
  if (!hex) return 'illegal';
  if (hex === '#000000') return 'abyss';
  if (hex === '#FFFFFF') return 'stark';
  if (hex === '#C8102E') return 'crimson';
  if (ALLOWED_ASH_HEX.has(hex)) return 'ash';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  if (r > b && g >= b) return 'warm';
  return 'illegal';
}

// Strict instrumented mock CanvasRenderingContext2D
function createMockCtx(W, H) {
  let _fillStyle = '#000000';
  let _globalAlpha = 1;
  let _imageSmoothingEnabled = true;
  let _shadowBlur = 0;
  let _shadowColor = 'transparent';
  let _shadowOffsetX = 0;
  let _shadowOffsetY = 0;
  let _filter = 'none';
  const stack = [];

  const ctx = {
    canvas: { width: W, height: H },
    rects: [],
    forbiddenCalls: [],
    stateViolations: [],
    clipViolations: [],
    nonIntegerCalls: 0,
    abyssArea: 0,
    starkArea: 0,
    ashArea: 0,
    crimsonArea: 0,
    warmArea: 0,
    illegalArea: 0,
    sawImageSmoothingFalse: false,
    minX: Infinity,
    minY: Infinity,
    maxX: -Infinity,
    maxY: -Infinity,

    get fillStyle() { return _fillStyle; },
    set fillStyle(v) {
      if (typeof v !== 'string') {
        ctx.stateViolations.push({ prop: 'fillStyle', value: typeof v });
        _fillStyle = '__INVALID__';
        return;
      }
      _fillStyle = v;
    },

    get globalAlpha() { return _globalAlpha; },
    set globalAlpha(v) {
      _globalAlpha = v;
      if (typeof v !== 'number' || !Number.isFinite(v) || v !== 1) {
        ctx.stateViolations.push({ prop: 'globalAlpha', value: v });
      }
    },

    get imageSmoothingEnabled() { return _imageSmoothingEnabled; },
    set imageSmoothingEnabled(v) {
      _imageSmoothingEnabled = Boolean(v);
      if (v === false) ctx.sawImageSmoothingFalse = true;
      if (v === true) ctx.stateViolations.push({ prop: 'imageSmoothingEnabled', value: true });
    },

    get shadowBlur() { return _shadowBlur; },
    set shadowBlur(v) {
      _shadowBlur = v;
      if (Number(v) > 0) ctx.stateViolations.push({ prop: 'shadowBlur', value: v });
    },

    get shadowColor() { return _shadowColor; },
    set shadowColor(v) {
      _shadowColor = v;
      if (v && v !== 'transparent' && v !== 'rgba(0, 0, 0, 0)') {
        ctx.stateViolations.push({ prop: 'shadowColor', value: v });
      }
    },

    get shadowOffsetX() { return _shadowOffsetX; },
    set shadowOffsetX(v) {
      _shadowOffsetX = v;
      if (Number(v) !== 0) ctx.stateViolations.push({ prop: 'shadowOffsetX', value: v });
    },

    get shadowOffsetY() { return _shadowOffsetY; },
    set shadowOffsetY(v) {
      _shadowOffsetY = v;
      if (Number(v) !== 0) ctx.stateViolations.push({ prop: 'shadowOffsetY', value: v });
    },

    get filter() { return _filter; },
    set filter(v) {
      _filter = v;
      if (v && v !== 'none') ctx.stateViolations.push({ prop: 'filter', value: v });
    },

    save() {
      stack.push({
        fillStyle: _fillStyle,
        globalAlpha: _globalAlpha,
        imageSmoothingEnabled: _imageSmoothingEnabled
      });
    },

    restore() {
      const top = stack.pop();
      if (top) {
        _fillStyle = top.fillStyle;
        _globalAlpha = top.globalAlpha;
        _imageSmoothingEnabled = top.imageSmoothingEnabled;
      }
    },

    fillRect(x, y, w, h) {
      const normHex = normalizeHexColor(_fillStyle);
      const cls = classifyHexColor(normHex);
      if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1) {
        ctx.nonIntegerCalls += 1;
      }
      if (x < 0 || y < 0 || x + w > W || y + h > H) {
        ctx.clipViolations.push({ x, y, w, h, W, H });
      }
      const area = Math.max(0, w * h);
      if (cls === 'abyss') ctx.abyssArea += area;
      else if (cls === 'stark') ctx.starkArea += area;
      else if (cls === 'ash') ctx.ashArea += area;
      else if (cls === 'crimson') ctx.crimsonArea += area;
      else if (cls === 'warm') ctx.warmArea += area;
      else ctx.illegalArea += area;

      if (x < ctx.minX) ctx.minX = x;
      if (y < ctx.minY) ctx.minY = y;
      if (x + w > ctx.maxX) ctx.maxX = x + w;
      if (y + h > ctx.maxY) ctx.maxY = y + h;

      ctx.rects.push({ x, y, w, h, color: normHex || String(_fillStyle) });
    },

    signature() {
      return JSON.stringify(ctx.rects);
    }
  };

  const FORBIDDEN_METHODS = [
    'stroke', 'strokeRect', 'strokeText', 'fillText',
    'arc', 'arcTo', 'ellipse', 'bezierCurveTo', 'quadraticCurveTo',
    'createLinearGradient', 'createRadialGradient', 'createConicGradient',
    'setLineDash', 'beginPath'
  ];
  for (const m of FORBIDDEN_METHODS) {
    ctx[m] = function (...args) {
      ctx.forbiddenCalls.push({ method: m, args });
      return {};
    };
  }

  return ctx;
}

function makeGeom(vp) {
  return {
    width: vp.width,
    height: vp.height,
    w: vp.width,
    h: vp.height,
    stageW: vp.width,
    stageH: vp.height,
    cx: vp.cx,
    cy: vp.cy,
    eyeCenterX: vp.cx,
    eyeCenterY: vp.cy,
    pixelScale: vp.pixelScale,
    k: vp.pixelScale,
    scale: vp.pixelScale,
    dpr: 1,
    hw: vp.eyeRx,
    hh: vp.eyeRy,
    eyeRx: vp.eyeRx,
    eyeRy: vp.eyeRy,
    eyeRadius: vp.eyeRadius,
    dock: { ...vp.dock },
    safeRect: { x: 4, y: 4, w: vp.width - 8, h: vp.height - 8 }
  };
}

function buildRotatedAnchors(vp, you = 0, seatIds = [0, 1, 2, 3, 4]) {
  const map = Object.create(null);
  const n = seatIds.length;
  const dockW = Math.min(vp.seatW, 92);
  const dockH = Math.min(vp.seatH, vp.dock.h - 4);
  const ringRx = Math.round(vp.width * 0.34);
  const ringRy = Math.round((vp.dock.y - 60) * 0.38);
  const youIdx = seatIds.indexOf(you);

  for (let i = 0; i < n; i++) {
    const id = seatIds[i];
    const isYou = id === you;
    let fx, fy, fw, fh;

    if (isYou) {
      // Bottom-left dock (tight 6-8px left and 4-6px bottom clearance on 375x667)
      fx = Math.round(vp.dock.x + 2);
      fy = Math.round(vp.dock.y + 2);
      fw = Math.round(dockW);
      fh = Math.round(dockH);
    } else {
      const slot = youIdx >= 0 ? ((i - youIdx - 1 + n) % n) : i;
      const frac = n > 2 ? slot / (n - 2) : 0.5;
      // Arc from left-flank (-155 deg) across top (-90 deg) to right-flank (-25 deg)
      const angle = (-Math.PI * 0.86) + frac * (Math.PI * 0.72);
      fw = Math.round(vp.seatW);
      fh = Math.round(vp.seatH);
      const rawCx = Math.round(vp.cx + Math.cos(angle) * ringRx);
      const rawCy = Math.round(vp.cy + Math.sin(angle) * ringRy);
      fx = Math.max(8, Math.min(vp.width - fw - 8, rawCx - (fw >> 1)));
      fy = Math.max(48, Math.min(vp.dock.y - fh - 16, rawCy - (fh >> 1)));
    }

    const cx = Math.round(fx + fw / 2);
    const cy = Math.round(fy + fh / 2);
    map[String(id)] = {
      id,
      cx,
      cy,
      x: cx,
      y: cy,
      w: fw,
      h: fh,
      halfW: Math.round(fw / 2),
      halfH: Math.round(fh / 2),
      frameRect: { x: fx, y: fy, w: fw, h: fh },
      dock: isYou,
      isYou
    };
  }
  return map;
}

function defaultPayloadFor(ritualType, actor = 0, target = 2) {
  switch (ritualType) {
    case 'CHALICE': return { actor, target, newGrace: 4 };
    case 'SHOT_BLANK': return { actor, target, selfShot: actor === target };
    case 'SHOT_LIVE': return { actor, target, damage: 1, killed: false, poisoned: false };
    case 'OATH': return { actor, target };
    case 'PURGE': return { actor, ejected: null, private: false };
    case 'TOLL': return { actor, target };
    case 'VENOM': return { actor, target, bleed: false };
    case 'OMEN': return { actor, scan: null, allLive: false, private: false };
    case 'TRADE_EXCHANGE': return { actor, target, outcome: 'accepted' };
    case 'CONVERT': return { actor, target, newTeam: 'RED' };
    case 'SOUL_CLAIMED': return { actor, target };
    case 'WINNER_JUDGMENT': return { winner: target };
    default: return { actor, target };
  }
}

function rectsOverlap(r, box, pad = 0) {
  return !(
    (r.x + r.w) <= (box.x - pad) ||
    r.x >= (box.x + box.w + pad) ||
    (r.y + r.h) <= (box.y - pad) ||
    r.y >= (box.y + box.h + pad)
  );
}

function localBoundsAround(rects, box, pad) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const r of rects) {
    if (!rectsOverlap(r, box, pad)) continue;
    if (r.x < minX) minX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.x + r.w > maxX) maxX = r.x + r.w;
    if (r.y + r.h > maxY) maxY = r.y + r.h;
  }
  if (minX === Infinity) return { w: 0, h: 0 };
  return { w: maxX - minX, h: maxY - minY };
}

// ============================================================================
// Suite 1 — Frozen UMD Contract & Exports (T01–T05)
// ============================================================================
describe('Suite 1 — Frozen UMD Contract & Exports', () => {
  it('T01: CJS export shape, VERSION === 1.0.0, and frozen immutability', () => {
    assert.equal(pack.VERSION, '1.0.0');
    assert.ok(Array.isArray(pack.SUPPORTED_RITUALS));
    assert.equal(typeof pack.supports, 'function');
    assert.equal(typeof pack.getEyeMod, 'function');
    assert.equal(typeof pack.render, 'function');
    assert.equal(Object.isFrozen(pack), true);
    assert.equal(Object.isFrozen(pack.SUPPORTED_RITUALS), true);
  });

  it('T02: Browser UMD global (window.OLMRitualOccultPack) exposes identical frozen contract', () => {
    const src = fs.readFileSync(PACK_PATH, 'utf8');
    const sandbox = {};
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    sandbox.self = sandbox;
    vm.runInNewContext(src, sandbox, { filename: 'ritual_occult_pack.js' });
    const gPack = sandbox.OLMRitualOccultPack;
    assert.ok(gPack && typeof gPack === 'object');
    assert.equal(gPack.VERSION, '1.0.0');
    assert.deepEqual([...gPack.SUPPORTED_RITUALS], [...EXPECTED_RITUALS]);
    assert.equal(typeof gPack.supports, 'function');
    assert.equal(typeof gPack.getEyeMod, 'function');
    assert.equal(typeof gPack.render, 'function');
    assert.equal(Object.isFrozen(gPack), true);
  });

  it('T03: Exact 12 SUPPORTED_RITUALS membership with 0 Rites and 0 out-of-scope entries', () => {
    assert.equal(pack.SUPPORTED_RITUALS.length, 12);
    const unique = new Set(pack.SUPPORTED_RITUALS);
    assert.equal(unique.size, 12);
    for (const r of EXPECTED_RITUALS) {
      assert.ok(unique.has(r), `Missing expected ritual: ${r}`);
    }
    for (const rite of BANNED_RITES) {
      assert.equal(unique.has(rite), false, `Banned Rite present: ${rite}`);
    }
    for (const oos of ['CHAMBER_LOAD', 'FINE_STING', 'AIMING', 'VENOM_BLEED', 'PHASE_BANNER']) {
      assert.equal(unique.has(oos), false, `Out-of-scope entry present: ${oos}`);
    }
  });

  it('T04: supports(ritualType) truth table across valid, Rite, out-of-scope, and bad inputs', () => {
    for (const r of EXPECTED_RITUALS) {
      assert.equal(pack.supports(r), true, `supports(${r}) should be true`);
    }
    for (const rite of BANNED_RITES) {
      assert.equal(pack.supports(rite), false, `supports(${rite}) must be false`);
      assert.equal(pack.supports(rite.toLowerCase()), false);
      assert.equal(pack.supports(`  ${rite}  `), false);
    }
    for (const bad of ['CHAMBER_LOAD', 'FINE_STING', 'AIMING', 'VENOM_BLEED', 'PHASE_BANNER', '', null, undefined, 123, {}, 'toString', 'constructor', '__proto__']) {
      assert.equal(pack.supports(bad), false, `supports(${String(bad)}) must be false`);
    }
  });

  it('T05: Frozen export mutation guard throws TypeError in strict mode', () => {
    assert.throws(() => { pack.SUPPORTED_RITUALS.push('VISION'); }, TypeError);
    assert.throws(() => { pack.VERSION = '0.0.0'; }, TypeError);
  });
});

// ============================================================================
// Suite 2 — Banned Rites & Unknown Rituals Throw RangeError (T06–T12b)
// ============================================================================
describe('Suite 2 — Banned Rites & Unknown Rituals Throw RangeError', () => {
  const geom = makeGeom(VP_DESKTOP);
  const anchors = buildRotatedAnchors(VP_DESKTOP, 0);

  for (let i = 0; i < BANNED_RITES.length; i++) {
    const rite = BANNED_RITES[i];
    const id = `T${String(6 + i).padStart(2, '0')}`;
    it(`${id}: Banned Rite ${rite} throws RangeError on render() & getEyeMod() with 0 canvas writes`, () => {
      for (const variant of [rite, rite.toLowerCase(), ` ${rite} `]) {
        const ctx = createMockCtx(geom.width, geom.height);
        assert.throws(() => pack.render(variant, ctx, geom, anchors, { actor: 0, target: 1 }, 0.5), RangeError);
        assert.equal(ctx.rects.length, 0, `${variant} must write 0 rects before throwing`);
        assert.throws(() => pack.getEyeMod(variant, 0.5, geom, anchors, { actor: 0, target: 1 }), RangeError);
      }
    });
  }

  it('T12: Out-of-scope & unknown ritual names throw RangeError with 0 canvas writes', () => {
    for (const bad of ['CHAMBER_LOAD', 'FINE_STING', 'AIMING', 'VENOM_BLEED', 'PHASE_BANNER', 'UNKNOWN_RITUAL', '', null, undefined, 42]) {
      const ctx = createMockCtx(geom.width, geom.height);
      assert.throws(() => pack.render(bad, ctx, geom, anchors, { actor: 0, target: 1 }, 0.5), RangeError);
      assert.equal(ctx.rects.length, 0);
      assert.throws(() => pack.getEyeMod(bad, 0.5, geom, anchors, { actor: 0, target: 1 }), RangeError);
    }
  });

  it('T12b: Prototype pollution keys throw RangeError with 0 canvas writes', () => {
    for (const protoKey of ['toString', 'constructor', '__proto__', 'valueOf', 'hasOwnProperty']) {
      const ctx = createMockCtx(geom.width, geom.height);
      assert.throws(() => pack.render(protoKey, ctx, geom, anchors, { actor: 0, target: 1 }, 0.5), RangeError);
      assert.equal(ctx.rects.length, 0);
      assert.throws(() => pack.getEyeMod(protoKey, 0.5, geom, anchors, { actor: 0, target: 1 }), RangeError);
    }
  });
});

// ============================================================================
// Suite 3 — Strict anchorsById[String(id)] & Rotated-Seat Zero-Drift (T13–T19)
// ============================================================================
describe('Suite 3 — Strict anchorsById[String(id)] & Rotated-Seat Zero-Drift', () => {
  it('T13: All 5 rotations (you = 0..4) resolve exact seat.id anchors with 0px drift', () => {
    const geom = makeGeom(VP_DESKTOP);
    const targeted = ['CHALICE', 'SHOT_LIVE', 'SHOT_BLANK', 'OATH', 'TOLL', 'CONVERT', 'SOUL_CLAIMED', 'WINNER_JUDGMENT', 'TRADE_EXCHANGE'];
    for (let you = 0; you < 5; you++) {
      const anchors = buildRotatedAnchors(VP_DESKTOP, you);
      for (const ritual of targeted) {
        const actor = (you + 1) % 5;
        const target = you; // Directly tests bottom-left dock target for every rotation!
        const ctx = createMockCtx(geom.width, geom.height);
        const tel = pack.render(ritual, ctx, geom, anchors, defaultPayloadFor(ritual, actor, target), 0.55);
        const expTarget = anchors[String(target)];
        assert.ok(tel.targetAnchor, `${ritual} you=${you} missing targetAnchor`);
        const drift = Math.hypot(tel.targetAnchor.cx - expTarget.cx, tel.targetAnchor.cy - expTarget.cy);
        assert.equal(drift, 0, `${ritual} you=${you} target drift=${drift}`);
        if (ritual !== 'WINNER_JUDGMENT') {
          const expActor = anchors[String(actor)];
          assert.ok(tel.actorAnchor, `${ritual} you=${you} missing actorAnchor`);
          const aDrift = Math.hypot(tel.actorAnchor.cx - expActor.cx, tel.actorAnchor.cy - expActor.cy);
          assert.equal(aDrift, 0, `${ritual} you=${you} actor drift=${aDrift}`);
        }
      }
    }
  });

  it('T14: Shuffled / non-sequential / sparse string keys resolve exact anchors with 0px drift', () => {
    const geom = makeGeom(VP_DESKTOP);
    const sparse = buildRotatedAnchors(VP_DESKTOP, 7, [10, 3, 7, 1, 9]);
    const ctx = createMockCtx(geom.width, geom.height);
    const tel = pack.render('SHOT_LIVE', ctx, geom, sparse, { actor: 10, target: 7, damage: 1 }, 0.58);
    assert.equal(tel.actorAnchor.cx, sparse['10'].cx);
    assert.equal(tel.actorAnchor.cy, sparse['10'].cy);
    assert.equal(tel.targetAnchor.cx, sparse['7'].cx);
    assert.equal(tel.targetAnchor.cy, sparse['7'].cy);
    const hitTarget = ctx.rects.some((r) => rectsOverlap(r, sparse['7'].frameRect, 8));
    assert.equal(hitTarget, true, 'SHOT_LIVE must draw impact pixels on sparse target "7"');
  });

  it('T15: Array-index lookup prohibition — raw Array anchorsById never resolves by index', () => {
    const geom = makeGeom(VP_DESKTOP);
    const map = buildRotatedAnchors(VP_DESKTOP, 0);
    const rawArr = [map['0'], map['1'], map['2']];
    const ctx = createMockCtx(geom.width, geom.height);
    const tel = pack.render('OATH', ctx, geom, rawArr, { actor: 0, target: 1 }, 0.55);
    assert.equal(tel.actorAnchor, null);
    assert.equal(tel.targetAnchor, null);
  });

  it('T16: Missing seat ID never silently falls back to seat "0"', () => {
    const geom = makeGeom(VP_DESKTOP);
    const anchors = buildRotatedAnchors(VP_DESKTOP, 0);
    const ctx = createMockCtx(geom.width, geom.height);
    const tel = pack.render('OATH', ctx, geom, anchors, { actor: 0, target: 99 }, 0.55);
    assert.equal(tel.targetAnchor, null);
  });

  it('T17: board_art.js flashRect + center anchor compatibility resolves with 0px drift', () => {
    const geom = makeGeom(VP_DESKTOP);
    const anchors = Object.create(null);
    anchors['2'] = {
      flashRect: { x: 200, y: 140, w: 84, h: 84 },
      center: { x: 242, y: 182 }
    };
    anchors['4'] = {
      flashRect: { x: 960, y: 140, w: 84, h: 84 },
      center: { x: 1002, y: 182 }
    };
    const ctx = createMockCtx(geom.width, geom.height);
    const tel = pack.render('TOLL', ctx, geom, anchors, { actor: 2, target: 4 }, 0.60);
    assert.equal(tel.targetAnchor.cx, 1002);
    assert.equal(tel.targetAnchor.cy, 182);
    assert.deepEqual(tel.targetAnchor.frameRect, { x: 960, y: 140, w: 84, h: 84 });
  });

  it('T18: CHALICE beam connects Eye center to target frameRect across all 5 rotations (you = 0..4)', () => {
    const geom = makeGeom(VP_DESKTOP);
    for (let you = 0; you < 5; you++) {
      const anchors = buildRotatedAnchors(VP_DESKTOP, you);
      const target = you; // bottom-left dock
      const ctx = createMockCtx(geom.width, geom.height);
      pack.render('CHALICE', ctx, geom, anchors, { actor: (you + 2) % 5, target }, 0.55);
      const eyeBox = { x: geom.cx - 8, y: geom.cy - 8, w: 16, h: 16 };
      const nearEye = ctx.rects.some((r) => rectsOverlap(r, eyeBox, 0));
      const nearTarget = ctx.rects.some((r) => rectsOverlap(r, anchors[String(target)].frameRect, 12));
      assert.equal(nearEye, true, `CHALICE you=${you} must emanate from Eye center`);
      assert.equal(nearTarget, true, `CHALICE you=${you} must land on target frameRect`);
    }
  });

  it('T19: Target isolation across rotated seats (you = 3, ring seat 1 vs dock seat 3)', () => {
    const geom = makeGeom(VP_DESKTOP);
    const anchors = buildRotatedAnchors(VP_DESKTOP, 3);
    for (const ritual of ['OATH', 'TOLL', 'SOUL_CLAIMED']) {
      const ctxDock = createMockCtx(geom.width, geom.height);
      pack.render(ritual, ctxDock, geom, anchors, { actor: 1, target: 3 }, 0.62);
      const hitsDock = ctxDock.rects.some((r) => rectsOverlap(r, anchors['3'].frameRect, 10));
      assert.equal(hitsDock, true, `${ritual} targeting dock seat 3 must draw on seat 3`);

      const ctxRing = createMockCtx(geom.width, geom.height);
      pack.render(ritual, ctxRing, geom, anchors, { actor: 3, target: 1 }, 0.62);
      const hitsRing = ctxRing.rects.some((r) => rectsOverlap(r, anchors['1'].frameRect, 10));
      assert.equal(hitsRing, true, `${ritual} targeting ring seat 1 must draw on seat 1`);
      assert.notEqual(ctxDock.signature(), ctxRing.signature(), `${ritual} must differ when target moves from dock to ring`);
    }
  });
});

// ============================================================================
// Suite 4 — Strict 1-Bit Palette Law & Crimson Secrecy Gate (T20–T24)
// ============================================================================
describe('Suite 4 — Strict 1-Bit Palette Law & Crimson Secrecy Gate', () => {
  const geom = makeGeom(VP_DESKTOP);
  const anchors = buildRotatedAnchors(VP_DESKTOP, 0);

  it('T20: Strict 6-token palette purity (0.0% warm/gold, 0 #555/#777, 0 illegal pixels across 12 rituals x 5 phases)', () => {
    for (const ritual of EXPECTED_RITUALS) {
      for (const t of [0.05, 0.25, 0.55, 0.75, 0.92]) {
        const ctx = createMockCtx(geom.width, geom.height);
        pack.render(ritual, ctx, geom, anchors, defaultPayloadFor(ritual, 0, 2), t);
        assert.equal(ctx.warmArea, 0, `${ritual} t=${t} emitted warm/gold pixels`);
        assert.equal(ctx.illegalArea, 0, `${ritual} t=${t} emitted illegal palette pixels`);
      }
    }
  });

  it('T21: 0% crimson on all 7 monochrome rituals (+ TOLL & CONVERT) across all phases', () => {
    for (const ritual of ALL_MONO_9) {
      for (const t of [0.05, 0.25, 0.50, 0.65, 0.85]) {
        const ctx = createMockCtx(geom.width, geom.height);
        const tel = pack.render(ritual, ctx, geom, anchors, defaultPayloadFor(ritual, 0, 2), t);
        assert.equal(ctx.crimsonArea, 0, `${ritual} t=${t} emitted crimson pixels`);
        assert.equal(tel.crimsonUsed, false, `${ritual} t=${t} reported crimsonUsed !== false`);
      }
    }
    assert.equal(STRICT_MONO_7.every((r) => ALL_MONO_9.includes(r)), true);
  });

  it('T22: Lethal/blood rituals (SHOT_LIVE, VENOM, SOUL_CLAIMED) emit crimson at peak phase', () => {
    for (const ritual of CRIMSON_RITUALS) {
      const ctx = createMockCtx(geom.width, geom.height);
      const tel = pack.render(ritual, ctx, geom, anchors, defaultPayloadFor(ritual, 0, 2), 0.58);
      assert.ok(ctx.crimsonArea > 0, `${ritual} must emit crimson pixels at peak`);
      assert.equal(tel.crimsonUsed, true, `${ritual} must return crimsonUsed === true`);
    }
  });

  it('T23: getEyeMod() monochrome crimson lock — never returns state === "live" on monochrome rituals', () => {
    for (const ritual of ALL_MONO_9) {
      for (const t of [0.0, 0.15, 0.35, 0.55, 0.78, 1.0]) {
        const mod = pack.getEyeMod(ritual, t, geom, anchors, defaultPayloadFor(ritual, 0, 2));
        assert.notEqual(mod.state, 'live', `${ritual} t=${t} getEyeMod must not use "live" state`);
      }
    }
  });

  it('T24: SHOT_LIVE vs SHOT_BLANK visual & crimson separation at impact', () => {
    const ctxLive = createMockCtx(geom.width, geom.height);
    const ctxBlank = createMockCtx(geom.width, geom.height);
    const telLive = pack.render('SHOT_LIVE', ctxLive, geom, anchors, { actor: 0, target: 2, damage: 1 }, 0.58);
    const telBlank = pack.render('SHOT_BLANK', ctxBlank, geom, anchors, { actor: 0, target: 2, selfShot: false }, 0.58);
    assert.equal(telLive.crimsonUsed, true);
    assert.ok(ctxLive.crimsonArea > 0);
    assert.equal(telBlank.crimsonUsed, false);
    assert.equal(ctxBlank.crimsonArea, 0);
    assert.notEqual(ctxLive.signature(), ctxBlank.signature());
  });
});

// ============================================================================
// Suite 5 — Secrecy Payload Invariance (T25–T28)
// ============================================================================
describe('Suite 5 — Secrecy Payload Invariance (Zero Public Leaks)', () => {
  const geom = makeGeom(VP_DESKTOP);
  const anchors = buildRotatedAnchors(VP_DESKTOP, 0);

  it('T25: PURGE live vs blank vs null pixel-exact & getEyeMod invariance (targetAnchor === null)', () => {
    const payloads = [
      { actor: 2, target: 4, ejected: 'LIVE', shell: 'LIVE', live: true, private: true, you: { ejected: 'LIVE' } },
      { actor: 2, ejected: 'BLANK', shell: 'BLANK', live: false, private: true, you: { ejected: 'BLANK' } },
      { actor: 2, ejected: null, private: false }
    ];
    for (const t of [0.15, 0.45, 0.65, 0.90]) {
      const sigs = [];
      const mods = [];
      for (const p of payloads) {
        const ctx = createMockCtx(geom.width, geom.height);
        const tel = pack.render('PURGE', ctx, geom, anchors, p, t);
        assert.equal(ctx.crimsonArea, 0);
        assert.equal(tel.crimsonUsed, false);
        assert.equal(tel.targetAnchor, null, 'PURGE must return targetAnchor === null');
        sigs.push(ctx.signature());
        mods.push(pack.getEyeMod('PURGE', t, geom, anchors, p));
      }
      assert.equal(sigs[0], sigs[1], `PURGE t=${t} LIVE vs BLANK pixel diff`);
      assert.equal(sigs[0], sigs[2], `PURGE t=${t} LIVE vs null pixel diff`);
      assert.deepEqual(mods[0], mods[1]);
      assert.deepEqual(mods[0], mods[2]);
    }
  });

  it('T26: OMEN scan-count, allLive & injected target pixel-exact & getEyeMod invariance', () => {
    const payloads = [
      { actor: 1, target: 4, scan: { live: 2, of: 2 }, liveCount: 2, allLive: true, private: true },
      { actor: 1, scan: { live: 0, of: 2 }, liveCount: 0, allLive: false, private: true },
      { actor: 1, scan: null, allLive: false, private: false }
    ];
    for (const t of [0.15, 0.45, 0.65, 0.90]) {
      const sigs = [];
      const mods = [];
      for (const p of payloads) {
        const ctx = createMockCtx(geom.width, geom.height);
        const tel = pack.render('OMEN', ctx, geom, anchors, p, t);
        assert.equal(ctx.crimsonArea, 0);
        assert.equal(tel.crimsonUsed, false);
        assert.equal(tel.targetAnchor, null, 'OMEN must return targetAnchor === null');
        sigs.push(ctx.signature());
        mods.push(pack.getEyeMod('OMEN', t, geom, anchors, p));
      }
      assert.equal(sigs[0], sigs[1], `OMEN t=${t} allLive vs 0-live pixel diff`);
      assert.equal(sigs[0], sigs[2], `OMEN t=${t} allLive vs null pixel diff`);
      assert.deepEqual(mods[0], mods[1]);
      assert.deepEqual(mods[0], mods[2]);
    }
  });

  it('T27: SHOT_BLANK selfShot Relic-identity & getEyeMod invariance while differing from non-selfShot', () => {
    const selfPayloads = [
      { actor: 3, target: 3, selfShot: true, bonus: true, drawnItem: 'PASSPORT', received: 'CHALICE', you: { received: 'CHALICE' } },
      { actor: 3, target: 3, selfShot: true, bonus: false, drawnItem: 'POISON', received: 'VENOM', you: { received: 'VENOM' } },
      { actor: 3, target: 3, selfShot: true, received: null }
    ];
    for (const t of [0.20, 0.55, 0.72]) {
      const sigs = [];
      const mods = [];
      for (const p of selfPayloads) {
        const ctx = createMockCtx(geom.width, geom.height);
        const tel = pack.render('SHOT_BLANK', ctx, geom, anchors, p, t);
        assert.equal(ctx.crimsonArea, 0);
        assert.equal(tel.crimsonUsed, false);
        sigs.push(ctx.signature());
        mods.push(pack.getEyeMod('SHOT_BLANK', t, geom, anchors, p));
      }
      assert.equal(sigs[0], sigs[1], `SHOT_BLANK t=${t} leaked Relic identity`);
      assert.equal(sigs[0], sigs[2], `SHOT_BLANK t=${t} leaked null vs Relic draw`);
      assert.deepEqual(mods[0], mods[1]);
      assert.deepEqual(mods[0], mods[2]);
    }
    const ctxSelf = createMockCtx(geom.width, geom.height);
    const ctxOther = createMockCtx(geom.width, geom.height);
    pack.render('SHOT_BLANK', ctxSelf, geom, anchors, { actor: 3, target: 3, selfShot: true }, 0.62);
    pack.render('SHOT_BLANK', ctxOther, geom, anchors, { actor: 3, target: 1, selfShot: false }, 0.62);
    assert.notEqual(ctxSelf.signature(), ctxOther.signature());
  });

  it('T28: TRADE_EXCHANGE items/bluff payload invariance', () => {
    for (const t of [0.25, 0.55, 0.80]) {
      const ctxA = createMockCtx(geom.width, geom.height);
      const ctxB = createMockCtx(geom.width, geom.height);
      const telA = pack.render('TRADE_EXCHANGE', ctxA, geom, anchors, { actor: 0, target: 4, items: { give: ['PASSPORT'], want: ['WARRANT'] } }, t);
      const telB = pack.render('TRADE_EXCHANGE', ctxB, geom, anchors, { actor: 0, target: 4, items: null }, t);
      assert.equal(ctxA.crimsonArea, 0);
      assert.equal(telA.crimsonUsed, false);
      assert.equal(telB.crimsonUsed, false);
      assert.equal(ctxA.signature(), ctxB.signature());
    }
  });
});

// ============================================================================
// Suite 6 — Forbidden Canvas2D APIs & Integer Grid Enforcement (T29–T32)
// ============================================================================
describe('Suite 6 — Forbidden Canvas2D APIs & Integer Grid Enforcement', () => {
  const geom = makeGeom(VP_DESKTOP);
  const anchors = buildRotatedAnchors(VP_DESKTOP, 0);

  it('T29: Zero forbidden Canvas2D methods across all 12 rituals x 5 phases', () => {
    for (const ritual of EXPECTED_RITUALS) {
      for (const t of [0.05, 0.25, 0.55, 0.75, 0.92]) {
        const ctx = createMockCtx(geom.width, geom.height);
        pack.render(ritual, ctx, geom, anchors, defaultPayloadFor(ritual, 0, 2), t);
        assert.equal(ctx.forbiddenCalls.length, 0, `${ritual} t=${t} called forbidden APIs: ${JSON.stringify(ctx.forbiddenCalls)}`);
      }
    }
  });

  it('T30: Zero forbidden Canvas2D state mutations (globalAlpha < 1, shadowBlur > 0, filter)', () => {
    for (const ritual of EXPECTED_RITUALS) {
      for (const t of [0.05, 0.25, 0.55, 0.75, 0.92]) {
        const ctx = createMockCtx(geom.width, geom.height);
        pack.render(ritual, ctx, geom, anchors, defaultPayloadFor(ritual, 0, 2), t);
        assert.equal(ctx.stateViolations.length, 0, `${ritual} t=${t} state violations: ${JSON.stringify(ctx.stateViolations)}`);
      }
    }
  });

  it('T31: Strict integer fillRect grid across all 12 rituals x 5 phases', () => {
    for (const ritual of EXPECTED_RITUALS) {
      for (const t of [0.05, 0.25, 0.55, 0.75, 0.92]) {
        const ctx = createMockCtx(geom.width, geom.height);
        pack.render(ritual, ctx, geom, anchors, defaultPayloadFor(ritual, 0, 2), t);
        assert.equal(ctx.nonIntegerCalls, 0, `${ritual} t=${t} had non-integer fillRect calls`);
      }
    }
  });

  it('T32: Explicit imageSmoothingEnabled = false and globalAlpha === 1 on every render()', () => {
    for (const ritual of EXPECTED_RITUALS) {
      const ctx = createMockCtx(geom.width, geom.height);
      pack.render(ritual, ctx, geom, anchors, defaultPayloadFor(ritual, 0, 2), 0.55);
      assert.equal(ctx.sawImageSmoothingFalse, true, `${ritual} did not set imageSmoothingEnabled = false`);
      assert.equal(ctx.globalAlpha, 1);
    }
  });
});

// ============================================================================
// Suite 7 — Zero Clipping, Non-Vacuous Output & 6-Viewport Scaling (T33–T36)
// ============================================================================
describe('Suite 7 — Zero Clipping, Non-Vacuous Output & 6-Viewport Scaling', () => {
  it('T33: Zero clipping across all 6 viewports x 12 rituals x rotated dock targets x 3 phases', () => {
    for (const vp of VIEWPORTS) {
      const geom = makeGeom(vp);
      for (const you of [0, 2]) {
        const anchors = buildRotatedAnchors(vp, you);
        for (const ritual of EXPECTED_RITUALS) {
          for (const t of [0.25, 0.55, 0.85]) {
            const ctx = createMockCtx(vp.width, vp.height);
            const tel = pack.render(ritual, ctx, geom, anchors, defaultPayloadFor(ritual, (you + 1) % 5, you), t);
            assert.equal(ctx.clipViolations.length, 0, `Clip violation ${vp.name} ${ritual} you=${you} t=${t}: ${JSON.stringify(ctx.clipViolations[0])}`);
            assert.ok(tel.bounds.x >= 0, `${vp.name} ${ritual} bounds.x < 0`);
            assert.ok(tel.bounds.y >= 0, `${vp.name} ${ritual} bounds.y < 0`);
            assert.ok(tel.bounds.x + tel.bounds.w <= vp.width, `${vp.name} ${ritual} bounds right overflow`);
            assert.ok(tel.bounds.y + tel.bounds.h <= vp.height, `${vp.name} ${ritual} bounds bottom overflow`);
          }
        }
      }
    }
  });

  it('T34: Non-vacuous rendering across all 12 rituals x 6 viewports at peak tNorm = 0.55', () => {
    for (const vp of VIEWPORTS) {
      const geom = makeGeom(vp);
      const anchors = buildRotatedAnchors(vp, 0);
      for (const ritual of EXPECTED_RITUALS) {
        const ctx = createMockCtx(vp.width, vp.height);
        const tel = pack.render(ritual, ctx, geom, anchors, defaultPayloadFor(ritual, 0, 2), 0.55);
        assert.ok(ctx.rects.length >= 4, `Vacuous render on ${vp.name} ${ritual}: ${ctx.rects.length} rects`);
        assert.ok(tel.bounds.w > 0 && tel.bounds.h > 0, `Empty bounds on ${vp.name} ${ritual}`);
      }
    }
  });

  it('T35: Proportional multi-scale sizing (1920x1080 > 375x667) for seat-anchored motif bounds', () => {
    const gMob = makeGeom(VP_MOBILE);
    const aMob = buildRotatedAnchors(VP_MOBILE, 0);
    const gWide = makeGeom(VP_WIDE);
    const aWide = buildRotatedAnchors(VP_WIDE, 0);

    for (const ritual of ['OATH', 'TOLL', 'SHOT_LIVE', 'SOUL_CLAIMED', 'OMEN']) {
      const ctxMob = createMockCtx(gMob.width, gMob.height);
      const ctxWide = createMockCtx(gWide.width, gWide.height);
      const payload = ritual === 'OMEN' ? { actor: 2 } : defaultPayloadFor(ritual, 0, 2);
      pack.render(ritual, ctxMob, gMob, aMob, payload, 0.58);
      pack.render(ritual, ctxWide, gWide, aWide, payload, 0.58);
      const bMob = localBoundsAround(ctxMob.rects, aMob['2'].frameRect, 48);
      const bWide = localBoundsAround(ctxWide.rects, aWide['2'].frameRect, 96);
      assert.ok(bWide.w > bMob.w, `${ritual} wide local bounds.w (${bWide.w}) should exceed mobile (${bMob.w})`);
      assert.ok(bWide.h > bMob.h, `${ritual} wide local bounds.h (${bWide.h}) should exceed mobile (${bMob.h})`);
    }
  });

  it('T36: tNorm boundary clamping (-0.5, 1.5, NaN) & pure stateless determinism', () => {
    const geom = makeGeom(VP_DESKTOP);
    const anchors = buildRotatedAnchors(VP_DESKTOP, 0);
    const ctxNeg = createMockCtx(geom.width, geom.height);
    const ctxZero = createMockCtx(geom.width, geom.height);
    pack.render('CHALICE', ctxNeg, geom, anchors, { actor: 0, target: 2 }, -0.5);
    pack.render('CHALICE', ctxZero, geom, anchors, { actor: 0, target: 2 }, 0);
    assert.equal(ctxNeg.signature(), ctxZero.signature());

    const ctxOver = createMockCtx(geom.width, geom.height);
    const ctxOne = createMockCtx(geom.width, geom.height);
    pack.render('CHALICE', ctxOver, geom, anchors, { actor: 0, target: 2 }, 1.5);
    pack.render('CHALICE', ctxOne, geom, anchors, { actor: 0, target: 2 }, 1);
    assert.equal(ctxOver.signature(), ctxOne.signature());

    const ctxNan = createMockCtx(geom.width, geom.height);
    assert.doesNotThrow(() => pack.render('CHALICE', ctxNan, geom, anchors, { actor: 0, target: 2 }, NaN));

    const ctxRun1 = createMockCtx(geom.width, geom.height);
    const ctxRun2 = createMockCtx(geom.width, geom.height);
    pack.render('SHOT_LIVE', ctxRun1, geom, anchors, { actor: 0, target: 2, damage: 2 }, 0.58);
    pack.render('SHOT_LIVE', ctxRun2, geom, anchors, { actor: 0, target: 2, damage: 2 }, 0.58);
    assert.equal(ctxRun1.signature(), ctxRun2.signature());
  });
});

// ============================================================================
// Suite 8 — getEyeMod Contract, Ranges & Telemetry Schema (T37–T43)
// ============================================================================
describe('Suite 8 — getEyeMod Contract, Ranges & Telemetry Schema', () => {
  const geom = makeGeom(VP_DESKTOP);
  const anchors = buildRotatedAnchors(VP_DESKTOP, 0);
  const VALID_STATES = new Set(['idle', 'watchful', 'live', 'judgment']);

  it('T37: getEyeMod exact 7-key schema & strict value ranges across 12 rituals x 6 phases', () => {
    for (const ritual of EXPECTED_RITUALS) {
      for (const t of [0.0, 0.12, 0.35, 0.55, 0.78, 1.0]) {
        const mod = pack.getEyeMod(ritual, t, geom, anchors, defaultPayloadFor(ritual, 0, 2));
        assert.ok(VALID_STATES.has(mod.state), `${ritual} t=${t} invalid state: ${mod.state}`);
        assert.ok(typeof mod.open === 'number' && mod.open >= 0 && mod.open <= 1.06, `${ritual} t=${t} open out of range: ${mod.open}`);
        assert.ok(typeof mod.gazeX === 'number' && mod.gazeX >= -1 && mod.gazeX <= 1, `${ritual} t=${t} gazeX out of range: ${mod.gazeX}`);
        assert.ok(typeof mod.gazeY === 'number' && mod.gazeY >= -1 && mod.gazeY <= 1, `${ritual} t=${t} gazeY out of range: ${mod.gazeY}`);
        assert.ok(typeof mod.pupilScale === 'number' && mod.pupilScale >= 0.55 && mod.pupilScale <= 1.30, `${ritual} t=${t} pupilScale out of [0.55,1.30]: ${mod.pupilScale}`);
        assert.ok(typeof mod.sunburstScale === 'number' && mod.sunburstScale >= 0.40 && mod.sunburstScale <= 1.25, `${ritual} t=${t} sunburstScale out of range: ${mod.sunburstScale}`);
        assert.ok(Number.isInteger(mod.irisTickCount) && mod.irisTickCount >= 0 && mod.irisTickCount <= 24, `${ritual} t=${t} irisTickCount invalid: ${mod.irisTickCount}`);
      }
    }
  });

  it('T38: CHALICE Act 1 (0.00-0.22) Eye gather vs Act 2-3 (0.22-0.82) beam & target crest', () => {
    const modAct1 = pack.getEyeMod('CHALICE', 0.12, geom, anchors, { actor: 0, target: 2 });
    const modAct2 = pack.getEyeMod('CHALICE', 0.55, geom, anchors, { actor: 0, target: 2 });
    assert.notEqual(modAct1.state, 'live');
    assert.notEqual(modAct2.state, 'live');
    assert.ok(modAct1.pupilScale >= 0.55 && modAct1.pupilScale <= 1.30);

    const ctxAct1 = createMockCtx(geom.width, geom.height);
    const ctxAct2 = createMockCtx(geom.width, geom.height);
    pack.render('CHALICE', ctxAct1, geom, anchors, { actor: 0, target: 2 }, 0.12);
    pack.render('CHALICE', ctxAct2, geom, anchors, { actor: 0, target: 2 }, 0.55);

    const eyeBox = { x: geom.cx - 40, y: geom.cy - 40, w: 80, h: 80 };
    assert.equal(ctxAct1.rects.some((r) => rectsOverlap(r, eyeBox, 0)), true, 'CHALICE Act 1 must gather near Eye');
    assert.equal(ctxAct2.rects.some((r) => rectsOverlap(r, anchors['2'].frameRect, 12)), true, 'CHALICE Act 2 must reach target frameRect');
    assert.ok(ctxAct2.rects.length > ctxAct1.rects.length, 'CHALICE Act 2 beam should draw more geometry than Act 1 gather');
  });

  it('T39: getEyeMod gaze vector tracks rotated target quadrant across you = 0..4', () => {
    for (let you = 0; you < 5; you++) {
      const rotAnchors = buildRotatedAnchors(VP_DESKTOP, you);
      const target = you; // bottom-left dock (x < geom.cx, y > geom.cy)
      const mod = pack.getEyeMod('SHOT_LIVE', 0.50, geom, rotAnchors, { actor: (you + 1) % 5, target });
      const dx = rotAnchors[String(target)].cx - geom.cx;
      const dy = rotAnchors[String(target)].cy - geom.cy;
      assert.equal(Math.sign(mod.gazeX), Math.sign(dx), `you=${you} gazeX sign mismatch`);
      assert.equal(Math.sign(mod.gazeY), Math.sign(dy), `you=${you} gazeY sign mismatch`);
    }
  });

  it('T40: render() telemetry schema & payload aliases (CHALICE self-heal, WINNER_JUDGMENT winner, VENOM bleed)', () => {
    const ctxCh = createMockCtx(geom.width, geom.height);
    const telCh = pack.render('CHALICE', ctxCh, geom, anchors, { actor: 2 }, 0.55);
    assert.equal(telCh.ritualType, 'CHALICE');
    assert.equal(telCh.targetAnchor.cx, anchors['2'].cx);
    assert.equal(telCh.crimsonUsed, false);

    const ctxWin = createMockCtx(geom.width, geom.height);
    const telWin = pack.render('WINNER_JUDGMENT', ctxWin, geom, anchors, { winner: 4 }, 0.55);
    assert.equal(telWin.ritualType, 'WINNER_JUDGMENT');
    assert.equal(telWin.targetAnchor.cx, anchors['4'].cx);
    assert.equal(telWin.crimsonUsed, false);

    const ctxVen = createMockCtx(geom.width, geom.height);
    const telVen = pack.render('VENOM', ctxVen, geom, anchors, { actor: 1, bleed: true, target: 3 }, 0.58);
    assert.equal(telVen.ritualType, 'VENOM');
    assert.equal(telVen.targetAnchor.cx, anchors['3'].cx);
    assert.equal(telVen.crimsonUsed, true);
  });

  it('T41: OATH preserves clear portrait interior (0 interior overlap over central 56% of target frameRect)', () => {
    const ctx = createMockCtx(geom.width, geom.height);
    const tel = pack.render('OATH', ctx, geom, anchors, { actor: 0, target: 2 }, 0.62);
    assert.equal(tel.crimsonUsed, false);
    assert.equal(ctx.crimsonArea, 0);
    const fr = anchors['2'].frameRect;
    const insetX = Math.round(fr.w * 0.22);
    const insetY = Math.round(fr.h * 0.22);
    const innerCore = { x: fr.x + insetX, y: fr.y + insetY, w: fr.w - 2 * insetX, h: fr.h - 2 * insetY };
    const interiorHits = ctx.rects.filter((r) => rectsOverlap(r, innerCore, 0));
    assert.equal(interiorHits.length, 0, `OATH must leave portrait center clear, found ${interiorHits.length} interior rects`);
  });

  it('T42: TOLL vs OATH silhouette separation & clear portrait interior on TOLL', () => {
    const ctxOath = createMockCtx(geom.width, geom.height);
    const ctxToll = createMockCtx(geom.width, geom.height);
    const telToll = pack.render('TOLL', ctxToll, geom, anchors, { actor: 0, target: 2 }, 0.66);
    pack.render('OATH', ctxOath, geom, anchors, { actor: 0, target: 2 }, 0.66);
    assert.equal(telToll.crimsonUsed, false);
    assert.equal(ctxToll.crimsonArea, 0);
    assert.notEqual(ctxToll.signature(), ctxOath.signature(), 'TOLL and OATH must have distinct silhouettes');
    const fr = anchors['2'].frameRect;
    const insetX = Math.round(fr.w * 0.22);
    const insetY = Math.round(fr.h * 0.22);
    const innerCore = { x: fr.x + insetX, y: fr.y + insetY, w: fr.w - 2 * insetX, h: fr.h - 2 * insetY };
    const interiorHits = ctxToll.rects.filter((r) => rectsOverlap(r, innerCore, 0));
    assert.equal(interiorHits.length, 0, `TOLL must leave portrait center clear, found ${interiorHits.length} interior rects`);
  });

  it('T43: Arming VENOM ({ actor: 2 }) returns targetAnchor === null and actorAnchor === seat 2', () => {
    const ctx = createMockCtx(geom.width, geom.height);
    const tel = pack.render('VENOM', ctx, geom, anchors, { actor: 2 }, 0.58);
    assert.equal(tel.actorAnchor.id, 2);
    assert.equal(tel.targetAnchor, null);
    assert.equal(tel.crimsonUsed, true);
    assert.ok(ctx.crimsonArea > 0);
  });
});
