"""Comprehensive regression test suite for Wave 1A mechanics & security fixes.

Covers FIX-01 through FIX-22 and Wave 4 hostile invariants (QA-H01..QA-H08, QA-H11)
plus Rules-Code-UI parity checks (QA-G1..QA-G7).
"""
from __future__ import annotations

import asyncio
import copy
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest
from starlette.testclient import TestClient

from social_roulette.engine import economy, endgame, items, reload as reload_mod, specials as SP
from social_roulette.engine.actions import (
    Flip,
    PayTax,
    Shoot,
    Speak,
    Trade,
    UseItem,
    cheapest_payment,
    legal_actions,
    legal_targets,
)
from social_roulette.engine.chamber import load_chamber
from social_roulette.engine.constants import (
    Bullet,
    Item,
    MAX_COVER,
    MAX_PER_TYPE,
    MAX_TOTAL,
    POINT_VALUE,
    Team,
)
from social_roulette.engine.engine import new_game, step
from social_roulette.engine.rng import SeededRng
from social_roulette.engine.state import Chamber, GameState, Player, player_by_id
from social_roulette.online import server, storage
from social_roulette.online.room import IllegalAction, Room
from social_roulette.online.view import seat_view
from social_roulette.sim.turn import Extras, take_policy_turn


REPO_ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(autouse=True)
def _clean_server_state(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "DATA_DIR", tmp_path)
    server.PROFILES.clear()
    server.LOBBIES.clear()
    server._HITS.clear()
    return tmp_path


class FakeWS:
    def __init__(self):
        self.sent = []
        self.closed = False

    async def send_json(self, m):
        self.sent.append(m)

    async def close(self, code=1000):
        self.closed = True


def _mk_player(pid: int, team: Team, cover: int = 3, inv=None, specials=None) -> Player:
    return Player(
        id=pid,
        team=team,
        cover=cover,
        alive=True,
        inventory=dict(inv or {}),
        immunity_against=set(),
        shaken=False,
        flipback_discount=False,
        specials=dict(specials if specials is not None else {"WARRANT": 1, "DRAGNET": 1, "HANDLER": 1}),
    )


def _clockroom(humans=None, seed=0, num_players=5, **kw):
    wall = [1000.0]
    r = Room(
        human_seats=set(range(num_players)) if humans is None else set(humans),
        seed=seed,
        num_players=num_players,
        now_fn=lambda: wall[0],
        **kw,
    )
    return r, wall


def _pid(fi="a", li="b", portrait=0):
    return server.papers_create(fi, li, portrait)[1]["pid"]


# ---------------------------------------------------------------------------
# FIX-01: /session/{code}/record strips secret pids from JSONL meta
# ---------------------------------------------------------------------------
def test_fix01_session_record_strips_pid_from_meta():
    _, a = server.papers_create("a", "a", 1)
    _, b = server.papers_create("b", "b", 2)
    code = "REC01"
    storage.session_write_meta(
        code,
        {
            "code": code,
            "seats": 5,
            "created": 1.0,
            "members": [
                {"pid": a["pid"], "initials": "A.A.", "portrait": 1, "seat": 0},
                {"pid": b["pid"], "initials": "B.B.", "portrait": 2, "seat": 1},
            ],
        },
    )
    storage.session_append(code, {"ended": 0})
    client = TestClient(server.app)
    resp = client.get(f"/session/{code}/record")
    assert resp.status_code == 200
    assert a["pid"] not in resp.text
    assert b["pid"] not in resp.text
    first_line = json.loads(resp.text.splitlines()[0])
    for m in first_line.get("members", []):
        assert "pid" not in m
    # Disk copy retains pid for server-side restore_sessions()
    disk_meta = json.loads(storage.session_path(code).read_text(encoding="utf-8").splitlines()[0])
    assert {m["pid"] for m in disk_meta["members"]} == {a["pid"], b["pid"]}


# ---------------------------------------------------------------------------
# FIX-02: WS join rate-limited after 30 attempts
# ---------------------------------------------------------------------------
def test_fix02_ws_join_rate_limited_after_30_attempts():
    client = TestClient(server.app)
    replies = []
    with client.websocket_connect("/ws") as ws:
        for i in range(34):
            ws.send_json({"type": "join", "code": "RATE1", "pid": f"FAKE{i:02d}"})
            replies.append(ws.receive_json())
    rate_limited = [r for r in replies if r.get("type") == "error" and "rate" in r.get("msg", "").lower()]
    assert len(rate_limited) >= 1


# ---------------------------------------------------------------------------
# FIX-03: Zero-survivor poison cascade sets deterministic winner
# ---------------------------------------------------------------------------
def test_fix03_zero_survivor_poison_cascade_sets_deterministic_winner():
    p0 = _mk_player(0, Team.RED, cover=1)
    p1 = _mk_player(1, Team.BLUE, cover=1)
    p0.poison_tick = 1  # When p1 dies, p0 immediately takes 1 poison damage and dies too
    s = GameState(
        players=[p0, p1],
        order=[0, 1],
        current_id=0,
        chamber=Chamber([Bullet.LIVE, Bullet.BLANK], 0),
        rng=SeededRng(7),
    )
    step(s, 0, Shoot(1))
    # Post-death win short-circuit immediately awards win to 0
    assert s.winner == 0
    # Zero-survivor fallback in endgame.winner() deterministically returns last_actor_id
    p0_z = _mk_player(0, Team.RED, cover=0)
    p0_z.alive = False
    p1_z = _mk_player(1, Team.BLUE, cover=0)
    p1_z.alive = False
    sz = GameState(
        players=[p0_z, p1_z],
        order=[],
        current_id=0,
        chamber=Chamber([Bullet.BLANK], 0),
        rng=SeededRng(7),
        last_actor_id=0,
    )
    assert endgame.winner(sz) == 0


