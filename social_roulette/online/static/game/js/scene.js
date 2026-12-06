/* ONE LAST MERCY — Unified Canvas2D BoardController (Phase 3 / W4-03).
 * Composes OLMBoardArt + OLMEyeVFX + OLMMicroFX + OLMLayout + DecoArt on ONE
 * integer-snapped <canvas> inside #olm-live-canvas-slot.
 *
 * Hard Invariants:
 *  - Classic UMD/IIFE (window.SCENE + module.exports), zero build step.
 *  - ZERO audio calls, strictly solid/dotted 1-bit rules, ZERO blur shadows, ZERO gradients.
 *  - ZERO warm/gold colors (strictly #000000, #FFFFFF, #444444, #666666, #888888, #C8102E danger-only).
 *  - ZERO persistent chamber hints; ZERO Rite Eye VFX (VISION/INQUEST/SEIZE strictly silent).
 */
(function (root) {
  "use strict";

  var PAL = Object.freeze({
    ABYSS: "#000000",
    STARK: "#FFFFFF",
    ASH_DARK: "#444444",
    ASH_MID: "#666666",
    ASH_LIGHT: "#888888",
    ARTERIAL: "#C8102E"
  });

  // Strict allowlist of permitted public/relic Eye rituals (Rites explicitly excluded)
  var PERMITTED_RITUALS = Object.freeze({
    CHALICE: "CHALICE",
    PASSPORT: "CHALICE",
    VENOM: "VENOM",
    POISON: "VENOM",
    TOLL: "TOLL",
    SHAKEDOWN: "TOLL",
    PURGE: "PURGE",
    MAGNET: "PURGE",
    OMEN: "OMEN",
    GEIGER: "OMEN",
    OATH: "OATH",
    TERMS: "OATH",
    CHAMBER_LOAD: "CHAMBER_LOAD",
    ANNOUNCE: "CHAMBER_LOAD",
    RELOAD: "CHAMBER_LOAD",
    AIMING: "AIMING",
    SHOT_BLANK: "SHOT_BLANK",
    SHOT_LIVE: "SHOT_LIVE",
    SOUL_CLAIMED: "SOUL_CLAIMED",
    ELIMINATION: "SOUL_CLAIMED",
    TRADE_EXCHANGE: "TRADE_EXCHANGE",
    TRADE: "TRADE_EXCHANGE",
    GIFT: "TRADE_EXCHANGE",
    CONVERT: "CONVERT",
    FLIP: "CONVERT",
    WINNER_JUDGMENT: "WINNER_JUDGMENT",
    WINNER: "WINNER_JUDGMENT"
  });

  function toInt(v) {
    return Math.round(Number(v) || 0) | 0;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function shiftRect(r, dx, dy) {
    if (!r) return r;
    var out = Object.assign({}, r);
    if (typeof out.x === "number") out.x = toInt(out.x + dx);
    if (typeof out.y === "number") out.y = toInt(out.y + dy);
    if (typeof out.x0 === "number") out.x0 = toInt(out.x0 + dx);
    if (typeof out.y0 === "number") out.y0 = toInt(out.y0 + dy);
    if (typeof out.x1 === "number") out.x1 = toInt(out.x1 + dx);
    if (typeof out.y1 === "number") out.y1 = toInt(out.y1 + dy);
    return out;
  }

  function rotateOrderForLocal(order, youId) {
    if (!Array.isArray(order) || !order.length) return [];
    var idx = -1;
    if (youId != null) {
      for (var i = 0; i < order.length; i++) {
        if (order[i] === youId || String(order[i]) === String(youId)) {
          idx = i;
          break;
        }
      }
    }
    if (idx <= 0) return order.slice();
    return order.slice(idx).concat(order.slice(0, idx));
  }

  function getGlobalModules(opts) {
    var o = opts || {};
    var g = root || (typeof window !== "undefined" ? window : globalThis);
    return {
      BoardArt: o.BoardArt || (g && g.OLMBoardArt) || null,
      EyeVFX: o.EyeVFX || (g && g.OLMEyeVFX) || null,
      MicroFX: o.MicroFX || (g && g.OLMMicroFX) || null,
      DecoArt: o.DecoArt || (g && g.DecoArt) || null,
      Layout: o.Layout || (g && g.OLMLayout) || null,
      Theme: o.Theme || (g && g.THEME) || null
    };
  }

  function isReducedMotion() {
    try {
      return typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (_) {
      return false;
    }
  }

  /**
   * Build unified stage-local geometry from OLMLayout (sole coordinate authority)
   * aligned 1:1 with OLMBoardArt and OLMEyeVFX (0px drift, Seat 0 = South).
   */
  function buildUnifiedBoardGeom(BoardArt, stageW, stageH, sanctumGeom, seatOrder, seatCountFallback) {
    var W = Math.max(240, toInt(stageW || (sanctumGeom && sanctumGeom.stage && sanctumGeom.stage.w) || 390));
    var H = Math.max(240, toInt(stageH || (sanctumGeom && sanctumGeom.stage && sanctumGeom.stage.h) || 560));
    var n = (Array.isArray(seatOrder) && seatOrder.length >= 2)
      ? seatOrder.length
      : Math.max(2, Math.min(12, toInt(seatCountFallback || (sanctumGeom && sanctumGeom.seatCount) || 5)));

    var isDesktop = sanctumGeom && sanctumGeom.viewport
      ? (sanctumGeom.viewport.mode !== "mobile")
      : (W >= 740);
    var stageX = (sanctumGeom && sanctumGeom.stage && typeof sanctumGeom.stage.x === "number")
      ? sanctumGeom.stage.x : 0;
    var stageY = (sanctumGeom && sanctumGeom.stage && typeof sanctumGeom.stage.y === "number")
      ? sanctumGeom.stage.y : 0;

    var cx = (sanctumGeom && sanctumGeom.eye && typeof sanctumGeom.eye.cx === "number")
      ? toInt(sanctumGeom.eye.cx - stageX)
      : toInt(W / 2);
    var cy = (sanctumGeom && sanctumGeom.eye && typeof sanctumGeom.eye.cy === "number")
      ? toInt(sanctumGeom.eye.cy - stageY)
      : toInt(H * 0.46);

    var ringRx = (sanctumGeom && sanctumGeom.ring && sanctumGeom.ring.rx)
      ? toInt(sanctumGeom.ring.rx)
      : toInt(W * 0.34);
    var ringRy = (sanctumGeom && sanctumGeom.ring && sanctumGeom.ring.ry)
      ? toInt(sanctumGeom.ring.ry)
      : toInt(H * 0.34);

    var eyeRx = (sanctumGeom && sanctumGeom.eye && sanctumGeom.eye.w)
      ? Math.ceil(sanctumGeom.eye.w / 2)
      : (isDesktop ? 104 : 74);
    var eyeRy = (sanctumGeom && sanctumGeom.eye && sanctumGeom.eye.h)
      ? Math.ceil(sanctumGeom.eye.h / 2)
      : (isDesktop ? 68 : 48);

    var portraitScale = (sanctumGeom && sanctumGeom.seatSpec && sanctumGeom.seatSpec.portraitScale)
      ? clamp(toInt(sanctumGeom.seatSpec.portraitScale), 1, 3)
      : (isDesktop && n <= 8 ? 2 : (n <= 6 ? 2 : 1));
    var pipMode = (sanctumGeom && sanctumGeom.seatSpec && sanctumGeom.seatSpec.pipPlacement === "right")
      ? "vertical_right"
      : (isDesktop ? "vertical_right" : "bottom_rail");

    if (!BoardArt || typeof BoardArt.computeTableGeometry !== "function") {
      return {
        width: W, height: H, cx: cx, cy: cy, ringRx: ringRx, ringRy: ringRy,
        eyeRx: eyeRx, eyeRy: eyeRy, seats: []
      };
    }

    // Probe table geometry first to obtain exact proscenium frame & full seat extents
    var probe = BoardArt.computeTableGeometry(W, H, n, {
      mode: isDesktop ? "desktop" : "mobile",
      topSafeY: 8,
      bottomSafeY: H - 8,
      cx: cx,
      cy: cy,
      ringRx: ringRx,
      ringRy: ringRy,
      eyeRx: eyeRx,
      eyeRy: eyeRy,
      scale: portraitScale,
      pipMode: pipMode,
      order: Array.isArray(seatOrder) && seatOrder.length === n ? seatOrder : undefined
    });

    // Compute strict proscenium safe interior (clears inner rail + cardinal diamond notches)
    var fr = probe.frame || { x: 6, y: 6, w: W - 12, h: H - 12 };
    var innerOff = probe.innerOff != null ? probe.innerOff : (isDesktop ? 5 : 3);
    var safeMargin = isDesktop ? 8 : 6;
    var inL = toInt(fr.x + innerOff + safeMargin);
    var inR = toInt(fr.x + fr.w - innerOff - safeMargin);
    var inT = toInt(fr.y + innerOff + safeMargin);
    var inB = toInt(fr.y + fr.h - innerOff - safeMargin);

    // Measure worst-case asymmetric seat footprint (frame + active brackets + diadem + nameplate + pips)
    var leftExt = 28, rightExt = 28, topExt = 36, botExt = 48;
    if (probe.seats && probe.seats.length > 0) {
      var s0 = probe.seats[0];
      var ab0 = s0.activeBracketRect || s0.frameRect;
      var fr0 = s0.frameRect;
      var np0 = s0.nameplateRect || fr0;
      var pb0 = s0.pipBox || fr0;
      var cr0 = s0.crownRect || fr0;
      var pbX0 = pb0.x0 != null ? pb0.x0 : pb0.x;
      var pbY0 = pb0.y0 != null ? pb0.y0 : pb0.y;
      var pbX1 = pb0.x1 != null ? pb0.x1 : (pb0.x + pb0.w);
      var pbY1 = pb0.y1 != null ? pb0.y1 : (pb0.y + pb0.h);
      leftExt = Math.max(24, toInt(s0.cx - Math.min(ab0.x, fr0.x, np0.x, pbX0)));
      rightExt = Math.max(24, toInt(Math.max(ab0.x + ab0.w, fr0.x + fr0.w, np0.x + np0.w, pbX1) - s0.cx));
      topExt = Math.max(24, toInt(s0.cy - Math.min(ab0.y, fr0.y, cr0.y, pbY0)));
      botExt = Math.max(32, toInt(Math.max(ab0.y + ab0.h, fr0.y + fr0.h, np0.y + np0.h, pbY1) - s0.cy));
    }

    // Safe center bounds: shifts cy upward so bottom nameplate + bottom-rail pips never clip
    var minCx = inL + leftExt;
    var maxCx = inR - rightExt;
    var minCy = inT + topExt;
    var maxCy = inB - botExt;
    if (minCx > maxCx) { minCx = maxCx = toInt(W / 2); }
    if (minCy > maxCy) { minCy = maxCy = toInt(H / 2); }

    var safeCx = toInt((minCx + maxCx) / 2);
    var safeCy = toInt((minCy + maxCy) / 2);
    var maxRingRx = Math.max(24, Math.floor((maxCx - minCx) / 2));
    var maxRingRy = Math.max(24, Math.floor((maxCy - minCy) / 2));

    var clampedRx = Math.min(ringRx, maxRingRx);
    var clampedRy = Math.min(ringRy, maxRingRy);

    // Rebuild final table geometry centered on (safeCx, safeCy) with clamped proscenium-safe radii
    var geom = BoardArt.computeTableGeometry(W, H, n, {
      mode: isDesktop ? "desktop" : "mobile",
      topSafeY: inT,
      bottomSafeY: inB,
      cx: safeCx,
      cy: safeCy,
      ringRx: clampedRx,
      ringRy: clampedRy,
      eyeRx: eyeRx,
      eyeRy: eyeRy,
      scale: portraitScale,
      pipMode: pipMode,
      order: Array.isArray(seatOrder) && seatOrder.length === n ? seatOrder : undefined
    });

    // Affinely map OLMLayout superellipse seats (Slot 0 = South) into proscenium-safe ring
    var layoutSeats = (sanctumGeom && Array.isArray(sanctumGeom.seats) && sanctumGeom.seats.length === n)
      ? sanctumGeom.seats
      : null;
    var origCx = (sanctumGeom && sanctumGeom.ring && typeof sanctumGeom.ring.cx === "number")
      ? toInt(sanctumGeom.ring.cx - stageX) : cx;
    var origCy = (sanctumGeom && sanctumGeom.ring && typeof sanctumGeom.ring.cy === "number")
      ? toInt(sanctumGeom.ring.cy - stageY) : cy;
    var origRx = Math.max(1, ringRx);
    var origRy = Math.max(1, ringRy);
    var sxFactor = clampedRx / origRx;
    var syFactor = clampedRy / origRy;

    for (var i = 0; i < geom.seats.length; i++) {
      var gs = geom.seats[i];
      var targetSx, targetSy;
      if (layoutSeats) {
        var lx = layoutSeats[i].cx - stageX;
        var ly = layoutSeats[i].cy - stageY;
        targetSx = toInt(safeCx + (lx - origCx) * sxFactor);
        targetSy = toInt(safeCy + (ly - origCy) * syFactor);
      } else {
        // Fallback: Seat 0 at South (+PI/2), clockwise
        var ang = Math.PI / 2 + i * ((Math.PI * 2) / n);
        targetSx = toInt(safeCx + clampedRx * Math.cos(ang));
        targetSy = toInt(safeCy + clampedRy * Math.sin(ang));
      }

      // Hard clamp every seat center inside the proscenium-safe center box
      targetSx = clamp(targetSx, minCx, maxCx);
      targetSy = clamp(targetSy, minCy, maxCy);

      var dx = targetSx - gs.cx;
      var dy = targetSy - gs.cy;
      if (dx !== 0 || dy !== 0) {
        gs.cx = targetSx;
        gs.cy = targetSy;
        if (typeof gs.x === "number") gs.x = toInt(gs.x + dx);
        if (typeof gs.y === "number") gs.y = toInt(gs.y + dy);
        gs.angleRad = Math.atan2(targetSy - safeCy, targetSx - safeCx);
        gs.frameRect = shiftRect(gs.frameRect, dx, dy);
        gs.wellRect = shiftRect(gs.wellRect, dx, dy);
        gs.portraitRect = shiftRect(gs.portraitRect, dx, dy);
        gs.nameplateRect = shiftRect(gs.nameplateRect, dx, dy);
        gs.activeBracketRect = shiftRect(gs.activeBracketRect, dx, dy);
        gs.crownRect = shiftRect(gs.crownRect, dx, dy);
        gs.pipBox = shiftRect(gs.pipBox, dx, dy);
        gs.badgeBox = shiftRect(gs.badgeBox, dx, dy);
        gs.outerBbox = shiftRect(gs.outerBbox, dx, dy);
      }
      if (Array.isArray(seatOrder) && seatOrder.length === n) {
        gs.id = seatOrder[i];
      }
    }

    return geom;
  }

  /**
   * Create a Canvas2D BoardController mounted inside mountEl (#olm-live-canvas-slot).
   */
  function create(mountEl, opts) {
    if (!mountEl) {
      throw new TypeError("[SCENE] create(mountEl, opts) requires a valid mount element");
    }
    opts = opts || {};
    var mods = getGlobalModules(opts);
    var BoardArt = mods.BoardArt;
    var EyeVFX = mods.EyeVFX;
    var MicroFX = mods.MicroFX;
    var DecoArt = mods.DecoArt;
    var Theme = mods.Theme;

    var doc = mountEl.ownerDocument || (typeof document !== "undefined" ? document : null);
    var canvas = doc ? doc.createElement("canvas") : null;
    if (!canvas) {
      throw new Error("[SCENE] Document unavailable to create board canvas");
    }

    canvas.id = opts.canvasId || "olm-board-canvas";
    canvas.className = "olm-pixel olm-board-canvas";
    canvas.style.display = "block";
    canvas.style.imageRendering = "pixelated";
    canvas.style.touchAction = "manipulation";
    canvas.style.userSelect = "none";

    // Clear mount slot and append single unified canvas
    while (mountEl.firstChild) mountEl.removeChild(mountEl.firstChild);
    mountEl.appendChild(canvas);

    var ctx = canvas.getContext("2d");
    if (ctx) ctx.imageSmoothingEnabled = false;

    // Proxy context for OLMEyeVFX: suppresses drawCathedralStage full-canvas ABYSS wipe
    // so OLMBoardArt Layer 0 (Sanctum Table) survives intact on the shared canvas.
    var eyeCtxProxy = {
      get canvas() { return canvas; },
      get fillStyle() { return ctx ? ctx.fillStyle : PAL.ABYSS; },
      set fillStyle(v) { if (ctx) ctx.fillStyle = v; },
      get imageSmoothingEnabled() { return false; },
      set imageSmoothingEnabled(_) { if (ctx) ctx.imageSmoothingEnabled = false; },
      fillRect: function (x, y, w, h) {
        if (!ctx) return;
        if (x === 0 && y === 0 && w === canvas.width && h === canvas.height &&
            String(ctx.fillStyle || "").toLowerCase() === "#000000") {
          return;
        }
        ctx.fillRect(x, y, w, h);
      },
      drawImage: function () { return ctx && ctx.drawImage.apply(ctx, arguments); },
      putImageData: function () { return ctx && ctx.putImageData.apply(ctx, arguments); },
      createImageData: function () { return ctx && ctx.createImageData.apply(ctx, arguments); },
      clearRect: function () { /* no-op to protect Layer 0 */ }
    };

    var destroyed = false;
    var width = Math.max(240, toInt(opts.width || mountEl.clientWidth || 390));
    var height = Math.max(240, toInt(opts.height || mountEl.clientHeight || 560));
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";

    var sanctumGeom = opts.sanctumGeom || null;
    var unifiedGeom = null;
    var curView = null;
    var curRoster = null;
    var curPortraits = null;
    var portraitImage = null;
    var lastBoardResult = null;
    var activeCallouts = Object.create(null); // seatId -> { text, kind, expiresAt }
    var activePick = null; // { mode, legalSet, allowAimGaze, hoverId, label, resolve }
    var holdState = null;  // { holdObj, coldVote, onReadyToggle, secs, readyRect }
    var tutorialMode = false;
    var rafId = null;
    var lastFrameTs = 0;

    // Initialize MicroFX engine
    var microFx = (MicroFX && typeof MicroFX.createEngine === "function")
      ? MicroFX.createEngine({ reducedMotion: isReducedMotion() })
      : null;

    // Initialize EyeVFX rig (showStage: false; proxy suppresses full-canvas clear)
    var eyeRig = (EyeVFX && typeof EyeVFX.createEyeRig === "function")
      ? EyeVFX.createEyeRig(eyeCtxProxy, {
          showStage: false,
          showSeats: false,
          renderSeats: false,
          externalSeats: true,
          preset: width < 520 ? "compact_12p" : "sanctum_5p",
          pixelScale: 1,
          mode: width < 600 ? "mobile" : "desktop",
          eyeCenterX: toInt(width / 2),
          eyeCenterY: toInt(height * 0.46)
        })
      : null;

    // Resolve DecoArt portrait atlas asynchronously and repaint immediately when ready
    function syncPortraitAtlas() {
      if (!DecoArt || !DecoArt.Assets) return;
      if (typeof DecoArt.Assets.getCachedImages === "function") {
        var cached = DecoArt.Assets.getCachedImages();
        if (cached && cached.portraits) {
          portraitImage = cached.portraits;
        }
      }
      if (!portraitImage && typeof DecoArt.ready === "function") {
        DecoArt.ready().then(function (res) {
          if (destroyed) return;
          if (res && (res.facesClean || res.portraits)) {
            portraitImage = res.facesClean || res.portraits;
            renderFrameSync();
          }
        }).catch(function () {});
      }
    }
    syncPortraitAtlas();

    function getRotatedOrder() {
      if (curView && Array.isArray(curView.order) && curView.order.length) {
        return rotateOrderForLocal(curView.order, curView.you);
      }
      if (curView && Array.isArray(curView.players) && curView.players.length) {
        return rotateOrderForLocal(curView.players.map(function (p) { return p.id; }), curView.you);
      }
      return [];
    }

    function rebuildGeometry() {
      var order = getRotatedOrder();
      var count = order.length || (sanctumGeom && sanctumGeom.seatCount) || 5;
      unifiedGeom = buildUnifiedBoardGeom(BoardArt, width, height, sanctumGeom, order, count);
      syncEyeContext();
    }

    function syncEyeContext() {
      if (!eyeRig || !unifiedGeom) return;
      var presetName = (sanctumGeom && sanctumGeom.eye && sanctumGeom.eye.preset)
        ? sanctumGeom.eye.preset
        : (width < 520 ? "compact_12p" : "sanctum_5p");
      var eyeScale = (sanctumGeom && sanctumGeom.eye && sanctumGeom.eye.scale)
        ? Math.max(1, toInt(sanctumGeom.eye.scale))
        : 1;

      var playersById = Object.create(null);
      if (curView && Array.isArray(curView.players)) {
        for (var p = 0; p < curView.players.length; p++) {
          playersById[String(curView.players[p].id)] = curView.players[p];
        }
      }

      var eyeSeats = [];
      for (var i = 0; i < unifiedGeom.seats.length; i++) {
        var gs = unifiedGeom.seats[i];
        var pl = playersById[String(gs.id)] || {};
        eyeSeats.push({
          id: gs.id,
          index: i,
          x: gs.cx,
          y: gs.cy,
          cx: gs.cx,
          cy: gs.cy,
          cardW: gs.frameRect ? gs.frameRect.w : 48,
          cardH: gs.frameRect ? gs.frameRect.h : 48,
          alive: pl.alive !== false,
          team: pl.team || null
        });
      }

      // Gaze target: local aim gaze ONLY when activePick.allowAimGaze === true (shoot mode);
      // otherwise strictly public current-turn seat (never leaks Rites or private targeting).
      var gazeTarget = (curView && curView.winner == null) ? curView.current : null;
      if (activePick && activePick.allowAimGaze && activePick.hoverId != null) {
        gazeTarget = activePick.hoverId;
      }

      eyeRig.setContext({
        width: width,
        height: height,
        preset: presetName,
        pixelScale: eyeScale,
        mode: width < 600 ? "mobile" : "desktop",
        eyeCenterX: unifiedGeom.cx,
        eyeCenterY: unifiedGeom.cy,
        viewerSeat: (curView && Number.isInteger(curView.you)) ? curView.you : null,
        activeSeat: gazeTarget,
        targetSeat: gazeTarget,
        currentSeat: (curView && curView.winner == null) ? curView.current : null,
        phase: (curView && curView.phase) || "talk",
        seats: eyeSeats,
        seatPositions: eyeSeats,
        venomArmed: Boolean(curView && curView.poison_armed)
      });
    }

    function buildBoardState() {
      var now = Date.now();
      var players = (curView && Array.isArray(curView.players)) ? curView.players : [];
      var order = getRotatedOrder();
      var seats = [];

      for (var i = 0; i < players.length; i++) {
        var pl = players[i];
        var sid = pl.id;
        var initials = pl.initials || (curRoster && curRoster[sid]) ||
          (Theme && Theme.seatName ? Theme.seatName(sid, curRoster) : ("S" + sid));
        var portraitIdx = (curPortraits && curPortraits[sid] != null)
          ? curPortraits[sid]
          : (pl.portrait != null ? pl.portrait : (sid % 12));

        var callout = activeCallouts[String(sid)] || null;
        if (callout && callout.expiresAt <= now) {
          delete activeCallouts[String(sid)];
          callout = null;
        }

        var isPickLegal = Boolean(activePick && activePick.legalSet[String(sid)]);
        var isPickHover = Boolean(activePick && activePick.hoverId != null && String(activePick.hoverId) === String(sid));
        // Strictly NEVER set seizeTarget; lethal target highlight only for shoot mode
        var isShootHighlight = Boolean(isPickLegal && activePick.mode === "shoot");

        seats.push({
          id: sid,
          initials: initials,
          portraitIndex: portraitIdx,
          team: pl.team,
          grace: pl.cover != null ? pl.cover : (pl.grace != null ? pl.grace : 3),
          maxGrace: (Theme && Theme.MAX_COVER) || 5,
          alive: pl.alive !== false,
          claimed: pl.alive === false,
          shade: Boolean(pl.bot || pl.is_bot || pl.shade || pl.disconnected),
          isBot: Boolean(pl.bot || pl.is_bot),
          poison_by: pl.poison_by != null ? pl.poison_by : null,
          immune_from: Array.isArray(pl.immune_from) ? pl.immune_from : [],
          taxed: Boolean(pl.taxed || pl.shaken),
          selected: isPickHover || (isPickLegal && !isShootHighlight),
          lethalTarget: isShootHighlight && isPickHover,
          callout: callout ? { text: callout.text, kind: callout.kind } : null
        });
      }

      return {
        width: width,
        height: height,
        order: order,
        seats: seats,
        players: seats,
        current: curView ? curView.current : null,
        activeSeatId: curView ? curView.current : null,
        you: curView ? curView.you : null,
        phase: (curView && curView.phase) || "talk",
        teams_active: curView ? curView.teams_active : true,
        winner: curView ? curView.winner : null,
        poison_armed: Boolean(curView && curView.poison_armed)
      };
    }

    function drawPickOverlays(c) {
      if (!activePick || !unifiedGeom) return;
      var isLethal = (activePick.mode === "shoot" || activePick.mode === "seize");
      var strokeCol = isLethal ? PAL.ARTERIAL : PAL.STARK;

      // Draw crisp 1-bit stepped targeting brackets on legal seats
      for (var i = 0; i < unifiedGeom.seats.length; i++) {
        var gs = unifiedGeom.seats[i];
        if (!activePick.legalSet[String(gs.id)]) continue;
        var fr = gs.frameRect;
        if (!fr) continue;
        var hovered = activePick.hoverId != null && String(activePick.hoverId) === String(gs.id);
        var pad = hovered ? 6 : 4;
        var x0 = toInt(fr.x - pad);
        var y0 = toInt(fr.y - pad);
        var x1 = toInt(fr.x + fr.w + pad);
        var y1 = toInt(fr.y + fr.h + pad);
        var arm = 8;
        var thick = hovered ? 2 : 1;

        c.fillStyle = strokeCol;
        // Top-left
        c.fillRect(x0, y0, arm, thick);
        c.fillRect(x0, y0, thick, arm);
        // Top-right
        c.fillRect(x1 - arm, y0, arm, thick);
        c.fillRect(x1 - thick, y0, thick, arm);
        // Bottom-left
        c.fillRect(x0, y1 - thick, arm, thick);
        c.fillRect(x0, y1 - arm, thick, arm);
        // Bottom-right
        c.fillRect(x1 - arm, y1 - thick, arm, thick);
        c.fillRect(x1 - thick, y1 - arm, thick, arm);
      }

      // Top instruction ribbon (1-bit Art Deco slab, zero blur, strictly solid)
      if (activePick.label) {
        var rw = Math.min(width - 24, 320);
        var rh = 26;
        var rx = toInt((width - rw) / 2);
        var ry = 10;
        c.fillStyle = PAL.ABYSS;
        c.fillRect(rx, ry, rw, rh);
        c.fillStyle = strokeCol;
        c.fillRect(rx, ry, rw, 2);
        c.fillRect(rx, ry + rh - 2, rw, 2);
        c.fillRect(rx, ry, 2, rh);
        c.fillRect(rx + rw - 2, ry, 2, rh);
        drawCrispText(c, String(activePick.label).toUpperCase(), toInt(width / 2), ry + 9, PAL.STARK, 1);
      }
    }

    function drawCrispText(c, text, cx, cy, color, scale) {
      var str = String(text || "").toUpperCase();
      var sc = Math.max(1, toInt(scale || 1));
      if (DecoArt && DecoArt.Menus && typeof DecoArt.Menus.drawPixelText === "function") {
        DecoArt.Menus.drawPixelText(c, str, toInt(cx), toInt(cy), color, sc, 1, true);
        return;
      }
      if (EyeVFX && typeof EyeVFX.drawBitmapText === "function") {
        EyeVFX.drawBitmapText(c, str, toInt(cx), toInt(cy), { color: color, scale: sc, align: "center" });
        return;
      }
      c.fillStyle = color;
      c.font = "700 " + (sc > 1 ? 13 : 11) + "px monospace";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(str, toInt(cx), toInt(cy + 3));
    }

    function drawHoldOverlay(c) {
      if (!holdState || !holdState.holdObj) return;
      var bw = Math.min(width - 32, 312);
      var bh = 112;
      var bx = toInt((width - bw) / 2);
      var by = toInt((height - bh) / 2);

      c.fillStyle = PAL.ABYSS;
      c.fillRect(bx, by, bw, bh);
      // Double stepped 1-bit frame (strictly solid, zero blur)
      c.fillStyle = PAL.STARK;
      c.fillRect(bx, by, bw, 2);
      c.fillRect(bx, by + bh - 2, bw, 2);
      c.fillRect(bx, by, 2, bh);
      c.fillRect(bx + bw - 2, by, 2, bh);
      c.fillStyle = PAL.ASH_MID;
      c.fillRect(bx + 4, by + 4, bw - 8, 1);
      c.fillRect(bx + 4, by + bh - 5, bw - 8, 1);
      c.fillRect(bx + 4, by + 4, 1, bh - 8);
      c.fillRect(bx + bw - 5, by + 4, 1, bh - 8);

      var secsTxt = holdState.secs != null ? (" - " + Math.max(0, Math.ceil(holdState.secs)) + "S") : "";
      drawCrispText(c, "TABLE PAUSED" + secsTxt, toInt(width / 2), by + 26, PAL.STARK, 1);

      var readyBtnW = 160;
      var readyBtnH = 34;
      var rbx = toInt((width - readyBtnW) / 2);
      var rby = by + bh - readyBtnH - 14;
      holdState.readyRect = { x: rbx, y: rby, w: readyBtnW, h: readyBtnH };

      var isReady = Boolean(holdState.coldVote);
      c.fillStyle = isReady ? PAL.ABYSS : PAL.STARK;
      c.fillRect(rbx, rby, readyBtnW, readyBtnH);
      c.fillStyle = PAL.STARK;
      c.fillRect(rbx, rby, readyBtnW, 2);
      c.fillRect(rbx, rby + readyBtnH - 2, readyBtnW, 2);
      c.fillRect(rbx, rby, 2, readyBtnH);
      c.fillRect(rbx + readyBtnW - 2, rby, 2, readyBtnH);
      drawCrispText(c, isReady ? "READY" : "READY TO RESUME", toInt(width / 2), toInt(rby + 13), isReady ? PAL.STARK : PAL.ABYSS, 1);
    }

    function renderFrameSync() {
      if (destroyed || !ctx) return;
      if (!unifiedGeom) rebuildGeometry();

      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;

      var cam = (microFx && typeof microFx.getCameraOffset === "function")
        ? microFx.getCameraOffset()
        : { dx: 0, dy: 0 };

      if (BoardArt && typeof BoardArt.renderBoard === "function") {
        var bState = buildBoardState();
        try {
          lastBoardResult = BoardArt.renderBoard(ctx, bState, {
            geom: unifiedGeom,
            cameraOffset: cam,
            decoArt: DecoArt,
            portraitImage: portraitImage,
            reducedMotion: isReducedMotion(),
            drawEye: function () {
              if (!eyeRig) return;
              try {
                eyeRig.render();
              } catch (_) {
                /* isolate VFX error so Layer 0/2 never blank */
              }
            }
          });
        } catch (_) {
          // Fallback: still draw Eye if BoardArt throws unexpectedly
          ctx.fillStyle = PAL.ABYSS;
          ctx.fillRect(0, 0, width, height);
          if (eyeRig) {
            try { eyeRig.render(); } catch (_e) {}
          }
        }
      } else {
        ctx.fillStyle = PAL.ABYSS;
        ctx.fillRect(0, 0, width, height);
        if (eyeRig) {
          try { eyeRig.render(); } catch (_) {}
        }
      }

      // Layer 6: MicroFX overlay under same integer camera offset
      if (microFx && typeof microFx.render === "function") {
        ctx.save();
        if (cam && (cam.dx || cam.dy)) ctx.translate(toInt(cam.dx), toInt(cam.dy));
        try {
          microFx.render(ctx);
        } catch (_) {}
        ctx.restore();
      }

      // Pick brackets & Hold overlay
      drawPickOverlays(ctx);
      drawHoldOverlay(ctx);
    }

    function stepFrame(ts) {
      if (destroyed) return;
      var dtMs = lastFrameTs ? clamp(ts - lastFrameTs, 0, 100) : 16;
      lastFrameTs = ts;
      if (eyeRig) {
        try { eyeRig.update(dtMs); } catch (_) {}
      }
      if (microFx) {
        try { microFx.update(dtMs); } catch (_) {}
      }
      renderFrameSync();
      if (typeof requestAnimationFrame === "function") {
        rafId = requestAnimationFrame(stepFrame);
      }
    }

    function hitTestSeat(localX, localY) {
      if (!unifiedGeom || !Array.isArray(unifiedGeom.seats)) return null;
      // Check unionBbox from lastBoardResult first (with >= 44x44 touch floor)
      var metrics = (lastBoardResult && Array.isArray(lastBoardResult.seatMetrics))
        ? lastBoardResult.seatMetrics
        : null;
      for (var i = 0; i < unifiedGeom.seats.length; i++) {
        var gs = unifiedGeom.seats[i];
        var box = (metrics && metrics[i] && metrics[i].unionBbox) || gs.frameRect;
        if (!box) continue;
        var bw = Math.max(44, box.w);
        var bh = Math.max(44, box.h);
        var bx = toInt(box.x + (box.w - bw) / 2);
        var by = toInt(box.y + (box.h - bh) / 2);
        if (localX >= bx && localX <= bx + bw && localY >= by && localY <= by + bh) {
          return gs.id;
        }
      }
      return null;
    }

    function canvasLocalCoords(ev) {
      var rect = canvas.getBoundingClientRect();
      var scaleX = rect.width > 0 ? (canvas.width / rect.width) : 1;
      var scaleY = rect.height > 0 ? (canvas.height / rect.height) : 1;
      return {
        x: toInt((ev.clientX - rect.left) * scaleX),
        y: toInt((ev.clientY - rect.top) * scaleY)
      };
    }

    function onPointerMove(ev) {
      if (!activePick) return;
      var pt = canvasLocalCoords(ev);
      var sid = hitTestSeat(pt.x, pt.y);
      var nextHover = (sid != null && activePick.legalSet[String(sid)]) ? sid : null;
      if (nextHover !== activePick.hoverId) {
        activePick.hoverId = nextHover;
        canvas.style.cursor = nextHover != null ? "pointer" : "default";
        if (activePick.allowAimGaze) syncEyeContext();
        renderFrameSync();
      }
    }

    function onPointerDown(ev) {
      var pt = canvasLocalCoords(ev);
      // Hold overlay ready toggle hit-test
      if (holdState && holdState.readyRect) {
        var rr = holdState.readyRect;
        if (pt.x >= rr.x && pt.x <= rr.x + rr.w && pt.y >= rr.y && pt.y <= rr.y + rr.h) {
          if (typeof holdState.onReadyToggle === "function") holdState.onReadyToggle();
          return;
        }
      }
      if (!activePick) return;
      var sid = hitTestSeat(pt.x, pt.y);
      if (sid != null && activePick.legalSet[String(sid)]) {
        var finish = activePick.resolve;
        activePick = null;
        canvas.style.cursor = "default";
        syncEyeContext();
        renderFrameSync();
        finish(sid);
      }
    }

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);

    // ---- Frozen §3.1 Public BoardController API ----
    var ctrl = {
      canvas: canvas,
      mountEl: mountEl,

      resize: function (w, h, nextSanctumGeom) {
        if (destroyed) return;
        if (nextSanctumGeom) sanctumGeom = nextSanctumGeom;
        var nw = Math.max(240, toInt(w || (sanctumGeom && sanctumGeom.stage && sanctumGeom.stage.w) || width));
        var nh = Math.max(240, toInt(h || (sanctumGeom && sanctumGeom.stage && sanctumGeom.stage.h) || height));
        if (nw !== width || nh !== height) {
          width = nw;
          height = nh;
          canvas.width = width;
          canvas.height = height;
          canvas.style.width = width + "px";
          canvas.style.height = height + "px";
          if (ctx) ctx.imageSmoothingEnabled = false;
        }
        rebuildGeometry();
        renderFrameSync();
      },

      render: function (view, roster, portraits) {
        if (destroyed) return;
        curView = view || curView;
        if (roster !== undefined) curRoster = roster;
        if (portraits !== undefined) curPortraits = portraits;
        rebuildGeometry();
        renderFrameSync();
      },

      triggerEyeRitual: function (type, payload) {
        if (destroyed || !eyeRig || !type) return null;
        var key = String(type).trim().toUpperCase();
        var canonical = PERMITTED_RITUALS[key];
        // Strictly ignore any Rite (VISION/DRAGNET/INQUEST/WARRANT/SEIZE/HANDLER) or unknown type
        if (!canonical) return null;
        syncEyeContext();
        try {
          var res = eyeRig.triggerRitual(canonical, payload || {});
          renderFrameSync();
          return res;
        } catch (_) {
          return null;
        }
      },

      clearEyeFx: function () {
        if (destroyed || !eyeRig) return;
        try {
          eyeRig.seekRitual("IDLE:speaker_tracking", null, 0);
        } catch (_) {}
        syncEyeContext();
        renderFrameSync();
      },

      spawnMicroFX: function (type, fxOpts) {
        if (destroyed || !microFx || !type) return null;
        var o = Object.assign({}, fxOpts || {});
        // Resolve seatId anchors automatically from board_art.js getSeatAnchors() schema
        if (o.seatId != null && lastBoardResult && lastBoardResult.anchorsById) {
          var anchor = lastBoardResult.anchorsById[o.seatId] || lastBoardResult.anchorsById[String(o.seatId)];
          if (anchor) {
            var fxType = String(type).trim().toLowerCase();
            if (fxType === "pip_shatter" || fxType === "pip_forge") {
              var pipPt = (Array.isArray(anchor.pipCenters) && anchor.pipCenters[0]) || anchor.pipAnchor || anchor.center;
              if (pipPt) {
                if (o.x == null && typeof pipPt.x === "number") o.x = pipPt.x;
                if (o.y == null && typeof pipPt.y === "number") o.y = pipPt.y;
              }
            } else if (fxType === "claimed_dissolve") {
              var pPt = anchor.portraitCenter || anchor.center;
              if (pPt) {
                if (o.x == null && typeof pPt.x === "number") o.x = pPt.x;
                if (o.y == null && typeof pPt.y === "number") o.y = pPt.y;
              }
              if (!o.rect && anchor.flashRect) o.rect = anchor.flashRect;
              if (!o.slashEndpoints && anchor.slashEndpoints) o.slashEndpoints = anchor.slashEndpoints;
            } else if (fxType === "status_stamp") {
              var slot = (Array.isArray(anchor.badgeSlots) && anchor.badgeSlots[0]) || null;
              if (slot) {
                if (o.x == null && typeof slot.cx === "number") o.x = slot.cx;
                if (o.y == null && typeof slot.cy === "number") o.y = slot.cy;
              } else if (anchor.center) {
                if (o.x == null && typeof anchor.center.x === "number") o.x = anchor.center.x;
                if (o.y == null && typeof anchor.center.y === "number") o.y = anchor.center.y;
              }
            } else {
              var cPt = anchor.center || anchor.portraitCenter;
              if (cPt) {
                if (o.x == null && typeof cPt.x === "number") o.x = cPt.x;
                if (o.y == null && typeof cPt.y === "number") o.y = cPt.y;
              }
              if (!o.rect && anchor.flashRect) o.rect = anchor.flashRect;
              if (!o.slashEndpoints && anchor.slashEndpoints) o.slashEndpoints = anchor.slashEndpoints;
            }
          }
          if (!o.slashEndpoints && Array.isArray(lastBoardResult.reliquaries)) {
            for (var i = 0; i < lastBoardResult.reliquaries.length; i++) {
              var rel = lastBoardResult.reliquaries[i];
              if (rel && (rel.id === o.seatId || String(rel.id) === String(o.seatId))) {
                if (rel.anchors && rel.anchors.slashEndpoints) {
                  o.slashEndpoints = rel.anchors.slashEndpoints;
                }
                break;
              }
            }
          }
        }
        try {
          return microFx.spawn(type, o);
        } catch (_) {
          return null;
        }
      },

      addTrauma: function (mag, dir) {
        if (destroyed || !microFx || typeof microFx.addCameraTrauma !== "function") return;
        try {
          microFx.addCameraTrauma(mag, undefined, (dir && typeof dir === "object") ? dir : undefined);
        } catch (_) {}
      },

      addCallout: function (seatId, text, kind, durationMs) {
        if (destroyed || seatId == null || !text) return;
        activeCallouts[String(seatId)] = {
          text: String(text),
          kind: kind || "INFO",
          expiresAt: Date.now() + Math.max(400, toInt(durationMs || 1600))
        };
        renderFrameSync();
      },

      pickSeat: function (mode, legalIds, pickOpts) {
        // Cancel any existing pick cleanly
        ctrl.cancelPick();
        var ids = Array.isArray(legalIds) ? legalIds : [];
        if (!ids.length) return Promise.resolve(null);
        var m = String(mode || "item").toLowerCase();
        var po = pickOpts || {};
        var legalSet = Object.create(null);
        for (var i = 0; i < ids.length; i++) legalSet[String(ids[i])] = true;

        return new Promise(function (resolve) {
          activePick = {
            mode: m,
            legalSet: legalSet,
            // Hard Rule Gate: allowAimGaze strictly true ONLY for shoot mode!
            allowAimGaze: m === "shoot",
            hoverId: null,
            label: po.label || po.note || "",
            resolve: resolve
          };
          syncEyeContext();
          renderFrameSync();
        });
      },

      cancelPick: function () {
        if (!activePick) return;
        var finish = activePick.resolve;
        activePick = null;
        canvas.style.cursor = "default";
        syncEyeContext();
        renderFrameSync();
        finish(null);
      },

      setHold: function (holdObj, coldVote, onReadyToggle) {
        if (!holdObj) {
          holdState = null;
        } else {
          holdState = {
            holdObj: holdObj,
            coldVote: Boolean(coldVote),
            onReadyToggle: onReadyToggle || null,
            secs: holdState ? holdState.secs : null,
            readyRect: null
          };
        }
        renderFrameSync();
      },

      holdTick: function (secs) {
        if (!holdState) return;
        holdState.secs = secs;
        renderFrameSync();
      },

      resumeBeat: function () {
        holdState = null;
        renderFrameSync();
        return Promise.resolve();
      },

      toClientRect: function (x, y, w, h) {
        var rect = canvas.getBoundingClientRect();
        var sx = canvas.width > 0 ? (rect.width / canvas.width) : 1;
        var sy = canvas.height > 0 ? (rect.height / canvas.height) : 1;
        return {
          x: rect.left + (x - w / 2) * sx,
          y: rect.top + (y - h / 2) * sy,
          w: w * sx,
          h: h * sy
        };
      },

      getTutorialTargetBounds: function (key, meta) {
        if (!unifiedGeom) return null;
        var k = String(key || "").toUpperCase();
        if (k === "EYE" || k === "CENTER" || k === "EYE_CENTER") {
          return ctrl.toClientRect(unifiedGeom.cx, unifiedGeom.cy, (unifiedGeom.eyeRx || 70) * 2, (unifiedGeom.eyeRy || 46) * 2);
        }
        if (k === "SEAT" || k === "SELF" || k === "TARGET" || k === "SEAT_SELF" || k === "SEAT_ALLY" || k === "SEAT_ENEMY") {
          var targetId = null;
          if (meta && meta.seatId != null) targetId = meta.seatId;
          else if (k === "SEAT_SELF") targetId = (meta && meta.self_id != null) ? meta.self_id : (curView ? curView.you : null);
          else if (k === "SEAT_ALLY") targetId = (meta && meta.ally_id != null) ? meta.ally_id : null;
          else if (k === "SEAT_ENEMY") targetId = (meta && meta.enemy_id != null) ? meta.enemy_id : null;
          else if (k === "SELF") targetId = curView ? curView.you : null;
          if (targetId == null && unifiedGeom.seats[0]) targetId = unifiedGeom.seats[0].id;
          for (var i = 0; i < unifiedGeom.seats.length; i++) {
            var gs = unifiedGeom.seats[i];
            if (gs.id === targetId || String(gs.id) === String(targetId)) {
              var fr = gs.frameRect || { w: 48, h: 48 };
              return ctrl.toClientRect(gs.cx, gs.cy, fr.w + 16, fr.h + 16);
            }
          }
        }
        return null;
      },

      setTutorialMode: function (on) {
        tutorialMode = Boolean(on);
      },

      getAnchors: function () {
        return (lastBoardResult && lastBoardResult.anchorsById) ? lastBoardResult.anchorsById : {};
      },

      getLastBoardResult: function () { return lastBoardResult; },
      getEyeRig: function () { return eyeRig; },
      getMicroFX: function () { return microFx; },
      getGeometry: function () { return unifiedGeom; },

      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        ctrl.cancelPick();
        if (rafId != null && typeof cancelAnimationFrame === "function") {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        canvas.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("pointerdown", onPointerDown);
        if (eyeRig && typeof eyeRig.destroy === "function") {
          try { eyeRig.destroy(); } catch (_) {}
        }
        if (microFx && typeof microFx.clear === "function") {
          try { microFx.clear(); } catch (_) {}
        }
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        if (root && root.__scene === ctrl) root.__scene = null;
      }
    };

    // Synchronous initial paint (prevents vacuous black frame on mount)
    rebuildGeometry();
    renderFrameSync();

    // Start unified rAF loop
    if (typeof requestAnimationFrame === "function") {
      rafId = requestAnimationFrame(stepFrame);
    }

    if (root) root.__scene = ctrl;
    return ctrl;
  }

  var SCENE = Object.freeze({
    VERSION: "3.0.0-phase3-canvas2d",
    PERMITTED_RITUALS: PERMITTED_RITUALS,
    create: create,
    buildUnifiedBoardGeom: buildUnifiedBoardGeom
  });

  if (root) root.SCENE = SCENE;
  if (typeof module === "object" && module.exports) module.exports = SCENE;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
