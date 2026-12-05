"""TutorialRoom — deterministic 13-step click-gated interactive tutorial subclass of Room.

Uses the real Room state-machine, real engine actions, and real per-seat views
while scripting deterministic setups across 13 bite-sized hands-on micro-steps
so new players learn every single mechanic by doing, with minimal cognitive load.
Zero lines touched in social_roulette/engine/*.py.
"""
import time

from social_roulette.engine.actions import Flip, PayTax, Shoot, UseItem, cheapest_payment, legal_actions
from social_roulette.engine.constants import (
    Bullet,
    Item,
    MAX_PER_TYPE,
    MAX_TOTAL,
    POINT_VALUE,
    START_COVER,
    Team,
)
from social_roulette.engine.state import Chamber, inventory_total, living_players, player_by_id
from social_roulette.online.room import Room


# 13 bite-sized hands-on micro-steps. Every cue & reward_msg is single-line, <= 65 chars,
# and uses 100% canonical One Last Mercy naming (zero legacy train/Meridian terms).
_STEPS = {
    1: {
        "step_id": "inspect_self",
        "title": "STEP 1/13 · YOUR SOUL & GRACE",
        "cue": "Tap your Soul Medallion — 3 Grace pips & your Side.",
        "reward_msg": "3 Grace keeps you alive. Allies share your Side.",
        "advance_mode": "client_ack",
        "target_selector": None,
        "target_canvas_kind": "seat_self",
        "sub_path": ["seat_self"],
    },
    2: {
        "step_id": "inspect_chamber",
        "title": "STEP 2/13 · THE CHAMBER",
        "cue": "Tap the central Chamber — Live costs Grace, Blank is safe.",
        "reward_msg": "5 Rounds loaded · 3 Live, 2 Blank. Order stays secret.",
        "advance_mode": "client_ack",
        "target_selector": None,
        "target_canvas_kind": "chamber_center",
        "sub_path": ["chamber_center"],
    },
    3: {
        "step_id": "open_move",
        "title": "STEP 3/13 · YOUR MOVE",
        "cue": "Tap YOUR MOVE on the dock to open your turn actions.",
        "reward_msg": "Turn actions open — now test a Blank round.",
        "advance_mode": "client_ack",
        "target_selector": None,
        "target_canvas_kind": "dock_move",
        "sub_path": ["dock_move"],
    },
    4: {
        "step_id": "shoot_self_blank",
        "title": "STEP 4/13 · SELF-BLANK BONUS TURN",
        "cue": "Tap SHOOT → tap YOURSELF. Blanks grant a Bonus Turn.",
        "reward_msg": "CLICK! Self-Blank earned a free Bonus Turn.",
        "advance_mode": "server_action",
        "target_selector": None,
        "target_canvas_kind": "thread_row",
        "row_key": "SHOOT",
        "sub_path": ["dock_move", "thread_row:SHOOT", "seat_self", "thread_confirm"],
    },
    5: {
        "step_id": "open_relics",
        "title": "STEP 5/13 · YOUR RELICS",
        "cue": "Tap RELICS on the dock to inspect your sacred tools.",
        "reward_msg": "6 Relics · icons, 1-line rules & 4–6 pt values.",
        "advance_mode": "client_ack",
        "target_selector": None,
        "target_canvas_kind": "dock_relics",
        "sub_path": ["dock_relics"],
    },
    6: {
        "step_id": "cast_omen",
        "title": "STEP 6/13 · CAST OMEN",
        "cue": "Tap OMEN → confirm to peek the next 2 rounds.",
        "reward_msg": "NEXT 2 · 1 LIVE! Chamber shell exposed.",
        "advance_mode": "server_action",
        "target_selector": None,
        "target_canvas_kind": "thread_row",
        "row_key": "GEIGER",
        "sub_path": ["dock_relics", "thread_row:GEIGER", "thread_confirm"],
    },
    7: {
        "step_id": "arm_venom",
        "title": "STEP 7/13 · ARM VENOM",
        "cue": "Open RELICS → tap VENOM. Next Live hit bleeds +1.",
        "reward_msg": "VENOM ARMED! Target will bleed +1 Grace next turn.",
        "advance_mode": "server_action",
        "target_selector": None,
        "target_canvas_kind": "thread_row",
        "row_key": "POISON",
        "sub_path": ["dock_relics", "thread_row:POISON", "thread_confirm"],
    },
    8: {
        "step_id": "shoot_enemy_live",
        "title": "STEP 8/13 · FIRE A LIVE ROUND",
        "cue": "Open YOUR MOVE → SHOOT an opposing soul.",
        "reward_msg": "BANG! −1 Grace shattered + Venom bleeding!",
        "advance_mode": "server_action",
        "target_selector": None,
        "target_canvas_kind": "dock_move",
        "row_key": "SHOOT",
        "sub_path": ["dock_move", "thread_row:SHOOT", "seat_enemy", "thread_confirm"],
    },
    9: {
        "step_id": "offer_ally",
        "title": "STEP 9/13 · OFFERS & RELIC POINTS",
        "cue": "Open YOUR MOVE → OFFER a Relic to your Ally.",
        "reward_msg": "Offer sent! Allies trade Relics privately in Talk.",
        "advance_mode": "server_action",
        "target_selector": None,
        "target_canvas_kind": "dock_move",
        "row_key": "OFFER",
        "sub_path": ["dock_move", "thread_row:OFFER", "seat_ally", "offer_flow"],
    },
    10: {
        "step_id": "convert_soul",
        "title": "STEP 10/13 · CONVERT A SOUL",
        "cue": "Open YOUR MOVE → CONVERT a soul (spend 5+ Relic pts).",
        "reward_msg": "CONVERTED! That soul now fights on your Side.",
        "advance_mode": "server_action",
        "target_selector": None,
        "target_canvas_kind": "dock_move",
        "row_key": "CONVERT",
        "sub_path": ["dock_move", "thread_row:CONVERT", "seat_enemy", "pay_flow"],
    },
    11: {
        "step_id": "pay_toll",
        "title": "STEP 11/13 · PAY THE TOLL",
        "cue": "You're TAXED — pay 6 (Full), 4 (Shoot), or Skip.",
        "reward_msg": "TOLL settled! Taxes cost Relics or your turn.",
        "advance_mode": "server_action",
        "target_selector": None,
        "target_canvas_kind": "tax_tier_any",
        "sub_path": ["tax_tier_any", "pay_flow"],
    },
    12: {
        "step_id": "cast_rite",
        "title": "STEP 12/13 · RITES OF THE ANGEL",
        "cue": "Open RELICS → RITES → cast VISION or INQUEST.",
        "reward_msg": "RITE cast! One-shot powers stay secret & cost 0 pts.",
        "advance_mode": "server_action",
        "target_selector": None,
        "target_canvas_kind": "dock_relics",
        "row_key": "RITES",
        "sub_path": ["dock_relics", "thread_row:RITES", "thread_row:DRAGNET", "thread_confirm"],
    },
    13: {
        "step_id": "complete_handoff",
        "title": "STEP 13/13 · RITES MASTERED",
        "cue": "All rites mastered. Tap ENTER REAL WAGER to begin.",
        "reward_msg": "Entering the real Wager — all souls reset.",
        "advance_mode": "handoff",
        "target_selector": "#tut-enter-real",
        "target_canvas_kind": None,
        "sub_path": ["#tut-enter-real"],
    },
}

