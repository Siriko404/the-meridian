"""Async FastAPI bullet around the sync Room core.

One asyncio.Lock per room serializes all mutations of that room's Room object
(no two client messages mutate one GameState concurrently). A human that drops
leaves an empty seat; reconnect with the same token reclaims the seat.
"""
import asyncio
import hashlib
import json
import os
import re
import secrets
import time
from collections import defaultdict, deque

from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from social_roulette.online import storage
from social_roulette.online.room import Room, IllegalAction

app = FastAPI()
HERE = os.path.dirname(__file__)
STATIC = os.path.join(HERE, "static")
app.mount("/static", StaticFiles(directory=STATIC), name="static")   # logo + shared UI assets

PROFILES = storage.load_profiles()          # papers, hot in memory; storage owns the file

CODE_RE = re.compile(r"[A-Z0-9]{3,12}")     # a car code is shown to players and names a file
MAX_FEED = 100
_WS_ERRS = (IllegalAction, ValueError, KeyError, TypeError, StopIteration, IndexError)

# ---- abuse limits (the papers number is the only credential, so guessing it and filling the disk are both capped) ----
_HITS = defaultdict(deque)


def _allow(key, limit, window, now=None):
    now = time.time() if now is None else now
    q = _HITS[key]
    while q and q[0] <= now - window:
        q.popleft()
    if len(q) >= limit:
        return False
    q.append(now)
    if len(_HITS) > 20000:                  # forget idle callers
        for k in [k for k, v in _HITS.items() if not v]:
            del _HITS[k]
    return True


def _caller(request):
    client = getattr(request, "client", None)
    return client.host if client and getattr(client, "host", None) else "?"


def _strip_pids(obj):
    if isinstance(obj, dict):
        return {k: _strip_pids(v) for k, v in obj.items() if k != "pid"}
    if isinstance(obj, list):
        return [_strip_pids(v) for v in obj]
    return obj


# ---- identity endpoints (spec 2026-07-11 §2) — pure (status, body) helpers, thin routes ----

def papers_create(fi, li, portrait, preferred_pid=None):
    fi, li = str(fi or "").strip().upper(), str(li or "").strip().upper()
    if not (len(fi) == 1 and fi.isalpha() and len(li) == 1 and li.isalpha()):
        return 400, {"msg": "two letters make a monogram"}
    try:
        portrait = int(portrait)
    except (ValueError, TypeError):
        return 400, {"msg": "papers need a face"}
    if not 0 <= portrait <= 11:
        return 400, {"msg": "papers need a face"}
    cand = str(preferred_pid or "").strip().upper()
    if cand and cand in PROFILES:
        cand = None
    p = storage.create_profile(fi + "." + li + ".", portrait, preferred_pid=cand)
    PROFILES[p["pid"]] = p
    return 200, p


def papers_update(pid, fi, li, portrait):
    pid = str(pid or "").strip().upper()
    if pid not in PROFILES:
        return 404, {"code": "MARK_NOT_FOUND", "msg": "no such mark"}
    fi, li = str(fi or "").strip().upper(), str(li or "").strip().upper()
    if not (len(fi) == 1 and fi.isalpha() and len(li) == 1 and li.isalpha()):
        return 400, {"msg": "two letters make your initials"}
    try:
        portrait = int(portrait)
    except (ValueError, TypeError):
        return 400, {"msg": "choose a face"}
    if not 0 <= portrait <= 11:
        return 400, {"msg": "choose a face"}
    p = storage.update_profile(pid, fi + "." + li + ".", portrait)
    if not p:
        return 404, {"code": "MARK_NOT_FOUND", "msg": "no such mark"}
    PROFILES[pid] = p
    return 200, p


def papers_lookup(fi, li, pid):
    monogram = (str(fi or "").strip().upper() + "." + str(li or "").strip().upper() + ".")
    p = PROFILES.get(str(pid or "").strip().upper())
    if not p or p["initials"] != monogram:
        return 404, {"msg": "no such papers"}
    return 200, p


def journeys(pid):
    # Only what the rejoin list needs. Other members' papers numbers are credentials: never send them.
    found = storage.journeys_for(str(pid or "").strip().upper())
    return 200, {"journeys": [{"code": m.get("code"), "seats": m.get("seats"), "created": m.get("created")}
                              for m in found]}


def record_check(code):
    """The session file names every hand and the bullet order — it opens only
    once the line has ended (spec §4: no mid-game access, ever)."""
    code = str(code or "").strip().upper()
    if not storage.CODE_RE.fullmatch(code):
        return 404, None
    if storage.session_read_meta(code) is None:
        return 404, None
    if not storage.session_is_ended(code):
        return 403, None
    return 200, storage.session_path(code)


class Lobby:
    def __init__(self, code):
        self.code = code
        self.members = []          # list of {"pid","name","portrait","seat","ws","host","ready","tutorial_vote"}
        self.seats = 5             # the conductor's dial, 5-12 (spec §3); bots fill the gap
        self.room = None           # Room once started
        self.in_tutorial = False   # interactive mock-round tutorial active (never persisted)
        self.lock = asyncio.Lock()
        self.deadline_task = None   # pending asyncio task that fires the phase deadline
        self.hold_task = None       # pending 5:00 hold-expiry watcher (spec §4)
        self.house_seats = {}       # seat -> {"name","portrait"} after SEAT THE HOUSE:
                                    # the cover keeps playing, identity never flickers
        self.cold = False           # boot-restored car: release needs the READY VOTE
                                    # (user ruling: "present and vote ready"), not mere presence
        self.abandoned = False      # END THE LINE happened: room is gone, record awaits burn

    def by_pid(self, pid):
        return next((m for m in self.members if m.get("pid") == pid), None)


LOBBIES = {}


def _seed_from(code):
    return int.from_bytes(hashlib.sha256(str(code).encode("utf-8")).digest(), "big") % 1_000_000


async def _send(ws, msg):
    try:
        await ws.send_json(msg)
    except Exception:
        pass


async def _broadcast_end(lb, winner):
    for m in list(lb.members):
        if m["ws"] is not None:
            await _send(m["ws"], {"type": "end", "winner": winner})


