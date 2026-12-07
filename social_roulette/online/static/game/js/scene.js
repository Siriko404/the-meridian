/* ONE LAST MERCY — Unified Canvas2D BoardController (Track 1 / Wave 3 W3-05).
 * Composes OLMBoardArt + OLMEyeVFX + OLMMicroFX + OLMLayout + DecoArt on ONE
 * integer-snapped <canvas> inside #olm-live-canvas-slot, plus optional full-shell
 * #olm-live-fx-overlay for unclipped Layer 6 MicroFX over the bottom-left YOU Reliquary.
 *
 * Hard Invariants:
 *  - Classic UMD/IIFE (window.SCENE + module.exports), zero build step.
 *  - ZERO audio calls, strictly solid/dotted 1-bit rules, ZERO blur shadows, ZERO gradients.
 *  - ZERO warm/gold colors (strictly #000000, #FFFFFF, #444444, #666666, #888888, #C8102E danger-only).
 *  - ZERO persistent chamber hints; ZERO Rite Eye VFX (VISION/INQUEST/SEIZE strictly silent).
 *  - ZERO array-index seat lookups; canonical String(seatId) anchorsById everywhere.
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
    FINE_STING: "FINE_STING",
    FINE: "FINE_STING",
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

  var DEFAULT_PHASE_MS = Object.freeze({
    talk: 60000,
    decision: 30000,
    bonus: 30000,
    tax: 30000,
    aiming: 5000
  });

  function toInt(v) {
    return Math.round(Number(v) || 0) | 0;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function hasOwn(obj, key) {
    return Boolean(obj && Object.prototype.hasOwnProperty.call(obj, key));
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

  function rotateOrderForLocal(order, youId, excludeSelf) {
    if (!Array.isArray(order) || !order.length) return [];
    var idx = -1;
    if (youId != null) {
      var targetKey = String(youId);
      for (var i = 0; i < order.length; i++) {
        if (String(order[i]) === targetKey) {
          idx = i;
          break;
        }
      }
    }
    var rotated = idx <= 0 ? order.slice() : order.slice(idx).concat(order.slice(0, idx));
    if (excludeSelf && idx >= 0 && rotated.length > 1) {
      return rotated.slice(1);
    }
    return rotated;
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

  function projectDomRectToCanvas(domEl, canvasRect, scaleX, scaleY) {
    if (!domEl || typeof domEl.getBoundingClientRect !== "function" || !canvasRect) return null;
    var r = domEl.getBoundingClientRect();
    if (!r || (r.width <= 0 && r.height <= 0)) return null;
    return {
      x: toInt((r.left - canvasRect.left) * scaleX),
      y: toInt((r.top - canvasRect.top) * scaleY),
      w: Math.max(1, toInt(r.width * scaleX)),
      h: Math.max(1, toInt(r.height * scaleY))
    };
  }

  /**
   * Build a canonical frozen SeatAnchor for the off-ring bottom-left DOM YOU Reliquary
   * projected into stage-canvas integer coordinates (0px drift).
   */
  function buildYouDomAnchor(youId, domRefs, canvas, geom) {
    if (youId == null || !domRefs || !domRefs.reliquaryEl || !canvas) return null;
    if (typeof canvas.getBoundingClientRect !== "function") return null;
    var canvasRect = canvas.getBoundingClientRect();
    if (!canvasRect || canvasRect.width <= 0 || canvasRect.height <= 0) return null;

    var scaleX = canvas.width / canvasRect.width;
    var scaleY = canvas.height / canvasRect.height;

    var fr = projectDomRectToCanvas(domRefs.reliquaryEl, canvasRect, scaleX, scaleY);
    if (!fr) return null;
    var pr = projectDomRectToCanvas(domRefs.portraitEl, canvasRect, scaleX, scaleY) || fr;
    var pipR = projectDomRectToCanvas(domRefs.pipsEl, canvasRect, scaleX, scaleY);
    var badR = projectDomRectToCanvas(domRefs.badgesEl, canvasRect, scaleX, scaleY);

    var cx = toInt(fr.x + fr.w / 2);
    var cy = toInt(fr.y + fr.h / 2);
    var portCx = toInt(pr.x + pr.w / 2);
    var portCy = toInt(pr.y + pr.h / 2);
    var halfW = toInt(fr.w / 2);
    var halfH = toInt(fr.h / 2);

    var eyeCx = (geom && typeof geom.cx === "number") ? geom.cx : toInt(canvas.width / 2);
    var eyeCy = (geom && typeof geom.cy === "number") ? geom.cy : toInt(canvas.height / 2);
    var dx = eyeCx - portCx;
    var dy = eyeCy - portCy;
    var dist = Math.hypot(dx, dy);
    var sightlineRoot;
    if (dist > 1) {
      var ux = dx / dist;
      var uy = dy / dist;
      var tx = Math.abs(ux) > 1e-6 ? ((fr.w / 2) + 4) / Math.abs(ux) : Infinity;
      var ty = Math.abs(uy) > 1e-6 ? ((fr.h / 2) + 4) / Math.abs(uy) : Infinity;
      var tEdge = Math.min(tx, ty);
      sightlineRoot = Object.freeze({
        x: toInt(cx + ux * tEdge),
        y: toInt(cy + uy * tEdge)
      });
    } else {
      sightlineRoot = Object.freeze({ x: cx, y: fr.y - 2 });
    }

    var pipCenters = [];
    var pipAnchor = Object.freeze({
      x: pipR ? pipR.x : fr.x,
      y: pipR ? pipR.y : (fr.y + toInt(fr.h / 2)),
      mode: "horizontal_dock"
    });
    if (pipR) {
      var maxPips = 5;
      var step = pipR.w / maxPips;
      for (var pi = 0; pi < maxPips; pi++) {
        var px = toInt(pipR.x + (pi + 0.5) * step);
        var py = toInt(pipR.y + pipR.h / 2);
        pipCenters.push(Object.freeze({
          index: pi,
          x: px,
          y: py,
          left: toInt(pipR.x + pi * step),
          top: pipR.y,
          w: Math.max(1, toInt(step)),
          h: pipR.h
        }));
      }
    }

    var badgeSlots = [];
    var badgeLeftAnchor = Object.freeze({
      x: badR ? badR.x : fr.x,
      y: badR ? badR.y : (fr.y + fr.h - 12),
      pitch: 13
    });
    if (badR) {
      for (var bi = 0; bi < 5; bi++) {
        var bx = badR.x + bi * 13;
        var by = badR.y;
        badgeSlots.push(Object.freeze({
          slot: bi,
          rail: "dock",
          x: bx,
          y: by,
          cx: bx + 5,
          cy: by + 5,
          w: 11,
          h: 11
        }));
      }
    }

    var frameFrozen = Object.freeze({ x: fr.x, y: fr.y, w: fr.w, h: fr.h });
    var flashFrozen = Object.freeze({ x: pr.x, y: pr.y, w: pr.w, h: pr.h });

    return {
      youDockRect: frameFrozen,
      anchor: Object.freeze({
        id: youId,
        cx: cx,
        cy: cy,
        x: fr.x,
        y: fr.y,
        w: fr.w,
        h: fr.h,
        halfW: halfW,
        halfH: halfH,
        frameRect: frameFrozen,
        portraitCenter: Object.freeze({ x: portCx, y: portCy }),
        pipCenters: Object.freeze(pipCenters),
        badgeSlots: Object.freeze(badgeSlots),
        inDomDock: true,
        isDockProjected: true,
        center: Object.freeze({ x: cx, y: cy }),
        crownApex: Object.freeze({ x: cx, y: fr.y }),
        nameplateCenter: Object.freeze({ x: cx, y: fr.y + toInt(fr.h * 0.25) }),
        pipAnchor: pipAnchor,
        badgeLeftAnchor: badgeLeftAnchor,
        badgeRightAnchor: badgeLeftAnchor,
        calloutOrigin: Object.freeze({ x: cx, y: Math.min(fr.y - 4, canvas.height - 16) }),
        claimedOrigin: Object.freeze({ x: portCx, y: portCy }),
        sightlineRoot: sightlineRoot,
        slashEndpoints: Object.freeze({
          x0: pr.x + 1,
          y0: pr.y + 1,
          x1: pr.x + pr.w - 2,
          y1: pr.y + pr.h - 2
        }),
        flashRect: flashFrozen,
        recoilBounds: frameFrozen
      })
    };
  }

  /**
   * Build unified stage-local geometry from OLMLayout (sole coordinate authority)
   * aligned 1:1 with OLMBoardArt and OLMEyeVFX (0px drift).
   */
  function buildUnifiedBoardGeom(BoardArt, stageW, stageH, sanctumGeom, seatOrder, seatCountFallback, geomFlags) {
    var flags = geomFlags || {};
    var excludeSelf = Boolean(flags.excludeSelf);
    var W = Math.max(240, toInt(stageW || (sanctumGeom && sanctumGeom.stage && sanctumGeom.stage.w) || 390));
    var H = Math.max(240, toInt(stageH || (sanctumGeom && sanctumGeom.stage && sanctumGeom.stage.h) || 560));
    var n = (Array.isArray(seatOrder) && seatOrder.length >= 2)
      ? seatOrder.length
      : Math.max(2, Math.min(12, toInt(seatCountFallback || (sanctumGeom && sanctumGeom.ringSeatCount) || (sanctumGeom && sanctumGeom.seatCount) || 5)));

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
      : toInt(H * (excludeSelf ? 0.52 : 0.46));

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
        eyeRx: eyeRx, eyeRy: eyeRy, excludeSelf: excludeSelf, seats: []
      };
    }

    var probe = BoardArt.computeTableGeometry(W, H, n, {
      mode: isDesktop ? "desktop" : "mobile",
      excludeSelf: excludeSelf,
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

    var fr = probe.frame || { x: 6, y: 6, w: W - 12, h: H - 12 };
    var innerOff = probe.innerOff != null ? probe.innerOff : (isDesktop ? 5 : 3);
    var safeMargin = isDesktop ? 8 : 6;
    var inL = toInt(fr.x + innerOff + safeMargin);
    var inR = toInt(fr.x + fr.w - innerOff - safeMargin);
    var inT = toInt(fr.y + innerOff + safeMargin);
    var inB = toInt(fr.y + fr.h - innerOff - safeMargin);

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

    var geom = BoardArt.computeTableGeometry(W, H, n, {
      mode: isDesktop ? "desktop" : "mobile",
      excludeSelf: excludeSelf,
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
    geom.excludeSelf = excludeSelf;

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
    var southGapRad = excludeSelf ? (n <= 5 ? 0.56 : (n <= 7 ? 0.42 : 0.30)) : 0;

    for (var i = 0; i < geom.seats.length; i++) {
      var gs = geom.seats[i];
      var targetSx, targetSy;
      if (layoutSeats) {
        var lx = layoutSeats[i].cx - stageX;
        var ly = layoutSeats[i].cy - stageY;
        targetSx = toInt(safeCx + (lx - origCx) * sxFactor);
        targetSy = toInt(safeCy + (ly - origCy) * syFactor);
      } else if (excludeSelf) {
        var tStart = Math.PI / 2 + southGapRad;
        var tSpan = 2 * Math.PI - 2 * southGapRad;
        var frac = n <= 1 ? 0.5 : (i / (n - 1));
        var openAng = tStart + tSpan * frac;
        targetSx = toInt(safeCx + clampedRx * Math.cos(openAng));
        targetSy = toInt(safeCy + clampedRy * Math.sin(openAng));
      } else {
        var ang = Math.PI / 2 + i * ((Math.PI * 2) / n);
        targetSx = toInt(safeCx + clampedRx * Math.cos(ang));
        targetSy = toInt(safeCy + clampedRy * Math.sin(ang));
      }

      targetSx = clamp(targetSx, minCx, maxCx);
      targetSy = clamp(targetSy, minCy, maxCy);

      var dx = targetSx - gs.cx;
      var dy = targetSy - gs.cy;
      if (dx !== 0 || dy !== 0) {
        gs.cx = targetSx;
        gs.cy = targetSy;
        if (typeof gs.x === "number") gs.x = toInt(gs.x + dx);
        if (typeof gs.y === "number") gs.y = toInt(gs.y + dy);
        if (typeof gs.frameX === "number") gs.frameX = toInt(gs.frameX + dx);
        if (typeof gs.frameY === "number") gs.frameY = toInt(gs.frameY + dy);
        gs.angleRad = Math.atan2(targetSy - safeCy, targetSx - safeCx);
        gs.angle = gs.angleRad;
        gs.frameRect = shiftRect(gs.frameRect, dx, dy);
        gs.wellRect = shiftRect(gs.wellRect, dx, dy);
        gs.portraitRect = shiftRect(gs.portraitRect, dx, dy);
        gs.nameplateRect = shiftRect(gs.nameplateRect, dx, dy);
        gs.activeBracketRect = shiftRect(gs.activeBracketRect, dx, dy);
        gs.crownRect = shiftRect(gs.crownRect, dx, dy);
        gs.pipBox = shiftRect(gs.pipBox, dx, dy);
        gs.badgeBox = shiftRect(gs.badgeBox, dx, dy);
        gs.outerBbox = shiftRect(gs.outerBbox, dx, dy);
        gs.outerRect = gs.outerBbox;
        gs.bbox = gs.outerBbox;
        if (Array.isArray(gs.subBoxes)) {
          for (var sb = 0; sb < gs.subBoxes.length; sb++) {
            gs.subBoxes[sb] = shiftRect(gs.subBoxes[sb], dx, dy);
          }
        }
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
    var Layout = mods.Layout;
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

    while (mountEl.firstChild) mountEl.removeChild(mountEl.firstChild);
    mountEl.appendChild(canvas);

    var ctx = canvas.getContext("2d");
    if (ctx) ctx.imageSmoothingEnabled = false;

    // Expanded proxy context for OLMEyeVFX: suppresses full-canvas ABYSS wipe on Layer 1
    // while forwarding all state/transform/text calls required by Layer 5B rituals & plugins.
    var eyeCtxProxy = {
      get canvas() { return canvas; },
      get fillStyle() { return ctx ? ctx.fillStyle : PAL.ABYSS; },
      set fillStyle(v) { if (ctx) ctx.fillStyle = v; },
      get strokeStyle() { return ctx ? ctx.strokeStyle : PAL.STARK; },
      set strokeStyle(v) { if (ctx) ctx.strokeStyle = v; },
      get lineWidth() { return ctx ? ctx.lineWidth : 1; },
      set lineWidth(v) { if (ctx) ctx.lineWidth = v; },
      get globalAlpha() { return ctx ? ctx.globalAlpha : 1; },
      set globalAlpha(v) { if (ctx) ctx.globalAlpha = v; },
      get globalCompositeOperation() { return ctx ? ctx.globalCompositeOperation : "source-over"; },
      set globalCompositeOperation(v) { if (ctx) ctx.globalCompositeOperation = v; },
      get font() { return ctx ? ctx.font : "11px monospace"; },
      set font(v) { if (ctx) ctx.font = v; },
      get textAlign() { return ctx ? ctx.textAlign : "left"; },
      set textAlign(v) { if (ctx) ctx.textAlign = v; },
      get textBaseline() { return ctx ? ctx.textBaseline : "alphabetic"; },
      set textBaseline(v) { if (ctx) ctx.textBaseline = v; },
      get imageSmoothingEnabled() { return false; },
      set imageSmoothingEnabled(_) { if (ctx) ctx.imageSmoothingEnabled = false; },
      save: function () { if (ctx) ctx.save(); },
      restore: function () { if (ctx) ctx.restore(); },
      translate: function (x, y) { if (ctx) ctx.translate(x, y); },
      scale: function (sx, sy) { if (ctx) ctx.scale(sx, sy); },
      fillRect: function (x, y, w, h) {
        if (!ctx) return;
        if (x === 0 && y === 0 && w === canvas.width && h === canvas.height &&
            String(ctx.fillStyle || "").toLowerCase() === "#000000") {
          return;
        }
        ctx.fillRect(x, y, w, h);
      },
      strokeRect: function () { return ctx && ctx.strokeRect && ctx.strokeRect.apply(ctx, arguments); },
      beginPath: function () { return ctx && ctx.beginPath && ctx.beginPath.apply(ctx, arguments); },
      closePath: function () { return ctx && ctx.closePath && ctx.closePath.apply(ctx, arguments); },
      moveTo: function () { return ctx && ctx.moveTo && ctx.moveTo.apply(ctx, arguments); },
      lineTo: function () { return ctx && ctx.lineTo && ctx.lineTo.apply(ctx, arguments); },
      stroke: function () { return ctx && ctx.stroke && ctx.stroke.apply(ctx, arguments); },
      fill: function () { return ctx && ctx.fill && ctx.fill.apply(ctx, arguments); },
      arc: function () { return ctx && ctx.arc && ctx.arc.apply(ctx, arguments); },
      rect: function () { return ctx && ctx.rect && ctx.rect.apply(ctx, arguments); },
      clip: function () { return ctx && ctx.clip && ctx.clip.apply(ctx, arguments); },
      measureText: function () { return ctx && ctx.measureText ? ctx.measureText.apply(ctx, arguments) : { width: 0 }; },
      setLineDash: function () { return ctx && ctx.setLineDash && ctx.setLineDash.apply(ctx, arguments); },
      fillText: function () { return ctx && ctx.fillText && ctx.fillText.apply(ctx, arguments); },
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
    var curAvatarLoops = null;
    var portraitImage = null;
    var lastBoardResult = null;
    var activeCallouts = Object.create(null); // String(seatId) -> { text, kind, expiresAt }
    var activePick = null; // { mode, legalSet, allowAimGaze, hoverId, label, resolve }
    var holdState = null;  // { holdObj, coldVote, onReadyToggle, secs, readyRect }
    var tutorialMode = false;
    var rafId = null;
    var lastFrameTs = 0;

    // Live phase timer & eye context state (synced every frame for heartbeat & gaze lock)
    var phaseDeadlineLocalMs = null;
    var phaseTotalMs = DEFAULT_PHASE_MS.talk;
    var frozenRemainingMs = null;
    var activeSpeakerSeat = null;
    var lastEyeContextSnapshot = null;

    // Bottom-left YOU Reliquary DOM refs + full-shell FX overlay state
    var dockSelfRefs = {
      reliquaryEl: opts.youReliquaryEl || null,
      portraitEl: opts.youPortraitEl || null,
      pipsEl: opts.youPipsEl || null,
      badgesEl: opts.youBadgesEl || null,
      fxOverlayCanvas: opts.fxOverlayCanvas || null,
      shellEl: opts.shellEl || null
    };
    var dockResizeObserver = null;
    var lastYouDockRect = null;
    var lastYouAnchor = null;
    var fxOverlayDirty = false;
    var youPickCleanup = null;

    var microFx = (MicroFX && typeof MicroFX.createEngine === "function")
      ? MicroFX.createEngine({ reducedMotion: isReducedMotion() })
      : null;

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

    function resolveDockRefs() {
      if (doc && typeof doc.getElementById === "function") {
        if (!dockSelfRefs.reliquaryEl || dockSelfRefs.reliquaryEl.isConnected === false) {
          dockSelfRefs.reliquaryEl = doc.getElementById("olm-you-reliquary") || null;
        }
        if (!dockSelfRefs.portraitEl || dockSelfRefs.portraitEl.isConnected === false) {
          dockSelfRefs.portraitEl = doc.getElementById("olm-you-portrait") || null;
        }
        if (!dockSelfRefs.pipsEl || dockSelfRefs.pipsEl.isConnected === false) {
          dockSelfRefs.pipsEl = doc.getElementById("olm-you-grace-pips") || null;
        }
        if (!dockSelfRefs.badgesEl || dockSelfRefs.badgesEl.isConnected === false) {
          dockSelfRefs.badgesEl = doc.getElementById("olm-you-badges") || null;
        }
        if (!dockSelfRefs.fxOverlayCanvas || dockSelfRefs.fxOverlayCanvas.isConnected === false) {
          dockSelfRefs.fxOverlayCanvas = doc.getElementById("olm-live-fx-overlay") || null;
        }
        if (!dockSelfRefs.shellEl || dockSelfRefs.shellEl.isConnected === false) {
          dockSelfRefs.shellEl = doc.getElementById("olm-live-shell") || null;
        }
      }
      return dockSelfRefs;
    }

    function isDomYouActive() {
      if (opts.excludeSelf === false) return false;
      if (!curView || curView.you == null) return false;
      var refs = resolveDockRefs();
      return Boolean(refs.reliquaryEl);
    }

    function refreshYouDockProjection() {
      if (!isDomYouActive()) {
        lastYouDockRect = null;
        lastYouAnchor = null;
        return null;
      }
      var refs = resolveDockRefs();
      var proj = buildYouDomAnchor(curView.you, refs, canvas, unifiedGeom);
      if (proj) {
        lastYouDockRect = proj.youDockRect;
        lastYouAnchor = proj.anchor;
      } else {
        lastYouDockRect = null;
        lastYouAnchor = null;
      }
      return lastYouAnchor;
    }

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

    function latchPhaseTimer(view) {
      if (!view) return;
      var phaseKey = String(view.phase || "talk").toLowerCase();
      var isBonus = Boolean(view.bonus);
      var totalMs = (typeof view.phase_total_ms === "number" && view.phase_total_ms > 0)
        ? view.phase_total_ms
        : (isBonus && phaseKey === "decision"
          ? DEFAULT_PHASE_MS.bonus
          : (DEFAULT_PHASE_MS[phaseKey] || DEFAULT_PHASE_MS.talk));
      phaseTotalMs = totalMs;

      var now = Date.now();
      var remMs = null;
      if (typeof view.phase_deadline_ms === "number" && Number.isFinite(view.phase_deadline_ms)) {
        phaseDeadlineLocalMs = view.phase_deadline_ms;
        remMs = Math.max(0, view.phase_deadline_ms - now);
      } else if (typeof view.phase_ends_at === "number" && Number.isFinite(view.phase_ends_at)) {
        var serverNow = (typeof view.server_now === "number" && Number.isFinite(view.server_now))
          ? view.server_now
          : (now / 1000);
        remMs = Math.max(0, (view.phase_ends_at - serverNow) * 1000);
        phaseDeadlineLocalMs = now + remMs;
      } else if (typeof view.remaining === "number" && Number.isFinite(view.remaining)) {
        remMs = Math.max(0, view.remaining * 1000);
        phaseDeadlineLocalMs = now + remMs;
      } else if (typeof view.secs_remaining === "number" && Number.isFinite(view.secs_remaining)) {
        remMs = Math.max(0, view.secs_remaining * 1000);
        phaseDeadlineLocalMs = now + remMs;
      }

      if (view.hold || holdState || view.winner != null) {
        frozenRemainingMs = remMs != null ? remMs : (frozenRemainingMs != null ? frozenRemainingMs : phaseTotalMs);
      } else {
        frozenRemainingMs = null;
      }
    }

    function computeTimerSnapshot(nowMs) {
      var paused = Boolean(holdState || (curView && (curView.hold || curView.winner != null)));
      var remMs;
      if (paused) {
        remMs = frozenRemainingMs != null ? frozenRemainingMs : phaseTotalMs;
      } else if (phaseDeadlineLocalMs != null) {
        remMs = Math.max(0, phaseDeadlineLocalMs - nowMs);
      } else {
        remMs = phaseTotalMs;
      }
      var tot = Math.max(1, phaseTotalMs);
      return {
        remainingMs: remMs,
        totalMs: tot,
        ratio: clamp(remMs / tot, 0, 1),
        deadlineMs: phaseDeadlineLocalMs
      };
    }

    function getRotatedOrder() {
      var excludeSelf = isDomYouActive();
      if (curView && Array.isArray(curView.order) && curView.order.length) {
        return rotateOrderForLocal(curView.order, curView.you, excludeSelf);
      }
      if (curView && Array.isArray(curView.players) && curView.players.length) {
        return rotateOrderForLocal(curView.players.map(function (p) { return p.id; }), curView.you, excludeSelf);
      }
      return [];
    }

    function rebuildGeometry() {
      var excludeSelf = isDomYouActive();
      var order = getRotatedOrder();
      var totalCount = (curView && Array.isArray(curView.order) && curView.order.length)
        ? curView.order.length
        : ((curView && Array.isArray(curView.players) && curView.players.length)
          ? curView.players.length
          : ((sanctumGeom && sanctumGeom.totalSeatCount) || (sanctumGeom && sanctumGeom.seatCount) || 5));

      var effectiveSanctum = sanctumGeom;
      if (excludeSelf && Layout && typeof Layout.computeSanctumGeometry === "function" &&
          (!effectiveSanctum || effectiveSanctum.excludeSelf !== true ||
           (effectiveSanctum.seats && order.length > 0 && effectiveSanctum.seats.length !== order.length))) {
        var vpW = (effectiveSanctum && effectiveSanctum.viewport && effectiveSanctum.viewport.width) || width;
        var vpH = (effectiveSanctum && effectiveSanctum.viewport && effectiveSanctum.viewport.height) || height;
        effectiveSanctum = Layout.computeSanctumGeometry(vpW, vpH, totalCount, { excludeSelf: true });
      }

      var ringCount = order.length || (excludeSelf ? Math.max(4, totalCount - 1) : totalCount);
      unifiedGeom = buildUnifiedBoardGeom(BoardArt, width, height, effectiveSanctum, order, ringCount, {
        excludeSelf: excludeSelf
      });
      refreshYouDockProjection();
      syncEyeContext(Date.now());
    }

    function buildCombinedAnchorsMap() {
      var map = Object.create(null);
      if (lastBoardResult && lastBoardResult.anchorsById) {
        var keys = Object.keys(lastBoardResult.anchorsById);
        for (var k = 0; k < keys.length; k++) {
          map[keys[k]] = lastBoardResult.anchorsById[keys[k]];
        }
      }
      if (curView && curView.you != null) {
        var youKey = String(curView.you);
        var youA = refreshYouDockProjection();
        if (youA && !hasOwn(map, youKey)) {
          map[youKey] = youA;
        }
      }
      return map;
    }

    function syncEyeContext(nowMs) {
      if (!eyeRig || !unifiedGeom) return;
      var now = typeof nowMs === "number" ? nowMs : Date.now();
      var presetName = (sanctumGeom && sanctumGeom.eye && sanctumGeom.eye.preset)
        ? sanctumGeom.eye.preset
        : (width < 520 ? "compact_12p" : "sanctum_5p");
      var eyeScale = (sanctumGeom && sanctumGeom.eye && sanctumGeom.eye.scale)
        ? Math.max(1, toInt(sanctumGeom.eye.scale))
        : 1;

      var playersById = Object.create(null);
      var livingCount = 0;
      if (curView && Array.isArray(curView.players)) {
        for (var p = 0; p < curView.players.length; p++) {
          var plRow = curView.players[p];
          playersById[String(plRow.id)] = plRow;
          if (plRow.alive !== false) livingCount++;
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

      // Append projected DOM YOU seat so Layer 1 Eye gaze locks onto bottom-left YOU avatar
      var youAnchor = refreshYouDockProjection();
      if (youAnchor && curView && curView.you != null) {
        var youPl = playersById[String(curView.you)] || {};
        eyeSeats.push({
          id: curView.you,
          index: -1,
          x: youAnchor.portraitCenter.x,
          y: youAnchor.portraitCenter.y,
          cx: youAnchor.portraitCenter.x,
          cy: youAnchor.portraitCenter.y,
          cardW: youAnchor.w,
          cardH: youAnchor.h,
          alive: youPl.alive !== false,
          team: youPl.team || null,
          inDomDock: true,
          isDockProjected: true
        });
      }

      var phaseRaw = (curView && curView.phase) ? String(curView.phase).toLowerCase() : "talk";
      var winnerVal = curView ? curView.winner : null;
      var currentSeat = (curView && winnerVal == null) ? curView.current : null;
      var youSeat = (curView && curView.you != null) ? curView.you : null;
      var isYourMove = Boolean(curView && winnerVal == null && youSeat != null && currentSeat != null && String(currentSeat) === String(youSeat));

      var allowAimGaze = Boolean(activePick && activePick.allowAimGaze);
      var hoverSeat = (activePick && activePick.hoverId != null) ? activePick.hoverId : null;
      var gazeTarget = currentSeat;
      if (allowAimGaze && hoverSeat != null) {
        gazeTarget = hoverSeat;
      } else if (isYourMove) {
        gazeTarget = youSeat;
      }

      var timer = computeTimerSnapshot(now);
      var anchorsMap = buildCombinedAnchorsMap();

      var ctxPayload = {
        width: width,
        height: height,
        preset: presetName,
        pixelScale: eyeScale,
        mode: width < 600 ? "mobile" : "desktop",
        eyeCenterX: unifiedGeom.cx,
        eyeCenterY: unifiedGeom.cy,
        viewerSeat: (curView && Number.isInteger(curView.you)) ? curView.you : null,
        youSeat: youSeat,
        isYourMove: isYourMove,
        winner: winnerVal,
        activeSeat: gazeTarget,
        targetSeat: gazeTarget,
        currentSeat: currentSeat,
        activeSpeakerSeat: activeSpeakerSeat,
        hoverSeat: hoverSeat,
        allowAimGaze: allowAimGaze,
        livingCount: livingCount || unifiedGeom.seats.length,
        phase: phaseRaw,
        phaseRemainingMs: timer.remainingMs,
        phaseTotalMs: timer.totalMs,
        remainingMs: timer.remainingMs,
        remainingRatio: timer.ratio,
        phaseDeadlineMs: timer.deadlineMs,
        reducedMotion: isReducedMotion(),
        anchorsById: anchorsMap,
        seats: eyeSeats,
        seatPositions: eyeSeats,
        venomArmed: Boolean(curView && curView.poison_armed)
      };

      lastEyeContextSnapshot = {
        phase: ctxPayload.phase,
        currentSeat: ctxPayload.currentSeat,
        youSeat: ctxPayload.youSeat,
        isYourMove: ctxPayload.isYourMove,
        winner: ctxPayload.winner,
        remainingMs: ctxPayload.remainingMs,
        totalMs: ctxPayload.phaseTotalMs,
        remainingRatio: ctxPayload.remainingRatio,
        gazeTarget: gazeTarget
      };

      eyeRig.setContext(ctxPayload);
    }

    function buildBoardState() {
      var now = Date.now();
      var players = (curView && Array.isArray(curView.players)) ? curView.players : [];
      var order = getRotatedOrder();
      var seats = [];
      var phaseRaw = (curView && curView.phase) ? String(curView.phase).toLowerCase() : "talk";
      var isActionPhase = (phaseRaw === "decision" || phaseRaw === "aiming" || phaseRaw === "tax");

      for (var i = 0; i < players.length; i++) {
        var pl = players[i];
        var sid = pl.id;
        var sidKey = String(sid);
        var initials = pl.initials || (curRoster && (curRoster[sid] || curRoster[sidKey])) ||
          (Theme && Theme.seatName ? Theme.seatName(sid, curRoster) : ("S" + sid));
        var portraitIdx = (curPortraits && curPortraits[sid] != null)
          ? curPortraits[sid]
          : ((curPortraits && curPortraits[sidKey] != null)
            ? curPortraits[sidKey]
            : (pl.portrait != null ? pl.portrait : (sid % 12)));

        var callout = activeCallouts[sidKey] || null;
        if (callout && callout.expiresAt <= now) {
          delete activeCallouts[sidKey];
          callout = null;
        }

        var isPickLegal = Boolean(activePick && activePick.legalSet[sidKey]);
        var isPickHover = Boolean(activePick && activePick.hoverId != null && String(activePick.hoverId) === sidKey);
        var isShootHighlight = Boolean(isPickLegal && activePick.mode === "shoot");
        var isLocal = Boolean(curView && curView.you != null && String(curView.you) === sidKey);

        seats.push({
          id: sid,
          isLocal: isLocal,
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

      var externalActiveAnchor = null;
      if (lastYouAnchor && curView && curView.you != null && curView.current != null &&
          String(curView.current) === String(curView.you)) {
        externalActiveAnchor = lastYouAnchor;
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
        isActionPhase: isActionPhase,
        teams_active: curView ? curView.teams_active : true,
        winner: curView ? curView.winner : null,
        poison_armed: Boolean(curView && curView.poison_armed),
        dockSelfRect: lastYouDockRect,
        externalActiveAnchor: externalActiveAnchor
      };
    }

    function drawPickOverlays(c) {
      if (!activePick || !unifiedGeom) return;
      var isLethal = (activePick.mode === "shoot" || activePick.mode === "seize");
      var strokeCol = isLethal ? PAL.ARTERIAL : PAL.STARK;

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
        c.fillRect(x0, y0, arm, thick);
        c.fillRect(x0, y0, thick, arm);
        c.fillRect(x1 - arm, y0, arm, thick);
        c.fillRect(x1 - thick, y0, thick, arm);
        c.fillRect(x0, y1 - thick, arm, thick);
        c.fillRect(x0, y1 - arm, thick, arm);
        c.fillRect(x1 - arm, y1 - thick, arm, thick);
        c.fillRect(x1 - thick, y1 - arm, thick, arm);
      }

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

    function renderMicroFxLayer(cam) {
      if (!microFx || typeof microFx.render !== "function") return;
      var activeCount = typeof microFx.getActiveCount === "function" ? microFx.getActiveCount() : 1;
      var refs = resolveDockRefs();
      var fxCanvas = refs.fxOverlayCanvas;
      var shellEl = refs.shellEl;

      if (fxCanvas && shellEl && typeof fxCanvas.getContext === "function" &&
          typeof shellEl.getBoundingClientRect === "function" &&
          typeof canvas.getBoundingClientRect === "function") {
        var shellRect = shellEl.getBoundingClientRect();
        var canvasRect = canvas.getBoundingClientRect();
        var sw = Math.max(1, toInt(shellRect.width));
        var sh = Math.max(1, toInt(shellRect.height));
        if (fxCanvas.width !== sw || fxCanvas.height !== sh) {
          fxCanvas.width = sw;
          fxCanvas.height = sh;
          fxCanvas.style.width = sw + "px";
          fxCanvas.style.height = sh + "px";
        }
        var fxCtx = fxCanvas.getContext("2d");
        if (fxCtx) {
          fxCtx.imageSmoothingEnabled = false;
          if (activeCount > 0 || fxOverlayDirty) {
            fxCtx.clearRect(0, 0, sw, sh);
          }
          if (activeCount > 0) {
            var offX = toInt(canvasRect.left - shellRect.left);
            var offY = toInt(canvasRect.top - shellRect.top);
            fxCtx.save();
            fxCtx.translate(offX + toInt(cam.dx || 0), offY + toInt(cam.dy || 0));
            try {
              microFx.render(fxCtx);
            } catch (_) {}
            fxCtx.restore();
            fxOverlayDirty = true;
          } else {
            fxOverlayDirty = false;
          }
          return;
        }
      }

      // Fallback: draw directly on stage canvas when no full-shell overlay is mounted
      ctx.save();
      if (cam && (cam.dx || cam.dy)) ctx.translate(toInt(cam.dx), toInt(cam.dy));
      try {
        microFx.render(ctx);
      } catch (_) {}
      ctx.restore();
    }

    function renderFrameSync() {
      if (destroyed || !ctx) return;
      if (!unifiedGeom) rebuildGeometry();

      var nowMs = Date.now();
      var youAnchor = refreshYouDockProjection();
      var externalAnchors = null;
      if (youAnchor && curView && curView.you != null) {
        externalAnchors = Object.create(null);
        externalAnchors[String(curView.you)] = youAnchor;
      }

      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;

      var cam = (microFx && typeof microFx.getCameraOffset === "function")
        ? microFx.getCameraOffset()
        : { dx: 0, dy: 0 };

      var hasSplitEye = Boolean(
        eyeRig &&
        typeof eyeRig.renderBase === "function" &&
        typeof eyeRig.renderOverlay === "function"
      );

      var drawEyeBaseFn = function (c, geom, state) {
        if (!eyeRig) return;
        try {
          if (hasSplitEye) {
            eyeRig.renderBase(eyeCtxProxy, geom, state, nowMs);
          } else {
            eyeRig.render();
          }
        } catch (_) {
          /* isolate VFX error so Layer 0/2 never blank */
        }
      };

      var drawEyeOverlayFn = function (c, geom, state, anchorsById) {
        if (!eyeRig || !hasSplitEye) return;
        var mergedAnchors = anchorsById || Object.create(null);
        if (youAnchor && curView && curView.you != null && !hasOwn(mergedAnchors, String(curView.you))) {
          mergedAnchors[String(curView.you)] = youAnchor;
        }
        try {
          // Pass real Canvas2D context `c` so Layer 5B Track 2/3 plugins receive a full standard context (W6-04-F1)
          eyeRig.renderOverlay(mergedAnchors, c);
        } catch (_) {
          /* isolate Layer 5B error so seats remain visible */
        }
      };

      if (BoardArt && typeof BoardArt.renderBoard === "function") {
        var bState = buildBoardState();
        try {
          lastBoardResult = BoardArt.renderBoard(ctx, bState, {
            geom: unifiedGeom,
            cameraOffset: cam,
            decoArt: DecoArt,
            portraitImage: portraitImage,
            avatarLoops: curAvatarLoops,
            phaseMs: Date.now(),
            reducedMotion: isReducedMotion(),
            excludeSelf: isDomYouActive(),
            dockSelfRect: lastYouDockRect,
            youDockRect: lastYouDockRect,
            externalAnchors: externalAnchors,
            drawEyeBase: drawEyeBaseFn,
            drawEyeRitualOverlay: drawEyeOverlayFn,
            drawEye: drawEyeBaseFn
          });
          // Ensure anchorsById[String(you)] is ALWAYS populated with 0px drift even if board_art lacks externalAnchors merge
          if (lastBoardResult && lastBoardResult.anchorsById && youAnchor && curView && curView.you != null) {
            var yk = String(curView.you);
            if (!hasOwn(lastBoardResult.anchorsById, yk)) {
              lastBoardResult.anchorsById[yk] = youAnchor;
            }
          }
        } catch (_) {
          ctx.fillStyle = PAL.ABYSS;
          ctx.fillRect(0, 0, width, height);
          if (eyeRig) {
            try {
              if (hasSplitEye) {
                eyeRig.renderBase(eyeCtxProxy, unifiedGeom, bState, nowMs);
                eyeRig.renderOverlay(buildCombinedAnchorsMap(), ctx);
              } else {
                eyeRig.render();
              }
            } catch (_e) {}
          }
        }
      } else {
        ctx.fillStyle = PAL.ABYSS;
        ctx.fillRect(0, 0, width, height);
        if (eyeRig) {
          try {
            if (hasSplitEye) {
              eyeRig.renderBase(eyeCtxProxy, unifiedGeom, null, nowMs);
              eyeRig.renderOverlay(buildCombinedAnchorsMap(), ctx);
            } else {
              eyeRig.render();
            }
          } catch (_) {}
        }
      }

      // Layer 6: MicroFX overlay (full-shell #olm-live-fx-overlay when mounted, else stage canvas)
      renderMicroFxLayer(cam);

      // Pick brackets & Hold overlay
      drawPickOverlays(ctx);
      drawHoldOverlay(ctx);
    }

    function stepFrame(ts) {
      if (destroyed) return;
      var dtMs = lastFrameTs ? clamp(ts - lastFrameTs, 0, 100) : 16;
      lastFrameTs = ts;
      // Sync live timer ratio, phase, current, you, and winner into eyeRig every frame
      syncEyeContext(Date.now());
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
      // Index seatMetrics strictly by String(id) — zero array-index coupling
      var metricsById = Object.create(null);
      if (lastBoardResult && Array.isArray(lastBoardResult.seatMetrics)) {
        for (var m = 0; m < lastBoardResult.seatMetrics.length; m++) {
          var sm = lastBoardResult.seatMetrics[m];
          if (sm && sm.id != null) metricsById[String(sm.id)] = sm;
        }
      }
      for (var i = 0; i < unifiedGeom.seats.length; i++) {
        var gs = unifiedGeom.seats[i];
        var smHit = metricsById[String(gs.id)];
        var box = (smHit && smHit.unionBbox) || gs.frameRect;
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

    function clearYouPickBinding() {
      if (typeof youPickCleanup === "function") {
        youPickCleanup();
        youPickCleanup = null;
      }
    }

    function bindYouPickIfLegal() {
      clearYouPickBinding();
      if (!activePick || !isDomYouActive()) return;
      var youId = curView.you;
      if (!activePick.legalSet[String(youId)]) return;
      var refs = resolveDockRefs();
      var el = refs.reliquaryEl;
      if (!el || typeof el.addEventListener !== "function") return;

      el.setAttribute("data-pick-legal", "true");
      el.setAttribute("data-pick-mode", activePick.mode || "item");

      var onEnter = function () {
        if (!activePick) return;
        if (activePick.hoverId !== youId) {
          activePick.hoverId = youId;
          if (activePick.allowAimGaze) syncEyeContext(Date.now());
          renderFrameSync();
        }
      };
      var onLeave = function () {
        if (!activePick) return;
        if (activePick.hoverId === youId) {
          activePick.hoverId = null;
          if (activePick.allowAimGaze) syncEyeContext(Date.now());
          renderFrameSync();
        }
      };
      var onDown = function (ev) {
        if (!activePick) return;
        if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
        var finish = activePick.resolve;
        activePick = null;
        canvas.style.cursor = "default";
        clearYouPickBinding();
        syncEyeContext(Date.now());
        renderFrameSync();
        finish(youId);
      };

      el.addEventListener("pointerenter", onEnter);
      el.addEventListener("pointerleave", onLeave);
      el.addEventListener("pointerdown", onDown);

      youPickCleanup = function () {
        el.removeEventListener("pointerenter", onEnter);
        el.removeEventListener("pointerleave", onLeave);
        el.removeEventListener("pointerdown", onDown);
        el.setAttribute("data-pick-legal", "false");
        el.removeAttribute("data-pick-mode");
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
        if (activePick.allowAimGaze) syncEyeContext(Date.now());
        renderFrameSync();
      }
    }

    function onPointerDown(ev) {
      var pt = canvasLocalCoords(ev);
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
        clearYouPickBinding();
        syncEyeContext(Date.now());
        renderFrameSync();
        finish(sid);
      }
    }

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);

    function attachDockResizeObserver() {
      if (dockResizeObserver) {
        try { dockResizeObserver.disconnect(); } catch (_) {}
        dockResizeObserver = null;
      }
      if (typeof ResizeObserver !== "function") return;
      var refs = resolveDockRefs();
      if (!refs.reliquaryEl && !refs.shellEl) return;
      dockResizeObserver = new ResizeObserver(function () {
        if (destroyed) return;
        refreshYouDockProjection();
        syncEyeContext(Date.now());
        renderFrameSync();
      });
      if (refs.reliquaryEl) dockResizeObserver.observe(refs.reliquaryEl);
      if (refs.shellEl) dockResizeObserver.observe(refs.shellEl);
    }

    // ---- Public BoardController API ----
    var ctrl = {
      canvas: canvas,
      mountEl: mountEl,

      setDockSelfRefs: function (refs) {
        if (destroyed) return;
        var r = refs || {};
        dockSelfRefs.reliquaryEl = r.reliquaryEl || null;
        dockSelfRefs.portraitEl = r.portraitEl || null;
        dockSelfRefs.pipsEl = r.pipsEl || null;
        dockSelfRefs.badgesEl = r.badgesEl || null;
        dockSelfRefs.fxOverlayCanvas = r.fxOverlayCanvas || null;
        dockSelfRefs.shellEl = r.shellEl || null;
        attachDockResizeObserver();
        rebuildGeometry();
        renderFrameSync();
      },

      setActiveSpeaker: function (seatId) {
        activeSpeakerSeat = seatId != null ? seatId : null;
        syncEyeContext(Date.now());
      },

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

      render: function (view, roster, portraits, avatarLoops) {
        if (destroyed) return;
        curView = view || curView;
        if (roster !== undefined) curRoster = roster;
        if (portraits !== undefined) curPortraits = portraits;
        if (avatarLoops !== undefined) curAvatarLoops = avatarLoops;
        latchPhaseTimer(curView);
        rebuildGeometry();
        renderFrameSync();
      },

      triggerEyeRitual: function (type, payload) {
        if (destroyed || !eyeRig || !type) return null;
        var key = String(type).trim().toUpperCase();
        var canonical = PERMITTED_RITUALS[key];
        // Strictly ignore any Rite (VISION/DRAGNET/INQUEST/WARRANT/SEIZE/HANDLER) or unknown type
        if (!canonical) return null;
        refreshYouDockProjection();
        syncEyeContext(Date.now());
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
        syncEyeContext(Date.now());
        renderFrameSync();
      },

      spawnMicroFX: function (type, fxOpts) {
        if (destroyed || !microFx || !type) return null;
        var o = Object.assign({}, fxOpts || {});
        // Strict canonical String(seatId) lookup — zero array-index fallbacks, fail closed on miss
        if (o.seatId != null) {
          var anchorsMap = buildCombinedAnchorsMap();
          var seatKey = String(o.seatId);
          var anchor = hasOwn(anchorsMap, seatKey) ? anchorsMap[seatKey] : null;
          if (!anchor) return null;

          var fxType = String(type).trim().toLowerCase();
          if (fxType === "pip_shatter" || fxType === "pip_forge") {
            var pipsArr = Array.isArray(anchor.pipCenters) ? anchor.pipCenters : [];
            var pipIdx = (typeof o.pipIndex === "number" && pipsArr.length > 0)
              ? clamp(toInt(o.pipIndex), 0, pipsArr.length - 1)
              : 0;
            var pipPt = pipsArr[pipIdx] || anchor.pipAnchor || anchor.center;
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
            var slotsArr = Array.isArray(anchor.badgeSlots) ? anchor.badgeSlots : [];
            var slotIdx = (typeof o.badgeSlot === "number" && slotsArr.length > 0)
              ? clamp(toInt(o.badgeSlot), 0, slotsArr.length - 1)
              : 0;
            var slot = slotsArr[slotIdx] || null;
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
            allowAimGaze: m === "shoot",
            hoverId: null,
            label: po.label || po.note || "",
            resolve: resolve
          };
          bindYouPickIfLegal();
          syncEyeContext(Date.now());
          renderFrameSync();
        });
      },

      cancelPick: function () {
        clearYouPickBinding();
        if (!activePick) return;
        var finish = activePick.resolve;
        activePick = null;
        canvas.style.cursor = "default";
        syncEyeContext(Date.now());
        renderFrameSync();
        finish(null);
      },

      setHold: function (holdObj, coldVote, onReadyToggle) {
        if (!holdObj) {
          holdState = null;
          frozenRemainingMs = null;
        } else {
          frozenRemainingMs = computeTimerSnapshot(Date.now()).remainingMs;
          holdState = {
            holdObj: holdObj,
            coldVote: Boolean(coldVote),
            onReadyToggle: onReadyToggle || null,
            secs: holdState ? holdState.secs : null,
            readyRect: null
          };
        }
        syncEyeContext(Date.now());
        renderFrameSync();
      },

      holdTick: function (secs) {
        if (!holdState) return;
        holdState.secs = secs;
        renderFrameSync();
      },

      resumeBeat: function () {
        holdState = null;
        frozenRemainingMs = null;
        syncEyeContext(Date.now());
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

          // When targeting YOU and YOU is in the bottom-left DOM dock, return its exact client rect
          if (targetId != null && curView && curView.you != null && String(targetId) === String(curView.you) && isDomYouActive()) {
            var refs = resolveDockRefs();
            if (refs.reliquaryEl && typeof refs.reliquaryEl.getBoundingClientRect === "function") {
              var dr = refs.reliquaryEl.getBoundingClientRect();
              return { x: dr.left, y: dr.top, w: dr.width, h: dr.height };
            }
          }

          if (targetId == null) return null;
          var targetKey = String(targetId);
          for (var i = 0; i < unifiedGeom.seats.length; i++) {
            var gs = unifiedGeom.seats[i];
            if (String(gs.id) === targetKey) {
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

      getAnchorsById: function () {
        return buildCombinedAnchorsMap();
      },

      getAnchors: function () {
        return buildCombinedAnchorsMap();
      },

      getYouDockRect: function () {
        refreshYouDockProjection();
        return lastYouDockRect;
      },

      getLastBoardResult: function () { return lastBoardResult; },
      getEyeRig: function () { return eyeRig; },
      getMicroFX: function () { return microFx; },
      getGeometry: function () { return unifiedGeom; },

      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        ctrl.cancelPick();
        clearYouPickBinding();
        if (dockResizeObserver) {
          try { dockResizeObserver.disconnect(); } catch (_) {}
          dockResizeObserver = null;
        }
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

    // Read-only E2E inspection hook (non-breaking, zero production side-effects)
    if (root) {
      root.__OLM_DEBUG__ = Object.freeze({
        getAnchorsById: function () { return ctrl.getAnchorsById(); },
        getYouDockRect: function () { return ctrl.getYouDockRect(); },
        getGeometry: function () { return unifiedGeom; },
        getEyeContext: function () { return lastEyeContextSnapshot ? Object.freeze(Object.assign({}, lastEyeContextSnapshot)) : null; },
        getScene: function () { return ctrl; }
      });
    }

    attachDockResizeObserver();
    rebuildGeometry();
    renderFrameSync();

    if (typeof requestAnimationFrame === "function") {
      rafId = requestAnimationFrame(stepFrame);
    }

    if (root) root.__scene = ctrl;
    return ctrl;
  }

  var SCENE = Object.freeze({
    VERSION: "3.1.0-track1-w3-05",
    PERMITTED_RITUALS: PERMITTED_RITUALS,
    create: create,
    buildUnifiedBoardGeom: buildUnifiedBoardGeom,
    buildYouDomAnchor: buildYouDomAnchor
  });

  if (root) root.SCENE = SCENE;
  if (typeof module === "object" && module.exports) module.exports = SCENE;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
