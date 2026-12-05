/* TUTORIAL_COACH — Ground-Up AAA Interactive Click-Gated Step-by-Step Tutorial Overlay.
 * SVG spotlight cutout mask + dimmed scrim + animated antique-brass ring + pulsing chevron
 * + strict click-gating (blocks off-target clicks, nudges real target, always allows SKIP/EXIT)
 * + dynamic multi-screen sub-path tracking (FM-01..FM-06 softlock-proof) + immediate reward toast. */
(function (global) {
  "use strict";

  const $ = (id) => document.getElementById(id);

  let _tut = null;
  let _scene = null;
  let _callbacks = {};
  let _activeRect = null;
  let _lastStepSeen = 0;
  let _rafId = null;
  let _rewardTimer = null;
  let _gateBound = false;
  let _blockedCount = 0;
  let _stepsCompleted = new Set();

  function _els() {
    return {
      root: $("tut-coach-root"),
      svg: $("tut-scrim-svg"),
      hole: $("tut-hole"),
      scrimRect: $("tut-scrim-rect"),
      badge: $("tut-step-badge"),
      rail: $("tut-progress-rail"),
      ring: $("tut-ring"),
      chevron: $("tut-chevron"),
      cue: $("tut-cue"),
      reward: $("tut-reward"),
      completeCard: $("tut-complete-card"),
      enterReal: $("tut-enter-real"),
      skipBtn: $("tut-skip"),
      exitBtn: $("tut-exit"),
    };
  }

  function _showReward(msg, isFinal) {
    const el = $("tut-reward");
    if (!el || !msg) return;
    el.textContent = "✦ " + msg;
    el.classList.add("on");
    if (global.AUDIO) global.AUDIO.tutorialReward(!!isFinal);
    clearTimeout(_rewardTimer);
    _rewardTimer = setTimeout(() => { el.classList.remove("on"); }, 1800);
  }

  function _nudgeRing() {
    const ring = $("tut-ring");
    if (!ring) return;
    ring.classList.remove("nudge");
    void ring.offsetWidth;
    ring.classList.add("nudge");
    if (global.AUDIO) global.AUDIO.block();
    setTimeout(() => { ring.classList.remove("nudge"); }, 340);
  }

  function _updateProgressRail(step, total) {
    const rail = $("tut-progress-rail");
    if (!rail) return;
    if (rail.children.length !== total) {
      rail.innerHTML = "";
      for (let i = 1; i <= total; i++) {
        const d = document.createElement("div");
        d.className = "tut-seg";
        rail.appendChild(d);
      }
    }
    for (let i = 0; i < total; i++) {
      const seg = rail.children[i];
      seg.className = "tut-seg" + (i + 1 < step ? " done" : (i + 1 === step ? " active" : ""));
    }
  }

  /* ---- Dynamic Sub-Path Target Resolution (FM-01..FM-06 Softlock-Proof) ---- */
  function _resolveLiveTargetKind() {
    if (!_tut || !_tut.active || !_scene) return null;
    const step = _tut.step;
    const th = _scene._thread;
    const act = th && th.active;
    const actKey = act ? act.key : null;

    // Unconditionally allow Leave Match confirmation sheet if open (FM-06)
    if (th && actKey === "LEAVE") return "__LEAVE_OPEN__";

    if (step === 1) return "seat_self";
    if (step === 2) return "chamber_center";
    if (step === 3) return "dock_move";

    if (step === 4) { // shoot_self_blank
      if (!th) return "dock_move";
      if (th._picking) return "seat_self";
      if (actKey === "GO") return "thread_confirm";
      return "thread_row:SHOOT";
    }

    if (step === 5) return "dock_relics";

    if (step === 6) { // cast_omen
      if (!th) return "dock_relics";
      if (actKey === "GO") return "thread_confirm";
      if (actKey === "RELICS") return "thread_row:GEIGER";
      return "dock_relics";
    }

    if (step === 7) { // arm_venom
      if (!th) return "dock_relics";
      if (actKey === "GO") return "thread_confirm";
      if (actKey === "RELICS") return "thread_row:POISON";
      return "dock_relics";
    }

    if (step === 8) { // shoot_enemy_live
      if (!th) return "dock_move";
      if (th._picking) return "seat_enemy";
      if (actKey === "GO") return "thread_confirm";
      return "thread_row:SHOOT";
    }

    if (step === 9) { // offer_ally (FM-02: handles MOVE -> OFFER -> ally -> GIVE -> N -> WANT -> SEND)
      if (!th) return "dock_move";
      if (th._picking) return "seat_ally";
      if (actKey === "GIVE" || actKey === "WANT") return "thread_confirm"; // CONTINUE ▸ / SEND OFFER ▸
      if (actKey === "N") return "thread_row:1";
      return "thread_row:OFFER";
    }

    if (step === 10) { // convert_soul (FM-03: handles unselected relics until >=5 pts -> ✓ PAY)
      if (!th) return "dock_move";
      if (th._picking) return "seat_enemy";
      if (actKey === "PAY") {
        // Check if PAY button is bright/enabled; otherwise spotlight an unselected held relic!
        const payRow = act.rows.find((r) => r.it && r.it.pay && !r.it.dim);
        if (payRow) return "thread_confirm";
        return "thread_row:PAY_RELIC";
      }
      return "thread_row:CONVERT";
    }

    if (step === 11) { // pay_toll (FM-04: handles auto-opened TOLL or PAY or fallback YOUR MOVE)
      if (!th) return "dock_move";
      if (actKey === "PAY") {
        const payRow = act.rows.find((r) => r.it && r.it.pay && !r.it.dim);
        if (payRow) return "thread_confirm";
        return "thread_row:PAY_RELIC";
      }
      return "tax_tier_any";
    }

    if (step === 12) { // cast_rite (FM-05: handles RELICS -> RITES -> VISION/INQUEST -> CONFIRM / TAKE)
      if (!th) return "dock_relics";
      if (th._picking) return "seat_enemy";
      if (actKey === "GO") return "thread_confirm";
      if (actKey === "RITES") return "thread_row:RITE_ANY";
      if (actKey === "TAKE") return "thread_row:TAKE_ANY";
      if (actKey === "RELICS") return "thread_row:RITES";
      return "dock_relics";
    }

    if (step === 13) return "__COMPLETE__";
    return null;
  }

  function _computeRect(kind) {
    if (!kind || kind === "__COMPLETE__" || kind === "__LEAVE_OPEN__") return null;
    if (kind === "thread_row:TAKE_ANY" && _scene && _scene._thread && _scene._thread.active) {
      const r = _scene._thread.active.rows.find((x) => x.it && x.it.nm != null && !x.it.blocked);
      if (r) return _scene.toClientRect(r.cx || SCENE.W / 2, r.cy, (r.w || 350) + 6, (r.h || 48) + 6);
    }
    if (kind === "thread_row:1" && _scene && _scene._thread && _scene._thread.active) {
      const r = _scene._thread.active.rows.find((x) => x.it && x.it.label === "1");
      if (r) return _scene.toClientRect(r.cx || SCENE.W / 2, r.cy, (r.w || 350) + 6, (r.h || 46) + 6);
    }
    return _scene && _scene.getTutorialTargetBounds
      ? _scene.getTutorialTargetBounds(kind, _tut && _tut.target_meta)
      : null;
  }

  function _paintOverlay() {
    const el = _els();
    if (!el.root) return;
    if (!_tut || !_tut.active) {
      el.root.classList.add("hidden");
      _activeRect = null;
      return;
    }

    el.root.classList.remove("hidden");
    const step = _tut.step || 1;
    const total = _tut.total_steps || 13;
    const isLead = _tut.is_lead !== false;

    el.badge.textContent = isLead
      ? ("GUIDED TUTORIAL · STEP " + step + "/" + total)
      : ("WATCHING TUTORIAL · STEP " + step + "/" + total);
    _updateProgressRail(step, total);

    // Non-lead multi-human spectator: calm header only, ZERO scrim / ZERO click-gating (FM-06)
    if (!isLead) {
      el.svg.classList.add("hidden");
      el.ring.classList.add("hidden");
      el.chevron.classList.add("hidden");
      el.cue.classList.add("hidden");
      el.completeCard.classList.add("hidden");
      _activeRect = null;
      return;
    }

    // Step 13 Celebratory Completion Card
    if (step >= total || _tut.advance_mode === "handoff") {
      if (_scene && _scene._thread) _scene.closeThread();
      el.svg.classList.remove("hidden");
      el.svg.setAttribute("viewBox", "0 0 " + window.innerWidth + " " + window.innerHeight);
      el.hole.setAttribute("width", "0");
      el.hole.setAttribute("height", "0");
      el.ring.classList.add("hidden");
      el.chevron.classList.add("hidden");
      el.cue.classList.add("hidden");
      el.completeCard.classList.remove("hidden");
      _activeRect = null;
      return;
    }

    el.completeCard.classList.add("hidden");
    const kind = _resolveLiveTargetKind();

    // If Leave Match confirmation is open, pause scrim/gating so player can confirm or stay
    if (kind === "__LEAVE_OPEN__") {
      el.svg.classList.add("hidden");
      el.ring.classList.add("hidden");
      el.chevron.classList.add("hidden");
      el.cue.classList.add("hidden");
      _activeRect = null;
      return;
    }

    const rect = _computeRect(kind);
    _activeRect = rect ? Object.assign({}, rect, { kind }) : null;

    el.svg.classList.remove("hidden");
    const vw = window.innerWidth || 390, vh = window.innerHeight || 844;
    el.svg.setAttribute("viewBox", "0 0 " + vw + " " + vh);

    if (rect && rect.w > 4 && rect.h > 4) {
      const pad = 4;
      const hx = Math.max(2, rect.x - pad);
      const hy = Math.max(60, rect.y - pad);
      const hw = Math.min(vw - hx - 2, rect.w + pad * 2);
      const hh = Math.min(vh - hy - 2, rect.h + pad * 2);
      const rx = (kind === "chamber_center") ? Math.round(hw / 2) : 10;

      el.hole.setAttribute("x", String(Math.round(hx)));
      el.hole.setAttribute("y", String(Math.round(hy)));
      el.hole.setAttribute("width", String(Math.round(hw)));
      el.hole.setAttribute("height", String(Math.round(hh)));
      el.hole.setAttribute("rx", String(rx));
      el.hole.setAttribute("ry", String(rx));

      el.ring.classList.remove("hidden");
      el.ring.style.left = Math.round(hx - 2) + "px";
      el.ring.style.top = Math.round(hy - 2) + "px";
      el.ring.style.width = Math.round(hw + 4) + "px";
      el.ring.style.height = Math.round(hh + 4) + "px";
      el.ring.style.borderRadius = rx + "px";

      // Position chevron & compact cue pill OPPOSITE the target so ZERO overlap ever occurs
      const targetCenterY = hy + hh / 2;
      const placeAbove = targetCenterY > vh * 0.54;
      el.chevron.classList.remove("hidden");
      el.chevron.classList.toggle("up", !placeAbove);
      el.chevron.style.left = Math.round(hx + hw / 2 - 12) + "px";
      el.chevron.style.top = Math.round(placeAbove ? Math.max(64, hy - 24) : Math.min(vh - 28, hy + hh + 8)) + "px";

      el.cue.classList.remove("hidden");
      el.cue.textContent = _tut.cue || _tut.hint || "";
      const cueTop = placeAbove
        ? Math.max(66, hy - 78)
        : Math.min(vh - 64, hy + hh + 30);
      el.cue.style.top = Math.round(cueTop) + "px";
    } else {
      el.hole.setAttribute("width", "0");
      el.hole.setAttribute("height", "0");
      el.ring.classList.add("hidden");
      el.chevron.classList.add("hidden");
      el.cue.classList.remove("hidden");
      el.cue.textContent = _tut.cue || _tut.hint || "";
      el.cue.style.top = "72px";
    }
  }

  function _isInsideTarget(clientX, clientY) {
    if (!_activeRect) return false;
    const forgive = 10;
    return clientX >= _activeRect.x - forgive
      && clientX <= _activeRect.x + _activeRect.w + forgive
      && clientY >= _activeRect.y - forgive
      && clientY <= _activeRect.y + _activeRect.h + forgive;
  }

  function _onCapturePointer(e) {
    if (!_tut || !_tut.active || _tut.is_lead === false) return;
    // Always allow SKIP, EXIT, ENTER REAL WAGER, and modal close buttons!
    const targetEl = e.target;
    if (targetEl && targetEl.closest && targetEl.closest("#tut-skip, #tut-exit, #tut-enter-real, #rulesclose, #chatclose")) {
      return;
    }
    // Step 13 completion card owns screen
    if (_tut.step >= (_tut.total_steps || 13) || _tut.advance_mode === "handoff") {
      return;
    }
    // Allow Leave Match confirmation modal if open
    if (_scene && _scene._thread && _scene._thread.active && _scene._thread.active.key === "LEAVE") {
      return;
    }

    const pt = (e.touches && e.touches[0]) || e;
    const cx = pt.clientX, cy = pt.clientY;
    if (_isInsideTarget(cx, cy)) {
      // Handle client_ack steps cleanly on pointerdown
      if (e.type === "pointerdown" && _tut.advance_mode === "client_ack") {
        const sid = _tut.step_id;
        if (sid === "inspect_self" || sid === "inspect_chamber") {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (global.AUDIO) global.AUDIO.tutorialReward(false);
          if (sid === "inspect_chamber" && _scene) _scene.advanceChamberSpent();
          if (_callbacks.onAck) _callbacks.onAck(sid, _tut.step);
          return;
        }
        // Steps 3 (open_move) & 5 (open_relics): let the REAL dock tap open the drawer AND advance step!
        if (sid === "open_move" || sid === "open_relics") {
          setTimeout(() => {
            if (_callbacks.onAck) _callbacks.onAck(sid, _tut.step);
          }, 90);
        }
      }
      return; // Allow real click through to Phaser / DOM!
    }

    // Strict Click-Gating: block off-target clicks and gently nudge the spotlight!
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === "pointerdown") {
      _blockedCount++;
      _nudgeRing();
    }
  }

  function _bindOnce() {
    if (_gateBound || typeof window === "undefined") return;
    _gateBound = true;
    window.addEventListener("pointerdown", _onCapturePointer, { capture: true });
    window.addEventListener("click", _onCapturePointer, { capture: true });

    const el = _els();
    if (el.skipBtn) el.skipBtn.addEventListener("click", () => {
      if (global.AUDIO) global.AUDIO.click();
      if (_callbacks.onSkip) _callbacks.onSkip();
    });
    if (el.exitBtn) el.exitBtn.addEventListener("click", () => {
      if (global.AUDIO) global.AUDIO.click();
      if (_callbacks.onExit) _callbacks.onExit();
    });
    if (el.enterReal) el.enterReal.addEventListener("click", () => {
      if (global.AUDIO) global.AUDIO.tutorialReward(true);
      if (_callbacks.onComplete) _callbacks.onComplete();
    });
  }

  function _tickLoop() {
    if (!_tut || !_tut.active) { _rafId = null; return; }
    _paintOverlay();
    _rafId = requestAnimationFrame(_tickLoop);
  }

  function init(callbacks) {
    _callbacks = callbacks || {};
    _bindOnce();
  }

  function update(tut, scene) {
    _bindOnce();
    _scene = scene || _scene;
    const prevStep = _lastStepSeen;
    _tut = tut && tut.active ? tut : null;

    if (_scene && _scene.setTutorialMode) {
      _scene.setTutorialMode(!!_tut);
    }

    if (!_tut) {
      _lastStepSeen = 0;
      if (_rafId) { cancelAnimationFrame(_rafId); _rafId = null; }
      _paintOverlay();
      return;
    }

    if (_tut.step !== prevStep) {
      if (prevStep > 0) _stepsCompleted.add(prevStep);
      _lastStepSeen = _tut.step;
      if (_tut.last_reward) {
        _showReward(_tut.last_reward, _tut.step >= (_tut.total_steps || 13));
      }
    }

    _paintOverlay();
    if (!_rafId && typeof requestAnimationFrame !== "undefined") {
      _rafId = requestAnimationFrame(_tickLoop);
    }
  }

  function getDebugState() {
    return {
      active: !!(_tut && _tut.active),
      step: _tut ? _tut.step : 0,
      total_steps: _tut ? _tut.total_steps : 0,
      step_id: _tut ? _tut.step_id : null,
      rect: _activeRect,
      blocked_clicks: _blockedCount,
      steps_completed: Array.from(_stepsCompleted),
    };
  }

  const TUTORIAL_COACH = { init, update, getDebugState };
  global.TUTORIAL_COACH = TUTORIAL_COACH;
  if (typeof module !== "undefined" && module.exports) module.exports = TUTORIAL_COACH;
})(typeof window !== "undefined" ? window : globalThis);