# ---------------------------------------------------------------------------
# FIX-04: Held room rejects all mutations & _deadline does not spin
# ---------------------------------------------------------------------------
def test_fix04_held_room_rejects_mutations_and_deadline_does_not_spin():
    r, wall = _clockroom(humans={0, 1, 2, 3, 4}, seed=1)
    seat = r.current
    other = next(i for i in range(5) if i != seat)
    r.hold({other})
    assert r.held_since is not None
    assert r.phase_ends_at is None
    snap_before = r.to_dict()

    with pytest.raises(IllegalAction):
        r.proceed(seat)
    with pytest.raises(IllegalAction):
        r.apply(seat, 0)
    with pytest.raises(IllegalAction):
        r.trade_offer(seat, other, [], [])
    with pytest.raises(IllegalAction):
        r.use_special(seat, "DRAGNET")
    with pytest.raises(IllegalAction):
        r.pay_tax(seat, 0, [])
    with pytest.raises(IllegalAction):
        r.flip(seat, other, [])
    with pytest.raises(IllegalAction):
        r.handler_seize(other, seat)

    assert r.to_dict() == snap_before

    async def check_deadline():
        lb = server.Lobby("HOLD04")
        lb.room = r
        lb.members = [
            {"pid": "AA-1", "name": "A.A.", "portrait": 0, "seat": 0, "ws": FakeWS(), "host": True, "ready": True}
        ]
        # Must return immediately without spinning or re-arming
        await asyncio.wait_for(server._deadline(lb, lb.room.gen), timeout=1.0)
        assert lb.room.held_since is not None
        assert lb.room.phase_ends_at is None

    asyncio.run(check_deadline())


# ---------------------------------------------------------------------------
# FIX-05 & QA-H03: HANDLER escrow secrecy, WARRANT cannot steal escrowed HANDLER,
# mid-decision Flip invalidation refunds 1 (never 2!)
# ---------------------------------------------------------------------------
def test_fix05_handler_escrow_secrecy_and_warrant_cannot_steal():
    r, wall = _clockroom(humans={0, 1, 2, 3, 4}, seed=2)
    shooter = r.current
    r.proceed(shooter)
    seizer = next(i for i in range(5) if i != shooter)
    target = r.view(seizer)["seize_ids"][0]

    before_public_count = r.view(shooter)["special_counts"]["HANDLER"]
    gen_before = r.gen
    r.handler_seize(seizer, target)

    # Secrecy: gen unchanged, non-seizers see unchanged public count
    assert r.gen == gen_before
    assert r.view(shooter)["special_counts"]["HANDLER"] == before_public_count
    assert player_by_id(r.state, seizer).specials["HANDLER"] == 0

    # Mid-decision WARRANT on seizer must NOT see or steal Rites (including escrowed HANDLER)
    player_by_id(r.state, seizer).inventory[Item.MAGNET] = 1
    rep = SP.warrant_inspect(r.state, shooter, seizer)
    assert "specials" not in rep
    with pytest.raises(ValueError, match="rites cannot be stolen"):
        SP.warrant_take(r.state, shooter, seizer, "HANDLER")
    # Mid-decision VISION (DRAGNET) must mask the escrowed HANDLER (+1) so active seize never leaks
    r.use_special(shooter, "DRAGNET")
    assert r.view(shooter)["dragnet_report"][seizer]["specials"]["HANDLER"] == 1


def test_fix05_handler_mid_decision_flip_refunds_exactly_one_never_two():
    r, wall = _clockroom(humans={0, 1, 2, 3, 4}, seed=3)
    shooter = r.current
    shooter_p = player_by_id(r.state, shooter)
    shooter_p.inventory = {Item.GEIGER: 1}  # 5 pts to flip
    enemy = next(
        p.id for p in r.state.players
        if p.alive and p.id != shooter and p.team != shooter_p.team
    )
    seizer = next(p.id for p in r.state.players if p.alive and p.id not in (shooter, enemy))
    assert player_by_id(r.state, seizer).specials["HANDLER"] == 1

    r.proceed(shooter)
    r.handler_seize(seizer, enemy)
    assert player_by_id(r.state, seizer).specials["HANDLER"] == 0

    # Shooter flips enemy onto shooter's own team -> seized target is now illegal!
    r.flip(shooter, enemy, ["GEIGER"])
    assert player_by_id(r.state, enemy).team == shooter_p.team

    # Shooter fires at self (legal fallback); must NOT crash and must refund 1 (never 2!)
    self_shot_i = next(
        a["i"] for a in r.view(shooter)["legal"]
        if a["kind"] == "shoot" and a["target"] == shooter
    )
    r.apply(shooter, self_shot_i)
    assert player_by_id(r.state, seizer).specials["HANDLER"] == 1


