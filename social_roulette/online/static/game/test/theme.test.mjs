import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const THEME = createRequire(import.meta.url)("../js/theme.js");   // UMD module.exports branch

test("all six engine enums are mapped to canonical One Last Mercy Relic names", () => {
  const want = { PASSPORT: "CHALICE", TERMS: "OATH", GEIGER: "OMEN",
                 POISON: "VENOM", MAGNET: "PURGE", SHAKEDOWN: "TOLL" };
  for (const [k, v] of Object.entries(want)) assert.equal(THEME.ITEMS[k].name, v);
});

test("all three specials are mapped to canonical One Last Mercy Rite names", () => {
  const want = { WARRANT: "INQUEST", DRAGNET: "VISION", HANDLER: "SEIZE" };
  for (const [k, v] of Object.entries(want)) assert.equal(THEME.SPECIALS[k].name, v);
});

test("all 9 Relics and Rites have mutually distinct 3-letter codes and non-blank curated icons", () => {
  const all = [...Object.values(THEME.ITEMS), ...Object.values(THEME.SPECIALS)];
  const codes = all.map((x) => x.short);
  const icons = all.map((x) => x.icon);
  assert.equal(new Set(codes).size, 9);
  assert.equal(new Set(icons).size, 9);
  const blanks = new Set([7, 39, 47]);
  for (const ic of icons) {
    assert.ok(ic >= 0 && ic <= 46 && !blanks.has(ic), `invalid/blank icon index ${ic}`);
  }
});

test("points match the public POINT_VALUE table (game_guide:110)", () => {
  const pts = { PASSPORT: 6, SHAKEDOWN: 6, GEIGER: 5, POISON: 5, MAGNET: 4, TERMS: 4 };
  for (const [k, v] of Object.entries(pts)) assert.equal(THEME.ITEMS[k].pts, v);
});

test("teams: SAINTS/SINNERS hairline frames — A full alpha, B half", () => {
  assert.equal(THEME.TEAMS.RED.name, "SAINTS");
  assert.equal(THEME.TEAMS.RED.plate, 0xffffff);
  assert.equal(THEME.TEAMS.RED.tk, 1);
  assert.equal(THEME.TEAMS.RED.fa, 1);
  assert.equal(THEME.TEAMS.BLUE.name, "SINNERS");
  assert.equal(THEME.TEAMS.BLUE.plate, 0x000000);
  assert.equal(THEME.TEAMS.BLUE.tk, 1);
  assert.equal(THEME.TEAMS.BLUE.fa, 0.5);
});

test("seatName: roster (string keys) wins, truncated 8 upper; bots get codenames", () => {
  assert.equal(THEME.seatName(0, { "0": "alexandra" }), "ALEXANDR");
  assert.equal(THEME.seatName(2, { "0": "a" }), THEME.CODENAMES[2]);
  assert.equal(THEME.seatName(3, null), THEME.CODENAMES[3]);
  assert.equal(THEME.CODENAMES.length, 12);
  assert.equal(new Set(THEME.CODENAMES).size, 12);
});

test("VISION/INQUEST post-flip copy and canonical ERROR_MAP parity", () => {
  assert.ok(
    THEME.COPY.visionSub.includes("RELICS & RITES"),
    `COPY.visionSub must include "RELICS & RITES", got: ${THEME.COPY.visionSub}`
  );
  assert.equal(
    THEME.COPY.visionSub.includes("RITES STAY HIDDEN"),
    false,
    `COPY.visionSub must not say "RITES STAY HIDDEN", got: ${THEME.COPY.visionSub}`
  );
  assert.match(
    THEME.SPECIALS.DRAGNET.blurb,
    /RELICS\s*&\s*RITES/i,
    `DRAGNET.blurb must mention Relics & Rites, got: ${THEME.SPECIALS.DRAGNET.blurb}`
  );
  assert.match(
    THEME.SPECIALS.WARRANT.blurb,
    /RELIC/i,
    `WARRANT.blurb must restrict INQUEST to Relics, got: ${THEME.SPECIALS.WARRANT.blurb}`
  );
  assert.equal(
    /TAKE ONE THING/i.test(THEME.SPECIALS.WARRANT.blurb),
    false,
    `WARRANT.blurb must not say "TAKE ONE THING", got: ${THEME.SPECIALS.WARRANT.blurb}`
  );

  for (const [raw, forbiddenWord] of [
    ["the line has ended", "line"],
    ["can only trade with a living teammate", "teammate"],
    ["no handler left", "handler"],
  ]) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(THEME.ERROR_MAP, raw),
      `ERROR_MAP missing canonical mapping for "${raw}"`
    );
    const mapped = THEME.formatError(raw);
    assert.ok(mapped && mapped.length > 0, `formatError("${raw}") must return non-empty string`);
    assert.equal(
      mapped.toLowerCase().includes(forbiddenWord),
      false,
      `formatError("${raw}") still leaks legacy word "${forbiddenWord}": "${mapped}"`
    );
  }
});
