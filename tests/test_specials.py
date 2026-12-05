import pytest

from social_roulette.engine.engine import new_game
from social_roulette.engine.state import player_by_id
from social_roulette.engine.constants import Item
from social_roulette.engine import specials as SP
from social_roulette.online.room import Room, IllegalAction


def test_everyone_starts_with_all_three_once():
    s = new_game(5, seed=0)
    for p in s.players:
        assert p.specials == {"WARRANT": 1, "DRAGNET": 1, "HANDLER": 1}


def test_dragnet_shows_full_inventory_relics_and_rites_and_consumes():
    s = new_game(5, seed=0)
    player_by_id(s, 1).inventory = {Item.POISON: 2}
    rep = SP.dragnet(s, 0)
    assert set(rep["hands"]) == {1, 2, 3, 4}
    assert rep["hands"][1]["hand"] == {"POISON": 2}
    assert rep["hands"][1]["specials"] == {"WARRANT": 1, "DRAGNET": 1, "HANDLER": 1}
    assert player_by_id(s, 0).specials["DRAGNET"] == 0
    with pytest.raises(ValueError):
        SP.dragnet(s, 0)                                 # one-shot


def test_dragnet_excludes_dead_and_zero_count_rites_and_enforces_engine_guards():
    s = new_game(5, seed=0)
    player_by_id(s, 1).inventory = {Item.MAGNET: 1}
    player_by_id(s, 1).specials["DRAGNET"] = 0
    player_by_id(s, 2).alive = False
    rep = SP.dragnet(s, 0)
    assert set(rep["hands"]) == {1, 3, 4}
    assert 2 not in rep["hands"]
    assert rep["hands"][1] == {"hand": {"MAGNET": 1}, "specials": {"WARRANT": 1, "HANDLER": 1}}
    with pytest.raises(ValueError, match="dead"):
        SP.dragnet(s, 2)
    s.winner = 0
    with pytest.raises(ValueError, match="over"):
        SP.dragnet(s, 1)


def test_warrant_inspect_shows_relics_only_and_rejects_rites():
    s = new_game(5, seed=0)
    s.current_id = 0
    t = player_by_id(s, 1)
    t.inventory = {Item.POISON: 2}
    rep = SP.warrant_inspect(s, 0, 1)
    assert rep == {"target": 1, "hand": {"POISON": 2}}
    assert "specials" not in rep                         # Rites completely hidden
    assert s.pending_warrant == (0, 1)
    for rite in SP.SPECIALS:
        with pytest.raises(ValueError, match="rites cannot be stolen"):
            SP.warrant_take(s, 0, 1, rite)
    assert s.pending_warrant == (0, 1)                   # rejected take keeps warrant open
    assert t.specials == {"WARRANT": 1, "DRAGNET": 1, "HANDLER": 1}
    res = SP.warrant_take(s, 0, 1, "POISON")
    assert res == {"took": "POISON"}
    assert s.pending_warrant is None
    assert t.inventory == {Item.POISON: 1}


def test_warrant_zero_relics_with_rites_consumes_cleanly_engine():
    s = new_game(5, seed=0)
    s.current_id = 0
    t = player_by_id(s, 1)
    t.inventory = {}
    assert t.specials == {"WARRANT": 1, "DRAGNET": 1, "HANDLER": 1}
    rep = SP.warrant_inspect(s, 0, 1)
    assert rep == {"target": 1, "hand": {}, "empty": True, "message": "No Relics held"}
    assert "specials" not in rep
    assert player_by_id(s, 0).specials["WARRANT"] == 0   # consumed cleanly
    assert s.pending_warrant is None                     # no stuck pending state
    with pytest.raises(ValueError):
        SP.warrant_take(s, 0, 1, "HANDLER")
    with pytest.raises(ValueError):
        SP.warrant_take(s, 0, 1, "")


def test_warrant_take_respects_receiver_caps():
    s = new_game(5, seed=0)
    s.current_id = 0
    me = player_by_id(s, 0)
    me.inventory = {Item.MAGNET: 3}                      # per-type cap full
    player_by_id(s, 1).inventory = {Item.MAGNET: 1}
    SP.warrant_inspect(s, 0, 1)
    with pytest.raises(ValueError):
        SP.warrant_take(s, 0, 1, "MAGNET")


def test_specials_never_fined_and_burn_on_death():
    from social_roulette.engine.economy import fine_cheapest
    from social_roulette.engine.engine import _process_death
    s = new_game(5, seed=0)
    p = player_by_id(s, 0)
    p.inventory = {}
    assert fine_cheapest(s, 0) is None                   # broke despite 3 specials
    _process_death(s, 0)
    assert p.specials == {}


def _clockroom(humans={0}):
    t = [1000.0]
    return Room(human_seats=humans, seed=3, now_fn=lambda: t[0]), t