async def _deadline(lb, gen):
    if lb.room is None or lb.room.held_since is not None or lb.room.phase_ends_at is None:
        return
    try:
        await asyncio.sleep(max(0.0, lb.room.phase_ends_at - time.time()))
    except asyncio.CancelledError:
        return
    payloads = None
    ended_winner = None
    acted = False
    rearm = False
    async with lb.lock:
        if (lb.room is None or lb.room.gen != gen
                or lb.room.held_since is not None
                or lb.room.phase_ends_at is None):
            return
        try:
            acted = lb.room.on_deadline()
        except Exception:
            return
        if acted:
            payloads = _capture_payloads(lb)
            _persist(lb)
            ended_winner = lb.room.winner
        else:
            rearm = (lb.room.winner is None
                     and lb.room.held_since is None
                     and lb.room.phase_ends_at is not None)
    if acted:
        await _broadcast_views(lb, payloads)
        if ended_winner is not None:
            await _broadcast_end(lb, ended_winner)
    elif rearm:
        # Early wake: asyncio.sleep ran on the loop's MONOTONIC clock but the deadline
        # is WALL clock — skew (or a backward step) can land us here a hair before
        # phase_ends_at. on_deadline() no-oped, gen is unchanged, and nothing else will
        # broadcast — re-arm or the phase timer is dead forever (nobody fined/auto-shot).
        _schedule_deadline(lb)


def _schedule_deadline(lb):
    # Never cancel the currently-running _deadline task (it is about to return on its own);
    # cancelling self would surface CancelledError at the winner end-broadcast and truncate it.
    if lb.deadline_task is not None and lb.deadline_task is not asyncio.current_task():
        lb.deadline_task.cancel()
    lb.deadline_task = None
    if (lb.room is not None and getattr(lb.room, "winner", None) is None
            and getattr(lb.room, "held_since", None) is None
            and getattr(lb.room, "phase_ends_at", None) is not None):
        lb.deadline_task = asyncio.create_task(_deadline(lb, lb.room.gen))


def _persist(lb):
    # Journal the whole room AFTER a mutation, inside the same lock/critical
    # section as _capture_payloads (spec §4: one line per play; the last line
    # restores the game). A winner closes the record with an `ended` line —
    # only then does /session/<code>/record open (the file names every hand).
    if lb.room is None or lb.in_tutorial:
        return
    entry = {"t": time.time(), "gen": lb.room.gen, "snapshot": lb.room.to_dict()}
    if lb.house_seats:
        entry["house_seats"] = {str(k): v for k, v in lb.house_seats.items()}
    storage.session_append(lb.code, entry)
    if lb.room.winner is not None:
        storage.session_append(lb.code, {"ended": lb.room.winner, "t": time.time()})


def _appoint_chooser(lb):
    # the conductor if aboard, else the earliest connected human — the 5:00
    # choice must never wait on someone who is gone (spec §4)
    seated = [m for m in lb.members if m["seat"] is not None and m["ws"] is not None]
    host = next((m for m in seated if m["host"]), None)
    pick = host or (seated[0] if seated else None)
    return pick["seat"] if pick else None


async def _hold_watch(lb, since):
    try:
        await asyncio.sleep(max(0.0, since + Room.HOLD_S - time.time()))
    except asyncio.CancelledError:
        return
    payloads = None
    async with lb.lock:
        if lb.room is None or lb.room.held_since != since or lb.room.hold_expired:
            return                       # held_since is the gen-guard of holds
        lb.room.hold_expired = True
        lb.room.hold_chooser = _appoint_chooser(lb)
        _persist(lb)
        payloads = _capture_payloads(lb, events=False)
    await _broadcast_views(lb, payloads)


async def _sync_hold(lb):
    """Reconcile the hold with who is actually connected (call on every drop and
    rejoin). Enters, refreshes, or releases the hold; broadcasts on change."""
    changed = False
    payloads = None
    async with lb.lock:
        r = lb.room
        if r is None or r.winner is not None:
            return
        missing = sorted(m["seat"] for m in lb.members
                         if m["seat"] is not None and m["ws"] is None
                         and m["seat"] in r.human)
        if missing and r.held_since is None:
            r.hold(missing)
            r.hold_chooser = _appoint_chooser(lb)
            if lb.deadline_task is not None:     # the frozen clock must not fire
                lb.deadline_task.cancel()
                lb.deadline_task = None
            if lb.hold_task is not None:
                lb.hold_task.cancel()
            lb.hold_task = asyncio.create_task(_hold_watch(lb, r.held_since))
            _persist(lb)
            payloads = _capture_payloads(lb, events=False)
            changed = True
        elif missing and r.held_since is not None and set(missing) != r.hold_missing:
            r.hold(missing)                      # another agent left / one came back
            r.hold_chooser = _appoint_chooser(lb)
            _persist(lb)
            payloads = _capture_payloads(lb, events=False)
            changed = True
        elif not missing and r.held_since is not None and lb.cold:
            if r.hold_missing:
                r.hold_missing = set()
                r.hold_chooser = _appoint_chooser(lb)
                _persist(lb)
                payloads = _capture_payloads(lb, events=False)
                changed = True
        elif not missing and r.held_since is not None and not lb.cold:
            r.release()                          # all aboard — 3·2·1 rides the new deadline
            if lb.hold_task is not None:         # (cold cars wait for the READY VOTE instead)
                lb.hold_task.cancel()
                lb.hold_task = None
            _persist(lb)
            payloads = _capture_payloads(lb, events=False)
            changed = True
    if changed:
        await _broadcast_views(lb, payloads)     # release path re-arms the deadline here