# Backward-compatible alias for any callers importing _BEATS
_BEATS = {
    k: {"title": v["title"], "hint": v["cue"]}
    for k, v in _STEPS.items()
}

_STEP1_KIT = (
    Item.GEIGER,
    Item.POISON,
    Item.PASSPORT,
    Item.MAGNET,
    Item.TERMS,
    Item.SHAKEDOWN,
)

_FULL_SPECIALS = {"WARRANT": 1, "DRAGNET": 1, "HANDLER": 1}


class TutorialRoom(Room):
    """Composable Room subclass driving a 13-step click-gated interactive tutorial."""

    TALK_S = 600.0
    DECISION_S = 600.0
    AIMING_S = 10.0

    def __init__(self, human_seats: set[int], n_players: int = 5, seed: int = 777, now_fn=time.time):
        seats = set(human_seats)
        self.tutorial = True
        self.step = 1
        self.total_steps = len(_STEPS)
        self.completed = False
        self.step_done = False
        self.used_relic = False
        self.last_reward = None
        self.lead = min(seats) if seats else 0
        self.TALK_S = 600.0
        self.DECISION_S = 600.0
        self.AIMING_S = 10.0
        super().__init__(human_seats=seats, seed=seed, num_players=max(5, n_players), now_fn=now_fn)
        self._setup_step_1()
        self.last_events = []

    @property
    def beat(self) -> int:
        return self.step

    @beat.setter
    def beat(self, val: int):
        self.step = val

    @property
    def total_beats(self) -> int:
        return self.total_steps

    @property
    def beat_done(self) -> bool:
        return self.step_done

    @beat_done.setter
    def beat_done(self, val: bool):
        self.step_done = val

    @property
    def current_step_id(self) -> str:
        return _STEPS.get(self.step, _STEPS[self.total_steps])["step_id"]

    # ---- deterministic board helpers ----

    def _other_team(self, team):
        return Team.BLUE if team == Team.RED else Team.RED

    def _lead_ally_id(self):
        lead_p = player_by_id(self.state, self.lead)
        for p in living_players(self.state):
            if p.id != self.lead and p.team == lead_p.team:
                return p.id
        return None

    def _lead_enemy_id(self):
        lead_p = player_by_id(self.state, self.lead)
        for p in living_players(self.state):
            if p.id != self.lead and p.team != lead_p.team:
                return p.id
        return None

    def _ensure_living_sides(self, min_cover: int = 2):
        """Keep the leading human, >= 1 ally, and >= 1 enemy alive with >= min_cover."""
        lead_p = player_by_id(self.state, self.lead)
        lead_p.alive = True
        if lead_p.cover < min_cover:
            lead_p.cover = min_cover

        others = [p for p in self.state.players if p.id != self.lead]
        for p in others:
            if p.alive and p.cover < min_cover:
                p.cover = min_cover

        living_others = [p for p in others if p.alive]
        if len(living_others) < 2:
            for p in others:
                if not p.alive:
                    p.alive = True
                    p.cover = max(min_cover, START_COVER)
                    living_others.append(p)
                    if len(living_others) >= 2:
                        break

        allies = [p for p in living_others if p.team == lead_p.team]
        enemies = [p for p in living_others if p.team != lead_p.team]
        if not allies:
            target = enemies[0] if len(enemies) > 1 else living_others[0]
            target.team = lead_p.team
            allies = [target]
            enemies = [p for p in living_others if p.team != lead_p.team]
        if not enemies:
            target = next((p for p in living_others if p.id != allies[0].id), living_others[-1])
            target.team = self._other_team(lead_p.team)

        self.state.winner = None

    def _give_item(self, player, item: Item, protected: set[Item] | None = None):
        """Ensure player owns at least 1 copy of `item` within inventory limits."""
        if player.inventory.get(item, 0) >= 1:
            return
        protected = protected or set()
        while inventory_total(player) >= MAX_TOTAL:
            victim = next(
                (it for it in list(player.inventory) if it not in protected and it != item),
                None,
            )
            if victim is None:
                break
            if player.inventory[victim] > 1:
                player.inventory[victim] -= 1
            else:
                del player.inventory[victim]
        if player.inventory.get(item, 0) < MAX_PER_TYPE and inventory_total(player) < MAX_TOTAL:
            player.inventory[item] = player.inventory.get(item, 0) + 1

    def _inventory_points(self, player) -> int:
        return sum(POINT_VALUE[it] * cnt for it, cnt in player.inventory.items())

    def _reset_transient_controls(self):
        self.pending_bot_shot = None
        self.pending_offer = None
        self.handler = None
        self._seized_escrow = None
        self._clear_warrant()
        self.extra_turn = False

    def _sync_all_extras(self):
        self.public_special_counts = self._snapshot_special_counts()
        for e in self.extras.values():
            e.sync(self.state)

    def _guard_tutorial_alive(self):
        if self.completed:
            return
        self._ensure_living_sides(min_cover=2)

    # ---- per-step deterministic setups ----

    def _setup_step_1(self):
        """Steps 1–4 share the opening deterministic chamber [BLANK, LIVE, BLANK, LIVE, LIVE]."""
        self.step = 1
        self.step_done = False
        self.completed = False
        self.used_relic = False
        self.last_reward = None
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=START_COVER)

        lead_p = player_by_id(self.state, self.lead)
        lead_p.cover = START_COVER
        lead_p.shaken = False
        lead_p.poison_tick = None
        lead_p.inventory = {it: 1 for it in _STEP1_KIT}
        lead_p.specials = dict(_FULL_SPECIALS)

        self.state.current_id = self.lead
        self.state.bonus_pending = False
        self.state.tax_pending = False
        self.state.tax_silent = False
        self.state.poison_armed = False
        self.state.poison_used_this_turn = False
        self.state.use_counts = {}
        self.state.chamber = Chamber(
            bullets=[Bullet.BLANK, Bullet.LIVE, Bullet.BLANK, Bullet.LIVE, Bullet.LIVE],
            pos=0,
        )

        self.phase = "decision"
        self.phase_ends_at = self.now() + self.DECISION_S
        self._sync_all_extras()

    def _setup_relic_cluster(self, step_num: int):
        """Steps 5–8: deterministic chamber [LIVE, BLANK, LIVE, BLANK] + OMEN & VENOM ready."""
        self.step = step_num
        self.step_done = False
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=2)

        lead_p = player_by_id(self.state, self.lead)
        lead_p.shaken = False
        if step_num <= 6:
            self._give_item(lead_p, Item.GEIGER, protected={Item.GEIGER, Item.POISON})
            self.state.use_counts[Item.GEIGER] = 0
        if step_num <= 7:
            self._give_item(lead_p, Item.POISON, protected={Item.GEIGER, Item.POISON})
            self.state.use_counts[Item.POISON] = 0

        self.state.current_id = self.lead
        self.state.bonus_pending = False
        self.state.tax_pending = False
        self.state.tax_silent = False
        if step_num < 8:
            self.state.poison_armed = False
            self.state.poison_used_this_turn = False

        if self.state.chamber.is_empty() or self.state.chamber.current() != Bullet.LIVE:
            self.state.chamber = Chamber(
                bullets=[Bullet.LIVE, Bullet.BLANK, Bullet.LIVE, Bullet.BLANK],
                pos=0,
            )

        self.phase = "decision"
        self.phase_ends_at = self.now() + self.DECISION_S
        self._sync_all_extras()

    def _setup_step_9(self):
        """Step 9 (offer_ally): Talk phase, lead & living ally hold Relics for private Offer."""
        self.step = 9
        self.step_done = False
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=2)

        lead_p = player_by_id(self.state, self.lead)
        lead_p.shaken = False
        self._give_item(lead_p, Item.PASSPORT, protected={Item.PASSPORT, Item.GEIGER, Item.MAGNET})
        self._give_item(lead_p, Item.MAGNET, protected={Item.PASSPORT, Item.GEIGER, Item.MAGNET})
        for p in living_players(self.state):
            if p.id != self.lead and p.team == lead_p.team and inventory_total(p) == 0:
                self._give_item(p, Item.MAGNET)

        self.state.current_id = self.lead
        self.state.bonus_pending = False
        self.state.tax_pending = False
        self.state.tax_silent = False
        self.state.poison_armed = False
        self.state.poison_used_this_turn = False
        if self.state.chamber.is_empty():
            self.state.chamber = Chamber(
                bullets=[Bullet.BLANK, Bullet.LIVE, Bullet.BLANK, Bullet.LIVE],
                pos=0,
            )

        self.phase = "talk"
        self.phase_ends_at = self.now() + self.TALK_S
        self._sync_all_extras()

    def _setup_step_10(self):
        """Step 10 (convert_soul): Decide phase, guaranteed cheapest_payment(lead, 5) != None."""
        self.step = 10
        self.step_done = False
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=2)

        lead_p = player_by_id(self.state, self.lead)
        lead_p.shaken = False
        if cheapest_payment(lead_p, 5) is None or self._inventory_points(lead_p) < 5:
            self._give_item(lead_p, Item.PASSPORT, protected={Item.PASSPORT, Item.GEIGER})
            self._give_item(lead_p, Item.GEIGER, protected={Item.PASSPORT, Item.GEIGER})
        if inventory_total(lead_p) < 2:
            self._give_item(lead_p, Item.MAGNET, protected={Item.PASSPORT, Item.GEIGER})

        self.state.current_id = self.lead
        self.state.bonus_pending = False
        self.state.tax_pending = False
        self.state.tax_silent = False
        self.state.poison_armed = False
        self.state.poison_used_this_turn = False
        if self.state.chamber.is_empty():
            self.state.chamber = Chamber(
                bullets=[Bullet.BLANK, Bullet.LIVE, Bullet.BLANK, Bullet.LIVE],
                pos=0,
            )

        self.phase = "decision"
        self.phase_ends_at = self.now() + self.DECISION_S
        self._sync_all_extras()

    def _setup_step_11(self):
        """Step 11 (pay_toll): Tax phase, all 3 tiers (6, 4, 0) guaranteed legal."""
        self.step = 11
        self.step_done = False
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=2)

        lead_p = player_by_id(self.state, self.lead)
        if (
            cheapest_payment(lead_p, 6) is None
            or cheapest_payment(lead_p, 4) is None
            or self._inventory_points(lead_p) < 6
        ):
            self._give_item(lead_p, Item.PASSPORT, protected={Item.PASSPORT, Item.MAGNET, Item.TERMS})
            self._give_item(lead_p, Item.MAGNET, protected={Item.PASSPORT, Item.MAGNET, Item.TERMS})
            self._give_item(lead_p, Item.TERMS, protected={Item.PASSPORT, Item.MAGNET, Item.TERMS})

        self.state.current_id = self.lead
        lead_p.shaken = True
        self.state.tax_pending = True
        self.state.tax_silent = False
        self.state.bonus_pending = False
        self.state.poison_armed = False
        self.state.poison_used_this_turn = False

        self.phase = "tax"
        self.phase_ends_at = self.now() + self.DECISION_S
        self._sync_all_extras()

    def _setup_step_12(self):
        """Step 12 (cast_rite): Decide phase, all 3 Rites stocked, all other souls hold >= 1 Relic."""
        self.step = 12
        self.step_done = False
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=2)

        lead_p = player_by_id(self.state, self.lead)
        lead_p.shaken = False
        lead_p.specials = dict(_FULL_SPECIALS)
        for p in living_players(self.state):
            if p.id != self.lead and inventory_total(p) == 0:
                self._give_item(p, Item.MAGNET)

        self.state.current_id = self.lead
        self.state.tax_pending = False
        self.state.tax_silent = False
        self.state.bonus_pending = False
        self.state.poison_armed = False
        self.state.poison_used_this_turn = False
        if self.state.chamber.is_empty():
            self.state.chamber = Chamber(
                bullets=[Bullet.LIVE, Bullet.BLANK, Bullet.LIVE, Bullet.BLANK],
                pos=0,
            )

        self.phase = "decision"
        self.phase_ends_at = self.now() + self.DECISION_S
        self._sync_all_extras()

    def _setup_step_13(self):
        """Step 13 (complete_handoff): Celebratory completion card -> ENTER REAL WAGER."""
        self.step = 13
        self.step_done = True
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=2)
        self.state.current_id = self.lead
        self.state.tax_pending = False
        self.phase = "decision"
        self.phase_ends_at = self.now() + self.DECISION_S
        self._sync_all_extras()

    def _transition_to(self, next_step: int, reward_from_step: int | None = None):
        if reward_from_step is not None and reward_from_step in _STEPS:
            self.last_reward = _STEPS[reward_from_step]["reward_msg"]
        if next_step == 1:
            self._setup_step_1()
        elif next_step in (2, 3, 4):
            self.step = next_step
            self.step_done = False
            self.state.current_id = self.lead
            self.phase = "decision"
            self.phase_ends_at = self.now() + self.DECISION_S
            self._sync_all_extras()
        elif next_step in (5, 6, 7, 8):
            self._setup_relic_cluster(next_step)
        elif next_step == 9:
            self._setup_step_9()
        elif next_step == 10:
            self._setup_step_10()
        elif next_step == 11:
            self._setup_step_11()
        elif next_step == 12:
            self._setup_step_12()
        elif next_step >= 13:
            self._setup_step_13()

    # ---- public tutorial API ----

    def tutorial_meta(self, seat: int) -> dict:
        info = _STEPS.get(self.step, _STEPS[self.total_steps])
        ally_id = self._lead_ally_id()
        enemy_id = self._lead_enemy_id()
        target_meta = {
            "row_key": info.get("row_key"),
            "sub_path": list(info.get("sub_path", [])),
            "self_id": self.lead,
            "ally_id": ally_id,
            "enemy_id": enemy_id,
        }
        return {
            "active": not self.completed,
            "step": self.step,
            "total_steps": self.total_steps,
            "step_id": info["step_id"],
            "lead_seat": self.lead,
            "is_lead": seat == self.lead,
            "title": info["title"],
            "hint": info["cue"],
            "cue": info["cue"],
            "reward_msg": info["reward_msg"],
            "last_reward": self.last_reward,
            "advance_mode": info["advance_mode"],
            "target_selector": info["target_selector"],
            "target_canvas_kind": info["target_canvas_kind"],
            "target_meta": target_meta,
            "suppress_timer": True,
            "beat": self.step,
            "total_beats": self.total_steps,
            "beat_done": self.step_done,
            "can_skip": True,
            "completed": self.completed,
        }

    def ack_step(self, seat: int, step_id: str | None = None, step: int | None = None) -> dict:
        """Strictly validated, idempotent ACK for UI-inspection steps (1, 2, 3, 5)."""
        if self.completed:
            raise ValueError("tutorial already completed")
        if seat != self.lead:
            raise ValueError("only the active tutorial player can advance")
        info = _STEPS.get(self.step)
        if not info or info["advance_mode"] != "client_ack":
            raise ValueError("this step requires performing the live game action")
        if step_id is not None and step_id != info["step_id"]:
            raise ValueError("step_id mismatch")
        if step is not None and step != self.step:
            raise ValueError("step mismatch")
        prev = self.step
        self._transition_to(prev + 1, reward_from_step=prev)
        self.gen += 1
        self.last_events = []
        return self.tutorial_meta(seat)

    def advance_beat(self):
        """Step forward by 1 step, or complete the tutorial on Step 13."""
        if self.completed:
            return self.tutorial_meta(self.lead)
        if self.step < self.total_steps:
            prev = self.step
            self._transition_to(prev + 1, reward_from_step=prev)
            self.gen += 1
            self.last_events = []
        else:
            self.step_done = True
            self.completed = True
            self.last_reward = _STEPS[self.total_steps]["reward_msg"]
            self.gen += 1
            self.last_events = []
        return self.tutorial_meta(self.lead)

    def view(self, seat: int):
        v = super().view(seat)
        v["tutorial"] = self.tutorial_meta(seat)
        return v

    # ---- Room action hooks ----

    def _run_bots(self):
        # Never let Shades hijack the deterministic guided tutorial
        return

    def apply(self, seat, i):
        act = None
        if not isinstance(i, bool) and isinstance(i, int):
            try:
                acts = legal_actions(self.state, seat)
                if 0 <= i < len(acts):
                    act = acts[i]
            except (ValueError, StopIteration):
                act = None
        super().apply(seat, i)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.step == 4 and isinstance(act, Shoot) and act.target_id == self.lead:
            self._transition_to(5, reward_from_step=4)
        elif self.step == 6 and isinstance(act, UseItem) and act.item == Item.GEIGER:
            self.used_relic = True
            self._transition_to(7, reward_from_step=6)
        elif self.step == 7 and isinstance(act, UseItem) and act.item == Item.POISON:
            self.used_relic = True
            self._transition_to(8, reward_from_step=7)
            self.state.poison_armed = True
        elif self.step == 8 and isinstance(act, Shoot) and act.target_id != self.lead:
            self._transition_to(9, reward_from_step=8)
        elif self.step == 10 and isinstance(act, Flip):
            self._transition_to(11, reward_from_step=10)
        elif self.step == 11 and isinstance(act, PayTax):
            self._transition_to(12, reward_from_step=11)

    def flip(self, seat, target_id, item_names):
        super().flip(seat, target_id, item_names)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.step == 10:
            self._transition_to(11, reward_from_step=10)

    def pay_tax(self, seat, tier, item_names):
        super().pay_tax(seat, tier, item_names)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.step == 11:
            self._transition_to(12, reward_from_step=11)

    def trade_offer(self, seat, to, give, want):
        super().trade_offer(seat, to, give, want)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.step == 9:
            self._transition_to(10, reward_from_step=9)

    def use_special(self, seat, kind, target=None):
        super().use_special(seat, kind, target=target)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.step == 12 and kind == "DRAGNET":
            self._transition_to(13, reward_from_step=12)

    def warrant_take(self, seat, name):
        super().warrant_take(seat, name)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.step == 12:
            self._transition_to(13, reward_from_step=12)

    def handler_seize(self, seat, target, gen=None):
        super().handler_seize(seat, target, gen=gen)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.step == 12:
            self._transition_to(13, reward_from_step=12)

    def proceed(self, seat):
        if not self.completed and self.step == 9:
            # Block premature proceed in Step 9 so OFFER stays legal until completed
            raise ValueError("send an offer to your ally first")
        super().proceed(seat)
        if not self.completed:
            self._guard_tutorial_alive()