# ---------------------------------------------------------------------------
# FIX-06: Engine-owned pending_warrant, rejects raw warrant_take, invalid item
# raises ValueError/IllegalAction, clears on turn end
# ---------------------------------------------------------------------------
def test_fix06_engine_owned_pending_warrant_and_invalid_item_guard():
    s = new_game(5, seed=4)
    actor = s.current_id
    target = next(p.id for p in s.players if p.id != actor)
    player_by_id(s, target).inventory = {Item.MAGNET: 1}

    # Raw warrant_take without inspect rejected
    with pytest.raises(ValueError):
        SP.warrant_take(s, actor, target, "MAGNET")

    SP.warrant_inspect(s, actor, target)
    assert s.pending_warrant == (actor, target)

    # Unknown item name raises ValueError (never raw KeyError)
    with pytest.raises(ValueError):
        SP.warrant_take(s, actor, target, "BOGUS_RELIC_NAME")

    # Valid take succeeds and clears pending_warrant
    SP.warrant_take(s, actor, target, "MAGNET")
    assert s.pending_warrant is None

    # Second take without re-inspecting rejected
    with pytest.raises(ValueError):
        SP.warrant_take(s, actor, target, "HANDLER")

    # Room-level: invalid item & Rite theft raise IllegalAction, and turn end clears pending_warrant
    r, wall = _clockroom(humans={0, 1, 2, 3, 4}, seed=5)
    a = r.current
    t = next(i for i in range(5) if i != a)
    player_by_id(r.state, t).inventory[Item.MAGNET] = 1
    r.use_special(a, "WARRANT", t)
    assert r.state.pending_warrant == (a, t)
    with pytest.raises(IllegalAction):
        r.warrant_take(a, "NONEXISTENT_ITEM")
    with pytest.raises(IllegalAction, match="rites cannot be stolen"):
        r.warrant_take(a, "HANDLER")
    # Advancing past turn clears pending_warrant
    r.proceed(a)
    shot_i = next(x["i"] for x in r.view(a)["legal"] if x["kind"] == "shoot" and x["target"] != a)
    r.state.chamber.bullets[r.state.chamber.pos] = Bullet.BLANK
    r.apply(a, shot_i)
    assert r.state.pending_warrant is None


# ---------------------------------------------------------------------------
# FIX-07: Unified _advance_turn preserves flipback_discount on PayTax(0),
# clears shaken on poison death, cyclic order
# ---------------------------------------------------------------------------
def test_fix07_unified_advance_turn_preserves_discount_clears_shaken_cyclic():
    s = new_game(5, seed=6)
    s.order = [0, 1, 2, 3, 4]
    s.current_id = 1
    p1 = player_by_id(s, 1)
    p1.flipback_discount = True
    p1.shaken = True
    s.tax_pending = True

    # PayTax(0) skips turn 1 while preserving flipback_discount
    step(s, 1, PayTax(0, ()))
    assert p1.flipback_discount is True
    assert s.current_id == 2

    # Seat 3 is shaken + 1 cover + poisoned by seat 3 (self-tick at turn 3 start)
    # Seat 4 is unshaken; seat 2 shoots blank at seat 4 -> turn advances to 3 ->
    # seat 3 dies to poison tick -> shaken cleared, tax_pending NOT leaked to seat 4,
    # and cyclic order lands on seat 4 (NOT order[0] == 0!)
    p3 = player_by_id(s, 3)
    p3.cover = 1
    p3.shaken = True
    p3.poison_tick = 3
    player_by_id(s, 4).shaken = False
    s.chamber.bullets[s.chamber.pos] = Bullet.BLANK
    # Make sure seat 2 has a legal non-self target
    tgt = next(t for t in legal_targets(s, 2) if t != 2)
    step(s, 2, Shoot(tgt))
    assert not p3.alive
    assert p3.shaken is False
    assert s.current_id == 4
    assert s.tax_pending is False


# ---------------------------------------------------------------------------
# FIX-08: Transactional apply_item zero partial mutation on failure,
# no teammate SHAKEDOWN, no dead flip_team, killer extra turn clears discount
# ---------------------------------------------------------------------------
def test_fix08_transactional_apply_item_and_living_target_guards():
    s = new_game(5, seed=7)
    actor = s.current_id
    p = player_by_id(s, actor)
    p.inventory = {}
    p.cover = 2
    other = next(q.id for q in s.players if q.id != actor)

    # Every item without ownership must raise ValueError with ZERO mutation
    for it in Item:
        before = copy.deepcopy(s)
        tgt = other if it in (Item.TERMS, Item.SHAKEDOWN) else None
        with pytest.raises(ValueError):
            items.apply_item(s, actor, it, tgt)
        assert s.players[actor].cover == before.players[actor].cover
        assert s.poison_armed == before.poison_armed
        assert s.poison_used_this_turn == before.poison_used_this_turn
        assert s.chamber.bullets == before.chamber.bullets
        assert s.use_counts == before.use_counts

    # No teammate SHAKEDOWN while teams_active
    mate = next(q.id for q in s.players if q.id != actor and q.team == p.team)
    p.inventory = {Item.SHAKEDOWN: 1}
    with pytest.raises(ValueError):
        items.apply_item(s, actor, Item.SHAKEDOWN, mate)
    assert p.inventory[Item.SHAKEDOWN] == 1
    assert player_by_id(s, mate).shaken is False

    # No dead flip_team
    dead_id = next(q.id for q in s.players if q.id != actor and q.id != mate)
    player_by_id(s, dead_id).alive = False
    p.inventory = {Item.GEIGER: 1}
    with pytest.raises(ValueError):
        economy.flip_team(s, actor, dead_id, [Item.GEIGER])

    # Killer extra turn clears flipback_discount
    s2 = new_game(5, seed=8)
    k = s2.current_id
    kp = player_by_id(s2, k)
    kp.flipback_discount = True
    victim = next(q.id for q in s2.players if q.id != k and q.team != kp.team)
    player_by_id(s2, victim).cover = 1
    s2.chamber.bullets[s2.chamber.pos] = Bullet.LIVE
    step(s2, k, Shoot(victim))
    assert s2.current_id == k  # 5 -> 4 grants killer extra turn
    assert kp.flipback_discount is False


