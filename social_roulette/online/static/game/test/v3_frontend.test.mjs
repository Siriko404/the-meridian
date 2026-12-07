import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GAME_DIR = path.resolve(__dirname, "..");

const readGame = (rel) => fs.readFileSync(path.join(GAME_DIR, rel), "utf8");
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const stripCssComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "");

const THEME = require("../js/theme.js");
const AUDIO = require("../js/audio.js");
const EYE_VFX = require("../js/eye_vfx.js");
const PACING = require("../js/pacing.js");
const LAYOUT = require("../js/layout_engine.js");
const SHEETS_V2 = require("../js/sheets_v2.js");

test("1. theme.js enforces pure 1-bit 3-color palette (zero gold/brass/beige/cream)", () => {
  assert.equal(THEME.PALETTE.ABYSS, 0x000000);
  assert.equal(THEME.PALETTE.STARK, 0xffffff);
  assert.equal(THEME.PALETTE.CRIMSON, 0xc8102e);
  const allowedNum = new Set([0x000000, 0xffffff, 0xc8102e]);
  const allowedHex = new Set(["#000000", "#ffffff", "#c8102e"]);
  for (const [k, v] of Object.entries(THEME.PALETTE)) {
    if (typeof v === "number") {
      assert.ok(allowedNum.has(v), `PALETTE.${k} = 0x${v.toString(16)} violates 3-color invariant`);
    } else if (typeof v === "string") {
      assert.ok(allowedHex.has(v.toLowerCase()), `PALETTE.${k} = ${v} violates 3-color invariant`);
    }
  }
});