async def _depart(lb, me, ws):
    """Disconnect cleanup for ONE closed socket. A phone reload leaves the old
    connection lingering while the new one reclaims the seat — when the stale
    socket finally dies it must not touch the live one (it used to null the
    reclaimed ws and hold the car; the deaf client's talk band froze at 0:30)."""
    action = None
    async with lb.lock:
        if me["ws"] is not ws:
            return                             # stale close — the seat already moved on
        if lb.room is None and not lb.abandoned:
            # pre-departure a leaver steps OFF the manifest (a ghost would jam the
            # ready-all gate); the earliest remaining boarder inherits the whistle
            if me in lb.members:
                lb.members.remove(me)
                if me["host"] and lb.members:
                    lb.members[0]["host"] = True
                if lb.members:
                    action = "lobby"
                else:
                    LOBBIES.pop(lb.code, None)   # empty car returns to the yard
        elif lb.abandoned or (lb.room is not None and lb.room.winner is not None):
            # journey over (verdict or END THE LINE): leaving is departure, not a
            # drop — the record burns when the LAST agent walks away (spec §4)
            if me in lb.members:
                lb.members.remove(me)
            if not any(mm["ws"] is not None for mm in lb.members):
                storage.session_delete(lb.code)
                LOBBIES.pop(lb.code, None)
        else:
            me["ws"] = None        # seat held; the papers reclaim it
            action = "hold"
    if action == "lobby":
        await _lobby_state(lb)
    elif action == "hold":
        await _sync_hold(lb)   # a seated human off the car HOLDS the game (spec §4)


def restore_sessions():
    """Boot restore (spec §4): every unfinished session file becomes a HELD car
    waiting for its humans. Sync + broadcast-free — nobody is connected at boot."""
    try:
        storage.sessions_sweep(7)
    except Exception:
        pass
    for meta in storage.sessions_unfinished():
        try:
            code = meta.get("code")
            if not code:
                continue
            last = storage.session_read_last(code)
            if not last or "snapshot" not in last:
                continue
            lb = Lobby(code)
            lb.seats = meta.get("seats", 5)
            lb.room = Room.from_dict(last["snapshot"])
            lb.house_seats = {int(k): v for k, v in last.get("house_seats", {}).items()}
            lb.members = []
            for mm in meta.get("members", []):
                s = mm.get("seat")
                if s in lb.room.human:
                    lb.members.append({
                        "pid": mm["pid"], "name": mm["initials"],
                        "portrait": mm["portrait"], "seat": s,
                        "ws": None, "host": False, "ready": False,
                        "tutorial_vote": False,
                    })
                elif s is not None and s not in lb.house_seats:
                    lb.house_seats[s] = {"name": mm["initials"], "portrait": mm["portrait"]}
            if lb.members:
                lb.members[0]["host"] = True
            lb.room.hold(set(lb.room.human))
            lb.cold = True
            LOBBIES[lb.code] = lb
        except Exception:
            continue


def _cold_touch(lb):
    # the 5:00 signal clock starts at the FIRST rejoin, not at boot (spec §4)
    if lb.cold and lb.hold_task is None and lb.room is not None:
        lb.room.held_since = time.time()
        lb.room.hold_chooser = _appoint_chooser(lb)
        lb.hold_task = asyncio.create_task(_hold_watch(lb, lb.room.held_since))


async def _try_cold_release(lb):
    """The ready vote: all seated humans aboard AND ready → 3·2·1 → play."""
    changed = False
    payloads = None
    async with lb.lock:
        r = lb.room
        if r is None or not lb.cold:
            return
        seated = [m for m in lb.members if m["seat"] is not None and m["seat"] in r.human]
        if seated and all(m["ws"] is not None and m.get("ready") for m in seated):
            lb.cold = False
            r.release()
            if lb.hold_task is not None:
                lb.hold_task.cancel()
                lb.hold_task = None
            _persist(lb)
            payloads = _capture_payloads(lb, events=False)
            changed = True
    if changed:
        await _broadcast_views(lb, payloads)


async def _apply_hold_choice(lb, seat, kind):
    """The conductor's 5:00 call (spec §4). Returns (error, payloads, ended)."""
    async with lb.lock:
        r = lb.room
        if r is None or not r.hold_expired or seat != r.hold_chooser:
            return "not your call", None, False
        if kind == "bot":
            # SEAT THE HOUSE: the missing seats' covers play on as bots;
            # their papers can no longer reclaim them
            evicted = set(r.hold_missing)
            for s in sorted(evicted):
                r.human.discard(s)
                mm = next((x for x in lb.members if x["seat"] == s), None)
                if mm:
                    lb.house_seats[s] = {"name": mm["name"], "portrait": mm["portrait"]}
                    lb.members.remove(mm)
            if evicted:
                if hasattr(r, "evict_seats"):
                    r.evict_seats(evicted)
                if r.pending_offer is not None and (
                    r.pending_offer.get("from") in evicted or r.pending_offer.get("to") in evicted
                ):
                    r.pending_offer = None
                pw = getattr(r, "pending_warrant", None)
                if pw is not None:
                    owner = pw.get("user") if isinstance(pw, dict) else (
                        pw[0] if isinstance(pw, (tuple, list)) and pw else None)
                    if owner in evicted:
                        r.pending_warrant = None
                spw = getattr(r.state, "pending_warrant", None)
                if spw is not None:
                    sowner = spw[0] if isinstance(spw, (tuple, list)) and spw else (
                        spw.get("user") if isinstance(spw, dict) else None)
                    if sowner in evicted:
                        r.state.pending_warrant = None
            lb.cold = False
            r.release()
            if lb.hold_task is not None:
                lb.hold_task.cancel()
                lb.hold_task = None
            if r.is_bot(r.state.current_id) and r.phase != "aiming":
                r.last_events = []           # the house plays the frozen turn NOW —
                if hasattr(r, "_notes"):
                    r._notes = []
                r._run_bots()                # nobody waits out a dead man's fines
                if hasattr(r, "_drain_skips"):
                    r._drain_skips()
                if hasattr(r, "_derive_extra_turn"):
                    r._derive_extra_turn()
                r._begin_phase_for_current()
                payloads = _capture_payloads(lb)
            else:
                payloads = _capture_payloads(lb, events=False)
            _persist(lb)
            return None, payloads, False
        if kind == "end":
            # END THE LINE: no verdict; the record closes and opens for download
            entry = {"t": time.time(), "gen": r.gen, "snapshot": r.to_dict()}
            if lb.house_seats:
                entry["house_seats"] = {str(k): v for k, v in lb.house_seats.items()}
            if not lb.in_tutorial:
                storage.session_append(lb.code, entry)
                storage.session_append(lb.code, {"ended": "abandoned", "t": time.time()})
            lb.room = None
            lb.in_tutorial = False
            lb.cold = False
            lb.abandoned = True
            if lb.hold_task is not None:
                lb.hold_task.cancel()
                lb.hold_task = None
            if lb.deadline_task is not None:
                lb.deadline_task.cancel()
                lb.deadline_task = None
            return None, None, True
        return "bad payload", None, False


