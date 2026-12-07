/* ============================================================================
 * One Last Mercy — Phase 2B In-Game Menu & Ritual-Dossier Engine (`sheets_v2.js`)
 * Build: meridian-782f2dc67d | Zero-Dependency UMD/IIFE + CommonJS Bundle
 * Exposes: `window.OLMSheetsV2` (browser) & `module.exports` (CommonJS)
 *
 * Includes all 7 menu families:
 *   1. RELICS & RITES OF THE ANGEL (The Sanctum)
 *   2. EXCHANGE DESK (Compose / Outgoing / Incoming / Bluff)
 *   3. THE LEDGER (Open Editorial Chronicle + Vault & Table Limits)
 *   4. YOUR MOVE (Action Deck + Mini JJ99 Target Reliquaries + SEIZE)
 *   5. VISION & INQUEST Private Dossiers (Strict Rule Lock)
 *   6. TOLL Payment & OMEN Carved Plaque
 *   7. CODEX (5-Tab Compendium)
 *
 * Anti-Silent-Error Law: ZERO silent try/catch blocks around rendering or
 * controller dispatch; errors propagate cleanly so CI fails immediately.
 * ============================================================================ */
(function (root, factory) {
  "use strict";
  var exported = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = exported;
  }
  if (root) {
    root.OLMSheetsV2 = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  // Shadow CommonJS globals inside the inner sub-module scope so individual
  // modular files never clobber the outer UMD `module.exports`.
  var module = undefined;
  var exports = undefined;

  var OLMMenus = {};
  if (root) {
    root.OLMMenus = OLMMenus;
  }


  /* ==================== 1. portraits_data.js ==================== */

/* ============================================================================
 * One Last Mercy — Phase 2B Sanitized 1-Bit JJ99 Portraits (`portraits_data.js`)
 * Concatenated into UMD `sheets_v2.js` inside the module IIFE.
 * Source: JJ99 Noir Portrait Sheet (sanitized) (144x108, 4x3 = 12 tiles)
 * - DATA_URI: Pure 1-bit monochrome (#FFFFFF / transparent #000000, 0.0% warm px)
 * - LOCKED_DATA_URI: Strict #666666 monochrome (0 #FFFFFF px, 0 pixels R > 102)
 * ============================================================================ */

var OLMPortraits = Object.freeze({
  DATA_URI: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJAAAABsCAYAAACFFjvaAAAIcElEQVR42u1d2bLjKAy9UP7/X06/dKpcFIskzpGEY15m+iYxstCOlr+/d71rY5Unvczn8/kMX7SU8h73S0BqwokkohVcTyDqgkaQJ1KkhOMJoxYmFixfOO7P7/0tjICiuctKPCz4duBhwdIjHvTelYWg3QNmPxsJH/NdEbAw4atMBDEAf+LBRzLb7t71VE47zYCPgo1tSlQtgrSGWHaJ8XSmkLzfDg6qFagIxDO4KYsrnc2ug3lhKKCQBzWSglJPA+3OZsFRhGd6nSqaSynFqk7vv2XCIomMo4m5fS6bcAuDwnscz5BA2dSXVDK2BIfETwsD+3qnIA/Qw57Qqi8PNbaKyN8/ZzJXj1Bnf3exgbTARrqlFsLePUApHmbfQxFz+y73f8/22NmfEkicfX9X/YzCCiMEzGwSCywjD7T8X/fnziTT57bQtpiGIL5EZrULIZynpVwN13+/q7G/LMayxBYZcXQPFyNbZAUTQhrOpAxaW5gCiSMEeN/D3Lm+t19PbaC9HW2MzCM6/GkWc69LQjwaIEZExEBapgtelopgmA2987BKqJA40KmJVHc1t0MMiGcw40Qahq8nHBqb6Cx73A9i9rv7Z09Mq61PkjitjcO6O/vaFlIiknL5VkRY+VsUbiAExEiV3Hlpjc1hgbmnBlYE0eIoSoVJ3HwNTqoFuS2XS0U4m4hmHhgatnJbWrg9iad3VkgpbU7nWLnQTIm0IiI28ex6RiziGcV/rIROVWHtQXmL41HUube8iGflHkclr62YasdRqWzgIkS1t7RZPd8zAc9yV7iDI1Na6ipUzj7AFTyatAoGTDMbZ3Y3x76VZ6wLReGWRCb04Y1EcYa855kqRUfqLcl25r2sHNZ7cc9K1WyFhTMpNMsBYh20l0YoVoAkXB5RnRoN1+zW3UN9rZg+TAJpud4r+ryyPUbpFl4qdWULMVWNB/MUBFBRxKMl7Ai4VvlCUaoeltaSESgGEf0ybClzorOuiFztTDbJu971rnf9zjpKjHrkE0d4jBnSfa22WTkV+afAM7tgZUSiNbEnyXdWcF0sCn+ykaiNh7XEJq2fRxCPNU52L6iYXlSzRSOjdDijSy65kWczm+RCV9PRRCJlC5N4niiNdmJg7PgZuvuIxE6rbOJBiGnPQjnWO0pzpjL1o5Q8/zqV46O5XeMlWjqHnCK1qxd1e/ZKZBKPJftwlpMs7eaR1Vw4okNZ2/gguvZca49YDW3Gu6CT7Yqn5LAiI+P9lqkVikHaZG3fpzaio4inVQGW9sIMA9PyPp/BQhDqCp5ZhcrO2VwW4CKCiKsq0BkMzPq0U/pMW1sDQuNAGkOV3YMwW4yJ3QfJIx40i1Rvx4FaJEmqDE4Y/YQ85EyN0O8qX6PetJK7aKi55yEwLwY1Eihb7CRj1UiLJwTOLgZCZu1mfyUTz3ph6lFFizQvLiQXWVIJIiSBNxE/mWkq6nBGvRG1bWfRLnNGe+kEe1D6jOuJXCgdceQxAMZqn+zCoUnAmzEaLaFMExNB3UHNVGSWHCFtk28PppX2j4bbQIim2Fn1v1ctlmZGh5f3igyAViuyJX/LGgfybLuXhTHuRNP+d6dXYrUCtlJXHkE1Sclw5MFFw+ShNqsGMdYJgWyEaDIVmaGFEa56KqM1UNH9gaRMvdupdTuhzDvVNNuYyh58UvXu1QRKSuSm52ndywz1Wbst97J5bozZYVI3fHQVJQ0pVOShRXORRBJksEFWnm0798tDWlvzp7Zb3EURk6RMOHsayEqae+F357qneGwScQAZiWc1fNeqhhDq3zqS05yolEGtWQJlGVM+IkqNLIKhB++FPDjvdA1Lxl2W+IvnBKNZN91ZCfMs5+v77wt5YL96bREpfSTPWQ0elnpdvb0q6jCiDmkVX8lCPIy7L9TIz9WMj5kn+fbpO3xp43Lajh0re/J6j+DshZ5UqG7f8x7B70oshBp9fN+e7AZ+FD5Q0q08BUm9yo/IO7xIgkbWyS9ryhiup9cgEUm0dHTFkWWKECsLEZl1OIPRdJk6cwdH1Rks4pmN3mz/n9XBYuc9PfsmUYx4T8CQKQrSq4rVdUeW/CJ0DwF04twIviPdeGmDKa9Zrqg6rN2SoFHsBt0FLUQCsbt0RMKWQUJb1DOibY+LBHqbjnOlEKoR6YqgevC9keh3DT1Wied6/SKno+0PDRczJ0qjvEvJMGUxAWUwENEIYjzTmqWQsXZMsx6jwtCXhN42XqZ+i5r3uawPi8yRRnSD9/QupRH8nfY37HeBx4EiE8gsxJuxKCCznSnFzYXYMEs2ovS7SLsOHc22PlNa4bFjp/VWRVOul/2x27gczbm704xYkfHZsDsELqqWOGYdsDwuUpFGq0eoQdIGkLmvpKMJ3QuTSJgZETE4HnH9wJBiCGnsOcFwd1Xky3h03WrF/qy5p+Y3u4S0Gukk+QzZhBQ1g2yFK8isjKhWJVJj3qsX4eozz4rZXjSZURDqYkT/6vKUyCNGHxHO6LtawqoIQMttRR1OzwYbSSZms4JTGFGbVQqPA0WpKuvYhFEciEkAkorPDOMfRi34KCpMa7gypY+k7+AIMcjb95V9sTLev59l6W5Cs4EkPY4zzMRo1WmkjVaaFWF3zYz6XS1TkQBGEZG0KuPpRrTGDEDZhRVJ3auYh8fhtBzmcYirPVr1FU1YSHMDNvLSs4+fpdp09/dWm0KSgRgxoA91pselc2jtM0/V1SunmQVdWXi07mEJCG/PC4uwLaTTZ2bc7lEitLo89Qoqas9JFR45RYXN9pR2a/VuDpplFAQThnISYnYIhZ3WkHkxO4VArjK8D2HlgbWNFCJnc7F/a1X1qP3LidxkbdWy81urZGT+VktADM1xvOjWcpmH5NEQNFMyeqjpf3rveY9CKvyTAAAAAElFTkSuQmCC",
  LOCKED_DATA_URI: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJAAAABsCAYAAACFFjvaAAAIfUlEQVR42u1d247kOghcW/nW+aj+2XOeWoosXwBXAU7H0mpnpjsJwcXVGP/79453bIzypJf5+/v7b/TZ5/Mp73S/AFIDJxJEK7qeAOqCZpAnU6TA8aRRSxOLli8d9/v3/hYGoGjpsoKHRd8OPSxaeuBBP7uyGLQ7wex7I+ljviuCFiZ9lckgBuFPnPhIYdt9dj1V0k5z4KNoY7sSVcsgrSOWXWM8XSgk77fDg2olKoLxDGnKEkpn8+tgURiKKOREjbSgNNJAh7NZeBQRmV6nqubP51Os5vR+LZMWSWYcDeb2vmzgFgbCexLP0EDZzJdUM7aAQ/KnpYG9vFOQE+jhT2jNl4cZW2Xk758zhasH1NnfXXwgLbGRYakF2LsTKOXD7HsoMLfvcv999oyd51MSibPv75qfUVphxICZT2KhZRSBfj6f0k7WTDN978PwxTSA+ILM6hdCJE+LXI3Uf7+r8b8szrLEFxlJdI8XI19kRRNCG860DNpamBKJIwZ4r8Pcpb73vJ7ZQEc72hyZR3b4rt3YuaFLAh4NESMQMZiWaYGXZSIYbkNvPqwaKiQPdGoh1d3M7YABcQ9mnkgj8PWESWODzvKM+0TMrrt/9sSy2vokjdP6OKy1s69vIQWRVMp36NVei+INBECMUsmdl9b4HBaae2ZgBYiWR1EmTBLma3hSLcxtpVyqwtkgmkVgaNq+760BdS/V4Kn9ezS7lbSOIouZt8/SSCsQscGzGxmxwDPK/1iBTjVh7UR5q+NR1rn3zws8q/A4qnhtJVQ7gUplExehqr21zer+ngV4lrXCHR6ZylJXqXL2BK7o0ZRVMGia+TiztTn2qjxjXCiEWwqZ0JM3UsUZ6p5nphSdqbcU21lHsUpY78U9d6pm21g400KzGiDWRHtZhGIlSCLlEbtTo+marbp7mK+V0IdpIK3Ue2WfV77HqNzCy6SufCGmqfEQnoIgKgo8WmBH0LWqF4oy9ajnHVcTbQXRL9OWsiY664io1c7kk7zjHe94x++Mo9SoRz1xRMSYodzX6puVU5l/Cj2zBVZGJlqTe5J8Z0XXxUL4k51EbT6sBZt0/zwCPNY82X1DxWwuC5N5KCBliqysKQyPpQXJgq6mo4lEyxYmeJ6ojXZyYOz8Gbr7iMRPq2zwINS050Y51jtKa6Yy9aOU3P86VeKjpV0TJVo6h5yitasXuj17JTLBY6k+nNUkS7t5ZHUXjuhQ1jY+iN57rvVHrI42413QxXbFU3NYmZFxfcvCF4u2ydq+T+1ER4GnNQGW9sIMB9PyPm0wIAkKUKUqsx0qO3NzWYiLSCKudoHOaGDuTzulz7S1NSA0D6RxVNk9CLPlmNh9kDzyQbNM9XYeqGWSZJfBCUc/ISc5UyP0u8nXmDet5i4aNPciBObCoEYDZcudZNw10vIJwbOLwZBZu9lfqcSzLph67KJFuhcXUoospQQRmsAbxE8WmoqanFFvRG3bWXTInNFfOsEflN7jeqIUSo848jgAxuqf7NKhKcCbCRqtoEyTE0GtQc1MZJYaIW2Tbw+hlfaPhvtAiKbYWe2/114szRkdXtErMgFarcyW/C1rHsiz7V4WwbiDpv1/p1ditRK2MlceSTXJluHIiYumycNsVg1jrCcEshmiqVRkphZGvOqZjNZBRfcHkgr1bqfW7YIy71LTbMdU9uiTmnevJlBSkFvupzoxRxseeqlha3SRJXJjnB0mDcNHS1HSlEJFTlq0FEk0QQYfZBXZtud+eWhra/3Udou7KDBJtglnLwNZaXMv/u4s9xSPh0RMQEbwrA7ftZohhPm3HslpLlTKYNYsibKMJR8RW40siqFH74WcOO9yDUvFXZb8i+cJRrNuurMtzLOar+/vF3LCfnXZIlL7SO6zOnhYGnX1nlVRkxE1Sav8ShbwMNa+UEd+rs74mEWSb5++w4c2L6ft2LHyJ693Cs4e6JMKtVrt1UA/rLEQZvTxfXuyO/hR/EBpt/IUJvV2fkSu4UUCGrlPfkXnViIxMucxym1IKgCZ+aqIFoAs8EhoNC2mzsLB0e4MFnhmR2+2P7M6WOy8p2ffJMYonoQhSxSkSxWr5Y4s9UXoHgLowrkRfUeG8dIGU15nuaL2Ye1uCRrlbtBd0EI0ELtLRyRtGTS0xTwj2va4aKC36ThXC6Eaka4A1aPvzUS/YxixSiLX6xclHe1/aKSYeaI0KrqUHKYsBlAGBxHNIMY9rVUKGfeOacZjTBh6kdDbx8vUb1HzPpf1ZpE10ohu8J7RpTSDv9P+hv0u8DxQZAGZBbwZNwVk9jOlvLkQD8xSjSj9LtKvQ2ezrfeU7vDY8dN6o6KR6+V/7DYuR0vu7mlGrMz47LA7BC+qFhyzDlgeC6lIp9Uj1SBpA8h8rqSjCT0Kk2iYGYgYEo9YfmBoMYQ29jzBcHdU5Mt4dN1q1f6suafmml0grY50knyGbEKKOoNsxSvIWRlRrUqkzrxXL8LVZ547ZnvZZMaGUBcn+leHp0YeCfoIOKPvaoFVEYR+1XBUo6SRIz/STMxmBacIoraqFJ4HijJV1mMTRnkgJgAkOz4zHP8wasFHMWFax5WpfSR9B0eMQa6+r/yLlfP+/SxLdxOaDyTpcZzhTIzWnEb6aHfz7gEQ5EF80BZ3mojDe8KkuzKe7kRr3ACUX1iR6F7lPDwmp5Uwj0lcPaM1X9HAQrobsCMvPfv4WXab7l5v9SkkFYgRB/Sh5vS4cg6tf+ZpunrbaWZJVxYfrc+wJIS3zwuL8C2kp8/MpN1ji9Bq8dQrqaidJw1dx5iw2TOl3Vq9m4NmOQqCSUM5iTE7QGGXNWQezE4hkKUM70lYRWBtI4XIs7nY11pNPer55URpsrZq2bnWqhmZ12oBxLAcx6turZR5aB4NoJma0cNM/w8krXtaE53UhQAAAABJRU5ErkJggg==",
  TILE: 36,
  COLS: 4,
  ROWS: 3,
  COUNT: 12
});


  if (root) { root.OLMPortraits = OLMPortraits; }


  /* ==================== 2. sheets_core.js ==================== */

/* ============================================================================
 * One Last Mercy — Phase 2B Core Engine (`sheets_core.js`)
 * Concatenated into UMD `sheets_v2.js` inside the module IIFE.
 * Provides `OLMCore`: verified metadata, sanitized icons/portraits, unified
 * Monolith Shell, pixel-snapped DecoArt canvas ornaments, DOM helpers, and
 * strict protocol wire dispatcher. ZERO silent try/catch error swallowing.
 * ============================================================================ */

var OLMCore = (function () {
  "use strict";

  var MAX_TOTAL = 8;
  var MAX_PER_TYPE = 3;
  var MAX_COVER = 5;

  var PALETTE = Object.freeze({
    ABYSS: "#000000",
    STARK: "#FFFFFF",
    ASH_DARK: "#444444",
    ASH_MID: "#666666",
    ASH_LIGHT: "#888888",
    ARTERIAL: "#C8102E"
  });

  var RELIC_ORDER = Object.freeze([
    "MAGNET",
    "SHAKEDOWN",
    "GEIGER",
    "POISON",
    "PASSPORT",
    "TERMS"
  ]);

  var RITE_ORDER = Object.freeze([
    "WARRANT",
    "DRAGNET",
    "HANDLER"
  ]);

  var RELICS = Object.freeze({
    MAGNET: Object.freeze({
      id: "MAGNET",
      key: "PURGE",
      name: "PURGE",
      code: "PUR",
      aliases: Object.freeze(["MAGNET", "PURGE", "PUR"]),
      category: "relic",
      pts: 4,
      maxPerType: MAX_PER_TYPE,
      iconKey: "PURGE",
      iconIdx: 3,
      targeted: false,
      effect: "EJECT ROUND · RELOADS IF EMPTY"
    }),
    SHAKEDOWN: Object.freeze({
      id: "SHAKEDOWN",
      key: "TOLL",
      name: "TOLL",
      code: "TOL",
      aliases: Object.freeze(["SHAKEDOWN", "TOLL", "TOL"]),
      category: "relic",
      pts: 6,
      maxPerType: MAX_PER_TYPE,
      iconKey: "TOLL",
      iconIdx: 22,
      targeted: true,
      effect: "ENEMY ONLY · PAY 6/4 OR SKIP"
    }),
    GEIGER: Object.freeze({
      id: "GEIGER",
      key: "OMEN",
      name: "OMEN",
      code: "OME",
      aliases: Object.freeze(["GEIGER", "OMEN", "OME"]),
      category: "relic",
      pts: 5,
      maxPerType: MAX_PER_TYPE,
      iconKey: "OMEN",
      iconIdx: 30,
      targeted: false,
      effect: "COUNT LIVE ROUNDS IN NEXT 2"
    }),
    POISON: Object.freeze({
      id: "POISON",
      key: "VENOM",
      name: "VENOM",
      code: "VEN",
      aliases: Object.freeze(["POISON", "VENOM", "VEN"]),
      category: "relic",
      pts: 5,
      maxPerType: MAX_PER_TYPE,
      iconKey: "VENOM",
      iconIdx: 11,
      targeted: false,
      effect: "LIVE BLEEDS +1 · BLANK WASTES"
    }),
    PASSPORT: Object.freeze({
      id: "PASSPORT",
      key: "CHALICE",
      name: "CHALICE",
      code: "CHA",
      aliases: Object.freeze(["PASSPORT", "CHALICE", "CHA"]),
      category: "relic",
      pts: 6,
      maxPerType: MAX_PER_TYPE,
      iconKey: "CHALICE",
      iconIdx: 4,
      targeted: false,
      effect: "+1 GRACE (MAX 5)"
    }),
    TERMS: Object.freeze({
      id: "TERMS",
      key: "OATH",
      name: "OATH",
      code: "OAT",
      aliases: Object.freeze(["TERMS", "OATH", "OAT"]),
      category: "relic",
      pts: 4,
      maxPerType: MAX_PER_TYPE,
      iconKey: "OATH",
      iconIdx: 43,
      targeted: true,
      effect: "CAN'T SHOOT YOU · 1 SHOT"
    })
  });

  var RITES = Object.freeze({
    WARRANT: Object.freeze({
      id: "WARRANT",
      key: "INQUEST",
      name: "INQUEST",
      code: "INQ",
      aliases: Object.freeze(["WARRANT", "INQUEST", "INQ"]),
      category: "rite",
      pts: 0,
      anonymous: true,
      oneShot: true,
      tradable: false,
      iconKey: "INQUEST",
      iconIdx: 32,
      targeted: true,
      reactive: false,
      effect: "SEARCH RELICS · STEAL 1",
      shortEffect: "SEARCH · STEAL 1"
    }),
    DRAGNET: Object.freeze({
      id: "DRAGNET",
      key: "VISION",
      name: "VISION",
      code: "VIS",
      aliases: Object.freeze(["DRAGNET", "VISION", "VIS"]),
      category: "rite",
      pts: 0,
      anonymous: true,
      oneShot: true,
      tradable: false,
      iconKey: "VISION",
      iconIdx: 23,
      targeted: false,
      reactive: false,
      effect: "REVEAL ALL RELICS & RITES",
      shortEffect: "ALL RELICS & RITES"
    }),
    HANDLER: Object.freeze({
      id: "HANDLER",
      key: "SEIZE",
      name: "SEIZE",
      code: "SEI",
      aliases: Object.freeze(["HANDLER", "SEIZE", "SEI"]),
      category: "rite",
      pts: 0,
      anonymous: true,
      oneShot: true,
      tradable: false,
      iconKey: "SEIZE",
      iconIdx: 33,
      targeted: true,
      reactive: true,
      effect: "HIJACK NEXT SHOT TARGET",
      shortEffect: "HIJACK NEXT SHOT"
    })
  });

  var ALIAS_TO_RELIC = {};
  var ALIAS_TO_RITE = {};
  (function buildAliasMaps() {
    var i, j, item, alias;
    for (i = 0; i < RELIC_ORDER.length; i++) {
      item = RELICS[RELIC_ORDER[i]];
      for (j = 0; j < item.aliases.length; j++) {
        alias = item.aliases[j];
        ALIAS_TO_RELIC[alias] = item;
      }
    }
    for (i = 0; i < RITE_ORDER.length; i++) {
      item = RITES[RITE_ORDER[i]];
      for (j = 0; j < item.aliases.length; j++) {
        alias = item.aliases[j];
        ALIAS_TO_RITE[alias] = item;
      }
    }
  })();

  function getRelic(keyOrAlias) {
    if (keyOrAlias == null) return null;
    var k = String(keyOrAlias).trim().toUpperCase();
    return ALIAS_TO_RELIC[k] || null;
  }

  function getRite(keyOrAlias) {
    if (keyOrAlias == null) return null;
    var k = String(keyOrAlias).trim().toUpperCase();
    return ALIAS_TO_RITE[k] || null;
  }

  function getCatalogItem(keyOrAlias) {
    return getRelic(keyOrAlias) || getRite(keyOrAlias) || null;
  }

  function getRelicPoints(keyOrAlias) {
    var r = getRelic(keyOrAlias);
    return r ? r.pts : 0;
  }

  function resolveEngineId(keyOrAlias) {
    var item = getCatalogItem(keyOrAlias);
    return item ? item.id : String(keyOrAlias || "").toUpperCase();
  }

  function resolveDisplayName(keyOrAlias) {
    var item = getCatalogItem(keyOrAlias);
    return item ? item.name : String(keyOrAlias || "").toUpperCase();
  }

  function requireDecoArt() {
    var da = (typeof window !== "undefined" && window.DecoArt) ||
             (typeof globalThis !== "undefined" && globalThis.DecoArt) ||
             null;
    if (!da) {
      throw new Error("[OLMCore] window.DecoArt is required before rendering Phase 2B sheets.");
    }
    return da;
  }

  function getDocument() {
    if (typeof document === "undefined") {
      throw new Error("[OLMCore] DOM document is not available.");
    }
    return document;
  }

  /* --------------------------------------------------------------------------
   * DOM Utilities
   * -------------------------------------------------------------------------- */
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function el(tag, attrs, children) {
    var doc = getDocument();
    var node = doc.createElement(tag);
    var k, v;
    if (attrs) {
      for (k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        v = attrs[k];
        if (v == null || v === false) continue;
        if (k === "class" || k === "className") {
          node.className = String(v);
        } else if (k === "text" || k === "textContent") {
          node.textContent = String(v);
        } else if (k === "style" && typeof v === "object") {
          for (var sk in v) {
            if (Object.prototype.hasOwnProperty.call(v, sk) && v[sk] != null) {
              node.style[sk] = v[sk];
            }
          }
        } else if (k === "dataset" && typeof v === "object") {
          for (var dk in v) {
            if (Object.prototype.hasOwnProperty.call(v, dk) && v[dk] != null) {
              node.dataset[dk] = String(v[dk]);
            }
          }
        } else if (k.indexOf("on") === 0 && typeof v === "function") {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (v === true) {
          node.setAttribute(k, k === "disabled" ? "" : "true");
          if (k === "disabled") node.disabled = true;
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (children != null) {
      appendChildren(node, children);
    }
    return node;
  }

  function appendChildren(parent, children) {
    var doc = getDocument();
    if (Array.isArray(children)) {
      for (var i = 0; i < children.length; i++) {
        appendChildren(parent, children[i]);
      }
    } else if (children == null || children === false) {
      return;
    } else if (typeof children === "string" || typeof children === "number") {
      parent.appendChild(doc.createTextNode(String(children)));
    } else {
      parent.appendChild(children);
    }
  }

  /* --------------------------------------------------------------------------
   * Sanitized Icon Renderer (uses DecoArt.Assets pre-sanitized data URIs only)
   * -------------------------------------------------------------------------- */
  function createIconEl(key, opts, variantArg) {
    if (typeof opts === "number") {
      opts = {
        size: opts,
        locked: variantArg === "locked" || variantArg === "muted",
        inverted: variantArg === "inverted"
      };
    }
    opts = opts || {};
    var da = requireDecoArt();
    var size = opts.size || 32;
    var locked = Boolean(opts.locked);
    var inverted = !locked && Boolean(opts.inverted);
    var variant = locked ? "locked" : (inverted ? "inverted" : "clean");

    var item = getCatalogItem(key);
    var iconKeyOrIdx = item ? item.iconIdx : key;

    var classes = ["olm-icon", "olm-pixel", "ol-pixel"];
    if (locked) classes.push("olm-icon--locked");
    if (opts.className) classes.push(opts.className);

    // Wave 8 HIGH-1 Fix: Render locked icons via <canvas> using DecoArt muted (#666666)
    // extraction so global locked CSS rules (tokens.css `background-image: none !important`)
    // can never blank out locked Relic/Rite wells, while maintaining strict 0% #FFFFFF.
    if (locked && typeof da.drawMysteryIcon === "function") {
      var canvas = el("canvas", {
        class: classes.join(" "),
        "aria-hidden": "true",
        "data-icon-key": item ? item.key : String(key),
        "data-icon-variant": "locked",
        style: {
          display: "inline-block",
          width: size + "px",
          height: size + "px",
          flexShrink: "0",
          imageRendering: "pixelated"
        }
      });
      canvas.width = size;
      canvas.height = size;
      var paintLocked = function () {
        try {
          if (size % 16 === 0) {
            da.drawMysteryIcon(canvas, iconKeyOrIdx, {
              scale: Math.max(1, (size / 16) | 0),
              variant: "muted",
              locked: true,
              transparentBg: true
            });
          } else {
            var off = getDocument().createElement("canvas");
            off.width = 16;
            off.height = 16;
            da.drawMysteryIcon(off, iconKeyOrIdx, {
              scale: 1,
              variant: "muted",
              locked: true,
              transparentBg: true
            });
            var ctx2d = canvas.getContext && canvas.getContext("2d");
            if (ctx2d) {
              ctx2d.imageSmoothingEnabled = false;
              ctx2d.clearRect(0, 0, size, size);
              ctx2d.drawImage(off, 0, 0, size, size);
            }
          }
        } catch (_) { /* headless mock canvas no-op */ }
      };
      if (da.Assets && typeof da.Assets.getCachedImages === "function" && da.Assets.getCachedImages()) {
        paintLocked();
      } else if (typeof da.ready === "function") {
        da.ready().then(paintLocked);
      } else {
        paintLocked();
      }
      return canvas;
    }

    var css = da.Assets.getIconCssStyle(iconKeyOrIdx, size, variant);
    var node = el("span", {
      class: classes.join(" "),
      "aria-hidden": "true",
      "data-icon-key": item ? item.key : String(key),
      "data-icon-variant": variant,
      style: {
        display: "inline-block",
        width: size + "px",
        height: size + "px",
        flexShrink: "0",
        backgroundImage: css.backgroundImage,
        backgroundSize: css.backgroundSize,
        backgroundPosition: css.backgroundPosition,
        backgroundRepeat: "no-repeat",
        imageRendering: "pixelated"
      }
    });
    return node;
  }

  /* --------------------------------------------------------------------------
   * Untinted Integer-Scaled JJ99 Portrait Renderer (0% #FFFFFF when locked)
   * -------------------------------------------------------------------------- */
  function resolvePortraitUri(locked) {
    var hasOLMPortraits = (typeof OLMPortraits !== "undefined" && OLMPortraits);
    if (locked) {
      if (hasOLMPortraits && OLMPortraits.LOCKED_DATA_URI) {
        return OLMPortraits.LOCKED_DATA_URI;
      }
      return null;
    }
    if (hasOLMPortraits && OLMPortraits.DATA_URI) {
      return OLMPortraits.DATA_URI;
    }
    var da = requireDecoArt();
    var uri = da.Assets.FACES_DATA_URI || da.Assets.PORTRAITS_DATA_URI ||
              (da.Assets.PORTRAITS && da.Assets.PORTRAITS.dataUri);
    if (!uri) {
      throw new Error("[OLMCore] No sanitized JJ99 portrait data URI available.");
    }
    return uri;
  }

  function createPortraitEl(portraitIndex, opts) {
    if (typeof opts === "number") {
      opts = { size: opts, locked: false };
    }
    opts = opts || {};
    var size = opts.size || 36;
    if (!Number.isInteger(size) || size < 36 || size % 36 !== 0) {
      throw new RangeError("[OLMCore] Portrait size must be a positive integer multiple of 36px (got " + size + ").");
    }
    var locked = Boolean(opts.locked);
    var claimed = Boolean(opts.claimed);
    var idx = ((portraitIndex | 0) % 12 + 12) % 12;
    var col = idx % 4;
    var row = Math.floor(idx / 4);
    var scale = size / 36;

    var uri = resolvePortraitUri(locked);
    var classes = ["olm-portrait", "olm-pixel", "ol-pixel"];
    if (locked) classes.push("olm-icon--locked", "olm-portrait--locked");
    if (claimed) classes.push("olm-portrait--claimed");
    if (opts.className) classes.push(opts.className);

    // Fallback if LOCKED_DATA_URI is not yet loaded: render strict #666666 lock canvas (NEVER #FFFFFF!)
    if (locked && !uri) {
      var fallbackCanvas = createLockSigilCanvas(scale, PALETTE.ASH_MID);
      fallbackCanvas.className = classes.join(" ");
      fallbackCanvas.style.width = size + "px";
      fallbackCanvas.style.height = size + "px";
      fallbackCanvas.setAttribute("data-icon-variant", "locked");
      return fallbackCanvas;
    }

    return el("span", {
      class: classes.join(" "),
      role: opts.alt ? "img" : null,
      "aria-label": opts.alt || null,
      "aria-hidden": opts.alt ? null : "true",
      "data-portrait-index": String(idx),
      "data-icon-variant": locked ? "locked" : "clean",
      style: {
        display: "inline-block",
        boxSizing: "content-box",
        width: size + "px",
        height: size + "px",
        flexShrink: "0",
        backgroundImage: 'url("' + uri + '")',
        backgroundSize: (144 * scale) + "px " + (108 * scale) + "px",
        backgroundPosition: (-col * size) + "px " + (-row * size) + "px",
        backgroundRepeat: "no-repeat",
        imageRendering: "pixelated"
      }
    });
  }

  /* --------------------------------------------------------------------------
   * Canvas Ornament Helpers (Exact Verified DecoArt Signatures)
   * -------------------------------------------------------------------------- */
  function createObeliskDivider(width, opts) {
    if (typeof width === "object" && width !== null) {
      opts = width;
      width = opts.width || 301;
    }
    opts = opts || {};
    var da = requireDecoArt();
    var w = da.snapOdd(Math.max(25, Math.floor(width || 301)));
    var h = opts.height ? Math.floor(opts.height) : 13;
    var lethal = Boolean(opts.lethal || opts.danger);
    var canvas = el("canvas", {
      class: "olm-divider-canvas olm-pixel ol-pixel",
      "aria-hidden": "true"
    });
    var mounted = da.mountPixelCanvas(canvas, w, h, 1);
    var ctx = mounted.ctx;
    ctx.fillStyle = PALETTE.ABYSS;
    ctx.fillRect(0, 0, w, h);
    da.Primitives.drawObeliskDivider(ctx, 0, Math.floor(h / 2), w, {
      weight: opts.weight || "standard",
      color: opts.color || (lethal ? PALETTE.ARTERIAL : PALETTE.STARK),
      ruleColor: opts.ruleColor || PALETTE.ASH_MID,
      lethal: lethal,
      danger: lethal
    });
    return canvas;
  }

  function createRiteAltarCanvas(width, height, opts) {
    if (typeof width === "object" && width !== null) {
      opts = width;
      width = opts.width || 116;
      height = opts.height || 168;
    }
    opts = opts || {};
    var da = requireDecoArt();
    var w = da.snapOdd(Math.max(91, Math.floor(width || 116)));
    var h = Math.max(120, Math.floor(height || 168));
    var spent = Boolean(opts.spent || opts.locked);
    var lethal = !spent && Boolean(opts.lethal);
    var sealText = opts.sealText != null ? String(opts.sealText) : (spent ? "SPENT" : "ONE-SHOT");

    var canvas = el("canvas", {
      class: "olm-rite-altar-canvas olm-pixel ol-pixel",
      "aria-hidden": "true"
    });
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    canvas.style.display = "block";
    canvas.style.imageRendering = "pixelated";

    var geom = da.Menus.drawRiteAltarFrame(canvas, {
      width: w,
      height: h,
      spent: spent,
      locked: spent,
      lethal: lethal,
      title: opts.title || "",
      sealText: sealText
    });

    var ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // Fix A2 (Wave 3 Critic 2): drawRiteAltarFrame hardcodes "SPENT" when spent===true.
    // Overwrite seal plaque cleanly when a distinct phase-lock label is supplied.
    if (spent && sealText !== "SPENT" && geom && geom.seal) {
      ctx.fillStyle = PALETTE.ABYSS;
      ctx.fillRect(geom.seal.x + 2, geom.seal.y + 2, Math.max(0, geom.seal.w - 4), Math.max(0, geom.seal.h - 4));
      da.Menus.drawPixelText(ctx, sealText, geom.medallion.cx, geom.seal.y + 5, PALETTE.ASH_MID, 1, 1, true);
    }

    // Fix A1 (Wave 3 Critic 2): Composite Rite icon via offscreen canvas + drawImage
    // so putImageData never punches a transparent hole through the 45-deg diamond medallion.
    var resolvedIconKey = opts.iconKey != null ? opts.iconKey : (opts.icon != null ? opts.icon : opts.rite);
    if (resolvedIconKey != null && geom && geom.medallion) {
      var riteMeta = getRite(resolvedIconKey);
      var iconIdx = riteMeta ? riteMeta.iconIdx : resolvedIconKey;
      var compositeRiteIcon = function () {
        if (spent) {
          ctx.fillStyle = PALETTE.ABYSS;
          ctx.fillRect(Math.round(geom.medallion.cx - 5), Math.round(geom.medallion.cy - 6), 11, 13);
        }
        var iconBuf = getDocument().createElement("canvas");
        da.drawMysteryIcon(iconBuf, iconIdx, {
          scale: 1,
          variant: spent ? "muted" : (lethal ? "crimson" : "clean"),
          lethal: lethal,
          stripBezel: true,
          transparentBg: true
        });
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(iconBuf, Math.round(geom.medallion.cx - 8), Math.round(geom.medallion.cy - 8));
      };
      if (da.Assets && typeof da.Assets.getCachedImages === "function" && da.Assets.getCachedImages()) {
        compositeRiteIcon();
      } else if (typeof da.ready === "function") {
        da.ready().then(compositeRiteIcon);
      } else {
        compositeRiteIcon();
      }
    }

    canvas._olmAltarGeom = geom;
    canvas._altarRect = geom;
    return canvas;
  }

  function createTradeDividerCanvas(width, height, opts) {
    if (typeof width === "object" && width !== null) {
      opts = width;
      width = opts.width || 101;
      height = opts.height || 34;
    }
    opts = opts || {};
    var da = requireDecoArt();
    var w = da.snapOdd(Math.max(91, Math.floor(width || 101)));
    var h = Math.max(30, Math.floor(height || 34));
    var delta = opts.delta != null ? (opts.delta | 0) : 0;

    var canvas = el("canvas", {
      class: "olm-trade-divider-canvas olm-pixel ol-pixel",
      "aria-hidden": "true"
    });
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    canvas.style.display = "block";
    canvas.style.imageRendering = "pixelated";

    da.Menus.drawTradeAltarDivider(canvas, {
      width: w,
      height: h,
      delta: delta,
      leftLabel: opts.leftLabel || "",
      rightLabel: opts.rightLabel || ""
    });
    return canvas;
  }

  function createLedgerHeaderCanvas(width, height, opts) {
    opts = opts || {};
    var da = requireDecoArt();
    var w = da.snapOdd(Math.max(91, Math.floor(width || 301)));
    var h = Math.max(15, Math.floor(height || 19));
    var canvas = el("canvas", {
      class: "olm-ledger-ornament-canvas olm-pixel ol-pixel",
      "aria-hidden": "true"
    });
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    canvas.style.display = "block";
    canvas.style.imageRendering = "pixelated";

    da.Menus.drawLedgerHeaderOrnament(canvas, {
      width: w,
      height: h,
      lethal: Boolean(opts.lethal)
    });
    return canvas;
  }

  function createLockSigilCanvas(scale, color) {
    var da = requireDecoArt();
    var k = Math.max(1, Math.round(scale || 1));
    var canvas = el("canvas", {
      class: "olm-lock-sigil olm-pixel ol-pixel",
      "aria-hidden": "true"
    });
    var mounted = da.mountPixelCanvas(canvas, 9 * k, 11 * k, k);
    mounted.ctx.fillStyle = PALETTE.ABYSS;
    mounted.ctx.fillRect(0, 0, 9, 11);
    da.Menus.drawPixelLockSigil(mounted.ctx, 0, 0, color || PALETTE.ASH_MID);
    return canvas;
  }

  /* --------------------------------------------------------------------------
   * Sculpted PTS Pips, Grace Pips & Allegiance Plates
   * -------------------------------------------------------------------------- */
  function ptsPips(pts, opts) {
    opts = opts || {};
    var da = requireDecoArt();
    var maxPips = opts.max || 6;
    var count = Math.max(0, Math.min(maxPips, pts | 0));
    var locked = Boolean(opts.locked);
    var w = maxPips * 5 + 2;
    var h = 7;

    var canvas = el("canvas", {
      class: "olm-pts-pips olm-pixel ol-pixel",
      "aria-hidden": "true"
    });
    var mounted = da.mountPixelCanvas(canvas, w, h, 1);
    var ctx = mounted.ctx;
    ctx.fillStyle = PALETTE.ABYSS;
    ctx.fillRect(0, 0, w, h);
    for (var i = 0; i < maxPips; i++) {
      var filled = !locked && i < count;
      var col = locked ? PALETTE.ASH_MID : (filled ? PALETTE.STARK : PALETTE.ASH_DARK);
      da.Menus.drawCostPip(ctx, 1 + i * 5, 1, col, filled);
    }
    return canvas;
  }

  function gracePips(cover, maxCover, opts) {
    opts = opts || {};
    var max = maxCover || MAX_COVER;
    var val = Math.max(0, Math.min(max, cover | 0));
    var locked = Boolean(opts.locked);
    var critical = !locked && val > 0 && val <= 2;
    var rail = el("span", {
      class: "ol-grace-rail olm-grace-rail",
      "aria-label": val + " of " + max + " Grace"
    });
    for (var i = 0; i < max; i++) {
      var cls = ["ol-grace-pip", "ol-grace-pip--compact"];
      if (i >= val) {
        cls.push("ol-grace-pip--spent");
      } else if (critical) {
        cls.push("ol-grace-pip--critical");
      }
      rail.appendChild(el("span", { class: cls.join(" "), "aria-hidden": "true" }));
    }
    return rail;
  }

  function allegianceBadge(team, opts) {
    opts = opts || {};
    var teamUpper = String(team || "").toUpperCase();
    var isSaint = teamUpper === "RED" || teamUpper === "SAINT" || teamUpper === "SAINTS";
    var locked = Boolean(opts.locked);
    var label = opts.label != null ? String(opts.label) : (isSaint ? "SAINT" : "SINNER");
    var classes = [
      "olm-plate",
      isSaint ? "olm-plate-saint" : "olm-plate-sinner"
    ];
    if (opts.mini) classes.push("olm-plate--mini");
    if (opts.className) classes.push(opts.className);
    return el("span", {
      class: classes.join(" "),
      "data-team": isSaint ? "RED" : "BLUE",
      "data-locked": locked ? "true" : null,
      text: label
    });
  }

  /* --------------------------------------------------------------------------
   * Unified Art Deco Monolith Shell Builder
   * -------------------------------------------------------------------------- */
  function formatTimerClock(secs) {
    if (typeof secs !== "number" || !isFinite(secs)) return "--:--";
    var s = Math.max(0, Math.floor(secs));
    var m = Math.floor(s / 60);
    var rem = s % 60;
    return m + ":" + (rem < 10 ? "0" : "") + rem;
  }

  function createShell(cfg) {
    var sheetId = cfg && (cfg.id || cfg.sheet);
    if (!cfg || !sheetId) {
      throw new TypeError("[OLMCore] createShell requires { id, title }.");
    }
    var lethal = Boolean(cfg.lethal);
    var mandatory = Boolean(cfg.mandatory);
    var tObj = (cfg.timer && typeof cfg.timer === "object") ? cfg.timer : null;
    var timerText = cfg.timerText != null
      ? String(cfg.timerText)
      : (tObj && tObj.text != null ? String(tObj.text) : (tObj && tObj.secs != null ? formatTimerClock(tObj.secs) : "--:--"));
    var timerMeta = cfg.timerMeta != null
      ? String(cfg.timerMeta)
      : (tObj && tObj.meta != null ? String(tObj.meta) : (tObj && tObj.phase ? String(tObj.phase) + (tObj.round ? " · R" + String(tObj.round).padStart(2, "0") : "") : ""));
    var timerUrgent = cfg.timerUrgent != null
      ? Boolean(cfg.timerUrgent)
      : Boolean(tObj && tObj.urgent);
    var titleId = "olm-sheet-title-" + String(sheetId);

    // Header Plinth + Flush Top-Right Turn-Timer Notch
    var titlesEl = el("div", { class: "olm-header__titles" }, [
      el("h1", { id: titleId, class: "olm-header__title", text: cfg.title || "" }),
      cfg.subtitle ? el("p", { class: "olm-header__sub", text: cfg.subtitle }) : null
    ]);

    var notchClasses = ["olm-timer-notch"];
    if (timerUrgent) notchClasses.push("olm-timer-notch--lethal");
    var notchEl = el("div", {
      class: notchClasses.join(" "),
      "data-timer-notch": "true",
      "aria-live": "off"
    }, [
      el("span", { class: "olm-timer-notch__clock", text: timerText }),
      timerMeta ? el("span", { class: "olm-timer-notch__meta", text: timerMeta }) : null
    ]);

    var headerEl = el("header", { class: "olm-header" }, [titlesEl, notchEl]);

    // Scrollable Body
    var bodyInner = el("div", { class: "olm-body__inner" });
    if (cfg.bodyEl) {
      appendChildren(bodyInner, cfg.bodyEl);
    }
    var bodyWrap = el("main", { class: "olm-body" }, [bodyInner]);

    // Grounded Footer Rail
    var footerLeftContent = cfg.footerLeft != null ? cfg.footerLeft : cfg.footerMeta;
    var footerLeftEl = el("div", { class: "olm-footer__meta" });
    if (footerLeftContent != null) {
      appendChildren(footerLeftEl, footerLeftContent);
    }

    var footerRightEl = el("div", { class: "olm-footer__actions" });
    if (cfg.footerRight != null) {
      appendChildren(footerRightEl, cfg.footerRight);
    } else if (Array.isArray(cfg.actions) && cfg.actions.length > 0) {
      for (var ai = 0; ai < cfg.actions.length; ai++) {
        var act = cfg.actions[ai];
        var vCls = act.variant === "primary" ? "olm-btn--primary" : (act.variant === "lethal" ? "olm-btn--lethal" : "olm-btn--secondary");
        footerRightEl.appendChild(el("button", {
          type: "button",
          class: "olm-btn " + vCls,
          "data-action": act.action || null,
          text: act.label || "",
          onClick: act.onClick
        }));
      }
    } else if (!mandatory) {
      footerRightEl.appendChild(el("button", {
        type: "button",
        class: "olm-btn olm-btn--secondary",
        "data-action": "close",
        text: "✕ CLOSE",
        onClick: function () {
          if (typeof cfg.onClose === "function") cfg.onClose("user");
        }
      }));
    }

    var footerEl = el("footer", { class: "olm-footer" }, [footerLeftEl, footerRightEl]);

    var shellClasses = ["olm-shell"];
    if (lethal) shellClasses.push("olm-shell--lethal");
    if (cfg.className) shellClasses.push(cfg.className);

    var shellEl = el("section", {
      class: shellClasses.join(" "),
      "data-sheet": String(sheetId),
      "data-menu": String(sheetId),
      "data-lethal": lethal ? "true" : "false",
      "data-mandatory": mandatory ? "true" : "false",
      "aria-labelledby": titleId
    }, [headerEl, bodyWrap, footerEl]);

    var stackChildren = [];
    if (cfg.tabRailEl) stackChildren.push(cfg.tabRailEl);
    stackChildren.push(shellEl);

    var stackEl = el("div", { class: "olm-shell-stack" }, stackChildren);
    stackEl._olmShell = shellEl;
    stackEl._olmBody = bodyWrap;
    stackEl._olmBodyInner = bodyInner;
    stackEl._olmTimerNotch = notchEl;
    return stackEl;
  }

  /* --------------------------------------------------------------------------
   * Strict Server WebSocket Action Translator & Dispatcher
   * Matches `w3_critique_ledger_protocol.md` §3 Verified Wire Schema Table.
   * -------------------------------------------------------------------------- */
  function findLegalAction(view, predicate) {
    var legal = (view && Array.isArray(view.legal)) ? view.legal : [];
    for (var i = 0; i < legal.length; i++) {
      if (predicate(legal[i])) return legal[i];
    }
    return null;
  }

  function buildWireMessage(action, meta, view) {
    meta = meta || {};
    var entry, itemId, kind, items, target;

    switch (action) {
      case "use_item":
        itemId = resolveEngineId(meta.item);
        target = meta.target != null ? meta.target : null;
        if (typeof meta.i === "number" && meta.i >= 0) {
          return { type: "action", i: meta.i };
        }
        entry = findLegalAction(view, function (a) {
          return a.kind === "item" && a.item === itemId && (a.target == null ? null : a.target) === target;
        });
        if (!entry) {
          throw new Error("[OLMCore] Illegal use_item dispatch: no legal entry for " + itemId + " target=" + target);
        }
        return { type: "action", i: entry.i };

      case "use_special":
        kind = resolveEngineId(meta.kind);
        if (kind === "DRAGNET") {
          return { type: "special", kind: "DRAGNET" };
        }
        if (kind === "WARRANT") {
          if (meta.target == null) throw new Error("[OLMCore] WARRANT requires target seat ID.");
          return { type: "special", kind: "WARRANT", target: meta.target };
        }
        if (kind === "HANDLER") {
          if (meta.target == null) throw new Error("[OLMCore] HANDLER (SEIZE) requires target seat ID.");
          var gen = meta.gen != null ? meta.gen : (view ? view.gen : null);
          if (typeof gen !== "number") throw new Error("[OLMCore] HANDLER (SEIZE) requires numeric view.gen.");
          return { type: "handler_seize", target: meta.target, gen: gen };
        }
        throw new Error("[OLMCore] Unknown Rite kind for use_special: " + kind);

      case "propose_trade":
        if (meta.to == null) throw new Error("[OLMCore] propose_trade requires partner seat ID 'to'.");
        return {
          type: "trade_offer",
          to: meta.to,
          give: Array.isArray(meta.give) ? meta.give.map(resolveEngineId) : [],
          want: Array.isArray(meta.want) ? meta.want.map(resolveEngineId) : []
        };

      case "respond_trade":
        return { type: "trade_respond", accept: Boolean(meta.accept) };

      case "withdraw_trade":
        return { type: "trade_withdraw" };

      case "shoot":
        if (meta.target == null) throw new Error("[OLMCore] shoot requires target seat ID.");
        if (typeof meta.i === "number" && meta.i >= 0) {
          return { type: "action", i: meta.i };
        }
        entry = findLegalAction(view, function (a) {
          return a.kind === "shoot" && a.target === meta.target;
        });
        if (!entry) {
          throw new Error("[OLMCore] Illegal shoot dispatch: no legal entry for target=" + meta.target);
        }
        return { type: "action", i: entry.i };

      case "convert":
        if (meta.target == null) throw new Error("[OLMCore] convert requires target seat ID.");
        items = Array.isArray(meta.items) ? meta.items.map(resolveEngineId) : [];
        // NEVER emit { type: "action", i } for human Convert — always { type: "flip", target, items }
        return { type: "flip", target: meta.target, items: items };

      case "pass":
        return { type: "proceed" };

      case "inquest_steal":
        if (meta.autoConsumed) {
          // 0-Relic target already consumed WARRANT server-side — never send warrant_take
          return null;
        }
        if (meta.name && getRite(meta.name)) {
          throw new Error("[OLMCore] Strict Rule Lock: Rites cannot be stolen via inquest_steal (" + meta.name + ").");
        }
        return { type: "warrant_take", name: meta.name ? resolveEngineId(meta.name) : "" };

      case "pay_toll":
        if (meta.tier !== 6 && meta.tier !== 4) {
          throw new Error("[OLMCore] pay_toll requires tier 6 or 4 (got " + meta.tier + ").");
        }
        items = Array.isArray(meta.items) ? meta.items.map(resolveEngineId) : [];
        return { type: "tax", tier: meta.tier, items: items };

      case "skip_turn":
        return { type: "tax", tier: 0, items: [] };

      case "close":
        if (meta.menuId === "vision" && view && view.tutorial && view.tutorial.active && view.tutorial.awaiting_report_close) {
          return { type: "tutorial_ack", step_id: "cast_rite", step: view.tutorial.step || 9 };
        }
        return null;

      default:
        throw new Error("[OLMCore] Unknown semantic action: " + action);
    }
  }

  function inferSemanticAction(wireObj) {
    if (!wireObj || typeof wireObj !== "object") return "close";
    switch (wireObj.type) {
      case "action": return wireObj.kind === "shoot" ? "shoot" : "use_item";
      case "special": return "use_special";
      case "handler_seize": return "use_special";
      case "trade_offer": return "propose_trade";
      case "trade_respond": return "respond_trade";
      case "trade_withdraw": return "withdraw_trade";
      case "flip": return "convert";
      case "proceed": return "pass";
      case "warrant_take": return "inquest_steal";
      case "tax": return wireObj.tier === 0 ? "skip_turn" : "pay_toll";
      case "close": return "close";
      default: return wireObj.action || wireObj.type || "close";
    }
  }

  function dispatchAction(onAction, action, menuId, meta, view, onDispatch) {
    // 2-argument adapter for modules calling core.dispatchAction(ctx, wirePayload)
    if (typeof onAction === "object" && onAction !== null && typeof action === "object" && action !== null) {
      var ctxObj = onAction;
      var wireObj = action;
      var inferred = inferSemanticAction(wireObj);
      var env = {
        action: inferred,
        menuId: ctxObj.menuId || menuId || "unknown",
        wire: wireObj.type === "close" ? null : wireObj,
        meta: wireObj
      };
      if (typeof ctxObj.onAction === "function") ctxObj.onAction(env);
      if (env.wire !== null) {
        if (typeof ctxObj.onDispatch === "function") ctxObj.onDispatch(env.wire);
        else if (typeof ctxObj.send === "function") ctxObj.send(env.wire);
      }
      return env;
    }
    var enrichedMeta = {};
    if (meta) {
      for (var k in meta) {
        if (Object.prototype.hasOwnProperty.call(meta, k)) enrichedMeta[k] = meta[k];
      }
    }
    enrichedMeta.menuId = menuId;
    var wire = buildWireMessage(action, enrichedMeta, view);
    var payload = {
      action: action,
      menuId: menuId,
      wire: wire,
      meta: enrichedMeta
    };
    if (typeof onAction === "function") {
      onAction(payload);
    }
    if (wire !== null && typeof onDispatch === "function") {
      onDispatch(wire);
    }
    return payload;
  }

  return Object.freeze({
    MAX_TOTAL: MAX_TOTAL,
    MAX_PER_TYPE: MAX_PER_TYPE,
    MAX_COVER: MAX_COVER,
    PALETTE: PALETTE,
    RELIC_ORDER: RELIC_ORDER,
    RITE_ORDER: RITE_ORDER,
    RELICS: RELICS,
    RITES: RITES,
    getRelic: getRelic,
    getRite: getRite,
    getCatalogItem: getCatalogItem,
    getRelicPoints: getRelicPoints,
    resolveEngineId: resolveEngineId,
    resolveDisplayName: resolveDisplayName,
    escapeHtml: escapeHtml,
    el: el,
    createIconEl: createIconEl,
    createPortraitEl: createPortraitEl,
    createObeliskDivider: createObeliskDivider,
    createRiteAltarCanvas: createRiteAltarCanvas,
    createTradeDividerCanvas: createTradeDividerCanvas,
    createLedgerHeaderCanvas: createLedgerHeaderCanvas,
    createLockSigilCanvas: createLockSigilCanvas,
    ptsPips: ptsPips,
    gracePips: gracePips,
    allegianceBadge: allegianceBadge,
    createShell: createShell,
    findLegalAction: findLegalAction,
    buildWireMessage: buildWireMessage,
    dispatchAction: dispatchAction
  });
})();


  if (root) { root.OLMCore = OLMCore; }


  /* ==================== 3. sheets_sanctum.js ==================== */

/**
 * sheets_sanctum.js — Menu 1: RELICS & RITES OF THE ANGEL (The Sanctum)
 * One Last Mercy Phase 2B (meridian-782f2dc67d)
 *
 * Zero-dependency UMD/IIFE + CommonJS module attaching `renderSanctum` to `OLMMenus.sanctum`.
 * Enforces:
 *  - Upper section: RELICS · HELD X/8 (2-col desktop / stacked mobile) for all 6 Relics.
 *  - Strict 0% #FFFFFF inside locked/unowned/FULL GRACE/SEALED cards (.olm-locked + data-locked="true").
 *  - Architectural Chasm (>= 24px) bisected by OLMCore.createObeliskDivider().
 *  - Lower section: RITES OF THE ANGEL · 0 PTS · ANONYMOUS · ONE-SHOT in 3-col Cathedral-Arch Tabernacle.
 *  - Offscreen drawImage Rite icon compositing (Wave 3 P0-S1 / A1) & sealText override (A2).
 *  - Arterial Crimson (#C8102E) quarantine: ONLY active SEIZE in AIMING or timer < 10s (P0-S2 / C2).
 *  - Exact wire-faithful protocol payloads (action / special / handler_seize).
 */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  root.OLMMenus = root.OLMMenus || {};
  root.OLMMenus.sanctum = api.renderSanctum;
  root.OLMSanctum = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  var MAX_TOTAL = 8;
  var MAX_PER_TYPE = 3;
  var MAX_COVER = 5;

  var RELIC_ORDER = ["MAGNET", "SHAKEDOWN", "GEIGER", "POISON", "PASSPORT", "TERMS"];

  var RELIC_META = {
    MAGNET:    { name: "PURGE",   short: "PUR", icon: 3,  pts: 4, targeted: false, blurb: "EJECT ROUND · RELOADS IF EMPTY" },
    SHAKEDOWN: { name: "TOLL",    short: "TOL", icon: 22, pts: 6, targeted: true,  blurb: "ENEMY ONLY · PAY 6/4 OR SKIP" },
    GEIGER:    { name: "OMEN",    short: "OME", icon: 30, pts: 5, targeted: false, blurb: "COUNT LIVE ROUNDS IN NEXT 2" },
    POISON:    { name: "VENOM",   short: "VEN", icon: 11, pts: 5, targeted: false, blurb: "LIVE BLEEDS +1 · BLANK WASTES" },
    PASSPORT:  { name: "CHALICE", short: "CHA", icon: 4,  pts: 6, targeted: false, blurb: "+1 GRACE (MAX 5)" },
    TERMS:     { name: "OATH",    short: "OAT", icon: 43, pts: 4, targeted: true,  blurb: "CAN'T SHOOT YOU · 1 SHOT" },
  };

  var RITE_ORDER = ["WARRANT", "DRAGNET", "HANDLER"];

  // Concise blurbs calibrated for 375px/390px mobile Cathedral-Arch belly (Wave 3 P1-S4)
  var RITE_META = {
    WARRANT: { name: "INQUEST", short: "INQ", icon: 32, blurb: "SEARCH · STEAL 1" },
    DRAGNET: { name: "VISION",  short: "VIS", icon: 23, blurb: "SEE ALL HANDS" },
    HANDLER: { name: "SEIZE",   short: "SEI", icon: 33, blurb: "RE-AIM SHOT" },
  };

  function getCore(ctx) {
    return (ctx && ctx.core) || root.OLMCore || {};
  }

  function getDeco() {
    return root.DecoArt || null;
  }

  function normView(state) {
    if (!state) return {};
    return state.view || state;
  }

  function findMe(view) {
    var players = Array.isArray(view.players) ? view.players : [];
    for (var i = 0; i < players.length; i++) {
      if (players[i] && players[i].id === view.you) return players[i];
    }
    return { id: view.you, cover: 3, alive: true, team: "RED" };
  }

  function countHandTotal(hand) {
    var total = 0;
    if (!hand) return 0;
    for (var i = 0; i < RELIC_ORDER.length; i++) {
      total += Number(hand[RELIC_ORDER[i]] || 0);
    }
    return total;
  }

  function computeTimerSecs(view, ctx) {
    if (ctx && typeof ctx.remainingSecs === "number") return Math.max(0, ctx.remainingSecs);
    if (typeof view.remaining_secs === "number") return Math.max(0, view.remaining_secs);
    if (view.phase_ends_at != null) {
      var nowSec = typeof view.server_now === "number" ? view.server_now : Date.now() / 1000;
      return Math.max(0, Math.ceil(view.phase_ends_at - nowSec));
    }
    return null;
  }

  function phaseLabel(phase) {
    var p = String(phase || "").toLowerCase();
    if (p === "talk") return "TALK";
    if (p === "decision") return "DECIDE";
    if (p === "tax") return "TAX";
    if (p === "aiming") return "AIMING";
    return p ? p.toUpperCase() : "WAIT";
  }

  function isTaxSilent(view) {
    if (view.tax_silent) return true;
    var legal = Array.isArray(view.legal) ? view.legal : [];
    if (
      view.current === view.you &&
      String(view.phase || "").toLowerCase() === "decision" &&
      legal.length > 0 &&
      legal.every(function (a) { return a && a.kind === "shoot"; })
    ) {
      // Only treat as shoot-only lockout if player actually owns a Relic that would otherwise be legal
      var hand = view.your_hand || {};
      var me = findMe(view);
      var useLimit = typeof view.use_limit === "number" ? view.use_limit : 99;
      var useCounts = view.use_counts || {};
      for (var i = 0; i < RELIC_ORDER.length; i++) {
        var en = RELIC_ORDER[i];
        if ((hand[en] || 0) > 0 && (useCounts[en] || 0) < useLimit) {
          if (en === "PASSPORT" && (me.cover || 0) >= MAX_COVER) continue;
          if (en === "MAGNET" || en === "GEIGER" || en === "PASSPORT") return true;
        }
      }
    }
    return false;
  }

  /**
   * Authoritative 7-tier lockout precedence for Relics (w2_sanctum_design.md §2.4).
   * Returns { locked: boolean, tag: string|null, count: number, left: number, entries: Array }.
   */
  function resolveRelicLock(en, view) {
    var hand = view.your_hand || {};
    var count = Number(hand[en] || 0);
    var useLimit = typeof view.use_limit === "number"
      ? view.use_limit
      : (Array.isArray(view.players) ? view.players.filter(function (p) { return p && p.alive; }).length : 5);
    var used = Number((view.use_counts || {})[en] || 0);
    var left = Math.max(0, useLimit - used);
    var me = findMe(view);
    var phase = String(view.phase || "").toLowerCase();
    var isOwnTurn = view.winner == null && view.current === view.you && me.alive !== false;
    var legal = Array.isArray(view.legal) ? view.legal : [];
    var entries = legal.filter(function (a) { return a && a.kind === "item" && a.item === en; });

    if (count <= 0) {
      return { locked: true, tag: "NONE HELD", count: 0, left: left, entries: [] };
    }
    if (left <= 0) {
      return { locked: true, tag: "SEALED", count: count, left: 0, entries: [] };
    }
    if (en === "PASSPORT" && Number(me.cover || 0) >= MAX_COVER) {
      return { locked: true, tag: "FULL GRACE", count: count, left: left, entries: [] };
    }
    if (!isOwnTurn) {
      return { locked: true, tag: "WAIT TURN", count: count, left: left, entries: [] };
    }
    if (phase === "tax") {
      return { locked: true, tag: "PAY TOLL", count: count, left: left, entries: [] };
    }
    if (phase === "aiming") {
      return { locked: true, tag: "AIMING", count: count, left: left, entries: [] };
    }
    if (entries.length === 0) {
      if (isTaxSilent(view)) {
        return { locked: true, tag: "SHOOT ONLY", count: count, left: left, entries: [] };
      }
      if (en === "POISON") {
        return { locked: true, tag: "1 / TURN", count: count, left: left, entries: [] };
      }
      if (en === "SHAKEDOWN" || en === "TERMS") {
        return { locked: true, tag: "NO TARGET", count: count, left: left, entries: [] };
      }
      return { locked: true, tag: "LOCKED", count: count, left: left, entries: [] };
    }
    return { locked: false, tag: null, count: count, left: left, entries: entries };
  }

  /**
   * Resolves Rite availability & 4-state cathedral rendering flags.
   */
  function resolveRiteState(kind, view) {
    var specials = view.your_specials || {};
    var count = Number(specials[kind] || 0);
    var me = findMe(view);
    var phase = String(view.phase || "").toLowerCase();
    var isOwnTurn = view.winner == null && view.current === view.you && me.alive !== false;
    var silentTax = isTaxSilent(view);

    if (count <= 0) {
      return { active: false, spent: true, lethal: false, sealText: "SPENT", count: 0 };
    }

    if (kind === "HANDLER") {
      var seizeIds = Array.isArray(view.seize_ids) ? view.seize_ids : [];
      var canSeize = Boolean(view.handler_available) &&
        view.winner == null &&
        me.alive !== false &&
        view.current !== view.you &&
        (phase === "decision" || phase === "aiming") &&
        (seizeIds.length > 0 || view.seize_ids === undefined);
      if (canSeize) {
        var aiming = phase === "aiming";
        return {
          active: true,
          spent: false,
          lethal: aiming,
          sealText: aiming ? "LIVE · 5S" : "SEIZE NOW",
          count: count,
        };
      }
      return { active: false, spent: true, lethal: false, sealText: "REACTIVE", count: count };
    }

    // INQUEST (WARRANT) / VISION (DRAGNET)
    var canCast = isOwnTurn && (phase === "talk" || phase === "decision") && !silentTax && !view.warrant_pick;
    if (canCast) {
      return { active: true, spent: false, lethal: false, sealText: "ONE-SHOT", count: count };
    }
    return {
      active: false,
      spent: true,
      lethal: false,
      sealText: silentTax ? "SHOOT ONLY" : "WAIT TURN",
      count: count,
    };
  }

  /* ---- Fallback builders if an optional OLMCore helper isn't supplied ---- */

  function fallbackIconEl(key, opts) {
    var size = (opts && opts.size) || 32;
    var locked = Boolean(opts && opts.locked);
    var variant = locked ? "locked" : ((opts && opts.variant) || "clean");
    var span = document.createElement("span");
    span.className = "olm-icon ol-pixel" + (locked ? " olm-icon--locked" : "");
    span.setAttribute("data-icon", String(key));
    span.setAttribute("data-icon-variant", variant);
    span.style.display = "inline-block";
    span.style.width = size + "px";
    span.style.height = size + "px";
    var Deco = getDeco();
    if (Deco && Deco.Assets && typeof Deco.Assets.getIconCssStyle === "function") {
      var st = Deco.Assets.getIconCssStyle(key, size, variant);
      if (st) {
        span.style.backgroundImage = st.backgroundImage || "";
        span.style.backgroundSize = st.backgroundSize || "";
        span.style.backgroundPosition = st.backgroundPosition || "";
        span.style.backgroundRepeat = "no-repeat";
        span.style.imageRendering = "pixelated";
      }
    }
    return span;
  }

  function makeIcon(core, key, opts) {
    if (core && typeof core.createIconEl === "function") {
      var el = core.createIconEl(key, opts);
      if (el) {
        if (opts && opts.locked) {
          el.classList.add("olm-icon--locked");
          el.setAttribute("data-icon-variant", "locked");
        }
        return el;
      }
    }
    return fallbackIconEl(key, opts);
  }

  function makeLockSigilCanvas() {
    var c = document.createElement("canvas");
    c.className = "olm-sanctum-lock-sigil ol-pixel";
    c.width = 9;
    c.height = 11;
    c.style.width = "9px";
    c.style.height = "11px";
    c.style.display = "block";
    c.setAttribute("aria-hidden", "true");
    var Deco = getDeco();
    if (Deco && Deco.Menus && typeof Deco.Menus.drawPixelLockSigil === "function") {
      var ctx2d = c.getContext("2d");
      if (ctx2d) {
        ctx2d.imageSmoothingEnabled = false;
        Deco.Menus.drawPixelLockSigil(ctx2d, 0, 0, "#666666");
      }
    }
    return c;
  }

  function makePtsPips(core, pts, locked) {
    if (core && typeof core.ptsPips === "function") {
      var node = core.ptsPips(pts, { locked: locked, max: 6 });
      if (node) return node;
    }
    var c = document.createElement("canvas");
    c.className = "olm-sanctum-pips ol-pixel";
    c.width = 32;
    c.height = 7;
    c.style.width = "32px";
    c.style.height = "7px";
    c.style.display = "block";
    c.setAttribute("aria-hidden", "true");
    var Deco = getDeco();
    var ctx2d = c.getContext("2d");
    if (ctx2d && Deco && Deco.Menus && typeof Deco.Menus.drawCostPip === "function") {
      ctx2d.imageSmoothingEnabled = false;
      for (var i = 0; i < 6; i++) {
        var filled = !locked && i < pts;
        var color = locked ? "#666666" : (filled ? "#FFFFFF" : "#444444");
        Deco.Menus.drawCostPip(ctx2d, 1 + i * 5, 1, color, filled);
      }
    }
    return c;
  }

  function makeObeliskDivider(core, lethal) {
    var isDesktop = typeof window !== "undefined" ? window.innerWidth >= 768 : true;
    var obW = isDesktop ? 575 : 301;
    if (core && typeof core.createObeliskDivider === "function") {
      var node = core.createObeliskDivider(obW, { lethal: lethal });
      if (node) return node;
    }
    var wrap = document.createElement("div");
    wrap.className = "olm-obelisk-divider";
    var c = document.createElement("canvas");
    c.className = "olm-sanctum-chasm__canvas ol-pixel";
    c.setAttribute("aria-hidden", "true");
    c.style.display = "block";
    var Deco = getDeco();
    var isDesktop = typeof window !== "undefined" && window.innerWidth >= 768;
    var w = isDesktop ? 575 : 317;
    if (Deco && typeof Deco.snapOdd === "function") w = Deco.snapOdd(w);
    if (Deco && typeof Deco.mountPixelCanvas === "function" && Deco.Primitives) {
      var mounted = Deco.mountPixelCanvas(c, w, 13, 1);
      Deco.Primitives.drawObeliskDivider(mounted.ctx, 0, 6, w, {
        weight: "standard",
        color: lethal ? "#C8102E" : "#FFFFFF",
        ruleColor: "#666666",
        lethal: lethal,
      });
    }
    wrap.appendChild(c);
    return wrap;
  }

  /**
   * Renders a Cathedral-Arch Rite Altar canvas via OLMCore.createRiteAltarCanvas or DecoArt fallback.
   * Implements Wave 3 Binding Fixes:
   *  - P0-S1 / A1: Offscreen 16x16 canvas + ctx.drawImage (NEVER putImageData onto altar ctx)
   *  - A2: Overwrite hardcoded "SPENT" seal when spent:true with WAIT TURN / REACTIVE
   */
  function makeRiteAltarCanvas(core, kind, meta, rState, isDesktop) {
    var w = isDesktop ? (rState.spent ? 189 : 195) : (rState.spent ? 99 : 105);
    var h = isDesktop ? (rState.spent ? 172 : 178) : (rState.spent ? 140 : 146);
    var Deco = getDeco();
    if (Deco && typeof Deco.snapOdd === "function") w = Deco.snapOdd(w);

    if (core && typeof core.createRiteAltarCanvas === "function") {
      var coreCanvas = core.createRiteAltarCanvas({
        rite: kind,
        icon: meta.icon,
        width: w,
        height: h,
        spent: rState.spent,
        locked: rState.spent,
        lethal: rState.lethal,
        sealText: rState.sealText,
      });
      if (coreCanvas) return { el: coreCanvas, width: w, height: h, metaRect: coreCanvas._altarRect || null };
    }

    var c = document.createElement("canvas");
    c.className = "olm-rite-altar__canvas ol-pixel";
    c.style.display = "block";
    c.style.width = w + "px";
    c.style.height = h + "px";
    c.setAttribute("aria-hidden", "true");

    var rect = null;
    if (Deco && Deco.Menus && typeof Deco.Menus.drawRiteAltarFrame === "function") {
      rect = Deco.Menus.drawRiteAltarFrame(c, {
        width: w,
        height: h,
        spent: rState.spent,
        locked: rState.spent,
        lethal: rState.lethal,
        title: "",
        sealText: rState.sealText,
      });

      var ctx2d = c.getContext("2d");
      if (ctx2d && rect && rect.medallion) {
        ctx2d.imageSmoothingEnabled = false;

        // Wave 3 Fix A2: drawRiteAltarFrame hardcodes "SPENT" when spent:true; replace with actual sealText
        if (rState.spent && rState.sealText !== "SPENT" && rect.seal && Deco.Menus.drawPixelText) {
          ctx2d.fillStyle = "#000000";
          ctx2d.fillRect(rect.seal.x + 2, rect.seal.y + 2, Math.max(0, rect.seal.w - 4), Math.max(0, rect.seal.h - 4));
          Deco.Menus.drawPixelText(ctx2d, rState.sealText, rect.medallion.cx, rect.seal.y + 5, "#666666", 1, 1, true);
        }

        // Wave 3 Fix P0-S1 / A1: Composite sanitized 16x16 icon via offscreen canvas + ctx.drawImage
        var compositeIcon = function () {
          if (!Deco.drawMysteryIcon) return;
          // If spent, clear only the inner padlock region inside Manhattan diamond before compositing muted icon
          if (rState.spent && rState.count > 0) {
            ctx2d.fillStyle = "#000000";
            ctx2d.fillRect(Math.round(rect.medallion.cx - 5), Math.round(rect.medallion.cy - 6), 11, 13);
          }
          // On SPENT (count === 0), preserve the built-in #666666 padlock or show muted icon cleanly
          var variant = rState.spent ? "muted" : (rState.lethal ? "crimson" : "clean");
          if (rState.spent && rState.count === 0) {
            // Clear padlock only if we want the muted Rite icon visible; keep diamond walls intact
            ctx2d.fillStyle = "#000000";
            ctx2d.fillRect(Math.round(rect.medallion.cx - 5), Math.round(rect.medallion.cy - 6), 11, 13);
          }
          var off = document.createElement("canvas");
          off.width = 16;
          off.height = 16;
          Deco.drawMysteryIcon(off, meta.icon, {
            scale: 1,
            variant: variant,
            lethal: rState.lethal,
            stripBezel: true,
            transparentBg: true,
          });
          ctx2d.imageSmoothingEnabled = false;
          ctx2d.drawImage(off, Math.round(rect.medallion.cx - 8), Math.round(rect.medallion.cy - 8));
        };

        if (Deco.Assets && typeof Deco.Assets.getCachedImages === "function" && Deco.Assets.getCachedImages()) {
          compositeIcon();
        } else if (typeof Deco.ready === "function") {
          Deco.ready().then(compositeIcon);
        }
      }
    }

    return { el: c, width: w, height: h, metaRect: rect };
  }

  function dispatch(core, ctx, payload) {
    if (core && typeof core.dispatchAction === "function") {
      core.dispatchAction(ctx, payload);
      return;
    }
    if (ctx && typeof ctx.dispatchAction === "function") {
      ctx.dispatchAction(payload);
      return;
    }
    if (ctx && typeof ctx.onAction === "function") {
      ctx.onAction(payload);
      return;
    }
    if (ctx && typeof ctx.send === "function") {
      ctx.send(payload);
    }
  }

  function openTargetPickerOrDispatch(core, ctx, pickerSpec, fallbackPayload) {
    if (ctx && typeof ctx.openTargetPicker === "function") {
      ctx.openTargetPicker(pickerSpec);
      return;
    }
    if (core && typeof core.openTargetPicker === "function") {
      core.openTargetPicker(ctx, pickerSpec);
      return;
    }
    dispatch(core, ctx, fallbackPayload);
  }

  /**
   * Main renderer: `renderSanctum(state, ctx)` -> HTMLElement
   */
  function renderSanctum(state, ctx) {
    ctx = ctx || {};
    var core = getCore(ctx);
    var view = normView(state);
    var me = findMe(view);
    var hand = view.your_hand || {};
    var totalHeld = countHandTotal(hand);
    var living = Array.isArray(view.players)
      ? view.players.filter(function (p) { return p && p.alive; })
      : [];
    var useLimit = typeof view.use_limit === "number" ? view.use_limit : Math.max(1, living.length);
    var phase = String(view.phase || "").toLowerCase();
    var secs = computeTimerSecs(view, ctx);
    var isOwnTurn = view.winner == null && view.current === view.you && me.alive !== false;

    var seizeState = resolveRiteState("HANDLER", view);
    var seizeAiming = seizeState.active && seizeState.lethal;

    // Crimson Quarantine: timer notch ignites crimson in AIMING, DECIDE, TAX, or secs < 10 (0% crimson in calm TALK)
    var timerUrgent = phase === "aiming" || phase === "decision" || phase === "tax" || (secs != null && secs < 10);

    // Subtitle rubric
    var subtitle = "THE SANCTUM · INSPECT ONLY";
    if (seizeAiming) {
      subtitle = "LIVE THREAT · SEIZE ARMED";
    } else if (seizeState.active) {
      subtitle = "THE SANCTUM · SEIZE AVAILABLE";
    } else if (isOwnTurn && (phase === "tax" || isTaxSilent(view))) {
      subtitle = "THE SANCTUM · LOCKED BY TOLL";
    } else if (isOwnTurn && (phase === "talk" || phase === "decision")) {
      subtitle = "THE SANCTUM · SELECT TO INVOKE";
    }

    var timerText = secs != null
      ? (Math.floor(secs / 60) + ":" + String(Math.floor(secs % 60)).padStart(2, "0"))
      : "--:--";
    var timerMeta = phaseLabel(phase) + (view.round ? " · R" + String(view.round).padStart(2, "0") : "");
    var closeHandler = function (reason) {
      if (typeof ctx.onClose === "function") ctx.onClose(reason || "user");
      else dispatch(core, ctx, { type: "close" });
    };

    var shellRes = null;
    if (core && typeof core.createShell === "function") {
      shellRes = core.createShell({
        id: "sanctum",
        title: "RELICS & RITES OF THE ANGEL",
        subtitle: subtitle,
        lethal: seizeAiming,
        mandatory: false,
        className: "olm-sheet--sanctum",
        timerText: timerText,
        timerMeta: timerMeta,
        timerUrgent: timerUrgent,
        tabRailEl: ctx.tabRailEl || null,
        footerLeft: "RITES · 0 PTS · NEVER FINED · ANONYMOUS",
        onClose: closeHandler,
      });
    }

    var shellEl, bodyEl;
    if (shellRes && shellRes.shell && shellRes.body) {
      shellEl = shellRes.shell;
      bodyEl = shellRes.body;
    } else if (shellRes && shellRes.nodeType === 1) {
      shellEl = shellRes;
      bodyEl = shellRes._olmBodyInner || (shellRes.querySelector && shellRes.querySelector(".olm-body__inner, .olm-body")) || shellRes;
    } else {
      shellEl = document.createElement("section");
      shellEl.className = "olm-shell ol-sheet-shell ol-sanctum-frame olm-sheet--sanctum" + (seizeAiming ? " olm-shell--lethal" : "");
      shellEl.setAttribute("data-sheet", "sanctum");
      shellEl.setAttribute("data-lethal", seizeAiming ? "true" : "false");

      var header = document.createElement("header");
      header.className = "olm-header";
      var titles = document.createElement("div");
      titles.className = "olm-header__titles";
      var h1 = document.createElement("h1");
      h1.className = "olm-header__title";
      h1.textContent = "RELICS & RITES OF THE ANGEL";
      var sub = document.createElement("p");
      sub.className = "olm-header__sub";
      sub.textContent = subtitle;
      titles.appendChild(h1);
      titles.appendChild(sub);

      var notch = document.createElement("div");
      notch.className = "olm-timer-notch" + (timerUrgent ? " olm-timer-notch--lethal" : "");
      notch.setAttribute("data-timer-notch", "");
      var clockSpan = document.createElement("span");
      clockSpan.className = "olm-timer-notch__clock";
      clockSpan.textContent = secs != null
        ? (Math.floor(secs / 60) + ":" + String(Math.floor(secs % 60)).padStart(2, "0"))
        : "--:--";
      var metaSpan = document.createElement("span");
      metaSpan.className = "olm-timer-notch__meta";
      metaSpan.textContent = phaseLabel(phase);
      notch.appendChild(clockSpan);
      notch.appendChild(metaSpan);

      header.appendChild(titles);
      header.appendChild(notch);
      shellEl.appendChild(header);

      var bodyWrap = document.createElement("main");
      bodyWrap.className = "olm-body";
      bodyEl = document.createElement("div");
      bodyEl.className = "olm-body__inner";
      bodyWrap.appendChild(bodyEl);
      shellEl.appendChild(bodyWrap);

      var footer = document.createElement("footer");
      footer.className = "olm-footer";
      var fMeta = document.createElement("div");
      fMeta.className = "olm-footer__meta";
      fMeta.textContent = "RITES · 0 PTS · NEVER FINED · ANONYMOUS";
      var fActions = document.createElement("div");
      fActions.className = "olm-footer__actions";
      var closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "olm-btn olm-btn--secondary";
      closeBtn.textContent = "✕ CLOSE";
      closeBtn.addEventListener("click", function () {
        if (ctx.onClose) ctx.onClose();
        else dispatch(core, ctx, { type: "close" });
      });
      fActions.appendChild(closeBtn);
      footer.appendChild(fMeta);
      footer.appendChild(fActions);
      shellEl.appendChild(footer);
    }

    var isDesktop = typeof window !== "undefined" ? window.innerWidth >= 768 : true;

    /* =====================================================================
     * ZONE 1: UPPER — RELICS · HELD X/8 (2-col desktop / stacked mobile)
     * ===================================================================== */
    var relicsZone = document.createElement("section");
    relicsZone.className = "olm-sanctum-zone olm-sanctum-zone--relics";
    relicsZone.setAttribute("aria-label", "Relics");

    var relicsBanner = document.createElement("div");
    relicsBanner.className = "olm-sanctum-banner";
    var relicsTitle = document.createElement("span");
    relicsTitle.className = "olm-sanctum-banner__title";
    relicsTitle.textContent = "RELICS · HELD " + totalHeld + "/" + MAX_TOTAL;
    var relicsMeta = document.createElement("span");
    relicsMeta.className = "olm-sanctum-banner__meta";
    relicsMeta.textContent = "MAX " + MAX_PER_TYPE + "/TYPE · CAP " + useLimit;
    relicsBanner.appendChild(relicsTitle);
    relicsBanner.appendChild(relicsMeta);
    relicsZone.appendChild(relicsBanner);

    var relicGrid = document.createElement("div");
    relicGrid.className = "olm-sanctum-relic-grid";
    relicGrid.setAttribute("role", "list");

    RELIC_ORDER.forEach(function (en) {
      var meta = RELIC_META[en];
      var lock = resolveRelicLock(en, view);

      var card = document.createElement("button");
      card.type = "button";
      card.setAttribute("role", "listitem");
      card.setAttribute("data-relic", en);
      card.setAttribute("data-locked", lock.locked ? "true" : "false");

      if (lock.locked) {
        card.className = "olm-sanctum-relic olm-locked ol-locked is-empty";
        card.disabled = true;
        card.setAttribute("aria-disabled", "true");
      } else {
        card.className = "olm-sanctum-relic";
        card.setAttribute("data-action-kind", "item");
      }

      // Left: 36x36 square well holding 32x32 sanitized DecoArt.Assets icon
      var well = document.createElement("span");
      well.className = "olm-sanctum-relic__well";
      well.setAttribute("aria-hidden", "true");
      well.appendChild(makeIcon(core, en, { size: 32, locked: lock.locked }));

      // Center: Name + state/cap tag + crisp 1-line effect
      var mainCol = document.createElement("span");
      mainCol.className = "olm-sanctum-relic__main";

      var headRow = document.createElement("span");
      headRow.className = "olm-sanctum-relic__head";

      var nameEl = document.createElement("span");
      nameEl.className = "olm-sanctum-relic__name";
      nameEl.textContent = meta.name;
      headRow.appendChild(nameEl);

      if (lock.locked) {
        var lockBadge = document.createElement("span");
        lockBadge.className = "olm-sanctum-lock-badge";
        lockBadge.appendChild(makeLockSigilCanvas());
        var lockText = document.createElement("span");
        lockText.textContent = lock.tag;
        lockBadge.appendChild(lockText);
        headRow.appendChild(lockBadge);
      } else if (lock.left <= 2) {
        var leftEl = document.createElement("span");
        leftEl.className = "olm-sanctum-relic__left";
        leftEl.textContent = lock.left + " LEFT";
        headRow.appendChild(leftEl);
      }

      var blurbEl = document.createElement("span");
      blurbEl.className = "olm-sanctum-relic__blurb";
      blurbEl.textContent = meta.blurb;

      mainCol.appendChild(headRow);
      mainCol.appendChild(blurbEl);

      // Right: xN pill + sculpted 6-diamond PTS pips + PTS label
      var plaque = document.createElement("span");
      plaque.className = "olm-sanctum-relic__plaque";

      var qtyEl = document.createElement("span");
      qtyEl.className = "olm-sanctum-qty";
      qtyEl.textContent = "×" + lock.count;

      var pipsEl = makePtsPips(core, meta.pts, lock.locked);

      var ptsEl = document.createElement("span");
      ptsEl.className = "olm-sanctum-pts";
      ptsEl.textContent = meta.pts + " PTS";

      plaque.appendChild(qtyEl);
      plaque.appendChild(pipsEl);
      plaque.appendChild(ptsEl);

      card.appendChild(well);
      card.appendChild(mainCol);
      card.appendChild(plaque);

      if (!lock.locked) {
        card.addEventListener("click", function () {
          var entries = lock.entries;
          var untargeted = entries.find(function (a) { return a.target == null; });
          if (untargeted && !meta.targeted) {
            var payload = typeof untargeted.i === "number"
              ? { type: "action", i: untargeted.i }
              : { type: "use_item", item: en };
            dispatch(core, ctx, payload);
            return;
          }
          // Targeted Relic (TOLL / OATH): open target picker with exact legal entries
          var targetIds = entries
            .map(function (a) { return a.target; })
            .filter(function (id) { return id != null; });
          openTargetPickerOrDispatch(
            core,
            ctx,
            {
              mode: "item",
              item: en,
              title: meta.name + " — SELECT SOUL",
              legalTargets: targetIds,
              entries: entries,
              onSelect: function (targetId) {
                var match = entries.find(function (a) { return a.target === targetId; });
                var payload = match && typeof match.i === "number"
                  ? { type: "action", i: match.i }
                  : { type: "use_item", item: en, target: targetId };
                dispatch(core, ctx, payload);
              },
            },
            { type: "use_item", item: en, needsTarget: true, legalTargets: targetIds }
          );
        });
      }

      relicGrid.appendChild(card);
    });

    relicsZone.appendChild(relicGrid);
    bodyEl.appendChild(relicsZone);

    /* =====================================================================
     * ZONE 2: ARCHITECTURAL CHASM (>= 24px) + Obelisk Divider
     * ===================================================================== */
    var chasm = document.createElement("div");
    chasm.className = "olm-sanctum-chasm";
    chasm.setAttribute("aria-hidden", "true");
    chasm.appendChild(makeObeliskDivider(core, seizeAiming));
    bodyEl.appendChild(chasm);

    /* =====================================================================
     * ZONE 3: LOWER — RITES OF THE ANGEL (3-Col Cathedral-Arch Tabernacle)
     * ===================================================================== */
    var ritesZone = document.createElement("section");
    ritesZone.className = "olm-sanctum-zone olm-sanctum-zone--rites";
    ritesZone.setAttribute("aria-label", "Rites of the Angel");

    var ritesBanner = document.createElement("div");
    ritesBanner.className = "olm-sanctum-banner olm-sanctum-banner--rites" + (seizeAiming ? " is-lethal" : "");
    ritesBanner.setAttribute("data-lethal", seizeAiming ? "true" : "false");
    var ritesTitle = document.createElement("span");
    ritesTitle.className = "olm-sanctum-banner__title";
    ritesTitle.textContent = "RITES OF THE ANGEL";
    var ritesMeta = document.createElement("span");
    ritesMeta.className = "olm-sanctum-banner__meta";
    ritesMeta.textContent = "0 PTS · ANONYMOUS · ONE-SHOT";
    ritesBanner.appendChild(ritesTitle);
    ritesBanner.appendChild(ritesMeta);
    ritesZone.appendChild(ritesBanner);

    var riteGrid = document.createElement("div");
    riteGrid.className = "olm-sanctum-rite-grid";
    riteGrid.setAttribute("role", "list");

    RITE_ORDER.forEach(function (kind) {
      var meta = RITE_META[kind];
      var rState = resolveRiteState(kind, view);

      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("role", "listitem");
      btn.setAttribute("data-rite", kind);
      btn.setAttribute("data-locked", rState.active ? "false" : "true");
      btn.setAttribute("data-lethal", rState.lethal ? "true" : "false");

      var cls = "olm-rite-altar";
      if (!rState.active) {
        cls += " olm-locked ol-locked";
        btn.disabled = true;
        btn.setAttribute("aria-disabled", "true");
      }
      if (rState.lethal) {
        cls += " olm-rite-altar--crimson";
      }
      btn.className = cls;

      var altar = makeRiteAltarCanvas(core, kind, meta, rState, isDesktop);
      btn.appendChild(altar.el);

      // Position copy strictly inside the obsidian belly between diamond medallion & bottom seal
      var copy = document.createElement("span");
      copy.className = "olm-rite-altar__copy";
      if (altar.metaRect && altar.metaRect.medallion && altar.metaRect.seal) {
        var topPx = Math.round(altar.metaRect.medallion.cy + altar.metaRect.medallion.r + 5);
        var botPx = Math.round(altar.height - altar.metaRect.seal.y + 3);
        copy.style.top = topPx + "px";
        copy.style.bottom = botPx + "px";
      }

      var rName = document.createElement("span");
      rName.className = "olm-rite-altar__name";
      rName.textContent = meta.name;

      var rBlurb = document.createElement("span");
      rBlurb.className = "olm-rite-altar__blurb";
      rBlurb.textContent = meta.blurb;

      copy.appendChild(rName);
      copy.appendChild(rBlurb);
      btn.appendChild(copy);

      if (rState.active) {
        btn.addEventListener("click", function () {
          if (kind === "DRAGNET") {
            dispatch(core, ctx, { type: "special", kind: "DRAGNET" });
            return;
          }
          if (kind === "WARRANT") {
            var others = living
              .filter(function (p) { return p.id !== view.you; })
              .map(function (p) { return p.id; });
            openTargetPickerOrDispatch(
              core,
              ctx,
              {
                mode: "special",
                kind: "WARRANT",
                title: "INQUEST — SELECT SOUL",
                legalTargets: others,
                onSelect: function (targetId) {
                  dispatch(core, ctx, { type: "special", kind: "WARRANT", target: targetId });
                },
              },
              { type: "special", kind: "WARRANT", needsTarget: true, legalTargets: others }
            );
            return;
          }
          if (kind === "HANDLER") {
            var seizeIds = Array.isArray(view.seize_ids) ? view.seize_ids.slice() : [];
            // Defensive 1v1 self-redirect block (engine/room also enforces)
            if (living.length === 2) {
              seizeIds = seizeIds.filter(function (id) { return id !== view.current; });
            }
            openTargetPickerOrDispatch(
              core,
              ctx,
              {
                mode: "seize",
                kind: "HANDLER",
                title: "SEIZE — RE-AIM SHOT",
                lethal: true,
                legalTargets: seizeIds,
                onSelect: function (targetId) {
                  dispatch(core, ctx, { type: "handler_seize", target: targetId, gen: view.gen });
                },
              },
              { type: "handler_seize", needsTarget: true, legalTargets: seizeIds, gen: view.gen }
            );
          }
        });
      }

      riteGrid.appendChild(btn);
    });

    ritesZone.appendChild(riteGrid);
    bodyEl.appendChild(ritesZone);

    return shellEl;
  }

  return {
    renderSanctum: renderSanctum,
    resolveRelicLock: resolveRelicLock,
    resolveRiteState: resolveRiteState,
    RELIC_ORDER: RELIC_ORDER,
    RELIC_META: RELIC_META,
    RITE_ORDER: RITE_ORDER,
    RITE_META: RITE_META,
  };
});


  /* ==================== 4. sheets_trade.js ==================== */

/* ============================================================================
 * One Last Mercy — Phase 2B (meridian-782f2dc67d)
 * Menu 2: EXCHANGE DESK (`sheets_trade.js`)
 *
 * Implements `renderExchangeDesk(state, ctx)` -> `OLMMenus.exchange`.
 * Uses exact `OLMCore` signatures from `sheets_core.js` and exact CSS classes
 * from `menus_sanctum_trade.css` + `menus_core.css`.
 *
 * Strictly enforces:
 *   - Direct `.olm-shell-stack` return from `OLMCore.createShell` (no outer
 *     wrapper breaking flex scroll height or leaking locked pixels behind footer)
 *   - 0% Arterial Crimson (#C8102E) inside Exchange Desk body & footer
 *   - 0% warm/gold/chroma pixels (sanitized DecoArt.Assets + 1-bit SVG/Canvas)
 *   - 0% #FFFFFF pixels inside .olm-locked / [data-locked="true"] elements
 *   - Compact 3x2 Relic Dock: x0 sits in .olm-locked (1px dotted #666666) and
 *     switches cleanly to hollow double-hairline .olm-bluff-chip (NOT .olm-locked)
 *     when intentionally added to YOU GIVE
 *   - Complete lifecycle: Compose (SEND OFFER / CANCEL), Outgoing Pending
 *     (WITHDRAW / CLOSE), Incoming Sealed Offer (✓ ACCEPT / ✕ DECLINE / COUNTER)
 * ============================================================================ */

(function (global) {
  "use strict";

  var MAX_PER_TYPE = 3;
  var MAX_TOTAL = 8;
  var MAX_SIDE_ITEMS = 11; // Server guard: MAX_TOTAL + 3

  function requireCore() {
    var core = (typeof OLMCore !== "undefined" && OLMCore) ||
               (global && global.OLMCore) ||
               null;
    if (!core) {
      throw new Error("[sheets_trade] OLMCore is required before rendering Menu 2.");
    }
    return core;
  }

  // ---------------------------------------------------------------------------
  // State Normalization (supports both wrapped { view, ... } and flat view)
  // ---------------------------------------------------------------------------

  function unwrapTradeState(rawState) {
    if (!rawState || typeof rawState !== "object") return {};
    var base = (rawState.view && typeof rawState.view === "object") ? rawState.view : rawState;
    var merged = {};
    var k;
    for (k in base) {
      if (Object.prototype.hasOwnProperty.call(base, k)) merged[k] = base[k];
    }
    var overrides = ["roster", "portraits", "timer", "trade", "round", "secs", "remaining_secs", "timerText", "pending_offer"];
    for (var i = 0; i < overrides.length; i++) {
      var key = overrides[i];
      if (rawState[key] != null) merged[key] = rawState[key];
    }
    return merged;
  }

  function formatTimer(state) {
    var phaseRaw = String((state && state.phase) || "talk").toUpperCase();
    var secs = null;
    if (state && state.timer && typeof state.timer.secs === "number") {
      secs = state.timer.secs;
    } else if (state && typeof state.remaining_secs === "number") {
      secs = state.remaining_secs;
    } else if (state && typeof state.secs === "number") {
      secs = state.secs;
    } else if (state && typeof state.phase_ends_at === "number" && typeof state.server_now === "number") {
      secs = Math.max(0, state.phase_ends_at - state.server_now);
    }

    var timerText = (state && typeof state.timerText === "string" && state.timerText)
      ? state.timerText
      : (secs != null
        ? (Math.floor(Math.max(0, secs) / 60) + ":" + ("0" + Math.floor(Math.max(0, secs) % 60)).slice(-2))
        : "0:48");

    var urgentFromTimer = Boolean(state && state.timer && state.timer.urgent);
    var timerUrgent = urgentFromTimer ||
                      phaseRaw === "AIMING" ||
                      phaseRaw === "DECISION" ||
                      phaseRaw === "TAX" ||
                      (secs != null && secs < 10);

    var roundTag = (state && state.round != null) ? (" · R" + ("0" + state.round).slice(-2)) : "";
    return {
      timerText: timerText,
      timerMeta: phaseRaw + roundTag,
      timerUrgent: timerUrgent
    };
  }

  function isDesktopViewport() {
    return (global.innerWidth || 390) >= 900;
  }

  function isHorizontalPlinth() {
    return (global.innerWidth || 390) >= 640;
  }

  function getPlayerById(state, id) {
    var players = (state && Array.isArray(state.players)) ? state.players : [];
    for (var i = 0; i < players.length; i++) {
      if (players[i] && String(players[i].id) === String(id)) return players[i];
    }
    return null;
  }

  function getPlayerName(state, id) {
    if (state && state.roster && state.roster[id] != null) return String(state.roster[id]);
    var p = getPlayerById(state, id);
    if (p && p.name) return String(p.name);
    return "P" + String(id);
  }

  function getPortraitIdx(state, id) {
    if (state && state.portraits && state.portraits[id] != null) return state.portraits[id] | 0;
    var p = getPlayerById(state, id);
    if (p && p.portrait != null) return p.portrait | 0;
    return ((Number(id) | 0) % 12 + 12) % 12;
  }

  function getEligiblePartners(state) {
    var players = (state && Array.isArray(state.players)) ? state.players : [];
    var youId = state.you != null ? state.you : 0;
    var me = getPlayerById(state, youId);
    var tradeCfg = (state.trade && typeof state.trade === "object") ? state.trade : null;

    if (tradeCfg && Array.isArray(tradeCfg.partners) && tradeCfg.partners.length) {
      return tradeCfg.partners.slice();
    }

    var allies = [];
    var others = [];
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (!p || !p.alive || String(p.id) === String(youId)) continue;
      others.push(p);
      if (!me || !me.team || p.team === me.team) {
        allies.push(p);
      }
    }
    if (allies.length > 0) return allies;
    if (tradeCfg && tradeCfg.allowAnyPartner) return others;
    return allies;
  }

  function arrayToCountMap(core, input) {
    var map = {};
    if (Array.isArray(input)) {
      for (var i = 0; i < input.length; i++) {
        var item = core.getCatalogItem(input[i]);
        if (item) map[item.id] = (map[item.id] || 0) + 1;
      }
    } else if (input && typeof input === "object") {
      var keys = Object.keys(input);
      for (var j = 0; j < keys.length; j++) {
        var it = core.getCatalogItem(keys[j]);
        var n = Math.max(0, Math.min(MAX_PER_TYPE, input[keys[j]] | 0));
        if (it && n > 0) map[it.id] = n;
      }
    }
    return map;
  }

  function countMapToArray(core, map) {
    var out = [];
    if (!map) return out;
    for (var i = 0; i < core.RELIC_ORDER.length; i++) {
      var k = core.RELIC_ORDER[i];
      var n = Math.max(0, map[k] | 0);
      for (var c = 0; c < n; c++) out.push(k);
    }
    return out;
  }

  function sumCountMap(map) {
    var total = 0;
    if (!map) return 0;
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) {
      total += Math.max(0, map[keys[i]] | 0);
    }
    return total;
  }

  function sumPoints(core, map) {
    var pts = 0;
    if (!map) return 0;
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) {
      var n = Math.max(0, map[keys[i]] | 0);
      pts += core.getRelicPoints(keys[i]) * n;
    }
    return pts;
  }

  function formatItemSummary(core, map) {
    var parts = [];
    var keys = Object.keys(map || {});
    for (var i = 0; i < keys.length; i++) {
      var n = map[keys[i]] | 0;
      if (n <= 0) continue;
      var label = core.resolveDisplayName(keys[i]);
      parts.push(n > 1 ? (label + " x" + n) : label);
    }
    return parts.length ? parts.join(" + ") : "NOTHING";
  }

  function makeParityScaleSvg() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "olm-parity-bar__scale ol-pixel");
    svg.setAttribute("width", "15");
    svg.setAttribute("height", "13");
    svg.setAttribute("viewBox", "0 0 15 13");
    svg.setAttribute("shape-rendering", "crispEdges");
    svg.setAttribute("aria-hidden", "true");

    var rects = [
      [7, 0, 1, 11, "#FFFFFF"],
      [4, 11, 7, 1, "#FFFFFF"],
      [2, 2, 11, 1, "#FFFFFF"],
      [2, 3, 1, 4, "#888888"],
      [12, 3, 1, 4, "#888888"],
      [0, 7, 5, 2, "#FFFFFF"],
      [10, 7, 5, 2, "#FFFFFF"]
    ];
    for (var i = 0; i < rects.length; i++) {
      var r = document.createElementNS(ns, "rect");
      r.setAttribute("x", String(rects[i][0]));
      r.setAttribute("y", String(rects[i][1]));
      r.setAttribute("width", String(rects[i][2]));
      r.setAttribute("height", String(rects[i][3]));
      r.setAttribute("fill", rects[i][4]);
      svg.appendChild(r);
    }
    return svg;
  }

  function initDraftState(core, state, ctx) {
    var partners = getEligiblePartners(state);
    var trade = (state.trade && typeof state.trade === "object") ? state.trade : null;
    var po = state.pending_offer || (trade && trade.pending_offer) || null;
    var modeOpt = (ctx && ctx.mode) || (trade && trade.mode) || null;

    var mode;
    if (modeOpt) {
      mode = String(modeOpt).toLowerCase();
    } else if (po && String(po.to) === String(state.you)) {
      mode = "incoming";
    } else if (po && String(po.from) === String(state.you)) {
      mode = "outgoing";
    } else if (state.phase === "talk" && String(state.current) === String(state.you) && !state.warrant_pick && partners.length > 0) {
      mode = "compose";
    } else {
      mode = "locked";
    }

    var selectedPartnerId = null;
    if (trade && trade.partnerId != null) {
      selectedPartnerId = trade.partnerId;
    } else if (trade && trade.to != null) {
      selectedPartnerId = trade.to;
    } else if (partners.length > 0) {
      selectedPartnerId = partners[0].id;
    }

    return {
      mode: mode,
      partnerId: selectedPartnerId,
      activeTray: (trade && trade.activeTray === "want") ? "want" : "give",
      give: arrayToCountMap(core, trade && trade.give ? trade.give : null),
      want: arrayToCountMap(core, trade && trade.want ? trade.want : null),
      pendingOffer: po
    };
  }

  // ---------------------------------------------------------------------------
  // Main Renderer: renderExchangeDesk(state, ctx)
  // ---------------------------------------------------------------------------

  function renderExchangeDesk(rawState, ctx) {
    var core = requireCore();
    var state = unwrapTradeState(rawState);
    ctx = ctx || {};

    var draft = initDraftState(core, state, ctx);
    var timer = formatTimer(state);

    var exchangeWrap = core.el("div", { class: "olm-exchange" });
    var footerLeftNode = core.el("span", { class: "olm-exchange-footer-meta" });
    var footerRightNode = core.el("div", {
      class: "olm-exchange-footer-btns",
      style: { display: "flex", alignItems: "center", gap: "8px", width: "100%", justifyContent: "flex-end" }
    });

    function handleClose() {
      core.dispatchAction(ctx.onAction, "close", "exchange", {}, state, ctx.onDispatch);
      if (typeof ctx.onClose === "function") ctx.onClose("user");
    }

    var stackEl = core.createShell({
      id: "exchange",
      title: "EXCHANGE DESK",
      subtitle: "SEAL AN OFFER · TALK PHASE",
      timerText: timer.timerText,
      timerMeta: timer.timerMeta,
      timerUrgent: timer.timerUrgent,
      lethal: false, // Strict 0% Crimson Zone
      mandatory: false,
      className: "olm-sheet--exchange",
      tabRailEl: ctx.tabRailEl || null,
      bodyEl: exchangeWrap,
      footerLeft: [footerLeftNode],
      footerRight: [footerRightNode],
      onClose: handleClose
    });

    var shellEl = stackEl._olmShell || stackEl;
    var subtitleEl = shellEl.querySelector(".olm-header__sub");

    function checkPostSwapCapOverflow(hand, giveMap, wantMap) {
      var curTotal = sumCountMap(hand);
      var giveOwned = 0;
      for (var i = 0; i < core.RELIC_ORDER.length; i++) {
        var k = core.RELIC_ORDER[i];
        var own = hand[k] | 0;
        var g = Math.min(own, giveMap[k] | 0);
        var w = wantMap[k] | 0;
        giveOwned += g;
        if ((own - g + w) > MAX_PER_TYPE) return true;
      }
      return (curTotal - giveOwned + sumCountMap(wantMap)) > MAX_TOTAL;
    }

    function buildRitesFooterLock() {
      var sigil = core.createLockSigilCanvas(1, core.PALETTE.ASH_MID);
      sigil.classList.add("olm-rites-lock__sigil");
      var children = [
        sigil,
        core.el("span", {
          class: "olm-rites-lock__text",
          text: "RITES OF THE ANGEL — SACRED · UNTRADABLE"
        })
      ];
      if (isDesktopViewport()) {
        children.push(core.el("span", { class: "olm-rites-lock__icons" }, [
          core.createIconEl("WARRANT", { size: 16, locked: true }),
          core.createIconEl("DRAGNET", { size: 16, locked: true }),
          core.createIconEl("HANDLER", { size: 16, locked: true })
        ]));
      }
      return core.el("div", {
        class: "olm-rites-lock olm-locked rite-untradable",
        "data-locked": "true",
        "aria-disabled": "true"
      }, children);
    }

    function buildTray(side, titleText, itemMap, ptsTotal, mode, hand) {
      var isCompose = (mode === "compose");
      var isActive = isCompose && (draft.activeTray === side);

      var head = core.el("div", {
        class: "olm-exchange-tray__head",
        onClick: isCompose ? function () {
          if (draft.activeTray !== side) {
            draft.activeTray = side;
            renderContent();
          }
        } : null
      }, [
        core.el("span", { class: "olm-exchange-tray__title", text: titleText }),
        core.el("span", { class: "olm-exchange-tray__pts", text: ptsTotal + " PTS" })
      ]);

      var list = core.el("ul", { class: "olm-exchange-tray__list" });
      var allKeys = core.RELIC_ORDER.concat(core.RITE_ORDER);
      var renderedCount = 0;
      var sideTotalItems = sumCountMap(itemMap);

      for (var i = 0; i < allKeys.length; i++) {
        var en = allKeys[i];
        var qty = itemMap[en] | 0;
        if (qty <= 0) continue;
        renderedCount++;

        var isRite = Boolean(core.RITES[en]);
        var meta = core.RELICS[en] || core.RITES[en];
        var owned = hand[en] | 0;
        // Bluff chip applies ONLY to proposer's YOU GIVE (compose/outgoing) when qty > owned; NEVER leak on incoming YOU RECEIVE
        var isBluff = (!isRite && side === "give" && mode !== "incoming" && qty > owned);
        var isIncomingUnowned = (!isRite && side === "give" && mode === "incoming" && qty > owned);

        var nameLineChildren = [
          core.el("span", { class: "olm-tray-row__name", text: meta.name })
        ];
        if (isBluff) {
          nameLineChildren.push(core.el("span", { class: "olm-bluff-chip", text: "BLUFF" }));
        } else if (isIncomingUnowned) {
          nameLineChildren.push(core.el("span", { class: "olm-tray-row__pts", text: "· UNOWNED (VOIDS)" }));
        }

        var infoCol = core.el("div", { class: "olm-tray-row__info" }, [
          core.el("div", { class: "olm-tray-row__name-line" }, nameLineChildren),
          core.el("div", {
            class: "olm-tray-row__pts",
            text: isRite ? "0 PTS · RITE" : ((meta.pts * qty) + " PTS")
          })
        ]);

        var rightControl;
        if (isCompose) {
          rightControl = (function (itemKey, currentQty) {
            var atMax = (currentQty >= MAX_PER_TYPE) || (sideTotalItems >= MAX_SIDE_ITEMS);
            var decBtn = core.el("button", {
              type: "button",
              class: "olm-stepper__btn",
              "data-op": "dec",
              "aria-label": "Remove " + meta.name,
              text: "−",
              onClick: function (ev) {
                ev.stopPropagation();
                var targetMap = (side === "give") ? draft.give : draft.want;
                if ((targetMap[itemKey] | 0) <= 1) delete targetMap[itemKey];
                else targetMap[itemKey] = (targetMap[itemKey] | 0) - 1;
                renderContent();
              }
            });
            var valSpan = core.el("span", { class: "olm-stepper__val", text: String(currentQty) });
            var incBtn = core.el("button", {
              type: "button",
              class: "olm-stepper__btn" + (atMax ? " olm-locked" : ""),
              disabled: atMax ? true : null,
              "data-locked": atMax ? "true" : null,
              "aria-disabled": atMax ? "true" : null,
              "data-op": "inc",
              "aria-label": "Add " + meta.name,
              text: "+",
              onClick: atMax ? null : function (ev) {
                ev.stopPropagation();
                var targetMap = (side === "give") ? draft.give : draft.want;
                targetMap[itemKey] = (targetMap[itemKey] | 0) + 1;
                renderContent();
              }
            });
            return core.el("span", {
              class: "olm-stepper",
              role: "group",
              "aria-label": meta.name + " quantity"
            }, [decBtn, valSpan, incBtn]);
          })(en, qty);
        } else {
          rightControl = core.el("span", { class: "olm-tray-row__qty", text: "×" + qty });
        }

        // Open editorial single-line tray row (zero 4-sided row box)
        list.appendChild(core.el("li", {
          class: "olm-tray-row",
          "data-item": en,
          "data-bluff": isBluff ? "true" : "false"
        }, [
          core.el("span", { class: "olm-tray-row__socket" }, [
            core.createIconEl(en, { size: 16, className: "olm-tray-row__icon" })
          ]),
          infoCol,
          rightControl
        ]));
      }

      if (renderedCount === 0) {
        var emptyText = isCompose
          ? "EMPTY — TAP RELIC BELOW"
          : (side === "give" ? "NOTHING OFFERED" : "NOTHING REQUESTED");
        list.appendChild(core.el("li", {
          class: "olm-exchange-tray__empty",
          text: emptyText,
          onClick: isCompose ? function () {
            if (draft.activeTray !== side) {
              draft.activeTray = side;
              renderContent();
            }
          } : null
        }));
      }

      return core.el("div", {
        class: "olm-exchange-tray" + (isActive ? " is-active-tray" : ""),
        "data-side": side,
        "data-active-tray": isActive ? "true" : "false"
      }, [head, list]);
    }

    function buildRelicDock(hand) {
      var targetBar = core.el("div", {
        class: "olm-dock-target-bar",
        role: "group",
        "aria-label": "Target tray"
      }, [
        core.el("button", {
          type: "button",
          class: "olm-dock-target-btn" + (draft.activeTray === "give" ? " is-active" : ""),
          "aria-pressed": draft.activeTray === "give" ? "true" : "false",
          text: "ADD TO: YOU GIVE →",
          onClick: function () {
            draft.activeTray = "give";
            renderContent();
          }
        }),
        core.el("button", {
          type: "button",
          class: "olm-dock-target-btn" + (draft.activeTray === "want" ? " is-active" : ""),
          "aria-pressed": draft.activeTray === "want" ? "true" : "false",
          text: "ADD TO: ← YOU REQUEST",
          onClick: function () {
            draft.activeTray = "want";
            renderContent();
          }
        })
      ]);

      var grid = core.el("div", {
        class: "olm-dock-grid",
        role: "group",
        "aria-label": "Relic dock"
      });

      for (var i = 0; i < core.RELIC_ORDER.length; i++) {
        (function (en) {
          var meta = core.RELICS[en];
          var owned = hand[en] | 0;
          var giveQty = draft.give[en] | 0;
          var wantQty = draft.want[en] | 0;
          var isBluffedInGive = (owned === 0 && giveQty > 0);
          var isUnownedLocked = (owned === 0 && !isBluffedInGive);

          var classes = ["olm-dock-cell"];
          var attrs = {
            type: "button",
            "data-item": en,
            "data-owned": String(owned)
          };

          if (isUnownedLocked) {
            // x0 sits in .olm-locked (1px dotted #666666, 0% #FFFFFF px) yet remains clickable to Bluff!
            classes.push("olm-locked", "is-unowned");
            attrs["data-locked"] = "true";
            attrs["data-unowned"] = "true";
            attrs["data-bluffable"] = "true";
          } else if (isBluffedInGive) {
            // Switches cleanly to hollow double-hairline .olm-bluff-chip (NOT .olm-locked)
            classes.push("olm-bluff-chip", "is-bluffed");
            attrs["data-bluffed"] = "true";
          } else if ((draft.activeTray === "give" && giveQty > 0) || (draft.activeTray === "want" && wantQty > 0)) {
            classes.push("is-queued");
          }

          attrs.class = classes.join(" ");
          attrs.onClick = function () {
            // Clicking an unowned x0 dock item intentionally adds it to YOU GIVE as a Bluff
            // (unless user explicitly switched activeTray to "want" to request it)
            var targetSide = draft.activeTray;
            var targetMap = (targetSide === "give") ? draft.give : draft.want;
            var cur = targetMap[en] | 0;
            if (cur >= MAX_PER_TYPE || sumCountMap(targetMap) >= MAX_SIDE_ITEMS) return;
            targetMap[en] = cur + 1;
            renderContent();
          };

          var topEl = core.el("span", { class: "olm-dock-cell__top" }, [
            core.createIconEl(en, { size: 16, locked: isUnownedLocked, className: "olm-dock-cell__icon" }),
            core.el("span", {
              class: "olm-dock-cell__qty",
              text: isBluffedInGive ? ("BLUFF ×" + giveQty) : ("×" + owned)
            })
          ]);

          var botEl = core.el("span", { class: "olm-dock-cell__bot" }, [
            core.el("span", { class: "olm-dock-cell__name", text: meta.name }),
            core.el("span", { class: "olm-dock-cell__pts", text: meta.pts + "P" })
          ]);

          grid.appendChild(core.el("button", attrs, [topEl, botEl]));
        })(core.RELIC_ORDER[i]);
      }

      return core.el("div", { class: "olm-dock-section" }, [targetBar, grid]);
    }

    function renderContent() {
      exchangeWrap.innerHTML = "";
      footerLeftNode.textContent = "";
      footerRightNode.innerHTML = "";

      var youId = state.you != null ? state.you : 0;
      var me = getPlayerById(state, youId) || { id: youId, team: "RED", cover: 3, alive: true };
      var hand = state.your_hand || {};
      var partners = getEligiblePartners(state);
      var desktop = isDesktopViewport();
      var horizPlinth = isHorizontalPlinth();
      var portraitPx = desktop ? 72 : 36;
      var dividerW = desktop ? 181 : 101;
      var phaseRaw = String(state.phase || "talk").toUpperCase();

      var po = draft.pendingOffer;
      var mode = draft.mode;
      var partnerId = draft.partnerId;
      var leftMap = draft.give;
      var rightMap = draft.want;
      var subtitle = "SEAL AN OFFER · TALK PHASE";
      var rightTrayTitle = "← YOU REQUEST";
      var parityRightLabel = "ASK";

      if (mode === "outgoing" && po) {
        partnerId = po.to;
        leftMap = arrayToCountMap(core, po.give);
        rightMap = arrayToCountMap(core, po.want);
        subtitle = "SEALED OFFER · AWAITING " + getPlayerName(state, partnerId).toUpperCase();
      } else if (mode === "incoming" && po) {
        partnerId = po.from;
        // Perspective inversion: proposer's WANT is what YOU GIVE; proposer's GIVE is what YOU RECEIVE
        leftMap = arrayToCountMap(core, po.want);
        rightMap = arrayToCountMap(core, po.give);
        subtitle = "INCOMING SEALED OFFER FROM " + getPlayerName(state, partnerId).toUpperCase();
        rightTrayTitle = "← YOU RECEIVE";
        parityRightLabel = "GET";
      } else if (mode === "locked") {
        subtitle = "EXCHANGE SEALED · " + phaseRaw;
      }

      if (partnerId == null && partners.length > 0) {
        partnerId = partners[0].id;
        draft.partnerId = partnerId;
      }

      if (subtitleEl) subtitleEl.textContent = subtitle;
      exchangeWrap.setAttribute("data-mode", mode);
      shellEl.setAttribute("data-mode", mode);

      // -----------------------------------------------------------------------
      // MODE: LOCKED / UNAVAILABLE
      // -----------------------------------------------------------------------
      if (mode === "locked") {
        var reason = "EXCHANGE OPENS ONLY DURING YOUR TALK PHASE";
        if (partners.length === 0) {
          reason = "NO LIVING ALLIES — EXCHANGE SEALED";
        } else if (state.phase === "talk" && String(state.current) !== String(youId)) {
          reason = "AWAITING " + getPlayerName(state, state.current).toUpperCase() + " — INCOMING OFFERS APPEAR HERE";
        }

        var lockPlaque = core.el("div", {
          class: "olm-exchange-status-plaque olm-locked",
          "data-locked": "true",
          "aria-disabled": "true"
        }, [
          core.createLockSigilCanvas(2, core.PALETTE.ASH_MID),
          core.el("div", { class: "olm-exchange-status-plaque__title", text: "EXCHANGE SEALED" }),
          core.el("div", { class: "olm-exchange-status-plaque__sub", text: reason })
        ]);

        exchangeWrap.appendChild(lockPlaque);
        exchangeWrap.appendChild(buildRitesFooterLock());

        footerLeftNode.textContent = "TALK PHASE ONLY";
        footerRightNode.appendChild(core.el("button", {
          type: "button",
          class: "olm-btn olm-btn--secondary",
          "data-action": "close",
          text: "✕ CLOSE",
          onClick: handleClose
        }));
        return;
      }

      var partnerObj = (partnerId != null)
        ? (getPlayerById(state, partnerId) || { id: partnerId, team: me.team, cover: 3, alive: true })
        : null;

      var leftPts = sumPoints(core, leftMap);
      var rightPts = sumPoints(core, rightMap);
      // Verified deco_art.js sign convention: delta < 0 dips LEFT pan (YOU GIVE heavier)
      var scaleDelta = rightPts - leftPts;

      // -----------------------------------------------------------------------
      // 1. PARTNER PICKER STRIP (Compose mode)
      // -----------------------------------------------------------------------
      if (mode === "compose") {
        if (partners.length > 1) {
          var pills = [];
          for (var pi = 0; pi < partners.length; pi++) {
            (function (ally) {
              var selected = String(ally.id) === String(partnerId);
              var pillChildren = [
                core.createPortraitEl(getPortraitIdx(state, ally.id), {
                  size: 36,
                  className: "olm-partner-pill__portrait",
                  alt: getPlayerName(state, ally.id)
                }),
                core.el("span", { text: getPlayerName(state, ally.id) })
              ];
              if (typeof ally.cover === "number") {
                pillChildren.push(core.el("span", { class: "olm-partner-pill__grace", text: ally.cover + "G" }));
              }
              pills.push(core.el("button", {
                type: "button",
                class: "olm-partner-pill" + (selected ? " is-selected" : ""),
                "data-seat": String(ally.id),
                "aria-pressed": selected ? "true" : "false",
                onClick: function () {
                  draft.partnerId = ally.id;
                  renderContent();
                }
              }, pillChildren));
            })(partners[pi]);
          }
          exchangeWrap.appendChild(core.el("nav", {
            class: "olm-partner-rail",
            "aria-label": "Select trading partner"
          }, [
            core.el("span", { class: "olm-partner-rail__label", text: "ALLY" }),
            core.el("div", { class: "olm-partner-rail__list", role: "group" }, pills)
          ]));
        } else if (partners.length === 1) {
          exchangeWrap.appendChild(core.el("div", {
            class: "olm-partner-sole",
            text: "SOLE LIVING ALLY · " + getPlayerName(state, partners[0].id).toUpperCase()
          }));
        }
      }

      // -----------------------------------------------------------------------
      // 2. COUNTERPARTY PLINTH (Symmetrical on mobile & mirrored on desktop)
      // -----------------------------------------------------------------------
      var selfWell = core.el("div", { class: "olm-cp-portrait-well" }, [
        core.createPortraitEl(getPortraitIdx(state, me.id), {
          size: portraitPx,
          className: "olm-cp-portrait",
          alt: "You: " + getPlayerName(state, me.id)
        })
      ]);
      var selfMeta = core.el("div", { class: "olm-cp-meta" }, [
        core.el("span", { class: "olm-cp-name", text: getPlayerName(state, me.id) }),
        core.allegianceBadge(me.team, { mini: true })
      ]);
      var selfParty = core.el("div", {
        class: "olm-cp-party olm-cp-party--self",
        "data-team": String(me.team || "RED")
      }, [selfWell, selfMeta]);

      var scaleSlot = core.el("div", { class: "olm-cp-scale-slot" }, [
        core.createTradeDividerCanvas(dividerW, 34, { delta: scaleDelta })
      ]);

      var allyChildren = [];
      if (partnerObj) {
        var allyWell = core.el("div", { class: "olm-cp-portrait-well" }, [
          core.createPortraitEl(getPortraitIdx(state, partnerObj.id), {
            size: portraitPx,
            className: "olm-cp-portrait",
            alt: getPlayerName(state, partnerObj.id)
          })
        ]);
        var allyMeta = core.el("div", { class: "olm-cp-meta olm-cp-meta--right" }, [
          core.el("span", { class: "olm-cp-name", text: getPlayerName(state, partnerObj.id) }),
          core.allegianceBadge(partnerObj.team, { mini: true })
        ]);
        // GAP-04 Fix: On mobile (<640px) stack Portrait ABOVE Name/Plate on BOTH sides;
        // on >=640px mirror outward ([meta, portrait]) flanking the scale.
        allyChildren = horizPlinth ? [allyMeta, allyWell] : [allyWell, allyMeta];
      }
      var allyParty = core.el("div", {
        class: "olm-cp-party olm-cp-party--ally",
        "data-team": partnerObj ? String(partnerObj.team || "BLUE") : "BLUE"
      }, allyChildren);

      exchangeWrap.appendChild(core.el("div", { class: "olm-counterparty-plinth" }, [
        selfParty,
        scaleSlot,
        allyParty
      ]));

      // -----------------------------------------------------------------------
      // 3. SYMMETRIC TRAYS (YOU GIVE -> | <- YOU REQUEST / <- YOU RECEIVE)
      // -----------------------------------------------------------------------
      exchangeWrap.appendChild(core.el("div", { class: "olm-exchange-trays" }, [
        buildTray("give", "YOU GIVE →", leftMap, leftPts, mode, hand),
        buildTray("want", rightTrayTitle, rightMap, rightPts, mode, hand)
      ]));

      // -----------------------------------------------------------------------
      // 4. LIVE POINT-PARITY FULCRUM
      // -----------------------------------------------------------------------
      var diff = leftPts - rightPts;
      var deltaStr = (diff === 0)
        ? "· EVEN"
        : (diff > 0 ? ("· Δ +" + diff) : ("· Δ −" + Math.abs(diff)));
      var deltaCls = "olm-parity-bar__delta " + (diff === 0 ? "olm-parity-bar__delta--even" : (diff > 0 ? "olm-parity-bar__delta--over" : ""));

      exchangeWrap.appendChild(core.el("div", {
        class: "olm-parity-bar",
        "aria-live": "polite"
      }, [
        core.el("span", { class: "olm-parity-bar__side" }, [
          "GIVE ",
          core.el("strong", { text: leftPts + " PTS" })
        ]),
        makeParityScaleSvg(),
        core.el("span", { class: "olm-parity-bar__side" }, [
          parityRightLabel + " ",
          core.el("strong", { text: rightPts + " PTS " }),
          core.el("span", { class: deltaCls, text: deltaStr })
        ])
      ]));

      if (mode === "compose" && checkPostSwapCapOverflow(hand, leftMap, rightMap)) {
        exchangeWrap.appendChild(core.el("div", {
          class: "olm-cap-advisory",
          text: "EXCEEDS KIT CAP (8 MAX / 3 PER RELIC) — ANGEL VOIDS ON ACCEPT"
        }));
      }

      // -----------------------------------------------------------------------
      // 5. COMPACT 3x2 RELIC DOCK OR SEALED STATUS PLAQUE
      // -----------------------------------------------------------------------
      if (mode === "compose") {
        exchangeWrap.appendChild(buildRelicDock(hand));
      } else if (mode === "outgoing") {
        exchangeWrap.appendChild(core.el("div", { class: "olm-exchange-status-plaque" }, [
          core.el("div", { class: "olm-exchange-status-plaque__title", text: "OFFER SEALED" }),
          core.el("div", {
            class: "olm-exchange-status-plaque__sub",
            text: "AWAITING " + (partnerObj ? getPlayerName(state, partnerObj.id).toUpperCase() : "ALLY") + "'S ANSWER"
          })
        ]));
      } else if (mode === "incoming") {
        exchangeWrap.appendChild(core.el("div", { class: "olm-exchange-status-plaque" }, [
          core.el("div", { class: "olm-exchange-status-plaque__title", text: "SEALED BY " + (partnerObj ? getPlayerName(state, partnerObj.id).toUpperCase() : "ALLY") }),
          core.el("div", { class: "olm-exchange-status-plaque__sub", text: "VERIFIED ATOMICALLY BY THE ANGEL ON ACCEPT" })
        ]));
      }

      // -----------------------------------------------------------------------
      // 6. EPIGRAPH + UNTRADABLE RITES FOOTER LOCK
      // -----------------------------------------------------------------------
      exchangeWrap.appendChild(core.el("p", {
        class: "olm-exchange-epigraph",
        text: "OFFERS MAY BLUFF — THE ANGEL VERIFIES"
      }));
      exchangeWrap.appendChild(buildRitesFooterLock());

      // -----------------------------------------------------------------------
      // 7. GROUNDED FOOTER RAIL CTAs (Strict .olm-btn--primary vs --secondary)
      // -----------------------------------------------------------------------
      if (mode === "compose") {
        var giveArr = countMapToArray(core, draft.give);
        var wantArr = countMapToArray(core, draft.want);
        var canSend = (partnerId != null) && (giveArr.length > 0 || wantArr.length > 0);
        var hasBluff = false;
        for (var b = 0; b < core.RELIC_ORDER.length; b++) {
          var bk = core.RELIC_ORDER[b];
          if ((draft.give[bk] | 0) > (hand[bk] | 0)) {
            hasBluff = true;
            break;
          }
        }

        footerLeftNode.textContent = hasBluff ? "BLUFF ARMED" : "TALK PHASE";

        var sendBtn = core.el("button", {
          type: "button",
          class: "olm-btn " + (canSend ? "olm-btn--primary" : "olm-locked"),
          disabled: canSend ? null : true,
          "data-locked": canSend ? null : "true",
          "aria-disabled": canSend ? null : "true",
          "data-action": "send-offer",
          text: "SEND OFFER ▸",
          onClick: canSend ? function () {
            core.dispatchAction(
              ctx.onAction,
              "propose_trade",
              "exchange",
              {
                to: partnerId,
                give: giveArr,
                want: wantArr,
                givePts: leftPts,
                wantPts: rightPts,
                hasBluff: hasBluff
              },
              state,
              ctx.onDispatch
            );
          } : null
        });

        // GAP-04 Fix: CANCEL is strictly recessed .olm-btn--secondary (never solid white)
        var cancelBtn = core.el("button", {
          type: "button",
          class: "olm-btn olm-btn--secondary",
          "data-action": "cancel",
          text: "CANCEL",
          onClick: handleClose
        });

        footerRightNode.appendChild(cancelBtn);
        footerRightNode.appendChild(sendBtn);
      } else if (mode === "outgoing") {
        footerLeftNode.textContent = "PENDING RESPONSE";

        var closeOutBtn = core.el("button", {
          type: "button",
          class: "olm-btn olm-btn--secondary",
          "data-action": "close",
          text: "CLOSE",
          onClick: handleClose
        });

        // Wave 3 Finding C1: WITHDRAW uses inverted primary (#FFFFFF/#000000), NEVER crimson lethal
        var withdrawBtn = core.el("button", {
          type: "button",
          class: "olm-btn olm-btn--primary",
          "data-action": "withdraw",
          text: "WITHDRAW",
          onClick: function () {
            core.dispatchAction(
              ctx.onAction,
              "withdraw_trade",
              "exchange",
              { to: partnerId },
              state,
              ctx.onDispatch
            );
          }
        });

        footerRightNode.appendChild(closeOutBtn);
        footerRightNode.appendChild(withdrawBtn);
      } else if (mode === "incoming") {
        footerLeftNode.textContent = "SEALED OFFER";

        var declineBtn = core.el("button", {
          type: "button",
          class: "olm-btn olm-btn--secondary",
          "data-action": "decline",
          text: "✕ DECLINE",
          onClick: function () {
            core.dispatchAction(
              ctx.onAction,
              "respond_trade",
              "exchange",
              { accept: false, counter: false, from: partnerId },
              state,
              ctx.onDispatch
            );
          }
        });

        var counterBtn = core.el("button", {
          type: "button",
          class: "olm-btn olm-btn--secondary",
          "data-action": "counter",
          text: "COUNTER",
          onClick: function () {
            var invGive = arrayToCountMap(core, po ? po.want : null);
            var invWant = arrayToCountMap(core, po ? po.give : null);
            var targetSeat = po ? po.from : partnerId;

            core.dispatchAction(
              ctx.onAction,
              "respond_trade",
              "exchange",
              {
                accept: false,
                counter: true,
                from: targetSeat,
                prefillGive: countMapToArray(core, invGive),
                prefillWant: countMapToArray(core, invWant)
              },
              state,
              ctx.onDispatch
            );

            if (typeof ctx.onCounter === "function") {
              ctx.onCounter({
                to: targetSeat,
                give: countMapToArray(core, invGive),
                want: countMapToArray(core, invWant),
                suggestedText: "COUNTER @" + getPlayerName(state, targetSeat) + ": GIVE " + formatItemSummary(core, invGive) + " FOR " + formatItemSummary(core, invWant) + "?"
              });
            }

            // Transition directly into Compose with inverted trays
            draft.mode = "compose";
            draft.partnerId = targetSeat;
            draft.give = invGive;
            draft.want = invWant;
            draft.activeTray = "give";
            draft.pendingOffer = null;
            renderContent();
          }
        });

        var acceptBtn = core.el("button", {
          type: "button",
          class: "olm-btn olm-btn--primary",
          "data-action": "accept",
          text: "✓ ACCEPT",
          onClick: function () {
            core.dispatchAction(
              ctx.onAction,
              "respond_trade",
              "exchange",
              { accept: true, counter: false, from: partnerId },
              state,
              ctx.onDispatch
            );
          }
        });

        footerRightNode.appendChild(declineBtn);
        footerRightNode.appendChild(counterBtn);
        footerRightNode.appendChild(acceptBtn);
      }
    }

    renderContent();
    return stackEl;
  }

  // Attach cleanly to both in-scope and global OLMMenus namespace
  var menus = (typeof OLMMenus !== "undefined" && OLMMenus)
    ? OLMMenus
    : (global.OLMMenus = global.OLMMenus || {});
  menus.exchange = renderExchangeDesk;
  menus.renderExchangeDesk = renderExchangeDesk;
})(typeof window !== "undefined" ? window : globalThis);


  /* ==================== 5. sheets_ledger.js ==================== */

