# One Last Mercy — Live Playtest Overhaul Design Spec

**Date:** 2026-12-06
**Branch:** `uiv2-client` (baseline `3148e54`)
**Status:** Draft — Pending Owner Approval (HARD GATE before execution)

## 1. Purpose & Trigger

First-person live phone playtesting of `3148e54` surfaced 3 systemic integration defects (wrong-seat targeting, z-order occlusion behind opaque avatar frames, scale anchor drift) plus 7 high-impact craft, UX, layout, rules, and identity upgrades. This spec locks the exact architecture, Game-Rule Gate boundaries, 4-track execution plan, and logically-complete QA invariants before any code edit or Gemini dispatch.

## 2. Confirmed Root Causes in Current Code

1. **Ritual Occlusion Behind Avatars (`board_art.js:3844-3865`):** `Layer 1: drawEye` renders the entire `eyeRig` (including beams, cages, plaques, `PURGE`, `OATH`, `TOLL`, `CHAMBER_LOAD`) *before* `Layer 2: drawSeatReliquary` (opaque `#000000` portrait cards). On mobile, the player's own bottom avatar completely covers the `CHAMBER_LOAD` plaque.
2. **Wrong-Player Targeting (`eye_vfx.js:1447-1454, 3300-3318, 4841-4863`):** `getSeatAnchor` indexes `anchors[seatId]` on the rotated seat array before matching `id`, and `findSeatById` / `resolveSeat` match `i === seatId`. Whenever `you !== 0`, rituals target the wrong player.
3. **Cross-Scale Displacement (`eye_vfx.js:3314-3315`):** `getSeatAnchor` hardcodes `halfW/halfH` (`40/52` desktop, `22/26` mobile) instead of reading each seat's live `frameRect` from `board_art.js` / `layout_engine.js`.

## 3. Architectural Changes (10 Locked Requirements)

### R1. Split-Layer Rendering & Strict `seat.id` Anchor Authority
- Split `OLMEyeVFX` into two explicit render passes called by `scene.js` / `board_art.js`:
  - **Layer 1 (`drawEyeBase`):** Sanctum Eye centerpiece + idle gaze/blinks + heartbeat tension rings (strictly under Layer 2 seats).
  - **Layer 5B (`drawEyeRitualOverlay`):** All active ritual beams, target cages/runes, impact bursts, and `CHAMBER_LOAD` spectacle (strictly *above* Layer 2 Reliquaries, Layer 3 Pips, Layer 4 Badges, and Layer 5 Callouts).
- **Single Anchor Authority:** Replace every array-index lookup (`anchors[seatId]`, `i === seatId`) in `eye_vfx.js` with an `Object.create(null)` map `anchorsById[String(seat.id)]` carrying exact live integer `{ cx, cy, x, y, w, h, halfW, halfH, frameRect }` straight from `board_art.js`.
- **No silent fallback to wrong seats:** Missing seat IDs fail loudly in tests rather than silently firing on another player.

### R2. Unmistakable "Your Move" Presence State
- When `view.current === view.you && view.winner == null`, trigger an unmistakable multi-channel active-turn shift:
  - High-contrast stepped double-border & corner finials around the player's own bottom-left Reliquary + bottom dock frame (white during Talk, arterial `#C8102E` during Action).
  - Active turn header/perimeter emphasis + Eye gaze lock on `you`.
  - Clear visual separation from passive waiting state at a glance on both `375x667` phone and `1920x1080` desktop.

### R3. Living Eye Heartbeat Escalation & Timeout Fine Sting
- **Rhythmic Heartbeat Pulse (`lub-dub`):** Present from the start of every turn timer, accelerating smoothly in BPM/frequency and amplitude as remaining time drains toward `0` (in strict 1-bit `#000`/`#FFF`/`#C8102E` geometry — zero CSS blur/gradients).
- **Talk Phase (`phase === "talk"`):** White Eye (`#FFFFFF`), calm watchfulness → rising heartbeat tempo + progressively tenser brow/micro-saccades locked onto the active speaker as Talk drains.
- **Action Phase (`phase === "aiming"`):** Instant dramatic snap to arterial crimson `#C8102E` with a **vertical serpentine/snake-slit pupil** locked onto the active player, accelerating heartbeat + rising agitation as the action clock approaches `0`.
- **Timeout Fine Ritual (`FINE_STING`):** Distinct quick, sharp warning sting/fang-strike from the angry crimson snake-Eye onto the stalling player ("move now!" nudge) — visually unmistakable from the slower, heavier lethal `SHOT_LIVE` ritual.
- *Game-Rule Gate:* Driven strictly by public `phase`, `current`, `timer`, and public `fine` events; zero hidden-info leakage.

