/* TUTORIAL_COACH — 10-Step Real-Action Interactive Tutorial Overlay (1-Bit Art Deco).
 * - ZERO fake clicks on non-interactive elements (fake_click_steps == 0).
 * - Step 1 uses explicit #tut-next-btn in #tut-orient-card (suppressed while busy/CHOREO.setup).
 * - Steps 2-9 spotlight & gate ONLY 100% real interactive in-game controls.
 * - Portrait picking (pick_seat:*) is strictly guarded on th && th._picking === true.
 * - Multi-row bounds for OFFER, CONVERT/TOLL PAY, RITES (VISION+INQUEST), and INQUEST TAKE.
 * - Always allows ◂ BACK, ✕ CANCEL/CLOSE, EXIT, SKIP, ♪ MUTE, and ? CODEX. */
(function (global) {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const LOGICAL_W = 390;

  let _tut = null;
  let _scene = null;
  let _callbacks = {};
  let _activeRect = null;
  let _extraAllowedRects = [];
  let _lastStepSeen = 0;
  let _rafId = null;
  let _rewardTimer = null;
  let _gateBound = false;
  let _busy = false;
  let _blockedCount = 0;
  let _stepsCompleted = new Set();
  let _reportAckSent = null;

  function _sendReportAckOnce(stepId, step) {
    const key = step + ":" + (stepId || "");
    if (_reportAckSent === key) return false;
    _reportAckSent = key;
    if (_callbacks.onAck) _callbacks.onAck(stepId, step);
    return true;
  }

  function _positionModalCard(cardEl, btnEl) {
    if (!cardEl) return;
    cardEl.style.pointerEvents = "auto";
    cardEl.style.position = "fixed";
    cardEl.style.left = "50%";
    cardEl.style.zIndex = "950";
    const header = $("tut-header");
    const hdrBottom = header ? Math.ceil(header.getBoundingClientRect().bottom) : 58;
    const minTop = Math.max(72, hdrBottom + 14);
    const vh = window.innerHeight || 844;
    const cardH = Math.ceil(cardEl.offsetHeight || 260);
    const idealTop = Math.round((vh - cardH) / 2);
    const top = Math.max(minTop, Math.min(idealTop, Math.max(minTop, vh - cardH - 16)));
    cardEl.style.top = top + "px";
    cardEl.style.transform = "translateX(-50%)";
    if (btnEl) btnEl.style.pointerEvents = "auto";
  }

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
      orientCard: $("tut-orient-card"),
      nextBtn: $("tut-next-btn"),
      completeCard: $("tut-complete-card"),
      enterReal: $("tut-enter-real"),
      skipBtn: $("tut-skip"),
      exitBtn: $("tut-exit"),
      muteBtn: $("tut-mute"),
      codexBtn: $("tut-codex"),
    };
  }

  function _isBusy() {
    return !!(_busy || global.__busy);
  }

  function _syncMuteBtn() {
    const btn = $("tut-mute");
    if (!btn) return;
    const muted = !!(global.AUDIO && global.AUDIO.isMuted && global.AUDIO.isMuted());
    btn.textContent = muted ? "✕" : "♪";
    btn.setAttribute("aria-pressed", muted ? "true" : "false");
  }

  function _showReward(msg, isFinal) {
    const el = $("tut-reward");
    if (!el || !msg) return;
    el.textContent = msg;
    el.classList.add("on");
    if (global.AUDIO && global.AUDIO.tutorialReward) global.AUDIO.tutorialReward(!!isFinal);
    clearTimeout(_rewardTimer);
    _rewardTimer = setTimeout(() => { el.classList.remove("on"); }, 1800);
  }

  function _nudgeRing() {
    const ring = $("tut-ring");
    if (!ring) return;
    ring.classList.remove("nudge");
    void ring.offsetWidth;
    ring.classList.add("nudge");
    if (global.AUDIO && global.AUDIO.block) global.AUDIO.block();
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

  function _hideGuideVisuals(el) {
    if (el.svg) el.svg.classList.add("hidden");
    if (el.ring) el.ring.classList.add("hidden");
    if (el.chevron) el.chevron.classList.add("hidden");
    if (el.cue) el.cue.classList.add("hidden");
    if (el.orientCard) el.orientCard.classList.add("hidden");
    if (el.completeCard) el.completeCard.classList.add("hidden");
    _activeRect = null;
    _extraAllowedRects = [];
  }

  /* ---- Multi-Row & Real-Picker Bounding Box Helpers ---- */
  function _rowsBoundingRect(rows) {
    if (!_scene || !_scene.toClientRect || !rows || !rows.length) return null;
    const w = (global.SCENE && global.SCENE.W) || LOGICAL_W;
    const top = Math.min.apply(null, rows.map((r) => r.cy - (r.h || 48) / 2));
    const bot = Math.max.apply(null, rows.map((r) => r.cy + (r.h || 48) / 2));
    return _scene.toClientRect(w / 2, (top + bot) / 2, w - 32, Math.max(44, bot - top + 8));
  }

  function _seatRectById(sid) {
    if (!_scene || !_scene.seats || !_scene.toClientRect) return null;
    const s = _scene.seats.get(sid);
    if (!s) return null;
    const S = _scene.S || 72;
    return _scene.toClientRect(s.homeX, s.homeY, S + 24, S + 24);
  }

  function _getBackBounds(th) {
    if (!_scene || !_scene.toClientRect || !th || th._picking) return null;
    if (th._backBounds) return _scene.toClientRect(th._backBounds.x, th._backBounds.y, th._backBounds.w, th._backBounds.h);
    const hasBack = (th.steps && th.steps > 0) || (th._hist && th._hist.length >= 2) || !!th._pop;
    if (!hasBack) return null;
    const w = (global.SCENE && global.SCENE.W) || LOGICAL_W;
    return _scene.toClientRect(w / 2 - 84, 782, 104, 42);
  }

  function _getAbortBounds(th) {
    if (!_scene || !_scene.toClientRect || !th) return null;
    const w = (global.SCENE && global.SCENE.W) || LOGICAL_W;
    if (th._picking) {
      return _scene.toClientRect(w / 2, 782, 124, 42);
    }
    if (th._abortBounds) return _scene.toClientRect(th._abortBounds.x, th._abortBounds.y, th._abortBounds.w, th._abortBounds.h);
    if (th.abort && th.abort.visible === false) return null;
    return _scene.toClientRect(w / 2 + 84, 782, 120, 42);
  }

  /* ---- Dynamic Sub-Path Target Resolution (10-Step Real-Action Contract) ---- */
  function _resolveLiveTargetKind() {
    if (!_tut || !_tut.active || !_scene) return null;
    const step = _tut.step;
    const th = _scene._thread;
    const act = th && th.active;
    const actKey = act ? act.key : null;

    // Unconditionally allow Leave Match confirmation sheet if open
    if (th && actKey === "LEAVE") return "__LEAVE_OPEN__";
    if (_tut.advance_mode === "coach_next") return "__ORIENT_CARD__";
    if (_tut.advance_mode === "handoff" || step >= (_tut.total_steps || 10)) return "__COMPLETE__";

    // Step 2: shoot_self_blank (YOUR MOVE -> SHOOT -> self -> CONFIRM)
    if (step === 2) {
      if (!th) return "dock_move";
      if (th._picking && th._pickKind === "shoot") return "pick_seat:self";
      if (actKey === "GO") return "thread_confirm";
      if (actKey === "MOVE") return "thread_row:SHOOT";
      return "thread_abort";
    }

    // Step 3: cast_omen (RELICS -> OMEN -> CONFIRM)
    if (step === 3) {
      if (!th) return "dock_relics";
      if (actKey === "GO") return "thread_confirm";
      if (actKey === "RELICS") return "thread_row:GEIGER";
      return "thread_abort";
    }

    // Step 4: arm_venom (RELICS -> VENOM -> CONFIRM)
    if (step === 4) {
      if (!th) return "dock_relics";
      if (actKey === "GO") return "thread_confirm";
      if (actKey === "RELICS") return "thread_row:POISON";
      return "thread_abort";
    }

    // Step 5: shoot_enemy_live (YOUR MOVE -> SHOOT -> any legal enemy -> CONFIRM)
    if (step === 5) {
      if (!th) return "dock_move";
      if (th._picking && th._pickKind === "shoot") return "pick_seat:any_legal";
      if (actKey === "GO") return "thread_confirm";
      if (actKey === "MOVE") return "thread_row:SHOOT";
      return "thread_abort";
    }

    // Step 6: offer_ally (YOUR MOVE -> OFFER -> ally -> pick >=1 Relic -> CONTINUE -> SEND)
    if (step === 6) {
      if (!th) return "dock_move";
      if (th._picking && th._pickKind === "trade") return "pick_seat:ally";
      if (actKey === "GIVE") {
        const hasChosen = act.rows.some((r) => r.it && !r.it.go && r.it.badge && /^×[1-9]/.test(String(r.it.badge)));
        return hasChosen ? "thread_list_all" : "offer_give_relics";
      }
      if (actKey === "N" || actKey === "WANT") return "thread_list_all";
      if (actKey === "MOVE") return "thread_row:OFFER";
      return "thread_abort";
    }

    // Step 7: convert_soul (YOUR MOVE -> CONVERT -> any legal soul -> pick Relics >=5 -> PAY)
    if (step === 7) {
      if (!th) return "dock_move";
      if (th._picking && th._pickKind === "flip") return "pick_seat:any_legal";
      if (actKey === "PAY") return "pay_flow_all";
      if (actKey === "MOVE") return "thread_row:CONVERT";
      return "thread_abort";
    }

    // Step 8: pay_toll (auto-opened TOLL -> PAY 6 / PAY 4 / SKIP -> PAY flow)
    if (step === 8) {
      if (!th) return "dock_move";
      if (actKey === "PAY") return "pay_flow_all";
      if (actKey === "TOLL") return "tax_tier_any";
      return "thread_abort";
    }

    // Step 9: cast_rite (RELICS -> RITES -> VISION [Relics+Rites -> CLOSE] OR INQUEST [Relics only -> TAKE])
    if (step === 9) {
      if (_tut.awaiting_report_close || _tut.advance_mode === "report_close") {
        return th ? "thread_abort" : "__REPORT_CONTINUE__";
      }
      if (!th) return "dock_relics";
      if (th._picking && th._pickKind === "item") return "pick_seat:any_legal";
      if (actKey === "GO") return "thread_confirm";
      if (actKey === "RITES") return "rite_choice_any";
      if (actKey === "TAKE") return "take_any";
      if (actKey === "RELICS") return "thread_row:RITES";
      return "thread_abort";
    }

    return null;
  }

  function _computeRectAndExtras(kind) {
    _extraAllowedRects = [];
    if (!kind || kind.indexOf("__") === 0 || !_scene) return null;

    const th = _scene._thread;
    const act = th && th.active;
    const meta = (_tut && _tut.target_meta) || {};

    // Always allow ◂ BACK and ✕ CANCEL/CLOSE when a thread sheet is open (Fix T-03)
    if (th) {
      const backR = _getBackBounds(th);
      const abortR = _getAbortBounds(th);
      if (backR) _extraAllowedRects.push(backR);
      if (abortR) _extraAllowedRects.push(abortR);
    }

    if (kind === "thread_abort") {
      return _getAbortBounds(th);
    }

    // Real target-picking portraits ONLY — strictly guarded on th && th._picking (zero fake clicks)
    if (kind.indexOf("pick_seat:") === 0) {
      if (!th || !th._picking) return null;
      const mode = kind.slice("pick_seat:".length);
      const pickIds = Array.isArray(th._pickIds) ? th._pickIds : [];
      if (mode === "self") {
        return _seatRectById(meta.self_id);
      }
      if (mode === "ally") {
        const ids = pickIds.length ? pickIds : (meta.ally_id != null ? [meta.ally_id] : []);
        ids.forEach((id) => { const r = _seatRectById(id); if (r) _extraAllowedRects.push(r); });
        return _seatRectById(meta.ally_id != null ? meta.ally_id : ids[0]);
      }
      if (mode === "any_legal") {
        // Allow tapping ANY legal seat in th._pickIds (Fix T-02), spotlighting primary enemy/first target
        const legalIds = (_tut && _tut.step === 5)
          ? pickIds.filter((id) => id !== meta.self_id)
          : pickIds;
        legalIds.forEach((id) => { const r = _seatRectById(id); if (r) _extraAllowedRects.push(r); });
        const primary = (meta.enemy_id != null && legalIds.indexOf(meta.enemy_id) !== -1)
          ? meta.enemy_id
          : legalIds[0];
        return _seatRectById(primary);
      }
      return null;
    }

    // Multi-row spotlight bounds for real in-game sheets
    if (kind === "rite_choice_any" && act && act.rows) {
      const rows = act.rows.filter((r) => r.it && (r.it.sp === "WARRANT" || r.it.sp === "DRAGNET") && !r.it.dim);
      return _rowsBoundingRect(rows);
    }
    if (kind === "take_any" && act && act.rows) {
      const rows = act.rows.filter((r) => r.it && r.it.nm != null && !r.it.blocked);
      return _rowsBoundingRect(rows);
    }
    if (kind === "offer_give_relics" && act && act.rows) {
      const rows = act.rows.filter((r) => r.it && !r.it.info && !r.it.dot && !r.it.go && !r.it.down && !r.it.dim && r.it.bright);
      if (rows.length) return _rowsBoundingRect(rows);
      const fallback = act.rows.filter((r) => r.it && !r.it.info && !r.it.dot && !r.it.go && !r.it.down);
      return _rowsBoundingRect(fallback);
    }
    if (kind === "thread_list_all" && act && act.rows) {
      const rows = act.rows.filter((r) => r.it && !r.it.info && !r.it.dot && !r.it.dim);
      return _rowsBoundingRect(rows);
    }
    if (kind === "pay_flow_all" && act && act.rows) {
      const rows = act.rows.filter((r) => r.it && !r.it.info && !r.it.dot && (!r.it.dim || r.it.down));
      return _rowsBoundingRect(rows);
    }

    // Allow W2-07 Left Dock shortcut (OFFER / CONVERT) alongside YOUR MOVE on Steps 6–7
    if (kind === "dock_move" && _tut && (_tut.step === 6 || _tut.step === 7)) {
      const sec = _scene._dockBounds && (_scene._dockBounds.secondary || _scene._dockBounds.left);
      if (sec && _scene.toClientRect) {
        _extraAllowedRects.push(_scene.toClientRect(sec.x, sec.y, sec.w + 8, sec.h + 8));
      }
    }

    return _scene.getTutorialTargetBounds
      ? _scene.getTutorialTargetBounds(kind, meta)
      : null;
  }

  function _ensureContinueBtn(cueEl) {
    let btn = $("tut-continue-btn");
    if (!btn && cueEl) {
      btn = document.createElement("button");
      btn.id = "tut-continue-btn";
      btn.type = "button";
      btn.className = "tut-pill-btn";
      btn.style.marginLeft = "10px";
      btn.textContent = "CONTINUE ▸";
      btn.addEventListener("click", () => {
        if (global.AUDIO && global.AUDIO.click) global.AUDIO.click();
        if (_tut) _sendReportAckOnce(_tut.step_id, _tut.step);
      });
    }
    return btn;
  }

  function _paintOverlay() {
    const el = _els();
    if (!el.root) return;
    if (!_tut || !_tut.active) {
      el.root.classList.add("hidden");
      _hideGuideVisuals(el);
      return;
    }

    el.root.classList.remove("hidden");
    const step = _tut.step || 1;
    const total = _tut.total_steps || 10;
    const isLead = _tut.is_lead !== false;
    const canControl = _tut.can_control !== undefined ? !!_tut.can_control : isLead;

    if (el.badge) {
      el.badge.textContent = isLead
        ? ("TUTORIAL · " + step + "/" + total)
        : ("WATCHING · " + step + "/" + total);
    }
    if (el.skipBtn) el.skipBtn.classList.toggle("hidden", !canControl);
    _syncMuteBtn();
    _updateProgressRail(step, total);

    // Spectator mode OR active choreography (CHOREO.setup / shot animation): calm header only (Fix T-05)
    if (!isLead || _isBusy()) {
      _hideGuideVisuals(el);
      return;
    }

    const kind = _resolveLiveTargetKind();

    // Step 1: Calm Passive Orientation Card with explicit #tut-next-btn (zero fake canvas clicks)
    if (kind === "__ORIENT_CARD__") {
      if (el.svg) {
        el.svg.classList.remove("hidden");
        el.svg.setAttribute("viewBox", "0 0 " + (window.innerWidth || 390) + " " + (window.innerHeight || 844));
        if (el.hole) { el.hole.setAttribute("width", "0"); el.hole.setAttribute("height", "0"); }
      }
      if (el.ring) el.ring.classList.add("hidden");
      if (el.chevron) el.chevron.classList.add("hidden");
      if (el.cue) el.cue.classList.add("hidden");
      if (el.completeCard) el.completeCard.classList.add("hidden");
      if (el.orientCard) {
        el.orientCard.classList.remove("hidden");
        _positionModalCard(el.orientCard, el.nextBtn);
      }
      _activeRect = null;
      _extraAllowedRects = [];
      return;
    }

    if (el.orientCard) el.orientCard.classList.add("hidden");

    // Step 10: Celebratory Completion Card -> ENTER REAL WAGER
    if (kind === "__COMPLETE__") {
      if (_scene && _scene._thread) _scene.closeThread();
      if (el.svg) {
        el.svg.classList.remove("hidden");
        el.svg.setAttribute("viewBox", "0 0 " + (window.innerWidth || 390) + " " + (window.innerHeight || 844));
        if (el.hole) { el.hole.setAttribute("width", "0"); el.hole.setAttribute("height", "0"); }
      }
      if (el.ring) el.ring.classList.add("hidden");
      if (el.chevron) el.chevron.classList.add("hidden");
      if (el.cue) el.cue.classList.add("hidden");
      if (el.completeCard) {
        el.completeCard.classList.remove("hidden");
        if (el.enterReal) {
          el.enterReal.disabled = !canControl;
          el.enterReal.textContent = canControl ? "ENTER REAL WAGER" : "WAITING FOR HOST";
        }
        _positionModalCard(el.completeCard, el.enterReal);
      }
      _activeRect = null;
      _extraAllowedRects = [];
      return;
    }

    if (el.completeCard) el.completeCard.classList.add("hidden");

    // Leave Match confirmation open: pause scrim/gating so player can confirm or stay
    if (kind === "__LEAVE_OPEN__") {
      _hideGuideVisuals(el);
      return;
    }

    // Step 9 VISION report already closed without auto-ACK: show dedicated CONTINUE button (never #tut-orient-card!)
    if (kind === "__REPORT_CONTINUE__") {
      if (el.svg) el.svg.classList.add("hidden");
      if (el.ring) el.ring.classList.add("hidden");
      if (el.chevron) el.chevron.classList.add("hidden");
      if (el.cue) {
        el.cue.classList.remove("hidden");
        el.cue.style.pointerEvents = "auto";
        el.cue.style.top = "64px";
        el.cue.textContent = "VISION complete — ";
        const btn = _ensureContinueBtn(el.cue);
        if (btn) el.cue.appendChild(btn);
      }
      _activeRect = null;
      _extraAllowedRects = [];
      return;
    }

    const rect = _computeRectAndExtras(kind);
    _activeRect = rect ? Object.assign({}, rect, { kind }) : null;

    const vw = window.innerWidth || 390;
    const vh = window.innerHeight || 844;
    if (el.svg) {
      el.svg.classList.remove("hidden");
      el.svg.setAttribute("viewBox", "0 0 " + vw + " " + vh);
    }

    const thOpen = !!(_scene && _scene._thread && !_scene._thread._picking);
    const cueText = (_tut.step === 9 && _tut.awaiting_report_close)
      ? "VISION reveals Relics + Rites. Tap ✕ CLOSE when ready."
      : (_tut.step === 6 && kind === "offer_give_relics")
        ? "Tap a Relic to offer your Ally, then CONTINUE."
        : (_tut.cue || _tut.hint || "");

    if (rect && rect.w > 4 && rect.h > 4) {
      const pad = 4;
      const hx = Math.max(2, rect.x - pad);
      const hy = Math.max(58, rect.y - pad);
      const hw = Math.min(vw - hx - 2, rect.w + pad * 2);
      const hh = Math.min(vh - hy - 2, rect.h + pad * 2);

      // Sharp 1-bit Art Deco cutout (0px corner radius)
      if (el.hole) {
        el.hole.setAttribute("x", String(Math.round(hx)));
        el.hole.setAttribute("y", String(Math.round(hy)));
        el.hole.setAttribute("width", String(Math.round(hw)));
        el.hole.setAttribute("height", String(Math.round(hh)));
        el.hole.setAttribute("rx", "0");
        el.hole.setAttribute("ry", "0");
      }

      if (el.ring) {
        el.ring.classList.remove("hidden");
        el.ring.style.left = Math.round(hx - 2) + "px";
        el.ring.style.top = Math.round(hy - 2) + "px";
        el.ring.style.width = Math.round(hw + 4) + "px";
        el.ring.style.height = Math.round(hh + 4) + "px";
        el.ring.style.borderRadius = "0px";
      }

      const targetCenterY = hy + hh / 2;
      const placeAbove = targetCenterY > vh * 0.54;
      if (el.chevron) {
        el.chevron.classList.remove("hidden");
        el.chevron.classList.toggle("up", !placeAbove);
        el.chevron.style.left = Math.round(hx + hw / 2 - 12) + "px";
        el.chevron.style.top = Math.round(placeAbove ? Math.max(62, hy - 22) : Math.min(vh - 24, hy + hh + 8)) + "px";
      }

      // Deterministic anti-collision #tut-cue placement (Fix T-08)
      if (el.cue) {
        el.cue.classList.remove("hidden");
        el.cue.style.pointerEvents = "none";
        el.cue.textContent = cueText;
        let cueTop;
        if (thOpen) {
          cueTop = 62; // Always pinned cleanly beneath #tut-header, never over sheet rows
        } else if (hy >= vh * 0.54) {
          cueTop = Math.max(64, Math.min(hy, vh - 148) - 66);
        } else {
          cueTop = Math.min(vh - 156, Math.max(hy + hh + 24, Math.round(vh * 0.66)));
        }
        el.cue.style.top = Math.round(cueTop) + "px";
      }
    } else {
      if (el.hole) {
        el.hole.setAttribute("width", "0");
        el.hole.setAttribute("height", "0");
      }
      if (el.ring) el.ring.classList.add("hidden");
      if (el.chevron) el.chevron.classList.add("hidden");
      if (el.cue) {
        el.cue.classList.remove("hidden");
        el.cue.style.pointerEvents = "none";
        el.cue.textContent = cueText;
        el.cue.style.top = "64px";
      }
    }
  }

  function _inRect(rect, clientX, clientY) {
    if (!rect) return false;
    const forgive = 10;
    return clientX >= rect.x - forgive
      && clientX <= rect.x + rect.w + forgive
      && clientY >= rect.y - forgive
      && clientY <= rect.y + rect.h + forgive;
  }

  function _isAllowedPointer(clientX, clientY) {
    if (_inRect(_activeRect, clientX, clientY)) return true;
    for (let i = 0; i < _extraAllowedRects.length; i++) {
      if (_inRect(_extraAllowedRects[i], clientX, clientY)) return true;
    }
    return false;
  }

  function _onCapturePointer(e) {
    if (!_tut || !_tut.active || _tut.is_lead === false) return;

    const targetEl = e.target;
    if (targetEl && targetEl.closest && targetEl.closest(
      "#tut-skip, #tut-exit, #tut-mute, #tut-codex, #tut-next-btn, #tut-continue-btn, #tut-enter-real, #rulesmodal, #rulesclose, #chatclose"
    )) {
      return;
    }

    // While choreography is draining, let CHOREO.skip() work normally
    if (_isBusy()) return;

    // Step 1 orientation card or Step 10 completion card own the screen
    if (_tut.advance_mode === "coach_next" || _tut.advance_mode === "handoff" || _tut.step >= (_tut.total_steps || 10)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }

    // Allow Leave Match confirmation sheet if open
    if (_scene && _scene._thread && _scene._thread.active && _scene._thread.active.key === "LEAVE") {
      return;
    }

    const pt = (e.touches && e.touches[0]) || e;
    const cx = pt.clientX;
    const cy = pt.clientY;

    if (_isAllowedPointer(cx, cy)) {
      // If Step 9 VISION report is open and player taps real ✕ CLOSE, ensure tutorial_ack fires
      // cleanly after the real sheet closes (zero fake clicks — real ✕ CLOSE control).
      if (
        e.type === "pointerdown"
        && _tut.step === 9
        && (_tut.awaiting_report_close || _tut.advance_mode === "report_close")
        && _activeRect
        && _activeRect.kind === "thread_abort"
        && _inRect(_activeRect, cx, cy)
      ) {
        // P2-01: main.js dragnetSheet onAbort already sends tutorial_ack synchronously on ✕ CLOSE.
        // Record (step, id) in _reportAckSent so >120ms RTT never emits a duplicate tutorial_ack.
        const expectedStep = _tut.step;
        const expectedId = _tut.step_id;
        const ackKey = expectedStep + ":" + (expectedId || "");
        _reportAckSent = ackKey;
      }
      return; // Allow real click straight through to Phaser / DOM!
    }

    // Strict click-gating: block off-target clicks and nudge the active real target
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
    if (el.nextBtn) {
      el.nextBtn.addEventListener("click", () => {
        if (global.AUDIO && global.AUDIO.click) global.AUDIO.click();
        if (_tut && _callbacks.onAck) _callbacks.onAck(_tut.step_id, _tut.step);
      });
    }
    if (el.skipBtn) {
      el.skipBtn.addEventListener("click", () => {
        if (global.AUDIO && global.AUDIO.click) global.AUDIO.click();
        if (_callbacks.onSkip) _callbacks.onSkip();
      });
    }
    if (el.exitBtn) {
      el.exitBtn.addEventListener("click", () => {
        if (global.AUDIO && global.AUDIO.click) global.AUDIO.click();
        if (_callbacks.onExit) _callbacks.onExit();
      });
    }
    if (el.enterReal) {
      el.enterReal.addEventListener("click", () => {
        if (el.enterReal.disabled) return;
        if (global.AUDIO && global.AUDIO.tutorialReward) global.AUDIO.tutorialReward(true);
        if (_callbacks.onComplete) _callbacks.onComplete();
      });
    }
    if (el.muteBtn) {
      el.muteBtn.addEventListener("click", () => {
        if (global.AUDIO && global.AUDIO.toggleMute) global.AUDIO.toggleMute();
        _syncMuteBtn();
        if (_scene && _scene._paintMuteBtn) _scene._paintMuteBtn();
      });
    }
    if (el.codexBtn) {
      el.codexBtn.addEventListener("click", () => {
        if (global.AUDIO && global.AUDIO.click) global.AUDIO.click();
        const modal = $("rulesmodal");
        if (modal) modal.classList.add("on");
      });
    }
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

  function setBusy(on) {
    _busy = !!on;
    if (_tut && _tut.active) _paintOverlay();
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
      _reportAckSent = null;
      if (_rafId) { cancelAnimationFrame(_rafId); _rafId = null; }
      _paintOverlay();
      return;
    }

    if (_tut.step !== prevStep) {
      if (prevStep > 0) _stepsCompleted.add(prevStep);
      _lastStepSeen = _tut.step;
      _reportAckSent = null;
      if (_tut.last_reward) {
        _showReward(_tut.last_reward, _tut.step >= (_tut.total_steps || 10));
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
      advance_mode: _tut ? _tut.advance_mode : null,
      rect: _activeRect,
      extra_allowed_count: _extraAllowedRects.length,
      busy: _isBusy(),
      blocked_clicks: _blockedCount,
      steps_completed: Array.from(_stepsCompleted),
    };
  }

  const TUTORIAL_COACH = { init, update, setBusy, getDebugState };
  global.TUTORIAL_COACH = TUTORIAL_COACH;
  if (typeof module !== "undefined" && module.exports) module.exports = TUTORIAL_COACH;
})(typeof window !== "undefined" ? window : globalThis);