/**
 * sheets_ledger.js — Menu 3: THE LEDGER (Museum-Editorial Chronicle & Vault Limits)
 * One Last Mercy Phase 2B (meridian-782f2dc67d)
 *
 * Zero-dependency UMD/IIFE + CommonJS module attaching `renderLedger` to `OLMMenus.ledger`.
 * Enforces:
 *  - Upper section (THE CHRONICLE): Open editorial rows separated ONLY by 1px #444444
 *    horizontal hairlines (ZERO 4-sided row boxes), tabular R03 / 01:42 stamp,
 *    mini SAINT/SINNER plates, razor decree; ONLY lethal/blood entries (SHOT · LIVE,
 *    VENOM, CLAIMED) receive 3px #C8102E left bar + crimson ink (.olm-chronicle-row--lethal).
 *  - Obelisk Chasm (>= 24px) via OLMCore.createObeliskDivider().
 *  - Lower section (VAULT & TABLE LIMITS): RELIC | IN PLAY | CAP LEFT with sanitized
 *    16x16 icons, PTS stamps, 1px dotted #444444 leaders, xN counts, 5-pip vault gauges,
 *    and strict 1px dotted #666666 .olm-locked SEALED rows at 0 LEFT (0% #FFFFFF px).
 *  - RITES OF THE ANGEL — NO LIMIT reload-batched tally sub-register.
 *  - Grounded Footer Rail: living / allegiance / relic counts (ZERO ammo-count leaks,
 *    ZERO bullet counters, ZERO weapon-drum mentions) + ✕ CLOSE.
 */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  root.OLMMenus = root.OLMMenus || {};
  root.OLMMenus.ledger = api.renderLedger;
  root.OLMLedger = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  function getCore() {
    if (typeof OLMCore !== "undefined" && OLMCore) return OLMCore;
    if (root && root.OLMCore) return root.OLMCore;
    throw new Error("[OLMLedger] OLMCore is required before rendering THE LEDGER.");
  }

  function pad2(n) {
    var v = Math.max(0, Math.floor(Number(n) || 0));
    return v < 10 ? "0" + v : String(v);
  }

  function formatMMSS(totalSecs) {
    if (totalSecs == null || isNaN(totalSecs)) return "--:--";
    var s = Math.max(0, Math.floor(Number(totalSecs)));
    var m = Math.floor(s / 60);
    var rem = s % 60;
    return m + ":" + pad2(rem);
  }

  function formatElapsedMMSS(totalSecs) {
    var s = Math.max(0, Math.floor(Number(totalSecs) || 0));
    var m = Math.floor(s / 60);
    var rem = s % 60;
    return pad2(m) + ":" + pad2(rem);
  }

  function formatRoundCode(roundNo) {
    var r = Math.max(1, Math.floor(Number(roundNo) || 1));
    return "R" + pad2(r);
  }

  function normalizePlayers(view) {
    var raw = view && view.players;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    var list = [];
    var keys = Object.keys(raw);
    for (var i = 0; i < keys.length; i++) {
      var p = raw[keys[i]];
      if (p && typeof p === "object") {
        if (p.id == null) {
          var copy = {};
          for (var k in p) {
            if (Object.prototype.hasOwnProperty.call(p, k)) copy[k] = p[k];
          }
          copy.id = isNaN(Number(keys[i])) ? keys[i] : Number(keys[i]);
          list.push(copy);
        } else {
          list.push(p);
        }
      }
    }
    return list;
  }

  function buildPlayerLookup(players) {
    var byId = {};
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (p && p.id != null) byId[String(p.id)] = p;
    }
    return byId;
  }

  function resolveInitials(id, roster, byId) {
    if (id == null) return "SYS";
    var key = String(id);
    if (roster && roster[key] != null) return String(roster[key]).toUpperCase();
    if (roster && roster[id] != null) return String(roster[id]).toUpperCase();
    var p = byId && byId[key];
    if (p) {
      if (p.initials) return String(p.initials).toUpperCase();
      if (p.name) return String(p.name).toUpperCase();
    }
    return "P" + key;
  }

  function resolveTeam(id, byId, fallbackTeam) {
    if (fallbackTeam) {
      var ft = String(fallbackTeam).toUpperCase();
      if (ft === "RED" || ft === "SAINT" || ft === "SAINTS") return "RED";
      if (ft === "BLUE" || ft === "SINNER" || ft === "SINNERS") return "BLUE";
      if (ft === "SYS" || ft === "SYSTEM") return "SYS";
    }
    if (id == null) return "SYS";
    var p = byId && byId[String(id)];
    if (!p || !p.team) return "SYS";
    var t = String(p.team).toUpperCase();
    return (t === "RED" || t === "SAINT" || t === "SAINTS") ? "RED" : "BLUE";
  }

  function isLethalChronicleEntry(entry) {
    if (!entry) return false;
    if (entry.lethal === true) return true;
    if (entry.lethal === false) return false;
    var kind = String(entry.kind || entry.type || "").toLowerCase();
    if (kind === "shot_live" || kind === "tick" || kind === "venom" || kind === "venom_tick" ||
        kind === "elimination" || kind === "claimed") {
      return true;
    }
    var txt = String(entry.text || entry.decree || "").toUpperCase();
    if (/SHOT.*BLANK/.test(txt) && !/CLAIMED/.test(txt)) return false;
    return /SHOT.*LIVE|VENOM|CLAIMED|[−-]1 GRACE/.test(txt);
  }

  /* --------------------------------------------------------------------------
   * Client-Side Chronicle Accumulator (Zero-Chamber-Hint Compliant, FIX-L1)
   * Maps server view.events deltas into public editorial decrees.
   * Private events (trade_private, searched, inquest_empty, draw) are ignored.
   * -------------------------------------------------------------------------- */
  var PUBLIC_RELIC_ALLOWLIST = Object.freeze({
    PASSPORT: true,
    TERMS: true,
    MAGNET: true,
    SHAKEDOWN: true,
    POISON: true,
    GEIGER: true
  });

  var SYMBOL_SVG_RECTS = Object.freeze({
    SHOT_LIVE: [
      [1, 6, 10, 2], [9, 4, 2, 6], [11, 5, 2, 4], [13, 6, 1, 2], [2, 4, 2, 2], [2, 8, 2, 2]
    ],
    BLANK: [
      [2, 5, 8, 1], [2, 8, 8, 1], [2, 5, 1, 4], [9, 5, 1, 4], [11, 6, 2, 2]
    ],
    SELF_BLANK: [
      [3, 2, 8, 2], [9, 4, 2, 5], [3, 9, 8, 2], [3, 5, 2, 4], [1, 5, 4, 2], [5, 5, 2, 2]
    ],
    CLAIMED: [
      [3, 1, 8, 2], [2, 3, 10, 5], [4, 4, 2, 2], [8, 4, 2, 2], [4, 8, 6, 3], [4, 11, 2, 2], [8, 11, 2, 2]
    ],
    FINE_BURN: [
      [6, 1, 2, 2], [4, 3, 6, 2], [2, 5, 10, 4], [4, 9, 6, 2], [6, 11, 2, 2], [6, 5, 2, 4]
    ],
    TRADE_SWAP: [
      [2, 3, 8, 2], [8, 1, 2, 2], [10, 3, 2, 2], [8, 5, 2, 2],
      [4, 9, 8, 2], [4, 7, 2, 2], [2, 9, 2, 2], [4, 11, 2, 2]
    ],
    CONVERT: [
      [6, 1, 2, 12], [2, 3, 4, 8], [8, 3, 4, 2], [8, 9, 4, 2], [10, 5, 2, 4]
    ],
    SKIP: [
      [2, 3, 2, 8], [4, 5, 2, 4], [6, 6, 2, 2], [9, 3, 2, 8]
    ],
    PASS_TALK: [
      [2, 6, 8, 2], [8, 4, 2, 6], [10, 5, 2, 4]
    ],
    RELOAD: [
      [5, 1, 4, 2], [2, 3, 10, 2], [2, 9, 10, 2], [5, 11, 4, 2], [2, 5, 2, 4], [10, 5, 2, 4]
    ],
    FFA: [
      [2, 2, 2, 2], [4, 4, 2, 2], [6, 6, 2, 2], [8, 8, 2, 2], [10, 10, 2, 2],
      [10, 2, 2, 2], [8, 4, 2, 2], [4, 8, 2, 2], [2, 10, 2, 2]
    ],
    SEALED: [
      [4, 2, 6, 2], [4, 4, 2, 2], [8, 4, 2, 2], [2, 6, 10, 6], [6, 8, 2, 2]
    ]
  });

  function build1BitSymbolSvg(name, color, docRef) {
    var d = docRef || (typeof document !== "undefined" ? document : null);
    if (!d || typeof d.createElementNS !== "function") return null;
    var ns = "http://www.w3.org/2000/svg";
    var svg = d.createElementNS(ns, "svg");
    svg.setAttribute("width", "14");
    svg.setAttribute("height", "14");
    svg.setAttribute("viewBox", "0 0 14 14");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "olm-sym-svg");
    var rects = SYMBOL_SVG_RECTS[name] || SYMBOL_SVG_RECTS.RELOAD;
    var fill = color || "#FFFFFF";
    for (var i = 0; i < rects.length; i++) {
      var r = d.createElementNS(ns, "rect");
      r.setAttribute("x", String(rects[i][0]));
      r.setAttribute("y", String(rects[i][1]));
      r.setAttribute("width", String(rects[i][2]));
      r.setAttribute("height", String(rects[i][3]));
      r.setAttribute("fill", fill);
      svg.appendChild(r);
    }
    return svg;
  }

  /**
   * Strict fail-closed allowlist formatter -> normalized SymbolRow.
   * Zero Rite rows (VISION/INQUEST/SEIZE/DRAGNET/WARRANT/HANDLER),
   * zero persistent chamber counts, neutral public PURGE ("EJECT"),
   * neutral public OMEN ("CAST"), zero self-blank/fine/trade item leaks.
   */
  function formatEventToSymbolRow(ev, ctxInfo) {
    if (!ev || typeof ev !== "object") return null;
    var core = getCore();
    var ci = ctxInfo || {};
    var roster = ci.roster || {};
    var byId = ci.byId || {};
    var type = String(ev.type || "").toLowerCase();

    var actorId = ev.actor != null ? ev.actor : (ev.shooter != null ? ev.shooter : ev.from);
    var targetId = ev.target != null ? ev.target : ev.to;
    var actorInit = actorId != null ? resolveInitials(actorId, roster, byId) : "SYS";
    var targetInit = targetId != null ? resolveInitials(targetId, roster, byId) : "";
    var isSelf = actorId != null && targetId != null && String(actorId) === String(targetId);
    var targetLabel = isSelf ? "SELF" : targetInit;
    var actorTeam = resolveTeam(actorId, byId, ev.team);
    var targetTeam = targetId != null ? resolveTeam(targetId, byId, null) : null;

    var icon = null;
    var targetOut = "";
    var delta = "";
    var decree = "";
    var kind = type;
    var lethal = false;
    var barHidden = false;

    switch (type) {
      case "shot": {
        var bullet = String(ev.bullet || "").toUpperCase();
        targetOut = targetLabel;
        if (bullet === "LIVE") {
          lethal = true;
          kind = "shot_live";
          icon = { kind: "svg", name: ev.killed ? "CLAIMED" : "SHOT_LIVE" };
          delta = ev.killed ? "☠" : "−1♥";
          decree = ev.killed ? ("SHOT " + targetLabel + " · CLAIMED") : ("SHOT " + targetLabel + " · −1 GRACE");
        } else {
          lethal = false;
          kind = "shot_blank";
          if (isSelf) {
            // Strict zero-leak: never read ev.item / ev.drawn / ev.you on self-blank
            icon = { kind: "svg", name: "SELF_BLANK" };
            targetOut = "SELF";
            delta = "+1↻";
            decree = "SELF · +1↻";
          } else {
            icon = { kind: "svg", name: "BLANK" };
            delta = "BLANK";
            decree = "SHOT " + targetLabel + " · BLANK";
          }
        }
        break;
      }

      case "tick": {
        lethal = true;
        icon = { kind: "atlas", item: "POISON" };
        targetOut = targetInit;
        delta = ev.killed ? "☠" : "−1♥";
        decree = "VENOM " + targetInit + " " + delta;
        break;
      }

      case "elimination": {
        lethal = true;
        var deadId = ev.target != null ? ev.target : (ev.player != null ? ev.player : actorId);
        var deadInit = resolveInitials(deadId, roster, byId);
        actorInit = deadInit;
        actorTeam = resolveTeam(deadId, byId, ev.team);
        icon = { kind: "svg", name: "CLAIMED" };
        targetOut = "";
        delta = "☠";
        decree = deadInit + " CLAIMED";
        break;
      }

      case "item": {
        // Strict allowlist: ONLY the 6 public Relics; Rites / unknown IDs return null!
        var itemId = core.resolveEngineId(ev.item);
        if (!PUBLIC_RELIC_ALLOWLIST[itemId]) {
          return null;
        }
        icon = { kind: "atlas", item: itemId };
        if (itemId === "POISON") {
          lethal = true;
          delta = "ARMED";
          decree = "VENOM ARMED";
        } else if (itemId === "MAGNET") {
          // Hard privacy lock: NEVER read ev.ejected, ev.bullet, ev.you, or ev.private
          lethal = false;
          delta = "EJECT";
          decree = "PURGE · EJECT";
        } else if (itemId === "GEIGER") {
          // Hard privacy lock: NEVER read ev.scan, ev.live, ev.of, ev.allLive
          lethal = false;
          delta = "CAST";
          decree = "OMEN · CAST";
        } else if (itemId === "SHAKEDOWN") {
          targetOut = targetInit;
          delta = "TOLL";
          decree = "TOLL " + targetInit;
        } else if (itemId === "PASSPORT") {
          delta = "+1♥";
          decree = "CHALICE +1♥";
        } else if (itemId === "TERMS") {
          targetOut = targetInit;
          delta = "OATH";
          decree = "OATH " + targetInit;
        }
        break;
      }

      case "flip": {
        var rawTeam = String(ev.to_team || ev.team || "").toUpperCase();
        var newSide = (rawTeam === "RED" || rawTeam === "SAINT" || rawTeam === "SAINTS") ? "SAINT" : "SINNER";
        icon = { kind: "svg", name: "CONVERT" };
        targetOut = targetLabel;
        delta = "→" + newSide;
        decree = "CONVERT " + targetLabel + " → " + newSide;
        break;
      }

      case "tax": {
        var tier = Number(ev.tier || 0);
        icon = { kind: "atlas", item: "SHAKEDOWN" };
        delta = tier === 6 ? "6P" : (tier === 4 ? "4P" : "SKIP");
        decree = "TOLL " + delta;
        break;
      }

      case "skip": {
        icon = { kind: "svg", name: "SKIP" };
        delta = "SKIP";
        decree = "SKIP";
        break;
      }

      case "pass_talk": {
        icon = { kind: "svg", name: "PASS_TALK" };
        delta = "→DECIDE";
        decree = "PASS TALK";
        break;
      }

      case "fine": {
        // Strict D14: zero item name
        lethal = true;
        icon = { kind: "svg", name: "FINE_BURN" };
        delta = "−1◆";
        decree = "FINED −1◆";
        break;
      }

      case "trade":
      case "gift": {
        // Strict trade secrecy: zero item names
        icon = { kind: "svg", name: "TRADE_SWAP" };
        targetOut = targetInit;
        delta = "⇄";
        decree = "EXCHANGE " + targetInit;
        break;
      }

      case "reload":
      case "announce": {
        // Zero persistent chamber counts; excluded from Live Event Bar
        actorInit = "SYS";
        actorTeam = "SYS";
        icon = { kind: "svg", name: "RELOAD" };
        delta = formatRoundCode(ci.roundNo || 1);
        decree = formatRoundCode(ci.roundNo || 1);
        barHidden = true;
        break;
      }

      case "ffa": {
        actorInit = "SYS";
        actorTeam = "SYS";
        icon = { kind: "svg", name: "FFA" };
        delta = "FFA";
        decree = "FREE FOR ALL";
        break;
      }

      case "sealed": {
        actorInit = "SYS";
        actorTeam = "SYS";
        icon = { kind: "svg", name: "SEALED" };
        delta = "SEALED";
        decree = "RELIC SEALED";
        break;
      }

      default:
        // Strict fail-closed: all Rites (special, vision, inquest, seize, dragnet, warrant, handler),
        // private notices (inquest_empty, searched, trade_private, self_blank_draw), draw, tutorial_done -> null
        return null;
    }

    var rNo = ci.roundNo || 1;
    var tStr = formatElapsedMMSS(ci.elapsedSecs || 0);
    return {
      id: ci.eventKey || (formatRoundCode(rNo) + ":" + kind + ":" + actorInit + ":" + targetOut + ":" + delta),
      round: rNo,
      time: tStr,
      stamp: formatRoundCode(rNo) + " / " + tStr,
      kind: kind,
      actor: actorInit,
      actorTeam: actorTeam,
      team: actorTeam,
      icon: icon,
      target: targetOut,
      targetTeam: targetTeam,
      delta: delta,
      text: decree,
      lethal: lethal,
      barHidden: barHidden,
      barEligible: !barHidden
    };
  }

  // Backward-compatible alias
  var formatEventToDecree = formatEventToSymbolRow;

  function buildMiniPlateEl(el, label, team) {
    if (!label) return null;
    if (team === "SYS" || label === "SYS") {
      return el("span", { class: "olm-mini-plate olm-mini-plate--sys", text: "◆ SYS" });
    }
    if (label === "SELF") {
      return el("span", { class: "olm-mini-plate olm-mini-plate--self", text: "SELF" });
    }
    if (team === "RED") {
      return el("span", { class: "olm-mini-plate olm-mini-plate--saint", "data-team": "RED", text: label });
    }
    if (team === "BLUE") {
      return el("span", { class: "olm-mini-plate olm-mini-plate--sinner", "data-team": "BLUE", text: label });
    }
    return el("span", { class: "olm-mini-plate", text: label });
  }

  /**
   * Shared CS-Killfeed Symbol Row Renderer (used by both Live Event Bar & Ledger Chronicle).
   * Renders strictly 1-bit [Stamp?] [Actor] [1-bit Icon] [Target?] [Delta].
   */
  function renderSymbolRow(entry, opts) {
    var o = opts || {};
    var core = getCore();
    var el = core.el;
    var mode = o.mode === "bar" ? "bar" : "chronicle";
    var row = entry || {};
    var isLethal = Boolean(row.lethal);

    var classes = ["olm-sym-row", "olm-sym-row--" + mode];
    if (mode === "chronicle") classes.push("olm-chronicle-row");
    if (isLethal) {
      classes.push("olm-sym-row--lethal");
      if (mode === "chronicle") classes.push("olm-chronicle-row--lethal");
    }

    var children = [];
    if (mode === "chronicle") {
      children.push(el("span", { class: "olm-sym-row__stamp olm-chronicle-stamp", text: row.stamp || "R01 / 00:00" }));
    }

    var actorPlate = buildMiniPlateEl(el, row.actor || "SYS", row.actorTeam || row.team || "SYS");
    children.push(el("span", { class: "olm-sym-row__actor olm-chronicle-actor" }, actorPlate ? [actorPlate] : []));

    var iconWrap = el("span", { class: "olm-sym-row__icon", "aria-hidden": "true" });
    var atlasItem = null;
    var svgName = null;
    if (row.icon && typeof row.icon === "object") {
      if (row.icon.kind === "atlas" && row.icon.item) atlasItem = row.icon.item;
      else if (row.icon.name) svgName = row.icon.name;
    } else if (typeof row.icon === "string" && row.icon) {
      var upIcon = row.icon.trim().toUpperCase();
      var resolvedRelic = core.resolveEngineId ? core.resolveEngineId(upIcon) : upIcon;
      if (PUBLIC_RELIC_ALLOWLIST[resolvedRelic]) {
        atlasItem = resolvedRelic;
      } else {
        var aliasMap = {
          FINE_STING: "FINE_BURN", FINE: "FINE_BURN",
          SHOT_BLANK: "BLANK", SOUL_CLAIMED: "CLAIMED", ELIMINATION: "CLAIMED",
          TRADE_EXCHANGE: "TRADE_SWAP", TRADE: "TRADE_SWAP", GIFT: "TRADE_SWAP",
          FLIP: "CONVERT", TAX: "SHAKEDOWN", TICK: "POISON"
        };
        var mapped = aliasMap[upIcon] || upIcon;
        if (PUBLIC_RELIC_ALLOWLIST[mapped]) atlasItem = mapped;
        else svgName = SYMBOL_SVG_RECTS[mapped] ? mapped : "RELOAD";
      }
    }
    if (atlasItem) {
      iconWrap.appendChild(core.createIconEl(atlasItem, { size: 16, locked: false, className: "olm-sym-atlas-icon" }));
    } else {
      var svgNode = build1BitSymbolSvg(svgName || "RELOAD", isLethal ? "#C8102E" : "#FFFFFF", o.doc);
      if (svgNode) iconWrap.appendChild(svgNode);
    }
    children.push(iconWrap);

    if (row.target) {
      var targetPlate = buildMiniPlateEl(el, row.target, row.targetTeam);
      children.push(el("span", { class: "olm-sym-row__target" }, targetPlate ? [targetPlate] : []));
    }

    var deltaText = row.delta || row.text || "";
    if (deltaText) {
      children.push(el("span", {
        class: isLethal ? "olm-sym-row__delta olm-sym-row__delta--lethal" : "olm-sym-row__delta",
        text: deltaText
      }));
    }

    return el("div", {
      class: classes.join(" "),
      "data-mode": mode,
      "data-kind": row.kind || "",
      "data-lethal": isLethal ? "true" : "false"
    }, children);
  }

  var ChronicleStore = (function () {
    var entries = [];
    var seenKeys = Object.create(null);
    var lastGen = -1;
    var roundNo = 1;
    var matchStartedAt = null;
    var seqNo = 0;

    function reset() {
      entries = [];
      seenKeys = Object.create(null);
      lastGen = -1;
      roundNo = 1;
      matchStartedAt = null;
      seqNo = 0;
    }

    function pushRow(row, dedupKey) {
      if (!row) return null;
      if (dedupKey) {
        if (seenKeys[dedupKey]) return null;
        seenKeys[dedupKey] = true;
      }
      entries.unshift(row);
      if (entries.length > 120) entries.length = 120;
      return row;
    }

    function commitEvent(ev, ctxInfo) {
      if (!ev || typeof ev !== "object") return null;
      var ci = Object.assign({}, ctxInfo || {});
      if (String(ev.type || "").toLowerCase() === "reload") {
        roundNo += 1;
      }
      if (ci.roundNo == null) ci.roundNo = roundNo;
      if (ci.elapsedSecs == null) ci.elapsedSecs = 0;
      var dedupKey = ci.dedupKey || null;
      if (!ci.eventKey) ci.eventKey = dedupKey || ("ev:" + (++seqNo));
      var row = formatEventToSymbolRow(ev, ci);
      return pushRow(row, dedupKey);
    }

    function ingest(view, roster) {
      if (!view || typeof view !== "object") return entries;
      var gen = typeof view.gen === "number" ? view.gen : null;
      if (gen != null && gen <= lastGen) return entries;
      if (gen != null) lastGen = gen;

      var nowS = typeof view.server_now === "number" ? view.server_now : 0;
      if (matchStartedAt == null) matchStartedAt = nowS;
      var elapsed = Math.max(0, nowS - matchStartedAt);

      var players = normalizePlayers(view);
      var byId = buildPlayerLookup(players);
      var events = Array.isArray(view.events) ? view.events : [];

      for (var i = 0; i < events.length; i++) {
        var ev = events[i];
        var dk = gen != null ? (String(gen) + ":" + String(i)) : null;
        commitEvent(ev, {
          roundNo: roundNo,
          elapsedSecs: elapsed,
          roster: roster || view.roster || {},
          byId: byId,
          dedupKey: dk
        });
      }
      return entries;
    }

    function getEntries() {
      return entries.slice();
    }

    function getBarEntries(limit) {
      var cap = typeof limit === "number" && limit > 0 ? Math.floor(limit) : 3;
      var out = [];
      for (var i = 0; i < entries.length && out.length < cap; i++) {
        var e = entries[i];
        if (!e || e.barHidden || e.kind === "reload" || e.kind === "announce") continue;
        out.push(e);
      }
      return out;
    }

    function getRound() {
      return roundNo;
    }

    return {
      reset: reset,
      ingest: ingest,
      commitEvent: commitEvent,
      getEntries: getEntries,
      getBarEntries: getBarEntries,
      getRound: getRound,
      formatEventToSymbolRow: formatEventToSymbolRow,
      formatEventToDecree: formatEventToSymbolRow
    };
  })();

  var FORBIDDEN_CHRONICLE_RE = /(VISION|INQUEST|SEIZE|DRAGNET|WARRANT|HANDLER|CHAMBER|DRUM|BULLET)|\d+\s*\/\s*\d+/i;

  /* --------------------------------------------------------------------------
   * Renderers for Chronicle, Vault & Table Limits, Rites Tally & Footer
   * -------------------------------------------------------------------------- */
  function resolveChronicleEntries(state, ctx, view, roster, byId) {
    var raw = (state && Array.isArray(state.chronicle) && state.chronicle) ||
              (ctx && Array.isArray(ctx.chronicle) && ctx.chronicle) ||
              (view && Array.isArray(view.chronicle) && view.chronicle) ||
              null;

    if (raw) {
      var normalized = [];
      for (var i = 0; i < raw.length; i++) {
        var item = raw[i];
        if (!item) continue;
        // If item is already a SymbolRow from ChronicleStore, keep it (with privacy guard)
        if (item.icon && typeof item.icon === "object") {
          var checkTxt = String(item.delta || "") + " " + String(item.text || "");
          if (FORBIDDEN_CHRONICLE_RE.test(checkTxt)) continue;
          normalized.push(item);
          continue;
        }
        // Raw wire event inside chronicle array -> run through strict allowlist
        if (item.type) {
          var sym = formatEventToSymbolRow(item, {
            roundNo: item.round != null ? item.round : 1,
            elapsedSecs: 0,
            roster: roster,
            byId: byId
          });
          if (sym) normalized.push(sym);
          continue;
        }
        // Legacy string entry -> sanitize against forbidden Rite/chamber patterns
        var rawText = String(item.text || item.decree || "").toUpperCase();
        if (!rawText || FORBIDDEN_CHRONICLE_RE.test(rawText)) continue;
        var rNo = item.round != null ? item.round : 1;
        var tStr = item.time != null ? String(item.time) : "00:00";
        var stamp = item.stamp ? String(item.stamp) : (formatRoundCode(rNo) + " / " + tStr);
        var actor = item.actor != null ? String(item.actor).toUpperCase() : "SYS";
        var team = resolveTeam(item.actorId != null ? item.actorId : null, byId, item.team || (actor === "SYS" ? "SYS" : null));
        var lethal = isLethalChronicleEntry(item);
        normalized.push({
          round: rNo,
          time: tStr,
          stamp: stamp,
          kind: item.kind || "legacy",
          actor: actor,
          actorTeam: team,
          team: team,
          icon: { kind: "svg", name: lethal ? "SHOT_LIVE" : "RELOAD" },
          target: item.target || "",
          targetTeam: item.targetTeam || null,
          delta: item.delta || rawText,
          text: rawText,
          lethal: lethal
        });
      }
      return normalized;
    }

    if (view && Array.isArray(view.events) && view.events.length > 0) {
      var list = [];
      var r = (state && state.round) || (ctx && ctx.round) || 1;
      for (var j = 0; j < view.events.length; j++) {
        var entry = formatEventToSymbolRow(view.events[j], {
          roundNo: r,
          elapsedSecs: 0,
          roster: roster,
          byId: byId
        });
        if (entry) list.unshift(entry);
      }
      if (list.length > 0) return list;
    }

    return ChronicleStore.getEntries();
  }

  function buildChronicleSection(core, entries) {
    var el = core.el;
    var section = el("section", {
      class: "olm-chronicle",
      "aria-label": "The Chronicle"
    });

    section.appendChild(el("div", { class: "olm-section-rubric" }, [
      el("span", { class: "olm-section-rubric__title", text: "THE CHRONICLE" }),
      el("span", {
        class: "olm-section-rubric__meta",
        text: entries.length > 0 ? (entries.length + " SYMBOLS · LATEST FIRST") : "LATEST FIRST"
      })
    ]));

    var listEl = el("div", {
      class: "olm-chronicle-list",
      role: "log",
      "aria-live": "off"
    });

    if (entries.length === 0) {
      listEl.appendChild(el("div", {
        class: "olm-chronicle-empty",
        text: "AWAITING FIRST EVENT"
      }));
    } else {
      for (var i = 0; i < entries.length; i++) {
        listEl.appendChild(renderSymbolRow(entries[i], { mode: "chronicle" }));
      }
    }

    section.appendChild(listEl);
    return section;
  }

  function readCount(map, engineId, displayName) {
    if (!map || typeof map !== "object") return 0;
    if (map[engineId] != null) return Math.max(0, map[engineId] | 0);
    if (map[displayName] != null) return Math.max(0, map[displayName] | 0);
    return 0;
  }

  function buildVaultSection(core, view, livingCount) {
    var el = core.el;
    var itemCounts = (view && view.item_counts) || {};
    var useCounts = (view && view.use_counts) || {};
    var specialCounts = (view && view.special_counts) || {};
    var useLimit = Math.max(1, (view && view.use_limit != null) ? (view.use_limit | 0) : Math.max(1, livingCount));

    var section = el("section", {
      class: "olm-vault olm-no-crimson",
      "aria-label": "Vault and Table Limits"
    });

    section.appendChild(el("div", { class: "olm-section-rubric" }, [
      el("span", { class: "olm-section-rubric__title", text: "VAULT & TABLE LIMITS" }),
      el("span", { class: "olm-section-rubric__meta", text: "CAP = " + useLimit + " LIVING" })
    ]));

    // 3-Column Header: RELIC | IN PLAY | CAP LEFT
    section.appendChild(el("div", { class: "olm-vault-head", role: "row" }, [
      el("span", { class: "olm-vault-head__relic", text: "RELIC" }),
      el("span", { class: "olm-vault-head__inplay", text: "IN PLAY" }),
      el("span", { class: "olm-vault-head__cap", text: "CAP LEFT" })
    ]));

    var listEl = el("div", { class: "olm-vault-list", role: "list" });

    for (var i = 0; i < core.RELIC_ORDER.length; i++) {
      var engineId = core.RELIC_ORDER[i];
      var meta = core.RELICS[engineId];
      var inPlay = readCount(itemCounts, engineId, meta.name);
      var used = readCount(useCounts, engineId, meta.name);
      var left = Math.max(0, useLimit - used);
      var sealed = left === 0;
      var filledPips = sealed ? 0 : Math.max(1, Math.min(5, Math.round((left / useLimit) * 5)));

      // FIX-L2: NEVER attach .ol-ledger-row (4-col grid collision); use clean flex .olm-vault-row
      var rowClasses = ["olm-vault-row"];
      if (sealed) {
        rowClasses.push("is-sealed", "olm-locked", "ol-locked");
      }

      var iconEl = core.createIconEl(engineId, {
        size: 16,
        locked: sealed,
        className: "olm-icon-16"
      });

      var gaugeEl = el("span", {
        class: "olm-vault-gauge",
        "aria-label": sealed ? "0 of 5 vault pips remaining" : (filledPips + " of 5 vault pips remaining")
      });

      for (var p = 0; p < 5; p++) {
        var pipEmpty = sealed || p >= filledPips;
        gaugeEl.appendChild(el("span", {
          class: pipEmpty ? "olm-vault-pip olm-vault-pip--empty" : "olm-vault-pip",
          "aria-hidden": "true"
        }));
      }

      var rowEl = el("div", {
        class: rowClasses.join(" "),
        role: "listitem",
        "data-relic": engineId,
        "data-locked": sealed ? "true" : null,
        "aria-disabled": sealed ? "true" : null
      }, [
        iconEl,
        el("span", { class: "olm-vault-name", text: meta.name }),
        el("span", { class: "olm-vault-pts", text: meta.pts + "P" }),
        el("span", { class: "olm-vault-leader", "aria-hidden": "true" }),
        el("span", { class: "olm-vault-count", text: "×" + inPlay }),
        gaugeEl,
        el("span", {
          class: "olm-vault-left",
          text: sealed ? "SEALED" : (left + " LEFT")
        })
      ]);

      listEl.appendChild(rowEl);
    }

    section.appendChild(listEl);

    // RITES OF THE ANGEL — NO LIMIT Sub-Register (reload-batched special_counts)
    var ritesWrap = el("div", {
      class: "olm-vault-rites",
      "aria-label": "Rites of the Angel — No Limit"
    }, [
      el("div", { class: "olm-vault-rites__head" }, [
        el("span", { class: "olm-vault-rites__title", text: "RITES OF THE ANGEL — NO LIMIT" }),
        el("span", { class: "olm-vault-rites__note", text: "RELOAD-BATCHED" })
      ])
    ]);

    var ritesGrid = el("div", { class: "olm-vault-rites__grid" });
    for (var r = 0; r < core.RITE_ORDER.length; r++) {
      var riteId = core.RITE_ORDER[r];
      var riteMeta = core.RITES[riteId];
      var riteQty = readCount(specialCounts, riteId, riteMeta.name);
      var riteLocked = riteQty === 0;

      var cellClasses = ["olm-vault-rite-cell"];
      if (riteLocked) cellClasses.push("olm-locked", "ol-locked");

      ritesGrid.appendChild(el("div", {
        class: cellClasses.join(" "),
        "data-rite": riteId,
        "data-locked": riteLocked ? "true" : null
      }, [
        core.createIconEl(riteId, {
          size: 16,
          locked: riteLocked,
          className: "olm-icon-16"
        }),
        el("span", { class: "olm-vault-rite-cell__name", text: riteMeta.name }),
        el("span", { class: "olm-vault-rite-cell__qty", text: "×" + riteQty })
      ]));
    }

    ritesWrap.appendChild(ritesGrid);
    section.appendChild(ritesWrap);

    return section;
  }

  function computeFooterSummary(core, view, players) {
    var living = 0;
    var saints = 0;
    var sinners = 0;
    for (var i = 0; i < players.length; i++) {
      var p = players[i];
      if (!p || p.alive === false) continue;
      living += 1;
      var t = String(p.team || "").toUpperCase();
      if (t === "RED" || t === "SAINT" || t === "SAINTS") saints += 1;
      else if (t === "BLUE" || t === "SINNER" || t === "SINNERS") sinners += 1;
    }
    if (living === 0 && view && view.use_limit) {
      living = view.use_limit | 0;
    }

    var itemCounts = (view && view.item_counts) || {};
    var totalRelics = 0;
    for (var j = 0; j < core.RELIC_ORDER.length; j++) {
      var eid = core.RELIC_ORDER[j];
      totalRelics += readCount(itemCounts, eid, core.RELICS[eid].name);
    }

    var teamsActive = view && view.teams_active !== undefined
      ? Boolean(view.teams_active)
      : (living >= 3 && saints > 0 && sinners > 0);

    // STRICT ZERO AMMO-COUNT LEAKS: living / allegiance / relics ONLY
    var narrow = (typeof window !== "undefined" && window.innerWidth && window.innerWidth < 460);
    var text = teamsActive
      ? (narrow
          ? (living + " LIVING · " + saints + "S / " + sinners + "B · " + totalRelics + " RELICS")
          : (living + " LIVING · " + saints + " SAINTS · " + sinners + " SINNERS · " + totalRelics + " RELICS"))
      : (living + " LIVING · FREE FOR ALL · " + totalRelics + " RELICS");

    return {
      living: living,
      saints: saints,
      sinners: sinners,
      totalRelics: totalRelics,
      teamsActive: teamsActive,
      text: text
    };
  }

  function resolveTimer(state, ctx, view, entries) {
    var secs = null;
    if (ctx && ctx.timer && ctx.timer.secs != null) secs = ctx.timer.secs;
    else if (state && state.timer && state.timer.secs != null) secs = state.timer.secs;
    else if (view && typeof view.phase_ends_at === "number" && typeof view.server_now === "number") {
      secs = Math.max(0, Math.ceil(view.phase_ends_at - view.server_now));
    }

    var phase = (ctx && ctx.timer && ctx.timer.phase) ||
                (state && state.timer && state.timer.phase) ||
                (view && view.phase) ||
                "talk";
    var phaseUp = String(phase).toUpperCase();
    var roundNo = (state && state.round) ||
                  (ctx && ctx.round) ||
                  (entries.length > 0 && entries[0].round) ||
                  ChronicleStore.getRound() ||
                  1;

    var timerText = (ctx && ctx.timerText != null)
      ? String(ctx.timerText)
      : (secs != null ? formatMMSS(secs) : formatRoundCode(roundNo));

    var timerMeta = (ctx && ctx.timerMeta != null)
      ? String(ctx.timerMeta)
      : (formatRoundCode(roundNo) + " · " + phaseUp);

    // Wave 3 Fix C2: Strictly crimson ONLY when < 10s or AIMING
    var urgent = (ctx && ctx.timerUrgent != null)
      ? Boolean(ctx.timerUrgent)
      : ((secs != null && secs < 10) || phaseUp === "AIMING" || phaseUp === "DECISION" || phaseUp === "TAX");

    return {
      timerText: timerText,
      timerMeta: timerMeta,
      timerUrgent: urgent
    };
  }

  /* --------------------------------------------------------------------------
   * Main Entrypoint: renderLedger(state, ctx)
   * -------------------------------------------------------------------------- */
  function renderLedger(state, ctx) {
    state = state || {};
    ctx = ctx || {};
    var core = getCore();
    var el = core.el;
    var view = state.view || state || {};
    var roster = state.roster || ctx.roster || view.roster || {};
    var players = normalizePlayers(view);
    var byId = buildPlayerLookup(players);

    var entries = resolveChronicleEntries(state, ctx, view, roster, byId);
    var summary = computeFooterSummary(core, view, players);
    var timer = resolveTimer(state, ctx, view, entries);

    var chronicleEl = buildChronicleSection(core, entries);

    // Architectural Obelisk Chasm (>= 24px) via OLMCore.createObeliskDivider()
    var chasmEl = el("div", {
      class: "olm-obelisk-chasm",
      "aria-hidden": "true"
    }, [
      core.createObeliskDivider(301, {
        weight: "standard",
        color: core.PALETTE.STARK,
        ruleColor: core.PALETTE.ASH_DARK
      })
    ]);

    var vaultEl = buildVaultSection(core, view, summary.living);

    var spreadEl = el("div", { class: "olm-ledger-spread" }, [
      chronicleEl,
      chasmEl,
      vaultEl
    ]);

    var closeBtn = el("button", {
      type: "button",
      class: "olm-btn olm-btn--secondary",
      "data-action": "close",
      text: "✕ CLOSE",
      onClick: function () {
        core.dispatchAction(ctx.onAction, "close", "ledger", { reason: "user" }, view, ctx.onDispatch);
        if (typeof ctx.onClose === "function") ctx.onClose("user");
      }
    });

    var shellStack = core.createShell({
      id: "ledger",
      title: "THE LEDGER",
      className: "olm-sheet--ledger",
      subtitle: "CHRONICLE & TABLE LIMITS",
      lethal: false,
      mandatory: false,
      timerText: timer.timerText,
      timerMeta: timer.timerMeta,
      timerUrgent: timer.timerUrgent,
      tabRailEl: ctx.tabRailEl || null,
      bodyEl: spreadEl,
      footerLeft: summary.text,
      footerRight: closeBtn,
      onClose: ctx.onClose
    });

    return shellStack;
  }

  return {
    renderLedger: renderLedger,
    renderSymbolRow: renderSymbolRow,
    formatEventToSymbolRow: formatEventToSymbolRow,
    ChronicleStore: ChronicleStore,
    computeFooterSummary: computeFooterSummary,
    isLethalChronicleEntry: isLethalChronicleEntry
  };
});


  /* ==================== 6. sheets_yourmove.js ==================== */

