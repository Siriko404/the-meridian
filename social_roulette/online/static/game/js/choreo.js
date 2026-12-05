/* CHOREO — AAA Motion Choreography & Audio-Synced Combat/Ritual Sequencing.
 * Skippable: CHOREO.skip() resolves waits cleanly; zero 0011 binary noise. */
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
  const P = (global.THEME && global.THEME.PALETTE) || {
    BONE: 0xede6d6, BONE_HEX: "#ede6d6", PLATE: 0x0e0c0f,
    PARCHMENT_H: "#bfb49e", BRASS: 0x9a7e48, BRASS_HI: 0xc8ab6c,
  };
  const SERIF = "'Palatino Linotype','Book Antiqua',Palatino,Georgia,'Times New Roman',serif";
  const MONO = "'SFMono-Regular',ui-monospace,Consolas,Menlo,monospace";

  /* ---------- Ceremonial Match Intro (Zero 0011 binary noise!) ---------- */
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
      scene.tweens.add({ targets: s.nameT, scaleX: 1, scaleY: 1, duration: 150, ease: "Back.easeOut" });
      scene.tweens.add({ targets: s.plateG, alpha: 1, duration: 180 });
      await scene.w(90);
    }
    if (announce) {
      await scene.diceCeremony(announce.total, announce.live, { keepDim: true });
      await scene.announceHold(announce.total, announce.live);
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

    const eye = scene.add.text(SCENE.W / 2, 198, "✦  THE ANGEL DEALS THE SIDES  ✦", {
      fontFamily: MONO, fontSize: "10px", color: P.PARCHMENT_H, fontStyle: "bold",
    }).setOrigin(0.5).setResolution(2).setLetterSpacing(2);
    const cap = scene.add.text(SCENE.W / 2, 236, (THEME.COPY && THEME.COPY.oddSoul) || "THE ODD SOUL", {
      fontFamily: SERIF, fontSize: "24px", color: P.BONE_HEX, fontStyle: "bold",
    }).setOrigin(0.5).setResolution(2).setLetterSpacing(4);

    // Sculpted Liturgical Medallion Coin (NO raw flat circle!)
    const coinC = scene.add.container(SCENE.W / 2, 354);
    const coinG = scene.add.graphics();
    const drawCoin = (lightFace) => {
      coinG.clear();
      coinG.fillStyle(lightFace ? P.BONE : P.PLATE, 1).fillCircle(0, 0, 52);
      coinG.lineStyle(2.5, P.BRASS_HI, 1).strokeCircle(0, 0, 52);
      coinG.lineStyle(1, lightFace ? P.BRASS : P.PEWTER_HI, 0.85).strokeCircle(0, 0, 44);
      // Engraved sunburst / crescent emblem
      coinG.lineStyle(1.5, lightFace ? 0x09080a : P.BONE, 0.85);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        coinG.lineBetween(Math.cos(a) * 14, Math.sin(a) * 14, Math.cos(a) * 28, Math.sin(a) * 28);
      }
      coinG.fillStyle(lightFace ? 0x09080a : P.BRASS_HI, 0.95).fillCircle(0, 0, 7);
    };
    drawCoin(true);
    coinC.add(coinG);
    layer.add([eye, cap, coinC]);

    await scene.decode(cap, (THEME.COPY && THEME.COPY.oddSoul) || "THE ODD SOUL", 240);
    for (let k = 0; k < 5; k++) {
      if (global.AUDIO) global.AUDIO.cylinderTick(k);
      await new Promise((r) => scene.tweens.add({
        targets: coinC, scaleX: 0.08, duration: 80, yoyo: true,
        onYoyo: () => drawCoin(k % 2 === 0), onComplete: r,
      }));
    }
    drawCoin(isSaint);
    if (global.AUDIO) global.AUDIO.cylinderLock();

    // Shockwave ring on coin settle
    const wave = scene.add.circle(SCENE.W / 2, 354, 52, 0, 0).setStrokeStyle(1.5, P.BRASS_HI, 0.9).setDepth(18);
    scene.tweens.add({ targets: wave, scale: 2.1, alpha: 0, duration: 380, ease: "Expo.easeOut", onComplete: () => wave.destroy() });

    // Result Escutcheon Plaque
    const plaque = scene.add.graphics();
    plaque.fillStyle(isSaint ? P.BONE : P.PLATE, 1).fillRoundedRect(SCENE.W / 2 - 108, 446, 216, 38, 3);
    plaque.lineStyle(1.5, P.BRASS_HI, 0.95).strokeRoundedRect(SCENE.W / 2 - 108, 446, 216, 38, 3);
    const resT = scene.add.text(SCENE.W / 2, 465, tm.name + " +1 SOUL", {
      fontFamily: SERIF, fontSize: "18px", color: isSaint ? "#09080a" : P.BONE_HEX, fontStyle: "bold",
    }).setOrigin(0.5).setResolution(2).setLetterSpacing(2.5);
    layer.add([plaque, resT]);
    await scene.decode(resT, tm.name + " +1 SOUL", 240);
    await scene.w(920);
    await scene._tw(layer, { alpha: 0 }, 260);
    layer.destroy();
    scene.dim(false);
  }

  async function quickTumble(scene, x, y) {
    const t = scene.add.text(x, y - 48, "", { fontFamily: MONO, fontSize: "18px", color: P.BONE_HEX, fontStyle: "bold" })
      .setOrigin(0.5).setResolution(2).setDepth(15);
    for (let k = 0; k < 3; k++) { t.setText("⚀⚁⚂⚃⚄⚅"[(Math.random() * 6) | 0]); await scene.w(55); }
    t.destroy();
  }

  async function deal(scene, view) {
    const c = { x: SCENE.CX, y: (scene._altarXY && scene._altarXY.y) || SCENE.CY };
    for (const id of view.order) {
      const p = view.players.find((q) => q.id === id);
      if (!p || !p.alive) continue;
      await quickTumble(scene, scene.seatXY(id).x, scene.seatXY(id).y);
      if (id === view.you) {
        for (const [en, cnt] of Object.entries(view.your_hand || {}))
          for (let k = 0; k < cnt; k++)
            scene.iconFly(THEME.ITEMS[en].icon, c, scene.kitXY(), iname(en)), await scene.w(240);
      } else {
        for (let k = 0; k < 3; k++) scene.cardBack(c, id);
        await scene.w(200);
      }
    }
    await scene.w(420);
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

    for (const e of events || []) {
      if (e.type === "announce") {
        await scene.diceCeremony(e.total, e.live, { keepDim: true });
        await scene.announceHold(e.total, e.live);
      } else if (e.type === "reload") {
        await scene.diceCeremony(e.total, e.live, { fast: true, honor: sawElim, keepDim: true });
        await scene.announceHold(e.total, e.live);
        if (lastBeer != null && lastBeer === view.current && view.winner == null)
          await scene.toast("STILL YOUR SHOT", 1300);
      } else if (e.type === "shot") {
        await scene.dialTo(e.actor, true);
        if (global.AUDIO) global.AUDIO.click(0.85);
        await scene.w(280); // anticipation tension hold
        scene.advanceChamberSpent();
        if (e.bullet === "LIVE") {
          const dmg = e.damage || 1;
          if (global.AUDIO) global.AUDIO.liveBang(dmg > 1);
          scene.flashShot("LIVE");
          await scene.hitStop(65); // crisp AAA hit-stop freeze
          scene.shake(dmg > 1);
          scene.seatRecoil(e.target, e.actor);
          scene.pipShatter(e.target, dmg);
          if (global.AUDIO) global.AUDIO.graceShatter(dmg);
          scene.floatText(e.target, "−" + dmg, true);
          if (work[e.target]) {
            work[e.target].cover = Math.max(0, work[e.target].cover - dmg);
            paint(e.target);
          }
          await scene.w(820);
        } else {
          if (global.AUDIO) global.AUDIO.blankClick();
          if (scene.center) {
            scene.tweens.add({ targets: scene.center, angle: "+=4", yoyo: true, repeat: 2, duration: 38 });
          }
          scene.floatText(e.actor, "CLICK", false);
          await scene.w(660);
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
        await scene.stampSeat(e.actor, "FINED", false);
        await scene.crumbleCard(e.actor);
      } else if (e.type === "draw") {
        await drawBeat(scene, e, view, roster);
      } else if (e.type === "tick") {
        if (global.AUDIO) global.AUDIO.graceShatter(1);
        scene.floatText(e.target, (THEME.COPY && THEME.COPY.venomTick) || "−1 VENOM", true);
        scene.seatRecoil(e.target);
        if (work[e.target]) {
          work[e.target].cover = Math.max(0, work[e.target].cover - (e.damage || 1));
          work[e.target].poisoned = false;
          paint(e.target);
        }
        await scene.w(780);
      } else if (e.type === "tax") {
        await scene.dialTo(e.actor);
        await scene.toast(e.tier === 6 ? nm(e.actor, roster) + " PAID THE TOLL"
          : e.tier === 4 ? nm(e.actor, roster) + " PAID FOR SILENCE"
          : nm(e.actor, roster) + " SKIPPED THE TOLL", 1300);
      } else if (e.type === "skip") {
        if (work[e.target]) { work[e.target].shaken = false; paint(e.target); }
        await scene.skipBeat(e.target, roster);
      } else if (e.type === "trade" || e.type === "gift") {
        await scene.dialTo(e.actor);
        await tradeBeat(scene, e, prev, view, roster);
      } else if (e.type === "searched") {
        await scene.toast(e.taken
          ? "SEARCHED — YOUR " + (THEME.ITEMS[e.taken] || THEME.SPECIALS[e.taken] || { name: e.taken }).name + " IS GONE"
          : "YOUR RELICS WERE SEARCHED", 1800);
      } else if (e.type === "trade_private") {
        await scene.toast(e.kind === "cancelled"
          ? "TRADE VOID — MISSING RELICS" : "OFFER DECLINED", 1600);
      }
      await scene.w(240);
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
    scene.render(view, roster);
    if (view.winner != null) await scene.winnerScene(view.winner, roster, view);
  }

  async function deathBeat(scene, id, roster) {
    const s = scene.seats.get(id); if (!s) return;
    if (global.AUDIO) global.AUDIO.riteGong();
    s.frameG.clear(); s.haloG.clear(); s.broken.setVisible(true);
    scene.tweens.add({ targets: s.face, alpha: 0.32, duration: 550 });
    scene.clearSticks(id);
    scene.repaintPlate(s, s.nameT.text, "dead");
    scene.setChips(s, { alive: false }, roster);
    await scene.stampSeat(id, (THEME.COPY && THEME.COPY.deadStamp) || "CLAIMED", true);
    await scene.w(360);
  }

  async function itemBeat(scene, e, view, roster) {
    const who = nm(e.actor, roster), it = e.item;
    const icon = THEME.ITEMS[it] ? THEME.ITEMS[it].icon : 0;
    const altarPt = { x: SCENE.CX, y: (scene._altarXY && scene._altarXY.y) || SCENE.CY };
    if (it === "PASSPORT") {
      if (e.actor === view.you) await scene.iconFly(icon, scene.kitXY(), e.actor);
      scene.floatText(e.actor, (THEME.COPY && THEME.COPY.gracePlus) || "+1 GRACE", false);
      await scene.w(600);
    } else if (it === "GEIGER") {
      await scene.iconFly(icon, e.actor, altarPt);
      scene.flashShot("BLANK");
      await scene.toast(who + " READ AN OMEN", 1200);
    } else if (it === "POISON") {
      scene.setPoisonChip(true);
      await scene.toast(who + " · " + ((THEME.COPY && THEME.COPY.venomArmed) || "VENOM ARMED"), 1300);
    } else if (it === "MAGNET") {
      await scene.bulletEject();
      await scene.toast(e.you && e.you.ejected
        ? "PURGED · " + e.you.ejected + " — ONLY YOU SAW IT"
        : "ROUND PURGED", 1300);
    } else if (it === "SHAKEDOWN") {
      await scene.iconFly(icon, e.actor, e.target);
      await scene.toast(nm(e.target, roster) + " MARKED FOR A TOLL", 1250);
    } else if (it === "TERMS") {
      await scene.iconFly(icon, e.actor, e.target);
      await scene.toast(who + " SWORN " + nm(e.target, roster), 1300);
    }
  }

  async function flipBeat(scene, e, view, roster) {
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
    const altarPt = { x: SCENE.CX, y: (scene._altarXY && scene._altarXY.y) || SCENE.CY };
    if (e.you) {
      const recv = {};
      (e.you.received || []).forEach((n) => { recv[n] = (recv[n] || 0) + 1; });
      for (const n of e.you.attempted || []) {
        const icon = THEME.itemIcon ? THEME.itemIcon(n) : 0;
        if ((recv[n] || 0) > 0) {
          recv[n]--;
          await scene.iconFly(icon, altarPt, scene.kitXY(), iname(n));
        } else {
          const k = scene.kitXY();
          await scene.iconFly(icon, altarPt, { x: k.x - 40, y: k.y - 40 });
          scene.floatAt({ x: k.x - 40, y: k.y - 50 }, "FULL", false);
          await scene.w(300);
        }
      }
    } else {
      view.players.filter((p) => p.alive && p.id !== view.you)
        .forEach((p) => scene.cardBack(altarPt, p.id));
      await scene.toast((THEME.COPY && THEME.COPY.refill) || "REFILL", 1000);
    }
  }

  async function tradeBeat(scene, e, prev, view, roster) {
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
