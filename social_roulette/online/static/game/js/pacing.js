/* ============================================================================
 * ONE LAST MERCY — PHASE 3: CALIBRATED PACING ENGINE
 * File: social_roulette/online/static/game/js/pacing.js
 * Export: window.OLMPacing / module.exports (Zero-dependency UMD/IIFE)
 *
 * Enforces human-readable hold floors (>= 1600ms major, 3200-3800ms CHAMBER_LOAD, ~1050ms FINE_STING),
 * non-dropping CRITICAL beats (with safe compaction on overflow), fail-closed
 * privacy sanitization (zero Rite beats, OMEN timing parity, PURGE bystander
 * neutrality), tab-spike dtMs clamping, anti-starvation aging, causal batch
 * ordering, and zero persistent CHAMBER_LOAD hints.
 * ============================================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.OLMPacing = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var VERSION = '3.0.0-phase3';

  var PRIORITIES = Object.freeze({
    CRITICAL: 100,
    COMBAT: 80,
    RITUAL: 60,
    SOCIAL: 40,
    BANNER: 20
  });

  var PRIORITY_NAMES = Object.freeze({
    100: 'CRITICAL',
    80: 'COMBAT',
    60: 'RITUAL',
    40: 'SOCIAL',
    20: 'BANNER'
  });

  var STAGE_NAMES = Object.freeze(['ANTICIPATION', 'CHANNEL', 'IMPACT', 'SETTLE']);

  var DEFAULT_STAGES = Object.freeze([0.18, 0.52, 0.78, 1.0]);
  var CHAMBER_LOAD_STAGES = Object.freeze([0.10, 0.24, 0.88, 1.0]);
  var FINE_STING_STAGES = Object.freeze([0.16, 0.42, 0.74, 1.0]);

  var DEFAULT_MAX_STEP_MS = 100;
  var MAX_BEAT_DURATION_MS = 10000;
  var RECENT_ID_CAP = 64;

  var TYPE_ALIASES = Object.freeze({
    TRADE: 'TRADE_EXCHANGE',
    WINNER: 'WINNER_JUDGMENT',
    FLIP: 'CONVERT',
    ELIMINATION: 'SOUL_CLAIMED',
    FINE: 'FINE_STING'
  });

  var AIMING_INTERRUPTERS = Object.freeze({
    SHOT_LIVE: true,
    SHOT_BLANK: true,
    SOUL_CLAIMED: true,
    CHAMBER_LOAD: true,
    WINNER_JUDGMENT: true
  });

  function spec(priority, defaultMs, minHoldMs, maxHoldMs, skippable, blocking, major, stages) {
    return Object.freeze({
      priority: priority,
      defaultMs: defaultMs,
      minHoldMs: minHoldMs,
      maxHoldMs: maxHoldMs,
      skippable: skippable,
      blocking: blocking,
      major: major,
      stages: stages || DEFAULT_STAGES
    });
  }

  var BEAT_SPECS = Object.freeze({
    CHAMBER_LOAD:    spec(PRIORITIES.CRITICAL, 3500, 3200, 3800, false, true,  true,  CHAMBER_LOAD_STAGES),
    WINNER_JUDGMENT: spec(PRIORITIES.CRITICAL, 3000, 3000, null, false, true,  true,  DEFAULT_STAGES),
    SOUL_CLAIMED:    spec(PRIORITIES.CRITICAL, 2600, 2600, null, false, true,  true,  DEFAULT_STAGES),

    SHOT_LIVE:       spec(PRIORITIES.COMBAT,   2200, 2200, null, false, true,  true,  DEFAULT_STAGES),
    SHOT_BLANK:      spec(PRIORITIES.COMBAT,   1800, 1800, null, false, true,  true,  DEFAULT_STAGES),
    VENOM_BLEED:     spec(PRIORITIES.COMBAT,   1800, 1800, null, false, true,  true,  DEFAULT_STAGES),
    AIMING:          spec(PRIORITIES.COMBAT,   1600, 1600, 5000, false, false, true,  DEFAULT_STAGES),
    FINE_STING:      spec(PRIORITIES.COMBAT,   1050,  900, 1200, false, true,  false, FINE_STING_STAGES),

    CHALICE:         spec(PRIORITIES.RITUAL,   2000, 1900, 2200, false, true,  true,  DEFAULT_STAGES),
    VENOM:           spec(PRIORITIES.RITUAL,   2100, 1900, 2200, false, true,  true,  DEFAULT_STAGES),
    TOLL:            spec(PRIORITIES.RITUAL,   2200, 1900, 2200, false, true,  true,  DEFAULT_STAGES),
    PURGE:           spec(PRIORITIES.RITUAL,   2000, 1900, 2200, false, true,  true,  DEFAULT_STAGES),
    OATH:            spec(PRIORITIES.RITUAL,   2100, 1900, 2200, false, true,  true,  DEFAULT_STAGES),
    RELIC_CAST:      spec(PRIORITIES.RITUAL,   2000, 1900, 2200, false, true,  true,  DEFAULT_STAGES),

    OMEN:            spec(PRIORITIES.RITUAL,   3000, 2800, 3200, false, true,  true,  DEFAULT_STAGES),

    TRADE_EXCHANGE:  spec(PRIORITIES.SOCIAL,   2000, 1900, 2100, false, true,  true,  DEFAULT_STAGES),
    CONVERT:         spec(PRIORITIES.SOCIAL,   2000, 1900, 2100, false, true,  true,  DEFAULT_STAGES),

    PHASE_BANNER:    spec(PRIORITIES.BANNER,   1400, 1400, null, true,  false, false, DEFAULT_STAGES)
  });

  function computeFloorsMap() {
    var out = {};
    var keys = Object.keys(BEAT_SPECS);
    for (var i = 0; i < keys.length; i++) {
      out[keys[i]] = BEAT_SPECS[keys[i]].defaultMs;
    }
    return Object.freeze(out);
  }

  function computeMinMajorHoldMs() {
    var minVal = Infinity;
    var keys = Object.keys(BEAT_SPECS);
    for (var i = 0; i < keys.length; i++) {
      var s = BEAT_SPECS[keys[i]];
      if (s.major && s.minHoldMs < minVal) {
        minVal = s.minHoldMs;
      }
    }
    return Math.max(1600, minVal);
  }

  var FLOORS_MAP = computeFloorsMap();
  var MIN_MAJOR_ACTION_HOLD_MS = computeMinMajorHoldMs();

  /* --------------------------------------------------------------------------
   * HELPERS: CLONE, FREEZE, PRIVACY SANITIZATION, STAGE TELEMETRY
   * -------------------------------------------------------------------------- */
  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function deepCloneFreeze(val, depth, seen) {
    if (val === null || typeof val !== 'object') return val;
    if (depth >= 8) return null;
    if (!seen) seen = [];
    if (seen.indexOf(val) !== -1) return null;
    seen.push(val);

    var out;
    if (Array.isArray(val)) {
      out = new Array(val.length);
      for (var i = 0; i < val.length; i++) {
        out[i] = deepCloneFreeze(val[i], depth + 1, seen);
      }
    } else {
      out = {};
      var keys = Object.keys(val);
      for (var j = 0; j < keys.length; j++) {
        var k = keys[j];
        out[k] = deepCloneFreeze(val[k], depth + 1, seen);
      }
    }
    seen.pop();
    return Object.freeze(out);
  }

  function deepCloneMutable(val, depth, seen) {
    if (val === null || typeof val !== 'object') return val;
    if (depth >= 8) return null;
    if (!seen) seen = [];
    if (seen.indexOf(val) !== -1) return null;
    seen.push(val);

    var out;
    if (Array.isArray(val)) {
      out = new Array(val.length);
      for (var i = 0; i < val.length; i++) {
        out[i] = deepCloneMutable(val[i], depth + 1, seen);
      }
    } else {
      out = {};
      var keys = Object.keys(val);
      for (var j = 0; j < keys.length; j++) {
        var k = keys[j];
        out[k] = deepCloneMutable(val[k], depth + 1, seen);
      }
    }
    seen.pop();
    return out;
  }

  function normalizeType(rawType) {
    if (typeof rawType !== 'string' || !rawType.trim()) {
      throw new TypeError('OLMPacing: beat.type must be a non-empty string');
    }
    var upper = rawType.trim().toUpperCase();
    var mapped = TYPE_ALIASES[upper] || upper;
    if (!BEAT_SPECS[mapped]) {
      return null;
    }
    return mapped;
  }

  function computeStageTelemetry(tNorm, bounds) {
    var b = bounds || DEFAULT_STAGES;
    if (tNorm < b[0]) {
      return { stage: STAGE_NAMES[0], stageNorm: b[0] > 0 ? clamp(tNorm / b[0], 0, 1) : 1 };
    }
    if (tNorm < b[1]) {
      var d1 = b[1] - b[0];
      return { stage: STAGE_NAMES[1], stageNorm: d1 > 0 ? clamp((tNorm - b[0]) / d1, 0, 1) : 1 };
    }
    if (tNorm < b[2]) {
      var d2 = b[2] - b[1];
      return { stage: STAGE_NAMES[2], stageNorm: d2 > 0 ? clamp((tNorm - b[1]) / d2, 0, 1) : 1 };
    }
    var d3 = 1.0 - b[2];
    return { stage: STAGE_NAMES[3], stageNorm: d3 > 0 ? clamp((tNorm - b[2]) / d3, 0, 1) : 1 };
  }

  function buildBeatSnapshot(beat) {
    if (!beat) return null;
    var tNorm = beat.durationMs > 0 ? clamp(beat.elapsedMs / beat.durationMs, 0, 1) : 1;
    var st = computeStageTelemetry(tNorm, beat.stages);
    return Object.freeze({
      id: beat.id,
      type: beat.type,
      priority: beat.priority,
      priorityName: PRIORITY_NAMES[beat.priority] || 'UNKNOWN',
      elapsedMs: beat.elapsedMs,
      durationMs: beat.durationMs,
      minHoldMs: beat.minHoldMs,
      maxHoldMs: beat.maxHoldMs,
      remainingMs: Math.max(0, beat.durationMs - beat.elapsedMs),
      tNorm: tNorm,
      stage: st.stage,
      stageNorm: st.stageNorm,
      blocking: beat.blocking,
      skippable: beat.skippable,
      causalGroup: beat.causalGroup,
      payload: beat.payload
    });
  }

  function getDefaultConfig(opts) {
    var o = opts || {};
    var maxStepMs = o.maxStepMs === Infinity
      ? Infinity
      : (typeof o.maxStepMs === 'number' && Number.isFinite(o.maxStepMs) && o.maxStepMs > 0
        ? o.maxStepMs
        : DEFAULT_MAX_STEP_MS);
    var maxQueueLength = (typeof o.maxQueueLength === 'number' && Number.isInteger(o.maxQueueLength) && o.maxQueueLength >= 1)
      ? o.maxQueueLength
      : 32;
    var hardMaxQueueLength = (typeof o.hardMaxQueueLength === 'number' && Number.isInteger(o.hardMaxQueueLength) && o.hardMaxQueueLength >= maxQueueLength)
      ? o.hardMaxQueueLength
      : Math.max(64, maxQueueLength);
    var hardCriticalCap = (typeof o.hardCriticalCap === 'number' && Number.isInteger(o.hardCriticalCap) && o.hardCriticalCap >= 1)
      ? o.hardCriticalCap
      : 32;
    var interBeatGapMs = (typeof o.interBeatGapMs === 'number' && Number.isFinite(o.interBeatGapMs) && o.interBeatGapMs >= 0)
      ? Math.min(o.interBeatGapMs, 1000)
      : 0;

    return Object.freeze({
      version: VERSION,
      chamber_load_hold_ms: BEAT_SPECS.CHAMBER_LOAD.defaultMs,
      min_major_action_hold_ms: MIN_MAJOR_ACTION_HOLD_MS,
      chamberLoadHoldMs: BEAT_SPECS.CHAMBER_LOAD.defaultMs,
      chamberLoadMinMs: BEAT_SPECS.CHAMBER_LOAD.minHoldMs,
      chamberLoadMaxMs: BEAT_SPECS.CHAMBER_LOAD.maxHoldMs,
      minMajorActionHoldMs: MIN_MAJOR_ACTION_HOLD_MS,
      phaseBannerMinMs: BEAT_SPECS.PHASE_BANNER.minHoldMs,
      maxBeatDurationMs: MAX_BEAT_DURATION_MS,
      maxStepMs: maxStepMs,
      maxQueueLength: maxQueueLength,
      hardMaxQueueLength: hardMaxQueueLength,
      hardCriticalCap: hardCriticalCap,
      interBeatGapMs: interBeatGapMs,
      carryOverRemainder: Boolean(o.carryOverRemainder),
      reducedMotion: Boolean(o.reducedMotion),
      priorities: PRIORITIES,
      floors: FLOORS_MAP,
      beats: BEAT_SPECS
    });
  }

  /* --------------------------------------------------------------------------
   * WIRE-EVENT ADAPTER (mapWireEventToBeats)
   * -------------------------------------------------------------------------- */
  var WIRE_RELIC_MAP = Object.freeze({
    PASSPORT: 'CHALICE',
    POISON: 'VENOM',
    SHAKEDOWN: 'TOLL',
    MAGNET: 'PURGE',
    TERMS: 'OATH',
    GEIGER: 'OMEN'
  });

  function mapWireEventToBeats(event, ctx) {
    if (!event || typeof event !== 'object') return [];
    var c = ctx || {};
    var viewerSeat = Number.isInteger(c.viewerSeat) ? c.viewerSeat : null;
    var evType = String(event.type || '').toLowerCase();

    if (evType === 'announce' || evType === 'reload') {
      var live = Number.isInteger(event.live) ? event.live : 0;
      var total = Number.isInteger(event.total) ? event.total : live;
      return [{
        type: 'CHAMBER_LOAD',
        payload: { live: live, total: total, blank: Math.max(0, total - live), isReload: evType === 'reload' }
      }];
    }

    if (evType === 'shot') {
      var isLive = String(event.bullet || '').toUpperCase() === 'LIVE';
      if (isLive) {
        return [{
          type: 'SHOT_LIVE',
          payload: {
            actor: event.actor,
            target: event.target,
            damage: event.damage != null ? event.damage : 1,
            killed: Boolean(event.killed),
            poisoned: Boolean(c.prevView && c.prevView.poison_armed)
          }
        }];
      }
      return [{
        type: 'SHOT_BLANK',
        payload: {
          actor: event.actor,
          target: event.target,
          selfShot: event.actor != null && event.actor === event.target,
          bonus: event.actor != null && event.actor === event.target
        }
      }];
    }

    if (evType === 'elimination') {
      return [{
        type: 'SOUL_CLAIMED',
        payload: { actor: event.actor, target: event.target }
      }];
    }

    if (evType === 'tick') {
      return [{
        type: 'VENOM_BLEED',
        payload: { actor: event.actor, target: event.target, damage: event.damage || 1, killed: Boolean(event.killed) }
      }];
    }

    if (evType === 'item') {
      var itemKey = String(event.item || '').toUpperCase();
      var mapped = WIRE_RELIC_MAP[itemKey];
      if (!mapped) return [];
      var isCaster = viewerSeat !== null && Number.isInteger(event.actor) && viewerSeat === event.actor;
      if (mapped === 'OMEN') {
        if (isCaster) {
          var scan = (c.view && c.view.scan) || null;
          var allLive = Boolean(scan && scan.of > 0 && scan.live === scan.of);
          return [{
            type: 'OMEN',
            viewerSeat: viewerSeat,
            casterSeat: event.actor,
            payload: { actor: event.actor, casterSeat: event.actor, scan: scan, allLive: allLive, private: true }
          }];
        }
        /* Timing parity: bystanders keep type 'OMEN' (3000ms) with stripped scan */
        return [{
          type: 'OMEN',
          viewerSeat: viewerSeat,
          casterSeat: event.actor,
          payload: { actor: event.actor, casterSeat: event.actor, scan: null, allLive: false, private: false }
        }];
      }
      if (mapped === 'PURGE') {
        return [{
          type: 'PURGE',
          viewerSeat: viewerSeat,
          casterSeat: event.actor,
          payload: {
            actor: event.actor,
            casterSeat: event.actor,
            ejected: isCaster && event.you ? (event.you.ejected || null) : null,
            private: isCaster
          }
        }];
      }
      return [{
        type: mapped,
        payload: { actor: event.actor, target: event.target != null ? event.target : null }
      }];
    }

    if (
      evType === 'searched' ||
      evType === 'trade_private' ||
      evType === 'self_blank_draw' ||
      evType === 'draw' ||
      evType === 'special' ||
      evType === 'inquest_empty' ||
      evType === 'tutorial_done'
    ) {
      /* Private toast / silent / Rite — strictly ZERO Eye or board animation beat */
      return [];
    }

    if (evType === 'trade' || evType === 'gift') {
      var isParty = viewerSeat !== null && (viewerSeat === event.actor || viewerSeat === event.target);
      return [{
        type: 'TRADE_EXCHANGE',
        viewerSeat: viewerSeat,
        payload: {
          actor: event.actor,
          target: event.target,
          items: isParty ? (event.items || null) : null,
          outcome: 'accepted'
        }
      }];
    }

    if (evType === 'flip') {
      return [{
        type: 'CONVERT',
        payload: { actor: event.actor, target: event.target, newTeam: event.newTeam || null }
      }];
    }

    if (evType === 'end') {
      return [{
        type: 'WINNER_JUDGMENT',
        payload: { winner: event.winner }
      }];
    }

    if (evType === 'fine') {
      var fineSeat = event.seat != null ? event.seat : (event.actor != null ? event.actor : null);
      return [{
        type: 'FINE_STING',
        payload: {
          seat: fineSeat,
          actor: fineSeat,
          target: fineSeat
        }
      }];
    }

    if (evType === 'tax' || evType === 'skip') {
      return [{
        type: 'PHASE_BANNER',
        payload: {
          kind: evType,
          actor: event.actor != null ? event.actor : null,
          target: event.target != null ? event.target : null,
          tier: event.tier != null ? event.tier : null
        }
      }];
    }

    return [];
  }

  /* --------------------------------------------------------------------------
   * CORE PACING QUEUE FACTORY (createPacingQueue / createPacingEngine)
   * -------------------------------------------------------------------------- */
  function createPacingQueue(opts) {
    var config = getDefaultConfig(opts);
    var defaultViewerSeat = (opts && Number.isInteger(opts.viewerSeat)) ? opts.viewerSeat : null;

    var seq = 0;
    var batchSeq = 0;
    var current = null;
    var pending = [];
    var gapRemainingMs = 0;
    var activeCausalGroup = null;

    var activeIdSet = Object.create(null);
    var recentCompletedIds = [];
    var recentCompletedMap = Object.create(null);

    var stats = {
      enqueued: 0,
      completed: 0,
      droppedNonCritical: 0,
      droppedCritical: 0,
      criticalTruncations: 0,
      skipAttemptsBlocked: 0,
      privateBeatsBlocked: 0,
      duplicatesIgnored: 0
    };

    function markIdCompleted(id) {
      delete activeIdSet[id];
      if (!recentCompletedMap[id]) {
        recentCompletedMap[id] = true;
        recentCompletedIds.push(id);
        if (recentCompletedIds.length > RECENT_ID_CAP) {
          var evicted = recentCompletedIds.shift();
          delete recentCompletedMap[evicted];
        }
      }
    }

    function nextAutoId() {
      var id;
      do {
        seq += 1;
        id = 'olm_beat_' + seq;
      } while (activeIdSet[id] || recentCompletedMap[id]);
      return id;
    }

    function countCriticalInQueue() {
      var n = (current && current.priority === PRIORITIES.CRITICAL) ? 1 : 0;
      for (var i = 0; i < pending.length; i++) {
        if (pending[i].priority === PRIORITIES.CRITICAL) n += 1;
      }
      return n;
    }

    function effectiveBeatPriority(beat) {
      if (beat.priority === PRIORITIES.CRITICAL) return PRIORITIES.CRITICAL;
      /* Anti-starvation aging (+10 per skipped dequeue, capped at CRITICAL - 1) */
      return Math.min(PRIORITIES.CRITICAL - 1, beat.priority + (beat.skippedTurns * 10));
    }

    function groupMaxRemainingPriority(groupId) {
      var best = -1;
      for (var i = 0; i < pending.length; i++) {
        if (pending[i].causalGroup === groupId) {
          var p = effectiveBeatPriority(pending[i]);
          if (p > best) best = p;
        }
      }
      return best;
    }

    function hasWaitingCriticalOutsideGroup(groupId) {
      for (var i = 0; i < pending.length; i++) {
        if (pending[i].priority === PRIORITIES.CRITICAL && pending[i].causalGroup !== groupId) {
          return true;
        }
      }
      return false;
    }

    function selectNextPendingIndex() {
      if (pending.length === 0) return -1;

      /* Causal batch preservation with trailing-banner CRITICAL yield */
      if (activeCausalGroup !== null) {
        var groupPri = groupMaxRemainingPriority(activeCausalGroup);
        if (groupPri < 0) {
          activeCausalGroup = null;
        } else if (groupPri < PRIORITIES.CRITICAL && hasWaitingCriticalOutsideGroup(activeCausalGroup)) {
          /* Yield to waiting CRITICAL beat */
          activeCausalGroup = null;
        } else if (groupPri <= PRIORITIES.BANNER) {
          /* Don't let a trailing BANNER hijack higher-priority waiting beats */
          var anyHigher = false;
          for (var h = 0; h < pending.length; h++) {
            if (pending[h].causalGroup !== activeCausalGroup && effectiveBeatPriority(pending[h]) > PRIORITIES.BANNER) {
              anyHigher = true;
              break;
            }
          }
          if (anyHigher) {
            activeCausalGroup = null;
          }
        }

        if (activeCausalGroup !== null) {
          var bestIdx = -1;
          var bestSeq = Infinity;
          for (var g = 0; g < pending.length; g++) {
            if (pending[g].causalGroup === activeCausalGroup && pending[g].seq < bestSeq) {
              bestSeq = pending[g].seq;
              bestIdx = g;
            }
          }
          if (bestIdx !== -1) return bestIdx;
        }
      }

      /* Compute effective scheduling priority per candidate (including causal group elevation) */
      var groupCache = Object.create(null);
      var winnerIdx = 0;
      var winnerPri = -1;
      var winnerSeq = Infinity;

      for (var i = 0; i < pending.length; i++) {
        var b = pending[i];
        var pri;
        if (b.causalGroup !== null) {
          if (groupCache[b.causalGroup] === undefined) {
            groupCache[b.causalGroup] = groupMaxRemainingPriority(b.causalGroup);
          }
          pri = groupCache[b.causalGroup];
        } else {
          pri = effectiveBeatPriority(b);
        }
        if (pri > winnerPri || (pri === winnerPri && b.seq < winnerSeq)) {
          winnerPri = pri;
          winnerSeq = b.seq;
          winnerIdx = i;
        }
      }
      return winnerIdx;
    }

    function nextPendingIsBlocking() {
      var idx = selectNextPendingIndex();
      if (idx < 0) return false;
      var nxt = pending[idx];
      return Boolean(nxt.blocking || nxt.priority === PRIORITIES.CRITICAL);
    }

    function promoteNextBeat() {
      if (current !== null || pending.length === 0) return null;
      var idx = selectNextPendingIndex();
      if (idx < 0) return null;

      var chosen = pending.splice(idx, 1)[0];
      /* Increment anti-starvation counter on older pending beats skipped by chosen */
      for (var i = 0; i < pending.length; i++) {
        if (pending[i].seq < chosen.seq && pending[i].priority < PRIORITIES.CRITICAL) {
          pending[i].skippedTurns += 1;
        }
      }

      current = chosen;
      activeCausalGroup = chosen.causalGroup;
      return buildBeatSnapshot(current);
    }

    function enforceQueueBounds(incomingPriority) {
      /* Compact superseded pending CHAMBER_LOAD (or oldest pending CRITICAL) instead of throwing */
      while (incomingPriority === PRIORITIES.CRITICAL && countCriticalInQueue() >= config.hardCriticalCap) {
        var loadIdx = -1;
        var oldestCritIdx = -1;
        for (var c = 0; c < pending.length; c++) {
          if (pending[c].type === 'CHAMBER_LOAD') {
            if (loadIdx === -1 || pending[c].seq < pending[loadIdx].seq) {
              loadIdx = c;
            }
          }
          if (pending[c].priority === PRIORITIES.CRITICAL) {
            if (oldestCritIdx === -1 || pending[c].seq < pending[oldestCritIdx].seq) {
              oldestCritIdx = c;
            }
          }
        }
        var evictIdx = loadIdx !== -1 ? loadIdx : oldestCritIdx;
        if (evictIdx !== -1) {
          var compacted = pending.splice(evictIdx, 1)[0];
          if (compacted.type === 'CHAMBER_LOAD') compacted.payload = null;
          delete activeIdSet[compacted.id];
          stats.droppedCritical += 1;
        } else {
          break;
        }
      }

      /* Under soft cap: evict only BANNER beats */
      while (pending.length >= config.maxQueueLength) {
        var bannerIdx = -1;
        for (var i = 0; i < pending.length; i++) {
          if (pending[i].priority === PRIORITIES.BANNER) {
            if (bannerIdx === -1 || pending[i].seq < pending[bannerIdx].seq) {
              bannerIdx = i;
            }
          }
        }
        if (bannerIdx !== -1) {
          var dropped = pending.splice(bannerIdx, 1)[0];
          delete activeIdSet[dropped.id];
          stats.droppedNonCritical += 1;
        } else {
          break;
        }
      }

      /* Above hard cap: evict lowest-priority oldest non-critical beat */
      while (pending.length >= config.hardMaxQueueLength) {
        var victimIdx = -1;
        for (var j = 0; j < pending.length; j++) {
          if (pending[j].priority < PRIORITIES.CRITICAL) {
            if (
              victimIdx === -1 ||
              pending[j].priority < pending[victimIdx].priority ||
              (pending[j].priority === pending[victimIdx].priority && pending[j].seq < pending[victimIdx].seq)
            ) {
              victimIdx = j;
            }
          }
        }
        if (victimIdx !== -1) {
          var v = pending.splice(victimIdx, 1)[0];
          delete activeIdSet[v.id];
          stats.droppedNonCritical += 1;
        } else {
          break;
        }
      }
    }

    function hasAimingInterrupterWaiting() {
      for (var i = 0; i < pending.length; i++) {
        if (AIMING_INTERRUPTERS[pending[i].type]) return true;
      }
      return false;
    }

    function completeCurrentBeat(completedList) {
      if (!current) return;
      var finished = current;
      current = null;
      stats.completed += 1;
      markIdCompleted(finished.id);

      /* Scrub CHAMBER_LOAD payload on completion so 0 hints persist */
      if (finished.type === 'CHAMBER_LOAD') {
        finished.payload = null;
        completedList.push(Object.freeze({
          id: finished.id,
          type: 'CHAMBER_LOAD',
          priority: finished.priority,
          priorityName: PRIORITY_NAMES[finished.priority],
          elapsedMs: finished.elapsedMs,
          durationMs: finished.durationMs,
          payload: null
        }));
      } else {
        completedList.push(buildBeatSnapshot(finished));
      }

      if (pending.length > 0 && config.interBeatGapMs > 0) {
        gapRemainingMs = config.interBeatGapMs;
      } else {
        gapRemainingMs = 0;
      }
    }

    /* ------------------------------------------------------------------------
     * PUBLIC INSTANCE METHODS
     * ------------------------------------------------------------------------ */
    function enqueue(beatInput) {
      if (!beatInput || typeof beatInput !== 'object') {
        throw new TypeError('OLMPacing.enqueue: beat must be an object');
      }

      /* Duplicate ID guard */
      var explicitId = beatInput.id != null ? String(beatInput.id) : null;
      if (explicitId !== null && (activeIdSet[explicitId] || recentCompletedMap[explicitId])) {
        stats.duplicatesIgnored += 1;
        return null;
      }

      var type = normalizeType(beatInput.type);
      if (!type) {
        /* Silently drop amputated/unrecognized beat types (zero Rite beats, zero crash) */
        stats.privateBeatsBlocked += 1;
        return null;
      }

      var rawPayload = beatInput.payload != null ? deepCloneMutable(beatInput.payload, 0) : {};
      var payloadObj = (rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)) ? rawPayload : { value: rawPayload };

      /* Fail-Closed Privacy Sanitization */
      var viewerSeat = Number.isInteger(beatInput.viewerSeat) ? beatInput.viewerSeat : defaultViewerSeat;
      var casterSeat = Number.isInteger(beatInput.casterSeat)
        ? beatInput.casterSeat
        : (Number.isInteger(payloadObj.casterSeat)
          ? payloadObj.casterSeat
          : (Number.isInteger(payloadObj.caster) ? payloadObj.caster : (Number.isInteger(payloadObj.actor) ? payloadObj.actor : null)));

      var isAuthorizedCaster = Number.isInteger(viewerSeat) && Number.isInteger(casterSeat) && viewerSeat === casterSeat;

      if (type === 'OMEN') {
        if (!isAuthorizedCaster) {
          /* Timing parity: keep type 'OMEN' (3000ms) with strict public allowlist */
          payloadObj = {
            actor: payloadObj.actor != null ? payloadObj.actor : casterSeat,
            casterSeat: casterSeat,
            scan: null,
            allLive: false,
            private: false
          };
        }
      } else if (type === 'PURGE') {
        if (!isAuthorizedCaster) {
          /* Defense-in-depth: strict neutral monochrome allowlist for bystanders */
          payloadObj = {
            actor: payloadObj.actor != null ? payloadObj.actor : casterSeat,
            casterSeat: casterSeat,
            ejected: null,
            private: false
          };
        }
      }

      var sp = BEAT_SPECS[type];
      var upperCap = sp.maxHoldMs != null ? sp.maxHoldMs : MAX_BEAT_DURATION_MS;
      var requested = (typeof beatInput.durationMs === 'number' && Number.isFinite(beatInput.durationMs))
        ? beatInput.durationMs
        : sp.defaultMs;
      var durationMs = clamp(requested, sp.minHoldMs, upperCap);

      enforceQueueBounds(sp.priority);

      var id = explicitId !== null ? explicitId : nextAutoId();
      seq += 1;
      var beat = {
        id: id,
        seq: seq,
        type: type,
        priority: sp.priority,
        elapsedMs: 0,
        durationMs: durationMs,
        minHoldMs: sp.minHoldMs,
        maxHoldMs: sp.maxHoldMs,
        blocking: sp.blocking,
        skippable: sp.skippable,
        stages: sp.stages,
        causalGroup: beatInput.causalGroup != null ? beatInput.causalGroup : null,
        skippedTurns: 0,
        payload: deepCloneFreeze(payloadObj, 0)
      };

      activeIdSet[id] = true;
      stats.enqueued += 1;

      if (current === null && gapRemainingMs <= 0) {
        current = beat;
        activeCausalGroup = beat.causalGroup;
      } else {
        pending.push(beat);
      }

      return id;
    }

    function enqueueBatch(beats) {
      if (!Array.isArray(beats) || beats.length === 0) return [];
      batchSeq += 1;
      var groupId = 'olm_batch_' + batchSeq;
      var ids = [];
      for (var i = 0; i < beats.length; i++) {
        var b = beats[i];
        if (!b || typeof b !== 'object') continue;
        var copy = {};
        var keys = Object.keys(b);
        for (var j = 0; j < keys.length; j++) {
          copy[keys[j]] = b[keys[j]];
        }
        copy.causalGroup = b.causalGroup != null ? b.causalGroup : groupId;
        var id = enqueue(copy);
        if (id !== null) ids.push(id);
      }
      return ids;
    }

    function advanceBy(dtMs, allowUnclamped) {
      var started = [];
      var completed = [];

      if (typeof dtMs !== 'number' || !Number.isFinite(dtMs) || dtMs <= 0) {
        return {
          current: buildBeatSnapshot(current),
          started: started,
          completed: completed,
          blockingInput: isBlockingInput()
        };
      }

      var effectiveDt = allowUnclamped ? dtMs : Math.min(dtMs, config.maxStepMs);

      /* Handle inter-beat gap first */
      if (current === null && gapRemainingMs > 0) {
        if (effectiveDt >= gapRemainingMs) {
          var remAfterGap = effectiveDt - gapRemainingMs;
          gapRemainingMs = 0;
          var promoted = promoteNextBeat();
          if (promoted) started.push(promoted);
          if (!config.carryOverRemainder || remAfterGap <= 0 || current === null) {
            return {
              current: buildBeatSnapshot(current),
              started: started,
              completed: completed,
              blockingInput: isBlockingInput()
            };
          }
          effectiveDt = remAfterGap;
        } else {
          gapRemainingMs -= effectiveDt;
          return {
            current: null,
            started: started,
            completed: completed,
            blockingInput: isBlockingInput()
          };
        }
      }

      if (current === null) {
        var pNow = promoteNextBeat();
        if (pNow) started.push(pNow);
        return {
          current: buildBeatSnapshot(current),
          started: started,
          completed: completed,
          blockingInput: isBlockingInput()
        };
      }

      /* Advance active beat */
      var remainingToAdvance = effectiveDt;
      var safetyLoops = 0;

      while (current !== null && remainingToAdvance > 0 && safetyLoops < 16) {
        safetyLoops += 1;

        /* AIMING interrupt rule once elapsed >= minHoldMs (1600ms) */
        var targetDur = current.durationMs;
        if (current.type === 'AIMING' && hasAimingInterrupterWaiting()) {
          targetDur = Math.max(current.minHoldMs, Math.min(current.durationMs, current.minHoldMs));
        }

        /* Skippable banner past minHoldMs yields to higher waiting beat */
        if (current.skippable && current.priority < PRIORITIES.CRITICAL && pending.length > 0) {
          var nextIdx = selectNextPendingIndex();
          if (nextIdx >= 0 && pending[nextIdx].priority > current.priority) {
            targetDur = Math.min(targetDur, current.minHoldMs);
          }
        }

        var nextElapsed = current.elapsedMs + remainingToAdvance;
        if (nextElapsed >= targetDur) {
          var leftover = nextElapsed - targetDur;
          current.elapsedMs = targetDur;
          completeCurrentBeat(completed);

          if (gapRemainingMs <= 0 && pending.length > 0) {
            var nextSnap = promoteNextBeat();
            if (nextSnap) started.push(nextSnap);
          }

          if (!config.carryOverRemainder || gapRemainingMs > 0) {
            break;
          }
          remainingToAdvance = leftover;
        } else {
          current.elapsedMs = nextElapsed;
          remainingToAdvance = 0;
        }
      }

      return {
        current: buildBeatSnapshot(current),
        started: started,
        completed: completed,
        blockingInput: isBlockingInput()
      };
    }

    function step(dtMs) {
      return advanceBy(dtMs, false);
    }

    function stepExact(dtMs) {
      return advanceBy(dtMs, true);
    }

    function getCurrentBeat() {
      return buildBeatSnapshot(current);
    }

    function isBlockingInput() {
      if (current !== null) {
        return Boolean(current.blocking || current.priority === PRIORITIES.CRITICAL);
      }
      if (gapRemainingMs > 0 && nextPendingIsBlocking()) {
        return true;
      }
      return false;
    }

    function getConfig() {
      return config;
    }

    function getQueueSnapshot() {
      var pendingSnaps = new Array(pending.length);
      for (var i = 0; i < pending.length; i++) {
        pendingSnaps[i] = buildBeatSnapshot(pending[i]);
      }
      return Object.freeze({
        current: buildBeatSnapshot(current),
        pending: Object.freeze(pendingSnaps),
        pendingCount: pending.length,
        gapRemainingMs: gapRemainingMs,
        blockingInput: isBlockingInput(),
        stats: Object.freeze({
          enqueued: stats.enqueued,
          completed: stats.completed,
          droppedNonCritical: stats.droppedNonCritical,
          droppedCritical: stats.droppedCritical,
          criticalTruncations: stats.criticalTruncations,
          skipAttemptsBlocked: stats.skipAttemptsBlocked,
          privateBeatsBlocked: stats.privateBeatsBlocked,
          duplicatesIgnored: stats.duplicatesIgnored
        })
      });
    }

    function clearNonCritical() {
      var kept = [];
      var removed = 0;
      for (var i = 0; i < pending.length; i++) {
        if (pending[i].priority >= PRIORITIES.CRITICAL) {
          kept.push(pending[i]);
        } else {
          delete activeIdSet[pending[i].id];
          removed += 1;
        }
      }
      pending = kept;

      /* Clear activeCausalGroup if emptied */
      if (activeCausalGroup !== null && groupMaxRemainingPriority(activeCausalGroup) < 0) {
        activeCausalGroup = null;
      }

      /* Prevent stuck-true inter-beat gap deadlock */
      if (pending.length === 0 || !nextPendingIsBlocking()) {
        gapRemainingMs = 0;
      }
      return removed;
    }

    function requestSkip() {
      if (
        current === null ||
        !current.skippable ||
        current.priority === PRIORITIES.CRITICAL ||
        current.elapsedMs < current.minHoldMs
      ) {
        stats.skipAttemptsBlocked += 1;
        return false;
      }
      var completed = [];
      completeCurrentBeat(completed);
      if (gapRemainingMs <= 0 && pending.length > 0) {
        promoteNextBeat();
      }
      return true;
    }

    function reset() {
      current = null;
      pending = [];
      gapRemainingMs = 0;
      activeCausalGroup = null;
      seq = 0;
      batchSeq = 0;
      activeIdSet = Object.create(null);
      recentCompletedIds = [];
      recentCompletedMap = Object.create(null);
      stats.enqueued = 0;
      stats.completed = 0;
      stats.droppedNonCritical = 0;
      stats.droppedCritical = 0;
      stats.criticalTruncations = 0;
      stats.skipAttemptsBlocked = 0;
      stats.privateBeatsBlocked = 0;
      stats.duplicatesIgnored = 0;
    }

    return Object.freeze({
      enqueue: enqueue,
      enqueueBatch: enqueueBatch,
      step: step,
      stepExact: stepExact,
      getCurrentBeat: getCurrentBeat,
      isBlockingInput: isBlockingInput,
      getConfig: getConfig,
      getQueueSnapshot: getQueueSnapshot,
      clearNonCritical: clearNonCritical,
      requestSkip: requestSkip,
      reset: reset
    });
  }

  /* Default singleton instance for top-level convenience methods */
  var defaultQueue = createPacingQueue();

  return Object.freeze({
    VERSION: VERSION,
    PRIORITIES: PRIORITIES,
    PRIORITY_NAMES: PRIORITY_NAMES,
    BEAT_SPECS: BEAT_SPECS,
    STAGE_NAMES: STAGE_NAMES,
    DEFAULT_MAX_STEP_MS: DEFAULT_MAX_STEP_MS,
    MAX_BEAT_DURATION_MS: MAX_BEAT_DURATION_MS,
    createPacingQueue: createPacingQueue,
    createPacingEngine: createPacingQueue,
    createQueue: createPacingQueue,
    mapWireEventToBeats: mapWireEventToBeats,
    getDefaultConfig: getDefaultConfig,
    /* Top-level convenience wrappers */
    enqueue: defaultQueue.enqueue,
    enqueueBatch: defaultQueue.enqueueBatch,
    step: defaultQueue.step,
    stepExact: defaultQueue.stepExact,
    getCurrentBeat: defaultQueue.getCurrentBeat,
    isBlockingInput: defaultQueue.isBlockingInput,
    getConfig: defaultQueue.getConfig,
    getQueueSnapshot: defaultQueue.getQueueSnapshot,
    clearNonCritical: defaultQueue.clearNonCritical,
    requestSkip: defaultQueue.requestSkip,
    reset: defaultQueue.reset
  });
});
