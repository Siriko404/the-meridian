"""Comprehensive test suite for the 13-step click-gated interactive tutorial & lobby opt-in protocol."""
import json
import re

import pytest
from fastapi.testclient import TestClient

from social_roulette.engine.constants import POINT_VALUE, Item
from social_roulette.online import server, storage
from social_roulette.online.room import Room
from social_roulette.online.server import app
from social_roulette.online.tutorial import TutorialRoom, _BEATS, _STEPS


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
    path = storage.session_path(code)
    assert path.exists(), f"expected real session file for {code}"
    raw = path.read_text(encoding="utf-8")
    lines = [ln for ln in raw.splitlines() if ln.strip()]
    assert len(lines) >= 2
    meta = json.loads(lines[0])
    assert meta["code"] == code
    assert "tutorial" not in raw.lower()


def test_lobby_tutorial_all_decline_starts_real_match_immediately():
    client = TestClient(app)
    p1 = _pid("S", "K", 0)
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": "REAL1", "pid": p1})
        assert ws.receive_json()["type"] == "joined"
        lob = ws.receive_json()
        assert lob["type"] == "lobby"
        assert lob["tutorial_votes"] == 0
        assert lob["tutorial_enabled"] is False
        ws.send_json({"type": "ready", "on": True})
        assert ws.receive_json()["type"] == "lobby"
        ws.send_json({"type": "start"})
        view = ws.receive_json()
        assert view["type"] == "view"
        assert view.get("tutorial") is None

    lb1 = server.LOBBIES["REAL1"]
    assert lb1.in_tutorial is False
    assert type(lb1.room) is Room
    _assert_clean_session_jsonl("REAL1")


def test_lobby_tutorial_vote_toggle_broadcast():
    client = TestClient(app)
    p1 = _pid("H", "A", 0)
    p2 = _pid("G", "B", 1)
    with client.websocket_connect("/ws") as ws1, client.websocket_connect("/ws") as ws2:
        ws1.send_json({"type": "join", "code": "VOTE1", "pid": p1})
        ws1.receive_json(); ws1.receive_json()
        ws2.send_json({"type": "join", "code": "VOTE1", "pid": p2})
        ws2.receive_json()
        lob1 = ws1.receive_json(); lob2 = ws2.receive_json()
        assert lob1["tutorial_votes"] == 0 and lob2["tutorial_enabled"] is False

        ws2.send_json({"type": "tutorial_vote", "want": True})
        lob1 = ws1.receive_json(); lob2 = ws2.receive_json()
        assert lob1["tutorial_votes"] == 1 and lob1["tutorial_enabled"] is True
        assert lob2["members"][1]["tutorial_vote"] is True

        ws2.send_json({"type": "tutorial_vote", "want": False})
        lob1 = ws1.receive_json(); lob2 = ws2.receive_json()
        assert lob1["tutorial_votes"] == 0 and lob1["tutorial_enabled"] is False


def test_tutorial_cognitive_load_budget_and_zero_legacy_strings():
    """All 13 steps must satisfy strict cognitive-load ceilings and zero legacy Meridian/train strings."""
    assert len(_STEPS) == 13
    assert len(_BEATS) == 13
    legacy = re.compile(
        r"\b(DRAGNET|GEIGER|PASSPORT|SHAKEDOWN|WARRANT|HANDLER|MAGNET|POISON|TERMS|CONDUCTOR|TRAIN|MERIDIAN|PAPERS|MANIFEST)\b",
        re.I,
    )
    for idx in range(1, 14):
        st = _STEPS[idx]
        assert "\n" not in st["cue"]
        assert "\n" not in st["reward_msg"]
        assert len(st["cue"]) <= 65, f"Step {idx} cue too long: {st['cue']!r}"
        assert len(st["reward_msg"]) <= 65, f"Step {idx} reward too long: {st['reward_msg']!r}"
        assert not legacy.search(st["cue"]), f"Legacy string in step {idx} cue: {st['cue']!r}"
        assert not legacy.search(st["reward_msg"]), f"Legacy string in step {idx} reward: {st['reward_msg']!r}"


