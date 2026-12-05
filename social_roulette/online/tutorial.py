"""TutorialRoom — thin, deterministic 5-beat interactive tutorial subclass of Room.

Uses the real Room state-machine, real engine actions, and real per-seat views
while scripting deterministic setups across 5 progressive beats so new players
learn every mechanic calmly without punitive deadlines or premature bot endings.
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


_BEATS = {
    1: {
        "title": "BEAT 1/5 · GRACE, SIDES & CHAMBER",
        "hint": "TAP YOUR MOVE → SHOOT SELF. A BLANK GRANTS A BONUS TURN.",
    },
    2: {
        "title": "BEAT 2/5 · RELICS & LIVE SHOTS",
        "hint": "OPEN RELICS → USE OMEN OR VENOM, THEN SHOOT AN ENEMY.",
    },
    3: {
        "title": "BEAT 3/5 · CURRENCY, CONVERT & OFFERS",
        "hint": "RELICS PAY PTS (4–6). OFFER AN ALLY, PROCEED → CONVERT A SOUL, OR SHOOT.",
    },
    4: {
        "title": "BEAT 4/5 · TOLL (TAX)",
        "hint": "PAY 6 (FULL TURN), PAY 4 (SHOOT ONLY), OR SKIP TURN.",
    },
    5: {
        "title": "BEAT 5/5 · THE 3 RITES",
        "hint": "OPEN RELICS → RITES: VISION, INQUEST, SEIZE.",
    },
}

_BEAT1_KIT = (
    Item.GEIGER,
    Item.POISON,
    Item.PASSPORT,
    Item.MAGNET,
    Item.TERMS,
    Item.SHAKEDOWN,
)

_FULL_SPECIALS = {"WARRANT": 1, "DRAGNET": 1, "HANDLER": 1}


class TutorialRoom(Room):
    """Composable Room subclass driving a 5-beat deterministic tutorial."""

    TALK_S = 600.0
    DECISION_S = 600.0
    AIMING_S = 10.0

    def __init__(self, human_seats: set[int], n_players: int = 5, seed: int = 777, now_fn=time.time):
        seats = set(human_seats)
        self.tutorial = True
        self.beat = 1
        self.total_beats = 5
        self.completed = False
        self.beat_done = False
        self.used_relic = False
        self.lead = min(seats) if seats else 0
        self.TALK_S = 600.0
        self.DECISION_S = 600.0
        self.AIMING_S = 10.0
        super().__init__(human_seats=seats, seed=seed, num_players=max(5, n_players), now_fn=now_fn)
        self._setup_beat_1()
        self.last_events = []

    # ---- deterministic board helpers ----

    def _other_team(self, team):
        return Team.BLUE if team == Team.RED else Team.RED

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
        """Prevent mock tutorial rounds from ending prematurely."""
        if self.completed:
            return
        if self.state.winner is not None:
            if self.beat >= self.total_beats:
                self.completed = True
                self.beat_done = True
                return
            self._ensure_living_sides(min_cover=2)
        elif self.beat < self.total_beats:
            self._ensure_living_sides(min_cover=2)

    # ---- beat setups ----

    def _setup_beat_1(self):
        self.beat = 1
        self.beat_done = False
        self.completed = False
        self.used_relic = False
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=START_COVER)

        lead_p = player_by_id(self.state, self.lead)
        lead_p.shaken = False
        lead_p.poison_tick = None
        lead_p.inventory = {it: 1 for it in _BEAT1_KIT}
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
        self.last_events = [self._announce()]

    def _setup_beat_2(self):
        self.beat = 2
        self.beat_done = False
        self.used_relic = False
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=2)

        lead_p = player_by_id(self.state, self.lead)
        lead_p.shaken = False
        self._give_item(lead_p, Item.GEIGER, protected={Item.GEIGER, Item.POISON})
        self._give_item(lead_p, Item.POISON, protected={Item.GEIGER, Item.POISON})

        self.state.current_id = self.lead
        self.state.bonus_pending = False
        self.state.tax_pending = False
        self.state.tax_silent = False
        self.state.poison_armed = False
        self.state.poison_used_this_turn = False
        self.state.use_counts[Item.GEIGER] = 0
        self.state.use_counts[Item.POISON] = 0

        if self.state.chamber.is_empty() or self.state.chamber.current() != Bullet.LIVE:
            self.state.chamber = Chamber(
                bullets=[Bullet.LIVE, Bullet.BLANK, Bullet.LIVE, Bullet.BLANK],
                pos=0,
            )

        self.phase = "decision"
        self.phase_ends_at = self.now() + self.DECISION_S
        self._sync_all_extras()

    def _setup_beat_3(self):
        self.beat = 3
        self.beat_done = False
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=2)

        lead_p = player_by_id(self.state, self.lead)
        lead_p.shaken = False
        if inventory_total(lead_p) < 2 or self._inventory_points(lead_p) < 5:
            self._give_item(lead_p, Item.PASSPORT, protected={Item.PASSPORT, Item.GEIGER})
            self._give_item(lead_p, Item.GEIGER, protected={Item.PASSPORT, Item.GEIGER})
        if inventory_total(lead_p) < 2:
            self._give_item(lead_p, Item.MAGNET, protected={Item.PASSPORT, Item.GEIGER})

        # Ensure a living ally also holds at least 1 relic for two-way offers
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

    def _setup_beat_4(self):
        self.beat = 4
        self.beat_done = False
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=2)

        lead_p = player_by_id(self.state, self.lead)
        if (
            inventory_total(lead_p) < 2
            or self._inventory_points(lead_p) < 6
            or cheapest_payment(lead_p, 6) is None
            or cheapest_payment(lead_p, 4) is None
        ):
            self._give_item(lead_p, Item.PASSPORT, protected={Item.PASSPORT, Item.MAGNET})
            self._give_item(lead_p, Item.MAGNET, protected={Item.PASSPORT, Item.MAGNET})
        if inventory_total(lead_p) < 2:
            self._give_item(lead_p, Item.TERMS, protected={Item.PASSPORT, Item.MAGNET})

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

    def _setup_beat_5(self):
        self.beat = 5
        self.beat_done = False
        self._reset_transient_controls()
        self._ensure_living_sides(min_cover=2)

        lead_p = player_by_id(self.state, self.lead)
        lead_p.shaken = False
        lead_p.specials = dict(_FULL_SPECIALS)

        # Ensure other living seats hold at least 1 relic so WARRANT (Inquest) has items to inspect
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

    def _enter_beat(self, beat: int):
        setups = {
            1: self._setup_beat_1,
            2: self._setup_beat_2,
            3: self._setup_beat_3,
            4: self._setup_beat_4,
            5: self._setup_beat_5,
        }
        fn = setups.get(beat)
        if fn is not None:
            fn()

    # ---- public tutorial API ----

    def tutorial_meta(self, seat: int) -> dict:
        info = _BEATS.get(self.beat, _BEATS[self.total_beats])
        return {
            "active": not self.completed,
            "beat": self.beat,
            "total_beats": self.total_beats,
            "title": info["title"],
            "hint": info["hint"],
            "beat_done": self.beat_done,
            "can_skip": True,
            "completed": self.completed,
        }

    def advance_beat(self):
        """Step forward to the next beat, or complete the tutorial on Beat 5."""
        if self.completed:
            return self.tutorial_meta(self.lead)
        if self.beat < self.total_beats:
            self._enter_beat(self.beat + 1)
            self.gen += 1
            self.last_events = []
        else:
            self.beat_done = True
            self.completed = True
            self.gen += 1
            self.last_events = []
        return self.tutorial_meta(self.lead)

    def view(self, seat: int):
        v = super().view(seat)
        v["tutorial"] = self.tutorial_meta(seat)
        return v

    # ---- Room action hooks ----

    def _run_bots(self):
        if not self.completed and self.beat < self.total_beats:
            return
        if not self.completed:
            self._ensure_living_sides(min_cover=2)
        super()._run_bots()
        self._guard_tutorial_alive()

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
        if self.beat == 1 and isinstance(act, Shoot):
            self._enter_beat(2)
        elif self.beat == 2:
            if isinstance(act, UseItem):
                self.used_relic = True
            elif isinstance(act, Shoot):
                self._enter_beat(3)
        elif self.beat == 3 and isinstance(act, (Flip, Shoot)):
            self._enter_beat(4)
        elif self.beat == 4 and isinstance(act, PayTax):
            self._enter_beat(5)
        elif self.beat == 5 and isinstance(act, Shoot):
            if self.beat_done:
                self.completed = True
            else:
                self.beat_done = True

    def flip(self, seat, target_id, item_names):
        super().flip(seat, target_id, item_names)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.beat == 3:
            self._enter_beat(4)

    def pay_tax(self, seat, tier, item_names):
        super().pay_tax(seat, tier, item_names)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.beat == 4:
            self._enter_beat(5)

    def trade_offer(self, seat, to, give, want):
        super().trade_offer(seat, to, give, want)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.beat == 3:
            self._enter_beat(4)

    def use_special(self, seat, kind, target=None):
        super().use_special(seat, kind, target=target)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.beat == 5 and kind in ("DRAGNET", "WARRANT"):
            self.beat_done = True

    def warrant_take(self, seat, name):
        super().warrant_take(seat, name)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.beat == 5:
            self.beat_done = True

    def handler_seize(self, seat, target, gen=None):
        super().handler_seize(seat, target, gen=gen)
        if self.completed or seat not in self.human:
            return
        self._guard_tutorial_alive()
        if self.beat == 5:
            self.beat_done = True

    def proceed(self, seat):
        super().proceed(seat)
        if not self.completed:
            self._guard_tutorial_alive()
