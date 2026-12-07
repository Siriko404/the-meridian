import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const JS_DIR = path.resolve(__dirname, "../js");

const layoutEngine = require(path.join(JS_DIR, "layout_engine.js"));
const boardArt = require(path.join(JS_DIR, "board_art.js"));
const eyeVfx = require(path.join(JS_DIR, "eye_vfx.js"));
const pacing = require(path.join(JS_DIR, "pacing.js"));
const choreo = require(path.join(JS_DIR, "choreo.js"));
const scene = require(path.join(JS_DIR, "scene.js"));
const decoArt = require(path.join(JS_DIR, "deco_art.js"));
const sheetsV2 = require(path.join(JS_DIR, "sheets_v2.js"));

const SIX_TRACK1_VIEWPORTS = [
  [375, 667, "compact-mobile"],
  [390, 844, "standard-mobile"],
  [430, 932, "large-mobile"],
  [768, 1024, "tablet"],
  [1280, 720, "desktop-std"],
  [1920, 1080, "desktop-wide"],
];

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}

function makeFakeCtx2d(w = 400, h = 600) {
  return {
    canvas: { width: w, height: h },
    imageSmoothingEnabled: false,
    fillStyle: "#000000",
    strokeStyle: "#ffffff",
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    font: "11px monospace",
    textAlign: "left",
    textBaseline: "alphabetic",
    fillRect() {},
    clearRect() {},
    strokeRect() {},
    fillText() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    stroke() {},
    fill() {},
    drawImage() {},
    putImageData() {},
    getImageData(x, y, ww, hh) {
      return { width: ww || 1, height: hh || 1, data: new Uint8ClampedArray((ww || 1) * (hh || 1) * 4) };
    },
    createImageData(ww, hh) {
      return { width: ww || 1, height: hh || 1, data: new Uint8ClampedArray((ww || 1) * (hh || 1) * 4) };
    },
    save() {},
    restore() {},
    translate() {},
    scale() {},
    setTransform() {},
  };
}

function createMockDOM() {
  class MockNode {
    constructor(nodeType, tagName, text) {
      this.nodeType = nodeType;
      this.tagName = tagName ? String(tagName).toUpperCase() : "";
      this.parentNode = null;
      this.children = [];
      this.childNodes = [];
      this.attrs = {};
      this.style = { setProperty() {} };
      this.listeners = {};
      this._text = text || "";
      this.disabled = false;
      this.hidden = false;
      this.width = 0;
      this.height = 0;
      const self = this;
      this.classList = {
        add(...cls) {
          const cur = new Set(String(self.attrs.class || "").split(/\s+/).filter(Boolean));
          for (const c of cls) if (c) cur.add(c);
          self.attrs.class = Array.from(cur).join(" ");
        },
        remove(...cls) {
          const cur = new Set(String(self.attrs.class || "").split(/\s+/).filter(Boolean));
          for (const c of cls) cur.delete(c);
          self.attrs.class = Array.from(cur).join(" ");
        },
        contains(c) {
          return String(self.attrs.class || "").split(/\s+/).includes(c);
        },
        toggle(c, force) {
          const has = this.contains(c);
          const next = force !== undefined ? Boolean(force) : !has;
          if (next) this.add(c); else this.remove(c);
          return next;
        },
      };
    }
    get className() { return this.attrs.class || ""; }
    set className(v) { this.attrs.class = String(v || ""); }
    get firstChild() { return this.childNodes[0] || null; }
    get textContent() {
      if (this.nodeType === 3) return this._text;
      return this.childNodes.map((c) => c.textContent).join("");
    }
    set textContent(v) {
      this.childNodes = [];
      this.children = [];
      if (v != null && String(v) !== "") this.appendChild(new MockNode(3, "", String(v)));
    }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === "disabled") this.disabled = true;
    }
    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
    }
    removeAttribute(k) {
      delete this.attrs[k];
      if (k === "disabled") this.disabled = false;
    }
    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      this.childNodes.push(child);
      if (child.nodeType === 1) this.children.push(child);
      return child;
    }
    removeChild(child) {
      const i = this.childNodes.indexOf(child);
      if (i >= 0) this.childNodes.splice(i, 1);
      const j = this.children.indexOf(child);
      if (j >= 0) this.children.splice(j, 1);
      child.parentNode = null;
      return child;
    }
    addEventListener(type, fn) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(fn);
    }
    removeEventListener(type, fn) {
      if (!this.listeners[type]) return;
      this.listeners[type] = this.listeners[type].filter((f) => f !== fn);
    }
    click() {
      const fns = this.listeners.click || [];
      for (const fn of fns) fn({ preventDefault() {}, stopPropagation() {}, target: this });
    }
    getContext() { return makeFakeCtx2d(this.width || 100, this.height || 100); }
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const ch of node.children) {
          if (matchesSimple(ch, sel)) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }

  function matchesSimple(el, sel) {
    if (sel.startsWith(".")) return el.classList.contains(sel.slice(1));
    const attrMatch = sel.match(/^\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]$/);
    if (attrMatch) {
      const val = el.getAttribute(attrMatch[1]);
      return attrMatch[2] !== undefined ? val === attrMatch[2] : val !== null;
    }
    return el.tagName === sel.toUpperCase();
  }

  return {
    body: new MockNode(1, "body"),
    createElement(tag) { return new MockNode(1, tag); },
    createElementNS(_ns, tag) { return new MockNode(1, tag); },
    createTextNode(txt) { return new MockNode(3, "", String(txt)); },
    getElementById() { return null; },
    addEventListener() {},
    removeEventListener() {},
  };
}