def test_solo_tutorial_all_13_steps_to_clean_real_match():
    """Walk through ALL 13 interactive hands-on micro-steps on the real engine -> clean real match."""
    client = TestClient(app)
    p1 = _pid("S", "K", 3)
    code = "TUT13"

    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": code, "pid": p1})
        ws.receive_json(); ws.receive_json()
        ws.send_json({"type": "tutorial_vote", "want": True})
        assert ws.receive_json()["tutorial_enabled"] is True
        ws.send_json({"type": "ready", "on": True})
        ws.receive_json()
        ws.send_json({"type": "start"})
        v = ws.receive_json()

        # Step 1: inspect_self (client_ack)
        assert v["tutorial"]["active"] is True
        assert v["tutorial"]["step"] == 1
        assert v["tutorial"]["total_steps"] == 13
        assert v["tutorial"]["step_id"] == "inspect_self"
        assert v["tutorial"]["suppress_timer"] is True
        assert not storage.session_path(code).exists()

        ws.send_json({"type": "tutorial_ack", "step_id": "inspect_self", "step": 1})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 2
        assert v["tutorial"]["step_id"] == "inspect_chamber"
        assert v["tutorial"]["last_reward"]

        # Step 2: inspect_chamber (client_ack)
        ws.send_json({"type": "tutorial_ack", "step_id": "inspect_chamber", "step": 2})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 3
        assert v["tutorial"]["step_id"] == "open_move"

        # Step 3: open_move (client_ack)
        ws.send_json({"type": "tutorial_ack", "step_id": "open_move", "step": 3})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 4
        assert v["tutorial"]["step_id"] == "shoot_self_blank"

        # Step 4: shoot_self_blank -> real BLANK shot + Bonus Turn
        self_shoot = next(a for a in v["legal"] if a["kind"] == "shoot" and a["target"] == v["you"])
        ws.send_json({"type": "action", "i": self_shoot["i"]})
        v = ws.receive_json()
        shot_ev = next(e for e in v["events"] if e["type"] == "shot")
        assert shot_ev["bullet"] == "BLANK"
        assert v["tutorial"]["step"] == 5
        assert v["tutorial"]["step_id"] == "open_relics"

        # Step 5: open_relics (client_ack)
        ws.send_json({"type": "tutorial_ack", "step_id": "open_relics", "step": 5})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 6
        assert v["tutorial"]["step_id"] == "cast_omen"

        # Step 6: cast_omen (GEIGER) -> private scan populated
        omen_act = next(a for a in v["legal"] if a["kind"] == "item" and a["item"] == "GEIGER")
        ws.send_json({"type": "action", "i": omen_act["i"]})
        v = ws.receive_json()
        assert v["scan"] is not None
        assert v["tutorial"]["step"] == 7
        assert v["tutorial"]["step_id"] == "arm_venom"

        # Step 7: arm_venom (POISON) -> poison_armed True
        venom_act = next(a for a in v["legal"] if a["kind"] == "item" and a["item"] == "POISON")
        ws.send_json({"type": "action", "i": venom_act["i"]})
        v = ws.receive_json()
        assert v["poison_armed"] is True
        assert v["tutorial"]["step"] == 8
        assert v["tutorial"]["step_id"] == "shoot_enemy_live"

        # Step 8: shoot_enemy_live -> real LIVE shot on enemy
        my_team = next(p["team"] for p in v["players"] if p["id"] == v["you"])
        enemy_id = next(p["id"] for p in v["players"] if p["alive"] and p["team"] != my_team)
        enemy_shoot = next(a for a in v["legal"] if a["kind"] == "shoot" and a["target"] == enemy_id)
        ws.send_json({"type": "action", "i": enemy_shoot["i"]})
        v = ws.receive_json()
        shot_ev2 = next(e for e in v["events"] if e["type"] == "shot")
        assert shot_ev2["bullet"] == "LIVE"
        assert v["tutorial"]["step"] == 9
        assert v["tutorial"]["step_id"] == "offer_ally"
        assert v["phase"] == "talk"

        # Step 9: premature proceed is blocked!
        ws.send_json({"type": "proceed"})
        err = ws.receive_json()
        assert err["type"] == "error"

        # Step 9: send private OFFER to living ally -> advances to Step 10 in decision phase
        ally_id = v["tutorial"]["target_meta"]["ally_id"]
        assert ally_id is not None
        ws.send_json({"type": "trade_offer", "to": ally_id, "give": ["MAGNET"], "want": []})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 10
        assert v["tutorial"]["step_id"] == "convert_soul"
        assert v["phase"] == "decision"

        # Step 10: convert_soul -> pay >= 5 pts to flip an enemy
        flip_act = next(a for a in v["legal"] if a["kind"] == "flip")
        pay_items = _pick_payment(v["your_hand"], flip_act["cost"])
        ws.send_json({"type": "flip", "target": flip_act["target"], "items": pay_items})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 11
        assert v["tutorial"]["step_id"] == "pay_toll"
        assert v["phase"] == "tax"

        # Step 11: pay_toll -> all 3 tiers legal, settle Tier 6
        tiers = {a["tier"] for a in v["legal"] if a["kind"] == "tax"}
        assert tiers == {0, 4, 6}
        pay6 = _pick_payment(v["your_hand"], 6)
        ws.send_json({"type": "tax", "tier": 6, "items": pay6})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 12
        assert v["tutorial"]["step_id"] == "cast_rite"

        # Step 12: cast_rite (VISION / DRAGNET) -> advances to Step 13 completion handoff
        ws.send_json({"type": "special", "kind": "DRAGNET"})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 13
        assert v["tutorial"]["step_id"] == "complete_handoff"
        assert v["tutorial"]["advance_mode"] == "handoff"
        old_tut_gen = v["gen"]
        assert not storage.session_path(code).exists()

        # Step 13: ENTER REAL WAGER (tutorial_next) -> clean real Room with strictly higher gen
        ws.send_json({"type": "tutorial_next"})
        real_v = ws.receive_json()
        assert real_v["type"] == "view"
        assert real_v.get("tutorial") is None
        assert real_v["gen"] > old_tut_gen
        assert any(e.get("type") == "tutorial_done" for e in real_v.get("events", []))

    lb = server.LOBBIES[code]
    assert lb.in_tutorial is False
    assert type(lb.room) is Room
    _assert_clean_session_jsonl(code)