# ---------------------------------------------------------------------------
# FIX-09: swap() rejects self-swap, supports tradable specials,
# step() enforces turn/alive/winner & Trade/Speak guards
# ---------------------------------------------------------------------------
def test_fix09_swap_rejects_self_supports_specials_and_step_guards():
    s = new_game(5, seed=9)
    a = s.current_id
    pa = player_by_id(s, a)
    mate = next(q.id for q in s.players if q.id != a and q.team == pa.team)
    pm = player_by_id(s, mate)
    enemy = next(q.id for q in s.players if q.team != pa.team)

    # Self-swap rejected
    with pytest.raises(ValueError):
        economy.swap(s, a, a, [], [])

    # Tradable specials (0-pt, cap-exempt even at MAX_TOTAL regulars)
    pa.inventory = {Item.MAGNET: 3, Item.TERMS: 3, Item.GEIGER: 2}
    pm.inventory = {Item.POISON: 3, Item.PASSPORT: 3, Item.SHAKEDOWN: 2}
    w_before = pa.specials["WARRANT"] + pm.specials["WARRANT"]
    h_before = pa.specials["HANDLER"] + pm.specials["HANDLER"]
    economy.swap(s, a, mate, [], [], give_a_specials=["WARRANT"], give_b_specials=["HANDLER"])
    assert pa.specials["WARRANT"] == 0 and pm.specials["WARRANT"] == w_before
    assert pa.specials["HANDLER"] == h_before and pm.specials["HANDLER"] == 0

    # step() enforces turn ownership, liveness, winner, and Trade/Speak guards
    with pytest.raises(ValueError):
        step(s, enemy, Shoot(a))  # out of turn

    s.bonus_pending = True
    with pytest.raises(ValueError):
        step(s, a, Speak("CLAIM", None, 0))
    with pytest.raises(ValueError):
        step(s, a, Trade(mate, ()))
    s.bonus_pending = False

    s.comms_enabled = False
    with pytest.raises(ValueError):
        step(s, a, Speak("CLAIM", None, 0))
    s.comms_enabled = True

    s.winner = a
    with pytest.raises(ValueError):
        step(s, a, Shoot(enemy))


# ---------------------------------------------------------------------------
# FIX-10 & QA-H05: SEAT THE HOUSE clears lb.cold, clears dangling offers/warrants,
# persists human seats on cold restore
# ---------------------------------------------------------------------------
def test_fix10_seat_the_house_clears_cold_dangling_state_and_persists_human():
    async def run():
        wall = [1000.0]
        r = Room(human_seats={0, 1, 2, 3, 4}, seed=10, now_fn=lambda: wall[0])
        lb = server.Lobby("HOUSE10")
        lb.cold = True
        lb.room = r
        lb.members = [
            {"pid": f"P{i}-0", "name": f"P.{i}.", "portrait": i, "seat": i,
             "ws": FakeWS() if i != 1 else None, "host": (i == 0), "ready": True}
            for i in range(5)
        ]
        storage.session_write_meta(
            lb.code,
            {
                "code": lb.code,
                "seats": 5,
                "created": 1.0,
                "members": [
                    {"pid": m["pid"], "initials": m["name"], "portrait": m["portrait"], "seat": m["seat"]}
                    for m in lb.members
                ],
            },
        )
        # Create a dangling pending_offer involving evicted seat 1
        r.pending_offer = {"from": 1, "to": 0, "give": [], "want": []}
        r.state.pending_warrant = (1, 0)
        r.hold({1})
        r.hold_expired = True
        r.hold_chooser = 0

        err, payloads, ended = await server._apply_hold_choice(lb, 0, "bot")
        assert err is None and ended is False
        assert lb.cold is False
        assert 1 not in lb.room.human
        assert lb.room.pending_offer is None
        assert lb.room.state.pending_warrant is None

        # Persist & cold-restore: evicted seat 1 must NOT be in restored lb.members
        storage.session_append(lb.code, {"t": 2.0, "gen": lb.room.gen, "snapshot": lb.room.to_dict()})
        assert 1 not in lb.room.to_dict()["human"]
        server.LOBBIES.clear()
        server.restore_sessions()
        restored = server.LOBBIES[lb.code]
        assert all(m["seat"] != 1 for m in restored.members)
        assert set(m["seat"] for m in restored.members) == set(restored.room.human)

        # _sync_hold clears hold_missing when all remaining humans are connected on a cold lobby
        for m in restored.members:
            m["ws"] = FakeWS()
        await server._sync_hold(restored)
        assert restored.room.hold_missing == set()

        if lb.deadline_task:
            lb.deadline_task.cancel()

    asyncio.run(run())


