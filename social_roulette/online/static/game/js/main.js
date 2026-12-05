/* ONE LAST MERCY Controller — Zero-Friction Soul Mark Auth, Incognito Seat Reclaim,
 * 1-Bit Art Deco Overlays, All-Seeing Eye Choreography Drain & Flipped VISION/INQUEST Sheets. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ("&#" + c.charCodeAt(0) + ";"));
  const C = (k, fb) => (THEME.COPY && THEME.COPY[k]) || fb;

  // Canonical flipped Rite blurbs & missing engine/reclaim error translations (W3-07 BF-06)
  const RITE_BLURB = {
    DRAGNET: "SEE ALL SOULS' RELICS & RITES — ONCE",
    WARRANT: "SEARCH ONE SOUL'S RELICS — TAKE ONE",
    HANDLER: "RE-AIM SHOT (NO SELF IN 1V1) — SECRET",
  };
  const EXTRA_ERR = {
    "no warrant left": "no inquest left",
    "no dragnet left": "no vision left",
    "no handler left": "no seize left",
    "warrant already pending": "an inquest is already open",
    "warrant needs another player": "inquest needs another soul",
    "no matching pending warrant": "no inquest of yours is open",
    "cannot search the dead": "cannot search the claimed",
    "no room in your kit": "no room in your relics",
    "unknown special": "unknown rite",
    "rites cannot be stolen": "rites cannot be stolen",
    "the line has ended": "the wager has ended",
    "can only trade with a living teammate": "can only trade with a living ally",
  };
  const CODE_ERR = {
    SEAT_ACTIVE: "THAT SEAT IS ALREADY ACTIVE",
    SEAT_RECONNECTING: "SEAT DISCONNECTED — RETRY IN A FEW SECONDS",
    RECLAIM_AMBIGUOUS: "MULTIPLE SEATS MATCH — RESTORE YOUR SOUL MARK",
    SEAT_ELIMINATED: "THAT SEAT HAS ALREADY BEEN CLAIMED",
  };
  function fmtErr(m, code) {
    if (code && CODE_ERR[code]) return CODE_ERR[code];
    const raw = String(m || "").trim();
    const low = raw.toLowerCase();
    if (EXTRA_ERR[low]) return EXTRA_ERR[low];
    return THEME.formatError ? THEME.formatError(raw) : raw;
  }

  // One-time transparent migration from legacy meridian_* localStorage keys
  if (!localStorage.mercy_pid && localStorage.meridian_pid) {
    localStorage.mercy_pid = localStorage.meridian_pid;
    if (localStorage.meridian_profile) localStorage.mercy_profile = localStorage.meridian_profile;
    if (localStorage.meridian_car) localStorage.mercy_table = localStorage.meridian_car;
  }

  let net = null, host = false, intentionalClose = false;
  let pid = localStorage.mercy_pid || null, profile = null;
  try { profile = JSON.parse(localStorage.mercy_profile || "null"); } catch (e) { /* stale */ }
  let pendingCode = null, pendingCreate = true, joining = false, retryingMark = false;
  let myReady = false, myTutorialVote = false, lobbySeats = 5, lobbyAllReady = false;
  let game = null, scene = null, sceneCode = "", pingTimer = null;
  let queue = [], busy = false, ended = false, endWinner = null;
  let curView = null, roster = null, portraits = null;
  let accept = NET.genGate();
  let bannerT = null;
  let seizeInFlight = false;
  let pendingEmptyInquest = null;

  function syncMuteUI() {
    const muted = !!(window.AUDIO && window.AUDIO.isMuted && window.AUDIO.isMuted());
    const gm = $("global-mute");
    if (gm) {
      gm.textContent = muted ? "✕" : "♪";
      gm.classList.toggle("muted", muted);
      gm.setAttribute("aria-pressed", muted ? "true" : "false");
    }
    const tm = $("tut-mute");
    if (tm) {
      tm.textContent = muted ? "✕" : "♪";
      tm.classList.toggle("muted", muted);
      tm.setAttribute("aria-pressed", muted ? "true" : "false");
    }
    if (scene && scene._paintMuteBtn) scene._paintMuteBtn();
  }
  window.addEventListener("mercy:mutechange", syncMuteUI);

  function banner(text, holdMs) {
    const b = $("banner");
    if (!b) return;
    b.textContent = String(text || "").replace(/^⚠\s*/, "");
    b.style.display = "block";
    clearTimeout(bannerT);
    bannerT = setTimeout(() => { b.style.display = "none"; }, holdMs || 2600);
  }
  function show(id) {
    document.querySelectorAll(".overlay").forEach((s) => s.classList.remove("on"));
    if (id && $(id)) $(id).classList.add("on");
    const gm = $("global-mute");
    if (gm) gm.style.display = id ? "" : "none";
  }
  let _lastTutStep = 0;
  function renderTutorial(tut) {
    if (window.TUTORIAL_COACH) {
      if (window.TUTORIAL_COACH.setBusy) window.TUTORIAL_COACH.setBusy(busy);
      window.TUTORIAL_COACH.update(tut, scene);
    }
    _lastTutStep = (tut && tut.active) ? (tut.step || 0) : 0;
  }

  /* ---- [SOUL MARK] Zero-friction auth + transparent Render-redeploy recovery ---- */
  const api = (path, opts) => fetch(path, opts).then(async (r) => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const err = new Error(fmtErr(j.msg || "connection lost", j.code));
      err.status = r.status;
      err.code = j.code || null;
      throw err;
    }
    return j;
  });
  const faceCSS = (el, frame, px) => {
    if (!el) return;
    const sz = px || 64;
    el.style.backgroundPosition = (-(frame % 4) * sz) + "px " + (-Math.floor(frame / 4) * sz) + "px";
  };
  function parseInitials(initials) {
    const letters = String(initials || "").replace(/[^A-Za-z]/g, "").toUpperCase();
    return [letters[0] || "S", letters[1] || "K"];
  }
  function saveProfile(p) {
    profile = p; pid = p.pid;
    localStorage.mercy_pid = pid;
    localStorage.mercy_profile = JSON.stringify(p);
  }
  async function reRegisterSavedMark() {
    if (!profile) return false;
    const [fi, li] = parseInitials(profile.initials);
    const p = await api("/mark", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fi, li, portrait: profile.portrait || 0, pid: profile.pid }),
    });
    saveProfile(p);
    return true;
  }

  function gotoTerminus() {
    renderTutorial(null);
    show("terminus");
  }
  function closeDrawers() {
    if ($("markdrawer")) $("markdrawer").classList.remove("on");
    if ($("editdrawer")) $("editdrawer").classList.remove("on");
    if ($("marktoggle")) $("marktoggle").textContent = "SOUL MARK · REVEAL ▾";
  }
  function gotoDashboard() {
    if (!profile) { gotoTerminus(); return; }
    renderTutorial(null);
    closeDrawers();
    faceCSS($("dface"), profile.portrait, 56);
    $("dmono").textContent = profile.initials;
    $("dpid").textContent = "MARK NO. " + profile.pid;
    show("dashboard");
    api("/journeys?pid=" + encodeURIComponent(pid)).then((j) => {
      const rows = (j.journeys || []).map((x) =>
        `<div class="jrow"><span class="member">TABLE ${esc(x.code)} · ${x.seats || "?"} SOULS</span>` +
        `<button data-code="${esc(x.code)}">REJOIN</button></div>`).join("");
      $("journeys").innerHTML = rows || '<p class="hint">NO ACTIVE TABLES.</p>';
      $("journeys").querySelectorAll("button").forEach((b) =>
        b.addEventListener("click", () => connect(b.dataset.code, false)));
    }).catch(() => {});
  }

  function teardownSocket() {
    intentionalClose = true;
    clearInterval(pingTimer); pingTimer = null;
    if (net && net.ws) {
      try { net.ws.onclose = null; net.ws.close(); } catch (_) {}
    }
    net = null;
  }
  function returnToDashboard(notice) {
    teardownSocket();
    delete localStorage.mercy_table;
    renderTutorial(null);
    if (scene) {
      if (scene.clearEyeFx) scene.clearEyeFx();
      scene.setHold(null);
      scene.setLeaveHandler(null);
      closeTh();
    }
    if ($("chatsheet")) $("chatsheet").classList.remove("on");
    if (game) { try { game.destroy(true); } catch (_) {} game = null; scene = null; }
    queue = []; busy = false; window.__busy = false; firstView = true; curView = null; ended = false;
    endWinner = null; recordArmed = false; wasHeld = false; pendingEmptyInquest = null; seenDragnetSeq = 0;
    myTutorialVote = false; accept = NET.genGate();
    gotoDashboard();
    if (notice) banner(notice);
  }

  /* ---- [NET-GLUE] ---- */
  function connect(code, allowCreate) {
    teardownSocket();
    intentionalClose = false;
    pendingCode = String(code == null ? $("code").value : code).trim().toUpperCase();
    pendingCreate = allowCreate !== false;
    joining = true;
    const proto = location.protocol === "https:" ? "wss" : "ws";
    net = NET.connect(() => new WebSocket(proto + "://" + location.host + "/ws"), handle);
    net.ws.onopen = () => net.send({ type: "join", code: pendingCode, pid, create: pendingCreate });
    net.ws.onclose = () => {
      if (!intentionalClose) banner("DISCONNECTED — RELOAD TO RECONNECT", 60000);
    };
    pingTimer = setInterval(() => { if (net) net.send({ type: "ping" }); }, 20000);
  }

  function handle(m) {
    if (m.type === "joined") {
      joining = false; retryingMark = false; host = m.host;
      const joinedCode = m.code || pendingCode;
      if (joinedCode) {
        sceneCode = joinedCode;
        localStorage.mercy_table = joinedCode;
      }
      renderTutorial(null);
      if (m.reclaimed) {
        banner(m.from_shade ? "SEAT RECLAIMED FROM SHADE" : "SEAT RECLAIMED", 2800);
      }
      // If reclaiming directly into a live match (seat assigned), wait for imminent view without flashing lobby
      if (!(m.reclaimed && m.seat != null)) {
        show("lobby");
        $("startbtn").style.display = host ? "" : "none";
        $("disbandbtn").style.display = host ? "" : "none";
      }
    } else if (m.type === "lobby") {
      sceneCode = m.code;
      localStorage.mercy_table = m.code;
      host = m.host; lobbySeats = m.seats; lobbyAllReady = m.all_ready;
      $("lcode").textContent = m.code;
      $("lsub").textContent = C("wager", "THE WAGER") + " · " + m.seats + " SOULS";
      $("seatsn").textContent = m.seats + " SOULS";
      const dense = m.members.length >= 7;
      const fsz = dense ? 28 : 36;
      const box = $("members");
      box.classList.toggle("dense", dense);
      box.innerHTML = m.members.map((x, idx) =>
        `<div class="mrow"><span class="mface" style="background-position:${-(x.portrait % 4) * fsz}px ${-Math.floor(x.portrait / 4) * fsz}px"></span>` +
        `<span class="member">${esc(x.name)}${x.host ? " · HOST" : ""}</span>` +
        (m.host && idx > 0 ? `<button class="mkick" data-idx="${idx}" title="Kick">✕</button>` : "") +
        `<span class="mready${x.ready ? " on" : ""}">${x.ready ? "✓" : "○"}</span></div>`).join("");
      if (m.host) {
        box.querySelectorAll(".mkick").forEach((btn) =>
          btn.addEventListener("click", () => net && net.send({ type: "kick", idx: +btn.dataset.idx })));
      }
      renderTutorial(null);
      const members = m.members || [];
      const me = (m.you != null && members[m.you])
        || members.find((x) => (pid && x.pid === pid) || (profile && (x.initials === profile.initials || x.name === profile.initials)))
        || {};
      myReady = !!me.ready;
      $("readybtn").textContent = myReady ? "READY ✓" : "I AM READY";
      $("readybtn").classList.toggle("ghost", !myReady);
      myTutorialVote = !!me.tutorial_vote;
      const votes = members.filter((x) => x.tutorial_vote).length;
      if ($("tutbtn")) {
        $("tutbtn").textContent = myTutorialVote
          ? C("tutOn", "GUIDED TUTORIAL · ON")
          : C("tutOff", "GUIDED TUTORIAL · OFF");
        $("tutbtn").classList.toggle("on", myTutorialVote);
      }
      if ($("tutcount")) {
        $("tutcount").textContent = votes === 0
          ? C("tutSkipped", "SKIPPED — REAL WAGER STARTS IMMEDIATELY")
          : members.length === 1
            ? C("tutSolo", "HANDS-ON GUIDED TUTORIAL BEFORE REAL WAGER")
            : `${votes}/${members.length} OPTED IN — TUTORIAL RUNS FIRST`;
      }
      $("dial").style.display = m.host ? "flex" : "none";
      $("startbtn").style.display = m.host ? "" : "none";
      $("disbandbtn").style.display = m.host ? "" : "none";
      $("startbtn").classList.toggle("locked", !m.all_ready);
    } else if (m.type === "left") {
      returnToDashboard();
    } else if (m.type === "kicked") {
      returnToDashboard("REMOVED FROM TABLE");
    } else if (m.type === "disbanded") {
      returnToDashboard("TABLE DISBANDED BY HOST");
    } else if (m.type === "view") {
      roster = m.roster || roster;
      portraits = m.portraits || portraits;
      seizeInFlight = false;
      const tutDone = (m.events || []).some((e) => e.type === "tutorial_done");
      if (tutDone) accept = NET.genGate();
      queue.push({ events: accept(m) ? (m.events || []) : [], view: m, tutDone, left: NET.countdown(m),
        holdLeft: m.hold ? NET.countdown({ phase_ends_at: m.hold.deadline,
                                           server_now: m.server_now }) : null });
      bootGame(); drain();
    } else if (m.type === "chat") {
      const log = $("chatlog");
      log.innerHTML += `<div><b>${esc(m.from)}</b> ${esc(m.text)}</div>`;
      log.scrollTop = log.scrollHeight;
      if (scene) scene.setTicker(m.from + ": " + m.text);
    } else if (m.type === "error") {
      // Transparent client-side re-registration on Render redeploy / server restart!
      if (m.code === "MARK_NOT_FOUND" && joining && profile && !retryingMark) {
        retryingMark = true;
        reRegisterSavedMark().then(() => {
          connect(pendingCode, pendingCreate);
        }).catch(() => {
          retryingMark = false; joining = false;
          delete localStorage.mercy_table;
          banner("COULD NOT RESTORE MARK");
          gotoDashboard();
        });
        return;
      }
      if (joining) {
        joining = false; retryingMark = false;
        delete localStorage.mercy_table;
        teardownSocket();
        if (m.code !== "TABLE_NOT_FOUND" || pendingCode) banner(fmtErr(m.msg, m.code).toUpperCase(), 3600);
        if (profile) gotoDashboard(); else gotoTerminus();
      } else if (seizeInFlight && scene) {
        seizeInFlight = false;
        scene.toast(fmtErr(m.msg || "the hand is already seized", m.code).toUpperCase(), 1600);
      } else {
        banner(fmtErr(m.msg, m.code).toUpperCase());
      }
      if (curView) cancelSel();
    } else if (m.type === "end") {
      ended = true; endWinner = m.winner;
      renderTutorial(null);
      delete localStorage.mercy_table;
      if (m.winner == null) showRecord();
      else recordArmed = true;
      drain();
    }
  }

  function showRecord() {
    renderTutorial(null);
    if (scene) {
      if (scene.clearEyeFx) scene.clearEyeFx();
      scene.setHold(null);
      scene.setLeaveHandler(null);
    }
    closeTh();
    $("rline").textContent = endWinner != null
      ? C("title", "ONE LAST MERCY") + " · " + THEME.seatName(endWinner, roster)
      : C("noMercy", "NO MERCY");
    $("dlbtn").href = "/session/" + encodeURIComponent(sceneCode) + "/record";
    $("dlbtn").download = "mercy-" + sceneCode + ".jsonl";
    show("record");
  }

  function bootGame() {
    if (game) return;
    show(null);
    const q = new URLSearchParams(location.search);
    const DPR = Math.max(1, parseInt(q.get("dpr") || "3", 10) || 3);
    const origRes = Phaser.GameObjects.Text.prototype.setResolution;
    Phaser.GameObjects.Text.prototype.setResolution = function (r) {
      return origRes.call(this, Math.max(r || 1, DPR));
    };
    SCENE.ready = (s) => {
      scene = s; window.__scene = s; s.setCode(sceneCode);
      s.setLeaveHandler(() => { if (!busy && curView && curView.winner == null) leaveMatchThread(); });
      s.onRules = () => { if ($("rulesmodal")) $("rulesmodal").classList.add("on"); };
      if (DPR !== 1) { s.cameras.main.setZoom(DPR); s.cameras.main.centerOn(SCENE.W / 2, SCENE.H / 2); }
      syncMuteUI();
      drain();
    };
    game = new Phaser.Game({
      type: q.get("webgl") ? Phaser.AUTO : Phaser.CANVAS,
      parent: "stage", width: SCENE.W * DPR, height: SCENE.H * DPR,
      backgroundColor: "#000000", pixelArt: true, antialias: false, roundPixels: true,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: SCENE.TableScene,
    });
    window.__game = game;
  }

  /* ---- [DRAIN] queue → choreography → settle ---- */
  let firstView = true, leftFn = null, noteOverride = null;
  let wasHeld = false, curHoldLeft = null, coldReady = false;
  let recordArmed = false;

  async function drain() {
    if (busy || !scene) return;
    busy = true; window.__busy = true;
    if (window.TUTORIAL_COACH && window.TUTORIAL_COACH.setBusy) window.TUTORIAL_COACH.setBusy(true);
    if (queue.some((it) => it.events && it.events.length)) {
      closeTh();
      scene.setBand({ phase: null });
    }
    while (queue.length) {
      const it = queue.shift();
      const prev = curView;
      curView = it.view;
      leftFn = it.left || NET.countdown(curView);
      if (scene.setPortraits) scene.setPortraits(portraits);

      // Capture one-shot empty INQUEST private note (W3-07 BF-07)
      const emptyEvt = (it.events || []).find((e) => e.type === "inquest_empty");
      if (emptyEvt) {
        pendingEmptyInquest = {
          target: emptyEvt.target,
          hand: {},
          empty: true,
          autoConsumed: true,
          message: emptyEvt.message || "No Relics held",
        };
      }

      const playEvents = (it.events || []).filter((e) => e.type !== "tutorial_done" && e.type !== "inquest_empty");
      if (it.tutDone) {
        renderTutorial(null);
        closeTh();
        scene.render(curView, roster);
        await scene.toast(C("tutDoneToast", "TUTORIAL COMPLETE — REAL WAGER BEGINS"), 2200);
      }
      if (firstView) {
        firstView = false;
        const ann = playEvents.find((e) => e.type === "announce");
        if (ann) await CHOREO.setup(scene, curView, roster, ann);
        else {
          scene.render(curView, roster);
          await scene.dialTo(curView.current, false);
        }
      } else if (playEvents.length) {
        await CHOREO.play(scene, playEvents, it.tutDone ? null : prev, curView, roster);
      } else {
        scene.render(curView, roster);
        if (it.tutDone) await scene.dialTo(curView.current, false);
      }
      if (curView.hold) {
        const hv = curView.hold_vote;
        coldReady = !!(hv && hv.ready && hv.ready[curView.you]);
        scene.setHold(hv ? Object.assign({}, curView.hold, hv) : curView.hold, roster,
          () => net.send({ type: "ready", on: !coldReady }));
        wasHeld = true; curHoldLeft = it.holdLeft;
      } else if (wasHeld) {
        wasHeld = false; curHoldLeft = null;
        scene.setHold(null);
        await scene.resumeBeat();
      }
    }
    busy = false; window.__busy = false;
    noteOverride = null;
    afterSettle();
    tick();
  }

  /* ---- [ACT] interaction grammar ---- */
  function myTurn() {
    return curView && curView.winner == null && curView.current === curView.you && !busy;
  }
  function meAlive() {
    const p = curView && curView.players.find((q) => q.id === curView.you);
    return !!(p && p.alive);
  }
  function teammates() {
    if (!curView.teams_active) return [];
    const me = curView.players.find((p) => p.id === curView.you);
    return curView.players.filter((p) => p.alive && p.id !== curView.you && p.team === me.team)
      .map((p) => p.id);
  }

  const ORDER = ["MAGNET", "SHAKEDOWN", "GEIGER", "POISON", "PASSPORT", "TERMS"];

  function afterSettle() {
    noteOverride = null;
    const tut = curView && curView.tutorial;
    scene.clearTargets(); scene.seatGlow([], false);
    closeTh();
    const over = curView.winner != null;
    const canHubSeize = !over && !myTurn() && !!curView.handler_available;
    scene.onKit = over ? null : () => { if (!busy) (myTurn() ? kitUseThread() : kitInfoThread()); };
    scene.onLedger = over ? null : () => { if (!busy) ledgerThread(); };
    scene.onAction = over ? null : () => {
      if (busy) return;
      const po = curView.pending_offer;
      if (po && po.to === curView.you) respondThread(po);
      else if (curView.phase === "tax" && myTurn()) taxThread();
      else if (canHubSeize) seizeSheet();
      else moveThread();
    };
    scene.onPhone = () => $("chatsheet").classList.toggle("on");
    const h = curView.hold;
    if (h && h.expired && h.chooser === curView.you) holdChoiceThread();
    const chatOk = curView.phase === "talk" && meAlive() && curView.winner == null && !h;
    $("chatin").disabled = !chatOk;
    $("chatsend").disabled = !chatOk;
    $("chatin").placeholder = chatOk ? "say something…" : "SILENCE.";
    if ($("chattitle")) $("chattitle").textContent = chatOk ? "TABLE WHISPERS" : "TABLE WHISPERS · SILENCE";
    buildFace();
    scene.setSeize(!!curView.handler_available && !over && !canHubSeize, () => {
      if (!busy && curView.handler_available) seizeSheet();
    });
    const po = curView.pending_offer;
    if (po && po.to === curView.you) respondThread(po);
    if (curView.phase === "tax" && myTurn()) taxThread();
    if (tut && tut.active && tut.advance_mode === "handoff") {
      closeTh();
    } else if (curView.warrant_pick) {
      warrantSheet(curView.warrant_pick);
    } else if (pendingEmptyInquest) {
      const emptyPick = pendingEmptyInquest;
      pendingEmptyInquest = null;
      warrantSheet(emptyPick);
    } else if (shouldOpenVision(curView, tut)) {
      dragnetSheet(curView.dragnet_report);
    }
    renderTutorial(tut);
  }

  function buildFace() {
    if (curView.winner != null) { scene.setAction("", false, false); return; }
    if (!myTurn() && curView.handler_available) {
      scene.setAction("SEIZE", true, true);
      return;
    }
    const tutLead = !!(curView && curView.tutorial && curView.tutorial.active && curView.tutorial.is_lead !== false && curView.current === curView.you);
    scene.setAction((myTurn() || tutLead) ? "YOUR\nMOVE" : "· · ·", myTurn() || tutLead, false);
  }

  /* ---- the THREAD menus ---- */
  let th = null;
  const iname = (en) => THEME.itemName(en);

  function openTh(title, abortLabel, extraOpts) {
    const customAbort = extraOpts && extraOpts.onAbort;
    const mergedOpts = Object.assign({
      mode: "fade", anim: "decode", title,
      abortLabel: abortLabel || C("cancel", "✕ CANCEL"),
    }, extraOpts || {}, {
      onAbort: () => {
        th = null;
        cancelSel();
        if (customAbort) customAbort();
      },
    });
    th = scene.openThread(mergedOpts);
    th._hist = [];
    th.alive = () => scene._thread === th;
    th.show = (fn) => { th._hist.push(fn); fn(); };
    th.onBack = () => {
      if (th._pop) { const f = th._pop; th._pop = null; f(); return; }
      if (th._hist.length < 2) return;
      th.back(); th._hist.pop(); th._hist[th._hist.length - 1]();
    };
    th.homeTo = () => {
      th._pop = null; th.home();
      th._hist.length = 1; th._hist[0]();
    };
    return th;
  }
  function closeTh() { th = null; scene.closeThread(); }

  function leaveMatchThread() {
    openTh(C("leaveTitle", "LEAVE TABLE?"));
    const t = th;
    t.show(() => {
      const rows = [
        { info: true, label: "YOUR SEAT BECOMES A SHADE — THE WAGER CONTINUES" },
        { dot: true },
        { leave: true, label: C("leaveConfirm", "✓ LEAVE TO SHADE"), bright: true },
        { stay: true, label: C("leaveStay", "✕ STAY") },
      ];
      t.list("LEAVE", "", rows);
      t.onRow = async (i) => {
        if (!t.alive()) return;
        if (rows[i].stay) { closeTh(); return; }
        if (rows[i].leave) {
          await t.lock(i);
          closeTh();
          if (net) net.send({ type: "leave_match" });
        }
      };
    });
  }

  function confirmStep(label, blurb, go) {
    const t = th;
    t.show(() => {
      const rows = blurb ? [{ info: true, label: blurb }] : [];
      rows.push({ dot: true },
        { label: C("confirm", "✓ CONFIRM"), bright: true }, { label: C("cancel", "✕ CANCEL"), down: true });
      t.list("GO", "CONFIRM — " + label, rows);
      t.onRow = async (i) => {
        if (!t.alive()) return;
        if (rows[i].down) { t.homeTo(); return; }
        await t.lock(i);
        if (!t.alive()) return;
        closeTh(); go();
      };
    });
  }

  function moveThread() {
    if (!myTurn()) return;
    const kinds = new Set((curView.legal || []).map((a) => a.kind));
    const po = curView.pending_offer;
    openTh("YOUR MOVE");
    const me = th;
    th.show(() => {
      let rows;
      if (curView.phase === "talk") {
        const out = po && po.from === curView.you;
        const canTrade = !out && teammates().length > 0;
        rows = [
          { label: "RELIC", kit: kinds.has("item"), dim: !kinds.has("item"), sub: "OPEN YOUR RELICS" },
          out ? { label: "WITHDRAW", recall: true, sub: "PULL YOUR OFFER BACK" }
              : { label: "OFFER", trade: canTrade, dim: !canTrade, sub: "PRIVATE OFFER TO AN ALLY" },
          { label: "PROCEED", bright: true, go: true, sub: "GO SILENT — DECIDE" }];
      } else {
        const selfFlip = (curView.legal || []).find((a) => a.kind === "flip" && a.target === curView.you);
        const hasReturnDisc = !!(curView.flipback_discount || (selfFlip && selfFlip.cost === 4));
        rows = [
          { label: "SHOOT", shoot: kinds.has("shoot"), bright: kinds.has("shoot"),
            dim: !kinds.has("shoot"),
            sub: "PICK A TARGET — OR YOURSELF" },
          { label: "CONVERT", flip: kinds.has("flip"), dim: !kinds.has("flip"),
            sub: hasReturnDisc ? "SWITCH A SOUL'S SIDE · SELF 4 PTS" : "SWITCH A SOUL'S SIDE" },
          { label: "RELIC", kit: kinds.has("item"), dim: !kinds.has("item"), sub: "OPEN YOUR RELICS" }];
      }
      th.list("MOVE", "", rows);
      th.onRow = async (i) => {
        if (!me.alive()) return;
        const r = rows[i];
        if (r.kit) { await th.lock(i); if (me.alive()) kitStep(); }
        else if (r.recall) { await th.lock(i); closeTh(); net.send({ type: "trade_withdraw" }); }
        else if (r.go) { await th.lock(i); closeTh(); wait(); net.send({ type: "proceed" }); }
        else if (r.trade) {
          const id = await th.pickSeat("trade", teammates(), "OFFER — TAP AN ALLY");
          if (id == null || !me.alive()) return;
          await th.lock(i); if (me.alive()) offerStep(id);
        } else if (r.shoot) {
          const entries = curView.legal.filter((a) => a.kind === "shoot");
          const ids = entries.map((a) => a.target);
          if (ids.length === 1 && ids[0] === curView.you) {
            noteOverride = "NO LEGAL TARGETS — YOU FACE THE EYE (CONVERT SOMEONE TO CHANGE THAT)";
            tick();
          }
          const id = await th.pickSeat("shoot", ids, "SHOOT — TAP A SOUL");
          noteOverride = null;
          if (id == null || !me.alive()) return;
          const a = entries.find((x) => x.target === id);
          await th.lock(i);
          if (me.alive()) confirmStep("SHOOT " +
            (id === curView.you ? "SELF" : THEME.seatName(id, roster)), null, () => sendAction(a.i));
        } else if (r.flip) {
          const entries = curView.legal.filter((a) => a.kind === "flip");
          const selfEntry = entries.find((a) => a.target === curView.you);
          const hasDisc = !!(curView.flipback_discount || (selfEntry && selfEntry.cost === 4));
          const id = await th.pickSeat("flip", entries.map((a) => a.target),
            hasDisc ? "CONVERT — TAP A SOUL (SELF 4 PTS)" : "CONVERT — TAP A SOUL");
          if (id == null || !me.alive()) return;
          const a = entries.find((x) => x.target === id);
          const cost = (id === curView.you && curView.flipback_discount) ? 4 : a.cost;
          await th.lock(i); if (me.alive()) payStep(id, cost);
        }
      };
    });
  }

  function kitStep() {
    const t = th;
    t.show(() => {
      const v = curView, me = v.players.find((p) => p.id === v.you) || {};
      const usable = new Set((v.legal || []).filter((a) => a.kind === "item").map((a) => a.item));
      const total = Object.values(v.your_hand || {}).reduce((a, b) => a + b, 0);
      const rows = ORDER.map((en) => {
        const n = (v.your_hand || {})[en] || 0;
        const left = Math.max(0, (v.use_limit || 0) - ((v.use_counts || {})[en] || 0));
        const ok = usable.has(en) && n > 0 && left > 0 &&
          !(en === "PASSPORT" && (me.cover || 0) >= THEME.MAX_COVER);
        return { en, label: iname(en), badge: "×" + n,
          sub: THEME.ITEMS[en].blurb + (left > 0 ? "" : " · SEALED"),
          bright: ok, dim: !ok };
      });
      const sp = curView.your_specials || {};
      const spTotal = ["WARRANT", "DRAGNET", "HANDLER"].reduce((a, k) => a + (sp[k] || 0), 0);
      const canSp = myTurn() && (curView.phase === "talk" || curView.phase === "decision");
      rows.push({ dot: true },
        { spmenu: true, label: C("rites", "RITES"), badge: "×" + spTotal,
          sub: C("ritesSub", "ONE-SHOT POWERS — NOT CURRENCY, NEVER FINED"),
          bright: spTotal > 0 && canSp, dim: spTotal === 0 });
      t.list("RELICS", "YOUR RELICS · " + total + "/" + THEME.MAX_TOTAL, rows);
      t.onRow = async (i) => {
        if (!t.alive()) return;
        if (rows[i].spmenu) {
          if (rows[i].dim) return;
          await t.lock(i);
          if (t.alive()) specialsStep(canSp);
          return;
        }
        const en = rows[i].en;
        const entries = curView.legal.filter((a) => a.kind === "item" && a.item === en);
        const nt = entries.find((a) => a.target == null);
        if (nt) {
          await t.lock(i);
          if (t.alive()) confirmStep("USE " + iname(en), THEME.ITEMS[en].blurb, () => sendAction(nt.i));
          return;
        }
        const id = await t.pickSeat("item", entries.map((a) => a.target), iname(en) + " — TAP A SOUL");
        if (id == null || !t.alive()) return;
        const a = entries.find((x) => x.target === id);
        await t.lock(i);
        if (t.alive()) confirmStep(iname(en) + " → " + THEME.seatName(id, roster), THEME.ITEMS[en].blurb,
          () => sendAction(a.i));
      };
    });
  }

  function specialsStep(canSp) {
    const t = th, sp = curView.your_specials || {};
    t.show(() => {
      const rows = ["WARRANT", "DRAGNET", "HANDLER"].map((k) => {
        const n = sp[k] || 0;
        return { sp: k, label: THEME.SPECIALS[k].name, badge: "×" + n,
          sub: RITE_BLURB[k] || THEME.SPECIALS[k].blurb,
          bright: n > 0 && canSp && k !== "HANDLER", dim: n === 0 };
      });
      t.list("RITES", C("ritesHeader", "RITES OF THE ANGEL"), rows);
      t.onRow = async (i) => {
        if (!t.alive()) return;
        const k = rows[i].sp, n = sp[k] || 0;
        if (k === "HANDLER" || n === 0 || !canSp) return;
        if (k === "DRAGNET") {
          await t.lock(i);
          if (t.alive()) confirmStep("CALL A VISION", RITE_BLURB.DRAGNET, () => {
            if (scene && scene.eyePulse) scene.eyePulse("neutral");
            net.send({ type: "special", kind: "DRAGNET" });
          });
          return;
        }
        const others = curView.players.filter((p) => p.alive && p.id !== curView.you).map((p) => p.id);
        const id = await t.pickSeat("item", others, "INQUEST — TAP A SOUL");
        if (id == null || !t.alive()) return;
        await t.lock(i);
        if (t.alive()) confirmStep("INQUEST " + THEME.seatName(id, roster), RITE_BLURB.WARRANT, () => {
          if (scene && scene.eyePulse) scene.eyePulse("neutral");
          net.send({ type: "special", kind: "WARRANT", target: id });
        });
      };
    });
  }
  function kitUseThread() { openTh("YOUR MOVE"); kitStep(); }

  /* ---- offer builder ---- */
  function offerStep(to) {
    const t = th, bag = { GIVE: {}, WANT: {} };
    const RITES = ["WARRANT", "DRAGNET", "HANDLER"];
    const phaseStep = (phase) => t.show(() => renderPhase(phase));
    function renderPhase(phase) {
      const cur = bag[phase], last = phase === "WANT";
      const hand = curView.your_hand || {};
      const sp = curView.your_specials || {};
      const rows = ORDER.map((en) => ({ en, label: iname(en),
        badge: cur[en] ? "×" + cur[en] : "",
        bright: phase === "GIVE" && (hand[en] || 0) > 0 }));
      const ritesToShow = phase === "GIVE" ? RITES.filter((k) => (sp[k] || 0) > 0) : RITES;
      if (ritesToShow.length) {
        rows.push({ dot: true });
        ritesToShow.forEach((k) => rows.push({ en: k, isRite: true, label: iname(k),
          sub: "0 PTS · RITE",
          badge: cur[k] ? "×" + cur[k] : "",
          bright: phase === "GIVE" && (sp[k] || 0) > 0 }));
      }
      rows.push({ dot: true },
        { go: true, label: last ? "SEND OFFER ▸" : "CONTINUE ▸", bright: true,
          sub: last ? C("bluffNote", "OFFERS MAY BLUFF — THE ANGEL VERIFIES") : "NEXT — WHAT YOU WANT BACK" });
      t.swap(phase, (last ? "WANT ← " : "GIVE → ") + THEME.seatName(to, roster), rows);
      t.onRow = async (i) => {
        if (!t.alive()) return;
        if (rows[i].go) {
          await t.lock(i);
          if (!last) { if (t.alive()) phaseStep("WANT"); return; }
          const expand = (b) => Object.entries(b).flatMap(([en, c]) => Array(c).fill(en));
          closeTh();
          net.send({ type: "trade_offer", to, give: expand(bag.GIVE), want: expand(bag.WANT) });
          buildFace();
          return;
        }
        const row = rows[i];
        const en = row.en, own = row.isRite ? (sp[en] || 0) : (hand[en] || 0);
        t._pop = () => renderPhase(phase);
        const maxK = row.isRite ? Math.max(1, own) : 3;
        const cnt = [];
        for (let k = 0; k <= maxK; k++) {
          cnt.push({ label: String(k), bright: phase === "GIVE" && k === own });
        }
        if (phase === "GIVE") cnt.push({ info: true, label: "YOU HOLD ×" + own });
        t.swap("N", iname(en) + " — HOW MANY?", cnt);
        t.onRow = (k) => { bag[phase][en] = k; t._pop = null; renderPhase(phase); };
      };
    }
    phaseStep("GIVE");
  }

  /* ---- CONVERT payment ---- */
  function payStep(target, cost) {
    const t = th, chosen = {};
    const render = () => {
      const avail = curView.your_hand || {};
      const total = ORDER.reduce((s, en) => s + (chosen[en] || 0) * THEME.ITEMS[en].pts, 0);
      const rows = ORDER.map((en) => ({ en,
        label: iname(en) + " · " + THEME.ITEMS[en].pts + " PTS",
        badge: chosen[en] ? "PAY ×" + chosen[en] : "×" + (avail[en] || 0),
        bright: !!chosen[en], dim: (avail[en] || 0) === 0 }));
      rows.push({ dot: true },
        { pay: true, label: "✓ PAY " + total + "/" + cost + " PTS",
          bright: total >= cost, dim: total < cost, sub: C("overpay", "OVERPAY IS BURNED — NO CHANGE") },
        { label: C("cancel", "✕ CANCEL"), down: true });
      const isDisc = target === curView.you && (curView.flipback_discount || cost === 4);
      t.swap("PAY", "CONVERT " + THEME.seatName(target, roster) + " · " + cost + " PTS" + (isDisc ? " (RETURN)" : ""), rows);
      t.onRow = async (i) => {
        if (!t.alive()) return;
        if (rows[i].down) { t.homeTo(); return; }
        if (rows[i].pay) {
          await t.lock(i);
          if (!t.alive()) return;
          const items = ORDER.flatMap((en) => Array(chosen[en] || 0).fill(en));
          closeTh(); wait();
          net.send({ type: "flip", target, items });
          return;
        }
        const en = rows[i].en;
        chosen[en] = ((chosen[en] || 0) + 1) % (((curView.your_hand || {})[en] || 0) + 1);
        render();
      };
    };
    t.show(render);
  }

  /* ---- info threads ---- */
  function kitInfoThread() {
    const v = curView, total = Object.values(v.your_hand || {}).reduce((a, b) => a + b, 0);
    openTh("RELICS " + total + "/" + THEME.MAX_TOTAL, C("close", "✕ CLOSE"));
    const rows = ORDER.map((en) => {
      const n = (v.your_hand || {})[en] || 0;
      const left = Math.max(0, (v.use_limit || 0) - ((v.use_counts || {})[en] || 0));
      return { en, label: iname(en), badge: "×" + n, still: true,
        sub: THEME.ITEMS[en].blurb + (left > 0 ? "" : " · SEALED"),
        bright: n > 0 && left > 0, dim: n === 0 || left === 0 };
    });
    const sp = v.your_specials || {};
    rows.push({ dot: true });
    ["WARRANT", "DRAGNET", "HANDLER"].forEach((k) => {
      const n = sp[k] || 0;
      rows.push({ sp: k, label: THEME.SPECIALS[k].name, badge: "×" + n, still: true,
        sub: RITE_BLURB[k] || THEME.SPECIALS[k].blurb,
        bright: n > 0, dim: n === 0 });
    });
    const t = th;
    t.show(() => { t.list("i", "", rows); t.onRow = null; });
  }
  function ledgerThread() {
    openTh("LEDGER", C("close", "✕ CLOSE"));
    const v = curView, rows = [];
    ORDER.forEach((en) => {
      const live = (v.item_counts || {})[en] || 0;
      const use = Math.max(0, (v.use_limit || 0) - ((v.use_counts || {})[en] || 0));
      rows.push({ split: [iname(en) + " ×" + live, use + " LEFT"] });
    });
    rows.push({ dot: true });
    ["WARRANT", "DRAGNET", "HANDLER"].forEach((k) => {
      const live = (v.special_counts || {})[k] || 0;
      rows.push({ split: [THEME.SPECIALS[k].name + " ×" + live, "NO LIMIT"] });
    });
    const t = th;
    t.show(() => { t.list("i", "", rows); t.onRow = null; });
  }

  function respondThread(po) {
    openTh("INCOMING OFFER");
    const list = (arr) => arr && arr.length
      ? arr.map((en) => THEME.itemName(en)).join(" · ") : "NOTHING";
    const t = th;
    t.show(() => {
      const rows = [
        { info: true, label: "THEY GIVE: " + list(po.give) },
        { info: true, label: "THEY WANT: " + list(po.want) },
        { info: true, label: C("bluffNote", "OFFERS MAY BLUFF — THE ANGEL VERIFIES") },
        { dot: true },
        { label: "✓ ACCEPT", bright: true }, { label: "✕ DECLINE" }];
      t.list("OFFER", THEME.seatName(po.from, roster) + " OFFERS · PRIVATE", rows);
      t.onRow = async (i) => {
        if (!t.alive()) return;
        const ok = rows[i].label === "✓ ACCEPT";
        await t.lock(i);
        if (!t.alive()) return;
        closeTh();
        net.send({ type: "trade_respond", accept: ok });
      };
    });
  }

  /* ---- Flipped Rites sheets: INQUEST (Relics ONLY + No Relics held) & VISION (Relics + Rites) ---- */
  let seenDragnetSeq = 0;
  function shouldOpenVision(v, tut) {
    if (!v || !v.dragnet_report) return false;
    if (tut && tut.active && tut.awaiting_report_close) return true;
    const seq = v.dragnet_seq;
    if (seq != null) {
      if (seq <= seenDragnetSeq) return false;
      // Suppress stale VISION replay on page reload / Incognito reclaim if later turns elapsed
      if (v.dragnet_gen != null && v.gen != null && v.gen > v.dragnet_gen) {
        seenDragnetSeq = seq;
        return false;
      }
      return true;
    }
    return seenDragnetSeq === 0;
  }
  function warrantSheet(pick) {
    const autoConsumed = !!pick.autoConsumed;
    openTh("INQUEST", autoConsumed ? C("close", "✕ CLOSE") : null, { mandatory: !autoConsumed });
    const t = th;
    t.show(() => {
      const hand = (curView && curView.your_hand) || {};
      const totalHeld = Object.values(hand).reduce((a, b) => a + b, 0);
      const targetName = THEME.seatName(pick.target, roster);
      const rows = [{ info: true, label: "SEARCHING " + targetName + " — RELICS ONLY" }, { dot: true }];
      const relicEntries = Object.entries(pick.hand || {}).filter(([, c]) => c > 0);
      if (relicEntries.length === 0 || pick.empty || autoConsumed) {
        rows.push(
          { info: true, label: "NO RELICS HELD" },
          { info: true, label: targetName + " HOLDS NO RELICS — RITES STAY HIDDEN" },
          { dot: true },
          { nm: "", ack: true, label: "✓ ACKNOWLEDGE", bright: true, sub: C("inquestWalkAway", "WALK AWAY") }
        );
      } else {
        relicEntries.forEach(([en, c]) => {
          const atCap = totalHeld >= THEME.MAX_TOTAL || (hand[en] || 0) >= THEME.MAX_PER_TYPE;
          rows.push({ en, nm: en, label: iname(en), badge: atCap ? "FULL" : ("×" + c),
            bright: !atCap, dim: atCap, blocked: atCap,
            sub: atCap ? ("RELIC CAP FULL (" + totalHeld + "/" + THEME.MAX_TOTAL + ")") : THEME.ITEMS[en].blurb });
        });
        rows.push({ dot: true }, { nm: "", label: C("inquestTakeNothing", "TAKE NOTHING"), down: true,
          sub: C("inquestWalkAway", "WALK AWAY") });
      }
      t.list("TAKE", "", rows);
      t.onRow = async (i) => {
        if (!t.alive() || rows[i].nm == null || rows[i].blocked) return;
        await t.lock(i);
        if (!t.alive()) return;
        closeTh();
        if (autoConsumed) return;
        net.send({ type: "warrant_take", name: rows[i].nm });
      };
    });
  }
  function dragnetSheet(report) {
    seenDragnetSeq = (curView && curView.dragnet_seq != null) ? curView.dragnet_seq : (seenDragnetSeq + 1);
    openTh("VISION", C("close", "✕ CLOSE"), {
      onAbort: () => {
        if (curView && curView.tutorial && curView.tutorial.active && curView.tutorial.awaiting_report_close && net) {
          net.send({ type: "tutorial_ack", step_id: "cast_rite", step: curView.tutorial.step || 9 });
        }
      },
    });
    const t = th;
    t.show(() => {
      const rows = [{ info: true, label: "EVERY SOUL'S RELICS & RITES" }, { dot: true }];
      Object.entries(report || {}).forEach(([pidKey, entry]) => {
        // Support both W4-01 rich { hand, specials } and legacy flat { ITEM: c }
        const isRich = entry && typeof entry === "object" && ("hand" in entry || "specials" in entry);
        const handObj = isRich ? (entry.hand || {}) : (entry || {});
        const specObj = isRich ? (entry.specials || {}) : {};
        const ent = Object.entries(handObj).filter(([, c]) => c > 0);
        let inv = ent.map(([en, c]) => iname(en) + "×" + c).join(" · ") || C("noRelics", "NO RELICS");
        if (inv.length > 18) inv = ent.map(([en, c]) => THEME.itemShort(en) + (c > 1 ? "×" + c : "")).join("·");
        const spEnt = Object.entries(specObj).filter(([, c]) => c > 0);
        const riteCodes = spEnt.map(([k, c]) => THEME.itemShort(k) + (c > 1 ? "×" + c : "")).join("·");
        let line = inv + (riteCodes ? " | " + riteCodes : " | NO RITES");
        if (line.length > 30) {
          const shortInv = ent.map(([en, c]) => THEME.itemShort(en) + (c > 1 ? "×" + c : "")).join("·") || "—";
          line = shortInv + (riteCodes ? " | " + riteCodes : " | —");
        }
        rows.push({ split: [THEME.seatName(+pidKey, roster), line] });
      });
      t.list("i", "", rows);
      t.onRow = null;
    });
  }
  function seizeSheet() {
    openTh("SEIZE");
    const t = th;
    t.show(async () => {
      const id = await t.pickSeat("seize", curView.seize_ids || [], C("seizePrompt", "THEIR SHOT — TAP THE REAL TARGET"));
      if (id == null || !t.alive()) { closeTh(); return; }
      confirmStep("RE-AIM AT " + THEME.seatName(id, roster), RITE_BLURB.HANDLER,
        () => { seizeInFlight = true;
          setTimeout(() => { seizeInFlight = false; }, 4000);
          net.send({ type: "handler_seize", target: id, gen: curView.gen }); });
    });
  }

  function holdChoiceThread() {
    if (scene._thread) return;
    openTh(C("tablePaused", "TABLE PAUSED"), null, { mandatory: true });
    const t = th;
    t.show(() => {
      const rows = [
        { info: true, label: C("holdPrompt", "FIVE MINUTES PASSED — YOUR CALL, HOST") },
        { dot: true },
        { k: "bot", label: C("summonShades", "SUMMON SHADES"), bright: true,
          sub: "MISSING SEATS PLAY ON AS SHADES" },
        { k: "end", label: C("endWager", "END WAGER"), down: true,
          sub: C("endWagerSub", "CLOSE THE RECORD — NO WINNER") }];
      t.list("HOLD", "", rows);
      t.onRow = async (i) => {
        if (!t.alive() || !rows[i].k) return;
        await t.lock(i);
        if (!t.alive()) return;
        closeTh();
        net.send({ type: "hold_choice", kind: rows[i].k });
      };
    });
  }

  /* ---- TOLL sheet ---- */
  function taxThread() {
    const tiers = new Set((curView.legal || []).filter((a) => a.kind === "tax").map((a) => a.tier));
    openTh(C("tollHeader", "TOLL"));
    const t = th;
    t.show(() => {
      const rows = [
        { info: true, label: C("tollTaxed", "YOU ARE TAXED") },
        { dot: true },
        { tier: 6, label: C("tollPay6", "PAY 6 — FULL TURN"), bright: tiers.has(6), dim: !tiers.has(6),
          sub: "TALK, OFFERS, EVERYTHING" },
        { tier: 4, label: C("tollPay4", "PAY 4 — SHOOT ONLY"), bright: tiers.has(4), dim: !tiers.has(4),
          sub: "SHOOT ONLY — NO TALK, NO OFFERS, NO RELICS" },
        { tier: 0, label: C("tollSkip", "SKIP TURN"), down: true, sub: C("tollSkipSub", "PAY NOTHING — SIT IT OUT") }];
      t.list("TOLL", "", rows);
      t.onRow = async (i) => {
        if (!t.alive()) return;
        const r = rows[i];
        if (r.tier == null) return;
        if (r.tier === 0) {
          await t.lock(i);
          if (!t.alive()) return;
          closeTh(); wait();
          net.send({ type: "tax", tier: 0, items: [] });
          return;
        }
        if (!tiers.has(r.tier)) return;
        await t.lock(i);
        if (t.alive()) taxPayStep(r.tier);
      };
    });
  }
  function taxPayStep(tier) {
    const t = th, chosen = {};
    const render = () => {
      const avail = curView.your_hand || {};
      const total = ORDER.reduce((s2, en) => s2 + (chosen[en] || 0) * THEME.ITEMS[en].pts, 0);
      const rows = ORDER.map((en) => ({ en,
        label: iname(en) + " · " + THEME.ITEMS[en].pts + " PTS",
        badge: chosen[en] ? "PAY ×" + chosen[en] : "×" + (avail[en] || 0),
        bright: !!chosen[en], dim: (avail[en] || 0) === 0 }));
      rows.push({ dot: true },
        { pay: true, label: "✓ PAY " + total + "/" + tier + " PTS",
          bright: total >= tier, dim: total < tier, sub: C("overpay", "OVERPAY IS BURNED — NO CHANGE") },
        { label: C("back", "◂ BACK"), down: true });
      t.swap("PAY", C("tollTap", "YOU ARE TAXED — TAP RELICS"), rows);
      t.onRow = async (i) => {
        if (!t.alive()) return;
        if (rows[i].down) { t.homeTo(); return; }
        if (rows[i].pay) {
          if (rows[i].dim) return;
          await t.lock(i);
          if (!t.alive()) return;
          const items = ORDER.flatMap((en) => Array(chosen[en] || 0).fill(en));
          closeTh(); wait();
          net.send({ type: "tax", tier, items });
          return;
        }
        const en = rows[i].en;
        chosen[en] = ((chosen[en] || 0) + 1) % (((curView.your_hand || {})[en] || 0) + 1);
        render();
      };
    };
    t.show(render);
  }

  function cancelSel() {
    noteOverride = null;
    if (scene) {
      if (scene.clearEyeFx) scene.clearEyeFx();
      scene.clearTargets(); scene.seatGlow([], false);
    }
    closeTh();
    buildFace(); tick();
  }
  function wait() {
    if (scene) { scene.clearTargets(); scene.seatGlow([], false); scene.setAction("· · ·", false, false); }
  }
  function sendAction(i) { wait(); net.send({ type: "action", i }); }

  /* ---- band timer (ZERO persistent chamber/bullet counter) ---- */
  function computeNote(v) {
    if (!v || v.winner != null) return "";
    if (noteOverride) return noteOverride;
    const living = v.players.filter((p) => p.alive);
    if (v.teams_active && living.length >= 3 && new Set(living.map((p) => p.team)).size === 1)
      return "ONE SIDE REMAINS — CONVERT SOMEONE, OR FACE THE EYE";
    if (v.phase === "tax" && v.current === v.you)
      return C("tollBand", "TOLL — PAY FOR YOUR TURN, OR SKIP");
    if (v.phase === "aiming")
      return THEME.seatName(v.current, roster) + " IS TAKING AIM\u2026";
    const me = v.players.find((p) => p.id === v.you);
    if (me && me.alive && me.poison_by != null)
      return "BLEEDING · VENOM FROM " + THEME.seatName(me.poison_by, roster);
    return "";
  }
  function tick() {
    if (!curView || !scene || !scene.built || busy) return;
    if (curView.hold) {
      scene.holdTick(curHoldLeft ? curHoldLeft() : null);
      return;
    }
    const secs = leftFn ? leftFn() : null;
    const mine = curView.current === curView.you;
    scene.setBand({
      phase: curView.winner != null ? null : curView.phase,
      secs,
      name: curView.winner != null ? "" :
        (mine ? "YOUR TURN · " : "") + THEME.seatName(curView.current, roster),
      bonus: curView.bonus,
      invert: (curView.phase === "decision" || curView.phase === "tax" || curView.phase === "aiming") && curView.winner == null,
      note: computeNote(curView),
    });
  }
  setInterval(tick, 250);
  document.addEventListener("pointerdown", () => {
    if (busy) { CHOREO.skip(); return; }
    if (recordArmed) { recordArmed = false; showRecord(); }
  }, true);

  /* ---- wiring ---- */
  const mono = (a, b) => {
    if (!$(a) || !$(b)) return;
    $(a).addEventListener("input", () => { if ($(a).value.length) $(b).focus(); });
  };
  mono("pfi", "pli"); mono("sfi", "sli"); mono("efi", "eli");

  let pick = 0, editPick = 0;
  function buildGrid(gridId, sz, getCur, setCur) {
    const g = $(gridId); if (!g) return;
    g.innerHTML = "";
    for (let f = 0; f < 12; f++) {
      const c = document.createElement("div");
      c.className = "pcell" + (f === getCur() ? " on" : "");
      faceCSS(c, f, sz);
      c.addEventListener("click", () => {
        setCur(f);
        g.querySelectorAll(".pcell").forEach((el, k) => el.classList.toggle("on", k === f));
      });
      g.appendChild(c);
    }
  }
  buildGrid("pgrid", 64, () => pick, (f) => { pick = f; });
  buildGrid("egrid", 54, () => editPick, (f) => { editPick = f; });

  // 1-tap Mute & Codex DOM bindings (Overlays + Tutorial Header)
  if ($("global-mute")) {
    $("global-mute").addEventListener("click", () => {
      if (window.AUDIO && window.AUDIO.toggleMute) window.AUDIO.toggleMute();
      syncMuteUI();
    });
  }
  if ($("tut-mute")) {
    $("tut-mute").addEventListener("click", () => {
      if (window.AUDIO && window.AUDIO.toggleMute) window.AUDIO.toggleMute();
      syncMuteUI();
    });
  }
  if ($("tut-codex")) {
    $("tut-codex").addEventListener("click", () => {
      if ($("rulesmodal")) $("rulesmodal").classList.add("on");
    });
  }
  syncMuteUI();

  // Zero-friction entry: 2 initials + portrait -> instant Soul Mark -> straight to #dashboard
  $("issuebtn").addEventListener("click", async () => {
    const fi = $("pfi").value.trim(), li = $("pli").value.trim();
    if (!/^[a-z]$/i.test(fi) || !/^[a-z]$/i.test(li)) { banner("TWO LETTERS MAKE YOUR INITIALS"); return; }
    try {
      const p = await api("/mark", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fi, li, portrait: pick }) });
      saveProfile(p);
      gotoDashboard();
    } catch (e) { banner(e.message.toUpperCase()); }
  });
  $("pli").addEventListener("keydown", (e) => { if (e.key === "Enter") $("issuebtn").click(); });

  // Tucked-away Soul Mark restore flow
  $("signinbtn").addEventListener("click", () => show("signin"));
  $("signinback").addEventListener("click", () => { if (profile) gotoDashboard(); else gotoTerminus(); });
  let found = null;
  $("findbtn").addEventListener("click", async () => {
    try {
      found = await api("/mark?fi=" + encodeURIComponent($("sfi").value.trim())
        + "&li=" + encodeURIComponent($("sli").value.trim())
        + "&pid=" + encodeURIComponent($("spid").value.trim()));
      faceCSS($("cface"), found.portrait, 64);
      $("cmono").textContent = found.initials;
      $("cpid").textContent = "MARK NO. " + found.pid;
      show("confirm");
    } catch (e) { banner(e.message.toUpperCase()); }
  });
  $("spid").addEventListener("keydown", (e) => { if (e.key === "Enter") $("findbtn").click(); });
  $("confirmgo").addEventListener("click", () => { saveProfile(found); gotoDashboard(); });
  $("confirmno").addEventListener("click", () => show("signin"));

  // Dashboard Soul Mark reveal / copy / switch / inline edit
  $("marktoggle").addEventListener("click", () => {
    const on = $("markdrawer").classList.toggle("on");
    $("editdrawer").classList.remove("on");
    $("marktoggle").textContent = on ? "SOUL MARK · HIDE ▴" : "SOUL MARK · REVEAL ▾";
  });
  $("copybtn").addEventListener("click", () => {
    if (!profile) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(profile.pid).catch(() => {});
    }
    $("copybtn").textContent = "COPIED";
    setTimeout(() => { $("copybtn").textContent = "COPY"; }, 1400);
  });
  if ($("lcopybtn")) {
    $("lcopybtn").addEventListener("click", () => {
      const code = sceneCode || ($("lcode") && $("lcode").textContent) || "";
      if (!code) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      $("lcopybtn").textContent = "COPIED";
      setTimeout(() => { $("lcopybtn").textContent = "COPY"; }, 1400);
    });
  }
  $("switchbtn").addEventListener("click", () => show("signin"));

  $("editbtn").addEventListener("click", () => {
    if (!profile) return;
    const on = $("editdrawer").classList.toggle("on");
    $("markdrawer").classList.remove("on");
    if (on) {
      const [fi, li] = parseInitials(profile.initials);
      $("efi").value = fi; $("eli").value = li;
      editPick = profile.portrait || 0;
      $("egrid").querySelectorAll(".pcell").forEach((el, k) => el.classList.toggle("on", k === editPick));
    }
  });
  $("editcancel").addEventListener("click", () => $("editdrawer").classList.remove("on"));
  $("editsave").addEventListener("click", async () => {
    const fi = $("efi").value.trim(), li = $("eli").value.trim();
    if (!/^[a-z]$/i.test(fi) || !/^[a-z]$/i.test(li)) { banner("TWO LETTERS MAKE YOUR INITIALS"); return; }
    try {
      const p = await api("/mark", { method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pid, fi, li, portrait: editPick }) });
      saveProfile(p);
      gotoDashboard();
      banner("SOUL MARK UPDATED");
    } catch (e) {
      if (e.code === "MARK_NOT_FOUND" || e.status === 404) {
        try {
          const p = await api("/mark", { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fi, li, portrait: editPick, pid }) });
          saveProfile(p);
          gotoDashboard();
          banner("SOUL MARK UPDATED");
          return;
        } catch (e2) { banner(e2.message.toUpperCase()); return; }
      }
      banner(e.message.toUpperCase());
    }
  });

  // Table open / join / lobby controls / leave / disband
  $("nextbtn").addEventListener("click", () => returnToDashboard());
  $("newcarbtn").addEventListener("click", () => connect("", true));
  $("enterbtn").addEventListener("click", () => connect($("code").value, false));
  $("code").addEventListener("keydown", (e) => { if (e.key === "Enter") connect($("code").value, false); });
  $("readybtn").addEventListener("click", () => net && net.send({ type: "ready", on: !myReady }));
  if ($("tutbtn")) {
    $("tutbtn").addEventListener("click", () => net && net.send({ type: "tutorial_vote", want: !myTutorialVote }));
  }
  if (window.TUTORIAL_COACH) {
    window.TUTORIAL_COACH.init({
      onAck: (step_id, step) => { if (net) net.send({ type: "tutorial_ack", step_id, step }); },
      onSkip: () => { if (net) net.send({ type: "tutorial_skip" }); },
      onExit: () => { if (!busy && curView && curView.winner == null) leaveMatchThread(); },
      onComplete: () => { if (net) net.send({ type: "tutorial_next" }); },
      onMute: () => { if (window.AUDIO && window.AUDIO.toggleMute) window.AUDIO.toggleMute(); syncMuteUI(); },
      onCodex: () => { if ($("rulesmodal")) $("rulesmodal").classList.add("on"); },
    });
  }
  if ($("rulesclose")) {
    $("rulesclose").addEventListener("click", () => $("rulesmodal").classList.remove("on"));
  }
  document.addEventListener("click", (e) => {
    if (e.target && e.target.closest && e.target.closest("button, .pcell") && window.AUDIO) {
      if (e.target.closest("#global-mute, #tut-mute")) return;
      window.AUDIO.click();
    }
  });
  $("seatminus").addEventListener("click", () => net && net.send({ type: "seats", n: lobbySeats - 1 }));
  $("seatplus").addEventListener("click", () => net && net.send({ type: "seats", n: lobbySeats + 1 }));
  $("startbtn").addEventListener("click", () => {
    if (!lobbyAllReady) { banner("NOT EVERYONE IS READY"); return; }
    if (net) net.send({ type: "start" });
  });
  $("leavebtn").addEventListener("click", () => {
    if (net) net.send({ type: "leave" });
    else returnToDashboard();
  });
  $("disbandbtn").addEventListener("click", () => {
    if (net) net.send({ type: "disband" });
  });

  // Chat sheet close & send
  $("chatclose").addEventListener("click", () => $("chatsheet").classList.remove("on"));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if ($("chatsheet").classList.contains("on")) $("chatsheet").classList.remove("on");
      if ($("rulesmodal") && $("rulesmodal").classList.contains("on")) $("rulesmodal").classList.remove("on");
    }
  });
  const sendChat = () => {
    const t = $("chatin").value.trim();
    if (t && net) { net.send({ type: "chat", text: t }); $("chatin").value = ""; }
  };
  $("chatsend").addEventListener("click", sendChat);
  $("chatin").addEventListener("keydown", (e) => { if (e.key === "Enter") sendChat(); });

  // Zero-friction landing: active table auto-rejoins (create=false), returning soul lands on #dashboard
  if (pid && profile && localStorage.mercy_table) connect(localStorage.mercy_table, false);
  else if (pid && profile) gotoDashboard();
  else gotoTerminus();
})();