def test_tutorial_step12_inquest_branch_waits_for_warrant_take():
    """In Step 12, casting INQUEST (WARRANT) waits for warrant_take before advancing to Step 13."""
    client = TestClient(app)
    p1 = _pid("I", "Q", 2)
    code = "INQ12"
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": code, "pid": p1})
        ws.receive_json(); ws.receive_json()
        ws.send_json({"type": "tutorial_vote", "want": True})
        ws.receive_json()
        ws.send_json({"type": "ready", "on": True})
        ws.receive_json()
        ws.send_json({"type": "start"})
        v = ws.receive_json()
        # Advance to Step 12 directly via server tutorial_next
        for _ in range(11):
            ws.send_json({"type": "tutorial_next"})
            v = ws.receive_json()
        assert v["tutorial"]["step"] == 12
        target_id = v["tutorial"]["target_meta"]["enemy_id"]
        ws.send_json({"type": "special", "kind": "WARRANT", "target": target_id})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 12
        assert v["warrant_pick"] is not None
        ws.send_json({"type": "warrant_take", "name": ""})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 13


def test_tutorial_ack_security_idempotency_and_multi_human_guards():
    """Hostile WS probes: out-of-order ACK, engine-step ACK, non-lead ACK, non-host skip all return error."""
    client = TestClient(app)
    p1 = _pid("H", "O", 0)
    p2 = _pid("G", "U", 1)
    code = "SEC13"
    with client.websocket_connect("/ws") as ws1, client.websocket_connect("/ws") as ws2:
        ws1.send_json({"type": "join", "code": code, "pid": p1})
        ws1.receive_json(); ws1.receive_json()
        ws2.send_json({"type": "join", "code": code, "pid": p2})
        ws2.receive_json(); ws1.receive_json(); ws2.receive_json()
        ws1.send_json({"type": "tutorial_vote", "want": True})
        ws1.receive_json(); ws2.receive_json()
        ws1.send_json({"type": "ready", "on": True})
        ws1.receive_json(); ws2.receive_json()
        ws2.send_json({"type": "ready", "on": True})
        ws1.receive_json(); ws2.receive_json()
        ws1.send_json({"type": "start"})
        v1 = ws1.receive_json()
        v2 = ws2.receive_json()
        assert v1["tutorial"]["is_lead"] is True
        assert v2["tutorial"]["is_lead"] is False

        # Wrong step_id rejected
        ws1.send_json({"type": "tutorial_ack", "step_id": "inspect_chamber", "step": 1})
        assert ws1.receive_json()["type"] == "error"

        # Non-lead ACK rejected
        ws2.send_json({"type": "tutorial_ack", "step_id": "inspect_self", "step": 1})
        assert ws2.receive_json()["type"] == "error"

        # Non-host skip rejected
        ws2.send_json({"type": "tutorial_skip"})
        assert ws2.receive_json()["type"] == "error"

        # Post-start tutorial_vote rejected
        ws1.send_json({"type": "tutorial_vote", "want": False})
        assert ws1.receive_json()["type"] == "error"

        # Advance to Step 4 (server_action) -> tutorial_ack must be rejected!
        for sid, st in [("inspect_self", 1), ("inspect_chamber", 2), ("open_move", 3)]:
            ws1.send_json({"type": "tutorial_ack", "step_id": sid, "step": st})
            v1 = ws1.receive_json(); v2 = ws2.receive_json()
        assert v1["tutorial"]["step"] == 4
        ws1.send_json({"type": "tutorial_ack", "step_id": "shoot_self_blank", "step": 4})
        assert ws1.receive_json()["type"] == "error"

        # Duplicate stale ACK rejected
        ws1.send_json({"type": "tutorial_ack", "step_id": "open_move", "step": 3})
        assert ws1.receive_json()["type"] == "error"

        # Host skip transitions cleanly with monotonic gen
        old_gen = v1["gen"]
        ws1.send_json({"type": "tutorial_skip"})
        r1 = ws1.receive_json(); r2 = ws2.receive_json()
        assert r1.get("tutorial") is None and r2.get("tutorial") is None
        assert r1["gen"] > old_gen

    _assert_clean_session_jsonl(code)