/**
 * sheets_yourmove.js — Menu 4: YOUR MOVE (Action Deck & Mini JJ99 Target Reliquaries)
 * One Last Mercy Phase 2B (meridian-782f2dc67d)
 *
 * UMD/IIFE + CommonJS module attaching `renderYourMove` to `OLMMenus.yourMove`
 * and alias `OLMMenus.your_move`.
 *
 * Enforces:
 *  - Stage A (root): SHOOT (crimson lethal), CONVERT (never locked on !teams_active — FIX-P1),
 *    RELICS / RITES (opens Sanctum), OFFER TRADE / WITHDRAW OFFER (FIX-P3 guards), PASS.
 *  - Stage B1 (shoot): Crimson lethal framing, pinned SHOOT SELF · BONUS TURN ON BLANK hero
 *    card + forced-self banner, plus 2-col/3-col Mini JJ99 Target Reliquaries.
 *  - Stage B2 + C (convert / convert_pay): Target picker + Relic sacrifice selector emitting
 *    exact `{ type: "flip", target, items }` (never `{ type: "action", i }`).
 *  - Stage B4 (seize — FIX-P2): Reactive crimson SEIZE target picker emitting exact
 *    `{ type: "handler_seize", target, gen }`.
 *  - Strict 0% #FFFFFF inside locked/illegal target cards (.olm-locked + data-locked="true",
 *    locked 36x36 portrait via OLMCore.createPortraitEl(..., { size: 36, locked: true }),
 *    locked allegiance plates, locked Grace pips, explicit SWORN / CLAIMED / ALLY / 1V1 LOCK tag).
 *  - Strict Arterial Crimson (#C8102E) quarantine on timer notch (AIMING or < 10s only).
 */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  root.OLMMenus = root.OLMMenus || {};
  root.OLMMenus.yourMove = api.renderYourMove;
  root.OLMMenus.your_move = api.renderYourMove;
  root.OLMYourMove = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  function getCore(ctx) {
    var core = (ctx && ctx.core) || root.OLMCore;
    if (!core) {
      throw new Error("[OLMYourMove] OLMCore is required before rendering Menu 4 (YOUR MOVE).");
    }
    return core;
  }

  function normView(state) {
    if (!state) return {};
    return state.view || state;
  }

  function getPlayers(view) {
    return Array.isArray(view.players) ? view.players : [];
  }

  function getPlayerById(view, id) {
    var list = getPlayers(view);
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return null;
  }

  function getSeatName(view, id) {
    if (view && view.roster && view.roster[id] != null) return String(view.roster[id]);
    if (view && view.roster && view.roster[String(id)] != null) return String(view.roster[String(id)]);
    var p = getPlayerById(view, id);
    if (p && p.name) return String(p.name);
    return "P" + id;
  }

  function getPortraitIndex(view, p) {
    if (p && typeof p.portrait === "number") return p.portrait;
    if (view && view.portraits) {
      if (typeof view.portraits[p.id] === "number") return view.portraits[p.id];
      if (typeof view.portraits[String(p.id)] === "number") return view.portraits[String(p.id)];
    }
    return (p && typeof p.id === "number") ? (p.id % 12) : 0;
  }

  function computeRemainingSecs(view, ctx) {
    if (ctx && typeof ctx.remainingSecs === "number") return Math.max(0, Math.ceil(ctx.remainingSecs));
    if (typeof view.remaining_secs === "number") return Math.max(0, Math.ceil(view.remaining_secs));
    if (typeof view.phase_ends_at === "number" && typeof view.server_now === "number") {
      return Math.max(0, Math.ceil(view.phase_ends_at - view.server_now));
    }
    return null;
  }

  function formatClock(secs) {
    if (secs == null || !isFinite(secs)) return "--:--";
    var s = Math.max(0, Math.floor(secs));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ":" + (r < 10 ? "0" + r : String(r));
  }

  function phaseLabel(phase) {
    var p = String(phase || "").toLowerCase();
    if (p === "talk") return "TALK";
    if (p === "decision") return "DECIDE";
    if (p === "tax") return "TOLL";
    if (p === "aiming") return "AIMING";
    return p ? p.toUpperCase() : "TURN";
  }

  function isTimerUrgent(phase, secs) {
    // W2-04 BLOCKER-8: Talk is strictly 0% crimson; Action/Decision urgent in aiming or < 10s
    var ph = String(phase || "").toLowerCase();
    if (ph === "talk") return false;
    if (ph === "aiming") return true;
    return secs != null && secs < 10;
  }

  // W2-04 BLOCKER-7: Persist Talk PASS confirmation across same-turn view.gen bumps
  var _talkConfirmState = { key: null, armed: false };

  function totalRelicCount(hand) {
    if (!hand) return 0;
    var sum = 0;
    var keys = Object.keys(hand);
    for (var i = 0; i < keys.length; i++) {
      sum += Math.max(0, hand[keys[i]] | 0);
    }
    return sum;
  }

  function totalRelicPts(core, hand) {
    if (!hand) return 0;
    var sum = 0;
    var keys = Object.keys(hand);
    for (var i = 0; i < keys.length; i++) {
      var qty = Math.max(0, hand[keys[i]] | 0);
      sum += qty * core.getRelicPoints(keys[i]);
    }
    return sum;
  }

  function totalRiteCount(specials) {
    if (!specials) return 0;
    var sum = 0;
    var keys = Object.keys(specials);
    for (var i = 0; i < keys.length; i++) {
      sum += Math.max(0, specials[keys[i]] | 0);
    }
    return sum;
  }

  function getOrderedPlayers(view) {
    var players = getPlayers(view);
    var order = Array.isArray(view.order) ? view.order : null;
    if (!order || !order.length) return players.slice();
    var byId = {};
    var i;
    for (i = 0; i < players.length; i++) {
      if (players[i]) byId[players[i].id] = players[i];
    }
    var out = [];
    for (i = 0; i < order.length; i++) {
      if (byId[order[i]]) out.push(byId[order[i]]);
    }
    for (i = 0; i < players.length; i++) {
      if (players[i] && out.indexOf(players[i]) === -1) out.push(players[i]);
    }
    return out;
  }

  function isTaxSilent(view) {
    var legal = Array.isArray(view.legal) ? view.legal : [];
    if (view.tax_silent === true) return true;
    if (view.phase === "decision" && legal.length > 0) {
      for (var i = 0; i < legal.length; i++) {
        if (legal[i].kind !== "shoot") return false;
      }
      return true;
    }
    return false;
  }

  function dispatchSemantic(core, ctx, action, meta, view) {
    var onAction = ctx && ctx.onAction;
    var onDispatch = ctx && (ctx.onDispatch || ctx.send);
    return core.dispatchAction(onAction, action, "yourMove", meta, view, onDispatch);
  }

  function navigateToMenu(ctx, targetMenu, extra) {
    if (ctx && typeof ctx.openMenu === "function") {
      ctx.openMenu(targetMenu, extra || {});
      return;
    }
    if (ctx && typeof ctx.navigate === "function") {
      ctx.navigate(targetMenu, extra || {});
      return;
    }
    if (ctx && typeof ctx.onNavigate === "function") {
      ctx.onNavigate(targetMenu, extra || {});
      return;
    }
    if (ctx && typeof ctx.onAction === "function") {
      ctx.onAction({
        action: "open_menu",
        menuId: "yourMove",
        wire: null,
        meta: Object.assign({ menuId: "yourMove", targetMenu: targetMenu }, extra || {})
      });
    }
  }

  /* --------------------------------------------------------------------------
   * Illegal Target Reason Resolver (Shoot / Convert / Seize)
   * -------------------------------------------------------------------------- */
  function resolveTargetReason(mode, view, actor, target, livingCount) {
    if (!target || !target.alive) return "CLAIMED";
    var actorImmune = (actor && Array.isArray(actor.immune_from)) ? actor.immune_from : [];
    if (mode === "shoot") {
      if (actorImmune.indexOf(target.id) !== -1) return "SWORN";
      if (view.teams_active !== false && actor && target.team === actor.team) return "ALLY";
      return "ILLEGAL";
    }
    if (mode === "seize") {
      if (target.id === view.current && livingCount === 2) return "1V1 LOCK";
      if (actorImmune.indexOf(target.id) !== -1) return "SWORN";
      if (view.teams_active !== false && actor && target.team === actor.team) return "ALLY";
      return "ILLEGAL";
    }
    if (mode === "convert") {
      return "INSUFFICIENT PTS";
    }
    return "LOCKED";
  }

  /* --------------------------------------------------------------------------
   * Shared Mini JJ99 Target Reliquary Card Builder
   * -------------------------------------------------------------------------- */
  function buildTargetCard(core, view, p, opts) {
    var el = core.el;
    var isLegal = Boolean(opts.legal);
    var isLocked = !isLegal;
    var isLethalMode = Boolean(opts.lethal);
    var seatName = getSeatName(view, p.id);
    var isSelf = p.id === view.you;
    var displayName = isSelf ? (seatName + " (YOU)") : seatName;

    var cardClasses = ["olm-target-card"];
    if (isLocked) {
      cardClasses.push("olm-locked");
    } else if (isLethalMode) {
      cardClasses.push("olm-target-card--lethal");
    }

    // 36x36 untinted integer-scaled JJ99 portrait (0% #FFFFFF when locked)
    var portraitEl = core.createPortraitEl(getPortraitIndex(view, p), {
      size: 36,
      locked: isLocked,
      claimed: !p.alive,
      className: "olm-target-portrait",
      alt: displayName
    });

    var plateEl = core.allegianceBadge(p.team, {
      locked: isLocked,
      mini: true
    });

    var graceEl = core.gracePips(p.alive ? (p.cover | 0) : 0, core.MAX_COVER, {
      locked: isLocked
    });

    var identityEl = el("div", { class: "olm-target-card__identity" }, [
      el("span", { class: "olm-target-card__name", text: displayName }),
      el("div", { class: "olm-target-card__badges" }, [plateEl]),
      graceEl
    ]);

    var topRow = el("div", { class: "olm-target-card__top" }, [
      portraitEl,
      identityEl
    ]);

    // Bottom status badges (SWORN / TAXED / BLEEDING / DISCOUNT / explicit Reason Tag)
    var badges = [];
    if (isLocked) {
      if (p.alive) {
        if (p.shaken) {
          badges.push(el("span", { class: "olm-status-badge", text: "TAXED" }));
        }
        if (p.poisoned) {
          badges.push(el("span", { class: "olm-status-badge", text: "BLEEDING" }));
        }
      }
      badges.push(el("span", {
        class: "olm-status-badge olm-status-badge--reason",
        text: opts.reason || "LOCKED"
      }));
    } else {
      if (opts.discountBadge) {
        badges.push(el("span", {
          class: "olm-status-badge olm-status-badge--discount",
          text: opts.discountBadge
        }));
      }
      if (Array.isArray(p.immune_from) && p.immune_from.length > 0) {
        badges.push(el("span", {
          class: "olm-status-badge olm-status-badge--sworn",
          text: "SWORN"
        }));
      }
      if (p.shaken) {
        badges.push(el("span", {
          class: "olm-status-badge olm-status-badge--taxed",
          text: "TAXED"
        }));
      }
      if (p.poisoned) {
        var bleedLabel = "BLEEDING";
        badges.push(el("span", {
          class: "olm-status-badge olm-status-badge--bleeding",
          title: p.poison_by != null ? ("BY " + getSeatName(view, p.poison_by)) : null,
          text: bleedLabel
        }));
      }
    }

    var badgeRow = badges.length ? el("div", { class: "olm-target-card__badges" }, badges) : null;

    var cardBtn = el("button", {
      type: "button",
      class: cardClasses.join(" "),
      "data-target-id": String(p.id),
      "data-locked": isLocked ? "true" : "false",
      "aria-disabled": isLocked ? "true" : null,
      disabled: isLocked ? true : false,
      onClick: isLocked ? null : function () {
        if (typeof opts.onSelect === "function") opts.onSelect(p);
      }
    }, [topRow, badgeRow]);

    return cardBtn;
  }

  /* --------------------------------------------------------------------------
   * Main Renderer: renderYourMove(state, ctx)
   * -------------------------------------------------------------------------- */
  function renderYourMove(state, ctx) {
    ctx = ctx || {};
    var core = getCore(ctx);
    var el = core.el;
    var view = normView(state);

    var me = getPlayerById(view, view.you) || { id: view.you, team: "RED", cover: 3, alive: true, immune_from: [] };
    var players = getOrderedPlayers(view);
    var living = players.filter(function (p) { return p && p.alive; });
    var phase = String(view.phase || "decision").toLowerCase();
    var isMyTurn = view.current === view.you;
    var legal = Array.isArray(view.legal) ? view.legal : [];
    var taxSilent = isTaxSilent(view);
    var secs = computeRemainingSecs(view, ctx);

    // Legal action indices by kind
    var shootEntries = legal.filter(function (a) { return a && a.kind === "shoot"; });
    var flipEntries = legal.filter(function (a) { return a && a.kind === "flip"; });
    var shootByTarget = {};
    var flipByTarget = {};
    var i;
    for (i = 0; i < shootEntries.length; i++) {
      shootByTarget[shootEntries[i].target] = shootEntries[i];
    }
    for (i = 0; i < flipEntries.length; i++) {
      flipByTarget[flipEntries[i].target] = flipEntries[i];
    }

    var livingAllies = living.filter(function (p) {
      return p.id !== view.you && p.team === me.team;
    });

    // Local interactive state for in-place subview transitions
    var initialSubview = ctx.subview || (state && state.subview) || null;
    if (!initialSubview) {
      initialSubview = (!isMyTurn && view.handler_available) ? "seize" : "root";
    }
    var isTalkPhase = (phase === "talk");
    var isActionPhase = (phase === "decision" || phase === "aiming");
    var turnKey = String(view.you) + ":" + String(view.current) + ":" + (isTalkPhase ? "talk" : "other");
    if (!isMyTurn || !isTalkPhase || _talkConfirmState.key !== turnKey) {
      _talkConfirmState.key = turnKey;
      _talkConfirmState.armed = false;
    }

    var local = {
      subview: String(initialSubview).toLowerCase(),
      convertTargetId: ctx.convertTargetId != null ? ctx.convertTargetId : null,
      convertSelected: {}, // { MAGNET: 1, ... }
      confirmPass: Boolean(_talkConfirmState.armed),
      dispatched: false
    };

    function dispatchOnce(action, meta) {
      if (local.dispatched) return null;
      local.dispatched = true;
      _talkConfirmState.armed = false;
      local.confirmPass = false;
      return dispatchSemantic(core, ctx, action, meta, view);
    }

    // Host wrapper so internal subview clicks re-render seamlessly in place
    var hostWrap = el("div", { class: "olm-yourmove-host" });
    hostWrap.addEventListener("keydown", function (ev) {
      if (ev && ev.key === "Escape" && local.confirmPass) {
        ev.stopPropagation();
        ev.preventDefault();
        local.confirmPass = false;
        _talkConfirmState.armed = false;
        renderCurrent();
      }
    });

    function handleClose(reason) {
      _talkConfirmState.armed = false;
      local.confirmPass = false;
      local.dispatched = false;
      dispatchSemantic(core, ctx, "close", { reason: reason || "user" }, view);
      if (typeof ctx.onClose === "function") {
        ctx.onClose(reason || "user");
      }
    }

    function setSubview(nextView, opts) {
      local.subview = nextView;
      if (opts && opts.convertTargetId != null) {
        local.convertTargetId = opts.convertTargetId;
        local.convertSelected = {};
      }
      renderCurrent();
    }

    function buildBackButton(targetSubview, label) {
      return el("button", {
        type: "button",
        class: "olm-btn olm-btn--secondary",
        "data-action": "back",
        text: label || "← BACK",
        onClick: function () {
          setSubview(targetSubview);
        }
      });
    }

    /* ------------------------------------------------------------------------
     * Stage A: PHASE-FILTERED ROOT ACTION DECK (R6)
     *  - Talk: 0 SHOOT, 0 CONVERT, 0 .olm-locked; primary PASS TALK + inline confirm + legal TRADE
     *  - Action (decision/aiming): ONLY legal SHOOT and legal CONVERT; 0 PASS/TRADE, 0 .olm-locked
     * ------------------------------------------------------------------------ */
    function renderRoot() {
      var heldCount = totalRelicCount(view.your_hand);
      var myPts = totalRelicPts(core, view.your_hand);
      var po = view.pending_offer || null;
      var hasOutgoingOffer = Boolean(po && po.from === view.you);
      var deckPhaseAttr = !isMyTurn ? "waiting" : (isTalkPhase ? "talk" : "action");

      var deck = el("div", {
        class: "olm-move-deck",
        "data-subview": "root",
        "data-phase": deckPhaseAttr
      });

      if (isMyTurn && isTalkPhase) {
        // 1. Primary PASS TALK <-> inline CONFIRM PASS / CANCEL (0% crimson, 0 WS on arm)
        if (local.confirmPass) {
          var confirmSub = "ENTER 30S DECISION PHASE" + (po ? " · EXPIRES PENDING OFFER" : "");
          var confirmBox = el("div", {
            class: "olm-move-confirm",
            "data-confirm-pass": "true"
          }, [
            el("div", { class: "olm-move-confirm__copy" }, [
              el("span", { class: "olm-move-confirm__title", text: "PASS TALKING PHASE" }),
              el("span", { class: "olm-move-confirm__sub", text: confirmSub })
            ]),
            el("div", { class: "olm-move-confirm__actions" }, [
              el("button", {
                type: "button",
                class: "olm-btn olm-btn--primary",
                "data-action": "pass",
                text: "CONFIRM PASS",
                onClick: function () {
                  dispatchOnce("pass", {});
                }
              }),
              el("button", {
                type: "button",
                class: "olm-btn olm-btn--secondary",
                "data-action": "pass-talk-cancel",
                text: "CANCEL",
                onClick: function () {
                  local.confirmPass = false;
                  _talkConfirmState.armed = false;
                  renderCurrent();
                }
              })
            ])
          ]);
          deck.appendChild(confirmBox);
        } else {
          var passArmSub = "END TALK EARLY · ENTER 30S DECISION" + (po ? " · EXPIRES PENDING OFFER" : "");
          deck.appendChild(el("button", {
            type: "button",
            class: "olm-move-action olm-move-action--primary",
            "data-action": "pass-talk-arm",
            onClick: function () {
              local.confirmPass = true;
              _talkConfirmState.armed = true;
              renderCurrent();
            }
          }, [
            el("span", { class: "olm-move-action__copy" }, [
              el("span", { class: "olm-move-action__title", text: "PASS TALK" }),
              el("span", { class: "olm-move-action__sub", text: passArmSub })
            ]),
            el("span", { class: "olm-move-action__badge", text: "→ ACTION" })
          ]));
        }

        // 2. Legal Social Trade (strictly omitted when illegal — zero locked cards)
        var canOfferTrade = Boolean(
          !hasOutgoingOffer &&
          !view.bonus &&
          view.warrant_pick == null &&
          view.teams_active !== false &&
          livingAllies.length > 0
        );
        if (hasOutgoingOffer || canOfferTrade) {
          var tradeTitle = hasOutgoingOffer ? "WITHDRAW OFFER" : "OFFER TRADE";
          var tradeSub = hasOutgoingOffer
            ? ("PENDING TO " + getSeatName(view, po.to) + " · CANCEL OFFER")
            : "EXCHANGE RELICS WITH A LIVING ALLY";
          var tradeBadge = hasOutgoingOffer ? "WITHDRAW" : "EXCHANGE ▸";
          deck.appendChild(el("button", {
            type: "button",
            class: "olm-move-action",
            "data-action": hasOutgoingOffer ? "withdraw-trade" : "open-exchange",
            onClick: function () {
              if (hasOutgoingOffer) {
                dispatchOnce("withdraw_trade", {});
              } else {
                navigateToMenu(ctx, "exchange", {
                  partnerId: livingAllies.length === 1 ? livingAllies[0].id : null
                });
              }
            }
          }, [
            el("span", { class: "olm-move-action__copy" }, [
              el("span", { class: "olm-move-action__title", text: tradeTitle }),
              el("span", { class: "olm-move-action__sub", text: tradeSub })
            ]),
            el("span", { class: "olm-move-action__badge", text: tradeBadge })
          ]));
        }
      } else if (isMyTurn && isActionPhase) {
        // 1. Legal SHOOT (Crimson Lethal Framing)
        if (shootEntries.length > 0) {
          var forcedSelf = shootEntries.length === 1 && shootEntries[0].target === view.you;
          var shootSubText = forcedSelf
            ? "NO LEGAL ENEMIES · FORCED SELF-SHOT (BONUS + 1 RELIC ON BLANK)"
            : "SHOOT SELF (BONUS TURN + 1 RELIC ON BLANK) OR LIVING ENEMY";

          var shootTitleChildren = [document.createTextNode("SHOOT")];
          if (view.poison_armed) {
            shootTitleChildren.push(el("span", { class: "olm-move-venom-pill", text: "VENOM ARMED" }));
          }

          deck.appendChild(el("button", {
            type: "button",
            class: "olm-move-action olm-move-action--lethal",
            "data-action": "shoot-picker",
            onClick: function () { setSubview("shoot"); }
          }, [
            el("span", { class: "olm-move-action__copy" }, [
              el("span", { class: "olm-move-action__title" }, shootTitleChildren),
              el("span", { class: "olm-move-action__sub", text: shootSubText })
            ]),
            el("span", { class: "olm-move-action__badge", text: "CHOOSE ▸" })
          ]));
        }

        // 2. Legal CONVERT (W2-04 BLOCKER-6: strictly !taxSilent && flipEntries.length > 0; omitted otherwise)
        if (!taxSilent && flipEntries.length > 0) {
          var convertBadge = view.flipback_discount ? "4P SELF / 5P" : "5 PTS";
          deck.appendChild(el("button", {
            type: "button",
            class: "olm-move-action",
            "data-action": "convert-picker",
            onClick: function () { setSubview("convert"); }
          }, [
            el("span", { class: "olm-move-action__copy" }, [
              el("span", { class: "olm-move-action__title", text: "CONVERT" }),
              el("span", { class: "olm-move-action__sub", text: "FLIP ANY LIVING SOUL · SAINT ↔ SINNER" })
            ]),
            el("span", { class: "olm-move-action__badge", text: convertBadge })
          ]));
        }
      } else {
        // Off-turn fallback (reactive SEIZE if available, else non-interactive waiting note; 0 locked buttons)
        if (view.handler_available) {
          deck.appendChild(el("button", {
            type: "button",
            class: "olm-move-action olm-move-action--lethal",
            "data-action": "seize-picker",
            onClick: function () { setSubview("seize"); }
          }, [
            el("span", { class: "olm-move-action__copy" }, [
              el("span", { class: "olm-move-action__title", text: "SEIZE TRIGGER" }),
              el("span", { class: "olm-move-action__sub", text: "SECRETLY RE-AIM ACTIVE SHOOTER'S SHOT" })
            ]),
            el("span", { class: "olm-move-action__badge", text: "SEIZE ▸" })
          ]));
        } else {
          deck.appendChild(el("div", {
            class: "olm-move-waiting",
            text: "AWAITING " + getSeatName(view, view.current)
          }));
        }
      }

      var subtitle = isMyTurn
        ? (isTalkPhase
            ? "TALK PHASE · NEGOTIATE OR PASS TO ACTION"
            : (view.bonus
                ? "SILENT BONUS TURN · CHOOSE YOUR VERDICT"
                : (taxSilent ? "TOLL PAID (4 PTS) · SHOOT ONLY" : "ACTION PHASE · CHOOSE YOUR VERDICT")))
        : ("AWAITING " + getSeatName(view, view.current));

      return core.createShell({
        id: "yourMove",
        className: "olm-sheet--move",
        title: "YOUR MOVE",
        subtitle: subtitle,
        lethal: false,
        timerText: formatClock(secs),
        timerMeta: phaseLabel(phase),
        timerUrgent: isTimerUrgent(phase, secs),
        bodyEl: deck,
        footerLeft: el("span", {
          text: living.length + " LIVING · " + heldCount + "/8 RELICS · " + myPts + " PTS"
        }),
        onClose: handleClose,
        tabRailEl: ctx.tabRailEl || null
      });
    }

    /* ------------------------------------------------------------------------
     * Stage B1: SHOOT TARGET PICKER (Crimson Lethal + Self-Shoot Hero)
     * ------------------------------------------------------------------------ */
    function renderShootPicker() {
      var container = el("div", { class: "olm-move-deck", "data-subview": "shoot" });
      var selfEntry = shootByTarget[view.you] || null;
      var forcedSelf = shootEntries.length === 1 && selfEntry != null;

      if (forcedSelf) {
        container.appendChild(el("div", {
          class: "olm-forced-self-banner",
          text: "NO LEGAL ENEMIES — YOU FACE THE EYE (CONVERT A SOUL TO UNLOCK TARGETS)"
        }));
      }

      // Pinned Hero Card: SHOOT SELF · BONUS TURN ON BLANK
      var selfPortrait = core.createPortraitEl(getPortraitIndex(view, me), {
        size: 36,
        locked: !selfEntry,
        className: "olm-target-portrait",
        alt: getSeatName(view, view.you)
      });

      var selfRiskText = me.cover <= 1
        ? "MORTAL PERIL · 1 GRACE LEFT"
        : (view.poison_armed ? "LIVE: −1 GRACE + VENOM BLEED" : "LIVE: −1 GRACE · TURN ENDS");

      var selfHero = el("button", {
        type: "button",
        class: selfEntry ? "olm-shoot-self-card" : "olm-shoot-self-card olm-locked",
        "data-target-id": String(view.you),
        "data-action": "shoot-self",
        "data-locked": selfEntry ? "false" : "true",
        disabled: selfEntry ? false : true,
        onClick: selfEntry ? function () {
          dispatchOnce("shoot", { target: view.you, i: selfEntry.i });
        } : null
      }, [
        selfPortrait,
        el("div", { class: "olm-shoot-self-card__body" }, [
          el("span", { class: "olm-shoot-self-card__title", text: "SHOOT SELF" }),
          el("span", { class: "olm-shoot-self-card__bonus", text: "BONUS TURN + 1 RELIC ON BLANK" }),
          el("span", { class: "olm-shoot-self-card__risk", text: selfRiskText })
        ]),
        el("span", { class: "olm-shoot-self-card__cta", text: "FIRE ▸" })
      ]);
      container.appendChild(selfHero);

      // Other Souls Rubric + Mini JJ99 Target Reliquaries Grid
      var others = players.filter(function (p) { return p && p.id !== view.you; });
      // Sort legal targets first, then illegal/locked targets
      others.sort(function (a, b) {
        var aLeg = shootByTarget[a.id] ? 0 : 1;
        var bLeg = shootByTarget[b.id] ? 0 : 1;
        if (aLeg !== bLeg) return aLeg - bLeg;
        return (a.alive ? 0 : 1) - (b.alive ? 0 : 1);
      });

      var legalEnemyCount = others.filter(function (p) { return Boolean(shootByTarget[p.id]); }).length;
      container.appendChild(el("div", { class: "olm-section-rubric" }, [
        el("span", { class: "olm-section-rubric__title", text: "OTHER SOULS" }),
        el("span", { class: "olm-section-rubric__meta", text: legalEnemyCount + " LEGAL TARGET" + (legalEnemyCount === 1 ? "" : "S") })
      ]));

      var grid = el("div", { class: "olm-target-grid", role: "list" });
      for (var idx = 0; idx < others.length; idx++) {
        (function (p) {
          var entry = shootByTarget[p.id] || null;
          var card = buildTargetCard(core, view, p, {
            legal: Boolean(entry),
            lethal: true,
            reason: entry ? null : resolveTargetReason("shoot", view, me, p, living.length),
            onSelect: function () {
              dispatchOnce("shoot", { target: p.id, i: entry.i });
            }
          });
          grid.appendChild(card);
        })(others[idx]);
      }
      container.appendChild(grid);

      return core.createShell({
        id: "yourMove",
        className: "olm-sheet--move olm-sheet--shoot",
        title: "SHOOT · CHOOSE VERDICT",
        subtitle: "LIVE: −1 GRACE · BLANK: TURN ENDS (SELF: BONUS TURN + 1 RELIC)",
        lethal: true,
        timerText: formatClock(secs),
        timerMeta: phaseLabel(phase),
        timerUrgent: isTimerUrgent(phase, secs),
        bodyEl: container,
        footerLeft: buildBackButton("root", "← YOUR MOVE"),
        onClose: handleClose,
        tabRailEl: ctx.tabRailEl || null
      });
    }

    /* ------------------------------------------------------------------------
     * Stage B2: CONVERT TARGET PICKER (0% Crimson)
     * ------------------------------------------------------------------------ */
    function renderConvertPicker() {
      var container = el("div", { class: "olm-move-deck", "data-subview": "convert" });
      var sorted = players.slice();
      sorted.sort(function (a, b) {
        if (a.id === view.you) return -1;
        if (b.id === view.you) return 1;
        var aLeg = flipByTarget[a.id] ? 0 : 1;
        var bLeg = flipByTarget[b.id] ? 0 : 1;
        if (aLeg !== bLeg) return aLeg - bLeg;
        return (a.alive ? 0 : 1) - (b.alive ? 0 : 1);
      });

      container.appendChild(el("div", { class: "olm-section-rubric" }, [
        el("span", { class: "olm-section-rubric__title", text: "SELECT SOUL TO CONVERT" }),
        el("span", {
          class: "olm-section-rubric__meta",
          text: view.flipback_discount ? "4 PTS SELF · 5 PTS OTHER" : "5 PTS RELIC SACRIFICE"
        })
      ]));

      var grid = el("div", { class: "olm-target-grid", role: "list" });
      for (var idx = 0; idx < sorted.length; idx++) {
        (function (p) {
          var entry = flipByTarget[p.id] || null;
          var isSelfDiscount = p.id === view.you && Boolean(view.flipback_discount);
          var card = buildTargetCard(core, view, p, {
            legal: Boolean(entry),
            lethal: false,
            discountBadge: isSelfDiscount ? "4 PTS DISCOUNT" : null,
            reason: entry ? null : resolveTargetReason("convert", view, me, p, living.length),
            onSelect: function () {
              setSubview("convert_pay", { convertTargetId: p.id });
            }
          });
          grid.appendChild(card);
        })(sorted[idx]);
      }
      container.appendChild(grid);

      return core.createShell({
        id: "yourMove",
        className: "olm-sheet--move olm-sheet--convert",
        title: "CONVERT · CHOOSE SOUL",
        subtitle: "FLIP ALLEGIANCE · SAINT ↔ SINNER · OVERPAY IS BURNED",
        lethal: false,
        timerText: formatClock(secs),
        timerMeta: phaseLabel(phase),
        timerUrgent: isTimerUrgent(phase, secs),
        bodyEl: container,
        footerLeft: buildBackButton("root", "← YOUR MOVE"),
        onClose: handleClose,
        tabRailEl: ctx.tabRailEl || null
      });
    }

    /* ------------------------------------------------------------------------
     * Stage C: CONVERT RELIC SACRIFICE SELECTOR ({ type: "flip", target, items })
     * ------------------------------------------------------------------------ */
    function renderConvertPay() {
      var target = getPlayerById(view, local.convertTargetId) || me;
      var entry = flipByTarget[target.id] || null;
      var cost = (entry && typeof entry.cost === "number")
        ? entry.cost
        : ((target.id === view.you && view.flipback_discount) ? 4 : 5);
      var tTeam = String(target.team || "").toUpperCase();
      var curSide = (tTeam === "RED" || tTeam === "SAINT" || tTeam === "SAINTS") ? "SAINT" : "SINNER";
      var nextSide = curSide === "SAINT" ? "SINNER" : "SAINT";

      var selectedSum = 0;
      var expandedItems = [];
      for (var r = 0; r < core.RELIC_ORDER.length; r++) {
        var rId = core.RELIC_ORDER[r];
        var q = Math.max(0, local.convertSelected[rId] | 0);
        selectedSum += q * core.getRelicPoints(rId);
        for (var c = 0; c < q; c++) expandedItems.push(rId);
      }
      var canConfirm = selectedSum >= cost && expandedItems.length > 0;

      var container = el("div", { class: "olm-move-deck", "data-subview": "convert_pay" });
      container.appendChild(el("div", { class: "olm-section-rubric" }, [
        el("span", {
          class: "olm-section-rubric__title",
          text: getSeatName(view, target.id) + " · " + curSide + " → " + nextSide
        }),
        el("span", {
          class: "olm-section-rubric__meta",
          text: "SELECTED " + selectedSum + " / " + cost + " PTS"
        })
      ]));

      container.appendChild(el("p", {
        class: "olm-move-action__sub",
        text: "OVERPAY IS BURNED — NO CHANGE · RITES ARE 0 PTS"
      }));

      var hand = view.your_hand || {};
      var listEl = el("div", { class: "olm-move-deck" });

      for (var k = 0; k < core.RELIC_ORDER.length; k++) {
        (function (en) {
          var meta = core.RELICS[en];
          var own = Math.max(0, hand[en] | 0);
          var sel = Math.max(0, Math.min(own, local.convertSelected[en] | 0));
          var isLocked = own === 0;

          var row = el("div", {
            class: isLocked ? "olm-move-action olm-locked" : "olm-move-action",
            "data-relic": en,
            "data-locked": isLocked ? "true" : "false",
            "aria-disabled": isLocked ? "true" : null
          }, [
            el("div", { class: "olm-target-card__top" }, [
              core.createIconEl(en, { size: 24, locked: isLocked }),
              el("div", { class: "olm-move-action__copy" }, [
                el("span", { class: "olm-move-action__title", text: meta.name + " · " + meta.pts + " PTS" }),
                el("span", {
                  class: "olm-move-action__sub",
                  text: isLocked ? "NONE HELD" : ("HELD ×" + own + (sel > 0 ? (" · BURNING ×" + sel) : ""))
                })
              ])
            ]),
            isLocked
              ? el("span", { class: "olm-status-badge olm-status-badge--reason", text: "NONE HELD" })
              : el("div", { class: "olm-stepper", role: "group", "aria-label": meta.name + " sacrifice" }, [
                  el("button", {
                    type: "button",
                    class: sel <= 0 ? "olm-stepper__btn olm-locked" : "olm-stepper__btn",
                    "data-locked": sel <= 0 ? "true" : "false",
                    disabled: sel <= 0,
                    text: "−",
                    onClick: function () {
                      local.convertSelected[en] = Math.max(0, sel - 1);
                      renderCurrent();
                    }
                  }),
                  el("span", { class: "olm-stepper__val", text: String(sel) }),
                  el("button", {
                    type: "button",
                    class: sel >= own ? "olm-stepper__btn olm-locked" : "olm-stepper__btn",
                    "data-locked": sel >= own ? "true" : "false",
                    disabled: sel >= own,
                    text: "+",
                    onClick: function () {
                      local.convertSelected[en] = Math.min(own, sel + 1);
                      renderCurrent();
                    }
                  })
                ])
          ]);
          listEl.appendChild(row);
        })(core.RELIC_ORDER[k]);
      }

      container.appendChild(listEl);

      var confirmBtn = el("button", {
        type: "button",
        class: canConfirm ? "olm-btn olm-btn--primary" : "olm-btn olm-locked",
        "data-action": "confirm-convert",
        "data-locked": canConfirm ? "false" : "true",
        "aria-disabled": canConfirm ? null : "true",
        disabled: canConfirm ? false : true,
        text: "CONVERT ▸",
        onClick: canConfirm ? function () {
          // Exact server wire: { type: "flip", target, items }
          dispatchSemantic(core, ctx, "convert", {
            target: target.id,
            items: expandedItems
          }, view);
        } : null
      });

      return core.createShell({
        id: "yourMove",
        className: "olm-sheet--move olm-sheet--convert-pay",
        title: "CONVERT · SACRIFICE RELICS",
        subtitle: "PAY " + cost + " PTS TO FLIP " + getSeatName(view, target.id),
        lethal: false,
        timerText: formatClock(secs),
        timerMeta: phaseLabel(phase),
        timerUrgent: isTimerUrgent(phase, secs),
        bodyEl: container,
        footerLeft: buildBackButton("convert", "← TARGETS"),
        footerRight: confirmBtn,
        onClose: handleClose,
        tabRailEl: ctx.tabRailEl || null
      });
    }

    /* ------------------------------------------------------------------------
     * Stage B4: SEIZE TARGET PICKER (FIX-P2 — { type: "handler_seize", target, gen })
     * ------------------------------------------------------------------------ */
    function renderSeizePicker() {
      var container = el("div", { class: "olm-move-deck", "data-subview": "seize" });
      var shooter = getPlayerById(view, view.current);
      var rawSeizeIds = Array.isArray(view.seize_ids) ? view.seize_ids.slice() : [];
      // Defensive 1v1 self-redirect lock
      if (living.length === 2) {
        rawSeizeIds = rawSeizeIds.filter(function (id) { return id !== view.current; });
      }
      var seizeSet = {};
      for (var s = 0; s < rawSeizeIds.length; s++) {
        seizeSet[rawSeizeIds[s]] = true;
      }

      var sorted = players.slice();
      sorted.sort(function (a, b) {
        var aLeg = seizeSet[a.id] ? 0 : 1;
        var bLeg = seizeSet[b.id] ? 0 : 1;
        if (aLeg !== bLeg) return aLeg - bLeg;
        return (a.alive ? 0 : 1) - (b.alive ? 0 : 1);
      });

      container.appendChild(el("div", { class: "olm-section-rubric" }, [
        el("span", {
          class: "olm-section-rubric__title",
          text: "REDIRECT " + getSeatName(view, view.current) + "'S SHOT"
        }),
        el("span", {
          class: "olm-section-rubric__meta",
          text: rawSeizeIds.length + " LEGAL TARGET" + (rawSeizeIds.length === 1 ? "" : "S")
        })
      ]));

      var grid = el("div", { class: "olm-target-grid", role: "list" });
      for (var idx = 0; idx < sorted.length; idx++) {
        (function (p) {
          var isLegal = Boolean(seizeSet[p.id]);
          var card = buildTargetCard(core, view, p, {
            legal: isLegal,
            lethal: true,
            reason: isLegal ? null : resolveTargetReason("seize", view, shooter, p, living.length),
            onSelect: function () {
              dispatchSemantic(core, ctx, "use_special", {
                kind: "HANDLER",
                target: p.id,
                gen: view.gen
              }, view);
            }
          });
          grid.appendChild(card);
        })(sorted[idx]);
      }
      container.appendChild(grid);

      return core.createShell({
        id: "yourMove",
        className: "olm-sheet--move olm-sheet--seize",
        title: "SEIZE · RE-AIM SHOT",
        subtitle: "SECRET — NO TRACE UNTIL SHOT LANDS",
        lethal: true,
        timerText: formatClock(secs),
        timerMeta: phaseLabel(phase),
        timerUrgent: isTimerUrgent(phase, secs),
        bodyEl: container,
        footerLeft: isMyTurn ? buildBackButton("root", "← YOUR MOVE") : el("span", { text: "ANONYMOUS RITE · 0 PTS" }),
        onClose: handleClose,
        tabRailEl: ctx.tabRailEl || null
      });
    }

    function renderCurrent() {
      while (hostWrap.firstChild) {
        hostWrap.removeChild(hostWrap.firstChild);
      }
      var shellStack;
      if (local.subview === "shoot") {
        shellStack = renderShootPicker();
      } else if (local.subview === "convert") {
        shellStack = renderConvertPicker();
      } else if (local.subview === "convert_pay") {
        shellStack = renderConvertPay();
      } else if (local.subview === "seize") {
        shellStack = renderSeizePicker();
      } else {
        shellStack = renderRoot();
      }
      hostWrap.appendChild(shellStack);
      hostWrap._olmShell = shellStack._olmShell;
      hostWrap._olmBody = shellStack._olmBody;
      hostWrap._olmBodyInner = shellStack._olmBodyInner;
      hostWrap._olmTimerNotch = shellStack._olmTimerNotch;
    }

    renderCurrent();
    return hostWrap;
  }

  return {
    renderYourMove: renderYourMove,
    resolveTargetReason: resolveTargetReason
  };
});


  /* ==================== 7. sheets_dossiers.js ==================== */

