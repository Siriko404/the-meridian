"""SPECIALS — the second rail (itemsession 2026-07-10; flipped VISION/INQUEST).

Every player holds all three at game start; never drawn or recharged; one-shot;
0 pts (un-finable, un-spendable — fine_cheapest and pay_cost read `inventory`,
which specials never enter); tradable; usable on anyone including teammates.
ALL specials are ANONYMOUS: no public event carries them.

  WARRANT (INQUEST)  inspect one player's Relics ONLY (Rites stay hidden and
                     are never stealable), take ONE Relic; if 0 Relics held,
                     consumed cleanly with no pending state ('No Relics held')
  DRAGNET (VISION)   privately see every living player's FULL inventory
                     (both Relics and Rites)
  HANDLER (SEIZE)    reactive — steals a shot call; lives in the online room, not here
"""
from .constants import Item
from .state import player_by_id, living_players, can_receive

WARRANT = "WARRANT"
DRAGNET = "DRAGNET"
HANDLER = "HANDLER"
SPECIALS = (WARRANT, DRAGNET, HANDLER)


def starting_specials():
    return {WARRANT: 1, DRAGNET: 1, HANDLER: 1}


def _spend(p, kind):
    if p.specials.get(kind, 0) < 1:
        raise ValueError(f"no {kind} left")
    p.specials[kind] -= 1


def dragnet(state, pid):
    """Consume DRAGNET (VISION): reveal every other living player's FULL inventory
    (both Relics and Rites)."""
    if state.winner is not None:
        raise ValueError("game is over")
    p = player_by_id(state, pid)
    if not p.alive:
        raise ValueError("dead player cannot act")
    _spend(p, DRAGNET)
    return {
        "hands": {
            q.id: {
                "hand": {it.name: c for it, c in q.inventory.items() if c > 0},
                "specials": {k: c for k, c in (q.specials or {}).items() if c > 0},
            }
            for q in living_players(state)
            if q.id != pid
        }
    }


def warrant_inspect(state, pid, target_id):
    """Consume WARRANT (INQUEST): inspect ONE living player's Relics ONLY
    (Rites stay completely hidden and are never stealable).
    If target holds 0 Relics (even if holding Rites), WARRANT is consumed
    cleanly with no pending_warrant and reports 'No Relics held'."""
    if state.winner is not None:
        raise ValueError("game is over")
    if getattr(state, "pending_warrant", None) is not None:
        raise ValueError("warrant already pending")
    if pid != state.current_id:
        raise ValueError("not your turn")
    if target_id == pid:
        raise ValueError("warrant needs another player")
    p = player_by_id(state, pid)
    if not p.alive:
        raise ValueError("dead player cannot act")
    t = player_by_id(state, target_id)
    if not t.alive:
        raise ValueError("cannot search the dead")
    _spend(p, WARRANT)
    hand = {it.name: c for it, c in t.inventory.items() if c > 0}
    if not hand:
        state.pending_warrant = None
        return {
            "target": target_id,
            "hand": {},
            "empty": True,
            "message": "No Relics held",
        }
    state.pending_warrant = (pid, target_id)
    return {
        "target": target_id,
        "hand": hand,
    }


def warrant_take(state, pid, target_id, name):
    """Second step: take ONE Relic seen by the inspection. Rites (SPECIALS) are
    never stealable; None/"" = take nothing (walk away)."""
    if state.winner is not None:
        raise ValueError("game is over")
    if getattr(state, "pending_warrant", None) != (pid, target_id):
        raise ValueError("no matching pending warrant")
    if pid != state.current_id:
        raise ValueError("not your turn")
    p = player_by_id(state, pid)
    if not p.alive:
        raise ValueError("dead player cannot act")
    t = player_by_id(state, target_id)
    if not t.alive:
        raise ValueError("cannot search the dead")
    if name is None or name == "":
        state.pending_warrant = None
        return {"took": None}
    if name in SPECIALS:
        raise ValueError("rites cannot be stolen")
    it = Item.__members__.get(name) if isinstance(name, str) else None
    if it is None:
        raise ValueError(f"unknown item {name}")
    if t.inventory.get(it, 0) < 1:
        raise ValueError("they no longer hold that")
    if not can_receive(p, it):
        raise ValueError("no room in your kit")
    t.inventory[it] -= 1
    if t.inventory[it] == 0:
        del t.inventory[it]
    p.inventory[it] = p.inventory.get(it, 0) + 1
    state.pending_warrant = None
    return {"took": name}
