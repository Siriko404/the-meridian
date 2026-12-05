"""Tests for zero-friction Soul Mark auth, Render-redeploy recovery, and room-exit flows."""
import pytest
from fastapi.testclient import TestClient

from social_roulette.online import server, storage


@pytest.fixture(autouse=True)
def isolated_store(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "DATA_DIR", tmp_path)
    server.PROFILES.clear()
    server.LOBBIES.clear()
    server._HITS.clear()
    return tmp_path


def test_mark_create_and_redeploy_reclaim():
    client = TestClient(server.app)
    r = client.post("/mark", json={"fi": "S", "li": "K", "portrait": 5})
    assert r.status_code == 200
    prof = r.json()
    pid = prof["pid"]
    assert prof["initials"] == "S.K." and prof["portrait"] == 5

    # Simulate Render ephemeral disk wipe
    server.PROFILES.clear()
    (storage.DATA_DIR / "profiles.jsonl").unlink()

    # Client transparently re-registers with preferred_pid -> keeps exact same pid
    r2 = client.post("/mark", json={"fi": "S", "li": "K", "portrait": 5, "pid": pid})
    assert r2.status_code == 200
    assert r2.json()["pid"] == pid

    # Another caller CANNOT overwrite an already-existing pid
    r3 = client.post("/mark", json={"fi": "A", "li": "B", "portrait": 2, "pid": pid})
    assert r3.status_code == 200
    assert r3.json()["pid"] != pid
    assert server.PROFILES[pid]["initials"] == "S.K."


def test_mark_patch_updates_initials_and_portrait():
    client = TestClient(server.app)
    r = client.post("/mark", json={"fi": "S", "li": "K", "portrait": 1})
    pid = r.json()["pid"]

    r2 = client.patch("/mark", json={"pid": pid, "fi": "M", "li": "R", "portrait": 9})
    assert r2.status_code == 200
    body = r2.json()
    assert body["pid"] == pid and body["initials"] == "M.R." and body["portrait"] == 9
    assert storage.load_profiles()[pid]["initials"] == "M.R."
    assert storage.load_profiles()[pid]["portrait"] == 9


def test_ws_join_unknown_pid_returns_mark_not_found_code():
    client = TestClient(server.app)
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": "ABCD", "pid": "X-9999"})
        msg = ws.receive_json()
        assert msg["type"] == "error"
        assert msg["code"] == "MARK_NOT_FOUND"


def test_ws_join_create_false_does_not_spawn_ghost_lobby():
    client = TestClient(server.app)
    pid = client.post("/mark", json={"fi": "S", "li": "K", "portrait": 0}).json()["pid"]
    with client.websocket_connect("/ws") as ws:
        ws.send_json({"type": "join", "code": "NOPE", "pid": pid, "create": False})
        msg = ws.receive_json()
        assert msg["type"] == "error"
        assert msg["code"] == "TABLE_NOT_FOUND"
    assert "NOPE" not in server.LOBBIES


def test_ws_leave_lobby_promotes_host_and_cleans_empty():
    client = TestClient(server.app)
    p1 = client.post("/mark", json={"fi": "A", "li": "A", "portrait": 0}).json()["pid"]
    p2 = client.post("/mark", json={"fi": "B", "li": "B", "portrait": 1}).json()["pid"]

    with client.websocket_connect("/ws") as ws1, client.websocket_connect("/ws") as ws2:
        ws1.send_json({"type": "join", "code": "TBL1", "pid": p1})
        assert ws1.receive_json()["type"] == "joined"
        assert ws1.receive_json()["type"] == "lobby"

        ws2.send_json({"type": "join", "code": "TBL1", "pid": p2})
        assert ws2.receive_json()["type"] == "joined"
        assert ws1.receive_json()["type"] == "lobby"
        assert ws2.receive_json()["type"] == "lobby"

        # Host leaves cleanly -> p2 promoted to host
        ws1.send_json({"type": "leave"})
        assert ws1.receive_json() == {"type": "left", "code": "TBL1"}
        lob = ws2.receive_json()
        assert lob["type"] == "lobby" and lob["host"] is True and len(lob["members"]) == 1

        # Last member leaves -> lobby removed
        ws2.send_json({"type": "leave"})
        assert ws2.receive_json() == {"type": "left", "code": "TBL1"}
    assert "TBL1" not in server.LOBBIES


def test_ws_host_kick_and_disband():
    client = TestClient(server.app)
    p1 = client.post("/mark", json={"fi": "A", "li": "A", "portrait": 0}).json()["pid"]
    p2 = client.post("/mark", json={"fi": "B", "li": "B", "portrait": 1}).json()["pid"]

    with client.websocket_connect("/ws") as ws1, client.websocket_connect("/ws") as ws2:
        ws1.send_json({"type": "join", "code": "TBL2", "pid": p1})
        ws1.receive_json(); ws1.receive_json()
        ws2.send_json({"type": "join", "code": "TBL2", "pid": p2})
        ws2.receive_json(); ws1.receive_json(); ws2.receive_json()

        # Host kicks guest idx=1
        ws1.send_json({"type": "kick", "idx": 1})
        assert ws2.receive_json() == {"type": "kicked", "code": "TBL2"}
        lob = ws1.receive_json()
        assert lob["type"] == "lobby" and len(lob["members"]) == 1

        # Host disbands table
        ws1.send_json({"type": "disband"})
        assert ws1.receive_json() == {"type": "disbanded", "code": "TBL2"}
    assert "TBL2" not in server.LOBBIES


def test_ws_leave_match_hands_seat_to_shade_without_hold():
    client = TestClient(server.app)
    p1 = client.post("/mark", json={"fi": "A", "li": "A", "portrait": 0}).json()["pid"]
    p2 = client.post("/mark", json={"fi": "B", "li": "B", "portrait": 1}).json()["pid"]

    with client.websocket_connect("/ws") as ws1, client.websocket_connect("/ws") as ws2:
        ws1.send_json({"type": "join", "code": "TBL3", "pid": p1})
        ws1.receive_json(); ws1.receive_json()
        ws2.send_json({"type": "join", "code": "TBL3", "pid": p2})
        ws2.receive_json(); ws1.receive_json(); ws2.receive_json()

        ws1.send_json({"type": "ready", "on": True})
        ws1.receive_json(); ws2.receive_json()
        ws2.send_json({"type": "ready", "on": True})
        ws1.receive_json(); ws2.receive_json()

        ws1.send_json({"type": "start"})
        v1 = ws1.receive_json()
        v2 = ws2.receive_json()
        assert v1["type"] == "view" and v2["type"] == "view"

        # Player 1 leaves active match -> handed to Shade bot, NO 5-minute hold!
        ws1.send_json({"type": "leave_match"})
        assert ws1.receive_json() == {"type": "left", "code": "TBL3"}
        v2_after = ws2.receive_json()
        assert v2_after["type"] == "view"
        lb = server.LOBBIES["TBL3"]
        assert lb.room.held_since is None
        assert 0 not in lb.room.human
        assert 0 in lb.house_seats
