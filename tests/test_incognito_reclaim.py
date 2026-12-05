"""Comprehensive tests for seamless Incognito / lost-tab seat reclaim (W2-06 + W3-06 BF-01..BF-10).

Verifies `(Table Code + Initials + Portrait)` reclaim for currently disconnected seats
(`ws is None` in lobby, live match, hold window, cold restore, or Shade-taken seat)
while strictly blocking hijacking of any actively connected seat (`ws is not None`)
and keeping Soul Mark (`pid` / `prior_pids`) restore working as fallback.
"""
import asyncio
import json
import time

import pytest
from starlette.testclient import TestClient

from social_roulette.engine.constants import Item
from social_roulette.engine.state import player_by_id
from social_roulette.online import server, storage
from social_roulette.online.room import Room
from social_roulette.online.server import app


@pytest.fixture(autouse=True)
def isolated_env(tmp_path, monkeypatch):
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

    async def close(self):
        self.closed = True


def _mk_mark(fi, li, portrait):
    st, prof = server.papers_create(fi, li, portrait)
    assert st == 200
    return prof


def _mk_member(prof, seat, *, host=False, ws=None, ready=True, tutorial_vote=False, disconnected_at=None):
    return {
        "pid": prof["pid"],
        "name": prof["initials"],
        "portrait": prof["portrait"],
        "seat": seat,
        "ws": ws,
        "host": host,
        "ready": ready,
        "tutorial_vote": tutorial_vote,
        "prior_pids": [],
        "disconnected_at": disconnected_at,
    }


def _two_human_lobby(code="RECL1", wall=None):
    wall = [1000.0] if wall is None else wall
    p0 = _mk_mark("A", "A", 0)
    p1 = _mk_mark("B", "B", 1)
    lb = server.Lobby(code)
    lb.members = [
        _mk_member(p0, 0, host=True, ws=FakeWS()),
        _mk_member(p1, 1, host=False, ws=FakeWS()),
    ]
    lb.room = Room(human_seats={0, 1}, seed=7, num_players=5, now_fn=lambda: wall[0])
    storage.session_write_meta(code, {
        "code": code,
        "seats": 5,
        "created": 1.0,
        "members": [
            {"pid": p0["pid"], "initials": p0["initials"], "portrait": p0["portrait"], "seat": 0},
            {"pid": p1["pid"], "initials": p1["initials"], "portrait": p1["portrait"], "seat": 1},
        ],
    })
    server.LOBBIES[code] = lb
    return lb, p0, p1, wall


# ---------------------------------------------------------------------------
# 1. Lobby disconnected-seat reclaim & active-lobby non-hijack
# ---------------------------------------------------------------------------
def test_lobby_disconnected_reclaim_and_active_non_hijack():
    p0 = _mk_mark("A", "A", 4)
    p1 = _mk_mark("C", "D", 7)
    lb = server.Lobby("LOBB1")
    active_ws = FakeWS()
    lb.members = [
        _mk_member(p0, None, host=True, ws=None, ready=True, tutorial_vote=True),
        _mk_member(p1, None, host=False, ws=active_ws, ready=False),
    ]
    server.LOBBIES["LOBB1"] = lb

    # Incognito player with fresh pid + matching (A.A., 4) reclaims disconnected lobby slot
    incog_p0 = _mk_mark("A", "A", 4)
    ws_new = FakeWS()
    me, old, err_code, err_msg, reclaimed, from_shade, _, _ = server._reclaim_or_join_locked(
        lb, incog_p0, ws_new
    )
    assert err_msg is None and err_code is None and old is None
    assert reclaimed is True and from_shade is False
    assert me["ws"] is ws_new
    assert me["pid"] == incog_p0["pid"]       # rebound to fresh pid (never leaks old pid)
    assert p0["pid"] in me["prior_pids"]
    assert me["host"] is True and me["ready"] is True and me["tutorial_vote"] is True
    assert len(lb.members) == 2

    # Another player with same (C.D., 7) as an ACTIVE lobby member MUST NOT hijack active_ws
    incog_dup = _mk_mark("C", "D", 7)
    ws_other = FakeWS()
    me2, old2, err_code2, err_msg2, reclaimed2, _, _, _ = server._reclaim_or_join_locked(
        lb, incog_dup, ws_other
    )
    assert err_msg2 is None and old2 is None and reclaimed2 is False
    assert lb.members[1]["ws"] is active_ws   # active lobby member untouched
    assert lb.members[1]["pid"] == p1["pid"]
    assert me2 is not lb.members[1] and len(lb.members) == 3


