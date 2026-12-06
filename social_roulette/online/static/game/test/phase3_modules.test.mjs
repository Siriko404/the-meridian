import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const JS_DIR = path.resolve(__dirname, "../js");

const pacing = require(path.join(JS_DIR, "pacing.js"));
const layoutEngine = require(path.join(JS_DIR, "layout_engine.js"));
const eyeVfx = require(path.join(JS_DIR, "eye_vfx.js"));
const decoArt = require(path.join(JS_DIR, "deco_art.js"));
const boardArt = require(path.join(JS_DIR, "board_art.js"));
const microFx = require(path.join(JS_DIR, "micro_fx.js"));
const sheetsV2 = require(path.join(JS_DIR, "sheets_v2.js"));

/* --------------------------------------------------------------------------
 * Minimal Headless DOM & Canvas2D Shim for sheets_v2.js Unit Tests
 * -------------------------------------------------------------------------- */
function createMockDOM() {
  function makeCtx2d() {
    return {
      imageSmoothingEnabled: false,
      fillStyle: "#000000",
      strokeStyle: "#ffffff",
      lineWidth: 1,
      fillRect() {},
      clearRect() {},
      strokeRect() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      stroke() {},
      fill() {},
      drawImage() {},
      putImageData() {},
      getImageData(x, y, w, h) {
        return { width: w || 1, height: h || 1, data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) };
      },
      createImageData(w, h) {
        return { width: w || 1, height: h || 1, data: new Uint8ClampedArray((w || 1) * (h || 1) * 4) };
      },
      save() {},
      restore() {},
      setTransform() {},
    };
  }

  class MockNode {
    constructor(nodeType, tagName, text) {
      this.nodeType = nodeType;
      this.tagName = tagName ? String(tagName).toUpperCase() : "";
      this.parentNode = null;
      this.children = [];
      this.childNodes = [];
      this.attrs = {};
      this.style = {};
      this.listeners = {};
      this._text = text || "";
      this.disabled = false;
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
      if (v != null && String(v) !== "") {
        this.appendChild(new MockNode(3, "", String(v)));
      }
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
    click() {
      const fns = this.listeners.click || [];
      for (const fn of fns) fn({ preventDefault() {}, stopPropagation() {}, target: this });
    }
    getContext() {
      return makeCtx2d();
    }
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
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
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

  const doc = {
    body: new MockNode(1, "body"),
    createElement(tag) { return new MockNode(1, tag); },
    createElementNS(_ns, tag) { return new MockNode(1, tag); },
    createTextNode(txt) { return new MockNode(3, "", String(txt)); },
    getElementById() { return null; },
    addEventListener() {},
    removeEventListener() {},
  };
  return doc;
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
 * GROUP 1: pacing.js (6 Tests)
 * ========================================================================== */

test("pacing.js: CHAMBER_LOAD hold is strictly within [2800, 3200] ms and non-skippable", () => {
  const spec = pacing.BEAT_SPECS.CHAMBER_LOAD;
  assert.ok(spec, "CHAMBER_LOAD beat spec must exist");
  assert.ok(spec.minHoldMs >= 2800 && spec.minHoldMs <= 3200, `minHoldMs=${spec.minHoldMs}`);
  assert.ok(spec.maxHoldMs >= 2800 && spec.maxHoldMs <= 3200, `maxHoldMs=${spec.maxHoldMs}`);
  assert.ok(spec.defaultMs >= 2800 && spec.defaultMs <= 3200, `defaultMs=${spec.defaultMs}`);
  assert.equal(spec.skippable, false);

  const q = pacing.createPacingQueue({ viewerSeat: 0 });
  q.enqueue({ type: "CHAMBER_LOAD", payload: { total: 6, live: 3, blank: 3 } });
  q.step(50);
  const active = q.getCurrentBeat();
  assert.equal(active.type, "CHAMBER_LOAD");
  assert.equal(q.requestSkip(), false, "CHAMBER_LOAD must reject requestSkip()");
  q.step(2700);
  assert.equal(q.getCurrentBeat().type, "CHAMBER_LOAD", "must still hold below 2800ms");
});

test("pacing.js: all major action beats enforce >= 1600ms hold duration", () => {
  const majorBeats = [
    "SHOT_LIVE", "SHOT_BLANK", "SOUL_CLAIMED", "WINNER_JUDGMENT",
    "CONVERT", "TRADE_EXCHANGE", "CHALICE", "VENOM", "TOLL", "PURGE", "OATH", "OMEN",
  ];
  for (const name of majorBeats) {
    const spec = pacing.BEAT_SPECS[name];
    assert.ok(spec, `Missing BEAT_SPECS.${name}`);
    assert.ok(spec.minHoldMs >= 1600, `${name}.minHoldMs (${spec.minHoldMs}) must be >= 1600`);
    assert.ok(spec.defaultMs >= 1600, `${name}.defaultMs (${spec.defaultMs}) must be >= 1600`);
  }
});

test("pacing.js: VISION, INQUEST, SEIZE, inquest_empty & trade_private produce 0 Eye beats", () => {
  for (const forbidden of ["VISION", "INQUEST", "SEIZE", "DRAGNET", "WARRANT", "HANDLER"]) {
    assert.equal(pacing.BEAT_SPECS[forbidden], undefined, `BEAT_SPECS must not include ${forbidden}`);
  }
  const silentEvents = [
    { type: "special", actor: 0, kind: "DRAGNET" },
    { type: "special", actor: 0, kind: "WARRANT", target: 2 },
    { type: "special", actor: 1, kind: "HANDLER", target: 3 },
    { type: "special", actor: 0, kind: "VISION" },
    { type: "special", actor: 0, kind: "INQUEST", target: 2 },
    { type: "special", actor: 1, kind: "SEIZE", target: 3 },
    { type: "inquest_empty", target: 2, message: "No Relics held" },
    { type: "trade_private", kind: "declined" },
  ];
  for (const ev of silentEvents) {
    const beats = pacing.mapWireEventToBeats(ev, { viewerSeat: 0 });
    assert.deepEqual(beats, [], `Event ${JSON.stringify(ev)} must produce 0 beats`);
  }
});

test("pacing.js: OMEN (GEIGER) preserves timing parity for bystander without leaking scan or allLive", () => {
  const casterBeats = pacing.mapWireEventToBeats(
    { type: "item", actor: 0, item: "GEIGER" },
    { viewerSeat: 0, scan: { live: 2, of: 2 } }
  );
  const bystanderBeats = pacing.mapWireEventToBeats(
    { type: "item", actor: 1, item: "GEIGER" },
    { viewerSeat: 0, scan: { live: 2, of: 2 } }
  );
  assert.equal(casterBeats.length, 1);
  assert.equal(bystanderBeats.length, 1);
  assert.equal(casterBeats[0].type, "OMEN");
  assert.equal(bystanderBeats[0].type, "OMEN");
  assert.equal(bystanderBeats[0].payload.scan, null);
  assert.equal(bystanderBeats[0].payload.allLive, false);
  assert.equal(bystanderBeats[0].payload.private, false);
});

test("pacing.js: PURGE (MAGNET) is monochrome neutral for bystander without leaking ejected bullet", () => {
  const casterBeats = pacing.mapWireEventToBeats(
    { type: "item", actor: 0, item: "MAGNET", you: { ejected: "LIVE" } },
    { viewerSeat: 0 }
  );
  const bystanderBeats = pacing.mapWireEventToBeats(
    { type: "item", actor: 1, item: "MAGNET" },
    { viewerSeat: 0 }
  );
  assert.equal(casterBeats.length, 1);
  assert.equal(casterBeats[0].type, "PURGE");
  assert.equal(casterBeats[0].payload.ejected, "LIVE");
  assert.equal(casterBeats[0].payload.private, true);

  assert.equal(bystanderBeats.length, 1);
  assert.equal(bystanderBeats[0].type, "PURGE");
  assert.equal(bystanderBeats[0].payload.ejected, null);
  assert.equal(bystanderBeats[0].payload.private, false);
});

test("pacing.js: queue completes CHAMBER_LOAD cleanly and returns to idle", () => {
  const q = pacing.createPacingQueue({ viewerSeat: 0 });
  q.enqueue({ type: "CHAMBER_LOAD", payload: { total: 5, live: 2, blank: 3 } });
  let elapsed = 0;
  while (elapsed < 3500) {
    q.step(100);
    elapsed += 100;
  }
  assert.equal(q.getCurrentBeat(), null, "CHAMBER_LOAD must complete and leave queue idle");
  assert.equal(q.isBlockingInput(), false);
});

/* ==========================================================================
 * GROUP 2: layout_engine.js (3 Tests)
 * ========================================================================== */

const SIX_VIEWPORTS = [
  [375, 667, "compact-mobile"],
  [390, 844, "standard-mobile"],
  [430, 932, "large-mobile"],
  [768, 1024, "tablet"],
  [1280, 800, "desktop-std"],
  [1920, 1080, "desktop-wide"],
];

test("layout_engine.js: all 6 viewports pass zero-overflow & zero-overlap checks for 5p", () => {
  for (const [w, h] of SIX_VIEWPORTS) {
    const geom = layoutEngine.computeSanctumGeometry(w, h, 5);
    assert.equal(geom.metrics.passed, true, `5p failed at ${w}x${h}: ${JSON.stringify(geom.metrics)}`);
    assert.ok(geom.metrics.minEdge >= 0, `5p minEdge < 0 at ${w}x${h}`);
    assert.ok(geom.metrics.minSeatGap >= 6, `5p minSeatGap < 6 at ${w}x${h}`);
    assert.ok(geom.metrics.minEyeClr >= 18, `5p minEyeClr < 18 at ${w}x${h}`);
    assert.ok(geom.metrics.southGap >= 27, `5p southGap < 27 at ${w}x${h}`);
    assert.equal(geom.seats.length, 5);
  }
});

test("layout_engine.js: all 6 viewports pass zero-overflow & zero-overlap checks for 12p", () => {
  for (const [w, h] of SIX_VIEWPORTS) {
    const geom = layoutEngine.computeSanctumGeometry(w, h, 12);
    assert.equal(geom.metrics.passed, true, `12p failed at ${w}x${h}: ${JSON.stringify(geom.metrics)}`);
    assert.ok(geom.metrics.minEdge >= 0, `12p minEdge < 0 at ${w}x${h}`);
    assert.ok(geom.metrics.minSeatGap >= 6, `12p minSeatGap < 6 at ${w}x${h}`);
    assert.ok(geom.metrics.minEyeClr >= 18, `12p minEyeClr < 18 at ${w}x${h}`);
    assert.ok(geom.metrics.southGap >= 27, `12p southGap < 27 at ${w}x${h}`);
    assert.equal(geom.seats.length, 12);
  }
});

test("layout_engine.js: VIEWPORT_META_CONTENT locks zero-zoom and classifyViewport matches all 6 tiers", () => {
  assert.match(layoutEngine.VIEWPORT_META_CONTENT, /maximum-scale=1\.0/);
  assert.match(layoutEngine.VIEWPORT_META_CONTENT, /minimum-scale=1\.0/);
  assert.match(layoutEngine.VIEWPORT_META_CONTENT, /user-scalable=no/);
  assert.match(layoutEngine.VIEWPORT_META_CONTENT, /viewport-fit=cover/);
  for (const [w, h, expectedTier] of SIX_VIEWPORTS) {
    assert.equal(layoutEngine.classifyViewport(w, h), expectedTier, `tier mismatch for ${w}x${h}`);
  }
});

/* ==========================================================================
 * GROUP 3: eye_vfx.js (3 Tests)
 * ========================================================================== */

test("eye_vfx.js: Rite-silence law — all 6 Rite names are absent from RITUAL_TYPES and RITUAL_ALIAS_MAP", () => {
  const forbidden = ["VISION", "INQUEST", "SEIZE", "DRAGNET", "WARRANT", "HANDLER"];
  for (const r of forbidden) {
    assert.equal(eyeVfx.RITUAL_TYPES.includes(r), false, `RITUAL_TYPES must exclude ${r}`);
    assert.equal(eyeVfx.RITUAL_ALIAS_MAP[r], undefined, `RITUAL_ALIAS_MAP must exclude ${r}`);
  }
});

test("eye_vfx.js: triggerRitual rejects all 6 Rite names with RangeError and triggers 0 animation", () => {
  const surface = eyeVfx.createSurface(193, 129);
  const rig = eyeVfx.createEyeRig(surface, { preset: "sanctum_5p", seatCount: 5 });
  for (const r of ["VISION", "INQUEST", "SEIZE", "DRAGNET", "WARRANT", "HANDLER"]) {
    assert.throws(() => rig.triggerRitual(r, {}), RangeError, `triggerRitual(${r}) must throw RangeError`);
  }
  const state = rig.getState ? rig.getState() : null;
  if (state) {
    assert.equal(state.activeRitual || null, null, "No ritual should be active after rejected Rite calls");
  }
});

test("eye_vfx.js: all 14 permitted public & relic rituals exist and step cleanly", () => {
  const permitted = [
    "CHALICE", "VENOM", "TOLL", "PURGE", "OATH", "OMEN",
    "CHAMBER_LOAD", "AIMING", "SHOT_BLANK", "SHOT_LIVE",
    "SOUL_CLAIMED", "TRADE_EXCHANGE", "CONVERT", "WINNER_JUDGMENT",
  ];
  for (const name of permitted) {
    assert.equal(eyeVfx.RITUAL_TYPES.includes(name), true, `Missing permitted ritual: ${name}`);
  }
  const surface = eyeVfx.createSurface(193, 129);
  const rig = eyeVfx.createEyeRig(surface, { preset: "sanctum_5p", seatCount: 5 });
  assert.doesNotThrow(() => {
    rig.triggerRitual("CHAMBER_LOAD", { total: 6, live: 3, blank: 3 });
    rig.update(100);
    rig.render();
  });
});

/* ==========================================================================
 * GROUP 4: sheets_v2.js (5 Tests)
 * ========================================================================== */

const BASE_PLAYERS = [
  { id: 0, team: "RED", cover: 3, alive: true, shaken: false, poisoned: false, immune_from: [] },
  { id: 1, team: "RED", cover: 3, alive: true, shaken: false, poisoned: false, immune_from: [] },
  { id: 2, team: "BLUE", cover: 2, alive: true, shaken: false, poisoned: false, immune_from: [] },
  { id: 3, team: "BLUE", cover: 0, alive: false, shaken: false, poisoned: false, immune_from: [] },
];
const BASE_ROSTER = { 0: "A.K.", 1: "B.M.", 2: "C.R.", 3: "D.V." };
const BASE_PORTRAITS = { 0: 0, 1: 1, 2: 2, 3: 3 };

test("sheets_v2.js: Vision displays Relics + Rites dossier for other living souls only", () => {
  withMockBrowser(() => {
    const el = sheetsV2.renderVision({
      you: 0,
      phase: "talk",
      order: [0, 1, 2, 3],
      players: BASE_PLAYERS,
      roster: BASE_ROSTER,
      portraits: BASE_PORTRAITS,
      dragnet_report: {
        1: { hand: { MAGNET: 1 }, specials: { WARRANT: 1 } },
        2: { hand: { POISON: 2 }, specials: { HANDLER: 1, DRAGNET: 1 } },
        3: { hand: { PASSPORT: 1 }, specials: {} },
      },
    }, {});
    const txt = el.textContent;
    assert.match(txt, /B\.M\./, "Living soul 1 should appear");
    assert.match(txt, /C\.R\./, "Living soul 2 should appear");
    assert.doesNotMatch(txt, /D\.V\./, "Dead soul 3 must be excluded");
    assert.match(txt, /PURGE/, "Relic MAGNET (PURGE) should appear");
    assert.match(txt, /VENOM/, "Relic POISON (VENOM) should appear");
    assert.match(txt, /INQUEST/, "Rite WARRANT (INQUEST) should appear in Vision");
    assert.match(txt, /SEIZE/, "Rite HANDLER (SEIZE) should appear in Vision");
  });
});

test("sheets_v2.js: Inquest State A shows Relics only, blocks Rite theft, and dispatches warrant_take", () => {
  withMockBrowser(() => {
    const dispatched = [];
    const el = sheetsV2.renderInquest({
      you: 0,
      phase: "talk",
      players: BASE_PLAYERS,
      roster: BASE_ROSTER,
      portraits: BASE_PORTRAITS,
      your_hand: { MAGNET: 3, POISON: 1 },
      warrant_pick: {
        target: 2,
        hand: { MAGNET: 1, GEIGER: 1, WARRANT: 1, HANDLER: 1 },
      },
    }, {
      onDispatch: (wire) => dispatched.push(wire),
    });
    const cards = el.querySelectorAll(".olm-inquest-card");
    const relicIds = cards.map((c) => c.getAttribute("data-relic"));
    assert.deepEqual(relicIds, ["MAGNET", "GEIGER"], "Inquest must strip Rites and show Relics only");

    const magnetCard = cards.find((c) => c.getAttribute("data-relic") === "MAGNET");
    const geigerCard = cards.find((c) => c.getAttribute("data-relic") === "GEIGER");
    assert.equal(magnetCard.getAttribute("data-locked"), "true", "MAGNET at 3/3 cap must be locked");
    assert.equal(geigerCard.getAttribute("data-locked"), null, "GEIGER must be stealable");

    geigerCard.click();
    assert.deepEqual(dispatched, [{ type: "warrant_take", name: "GEIGER" }]);

    assert.throws(
      () => sheetsV2.OLMCore.buildWireMessage("inquest_steal", { name: "WARRANT" }, {}),
      /Rites cannot be stolen/
    );
  });
});

test("sheets_v2.js: Inquest State B cleanly handles 0-Relic target without sending warrant_take", () => {
  withMockBrowser(() => {
    const dispatched = [];
    const actions = [];
    const el = sheetsV2.renderInquest({
      you: 0,
      phase: "talk",
      players: BASE_PLAYERS,
      roster: BASE_ROSTER,
      portraits: BASE_PORTRAITS,
      your_hand: {},
      emptyInquest: { target: 2, message: "No Relics held" },
    }, {
      onAction: (a) => actions.push(a),
      onDispatch: (wire) => dispatched.push(wire),
    });
    const txt = el.textContent.toUpperCase();
    assert.match(txt, /0 RELICS|NO RELICS/, "Empty Inquest must display 0-Relic state");
    const shell = el._olmShell || el.querySelector(".olm-shell");
    assert.equal(shell.getAttribute("data-mandatory"), "false", "0-Relic Inquest must not be mandatory");

    const closeBtn = el.querySelector('[data-action="close-empty-inquest"]') || el.querySelector("button");
    assert.ok(closeBtn, "Close button must exist in State B");
    closeBtn.click();
    assert.equal(dispatched.length, 0, "0-Relic Inquest must never send warrant_take over wire");
    assert.ok(actions.some((a) => a.action === "close"), "Should emit semantic close action");
  });
});

test("sheets_v2.js: Ledger renders reload-batched view.special_counts directly with 0 chamber hints", () => {
  withMockBrowser(() => {
    const el = sheetsV2.renderLedger({
      you: 0,
      phase: "talk",
      players: BASE_PLAYERS,
      roster: BASE_ROSTER,
      teams_active: true,
      item_counts: { MAGNET: 2, SHAKEDOWN: 1, GEIGER: 0, POISON: 1, PASSPORT: 0, TERMS: 1 },
      use_counts: { MAGNET: 1, SHAKEDOWN: 0, GEIGER: 0, POISON: 0, PASSPORT: 0, TERMS: 0 },
      use_limit: 3,
      special_counts: { WARRANT: 4, DRAGNET: 2, HANDLER: 3 },
      chronicle: [],
    }, {});
    const txt = el.textContent.toUpperCase();
    assert.match(txt, /INQUEST.*×4|×4.*INQUEST/, "Ledger must show reload-batched WARRANT count 4");
    assert.match(txt, /VISION.*×2|×2.*VISION/, "Ledger must show reload-batched DRAGNET count 2");
    assert.match(txt, /SEIZE.*×3|×3.*SEIZE/, "Ledger must show reload-batched HANDLER count 3");
    assert.doesNotMatch(txt, /CHAMBER/, "Ledger must contain 0 chamber hints");
  });
});

test("sheets_v2.js: Trade Desk never exposes counterparty bluff status on incoming offer", () => {
  withMockBrowser(() => {
    const incomingEl = sheetsV2.renderExchangeDesk({
      you: 1,
      current: 0,
      phase: "talk",
      players: BASE_PLAYERS,
      roster: BASE_ROSTER,
      portraits: BASE_PORTRAITS,
      your_hand: { MAGNET: 1 },
      pending_offer: {
        from: 0,
        to: 1,
        give: ["PASSPORT", "PASSPORT", "PASSPORT"],
        want: ["MAGNET"],
      },
    }, {});
    const bluffChips = incomingEl.querySelectorAll(".olm-bluff-chip");
    assert.equal(bluffChips.length, 0, "Incoming offer must NEVER render .olm-bluff-chip");
    assert.doesNotMatch(incomingEl.textContent, /BLUFF ARMED/, "Incoming offer must NEVER show BLUFF ARMED");
  });
});

/* ==========================================================================
 * GROUP 5: board_art.js, micro_fx.js & sheets_v2.js Hardening (3 Tests)
 * ========================================================================== */

test("board_art.js: zero SEIZE status badge and SHADE Lock Law enforced", () => {
  assert.equal(boardArt.STATUS_BADGES.SEIZE, undefined, "STATUS_BADGES must not define SEIZE");
  assert.equal(boardArt.BADGE_PRIORITY.includes("SEIZE"), false, "BADGE_PRIORITY must not include SEIZE");
  const shadeSeat = boardArt.normalizeSeat({
    id: 2,
    name: "C.R.",
    team: "BLUE",
    cover: 3,
    alive: true,
    shade: true,
    shaken: true,
    poisoned: true,
  }, 2);
  assert.equal(shadeSeat.shade, true);
  assert.equal(shadeSeat.resolvedBase, "SHADE");
  assert.deepEqual(shadeSeat.statuses, ["SHADE"], "SHADE seat must emit ONLY monochrome SHADE badge");
});

test("micro_fx.js: deterministic PRNG and analytical FX engine spawn/step without throwing", () => {
  const a = microFx.createPRNG(42)();
  const b = microFx.createPRNG(42)();
  assert.equal(a, b, "PRNG must be deterministic for identical seeds");

  const engine = microFx.createEngine();
  assert.doesNotThrow(() => {
    engine.spawn(microFx.TYPES.PIP_SHATTER, { x: 100, y: 100, lethal: true, seed: 7 });
    engine.addCameraTrauma(0.6, 0);
    engine.update(16);
    const offset = engine.getCameraOffset();
    assert.equal(typeof offset.dx, "number");
    assert.equal(typeof offset.dy, "number");
    engine.clear();
    assert.equal(engine.getActiveCount(), 0);
  });
});

test("sheets_v2.js: 2-arg dispatchAction never double-sends when both onDispatch and send exist", () => {
  const onDispatchCalls = [];
  const sendCalls = [];
  const ctx = {
    menuId: "sanctum",
    onDispatch: (w) => onDispatchCalls.push(w),
    send: (w) => sendCalls.push(w),
  };
  sheetsV2.OLMCore.dispatchAction(ctx, { type: "special", kind: "DRAGNET" });
  assert.equal(onDispatchCalls.length, 1, "onDispatch must be called exactly once");
  assert.equal(sendCalls.length, 0, "send must NOT also be called when onDispatch is provided");
});

/* ==========================================================================
 * GROUP 6: Wave 6 Integration Regression Guards (4 Tests)
 * ========================================================================== */

test("regression: NET.genGate() returns a callable function and main.js never calls .accept() on it", () => {
  const fs = require("node:fs");
  const NET = require(path.join(JS_DIR, "net.js"));
  const gate = NET.genGate();
  assert.equal(typeof gate, "function", "NET.genGate() must return a callable function");
  assert.equal(gate.accept, undefined, "NET.genGate() function has no .accept method");
  assert.equal(gate({ gen: 1 }), true);
  assert.equal(gate({ gen: 1 }), false);
  assert.equal(gate({ gen: 2 }), true);

  const mainSrc = fs.readFileSync(path.join(JS_DIR, "main.js"), "utf8");
  assert.doesNotMatch(
    mainSrc,
    /\bacceptGate\.accept\s*\(/,
    "main.js must invoke acceptGate(view) directly, never acceptGate.accept(view)"
  );
});

test("regression: scene.js never calls seekRitual('IDLE:idle') (invalid idle behavior)", () => {
  const fs = require("node:fs");
  const sceneSrc = fs.readFileSync(path.join(JS_DIR, "scene.js"), "utf8");
  assert.doesNotMatch(
    sceneSrc,
    /seekRitual\s*\(\s*["']IDLE:idle["']/,
    "scene.js must not call seekRitual('IDLE:idle') which throws RangeError in eye_vfx.js"
  );
  assert.equal(eyeVfx.resolveIdleBehavior("idle"), null, "'idle' is not a valid idle behavior ID");
  assert.ok(
    eyeVfx.resolveIdleBehavior("speaker_tracking") != null,
    "'speaker_tracking' must resolve as a valid idle behavior ID"
  );
});

test("regression: main.js handles poison_by for venom bleeding state", () => {
  const fs = require("node:fs");
  const mainSrc = fs.readFileSync(path.join(JS_DIR, "main.js"), "utf8");
  assert.match(
    mainSrc,
    /\bpoison_by\b/,
    "main.js must handle poison_by when mapping live match player state"
  );
});

test("regression: eye_vfx.js and pacing.js enforce 100% Rite-silence law (VISION/INQUEST/SEIZE)", () => {
  const forbidden = ["VISION", "INQUEST", "SEIZE", "DRAGNET", "WARRANT", "HANDLER"];
  for (const name of forbidden) {
    assert.equal(
      eyeVfx.RITUAL_TYPES.includes(name),
      false,
      `eye_vfx.js RITUAL_TYPES must exclude ${name}`
    );
    assert.equal(
      eyeVfx.RITUAL_ALIAS_MAP[name],
      undefined,
      `eye_vfx.js RITUAL_ALIAS_MAP must exclude ${name}`
    );
    assert.equal(
      pacing.BEAT_SPECS[name],
      undefined,
      `pacing.js BEAT_SPECS must exclude ${name}`
    );
  }
  const q = pacing.createPacingQueue({ viewerSeat: 0 });
  for (const name of forbidden) {
    const res = q.enqueue({ type: name, payload: { actor: 0, casterSeat: 0 } });
    assert.equal(res, null, `pacing.js enqueue(${name}) must silently drop and return null`);
  }
  assert.equal(q.getCurrentBeat(), null, "No Rite beat may ever become active in pacing queue");
});

/* ==========================================================================
 * GROUP 7: Wave 8 Blind QA Self-Attack Closures (Gaps A1, A2, A3)
 * ========================================================================== */

test("QA closure A1 (INV-49): eye_vfx.js createEyeRig fails CLOSED on OMEN and PURGE without prior setContext()", () => {
  for (const opts of [
    { preset: "sanctum_5p", seatCount: 5, viewerSeat: 1 },
    { preset: "sanctum_5p", seatCount: 5 },
  ]) {
    // 1. OMEN fail-closed check (bystander or unset viewerSeat, zero setContext() call)
    const omenSurf = eyeVfx.createSurface(193, 129);
    const omenRig = eyeVfx.createEyeRig(omenSurf, opts);
    omenRig.triggerRitual("OMEN", {
      actor: 0,
      casterSeat: 0,
      viewerSeat: 1,
      scan: { live: 2, of: 2 },
      allLive: true,
      private: false,
    });
    for (let i = 0; i < 15; i++) omenRig.update(100);
    const omenRes = omenRig.render();
    assert.equal(omenRig.getState().privacyMasked, true, `OMEN must fail closed for ${JSON.stringify(opts)}`);
    assert.equal(omenRes.privacyMasked, true, "OMEN render result must report privacyMasked === true");
    assert.equal(omenRes.plaque, null, "OMEN masked bystander must render plaque === null");
    assert.equal(omenRes.crimsonPermitted, false, "OMEN masked bystander must forbid crimson");

    // 2. PURGE fail-closed check (bystander or unset viewerSeat, zero setContext() call)
    const purgeSurf = eyeVfx.createSurface(193, 129);
    const purgeRig = eyeVfx.createEyeRig(purgeSurf, opts);
    purgeRig.triggerRitual("PURGE", {
      actor: 0,
      casterSeat: 0,
      viewerSeat: 1,
      ejected: "LIVE",
      private: false,
    });
    for (let i = 0; i < 10; i++) purgeRig.update(100);
    const purgeRes = purgeRig.render();
    assert.equal(purgeRig.getState().privacyMasked, true, `PURGE must fail closed for ${JSON.stringify(opts)}`);
    assert.equal(purgeRes.privacyMasked, true, "PURGE render result must report privacyMasked === true");
    assert.equal(purgeRes.crimsonPermitted, false, "PURGE must never permit crimson");
    if (purgeRes.plaque != null) {
      const pTxt = typeof purgeRes.plaque === "string" ? purgeRes.plaque : String(purgeRes.plaque.text || "");
      assert.doesNotMatch(pTxt, /\b(LIVE|BLANK)\b/i, "Masked PURGE plaque must never leak LIVE/BLANK");
    }
  }
});

test("QA closure A2 (INV-51): main.js window.__olmApp.getProfile() redacts raw pid", () => {
  const fs = require("node:fs");
  const mainSrc = fs.readFileSync(path.join(JS_DIR, "main.js"), "utf8");
  const m = mainSrc.match(/window\.__olmApp\s*=\s*Object\.freeze\(\{[\s\S]*?getProfile\s*:\s*function\s*\(\)\s*\{([\s\S]*?)\},/);
  assert.ok(m, "window.__olmApp.getProfile must exist in main.js");
  const body = m[1];
  assert.doesNotMatch(body, /\bpid\s*:/, "getProfile() must not expose raw pid property");
  assert.doesNotMatch(body, /return\s+profile\b/, "getProfile() must not return raw mutable profile object");
  assert.match(body, /Object\.freeze\s*\(/, "getProfile() must return a frozen sanitized object");
});

test("QA closure A3 (INV-52): choreo.js uses symmetric banner hold duration on PURGE for caster and bystander", () => {
  const fs = require("node:fs");
  const choreoSrc = fs.readFileSync(path.join(JS_DIR, "choreo.js"), "utf8");
  const m = choreoSrc.match(/else\s+if\s*\(\s*type\s*===\s*["']PURGE["']\s*\)\s*\{([\s\S]*?)\}\s*else\s+if/);
  assert.ok(m, "choreo.js must contain a PURGE handler block");
  const purgeBlock = m[1];
  const durations = [...purgeBlock.matchAll(/emitBanner\s*\([^,]+,\s*(\d+)\s*\)/g)].map((x) => Number(x[1]));
  assert.equal(durations.length, 2, `Expected exactly 2 PURGE emitBanner calls (caster + bystander), got ${durations.length}`);
  assert.equal(durations[0], durations[1], `PURGE caster (${durations[0]}ms) and bystander (${durations[1]}ms) banner holds must be symmetric`);
  assert.ok(durations[0] >= 1200, `PURGE banner hold (${durations[0]}ms) should be legible`);
});
