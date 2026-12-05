# Social Roulette — Complete Game Guide

## Overview

A social game of deception, alliances, and calculated risk. Players take turns firing a loaded pistol — at themselves or at each other — while managing items, an economy, and shifting team loyalties. **Last player standing wins.** Built for large groups (5+ players). Implemented as a video game (the engine acts as dealer: it hides the chamber, rolls dice, and enforces all rules).

---

## Setup

### 1. Team Assignment
Each player is assigned a team color — **blue** or **red**. You cannot shoot your own teammates while teams are active. Team color can change mid-game via **flipping** (see Economy).

- **Players: minimum 5**, no hard maximum (8+ recommended for the social layer).
- Teams are split **as balanced as possible.** For odd counts, a coin-flip decides which color gets the extra player (e.g. 5 → 3 vs 2).
- **5-Player Minority Compensation (`n = 5` only):** Strictly in 5-player games (3v2 split), the 2 minority-team players each start with **+1 cover (4 instead of 3)** and **+1 starting item (4 instead of 3)** to balance the opening disadvantage. Larger odd counts (`7, 9, 11`) do not receive this bonus.

### 2. Loading the Pistol
The chamber holds a mix of **live** (bang) and **blank** (click) bullets, sized to the player count:

- Roll two dice (`d1`, `d2`) repeatedly using a **symmetric 2d6 chamber loader**: each roll adds `d1` to **live** bullets and `d1 + d2` to **total** bullets.
- Keep rolling until **live bullets reach at least `max(2, ceil(0.75 × living))`**.
- The final load must satisfy **`total ≤ max(3 × living, 8)`** and **30–70% live** (inclusive). If it lands outside the band, redo the roll (with a deterministic in-band fallback after 100 retries).
- At each load the bullets are shuffled into a **fixed, hidden order.**

> Example (8 players): rolls accumulate to roughly **12–24 total bullets**, averaging **~51% live** across the full **30–70%** band.

### 3. Item Distribution
Each player rolls a single die **three times** to receive three starting items:

- **Late-Seat Compensation:** Players in the **back half** of the initial seating order (`order[n//2:]`) receive **+1 starting item** (`4` instead of `3`, stacking with 5-player minority compensation up to inventory caps).

| Roll | Item |
|------|------|
| 1 | Magnet |
| 2 | Shakedown |
| 3 | Geiger |
| 4 | Poison |
| 5 | Passport |
| 6 | Terms |

### 4. Inventory Limits
- Maximum **3 of any single item type.**
- Maximum **8 items total.**
- Any item that would exceed a cap (from a refill or a trade) is **simply not received** — you can never go over.

---

## Cover

- Every player starts with **3 cover** (or **4 cover** for the 2-player minority strictly in a **5-player** game), capped at **5**.
- A live bullet costs the target **1 cover** (+1 later if the shot was Poisoned).
- A player is eliminated at **0 cover**.

---

## The Chamber & Reloading

**RELOAD = REDRAW**: the chamber reloads on **empty AND on every death** — and every reload deals **2 draws to each living player when fewer than 8 players remain (`living < 8`), or 1 draw when 8 or more remain (`living ≥ 8`).**

### A. The chamber empties (last bullet fired, or Magnet'd away)
- A fresh load is rolled using the symmetric 2d6 loader (`live ≥ max(2, ceil(0.75 × living))`, **30–70% live**, **`total ≤ max(3 × living, 8)`**).
- Every living player draws **2 items** (`living < 8`) or **1 item** (`living ≥ 8`), each rolled on the 1–6 item table, respecting the caps (over-cap items are not received).
- If **Magnet** emptied the chamber, the reload + refill resolve, then the active player **still takes their shot** from the new chamber.

### B. A player is eliminated
- The chamber reloads fresh **"in their honor."**
- The player who landed the killing shot **takes a full extra turn** (talk + trade + items + flip + shoot) — **except when the kill reduces living players from 3 to 2** (3→2 killer extra-turn suppression prevents a 1v1 double-shot snowball).
- Play then continues from the **next living seat after the killer**; the dead player leaves the rotation.
- All **item consumption caps reset.**
- **Every living player draws 2 (`living < 8`) or 1 (`living ≥ 8`)** (the death IS a reload). A kill that also emptied the chamber pays **once**, not twice — one reload, one batch.
- The dead player's items and specials are **burned.** Of the tokens they had placed on others: their **Terms expires** (it protected them); their **Shakedown stays** (the target's next turn is still taxed); any **Poison** they placed ticks immediately (if that poison kill leaves 0 living players, the actor who triggered the final lethal action wins).