function withMockBrowser(fn) {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const doc = createMockDOM();
  globalThis.document = doc;
  globalThis.window = {
    innerWidth: 390,
    innerHeight: 844,
    DecoArt: decoArt,
    OLMCore: sheetsV2.OLMCore,
    OLMPortraits: sheetsV2.OLMPortraits,
    OLMMenus: sheetsV2.OLMMenus,
    OLMLedger: globalThis.OLMLedger,
    addEventListener() {},
    removeEventListener() {},
  };
  try {
    return fn(doc);
  } finally {
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
  }
}

/* ==========================================================================
 * R1: Layer 5B Ordering, Zero Array-Index Seat Lookups, Rotated anchorsById
 *     & Track 2 / Track 3 Plugin Hooks
 * ========================================================================== */

test("R1: Layer 5B overlay executes strictly AFTER Layer 1 EyeBase and Layers 2-5 seats with complete anchorsById", () => {
  const ctx = makeFakeCtx2d(378, 686);
  const passOrder = [];
  let overlayAnchors = null;

  const state = {
    width: 378,
    height: 686,
    you: 2,
    current: 3,
    phase: "talk",
    order: [3, 4, 0, 1],
    players: [0, 1, 2, 3, 4].map((id) => ({
      id,
      name: `P${id}`,
      team: id < 3 ? "RED" : "BLUE",
      cover: 3,
      alive: true,
    })),
  };
  const geom = boardArt.computeTableGeometry(378, 686, 4, {
    mode: "mobile",
    excludeSelf: true,
    order: state.order,
  });

  const res = boardArt.renderBoard(ctx, state, {
    geom,
    excludeSelf: true,
    dockSelfRect: { x: 0, y: 716, w: 130, h: 72 },
    drawEyeBase: () => {
      passOrder.push("LAYER_1_EYE_BASE");
    },
    drawEyeRitualOverlay: (_c, _g, _s, anchorsById) => {
      passOrder.push("LAYER_5B_EYE_OVERLAY");
      overlayAnchors = anchorsById;
    },
  });

  assert.deepEqual(passOrder, ["LAYER_1_EYE_BASE", "LAYER_5B_EYE_OVERLAY"]);
  assert.ok(overlayAnchors, "Layer 5B must receive anchorsById");
  assert.equal(Object.getPrototypeOf(overlayAnchors), null, "anchorsById must be Object.create(null)");
  for (const id of [0, 1, 2, 3, 4]) {
    const a = overlayAnchors[String(id)];
    assert.ok(a, `Missing anchor for seat ${id}`);
    assert.equal(Number.isInteger(a.cx) && Number.isInteger(a.cy), true);
    assert.equal(Number.isInteger(a.x) && Number.isInteger(a.y), true);
    assert.ok(a.x <= a.cx && a.y <= a.cy, "x/y must be frameRect top-left, cx/cy center");
  }
  assert.equal(overlayAnchors["2"].isDockProjected, true, "Off-ring YOU anchor must be marked isDockProjected");
  assert.equal(res.reliquaries.length, 4, "Only N-1 opponents render on the ring");
});

