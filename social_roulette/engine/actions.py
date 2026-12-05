from dataclasses import dataclass, field

from .constants import Item, POINT_VALUE, MAX_COVER
from .state import player_by_id, living_players, can_receive
from .items import cap_reached
from .endgame import legal_targets

MSG_CAP = 2


@dataclass
class UseItem:
    item: object
    target_id: int = None


@dataclass
class Flip:
    target_id: int
    sacrifice: list = field(default_factory=list)


@dataclass
class Trade:
    to_id: int
    items: list = field(default_factory=list)
    give_specials: tuple[str, ...] = ()
    want_specials: tuple[str, ...] = ()


@dataclass
class Shoot:
    target_id: int


@dataclass
class PayTax:
    tier: int                       # 6 = full turn, 4 = silent turn, 0 = skip
    sacrifice: list = field(default_factory=list)


@dataclass
class EndSubactions:
    pass


@dataclass
class Speak:
    act: int
    target: int = None     # absolute seat id, or None
    value: int = None      # 0/1, or None


def cheapest_payment(player, cost):
    items = []
    for it, c in sorted(player.inventory.items(), key=lambda kv: kv[0].name):
        items += [it] * c
    if sum(POINT_VALUE[it] for it in items) < cost:
        return None
    if cost <= 0:
        return []
    n = len(items)
    best_key = None
    best_subset = None
    for mask in range(1, 1 << n):
        subset = [items[i] for i in range(n) if mask & (1 << i)]
        total = sum(POINT_VALUE[it] for it in subset)
        if total < cost:
            continue
        key = (total - cost, len(subset), tuple(it.name for it in subset))
        if best_key is None or key < best_key:
            best_key = key
            best_subset = subset
    return best_subset


def legal_actions(state, player_id):
    p = player_by_id(state, player_id)
    if state.tax_pending and state.current_id == player_id:
        # a SHAKEDOWN gates the whole turn: resolve the tax first (B3)
        acts = [PayTax(0)]
        for tier in (4, 6):
            pay = cheapest_payment(p, tier)
            if pay is not None:
                acts.append(PayTax(tier, pay))
        return acts
    acts = [Shoot(t) for t in legal_targets(state, player_id)]
    if state.tax_silent:
        return acts
    others = [q.id for q in living_players(state) if q.id != player_id]
    for it in list(p.inventory):
        if cap_reached(state, it):
            continue
        if it == Item.PASSPORT:
            if p.cover < MAX_COVER:
                acts.append(UseItem(it))
        elif it == Item.POISON:
            if not state.poison_used_this_turn:
                acts.append(UseItem(it))
        elif it in (Item.GEIGER, Item.MAGNET):
            acts.append(UseItem(it))
        elif it == Item.TERMS:
            for o in others:
                if player_id not in player_by_id(state, o).immunity_against:
                    acts.append(UseItem(it, o))
        elif it == Item.SHAKEDOWN:
            from .endgame import teams_active
            for o in others:
                q = player_by_id(state, o)
                if q.shaken:
                    continue
                if teams_active(state) and q.team == p.team:   # no sedating teammates (2026-07-10)
                    continue
                acts.append(UseItem(it, o))
    for q in living_players(state):
        pay = cheapest_payment(p, 4 if (q.id == player_id and p.flipback_discount) else 5)
        if pay is not None:
            acts.append(Flip(q.id, pay))
    if state.comms_enabled and not state.bonus_pending and not state.tax_silent and state.msgs_this_turn < MSG_CAP:
        from social_roulette.comms.vocab import SPEAK_TABLE
        n = len(state.players)
        for act, who_rel, value in SPEAK_TABLE:
            target = (player_id + who_rel) % n if who_rel is not None else None
            if target is not None and not player_by_id(state, target).alive:
                continue
            acts.append(Speak(act, target, value))
    if state.social_enabled and not state.bonus_pending and not state.tax_silent:
        for it in list(p.inventory):
            for q in others:
                mate = player_by_id(state, q)
                if mate.team == p.team and can_receive(mate, it):
                    acts.append(Trade(q, [it]))
    return acts
