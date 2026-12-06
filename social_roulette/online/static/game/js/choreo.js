/* CHOREO — Phase 3 OLMPacing-Driven Motion Choreography & Event Sequencer.
 *
 * Frozen Contract (§3.2 w2_10_integration_blueprint.md):
 *   - CHOREO.bind(boardCtrl, pacingQueue, opts)
 *   - CHOREO.setup(boardCtrl, view, roster, announce) -> Promise<void>
 *   - CHOREO.play(boardCtrl, events, prevView, nextView, roster) -> Promise<void>
 *   - CHOREO.skip() -> boolean
 *
 * Hard Invariants:
 *   - ZERO audio calls (0 AUDIO.* references).
 *   - ZERO Rite Eye/board animations (VISION/DRAGNET, INQUEST/WARRANT, SEIZE/HANDLER, inquest_empty).
 *   - Private `searched` and `trade_private` events emit toast-only via `onBanner` (zero Eye FX).
 *   - CHAMBER_LOAD holds >= 2800ms and <= 3200ms (default 3000ms), non-skippable, and scrubs
 *     Eye FX on completion so ZERO persistent chamber hints remain.
 *   - Major action holds enforce >= 1600ms via OLMPacing; CHOREO.skip() only skips skippable
 *     PHASE_BANNER beats past minHoldMs and NEVER truncates CHAMBER_LOAD or major holds.
 *   - Non-Eye beats (VENOM_BLEED, PHASE_BANNER) are routed to board callouts/micro-FX/banners,
 *     never to boardCtrl.triggerEyeRitual() (prevents RangeError).
 */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CHOREO = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (global) {
  "use strict";

  // Exact 14 rituals permitted on OLMEyeVFX (6 Relics + 8 Match rituals; 0 Rites)
  var EYE_RITUAL_SET = Object.freeze({
    CHALICE: true,
    VENOM: true,
    TOLL: true,
    PURGE: true,
    OMEN: true,
    OATH: true,
    CHAMBER_LOAD: true,
    AIMING: true,
    SHOT_BLANK: true,
    SHOT_LIVE: true,
    SOUL_CLAIMED: true,
    TRADE_EXCHANGE: true,
    CONVERT: true,
    WINNER_JUDGMENT: true
  });

  // Strictly silent wire event types (never produce Eye or board beats)
  var SILENT_WIRE_TYPES = Object.freeze({
    special: true,
    inquest_empty: true,
    tutorial_done: true
  });

  var _boundBoard = null;
  var _boundQueue = null;
  var _boundOpts = {};
  var _activeQueue = null;
  var _playing = false;
  var _hiddenAtMs = null;
  var _visBound = false;

  function getTheme() {
    return (global && global.THEME) || null;
  }

  function getPacing() {
    return (global && global.OLMPacing) || null;
  }

  function seatName(id, roster) {
    var T = getTheme();
    if (T && typeof T.seatName === "function") return T.seatName(id, roster);
    if (roster && roster[id] != null) return String(roster[id]).slice(0, 8).toUpperCase();
    if (roster && roster[String(id)] != null) return String(roster[String(id)]).slice(0, 8).toUpperCase();
    return "P" + String(id);
  }

  function itemName(en) {
    var T = getTheme();
    if (T && typeof T.itemName === "function") return T.itemName(en);
    return String(en || "");
  }

  function emitBanner(text, ms) {
    if (!text) return;
    var fn = _boundOpts && typeof _boundOpts.onBanner === "function" ? _boundOpts.onBanner : null;
    if (fn) {
      try { fn(String(text), ms || 1600); } catch (_) { /* non-fatal UI hook */ }
    }
  }

  function nowMs() {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
      return performance.now();
    }
    return Date.now();
  }

  function nextFrame(cb) {
    if (typeof requestAnimationFrame === "function") {
      return requestAnimationFrame(cb);
    }
    return setTimeout(function () { cb(nowMs()); }, 16);
  }

  function ensureVisibilityHook() {
    if (_visBound || typeof document === "undefined" || !document.addEventListener) return;
    _visBound = true;
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        _hiddenAtMs = nowMs();
      } else if (_hiddenAtMs !== null) {
        var missed = Math.max(0, nowMs() - _hiddenAtMs);
        _hiddenAtMs = null;
        if (_activeQueue && typeof _activeQueue.stepExact === "function" && missed > 0) {
          try { _activeQueue.stepExact(missed); } catch (_) { /* ignore */ }
        }
      }
    });
  }

  function ensureQueue(viewerSeat) {
    if (_boundQueue && typeof _boundQueue.enqueue === "function" && typeof _boundQueue.step === "function") {
      return _boundQueue;
    }
    var P = getPacing();
    if (P && typeof P.createPacingQueue === "function") {
      return P.createPacingQueue({
        viewerSeat: Number.isInteger(viewerSeat) ? viewerSeat : null
      });
    }
    return null;
  }

  function safeEnqueueBatch(queue, beats) {
    if (!queue || !Array.isArray(beats) || beats.length === 0) return [];
    try {
      return queue.enqueueBatch(beats);
    } catch (err) {
      // Guard against OLMPacing CRITICAL overflow RangeError: clear non-critical and retry safely
      if (typeof queue.clearNonCritical === "function") {
        queue.clearNonCritical();
      }
      try {
        return queue.enqueueBatch(beats);
      } catch (_) {
        // Last resort: reset stale queue so WS ingestion never deadlocks
        if (typeof queue.reset === "function") queue.reset();
        return queue.enqueueBatch(beats);
      }
    }
  }

  /* --------------------------------------------------------------------------
   * Beat -> Board / Eye / MicroFX / Callout / Banner Dispatch Table
   * -------------------------------------------------------------------------- */
  function dispatchBeatStart(board, beat, nextView, roster) {
    if (!beat) return;
    var type = beat.type;
    var p = beat.payload || {};

    // 1. Permitted Eye Rituals (14 canonical rituals only; 0 Rites, 0 VENOM_BLEED, 0 PHASE_BANNER)
    if (EYE_RITUAL_SET[type] && board && typeof board.triggerEyeRitual === "function") {
      var eyePayload = (typeof beat.durationMs === "number" && beat.durationMs > 0)
        ? Object.assign({ durationMs: beat.durationMs }, p)
        : p;
      board.triggerEyeRitual(type, eyePayload);
    }

    // 2. Synchronized MicroFX, Camera Trauma, Diegetic Callouts & Banners
    var spawnFx = (board && typeof board.spawnMicroFX === "function") ? board.spawnMicroFX.bind(board) : null;
    var addTrauma = (board && typeof board.addTrauma === "function") ? board.addTrauma.bind(board) : null;
    var addCallout = (board && typeof board.addCallout === "function") ? board.addCallout.bind(board) : null;

    if (type === "SHOT_LIVE") {
      var dmg = p.damage != null ? p.damage : 1;
      if (spawnFx && p.target != null) {
        spawnFx("pip_shatter", { seatId: p.target, count: dmg, lethal: true });
      }
      if (addTrauma) addTrauma(dmg > 1 ? 4 : 3);
      if (addCallout && p.target != null) {
        addCallout(p.target, "\u2212" + dmg + " GRACE", "GRACE_LOSS", 1600);
      }
    } else if (type === "SHOT_BLANK") {
      if (addTrauma) addTrauma(1);
      if (p.selfShot && p.bonus && nextView && nextView.bonus && nextView.winner == null) {
        emitBanner("CLICK \u00b7 BONUS TURN \u2014 " + seatName(p.actor, roster), 1600);
      }
    } else if (type === "SOUL_CLAIMED") {
      if (spawnFx && p.target != null) {
        spawnFx("claimed_dissolve", { seatId: p.target });
      }
      if (addTrauma) addTrauma(4);
      if (addCallout && p.target != null) {
        addCallout(p.target, "CLAIMED", "CLAIMED", 1800);
      }
    } else if (type === "VENOM_BLEED") {
      var vDmg = p.damage != null ? p.damage : 1;
      if (spawnFx && p.target != null) {
        spawnFx("pip_shatter", { seatId: p.target, count: vDmg, lethal: true });
      }
      if (addTrauma) addTrauma(3);
      if (addCallout && p.target != null) {
        addCallout(p.target, "\u2212" + vDmg + " VENOM", "VENOM_TICK", 1600);
      }
    } else if (type === "CHALICE") {
      if (spawnFx && p.actor != null) {
        spawnFx("pip_forge", { seatId: p.actor });
      }
      if (addCallout && p.actor != null) {
        addCallout(p.actor, "+1 GRACE", "GRACE_GAIN", 1600);
      }
    } else if (type === "TOLL") {
      if (spawnFx && p.target != null) {
        spawnFx("status_stamp", { seatId: p.target, status: "TOLL" });
      }
      if (addCallout && p.target != null) {
        addCallout(p.target, "TAXED", "TAXED", 1600);
      }
    } else if (type === "OATH") {
      if (spawnFx && p.target != null) {
        spawnFx("status_stamp", { seatId: p.target, status: "OATH" });
      }
      if (addCallout && p.target != null) {
        addCallout(p.target, "SWORN", "SWORN", 1600);
      }
    } else if (type === "VENOM") {
      if (spawnFx && p.actor != null) {
        spawnFx("status_stamp", { seatId: p.actor, status: "VENOM" });
      }
    } else if (type === "PURGE") {
      if (p.private && p.ejected) {
        emitBanner("PURGED \u00b7 " + p.ejected + " \u2014 ONLY YOU SAW IT", 1500);
      } else {
        emitBanner("ROUND PURGED", 1500);
      }
    } else if (type === "OMEN") {
      if (!p.private && p.actor != null) {
        emitBanner(seatName(p.actor, roster) + " READ AN OMEN", 1400);
      }
    } else if (type === "CONVERT") {
      if (p.actor != null && p.target != null) {
        emitBanner(
          p.actor === p.target
            ? seatName(p.actor, roster) + " SWITCHED SIDES"
            : seatName(p.actor, roster) + " CONVERTED " + seatName(p.target, roster),
          1600
        );
      }
    } else if (type === "TRADE_EXCHANGE") {
      if (p.actor != null && p.target != null) {
        emitBanner(seatName(p.actor, roster) + " AND " + seatName(p.target, roster) + " TRADED", 1500);
      }
    } else if (type === "PHASE_BANNER") {
      if (p.kind === "tax" && p.actor != null) {
        emitBanner(
          p.tier === 6 ? seatName(p.actor, roster) + " PAID THE TOLL"
            : p.tier === 4 ? seatName(p.actor, roster) + " PAID FOR SILENCE"
            : seatName(p.actor, roster) + " SKIPPED THE TOLL",
          1400
        );
      } else if (p.kind === "skip" && p.target != null) {
        emitBanner(seatName(p.target, roster) + " SKIPPED", 1400);
      } else if (p.kind === "fine" && p.actor != null) {
        emitBanner(seatName(p.actor, roster) + " FINED", 1400);
      } else if (p.kind === "draw") {
        emitBanner("REFILL", 1400);
      }
    }
  }

  function handlePrivateToastEvent(ev) {
    if (!ev || !ev.type) return false;
    if (ev.type === "searched") {
      // Strict zero Eye reaction on private victim search note
      var T = getTheme();
      var takenName = ev.taken
        ? ((T && T.ITEMS && T.ITEMS[ev.taken] && T.ITEMS[ev.taken].name) ||
           (T && T.SPECIALS && T.SPECIALS[ev.taken] && T.SPECIALS[ev.taken].name) ||
           String(ev.taken))
        : null;
      emitBanner(
        takenName ? ("SEARCHED \u2014 YOUR " + takenName + " IS GONE") : "YOUR RELICS WERE SEARCHED",
        1800
      );
      return true;
    }
    if (ev.type === "trade_private") {
      // Strict zero Eye reaction on private trade decline/cancel
      emitBanner(
        ev.kind === "cancelled" ? "TRADE VOID \u2014 MISSING RELICS" : "OFFER DECLINED",
        1600
      );
      return true;
    }
    return false;
  }

  function drainPacingQueue(board, queue, nextView, roster) {
    return new Promise(function (resolve) {
      var snap0 = queue.getQueueSnapshot();
      if (!snap0.current && snap0.pendingCount === 0) {
        resolve();
        return;
      }

      var startedIds = Object.create(null);
      if (snap0.current) {
        startedIds[snap0.current.id] = true;
        dispatchBeatStart(board, snap0.current, nextView, roster);
      }

      var lastT = nowMs();

      function tickFrame(ts) {
        var curT = (typeof ts === "number" && isFinite(ts)) ? ts : nowMs();
        var dt = Math.max(1, curT - lastT);
        lastT = curT;

        var res = queue.step(dt);

        if (res.completed && res.completed.length) {
          for (var c = 0; c < res.completed.length; c++) {
            if (res.completed[c].type === "CHAMBER_LOAD" && board && typeof board.clearEyeFx === "function") {
              board.clearEyeFx();
            }
          }
        }

        if (res.started && res.started.length) {
          for (var s = 0; s < res.started.length; s++) {
            var sb = res.started[s];
            if (sb && !startedIds[sb.id]) {
              startedIds[sb.id] = true;
              dispatchBeatStart(board, sb, nextView, roster);
            }
          }
        } else if (res.current && !startedIds[res.current.id]) {
          startedIds[res.current.id] = true;
          dispatchBeatStart(board, res.current, nextView, roster);
        }

        var qSnap = queue.getQueueSnapshot();
        if (!qSnap.current && qSnap.pendingCount === 0 && qSnap.gapRemainingMs <= 0) {
          resolve();
          return;
        }
        nextFrame(tickFrame);
      }

      nextFrame(tickFrame);
    });
  }

  function waitFallbackMs(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, Math.max(0, ms | 0));
    });
  }

  /* --------------------------------------------------------------------------
   * Public §3.2 Frozen API
   * -------------------------------------------------------------------------- */
  function bind(boardCtrl, pacingQueue, opts) {
    _boundBoard = boardCtrl || null;
    _boundQueue = pacingQueue || null;
    _boundOpts = opts && typeof opts === "object" ? opts : {};
    ensureVisibilityHook();
  }

  async function setup(boardCtrl, view, roster, announce) {
    var board = boardCtrl || _boundBoard;
    var portraits = (view && view.portraits) || _boundOpts.portraits || null;
    if (board && typeof board.render === "function") {
      board.render(view, roster, portraits);
    }
    if (!announce) return;

    var viewerSeat = (view && Number.isInteger(view.you)) ? view.you : null;
    var queue = ensureQueue(viewerSeat);
    _activeQueue = queue;
    _playing = true;

    try {
      if (queue) {
        safeEnqueueBatch(queue, [{
          type: "CHAMBER_LOAD",
          durationMs: 3000,
          payload: {
            total: announce.total,
            live: announce.live,
            blank: Math.max(0, (announce.total | 0) - (announce.live | 0)),
            reload: false
          }
        }]);
        await drainPacingQueue(board, queue, view, roster);
      } else {
        if (board && typeof board.triggerEyeRitual === "function") {
          board.triggerEyeRitual("CHAMBER_LOAD", {
            total: announce.total,
            live: announce.live,
            blank: Math.max(0, (announce.total | 0) - (announce.live | 0)),
            reload: false
          });
        }
        await waitFallbackMs(3000);
      }
    } finally {
      _playing = false;
      _activeQueue = null;
      if (board && typeof board.clearEyeFx === "function") {
        board.clearEyeFx();
      }
      if (board && typeof board.render === "function") {
        board.render(view, roster, portraits);
      }
    }
  }

  async function play(boardCtrl, events, prevView, nextView, roster) {
    var board = boardCtrl || _boundBoard;
    var portraits = (nextView && nextView.portraits) || _boundOpts.portraits || null;
    var viewerSeat = (nextView && Number.isInteger(nextView.you)) ? nextView.you : null;
    var queue = ensureQueue(viewerSeat);
    var P = getPacing();

    _activeQueue = queue;
    _playing = true;

    try {
      var list = Array.isArray(events) ? events : [];
      var beats = [];
      var lastPurgeActor = null;
      var sawReload = false;

      for (var i = 0; i < list.length; i++) {
        var ev = list[i];
        if (!ev || typeof ev !== "object") continue;
        var evType = String(ev.type || "").toLowerCase();

        // Private toast-only events: ZERO Eye/board beats
        if (handlePrivateToastEvent(ev)) continue;

        // Strictly silent events (Rites, inquest_empty, tutorial_done)
        if (SILENT_WIRE_TYPES[evType]) continue;

        if (evType === "item" && String(ev.item || "").toUpperCase() === "MAGNET") {
          lastPurgeActor = ev.actor;
        }
        if (evType === "reload") {
          sawReload = true;
        }

        if (P && typeof P.mapWireEventToBeats === "function") {
          var mapped = P.mapWireEventToBeats(ev, {
            viewerSeat: viewerSeat,
            view: nextView,
            prevView: prevView
          });
          if (Array.isArray(mapped) && mapped.length) {
            for (var m = 0; m < mapped.length; m++) {
              beats.push(mapped[m]);
            }
          }
        }
      }

      if (queue && beats.length > 0) {
        safeEnqueueBatch(queue, beats);
        await drainPacingQueue(board, queue, nextView, roster);
      }

      // Post-cascade public notifications
      if (sawReload && lastPurgeActor != null && nextView && lastPurgeActor === nextView.current && nextView.winner == null) {
        emitBanner(
          lastPurgeActor === nextView.you
            ? "STILL YOUR SHOT"
            : (seatName(lastPurgeActor, roster) + " STILL SHOOTS"),
          1400
        );
      }
      if (prevView && prevView.teams_active && nextView && !nextView.teams_active && nextView.winner == null) {
        var T = getTheme();
        emitBanner((T && T.COPY && T.COPY.dissolved) || "NO SIDES LEFT \u00b7 FREE FOR ALL", 2000);
      }
      var ThemeObj = getTheme();
      if (ThemeObj && ThemeObj.ITEMS && nextView && nextView.use_limit != null) {
        var itemKeys = Object.keys(ThemeObj.ITEMS);
        for (var k = 0; k < itemKeys.length; k++) {
          var en = itemKeys[k];
          var was = prevView && prevView.use_counts ? (prevView.use_counts[en] || 0) : 0;
          var now = nextView.use_counts ? (nextView.use_counts[en] || 0) : 0;
          if (now >= nextView.use_limit && was < nextView.use_limit) {
            emitBanner(itemName(en) + " SEALED \u2014 TABLE LIMIT", 1400);
          }
        }
      }
      if (nextView && nextView.extra_turn && nextView.winner == null) {
        emitBanner("EXTRA TURN \u00b7 " + seatName(nextView.current, roster), 1400);
      }
    } finally {
      _playing = false;
      _activeQueue = null;
      if (board && typeof board.clearEyeFx === "function") {
        board.clearEyeFx();
      }
      if (board && typeof board.render === "function") {
        board.render(nextView, roster, portraits);
      }
    }
  }

  function skip() {
    var q = _activeQueue || _boundQueue;
    if (q && typeof q.requestSkip === "function") {
      return Boolean(q.requestSkip());
    }
    return false;
  }

  function isPlaying() {
    return _playing;
  }

  function getActiveBeat() {
    var q = _activeQueue || _boundQueue;
    return (q && typeof q.getCurrentBeat === "function") ? q.getCurrentBeat() : null;
  }

  return Object.freeze({
    bind: bind,
    setup: setup,
    play: play,
    skip: skip,
    isPlaying: isPlaying,
    getActiveBeat: getActiveBeat
  });
});
