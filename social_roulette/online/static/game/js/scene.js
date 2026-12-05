/* TableScene — Pure 1-Bit Minimal Art Deco x Dark Macabre Board, HUD,
 * Living All-Seeing Eye Centerpiece, Stepped Reliquary Medallions,
 * Labeled Dock, Thread Sheets, Combat VFX & Victory Cinema (390x844).
 * STRICT 3-COLOR PALETTE: #000000 (ABYSS), #FFFFFF (STARK), #C8102E (CRIMSON danger/live ONLY).
 * ZERO Chamber cylinder, ZERO bullet dots, ZERO spent-round tracker, ZERO gradients/soft glows. */
(function (global) {
  "use strict";
  const W = 390, H = 844;
  const ABYSS = 0x000000, ABYSS_HEX = "#000000";
  const STARK = 0xffffff, STARK_HEX = "#ffffff";
  const CRIMSON = 0xc8102e, CRIMSON_HEX = "#c8102e";
  const RED = CRIMSON, WHITE = STARK;
  const READ = 1.45;
  const DECO = "'DIN Condensed','Arial Narrow','Liberation Sans Narrow','Impact',sans-serif";
  const MONO = "'SFMono-Regular',ui-monospace,'Liberation Mono',Consolas,Menlo,monospace";
  const CX = 195, CY = 408;
  const SCENE = { ready: null };
  const FS = 1.28;

  const style = (size, color, extra) => {
    const c = color || STARK_HEX;
    const isDark = c === ABYSS_HEX || c === "#000000";
    return Object.assign({
      fontFamily: DECO,
      fontSize: Math.round(size * FS) + "px",
      color: c,
      fontStyle: "bold",
      stroke: isDark ? STARK_HEX : ABYSS_HEX,
      strokeThickness: isDark ? 0 : 3,
    }, extra || {});
  };
  const monoStyle = (size, color, extra) => {
    const c = color || STARK_HEX;
    const isDark = c === ABYSS_HEX || c === "#000000";
    return Object.assign({
      fontFamily: MONO,
      fontSize: Math.round(size) + "px",
      color: c,
      fontStyle: "bold",
      stroke: isDark ? STARK_HEX : ABYSS_HEX,
      strokeThickness: isDark ? 0 : 2,
    }, extra || {});
  };

  const reducedMotion = () => {
    try { return !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches); }
    catch (_) { return false; }
  };

  /* Helper: draw crisp 1-bit dashed rectangle perimeter (alpha=1, zero blur) */
  function strokeDashedRect(g, x, y, w, h, color, dash, gap) {
    dash = dash || 4; gap = gap || 4;
    g.lineStyle(1, color, 1);
    const segs = [
      [x, y, x + w, y],
      [x + w, y, x + w, y + h],
      [x + w, y + h, x, y + h],
      [x, y + h, x, y],
    ];
    segs.forEach(([x0, y0, x1, y1]) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
      for (let d = 0; d < len; d += dash + gap) {
        const d2 = Math.min(len, d + dash);
        g.lineBetween(
          Math.round(x0 + ux * d), Math.round(y0 + uy * d),
          Math.round(x0 + ux * d2), Math.round(y0 + uy * d2)
        );
      }
    });
  }

  /* Helper: draw 1-bit stepped Art Deco corner brackets */
  function strokeCornerBrackets(g, x0, y0, x1, y1, arm, color, lw) {
    g.lineStyle(lw || 2, color, 1);
    [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(([cx, cy, dx, dy]) => {
      g.lineBetween(cx, cy, cx + dx * arm, cy);
      g.lineBetween(cx, cy, cx, cy + dy * arm);
    });
  }

  class TableScene extends Phaser.Scene {
    preload() {
      this.load.spritesheet("faces", "/static/game/assets/portraits/Noir-portraits/36x36-bw-portraits-no-background.png",
        { frameWidth: 36, frameHeight: 36 });
      this.load.spritesheet("icons", "/static/game/assets/Mystery_Icons.png", { frameWidth: 16, frameHeight: 16 });
    }

    create() {
      this.w = (ms) => new Promise((r) => this.time.delayedCall(reducedMotion() ? Math.min(ms, 80) : ms, r));
      this.seats = new Map();
      this.built = false;
      this._brackets = []; this._glows = [];
      this._tutorialMode = false;
      this._hitStopped = false;
      this._relicCount = 0;
      this._activeSeatId = null;
      this._eye = null;
      this._stepTick = 0;
      this.onKit = null; this.onLedger = null; this.onPhone = null;
      this.onAction = null; this.onLeaveMatch = null; this.onRules = null;

      this._buildCleanFaces();
      this._buildBackdrop();
      this._buildAmbientParticles();
      this._buildTopHud();
      this._buildBottomDock();

      SCENE.instance = this;
      if (SCENE.ready) SCENE.ready(this);
    }

    /* ================= PURE 1-BIT ART DECO BACKDROP (ZERO GRADIENTS) ================= */
    _buildBackdrop() {
      if (!this.textures.exists("deco_backdrop")) {
        const tex = this.textures.createCanvas("deco_backdrop", W, H);
        const ctx = tex.getContext();
        ctx.fillStyle = ABYSS_HEX;
        ctx.fillRect(0, 0, W, H);

        // Sparse 1-bit pixel dither ticks (100% opaque #FFFFFF single pixels on pure #000000)
        ctx.fillStyle = STARK_HEX;
        for (let y = 76; y < 692; y += 16) {
          ctx.fillRect(6, y, 1, 1);
          ctx.fillRect(W - 7, y, 1, 1);
          if ((y & 16) === 0) {
            ctx.fillRect(10, y + 8, 1, 1);
            ctx.fillRect(W - 11, y + 8, 1, 1);
          }
        }
        // Top & bottom Art Deco stepped framing corner ticks inside arena (y: 114..664)
        const corners = [
          [8, 116, 1, 1], [W - 9, 116, -1, 1],
          [8, 662, 1, -1], [W - 9, 662, -1, -1],
        ];
        corners.forEach(([cx, cy, sx, sy]) => {
          for (let k = 0; k < 14; k += 2) {
            ctx.fillRect(cx + sx * k, cy, 1, 1);
            ctx.fillRect(cx, cy + sy * k, 1, 1);
          }
          ctx.fillRect(cx + sx * 4, cy + sy * 4, 2, 2);
        });
        tex.refresh();
      }
      this.add.image(W / 2, H / 2, "deco_backdrop").setDepth(-10);
    }

    _buildAmbientParticles() {
      this._ash = [];
      let s = 0x13579bdf;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s >>> 8) / 16777216; };
      for (let i = 0; i < 16; i++) {
        const isEmber = i >= 12;
        const sz = (i % 3 === 0) ? 2 : 1;
        const col = isEmber ? CRIMSON : STARK;
        const r = this.add.rectangle(
          Math.round(14 + rnd() * (W - 28)),
          Math.round(120 + rnd() * 540),
          sz, sz, col, isEmber ? 0 : 1
        ).setDepth(1);
        this._ash.push({
          obj: r,
          ember: isEmber,
          speedY: 8 + rnd() * 10,
          phase: rnd() * Math.PI * 2,
        });
      }
    }

    /* ================= TOP HUD BAR (y: 0..64) & TURN STRIP (y: 66..112) ================= */
    _buildTopHud() {
      this._hudGroup = [];
      const addH = (o) => { this._hudGroup.push(o); return o; };

      const hudBg = addH(this.add.graphics().setDepth(9));
      hudBg.fillStyle(ABYSS, 1).fillRect(0, 0, W, 64);
      hudBg.lineStyle(2, STARK, 1).lineBetween(0, 63, W, 63);
      hudBg.lineStyle(1, STARK, 1).lineBetween(W / 2 - 48, 60, W / 2 + 48, 60);

      // Center Phase + Clock Escutcheon (x: 84..300, y: 8..40)
      this._phaseG = addH(this.add.graphics().setDepth(10));
      this._phaseLbl = addH(this.add.text(98, 24, "WAGER", monoStyle(10.5, STARK_HEX))
        .setOrigin(0, 0.5).setResolution(2).setDepth(11).setLetterSpacing(1.5));
      this.barSecs = addH(this.add.text(288, 24, "", monoStyle(15, STARK_HEX))
        .setOrigin(1, 0.5).setResolution(2).setDepth(11).setLetterSpacing(1));
      this.bandCode = addH(this.add.text(192, 24, "", monoStyle(12, STARK_HEX))
        .setOrigin(0.5, 0.5).setResolution(2).setDepth(11).setLetterSpacing(3).setVisible(false));

      // Crisp 1-Bit Burn-Bar Timer (x: 18..372, y: 50..56)
      this._bar = { x: 18, y: 52, w: W - 36, h: 6 };
      this.barHatch = addH(this.add.graphics().setDepth(10));
      this.barPulse = addH(this.add.graphics().setDepth(10));

      // Top-Right Audio Mute Square (x: 308..340, y: 8..40)
      this._muteG = addH(this.add.graphics().setDepth(10));
      this._muteT = addH(this.add.text(324, 24, "♪", monoStyle(13, STARK_HEX))
        .setOrigin(0.5).setResolution(2).setDepth(11));
      this._muteHit = addH(this.add.rectangle(324, 24, 34, 34, STARK, 0.001)
        .setDepth(12).setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.toggleMute();
          this._paintMuteBtn();
        }));
      this._paintMuteBtn();

      // Top-Right Quick-Rules Codex `?` Square (x: 346..378, y: 8..40)
      const rqG = addH(this.add.graphics().setDepth(10));
      rqG.fillStyle(ABYSS, 1).fillRect(346, 8, 32, 32);
      rqG.lineStyle(1, STARK, 1).strokeRect(346, 8, 32, 32);
      addH(this.add.text(362, 24, "?", monoStyle(13, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(11));
      addH(this.add.rectangle(362, 24, 34, 34, STARK, 0.001)
        .setDepth(12).setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click();
          if (this.onRules) this.onRules();
        }));

      // Secondary Turn Owner & Context Strip (y: 66..112)
      this._turnWings = this.add.graphics().setDepth(6);
      this.bandLine2 = this.add.text(W / 2, 80, "", style(13, STARK_HEX))
        .setOrigin(0.5).setResolution(2).setDepth(7).setLetterSpacing(2.5);
      this.bandNote = this.add.text(W / 2, 100, "", monoStyle(9.5, STARK_HEX, {
        align: "center", wordWrap: { width: W - 36 },
      })).setOrigin(0.5, 0.5).setResolution(2).setDepth(7).setLetterSpacing(0.8);
    }

    _paintMuteBtn() {
      if (!this._muteG || !this._muteT) return;
      const muted = !!(global.AUDIO && global.AUDIO.isMuted());
      this._muteG.clear();
      this._muteG.fillStyle(ABYSS, 1).fillRect(308, 8, 32, 32);
      if (muted) strokeDashedRect(this._muteG, 308, 8, 32, 32, STARK, 3, 3);
      else this._muteG.lineStyle(1, STARK, 1).strokeRect(308, 8, 32, 32);
      this._muteT.setText(muted ? "✕" : "♪").setColor(STARK_HEX);
    }

    setTutorialMode(on) {
      this._tutorialMode = !!on;
      this._hudGroup.forEach((o) => { if (o && o.setVisible) o.setVisible(!this._tutorialMode); });
      if (this._leaveGroup) this._leaveGroup.forEach((o) => { if (o && o.setVisible) o.setVisible(!this._tutorialMode && !!this.onLeaveMatch); });
      if (this._tutorialMode) {
        this.barHatch.clear();
        this.barPulse.clear();
      }
    }

    setLeaveHandler(cb) {
      this.onLeaveMatch = cb || null;
      if (!this._leaveGroup && cb) {
        const g = this.add.graphics().setDepth(10);
        g.fillStyle(ABYSS, 1).fillRect(12, 8, 60, 32);
        g.lineStyle(1, STARK, 1).strokeRect(12, 8, 60, 32);
        const t = this.add.text(42, 24, "EXIT", monoStyle(10.5, STARK_HEX, { strokeThickness: 0 }))
          .setOrigin(0.5).setResolution(2).setDepth(11).setLetterSpacing(1.5);
        const hit = this.add.rectangle(42, 24, 64, 38, STARK, 0.001)
          .setDepth(12).setInteractive().on("pointerdown", () => {
            if (global.AUDIO) global.AUDIO.click();
            if (this.onLeaveMatch) this.onLeaveMatch();
          });
        this._leaveBtn = t;
        this._leaveGroup = [g, t, hit];
      }
      if (this._leaveGroup) {
        const vis = !!cb && !this._tutorialMode;
        this._leaveGroup.forEach((o) => o.setVisible(vis));
      }
    }

    /* ================= PRE-DOCK TELEMETRY & LABELED BOTTOM ACTION DOCK ================= */
    _buildBottomDock() {
      // Private OMEN chip (y: 680)
      this.scanChip = this.add.container(W / 2, 680).setDepth(8).setVisible(false);
      this.scanBg = this.add.rectangle(0, 0, 158, 22, ABYSS).setStrokeStyle(2, STARK, 1);
      this.scanT = this.add.text(0, 0, "", monoStyle(10.5, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setLetterSpacing(1);
      this.scanChip.add([this.scanBg, this.scanT]);

      // Table Whisper / Chat Rail (y: 702..730)
      const wg = this.add.graphics().setDepth(7);
      wg.fillStyle(ABYSS, 1).fillRect(14, 702, W - 28, 28);
      wg.lineStyle(1, STARK, 1).strokeRect(14, 702, W - 28, 28);
      wg.fillStyle(STARK, 1).fillRect(14, 702, 42, 28);
      this.add.text(35, 716, "CHAT", monoStyle(9, ABYSS_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(8).setLetterSpacing(1);
      this.ticker = this.add.text(64, 716, "Tap to speak · Table whispers", monoStyle(10, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0, 0.5).setResolution(2).setDepth(8);
      this.add.rectangle(W / 2, 716, W - 24, 30, STARK, 0.001).setDepth(9)
        .setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click();
          if (this.onPhone) this.onPhone();
        });

      // Dock Plinth (y: 740..844)
      const dg = this.add.graphics().setDepth(7);
      dg.fillStyle(ABYSS, 1).fillRect(0, 740, W, H - 740);
      dg.lineStyle(2, STARK, 1).lineBetween(0, 740, W, 740);
      dg.lineStyle(1, STARK, 1).lineBetween(W / 2 - 74, 744, W / 2 + 74, 744);

      this.strip = this.add.container(0, 0).setDepth(10);
      const hy = 788, lx = 64, rx = 326;
      this._kitXY = { x: rx, y: hy };
      this._dockBounds = {
        ledger: { x: lx, y: hy, w: 100, h: 72 },
        move:   { x: W / 2, y: 785, w: 138, h: 78 },
        relics: { x: rx, y: hy, w: 100, h: 72 },
      };

      // Left Control — LEDGER
      const lg = this.add.graphics().setDepth(8);
      lg.fillStyle(ABYSS, 1).fillRect(lx - 50, hy - 36, 100, 72);
      lg.lineStyle(1, STARK, 1).strokeRect(lx - 50, hy - 36, 100, 72);
      strokeCornerBrackets(lg, lx - 47, hy - 33, lx + 47, hy + 33, 6, STARK, 1);
      this.add.image(lx, hy - 10, "icons", THEME.ICON.ledger).setScale(2).setDepth(9);
      this.add.text(lx, hy + 20, "LEDGER", monoStyle(10.5, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(9).setLetterSpacing(1.5);
      this.add.rectangle(lx, hy, 100, 72, STARK, 0.001).setDepth(10)
        .setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click();
          if (this.onLedger) this.onLedger();
        });

      // Center Primary Control — YOUR MOVE / SEIZE (1-bit polarity inversion)
      this._actionGlowG = this.add.graphics().setDepth(8);
      this._actionBgG = this.add.graphics().setDepth(8);
      this.actionHub = this.add.rectangle(W / 2, 785, 138, 78, STARK, 0.001)
        .setDepth(10).setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click(1.08);
          if (this.onAction) this.onAction();
        });
      this.actionT = this.add.text(W / 2, 778, "WAITING", style(13, STARK_HEX, { align: "center", strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(9).setLetterSpacing(1.5);
      this.actionSubT = this.add.text(W / 2, 804, "", monoStyle(8.5, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(9).setLetterSpacing(1.2);
      this._actionState = { label: "WAITING", on: false, danger: false };
      this._paintActionHub(0);

      // Right Control — RELICS + Live Numeric Count Escutcheon
      const rg = this.add.graphics().setDepth(8);
      rg.fillStyle(ABYSS, 1).fillRect(rx - 50, hy - 36, 100, 72);
      rg.lineStyle(1, STARK, 1).strokeRect(rx - 50, hy - 36, 100, 72);
      strokeCornerBrackets(rg, rx - 47, hy - 33, rx + 47, hy + 33, 6, STARK, 1);
      this.add.image(rx, hy - 10, "icons", THEME.ICON.briefcase).setScale(2).setDepth(9);
      this.add.text(rx, hy + 20, "RELICS", monoStyle(10.5, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(9).setLetterSpacing(1.5);
      this._relicBadgeG = this.add.graphics().setDepth(10);
      this._relicBadgeT = this.add.text(rx + 38, hy - 28, "0", monoStyle(11, ABYSS_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(11);
      this.setRelicCount(0);
      this.add.rectangle(rx, hy, 100, 72, STARK, 0.001).setDepth(10)
        .setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click();
          if (this.onKit) this.onKit();
        });
    }

    setRelicCount(n) {
      this._relicCount = Math.max(0, n | 0);
      if (!this._relicBadgeG || !this._relicBadgeT) return;
      const bx = 326 + 38, by = 788 - 28;
      this._relicBadgeG.clear();
      const has = this._relicCount > 0;
      this._relicBadgeG.fillStyle(has ? STARK : ABYSS, 1).fillRect(bx - 12, by - 10, 24, 20);
      this._relicBadgeG.lineStyle(1, STARK, 1).strokeRect(bx - 12, by - 10, 24, 20);
      this._relicBadgeT.setText(String(this._relicCount)).setColor(has ? ABYSS_HEX : STARK_HEX);
    }

    _paintActionHub(stepPhase) {
      if (!this._actionBgG) return;
      const { on, danger } = this._actionState;
      const x0 = W / 2 - 69, y0 = 785 - 39, w = 138, h = 78;
      this._actionGlowG.clear();
      if ((on || danger) && !reducedMotion()) {
        const pad = stepPhase ? 5 : 3;
        strokeCornerBrackets(this._actionGlowG, x0 - pad, y0 - pad, x0 + w + pad, y0 + h + pad, 10, danger ? CRIMSON : STARK, 2);
      }
      this._actionBgG.clear();
      if (danger) {
        // Lethal SEIZE SHOT only: pure #000000 fill + 2px #C8102E outer & inner stepped rule
        this._actionBgG.fillStyle(ABYSS, 1).fillRect(x0, y0, w, h);
        this._actionBgG.lineStyle(2, CRIMSON, 1).strokeRect(x0, y0, w, h);
        this._actionBgG.lineStyle(1, CRIMSON, 1).strokeRect(x0 + 4, y0 + 4, w - 8, h - 8);
      } else if (on) {
        // Active YOUR MOVE: 1-bit polarity inversion (#FFFFFF slab, #000000 text)
        this._actionBgG.fillStyle(STARK, 1).fillRect(x0, y0, w, h);
        this._actionBgG.lineStyle(2, STARK, 1).strokeRect(x0, y0, w, h);
        this._actionBgG.lineStyle(1, ABYSS, 1).strokeRect(x0 + 3, y0 + 3, w - 6, h - 6);
      } else {
        // Idle WAITING: #000000 slab with 1px dashed #FFFFFF border
        this._actionBgG.fillStyle(ABYSS, 1).fillRect(x0, y0, w, h);
        strokeDashedRect(this._actionBgG, x0, y0, w, h, STARK, 4, 4);
      }
    }

    /* ================= LAYOUT (VERIFIED ZERO-OVERLAP 5p–12p) ================= */
    setPortraits(map) {
      if (!map) return;
      this._portraits = {};
      Object.keys(map).forEach((k) => { this._portraits[+k] = map[k]; });
    }
    _pmap(id) {
      return this._portraits && this._portraits[id] != null ? this._portraits[id] : id % 12;
    }
    seatAngle(i, n) { return -Math.PI / 2 + i * (Math.PI * 2 / n); }
    seatXY(id) { const s = this.seats.get(id); return s ? { x: s.homeX, y: s.homeY } : this.eyeXY(); }
    eyeXY() { return { x: CX, y: (this._eye && this._eye.y) || CY }; }
    kitXY() { return this._kitXY; }

    _buildCleanFaces() {
      this._faceKey = "faces";
      try {
        if (!this.textures.exists("faces")) return;
        if (this.textures.exists("faces_clean")) { this._faceKey = "faces_clean"; return; }
        const src = this.textures.get("faces").getSourceImage();
        if (!src) return;
        const ct = this.textures.createCanvas("faces_clean", 152, 114);
        const ctx = ct.getContext();
        ctx.clearRect(0, 0, 152, 114);
        for (let idx = 0; idx < 12; idx++) {
          const r = Math.floor(idx / 4), c = idx % 4;
          const dx = c * 38 + 1, dy = r * 38 + 1;
          ctx.drawImage(src, c * 36, r * 36, 36, 36, dx, dy, 36, 36);
          ct.add(idx, 0, dx, dy, 36, 36);
        }
        ct.refresh();
        this._faceKey = "faces_clean";
      } catch (_) { this._faceKey = "faces"; }
    }

    layout(order) {
      const n = order.length;
      // Verified 3-tier parametric layout (W2-02 + W3-02 P1-5: zero bracket/arrow/Eye overlap at 5p, 8p, 12p)
      const L = n <= 6
        ? { S: 72, fsc: 1.80, cy: 408, rx: 130, ry: 154, rEye: 46, pGap: 17, pH2: 11, pFs: 11,
            cGap: 15, cFs: 8.8, cBang: 13, cR: 6, dGap: 9, dStep: 11, dR: 3.0, sFs: 14, aOff: 43 }
        : n <= 8
        ? { S: 58, fsc: 1.45, cy: 408, rx: 134, ry: 174, rEye: 42, pGap: 15, pH2: 10, pFs: 10,
            cGap: 14, cFs: 8.0, cBang: 12, cR: 5.5, dGap: 8, dStep: 9.5, dR: 2.5, sFs: 12, aOff: 35 }
        : { S: 44, fsc: 1.10, cy: 404, rx: 144, ry: 206, rEye: 38, pGap: 11, pH2: 8, pFs: 8.5,
            cGap: 13, cFs: 7.0, cBang: 10, cR: 4.5, dGap: 7.5, dStep: 8.5, dR: 2.2, sFs: 9.5, aOff: 25 };
      this._L = L;
      const S = L.S;
      this.S = S;
      this.FSC = L.fsc;
      const HS = S / 2;

      order.forEach((id, i) => {
        const a = this.seatAngle(i, n);
        const x = Math.round(CX + L.rx * Math.cos(a));
        const y = Math.round(L.cy + L.ry * Math.sin(a));
        const leftHalf = Math.cos(a) < -0.2;

        const haloG = this.add.graphics().setDepth(4);
        const frameG = this.add.graphics().setDepth(5);
        const tile = this.add.rectangle(x, y, S, S, ABYSS, 0.001).setDepth(5);
        const broken = this.add.graphics().setDepth(5).setVisible(false);
        const arm = Math.round(S * 0.24);
        strokeCornerBrackets(broken, x - HS, y - HS, x + HS, y + HS, arm, CRIMSON, 2);
        // Diagonal crimson cross-slash on dead portrait
        broken.lineStyle(1, CRIMSON, 1);
        broken.lineBetween(x - HS + 2, y - HS + 2, x + HS - 2, y + HS - 2);

        // Sacred untinted 1-bit JJ99 portrait
        const face = this.add.image(x, y, this._faceKey || "faces", this._pmap(id))
          .setScale(this.FSC).setDepth(6);

        // Pure 1-bit 50% Bayer checkerboard mask for dead portraits (replaces setAlpha(0.32) gray fade!)
        const deadMaskG = this.add.graphics().setDepth(7).setVisible(false);
        deadMaskG.fillStyle(ABYSS, 1);
        const mx0 = Math.round(x - HS), my0 = Math.round(y - HS);
        for (let py = 0; py < S; py += 2) {
          for (let px = (py % 4 === 0 ? 0 : 2); px < S; px += 4) {
            deadMaskG.fillRect(mx0 + px, my0 + py, 2, 2);
          }
        }

        const plateG = this.add.graphics().setDepth(6);
        const nameT = this.add.text(x, y + HS + L.pGap, "", style(L.pFs, STARK_HEX))
          .setOrigin(0.5).setResolution(2).setLetterSpacing(n > 8 ? 1 : 1.5).setDepth(7);
        const dots = [...Array(5)].map(() => ({ on: false, t: 0, alpha: 1 }));
        const chipG = this.add.graphics().setDepth(8);
        const stamp = this.add.text(x, y, "", style(L.sFs, CRIMSON_HEX, { strokeThickness: 0 }))
          .setOrigin(0.5).setResolution(2).setAngle(-11).setDepth(9).setVisible(false)
          .setBackgroundColor(ABYSS_HEX).setPadding(3, 1, 3, 1).setName("stamp");

        this.seats.set(id, {
          id, x, y, homeX: x, homeY: y, i, leftHalf,
          haloG, frameG, tile, broken, face, deadMaskG, plateG, nameT, chipG, chipObjs: [], stamp,
          tk: 1, fa: 1, side: "SAINT", active: false, dots, shown: 0, cover: 0, dead: false, q: Promise.resolve(),
        });
      });

      if (!this.dotG) this.dotG = this.add.graphics().setDepth(8);
      this._buildEye();
      this.built = true;
    }

    /* ================= LIVING 1-BIT PIXELATED ART DECO ALL-SEEING EYE ================= */
    _buildEye() {
      const L = this._L || { cy: CY, rEye: 46 };
      const ex = CX, ey = L.cy, r = L.rEye;

      this._eyeHaloG = this.add.graphics().setDepth(3);
      this._eyeBodyG = this.add.graphics().setDepth(4);
      this._eyeFxG = this.add.graphics().setDepth(15);

      this._eye = {
        x: ex, y: ey, r,
        publicTargetId: null,
        localAimId: null,
        beamTargetId: null,
        gx: 0, gy: 0,
        targetGx: 0, targetGy: 0,
        openFactor: 1,
        blinkStep: 0,
        blinkTimer: 0,
        nextBlinkAt: 3600,
        gazeAccum: 0,
        venom: false,
        lethalPulse: false,
        dirtyHalo: true,
        dirtyBody: true,
      };

      this._paintEyeHalo();
      this._paintEyeBody();

      // Re-homed VENOM ARMED banner cleanly below the Eye (zero Eye collision!)
      this.poisonChip = this.add.text(ex, ey + r + 14, (THEME.COPY && THEME.COPY.venomArmed) || "VENOM ARMED",
        monoStyle(9.5, CRIMSON_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(9)
        .setBackgroundColor(ABYSS_HEX).setPadding(5, 2, 5, 2).setVisible(false);
    }

    _paintEyeHalo() {
      const e = this._eye;
      if (!e || !this._eyeHaloG) return;
      e.dirtyHalo = false;
      const g = this._eyeHaloG;
      const ex = e.x, ey = e.y, R = e.r;
      const accent = (e.venom || e.lethalPulse) ? CRIMSON : STARK;
      g.clear();

      // Stepped ziggurat outer diamond interior fill (#000000) + 1px #FFFFFF staircase border
      const step = 4;
      const steps = Math.max(4, Math.floor(R / step));
      const pts = [];
      for (let i = 0; i <= steps; i++) pts.push([ex + i * step, ey - (steps - i) * step]);
      for (let i = 1; i <= steps; i++) pts.push([ex + (steps - i) * step, ey + i * step]);
      for (let i = 1; i <= steps; i++) pts.push([ex - i * step, ey + (steps - i) * step]);
      for (let i = 1; i < steps; i++) pts.push([ex - (steps - i) * step, ey - i * step]);

      g.fillStyle(ABYSS, 1);
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
      g.closePath();
      g.fillPath();

      // Draw crisp stepped ziggurat staircase border (pure orthogonal horizontal/vertical pixel steps!)
      g.lineStyle(1, STARK, 1);
      for (let q = 0; q < 4; q++) {
        const sx = (q === 0 || q === 1) ? 1 : -1;
        const sy = (q === 0 || q === 3) ? -1 : 1;
        for (let i = 0; i < steps; i++) {
          const x0 = ex + sx * (i * step);
          const y0 = ey + sy * ((steps - i) * step);
          const x1 = ex + sx * ((i + 1) * step);
          const y1 = ey + sy * ((steps - i - 1) * step);
          g.lineBetween(x0, y0, x1, y0);
          g.lineBetween(x1, y0, x1, y1);
        }
      }

      // Inner stepped diamond at ~0.76 * R
      const inSteps = Math.max(3, Math.floor((R * 0.74) / step));
      g.lineStyle(1, accent, 1);
      for (let q = 0; q < 4; q++) {
        const sx = (q === 0 || q === 1) ? 1 : -1;
        const sy = (q === 0 || q === 3) ? -1 : 1;
        for (let i = 0; i < inSteps; i++) {
          const x0 = ex + sx * (i * step);
          const y0 = ey + sy * ((inSteps - i) * step);
          const x1 = ex + sx * ((i + 1) * step);
          const y1 = ey + sy * ((inSteps - i - 1) * step);
          g.lineBetween(x0, y0, x1, y0);
          g.lineBetween(x1, y0, x1, y1);
        }
      }

      // 4 Cardinal Art Deco Sunburst Spikes (stepped 2px base -> 1px tip)
      g.fillStyle(STARK, 1);
      g.fillRect(ex - 1, ey - R - 5, 2, 10);
      g.fillRect(ex - 1, ey + R - 5, 2, 10);
      g.fillRect(ex - R - 5, ey - 1, 10, 2);
      g.fillRect(ex + R - 5, ey - 1, 10, 2);
      // Inner cardinal ticks (crimson when VENOM/lethal)
      g.fillStyle(accent, 1);
      g.fillRect(ex - 2, ey - Math.round(R * 0.78), 4, 2);
      g.fillRect(ex - 2, ey + Math.round(R * 0.78) - 2, 4, 2);

      // 4 Diagonal 45-deg stepped pixel rays + fixed 2x2 Bayer dither ornament ticks
      const d0 = Math.round(R * 0.62), d1 = Math.round(R * 0.84);
      g.fillStyle(STARK, 1);
      [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([sx, sy]) => {
        for (let k = d0; k <= d1; k += 2) {
          g.fillRect(ex + sx * Math.round(k * 0.7), ey + sy * Math.round(k * 0.7), 2, 2);
        }
        // Symmetric Art Deco corner dither dots (static ornament, zero chamber coupling)
        const ox = Math.round(R * 0.42), oy = Math.round(R * 0.82);
        g.fillRect(ex + sx * ox, ey + sy * oy, 2, 2);
        g.fillRect(ex + sx * oy, ey + sy * ox, 2, 2);
      });
    }

    _paintEyeBody() {
      const e = this._eye;
      if (!e || !this._eyeBodyG) return;
      e.dirtyBody = false;
      const g = this._eyeBodyG;
      const ex = e.x, ey = e.y, R = e.r;
      const aw = Math.round((R * 0.68) / 2) * 2;
      const ah = Math.round((R * 0.36) / 2) * 2;
      const open = e.openFactor;
      const pupilCol = (e.venom || e.lethalPulse) ? CRIMSON : ABYSS;
      g.clear();

      // Blink shut state: razor-sharp 2px horizontal white pixel slit
      if (open <= 0.05) {
        g.fillStyle(ABYSS, 1).fillRect(ex - aw - 2, ey - 3, (aw + 2) * 2, 6);
        g.fillStyle(STARK, 1).fillRect(ex - aw, ey - 1, aw * 2, 2);
        // Corner lashes
        g.fillRect(ex - aw - 2, ey - 3, 2, 2);
        g.fillRect(ex + aw, ey - 3, 2, 2);
        return;
      }

      // Stepped 2px-column Almond Sclera (#FFFFFF) with crisp #000000 rim + #FFFFFF outer brow ridge
      const ir = Math.max(6, Math.round((ah * 0.62) / 2) * 2);
      const ir2 = ir * ir;
      const gx = e.gx, gy = e.gy;

      for (let px = -aw; px <= aw; px += 2) {
        const t = px / aw;
        const rawH = Math.round(ah * (1 - t * t) * open);
        const h = Math.max(0, Math.round(rawH / 2) * 2);
        if (h <= 0) {
          g.fillStyle(STARK, 1).fillRect(ex + px, ey - 1, 2, 2);
          continue;
        }
        // Outer Art Deco stepped eyelid brow & lower rim
        g.fillStyle(STARK, 1).fillRect(ex + px, ey - h - 4, 2, 2);
        g.fillStyle(STARK, 1).fillRect(ex + px, ey + h + 2, 2, 2);
        // Black separation moat
        g.fillStyle(ABYSS, 1).fillRect(ex + px, ey - h - 2, 2, 2);
        g.fillStyle(ABYSS, 1).fillRect(ex + px, ey + h, 2, 2);
        // Pure #FFFFFF almond sclera column
        g.fillStyle(STARK, 1).fillRect(ex + px, ey - h, 2, h * 2);

        // Clipped iris + pupil scanline strictly inside [-h, +h - 2]
        const dx = px - gx;
        if (Math.abs(dx) <= ir) {
          for (let py = -h; py <= h - 2; py += 2) {
            const dy = py - gy;
            const d2 = dx * dx + dy * dy;
            if (d2 <= ir2) {
              // Razor-sharp vertical diamond slit pupil
              const inSlit = (Math.abs(dx) * 2.2 + Math.abs(dy)) <= (ir * 0.72);
              const isGlint = (dx === -2 && dy === -2);
              const isTick = !inSlit && (
                (Math.abs(dx) <= 1 && Math.abs(Math.abs(dy) - (ir - 2)) <= 1) ||
                (Math.abs(dy) <= 1 && Math.abs(Math.abs(dx) - (ir - 2)) <= 1)
              );
              if (isGlint || isTick) {
                g.fillStyle(STARK, 1).fillRect(ex + px, ey + py, 2, 2);
              } else {
                g.fillStyle(inSlit ? pupilCol : ABYSS, 1).fillRect(ex + px, ey + py, 2, 2);
              }
            }
          }
        }
      }
    }

    _computeEyeTargetOffset() {
      const e = this._eye;
      if (!e) return;
      const targetId = e.beamTargetId != null ? e.beamTargetId
        : (e.localAimId != null ? e.localAimId : e.publicTargetId);
      if (targetId == null) {
        e.targetGx = 0; e.targetGy = 0;
        return;
      }
      const s = this.seats.get(targetId);
      if (!s) { e.targetGx = 0; e.targetGy = 0; return; }
      const aw = Math.round((e.r * 0.68) / 2) * 2;
      const ah = Math.round((e.r * 0.36) / 2) * 2;
      const maxGx = Math.max(4, Math.round((aw * 0.34) / 2) * 2);
      const maxGy = Math.max(2, Math.round((ah * 0.28) / 2) * 2);
      const vx = s.homeX - e.x, vy = s.homeY - e.y;
      const len = Math.hypot(vx, vy) || 1;
      e.targetGx = Math.round(((vx / len) * maxGx) / 2) * 2;
      e.targetGy = Math.round(((vy / len) * maxGy) / 2) * 2;
    }

    setEyePublicTarget(id) {
      const e = this._eye;
      if (!e) return;
      if (id === e.publicTargetId) return; // Empty-event refresh immunity (no twitch / blink reset!)
      e.publicTargetId = id != null ? id : null;
      e.localAimId = null; // W3-02 P0-4: unconditionally clear stale localAimId on turn/winner change
      this._computeEyeTargetOffset();
    }

    setLocalAimGaze(id) {
      const e = this._eye;
      if (!e) return;
      e.localAimId = id != null ? id : null;
      this._computeEyeTargetOffset();
    }

    clearLocalAimGaze() {
      const e = this._eye;
      if (!e || e.localAimId == null) return;
      e.localAimId = null;
      this._computeEyeTargetOffset();
    }

    _setEyeVenom(on) {
      const e = this._eye;
      if (!e) return;
      const v = !!on;
      if (e.venom !== v) {
        e.venom = v;
        e.dirtyHalo = true;
        e.dirtyBody = true;
      }
    }

    eyeBlink() {
      const e = this._eye;
      if (!e || reducedMotion()) return;
      e.blinkStep = 1;
      e.blinkTimer = 0;
    }

    clearEyeFx() {
      if (this._eyeFxG) this._eyeFxG.clear();
      const e = this._eye;
      if (!e) return;
      const hadLethal = e.lethalPulse;
      e.lethalPulse = false;
      e.beamTargetId = null;
      this._computeEyeTargetOffset();
      if (hadLethal) {
        e.dirtyHalo = true;
        e.dirtyBody = true;
      }
    }

    _drawPixelLine(g, x0, y0, x1, y1, color, size, dashed) {
      const step = size || 2;
      const dx = x1 - x0, dy = y1 - y0;
      const dist = Math.hypot(dx, dy);
      const count = Math.max(1, Math.floor(dist / step));
      g.fillStyle(color, 1);
      for (let i = 0; i <= count; i++) {
        if (dashed && (i % 4 >= 2)) continue;
        const px = Math.round((x0 + (dx * i) / count) / 2) * 2;
        const py = Math.round((y0 + (dy * i) / count) / 2) * 2;
        g.fillRect(px - Math.floor(step / 2), py - Math.floor(step / 2), step, step);
      }
    }

    async eyeBeam(targetId, opts) {
      opts = opts || {};
      const e = this._eye;
      const s = this.seats.get(targetId);
      if (!e || !s || !this._eyeFxG) return;

      const color = opts.color === CRIMSON ? CRIMSON : STARK;
      const width = opts.width || 2;
      const holdMs = opts.holdMs != null ? opts.holdMs : 200;
      const isLethal = color === CRIMSON;

      e.beamTargetId = targetId;
      if (isLethal) { e.lethalPulse = true; e.dirtyHalo = true; }
      this._computeEyeTargetOffset();
      e.gx = e.targetGx; e.gy = e.targetGy;
      e.dirtyBody = true;
      this._paintEyeHalo();
      this._paintEyeBody();

      const ang = Math.atan2(s.homeY - e.y, s.homeX - e.x);
      const rStart = Math.round(e.r * 0.72);
      const rEnd = Math.max(0, Math.hypot(s.homeX - e.x, s.homeY - e.y) - ((this.S || 72) / 2 + 4));
      const sx = e.x + Math.cos(ang) * rStart;
      const sy = e.y + Math.sin(ang) * rStart;
      const tx = e.x + Math.cos(ang) * rEnd;
      const ty = e.y + Math.sin(ang) * rEnd;
      const perpX = -Math.sin(ang), perpY = Math.cos(ang);

      const drawProg = (p, tickPhase) => {
        if (!this._eyeFxG) return;
        const g = this._eyeFxG;
        g.clear();
        const cx = sx + (tx - sx) * p;
        const cy = sy + (ty - sy) * p;
        // Black 2px knockout casing for razor contrast over portraits/text
        this._drawPixelLine(g, sx, sy, cx, cy, ABYSS, width + 2, false);
        this._drawPixelLine(g, sx, sy, cx, cy, color, width, false);
        // Stepped Art Deco diamond chevrons along beam
        if (opts.chevrons !== false && p >= 0.5) {
          const marks = [0.35, 0.65, 0.92];
          marks.forEach((m) => {
            if (m > p) return;
            const mx = Math.round((sx + (tx - sx) * m) / 2) * 2;
            const my = Math.round((sy + (ty - sy) * m) / 2) * 2;
            const wing = tickPhase ? 5 : 3;
            g.fillStyle(color, 1);
            g.fillRect(Math.round(mx + perpX * wing) - 1, Math.round(my + perpY * wing) - 1, 2, 2);
            g.fillRect(Math.round(mx - perpX * wing) - 1, Math.round(my - perpY * wing) - 1, 2, 2);
          });
        }
        // Impact stepped diamond cap at target frame edge
        if (p >= 0.95) {
          const ex0 = Math.round(tx / 2) * 2, ey0 = Math.round(ty / 2) * 2;
          g.fillStyle(color, 1);
          g.fillRect(ex0 - 4, ey0 - 1, 8, 2);
          g.fillRect(ex0 - 1, ey0 - 4, 2, 8);
        }
      };

      if (reducedMotion()) {
        drawProg(1, 0);
        await this.w(80);
      } else {
        for (const p of [0.33, 0.66, 1.0]) {
          drawProg(p, 0);
          await this.w(28);
        }
        drawProg(1.0, 1);
        await this.w(holdMs);
      }
      this.clearEyeFx();
    }

    async eyeTwinThread(idA, idB, opts) {
      opts = opts || {};
      const e = this._eye;
      const a = this.seats.get(idA), b = this.seats.get(idB);
      if (!e || !a || !b || !this._eyeFxG) return;
      const color = STARK;
      const holdMs = opts.holdMs != null ? opts.holdMs : 380;

      const drawThread = (phase) => {
        if (!this._eyeFxG) return;
        const g = this._eyeFxG;
        g.clear();
        [[a.homeX, a.homeY, e.x, e.y], [e.x, e.y, b.homeX, b.homeY]].forEach(([x0, y0, x1, y1]) => {
          const ang = Math.atan2(y1 - y0, x1 - x0);
          const px = -Math.sin(ang) * 3, py = Math.cos(ang) * 3;
          this._drawPixelLine(g, x0 + px, y0 + py, x1 + px, y1 + py, color, 2, phase === 1);
          this._drawPixelLine(g, x0 - px, y0 - py, x1 - px, y1 - py, color, 2, phase === 0);
        });
        // Center stepped diamond knot over Eye
        g.fillStyle(STARK, 1);
        g.fillRect(e.x - 4, e.y - 4, 8, 2);
        g.fillRect(e.x - 4, e.y + 2, 8, 2);
      };

      if (reducedMotion()) {
        drawThread(0);
        await this.w(80);
      } else {
        drawThread(0); await this.w(Math.round(holdMs * 0.5));
        drawThread(1); await this.w(Math.round(holdMs * 0.5));
      }
      this.clearEyeFx();
    }

    async eyePulse(kind) {
      const e = this._eye;
      if (!e || !this._eyeFxG) return;
      const color = kind === "crimson" ? CRIMSON : STARK;
      const stepsList = reducedMotion() ? [e.r + 12] : [e.r + 4, e.r + 10, e.r + 16, e.r + 22];
      for (const rad of stepsList) {
        if (!this._eyeFxG) break;
        const g = this._eyeFxG;
        g.clear();
        const st = 4, n = Math.max(4, Math.floor(rad / st));
        g.lineStyle(2, color, 1);
        for (let q = 0; q < 4; q++) {
          const sx = (q === 0 || q === 1) ? 1 : -1;
          const sy = (q === 0 || q === 3) ? -1 : 1;
          for (let i = 0; i < n; i++) {
            const x0 = e.x + sx * (i * st), y0 = e.y + sy * ((n - i) * st);
            const x1 = e.x + sx * ((i + 1) * st), y1 = e.y + sy * ((n - i - 1) * st);
            g.lineBetween(x0, y0, x1, y0);
            g.lineBetween(x1, y0, x1, y1);
          }
        }
        await this.w(55);
      }
      if (this._eyeFxG) this._eyeFxG.clear();
    }

    dim(on) {
      if (!this._dim) this._dim = this.add.rectangle(W / 2, H / 2, W, H, ABYSS, 1).setVisible(false);
      this._dim.setDepth(16).setVisible(!!on);
      if (on) this.children.bringToTop(this._dim);
    }

    /* ================= SETTLE RENDER ================= */
    render(view, roster) {
      if (!this.built) this.layout(view.order);
      this.clearEyeFx(); // W3-02 P1-6: guarantee no frozen beam or crimson pupil after CHOREO.skip()
      if (this._arrow) this._arrow.setVisible(false);
      this._activeSeatId = view.winner == null ? view.current : null;
      this.setEyePublicTarget(this._activeSeatId);
      view.players.forEach((p) => this.paintSeat(p, view, roster));
      if (view.winner == null) this.dialTo(view.current, false);
      this.setScan(view.scan);
      this.setPoisonChip(!!view.poison_armed);
      this.bandCode.setText(this._code || "");
      const handTot = Object.values(view.your_hand || {}).reduce((a, b) => a + b, 0);
      const spTot = Object.values(view.your_specials || {}).reduce((a, b) => a + b, 0);
      this.setRelicCount(handTot + spTot);
    }

    _drawReliquaryFrame(s) {
      const L = this._L || { S: this.S || 72 };
      const S = L.S, hs = S / 2;
      const x0 = Math.round(s.x - hs), y0 = Math.round(s.y - hs);
      const tick = S >= 58 ? 6 : 4;
      const g = s.frameG;
      g.clear();
      if (s.dead) return;

      // Pure #000000 portrait cavity (untinted 1-bit JJ99 face pops cleanly)
      g.fillStyle(ABYSS, 1).fillRect(x0, y0, S, S);

      if (s.active) {
        g.lineStyle(2, STARK, 1).strokeRect(x0 - 1, y0 - 1, S + 2, S + 2);
        g.lineStyle(1, STARK, 1).strokeRect(x0 - 4, y0 - 4, S + 8, S + 8);
      } else if (s.side === "SAINT") {
        // SAINTS: 2px solid outer + 1px stepped inner Art Deco double-hairline
        g.lineStyle(2, STARK, 1).strokeRect(x0, y0, S, S);
        g.lineStyle(1, STARK, 1).strokeRect(x0 + 3, y0 + 3, S - 6, S - 6);
      } else if (s.side === "SINNER") {
        // SINNERS: 1px razor hairline + corner studs
        g.lineStyle(1, STARK, 1).strokeRect(x0, y0, S, S);
      } else {
        // FFA: 1px dashed outer frame
        strokeDashedRect(g, x0, y0, S, S, STARK, 4, 3);
      }

      // 4 crisp stepped corner notches
      strokeCornerBrackets(g, x0 - 2, y0 - 2, x0 + S + 2, y0 + S + 2, tick, STARK, s.active ? 2 : 1);
    }

    paintSeat(p, view, roster, live) {
      const s = this.seats.get(p.id); if (!s) return;
      const eq = !view.teams_active;
      const tm = THEME.TEAMS[p.team] || THEME.TEAMS.RED;
      s.tk = 1; s.fa = eq ? 1 : (tm.fa != null ? tm.fa : 1);
      s.side = eq ? "FFA" : (tm.plate === 0xffffff ? "SAINT" : "SINNER");
      s.dead = !p.alive;
      s.active = p.alive && p.id === view.current && view.winner == null;

      this.repaintPlate(s, THEME.seatName(p.id, roster),
        !p.alive ? "dead" : (eq ? "bare" : (tm.plate === 0xffffff ? "box" : "rules")));
      this.syncCover(s, p.alive ? p.cover : 0, !!live);
      this.setChips(s, p, roster);
      this._drawReliquaryFrame(s);

      s.face.setFrame(this._pmap(p.id));
      s.face.setScale(this.FSC || 1.80);
      if (s.active && !live) this._arrowTo(p.id);
      const deadWord = (THEME.COPY && THEME.COPY.deadStamp) || "CLAIMED";
      if (!p.alive) {
        s.frameG.clear();
        s.haloG.clear();
        s.broken.setVisible(true);
        s.face.setAlpha(1); // Pure 1-bit: never alpha-fade to gray!
        if (s.deadMaskG) s.deadMaskG.setVisible(true);
        this._fitStamp(s, deadWord, true);
      } else {
        s.broken.setVisible(false);
        s.face.setAlpha(1);
        if (s.deadMaskG) s.deadMaskG.setVisible(false);
        if (s.stamp.text === deadWord || s.stamp.text === "BURNED") s.stamp.setVisible(false);
      }
    }

    repaintPlate(s, nm, mode) {
      const L = this._L || { S: this.S || 72, pGap: 17, pH2: 11 };
      const g = s.plateG, ny = s.y + L.S / 2 + L.pGap;
      g.clear();
      s.nameT.setText(nm).setY(ny);
      if (mode === "dead") {
        s.nameT.setColor(STARK_HEX).setStroke(ABYSS_HEX, 3);
        g.lineStyle(1, CRIMSON, 1);
        g.lineBetween(s.x - s.nameT.width / 2 - 2, ny, s.x + s.nameT.width / 2 + 2, ny);
        return;
      }
      const w2 = L.S / 2 + 2, h2 = L.pH2;
      if (mode === "box") { // SAINTS — inverted #FFFFFF slab, #000000 bold initials
        s.nameT.setColor(ABYSS_HEX).setStroke(STARK_HEX, 0);
        g.fillStyle(STARK, 1).fillRect(s.x - w2, ny - h2, w2 * 2, h2 * 2);
        g.lineStyle(1, ABYSS, 1).strokeRect(s.x - w2 + 1, ny - h2 + 1, w2 * 2 - 2, h2 * 2 - 2);
      } else if (mode === "rules") { // SINNERS — #000000 plate with 1px solid #FFFFFF border
        s.nameT.setColor(STARK_HEX).setStroke(ABYSS_HEX, 2);
        g.fillStyle(ABYSS, 1).fillRect(s.x - w2, ny - h2, w2 * 2, h2 * 2);
        g.lineStyle(1, STARK, 1).strokeRect(s.x - w2, ny - h2, w2 * 2, h2 * 2);
      } else { // FFA bare — #000000 plate with top/bottom #FFFFFF hairlines
        s.nameT.setColor(STARK_HEX).setStroke(ABYSS_HEX, 2);
        g.fillStyle(ABYSS, 1).fillRect(s.x - w2, ny - h2, w2 * 2, h2 * 2);
        g.lineStyle(1, STARK, 1);
        g.lineBetween(s.x - w2, ny - h2, s.x + w2, ny - h2);
        g.lineBetween(s.x - w2, ny + h2, s.x + w2, ny + h2);
      }
    }

    setChips(s, p, roster) {
      const g = s.chipG;
      g.clear();
      s.chipObjs.forEach((o) => o.destroy());
      s.chipObjs = [];
      if (!p.alive) return;
      const dirt = (p.immune_from || []).map((c) => THEME.seatName(c, roster));
      const L = this._L || { S: this.S || 72, cGap: 15, cFs: 8.8, cBang: 13, cR: 6 };
      const side = s.leftHalf ? 1 : -1;
      const bx = s.x + side * (L.S / 2 + L.cGap);
      let cy = s.y - L.S / 2 + 8;
      if (p.shaken) {
        const r = L.cR, d = Math.round(r * 0.7);
        g.lineStyle(2, STARK, 1).strokeRect(bx - r, cy - r, r * 2, r * 2);
        g.lineBetween(bx - d, cy + d, bx + d, cy - d);
        cy += r * 2 + 6;
      }
      if (p.poison_by != null) {
        const pName = THEME.seatName(p.poison_by, roster).slice(0, 4);
        const bTag = this.add.text(bx, cy, "BLEED", monoStyle(Math.max(6.5, L.cFs * 0.82), CRIMSON_HEX))
          .setOrigin(0.5, 0).setResolution(2).setDepth(9);
        s.chipObjs.push(bTag);
        cy += bTag.height + 1;
        const pTag = this.add.text(bx, cy, pName, monoStyle(L.cFs, CRIMSON_HEX))
          .setOrigin(0.5, 0).setResolution(2).setDepth(9);
        s.chipObjs.push(pTag);
        cy += pTag.height + 2;
      }
      if (dirt.length) {
        s.chipObjs.push(this.add.text(bx, cy - 1, "!", monoStyle(L.cBang, STARK_HEX))
          .setOrigin(0.5).setResolution(2).setDepth(9));
        cy += Math.round(L.cBang * 1.05);
        dirt.forEach((n) => {
          const t = this.add.text(bx, cy, n.slice(0, 4), monoStyle(L.cFs, STARK_HEX))
            .setOrigin(0.5, 0).setResolution(2).setDepth(9);
          s.chipObjs.push(t);
          cy += t.height + 2;
        });
      }
    }

    /* ================= GRACE PIPS (CRISP 1-BIT PIXEL SQUARES) ================= */
    _tw(obj, props, dur, ease) {
      return new Promise((r) => this.tweens.add({
        targets: obj, ...props, duration: reducedMotion() ? Math.min(dur, 60) : dur,
        ease: ease || "Linear", onComplete: r,
      }));
    }
    syncCover(s, n, animate) {
      if (!animate || !this.sys.isActive()) {
        s.cover = n; s.shown = n;
        s.dots.forEach((q, k) => Object.assign(q, { on: k < n, t: k < n ? 1 : 0, alpha: 1 }));
        return;
      }
      if (n === s.cover) return;
      s.cover = n;
      s.q = s.q.then(() => this._walkCover(s)).catch(() => {});
    }
    async _walkCover(s) {
      while (s.shown !== s.cover) {
        if (s.shown < s.cover) {
          s.shown++;
          const q = s.dots[s.shown - 1];
          Object.assign(q, { on: true, t: 0, alpha: 1 });
          await this._tw(q, { t: 1 }, 150, "Stepped");
        } else {
          const q = s.dots[s.shown - 1];
          await this.w(50);
          Object.assign(q, { on: false, t: 0, alpha: 1 });
          s.shown--;
        }
      }
    }
    clearSticks(id) {
      const s = this.seats.get(id); if (!s) return;
      s.dead = true;
      this.syncCover(s, 0, false);
    }
    _paintDots(g, s) {
      const L = this._L || { S: this.S || 72, dGap: 9, dStep: 11, dR: 3.0 };
      const dSide = s.leftHalf ? -1 : 1;
      const px = Math.round(s.x + dSide * (L.S / 2 + L.dGap));
      const yBot = Math.round(s.y + L.S / 2 - 5);
      const col = s.shown <= 2 ? CRIMSON : STARK;
      const sz = Math.max(4, Math.round(L.dR * 2));
      const half = Math.floor(sz / 2);
      for (let k = 0; k < 5; k++) {
        const q = s.dots[k], cy = Math.round(yBot - k * L.dStep);
        if (q.on) {
          g.fillStyle(col, 1).fillRect(px - half, cy - half, sz, sz);
        } else {
          g.fillStyle(ABYSS, 1).fillRect(px - half, cy - half, sz, sz);
          g.lineStyle(1, STARK, 1).strokeRect(px - half, cy - half, sz, sz);
        }
      }
    }

    update(time, dt) {
      const step = Math.min(dt || 16, 50) / 1000;
      const stepPhase = Math.floor(time / 500) % 2;

      // Ambient 1-bit pixel motes (pure alpha 1 or 0)
      if (this._ash && !this._hitStopped && !reducedMotion()) {
        const venomHot = !!(this.poisonChip && this.poisonChip.visible);
        for (let i = 0; i < this._ash.length; i++) {
          const p = this._ash[i];
          p.obj.y -= p.speedY * step;
          if (p.obj.y < 118) { p.obj.y = 660; p.obj.x = Math.round(14 + ((p.obj.x * 1.37) % (W - 28))); }
          if (p.ember) p.obj.setVisible(venomHot && (((Math.floor(time / 240) + i) % 3) !== 0));
        }
      }

      // Stepped 1-bit active-turn brackets & action hub beat (zero soft breathing alpha!)
      if (stepPhase !== this._stepTick) {
        this._stepTick = stepPhase;
        if (this._actionState && (this._actionState.on || this._actionState.danger)) {
          this._paintActionHub(stepPhase);
        }
      }

      // All-Seeing Eye discrete 2px gaze step & eerie 5-frame 1-bit blink state machine
      const e = this._eye;
      if (e) {
        e.gazeAccum += (dt || 16);
        if (e.gazeAccum >= 35) {
          e.gazeAccum = 0;
          if (e.gx !== e.targetGx) {
            e.gx += (e.targetGx > e.gx ? 2 : -2);
            e.dirtyBody = true;
          }
          if (e.gy !== e.targetGy) {
            e.gy += (e.targetGy > e.gy ? 2 : -2);
            e.dirtyBody = true;
          }
        }

        if (!reducedMotion() && !this._hitStopped) {
          if (e.blinkStep === 0 && time >= e.nextBlinkAt) {
            e.blinkStep = 1;
            e.blinkTimer = 0;
          }
          if (e.blinkStep > 0) {
            e.blinkTimer += (dt || 16);
            const FRAMES = [
              { open: 0.65, ms: 40 },
              { open: 0.25, ms: 40 },
              { open: 0.00, ms: 95 },
              { open: 0.35, ms: 45 },
              { open: 1.00, ms: 0 },
            ];
            const f = FRAMES[e.blinkStep - 1];
            if (e.openFactor !== f.open) {
              e.openFactor = f.open;
              e.dirtyBody = true;
            }
            if (e.blinkTimer >= f.ms) {
              e.blinkTimer = 0;
              e.blinkStep++;
              if (e.blinkStep > FRAMES.length) {
                e.blinkStep = 0;
                e.openFactor = 1;
                e.dirtyBody = true;
                e.nextBlinkAt = time + 3200 + Math.random() * 3600;
              }
            }
          }
        }

        if (e.dirtyHalo) this._paintEyeHalo();
        if (e.dirtyBody) this._paintEyeBody();
      }

      const g = this.dotG;
      if (g) {
        g.clear();
        this.seats.forEach((s) => {
          if (!s.dead) {
            this._paintDots(g, s);
            s.haloG.clear();
            if (s.active && !reducedMotion()) {
              const hs = (this.S || 72) / 2 + (stepPhase ? 8 : 6);
              strokeCornerBrackets(s.haloG, Math.round(s.x - hs), Math.round(s.y - hs),
                Math.round(s.x + hs), Math.round(s.y + hs), 7, STARK, 2);
            }
          }
        });
      }
    }

    /* ================= 1-BIT BURN-BAR TIMER & BAND ================= */
    setBand(o) {
      this._bandO = o;
      if (this._tutorialMode) {
        this.bandLine2.setText(o.name || "");
        this.bandNote.setText(o.note || "");
        this._paintTurnWings(!!(o.name));
        return;
      }
      const TALK = 60, DEC = 30, TOTAL = TALK + DEC;
      let left = null;
      if (o.phase === "talk" && o.secs != null) left = DEC + o.secs;
      else if ((o.phase === "decision" || o.phase === "tax" || o.phase === "aiming") && o.secs != null) left = o.secs;

      const pg = this._phaseG;
      pg.clear();
      const bx = this._bar.x, by = this._bar.y, bw = this._bar.w;
      const bg = this.barHatch;
      bg.clear();

      if (left != null) {
        // Crimson strictly for lethal/urgent decision/aiming countdown (<=30s), NEVER non-lethal TOLL (tax)
        const lethalUrgent = o.phase !== "tax" && (o.phase === "aiming" || left <= DEC);
        const col = lethalUrgent ? CRIMSON : STARK;
        const hex = lethalUrgent ? CRIMSON_HEX : STARK_HEX;
        const frac = Math.max(0, Math.min(1, left / TOTAL));

        pg.fillStyle(ABYSS, 1).fillRect(84, 8, 216, 32);
        pg.lineStyle(lethalUrgent ? 2 : 1, col, 1).strokeRect(84, 8, 216, 32);
        const phaseWord = o.phase === "talk" ? "TALK" : o.phase === "tax" ? "TOLL"
          : o.phase === "aiming" ? "AIMING" : (o.bonus ? "BONUS" : "DECIDE");
        this._phaseLbl.setVisible(true).setText(phaseWord).setColor(hex);
        this.barSecs.setVisible(true).setText(fmt(left)).setColor(hex);
        this.bandCode.setVisible(false);

        bg.fillStyle(ABYSS, 1).fillRect(bx, by - 3, bw, 6);
        bg.lineStyle(1, STARK, 1).strokeRect(bx, by - 3, bw, 6);
        const fw = Math.max(2, Math.round(bw * frac));
        bg.fillStyle(col, 1).fillRect(bx, by - 3, fw, 6);
        bg.lineStyle(1, ABYSS, 1);
        bg.lineBetween(bx + Math.round(bw / 3), by - 3, bx + Math.round(bw / 3), by + 3);
        bg.lineBetween(bx + Math.round(bw * 2 / 3), by - 3, bx + Math.round(bw * 2 / 3), by + 3);
      } else {
        pg.fillStyle(ABYSS, 1).fillRect(84, 8, 216, 32);
        pg.lineStyle(1, STARK, 1).strokeRect(84, 8, 216, 32);
        this._phaseLbl.setVisible(false);
        this.barSecs.setVisible(false);
        this.bandCode.setVisible(true).setText(this._code ? ("TABLE " + this._code) : "THE WAGER");
      }

      this.bandLine2.setText(o.name || "");
      this.bandNote.setText(o.note || "");
      this._paintTurnWings(!!(o.name));

      const th = this._thread;
      if (th && th._clock) {
        if (left == null || th._picking || this._tutorialMode) th._clock.cont.setVisible(false);
        else {
          const lethalUrgent = o.phase !== "tax" && (o.phase === "aiming" || left <= DEC);
          const col = lethalUrgent ? CRIMSON : STARK;
          th._clock.cont.setVisible(true);
          const g = th._clock.g, SEG = 24, R = 18;
          const lit = Math.ceil((Math.min(left, TOTAL) / TOTAL) * SEG);
          g.clear();
          for (let k = 0; k < SEG; k++) {
            const a0 = -Math.PI / 2 + (k * 2 * Math.PI) / SEG + 0.06;
            const a1 = -Math.PI / 2 + ((k + 1) * 2 * Math.PI) / SEG - 0.06;
            if (k < lit) {
              g.lineStyle(2, col, 1);
              g.lineBetween(Math.cos(a0) * R, Math.sin(a0) * R, Math.cos(a1) * R, Math.sin(a1) * R);
            }
          }
          th._clock.t.setText(fmt(left)).setColor(lethalUrgent ? CRIMSON_HEX : STARK_HEX);
        }
      }
    }

    _paintTurnWings(on) {
      if (!this._turnWings) return;
      this._turnWings.clear();
      if (!on || !this.bandLine2) return;
      const hw = Math.min(130, Math.round(this.bandLine2.width / 2) + 12);
      this._turnWings.lineStyle(1, STARK, 1);
      this._turnWings.lineBetween(W / 2 - hw - 26, 80, W / 2 - hw, 80);
      this._turnWings.lineBetween(W / 2 + hw, 80, W / 2 + hw + 26, 80);
      this._turnWings.fillStyle(STARK, 1);
      this._turnWings.fillRect(W / 2 - hw - 28, 78, 3, 4);
      this._turnWings.fillRect(W / 2 + hw + 26, 78, 3, 4);
    }

    setCode(code) { this._code = code; if (this.bandCode) this.bandCode.setText(code ? ("TABLE " + code) : ""); }
    setTicker(s) {
      const txt = s && s.trim() ? s : "Tap to speak · Table whispers";
      this.ticker.setText(txt.length > 34 ? txt.slice(0, 33) + "…" : txt).setColor(STARK_HEX);
    }

    /* ================= CEREMONIAL REVEAL (CRISP 1-BIT) ================= */
    decode(txtObj, str, dur) {
      txtObj.setText(str || "");
      const d = reducedMotion() ? 50 : Math.min(dur || 180, 220);
      const oy = txtObj.y;
      txtObj.setAlpha(1).setY(oy + 4);
      return new Promise((resolve) => {
        this.tweens.add({
          targets: txtObj, y: oy, duration: d, ease: "Cubic.easeOut",
          onComplete: () => { if (txtObj.scene) txtObj.setY(oy); resolve(); },
        });
      });
    }
    decodeOut(txtObj, dur) {
      const d = reducedMotion() ? 40 : Math.min(dur || 140, 180);
      return new Promise((resolve) => {
        this.time.delayedCall(d, () => {
          if (txtObj.scene) txtObj.setText("");
          resolve();
        });
      });
    }

    /* ================= COMBAT VFX: HIT-STOP, 1-BIT FLASH, SHAKE, RECOIL, SHATTER ================= */
    hitStop(ms) {
      if (reducedMotion()) return Promise.resolve();
      this._hitStopped = true;
      const prevScale = this.tweens.timeScale;
      this.tweens.timeScale = 0;
      return new Promise((resolve) => {
        setTimeout(() => {
          this._hitStopped = false;
          if (this.tweens) this.tweens.timeScale = prevScale || 1;
          resolve();
        }, ms || 65);
      });
    }

    flashWhite() { this.flashShot("LIVE"); }

    flashShot(kind) {
      if (reducedMotion()) return;
      const col = kind === "LIVE" ? CRIMSON : STARK;
      const g = this.add.graphics().setDepth(22);
      // Crisp 1-bit stepped border frame flash (zero fractional alpha wash!)
      g.lineStyle(kind === "LIVE" ? 8 : 4, col, 1).strokeRect(4, 4, W - 8, H - 8);
      strokeCornerBrackets(g, 14, 14, W - 14, H - 14, 24, col, 4);
      this.time.delayedCall(90, () => { if (g.scene) g.destroy(); });
    }

    shake(heavy) {
      if (reducedMotion()) return;
      this.cameras.main.shake(heavy ? 220 : 150, heavy ? 0.013 : 0.0085);
    }

    seatRecoil(id, shooterId, mag) {
      const s = this.seats.get(id); if (!s) return;
      const objs = [s.face, s.nameT, s.plateG, s.frameG];
      const push = mag || 9;
      let dx = 0, dy = push;
      if (shooterId != null && shooterId !== id) {
        const sh = this.seats.get(shooterId);
        if (sh) {
          const vx = s.homeX - sh.homeX, vy = s.homeY - sh.homeY;
          const len = Math.hypot(vx, vy) || 1;
          dx = Math.round((vx / len) * push);
          dy = Math.round((vy / len) * push);
        }
      }
      if (reducedMotion()) return;
      objs.forEach((o) => {
        if (!o || !o.scene) return;
        const ox = o.x, oy = o.y;
        this.tweens.killTweensOf(o);
        this.tweens.add({
          targets: o, x: ox + dx, y: oy + dy, duration: 48, ease: "Quad.easeOut",
          yoyo: true, hold: 15, onComplete: () => { if (o.scene) { o.x = ox; o.y = oy; } },
        });
      });
    }

    pipShatter(id, nDamage) {
      const s = this.seats.get(id); if (!s || reducedMotion()) return;
      const L = this._L || { S: this.S || 72, dGap: 9, dStep: 11 };
      const dSide = s.leftHalf ? -1 : 1;
      const ox = Math.round(s.x + dSide * (L.S / 2 + L.dGap));
      const oy = Math.round(s.y + L.S / 2 - 5 - Math.max(0, (s.shown - 1)) * L.dStep);
      const count = Math.min(16, 8 * (nDamage || 1));
      for (let i = 0; i < count; i++) {
        const col = i % 3 === 0 ? STARK : CRIMSON;
        const sh = this.add.rectangle(ox, oy, 3, 3, col, 1).setDepth(16);
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const dist = 18 + Math.random() * 26;
        this.tweens.add({
          targets: sh, x: Math.round(ox + Math.cos(ang) * dist), y: Math.round(oy + Math.sin(ang) * dist + 14),
          duration: 320 + Math.random() * 140, ease: "Quad.easeOut", onComplete: () => sh.destroy(),
        });
      }
    }

    floatText(id, str, red) { this.floatAt(this.seatXY(id), str, red); }
    floatAt(pt, str, red) {
      const t = this.add.text(pt.x, pt.y - 14, str, style(14, red ? CRIMSON_HEX : STARK_HEX))
        .setOrigin(0.5).setResolution(2).setDepth(17);
      this.tweens.add({ targets: t, y: pt.y - 52, duration: 760, ease: "Cubic.easeOut", onComplete: () => t.destroy() });
    }

    _fitStamp(s, str, red) {
      const L = this._L || { S: this.S || 72, sFs: 14 };
      s.stamp.setFontSize(Math.round(L.sFs * FS) + "px").setText(str)
        .setColor(red ? CRIMSON_HEX : STARK_HEX).setVisible(true).setAlpha(1).setScale(1);
      const maxW = L.S + 14;
      if (s.stamp.width > maxW) s.stamp.setScale(maxW / s.stamp.width);
    }

    async stampSeat(id, str, red) {
      const s = this.seats.get(id); if (!s) return;
      this._fitStamp(s, str, red);
      const sc = s.stamp.scaleX;
      s.stamp.setScale(sc * 1.5);
      await this._tw(s.stamp, { scaleX: sc, scaleY: sc }, 160, "Back.easeOut");
      await this.w(520);
      if (!s.dead) s.stamp.setVisible(false);
    }

    async toast(str, holdMs) {
      const box = this.add.graphics().setDepth(17);
      const t = this.add.text(W / 2, 132, str, monoStyle(11, STARK_HEX, { align: "center", wordWrap: { width: W - 56 }, strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(18).setLetterSpacing(1);
      const bw = Math.min(W - 36, Math.max(160, Math.ceil(t.width) + 28));
      const bh = Math.max(28, Math.ceil(t.height) + 14);
      const x0 = Math.round(W / 2 - bw / 2), y0 = Math.round(132 - bh / 2);
      box.fillStyle(ABYSS, 1).fillRect(x0, y0, bw, bh);
      box.lineStyle(2, STARK, 1).strokeRect(x0, y0, bw, bh);
      box.lineStyle(1, STARK, 1).strokeRect(x0 + 3, y0 + 3, bw - 6, bh - 6);
      await this.w(holdMs || 1300);
      box.destroy(); t.destroy();
    }

    _pt(p) { return typeof p === "object" ? p : this.seatXY(p); }
    async iconFly(frame, from, to, label) {
      const a = this._pt(from), b = this._pt(to);
      const c = this.add.container(a.x, a.y).setDepth(16);
      const ic = this.add.image(0, 0, "icons", frame).setScale(2);
      c.add(ic);
      if (label) {
        const lbl = this.add.text(0, 22, label, monoStyle(9.5, STARK_HEX, { strokeThickness: 0 }))
          .setOrigin(0.5).setResolution(2).setBackgroundColor(ABYSS_HEX).setPadding(4, 2, 4, 2);
        c.add(lbl);
      }
      await this._tw(c, { x: b.x, y: b.y }, 360, "Cubic.easeInOut");
      c.destroy();
    }
    async cardBack(from, to) {
      const a = this._pt(from), b = this._pt(to);
      const r = this.add.rectangle(a.x, a.y, 16, 22, ABYSS).setStrokeStyle(2, STARK, 1).setDepth(15);
      await this._tw(r, { x: b.x, y: b.y, angle: 180 }, 320, "Cubic.easeInOut");
      r.destroy();
    }
    async crumbleCard(id) {
      const pt = this.seatXY(id);
      const r = this.add.rectangle(pt.x, pt.y, 20, 26, ABYSS).setStrokeStyle(2, STARK, 1).setDepth(16);
      await this._tw(r, { scaleX: 0.2, scaleY: 0.2, angle: 45 }, 280, "Quad.easeIn");
      r.destroy();
    }
    async bulletEject() {
      // Strictly neutral 1-bit casing eject from Eye center (zero spent-round tracking!)
      if (global.AUDIO) global.AUDIO.cylinderLock();
      const orig = this.eyeXY();
      const b = this.add.rectangle(orig.x, orig.y, 8, 16, STARK)
        .setStrokeStyle(1, ABYSS, 1).setDepth(15);
      await this._tw(b, { x: orig.x + 72, y: orig.y - 42, angle: 220 }, 380, "Cubic.easeOut");
      b.destroy();
    }

    _arrowTo(id) {
      const s = this.seats.get(id); if (!s) return;
      const L = this._L || { aOff: 43 };
      const ay = s.y - L.aOff;
      if (!this._arrow) {
        const g = this.add.graphics().setDepth(9);
        g.fillStyle(STARK, 1).fillTriangle(0, 6, -6, -4, 6, -4);
        g.lineStyle(1, ABYSS, 1).strokeTriangle(0, 6, -6, -4, 6, -4);
        this._arrow = g;
      }
      this._arrow.setVisible(true).setPosition(s.x, ay);
    }

    async dialTo(id, locked) {
      this._activeSeatId = id;
      this.setEyePublicTarget(id);
      this.seats.forEach((s) => {
        const was = s.active;
        s.active = !s.dead && s.id === id;
        if (was !== s.active) this._drawReliquaryFrame(s);
      });
      this._arrowTo(id);
      if (locked && !reducedMotion()) {
        const s = this.seats.get(id);
        if (s) {
          const g = this.add.graphics().setDepth(9);
          const hs = (this.S || 72) / 2 + 6;
          strokeCornerBrackets(g, s.x - hs, s.y - hs, s.x + hs, s.y + hs, 10, STARK, 2);
          await this.w(110);
          if (g.scene) g.destroy();
        }
      }
    }

    setScan(s) {
      if (!s) { this.scanChip.setVisible(false); return; }
      const certain = s.live >= s.of && s.of > 0;
      this.scanBg.setStrokeStyle(2, certain ? CRIMSON : STARK, 1);
      this.scanT.setText("NEXT " + s.of + " · " + s.live + " LIVE").setColor(certain ? CRIMSON_HEX : STARK_HEX);
      this.scanChip.setVisible(true);
    }

    setPoisonChip(on) {
      if (this.poisonChip) this.poisonChip.setVisible(!!on);
      this._setEyeVenom(!!on);
    }

    setSeize(on, cb) {
      if (!this.seizeBtn && on) {
        const L = this._L || { cy: CY, rEye: 46 };
        // W3-02 P1-7: placed cleanly BELOW the All-Seeing Eye (zero occlusion!)
        const c = this.add.container(CX, L.cy + L.rEye + 28).setDepth(13);
        const bg = this.add.rectangle(0, 0, 88, 28, ABYSS, 1).setStrokeStyle(2, CRIMSON, 1);
        const t = this.add.text(0, 0, "SEIZE", monoStyle(10.5, CRIMSON_HEX, { strokeThickness: 0 }))
          .setOrigin(0.5).setResolution(2).setLetterSpacing(2);
        c.add([bg, t]).setSize(92, 32).setInteractive().on("pointerdown", () => this._onSeize && this._onSeize());
        this.seizeBtn = c;
      }
      this._onSeize = cb;
      if (this.seizeBtn) this.seizeBtn.setVisible(!!on);
    }

    equalizePlates() {
      this.seats.forEach((s) => {
        if (!s.dead) {
          s.side = "FFA";
          this.repaintPlate(s, s.nameT.text, "bare");
          this._drawReliquaryFrame(s);
        }
        s.tk = 1; s.fa = 1;
      });
    }

    /* ================= HOLD / PAUSE SCRIM ================= */
    setHold(h, roster, onReady) {
      if (!h) {
        if (this._hold) { this._hold.own.forEach((o) => o.destroy()); this._hold = null; }
        return;
      }
      if (!this._hold) {
        const scrim = this.add.rectangle(W / 2, H / 2, W, H, ABYSS, 1).setDepth(19).setInteractive();
        const l1 = this.add.text(W / 2, 330, "", style(15, STARK_HEX, { align: "center", wordWrap: { width: W - 60 } }))
          .setOrigin(0.5).setResolution(2).setDepth(19).setLetterSpacing(1.5);
        const l2 = this.add.text(W / 2, 402, "", monoStyle(24, STARK_HEX)).setOrigin(0.5).setResolution(2).setDepth(19);
        const l3 = this.add.text(W / 2, 452, "", monoStyle(10.5, STARK_HEX)).setOrigin(0.5).setResolution(2).setDepth(19).setLetterSpacing(2);
        this._hold = { own: [scrim, l1, l2, l3], l1, l2, l3, key: "" };
      }
      if (h.cold && !this._hold.rb && onReady) {
        const rb = this.add.text(W / 2, 520, "✓ READY", style(14, STARK_HEX)).setOrigin(0.5)
          .setResolution(2).setDepth(19).setLetterSpacing(3).setInteractive().on("pointerdown", () => onReady());
        this._hold.rb = rb;
        this._hold.own.push(rb);
      }
      const names = (h.missing || []).map((id) => THEME.seatName(id, roster));
      const ready = h.ready || {};
      const tally = Object.values(ready).filter(Boolean).length + "/" + Object.keys(ready).length;
      const key = names.join("·") + (h.expired ? "!" : "") + (h.cold ? tally : "");
      if (key !== this._hold.key) {
        this._hold.key = key;
        if (h.cold) {
          this.decode(this._hold.l1, (THEME.COPY && THEME.COPY.coldPaused) || "THIS TABLE WAS PAUSED", 200);
          this._hold.l3.setText("ALL PRESENT — VOTE READY · " + tally);
        } else {
          const who = names.join(" · ");
          this.decode(this._hold.l1, who + " LEFT THE TABLE", 200);
          this._hold.l3.setText(h.expired
            ? ((THEME.COPY && THEME.COPY.hostDecides) || "THE HOST DECIDES")
            : ((THEME.COPY && THEME.COPY.pausedWaiting) || "PAUSED — WAITING"));
        }
      }
    }
    holdTick(secs) { if (this._hold) this._hold.l2.setText(secs == null ? "" : fmt(secs)); }
    async resumeBeat() {
      for (const d of ["3", "2", "1"]) {
        const t = this.add.text(W / 2, 390, "", style(28, STARK_HEX)).setOrigin(0.5).setResolution(2).setDepth(19);
        await this.decode(t, d, 160);
        await this.w(340);
        t.destroy();
      }
    }

    /* ================= ONE-SHOT 1-BIT CHAMBER LOAD BANNER (ZERO PERSISTENCE) ================= */
    async chamberLoadBanner(total, live, opts) {
      opts = opts || {};
      const blank = Math.max(0, (total | 0) - (live | 0));
      const sp = opts.fast ? 0.72 : 1;
      this.dim(true);
      if (opts.honor) {
        await this.toast((THEME.COPY && THEME.COPY.forTheFallen) || "FOR THE FALLEN", Math.round(700 * sp));
        await this.w(Math.round(180 * sp));
      }
      if (global.AUDIO) global.AUDIO.cylinderLock();

      const layer = this.add.container(0, 0).setDepth(19);
      const px = W / 2, py = 360, pw = 312, ph = 152;
      const x0 = Math.round(px - pw / 2), y0 = Math.round(py - ph / 2);

      const g = this.add.graphics();
      g.fillStyle(ABYSS, 1).fillRect(x0, y0, pw, ph);
      g.lineStyle(2, STARK, 1).strokeRect(x0, y0, pw, ph);
      g.lineStyle(1, STARK, 1).strokeRect(x0 + 5, y0 + 5, pw - 10, ph - 10);
      strokeCornerBrackets(g, x0 - 4, y0 - 4, x0 + pw + 4, y0 + ph + 4, 10, STARK, 2);
      // Horizontal hairline divider + 4px pixel diamond
      g.lineStyle(1, STARK, 1).lineBetween(x0 + 22, py + 4, x0 + pw - 22, py + 4);
      g.fillStyle(STARK, 1).fillRect(px - 2, py + 2, 4, 4);

      const eye = this.add.text(px, y0 + 22, opts.fast ? "CHAMBER RELOADED" : "CHAMBER LOADED",
        monoStyle(10, STARK_HEX, { strokeThickness: 0 })).setOrigin(0.5).setResolution(2).setLetterSpacing(3);
      const totT = this.add.text(px, y0 + 56, total + " ROUNDS",
        style(22, STARK_HEX, { strokeThickness: 0 })).setOrigin(0.5).setResolution(2).setLetterSpacing(4);
      const liveT = this.add.text(px - 62, py + 28, live + " LIVE",
        monoStyle(14, CRIMSON_HEX, { strokeThickness: 0 })).setOrigin(0.5).setResolution(2).setLetterSpacing(1.5);
      const sepT = this.add.text(px, py + 28, "·",
        monoStyle(14, STARK_HEX, { strokeThickness: 0 })).setOrigin(0.5).setResolution(2);
      const blankT = this.add.text(px + 62, py + 28, blank + " BLANK",
        monoStyle(14, STARK_HEX, { strokeThickness: 0 })).setOrigin(0.5).setResolution(2).setLetterSpacing(1.5);
      const capT = this.add.text(px, y0 + ph - 18, "REMEMBER THEM — SHOWN ONCE",
        monoStyle(9, STARK_HEX, { strokeThickness: 0 })).setOrigin(0.5).setResolution(2).setLetterSpacing(1.5);

      layer.add([g, eye, totT, liveT, sepT, blankT, capT]);
      await this.decode(totT, total + " ROUNDS", 180);
      await this.w(Math.round((opts.fast ? 1350 : 1800) * sp));
      layer.destroy();
      this.dim(false);
      this.eyeBlink();
    }

    /* ================= 1-BIT ART DECO THREAD SHEETS ================= */
    openThread(opts) {
      this.closeThread();
      opts = opts || {};
      if (global.AUDIO) global.AUDIO.drawer(true);
      const own = [];
      const mk = (o) => { own.push(o); return o; };
      const scrim = mk(this.add.rectangle(W / 2, H / 2, W, H, ABYSS, 1).setDepth(21).setInteractive());

      const topG = mk(this.add.graphics().setDepth(21));
      topG.fillStyle(ABYSS, 1).fillRect(0, 0, W, 118);
      topG.lineStyle(2, STARK, 1).lineBetween(18, 118, W - 18, 118);
      const botG = mk(this.add.graphics().setDepth(21));
      botG.fillStyle(ABYSS, 1).fillRect(0, 738, W, H - 738);
      botG.lineStyle(2, STARK, 1).lineBetween(18, 738, W - 18, 738);

      const title = mk(this.add.text(W / 2, 74, opts.title || "", style(16, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(22).setLetterSpacing(3));
      this.decode(title, opts.title || "", 160);

      const backB = mk(this.add.text(W / 2 - 84, 782, "◂ BACK", monoStyle(11, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(22).setVisible(false).setName("tback"));
      backB.setInteractive().on("pointerdown", () => {
        if (!th._act && th.steps && th.onBack) {
          if (global.AUDIO) global.AUDIO.click();
          th.onBack();
        }
      });

      const abort = mk(this.add.text(W / 2 + 84, 782, opts.abortLabel || ((THEME.COPY && THEME.COPY.cancel) || "✕ CANCEL"),
        monoStyle(11, STARK_HEX, { strokeThickness: 0 })).setOrigin(0.5).setResolution(2).setDepth(22).setName("tabort"));
      if (opts.mandatory) { abort.setVisible(false); }
      else {
        abort.setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click();
          this.closeThread();
          if (opts.onAbort) opts.onAbort();
        });
      }

      const arrowWas = this._arrow && this._arrow.visible;
      if (arrowWas) this._arrow.setVisible(false);

      const clockC = mk(this.add.container(W - 34, 74).setDepth(22).setVisible(false));
      const clockG = this.add.graphics();
      const clockT = this.add.text(0, 0, "", monoStyle(9, STARK_HEX, { strokeThickness: 0 })).setOrigin(0.5).setResolution(2);
      clockC.add([clockG, clockT]);

      const th = {
        steps: 0, cursorY: 132, active: null, own, scrim, abort, arrowWas, _sections: [],
        _clock: { cont: clockC, g: clockG, t: clockT },
        _title: opts.title || "",
      };

      th.list = (key, header, items) => {
        const st = { key, header, items, rows: [], hits: [] };
        backB.setVisible(th.steps > 0);
        const compact = items.length >= 9;
        const cardH = compact ? 36 : (items.some((it) => it.sub) ? 56 : 46);
        const pitch = items.map((it) => {
          if (it.dot) return 14;
          if (it.split) return items.length >= 10 ? 34 : 40;
          if (it.info) return (it.label || "").length > 34 ? 44 : 34;
          if (it.sub) return compact ? 48 : 60;
          return cardH;
        });
        const headerH = header ? 30 : 8;
        const totalH = headerH + pitch.reduce((a, b) => a + b, 0);
        const minY = 128 + th.steps * 20;
        const maxBottom = 724;
        const startY = Math.max(minY, Math.min(maxBottom - totalH, Math.round(420 - totalH / 2)));
        st.baseY = th.cursorY; st.hy = startY;

        if (header) {
          st.headT = mk(this.add.text(W / 2, startY + 8, header, monoStyle(10.5, STARK_HEX, { strokeThickness: 0 }))
            .setOrigin(0.5).setResolution(2).setDepth(22).setLetterSpacing(2));
        }

        let acc = headerH;
        const cardW = W - 36;
        items.forEach((it, i) => {
          const rh = pitch[i];
          const cy = startY + acc + rh / 2;
          acc += rh;

          if (it.dot) {
            const dg = mk(this.add.graphics().setDepth(22));
            dg.lineStyle(1, STARK, 1).lineBetween(48, cy, W - 48, cy);
            const hit0 = mk(this.add.rectangle(W / 2, cy, 10, 10, STARK, 0.001).setDepth(22));
            st.rows.push({ t: dg, it }); st.hits.push(hit0);
            return;
          }

          if (it.split) {
            const bg = mk(this.add.graphics().setDepth(22));
            bg.fillStyle(ABYSS, 1).fillRect(18, Math.round(cy - rh / 2 + 2), cardW, rh - 4);
            bg.lineStyle(1, STARK, 1).strokeRect(18, Math.round(cy - rh / 2 + 2), cardW, rh - 4);
            const shortKey = String(it.split[0] || "").length <= 5;
            const l = mk(this.add.text(28, cy, it.split[0], monoStyle(10.5, STARK_HEX, { strokeThickness: 0 }))
              .setOrigin(0, 0.5).setResolution(2).setDepth(22));
            const rr = shortKey
              ? mk(this.add.text(92, cy, it.split[1], monoStyle(10, STARK_HEX, { wordWrap: { width: W - 116 }, strokeThickness: 0 }))
                  .setOrigin(0, 0.5).setResolution(2).setDepth(22))
              : mk(this.add.text(W - 28, cy, it.split[1], monoStyle(10, STARK_HEX, { strokeThickness: 0 }))
                  .setOrigin(1, 0.5).setResolution(2).setDepth(22));
            const hit0 = mk(this.add.rectangle(W / 2, cy, cardW, rh - 4, STARK, 0.001).setDepth(22).setName("trow"));
            st.rows.push({ t: l, it, extra: [bg, rr] }); st.hits.push(hit0);
            return;
          }

          if (it.info) {
            const t = mk(this.add.text(W / 2, cy, it.label || "", monoStyle(10.5, STARK_HEX, {
              align: "center", wordWrap: { width: W - 48 }, strokeThickness: 0,
            })).setOrigin(0.5).setResolution(2).setDepth(22));
            const hit0 = mk(this.add.rectangle(W / 2, cy, cardW, rh - 4, STARK, 0.001).setDepth(22));
            st.rows.push({ t, it }); st.hits.push(hit0);
            return;
          }

          // Crisp 1-bit Art Deco Row Card
          const extras = [];
          const bg = mk(this.add.graphics().setDepth(22));
          const cardTop = Math.round(cy - (rh - 6) / 2), ch = rh - 6;
          bg.fillStyle(ABYSS, 1).fillRect(18, cardTop, cardW, ch);
          if (it.dim) {
            strokeDashedRect(bg, 18, cardTop, cardW, ch, STARK, 4, 4);
          } else if (it.bright) {
            bg.lineStyle(2, STARK, 1).strokeRect(18, cardTop, cardW, ch);
            strokeCornerBrackets(bg, 21, cardTop + 3, 18 + cardW - 3, cardTop + ch - 3, 5, STARK, 1);
          } else {
            bg.lineStyle(1, STARK, 1).strokeRect(18, cardTop, cardW, ch);
          }
          extras.push(bg);

          const iconIdx = it.icon != null ? it.icon
            : (it.en && THEME.itemIcon ? THEME.itemIcon(it.en)
              : (it.sp && THEME.itemIcon ? THEME.itemIcon(it.sp) : null));
          const hasIcon = iconIdx != null;
          if (hasIcon) {
            const ic = mk(this.add.image(40, cy, "icons", iconIdx).setScale(2).setDepth(23));
            extras.push(ic);
          }

          const textX = hasIcon ? 62 : W / 2;
          const originX = hasIcon ? 0 : 0.5;
          const lblY = it.sub ? (cy - 9) : cy;
          const t = mk(this.add.text(textX, lblY, it.label || "", style(12.5, STARK_HEX, { strokeThickness: 0 }))
            .setOrigin(originX, 0.5).setResolution(2).setDepth(23).setLetterSpacing(1.4));

          if (it.sub) {
            const subT = mk(this.add.text(textX, cy + 12, it.sub, monoStyle(8.8, STARK_HEX, {
              align: hasIcon ? "left" : "center",
              wordWrap: { width: hasIcon ? (cardW - 88) : (cardW - 28) },
              strokeThickness: 0,
            })).setOrigin(originX, 0.5).setResolution(2).setDepth(23));
            extras.push(subT);
          }

          const ptsVal = it.en && THEME.ITEMS[it.en] ? (THEME.ITEMS[it.en].pts + " PTS") : null;
          if (it.badge || ptsVal) {
            const badgeStr = it.badge ? (ptsVal && !String(it.label).includes("PTS") ? (ptsVal + " · " + it.badge) : it.badge) : ptsVal;
            const bt = mk(this.add.text(W - 28, lblY, badgeStr, monoStyle(9.5, STARK_HEX, { strokeThickness: 0 }))
              .setOrigin(1, 0.5).setResolution(2).setDepth(23));
            extras.push(bt);
          }

          const hit = mk(this.add.rectangle(W / 2, cy, cardW, ch, STARK, 0.001).setDepth(24).setName("trow"));
          st.rows.push({ t, it, extra: extras, cx: W / 2, cy, w: cardW, h: ch });
          st.hits.push(hit);
        });

        th.active = st;
        st.rows.forEach((r, i) => {
          if (r.it.dim || r.it.info || r.it.split || r.it.still || r.it.dot || !st.hits[i].scene) return;
          st.hits[i].setInteractive().on("pointerdown", () => {
            if (th._act || !th.onRow) return;
            if (global.AUDIO) global.AUDIO.click();
            th._act = true;
            Promise.resolve(th.onRow(i)).catch(() => {}).then(() => { th._act = false; });
          });
        });
        return Promise.resolve();
      };

      th.lock = async (i) => {
        const st = th.active; if (!st) return;
        const pick = st.rows[i];
        st.hits.forEach((h) => h.disableInteractive());
        const fadeOut = [];
        st.rows.forEach((r, k) => {
          if (r.extra) r.extra.forEach((o) => fadeOut.push(o));
          if (k !== i && r.t) fadeOut.push(r.t);
        });
        if (st.headT) fadeOut.push(st.headT);
        fadeOut.forEach((o) => { if (o && o.scene) o.destroy(); });
        st.hits.forEach((h) => { if (h && h.scene) h.destroy(); });
        if (pick && pick.t && pick.t.scene) {
          const cy = 126 + th.steps * 18;
          pick.t.setOrigin(0.5, 0.5).setPosition(W / 2, cy).setScale(0.76).setColor(STARK_HEX)
            .setText("▸ " + (pick.it.label || ""));
        }
        th.steps++; th.active = null;
        th._sections.push(st);
        backB.setVisible(true);
      };

      th._kill = (st) => {
        if (!st) return;
        st.rows.forEach((r) => {
          if (r.t && r.t.scene) r.t.destroy();
          if (r.extra) r.extra.forEach((o) => { if (o && o.scene) o.destroy(); });
        });
        st.hits.forEach((h) => { if (h && h.scene) h.destroy(); });
        if (st.headT && st.headT.scene) st.headT.destroy();
      };
      th.back = () => {
        th._kill(th.active); th.active = null;
        const prev = th._sections.pop();
        if (!prev) return null;
        th._kill(prev);
        th.steps--;
        backB.setVisible(th.steps > 0);
        return prev;
      };
      th.home = () => {
        th._kill(th.active); th.active = null;
        while (th._sections.length) { th._kill(th._sections.pop()); th.steps--; }
        backB.setVisible(false);
      };
      th.swap = (key, header, items) => {
        th._kill(th.active); th.active = null;
        return th.list(key, header, items, true);
      };

      th.pickSeat = (kind, ids, note) => new Promise((resolve) => {
        th._picking = true;
        th._pickKind = kind;
        th._pickIds = ids || [];
        // W3-02 P0-4: Local-only aim gaze strictly whitelisted to public shoot/flip/non-Rite item!
        const isInquest = typeof note === "string" && note.toUpperCase().startsWith("INQUEST");
        const allowAimGaze = (kind === "shoot" || kind === "flip" || (kind === "item" && !isInquest));
        own.forEach((o) => { if (o !== botG && o.setVisible) o.setVisible(false); });
        const ribG = mk(this.add.graphics().setDepth(22));
        const ribCol = (kind === "shoot" || kind === "seize") ? CRIMSON : STARK;
        ribG.fillStyle(ABYSS, 1).fillRect(24, 118, W - 48, 30);
        ribG.lineStyle(2, ribCol, 1).strokeRect(24, 118, W - 48, 30);
        const ribbon = mk(this.add.text(W / 2, 133, note, monoStyle(10.5, STARK_HEX, { strokeThickness: 0 }))
          .setOrigin(0.5).setResolution(2).setDepth(23).setLetterSpacing(1));
        const cancel = mk(this.add.text(W / 2, 782, "✕ CANCEL", monoStyle(11.5, STARK_HEX, { strokeThickness: 0 }))
          .setOrigin(0.5).setResolution(2).setDepth(23).setName("tcxl").setInteractive());

        const done = (id) => {
          this.clearLocalAimGaze();
          if (kind === "trade" || kind === "seize") this.seatGlow([], false); else this.clearTargets();
          ribG.destroy(); ribbon.destroy(); cancel.destroy();
          th._picking = false; th._pickKind = null; th._pickIds = null;
          if (this._thread === th) {
            own.forEach((o) => o.setVisible && o.setVisible(true));
            if (opts.mandatory) abort.setVisible(false);
            if (this._bandO) this.setBand(this._bandO);
          }
          th._pickDone = null;
          resolve(id);
        };
        th._pickDone = done;
        cancel.on("pointerdown", () => { if (global.AUDIO) global.AUDIO.click(); done(null); });
        if (kind === "shoot" || kind === "flip") this.setTargets(ids, done, allowAimGaze, kind === "shoot" ? CRIMSON : STARK);
        else if (kind === "trade") this.seatGlow(ids, true, done, STARK);
        else if (kind === "seize") this.seatGlow(ids, true, done, CRIMSON);
        else this.setItemTargets(ids, done, allowAimGaze);
      });

      th.close = () => this.closeThread();
      this._thread = th;
      if (this._bandO) this.setBand(this._bandO);
      return th;
    }

    closeThread() {
      this.clearLocalAimGaze();
      if (!this._thread) return;
      const t = this._thread;
      this._thread = null;
      if (t._pickDone) t._pickDone(null);
      t.own.forEach((o) => { if (o && o.destroy) o.destroy(); });
      if (t.arrowWas && this._arrow) this._arrow.setVisible(true);
    }

    setAction(label, on, danger) {
      const clean = (label || "").replace(/\n/g, " ").trim();
      const text = danger ? "SEIZE SHOT" : (on ? (clean || "YOUR MOVE") : "WAITING");
      const sub = danger ? "RE-AIM NOW" : (on ? "TAP TO ACT" : "WAIT YOUR TURN");
      this._actionState = { label: text, on: !!on, danger: !!danger };
      this.actionT.setText(text).setColor(danger ? CRIMSON_HEX : (on ? ABYSS_HEX : STARK_HEX));
      this.actionSubT.setText(sub).setColor(danger ? CRIMSON_HEX : (on ? ABYSS_HEX : STARK_HEX));
      this._paintActionHub(this._stepTick);
    }

    /* ================= TARGETING BRACKETS & MARCHING ANTS ================= */
    setTargets(ids, onTap, allowAimGaze, color) {
      this.clearTargets();
      const B = (this.S || 72) / 2 + 4;
      const col = color != null ? color : CRIMSON;
      ids.forEach((id) => {
        const s = this.seats.get(id); if (!s) return;
        const g = this.add.graphics().setDepth(12);
        strokeCornerBrackets(g, s.x - B, s.y - B, s.x + B, s.y + B, 12, col, 3);
        const hit = this.add.rectangle(s.x, s.y, B * 2 + 4, B * 2 + 4, STARK, 0.001).setDepth(13).setName("tgt")
          .setInteractive();
        if (allowAimGaze) {
          hit.on("pointerover", () => this.setLocalAimGaze(id));
          hit.on("pointerout", () => this.clearLocalAimGaze());
        }
        hit.on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click();
          if (allowAimGaze) this.setLocalAimGaze(id);
          if (onTap) onTap(id);
        });
        this._brackets.push(g, hit);
      });
    }
    clearTargets() {
      this.clearLocalAimGaze();
      this._brackets.forEach((o) => o.destroy());
      this._brackets = [];
    }
    setItemTargets(ids, onTap, allowAimGaze) {
      this.clearTargets();
      const B = (this.S || 72) / 2 + 4;
      ids.forEach((id) => {
        const s = this.seats.get(id); if (!s) return;
        const g = this.add.graphics().setDepth(12);
        strokeCornerBrackets(g, s.x - B, s.y - B, s.x + B, s.y + B, 12, STARK, 3);
        const hit = this.add.rectangle(s.x, s.y, B * 2 + 4, B * 2 + 4, STARK, 0.001).setDepth(13).setName("tgt")
          .setInteractive();
        if (allowAimGaze) {
          hit.on("pointerover", () => this.setLocalAimGaze(id));
          hit.on("pointerout", () => this.clearLocalAimGaze());
        }
        hit.on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click();
          if (allowAimGaze) this.setLocalAimGaze(id);
          if (onTap) onTap(id);
        });
        this._brackets.push(g, hit);
      });
    }
    seatGlow(ids, on, onTap, color) {
      this._glows.forEach((o) => { o.ev.remove(); o.g.destroy(); if (o.hit) o.hit.destroy(); });
      this._glows = [];
      if (!on) return;
      const tint = color == null ? STARK : color;
      ids.forEach((id) => {
        const s = this.seats.get(id); if (!s) return;
        const g = this.add.graphics().setDepth(11);
        const HALF = (this.S || 72) / 2 + 4, DASH = 8, GAP = 6, PERIM = 8 * HALF;
        let phase = 0;
        const pt = (d) => {
          d = ((d % PERIM) + PERIM) % PERIM;
          if (d < 2 * HALF) return [s.x - HALF + d, s.y - HALF];
          if (d < 4 * HALF) return [s.x + HALF, s.y - HALF + (d - 2 * HALF)];
          if (d < 6 * HALF) return [s.x + HALF - (d - 4 * HALF), s.y + HALF];
          return [s.x - HALF, s.y + HALF - (d - 6 * HALF)];
        };
        const draw = () => {
          g.clear().lineStyle(2, tint, 1);
          for (let d = phase; d < phase + PERIM; d += DASH + GAP) {
            g.beginPath();
            const [x0, y0] = pt(d); g.moveTo(x0, y0);
            for (let k = 2; k <= DASH; k += 2) { const [x, y] = pt(d + k); g.lineTo(x, y); }
            g.strokePath();
          }
          phase = (phase + 2) % (DASH + GAP);
        };
        draw();
        const ev = this.time.addEvent({ delay: 80, loop: true, callback: draw });
        let hit = null;
        if (onTap) hit = this.add.rectangle(s.x, s.y, HALF * 2 + 4, HALF * 2 + 4, STARK, 0.001).setDepth(12)
          .setName("tgt").setInteractive().on("pointerdown", () => { if (global.AUDIO) global.AUDIO.click(); onTap(id); });
        this._glows.push({ g, ev, hit });
      });
    }

    async skipBeat(id) {
      await this.dialTo(id, false);
      await this.stampSeat(id, "SKIPPED", false);
    }

    /* ================= 1-BIT ART DECO VICTORY CINEMA ================= */
    async winnerScene(id, roster, view) {
      this.closeThread();
      if (global.AUDIO) global.AUDIO.riteGong();
      this.clearEyeFx();
      const layer = this.add.container(0, 0).setDepth(24);
      const bg = this.add.rectangle(W / 2, H / 2, W, H, ABYSS, 1);
      const beam = this.add.graphics();
      beam.lineStyle(2, STARK, 1).strokeRect(W / 2 - 96, 214, 192, 192);
      beam.lineStyle(1, STARK, 1).strokeRect(W / 2 - 102, 208, 204, 204);
      strokeCornerBrackets(beam, W / 2 - 108, 202, W / 2 + 108, 412, 16, STARK, 2);

      const eyebrow = this.add.text(W / 2, 128, "THE WAGER IS SETTLED", monoStyle(10.5, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setLetterSpacing(3);
      // Sacred untinted JJ99 winner portrait (exact 5x = 180x180)
      const face = this.add.image(W / 2, 310, this._faceKey || "faces", this._pmap(id)).setScale(5);
      const title = this.add.text(W / 2, 466, (THEME.COPY && THEME.COPY.title) || "ONE LAST MERCY",
        style(22, STARK_HEX, { strokeThickness: 0 })).setOrigin(0.5).setResolution(2).setLetterSpacing(4);
      const escG = this.add.graphics();
      escG.fillStyle(STARK, 1).fillRect(W / 2 - 104, 498, 208, 36);
      escG.lineStyle(1, ABYSS, 1).strokeRect(W / 2 - 101, 501, 202, 30);
      const winnerName = this.add.text(W / 2, 516, THEME.seatName(id, roster),
        style(16, ABYSS_HEX, { strokeThickness: 0 })).setOrigin(0.5).setResolution(2).setLetterSpacing(3);

      const won = view && view.you === id;
      const subStr = won ? "YOU RETURN TO THE LIVING" : "LAST SOUL STANDING · TAP TO CONTINUE";
      const sub = this.add.text(W / 2, 558, subStr, monoStyle(10.5, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setLetterSpacing(1.5);
      const cred = this.add.text(W / 2, 816, THEME.CREDITS, monoStyle(10, STARK_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setLetterSpacing(1.2);

      layer.add([bg, beam, eyebrow, face, title, escG, winnerName, sub, cred]);
    }

    /* ================= TUTORIAL COORDINATE PROJECTION HELPERS ================= */
    toClientRect(lx, ly, lw, lh) {
      const canvas = this.game && this.game.canvas;
      if (!canvas) return null;
      const r = canvas.getBoundingClientRect();
      const sx = r.width / W;
      const sy = r.height / H;
      return {
        x: r.left + (lx - lw / 2) * sx,
        y: r.top + (ly - lh / 2) * sy,
        w: lw * sx,
        h: lh * sy,
      };
    }

    getTutorialTargetBounds(kind, meta) {
      meta = meta || {};
      if (kind === "seat_self" || kind === "seat_ally" || kind === "seat_enemy") {
        const sid = kind === "seat_self" ? meta.self_id : (kind === "seat_ally" ? meta.ally_id : meta.enemy_id);
        const s = this.seats.get(sid);
        if (!s) return null;
        const S = this.S || 72;
        return this.toClientRect(s.homeX, s.homeY + 8, S + 34, S + 44);
      }
      if (kind === "eye_center") {
        const e = this._eye || { x: CX, y: CY, r: 46 };
        return this.toClientRect(e.x, e.y, e.r * 2 + 12, e.r * 2 + 12);
      }
      if (kind === "dock_move") {
        const b = this._dockBounds.move;
        return this.toClientRect(b.x, b.y, b.w + 8, b.h + 8);
      }
      if (kind === "dock_relics") {
        const b = this._dockBounds.relics;
        return this.toClientRect(b.x, b.y, b.w + 8, b.h + 8);
      }
      if (kind === "dock_ledger") {
        const b = this._dockBounds.ledger;
        return this.toClientRect(b.x, b.y, b.w + 8, b.h + 8);
      }
      if (kind === "tax_tier_any" && this._thread && this._thread.active) {
        const rows = this._thread.active.rows.filter((r) => r.it && r.it.tier != null && !r.it.dim);
        if (rows.length) {
          const top = Math.min(...rows.map((r) => r.cy - r.h / 2));
          const bot = Math.max(...rows.map((r) => r.cy + r.h / 2));
          return this.toClientRect(W / 2, (top + bot) / 2, W - 32, bot - top + 8);
        }
      }
      if (kind && kind.startsWith("thread_row:") && this._thread && this._thread.active) {
        const key = kind.slice("thread_row:".length);
        const match = this._thread.active.rows.find((r) => {
          const it = r.it || {};
          if (it.dim || it.info || it.dot) return false;
          if (key === "CONFIRM") return it.label && (it.label.includes("CONFIRM") || it.pay || it.go);
          if (key === "RITE_ANY") return it.sp === "DRAGNET" || it.sp === "WARRANT";
          if (key === "PAY_RELIC") return it.en && !it.dim && (!it.badge || !String(it.badge).startsWith("PAY"));
          return it.en === key || it.sp === key || it.label === key || (it.spmenu && key === "RITES")
            || (it.shoot && key === "SHOOT") || (it.flip && key === "CONVERT") || (it.trade && key === "OFFER");
        });
        if (match) return this.toClientRect(match.cx || W / 2, match.cy, (match.w || W - 36) + 6, (match.h || 50) + 6);
      }
      if (kind === "thread_confirm" && this._thread && this._thread.active) {
        const match = this._thread.active.rows.find((r) => {
          const it = r.it || {};
          return !it.dim && (it.pay || it.go || (it.label && String(it.label).includes("CONFIRM")));
        });
        if (match) return this.toClientRect(match.cx || W / 2, match.cy, (match.w || W - 36) + 6, (match.h || 50) + 6);
      }
      return null;
    }

    setStrip(defs) {
      this.strip.removeAll(true);
      if (!defs || !defs.length) return;
    }
  }

  function fmt(secs) {
    if (secs == null) return "";
    const s = Math.max(0, Math.ceil(secs));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  SCENE.TableScene = TableScene; SCENE.W = W; SCENE.H = H; SCENE.RED = RED; SCENE.WHITE = WHITE;
  SCENE.CX = CX; SCENE.CY = CY; SCENE.READ = READ;
  global.SCENE = SCENE;
})(typeof window !== "undefined" ? window : globalThis);