### R4. Mobile-First Bottom Dock Redesign & Table Space Expansion (+ Desktop Parity)
- **Mobile (`< 768px`):**
  - Remove `YOU` from the bottom of the opponent ring (freeing the lower table arc so opponents spread wider and the Eye/rituals breathe cleanly).
  - Anchor the player's own Reliquary (portrait + Grace pips + active status badges + active-turn frame) in the **bottom-left** of the dock.
  - Place the **3 main action buttons** (`YOUR MOVE`, `RELICS`, `LEDGER`) cleanly to the **right** of the player's avatar inside a taller, grounded lower dock frame.
  - Anchor the compact **Live Event Bar** directly above/beside the bottom-left dock band so the player's eye naturally tracks `[Avatar | Actions]` + `[Live Feed]`.
- **Desktop (`>= 768px`):**
  - Preserve full Sanctum proportions with a matching grounded bottom-left `YOU` Reliquary + right-side 3-control bar + aligned compact Event Bar so both platforms share one unified muscle memory.

### R5. Symbol-Driven Live Event Bar & Chronicle Redesign (Zero Text Bombardment)
- **Kill rapid huge text banners:** Remove verbose, flashing center/top text announcements for routine actions. Reserve minimal diegetic callouts strictly for critical private notices (e.g., private `PURGE`/`OMEN`/`searched` feedback) or major state shifts.
- **Unified CS-Killfeed Visual Grammar (`[Actor] [Action Icon] [Target]`):**
  - **Live Event Bar:** Compact 2–3 row persistent feed anchored near the bottom-left dock, showing recent public events as crisp 1-bit pixel symbols + compact seat initials/badges (e.g., `[A.B.] [SHOT_LIVE_ICON] [C.D.] -1`, `[A.B.] [CHALICE_ICON] +1`, `[A.B.] [TOLL_ICON] [C.D.]`, `[A.B.] [TRADE_ICON] [C.D.]`, `[FINE_ICON] [A.B.]`).
  - **Ledger Chronicle:** Retain the Chronicle tab inside Ledger, redesigned from prose sentences to the exact same icon-first symbol rows so players scan match history in `< 0.5s` without reading paragraphs.
- *Game-Rule Gate:* Rites (`VISION`, `INQUEST`, `SEIZE`) emit **0** Event Bar / Chronicle entries; `PURGE` emits neutral shell-purge symbol publicly (ejected shell type never shown to bystanders); `OMEN` emits cast symbol only (scan count strictly caster-private); `CHAMBER_LOAD` never persists shell counts in the Event Bar or Chronicle after its one-shot ritual completes.

### R6. Phase-Filtered `YOUR MOVE` Menu Flow (Zero Confusing Locked Buttons)
- **Talk Phase (`phase === "talk"`):** Do **NOT** render locked `SHOOT` or `CONVERT` cards inside `YOUR MOVE`. Render a focused, zero-friction Talk panel with:
  - Primary **`PASS TALK`** button with an inline **confirm step** (`PASS TALKING PHASE` → `CONFIRM PASS` / `CANCEL`) so players intentionally enter the 30s Action window.
  - Talk-legal social actions (e.g. `TRADE` when legal).
- **Action Phase (`phase === "aiming"` — entered via confirmed `PASS TALK` or automatic Talk timer expiry):** Render **ONLY** Action-legal choices (`SHOOT` and `CONVERT` when teams active / affordable) — immediately tappable, zero dead locked buttons.

### R7. New Engine Rule — Self-Shot `BLANK` Grants Bonus Turn + 1 Random Relic
- **Scope (`social_roulette/engine/shooting.py`, `social_roulette/engine/engine.py`, `social_roulette/online/room.py`, `social_roulette/online/view.py`):**
  - When `shooter_id == target_id and bullet == Bullet.BLANK`:
    1. Keep existing `state.bonus_pending = True` (bonus turn).
    2. Draw **1 random Relic** from `ITEM_TABLE[state.rng.randint(1, 6)]`.
    3. Enforce existing `can_receive(shooter, item)` cap structurally (if hand/type cap is full, no overflow; record `received: None`).
  - When `shooter_id != target_id and bullet == Bullet.BLANK`: no Relic drawn; turn passes normally (unchanged).
- **Game-Rule Privacy Invariant:** Public `shot` event NEVER exposes which Relic was drawn (only `shooter` receives the item in private `view.you.inventory` + optional private `"SELF-BLANK · +1 <RELIC>"` feedback to `shooter` only; bystanders see only the public self-blank ritual & bonus turn).
- Update unit/integration tests and Codex rules text to match accurately.