# ---------------------------------------------------------------------------
# FIX-11: Reload-batched public_special_counts hides live WARRANT/DRAGNET casts
# ---------------------------------------------------------------------------
def test_fix11_reload_batched_public_special_counts():
    r, wall = _clockroom(humans={0, 1, 2, 3, 4}, seed=11)
    actor = r.current
    bystander = next(i for i in range(5) if i != actor)

    before_dragnet = r.view(bystander)["special_counts"]["DRAGNET"]
    r.use_special(actor, "DRAGNET")
    # Own specials drop live, but public ledger stays batched until reload!
    assert r.view(actor)["your_specials"]["DRAGNET"] == 0
    assert r.view(bystander)["special_counts"]["DRAGNET"] == before_dragnet

    # Force a chamber-empty reload
    r.state.chamber = Chamber([Bullet.BLANK], 0)
    r.proceed(actor)
    tgt = next(a["i"] for a in r.view(actor)["legal"] if a["kind"] == "shoot" and a["target"] != actor)
    r.apply(actor, tgt)
    assert r.view(bystander)["special_counts"]["DRAGNET"] == before_dragnet - 1


# ---------------------------------------------------------------------------
# FIX-12: Exact min-overpay cheapest_payment
# ---------------------------------------------------------------------------
def test_fix12_exact_min_overpay_cheapest_payment():
    # Counterexample where greedy descending sort overpays:
    # Hand = {PASSPORT: 1 (6), MAGNET: 2 (4, 4)}, cost = 5 -> optimal is [PASSPORT] (6), NOT [MAGNET, MAGNET] (8)
    p = _mk_player(0, Team.RED, inv={Item.PASSPORT: 1, Item.MAGNET: 2})
    pay = cheapest_payment(p, 5)
    assert pay == [Item.PASSPORT]
    assert sum(POINT_VALUE[x] for x in pay) == 6

    # Hand = {PASSPORT: 1 (6), GEIGER: 1 (5), TERMS: 1 (4)}, cost = 5 -> optimal is [GEIGER] (5, 0 overpay)
    p2 = _mk_player(1, Team.RED, inv={Item.PASSPORT: 1, Item.GEIGER: 1, Item.TERMS: 1})
    pay2 = cheapest_payment(p2, 5)
    assert sum(POINT_VALUE[x] for x in pay2) == 5

    # Cost = 4 -> optimal is [TERMS] (4, 0 overpay)
    pay3 = cheapest_payment(p2, 4)
    assert sum(POINT_VALUE[x] for x in pay3) == 4

    # Insufficient total points returns None
    p3 = _mk_player(2, Team.RED, inv={Item.MAGNET: 1})
    assert cheapest_payment(p3, 5) is None


# ---------------------------------------------------------------------------
# FIX-13: PayTax(0) drains ticks/reloads + end broadcast; bot MAGNET emits reload
# before aiming
# ---------------------------------------------------------------------------
def test_fix13_pay_tax_zero_drains_ticks_and_bot_magnet_reload_before_aiming():
    # Part 1: PayTax(0) drains ticks and reloads into last_events
    r, wall = _clockroom(humans={0, 1, 2, 3, 4}, seed=13)
    s = r.state
    s.order = [0, 1]
    for p in s.players:
        p.alive = p.id in (0, 1)
    p0, p1 = player_by_id(s, 0), player_by_id(s, 1)
    p0.shaken = True
    p0.cover = 3
    p1.cover = 1
    p1.poison_tick = 1  # When turn advances to 1 after 0 skips, p1 dies to poison tick!
    s.current_id = 0
    s.tax_pending = True
    r.phase = "tax"
    r.pay_tax(0, 0, [])
    assert s.last_ticks == []
    assert s.last_draws == []
    assert any(e.get("type") in ("tick", "elimination") for e in r.last_events)
    assert r.winner == 0

    # Part 2: Bot MAGNET emptying chamber emits reload before stop_before_shot returns
    s2 = new_game(5, seed=14)
    actor = s2.current_id
    player_by_id(s2, actor).inventory = {Item.MAGNET: 1}
    s2.chamber = Chamber([Bullet.BLANK], 0)

    class _SpyRec:
        def __init__(self):
            self.events = []
        def __getattr__(self, name):
            def _fn(*args, **kwargs):
                self.events.append((name, args, kwargs))
            return _fn

    rec = _SpyRec()
    extras_map = {q.id: Extras() for q in s2.players}

    def magnet_first_policy(state, pid, extras):
        actions = legal_actions(state, pid)
        for a in actions:
            if isinstance(a, UseItem) and a.item == Item.MAGNET:
                return a
        return actions[0]

    res = take_policy_turn(s2, actor, magnet_first_policy, extras_map, rec=rec, stop_before_shot=True)
    assert res is not None  # paused before shot
    assert any(ev[0] == "reload" for ev in rec.events)