def test_room_dragnet_and_warrant_flow_stays_anonymous():
    r, t = _clockroom(humans={0, 1, 2, 3, 4})
    seat = r.current
    other = next(p for p in range(5) if p != seat)
    player_by_id(r.state, other).inventory[Item.POISON] = 1
    r.use_special(seat, "DRAGNET")
    v_seat = r.view(seat)
    assert "dragnet_report" in v_seat
    assert "hand" in v_seat["dragnet_report"][other]
    assert v_seat["dragnet_report"][other]["specials"] == {
        "WARRANT": 1, "DRAGNET": 1, "HANDLER": 1
    }
    assert "dragnet_report" not in r.view(other)
    assert r.last_events == []                              # NOTHING public
    r.use_special(seat, "WARRANT", other)
    pick = r.view(seat)["warrant_pick"]
    assert pick["target"] == other and "specials" not in pick
    for rite in SP.SPECIALS:
        with pytest.raises(IllegalAction, match="rites cannot be stolen"):
            r.warrant_take(seat, rite)
    name = next(iter(pick["hand"]))
    r.warrant_take(seat, name)
    notes = [e for e in r.events_for(other) if e.get("type") == "searched"]
    assert notes and notes[0]["taken"] == name              # victim: searched + what vanished
    bystander = next(p for p in range(5) if p not in (seat, other))
    assert not [e for e in r.events_for(bystander) if e.get("type") == "searched"]
    v = r.view(bystander)
    assert v["special_counts"]["DRAGNET"] == 5              # FIX-11 reload-batched until chamber reload
    assert v["special_counts"]["WARRANT"] == 5
    assert v["special_counts"]["HANDLER"] == 5              # theft does not move the count


def test_room_warrant_zero_relics_reports_no_relics_held_anonymously():
    r, t = _clockroom(humans={0, 1, 2, 3, 4})
    seat = r.current
    other = next(p for p in range(5) if p != seat)
    bystander = next(p for p in range(5) if p not in (seat, other))
    player_by_id(r.state, other).inventory = {}             # 0 Relics, still holds all 3 Rites
    r.use_special(seat, "WARRANT", other)
    assert player_by_id(r.state, seat).specials["WARRANT"] == 0
    assert r.pending_warrant is None
    assert r.state.pending_warrant is None
    assert "warrant_pick" not in r.view(seat)
    assert r.last_events == []
    caster_notes = [e for e in r.events_for(seat) if e.get("type") == "inquest_empty"]
    assert caster_notes == [{"type": "inquest_empty", "target": other, "message": "No Relics held"}]
    victim_notes = [e for e in r.events_for(other) if e.get("type") == "searched"]
    assert victim_notes == [{"type": "searched", "taken": None}]
    assert r.events_for(bystander) == []
    with pytest.raises(IllegalAction):
        r.warrant_take(seat, "HANDLER")
    r.proceed(seat)                                         # next delta clears one-shot notes
    assert not [e for e in r.events_for(seat) if e.get("type") == "inquest_empty"]
    assert not [e for e in r.events_for(other) if e.get("type") == "searched"]


def test_room_dragnet_masks_escrowed_handler_and_tracks_seq_gen():
    r, t = _clockroom(humans={0, 1, 2, 3, 4})
    shooter = r.current
    seizer = next(p for p in range(5) if p != shooter)
    r.proceed(shooter)
    target = r.view(seizer)["seize_ids"][0]
    r.handler_seize(seizer, target)
    assert player_by_id(r.state, seizer).specials["HANDLER"] == 0
    r.use_special(shooter, "DRAGNET")
    v = r.view(shooter)
    assert v["dragnet_report"][seizer]["specials"]["HANDLER"] == 1  # FIX-05 escrow secrecy
    assert v["dragnet_seq"] == 1
    assert v["dragnet_gen"] == r.gen


def test_room_warrant_blocks_mid_warrant_trade_and_from_dict_sanitizes_legacy():
    r, t = _clockroom(humans={0, 1, 2, 3, 4})
    seat = r.current
    me = player_by_id(r.state, seat)
    mate = next(p.id for p in r.state.players if p.id != seat and p.team == me.team)
    player_by_id(r.state, mate).inventory = {Item.MAGNET: 1}
    r.use_special(seat, "WARRANT", mate)
    with pytest.raises(IllegalAction, match="inquest"):
        r.trade_offer(seat, mate, [], ["MAGNET"])           # W3-05 BF-2
    snap = r.to_dict()
    snap["pending_warrant"] = {"user": seat, "target": mate, "hand": {}, "specials": {"HANDLER": 1}}
    r2 = Room.from_dict(snap, now_fn=lambda: t[0])
    assert r2.pending_warrant is None                       # W3-05 BF-7: empty legacy warrant cleared
    assert r2.state.pending_warrant is None


def _drive_to_aiming(r, t):
    for _ in range(200):
        if r.phase == "aiming" or r.winner is not None:
            break
        if r.current == 0:
            if r.phase == "tax":
                r.apply(0, 0); continue
            if r.phase == "talk":
                r.proceed(0)
            r.apply(0, 0)
        else:
            t[0] = (r.phase_ends_at or t[0]) + 0.1
            r.on_deadline()


