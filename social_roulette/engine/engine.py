from .constants import Team, ITEM_TABLE, START_COVER, Item, POINT_VALUE
from .state import player_by_id, living_ids, can_receive, Player, Chamber, GameState, Msg
from .rng import SeededRng
from .chamber import load_chamber
from .shooting import resolve_shot
from .items import apply_item, cap_reached
from .economy import flip_team, pay_cost, swap
from .reload import reload_on_empty, reload_on_death
from .endgame import assert_legal_shot, winner, next_living_after, teams_active
from .actions import UseItem, Flip, Trade, Shoot, EndSubactions, Speak, PayTax, MSG_CAP
from .specials import starting_specials


def _process_death(state, victim_id, reload=True):
    """Shared death bookkeeping (shot AND poison-tick kills): burn the corpse's
    items, expire the Terms they placed, drop them from the rotation, honor-reload,
    update winner. RELOAD = REDRAW: the death reload deals to every living player;
    the batch is returned — the caller routes it (ev["draws"] / last_draws buffer)."""
    victim = player_by_id(state, victim_id)
    victim.alive = False
    victim.shaken = False
    victim.inventory = {}                       # guide:69 — items burned
    victim.specials = {}                        # unused specials burn with the corpse
    state.pending_warrant = None                # FIX-06: clear warrant on death
    for p in state.players:                     # guide:69 — their placed Terms expires
        p.immunity_against.discard(victim_id)
    state.order = [pid for pid in state.order if pid != victim_id]
    state.winner = winner(state)
    if state.winner is not None or not reload:
        return {}
    return reload_on_death(state)


def _fire_ticks(state, poisoner_id, reload=True):
    """Fire every pending poison tick owed to `poisoner_id` — their turn started, or
    they died (itemsession ruling: a dead poisoner's tick fires immediately). A tick
    kill cascades: the dead victim's own owed ticks (as poisoner) fire in turn.
    NO extra turn for a tick kill. Rows buffer in state.last_ticks (drained like skips)."""
    queue = [poisoner_id]
    any_killed = False
    while queue:
        pid = queue.pop(0)
        for v in [p for p in state.players if p.alive]:
            if v.poison_tick == pid:
                v.poison_tick = None
                v.cover = max(0, v.cover - 1)
                key = (v.id, pid)
                state.harm[key] = state.harm.get(key, 0) + 1
                killed = v.cover == 0
                state.last_ticks.append((v.id, pid, killed))
                if killed:
                    any_killed = True
                    _process_death(state, v.id, reload=False)
                    if state.winner is not None or len(living_ids(state)) <= 1:
                        state.winner = winner(state)
                        return
                    queue.append(v.id)
    if any_killed and reload and state.winner is None:
        state.last_draws.append(reload_on_death(state))


def _on_turn_start(state, pid):
    state.poison_used_this_turn = False
    state.tax_silent = False
    state.msgs_this_turn = 0
    state.pending_warrant = None
    state.last_actor_id = pid
    _fire_ticks(state, pid, reload=True)


def _start_turn_cycle(state, cycle):
    for cand_id in cycle:
        if state.winner is not None or len(living_ids(state)) <= 1:
            state.winner = winner(state)
            return
        cand = player_by_id(state, cand_id)
        if not cand.alive:
            continue
        state.current_id = cand_id
        state.tax_pending = False
        state.tax_silent = False
        state.pending_warrant = None
        _on_turn_start(state, cand_id)
        if state.winner is not None or len(living_ids(state)) <= 1:
            state.winner = winner(state)
            return
        if not cand.alive:
            cand.shaken = False
            state.tax_pending = False
            continue
        if cand.shaken:                         # B3: the tax gates the turn — no auto-skip
            cand.shaken = False
            state.tax_pending = True
        return


def _set_turn_to(state, start_id, order_before=None):
    base_order = list(order_before if order_before is not None else state.order)
    if start_id in base_order:
        idx = base_order.index(start_id)
        cycle = base_order[idx:] + base_order[:idx]
    else:
        cycle = [start_id] + [pid for pid in base_order if pid != start_id]
    _start_turn_cycle(state, cycle)