> Chamber live-fraction bounds are guaranteed **only at load.** Magnet can drop live counts mid-chamber.

---

## Items

Each item is used on your own turn and has both an **effect** and a **point value** (for the economy).

### What Each Item Does

| Item | Effect |
|------|--------|
| **Terms** | Place on one player. They **cannot target you with their next shot.** It expires the **moment they fire that shot** (at anyone, including themselves). If they self-shoot a blank, it expires and they may shoot you on the resulting bonus turn. |
| **Passport** | Restore **1 cover**. **Cannot be used at max cover (5)** — it stays locked in your inventory, taking a slot until you drop below max. (You may instead sacrifice it for points or trade it.) |
| **Geiger** | Privately learn **how many of the next 2 bullets are live** (0, 1, or 2) — never which. With 1 bullet left it reports on that 1. A re-scan of the unchanged window repeats the same report. |
| **Poison** | Your next shot is poisoned: a **live** hit costs the victim **1 cover now + 1 more when your turn comes around again**. There is **no cure** — healing restores cover but never removes the pending hit. A **blank wastes it**. Max one Poison per turn; a victim carries at most **one** pending hit, and the poisoner's attribution (`poison_by`) is publicly visible on the bleeding seat; if the poisoner dies first, the hit lands **immediately**; a poison kill grants **no extra turn**. |
| **Magnet** | Discard the current bullet and draw the next. You privately see whether the ejected bullet was live or blank. **The discarded bullet is removed for good** (the chamber shrinks). Magnet the last bullet → chamber empties → reload → you still take your shot from the new chamber. |
| **Shakedown** | Place on one player — their next turn is **taxed**: at its start they choose to **pay 6 pts for a full turn** (talk + trade + items + flip + shoot), **pay 4 pts for a shoot-only turn** (`PAY 4 — SHOOT ONLY`: shoot only — no talk, no trades, no items/relics, no flips), or **pay nothing and skip**. Payments burn items, overpay included. Timing out unpaid = skip. Only **one Shakedown at a time** per target. **Never on a teammate** while teams are active. |

### Item-Use Rules
- Items are used **only on your own turn** (talk or decision phase, and bonus turns — never on a Tier-4 shoot-only tax turn). **No reactive use.**
- **No self-targeting** of placed items (Terms / Shakedown).
- You **may use multiple of the same item in one turn** — e.g. 2 Passports heal 2, 2 Magnets remove 2 bullets — **except Poison (one per turn)**, and you may never place two of the same item on the same target.

### Consumption Limits
- **Limit = the number of living players** (e.g. 8 alive → 8 uses). *(Was ×1.3 — tightened 2026-07-10.)*
- When a cap is hit, **no one** can use that item until a player is eliminated. **A death resets all caps.**
- A "use" is counted the **moment you commit the item** (Poison activated, Terms placed) — even if it later whiffs (Poison on a blank, an untriggered Terms).
- **Sacrificing an item as currency does NOT count** toward its cap.

### Specials — Calling a Higher Power

Every player is dealt **all three specials at game start** (`WARRANT`, `DRAGNET`, `HANDLER`). They are **never drawn or recharged** — once used, gone. Worth **0 points**: they can never be spent, fined, or counted against inventory caps. **Tradable** with teammates (0-pt, cap-exempt), usable on **anyone** (teammates included). A corpse's unused specials **burn**.

**Every special is anonymous** — the table never officially learns who used one. The public ledger shows how many of each remain in play, batched on **chamber reload** so live casts never leak by turn timing.

| Special | Effect |
|---------|--------|
| **Warrant** *(INQUEST)* | Search one player's **Relics (regular items) ONLY** — their Rites (specials) stay completely hidden and are **never stealable**. Take **one Relic** of your choice (respecting your regular-item caps). If the target holds **0 Relics** (even if they hold Rites), Warrant is consumed cleanly with no pending pick and reports **No Relics held**. The victim learns they were searched and what vanished — never by whom. |
| **Dragnet** *(VISION)* | Privately see **every living player's full inventory** — **both Relics (regular items) AND Rites (specials)**. |
| **Handler** | During **any** player's decision phase (bot turns pause ~5s to aim), silently re-aim their coming shot: you pick the real target **now**, from shots they could legally take (their Terms respected; **in 1v1 with 2 players remaining, self-redirect is blocked**) — and they are told **nothing**. They keep aiming and firing normally; the bullet simply lands where you pointed. To the whole table — record included — it reads as **their** shot at **your** target. The shooter learns only from the damage, and can never prove they aimed elsewhere; if you picked the same target they did, they never know at all. Even a timed-out shot obeys the seize. First seize locks the trigger in escrow — a second Handler that turn is privately refused, and if a mid-decision Flip invalidates the seized target the escrowed Handler is refunded and the shooter's chosen shot proceeds. The clock is untouched. |

