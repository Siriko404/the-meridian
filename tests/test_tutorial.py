"""Comprehensive test suite for the 5-beat interactive tutorial and lobby opt-in protocol."""
import json

import pytest
from fastapi.testclient import TestClient

from social_roulette.engine.constants import POINT_VALUE, Item
from social_roulette.online import server, storage
from social_roulette.online.room import Room
from social_roulette.online.server import app
from social_roulette.online.tutorial import TutorialRoom, _BEATS


@pytest.fixture(autouse=True)
def isolated_store(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "DATA_DIR", tmp_path)
    server.PROFILES.clear()
    server.LOBBIES.clear()
    server._HITS.clear()
    return tmp_path


def _pid(fi="A", li="B", portrait=0):
    return server.papers_create(fi, li, portrait)[1]["pid"]


def _pick_payment(hand: dict[str, int], cost: int) -> list[str]:
    """Select the cheapest combination of relics from `hand` whose points >= `cost`."""
    pool = []
    for name, count in sorted(hand.items()):
        for _ in range(count):
            pool.append((POINT_VALUE[Item[name]], name))
    best = None
    best_total = None
    n = len(pool)
    for mask in range(1, 1 << n):
        chosen = [pool[i] for i in range(n) if mask & (1 << i)]
        total = sum(pts for pts, _ in chosen)
        if total >= cost:
            cand = (total, len(chosen), [name for _, name in chosen])
            if best is None or cand < best:
                best = cand
                best_total = total
    assert best is not None and best_total >= cost, f"hand {hand} cannot cover cost {cost}"
    return best[2]


def _assert_clean_session_jsonl(code: str):
    """Assert the real-match session .jsonl exists and contains zero tutorial pollution."""
    path = storage.session_path(code)
    assert path.exists(), f"expected real session file for {code}"
    raw = path.read_text(encoding="utf-8")
    lines = [ln for ln in raw.splitlines() if ln.strip()]
    assert len(lines) >= 2, "expected meta line + initial snapshot line"
    meta = json.loads(lines[0])
    assert meta["code"] == code
    assert "tutorial" not in raw.lower(), "session .jsonl must contain zero tutorial events or metadata"


def test_lobby_tutorial_all_decline_starts_real_match_immediately():
    """Both 1 human + 4 Shades and 2 humans + 3 Shades with default tutorial_vote=False
    must skip mock rounds and start a real match + real .jsonl immediately."""
    client = TestClient(app)

    # Case 1: 1 human + 4 Shades
    p1 = _pid("S", "K", 0)
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": "REAL1", "pid": p1})
        joined = ws.receive_json()
        assert joined["type"] == "joined"
        lob = ws.receive_json()
        assert lob["type"] == "lobby"
        assert lob["tutorial_votes"] == 0
        assert lob["tutorial_enabled"] is False
        assert lob["members"][0]["tutorial_vote"] is False

        ws.send_json({"type": "ready", "on": True})
        assert ws.receive_json()["type"] == "lobby"

        ws.send_json({"type": "start"})
        view = ws.receive_json()
        assert view["type"] == "view"
        assert view.get("tutorial") is None

    lb1 = server.LOBBIES["REAL1"]
    assert lb1.in_tutorial is False
    assert type(lb1.room) is Room
    assert not isinstance(lb1.room, TutorialRoom)
    _assert_clean_session_jsonl("REAL1")

    # Case 2: 2 humans + 3 Shades
    p2a = _pid("A", "A", 1)
    p2b = _pid("B", "B", 2)
    with client.websocket_connect("/ws") as ws1, client.websocket_connect("/ws") as ws2:
        ws1.send_json({"type": "join", "code": "REAL2", "pid": p2a})
        assert ws1.receive_json()["type"] == "joined"
        assert ws1.receive_json()["type"] == "lobby"

        ws2.send_json({"type": "join", "code": "REAL2", "pid": p2b})
        assert ws2.receive_json()["type"] == "joined"
        lob1 = ws1.receive_json()
        lob2 = ws2.receive_json()
        assert lob1["type"] == "lobby" and lob2["type"] == "lobby"
        assert lob1["tutorial_votes"] == 0 and lob1["tutorial_enabled"] is False
        assert all(m["tutorial_vote"] is False for m in lob1["members"])

        ws1.send_json({"type": "ready", "on": True})
        ws1.receive_json(); ws2.receive_json()
        ws2.send_json({"type": "ready", "on": True})
        ws1.receive_json(); ws2.receive_json()

        ws1.send_json({"type": "start"})
        v1 = ws1.receive_json()
        v2 = ws2.receive_json()
        assert v1["type"] == "view" and v1.get("tutorial") is None
        assert v2["type"] == "view" and v2.get("tutorial") is None

    lb2 = server.LOBBIES["REAL2"]
    assert lb2.in_tutorial is False
    assert type(lb2.room) is Room
    assert not isinstance(lb2.room, TutorialRoom)
    _assert_clean_session_jsonl("REAL2")