# ---------------------------------------------------------------------------
# 2. Live-match disconnected-seat reclaim over real WebSocket (preserves full state)
# ---------------------------------------------------------------------------
def test_live_match_disconnected_reclaim_preserves_state(monkeypatch):
    monkeypatch.setattr(server, "RECLAIM_GRACE_S", 0.0)
    client = TestClient(app)
    orig = _mk_mark("M", "K", 3)

    saved_view = None
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": "LIVE1", "pid": orig["pid"]})
        for _ in range(20):
            m = ws.receive_json()
            if m["type"] == "joined":
                ws.send_json({"type": "ready", "on": True})
                ws.send_json({"type": "start"})
            elif m["type"] == "view":
                saved_view = m
                break
        assert saved_view is not None

    # Original socket closed -> seat is disconnected (ws is None) and match is held
    lb = server.LOBBIES["LIVE1"]
    assert lb.members[0]["ws"] is None
    assert lb.room.held_since is not None

    # Mutate player state slightly to prove exact preservation across reclaim
    seat = saved_view["you"]
    pl = player_by_id(lb.room.state, seat)
    pl.cover = 2
    pl.inventory = {Item.GEIGER: 1, Item.POISON: 2}
    pl.specials = {"WARRANT": 1, "DRAGNET": 0, "HANDLER": 1}
    expected_team = pl.team.name

    # Open "Incognito" with fresh Soul Mark but same (LIVE1 + M.K. + portrait 3)
    incog = _mk_mark("M", "K", 3)
    assert incog["pid"] != orig["pid"]

    with client.websocket_connect("/ws") as ws2:
        ws2.send_json({"type": "join", "code": "LIVE1", "pid": incog["pid"], "create": False})
        joined = ws2.receive_json()
        assert joined["type"] == "joined"
        assert joined["code"] == "LIVE1"
        assert joined["seat"] == seat
        assert joined["pid"] == incog["pid"]      # fresh token bound; old pid NOT leaked
        assert joined["reclaimed"] is True
        assert joined["from_shade"] is False

        view = ws2.receive_json()
        assert view["type"] == "view"
        assert view["you"] == seat
        assert view["events"] == []               # QA-H07: reconnect never replays events
        assert "hold" not in view                 # hold released atomically
        assert view["your_hand"] == {"GEIGER": 1, "POISON": 2}
        assert view["your_specials"] == {"WARRANT": 1, "DRAGNET": 0, "HANDLER": 1}
        me_row = next(p for p in view["players"] if p["id"] == seat)
        assert me_row["cover"] == 2 and me_row["team"] == expected_team


# ---------------------------------------------------------------------------
# 3. Hold-window disconnected-seat reclaim (releases hold with +3s countdown)
# ---------------------------------------------------------------------------
def test_hold_window_reclaim_releases_hold_atomically(monkeypatch):
    monkeypatch.setattr(server, "RECLAIM_GRACE_S", 0.0)

    async def run():
        lb, p0, p1, wall = _two_human_lobby("HOLD1")
        left = lb.room.phase_ends_at - wall[0]

        # Seat 1 disconnects -> enters hold
        ws1 = lb.members[1]["ws"]
        await server._depart(lb, lb.members[1], ws1)
        assert lb.room.held_since is not None
        assert lb.room.hold_missing == {1}

        # Incognito reclaims Seat 1 inside the hold window
        incog_p1 = _mk_mark("B", "B", 1)
        ws1_new = FakeWS()
        async with lb.lock:
            me, old, err_code, err_msg, reclaimed, from_shade, _, _ = server._reclaim_or_join_locked(
                lb, incog_p1, ws1_new
            )
            assert err_msg is None and reclaimed is True and from_shade is False
            assert me["seat"] == 1 and me["pid"] == incog_p1["pid"]
            hold_changed = server._sync_hold_locked(lb)
            assert hold_changed is True
            payloads = server._capture_payloads(lb, events=False)
        await server._broadcast_views(lb, payloads)

        assert lb.room.held_since is None
        assert lb.room.phase_ends_at == pytest.approx(wall[0] + 3.0 + left)
        assert "hold" not in ws1_new.sent[-1]
        assert "hold" not in lb.members[0]["ws"].sent[-1]
        if lb.deadline_task:
            lb.deadline_task.cancel()

    asyncio.run(run())