def _advance_turn(state, from_id, skipped=False, order_before=None):
    state.pending_warrant = None                # FIX-06: clear warrant on every turn advance
    state.tax_pending = False
    state.tax_silent = False
    if not skipped:                             # FIX-07: preserve flipback_discount across PayTax(0) skips
        player_by_id(state, from_id).flipback_discount = False
    living = living_ids(state)
    if len(living) <= 1:
        state.winner = winner(state)
        return
    base_order = list(order_before if order_before is not None else state.order)
    if from_id in base_order:
        idx = base_order.index(from_id)
        cycle = base_order[idx + 1:] + base_order[:idx + 1]
    else:
        cycle = list(base_order)
    _start_turn_cycle(state, cycle)


def take_shot(state, shooter_id, target_id):
    assert_legal_shot(state, shooter_id, target_id)
    state.last_actor_id = shooter_id            # FIX-03: record actor before shot/poison cascade
    ev = resolve_shot(state, shooter_id, target_id)  # R7: self-blank Relic draw runs before reload_on_empty
    if ev["damage"] > 0 and shooter_id != target_id:
        key = (target_id, shooter_id)
        state.harm[key] = state.harm.get(key, 0) + ev["damage"]
    emptied = state.chamber.is_empty()
    if ev["killed"]:
        order_before = list(state.order)
        # RELOAD = REDRAW: the death IS the reload — one coalesced reload/payout,
        # even when the fatal shot also drained the chamber or triggered tick kills
        _process_death(state, target_id, reload=False)
        state.bonus_pending = False
        state.poison_used_this_turn = False
        if state.winner is not None or len(living_ids(state)) <= 1:
            state.winner = winner(state)
            return ev
        _fire_ticks(state, target_id, reload=False)  # a dead poisoner's tick fires NOW (B2 ruling)
        if state.winner is not None or len(living_ids(state)) <= 1:
            state.winner = winner(state)
            return ev
        ev["draws"] = reload_on_death(state)
        living = living_ids(state)
        if shooter_id == target_id or not player_by_id(state, shooter_id).alive or len(living) <= 2:
            # FIX-18: suppress 3->2 killer extra turn (and advance on self-kill / revenge death)
            _advance_turn(state, shooter_id, skipped=False, order_before=order_before)
        else:
            # FIX-08: clear flipback_discount when killer earns an extra turn (len(living) > 2)
            player_by_id(state, shooter_id).flipback_discount = False
            _set_turn_to(state, shooter_id, order_before=order_before)
        return ev
    if emptied:
        ev["draws"] = reload_on_empty(state)
    if state.bonus_pending:
        state.poison_used_this_turn = False
        return ev  # preserves ev["self_blank_draw"] separately from reload ev["draws"]
    _advance_turn(state, shooter_id, skipped=False)
    state.winner = winner(state)
    return ev