def test_lobby_tutorial_vote_toggle_broadcast():
    """WS tutorial_vote toggles per-member tutorial_vote and broadcasts updated counts."""
    client = TestClient(app)
    p1 = _pid("H", "A", 0)
    p2 = _pid("G", "B", 1)

    with client.websocket_connect("/ws") as ws1, client.websocket_connect("/ws") as ws2:
        ws1.send_json({"type": "join", "code": "VOTE1", "pid": p1})
        ws1.receive_json(); ws1.receive_json()
        ws2.send_json({"type": "join", "code": "VOTE1", "pid": p2})
        ws2.receive_json()
        lob1 = ws1.receive_json()
        lob2 = ws2.receive_json()
        assert lob1["tutorial_votes"] == 0 and lob1["tutorial_enabled"] is False
        assert lob2["tutorial_votes"] == 0 and lob2["tutorial_enabled"] is False

        # Guest opts in
        ws2.send_json({"type": "tutorial_vote", "want": True})
        lob1 = ws1.receive_json()
        lob2 = ws2.receive_json()
        for lob in (lob1, lob2):
            assert lob["type"] == "lobby"
            assert lob["tutorial_votes"] == 1
            assert lob["tutorial_enabled"] is True
            assert lob["members"][0]["tutorial_vote"] is False
            assert lob["members"][1]["tutorial_vote"] is True

        # Host also opts in
        ws1.send_json({"type": "tutorial_vote", "want": True})
        lob1 = ws1.receive_json()
        lob2 = ws2.receive_json()
        for lob in (lob1, lob2):
            assert lob["tutorial_votes"] == 2
            assert lob["tutorial_enabled"] is True
            assert all(m["tutorial_vote"] is True for m in lob["members"])

        # Guest opts out
        ws2.send_json({"type": "tutorial_vote", "want": False})
        lob1 = ws1.receive_json()
        lob2 = ws2.receive_json()
        for lob in (lob1, lob2):
            assert lob["tutorial_votes"] == 1
            assert lob["tutorial_enabled"] is True
            assert lob["members"][0]["tutorial_vote"] is True
            assert lob["members"][1]["tutorial_vote"] is False

        # Host opts out -> back to 0
        ws1.send_json({"type": "tutorial_vote", "want": False})
        lob1 = ws1.receive_json()
        lob2 = ws2.receive_json()
        for lob in (lob1, lob2):
            assert lob["tutorial_votes"] == 0
            assert lob["tutorial_enabled"] is False
            assert all(m["tutorial_vote"] is False for m in lob["members"])


