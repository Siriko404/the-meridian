/* TableScene — Ground-Up AAA Dark Sacred-Macabre / Occult-Noir Board, HUD,
 * Central Engraved Revolver-Chamber Altar, Reliquary Medallions, Labeled Dock,
 * Sculpted Thread Cards, Combat VFX & Victory Cinema (390x844 mobile-first). */
(function (global) {
  "use strict";
  const W = 390, H = 844;
  const P = (global.THEME && global.THEME.PALETTE) || {
    VOID: 0x070607, STAGE: 0x0a090b, PLATE: 0x0e0c0f, ELEVATED: 0x141114,
    BONE: 0xede6d6, BONE_HEX: "#ede6d6", BONE_HI: 0xf6f1e4,
    PARCHMENT: 0xbfb49e, PARCHMENT_H: "#bfb49e", ASH: 0x857c6f, ASH_HEX: "#857c6f",
    CHARCOAL: 0x544e47, CHARCOAL_H: "#544e47", HAIRLINE: 0x262226,
    PEWTER: 0x3d383c, PEWTER_HI: 0x5e575a, BRASS_DEEP: 0x5c4a2a,
    BRASS: 0x9a7e48, BRASS_HEX: "#9a7e48", BRASS_HI: 0xc8ab6c, BRASS_HI_H: "#c8ab6c",
    CRIMSON: 0xc8102e, CRIMSON_HEX: "#c8102e",
  };
  const RED = P.CRIMSON, WHITE = P.BONE;
  const READ = 1.45;
  const SERIF = "'Palatino Linotype','Book Antiqua',Palatino,Georgia,'Times New Roman',serif";
  const MONO = "'SFMono-Regular',ui-monospace,Consolas,Menlo,monospace";
  const CX = 195, CY = 416;
  const SCENE = { ready: null };
  const FS = 1.32;

  const style = (size, color, extra) => {
    const c = color || P.BONE_HEX;
    const isDark = c === "#000000" || c === "#09080a" || c === "#0b090a";
    return Object.assign({
      fontFamily: SERIF,
      fontSize: Math.round(size * FS) + "px",
      color: c,
      fontStyle: "bold",
      stroke: isDark ? "#ede6d6" : "#070607",
      strokeThickness: isDark ? 0 : 4,
    }, extra || {});
  };
  const monoStyle = (size, color, extra) => Object.assign({
    fontFamily: MONO,
    fontSize: Math.round(size) + "px",
    color: color || P.BONE_HEX,
    fontStyle: "bold",
    stroke: "#070607",
    strokeThickness: 3,
  }, extra || {});

  const reducedMotion = () => {
    try { return !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches); }
    catch (_) { return false; }
  };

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
      this._chamberTotal = 6;
      this._chamberSpent = 0;
      this._chamberLive = 0;
      this._relicCount = 0;
      this._activeSeatId = null;
      this.onKit = null; this.onLedger = null; this.onPhone = null;
      this.onAction = null; this.onLeaveMatch = null; this.onRules = null;

      this._buildCleanFaces();
      this._buildBackdrop();
      this._buildAmbientParticles();
      this._buildTopHud();
      this._buildBottomDock();

      this.center = null;
      SCENE.instance = this;
      if (SCENE.ready) SCENE.ready(this);
    }

    /* ================= PROCEDURAL STONE-GRAIN & CANDLELIT BACKDROP ================= */
    _buildBackdrop() {
      if (!this.textures.exists("altar_backdrop")) {
        const tex = this.textures.createCanvas("altar_backdrop", W, H);
        const ctx = tex.getContext();
        ctx.fillStyle = "#0a090b";
        ctx.fillRect(0, 0, W, H);

        // Candlelit warm radial pool centered on table ring
        const grad = ctx.createRadialGradient(CX, CY, 16, CX, CY, 360);
        grad.addColorStop(0.0, "rgba(154,126,72,0.13)");
        grad.addColorStop(0.38, "rgba(237,230,214,0.035)");
        grad.addColorStop(0.75, "rgba(10,9,11,0.52)");
        grad.addColorStop(1.0, "rgba(4,3,4,0.94)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Deterministic LCG fine stone grain
        const img = ctx.getImageData(0, 0, W, H);
        const d = img.data;
        let seed = 0x51a7c3;
        for (let i = 0; i < d.length; i += 4) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const n = ((seed >>> 24) / 255 - 0.5) * 12;
          d[i]     = Math.max(0, Math.min(255, d[i] + n));
          d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.94));
          d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.86));
        }
        ctx.putImageData(img, 0, 0);

        // Subtle sanctuary table ellipse & engraved framing rules
        ctx.save();
        ctx.translate(CX, CY);
        ctx.strokeStyle = "rgba(154,126,72,0.13)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(0, 0, 128, 146, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(237,230,214,0.055)";
        ctx.setLineDash([2, 6]);
        ctx.beginPath(); ctx.ellipse(0, 0, 114, 132, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        tex.refresh();
      }
      this.add.image(W / 2, H / 2, "altar_backdrop").setDepth(-10);
    }

    _buildAmbientParticles() {
      this._ash = [];
      let s = 0x13579bdf;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s >>> 8) / 16777216; };
      for (let i = 0; i < 24; i++) {
        const isEmber = i >= 20;
        const sz = (i % 3 === 0) ? 2 : 1;
        const col = isEmber ? P.CRIMSON : (i % 2 ? P.BONE : P.PARCHMENT);
        const r = this.add.rectangle(10 + rnd() * (W - 20), 68 + rnd() * (H - 170), sz, sz, col, isEmber ? 0 : 0.12)
          .setDepth(1);
        this._ash.push({
          obj: r,
          ember: isEmber,
          speedY: 7 + rnd() * 11,
          sway: 5 + rnd() * 8,
          phase: rnd() * Math.PI * 2,
          baseA: isEmber ? 0.24 : (0.06 + rnd() * 0.12),
        });
      }
    }

    /* ================= TOP HUD BAR (y: 0..64) & TURN STRIP (y: 66..114) ================= */
    _buildTopHud() {
      this._hudGroup = [];
      const addH = (o) => { this._hudGroup.push(o); return o; };

      // HUD Obsidian Plinth
      const hudBg = addH(this.add.graphics().setDepth(9));
      hudBg.fillStyle(P.STAGE, 0.95).fillRect(0, 0, W, 64);
      hudBg.lineStyle(1, P.PEWTER, 0.9).lineBetween(0, 64, W, 64);
      hudBg.lineStyle(1, P.BRASS, 0.55).lineBetween(W / 2 - 48, 64, W / 2 + 48, 64);

      // Center Phase + Clock Escutcheon (x: 88..302, y: 8..40)
      this._phaseG = addH(this.add.graphics().setDepth(10));
      this._phaseLbl = addH(this.add.text(104, 24, "WAGER", monoStyle(10.5, P.PARCHMENT_H))
        .setOrigin(0, 0.5).setResolution(2).setDepth(11).setLetterSpacing(1.5));
      this.barSecs = addH(this.add.text(286, 24, "", monoStyle(15, P.BONE_HEX))
        .setOrigin(1, 0.5).setResolution(2).setDepth(11).setLetterSpacing(1));
      this.bandCode = addH(this.add.text(195, 24, "", monoStyle(12, P.PARCHMENT_H))
        .setOrigin(0.5, 0.5).setResolution(2).setDepth(11).setLetterSpacing(3).setVisible(false));

      // Sleek Engraved Burn-Bar Timer (x: 18..372, y: 50..56 — ZERO diagonal slashes!)
      this._bar = { x: 18, y: 53, w: W - 36, h: 6 };
      this.barHatch = addH(this.add.graphics().setDepth(10));
      this.barPulse = addH(this.add.graphics().setDepth(10));

      // Top-Right Audio Mute Pill (x: 308..340, y: 8..40)
      this._muteG = addH(this.add.graphics().setDepth(10));
      this._muteT = addH(this.add.text(324, 24, "♪", monoStyle(13, P.BONE_HEX))
        .setOrigin(0.5).setResolution(2).setDepth(11));
      this._muteHit = addH(this.add.rectangle(324, 24, 34, 34, 0xffffff, 0.001)
        .setDepth(12).setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.toggleMute();
          this._paintMuteBtn();
        }));
      this._paintMuteBtn();

      // Top-Right Quick-Rules Codex `?` Pill (x: 346..378, y: 8..40)
      const rqG = addH(this.add.graphics().setDepth(10));
      rqG.fillStyle(P.ELEVATED, 1).fillRoundedRect(346, 8, 32, 32, 3);
      rqG.lineStyle(1, P.PEWTER_HI, 0.95).strokeRoundedRect(346, 8, 32, 32, 3);
      addH(this.add.text(362, 24, "?", style(12, P.BONE_HEX, { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(11));
      addH(this.add.rectangle(362, 24, 34, 34, 0xffffff, 0.001)
        .setDepth(12).setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click();
          if (this.onRules) this.onRules();
        }));

      // Secondary Turn Owner & Context Strip (y: 66..112)
      this._turnWings = this.add.graphics().setDepth(6);
      this.bandLine2 = this.add.text(W / 2, 80, "", style(12.5, P.BONE_HEX))
        .setOrigin(0.5).setResolution(2).setDepth(7).setLetterSpacing(2);
      this.bandNote = this.add.text(W / 2, 100, "", monoStyle(10, P.PARCHMENT_H, {
        align: "center", wordWrap: { width: W - 36 },
      })).setOrigin(0.5, 0.5).setResolution(2).setDepth(7).setLetterSpacing(0.6);
    }

    _paintMuteBtn() {
      if (!this._muteG || !this._muteT) return;
      const muted = !!(global.AUDIO && global.AUDIO.isMuted());
      this._muteG.clear();
      this._muteG.fillStyle(muted ? P.VOID : P.ELEVATED, 1).fillRoundedRect(308, 8, 32, 32, 3);
      this._muteG.lineStyle(1, muted ? P.PEWTER : P.PEWTER_HI, 0.95).strokeRoundedRect(308, 8, 32, 32, 3);
      this._muteT.setText(muted ? "✕" : "♪").setColor(muted ? P.ASH_HEX : P.BONE_HEX);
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
        g.fillStyle(P.ELEVATED, 1).fillRoundedRect(12, 8, 60, 32, 3);
        g.lineStyle(1, P.PEWTER_HI, 0.95).strokeRoundedRect(12, 8, 60, 32, 3);
        const t = this.add.text(42, 24, "EXIT", monoStyle(10.5, P.PARCHMENT_H))
          .setOrigin(0.5).setResolution(2).setDepth(11).setLetterSpacing(1.5);
        const hit = this.add.rectangle(42, 24, 64, 38, 0xffffff, 0.001)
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
      // Private OMEN chip (y: 678)
      this.scanChip = this.add.container(W / 2, 680).setDepth(8).setVisible(false);
      this.scanBg = this.add.rectangle(0, 0, 152, 24, P.PLATE).setStrokeStyle(1.5, P.BRASS_HI, 0.95);
      this.scanT = this.add.text(0, 0, "", monoStyle(11, P.BONE_HEX)).setOrigin(0.5).setResolution(2).setLetterSpacing(1);
      this.scanChip.add([this.scanBg, this.scanT]);

      // Table Whisper / Chat Rail (y: 702..732) — replaces mystery `...` dots!
      const wg = this.add.graphics().setDepth(7);
      wg.fillStyle(P.PLATE, 0.95).fillRoundedRect(14, 702, W - 28, 28, 3);
      wg.lineStyle(1, P.PEWTER, 0.85).strokeRoundedRect(14, 702, W - 28, 28, 3);
      this.add.text(26, 716, "CHAT", monoStyle(9, P.BRASS_HI_H)).setOrigin(0, 0.5).setResolution(2).setDepth(8).setLetterSpacing(1);
      this.ticker = this.add.text(64, 716, "Tap to speak · Table whispers", monoStyle(10.5, P.ASH_HEX))
        .setOrigin(0, 0.5).setResolution(2).setDepth(8);
      this.add.rectangle(W / 2, 716, W - 24, 30, 0xffffff, 0.001).setDepth(9)
        .setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click();
          if (this.onPhone) this.onPhone();
        });

      // Dock Plinth (y: 740..844)
      const dg = this.add.graphics().setDepth(7);
      dg.fillStyle(P.STAGE, 0.98).fillRect(0, 740, W, H - 740);
      dg.lineStyle(1, P.PEWTER_HI, 0.85).lineBetween(0, 740, W, 740);
      dg.lineStyle(1, P.BRASS, 0.65).lineBetween(W / 2 - 72, 740, W / 2 + 72, 740);

      this.strip = this.add.container(0, 0).setDepth(10);
      const hy = 788, lx = 64, rx = 326;
      this._kitXY = { x: rx, y: hy };
      this._dockBounds = {
        ledger: { x: lx, y: hy, w: 100, h: 72 },
        move:   { x: W / 2, y: 785, w: 138, h: 78 },
        relics: { x: rx, y: hy, w: 100, h: 72 },
      };

      // Left Sculpted Control — LEDGER
      const lg = this.add.graphics().setDepth(8);
      lg.fillStyle(P.ELEVATED, 1).fillRoundedRect(lx - 50, hy - 36, 100, 72, 4);
      lg.lineStyle(1, P.PEWTER_HI, 0.95).strokeRoundedRect(lx - 50, hy - 36, 100, 72, 4);
      lg.lineStyle(1, P.HAIRLINE, 0.9).strokeRoundedRect(lx - 47, hy - 33, 94, 66, 3);
      this.add.image(lx, hy - 10, "icons", THEME.ICON.ledger).setScale(1.75).setDepth(9);
      this.add.text(lx, hy + 19, "LEDGER", monoStyle(10.5, P.BONE_HEX))
        .setOrigin(0.5).setResolution(2).setDepth(9).setLetterSpacing(1.5);
      this.add.rectangle(lx, hy, 100, 72, 0xffffff, 0.001).setDepth(10)
        .setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click();
          if (this.onLedger) this.onLedger();
        });

      // Center Primary Hero Control — YOUR MOVE (with breathing glow)
      this._actionGlowG = this.add.graphics().setDepth(8);
      this._actionBgG = this.add.graphics().setDepth(8);
      this.actionHub = this.add.rectangle(W / 2, 785, 138, 78, 0xffffff, 0.001)
        .setDepth(10).setInteractive().on("pointerdown", () => {
          if (global.AUDIO) global.AUDIO.click(1.08);
          if (this.onAction) this.onAction();
        });
      this.actionT = this.add.text(W / 2, 778, "WAITING", style(12.5, P.ASH_HEX, { align: "center" }))
        .setOrigin(0.5).setResolution(2).setDepth(9).setLetterSpacing(1.5);
      this.actionSubT = this.add.text(W / 2, 804, "", monoStyle(8.5, P.PARCHMENT_H))
        .setOrigin(0.5).setResolution(2).setDepth(9).setLetterSpacing(1.2);
      this._actionState = { label: "WAITING", on: false, danger: false };
      this._paintActionHub();

      // Right Sculpted Control — RELICS + Live Numeric Count Badge
      const rg = this.add.graphics().setDepth(8);
      rg.fillStyle(P.ELEVATED, 1).fillRoundedRect(rx - 50, hy - 36, 100, 72, 4);
      rg.lineStyle(1, P.PEWTER_HI, 0.95).strokeRoundedRect(rx - 50, hy - 36, 100, 72, 4);
      rg.lineStyle(1, P.HAIRLINE, 0.9).strokeRoundedRect(rx - 47, hy - 33, 94, 66, 3);
      this.add.image(rx, hy - 10, "icons", THEME.ICON.briefcase).setScale(1.75).setDepth(9);
      this.add.text(rx, hy + 19, "RELICS", monoStyle(10.5, P.BONE_HEX))
        .setOrigin(0.5).setResolution(2).setDepth(9).setLetterSpacing(1.5);
      // Live numeric count badge at top-right of RELICS key
      this._relicBadgeG = this.add.graphics().setDepth(10);
      this._relicBadgeT = this.add.text(rx + 38, hy - 28, "0", monoStyle(11, "#09080a", { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setDepth(11);
      this.setRelicCount(0);
      this.add.rectangle(rx, hy, 100, 72, 0xffffff, 0.001).setDepth(10)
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
      this._relicBadgeG.fillStyle(has ? P.BONE : P.HAIRLINE, 1).fillRoundedRect(bx - 12, by - 10, 24, 20, 4);
      this._relicBadgeG.lineStyle(1, has ? P.BRASS_HI : P.PEWTER, 1).strokeRoundedRect(bx - 12, by - 10, 24, 20, 4);
      this._relicBadgeT.setText(String(this._relicCount)).setColor(has ? "#09080a" : P.ASH_HEX);
    }

    _paintActionHub(pulseAlpha) {
      if (!this._actionBgG) return;
      const { on, danger } = this._actionState;
      const x0 = W / 2 - 69, y0 = 785 - 39, w = 138, h = 78;
      this._actionGlowG.clear();
      if ((on || danger) && !reducedMotion()) {
        const a = pulseAlpha != null ? pulseAlpha : 0.35;
        this._actionGlowG.lineStyle(3, danger ? RED : P.BRASS_HI, a)
          .strokeRoundedRect(x0 - 3, y0 - 3, w + 6, h + 6, 7);
      }
      this._actionBgG.clear();
      const fill = danger ? 0x26090e : (on ? 0x1e1915 : P.PLATE);
      const border = danger ? RED : (on ? P.BRASS_HI : P.PEWTER);
      this._actionBgG.fillStyle(fill, 1).fillRoundedRect(x0, y0, w, h, 5);
      this._actionBgG.lineStyle(on || danger ? 2 : 1, border, 1).strokeRoundedRect(x0, y0, w, h, 5);
      this._actionBgG.lineStyle(1, danger ? 0x6e0a1a : (on ? P.BONE : P.HAIRLINE), on || danger ? 0.45 : 0.7)
        .strokeRoundedRect(x0 + 3, y0 + 3, w - 6, h - 6, 3);
    }

    /* ================= LAYOUT (PARAMETRIC 5p–12p) ================= */
    setPortraits(map) {
      if (!map) return;
      this._portraits = {};
      Object.keys(map).forEach((k) => { this._portraits[+k] = map[k]; });
    }
    _pmap(id) {
      return this._portraits && this._portraits[id] != null ? this._portraits[id] : id % 12;
    }
    seatAngle(i, n) { return -Math.PI / 2 + i * (Math.PI * 2 / n); }
    seatXY(id) { const s = this.seats.get(id); return s ? { x: s.homeX, y: s.homeY } : { x: CX, y: CY }; }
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
      // Verified 3-tier parametric layout (5-6p / 7-8p / 9-12p) with guaranteed altar clearance
      const L = n <= 6
        ? { S: 74, fsc: 1.85, cy: 416, rx: 134, ry: 152, pGap: 18, pH2: 11, pFs: 11,
            cGap: 15, cFs: 8.8, cBang: 13, cR: 6, dGap: 9, dStep: 11, dR: 2.8, sFs: 14, aOff: 44, rAltar: 54, rCyl: 34 }
        : n <= 8
        ? { S: 60, fsc: 1.50, cy: 414, rx: 138, ry: 174, pGap: 15, pH2: 10, pFs: 10,
            cGap: 14, cFs: 8.0, cBang: 12, cR: 5.5, dGap: 8.5, dStep: 9.5, dR: 2.5, sFs: 12, aOff: 35, rAltar: 56, rCyl: 35 }
        : { S: 46, fsc: 1.15, cy: 412, rx: 144, ry: 196, pGap: 12, pH2: 8.5, pFs: 8.5,
            cGap: 13, cFs: 7.0, cBang: 10, cR: 4.5, dGap: 7.5, dStep: 8.5, dR: 2.2, sFs: 9.5, aOff: 27, rAltar: 46, rCyl: 29 };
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
        const tile = this.add.rectangle(x, y, S, S, 0x000000, 0.001).setDepth(5);
        const broken = this.add.graphics().setDepth(5).setVisible(false);
        const arm = Math.round(S * 0.22);
        [[-HS, -HS, 1, 1], [HS, -HS, -1, 1], [-HS, HS, 1, -1], [HS, HS, -1, -1]].forEach(([dx, dy, sx, sy]) => {
          broken.lineStyle(2, P.CHARCOAL, 0.85);
          broken.lineBetween(x + dx + sx * 2, y + dy + sy * 2, x + dx + sx * arm, y + dy + sy * 2);
          broken.lineBetween(x + dx + sx * 2, y + dy + sy * 2, x + dx + sx * 2, y + dy + sy * arm);
        });
        // Sacred untinted 1-bit JJ99 portrait
        const face = this.add.image(x, y, this._faceKey || "faces", this._pmap(id))
          .setScale(this.FSC).setDepth(6);
        const plateG = this.add.graphics().setDepth(6);
        const nameT = this.add.text(x, y + HS + L.pGap, "", style(L.pFs, P.BONE_HEX))
          .setOrigin(0.5).setResolution(2).setLetterSpacing(n > 8 ? 1 : 1.5).setDepth(7);
        const dots = [...Array(5)].map(() => ({ on: false, t: 0, alpha: 1 }));
        const chipG = this.add.graphics().setDepth(8);
        const stamp = this.add.text(x, y, "", style(L.sFs, P.BONE_HEX)).setOrigin(0.5).setResolution(2)
          .setAngle(-11).setDepth(9).setVisible(false).setBackgroundColor("#0a090b").setName("stamp");

        this.seats.set(id, {
          id, x, y, homeX: x, homeY: y, i, leftHalf,
          haloG, frameG, tile, broken, face, plateG, nameT, chipG, chipObjs: [], stamp,
          tk: 1, fa: 1, side: "SAINT", active: false, dots, shown: 0, cover: 0, dead: false, q: Promise.resolve(),
        });
      });

      if (!this.dotG) this.dotG = this.add.graphics().setDepth(8);
      this.buildDial(n);
      this.built = true;
    }

    /* ================= CENTRAL ENGRAVED ALTAR & LIVE REVOLVER CYLINDER ================= */
    buildDial() {
      const L = this._L || { cy: CY, rAltar: 54, rCyl: 34 };
      const cy = L.cy;
      this._altarXY = { x: CX, y: cy, r: L.rAltar };

      // Static engraved altar rings & compass ticks
      this.altarG = this.add.graphics().setDepth(2);
      const ag = this.altarG;
      ag.fillStyle(P.PLATE, 0.85).fillCircle(CX, cy, L.rAltar);
      ag.lineStyle(1, P.BRASS_DEEP, 0.85).strokeCircle(CX, cy, L.rAltar);
      ag.lineStyle(1, P.PEWTER, 0.65).strokeCircle(CX, cy, L.rAltar - 5);
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const r0 = L.rAltar - 5, r1 = L.rAltar + (k % 2 === 0 ? 4 : 1);
        ag.lineStyle(1, k % 2 === 0 ? P.BRASS : P.PEWTER, 0.75);
        ag.lineBetween(CX + Math.cos(ang) * r0, cy + Math.sin(ang) * r0,
          CX + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      }

      // Rotating Revolver Cylinder Container
      this.center = this.add.container(CX, cy).setDepth(4);
      this._cylG = this.add.graphics();
      this._aimG = this.add.graphics();
      this.center.add([this._cylG, this._aimG]);
      this._paintCylinder(false);

      // Subtle chamber label under cylinder (only during announce echo or tutorial step 2)
      this._altarNote = this.add.text(CX, cy + L.rAltar + 11, "", monoStyle(8.5, P.PARCHMENT_H))
        .setOrigin(0.5).setResolution(2).setDepth(6).setVisible(false);

      // VENOM ARMED pill (crimson danger-only)
      this.poisonChip = this.add.text(CX, cy, (THEME.COPY && THEME.COPY.venomArmed) || "VENOM ARMED",
        monoStyle(9.5, P.CRIMSON_HEX)).setOrigin(0.5).setResolution(2).setDepth(9)
        .setBackgroundColor("#0a090b").setPadding(5, 2, 5, 2).setVisible(false);
    }

    setChamberState(total, live, spent) {
      if (total != null && total > 0) this._chamberTotal = total;
      if (live != null) this._chamberLive = live;
      if (spent != null) this._chamberSpent = Math.max(0, spent);
      this._paintCylinder(!!(this.poisonChip && this.poisonChip.visible));
    }

    advanceChamberSpent() {
      this._chamberSpent = Math.min(this._chamberTotal, this._chamberSpent + 1);
      if (this.center && !reducedMotion()) {
        const stepDeg = 360 / Math.max(6, Math.min(this._chamberTotal, 10));
        this.tweens.add({ targets: this.center, angle: this.center.angle + stepDeg, duration: 220, ease: "Cubic.easeOut" });
      }
      this._paintCylinder(!!(this.poisonChip && this.poisonChip.visible));
    }

    _paintCylinder(venomOn) {
      if (!this._cylG) return;
      const L = this._L || { rCyl: 34 };
      const R = L.rCyl;
      const g = this._cylG;
      g.clear();
      // Fluted obsidian-steel drum
      g.fillStyle(P.ELEVATED, 1).fillCircle(0, 0, R);
      g.lineStyle(1.5, venomOn ? RED : P.PEWTER_HI, 0.95).strokeCircle(0, 0, R);
      g.lineStyle(1, venomOn ? 0x6e0a1a : P.BRASS_DEEP, 0.7).strokeCircle(0, 0, R - 3);
      // Center extractor spindle
      g.fillStyle(P.VOID, 1).fillCircle(0, 0, Math.round(R * 0.24));
      g.lineStyle(1, venomOn ? RED : P.BRASS, 0.9).strokeCircle(0, 0, Math.round(R * 0.24));

      const bores = Math.max(6, Math.min(this._chamberTotal || 6, 10));
      const br = Math.max(3.5, Math.min(6.2, (R * 0.62) * Math.PI / (bores * 1.45)));
      const ringR = R * 0.61;
      for (let i = 0; i < bores; i++) {
        const a = -Math.PI / 2 + i * (Math.PI * 2 / bores);
        const bx = Math.cos(a) * ringR, by = Math.sin(a) * ringR;
        const spent = i < this._chamberSpent;
        if (spent) {
          g.fillStyle(P.VOID, 1).fillCircle(bx, by, br);
          g.lineStyle(1, P.HAIRLINE, 0.9).strokeCircle(bx, by, br);
        } else {
          // Sealed unspent chamber — order strictly hidden
          g.fillStyle(0x26211f, 1).fillCircle(bx, by, br);
          g.lineStyle(1.2, P.PARCHMENT, 0.88).strokeCircle(bx, by, br);
          g.fillStyle(P.BRASS_HI, 0.55).fillCircle(bx, by, Math.max(1.2, br * 0.28));
        }
      }
    }

    dim(on) {
      if (!this._dim) this._dim = this.add.rectangle(W / 2, H / 2, W, H, P.VOID, 0.96).setVisible(false);
      this._dim.setDepth(16).setVisible(!!on);
      if (on) this.children.bringToTop(this._dim);
    }

    /* ================= SETTLE RENDER ================= */
    render(view, roster) {
      if (!this.built) this.layout(view.order);
      if (this._arrow) this._arrow.setVisible(false);
      this._activeSeatId = view.winner == null ? view.current : null;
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
      const L = this._L || { S: this.S || 74 };
      const S = L.S, hs = S / 2;
      const x0 = Math.round(s.x - hs), y0 = Math.round(s.y - hs);
      const tick = S >= 60 ? 6 : 4;
      const g = s.frameG;
      g.clear();
      if (s.dead) return;

      // Drop shadow
      g.fillStyle(0x000000, 0.65).fillRect(x0 + 2, y0 + 3, S, S);
      // Recessed obsidian portrait cavity (ALWAYS dark so pure-#fff 1-bit face pops)
      g.fillStyle(0x080709, 1).fillRect(x0, y0, S, S);
      g.lineStyle(1, 0x000000, 0.9).strokeRect(x0 + 1, y0 + 1, S - 2, S - 2);

      if (s.active) {
        g.lineStyle(2, P.BRASS_HI, 1).strokeRect(x0 - 1, y0 - 1, S + 2, S + 2);
        g.lineStyle(1, P.BONE, 0.48).strokeRect(x0 - 3, y0 - 3, S + 6, S + 6);
      } else if (s.side === "SAINT") {
        g.lineStyle(1.5, P.BONE, 0.92).strokeRect(x0, y0, S, S);
        g.lineStyle(1, P.BRASS, 0.6).strokeRect(x0 + 3, y0 + 3, S - 6, S - 6);
      } else if (s.side === "SINNER") {
        g.lineStyle(1, P.PEWTER_HI, 0.85).strokeRect(x0, y0, S, S);
        g.lineStyle(1, P.HAIRLINE, 0.95).strokeRect(x0 + 3, y0 + 3, S - 6, S - 6);
      } else {
        g.lineStyle(1, P.PEWTER_HI, 0.7).strokeRect(x0, y0, S, S);
      }

      // 4 engraved corner filigree ticks
      const cCol = s.active ? P.BRASS_HI : (s.side === "SAINT" ? P.BONE : P.PEWTER_HI);
      g.lineStyle(1, cCol, s.active ? 1 : 0.8);
      [[x0 - 2, y0 - 2, 1, 1], [x0 + S + 2, y0 - 2, -1, 1],
       [x0 - 2, y0 + S + 2, 1, -1], [x0 + S + 2, y0 + S + 2, -1, -1]].forEach(([cx, cy, dx, dy]) => {
        g.lineBetween(cx, cy, cx + dx * tick, cy);
        g.lineBetween(cx, cy, cx, cy + dy * tick);
      });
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
      s.face.setScale(this.FSC || 1.85);
      if (s.active && !live) this._arrowTo(p.id);
      const deadWord = (THEME.COPY && THEME.COPY.deadStamp) || "CLAIMED";
      if (!p.alive) {
        s.frameG.clear();
        s.haloG.clear();
        s.broken.setVisible(true);
        s.face.setAlpha(0.32); // faces SACRED: alpha-only fade
        this._fitStamp(s, deadWord, true);
      } else {
        s.broken.setVisible(false);
        s.face.setAlpha(1);
        if (s.stamp.text === deadWord || s.stamp.text === "BURNED") s.stamp.setVisible(false);
      }
    }

    repaintPlate(s, nm, mode) {
      const L = this._L || { S: this.S || 74, pGap: 18, pH2: 11 };
      const g = s.plateG, ny = s.y + L.S / 2 + L.pGap;
      g.clear();
      s.nameT.setText(nm).setY(ny);
      if (mode === "dead") {
        s.nameT.setColor(P.CHARCOAL_H).setStroke("#070607", 4);
        g.lineStyle(1, P.ASH, 0.75);
        g.lineBetween(s.x - s.nameT.width / 2 - 2, ny, s.x + s.nameT.width / 2 + 2, ny);
        return;
      }
      const w2 = L.S / 2 + 2, h2 = L.pH2;
      if (mode === "box") { // SAINTS — warm antique-bone chamfered escutcheon
        s.nameT.setColor("#09080a").setStroke("#ede6d6", 0);
        g.fillStyle(0x000000, 0.65).fillRect(s.x - w2 + 1, ny - h2 + 2, w2 * 2, h2 * 2);
        g.fillStyle(P.BONE, 1).fillRect(s.x - w2, ny - h2, w2 * 2, h2 * 2);
        g.lineStyle(1, P.BRASS, 0.9).strokeRect(s.x - w2 + 0.5, ny - h2 + 0.5, w2 * 2 - 1, h2 * 2 - 1);
        g.lineStyle(1, P.BONE_HI, 0.85).lineBetween(s.x - w2 + 1, ny - h2 + 1, s.x + w2 - 1, ny - h2 + 1);
      } else if (mode === "rules") { // SINNERS — deep obsidian plate with engraved double rules
        s.nameT.setColor(P.BONE_HEX).setStroke("#070607", 4);
        g.fillStyle(P.PLATE, 0.96).fillRect(s.x - w2, ny - h2, w2 * 2, h2 * 2);
        g.lineStyle(1, P.ASH, 0.95);
        g.lineBetween(s.x - w2, ny - h2, s.x + w2, ny - h2);
        g.lineBetween(s.x - w2, ny + h2, s.x + w2, ny + h2);
        g.lineStyle(1, P.PEWTER, 0.9);
        g.lineBetween(s.x - w2 + 2, ny - h2 + 2, s.x + w2 - 2, ny - h2 + 2);
        g.lineBetween(s.x - w2 + 2, ny + h2 - 2, s.x + w2 - 2, ny + h2 - 2);
      } else { // FFA bare
        s.nameT.setColor(P.PARCHMENT_H).setStroke("#070607", 4);
      }
    }

    setChips(s, p, roster) {
      const g = s.chipG;
      g.clear();
      s.chipObjs.forEach((o) => o.destroy());
      s.chipObjs = [];
      if (!p.alive) return;
      const dirt = (p.immune_from || []).map((c) => THEME.seatName(c, roster));
      const L = this._L || { S: this.S || 74, cGap: 15, cFs: 8.8, cBang: 13, cR: 6 };
      const side = s.leftHalf ? 1 : -1;
      const bx = s.x + side * (L.S / 2 + L.cGap);
      let cy = s.y - L.S / 2 + 8;
      if (p.shaken) {
        const r = L.cR, d = Math.round(r * 0.7);
        g.lineStyle(1.8, P.BONE, 1).strokeCircle(bx, cy, r);
        g.lineBetween(bx - d, cy + d, bx + d, cy - d);
        cy += r * 2 + 6;
      }
      if (p.poison_by != null) {
        const pName = THEME.seatName(p.poison_by, roster).slice(0, 4);
        const bTag = this.add.text(bx, cy, "BLEED", monoStyle(Math.max(6.5, L.cFs * 0.82), P.CRIMSON_HEX))
          .setOrigin(0.5, 0).setResolution(2).setDepth(9);
        s.chipObjs.push(bTag);
        cy += bTag.height + 1;
        const pTag = this.add.text(bx, cy, pName, monoStyle(L.cFs, P.CRIMSON_HEX))
          .setOrigin(0.5, 0).setResolution(2).setDepth(9);
        s.chipObjs.push(pTag);
        cy += pTag.height + 2;
      }
      if (dirt.length) {
        s.chipObjs.push(this.add.text(bx, cy - 1, "!", monoStyle(L.cBang, P.BRASS_HI_H))
          .setOrigin(0.5).setResolution(2).setDepth(9));
        cy += Math.round(L.cBang * 1.05);
        dirt.forEach((n) => {
          const t = this.add.text(bx, cy, n.slice(0, 4), monoStyle(L.cFs, P.BONE_HEX))
            .setOrigin(0.5, 0).setResolution(2).setDepth(9);
          s.chipObjs.push(t);
          cy += t.height + 2;
        });
      }
    }

    /* ================= GRACE PIPS ================= */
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
          await this._tw(q, { t: 1 }, 170, "Back.easeOut");
        } else {
          const q = s.dots[s.shown - 1];
          await this._tw(q, { alpha: 0.25 }, 60);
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
    _paintDots(g, s, pulseT) {
      const L = this._L || { S: this.S || 74, dGap: 9, dStep: 11, dR: 2.8 };
      const dSide = s.leftHalf ? -1 : 1;
      const px = s.x + dSide * (L.S / 2 + L.dGap);
      const yBot = s.y + L.S / 2 - 5;
      const col = s.shown <= 2 ? RED : P.BONE;
      for (let k = 0; k < 5; k++) {
        const q = s.dots[k], cy = yBot - k * L.dStep;
        if (q.on) {
          const grow = Math.min(1, q.t * 1.6);
          const sc = q.t < 1 ? (1.5 - 0.5 * q.t) : 1;
          let a = q.alpha;
          if (s.shown === 5) {
            const t = pulseT % 1;
            const d = Math.abs(t * 6 - 0.5 - k);
            a *= 1 - Math.max(0, 1 - d * 1.4) * 0.72;
          }
          g.fillStyle(col, a).fillCircle(px, cy, L.dR * sc * grow);
        } else {
          g.lineStyle(1, P.PEWTER_HI, 0.55);
          g.strokeCircle(px, cy, L.dR);
        }
      }
    }

    update(time, dt) {
      const step = Math.min(dt || 16, 50) / 1000;
      this._pulseT = (this._pulseT || 0) + (dt || 16) / 1800;

      // Ambient ash/ember drift
      if (this._ash && !this._hitStopped && !reducedMotion()) {
        const venomHot = !!(this.poisonChip && this.poisonChip.visible);
        for (let i = 0; i < this._ash.length; i++) {
          const p = this._ash[i];
          p.obj.y -= p.speedY * step;
          p.obj.x += Math.sin(time * 0.0009 + p.phase) * p.sway * step;
          if (p.obj.y < 66) { p.obj.y = 696; p.obj.x = 12 + ((p.obj.x * 1.37) % (W - 24)); }
          if (p.ember) p.obj.setAlpha(venomHot ? p.baseA * (0.65 + 0.35 * Math.sin(time * 0.004 + p.phase)) : 0);
        }
      }

      // Breathing active-turn halo & action hub pulse
      const breathe = 0.5 + 0.5 * Math.sin(time * 0.0036);
      if (this._actionState && (this._actionState.on || this._actionState.danger)) {
        this._paintActionHub(0.18 + 0.42 * breathe);
      }

      const g = this.dotG;
      if (g) {
        g.clear();
        this.seats.forEach((s) => {
          if (!s.dead) {
            this._paintDots(g, s, this._pulseT);
            s.haloG.clear();
            if (s.active && !reducedMotion()) {
              const hs = (this.S || 74) / 2 + 5 + breathe * 2.5;
              s.haloG.lineStyle(1.5, P.BRASS_HI, 0.22 + 0.44 * breathe)
                .strokeRect(s.x - hs, s.y - hs, hs * 2, hs * 2);
            }
          }
        });
      }
    }

    /* ================= ENGRAVED BURN-BAR TIMER & BAND ================= */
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
        const red = o.invert || left <= DEC;
        const col = red ? RED : P.BONE;
        const frac = Math.max(0, Math.min(1, left / TOTAL));

        // Phase + Clock Escutcheon (x: 84..300, y: 8..40)
        pg.fillStyle(P.PLATE, 1).fillRoundedRect(84, 8, 216, 32, 3);
        pg.lineStyle(1, red ? RED : P.PEWTER_HI, 0.95).strokeRoundedRect(84, 8, 216, 32, 3);
        const phaseWord = o.phase === "talk" ? "TALK" : o.phase === "tax" ? "TOLL"
          : o.phase === "aiming" ? "AIMING" : (o.bonus ? "BONUS" : "DECIDE");
        this._phaseLbl.setVisible(true).setText(phaseWord).setColor(red ? P.CRIMSON_HEX : P.BRASS_HI_H);
        this.barSecs.setVisible(true).setText(fmt(left)).setColor(red ? P.CRIMSON_HEX : P.BONE_HEX);
        this.bandCode.setVisible(false);

        // Recessed Burn-Bar Track + Smooth Fill (NO diagonal slashes!)
        bg.fillStyle(P.VOID, 1).fillRoundedRect(bx, by - 3, bw, 6, 3);
        bg.lineStyle(1, P.PEWTER, 0.85).strokeRoundedRect(bx, by - 3, bw, 6, 3);
        const fw = Math.max(2, Math.round(bw * frac));
        bg.fillStyle(col, 0.92).fillRoundedRect(bx, by - 3, fw, 6, 3);
        if (fw > 4) bg.fillStyle(red ? 0xff4d6a : P.BONE_HI, 0.95).fillRect(bx + fw - 3, by - 3, 3, 6);
        // Engraved 30s & 60s ticks
        bg.lineStyle(1, P.VOID, 0.9);
        bg.lineBetween(bx + Math.round(bw / 3), by - 3, bx + Math.round(bw / 3), by + 3);
        bg.lineBetween(bx + Math.round(bw * 2 / 3), by - 3, bx + Math.round(bw * 2 / 3), by + 3);
      } else {
        pg.fillStyle(P.PLATE, 1).fillRoundedRect(84, 8, 216, 32, 3);
        pg.lineStyle(1, P.PEWTER, 0.85).strokeRoundedRect(84, 8, 216, 32, 3);
        this._phaseLbl.setVisible(false);
        this.barSecs.setVisible(false);
        this.bandCode.setVisible(true).setText(this._code ? ("TABLE " + this._code) : "THE WAGER");
      }

      this.bandLine2.setText(o.name || "");
      this.bandNote.setText(o.note || "");
      this._paintTurnWings(!!(o.name));

      // Menu burn-circle sync
      const th = this._thread;
      if (th && th._clock) {
        if (left == null || th._picking || this._tutorialMode) th._clock.cont.setVisible(false);
        else {
          const red = o.invert || left <= DEC, col = red ? RED : P.BONE;
          th._clock.cont.setVisible(true);
          const g = th._clock.g, SEG = 24, R = 18;
          const lit = Math.ceil((Math.min(left, TOTAL) / TOTAL) * SEG);
          g.clear();
          for (let k = 0; k < SEG; k++) {
            const a0 = -Math.PI / 2 + (k * 2 * Math.PI) / SEG + 0.06;
            const a1 = -Math.PI / 2 + ((k + 1) * 2 * Math.PI) / SEG - 0.06;
            g.lineStyle(3, col, k < lit ? 0.95 : 0.14);
            g.lineBetween(Math.cos(a0) * R, Math.sin(a0) * R, Math.cos(a1) * R, Math.sin(a1) * R);
          }
          th._clock.t.setText(fmt(left)).setColor(red ? P.CRIMSON_HEX : P.BONE_HEX);
        }
      }
    }

    _paintTurnWings(on) {
      if (!this._turnWings) return;
      this._turnWings.clear();
      if (!on || !this.bandLine2) return;
      const hw = Math.min(130, Math.round(this.bandLine2.width / 2) + 12);
      this._turnWings.lineStyle(1, P.BRASS_DEEP, 0.85);
      this._turnWings.lineBetween(W / 2 - hw - 26, 80, W / 2 - hw, 80);
      this._turnWings.lineBetween(W / 2 + hw, 80, W / 2 + hw + 26, 80);
    }

    setCode(code) { this._code = code; if (this.bandCode) this.bandCode.setText(code ? ("TABLE " + code) : ""); }
    setTicker(s) {
      const txt = s && s.trim() ? s : "Tap to speak · Table whispers";
      this.ticker.setText(txt.length > 34 ? txt.slice(0, 33) + "…" : txt)
        .setColor(s && s.trim() ? P.BONE_HEX : P.ASH_HEX);
    }

    /* ================= CEREMONIAL REVEAL (ZERO 0011 BINARY NOISE!) ================= */
    decode(txtObj, str, dur) {
      txtObj.setText(str || "");
      const d = reducedMotion() ? 50 : Math.min(dur || 220, 260);
      const targetA = txtObj.alpha > 0.05 ? txtObj.alpha : 1;
      const oy = txtObj.y;
      txtObj.setAlpha(0).setY(oy + 4);
      return new Promise((resolve) => {
        this.tweens.add({
          targets: txtObj, alpha: targetA, y: oy, duration: d, ease: "Cubic.easeOut",
          onComplete: () => { if (txtObj.scene) txtObj.setY(oy); resolve(); },
        });
      });
    }
    decodeOut(txtObj, dur) {
      const d = reducedMotion() ? 40 : Math.min(dur || 200, 240);
      return new Promise((resolve) => {
        this.tweens.add({
          targets: txtObj, alpha: 0, duration: d, ease: "Quad.easeIn",
          onComplete: () => { if (txtObj.scene) txtObj.setText(""); resolve(); },
        });
      });
    }

    /* ================= COMBAT VFX: HIT-STOP, FLASH, MICRO-SHAKE, RECOIL, SHATTER ================= */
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
      const f = this.add.rectangle(W / 2, H / 2, W, H, P.BONE, kind === "LIVE" ? 0.52 : 0.25).setDepth(22);
      this.tweens.add({ targets: f, alpha: 0, duration: 95, ease: "Quad.easeOut", onComplete: () => f.destroy() });
      if (kind === "LIVE") {
        const cr = this.add.rectangle(W / 2, H / 2, W, H, RED, 0.28).setDepth(21);
        this.tweens.add({ targets: cr, alpha: 0, duration: 240, ease: "Expo.easeOut", onComplete: () => cr.destroy() });
      }
    }

    shake(heavy) {
      if (reducedMotion()) return;
      this.cameras.main.shake(heavy ? 220 : 150, heavy ? 0.013 : 0.0085);
    }

    seatRecoil(id, shooterId) {
      const s = this.seats.get(id); if (!s) return;
      const objs = [s.face, s.nameT, s.plateG, s.frameG];
      let dx = 0, dy = 8;
      if (shooterId != null && shooterId !== id) {
        const sh = this.seats.get(shooterId);
        if (sh) {
          const vx = s.homeX - sh.homeX, vy = s.homeY - sh.homeY;
          const len = Math.hypot(vx, vy) || 1;
          dx = Math.round((vx / len) * 9);
          dy = Math.round((vy / len) * 9);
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
      const L = this._L || { S: this.S || 74, dGap: 9, dStep: 11 };
      const dSide = s.leftHalf ? -1 : 1;
      const ox = s.x + dSide * (L.S / 2 + L.dGap);
      const oy = s.y + L.S / 2 - 5 - Math.max(0, (s.shown - 1)) * L.dStep;
      const ring = this.add.circle(ox, oy, 3, RED, 0).setStrokeStyle(2, RED, 0.95).setDepth(16);
      this.tweens.add({ targets: ring, scale: 5.5, alpha: 0, duration: 220, ease: "Expo.easeOut", onComplete: () => ring.destroy() });
      const count = Math.min(18, 10 * (nDamage || 1));
      for (let i = 0; i < count; i++) {
        const col = i % 3 === 0 ? P.BONE : RED;
        const sh = this.add.rectangle(ox, oy, i % 2 ? 3 : 2, i % 2 ? 4 : 2, col).setDepth(16);
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const dist = 18 + Math.random() * 28;
        this.tweens.add({
          targets: sh, x: ox + Math.cos(ang) * dist, y: oy + Math.sin(ang) * dist + 14,
          angle: (Math.random() - 0.5) * 320, alpha: 0, scale: 0.2,
          duration: 380 + Math.random() * 180, ease: "Quad.easeOut", onComplete: () => sh.destroy(),
        });
      }
    }

    floatText(id, str, red) { this.floatAt(this.seatXY(id), str, red); }
    floatAt(pt, str, red) {
      const t = this.add.text(pt.x, pt.y - 14, str, style(14, red ? P.CRIMSON_HEX : P.BONE_HEX))
        .setOrigin(0.5).setResolution(2).setDepth(17);
      this.tweens.add({ targets: t, y: pt.y - 54, alpha: 0, duration: 920, ease: "Cubic.easeOut", onComplete: () => t.destroy() });
    }

    _fitStamp(s, str, red) {
      const L = this._L || { S: this.S || 74, sFs: 14 };
      s.stamp.setFontSize(Math.round(L.sFs * FS) + "px").setText(str)
        .setColor(red ? P.CRIMSON_HEX : P.BONE_HEX).setVisible(true).setAlpha(1).setScale(1);
      const maxW = L.S + 14;
      if (s.stamp.width > maxW) s.stamp.setScale(maxW / s.stamp.width);
    }

    async stampSeat(id, str, red) {
      const s = this.seats.get(id); if (!s) return;
      this._fitStamp(s, str, red);
      const sc = s.stamp.scaleX;
      s.stamp.setScale(sc * 1.65).setAlpha(0);
      await this._tw(s.stamp, { scaleX: sc, scaleY: sc, alpha: 1 }, 190, "Back.easeOut");
      await this.w(520);
      if (!s.dead) { await this._tw(s.stamp, { alpha: 0 }, 240); s.stamp.setVisible(false); }
    }

    async toast(str, holdMs) {
      const box = this.add.graphics().setDepth(17);
      const t = this.add.text(W / 2, 132, str, monoStyle(11.5, P.BONE_HEX, { align: "center", wordWrap: { width: W - 56 } }))
        .setOrigin(0.5).setResolution(2).setDepth(18).setLetterSpacing(1);
      const bw = Math.min(W - 36, Math.max(160, Math.ceil(t.width) + 28));
      const bh = Math.max(28, Math.ceil(t.height) + 14);
      box.fillStyle(P.ELEVATED, 0.96).fillRoundedRect(W / 2 - bw / 2, 132 - bh / 2, bw, bh, 3);
      box.lineStyle(1, P.BRASS_HI, 0.95).strokeRoundedRect(W / 2 - bw / 2, 132 - bh / 2, bw, bh, 3);
      box.setAlpha(0); t.setAlpha(0);
      await Promise.all([this._tw(box, { alpha: 1 }, 160), this._tw(t, { alpha: 1 }, 160)]);
      await this.w(holdMs || 1300);
      await Promise.all([this._tw(box, { alpha: 0 }, 200), this._tw(t, { alpha: 0 }, 200)]);
      box.destroy(); t.destroy();
    }

    _pt(p) { return typeof p === "object" ? p : this.seatXY(p); }
    async iconFly(frame, from, to, label) {
      const a = this._pt(from), b = this._pt(to);
      const c = this.add.container(a.x, a.y).setDepth(16);
      const ic = this.add.image(0, 0, "icons", frame).setScale(2.1);
      c.add(ic);
      if (label) {
        const lbl = this.add.text(0, 22, label, monoStyle(9.5, P.BONE_HEX))
          .setOrigin(0.5).setResolution(2).setBackgroundColor("#0a090b").setPadding(4, 2, 4, 2);
        c.add(lbl);
      }
      await this._tw(c, { x: b.x, y: b.y }, 380, "Cubic.easeInOut");
      c.destroy();
    }
    async cardBack(from, to) {
      const a = this._pt(from), b = this._pt(to);
      const r = this.add.rectangle(a.x, a.y, 16, 22, P.ELEVATED).setStrokeStyle(1.5, P.BRASS_HI, 0.95).setDepth(15);
      await this._tw(r, { x: b.x, y: b.y, angle: 180 }, 340, "Cubic.easeInOut");
      r.destroy();
    }
    async crumbleCard(id) {
      const pt = this.seatXY(id);
      const r = this.add.rectangle(pt.x, pt.y, 20, 26, P.ELEVATED).setStrokeStyle(1.5, P.BONE, 0.9).setDepth(16);
      await this._tw(r, { scaleX: 0.2, scaleY: 0.2, alpha: 0, angle: 45 }, 320, "Quad.easeIn");
      r.destroy();
    }
    async bulletEject() {
      this.advanceChamberSpent();
      if (global.AUDIO) global.AUDIO.cylinderLock();
      const b = this.add.rectangle(CX, this._altarXY ? this._altarXY.y : CY, 8, 16, P.BONE)
        .setStrokeStyle(1, P.BRASS_HI).setDepth(15);
      await this._tw(b, { x: CX + 72, y: (this._altarXY ? this._altarXY.y : CY) - 42, angle: 220, alpha: 0 }, 420, "Cubic.easeOut");
      b.destroy();
    }

    _arrowTo(id) {
      const s = this.seats.get(id); if (!s) return;
      const L = this._L || { aOff: 44 };
      const ay = s.y - L.aOff;
      if (!this._arrow) {
        const g = this.add.graphics().setDepth(9);
        g.fillStyle(P.BRASS_HI, 1).fillTriangle(0, 6, -6, -4, 6, -4);
        g.lineStyle(1, P.BONE, 0.9).strokeTriangle(0, 6, -6, -4, 6, -4);
        this._arrow = g;
      }
      this._arrow.setVisible(true).setPosition(s.x, ay);
      if (this._aimG) {
        const cy = (this._altarXY && this._altarXY.y) || CY;
        const r = (this._L && this._L.rAltar) || 54;
        const ang = Math.atan2(s.y - cy, s.x - CX);
        this._aimG.clear();
        this._aimG.fillStyle(P.BRASS_HI, 0.95).fillCircle(Math.cos(ang) * (r - 2), Math.sin(ang) * (r - 2), 3.2);
      }
    }

    async dialTo(id, locked) {
      this._activeSeatId = id;
      this.seats.forEach((s) => {
        const was = s.active;
        s.active = !s.dead && s.id === id;
        if (was !== s.active) this._drawReliquaryFrame(s);
      });
      this._arrowTo(id);
      if (locked && !reducedMotion()) {
        const s = this.seats.get(id);
        if (s) {
          const ring = this.add.circle(s.x, s.y, (this.S || 74) / 2 + 2, 0, 0)
            .setStrokeStyle(1.5, P.BRASS_HI, 0.8).setDepth(9);
          this.tweens.add({ targets: ring, scale: 1.28, alpha: 0, duration: 280, ease: "Expo.easeOut", onComplete: () => ring.destroy() });
        }
        await this.w(120);
      }
    }

    setScan(s) {
      if (!s) { this.scanChip.setVisible(false); return; }
      const certain = s.live >= s.of && s.of > 0;
      this.scanBg.setStrokeStyle(1.5, certain ? RED : P.BRASS_HI, 0.95);
      this.scanT.setText("NEXT " + s.of + " · " + s.live + " LIVE").setColor(certain ? P.CRIMSON_HEX : P.BONE_HEX);
      this.scanChip.setVisible(true);
    }

    setPoisonChip(on) {
      if (this.poisonChip) this.poisonChip.setVisible(!!on);
      this._paintCylinder(!!on);
    }

    setSeize(on, cb) {
      if (!this.seizeBtn && on) {
        const c = this.add.container(CX, (this._altarXY && this._altarXY.y) || CY).setDepth(13);
        const bg = this.add.circle(0, 0, 30, 0x26090e, 0.96).setStrokeStyle(2, RED, 1);
        const t = this.add.text(0, 0, "SEIZE", monoStyle(10.5, P.CRIMSON_HEX)).setOrigin(0.5).setResolution(2).setLetterSpacing(1.5);
        c.add([bg, t]).setSize(64, 64).setInteractive().on("pointerdown", () => this._onSeize && this._onSeize());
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
        const scrim = this.add.rectangle(W / 2, H / 2, W, H, P.VOID, 0.96).setDepth(19).setInteractive();
        const l1 = this.add.text(W / 2, 330, "", style(15, P.BONE_HEX, { align: "center", wordWrap: { width: W - 60 } }))
          .setOrigin(0.5).setResolution(2).setDepth(19).setLetterSpacing(1);
        const l2 = this.add.text(W / 2, 402, "", monoStyle(24, P.BRASS_HI_H)).setOrigin(0.5).setResolution(2).setDepth(19);
        const l3 = this.add.text(W / 2, 452, "", monoStyle(10.5, P.PARCHMENT_H)).setOrigin(0.5).setResolution(2).setDepth(19).setLetterSpacing(2);
        this._hold = { own: [scrim, l1, l2, l3], l1, l2, l3, key: "" };
      }
      if (h.cold && !this._hold.rb && onReady) {
        const rb = this.add.text(W / 2, 520, "✓ READY", style(14, P.BONE_HEX)).setOrigin(0.5)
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
          this.decode(this._hold.l1, (THEME.COPY && THEME.COPY.coldPaused) || "THIS TABLE WAS PAUSED", 240);
          this._hold.l3.setText("ALL PRESENT — VOTE READY · " + tally);
        } else {
          const who = names.join(" · ");
          this.decode(this._hold.l1, who + " LEFT THE TABLE", 240);
          this._hold.l3.setText(h.expired
            ? ((THEME.COPY && THEME.COPY.hostDecides) || "THE HOST DECIDES")
            : ((THEME.COPY && THEME.COPY.pausedWaiting) || "PAUSED — WAITING"));
        }
      }
    }
    holdTick(secs) { if (this._hold) this._hold.l2.setText(secs == null ? "" : fmt(secs)); }
    async resumeBeat() {
      for (const d of ["3", "2", "1"]) {
        const t = this.add.text(W / 2, 390, "", style(28, P.BONE_HEX)).setOrigin(0.5).setResolution(2).setDepth(19);
        await this.decode(t, d, 180);
        await this.w(360);
        t.destroy();
      }
    }

    /* ================= CEREMONIAL DICE & CHAMBER LOAD (ZERO 0011 NOISE) ================= */
    async diceCeremony(total, live, opts) {
      opts = opts || {};
      const sp = opts.fast ? 0.5 : 1;
      this.setChamberState(total, live, 0);
      this.dim(true);
      if (opts.honor) {
        await this.toast((THEME.COPY && THEME.COPY.forTheFallen) || "FOR THE FALLEN", 820 * sp);
        await this.w(280 * sp);
      }
      const rolls = DICE.synthDice(total, live);
      const layer = this.add.container(0, 0).setDepth(18);
      const cnt = { t: 0, l: 0 };

      // Engraved tally plaques
      const frame = this.add.graphics();
      frame.fillStyle(P.PLATE, 0.96).fillRoundedRect(38, 134, 132, 44, 4).fillRoundedRect(220, 134, 132, 44, 4);
      frame.lineStyle(1, P.BRASS, 0.85).strokeRoundedRect(38, 134, 132, 44, 4).strokeRoundedRect(220, 134, 132, 44, 4);
      layer.add(frame);

      const tT = this.add.text(104, 156, "TOTAL 0", monoStyle(13.5, P.BONE_HEX)).setOrigin(0.5).setResolution(2).setLetterSpacing(1.5);
      const lT = this.add.text(286, 156, "LIVE 0", monoStyle(13.5, P.CRIMSON_HEX)).setOrigin(0.5).setResolution(2).setLetterSpacing(1.5);
      layer.add([tT, lT]);

      const die = (x) => { const g = this.add.graphics(); layer.add(g); return { g, x, y: 276, v: 1 }; };
      const d1 = die(158), d2 = die(232);
      const drawDie = (d) => {
        d.g.clear().fillStyle(P.BONE, 1).lineStyle(1.5, P.BRASS, 1);
        d.g.fillRoundedRect(d.x - 18, d.y - 18, 36, 36, 4).strokeRoundedRect(d.x - 18, d.y - 18, 36, 36, 4);
        const pip = (px, py) => d.g.fillStyle(0x09080a, 1).fillCircle(d.x + px * 9, d.y + py * 9, 3);
        const MAP = {
          1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]],
          4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
          6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
        };
        MAP[d.v].forEach(([px, py]) => pip(px, py));
      };

      for (const [h, l] of rolls) {
        for (let k = 0; k < 4; k++) {
          d1.v = 1 + ((Math.random() * 6) | 0); d2.v = 1 + ((Math.random() * 6) | 0);
          drawDie(d1); drawDie(d2); await this.w(60 * sp);
        }
        d1.v = h; d2.v = l; drawDie(d1); drawDie(d2);
        if (global.AUDIO) global.AUDIO.click(1.1);
        await this.w(150 * sp);
        cnt.t += h; cnt.l += l;
        tT.setText("TOTAL " + cnt.t); lT.setText("LIVE " + cnt.l);
        await this.w(200 * sp);
      }
      tT.setText("TOTAL " + total); lT.setText("LIVE " + live);
      await this.w(260 * sp);

      await this._tw([d1.g, d2.g], { alpha: 0 }, 180 * sp);

      // Sculpted Ceremonial Loading Cylinder
      const lc = this.add.container(CX, CY - 20).setDepth(18); layer.add(lc);
      const lg = this.add.graphics(); lc.add(lg);
      lg.fillStyle(P.ELEVATED, 1).fillCircle(0, 0, 68);
      lg.lineStyle(2, P.BRASS_HI, 0.95).strokeCircle(0, 0, 68);
      lg.lineStyle(1, P.PEWTER, 0.8).strokeCircle(0, 0, 62);
      lg.fillStyle(P.VOID, 1).fillCircle(0, 0, 14);
      lg.lineStyle(1.5, P.BRASS, 0.9).strokeCircle(0, 0, 14);

      const bores = Math.min(Math.max(total, 6), 12);
      const per = Math.max(24, 520 / bores) * sp;
      for (let i = 0; i < bores; i++) {
        const a = -Math.PI / 2 + i * (Math.PI * 2 / bores);
        const col = i < live ? RED : P.BONE;
        lg.fillStyle(col, 0.92).fillCircle(44 * Math.cos(a), 44 * Math.sin(a), 6.5);
        if (global.AUDIO) global.AUDIO.cylinderTick(i);
        await this.w(per);
      }
      await this._tw(lc, { angle: 720 }, 720 * sp, "Cubic.easeOut");
      if (global.AUDIO) global.AUDIO.cylinderLock();
      await this._tw(layer, { alpha: 0 }, 260);
      layer.destroy();
      if (!opts.keepDim) this.dim(false);
    }

    async announceHold(total, live) {
      this.dim(true);
      const msg = total + " ROUNDS · " + live + " LIVE";
      const t = this.add.text(W / 2, 230, "", style(22, P.BONE_HEX)).setOrigin(0.5).setResolution(2).setDepth(19);
      await this.decode(t, msg, 280);
      await this.w(780);
      await this.decodeOut(t, 240);
      this.dim(false);
      t.destroy();
      this.bandNote.setText(msg);
      await this.w(2800);
      if (this.bandNote.text === msg) this.bandNote.setText("");
    }

    /* ================= SCULPTED ENGRAVED THREAD SHEETS (ZERO WIREFRAMES) ================= */
    openThread(opts) {
      this.closeThread();
      opts = opts || {};
      if (global.AUDIO) global.AUDIO.drawer(true);
      const own = [];
      const mk = (o) => { own.push(o); return o; };
      const scrim = mk(this.add.rectangle(W / 2, H / 2, W, H, P.VOID, 0.94).setDepth(21).setInteractive());

      // Engraved header & footer framing rules
      const topG = mk(this.add.graphics().setDepth(21));
      topG.fillStyle(P.STAGE, 0.98).fillRect(0, 0, W, 118);
      topG.lineStyle(1, P.BRASS_DEEP, 0.85).lineBetween(20, 118, W - 20, 118);
      const botG = mk(this.add.graphics().setDepth(21));
      botG.fillStyle(P.STAGE, 0.98).fillRect(0, 738, W, H - 738);
      botG.lineStyle(1, P.BRASS_DEEP, 0.85).lineBetween(20, 738, W - 20, 738);

      const title = mk(this.add.text(W / 2, 74, opts.title || "", style(15, P.BONE_HEX))
        .setOrigin(0.5).setResolution(2).setDepth(22).setLetterSpacing(3));
      this.decode(title, opts.title || "", 180);

      // Footer buttons: BACK (left) & CANCEL/CLOSE (right)
      const backBg = mk(this.add.graphics().setDepth(21));
      const backB = mk(this.add.text(W / 2 - 84, 782, "◂ BACK", monoStyle(11, P.PARCHMENT_H))
        .setOrigin(0.5).setResolution(2).setDepth(22).setAlpha(0.32).setName("tback"));
      backB.setInteractive().on("pointerdown", () => {
        if (!th._act && th.steps && th.onBack) {
          if (global.AUDIO) global.AUDIO.click();
          th.onBack();
        }
      });

      const abort = mk(this.add.text(W / 2 + 84, 782, opts.abortLabel || ((THEME.COPY && THEME.COPY.cancel) || "✕ CANCEL"),
        monoStyle(11, P.PARCHMENT_H)).setOrigin(0.5).setResolution(2).setDepth(22).setName("tabort"));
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
      const clockT = this.add.text(0, 0, "", monoStyle(9, P.BONE_HEX)).setOrigin(0.5).setResolution(2);
      clockC.add([clockG, clockT]);

      const th = {
        steps: 0, cursorY: 132, active: null, own, scrim, abort, arrowWas, _sections: [],
        _clock: { cont: clockC, g: clockG, t: clockT },
        _title: opts.title || "",
      };

      th.list = (key, header, items, fast) => {
        const st = { key, header, items, rows: [], hits: [] };
        backB.setAlpha(th.steps ? 1 : 0.3);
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
          st.headT = mk(this.add.text(W / 2, startY + 8, header, monoStyle(10.5, P.BRASS_HI_H))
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
            dg.lineStyle(1, P.HAIRLINE, 0.9).lineBetween(48, cy, W - 48, cy);
            const hit0 = mk(this.add.rectangle(W / 2, cy, 10, 10, 0xffffff, 0.001).setDepth(22));
            st.rows.push({ t: dg, it }); st.hits.push(hit0);
            return;
          }

          if (it.split) {
            const bg = mk(this.add.graphics().setDepth(22));
            bg.fillStyle(P.PLATE, 0.85).fillRoundedRect(18, cy - rh / 2 + 2, cardW, rh - 4, 3);
            bg.lineStyle(1, P.HAIRLINE, 0.9).strokeRoundedRect(18, cy - rh / 2 + 2, cardW, rh - 4, 3);
            const shortKey = String(it.split[0] || "").length <= 5;
            const l = mk(this.add.text(28, cy, it.split[0], monoStyle(10.5, P.BONE_HEX))
              .setOrigin(0, 0.5).setResolution(2).setDepth(22));
            const rr = shortKey
              ? mk(this.add.text(92, cy, it.split[1], monoStyle(10, P.PARCHMENT_H, { wordWrap: { width: W - 116 } }))
                  .setOrigin(0, 0.5).setResolution(2).setDepth(22))
              : mk(this.add.text(W - 28, cy, it.split[1], monoStyle(10, P.BRASS_HI_H))
                  .setOrigin(1, 0.5).setResolution(2).setDepth(22));
            const hit0 = mk(this.add.rectangle(W / 2, cy, cardW, rh - 4, 0xffffff, 0.001).setDepth(22).setName("trow"));
            st.rows.push({ t: l, it, extra: [bg, rr] }); st.hits.push(hit0);
            return;
          }

          if (it.info) {
            const t = mk(this.add.text(W / 2, cy, it.label || "", monoStyle(10.5, P.PARCHMENT_H, {
              align: "center", wordWrap: { width: W - 48 },
            })).setOrigin(0.5).setResolution(2).setDepth(22));
            const hit0 = mk(this.add.rectangle(W / 2, cy, cardW, rh - 4, 0xffffff, 0.001).setDepth(22));
            st.rows.push({ t, it }); st.hits.push(hit0);
            return;
          }

          // Sculpted Stone Card Row (with optional bespoke Darkmoonfire icon & point/count pill!)
          const extras = [];
          const bg = mk(this.add.graphics().setDepth(22));
          const cardTop = cy - (rh - 6) / 2, ch = rh - 6;
          const borderCol = it.dim ? P.HAIRLINE : (it.bright ? P.BRASS_HI : P.PEWTER_HI);
          const fillCol = it.dim ? P.VOID : (it.bright ? 0x1a1615 : P.ELEVATED);
          bg.fillStyle(fillCol, it.dim ? 0.55 : 0.98).fillRoundedRect(18, cardTop, cardW, ch, 4);
          bg.lineStyle(it.bright ? 1.5 : 1, borderCol, it.dim ? 0.55 : 0.95).strokeRoundedRect(18, cardTop, cardW, ch, 4);
          extras.push(bg);

          // Resolve bespoke Darkmoonfire icon automatically if it.en / it.sp / it.icon provided
          const iconIdx = it.icon != null ? it.icon
            : (it.en && THEME.itemIcon ? THEME.itemIcon(it.en)
              : (it.sp && THEME.itemIcon ? THEME.itemIcon(it.sp) : null));
          const hasIcon = iconIdx != null;
          if (hasIcon) {
            const ic = mk(this.add.image(40, cy, "icons", iconIdx).setScale(1.85).setDepth(23).setAlpha(it.dim ? 0.35 : 1));
            extras.push(ic);
          }

          const textX = hasIcon ? 62 : W / 2;
          const originX = hasIcon ? 0 : 0.5;
          const lblY = it.sub ? (cy - 9) : cy;
          const lblCol = it.dim ? P.CHARCOAL_H : (it.bright ? P.BONE_HEX : P.PARCHMENT_H);
          const t = mk(this.add.text(textX, lblY, it.label || "", style(12, lblCol))
            .setOrigin(originX, 0.5).setResolution(2).setDepth(23).setLetterSpacing(1.4));

          if (it.sub) {
            const subT = mk(this.add.text(textX, cy + 12, it.sub, monoStyle(8.8, it.dim ? P.CHARCOAL_H : P.PARCHMENT_H, {
              align: hasIcon ? "left" : "center",
              wordWrap: { width: hasIcon ? (cardW - 88) : (cardW - 28) },
            })).setOrigin(originX, 0.5).setResolution(2).setDepth(23));
            extras.push(subT);
          }

          // Right-side badge / point pill
          const ptsVal = it.en && THEME.ITEMS[it.en] ? (THEME.ITEMS[it.en].pts + " PTS") : null;
          if (it.badge || ptsVal) {
            const badgeStr = it.badge ? (ptsVal && !String(it.label).includes("PTS") ? (ptsVal + " · " + it.badge) : it.badge) : ptsVal;
            const bt = mk(this.add.text(W - 28, lblY, badgeStr, monoStyle(9.5, it.dim ? P.CHARCOAL_H : P.BRASS_HI_H))
              .setOrigin(1, 0.5).setResolution(2).setDepth(23));
            extras.push(bt);
          }

          const hit = mk(this.add.rectangle(W / 2, cy, cardW, ch, 0xffffff, 0.001).setDepth(24).setName("trow"));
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
          pick.t.setOrigin(0.5, 0.5).setPosition(W / 2, cy).setScale(0.76).setColor(P.BRASS_HI_H)
            .setText("▸ " + (pick.it.label || ""));
        }
        th.steps++; th.active = null;
        th._sections.push(st);
        backB.setAlpha(1);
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
        backB.setAlpha(th.steps ? 1 : 0.3);
        return prev;
      };
      th.home = () => {
        th._kill(th.active); th.active = null;
        while (th._sections.length) { th._kill(th._sections.pop()); th.steps--; }
        backB.setAlpha(0.3);
      };
      th.swap = (key, header, items) => {
        th._kill(th.active); th.active = null;
        return th.list(key, header, items, true);
      };

      th.pickSeat = (kind, ids, note) => new Promise((resolve) => {
        th._picking = true;
        th._pickKind = kind;
        th._pickIds = ids || [];
        own.forEach((o) => { if (o !== botG && o.setVisible) o.setVisible(false); });
        const ribG = mk(this.add.graphics().setDepth(22));
        ribG.fillStyle(P.ELEVATED, 0.96).fillRoundedRect(24, 118, W - 48, 30, 3);
        ribG.lineStyle(1, kind === "shoot" || kind === "flip" || kind === "seize" ? RED : P.BRASS_HI, 0.95)
          .strokeRoundedRect(24, 118, W - 48, 30, 3);
        const ribbon = mk(this.add.text(W / 2, 133, note, monoStyle(10.5, P.BONE_HEX))
          .setOrigin(0.5).setResolution(2).setDepth(23).setLetterSpacing(1));
        const cancel = mk(this.add.text(W / 2, 782, "✕ CANCEL", monoStyle(11.5, P.PARCHMENT_H))
          .setOrigin(0.5).setResolution(2).setDepth(23).setName("tcxl").setInteractive());

        const done = (id) => {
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
        if (kind === "shoot" || kind === "flip") this.setTargets(ids, done);
        else if (kind === "trade") this.seatGlow(ids, true, done);
        else if (kind === "seize") this.seatGlow(ids, true, done, RED);
        else this.setItemTargets(ids, done);
      });

      th.close = () => this.closeThread();
      this._thread = th;
      if (this._bandO) this.setBand(this._bandO);
      return th;
    }

    closeThread() {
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
      this.actionT.setText(text).setColor(danger ? P.CRIMSON_HEX : (on ? P.BONE_HEX : P.ASH_HEX));
      this.actionSubT.setText(sub).setColor(danger ? P.CRIMSON_HEX : (on ? P.BRASS_HI_H : P.CHARCOAL_H));
      this._paintActionHub();
    }

    /* ================= TARGETING BRACKETS & MARCHING ANTS ================= */
    setTargets(ids, onTap) {
      this.clearTargets();
      const B = (this.S || 74) / 2 + 4;
      ids.forEach((id) => {
        const s = this.seats.get(id); if (!s) return;
        const g = this.add.graphics().setDepth(12);
        [[-B, -B, 1, 1], [B, -B, -1, 1], [-B, B, 1, -1], [B, B, -1, -1]].forEach(([dx, dy, sx, sy]) => {
          g.lineStyle(3, RED, 1);
          g.lineBetween(s.x + dx, s.y + dy, s.x + dx + sx * 13, s.y + dy);
          g.lineBetween(s.x + dx, s.y + dy, s.x + dx, s.y + dy + sy * 13);
        });
        const hit = this.add.rectangle(s.x, s.y, B * 2 + 6, B * 2 + 6, 0xffffff, 0.001).setDepth(13).setName("tgt")
          .setInteractive().on("pointerdown", () => { if (global.AUDIO) global.AUDIO.click(); if (onTap) onTap(id); });
        this._brackets.push(g, hit);
      });
    }
    clearTargets() { this._brackets.forEach((o) => o.destroy()); this._brackets = []; }
    setItemTargets(ids, onTap) {
      this.clearTargets();
      const B = (this.S || 74) / 2 + 4;
      ids.forEach((id) => {
        const s = this.seats.get(id); if (!s) return;
        const g = this.add.graphics().setDepth(12);
        [[-B, -B, 1, 1], [B, -B, -1, 1], [-B, B, 1, -1], [B, B, -1, -1]].forEach(([dx, dy, sx, sy]) => {
          g.lineStyle(3, P.BRASS_HI, 1);
          g.lineBetween(s.x + dx, s.y + dy, s.x + dx + sx * 13, s.y + dy);
          g.lineBetween(s.x + dx, s.y + dy, s.x + dx, s.y + dy + sy * 13);
        });
        const tw = this.tweens.add({ targets: g, alpha: 0.3, duration: 480, yoyo: true, repeat: -1 });
        const hit = this.add.rectangle(s.x, s.y, B * 2 + 6, B * 2 + 6, 0xffffff, 0.001).setDepth(13).setName("tgt")
          .setInteractive().on("pointerdown", () => { if (global.AUDIO) global.AUDIO.click(); if (onTap) onTap(id); });
        this._brackets.push({ destroy: () => { tw.remove(); g.destroy(); } }, hit);
      });
    }
    seatGlow(ids, on, onTap, color) {
      this._glows.forEach((o) => { o.ev.remove(); o.g.destroy(); if (o.hit) o.hit.destroy(); });
      this._glows = [];
      if (!on) return;
      const tint = color == null ? P.BRASS_HI : color;
      ids.forEach((id) => {
        const s = this.seats.get(id); if (!s) return;
        const g = this.add.graphics().setDepth(11);
        const HALF = (this.S || 74) / 2 + 4, DASH = 8, GAP = 6, PERIM = 8 * HALF;
        let phase = 0;
        const pt = (d) => {
          d = ((d % PERIM) + PERIM) % PERIM;
          if (d < 2 * HALF) return [s.x - HALF + d, s.y - HALF];
          if (d < 4 * HALF) return [s.x + HALF, s.y - HALF + (d - 2 * HALF)];
          if (d < 6 * HALF) return [s.x + HALF - (d - 4 * HALF), s.y + HALF];
          return [s.x - HALF, s.y + HALF - (d - 6 * HALF)];
        };
        const draw = () => {
          g.clear().lineStyle(2.5, tint, 0.95);
          for (let d = phase; d < phase + PERIM; d += DASH + GAP) {
            g.beginPath();
            const [x0, y0] = pt(d); g.moveTo(x0, y0);
            for (let k = 2; k <= DASH; k += 2) { const [x, y] = pt(d + k); g.lineTo(x, y); }
            g.strokePath();
          }
          phase = (phase + 2) % (DASH + GAP);
        };
        draw();
        const ev = this.time.addEvent({ delay: 75, loop: true, callback: draw });
        let hit = null;
        if (onTap) hit = this.add.rectangle(s.x, s.y, HALF * 2 + 6, HALF * 2 + 6, 0xffffff, 0.001).setDepth(12)
          .setName("tgt").setInteractive().on("pointerdown", () => { if (global.AUDIO) global.AUDIO.click(); onTap(id); });
        this._glows.push({ g, ev, hit });
      });
    }

    async skipBeat(id) {
      await this.dialTo(id, false);
      await this.stampSeat(id, "SKIPPED", false);
    }

    /* ================= DRAMATIC ONE LAST MERCY VICTORY / DEFEAT CINEMA ================= */
    async winnerScene(id, roster, view) {
      if (global.AUDIO) global.AUDIO.riteGong();
      const layer = this.add.container(0, 0).setDepth(24);
      const bg = this.add.rectangle(W / 2, H / 2, W, H, P.VOID, 0.97);
      const beam = this.add.graphics();
      beam.fillStyle(P.BRASS, 0.07).fillRect(85, 0, 220, 560);
      beam.lineStyle(1, P.BRASS_DEEP, 0.6).strokeCircle(W / 2, 310, 124);
      beam.lineStyle(1, P.PEWTER, 0.45).strokeCircle(W / 2, 310, 140);
      // Ornate reliquary frame
      beam.fillStyle(P.STAGE, 1).fillRect(W / 2 - 96, 214, 192, 192);
      beam.lineStyle(2, P.BRASS_HI, 0.95).strokeRect(W / 2 - 96, 214, 192, 192);
      beam.lineStyle(1, P.BONE, 0.45).strokeRect(W / 2 - 102, 208, 204, 204);

      const eyebrow = this.add.text(W / 2, 128, "✦  THE WAGER IS SETTLED  ✦", monoStyle(10, P.BRASS_HI_H))
        .setOrigin(0.5).setResolution(2).setLetterSpacing(2.5);
      // Sacred untinted JJ99 winner portrait
      const face = this.add.image(W / 2, 310, this._faceKey || "faces", this._pmap(id)).setScale(5).setAlpha(0);
      const title = this.add.text(W / 2, 466, (THEME.COPY && THEME.COPY.title) || "ONE LAST MERCY", style(21, P.BONE_HEX))
        .setOrigin(0.5).setResolution(2).setLetterSpacing(4);
      const escG = this.add.graphics();
      escG.fillStyle(P.BONE, 1).fillRoundedRect(W / 2 - 104, 498, 208, 36, 3);
      escG.lineStyle(1.5, P.BRASS, 1).strokeRoundedRect(W / 2 - 104, 498, 208, 36, 3);
      const winnerName = this.add.text(W / 2, 516, THEME.seatName(id, roster), style(16, "#09080a", { strokeThickness: 0 }))
        .setOrigin(0.5).setResolution(2).setLetterSpacing(3);

      const won = view && view.you === id;
      const subStr = won ? "YOU RETURN TO THE LIVING" : "LAST SOUL STANDING · TAP TO CONTINUE";
      const sub = this.add.text(W / 2, 558, subStr, monoStyle(10.5, P.PARCHMENT_H))
        .setOrigin(0.5).setResolution(2).setLetterSpacing(1.5);
      const cred = this.add.text(W / 2, 816, THEME.CREDITS, monoStyle(10, P.ASH_HEX))
        .setOrigin(0.5).setResolution(2).setLetterSpacing(1.2);

      layer.add([bg, beam, eyebrow, face, title, escG, winnerName, sub, cred]);
      layer.setAlpha(0);
      await this._tw(layer, { alpha: 1 }, 340, "Cubic.easeOut");
      await this._tw(face, { alpha: 1 }, 420, "Cubic.easeOut");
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
        const S = this.S || 74;
        return this.toClientRect(s.homeX, s.homeY + 8, S + 34, S + 44);
      }
      if (kind === "chamber_center") {
        const a = this._altarXY || { x: CX, y: CY, r: 54 };
        return this.toClientRect(a.x, a.y, a.r * 2 + 12, a.r * 2 + 12);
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
