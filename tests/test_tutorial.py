"""Comprehensive test suite for the 10-step Real-Action Interactive Tutorial & lobby opt-in protocol."""
import json
import re

import pytest
from fastapi.testclient import TestClient

from social_roulette.engine.constants import POINT_VALUE, Item
from social_roulette.online import server, storage
from social_roulette.online.room import Room
from social_roulette.online.server import app
from social_roulette.online.tutorial import (
    FORBIDDEN_PASSIVE_TARGETS,
    TutorialRoom,
    _BEATS,
    _STEPS,
)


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


def test_tutorial_zero_fake_clicks_and_cognitive_load_budget():
    """All 10 steps enforce fake_click_steps == 0, strict copy ceilings, and zero legacy strings."""
    assert len(_STEPS) == 10
    assert len(_BEATS) == 10
    legacy = re.compile(
        r"\b(DRAGNET|GEIGER|PASSPORT|SHAKEDOWN|WARRANT|HANDLER|MAGNET|POISON|TERMS|CONDUCTOR|TRAIN|MERIDIAN|PAPERS|MANIFEST|THE EYE)\b",
        re.I,
    )
    fake_click_steps = 0
    for idx in range(1, 11):
        st = _STEPS[idx]
        assert "\n" not in st["cue"]
        assert "\n" not in st["reward_msg"]
        assert len(st["cue"]) <= 65, f"Step {idx} cue too long: {st['cue']!r}"
        assert len(st["reward_msg"]) <= 65, f"Step {idx} reward too long: {st['reward_msg']!r}"
        assert not legacy.search(st["cue"]), f"Legacy/banned string in step {idx} cue: {st['cue']!r}"
        assert not legacy.search(st["reward_msg"]), f"Legacy/banned string in step {idx} reward: {st['reward_msg']!r}"

        # Structural fake_click_steps == 0 check: zero passive/dead canvas targets
        if st["target_canvas_kind"] in FORBIDDEN_PASSIVE_TARGETS:
            fake_click_steps += 1
        if any(p in FORBIDDEN_PASSIVE_TARGETS for p in st.get("sub_path", [])):
            fake_click_steps += 1

        if idx == 1:
            assert st["interaction_kind"] == "coach_button"
            assert st["advance_mode"] == "coach_next"
            assert st["target_selector"] == "#tut-next-btn"
            assert st["target_canvas_kind"] is None
        elif idx == 10:
            assert st["interaction_kind"] == "handoff_button"
            assert st["advance_mode"] == "handoff"
            assert st["target_selector"] == "#tut-enter-real"
            assert st["target_canvas_kind"] is None
        else:
            assert st["interaction_kind"] == "real_action"
            assert st["advance_mode"] == "server_action"
            assert st["target_canvas_kind"] is not None

    assert fake_click_steps == 0


