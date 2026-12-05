from .state import living_players, player_by_id


def teams_active(state):
    liv = living_players(state)
    return len(liv) >= 3 and len({p.team for p in liv}) > 1


def winner(state):
    liv = living_players(state)
    if len(liv) == 1:
        return liv[0].id
    if len(liv) == 0:
        last_actor = getattr(state, "last_actor_id", None)
        return last_actor if last_actor is not None else state.current_id
    return None


def legal_targets(state, shooter_id):
    shooter = player_by_id(state, shooter_id)
    out = [shooter_id]
    for p in living_players(state):
        if p.id == shooter_id or p.id in shooter.immunity_against:
            continue
        if teams_active(state) and p.team == shooter.team:
            continue
        out.append(p.id)
    return out


def next_living_after(order, living, pid):
    n = len(order)
    i = order.index(pid) if pid in order else -1
    for k in range(1, n + 1):
        cand = order[(i + k) % n]
        if cand in living:
            return cand
    return None


def assert_legal_shot(state, shooter_id, target_id):
    if target_id not in legal_targets(state, shooter_id):
        raise ValueError(f"illegal shot {shooter_id}->{target_id}")
