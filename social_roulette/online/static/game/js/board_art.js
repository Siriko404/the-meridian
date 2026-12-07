/* ============================================================================
 * ONE LAST MERCY — Phase 2D Unified Board Art Engine (board_art.js)
 * Global: window.OLMBoardArt | CommonJS: module.exports
 * Zero dependencies · file://-safe UMD/IIFE · Strict 7-Token 1-Bit Palette
 *
 * Constitution:
 *   - Exact integer pixel coordinates (Math.round(v) | 0)
 *   - Untinted exact integer-scaled JJ99 Noir portraits (36 / 72 / 108) via DecoArt.Assets
 *   - >= 2px #000000 inner mat on all reliquaries
 *   - ZERO globalAlpha < 1, ZERO fa: 0.5, ZERO raw unsanitized icon spritesheets
 *   - ZERO warm/gold colors, ZERO Bayer wallpaper noise, ZERO chamber hints
 * ============================================================================ */
(function (root, factory) {
  "use strict";
  var deco = (typeof root !== "undefined" && root && root.DecoArt) ? root.DecoArt : null;
  var api = factory(deco, root);
  if (typeof module === "object" && module && module.exports) {
    module.exports = api;
  }
  if (typeof root !== "undefined" && root) {
    root.OLMBoardArt = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (DecoArtRef, hostRoot) {
  "use strict";

  var _sandboxRoot = { DecoArt: DecoArtRef || (hostRoot && hostRoot.DecoArt) || null };

  // === PART 1: GEOMETRY, SEAT NORMALIZATION & SANCTUM TABLE ===
  var _sanctum = (function (window, globalThis) {
    var module = { exports: {} };
    var exports = module.exports;
/* ============================================================================
 * One Last Mercy — Phase 2D Part 1: Geometry, Seat Normalization & Sanctum Table
 * Module: part_sanctum.js (CommonJS + Browser UMD/IIFE helper)
 * Exports:
 *   - PALETTE, RGBA, DIMENSIONS, BADGE_PRIORITY, DEFAULT_CODENAMES
 *   - normalizePhase, deriveTeamsActive
 *   - computeTableGeometry(width, height, seatCount, opts)
 *   - normalizeSeat(rawSeat, idx, state)
 *   - drawSanctumTable(ctx, geom, state)
 *
 * Constitution:
 *   - Strictly integer pixel coordinates (Math.round(v) | 0)
 *   - Zero fractional alpha (globalAlpha === 1), zero ctx.stroke/arc/ellipse/fillText
 *   - Frozen 7-token palette (#000000, #FFFFFF, #444444, #555555, #666666, #888888, #C8102E)
 *   - Zero warm/gold colors, zero Bayer wallpaper noise, zero chamber/revolver motifs
 *   - All 6 Wave 3 Critique fixes (w3_critique_sanctum_layout.md) applied
 * ============================================================================ */
(function (root, factory) {
  "use strict";
  var deco = (typeof root !== "undefined" && root && root.DecoArt) ? root.DecoArt : null;
  var api = factory(deco);
  if (typeof module === "object" && module && module.exports) {
    module.exports = api;
  }
  if (typeof root !== "undefined" && root) {
    root.OLMBoardPartSanctum = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (DecoArtRef) {
  "use strict";

  var PALETTE = Object.freeze({
    ABYSS:     "#000000",
    STARK:     "#FFFFFF",
    ASH_DARK:  "#444444",
    ASH_SLATE: "#555555",
    ASH_MID:   "#666666",
    ASH_LIGHT: "#888888",
    ARTERIAL:  "#C8102E"
  });

  var RGBA = Object.freeze({
    ABYSS:     Object.freeze([0, 0, 0, 255]),
    STARK:     Object.freeze([255, 255, 255, 255]),
    ASH_DARK:  Object.freeze([68, 68, 68, 255]),
    ASH_SLATE: Object.freeze([85, 85, 85, 255]),
    ASH_MID:   Object.freeze([102, 102, 102, 255]),
    ASH_LIGHT: Object.freeze([136, 136, 136, 255]),
    ARTERIAL:  Object.freeze([200, 16, 46, 255])
  });

  var DIMENSIONS = Object.freeze({
    1: Object.freeze({
      scale: 1, pSize: 36, wellPad: 2, wellSize: 40, frameThick: 4, relW: 48,
      npGap: 2, npH: 11, fontScale: 1, spireH: 6, diademGap: 3, diademW: 20, diademH: 7,
      brkGap: 3, brkArm: 7, fallArm: 7, fadeArm: 4, ffaBreak: 3
    }),
    2: Object.freeze({
      scale: 2, pSize: 72, wellPad: 2, wellSize: 76, frameThick: 4, relW: 84,
      npGap: 2, npH: 16, fontScale: 2, spireH: 6, diademGap: 3, diademW: 20, diademH: 7,
      brkGap: 4, brkArm: 10, fallArm: 11, fadeArm: 6, ffaBreak: 4
    }),
    3: Object.freeze({
      scale: 3, pSize: 108, wellPad: 3, wellSize: 114, frameThick: 4, relW: 122,
      npGap: 3, npH: 18, fontScale: 2, spireH: 8, diademGap: 4, diademW: 40, diademH: 14,
      brkGap: 5, brkArm: 14, fallArm: 15, fadeArm: 8, ffaBreak: 5
    })
  });

  var BADGE_PRIORITY = Object.freeze(["AIMING", "BLEEDING", "SWORN", "TAXED", "SHADE"]);

  var BADGE_ALIAS = Object.freeze({
    AIMING:       "AIMING",
    TARGETED:     "AIMING",
    BLEEDING:     "BLEEDING",
    VENOM:        "BLEEDING",
    POISONED:     "BLEEDING",
    SWORN:        "SWORN",
    OATH:         "SWORN",
    PROTECTED:    "SWORN",
    TAXED:        "TAXED",
    TOLL:         "TAXED",
    SHAKEN:       "TAXED",
    SHADE:        "SHADE",
    DISCONNECTED: "SHADE",
    BOT:          "SHADE"
  });

  var DEFAULT_CODENAMES = Object.freeze([
    "V.K.", "C.W.", "A.K.", "M.D.", "J.L.", "W.N.",
    "T.B.", "R.S.", "O.P.", "M.T.", "E.V.", "H.S."
  ]);

  /* Exact 23x23 Desktop Monumental Ziggurat Pier (03_sanctum_table_spec.md §5.3A) */
  var PIER_DESKTOP_23 = Object.freeze([
    "#######################",
    "#######################",
    "##.....................",
    "##.....................",
    "##.....................",
    "##...#############:::::",
    "##...#::::::::::::.....",
    "##...#:................",
    "##...#:................",
    "##...#:................",
    "##...#:...######:......",
    "##...#:...#............",
    "##...#:...#............",
    "##...#:...#..:::.......",
    "##...#:...#..:#:.......",
    "##...#:...#..:::.......",
    "##...#:...:............",
    "##...#:................",
    "##...:.................",
    "##...:.................",
    "##...:.................",
    "##...:.................",
    "##...:................."
  ]);

  /* Exact 13x13 Mobile Compact Ziggurat Pier (03_sanctum_table_spec.md §5.3B) */
  var PIER_MOBILE_13 = Object.freeze([
    ".############",
    "##...........",
    "#............",
    "#..#######:::",
    "#..#.........",
    "#..#.........",
    "#..#..#::....",
    "#..#..:.:....",
    "#..#..:::....",
    "#..#.........",
    "#..:.........",
    "#..:.........",
    "#..:........."
  ]);

  /* Mobile 5p optical pentagon angles (07_layout_nonoverlap_proof.md §1.1 & §6.1) */
  var MOBILE_5P_ANGLES_DEG = Object.freeze([-90, -28, 54, 126, 208]);

  function toInt(v) {
    return Math.round(Number(v) || 0) | 0;
  }

  function getDecoArt() {
    if (DecoArtRef) return DecoArtRef;
    if (typeof globalThis !== "undefined" && globalThis.DecoArt) return globalThis.DecoArt;
    if (typeof window !== "undefined" && window.DecoArt) return window.DecoArt;
    return null;
  }

  /* ---- Phase & Team Derivation ---- */
  function normalizePhase(rawPhase) {
    var s = String(rawPhase || "TALK").trim().toUpperCase();
    if (s === "TALK") return "TALK";
    if (s === "DECISION" || s === "DECIDE") return "DECIDE";
    if (s === "TAX" || s === "TOLL") return "TAX";
    if (s === "AIMING") return "AIMING";
    if (s === "LOBBY") return "LOBBY";
    if (s === "WINNER") return "WINNER";
    return "TALK";
  }

  function countLiving(state) {
    if (!state) return 5;
    if (typeof state.livingCount === "number") return state.livingCount | 0;
    var arr = state.seats || state.players;
    if (!Array.isArray(arr) || arr.length === 0) return 5;
    var n = 0;
    for (var i = 0; i < arr.length; i++) {
      var p = arr[i];
      if (!p) continue;
      var g = (p.grace != null) ? p.grace : ((p.lives != null) ? p.lives : ((p.cover != null) ? p.cover : 3));
      if (p.alive !== false && !p.claimed && !p.dead && g > 0) n++;
    }
    return n;
  }

  function deriveTeamsActive(state) {
    if (!state) return true;
    if (state.teamsActive === false || state.teams_active === false) return false;
    var liv = countLiving(state);
    if (liv <= 2) return false;
    return true;
  }

  /* ---- 1. computeTableGeometry(width, height, seatCount, opts) ---- */
  function computeTableGeometry(width, height, seatCount, opts) {
    opts = opts || {};
    var W = Math.max(240, toInt(width || 1280));
    var H = Math.max(320, toInt(height || 800));
    var n = Math.max(2, Math.min(12, toInt(seatCount != null ? seatCount : 5)));
    var mode = opts.mode || (W >= 768 ? "desktop" : "mobile");
    var isDesktop = (mode === "desktop");

    var baseW = isDesktop ? 1280 : 390;
    var baseH = isDesktop ? 800 : 844;
    var sxRatio = W / baseW;
    var syRatio = H / baseH;

    var baseFrame, innerOff, pierSize, baseSafe, baseCx, baseCy;
    var baseRingRx, baseRingRy, baseEyeRx, baseEyeRy;
    var eyeMargin, moat, scale, pipMode, badgePitch, showPilasters;

    if (isDesktop) {
      baseFrame = { x: 16, y: 12, w: 1248, h: 776 };
      innerOff = 5;
      pierSize = 23;
      baseSafe = { x: 22, y: 58, w: 1236, h: 626 };
      baseCx = 640;
      baseCy = 378;
      eyeMargin = 14;
      moat = 6;
      pipMode = "vertical_right";
      showPilasters = (opts.showPilasters !== undefined) ? Boolean(opts.showPilasters) : (W >= 1024);

      if (n <= 6) {
        baseRingRx = 360; baseRingRy = 210;
        baseEyeRx = 148;  baseEyeRy = 88;
        scale = 2; badgePitch = 12;
      } else if (n <= 8) {
        baseRingRx = 410; baseRingRy = 224;
        baseEyeRx = 140;  baseEyeRy = 84;
        scale = 2; badgePitch = 12;
      } else {
        baseRingRx = 446; baseRingRy = 232;
        baseEyeRx = 140;  baseEyeRy = 84;
        scale = 1; badgePitch = 11;
      }
    } else {
      baseFrame = { x: 6, y: 6, w: 378, h: 832 };
      innerOff = 3;
      pierSize = 13;
      baseSafe = { x: 10, y: 54, w: 370, h: 658 };
      showPilasters = Boolean(opts.showPilasters === true);

      if (n <= 6) {
        /* Reconciled Mobile 5p from 07_layout_nonoverlap_proof.md + Critique Fix #2 */
        baseCx = 195; baseCy = 408;
        baseRingRx = 141; baseRingRy = 248;
        baseEyeRx = 90;   baseEyeRy = 56;
        eyeMargin = 8;
        moat = 2;
        scale = 2;
        pipMode = "vertical_right";
        badgePitch = 12;
      } else if (n <= 8) {
        baseCx = 195; baseCy = 396;
        baseRingRx = 142; baseRingRy = 232;
        baseEyeRx = 76;   baseEyeRy = 48;
        eyeMargin = 10;
        moat = 4;
        scale = 1;
        pipMode = "bottom_rail";
        badgePitch = 11;
      } else {
        /* Reconciled Mobile 12p from 07_layout_nonoverlap_proof.md §2.1 & §6.1 */
        baseCx = 195; baseCy = 386;
        baseRingRx = 144; baseRingRy = 248;
        baseEyeRx = 76;   baseEyeRy = 48;
        eyeMargin = 10;
        moat = 4;
        scale = 1;
        pipMode = "bottom_rail";
        badgePitch = 11;
      }
    }

    if (opts.scale === 1 || opts.scale === 2 || opts.scale === 3) {
      scale = opts.scale;
    }
    if (opts.pipMode === "vertical_right" || opts.pipMode === "bottom_rail") {
      pipMode = opts.pipMode;
    }
    if (opts.eyeMargin != null) eyeMargin = toInt(opts.eyeMargin);
    if (opts.moat != null) moat = toInt(opts.moat);

    var frame = opts.frame ? {
      x: toInt(opts.frame.x),
      y: toInt(opts.frame.y),
      w: toInt(opts.frame.w),
      h: toInt(opts.frame.h)
    } : {
      x: toInt(baseFrame.x * sxRatio),
      y: toInt(baseFrame.y * syRatio),
      w: toInt(baseFrame.w * sxRatio),
      h: toInt(baseFrame.h * syRatio)
    };

    var safeTop = (opts.topSafeY != null) ? toInt(opts.topSafeY) : toInt(baseSafe.y * syRatio);
    var safeBot = (opts.bottomSafeY != null) ? toInt(opts.bottomSafeY) : toInt((baseSafe.y + baseSafe.h) * syRatio);
    var safeX = frame.x + innerOff + 1;
    var safeW = frame.w - (innerOff + 1) * 2;
    var safeRect = {
      x: safeX,
      y: safeTop,
      w: safeW,
      h: Math.max(64, safeBot - safeTop)
    };

    var cx = (opts.cx != null) ? toInt(opts.cx) : toInt(baseCx * sxRatio);
    var cy = (opts.cy != null) ? toInt(opts.cy) : toInt(baseCy * syRatio);
    var ringRx = (opts.ringRx != null) ? toInt(opts.ringRx) : toInt(baseRingRx * sxRatio);
    var ringRy = (opts.ringRy != null) ? toInt(opts.ringRy) : toInt(baseRingRy * syRatio);
    var eyeRx = (opts.eyeRx != null) ? toInt(opts.eyeRx) : toInt(baseEyeRx * sxRatio);
    var eyeRy = (opts.eyeRy != null) ? toInt(opts.eyeRy) : toInt(baseEyeRy * syRatio);

    var dim = DIMENSIONS[scale] || DIMENSIONS[1];
    var relW = dim.relW;
    var halfRel = relW >> 1;
    var brkTotal = dim.brkGap + 1; // Includes 1px stepped outer ear (Critique Fix #2)

    var excludeSelf = Boolean(opts.excludeSelf);
    var southGapRad = excludeSelf ? (n <= 5 ? 0.56 : (n <= 7 ? 0.42 : 0.30)) : 0;
    var seats = [];
    for (var i = 0; i < n; i++) {
      var angleRad;
      if (excludeSelf) {
        var tStartArc = Math.PI / 2 + southGapRad;
        var tSpanArc = Math.PI * 2 - 2 * southGapRad;
        angleRad = n <= 1 ? -Math.PI / 2 : (tStartArc + (i * tSpanArc) / (n - 1));
      } else if (!isDesktop && n === 5 && !opts.regularAngles) {
        angleRad = (MOBILE_5P_ANGLES_DEG[i] * Math.PI) / 180;
      } else {
        angleRad = -Math.PI / 2 + i * ((Math.PI * 2) / n);
      }

      var sx = toInt(cx + ringRx * Math.cos(angleRad));
      var sy = toInt(cy + ringRy * Math.sin(angleRad));
      var rx = sx - halfRel;
      var ry = sy - halfRel;

      var frameRect = { x: rx, y: ry, w: relW, h: relW };
      var wellRect = { x: rx + dim.frameThick, y: ry + dim.frameThick, w: dim.wellSize, h: dim.wellSize };
      var portraitRect = {
        x: wellRect.x + dim.wellPad,
        y: wellRect.y + dim.wellPad,
        w: dim.pSize,
        h: dim.pSize
      };
      var npY0 = ry + relW + dim.npGap;
      var npY1 = npY0 + dim.npH;
      var nameplateRect = { x: rx, y: npY0, w: relW, h: dim.npH };
      var fadingY1 = npY1 + 2;

      /* Active / Targeting bracket rect (base frame + brkGap; 1px stepped ear extends to bx0..bx1) */
      var bx0 = rx - brkTotal;
      var by0 = ry - brkTotal;
      var bx1 = rx + relW + brkTotal;
      var by1 = ry + relW + brkTotal;
      var activeBracketRect = { x: rx - dim.brkGap, y: ry - dim.brkGap, w: relW + dim.brkGap * 2, h: relW + dim.brkGap * 2 };

      /* Crown + Active Sunburst Diadem */
      var diademY0 = ry - dim.spireH - dim.diademGap - dim.diademH;
      var crownRect = {
        x: sx - (dim.diademW >> 1),
        y: diademY0,
        w: dim.diademW,
        h: dim.diademH
      };

      /* Grace Pips Bounding Box (5/5 + halo + 1px obsidian moat; Mobile 12p bottom halo disabled per Fix #5) */
      var pipBox;
      if (pipMode === "vertical_right") {
        var pipX0 = bx1 + 2;
        var pipY0 = toInt(ry + (relW - 53) / 2);
        pipBox = {
          x0: pipX0 - 1,
          y0: pipY0 - 4,
          x1: pipX0 + 8,
          y1: pipY0 + 54,
          x: pipX0 - 1,
          y: pipY0 - 4,
          w: 9,
          h: 58
        };
      } else {
        var railX0 = toInt(rx + (relW - 33) / 2);
        var railY0 = npY1 + 3;
        pipBox = {
          x0: railX0 - 3,
          y0: railY0 - 1,
          x1: railX0 + 36,
          y1: railY0 + 8,
          x: railX0 - 3,
          y: railY0 - 1,
          w: 39,
          h: 9
        };
      }

      /* Single Left Status Badge Rail (all 5 simultaneous 11x11px halo badges) */
      var badgeX0 = bx0 - 13;
      var badgeX1 = bx0 - 2;
      var badgeY0 = ry;
      var badgeY1 = ry + 4 * badgePitch + 11;
      var badgeBox = {
        x0: badgeX0,
        y0: badgeY0,
        x1: badgeX1,
        y1: badgeY1,
        x: badgeX0,
        y: badgeY0,
        w: 11,
        h: badgeY1 - badgeY0
      };

      /* Asymmetric worst-case outerBbox (Critique Fix #1) */
      var ox0 = Math.min(bx0, badgeBox.x0, pipBox.x0);
      var oy0 = Math.min(crownRect.y, pipBox.y0, by0);
      var ox1 = Math.max(bx1, pipBox.x1, rx + relW);
      var oy1 = Math.max(fadingY1, pipBox.y1, badgeBox.y1);
      var outerBbox = {
        x0: ox0,
        y0: oy0,
        x1: ox1,
        y1: oy1,
        x: ox0,
        y: oy0,
        w: ox1 - ox0,
        h: oy1 - oy0
      };

      /* Subcomponent AABBs for exact Pass P6/P7 ray-exit (Critique Fix #2) */
      var subBoxes = [
        { x0: frameRect.x, y0: frameRect.y, x1: frameRect.x + frameRect.w, y1: frameRect.y + frameRect.h },
        { x0: bx0, y0: by0, x1: bx1, y1: by1 },
        { x0: nameplateRect.x, y0: nameplateRect.y, x1: nameplateRect.x + nameplateRect.w, y1: fadingY1 },
        { x0: badgeBox.x0, y0: badgeBox.y0, x1: badgeBox.x1, y1: badgeBox.y1 },
        { x0: pipBox.x0, y0: pipBox.y0, x1: pipBox.x1, y1: pipBox.y1 }
      ];

      var seatId = (opts.order && Array.isArray(opts.order) && opts.order[i] !== undefined)
        ? opts.order[i]
        : i;

      seats.push({
        index: i,
        id: seatId,
        angle: angleRad,
        cx: sx,
        cy: sy,
        x: rx,
        y: ry,
        frameX: rx,
        frameY: ry,
        w: relW,
        h: relW + dim.npGap + dim.npH,
        scale: scale,
        pipMode: pipMode,
        badgePitch: badgePitch,
        compact: (pipMode === "bottom_rail"),
        viewportW: W,
        viewportH: H,
        safeRect: safeRect,
        frameRect: frameRect,
        wellRect: wellRect,
        portraitRect: portraitRect,
        nameplateRect: nameplateRect,
        crownRect: crownRect,
        activeBracketRect: activeBracketRect,
        pipBox: pipBox,
        badgeBox: badgeBox,
        outerBbox: outerBbox,
        outerRect: outerBbox,
        bbox: outerBbox,
        subBoxes: subBoxes,
        isActive: false,
        alive: true,
        shade: false
      });
    }

    return {
      width: W,
      height: H,
      mode: mode,
      seatCount: n,
      excludeSelf: excludeSelf,
      southGapRad: southGapRad,
      frame: frame,
      innerOff: innerOff,
      pierSize: pierSize,
      safeRect: safeRect,
      cx: cx,
      cy: cy,
      ringRx: ringRx,
      ringRy: ringRy,
      eyeRx: eyeRx,
      eyeRy: eyeRy,
      eyeRadius: Math.max(eyeRx, eyeRy),
      eyeMargin: eyeMargin,
      moat: moat,
      scale: scale,
      pipMode: pipMode,
      badgePitch: badgePitch,
      showPilasters: showPilasters,
      /* Relocated Mobile scanChip safe rect (Critique Fix #5: clear of Seat 6 y1=682 & 5p y1=671) */
      scanChipRect: isDesktop
        ? { x: cx - 79, y: safeRect.y + safeRect.h + 4, w: 158, h: 20 }
        : { x: cx - 79, y: 686, w: 158, h: 20 },
      seats: seats
    };
  }

  /* ---- 2. normalizeSeat(rawSeat, idx, state) ---- */
  function normalizeSeat(rawSeat, idx, state) {
    rawSeat = rawSeat || {};
    var i = (idx != null ? idx : 0) | 0;
    var id = (rawSeat.id !== undefined && rawSeat.id !== null) ? rawSeat.id : i;

    /* Portrait index (0..11) */
    var pRaw = (rawSeat.portraitIndex != null) ? rawSeat.portraitIndex
      : (rawSeat.portrait != null) ? rawSeat.portrait
      : (rawSeat.portraitIdx != null) ? rawSeat.portraitIdx
      : (state && state.portraits && state.portraits[id] != null) ? state.portraits[id]
      : (state && state.portraits && state.portraits[String(id)] != null) ? state.portraits[String(id)]
      : i;
    var portraitIndex = (((Number(pRaw) | 0) % 12) + 12) % 12;

    /* Initials (max 5 chars uppercase) */
    var rawName = (rawSeat.initials != null && String(rawSeat.initials).trim() !== "") ? rawSeat.initials
      : (rawSeat.name != null && String(rawSeat.name).trim() !== "") ? rawSeat.name
      : (state && state.roster && state.roster[id] != null) ? state.roster[id]
      : (state && state.roster && state.roster[String(id)] != null) ? state.roster[String(id)]
      : DEFAULT_CODENAMES[(((Number(id) | 0) % 12) + 12) % 12];
    var initials = String(rawName).trim().toUpperCase().slice(0, 5);

    /* Grace / Cover / Lives (Wave 8 GAP-1 fix: safe NaN / ±Infinity handling) */
    var maxGrace = Math.max(1, (rawSeat.maxGrace != null && Number.isFinite(Number(rawSeat.maxGrace))) ? (Math.round(Number(rawSeat.maxGrace)) | 0) : 5);
    var explicitDead = Boolean(rawSeat.alive === false || rawSeat.claimed || rawSeat.dead);
    var defaultGrace = explicitDead ? 0 : Math.min(3, maxGrace);
    var gRaw = (rawSeat.grace != null) ? rawSeat.grace
      : (rawSeat.lives != null) ? rawSeat.lives
      : (rawSeat.cover != null) ? rawSeat.cover
      : (rawSeat.hp != null) ? rawSeat.hp
      : defaultGrace;
    var gNum = Number(gRaw);
    var grace;
    if (gNum === Infinity) grace = maxGrace;
    else if (gNum === -Infinity) grace = 0;
    else if (Number.isNaN(gNum)) grace = defaultGrace;
    else grace = Math.max(0, Math.min(maxGrace, Math.round(gNum) | 0));

    /* Claimed / Alive */
    var claimed = Boolean(rawSeat.claimed || rawSeat.dead || rawSeat.alive === false || grace <= 0);
    var alive = !claimed;
    if (claimed) grace = 0;

    /* Shade / Disconnected */
    var inHoldMissing = Boolean(
      state && state.hold && Array.isArray(state.hold.missing) && state.hold.missing.indexOf(id) !== -1
    );
    var shade = Boolean(
      rawSeat.shade || rawSeat.isShade || rawSeat.disconnected || rawSeat.connected === false || inHoldMissing
    );

    /* Team / Side / FFA */
    var rawSide = String(rawSeat.team || rawSeat.side || "RED").trim().toUpperCase();
    var isSinner = (rawSide === "BLUE" || rawSide === "SINNER" || rawSide === "SINNERS");
    var teamsActive = state ? deriveTeamsActive(state) : true;
    var isFfa = Boolean(rawSeat.ffa || rawSeat.isFfa || rawSide === "FFA" || !teamsActive);
    var team = isSinner ? "BLUE" : "RED";
    var side = isFfa ? "FFA" : (isSinner ? "SINNER" : "SAINT");

    /* Active Turn */
    var active;
    if (rawSeat.active != null) active = Boolean(rawSeat.active);
    else if (rawSeat.isActiveTurn != null) active = Boolean(rawSeat.isActiveTurn);
    else if (rawSeat.isTurn != null) active = Boolean(rawSeat.isTurn);
    else {
      active = Boolean(
        alive && state && state.winner == null &&
        (state.activeSeatId === id || state.current === id)
      );
    }
    if (claimed || shade) active = false;

    /* Fading, Selected, Aiming, LethalTarget */
    var fading = Boolean(alive && !shade && grace >= 1 && grace <= 2);
    var selected = Boolean(rawSeat.selected && !shade);
    var phaseNorm = normalizePhase(state && state.phase);
    var lethalTarget = Boolean(
      !shade && (rawSeat.lethalTarget || rawSeat.isAimingTarget || (rawSeat.aiming && !active))
    );
    var aiming = Boolean(
      !shade && (rawSeat.aiming || rawSeat.isAimingTarget || (active && phaseNorm === "AIMING"))
    );

    /* Tactical Status Badges (deduplicated & priority-sorted) */
    var statusSet = Object.create(null);
    var explicitList = [];
    if (Array.isArray(rawSeat.badges)) explicitList = explicitList.concat(rawSeat.badges);
    if (Array.isArray(rawSeat.statuses)) explicitList = explicitList.concat(rawSeat.statuses);
    for (var b = 0; b < explicitList.length; b++) {
      var mapped = BADGE_ALIAS[String(explicitList[b] || "").trim().toUpperCase()];
      if (mapped) statusSet[mapped] = true;
    }

    var bleeding = Boolean(rawSeat.bleeding || rawSeat.venom || rawSeat.poisoned || rawSeat.poison_by != null);
    var sworn = Boolean(
      rawSeat.sworn || rawSeat.protected || rawSeat.oath ||
      (Array.isArray(rawSeat.immune_from) && rawSeat.immune_from.length > 0)
    );
    var taxed = Boolean(rawSeat.taxed || rawSeat.shaken || rawSeat.toll);

    if (aiming) statusSet.AIMING = true;
    if (bleeding) statusSet.BLEEDING = true;
    if (sworn) statusSet.SWORN = true;
    if (taxed) statusSet.TAXED = true;
    if (shade || rawSeat.isBot) statusSet.SHADE = true;

    /* Wave 8 GAP-2 fix: CLAIMED (FALLEN) suppresses ALL status badges including SHADE for 100% metadata/render parity */
    if (claimed) {
      delete statusSet.AIMING;
      delete statusSet.BLEEDING;
      delete statusSet.SWORN;
      delete statusSet.TAXED;
      delete statusSet.SHADE;
    } else if (shade) {
      /* Phase 3 SHADE Lock Law: disconnected SHADE seats emit ONLY #666666 SHADE badge (0% #FFF/#C8102E) */
      delete statusSet.AIMING;
      delete statusSet.BLEEDING;
      delete statusSet.SWORN;
      delete statusSet.TAXED;
      statusSet.SHADE = true;
    }

    var statuses = [];
    for (var k = 0; k < BADGE_PRIORITY.length; k++) {
      if (statusSet[BADGE_PRIORITY[k]]) statuses.push(BADGE_PRIORITY[k]);
    }

    /* Deterministic State 1-7 Base Architecture */
    var resolvedBase = claimed ? "FALLEN"
      : shade ? "SHADE"
      : isFfa ? "FFA"
      : (team === "BLUE") ? "SINNER"
      : "SAINT";

    var callout = rawSeat.callout || (state && state.callouts && state.callouts[id]) || null;

    return {
      id: id,
      index: i,
      portraitIndex: portraitIndex,
      initials: initials,
      grace: grace,
      maxGrace: maxGrace,
      alive: alive,
      claimed: claimed,
      shade: shade,
      disconnected: shade,
      team: team,
      side: side,
      isFfa: isFfa,
      active: active,
      isActiveTurn: active,
      isLocal: Boolean(rawSeat.isLocal != null ? rawSeat.isLocal : (state && state.you != null && (id === state.you || String(id) === String(state.you)))),
      fading: fading,
      selected: selected,
      lethalTarget: lethalTarget,
      aiming: aiming,
      bleeding: bleeding,
      sworn: sworn,
      taxed: taxed,
      statuses: statuses,
      resolvedBase: resolvedBase,
      callout: callout,
      immune_from: Array.isArray(rawSeat.immune_from) ? rawSeat.immune_from.slice() : [],
      poison_by: (rawSeat.poison_by != null) ? rawSeat.poison_by : null
    };
  }

  /* ---- Integer Pixel Drawing Helpers (Zero AA, Zero ctx.stroke) ---- */
  function fillPx(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
  }

  function drawBresenhamLine(ctx, x0, y0, x1, y1, color, dottedGap, skipFn) {
    x0 = toInt(x0); y0 = toInt(y0);
    x1 = toInt(x1); y1 = toInt(y1);
    var dx = Math.abs(x1 - x0);
    var dy = Math.abs(y1 - y0);
    var sx = x0 < x1 ? 1 : -1;
    var sy = y0 < y1 ? 1 : -1;
    var err = dx - dy;
    var step = 0;
    var stride = (dottedGap && dottedGap > 0) ? (dottedGap + 1) : 1;
    ctx.fillStyle = color;
    while (true) {
      if ((step % stride) === 0 && (!skipFn || !skipFn(x0, y0))) {
        ctx.fillRect(x0, y0, 1, 1);
      }
      if (x0 === x1 && y0 === y1) break;
      var e2 = err * 2;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx)  { err += dx; y0 += sy; }
      step++;
    }
  }

  function drawHollowDiamond(ctx, cx, cy, halfR, ringColor, centerColor) {
    cx = toInt(cx); cy = toInt(cy); halfR = toInt(halfR);
    ctx.fillStyle = ringColor;
    for (var dy = -halfR; dy <= halfR; dy++) {
      var dx = halfR - Math.abs(dy);
      ctx.fillRect(cx - dx, cy + dy, 1, 1);
      if (dx !== 0) ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
    if (centerColor) {
      ctx.fillStyle = centerColor;
      ctx.fillRect(cx, cy, 1, 1);
    }
  }

  function drawInlineFlutedPilaster(ctx, x, y, w, h, color) {
    x = toInt(x); y = toInt(y); w = toInt(w); h = toInt(h);
    fillPx(ctx, x, y, w, 2, color);
    fillPx(ctx, x + 1, y + 3, w - 2, 1, color);
    fillPx(ctx, x, y + h - 2, w, 2, color);
    fillPx(ctx, x + 1, y + h - 4, w - 2, 1, color);
    /* 3 vertical flutes inside 7px width: cols 0, 3, 6 */
    var shaftY = y + 5;
    var shaftH = Math.max(0, h - 10);
    fillPx(ctx, x, shaftY, 1, shaftH, color);
    fillPx(ctx, x + (w >> 1), shaftY, 1, shaftH, color);
    fillPx(ctx, x + w - 1, shaftY, 1, shaftH, color);
  }

  /* ---- Asymmetric Box & Ray-Exit Helpers (Critique Fixes #1 & #2) ---- */
  function seatOuterBox(s) {
    if (s.outerBbox) {
      return {
        x0: toInt(s.outerBbox.x0 != null ? s.outerBbox.x0 : s.outerBbox.x),
        y0: toInt(s.outerBbox.y0 != null ? s.outerBbox.y0 : s.outerBbox.y),
        x1: toInt(s.outerBbox.x1 != null ? s.outerBbox.x1 : (s.outerBbox.x + s.outerBbox.w)),
        y1: toInt(s.outerBbox.y1 != null ? s.outerBbox.y1 : (s.outerBbox.y + s.outerBbox.h))
      };
    }
    var scx = toInt(s.cx != null ? s.cx : s.x);
    var scy = toInt(s.cy != null ? s.cy : s.y);
    var hw = Math.ceil((s.w || 48) / 2);
    var hh = Math.ceil((s.h || 60) / 2);
    return { x0: scx - hw, y0: scy - hh, x1: scx + hw, y1: scy + hh };
  }

  function rectIntersects(a, b) {
    return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  }

  function pointInExpandedBox(px, py, box, pad) {
    return px >= (box.x0 - pad) && px <= (box.x1 + pad) && py >= (box.y0 - pad) && py <= (box.y1 + pad);
  }

  function rayExitAABB(ox, oy, ux, uy, box, pad) {
    var x0 = box.x0 - pad, x1 = box.x1 + pad;
    var y0 = box.y0 - pad, y1 = box.y1 + pad;
    var tMinX, tMaxX, tMinY, tMaxY;
    if (Math.abs(ux) > 1e-6) {
      var tx1 = (x0 - ox) / ux;
      var tx2 = (x1 - ox) / ux;
      tMinX = Math.min(tx1, tx2);
      tMaxX = Math.max(tx1, tx2);
    } else {
      if (ox < x0 || ox > x1) return 0;
      tMinX = -Infinity; tMaxX = Infinity;
    }
    if (Math.abs(uy) > 1e-6) {
      var ty1 = (y0 - oy) / uy;
      var ty2 = (y1 - oy) / uy;
      tMinY = Math.min(ty1, ty2);
      tMaxY = Math.max(ty1, ty2);
    } else {
      if (oy < y0 || oy > y1) return 0;
      tMinY = -Infinity; tMaxY = Infinity;
    }
    var tEnter = Math.max(tMinX, tMinY);
    var tExit = Math.min(tMaxX, tMaxY);
    if (tExit < 0 || tEnter > tExit) return 0;
    return tExit;
  }

  function computeSubcomponentRayExit(seat, ox, oy, ux, uy, moat) {
    if (Array.isArray(seat.subBoxes) && seat.subBoxes.length > 0) {
      var maxExit = 0;
      for (var i = 0; i < seat.subBoxes.length; i++) {
        var t = rayExitAABB(ox, oy, ux, uy, seat.subBoxes[i], moat);
        if (t > maxExit) maxExit = t;
      }
      if (maxExit > 0) return maxExit;
    }
    return rayExitAABB(ox, oy, ux, uy, seatOuterBox(seat), moat);
  }

  function eyeBezelRadiusAt(ux, uy, eyeRx, eyeRy) {
    var denom = Math.hypot(eyeRy * ux, eyeRx * uy);
    if (denom < 1e-6) return Math.max(eyeRx, eyeRy);
    return (eyeRx * eyeRy) / denom;
  }

  /* ---- 3. drawSanctumTable(ctx, geom, state) ---- */
  function drawSanctumTable(ctx, geom, state) {
    state = state || {};
    var W = toInt((geom && geom.width) || (ctx.canvas && ctx.canvas.width) || 1280);
    var H = toInt((geom && geom.height) || (ctx.canvas && ctx.canvas.height) || 800);
    var seatCount = (geom && geom.seatCount) || (geom && geom.seats ? geom.seats.length : 5);
    var base = computeTableGeometry(W, H, seatCount, geom || {});

    var mode = (geom && geom.mode) || base.mode;
    var isDesktop = (mode === "desktop");
    var frame = (geom && geom.frame) ? {
      x: toInt(geom.frame.x), y: toInt(geom.frame.y),
      w: toInt(geom.frame.w), h: toInt(geom.frame.h)
    } : base.frame;
    var fx = frame.x, fy = frame.y, fw = frame.w, fh = frame.h;
    var fx2 = fx + fw - 1;
    var fy2 = fy + fh - 1;
    var innerOff = isDesktop ? 5 : 3;
    var pierSize = isDesktop ? 23 : 13;

    var cx = (geom && geom.cx != null) ? toInt(geom.cx) : base.cx;
    var cy = (geom && geom.cy != null) ? toInt(geom.cy) : base.cy;
    var ringRx = (geom && geom.ringRx != null) ? toInt(geom.ringRx) : base.ringRx;
    var ringRy = (geom && geom.ringRy != null) ? toInt(geom.ringRy) : base.ringRy;
    var eyeRx = (geom && geom.eyeRx != null) ? toInt(geom.eyeRx)
      : ((geom && geom.eyeRadius != null) ? toInt(geom.eyeRadius) : base.eyeRx);
    var eyeRy = (geom && geom.eyeRy != null) ? toInt(geom.eyeRy)
      : ((geom && geom.eyeRadius != null) ? toInt(geom.eyeRadius) : base.eyeRy);
    var eyeMargin = (geom && geom.eyeMargin != null) ? toInt(geom.eyeMargin) : base.eyeMargin;
    var moat = (geom && geom.moat != null) ? toInt(geom.moat) : base.moat;
    var seats = (geom && Array.isArray(geom.seats) && geom.seats.length > 0) ? geom.seats : base.seats;
    var seatBoxes = seats.map(seatOuterBox);

    var phase = normalizePhase(state.phase);
    var isLethal = (phase === "AIMING" || state.lethal === true);
    var activeId = (state.activeSeatId !== undefined && state.activeSeatId !== null)
      ? state.activeSeatId
      : ((state.current !== undefined && state.current !== null) ? state.current : null);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowColor = "transparent";

    /* === PASS P1: Obsidian Abyss Ground (Zero Wallpaper Noise) === */
    fillPx(ctx, 0, 0, W, H, PALETTE.ABYSS);

    /* === PASS P2: Proscenium Frame Rails & Cardinal Notches === */
    if (isDesktop) {
      fillPx(ctx, fx, fy, fw, 2, PALETTE.STARK);
      fillPx(ctx, fx, fy2 - 1, fw, 2, PALETTE.STARK);
      fillPx(ctx, fx, fy, 2, fh, PALETTE.STARK);
      fillPx(ctx, fx2 - 1, fy, 2, fh, PALETTE.STARK);

      fillPx(ctx, fx + 5, fy + 5, fw - 10, 1, PALETTE.ASH_DARK);
      fillPx(ctx, fx + 5, fy2 - 5, fw - 10, 1, PALETTE.ASH_DARK);
      fillPx(ctx, fx + 5, fy + 5, 1, fh - 10, PALETTE.ASH_DARK);
      fillPx(ctx, fx2 - 5, fy + 5, 1, fh - 10, PALETTE.ASH_DARK);
    } else {
      fillPx(ctx, fx + 1, fy, fw - 2, 1, PALETTE.STARK);
      fillPx(ctx, fx + 1, fy2, fw - 2, 1, PALETTE.STARK);
      fillPx(ctx, fx, fy + 1, 1, fh - 2, PALETTE.STARK);
      fillPx(ctx, fx2, fy + 1, 1, fh - 2, PALETTE.STARK);

      fillPx(ctx, fx + 3, fy + 3, fw - 6, 1, PALETTE.ASH_DARK);
      fillPx(ctx, fx + 3, fy2 - 3, fw - 6, 1, PALETTE.ASH_DARK);
      fillPx(ctx, fx + 3, fy + 3, 1, fh - 6, PALETTE.ASH_DARK);
      fillPx(ctx, fx2 - 3, fy + 3, 1, fh - 6, PALETTE.ASH_DARK);
    }

    /* Cardinal Proscenium Notches with Seat-Collision Suppression (Critique Fix #4) */
    var notches = [
      { bx: cx - 2, by: fy + innerOff, bw: 5, bh: 1, dx: cx, dy: fy + innerOff + 2 },
      { bx: cx - 2, by: fy2 - innerOff, bw: 5, bh: 1, dx: cx, dy: fy2 - innerOff - 2 },
      { bx: fx + innerOff, by: cy - 2, bw: 1, bh: 5, dx: fx + innerOff + 2, dy: cy },
      { bx: fx2 - innerOff, by: cy - 2, bw: 1, bh: 5, dx: fx2 - innerOff - 2, dy: cy }
    ];
    for (var ni = 0; ni < notches.length; ni++) {
      var nt = notches[ni];
      var notchBox = { x0: nt.dx - 3, y0: nt.dy - 3, x1: nt.dx + 4, y1: nt.dy + 4 };
      var blocked = false;
      for (var si = 0; si < seatBoxes.length; si++) {
        if (rectIntersects(notchBox, seatBoxes[si])) { blocked = true; break; }
      }
      if (!blocked) {
        fillPx(ctx, nt.bx, nt.by, nt.bw, nt.bh, PALETTE.ABYSS);
        drawHollowDiamond(ctx, nt.dx, nt.dy, 1, PALETTE.ASH_DARK, isDesktop ? PALETTE.STARK : null);
      }
    }

    /* === PASS P3: Stepped Ziggurat Corner Piers (4-Way Mirrored) === */
    var pierGrid = isDesktop ? PIER_DESKTOP_23 : PIER_MOBILE_13;
    fillPx(ctx, fx, fy, pierSize, pierSize, PALETTE.ABYSS);
    fillPx(ctx, fx + fw - pierSize, fy, pierSize, pierSize, PALETTE.ABYSS);
    fillPx(ctx, fx, fy + fh - pierSize, pierSize, pierSize, PALETTE.ABYSS);
    fillPx(ctx, fx + fw - pierSize, fy + fh - pierSize, pierSize, pierSize, PALETTE.ABYSS);

    for (var pr = 0; pr < pierSize; pr++) {
      var rowStr = pierGrid[pr];
      for (var pc = 0; pc < pierSize; pc++) {
        var ch = rowStr.charAt(pc);
        if (ch === ".") continue;
        ctx.fillStyle = (ch === "#") ? PALETTE.STARK : PALETTE.ASH_DARK;
        ctx.fillRect(fx + pc, fy + pr, 1, 1);
        ctx.fillRect(fx2 - pc, fy + pr, 1, 1);
        ctx.fillRect(fx + pc, fy2 - pr, 1, 1);
        ctx.fillRect(fx2 - pc, fy2 - pr, 1, 1);
      }
    }

    /* === PASS P4: Desktop Cathedral Wing Fluted Pilasters (Desktop Only) === */
    var showPilasters = (geom && geom.showPilasters !== undefined) ? Boolean(geom.showPilasters) : base.showPilasters;
    if (isDesktop && W >= 1024 && showPilasters) {
      var pilW = 7;
      var xLeft = fx + 28;
      var xRight = fx + fw - 28 - pilW;
      var pilY = fy + 64;
      var pilH = Math.max(40, fh - 176);
      var leftGuard = { x0: xLeft - 12, y0: pilY - 4, x1: xLeft + pilW + 12, y1: pilY + pilH + 4 };
      var rightGuard = { x0: xRight - 12, y0: pilY - 4, x1: xRight + pilW + 12, y1: pilY + pilH + 4 };
      var pilSafe = true;
      for (var pi = 0; pi < seatBoxes.length; pi++) {
        if (rectIntersects(leftGuard, seatBoxes[pi]) || rectIntersects(rightGuard, seatBoxes[pi])) {
          pilSafe = false;
          break;
        }
      }
      if (pilSafe) {
        var deco = getDecoArt();
        if (deco && deco.Primitives && typeof deco.Primitives.drawFlutedPilaster === "function") {
          var pilOpts = { color: PALETTE.ASH_DARK, fluteColor: PALETTE.ASH_DARK, capital: true, plinth: true, bayerRelief: false };
          deco.Primitives.drawFlutedPilaster(ctx, xLeft, pilY, pilW, pilH, pilOpts);
          deco.Primitives.drawFlutedPilaster(ctx, xRight, pilY, pilW, pilH, pilOpts);
        } else {
          drawInlineFlutedPilaster(ctx, xLeft, pilY, pilW, pilH, PALETTE.ASH_DARK);
          drawInlineFlutedPilaster(ctx, xRight, pilY, pilW, pilH, PALETTE.ASH_DARK);
        }
        /* Wave 8 GAP-PX-01: Bounded Art Deco wing architectural flutes & stepped spandrels strictly outside seat ellipse */
        var wingInLeft = xLeft + pilW + 6;
        var wingInRight = xRight - 6 - 5;
        var wingLeftGuard = { x0: wingInLeft - 4, y0: pilY, x1: wingInLeft + 16, y1: pilY + pilH };
        var wingRightGuard = { x0: wingInRight - 10, y0: pilY, x1: wingInRight + 9, y1: pilY + pilH };
        var wingSafe = true;
        for (var wi = 0; wi < seatBoxes.length; wi++) {
          if (rectIntersects(wingLeftGuard, seatBoxes[wi]) || rectIntersects(wingRightGuard, seatBoxes[wi])) {
            wingSafe = false;
            break;
          }
        }
        if (wingSafe) {
          /* Secondary stepped inner reed pilasters + top/bottom Deco chevrons in #444444 / #555555 */
          drawInlineFlutedPilaster(ctx, wingInLeft, pilY + 24, 5, pilH - 48, PALETTE.ASH_DARK);
          drawInlineFlutedPilaster(ctx, wingInRight, pilY + 24, 5, pilH - 48, PALETTE.ASH_DARK);
          /* Bounded 25% Bayer-4x4 architectural recess strictly between outer and inner wing pilasters (6px strip) */
          ctx.fillStyle = PALETTE.ASH_DARK;
          for (var by = pilY + 28; by < pilY + pilH - 28; by += 2) {
            var bxOff = (by & 2) ? 1 : 0;
            for (var bdx = bxOff; bdx < 5; bdx += 2) {
              ctx.fillRect(xLeft + pilW + 1 + bdx, by, 1, 1);
              ctx.fillRect(wingInRight + 6 + bdx, by, 1, 1);
            }
          }
        }
      }
    }
    /* Bounded 25% Bayer perimeter mat strictly OUTSIDE the outer proscenium frame (0..fx, fx2..W, 0..fy, fy2..H) */
    ctx.fillStyle = PALETTE.ASH_DARK;
    for (var my = 0; my < H; my += 2) {
      var mxOff = (my & 2) ? 1 : 0;
      if (my < fy - 1 || my > fy2 + 1) {
        for (var mx = mxOff; mx < W; mx += 2) ctx.fillRect(mx, my, 1, 1);
      } else {
        for (var ml = mxOff; ml < fx - 1; ml += 2) ctx.fillRect(ml, my, 1, 1);
        for (var mr = fx2 + 2 + mxOff; mr < W; mr += 2) ctx.fillRect(mr, my, 1, 1);
      }
    }

    /* === PASS P5: Integer Deduplicated Dotted Meridian Ring & Cardinal Ticks === */
    var approxC = Math.round(Math.PI * (3 * (ringRx + ringRy) - Math.sqrt((3 * ringRx + ringRy) * (ringRx + 3 * ringRy))));
    var steps = Math.max(360, approxC * 4);
    var ringPts = [];
    var prevX = -999999, prevY = -999999;
    for (var k = 0; k < steps; k++) {
      var a = (k / steps) * Math.PI * 2;
      var rxp = toInt(cx + ringRx * Math.cos(a));
      var ryp = toInt(cy + ringRy * Math.sin(a));
      if (rxp !== prevX || ryp !== prevY) {
        ringPts.push(rxp, ryp);
        prevX = rxp; prevY = ryp;
      }
    }
    if (ringPts.length >= 4 && ringPts[0] === ringPts[ringPts.length - 2] && ringPts[1] === ringPts[ringPts.length - 1]) {
      ringPts.length -= 2;
    }

    var minRx = fx + innerOff + 2;
    var maxRx = fx2 - innerOff - 2;
    var minRy = fy + innerOff + 2;
    var maxRy = fy2 - innerOff - 2;

    var openSouth = Boolean(geom && geom.excludeSelf);
    var southApertureHalf = openSouth ? ((geom.southGapRad || 0.42) * 0.55) : 0;
    ctx.fillStyle = PALETTE.ASH_DARK;
    for (var m = 0, ptIdx = 0; m < ringPts.length; m += 2, ptIdx++) {
      if ((ptIdx % 3) !== 0) continue; // Strict 1px ON / 2px OFF dotted rhythm
      var px = ringPts[m];
      var py = ringPts[m + 1];
      if (px < minRx || px > maxRx || py < minRy || py > maxRy) continue;
      if (openSouth && py > cy) {
        var angDiff = Math.atan2(py - cy, px - cx) - Math.PI / 2;
        while (angDiff > Math.PI) angDiff -= Math.PI * 2;
        while (angDiff < -Math.PI) angDiff += Math.PI * 2;
        if (Math.abs(angDiff) < southApertureHalf) continue;
      }
      var insideSeat = false;
      for (var sj = 0; sj < seatBoxes.length; sj++) {
        if (pointInExpandedBox(px, py, seatBoxes[sj], moat)) { insideSeat = true; break; }
      }
      if (!insideSeat) ctx.fillRect(px, py, 1, 1);
    }

    /* Cardinal Meridian Registration Diamonds (suppressed when occupied by a seat) */
    var cardinals = [
      { kx: cx, ky: cy - ringRy, nx: 0, ny: -1 },
      { kx: cx + ringRx, ky: cy, nx: 1, ny: 0 },
      { kx: cx, ky: cy + ringRy, nx: 0, ny: 1 },
      { kx: cx - ringRx, ky: cy, nx: -1, ny: 0 }
    ];
    var outTick = isDesktop ? 5 : 3;
    var inTick = isDesktop ? 4 : 2;
    for (var ci = 0; ci < cardinals.length; ci++) {
      if (openSouth && ci === 2) continue; // Vacated southern aperture toward grounded YOU Reliquary
      var c = cardinals[ci];
      var occ = false;
      for (var sk = 0; sk < seatBoxes.length; sk++) {
        if (pointInExpandedBox(c.kx, c.ky, seatBoxes[sk], moat + 10)) { occ = true; break; }
      }
      if (!occ) {
        fillPx(ctx, c.kx - 4, c.ky - 4, 9, 9, PALETTE.ABYSS);
        /* Direct fillRect for ASH_SLATE (#555555) center — never pass #555555 to DecoArt.Primitives */
        drawHollowDiamond(ctx, c.kx, c.ky, 2, PALETTE.ASH_DARK, PALETTE.ASH_SLATE);
        drawBresenhamLine(ctx,
          c.kx + c.nx * 4, c.ky + c.ny * 4,
          c.kx + c.nx * (4 + outTick - 1), c.ky + c.ny * (4 + outTick - 1),
          PALETTE.ASH_DARK, 0);
        drawBresenhamLine(ctx,
          c.kx - c.nx * 4, c.ky - c.ny * 4,
          c.kx - c.nx * (4 + inTick - 1), c.ky - c.ny * (4 + inTick - 1),
          PALETTE.ASH_DARK, 0);
      }
    }

    /* === PASS P6: Seat Anchor Ticks (Asymmetric Subcomponent Ray-Exit) === */
    var tickLen = isDesktop ? 7 : 4;
    var activeSeat = null;
    var activeSeatIdx = -1;

    for (var ai = 0; ai < seats.length; ai++) {
      var st = seats[ai];
      var sx0 = toInt(st.cx != null ? st.cx : st.x);
      var sy0 = toInt(st.cy != null ? st.cy : st.y);
      var isActSeat = (activeId !== null && st.id === activeId) ||
        (activeId === null && state.activeSeatIndex != null && ai === (state.activeSeatIndex | 0)) ||
        (activeId === null && state.activeSeatIndex == null && st.isActive === true);
      if (isActSeat) {
        activeSeat = st;
        activeSeatIdx = ai;
      }

      var dx = cx - sx0, dy = cy - sy0;
      var dist = Math.hypot(dx, dy);
      if (dist < 1) continue;
      var ux = dx / dist, uy = dy / dist;
      var tEdge = computeSubcomponentRayExit(st, sx0, sy0, ux, uy, moat);
      var rStop = Math.ceil(eyeBezelRadiusAt(ux, uy, eyeRx, eyeRy)) + eyeMargin;
      var t0 = tEdge + 1;
      var t1 = tEdge + tickLen;
      if (t1 < dist - rStop - 4) {
        var tickCol = (st.alive === false || st.shade) ? PALETTE.ASH_DARK : PALETTE.ASH_MID;
        drawBresenhamLine(ctx,
          sx0 + ux * t0, sy0 + uy * t0,
          sx0 + ux * t1, sy0 + uy * t1,
          tickCol, 0);
        if (isActSeat && st.alive !== false && !st.shade) {
          /* Crisp 3px root stud in #FFFFFF handing off smoothly to Pass P7 sightline */
          drawBresenhamLine(ctx,
            sx0 + ux * t0, sy0 + uy * t0,
            sx0 + ux * (t0 + 2), sy0 + uy * (t0 + 2),
            PALETTE.STARK, 0);
        }
      }
    }

    /* === PASS P7: Active-Turn Floor Sightline (Stops Cleanly Outside Eye Bezel) === */
    var sightline = null;
    var isActionPhase = (phase !== "TALK" && phase !== "LOBBY" && phase !== "WINNER");
    var isYourActive = Boolean(
      state.you != null && activeId !== null &&
      (activeId === state.you || String(activeId) === String(state.you))
    );
    var sightlineLethal = Boolean(isLethal || (isYourActive && isActionPhase));
    var extAnchor = (!activeSeat && isYourActive) ? (state.externalActiveAnchor || state.dockSelfAnchor || null) : null;

    if (
      state.showSightline !== false &&
      phase !== "LOBBY" && phase !== "WINNER" &&
      ((activeSeat && activeSeat.alive !== false && !activeSeat.shade) || extAnchor)
    ) {
      var asx = activeSeat ? toInt(activeSeat.cx != null ? activeSeat.cx : activeSeat.x) : toInt(extAnchor.cx != null ? extAnchor.cx : extAnchor.x);
      var asy = activeSeat ? toInt(activeSeat.cy != null ? activeSeat.cy : activeSeat.y) : toInt(extAnchor.cy != null ? extAnchor.cy : extAnchor.y);
      var adx = cx - asx, ady = cy - asy;
      var adist = Math.hypot(adx, ady);
      if (adist >= 1) {
        var aux = adx / adist, auy = ady / adist;
        var tStart;
        if (activeSeat) {
          var aEdge = computeSubcomponentRayExit(activeSeat, asx, asy, aux, auy, moat);
          tStart = aEdge + (isDesktop ? 8 : 5);
        } else {
          // Clip off-ring YOU ray cleanly at bottom proscenium interior rail
          var clipY = fy2 - innerOff - 2;
          tStart = (Math.abs(auy) > 1e-6 && asy > clipY) ? Math.max(0, (clipY - asy) / auy) : 0;
        }
        var rBezel = Math.ceil(eyeBezelRadiusAt(aux, auy, eyeRx, eyeRy));
        var rStopEye = rBezel + eyeMargin;
        var tEnd = adist - rStopEye;

        if (tEnd > tStart + 4) {
          var xStart = toInt(asx + aux * tStart);
          var yStart = toInt(asy + auy * tStart);
          var xEnd = toInt(asx + aux * tEnd);
          var yEnd = toInt(asy + auy * tEnd);
          var shaftCol = sightlineLethal ? PALETTE.ARTERIAL : (isYourActive ? PALETTE.ASH_LIGHT : PALETTE.ASH_MID);
          var dotGap = (sightlineLethal || isYourActive) ? 1 : 2;

          drawBresenhamLine(ctx, xStart, yStart, xEnd, yEnd, shaftCol, dotGap, function (px, py) {
            if (px < minRx || px > maxRx || py < minRy || py > maxRy) return true;
            for (var oj = 0; oj < seatBoxes.length; oj++) {
              if (oj === activeSeatIdx) continue;
              if (pointInExpandedBox(px, py, seatBoxes[oj], moat)) return true;
            }
            return false;
          });

          if (sightlineLethal) {
            drawHollowDiamond(ctx, xEnd, yEnd, 2, PALETTE.ARTERIAL, PALETTE.STARK);
          } else if (isYourActive) {
            drawHollowDiamond(ctx, xEnd, yEnd, 2, PALETTE.STARK, PALETTE.STARK);
          } else {
            drawHollowDiamond(ctx, xEnd, yEnd, 1, PALETTE.ASH_MID, PALETTE.STARK);
          }

          sightline = {
            xStart: xStart,
            yStart: yStart,
            xEnd: xEnd,
            yEnd: yEnd,
            length: toInt(tEnd - tStart),
            lethal: sightlineLethal
          };
        }
      }
    }

    ctx.restore();

    return {
      mode: mode,
      frame: frame,
      cx: cx,
      cy: cy,
      ringRx: ringRx,
      ringRy: ringRy,
      eyeRx: eyeRx,
      eyeRy: eyeRy,
      eyeMargin: eyeMargin,
      pierSize: pierSize,
      sightline: sightline
    };
  }

  return Object.freeze({
    PALETTE: PALETTE,
    RGBA: RGBA,
    DIMENSIONS: DIMENSIONS,
    BADGE_PRIORITY: BADGE_PRIORITY,
    DEFAULT_CODENAMES: DEFAULT_CODENAMES,
    PIER_DESKTOP_23: PIER_DESKTOP_23,
    PIER_MOBILE_13: PIER_MOBILE_13,
    normalizePhase: normalizePhase,
    deriveTeamsActive: deriveTeamsActive,
    computeTableGeometry: computeTableGeometry,
    normalizeSeat: normalizeSeat,
    drawSanctumTable: drawSanctumTable
  });
});

    return module.exports;
  })(_sandboxRoot, _sandboxRoot);

  // === PART 2: RELIQUARY PORTRAIT MEDALLIONS (7 STATES) ===
  var _reliquary = (function (window, globalThis) {
    var module = { exports: {} };
    var exports = module.exports;
/* ============================================================================
 * ONE LAST MERCY — Phase 2D Part Module: Reliquary Portrait Medallions
 * File: parts/part_reliquary.js
 *
 * Implements drawSeatReliquary(ctx, seat, box, opts) for all 7 Reliquary states:
 *   1. SAINT (Team.RED)
 *   2. SINNER (Team.BLUE)
 *   3. FFA (<= 2 living)
 *   4. ACTIVE TURN OWNER (additive overlay)
 *   5. FADING (1-2/5 Grace, additive arterial peril overlay)
 *   6. FALLEN (CLAIMED, 0 Grace, terminal override)
 *   7. SHADE / DISCONNECTED (locked/veiled, 0% #FFFFFF, 0% #C8102E)
 *
 * Zero-dependency, file://-safe UMD/IIFE.
 * Frozen 7-Token Palette ONLY · Zero Fractional Alpha · Zero fa:0.5 · Zero AA.
 * ============================================================================ */
(function (root, factory) {
  "use strict";
  var deco = (typeof root !== "undefined" && root && root.DecoArt) ? root.DecoArt : null;
  var api = factory(deco);
  if (typeof module === "object" && module && module.exports) {
    module.exports = api;
  }
  if (typeof root !== "undefined" && root) {
    root.OLMBoardArtPartReliquary = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (DecoArtRef) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. FROZEN 7-TOKEN PALETTE, BAYER 4x4 & DIMENSIONS
  // ---------------------------------------------------------------------------
  var PALETTE = Object.freeze({
    ABYSS:     "#000000",
    STARK:     "#FFFFFF",
    ASH_DARK:  "#444444",
    ASH_SLATE: "#555555",
    ASH_MID:   "#666666",
    ASH_LIGHT: "#888888",
    ARTERIAL:  "#C8102E"
  });

  var RGBA = Object.freeze({
    ABYSS:     Object.freeze([0, 0, 0, 255]),
    STARK:     Object.freeze([255, 255, 255, 255]),
    ASH_DARK:  Object.freeze([68, 68, 68, 255]),
    ASH_SLATE: Object.freeze([85, 85, 85, 255]),
    ASH_MID:   Object.freeze([102, 102, 102, 255]),
    ASH_LIGHT: Object.freeze([136, 136, 136, 255]),
    ARTERIAL:  Object.freeze([200, 16, 46, 255])
  });

  var BAYER_4X4 = new Uint8Array([
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ]);

  var DIMENSIONS = Object.freeze({
    1: Object.freeze({
      scale: 1, pSize: 36, wellPad: 2, wellSize: 40, frameThick: 4, relW: 48,
      npGap: 2, npH: 11, fontScale: 1, spireH: 6, diademGap: 3, diademW: 20, diademH: 7,
      brkGap: 3, brkArm: 7, fallArm: 7, fadeArm: 4, ffaBreak: 3
    }),
    2: Object.freeze({
      scale: 2, pSize: 72, wellPad: 2, wellSize: 76, frameThick: 4, relW: 84,
      npGap: 2, npH: 16, fontScale: 2, spireH: 6, diademGap: 3, diademW: 20, diademH: 7,
      brkGap: 4, brkArm: 10, fallArm: 11, fadeArm: 6, ffaBreak: 4
    }),
    3: Object.freeze({
      scale: 3, pSize: 108, wellPad: 3, wellSize: 114, frameThick: 4, relW: 122,
      npGap: 3, npH: 18, fontScale: 2, spireH: 8, diademGap: 4, diademW: 40, diademH: 14,
      brkGap: 5, brkArm: 14, fallArm: 15, fadeArm: 8, ffaBreak: 5
    })
  });

  // Canonical 20x7 Active Turn Sunburst Diadem (1 = #FFFFFF)
  var ACTIVE_DIADEM_20X7 = Object.freeze([
    ".........11.........",
    "......1..11..1......",
    "...1..1..11..1..1...",
    ".1..1..111111..1..1.",
    "..1111111111111111..",
    "....11..1111..11....",
    ".....1........1....."
  ]);

  // Unified Canonical 9x9 SHADE Veiled Mask (Spec 05 §2.2.5 / Critique HIGH-6)
  // '1' = #666666 (ASH_MID), '0' = #000000 (ABYSS), '.' = transparent
  var SHADE_MASK_9X9 = Object.freeze([
    ".1111111.",
    "111111111",
    "100111001",
    "100111001",
    "111101111",
    ".1111111.",
    ".1010101.",
    "..10101..",
    "...101..."
  ]);

  // Canonical 3x5 Zero-AA Pixel Font (matches DecoArt + Spec 04/05)
  var FONT_3X5 = Object.freeze({
    A: ["010", "101", "111", "101", "101"],
    B: ["110", "101", "110", "101", "110"],
    C: ["011", "100", "100", "100", "011"],
    D: ["110", "101", "101", "101", "110"],
    E: ["111", "100", "110", "100", "111"],
    F: ["111", "100", "110", "100", "100"],
    G: ["011", "100", "101", "101", "011"],
    H: ["101", "101", "111", "101", "101"],
    I: ["111", "010", "010", "010", "111"],
    J: ["001", "001", "001", "101", "010"],
    K: ["101", "101", "110", "101", "101"],
    L: ["100", "100", "100", "100", "111"],
    M: ["10001", "11011", "10101", "10001", "10001"],
    N: ["111", "101", "101", "101", "101"],
    O: ["010", "101", "101", "101", "010"],
    P: ["110", "101", "110", "100", "100"],
    Q: ["010", "101", "101", "111", "001"],
    R: ["110", "101", "110", "101", "101"],
    S: ["011", "100", "010", "001", "110"],
    T: ["111", "010", "010", "010", "010"],
    U: ["101", "101", "101", "101", "111"],
    V: ["101", "101", "101", "101", "010"],
    W: ["10001", "10001", "10101", "11011", "01010"],
    X: ["101", "101", "010", "101", "101"],
    Y: ["101", "101", "010", "010", "010"],
    Z: ["111", "001", "010", "100", "111"],
    "0": ["111", "101", "101", "101", "111"],
    "1": ["010", "110", "010", "010", "111"],
    "2": ["111", "001", "111", "100", "111"],
    "3": ["111", "001", "111", "001", "111"],
    "4": ["101", "101", "111", "001", "001"],
    "5": ["111", "100", "111", "001", "111"],
    "6": ["111", "100", "111", "101", "111"],
    "7": ["111", "001", "001", "010", "010"],
    "8": ["111", "101", "111", "101", "111"],
    "9": ["111", "101", "111", "001", "111"],
    ".": ["0", "0", "0", "0", "1"],
    "-": ["000", "000", "111", "000", "000"],
    "+": ["000", "010", "111", "010", "000"],
    "!": ["010", "010", "010", "000", "010"],
    ":": ["0", "1", "0", "1", "0"],
    "/": ["001", "001", "010", "100", "100"],
    "#": ["01010", "11111", "01010", "11111", "01010"],
    "\u00B7": ["0", "0", "1", "0", "0"],
    "\u00D7": ["000", "101", "010", "101", "000"],
    "(": ["01", "10", "10", "10", "01"],
    ")": ["10", "01", "01", "01", "10"],
    " ": ["00", "00", "00", "00", "00"]
  });

  // ---------------------------------------------------------------------------
  // 2. INTEGER UTILITIES & FALSY-0 SAFE HELPERS (Critique HIGH-7)
  // ---------------------------------------------------------------------------
  function firstDefined() {
    for (var i = 0; i < arguments.length; i++) {
      if (arguments[i] !== undefined && arguments[i] !== null) return arguments[i];
    }
    return undefined;
  }

  function snapInt(v) {
    var r = Math.round(v);
    return r === 0 ? 0 : r;
  }

  function fillRectInt(ctx, x, y, w, h, color) {
    var iw = snapInt(w);
    var ih = snapInt(h);
    if (iw <= 0 || ih <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(snapInt(x), snapInt(y), iw, ih);
  }

  function hlineInt(ctx, x0, x1, y, color) {
    var a = snapInt(Math.min(x0, x1));
    var b = snapInt(Math.max(x0, x1));
    if (b < a) return;
    ctx.fillStyle = color;
    ctx.fillRect(a, snapInt(y), b - a + 1, 1);
  }

  function vlineInt(ctx, x, y0, y1, color) {
    var a = snapInt(Math.min(y0, y1));
    var b = snapInt(Math.max(y0, y1));
    if (b < a) return;
    ctx.fillStyle = color;
    ctx.fillRect(snapInt(x), a, 1, b - a + 1);
  }

  function strokeRect1Int(ctx, x, y, w, h, color) {
    var ix = snapInt(x);
    var iy = snapInt(y);
    var iw = snapInt(w);
    var ih = snapInt(h);
    if (iw <= 0 || ih <= 0) return;
    hlineInt(ctx, ix, ix + iw - 1, iy, color);
    hlineInt(ctx, ix, ix + iw - 1, iy + ih - 1, color);
    vlineInt(ctx, ix, iy, iy + ih - 1, color);
    vlineInt(ctx, ix + iw - 1, iy, iy + ih - 1, color);
  }

  function dottedHlineInt(ctx, x0, x1, y, color, onPx, offPx) {
    var a = snapInt(x0);
    var b = snapInt(x1);
    if (b < a) return;
    var iy = snapInt(y);
    var on = onPx != null ? onPx : 1;
    var off = offPx != null ? offPx : 2;
    var period = on + off;
    ctx.fillStyle = color;
    for (var x = a, step = 0; x <= b; x++, step++) {
      if ((step % period) < on) ctx.fillRect(x, iy, 1, 1);
    }
  }

  function dottedVlineInt(ctx, x, y0, y1, color, onPx, offPx) {
    var a = snapInt(y0);
    var b = snapInt(y1);
    if (b < a) return;
    var ix = snapInt(x);
    var on = onPx != null ? onPx : 1;
    var off = offPx != null ? offPx : 2;
    var period = on + off;
    ctx.fillStyle = color;
    for (var y = a, step = 0; y <= b; y++, step++) {
      if ((step % period) < on) ctx.fillRect(ix, y, 1, 1);
    }
  }

  /**
   * Corner-safe 1px dotted rectangle (1px ON / 2px OFF).
   * Guarantees max_run === 1 (zero adjacent 2px corner dashes at ALL widths/heights,
   * fixing Critique CRITICAL-1 for 1x=48, 2x=84, 3x=122, and arbitrary dimensions).
   */
  function drawDottedRect1(ctx, x, y, w, h, color) {
    var ix = snapInt(x);
    var iy = snapInt(y);
    var iw = snapInt(w);
    var ih = snapInt(h);
    if (iw <= 0 || ih <= 0) return;
    var x2 = ix + iw - 1;
    var y2 = iy + ih - 1;
    ctx.fillStyle = color;

    // 1. Explicitly plot the 4 corner pixels
    ctx.fillRect(ix, iy, 1, 1);
    if (iw > 1) ctx.fillRect(x2, iy, 1, 1);
    if (ih > 1) ctx.fillRect(ix, y2, 1, 1);
    if (iw > 1 && ih > 1) ctx.fillRect(x2, y2, 1, 1);

    // 2. Interior horizontal spans with >= 2px clearance from both corners
    for (var dx = 2; dx <= iw - 3; dx++) {
      if (((dx - 2) % 3) === 0 && (iw - 1 - dx) >= 2) {
        ctx.fillRect(ix + dx, iy, 1, 1);
        if (ih > 1) ctx.fillRect(ix + dx, y2, 1, 1);
      }
    }

    // 3. Interior vertical spans with >= 2px clearance from both corners
    for (var dy = 2; dy <= ih - 3; dy++) {
      if (((dy - 2) % 3) === 0 && (ih - 1 - dy) >= 2) {
        ctx.fillRect(ix, iy + dy, 1, 1);
        if (iw > 1) ctx.fillRect(x2, iy + dy, 1, 1);
      }
    }
  }

  function bresenhamBrush(ctx, x0, y0, x1, y1, color, brushSize, offset) {
    var ix0 = snapInt(x0);
    var iy0 = snapInt(y0);
    var ix1 = snapInt(x1);
    var iy1 = snapInt(y1);
    var dx = Math.abs(ix1 - ix0);
    var dy = Math.abs(iy1 - iy0);
    var sx = ix0 < ix1 ? 1 : -1;
    var sy = iy0 < iy1 ? 1 : -1;
    var err = dx - dy;
    var sz = brushSize | 0;
    var off = offset | 0;
    ctx.fillStyle = color;
    while (true) {
      ctx.fillRect(ix0 + off, iy0 + off, sz, sz);
      if (ix0 === ix1 && iy0 === iy1) break;
      var e2 = err << 1;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx)  { err += dx; iy0 += sy; }
    }
  }

  function stampBitmap(ctx, rows, x, y, colorMap, scale) {
    var s = Math.max(1, scale | 0);
    var ix = snapInt(x);
    var iy = snapInt(y);
    for (var r = 0; r < rows.length; r++) {
      var line = rows[r];
      for (var c = 0; c < line.length; c++) {
        var col = colorMap[line[c]];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ix + c * s, iy + r * s, s, s);
      }
    }
  }

  function stampBitmapWithHalo(ctx, rows, x, y, colorMap, haloColor, scale) {
    var s = Math.max(1, scale | 0);
    var ix = snapInt(x);
    var iy = snapInt(y);
    ctx.fillStyle = haloColor;
    for (var r = 0; r < rows.length; r++) {
      var line = rows[r];
      for (var c = 0; c < line.length; c++) {
        if (line[c] === ".") continue;
        ctx.fillRect(ix + (c - 1) * s, iy + (r - 1) * s, 3 * s, 3 * s);
      }
    }
    stampBitmap(ctx, rows, ix, iy, colorMap, s);
  }

  function measurePixelText(text, scale) {
    var str = String(text || "").toUpperCase().replace(/\u2212/g, "-");
    if (!str.length) return 0;
    var s = Math.max(1, scale | 0);
    var total = 0;
    for (var i = 0; i < str.length; i++) {
      var glyph = FONT_3X5[str[i]] || FONT_3X5[" "];
      total += glyph[0].length * s;
      if (i < str.length - 1) total += s;
    }
    return total;
  }

  function drawPixelTextCentered(ctx, text, cx, y, color, scale) {
    var str = String(text || "").toUpperCase().replace(/\u2212/g, "-");
    if (!str.length) return;
    var s = Math.max(1, scale | 0);
    var totalW = measurePixelText(str, s);
    var curX = snapInt(cx - totalW / 2);
    var iy = snapInt(y);
    ctx.fillStyle = color;
    for (var i = 0; i < str.length; i++) {
      var glyph = FONT_3X5[str[i]] || FONT_3X5[" "];
      var gw = glyph[0].length;
      for (var r = 0; r < glyph.length; r++) {
        var row = glyph[r];
        for (var c = 0; c < gw; c++) {
          if (row[c] === "1") {
            ctx.fillRect(curX + c * s, iy + r * s, s, s);
          }
        }
      }
      curX += (gw + 1) * s;
    }
  }

  // ---------------------------------------------------------------------------
  // 3. SANITIZED PORTRAIT RESOLVER & SHADE SHEET CACHE (Critique MEDIUM-10)
  // ---------------------------------------------------------------------------
  var _shadeCacheSrc = null;
  var _shadeCacheCanvas = null;

  function resolveDecoArt(opts) {
    if (opts && opts.decoArt) return opts.decoArt;
    if (DecoArtRef) return DecoArtRef;
    if (typeof globalThis !== "undefined" && globalThis.DecoArt) return globalThis.DecoArt;
    if (typeof window !== "undefined" && window.DecoArt) return window.DecoArt;
    return null;
  }

  function resolvePortraitSheet(opts) {
    if (opts && opts.portraitImage) return opts.portraitImage;
    var deco = resolveDecoArt(opts);
    if (deco && deco.Assets) {
      if (typeof deco.Assets.getCachedImages === "function") {
        var cached = deco.Assets.getCachedImages();
        if (cached && cached.portraits) return cached.portraits;
      }
      if (deco.Assets._facesImg) return deco.Assets._facesImg;
    }
    return null;
  }

  function isImageDrawable(img) {
    if (!img) return false;
    var w = img.naturalWidth != null ? img.naturalWidth : img.width;
    var h = img.naturalHeight != null ? img.naturalHeight : img.height;
    if (img.complete === false) return false;
    return w >= 144 && h >= 108;
  }

  function getShadePortraitSheet(srcImg) {
    if (!isImageDrawable(srcImg)) return null;
    if (_shadeCacheSrc === srcImg && _shadeCacheCanvas) return _shadeCacheCanvas;
    if (typeof document === "undefined" || typeof document.createElement !== "function") {
      return null;
    }
    try {
      var off = document.createElement("canvas");
      off.width = 144;
      off.height = 108;
      var octx = off.getContext("2d", { willReadFrequently: true });
      if (!octx || typeof octx.getImageData !== "function") return null;
      octx.imageSmoothingEnabled = false;
      octx.globalAlpha = 1;
      octx.clearRect(0, 0, 144, 108);
      octx.drawImage(srcImg, 0, 0, 144, 108, 0, 0, 144, 108);
      var id = octx.getImageData(0, 0, 144, 108);
      var d = id.data;
      for (var i = 0; i < d.length; i += 4) {
        if (d[i + 3] >= 128 && (d[i] + d[i + 1] + d[i + 2]) >= 384) {
          d[i] = 102; d[i + 1] = 102; d[i + 2] = 102; d[i + 3] = 255; // #666666
        } else {
          d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = 255; // #000000
        }
      }
      octx.putImageData(id, 0, 0);
      _shadeCacheSrc = srcImg;
      _shadeCacheCanvas = off;
      return off;
    } catch (_err) {
      return null;
    }
  }

  function drawGeometricBustFallback(ctx, portX, portY, pSize, scale, ink) {
    var s = scale | 0;
    var cx = portX + (pSize >> 1);
    fillRectInt(ctx, cx - 5 * s, portY + 7 * s, 10 * s, 11 * s, ink);
    fillRectInt(ctx, cx - 10 * s, portY + 21 * s, 20 * s, 12 * s, ink);
  }

  function applyBayer4Shroud(ctx, x, y, w, h, threshold) {
    var ix = snapInt(x);
    var iy = snapInt(y);
    var iw = snapInt(w);
    var ih = snapInt(h);
    ctx.fillStyle = PALETTE.ABYSS;
    for (var py = iy; py < iy + ih; py++) {
      var rowOff = (py & 3) << 2;
      for (var px = ix; px < ix + iw; px++) {
        if (BAYER_4X4[rowOff | (px & 3)] < threshold) {
          ctx.fillRect(px, py, 1, 1);
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. SEAT NORMALIZATION (Falsy-0 Safe + Critique CRITICAL-3 Split)
  // ---------------------------------------------------------------------------
  function normalizeReliquarySeat(raw, opts) {
    var s = raw || {};
    var o = opts || {};
    var id = firstDefined(s.id, s.index, 0);
    var rawPort = firstDefined(s.portraitIndex, s.portrait, id, 0);
    var portraitIndex = (((Number(rawPort) | 0) % 12) + 12) % 12;

    var rawInit = firstDefined(s.initials, s.name, "");
    var initials = String(rawInit).trim().toUpperCase().slice(0, 5);

    var maxGraceRaw = Number(firstDefined(s.maxGrace, 5));
    var maxGrace = Math.max(1, Number.isFinite(maxGraceRaw) ? (Math.round(maxGraceRaw) | 0) : 5);
    var rawGrace = firstDefined(s.grace, s.lives, s.cover, s.hp);
    var explicitDead = Boolean(s.claimed || s.dead || s.alive === false);
    var defGrace = explicitDead ? 0 : Math.min(3, maxGrace);
    var grace;
    if (rawGrace !== undefined) {
      var rgNum = Number(rawGrace);
      if (rgNum === Infinity) grace = maxGrace;
      else if (rgNum === -Infinity) grace = 0;
      else if (Number.isNaN(rgNum)) grace = defGrace;
      else grace = Math.max(0, Math.min(maxGrace, Math.round(rgNum) | 0));
    } else {
      grace = defGrace;
    }

    var claimed = Boolean(explicitDead || grace <= 0);
    var alive = !claimed;
    if (claimed) grace = 0;

    var shade = Boolean(s.shade || s.isShade || s.disconnected || s.connected === false);

    var rawSide = String(firstDefined(s.team, s.side, "RED")).toUpperCase();
    var isSinner = (rawSide === "BLUE" || rawSide === "SINNER" || rawSide === "SINNERS");
    var livingCount = firstDefined(o.livingCount, s.livingCount);
    var teamsActive = firstDefined(o.teamsActive, s.teamsActive, true);
    var isFfa = Boolean(
      s.ffa || s.isFfa || rawSide === "FFA" ||
      teamsActive === false ||
      (typeof livingCount === "number" && livingCount <= 2)
    );

    // State Precedence (Spec 04 §4): 1. FALLEN > 2. SHADE > 3. FFA > 4. SINNER > 5. SAINT
    var base;
    if (claimed) base = "FALLEN";
    else if (shade) base = "SHADE";
    else if (isFfa) base = "FFA";
    else if (isSinner) base = "SINNER";
    else base = "SAINT";

    // Terminal & Lock states suppress Active Turn & Fading overlays
    var active = Boolean(firstDefined(s.active, s.isActiveTurn, false));
    if (claimed || shade) active = false;

    var fading = Boolean(alive && !shade && grace >= 1 && grace <= 2);
    var selected = Boolean(s.selected && alive && !shade);

    // Critique CRITICAL-3: separate lethalTarget from active aiming shooter!
    var lethalTarget = Boolean(
      !shade && (
        s.lethalTarget || s.isAimingTarget ||
        (s.aiming && !active)
      )
    );

    return {
      id: id,
      portraitIndex: portraitIndex,
      initials: initials,
      grace: grace,
      maxGrace: maxGrace,
      alive: alive,
      claimed: claimed,
      shade: shade,
      base: base,
      active: active,
      isLocal: Boolean(firstDefined(s.isLocal, o.isLocal, false)),
      fading: fading,
      selected: selected,
      lethalTarget: lethalTarget
    };
  }

  // ---------------------------------------------------------------------------
  // 5. STATE-SPECIFIC RENDERERS
  // ---------------------------------------------------------------------------
  function drawSaintBase(ctx, rx, ry, cx, dim) {
    var relW = dim.relW;
    // Solid bone-white frame + 1px #000000 miter groove
    fillRectInt(ctx, rx, ry, relW, relW, PALETTE.STARK);
    strokeRect1Int(ctx, rx + 2, ry + 2, relW - 4, relW - 4, PALETTE.ABYSS);

    // Outward 2x2 corner lugs
    fillRectInt(ctx, rx - 1, ry - 1, 2, 2, PALETTE.STARK);
    fillRectInt(ctx, rx + relW - 1, ry - 1, 2, 2, PALETTE.STARK);
    fillRectInt(ctx, rx - 1, ry + relW - 1, 2, 2, PALETTE.STARK);
    fillRectInt(ctx, rx + relW - 1, ry + relW - 1, 2, 2, PALETTE.STARK);

    // Upward 3-Step Cathedral Spire Crown
    if (dim.scale === 1) {
      fillRectInt(ctx, cx - 9, ry - 2, 18, 2, PALETTE.STARK);
      fillRectInt(ctx, cx - 6, ry - 2, 1, 2, PALETTE.ABYSS);
      fillRectInt(ctx, cx + 5, ry - 2, 1, 2, PALETTE.ABYSS);
      fillRectInt(ctx, cx - 5, ry - 4, 10, 2, PALETTE.STARK);
      fillRectInt(ctx, cx - 3, ry - 5, 6, 1, PALETTE.STARK);
      fillRectInt(ctx, cx - 1, ry - 6, 2, 1, PALETTE.STARK);
    } else if (dim.scale === 2) {
      fillRectInt(ctx, cx - 13, ry - 2, 26, 2, PALETTE.STARK);
      fillRectInt(ctx, cx - 9, ry - 2, 1, 2, PALETTE.ABYSS);
      fillRectInt(ctx, cx + 8, ry - 2, 1, 2, PALETTE.ABYSS);
      fillRectInt(ctx, cx - 8, ry - 4, 16, 2, PALETTE.STARK);
      fillRectInt(ctx, cx - 4, ry - 5, 8, 1, PALETTE.STARK);
      fillRectInt(ctx, cx - 1, ry - 6, 2, 1, PALETTE.STARK);
    } else {
      fillRectInt(ctx, cx - 17, ry - 3, 34, 3, PALETTE.STARK);
      fillRectInt(ctx, cx - 12, ry - 3, 1, 3, PALETTE.ABYSS);
      fillRectInt(ctx, cx - 8, ry - 3, 1, 3, PALETTE.ABYSS);
      fillRectInt(ctx, cx + 7, ry - 3, 1, 3, PALETTE.ABYSS);
      fillRectInt(ctx, cx + 11, ry - 3, 1, 3, PALETTE.ABYSS);
      fillRectInt(ctx, cx - 10, ry - 5, 20, 2, PALETTE.STARK);
      fillRectInt(ctx, cx - 5, ry - 7, 10, 2, PALETTE.STARK);
      fillRectInt(ctx, cx - 1, ry - 8, 2, 1, PALETTE.STARK);
    }
  }

  function drawSinnerBase(ctx, rx, ry, cx, dim) {
    var relW = dim.relW;
    fillRectInt(ctx, rx, ry, relW, relW, PALETTE.ABYSS);

    // Inward-notched octagonal 1px #FFFFFF outer rail
    hlineInt(ctx, rx + 2, rx + relW - 3, ry, PALETTE.STARK);
    hlineInt(ctx, rx + 2, rx + relW - 3, ry + relW - 1, PALETTE.STARK);
    vlineInt(ctx, rx, ry + 2, ry + relW - 3, PALETTE.STARK);
    vlineInt(ctx, rx + relW - 1, ry + 2, ry + relW - 3, PALETTE.STARK);

    // 4 inward corner step pixels
    fillRectInt(ctx, rx + 1, ry + 1, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, rx + relW - 2, ry + 1, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, rx + 1, ry + relW - 2, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, rx + relW - 2, ry + relW - 2, 1, 1, PALETTE.STARK);

    // Midpoint flute studs at 2x/3x
    if (dim.scale >= 2) {
      var midY = ry + (relW >> 1) - 1;
      fillRectInt(ctx, rx + 1, midY, 1, 2, PALETTE.STARK);
      fillRectInt(ctx, rx + relW - 2, midY, 1, 2, PALETTE.STARK);
    }

    // 1px #FFFFFF inner rule (leaving 2px #000000 recessed flute)
    strokeRect1Int(ctx, rx + 3, ry + 3, relW - 6, relW - 6, PALETTE.STARK);

    // Downward shadow chevron breaking top rail & inner rule
    fillRectInt(ctx, cx - 4, ry, 8, 4, PALETTE.ABYSS);
    fillRectInt(ctx, cx - 4, ry, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, cx + 3, ry, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, cx - 3, ry + 1, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, cx + 2, ry + 1, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, cx - 2, ry + 2, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, cx + 1, ry + 2, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, cx - 1, ry + 3, 2, 1, PALETTE.STARK);
  }

  function drawFfaBase(ctx, rx, ry, dim) {
    var relW = dim.relW;
    var b = dim.ffaBreak;
    fillRectInt(ctx, rx, ry, relW, relW, PALETTE.ABYSS);

    // Detached 1px #FFFFFF edge rails
    hlineInt(ctx, rx + b, rx + relW - 1 - b, ry, PALETTE.STARK);
    hlineInt(ctx, rx + b, rx + relW - 1 - b, ry + relW - 1, PALETTE.STARK);
    vlineInt(ctx, rx, ry + b, ry + relW - 1 - b, PALETTE.STARK);
    vlineInt(ctx, rx + relW - 1, ry + b, ry + relW - 1 - b, PALETTE.STARK);

    // 4 isolated 1x1 corner pin-studs
    fillRectInt(ctx, rx, ry, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, rx + relW - 1, ry, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, rx, ry + relW - 1, 1, 1, PALETTE.STARK);
    fillRectInt(ctx, rx + relW - 1, ry + relW - 1, 1, 1, PALETTE.STARK);
  }

  function drawFallenBase(ctx, rx, ry, dim) {
    var relW = dim.relW;
    var arm = dim.fallArm;
    var t = dim.scale === 1 ? 1 : 2;
    fillRectInt(ctx, rx, ry, relW, relW, PALETTE.ABYSS);

    // Critique HIGH-4: Inset #444444 dotted spans +2px clear of fractured #555555 corners
    dottedHlineInt(ctx, rx + arm + 2, rx + relW - 1 - arm - 2, ry, PALETTE.ASH_DARK, 1, 2);
    dottedHlineInt(ctx, rx + arm + 2, rx + relW - 1 - arm - 2, ry + relW - 1, PALETTE.ASH_DARK, 1, 2);
    dottedVlineInt(ctx, rx, ry + arm + 2, ry + relW - 1 - arm - 2, PALETTE.ASH_DARK, 1, 2);
    dottedVlineInt(ctx, rx + relW - 1, ry + arm + 2, ry + relW - 1 - arm - 2, PALETTE.ASH_DARK, 1, 2);

    // 4 fractured #555555 corner L-brackets (drawn directly via fillRect, never DecoArt.Primitives)
    fillRectInt(ctx, rx, ry, arm, t, PALETTE.ASH_SLATE);
    fillRectInt(ctx, rx, ry, t, arm, PALETTE.ASH_SLATE);

    fillRectInt(ctx, rx + relW - arm, ry, arm, t, PALETTE.ASH_SLATE);
    fillRectInt(ctx, rx + relW - t, ry, t, arm, PALETTE.ASH_SLATE);

    fillRectInt(ctx, rx, ry + relW - t, arm, t, PALETTE.ASH_SLATE);
    fillRectInt(ctx, rx, ry + relW - arm, t, arm, PALETTE.ASH_SLATE);

    fillRectInt(ctx, rx + relW - arm, ry + relW - t, arm, t, PALETTE.ASH_SLATE);
    fillRectInt(ctx, rx + relW - t, ry + relW - arm, t, arm, PALETTE.ASH_SLATE);

    // Stone-crack fracture notches at 2x / 3x
    if (dim.scale >= 2) {
      fillRectInt(ctx, rx + arm - 3, ry, 1, t, PALETTE.ABYSS);
      fillRectInt(ctx, rx, ry + arm - 3, t, 1, PALETTE.ABYSS);
      fillRectInt(ctx, rx + relW - arm + 2, ry, 1, t, PALETTE.ABYSS);
      fillRectInt(ctx, rx + relW - t, ry + arm - 3, t, 1, PALETTE.ABYSS);
      fillRectInt(ctx, rx + arm - 3, ry + relW - t, 1, t, PALETTE.ABYSS);
      fillRectInt(ctx, rx, ry + relW - arm + 2, t, 1, PALETTE.ABYSS);
      fillRectInt(ctx, rx + relW - arm + 2, ry + relW - t, 1, t, PALETTE.ABYSS);
      fillRectInt(ctx, rx + relW - t, ry + relW - arm + 2, t, 1, PALETTE.ABYSS);
    }
  }

  function drawShadeBase(ctx, rx, ry, dim) {
    fillRectInt(ctx, rx, ry, dim.relW, dim.relW, PALETTE.ABYSS);
    // Critique CRITICAL-1: Corner-safe 1px dotted #666666 border (max_run === 1)
    drawDottedRect1(ctx, rx, ry, dim.relW, dim.relW, PALETTE.ASH_MID);
  }

  function drawFadingWellAccents(ctx, wellX, wellY, wellSize, dim, seat, opts) {
    var a = dim.fadeArm;
    var x2 = wellX + wellSize - 1;
    var y2 = wellY + wellSize - 1;
    // 1px #C8102E corner peril brackets on outermost wellRect perimeter (>=1px #000 from portrait)
    hlineInt(ctx, wellX, wellX + a - 1, wellY, PALETTE.ARTERIAL);
    vlineInt(ctx, wellX, wellY, wellY + a - 1, PALETTE.ARTERIAL);

    hlineInt(ctx, x2 - a + 1, x2, wellY, PALETTE.ARTERIAL);
    vlineInt(ctx, x2, wellY, wellY + a - 1, PALETTE.ARTERIAL);

    hlineInt(ctx, wellX, wellX + a - 1, y2, PALETTE.ARTERIAL);
    vlineInt(ctx, wellX, y2 - a + 1, y2, PALETTE.ARTERIAL);

    hlineInt(ctx, x2 - a + 1, x2, y2, PALETTE.ARTERIAL);
    vlineInt(ctx, x2, y2 - a + 1, y2, PALETTE.ARTERIAL);

    // Final Grace (grace === 1): twin midpoint ticks (optional deterministic 500ms 1-bit toggle)
    if (seat.grace === 1) {
      var showTicks = true;
      if (opts && opts.phaseMs != null && !opts.reducedMotion) {
        showTicks = (((opts.phaseMs / 500) | 0) % 2) === 0;
      }
      if (showTicks) {
        var midY = wellY + (wellSize >> 1);
        fillRectInt(ctx, wellX, midY, 1, 2, PALETTE.ARTERIAL);
        fillRectInt(ctx, x2, midY, 1, 2, PALETTE.ARTERIAL);
      }
    }
  }

  function drawNameplate(ctx, rx, npY, cx, dim, seat) {
    var relW = dim.relW;
    var npH = dim.npH;
    var fs = dim.fontScale;
    var textY = npY + Math.floor((npH - 5 * fs) / 2) + (fs === 1 && seat.base === "SAINT" ? 1 : 0);

    if (seat.base === "SAINT") {
      fillRectInt(ctx, rx, npY, relW, npH, PALETTE.STARK);
      fillRectInt(ctx, cx - 1, npY, 2, 2, PALETTE.ABYSS);
      drawPixelTextCentered(ctx, seat.initials, cx, textY, PALETTE.ABYSS, fs);
    } else if (seat.base === "SINNER") {
      fillRectInt(ctx, rx, npY, relW, npH, PALETTE.ABYSS);
      hlineInt(ctx, rx, rx + relW - 1, npY, PALETTE.STARK);
      hlineInt(ctx, rx, rx + relW - 1, npY + npH - 1, PALETTE.STARK);
      vlineInt(ctx, rx + 3, npY + 2, npY + npH - 3, PALETTE.STARK);
      vlineInt(ctx, rx + relW - 4, npY + 2, npY + npH - 3, PALETTE.STARK);
      drawPixelTextCentered(ctx, seat.initials, cx, textY, PALETTE.STARK, fs);
    } else if (seat.base === "FFA") {
      fillRectInt(ctx, rx, npY, relW, npH, PALETTE.ABYSS);
      hlineInt(ctx, rx + dim.ffaBreak, rx + relW - 1 - dim.ffaBreak, npY, PALETTE.STARK);
      hlineInt(ctx, rx + dim.ffaBreak, rx + relW - 1 - dim.ffaBreak, npY + npH - 1, PALETTE.STARK);
      drawPixelTextCentered(ctx, seat.initials, cx, textY, PALETTE.STARK, fs);
    } else if (seat.base === "FALLEN") {
      fillRectInt(ctx, rx, npY, relW, npH, PALETTE.ABYSS);
      dottedHlineInt(ctx, rx, rx + relW - 1, npY, PALETTE.ASH_DARK, 1, 2);
      dottedHlineInt(ctx, rx, rx + relW - 1, npY + npH - 1, PALETTE.ASH_DARK, 1, 2);
      /* Wave 8 Visual Craft #6: ASH_MID (#666666, still 0% #FFFFFF) for crisp legibility under crimson strike */
      drawPixelTextCentered(ctx, seat.initials, cx, textY, PALETTE.ASH_MID, fs);
      // Crisp 1px #C8102E horizontal verdict strike
      hlineInt(ctx, rx + 4, rx + relW - 5, npY + Math.floor(npH / 2), PALETTE.ARTERIAL);
    } else {
      // SHADE: 0% #FFFFFF, 0% #C8102E
      fillRectInt(ctx, rx, npY, relW, npH, PALETTE.ABYSS);
      dottedHlineInt(ctx, rx, rx + relW - 1, npY, PALETTE.ASH_MID, 1, 2);
      dottedHlineInt(ctx, rx, rx + relW - 1, npY + npH - 1, PALETTE.ASH_MID, 1, 2);
      drawPixelTextCentered(ctx, seat.initials, cx, textY, PALETTE.ASH_MID, fs);
    }
  }

  function drawCornerBrackets(ctx, bx0, by0, bx1, by1, arm, thick, color, withEars) {
    // Top-Left
    fillRectInt(ctx, bx0, by0, arm, thick, color);
    fillRectInt(ctx, bx0, by0, thick, arm, color);
    // Top-Right
    fillRectInt(ctx, bx1 - arm, by0, arm, thick, color);
    fillRectInt(ctx, bx1 - thick, by0, thick, arm, color);
    // Bottom-Left
    fillRectInt(ctx, bx0, by1 - thick, arm, thick, color);
    fillRectInt(ctx, bx0, by1 - arm, thick, arm, color);
    // Bottom-Right
    fillRectInt(ctx, bx1 - arm, by1 - thick, arm, thick, color);
    fillRectInt(ctx, bx1 - thick, by1 - arm, thick, arm, color);

    if (withEars) {
      fillRectInt(ctx, bx0 - 1, by0 - 1, 2, 2, color);
      fillRectInt(ctx, bx1 - 1, by0 - 1, 2, 2, color);
      fillRectInt(ctx, bx0 - 1, by1 - 1, 2, 2, color);
      fillRectInt(ctx, bx1 - 1, by1 - 1, 2, 2, color);
    }
  }

  // ---------------------------------------------------------------------------
  // 6. PUBLIC API: drawSeatReliquary(ctx, seat, box, opts)
  // ---------------------------------------------------------------------------
  function drawSeatReliquary(ctx, rawSeat, box, opts) {
    if (!ctx) throw new TypeError("OLMBoardArt.drawSeatReliquary: ctx is required");
    var b = box || { x: 0, y: 0, w: 84, h: 102 };
    var o = opts || {};
    var seat = normalizeReliquarySeat(rawSeat, o);

    // Exact integer scale selection clamped to {1, 2, 3} (Wave 8 W7-3: honors portraitScale & portraitSize)
    var derivedPortScale = (o.portraitSize != null && Number.isFinite(Number(o.portraitSize)))
      ? Math.round(Number(o.portraitSize) / 36)
      : ((b.portraitSize != null && Number.isFinite(Number(b.portraitSize)))
          ? Math.round(Number(b.portraitSize) / 36)
          : undefined);
    var rawScale = firstDefined(o.scale, b.scale, o.portraitScale, b.portraitScale, derivedPortScale);
    var scale;
    if (rawScale !== undefined) {
      scale = Math.max(1, Math.min(3, snapInt(rawScale)));
    } else {
      scale = b.w >= 132 ? 3 : (b.w >= 88 ? 2 : 1);
    }
    var dim = DIMENSIONS[scale];
    var relW = dim.relW;
    var wellSize = dim.wellSize;
    var pSize = dim.pSize;

    var showNameplate = o.showNameplate !== undefined ? Boolean(o.showNameplate) : Boolean(seat.initials);
    var npH = showNameplate ? dim.npH : 0;

    // Medallion positioning (strictly integer)
    var cx = snapInt(firstDefined(b.cx, b.x + b.w / 2));
    var rx = cx - (relW >> 1);
    var ry;
    if (b.cy !== undefined && b.cy !== null) {
      ry = snapInt(b.cy - relW / 2);
    } else if (b.frameRect && b.frameRect.y !== undefined) {
      ry = snapInt(b.frameRect.y);
    } else {
      var blockH = relW + (showNameplate ? dim.npGap + npH : 0);
      ry = Math.max(snapInt(b.y) + 6, snapInt(b.y + (b.h - blockH) / 2));
    }

    var wellX = rx + dim.frameThick;
    var wellY = ry + dim.frameThick;
    var portX = wellX + dim.wellPad;
    var portY = wellY + dim.wellPad;

    // Critique MEDIUM-9: no dangling npGap when showNameplate === false
    var npX = rx;
    var npY = showNameplate ? (ry + relW + dim.npGap) : (ry + relW);

    // Symmetric slash endpoints (Critique HIGH-5)
    var slashEndpoints = {
      x0: wellX + wellSize - 4,
      y0: wellY + 2,
      x1: wellX + 2,
      y1: wellY + wellSize - 4
    };

    var portraitReady = false;
    var inWellShadeMarkDrawn = false;

    // Context entry guard (Spec 08 §2.2)
    ctx.save();
    try {
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.shadowColor = "transparent";

      // Layer 1: Optional background clear
      if (o.clearBg) {
        fillRectInt(ctx, b.x, b.y, b.w, b.h, PALETTE.ABYSS);
      }

      // Layer 2: Base Frame Architecture
      if (seat.base === "SAINT") {
        drawSaintBase(ctx, rx, ry, cx, dim);
      } else if (seat.base === "SINNER") {
        drawSinnerBase(ctx, rx, ry, cx, dim);
      } else if (seat.base === "FFA") {
        drawFfaBase(ctx, rx, ry, dim);
      } else if (seat.base === "FALLEN") {
        drawFallenBase(ctx, rx, ry, dim);
      } else {
        drawShadeBase(ctx, rx, ry, dim);
      }

      // Layer 3: Portrait Well Obsidian Mat (>= 2px per side)
      fillRectInt(ctx, wellX, wellY, wellSize, wellSize, PALETTE.ABYSS);

      // Layer 4: Animated 1-Bit Camera Loop (Track 4) or Integer-Scaled JJ99 Noir Portrait
      var camMod = (typeof window !== "undefined" && window.OLMCameraAvatar)
        || (typeof globalThis !== "undefined" && globalThis.OLMCameraAvatar) || null;
      var seatLoop = (o.avatarLoops && (o.avatarLoops[seat.id] || o.avatarLoops[String(seat.id)])) || null;
      var loopPlayer = (camMod && seatLoop && typeof camMod.createLoopPlayer === "function")
        ? camMod.createLoopPlayer(seatLoop) : null;
      var loopRendered = false;
      if (loopPlayer) {
        var rOpts = seat.base === "SHADE" ? camMod.RENDER_OPTS.SHADE
          : (seat.base === "FALLEN" ? camMod.RENDER_OPTS.CLAIMED
          : (o.reducedMotion ? camMod.RENDER_OPTS.REDUCED : camMod.RENDER_OPTS.LIVE));
        var nowTick = (typeof o.phaseMs === "number" && isFinite(o.phaseMs)) ? o.phaseMs : Date.now();
        loopRendered = Boolean(loopPlayer.renderFrame(ctx, portX, portY, pSize, pSize, nowTick, rOpts));
        if (loopRendered) portraitReady = true;
      }

      if (!loopRendered) {
        var srcImg = resolvePortraitSheet(o);
        var col = seat.portraitIndex % 4;
        var row = (seat.portraitIndex / 4) | 0;
        var sx = col * 36;
        var sy = row * 36;

        if (seat.base === "SHADE") {
          var shadeSheet = getShadePortraitSheet(srcImg);
          if (shadeSheet) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(shadeSheet, sx, sy, 36, 36, portX, portY, pSize, pSize);
            portraitReady = true;
          } else {
            drawGeometricBustFallback(ctx, portX, portY, pSize, scale, PALETTE.ASH_MID);
          }
        } else if (isImageDrawable(srcImg)) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(srcImg, sx, sy, 36, 36, portX, portY, pSize, pSize);
          portraitReady = true;
        } else {
          drawGeometricBustFallback(ctx, portX, portY, pSize, scale, PALETTE.STARK);
        }
      }

      // Layer 5: Portrait Well Overlays
      if (seat.fading) {
        drawFadingWellAccents(ctx, wellX, wellY, wellSize, dim, seat, o);
      } else if (seat.base === "FALLEN") {
        // Pure 1-bit Bayer 4x4 62.5% (10/16) #000000 mourning shroud
        if (!loopRendered) applyBayer4Shroud(ctx, portX, portY, pSize, pSize, 10);
        // Critique HIGH-5: Symmetric 4x4 #000000 halo + 2x2 #C8102E diagonal verdict slash
        bresenhamBrush(ctx, slashEndpoints.x0, slashEndpoints.y0, slashEndpoints.x1, slashEndpoints.y1, PALETTE.ABYSS, 4, -1);
        bresenhamBrush(ctx, slashEndpoints.x0, slashEndpoints.y0, slashEndpoints.x1, slashEndpoints.y1, PALETTE.ARTERIAL, 2, 0);
      } else if (seat.base === "SHADE") {
        // Pure 1-bit Bayer 4x4 25% (4/16) #000000 veil (0% #FFFFFF, 0% #C8102E)
        if (!loopRendered) applyBayer4Shroud(ctx, portX, portY, pSize, pSize, 4);
        // Critique HIGH-6: Unified 9x9 SHADE mask; never occlude 1x or duplicate renderBoard badges
        var wantInWellShade = o.showInWellShadeMark != null
          ? Boolean(o.showInWellShadeMark)
          : (scale >= 2 && o.fromRenderBoard !== true);
        if (wantInWellShade) {
          stampBitmapWithHalo(
            ctx,
            SHADE_MASK_9X9,
            wellX + wellSize - 10,
            wellY + 1,
            { "1": PALETTE.ASH_MID, "0": PALETTE.ABYSS },
            PALETTE.ABYSS,
            1
          );
          inWellShadeMarkDrawn = true;
        }
      }

      // Layer 6: Bottom Nameplate Plinth
      if (showNameplate) {
        drawNameplate(ctx, rx, npY, cx, dim, seat);
      }

      // Layer 7: Fading Nameplate Peril Underline (1px #C8102E + flanking studs)
      if (seat.fading && showNameplate) {
        var perilY = npY + npH + 1;
        hlineInt(ctx, rx + 2, rx + relW - 3, perilY, PALETTE.ARTERIAL);
        if (scale === 1) {
          fillRectInt(ctx, rx, perilY, 1, 1, PALETTE.ARTERIAL);
          fillRectInt(ctx, rx + relW - 1, perilY, 1, 1, PALETTE.ARTERIAL);
        } else {
          fillRectInt(ctx, rx, npY + npH, 2, 2, PALETTE.ARTERIAL);
          fillRectInt(ctx, rx + relW - 2, npY + npH, 2, 2, PALETTE.ARTERIAL);
        }
      }

      // Layer 8: Active Turn Diadem + Outer Stepped Brackets + Targeting/Selection
      var bx0 = rx - dim.brkGap;
      var by0 = ry - dim.brkGap;
      var bx1 = rx + relW + dim.brkGap;
      var by1 = ry + relW + dim.brkGap;
      var crestTopY = seat.base === "SAINT" ? (ry - dim.spireH) : ry;
      var crownX = cx - (dim.diademW >> 1);
      var crownY = crestTopY;
      var crownW = seat.base === "SAINT" ? (scale === 1 ? 18 : (scale === 2 ? 26 : 34)) : 0;
      var crownH = seat.base === "SAINT" ? dim.spireH : 0;

      if (seat.active) {
        var diademScale = scale === 3 ? 2 : 1;
        var diademY = crestTopY - dim.diademGap - dim.diademH;
        var isLocalAction = Boolean(seat.isLocal && o.isActionPhase);
        var turnCol = isLocalAction ? PALETTE.ARTERIAL : PALETTE.STARK;
        stampBitmap(ctx, ACTIVE_DIADEM_20X7, crownX, diademY, { "1": turnCol }, diademScale);
        if (seat.isLocal) {
          // R2 Stepped Double-Frame + Corner Finials for local active turn (#FFFFFF Talk / #C8102E Action)
          strokeRect1Int(ctx, rx - 2, ry - 2, relW + 4, relW + 4, turnCol);
          hlineInt(ctx, bx0 + dim.brkArm + 1, bx1 - dim.brkArm - 2, by0, turnCol);
          hlineInt(ctx, bx0 + dim.brkArm + 1, bx1 - dim.brkArm - 2, by1 - 1, turnCol);
          vlineInt(ctx, bx0, by0 + dim.brkArm + 1, by1 - dim.brkArm - 2, turnCol);
          vlineInt(ctx, bx1 - 1, by0 + dim.brkArm + 1, by1 - dim.brkArm - 2, turnCol);
        }
        drawCornerBrackets(ctx, bx0, by0, bx1, by1, dim.brkArm, 2, turnCol, true);
        crownY = diademY;
        crownW = Math.max(crownW, dim.diademW);
        crownH = ry - diademY;
      }

      // Critique CRITICAL-3 & Fix #3: lethalTarget / selected brackets render IN-PLACE at bx0..bx1 (zero outward expansion into badges/pips!)
      if (seat.lethalTarget) {
        drawCornerBrackets(
          ctx,
          bx0, by0, bx1, by1,
          dim.brkArm, 2, PALETTE.ARTERIAL, seat.active
        );
      } else if (seat.selected && !seat.active) {
        drawCornerBrackets(ctx, bx0, by0, bx1, by1, Math.max(5, dim.brkArm - 2), 1, PALETTE.STARK, false);
      }
    } finally {
      ctx.restore();
    }

    // Compute exact integer layout metrics & anchors (Critique HIGH-8, MEDIUM-9)
    var frameRect = { x: rx, y: ry, w: relW, h: relW };
    var wellRect = { x: wellX, y: wellY, w: wellSize, h: wellSize };
    var portraitRect = { x: portX, y: portY, w: pSize, h: pSize };
    var nameplateRect = { x: npX, y: npY, w: relW, h: npH };
    var activeBracketRect = { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 };
    var crownRect = { x: cx - (crownW >> 1), y: crownY, w: crownW, h: crownH };

    var outX0 = seat.active ? (bx0 - 1) : (seat.base === "SAINT" ? rx - 1 : rx);
    var outX1 = seat.active ? (bx1 + 1) : (seat.base === "SAINT" ? rx + relW + 1 : rx + relW);
    var outY0 = Math.min(crownY, seat.active ? (by0 - 1) : (seat.base === "SAINT" ? ry - 1 : ry));
    // Critique HIGH-8: expand outerBbox bottom by +2 when fading peril underline is drawn
    var npBottom = showNameplate ? (npY + npH + (seat.fading ? 2 : 0)) : (ry + relW);
    var outY1 = Math.max(npBottom, seat.active ? (by1 + 1) : (seat.base === "SAINT" ? ry + relW + 1 : ry + relW));
    var outerBbox = { x: outX0, y: outY0, w: outX1 - outX0, h: outY1 - outY0 };

    var pipMode = firstDefined(b.pipMode, (b.compact ? "bottom_rail" : "vertical_right"));
    var compact = pipMode === "bottom_rail";
    var badgeLeftX = (seat.active ? bx0 : rx) - 13;
    var badgeRightX = (seat.active ? bx1 : rx + relW) + 2;
    var badgePitch = (scale === 1 && firstDefined(b.viewportW, 1280) >= 768) ? 11 : 12;

    // Critique HIGH-8: bottom_rail pip y unconditionally locked at npRect.y + npRect.h + 4
    var graceBottomY = nameplateRect.y + nameplateRect.h + 4;
    var graceRightX = (seat.active ? bx1 + 2 : rx + relW + 3);
    var graceRightY = snapInt(ry + (relW - 53) / 2);

    var anchors = Object.freeze({
      center:           { x: cx, y: snapInt(ry + relW / 2) },
      portraitCenter:   { x: snapInt(portX + pSize / 2), y: snapInt(portY + pSize / 2) },
      crownApex:        { x: cx, y: outY0 },
      nameplateCenter:  { x: cx, y: snapInt(nameplateRect.y + nameplateRect.h / 2) },
      pipAnchor:        compact
                          ? { x: cx, y: graceBottomY, mode: "bottom_rail" }
                          : { x: graceRightX, y: graceRightY, mode: "vertical_right" },
      graceRight:       { x: graceRightX, y: graceRightY },
      graceBottom:      { cx: cx, y: graceBottomY },
      badgeTopLeft:     { x: badgeLeftX, y: ry },
      badgeLeftCol:     { x: badgeLeftX, y: ry, step: badgePitch },
      badgeLeftAnchor:  { x: badgeLeftX, y: ry, pitch: badgePitch },
      badgeRightAnchor: { x: badgeRightX, y: ry, pitch: 12 },
      calloutOrigin:    { x: cx, y: outY0 - 4 },
      claimedOrigin:    { x: snapInt(portX + pSize / 2), y: snapInt(portY + pSize / 2) },
      slashEndpoints:   slashEndpoints,
      flashRect:        frameRect,
      recoilBounds:     outerBbox
    });

    return {
      scale: scale,
      portraitReady: portraitReady,
      inWellShadeMarkDrawn: inWellShadeMarkDrawn,
      isActive: seat.active,
      compact: compact,
      pipMode: pipMode,
      viewportW: firstDefined(b.viewportW, o.viewportW, 1280),
      viewportH: firstDefined(b.viewportH, o.viewportH, 800),
      safeRect: firstDefined(b.safeRect, o.safeRect, null),
      resolvedState: {
        base: seat.base,
        active: seat.active,
        fading: seat.fading,
        selected: seat.selected,
        lethalTarget: seat.lethalTarget
      },
      frameRect: frameRect,
      wellRect: wellRect,
      portraitRect: portraitRect,
      nameplateRect: nameplateRect,
      crownRect: crownRect,
      activeBracketRect: activeBracketRect,
      outerBbox: outerBbox,
      anchors: anchors
    };
  }

  return Object.freeze({
    PALETTE: PALETTE,
    RGBA: RGBA,
    BAYER_4X4: BAYER_4X4,
    DIMENSIONS: DIMENSIONS,
    ACTIVE_DIADEM_20X7: ACTIVE_DIADEM_20X7,
    SHADE_MASK_9X9: SHADE_MASK_9X9,
    FONT_3X5: FONT_3X5,
    firstDefined: firstDefined,
    snapInt: snapInt,
    drawDottedRect1: drawDottedRect1,
    drawPixelTextCentered: drawPixelTextCentered,
    normalizeReliquarySeat: normalizeReliquarySeat,
    drawSeatReliquary: drawSeatReliquary
  });
});

    return module.exports;
  })(_sandboxRoot, _sandboxRoot);

  // === PART 3: GRACE PIPS, STATUS BADGES, CALLOUTS & ANCHORS ===
  var _pipsBadges = (function (window, globalThis) {
    var module = { exports: {} };
    var exports = module.exports;
/* ============================================================================
 * ONE LAST MERCY — Phase 2D Part: Grace Pips, Status Badges, Callouts & Anchors
 * File: src/parts/part_pips_badges.js
 * Exports:
 *   - drawSeatGracePips(ctx, seat, box, opts)
 *   - drawSeatStatusBadges(ctx, seat, box, opts)
 *   - drawSeatCallout(ctx, callout, box, opts)
 *   - getSeatAnchors(box, opts)
 *   - Constants: PALETTE, BADGE_PRIORITY, CALLOUT_DEFAULTS, FONT_3X5,
 *                GRACE_PIP_BITMAPS, STATUS_BADGE_BITMAPS
 *
 * Constitution:
 *   - Pure 1-bit integer pixel craft (Math.round / integer fillRect ONLY)
 *   - Zero fractional alpha (globalAlpha === 1), zero gradients, zero blur
 *   - Zero ctx.stroke / arc / ellipse / fillText
 *   - Strict 7-token palette (#000000, #FFFFFF, #444444, #555555, #666666,
 *     #888888, #C8102E); direct fillRect for #555555 (never via DecoArt.Primitives)
 *   - Applies all Wave 3 Critique fixes (P1-P4, B1-B5)
 * ============================================================================ */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module && module.exports) {
    module.exports = api;
  }
  if (typeof root !== "undefined" && root) {
    root.OLMBoardArtPartPipsBadges = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  /* --------------------------------------------------------------------------
   * 1. FROZEN PALETTE & CONSTANTS
   * -------------------------------------------------------------------------- */
  var PALETTE = Object.freeze({
    ABYSS:     "#000000",
    STARK:     "#FFFFFF",
    ASH_DARK:  "#444444",
    ASH_SLATE: "#555555",
    ASH_MID:   "#666666",
    ASH_LIGHT: "#888888",
    ARTERIAL:  "#C8102E"
  });

  var BADGE_PRIORITY = Object.freeze([
    "AIMING",
    "BLEEDING",
    "SWORN",
    "TAXED",
    "SHADE"
  ]);

  var BADGE_ALIASES = Object.freeze({
    AIMING:       "AIMING",
    TARGETED:     "AIMING",
    BLEEDING:     "BLEEDING",
    VENOM:        "BLEEDING",
    POISONED:     "BLEEDING",
    SWORN:        "SWORN",
    OATH:         "SWORN",
    PROTECTED:    "SWORN",
    TAXED:        "TAXED",
    TOLL:         "TAXED",
    SHAKEN:       "TAXED",
    SHADE:        "SHADE",
    DISCONNECTED: "SHADE",
    BOT:          "SHADE"
  });

  var CALLOUT_DEFAULTS = Object.freeze({
    GRACE_LOSS: Object.freeze({ text: "\u22121 GRACE", color: PALETTE.ARTERIAL, border: PALETTE.ARTERIAL, lethal: true,  riseDesktop: 18, riseMobile: 12, mode: "float" }),
    GRACE_GAIN: Object.freeze({ text: "+1 GRACE",      color: PALETTE.STARK,    border: PALETTE.STARK,    lethal: false, riseDesktop: 18, riseMobile: 12, mode: "float" }),
    VENOM_TICK: Object.freeze({ text: "\u22121 VENOM", color: PALETTE.ARTERIAL, border: PALETTE.ARTERIAL, lethal: true,  riseDesktop: 18, riseMobile: 12, mode: "float" }),
    SWORN:      Object.freeze({ text: "SWORN",         color: PALETTE.STARK,    border: PALETTE.STARK,    lethal: false, riseDesktop: 14, riseMobile: 10, mode: "float" }),
    TAXED:      Object.freeze({ text: "TAXED",         color: PALETTE.STARK,    border: PALETTE.STARK,    lethal: false, riseDesktop: 14, riseMobile: 10, mode: "float" }),
    CLAIMED:    Object.freeze({ text: "CLAIMED",       color: PALETTE.ARTERIAL, border: PALETTE.ARTERIAL, lethal: true,  riseDesktop: 0,  riseMobile: 0,  mode: "center" })
  });

  // Ordered Bayer 4x4 threshold matrix (0..15) for deterministic 50% dissolve (tNorm in [0.85, 0.95))
  var BAYER_4X4 = Object.freeze([
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ]);

  /* --------------------------------------------------------------------------
   * 2. EXACT 1-BIT BITMAPS: GRACE PIPS (7x9 & 5x7), HALOS, STATUS BADGES (9x9)
   * -------------------------------------------------------------------------- */
  var GRACE_PIP_7X9_FILLED = Object.freeze([
    "...1...",
    "..111..",
    ".11111.",
    "1110111",
    ".11111.",
    "..111..",
    "...1...",
    "..111..",
    ".11111."
  ]);

  var GRACE_PIP_7X9_CRITICAL = Object.freeze([
    "...C...",
    "..CCC..",
    ".CCGCC.",
    "CCCCCCC",
    ".CCCCC.",
    "..CCC..",
    "...C...",
    "..CCC..",
    ".CCCCC."
  ]);

  var GRACE_PIP_7X9_EMPTY = Object.freeze([
    "...1...",
    "..101..",
    ".10001.",
    "1000001",
    ".10001.",
    "..101..",
    "...1...",
    "..101..",
    ".10101."
  ]);

  var GRACE_PIP_7X9_ZERO_STRUCK = Object.freeze([
    "...1..1",
    "..1011.",
    ".10011.",
    "1001001",
    ".11001.",
    ".1101..",
    "1..1...",
    "..101..",
    ".10101."
  ]);

  var GRACE_PIP_5X7_FILLED = Object.freeze([
    "..1..",
    ".111.",
    "11011",
    ".111.",
    "..1..",
    ".111.",
    "11111"
  ]);

  var GRACE_PIP_5X7_CRITICAL = Object.freeze([
    "..C..",
    ".CGC.",
    "CCCCC",
    ".CCC.",
    "..C..",
    ".CCC.",
    "CCCCC"
  ]);

  var GRACE_PIP_5X7_EMPTY = Object.freeze([
    "..1..",
    ".101.",
    "10001",
    ".101.",
    "..1..",
    ".101.",
    "10101"
  ]);

  var GRACE_PIP_5X7_ZERO_STRUCK = Object.freeze([
    "..1.1",
    ".101.",
    "10101",
    ".101.",
    "1.1..",
    ".101.",
    "10101"
  ]);

  var HALO_FULL_GRACE_7X3 = Object.freeze([
    "...1...",
    "1.111.1",
    "...1..."
  ]);

  var HALO_RAIL_DIAMOND_3X3 = Object.freeze([
    ".1.",
    "111",
    ".1."
  ]);

  var GRACE_PIP_BITMAPS = Object.freeze({
    STD_FILLED:       GRACE_PIP_7X9_FILLED,
    STD_CRITICAL:     GRACE_PIP_7X9_CRITICAL,
    STD_EMPTY:        GRACE_PIP_7X9_EMPTY,
    STD_ZERO_STRUCK:  GRACE_PIP_7X9_ZERO_STRUCK,
    CMP_FILLED:       GRACE_PIP_5X7_FILLED,
    CMP_CRITICAL:     GRACE_PIP_5X7_CRITICAL,
    CMP_EMPTY:        GRACE_PIP_5X7_EMPTY,
    CMP_ZERO_STRUCK:  GRACE_PIP_5X7_ZERO_STRUCK,
    HALO_7X3:         HALO_FULL_GRACE_7X3,
    HALO_DIAMOND_3X3: HALO_RAIL_DIAMOND_3X3
  });

  var STATUS_BADGE_BITMAPS = Object.freeze({
    SWORN: Object.freeze([
      ".1111111.",
      "110010011",
      "100010001",
      "100010001",
      "100010001",
      ".1000001.",
      ".1001001.",
      "..10001..",
      "...111..."
    ]),
    TAXED: Object.freeze([
      "..11111..",
      ".1000001.",
      "100000101",
      "100001001",
      "100010001",
      "100100001",
      "101000001",
      ".1000001.",
      "..11111.."
    ]),
    BLEEDING: Object.freeze([
      "....C....",
      "...CCC...",
      "..CCCCC..",
      ".CCGCCCC.",
      ".CCCCCCC.",
      "CCCCCCCCC",
      "CCCCCCCCC",
      ".CCCCCCC.",
      "..CCCCC.."
    ]),
    AIMING: Object.freeze([
      "CC..C..CC",
      "C.......C",
      "....C....",
      ".........",
      "C.C.C.C.C",
      ".........",
      "....C....",
      "C.......C",
      "CC..C..CC"
    ]),
    SHADE: Object.freeze([
      ".1111111.",
      "111111111",
      "100111001",
      "100111001",
      "111101111",
      ".1111111.",
      ".1010101.",
      "..10101..",
      "...101..."
    ])
  });

  /* --------------------------------------------------------------------------
   * 3. COMPLETE 3x5 1-BIT PIXEL FONT (INCLUDES +, -, U+2212, A-Z, 0-9, ., :, !, /)
   * -------------------------------------------------------------------------- */
  var FONT_3X5 = Object.freeze({
    " ": ["...", "...", "...", "...", "..."],
    "+": ["...", ".1.", "111", ".1.", "..."],
    "-": ["...", "...", "111", "...", "..."],
    ".": ["...", "...", "...", "...", ".1."],
    ":": ["...", ".1.", "...", ".1.", "..."],
    "!": [".1.", ".1.", ".1.", "...", ".1."],
    "/": ["..1", "..1", ".1.", "1..", "1.."],
    "#": [".1.1.", "11111", ".1.1.", "11111", ".1.1."],
    "\u00B7": [".", ".", "1", ".", "."],
    "\u00D7": ["...", "1.1", ".1.", "1.1", "..."],
    "(": [".1", "1.", "1.", "1.", ".1"],
    ")": ["1.", ".1", ".1", ".1", "1."],
    "0": ["111", "1.1", "1.1", "1.1", "111"],
    "1": [".1.", "11.", ".1.", ".1.", "111"],
    "2": ["111", "..1", "111", "1..", "111"],
    "3": ["111", "..1", "111", "..1", "111"],
    "4": ["1.1", "1.1", "111", "..1", "..1"],
    "5": ["111", "1..", "111", "..1", "111"],
    "6": ["111", "1..", "111", "1.1", "111"],
    "7": ["111", "..1", "..1", ".1.", ".1."],
    "8": ["111", "1.1", "111", "1.1", "111"],
    "9": ["111", "1.1", "111", "..1", "111"],
    "A": [".1.", "1.1", "111", "1.1", "1.1"],
    "B": ["11.", "1.1", "11.", "1.1", "11."],
    "C": ["111", "1..", "1..", "1..", "111"],
    "D": ["11.", "1.1", "1.1", "1.1", "11."],
    "E": ["111", "1..", "11.", "1..", "111"],
    "F": ["111", "1..", "11.", "1..", "1.."],
    "G": ["111", "1..", "1.1", "1.1", "111"],
    "H": ["1.1", "1.1", "111", "1.1", "1.1"],
    "I": ["111", ".1.", ".1.", ".1.", "111"],
    "J": ["..1", "..1", "..1", "1.1", "111"],
    "K": ["1.1", "1.1", "11.", "1.1", "1.1"],
    "L": ["1..", "1..", "1..", "1..", "111"],
    "M": ["1...1", "11.11", "1.1.1", "1...1", "1...1"],
    "N": ["111", "1.1", "1.1", "1.1", "1.1"],
    "O": ["111", "1.1", "1.1", "1.1", "111"],
    "P": ["111", "1.1", "111", "1..", "1.."],
    "Q": ["111", "1.1", "1.1", "111", "..1"],
    "R": ["11.", "1.1", "11.", "1.1", "1.1"],
    "S": ["111", "1..", "111", "..1", "111"],
    "T": ["111", ".1.", ".1.", ".1.", ".1."],
    "U": ["1.1", "1.1", "1.1", "1.1", "111"],
    "V": ["1.1", "1.1", "1.1", "1.1", ".1."],
    "W": ["1...1", "1...1", "1.1.1", "11.11", ".1.1."],
    "X": ["1.1", "1.1", ".1.", "1.1", "1.1"],
    "Y": ["1.1", "1.1", ".1.", ".1.", ".1."],
    "Z": ["111", "..1", ".1.", "1..", "111"]
  });

  /* --------------------------------------------------------------------------
   * 4. LOW-LEVEL INTEGER HELPERS (ZERO FRACTIONAL ALPHA, ZERO AA)
   * -------------------------------------------------------------------------- */
  function toInt(v) {
    var n = Math.round(Number(v) || 0) | 0;
    return n === 0 ? 0 : n;
  }

  function clampInt(v, lo, hi) {
    var n = toInt(v);
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }

  function enter1BitContext(ctx) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowColor = "transparent";
  }

  function fillIntRect(ctx, x, y, w, h, color) {
    var ix = toInt(x);
    var iy = toInt(y);
    var iw = toInt(w);
    var ih = toInt(h);
    if (iw <= 0 || ih <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(ix, iy, iw, ih);
  }

  function bayer50Pass(px, py) {
    return BAYER_4X4[((py & 3) << 2) | (px & 3)] < 8;
  }

  function fillIntRectDither(ctx, x, y, w, h, color, dither50) {
    if (!dither50) {
      fillIntRect(ctx, x, y, w, h, color);
      return;
    }
    var ix = toInt(x);
    var iy = toInt(y);
    var iw = toInt(w);
    var ih = toInt(h);
    if (iw <= 0 || ih <= 0) return;
    ctx.fillStyle = color;
    for (var dy = 0; dy < ih; dy++) {
      var py = iy + dy;
      for (var dx = 0; dx < iw; dx++) {
        var px = ix + dx;
        if (bayer50Pass(px, py)) {
          ctx.fillRect(px, py, 1, 1);
        }
      }
    }
  }

  function stampBitmap(ctx, bitmap, x, y, scale, colorMap) {
    var ix = toInt(x);
    var iy = toInt(y);
    var s = Math.max(1, toInt(scale || 1));
    var rows = bitmap.length;
    for (var r = 0; r < rows; r++) {
      var row = bitmap[r];
      var cols = row.length;
      for (var c = 0; c < cols; c++) {
        var ch = row.charAt(c);
        if (ch === ".") continue;
        var col = colorMap[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ix + c * s, iy + r * s, s, s);
      }
    }
  }

  function stampChebyshevHalo(ctx, bitmap, x, y, scale) {
    var ix = toInt(x);
    var iy = toInt(y);
    var s = Math.max(1, toInt(scale || 1));
    var rows = bitmap.length;
    ctx.fillStyle = PALETTE.ABYSS;
    for (var r = 0; r < rows; r++) {
      var row = bitmap[r];
      var cols = row.length;
      for (var c = 0; c < cols; c++) {
        if (row.charAt(c) === ".") continue;
        // 3s x 3s Chebyshev-1 knockout centered on cell (c, r)
        ctx.fillRect(ix + (c - 1) * s, iy + (r - 1) * s, 3 * s, 3 * s);
      }
    }
  }

  function normalizeBoxGeometry(box, opts) {
    var b = box || {};
    var o = opts || {};
    var fx, fy, fw, fh;
    if (b.frameRect) {
      fx = toInt(b.frameRect.x);
      fy = toInt(b.frameRect.y);
      fw = Math.max(1, toInt(b.frameRect.w));
      fh = Math.max(1, toInt(b.frameRect.h));
    } else {
      fw = Math.max(1, toInt(b.w != null ? b.w : 48));
      fh = Math.max(1, toInt(b.frameH != null ? b.frameH : fw));
      fx = toInt(b.x != null ? b.x : ((b.cx != null ? b.cx : 0) - (fw >> 1)));
      fy = toInt(b.y != null ? b.y : ((b.cy != null ? b.cy : 0) - (fh >> 1)));
    }

    var portraitRect;
    if (b.portraitRect) {
      portraitRect = {
        x: toInt(b.portraitRect.x),
        y: toInt(b.portraitRect.y),
        w: Math.max(1, toInt(b.portraitRect.w)),
        h: Math.max(1, toInt(b.portraitRect.h))
      };
    } else {
      var inset = fw >= 100 ? 7 : 6;
      var ps = Math.max(1, fw - inset * 2);
      portraitRect = { x: fx + inset, y: fy + inset, w: ps, h: ps };
    }

    var wellRect;
    if (b.wellRect) {
      wellRect = {
        x: toInt(b.wellRect.x),
        y: toInt(b.wellRect.y),
        w: Math.max(1, toInt(b.wellRect.w)),
        h: Math.max(1, toInt(b.wellRect.h))
      };
    } else {
      var ws = Math.max(1, fw - 8);
      wellRect = { x: fx + 4, y: fy + 4, w: ws, h: ws };
    }

    var nameplateRect;
    if (b.nameplateRect) {
      nameplateRect = {
        x: toInt(b.nameplateRect.x),
        y: toInt(b.nameplateRect.y),
        w: Math.max(1, toInt(b.nameplateRect.w)),
        h: Math.max(1, toInt(b.nameplateRect.h))
      };
    } else {
      var npGap = fw >= 100 ? 3 : 2;
      var npH = fw >= 100 ? 18 : (fw >= 72 ? 16 : 11);
      nameplateRect = { x: fx, y: fy + fh + npGap, w: fw, h: npH };
    }

    var isActive = Boolean(
      b.isActive || (b.resolvedState && b.resolvedState.active) || o.isActive
    );

    var activeBracketRect;
    if (b.activeBracketRect) {
      activeBracketRect = {
        x: toInt(b.activeBracketRect.x),
        y: toInt(b.activeBracketRect.y),
        w: Math.max(1, toInt(b.activeBracketRect.w)),
        h: Math.max(1, toInt(b.activeBracketRect.h))
      };
    } else {
      var brkGap = fw >= 100 ? 5 : (fw >= 72 ? 4 : 3);
      activeBracketRect = {
        x: fx - brkGap,
        y: fy - brkGap,
        w: fw + brkGap * 2,
        h: fh + brkGap * 2
      };
    }

    var crownRect;
    if (b.crownRect) {
      crownRect = {
        x: toInt(b.crownRect.x),
        y: toInt(b.crownRect.y),
        w: Math.max(0, toInt(b.crownRect.w)),
        h: Math.max(0, toInt(b.crownRect.h))
      };
    } else {
      var spireH = fw >= 100 ? 8 : 6;
      crownRect = { x: fx, y: fy - spireH, w: fw, h: spireH };
    }

    var viewportW = toInt(
      o.viewportW != null ? o.viewportW : (b.viewportW != null ? b.viewportW : 1280)
    );
    var viewportH = toInt(
      o.viewportH != null ? o.viewportH : (b.viewportH != null ? b.viewportH : 800)
    );

    var relScale = b.scale != null
      ? clampInt(b.scale, 1, 3)
      : (portraitRect.w >= 108 ? 3 : (portraitRect.w >= 72 ? 2 : 1));

    var compact = o.compact != null
      ? Boolean(o.compact)
      : (b.compact != null
          ? Boolean(b.compact)
          : (b.pipMode === "bottom_rail" || (viewportW < 768 && relScale === 1)));

    var pipMode = o.layoutMode || o.pipMode || b.pipMode || (compact ? "bottom_rail" : "vertical_right");

    var outerBbox = b.outerBbox
      ? {
          x: toInt(b.outerBbox.x),
          y: toInt(b.outerBbox.y),
          w: Math.max(1, toInt(b.outerBbox.w)),
          h: Math.max(1, toInt(b.outerBbox.h))
        }
      : {
          x: isActive ? Math.min(fx, activeBracketRect.x) : fx,
          y: isActive ? Math.min(fy, activeBracketRect.y, crownRect.y) : Math.min(fy, crownRect.y),
          w: isActive ? Math.max(fw, activeBracketRect.w) : fw,
          h: (nameplateRect.y + nameplateRect.h) -
             (isActive ? Math.min(fy, activeBracketRect.y, crownRect.y) : Math.min(fy, crownRect.y))
        };

    return {
      frameRect: { x: fx, y: fy, w: fw, h: fh },
      wellRect: wellRect,
      portraitRect: portraitRect,
      nameplateRect: nameplateRect,
      crownRect: crownRect,
      activeBracketRect: activeBracketRect,
      outerBbox: outerBbox,
      safeRect: o.safeRect || b.safeRect || null,
      isActive: isActive,
      compact: compact,
      pipMode: pipMode,
      relScale: relScale,
      viewportW: viewportW,
      viewportH: viewportH
    };
  }

  function extractSeatFlags(seat) {
    var st = seat || {};
    var maxGrace = Math.max(1, toInt(st.maxGrace != null ? st.maxGrace : 5));
    var rawGrace = st.grace != null ? st.grace : (st.lives != null ? st.lives : (st.cover != null ? st.cover : st.hp));
    var isDeadFlag = Boolean(st.claimed || st.dead || st.alive === false);
    var defPipsGrace = isDeadFlag ? 0 : Math.min(3, maxGrace);
    var grace;
    if (rawGrace != null) {
      var pgNum = Number(rawGrace);
      if (pgNum === Infinity) grace = maxGrace;
      else if (pgNum === -Infinity) grace = 0;
      else if (Number.isNaN(pgNum)) grace = defPipsGrace;
      else grace = clampInt(pgNum, 0, maxGrace);
    } else {
      grace = defPipsGrace;
    }
    var claimed = Boolean(isDeadFlag || grace <= 0);
    if (claimed) grace = 0;
    var alive = !claimed;
    var shade = Boolean(
      st.shade || st.isShade || st.disconnected || st.connected === false
    );
    var fading = Boolean(alive && !shade && grace >= 1 && grace <= 2);

    return {
      grace: grace,
      maxGrace: maxGrace,
      claimed: claimed,
      alive: alive,
      shade: shade,
      fading: fading
    };
  }

  /* --------------------------------------------------------------------------
   * 5. SHARED LAYOUT COMPUTATION FOR PIPS & BADGES (USED BY DRAW + ANCHORS)
   * -------------------------------------------------------------------------- */
  function computePipLayout(normBox, seatFlags, opts) {
    var o = opts || {};
    var s = Math.max(1, toInt(o.scale != null ? o.scale : 1));
    var layoutMode = o.layoutMode || normBox.pipMode;
    var isBottomRail = (layoutMode === "bottom_rail");
    var maxGrace = seatFlags.maxGrace;
    var showHalo = o.showHalo !== false;

    var pipW = (isBottomRail ? 5 : 7) * s;
    var pipH = (isBottomRail ? 7 : 9) * s;
    var gap = 2 * s;
    var fx = normBox.frameRect.x;
    var fy = normBox.frameRect.y;
    var fw = normBox.frameRect.w;
    var fh = normBox.frameRect.h;
    var ny = normBox.nameplateRect.y;
    var nh = normBox.nameplateRect.h;

    var hasFullHalo = Boolean(
      showHalo && !seatFlags.claimed && !seatFlags.shade && seatFlags.grace === maxGrace
    );

    var originX, originY, blockW, blockH;
    var pips = [];

    if (isBottomRail) {
      // Horizontal centered 5-pip pediment rail under nameplate (Left-to-Right: i=0..max-1)
      var railW = maxGrace * pipW + (maxGrace - 1) * gap;
      originX = toInt(fx + (fw - railW) / 2);
      // 1px extra moat when FADING nameplate crimson underline is present (08_board_art_api_blueprint §5.5)
      originY = ny + nh + (seatFlags.fading ? 4 : 3) * s;
      blockW = railW;
      blockH = pipH;

      for (var i = 0; i < maxGrace; i++) {
        var px = originX + i * (pipW + gap);
        var py = originY;
        pips.push({
          index: i,
          x: px,
          y: py,
          cx: px + (pipW >> 1),
          cy: py + (pipH >> 1),
          w: pipW,
          h: pipH
        });
      }
    } else {
      // Vertical right column (Bottom-to-Top: i=0 at bottom -> i=max-1 at top)
      var colH = maxGrace * pipH + (maxGrace - 1) * gap;
      var rightEdge = normBox.isActive
        ? (normBox.activeBracketRect.x + normBox.activeBracketRect.w + 3 * s)
        : (fx + fw + 3 * s);
      originX = rightEdge;
      originY = toInt(fy + (fh - colH) / 2);

      // Wave 3 Critique Fix #2 (Defect P2): prevent 5/5 halo from protruding above frameRect.y
      if (hasFullHalo && (originY - 4 * s < fy)) {
        originY = fy + 4 * s;
      }

      blockW = pipW;
      blockH = colH;

      for (var j = 0; j < maxGrace; j++) {
        var rowFromTop = (maxGrace - 1) - j;
        var vpx = originX;
        var vpy = originY + rowFromTop * (pipH + gap);
        pips.push({
          index: j,
          x: vpx,
          y: vpy,
          cx: vpx + (pipW >> 1),
          cy: vpy + (pipH >> 1),
          w: pipW,
          h: pipH
        });
      }
    }

    // Compute exact halo bbox contribution
    var bboxX = originX;
    var bboxY = originY;
    var bboxW = blockW;
    var bboxH = blockH;
    var haloInfo = null;

    if (hasFullHalo) {
      if (isBottomRail) {
        // Wave 3 Critique Fix #1 & #2: scaled flanking ticks at railX - 3*s and railX + railW + 2*s
        var leftTickX = originX - 3 * s;
        var rightTickX = originX + blockW + 2 * s;
        var tickY = originY + 2 * s;
        var safeRect = normBox.safeRect;
        /* Critique Fix #5: disable 3x3 center-bottom diamond on Mobile (<768px) to prevent 12p Seat 1->Seat 2 Diadem collision */
        var drawBottomDiamond = Boolean(
          normBox.viewportW >= 768 && safeRect && (originY + 11 * s <= toInt(safeRect.y) + toInt(safeRect.h))
        );
        var diamondX = toInt(originX + blockW / 2) - s;
        var diamondY = originY + 8 * s;

        haloInfo = {
          kind: "rail",
          leftTick: { x: leftTickX, y: tickY, w: s, h: s },
          rightTick: { x: rightTickX, y: tickY, w: s, h: s },
          bottomDiamond: drawBottomDiamond ? { x: diamondX, y: diamondY, w: 3 * s, h: 3 * s } : null
        };
        bboxX = leftTickX;
        bboxW = (rightTickX + s) - leftTickX;
        if (drawBottomDiamond) {
          bboxH = (diamondY + 3 * s) - originY;
        }
      } else {
        // Wave 3 Critique Fix #1: scaled 7*s x 3*s top halo at originY - 4*s
        var haloY = originY - 4 * s;
        haloInfo = {
          kind: "column_top",
          x: originX,
          y: haloY,
          w: 7 * s,
          h: 3 * s
        };
        bboxY = haloY;
        bboxH = (originY + blockH) - haloY;
      }
    }

    return {
      scale: s,
      layoutMode: layoutMode,
      isBottomRail: isBottomRail,
      pipW: pipW,
      pipH: pipH,
      gap: gap,
      originX: originX,
      originY: originY,
      pips: pips,
      haloInfo: haloInfo,
      bbox: { x: bboxX, y: bboxY, w: bboxW, h: bboxH }
    };
  }

  function computeBadgeSlotGeometry(normBox, opts) {
    var o = opts || {};
    var s = Math.max(1, toInt(o.scale != null ? o.scale : 1));
    var slotSize = 11 * s;
    var fx = normBox.frameRect.x;
    var fy = normBox.frameRect.y;
    var fw = normBox.frameRect.w;
    var nx = normBox.nameplateRect.x;

    var isCompactMobile = (normBox.pipMode === "bottom_rail") ||
      (normBox.viewportW < 768 && (normBox.compact || fw <= 52));
    var isCompactScale = (isCompactMobile || normBox.relScale === 1);

    /* Unified Single Left Rail across all 4 presets (07_layout_nonoverlap_proof.md §1.2 & §6.3):
     * pitch = 11*s on 1x (12p Desktop & Mobile: 5*11 = 55px <= 61px medallion+nameplate height)
     * pitch = 12*s on 2x/3x (5p Desktop & Mobile). Zero right-rail bloat! */
    var pitch = (isCompactScale ? 11 : 12) * s;
    var bxLeft = normBox.isActive ? (normBox.activeBracketRect.x - 1) : fx;
    var bxRight = normBox.isActive ? (normBox.activeBracketRect.x + normBox.activeBracketRect.w + 1) : (fx + fw);
    var leftEdge = Math.min(bxLeft, nx);
    var rightEdge = Math.max(bxRight, nx + normBox.nameplateRect.w);
    var leftRailX = leftEdge - 2 * s - slotSize;
    var rightRailX = rightEdge + 2 * s;

    var slots = [];
    for (var k = 0; k < 5; k++) {
      var useRight = false;
      var sx = leftRailX;
      var sy = fy + k * pitch;
      slots.push({
        slot: k,
        rail: useRight ? "right" : "left",
        x: sx,
        y: sy,
        cx: sx + (slotSize >> 1),
        cy: sy + (slotSize >> 1),
        w: slotSize,
        h: slotSize
      });
    }

    return {
      scale: s,
      slotSize: slotSize,
      pitch: pitch,
      isCompactMobile: isCompactMobile,
      leftAnchor: { x: leftRailX, y: fy, pitch: pitch },
      rightAnchor: { x: rightRailX, y: fy, pitch: 12 * s },
      slots: slots
    };
  }

  /* --------------------------------------------------------------------------
   * 6. PUBLIC API #1 — drawSeatGracePips(ctx, seat, box, opts)
   * -------------------------------------------------------------------------- */
  function drawSeatGracePips(ctx, seat, box, opts) {
    if (!ctx) return { bbox: { x: 0, y: 0, w: 0, h: 0 }, pips: [], tier: "CLAIMED", layoutMode: "vertical_right" };

    var o = opts || {};
    var normBox = normalizeBoxGeometry(box, o);
    var sf = extractSeatFlags(seat);
    var layout = computePipLayout(normBox, sf, o);
    var s = layout.scale;
    var struckOnZero = o.struckOnZero !== false;

    // Resolve tier with strict CLAIMED > SHADE > FULL_GRACE > LIVING > FADING precedence
    var tier;
    if (sf.claimed) {
      tier = "CLAIMED";
    } else if (sf.shade) {
      tier = "SHADE";
    } else if (sf.grace >= sf.maxGrace) {
      tier = "FULL_GRACE";
    } else if (sf.grace >= 3) {
      tier = "LIVING";
    } else {
      tier = "FADING";
    }

    var filledBmp = layout.isBottomRail ? GRACE_PIP_5X7_FILLED : GRACE_PIP_7X9_FILLED;
    var critBmp   = layout.isBottomRail ? GRACE_PIP_5X7_CRITICAL : GRACE_PIP_7X9_CRITICAL;
    var emptyBmp  = layout.isBottomRail ? GRACE_PIP_5X7_EMPTY : GRACE_PIP_7X9_EMPTY;
    var struckBmp = layout.isBottomRail ? GRACE_PIP_5X7_ZERO_STRUCK : GRACE_PIP_7X9_ZERO_STRUCK;

    enter1BitContext(ctx);
    var resultPips = [];

    try {
      // 1. Stamp 5/5 FULL GRACE halo (strictly suppressed on CLAIMED & SHADE)
      if (layout.haloInfo && tier === "FULL_GRACE") {
        if (layout.haloInfo.kind === "column_top") {
          fillIntRect(
            ctx,
            layout.haloInfo.x - s,
            layout.haloInfo.y - s,
            layout.haloInfo.w + 2 * s,
            layout.haloInfo.h + 2 * s,
            PALETTE.ABYSS
          );
          stampBitmap(ctx, HALO_FULL_GRACE_7X3, layout.haloInfo.x, layout.haloInfo.y, s, {
            "1": PALETTE.STARK
          });
        } else {
          var lt = layout.haloInfo.leftTick;
          var rt = layout.haloInfo.rightTick;
          fillIntRect(ctx, lt.x - s, lt.y - s, lt.w + 2 * s, lt.h + 2 * s, PALETTE.ABYSS);
          fillIntRect(ctx, lt.x, lt.y, lt.w, lt.h, PALETTE.STARK);
          fillIntRect(ctx, rt.x - s, rt.y - s, rt.w + 2 * s, rt.h + 2 * s, PALETTE.ABYSS);
          fillIntRect(ctx, rt.x, rt.y, rt.w, rt.h, PALETTE.STARK);

          if (layout.haloInfo.bottomDiamond) {
            var bd = layout.haloInfo.bottomDiamond;
            fillIntRect(ctx, bd.x - s, bd.y - s, bd.w + 2 * s, bd.h + 2 * s, PALETTE.ABYSS);
            stampBitmap(ctx, HALO_RAIL_DIAMOND_3X3, bd.x, bd.y, s, {
              "1": PALETTE.STARK
            });
          }
        }
      }

      // 2. Stamp each sculpted Diamond-Chalice pip inside a 1*s #000000 obsidian moat
      for (var i = 0; i < layout.pips.length; i++) {
        var p = layout.pips[i];
        var filled = (!sf.claimed && i < sf.grace);

        // Obsidian moat prevents meridian rings / sightlines bleeding behind hollow sockets
        fillIntRect(ctx, p.x - s, p.y - s, p.w + 2 * s, p.h + 2 * s, PALETTE.ABYSS);

        var bmp, colorMap, primaryColor;
        if (tier === "CLAIMED") {
          bmp = struckOnZero ? struckBmp : emptyBmp;
          primaryColor = PALETTE.ASH_DARK;
          colorMap = { "1": PALETTE.ASH_DARK, "0": PALETTE.ABYSS };
        } else if (tier === "SHADE") {
          bmp = filled ? filledBmp : emptyBmp;
          primaryColor = filled ? PALETTE.ASH_MID : PALETTE.ASH_DARK;
          colorMap = { "1": primaryColor, "0": PALETTE.ABYSS };
        } else if (tier === "FADING") {
          if (filled) {
            bmp = critBmp;
            primaryColor = PALETTE.ARTERIAL;
            colorMap = { "C": PALETTE.ARTERIAL, "G": PALETTE.STARK, "0": PALETTE.ABYSS };
          } else {
            bmp = emptyBmp;
            primaryColor = PALETTE.ASH_DARK;
            colorMap = { "1": PALETTE.ASH_DARK, "0": PALETTE.ABYSS };
          }
        } else {
          // FULL_GRACE (5/5) or LIVING (3-4/5): direct fillRect for #555555 ASH_SLATE
          if (filled) {
            bmp = filledBmp;
            primaryColor = PALETTE.STARK;
            colorMap = { "1": PALETTE.STARK, "0": PALETTE.ABYSS };
          } else {
            bmp = emptyBmp;
            primaryColor = PALETTE.ASH_SLATE;
            colorMap = { "1": PALETTE.ASH_SLATE, "0": PALETTE.ABYSS };
          }
        }

        stampBitmap(ctx, bmp, p.x, p.y, s, colorMap);

        resultPips.push({
          index: p.index,
          x: p.x,
          y: p.y,
          cx: p.cx,
          cy: p.cy,
          w: p.w,
          h: p.h,
          filled: filled,
          color: primaryColor
        });
      }
    } finally {
      ctx.restore();
    }

    return {
      bbox: layout.bbox,
      pips: resultPips,
      tier: tier,
      layoutMode: layout.layoutMode
    };
  }

  /* --------------------------------------------------------------------------
   * 7. PUBLIC API #2 — drawSeatStatusBadges(ctx, seat, box, opts)
   * -------------------------------------------------------------------------- */
  function collectActiveBadges(seat) {
    var st = seat || {};
    var sf = extractSeatFlags(st);

    // Wave 3 Critique Fix #3 (Defect B5): CLAIMED deterministically suppresses ALL 5 badges
    if (sf.claimed) return [];

    var seen = {};
    var explicit = st.badges || st.statuses;
    if (Array.isArray(explicit)) {
      for (var i = 0; i < explicit.length; i++) {
        var raw = String(explicit[i] || "").trim().toUpperCase();
        var mapped = BADGE_ALIASES[raw];
        if (mapped) seen[mapped] = true;
      }
    }

    // Live scene.js & mock boolean flags
    if (st.aiming || st.isAimingTarget || st.lethalTarget) {
      seen.AIMING = true;
    }
    if (st.bleeding || st.venom || st.poisoned || st.poison_by != null) {
      seen.BLEEDING = true;
    }
    if (st.sworn || st.protected || st.oath || (Array.isArray(st.immune_from) && st.immune_from.length > 0)) {
      seen.SWORN = true;
    }
    if (st.taxed || st.shaken || st.toll) {
      seen.TAXED = true;
    }
    if (sf.shade || st.isBot) {
      seen.SHADE = true;
    }

    // Phase 3 SHADE Lock Law: disconnected SHADE seats emit ONLY the #666666 SHADE badge (0% #FFFFFF / 0% #C8102E)
    if (sf.shade) {
      return ["SHADE"];
    }
    var ordered = [];
    for (var p = 0; p < BADGE_PRIORITY.length; p++) {
      var kind = BADGE_PRIORITY[p];
      if (seen[kind]) ordered.push(kind);
    }
    return ordered;
  }

  function drawSeatStatusBadges(ctx, seat, box, opts) {
    if (!ctx) return { bbox: null, badges: [] };

    var o = opts || {};
    var activeBadges = collectActiveBadges(seat);
    var maxBadges = clampInt(o.maxBadges != null ? o.maxBadges : 5, 0, 5);
    if (activeBadges.length > maxBadges) {
      activeBadges = activeBadges.slice(0, maxBadges);
    }
    if (activeBadges.length === 0) {
      return { bbox: null, badges: [] };
    }

    var normBox = normalizeBoxGeometry(box, o);
    var slotGeom = computeBadgeSlotGeometry(normBox, o);
    var s = slotGeom.scale;

    enter1BitContext(ctx);
    var drawn = [];
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    try {
      for (var k = 0; k < activeBadges.length; k++) {
        var kind = activeBadges[k];
        var slot = slotGeom.slots[k];
        var bmp = STATUS_BADGE_BITMAPS[kind];
        if (!bmp || !slot) continue;

        var gx = slot.x + s;
        var gy = slot.y + s;

        if (kind === "AIMING") {
          // Wave 3 Critique Fix #5 (Defect B2): solid 11*s x 11*s #000000 backing prevents leak through r3/r5
          fillIntRect(ctx, slot.x, slot.y, slot.w, slot.h, PALETTE.ABYSS);
        } else {
          stampChebyshevHalo(ctx, bmp, gx, gy, s);
        }

        var colorMap;
        if (kind === "SWORN" || kind === "TAXED") {
          colorMap = { "1": PALETTE.STARK, "0": PALETTE.ABYSS };
        } else if (kind === "BLEEDING") {
          colorMap = { "C": PALETTE.ARTERIAL, "G": PALETTE.STARK, "0": PALETTE.ABYSS };
        } else if (kind === "AIMING") {
          colorMap = { "C": PALETTE.ARTERIAL, "0": PALETTE.ABYSS };
        } else {
          // SHADE: strictly 0% #FFFFFF, 0% #C8102E
          colorMap = { "1": PALETTE.ASH_MID, "0": PALETTE.ABYSS };
        }

        stampBitmap(ctx, bmp, gx, gy, s, colorMap);

        drawn.push({
          kind: kind,
          slot: k,
          rail: slot.rail,
          x: slot.x,
          y: slot.y,
          cx: slot.cx,
          cy: slot.cy,
          w: slot.w,
          h: slot.h
        });

        if (slot.x < minX) minX = slot.x;
        if (slot.y < minY) minY = slot.y;
        if (slot.x + slot.w > maxX) maxX = slot.x + slot.w;
        if (slot.y + slot.h > maxY) maxY = slot.y + slot.h;
      }
    } finally {
      ctx.restore();
    }

    var bbox = drawn.length > 0
      ? { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
      : null;

    return { bbox: bbox, badges: drawn };
  }

  /* --------------------------------------------------------------------------
   * 8. PUBLIC API #3 — drawSeatCallout(ctx, callout, box, opts)
   * -------------------------------------------------------------------------- */
  function resolveCalloutSpec(callout) {
    if (!callout) return null;
    var kind, text, tNorm, lethal;

    if (typeof callout === "string") {
      var trimmed = callout.trim().toUpperCase();
      var ascii = trimmed.replace(/\u2212/g, "-");
      if (CALLOUT_DEFAULTS[ascii]) {
        kind = ascii;
        text = CALLOUT_DEFAULTS[kind].text;
      } else if (ascii.indexOf("VENOM") !== -1) {
        kind = "VENOM_TICK";
        text = trimmed;
      } else if (ascii.indexOf("+") === 0 || ascii.indexOf("GAIN") !== -1) {
        kind = "GRACE_GAIN";
        text = trimmed;
      } else if (ascii.indexOf("-") === 0 || ascii.indexOf("LOSS") !== -1) {
        kind = "GRACE_LOSS";
        text = trimmed;
      } else if (ascii === "SWORN" || ascii === "OATH") {
        kind = "SWORN";
        text = "SWORN";
      } else if (ascii === "TAXED" || ascii === "TOLL") {
        kind = "TAXED";
        text = "TAXED";
      } else if (ascii === "CLAIMED") {
        kind = "CLAIMED";
        text = "CLAIMED";
      } else {
        kind = "SWORN";
        text = trimmed;
      }
      tNorm = 0;
      lethal = CALLOUT_DEFAULTS[kind] ? CALLOUT_DEFAULTS[kind].lethal : false;
    } else {
      var rawKind = String(callout.kind || "").trim().toUpperCase();
      var rawText = callout.text != null ? String(callout.text).trim().toUpperCase() : "";
      var asciiText = rawText.replace(/\u2212/g, "-");
      var KIND_ALIAS = {
        DAMAGE: "GRACE_LOSS", LOSS: "GRACE_LOSS", HIT: "GRACE_LOSS", SHOT: "GRACE_LOSS",
        HEAL: "GRACE_GAIN", GAIN: "GRACE_GAIN",
        VENOM: "VENOM_TICK", POISON: "VENOM_TICK", BLEED: "VENOM_TICK", BLEEDING: "VENOM_TICK",
        DEAD: "CLAIMED", FALLEN: "CLAIMED",
        OATH: "SWORN", TOLL: "TAXED"
      };
      kind = CALLOUT_DEFAULTS[rawKind] ? rawKind : (KIND_ALIAS[rawKind] || "");
      if (!kind) {
        if (asciiText === "CLAIMED") kind = "CLAIMED";
        else if (asciiText.indexOf("VENOM") !== -1) kind = "VENOM_TICK";
        else if (asciiText.indexOf("-") === 0 || asciiText.indexOf("LOSS") !== -1) kind = "GRACE_LOSS";
        else if (asciiText.indexOf("+") === 0 || asciiText.indexOf("GAIN") !== -1) kind = "GRACE_GAIN";
        else if (asciiText === "TAXED" || asciiText === "TOLL") kind = "TAXED";
        else kind = (callout.lethal ? "GRACE_LOSS" : "SWORN");
      }
      var def = CALLOUT_DEFAULTS[kind];
      text = rawText !== "" ? rawText : def.text;
      tNorm = typeof callout.tNorm === "number" && Number.isFinite(callout.tNorm) ? callout.tNorm : 0;
      lethal = callout.lethal != null ? Boolean(callout.lethal) : def.lethal;
    }

    var base = CALLOUT_DEFAULTS[kind] || CALLOUT_DEFAULTS.GRACE_LOSS;
    var ink = lethal ? PALETTE.ARTERIAL : PALETTE.STARK;

    return {
      kind: kind,
      text: text,
      glyphText: text.replace(/\u2212/g, "-"),
      tNorm: Math.max(0, Math.min(1, tNorm)),
      lethal: lethal,
      ink: ink,
      border: ink,
      mode: base.mode,
      riseDesktop: base.riseDesktop,
      riseMobile: base.riseMobile
    };
  }

  function measurePixelText3x5(str, scale) {
    var s = Math.max(1, toInt(scale || 1));
    if (!str || !str.length) return 0;
    var total = 0;
    for (var i = 0; i < str.length; i++) {
      var glyph = FONT_3X5[str.charAt(i)] || FONT_3X5[" "];
      total += glyph[0].length * s;
      if (i < str.length - 1) total += s;
    }
    return total;
  }

  function drawPixelText3x5(ctx, str, x, y, scale, color, dither50) {
    var ix = toInt(x);
    var iy = toInt(y);
    var s = Math.max(1, toInt(scale || 1));
    var cursorX = ix;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      var glyph = FONT_3X5[ch] || FONT_3X5[" "];
      var gw = glyph[0].length;
      for (var r = 0; r < 5; r++) {
        var row = glyph[r];
        for (var c = 0; c < gw; c++) {
          if (row.charAt(c) === "1") {
            fillIntRectDither(ctx, cursorX + c * s, iy + r * s, s, s, color, dither50);
          }
        }
      }
      cursorX += (gw + 1) * s;
    }
  }

  function drawSeatCallout(ctx, callout, box, opts) {
    if (!ctx || !callout) return null;

    var spec = resolveCalloutSpec(callout);
    if (!spec) return null;

    var o = opts || {};
    var normBox = normalizeBoxGeometry(box, o);
    var isDesktop = normBox.viewportW >= 768;
    var portraitW = normBox.portraitRect.w;
    var frameW = normBox.frameRect.w;

    // Wave 3 Critique Fix #6 (Defect B3): CLAIMED uses s=1 on 12p Desktop & Mobile;
    // s=2 ONLY when portraitW >= 72 AND resulting moatW <= frameW
    var s;
    if (o.scale != null) {
      s = Math.max(1, toInt(o.scale));
    } else if (spec.kind === "CLAIMED") {
      s = (isDesktop && portraitW >= 72) ? 2 : 1;
    } else {
      s = (isDesktop && portraitW >= 72) ? 2 : 1;
    }

    var str = spec.glyphText;
    var charCount = Math.max(1, str.length);

    function measurePlaque(sc) {
      var tw = Math.max(3 * sc, measurePixelText3x5(str, sc));
      var th = 5 * sc;
      var px = Math.max(3, 3 * sc);
      var py = Math.max(2, 2 * sc);
      var b = (spec.kind === "CLAIMED" ? 2 : 1) * sc;
      var pw = tw + (px + b) * 2;
      var ph = th + (py + b) * 2;
      var moatPad = 2;
      return {
        s: sc, textW: tw, textH: th, padX: px, padY: py, borderW: b,
        plaqueW: pw, plaqueH: ph, moatPad: moatPad,
        moatW: pw + moatPad * 2, moatH: ph + moatPad * 2
      };
    }

    var m = measurePlaque(s);
    if (spec.kind === "CLAIMED" && s > 1 && m.moatW > frameW) {
      s = 1;
      m = measurePlaque(1);
    }

    // Wave 3 Critique Fix #6 (Defect B4): explicit safeRect fallback
    var canvasW = (ctx.canvas && ctx.canvas.width) ? toInt(ctx.canvas.width) : normBox.viewportW;
    var canvasH = (ctx.canvas && ctx.canvas.height) ? toInt(ctx.canvas.height) : normBox.viewportH;
    var safeRect = o.safeRect || normBox.safeRect || {
      x: 0,
      y: 44,
      w: canvasW,
      h: Math.max(1, canvasH - 44)
    };
    var sx0 = toInt(safeRect.x);
    var sy0 = toInt(safeRect.y);
    var sw0 = Math.max(1, toInt(safeRect.w));
    var sh0 = Math.max(1, toInt(safeRect.h));

    // Anchor placement
    var moatX, moatY;
    if (spec.mode === "center") {
      var pcx = toInt(normBox.portraitRect.x + normBox.portraitRect.w / 2);
      var pcy = toInt(normBox.portraitRect.y + normBox.portraitRect.h / 2);
      moatX = toInt(pcx - m.moatW / 2);
      moatY = toInt(pcy - m.moatH / 2);
    } else {
      var fcx = toInt(normBox.frameRect.x + normBox.frameRect.w / 2);
      var topAnchorY = normBox.isActive
        ? Math.min(normBox.activeBracketRect.y, normBox.crownRect.y)
        : Math.min(normBox.frameRect.y, normBox.crownRect.y);
      var risePx = o.risePx != null
        ? toInt(o.risePx)
        : (isDesktop ? spec.riseDesktop : spec.riseMobile);
      var dy = -toInt(risePx * spec.tNorm);
      moatX = toInt(fcx - m.moatW / 2);
      moatY = topAnchorY - 4 - m.moatH + dy;
    }

    // Clamp strictly inside safeRect (2px margin) so Seat 0 never clips Top Bar
    var minMoatX = sx0 + 2;
    var maxMoatX = Math.max(minMoatX, sx0 + sw0 - m.moatW - 2);
    var minMoatY = sy0 + 2;
    var maxMoatY = Math.max(minMoatY, sy0 + sh0 - m.moatH - 2);
    moatX = clampInt(moatX, minMoatX, maxMoatX);
    moatY = clampInt(moatY, minMoatY, maxMoatY);

    var plaqueX = moatX + m.moatPad;
    var plaqueY = moatY + m.moatPad;
    var textX = plaqueX + m.borderW + m.padX;
    var textY = plaqueY + m.borderW + m.padY;

    var moatRect = { x: moatX, y: moatY, w: m.moatW, h: m.moatH };
    var plaqueRect = { x: plaqueX, y: plaqueY, w: m.plaqueW, h: m.plaqueH };
    var textRect = { x: textX, y: textY, w: m.textW, h: m.textH };

    // Wave 3 Critique Fix #6 (Defect B4): deterministic tNorm fade (zero globalAlpha < 1)
    if (spec.tNorm >= 0.95) {
      return {
        bbox: moatRect,
        moatRect: moatRect,
        plaqueRect: plaqueRect,
        textRect: textRect,
        kind: spec.kind,
        text: spec.text,
        hidden: true
      };
    }

    var dither50 = (spec.tNorm >= 0.85 && o.bayerDissolve !== false);

    enter1BitContext(ctx);
    try {
      // 1. Solid 2px #000000 obsidian moat & plaque interior
      fillIntRect(ctx, moatX, moatY, m.moatW, m.moatH, PALETTE.ABYSS);

      // 2. Stepped 1-bit frame border
      var b = m.borderW;
      fillIntRectDither(ctx, plaqueX, plaqueY, m.plaqueW, b, spec.border, dither50);
      fillIntRectDither(ctx, plaqueX, plaqueY + m.plaqueH - b, m.plaqueW, b, spec.border, dither50);
      fillIntRectDither(ctx, plaqueX, plaqueY, b, m.plaqueH, spec.border, dither50);
      fillIntRectDither(ctx, plaqueX + m.plaqueW - b, plaqueY, b, m.plaqueH, spec.border, dither50);

      // 3. Architectural endcap ticks
      if (spec.kind === "CLAIMED") {
        // Double-endcap verdict corner lugs inside the moat
        var lug = Math.max(2, 2 * s);
        fillIntRectDither(ctx, plaqueX - 1, plaqueY - 1, lug, lug, spec.border, dither50);
        fillIntRectDither(ctx, plaqueX + m.plaqueW - lug + 1, plaqueY - 1, lug, lug, spec.border, dither50);
        fillIntRectDither(ctx, plaqueX - 1, plaqueY + m.plaqueH - lug + 1, lug, lug, spec.border, dither50);
        fillIntRectDither(ctx, plaqueX + m.plaqueW - lug + 1, plaqueY + m.plaqueH - lug + 1, lug, lug, spec.border, dither50);
      } else if (spec.kind === "GRACE_LOSS" || spec.kind === "GRACE_GAIN" || spec.kind === "VENOM_TICK") {
        // 2x2 end ticks flanking vertical midpoint
        var midY = toInt(plaqueY + (m.plaqueH - 2) / 2);
        fillIntRectDither(ctx, plaqueX - 1, midY, 2, 2, spec.border, dither50);
        fillIntRectDither(ctx, plaqueX + m.plaqueW - 1, midY, 2, 2, spec.border, dither50);
      } else {
        // SWORN / TAXED: 1px stepped corner notches
        fillIntRect(ctx, plaqueX, plaqueY, 1, 1, PALETTE.ABYSS);
        fillIntRect(ctx, plaqueX + m.plaqueW - 1, plaqueY, 1, 1, PALETTE.ABYSS);
        fillIntRect(ctx, plaqueX, plaqueY + m.plaqueH - 1, 1, 1, PALETTE.ABYSS);
        fillIntRect(ctx, plaqueX + m.plaqueW - 1, plaqueY + m.plaqueH - 1, 1, 1, PALETTE.ABYSS);
      }

      // 4. Crisp 3x5 1-bit pixel text
      drawPixelText3x5(ctx, str, textX, textY, s, spec.ink, dither50);
    } finally {
      ctx.restore();
    }

    return {
      bbox: moatRect,
      moatRect: moatRect,
      plaqueRect: plaqueRect,
      textRect: textRect,
      kind: spec.kind,
      text: spec.text,
      hidden: false
    };
  }

  /* --------------------------------------------------------------------------
   * 9. PUBLIC API #4 — getSeatAnchors(box, opts)
   * -------------------------------------------------------------------------- */
  function getSeatAnchors(box, opts) {
    var o = opts || {};
    var normBox = normalizeBoxGeometry(box, o);
    var sf = extractSeatFlags(o.seat || { maxGrace: o.maxGrace != null ? o.maxGrace : 5, grace: 3 });
    var pipLayout = computePipLayout(normBox, sf, o);
    var badgeGeom = computeBadgeSlotGeometry(normBox, o);

    var fr = normBox.frameRect;
    var wr = normBox.wellRect;
    var pr = normBox.portraitRect;
    var nr = normBox.nameplateRect;
    var cr = normBox.crownRect;
    var ob = normBox.outerBbox;

    var centerX = toInt(fr.x + fr.w / 2);
    var centerY = toInt(fr.y + fr.h / 2);
    var portCx = toInt(pr.x + pr.w / 2);
    var portCy = toInt(pr.y + pr.h / 2);
    var npCx = toInt(nr.x + nr.w / 2);
    var npCy = toInt(nr.y + nr.h / 2);

    var topY = normBox.isActive
      ? Math.min(normBox.activeBracketRect.y, cr.y)
      : Math.min(fr.y, cr.y);

    // Exact inward moat edge facing Eye center (opts.cx, opts.cy) when provided
    var sightlineRoot;
    if (o.cx != null && o.cy != null) {
      var dx = toInt(o.cx) - centerX;
      var dy = toInt(o.cy) - centerY;
      var dist = Math.hypot(dx, dy);
      if (dist > 1) {
        var ux = dx / dist;
        var uy = dy / dist;
        var moat = normBox.viewportW >= 768 ? 6 : 4;
        var hw = (fr.w / 2) + moat;
        var hh = (fr.h / 2) + moat;
        var tx = Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity;
        var ty = Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity;
        var tEdge = Math.min(tx, ty);
        sightlineRoot = {
          x: toInt(centerX + ux * tEdge),
          y: toInt(centerY + uy * tEdge)
        };
      } else {
        sightlineRoot = { x: centerX, y: fr.y + fr.h };
      }
    } else {
      sightlineRoot = { x: centerX, y: fr.y + fr.h };
    }

    var pipCenters = [];
    for (var i = 0; i < pipLayout.pips.length; i++) {
      var p = pipLayout.pips[i];
      pipCenters.push(Object.freeze({
        index: p.index,
        x: p.cx,
        y: p.cy,
        left: p.x,
        top: p.y,
        w: p.w,
        h: p.h
      }));
    }

    var badgeSlots = [];
    for (var k = 0; k < badgeGeom.slots.length; k++) {
      var sl = badgeGeom.slots[k];
      badgeSlots.push(Object.freeze({
        slot: sl.slot,
        rail: sl.rail,
        x: sl.x,
        y: sl.y,
        cx: sl.cx,
        cy: sl.cy,
        w: sl.w,
        h: sl.h
      }));
    }

    var seatId = (o.seat && o.seat.id !== undefined) ? o.seat.id : ((o.id !== undefined) ? o.id : (box && box.id !== undefined ? box.id : null));
    var inDock = Boolean(o.inDomDock || o.isDockProjected);
    var frozenFrameRect = Object.freeze({ x: toInt(fr.x), y: toInt(fr.y), w: toInt(fr.w), h: toInt(fr.h) });
    return Object.freeze({
      id:               seatId,
      cx:               centerX,
      cy:               centerY,
      x:                toInt(fr.x),
      y:                toInt(fr.y),
      w:                toInt(fr.w),
      h:                toInt(fr.h),
      halfW:            toInt(fr.w / 2),
      halfH:            toInt(fr.h / 2),
      frameRect:        frozenFrameRect,
      inDomDock:        inDock,
      isDockProjected:  inDock,
      center:           Object.freeze({ x: centerX, y: centerY }),
      portraitCenter:   Object.freeze({ x: portCx, y: portCy }),
      crownApex:        Object.freeze({ x: centerX, y: topY }),
      nameplateCenter:  Object.freeze({ x: npCx, y: npCy }),
      pipAnchor:        Object.freeze({ x: pipLayout.originX, y: pipLayout.originY, mode: pipLayout.layoutMode }),
      pipCenters:       Object.freeze(pipCenters),
      badgeLeftAnchor:  Object.freeze({ x: badgeGeom.leftAnchor.x, y: badgeGeom.leftAnchor.y, pitch: badgeGeom.leftAnchor.pitch }),
      badgeRightAnchor: Object.freeze({ x: badgeGeom.rightAnchor.x, y: badgeGeom.rightAnchor.y, pitch: badgeGeom.rightAnchor.pitch }),
      badgeSlots:       Object.freeze(badgeSlots),
      calloutOrigin:    Object.freeze({ x: centerX, y: topY - 4 }),
      claimedOrigin:    Object.freeze({ x: portCx, y: portCy }),
      sightlineRoot:    Object.freeze(sightlineRoot),
      slashEndpoints:   Object.freeze({ x0: wr.x + 1, y0: wr.y + 1, x1: wr.x + wr.w - 2, y1: wr.y + wr.h - 2 }),
      flashRect:        frozenFrameRect,
      recoilBounds:     Object.freeze({ x: ob.x, y: ob.y, w: ob.w, h: ob.h })
    });
  }

  return Object.freeze({
    PALETTE: PALETTE,
    BADGE_PRIORITY: BADGE_PRIORITY,
    CALLOUT_DEFAULTS: CALLOUT_DEFAULTS,
    FONT_3X5: FONT_3X5,
    GRACE_PIP_BITMAPS: GRACE_PIP_BITMAPS,
    STATUS_BADGE_BITMAPS: STATUS_BADGE_BITMAPS,
    drawSeatGracePips: drawSeatGracePips,
    drawSeatStatusBadges: drawSeatStatusBadges,
    drawSeatCallout: drawSeatCallout,
    getSeatAnchors: getSeatAnchors
  });
});

    return module.exports;
  })(_sandboxRoot, _sandboxRoot);

  var VERSION = "2.4.0-phase2d-locked";
  var RELIQUARY_STATES = Object.freeze([
    "SAINT", "SINNER", "FFA", "ACTIVE", "FADING", "FALLEN", "SHADE"
  ]);
  var STATUS_BADGES = Object.freeze([
    "SWORN", "TAXED", "BLEEDING", "AIMING", "SHADE"
  ]);

  function _toInt(v) {
    var n = Math.round(Number(v) || 0) | 0;
    return n === 0 ? 0 : n;
  }

  function _syncDecoArt(opts) {
    var d = (opts && opts.decoArt) || DecoArtRef ||
      (hostRoot && hostRoot.DecoArt) ||
      (typeof globalThis !== "undefined" && globalThis.DecoArt) ||
      (typeof window !== "undefined" && window.DecoArt) || null;
    if (d) _sandboxRoot.DecoArt = d;
    return d;
  }

  /* ---- Wrapped Public Functions (keeping _sandboxRoot.DecoArt fresh) ---- */
  function computeTableGeometry(width, height, seatCount, opts) {
    return _sanctum.computeTableGeometry(width, height, seatCount, opts);
  }

  function normalizeSeat(rawSeat, idx, state) {
    return _sanctum.normalizeSeat(rawSeat, idx, state);
  }

  function drawSanctumTable(ctx, geom, state) {
    _syncDecoArt(null);
    return _sanctum.drawSanctumTable(ctx, geom, state);
  }

  function drawSeatReliquary(ctx, seat, box, opts) {
    _syncDecoArt(opts);
    return _reliquary.drawSeatReliquary(ctx, seat, box, opts);
  }

  function drawSeatGracePips(ctx, seat, box, opts) {
    return _pipsBadges.drawSeatGracePips(ctx, seat, box, opts);
  }

  function drawSeatStatusBadges(ctx, seat, box, opts) {
    return _pipsBadges.drawSeatStatusBadges(ctx, seat, box, opts);
  }

  function drawSeatCallout(ctx, callout, box, opts) {
    return _pipsBadges.drawSeatCallout(ctx, callout, box, opts);
  }

  function getSeatAnchors(box, opts) {
    return _pipsBadges.getSeatAnchors(box, opts);
  }

  /* ---- Unified Single-Call Board Renderer ---- */
  function renderBoard(ctx, state, opts) {
    if (!ctx) throw new TypeError("OLMBoardArt.renderBoard: ctx is required");
    state = state || {};
    opts = opts || {};
    _syncDecoArt(opts);

    var rawSeats = Array.isArray(state.seats) ? state.seats
      : (Array.isArray(state.players) ? state.players : []);
    var W = _toInt(state.width || (opts.geom && opts.geom.width) || (ctx.canvas && ctx.canvas.width) || 1280);
    var H = _toInt(state.height || (opts.geom && opts.geom.height) || (ctx.canvas && ctx.canvas.height) || 800);
    var seatCount = rawSeats.length > 0 ? rawSeats.length : _toInt(state.seatCount || 5);

    var geomOpts = Object.assign({}, opts);
    if (Array.isArray(state.order) && !geomOpts.order) geomOpts.order = state.order;
    var geom = opts.geom || computeTableGeometry(W, H, seatCount, geomOpts);

    function buildDockProjectedAnchor(seatId, rawRectOrAnchor, g) {
      var fr;
      if (rawRectOrAnchor && rawRectOrAnchor.frameRect) {
        fr = rawRectOrAnchor.frameRect;
      } else if (rawRectOrAnchor && typeof rawRectOrAnchor.x === "number" && typeof rawRectOrAnchor.y === "number") {
        fr = {
          x: _toInt(rawRectOrAnchor.x),
          y: _toInt(rawRectOrAnchor.y),
          w: Math.max(16, _toInt(rawRectOrAnchor.w || 48)),
          h: Math.max(16, _toInt(rawRectOrAnchor.h || 48))
        };
      } else {
        // Clean bottom-left canvas fallback when DOM dock rect is unavailable (e.g., headless Node)
        var fbW = g.width >= 768 ? 72 : 48;
        var fbH = g.width >= 768 ? 72 : 48;
        var fbX = (g.frame ? g.frame.x : 6) + 12;
        var fbY = g.height - fbH - 8;
        fr = { x: _toInt(fbX), y: _toInt(fbY), w: fbW, h: fbH };
      }
      var fx0 = _toInt(fr.x), fy0 = _toInt(fr.y), fw0 = Math.max(1, _toInt(fr.w)), fh0 = Math.max(1, _toInt(fr.h));
      var fcx = _toInt(fx0 + fw0 / 2);
      var fcy = _toInt(fy0 + fh0 / 2);
      var pr = (rawRectOrAnchor && rawRectOrAnchor.portraitRect) ? rawRectOrAnchor.portraitRect : null;
      var pcx = (rawRectOrAnchor && rawRectOrAnchor.portraitCenter)
        ? _toInt(rawRectOrAnchor.portraitCenter.x)
        : (pr ? _toInt(pr.x + pr.w / 2) : fcx);
      var pcy = (rawRectOrAnchor && rawRectOrAnchor.portraitCenter)
        ? _toInt(rawRectOrAnchor.portraitCenter.y)
        : (pr ? _toInt(pr.y + pr.h / 2) : fcy);
      var pipCenters = (rawRectOrAnchor && Array.isArray(rawRectOrAnchor.pipCenters))
        ? rawRectOrAnchor.pipCenters
        : (function () {
            var arr = [];
            var prBox = (rawRectOrAnchor && rawRectOrAnchor.pipRect) || { x: fx0 + 4, y: fy0 + fh0 - 12, w: Math.max(30, fw0 - 8), h: 10 };
            for (var pi = 0; pi < 5; pi++) {
              var px = _toInt(prBox.x + (pi + 0.5) * (prBox.w / 5));
              var py = _toInt(prBox.y + prBox.h / 2);
              arr.push(Object.freeze({ index: pi, x: px, y: py, left: px - 2, top: py - 3, w: 5, h: 7 }));
            }
            return arr;
          })();
      var badgeSlots = (rawRectOrAnchor && Array.isArray(rawRectOrAnchor.badgeSlots))
        ? rawRectOrAnchor.badgeSlots
        : (function () {
            var arr = [];
            var brBox = (rawRectOrAnchor && rawRectOrAnchor.badgeRect) || { x: fx0 + 4, y: fy0 + fh0 - 24, w: Math.max(55, fw0 - 8), h: 11 };
            for (var bi = 0; bi < 5; bi++) {
              var bx = _toInt(brBox.x + bi * 13);
              var by = _toInt(brBox.y);
              arr.push(Object.freeze({ slot: bi, rail: "dock", x: bx, y: by, cx: bx + 5, cy: by + 5, w: 11, h: 11 }));
            }
            return arr;
          })();
      var frozenFrame = Object.freeze({ x: fx0, y: fy0, w: fw0, h: fh0 });
      var sl = (rawRectOrAnchor && rawRectOrAnchor.slashEndpoints) || { x0: fx0 + 2, y0: fy0 + 2, x1: fx0 + fw0 - 3, y1: fy0 + fh0 - 3 };
      var rb = (rawRectOrAnchor && rawRectOrAnchor.recoilBounds) || frozenFrame;
      return Object.freeze({
        id:               seatId,
        cx:               fcx,
        cy:               fcy,
        x:                fx0,
        y:                fy0,
        w:                fw0,
        h:                fh0,
        halfW:            _toInt(fw0 / 2),
        halfH:            _toInt(fh0 / 2),
        frameRect:        frozenFrame,
        portraitCenter:   Object.freeze({ x: pcx, y: pcy }),
        pipCenters:       Object.freeze(pipCenters),
        badgeSlots:       Object.freeze(badgeSlots),
        inDomDock:        true,
        isDockProjected:  true,
        center:           Object.freeze({ x: fcx, y: fcy }),
        crownApex:        Object.freeze({ x: fcx, y: fy0 }),
        nameplateCenter:  Object.freeze({ x: fcx, y: fy0 + Math.min(10, fh0) }),
        pipAnchor:        Object.freeze({ x: pipCenters[0] ? pipCenters[0].x : fcx, y: pipCenters[0] ? pipCenters[0].y : fcy, mode: "dock" }),
        badgeLeftAnchor:  Object.freeze({ x: badgeSlots[0] ? badgeSlots[0].x : fx0, y: badgeSlots[0] ? badgeSlots[0].y : fy0, pitch: 13 }),
        badgeRightAnchor: Object.freeze({ x: fx0 + fw0, y: fy0, pitch: 13 }),
        calloutOrigin:    Object.freeze({ x: fcx, y: Math.min(fy0 - 4, g.height - 16) }),
        claimedOrigin:    Object.freeze({ x: pcx, y: pcy }),
        sightlineRoot:    Object.freeze({ x: fcx, y: Math.min(fy0 - 2, g.height - 4) }),
        slashEndpoints:   Object.freeze({ x0: _toInt(sl.x0), y0: _toInt(sl.y0), x1: _toInt(sl.x1), y1: _toInt(sl.y1) }),
        flashRect:        frozenFrame,
        recoilBounds:     Object.freeze({ x: _toInt(rb.x), y: _toInt(rb.y), w: _toInt(rb.w), h: _toInt(rb.h) })
      });
    }

    /* Normalize all seats in ring order (strictly by ID, zero positional rawSeats[i] fallback) */
    var byId = Object.create(null);
    var fullLivingCount = 0;
    for (var r = 0; r < rawSeats.length; r++) {
      var rs = rawSeats[r];
      if (!rs) continue;
      if (rs.id !== undefined) byId[String(rs.id)] = rs;
      var rg = (rs.grace != null) ? rs.grace : ((rs.lives != null) ? rs.lives : ((rs.cover != null) ? rs.cover : 3));
      if (rs.alive !== false && !rs.claimed && !rs.dead && rg > 0) fullLivingCount++;
    }

    var seats = [];
    var activeSeatId = null;
    var ringLivingCount = 0;
    for (var i = 0; i < geom.seats.length; i++) {
      var gSeat = geom.seats[i];
      var raw = (byId[String(gSeat.id)] !== undefined) ? byId[String(gSeat.id)] : { id: gSeat.id };
      var norm = normalizeSeat(raw, i, state);
      seats.push(norm);
      gSeat.isActive = norm.active;
      gSeat.alive = norm.alive;
      gSeat.shade = norm.shade;
      if (norm.active) activeSeatId = norm.id;
      if (norm.alive) ringLivingCount++;
    }
    var livingCount = rawSeats.length > 0 ? fullLivingCount : ringLivingCount;

    var teamsActive = _sanctum.deriveTeamsActive(state);
    var phase = _sanctum.normalizePhase(state.phase);
    var isActionPhase = (phase !== "TALK" && phase !== "LOBBY" && phase !== "WINNER");
    var lethal = Boolean(phase === "AIMING" || state.lethal === true);
    var extYouInput = (opts.externalAnchors && state.you != null && Object.prototype.hasOwnProperty.call(opts.externalAnchors, String(state.you)))
      ? opts.externalAnchors[String(state.you)]
      : (opts.dockSelfRect || state.dockSelfRect || null);
    var tableState = {
      activeSeatId: activeSeatId != null ? activeSeatId : (state.activeSeatId != null ? state.activeSeatId : state.current),
      you: state.you,
      phase: phase,
      lethal: lethal,
      externalActiveAnchor: state.externalActiveAnchor || (extYouInput ? buildDockProjectedAnchor(state.you, extYouInput, geom) : null),
      showSightline: opts.showSightline !== undefined ? opts.showSightline : state.showSightline
    };

    /* Optional strictly integer camera offset (dx, dy) for integer-stepped micro-FX recoil/shake */
    var cam = opts.cameraOffset || opts.offset || state.cameraOffset || null;
    var camDx = cam ? _toInt(cam.dx != null ? cam.dx : cam.x) : 0;
    var camDy = cam ? _toInt(cam.dy != null ? cam.dy : cam.y) : 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowColor = "transparent";

    if (camDx !== 0 || camDy !== 0) {
      /* Pre-clear full viewport in pure #000000 so integer camera jolts never leave edge tears */
      ctx.fillStyle = _sanctum.PALETTE.ABYSS;
      ctx.fillRect(0, 0, W, H);
      ctx.translate(camDx, camDy);
    }

    var tableMetrics, reliquaries = [], pips = [], badges = [], callouts = [];
    var anchorsById = Object.create(null);

    try {
      /* Layer 0: Sanctum Table */
      tableMetrics = drawSanctumTable(ctx, geom, tableState);

      /* Layer 1: Eye Base (strictly BEFORE Layers 2-5 Reliquaries/Pips/Badges/Callouts) */
      if (typeof opts.drawEyeBase === "function") {
        opts.drawEyeBase(ctx, geom, state, tableMetrics);
      } else if (typeof opts.drawEye === "function") {
        opts.drawEye(ctx, geom, state, tableMetrics);
      }

      /* Layer 2: Reliquary Portrait Medallions */
      for (var sIdx = 0; sIdx < seats.length; sIdx++) {
        reliquaries.push(drawSeatReliquary(ctx, seats[sIdx], geom.seats[sIdx], {
          scale: geom.seats[sIdx].scale,
          livingCount: livingCount,
          teamsActive: teamsActive,
          phase: phase,
          isActionPhase: isActionPhase,
          phaseMs: opts.phaseMs,
          reducedMotion: opts.reducedMotion,
          portraitImage: opts.portraitImage,
          avatarLoops: opts.avatarLoops || state.avatarLoops || null,
          decoArt: opts.decoArt,
          fromRenderBoard: true,
          viewportW: geom.width,
          viewportH: geom.height,
          safeRect: geom.safeRect
        }));
      }

      /* Layer 3: Sculpted Diamond-Chalice Grace Pips */
      if (opts.showPips !== false) {
        for (var pIdx = 0; pIdx < seats.length; pIdx++) {
          pips.push(drawSeatGracePips(ctx, seats[pIdx], reliquaries[pIdx], {
            scale: opts.pipScale != null ? opts.pipScale : 1,
            layoutMode: geom.seats[pIdx].pipMode,
            showHalo: opts.showHalo !== false,
            struckOnZero: opts.struckOnZero !== false
          }));
        }
      }

      /* Layer 4: Canonical 9x9 Tactical Status Badges */
      if (opts.showBadges !== false) {
        for (var bIdx = 0; bIdx < seats.length; bIdx++) {
          badges.push(drawSeatStatusBadges(ctx, seats[bIdx], reliquaries[bIdx], {
            scale: opts.badgeScale != null ? opts.badgeScale : 1,
            maxBadges: opts.maxBadges != null ? opts.maxBadges : 5
          }));
        }
      }

      /* Layer 5: Diegetic 1-Bit Callouts */
      if (opts.showCallouts !== false) {
        for (var cIdx = 0; cIdx < seats.length; cIdx++) {
          if (seats[cIdx].callout) {
            callouts.push(drawSeatCallout(ctx, seats[cIdx].callout, reliquaries[cIdx], {
              safeRect: geom.safeRect,
              bayerDissolve: opts.bayerDissolve
            }));
          } else {
            callouts.push(null);
          }
        }
      }

      /* Build strict Anchors Map (keyed by String(seat.id)) BEFORE Layer 5B Overlay */
      for (var aIdx = 0; aIdx < seats.length; aIdx++) {
        anchorsById[String(seats[aIdx].id)] = getSeatAnchors(reliquaries[aIdx], {
          cx: geom.cx,
          cy: geom.cy,
          seat: seats[aIdx]
        });
      }

      /* Merge external anchors (e.g., dock-projected YOU) and guarantee anchorsById[String(you)] */
      if (opts.externalAnchors && typeof opts.externalAnchors === "object") {
        var extKeys = Object.keys(opts.externalAnchors);
        for (var ek = 0; ek < extKeys.length; ek++) {
          var extKey = String(extKeys[ek]);
          if (opts.externalAnchors[extKey]) {
            anchorsById[extKey] = buildDockProjectedAnchor(
              opts.externalAnchors[extKey].id !== undefined ? opts.externalAnchors[extKey].id : extKey,
              opts.externalAnchors[extKey],
              geom
            );
          }
        }
      }
      if (state.you != null && !Object.prototype.hasOwnProperty.call(anchorsById, String(state.you))) {
        anchorsById[String(state.you)] = buildDockProjectedAnchor(
          state.you,
          opts.dockSelfRect || state.dockSelfRect || null,
          geom
        );
      }

      /* Layer 5B: Eye Ritual Overlay (strictly AFTER Layers 2-5 & anchorsById, INSIDE camera translate) */
      if (typeof opts.drawEyeRitualOverlay === "function") {
        opts.drawEyeRitualOverlay(ctx, geom, state, anchorsById, tableMetrics);
      } else if (typeof opts.drawEyeOverlay === "function") {
        opts.drawEyeOverlay(ctx, geom, state, anchorsById, tableMetrics);
      }

      /* Optional HUD & Dock hooks */
      if (typeof opts.drawHud === "function") opts.drawHud(ctx, geom, state, tableMetrics);
      if (typeof opts.drawDock === "function") opts.drawDock(ctx, geom, state, tableMetrics);
    } finally {
      ctx.restore();
    }

    var seatMetrics = [];
    for (var mIdx = 0; mIdx < seats.length; mIdx++) {
      var rel = reliquaries[mIdx];
      var rb = rel.outerBbox;
      var ux0 = rb.x, uy0 = rb.y, ux1 = rb.x + rb.w, uy1 = rb.y + rb.h;
      var pb = pips[mIdx] && pips[mIdx].bbox;
      if (pb) {
        if (pb.x < ux0) ux0 = pb.x;
        if (pb.y < uy0) uy0 = pb.y;
        if (pb.x + pb.w > ux1) ux1 = pb.x + pb.w;
        if (pb.y + pb.h > uy1) uy1 = pb.y + pb.h;
      }
      var bb = badges[mIdx] && badges[mIdx].bbox;
      if (bb) {
        if (bb.x < ux0) ux0 = bb.x;
        if (bb.y < uy0) uy0 = bb.y;
        if (bb.x + bb.w > ux1) ux1 = bb.x + bb.w;
        if (bb.y + bb.h > uy1) uy1 = bb.y + bb.h;
      }
      seatMetrics.push({
        id: seats[mIdx].id,
        unionBbox: { x: ux0, y: uy0, w: ux1 - ux0, h: uy1 - uy0 },
        reliquary: rel,
        pips: pips[mIdx] || null,
        badges: badges[mIdx] || null,
        callout: callouts[mIdx] || null
      });
    }

    return {
      geom: geom,
      table: tableMetrics,
      seats: seats,
      reliquaries: reliquaries,
      pips: pips,
      badges: badges,
      callouts: callouts,
      seatMetrics: seatMetrics,
      anchorsById: anchorsById,
      cameraOffset: { dx: camDx, dy: camDy }
    };
  }

  return Object.freeze({
    VERSION: VERSION,
    PALETTE: _sanctum.PALETTE,
    RGBA: _sanctum.RGBA,
    DIMENSIONS: _sanctum.DIMENSIONS,
    RELIQUARY_STATES: RELIQUARY_STATES,
    STATUS_BADGES: STATUS_BADGES,
    BADGE_PRIORITY: _sanctum.BADGE_PRIORITY,
    CALLOUT_DEFAULTS: _pipsBadges.CALLOUT_DEFAULTS,
    FONT_3X5: _pipsBadges.FONT_3X5,
    GRACE_PIP_BITMAPS: _pipsBadges.GRACE_PIP_BITMAPS,
    STATUS_BADGE_BITMAPS: _pipsBadges.STATUS_BADGE_BITMAPS,
    computeTableGeometry: computeTableGeometry,
    normalizeSeat: normalizeSeat,
    drawSanctumTable: drawSanctumTable,
    drawSeatReliquary: drawSeatReliquary,
    drawSeatGracePips: drawSeatGracePips,
    drawSeatStatusBadges: drawSeatStatusBadges,
    drawSeatCallout: drawSeatCallout,
    renderBoard: renderBoard,
    getSeatAnchors: getSeatAnchors
  });
});