/* ============================================================================
 * One Last Mercy — Phase 2B (meridian-782f2dc67d)
 * Menu 5: VISION & INQUEST Private Dossiers (`sheets_dossiers.js`)
 *
 * Implements:
 *   - `renderVision(state, ctx)`  -> `OLMMenus.vision`
 *   - `renderInquest(state, ctx)` -> `OLMMenus.inquest`
 *
 * Wave 9 Fixes Applied:
 *   - GAP-06 / DEFECT-W7-02: Unwraps canonical `{ view: {...}, roster, portraits,
 *     emptyInquest, timer }` envelope in BOTH `renderVision` and `renderInquest`
 *     while maintaining full backward compatibility with flat `view` fixtures.
 *   - GAP-09: Uses `OLMCore.gracePips` in VISION so <= 2 Grace FADING pips and
 *     BLEEDING status tags show surgical peril parity while keeping the Vision
 *     frame, headers, and Relic/Rite chips 0% crimson.
 *   - GAP-10: Aligns timer urgency (`decision` / `tax` / `aiming` / `< 10s`)
 *     and supports `state.remaining_secs` / `state.timer.secs`.
 *
 * STRICT RULE LOCKS ENFORCED:
 *   1. VISION: Shows ALL living souls' BOTH Relics AND Rites in structured
 *      Soul Dossier rows (36x36 untinted JJ99 portrait + name + SAINT/SINNER
 *      plate + separate RELICS and RITES icon-chip columns). ZERO ASCII debug
 *      strings (`CHA×1 | INQ×1`). Handles 6-player and 12-player tables cleanly.
 *   2. INQUEST: Shows target's RELICS ONLY (100% hides Rites — whitelists
 *      strictly against OLMCore.RELIC_ORDER and strips all Rite/special keys).
 *      NEVER uses the word "SEIZE" in Inquest copy. One-tap steal cards emit
 *      exact `inquest_steal` (`warrant_take`) actions; 0-Relic target renders
 *      pure-#666666 carved monument `NO RELICS HELD — INQUEST CONSUMED` with
 *      `✓ ACKNOWLEDGE / CLOSE` (never sends `warrant_take` on auto-consumed).
 * ============================================================================ */