# ---------------------------------------------------------------------------
# 4. Cold boot-restored hold reclaim (0s grace, preserves cold ready-vote)
# ---------------------------------------------------------------------------
def test_cold_boot_restored_reclaim_respects_ready_vote():
    async def run():
        wall = [1000.0]
        r = Room(human_seats={0, 1}, seed=4, num_players=5, now_fn=lambda: wall[0])
        p0 = _mk_mark("A", "A", 0)
        p1 = _mk_mark("B", "B", 1)
        storage.session_write_meta("COLD1", {
            "code": "COLD1", "seats": 5, "created": 1.0,
            "members": [
                {"pid": p0["pid"], "initials": "A.A.", "portrait": 0, "seat": 0},
                {"pid": p1["pid"], "initials": "B.B.", "portrait": 1, "seat": 1},
            ],
        })
        storage.session_append("COLD1", {"t": 1.0, "gen": r.gen, "snapshot": r.to_dict()})
        server.restore_sessions()

        lb = server.LOBBIES["COLD1"]
        assert lb.cold is True

        # Incognito reclaims Seat 0 with default RECLAIM_GRACE_S = 8.0 (cold cars have 0s grace)
        incog_p0 = _mk_mark("A", "A", 0)
        ws0 = FakeWS()
        async with lb.lock:
            me, _, _, err_msg, reclaimed, from_shade, _, _ = server._reclaim_or_join_locked(
                lb, incog_p0, ws0
            )
            assert err_msg is None and reclaimed is True and from_shade is False
            assert me["seat"] == 0 and me["ready"] is False
            server._cold_touch(lb)
            server._sync_hold_locked(lb)
        assert lb.cold is True
        assert lb.room.held_since is not None
        assert lb.hold_task is not None
        lb.hold_task.cancel()

    asyncio.run(run())


# ---------------------------------------------------------------------------
# 5. Shade-taken-over seat reclaim (hold expiry, leave_match, aiming window, dead guard)
# ---------------------------------------------------------------------------
def test_shade_reclaim_after_hold_expiry_and_leave_match():
    async def run():
        # Path A: Hold expiry -> SEAT THE HOUSE -> Incognito reclaim
        lb, p0, p1, wall = _two_human_lobby("SHAD1")
        await server._depart(lb, lb.members[1], lb.members[1]["ws"])
        if lb.hold_task:
            lb.hold_task.cancel()
        lb.room.hold_expired = True
        err, _, ended = await server._apply_hold_choice(lb, 0, "bot")
        assert err is None and ended is False
        assert 1 not in lb.room.human and 1 in lb.house_seats

        # Simulate parked aiming bot shot for seat 1 to verify aiming-window preservation
        lb.room.phase = "aiming"
        lb.room.pending_bot_shot = (1, 0)

        incog_p1 = _mk_mark("B", "B", 1)
        ws1_new = FakeWS()
        async with lb.lock:
            me, _, err_code, err_msg, reclaimed, from_shade, mutated, _ = server._reclaim_or_join_locked(
                lb, incog_p1, ws1_new
            )
        assert err_msg is None and err_code is None
        assert reclaimed is True and from_shade is True and mutated is True
        assert me["seat"] == 1 and me["pid"] == incog_p1["pid"]
        assert p1["pid"] in me["prior_pids"]
        assert 1 in lb.room.human and 1 not in lb.house_seats and 1 not in lb.room.house_seats
        assert lb.room.pending_bot_shot == (1, 0) and lb.room.phase == "aiming"

        # Path B: Dead Shade seat MUST be rejected with SEAT_ELIMINATED (BF-06)
        lb2, q0, q1, _ = _two_human_lobby("SHAD2")
        lb2.house_seats[1] = {
            "name": q1["initials"], "portrait": q1["portrait"],
            "pid": q1["pid"], "prior_pids": [], "host": False,
        }
        lb2.members.pop(1)
        lb2.room.evict_seats({1})
        player_by_id(lb2.room.state, 1).alive = False

        incog_dead = _mk_mark("B", "B", 1)
        _, _, ec_t2, _, _, _, _, _ = server._reclaim_or_join_locked(lb2, incog_dead, FakeWS())
        assert ec_t2 == "SEAT_ELIMINATED"
        _, _, ec_t1, _, _, _, _, _ = server._reclaim_or_join_locked(lb2, q1, FakeWS())
        assert ec_t1 == "SEAT_ELIMINATED"
        assert 1 not in lb2.room.human

        if lb.deadline_task:
            lb.deadline_task.cancel()

    asyncio.run(run())


