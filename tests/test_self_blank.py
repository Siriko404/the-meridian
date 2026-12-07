import json

from social_roulette.engine.actions import Shoot
from social_roulette.engine.constants import (
    Bullet,
    ITEM_TABLE,
    Item,
    MAX_PER_TYPE,
    MAX_TOTAL,
    Team,
)
from social_roulette.engine.engine import take_shot
from social_roulette.engine.rng import SeededRng
from social_roulette.engine.shooting import resolve_shot
from social_roulette.engine.state import (
    Chamber,
    GameState,
    Player,
    inventory_total,
    player_by_id,
)
from social_roulette.online.room import Room


def _mkstate(bullets, seed=0, **kw):
    players = [
        Player(i, Team.RED if i == 0 else Team.BLUE, 3, True, {}, set(), False, False)
        for i in range(2)
    ]
    s = GameState(
        players=players,
        order=[0, 1],
        current_id=0,
        chamber=Chamber(list(bullets), 0),
        rng=SeededRng(seed),
    )
    for k, v in kw.items():
        setattr(s, k, v)
    return s


def _clockroom(human_seats=None, seed=7):
    t = [1000.0]
    seats = {0, 1, 2, 3, 4} if human_seats is None else set(human_seats)
    return Room(human_seats=seats, seed=seed, now_fn=lambda: t[0]), t


def test_self_blank_grants_bonus_and_draws_one_seeded_relic():
    seed = 42
    expected_item = ITEM_TABLE[SeededRng(seed).randint(1, 6)]
    s = _mkstate([Bullet.BLANK, Bullet.LIVE], seed=seed)

    ev = resolve_shot(s, 0, 0)

    assert ev["bullet"] == Bullet.BLANK
    assert ev["damage"] == 0
    assert s.bonus_pending is True
    assert ev["self_blank_draw"] == {"attempted": expected_item, "received": expected_item}
    assert s.players[0].inventory == {expected_item: 1}
    assert inventory_total(s.players[0]) == 1

    # End-to-end via take_shot: keeps turn on shooter and keeps self_blank_draw separate from reload draws
    s2 = _mkstate([Bullet.BLANK, Bullet.LIVE], seed=seed)
    ev2 = take_shot(s2, 0, 0)
    assert s2.current_id == 0
    assert s2.bonus_pending is True
    assert ev2["self_blank_draw"] == {"attempted": expected_item, "received": expected_item}
    assert "draws" not in ev2
    assert s2.players[0].inventory == {expected_item: 1}


def test_self_blank_respects_max_total_hand_cap():
    s = _mkstate([Bullet.BLANK, Bullet.LIVE], seed=5)
    full_hand = {Item.MAGNET: 3, Item.POISON: 3, Item.PASSPORT: 2}
    assert sum(full_hand.values()) == MAX_TOTAL
    s.players[0].inventory = dict(full_hand)

    ev = resolve_shot(s, 0, 0)

    assert s.bonus_pending is True
    assert ev["self_blank_draw"]["attempted"] in ITEM_TABLE.values()
    assert ev["self_blank_draw"]["received"] is None
    assert s.players[0].inventory == full_hand
    assert inventory_total(s.players[0]) == MAX_TOTAL


def test_self_blank_respects_max_per_type_cap():
    seed = 11
    rolled_item = ITEM_TABLE[SeededRng(seed).randint(1, 6)]
    s = _mkstate([Bullet.BLANK, Bullet.LIVE], seed=seed)
    s.players[0].inventory = {rolled_item: MAX_PER_TYPE}

    ev = resolve_shot(s, 0, 0)

    assert s.bonus_pending is True
    assert ev["self_blank_draw"] == {"attempted": rolled_item, "received": None}
    assert s.players[0].inventory == {rolled_item: MAX_PER_TYPE}


def test_shooting_other_with_blank_draws_zero_relics_zero_rng_and_passes_turn():
    s = _mkstate([Bullet.BLANK, Bullet.LIVE], seed=9)
    rng_before = s.rng._r.getstate()

    ev = take_shot(s, 0, 1)

    assert ev["bullet"] == Bullet.BLANK
    assert ev["damage"] == 0
    assert ev["self_blank_draw"] is None
    assert s.bonus_pending is False
    assert s.players[0].inventory == {}
    assert s.players[1].inventory == {}
    assert s.rng._r.getstate() == rng_before
    assert s.current_id == 1


def test_self_live_deals_damage_draws_zero_relics_and_zero_rng():
    s = _mkstate([Bullet.LIVE, Bullet.BLANK], seed=3)
    rng_before = s.rng._r.getstate()

    ev = resolve_shot(s, 0, 0)

    assert ev["bullet"] == Bullet.LIVE
    assert ev["damage"] == 1
    assert s.players[0].cover == 2
    assert s.bonus_pending is False
    assert ev["self_blank_draw"] is None
    assert s.players[0].inventory == {}
    assert s.rng._r.getstate() == rng_before


