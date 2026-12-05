from .constants import ITEM_TABLE
from .state import living_players, can_receive
from .chamber import load_chamber
from .items import reset_caps


def _reload_draw_count(living_count):
    return 1 if living_count >= 8 else 2


def draw_items_for_all(state, n=2):
    draws = {}
    for p in living_players(state):
        rec = {"attempted": [], "received": []}
        for _ in range(n):
            item = ITEM_TABLE[state.rng.randint(1, 6)]
            rec["attempted"].append(item)
            if can_receive(p, item):
                p.inventory[item] = p.inventory.get(item, 0) + 1
                rec["received"].append(item)
        draws[p.id] = rec
    return draws


def reload_on_empty(state):
    living_count = len(living_players(state))
    state.chamber = load_chamber(state.rng, living_count)
    return draw_items_for_all(state, _reload_draw_count(living_count))


def reload_on_death(state):
    # RELOAD = REDRAW (user 2026-07-12): a death reloads AND deals, same as empty
    living_count = len(living_players(state))
    state.chamber = load_chamber(state.rng, living_count)
    reset_caps(state)
    return draw_items_for_all(state, _reload_draw_count(living_count))
