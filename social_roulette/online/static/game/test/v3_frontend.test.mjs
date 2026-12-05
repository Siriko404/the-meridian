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

const THEME = require("../js/theme.js");
const AUDIO = require("../js/audio.js");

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

test("2. game.css enforces pure 1-bit Art Deco (0 gradients, 0 text-shadow, 0 blur glow, 0 gold/beige)", () => {
  const css = readGame("game.css");
  const banned = [
    /linear-gradient\s*\(/i,
    /radial-gradient\s*\(/i,
    /conic-gradient\s*\(/i,
    /text-shadow\s*:/i,
    /feTurbulence/i,
    /backdrop-filter\s*:/i,
    /#9a7e48/i,
    /#c8ab6c/i,
    /#ede6d6/i,
    /#f6f1e4/i,
    /#bfb49e/i,
    /#5c4a2a/i,
  ];
  for (const rx of banned) {
    assert.equal(rx.test(css), false, `game.css contains banned slop pattern: ${rx}`);
  }
  // Every box-shadow must be 'none', a zero-blur var(--frame-*)/var(--shadow-hard*), or have 0 blur radius
  for (const m of css.matchAll(/box-shadow\s*:\s*([^;]+);/gi)) {
    const val = m[1].trim();
    if (val === "none" || /^var\(--(frame-|shadow-hard)/.test(val)) continue;
    assert.fail(`Unexpected/potentially blurred box-shadow in game.css: ${val}`);
  }
});

test("3. Central Chamber cylinder, bullet dots & spent-round tracker completely deleted from scene.js, choreo.js & index.html", () => {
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
});

test("4. scene.js implements one-shot 1-bit chamberLoadBanner (TOTAL, LIVE, BLANK) with zero persistence", () => {
  const sceneSrc = readGame("js/scene.js");
  assert.match(sceneSrc, /async\s+chamberLoadBanner\s*\(\s*total\s*,\s*live/);
  assert.match(sceneSrc, /ROUNDS/);
  assert.match(sceneSrc, /LIVE/);
  assert.match(sceneSrc, /BLANK/);
  assert.match(sceneSrc, /layer\.destroy\(\)/);
  // Zero gradients or warm hexes in scene.js
  assert.equal(/createRadialGradient|createLinearGradient/.test(sceneSrc), false);
  assert.equal(/9a7e48|c8ab6c|ede6d6|f6f1e4|bfb49e|5c4a2a/i.test(sceneSrc), false);
});

test("5. scene.js implements 1-bit All-Seeing Eye geometry, gaze tracking, blink & skip-safe clearEyeFx", () => {
  const sceneSrc = readGame("js/scene.js");
  const sceneCode = stripComments(sceneSrc);
  const requiredMethods = [
    "_buildEye(",
    "_paintEyeHalo(",
    "_paintEyeBody(",
    "setEyePublicTarget(",
    "setLocalAimGaze(",
    "clearLocalAimGaze(",
    "eyeBlink(",
    "clearEyeFx(",
    "eyeBeam(",
    "eyeTwinThread(",
    "eyePulse(",
  ];
  for (const m of requiredMethods) {
    assert.ok(sceneCode.includes(m), `scene.js missing All-Seeing Eye method: ${m}`);
  }
  assert.ok(sceneCode.includes("beamTargetId"), "scene.js missing transient _eye.beamTargetId priority override");
  assert.ok(sceneCode.includes('kind === "eye_center"'), "scene.js missing eye_center tutorial bounds");
  // Dead portraits must use 1-bit deadMaskG, not .setAlpha(0.32) gray fade
  assert.ok(sceneCode.includes("deadMaskG"), "scene.js missing 1-bit deadMaskG checkerboard");
  assert.equal(/\.setAlpha\s*\(\s*0\.32\s*\)/.test(sceneCode), false, "scene.js still calls .setAlpha(0.32) gray fade");
});

test("6. choreo.js drives All-Seeing Eye beams & twin trade thread with zero anonymous Rite leaks & skip safety", () => {
  const choreoSrc = readGame("js/choreo.js");
  assert.ok(choreoSrc.includes("scene.chamberLoadBanner("), "choreo.js must call scene.chamberLoadBanner");
  assert.ok(choreoSrc.includes("scene.eyeBeam("), "choreo.js must call scene.eyeBeam");
  assert.ok(choreoSrc.includes("scene.eyeTwinThread("), "choreo.js must call scene.eyeTwinThread for settled trades");
  assert.ok(choreoSrc.includes("finally") && choreoSrc.includes("scene.clearEyeFx()"),
    "choreo.js must call scene.clearEyeFx() inside finally for CHOREO.skip() safety");
  // SHAKEDOWN (TOLL) beam must be pure STARK (#FFFFFF), never CRIMSON
  const shakedownBlock = choreoSrc.slice(
    choreoSrc.indexOf('it === "SHAKEDOWN"'),
    choreoSrc.indexOf('it === "TERMS"')
  );
  assert.ok(shakedownBlock.includes("color: STARK"), "SHAKEDOWN beam must use STARK (#FFFFFF)");
  assert.equal(shakedownBlock.includes("CRIMSON"), false, "SHAKEDOWN beam must never use CRIMSON");
  // Private notes (searched / trade_private) must NEVER trigger any Eye method
  const searchedBlock = choreoSrc.slice(
    choreoSrc.indexOf('e.type === "searched"'),
    choreoSrc.indexOf('e.type === "trade_private"')
  );
  assert.equal(/eyeBeam|eyePulse|eyeBlink|eyeTwinThread/.test(searchedBlock), false,
    "searched private note must never trigger All-Seeing Eye reaction");
  // Local aim gaze in scene.js must exclude INQUEST, seize, and trade
  const sceneSrc = readGame("js/scene.js");
  assert.ok(sceneSrc.includes("isInquest") && sceneSrc.includes("allowAimGaze"),
    "scene.js pickSeat must whitelist allowAimGaze away from INQUEST/seize/trade");
});

test("7. scene.js 3-tier seat ring (5p, 8p, 12p) has mathematically zero overlap at 390x844", () => {
  const CX = 195;
  const tiers = [
    { n: 5, S: 72, cy: 408, rx: 130, ry: 154, rEye: 46, pGap: 17, pH2: 11, dGap: 9, dR: 3.0, aOff: 43 },
    { n: 8, S: 58, cy: 408, rx: 134, ry: 174, rEye: 42, pGap: 15, pH2: 10, dGap: 8, dR: 2.5, aOff: 35 },
    { n: 12, S: 44, cy: 404, rx: 144, ry: 206, rEye: 38, pGap: 11, pH2: 8, dGap: 7.5, dR: 2.2, aOff: 25 },
  ];
  for (const L of tiers) {
    const seats = [];
    for (let i = 0; i < L.n; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 2 / L.n);
      const x = Math.round(CX + L.rx * Math.cos(a));
      const y = Math.round(L.cy + L.ry * Math.sin(a));
      const leftHalf = Math.cos(a) < -0.2;
      const hs = L.S / 2;
      const top = y - Math.max(hs + 4, L.aOff + 4);
      const bot = y + hs + L.pGap + L.pH2;
      const left = x - (leftHalf ? hs + L.dGap + L.dR : hs + 4);
      const right = x + (leftHalf ? hs + 4 : hs + L.dGap + L.dR);
      assert.ok(top > 112, `${L.n}p seat ${i} overlaps Top HUD (top=${top})`);
      assert.ok(bot < 668, `${L.n}p seat ${i} overlaps bottom scan/dock zone (bot=${bot})`);
      assert.ok(left > 0 && right < 390, `${L.n}p seat ${i} clips canvas edge (${left}..${right})`);
      const dxEye = Math.max(0, Math.abs(x - CX) - (hs + 4));
      const dyEye = Math.max(0, Math.max((y - hs) - L.cy, L.cy - bot, 0));
      assert.ok(Math.hypot(dxEye, dyEye) > L.rEye, `${L.n}p seat ${i} overlaps All-Seeing Eye`);
      seats.push({ x, y, hs, top, bot });
    }
    for (let i = 0; i < seats.length; i++) {
      for (let j = i + 1; j < seats.length; j++) {
        const s1 = seats[i], s2 = seats[j];
        const gx = Math.max(0, Math.abs(s1.x - s2.x) - (s1.hs + 4) * 2);
        const gy = Math.max(0, Math.max(s1.top - s2.bot, s2.top - s1.bot));
        assert.ok(Math.hypot(gx, gy) > 0, `${L.n}p seats ${i} & ${j} overlap with brackets/arrow`);
      }
    }
  }
});

test("8. audio.js exports dark macabre SFX cleanly in headless Node with zero goofy arcade chimes", () => {
  const expected = [
    "unlock", "isMuted", "setMuted", "toggleMute",
    "click", "block", "drawer", "cylinderTick", "cylinderLock",
    "blankClick", "liveBang", "graceShatter", "relicShimmer",
    "riteGong", "tutorialReward", "ironSeal",
  ];
  for (const fn of expected) {
    assert.equal(typeof AUDIO[fn], "function", `AUDIO.${fn} must be a function`);
  }
  // Safe no-op execution in headless Node (no AudioContext)
  assert.doesNotThrow(() => {
    AUDIO.click();
    AUDIO.block();
    AUDIO.blankClick();
    AUDIO.liveBang(true);
    AUDIO.graceShatter(2);
    AUDIO.riteGong();
    AUDIO.ironSeal();
    AUDIO.tutorialReward(true);
  });
  const audioSrc = readGame("js/audio.js");
  // Zero bright C-major / arcade fanfare frequencies
  assert.equal(/523\.25|659\.25|783\.99|1046\.5/.test(audioSrc), false,
    "audio.js contains bright C-major arcade chime frequencies");
});

test("9. tutorial_coach.js has fake_click_steps == 0 (zero fake portrait/chamber clicks)", () => {
  const tutCode = stripComments(readGame("js/tutorial_coach.js"));
  assert.equal(tutCode.includes("inspect_chamber"), false,
    "tutorial_coach.js still contains fake-click step inspect_chamber");
  assert.equal(tutCode.includes("inspect_self"), false,
    "tutorial_coach.js still contains fake-click step inspect_self");
  assert.equal(tutCode.includes("chamber_center"), false,
    "tutorial_coach.js still references deleted chamber_center");
  assert.equal(tutCode.includes("advanceChamberSpent"), false,
    "tutorial_coach.js still calls deleted scene.advanceChamberSpent()");
});

test("10. game.css enables pointer-events: auto for #tut-orient-card / #tut-next-btn and scene.js closes thread in winnerScene", () => {
  const css = stripComments(readGame("game.css"));
  const hasPointerAuto = (selector) => {
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const sel = m[1];
      const body = m[2];
      if (sel.includes(selector) && /pointer-events\s*:\s*auto\b/i.test(body)) {
        return true;
      }
    }
    return false;
  };
  assert.ok(
    hasPointerAuto("#tut-orient-card") || hasPointerAuto("#tut-next-btn"),
    "game.css must set pointer-events: auto on #tut-orient-card and/or #tut-next-btn"
  );
  assert.ok(
    hasPointerAuto("#tut-orient-card"),
    "game.css must set pointer-events: auto on #tut-orient-card so Step 1 card is interactive"
  );

  const sceneCode = stripComments(readGame("js/scene.js"));
  const winIdx = sceneCode.indexOf("winnerScene(");
  assert.ok(winIdx >= 0, "scene.js must define winnerScene()");
  const afterWin = sceneCode.slice(winIdx, winIdx + 1200);
  assert.match(
    afterWin,
    /this\.closeThread\s*\(\s*\)/,
    "scene.js winnerScene() must call this.closeThread() to prevent underlying thread overlap"
  );
});