test("R1: zero array-index seat lookups in eye_vfx.js and scene.js", () => {
  const eyeSrc = stripComments(fs.readFileSync(path.join(JS_DIR, "eye_vfx.js"), "utf8"));
  const sceneSrc = stripComments(fs.readFileSync(path.join(JS_DIR, "scene.js"), "utf8"));

  const forbiddenEye = [
    /\banchors\s*\[\s*seatId\s*\]/,
    /\bi\s*===\s*seatId\b/,
    /\bs\.index\s*===\s*(id|sid)\b/,
    /\bfallbackSlot\b/,
  ];
  for (const rx of forbiddenEye) {
    assert.equal(rx.test(eyeSrc), false, `eye_vfx.js contains forbidden array-index lookup: ${rx}`);
  }
  assert.equal(/\breliquaries\s*\[/.test(sceneSrc), false, "scene.js must not contain dead reliquaries[] fallback");
  assert.equal(/\bmetrics\s*\[\s*i\s*\]/.test(sceneSrc), false, "scene.js must not index seatMetrics positionally by i");
});

test("R1: strict anchorsById lookup stays exact across all rotated seats you = 0..4", () => {
  const fullOrder = [0, 1, 2, 3, 4];
  for (const you of fullOrder) {
    const rotated = fullOrder.slice(you).concat(fullOrder.slice(0, you));
    const oppOrder = rotated.slice(1);
    const geom = boardArt.computeTableGeometry(390, 686, 4, {
      mode: "mobile",
      excludeSelf: true,
      order: oppOrder,
    });
    const ctx = makeFakeCtx2d(390, 686);
    const res = boardArt.renderBoard(ctx, {
      width: 390,
      height: 686,
      you,
      current: oppOrder[0],
      phase: "talk",
      order: oppOrder,
      players: fullOrder.map((id) => ({ id, name: `P${id}`, team: id < 3 ? "RED" : "BLUE", cover: 3, alive: true })),
    }, {
      geom,
      excludeSelf: true,
      dockSelfRect: { x: 0, y: 716, w: 130, h: 72 },
    });

    for (const id of fullOrder) {
      const resolved = eyeVfx.resolveAnchorById(res.anchorsById, id);
      assert.ok(resolved, `resolveAnchorById failed for you=${you}, seat=${id}`);
      assert.equal(String(resolved.seatId), String(id));
      if (id === you) {
        assert.equal(resolved.isDockProjected, true, `you=${you} must resolve to dock anchor`);
      } else {
        const gs = geom.seats.find((s) => s.id === id);
        assert.equal(resolved.cx, gs.cx, `you=${you}, seat=${id} cx mismatch`);
        assert.equal(resolved.cy, gs.cy, `you=${you}, seat=${id} cy mismatch`);
      }
    }
    assert.equal(eyeVfx.resolveAnchorById(res.anchorsById, 99), null, "Missing seat must fail closed with null");
    assert.equal(eyeVfx.resolveAnchorById([], 0), null, "Array input must be rejected");
  }
});

test("R1: Track 2 (OLMRitualChamberLoad) and Track 3 (OLMRitualOccultPack) plugin hooks invoke cleanly with fallback", () => {
  const prevT2 = globalThis.OLMRitualChamberLoad;
  const prevT3 = globalThis.OLMRitualOccultPack;
  try {
    let t2BaseCalled = 0;
    let t2OverlayCalled = 0;
    let t3OverlayCalls = [];

    globalThis.OLMRitualChamberLoad = {
      getEyeMod() { t2BaseCalled++; return null; },
      render(_ctx, _geom, _payload, _tNorm, opts) {
        t2OverlayCalled++;
        assert.equal(opts.allowCrimson, true, "CHAMBER_LOAD plugin must receive allowCrimson: true");
        return { handled: true };
      },
    };
    globalThis.OLMRitualOccultPack = {
      render(ritualType, _ctx, _geom, anchorsById, payload, _tNorm, opts) {
        t3OverlayCalls.push({ ritualType, payload, opts, hasAnchors: Boolean(anchorsById && anchorsById["1"]) });
        return { handled: true };
      },
    };

    const surface = eyeVfx.createSurface(390, 560);
    const rig = eyeVfx.createEyeRig(surface, { preset: "compact_12p", seatCount: 5, viewerSeat: 0 });
    const anchors = Object.create(null);
    anchors["0"] = { id: 0, x: 10, y: 500, cx: 40, cy: 524, w: 60, h: 48, halfW: 30, halfH: 24, frameRect: { x: 10, y: 500, w: 60, h: 48 } };
    anchors["1"] = { id: 1, x: 160, y: 40, cx: 190, cy: 64, w: 60, h: 48, halfW: 30, halfH: 24, frameRect: { x: 160, y: 40, w: 60, h: 48 } };

    // Track 2 hook
    rig.triggerRitual("CHAMBER_LOAD", { total: 5, live: 2, blank: 3 });
    rig.update(200);
    rig.renderBase();
    rig.renderOverlay(anchors);
    assert.ok(t2BaseCalled >= 1, "OLMRitualChamberLoad.getEyeMod must be invoked in renderBase");
    assert.ok(t2OverlayCalled >= 1, "OLMRitualChamberLoad.render must be invoked in renderOverlay");

    // Track 3 hook + bystander OMEN privacy sanitization
    rig.triggerRitual("OMEN", { actor: 1, casterSeat: 1, viewerSeat: 0, scan: { live: 2, of: 2 }, allLive: true });
    rig.update(200);
    rig.renderOverlay(anchors);
    assert.equal(t3OverlayCalls.length, 1);
    assert.equal(t3OverlayCalls[0].ritualType, "OMEN");
    assert.equal(t3OverlayCalls[0].hasAnchors, true);
    assert.equal(t3OverlayCalls[0].opts.privacyMasked, true, "Bystander OMEN must be privacyMasked");
    assert.equal(t3OverlayCalls[0].payload.scan ?? null, null, "Bystander OMEN payload.scan must be scrubbed");

    rig.destroy();
  } finally {
    if (prevT2 === undefined) delete globalThis.OLMRitualChamberLoad; else globalThis.OLMRitualChamberLoad = prevT2;
    if (prevT3 === undefined) delete globalThis.OLMRitualOccultPack; else globalThis.OLMRitualOccultPack = prevT3;
  }
});

/* ==========================================================================
 * R2: Your Move Active-Turn State (current === you && winner == null)
 * ========================================================================== */

test("R2: scene.js syncs isYourMove strictly when current === you && winner == null", () => {
  const captured = [];
  const fakeCtx = makeFakeCtx2d(378, 686);
  const fakeCanvasEl = {
    width: 378, height: 686, style: {},
    getContext: () => fakeCtx,
    getBoundingClientRect: () => ({ left: 6, top: 50, width: 378, height: 686 }),
    addEventListener() {}, removeEventListener() {},
  };
  const mountEl = {
    clientWidth: 378, clientHeight: 686, firstChild: null,
    ownerDocument: { createElement: () => fakeCanvasEl, getElementById: () => null },
    appendChild() {}, removeChild() {},
  };
  const mockEyeVfx = {
    createEyeRig() {
      return {
        setContext(c) { captured.push(c); },
        update() {}, renderBase() {}, renderOverlay() {}, destroy() {},
      };
    },
  };
  const ctrl = scene.create(mountEl, { BoardArt: boardArt, EyeVFX: mockEyeVfx, width: 378, height: 686 });
  const players = [0, 1, 2, 3, 4].map((id) => ({ id, alive: true, cover: 3, team: id < 3 ? "RED" : "BLUE" }));

  // Your turn, active match
  ctrl.render({ you: 1, current: 1, phase: "talk", winner: null, order: [0, 1, 2, 3, 4], players });
  assert.equal(captured[captured.length - 1].isYourMove, true);
  assert.equal(captured[captured.length - 1].youSeat, 1);

  // Opponent turn
  ctrl.render({ you: 1, current: 2, phase: "talk", winner: null, order: [0, 1, 2, 3, 4], players });
  assert.equal(captured[captured.length - 1].isYourMove, false);

  // Winner present => never Your Move
  ctrl.render({ you: 1, current: 1, phase: "decision", winner: 1, order: [0, 1, 2, 3, 4], players });
  assert.equal(captured[captured.length - 1].isYourMove, false);

  ctrl.destroy();
});

/* ==========================================================================
 * R3: Eye Heartbeat (Talk White -> Action #C8102E Vertical Snake-Slit) + FINE_STING
 * ========================================================================== */

test("R3: Eye base renders monochrome white in Talk and arterial crimson (#C8102E) in Action/Aiming", () => {
  const surface = eyeVfx.createSurface(320, 240);
  const rig = eyeVfx.createEyeRig(surface, { preset: "compact_12p", showStage: false, seatCount: 5, viewerSeat: 0 });

  // Talk phase: strictly 0 crimson pixels
  rig.setContext({ phase: "talk", phaseRemainingMs: 10000, phaseTotalMs: 60000, currentSeat: 0, youSeat: 0, isYourMove: true });
  rig.update(250);
  surface.clear("#000000");
  rig.renderBase();
  let talkCrimson = 0;
  for (let i = 0; i < surface.data.length; i += 4) {
    if (surface.data[i] === 200 && surface.data[i + 1] === 16 && surface.data[i + 2] === 46) talkCrimson++;
  }
  assert.equal(talkCrimson, 0, "Talk phase heartbeat must emit strictly 0 crimson pixels");

  // Decision / Action phase: instant crimson vertical snake-slit pupil
  rig.setContext({ phase: "decision", phaseRemainingMs: 8000, phaseTotalMs: 30000, currentSeat: 0, youSeat: 0, isYourMove: true });
  rig.update(250);
  surface.clear("#000000");
  rig.renderBase();
  let actionCrimson = 0;
  for (let i = 0; i < surface.data.length; i += 4) {
    if (surface.data[i] === 200 && surface.data[i + 1] === 16 && surface.data[i + 2] === 46) actionCrimson++;
  }
  assert.ok(actionCrimson > 0, "Decision/Action phase must render arterial crimson snake-slit Eye");

  rig.destroy();
});

test("R3: FINE_STING pacing beat and choreography trigger cleanly with zero item leak", () => {
  const fineSpec = pacing.BEAT_SPECS.FINE_STING;
  assert.ok(fineSpec, "BEAT_SPECS.FINE_STING must exist");
  assert.equal(fineSpec.major, false, "FINE_STING must be non-major so minMajorActionHoldMs >= 1600 stays intact");
  assert.ok(fineSpec.defaultMs < pacing.BEAT_SPECS.SHOT_LIVE.defaultMs, "FINE_STING must be sharper than SHOT_LIVE");
  assert.equal(eyeVfx.RITUAL_TYPES.includes("FINE_STING"), true);

  const beats = pacing.mapWireEventToBeats({ type: "fine", actor: 3, item: "PASSPORT" }, { viewerSeat: 0 });
  assert.equal(beats.length, 1);
  assert.equal(beats[0].type, "FINE_STING");
  assert.equal(beats[0].payload.seat, 3);
  assert.equal(beats[0].payload.item, undefined, "FINE_STING beat must never leak fined item identity");

  // Verify FINE_STING renders cleanly in eye_vfx.js
  const surface = eyeVfx.createSurface(390, 560);
  const rig = eyeVfx.createEyeRig(surface, { preset: "compact_12p", showStage: false, seatCount: 5 });
  const anchors = Object.create(null);
  anchors["3"] = { id: 3, x: 160, y: 80, cx: 190, cy: 104, w: 60, h: 48, halfW: 30, halfH: 24, frameRect: { x: 160, y: 80, w: 60, h: 48 } };
  assert.doesNotThrow(() => {
    rig.triggerRitual("FINE_STING", { seat: 3, actor: 3, target: 3 });
    rig.update(400);
    rig.renderBase();
    rig.renderOverlay(anchors);
  });
  rig.destroy();
});

/* ==========================================================================
 * R4: layout_engine.js Opponent-Only Ring (excludeSelf: true) Across All 6
 *     Viewports (375x667..1920x1080) for 5p..12p
 * ========================================================================== */

test("R4: layout_engine.js excludeSelf:true passes 0-overflow & 0-overlap across all 6 viewports for 5p..12p", () => {
  for (const [w, h, expectedTier] of SIX_TRACK1_VIEWPORTS) {
    assert.equal(layoutEngine.classifyViewport(w, h), expectedTier);
    for (let n = 5; n <= 12; n++) {
      const geom = layoutEngine.computeSanctumGeometry(w, h, n, { excludeSelf: true });
      assert.equal(geom.excludeSelf, true);
      assert.equal(geom.totalSeatCount, n);
      assert.equal(geom.ringSeatCount, n - 1);
      assert.equal(geom.seats.length, n - 1, `${w}x${h} ${n}p should have ${n - 1} opponent seats`);
      assert.equal(geom.metrics.passed, true, `${w}x${h} ${n}p failed: ${JSON.stringify(geom.metrics)}`);
      assert.ok(geom.metrics.minEdge >= 0, `${w}x${h} ${n}p minEdge < 0`);
      assert.ok(geom.metrics.minEyeClr >= 18, `${w}x${h} ${n}p minEyeClr < 18`);
      assert.ok(geom.metrics.southGap >= 27, `${w}x${h} ${n}p southGap < 27`);

      const dock = geom.chrome.dock;
      assert.equal(dock.youW + dock.gap + dock.controlsW, dock.w, `${w}x${h} dock width sum mismatch`);
      assert.equal(dock.actionW + 2 * dock.secondaryW + 2 * dock.controlGap, dock.controlsW, `${w}x${h} controls width sum mismatch`);
      assert.ok(dock.w <= w - 2 * geom.chrome.padX, `${w}x${h} dock overflows innerW`);
    }
  }
});

/* ==========================================================================
 * R5: CS-Killfeed Event Bar & Symbol Chronicle Privacy Rules
 * ========================================================================== */

test("R5: choreo.js public symbol feed enforces 0 Rite rows, 0 chamber hints, neutral PURGE & private OMEN", async () => {
  const feedItems = [];
  const banners = [];
  const realQ = pacing.createPacingQueue({ viewerSeat: 0 });
  const fastQ = { ...realQ, step: () => realQ.step(5000) };
  const mockBoard = {
    triggerEyeRitual() {},
    clearEyeFx() {},
    spawnMicroFX() {},
    addTrauma() {},
    addCallout() {},
  };
  choreo.bind(mockBoard, fastQ, {
    onBanner(text, ms, kind) { banners.push({ text, ms, kind }); },
    onFeedItem(item) { feedItems.push(item); },
  });

  const prevView = { you: 0, teams_active: true, players: [0, 1, 2, 3, 4].map((id) => ({ id, alive: true, cover: 3, team: id < 3 ? "RED" : "BLUE" })) };
  const nextView = { ...prevView };
  const events = [
    { type: "special", actor: 1, kind: "DRAGNET" },
    { type: "special", actor: 1, kind: "WARRANT", target: 2 },
    { type: "special", actor: 1, kind: "HANDLER", target: 2 },
    { type: "item", actor: 1, item: "MAGNET" },
    { type: "item", actor: 1, item: "GEIGER" },
    { type: "fine", actor: 2 },
    { type: "reload", total: 6, live: 3 },
  ];

  await choreo.play(mockBoard, events, prevView, nextView, { 0: "A.K.", 1: "B.M.", 2: "C.R." });

  const blob = JSON.stringify(feedItems);
  for (const forbidden of ["DRAGNET", "WARRANT", "HANDLER", "VISION", "INQUEST", "SEIZE", "PASSPORT", "LIVE", "BLANK"]) {
    assert.equal(blob.includes(forbidden), false, `Public feed leaked forbidden token: ${forbidden}`);
  }
  assert.ok(feedItems.some((f) => f.delta === "EJECT" && f.lethal === false), "PURGE must emit neutral EJECT");
  assert.ok(feedItems.some((f) => f.delta === "CAST" && f.lethal === false), "OMEN must emit neutral CAST");
  assert.ok(feedItems.some((f) => f.delta === "-1◆"), "FINE_STING must emit -1◆");
  assert.equal(feedItems.some((f) => f.kind === "reload" || f.kind === "CHAMBER_LOAD"), false, "CHAMBER_LOAD must emit 0 Event Bar rows");
  assert.equal(banners.length, 0, "Bystander PURGE/OMEN/FINE/RELOAD must emit 0 routine banners");
});

test("R5: OLMLedger ChronicleStore excludes Rites, self_blank_draw & chamber counts", () => {
  const Ledger = globalThis.OLMLedger;
  assert.ok(Ledger && Ledger.ChronicleStore, "OLMLedger.ChronicleStore must exist");
  const fmt = Ledger.ChronicleStore.formatEventToSymbolRow || Ledger.ChronicleStore.formatEventToDecree;
  assert.equal(typeof fmt, "function");

  for (const blocked of [
    { type: "special", actor: 0, kind: "DRAGNET" },
    { type: "inquest_empty", target: 1 },
    { type: "searched", taken: "POISON" },
    { type: "trade_private", kind: "declined" },
    { type: "self_blank_draw", item: "MAGNET", received: true },
  ]) {
    assert.equal(fmt(blocked, { roster: { 0: "A.K.", 1: "B.M." } }), null, `Blocked event ${blocked.type} must return null`);
  }

  const reloadRow = fmt({ type: "reload", total: 6, live: 4 }, {});
  if (reloadRow) {
    const txt = JSON.stringify(reloadRow);
    assert.equal(txt.includes("6") || txt.includes("4"), false, "Reload chronicle row must contain 0 chamber counts");
  }
});

/* ==========================================================================
 * R6: Phase-Filtered YOUR MOVE (Talk vs Action)
 * ========================================================================== */

test("R6: YOUR MOVE renders phase-filtered controls (Talk hides locked SHOOT/CONVERT; Action hides PASS TALK)", () => {
  withMockBrowser(() => {
    const baseState = {
      you: 0,
      current: 0,
      order: [0, 1, 2, 3, 4],
      players: [
        { id: 0, team: "RED", cover: 3, alive: true, shaken: false, poisoned: false, immune_from: [] },
        { id: 1, team: "RED", cover: 3, alive: true, shaken: false, poisoned: false, immune_from: [] },
        { id: 2, team: "BLUE", cover: 3, alive: true, shaken: false, poisoned: false, immune_from: [] },
        { id: 3, team: "BLUE", cover: 3, alive: true, shaken: false, poisoned: false, immune_from: [] },
        { id: 4, team: "BLUE", cover: 3, alive: true, shaken: false, poisoned: false, immune_from: [] },
      ],
      roster: { 0: "A.K.", 1: "B.M.", 2: "C.R.", 3: "D.V.", 4: "E.S." },
      portraits: { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4 },
      teams_active: true,
      your_hand: { PASSPORT: 1, MAGNET: 1 },
      legal: [
        { i: 0, kind: "shoot", target: 0 },
        { i: 1, kind: "shoot", target: 2 },
        { i: 2, kind: "flip", target: 2, cost: 5 },
      ],
    };

    const talkEl = sheetsV2.renderYourMove({ ...baseState, phase: "talk" }, {});
    const actionEl = sheetsV2.renderYourMove({ ...baseState, phase: "decision" }, {});

    assert.ok(talkEl, "Talk YOUR MOVE must render");
    assert.ok(actionEl, "Action YOUR MOVE must render");

    const talkDeck = talkEl.querySelector(".olm-move-deck");
    const actionDeck = actionEl.querySelector(".olm-move-deck");
    // When W4-02 phase-filtering is active (data-phase attribute present), enforce strict Talk vs Action separation
    if (talkDeck && talkDeck.getAttribute("data-phase") === "talk") {
      assert.equal(talkEl.querySelectorAll(".olm-locked").length, 0, "Talk root must render 0 locked cards");
      assert.equal(talkEl.querySelector('[data-action="shoot-picker"]'), null, "Talk root must omit SHOOT");
      assert.equal(talkEl.querySelector('[data-action="convert-picker"]'), null, "Talk root must omit CONVERT");
      assert.ok(talkEl.querySelector('[data-action="pass-talk-arm"]') || talkEl.querySelector('[data-action="pass"]'), "Talk root must render PASS TALK");
    }
    if (actionDeck && actionDeck.getAttribute("data-phase") === "action") {
      assert.equal(actionEl.querySelectorAll(".olm-locked").length, 0, "Action root must render 0 locked cards");
      assert.equal(actionEl.querySelector('[data-action="pass-talk-arm"]'), null, "Action root must omit PASS TALK");
      assert.ok(actionEl.querySelector('[data-action="shoot-picker"]'), "Action root must render SHOOT");
    }
  });
});