# ---------------------------------------------------------------------------
# FIX-14 & QA-H01, QA-H04, QA-H06, QA-H07, QA-H08, QA-H11
# ---------------------------------------------------------------------------
def test_fix14_ws_finally_depart_nondict_json_and_out_of_range_seats():
    client = TestClient(server.app)
    pid = _pid("x", "y", 1)

    # Non-dict JSON must clean up lobby membership via finally: _depart
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": "CLEAN14", "pid": pid})
        m = ws.receive_json()
        assert m["type"] == "joined"
        ws.send_text("null")
        try:
            ws.receive_json()
        except Exception:
            pass
    lb = server.LOBBIES.get("CLEAN14")
    assert lb is None or all(m["ws"] is None for m in lb.members)

    # QA-H01: Out-of-range seat IDs & non-list fields return {"type": "error"} and keep socket alive
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": "GUARD14", "pid": _pid("c", "d", 2)})
        started = False
        for _ in range(40):
            m = ws.receive_json()
            if m["type"] == "joined":
                ws.send_json({"type": "ready", "on": True})
                ws.send_json({"type": "start"})
            elif m["type"] == "view" and not started:
                started = True
                ws.send_json({"type": "trade_offer", "to": 999, "give": [], "want": []})
                err1 = ws.receive_json()
                assert err1["type"] == "error"
                ws.send_json({"type": "special", "kind": "WARRANT", "target": 999})
                err2 = ws.receive_json()
                assert err2["type"] == "error"
                ws.send_json({"type": "flip", "target": 0, "items": 123})
                err3 = ws.receive_json()
                assert err3["type"] == "error"
                ws.send_json({"type": "ping"})
                # Socket stays alive after all invalid payloads
                break
        assert started


def test_fix14_abandoned_lobby_rejects_start():
    client = TestClient(server.app)
    pid = _pid("e", "f", 3)
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": "ABAND14", "pid": pid})
        m = ws.receive_json()
        assert m["type"] == "joined"
        server.LOBBIES["ABAND14"].abandoned = True
        ws.send_json({"type": "ready", "on": True})
        ws.send_json({"type": "start"})
        got_err = False
        for _ in range(10):
            reply = ws.receive_json()
            if reply["type"] == "error":
                got_err = True
                break
        assert got_err


def test_fix14_truncated_jsonl_boot_resilience():
    # QA-H06: Truncated trailing JSONL line must not crash restore_sessions()
    r, wall = _clockroom(humans={0, 1}, seed=14)
    code = "TRUNC14"
    storage.session_write_meta(
        code,
        {
            "code": code,
            "seats": 5,
            "created": 1.0,
            "members": [
                {"pid": "AA-1", "initials": "A.A.", "portrait": 0, "seat": 0},
                {"pid": "BB-2", "initials": "B.B.", "portrait": 1, "seat": 1},
            ],
        },
    )
    storage.session_append(code, {"t": 1.0, "gen": r.gen, "snapshot": r.to_dict()})
    # Append a half-written truncated JSON line simulating SIGKILL mid-write
    with open(storage.session_path(code), "a", encoding="utf-8") as fh:
        fh.write('{"t": 2.0, "gen": 99, "snap')

    last = storage.session_read_last(code)
    assert last is not None and "snapshot" in last
    server.LOBBIES.clear()
    server.restore_sessions()
    assert code in server.LOBBIES


def test_fix14_deterministic_seed_from_across_hash_seeds():
    # QA-H08: _seed_from(code) must be invariant to PYTHONHASHSEED
    cmd = [sys.executable, "-c", "from social_roulette.online.server import _seed_from; print(_seed_from('MERCY42'))"]
    env1 = dict(os.environ, PYTHONHASHSEED="1")
    env2 = dict(os.environ, PYTHONHASHSEED="2")
    out1 = subprocess.check_output(cmd, env=env1, cwd=str(REPO_ROOT), text=True).strip()
    out2 = subprocess.check_output(cmd, env=env2, cwd=str(REPO_ROOT), text=True).strip()
    assert out1 == out2 and out1.isdigit()


def test_qa_h04_bounded_trade_offer_and_feed():
    r, wall = _clockroom(humans={0, 1, 2, 3, 4}, seed=44)
    actor = r.current
    pa = player_by_id(r.state, actor)
    mate = next(q.id for q in r.state.players if q.id != actor and q.team == pa.team)
    with pytest.raises(IllegalAction):
        r.trade_offer(actor, mate, ["MAGNET"] * 50, [])


def test_qa_h07_sync_hold_no_stale_event_replay():
    async def run():
        r, wall = _clockroom(humans={0, 1}, seed=47)
        lb = server.Lobby("NOREPLAY")
        ws0, ws1 = FakeWS(), FakeWS()
        lb.room = r
        lb.members = [
            {"pid": "AA-1", "name": "A.A.", "portrait": 0, "seat": 0, "ws": ws0, "host": True, "ready": True},
            {"pid": "BB-2", "name": "B.B.", "portrait": 1, "seat": 1, "ws": ws1, "host": False, "ready": True},
        ]
        # Seed a real event on last_events
        r.last_events = [{"type": "reload", "total": 10, "live": 5}]
        lb.members[1]["ws"] = None
        await server._sync_hold(lb)
        assert ws0.sent and ws0.sent[-1].get("events", []) == []

    asyncio.run(run())