def test_shade_reclaim_after_ws_leave_match():
    client = TestClient(app)
    p0 = _mk_mark("A", "A", 0)
    p1 = _mk_mark("B", "B", 1)

    with client.websocket_connect("/ws") as ws0, client.websocket_connect("/ws") as ws1:
        ws0.send_json({"type": "join", "code": "SHLV1", "pid": p0["pid"]})
        ws0.receive_json(); ws0.receive_json()
        ws1.send_json({"type": "join", "code": "SHLV1", "pid": p1["pid"]})
        ws1.receive_json(); ws0.receive_json(); ws1.receive_json()

        ws0.send_json({"type": "ready", "on": True})
        ws0.receive_json(); ws1.receive_json()
        ws1.send_json({"type": "ready", "on": True})
        ws0.receive_json(); ws1.receive_json()

        ws0.send_json({"type": "start"})
        ws0.receive_json(); ws1.receive_json()

        # Seat 0 voluntarily leaves to Shade (host promotes to Seat 1)
        ws0.send_json({"type": "leave_match"})
        assert ws0.receive_json() == {"type": "left", "code": "SHLV1"}
        ws1.receive_json()
        lb = server.LOBBIES["SHLV1"]
        assert 0 in lb.house_seats and 0 not in lb.room.human
        assert lb.members[0]["host"] is True

        # Incognito reclaims Seat 0 from Shade (ensure seat 0 is alive for reclaim)
        player_by_id(lb.room.state, 0).alive = True
        incog_p0 = _mk_mark("A", "A", 0)
        with client.websocket_connect("/ws") as ws0_incog:
            ws0_incog.send_json({"type": "join", "code": "SHLV1", "pid": incog_p0["pid"], "create": False})
            joined = ws0_incog.receive_json()
            assert joined["type"] == "joined"
            assert joined["seat"] == 0
            assert joined["reclaimed"] is True
            assert joined["from_shade"] is True
            assert 0 in lb.room.human and 0 not in lb.house_seats


# ---------------------------------------------------------------------------
# 6. Active-seat hijack rejection (ws is not None MUST NEVER be hijacked)
# ---------------------------------------------------------------------------
def test_active_seat_never_hijacked_by_tuple_reclaim():
    client = TestClient(app)
    owner = _mk_mark("E", "V", 2)
    attacker = _mk_mark("E", "V", 2)

    with client.websocket_connect("/ws") as ws_owner:
        ws_owner.send_json({"type": "join", "code": "SAFE1", "pid": owner["pid"]})
        for _ in range(20):
            m = ws_owner.receive_json()
            if m["type"] == "joined":
                ws_owner.send_json({"type": "ready", "on": True})
                ws_owner.send_json({"type": "start"})
            elif m["type"] == "view":
                break

        # Attacker with identical (SAFE1 + E.V. + portrait 2) MUST be rejected
        with client.websocket_connect("/ws") as ws_att:
            ws_att.send_json({"type": "join", "code": "SAFE1", "pid": attacker["pid"], "create": False})
            err = ws_att.receive_json()
            assert err["type"] == "error"
            assert err["code"] == "SEAT_ACTIVE"

        # Same-socket seat-hopping attempt with different pid MUST be rejected without holding
        ws_owner.send_json({"type": "join", "code": "SAFE1", "pid": attacker["pid"], "create": False})
        hop_err = ws_owner.receive_json()
        assert hop_err["type"] == "error" and "already seated" in hop_err["msg"]

        # Owner remains actively connected, unheld, and responsive
        lb = server.LOBBIES["SAFE1"]
        assert lb.members[0]["pid"] == owner["pid"]
        assert lb.members[0]["ws"] is not None
        assert lb.room.held_since is None
        ws_owner.send_json({"type": "ping"})
        assert ws_owner.receive_json() == {"type": "pong"}