---

## Economy — Items Are the Currency

Items double as currency. To pay for an action, you **sacrifice items** whose combined point value covers the cost.

| Item | Point Value |
|------|-------------|
| Passport | 6 pts |
| Shakedown | 6 pts |
| Geiger | 5 pts |
| Poison | 5 pts |
| Magnet | 4 pts |
| Terms | 4 pts |

- **No change is given.** If you overpay, the surplus value is **burned.**
- A 5-point action is paid most cleanly with a **Geiger or Poison** (both worth 5).

### Team Flipping

| Action | Cost |
|--------|------|
| Flip any one player's color (blue ↔ red) | **5 pts** |

- You may flip **anyone** — yourself or another player (must be alive). **Unlimited** flips, as long as you can pay.
- Flips happen **on your own turn** (decision phase and bonus turns — not talk phase, not Tier-4 shoot-only turns).
- A flip is **not permanent** — the new color holds until someone flips that player again.
- **Flip-back discount:** if your color was flipped by someone else, you may flip back for **4 pts** — but only on your **next turn that you can actually act** (a turn skipped to an unpaid Shakedown does not consume the window). Pass an actionable turn (including a kill granting an extra turn) without using it and the discount is gone.

**Why flip?** It removes the "no shooting teammates" wall. Flip a teammate to enemy color to shoot them; or flip an opponent onto your color to protect them temporarily.

---

## Trade

- Trade items **and specials (`WARRANT`, `DRAGNET`, `HANDLER`)** **only with teammates** (same color, both alive).
- **No fairness threshold** — any terms you both agree to, including **one-way gifts.** A trade that would exceed a regular-item cap is blocked (specials are 0-pt and cap-exempt).
- Trades happen **during the talk phase only** (not the decision phase, not bonus turns, not Tier-4 shoot-only turns). Offers may bluff — the engine verifies actual holdings on acceptance.

---

## Alliances

- **Cross-team alliances** allowed at any time — informal, verbal, unenforced. Betrayal is always possible.
- Team color is the only **hard** restriction on shooting while teams are active.

---

## Information & Visibility

| Public — all players see | Hidden |
|---|---|
| Every player's **team color**, and every **flip** (live) | **Who holds which item or special** |
| Every player's **current cover** and **bleeding poison attribution (`poison_by`)** | The **order** of bullets in the chamber |
| The **count of each item type in play** (and reload-batched special counts) | The bullet ejected by another player's **Magnet** |
| Your own cover and full inventory (items + specials) | |

- **Chamber counts (total bullets + live bullets) are announced once, at load — and never updated officially after.** Players track depletion from memory, and may **talk about it publicly, including lying.**
- The bullet **order** is always hidden — **Geiger** privately counts live bullets in the next 2 without removing them, and **Magnet** privately shows the user whether the ejected bullet was live or blank.

---

## Turn Structure

### Step 1 — First Player & Order
The engine assigns a **random seating order** at match start; the first seat goes first; play proceeds by seat, wrapping. Eliminated players leave the rotation.

### Step 2 — Talking Phase (1 minute)
Talk openly: negotiate, ally, deal, bluff. **Item use AND trades are allowed** (no shooting or flipping yet).

### Step 3 — Decision Phase (30 seconds)
Silence. Decide your target: **yourself** or **another player**. **Item use and flips are allowed; trades stop.** (On a Tier-4 shoot-only tax turn, only shooting is allowed.)

> **Timer runs out** with no action taken → you're **fined one item** (your cheapest, random among ties) and given **30 more seconds.** Time out again → fined again. With **no item left to lose, the gun auto self-shoots.**

### Step 4 — Shoot