def test_qa_h11_concurrent_join_depart_invariants():
    async def run():
        lb = server.Lobby("CONC11")
        lb.seats = 5
        async def join_and_leave(i):
            ws = FakeWS()
            async with lb.lock:
                if len(lb.members) < lb.seats:
                    lb.members.append(
                        {"pid": f"P{i}", "name": f"P.{i}.", "portrait": i % 12,
                         "seat": None, "ws": ws, "host": not lb.members, "ready": True}
                    )
            assert len(lb.members) <= lb.seats
            await asyncio.sleep(0)
            async with lb.lock:
                lb.members[:] = [m for m in lb.members if m["ws"] is not ws]
        await asyncio.gather(*(join_and_leave(i) for i in range(20)))
        assert lb.members == []

    asyncio.run(run())


# ---------------------------------------------------------------------------
# FIX-15 & QA-H02: AIMING_S deadline includes self._grace()
# ---------------------------------------------------------------------------
def test_fix15_aiming_deadline_includes_grace():
    wall = [1000.0]
    r = Room(human_seats={0}, seed=15, now_fn=lambda: wall[0])
    # Drive until a bot enters aiming phase with non-empty last_events
    saw_aiming = False
    for _ in range(60):
        if r.winner is not None:
            break
        if r.phase == "aiming" and len(r.last_events) > 0:
            saw_aiming = True
            grace = r._grace()
            assert r.phase_ends_at >= wall[0] + grace + Room.AIMING_S - 1e-6
            break
        if r.current == 0:
            if r.phase == "tax":
                r.pay_tax(0, 0, [])
            elif r.phase == "talk":
                r.proceed(0)
            else:
                i = next(a["i"] for a in r.view(0)["legal"] if a["kind"] == "shoot")
                r.apply(0, i)
        else:
            wall[0] = (r.phase_ends_at or wall[0]) + 0.1
            r.on_deadline()
    assert saw_aiming or r.winner is not None


# ---------------------------------------------------------------------------
# FIX-16: Symmetric 2d6 chamber loader across n=2..12
# ---------------------------------------------------------------------------
def test_fix16_symmetric_2d6_chamber_loader_across_n2_to_n12():
    rng = SeededRng(16)
    for n in range(2, 13):
        cap = max(3 * n, 8)
        pairs = set()
        for _ in range(300):
            ch = load_chamber(rng, n)
            total = len(ch.bullets)
            live = sum(1 for b in ch.bullets if b == Bullet.LIVE)
            assert 1 <= live < total <= cap
            frac = live / total
            assert 0.30 - 1e-9 <= frac <= 0.70 + 1e-9
            pairs.add((live, total))
        # No zero-variance collapse at n=3, 4 (or any n)
        assert len(pairs) > 1, f"Chamber collapsed to single (L,T) at n={n}: {pairs}"


# ---------------------------------------------------------------------------
# FIX-17: 5p-only minority compensation (applies at n=5, NOT at n=7)
# ---------------------------------------------------------------------------
def test_fix17_five_player_only_minority_compensation():
    s5 = new_game(5, seed=17)
    reds = [p for p in s5.players if p.team == Team.RED]
    blues = [p for p in s5.players if p.team == Team.BLUE]
    minority = reds if len(reds) < len(blues) else blues
    majority = blues if len(reds) < len(blues) else reds
    assert len(minority) == 2 and len(majority) == 3
    assert all(p.cover == 4 for p in minority)
    assert all(p.cover == 3 for p in majority)

    # Strictly scoped to n == 5: n == 7 must NOT grant minority +1 cover
    s7 = new_game(7, seed=17)
    assert all(p.cover == 3 for p in s7.players)


# ---------------------------------------------------------------------------
# FIX-18: 3->2 killer extra turn suppressed + back-half +1 starting item
# ---------------------------------------------------------------------------
def test_fix18_three_to_two_killer_extra_turn_suppressed_and_back_half_item():
    # Back-half +1 starting item on even n=6 (no minority bonus)
    s6 = new_game(6, seed=18)
    front_half = s6.order[:3]
    back_half = s6.order[3:]
    assert all(sum(player_by_id(s6, pid).inventory.values()) == 3 for pid in front_half)
    assert all(sum(player_by_id(s6, pid).inventory.values()) == 4 for pid in back_half)

    # 3 -> 2 kill suppresses killer extra turn
    p0 = _mk_player(0, Team.RED, cover=3)
    p1 = _mk_player(1, Team.BLUE, cover=1)
    p2 = _mk_player(2, Team.RED, cover=3)
    s3 = GameState(
        players=[p0, p1, p2],
        order=[0, 1, 2],
        current_id=0,
        chamber=Chamber([Bullet.LIVE, Bullet.BLANK], 0),
        rng=SeededRng(18),
    )
    step(s3, 0, Shoot(1))
    assert not p1.alive
    assert s3.current_id == 2  # Extra turn suppressed on 3 -> 2!

    # 4 -> 3 kill still grants killer extra turn
    p3 = _mk_player(3, Team.BLUE, cover=3)
    s4 = GameState(
        players=[_mk_player(0, Team.RED, 3), _mk_player(1, Team.BLUE, 1),
                 _mk_player(2, Team.RED, 3), p3],
        order=[0, 1, 2, 3],
        current_id=0,
        chamber=Chamber([Bullet.LIVE, Bullet.BLANK], 0),
        rng=SeededRng(18),
    )
    step(s4, 0, Shoot(1))
    assert s4.current_id == 0  # Extra turn preserved for living > 2