def test_online_room_self_blank_privacy_and_shooter_only_visibility():
    r, _ = _clockroom(seed=7)
    seat = r.current
    bystanders = [s for s in range(5) if s != seat]

    r.proceed(seat)
    assert r.phase == "decision"

    # Force a non-reloading BLANK followed by LIVE so reload does not mask item_counts privacy
    r.state.chamber = Chamber([Bullet.BLANK, Bullet.LIVE], 0)
    shooter = player_by_id(r.state, seat)
    shooter.inventory = {Item.MAGNET: 1}
    r.public_item_counts = r._snapshot_item_counts()

    hand_before = dict(r.view(seat)["your_hand"])
    counts_before = {b: dict(r.view(b)["item_counts"]) for b in bystanders}

    shoot_self_i = next(
        a["i"] for a in r.view(seat)["legal"]
        if a["kind"] == "shoot" and a["target"] == seat
    )
    r.apply(seat, shoot_self_i)

    # 1. Public shot wire event strictly carries ONLY public keys (zero Relic identity)
    pub_shots = [e for e in r.last_events if e["type"] == "shot"]
    assert len(pub_shots) == 1
    assert set(pub_shots[0].keys()) == {"type", "actor", "target", "bullet", "damage", "killed"}
    assert pub_shots[0]["actor"] == seat and pub_shots[0]["target"] == seat
    assert pub_shots[0]["bullet"] == "BLANK"

    # 2. Shooter sees the drawn Relic in view["your_hand"] and receives private self_blank_draw note
    shooter_events = r.events_for(seat)
    sbd_notes = [e for e in shooter_events if e.get("type") == "self_blank_draw"]
    assert len(sbd_notes) == 1
    drawn_name = sbd_notes[0]["item"]
    assert sbd_notes[0]["received"] is True
    assert drawn_name in {it.name for it in Item}

    hand_after = r.view(seat)["your_hand"]
    assert sum(hand_after.values()) == sum(hand_before.values()) + 1
    assert hand_after.get(drawn_name, 0) == hand_before.get(drawn_name, 0) + 1

    # 3. Bystanders NEVER see self_blank_draw, NEVER see the Relic name in events,
    #    and NEVER see a live item_counts diff before reload.
    for b in bystanders:
        b_events = r.events_for(b)
        assert not any(e.get("type") == "self_blank_draw" for e in b_events)
        b_shot = [e for e in b_events if e.get("type") == "shot"][0]
        assert set(b_shot.keys()) == {"type", "actor", "target", "bullet", "damage", "killed"}
        events_blob = json.dumps(b_events)
        assert "self_blank_draw" not in events_blob
        assert drawn_name not in events_blob

        b_view = r.view(b)
        assert b_view["item_counts"] == counts_before[b]
        for pl in b_view["players"]:
            assert "inventory" not in pl and "hand" not in pl


def test_online_room_self_blank_full_hand_private_notice_received_false():
    r, _ = _clockroom(seed=13)
    seat = r.current
    bystander = next(s for s in range(5) if s != seat)

    r.proceed(seat)
    r.state.chamber = Chamber([Bullet.BLANK, Bullet.LIVE], 0)
    shooter = player_by_id(r.state, seat)
    shooter.inventory = {Item.MAGNET: 3, Item.POISON: 3, Item.PASSPORT: 2}
    hand_before = dict(r.view(seat)["your_hand"])

    shoot_self_i = next(
        a["i"] for a in r.view(seat)["legal"]
        if a["kind"] == "shoot" and a["target"] == seat
    )
    r.apply(seat, shoot_self_i)

    assert r.view(seat)["your_hand"] == hand_before
    sbd_notes = [e for e in r.events_for(seat) if e.get("type") == "self_blank_draw"]
    assert len(sbd_notes) == 1
    assert sbd_notes[0]["received"] is False
    assert sbd_notes[0]["item"] in {it.name for it in Item}
    assert not any(e.get("type") == "self_blank_draw" for e in r.events_for(bystander))


def test_online_room_public_item_counts_snapshot_roundtrip():
    r, t = _clockroom(seed=19)
    snap = r.to_dict()
    assert "public_item_counts" in snap

    restored = Room.from_dict(snap, now_fn=lambda: t[0])
    assert restored.public_item_counts == r.public_item_counts

    # Legacy snapshot without public_item_counts falls back cleanly
    legacy = dict(snap)
    legacy.pop("public_item_counts", None)
    restored_legacy = Room.from_dict(legacy, now_fn=lambda: t[0])
    assert restored_legacy.public_item_counts == restored_legacy._snapshot_item_counts()


def test_online_room_bot_self_blank_emits_no_private_note():
    r, t = _clockroom(human_seats={0}, seed=23)
    bot_seat = next(s for s in range(5) if r.is_bot(s))
    r.state.current_id = bot_seat
    r.phase = "aiming"
    r.pending_bot_shot = (bot_seat, bot_seat)
    r.phase_ends_at = t[0] + 5.0
    r.state.chamber = Chamber([Bullet.BLANK, Bullet.LIVE], 0)

    t[0] = r.phase_ends_at + 0.1
    assert r.on_deadline() is True

    for s in range(5):
        assert not any(e.get("type") == "self_blank_draw" for e in r.events_for(s))
