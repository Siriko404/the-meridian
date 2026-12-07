"""Per-seat view serializer — the ONLY game state a client ever receives.

Zero-leak contract: public table info + that seat's own hand/specials + its own
OMEN (Geiger) peek + its own legal actions/flipback discount. Other players'
hands/specials, persistent chamber counts/bullet order, and anonymous Rite
caster identities are NEVER serialized here. Faithful to game_guide
"Information & Visibility" and the W2-08 Zero-Leak Security Contract.
"""
from social_roulette.engine.state import player_by_id
from social_roulette.engine.actions import Shoot, UseItem, Flip, PayTax, legal_actions

ITEMS = ["MAGNET", "SHAKEDOWN", "GEIGER", "POISON", "PASSPORT", "TERMS"]


def _title(name):
    return name.capitalize()


def action_label(state, action):
    if isinstance(action, PayTax):
        return {6: "Pay 6 - full turn", 4: "Pay 4 - silent turn"}.get(action.tier, "Skip the turn")
    if isinstance(action, Shoot):
        return "Shoot yourself" if action.target_id == state.current_id else f"Shoot P{action.target_id}"
    if isinstance(action, UseItem):
        base = f"Use {_title(action.item.name)}"
        return f"{_title(action.item.name)} on P{action.target_id}" if action.target_id is not None else base
    if isinstance(action, Flip):
        return f"Flip P{action.target_id}"
    return str(action)


def action_shape(action):
    """Structured form so the mobile UI maps a verb + a seat-tap to ONE legal
    action (kind, item, target) — no label-string parsing. (kind,item,target) is
    unique across a turn's legal actions: see engine.actions.legal_actions."""
    if isinstance(action, Shoot):
        return {"kind": "shoot", "item": None, "target": action.target_id}
    if isinstance(action, UseItem):
        return {"kind": "item", "item": action.item.name, "target": action.target_id}
    if isinstance(action, Flip):
        return {"kind": "flip", "item": None, "target": action.target_id}
    if isinstance(action, PayTax):
        return {"kind": "tax", "item": None, "target": None, "tier": action.tier}
    return {"kind": "other", "item": None, "target": None}


def seat_view(state, seat, ex, feed=None, seating=None,
              public_special_counts=None, handler_escrow=False,
              public_item_counts=None):
    me = player_by_id(state, seat)
    # immune_from = the caster ids this player is BARRED from shooting (public, like flips).
    # P1.immune_from=[3] renders "P3" above P1 → P3 put immunity on P1; clears when P1 shoots.
    players = [{"id": p.id, "team": p.team.name, "cover": p.cover, "alive": p.alive,
                "shaken": p.shaken, "poisoned": p.poison_tick is not None,
                "poison_by": p.poison_tick,
                "immune_from": sorted(p.immunity_against)}
               for p in state.players]
    if public_item_counts is not None:
        counts = dict(public_item_counts)
    else:
        counts = {it: 0 for it in ITEMS}
        for p in state.players:
            for it, c in p.inventory.items():
                counts[it.name] += c
    if public_special_counts is not None:
        sp_counts = dict(public_special_counts)
    else:
        sp_counts = {"WARRANT": 0, "DRAGNET": 0, "HANDLER": 0}
        for p in state.players:
            for k, c in (p.specials or {}).items():
                sp_counts[k] = sp_counts.get(k, 0) + c
        if handler_escrow:
            sp_counts["HANDLER"] = sp_counts.get("HANDLER", 0) + 1
    legal = []
    if state.winner is None and state.current_id == seat:
        for i, a in enumerate(legal_actions(state, seat)):
            entry = {"i": i, "label": action_label(state, a), **action_shape(a)}
            if isinstance(a, Flip):   # point cost the client's payment picker must cover (4 = flip-back)
                entry["cost"] = 4 if (a.target_id == seat and me.flipback_discount) else 5
            legal.append(entry)
    return {
        "you": seat,
        "players": players,
        # fixed physical seating (turn order) — the ring is laid out by this so turns advance
        # to ADJACENT seats and the turn-dot proceeds in order (game_guide:166, public).
        "order": list(seating) if seating is not None else [p.id for p in state.players],
        "your_hand": {it.name: c for it, c in me.inventory.items()},
        "your_specials": {k: c for k, c in (me.specials or {}).items()},
        # Reload-batched via public_item_counts so private self-blank draws / fines
        # cannot be diffed by bystanders from table totals (W2-05 §2.2).
        "item_counts": counts,
        # PUBLIC aggregate (user 2026-07-10): reload-batched via public_special_counts
        # (FIX-11) or escrow-adjusted (FIX-05) so active-turn casts stay anonymous.
        "special_counts": sp_counts,
        # NO persistent chamber counts — game_guide:159 announces total/live ONCE at load, then
        # players track depletion from memory. Counts ride the announce/reload EVENTS only.
        # own GEIGER scan of the next-2 window (private): {"live","of"} or None
        "scan": ({"live": ex["scan_live"], "of": ex["scan_of"]}
                 if ex.get("scan_live") is not None else None),
        "current": state.current_id,
        "winner": state.winner,
        "legal": legal,
        "feed": list(feed or []),
    }