(function (global) {
  "use strict";

  function requireCore() {
    var core = (typeof OLMCore !== "undefined" && OLMCore) ||
               (global && global.OLMCore) ||
               null;
    if (!core) {
      throw new Error("[sheets_dossiers] OLMCore is required before rendering Menu 5.");
    }
    return core;
  }

  // ---------------------------------------------------------------------------
  // Shared State Unwrapping & Format Helpers (GAP-06 / DEFECT-W7-02)
  // ---------------------------------------------------------------------------

  function normalizeDossierState(rawState) {
    if (!rawState || typeof rawState !== "object") return {};
    var base = (rawState.view && typeof rawState.view === "object") ? rawState.view : rawState;
    var merged = {};
    var k;
    for (k in base) {
      if (Object.prototype.hasOwnProperty.call(base, k)) merged[k] = base[k];
    }
    var overrides = [
      "roster",
      "portraits",
      "timer",
      "emptyInquest",
      "vision",
      "inquest",
      "round",
      "secs",
      "remaining_secs",
      "timerText",
      "dragnet_report",
      "warrant_pick"
    ];
    for (var i = 0; i < overrides.length; i++) {
      var key = overrides[i];
      if (rawState[key] != null) merged[key] = rawState[key];
    }
    return merged;
  }

  function formatTimer(state) {
    var phaseRaw = String((state && state.phase) || "talk").toUpperCase();
    var secs = null;
    if (state && state.timer && typeof state.timer.secs === "number") {
      secs = state.timer.secs;
    } else if (state && typeof state.remaining_secs === "number") {
      secs = state.remaining_secs;
    } else if (state && typeof state.secs === "number") {
      secs = state.secs;
    } else if (state && typeof state.phase_ends_at === "number" && typeof state.server_now === "number") {
      secs = Math.max(0, state.phase_ends_at - state.server_now);
    }

    var timerText = (state && typeof state.timerText === "string" && state.timerText)
      ? state.timerText
      : (secs != null
        ? (Math.floor(Math.max(0, secs) / 60) + ":" + ("0" + Math.floor(Math.max(0, secs) % 60)).slice(-2))
        : "--:--");

    var urgentFromTimer = Boolean(state && state.timer && state.timer.urgent);
    var timerUrgent = urgentFromTimer ||
                      phaseRaw === "AIMING" ||
                      phaseRaw === "DECISION" ||
                      phaseRaw === "TAX" ||
                      (secs != null && secs < 10);
    var roundTag = (state && state.round != null) ? (" · R" + ("0" + state.round).slice(-2)) : "";

    return {
      timerText: timerText,
      timerMeta: phaseRaw + roundTag,
      timerUrgent: timerUrgent
    };
  }

  function getPlayerById(state, id) {
    var players = (state && Array.isArray(state.players)) ? state.players : [];
    for (var i = 0; i < players.length; i++) {
      if (players[i] && String(players[i].id) === String(id)) return players[i];
    }
    return null;
  }

  function getPlayerName(state, id) {
    if (state && state.roster && state.roster[id] != null) {
      return String(state.roster[id]);
    }
    var p = getPlayerById(state, id);
    if (p && p.name) return String(p.name);
    return "P" + String(id);
  }

  function getPortraitIdx(state, id) {
    if (state && state.portraits && state.portraits[id] != null) {
      return state.portraits[id] | 0;
    }
    var p = getPlayerById(state, id);
    if (p && p.portrait != null) return p.portrait | 0;
    return ((Number(id) | 0) % 12 + 12) % 12;
  }

  function computeOrnamentWidth(maxW) {
    var vw = (global && global.innerWidth) ? global.innerWidth : 390;
    var avail = Math.max(121, Math.min(maxW || 520, vw - 76));
    return (avail % 2 === 1) ? avail : (avail - 1);
  }

  function sumHandCounts(hand) {
    var total = 0;
    if (!hand || typeof hand !== "object") return 0;
    var keys = Object.keys(hand);
    for (var i = 0; i < keys.length; i++) {
      var n = hand[keys[i]] | 0;
      if (n > 0) total += n;
    }
    return total;
  }

  /**
   * Whitelist-normalize a Relic count map strictly to OLMCore.RELIC_ORDER.
   * Unconditionally strips any Rite or unknown key.
   */
  function normalizeRelicsOnly(core, rawHand) {
    var counts = {};
    if (Array.isArray(rawHand)) {
      for (var i = 0; i < rawHand.length; i++) {
        var rArr = core.getRelic(rawHand[i]);
        if (rArr) counts[rArr.id] = (counts[rArr.id] || 0) + 1;
      }
    } else if (rawHand && typeof rawHand === "object") {
      var keys = Object.keys(rawHand);
      for (var j = 0; j < keys.length; j++) {
        // Explicit Rule Lock: reject any Rite key unconditionally
        if (core.getRite(keys[j])) continue;
        var rObj = core.getRelic(keys[j]);
        var qty = rawHand[keys[j]] | 0;
        if (rObj && qty > 0) {
          counts[rObj.id] = (counts[rObj.id] || 0) + qty;
        }
      }
    }
    var ordered = [];
    for (var k = 0; k < core.RELIC_ORDER.length; k++) {
      var id = core.RELIC_ORDER[k];
      if ((counts[id] | 0) > 0) {
        ordered.push({ relic: core.RELICS[id], count: counts[id] | 0 });
      }
    }
    return ordered;
  }

  /**
   * Whitelist-normalize a Rite count map strictly to OLMCore.RITE_ORDER (VISION only).
   */
  function normalizeRitesOnly(core, rawSpecials) {
    var counts = {};
    if (Array.isArray(rawSpecials)) {
      for (var i = 0; i < rawSpecials.length; i++) {
        var rtArr = core.getRite(rawSpecials[i]);
        if (rtArr) counts[rtArr.id] = (counts[rtArr.id] || 0) + 1;
      }
    } else if (rawSpecials && typeof rawSpecials === "object") {
      var keys = Object.keys(rawSpecials);
      for (var j = 0; j < keys.length; j++) {
        var rtObj = core.getRite(keys[j]);
        var qty = rawSpecials[keys[j]] | 0;
        if (rtObj && qty > 0) {
          counts[rtObj.id] = (counts[rtObj.id] || 0) + qty;
        }
      }
    }
    var ordered = [];
    for (var k = 0; k < core.RITE_ORDER.length; k++) {
      var id = core.RITE_ORDER[k];
      if ((counts[id] | 0) > 0) {
        ordered.push({ rite: core.RITES[id], count: counts[id] | 0 });
      }
    }
    return ordered;
  }

  // ---------------------------------------------------------------------------
  // 1. MENU 5A — VISION (DRAGNET) PRIVATE SOUL DOSSIER
  // ---------------------------------------------------------------------------

  function extractVisionEntries(core, state) {
    var youId = state && state.you != null ? state.you : null;
    var report = (state && state.dragnet_report) ||
                 (state && state.vision && (state.vision.report || state.vision.dragnet_report)) ||
                 null;

    var reportMap = {};
    if (Array.isArray(report)) {
      for (var a = 0; a < report.length; a++) {
        var rowA = report[a];
        if (rowA && rowA.id != null) reportMap[String(rowA.id)] = rowA;
      }
    } else if (report && typeof report === "object") {
      reportMap = report;
    } else if (state && state.vision && Array.isArray(state.vision.souls)) {
      for (var s = 0; s < state.vision.souls.length; s++) {
        var soul = state.vision.souls[s];
        if (soul && soul.id != null) reportMap[String(soul.id)] = soul;
      }
    }

    var seen = {};
    var orderedIds = [];
    var order = (state && Array.isArray(state.order) && state.order.length)
      ? state.order
      : ((state && Array.isArray(state.players)) ? state.players.map(function (p) { return p.id; }) : []);

    for (var i = 0; i < order.length; i++) {
      var oid = order[i];
      var key = String(oid);
      if (seen[key]) continue;
      if (youId != null && String(youId) === key) continue;
      var pObj = getPlayerById(state, oid);
      if (pObj && pObj.alive === false) continue;
      if (reportMap[key] || (pObj && (pObj.hand || pObj.relics || pObj.specials || pObj.rites))) {
        seen[key] = true;
        orderedIds.push(oid);
      }
    }

    // Fallback: include any remaining keys present in reportMap (skipping self / dead)
    var rKeys = Object.keys(reportMap);
    for (var r = 0; r < rKeys.length; r++) {
      var rk = rKeys[r];
      if (seen[rk]) continue;
      if (youId != null && String(youId) === rk) continue;
      var rp = getPlayerById(state, rk);
      if (rp && rp.alive === false) continue;
      seen[rk] = true;
      orderedIds.push(rp ? rp.id : rk);
    }

    var entries = [];
    for (var e = 0; e < orderedIds.length; e++) {
      var pid = orderedIds[e];
      var pKey = String(pid);
      var p = getPlayerById(state, pid) || { id: pid, team: "RED", cover: 3, alive: true };
      var raw = reportMap[pKey] || {};

      // Support both { hand, specials } / { relics, rites } and legacy flat { MAGNET: 1 }
      var rawHand = raw.hand || raw.relics || p.hand || p.relics || raw;
      var rawSpecials = raw.specials || raw.rites || p.specials || p.rites || {};

      entries.push({
        id: pid,
        name: raw.name || getPlayerName(state, pid),
        team: raw.team || p.team || "RED",
        cover: typeof raw.cover === "number" ? raw.cover : (typeof p.cover === "number" ? p.cover : 3),
        portrait: raw.portrait != null ? raw.portrait : getPortraitIdx(state, pid),
        shaken: Boolean(p.shaken || raw.shaken),
        poisoned: Boolean(p.poisoned || raw.poisoned),
        sworn: Boolean((Array.isArray(p.immune_from) && p.immune_from.length > 0) || raw.sworn),
        relics: normalizeRelicsOnly(core, rawHand),
        rites: normalizeRitesOnly(core, rawSpecials)
      });
    }

    return entries;
  }

  function renderVision(rawState, ctx) {
    var core = requireCore();
    var state = normalizeDossierState(rawState);
    ctx = ctx || {};
    var timer = formatTimer(state);
    var entries = extractVisionEntries(core, state);

    var container = core.el("div", {
      class: "olm-vision",
      "data-dossier": "vision"
    });

    // Engraved Header Ornament (0% crimson)
    container.appendChild(core.el("div", { class: "olm-ledger-ornament" }, [
      core.createLedgerHeaderCanvas(computeOrnamentWidth(520), 19, { lethal: false })
    ]));

    // Desktop 3-Column Header Rubric (hidden on mobile < 600px via CSS)
    container.appendChild(core.el("div", { class: "olm-vision-head", "aria-hidden": "true" }, [
      core.el("span", { text: "SOUL" }),
      core.el("span", { text: "RELICS" }),
      core.el("span", { text: "RITES" })
    ]));

    // Living Soul Dossier Rows
    var listEl = core.el("div", { class: "olm-vision-list", role: "list" });

    if (entries.length === 0) {
      listEl.appendChild(core.el("div", {
        class: "olm-dossier-empty",
        text: "NO OTHER LIVING SOULS AT THE TABLE"
      }));
    } else {
      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];

        // 1. Identity Cell (36x36 untinted JJ99 portrait + name + SAINT/SINNER + Grace pips)
        var statusBadges = [];
        if (entry.poisoned) {
          statusBadges.push(core.el("span", { class: "olm-status-badge olm-status-badge--bleeding", text: "BLEEDING" }));
        }
        if (entry.shaken) {
          statusBadges.push(core.el("span", { class: "olm-status-badge", text: "TAXED" }));
        }
        if (entry.sworn) {
          statusBadges.push(core.el("span", { class: "olm-status-badge", text: "SWORN" }));
        }

        var soulTop = core.el("div", { class: "olm-vision-soul__top" }, [
          core.el("span", { class: "olm-vision-soul__name", text: entry.name }),
          core.allegianceBadge(entry.team, { mini: true })
        ]);

        // GAP-09 Fix: Use OLMCore.gracePips so <= 2 Grace FADING pips show surgical peril parity
        var soulMetaChildren = [
          soulTop,
          core.gracePips(entry.cover, core.MAX_COVER)
        ];
        if (statusBadges.length > 0) {
          soulMetaChildren.push(core.el("div", { class: "olm-vision-soul__top" }, statusBadges));
        }

        var soulCell = core.el("div", { class: "olm-vision-soul" }, [
          core.createPortraitEl(entry.portrait, {
            size: 36,
            className: "olm-dossier-portrait",
            alt: entry.name
          }),
          core.el("div", { class: "olm-vision-soul__meta" }, soulMetaChildren)
        ]);

        // 2. Structured RELICS Icon-Chip Column (Zero ASCII debug strings)
        var relicChips = [
          core.el("span", { class: "olm-vision-sublabel", text: "RELICS" })
        ];
        if (entry.relics.length === 0) {
          relicChips.push(core.el("span", { class: "olm-dossier-empty", text: "NO RELICS" }));
        } else {
          for (var r = 0; r < entry.relics.length; r++) {
            var rItem = entry.relics[r];
            relicChips.push(core.el("span", {
              class: "olm-dossier-chip--relic",
              "data-relic": rItem.relic.id
            }, [
              core.createIconEl(rItem.relic.id, { size: 16 }),
              core.el("span", { class: "olm-dossier-chip__name", text: rItem.relic.name }),
              core.el("span", { class: "olm-dossier-chip__qty", text: "×" + rItem.count })
            ]));
          }
        }
        var relicsCell = core.el("div", {
          class: "olm-vision-relics",
          "data-col": "relics"
        }, relicChips);

        // 3. Structured RITES Icon-Chip Column (Distinct sacred double-bar medallion chips)
        var riteChips = [
          core.el("span", { class: "olm-vision-sublabel", text: "RITES" })
        ];
        if (entry.rites.length === 0) {
          riteChips.push(core.el("span", { class: "olm-dossier-empty", text: "ALL SPENT" }));
        } else {
          for (var sIdx = 0; sIdx < entry.rites.length; sIdx++) {
            var rtItem = entry.rites[sIdx];
            var rtChildren = [
              core.createIconEl(rtItem.rite.id, { size: 16 }),
              core.el("span", { class: "olm-dossier-chip__name", text: rtItem.rite.name })
            ];
            if (rtItem.count > 1) {
              rtChildren.push(core.el("span", { class: "olm-dossier-chip__qty", text: "×" + rtItem.count }));
            }
            riteChips.push(core.el("span", {
              class: "olm-dossier-chip--rite",
              "data-rite": rtItem.rite.id
            }, rtChildren));
          }
        }
        var ritesCell = core.el("div", {
          class: "olm-vision-rites",
          "data-col": "rites"
        }, riteChips);

        listEl.appendChild(core.el("div", {
          class: "olm-vision-row",
          role: "listitem",
          "data-seat": String(entry.id)
        }, [soulCell, relicsCell, ritesCell]));
      }
    }

    container.appendChild(listEl);

    function handleCloseVision() {
      core.dispatchAction(ctx.onAction, "close", "vision", {}, state, ctx.onDispatch);
      if (typeof ctx.onClose === "function") ctx.onClose("user");
    }

    var closeBtn = core.el("button", {
      type: "button",
      class: "olm-btn olm-btn--secondary",
      "data-action": "close",
      text: "✕ CLOSE VISION",
      onClick: handleCloseVision
    });

    return core.createShell({
      id: "vision",
      title: "VISION",
      subtitle: "PRIVATE DOSSIER · EVERY LIVING SOUL'S RELICS & RITES",
      timerText: timer.timerText,
      timerMeta: timer.timerMeta,
      timerUrgent: timer.timerUrgent,
      lethal: false,
      mandatory: false,
      className: "olm-sheet--vision",
      tabRailEl: ctx.tabRailEl || null,
      bodyEl: container,
      footerLeft: "PRIVATE SNAPSHOT · ANONYMOUS · " + entries.length + " SOULS",
      footerRight: [closeBtn],
      onClose: handleCloseVision
    });
  }

  // ---------------------------------------------------------------------------
  // 2. MENU 5B — INQUEST (WARRANT) PRIVATE RELIC-ONLY DOSSIER
  // ---------------------------------------------------------------------------

  function extractInquestContext(core, state) {
    var pick = (state && state.warrant_pick) ||
               (state && state.emptyInquest) ||
               (state && state.inquest) ||
               null;

    var targetId = (pick && pick.target != null) ? pick.target : null;
    if (targetId == null && state && Array.isArray(state.players)) {
      for (var i = 0; i < state.players.length; i++) {
        var p = state.players[i];
        if (p && p.alive && String(p.id) !== String(state.you)) {
          targetId = p.id;
          break;
        }
      }
    }

    var targetPlayer = (targetId != null)
      ? (getPlayerById(state, targetId) || { id: targetId, team: "BLUE", cover: 3, alive: true })
      : { id: 0, team: "BLUE", cover: 3, alive: true };
    var rawHand = (pick && (pick.hand || pick.relics)) ? (pick.hand || pick.relics) : {};

    // STRICT RULE LOCK: Whitelist ONLY canonical 6 Relics; 100% strip Rites/specials!
    var relicEntries = normalizeRelicsOnly(core, rawHand);

    var autoConsumed = Boolean(
      (pick && (pick.autoConsumed || pick.empty)) ||
      relicEntries.length === 0
    );

    return {
      targetId: targetPlayer.id,
      targetName: (pick && pick.targetName) || getPlayerName(state, targetPlayer.id),
      targetTeam: (pick && pick.targetTeam) || targetPlayer.team || "BLUE",
      targetCover: typeof targetPlayer.cover === "number" ? targetPlayer.cover : 3,
      targetPortrait: (pick && pick.targetPortrait != null) ? pick.targetPortrait : getPortraitIdx(state, targetPlayer.id),
      relicEntries: relicEntries,
      autoConsumed: autoConsumed
    };
  }

  function renderInquest(rawState, ctx) {
    var core = requireCore();
    var state = normalizeDossierState(rawState);
    ctx = ctx || {};
    var timer = formatTimer(state);
    var inq = extractInquestContext(core, state);

    var yourHand = (state && state.your_hand) || {};
    var totalHeld = sumHandCounts(yourHand);
    var isStateB = inq.autoConsumed || inq.relicEntries.length === 0;

    var container = core.el("div", {
      class: "olm-inquest",
      "data-dossier": "inquest",
      "data-state": isStateB ? "empty" : "pick"
    });

    // Target Plinth (36x36 untinted JJ99 portrait + name + SAINT/SINNER + Grace + Vault X/8)
    var targetMeta = core.el("div", { class: "olm-vision-soul__meta" }, [
      core.el("div", { class: "olm-vision-soul__top" }, [
        core.el("span", { class: "olm-vision-soul__name", text: inq.targetName }),
        core.allegianceBadge(inq.targetTeam, { mini: true })
      ]),
      core.gracePips(inq.targetCover, core.MAX_COVER)
    ]);

    var targetLeft = core.el("div", { class: "olm-inquest-plinth__target" }, [
      core.createPortraitEl(inq.targetPortrait, {
        size: 36,
        className: "olm-dossier-portrait",
        alt: inq.targetName
      }),
      targetMeta
    ]);

    var vaultRight = core.el("div", { class: "olm-inquest-plinth__vault" }, [
      core.el("div", { text: "YOUR VAULT: " + totalHeld + "/" + core.MAX_TOTAL }),
      core.el("div", { text: isStateB ? "ZERO RELICS FOUND" : "TAP ONE RELIC TO TAKE" })
    ]);

    container.appendChild(core.el("div", { class: "olm-inquest-plinth" }, [targetLeft, vaultRight]));

    var footerLeftText;
    var footerButtons;

    if (isStateB) {
      // -----------------------------------------------------------------------
      // STATE B — 0 RELICS HELD: Carved pure-#666666 monument (0% #FFFFFF px)
      // -----------------------------------------------------------------------
      var sigilCanvas = core.createLockSigilCanvas(2, core.PALETTE.ASH_MID);
      sigilCanvas.classList.add("olm-inquest-empty__sigil");

      var dividerCanvas = core.createObeliskDivider(Math.min(261, computeOrnamentWidth(261)), {
        color: core.PALETTE.ASH_MID,
        ruleColor: core.PALETTE.ASH_MID,
        lethal: false
      });

      var emptyMonument = core.el("div", {
        class: "olm-inquest-empty olm-locked",
        "data-locked": "true",
        "aria-disabled": "true"
      }, [
        sigilCanvas,
        core.el("div", {
          class: "olm-inquest-empty__title",
          text: "NO RELICS HELD — INQUEST CONSUMED"
        }),
        dividerCanvas,
        core.el("p", {
          class: "olm-inquest-empty__copy",
          text: inq.targetName.toUpperCase() + " HOLDS ZERO RELICS. ANY OTHER POWERS REMAIN HIDDEN AND UNSTEALABLE."
        })
      ]);

      container.appendChild(emptyMonument);

      function handleAcknowledgeEmpty() {
        // NEVER emit warrant_take on auto-consumed 0-Relic Inquest
        core.dispatchAction(ctx.onAction, "close", "inquest", { autoConsumed: true }, state, ctx.onDispatch);
        if (typeof ctx.onClose === "function") ctx.onClose("user");
      }

      footerLeftText = "INQUEST SPENT · ANONYMOUS";
      footerButtons = [
        core.el("button", {
          type: "button",
          class: "olm-btn olm-btn--primary",
          "data-action": "acknowledge",
          text: "✓ ACKNOWLEDGE / CLOSE",
          onClick: handleAcknowledgeEmpty
        })
      ];

      return core.createShell({
        id: "inquest",
        title: "INQUEST",
        subtitle: "PRIVATE SEARCH · RELICS ONLY",
        timerText: timer.timerText,
        timerMeta: timer.timerMeta,
        timerUrgent: timer.timerUrgent,
        lethal: false,
        mandatory: false,
        className: "olm-sheet--inquest",
        tabRailEl: ctx.tabRailEl || null,
        bodyEl: container,
        footerLeft: footerLeftText,
        footerRight: footerButtons,
        onClose: handleAcknowledgeEmpty
      });
    }

    // -------------------------------------------------------------------------
    // STATE A — TARGET HOLDS >= 1 RELIC: One-Tap Steal Cards (Relics ONLY)
    // -------------------------------------------------------------------------
    var eligibleCount = 0;
    var cards = [];

    for (var i = 0; i < inq.relicEntries.length; i++) {
      (function (entry) {
        var relic = entry.relic;
        var ownedType = (yourHand[relic.id] | 0);
        var atTotalCap = totalHeld >= core.MAX_TOTAL;
        var atTypeCap = ownedType >= core.MAX_PER_TYPE;
        var blocked = atTotalCap || atTypeCap;

        if (!blocked) eligibleCount++;

        var lockReason = atTotalCap
          ? ("VAULT FULL (" + totalHeld + "/" + core.MAX_TOTAL + ")")
          : ("MAX " + core.MAX_PER_TYPE + " HELD");

        var headChildren = [
          core.createIconEl(relic.id, { size: 32, locked: blocked }),
          core.el("span", { class: "olm-inquest-card__title", text: relic.name })
        ];
        if (blocked) {
          headChildren.push(core.createLockSigilCanvas(1, core.PALETTE.ASH_MID));
        } else {
          headChildren.push(core.el("span", { class: "olm-inquest-card__qty", text: "×" + entry.count }));
        }

        // Strict Rule Lock: NEVER use "SEIZE" in Inquest — use "TAKE <RELIC> ▸"
        var footLeft = core.el("span", {
          style: { display: "inline-flex", alignItems: "center", gap: "6px" }
        }, [
          core.ptsPips(relic.pts, { locked: blocked }),
          core.el("span", { text: relic.pts + " PTS" })
        ]);

        var footRight = core.el("span", {
          text: blocked ? lockReason : ("TAKE " + relic.name + " ▸")
        });

        var cardBtn = core.el("button", {
          type: "button",
          class: "olm-inquest-card" + (blocked ? " olm-locked" : ""),
          disabled: blocked ? true : null,
          "data-locked": blocked ? "true" : null,
          "aria-disabled": blocked ? "true" : null,
          "data-relic": relic.id,
          "data-action": blocked ? null : "inquest_steal",
          onClick: blocked ? null : function () {
            core.dispatchAction(
              ctx.onAction,
              "inquest_steal",
              "inquest",
              { name: relic.id, target: inq.targetId },
              state,
              ctx.onDispatch
            );
          }
        }, [
          core.el("div", { class: "olm-inquest-card__head" }, headChildren),
          core.el("div", { class: "olm-inquest-card__blurb", text: relic.effect }),
          core.el("div", { class: "olm-inquest-card__foot" }, [footLeft, footRight])
        ]);

        cards.push(cardBtn);
      })(inq.relicEntries[i]);
    }

    // All-Cap-Locked Escape Hatch
    if (eligibleCount === 0) {
      container.appendChild(core.el("div", {
        class: "olm-inquest-notice",
        text: "YOUR VAULT IS FULL — WALK AWAY TO COMPLETE INQUEST"
      }));
    }

    container.appendChild(core.el("div", {
      class: "olm-inquest-grid",
      role: "group",
      "aria-label": "Target Relics"
    }, cards));

    var walkAwayBtn = core.el("button", {
      type: "button",
      class: "olm-btn " + (eligibleCount === 0 ? "olm-btn--primary" : "olm-btn--secondary"),
      "data-action": "inquest_walk_away",
      text: "TAKE NOTHING · WALK AWAY",
      onClick: function () {
        core.dispatchAction(
          ctx.onAction,
          "inquest_steal",
          "inquest",
          { name: "", target: inq.targetId },
          state,
          ctx.onDispatch
        );
      }
    });

    footerLeftText = "ANONYMOUS SEARCH · RELICS ONLY";
    footerButtons = [walkAwayBtn];

    return core.createShell({
      id: "inquest",
      title: "INQUEST",
      subtitle: "PRIVATE SEARCH · RELICS ONLY",
      timerText: timer.timerText,
      timerMeta: timer.timerMeta,
      timerUrgent: timer.timerUrgent,
      lethal: false,
      mandatory: true, // Non-empty Inquest requires pick or walk-away
      className: "olm-sheet--inquest",
      tabRailEl: ctx.tabRailEl || null,
      bodyEl: container,
      footerLeft: footerLeftText,
      footerRight: footerButtons
    });
  }

  // Attach cleanly to both in-scope and global OLMMenus namespace
  var menus = (typeof OLMMenus !== "undefined" && OLMMenus)
    ? OLMMenus
    : (global.OLMMenus = global.OLMMenus || {});
  menus.vision = renderVision;
  menus.inquest = renderInquest;
  menus.renderVision = renderVision;
  menus.renderInquest = renderInquest;
})(typeof window !== "undefined" ? window : globalThis);


  /* ==================== 8. sheets_toll_omen.js ==================== */