def test_solo_tutorial_all_5_beats_to_clean_real_match():
    """1 human opts in -> walks through all 5 beats on the real engine -> clean real match."""
    client = TestClient(app)
    p1 = _pid("S", "K", 3)
    code = "TUT5B"

    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": code, "pid": p1})
        assert ws.receive_json()["type"] == "joined"
        assert ws.receive_json()["type"] == "lobby"

        ws.send_json({"type": "tutorial_vote", "want": True})
        lob = ws.receive_json()
        assert lob["tutorial_votes"] == 1 and lob["tutorial_enabled"] is True

        ws.send_json({"type": "ready", "on": True})
        assert ws.receive_json()["type"] == "lobby"

        ws.send_json({"type": "start"})
        v = ws.receive_json()
        assert v["type"] == "view"

        # Beat 1/5: Grace, Sides & Chamber (deterministic BLANK self-shoot -> Bonus Turn)
        assert v["tutorial"]["active"] is True
        assert v["tutorial"]["beat"] == 1
        assert v["tutorial"]["total_beats"] == 5
        assert v["phase"] == "decision"
        assert not storage.session_path(code).exists()
        assert server.LOBBIES[code].in_tutorial is True
        assert isinstance(server.LOBBIES[code].room, TutorialRoom)

        self_shoot = next(
            a for a in v["legal"] if a["kind"] == "shoot" and a["target"] == v["you"]
        )
        ws.send_json({"type": "action", "i": self_shoot["i"]})
        v = ws.receive_json()
        assert v["type"] == "view"
        shot_ev = next(e for e in v["events"] if e["type"] == "shot")
        assert shot_ev["bullet"] == "BLANK"
        assert shot_ev["target"] == v["you"]
        assert v["current"] == v["you"]  # Bonus Turn retained on self-blank
        assert v["tutorial"]["beat"] == 2
        assert not storage.session_path(code).exists()

        # Beat 2/5: Relics (GEIGER/OMEN or POISON/VENOM) + Live Shot on an enemy
        relic_act = next(
            a for a in v["legal"]
            if a["kind"] == "item" and a["item"] in ("GEIGER", "POISON")
        )
        ws.send_json({"type": "action", "i": relic_act["i"]})
        v = ws.receive_json()
        assert v["type"] == "view"
        assert v["tutorial"]["beat"] == 2
        assert server.LOBBIES[code].room.used_relic is True
        if relic_act["item"] == "GEIGER":
            assert v["scan"] is not None

        my_team = next(p["team"] for p in v["players"] if p["id"] == v["you"])
        enemy_ids = {p["id"] for p in v["players"] if p["alive"] and p["team"] != my_team}
        enemy_shoot = next(
            a for a in v["legal"] if a["kind"] == "shoot" and a["target"] in enemy_ids
        )
        ws.send_json({"type": "action", "i": enemy_shoot["i"]})
        v = ws.receive_json()
        assert v["type"] == "view"
        shot_ev2 = next(e for e in v["events"] if e["type"] == "shot")
        assert shot_ev2["bullet"] == "LIVE"
        assert shot_ev2["target"] in enemy_ids
        assert v["tutorial"]["beat"] == 3
        assert v["phase"] == "talk"
        assert not storage.session_path(code).exists()

        # Beat 3/5: Currency, Convert (flip) & Offers -> proceed from talk, then Convert an enemy
        ws.send_json({"type": "proceed"})
        v = ws.receive_json()
        assert v["type"] == "view"
        assert v["tutorial"]["beat"] == 3
        assert v["phase"] == "decision"

        flip_act = next(a for a in v["legal"] if a["kind"] == "flip")
        flip_cost = flip_act.get("cost", 5)
        pay_items = _pick_payment(v["your_hand"], flip_cost)
        ws.send_json({"type": "flip", "target": flip_act["target"], "items": pay_items})
        v = ws.receive_json()
        assert v["type"] == "view"
        assert v["tutorial"]["beat"] == 4
        assert v["phase"] == "tax"
        assert not storage.session_path(code).exists()

        # Beat 4/5: Toll (Tax) -> resolve real TOLL sheet (tiers 6 / 4 / 0)
        tax_tiers = {a["tier"] for a in v["legal"] if a["kind"] == "tax"}
        assert tax_tiers == {6, 4, 0}
        tax_items = _pick_payment(v["your_hand"], 6)
        ws.send_json({"type": "tax", "tier": 6, "items": tax_items})
        v = ws.receive_json()
        assert v["type"] == "view"
        assert v["tutorial"]["beat"] == 5
        assert v["phase"] == "decision"
        assert not storage.session_path(code).exists()

        # Beat 5/5: Rites (DRAGNET/VISION or WARRANT/INQUEST) + tutorial_next -> clean real match
        assert v["your_specials"].get("DRAGNET", 0) >= 1
        assert v["your_specials"].get("WARRANT", 0) >= 1
        ws.send_json({"type": "special", "kind": "DRAGNET"})
        v = ws.receive_json()
        assert v["type"] == "view"
        assert v["tutorial"]["beat"] == 5
        assert v["tutorial"]["beat_done"] is True
        assert not storage.session_path(code).exists()

        ws.send_json({"type": "tutorial_next"})
        v = ws.receive_json()
        assert v["type"] == "view"
        assert v.get("tutorial") is None
        assert any(e.get("type") == "tutorial_done" for e in v.get("events", []))

    lb = server.LOBBIES[code]
    assert lb.in_tutorial is False
    assert type(lb.room) is Room
    assert not isinstance(lb.room, TutorialRoom)
    assert all(m["tutorial_vote"] is False for m in lb.members)
    _assert_clean_session_jsonl(code)