def test_tutorial_skip_and_solo_leave_cleanup():
    """Solo leave mid-tutorial cleans up lobby without writing .jsonl."""
    client = TestClient(app)
    p1 = _pid("L", "V", 4)
    code = "LVTUT"
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": code, "pid": p1})
        ws.receive_json(); ws.receive_json()
        ws.send_json({"type": "tutorial_vote", "want": True})
        ws.receive_json()
        ws.send_json({"type": "ready", "on": True})
        ws.receive_json()
        ws.send_json({"type": "start"})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 1
        ws.send_json({"type": "leave_match"})
        msg = ws.receive_json()
        assert msg["type"] == "left"
    assert not storage.session_path(code).exists()
    assert code not in server.LOBBIES


@pytest.mark.parametrize("step_num", list(range(1, 14)))
def test_tutorial_each_step_metadata_and_preconditions(step_num):
    """Every single one of the 13 steps has valid metadata, non-empty cue/reward, and legal setup."""
    room = TutorialRoom(human_seats={0}, n_players=5, seed=777)
    if step_num > 1:
        room._transition_to(step_num, reward_from_step=step_num - 1)
    v = room.view(0)
    t = v["tutorial"]
    assert t["active"] is True
    assert t["step"] == step_num
    assert t["total_steps"] == 13
    assert t["suppress_timer"] is True
    assert t["is_lead"] is True
    assert 8 <= len(t["cue"]) <= 65
    assert 8 <= len(t["reward_msg"]) <= 65
    assert t["target_meta"]["self_id"] == 0
    assert t["target_meta"]["ally_id"] is not None
    assert t["target_meta"]["enemy_id"] is not None