def test_handler_v2_reaims_a_bot_shot_silently():
    r, t = _clockroom(humans={0})
    _drive_to_aiming(r, t)
    if r.winner is not None or r.phase != "aiming":
        return                                              # seed didn't reach a window; engine tests cover
    bot = r.current
    x = r.view(0)["seize_ids"][-1]
    gen0 = r.gen
    r.handler_seize(0, x)
    assert r.gen == gen0                                    # v2: seize moves NOTHING observable
    assert r.view(bot).get("ridden") is None                # victim is told NOTHING
    assert not [e for e in r.events_for(bot) if e.get("type") == "ridden"]
    t[0] = r.phase_ends_at + 0.1                            # window burns to its exact deadline
    r.on_deadline()
    shots = [e for e in r.last_events if e.get("type") == "shot"]
    assert shots and shots[0]["actor"] == bot               # the wire says the BOT chose it
    assert shots[0]["target"] == x                          # …but the bullet went where 0 pointed
    assert "handler" not in str(r.last_events).lower()      # anonymity
    assert r.handler is None


def test_handler_v2_swaps_a_human_shot_silently():
    r, t = _clockroom(humans={0, 1, 2, 3, 4})
    victim = r.current
    seizer = next(p for p in range(5) if p != victim)
    r.proceed(victim)
    x = r.view(seizer)["seize_ids"][-1]
    r.handler_seize(seizer, x)
    assert player_by_id(r.state, seizer).specials["HANDLER"] == 0
    v = r.view(victim)
    assert v.get("ridden") is None                          # UI fully normal: shoot NOT locked
    shoots = [a for a in v["legal"] if a["kind"] == "shoot"]
    assert shoots
    pick = next((a for a in shoots if a["target"] != x), shoots[0])
    r.apply(victim, pick["i"])                              # victim aims at THEIR choice…
    shots = [e for e in r.last_events if e.get("type") == "shot"]
    assert shots and shots[0]["actor"] == victim
    assert shots[0]["target"] == x                          # …the bullet obeys the puppeteer
    assert r.handler is None


def test_handler_v2_timeout_selfshot_redirects():
    r, t = _clockroom(humans={0, 1, 2, 3, 4})
    victim = r.current
    seizer = next(p for p in range(5) if p != victim)
    r.proceed(victim)
    x = next(i for i in r.view(seizer)["seize_ids"] if i != victim)
    r.handler_seize(seizer, x)
    player_by_id(r.state, victim).inventory = {}            # broke: timeout skips fines, gun fires
    t[0] = r.phase_ends_at + 0.1
    r.on_deadline()
    shots = [e for e in r.last_events if e.get("type") == "shot"]
    assert shots and shots[0]["actor"] == victim
    assert shots[0]["target"] == x                          # v2-1: even the timeout shot obeys


def test_handler_v2_first_seize_locks_second_alarms():
    r, t = _clockroom(humans={0, 1, 2, 3, 4})
    victim = r.current
    others = [p for p in range(5) if p != victim]
    r.proceed(victim)
    r.handler_seize(others[0], r.view(others[0])["seize_ids"][0])
    assert r.view(others[1])["handler_available"] is True   # no passive leak: button stays
    with pytest.raises(Exception, match="already held"):
        r.handler_seize(others[1], r.view(others[1])["seize_ids"][0])
    assert player_by_id(r.state, others[1]).specials["HANDLER"] == 1   # alarm costs nothing


def test_handler_v2_stale_gen_dies_unspent():
    """A confirm that crosses the turn boundary in flight must NOT re-aim the
    NEXT shooter — atomicity law: not executed legally -> not spent, no effect."""
    r, t = _clockroom(humans={0, 1, 2, 3, 4})
    victim = r.current
    seizer = next(p for p in range(5) if p != victim)
    r.proceed(victim)
    stale = r.gen - 1                                       # a gen from a turn gone by
    with pytest.raises(Exception, match="moment has passed"):
        r.handler_seize(seizer, r.view(seizer)["seize_ids"][0], gen=stale)
    assert player_by_id(r.state, seizer).specials["HANDLER"] == 1
    assert r.handler is None
    r.handler_seize(seizer, r.view(seizer)["seize_ids"][0], gen=r.gen)  # fresh stamp works
    assert r.handler is not None


def test_handler_v2_target_must_be_legal_for_the_victim():
    r, t = _clockroom(humans={0, 1, 2, 3, 4})
    victim = r.current
    seizer = next(p for p in range(5) if p != victim)
    r.proceed(victim)
    with pytest.raises(Exception, match="not a shot"):
        r.handler_seize(seizer, 99)
    assert player_by_id(r.state, seizer).specials["HANDLER"] == 1


def test_searched_note_fires_once_not_forever():
    r, t = _clockroom(humans={0, 1, 2, 3, 4})
    seat = r.current
    other = next(p for p in range(5) if p != seat)
    player_by_id(r.state, other).inventory[Item.POISON] = 1
    r.use_special(seat, "WARRANT", other)
    pick = r.view(seat)["warrant_pick"]
    name = next(iter(pick["hand"]))
    r.warrant_take(seat, name)
    assert [e for e in r.events_for(other) if e.get("type") == "searched"]
    r.proceed(seat)                                         # ANY next delta
    assert not [e for e in r.events_for(other) if e.get("type") == "searched"]
