import json
import pytest
from social_roulette.online.room import Room, IllegalAction
from social_roulette.engine.state import player_by_id
from social_roulette.engine.constants import Item


_FORBIDDEN_CHAMBER_VIEW_KEYS = {
    "chamber",
    "bullets",
    "chamber_total",
    "chamber_live",
    "chamber_spent",
    "chamber_remaining",
    "chamber_pos",
}


def clockroom():
    t = [1000.0]
    return Room(human_seats={0, 1, 2, 3, 4}, seed=0, now_fn=lambda: t[0]), t


def test_view_carries_v2_fields():
    r, t = clockroom()
    v = r.view(r.current)
    for k in ("phase", "phase_ends_at", "server_now", "bonus", "extra_turn",
              "poison_armed", "use_counts", "use_limit", "teams_active"):
        assert k in v, k
    assert v["phase"] == "talk" and v["teams_active"] is True
    assert v["use_limit"] == 5                       # cap = living players (×1.0, 2026-07-10)
    me = r.view(r.current)
    assert "flipback_discount" in me


def test_trade_event_public_strips_and_parties_enriched():
    r, t = clockroom()
    seat = r.current
    me = player_by_id(r.state, seat)
    mate = next(p.id for p in r.state.players
                if p.id != seat and p.alive and p.team == me.team)
    bystander = next(p.id for p in r.state.players if p.id not in (seat, mate))
    player_by_id(r.state, seat).inventory = {Item.MAGNET: 1}
    player_by_id(r.state, mate).inventory = {Item.POISON: 1}
    r.trade_offer(seat, mate, ["MAGNET"], ["POISON"])
    r.trade_respond(mate, True)
    pub = [e for e in r.events_for(bystander) if e["type"] == "trade"][0]
    assert "items" not in pub and "give" not in json.dumps(pub)
    mine = [e for e in r.events_for(seat) if e["type"] == "trade"][0]
    assert mine["items"] == {"give": ["MAGNET"], "want": ["POISON"]}


def test_no_foreign_hand_or_bullet_order_in_any_view_or_events():
    r, t = clockroom()

    def sweep():
        for seat in range(5):
            v = r.view(seat)
            assert _FORBIDDEN_CHAMBER_VIEW_KEYS.isdisjoint(v.keys())
            blob = json.dumps({"v": v, "e": r.events_for(seat)})
            assert "bullets" not in blob
            assert "Bullet.LIVE" not in blob and "Bullet.BLANK" not in blob
            # a draw event may only ever carry THIS seat's own refill, never another's
            for e in r.events_for(seat):
                if e.get("type") == "draw":
                    assert set(e.keys()) <= {"type", "you"}

    sweep()
    # Drive the match to completion via deadline auto-shoots: this exercises real
    # reloads (-> draw events), eliminations and phase churn, so the sweep is genuine.
    for _ in range(60):
        if r.winner is not None:
            break
        t[0] = (r.phase_ends_at or t[0]) + 0.1
        r.on_deadline()
        sweep()


def test_magnet_eject_value_only_for_the_ejector():
    r, t = clockroom()
    seat = r.current
    player_by_id(r.state, seat).inventory = {Item.MAGNET: 1}
    i = next(a["i"] for a in r.view(seat)["legal"] if a["kind"] == "item" and a["item"] == "MAGNET")
    r.apply(seat, i)
    mine = [e for e in r.events_for(seat) if e.get("item") == "MAGNET"][0]
    assert mine["you"]["ejected"] in ("LIVE", "BLANK")
    other = next(p for p in range(5) if p != seat)
    theirs = [e for e in r.events_for(other) if e.get("item") == "MAGNET"][0]
    assert "you" not in theirs and "seq" not in theirs and "ejected" not in json.dumps(theirs)


def test_chamber_counts_silent_after_load_and_never_in_seat_view():
    """Chamber counts appear ONLY on transient announce/reload events and never in persistent seat views."""
    r, t = clockroom()
    seat = r.current
    other = next(p for p in range(5) if p != seat)

    # Opening announce carries total/live once
    assert len(r.last_events) == 1 and r.last_events[0]["type"] == "announce"
    assert "total" in r.last_events[0] and "live" in r.last_events[0]
    for s in range(5):
        v = r.view(s)
        assert _FORBIDDEN_CHAMBER_VIEW_KEYS.isdisjoint(v.keys())
        assert "total" not in v and "live" not in v

    # After proceed -> decision, chamber counts vanish completely
    r.proceed(seat)
    assert r.last_events == []
    for s in range(5):
        assert r.events_for(s) == []
        v = r.view(s)
        assert _FORBIDDEN_CHAMBER_VIEW_KEYS.isdisjoint(v.keys())
        assert "total" not in v and "live" not in v

    # Non-reloading shot carries ZERO chamber total/live/spent hints
    if len(r.state.chamber.bullets) - r.state.chamber.pos >= 2:
        shoot_i = next(a["i"] for a in r.view(seat)["legal"] if a["kind"] == "shoot" and a["target"] == seat)
        r.apply(seat, shoot_i)
        if not any(e["type"] == "reload" for e in r.last_events):
            for s in range(5):
                for e in r.events_for(s):
                    assert "total" not in e and "live" not in e and "spent" not in e
                assert _FORBIDDEN_CHAMBER_VIEW_KEYS.isdisjoint(r.view(s).keys())