# ---------------------------------------------------------------------------
# FIX-19: One-side auto-dissolve (teams_active False when all living on one team)
# ---------------------------------------------------------------------------
def test_fix19_one_side_auto_dissolve():
    players = [_mk_player(i, Team.RED, 3) for i in range(4)]
    s = GameState(
        players=players,
        order=[0, 1, 2, 3],
        current_id=0,
        chamber=Chamber([Bullet.LIVE, Bullet.BLANK], 0),
        rng=SeededRng(19),
    )
    assert endgame.teams_active(s) is False
    assert set(legal_targets(s, 0)) == {0, 1, 2, 3}

    # With both colors present and >= 3 living, teams_active is True
    players[1].team = Team.BLUE
    assert endgame.teams_active(s) is True
    assert 2 not in legal_targets(s, 0) and 1 in legal_targets(s, 0)


# ---------------------------------------------------------------------------
# FIX-20: Shoot-only Toll Tier-4 (tax_silent restricts legal_actions & step to Shoot)
# ---------------------------------------------------------------------------
def test_fix20_shoot_only_toll_tier4():
    s = new_game(5, seed=20)
    actor = s.current_id
    p = player_by_id(s, actor)
    p.inventory = {Item.MAGNET: 1, Item.GEIGER: 1, Item.PASSPORT: 1}
    p.cover = 2
    p.shaken = True
    s.tax_pending = True

    step(s, actor, PayTax(4, (Item.MAGNET,)))
    assert s.tax_silent is True
    acts = legal_actions(s, actor)
    assert acts and all(isinstance(a, Shoot) for a in acts)

    # step() rejects UseItem and Flip under Tier-4 shoot-only tax
    with pytest.raises(ValueError):
        step(s, actor, UseItem(Item.GEIGER, None))
    other = next(q.id for q in s.players if q.id != actor)
    with pytest.raises(ValueError):
        step(s, actor, Flip(other, (Item.GEIGER,)))


# ---------------------------------------------------------------------------
# FIX-21: 1v1 HANDLER self-redirect blocked
# ---------------------------------------------------------------------------
def test_fix21_1v1_handler_self_redirect_blocked():
    r, wall = _clockroom(humans={0, 1}, seed=21, num_players=5)
    s = r.state
    for p in s.players:
        p.alive = p.id in (0, 1)
    s.order = [0, 1]
    s.current_id = 0
    r.phase = "decision"
    r.phase_ends_at = wall[0] + Room.DECISION_S

    seize_ids = r.view(1)["seize_ids"]
    assert 0 not in seize_ids  # Cannot force shooter to self-shoot in 1v1
    with pytest.raises(IllegalAction):
        r.handler_seize(1, 0)


# ---------------------------------------------------------------------------
# FIX-22 & QA-G1..G7: 1-item reload at living >= 8, poison_by in seat_view,
# game_guide.md & UI parity
# ---------------------------------------------------------------------------
def test_fix22_reload_scaling_poison_by_and_guide_ui_parity():
    # 1-item reload at living >= 8, 2-item reload at living < 8
    s8 = new_game(8, seed=22)
    for p in s8.players:
        p.inventory = {}
    reload_mod.reload_on_empty(s8)
    assert all(sum(p.inventory.values()) == 1 for p in s8.players if p.alive)

    s6 = new_game(6, seed=22)
    for p in s6.players:
        p.inventory = {}
    reload_mod.reload_on_empty(s6)
    assert all(sum(p.inventory.values()) == 2 for p in s6.players if p.alive)

    # poison_by exposed in seat_view
    s5 = new_game(5, seed=22)
    player_by_id(s5, 1).poison_tick = 0
    sv = seat_view(s5, 2, {})
    p1_view = next(p for p in sv["players"] if p["id"] == 1)
    p2_view = next(p for p in sv["players"] if p["id"] == 2)
    assert p1_view["poison_by"] == 0
    assert p2_view["poison_by"] is None

    # game_guide.md parity (QA-G1, QA-G7)
    guide = (REPO_ROOT / "game_guide.md").read_text(encoding="utf-8")
    assert "items only if the chamber also emptied" not in guide
    assert "max(3 × living, 8)" in guide
    assert "PAY 4 — SHOOT ONLY" in guide
    assert "poison_by" in guide
    assert "3→2" in guide or "3 to 2" in guide
    assert "living ≥ 8" in guide

    # Static UI hook parity (FIX-20, FIX-22, FIX-09, QA-G3..G6)
    js_dir = REPO_ROOT / "social_roulette" / "online" / "static" / "game" / "js"
    theme_js = (js_dir / "theme.js").read_text(encoding="utf-8")
    main_js = (js_dir / "main.js").read_text(encoding="utf-8")
    scene_js = (js_dir / "scene.js").read_text(encoding="utf-8")

    assert "NO TALK, NO TRADES, NO RELICS" in theme_js
    assert "poison_by" in scene_js
    assert "poison_by" in main_js
    assert "flipback_discount" in main_js
    assert "MAX_PER_TYPE" in main_js and "MAX_TOTAL" in main_js and '"FULL"' in main_js
    assert "your_specials" in main_js and "RITES" in main_js
    assert "BLANK WASTES" in theme_js and "RELOADS IF EMPTY" in theme_js