def test_tutorial_skip_transitions_cleanly_to_real_match():
    """Multi-human (2 humans + 3 Shades) where 1 human opts in -> tutorial starts ->
    host tutorial_skip transitions all players cleanly into a fresh real match."""
    client = TestClient(app)
    p1 = _pid("H", "O", 0)
    p2 = _pid("G", "U", 4)
    code = "SKIP1"

    with client.websocket_connect("/ws") as ws1, client.websocket_connect("/ws") as ws2:
        ws1.send_json({"type": "join", "code": code, "pid": p1})
        ws1.receive_json(); ws1.receive_json()
        ws2.send_json({"type": "join", "code": code, "pid": p2})
        ws2.receive_json(); ws1.receive_json(); ws2.receive_json()

        # Only the guest opts in — any-YES starts mock rounds for the table
        ws2.send_json({"type": "tutorial_vote", "want": True})
        lob1 = ws1.receive_json()
        lob2 = ws2.receive_json()
        assert lob1["tutorial_votes"] == 1 and lob1["tutorial_enabled"] is True
        assert lob2["tutorial_votes"] == 1 and lob2["tutorial_enabled"] is True

        ws1.send_json({"type": "ready", "on": True})
        ws1.receive_json(); ws2.receive_json()
        ws2.send_json({"type": "ready", "on": True})
        ws1.receive_json(); ws2.receive_json()

        ws1.send_json({"type": "start"})
        v1 = ws1.receive_json()
        v2 = ws2.receive_json()
        assert v1["type"] == "view" and v1["tutorial"]["active"] is True
        assert v2["type"] == "view" and v2["tutorial"]["active"] is True
        assert v1["tutorial"]["beat"] == 1 and v2["tutorial"]["beat"] == 1
        assert not storage.session_path(code).exists()
        assert server.LOBBIES[code].in_tutorial is True

        # Non-host skip in a multi-human tutorial returns error; host controls skip
        ws2.send_json({"type": "tutorial_skip"})
        assert ws2.receive_json()["type"] == "error"
        assert server.LOBBIES[code].in_tutorial is True
        assert not storage.session_path(code).exists()

        # Host skips -> all humans transition immediately to a fresh real match
        ws1.send_json({"type": "tutorial_skip"})
        r1 = ws1.receive_json()
        r2 = ws2.receive_json()
        assert r1["type"] == "view" and r1.get("tutorial") is None
        assert r2["type"] == "view" and r2.get("tutorial") is None
        assert any(e.get("type") == "tutorial_done" for e in r1.get("events", []))
        assert any(e.get("type") == "tutorial_done" for e in r2.get("events", []))

    lb = server.LOBBIES[code]
    assert lb.in_tutorial is False
    assert type(lb.room) is Room
    assert not isinstance(lb.room, TutorialRoom)
    assert all(m["tutorial_vote"] is False for m in lb.members)
    _assert_clean_session_jsonl(code)