/**
 * sheets_toll_omen.js — Menu 6: TOLL Payment & OMEN Carved Plaque
 * One Last Mercy Phase 2B (meridian-782f2dc67d)
 *
 * Zero-dependency UMD/IIFE + CommonJS module attaching `renderToll` to `OLMMenus.toll`
 * and `renderOmen` to `OLMMenus.omen`.
 *
 * Enforces:
 *  - Menu 6A (TOLL):
 *    * Tier selector (PAY 6 FULL TURN vs PAY 4 SHOOT ONLY), unaffordable tiers locked dotted #666666.
 *    * Explicit skip-only guard (activeTier === 0 NEVER unlocks PAY TOLL; promotes SKIP TURN).
 *    * Interactive 6-Relic selector grid: owned Relics toggle/increment toward required PTS;
 *      unowned (x0) Relics sit in .olm-locked + data-locked="true" (1px dotted #666666,
 *      locked icon, #666666 ink, 0% #FFFFFF px).
 *    * Live progress rail: SELECTED X / Y PTS with discrete 1-bit diamond blocks + overpay notice.
 *    * PAY TOLL CTA: strictly .olm-locked + data-locked="true" while selectedPts < requiredPts;
 *      switches to solid #FFFFFF stark plate when selectedPts >= requiredPts and dispatches
 *      exact `pay_toll` -> `{ type: "tax", tier: 6|4, items: [...] }`.
 *    * SKIP TURN button dispatches exact `skip_turn` -> `{ type: "tax", tier: 0, items: [] }`.
 *  - Menu 6B (OMEN):
 *    * Carved Parisian ecclesiastical decree plaque with DecoArt Ziggurat Pediment + Obelisk Divider.
 *    * Certain-Live crimson quarantine (#C8102E with { lethal: true } ONLY when live >= of > 0).
 *    * Strictly 0% crimson when uncertain/clear; ZERO weapon-drum / ammo-count leaks.
 */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  root.OLMMenus = root.OLMMenus || {};
  root.OLMMenus.toll = api.renderToll;
  root.OLMMenus.omen = api.renderOmen;
  root.OLMTollOmen = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  function resolveCore(ctx) {
    if (ctx && ctx.core) return ctx.core;
    if (typeof OLMCore !== "undefined" && OLMCore) return OLMCore;
    if (root && root.OLMCore) return root.OLMCore;
    throw new Error("[OLMTollOmen] OLMCore is required before rendering Menu 6.");
  }

  function resolveDecoArt() {
    var da = (typeof window !== "undefined" && window.DecoArt) ||
             (typeof globalThis !== "undefined" && globalThis.DecoArt) ||
             (root && root.DecoArt) ||
             null;
    if (!da) {
      throw new Error("[OLMTollOmen] window.DecoArt is required before rendering Menu 6.");
    }
    return da;
  }

  function unwrapView(state) {
    if (!state || typeof state !== "object") return {};
    return state.view && typeof state.view === "object" ? state.view : state;
  }

  function computeRemainingSecs(view, ctx) {
    if (ctx && typeof ctx.timerSecs === "number") return Math.max(0, ctx.timerSecs);
    if (view && typeof view.phase_ends_at === "number" && typeof view.server_now === "number") {
      return Math.max(0, view.phase_ends_at - view.server_now);
    }
    return null;
  }

  function formatClock(secs) {
    if (secs == null || !isFinite(secs)) return "--:--";
    var s = Math.max(0, Math.floor(secs));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ":" + (r < 10 ? "0" + r : String(r));
  }

  function normalizeHand(core, rawHand) {
    var out = {};
    var i, key, meta, cnt;
    for (i = 0; i < core.RELIC_ORDER.length; i++) {
      out[core.RELIC_ORDER[i]] = 0;
    }
    if (!rawHand || typeof rawHand !== "object") return out;
    for (key in rawHand) {
      if (!Object.prototype.hasOwnProperty.call(rawHand, key)) continue;
      meta = core.getRelic(key);
      if (!meta) continue;
      cnt = Math.max(0, rawHand[key] | 0);
      out[meta.id] = (out[meta.id] || 0) + cnt;
    }
    return out;
  }

  function computeTotalHandPts(core, hand) {
    var total = 0;
    for (var i = 0; i < core.RELIC_ORDER.length; i++) {
      var id = core.RELIC_ORDER[i];
      total += (hand[id] || 0) * core.RELICS[id].pts;
    }
    return total;
  }

  function resolveAffordableTiers(view, totalHandPts) {
    var has6 = false;
    var has4 = false;
    var foundTaxInLegal = false;
    if (view && Array.isArray(view.legal)) {
      for (var i = 0; i < view.legal.length; i++) {
        var a = view.legal[i];
        if (a && a.kind === "tax") {
          foundTaxInLegal = true;
          if (a.tier === 6) has6 = true;
          if (a.tier === 4) has4 = true;
        }
      }
    }
    if (!foundTaxInLegal) {
      has6 = totalHandPts >= 6;
      has4 = totalHandPts >= 4;
    }
    return { has6: has6, has4: has4 };
  }

  function expandSelection(core, chosen) {
    var items = [];
    for (var i = 0; i < core.RELIC_ORDER.length; i++) {
      var id = core.RELIC_ORDER[i];
      var count = chosen[id] || 0;
      for (var j = 0; j < count; j++) {
        items.push(id);
      }
    }
    return items;
  }

  function sumSelectionPts(core, chosen) {
    var sum = 0;
    for (var i = 0; i < core.RELIC_ORDER.length; i++) {
      var id = core.RELIC_ORDER[i];
      sum += (chosen[id] || 0) * core.RELICS[id].pts;
    }
    return sum;
  }

  function measureSafeOrnamentWidth(ctx, cap) {
    var maxW = cap || 301;
    if (ctx && typeof ctx.width === "number" && ctx.width > 0) {
      return Math.min(maxW, Math.max(91, Math.floor(ctx.width) - 64));
    }
    if (typeof window !== "undefined" && window.innerWidth) {
      var vw = window.innerWidth;
      var inner = vw < 900 ? Math.max(91, vw - 76) : Math.min(maxW, vw - 160);
      return Math.min(maxW, inner);
    }
    return maxW;
  }

  /* ==========================================================================
   * MENU 6A — TOLL PAYMENT (`OLMMenus.toll` / `renderToll`)
   * ========================================================================== */
  function renderToll(state, ctx) {
    ctx = ctx || {};
    var core = resolveCore(ctx);
    var view = unwrapView(state);
    var el = core.el;

    var hand = normalizeHand(core, view.your_hand || (state && state.hand) || {});
    var totalHandPts = computeTotalHandPts(core, hand);
    var tiers = resolveAffordableTiers(view, totalHandPts);
    var flipbackDiscount = Boolean(view.flipback_discount);

    // Determine initial active tier (explicit fixture hint if affordable, else 6 -> 4 -> 0)
    var requestedTier = (state && (state.tollTier || state.requiredPts)) || (ctx && ctx.tier) || null;
    var activeTier = 0;
    if (requestedTier === 6 && tiers.has6) {
      activeTier = 6;
    } else if (requestedTier === 4 && tiers.has4) {
      activeTier = 4;
    } else if (tiers.has6) {
      activeTier = 6;
    } else if (tiers.has4) {
      activeTier = 4;
    } else {
      activeTier = 0;
    }

    var chosen = {};
    for (var initIdx = 0; initIdx < core.RELIC_ORDER.length; initIdx++) {
      chosen[core.RELIC_ORDER[initIdx]] = 0;
    }

    var secs = computeRemainingSecs(view, ctx);
    var phase = String(view.phase || "tax").toLowerCase();
    // Finding C2: Timer ignites crimson strictly on < 10s or aiming
    var timerUrgent = ctx.timerUrgent != null
      ? Boolean(ctx.timerUrgent)
      : (phase === "tax" || phase === "decision" || phase === "aiming" || (secs != null && secs < 10));
    var timerText = ctx.timerText != null ? String(ctx.timerText) : formatClock(secs);
    var timerMeta = ctx.timerMeta != null ? String(ctx.timerMeta) : "TAX";

    var container = el("div", { class: "olm-toll", "data-toll-root": "true" });

    // 1. Tier Selector Plaques (PAY 6 FULL TURN vs PAY 4 SHOOT ONLY)
    var tiersWrap = el("div", { class: "olm-toll-tiers", role: "radiogroup", "aria-label": "Toll Payment Tier" });
    var tierButtons = {};

    function makeTierButton(tierVal, title, sub, affordable) {
      var cls = ["olm-toll-tier"];
      if (!affordable) cls.push("olm-locked");
      if (affordable && activeTier === tierVal) cls.push("is-active");

      var btn = el("button", {
        type: "button",
        class: cls.join(" "),
        role: "radio",
        "aria-checked": (affordable && activeTier === tierVal) ? "true" : "false",
        "data-toll-tier": String(tierVal),
        "data-locked": affordable ? null : "true",
        "aria-disabled": affordable ? null : "true",
        disabled: affordable ? null : true,
        onClick: function () {
          if (!affordable) return;
          activeTier = tierVal;
          syncUI();
        }
      }, [
        el("span", { class: "olm-toll-tier__title", text: title }),
        el("span", {
          class: "olm-toll-tier__sub",
          text: affordable ? sub : ("NEED " + tierVal + " PTS · UNAFFORDABLE")
        })
      ]);
      tierButtons[tierVal] = btn;
      return btn;
    }

    tiersWrap.appendChild(makeTierButton(6, "PAY 6 · FULL TURN", "TALK · TRADE · RELICS · CONVERT · SHOOT", tiers.has6));
    tiersWrap.appendChild(makeTierButton(4, "PAY 4 · SHOOT ONLY", "SHOOT ONLY · NO TALK, TRADES, RELICS OR CONVERT", tiers.has4));
    container.appendChild(tiersWrap);

    // 2. Live Progress Rail (SELECTED X / Y PTS + discrete 1-bit diamond blocks)
    var railTotalEl = el("span", { class: "olm-toll-rail__total", "data-toll-selected": "true" });
    var railPipsEl = el("span", { class: "olm-toll-rail__pips", "aria-hidden": "true" });
    var railStatusEl = el("span", { class: "olm-toll-rail__status", "data-toll-status": "true" });
    var railEl = el("div", { class: "olm-toll-rail", "aria-live": "polite" }, [
      el("div", { class: "olm-toll-rail__top" }, [railTotalEl, railPipsEl, railStatusEl]),
      el("div", { class: "olm-toll-rail__epigraph", text: "OVERPAY IS BURNED — NO CHANGE · RELICS ONLY (RITES 0 PTS)" })
    ]);
    container.appendChild(railEl);

    // 3. Interactive 6-Relic Selector Grid (2x3 < 600px, 3x2 >= 600px)
    var gridEl = el("div", { class: "olm-toll-grid", "data-toll-grid": "true" });
    var cardRefs = {};

    for (var i = 0; i < core.RELIC_ORDER.length; i++) {
      (function (id) {
        var meta = core.RELICS[id];
        var avail = hand[id] || 0;
        var owned = avail > 0 && activeTier > 0;
        var isUnowned = avail === 0;
        var isLocked = isUnowned || activeTier === 0;

        var cardClasses = ["olm-toll-card"];
        if (isLocked) cardClasses.push("olm-locked");

        var iconEl = core.createIconEl(id, { size: 24, locked: isLocked });
        var headEl = el("div", { class: "olm-toll-card__head" }, [
          iconEl,
          el("div", { class: "olm-toll-card__info" }, [
            el("span", { class: "olm-toll-card__name", text: meta.name }),
            el("span", {
              class: "olm-toll-card__meta",
              text: meta.pts + " PTS · HELD ×" + avail
            })
          ])
        ]);

        var cardChildren = [headEl];
        var valEl = null;
        var decBtn = null;
        var incBtn = null;

        if (isLocked) {
          cardChildren.push(el("div", {
            class: "olm-toll-card__locktag",
            text: isUnowned ? "NONE HELD" : "NEED 4 PTS"
          }));
        } else {
          valEl = el("span", { class: "olm-toll-stepper__val", "data-toll-qty": id, text: "0" });
          decBtn = el("button", {
            type: "button",
            class: "olm-toll-stepper__btn",
            "aria-label": "Remove one " + meta.name,
            text: "−",
            onClick: function (ev) {
              ev.stopPropagation();
              if (chosen[id] > 0) {
                chosen[id] -= 1;
                syncUI();
              }
            }
          });
          incBtn = el("button", {
            type: "button",
            class: "olm-toll-stepper__btn",
            "aria-label": "Add one " + meta.name,
            text: "+",
            onClick: function (ev) {
              ev.stopPropagation();
              if (chosen[id] < avail) {
                chosen[id] += 1;
                syncUI();
              }
            }
          });
          cardChildren.push(el("div", { class: "olm-toll-stepper" }, [decBtn, valEl, incBtn]));
        }

        var cardEl = el("div", {
          class: cardClasses.join(" "),
          "data-relic": id,
          "data-locked": isLocked ? "true" : null,
          "aria-disabled": isLocked ? "true" : null,
          onClick: function () {
            if (isLocked) return;
            // Quick toggle/increment on card body tap
            chosen[id] = chosen[id] < avail ? chosen[id] + 1 : 0;
            syncUI();
          }
        }, cardChildren);

        cardRefs[id] = { card: cardEl, val: valEl, dec: decBtn, inc: incBtn, avail: avail, owned: owned };
        gridEl.appendChild(cardEl);
      })(core.RELIC_ORDER[i]);
    }
    container.appendChild(gridEl);

    // 4. Footer CTAs: SKIP TURN (secondary, or primary in skip-only) & PAY TOLL (locked until selectedPts >= activeTier)
    var skipLabel = "SKIP TURN";
    var skipBtn = el("button", {
      type: "button",
      class: (activeTier === 0 ? "olm-btn olm-btn--primary" : "olm-btn olm-btn--secondary") + " olm-toll-btn",
      title: flipbackDiscount ? "SKIP TURN · KEEPS 4P CONVERT" : null,
      "data-action": "skip_turn",
      text: skipLabel,
      onClick: function () {
        core.dispatchAction(ctx.onAction, "skip_turn", "toll", { tier: 0, items: [] }, view, ctx.onDispatch);
      }
    });

    var payBtn = el("button", {
      type: "button",
      class: "olm-btn olm-locked",
      "data-action": "pay_toll",
      "data-locked": "true",
      "aria-disabled": "true",
      disabled: true,
      text: "PAY TOLL",
      onClick: function () {
        var selectedPts = sumSelectionPts(core, chosen);
        var canPayNow = (activeTier === 4 || activeTier === 6) && selectedPts >= activeTier;
        if (!canPayNow) return;
        var items = expandSelection(core, chosen);
        core.dispatchAction(
          ctx.onAction,
          "pay_toll",
          "toll",
          {
            tier: activeTier,
            items: items,
            points: selectedPts,
            overpay: Math.max(0, selectedPts - activeTier)
          },
          view,
          ctx.onDispatch
        );
      }
    });

    function syncUI() {
      var selectedPts = sumSelectionPts(core, chosen);
      // Explicit skip-only guard (Binding Fix 4): activeTier === 0 NEVER unlocks PAY TOLL
      var canPay = (activeTier === 4 || activeTier === 6) && selectedPts >= activeTier;

      // Update tier radio buttons
      [6, 4].forEach(function (t) {
        var btn = tierButtons[t];
        if (!btn) return;
        var isAff = t === 6 ? tiers.has6 : tiers.has4;
        var isAct = isAff && activeTier === t;
        btn.classList.toggle("is-active", isAct);
        btn.setAttribute("aria-checked", isAct ? "true" : "false");
      });

      // Update progress rail text & discrete 1-bit diamond blocks
      var targetPts = activeTier > 0 ? activeTier : 4;
      if (activeTier === 0) {
        railTotalEl.textContent = "SELECTED 0 / 4 PTS";
        railTotalEl.classList.remove("is-ready");
        railStatusEl.textContent = "INSUFFICIENT RELICS · SKIP TURN";
        railStatusEl.classList.remove("is-exact");
      } else {
        railTotalEl.textContent = "SELECTED " + selectedPts + " / " + activeTier + " PTS";
        railTotalEl.classList.toggle("is-ready", canPay);
        if (selectedPts < activeTier) {
          railStatusEl.textContent = "NEED " + (activeTier - selectedPts) + " MORE PTS";
          railStatusEl.classList.remove("is-exact");
        } else if (selectedPts === activeTier) {
          railStatusEl.textContent = "EXACT PAYMENT";
          railStatusEl.classList.add("is-exact");
        } else {
          railStatusEl.textContent = "OVERPAY +" + (selectedPts - activeTier) + " PTS BURNED";
          railStatusEl.classList.remove("is-exact");
        }
      }

      // Rebuild discrete 1-bit blocks (4 or 6 sculpted diamonds)
      while (railPipsEl.firstChild) railPipsEl.removeChild(railPipsEl.firstChild);
      var filledCount = activeTier === 0 ? 0 : Math.min(targetPts, selectedPts);
      for (var p = 0; p < targetPts; p++) {
        railPipsEl.appendChild(el("span", {
          class: p < filledCount ? "olm-toll-pip olm-toll-pip--filled" : "olm-toll-pip"
        }));
      }

      // Update Relic card selections & stepper states
      for (var k = 0; k < core.RELIC_ORDER.length; k++) {
        var rid = core.RELIC_ORDER[k];
        var ref = cardRefs[rid];
        if (!ref || !ref.owned) continue;
        var q = chosen[rid] || 0;
        ref.card.classList.toggle("is-selected", q > 0);
        if (ref.val) ref.val.textContent = String(q);
        if (ref.dec) {
          ref.dec.disabled = q <= 0;
          ref.dec.setAttribute("aria-disabled", q <= 0 ? "true" : "false");
        }
        if (ref.inc) {
          ref.inc.disabled = q >= ref.avail;
          ref.inc.setAttribute("aria-disabled", q >= ref.avail ? "true" : "false");
        }
      }

      // Update PAY TOLL CTA (strict .olm-locked + data-locked="true" when !canPay; solid #FFFFFF when ready)
      if (canPay) {
        payBtn.className = "olm-btn olm-btn--primary olm-toll-btn";
        payBtn.removeAttribute("data-locked");
        payBtn.removeAttribute("aria-disabled");
        payBtn.disabled = false;
        payBtn.textContent = "✓ PAY TOLL (" + selectedPts + "/" + activeTier + ")";
      } else {
        payBtn.className = "olm-btn olm-locked olm-toll-btn";
        payBtn.setAttribute("data-locked", "true");
        payBtn.setAttribute("aria-disabled", "true");
        payBtn.disabled = true;
        payBtn.textContent = activeTier === 0
          ? "PAY TOLL"
          : ("PAY TOLL (" + selectedPts + "/" + activeTier + ")");
      }
    }

    syncUI();

    return core.createShell({
      id: "toll",
      className: "olm-sheet--toll",
      title: "TOLL · YOU ARE TAXED",
      subtitle: "SACRIFICE RELICS TO BUY YOUR TURN, OR SKIP",
      lethal: false,
      mandatory: true,
      timerText: timerText,
      timerMeta: timerMeta,
      timerUrgent: timerUrgent,
      tabRailEl: ctx.tabRailEl || null,
      bodyEl: container,
      footerLeft: skipBtn,
      footerRight: payBtn,
      onClose: ctx.onClose
    });
  }

  /* ==========================================================================
   * MENU 6B — OMEN CARVED PLAQUE (`OLMMenus.omen` / `renderOmen`)
   * ========================================================================== */
  function normalizeOmenData(state, view) {
    var raw = (view && view.scan) || (state && state.omen) || (state && state.scan) || null;
    if (typeof raw === "string") {
      var up = raw.trim().toUpperCase();
      var isLiveStr = up.indexOf("LIVE") !== -1 && up.indexOf("0 LIVE") === -1 && up.indexOf("BLANK") === -1;
      return {
        live: isLiveStr ? 1 : 0,
        of: 1,
        certainLive: isLiveStr,
        headline: up,
        decree: isLiveStr ? "CERTAIN LIVE — NEXT ROUND IS LIVE" : "NEXT ROUND CLEAR — BLANK"
      };
    }
    if (raw && typeof raw === "object") {
      var ofVal = typeof raw.of === "number" ? Math.max(1, Math.min(2, raw.of | 0)) : 2;
      var liveVal = typeof raw.live === "number" ? Math.max(0, Math.min(ofVal, raw.live | 0)) : 0;
      var certain = Boolean(raw.certainLive != null ? raw.certainLive : (ofVal > 0 && liveVal >= ofVal));
      var headline = raw.headline || raw.verdict || (liveVal + " LIVE OF NEXT " + ofVal);
      var decree = raw.decree || raw.detail || null;
      if (!decree) {
        if (ofVal === 2) {
          if (liveVal === 0) decree = "NEXT 2 CLEAR — ALL BLANK";
          else if (liveVal === 1) decree = "MIXED WINDOW — ORDER HIDDEN";
          else decree = "CERTAIN LIVE — NEXT 2 ARE LIVE";
        } else {
          decree = liveVal >= 1 ? "CERTAIN LIVE — NEXT ROUND IS LIVE" : "NEXT ROUND CLEAR — BLANK";
        }
      }
      return {
        live: liveVal,
        of: ofVal,
        certainLive: certain,
        headline: String(headline).toUpperCase(),
        decree: String(decree).toUpperCase()
      };
    }
    // Safe fallback if opened without scan object
    return {
      live: 0,
      of: 2,
      certainLive: false,
      headline: "0 LIVE OF NEXT 2",
      decree: "NEXT 2 CLEAR — ALL BLANK"
    };
  }

  function createOmenPedimentCanvas(da, width, lethal) {
    var w = da.snapOdd(Math.max(121, Math.min(321, Math.floor(width || 241))));
    var h = 24;
    var canvas = document.createElement("canvas");
    canvas.className = "olm-pixel ol-pixel";
    canvas.setAttribute("aria-hidden", "true");
    var mounted = da.mountPixelCanvas(canvas, w, h, 1);
    var ctx2d = mounted.ctx;
    ctx2d.fillStyle = "#000000";
    ctx2d.fillRect(0, 0, w, h);
    if (da.Primitives && typeof da.Primitives.drawZigguratPediment === "function") {
      da.Primitives.drawZigguratPediment(ctx2d, Math.floor(w / 2), 2, w - 16, {
        tiers: 2,
        apex: "diamond",
        bayerRelief: false,
        color: lethal ? "#C8102E" : "#FFFFFF",
        lethal: lethal,
        danger: lethal
      });
    }
    return canvas;
  }

  function createOmenMedallionIcon(core, da, lethal) {
    if (!lethal) {
      return core.createIconEl("GEIGER", { size: 32, locked: false });
    }
    // Certain-Live crimson OMEN icon (#30) via DecoArt.drawMysteryIcon({ variant: "crimson", lethal: true })
    var canvas = document.createElement("canvas");
    canvas.className = "olm-pixel ol-pixel";
    canvas.setAttribute("aria-hidden", "true");
    canvas.setAttribute("data-icon-key", "OMEN");
    canvas.setAttribute("data-icon-variant", "crimson");
    da.drawMysteryIcon(canvas, 30, {
      scale: 2,
      variant: "crimson",
      lethal: true,
      stripBezel: true
    });
    canvas.style.width = "32px";
    canvas.style.height = "32px";
    canvas.style.display = "block";
    return canvas;
  }

  function renderOmen(state, ctx) {
    ctx = ctx || {};
    var core = resolveCore(ctx);
    var da = resolveDecoArt();
    var view = unwrapView(state);
    var el = core.el;

    var omen = normalizeOmenData(state, view);
    var lethal = Boolean(omen.certainLive);

    var secs = computeRemainingSecs(view, ctx);
    var phase = String(view.phase || "").toLowerCase();
    var timerUrgent = ctx.timerUrgent != null
      ? Boolean(ctx.timerUrgent)
      : (lethal || phase === "tax" || phase === "decision" || phase === "aiming" || (secs != null && secs < 10));
    var timerText = ctx.timerText != null ? String(ctx.timerText) : (secs != null ? formatClock(secs) : "PRIVATE");
    var timerMeta = ctx.timerMeta != null ? String(ctx.timerMeta) : (phase ? phase.toUpperCase() : "OMEN");

    var ornamentW = measureSafeOrnamentWidth(ctx, 281);

    // 1. Ziggurat Pediment Crown
    var pedimentCanvas = createOmenPedimentCanvas(da, ornamentW, lethal);

    // 2. Stepped OMEN Icon Medallion (#30 — NEVER revolver #0)
    var medallionEl = el("div", { class: "olm-omen__medallion" }, [
      createOmenMedallionIcon(core, da, lethal)
    ]);

    // 3. Headline (T1 Sanctum)
    var headlineEl = el("div", {
      class: "olm-omen__headline",
      "data-omen-headline": "true",
      text: omen.headline
    });

    // 4. Exactly scan.of (1 or 2) census diamonds — ZERO total remaining shells
    var diamondsWrap = el("div", {
      class: "olm-omen__diamonds",
      "aria-label": omen.live + " live of next " + omen.of
    });
    for (var d = 0; d < omen.of; d++) {
      diamondsWrap.appendChild(el("span", {
        class: d < omen.live ? "olm-omen-diamond olm-omen-diamond--live" : "olm-omen-diamond",
        "aria-hidden": "true"
      }));
    }

    // 5. Decree Line + Obelisk Divider + Private Hygiene Notice (ZERO "CHAMBER" copy)
    var decreeEl = el("div", {
      class: "olm-omen__decree",
      "data-omen-decree": "true",
      text: omen.decree
    });

    var dividerCanvas = core.createObeliskDivider(ornamentW, {
      height: 13,
      weight: "standard",
      color: lethal ? core.PALETTE.ARTERIAL : core.PALETTE.STARK,
      ruleColor: lethal ? core.PALETTE.ARTERIAL : core.PALETTE.ASH_DARK,
      lethal: lethal
    });

    var noteEl = el("p", {
      class: "olm-omen__note",
      text: "ONLY YOU SEE THIS OMEN. CLEARS ON NEXT SHOT OR PURGE. ROUND ORDER IS NEVER REVEALED."
    });

    var plaqueEl = el("article", {
      class: lethal ? "olm-omen olm-omen--lethal" : "olm-omen",
      "data-omen-plaque": "true",
      "data-lethal": lethal ? "true" : "false"
    }, [
      pedimentCanvas,
      medallionEl,
      headlineEl,
      diamondsWrap,
      decreeEl,
      dividerCanvas,
      noteEl
    ]);

    var closeBtn = el("button", {
      type: "button",
      class: "olm-btn olm-btn--primary",
      "data-action": "close",
      text: "✕ CLOSE OMEN",
      onClick: function () {
        core.dispatchAction(ctx.onAction, "close", "omen", {}, view, ctx.onDispatch);
        if (typeof ctx.onClose === "function") ctx.onClose("user");
      }
    });

    return core.createShell({
      id: "omen",
      className: "olm-sheet--omen",
      title: "OMEN",
      subtitle: "NEXT-WINDOW CENSUS · ORDER REMAINS HIDDEN",
      lethal: lethal,
      mandatory: false,
      timerText: timerText,
      timerMeta: timerMeta,
      timerUrgent: timerUrgent,
      tabRailEl: ctx.tabRailEl || null,
      bodyEl: plaqueEl,
      footerLeft: "PRIVATE CENSUS · ANONYMOUS",
      footerRight: closeBtn,
      onClose: ctx.onClose
    });
  }

  return {
    renderToll: renderToll,
    renderOmen: renderOmen,
    normalizeOmenData: normalizeOmenData
  };
});


  /* ==================== 9. sheets_codex.js ==================== */