### R8. Dedicated 14-Subagent Signature `CHAMBER_LOAD` Ritual (Track 2)
- Dedicated external Gemini Ultra call (`1 lead + 14 subagents = 15/15`) crafting **only** `CHAMBER_LOAD` as the unmistakable occult centerpiece ritual of One Last Mercy:
  - Fires on **every** match start (`announce`) and **every** chamber reload (`reload`) on **Layer 5B** strictly unobstructed above all avatars on all 6 viewports (`375x667..1920x1080`).
  - Pure 1-bit Minimal Art Deco × Dark Macabre spectacle: dramatic ritual staging showing exact total shells, crisp visual distinction of **LIVE** (arterial crimson `#C8102E` lethal sigil/casing) vs **BLANK** (hollow `#FFFFFF` outline sigil/casing) + stark numeric readout (`X LIVE · Y BLANK`), calibrated `~3.2–3.8s` human-readable unskippable hold, followed by clean ritual dissolve leaving **0** persistent chamber hints anywhere on board/HUD/Event Bar/Chronicle.

### R9. Dedicated 14-Subagent Occult Ritual Overhaul (Track 3)
- Dedicated external Gemini Ultra call (`1 lead + 14 subagents = 15/15`) elevating every public & Relic ritual to unmistakable 1-bit occult/alchemical dark-fantasy craft on Layer 5B with exact `seat.id` anchors:
  - **`CHALICE`:** Eye pauses/gathers briefly, then projects a sacred 1-bit beam/pillar directly **from inside the Eye** onto the target avatar (+1 Grace ignition).
  - **`SHOT_BLANK`:** High-tension occult chamber-click misfire ritual (dramatic focus → hollow white snap/ring recoil + self-blank bonus cue — no throwaway weak animation).
  - **`SHOT_LIVE`:** Full ritualistic occult/alchemical lethal strike (distinct crimson geometric sigil impact, Grace shatter, recoil — clearly grander than `FINE_STING`).
  - **`OATH`**, **`PURGE`**, **`TOLL`**, **`VENOM`**, **`OMEN`**, **`TRADE_EXCHANGE`**, **`CONVERT`**, **`SOUL_CLAIMED`**, **`WINNER_JUDGMENT`**: Each individually crafted so any human immediately recognizes the Relic/action in `< 1s` without reading text, verified across rotated `you = 0, 1, 2, 3, 4` on both phone (`375x667`, `390x844`) and desktop (`1280x720`, `1920x1080`).
- *Game-Rule Gate:* **0** Rite animations (`VISION`, `INQUEST`, `SEIZE` remain 100% silent).

### R10. Live 1-Bit 3-Second Camera Avatar Loop (Track 4)
- **Capture UX (Landing / Soul Mark Setup):**
  - Optional `"CAPTURE 1-BIT LOOP"` camera mode beside the existing 12 static portraits (classic portraits remain instant zero-permission fallback).
  - Live `getUserMedia({ video: { facingMode: "user", width: { ideal: 240 }, height: { ideal: 240 } }, audio: false })` preview rendered in **real-time 1-bit Bayer dithering** (`#000000` / `#FFFFFF` only) inside a square Art Deco viewfinder.
  - Press `"RECORD 3S"` → captures `18` frames (`6 fps × 3.0s`) at `64×64` 1-bit monochrome → packs each frame as a `512 B` packed bitmask (`18 × 512 B = 9,216 B` raw, `~12 KB` base64 JSON or compressed payload — strictly capped `<= 24 KB` server-side!).
  - Preview loop immediately with `RETAKE` / `KEEP` controls.
- **Transport & Rendering:**
  - Store optional `avatar_loop` alongside profile (`POST/PATCH /mark`) and broadcast in room roster/portraits payload cleanly with strict byte/dimension/frame validation (malformed payloads rejected `400`, never crash clients).
  - `board_art.js` & `shell_views.js` decode packed 1-bit bitmasks once into integer offscreen frames and play the crisp `6 fps` loop inside the player's Reliquary portrait frame (frozen/veiled gracefully on `CLAIMED` / `SHADE`, static frame under `prefers-reduced-motion`).

## 4. Phased Execution Plan (4 Sequential Tracks)