test("2. Phase 3 CSS (css/tokens.css, css/shell.css, css/menus.css, game.css) has 0 gradients, 0 non-none shadows/filters, 0 dashed borders, 0 warm hexes", () => {
  const cssFiles = ["css/tokens.css", "css/shell.css", "css/menus.css", "game.css"];
  const banned = [
    /linear-gradient\s*\(/i,
    /radial-gradient\s*\(/i,
    /conic-gradient\s*\(/i,
    /feTurbulence/i,
    /\bdashed\b/i,
    /#9a7e48/i,
    /#c8ab6c/i,
    /#ede6d6/i,
    /#f6f1e4/i,
    /#bfb49e/i,
    /#5c4a2a/i,
  ];
  const isNoneVal = (val) => /^none(\s*!important)?$/i.test(val.trim());

  for (const rel of cssFiles) {
    const css = stripCssComments(readGame(rel));
    for (const rx of banned) {
      assert.equal(rx.test(css), false, `${rel} contains banned pattern: ${rx}`);
    }
    for (const m of css.matchAll(/box-shadow\s*:\s*([^;{}]+);/gi)) {
      assert.ok(isNoneVal(m[1]), `Non-none box-shadow in ${rel}: ${m[1].trim()}`);
    }
    for (const m of css.matchAll(/text-shadow\s*:\s*([^;{}]+);/gi)) {
      assert.ok(isNoneVal(m[1]), `Non-none text-shadow in ${rel}: ${m[1].trim()}`);
    }
    for (const m of css.matchAll(/backdrop-filter\s*:\s*([^;{}]+);/gi)) {
      assert.ok(isNoneVal(m[1]), `Non-none backdrop-filter in ${rel}: ${m[1].trim()}`);
    }
  }
});

test("3. index.html wires Phase 1 & Phase 2 CSS/JS in order with 0 audio chrome and 0 Phaser", () => {
  const html = readGame("index.html");

  // Required CSS stylesheets
  const requiredCss = [
    "css/tokens.css",
    "css/shell.css",
    "css/menus.css",
    "game.css",
  ];
  let prevCssIdx = -1;
  for (const cssPath of requiredCss) {
    const idx = html.indexOf(cssPath);
    assert.ok(idx >= 0, `index.html missing stylesheet link: ${cssPath}`);
    assert.ok(idx > prevCssIdx, `index.html stylesheet out of order: ${cssPath}`);
    prevCssIdx = idx;
  }

  // Required Phase 1 & Phase 2 JS modules (may appear as literal filenames or FILES array entries)
  const requiredJs = [
    "deco_art",
    "layout_engine",
    "micro_fx",
    "board_art",
    "eye_vfx",
    "pacing",
    "sheets_v2",
    "shell_views",
  ];
  for (const mod of requiredJs) {
    assert.ok(
      html.includes(`${mod}.js`) || html.includes(`"${mod}"`) || html.includes(`'${mod}'`),
      `index.html missing Phase 1/2 JS module: ${mod}`
    );
  }

  // Zero audio chrome & zero Phaser
  assert.equal(html.includes("global-mute"), false, "index.html must not contain #global-mute");
  assert.equal(html.includes("tut-mute"), false, "index.html must not contain #tut-mute");
  assert.equal(html.includes("♪"), false, "index.html must not contain audio glyph ♪");
  assert.equal(/phaser\.min\.js/i.test(html), false, "index.html must not load phaser.min.js");
});

test("4. audio.js is a silent zero-WebAudio UMD no-op stub preserving all 16 legacy methods", () => {
  const expected = [
    "unlock", "isMuted", "setMuted", "toggleMute",
    "click", "block", "drawer", "cylinderTick", "cylinderLock",
    "blankClick", "liveBang", "graceShatter", "relicShimmer",
    "riteGong", "tutorialReward", "ironSeal",
  ];
  for (const fn of expected) {
    assert.equal(typeof AUDIO[fn], "function", `AUDIO.${fn} must be a function`);
  }
  assert.equal(AUDIO.isMuted(), true, "AUDIO.isMuted() must return true in silent stub");
  assert.equal(AUDIO.toggleMute(), true, "AUDIO.toggleMute() must return true in silent stub");
  assert.doesNotThrow(() => {
    AUDIO.unlock();
    AUDIO.click();
    AUDIO.block();
    AUDIO.blankClick();
    AUDIO.liveBang(true);
    AUDIO.graceShatter(2);
    AUDIO.riteGong();
    AUDIO.ironSeal();
    AUDIO.tutorialReward(true);
  });

  const audioCode = stripComments(readGame("js/audio.js"));
  assert.equal(/AudioContext|webkitAudioContext|createOscillator/i.test(audioCode), false,
    "audio.js must not use WebAudio APIs");
  assert.equal(/523\.25|659\.25|783\.99|1046\.5/.test(audioCode), false,
    "audio.js must not contain arcade chime frequencies");
});

test("5. Central Chamber cylinder, bullet dots & spent-round tracker completely deleted from scene.js, choreo.js & index.html", () => {
  const sceneSrc = readGame("js/scene.js");
  const choreoSrc = readGame("js/choreo.js");
  const htmlSrc = readGame("index.html");
  const forbidden = [
    "_chamberTotal",
    "_chamberSpent",
    "_chamberLive",
    "setChamberState",
    "advanceChamberSpent",
    "_paintCylinder",
    "buildDial",
    "_cylG",
    "_aimG",
    "_altarXY",
    "_altarNote",
    "chamber_center",
    "rAltar",
    "rCyl",
    "diceCeremony",
    "announceHold",
    "revolver-chamber",
  ];
  for (const sym of forbidden) {
    assert.equal(sceneSrc.includes(sym), false, `scene.js still contains banned chamber symbol: ${sym}`);
    assert.equal(choreoSrc.includes(sym), false, `choreo.js still contains banned chamber symbol: ${sym}`);
    assert.equal(htmlSrc.includes(sym), false, `index.html still contains banned chamber symbol: ${sym}`);
  }
  assert.equal(/createRadialGradient|createLinearGradient/.test(sceneSrc), false,
    "scene.js must not use Canvas gradients");
  assert.equal(/9a7e48|c8ab6c|ede6d6|f6f1e4|bfb49e|5c4a2a/i.test(sceneSrc), false,
    "scene.js must not contain warm/gold hexes");
});

test("6. eye_vfx.js enforces 100% Rite Silence Law (0 VISION/INQUEST/SEIZE/DRAGNET/WARRANT/HANDLER animations)", () => {
  const eyeCode = stripComments(readGame("js/eye_vfx.js"));
  const bannedRites = /\b(VISION|INQUEST|SEIZE|DRAGNET|WARRANT|HANDLER)\b|AIM\s+SEIZED/i;
  assert.equal(bannedRites.test(eyeCode), false,
    "eye_vfx.js code must have zero Rite animation references");

  for (const rite of ["VISION", "INQUEST", "SEIZE"]) {
    assert.equal(EYE_VFX.RITUAL_TYPES.includes(rite), false,
      `OLMEyeVFX.RITUAL_TYPES must exclude ${rite}`);
  }
  for (const alias of ["VISION", "DRAGNET", "INQUEST", "WARRANT", "SEIZE", "HANDLER"]) {
    assert.equal(alias in EYE_VFX.RITUAL_ALIAS_MAP, false,
      `OLMEyeVFX.RITUAL_ALIAS_MAP must exclude ${alias}`);
  }
  for (const kept of ["CHAMBER_LOAD", "AIMING", "SHOT_BLANK", "SHOT_LIVE", "SOUL_CLAIMED", "CHALICE", "VENOM", "TOLL", "PURGE", "OMEN", "OATH"]) {
    assert.ok(EYE_VFX.RITUAL_TYPES.includes(kept), `OLMEyeVFX.RITUAL_TYPES missing ${kept}`);
  }

  const surf = EYE_VFX.createSurface(320, 240);
  const rig = EYE_VFX.createEyeRig(surf, { preset: "compact_12p", showStage: false });
  for (const banned of ["VISION", "INQUEST", "SEIZE", "DRAGNET", "WARRANT", "HANDLER"]) {
    assert.throws(() => rig.triggerRitual(banned, {}), RangeError,
      `eyeRig.triggerRitual("${banned}") must throw RangeError`);
  }
  rig.destroy();
});

test("7. pacing.js enforces CHAMBER_LOAD >= 2800ms, major holds >= 1600ms, and zero Rite beats", () => {
  assert.ok(PACING.BEAT_SPECS.CHAMBER_LOAD.minHoldMs >= 3200,
    "CHAMBER_LOAD minHoldMs must be >= 3200ms");
  assert.ok(PACING.BEAT_SPECS.CHAMBER_LOAD.maxHoldMs <= 3800,
    "CHAMBER_LOAD maxHoldMs must be <= 3800ms");
  assert.ok(PACING.getDefaultConfig().minMajorActionHoldMs >= 1600,
    "minMajorActionHoldMs must be >= 1600ms");

  for (const rite of ["VISION", "INQUEST", "SEIZE"]) {
    assert.equal(rite in PACING.BEAT_SPECS, false, `OLMPacing.BEAT_SPECS must exclude ${rite}`);
  }
  assert.deepEqual(PACING.mapWireEventToBeats({ type: "inquest_empty", target: 1 }, { viewerSeat: 0 }), []);
  assert.deepEqual(PACING.mapWireEventToBeats({ type: "searched", taken: null }, { viewerSeat: 0 }), []);
  assert.deepEqual(PACING.mapWireEventToBeats({ type: "trade_private", kind: "declined" }, { viewerSeat: 0 }), []);
});

test("8. sheets_v2.js enforces single-dispatch guard, Trade bluff secrecy, Inquest Relics-only law & Ledger zero-chamber-hint", () => {
  assert.equal(typeof SHEETS_V2.mount, "function");
  const Core = globalThis.OLMCore;
  const Ledger = globalThis.OLMLedger;
  assert.ok(Core && Ledger && Ledger.ChronicleStore);

  // Single-dispatch guard: onDispatch takes precedence over send
  let dispatchCount = 0;
  let sendCount = 0;
  Core.dispatchAction(
    { menuId: "sanctum", onDispatch: () => { dispatchCount++; }, send: () => { sendCount++; } },
    { type: "special", kind: "DRAGNET" }
  );
  assert.equal(dispatchCount, 1, "onDispatch must be called once");
  assert.equal(sendCount, 0, "send must not be called when onDispatch is provided");

  // Trade wire message strips bluff metadata
  const tradeWire = Core.buildWireMessage("propose_trade", {
    to: 1, give: ["PASSPORT"], want: ["POISON"], hasBluff: true,
  }, {});
  assert.deepEqual(tradeWire, { type: "trade_offer", to: 1, give: ["PASSPORT"], want: ["POISON"] });

  // Inquest Relics-only + 0-Relic autoConsumed guard
  for (const r of ["WARRANT", "DRAGNET", "HANDLER"]) {
    assert.throws(() => Core.buildWireMessage("inquest_steal", { name: r }, {}), /Rites cannot be stolen/);
  }
  assert.equal(Core.buildWireMessage("inquest_steal", { autoConsumed: true }, {}), null);

  // Ledger zero chamber counts & plural SAINTS flip decree
  const reloadDecree = Ledger.ChronicleStore.formatEventToDecree({ type: "reload", total: 6, live: 4 }, {});
  assert.ok(reloadDecree && !reloadDecree.text.includes("6") && !reloadDecree.text.includes("4"),
    "Ledger reload decree must omit chamber counts");
  const flipDecree = Ledger.ChronicleStore.formatEventToDecree(
    { type: "flip", actor: 0, target: 1, to_team: "SAINTS" },
    { roster: { 0: "A.B.", 1: "C.D." } }
  );
  assert.ok(flipDecree && /(?:TO|→)\s*SAINT/.test(flipDecree.text),
    "Ledger flip decree must recognize plural SAINTS");
});

test("9. layout_engine.js solves all 6 target viewports (5p & 12p) with zero overlap", () => {
  const viewports = [
    [375, 667],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
  ];
  for (const [w, h] of viewports) {
    for (const n of [5, 12]) {
      const geom = LAYOUT.computeSanctumGeometry(w, h, n);
      assert.equal(geom.seats.length, n, `${w}x${h} ${n}p seat count mismatch`);
      assert.equal(geom.metrics.passed, true, `${w}x${h} ${n}p layout failed overlap check`);
      assert.ok(geom.stage.w > 0 && geom.stage.h > 0, `${w}x${h} ${n}p invalid stage dims`);
    }
  }
});

test("10. tutorial_coach.js has zero fake clicks and game.css keeps #tut-orient-card interactive", () => {
  const tutCode = stripComments(readGame("js/tutorial_coach.js"));
  assert.equal(tutCode.includes("inspect_chamber"), false,
    "tutorial_coach.js still contains fake-click step inspect_chamber");
  assert.equal(tutCode.includes("inspect_self"), false,
    "tutorial_coach.js still contains fake-click step inspect_self");
  assert.equal(tutCode.includes("chamber_center"), false,
    "tutorial_coach.js still references deleted chamber_center");
  assert.equal(tutCode.includes("advanceChamberSpent"), false,
    "tutorial_coach.js still calls deleted scene.advanceChamberSpent()");

  const css = stripCssComments(readGame("game.css"));
  const hasPointerAuto = (selector) => {
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (m[1].includes(selector) && /pointer-events\s*:\s*auto\b/i.test(m[2])) return true;
    }
    return false;
  };
  assert.ok(
    hasPointerAuto("#tut-orient-card") || hasPointerAuto("#tut-next-btn"),
    "game.css must set pointer-events: auto on #tut-orient-card and/or #tut-next-btn"
  );
});