| Outcome | Result |
|---------|--------|
| Self, **blank** | Survive. Earn a **bonus turn**. |
| Self, **live** | Lose 1 cover (+1 later if Poisoned). Turn ends. |
| Other, **blank** | Nothing happens. Turn ends. |
| Other, **live** | Target loses 1 cover (+1 later if Poisoned). Turn ends. |

> If you have **no legal target** and **cannot afford a flip**, you **must shoot yourself** — passing is never allowed.

### Bonus Turns
- A **self-blank** earns a bonus turn: **30 seconds, silent.** You **may use items and flip**, but **no talking and no trades.** (A bonus turn = a normal turn minus talk + trade.)
- This holds for **every** bonus turn, including chained ones (keep self-shooting blanks → keep earning 30s silent turns).
- Talking and trading happen **only on a normal turn.**
- **Timeout applies here too:** freeze on a bonus turn → fined your cheapest item + 30s more (no item to lose → auto self-shoot), same as a normal turn.

---

## Win Condition & Endgame

- **Last player standing wins** — a solo win, not a team win. (If a poison cascade eliminates all remaining players simultaneously, the player who triggered the final lethal action wins.)
- **Teams stay ON while at least 3 players remain AND both colors are represented.**
- **One-side auto-dissolve:** If all living players end up on the same color — or once fewer than 3 players remain (final 2) — **teams automatically turn OFF** (free-for-all). Play continues in the same rotation; everyone is a legal target, so flipping becomes moot.

---

## Quick Reference

- **Players:** min 5, no hard max; teams balanced (coin-flip the odd one); at `n = 5` only, the 2-player minority starts with `+1` cover (`4`) and `+1` item (`4`); back-half seats (`order[n//2:]`) get `+1` starting item
- **Cover:** start 3 (4 for `n = 5` minority), max 5, dead at 0
- **Inventory:** ≤ 3 per type, ≤ 8 total; over-cap items not received
- **Chamber load:** symmetric 2d6 (`live += d1`, `total += d1 + d2`) until `live ≥ max(2, ceil(0.75 × living))`; `total ≤ max(3 × living, 8)`; 30–70% live; shuffled, hidden order
- **Reload triggers (RELOAD = REDRAW):** chamber empties OR any elimination → fresh chamber + **+2 items each (`living < 8`) or +1 item each (`living ≥ 8`)**; elimination also resets item caps and grants killer a full extra turn **except on 3→2** (a kill that empties the chamber pays once, not twice)
- **Item caps:** = living players; resets on any elimination; counted on commit; sacrificing is cap-free
- **Multi-use:** same item multiple times/turn OK — except Poison (1/turn) and no double-placing on one target
- **Shakedown (Toll):** Pay 6 (full turn), Pay 4 (`PAY 4 — SHOOT ONLY`: no talk, no trades, no items, no flips), or Pay 0 (skip, preserves flip-back discount)
- **Specials (Rites):** `WARRANT`, `DRAGNET`, `HANDLER` — 1 each at start, 0 pts, cap-exempt, **tradable** with teammates, reload-batched public counts; `HANDLER` cannot self-redirect in 1v1 (`living == 2`)
- **Poison attribution:** bleeding target's poisoner (`poison_by`) is public
- **Currency:** items themselves; no change on overpay
- **Flip:** 5 pts, any living player, unlimited, decision/bonus phase; not permanent; 4 pts to flip back (next actionable turn only)
- **Bonus turn:** self-blank → 30s silent (items + flips, no talk/trade); applies to all, incl. chains
- **Timeout:** fined cheapest item + 30s; broke → auto self-shoot
- **Teams off:** `< 3` players remain OR only one color remains (auto-dissolve)
- **Win:** last player standing (zero-survivor poison tiebreak goes to the final lethal actor)

---

## Design Notes (playtest-tuning, not open holes)

- **Scarcity:** at ×1.0 (tightened 2026-07-10 from ×1.3) the use-cap binds sooner — the "items lock → someone must die" loop is meant to bite.
- **Tuning dials:** reload refill amount (`2` at `< 8` living, `1` at `≥ 8` living), inventory total cap (`8`), and the cap multiplier — all tuned for 5p–12p balance.
- **Self-shoot viability:** ~51% live (30–70% symmetric 2d6 band) keeps self-shooting for a bonus turn a genuine tactical decision across all player counts.
- **Two engine defaults I set (change freely):** after a kill, play resumes from the seat *after the killer*; and there is *no hard maximum* player count.