| Track | Scope | Owner / Executor | Gate Before Next Track |
| --- | --- | --- | --- |
| **Track 1** | Core architecture & gameplay foundation: R1 (Layer 5B + `seat.id` anchors), R2 ("Your Move"), R3 (Eye heartbeat white→crimson snake-slit + `FINE_STING`), R4 (mobile bottom-left dock + desktop parity), R5 (CS-killfeed Event Bar + symbol Chronicle + stop text bombardment), R6 (phase-filtered `YOUR MOVE` with Talk `PASS` confirm), R7 (self-blank bonus turn + 1 random Relic engine rule + tests) | External Gemini Ultra (`1+14`) + local empirical verification + live Render push | `pytest` 100% PASS, `node --test` 100% PASS, `0` rotated-seat targeting bugs, `0` z-order occlusions, Game-Rule Gate `0` leaks |
| **Track 2** | **R8 ONLY:** Signature `CHAMBER_LOAD` 1-bit occult centerpiece ritual | Dedicated External Gemini Ultra (`1+14`) | Visual contact sheet verified across all 6 viewports + `reload` & `announce` triggers + `0` persistent hints after dissolve |
| **Track 3** | **R9 ONLY:** Full occult ritual overhaul (`CHALICE` from Eye, `SHOT_BLANK`, `SHOT_LIVE`, `OATH`, `PURGE`, `TOLL`, `VENOM`, `OMEN`, `TRADE`, `CONVERT`, `SOUL_CLAIMED`, `WINNER_JUDGMENT`) | Dedicated External Gemini Ultra (`1+14`) | Contact sheet + automated rotated-seat (`you=0..4`) + multi-scale (`375x667`..`1920x1080`) visual & anchor verification |
| **Track 4** | **R10 ONLY:** Live 1-bit 3s camera avatar capture, server validation/sync, and Reliquary loop playback | External Gemini Ultra (`1+14`) + local verification | Real webcam + synthetic MediaStream E2E proof, `<= 24 KB` wire cap, classic fallback verified, `0` palette violations |

*(Phase 4 Interactive Tutorial stays parked until after these tracks pass your live playtest.)*

## 5. Mandatory Game-Rule & QA Invariant List

If every invariant below holds empirically, no defect in any covered class can pass:

1. **Zero Rite Leaks (`room.py:872-1005`):** `VISION`/`INQUEST`/`SEIZE` produce `0` Eye animations, `0` Layer 5B VFX, `0` Event Bar rows, `0` Chronicle rows, `0` live `special_counts` decrements.
2. **Zero Chamber Persistence (`view.py:89-90`):** `CHAMBER_LOAD` displays once on `announce` and `reload` strictly above all seats on all 6 viewports, then scrubs completely (`0` persistent counts in board/HUD/Event Bar/Chronicle). `PURGE` stays neutral monochrome publicly (`ejected` shell never leaked to bystanders).
3. **Zero Self-Blank Item Leak:** Self-shot `BLANK` grants `bonus_pending = True` AND `<= 1` random Relic obeying `can_receive()`; public wire events NEVER contain the drawn Relic's identity. Shooting another player with `BLANK` grants `0` Relics and passes turn.
4. **Exact Seat Targeting Across Rotations:** For every seat `s in 0..N-1` and every viewer rotation `you in 0..N-1`, `eyeRig` and `microFx` resolve `seat.id === s` to the exact live `board_art.js` `frameRect` center of seat `s` (`0px` displacement error, `0` array-index mismatches).
5. **Strict Layering:** `drawEyeRitualOverlay` executes strictly AFTER `drawSeatReliquary` / pips / badges so `0%` of active ritual VFX or `CHAMBER_LOAD` is occluded by opaque portrait cards on any viewport (`375x667`, `390x844`, `430x932`, `768x1024`, `1280x720`, `1920x1080`).
6. **Phase-Filtered Menu Honesty:** In `phase === "talk"`, `YOUR MOVE` contains `0` locked `SHOOT`/`CONVERT` cards and requires explicit `PASS TALK` confirmation; in `phase === "aiming"`, `YOUR MOVE` shows only legal Action moves (`SHOOT` / `CONVERT`).
7. **Palette & Aesthetic Lock:** Pure `#000000`, `#FFFFFF`, `#444444–#888888`, and `#C8102E` (lethal/angry crimson only); `0.0%` warm/gold/beige pixels, `0` CSS gradients, `0` blur shadows, `0` dashed borders, `0` audio buttons, `0` external URLs.
8. **Zero Regressions & Zero Zombies:** `pytest` 100% pass (including new self-blank tests), `node --test` 100% pass, `0` JS `pageerror`/console errors, `0` viewport overflow/overlap, `0` leaked Chromium PIDs (`PR_SET_CHILD_SUBREAPER`).
