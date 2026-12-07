/* ============================================================================
 * ONE LAST MERCY — PHASE 3 PRODUCTION APP CONTROLLER
 * File: social_roulette/online/static/game/js/main.js
 *
 * Zero-build classic IIFE bootstrapper wiring:
 *   OLMLayout (6-viewport solver + 3-layer zero-zoom guards)
 *   DecoArt (sanitized 1-bit PNG atlases & primitives)
 *   OLMShellViews (Landing + Incognito Reclaim, Dashboard, 5p/12p Lobby,
 *                  Live Chrome, Winner Monument)
 *   OLMSheetsV2 + OLMLedger.ChronicleStore (all 7 ceremonial menus)
 *   SCENE (unified Canvas2D BoardController) + CHOREO + OLMPacing
 *   NET (FastAPI HTTP + WebSocket protocol, Incognito reclaim & reconnect)
 *
 * Hard Invariants:
 *   - 0 audio chrome / 0 AUDIO.* calls
 *   - 0 Rite Eye VFX (VISION / INQUEST / SEIZE 100% silent on Eye & board)
 *   - 0 persistent chamber hints
 *   - Reactive SEIZE · RE-AIM strictly on living non-shooter's own dock
 *   - Single-sender OLMSheetsV2 (onDispatch ONLY; never send)
 * ============================================================================ */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  var CODE_ERR = {
    SEAT_ACTIVE: "THAT SEAT IS ALREADY CONNECTED",
    SEAT_RECONNECTING: "SEAT JUST DISCONNECTED — WAIT 8 SECONDS OR USE YOUR SOUL MARK",
    RECLAIM_AMBIGUOUS: "MULTIPLE DISCONNECTED SEATS MATCH — RESTORE WITH YOUR SOUL MARK",
    SEAT_ELIMINATED: "THAT SOUL HAS ALREADY FALLEN",
    MARK_NOT_FOUND: "SOUL MARK NOT FOUND — RE-REGISTERING",
    RATE_LIMITED: "TOO MANY RECLAIM ATTEMPTS — WAIT A MINUTE"
  };

  function fmtErr(msg, code) {
    if (code && CODE_ERR[code]) return CODE_ERR[code];
    if (window.THEME && typeof window.THEME.formatError === "function") {
      return window.THEME.formatError(msg || "CONNECTION ERROR");
    }
    return String(msg || "CONNECTION ERROR").toUpperCase();
  }

  function normTeam(t) {
    var u = String(t || "").toUpperCase();
    if (u === "RED" || u === "SAINT" || u === "SAINTS") return "RED";
    if (u === "BLUE" || u === "SINNER" || u === "SINNERS") return "BLUE";
    return u;
  }

  function parseInitials(str) {
    var letters = String(str || "").toUpperCase().replace(/[^A-Z]/g, "");
    return { fi: letters.charAt(0) || "", li: letters.charAt(1) || "" };
  }

  function validPortrait(p) {
    return Number.isInteger(p) && p >= 0 && p < 12;
  }

  var MAX_PER_TYPE = 3;
  var MAX_TOTAL = 8;

  function countHand(hand) {
    if (!hand || typeof hand !== "object") return 0;
    var sum = 0;
    var keys = Object.keys(hand);
    for (var i = 0; i < keys.length; i++) sum += (hand[keys[i]] | 0);
    return sum;
  }

  function handCapStatus(hand) {
    var total = countHand(hand);
    return {
      total: total,
      maxTotal: MAX_TOTAL,
      maxPerType: MAX_PER_TYPE,
      isFull: total >= MAX_TOTAL,
      label: total >= MAX_TOTAL ? "FULL" : (total + "/" + MAX_TOTAL)
    };
  }

  /* --------------------------------------------------------------------------
   * LOCAL STORAGE PERSISTENCE (WITH ONE-TIME MERIDIAN -> MERCY MIGRATION)
   * -------------------------------------------------------------------------- */
  (function migrateStorage() {
    try {
      var pairs = [
        ["meridian_pid", "mercy_pid"],
        ["meridian_profile", "mercy_profile"],
        ["meridian_car", "mercy_table"]
      ];
      for (var i = 0; i < pairs.length; i++) {
        var oldK = pairs[i][0], newK = pairs[i][1];
        if (!localStorage.getItem(newK) && localStorage.getItem(oldK)) {
          localStorage.setItem(newK, localStorage.getItem(oldK));
        }
      }
    } catch (_) {}
  })();

  function loadProfile() {
    try {
      var raw = localStorage.getItem("mercy_profile");
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (p && p.pid && p.initials) return p;
    } catch (_) {}
    return null;
  }

  function saveProfile(p) {
    profile = p;
    pid = p ? p.pid : null;
    try {
      if (p) {
        localStorage.setItem("mercy_pid", p.pid);
        localStorage.setItem("mercy_profile", JSON.stringify(p));
      } else {
        localStorage.removeItem("mercy_pid");
        localStorage.removeItem("mercy_profile");
      }
    } catch (_) {}
  }

  function saveTableCode(code) {
    try {
      if (code) localStorage.setItem("mercy_table", code);
      else localStorage.removeItem("mercy_table");
    } catch (_) {}
  }

  function getSavedTableCode() {
    try { return localStorage.getItem("mercy_table") || ""; } catch (_) { return ""; }
  }

  /* --------------------------------------------------------------------------
   * HTTP CLIENT
   * -------------------------------------------------------------------------- */
  function api(method, url, body) {
    var opts = { method: method, headers: {} };
    if (body !== undefined) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    return fetch(url, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) {
          var err = new Error(fmtErr(data.msg || ("HTTP " + r.status), data.code));
          err.status = r.status;
          err.code = data.code || null;
          err.rawMsg = data.msg || "";
          throw err;
        }
        return data;
      });
    });
  }

  /* --------------------------------------------------------------------------
   * APPLICATION STATE
   * -------------------------------------------------------------------------- */
  var appRoot = null;
  var sheetsMount = null;
  var bannerEl = null;
  var bannerTimer = null;

  var viewportSolver = null;
  var lastGeom = null;
  var lastSolvedSeatCount = 5;
  var lastSolvedScreen = "";
  var dismissedOfferKey = "";

  var activeScreen = "landing";
  var activeShell = null;      // OLMShellViews controller
  var liveChrome = null;       // OLMShellViews renderLiveChrome controller
  var boardCtrl = null;        // SCENE.create() controller
  var pacingQueue = null;      // OLMPacing.createPacingQueue()

  var pid = null;
  var profile = loadProfile();
  if (profile) pid = profile.pid;

  // Pending Incognito reclaim profile cache (prevents burning 10/hr POST /mark on retries)
  var pendingReclaimProfile = null;
  var pendingReclaimPromise = null; // { resolve, reject }

  // Connection & Lobby state
  var net = null;
  var host = false;
  var intentionalClose = false;
  var sceneCode = "";
  var joining = false;
  var retryingMark = false;
  var pingTimer = null;
  var reconnectTimer = null;
  var reconnectAttempts = 0;

  var lastLobbyMsg = null;
  var lobbySeats = 5;
  var lobbyMembers = [];
  var myReady = false;
  var lobbyAllReady = false;

  // Live Match & Choreography state (latestView decoupled from visual queue)
  var latestView = null;
  var curView = null;
  var roster = {};
  var portraits = {};
  var avatarLoops = {};
  var acceptGate = null;
  var firstView = true;
  var queue = [];
  var busy = false;
  var ended = false;
  var endWinner = null;
  var roundsSurvived = 0;
  var leftFn = null;
  var holdLeftFn = null;
  var wasHeld = false;
  var coldReady = false;
  var lastChatLine = "";
  var seenDragnetSeq = 0;
  var pendingEmptyInquest = null;
  var lastSheetGen = -1;
  var lastSheetPhase = "";
  var liveEventBarRows = [];
  var seizeInFlight = false;
  var seizeInFlightTimer = null;
  var seizeDismissedGen = -1;
  var lastTickHiddenAt = null;

  // Auxiliary 1-bit monochrome modal element (Edit Profile / Leave Match / Hold Choice)
  var auxModalEl = null;

  /* --------------------------------------------------------------------------
   * GLOBAL BANNER TOAST (0 AUDIO, 1-BIT MONOCHROME)
   * -------------------------------------------------------------------------- */
  function banner(text, holdMs, kind) {
    if (!bannerEl) bannerEl = $("banner");
    if (!bannerEl || !text) return;
    var noticeKind = (kind === "private" || kind === "phase" || kind === "system") ? kind : "system";
    bannerEl.setAttribute("data-notice-kind", noticeKind);
    bannerEl.textContent = String(text).toUpperCase();
    bannerEl.classList.add("on");
    bannerEl.style.display = "block";
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () {
      if (bannerEl) {
        bannerEl.classList.remove("on");
        bannerEl.style.display = "none";
      }
      bannerTimer = null;
    }, holdMs || 2200);
  }

  function resolveRelicDisplayName(rawKey) {
    var k = String(rawKey || "").trim();
    if (!k) return "RELIC";
    if (window.OLMCore && typeof window.OLMCore.resolveDisplayName === "function") {
      try {
        var resolved = window.OLMCore.resolveDisplayName(k);
        if (resolved) return String(resolved).toUpperCase();
      } catch (_) {}
    }
    var fallbackMap = {
      MAGNET: "PURGE", SHAKEDOWN: "TOLL", GEIGER: "OMEN",
      POISON: "VENOM", PASSPORT: "CHALICE", TERMS: "OATH",
      WARRANT: "INQUEST", DRAGNET: "VISION", HANDLER: "SEIZE"
    };
    var up = k.toUpperCase();
    return fallbackMap[up] || up;
  }

  var EVENT_BAR_BLOCKLIST = Object.freeze({
    special: true, inquest_empty: true, searched: true,
    trade_private: true, draw: true, tutorial_done: true,
    self_blank_draw: true, reload: true, announce: true,
    chamber_load: true, CHAMBER_LOAD: true,
    VISION: true, INQUEST: true, SEIZE: true,
    DRAGNET: true, WARRANT: true, HANDLER: true,
    vision: true, inquest: true, seize: true,
    dragnet: true, warrant: true, handler: true
  });

  function getEventBarLimit() {
    var vw = (lastGeom && lastGeom.viewport && lastGeom.viewport.width) || (typeof window !== "undefined" ? window.innerWidth : 390);
    return vw >= 768 ? 3 : 2;
  }

  function getLiveEventBarRows() {
    var limit = getEventBarLimit();
    if (liveEventBarRows.length > 0) {
      return liveEventBarRows.slice(-limit);
    }
    if (!busy && window.OLMLedger && window.OLMLedger.ChronicleStore && typeof window.OLMLedger.ChronicleStore.getBarEntries === "function") {
      try {
        return window.OLMLedger.ChronicleStore.getBarEntries(limit) || [];
      } catch (_) {}
    }
    return [];
  }

  function syncEventBarToChrome() {
    if (!liveChrome || activeScreen !== "live" || typeof liveChrome.update !== "function") return;
    liveChrome.update({ eventBarRows: getLiveEventBarRows() });
  }

  function commitPublicFeedItem(item, nextView) {
    if (!item || typeof item !== "object") return;
    var k = String(item.kind || item.type || "");
    if (!k || EVENT_BAR_BLOCKLIST[k] || EVENT_BAR_BLOCKLIST[k.toLowerCase()]) return;
    var actorStr = item.actor != null ? (typeof item.actor === "number" ? seatLabel(item.actor) : String(item.actor).toUpperCase()) : "";
    var targetStr = item.target != null
      ? (item.target === "SELF" ? "SELF" : (typeof item.target === "number" ? seatLabel(item.target) : String(item.target).toUpperCase()))
      : "";
    var v = nextView || curView || latestView;
    var actorPl = (v && typeof item.actor === "number") ? findSeat(v, item.actor) : null;
    var targetPl = (v && typeof item.target === "number") ? findSeat(v, item.target) : null;
    var row = {
      id: "ev-" + Date.now() + "-" + liveEventBarRows.length,
      round: roundsSurvived || 1,
      kind: k,
      actor: actorStr,
      actorTeam: actorPl ? normTeam(actorPl.team) : (item.actorTeam || null),
      icon: item.icon || item.iconKey || k,
      target: targetStr,
      targetTeam: targetPl ? normTeam(targetPl.team) : (item.targetTeam || null),
      delta: item.delta != null ? String(item.delta) : "",
      lethal: Boolean(item.lethal)
    };
    liveEventBarRows.push(row);
    if (liveEventBarRows.length > 24) liveEventBarRows.shift();
    syncEventBarToChrome();
  }

  /* --------------------------------------------------------------------------
   * AUXILIARY 1-BIT MONOCHROME MODAL (EDIT PROFILE / LEAVE MATCH / HOLD)
   * Strictly #000/#FFF/#666/#888, 0 gradients, 0 blur, 0 dashed, 0 audio
   * -------------------------------------------------------------------------- */
  var auxModalCleanup = null;
  function closeAuxModal() {
    try {
      if (typeof auxModalCleanup === "function") auxModalCleanup();
    } finally {
      auxModalCleanup = null;
    }
    if (auxModalEl && auxModalEl.parentNode) {
      auxModalEl.parentNode.removeChild(auxModalEl);
    }
    auxModalEl = null;
  }

  function openAuxModal(title, bodyEl, actions) {
    closeAuxModal();
    var backdrop = document.createElement("div");
    backdrop.className = "olm-aux-backdrop";
    backdrop.style.cssText =
      "position:fixed;inset:0;z-index:75;background:#000000;display:flex;" +
      "align-items:center;justify-content:center;padding:16px;";

    var card = document.createElement("div");
    card.className = "ol-sanctum-frame olm-aux-card";
    card.style.cssText =
      "width:min(360px,100%);background:#000000;color:#FFFFFF;border:2px solid #FFFFFF;" +
      "padding:20px;display:flex;flex-direction:column;gap:14px;";

    var hdr = document.createElement("div");
    hdr.className = "ol-type-title";
    hdr.style.cssText =
      "font-size:16px;letter-spacing:0.2em;text-transform:uppercase;text-align:center;" +
      "border-bottom:1px solid #444444;padding-bottom:10px;color:#FFFFFF;";
    hdr.textContent = title;
    card.appendChild(hdr);

    if (bodyEl) card.appendChild(bodyEl);

    var footer = document.createElement("div");
    footer.style.cssText = "display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:4px;";
    (actions || []).forEach(function (act) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = act.primary ? "ol-cta-stepped ol-cta-stepped--inverted" : "ol-cta-stepped";
      if (act.locked) {
        btn.className += " ol-locked";
        btn.disabled = true;
        btn.setAttribute("data-locked", "true");
      }
      btn.style.cssText = "min-height:44px;padding:8px 16px;font-size:12px;letter-spacing:0.2em;flex:1;";
      btn.textContent = act.label;
      btn.addEventListener("click", function () {
        if (typeof act.onClick === "function") act.onClick();
      });
      footer.appendChild(btn);
    });
    card.appendChild(footer);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
    auxModalEl = backdrop;
    return backdrop;
  }

  /* --------------------------------------------------------------------------
   * STRICT REACTIVE SEIZE · RE-AIM ELIGIBILITY (w2_09 CRITICAL-6)
   * -------------------------------------------------------------------------- */
  function findSeat(v, seatId) {
    if (!v || !Array.isArray(v.players)) return null;
    for (var i = 0; i < v.players.length; i++) {
      if (v.players[i].id === seatId) return v.players[i];
    }
    return null;
  }

  function meAlive(v) {
    var me = findSeat(v, v ? v.you : null);
    return Boolean(me && me.alive);
  }

  function canReactiveSeize(v) {
    if (!v || v.winner != null) return false;
    if (v.phase !== "decision" && v.phase !== "aiming") return false;
    if (v.current === v.you) return false; // Explicit non-shooter check (never !myTurn())
    if (!meAlive(v)) return false;
    if (!v.your_specials || (v.your_specials.HANDLER | 0) < 1) return false;
    if (!v.handler_available || !Array.isArray(v.seize_ids) || v.seize_ids.length === 0) return false;
    if (seizeDismissedGen === v.gen) return false;
    return true;
  }

  function seatLabel(id) {
    if (id == null) return "—";
    if (roster && roster[id]) return String(roster[id]).toUpperCase();
    return "SEAT " + id;
  }

  /* --------------------------------------------------------------------------
   * OLMSheetsV2 ENRICHMENT & SINGLE-SENDER DISPATCHER
   * -------------------------------------------------------------------------- */
  function buildSheetState(v, extra) {
    var base = v || latestView || curView || {};
    var chronicleEntries = (window.OLMLedger && window.OLMLedger.ChronicleStore && typeof window.OLMLedger.ChronicleStore.getEntries === "function")
      ? window.OLMLedger.ChronicleStore.getEntries()
      : [];
    var poisonByMap = {};
    if (Array.isArray(base.players)) {
      for (var i = 0; i < base.players.length; i++) {
        var pl = base.players[i];
        if (pl && pl.poison_by != null) {
          poisonByMap[pl.id] = seatLabel(pl.poison_by);
        }
      }
    }
    var sp = base.your_specials || {};
    var riteTotal = (sp.WARRANT | 0) + (sp.DRAGNET | 0) + (sp.HANDLER | 0);
    var out = Object.assign({}, base, {
      view: base,
      roster: roster,
      portraits: portraits,
      chronicle: chronicleEntries,
      tableCode: sceneCode,
      flipback_discount: Boolean(base.flipback_discount),
      handCap: handCapStatus(base.your_hand),
      poisonByMap: poisonByMap,
      ritesLabel: "RITES (" + riteTotal + ")"
    }, extra || {});
    return out;
  }

  function dispatchWire(wire) {
    if (!wire || typeof wire !== "object") return;
    // Block invalid needsTarget fallback payloads (w2_04 P0 / w2_06 P0-3)
    if (wire.needsTarget) {
      if (wire.type === "special" && wire.kind === "WARRANT") {
        handleTargetPicker({
          mode: "inquest",
          legalTargets: wire.legalTargets || [],
          onSelect: function (tid) { dispatchWire({ type: "special", kind: "WARRANT", target: tid }); }
        });
      } else if (wire.type === "handler_seize") {
        startReactiveSeizePick();
      }
      return;
    }
    if (!net) return;
    // Strict bluff secrecy: never leak client-only hasBluff metadata over WS
    var clean = Object.assign({}, wire);
    delete clean.hasBluff;
    delete clean.bluff;
    delete clean.needsTarget;
    delete clean.legalTargets;

    // Normalize trade_offer / flip / tax / action / special / warrant_take / handler_seize
    if (clean.type === "handler_seize") {
      if (!canReactiveSeize(latestView)) return;
      if (clean.gen == null && latestView) clean.gen = latestView.gen;
      seizeInFlight = true;
      if (seizeInFlightTimer) clearTimeout(seizeInFlightTimer);
      seizeInFlightTimer = setTimeout(function () { seizeInFlight = false; }, 4000);
    }

    // ZERO Eye VFX on Rite casts (VISION / INQUEST / SEIZE) — send WS message ONLY!
    net.send(clean);
  }

  function handleExchangeCounter(info) {
    var text = info && info.suggestedText ? String(info.suggestedText) : "";
    if (text && net && latestView && latestView.phase === "talk" && meAlive(latestView) && !latestView.hold) {
      net.send({ type: "chat", text: text.slice(0, 200) });
      banner("COUNTER SENT TO WHISPERS");
    }
    if (window.OLMSheetsV2) {
      window.OLMSheetsV2.close("counter", true);
    }
  }

  function handleTargetPicker(spec) {
    if (!spec || !boardCtrl || typeof boardCtrl.pickSeat !== "function") return;
    var mode = String(spec.mode || "item").toLowerCase();
    var legal = Array.isArray(spec.legalTargets) ? spec.legalTargets : [];
    // Close non-mandatory sheet while picking a seat on the live board
    if (window.OLMSheetsV2 && window.OLMSheetsV2.isOpen()) {
      var active = window.OLMSheetsV2.getActiveMenu();
      if (active && !active.mandatory) window.OLMSheetsV2.close("pick_target");
    }
    // allowAimGaze is TRUE ONLY for "shoot" (strictly FALSE for inquest/seize/trade/item!)
    var allowAimGaze = (mode === "shoot");
    boardCtrl.pickSeat(mode, legal, {
      allowAimGaze: allowAimGaze,
      label: spec.label || spec.title || "SELECT A SOUL"
    }).then(function (targetId) {
      if (targetId != null && typeof spec.onSelect === "function") {
        spec.onSelect(targetId);
      }
    });
  }

  function offerKeyFor(v) {
    if (!v || !v.pending_offer) return "";
    return String(v.pending_offer.from) + ":" + String(v.pending_offer.to) + ":" + String(v.gen);
  }

  function handleSheetClose(menuId, reason) {
    // Note: VISION tutorial_ack is already emitted by sheets_v2.js handleCloseVision via onDispatch.
    if (menuId === "exchange" && reason === "user" && latestView && latestView.pending_offer && latestView.pending_offer.to === latestView.you) {
      dismissedOfferKey = offerKeyFor(latestView);
    }
  }

  function openSheet(menuId, extraState, opts) {
    if (!window.OLMSheetsV2) return;
    // Strict absent-scan guard for OMEN (w2_03 H2)
    if (menuId === "omen" && !(latestView && latestView.scan)) return;
    if (latestView) {
      if (typeof latestView.gen === "number") lastSheetGen = latestView.gen;
      lastSheetPhase = String(latestView.phase || "");
    }
    var st = buildSheetState(latestView || curView || {}, extraState);
    window.OLMSheetsV2.open(menuId, st, opts || {});
    syncSheetTimer();
  }

  function syncSheetTimer() {
    if (!window.OLMSheetsV2 || !window.OLMSheetsV2.isOpen() || !latestView) return;
    var secs = leftFn ? leftFn(Date.now()) : null;
    window.OLMSheetsV2.updateTimer({
      secs: secs,
      phase: latestView.phase || "talk",
      urgent: latestView.phase === "aiming" || latestView.phase === "decision" || latestView.phase === "tax" || (secs != null && secs < 10)
    });
  }

  /* --------------------------------------------------------------------------
   * REACTIVE SEIZE · RE-AIM TARGET PICKER (0 EYE VFX, 0 REDIRECT ARC)
   * -------------------------------------------------------------------------- */
  function startReactiveSeizePick() {
    if (!canReactiveSeize(latestView) || !boardCtrl) return;
    var targets = latestView.seize_ids.slice();
    var capturedGen = latestView.gen;
    boardCtrl.pickSeat("seize", targets, {
      allowAimGaze: false,
      label: "SEIZE · RE-AIM — SELECT TARGET"
    }).then(function (targetId) {
      if (targetId == null) return;
      if (!canReactiveSeize(latestView)) return;
      dispatchWire({
        type: "handler_seize",
        target: targetId,
        gen: latestView ? latestView.gen : capturedGen
      });
    });
  }

  /* --------------------------------------------------------------------------
   * LIVE CHROME SYNC (BAND 1..5)
   * -------------------------------------------------------------------------- */
  function buildYouSeatState(v) {
    if (!v || v.you == null) return null;
    var pl = findSeat(v, v.you) || { id: v.you, team: "RED", cover: 3, alive: true };
    var grace = pl.cover != null ? pl.cover : (pl.grace != null ? pl.grace : 3);
    var isClaimed = Boolean(pl.alive === false || grace <= 0);
    var nt = normTeam(pl.team);
    var side = v.teams_active === false ? "ffa" : (nt === "BLUE" ? "sinner" : "saint");
    var statuses = [];
    if (!isClaimed) {
      if (v.phase === "aiming" && v.current === v.you) statuses.push("AIMING");
      if (pl.poisoned || pl.poison_by != null) statuses.push("BLEEDING");
      if (Array.isArray(pl.immune_from) && pl.immune_from.length > 0) statuses.push("SWORN");
      if (pl.shaken || pl.taxed) statuses.push("TAXED");
    }
    var rawPort = (portraits && portraits[v.you] != null) ? portraits[v.you] : (pl.portrait != null ? pl.portrait : (v.you % 12));
    var youLoop = (avatarLoops && (avatarLoops[v.you] || avatarLoops[String(v.you)])) || (profile && profile.avatar_loop) || null;
    return {
      id: v.you,
      initials: seatLabel(v.you),
      portrait: validPortrait(rawPort) ? rawPort : (v.you % 12),
      avatar_loop: youLoop,
      side: side,
      grace: isClaimed ? 0 : grace,
      maxGrace: (window.THEME && window.THEME.MAX_COVER) || 5,
      isActiveTurn: Boolean(v.current === v.you && v.winner == null && !isClaimed),
      isClaimed: isClaimed,
      isFading: Boolean(!isClaimed && grace >= 1 && grace <= 2),
      isLethalTarget: false,
      statuses: statuses,
      pickLegal: false,
      pickMode: null
    };
  }

  function buildLiveChromePatch(v) {
    if (!v) return null;
    var isYourMove = Boolean(v.you != null && v.current === v.you && v.winner == null);
    var isMyTurn = (isYourMove && !busy && !v.hold);
    var secs = leftFn ? leftFn(Date.now()) : null;
    var phaseKey = String(v.phase || "talk").toLowerCase();
    var totalSecs = phaseKey === "talk" ? 60 : (phaseKey === "decision" ? 30 : (phaseKey === "aiming" ? 5 : 30));

    var actionLabel = "YOUR MOVE";
    var actionSub = "TAP TO ACT";
    var actionEnabled = false;
    var actionLockedTag = "WAIT TURN";

    var po = v.pending_offer;
    if (v.winner != null) {
      actionEnabled = false;
      actionLockedTag = "SETTLED";
    } else if (v.hold) {
      actionEnabled = false;
      actionLockedTag = "HELD";
    } else if (po && po.to === v.you) {
      actionEnabled = true;
      actionLabel = "OFFER";
      actionSub = "RESPOND NOW";
    } else if (v.warrant_pick) {
      actionEnabled = true;
      actionLabel = "INQUEST";
      actionSub = "CLAIM RELIC";
    } else if (v.phase === "tax" && v.current === v.you) {
      actionEnabled = true;
      actionLabel = "PAY TOLL";
      actionSub = "REQUIRED";
    } else if (isMyTurn && (phaseKey === "talk" || phaseKey === "decision" || phaseKey === "aiming")) {
      actionEnabled = true;
      actionLabel = "YOUR MOVE";
      actionSub = phaseKey === "talk" ? "TALK · PASS TALK" : "SHOOT · CONVERT";
    } else if (phaseKey === "aiming") {
      actionEnabled = false;
      actionLockedTag = "AIMING";
    }

    var canSeize = canReactiveSeize(v);
    var shooterInit = seatLabel(v.current);

    // Private OMEN scan telemetry (strictly caster-only when v.scan != null, zero persistent chamber hints)
    var telemetryText = null;
    var telemetryLethal = false;
    if (v.scan && typeof v.scan.of === "number" && v.scan.of > 0) {
      telemetryText = "OMEN · NEXT " + v.scan.of + " · " + v.scan.live + " LIVE";
      telemetryLethal = v.scan.live >= v.scan.of;
    } else if (v.poison_armed) {
      telemetryText = "VENOM ARMED";
      telemetryLethal = true;
    }

    var whispersLocked = !(v.phase === "talk" && meAlive(v) && v.winner == null && !v.hold);
    var seatCount = Array.isArray(v.order) && v.order.length ? v.order.length : (Array.isArray(v.players) ? v.players.length : 5);

    return {
      stageMode: "live", // CRITICAL: never pass `seats` array to renderLiveChrome or canvasSlotEl hides!
      seatCount: seatCount,
      isMyTurn: isYourMove,
      winner: v.winner != null ? v.winner : null,
      youSeat: buildYouSeatState(v),
      eventBarRows: getLiveEventBarRows(),
      activeInitials: shooterInit,
      tableCode: sceneCode,
      phase: String(v.phase || "TALK").toUpperCase(),
      isBonus: Boolean(v.bonus),
      secsRemaining: secs != null ? Math.ceil(secs) : null,
      totalSecs: totalSecs,
      metaText: sceneCode ? ("TABLE " + sceneCode) : "",
      telemetryText: telemetryText,
      telemetryLethal: telemetryLethal,
      whisperTicker: lastChatLine || (whispersLocked ? "TABLE WHISPERS · SILENCE DURING ACTION" : "TABLE WHISPERS · TAP TO SPEAK"),
      whispersLocked: whispersLocked,
      ledgerLocked: v.winner != null,
      actionEnabled: actionEnabled,
      actionLabel: actionLabel,
      actionSubLabel: actionSub,
      actionLockedTag: actionLockedTag,
      relicCount: countHand(v.your_hand),
      relicsLocked: v.winner != null,
      seizeOverride: {
        active: canSeize,
        available: canSeize,
        spent: false,
        shooterInitials: shooterInit,
        targetInitials: "",
        targetGrace: null,
        secsRemaining: secs != null ? Math.max(0, Math.ceil(secs)) : 5
      }
    };
  }

  function syncViewportSolver(screenName, seatCount) {
    if (!viewportSolver) return;
    var sc = Math.max(5, Math.min(12, (seatCount | 0) || lastSolvedSeatCount || 5));
    var scr = screenName || activeScreen || "landing";
    if (typeof viewportSolver.update === "function") {
      if (sc !== lastSolvedSeatCount || scr !== lastSolvedScreen) {
        lastSolvedSeatCount = sc;
        lastSolvedScreen = scr;
        viewportSolver.update({ seatCount: sc, screen: scr });
        return;
      }
    }
    if (typeof viewportSolver.forceSolve === "function") {
      viewportSolver.forceSolve();
    }
  }

  function syncLiveChrome() {
    if (!liveChrome || activeScreen !== "live" || !latestView) return;
    var patch = buildLiveChromePatch(latestView);
    if (patch) {
      liveChrome.update(patch);
      if (patch.seatCount && patch.seatCount !== lastSolvedSeatCount) {
        syncViewportSolver("live", patch.seatCount);
      }
    }
  }

  /* --------------------------------------------------------------------------
   * SCREEN NAVIGATION (ALL 5 OLMShellViews SCREENS)
   * -------------------------------------------------------------------------- */
  function destroyBoard() {
    if (boardCtrl && typeof boardCtrl.destroy === "function") {
      try { boardCtrl.destroy(); } catch (_) {}
    }
    boardCtrl = null;
    window.__scene = null;
    if (pacingQueue && typeof pacingQueue.reset === "function") pacingQueue.reset();
    liveChrome = null;
  }

  function mountShell(screenName, state, callbacks) {
    closeAuxModal();
    if (window.OLMSheetsV2 && window.OLMSheetsV2.isOpen()) {
      window.OLMSheetsV2.close("screen_change", true);
    }
    if (screenName !== "live") {
      destroyBoard();
    }
    activeScreen = screenName;
    if (window.OLMShellViews && typeof window.OLMShellViews.mount === "function") {
      activeShell = window.OLMShellViews.mount(appRoot, screenName, state || {}, callbacks || {});
    }
    if (screenName !== "live") {
      syncViewportSolver(screenName, lastSolvedSeatCount);
    }
    return activeShell;
  }

  /* --- Screen 1: Landing Monument + Incognito Restore Soul Mark --- */
  function gotoLanding(opts) {
    var o = opts || {};
    var init = profile ? parseInitials(profile.initials) : { fi: "", li: "" };
    var defaultPortrait = profile && validPortrait(profile.portrait) ? profile.portrait : 0;

    mountShell("landing", {
      initials: init.fi + init.li,
      portraitIdx: defaultPortrait,
      avatar_loop: (profile && profile.avatar_loop) || null,
      drawerOpen: Boolean(o.drawerOpen),
      restoreMode: o.restoreMode || "reclaim"
    }, {
      onEnterSanctum: function (payload) {
        return api("POST", "/mark", {
          fi: payload.fi,
          li: payload.li,
          portrait: payload.portrait,
          avatar_loop: payload.avatar_loop || null
        }).then(function (prof) {
          saveProfile(prof);
          gotoDashboard();
          return prof;
        });
      },
      onReclaimSeat: function (payload) {
        var code = String(payload.code || "").trim().toUpperCase();
        var fi = payload.fi;
        var li = payload.li;
        var portrait = payload.portrait;

        // Reuse cached pending profile to avoid burning 10/hr POST /mark quota on retries (w2_04 P0)
        var ensurePid;
        if (profile && profile.pid && parseInitials(profile.initials).fi === fi && parseInitials(profile.initials).li === li && profile.portrait === portrait) {
          ensurePid = Promise.resolve(profile);
        } else if (pendingReclaimProfile && pendingReclaimProfile.pid) {
          var prev = parseInitials(pendingReclaimProfile.initials);
          if (prev.fi === fi && prev.li === li && pendingReclaimProfile.portrait === portrait) {
            ensurePid = Promise.resolve(pendingReclaimProfile);
          } else {
            ensurePid = api("PATCH", "/mark", {
              pid: pendingReclaimProfile.pid,
              fi: fi,
              li: li,
              portrait: portrait
            }).then(function (updated) {
              pendingReclaimProfile = updated;
              return updated;
            });
          }
        } else {
          ensurePid = api("POST", "/mark", { fi: fi, li: li, portrait: portrait }).then(function (created) {
            pendingReclaimProfile = created;
            return created;
          });
        }

        return ensurePid.then(function (prof) {
          return new Promise(function (resolve, reject) {
            pendingReclaimPromise = { resolve: resolve, reject: reject, profile: prof };
            connect(code, false, prof.pid, true);
          });
        });
      },
      onRestoreMark: function (payload) {
        var q = "?fi=" + encodeURIComponent(payload.fi) +
                "&li=" + encodeURIComponent(payload.li) +
                "&pid=" + encodeURIComponent(String(payload.pid || "").trim().toUpperCase());
        return api("GET", "/mark" + q).then(function (prof) {
          saveProfile(prof);
          gotoDashboard();
          return prof;
        });
      }
    });
  }

  /* --- Screen 2: Dashboard / Sanctum Hall --- */
  function openEditProfileModal() {
    if (!profile) return;
    var curInit = parseInitials(profile.initials);
    var editPortrait = validPortrait(profile.portrait) ? profile.portrait : 0;
    var editAvatarLoop = profile.avatar_loop || null;
    var editCamWidget = null;

    var wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;flex-direction:column;gap:12px;";

    var row = document.createElement("div");
    row.style.cssText = "display:flex;gap:8px;align-items:center;justify-content:center;";
    var fiIn = document.createElement("input");
    fiIn.type = "text"; fiIn.maxLength = 1; fiIn.value = curInit.fi;
    fiIn.style.cssText = "width:52px;height:44px;background:#000;color:#FFF;border:2px solid #FFF;text-align:center;font-size:20px;text-transform:uppercase;";
    var liIn = document.createElement("input");
    liIn.type = "text"; liIn.maxLength = 1; liIn.value = curInit.li;
    liIn.style.cssText = "width:52px;height:44px;background:#000;color:#FFF;border:2px solid #FFF;text-align:center;font-size:20px;text-transform:uppercase;";
    row.appendChild(fiIn);
    row.appendChild(liIn);
    wrap.appendChild(row);

    var grid = document.createElement("div");
    grid.style.cssText = "display:grid;grid-template-columns:repeat(4,1fr);gap:6px;";
    if (window.DecoArt && window.DecoArt.Entry && typeof window.DecoArt.Entry.mountPortraitSelector === "function") {
      window.DecoArt.Entry.mountPortraitSelector(grid, {
        selectedIdx: editPortrait,
        cellSize: 36,
        onSelect: function (idx) { editPortrait = idx; editAvatarLoop = null; }
      });
    }
    wrap.appendChild(grid);

    var camRow = document.createElement("div");
    camRow.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:6px;";
    var camBtn = document.createElement("button");
    camBtn.type = "button";
    camBtn.textContent = editAvatarLoop ? "RECAPTURE 1-BIT CAMERA LOOP ✓" : "CAPTURE 1-BIT CAMERA LOOP";
    camBtn.style.cssText = "background:#000;color:#FFF;border:1px solid #FFF;padding:6px 10px;font-size:11px;cursor:pointer;letter-spacing:0.08em;";
    var camSlot = document.createElement("div");
    camBtn.addEventListener("click", function () {
      if (!window.OLMCameraAvatar || typeof window.OLMCameraAvatar.mountCaptureWidget !== "function") {
        errEl.textContent = "CAMERA UNAVAILABLE";
        return;
      }
      if (editCamWidget && typeof editCamWidget.destroy === "function") { editCamWidget.destroy(); editCamWidget = null; }
      camSlot.innerHTML = "";
      editCamWidget = window.OLMCameraAvatar.mountCaptureWidget(camSlot, {
        mode: "inline",
        allowArterial: false,
        onUseLoop: function (lp) {
          editAvatarLoop = lp || null;
          camBtn.textContent = editAvatarLoop ? "RECAPTURE 1-BIT CAMERA LOOP ✓" : "CAPTURE 1-BIT CAMERA LOOP";
          if (editCamWidget && typeof editCamWidget.destroy === "function") { editCamWidget.destroy(); editCamWidget = null; }
          camSlot.innerHTML = "";
        },
        onFallback: function () {
          if (editCamWidget && typeof editCamWidget.destroy === "function") { editCamWidget.destroy(); editCamWidget = null; }
          camSlot.innerHTML = "";
        },
        onCancel: function () {
          if (editCamWidget && typeof editCamWidget.destroy === "function") { editCamWidget.destroy(); editCamWidget = null; }
          camSlot.innerHTML = "";
        }
      });
    });
    camRow.appendChild(camBtn);
    camRow.appendChild(camSlot);
    wrap.appendChild(camRow);

    var errEl = document.createElement("div");
    errEl.style.cssText = "font-size:11px;color:#FFFFFF;text-align:center;min-height:14px;";
    wrap.appendChild(errEl);

    openAuxModal("EDIT SOUL MARK", wrap, [
      { label: "CANCEL", onClick: closeAuxModal },
      {
        label: "SAVE MARK",
        primary: true,
        onClick: function () {
          var fi = fiIn.value.toUpperCase().replace(/[^A-Z]/g, "").charAt(0);
          var li = liIn.value.toUpperCase().replace(/[^A-Z]/g, "").charAt(0);
          if (!fi || !li) { errEl.textContent = "ENTER TWO INITIALS"; return; }
          api("PATCH", "/mark", { pid: profile.pid, fi: fi, li: li, portrait: editPortrait, avatar_loop: editAvatarLoop })
            .catch(function (e) {
              if (e && (e.status === 404 || e.code === "MARK_NOT_FOUND")) {
                return api("POST", "/mark", { pid: profile.pid, fi: fi, li: li, portrait: editPortrait, avatar_loop: editAvatarLoop });
              }
              throw e;
            })
            .then(function (updated) {
              saveProfile(updated);
              closeAuxModal();
              if (activeScreen === "dashboard" && activeShell && activeShell.update) {
                activeShell.update({ profile: { initials: updated.initials, portrait: updated.portrait, pid: updated.pid, avatar_loop: updated.avatar_loop || null } });
              }
              banner("SOUL MARK UPDATED");
            })
            .catch(function (e) {
              errEl.textContent = fmtErr(e && e.message);
            });
        }
      }
    ]);
    auxModalCleanup = function () {
      if (editCamWidget && typeof editCamWidget.destroy === "function") {
        editCamWidget.destroy();
        editCamWidget = null;
      }
    };
  }

  function gotoDashboard(notice) {
    if (!profile) { gotoLanding(); return; }
    if (notice) banner(notice);

    var dashCtrl = mountShell("dashboard", {
      profile: {
        initials: profile.initials,
        portrait: validPortrait(profile.portrait) ? profile.portrait : 0,
        pid: profile.pid
      },
      joinCode: "",
      activeTables: [],
      pendingAction: null,
      errorMessage: "",
      allowThreeCharCode: true
    }, {
      onCreateTable: function () {
        if (dashCtrl && dashCtrl.update) dashCtrl.update({ pendingAction: "create", errorMessage: "" });
        connect("", true);
      },
      onJoinCodeChange: function () {},
      onJoinTable: function (code) {
        var c = String(code || "").trim().toUpperCase();
        if (c.length < 3) return;
        if (dashCtrl && dashCtrl.update) dashCtrl.update({ pendingAction: "join", errorMessage: "" });
        connect(c, false);
      },
      onRejoinTable: function (code) {
        var c = String(code || "").trim().toUpperCase();
        if (!c) return;
        if (dashCtrl && dashCtrl.update) dashCtrl.update({ pendingAction: "join", errorMessage: "" });
        connect(c, false);
      },
      onEditProfile: openEditProfileModal,
      onReturnToEntry: function () { gotoLanding(); },
      onOpenCodex: function () { openSheet("codex", {}); }
    });

    api("GET", "/journeys?pid=" + encodeURIComponent(profile.pid))
      .then(function (res) {
        if (activeScreen !== "dashboard" || !dashCtrl || !dashCtrl.update) return;
        var list = Array.isArray(res.journeys) ? res.journeys : [];
        var tables = list.map(function (x) {
          var seated = x.seated != null ? x.seated : (x.humans != null ? x.humans : (x.players != null ? x.players : null));
          return {
            code: x.code,
            phase: "live",
            seatsSeated: seated,
            seatsTotal: x.seats || 5,
            locked: false
          };
        });
        dashCtrl.update({ activeTables: tables });
      })
      .catch(function () {});
  }

  /* --- Screen 3: 5p–12p Lobby --- */
  function buildLobbyViewState(m) {
    var total = Math.max(5, Math.min(12, (m && m.seats) || lobbySeats || 5));
    var members = (m && Array.isArray(m.members)) ? m.members : [];
    var youIdx = (m && typeof m.you === "number") ? m.you : -1;
    var seats = [];
    for (var i = 0; i < total; i++) {
      if (i < members.length) {
        var mem = members[i];
        seats.push({
          type: "human",
          initials: mem.name || "A.K.",
          name: mem.name || "A.K.",
          portrait: validPortrait(mem.portrait) ? mem.portrait : (i % 12),
          isHost: Boolean(mem.host),
          host: Boolean(mem.host),
          isSelf: i === youIdx,
          ready: Boolean(mem.ready)
        });
      } else {
        // Auto-fill Shade slot so emptyCount === 0 and + SHADE expands 5p -> 12p via { type: "seats", n }
        seats.push({
          type: "shade",
          initials: "SHADE",
          portrait: i % 12
        });
      }
    }
    var myMem = (youIdx >= 0 && youIdx < members.length) ? members[youIdx] : null;
    myReady = myMem ? Boolean(myMem.ready) : myReady;
    lobbyAllReady = Boolean(m && m.all_ready);
    lobbySeats = total;
    lobbyMembers = members;

    return {
      code: (m && m.code) || sceneCode || "",
      totalSeats: total,
      seats: seats,
      isHost: Boolean(m ? m.host : host),
      myReady: myReady,
      allReady: lobbyAllReady,
      serverAutoShade: true,
      showHostReady: true
    };
  }

  function gotoLobby(m) {
    lastLobbyMsg = m || lastLobbyMsg;
    var st = buildLobbyViewState(lastLobbyMsg);
    if (activeScreen === "lobby" && activeShell && activeShell.update) {
      activeShell.update(st);
      return;
    }
    mountShell("lobby", st, {
      onAddShade: function () {
        if (!net || !host) return;
        if (lobbySeats < 12) net.send({ type: "seats", n: lobbySeats + 1 });
      },
      onSetSeatCount: function (n) {
        if (!net || !host) return;
        var clamped = Math.max(Math.max(5, lobbyMembers.length), Math.min(12, n | 0));
        net.send({ type: "seats", n: clamped });
      },
      onKickSeat: function (idx) {
        if (!net || !host) return;
        if (idx > 0 && idx < lobbyMembers.length) {
          net.send({ type: "kick", idx: idx });
        } else if (idx >= lobbyMembers.length && lobbySeats > Math.max(5, lobbyMembers.length)) {
          // Clicking ✕ on a Shade slot shrinks seat count down to min(5, humans) — NEVER sends kick for Shade!
          net.send({ type: "seats", n: lobbySeats - 1 });
        }
      },
      onToggleReady: function (on) {
        if (!net) return;
        net.send({ type: "ready", on: Boolean(on) });
      },
      onBeginRitual: function () {
        if (!net || !host) return;
        if (!lobbyAllReady) {
          banner("NOT EVERYONE IS READY");
          return;
        }
        net.send({ type: "start" });
      },
      onDisband: function () {
        if (!net || !host) return;
        net.send({ type: "disband" });
      },
      onLeaveTable: function () {
        if (net) net.send({ type: "leave" });
        else returnToDashboard();
      },
      onCopyCode: function () { banner("TABLE CODE COPIED"); },
      onOpenCodex: function () { openSheet("codex", {}); }
    });
  }

  /* --- Screen 4: Live Match Chrome + Unified Canvas2D Board --- */
  function openLeaveMatchModal() {
    var msg = document.createElement("div");
    msg.style.cssText = "font-size:12px;color:#888888;text-align:center;line-height:1.5;";
    msg.textContent = "A SHADE WILL TAKE YOUR SEAT. YOU MAY RECLAIM YOUR SEAT LATER WITH YOUR TABLE CODE, INITIALS & FACE.";
    openAuxModal("LEAVE MATCH", msg, [
      { label: "STAY", onClick: closeAuxModal },
      {
        label: "LEAVE TO SHADE",
        primary: true,
        onClick: function () {
          closeAuxModal();
          if (net) net.send({ type: "leave_match" });
          else returnToDashboard();
        }
      }
    ]);
  }

  function handleLiveActionClick() {
    if (!latestView || latestView.winner != null || latestView.hold) return;
    var po = latestView.pending_offer;
    if (po && po.to === latestView.you) {
      openSheet("exchange", { mode: "incoming" });
      return;
    }
    if (latestView.warrant_pick) {
      openSheet("inquest", {}, { mandatory: true });
      return;
    }
    if (latestView.phase === "tax" && latestView.current === latestView.you) {
      openSheet("toll", {}, { mandatory: true });
      return;
    }
    if (latestView.current === latestView.you && !busy) {
      openSheet("yourMove", {});
    }
  }

  function ensureLiveMatchMounted(initialView) {
    if (activeScreen === "live" && liveChrome && boardCtrl) return;

    var patch = buildLiveChromePatch(initialView || { phase: "talk", players: [], order: [0, 1, 2, 3, 4], you: 0, current: 0 });
    liveChrome = mountShell("live", patch, {
      onExit: openLeaveMatchModal,
      onCodex: function () { openSheet("codex", {}); },
      onLedger: function () { openSheet("ledger", {}); },
      onAction: handleLiveActionClick,
      onRelics: function () { openSheet("sanctum", {}); },
      onSeize: startReactiveSeizePick,
      onSeizePass: function () {
        if (latestView) seizeDismissedGen = latestView.gen;
        syncLiveChrome();
      },
      onWhisperSend: function (text) {
        if (!net || !text) return;
        net.send({ type: "chat", text: String(text).slice(0, 200) });
      },
      onWhispersToggle: function () {},
      onEventBarClick: function () { openSheet("ledger", {}); },
      onStageResize: function (geom) {
        lastGeom = geom;
        if (boardCtrl && geom && geom.stage && typeof boardCtrl.resize === "function") {
          boardCtrl.resize(geom.stage.w, geom.stage.h, geom);
        }
      }
    });

    var mountEl = liveChrome && typeof liveChrome.getStageMountEl === "function" ? liveChrome.getStageMountEl() : null;
    if (mountEl && window.SCENE && typeof window.SCENE.create === "function") {
      boardCtrl = window.SCENE.create(mountEl, {
        onSeatClick: function () {}
      });
      if (typeof boardCtrl.setDockSelfRefs === "function" && liveChrome) {
        boardCtrl.setDockSelfRefs({
          reliquaryEl: typeof liveChrome.getYouReliquaryEl === "function" ? liveChrome.getYouReliquaryEl() : null,
          portraitEl: typeof liveChrome.getYouPortraitEl === "function" ? liveChrome.getYouPortraitEl() : null,
          pipsEl: typeof liveChrome.getYouPipsEl === "function" ? liveChrome.getYouPipsEl() : null,
          badgesEl: typeof liveChrome.getYouBadgesEl === "function" ? liveChrome.getYouBadgesEl() : null,
          fxOverlayCanvas: typeof liveChrome.getFxOverlayCanvas === "function" ? liveChrome.getFxOverlayCanvas() : null,
          shellEl: liveChrome.el || liveChrome.root || null
        });
      }
      window.__scene = boardCtrl;
    }

    if (window.OLMPacing && typeof window.OLMPacing.createPacingQueue === "function") {
      pacingQueue = window.OLMPacing.createPacingQueue({
        viewerSeat: initialView && Number.isInteger(initialView.you) ? initialView.you : null
      });
    }

    if (window.CHOREO && typeof window.CHOREO.bind === "function" && boardCtrl) {
      window.CHOREO.bind(boardCtrl, pacingQueue, {
        onBanner: function (text, ms, kind) { banner(text, ms, kind || "system"); },
        onFeedItem: function (item, beat, nextView) { commitPublicFeedItem(item, nextView); },
        onBeatStart: function () { syncEventBarToChrome(); }
      });
    }

    syncViewportSolver("live", patch && patch.seatCount ? patch.seatCount : 5);
  }

  /* --- Screen 5: Winner Monument --- */
  function gotoWinner(winnerSeatId) {
    ended = true;
    endWinner = winnerSeatId;
    saveTableCode("");
    if (window.TUTORIAL_COACH && typeof window.TUTORIAL_COACH.update === "function") {
      window.TUTORIAL_COACH.update(null, null);
    }

    var v = latestView || curView || {};
    var players = Array.isArray(v.players) ? v.players : [];
    var hasWinner = typeof winnerSeatId === "number" && Number.isInteger(winnerSeatId);
    var winnerPlayer = hasWinner ? findSeat(v, winnerSeatId) : null;
    var winnerName = hasWinner ? seatLabel(winnerSeatId) : null;
    var rawPort = hasWinner && portraits && portraits[winnerSeatId] != null ? portraits[winnerSeatId] : null;
    var winnerPortraitIdx = validPortrait(rawPort) ? rawPort : (hasWinner ? (winnerSeatId % 12) : null);
    var soulsClaimed = 0;
    for (var i = 0; i < players.length; i++) {
      if (!players[i].alive) soulsClaimed += 1;
    }
    var finalAllegiance = "NONE";
    if (hasWinner && winnerPlayer) {
      var nt = normTeam(winnerPlayer.team);
      finalAllegiance = v.teams_active === false ? "LONE SOUL" : (nt === "RED" ? "SAINT" : (nt === "BLUE" ? "SINNER" : "LONE SOUL"));
    }

    mountShell("winner", {
      winnerName: winnerName,
      winnerPortraitIdx: winnerPortraitIdx,
      isLocalWinner: hasWinner && winnerSeatId === v.you,
      roundsSurvived: roundsSurvived > 0 ? roundsSurvived : "—",
      soulsClaimed: soulsClaimed || Math.max(0, players.length - (hasWinner ? 1 : 0)),
      seats: players.length || 5,
      finalAllegiance: finalAllegiance,
      recordUrl: sceneCode ? ("/session/" + encodeURIComponent(sceneCode) + "/record") : null,
      tableCode: sceneCode
    }, {
      onReturnToSanctum: function () { returnToDashboard(); }
    });
  }

  /* --------------------------------------------------------------------------
   * IN-MATCH HOLD / COLD-BOOT VOTE / HOLD EXPIRY CHOICE OVERLAYS
   * -------------------------------------------------------------------------- */
  function syncHoldOverlay(v) {
    if (!v || !v.hold) {
      if (wasHeld) {
        wasHeld = false;
        closeAuxModal();
        if (boardCtrl && typeof boardCtrl.setHold === "function") boardCtrl.setHold(null, false);
        if (boardCtrl && typeof boardCtrl.resumeBeat === "function") boardCtrl.resumeBeat();
      }
      return;
    }

    wasHeld = true;
    var h = v.hold;
    var hv = v.hold_vote || null;
    if (boardCtrl && typeof boardCtrl.setHold === "function") {
      boardCtrl.setHold(h, Boolean(hv && hv.cold));
    }

    if (hv && hv.cold) {
      coldReady = Boolean(hv.ready && hv.ready[v.you]);
      var body = document.createElement("div");
      body.style.cssText = "font-size:12px;color:#888888;text-align:center;line-height:1.5;";
      body.textContent = "THE SANCTUM WAS RESTORED. ALL SEATED SOULS MUST CONFIRM READY TO RESUME.";
      openAuxModal("SANCTUM PAUSED", body, [
        {
          label: coldReady ? "READY ✓ (TAP TO CANCEL)" : "I AM READY",
          primary: !coldReady,
          onClick: function () {
            if (net) net.send({ type: "ready", on: !coldReady });
          }
        }
      ]);
      return;
    }

    if (h.expired && h.chooser === v.you) {
      var expBody = document.createElement("div");
      expBody.style.cssText = "font-size:12px;color:#888888;text-align:center;line-height:1.5;";
      expBody.textContent = "DISCONNECT HOLD EXPIRED. SUMMON SHADES FOR MISSING SOULS OR END THE WAGER.";
      openAuxModal("HOLD EXPIRED", expBody, [
        {
          label: "SUMMON SHADES",
          primary: true,
          onClick: function () {
            closeAuxModal();
            if (net) net.send({ type: "hold_choice", kind: "bot" });
          }
        },
        {
          label: "END WAGER",
          onClick: function () {
            closeAuxModal();
            if (net) net.send({ type: "hold_choice", kind: "end" });
          }
        }
      ]);
      return;
    }

    // Standard disconnect wait scrim
    var missingNames = (Array.isArray(h.missing) ? h.missing : []).map(seatLabel).join(", ") || "A SOUL";
    var waitBody = document.createElement("div");
    waitBody.style.cssText = "font-size:12px;color:#888888;text-align:center;line-height:1.5;";
    waitBody.textContent = "AWAITING " + missingNames + " TO RECONNECT.";
    openAuxModal("MATCH HELD", waitBody, []);
  }

  /* --------------------------------------------------------------------------
   * CHRONICLE INGESTION & STALE VISION GUARD
   * -------------------------------------------------------------------------- */
  function ingestChronicle(v) {
    if (!window.OLMLedger || !window.OLMLedger.ChronicleStore || typeof window.OLMLedger.ChronicleStore.ingest !== "function") return;
    var evs = Array.isArray(v.events) ? v.events : [];
    if (evs.length === 0) return;

    // Enrich flip events with post-flip normalized to_team ("RED"|"BLUE") per w2_06 P1-4
    var enrichedEvents = evs.map(function (ev) {
      if (ev && ev.type === "flip" && ev.target != null && !ev.to_team) {
        var pl = findSeat(v, ev.target);
        if (pl && pl.team) {
          return Object.assign({}, ev, { to_team: normTeam(pl.team) });
        }
      }
      return ev;
    });

    for (var i = 0; i < enrichedEvents.length; i++) {
      var t = enrichedEvents[i] && enrichedEvents[i].type;
      if (t === "announce" || t === "reload") roundsSurvived += 1;
    }

    window.OLMLedger.ChronicleStore.ingest(Object.assign({}, v, { events: enrichedEvents }), roster);
  }

  function shouldOpenVision(v) {
    if (!v || !v.dragnet_report) return false;
    if (typeof v.dragnet_gen === "number" && typeof v.gen === "number" && v.gen > v.dragnet_gen) return false;
    if (typeof v.dragnet_seq === "number" && v.dragnet_seq <= seenDragnetSeq) return false;
    return true;
  }

  /* --------------------------------------------------------------------------
   * DRAIN LOOP (TRY/FINALLY PROTECTED — w2_09 CRITICAL-2 & CRITICAL-4)
   * -------------------------------------------------------------------------- */
  function afterSettle() {
    var v = latestView || curView;
    if (!v) return;

    if (boardCtrl && typeof boardCtrl.cancelPick === "function") boardCtrl.cancelPick();
    if (boardCtrl && typeof boardCtrl.render === "function") boardCtrl.render(v, roster, portraits, avatarLoops);
    syncLiveChrome();
    syncHoldOverlay(v);

    if (ended && endWinner != null && v.winner != null) {
      gotoWinner(endWinner);
      return;
    }
    if (v.winner != null) {
      gotoWinner(v.winner);
      return;
    }

    // Force-close mandatory sheets when server clears their mandatory state
    if (window.OLMSheetsV2 && window.OLMSheetsV2.isOpen()) {
      var active = window.OLMSheetsV2.getActiveMenu();
      if (active) {
        if (active.menuId === "toll" && (v.phase !== "tax" || v.current !== v.you)) {
          window.OLMSheetsV2.close("phase_change", true);
        } else if (active.menuId === "inquest" && active.mandatory && !v.warrant_pick) {
          window.OLMSheetsV2.close("resolved", true);
        } else if (active.menuId === "exchange" && v.pending_offer == null && active.mandatory) {
          window.OLMSheetsV2.close("resolved", true);
        } else if (active.menuId === "omen" && !v.scan) {
          window.OLMSheetsV2.close("scan_cleared", true);
        } else if (active.menuId === "yourMove" && v.current !== v.you && !canReactiveSeize(v)) {
          window.OLMSheetsV2.close("turn_passed", true);
        } else if ((typeof v.gen === "number" && v.gen !== lastSheetGen) || String(v.phase || "") !== lastSheetPhase) {
          // Rebuild open sheet when view.gen or phase strictly changes (seamless Talk -> Action swap after CONFIRM PASS)
          if (typeof v.gen === "number") lastSheetGen = v.gen;
          lastSheetPhase = String(v.phase || "");
          window.OLMSheetsV2.update(buildSheetState(v));
        }
      }
    }

    // Auto-open mandatory / server-pushed sheets (skip if already open to preserve user drafts)
    if (!v.hold) {
      var curActive = (window.OLMSheetsV2 && window.OLMSheetsV2.isOpen()) ? window.OLMSheetsV2.getActiveMenu() : null;
      var curMenuId = curActive ? curActive.menuId : null;
      if (v.phase === "tax" && v.current === v.you) {
        if (curMenuId !== "toll") openSheet("toll", {}, { mandatory: true });
      } else if (v.warrant_pick) {
        pendingEmptyInquest = null;
        if (curMenuId !== "inquest") openSheet("inquest", {}, { mandatory: true });
      } else if (pendingEmptyInquest) {
        var emp = pendingEmptyInquest;
        pendingEmptyInquest = null;
        openSheet("inquest", { emptyInquest: emp }, { mandatory: false });
      } else if (shouldOpenVision(v)) {
        seenDragnetSeq = v.dragnet_seq || (seenDragnetSeq + 1);
        openSheet("vision", {});
      } else if (v.pending_offer && v.pending_offer.to === v.you) {
        var oKey = offerKeyFor(v);
        if (curMenuId !== "exchange" && dismissedOfferKey !== oKey) {
          openSheet("exchange", { mode: "incoming" });
        }
      }
    }

    if (window.TUTORIAL_COACH && typeof window.TUTORIAL_COACH.update === "function") {
      window.TUTORIAL_COACH.update(v.tutorial || null, boardCtrl);
    }
  }

  function drain() {
    if (busy || !boardCtrl) return;
    if (queue.length === 0) {
      afterSettle();
      return;
    }

    busy = true;
    window.__busy = true;
    if (window.TUTORIAL_COACH && typeof window.TUTORIAL_COACH.setBusy === "function") {
      window.TUTORIAL_COACH.setBusy(true);
    }

    (function runNext() {
      Promise.resolve()
        .then(function () {
          var stepLoop = function () {
            if (queue.length === 0) return;
            var item = queue.shift();
            var prev = curView;
            curView = item.view;
            var evs = item.events || [];

            // Separate private toast-only events & empty inquest
            var playEvs = [];
            var announceEv = null;
            for (var i = 0; i < evs.length; i++) {
              var e = evs[i];
              if (!e) continue;
              if (e.type === "tutorial_done") {
                if (window.NET && typeof window.NET.genGate === "function") acceptGate = window.NET.genGate();
                continue;
              }
              if (e.type === "inquest_empty") {
                pendingEmptyInquest = { target: e.target, message: e.message || "NO RELICS HELD" };
                continue;
              }
              if (e.type === "self_blank_draw") {
                var sbMsg = e.received
                  ? ("SELF-BLANK · +1 " + resolveRelicDisplayName(e.item))
                  : "SELF-BLANK · VAULT FULL";
                banner(sbMsg, 1800, "private");
                continue;
              }
              if (e.type === "searched") {
                banner(
                  e.taken ? ("A RELIC WAS TAKEN · " + resolveRelicDisplayName(e.taken)) : "YOU WERE SEARCHED · NOTHING TAKEN",
                  2200,
                  "private"
                );
                continue;
              }
              if (e.type === "trade_private") {
                banner(e.kind === "cancelled" ? "OFFER CANCELLED" : "OFFER DECLINED", 2000, "private");
                continue;
              }
              if (e.type === "announce") announceEv = e;
              playEvs.push(e);
            }

            if (playEvs.length > 0 && window.OLMSheetsV2 && window.OLMSheetsV2.isOpen()) {
              var activeM = window.OLMSheetsV2.getActiveMenu();
              var keepYourMoveOpen = Boolean(
                activeM && activeM.menuId === "yourMove" &&
                curView && curView.current === curView.you &&
                (curView.phase === "decision" || curView.phase === "aiming") &&
                playEvs.every(function (pe) {
                  var pt = pe && String(pe.type || "").toLowerCase();
                  return pt === "pass_talk" || pt === "trade_private" || pt === "skip";
                })
              );
              if (activeM && !activeM.mandatory && !keepYourMoveOpen) window.OLMSheetsV2.close("events");
            }

            var p;
            if (firstView && announceEv && window.CHOREO && typeof window.CHOREO.setup === "function") {
              firstView = false;
              p = window.CHOREO.setup(boardCtrl, curView, roster, announceEv);
            } else if (playEvs.length > 0 && window.CHOREO && typeof window.CHOREO.play === "function") {
              firstView = false;
              p = window.CHOREO.play(boardCtrl, playEvs, prev || curView, curView, roster);
            } else {
              firstView = false;
              if (boardCtrl && typeof boardCtrl.render === "function") {
                boardCtrl.render(curView, roster, portraits, avatarLoops);
              }
              p = Promise.resolve();
            }

            return Promise.resolve(p).then(stepLoop);
          };
          return stepLoop();
        })
        .catch(function (err) {
          if (typeof console !== "undefined" && console.error) console.error("[OLM drain]", err);
        })
        .then(function () {
          busy = false;
          window.__busy = false;
          if (window.TUTORIAL_COACH && typeof window.TUTORIAL_COACH.setBusy === "function") {
            window.TUTORIAL_COACH.setBusy(false);
          }
          afterSettle();
          if (queue.length > 0) drain();
        });
    })();
  }

  /* --------------------------------------------------------------------------
   * WEBSOCKET LIFECYCLE, RECONNECT & REDEPLOY RECOVERY
   * -------------------------------------------------------------------------- */
  function teardownSocket(isIntentional) {
    intentionalClose = Boolean(isIntentional);
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    if (net && net.ws) {
      try { net.ws.close(); } catch (_) {}
    }
    net = null;
  }

  function resetMatchState() {
    latestView = null;
    curView = null;
    roster = {};
    portraits = {};
    avatarLoops = {};
    acceptGate = window.NET && window.NET.genGate ? window.NET.genGate() : null;
    firstView = true;
    queue = [];
    busy = false;
    window.__busy = false;
    ended = false;
    endWinner = null;
    roundsSurvived = 0;
    leftFn = null;
    holdLeftFn = null;
    wasHeld = false;
    coldReady = false;
    lastChatLine = "";
    seenDragnetSeq = 0;
    pendingEmptyInquest = null;
    lastSheetGen = -1;
    lastSheetPhase = "";
    liveEventBarRows = [];
    seizeInFlight = false;
    seizeDismissedGen = -1;
    dismissedOfferKey = "";
    if (window.OLMLedger && window.OLMLedger.ChronicleStore && typeof window.OLMLedger.ChronicleStore.reset === "function") {
      window.OLMLedger.ChronicleStore.reset();
    }
  }

  function returnToDashboard(notice) {
    if (window.TUTORIAL_COACH && typeof window.TUTORIAL_COACH.update === "function") {
      window.TUTORIAL_COACH.update(null, null);
    }
    teardownSocket(true);
    saveTableCode("");
    resetMatchState();
    destroyBoard();
    gotoDashboard(notice);
  }

  function reRegisterSavedMark() {
    if (!profile) return Promise.reject(new Error("NO PROFILE"));
    var parsed = parseInitials(profile.initials);
    return api("POST", "/mark", {
      fi: parsed.fi,
      li: parsed.li,
      portrait: validPortrait(profile.portrait) ? profile.portrait : 0,
      pid: profile.pid,
      avatar_loop: profile.avatar_loop || null
    }).then(function (prof) {
      saveProfile(prof);
      return prof;
    });
  }

  function handleMessage(m) {
    if (!m || typeof m !== "object") return;

    if (m.type === "pong") return;

    if (m.type === "joined") {
      joining = false;
      retryingMark = false;
      reconnectAttempts = 0;
      host = Boolean(m.host);
      sceneCode = m.code || sceneCode;
      saveTableCode(sceneCode);

      if (pendingReclaimPromise) {
        var pr = pendingReclaimPromise;
        pendingReclaimPromise = null;
        if (pr.profile) saveProfile(pr.profile);
        pendingReclaimProfile = null;
        pr.resolve(m);
      }

      if (m.reclaimed) {
        banner(m.from_shade ? "SEAT RECLAIMED FROM SHADE" : "SEAT RECLAIMED");
      }
      if (!(m.reclaimed && m.seat != null)) {
        // Pre-start lobby unless jumping straight into reclaimed live seat
        if (activeScreen !== "live") gotoLobby({ code: sceneCode, host: host, seats: 5, members: [] });
      }
      return;
    }

    if (m.type === "lobby") {
      host = Boolean(m.host);
      sceneCode = m.code || sceneCode;
      gotoLobby(m);
      return;
    }

    if (m.type === "left") {
      returnToDashboard();
      return;
    }
    if (m.type === "kicked") {
      returnToDashboard("REMOVED FROM TABLE");
      return;
    }
    if (m.type === "disbanded") {
      returnToDashboard("TABLE DISBANDED BY HOST");
      return;
    }

    if (m.type === "chat") {
      lastChatLine = String(m.from || "").toUpperCase() + ": " + String(m.text || "");
      syncLiveChrome();
      return;
    }

    if (m.type === "end") {
      ended = true;
      endWinner = m.winner;
      saveTableCode("");
      if (m.winner == null) {
        gotoWinner(null);
      } else {
        drain();
      }
      return;
    }

    if (m.type === "view") {
      if (m.roster) roster = m.roster;
      if (m.portraits) portraits = m.portraits;
      if (m.avatar_loops) avatarLoops = m.avatar_loops;
      seizeInFlight = false;
      if (seizeInFlightTimer) { clearTimeout(seizeInFlightTimer); seizeInFlightTimer = null; }

      // Always update latestView immediately (decoupled from beat playback & handles gen-unchanged unicast handler_seize!)
      latestView = m;
      if (window.NET && typeof window.NET.countdown === "function") {
        leftFn = window.NET.countdown(m, Date.now());
      }
      if (m.hold && m.hold.deadline != null && m.server_now != null) {
        var hOff = m.server_now - Date.now() / 1000;
        holdLeftFn = function (tMs) { return Math.max(0, m.hold.deadline - (tMs / 1000 + hOff)); };
      } else {
        holdLeftFn = null;
      }

      ensureLiveMatchMounted(m);
      syncLiveChrome();

      var isNewGen = !acceptGate || acceptGate(m);
      var evs = (isNewGen && Array.isArray(m.events)) ? m.events : [];
      if (evs.length > 0) ingestChronicle(m);

      // Coalesce consecutive event-less snapshots in queue (w2_09 CRITICAL-4)
      if (evs.length === 0 && queue.length > 0 && queue[queue.length - 1].events.length === 0) {
        queue[queue.length - 1].view = m;
      } else {
        queue.push({ view: m, events: evs });
      }
      drain();
      return;
    }

    if (m.type === "error") {
      var errText = fmtErr(m.msg, m.code);

      if (m.code === "MARK_NOT_FOUND" && joining && profile && !retryingMark && !pendingReclaimPromise) {
        retryingMark = true;
        reRegisterSavedMark()
          .then(function () { connect(sceneCode, false); })
          .catch(function () {
            retryingMark = false;
            banner(errText);
            returnToDashboard();
          });
        return;
      }

      if (pendingReclaimPromise) {
        var rej = pendingReclaimPromise.reject;
        pendingReclaimPromise = null;
        joining = false;
        teardownSocket(true);
        rej(new Error(errText));
        return;
      }

      if (joining) {
        joining = false;
        teardownSocket(true);
        saveTableCode("");
        if (activeScreen === "dashboard" && activeShell && activeShell.update) {
          activeShell.update({ pendingAction: null, errorMessage: errText });
        } else {
          banner(errText);
          gotoDashboard();
        }
        return;
      }

      if (seizeInFlight) {
        seizeInFlight = false;
        banner(errText);
      } else {
        banner(errText);
      }
    }
  }

  function connect(code, create, overridePid, isReclaimAttempt) {
    teardownSocket(true);
    intentionalClose = false;
    joining = true;
    sceneCode = String(code || "").trim().toUpperCase();
    if (create || !curView) resetMatchState();

    var usePid = overridePid || pid;
    var proto = location.protocol === "https:" ? "wss:" : "ws:";
    var wsUrl = proto + "//" + location.host + "/ws";

    var makeWS = function () {
      var ws = new WebSocket(wsUrl);
      ws.addEventListener("open", function () {
        ws.send(JSON.stringify({
          type: "join",
          code: sceneCode,
          pid: usePid,
          create: Boolean(create)
        }));
      });
      ws.addEventListener("close", function () {
        if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
        if (pendingReclaimPromise) {
          var rej = pendingReclaimPromise.reject;
          pendingReclaimPromise = null;
          joining = false;
          rej(new Error("CONNECTION CLOSED"));
          return;
        }
        if (intentionalClose || ended || isReclaimAttempt) return;
        // Auto-reconnect preserving sceneCode, pid, and genGate (never resetting genGate mid-match)
        if (sceneCode && usePid && reconnectAttempts < 8) {
          reconnectAttempts += 1;
          var delay = Math.min(8000, 1000 * reconnectAttempts);
          banner("RECONNECTING TO SANCTUM…", delay);
          reconnectTimer = setTimeout(function () {
            connect(sceneCode, false, usePid, false);
          }, delay);
        }
      });
      return ws;
    };

    net = window.NET && typeof window.NET.connect === "function"
      ? window.NET.connect(makeWS, handleMessage)
      : null;

    pingTimer = setInterval(function () {
      if (net) net.send({ type: "ping" });
    }, 20000);
  }

  /* --------------------------------------------------------------------------
   * 250ms CLOCK TICK, TAB RESUME & SKIP LISTENER
   * -------------------------------------------------------------------------- */
  function tick() {
    if (activeScreen !== "live" || !latestView) return;
    if (latestView.hold && holdLeftFn && boardCtrl && typeof boardCtrl.holdTick === "function") {
      boardCtrl.holdTick(Math.ceil(holdLeftFn(Date.now())));
    }
    syncLiveChrome();
    syncSheetTimer();
  }

  setInterval(tick, 250);

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      lastTickHiddenAt = Date.now();
    } else if (lastTickHiddenAt != null) {
      lastTickHiddenAt = null;
      // Tab-resume pacing catch-up is owned exclusively by choreo.js (GR-16 / RT-04).
      tick();
    }
  });

  document.addEventListener("pointerdown", function () {
    if (busy && window.CHOREO && typeof window.CHOREO.skip === "function") {
      window.CHOREO.skip();
    }
  }, true);

  /* --------------------------------------------------------------------------
   * READ-ONLY E2E / DIAGNOSTIC HANDLE (window.__olmApp — Gap A2 / INV-51)
   * Redacts secret pid token and returns frozen cloned snapshots (never live refs).
   * -------------------------------------------------------------------------- */
  function cloneReadOnly(obj) {
    if (!obj || typeof obj !== "object") return obj == null ? null : obj;
    try {
      return Object.freeze(JSON.parse(JSON.stringify(obj)));
    } catch (_) {
      return Object.freeze(Object.assign({}, obj));
    }
  }

  window.__olmApp = Object.freeze({
    getScreen: function () { return activeScreen; },
    getProfile: function () {
      if (!profile) return null;
      var parsed = parseInitials(profile.initials);
      return Object.freeze({
        fi: parsed.fi,
        li: parsed.li,
        initials: profile.initials || "",
        portrait: validPortrait(profile.portrait) ? profile.portrait : 0,
        hasPid: Boolean(profile.pid || pid)
      });
    },
    getTableCode: function () { return sceneCode; },
    getLatestView: function () { return cloneReadOnly(latestView); },
    getCurView: function () { return cloneReadOnly(curView); },
    getRoster: function () { return Object.freeze(Object.assign({}, roster)); },
    getPortraits: function () { return Object.freeze(Object.assign({}, portraits)); },
    getLobbyState: function () { return cloneReadOnly(lastLobbyMsg); },
    getActiveMenu: function () { return window.OLMSheetsV2 ? window.OLMSheetsV2.getActiveMenu() : null; },
    getBoardCtrl: function () { return boardCtrl; },
    getViewportGeometry: function () { return lastGeom; },
    getChronicle: function () {
      return (window.OLMLedger && window.OLMLedger.ChronicleStore) ? window.OLMLedger.ChronicleStore.getEntries() : [];
    },
    canReactiveSeize: function () { return canReactiveSeize(latestView); },
    isBusy: function () { return busy; },
    isConnected: function () { return Boolean(net && net.ws && net.ws.readyState === 1); }
  });

  /* --------------------------------------------------------------------------
   * BOOTSTRAP
   * -------------------------------------------------------------------------- */
  function boot() {
    appRoot = $("olm-app-root") || document.body;
    sheetsMount = $("olm-sheets-mount") || document.body;
    bannerEl = $("banner");

    if (window.OLMLayout && typeof window.OLMLayout.installZeroZoomGuards === "function") {
      window.OLMLayout.installZeroZoomGuards(document);
    }

    if (window.OLMSheetsV2 && typeof window.OLMSheetsV2.mount === "function") {
      // Pass null so OLMSheetsV2 creates #olm-sheets-root matching menus.css overlay selectors
      // Single-sender rule: pass onDispatch ONLY (never pass send alongside onDispatch!)
      window.OLMSheetsV2.mount(null, {
        onDispatch: dispatchWire,
        onCounter: handleExchangeCounter,
        openTargetPicker: handleTargetPicker,
        onClose: handleSheetClose
      });
    }

    if (window.TUTORIAL_COACH && typeof window.TUTORIAL_COACH.init === "function") {
      window.TUTORIAL_COACH.init({
        onAck: function (stepId, step) { dispatchWire({ type: "tutorial_ack", step_id: stepId, step: step }); },
        onSkip: function () { dispatchWire({ type: "tutorial_skip" }); },
        onExit: openLeaveMatchModal,
        onComplete: function () { dispatchWire({ type: "tutorial_next" }); },
        onCodex: function () { openSheet("codex", {}); }
      });
    }

    if (window.OLMLayout && typeof window.OLMLayout.attachViewportSolver === "function") {
      viewportSolver = window.OLMLayout.attachViewportSolver(appRoot, {
        seatCount: 5,
        installZoomGuards: true,
        onLayout: function (geom) {
          lastGeom = geom;
          if (activeShell && typeof activeShell.relayout === "function" && geom && geom.viewport) {
            // For live screen, activeShell.relayout() invokes onStageResize(geom) -> boardCtrl.resize() once
            activeShell.relayout(geom.viewport.width, geom.viewport.height, geom);
          } else if (boardCtrl && typeof boardCtrl.resize === "function" && geom && geom.stage) {
            boardCtrl.resize(geom.stage.w, geom.stage.h, geom);
          }
        }
      });
    }

    var readyPromise = (window.DecoArt && typeof window.DecoArt.ready === "function")
      ? window.DecoArt.ready().catch(function () {})
      : Promise.resolve();

    readyPromise.then(function () {
      var savedTable = getSavedTableCode();
      if (pid && profile && savedTable) {
        connect(savedTable, false);
      } else if (pid && profile) {
        gotoDashboard();
      } else {
        gotoLanding();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
