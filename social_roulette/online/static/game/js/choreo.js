/* CHOREO — 1-Bit Art Deco Motion Choreography & All-Seeing Eye Command Sequencing.
 * Skippable: CHOREO.skip() resolves waits cleanly and always clears Eye FX via finally.
 * STRICT ZERO-LEAK: Never reacts to anonymous Rites or private notes; twin trade thread
 * fires ONLY on public settled trade/gift events. */
(function (global) {
  "use strict";
  let _skip = false;
  function bind(scene) {
    _skip = false;
    scene.w = (ms) => new Promise((r) => {
      if (_skip || ms <= 0) { r(); return; }
      scene.time.delayedCall(ms, r);
    });
  }
  const nm = (id, roster) => THEME.seatName(id, roster);
  const iname = (en) => THEME.itemName(en);
  const ABYSS = 0x000000, ABYSS_HEX = "#000000";
  const STARK = 0xffffff, STARK_HEX = "#ffffff";
  const CRIMSON = 0xc8102e;
  const DECO = "'DIN Condensed','Arial Narrow','Liberation Sans Narrow','Impact',sans-serif";
  const MONO = "'SFMono-Regular',ui-monospace,'Liberation Mono',Consolas,Menlo,monospace";

  /* ---------- Ceremonial Match Intro (Pure 1-Bit Art Deco) ---------- */
  async function setup(scene, view, roster, announce) {
    bind(scene);
    scene.render(view, roster);
    view.order.forEach((id) => {
      const s = scene.seats.get(id);
      if (s) { s.nameT.setScale(0); s.plateG.setAlpha(0); }
    });
    const counts = {};
    view.players.forEach((p) => { counts[p.team] = (counts[p.team] || 0) + 1; });
    const odd = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    await coinFlip(scene, odd);
    for (const id of view.order) {
      const s = scene.seats.get(id);
      if (!s) continue;
      scene.tweens.add({ targets: s.nameT, scaleX: 1, scaleY: 1, duration: 140, ease: "Back.easeOut" });
      s.plateG.setAlpha(1);
      await scene.w(80);
    }
    if (announce) {
      await scene.chamberLoadBanner(announce.total, announce.live, { fast: false });
    }
    await deal(scene, view);
    await scene.dialTo(view.current, false);
    scene.render(view, roster);
  }

  async function coinFlip(scene, oddTeam) {
    scene.dim(true);
    const tm = THEME.TEAMS[oddTeam] || THEME.TEAMS.RED;
    const isSaint = tm.plate === 0xffffff;
    const layer = scene.add.container(0, 0).setDepth(18);

    const eye = scene.add.text(SCENE.W / 2, 198, "THE ANGEL DEALS THE SIDES", {
      fontFamily: MONO, fontSize: "10px", color: STARK_HEX, fontStyle: "bold",
    }).setOrigin(0.5).setResolution(2).setLetterSpacing(2.5);
    const cap = scene.add.text(SCENE.W / 2, 236, (THEME.COPY && THEME.COPY.oddSoul) || "THE ODD SOUL", {
      fontFamily: DECO, fontSize: "26px", color: STARK_HEX, fontStyle: "bold",
    }).setOrigin(0.5).setResolution(2).setLetterSpacing(4);

    // Crisp 1-Bit Art Deco Stepped Medallion Coin
    const coinC = scene.add.container(SCENE.W / 2, 354);
    const coinG = scene.add.graphics();
    const drawCoin = (lightFace) => {
      coinG.clear();
      const fill = lightFace ? STARK : ABYSS;
      const ink = lightFace ? ABYSS : STARK;
      coinG.fillStyle(fill, 1).fillRect(-46, -46, 92, 92);
      coinG.lineStyle(2, STARK, 1).strokeRect(-46, -46, 92, 92);
      coinG.lineStyle(1, ink, 1).strokeRect(-40, -40, 80, 80);
      // 8 cardinal & diagonal stepped rays
      coinG.lineStyle(2, ink, 1);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        coinG.lineBetween(Math.round(Math.cos(a) * 14), Math.round(Math.sin(a) * 14),
          Math.round(Math.cos(a) * 30), Math.round(Math.sin(a) * 30));
      }
      coinG.fillStyle(ink, 1).fillRect(-6, -6, 12, 12);
    };
    drawCoin(true);
    coinC.add(coinG);
    layer.add([eye, cap, coinC]);

    await scene.decode(cap, (THEME.COPY && THEME.COPY.oddSoul) || "THE ODD SOUL", 200);
    for (let k = 0; k < 5; k++) {
      if (global.AUDIO) global.AUDIO.cylinderTick(k);
      await new Promise((r) => scene.tweens.add({
        targets: coinC, scaleX: 0.08, duration: 75, yoyo: true,
        onYoyo: () => drawCoin(k % 2 === 0), onComplete: r,
      }));
    }
    drawCoin(isSaint);
    if (global.AUDIO) global.AUDIO.cylinderLock();

    // Result Escutcheon Plaque (pure 1-bit polarity)
    const plaque = scene.add.graphics();
    plaque.fillStyle(isSaint ? STARK : ABYSS, 1).fillRect(SCENE.W / 2 - 108, 446, 216, 38);
    plaque.lineStyle(2, STARK, 1).strokeRect(SCENE.W / 2 - 108, 446, 216, 38);
    const resT = scene.add.text(SCENE.W / 2, 465, tm.name + " +1 SOUL", {
      fontFamily: DECO, fontSize: "20px", color: isSaint ? ABYSS_HEX : STARK_HEX, fontStyle: "bold",
    }).setOrigin(0.5).setResolution(2).setLetterSpacing(3);
    layer.add([plaque, resT]);
    await scene.decode(resT, tm.name + " +1 SOUL", 200);
    await scene.w(860);
    layer.destroy();
    scene.dim(false);
  }

  async function quickTumble(scene, x, y) {
    const t = scene.add.text(x, y - 48, "", { fontFamily: MONO, fontSize: "18px", color: STARK_HEX, fontStyle: "bold" })
      .setOrigin(0.5).setResolution(2).setDepth(15);
    for (let k = 0; k < 3; k++) { t.setText("⚀⚁⚂⚃⚄⚅"[(Math.random() * 6) | 0]); await scene.w(50); }
    t.destroy();
  }

  async function deal(scene, view) {
    const c = scene.eyeXY();
    for (const id of view.order) {
      const p = view.players.find((q) => q.id === id);
      if (!p || !p.alive) continue;
      await quickTumble(scene, scene.seatXY(id).x, scene.seatXY(id).y);
      if (id === view.you) {
        for (const [en, cnt] of Object.entries(view.your_hand || {}))
          for (let k = 0; k < cnt; k++)
            scene.iconFly(THEME.ITEMS[en].icon, c, scene.kitXY(), iname(en)), await scene.w(220);
      } else {
        for (let k = 0; k < 3; k++) scene.cardBack(c, id);
        await scene.w(180);
      }
    }
    await scene.w(360);
  }

  /* ---------- Live Combat & Ritual Cascade ---------- */
  async function play(scene, events, prev, view, roster) {
    bind(scene);
    let sawElim = false, lastBeer = null;
    const work = {};
    if (prev && prev.players) prev.players.forEach((p) => {
      work[p.id] = Object.assign({}, p, { immune_from: (p.immune_from || []).slice() });
    });
    const ctx = prev ? { teams_active: prev.teams_active, current: view.current, winner: view.winner } : view;
    const paint = (id) => { if (work[id]) scene.paintSeat(work[id], ctx, roster, true); };

    try {
      for (const e of events || []) {
        if (e.type === "announce") {
          await scene.chamberLoadBanner(e.total, e.live, { fast: false });
        } else if (e.type === "reload") {
          await scene.chamberLoadBanner(e.total, e.live, { fast: true, honor: sawElim });
          if (lastBeer != null && lastBeer === view.current && view.winner == null)
            await scene.toast("STILL YOUR SHOT", 1300);
        } else if (e.type === "shot") {
          await scene.dialTo(e.actor, true);
          if (global.AUDIO) global.AUDIO.click(0.85);
          await scene.w(240); // anticipation tension hold
          if (e.bullet === "LIVE") {
            const dmg = e.damage || 1;
            if (global.AUDIO) global.AUDIO.liveBang(dmg > 1);
            const beamP = scene.eyeBeam(e.target, { color: CRIMSON, width: dmg > 1 ? 3 : 2, holdMs: 220 });
            scene.flashShot("LIVE");
            await scene.hitStop(65);
            scene.shake(dmg > 1);
            scene.seatRecoil(e.target, e.actor, 9);
            scene.pipShatter(e.target, dmg);
            if (global.AUDIO) global.AUDIO.graceShatter(dmg);
            scene.floatText(e.target, "−" + dmg, true);
            if (work[e.target]) {
              work[e.target].cover = Math.max(0, work[e.target].cover - dmg);
              paint(e.target);
            }
            await beamP;
            await scene.w(680);
          } else {
            if (global.AUDIO) global.AUDIO.blankClick();
            const beamP = scene.eyeBeam(e.target, { color: STARK, width: 2, holdMs: 180 });
            scene.flashShot("BLANK");
            scene.seatRecoil(e.target, e.actor, 4);
            scene.floatText(e.actor, "CLICK", false);
            await beamP;
            await scene.w(540);
            if (e.actor === e.target && view.bonus && view.current === e.actor && view.winner == null) {
              if (global.AUDIO) global.AUDIO.tutorialReward(false);
              await scene.toast("CLICK · BONUS TURN — " + nm(e.actor, roster), 1300);
            }
          }
          scene.setPoisonChip(false); lastBeer = null;
        } else if (e.type === "elimination") {
          sawElim = true;
          if (work[e.target]) { work[e.target].alive = false; work[e.target].cover = 0; }
          Object.values(work).forEach((w) => {
            w.immune_from = w.immune_from.filter((c) => c !== e.target);
          });
          await deathBeat(scene, e.target, roster);
          Object.values(work).forEach((w) => { if (w.alive) paint(w.id); });
        } else if (e.type === "item") {
          if (e.item === "MAGNET") lastBeer = e.actor;
          await scene.dialTo(e.actor);
          if (global.AUDIO) global.AUDIO.relicShimmer(e.item);
          if (e.item === "SHAKEDOWN" && work[e.target] != null) {
            work[e.target].shaken = true; paint(e.target);
          } else if (e.item === "TERMS" && work[e.target] != null) {
            work[e.target].immune_from.push(e.actor); paint(e.target);
          } else if (e.item === "PASSPORT" && work[e.actor] != null) {
            work[e.actor].cover = Math.min(work[e.actor].cover + 1, THEME.MAX_COVER);
            paint(e.actor);
          }
          await itemBeat(scene, e, view, roster);
        } else if (e.type === "flip") {
          await scene.dialTo(e.actor);
          if (global.AUDIO) global.AUDIO.riteGong();
          const fp = view.players.find((q) => q.id === e.target);
          if (fp && work[e.target]) work[e.target].team = fp.team;
          await flipBeat(scene, e, view, roster);
        } else if (e.type === "fine") {
          await scene.dialTo(e.actor);
          await scene.eyeBeam(e.actor, { color: STARK, width: 2, holdMs: 160 });
          await scene.stampSeat(e.actor, "FINED", false);
          await scene.crumbleCard(e.actor);
        } else if (e.type === "draw") {
          await drawBeat(scene, e, view, roster);
        } else if (e.type === "tick") {
          if (global.AUDIO) global.AUDIO.graceShatter(1);
          await scene.eyeBeam(e.target, { color: CRIMSON, width: 2, holdMs: 180 });
          scene.floatText(e.target, (THEME.COPY && THEME.COPY.venomTick) || "−1 VENOM", true);
          scene.seatRecoil(e.target, null, 7);
          if (work[e.target]) {
            work[e.target].cover = Math.max(0, work[e.target].cover - (e.damage || 1));
            work[e.target].poisoned = false;
            paint(e.target);
          }
          await scene.w(660);
        } else if (e.type === "tax") {
          await scene.dialTo(e.actor);
          await scene.eyeBeam(e.actor, { color: STARK, width: 2, holdMs: 160 });
          await scene.toast(e.tier === 6 ? nm(e.actor, roster) + " PAID THE TOLL"
            : e.tier === 4 ? nm(e.actor, roster) + " PAID FOR SILENCE"
            : nm(e.actor, roster) + " SKIPPED THE TOLL", 1300);
        } else if (e.type === "skip") {
          if (work[e.target]) { work[e.target].shaken = false; paint(e.target); }
          await scene.eyeBeam(e.target, { color: STARK, width: 2, holdMs: 160 });
          await scene.skipBeat(e.target, roster);
        } else if (e.type === "trade" || e.type === "gift") {
          await scene.dialTo(e.actor);
          await tradeBeat(scene, e, prev, view, roster);
        } else if (e.type === "searched") {
          // ZERO Eye reaction on private INQUEST victim note!
          await scene.toast(e.taken
            ? "SEARCHED — YOUR " + (THEME.ITEMS[e.taken] || THEME.SPECIALS[e.taken] || { name: e.taken }).name + " IS GONE"
            : "YOUR RELICS WERE SEARCHED", 1800);
        } else if (e.type === "trade_private") {
          // ZERO Eye reaction on private trade decline/cancel!
          await scene.toast(e.kind === "cancelled"
            ? "TRADE VOID — MISSING RELICS" : "OFFER DECLINED", 1600);
        }
        await scene.w(220);
      }

      if (prev && prev.teams_active && !view.teams_active && view.winner == null) {
        await scene.toast((THEME.COPY && THEME.COPY.dissolved) || "NO SIDES LEFT · FREE FOR ALL", 2000);
        scene.equalizePlates();
      }
      for (const en of Object.keys(THEME.ITEMS)) {
        const was = prev ? (prev.use_counts || {})[en] || 0 : 0;
        const now = (view.use_counts || {})[en] || 0;
        if (now >= view.use_limit && was < view.use_limit)
          await scene.toast(iname(en) + " SEALED — TABLE LIMIT", 1400);
      }
      if (view.extra_turn && view.winner == null)
        await scene.toast("EXTRA TURN · " + nm(view.current, roster), 1300);
    } finally {
      scene.clearEyeFx(); // W3-02 P1-6: never leave frozen beam or crimson pupil on CHOREO.skip()
    }
    scene.render(view, roster);
    if (view.winner != null) await scene.winnerScene(view.winner, roster, view);
  }

  async function deathBeat(scene, id, roster) {
    const s = scene.seats.get(id); if (!s) return;
    if (global.AUDIO) global.AUDIO.riteGong();
    await scene.eyeBeam(id, { color: CRIMSON, width: 3, holdMs: 240 });
    s.frameG.clear(); s.haloG.clear(); s.broken.setVisible(true);
    s.face.setAlpha(1);
    if (s.deadMaskG) s.deadMaskG.setVisible(true);
    scene.clearSticks(id);
    scene.repaintPlate(s, s.nameT.text, "dead");
    scene.setChips(s, { alive: false }, roster);
    await scene.stampSeat(id, (THEME.COPY && THEME.COPY.deadStamp) || "CLAIMED", true);
    await scene.w(320);
  }

  async function itemBeat(scene, e, view, roster) {
    const who = nm(e.actor, roster), it = e.item;
    const icon = THEME.ITEMS[it] ? THEME.ITEMS[it].icon : 0;
    const eyePt = scene.eyeXY();
    if (it === "PASSPORT") {
      await scene.eyeBeam(e.actor, { color: STARK, width: 2, holdMs: 180 });
      if (e.actor === view.you) await scene.iconFly(icon, scene.kitXY(), e.actor);
      scene.floatText(e.actor, (THEME.COPY && THEME.COPY.gracePlus) || "+1 GRACE", false);
      await scene.w(540);
    } else if (it === "GEIGER") {
      // Strictly neutral #FFFFFF regardless of private scan result
      await scene.iconFly(icon, e.actor, eyePt);
      await scene.eyePulse("neutral");
      await scene.toast(who + " READ AN OMEN", 1200);
    } else if (it === "POISON") {
      scene.setPoisonChip(true);
      await scene.eyePulse("crimson");
      await scene.toast(who + " · " + ((THEME.COPY && THEME.COPY.venomArmed) || "VENOM ARMED"), 1300);
    } else if (it === "MAGNET") {
      // Strictly neutral #FFFFFF regardless of LIVE/BLANK ejected bullet
      await scene.eyePulse("neutral");
      await scene.bulletEject();
      await scene.toast(e.you && e.you.ejected
        ? "PURGED · " + e.you.ejected + " — ONLY YOU SAW IT"
        : "ROUND PURGED", 1300);
    } else if (it === "SHAKEDOWN") {
      // W3-02 P0-3: Non-lethal TOLL beam MUST be pure #FFFFFF (never crimson!)
      await scene.eyeBeam(e.target, { color: STARK, width: 2, holdMs: 180 });
      await scene.iconFly(icon, e.actor, e.target);
      await scene.toast(nm(e.target, roster) + " MARKED FOR A TOLL", 1250);
    } else if (it === "TERMS") {
      await scene.eyeBeam(e.target, { color: STARK, width: 2, holdMs: 180 });
      await scene.iconFly(icon, e.actor, e.target);
      await scene.toast(who + " SWORN " + nm(e.target, roster), 1300);
    }
  }

  async function flipBeat(scene, e, view, roster) {
    await scene.eyeBeam(e.target, { color: STARK, width: 2, holdMs: 220 });
    const s = scene.seats.get(e.target);
    const p = view.players.find((q) => q.id === e.target);
    if (s && p && view.teams_active) {
      const tm = THEME.TEAMS[p.team] || THEME.TEAMS.RED;
      s.side = tm.plate === 0xffffff ? "SAINT" : "SINNER";
      scene.repaintPlate(s, s.nameT.text, tm.plate === 0xffffff ? "box" : "rules");
      scene._drawReliquaryFrame(s);
      scene.tweens.add({ targets: s.nameT, scaleX: { from: 0, to: 1 }, duration: 220 });
    }
    await scene.toast(e.actor === e.target
      ? nm(e.actor, roster) + " SWITCHED SIDES"
      : nm(e.actor, roster) + " CONVERTED " + nm(e.target, roster), 1450);
  }

  async function drawBeat(scene, e, view, roster) {
    const eyePt = scene.eyeXY();
    if (e.you) {
      const recv = {};
      (e.you.received || []).forEach((n) => { recv[n] = (recv[n] || 0) + 1; });
      for (const n of e.you.attempted || []) {
        const icon = THEME.itemIcon ? THEME.itemIcon(n) : 0;
        if ((recv[n] || 0) > 0) {
          recv[n]--;
          await scene.iconFly(icon, eyePt, scene.kitXY(), iname(n));
        } else {
          const k = scene.kitXY();
          await scene.iconFly(icon, eyePt, { x: k.x - 40, y: k.y - 40 });
          scene.floatAt({ x: k.x - 40, y: k.y - 50 }, "FULL", false);
          await scene.w(280);
        }
      }
    } else {
      view.players.filter((p) => p.alive && p.id !== view.you)
        .forEach((p) => scene.cardBack(eyePt, p.id));
      await scene.toast((THEME.COPY && THEME.COPY.refill) || "REFILL", 1000);
    }
  }

  async function tradeBeat(scene, e, prev, view, roster) {
    // Twin crisp #FFFFFF Art Deco pixel thread — ONLY on public settled trade/gift!
    await scene.eyeTwinThread(e.actor, e.target, { holdMs: 380 });
    const parties = view.you === e.actor || view.you === e.target;
    if (e.items && parties) {
      for (const n of e.items.give || [])
        await scene.iconFly(THEME.itemIcon(n), e.actor, e.target, iname(n));
      for (const n of e.items.want || [])
        await scene.iconFly(THEME.itemIcon(n), e.target, e.actor, iname(n));
    } else if (e.type === "gift" && parties && view.you === e.target && prev) {
      await scene.cardBack(e.actor, e.target);
      for (const [n, c] of Object.entries(view.your_hand || {})) {
        const gained = c - ((prev.your_hand || {})[n] || 0);
        for (let k = 0; k < gained; k++)
          await scene.iconFly(THEME.itemIcon(n), e.actor, scene.kitXY(), iname(n));
      }
    } else {
      await scene.cardBack(e.actor, e.target);
      if (e.type === "trade") await scene.cardBack(e.target, e.actor);
    }
    await scene.toast(e.type === "gift"
      ? nm(e.actor, roster) + " GIFTED " + nm(e.target, roster)
      : nm(e.actor, roster) + " AND " + nm(e.target, roster) + " TRADED", 1300);
  }

  const CHOREO = { setup, play, skip: () => { _skip = true; } };
  global.CHOREO = CHOREO;
  if (typeof module !== "undefined" && module.exports) module.exports = CHOREO;
})(typeof window !== "undefined" ? window : globalThis);