def test_solo_tutorial_all_10_real_action_steps_to_clean_real_match():
    """Walk through ALL 10 real-action tutorial steps end-to-end -> clean real match."""
    client = TestClient(app)
    p1 = _pid("S", "K", 3)
    code = "TUT10"

    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": code, "pid": p1})
        ws.receive_json(); ws.receive_json()
        ws.send_json({"type": "tutorial_vote", "want": True})
        assert ws.receive_json()["tutorial_enabled"] is True
        ws.send_json({"type": "ready", "on": True})
        ws.receive_json()
        ws.send_json({"type": "start"})
        v = ws.receive_json()

        # Step 1: orientation (explicit NEXT button -> coach_next)
        assert v["tutorial"]["active"] is True
        assert v["tutorial"]["step"] == 1
        assert v["tutorial"]["total_steps"] == 10
        assert v["tutorial"]["step_id"] == "orientation"
        assert v["tutorial"]["advance_mode"] == "coach_next"
        assert v["tutorial"]["suppress_timer"] is True
        assert not storage.session_path(code).exists()

        ws.send_json({"type": "tutorial_ack", "step_id": "orientation", "step": 1})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 2
        assert v["tutorial"]["step_id"] == "shoot_self_blank"
        assert v["tutorial"]["last_reward"]

        # Step 2: shoot_self_blank -> real BLANK shot + Bonus Turn
        self_shoot = next(a for a in v["legal"] if a["kind"] == "shoot" and a["target"] == v["you"])
        ws.send_json({"type": "action", "i": self_shoot["i"]})
        v = ws.receive_json()
        shot_ev = next(e for e in v["events"] if e["type"] == "shot")
        assert shot_ev["bullet"] == "BLANK"
        assert v["tutorial"]["step"] == 3
        assert v["tutorial"]["step_id"] == "cast_omen"

        # Step 3: cast_omen (GEIGER) -> real private scan populated
        omen_act = next(a for a in v["legal"] if a["kind"] == "item" and a["item"] == "GEIGER")
        ws.send_json({"type": "action", "i": omen_act["i"]})
        v = ws.receive_json()
        assert v["scan"] is not None
        assert v["scan"]["of"] == 2 and v["scan"]["live"] == 1
        assert v["tutorial"]["step"] == 4
        assert v["tutorial"]["step_id"] == "arm_venom"

        # Step 4: arm_venom (POISON) -> real poison_armed True
        venom_act = next(a for a in v["legal"] if a["kind"] == "item" and a["item"] == "POISON")
        ws.send_json({"type": "action", "i": venom_act["i"]})
        v = ws.receive_json()
        assert v["poison_armed"] is True
        assert v["tutorial"]["step"] == 5
        assert v["tutorial"]["step_id"] == "shoot_enemy_live"

        # Step 5: shoot_enemy_live -> real LIVE shot on enemy drops enemy Grace
        my_team = next(p["team"] for p in v["players"] if p["id"] == v["you"])
        enemy_id = next(p["id"] for p in v["players"] if p["alive"] and p["team"] != my_team)
        enemy_cover_before = next(p["cover"] for p in v["players"] if p["id"] == enemy_id)
        enemy_shoot = next(a for a in v["legal"] if a["kind"] == "shoot" and a["target"] == enemy_id)
        ws.send_json({"type": "action", "i": enemy_shoot["i"]})
        v = ws.receive_json()
        shot_ev2 = next(e for e in v["events"] if e["type"] == "shot")
        assert shot_ev2["bullet"] == "LIVE"
        assert shot_ev2["target"] == enemy_id
        enemy_cover_after = next(p["cover"] for p in v["players"] if p["id"] == enemy_id)
        assert enemy_cover_after < enemy_cover_before or shot_ev2["damage"] >= 1
        assert v["tutorial"]["step"] == 6
        assert v["tutorial"]["step_id"] == "offer_ally"
        assert v["phase"] == "talk"

        # Step 6: premature proceed & empty offer are both blocked!
        ws.send_json({"type": "proceed"})
        assert ws.receive_json()["type"] == "error"
        ally_id = v["tutorial"]["target_meta"]["ally_id"]
        assert ally_id is not None
        ws.send_json({"type": "trade_offer", "to": ally_id, "give": [], "want": []})
        assert ws.receive_json()["type"] == "error"

        # Step 6: send real private OFFER to living ally -> advances to Step 7 in decision phase
        ws.send_json({"type": "trade_offer", "to": ally_id, "give": ["MAGNET"], "want": []})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 7
        assert v["tutorial"]["step_id"] == "convert_soul"
        assert v["phase"] == "decision"

        # Step 7: convert_soul -> real Flip paying >= 5 pts
        flip_act = next(a for a in v["legal"] if a["kind"] == "flip")
        pay_items = _pick_payment(v["your_hand"], flip_act["cost"])
        ws.send_json({"type": "flip", "target": flip_act["target"], "items": pay_items})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 8
        assert v["tutorial"]["step_id"] == "pay_toll"
        assert v["phase"] == "tax"

        # Step 8: pay_toll -> all 3 tiers legal, settle Tier 6
        tiers = {a["tier"] for a in v["legal"] if a["kind"] == "tax"}
        assert tiers == {0, 4, 6}
        pay6 = _pick_payment(v["your_hand"], 6)
        ws.send_json({"type": "tax", "tier": 6, "items": pay6})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 9
        assert v["tutorial"]["step_id"] == "cast_rite"

        # Step 9: cast_rite (flipped VISION / DRAGNET) -> reveals Relics + Rites, stays open until report_close ACK
        ws.send_json({"type": "special", "kind": "DRAGNET"})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 9
        assert v["tutorial"]["advance_mode"] == "report_close"
        assert v["tutorial"]["awaiting_report_close"] is True
        rep = v["dragnet_report"]
        assert rep and all("hand" in entry and "specials" in entry for entry in rep.values())
        assert any(entry["specials"] for entry in rep.values())

        # Closing VISION report advances cleanly to Step 10 completion handoff
        ws.send_json({"type": "tutorial_ack", "step_id": "cast_rite", "step": 9})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 10
        assert v["tutorial"]["step_id"] == "complete_handoff"
        assert v["tutorial"]["advance_mode"] == "handoff"
        old_tut_gen = v["gen"]
        assert not storage.session_path(code).exists()

        # Step 10: ENTER REAL WAGER (tutorial_next) -> clean real Room with strictly higher gen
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


