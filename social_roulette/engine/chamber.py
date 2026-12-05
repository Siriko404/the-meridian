import math

from .constants import (Bullet, LIVE_FRACTION_MIN, LIVE_FRACTION_MAX,
                        CHAMBER_CAP_MULT, CHAMBER_CAP_FLOOR)
from .state import Chamber


def load_chamber(rng, living_count, max_redos=100):
    cap = max(CHAMBER_CAP_MULT * living_count, CHAMBER_CAP_FLOOR)
    min_live = max(2, math.ceil(0.75 * living_count))
    for _ in range(max_redos):
        total = 0
        live = 0
        while live < min_live:
            d1, d2 = rng.roll_two_dice()
            live += d1
            total += d1 + d2
        if total <= cap and LIVE_FRACTION_MIN <= live / total <= LIVE_FRACTION_MAX:
            bullets = [Bullet.LIVE] * live + [Bullet.BLANK] * (total - live)
            rng.shuffle(bullets)
            return Chamber(bullets=bullets, pos=0)
    # Deterministic in-band fallback (live/total = 0.50, always within [0.30, 0.70] and <= cap)
    live = min_live
    total = min(cap, 2 * live)
    bullets = [Bullet.LIVE] * live + [Bullet.BLANK] * (total - live)
    rng.shuffle(bullets)
    return Chamber(bullets=bullets, pos=0)
