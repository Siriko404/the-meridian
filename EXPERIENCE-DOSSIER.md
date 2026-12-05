# EXPERIENCE-DOSSIER — the-meridian (One Last Mercy)

## Infra & ExAgent Pitfalls
- **NEVER open ExAgent Chrome profiles with Playwright `launchPersistentContext`:** Playwright injects mock/basic keychain flags; Chromium treats `v11` `gnome-libsecret` cookies unreadable and nukes auth cookies (`p-gemini-7` wiped 2026-12-05). Always inspect profiles read-only via SQLite or use ExAgent `chrome.json` (`--password-store=gnome-libsecret`).
- **Split heavy Gemini Task calls by Unix boundary:** Packing 22 mechanics fixes + full tutorial + Chromium E2E into 1 call exceeded turn budget after 95m (`meridian-a9447e04f5` marked Complete without attaching ZIP). Split cleanly: 3A pure Python mechanics/tests (~15-20m) -> 3B tutorial -> 4 final visual/feel polish.
- **Playwright `wait_for_function` + virtual clock:** `capture.html` overrides `requestAnimationFrame` and calls `__pump.stop()`. Playwright defaults to `polling="raf"` -> hangs forever. ALWAYS pass `polling=100` and set `__capDone` before `__pump.stop()`.
- **`ProcessPoolExecutor` + Playwright on Linux:** Default `fork` after parent `sync_playwright()` deadlocks children. ALWAYS use `mp_context=multiprocessing.get_context("spawn")`.
- **Direct `colab` CLI fallback:** When `vmnow up` SSH readiness times out, `colab new -s <name> --high-mem` + `upload`/`exec`/`download` + `trap 'colab stop' EXIT` runs 8-core parallel capture in ~2.5m cleanly.
- **`scene.js` single-build guard:** `render()` only calls `layout(order)` when `!this.built`. Multi-player-count capture scenarios (`8p`/`12p`) MUST skip pre-rendering 5p `BASE()`.
- **Render free tier ephemeral disk:** `data/` (`profiles.jsonl`, `sessions/*.jsonl`) wipes every redeploy. Zero-friction client `localStorage` + transparent server re-registration prevents post-redeploy `"mark not found"` lockout.

## QA Blind Spots Closed
- **Call #1 (29 defects -> 22 fixes, 79 QA invariants + 11 self-attack gaps):** `/session/{code}/record` leaked raw `pid` credentials; `/ws` `join` lacked rate-limit; mutual-annihilation poison left `winner=None` zombie loop; `hold` lacked mutation guards & caused 0ms `_deadline` CPU spin; `HANDLER` leaked via eager `special_counts` + crashed on `Flip`; `CHAMBER_CAP_MULT=2` collapsed `n=3,4` to 0 variance; `cheapest_payment` sorted descending (`reverse=True`); 5p 3v2 majority won 91.5%; `AIMING_S` lacked `_grace()`.
- **Call #2 (34 visual/UX defects, 20->0 geometry violations, 26 QA invariants + 5 self-attack gaps):** 12p board collisions (`V8->V0`), `dragnet_12p`/`ledger_live` split overlaps, thread lock-in mid-tween collisions, scrim bleed (`0.88->0.96`), winner-face UV edge-bleed (`faces_clean` 1px gutter), `/favicon.ico` 404, 12p lobby overflow, uncloseable chat sheet.