def test_tutorial_step9_inquest_branch_relics_only_and_waits_for_warrant_take():
    """In Step 9, casting flipped INQUEST (WARRANT) shows Relics only, blocks Rites, and advances on warrant_take."""
    client = TestClient(app)
    p1 = _pid("I", "Q", 2)
    code = "INQ09"
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": code, "pid": p1})
        ws.receive_json(); ws.receive_json()
        ws.send_json({"type": "tutorial_vote", "want": True})
        ws.receive_json()
        ws.send_json({"type": "ready", "on": True})
        ws.receive_json()
        ws.send_json({"type": "start"})
        v = ws.receive_json()
        for _ in range(8):
            ws.send_json({"type": "tutorial_next"})
            v = ws.receive_json()
        assert v["tutorial"]["step"] == 9
        target_id = v["tutorial"]["target_meta"]["enemy_id"]
        ws.send_json({"type": "special", "kind": "WARRANT", "target": target_id})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 9
        pick = v["warrant_pick"]
        assert pick is not None and pick["hand"]
        assert "specials" not in pick

        # Rites cannot be stolen via INQUEST
        ws.send_json({"type": "warrant_take", "name": "HANDLER"})
        assert ws.receive_json()["type"] == "error"

        # Taking a real Relic completes Step 9 -> Step 10
        relic_name = next(iter(pick["hand"]))
        ws.send_json({"type": "warrant_take", "name": relic_name})
        v = ws.receive_json()
        assert v["tutorial"]["step"] == 10
        assert v["tutorial"]["step_id"] == "complete_handoff"


@pytest.mark.parametrize("tier", [4, 0])
def test_tutorial_step8_pay4_and_skip_allow_step9_rites(tier):
    """Fix T-01: PAY 4 (shoot-only) or SKIP on Step 8 must clear tax_silent so Step 9 Rites stay legal."""
    room = TutorialRoom(human_seats={0}, n_players=5, seed=777)
    room._transition_to(8, reward_from_step=7)
    v8 = room.view(0)
    items = _pick_payment(v8["your_hand"], tier) if tier > 0 else []
    room.pay_tax(0, tier, items)
    assert room.step == 9
    assert room.state.tax_silent is False
    # VISION (DRAGNET) must succeed cleanly on Step 9
    room.use_special(0, "DRAGNET")
    assert room.awaiting_report_close is True