def new_game(num_players, seed):
    assert num_players >= 5
    rng = SeededRng(seed)
    half = num_players // 2
    extra = num_players - 2 * half
    counts = {Team.RED: half, Team.BLUE: half}
    if extra:
        counts[Team.RED if rng.randint(0, 1) == 0 else Team.BLUE] += 1
    teams = [Team.RED] * counts[Team.RED] + [Team.BLUE] * counts[Team.BLUE]
    rng.shuffle(teams)
    # FIX-17: strictly when num_players == 5 (3v2), minority team gets +1 cover & +1 item
    minority_team = None
    if num_players == 5:
        minority_team = Team.RED if counts[Team.RED] < counts[Team.BLUE] else Team.BLUE
    players = []
    for i in range(num_players):
        is_minority = minority_team is not None and teams[i] == minority_team
        cover = START_COVER + (1 if is_minority else 0)
        p = Player(i, teams[i], cover, True, {}, set(), False, False,
                   specials=starting_specials())
        for _ in range(3):
            it = ITEM_TABLE[rng.randint(1, 6)]
            if can_receive(p, it):
                p.inventory[it] = p.inventory.get(it, 0) + 1
        players.append(p)
    order = list(range(num_players))
    rng.shuffle(order)
    # FIX-17: minority team +1 starting item (drawn after order shuffle to preserve seed seating)
    if minority_team is not None:
        for p in players:
            if p.team == minority_team:
                it = ITEM_TABLE[rng.randint(1, 6)]
                if can_receive(p, it):
                    p.inventory[it] = p.inventory.get(it, 0) + 1
    # FIX-18: back half of initial seating order receives +1 starting item (respecting caps)
    for pid in order[num_players // 2:]:
        p = players[pid]
        it = ITEM_TABLE[rng.randint(1, 6)]
        if can_receive(p, it):
            p.inventory[it] = p.inventory.get(it, 0) + 1
    chamber = load_chamber(rng, num_players)
    return GameState(players=players, order=order, current_id=order[0], chamber=chamber, rng=rng)


def step(state, player_id, action):
    # FIX-09: top-of-step invariants
    if state.winner is not None:
        raise ValueError("game already over")
    if player_id != state.current_id:
        raise ValueError("not current player's turn")
    actor = player_by_id(state, player_id)
    if not actor.alive:
        raise ValueError("actor is dead")
    state.last_actor_id = player_id

    if isinstance(action, PayTax):
        if not state.tax_pending:
            raise ValueError("no tax to pay")
        if action.tier == 0:
            state.tax_pending = False
            state.last_skipped.append(player_id)
            _advance_turn(state, player_id, skipped=True)
            state.winner = winner(state)
            return {"tax": "skip"}
        if action.tier not in (4, 6):
            raise ValueError("tax tier must be 0, 4 or 6")
        pay_cost(state, player_id, action.tier, action.sacrifice)
        state.tax_pending = False
        state.tax_silent = (action.tier == 4)
        return {"tax": action.tier}
    if state.tax_pending:
        raise ValueError("resolve the shakedown first")
    if isinstance(action, Shoot):
        return take_shot(state, player_id, action.target_id)
    # FIX-20: Shoot-only Toll Tier-4 (reject UseItem, Flip, Trade, Speak under tax_silent)
    if state.tax_silent and isinstance(action, (UseItem, Flip, Trade, Speak)):
        raise ValueError("only shooting is allowed under silent tax")
    if isinstance(action, UseItem):
        if cap_reached(state, action.item):
            raise ValueError("consumption cap reached")
        ev = apply_item(state, player_id, action.item, action.target_id)
        if action.item == Item.MAGNET and state.chamber.is_empty():
            ev["draws"] = reload_on_empty(state)
        return ev
    if isinstance(action, Flip):
        return flip_team(state, player_id, action.target_id, action.sacrifice)
    if isinstance(action, EndSubactions):
        return {}
    if isinstance(action, Speak):
        if not state.comms_enabled:
            raise ValueError("comms disabled")
        if state.bonus_pending:
            raise ValueError("cannot speak during bonus shot")
        if state.msgs_this_turn >= MSG_CAP:
            raise ValueError("message cap reached")
        if action.target is not None and not player_by_id(state, action.target).alive:
            raise ValueError("speak target is dead")
        state.messages.append(Msg(turn=len(state.messages), speaker=player_id,
                                  act=action.act, target=action.target, value=action.value))
        state.msgs_this_turn += 1
        return {}
    if isinstance(action, Trade):
        if not state.social_enabled:
            raise ValueError("social trading disabled")
        if state.bonus_pending:
            raise ValueError("cannot trade during bonus shot")
        if action.to_id == player_id:
            raise ValueError("self-swap")
        receiver = player_by_id(state, action.to_id)
        if not receiver.alive:
            raise ValueError("trade target is dead")
        if teams_active(state) and receiver.team != actor.team:
            raise ValueError("cannot trade across teams")
        give_items = list(getattr(action, "items", []) or [])
        want_items = list(getattr(action, "want_items", []) or [])
        give_specials = tuple(getattr(action, "give_specials", ()) or ())
        want_specials = tuple(getattr(action, "want_specials", ()) or ())
        if give_specials or want_specials:
            swap(state, player_id, action.to_id, give_items, want_items,
                 give_a_specials=give_specials, give_b_specials=want_specials)
        else:
            swap(state, player_id, action.to_id, give_items, want_items)
        if give_items:
            key = (action.to_id, player_id)
            state.help[key] = state.help.get(key, 0) + sum(POINT_VALUE[it] for it in give_items)
        res = {"gift": [it.name for it in give_items], "to": action.to_id}
        if give_specials:
            res["give_specials"] = list(give_specials)
        if want_specials:
            res["want_specials"] = list(want_specials)
        return res
    raise ValueError(f"unknown action {action}")
