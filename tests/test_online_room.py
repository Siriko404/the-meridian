import pytest
from social_roulette.online.room import Room, IllegalAction
from social_roulette.engine.constants import Item


def test_flip_with_chosen_payment():
    """The player CHOOSES which items pay the flip; the engine only checks the total
    covers the cost. Auto-cheapest would spend the POISON (5); the choice keeps it."""
    r = Room(human_seats={0, 1, 2, 3, 4}, seed=0)
    seat = r.current
    tgt = next(t for t in range(5) if t != seat)
    r.state.players[seat].inventory = {Item.MAGNET: 1, Item.SHAKEDOWN: 1, Item.POISON: 1}
    r.proceed(seat)                                  # flips are decision-only (§4.1) — enter decision
    with pytest.raises(IllegalAction):
        r.flip(seat, tgt, ["MAGNET"])                  # 4 < 5 → rejected, nothing spent
    before = r.state.players[tgt].team
    r.flip(seat, tgt, ["MAGNET", "SHAKEDOWN"])         # 8 ≥ 5, the player's picked items
    assert r.state.players[tgt].team != before
    assert Item.POISON in r.state.players[seat].inventory   # kept — choice honored, not auto-cheapest


def test_all_bots_reaches_winner():
    r = Room(human_seats=set(), seed=0)          # everyone a bot => plays to completion in __init__
    assert r.winner is not None


def test_human_turn_has_legal_and_rejects_bad_input():
    r = Room(human_seats={0, 1, 2, 3, 4}, seed=0)   # all humans, nobody auto-plays
    seat = r.current
    assert len(r.view(seat)["legal"]) > 0
    with pytest.raises(IllegalAction):
        r.apply(seat, 9999)                      # index out of range
    with pytest.raises(IllegalAction):
        r.apply((seat + 1) % 5, 0)               # not that seat's turn


def test_human_goes_first_no_unseen_preplay():
    """The turn starts at the human wherever the shuffle seated them, so nobody plays
    before the first human turn — the opening board shows NO pre-applied state (fixes the
    'stale-looking' immunity) and the human leads the ring (fixes turn-order layout)."""
    r = Room(human_seats={2}, seed=0)
    assert r.current == 2 and r.seating[0] == 2
    v = r.view(2)
    assert v["order"][0] == 2
    assert sorted(p["cover"] for p in v["players"]) == [3, 3, 3, 4, 4]  # nothing shot yet (5p minority +1)
    assert all(p["immune_from"] == [] for p in v["players"])   # no immunity placed unseen


def test_human_action_advances_and_bots_autoplay():
    t = [1000.0]
    r = Room(human_seats={0}, seed=0, now_fn=lambda: t[0])   # seat 0 human, rest bots
    assert r.current == 0 and r.winner is None   # leading bots auto-played in __init__
    for _ in range(800):
        if r.winner is not None:
            break
        if r.phase == "aiming" or r.current != 0:            # C2: bots park at the aiming window
            t[0] = (r.phase_ends_at or t[0]) + 0.1
            r.on_deadline()
            continue
        if r.phase == "tax":
            r.apply(0, 0)                        # index 0 == PayTax(0): sit it out
            continue
        if r.phase == "talk":
            r.proceed(0)                         # index 0 == Shoot(self): talk-illegal, enter decision
        r.apply(0, 0)                            # index 0 == Shoot(self)
    assert r.winner is not None