def _roster(lb):
    roster = {m["seat"]: m["name"] for m in lb.members if m["seat"] is not None}
    roster.update({s: g["name"] for s, g in lb.house_seats.items()})    # identity never flickers
    return roster


def _capture_payloads(lb, *, events=True):
    # Snapshot each seat's per-seat delta + view WHILE the room lock is held, so a
    # concurrent handler/deadline cannot mutate the room between sends (I1: per-seat
    # events_for/view were formerly recomputed mid-broadcast, outside any lock, with
    # awaits in between — losing or duplicating deltas). Callers pass this to _broadcast_views.
    return {
        m["seat"]: {
            "events": lb.room.events_for(m["seat"]) if events else [],
            **lb.room.view(m["seat"]),
        }
        for m in lb.members if m["seat"] is not None
    }


def _portraits(lb):
    # Every seat wears a face: humans their chosen frame, bots the UNUSED frames
    # first (collision-free at any fill — spec §5). Pure + deterministic per
    # broadcast: seating and members' picks are fixed once the car departs.
    out = {m["seat"]: m["portrait"] for m in lb.members if m["seat"] is not None}
    out.update({s: g["portrait"] for s, g in lb.house_seats.items()})   # covers play on
    used = set(out.values())
    pool = [f for f in range(12) if f not in used]
    if lb.room is not None:
        for s in getattr(lb.room, "seating", range(lb.seats)):
            if s not in out:
                out[s] = pool.pop(0) if pool else s % 12
    return out


async def _broadcast_views(lb, payloads=None, *, events=True):
    roster = _roster(lb)
    portraits = _portraits(lb)
    vote = None
    if lb.cold and lb.room is not None:      # the ready-vote tally rides the message —
        vote = {"cold": True,                # it is lobby knowledge, not room knowledge
                "ready": {m["seat"]: bool(m.get("ready") and m["ws"] is not None)
                          for m in lb.members if m["seat"] is not None}}
    for m in list(lb.members):
        if m["ws"] is not None and m["seat"] is not None:
            if payloads is not None and m["seat"] in payloads:
                p = payloads[m["seat"]]
            else:
                p = {
                    "events": lb.room.events_for(m["seat"]) if events else [],
                    **lb.room.view(m["seat"]),
                }
            out = {"type": "view", "roster": roster, "portraits": portraits, **p}
            if vote:
                out["hold_vote"] = vote
            await _send(m["ws"], out)
    _schedule_deadline(lb)


async def _finish_tutorial_to_real_match(lb: Lobby):
    payloads = None
    async with lb.lock:
        if not lb.in_tutorial:
            return
        if lb.deadline_task is not None and lb.deadline_task is not asyncio.current_task():
            lb.deadline_task.cancel()
        lb.deadline_task = None
        if lb.hold_task is not None:
            lb.hold_task.cancel()
            lb.hold_task = None
        lb.in_tutorial = False
        lb.house_seats = {}
        for m in lb.members:
            m["tutorial_vote"] = False
        old_gen = getattr(lb.room, "gen", 0) if lb.room is not None else 0
        human_seats = {m["seat"] for m in lb.members if m["seat"] is not None}
        lb.room = Room(human_seats=human_seats, seed=_seed_from(lb.code),
                       num_players=lb.seats)
        lb.room.gen = max(lb.room.gen, old_gen + 1)
        storage.session_write_meta(lb.code, {
            "code": lb.code, "seats": lb.seats, "created": time.time(),
            "members": [{"pid": m["pid"], "initials": m["name"],
                         "portrait": m["portrait"], "seat": m["seat"]}
                        for m in lb.members]})
        _persist(lb)
        lb.room.last_events.append({"type": "tutorial_done"})
        payloads = _capture_payloads(lb)
    if payloads is not None:
        await _broadcast_views(lb, payloads)


async def _lobby_state(lb):
    snap = list(lb.members)
    seats = lb.seats
    members = [{"name": m["name"], "portrait": m["portrait"], "seat": m["seat"],
                "host": m["host"], "ready": m.get("ready", False),
                "tutorial_vote": bool(m.get("tutorial_vote", False))} for m in snap]
    all_ready = all(m.get("ready") for m in snap)
    tutorial_votes = sum(1 for m in snap if m.get("tutorial_vote"))
    tutorial_enabled = any(m.get("tutorial_vote") for m in snap)
    for i, m in enumerate(snap):
        if m["ws"] is not None:
            # per-recipient "host"/"you": conductor inheritance must reach the heir's DEPART
            # button, and rows carry NO pids (a pid is a credential — never broadcast)
            await _send(m["ws"], {"type": "lobby", "code": lb.code, "seats": seats,
                                  "members": members, "host": m["host"], "you": i,
                                  "all_ready": all_ready,
                                  "tutorial_votes": tutorial_votes,
                                  "tutorial_enabled": tutorial_enabled})


@app.on_event("startup")
async def _boot_restore():
    restore_sessions()      # held cars survive the server (spec §4)


@app.get("/")
async def index():
    return FileResponse(os.path.join(STATIC, "game", "index.html"))


@app.get("/v1")
async def index_v1():
    return FileResponse(os.path.join(STATIC, "index.html"))


@app.get("/health")
async def health():
    return {"ok": True}


@app.get("/favicon.ico")
async def favicon():
    return Response(status_code=204)


@app.post("/papers")
@app.post("/mark")
async def papers_post(body: dict, request: Request):
    if not (_allow(("make", _caller(request)), 10, 3600) and _allow(("make", "*"), 300, 3600)):
        return JSONResponse({"msg": "too many marks issued, try later"}, status_code=429)
    st, out = papers_create(body.get("fi"), body.get("li"), body.get("portrait"),
                            preferred_pid=body.get("pid"))
    return JSONResponse(out, status_code=st)