/* ============================================================================
 * One Last Mercy — Phase 2B Menu 7: CODEX Tabbed Compendium (`sheets_codex.js`)
 * Concatenated into UMD `sheets_v2.js` (attaches `renderCodex` to `OLMMenus.codex`).
 *
 * 5 Interactive Tabs: OVERVIEW, RELICS, RITES, PHASES, ALLEGIANCE
 * Strict Visual & Rules Contract:
 *  - Prose strictly in `--ol-font-prose` (13px / 1.55, max-width 38ch, sentence case).
 *  - Sanitized `DecoArt.Assets` icons via `OLMCore.createIconEl` in RELICS & RITES tabs.
 *  - 0% Arterial Crimson, 0 dotted-only borders, 0 chamber-counter hints, 0 audio references.
 *  - Exact rules verified against `wave_artifacts/w1_rules_audit.md`.
 * ============================================================================ */

var OLMMenus = (typeof OLMMenus !== "undefined" && OLMMenus) ? OLMMenus : {};

(function () {
  "use strict";

  var CODEX_TABS = Object.freeze([
    { id: "OVERVIEW",   label: "OVERVIEW" },
    { id: "RELICS",     label: "RELICS" },
    { id: "RITES",      label: "RITES" },
    { id: "PHASES",     label: "PHASES" },
    { id: "ALLEGIANCE", label: "ALLEGIANCE" }
  ]);

  var RELIC_CODEX = Object.freeze([
    {
      id: "MAGNET",
      name: "PURGE",
      meta: "4 PTS · SELF",
      desc: "Ejects the current round permanently and privately reveals whether it was live or blank. If it empties the magazine, a fresh reload resolves and you still take your shot."
    },
    {
      id: "SHAKEDOWN",
      name: "TOLL",
      meta: "6 PTS · ENEMY ONLY · NO STACK",
      desc: "Marks a living enemy TAXED (never a teammate while sides are active). Their next turn starts in TAX: pay 6 PTS for a full turn, 4 PTS for shoot-only, or 0 PTS to skip. Persists if you are claimed."
    },
    {
      id: "GEIGER",
      name: "OMEN",
      meta: "5 PTS · PRIVATE",
      desc: "Privately counts how many of the next 2 rounds (or 1 if one remains) are live without revealing their order. Re-scanning an unchanged window repeats the same count."
    },
    {
      id: "POISON",
      name: "VENOM",
      meta: "5 PTS · MAX 1/TURN",
      desc: "Arms your next shot. A live hit deals 1 Grace immediately plus 1 bleeding Grace when your next turn starts (or immediately if you are claimed). No cure; a blank wastes it; poison kills grant no extra turn."
    },
    {
      id: "PASSPORT",
      name: "CHALICE",
      meta: "6 PTS · MAX 5 GRACE",
      desc: "Restores +1 Grace up to the cap of 5. Locked as FULL GRACE at 5, though you may still sacrifice it for 6 PTS or offer it at the Exchange Desk."
    },
    {
      id: "TERMS",
      name: "OATH",
      meta: "4 PTS · 1 SHOT",
      desc: "Marks another living soul SWORN (no duplicate from the same caster). They cannot shoot you with their next shot. Expires the moment they fire at anyone, including a self-blank, or if you are claimed."
    }
  ]);

  var RITE_CODEX = Object.freeze([
    {
      id: "WARRANT",
      name: "INQUEST",
      meta: "0 PTS · OWN TURN · TALK / DECIDE",
      desc: "Inspects one living soul's Relics ONLY — their Rites stay 100% hidden and are never stealable. Take one Relic (respecting your 3/type and 8 total caps) or walk away. If they hold 0 Relics, Inquest is consumed cleanly and reports No Relics held."
    },
    {
      id: "DRAGNET",
      name: "VISION",
      meta: "0 PTS · OWN TURN · TALK / DECIDE",
      desc: "Privately reveals every other living soul's full inventory — both Relics and Rites — in a single anonymous dossier snapshot."
    },
    {
      id: "HANDLER",
      name: "SEIZE",
      meta: "0 PTS · REACTIVE · DECIDE / AIMING",
      desc: "Cast during another living soul's DECIDE or AIMING window (Shade turns open a 5-second AIMING pause) to silently redirect their coming shot to any target they can legally shoot. In 1v1 with 2 living souls, self-redirect is blocked. If an intervening Convert or Oath invalidates the target, Seize is refunded."
    }
  ]);

  var PHASE_CODEX = Object.freeze([
    {
      name: "TAX",
      meta: "30S · WHEN TAXED",
      desc: "Triggered at turn start by a Toll. Pay 6 PTS for a full turn, pay 4 PTS for a silent shoot-only turn (no talk, trades, Relics, Rites, or Convert), or pay 0 PTS to skip while preserving a 4-pt self-Convert discount. Timeout skips."
    },
    {
      name: "TALK",
      meta: "60S · OPEN",
      desc: "Speak openly, use Relics, cast Inquest or Vision, and send Exchange Desk offers to living teammates (offers may bluff; the Angel verifies on acceptance). Press PASS to enter Decide early."
    },
    {
      name: "DECIDE",
      meta: "30S · SILENT",
      desc: "Choose your shot target (self or legal enemy), use Relics, cast Inquest or Vision, or Convert allegiances. Other living souls may cast Seize. Passing is never allowed — if no legal enemy exists and you cannot Convert, you must shoot yourself."
    },
    {
      name: "BONUS TURN",
      meta: "30S · SILENT · CHAINS",
      desc: "Earned by shooting yourself with a blank — also privately draws 1 random Relic if your inventory has room (respecting 3/type and 8 total caps). Same rights as Decide (Relics, Rites, Convert, Shoot) with no chat or trades. Chains indefinitely on consecutive self-blanks."
    },
    {
      name: "AIMING & TIMEOUT",
      meta: "5S WINDOW · FINE PENALTY",
      desc: "Shade turns pause 5 seconds in AIMING so living souls can cast Seize. Timing out in Decide or Bonus fines your cheapest Relic (random tiebreak, cap-free) and grants 30 more seconds; with 0 Relics left, the gun auto self-shoots."
    }
  ]);

  function resolveCore(ctx) {
    if (ctx && ctx.core) return ctx.core;
    if (typeof OLMCore !== "undefined" && OLMCore) return OLMCore;
    if (typeof window !== "undefined" && window.OLMCore) return window.OLMCore;
    if (typeof globalThis !== "undefined" && globalThis.OLMCore) return globalThis.OLMCore;
    throw new Error("[OLMMenus.codex] OLMCore is required before rendering Codex.");
  }

  function buildProse(core, text) {
    return core.el("p", { class: "olm-codex-prose", text: text });
  }

  function buildHeading(core, text) {
    return core.el("h2", { class: "olm-codex-heading", text: text });
  }

  function buildOverviewTab(core) {
    return core.el("div", { class: "olm-codex-panel", role: "tabpanel", "data-codex-panel": "OVERVIEW" }, [
      buildHeading(core, "THE WAGER"),
      buildProse(
        core,
        "One Last Mercy is a solo-victory game of deception, shifting allegiances, and calculated risk for 5 to 12 souls. Last soul standing wins. If a Venom cascade claims all remaining souls at once, the soul who triggered the final lethal action wins."
      ),
      buildHeading(core, "GRACE & OPENING BALANCE"),
      buildProse(
        core,
        "Every soul begins with 3 Grace (capped at 5) and 3 starting Relics. Strictly in 5-player matches (3v2 split), the 2 minority-faction souls start with 4 Grace and 4 Relics. Souls seated in the back half of the initial turn order also receive +1 starting Relic, respecting inventory caps. A live round costs 1 Grace; reaching 0 Grace marks you CLAIMED."
      ),
      buildHeading(core, "RELOAD = REDRAW & EXTRA TURNS"),
      buildProse(
        core,
        "Each load uses symmetric 2d6 rolls (30%–70% live, shuffled into a hidden order) announced once at load and never updated afterward. Whenever it empties or a soul is claimed, a fresh load is dealt and every living soul draws 2 Relics (under 8 living) or 1 Relic (8 or more living). Shooting yourself with a blank earns a 30-second silent Bonus Turn and privately draws 1 random Relic if your inventory has room (up to 3 per type and 8 total). Claiming another soul grants a full extra turn, except when the kill reduces living souls from 3 to 2, or on a self-kill or Venom tick."
      ),
      buildHeading(core, "INCOGNITO SEAT RECLAIM"),
      buildProse(
        core,
        "If you reconnect from a fresh or Incognito browser, reclaim your live seat using the exact Table Code, your Initials, and your Portrait."
      )
    ]);
  }

  function buildRelicsTab(core) {
    var rows = RELIC_CODEX.map(function (item) {
      return core.el("div", { class: "olm-codex-row", "data-codex-relic": item.id }, [
        core.createIconEl(item.id, { size: 24, locked: false, className: "olm-icon-24" }),
        core.el("div", { class: "olm-codex-row__body" }, [
          core.el("div", { class: "olm-codex-row__head" }, [
            core.el("span", { class: "olm-codex-row__name", text: item.name }),
            core.el("span", { class: "olm-codex-row__meta", text: item.meta })
          ]),
          buildProse(core, item.desc)
        ])
      ]);
    });

    return core.el("div", { class: "olm-codex-panel", role: "tabpanel", "data-codex-panel": "RELICS" }, [
      buildHeading(core, "CAPS, CURRENCY & TABLE LIMITS"),
      buildProse(
        core,
        "Hold up to 3 of any single Relic and 8 Relics total (X/8); over-cap draws are not received. Relics double as currency (4–6 PTS) for Convert and Toll — overpay is burned with no change. Each Relic type can be used across the table a number of times equal to the living player count before becoming SEALED until an elimination resets all caps. Sacrificing Relics as currency is cap-free."
      ),
      core.el("div", { class: "olm-codex-list" }, rows)
    ]);
  }

  function buildRitesTab(core) {
    var rows = RITE_CODEX.map(function (item) {
      return core.el("div", { class: "olm-codex-row", "data-codex-rite": item.id }, [
        core.createIconEl(item.id, { size: 24, locked: false, className: "olm-icon-24" }),
        core.el("div", { class: "olm-codex-row__body" }, [
          core.el("div", { class: "olm-codex-row__head" }, [
            core.el("span", { class: "olm-codex-row__name", text: item.name }),
            core.el("span", { class: "olm-codex-row__meta", text: item.meta })
          ]),
          buildProse(core, item.desc)
        ])
      ]);
    });

    return core.el("div", { class: "olm-codex-panel", role: "tabpanel", "data-codex-panel": "RITES" }, [
      buildHeading(core, "RITES OF THE ANGEL"),
      buildProse(
        core,
        "Every soul begins with all three one-shot Rites: Inquest, Vision, and Seize. Rites are worth 0 PTS, never drawn or recharged, exempt from inventory and table caps (NO LIMIT), never fined on timeout, sacred and untradable at the Exchange Desk, and burn when claimed."
      ),
      buildProse(
        core,
        "Every Rite is strictly anonymous — no public event reveals who cast it, and public Ledger totals update only on reload so live casts never leak by timing."
      ),
      core.el("div", { class: "olm-codex-list" }, rows)
    ]);
  }

  function buildPhasesTab(core) {
    var rows = PHASE_CODEX.map(function (phase) {
      return core.el("div", { class: "olm-codex-row" }, [
        core.el("div", { class: "olm-codex-row__body" }, [
          core.el("div", { class: "olm-codex-row__head" }, [
            core.el("span", { class: "olm-codex-row__name", text: phase.name }),
            core.el("span", { class: "olm-codex-row__meta", text: phase.meta })
          ]),
          buildProse(core, phase.desc)
        ])
      ]);
    });

    return core.el("div", { class: "olm-codex-panel", role: "tabpanel", "data-codex-panel": "PHASES" }, [
      buildHeading(core, "TURN SEQUENCE"),
      core.el("div", { class: "olm-codex-list" }, rows)
    ]);
  }

  function buildAllegianceTab(core) {
    var platesRow = core.el("div", { class: "olm-codex-row__head" }, [
      core.allegianceBadge("RED", { label: "SAINTS" }),
      core.el("span", { class: "olm-codex-row__meta", text: "VS" }),
      core.allegianceBadge("BLUE", { label: "SINNERS" })
    ]);

    return core.el("div", { class: "olm-codex-panel", role: "tabpanel", "data-codex-panel": "ALLEGIANCE" }, [
      buildHeading(core, "SAINTS & SINNERS"),
      platesRow,
      buildProse(
        core,
        "Souls split evenly into SAINTS and SINNERS, with a coin flip deciding any odd extra seat. While sides are active, you cannot shoot or Toll a teammate, and Exchange Desk offers may only be sent to living teammates. Verbal cross-team pacts are allowed at any time, though betrayal is always legal."
      ),
      buildHeading(core, "CONVERT & FLIP-BACK DISCOUNT"),
      buildProse(
        core,
        "During DECIDE or BONUS turns (never TALK or Tier-4 shoot-only), sacrifice 5 PTS of Relics to flip any living soul's allegiance as many times as you can afford. If another soul flipped you, you may flip yourself back for 4 PTS on your next actionable turn only — an unpaid Toll skip preserves this window."
      ),
      buildHeading(core, "AUTO-DISSOLVE & PUBLIC STATUSES"),
      buildProse(
        core,
        "Once fewer than 3 living souls remain (Final 2) or all living souls share one allegiance, sides automatically dissolve into a free-for-all where every soul is a legal target. Public statuses: SWORN (barred from shooting the Oath caster on next shot), TAXED (starts next turn in TAX), BLEEDING (pending Venom damage from a public poisoner), and CLAIMED (eliminated at 0 Grace)."
      )
    ]);
  }

  function buildTabPanel(core, tabId) {
    switch (tabId) {
      case "RELICS":     return buildRelicsTab(core);
      case "RITES":      return buildRitesTab(core);
      case "PHASES":     return buildPhasesTab(core);
      case "ALLEGIANCE": return buildAllegianceTab(core);
      case "OVERVIEW":
      default:           return buildOverviewTab(core);
    }
  }

  function normalizeTab(tab) {
    var up = String(tab || "OVERVIEW").trim().toUpperCase();
    for (var i = 0; i < CODEX_TABS.length; i++) {
      if (CODEX_TABS[i].id === up) return up;
    }
    return "OVERVIEW";
  }

  /**
   * Renders Menu 7 — CODEX (5-Tab Compendium) inside the unified Monolith Shell.
   * Clicking any tab re-renders cleanly in-place with zero shell teardown.
   */
  function renderCodex(state, ctx) {
    ctx = ctx || {};
    var core = resolveCore(ctx);
    var view = (state && state.view) ? state.view : (state || {});
    var activeTab = normalizeTab(
      ctx.codexTab || (state && state.codexTab) || (ctx.opts && ctx.opts.initialTab) || "OVERVIEW"
    );

    var tabButtons = [];
    var panelHost = core.el("div", { class: "olm-codex-panel-host" });

    function selectTab(tabId) {
      activeTab = normalizeTab(tabId);
      for (var i = 0; i < tabButtons.length; i++) {
        var btn = tabButtons[i];
        var isActive = btn.getAttribute("data-codex-tab") === activeTab;
        btn.className = "olm-codex-tab" + (isActive ? " is-active" : "");
        btn.setAttribute("aria-selected", isActive ? "true" : "false");
        btn.tabIndex = isActive ? 0 : -1;
      }
      while (panelHost.firstChild) {
        panelHost.removeChild(panelHost.firstChild);
      }
      panelHost.appendChild(buildTabPanel(core, activeTab));
      if (typeof ctx.onTabChange === "function") {
        ctx.onTabChange(activeTab);
      }
    }

    var tabList = core.el("nav", {
      class: "olm-codex-tabs",
      role: "tablist",
      "aria-label": "Codex Sections"
    });

    for (var i = 0; i < CODEX_TABS.length; i++) {
      (function (tab) {
        var isActive = tab.id === activeTab;
        var btn = core.el("button", {
          type: "button",
          class: "olm-codex-tab" + (isActive ? " is-active" : ""),
          role: "tab",
          "aria-selected": isActive ? "true" : "false",
          "data-codex-tab": tab.id,
          tabindex: isActive ? "0" : "-1",
          text: tab.label,
          onClick: function () {
            selectTab(tab.id);
          }
        });
        tabButtons.push(btn);
        tabList.appendChild(btn);
      })(CODEX_TABS[i]);
    }

    panelHost.appendChild(buildTabPanel(core, activeTab));

    var codexBody = core.el("div", { class: "olm-codex", "data-active-tab": activeTab }, [
      tabList,
      panelHost
    ]);

    var closeHandler = function (reason) {
      core.dispatchAction(ctx.onAction, "close", "codex", { reason: reason || "user" }, view, ctx.onDispatch);
      if (typeof ctx.onClose === "function") {
        ctx.onClose(reason || "user");
      }
    };

    var stackEl = core.createShell({
      id: "codex",
      className: "olm-sheet--codex",
      title: "CODEX",
      subtitle: "THE RULES OF ONE LAST MERCY",
      lethal: false,
      mandatory: false,
      timerUrgent: false,
      timerText: "COMPENDIUM",
      timerMeta: "5 CHAPTERS",
      bodyEl: codexBody,
      footerLeft: "LAST SOUL STANDING WINS · SOLO VICTORY",
      footerRight: core.el("button", {
        type: "button",
        class: "olm-btn olm-btn--secondary",
        "data-action": "close",
        text: "✕ CLOSE",
        onClick: function () {
          closeHandler("user");
        }
      }),
      onClose: closeHandler
    });

    stackEl._olmSetCodexTab = selectTab;
    return stackEl;
  }

  OLMMenus.codex = renderCodex;

  if (typeof window !== "undefined") {
    window.OLMMenus = OLMMenus;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      renderCodex: renderCodex,
      CODEX_TABS: CODEX_TABS,
      RELIC_CODEX: RELIC_CODEX,
      RITE_CODEX: RITE_CODEX,
      PHASE_CODEX: PHASE_CODEX
    };
  }
})();


  /* ==================== 10. Top-Level OLMSheetsV2 Controller ==================== */
  var MENU_ALIASES = Object.freeze({
    "sanctum": "sanctum",
    "relics": "sanctum",
    "relics_rites": "sanctum",
    "exchange": "exchange",
    "trade": "exchange",
    "exchange_desk": "exchange",
    "ledger": "ledger",
    "yourmove": "yourMove",
    "your_move": "yourMove",
    "move": "yourMove",
    "vision": "vision",
    "dragnet": "vision",
    "inquest": "inquest",
    "warrant": "inquest",
    "toll": "toll",
    "tax": "toll",
    "omen": "omen",
    "geiger": "omen",
    "codex": "codex",
    "rules": "codex"
  });

  function resolveMenuId(menuId) {
    if (menuId == null) {
      throw new TypeError("[OLMSheetsV2] menuId is required.");
    }
    var key = String(menuId).trim().toLowerCase();
    var canonical = MENU_ALIASES[key];
    if (!canonical) {
      throw new TypeError("[OLMSheetsV2] Unknown menuId: " + menuId);
    }
    return canonical;
  }

  function getRenderer(canonicalId) {
    var fn = OLMMenus[canonicalId];
    if (typeof fn !== "function") {
      throw new Error("[OLMSheetsV2] Renderer not registered for menuId: " + canonicalId);
    }
    return fn;
  }

  function renderSanctum(state, opts) { return getRenderer("sanctum")(state, opts || {}); }
  function renderExchangeDesk(state, opts) { return getRenderer("exchange")(state, opts || {}); }
  function renderLedger(state, opts) { return getRenderer("ledger")(state, opts || {}); }
  function renderYourMove(state, opts) { return getRenderer("yourMove")(state, opts || {}); }
  function renderVision(state, opts) { return getRenderer("vision")(state, opts || {}); }
  function renderInquest(state, opts) { return getRenderer("inquest")(state, opts || {}); }
  function renderToll(state, opts) { return getRenderer("toll")(state, opts || {}); }
  function renderOmen(state, opts) { return getRenderer("omen")(state, opts || {}); }
  function renderCodex(state, opts) { return getRenderer("codex")(state, opts || {}); }

  var _hostEl = null;
  var _mountTarget = null;
  var _options = {};
  var _active = null;
  var _escHandler = null;
  var _resizeHandler = null;

  function ensureMounted() {
    if (!_hostEl) mount(null, _options);
  }

  function clearHost() {
    if (!_hostEl) return;
    while (_hostEl.firstChild) _hostEl.removeChild(_hostEl.firstChild);
  }

  function buildBackdrop() {
    return OLMCore.el("div", {
      class: "olm-backdrop",
      "aria-hidden": "true",
      onClick: function () {
        if (_active && !_active.mandatory) close("backdrop");
      }
    });
  }

  function mount(container, opts) {
    if (typeof document === "undefined") {
      throw new Error("[OLMSheetsV2] mount() requires a DOM document.");
    }
    if (_hostEl) unmount();
    _options = opts ? Object.assign({}, opts) : {};
    _mountTarget = container || document.body;

    var existing = document.getElementById("olm-sheets-root");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    _hostEl = OLMCore.el("div", {
      id: "olm-sheets-root",
      class: "olm-sheets-root",
      role: "dialog",
      "aria-modal": "true",
      "data-olm-open": "false"
    });
    _mountTarget.appendChild(_hostEl);

    _escHandler = function (ev) {
      if (ev.key === "Escape" && _active && !_active.mandatory) {
        ev.preventDefault();
        close("escape");
      }
    };
    document.addEventListener("keydown", _escHandler);

    _resizeHandler = function () {
      if (_active && _active.state) renderActiveIntoHost();
    };
    if (typeof window !== "undefined") window.addEventListener("resize", _resizeHandler);
    return api;
  }

  function unmount() {
    if (_escHandler && typeof document !== "undefined") {
      document.removeEventListener("keydown", _escHandler);
      _escHandler = null;
    }
    if (_resizeHandler && typeof window !== "undefined") {
      window.removeEventListener("resize", _resizeHandler);
      _resizeHandler = null;
    }
    if (_hostEl && _hostEl.parentNode) _hostEl.parentNode.removeChild(_hostEl);
    _hostEl = null;
    _mountTarget = null;
    _active = null;
    return api;
  }

  function buildRenderContext(canonicalId, state, opts) {
    var merged = Object.assign({}, _options, opts || {});
    merged.menuId = canonicalId;
    merged.core = OLMCore;
    merged.onClose = function (reason) { close(reason || "user"); };
    merged.close = function (reason) { close(reason || "user"); };
    merged.openMenu = function (nextMenuId, nextOpts) { open(nextMenuId, state, nextOpts || {}); };
    return merged;
  }

  function renderActiveIntoHost() {
    if (!_active || !_hostEl) return null;
    var canonicalId = _active.menuId;
    var renderer = getRenderer(canonicalId);
    var ctx = buildRenderContext(canonicalId, _active.state, _active.opts);

    clearHost();
    _hostEl.appendChild(buildBackdrop());

    var rendered = renderer(_active.state, ctx);
    if (!rendered || rendered.nodeType !== 1) {
      throw new Error("[OLMSheetsV2] Renderer for '" + canonicalId + "' did not return a DOM Element.");
    }
    _hostEl.appendChild(rendered);
    _hostEl.classList.add("is-open");
    _hostEl.setAttribute("data-olm-open", "true");
    _hostEl.setAttribute("data-olm-menu", canonicalId);

    var shellEl = rendered._olmShell || (rendered.querySelector && rendered.querySelector(".olm-shell")) || rendered;
    if (shellEl && shellEl.getAttribute && shellEl.getAttribute("data-mandatory") === "true") {
      _active.mandatory = true;
    }
    _active.renderedEl = rendered;
    return rendered;
  }

  function open(menuId, state, opts) {
    var canonicalId = resolveMenuId(menuId);
    if (!state || typeof state !== "object") {
      throw new TypeError("[OLMSheetsV2] open('" + canonicalId + "', state) requires a state object.");
    }
    ensureMounted();
    _active = {
      menuId: canonicalId,
      state: state,
      opts: opts ? Object.assign({}, opts) : {},
      mandatory: Boolean(opts && opts.mandatory),
      openedAt: Date.now(),
      renderedEl: null
    };
    return renderActiveIntoHost();
  }

  function close(reason, force) {
    if (!_active) return false;
    if (_active.mandatory && !force) return false;
    var prevId = _active.menuId;
    var prevState = _active.state;
    var closeReason = reason || "user";
    _active = null;
    clearHost();
    if (_hostEl) {
      _hostEl.classList.remove("is-open");
      _hostEl.setAttribute("data-olm-open", "false");
      _hostEl.removeAttribute("data-olm-menu");
    }
    if (closeReason !== "user") {
      var view = prevState && prevState.view ? prevState.view : prevState;
      OLMCore.dispatchAction(_options.onAction, "close", prevId, { reason: closeReason }, view, _options.onDispatch);
    }
    if (typeof _options.onClose === "function") _options.onClose(prevId, closeReason);
    return true;
  }

  function update(state, opts) {
    if (!_active) return null;
    if (!state || typeof state !== "object") {
      throw new TypeError("[OLMSheetsV2] update(state) requires a state object.");
    }
    _active.state = state;
    if (opts) _active.opts = Object.assign({}, _active.opts, opts);
    return renderActiveIntoHost();
  }

  function updateTimer(timerObj) {
    if (!_hostEl || !_active || !timerObj) return;
    var notch = _hostEl.querySelector("[data-timer-notch]");
    if (!notch) return;
    var clockEl = notch.querySelector(".olm-timer-notch__clock");
    var metaEl = notch.querySelector(".olm-timer-notch__meta");
    if (clockEl && timerObj.secs != null) {
      var s = Math.max(0, Math.floor(timerObj.secs));
      var m = Math.floor(s / 60);
      var rem = s % 60;
      clockEl.textContent = m + ":" + (rem < 10 ? "0" : "") + rem;
    } else if (clockEl && timerObj.text != null) {
      clockEl.textContent = String(timerObj.text);
    }
    if (metaEl && timerObj.phase != null) {
      metaEl.textContent = String(timerObj.phase).toUpperCase();
    }
    var phaseLower = String(timerObj.phase || "").toLowerCase();
    var urgent = Boolean(timerObj.urgent) ||
                 (typeof timerObj.secs === "number" && timerObj.secs < 10) ||
                 phaseLower === "aiming" || phaseLower === "decision" || phaseLower === "tax";
    notch.classList.toggle("olm-timer-notch--lethal", urgent);
  }

  function getActiveMenu() {
    if (!_active) return null;
    return Object.freeze({
      menuId: _active.menuId,
      mandatory: _active.mandatory,
      subview: (_active.opts && _active.opts.subview) || null,
      openedAt: _active.openedAt
    });
  }

  function isOpen() { return _active !== null; }
  function toWireMessage(payload) { return payload && payload.wire ? payload.wire : null; }

  var api = Object.freeze({
    VERSION: "2.0.0",
    MENU_FAMILIES: Object.freeze([
      "sanctum", "exchange", "ledger", "yourMove", "dossiers", "tollOmen", "codex"
    ]),
    RELICS: OLMCore.RELICS,
    RITES: OLMCore.RITES,
    RELIC_ORDER: OLMCore.RELIC_ORDER,
    RITE_ORDER: OLMCore.RITE_ORDER,
    OLMCore: OLMCore,
    OLMPortraits: OLMPortraits,
    OLMMenus: OLMMenus,
    mount: mount,
    unmount: unmount,
    open: open,
    close: close,
    update: update,
    updateTimer: updateTimer,
    getActiveMenu: getActiveMenu,
    isOpen: isOpen,
    toWireMessage: toWireMessage,
    resolveMenuId: resolveMenuId,
    renderSanctum: renderSanctum,
    renderExchangeDesk: renderExchangeDesk,
    renderLedger: renderLedger,
    renderYourMove: renderYourMove,
    renderVision: renderVision,
    renderInquest: renderInquest,
    renderToll: renderToll,
    renderOmen: renderOmen,
    renderCodex: renderCodex
  });

  return api;
});