# ---------------------------------------------------------------------------
# 7. Case/whitespace normalization, mismatch rejection, and create=False hardening
# ---------------------------------------------------------------------------
def test_normalization_and_mismatch_rejection(monkeypatch):
    monkeypatch.setattr(server, "RECLAIM_GRACE_S", 0.0)
    lb, p0, p1, _ = _two_human_lobby("NORM1")
    # Simulate disconnected seat 1 with non-normalized stored initials
    lb.members[1]["ws"] = None
    lb.members[1]["name"] = " b. b. "
    lb.members[1]["disconnected_at"] = time.time() - 30.0

    # Wrong portrait -> rejected
    wrong_port = _mk_mark("B", "B", 2)
    _, _, ec, em, _, _, _, _ = server._reclaim_or_join_locked(lb, wrong_port, FakeWS())
    assert ec is None and em == "the car has departed"

    # Wrong initials -> rejected
    wrong_init = _mk_mark("B", "C", 1)
    _, _, ec2, em2, _, _, _, _ = server._reclaim_or_join_locked(lb, wrong_init, FakeWS())
    assert ec2 is None and em2 == "the car has departed"

    # Correct normalized initials + portrait -> succeeds
    ok_incog = _mk_mark("b", "b", 1)
    me, _, _, em3, reclaimed, _, _, _ = server._reclaim_or_join_locked(lb, ok_incog, FakeWS())
    assert em3 is None and reclaimed is True and me["seat"] == 1

    # Strict create boolean & blank code checks over WS (BF-05 / BF-08)
    client = TestClient(app)
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": "NORM1", "pid": wrong_port["pid"], "create": "false"})
        assert ws.receive_json()["msg"] == "bad payload"

        ws.send_json({"type": "join", "code": "   ", "pid": wrong_port["pid"], "create": False})
        r = ws.receive_json()
        assert r["type"] == "error" and r["code"] == "TABLE_NOT_FOUND"

    # Lowercase + whitespace code routes to NORM1 over WS
    lb.members[1]["ws"] = None
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": "  norm1  ", "pid": ok_incog["pid"], "create": False})
        joined = ws.receive_json()
        assert joined["type"] == "joined" and joined["code"] == "NORM1" and joined["seat"] == 1


# ---------------------------------------------------------------------------
# 8. Soul Mark fallback (ambiguous collision, prior_pids, Shade seat, post-PATCH)
# ---------------------------------------------------------------------------
def test_soul_mark_fallback_and_ambiguous_collision(monkeypatch):
    monkeypatch.setattr(server, "RECLAIM_GRACE_S", 0.0)
    p0 = _mk_mark("A", "A", 0)
    p1 = _mk_mark("A", "A", 0)      # same initials & portrait as p0!
    lb = server.Lobby("AMBG1")
    lb.members = [
        _mk_member(p0, 0, host=True, ws=None, disconnected_at=time.time() - 30.0),
        _mk_member(p1, 1, host=False, ws=None, disconnected_at=time.time() - 30.0),
    ]
    lb.room = Room(human_seats={0, 1}, seed=5, num_players=5)
    server.LOBBIES["AMBG1"] = lb

    # Two disconnected seats share (A.A., 0) -> Tier-2 refuses to guess
    incog = _mk_mark("A", "A", 0)
    _, _, ec, _, _, _, _, _ = server._reclaim_or_join_locked(lb, incog, FakeWS())
    assert ec == "RECLAIM_AMBIGUOUS"

    # Soul Mark fallback (p1["pid"]) uniquely reclaims Seat 1!
    ws1 = FakeWS()
    me, _, _, err_msg, _, _, _, _ = server._reclaim_or_join_locked(lb, p1, ws1)
    assert err_msg is None and me["seat"] == 1 and me["ws"] is ws1

    # Now Seat 0 is the ONLY disconnected (A.A., 0) -> Incognito reclaims Seat 0
    ws0_incog = FakeWS()
    me0, _, _, err_msg0, rec0, _, _, _ = server._reclaim_or_join_locked(lb, incog, ws0_incog)
    assert err_msg0 is None and rec0 is True and me0["seat"] == 0

    # Original owner (p0) edits their mark via PATCH, then tries to join while Incognito is active:
    # MUST be rejected with SEAT_ACTIVE (not hijacked, not misclassified as departed; BF-09)
    st, p0_edited = server.papers_update(p0["pid"], "Z", "Z", 9)
    assert st == 200
    _, _, ec_active, _, _, _, _, _ = server._reclaim_or_join_locked(lb, p0_edited, FakeWS())
    assert ec_active == "SEAT_ACTIVE" and lb.members[0]["ws"] is ws0_incog

    # If Incognito later drops, original Soul Mark (p0) reclaims Seat 0 via prior_pids!
    lb.members[0]["ws"] = None
    ws0_orig = FakeWS()
    me0_back, _, _, err_back, rec_back, _, _, _ = server._reclaim_or_join_locked(lb, p0_edited, ws0_orig)
    assert err_back is None and rec_back is True and me0_back["seat"] == 0 and me0_back["pid"] == p0["pid"]


