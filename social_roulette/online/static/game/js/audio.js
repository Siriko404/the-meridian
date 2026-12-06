/* AUDIO — Silent zero-WebAudio UMD no-op stub for ONE LAST MERCY (Phase 3).
 * Audio is permanently dropped in Phase 3 (zero AudioContext, zero DOM mute controls,
 * zero console errors). All 16 legacy exported method names are preserved as silent
 * no-ops for backward-compatible test imports. */
(function (global) {
  "use strict";

  function noop() {}
  function isMuted() { return true; }
  function setMuted() { return true; }
  function toggleMute() { return true; }

  const AUDIO = Object.freeze({
    unlock: noop,
    isMuted,
    setMuted,
    toggleMute,
    click: noop,
    block: noop,
    drawer: noop,
    cylinderTick: noop,
    cylinderLock: noop,
    blankClick: noop,
    liveBang: noop,
    graceShatter: noop,
    relicShimmer: noop,
    riteGong: noop,
    tutorialReward: noop,
    ironSeal: noop,
  });

  global.AUDIO = AUDIO;
  if (typeof module !== "undefined" && module.exports) module.exports = AUDIO;
})(typeof window !== "undefined" ? window : globalThis);