def test_anonymous_rites_never_leak_caster_to_other_seats():
    """VISION, INQUEST (with/without Relics), and SEIZE must stay strictly anonymous to bystanders."""
    r, t = clockroom()
    seat = r.current
    target = next(p for p in range(5) if p != seat)
    bystander = next(p for p in range(5) if p not in (seat, target))

    # 1. VISION (DRAGNET): Relics + Rites for caster ONLY; zero leak to others; counts reload-batched
    r.use_special(seat, "DRAGNET")
    assert r.last_events == []
    assert "dragnet_report" in r.view(seat)
    assert "hand" in r.view(seat)["dragnet_report"][target]
    assert "specials" in r.view(seat)["dragnet_report"][target]
    for other in (target, bystander):
        v_other = r.view(other)
        assert "dragnet_report" not in v_other
        assert r.events_for(other) == []
        assert v_other["special_counts"]["DRAGNET"] == 5

    # 2. INQUEST (WARRANT) on 0-Relic target holding Rites: consumes cleanly, zero Rite leak, zero bystander trace
    player_by_id(r.state, target).inventory.clear()
    r.use_special(seat, "WARRANT", target)
    assert r.pending_warrant is None and r.state.pending_warrant is None
    assert "warrant_pick" not in r.view(seat)
    caster_notes = [e for e in r.events_for(seat) if e.get("type") == "inquest_empty"]
    victim_notes = [e for e in r.events_for(target) if e.get("type") == "searched"]
    assert len(caster_notes) == 1 and caster_notes[0]["message"] == "No Relics held"
    assert "specials" not in json.dumps(caster_notes[0])
    assert len(victim_notes) == 1 and victim_notes[0]["taken"] is None
    assert "actor" not in victim_notes[0] and "caster" not in victim_notes[0] and "by" not in victim_notes[0]
    assert r.events_for(bystander) == []

    # 3. INQUEST (WARRANT) on Relic-holding target: Relics only, blocks Rite theft, victim never sees caster
    player_by_id(r.state, seat).specials["WARRANT"] = 1
    player_by_id(r.state, target).inventory = {Item.POISON: 1}
    r.use_special(seat, "WARRANT", target)
    pick = r.view(seat)["warrant_pick"]
    assert pick == {"target": target, "hand": {"POISON": 1}}
    assert "specials" not in pick
    assert "warrant_pick" not in r.view(target)
    assert "warrant_pick" not in r.view(bystander)
    with pytest.raises(IllegalAction):
        r.warrant_take(seat, "HANDLER")
    r.warrant_take(seat, "POISON")
    victim_notes = [e for e in r.events_for(target) if e.get("type") == "searched"]
    assert len(victim_notes) == 1 and victim_notes[0]["taken"] == "POISON"
    assert set(victim_notes[0].keys()) == {"type", "taken"}
    assert r.events_for(bystander) == []
    assert r.view(bystander)["special_counts"]["WARRANT"] == 5

    # 4. SEIZE (HANDLER): silent escrow, zero gen bump, zero bystander/victim leak, masked in VISION
    r.proceed(seat)
    gen_before = r.gen
    seize_target = r.view(bystander)["seize_ids"][0]
    r.handler_seize(bystander, seize_target)
    assert r.gen == gen_before
    assert r.last_events == []
    assert r.events_for(seat) == []
    assert r.events_for(target) == []
    assert r.view(seat)["special_counts"]["HANDLER"] == 5
    # Even a subsequent VISION by shooter must mask the escrowed HANDLER (FIX-05)
    player_by_id(r.state, seat).specials["DRAGNET"] = 1
    r.use_special(seat, "DRAGNET")
    assert r.view(seat)["dragnet_report"][bystander]["specials"].get("HANDLER", 0) == 1


def test_private_offers_and_omen_peeks_strictly_viewer_scoped():
    """Pending offers, decline notes, and OMEN (GEIGER) scans are strictly scoped to entitled seats."""
    r, t = clockroom()
    seat = r.current
    me = player_by_id(r.state, seat)
    mate = next(p.id for p in r.state.players if p.id != seat and p.alive and p.team == me.team)
    bystander = next(p.id for p in r.state.players if p.id not in (seat, mate))

    # Pending offer visible ONLY to (from, to)
    r.trade_offer(seat, mate, ["MAGNET"], ["POISON"])
    assert "pending_offer" in r.view(seat)
    assert "pending_offer" in r.view(mate)
    assert "pending_offer" not in r.view(bystander)

    # Decline note visible ONLY to (from, to)
    r.trade_respond(mate, False)
    assert any(e.get("type") == "trade_private" and e.get("kind") == "declined" for e in r.events_for(seat))
    assert any(e.get("type") == "trade_private" and e.get("kind") == "declined" for e in r.events_for(mate))
    assert r.events_for(bystander) == []

    # OMEN (GEIGER) scan visible ONLY to caster, and cleared on MAGNET eject
    player_by_id(r.state, seat).inventory = {Item.GEIGER: 1, Item.MAGNET: 1}
    gi = next(a["i"] for a in r.view(seat)["legal"] if a["kind"] == "item" and a["item"] == "GEIGER")
    r.apply(seat, gi)
    assert r.view(seat)["scan"] is not None
    assert r.view(mate)["scan"] is None
    assert r.view(bystander)["scan"] is None
    pub_ev = [e for e in r.events_for(bystander) if e.get("item") == "GEIGER"][0]
    assert "scan" not in pub_ev and "live" not in pub_ev and "of" not in pub_ev

    mi = next(a["i"] for a in r.view(seat)["legal"] if a["kind"] == "item" and a["item"] == "MAGNET")
    r.apply(seat, mi)
    assert r.view(seat)["scan"] is None