def test_tutorial_ack_security_idempotency_and_multi_human_guards():
    """Hostile WS probes: wrong step_id, engine-step ACK, non-lead ACK, non-host skip all return error."""
    client = TestClient(app)
    p1 = _pid("H", "O", 0)
    p2 = _pid("G", "U", 1)
    code = "SEC10"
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
        assert v1["tutorial"]["can_control"] is True
        assert v2["tutorial"]["is_lead"] is False
        assert v2["tutorial"]["can_control"] is False

        # Wrong step_id rejected
        ws1.send_json({"type": "tutorial_ack", "step_id": "shoot_self_blank", "step": 1})
        assert ws1.receive_json()["type"] == "error"

        # Non-lead ACK rejected
        ws2.send_json({"type": "tutorial_ack", "step_id": "orientation", "step": 1})
        assert ws2.receive_json()["type"] == "error"

        # Non-host skip rejected
        ws2.send_json({"type": "tutorial_skip"})
        assert ws2.receive_json()["type"] == "error"

        # Post-start tutorial_vote rejected
        ws1.send_json({"type": "tutorial_vote", "want": False})
        assert ws1.receive_json()["type"] == "error"

        # Advance Step 1 -> Step 2 (server_action): tutorial_ack MUST be rejected on real-action steps!
        ws1.send_json({"type": "tutorial_ack", "step_id": "orientation", "step": 1})
        v1 = ws1.receive_json(); v2 = ws2.receive_json()
        assert v1["tutorial"]["step"] == 2
        ws1.send_json({"type": "tutorial_ack", "step_id": "shoot_self_blank", "step": 2})
        assert ws1.receive_json()["type"] == "error"

        # Duplicate stale ACK rejected
        ws1.send_json({"type": "tutorial_ack", "step_id": "orientation", "step": 1})
        assert ws1.receive_json()["type"] == "error"

        # Host skip transitions cleanly with monotonic gen
        old_gen = v1["gen"]
        ws1.send_json({"type": "tutorial_skip"})
        r1 = ws1.receive_json(); r2 = ws2.receive_json()
        assert r1.get("tutorial") is None and r2.get("tutorial") is None
        assert r1["gen"] > old_gen

    _assert_clean_session_jsonl(code)


def test_tutorial_untimed_deadline_and_multi_human_lead_reassignment():
    """Fix T-06: on_deadline() is a no-op and evicting lead reassigns control to remaining human."""
    t = [1000.0]
    room = TutorialRoom(human_seats={0, 1}, n_players=5, seed=777, now_fn=lambda: t[0])
    assert room.lead == 0
    t[0] += 9999.0
    assert room.on_deadline() is False
    room.evict_seats({0})
    assert room.lead == 1
    assert room.view(1)["tutorial"]["is_lead"] is True
    assert room.view(1)["tutorial"]["can_control"] is True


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


@pytest.mark.parametrize("step_num", list(range(1, 11)))
def test_tutorial_each_step_metadata_and_preconditions(step_num):
    """Every single one of the 10 steps has valid metadata, non-empty cue/reward, and legal setup."""
    room = TutorialRoom(human_seats={0}, n_players=5, seed=777)
    if step_num > 1:
        room._transition_to(step_num, reward_from_step=step_num - 1)
    v = room.view(0)
    t = v["tutorial"]
    assert t["active"] is True
    assert t["step"] == step_num
    assert t["total_steps"] == 10
    assert t["suppress_timer"] is True
    assert t["is_lead"] is True
    assert t["target_canvas_kind"] not in FORBIDDEN_PASSIVE_TARGETS
    assert 8 <= len(t["cue"]) <= 65
    assert 8 <= len(t["reward_msg"]) <= 65
    assert t["target_meta"]["self_id"] == 0
    assert t["target_meta"]["ally_id"] is not None
    assert t["target_meta"]["enemy_id"] is not None
