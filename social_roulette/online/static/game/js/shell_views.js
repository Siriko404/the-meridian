/* ============================================================================
 * One Last Mercy — Phase 2C Unified Shell Views (shell_views.js)
 * Zero-Dependency UMD / IIFE + CommonJS Module -> window.OLMShellViews
 *
 * Exports:
 *   - renderLanding(container, state, callbacks, helpers?)
 *   - renderDashboard(container, state, callbacks, helpers?)
 *   - renderLobby(container, state, callbacks, helpers?)
 *   - renderLiveChrome(container, state, callbacks, helpers?)
 *   - renderWinner(container, state, callbacks, helpers?)
 *   - mount(container, screenName, state, callbacks, helpers?)
 *   - unmount(container)
 *   - helpers: { createEl, preparePixelCanvas, renderPortraitCanvas,
 *                drawTitleCrest, drawEye, drawCathedralBeam, drawProscenium,
 *                classifyViewport, tierToMode, getViewportSize }
 *
 * Constitutional Guarantees:
 *   - Strict 0% Arterial Crimson (#C8102E) on Landing, Dashboard, Lobby, Winner
 *   - Surgical #C8102E ONLY on Live Match lethal clocks (1-bit pixel canvas,
 *     0 AA fringe), 2px hairline timer, AIMING/SEIZE frame, CLAIMED
 *   - Zero external sprite PNG URLs; all portraits/icons via DecoArt.Assets
 *   - Zero unsupported slate gray in Primitives/Bayer; bayerBacking=0 on gray ironwork
 *   - Zero CSS gradients, zero blur/shadow, zero border-radius, zero dashed borders
 *   - Zero #FFFFFF inside locked controls (1px dotted #666666 + #666666 ink)
 *   - Zero audio chrome, zero chamber hints, zero silent try/catch blocks
 * ============================================================================ */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.OLMShellViews = api;
  }
})(
  typeof globalThis !== "undefined"
    ? globalThis
    : typeof window !== "undefined"
      ? window
      : this,
  function (root) {
    "use strict";

    var VERSION = "1.2.0-phase2c-w11";
    var SVG_NS = "http://www.w3.org/2000/svg";
    var PORTRAIT_COUNT = 12;
    var PORTRAIT_NATIVE_PX = 36;
    var CREST_W = 161;
    var CREST_H_FULL = 93;
    var CREST_SUNBURST_TRIM = 22;
    var CREST_H_TRIMMED = CREST_H_FULL - CREST_SUNBURST_TRIM; // 71

    var PALETTE = Object.freeze({
      ABYSS: "#000000",
      STARK: "#FFFFFF",
      ASH_DARK: "#444444",
      ASH_MID: "#666666",
      ASH_LIGHT: "#888888",
      ARTERIAL: "#C8102E"
    });

    /* ========================================================================
     * 1. SHARED HELPERS (DOM, Guarded Canvas2D, DecoArt Wrappers, Layout Sync)
     * ======================================================================== */

    function getDecoArt(overrideHelpers) {
      return (
        (overrideHelpers && overrideHelpers.DecoArt) ||
        (root && root.DecoArt) ||
        null
      );
    }

    function getOLMLayout(overrideHelpers) {
      return (
        (overrideHelpers && overrideHelpers.OLMLayout) ||
        (root && root.OLMLayout) ||
        null
      );
    }

    function classifyViewport(w, h) {
      var OLMLayout = getOLMLayout();
      if (OLMLayout && typeof OLMLayout.classifyViewport === "function") {
        return OLMLayout.classifyViewport(w, h);
      }
      var W = Math.round(Number(w) || 0);
      var H = Math.round(Number(h) || 0);
      if (W < 385 || (W < 600 && H < 700)) return "compact-mobile";
      if (W < 600) return W >= 420 ? "large-mobile" : "standard-mobile";
      if (W < 1024) return "tablet";
      if (W < 1600) return "desktop-std";
      return "desktop-wide";
    }

    function tierToMode(tier) {
      if (tier === "desktop-std" || tier === "desktop-wide") return "desktop";
      if (tier === "tablet") return "tablet";
      return "mobile";
    }

    function getViewportSize(container, overrideW, overrideH) {
      if (overrideW > 0 && overrideH > 0) {
        var rw = Math.max(240, Math.round(overrideW));
        var rh = Math.max(320, Math.round(overrideH));
        var rt = classifyViewport(rw, rh);
        return { w: rw, h: rh, tier: rt, mode: tierToMode(rt) };
      }
      var rect =
        container && typeof container.getBoundingClientRect === "function"
          ? container.getBoundingClientRect()
          : null;
      var w = Math.max(
        240,
        Math.round(
          rect && rect.width >= 240
            ? rect.width
            : (root && root.innerWidth) || 390
        )
      );
      var h = Math.max(
        320,
        Math.round(
          rect && rect.height >= 320
            ? rect.height
            : (root && root.innerHeight) || 844
        )
      );
      var tier = classifyViewport(w, h);
      return { w: w, h: h, tier: tier, mode: tierToMode(tier) };
    }

    function createEl(doc, tag, attrs, text) {
      var el = doc.createElement(tag);
      if (attrs) {
        var keys = Object.keys(attrs);
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          var v = attrs[k];
          if (v === undefined || v === null) continue;
          if (k === "className") el.className = v;
          else if (k === "hidden") el.hidden = Boolean(v);
          else if (k === "disabled") el.disabled = Boolean(v);
          else el.setAttribute(k, String(v));
        }
      }
      if (text !== undefined && text !== null) {
        el.textContent = String(text);
      }
      return el;
    }

    /**
     * Guarded 2D context acquisition (eliminates ctx.fillRect TypeError).
     * Always clears backing buffer to #000000 and disables image smoothing.
     */
    function preparePixelCanvas(canvas, width, height) {
      if (!canvas || typeof canvas.getContext !== "function") {
        throw new TypeError("[OLMShellViews] preparePixelCanvas requires an HTMLCanvasElement");
      }
      var w = Math.max(1, Math.round(width));
      var h = Math.max(1, Math.round(height));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      canvas.style.flex = "0 0 auto";
      canvas.style.imageRendering = "pixelated";
      var ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx || typeof ctx.fillRect !== "function") {
        throw new TypeError("[OLMShellViews] Failed to acquire CanvasRenderingContext2D with fillRect");
      }
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = PALETTE.ABYSS;
      ctx.fillRect(0, 0, w, h);
      return ctx;
    }

    /**
     * Renders an integer-scaled JJ99 portrait (36*scale x 36*scale) via DecoArt.Assets.
     * Supports { veiled: true } (remaps #FFFFFF -> #666666 on #000000 for 0% #FFF Lobby Shade)
     * and { claimed: true } (1-bit Bayer mourning mask).
     */
    function renderPortraitCanvas(portraitIdx, scale, opts, overrideHelpers) {
      var DecoArt = getDecoArt(overrideHelpers);
      var cfg = opts || {};
      var doc = cfg.doc || (typeof document !== "undefined" ? document : null);
      if (!doc) {
        throw new Error("[OLMShellViews] renderPortraitCanvas requires a document");
      }
      var intScale = Math.max(1, Math.min(6, Math.round(scale || 1)));
      var size = PORTRAIT_NATIVE_PX * intScale;
      var idx = (((Number(portraitIdx) | 0) % PORTRAIT_COUNT) + PORTRAIT_COUNT) % PORTRAIT_COUNT;

      var canvas = doc.createElement("canvas");
      canvas.className = "ol-pixel";
      canvas.style.display = "block";
      var ctx = preparePixelCanvas(canvas, size, size);

      var camMod = (typeof window !== "undefined" && window.OLMCameraAvatar)
        || (typeof globalThis !== "undefined" && globalThis.OLMCameraAvatar) || null;
      if (cfg.avatar_loop && camMod && typeof camMod.createLoopPlayer === "function") {
        var lp = camMod.createLoopPlayer(cfg.avatar_loop);
        if (lp) {
          var isRed = Boolean(cfg.reducedMotion) || (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
          var pOpts = cfg.veiled ? camMod.RENDER_OPTS.SHADE
            : (cfg.claimed ? camMod.RENDER_OPTS.CLAIMED
            : ((cfg.animate && !isRed) ? camMod.RENDER_OPTS.LIVE : camMod.RENDER_OPTS.REDUCED));
          if (lp.renderFrame(ctx, 0, 0, size, size, Date.now(), pOpts)) {
            canvas.__olmLoopPlayer = lp;
            if (cfg.animate && !cfg.veiled && !cfg.claimed && !isRed && typeof setInterval === "function") {
              var fps = Math.max(4, Math.min(8, Number(cfg.avatar_loop.fps) || 6));
              var timerId = setInterval(function () {
                if (!canvas.isConnected) {
                  clearInterval(timerId);
                  return;
                }
                try {
                  lp.renderFrame(ctx, 0, 0, size, size, Date.now(), camMod.RENDER_OPTS.LIVE);
                } catch (_) {
                  clearInterval(timerId);
                }
              }, Math.round(1000 / fps));
              canvas.__olmLoopTimer = timerId;
            }
            return canvas;
          }
        }
      }

      if (!DecoArt || !DecoArt.Assets || typeof DecoArt.Assets.drawPortrait !== "function") {
        return canvas;
      }

      var painted = DecoArt.Assets.drawPortrait(ctx, idx, 0, 0, size, {
        claimed: Boolean(cfg.claimed)
      });

      if (painted && cfg.veiled) {
        var imgData = ctx.getImageData(0, 0, size, size);
        var d = imgData.data;
        for (var i = 0; i < d.length; i += 4) {
          if (d[i] > 127 || d[i + 1] > 127 || d[i + 2] > 127) {
            d[i] = 102;
            d[i + 1] = 102;
            d[i + 2] = 102;
            d[i + 3] = 255;
          } else {
            d[i] = 0;
            d[i + 1] = 0;
            d[i + 2] = 0;
            d[i + 3] = 255;
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }
      return canvas;
    }

    /**
     * Safe DecoArt.Entry.drawTitleCrest wrapper (HTMLCanvasElement form).
     * When opts.trimSunburst === true (Winner Monument with showSunburst: false),
     * crops empty top 22*scale rows into crisp integer 161*s x 71*s canvas.
     */
    function drawTitleCrest(canvas, opts, overrideHelpers) {
      var DecoArt = getDecoArt(overrideHelpers);
      if (!DecoArt || !DecoArt.Entry || typeof DecoArt.Entry.drawTitleCrest !== "function") {
        throw new Error("[OLMShellViews] DecoArt.Entry.drawTitleCrest is unavailable");
      }
      var cfg = Object.assign(
        {
          scale: 2,
          viewportWidth: 390,
          variant: "landing",
          showSunburst: true,
          bayerShading: true,
          bloodAccent: false,
          danger: false
        },
        opts || {}
      );
      cfg.bloodAccent = false;
      cfg.danger = false;

      if (cfg.trimSunburst && cfg.showSunburst === false) {
        var doc = canvas.ownerDocument || document;
        var offscreen = doc.createElement("canvas");
        DecoArt.Entry.drawTitleCrest(offscreen, cfg);
        var s = cfg.scale;
        var trimY = CREST_SUNBURST_TRIM * s;
        var targetW = CREST_W * s;
        var targetH = CREST_H_TRIMMED * s;
        var ctx = preparePixelCanvas(canvas, targetW, targetH);
        ctx.drawImage(offscreen, 0, trimY, targetW, targetH, 0, 0, targetW, targetH);
        return { width: targetW, height: targetH, scale: s };
      }

      var info = DecoArt.Entry.drawTitleCrest(canvas, cfg);
      canvas.style.width = info.width + "px";
      canvas.style.height = info.height + "px";
      canvas.style.flex = "0 0 auto";
      canvas.style.imageRendering = "pixelated";
      return info;
    }

    /**
     * Safe DecoArt.Eye.draw wrapper (HTMLCanvasElement form).
     * When opts.pixelScale > 1 (e.g. 2x on desktop 1280x800 / 1920x1080 Live stage),
     * renders native preset to offscreen canvas and integer-upscales with
     * imageSmoothingEnabled = false so the Eye fills the exact target box dead-center.
     */
    function drawEye(canvas, opts, overrideHelpers) {
      var DecoArt = getDecoArt(overrideHelpers);
      if (!DecoArt || !DecoArt.Eye || typeof DecoArt.Eye.draw !== "function") {
        throw new Error("[OLMShellViews] DecoArt.Eye.draw is unavailable");
      }
      var cfg = Object.assign(
        {
          state: "idle",
          preset: "crest_mini",
          pixelScale: 1,
          showSunburst: true,
          beam: false
        },
        opts || {}
      );
      var intScale = Math.max(1, Math.round(cfg.pixelScale || 1));

      if (intScale > 1) {
        var doc = canvas.ownerDocument || document;
        var offscreen = doc.createElement("canvas");
        var baseCfg = Object.assign({}, cfg, { pixelScale: 1 });
        var baseInfo = DecoArt.Eye.draw(offscreen, baseCfg);
        var targetW = baseInfo.width * intScale;
        var targetH = baseInfo.height * intScale;
        var ctx = preparePixelCanvas(canvas, targetW, targetH);
        ctx.drawImage(offscreen, 0, 0, baseInfo.width, baseInfo.height, 0, 0, targetW, targetH);
        return {
          width: targetW,
          height: targetH,
          state: baseInfo.state,
          preset: baseInfo.preset,
          whitePixels: baseInfo.whitePixels,
          crimsonPixels: baseInfo.crimsonPixels,
          blackPixels: baseInfo.blackPixels
        };
      }

      var info = DecoArt.Eye.draw(canvas, cfg);
      canvas.style.width = info.width + "px";
      canvas.style.height = info.height + "px";
      canvas.style.flex = "0 0 auto";
      canvas.style.imageRendering = "pixelated";
      return info;
    }

    /**
     * Safe DecoArt.Bayer.renderCathedralBeam wrapper.
     * Always resolves to CanvasRenderingContext2D (prevents 390x844 raw-canvas trap).
     */
    function drawCathedralBeam(ctxOrCanvas, opts, overrideHelpers) {
      var DecoArt = getDecoArt(overrideHelpers);
      if (!DecoArt || !DecoArt.Bayer || typeof DecoArt.Bayer.renderCathedralBeam !== "function") {
        throw new Error("[OLMShellViews] DecoArt.Bayer.renderCathedralBeam is unavailable");
      }
      var ctx =
        typeof ctxOrCanvas.fillRect === "function" && !ctxOrCanvas.getContext
          ? ctxOrCanvas
          : ctxOrCanvas.getContext("2d", { alpha: false });
      if (!ctx || typeof ctx.fillRect !== "function") {
        throw new TypeError("[OLMShellViews] drawCathedralBeam requires CanvasRenderingContext2D or HTMLCanvasElement");
      }
      ctx.imageSmoothingEnabled = false;
      var cfg = Object.assign(
        {
          dotSize: 2,
          fluteRays: 5,
          peak: 0.28,
          decay: 0.85,
          boundaryRays: true,
          color: DecoArt.PALETTE.STARK,
          danger: false,
          lethal: false
        },
        opts || {}
      );
      DecoArt.Bayer.renderCathedralBeam(ctx, cfg);
    }

    /**
     * Draws a full-bleed stepped Art Deco proscenium with optional flanking pilasters
     * and subtle Bayer relief (strictly outside content column; zero unsupported slate gray, zero crimson).
     */
    function drawProscenium(canvas, w, h, inset, opts, overrideHelpers) {
      var DecoArt = getDecoArt(overrideHelpers);
      var ctx = preparePixelCanvas(canvas, w, h);
      if (!DecoArt || !DecoArt.Primitives) return ctx;

      var frameW = Math.max(32, w - inset * 2);
      var frameH = Math.max(32, h - inset * 2);
      var cfg = opts || {};

      if (cfg.beam && DecoArt.Bayer) {
        drawCathedralBeam(ctx, cfg.beam, overrideHelpers);
      }

      if (cfg.flankingPilasters && w >= 1024) {
        var hallW = cfg.maxHallW || 960;
        var sideMargin = Math.floor((w - hallW) / 2);
        if (sideMargin >= inset + 36) {
          var pilW = w >= 1600 ? 13 : 9;
          var pilY = inset + 28;
          var pilH = Math.max(80, h - (inset + 28) * 2);
          var leftX = inset + Math.max(18, Math.floor((sideMargin - inset - pilW) / 2));
          var rightX = w - leftX - pilW;
          var pilOpts = {
            color: DecoArt.PALETTE.ASH_MID,
            fluteColor: DecoArt.PALETTE.ASH_DARK,
            capital: true,
            plinth: true,
            bayerRelief: true,
            bayerDensity: 0.14,
            danger: false,
            lethal: false
          };
          DecoArt.Primitives.drawFlutedPilaster(ctx, leftX, pilY, pilW, pilH, pilOpts);
          DecoArt.Primitives.drawFlutedPilaster(ctx, rightX, pilY, pilW, pilH, pilOpts);
          if (w >= 1600 && sideMargin >= inset + 120) {
            var innerLeftX = leftX + pilW + 26;
            var innerRightX = w - innerLeftX - 9;
            var innerOpts = {
              color: DecoArt.PALETTE.ASH_DARK,
              fluteColor: DecoArt.PALETTE.ASH_DARK,
              capital: true,
              plinth: true,
              bayerRelief: true,
              bayerDensity: 0.12,
              danger: false,
              lethal: false
            };
            DecoArt.Primitives.drawFlutedPilaster(ctx, innerLeftX, pilY + 18, 9, pilH - 36, innerOpts);
            DecoArt.Primitives.drawFlutedPilaster(ctx, innerRightX, pilY + 18, 9, pilH - 36, innerOpts);
          }
        }
      }

      if (cfg.floorPlinth) {
        var plinthH = w >= 1024 ? 12 : 8;
        DecoArt.Primitives.drawIronworkBand(
          ctx,
          inset + 24,
          h - inset - plinthH - 6,
          Math.max(32, w - (inset + 24) * 2),
          plinthH,
          { pattern: "chevron", bayerBacking: 0, color: DecoArt.PALETTE.ASH_DARK, danger: false, lethal: false }
        );
      }

      DecoArt.Primitives.drawZigguratFrame(ctx, inset, inset, frameW, frameH, {
        tier: "monumental",
        color: DecoArt.PALETTE.STARK,
        innerColor: DecoArt.PALETTE.STARK,
        outerWeight: 1,
        gutter: 3,
        innerRule: true,
        bg: (cfg.preserveBg || cfg.beam || cfg.flankingPilasters || cfg.floorPlinth) ? null : DecoArt.PALETTE.ABYSS,
        danger: false,
        lethal: false
      });

      return ctx;
    }

    function drawObeliskDivider(canvas, width, height, weight, overrideHelpers) {
      var DecoArt = getDecoArt(overrideHelpers);
      var w = Math.max(40, Math.round(width));
      var h = Math.max(9, Math.round(height));
      var ctx = preparePixelCanvas(canvas, w, h);
      if (!DecoArt || !DecoArt.Primitives) return;
      DecoArt.Primitives.drawObeliskDivider(ctx, 0, Math.floor(h / 2), w, {
        weight: weight || "standard",
        color: DecoArt.PALETTE.STARK,
        ruleColor: DecoArt.PALETTE.ASH_DARK,
        danger: false,
        lethal: false
      });
    }

    /**
     * Renders crisp 1-bit pixel text on a tiny canvas via DecoArt.Menus.drawPixelText.
     * Guarantees 0.00% anti-aliasing fringe pixels on crimson (#C8102E) Live Chrome clocks/labels!
     */
    function renderPixelLabelCanvas(doc, text, color, scale, overrideHelpers) {
      var DecoArt = getDecoArt(overrideHelpers);
      var str = String(text || "").toUpperCase();
      var s = Math.max(1, Math.round(scale || 2));
      var tracking = 1;
      var glyphW = 3 * s;
      var glyphH = 5 * s;
      var step = glyphW + tracking * s;
      var w = Math.max(s * 4, str.length * step - tracking * s + 4);
      var h = glyphH + 4;
      var canvas = doc.createElement("canvas");
      canvas.className = "ol-pixel";
      canvas.style.display = "inline-block";
      canvas.style.verticalAlign = "middle";
      var ctx = preparePixelCanvas(canvas, w, h);
      if (DecoArt && DecoArt.Menus && typeof DecoArt.Menus.drawPixelText === "function") {
        DecoArt.Menus.drawPixelText(ctx, str, 2, 2, color || PALETTE.STARK, s, tracking, false);
      }
      return canvas;
    }

    function copyTextToClipboard(text) {
      var str = String(text || "");
      if (!str) return Promise.resolve(false);
      if (root && root.navigator && root.navigator.clipboard && typeof root.navigator.clipboard.writeText === "function") {
        return root.navigator.clipboard.writeText(str).then(
          function () { return true; },
          function () { return fallbackExecCopy(str); }
        );
      }
      return Promise.resolve(fallbackExecCopy(str));
    }

    function fallbackExecCopy(str) {
      if (typeof document === "undefined" || !document.body) return false;
      var ta = document.createElement("textarea");
      ta.value = str;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.top = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } finally {
        document.body.removeChild(ta);
      }
      return ok;
    }

    function sanitizeInitials(raw) {
      return String(raw || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2);
    }

    function sanitizeCode(raw, maxLen) {
      return String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, maxLen || 12);
    }

    function sanitizePid(raw) {
      return String(raw || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
    }

    function isValidPortraitIdx(idx) {
      return Number.isInteger(idx) && idx >= 0 && idx < PORTRAIT_COUNT;
    }

    function toRomanNumeral(value) {
      if (typeof value === "string" && value.trim()) {
        return value.trim().toUpperCase();
      }
      var n = Math.round(Number(value));
      if (!Number.isFinite(n) || n <= 0) return "I";
      if (n > 39) return String(n);
      var map = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
      var out = "";
      for (var i = 0; i < map.length; i++) {
        while (n >= map[i][0]) {
          out += map[i][1];
          n -= map[i][0];
        }
      }
      return out;
    }

    function createDiamondStudSvg(doc, color) {
      var svg = doc.createElementNS(SVG_NS, "svg");
      svg.setAttribute("width", "5");
      svg.setAttribute("height", "5");
      svg.setAttribute("viewBox", "0 0 5 5");
      svg.setAttribute("shape-rendering", "crispEdges");
      svg.setAttribute("aria-hidden", "true");
      svg.classList.add("ol-pixel");
      var rects = [[2, 0, 1, 1], [1, 1, 3, 1], [0, 2, 5, 1], [1, 3, 3, 1], [2, 4, 1, 1]];
      for (var i = 0; i < rects.length; i++) {
        var r = doc.createElementNS(SVG_NS, "rect");
        r.setAttribute("x", String(rects[i][0]));
        r.setAttribute("y", String(rects[i][1]));
        r.setAttribute("width", String(rects[i][2]));
        r.setAttribute("height", String(rects[i][3]));
        r.setAttribute("fill", color || PALETTE.ASH_DARK);
        r.setAttribute("stroke", "none");
        svg.appendChild(r);
      }
      return svg;
    }

    /**
     * Synchronizes locked CTA button state.
     * Explicitly toggles inline display on lockTagEl so CSS display:inline-flex
     * can NEVER override the HTML hidden attribute (fixes D-04 & CONNECTING leak).
     */
    function syncLockedButton(btnEl, lockTagEl, isUnlocked, lockedText) {
      var locked = !isUnlocked;
      btnEl.disabled = locked;
      btnEl.setAttribute("aria-disabled", locked ? "true" : "false");
      btnEl.setAttribute("data-locked", locked ? "true" : "false");
      btnEl.classList.toggle("ol-locked", locked);
      btnEl.classList.toggle("olm-shell-locked", locked);
      if (lockTagEl) {
        lockTagEl.textContent = locked ? lockedText : "";
        lockTagEl.hidden = !locked;
        lockTagEl.style.display = locked ? "inline-flex" : "none";
      }
    }

    var SHARED_HELPERS = Object.freeze({
      createEl: createEl,
      preparePixelCanvas: preparePixelCanvas,
      renderPortraitCanvas: renderPortraitCanvas,
      drawTitleCrest: drawTitleCrest,
      drawEye: drawEye,
      drawCathedralBeam: drawCathedralBeam,
      drawProscenium: drawProscenium,
      drawObeliskDivider: drawObeliskDivider,
      classifyViewport: classifyViewport,
      tierToMode: tierToMode,
      getViewportSize: getViewportSize
    });

    /* ========================================================================
     * 2. SCREEN 1 — LANDING MONUMENT (renderLanding)
     * ======================================================================== */

    function computeLandingMetrics(rawW, rawH) {
      var w = Math.max(320, Math.round(rawW || 390));
      var h = Math.max(568, Math.round(rawH || 844));
      var tier = classifyViewport(w, h);
      var mode = tierToMode(tier);
      var layoutMode = mode === "desktop" ? "diptych" : "monolith";

      if (tier === "compact-mobile") {
        var insetC = 8;
        return {
          w: w, h: h, tier: tier, mode: mode, layoutMode: layoutMode, inset: insetC,
          innerW: w - insetC * 2, innerH: h - insetC * 2, splitX: Math.floor(w / 2),
          eyePreset: "crest_mini", eyeScale: 1, crestScale: 2,
          dividerW: Math.min(280, w - insetC * 2 - 24), dividerWeight: "standard",
          showDeskDivider: false, // Omit duplicate divider on 375x667 (eliminates +30px overflow)
          portraitScale: 1, portraitPx: 36, cellPx: 46, gridGap: 5,
          heroScale: 0, showDeskPediment: false, colonnade: null,
          beam: { cx: Math.floor(w / 2), apexY: insetC + 12, topHalfW: 32, botHalfW: Math.floor((w - insetC * 2) * 0.44), height: h - insetC * 2 - 24, fluteRays: 3 }
        };
      }

      if (tier === "standard-mobile") {
        var insetS = 12;
        return {
          w: w, h: h, tier: tier, mode: mode, layoutMode: layoutMode, inset: insetS,
          innerW: w - insetS * 2, innerH: h - insetS * 2, splitX: Math.floor(w / 2),
          eyePreset: "crest_mini", eyeScale: 1, crestScale: 2,
          dividerW: Math.min(300, w - insetS * 2 - 24), dividerWeight: "standard",
          showDeskDivider: true,
          portraitScale: 1, portraitPx: 36, cellPx: 46, gridGap: 8,
          heroScale: 0, showDeskPediment: false, colonnade: null,
          beam: { cx: Math.floor(w / 2), apexY: insetS + 16, topHalfW: 36, botHalfW: Math.floor((w - insetS * 2) * 0.44), height: h - insetS * 2 - 32, fluteRays: 3 }
        };
      }

      if (tier === "large-mobile") {
        var insetL = 12;
        return {
          w: w, h: h, tier: tier, mode: mode, layoutMode: layoutMode, inset: insetL,
          innerW: w - insetL * 2, innerH: h - insetL * 2, splitX: Math.floor(w / 2),
          eyePreset: "crest_mini", eyeScale: 1, crestScale: 2,
          dividerW: Math.min(320, w - insetL * 2 - 24), dividerWeight: "standard",
          showDeskDivider: true,
          portraitScale: 1, portraitPx: 36, cellPx: 46, gridGap: 8,
          heroScale: 0, showDeskPediment: false, colonnade: null,
          beam: { cx: Math.floor(w / 2), apexY: insetL + 18, topHalfW: 40, botHalfW: Math.floor((w - insetL * 2) * 0.45), height: h - insetL * 2 - 36, fluteRays: 3 }
        };
      }

      if (tier === "tablet") {
        var insetT = 20;
        var pilWT = 11;
        return {
          w: w, h: h, tier: tier, mode: mode, layoutMode: layoutMode, inset: insetT,
          innerW: w - insetT * 2, innerH: h - insetT * 2, splitX: Math.floor(w / 2),
          eyePreset: "compact_12p", eyeScale: 1, crestScale: 2,
          dividerW: 368, dividerWeight: "monumental",
          showDeskDivider: true,
          portraitScale: 2, portraitPx: 72, cellPx: 86, gridGap: 8,
          heroScale: 0, showDeskPediment: false,
          colonnade: {
            y: insetT + 28, w: pilWT, h: h - (insetT + 28) * 2,
            pilasterXs: [insetT + 28, insetT + 76, w - insetT - 76 - pilWT, w - insetT - 28 - pilWT]
          },
          beam: { cx: Math.floor(w / 2), apexY: insetT + 20, topHalfW: 52, botHalfW: Math.floor((w - insetT * 2) * 0.40), height: h - insetT * 2 - 40, fluteRays: 5 }
        };
      }

      if (tier === "desktop-std") {
        var insetD = 16;
        var innerWD = w - insetD * 2;
        var splitXD = insetD + Math.round(innerWD * 0.57);
        var pilWD = 9;
        return {
          w: w, h: h, tier: tier, mode: "desktop", layoutMode: "diptych", inset: insetD,
          innerW: innerWD, innerH: h - insetD * 2, splitX: splitXD,
          eyePreset: "compact_12p", eyeScale: 1, crestScale: 2, // Upgraded from crest_mini per w7_visual_desktop §2.1
          dividerW: 322, dividerWeight: "standard",
          showDeskDivider: true,
          portraitScale: 2, portraitPx: 72, cellPx: 84, gridGap: 10,
          heroScale: 4, showDeskPediment: false,
          colonnade: {
            y: insetD + 32, w: pilWD, h: h - (insetD + 32) * 2,
            pilasterXs: [insetD + 34, splitXD - 34 - pilWD]
          },
          beam: { cx: Math.floor((insetD + splitXD) / 2), apexY: insetD + 18, topHalfW: 48, botHalfW: Math.min(280, Math.floor((splitXD - insetD) * 0.42)), height: h - insetD * 2 - 36, fluteRays: 5 }
        };
      }

      var insetW = 24;
      var innerWW = w - insetW * 2;
      var splitXW = insetW + Math.round(innerWW * 0.57);
      var pilWW = 11;
      return {
        w: w, h: h, tier: tier, mode: "desktop", layoutMode: "diptych", inset: insetW,
        innerW: innerWW, innerH: h - insetW * 2, splitX: splitXW,
        eyePreset: "compact_12p", eyeScale: 1, crestScale: 3,
        dividerW: 420, dividerWeight: "monumental",
        showDeskDivider: true,
        portraitScale: 2, portraitPx: 72, cellPx: 96, gridGap: 12,
        heroScale: 4, showDeskPediment: true,
        colonnade: {
          y: insetW + 36, w: pilWW, h: h - (insetW + 36) * 2,
          pilasterXs: [insetW + 44, insetW + 104, splitXW - 104 - pilWW, splitXW - 44 - pilWW]
        },
        beam: { cx: Math.floor((insetW + splitXW) / 2), apexY: insetW + 24, topHalfW: 64, botHalfW: Math.min(380, Math.floor((splitXW - insetW) * 0.42)), height: h - insetW * 2 - 48, fluteRays: 5 }
      };
    }

    function renderLanding(container, initialState, callbacks, helpers) {
      if (!container) {
        throw new TypeError("[OLMShellViews] renderLanding: container element is required");
      }
      var DecoArt = getDecoArt(helpers);
      if (!DecoArt) {
        throw new Error("[OLMShellViews] renderLanding: window.DecoArt is required");
      }
      var doc = container.ownerDocument || document;
      var cb = callbacks || {};
      var prep = (helpers && typeof helpers.preparePixelCanvas === "function") ? helpers.preparePixelCanvas : preparePixelCanvas;
      var init = initialState || {};

      var st = {
        initials: sanitizeInitials(init.initials || ((init.fi || "") + (init.li || ""))),
        portraitIdx: isValidPortraitIdx(init.portraitIdx)
          ? init.portraitIdx
          : (isValidPortraitIdx(init.portrait) ? init.portrait : 0),
        avatar_loop: init.avatar_loop || null,
        submitting: Boolean(init.submitting),
        entryError: String(init.entryError || ""),
        drawerOpen: Boolean(init.drawerOpen || init.incognito),
        restoreMode: init.restoreMode === "mark" ? "mark" : "reclaim",
        restoreCode: sanitizeCode(init.restoreCode || "", 12),
        restorePid: sanitizePid(init.restorePid || ""),
        restoreInitials: sanitizeInitials(init.restoreInitials || ""),
        restorePortraitIdx: isValidPortraitIdx(init.restorePortraitIdx) ? init.restorePortraitIdx : 0,
        restoreError: String(init.restoreError || ""),
        restoreBusy: Boolean(init.restoreBusy)
      };

      var destroyed = false;
      var assetsReady = false;
      var currentMetrics = null;
      var mainPortraitCells = [];
      var restorePortraitCells = [];
      var camModalBackdrop = null;
      var camWidget = null;

      function isEntryValid() {
        return /^[A-Z]{2}$/.test(st.initials) && isValidPortraitIdx(st.portraitIdx) && !st.submitting;
      }

      function isRestoreValid() {
        if (st.restoreBusy || !/^[A-Z]{2}$/.test(st.restoreInitials)) return false;
        if (st.restoreMode === "mark") return st.restorePid.length >= 4;
        return /^[A-Z0-9]{3,12}$/.test(st.restoreCode) && isValidPortraitIdx(st.restorePortraitIdx);
      }

      container.innerHTML = "";

      var section = createEl(doc, "section", {
        id: "olm-landing",
        className: "olm-shell-screen olm-shell-landing is-active",
        "data-olm-screen": "landing",
        "data-screen": "landing",
        "data-mode": "monolith",
        "data-olm-mode": "mobile",
        "aria-label": "One Last Mercy Entry Sanctum"
      });

      section.innerHTML =
        '<canvas id="olm-landing-bg" class="olm-shell-landing__beam ol-pixel" aria-hidden="true"></canvas>' +
        '<header class="olm-shell-landing__stage">' +
          '<div class="olm-moat olm-shell-moat olm-shell-landing__eye">' +
            '<canvas id="olm-landing-eye" class="ol-pixel" aria-hidden="true"></canvas>' +
          '</div>' +
          '<div class="olm-moat olm-shell-moat olm-shell-landing__crest">' +
            '<canvas id="olm-landing-crest" class="ol-pixel" role="img" aria-label="One Last Mercy"></canvas>' +
          '</div>' +
          '<p class="olm-moat olm-shell-moat olm-shell-landing__tagline ol-type-micro" style="margin:0;">ALL SOULS DEAD · ONE RETURNS</p>' +
          '<canvas id="olm-landing-divider" class="ol-pixel" aria-hidden="true"></canvas>' +
          '<div id="olm-landing-hero" class="olm-moat olm-shell-moat olm-shell-landing__hero-shrine" aria-live="polite" hidden>' +
            '<canvas id="olm-landing-hero-canvas" class="ol-pixel" aria-label="Selected Soul Preview"></canvas>' +
          '</div>' +
        '</header>' +
        '<div class="olm-shell-landing__pilaster" aria-hidden="true"></div>' +
        '<main class="olm-shell-landing__desk">' +
          '<div id="olm-desk-pediment-wrap" class="olm-moat olm-shell-moat" style="display:flex;flex-direction:column;align-items:center;gap:4px;" hidden>' +
            '<canvas id="olm-desk-pediment" class="ol-pixel" aria-hidden="true"></canvas>' +
            '<span class="ol-type-micro" style="color:#888888;">INSCRIBE YOUR MARK</span>' +
          '</div>' +
          '<div id="olm-initials-field" class="olm-moat olm-shell-moat olm-shell-landing__initials" data-valid="false">' +
            '<label for="olm-initials-input" class="ol-type-micro" style="color:#888888;text-align:center;width:100%;">INITIALS</label>' +
            '<div style="width:100%;">' +
              '<input id="olm-initials-input" class="olm-initials-input olm-shell-plinth-input ol-type-sanctum" ' +
                'type="text" inputmode="text" autocomplete="off" autocapitalize="characters" ' +
                'spellcheck="false" maxlength="2" placeholder="A·K" aria-label="Two-letter Initials" />' +
              '<span class="olm-plinth-rail" aria-hidden="true" style="display:block;"></span>' +
            '</div>' +
          '</div>' +
          '<canvas id="olm-desk-divider" class="ol-pixel" aria-hidden="true"></canvas>' +
          '<div class="olm-moat olm-shell-moat" style="display:flex;flex-direction:column;align-items:center;gap:4px;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;">' +
              '<span class="ol-type-micro" style="color:#888888;">CHOOSE A FACE</span>' +
              '<button id="olm-camera-trigger" type="button" class="ol-type-micro" ' +
                'style="background:#000000;color:#FFFFFF;border:1px solid #FFFFFF;padding:2px 6px;cursor:pointer;line-height:1.2;">CAMERA 1-BIT</button>' +
            '</div>' +
            '<div id="olm-portrait-grid" class="olm-shell-landing__face-grid" role="radiogroup" aria-label="Choose a Face"></div>' +
          '</div>' +
          '<p id="olm-entry-error" class="olm-moat olm-shell-moat ol-type-micro" style="margin:0;color:#FFFFFF;" role="alert" hidden></p>' +
          '<div class="olm-moat olm-shell-moat olm-shell-landing__actions">' +
            '<button id="olm-enter-btn" type="button" class="olm-monolith-cta olm-shell-cta olm-shell-cta--primary ol-cta-stepped ol-locked" ' +
              'data-locked="true" disabled aria-disabled="true">' +
              '<span class="ol-type-cta">ENTER THE SANCTUM</span>' +
              '<span id="olm-enter-lock-tag" class="olm-cta-lock-tag olm-shell-lock-tag ol-lock-tag ol-type-micro">INSCRIBE INITIALS</span>' +
            '</button>' +
            '<button id="olm-restore-trigger" type="button" class="olm-shell-cta--ghost ol-type-micro" ' +
              'aria-expanded="false" aria-controls="olm-restore-drawer">RESTORE SOUL MARK</button>' +
          '</div>' +
          '<footer id="olm-landing-colophon" class="olm-shell-colophon ol-type-micro">ART: JJ99 · DARKMOONFIRE</footer>' +
        '</main>' +
        '<div id="olm-restore-backdrop" class="olm-shell-drawer__backdrop" hidden>' +
          '<div id="olm-restore-drawer" class="olm-shell-drawer olm-shell-scroll-y ol-scroll-y" hidden role="dialog" aria-modal="true" aria-labelledby="olm-restore-title">' +
            '<div style="display:flex;flex-direction:column;gap:10px;width:100%;">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;">' +
                '<h2 id="olm-restore-title" class="ol-type-title" style="margin:0;">RESTORE SOUL MARK</h2>' +
                '<button id="olm-restore-close" type="button" class="ol-type-micro" aria-label="Close Restore Drawer" ' +
                  'style="min-width:32px;min-height:32px;padding:0;background:#000000;color:#FFFFFF;border:1px solid #444444;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;">✕</button>' +
              '</div>' +
              '<div role="tablist" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;">' +
                '<button type="button" id="olm-tab-reclaim" class="ol-type-micro" role="tab" data-restore-mode="reclaim" aria-selected="true" ' +
                  'style="min-height:32px;padding:4px 8px;background:#FFFFFF;color:#000000;border:1px solid #FFFFFF;cursor:pointer;">RECLAIM TABLE SEAT</button>' +
                '<button type="button" id="olm-tab-mark" class="ol-type-micro" role="tab" data-restore-mode="mark" aria-selected="false" ' +
                  'style="min-height:32px;padding:4px 8px;background:#000000;color:#888888;border:1px solid #444444;cursor:pointer;">BY MARK NO.</button>' +
              '</div>' +
              '<div data-drawer-field="code" style="display:flex;flex-direction:column;align-items:center;gap:4px;">' +
                '<label for="olm-restore-code" class="ol-type-micro" style="color:#888888;">TABLE CODE</label>' +
                '<input id="olm-restore-code" class="olm-code-input olm-shell-plinth-input ol-num-tabular" ' +
                  'type="text" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" />' +
              '</div>' +
              '<div data-drawer-field="pid" style="display:flex;flex-direction:column;align-items:center;gap:4px;" hidden>' +
                '<label for="olm-restore-pid" class="ol-type-micro" style="color:#888888;">MARK NO.</label>' +
                '<input id="olm-restore-pid" class="olm-code-input olm-shell-plinth-input ol-num-tabular" ' +
                  'type="text" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="X-1234" />' +
              '</div>' +
              '<div style="display:flex;flex-direction:column;align-items:center;gap:4px;">' +
                '<label for="olm-restore-initials" class="ol-type-micro" style="color:#888888;">INITIALS</label>' +
                '<input id="olm-restore-initials" class="olm-initials-input olm-shell-plinth-input ol-type-sanctum" ' +
                  'type="text" maxlength="2" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="A·K" />' +
              '</div>' +
              '<div data-drawer-field="portrait" style="display:flex;flex-direction:column;align-items:center;gap:6px;">' +
                '<span class="ol-type-micro" style="color:#888888;">ORIGINAL FACE</span>' +
                '<div id="olm-restore-portrait-grid" class="olm-shell-landing__face-grid" role="radiogroup" aria-label="Original Face"></div>' +
              '</div>' +
              '<p id="olm-restore-error" class="ol-type-micro" style="margin:0;" role="alert" hidden></p>' +
              '<button id="olm-restore-submit" type="button" class="olm-monolith-cta olm-shell-cta olm-shell-cta--primary ol-cta-stepped ol-locked" ' +
                'style="width:100%;" data-locked="true" disabled aria-disabled="true">' +
                '<span id="olm-restore-submit-label" class="ol-type-cta">RECLAIM SEAT</span>' +
                '<span id="olm-restore-lock-tag" class="olm-cta-lock-tag olm-shell-lock-tag ol-lock-tag ol-type-micro">COMPLETE FIELDS</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      container.appendChild(section);

      var bgCanvas = section.querySelector("#olm-landing-bg");
      var eyeCanvas = section.querySelector("#olm-landing-eye");
      var crestCanvas = section.querySelector("#olm-landing-crest");
      var stageDividerCanvas = section.querySelector("#olm-landing-divider");
      var deskDividerCanvas = section.querySelector("#olm-desk-divider");
      var deskEl = section.querySelector(".olm-shell-landing__desk");
      var heroWrap = section.querySelector("#olm-landing-hero");
      var heroCanvas = section.querySelector("#olm-landing-hero-canvas");
      var deskPedimentWrap = section.querySelector("#olm-desk-pediment-wrap");
      var deskPedimentCanvas = section.querySelector("#olm-desk-pediment");
      var initialsField = section.querySelector("#olm-initials-field");
      var initialsInput = section.querySelector("#olm-initials-input");
      var portraitGrid = section.querySelector("#olm-portrait-grid");
      var entryErrorEl = section.querySelector("#olm-entry-error");
      var enterBtn = section.querySelector("#olm-enter-btn");
      var enterLockTag = section.querySelector("#olm-enter-lock-tag");
      var restoreTrigger = section.querySelector("#olm-restore-trigger");
      var colophonEl = section.querySelector("#olm-landing-colophon");

      var restoreBackdrop = section.querySelector("#olm-restore-backdrop");
      var restoreDrawer = section.querySelector("#olm-restore-drawer");
      var restoreCloseBtn = section.querySelector("#olm-restore-close");
      var tabReclaim = section.querySelector("#olm-tab-reclaim");
      var tabMark = section.querySelector("#olm-tab-mark");
      var codeFieldWrap = section.querySelector('[data-drawer-field="code"]');
      var pidFieldWrap = section.querySelector('[data-drawer-field="pid"]');
      var portraitFieldWrap = section.querySelector('[data-drawer-field="portrait"]');
      var restoreCodeInput = section.querySelector("#olm-restore-code");
      var restorePidInput = section.querySelector("#olm-restore-pid");
      var restoreInitialsInput = section.querySelector("#olm-restore-initials");
      var restorePortraitGrid = section.querySelector("#olm-restore-portrait-grid");
      var restoreErrorEl = section.querySelector("#olm-restore-error");
      var restoreSubmitBtn = section.querySelector("#olm-restore-submit");
      var restoreSubmitLabel = section.querySelector("#olm-restore-submit-label");
      var restoreLockTag = section.querySelector("#olm-restore-lock-tag");

      function buildPortraitGrid(gridEl, selectedIdx, portraitPx, cellPx, gapPx, onSelect) {
        gridEl.innerHTML = "";
        gridEl.style.setProperty("--olm-face-cell", cellPx + "px");
        gridEl.style.setProperty("--olm-face-gap", gapPx + "px");
        var cells = [];
        for (var i = 0; i < PORTRAIT_COUNT; i++) {
          (function (idx) {
            var isSel = idx === selectedIdx;
            var btn = createEl(doc, "button", {
              type: "button",
              className: "olm-shell-landing__face-cell" + (isSel ? " is-selected" : ""),
              role: "radio",
              "data-portrait-idx": String(idx),
              "data-selected": isSel ? "true" : "false",
              "aria-checked": isSel ? "true" : "false",
              "aria-label": "Visage " + (idx + 1)
            });
            btn.style.width = cellPx + "px";
            btn.style.height = cellPx + "px";
            var pCanvas = DecoArt.Assets.createPortraitEl(idx, portraitPx);
            if (pCanvas) {
              pCanvas.className = "ol-pixel";
              pCanvas.style.width = portraitPx + "px";
              pCanvas.style.height = portraitPx + "px";
              pCanvas.style.flex = "0 0 auto";
              pCanvas.style.imageRendering = "pixelated";
              btn.appendChild(pCanvas);
            }
            btn.addEventListener("click", function () { onSelect(idx); });
            gridEl.appendChild(btn);
            cells.push(btn);
          })(i);
        }
        return cells;
      }

      function syncPortraitSelection(cells, selectedIdx) {
        for (var i = 0; i < cells.length; i++) {
          var isSel = i === selectedIdx;
          cells[i].setAttribute("aria-checked", isSel ? "true" : "false");
          cells[i].setAttribute("data-selected", isSel ? "true" : "false");
          cells[i].classList.toggle("is-selected", isSel);
        }
      }

      function drawHeroShrine(heroScale) {
        if (!heroScale || heroScale <= 0) return;
        var facePx = PORTRAIT_NATIVE_PX * heroScale;
        var pad = 12;
        var plateH = 26;
        var totalW = facePx + pad * 2;
        var totalH = facePx + pad * 2 + plateH + 6;
        var ctx = prep(heroCanvas, totalW, totalH);

        DecoArt.Primitives.drawZigguratFrame(ctx, 0, 0, totalW, facePx + pad * 2, {
          tier: "card", color: DecoArt.PALETTE.STARK, innerColor: DecoArt.PALETTE.STARK,
          innerRule: true, bg: DecoArt.PALETTE.ABYSS, danger: false, lethal: false
        });
        if (isValidPortraitIdx(st.portraitIdx)) {
          DecoArt.Assets.drawPortrait(ctx, st.portraitIdx, pad, pad, facePx, { claimed: false });
        }

        var monoY = facePx + pad * 2 + 4;
        var hasInit = /^[A-Z]{2}$/.test(st.initials);
        var label = hasInit ? (st.initials[0] + "." + st.initials[1] + ".") : ". .";
        if (hasInit) {
          ctx.fillStyle = DecoArt.PALETTE.STARK;
          ctx.fillRect(pad, monoY, totalW - pad * 2, plateH);
          DecoArt.Menus.drawPixelText(ctx, label, Math.floor(totalW / 2), monoY + 8, DecoArt.PALETTE.ABYSS, 2, 2, true);
        } else {
          DecoArt.Primitives.drawLockedFrame(ctx, pad, monoY, totalW - pad * 2, plateH, { color: DecoArt.PALETTE.ASH_MID });
          DecoArt.Menus.drawPixelText(ctx, label, Math.floor(totalW / 2), monoY + 8, DecoArt.PALETTE.ASH_MID, 2, 2, true);
        }
      }

      function drawBackdrop(metrics) {
        var ctx = prep(bgCanvas, metrics.w, metrics.h);
        drawCathedralBeam(ctx, {
          cx: DecoArt.snapOdd(metrics.beam.cx), apexY: metrics.beam.apexY,
          topHalfW: metrics.beam.topHalfW, botHalfW: metrics.beam.botHalfW, height: metrics.beam.height,
          dotSize: 2, fluteRays: metrics.beam.fluteRays, peak: 0.28, decay: 0.85,
          boundaryRays: true, color: DecoArt.PALETTE.STARK, danger: false, lethal: false
        }, helpers);

        if (metrics.colonnade && Array.isArray(metrics.colonnade.pilasterXs)) {
          for (var i = 0; i < metrics.colonnade.pilasterXs.length; i++) {
            DecoArt.Primitives.drawFlutedPilaster(
              ctx, metrics.colonnade.pilasterXs[i], metrics.colonnade.y, metrics.colonnade.w, metrics.colonnade.h,
              { color: DecoArt.PALETTE.ASH_MID, fluteColor: DecoArt.PALETTE.ASH_DARK, capital: true, plinth: true, bayerRelief: true, bayerDensity: 0.12, danger: false, lethal: false }
            );
          }
        }

        if (metrics.layoutMode === "diptych") {
          var pilW = metrics.w >= 1600 ? 21 : 15;
          DecoArt.Primitives.drawFlutedPilaster(
            ctx, metrics.splitX - Math.floor(pilW / 2), metrics.inset + 20, pilW, metrics.h - (metrics.inset + 20) * 2,
            { color: DecoArt.PALETTE.STARK, fluteColor: DecoArt.PALETTE.ASH_DARK, capital: true, plinth: true, bayerRelief: true, bayerDensity: 0.14, danger: false, lethal: false }
          );
        }

        var plinthH = metrics.w >= 1024 ? 12 : 8;
        DecoArt.Primitives.drawIronworkBand(
          ctx, metrics.inset + 24, metrics.h - metrics.inset - plinthH - 6, metrics.w - (metrics.inset + 24) * 2, plinthH,
          { pattern: "chevron", bayerBacking: 0, color: DecoArt.PALETTE.ASH_DARK, danger: false, lethal: false }
        );

        DecoArt.Primitives.drawZigguratFrame(ctx, metrics.inset, metrics.inset, metrics.w - metrics.inset * 2, metrics.h - metrics.inset * 2, {
          tier: "monumental", color: DecoArt.PALETTE.STARK, innerColor: DecoArt.PALETTE.STARK,
          outerWeight: 1, gutter: 3, innerRule: true, bg: null, danger: false, lethal: false
        });
      }

      function syncEntryControls() {
        if (initialsInput.value !== st.initials) initialsInput.value = st.initials;
        var validInit = /^[A-Z]{2}$/.test(st.initials);
        initialsField.setAttribute("data-valid", validInit ? "true" : "false");
        entryErrorEl.textContent = st.entryError;
        entryErrorEl.hidden = !st.entryError;
        entryErrorEl.style.display = st.entryError ? "block" : "none";
        var lockMsg = st.submitting ? "ENTERING" : (!validInit ? "INSCRIBE INITIALS" : "CHOOSE A FACE");
        syncLockedButton(enterBtn, enterLockTag, isEntryValid(), lockMsg);
        syncPortraitSelection(mainPortraitCells, st.portraitIdx);
        if (assetsReady && currentMetrics && currentMetrics.heroScale > 0) {
          drawHeroShrine(currentMetrics.heroScale);
        }
      }

      function syncRestoreDrawer() {
        restoreBackdrop.hidden = !st.drawerOpen;
        restoreBackdrop.classList.toggle("is-open", st.drawerOpen);
        restoreBackdrop.style.display = st.drawerOpen ? "flex" : "none";
        if (st.drawerOpen) {
          var bayerUri = (DecoArt && DecoArt.Bayer && typeof DecoArt.Bayer.makeBayerTileDataURI === "function")
            ? DecoArt.Bayer.makeBayerTileDataURI(0.0625, { matrix: 4, scale: 1 })
            : "";
          restoreBackdrop.style.backgroundImage = bayerUri ? ('url("' + bayerUri + '")') : "var(--ol-pat-bayer-06)";
          restoreBackdrop.style.backgroundRepeat = "repeat";
          restoreBackdrop.style.imageRendering = "pixelated";
        }
        restoreDrawer.hidden = !st.drawerOpen;
        restoreDrawer.style.display = st.drawerOpen ? "flex" : "none";
        restoreTrigger.setAttribute("aria-expanded", st.drawerOpen ? "true" : "false");

        var isReclaim = st.restoreMode === "reclaim";
        tabReclaim.setAttribute("aria-selected", isReclaim ? "true" : "false");
        tabReclaim.style.background = isReclaim ? PALETTE.STARK : PALETTE.ABYSS;
        tabReclaim.style.color = isReclaim ? PALETTE.ABYSS : PALETTE.ASH_LIGHT;
        tabReclaim.style.borderColor = isReclaim ? PALETTE.STARK : PALETTE.ASH_DARK;
        tabMark.setAttribute("aria-selected", isReclaim ? "false" : "true");
        tabMark.style.background = isReclaim ? PALETTE.ABYSS : PALETTE.STARK;
        tabMark.style.color = isReclaim ? PALETTE.ASH_LIGHT : PALETTE.ABYSS;
        tabMark.style.borderColor = isReclaim ? PALETTE.ASH_DARK : PALETTE.STARK;

        codeFieldWrap.hidden = !isReclaim;
        codeFieldWrap.style.display = isReclaim ? "flex" : "none";
        portraitFieldWrap.hidden = !isReclaim;
        portraitFieldWrap.style.display = isReclaim ? "flex" : "none";
        pidFieldWrap.hidden = isReclaim;
        pidFieldWrap.style.display = isReclaim ? "none" : "flex";

        if (restoreCodeInput.value !== st.restoreCode) restoreCodeInput.value = st.restoreCode;
        if (restorePidInput.value !== st.restorePid) restorePidInput.value = st.restorePid;
        if (restoreInitialsInput.value !== st.restoreInitials) restoreInitialsInput.value = st.restoreInitials;

        restoreSubmitLabel.textContent = isReclaim ? "RECLAIM SEAT" : "RESTORE MARK";
        var lockMsg = st.restoreBusy ? "SEEKING" : (isReclaim ? "CODE + INITIALS" : "MARK + INITIALS");
        syncLockedButton(restoreSubmitBtn, restoreLockTag, isRestoreValid(), lockMsg);
        syncPortraitSelection(restorePortraitCells, st.restorePortraitIdx);

        restoreErrorEl.textContent = st.restoreError;
        restoreErrorEl.hidden = !st.restoreError;
        restoreErrorEl.style.display = st.restoreError ? "block" : "none";
      }

      function relayout(viewportW, viewportH) {
        if (destroyed) return;
        var vp = getViewportSize(container, viewportW, viewportH);
        var prevPx = currentMetrics ? currentMetrics.portraitPx : 0;
        var prevCell = currentMetrics ? currentMetrics.cellPx : 0;
        var prevGap = currentMetrics ? currentMetrics.gridGap : 0;
        var metrics = computeLandingMetrics(vp.w, vp.h);
        currentMetrics = metrics;

        var isCompact = metrics.tier === "compact-mobile";
        section.setAttribute("data-mode", metrics.layoutMode);
        section.setAttribute("data-olm-mode", metrics.mode);
        section.setAttribute("data-olm-tier", metrics.tier);
        section.style.setProperty("--olm-inset", metrics.inset + "px");
        section.style.setProperty("--olm-moat-y", isCompact ? "2px" : (metrics.mode === "desktop" ? "6px" : "4px"));
        section.style.setProperty("--olm-moat-x", isCompact ? "6px" : "8px");
        section.style.padding = isCompact ? "10px 10px 14px" : ((metrics.inset + 8) + "px");
        section.style.gap = isCompact ? "2px" : (metrics.layoutMode === "diptych" ? "0px" : "6px");
        if (deskEl) {
          deskEl.style.gap = isCompact ? "4px" : (metrics.layoutMode === "diptych" ? "12px" : "8px");
        }
        enterBtn.style.minHeight = isCompact ? "38px" : "44px";
        enterBtn.style.padding = isCompact ? "6px 14px" : "8px 18px";
        restoreTrigger.style.minHeight = isCompact ? "24px" : "30px";
        restoreTrigger.style.padding = isCompact ? "2px 8px" : "4px 10px";
        colophonEl.style.marginBottom = metrics.tier === "tablet" ? "12px" : "0px";

        drawBackdrop(metrics);
        drawEye(eyeCanvas, { state: "idle", preset: metrics.eyePreset, pixelScale: metrics.eyeScale, showSunburst: true, beam: false }, helpers);
        drawTitleCrest(crestCanvas, { scale: metrics.crestScale, viewportWidth: metrics.w, variant: "landing", showSunburst: true }, helpers);
        drawObeliskDivider(stageDividerCanvas, metrics.dividerW, metrics.dividerWeight === "monumental" ? 13 : 11, metrics.dividerWeight, helpers);

        deskDividerCanvas.hidden = !metrics.showDeskDivider;
        deskDividerCanvas.style.display = metrics.showDeskDivider ? "block" : "none";
        if (metrics.showDeskDivider) {
          drawObeliskDivider(deskDividerCanvas, Math.min(metrics.dividerW, metrics.cellPx * 4 + metrics.gridGap * 3), 11, "standard", helpers);
        }

        deskPedimentWrap.hidden = !metrics.showDeskPediment;
        deskPedimentWrap.style.display = metrics.showDeskPediment ? "flex" : "none";
        if (metrics.showDeskPediment) {
          var pCtx = prep(deskPedimentCanvas, 240, 22);
          DecoArt.Primitives.drawZigguratPediment(pCtx, 120, 2, 220, {
            tiers: 3, apex: "diamond", color: DecoArt.PALETTE.STARK, bayerRelief: false, danger: false, lethal: false
          });
        }

        heroWrap.hidden = metrics.heroScale <= 0;
        heroWrap.style.display = metrics.heroScale > 0 ? "flex" : "none";

        if (assetsReady && (
          mainPortraitCells.length !== PORTRAIT_COUNT ||
          prevPx !== metrics.portraitPx ||
          prevCell !== metrics.cellPx ||
          prevGap !== metrics.gridGap
        )) {
          mainPortraitCells = buildPortraitGrid(portraitGrid, st.portraitIdx, metrics.portraitPx, metrics.cellPx, metrics.gridGap, function (idx) {
            st.portraitIdx = idx;
            st.avatar_loop = null;
            st.entryError = "";
            if (camTriggerBtn) camTriggerBtn.textContent = "CAMERA 1-BIT";
            syncEntryControls();
            if (typeof cb.onChange === "function") cb.onChange({ initials: st.initials, portraitIdx: st.portraitIdx, avatar_loop: null });
          });
        }

        if (assetsReady && restorePortraitCells.length !== PORTRAIT_COUNT) {
          restorePortraitCells = buildPortraitGrid(restorePortraitGrid, st.restorePortraitIdx, 36, 44, 6, function (idx) {
            st.restorePortraitIdx = idx;
            st.restoreError = "";
            syncRestoreDrawer();
          });
        }

        syncEntryControls();
        syncRestoreDrawer();
      }

      function handleEnterSubmit() {
        if (!isEntryValid()) return;
        var fn = cb.onEnterSanctum || cb.onEnter || cb.onSubmit;
        if (typeof fn !== "function") return;
        st.submitting = true;
        st.entryError = "";
        syncEntryControls();
        var res = fn({
          fi: st.initials[0], li: st.initials[1],
          initials: st.initials[0] + "." + st.initials[1] + ".",
          portrait: st.portraitIdx, portraitIdx: st.portraitIdx,
          avatar_loop: st.avatar_loop || null
        });
        if (res && typeof res.then === "function") {
          res.then(
            function () { if (!destroyed) { st.submitting = false; syncEntryControls(); } },
            function (err) {
              if (!destroyed) {
                st.submitting = false;
                st.entryError = (err && err.message) ? String(err.message).toUpperCase() : "ENTRY FAILED";
                syncEntryControls();
              }
            }
          );
        } else {
          st.submitting = false;
          syncEntryControls();
        }
      }

      function handleRestoreSubmit() {
        if (!isRestoreValid()) return;
        st.restoreBusy = true;
        st.restoreError = "";
        syncRestoreDrawer();
        var res;
        if (st.restoreMode === "reclaim") {
          var fn = cb.onReclaimSeat || cb.onRestoreSeat || cb.onReclaim;
          if (typeof fn !== "function") { st.restoreBusy = false; syncRestoreDrawer(); return; }
          res = fn({
            code: st.restoreCode,
            fi: st.restoreInitials[0], li: st.restoreInitials[1],
            initials: st.restoreInitials[0] + "." + st.restoreInitials[1] + ".",
            portrait: st.restorePortraitIdx, portraitIdx: st.restorePortraitIdx
          });
        } else {
          var fnM = cb.onRestoreMark || cb.onFindMark;
          if (typeof fnM !== "function") { st.restoreBusy = false; syncRestoreDrawer(); return; }
          res = fnM({
            pid: st.restorePid,
            fi: st.restoreInitials[0], li: st.restoreInitials[1],
            initials: st.restoreInitials[0] + "." + st.restoreInitials[1] + "."
          });
        }
        if (res && typeof res.then === "function") {
          res.then(
            function () { if (!destroyed) { st.restoreBusy = false; syncRestoreDrawer(); } },
            function (err) {
              if (!destroyed) {
                st.restoreBusy = false;
                st.restoreError = (err && err.message) ? String(err.message).toUpperCase() : "RECLAIM FAILED";
                syncRestoreDrawer();
              }
            }
          );
        } else {
          st.restoreBusy = false;
          syncRestoreDrawer();
        }
      }

      function handleKeyDown(e) {
        if (e.key === "Escape" && st.drawerOpen) {
          e.preventDefault();
          st.drawerOpen = false;
          syncRestoreDrawer();
          restoreTrigger.focus();
        }
      }

      initialsInput.addEventListener("input", function () {
        st.initials = sanitizeInitials(initialsInput.value);
        st.entryError = "";
        syncEntryControls();
        if (typeof cb.onChange === "function") cb.onChange({ initials: st.initials, portraitIdx: st.portraitIdx });
      });
      initialsInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); handleEnterSubmit(); }
      });
      var camTriggerBtn = section.querySelector("#olm-camera-trigger");
      function closeCamModal() {
        try {
          if (camWidget && typeof camWidget.destroy === "function") camWidget.destroy();
        } finally {
          camWidget = null;
          if (camModalBackdrop && camModalBackdrop.parentNode) {
            camModalBackdrop.parentNode.removeChild(camModalBackdrop);
          }
          camModalBackdrop = null;
        }
      }
      if (camTriggerBtn) {
        if (st.avatar_loop) camTriggerBtn.textContent = "CAMERA LOOP ✓";
        camTriggerBtn.addEventListener("click", function () {
          var camMod = (typeof window !== "undefined" && window.OLMCameraAvatar) || null;
          if (!camMod || typeof camMod.mountCaptureWidget !== "function") {
            st.entryError = "CAMERA UNAVAILABLE — PICK A FACE";
            syncEntryControls();
            return;
          }
          closeCamModal();
          camModalBackdrop = doc.createElement("div");
          camModalBackdrop.className = "olm-cam-backdrop";
          var modalSlot = doc.createElement("div");
          camModalBackdrop.appendChild(modalSlot);
          section.appendChild(camModalBackdrop);
          camWidget = camMod.mountCaptureWidget(modalSlot, {
            mode: "modal",
            allowArterial: false,
            onUseLoop: function (lp) {
              st.avatar_loop = lp || null;
              if (camTriggerBtn) camTriggerBtn.textContent = st.avatar_loop ? "CAMERA LOOP ✓" : "CAMERA 1-BIT";
              closeCamModal();
              syncEntryControls();
            },
            onFallback: function () { closeCamModal(); },
            onCancel: function () { closeCamModal(); }
          });
        });
      }

      enterBtn.addEventListener("click", handleEnterSubmit);
      restoreTrigger.addEventListener("click", function () {
        st.drawerOpen = true;
        if (!st.restoreInitials && st.initials) st.restoreInitials = st.initials;
        st.restorePortraitIdx = st.portraitIdx;
        st.restoreError = "";
        syncRestoreDrawer();
        (st.restoreMode === "reclaim" ? restoreCodeInput : restorePidInput).focus();
      });
      restoreCloseBtn.addEventListener("click", function () {
        st.drawerOpen = false; syncRestoreDrawer(); restoreTrigger.focus();
      });
      restoreBackdrop.addEventListener("click", function (e) {
        if (e.target === restoreBackdrop) { st.drawerOpen = false; syncRestoreDrawer(); restoreTrigger.focus(); }
      });
      tabReclaim.addEventListener("click", function () {
        st.restoreMode = "reclaim"; st.restoreError = ""; syncRestoreDrawer(); restoreCodeInput.focus();
      });
      tabMark.addEventListener("click", function () {
        st.restoreMode = "mark"; st.restoreError = ""; syncRestoreDrawer(); restorePidInput.focus();
      });
      restoreCodeInput.addEventListener("input", function () {
        st.restoreCode = sanitizeCode(restoreCodeInput.value, 12); st.restoreError = ""; syncRestoreDrawer();
      });
      restorePidInput.addEventListener("input", function () {
        st.restorePid = sanitizePid(restorePidInput.value); st.restoreError = ""; syncRestoreDrawer();
      });
      restoreInitialsInput.addEventListener("input", function () {
        st.restoreInitials = sanitizeInitials(restoreInitialsInput.value); st.restoreError = ""; syncRestoreDrawer();
      });
      restoreSubmitBtn.addEventListener("click", handleRestoreSubmit);
      restoreDrawer.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && isRestoreValid()) { e.preventDefault(); handleRestoreSubmit(); }
      });
      doc.addEventListener("keydown", handleKeyDown);

      relayout(init.viewportWidth, init.viewportHeight);
      if (typeof DecoArt.ready === "function") {
        DecoArt.ready().then(function () {
          if (destroyed) return;
          assetsReady = true;
          relayout(currentMetrics ? currentMetrics.w : undefined, currentMetrics ? currentMetrics.h : undefined);
        });
      }

      return {
        el: section,
        root: section,
        update: function (patch) {
          if (destroyed || !patch) return;
          if (patch.initials !== undefined) st.initials = sanitizeInitials(patch.initials);
          if (patch.portraitIdx !== undefined && isValidPortraitIdx(patch.portraitIdx)) st.portraitIdx = patch.portraitIdx;
          if (patch.submitting !== undefined) st.submitting = Boolean(patch.submitting);
          if (patch.entryError !== undefined) st.entryError = String(patch.entryError || "");
          if (patch.drawerOpen !== undefined) st.drawerOpen = Boolean(patch.drawerOpen);
          if (patch.incognito !== undefined) st.drawerOpen = Boolean(patch.incognito);
          if (patch.restoreMode === "reclaim" || patch.restoreMode === "mark") st.restoreMode = patch.restoreMode;
          if (patch.restoreCode !== undefined) st.restoreCode = sanitizeCode(patch.restoreCode, 12);
          if (patch.restorePid !== undefined) st.restorePid = sanitizePid(patch.restorePid);
          if (patch.restoreInitials !== undefined) st.restoreInitials = sanitizeInitials(patch.restoreInitials);
          if (patch.restorePortraitIdx !== undefined && isValidPortraitIdx(patch.restorePortraitIdx)) st.restorePortraitIdx = patch.restorePortraitIdx;
          if (patch.restoreError !== undefined) st.restoreError = String(patch.restoreError || "");
          if (patch.restoreBusy !== undefined) st.restoreBusy = Boolean(patch.restoreBusy);
          syncEntryControls();
          syncRestoreDrawer();
        },
        setRestoreError: function (msg) {
          if (destroyed) return;
          st.restoreBusy = false;
          st.restoreError = String(msg || "").toUpperCase();
          st.drawerOpen = true;
          syncRestoreDrawer();
        },
        openRestoreDrawer: function (mode) {
          if (destroyed) return;
          if (mode === "reclaim" || mode === "mark") st.restoreMode = mode;
          st.drawerOpen = true;
          st.restoreError = "";
          syncRestoreDrawer();
        },
        closeRestoreDrawer: function () {
          if (destroyed) return;
          st.drawerOpen = false;
          syncRestoreDrawer();
        },
        relayout: relayout,
        getState: function () { return Object.assign({}, st); },
        destroy: function () {
          if (destroyed) return;
          destroyed = true;
          closeCamModal();
          doc.removeEventListener("keydown", handleKeyDown);
          if (section.parentNode === container) container.removeChild(section);
        }
      };
    }

    /* ========================================================================
     * 3. SCREEN 2 — DASHBOARD / SANCTUM HALL (renderDashboard)
     * ======================================================================== */

    var DASH_BUDGETS = {
      "compact-mobile":  { inset: 8,  dashMode: "single-column", portraitScale: 1, maxHallW: 343, divH: 13 },
      "standard-mobile": { inset: 12, dashMode: "single-column", portraitScale: 2, maxHallW: 342, divH: 13 },
      "large-mobile":    { inset: 12, dashMode: "single-column", portraitScale: 2, maxHallW: 374, divH: 13 },
      "tablet":          { inset: 16, dashMode: "single-column", portraitScale: 2, maxHallW: 560, divH: 15 },
      "desktop-std":     { inset: 16, dashMode: "two-wing-hall", portraitScale: 2, maxHallW: 960, divH: 15 },
      "desktop-wide":    { inset: 24, dashMode: "two-wing-hall", portraitScale: 2, maxHallW: 1120, divH: 15 }
    };

    function renderDashboard(container, initialState, callbacks, helpers) {
      if (!container) {
        throw new TypeError("[OLMShellViews] renderDashboard: container element is required");
      }
      var doc = container.ownerDocument || document;
      var cb = callbacks || {};
      var init = initialState || {};
      var state = {
        profile: {
          initials: (init.profile && init.profile.initials) || "A.K.",
          portrait: (init.profile && Number.isInteger(init.profile.portrait)) ? init.profile.portrait : 0,
          pid: (init.profile && init.profile.pid) || ""
        },
        joinCode: sanitizeCode(init.joinCode, 12),
        activeTables: Array.isArray(init.activeTables) ? init.activeTables.slice() : [],
        pendingAction: init.pendingAction || null,
        errorMessage: init.errorMessage || "",
        allowThreeCharCode: init.allowThreeCharCode !== undefined ? Boolean(init.allowThreeCharCode) : true
      };

      var destroyed = false;
      var pidCopyTimer = null;
      var vp = getViewportSize(container, init.viewportWidth, init.viewportHeight);

      container.innerHTML = "";
      // Full-bleed viewport host so bgCanvas proscenium renders all 4 walls without clipping!
      var section = createEl(doc, "section", {
        id: "dashboard",
        className: "olm-shell-screen olm-shell-dashboard is-active",
        "data-olm-screen": "dashboard",
        "data-screen": "dashboard",
        "aria-label": "Sanctum Hall Dashboard"
      });
      section.style.maxWidth = "none";
      section.style.width = "100%";
      section.style.height = "100%";
      section.style.margin = "0";
      section.style.boxSizing = "border-box";

      var bgCanvas = createEl(doc, "canvas", {
        className: "ol-pixel",
        "data-olm-canvas": "dash-frame",
        "aria-hidden": "true"
      });
      bgCanvas.style.position = "absolute";
      bgCanvas.style.inset = "0";
      bgCanvas.style.zIndex = "1";
      bgCanvas.style.pointerEvents = "none";
      section.appendChild(bgCanvas);

      // Centered inner hall strictly inside the full-bleed proscenium (zero pilaster collision!)
      var hallInner = createEl(doc, "div", {});
      hallInner.style.position = "relative";
      hallInner.style.zIndex = "2";
      hallInner.style.display = "flex";
      hallInner.style.flexDirection = "column";
      hallInner.style.width = "100%";
      hallInner.style.height = "100%";
      hallInner.style.margin = "0 auto";
      hallInner.style.gap = "10px";
      hallInner.style.minHeight = "0";
      hallInner.style.boxSizing = "border-box";

      var header = createEl(doc, "header", {
        className: "olm-shell-dashboard__header",
        "data-olm-el": "dash-header"
      });
      header.style.width = "100%";
      header.style.boxSizing = "border-box";

      var titleBlock = createEl(doc, "div", {});
      titleBlock.style.minWidth = "0";
      titleBlock.appendChild(createEl(doc, "div", { className: "ol-type-micro" }, "ONE LAST MERCY"));
      var titleH1 = createEl(doc, "h1", { className: "ol-type-sanctum" }, "SANCTUM HALL");
      titleH1.style.margin = "0";
      titleH1.style.whiteSpace = "nowrap";
      titleBlock.appendChild(titleH1);
      header.appendChild(titleBlock);

      var playerSeal = createEl(doc, "div", {
        className: "olm-shell-dashboard__identity",
        "data-olm-el": "player-seal"
      });
      playerSeal.style.minWidth = "0";
      var sealPortraitWrap = createEl(doc, "div", { id: "dface", "data-olm-el": "seal-portrait" });
      sealPortraitWrap.style.border = "2px solid #FFFFFF";
      sealPortraitWrap.style.padding = "3px";
      sealPortraitWrap.style.backgroundColor = PALETTE.ABYSS;
      sealPortraitWrap.style.flex = "0 0 auto";

      var sealMeta = createEl(doc, "div", {});
      sealMeta.style.display = "flex";
      sealMeta.style.flexDirection = "column";
      sealMeta.style.alignItems = "flex-start";
      sealMeta.style.gap = "2px";
      sealMeta.style.minWidth = "0";

      var sealMono = createEl(doc, "div", { id: "dmono", className: "ol-type-title" });
      var sealPidBtn = createEl(doc, "button", {
        id: "dpid", type: "button",
        className: "olm-shell-cta--ghost ol-type-micro ol-num-tabular",
        "data-olm-action": "copy-pid", "data-copied": "false"
      });
      sealPidBtn.style.minHeight = "20px";
      sealPidBtn.style.padding = "0";
      sealPidBtn.style.whiteSpace = "nowrap";

      var sealActions = createEl(doc, "div", {});
      sealActions.style.display = "inline-flex";
      sealActions.style.alignItems = "center";
      sealActions.style.gap = "6px";
      sealActions.style.whiteSpace = "nowrap";

      var editBtn = createEl(doc, "button", { id: "editbtn", type: "button", className: "olm-shell-cta--ghost ol-type-micro", "data-olm-action": "edit-profile" }, "EDIT");
      editBtn.style.minHeight = "20px";
      editBtn.style.padding = "0";
      var sep = createEl(doc, "span", { "aria-hidden": "true" }, "·");
      sep.style.color = PALETTE.ASH_DARK;
      var switchBtn = createEl(doc, "button", { id: "marktoggle", type: "button", className: "olm-shell-cta--ghost ol-type-micro", "data-olm-action": "return-entry" }, "SWITCH");
      switchBtn.style.minHeight = "20px";
      switchBtn.style.padding = "0";
      sealActions.appendChild(editBtn);
      sealActions.appendChild(sep);
      sealActions.appendChild(switchBtn);
      sealMeta.appendChild(sealMono);
      sealMeta.appendChild(sealPidBtn);
      sealMeta.appendChild(sealActions);
      playerSeal.appendChild(sealPortraitWrap);
      playerSeal.appendChild(sealMeta);
      header.appendChild(playerSeal);

      var codexTopBtn = createEl(doc, "button", {
        type: "button", className: "olm-shell-topbar__help ol-type-title",
        "data-olm-action": "open-codex", "aria-label": "Angel's Codex"
      }, "?");
      codexTopBtn.style.flex = "0 0 auto";
      header.appendChild(codexTopBtn);
      hallInner.appendChild(header);

      var divTopCanvas = createEl(doc, "canvas", { className: "ol-pixel", "aria-hidden": "true" });
      divTopCanvas.style.alignSelf = "center";
      hallInner.appendChild(divTopCanvas);

      var body = createEl(doc, "div", { className: "olm-shell-dashboard__wings" });
      body.style.width = "100%";

      // Left Wing
      var primaryWing = createEl(doc, "div", { className: "olm-shell-dashboard__wing-left" });
      primaryWing.style.alignItems = "center";
      var leftPediment = createEl(doc, "canvas", { className: "ol-pixel", "aria-hidden": "true" });
      primaryWing.appendChild(leftPediment);

      var createBlock = createEl(doc, "div", {});
      createBlock.style.width = "100%";
      createBlock.style.display = "flex";
      createBlock.style.flexDirection = "column";
      createBlock.style.alignItems = "center";
      createBlock.style.gap = "6px";

      var createBtn = createEl(doc, "button", {
        id: "newcarbtn", type: "button",
        className: "olm-monolith-cta olm-shell-cta olm-shell-cta--primary ol-cta-stepped ol-cta-stepped--inverted",
        "data-olm-action": "create-table"
      });
      createBtn.style.width = "100%";
      createBtn.appendChild(createEl(doc, "span", { className: "ol-type-cta" }, "OPEN NEW SANCTUM"));
      var createLockTag = createEl(doc, "span", { className: "ol-lock-tag olm-shell-lock-tag", hidden: true }, "CONNECTING");
      createLockTag.style.display = "none";
      createBtn.appendChild(createLockTag);
      createBlock.appendChild(createBtn);
      var createSub = createEl(doc, "div", { className: "ol-type-micro" }, "HOST A NEW TABLE · 5 TO 12 SOULS");
      createSub.style.color = PALETTE.ASH_LIGHT;
      createSub.style.textAlign = "center";
      createBlock.appendChild(createSub);
      primaryWing.appendChild(createBlock);

      var activeBlock = createEl(doc, "div", { "data-olm-el": "active-tables" });
      activeBlock.style.width = "100%";
      activeBlock.style.display = "flex";
      activeBlock.style.flexDirection = "column";
      activeBlock.style.gap = "4px";
      var sectionHead = createEl(doc, "div", {});
      sectionHead.style.display = "flex";
      sectionHead.style.justifyContent = "space-between";
      sectionHead.style.alignItems = "center";
      sectionHead.style.width = "100%";
      sectionHead.style.borderBottom = "1px solid #444444";
      sectionHead.style.paddingBottom = "4px";
      var activeLbl = createEl(doc, "span", { className: "ol-type-micro" }, "ACTIVE SANCTUMS");
      activeLbl.style.color = PALETTE.ASH_LIGHT;
      var activeCount = createEl(doc, "span", { className: "ol-type-micro ol-num-tabular", "data-olm-el": "active-count" }, "0");
      activeCount.style.color = PALETTE.STARK;
      sectionHead.appendChild(activeLbl);
      sectionHead.appendChild(activeCount);
      var activeList = createEl(doc, "div", {
        id: "journeys",
        className: "olm-shell-dashboard__ledger-list olm-shell-scroll-y ol-scroll-y",
        "data-olm-el": "active-list"
      });
      activeBlock.appendChild(sectionHead);
      activeBlock.appendChild(activeList);
      primaryWing.appendChild(activeBlock);

      // Center Pilaster
      var pilasterDiv = createEl(doc, "div", { className: "olm-shell-pilaster olm-shell-dashboard__divider-v", "aria-hidden": "true" });

      // Right Wing: JOIN BY CODE
      var joinWing = createEl(doc, "div", { className: "olm-shell-dashboard__wing-right" });
      joinWing.style.alignItems = "center";
      var rightPediment = createEl(doc, "canvas", { className: "ol-pixel", "aria-hidden": "true" });
      joinWing.appendChild(rightPediment);

      var joinPlinth = createEl(doc, "div", { className: "olm-shell-dashboard__join-plinth", "data-olm-el": "code-plinth" });
      var joinLabel = createEl(doc, "label", { for: "code", className: "ol-type-micro" }, "JOIN BY CODE");
      joinLabel.style.color = PALETTE.ASH_LIGHT;
      joinPlinth.appendChild(joinLabel);

      var codeTrack = createEl(doc, "div", { "data-olm-el": "code-track" });
      codeTrack.style.width = "100%";
      codeTrack.style.maxWidth = "260px";
      codeTrack.style.display = "flex";
      codeTrack.style.flexDirection = "column";
      codeTrack.style.alignItems = "center";
      var codeInput = createEl(doc, "input", {
        id: "code", type: "text", inputmode: "text", autocomplete: "off",
        autocapitalize: "characters", spellcheck: "false", maxlength: "12",
        placeholder: "ABCD", "aria-label": "Table code",
        className: "olm-code-input olm-shell-plinth-input ol-num-tabular",
        "data-olm-input": "join-code"
      });
      var codeStuds = createEl(doc, "div", { "aria-hidden": "true" });
      codeStuds.style.display = "flex";
      codeStuds.style.justifyContent = "center";
      codeStuds.style.alignItems = "center";
      codeStuds.style.gap = "24px";
      codeStuds.style.marginTop = "6px";
      for (var sIdx = 0; sIdx < 3; sIdx++) {
        codeStuds.appendChild(createDiamondStudSvg(doc, PALETTE.ASH_DARK));
      }
      codeTrack.appendChild(codeInput);
      codeTrack.appendChild(codeStuds);

      var joinBtn = createEl(doc, "button", {
        id: "enterbtn", type: "button",
        className: "olm-monolith-cta olm-shell-cta olm-shell-cta--secondary ol-cta-stepped ol-locked",
        "data-locked": "true", "aria-disabled": "true", "data-olm-action": "join-table", disabled: true
      });
      joinBtn.style.width = "100%";
      joinBtn.style.maxWidth = "260px";
      var joinBtnLbl = createEl(doc, "span", { className: "ol-type-cta" }, "JOIN");
      var joinLockTag = createEl(doc, "span", { className: "ol-lock-tag olm-shell-lock-tag", "data-olm-el": "join-lock-tag" }, "4 CHARS");
      joinBtn.appendChild(joinBtnLbl);
      joinBtn.appendChild(joinLockTag);

      var joinError = createEl(doc, "div", {
        className: "ol-type-micro", "data-olm-el": "join-error",
        role: "status", "aria-live": "polite"
      });

      joinPlinth.appendChild(codeTrack);
      joinPlinth.appendChild(joinBtn);
      joinPlinth.appendChild(joinError);
      joinWing.appendChild(joinPlinth);

      body.appendChild(primaryWing);
      body.appendChild(pilasterDiv);
      body.appendChild(joinWing);
      hallInner.appendChild(body);

      var footer = createEl(doc, "footer", {});
      footer.style.display = "flex";
      footer.style.justifyContent = "center";
      footer.appendChild(createEl(doc, "span", { className: "olm-shell-colophon ol-type-micro" }, "ART: JJ99 · DARKMOONFIRE"));
      hallInner.appendChild(footer);

      section.appendChild(hallInner);
      container.appendChild(section);

      function syncJoinPlinth() {
        var code = state.joinCode;
        if (codeInput.value !== code) codeInput.value = code;
        var minLen = state.allowThreeCharCode ? 3 : 4;
        var isValid = code.length >= minLen && state.pendingAction !== "join";
        syncLockedButton(joinBtn, joinLockTag, isValid, state.pendingAction === "join" ? "ENTERING" : (minLen + " CHARS"));
        joinBtnLbl.textContent = isValid ? "JOIN SANCTUM" : "JOIN";
        joinError.textContent = state.errorMessage || "";
        joinError.hidden = !state.errorMessage;
      }

      function syncProfileSeal() {
        var budget = DASH_BUDGETS[vp.tier] || DASH_BUDGETS["standard-mobile"];
        sealPortraitWrap.innerHTML = "";
        sealPortraitWrap.appendChild(renderPortraitCanvas(state.profile.portrait, budget.portraitScale, { doc: doc, veiled: false, avatar_loop: state.profile.avatar_loop || null, animate: true }, helpers));
        sealMono.textContent = state.profile.initials || "A.K.";
        if (state.profile.pid) {
          sealPidBtn.hidden = false;
          sealPidBtn.style.display = "inline-flex";
          var isCopied = sealPidBtn.getAttribute("data-copied") === "true";
          sealPidBtn.textContent = isCopied ? "COPIED" : ("MARK · " + state.profile.pid);
        } else {
          sealPidBtn.hidden = true;
          sealPidBtn.style.display = "none";
        }
      }

      function syncCreateButton() {
        var busy = state.pendingAction === "create";
        syncLockedButton(createBtn, createLockTag, !busy, "CONNECTING");
        createBtn.classList.toggle("ol-cta-stepped--inverted", !busy);
      }

      function syncActiveTables() {
        var list = state.activeTables || [];
        activeCount.textContent = String(list.length);
        activeList.innerHTML = "";
        if (list.length === 0) {
          activeList.appendChild(createEl(doc, "div", { className: "olm-active-empty ol-type-micro" }, "NO ACTIVE SANCTUMS"));
          return;
        }
        for (var i = 0; i < list.length; i++) {
          var item = list[i];
          var isLocked = Boolean(item.locked || item.sealed);
          var row = createEl(doc, "div", {
            className: "olm-active-row" + (isLocked ? " ol-locked olm-shell-locked" : ""),
            "data-olm-row": "active-table",
            "data-locked": isLocked ? "true" : "false"
          });
          var codeStr = sanitizeCode(item.code, 12);
          row.appendChild(createEl(doc, "span", { className: "ol-num-tabular" }, codeStr));

          var seated = item.seatsSeated != null ? item.seatsSeated : item.seated;
          var total = item.seatsTotal != null ? item.seatsTotal : item.total;
          var phaseTxt = item.phase === "live"
            ? ("LIVE" + (item.round ? " · R" + toRomanNumeral(item.round) : ""))
            : (isLocked ? "SEALED" : "LOBBY");
          var countTxt = (seated != null && total != null) ? (" · " + seated + "/" + total) : "";
          var statusEl = createEl(doc, "span", { className: "ol-type-micro ol-num-tabular" }, phaseTxt + countTxt);
          statusEl.style.color = isLocked ? PALETTE.ASH_MID : PALETTE.ASH_LIGHT;
          row.appendChild(statusEl);

          var leader = createEl(doc, "span", { "aria-hidden": "true" });
          leader.style.borderBottom = "1px dotted #444444";
          leader.style.height = "1px";
          leader.style.minWidth = "12px";
          row.appendChild(leader);

          if (isLocked) {
            var sealedTag = createEl(doc, "span", { className: "ol-lock-tag olm-shell-lock-tag" }, "SEALED");
            row.appendChild(sealedTag);
          } else {
            var rejoinBtn = createEl(doc, "button", {
              type: "button", className: "ol-type-micro",
              "data-code": codeStr, "data-olm-action": "rejoin-table"
            }, "REJOIN");
            rejoinBtn.style.backgroundColor = PALETTE.ABYSS;
            rejoinBtn.style.color = PALETTE.STARK;
            rejoinBtn.style.border = "1px solid #FFFFFF";
            rejoinBtn.style.padding = "4px 10px";
            rejoinBtn.style.cursor = "pointer";
            rejoinBtn.style.whiteSpace = "nowrap";
            row.appendChild(rejoinBtn);
          }
          activeList.appendChild(row);
        }
      }

      function renderAll() {
        if (destroyed) return;
        var budget = DASH_BUDGETS[vp.tier] || DASH_BUDGETS["standard-mobile"];
        var isMobile = vp.mode === "mobile";
        section.setAttribute("data-olm-tier", vp.tier);
        section.setAttribute("data-olm-mode", vp.mode);
        section.setAttribute("data-dash-layout", budget.dashMode);
        section.style.padding = (budget.inset + (isMobile ? 10 : 16)) + "px";
        hallInner.style.maxWidth = budget.maxHallW + "px";

        // Prevent mobile header horizontal overflow (? button clipped on 375/390/430)
        if (isMobile) {
          header.style.gridTemplateColumns = "minmax(0, 1fr) auto";
          header.style.gap = "8px";
          titleH1.style.fontSize = vp.tier === "compact-mobile" ? "20px" : "24px";
          playerSeal.style.gridColumn = "1 / -1";
          playerSeal.style.order = "3";
        } else {
          header.style.gridTemplateColumns = "minmax(0, 1fr) auto auto";
          header.style.gap = "16px";
          titleH1.style.fontSize = "";
          playerSeal.style.gridColumn = "";
          playerSeal.style.order = "";
        }

        // Full-bleed proscenium + flanking pilasters outside hallInner + subtle desktop beam (fixes D-03 vacuous 1920x1080)
        var beamOpts = vp.w >= 1280 ? {
          cx: Math.floor(vp.w / 2),
          apexY: budget.inset + 16,
          topHalfW: 54,
          botHalfW: Math.floor(vp.w * 0.30),
          height: vp.h - budget.inset * 2 - 36,
          dotSize: 2,
          fluteRays: 5,
          peak: 0.16,
          decay: 0.86,
          boundaryRays: true,
          color: PALETTE.STARK,
          danger: false,
          lethal: false
        } : null;

        drawProscenium(bgCanvas, vp.w, vp.h, budget.inset, {
          flankingPilasters: budget.dashMode === "two-wing-hall",
          maxHallW: budget.maxHallW,
          floorPlinth: true,
          beam: beamOpts
        }, helpers);

        var contentW = Math.min(budget.maxHallW, Math.max(200, vp.w - budget.inset * 2 - 28));
        drawObeliskDivider(divTopCanvas, contentW, budget.divH, "standard", helpers);

        var DecoArt = getDecoArt(helpers);
        var showPed = budget.dashMode === "two-wing-hall" && DecoArt && DecoArt.Primitives;
        leftPediment.hidden = !showPed;
        leftPediment.style.display = showPed ? "block" : "none";
        rightPediment.hidden = !showPed;
        rightPediment.style.display = showPed ? "block" : "none";
        if (showPed) {
          var wingW = Math.max(120, Math.floor((contentW - 56) / 2));
          var lCtx = preparePixelCanvas(leftPediment, wingW, 15);
          DecoArt.Primitives.drawZigguratPediment(lCtx, Math.floor(wingW / 2), 2, Math.min(wingW - 8, 120), {
            tiers: 2, apex: "diamond", color: DecoArt.PALETTE.ASH_MID, bayerRelief: false, danger: false, lethal: false
          });
          var rCtx = preparePixelCanvas(rightPediment, wingW, 15);
          DecoArt.Primitives.drawZigguratPediment(rCtx, Math.floor(wingW / 2), 2, Math.min(wingW - 8, 120), {
            tiers: 2, apex: "diamond", color: DecoArt.PALETTE.ASH_MID, bayerRelief: false, danger: false, lethal: false
          });
        }

        syncProfileSeal();
        syncCreateButton();
        syncJoinPlinth();
        syncActiveTables();
      }

      codeInput.addEventListener("input", function () {
        state.joinCode = sanitizeCode(codeInput.value, 12);
        state.errorMessage = "";
        syncJoinPlinth();
        if (typeof cb.onJoinCodeChange === "function") cb.onJoinCodeChange(state.joinCode);
      });
      codeInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          var minLen = state.allowThreeCharCode ? 3 : 4;
          if (state.joinCode.length >= minLen && state.pendingAction !== "join") {
            e.preventDefault();
            if (typeof cb.onJoinTable === "function") cb.onJoinTable(state.joinCode);
          }
        }
      });
      createBtn.addEventListener("click", function () {
        if (state.pendingAction !== "create" && typeof cb.onCreateTable === "function") cb.onCreateTable();
      });
      joinBtn.addEventListener("click", function () {
        var minLen = state.allowThreeCharCode ? 3 : 4;
        if (state.joinCode.length >= minLen && state.pendingAction !== "join" && typeof cb.onJoinTable === "function") {
          cb.onJoinTable(state.joinCode);
        }
      });
      activeList.addEventListener("click", function (e) {
        var btn = e.target && e.target.closest ? e.target.closest("[data-olm-action='rejoin-table']") : null;
        if (btn && typeof cb.onRejoinTable === "function") cb.onRejoinTable(btn.getAttribute("data-code"));
      });
      editBtn.addEventListener("click", function () { if (typeof cb.onEditProfile === "function") cb.onEditProfile(); });
      switchBtn.addEventListener("click", function () { if (typeof cb.onReturnToEntry === "function") cb.onReturnToEntry(); });
      codexTopBtn.addEventListener("click", function () { if (typeof cb.onOpenCodex === "function") cb.onOpenCodex(); });
      sealPidBtn.addEventListener("click", function () {
        if (!state.profile.pid) return;
        // Synchronous COPIED feedback (GAP-03)
        sealPidBtn.setAttribute("data-copied", "true");
        sealPidBtn.textContent = "COPIED";
        copyTextToClipboard(state.profile.pid);
        if (pidCopyTimer) clearTimeout(pidCopyTimer);
        pidCopyTimer = setTimeout(function () {
          if (destroyed) return;
          sealPidBtn.setAttribute("data-copied", "false");
          sealPidBtn.textContent = "MARK · " + state.profile.pid;
        }, 1800);
      });

      renderAll();
      var DecoArt = getDecoArt(helpers);
      if (DecoArt && typeof DecoArt.ready === "function") {
        DecoArt.ready().then(function () { if (!destroyed) syncProfileSeal(); });
      }

      return {
        el: section,
        root: section,
        update: function (next) {
          if (destroyed || !next) return;
          if (next.profile) state.profile = Object.assign({}, state.profile, next.profile);
          if (next.joinCode !== undefined) state.joinCode = sanitizeCode(next.joinCode, 12);
          if (Array.isArray(next.activeTables)) state.activeTables = next.activeTables.slice();
          if (next.pendingAction !== undefined) state.pendingAction = next.pendingAction;
          if (next.errorMessage !== undefined) state.errorMessage = next.errorMessage || "";
          if (next.allowThreeCharCode !== undefined) state.allowThreeCharCode = Boolean(next.allowThreeCharCode);
          renderAll();
        },
        relayout: function (w, h) {
          if (destroyed) return;
          vp = getViewportSize(container, w, h);
          renderAll();
        },
        setCode: function (str) {
          if (destroyed) return;
          state.joinCode = sanitizeCode(str, 12);
          syncJoinPlinth();
        },
        destroy: function () {
          if (destroyed) return;
          destroyed = true;
          if (pidCopyTimer) clearTimeout(pidCopyTimer);
          if (section.parentNode === container) container.removeChild(section);
        }
      };
    }

    /* ========================================================================
     * 4. SCREEN 3 — 5p / 12p LOBBY (renderLobby — STRICT 0% CRIMSON)
     * ======================================================================== */

    var LOBBY_ROW_SPLITS = {
      mobile:  { 5: [3, 2], 6: [3, 3], 7: [3, 2, 2], 8: [3, 3, 2], 9: [3, 3, 3], 10: [3, 3, 2, 2], 11: [3, 3, 3, 2], 12: [3, 3, 3, 3] },
      tablet:  { 5: [3, 2], 6: [3, 3], 7: [4, 3],    8: [4, 4],    9: [3, 3, 3], 10: [4, 3, 3],    11: [4, 4, 3],    12: [4, 4, 4] },
      desktop: { 5: [5],    6: [6],    7: [4, 3],    8: [4, 4],    9: [5, 4],    10: [5, 5],       11: [6, 5],       12: [6, 6] }
    };

    function normalizeLobbySeats(rawSeats, totalSeats) {
      var n = Math.max(5, Math.min(12, Math.round(totalSeats || 5)));
      var out = [];
      var src = Array.isArray(rawSeats) ? rawSeats : [];
      var shadeOrdinal = 0;
      for (var i = 0; i < n; i++) {
        var s = src[i];
        if (!s || s.type === "empty") {
          out.push({ index: i, type: "empty" });
        } else if (s.type === "shade") {
          shadeOrdinal += 1;
          out.push({
            index: i, type: "shade",
            initials: s.initials || ("SHADE " + toRomanNumeral(shadeOrdinal)),
            portrait: Number.isInteger(s.portrait) ? s.portrait : (i % PORTRAIT_COUNT),
            ready: true
          });
        } else {
          out.push({
            index: i, type: "human",
            initials: s.initials || s.name || ("S." + (i + 1)),
            portrait: Number.isInteger(s.portrait) ? s.portrait : (i % PORTRAIT_COUNT),
            isHost: Boolean(s.isHost || s.host),
            isSelf: Boolean(s.isSelf),
            ready: s.ready !== false
          });
        }
      }
      return out;
    }

    function computeLobbyMetrics(vp, totalSeats) {
      var clamped = Math.max(5, Math.min(12, Math.round(totalSeats || 5)));
      var isCompact = vp.tier === "compact-mobile";
      var inset = isCompact ? 8 : (vp.tier === "desktop-wide" ? 24 : (vp.mode === "mobile" ? 12 : 16));
      var headerH = isCompact ? 76 : 90;
      var footerH = isCompact ? 92 : 104;
      var innerW = Math.max(200, vp.w - inset * 2 - 20);
      var gridH = Math.max(180, vp.h - inset * 2 - headerH - footerH - 36);

      var rowSplit = (LOBBY_ROW_SPLITS[vp.mode] && LOBBY_ROW_SPLITS[vp.mode][clamped]) || [3, 2];
      var maxCols = Math.max.apply(null, rowSplit);
      var numRows = rowSplit.length;
      var gap = vp.mode === "mobile" ? 8 : (vp.tier === "tablet" ? 12 : (vp.tier === "desktop-std" ? 14 : 18));

      var portraitScale = vp.mode === "mobile" ? (clamped <= 6 ? 2 : 1) : (vp.tier === "desktop-wide" ? 3 : 2);
      var availCellW = Math.floor((innerW - gap * (maxCols - 1)) / maxCols);
      var availCellH = Math.floor((gridH - gap * (numRows - 1)) / numRows);

      var minCellH = portraitScale === 3 ? 210 : (portraitScale === 2 ? 128 : 94);
      if (availCellH < minCellH && portraitScale > 1) portraitScale -= 1;

      var targetW = vp.mode === "mobile" ? availCellW : (vp.tier === "desktop-wide" ? 224 : (vp.tier === "desktop-std" ? 180 : 172));
      var cellW = Math.max(52, Math.min(availCellW, targetW));
      var targetH = portraitScale === 3 ? 216 : (portraitScale === 2 ? 156 : 100);
      var cellH = Math.max(84, Math.min(availCellH, targetH));

      return {
        w: vp.w, h: vp.h, tier: vp.tier, mode: vp.mode, inset: inset,
        headerH: headerH, footerH: footerH, innerW: innerW, gridH: gridH,
        totalSeats: clamped, rowSplit: rowSplit, maxCols: maxCols, gap: gap,
        portraitScale: portraitScale, cellW: cellW, cellH: cellH
      };
    }

    function renderLobby(container, initialState, callbacks, helpers) {
      if (!container) {
        throw new TypeError("[OLMShellViews] renderLobby: container element is required");
      }
      var doc = container.ownerDocument || document;
      var cb = callbacks || {};
      var init = initialState || {};
      var totalInit = Math.max(5, Math.min(12, Math.round(init.totalSeats || (Array.isArray(init.seats) ? init.seats.length : 5) || 5)));

      var state = {
        code: sanitizeCode(init.code || "K7M2", 12),
        totalSeats: totalInit,
        seats: normalizeLobbySeats(init.seats, totalInit),
        isHost: Boolean(init.isHost),
        myReady: Boolean(init.myReady),
        allReady: init.allReady !== undefined ? Boolean(init.allReady) : true,
        serverAutoShade: init.serverAutoShade !== undefined ? Boolean(init.serverAutoShade) : true,
        showHostReady: init.showHostReady !== undefined ? Boolean(init.showHostReady) : true,
        disbandArmed: Boolean(init.disbandArmed),
        copied: Boolean(init.copied)
      };

      var destroyed = false;
      var copyTimer = null;
      var vp = getViewportSize(container, init.viewportWidth, init.viewportHeight);

      container.innerHTML = "";
      var section = createEl(doc, "section", {
        id: "lobby",
        className: "olm-shell-screen olm-shell-lobby is-active",
        "data-olm-screen": "lobby",
        "data-screen": "lobby",
        "aria-label": "Sanctum Lobby"
      });
      section.style.boxSizing = "border-box";

      var bgCanvas = createEl(doc, "canvas", {
        className: "ol-pixel",
        "data-olm-canvas": "lobby-frame",
        "aria-hidden": "true"
      });
      bgCanvas.style.position = "absolute";
      bgCanvas.style.inset = "0";
      bgCanvas.style.zIndex = "1";
      bgCanvas.style.pointerEvents = "none";
      section.appendChild(bgCanvas);

      // Row 1: Clean 3-column Header (‹ LEAVE | Compact Carved Code Plaque + Soul Counter | ?)
      var header = createEl(doc, "header", {
        className: "olm-shell-lobby__header",
        "data-olm-el": "lobby-header"
      });
      header.style.position = "relative";
      header.style.zIndex = "2";
      header.style.gridTemplateColumns = "auto minmax(0, 1fr) auto";

      var leaveTopBtn = createEl(doc, "button", {
        type: "button", className: "olm-shell-topbar__exit ol-type-micro",
        "data-olm-action": "leave-table", "aria-label": "Leave Table"
      }, "‹ LEAVE");
      leaveTopBtn.style.whiteSpace = "nowrap";
      leaveTopBtn.style.padding = "0 10px";

      var headerCenter = createEl(doc, "div", {});
      headerCenter.style.display = "flex";
      headerCenter.style.flexDirection = "column";
      headerCenter.style.alignItems = "center";
      headerCenter.style.justifyContent = "center";
      headerCenter.style.gap = "4px";
      headerCenter.style.minWidth = "0";

      var codePlaque = createEl(doc, "button", {
        id: "lcopybtn", type: "button",
        className: "olm-shell-lobby__code-plaque",
        "data-olm-action": "copy-code", "data-copied": "false", "aria-label": "Copy table code"
      });
      codePlaque.style.backgroundColor = PALETTE.ABYSS;
      codePlaque.style.color = PALETTE.STARK;
      codePlaque.style.border = "2px solid #FFFFFF";
      codePlaque.style.padding = "4px 16px";
      codePlaque.style.minWidth = "156px";
      codePlaque.style.maxWidth = "240px";
      codePlaque.style.width = "fit-content";
      codePlaque.style.cursor = "pointer";

      var plaqueRow = createEl(doc, "span", {});
      plaqueRow.style.display = "inline-flex";
      plaqueRow.style.alignItems = "baseline";
      plaqueRow.style.gap = "10px";
      var plaqueLabel = createEl(doc, "span", { className: "ol-type-micro" }, "CODE");
      plaqueLabel.style.color = PALETTE.ASH_LIGHT;
      var plaqueCode = createEl(doc, "span", { id: "lcode", className: "ol-num-tabular ol-type-title" });
      plaqueCode.style.letterSpacing = "0.24em";
      var plaqueStatus = createEl(doc, "span", { className: "ol-type-micro", "data-olm-el": "copy-feedback" }, "COPY");
      plaqueStatus.style.color = PALETTE.ASH_LIGHT;
      plaqueRow.appendChild(plaqueLabel);
      plaqueRow.appendChild(plaqueCode);
      plaqueRow.appendChild(plaqueStatus);
      codePlaque.appendChild(plaqueRow);

      var capCounter = createEl(doc, "span", {
        id: "lsub", className: "ol-type-micro ol-num-tabular", "data-olm-el": "seat-counter"
      });
      capCounter.style.color = PALETTE.ASH_LIGHT;
      capCounter.style.whiteSpace = "nowrap";

      headerCenter.appendChild(codePlaque);
      headerCenter.appendChild(capCounter);

      var codexBtn = createEl(doc, "button", {
        type: "button", className: "olm-shell-topbar__help ol-type-title",
        "data-olm-action": "open-codex", "aria-label": "Angel's Codex"
      }, "?");

      header.appendChild(leaveTopBtn);
      header.appendChild(headerCenter);
      header.appendChild(codexBtn);
      section.appendChild(header);

      // Row 2: Symmetrical Reliquary Roster
      var seatGrid = createEl(doc, "main", {
        id: "members",
        className: "olm-shell-lobby__roster",
        "data-olm-el": "seat-grid", role: "list", "aria-label": "Sanctum seats"
      });
      seatGrid.style.position = "relative";
      seatGrid.style.zIndex = "2";
      section.appendChild(seatGrid);

      // Row 3: Footer Controls (Host or Guest)
      var footer = createEl(doc, "footer", {
        className: "olm-shell-lobby__footer",
        "data-olm-el": "lobby-footer"
      });
      footer.style.position = "relative";
      footer.style.zIndex = "2";
      section.appendChild(footer);

      container.appendChild(section);

      function getCounts() {
        var human = 0, shade = 0, empty = 0;
        for (var i = 0; i < state.seats.length; i++) {
          if (state.seats[i].type === "human") human++;
          else if (state.seats[i].type === "shade") shade++;
          else empty++;
        }
        return { humanCount: human, shadeCount: shade, emptyCount: empty, seatedCount: human + shade };
      }

      function syncHeader() {
        var c = getCounts();
        section.setAttribute("data-olm-seats", String(state.totalSeats));
        section.setAttribute("data-olm-role", state.isHost ? "host" : "guest");
        capCounter.textContent = c.seatedCount + " / " + state.totalSeats + " SOULS";
        plaqueCode.textContent = state.code || "----";
        codePlaque.setAttribute("data-copied", state.copied ? "true" : "false");
        plaqueStatus.textContent = state.copied ? "COPIED" : "COPY";
        plaqueStatus.style.color = state.copied ? PALETTE.STARK : PALETTE.ASH_LIGHT;
      }

      function buildSeatCard(seat, metrics) {
        var card = createEl(doc, "div", {
          role: "listitem",
          "data-seat-index": String(seat.index),
          "data-seat-type": seat.type
        });
        card.style.width = metrics.cellW + "px";
        card.style.height = metrics.cellH + "px";
        card.style.flex = "0 0 auto";

        var pSize = PORTRAIT_NATIVE_PX * metrics.portraitScale;

        if (seat.type === "empty") {
          card.className = "olm-seat-card olm-shell-lobby__seat olm-seat--empty olm-shell-lobby__seat--empty ol-locked";
          card.setAttribute("data-locked", "true");
          card.setAttribute("aria-disabled", "true");
          var topE = createEl(doc, "div", {});
          topE.style.display = "flex";
          topE.style.justifyContent = "center";
          topE.style.width = "100%";
          topE.appendChild(createEl(doc, "span", { className: "ol-type-micro ol-num-tabular" }, "SEAT " + String(seat.index + 1).padStart(2, "0")));
          var well = createEl(doc, "div", {});
          well.style.width = pSize + "px";
          well.style.height = pSize + "px";
          well.style.flex = "0 0 auto";
          card.appendChild(topE);
          card.appendChild(well);
          card.appendChild(createEl(doc, "span", { className: "ol-lock-tag olm-shell-lock-tag" }, "VACANT"));
          return card;
        }

        if (seat.type === "shade") {
          // Veiled Shade: 1px dotted #666666, #666666 veiled portrait, quiet #666666 dotted X (0% #FFFFFF!)
          card.className = "olm-seat-card olm-shell-lobby__seat olm-seat--shade olm-shell-lobby__seat--shade ol-locked";
          card.setAttribute("data-locked", "true");
          var topS = createEl(doc, "div", {});
          topS.style.display = "flex";
          topS.style.justifyContent = "space-between";
          topS.style.alignItems = "center";
          topS.style.width = "100%";
          topS.style.padding = "0 4px";
          topS.appendChild(createEl(doc, "span", { className: "ol-lock-tag olm-shell-lock-tag" }, "SHADE"));
          if (state.isHost) {
            var shadeKick = createEl(doc, "button", {
              type: "button", "data-olm-action": "kick-seat", "data-idx": String(seat.index),
              "aria-label": "Remove " + seat.initials
            }, "✕");
            shadeKick.style.backgroundColor = PALETTE.ABYSS;
            shadeKick.style.color = PALETTE.ASH_MID;
            shadeKick.style.border = "1px dotted #666666";
            shadeKick.style.fontSize = "10px";
            shadeKick.style.lineHeight = "1";
            shadeKick.style.minWidth = "20px";
            shadeKick.style.minHeight = "20px";
            shadeKick.style.padding = "2px 4px";
            shadeKick.style.cursor = "pointer";
            topS.appendChild(shadeKick);
          }
          var pWrapS = createEl(doc, "div", {});
          pWrapS.appendChild(renderPortraitCanvas(seat.portrait, metrics.portraitScale, { doc: doc, veiled: true }, helpers));
          card.appendChild(topS);
          card.appendChild(pWrapS);
          card.appendChild(createEl(doc, "div", { className: "ol-type-micro" }, seat.initials));
          return card;
        }

        card.className = "olm-seat-card olm-shell-lobby__seat olm-seat--human";
        card.setAttribute("data-locked", "false");
        var topH = createEl(doc, "div", {});
        topH.style.display = "flex";
        topH.style.justifyContent = "space-between";
        topH.style.alignItems = "center";
        topH.style.width = "100%";
        topH.style.padding = "0 4px";
        var roleSpan = createEl(doc, "span", { className: "ol-type-micro" }, seat.isHost ? "HOST" : (seat.isSelf ? "YOU" : (seat.ready ? "READY" : "WAIT")));
        roleSpan.style.color = seat.isHost ? PALETTE.STARK : PALETTE.ASH_LIGHT;
        topH.appendChild(roleSpan);
        if (state.isHost && !seat.isHost && !seat.isSelf) {
          var kickBtn = createEl(doc, "button", {
            type: "button", className: "ol-type-micro",
            "data-olm-action": "kick-seat", "data-idx": String(seat.index),
            "aria-label": "Kick " + seat.initials
          }, metrics.mode === "desktop" ? "KICK" : "✕");
          kickBtn.style.backgroundColor = PALETTE.ABYSS;
          kickBtn.style.color = PALETTE.ASH_LIGHT;
          kickBtn.style.border = "1px solid #444444";
          kickBtn.style.fontSize = "10px";
          kickBtn.style.lineHeight = "1";
          kickBtn.style.minWidth = "20px";
          kickBtn.style.minHeight = "20px";
          kickBtn.style.padding = "2px 6px";
          kickBtn.style.cursor = "pointer";
          topH.appendChild(kickBtn);
        }
        var pWrapH = createEl(doc, "div", {});
        pWrapH.style.border = "2px solid #FFFFFF";
        pWrapH.style.padding = "2px";
        pWrapH.style.backgroundColor = PALETTE.ABYSS;
        pWrapH.appendChild(renderPortraitCanvas(seat.portrait, metrics.portraitScale, { doc: doc, veiled: false }, helpers));
        card.appendChild(topH);
        card.appendChild(pWrapH);
        card.appendChild(createEl(doc, "div", { className: "ol-type-title" }, seat.initials));
        if (metrics.cellH >= 122) {
          var stEl = createEl(doc, "div", { className: "ol-type-micro" }, seat.ready ? "READY ✓" : "UNREADY");
          stEl.style.color = PALETTE.ASH_LIGHT;
          card.appendChild(stEl);
        }
        return card;
      }

      function syncSeatGrid(metrics) {
        seatGrid.innerHTML = "";
        seatGrid.style.gap = metrics.gap + "px";
        var cursor = 0;
        for (var r = 0; r < metrics.rowSplit.length; r++) {
          var rowEl = createEl(doc, "div", {});
          rowEl.style.display = "flex";
          rowEl.style.justifyContent = "center";
          rowEl.style.gap = metrics.gap + "px";
          rowEl.style.width = "100%";
          for (var c = 0; c < metrics.rowSplit[r] && cursor < state.seats.length; c++) {
            rowEl.appendChild(buildSeatCard(state.seats[cursor], metrics));
            cursor++;
          }
          seatGrid.appendChild(rowEl);
        }
      }

      function syncFooter() {
        footer.innerHTML = "";
        var counts = getCounts();

        if (state.isHost) {
          var hostWrap = createEl(doc, "div", { className: "olm-shell-lobby__cta-row", "data-olm-el": "host-controls" });
          var canExpand = typeof cb.onSetSeatCount === "function" && state.totalSeats < 12;
          var shadeLocked = counts.emptyCount === 0 && !canExpand;

          var shadeBtn = createEl(doc, "button", {
            type: "button",
            className: "olm-shell-cta olm-shell-cta--secondary ol-cta-stepped" + (shadeLocked ? " ol-locked" : ""),
            "data-olm-action": "add-shade", "data-locked": shadeLocked ? "true" : "false",
            "aria-disabled": shadeLocked ? "true" : "false", disabled: shadeLocked
          }, shadeLocked ? "FULL" : "+ SHADE");
          hostWrap.appendChild(shadeBtn);

          if (state.showHostReady) {
            hostWrap.appendChild(createEl(doc, "button", {
              id: "readybtn", type: "button", className: "olm-shell-cta olm-shell-cta--secondary ol-type-micro",
              "data-olm-action": "toggle-ready"
            }, state.myReady ? "READY ✓" : "READY"));
          }

          var enoughSouls = state.serverAutoShade ? (state.totalSeats >= 5) : (counts.seatedCount >= 5);
          var beginLocked = !enoughSouls || state.allReady === false;
          var beginBtn = createEl(doc, "button", {
            id: "startbtn", type: "button",
            className: "olm-monolith-cta olm-shell-cta ol-cta-stepped" + (beginLocked ? " ol-locked" : " olm-shell-cta--primary ol-cta-stepped--inverted"),
            "data-olm-action": "begin-ritual", "data-locked": beginLocked ? "true" : "false",
            "aria-disabled": beginLocked ? "true" : "false", disabled: beginLocked
          });
          beginBtn.appendChild(createEl(doc, "span", { className: "ol-type-cta" }, "BEGIN RITUAL"));
          if (beginLocked) {
            beginBtn.appendChild(createEl(doc, "span", { className: "ol-lock-tag olm-shell-lock-tag", "data-olm-el": "begin-lock-tag" },
              !enoughSouls ? ("NEED " + Math.max(1, 5 - counts.seatedCount) + " MORE") : "AWAITING READY"));
          }
          hostWrap.appendChild(beginBtn);

          // Framed monochrome 2-step DISBAND (STRICT 0% CRIMSON)
          if (!state.disbandArmed) {
            var disbandBtn = createEl(doc, "button", {
              id: "disbandbtn", type: "button", className: "olm-shell-cta--ghost ol-type-micro",
              "data-olm-action": "disband-arm"
            }, "DISBAND");
            disbandBtn.style.border = "1px solid #444444";
            disbandBtn.style.minHeight = "44px";
            disbandBtn.style.padding = "0 12px";
            hostWrap.appendChild(disbandBtn);
          } else {
            hostWrap.appendChild(createEl(doc, "button", {
              id: "disbandbtn", type: "button",
              className: "olm-shell-cta olm-shell-cta--primary ol-cta-stepped ol-type-micro",
              "data-olm-action": "disband-confirm"
            }, "CONFIRM DISBAND"));
            var cancelBtn = createEl(doc, "button", {
              type: "button", className: "olm-shell-cta--ghost ol-type-micro",
              "data-olm-action": "disband-cancel"
            }, "CANCEL");
            cancelBtn.style.border = "1px solid #444444";
            cancelBtn.style.minHeight = "44px";
            cancelBtn.style.padding = "0 10px";
            hostWrap.appendChild(cancelBtn);
          }
          footer.appendChild(hostWrap);
        } else {
          var guestWrap = createEl(doc, "div", { className: "olm-shell-lobby__cta-row", "data-olm-el": "guest-controls" });
          guestWrap.appendChild(createEl(doc, "button", {
            id: "readybtn", type: "button",
            className: "olm-monolith-cta olm-shell-cta ol-cta-stepped" + (state.myReady ? " olm-shell-cta--secondary" : " olm-shell-cta--primary ol-cta-stepped--inverted"),
            "data-olm-action": "toggle-ready"
          }, state.myReady ? "READY ✓" : "I AM READY"));

          var awaitingPlaque = createEl(doc, "div", {
            className: "ol-locked olm-shell-locked",
            "data-locked": "true", "aria-disabled": "true", "data-olm-el": "awaiting-host"
          });
          awaitingPlaque.style.padding = "10px 14px";
          awaitingPlaque.style.display = "inline-flex";
          awaitingPlaque.style.alignItems = "center";
          awaitingPlaque.appendChild(createEl(doc, "span", { className: "ol-lock-tag olm-shell-lock-tag" }, "AWAITING HOST"));
          guestWrap.appendChild(awaitingPlaque);

          var leaveBtn = createEl(doc, "button", {
            id: "leavebtn", type: "button", className: "olm-shell-cta--ghost ol-type-micro",
            "data-olm-action": "leave-table"
          }, "LEAVE TABLE");
          leaveBtn.style.border = "1px solid #444444";
          leaveBtn.style.minHeight = "44px";
          leaveBtn.style.padding = "0 12px";
          guestWrap.appendChild(leaveBtn);
          footer.appendChild(guestWrap);
        }
      }

      function renderAll() {
        if (destroyed) return;
        var metrics = computeLobbyMetrics(vp, state.totalSeats);
        section.setAttribute("data-olm-tier", metrics.tier);
        section.setAttribute("data-olm-mode", metrics.mode);
        section.style.padding = (metrics.inset + 8) + "px";
        section.style.setProperty("--olm-lobby-head-h", metrics.headerH + "px");
        section.style.setProperty("--olm-lobby-foot-h", metrics.footerH + "px");
        section.style.setProperty("--olm-lobby-gap", metrics.gap + "px");
        var lobbyBeam = metrics.w >= 768 ? {
          cx: Math.floor(metrics.w / 2),
          apexY: metrics.inset + 16,
          topHalfW: metrics.w >= 1600 ? 110 : 72,
          botHalfW: Math.floor(metrics.w * (metrics.w >= 1600 ? 0.38 : 0.36)),
          height: metrics.h - metrics.inset * 2 - 32,
          dotSize: 2,
          fluteRays: 7,
          peak: metrics.w >= 1024 ? 0.26 : 0.20,
          decay: 0.78,
          boundaryRays: true,
          color: PALETTE.STARK,
          danger: false,
          lethal: false
        } : null;
        drawProscenium(bgCanvas, metrics.w, metrics.h, metrics.inset, {
          flankingPilasters: metrics.w >= 1024,
          maxHallW: metrics.w >= 1600 ? 1320 : 960,
          floorPlinth: metrics.w >= 768,
          beam: lobbyBeam
        }, helpers);
        syncHeader();
        syncSeatGrid(metrics);
        syncFooter();
      }

      section.addEventListener("click", function (e) {
        var target = e.target && e.target.closest ? e.target.closest("[data-olm-action]") : null;
        if (!target || target.disabled || target.getAttribute("data-locked") === "true") return;
        var action = target.getAttribute("data-olm-action");
        if (action === "copy-code") {
          // Synchronous COPIED feedback (GAP-03)
          state.copied = true;
          syncHeader();
          copyTextToClipboard(state.code);
          if (typeof cb.onCopyCode === "function") cb.onCopyCode(state.code);
          if (copyTimer) clearTimeout(copyTimer);
          copyTimer = setTimeout(function () {
            if (destroyed) return;
            state.copied = false;
            syncHeader();
          }, 1800);
        } else if (action === "open-codex") {
          if (typeof cb.onOpenCodex === "function") cb.onOpenCodex();
        } else if (action === "kick-seat") {
          var idx = Number(target.getAttribute("data-idx"));
          if (Number.isInteger(idx) && typeof cb.onKickSeat === "function") cb.onKickSeat(idx);
        } else if (action === "add-shade") {
          var counts = getCounts();
          if (counts.emptyCount === 0 && state.totalSeats < 12 && typeof cb.onSetSeatCount === "function") {
            cb.onSetSeatCount(state.totalSeats + 1);
          } else if (typeof cb.onAddShade === "function") {
            cb.onAddShade();
          }
        } else if (action === "begin-ritual") {
          if (typeof cb.onBeginRitual === "function") cb.onBeginRitual();
        } else if (action === "disband-arm") {
          state.disbandArmed = true; syncFooter();
        } else if (action === "disband-cancel") {
          state.disbandArmed = false; syncFooter();
        } else if (action === "disband-confirm") {
          state.disbandArmed = false; syncFooter();
          if (typeof cb.onDisband === "function") cb.onDisband();
        } else if (action === "leave-table") {
          if (typeof cb.onLeaveTable === "function") cb.onLeaveTable();
        } else if (action === "toggle-ready") {
          state.myReady = !state.myReady; syncFooter();
          if (typeof cb.onToggleReady === "function") cb.onToggleReady(state.myReady);
        }
      });

      renderAll();
      var DecoArt = getDecoArt(helpers);
      if (DecoArt && typeof DecoArt.ready === "function") {
        DecoArt.ready().then(function () { if (!destroyed) renderAll(); });
      }

      return {
        el: section,
        root: section,
        update: function (next) {
          if (destroyed || !next) return;
          if (next.code !== undefined) state.code = sanitizeCode(next.code, 12);
          if (next.totalSeats !== undefined) state.totalSeats = Math.max(5, Math.min(12, Math.round(next.totalSeats)));
          if (next.seats !== undefined || next.totalSeats !== undefined) {
            state.seats = normalizeLobbySeats(next.seats !== undefined ? next.seats : state.seats, state.totalSeats);
          }
          if (next.isHost !== undefined) state.isHost = Boolean(next.isHost);
          if (next.myReady !== undefined) state.myReady = Boolean(next.myReady);
          if (next.allReady !== undefined) state.allReady = Boolean(next.allReady);
          if (next.serverAutoShade !== undefined) state.serverAutoShade = Boolean(next.serverAutoShade);
          if (next.showHostReady !== undefined) state.showHostReady = Boolean(next.showHostReady);
          if (next.disbandArmed !== undefined) state.disbandArmed = Boolean(next.disbandArmed);
          renderAll();
        },
        relayout: function (w, h) {
          if (destroyed) return;
          vp = getViewportSize(container, w, h);
          renderAll();
        },
        destroy: function () {
          if (destroyed) return;
          destroyed = true;
          if (copyTimer) clearTimeout(copyTimer);
          if (section.parentNode === container) container.removeChild(section);
        }
      };
    }

    /* ========================================================================
     * 5. SCREEN 4 — LIVE MATCH CHROME (renderLiveChrome)
     * ======================================================================== */

    var DEFAULT_PHASE_SECS = { TALK: 60, DECIDE: 30, BONUS: 30, TAX: 30, AIMING: 5 };
    var DEFAULT_PREVIEW_ROSTER = [
      { initials: "A.K.", portrait: 0, side: "saint", grace: 5, isActiveTurn: true, isLocal: true },
      { initials: "M.V.", portrait: 1, side: "sinner", grace: 4 },
      { initials: "C.W.", portrait: 2, side: "saint", grace: 2 },
      { initials: "R.D.", portrait: 3, side: "sinner", grace: 3 },
      { initials: "E.S.", portrait: 4, side: "saint", grace: 5 },
      { initials: "V.L.", portrait: 5, side: "sinner", grace: 3 },
      { initials: "H.N.", portrait: 6, side: "saint", grace: 4 },
      { initials: "T.B.", portrait: 7, side: "sinner", grace: 1 },
      { initials: "L.P.", portrait: 8, side: "saint", grace: 5 },
      { initials: "K.R.", portrait: 9, side: "sinner", grace: 0, isClaimed: true },
      { initials: "J.G.", portrait: 10, side: "saint", grace: 3 },
      { initials: "S.M.", portrait: 11, side: "sinner", grace: 4 }
    ];

    function normalizeLivePhase(phase, isBonus) {
      if (isBonus) return "BONUS";
      var raw = String(phase || "TALK").trim().toUpperCase();
      if (raw === "BONUS") return "BONUS";
      if (raw === "DECISION" || raw === "DECIDE") return "DECIDE";
      if (raw === "TOLL" || raw === "TAX") return "TAX";
      if (raw === "AIMING") return "AIMING";
      return "TALK";
    }

    function getDisplaySeconds(secsRemaining) {
      if (typeof secsRemaining !== "number" || !Number.isFinite(secsRemaining)) return null;
      return Math.max(0, Math.ceil(secsRemaining));
    }

    function isLiveTimerLethal(state) {
      var phase = normalizeLivePhase(state && state.phase, state && state.isBonus);
      if (phase === "DECIDE" || phase === "BONUS" || phase === "TAX" || phase === "AIMING") return true;
      var disp = getDisplaySeconds(state && state.secsRemaining);
      return disp !== null && disp < 10;
    }

    function formatLiveClock(secsRemaining) {
      var disp = getDisplaySeconds(secsRemaining);
      if (disp === null) return "--:--";
      return String(Math.floor(disp / 60)).padStart(2, "0") + ":" + String(disp % 60).padStart(2, "0");
    }

    function clampSeatCount(n) {
      return Math.max(5, Math.min(12, Math.round(Number(n) || 5)));
    }

    function renderDiamondBadgeSVG(svgEl, doc, filled) {
      while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
      var color = filled ? PALETTE.STARK : PALETTE.ASH_MID;
      for (var y = 0; y < 21; y++) {
        var half = 10 - Math.abs(y - 10);
        if (filled) {
          var row = doc.createElementNS(SVG_NS, "rect");
          row.setAttribute("x", String(10 - half));
          row.setAttribute("y", String(y));
          row.setAttribute("width", String(half * 2 + 1));
          row.setAttribute("height", "1");
          row.setAttribute("fill", color);
          row.setAttribute("stroke", "none");
          row.setAttribute("data-svg-ink", "true");
          svgEl.appendChild(row);
        } else {
          var left = doc.createElementNS(SVG_NS, "rect");
          left.setAttribute("x", String(10 - half));
          left.setAttribute("y", String(y));
          left.setAttribute("width", "1");
          left.setAttribute("height", "1");
          left.setAttribute("fill", color);
          left.setAttribute("stroke", "none");
          left.setAttribute("data-svg-ink", "true");
          svgEl.appendChild(left);
          if (half > 0) {
            var right = doc.createElementNS(SVG_NS, "rect");
            right.setAttribute("x", String(10 + half));
            right.setAttribute("y", String(y));
            right.setAttribute("width", "1");
            right.setAttribute("height", "1");
            right.setAttribute("fill", color);
            right.setAttribute("stroke", "none");
            right.setAttribute("data-svg-ink", "true");
            svgEl.appendChild(right);
          }
        }
      }
    }

    function applyLiveLockedAttrs(el, isLocked) {
      if (!el) return;
      var locked = Boolean(isLocked);
      el.classList.toggle("ol-locked", locked);
      el.classList.toggle("olm-shell-locked", locked);
      el.setAttribute("data-locked", locked ? "true" : "false");
      if ("disabled" in el) el.disabled = locked;
    }

    /**
     * Renders a crisp 1-bit pixel canvas inside a text span when crimson is active,
     * eliminating Chromium grayscale font AA dim-maroon fringe pixels (illegal_chroma_pixels === 0)
     * while preserving textContent and getComputedStyle().color for automated QA checks!
     */
    function setZeroAACrimsonText(doc, el, text, isCrimson, scale, overrideHelpers) {
      el.style.color = isCrimson ? PALETTE.ARTERIAL : PALETTE.STARK;
      while (el.firstChild) el.removeChild(el.firstChild);
      if (isCrimson) {
        el.style.fontSize = "0px";
        el.style.lineHeight = "0";
        el.style.display = "inline-flex";
        el.style.alignItems = "center";
        var srText = doc.createTextNode(text);
        el.appendChild(srText);
        el.appendChild(renderPixelLabelCanvas(doc, text, PALETTE.ARTERIAL, scale || 2, overrideHelpers));
      } else {
        el.style.fontSize = "";
        el.style.lineHeight = "";
        el.textContent = text;
      }
    }

    /* ========================================================================
     * 5B. SHARED 1-BIT EVENT SYMBOLS & FAIL-CLOSED CS-KILLFEED FORMATTER (R5)
     * Exported on OLMShellViews.EventSymbols & window.OLMEventSymbols so both
     * #olm-live-eventbar and sheets_v2.js Chronicle render identical 1-bit rows.
     * ======================================================================== */
    var PUBLIC_RELIC_CANON = Object.freeze({
      PASSPORT: "CHALICE", CHALICE: "CHALICE",
      TERMS: "OATH", OATH: "OATH",
      MAGNET: "PURGE", PURGE: "PURGE",
      SHAKEDOWN: "TOLL", TOLL: "TOLL",
      POISON: "VENOM", VENOM: "VENOM",
      GEIGER: "OMEN", OMEN: "OMEN"
    });

    var ALLOWED_PUBLIC_EVENT_TYPES = Object.freeze({
      shot: true, tick: true, elimination: true, item: true,
      trade: true, gift: true, flip: true, tax: true, fine: true,
      skip: true, pass_talk: true, reload: true, announce: true,
      ffa: true, sealed: true
    });

    // Strict 1-bit 12x12 crispEdges inline SVG pixel glyphs (0 gradients, 0 blur, 0 dashes)
    var EVENT_ICON_RECTS = Object.freeze({
      SHOT_LIVE:   [[5,1,2,10],[1,5,10,2],[3,3,2,2],[7,3,2,2],[3,7,2,2],[7,7,2,2]],
      SHOT_BLANK:  [[3,2,6,1],[3,9,6,1],[2,3,1,6],[9,3,1,6],[5,5,2,2]],
      SELF_BLANK:  [[3,2,6,1],[9,3,1,5],[3,9,6,1],[2,4,1,5],[2,2,2,2],[8,8,2,2]],
      VENOM_TICK:  [[5,1,2,2],[4,3,4,2],[3,5,6,3],[4,8,4,2],[5,10,2,1]],
      CLAIMED:     [[2,2,2,2],[8,2,2,2],[4,4,4,4],[2,8,2,2],[8,8,2,2]],
      CHALICE:     [[2,2,8,2],[3,4,6,2],[5,6,2,3],[3,9,6,2]],
      OATH:        [[5,1,2,1],[3,2,6,2],[2,4,8,3],[3,7,6,2],[5,9,2,2]],
      PURGE:       [[2,2,3,7],[7,2,3,7],[2,8,8,2],[5,2,2,2]],
      TOLL:        [[2,3,8,1],[2,8,8,1],[5,1,2,10],[3,5,6,2]],
      VENOM:       [[5,1,2,3],[3,4,6,4],[4,8,4,2],[5,10,2,1]],
      OMEN:        [[1,5,10,2],[3,3,6,1],[3,8,6,1],[5,4,2,4]],
      TRADE_SWAP:  [[2,3,7,1],[7,2,2,3],[3,8,7,1],[3,7,2,3]],
      CONVERT:     [[2,2,4,8],[6,2,4,8],[5,1,2,10]],
      FINE_BURN:   [[3,1,2,4],[7,1,2,4],[4,5,4,3],[5,8,2,3]],
      TAX:         [[2,2,8,2],[5,4,2,6],[3,9,6,1]],
      SKIP:        [[2,2,2,8],[5,4,2,4],[8,2,2,8]],
      PASS_TALK:   [[2,5,6,2],[6,3,2,6],[8,5,2,2]],
      RELOAD:      [[2,3,2,6],[5,3,2,6],[8,3,2,6]],
      FFA:         [[5,1,2,10],[2,3,8,2],[3,7,6,2]]
    });

    function createEventIconSVG(doc, iconKey, lethal, size) {
      var d = doc || (typeof document !== "undefined" ? document : null);
      if (!d || typeof d.createElementNS !== "function") return null;
      var sz = Math.max(10, Math.round(Number(size) || 12));
      var svg = d.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "ol-pixel olm-sym-icon");
      svg.setAttribute("width", String(sz));
      svg.setAttribute("height", String(sz));
      svg.setAttribute("viewBox", "0 0 12 12");
      svg.setAttribute("shape-rendering", "crispEdges");
      svg.setAttribute("aria-hidden", "true");
      var rects = EVENT_ICON_RECTS[iconKey] || EVENT_ICON_RECTS.SHOT_BLANK;
      var fill = lethal ? PALETTE.ARTERIAL : PALETTE.STARK;
      for (var i = 0; i < rects.length; i++) {
        var r = rects[i];
        var el = d.createElementNS(SVG_NS, "rect");
        el.setAttribute("x", String(r[0]));
        el.setAttribute("y", String(r[1]));
        el.setAttribute("width", String(r[2]));
        el.setAttribute("height", String(r[3]));
        el.setAttribute("fill", fill);
        svg.appendChild(el);
      }
      return svg;
    }

    function resolveSeatLabel(id, ctxInfo) {
      if (id === null || id === undefined || id === "") return "";
      var roster = (ctxInfo && ctxInfo.roster) || null;
      if (roster && roster[id] != null && String(roster[id]).trim()) {
        return String(roster[id]).trim().toUpperCase().slice(0, 5);
      }
      if (roster && roster[String(id)] != null && String(roster[String(id)]).trim()) {
        return String(roster[String(id)]).trim().toUpperCase().slice(0, 5);
      }
      return "P" + String(id);
    }

    function formatEventToSymbolRow(ev, ctxInfo) {
      if (!ev || typeof ev !== "object") return null;
      var rawType = String(ev.type || "").trim().toLowerCase();
      if (!ALLOWED_PUBLIC_EVENT_TYPES[rawType]) return null;

      var actorId = ev.actor != null ? ev.actor : (ev.seat != null ? ev.seat : ev.from);
      var targetId = ev.target != null ? ev.target : ev.to;
      var actor = ev.actorLabel ? String(ev.actorLabel).toUpperCase().slice(0, 5) : resolveSeatLabel(actorId, ctxInfo);
      var target = ev.targetLabel ? String(ev.targetLabel).toUpperCase().slice(0, 5) : resolveSeatLabel(targetId, ctxInfo);
      var roundNum = (ctxInfo && ctxInfo.round != null) ? Number(ctxInfo.round) : (ev.round != null ? Number(ev.round) : 1);
      var stamp = ev.stamp || ("R" + (roundNum < 10 ? "0" : "") + Math.max(1, Math.round(roundNum || 1)));

      if (rawType === "shot") {
        var bullet = String(ev.bullet || "").toUpperCase();
        var isSelf = (actorId != null && targetId != null && String(actorId) === String(targetId));
        if (bullet === "LIVE") {
          return { kind: "shot_live", stamp: stamp, actor: actor, icon: "SHOT_LIVE", target: isSelf ? "SELF" : target, delta: "-1", lethal: true, barEligible: true };
        }
        if (isSelf) {
          // Zero-leak: NEVER read ev.item / ev.drawn / ev.you on self-blank
          return { kind: "shot_self_blank", stamp: stamp, actor: actor, icon: "SELF_BLANK", target: "SELF", delta: "+1\u21BB", lethal: false, barEligible: true };
        }
        return { kind: "shot_blank", stamp: stamp, actor: actor, icon: "SHOT_BLANK", target: target, delta: "CLICK", lethal: false, barEligible: true };
      }
      if (rawType === "tick") {
        return { kind: "venom_tick", stamp: stamp, actor: actor, icon: "VENOM_TICK", target: target, delta: "-1", lethal: true, barEligible: true };
      }
      if (rawType === "elimination") {
        return { kind: "claimed", stamp: stamp, actor: actor, icon: "CLAIMED", target: target, delta: "OUT", lethal: true, barEligible: true };
      }
      if (rawType === "item") {
        var canon = PUBLIC_RELIC_CANON[String(ev.item || "").trim().toUpperCase()] || null;
        if (!canon) return null; // Fail-closed: Rites and unknown keys NEVER enter Event Bar / Chronicle
        if (canon === "CHALICE") return { kind: "chalice", stamp: stamp, actor: actor, icon: "CHALICE", target: "", delta: "+1", lethal: false, barEligible: true };
        if (canon === "OATH") return { kind: "oath", stamp: stamp, actor: actor, icon: "OATH", target: target, delta: "OATH", lethal: false, barEligible: true };
        // Privacy lock: PURGE NEVER reads ev.ejected / ev.bullet / ev.you
        if (canon === "PURGE") return { kind: "purge", stamp: stamp, actor: actor, icon: "PURGE", target: "", delta: "EJECT", lethal: false, barEligible: true };
        if (canon === "TOLL") return { kind: "toll", stamp: stamp, actor: actor, icon: "TOLL", target: target, delta: "TOLL", lethal: false, barEligible: true };
        if (canon === "VENOM") return { kind: "venom", stamp: stamp, actor: actor, icon: "VENOM", target: "", delta: "ARM", lethal: true, barEligible: true };
        // Privacy lock: OMEN NEVER reads ev.scan / ev.live / ev.of / ev.allLive
        if (canon === "OMEN") return { kind: "omen", stamp: stamp, actor: actor, icon: "OMEN", target: "", delta: "CAST", lethal: false, barEligible: true };
        return null;
      }
      if (rawType === "trade" || rawType === "gift") {
        // Privacy lock: NEVER read ev.items
        return { kind: "trade", stamp: stamp, actor: actor, icon: "TRADE_SWAP", target: target, delta: "\u21C4", lethal: false, barEligible: true };
      }
      if (rawType === "flip") {
        return { kind: "convert", stamp: stamp, actor: actor, icon: "CONVERT", target: target, delta: "FLIP", lethal: false, barEligible: true };
      }
      if (rawType === "fine") {
        // Privacy lock: NEVER read fined item name (D14)
        return { kind: "fine", stamp: stamp, actor: actor, icon: "FINE_BURN", target: "", delta: "-1\u25C6", lethal: true, barEligible: true };
      }
      if (rawType === "tax") {
        return { kind: "tax", stamp: stamp, actor: actor, icon: "TAX", target: "", delta: "TAX", lethal: false, barEligible: true };
      }
      if (rawType === "skip") {
        return { kind: "skip", stamp: stamp, actor: actor, icon: "SKIP", target: "", delta: "SKIP", lethal: false, barEligible: true };
      }
      if (rawType === "pass_talk") {
        return { kind: "pass_talk", stamp: stamp, actor: actor, icon: "PASS_TALK", target: "", delta: "ACT", lethal: false, barEligible: true };
      }
      if (rawType === "ffa") {
        return { kind: "ffa", stamp: stamp, actor: "ALL", icon: "FFA", target: "", delta: "FFA", lethal: false, barEligible: true };
      }
      if (rawType === "sealed") {
        return { kind: "sealed", stamp: stamp, actor: "TABLE", icon: "TAX", target: "", delta: "SEAL", lethal: false, barEligible: true };
      }
      if (rawType === "reload" || rawType === "announce") {
        // Privacy lock: NEVER read live/total/blank; excluded from Event Bar (barEligible: false)
        return { kind: "reload", stamp: stamp, actor: stamp, icon: "RELOAD", target: "", delta: "LOAD", lethal: false, barEligible: false };
      }
      return null;
    }

    function renderSymbolRow(entry, opts) {
      var o = opts || {};
      var d = o.doc || (typeof document !== "undefined" ? document : null);
      if (!d || !entry) return null;
      var mode = o.mode === "chronicle" ? "chronicle" : "bar";
      var lethal = Boolean(entry.lethal);
      var row = createEl(d, "div", {
        className: "olm-sym-row",
        "data-mode": mode,
        "data-kind": String(entry.kind || "event"),
        "data-lethal": lethal ? "true" : "false"
      });
      if (mode === "chronicle" && entry.stamp) {
        row.appendChild(createEl(d, "span", { className: "olm-sym-row__stamp" }, String(entry.stamp)));
      }
      if (entry.actor) {
        row.appendChild(createEl(d, "span", { className: "olm-sym-row__actor" }, String(entry.actor)));
      }
      var iconWrap = createEl(d, "span", { className: "olm-sym-row__icon", "aria-hidden": "true" });
      var iconKey = typeof entry.icon === "string" ? entry.icon : (entry.icon && entry.icon.key ? entry.icon.key : "SHOT_BLANK");
      var svg = createEventIconSVG(d, iconKey, lethal, mode === "chronicle" ? 14 : 12);
      if (svg) iconWrap.appendChild(svg);
      row.appendChild(iconWrap);
      if (entry.target) {
        row.appendChild(createEl(d, "span", { className: "olm-sym-row__target" }, String(entry.target)));
      }
      if (entry.delta) {
        row.appendChild(createEl(d, "span", { className: "olm-sym-row__delta" }, String(entry.delta)));
      }
      return row;
    }

    var EventSymbols = Object.freeze({
      EVENT_ICON_RECTS: EVENT_ICON_RECTS,
      PUBLIC_RELIC_CANON: PUBLIC_RELIC_CANON,
      ALLOWED_PUBLIC_EVENT_TYPES: ALLOWED_PUBLIC_EVENT_TYPES,
      createEventIconSVG: createEventIconSVG,
      formatEventToSymbolRow: formatEventToSymbolRow,
      renderSymbolRow: renderSymbolRow
    });

    // Expose shared 1-bit EventSymbols globally for sheets_v2.js Chronicle parity
    if (typeof window !== "undefined" && window) {
      window.OLMEventSymbols = EventSymbols;
    } else if (typeof globalThis !== "undefined" && globalThis) {
      globalThis.OLMEventSymbols = EventSymbols;
    }

    // 1-bit crisp status badge SVG icons (11x11) for bottom-left YOU Reliquary
    var YOU_BADGE_RECTS = Object.freeze({
      AIMING:   [[5,1,1,9],[1,5,9,1],[3,3,5,1],[3,7,5,1],[3,3,1,5],[7,3,1,5]],
      BLEEDING: [[5,1,1,2],[4,3,3,2],[3,5,5,3],[4,8,3,2]],
      SWORN:    [[5,1,1,1],[3,2,5,2],[2,4,7,3],[3,7,5,2],[5,9,1,1]],
      TAXED:    [[2,2,7,1],[2,8,7,1],[5,1,1,9],[3,5,5,1]],
      SHADE:    [[3,2,5,2],[2,4,7,4],[3,8,2,2],[6,8,2,2]]
    });

    function createYouBadgeSVG(doc, badgeKey) {
      var key = String(badgeKey || "").toUpperCase();
      var rects = YOU_BADGE_RECTS[key];
      if (!rects) return null;
      var svg = doc.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "ol-pixel olm-you-badge");
      svg.setAttribute("width", "11");
      svg.setAttribute("height", "11");
      svg.setAttribute("viewBox", "0 0 11 11");
      svg.setAttribute("shape-rendering", "crispEdges");
      svg.setAttribute("aria-label", key);
      var bg = doc.createElementNS(SVG_NS, "rect");
      bg.setAttribute("x", "0"); bg.setAttribute("y", "0");
      bg.setAttribute("width", "11"); bg.setAttribute("height", "11");
      bg.setAttribute("fill", PALETTE.ABYSS);
      svg.appendChild(bg);
      var col = (key === "AIMING" || key === "BLEEDING") ? PALETTE.ARTERIAL
        : (key === "SHADE" ? PALETTE.ASH_MID : PALETTE.STARK);
      for (var i = 0; i < rects.length; i++) {
        var r = rects[i];
        var el = doc.createElementNS(SVG_NS, "rect");
        el.setAttribute("x", String(r[0])); el.setAttribute("y", String(r[1]));
        el.setAttribute("width", String(r[2])); el.setAttribute("height", String(r[3]));
        el.setAttribute("fill", col);
        svg.appendChild(el);
      }
      return svg;
    }

    function renderLiveChrome(container, initialState, callbacks, helpers) {
      if (!container) {
        throw new TypeError("[OLMShellViews] renderLiveChrome: container element is required");
      }
      var doc = (helpers && helpers.doc) || container.ownerDocument || document;
      var DecoArt = getDecoArt(helpers);
      var OLMLayout = getOLMLayout(helpers);
      var cb = callbacks || {};

      function mergeLiveState(base, patch) {
        var next = Object.assign({}, base, patch || {});
        next.seizeOverride = Object.assign(
          { active: false, available: false, spent: false, shooterInitials: "", targetInitials: "", targetGrace: null, secsRemaining: 5 },
          (base && base.seizeOverride) || {},
          (patch && patch.seizeOverride) || {}
        );
        return next;
      }

      var state = mergeLiveState({
        stageMode: "live", seatCount: 5, isMyTurn: true, activeInitials: "A.K.",
        tableCode: "", phase: "TALK", isBonus: false, secsRemaining: 42, totalSecs: null,
        metaText: "", telemetryText: null, telemetryLethal: false,
        whisperTicker: "TABLE WHISPERS · TAP TO SPEAK", whispersLocked: false,
        ledgerLocked: false, actionEnabled: true, actionLabel: "YOUR MOVE",
        actionSubLabel: "TAP TO ACT", actionLockedTag: "WAIT TURN",
        winner: null, youSeat: null, eventBarRows: [],
        relicCount: 0, relicsLocked: false, seats: null, previewSeats: null,
        viewportW: null, viewportH: null
      }, initialState || {});

      if (Array.isArray(state.seats) && state.seats.length > 0) {
        state.seatCount = clampSeatCount(state.seats.length);
        if (!initialState || initialState.stageMode == null) state.stageMode = "preview";
      } else if (Array.isArray(state.previewSeats) && state.previewSeats.length > 0) {
        state.seatCount = clampSeatCount(state.previewSeats.length);
        if (!initialState || initialState.stageMode == null) state.stageMode = "preview";
      } else {
        state.seatCount = clampSeatCount(state.seatCount);
      }

      var currentGeom = null;
      var whisperComposeOpen = false;
      var destroyed = false;
      var assetsReady = false;
      var lastIconSig = { ledger: null, relics: null };
      var lastPreviewSig = "";
      var listeners = [];

      function on(target, type, handler, opts) {
        if (!target || typeof target.addEventListener !== "function") return;
        target.addEventListener(type, handler, opts);
        listeners.push({ target: target, type: type, handler: handler, opts: opts });
      }

      var rootEl = createEl(doc, "section", {
        id: "olm-live-shell",
        className: "olm-shell-screen olm-shell-live is-active",
        "data-screen": "live", "data-olm-screen": "live",
        "data-tier": "standard-mobile", "data-olm-tier": "standard-mobile", "data-olm-mode": "mobile",
        "data-phase": "TALK", "data-lethal": "false", "data-seize-active": "false",
        "data-your-move": "false", "data-move-mode": "talk",
        "aria-label": "Live Match Sanctum"
      });

      // Band 1: Top Bar (2-line K2 stack: Line 1 YOUR TURN · A.K., Line 2 PHASE · 00:42 · META)
      var topBarEl = createEl(doc, "header", { id: "olm-live-topbar", className: "olm-shell-topbar", role: "banner" });
      var exitBtn = createEl(doc, "button", { id: "olm-live-exit", className: "olm-shell-topbar__exit", type: "button", "aria-label": "Exit Match" }, "‹ EXIT");
      exitBtn.style.whiteSpace = "nowrap";

      var statusEl = createEl(doc, "div", { id: "olm-live-status", className: "olm-shell-topbar__center", "aria-live": "polite" });
      statusEl.style.gap = "2px";
      var turnEl = createEl(doc, "div", { id: "olm-live-turn", className: "olm-shell-topbar__phase" });
      var statusSubEl = createEl(doc, "div", { className: "olm-shell-topbar__meta" });
      statusSubEl.style.display = "inline-flex";
      statusSubEl.style.alignItems = "center";
      statusSubEl.style.justifyContent = "center";
      statusSubEl.style.gap = "8px";
      var phaseEl = createEl(doc, "span", { id: "olm-live-phase", "data-lethal": "false" });
      var clockDot = createEl(doc, "span", { "aria-hidden": "true" }, "·");
      clockDot.style.color = PALETTE.ASH_DARK;
      var clockEl = createEl(doc, "span", { id: "olm-live-clock", className: "ol-num-tabular", "data-lethal": "false" });
      var metaEl = createEl(doc, "span", { id: "olm-live-meta", hidden: true });
      statusSubEl.appendChild(phaseEl);
      statusSubEl.appendChild(clockDot);
      statusSubEl.appendChild(clockEl);
      statusSubEl.appendChild(metaEl);
      statusEl.appendChild(turnEl);
      statusEl.appendChild(statusSubEl);

      var codexBtn = createEl(doc, "button", { id: "olm-live-codex", className: "olm-shell-topbar__help", type: "button", "aria-label": "Angel's Codex" }, "?");
      topBarEl.appendChild(exitBtn);
      topBarEl.appendChild(statusEl);
      topBarEl.appendChild(codexBtn);
      rootEl.appendChild(topBarEl);

      // Band 2: Unbroken 2px Hairline Timer
      var timerTrackEl = createEl(doc, "div", {
        id: "olm-live-timer-track", className: "olm-shell-timer",
        role: "progressbar", "aria-label": "Turn timer", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": "100"
      });
      var timerFillEl = createEl(doc, "div", { id: "olm-live-timer-fill", className: "olm-shell-timer__fill", "data-lethal": "false" });
      timerTrackEl.appendChild(timerFillEl);
      rootEl.appendChild(timerTrackEl);

      // Band 3: Sanctum Stage
      var stageEl = createEl(doc, "main", {
        id: "olm-live-stage", className: "olm-shell-live__stage",
        "data-stage-mode": state.stageMode, "data-seat-count": String(state.seatCount)
      });
      var canvasSlotEl = createEl(doc, "div", { id: "olm-live-canvas-slot" });
      var previewLayerEl = createEl(doc, "div", { id: "olm-live-preview-layer", hidden: true });
      previewLayerEl.style.position = "relative";
      previewLayerEl.style.width = "100%";
      previewLayerEl.style.height = "100%";
      var previewRingCanvas = createEl(doc, "canvas", { id: "olm-live-preview-ring", className: "ol-pixel" });
      var previewEyeCanvas = createEl(doc, "canvas", { id: "olm-live-preview-eye", className: "ol-pixel" });
      var previewAltarEl = createEl(doc, "div", { id: "olm-live-preview-altar", hidden: true });
      previewAltarEl.style.display = "inline-flex";
      previewAltarEl.style.alignItems = "center";
      previewAltarEl.style.justifyContent = "center";
      previewAltarEl.style.padding = "0 12px";
      previewAltarEl.style.backgroundColor = PALETTE.ABYSS;
      previewAltarEl.style.fontFamily = "var(--ol-font-mono)";
      previewAltarEl.style.fontSize = "10px";
      previewAltarEl.style.letterSpacing = "0.16em";
      previewAltarEl.style.textTransform = "uppercase";
      var previewSeatsEl = createEl(doc, "div", { id: "olm-live-preview-seats" });
      previewLayerEl.appendChild(previewRingCanvas);
      previewLayerEl.appendChild(previewEyeCanvas);
      previewLayerEl.appendChild(previewAltarEl);
      previewLayerEl.appendChild(previewSeatsEl);

      var telemetryEl = createEl(doc, "div", { id: "olm-live-telemetry", hidden: true });
      var telemetryTextEl = createEl(doc, "span", { id: "olm-live-telemetry-text" });
      telemetryEl.appendChild(telemetryTextEl);
      var eventBarEl = createEl(doc, "div", {
        id: "olm-live-eventbar",
        className: "olm-eventbar",
        role: "log",
        "aria-live": "off",
        "aria-label": "Live Event Feed",
        hidden: true
      });
      stageEl.appendChild(canvasSlotEl);
      stageEl.appendChild(previewLayerEl);
      stageEl.appendChild(telemetryEl);
      stageEl.appendChild(eventBarEl);
      rootEl.appendChild(stageEl);

      // Band 4: Whispers Strip (single-line ellipsis on #olm-live-whispers-line, zero duplicate SPEAK)
      var whispersEl = createEl(doc, "section", {
        id: "olm-live-whispers", className: "olm-shell-whispers",
        "data-whispers-mode": "ticker", "data-whispers-locked": "false", "aria-label": "Table Whispers"
      });
      var whispersTickerBtn = createEl(doc, "button", {
        id: "olm-live-whispers-ticker", className: "olm-shell-whispers__marquee",
        type: "button", "data-locked": "false", "aria-label": "Open table whisper input"
      });
      whispersTickerBtn.appendChild(createEl(doc, "span", { "aria-hidden": "true" }, "+"));
      var whispersLineEl = createEl(doc, "span", { id: "olm-live-whispers-line" });
      whispersLineEl.style.flex = "1 1 auto";
      whispersLineEl.style.minWidth = "0";
      whispersLineEl.style.whiteSpace = "nowrap";
      whispersLineEl.style.overflow = "hidden";
      whispersLineEl.style.textOverflow = "ellipsis";
      whispersLineEl.style.textAlign = "left";
      var whispersTagEl = createEl(doc, "span", { id: "olm-live-whispers-tag" }, "");
      whispersTagEl.style.flex = "0 0 auto";
      whispersTickerBtn.appendChild(whispersLineEl);
      whispersTickerBtn.appendChild(whispersTagEl);

      var whispersFormEl = createEl(doc, "form", { id: "olm-live-whispers-form", className: "olm-shell-whispers__composer", autocomplete: "off", hidden: true });
      var whispersInputEl = createEl(doc, "input", {
        id: "olm-live-whispers-input", type: "text",
        maxlength: "200", enterkeyhint: "send", placeholder: "WHISPER TO THE TABLE...", "aria-label": "Whisper message"
      });
      var whispersSendBtn = createEl(doc, "button", { id: "olm-live-whispers-send", className: "ol-locked", type: "submit", "data-locked": "true", disabled: true }, "SEND");
      var whispersCloseBtn = createEl(doc, "button", { id: "olm-live-whispers-close", type: "button", "aria-label": "Cancel whisper" }, "✕");
      whispersFormEl.appendChild(whispersInputEl);
      whispersFormEl.appendChild(whispersSendBtn);
      whispersFormEl.appendChild(whispersCloseBtn);
      whispersEl.appendChild(whispersTickerBtn);
      whispersEl.appendChild(whispersFormEl);
      rootEl.appendChild(whispersEl);

      // Band 5: Unified 2-Column Dock (Left: YOU Reliquary | Right: YOUR MOVE · RELICS · LEDGER) + Reactive SEIZE Override
      var dockWrapEl = createEl(doc, "footer", { id: "olm-live-dock-wrap", className: "olm-shell-dock-wrap", role: "contentinfo" });
      var dockEl = createEl(doc, "div", { id: "olm-live-dock", className: "olm-shell-dock olm-shell-dock--reliquary", "aria-hidden": "false" });

      var youReliquaryEl = createEl(doc, "div", {
        id: "olm-you-reliquary",
        className: "olm-you-reliquary",
        "data-seat-id": "",
        "data-side": "saint",
        "data-active": "false",
        "data-move-mode": "talk",
        "data-claimed": "false",
        "data-fading": "false",
        "data-lethal-target": "false",
        "data-pick-legal": "false",
        "data-pick-mode": ""
      });
      var youWellEl = createEl(doc, "div", { className: "olm-you-reliquary__well" });
      var youPortraitEl = createEl(doc, "div", { id: "olm-you-portrait", className: "olm-you-reliquary__portrait" });
      youWellEl.appendChild(youPortraitEl);
      var youMetaEl = createEl(doc, "div", { className: "olm-you-reliquary__meta" });
      var youHeaderEl = createEl(doc, "div", { className: "olm-you-reliquary__header" });
      var youNameEl = createEl(doc, "span", { id: "olm-you-name", className: "olm-you-reliquary__name" }, "A.K.");
      var youTagEl = createEl(doc, "span", { className: "olm-you-reliquary__tag" }, "YOU");
      youHeaderEl.appendChild(youNameEl);
      youHeaderEl.appendChild(youTagEl);
      var youPipsEl = createEl(doc, "div", { id: "olm-you-grace-pips", className: "olm-you-reliquary__pips", "aria-label": "Your Grace" });
      var youBadgesEl = createEl(doc, "div", { id: "olm-you-badges", className: "olm-you-reliquary__badges", "aria-label": "Your Statuses" });
      youMetaEl.appendChild(youHeaderEl);
      youMetaEl.appendChild(youPipsEl);
      youMetaEl.appendChild(youBadgesEl);
      youReliquaryEl.appendChild(youWellEl);
      youReliquaryEl.appendChild(youMetaEl);

      var dockControlsEl = createEl(doc, "div", { id: "olm-dock-controls", className: "olm-shell-dock__controls" });

      var actionBtn = createEl(doc, "button", { id: "olm-dock-action", className: "olm-shell-dock__podium", type: "button", "data-locked": "false", "data-lethal": "false" });
      var actionLabelEl = createEl(doc, "span", { id: "olm-dock-action-label" });
      var actionSubEl = createEl(doc, "span", { id: "olm-dock-action-sub" });
      actionBtn.appendChild(actionLabelEl);
      actionBtn.appendChild(actionSubEl);

      var relicsBtn = createEl(doc, "button", { id: "olm-dock-relics", className: "olm-shell-dock__wing", type: "button", "data-locked": "false" });
      var relicsIconHost = createEl(doc, "span", { id: "olm-dock-relics-icon", "aria-hidden": "true" });
      var relicsBadgeEl = createEl(doc, "span", { id: "olm-dock-relics-badge", className: "olm-shell-dock__count-seal", "data-empty": "true" });
      var relicsDiamondSvg = doc.createElementNS(SVG_NS, "svg");
      relicsDiamondSvg.setAttribute("class", "ol-pixel");
      relicsDiamondSvg.setAttribute("width", "17");
      relicsDiamondSvg.setAttribute("height", "17");
      relicsDiamondSvg.setAttribute("viewBox", "0 0 21 21");
      relicsDiamondSvg.setAttribute("shape-rendering", "crispEdges");
      relicsDiamondSvg.setAttribute("aria-hidden", "true");
      relicsDiamondSvg.style.position = "absolute";
      relicsDiamondSvg.style.inset = "0";
      var relicsCountEl = createEl(doc, "span", { id: "olm-dock-relics-count", className: "ol-num-tabular" }, "0");
      relicsBadgeEl.appendChild(relicsDiamondSvg);
      relicsBadgeEl.appendChild(relicsCountEl);
      relicsBtn.appendChild(relicsIconHost);
      relicsBtn.appendChild(relicsBadgeEl);
      relicsBtn.appendChild(createEl(doc, "span", {}, "RELICS"));

      var ledgerBtn = createEl(doc, "button", { id: "olm-dock-ledger", className: "olm-shell-dock__wing", type: "button", "data-locked": "false" });
      var ledgerIconHost = createEl(doc, "span", { id: "olm-dock-ledger-icon", "aria-hidden": "true" });
      ledgerBtn.appendChild(ledgerIconHost);
      ledgerBtn.appendChild(createEl(doc, "span", {}, "LEDGER"));

      dockControlsEl.appendChild(actionBtn);
      dockControlsEl.appendChild(relicsBtn);
      dockControlsEl.appendChild(ledgerBtn);

      dockEl.appendChild(youReliquaryEl);
      dockEl.appendChild(dockControlsEl);
      dockWrapEl.appendChild(dockEl);

      // Reactive SEIZE · RE-AIM Bar (Zero-AA crimson via 1-bit borders + 1-bit pixel canvas clock)
      var seizeBarEl = createEl(doc, "div", {
        id: "olm-live-seize-bar", className: "olm-shell-seize-bar",
        "data-available": "false", "data-spent": "false", hidden: true
      });
      var seizePerilRowEl = createEl(doc, "div", { className: "olm-seize-peril-row olm-shell-seize-bar__peril" });
      seizePerilRowEl.style.color = PALETTE.STARK;
      seizePerilRowEl.style.borderBottom = "1px solid #C8102E";
      seizePerilRowEl.style.paddingBottom = "2px";
      var seizePerilTextEl = createEl(doc, "span", { id: "olm-seize-peril-text" });
      seizePerilTextEl.style.color = PALETTE.STARK;
      var seizeClockEl = createEl(doc, "span", { id: "olm-seize-clock", className: "ol-num-tabular" });
      seizePerilRowEl.appendChild(seizePerilTextEl);
      seizePerilRowEl.appendChild(seizeClockEl);

      var seizeActionsEl = createEl(doc, "div", { className: "olm-shell-seize-bar__actions" });
      var seizeTriggerBtn = createEl(doc, "button", {
        id: "olm-seize-trigger", className: "olm-shell-seize-bar__cta olm-shell-cta--lethal",
        type: "button", "data-locked": "false"
      });
      var seizeCtaLabelEl = createEl(doc, "span", { id: "olm-seize-cta-label" }, "SEIZE · RE-AIM");
      var seizeCtaSubEl = createEl(doc, "span", { id: "olm-seize-cta-sub" }, "SACRED RITE · 0 PTS · REDIRECT");
      seizeCtaSubEl.style.color = PALETTE.ASH_LIGHT; // Pure neutral gray -> 0 illegal chroma AA pixels!
      seizeTriggerBtn.appendChild(seizeCtaLabelEl);
      seizeTriggerBtn.appendChild(seizeCtaSubEl);
      var seizePassBtn = createEl(doc, "button", { id: "olm-seize-pass", className: "olm-shell-seize-bar__pass", type: "button" }, "HOLD / PASS");
      seizeActionsEl.appendChild(seizeTriggerBtn);
      seizeActionsEl.appendChild(seizePassBtn);

      seizeBarEl.appendChild(seizePerilRowEl);
      seizeBarEl.appendChild(seizeActionsEl);
      dockWrapEl.appendChild(seizeBarEl);
      rootEl.appendChild(dockWrapEl);
      var fxOverlayCanvas = createEl(doc, "canvas", {
        id: "olm-live-fx-overlay",
        className: "ol-pixel olm-live-fx-overlay",
        "aria-hidden": "true"
      });
      rootEl.appendChild(fxOverlayCanvas);

      function mountDockIcon(hostEl, iconIdx, isLocked) {
        while (hostEl.firstChild) hostEl.removeChild(hostEl.firstChild);
        if (!DecoArt || !DecoArt.Assets || typeof DecoArt.Assets.createIconEl !== "function") return;
        var iconEl = DecoArt.Assets.createIconEl(iconIdx, 16, { variant: isLocked ? "locked" : "clean" });
        if (iconEl) {
          iconEl.classList.add("ol-pixel");
          iconEl.style.width = "16px";
          iconEl.style.height = "16px";
          iconEl.style.display = "block";
          iconEl.style.imageRendering = "pixelated";
          hostEl.appendChild(iconEl);
        }
      }

      function syncWhisperSendLock() {
        applyLiveLockedAttrs(whispersSendBtn, whispersInputEl.value.trim().length === 0);
      }

      function setWhisperCompose(open, notify) {
        var nextOpen = Boolean(open) && !state.whispersLocked;
        whisperComposeOpen = nextOpen;
        whispersEl.setAttribute("data-whispers-mode", nextOpen ? "compose" : "ticker");
        whispersTickerBtn.hidden = nextOpen;
        whispersFormEl.hidden = !nextOpen;
        if (nextOpen) {
          syncWhisperSendLock();
          if (typeof whispersInputEl.focus === "function") whispersInputEl.focus();
        }
        renderEventBar();
        if (notify && typeof cb.onWhispersToggle === "function") cb.onWhispersToggle(nextOpen);
      }

      function syncTimerFillWidth() {
        var phase = normalizeLivePhase(state.phase, state.isBonus);
        var total = (typeof state.totalSecs === "number" && state.totalSecs > 0) ? state.totalSecs : (DEFAULT_PHASE_SECS[phase] || 60);
        var secs = (typeof state.secsRemaining === "number" && Number.isFinite(state.secsRemaining)) ? state.secsRemaining : 0;
        var ratio = total > 0 ? Math.max(0, Math.min(1, secs / total)) : 0;
        var trackW = (currentGeom && currentGeom.stage && currentGeom.stage.w) ? currentGeom.stage.w : Math.max(1, Math.round(timerTrackEl.clientWidth || 360));
        timerFillEl.style.width = Math.round(trackW * ratio) + "px";
        timerTrackEl.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
      }

      function renderPreviewStage() {
        var isPreview = state.stageMode === "preview" || (Array.isArray(state.seats) && state.seats.length > 0);
        stageEl.setAttribute("data-stage-mode", isPreview ? "preview" : "live");
        stageEl.setAttribute("data-seat-count", String(state.seatCount));
        previewLayerEl.hidden = !isPreview;
        canvasSlotEl.hidden = isPreview;
        if (!isPreview || !currentGeom) return;

        var geom = currentGeom;
        var phase = normalizeLivePhase(state.phase, state.isBonus);
        var lethalEye = Boolean(phase === "AIMING");
        var src = Array.isArray(state.seats) && state.seats.length > 0 ? state.seats : (Array.isArray(state.previewSeats) && state.previewSeats.length > 0 ? state.previewSeats : null);
        var seatsData = [];
        for (var i = 0; i < geom.seatCount; i++) {
          var base = DEFAULT_PREVIEW_ROSTER[i % DEFAULT_PREVIEW_ROSTER.length];
          var item = src && src[i] ? src[i] : base;
          var sideRaw = String(item.side || item.team || base.side).toLowerCase();
          var gVal = item.grace != null ? Math.max(0, Math.min(5, Math.round(Number(item.grace)))) : base.grace;
          seatsData.push({
            initials: String(item.initials || item.name || base.initials).toUpperCase(),
            portrait: Number.isFinite(Number(item.portrait)) ? (((Number(item.portrait) | 0) % 12) + 12) % 12 : base.portrait,
            side: (sideRaw === "saint" || sideRaw === "red") ? "saint" : "sinner",
            grace: gVal,
            isActiveTurn: Boolean(item.isActiveTurn || item.active),
            isClaimed: Boolean(item.isClaimed || item.claimed || item.dead || gVal === 0),
            isTargeted: Boolean(item.isTargeted || item.targeted),
            isLocal: item.isLocal != null ? Boolean(item.isLocal) : (i === 0)
          });
        }

        var sig = JSON.stringify({ w: geom.stage.w, h: geom.stage.h, n: geom.seatCount, lethalEye: lethalEye, assetsReady: assetsReady, seats: seatsData });
        if (sig === lastPreviewSig) return;
        lastPreviewSig = sig;

        // 1. Stage Backdrop: Subtle outer Sanctum frame + desktop flanking pilasters (prevents >97% vacuous black on 1280/1920!) + 1px #444444 Meridian Ring
        var ringCtx = preparePixelCanvas(previewRingCanvas, geom.stage.w, geom.stage.h);
        if (DecoArt && DecoArt.Primitives) {
          DecoArt.Primitives.drawZigguratFrame(ringCtx, 2, 2, Math.max(32, geom.stage.w - 4), Math.max(32, geom.stage.h - 4), {
            tier: "compact", color: DecoArt.PALETTE.ASH_DARK, innerColor: DecoArt.PALETTE.ASH_DARK,
            outerWeight: 1, gutter: 2, innerRule: false, bg: null, danger: false, lethal: false
          });
          if (geom.stage.w >= 1100) {
            var pilH = Math.max(120, geom.stage.h - 36);
            var pilOpts = {
              color: DecoArt.PALETTE.ASH_MID, fluteColor: DecoArt.PALETTE.ASH_DARK,
              capital: true, plinth: true, bayerRelief: true, bayerDensity: 0.14, danger: false, lethal: false
            };
            DecoArt.Primitives.drawFlutedPilaster(ringCtx, 14, 18, 11, pilH, pilOpts);
            DecoArt.Primitives.drawFlutedPilaster(ringCtx, geom.stage.w - 25, 18, 11, pilH, pilOpts);
            if (geom.stage.w >= 1600) {
              DecoArt.Primitives.drawFlutedPilaster(ringCtx, 42, 34, 9, pilH - 32, {
                color: DecoArt.PALETTE.ASH_DARK, fluteColor: DecoArt.PALETTE.ASH_DARK,
                capital: true, plinth: true, bayerRelief: true, bayerDensity: 0.12, danger: false, lethal: false
              });
              DecoArt.Primitives.drawFlutedPilaster(ringCtx, geom.stage.w - 51, 34, 9, pilH - 32, {
                color: DecoArt.PALETTE.ASH_DARK, fluteColor: DecoArt.PALETTE.ASH_DARK,
                capital: true, plinth: true, bayerRelief: true, bayerDensity: 0.12, danger: false, lethal: false
              });
            }
          }
        }

        var rcx = geom.ring.cx - geom.stage.x;
        var rcy = geom.ring.cy - geom.stage.y;
        var powExp = 2 / (geom.ring.expN || 2.6);
        var steps = Math.max(360, Math.round((geom.ring.rx + geom.ring.ry) * 4));
        ringCtx.fillStyle = PALETTE.ASH_DARK;
        for (var k = 0; k < steps; k++) {
          var t = (2 * Math.PI * k) / steps;
          var ct = Math.cos(t), stSin = Math.sin(t);
          var px = Math.round(rcx + geom.ring.rx * (ct < 0 ? -1 : 1) * Math.pow(Math.abs(ct), powExp));
          var py = Math.round(rcy + geom.ring.ry * (stSin < 0 ? -1 : 1) * Math.pow(Math.abs(stSin), powExp));
          if (px >= 0 && px < geom.stage.w && py >= 0 && py < geom.stage.h) ringCtx.fillRect(px, py, 1, 1);
        }

        // 2. Central All-Seeing Eye (exact integer upscale via drawEye so 2x Eye fills 290x194 dead-center!)
        previewEyeCanvas.style.position = "absolute";
        previewEyeCanvas.style.left = (geom.eye.x - geom.stage.x) + "px";
        previewEyeCanvas.style.top = (geom.eye.y - geom.stage.y) + "px";
        if (DecoArt && DecoArt.Eye) {
          drawEye(previewEyeCanvas, {
            state: lethalEye ? "live_threat" : "watchful",
            preset: geom.eye.preset,
            pixelScale: geom.eye.scale,
            showSunburst: true,
            beam: false
          }, helpers);
        }

        // 3. Southern Stepped Altar Plaque (pure #FFFFFF text + 2px #C8102E border when lethal -> 0 AA fringe!)
        previewAltarEl.hidden = false;
        previewAltarEl.style.position = "absolute";
        previewAltarEl.style.top = (geom.eye.altarPlaqueY - geom.stage.y) + "px";
        previewAltarEl.style.left = "0";
        previewAltarEl.style.right = "0";
        previewAltarEl.style.margin = "0 auto";
        previewAltarEl.style.width = "fit-content";
        previewAltarEl.style.height = geom.eye.altarPlaqueH + "px";
        previewAltarEl.style.color = PALETTE.STARK;
        previewAltarEl.style.border = lethalEye ? "2px solid #C8102E" : "1px solid #444444";
        previewAltarEl.setAttribute("data-lethal", lethalEye ? "true" : "false");
        previewAltarEl.textContent = (lethalEye ? "LIVE THREAT · " : "SANCTUM · ") + geom.seatCount + " SOULS";

        // 4. Framed Seat Reliquaries (Saint solid white plate vs Sinner double-ruled plate, crimson targeting in AIMING)
        while (previewSeatsEl.firstChild) previewSeatsEl.removeChild(previewSeatsEl.firstChild);
        for (var j = 0; j < geom.seats.length; j++) {
          var box = geom.seats[j];
          var sd = seatsData[j];
          var isThreat = lethalEye && (sd.isTargeted || (!sd.isClaimed && sd.grace <= 2));
          var seatEl = createEl(doc, "div", {
            "data-seat-idx": String(box.index), "data-side": sd.side,
            "data-active": sd.isActiveTurn ? "true" : "false",
            "data-claimed": sd.isClaimed ? "true" : "false",
            "data-targeted": isThreat ? "true" : "false"
          });
          seatEl.style.position = "absolute";
          seatEl.style.left = (box.x - geom.stage.x) + "px";
          seatEl.style.top = (box.y - geom.stage.y) + "px";
          seatEl.style.width = box.w + "px";
          seatEl.style.height = box.h + "px";
          seatEl.style.boxSizing = "border-box";
          seatEl.style.display = "flex";
          seatEl.style.flexDirection = box.pipPlacement === "right" ? "row" : "column";
          seatEl.style.alignItems = "center";
          seatEl.style.justifyContent = "center";
          seatEl.style.gap = "2px";
          seatEl.style.padding = "2px";
          seatEl.style.overflow = "hidden";
          seatEl.style.backgroundColor = PALETTE.ABYSS;
          seatEl.style.border = isThreat
            ? "2px solid #C8102E"
            : (sd.isActiveTurn ? "2px solid #FFFFFF" : (sd.isClaimed ? "1px dotted #666666" : "1px solid #888888"));

          var mainCol = createEl(doc, "div", {});
          mainCol.style.display = "flex";
          mainCol.style.flexDirection = "column";
          mainCol.style.alignItems = "center";
          mainCol.style.gap = "2px";

          var faceWell = createEl(doc, "div", {});
          faceWell.style.width = box.portraitPx + "px";
          faceWell.style.height = box.portraitPx + "px";
          faceWell.style.flex = "0 0 auto";
          if (assetsReady && DecoArt && DecoArt.Assets) {
            faceWell.appendChild(renderPortraitCanvas(sd.portrait, box.portraitScale, { doc: doc, claimed: sd.isClaimed }, helpers));
          }
          mainCol.appendChild(faceWell);

          var plateEl = createEl(doc, "div", {}, sd.isClaimed ? "CLAIMED" : sd.initials);
          plateEl.style.width = "100%";
          plateEl.style.textAlign = "center";
          plateEl.style.fontFamily = "var(--ol-font-mono)";
          plateEl.style.fontSize = "10px";
          plateEl.style.fontWeight = "700";
          plateEl.style.lineHeight = "1.2";
          plateEl.style.letterSpacing = "0.08em";
          if (sd.isClaimed) {
            plateEl.style.backgroundColor = PALETTE.ABYSS;
            plateEl.style.color = PALETTE.ASH_MID;
          } else if (sd.side === "saint") {
            plateEl.style.backgroundColor = PALETTE.STARK;
            plateEl.style.color = PALETTE.ABYSS;
          } else {
            plateEl.style.backgroundColor = PALETTE.ABYSS;
            plateEl.style.color = PALETTE.STARK;
            plateEl.style.borderTop = "1px solid #666666";
            plateEl.style.borderBottom = "1px solid #666666";
          }
          mainCol.appendChild(plateEl);

          var pipCanvas = createEl(doc, "canvas", { className: "ol-pixel" });
          if (DecoArt && DecoArt.Board && typeof DecoArt.Board.drawGracePips === "function") {
            DecoArt.Board.drawGracePips(pipCanvas, sd.grace, 5, {
              compact: box.portraitScale === 1, scale: 1, displayScale: 1,
              orientation: box.pipPlacement === "right" ? "vertical" : "horizontal"
            });
          }
          seatEl.appendChild(mainCol);
          seatEl.appendChild(pipCanvas);
          previewSeatsEl.appendChild(seatEl);
        }
      }

      function applyGeometryToDOM(geom) {
        currentGeom = geom;
        if (!geom) return;
        var vp = geom.viewport || {};
        var ch = geom.chrome || {};
        var stg = geom.stage || {};
        rootEl.setAttribute("data-tier", vp.tier || "standard-mobile");
        rootEl.setAttribute("data-olm-tier", vp.tier || "standard-mobile");
        rootEl.setAttribute("data-olm-mode", vp.mode || "mobile");
        if (OLMLayout && typeof OLMLayout.applyGeometryTokens === "function") {
          OLMLayout.applyGeometryTokens(rootEl, geom);
        }
        var dockH = ch.dock ? ch.dock.h : 72;
        var dockW = ch.dock ? ch.dock.w : stg.w;
        rootEl.style.setProperty("--olm-dock-max-w", dockW + "px");
        turnEl.style.fontSize = vp.tier === "compact-mobile" ? "13px" : "";
        whispersInputEl.style.fontSize = (vp.width < 1024) ? "16px" : "13px";
        var isDesktopLike = Boolean(vp.width >= 768);
        var badgeSz = isDesktopLike ? "21" : "15";
        relicsBadgeEl.style.right = "";
        relicsBadgeEl.style.top = "";
        relicsBadgeEl.style.width = "";
        relicsBadgeEl.style.height = "";
        relicsDiamondSvg.setAttribute("width", badgeSz);
        relicsDiamondSvg.setAttribute("height", badgeSz);
        metaEl.hidden = !(vp.width >= 768 && Boolean(state.metaText));
        actionSubEl.hidden = dockH < 54 && state.actionEnabled;
        seizeCtaSubEl.hidden = dockH < 54;
        syncTimerFillWidth();
        renderYouReliquary();
        renderEventBar();
        renderPreviewStage();
        if (typeof cb.onStageResize === "function") cb.onStageResize(geom);
      }

      var lastYouPortraitSig = "";
      var lastYouPipsSig = "";
      var lastYouBadgesSig = "";
      var lastEventBarSig = "";

      function renderYouReliquary() {
        var ys = state.youSeat || null;
        var geomW = (currentGeom && currentGeom.viewport && currentGeom.viewport.width) ? currentGeom.viewport.width : 390;
        var winW = (typeof window !== "undefined" && Number.isFinite(window.innerWidth) && window.innerWidth > 0) ? window.innerWidth : geomW;
        var vpW = Math.min(geomW, winW);
        var pScale = vpW >= 768
          ? ((currentGeom && currentGeom.chrome && currentGeom.chrome.dock && currentGeom.chrome.dock.youPortraitScale) || 2)
          : 1;
        var pPx = PORTRAIT_NATIVE_PX * pScale;

        var phase = normalizeLivePhase(state.phase, state.isBonus);
        var isYourMove = Boolean(state.isMyTurn && state.winner == null);
        var moveMode = (phase === "TALK" && !state.isBonus) ? "talk" : "action";

        var sideRaw = ys ? String(ys.side || ys.team || "saint").toLowerCase() : "saint";
        var side = (sideRaw === "sinner" || sideRaw === "blue") ? "sinner"
          : (sideRaw === "ffa" ? "ffa" : "saint");
        var claimed = Boolean(ys && (ys.isClaimed || ys.claimed || ys.alive === false || (ys.grace != null && Number(ys.grace) <= 0)));
        var grace = claimed ? 0 : Math.max(0, Math.min(5, Math.round(Number(ys && ys.grace != null ? ys.grace : 3))));
        var maxGrace = Math.max(1, Math.min(5, Math.round(Number(ys && ys.maxGrace != null ? ys.maxGrace : 5))));
        var fading = Boolean(!claimed && grace >= 1 && grace <= 2);
        var isActive = Boolean(!claimed && (ys && ys.isActiveTurn != null ? ys.isActiveTurn : isYourMove));
        var initials = claimed
          ? "CLAIMED"
          : String((ys && ys.initials) || state.activeInitials || "YOU").toUpperCase().slice(0, 7);
        var portraitIdx = ys && Number.isFinite(Number(ys.portrait)) ? (((Number(ys.portrait) | 0) % 12) + 12) % 12 : 0;

        if (ys && ys.id != null) {
          youReliquaryEl.setAttribute("data-seat-id", String(ys.id));
        }
        youReliquaryEl.setAttribute("data-side", side);
        youReliquaryEl.setAttribute("data-active", isActive ? "true" : "false");
        youReliquaryEl.setAttribute("data-move-mode", moveMode);
        youReliquaryEl.setAttribute("data-claimed", claimed ? "true" : "false");
        youReliquaryEl.setAttribute("data-fading", fading ? "true" : "false");
        youReliquaryEl.setAttribute("data-lethal-target", Boolean(ys && ys.isLethalTarget) ? "true" : "false");
        if (ys && ys.pickLegal != null) {
          youReliquaryEl.setAttribute("data-pick-legal", ys.pickLegal ? "true" : "false");
          youReliquaryEl.setAttribute("data-pick-mode", ys.pickMode ? String(ys.pickMode) : "");
        }
        youNameEl.textContent = initials;
        youTagEl.hidden = claimed;

        youPortraitEl.style.width = pPx + "px";
        youPortraitEl.style.height = pPx + "px";
        var youLoop = (ys && ys.avatar_loop) || null;
        var pSig = portraitIdx + ":" + pScale + ":" + (claimed ? "1" : "0") + ":" + (assetsReady ? "1" : "0") + ":" + (youLoop && youLoop.bits ? youLoop.bits.slice(0, 16) : "");
        if (pSig !== lastYouPortraitSig) {
          lastYouPortraitSig = pSig;
          while (youPortraitEl.firstChild) youPortraitEl.removeChild(youPortraitEl.firstChild);
          if (youLoop || (DecoArt && DecoArt.Assets)) {
            youPortraitEl.appendChild(renderPortraitCanvas(portraitIdx, pScale, { doc: doc, claimed: claimed, avatar_loop: youLoop, animate: true }, helpers));
          }
        }

        var pipSig = grace + ":" + maxGrace + ":" + (claimed ? "1" : "0");
        if (pipSig !== lastYouPipsSig) {
          lastYouPipsSig = pipSig;
          while (youPipsEl.firstChild) youPipsEl.removeChild(youPipsEl.firstChild);
          if (DecoArt && DecoArt.Board && typeof DecoArt.Board.drawGracePips === "function") {
            var pipCanvas = createEl(doc, "canvas", { className: "ol-pixel" });
            DecoArt.Board.drawGracePips(pipCanvas, grace, maxGrace, {
              compact: true, scale: 1, displayScale: 1, orientation: "horizontal"
            });
            youPipsEl.appendChild(pipCanvas);
          } else {
            var pipSvg = doc.createElementNS(SVG_NS, "svg");
            pipSvg.setAttribute("class", "ol-pixel");
            pipSvg.setAttribute("width", String(maxGrace * 8));
            pipSvg.setAttribute("height", "9");
            pipSvg.setAttribute("viewBox", "0 0 " + (maxGrace * 8) + " 9");
            pipSvg.setAttribute("shape-rendering", "crispEdges");
            for (var pi = 0; pi < maxGrace; pi++) {
              var filled = pi < grace;
              var pr = doc.createElementNS(SVG_NS, "rect");
              pr.setAttribute("x", String(pi * 8 + 1));
              pr.setAttribute("y", "2");
              pr.setAttribute("width", "5");
              pr.setAttribute("height", "5");
              pr.setAttribute("fill", filled ? PALETTE.STARK : PALETTE.ABYSS);
              pr.setAttribute("stroke", filled ? PALETTE.STARK : PALETTE.ASH_MID);
              pr.setAttribute("stroke-width", "1");
              pipSvg.appendChild(pr);
            }
            youPipsEl.appendChild(pipSvg);
          }
        }

        var rawStatuses = (!claimed && ys && Array.isArray(ys.statuses)) ? ys.statuses : [];
        var bSig = rawStatuses.join(",");
        if (bSig !== lastYouBadgesSig) {
          lastYouBadgesSig = bSig;
          while (youBadgesEl.firstChild) youBadgesEl.removeChild(youBadgesEl.firstChild);
          for (var bi = 0; bi < Math.min(5, rawStatuses.length); bi++) {
            var bSvg = createYouBadgeSVG(doc, rawStatuses[bi]);
            if (bSvg) youBadgesEl.appendChild(bSvg);
          }
        }
      }

      function renderEventBar() {
        var seize = state.seizeOverride || {};
        var vpW = (currentGeom && currentGeom.viewport && currentGeom.viewport.width) ? currentGeom.viewport.width : 390;
        var limit = vpW >= 768 ? 3 : 2;
        var hideBar = Boolean(seize.active || (vpW < 768 && whisperComposeOpen));
        var rawRows = Array.isArray(state.eventBarRows) ? state.eventBarRows : [];
        var visible = [];
        for (var i = 0; i < rawRows.length; i++) {
          var r = rawRows[i];
          if (!r) continue;
          // Accept pre-formatted SymbolRow (checking barEligible !== false & kind !== 'reload') or raw public event
          var norm = (r.kind && r.icon) ? r : formatEventToSymbolRow(r, null);
          if (!norm || norm.barHidden === true || norm.barEligible === false || norm.kind === "reload" || norm.kind === "announce") continue;
          visible.push(norm);
        }
        if (visible.length > limit) visible = visible.slice(visible.length - limit);

        var sig = (hideBar ? "H" : "S") + ":" + limit + ":" + JSON.stringify(visible);
        if (sig === lastEventBarSig) return;
        lastEventBarSig = sig;

        eventBarEl.hidden = hideBar || visible.length === 0;
        while (eventBarEl.firstChild) eventBarEl.removeChild(eventBarEl.firstChild);
        if (eventBarEl.hidden) return;

        var ledgerRenderer = (typeof window !== "undefined" && window.OLMLedger && typeof window.OLMLedger.renderSymbolRow === "function")
          ? window.OLMLedger.renderSymbolRow
          : renderSymbolRow;
        for (var j = 0; j < visible.length; j++) {
          var rowEl = ledgerRenderer(visible[j], { mode: "bar", doc: doc });
          if (rowEl) eventBarEl.appendChild(rowEl);
        }
      }

      function syncStateToDOM() {
        var phase = normalizeLivePhase(state.phase, state.isBonus);
        var lethal = isLiveTimerLethal(state);
        var seize = state.seizeOverride || {};
        var seizeActive = Boolean(seize.active);
        var isYourMove = Boolean(state.isMyTurn && state.winner == null);
        var moveMode = (phase === "TALK" && !state.isBonus) ? "talk" : "action";

        rootEl.setAttribute("data-phase", phase);
        rootEl.setAttribute("data-lethal", lethal ? "true" : "false");
        rootEl.setAttribute("data-seize-active", seizeActive ? "true" : "false");
        rootEl.setAttribute("data-your-move", isYourMove ? "true" : "false");
        rootEl.setAttribute("data-move-mode", moveMode);

        turnEl.textContent = (state.secsRemaining == null && state.tableCode)
          ? ("TABLE · " + String(state.tableCode).toUpperCase())
          : (isYourMove
            ? (moveMode === "talk" ? "YOUR MOVE · TALK" : "YOUR MOVE · ACTION")
            : ("AWAITING · " + String(state.activeInitials || "A.K.").toUpperCase()));

        phaseEl.setAttribute("data-lethal", lethal ? "true" : "false");
        setZeroAACrimsonText(doc, phaseEl, phase, lethal, 2, helpers);

        clockEl.setAttribute("data-lethal", lethal ? "true" : "false");
        clockEl.classList.toggle("olm-shell-topbar__timer--lethal", lethal);
        setZeroAACrimsonText(doc, clockEl, formatLiveClock(state.secsRemaining), lethal, 2, helpers);

        metaEl.textContent = state.metaText ? ("· " + state.metaText) : "";
        if (currentGeom && currentGeom.viewport) metaEl.hidden = !(currentGeom.viewport.width >= 768 && Boolean(state.metaText));

        timerFillEl.setAttribute("data-lethal", lethal ? "true" : "false");
        timerFillEl.classList.toggle("olm-shell-timer__fill--lethal", lethal);
        syncTimerFillWidth();

        telemetryEl.hidden = !state.telemetryText;
        if (state.telemetryText) {
          telemetryTextEl.textContent = String(state.telemetryText);
          telemetryEl.setAttribute("data-lethal", state.telemetryLethal ? "true" : "false");
        }

        // Whispers: never duplicate "SPEAK SPEAK"
        var wLocked = Boolean(state.whispersLocked);
        whispersEl.setAttribute("data-whispers-locked", wLocked ? "true" : "false");
        if (wLocked && whisperComposeOpen) setWhisperCompose(false, true);
        var tickerText = state.whisperTicker || "TABLE WHISPERS · TAP TO SPEAK";
        whispersLineEl.textContent = tickerText;
        whispersTagEl.textContent = wLocked ? "SILENCE" : "";
        whispersTagEl.hidden = !wLocked;
        applyLiveLockedAttrs(whispersTickerBtn, wLocked);

        var lLocked = Boolean(state.ledgerLocked);
        applyLiveLockedAttrs(ledgerBtn, lLocked);
        var lSig = (assetsReady ? "1" : "0") + ":" + (lLocked ? "L" : "C");
        if (lastIconSig.ledger !== lSig && DecoArt && DecoArt.Assets) {
          mountDockIcon(ledgerIconHost, DecoArt.Assets.UI_ICONS.LEDGER, lLocked);
          lastIconSig.ledger = lSig;
        }

        var aLocked = !state.actionEnabled;
        applyLiveLockedAttrs(actionBtn, aLocked);
        actionBtn.classList.toggle("olm-shell-dock__podium--actionable", !aLocked);
        actionBtn.setAttribute("data-active", aLocked ? "false" : "true");
        actionLabelEl.textContent = state.actionLabel || "YOUR MOVE";
        actionSubEl.textContent = aLocked ? (state.actionLockedTag || "WAIT TURN") : (state.actionSubLabel || "TAP TO ACT");

        var rLocked = Boolean(state.relicsLocked);
        var rCount = Math.max(0, Math.round(Number(state.relicCount) || 0));
        applyLiveLockedAttrs(relicsBtn, rLocked);
        var rSig = (assetsReady ? "1" : "0") + ":" + (rLocked ? "L" : "C");
        if (lastIconSig.relics !== rSig && DecoArt && DecoArt.Assets) {
          mountDockIcon(relicsIconHost, DecoArt.Assets.UI_ICONS.BRIEFCASE, rLocked);
          lastIconSig.relics = rSig;
        }
        var dFilled = rCount > 0 && !rLocked;
        relicsBadgeEl.setAttribute("data-empty", dFilled ? "false" : "true");
        renderDiamondBadgeSVG(relicsDiamondSvg, doc, dFilled);
        relicsCountEl.textContent = String(rCount);
        relicsCountEl.style.color = dFilled ? PALETTE.ABYSS : PALETTE.ASH_MID;

        seizeBarEl.hidden = !seizeActive;
        seizeBarEl.classList.toggle("is-active", seizeActive);
        dockWrapEl.setAttribute("data-seize-active", seizeActive ? "true" : "false");
        dockEl.setAttribute("aria-hidden", seizeActive ? "true" : "false");
        dockEl.style.visibility = seizeActive ? "hidden" : "visible";
        if ("inert" in dockEl) dockEl.inert = seizeActive;

        if (seizeActive) {
          var sLocked = Boolean(seize.spent || !seize.available);
          applyLiveLockedAttrs(seizeTriggerBtn, sLocked);
          seizeTriggerBtn.setAttribute("data-spent", seize.spent ? "true" : "false");
          seizePerilTextEl.textContent = seize.targetInitials
            ? ("MORTAL PERIL · " + String(seize.targetInitials).toUpperCase() + (seize.targetGrace != null ? " · " + seize.targetGrace + " GRACE" : ""))
            : (String(seize.shooterInitials || state.activeInitials || "SOUL").toUpperCase() + " TAKING AIM");
          setZeroAACrimsonText(doc, seizeClockEl, formatLiveClock(seize.secsRemaining != null ? seize.secsRemaining : 5), !sLocked, 2, helpers);
          seizeCtaLabelEl.textContent = seize.spent ? "SEIZE · SPENT" : "SEIZE · RE-AIM";
          seizeCtaSubEl.textContent = seize.spent ? "ALREADY INVOKED" : "SACRED RITE · 0 PTS · REDIRECT";
        }
        renderYouReliquary();
        renderEventBar();
        renderPreviewStage();
      }

      on(exitBtn, "click", function () { if (typeof cb.onExit === "function") cb.onExit(); });
      on(codexBtn, "click", function () { if (typeof cb.onCodex === "function") cb.onCodex(); });
      on(ledgerBtn, "click", function () { if (!state.ledgerLocked && typeof cb.onLedger === "function") cb.onLedger(); });
      on(eventBarEl, "click", function () { if (!state.ledgerLocked && typeof cb.onLedger === "function") cb.onLedger(); });
      on(actionBtn, "click", function () { if (state.actionEnabled && typeof cb.onAction === "function") cb.onAction(); });
      on(relicsBtn, "click", function () { if (!state.relicsLocked && typeof cb.onRelics === "function") cb.onRelics(); });
      on(seizeTriggerBtn, "click", function () {
        if (state.seizeOverride.active && state.seizeOverride.available && !state.seizeOverride.spent && typeof cb.onSeize === "function") cb.onSeize();
      });
      on(seizePassBtn, "click", function () {
        state.seizeOverride = Object.assign({}, state.seizeOverride, { active: false });
        syncStateToDOM();
        if (typeof cb.onSeizePass === "function") cb.onSeizePass();
      });
      on(whispersTickerBtn, "click", function () { if (!state.whispersLocked) setWhisperCompose(true, true); });
      on(whispersInputEl, "input", syncWhisperSendLock);
      on(whispersInputEl, "keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); setWhisperCompose(false, true); } });
      on(whispersCloseBtn, "click", function () { setWhisperCompose(false, true); });
      on(whispersFormEl, "submit", function (e) {
        e.preventDefault();
        var text = whispersInputEl.value.trim();
        if (!text || state.whispersLocked) return;
        whispersInputEl.value = "";
        syncWhisperSendLock();
        setWhisperCompose(false, true);
        if (typeof cb.onWhisperSend === "function") cb.onWhisperSend(text);
      });

      container.innerHTML = "";
      container.appendChild(rootEl);

      function solveAndApplyLayout(w, h, geomOverride) {
        if (destroyed) return;
        if (geomOverride) { applyGeometryToDOM(geomOverride); return; }
        var vp = getViewportSize(container, w || state.viewportW, h || state.viewportH);
        if (OLMLayout && typeof OLMLayout.computeSanctumGeometry === "function") {
          applyGeometryToDOM(OLMLayout.computeSanctumGeometry(vp.w, vp.h, state.seatCount));
        }
      }

      syncStateToDOM();
      solveAndApplyLayout(state.viewportW, state.viewportH, (helpers && helpers.geometry) || null);

      if (DecoArt && typeof DecoArt.ready === "function") {
        DecoArt.ready().then(function () {
          if (destroyed) return;
          assetsReady = true;
          lastIconSig.ledger = null;
          lastIconSig.relics = null;
          lastPreviewSig = "";
          syncStateToDOM();
        });
      }

      return {
        el: rootEl,
        root: rootEl,
        update: function (patch) {
          if (destroyed) return;
          var prevN = state.seatCount;
          state = mergeLiveState(state, patch);
          if (patch && Array.isArray(patch.seats) && patch.seats.length > 0) state.seatCount = clampSeatCount(patch.seats.length);
          else if (patch && patch.seatCount != null) state.seatCount = clampSeatCount(patch.seatCount);
          syncStateToDOM();
          if (state.seatCount !== prevN && currentGeom && currentGeom.viewport) {
            solveAndApplyLayout(currentGeom.viewport.width, currentGeom.viewport.height, null);
          }
        },
        relayout: function (w, h, geomOverride) { solveAndApplyLayout(w, h, geomOverride || null); },
        setLayout: function (geom) { if (!destroyed && geom) applyGeometryToDOM(geom); },
        openWhisperCompose: function () { if (!destroyed) setWhisperCompose(true, true); },
        closeWhisperCompose: function () { if (!destroyed) setWhisperCompose(false, true); },
        getStageMountEl: function () { return canvasSlotEl; },
        getYouReliquaryEl: function () { return youReliquaryEl; },
        getYouPortraitEl: function () { return youPortraitEl; },
        getYouPipsEl: function () { return youPipsEl; },
        getYouBadgesEl: function () { return youBadgesEl; },
        getFxOverlayCanvas: function () { return fxOverlayCanvas; },
        getEventBarEl: function () { return eventBarEl; },
        getState: function () { return Object.freeze(mergeLiveState(state, null)); },
        destroy: function () {
          if (destroyed) return;
          destroyed = true;
          for (var i = 0; i < listeners.length; i++) {
            listeners[i].target.removeEventListener(listeners[i].type, listeners[i].handler, listeners[i].opts);
          }
          listeners.length = 0;
          if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
        }
      };
    }

    /* ========================================================================
     * 6. SCREEN 5 — WINNER MONUMENT (renderWinner — STRICT 0% CRIMSON)
     * ======================================================================== */

    function computeWinnerMetrics(viewportW, viewportH) {
      var w = Math.max(240, Math.round(Number(viewportW) || 390));
      var h = Math.max(400, Math.round(Number(viewportH) || 844));
      var tier = classifyViewport(w, h);
      var mode = tierToMode(tier);
      var inset = 12, eyePreset = "compact_12p", eyeH = 97, shrineScale = 5, crestScale = 2, beamFlutes = 5, isWide = false;
      var framePad = 12, frameTier = "card";

      if (tier === "compact-mobile") {
        inset = 8;
        crestScale = 1;
        shrineScale = 5; // Keep full 5x (180x180) survivor shrine with compact 8px pad -> 196x196 box
        framePad = 8;
        frameTier = "compact"; // 5x5 corners -> 3px pure #000 moat (C-04 compliant!)
      } else if (tier === "large-mobile") {
        eyePreset = "sanctum_5p"; eyeH = 129;
      } else if (tier === "tablet") {
        inset = 16; eyePreset = "sanctum_5p"; eyeH = 129; shrineScale = 6; crestScale = 3; beamFlutes = 7; isWide = true;
      } else if (tier === "desktop-std") {
        inset = 16; shrineScale = 6; crestScale = 2; beamFlutes = 7; isWide = true; // Full 6x (216x216) shrine!
        framePad = 10;
        frameTier = "compact"; // 5x5 corners -> 5px pure #000 moat -> 236x236 total
      } else if (tier === "desktop-wide") {
        inset = 24; eyePreset = "sanctum_5p"; eyeH = 129; shrineScale = 6; crestScale = 3; beamFlutes = 7; isWide = true;
      }

      if (w < 340 || h < 600) {
        inset = 6; eyePreset = "compact_12p"; eyeH = 97; shrineScale = 4; crestScale = 1; framePad = 8; frameTier = "compact";
      }

      var facePx = PORTRAIT_NATIVE_PX * shrineScale;
      return {
        w: w, h: h, tier: tier, mode: mode, inset: inset, isWide: isWide,
        eyePreset: eyePreset, eyeH: eyeH, shrineScale: shrineScale,
        framePad: framePad, frameTier: frameTier, facePx: facePx, shrineBox: facePx + framePad * 2,
        crestScale: crestScale, crestW: CREST_W * crestScale, crestH: CREST_H_TRIMMED * crestScale,
        beamFlutes: beamFlutes, plinthH: w >= 1024 ? 14 : 10
      };
    }

    function normalizeWinnerData(rawState) {
      var s = rawState || {};
      var isNull = s.winnerName === null;
      var winnerName = isNull
        ? null
        : (typeof s.winnerName === "string" && s.winnerName.trim() ? s.winnerName.trim().toUpperCase() : (typeof s.initials === "string" && s.initials.trim() ? s.initials.trim().toUpperCase() : "A.K."));
      var portraitIdx = (s.winnerPortraitIdx === null || isNull)
        ? null
        : (Number.isInteger(s.winnerPortraitIdx) ? s.winnerPortraitIdx : (Number.isInteger(s.portraitIdx) ? s.portraitIdx : 0));
      if (portraitIdx !== null) portraitIdx = ((portraitIdx % 12) + 12) % 12;
      var seats = Number.isInteger(s.seats) ? s.seats : 5;
      var soulsClaimed = Number.isFinite(Number(s.soulsClaimed)) ? Math.max(0, Math.round(Number(s.soulsClaimed))) : Math.max(1, seats - 1);
      var roundsSurvived = (s.roundsSurvived !== undefined && s.roundsSurvived !== null) ? toRomanNumeral(s.roundsSurvived) : "—";
      var rawAll = (typeof s.finalAllegiance === "string" && s.finalAllegiance.trim()) ? s.finalAllegiance.trim().toUpperCase() : (winnerName === null ? "NONE" : "SAINT");
      var finalAllegiance = (rawAll === "SAINT" || rawAll === "SINNER" || rawAll === "LONE SOUL" || rawAll === "NONE") ? rawAll : "SAINT";
      var recordUrl = (typeof s.recordUrl === "string" && s.recordUrl.trim())
        ? s.recordUrl.trim()
        : (typeof s.tableCode === "string" && s.tableCode.trim() ? ("/session/" + encodeURIComponent(s.tableCode.trim().toUpperCase()) + "/record") : null);
      return {
        winnerName: winnerName,
        winnerPortraitIdx: portraitIdx,
        isLocalWinner: s.isLocalWinner !== undefined ? Boolean(s.isLocalWinner) : true,
        roundsSurvived: roundsSurvived,
        soulsClaimed: soulsClaimed,
        finalAllegiance: finalAllegiance,
        recordUrl: recordUrl
      };
    }

    function renderWinner(container, state, callbacks, helpers) {
      if (!container) {
        throw new TypeError("[OLMShellViews] renderWinner: container element is required");
      }
      var DecoArt = getDecoArt(helpers);
      if (!DecoArt) {
        throw new Error("[OLMShellViews] renderWinner: window.DecoArt is required");
      }
      var doc = container.ownerDocument || document;
      var cb = callbacks || {};
      var prep = (helpers && typeof helpers.preparePixelCanvas === "function") ? helpers.preparePixelCanvas : preparePixelCanvas;
      var currentData = normalizeWinnerData(state);
      var destroyed = false;
      var lastMetrics = null;

      container.innerHTML = "";
      var section = createEl(doc, "section", {
        id: "olm-winner",
        className: "olm-shell-screen olm-shell-winner is-active",
        "data-olm-screen": "winner", "data-screen": "winner",
        "aria-label": "Winner Monument"
      });
      section.style.boxSizing = "border-box";

      var bgCanvas = createEl(doc, "canvas", { id: "olm-winner-bg", className: "olm-shell-winner__beam ol-pixel", "aria-hidden": "true" });
      section.appendChild(bgCanvas);

      var winnerLayout = createEl(doc, "div", { className: "olm-shell-winner__layout" });
      winnerLayout.appendChild(createEl(doc, "div", { className: "olm-shell-winner__colonnade--left", "aria-hidden": "true" }));
      var axis = createEl(doc, "div", { className: "olm-shell-winner__axis" });
      axis.style.justifyContent = "space-between";
      axis.style.boxSizing = "border-box";

      var eyebrowEl = createEl(doc, "p", { className: "olm-moat olm-shell-moat olm-shell-winner__eyebrow ol-type-micro" }, "THE WAGER IS SETTLED");
      eyebrowEl.style.margin = "0";
      axis.appendChild(eyebrowEl);

      var eyeWrap = createEl(doc, "div", { className: "olm-winner-eye-wrap olm-shell-winner__eye" });
      var eyeCanvas = createEl(doc, "canvas", { id: "olm-winner-eye", className: "ol-pixel", "aria-hidden": "true" });
      eyeWrap.appendChild(eyeCanvas);
      axis.appendChild(eyeWrap);

      var shrineWrap = createEl(doc, "div", { className: "olm-moat olm-shell-moat" });
      var shrineCanvas = createEl(doc, "canvas", { id: "olm-winner-shrine", className: "ol-pixel", role: "img", "aria-label": "Lone Survivor Portrait" });
      // Canvas draws its own stepped ziggurat frame; suppress extra CSS border/padding so 375x667 & 1280x800 never overflow!
      shrineCanvas.style.border = "0";
      shrineCanvas.style.outline = "none";
      shrineCanvas.style.padding = "0";
      shrineWrap.appendChild(shrineCanvas);
      axis.appendChild(shrineWrap);

      var roleLabel = createEl(doc, "p", { className: "olm-moat olm-shell-moat ol-type-micro" }, "THE LONE SURVIVOR");
      roleLabel.style.margin = "0";
      roleLabel.style.color = PALETTE.ASH_LIGHT;
      axis.appendChild(roleLabel);

      var crestWrap = createEl(doc, "div", { className: "olm-moat olm-shell-moat olm-shell-winner__crest" });
      var crestCanvas = createEl(doc, "canvas", { id: "olm-winner-crest", className: "ol-pixel", role: "img", "aria-label": "One Last Mercy" });
      crestWrap.appendChild(crestCanvas);
      axis.appendChild(crestWrap);

      // Centered Cartouche + Verdict Subtitle (fixes off-center A.K. cartouche!)
      var identity = createEl(doc, "div", { className: "olm-moat olm-shell-moat" });
      identity.style.display = "flex";
      identity.style.flexDirection = "column";
      identity.style.alignItems = "center";
      identity.style.justifyContent = "center";
      identity.style.gap = "4px";
      identity.style.textAlign = "center";
      var cartouche = createEl(doc, "div", { id: "olm-winner-cartouche", className: "olm-shell-winner__cartouche ol-type-title" });
      cartouche.style.margin = "0 auto";
      var subtitle = createEl(doc, "p", { id: "olm-winner-subtitle", className: "olm-shell-winner__verdict ol-type-micro" });
      subtitle.style.margin = "0";
      identity.appendChild(cartouche);
      identity.appendChild(subtitle);
      axis.appendChild(identity);

      // Centered 3-Column Survival Footer (dd margin: 0 fixes 40px browser offset!)
      var footerDl = createEl(doc, "dl", { className: "olm-moat olm-shell-moat olm-shell-winner__stats", "aria-label": "Match Survival Summary" });
      footerDl.style.margin = "0";
      function makeStat(label, id, cls) {
        var col = createEl(doc, "div", {});
        col.style.display = "flex";
        col.style.flexDirection = "column";
        col.style.alignItems = "center";
        col.style.justifyContent = "center";
        col.style.gap = "2px";
        col.style.textAlign = "center";
        var dt = createEl(doc, "dt", { className: "ol-type-micro" }, label);
        dt.style.color = PALETTE.ASH_LIGHT;
        dt.style.margin = "0";
        dt.style.whiteSpace = "nowrap";
        var dd = createEl(doc, "dd", { id: id, className: cls });
        dd.style.margin = "0";
        dd.style.color = PALETTE.STARK;
        col.appendChild(dt);
        col.appendChild(dd);
        return { col: col, dd: dd };
      }
      var roundsStat = makeStat("ROUNDS", "olm-stat-rounds", "ol-num-tabular");
      var claimedStat = makeStat("CLAIMED", "olm-stat-claimed", "ol-num-tabular");
      var allegianceStat = makeStat("ALLEGIANCE", "olm-stat-allegiance", "ol-type-micro");
      footerDl.appendChild(roundsStat.col);
      footerDl.appendChild(claimedStat.col);
      footerDl.appendChild(allegianceStat.col);
      axis.appendChild(footerDl);

      // Non-overlapping horizontal flex action row (fixes 32px overlap + saves 40px height!)
      var actions = createEl(doc, "div", { className: "olm-moat olm-shell-moat" });
      actions.style.display = "flex";
      actions.style.flexDirection = "row";
      actions.style.flexWrap = "nowrap";
      actions.style.alignItems = "center";
      actions.style.justifyContent = "center";
      actions.style.gap = "12px";

      var returnBtn = createEl(doc, "button", {
        id: "olm-return-btn", type: "button",
        className: "olm-monolith-cta olm-shell-cta olm-shell-cta--primary ol-cta-stepped",
        "data-locked": "false", "data-interactive": "true"
      });
      returnBtn.style.whiteSpace = "nowrap";
      returnBtn.appendChild(createEl(doc, "span", { className: "ol-type-cta" }, "RETURN TO SANCTUM"));

      var recordLink = createEl(doc, "a", { id: "olm-record-link", className: "olm-shell-cta--ghost ol-type-micro", hidden: true, download: "" }, "RECORD");
      recordLink.style.whiteSpace = "nowrap";
      recordLink.style.display = "none";
      recordLink.style.alignItems = "center";
      recordLink.style.border = "1px solid #444444";
      recordLink.style.padding = "0 10px";
      recordLink.style.textDecoration = "none";

      actions.appendChild(returnBtn);
      actions.appendChild(recordLink);
      axis.appendChild(actions);

      var colophonEl = createEl(doc, "footer", { className: "olm-shell-colophon ol-type-micro" }, "ART: JJ99 · DARKMOONFIRE");
      axis.appendChild(colophonEl);

      winnerLayout.appendChild(axis);
      winnerLayout.appendChild(createEl(doc, "div", { className: "olm-shell-winner__colonnade--right", "aria-hidden": "true" }));
      section.appendChild(winnerLayout);
      container.appendChild(section);

      function onReturnClick() {
        var fn = cb.onReturnToSanctum || cb.onReturn;
        if (typeof fn === "function") fn();
      }
      returnBtn.addEventListener("click", onReturnClick);

      function applyText(data) {
        var disp = !data.winnerName ? "NO MERCY" : (data.winnerName.indexOf(".") !== -1 ? data.winnerName : (data.winnerName.length === 2 ? data.winnerName[0] + "." + data.winnerName[1] + "." : data.winnerName));
        cartouche.textContent = disp;
        roleLabel.textContent = data.winnerName === null ? "THE SANCTUM CLAIMS ALL" : "THE LONE SURVIVOR";
        subtitle.textContent = data.winnerName === null ? "NO SOUL RETURNED" : (data.isLocalWinner ? "YOU RETURN TO THE LIVING" : (disp + " RETURNS TO THE LIVING"));
        roundsStat.dd.textContent = data.roundsSurvived;
        claimedStat.dd.textContent = String(data.soulsClaimed);
        allegianceStat.dd.textContent = data.finalAllegiance;
        if (data.recordUrl) {
          recordLink.href = data.recordUrl;
          recordLink.hidden = false;
          recordLink.style.display = "inline-flex";
        } else {
          recordLink.removeAttribute("href");
          recordLink.hidden = true;
          recordLink.style.display = "none";
        }
      }

      function drawShrine(metrics, data) {
        var ctx = prep(shrineCanvas, metrics.shrineBox, metrics.shrineBox);
        DecoArt.Primitives.drawZigguratFrame(ctx, 0, 0, metrics.shrineBox, metrics.shrineBox, {
          tier: metrics.frameTier || "card", color: DecoArt.PALETTE.STARK, innerColor: DecoArt.PALETTE.STARK,
          outerWeight: 1, gutter: 2, innerRule: true, bg: DecoArt.PALETTE.ABYSS, danger: false, lethal: false
        });
        if (data.winnerPortraitIdx !== null && isValidPortraitIdx(data.winnerPortraitIdx)) {
          DecoArt.Assets.drawPortrait(ctx, data.winnerPortraitIdx, metrics.framePad, metrics.framePad, metrics.facePx, { claimed: false });
        } else {
          DecoArt.Primitives.drawObeliskDivider(ctx, metrics.framePad, Math.floor(metrics.shrineBox / 2), metrics.facePx, {
            weight: "monumental", color: DecoArt.PALETTE.ASH_MID, ruleColor: DecoArt.PALETTE.ASH_DARK, danger: false, lethal: false
          });
        }
      }

      function paintAll(overrideW, overrideH) {
        if (destroyed) return;
        var vp = getViewportSize(container, overrideW, overrideH);
        var metrics = computeWinnerMetrics(vp.w, vp.h);
        lastMetrics = metrics;

        var isTight = metrics.tier === "compact-mobile" || metrics.tier === "desktop-std";
        section.setAttribute("data-olm-tier", metrics.tier);
        section.setAttribute("data-olm-mode", metrics.mode);
        section.style.setProperty("--olm-moat-y", isTight ? "2px" : "4px");
        section.style.setProperty("--olm-moat-x", isTight ? "8px" : "10px");
        section.style.padding = (metrics.inset + (isTight ? 4 : 8)) + "px";
        axis.style.padding = isTight ? "2px 0" : "6px 0";
        returnBtn.style.minHeight = isTight ? "38px" : "44px";
        returnBtn.style.padding = isTight ? "6px 14px" : "8px 18px";
        recordLink.style.minHeight = isTight ? "38px" : "44px";
        applyText(currentData);

        var eyeInfo = drawEye(eyeCanvas, { state: "judgment", preset: metrics.eyePreset, pixelScale: 1, showSunburst: true, beam: false }, helpers);
        drawTitleCrest(crestCanvas, { scale: metrics.crestScale, viewportWidth: metrics.w, variant: "winner", showSunburst: false, trimSunburst: true }, helpers);

        var eyeTop = eyeWrap.offsetTop || (metrics.inset + 26);
        var apexY = Math.max(metrics.inset + 24, Math.round(eyeTop + Math.floor(eyeInfo.height * 0.68)));
        var ctx = prep(bgCanvas, metrics.w, metrics.h);
        drawCathedralBeam(ctx, {
          cx: DecoArt.snapOdd(Math.floor(metrics.w / 2)),
          apexY: apexY,
          topHalfW: metrics.isWide ? 48 : 34,
          botHalfW: metrics.isWide ? Math.min(340, Math.floor(metrics.w * 0.28)) : Math.floor((metrics.w - metrics.inset * 2) * 0.44),
          height: Math.max(64, metrics.h - metrics.inset - apexY - metrics.plinthH - 8),
          dotSize: 2, fluteRays: metrics.beamFlutes, peak: 0.30, decay: 0.82,
          boundaryRays: true, color: DecoArt.PALETTE.STARK, danger: false, lethal: false
        }, helpers);

        if (metrics.w >= 768) {
          var wingW = Math.floor((metrics.w - metrics.inset * 2 - (metrics.w >= 1280 ? 520 : 420)) / 2);
          if (wingW >= 54) {
            var ratios = [0.14, 0.46, 0.78];
            for (var idx = 0; idx < ratios.length; idx++) {
              var pilW = 13 - idx * 2;
              var topY = metrics.inset + 26 + idx * 24;
              var pilH = Math.max(120, (metrics.h - metrics.inset - metrics.plinthH - 22 - idx * 16) - topY);
              var offsetX = metrics.inset + 22 + Math.floor(wingW * ratios[idx]);
              var pilOpts = {
                color: idx === 0 ? DecoArt.PALETTE.ASH_MID : DecoArt.PALETTE.ASH_DARK,
                fluteColor: DecoArt.PALETTE.ASH_DARK, capital: true, plinth: true,
                bayerRelief: true, bayerDensity: 0.14 - idx * 0.02, danger: false, lethal: false
              };
              DecoArt.Primitives.drawFlutedPilaster(ctx, offsetX, topY, pilW, pilH, pilOpts);
              DecoArt.Primitives.drawFlutedPilaster(ctx, metrics.w - offsetX - pilW, topY, pilW, pilH, pilOpts);
            }
          }
        }

        DecoArt.Primitives.drawIronworkBand(
          ctx, metrics.inset + 24, metrics.h - metrics.inset - metrics.plinthH - 6,
          Math.max(32, metrics.w - (metrics.inset + 24) * 2), metrics.plinthH,
          { pattern: "lozenge", bayerBacking: 0, color: DecoArt.PALETTE.ASH_DARK, danger: false, lethal: false }
        );

        DecoArt.Primitives.drawZigguratFrame(ctx, metrics.inset, metrics.inset, metrics.w - metrics.inset * 2, metrics.h - metrics.inset * 2, {
          tier: "monumental", color: DecoArt.PALETTE.STARK, innerColor: DecoArt.PALETTE.STARK,
          outerWeight: 1, gutter: 3, innerRule: true, bg: null, danger: false, lethal: false
        });

        drawShrine(metrics, currentData);
      }

      paintAll(state && state.viewportWidth, state && state.viewportHeight);
      if (typeof DecoArt.ready === "function") {
        DecoArt.ready().then(function () { if (!destroyed && lastMetrics) drawShrine(lastMetrics, currentData); });
      }

      function updateData(nextState) {
        if (destroyed) return;
        currentData = normalizeWinnerData(nextState);
        applyText(currentData);
        if (lastMetrics) drawShrine(lastMetrics, currentData);
      }

      return {
        el: section,
        root: section,
        update: updateData,
        setData: updateData,
        relayout: function (w, h) { paintAll(w, h); },
        destroy: function () {
          if (destroyed) return;
          destroyed = true;
          returnBtn.removeEventListener("click", onReturnClick);
          if (section.parentNode === container) container.removeChild(section);
        }
      };
    }

    /* ========================================================================
     * 7. UNIFIED ROUTER & LIFECYCLE MANAGER (mount / unmount)
     * ======================================================================== */

    var _mountedByContainer = typeof WeakMap === "function" ? new WeakMap() : null;

    function unmount(container) {
      if (!container) return;
      var active = _mountedByContainer ? _mountedByContainer.get(container) : container.__olmActiveView;
      if (active && typeof active.destroy === "function") {
        active.destroy();
      }
      if (_mountedByContainer) _mountedByContainer.delete(container);
      else delete container.__olmActiveView;
    }

    function mount(container, screenName, state, callbacks, helpers) {
      if (!container) {
        throw new TypeError("[OLMShellViews] mount: container element is required");
      }
      unmount(container);

      var key = String(screenName || "landing").trim().toLowerCase();
      var mergedHelpers = Object.assign({}, SHARED_HELPERS, helpers || {});
      var controller;

      if (key === "landing" || key === "landing-incognito" || key === "entry") {
        var landState = key === "landing-incognito" ? Object.assign({}, state || {}, { drawerOpen: true }) : state;
        controller = renderLanding(container, landState, callbacks, mergedHelpers);
      } else if (key === "dashboard" || key === "sanctum") {
        controller = renderDashboard(container, state, callbacks, mergedHelpers);
      } else if (key === "lobby" || key === "lobby-5p" || key === "lobby-12p") {
        controller = renderLobby(container, state, callbacks, mergedHelpers);
      } else if (key === "live" || key === "live-5p" || key === "live-12p" || key === "live-chrome" || key === "live-aiming" || key === "match") {
        controller = renderLiveChrome(container, state, callbacks, mergedHelpers);
      } else if (key === "winner" || key === "record") {
        controller = renderWinner(container, state, callbacks, mergedHelpers);
      } else {
        throw new Error("[OLMShellViews] Unknown screenName: " + String(screenName));
      }

      if (_mountedByContainer) _mountedByContainer.set(container, controller);
      else container.__olmActiveView = controller;
      return controller;
    }

    return Object.freeze({
      VERSION: VERSION,
      renderLanding: renderLanding,
      renderDashboard: renderDashboard,
      renderLobby: renderLobby,
      renderLiveChrome: renderLiveChrome,
      createLiveChromeView: renderLiveChrome,
      renderWinner: renderWinner,
      mount: mount,
      unmount: unmount,
      helpers: SHARED_HELPERS,
      computeLandingMetrics: computeLandingMetrics,
      computeWinnerMetrics: computeWinnerMetrics,
      EventSymbols: EventSymbols,
      normalizeLivePhase: normalizeLivePhase,
      isLiveTimerLethal: isLiveTimerLethal,
      formatLiveClock: formatLiveClock
    });
  }
);