def test_tutorial_cognitive_load_budget():
    """Every beat must respect the strict 1–2 line cognitive-load budget:
    title <= 48 chars and hint <= 90 chars, single-line strings, zero walls of text."""
    assert set(_BEATS.keys()) == {1, 2, 3, 4, 5}
    room = TutorialRoom(human_seats={0}, n_players=5, seed=777)

    for beat in range(1, 6):
        entry = _BEATS[beat]
        title = entry["title"]
        hint = entry["hint"]
        assert isinstance(title, str) and title.strip()
        assert isinstance(hint, str) and hint.strip()
        assert "\n" not in title and "\n" not in hint
        assert len(title) <= 48, f"Beat {beat} title exceeds 48 chars ({len(title)}): {title!r}"
        assert len(hint) <= 90, f"Beat {beat} hint exceeds 90 chars ({len(hint)}): {hint!r}"

        meta = room.tutorial_meta(0)
        assert meta["beat"] == beat
        assert meta["total_beats"] == 5
        assert len(meta["title"]) <= 48
        assert len(meta["hint"]) <= 90
        if beat < 5:
            room.advance_beat()


def test_wave3_tutorial_security_and_gen_monotonicity(tmp_path, monkeypatch):
    """Wave 3 regression: gen strictly increases across tutorial->real transition,
    non-host cannot skip/advance multi-human tutorial, illegal tutorial WS calls return error."""
    from social_roulette.online import server as srv, storage
    monkeypatch.setattr(storage, "DATA_DIR", tmp_path)
    srv.PROFILES.clear()
    srv.LOBBIES.clear()
    client = TestClient(srv.app)

    p1 = client.post("/mark", json={"fi": "H", "li": "A", "portrait": 0}).json()["pid"]
    p2 = client.post("/mark", json={"fi": "G", "li": "B", "portrait": 1}).json()["pid"]

    with client.websocket_connect("/ws") as ws1, client.websocket_connect("/ws") as ws2:
        ws1.send_json({"type": "join", "pid": p1, "code": "W3G1", "create": True})
        ws1.receive_json()  # joined
        ws1.receive_json()  # lobby
        ws2.send_json({"type": "join", "pid": p2, "code": "W3G1", "create": False})
        ws2.receive_json()  # joined
        ws2.receive_json()  # lobby
        ws1.receive_json()  # lobby

        ws1.send_json({"type": "tutorial_vote", "want": True})
        ws1.receive_json(); ws2.receive_json()
        ws1.send_json({"type": "ready", "on": True})
        ws1.receive_json(); ws2.receive_json()
        ws2.send_json({"type": "ready", "on": True})
        ws1.receive_json(); ws2.receive_json()
        ws1.send_json({"type": "start"})
        v1 = ws1.receive_json()
        v2 = ws2.receive_json()
        assert v1["type"] == "view" and v1["tutorial"]["active"] is True
        tut_gen = v1["gen"]

        # Non-host cannot skip or advance in multi-human tutorial
        ws2.send_json({"type": "tutorial_skip"})
        e1 = ws2.receive_json()
        assert e1["type"] == "error"
        ws2.send_json({"type": "tutorial_next"})
        e2 = ws2.receive_json()
        assert e2["type"] == "error"

        # tutorial_vote after start returns error
        ws1.send_json({"type": "tutorial_vote", "want": False})
        e3 = ws1.receive_json()
        assert e3["type"] == "error"

        # Host advances once then skips -> real match gen MUST be strictly greater than tutorial gen
        ws1.send_json({"type": "tutorial_next"})
        v1b = ws1.receive_json(); ws2.receive_json()
        assert v1b["gen"] > tut_gen
        pre_skip_gen = v1b["gen"]

        ws1.send_json({"type": "tutorial_skip"})
        real1 = ws1.receive_json(); ws2.receive_json()
        assert real1["type"] == "view" and real1.get("tutorial") is None
        assert real1["gen"] > pre_skip_gen

        # tutorial_skip outside tutorial returns error
        ws1.send_json({"type": "tutorial_skip"})
        e4 = ws1.receive_json()
        assert e4["type"] == "error"
