/* THEME — the ONE display table for ONE LAST MERCY (Canonical v2 Naming Bible + Pure 1-Bit Art Deco Palette).
 * Engine enums remain untouched for clean protocol compatibility; every user-facing
 * name, 3-letter code, curated Darkmoonfire icon index, palette token, and UI copy lives here.
 * UMD so Node tests and browser scripts share the exact same single source of truth. */
(function (global) {
  "use strict";

  // Pure 1-Bit Minimal Art Deco x Dark Macabre Palette
  // EXACT 3-COLOR INVARIANT: #000000 (ABYSS), #FFFFFF (STARK), #C8102E (ARTERIAL lethal-only).
  // ZERO gold, ZERO brass, ZERO beige/cream/parchment, ZERO gray.
  // Note: Legacy aliases below are retained strictly for backward-compatible imports;
  // all draw code MUST express hierarchy via 1-bit structural grammar (polarity inversion,
  // stepped hairlines, dashed borders, and Bayer/woodcut pixel dithering), never gray/brass tints.
  const PALETTE = {
    // === CANONICAL 3-COLOR TOKENS ===
    ABYSS:        0x000000,
    ABYSS_HEX:    "#000000",
    STARK:        0xffffff,
    STARK_HEX:    "#ffffff",
    CRIMSON:      0xc8102e, // STRICTLY in-game blood/lethal/danger/live threat ONLY
    CRIMSON_HEX:  "#c8102e",

    // === DEPRECATED LEGACY ALIASES (STRICTLY MAPPED TO THE 3 COLORS ONLY) ===
    VOID:         0x000000,
    STAGE:        0x000000,
    PLATE:        0x000000,
    ELEVATED:     0x000000,
    BONE:         0xffffff,
    BONE_HEX:     "#ffffff",
    BONE_HI:      0xffffff,
    PARCHMENT:    0xffffff,
    PARCHMENT_H:  "#ffffff",
    ASH:          0xffffff,
    ASH_HEX:      "#ffffff",
    CHARCOAL:     0xffffff,
    CHARCOAL_H:   "#ffffff",
    HAIRLINE:     0xffffff,
    PEWTER:       0xffffff,
    PEWTER_HI:    0xffffff,
    BRASS_DEEP:   0xffffff,
    BRASS:        0xffffff,
    BRASS_HEX:    "#ffffff",
    BRASS_HI:     0xffffff,
    BRASS_HI_H:   "#ffffff",
  };

  // Final curated Darkmoonfire Mystery_Icons.png indices (16x16, 8x6 grid, frames 0..47).
  // Verified non-blank (excludes #7, #39, #47) and 9/9 mutually distinct across Relics & Rites.
  const ITEMS = {
    PASSPORT:  { name: "CHALICE", short: "CHA", icon: 4,  pts: 6, blurb: "+1 GRACE (MAX 5)" },
    SHAKEDOWN: { name: "TOLL",    short: "TOL", icon: 22, pts: 6, blurb: "ENEMY ONLY · PAY 6/4 OR SKIP · NO STACK" },
    GEIGER:    { name: "OMEN",    short: "OME", icon: 30, pts: 5, blurb: "COUNT LIVE ROUNDS IN NEXT 2" },
    POISON:    { name: "VENOM",   short: "VEN", icon: 11, pts: 5, blurb: "LIVE BLEEDS +1 · BLANK WASTES · NO STACK" },
    MAGNET:    { name: "PURGE",   short: "PUR", icon: 3,  pts: 4, blurb: "EJECT ROUND · RELOADS IF EMPTY" },
    TERMS:     { name: "OATH",    short: "OAT", icon: 43, pts: 4, blurb: "CAN'T SHOOT YOU · ENDS ON NEXT SHOT" },
  };

  // SIDE = POLARITY: plates carry the side; frames are 1px hairline —
  // SAINTS stark inverted (#ffffff plate / #000000 ink), SINNERS abyss (#000000 plate / #ffffff ink).
  const TEAMS = {
    RED:  { name: "SAINTS",  plate: 0xffffff, text: "#000000", tk: 1, fa: 1 },
    BLUE: { name: "SINNERS", plate: 0x000000, text: "#ffffff", tk: 1, fa: 0.5 },
  };

  // One-shot Rites of the Angel (0 pts, never drawn/recharged, tradable, anonymous).
  const SPECIALS = {
    WARRANT: { name: "INQUEST", short: "INQ", icon: 32, blurb: "SEARCH ONE SOUL'S RELICS — TAKE ONE" },
    DRAGNET: { name: "VISION",  short: "VIS", icon: 23, blurb: "SEE EVERY SOUL'S RELICS & RITES — ONCE" },
    HANDLER: { name: "SEIZE",   short: "SEI", icon: 33, blurb: "RE-AIM SHOT (NO SELF IN 1V1) — SECRET" },
  };

  // Shades (AI bots) wear 12 distinct monograms — no repeats up to 12 souls.
  const CODENAMES = ["V.K.", "C.W.", "J.L.", "N.D.", "W.N.", "H.Y.", "M.T.", "P.K.",
                     "R.S.", "E.F.", "L.O.", "T.B."];

  const ICON = {
    revolver: 0, heart: 20, ledger: 37, briefcase: 40, envelope: 14,
    poison: 11, venom: 11, phone: 38,
  };

  const COPY = {
    title: "ONE LAST MERCY",
    subtitle: "ALL SOULS DEAD · ONE RETURNS",
    wager: "THE WAGER",
    winnerSub: "LAST SOUL STANDING",
    noMercy: "NO MERCY",
    deadStamp: "CLAIMED",
    venomArmed: "VENOM ARMED",
    gracePlus: "+1 GRACE",
    venomTick: "−1 VENOM",
    forTheFallen: "FOR THE FALLEN",
    refill: "REFILL",
    dissolved: "NO SIDES LEFT · FREE FOR ALL",
    oddSoul: "THE ODD SOUL",
    tablePaused: "TABLE PAUSED",
    pausedWaiting: "PAUSED — WAITING",
    hostDecides: "THE HOST DECIDES",
    coldPaused: "THIS TABLE WAS PAUSED",
    holdPrompt: "FIVE MINUTES PASSED — YOUR CALL, HOST",
    summonShades: "SUMMON SHADES",
    summonShadesSub: "MISSING SEATS PLAY ON AS BOTS",
    endWager: "END WAGER",
    endWagerSub: "CLOSE THE RECORD — NO WINNER",
    confirm: "✓ CONFIRM",
    cancel: "✕ CANCEL",
    close: "✕ CLOSE",
    back: "◂ BACK",
    relics: "RELICS",
    noRelics: "NO RELICS",
    rites: "RITES",
    ritesHeader: "RITES OF THE ANGEL",
    ritesSub: "ONE-SHOT POWERS — NOT CURRENCY, NEVER FINED",
    overpay: "OVERPAY IS BURNED — NO CHANGE",
    bluffNote: "OFFERS MAY BLUFF — THE ANGEL VERIFIES",
    oneSideLockout: "ONE SIDE REMAINS — CONVERT SOMEONE, OR FACE THE GUN",
    forcedSelfNote: "NO LEGAL TARGETS — YOU FACE THE GUN (CONVERT SOMEONE TO CHANGE THAT)",
    tollHeader: "TOLL",
    tollTaxed: "YOU ARE TAXED",
    tollTap: "YOU ARE TAXED — TAP RELICS",
    tollBand: "TOLL — PAY FOR YOUR TURN, OR SKIP",
    tollPay6: "PAY 6 — FULL TURN",
    tollPay6Sub: "TALK, TRADE, EVERYTHING",
    tollPay4: "PAY 4 — SHOOT ONLY",
    tollPay4Sub: "SHOOT ONLY — NO TALK, NO TRADES, NO RELICS",
    tollSkip: "SKIP TURN",
    tollSkipSub: "PAY NOTHING — SIT IT OUT",
    visionSub: "EVERY SOUL'S RELICS & RITES",
    inquestTakeNothing: "TAKE NOTHING",
    inquestWalkAway: "WALK AWAY",
    seizePrompt: "THEIR SHOT — TAP THE REAL TARGET",
    leaveTitle: "LEAVE TABLE?",
    leaveSub: "YOUR SEAT BECOMES A SHADE BOT — THE WAGER CONTINUES",
    leaveConfirm: "✓ LEAVE TO SHADE",
    leaveStay: "✕ STAY",
    tutOn: "GUIDED TUTORIAL · ON",
    tutOff: "GUIDED TUTORIAL · OFF",
    tutSkipped: "SKIPPED — REAL WAGER STARTS IMMEDIATELY",
    tutSolo: "HANDS-ON GUIDED TUTORIAL BEFORE REAL WAGER",
    tutNext: "NEXT",
    tutBeginWager: "ENTER REAL WAGER",
    tutDoneToast: "TUTORIAL COMPLETE — REAL WAGER BEGINS",
  };

  // Client-side translation map for backward-compatible server error strings.
  const ERROR_MAP = {
    "two letters make a monogram": "two letters make your initials",
    "papers need a face": "choose a face",
    "no such papers": "no such mark",
    "papers not in order": "mark not found",
    "too many papers issued, try later": "too many marks issued, try later",
    "a car code is 3 to 12 letters or digits": "a table code is 3 to 12 letters or digits",
    "the car has departed": "the wager has begun",
    "the car is full": "the table is full",
    "the car is held": "the table is paused",
    "5 to 12 seats, never fewer than aboard": "5 to 12 souls, never fewer than seated",
    "the manifest is not ready": "not everyone is ready",
    "the line is still running": "the wager is still running",
    "no shakedown to settle": "no toll to pay",
    "a warrant is already open": "an inquest is already open",
    "no warrant of yours is open": "no inquest of yours is open",
    "the trigger is already held": "the hand is already seized",
    "the line has ended": "the wager has ended",
    "can only trade with a living teammate": "can only trade with a living ally",
    "no handler left": "no seize left",
  };

  const MAX_COVER = 5, MAX_PER_TYPE = 3, MAX_TOTAL = 8;

  function itemName(en) {
    if (ITEMS[en]) return ITEMS[en].name;
    if (SPECIALS[en]) return SPECIALS[en].name;
    return String(en);
  }
  function itemShort(en) {
    if (ITEMS[en]) return ITEMS[en].short;
    if (SPECIALS[en]) return SPECIALS[en].short;
    return String(en).slice(0, 3).toUpperCase();
  }
  function itemIcon(en) {
    if (ITEMS[en]) return ITEMS[en].icon;
    if (SPECIALS[en]) return SPECIALS[en].icon;
    return ICON.envelope;
  }
  function formatError(msg) {
    const s = String(msg || "").trim();
    return ERROR_MAP[s.toLowerCase()] || s;
  }
  function seatName(seat, roster) {
    const n = roster && (roster[seat] != null ? roster[seat] : roster[String(seat)]);
    return n ? String(n).slice(0, 8).toUpperCase() : CODENAMES[seat % CODENAMES.length];
  }

  const THEME = {
    PALETTE, ITEMS, SPECIALS, TEAMS, CODENAMES, ICON, COPY, ERROR_MAP,
    MAX_COVER, MAX_PER_TYPE, MAX_TOTAL,
    itemName, itemShort, itemIcon, formatError, seatName,
    CREDITS: "ART: JJ99 · DARKMOONFIRE",
  };
  global.THEME = THEME;
  if (typeof module !== "undefined" && module.exports) module.exports = THEME;
})(typeof window !== "undefined" ? window : globalThis);