@app.patch("/papers")
@app.patch("/mark")
async def papers_patch(body: dict, request: Request):
    if not _allow(("look", _caller(request)), 30, 60):
        return JSONResponse({"msg": "slow down"}, status_code=429)
    st, out = papers_update(body.get("pid"), body.get("fi"), body.get("li"), body.get("portrait"))
    return JSONResponse(out, status_code=st)


@app.get("/papers")
@app.get("/mark")
async def papers_get(request: Request, fi: str = "", li: str = "", pid: str = ""):
    if not _allow(("look", _caller(request)), 30, 60):
        return JSONResponse({"msg": "slow down"}, status_code=429)
    st, out = papers_lookup(fi, li, pid)
    return JSONResponse(out, status_code=st)


@app.get("/journeys")
async def journeys_get(request: Request, pid: str = ""):
    if not _allow(("look", _caller(request)), 30, 60):
        return JSONResponse({"msg": "slow down"}, status_code=429)
    st, out = journeys(pid)
    return JSONResponse(out, status_code=st)


@app.get("/session/{code}/record")
async def record_get(code: str):
    st, path = record_check(code)
    if st != 200:
        return JSONResponse({"msg": "the line is still running" if st == 403
                             else "no such record"}, status_code=st)
    with open(path, encoding="utf-8") as f:
        lines = f.readlines()
    if lines and lines[0].strip():
        try:
            meta = json.loads(lines[0])
            lines[0] = json.dumps(_strip_pids(meta)) + "\n"
        except json.JSONDecodeError:
            pass
    filename = "mercy-" + code.upper() + ".jsonl"
    return Response(
        content="".join(lines),
        media_type="application/jsonl",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.websocket("/ws")
async def ws(ws: WebSocket):
    await ws.accept()
    lb = None
    me = None
    try:
        while True:
            try:
                msg = await ws.receive_json()
            except WebSocketDisconnect:
                break
            except Exception:
                await _send(ws, {"type": "error", "msg": "bad message"})
                break
            if not isinstance(msg, dict):
                await _send(ws, {"type": "error", "msg": "bad message"})
                continue
            t = msg.get("type")

            if t == "join":
                if not _allow(("look", _caller(ws)), 30, 60):
                    await _send(ws, {"type": "error", "msg": "rate limited"})
                    continue
                code = str(msg.get("code") or "").strip().upper() or secrets.token_hex(2).upper()
                if not CODE_RE.fullmatch(code):
                    await _send(ws, {"type": "error", "msg": "a car code is 3 to 12 letters or digits"})
                    continue
                prof = PROFILES.get(str(msg.get("pid") or "").strip().upper())
                if not prof:                             # papers ARE the identity (spec §2)
                    await _send(ws, {"type": "error", "code": "MARK_NOT_FOUND", "msg": "papers not in order"})
                    continue
                allow_create = msg.get("create", True)
                if not allow_create and code not in LOBBIES:
                    await _send(ws, {"type": "error", "code": "TABLE_NOT_FOUND", "msg": "no such table"})
                    continue
                if lb is not None and me is not None and (
                    lb.code != code or me.get("pid") != prof["pid"]
                ):
                    await _depart(lb, me, ws)
                    lb = None
                    me = None
                target_lb = LOBBIES.setdefault(code, Lobby(code))
                old = None
                err_msg = None
                join_payloads = None
                in_room = False
                async with target_lb.lock:
                    target_me = target_lb.by_pid(prof["pid"])
                    if target_me:                        # reconnect: reclaim seat
                        old, target_me["ws"] = target_me["ws"], ws
                    else:
                        if target_lb.abandoned:
                            err_msg = "the line has ended"
                        elif target_lb.room is not None: # started cars accept only their own
                            err_msg = "the car has departed"
                        elif len(target_lb.members) >= target_lb.seats:  # the dial gates boarding (spec §3)
                            err_msg = "the car is full"
                        else:
                            target_me = {
                                "pid": prof["pid"], "name": prof["initials"],
                                "portrait": prof["portrait"], "seat": None,
                                "ws": ws, "host": len(target_lb.members) == 0, "ready": False,
                                "tutorial_vote": False,
                            }
                            target_lb.members.append(target_me)
                    if err_msg is None:
                        in_room = target_lb.room is not None
                        if in_room:
                            _cold_touch(target_lb)       # first rejoin starts the 5:00 signal clock
                            join_payloads = _capture_payloads(target_lb, events=False)
                if old is not None and old is not ws:
                    try:                                 # evict the lingering socket NOW —
                        await old.close()                # its late close is guarded in _depart
                    except Exception:
                        pass
                if err_msg is not None:
                    await _send(ws, {"type": "error", "msg": err_msg})
                    continue
                lb = target_lb
                me = target_me
                await _send(ws, {"type": "joined", "seat": me["seat"], "pid": me["pid"], "host": me["host"]})
                if not in_room:
                    await _lobby_state(lb)
                else:
                    await _broadcast_views(lb, join_payloads)
                    await _sync_hold(lb)                 # a rejoin may release the held car

            elif t == "leave" and lb and me:
                left_ok = False
                notify_lobby = False
                code_left = lb.code
                async with lb.lock:
                    if lb.room is None:
                        left_ok = True
                        if me in lb.members:
                            lb.members.remove(me)
                            if me["host"] and lb.members:
                                lb.members[0]["host"] = True
                            if lb.members:
                                notify_lobby = True
                            else:
                                LOBBIES.pop(lb.code, None)
                if not left_ok:
                    continue
                if notify_lobby:
                    await _lobby_state(lb)
                lb = None
                me = None
                await _send(ws, {"type": "left", "code": code_left})

            elif t == "leave_match" and lb and lb.room and me and me["seat"] is not None:
                seat = me["seat"]
                code_left = lb.code
                payloads = None
                ended_winner = None
                has_connected = False
                should_delete = False
                async with lb.lock:
                    r = lb.room
                    if r is not None:
                        lb.house_seats[seat] = {"name": me["name"], "portrait": me["portrait"]}
                        if me in lb.members:
                            lb.members.remove(me)
                        r.release_human_to_bot(seat)
                        _persist(lb)
                        payloads = _capture_payloads(lb)
                        ended_winner = r.winner
                        has_connected = any(mm["ws"] is not None for mm in lb.members)
                        should_delete = (not has_connected and (r.winner is not None or lb.in_tutorial))
                if has_connected:
                    await _broadcast_views(lb, payloads)
                    if ended_winner is not None:
                        await _broadcast_end(lb, ended_winner)
                elif should_delete:
                    storage.session_delete(code_left)
                    LOBBIES.pop(code_left, None)
                lb = None
                me = None
                await _send(ws, {"type": "left", "code": code_left})

            elif t == "kick" and lb and me:
                try:
                    idx = int(msg.get("idx", -1))
                except (ValueError, TypeError):
                    await _send(ws, {"type": "error", "msg": "bad payload"})
                    continue
                vws = None
                err_msg = None
                kicked_code = lb.code
                async with lb.lock:
                    if not me["host"] or lb.room is not None:
                        continue
                    if idx <= 0 or idx >= len(lb.members):
                        err_msg = "cannot kick that seat"
                    else:
                        victim = lb.members.pop(idx)
                        vws = victim.get("ws")
                        victim["ws"] = None
                if err_msg is not None:
                    await _send(ws, {"type": "error", "msg": err_msg})
                    continue
                if vws is not None:
                    await _send(vws, {"type": "kicked", "code": kicked_code})
                await _lobby_state(lb)

            elif t == "disband" and lb and me:
                code_closed = lb.code
                members_copy = None
                async with lb.lock:
                    if not me["host"] or lb.room is not None:
                        continue
                    members_copy = list(lb.members)
                    lb.members.clear()
                    LOBBIES.pop(code_closed, None)
                    for mm in members_copy:
                        mm["_old_ws"] = mm.get("ws")
                        mm["ws"] = None
                for mm in members_copy:
                    mws = mm.pop("_old_ws", None)
                    if mws is not None:
                        await _send(mws, {"type": "disbanded", "code": code_closed})
                lb = None
                me = None

            elif t == "ready" and lb and me:
                in_lobby = False
                is_cold = False
                async with lb.lock:
                    if lb.room is None:
                        me["ready"] = bool(msg.get("on"))
                        in_lobby = True
                    elif lb.cold:
                        me["ready"] = bool(msg.get("on"))
                        is_cold = True
                    else:
                        continue
                if in_lobby:
                    await _lobby_state(lb)
                elif is_cold:                            # the cold-car vote (spec §4)
                    await _try_cold_release(lb)
                    if lb.cold:                          # not yet — show the fresh tally
                        await _broadcast_views(lb, events=False)

            elif t == "seats" and lb and me:
                try:
                    n = int(msg.get("n", -1))
                except (ValueError, TypeError):
                    await _send(ws, {"type": "error", "msg": "bad payload"})
                    continue
                err_msg = None
                async with lb.lock:
                    if not me["host"] or lb.room is not None:
                        continue
                    if not 5 <= n <= 12 or n < len(lb.members):
                        err_msg = "5 to 12 seats, never fewer than aboard"
                    else:
                        lb.seats = n
                if err_msg is not None:
                    await _send(ws, {"type": "error", "msg": err_msg})
                    continue
                await _lobby_state(lb)

            elif t == "tutorial_vote" and lb and me:
                changed = False
                err_msg = None
                async with lb.lock:
                    if lb.room is None:
                        me["tutorial_vote"] = bool(msg.get("want"))
                        changed = True
                    else:
                        err_msg = "the wager has begun"
                if err_msg is not None:
                    await _send(ws, {"type": "error", "msg": err_msg})
                elif changed:
                    await _lobby_state(lb)

            elif t == "tutorial_skip" and lb and me:
                can_skip = False
                err_msg = None
                async with lb.lock:
                    if not lb.in_tutorial or lb.room is None:
                        err_msg = "not in tutorial"
                    else:
                        humans_count = sum(1 for m in lb.members if m["seat"] is not None)
                        if me.get("host") or humans_count <= 1:
                            can_skip = True
                        else:
                            err_msg = "only the host can skip"
                if err_msg is not None:
                    await _send(ws, {"type": "error", "msg": err_msg})
                elif can_skip:
                    await _finish_tutorial_to_real_match(lb)

            elif t == "tutorial_ack":
                if not lb or not me or not lb.in_tutorial or lb.room is None:
                    await _send(ws, {"type": "error", "msg": "not in tutorial"})
                else:
                    payloads = None
                    err_msg = None
                    async with lb.lock:
                        if not lb.in_tutorial or lb.room is None:
                            err_msg = "not in tutorial"
                        elif me.get("seat") is None:
                            err_msg = "not seated"
                        else:
                            try:
                                lb.room.ack_step(
                                    me["seat"],
                                    step_id=msg.get("step_id"),
                                    step=msg.get("step"),
                                )
                                payloads = _capture_payloads(lb)
                            except ValueError as e:
                                err_msg = str(e)
                    if err_msg is not None:
                        await _send(ws, {"type": "error", "msg": err_msg})
                    elif payloads is not None:
                        await _broadcast_views(lb, payloads)

            elif t == "tutorial_next" and lb and me:
                completed = False
                payloads = None
                err_msg = None
                async with lb.lock:
                    if not lb.in_tutorial or lb.room is None:
                        err_msg = "not in tutorial"
                    else:
                        humans_count = sum(1 for m in lb.members if m["seat"] is not None)
                        if not me.get("host") and humans_count > 1:
                            err_msg = "only the host can advance"
                        else:
                            try:
                                lb.room.advance_beat()
                            except _WS_ERRS as e:
                                err_msg = str(e) or "bad payload"
                            if err_msg is None:
                                completed = bool(getattr(lb.room, "completed", False))
                                if not completed:
                                    payloads = _capture_payloads(lb)
                if err_msg is not None:
                    await _send(ws, {"type": "error", "msg": err_msg})
                    continue
                if completed:
                    await _finish_tutorial_to_real_match(lb)
                elif payloads is not None:
                    await _broadcast_views(lb, payloads)

            elif t == "start" and lb and me:
                err_msg = None
                payloads = None
                async with lb.lock:
                    if lb.abandoned:
                        err_msg = "the line has ended"
                    elif not me["host"] or lb.room is not None:
                        continue
                    elif not all(m["ready"] for m in lb.members):   # DEPART is locked until the
                        err_msg = "the manifest is not ready"       # whole manifest is ready (spec §3)
                    else:
                        for seat, m in enumerate(lb.members):
                            m["seat"] = seat
                        human_seats = {m["seat"] for m in lb.members if m["seat"] is not None}
                        if any(m.get("tutorial_vote") for m in lb.members):
                            from social_roulette.online.tutorial import TutorialRoom
                            lb.room = TutorialRoom(human_seats=human_seats, n_players=lb.seats,
                                                   seed=777)
                            lb.in_tutorial = True
                            payloads = _capture_payloads(lb)
                        else:
                            lb.in_tutorial = False
                            lb.room = Room(human_seats=human_seats, seed=_seed_from(lb.code),
                                           num_players=lb.seats)
                            storage.session_write_meta(lb.code, {
                                "code": lb.code, "seats": lb.seats, "created": time.time(),
                                "members": [{"pid": m["pid"], "initials": m["name"],
                                             "portrait": m["portrait"], "seat": m["seat"]}
                                            for m in lb.members]})
                            payloads = _capture_payloads(lb)
                            _persist(lb)
                if err_msg is not None:
                    await _send(ws, {"type": "error", "msg": err_msg})
                    continue
                await _broadcast_views(lb, payloads)     # per-seat events_for carries the opening announce

            elif t == "action" and lb and lb.room and me and me["seat"] is not None:
                try:
                    i = int(msg.get("i", -1))
                except (ValueError, TypeError):
                    await _send(ws, {"type": "error", "msg": "bad payload"})
                    continue
                ended_winner = None
                tut_done = False
                payloads = None
                async with lb.lock:
                    if lb.room is None:
                        continue
                    try:
                        lb.room.apply(me["seat"], i)
                    except _WS_ERRS as e:
                        await _send(ws, {"type": "error", "msg": str(e) or "bad payload"})
                        continue
                    tut_done = bool(lb.in_tutorial and getattr(lb.room, "completed", False))
                    if not tut_done:
                        payloads = _capture_payloads(lb)
                        _persist(lb)
                        ended_winner = lb.room.winner if not lb.in_tutorial else None
                if tut_done:
                    await _finish_tutorial_to_real_match(lb)
                else:
                    await _broadcast_views(lb, payloads)     # per-seat events_for carries the delta
                    if ended_winner is not None:
                        await _broadcast_end(lb, ended_winner)

            elif t == "proceed" and lb and lb.room and me and me["seat"] is not None:
                tut_done = False
                payloads = None
                async with lb.lock:                      # leave the talk phase → decision (Task 7/9 gate)
                    if lb.room is None:
                        continue
                    try:
                        lb.room.proceed(me["seat"])
                    except _WS_ERRS as e:
                        await _send(ws, {"type": "error", "msg": str(e) or "bad payload"})
                        continue
                    tut_done = bool(lb.in_tutorial and getattr(lb.room, "completed", False))
                    if not tut_done:
                        payloads = _capture_payloads(lb)
                        _persist(lb)
                if tut_done:
                    await _finish_tutorial_to_real_match(lb)
                else:
                    await _broadcast_views(lb, payloads)

            elif t == "trade_offer" and lb and lb.room and me and me["seat"] is not None:
                try:
                    to = int(msg.get("to", -1))
                except (ValueError, TypeError):
                    await _send(ws, {"type": "error", "msg": "bad payload"})
                    continue
                give = msg.get("give")
                want = msg.get("want")
                give = [] if give is None else give
                want = [] if want is None else want
                if (not isinstance(give, list) or not isinstance(want, list)
                        or not all(isinstance(x, str) for x in give)
                        or not all(isinstance(x, str) for x in want)):
                    await _send(ws, {"type": "error", "msg": "bad payload"})
                    continue
                tut_done = False
                payloads = None
                async with lb.lock:
                    if lb.room is None:
                        continue
                    try:
                        lb.room.trade_offer(me["seat"], to, give, want)
                    except _WS_ERRS as e:
                        await _send(ws, {"type": "error", "msg": str(e) or "bad payload"})
                        continue
                    tut_done = bool(lb.in_tutorial and getattr(lb.room, "completed", False))
                    if not tut_done:
                        payloads = _capture_payloads(lb)
                        _persist(lb)
                if tut_done:
                    await _finish_tutorial_to_real_match(lb)
                else:
                    await _broadcast_views(lb, payloads)

            elif t == "trade_respond" and lb and lb.room and me and me["seat"] is not None:
                tut_done = False
                payloads = None
                async with lb.lock:
                    if lb.room is None:
                        continue
                    try:
                        lb.room.trade_respond(me["seat"], bool(msg.get("accept")))
                    except _WS_ERRS as e:
                        await _send(ws, {"type": "error", "msg": str(e) or "bad payload"})
                        continue
                    tut_done = bool(lb.in_tutorial and getattr(lb.room, "completed", False))
                    if not tut_done:
                        payloads = _capture_payloads(lb)
                        _persist(lb)
                if tut_done:
                    await _finish_tutorial_to_real_match(lb)
                else:
                    await _broadcast_views(lb, payloads)

            elif t == "trade_withdraw" and lb and lb.room and me and me["seat"] is not None:
                tut_done = False
                payloads = None
                async with lb.lock:
                    if lb.room is None:
                        continue
                    try:
                        lb.room.trade_withdraw(me["seat"])
                    except _WS_ERRS as e:
                        await _send(ws, {"type": "error", "msg": str(e) or "bad payload"})
                        continue
                    tut_done = bool(lb.in_tutorial and getattr(lb.room, "completed", False))
                    if not tut_done:
                        payloads = _capture_payloads(lb)
                        _persist(lb)
                if tut_done:
                    await _finish_tutorial_to_real_match(lb)
                else:
                    await _broadcast_views(lb, payloads)

            elif t == "handler_seize" and lb and lb.room and me and me["seat"] is not None:
                seat = me["seat"]
                async with lb.lock:
                    if lb.room is None:
                        continue
                    try:
                        target = int(msg.get("target", -1))
                        lb.room.handler_seize(seat, target, msg.get("gen"))
                    except _WS_ERRS as e:
                        await _send(ws, {"type": "error", "msg": str(e) or "bad payload"})
                        continue
                    seizer_payload = {"events": lb.room.events_for(seat), **lb.room.view(seat)}
                    roster = _roster(lb)
                    portraits = _portraits(lb)
                    _persist(lb)
                await _send(ws, {"type": "view", "roster": roster, "portraits": portraits, **seizer_payload})
                _schedule_deadline(lb)

            elif t in ("special", "warrant_take") \
                    and lb and lb.room and me and me["seat"] is not None:
                ended_winner = None
                tut_done = False
                payloads = None
                async with lb.lock:
                    if lb.room is None:
                        continue
                    try:
                        if t == "special":
                            raw_target = msg.get("target")
                            target = None if raw_target is None else int(raw_target)
                            lb.room.use_special(me["seat"], str(msg.get("kind", "")), target)
                        else:
                            lb.room.warrant_take(me["seat"], msg.get("name"))
                    except _WS_ERRS as e:
                        await _send(ws, {"type": "error", "msg": str(e) or "bad payload"})
                        continue
                    tut_done = bool(lb.in_tutorial and getattr(lb.room, "completed", False))
                    if not tut_done:
                        payloads = _capture_payloads(lb)
                        _persist(lb)
                        ended_winner = lb.room.winner if not lb.in_tutorial else None
                if tut_done:
                    await _finish_tutorial_to_real_match(lb)
                else:
                    await _broadcast_views(lb, payloads)
                    if ended_winner is not None:
                        await _broadcast_end(lb, ended_winner)

            elif t == "tax" and lb and lb.room and me and me["seat"] is not None:
                try:
                    tier = int(msg.get("tier", -1))
                except (ValueError, TypeError):
                    await _send(ws, {"type": "error", "msg": "bad payload"})
                    continue
                items = msg.get("items")
                items = [] if items is None else items
                if not isinstance(items, list) or not all(isinstance(x, str) for x in items):
                    await _send(ws, {"type": "error", "msg": "bad payload"})
                    continue
                ended_winner = None
                tut_done = False
                payloads = None
                async with lb.lock:
                    if lb.room is None:
                        continue
                    try:
                        lb.room.pay_tax(me["seat"], tier, items)
                    except _WS_ERRS as e:
                        await _send(ws, {"type": "error", "msg": str(e) or "bad payload"})
                        continue
                    tut_done = bool(lb.in_tutorial and getattr(lb.room, "completed", False))
                    if not tut_done:
                        payloads = _capture_payloads(lb)
                        _persist(lb)
                        ended_winner = lb.room.winner if not lb.in_tutorial else None
                if tut_done:
                    await _finish_tutorial_to_real_match(lb)
                else:
                    await _broadcast_views(lb, payloads)
                    if ended_winner is not None:
                        await _broadcast_end(lb, ended_winner)

            elif t == "flip" and lb and lb.room and me and me["seat"] is not None:
                try:                                     # flip with a CHOSEN payment {target, items:[names]}
                    target = int(msg.get("target", -1))
                except (ValueError, TypeError):
                    await _send(ws, {"type": "error", "msg": "bad payload"})
                    continue
                items = msg.get("items")
                items = [] if items is None else items
                if not isinstance(items, list) or not all(isinstance(x, str) for x in items):
                    await _send(ws, {"type": "error", "msg": "bad payload"})
                    continue
                tut_done = False
                payloads = None
                async with lb.lock:
                    if lb.room is None:
                        continue
                    try:
                        lb.room.flip(me["seat"], target, items)
                    except _WS_ERRS as e:
                        await _send(ws, {"type": "error", "msg": str(e) or "bad payload"})
                        continue
                    tut_done = bool(lb.in_tutorial and getattr(lb.room, "completed", False))
                    if not tut_done:
                        payloads = _capture_payloads(lb)
                        _persist(lb)
                if tut_done:
                    await _finish_tutorial_to_real_match(lb)
                else:
                    await _broadcast_views(lb, payloads)

            elif t == "hold_choice" and lb and lb.room and me and me["seat"] is not None:
                err, payloads, ended = await _apply_hold_choice(
                    lb, me["seat"], str(msg.get("kind") or ""))
                if err:
                    await _send(ws, {"type": "error", "msg": err})
                    continue
                if ended:
                    await _broadcast_end(lb, None)
                    continue
                await _broadcast_views(lb, payloads)
                if lb.room is not None and lb.room.winner is not None:       # the house playthrough may end it
                    await _broadcast_end(lb, lb.room.winner)

            elif t == "chat" and lb and me:
                seat_key = me["seat"] if me["seat"] is not None else me["pid"]
                if not _allow(("chat", lb.code, seat_key), 20, 10):
                    await _send(ws, {"type": "error", "msg": "rate limited"})
                    continue
                text = str(msg.get("text", ""))[:200]
                err_msg = None
                recipients = []
                async with lb.lock:
                    if lb.room is not None and lb.room.held_since is not None:
                        err_msg = "the car is held"
                    elif lb.room is not None and (me["seat"] is None or not lb.room.can_chat(me["seat"])):
                        err_msg = "silence"
                    else:
                        if lb.room is not None:
                            lb.room.feed.append(f"{me['name']}: {text}")
                            if len(lb.room.feed) > MAX_FEED:
                                del lb.room.feed[:-MAX_FEED]
                        recipients = [m["ws"] for m in lb.members if m["ws"] is not None]
                if err_msg is not None:
                    await _send(ws, {"type": "error", "msg": err_msg})
                    continue
                for rws in recipients:
                    await _send(rws, {"type": "chat", "from": me["name"], "text": text})

            elif t == "ping":
                await _send(ws, {"type": "pong"})

    except WebSocketDisconnect:
        pass
    finally:
        if me and lb:
            await _depart(lb, me, ws)
