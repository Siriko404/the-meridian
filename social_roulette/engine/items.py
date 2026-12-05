import math

from .constants import Item, Bullet, MAX_COVER, CONSUMPTION_MULT
from .state import player_by_id, living_players


def consumption_limit(state):
    return math.floor(len(living_players(state)) * CONSUMPTION_MULT)


def cap_reached(state, item):
    return state.use_counts.get(item, 0) >= consumption_limit(state)


def reset_caps(state):
    state.use_counts = {}


def _consume(state, p, item):
    p.inventory[item] -= 1
    if p.inventory[item] == 0:
        del p.inventory[item]
    state.use_counts[item] = state.use_counts.get(item, 0) + 1


def apply_item(state, player_id, item, target_id=None):
    if not isinstance(item, Item):
        raise ValueError(f"unknown item {item}")
    p = player_by_id(state, player_id)
    if not p.alive:
        raise ValueError("dead player cannot use item")
    if p.inventory.get(item, 0) < 1:
        raise ValueError(f"player does not own {item}")
    if cap_reached(state, item):
        raise ValueError(f"consumption cap reached for {item}")

    if item == Item.PASSPORT:
        if p.cover >= MAX_COVER:
            raise ValueError("passport unusable at max life")
        _consume(state, p, item)
        p.cover += 1
        return {"healed": 1}
    if item == Item.GEIGER:
        # Census, not a peek (itemsession 2026-07-10): how many of the next
        # min(2, remaining) bullets are LIVE — never which. Private to the user.
        _consume(state, p, item)
        window = state.chamber.bullets[state.chamber.pos:state.chamber.pos + 2]
        live = sum(1 for b in window if b == Bullet.LIVE)
        return {"scan_live": live, "scan_of": len(window)}
    if item == Item.POISON:
        if state.poison_used_this_turn:
            raise ValueError("poison already used this turn")
        _consume(state, p, item)
        state.poison_armed = True
        state.poison_used_this_turn = True
        return {"poison": True}
    if item == Item.MAGNET:
        bullet = state.chamber.current()
        _consume(state, p, item)
        if bullet is not None:
            del state.chamber.bullets[state.chamber.pos]
        return {"discarded": bullet, "emptied": state.chamber.is_empty()}
    if item == Item.TERMS:
        if target_id is None or target_id == player_id:
            raise ValueError("terms need non-self target")
        t = player_by_id(state, target_id)
        if not t.alive:
            raise ValueError("cannot target dead player")
        if player_id in t.immunity_against:
            raise ValueError("terms already placed by this caster")
        _consume(state, p, item)
        t.immunity_against.add(player_id)
        return {"immunity_on": target_id}
    if item == Item.SHAKEDOWN:
        if target_id is None or target_id == player_id:
            raise ValueError("handcuffs need non-self target")
        t = player_by_id(state, target_id)
        if not t.alive:
            raise ValueError("cannot target dead player")
        if t.shaken:
            raise ValueError("already shaken (no stacking)")
        from .endgame import teams_active
        if teams_active(state) and t.team == p.team:
            raise ValueError("cannot shakedown teammate")
        _consume(state, p, item)
        t.shaken = True
        return {"shaken": target_id}
    raise ValueError(f"unknown item {item}")