# ---------------------------------------------------------------------------
# 9. Hostile security invariants (BF-01, BF-02, BF-03 grace, BF-04 record strip)
# ---------------------------------------------------------------------------
def test_hostile_reclaim_security_invariants():
    async def run():
        lb, p0, p1, _ = _two_human_lobby("HSEC1")

        # BF-03: Fresh disconnect (< RECLAIM_GRACE_S = 8.0s) blocks Tier-2 snipe, allows Tier-1 Soul Mark
        await server._depart(lb, lb.members[1], lb.members[1]["ws"])
        snipe = _mk_mark("B", "B", 1)
        _, _, ec_grace, _, _, _, _, _ = server._reclaim_or_join_locked(lb, snipe, FakeWS())
        assert ec_grace == "SEAT_RECONNECTING"

        # Tier-1 Soul Mark still reconnects in 0s even during grace window
        me_t1, _, _, err_t1, _, _, _, _ = server._reclaim_or_join_locked(lb, p1, FakeWS())
        assert err_t1 is None and me_t1["seat"] == 1

        # BF-02: Tier-2 throttle blocks even a VALID match once throttled, while Tier-1 still passes
        lb.members[1]["ws"] = None
        lb.members[1]["disconnected_at"] = time.time() - 60.0
        _, _, ec_thr, _, _, _, _, _ = server._reclaim_or_join_locked(
            lb, snipe, FakeWS(), tier2_throttled=True
        )
        assert ec_thr == "RATE_LIMITED"
        me_t1_again, _, _, err_t1_again, _, _, _, _ = server._reclaim_or_join_locked(
            lb, p1, FakeWS(), tier2_throttled=True
        )
        assert err_t1_again is None and me_t1_again["seat"] == 1

        # BF-01: Reclaim -> Shade eviction (with prior_pids) -> hold_choice("end") never crashes JSON
        lb.members[1]["ws"] = None
        lb.members[1]["disconnected_at"] = time.time() - 60.0
        me_rec, _, _, err_rec, _, _, _, _ = server._reclaim_or_join_locked(lb, snipe, FakeWS())
        assert err_rec is None and p1["pid"] in me_rec["prior_pids"]
        await server._depart(lb, me_rec, me_rec["ws"])
        if lb.hold_task:
            lb.hold_task.cancel()
        lb.room.hold_expired = True
        err_bot, _, _ = await server._apply_hold_choice(lb, 0, "bot")
        assert err_bot is None and 1 in lb.house_seats

        # Force another hold & END WAGER with Shade seat carrying prior_pids
        lb.room.hold({0})
        lb.room.hold_expired = True
        lb.room.hold_chooser = 0
        err_end, _, ended = await server._apply_hold_choice(lb, 0, "end")
        assert err_end is None and ended is True and lb.abandoned is True

        # BF-04 / FIX-01: Append truncated raw line containing a pid; record_get drops it & strips all pids
        rec_path = storage.session_path("HSEC1")
        with open(rec_path, "a", encoding="utf-8") as f:
            f.write('{"t": 9999, "member_pids": {"0": {"pid": "S-LEAK\n')
        client = TestClient(app)
        resp = client.get("/session/HSEC1/record")
        assert resp.status_code == 200
        body = resp.text
        assert p0["pid"] not in body
        assert p1["pid"] not in body
        assert snipe["pid"] not in body
        assert "S-LEAK" not in body
        for line in body.splitlines():
            obj = json.loads(line)
            assert "pid" not in json.dumps(obj)
            assert "member_pids" not in obj

    asyncio.run(run())
