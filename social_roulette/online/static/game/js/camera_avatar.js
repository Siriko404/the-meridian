/* ============================================================================
 * ONE LAST MERCY — Unified 1-Bit Camera Avatar Module (camera_avatar.js)
 * Zero-Dependency UMD Bundle (Browser window.OLMCameraAvatar + CommonJS / Node ESM)
 *
 * Components:
 *   1. Wire Codec & 1-Bit Ordered Bayer Dithering Engine
 *   2. Reliquary Loop Player (Sprite-Strip Atlas + Two-Tier Cache + Veils)
 *   3. Camera Capture Widget (FSM + MediaStream Hygiene + A11Y)
 * ============================================================================ */
(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module && module.exports) {
    module.exports = api;
  }
  if (typeof define === "function" && define.amd) {
    define(function () { return api; });
  }
  if (root && typeof root === "object") {
    root.OLMCameraAvatar = api;
  }
})(
  typeof globalThis !== "undefined"
    ? globalThis
    : typeof window !== "undefined"
      ? window
      : typeof self !== "undefined"
        ? self
        : this,
  function (hostRoot) {
    "use strict";

    // ========================================================================
    // PART 1: WIRE CODEC & 1-BIT BAYER DITHERING ENGINE
    // ========================================================================
    var codec = (function () {
/* ============================================================================
 * ONE LAST MERCY — Camera Avatar Wire Codec & 1-Bit Ordered Bayer Dither Engine
 * Pure ES2020 · Zero-CDN · Zero-Dependencies · Browser + Node.js 18+ Isomorphic
 *
 * Parity Lock:
 *   - 100% wire parity with avatar_loop.py (64x64 MSB-first = 512 bytes/frame)
 *   - Strict RFC 4648 §4 canonical Base64 (zero whitespace, zero URL-safe, exact pad)
 *   - Strictly 2-color output: #000000 (bit=0) and #FFFFFF (bit=1), 0% gray
 * ============================================================================ */


// ----------------------------------------------------------------------------
// 1. Wire Constants & Ordered Bayer Matrices
// ----------------------------------------------------------------------------

const WIRE_CONSTANTS = Object.freeze({
  VERSION: 1,
  WIDTH: 64,
  HEIGHT: 64,
  PIXELS_PER_FRAME: 4096,
  BYTES_PER_FRAME: 512,
  MIN_FRAMES: 6,
  MAX_FRAMES: 24,
  DEFAULT_FRAMES: 18,
  MIN_FPS: 4,
  MAX_FPS: 8,
  DEFAULT_FPS: 6,
  MAX_SERIALIZED_BYTES: 24576,
  ALLOWED_KEYS: Object.freeze(['v', 'w', 'h', 'fps', 'frames', 'bits']),
});

const ALLOWED_KEY_SET = new Set(WIRE_CONSTANTS.ALLOWED_KEYS);
const INT_FIELDS = Object.freeze(['v', 'w', 'h', 'fps', 'frames']);
const STRICT_B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

const B64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const B64_DECODE_LUT = (() => {
  const lut = new Int8Array(128);
  lut.fill(-1);
  for (let i = 0; i < B64_ALPHABET.length; i++) {
    lut[B64_ALPHABET.charCodeAt(i)] = i;
  }
  return lut;
})();

// Exact 4x4 & 8x8 Bayer threshold matrices (100% parity with deco_art.js)
const BAYER_4X4 = new Uint8Array([
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
]);

const BAYER_8X8 = new Uint8Array([
   0, 32,  8, 40,  2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44,  4, 36, 14, 46,  6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
   3, 35, 11, 43,  1, 33,  9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47,  7, 39, 13, 45,  5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
]);

const BAYER_4X4_NORM = Float32Array.from(BAYER_4X4, (v) => (v + 0.5) / 16);
const BAYER_8X8_NORM = Float32Array.from(BAYER_8X8, (v) => (v + 0.5) / 64);

// ----------------------------------------------------------------------------
// 2. Isomorphic Strict RFC 4648 Base64 & UTF-8 Helpers (Browser + Node)
// ----------------------------------------------------------------------------

/**
 * Compute exact UTF-8 byte length of a JS string without Buffer/TextEncoder.
 * Matches Python's len(s.encode('utf-8')) on all BMP and astral code points.
 *
 * @param {string} str
 * @returns {number}
 */
function utf8ByteLength(str) {
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 < str.length) {
        const next = str.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          bytes += 4;
          i++;
          continue;
        }
      }
      bytes += 3;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Encode a Uint8Array into a strict RFC 4648 §4 ASCII Base64 string.
 * Pure JS lookup table: zero stack-overflow risk, identical in Browser & Node.
 *
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function bytesToBase64(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError('bytesToBase64: input must be a Uint8Array');
  }
  const len = bytes.length;
  if (len === 0) return '';

  const chunks = [];
  const fullEnd = len - (len % 3);
  const chunkLimit = 3072; // Multiple of 3 -> 4096 Base64 chars per chunk
  let out = '';

  for (let i = 0; i < fullEnd; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out +=
      B64_ALPHABET[(n >>> 18) & 63] +
      B64_ALPHABET[(n >>> 12) & 63] +
      B64_ALPHABET[(n >>> 6) & 63] +
      B64_ALPHABET[n & 63];
    if (out.length >= chunkLimit) {
      chunks.push(out);
      out = '';
    }
  }

  const rem = len - fullEnd;
  if (rem === 1) {
    const n = bytes[fullEnd] << 16;
    out +=
      B64_ALPHABET[(n >>> 18) & 63] +
      B64_ALPHABET[(n >>> 12) & 63] +
      '==';
  } else if (rem === 2) {
    const n = (bytes[fullEnd] << 16) | (bytes[fullEnd + 1] << 8);
    out +=
      B64_ALPHABET[(n >>> 18) & 63] +
      B64_ALPHABET[(n >>> 12) & 63] +
      B64_ALPHABET[(n >>> 6) & 63] +
      '=';
  }

  if (out.length > 0) chunks.push(out);
  return chunks.length === 1 ? chunks[0] : chunks.join('');
}

/**
 * Decode a strict canonical RFC 4648 §4 Base64 string into a Uint8Array.
 * Rejects whitespace, URL-safe characters, missing/excess padding, and
 * non-zero unused trailing pad bits.
 *
 * @param {string} b64
 * @returns {Uint8Array}
 */
function base64ToBytes(b64) {
  if (typeof b64 !== 'string') {
    throw new TypeError('base64ToBytes: input must be a string');
  }
  const len = b64.length;
  if (len === 0) return new Uint8Array(0);
  if ((len & 3) !== 0 || !STRICT_B64_RE.test(b64)) {
    throw new Error('avatar_loop.bits is not valid base64');
  }

  let pad = 0;
  if (b64.charCodeAt(len - 1) === 61) {
    pad = b64.charCodeAt(len - 2) === 61 ? 2 : 1;
  }

  const byteLen = (len >>> 2) * 3 - pad;
  const out = new Uint8Array(byteLen);
  const fullQuads = pad > 0 ? len - 4 : len;
  let o = 0;

  for (let i = 0; i < fullQuads; i += 4) {
    const c0 = b64.charCodeAt(i);
    const c1 = b64.charCodeAt(i + 1);
    const c2 = b64.charCodeAt(i + 2);
    const c3 = b64.charCodeAt(i + 3);
    const v0 = c0 < 128 ? B64_DECODE_LUT[c0] : -1;
    const v1 = c1 < 128 ? B64_DECODE_LUT[c1] : -1;
    const v2 = c2 < 128 ? B64_DECODE_LUT[c2] : -1;
    const v3 = c3 < 128 ? B64_DECODE_LUT[c3] : -1;
    if ((v0 | v1 | v2 | v3) < 0) {
      throw new Error('avatar_loop.bits is not valid base64');
    }
    const n = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[o++] = (n >>> 16) & 0xff;
    out[o++] = (n >>> 8) & 0xff;
    out[o++] = n & 0xff;
  }

  if (pad === 1) {
    const v0 = B64_DECODE_LUT[b64.charCodeAt(fullQuads)];
    const v1 = B64_DECODE_LUT[b64.charCodeAt(fullQuads + 1)];
    const v2 = B64_DECODE_LUT[b64.charCodeAt(fullQuads + 2)];
    if ((v0 | v1 | v2) < 0) {
      throw new Error('avatar_loop.bits is not valid base64');
    }
    if ((v2 & 0x03) !== 0) {
      throw new Error('avatar_loop.bits is not canonical base64');
    }
    const n = (v0 << 18) | (v1 << 12) | (v2 << 6);
    out[o++] = (n >>> 16) & 0xff;
    out[o++] = (n >>> 8) & 0xff;
  } else if (pad === 2) {
    const v0 = B64_DECODE_LUT[b64.charCodeAt(fullQuads)];
    const v1 = B64_DECODE_LUT[b64.charCodeAt(fullQuads + 1)];
    if ((v0 | v1) < 0) {
      throw new Error('avatar_loop.bits is not valid base64');
    }
    if ((v1 & 0x0f) !== 0) {
      throw new Error('avatar_loop.bits is not canonical base64');
    }
    const n = (v0 << 18) | (v1 << 12);
    out[o++] = (n >>> 16) & 0xff;
  }

  return out;
}

// ----------------------------------------------------------------------------
// 3. Wire Format Validation, Sanitization & Frame Packing/Unpacking
// ----------------------------------------------------------------------------

/**
 * Validate and normalize an untrusted avatar_loop payload.
 * Implements Steps 1-12 of 06_wire_codec_spec.md & PR-01..PR-12.
 *
 * @param {*} obj
 * @returns {{ v: 1, w: 64, h: 64, fps: number, frames: number, bits: string } | null}
 */
function validateAvatarLoop(obj) {
  // Step 1: Null pass-through
  if (obj === null || obj === undefined) {
    return null;
  }

  // Step 2: Strict plain-object check (PR-07)
  if (typeof obj !== 'object' || Array.isArray(obj)) {
    throw new Error('avatar_loop must be an object or null');
  }
  const proto = Object.getPrototypeOf(obj);
  if (proto !== Object.prototype && proto !== null) {
    throw new Error('avatar_loop must be an object or null');
  }

  // Step 3a & 3b: Exact key set check (no missing, no extra)
  const keys = Object.keys(obj);
  const keySet = new Set(keys);
  const missing = [];
  for (let i = 0; i < WIRE_CONSTANTS.ALLOWED_KEYS.length; i++) {
    const k = WIRE_CONSTANTS.ALLOWED_KEYS[i];
    if (!keySet.has(k)) missing.push(k);
  }
  if (missing.length > 0) {
    missing.sort();
    throw new Error(`avatar_loop missing required keys: ${missing.join(', ')}`);
  }

  const extra = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (!ALLOWED_KEY_SET.has(k)) extra.push(k);
  }
  if (extra.length > 0) {
    extra.sort();
    throw new Error(`avatar_loop contains unknown keys: ${extra.join(', ')}`);
  }

  // Step 4: Strict integer checks
  for (let i = 0; i < INT_FIELDS.length; i++) {
    const field = INT_FIELDS[i];
    const val = obj[field];
    if (typeof val !== 'number' || !Number.isInteger(val)) {
      throw new Error(`avatar_loop.${field} must be an integer`);
    }
  }

  const v = obj.v;
  const w = obj.w;
  const h = obj.h;
  const fps = obj.fps;
  const frames = obj.frames;
  const bits = obj.bits;

  // Step 5: Version
  if (v !== WIRE_CONSTANTS.VERSION) {
    throw new Error(`avatar_loop.v must be ${WIRE_CONSTANTS.VERSION}, got ${v}`);
  }

  // Step 6: Fixed dimensions
  if (w !== WIRE_CONSTANTS.WIDTH || h !== WIRE_CONSTANTS.HEIGHT) {
    throw new Error(
      `avatar_loop dimensions must be ${WIRE_CONSTANTS.WIDTH}x${WIRE_CONSTANTS.HEIGHT}, got ${w}x${h}`
    );
  }

  // Step 7: FPS bounds
  if (fps < WIRE_CONSTANTS.MIN_FPS || fps > WIRE_CONSTANTS.MAX_FPS) {
    throw new Error(
      `avatar_loop.fps must be in [${WIRE_CONSTANTS.MIN_FPS}, ${WIRE_CONSTANTS.MAX_FPS}], got ${fps}`
    );
  }

  // Step 8: Frames bounds
  if (frames < WIRE_CONSTANTS.MIN_FRAMES || frames > WIRE_CONSTANTS.MAX_FRAMES) {
    throw new Error(
      `avatar_loop.frames must be in [${WIRE_CONSTANTS.MIN_FRAMES}, ${WIRE_CONSTANTS.MAX_FRAMES}], got ${frames}`
    );
  }

  // Step 9a: bits type
  if (typeof bits !== 'string') {
    throw new Error('avatar_loop.bits must be a base64 string');
  }

  // Step 9b: Pre-decode UTF-8 DoS guard (PR-04)
  const jsonOverhead = frames < 10 ? 50 : 51;
  const maxBitsBytes = WIRE_CONSTANTS.MAX_SERIALIZED_BYTES - jsonOverhead;
  if (
    bits.length > WIRE_CONSTANTS.MAX_SERIALIZED_BYTES ||
    utf8ByteLength(bits) > maxBitsBytes
  ) {
    throw new Error(
      `avatar_loop serialized size exceeds ${WIRE_CONSTANTS.MAX_SERIALIZED_BYTES} bytes`
    );
  }

  // Step 10a & 10b: Strict Base64 syntax + canonical round-trip check (PR-01, PR-02)
  if (bits.length === 0 || (bits.length & 3) !== 0 || !STRICT_B64_RE.test(bits)) {
    throw new Error('avatar_loop.bits is not valid base64');
  }
  const raw = base64ToBytes(bits);
  if (bytesToBase64(raw) !== bits) {
    throw new Error('avatar_loop.bits is not canonical base64');
  }

  // Step 11: Exact raw byte length
  const expectedBytes = frames * WIRE_CONSTANTS.BYTES_PER_FRAME;
  if (raw.byteLength !== expectedBytes) {
    throw new Error(
      `avatar_loop byte length mismatch: expected ${expectedBytes} bytes for ${frames} frames, got ${raw.byteLength}`
    );
  }

  // Step 12: Canonical object & final UTF-8 JSON cap check (PR-05)
  const normalized = {
    v: WIRE_CONSTANTS.VERSION,
    w: WIRE_CONSTANTS.WIDTH,
    h: WIRE_CONSTANTS.HEIGHT,
    fps,
    frames,
    bits,
  };
  if (utf8ByteLength(JSON.stringify(normalized)) > WIRE_CONSTANTS.MAX_SERIALIZED_BYTES) {
    throw new Error(
      `avatar_loop serialized size exceeds ${WIRE_CONSTANTS.MAX_SERIALIZED_BYTES} bytes`
    );
  }

  return normalized;
}

/**
 * Fail-safe wrapper around validateAvatarLoop; never throws.
 *
 * @param {*} obj
 * @returns {{ v: 1, w: 64, h: 64, fps: number, frames: number, bits: string } | null}
 */
function sanitizeAvatarLoop(obj) {
  try {
    return validateAvatarLoop(obj);
  } catch (_) {
    return null;
  }
}

/**
 * Pack an Array of 6..24 512-byte Uint8Array frames into a validated wire loop object.
 * byteOffset-safe (uses combined.set(frame, offset), never reads frame.buffer directly).
 *
 * @param {Uint8Array[]} framesBytes
 * @param {number} [fps=6]
 * @returns {{ v: 1, w: 64, h: 64, fps: number, frames: number, bits: string }}
 */
function encodeFramesToLoop(framesBytes, fps = WIRE_CONSTANTS.DEFAULT_FPS) {
  if (!Array.isArray(framesBytes)) {
    throw new Error('frames_bytes must be a sequence of frame byte buffers');
  }
  if (typeof fps !== 'number' || !Number.isInteger(fps)) {
    throw new Error('avatar_loop.fps must be an integer');
  }
  if (fps < WIRE_CONSTANTS.MIN_FPS || fps > WIRE_CONSTANTS.MAX_FPS) {
    throw new Error(
      `avatar_loop.fps must be in [${WIRE_CONSTANTS.MIN_FPS}, ${WIRE_CONSTANTS.MAX_FPS}], got ${fps}`
    );
  }
  const frameCount = framesBytes.length;
  if (frameCount < WIRE_CONSTANTS.MIN_FRAMES || frameCount > WIRE_CONSTANTS.MAX_FRAMES) {
    throw new Error(
      `avatar_loop.frames must be in [${WIRE_CONSTANTS.MIN_FRAMES}, ${WIRE_CONSTANTS.MAX_FRAMES}], got ${frameCount}`
    );
  }

  const combined = new Uint8Array(frameCount * WIRE_CONSTANTS.BYTES_PER_FRAME);
  for (let i = 0; i < frameCount; i++) {
    const frame = framesBytes[i];
    if (!(frame instanceof Uint8Array) || frame.byteLength !== WIRE_CONSTANTS.BYTES_PER_FRAME) {
      throw new Error(`frame ${i} must be bytes-like of length ${WIRE_CONSTANTS.BYTES_PER_FRAME}`);
    }
    combined.set(frame, i * WIRE_CONSTANTS.BYTES_PER_FRAME);
  }

  return validateAvatarLoop({
    v: WIRE_CONSTANTS.VERSION,
    w: WIRE_CONSTANTS.WIDTH,
    h: WIRE_CONSTANTS.HEIGHT,
    fps,
    frames: frameCount,
    bits: bytesToBase64(combined),
  });
}

/**
 * Validate a wire loop object and unpack it into independent 512-byte Uint8Array frames.
 * Uses raw.slice() (never subarray()) so frames cannot alias or leak backing buffers.
 *
 * @param {*} loopObj
 * @returns {Uint8Array[]}
 */
function decodeLoopToFrames(loopObj) {
  if (loopObj === null || loopObj === undefined) {
    throw new Error('avatar_loop must not be null');
  }
  const normalized = validateAvatarLoop(loopObj);
  const raw = base64ToBytes(normalized.bits);
  const frames = new Array(normalized.frames);
  const bpf = WIRE_CONSTANTS.BYTES_PER_FRAME;
  for (let i = 0; i < normalized.frames; i++) {
    frames[i] = raw.slice(i * bpf, (i + 1) * bpf);
  }
  return frames;
}

/**
 * Pack 4096 binary pixel values (0/1 or boolean, row-major) into a 512-byte MSB-first Uint8Array.
 *
 * @param {ArrayLike<number|boolean>} pixels
 * @returns {Uint8Array}
 */
function packPixelsToFrame(pixels) {
  if (!pixels || pixels.length !== WIRE_CONSTANTS.PIXELS_PER_FRAME) {
    throw new Error(`pixels must have length ${WIRE_CONSTANTS.PIXELS_PER_FRAME}`);
  }
  const out = new Uint8Array(WIRE_CONSTANTS.BYTES_PER_FRAME);
  for (let i = 0; i < WIRE_CONSTANTS.BYTES_PER_FRAME; i++) {
    const base = i << 3;
    let byteAcc = 0;
    for (let bit = 0; bit < 8; bit++) {
      byteAcc = (byteAcc << 1) | (pixels[base + bit] ? 1 : 0);
    }
    out[i] = byteAcc;
  }
  return out;
}

/**
 * Unpack a 512-byte MSB-first Uint8Array frame into 4096 binary ints (0 or 1).
 *
 * @param {Uint8Array} frame
 * @returns {Uint8Array}
 */
function unpackFrameToPixels(frame) {
  if (!(frame instanceof Uint8Array) || frame.byteLength !== WIRE_CONSTANTS.BYTES_PER_FRAME) {
    throw new Error(`frame must be a Uint8Array of length ${WIRE_CONSTANTS.BYTES_PER_FRAME}`);
  }
  const pixels = new Uint8Array(WIRE_CONSTANTS.PIXELS_PER_FRAME);
  for (let i = 0; i < WIRE_CONSTANTS.BYTES_PER_FRAME; i++) {
    const b = frame[i];
    const base = i << 3;
    pixels[base]     = (b >>> 7) & 1;
    pixels[base + 1] = (b >>> 6) & 1;
    pixels[base + 2] = (b >>> 5) & 1;
    pixels[base + 3] = (b >>> 4) & 1;
    pixels[base + 4] = (b >>> 3) & 1;
    pixels[base + 5] = (b >>> 2) & 1;
    pixels[base + 6] = (b >>> 1) & 1;
    pixels[base + 7] = b & 1;
  }
  return pixels;
}

// ----------------------------------------------------------------------------
// 4. Real-Time 1-Bit Ordered Bayer Dithering Engine
// ----------------------------------------------------------------------------

/**
 * Convert an RGBA pixel buffer of arbitrary aspect ratio (16:9, 4:3, 9:16, 1:1)
 * into a strictly 1-bit Bayer-dithered MSB-first packed bitmask (default 64x64 = 512 bytes)
 * and a strictly 2-color (#000000 / #FFFFFF) RGBA preview buffer.
 *
 * Incorporates all Wave 2 mandatory fixes:
 *   - Aspect-matched integer center-crop (reduces to 1:1 square for 64x64)
 *   - Symmetric bounded-tap box downsampling (0.00px spatial bias, <= 16 taps/px)
 *   - Center-weighted portrait ROI histogram metering (resists background lamps)
 *   - Anchor-preserving flat-frame-safe auto-levels (prevents dark/bright collapse to 50%)
 *   - Lightweight 4-neighbor local unsharp mask (crisp facial features in dim rooms)
 *   - Enhanced exposure curve gamma = 2^(-0.75 * e) & endpoint-preserving power S-curve
 *   - Strict Uint8ClampedArray / Uint8Array guards & NaN-safe autoLevelsState
 *
 * @param {Uint8ClampedArray|Uint8Array} rgba
 * @param {number} srcW
 * @param {number} srcH
 * @param {number} [outW=64]
 * @param {number} [outH=64]
 * @param {Object} [opts]
 * @returns {{
 *   bits: Uint8Array,
 *   rgba: Uint8ClampedArray | null,
 *   width: number,
 *   height: number,
 *   stats: {
 *     cropX: number,
 *     cropY: number,
 *     cropW: number,
 *     cropH: number,
 *     cropSize: number,
 *     pLow: number,
 *     pHigh: number,
 *     meanLuma: number,
 *     whiteRatio: number
 *   }
 * }}
 */
function ditherRGBAto1Bit(rgba, srcW, srcH, outW = 64, outH = 64, opts = {}) {
  const w = outW == null ? 64 : outW;
  const h = outH == null ? 64 : outH;

  if (!(rgba instanceof Uint8ClampedArray || rgba instanceof Uint8Array)) {
    throw new TypeError('ditherRGBAto1Bit: rgba must be a Uint8ClampedArray or Uint8Array');
  }
  if (!Number.isInteger(srcW) || srcW < 1 || !Number.isInteger(srcH) || srcH < 1) {
    throw new RangeError('ditherRGBAto1Bit: srcW and srcH must be positive integers');
  }
  if (!Number.isInteger(w) || w < 1 || !Number.isInteger(h) || h < 1) {
    throw new RangeError('ditherRGBAto1Bit: outW and outH must be positive integers');
  }
  if (rgba.length < srcW * srcH * 4) {
    throw new RangeError('ditherRGBAto1Bit: rgba buffer too small for srcW * srcH * 4');
  }

  const cfg = opts || {};
  const mirror = cfg.mirror !== false;
  const rawExp = Number(cfg.exposure);
  const exposure = Number.isFinite(rawExp) ? Math.max(-2, Math.min(2, rawExp)) : 0;
  const isHighContrast = cfg.contrast === 'high' || cfg.highContrast === true;
  const contrastPow = isHighContrast ? 1.75 : 1.25;
  const use8 = cfg.matrix === 8 || cfg.matrix === '8x8' || cfg.matrix === 'bayer8' || cfg.ditherMode === 'bayer8';
  const autoLevels = cfg.autoLevels !== false;
  const lowPct = Number.isFinite(cfg.lowPct) ? Math.max(0, Math.min(0.25, cfg.lowPct)) : 0.02;
  const highPct = Number.isFinite(cfg.highPct) ? Math.max(0.75, Math.min(1, cfg.highPct)) : 0.98;
  const minSpan = Number.isFinite(cfg.minSpan) && cfg.minSpan >= 1 ? cfg.minSpan : 48;
  const centerWeighted = cfg.centerWeighted !== false && w >= 8 && h >= 8;
  const doSharpen = cfg.sharpen !== false && w >= 3 && h >= 3;
  const sharpenAlpha = isHighContrast ? 0.55 : 0.35;

  const totalPixels = w * h;
  const byteLen = (totalPixels + 7) >>> 3;
  const bits = cfg.outBits || new Uint8Array(byteLen);
  if (!(bits instanceof Uint8Array) || bits.length < byteLen) {
    throw new RangeError('ditherRGBAto1Bit: outBits must be a Uint8Array of sufficient length');
  }

  const wantRgba = Boolean(cfg.outRgba) || cfg.previewRgba !== false;
  let outRgba = null;
  if (cfg.outRgba) {
    if (
      !(cfg.outRgba instanceof Uint8ClampedArray || cfg.outRgba instanceof Uint8Array) ||
      cfg.outRgba.length < totalPixels * 4
    ) {
      throw new RangeError('ditherRGBAto1Bit: outRgba buffer too small');
    }
    outRgba = cfg.outRgba;
  } else if (wantRgba) {
    outRgba = new Uint8ClampedArray(totalPixels * 4);
  }

  const luma =
    cfg.lumaScratch && cfg.lumaScratch.length >= totalPixels
      ? cfg.lumaScratch
      : new Float32Array(totalPixels);
  const hist =
    cfg.histScratch && cfg.histScratch.length >= 256
      ? cfg.histScratch
      : new Uint32Array(256);
  hist.fill(0);

  // Stage 1: Aspect-matched integer center-crop (reduces to 1:1 square when w === h)
  let cropW;
  let cropH;
  if (srcW * h > srcH * w) {
    cropH = srcH;
    cropW = Math.min(srcW, Math.max(1, Math.round((srcH * w) / h)));
  } else if (srcW * h < srcH * w) {
    cropW = srcW;
    cropH = Math.min(srcH, Math.max(1, Math.round((srcW * h) / w)));
  } else {
    cropW = srcW;
    cropH = srcH;
  }
  const cropX = Math.floor((srcW - cropW) / 2);
  const cropY = Math.floor((srcH - cropH) / 2);
  const cropSize = cropW < cropH ? cropW : cropH;

  // Stage 1 & 2: Symmetric bounded-tap box downsample + Rec. 709 luma + center-weighted hist
  const roiX0 = Math.floor(w * 0.2);
  const roiX1 = Math.ceil(w * 0.8);
  const roiY0 = Math.floor(h * 0.15);
  const roiY1 = Math.ceil(h * 0.85);
  const edgeX0 = Math.floor(w * 0.08);
  const edgeX1 = w - edgeX0;
  const edgeY0 = Math.floor(h * 0.08);
  const edgeY1 = h - edgeY0;
  let totalWeight = 0;
  let lumaSum = 0;

  for (let y = 0; y < h; y++) {
    const sy0 = cropY + Math.floor((y * cropH) / h);
    let sy1 = cropY + Math.floor(((y + 1) * cropH) / h);
    if (sy1 <= sy0) sy1 = sy0 + 1;
    if (sy1 > cropY + cropH) sy1 = cropY + cropH;
    const dy = sy1 - sy0;
    const nY = dy <= 4 ? dy : 4;
    const denomY = nY > 1 ? nY - 1 : 1;
    const inRoiY = centerWeighted && y >= roiY0 && y < roiY1;
    const rowBase = y * w;

    for (let x = 0; x < w; x++) {
      const mx = mirror ? w - 1 - x : x;
      const sx0 = cropX + Math.floor((mx * cropW) / w);
      let sx1 = cropX + Math.floor(((mx + 1) * cropW) / w);
      if (sx1 <= sx0) sx1 = sx0 + 1;
      if (sx1 > cropX + cropW) sx1 = cropX + cropW;
      const dx = sx1 - sx0;
      const nX = dx <= 4 ? dx : 4;
      const denomX = nX > 1 ? nX - 1 : 1;

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      const count = nY * nX;

      for (let iy = 0; iy < nY; iy++) {
        const sy = sy0 + (nY === dy ? iy : Math.round((iy * (dy - 1)) / denomY));
        const srcRow = sy * srcW;
        for (let ix = 0; ix < nX; ix++) {
          const sx = sx0 + (nX === dx ? ix : Math.round((ix * (dx - 1)) / denomX));
          const off = (srcRow + sx) * 4;
          const a = rgba[off + 3];
          if (a === 255) {
            sumR += rgba[off];
            sumG += rgba[off + 1];
            sumB += rgba[off + 2];
          } else if (a > 0) {
            const af = a / 255;
            sumR += rgba[off] * af;
            sumG += rgba[off + 1] * af;
            sumB += rgba[off + 2] * af;
          }
        }
      }

      const yVal = (13933 * sumR + 46871 * sumG + 4732 * sumB) / (65536 * count);
      luma[rowBase + x] = yVal;
      lumaSum += yVal;

      let bin = (yVal + 0.5) | 0;
      if (bin < 0) bin = 0;
      else if (bin > 255) bin = 255;

      let weight = 1;
      if (centerWeighted) {
        if (y < edgeY0 || y >= edgeY1 || x < edgeX0 || x >= edgeX1) {
          weight = 0;
        } else if (inRoiY && x >= roiX0 && x < roiX1) {
          weight = 4;
        }
      }
      if (weight > 0) {
        hist[bin] += weight;
        totalWeight += weight;
      }
    }
  }

  // Stage 3: Anchor-preserving flat-frame-safe percentile auto-levels
  let lo = 0;
  let hi = 255;
  if (autoLevels) {
    const lowTarget = Math.floor(totalWeight * lowPct);
    const highTarget = Math.max(1, Math.ceil(totalWeight * highPct));
    let acc = 0;
    let foundLo = false;
    let rawLo = 0;
    let rawHi = 255;

    for (let b = 0; b < 256; b++) {
      acc += hist[b];
      if (!foundLo && acc > lowTarget) {
        rawLo = b;
        foundLo = true;
      }
      if (foundLo && acc >= highTarget) {
        rawHi = b;
        break;
      }
    }

    const rawSpan = Math.max(0, rawHi - rawLo);
    const blend = rawSpan >= minSpan ? 1 : rawSpan / minSpan;
    lo = blend * rawLo;
    hi = 255 - blend * (255 - rawHi);

    if (cfg.autoLevelsState && typeof cfg.autoLevelsState === 'object') {
      const st = cfg.autoLevelsState;
      const alpha = Number.isFinite(st.alpha) ? Math.max(0.05, Math.min(1, st.alpha)) : 0.25;
      if (
        !Number.isFinite(st.pLow) ||
        !Number.isFinite(st.pHigh) ||
        st.pHigh <= st.pLow
      ) {
        st.pLow = lo;
        st.pHigh = hi;
      } else {
        st.pLow += alpha * (lo - st.pLow);
        st.pHigh += alpha * (hi - st.pHigh);
      }
      lo = st.pLow;
      hi = st.pHigh;
    }
  }

  const spanSafe = Number.isFinite(hi - lo) && hi - lo >= 1 ? hi - lo : 255;
  const loSafe = Number.isFinite(lo) ? lo : 0;
  const invSpan = 1 / spanSafe;

  // Normalize luma in-place to u in [0, 1] for Stage 3.5 sharpening & Stage 4 tone curve
  for (let p = 0; p < totalPixels; p++) {
    let u = (luma[p] - loSafe) * invSpan;
    if (u <= 0) u = 0;
    else if (u >= 1) u = 1;
    luma[p] = u;
  }

  // Stage 3.5: Lightweight 4-neighbor unsharp mask (zero effect on flat colors & linear ramps)
  let toneSrc = luma;
  if (doSharpen) {
    const sharp = (cfg.sharpScratch && cfg.sharpScratch.length >= totalPixels) ? cfg.sharpScratch : new Float32Array(totalPixels);
    for (let y = 0; y < h; y++) {
      const rowBase = y * w;
      const isEdgeY = y === 0 || y === h - 1;
      const yUp = (y > 0 ? y - 1 : 0) * w;
      const yDn = (y + 1 < h ? y + 1 : h - 1) * w;
      for (let x = 0; x < w; x++) {
        const idx = rowBase + x;
        const c = luma[idx];
        if (isEdgeY || x === 0 || x === w - 1) {
          sharp[idx] = c;
          continue;
        }
        const avg = 0.25 * (luma[yUp + x] + luma[yDn + x] + luma[rowBase + x - 1] + luma[rowBase + x + 1]);
        let s = c + sharpenAlpha * (c - avg);
        if (s <= 0) s = 0;
        else if (s >= 1) s = 1;
        sharp[idx] = s;
      }
    }
    toneSrc = sharp;
  }

  // Stage 4, 5 & 6: Exposure + Power S-Curve Contrast + Ordered Bayer + MSB-First Packing
  const hasExposure = exposure !== 0;
  const gamma = hasExposure ? Math.pow(2, -0.75 * exposure) : 1;
  const lut = use8 ? BAYER_8X8_NORM : BAYER_4X4_NORM;
  const mask = use8 ? 7 : 3;
  const shift = use8 ? 3 : 2;

  let whiteCount = 0;
  if ((w & 7) === 0) {
    let byteIdx = 0;
    let rgbaIdx = 0;
    for (let y = 0; y < h; y++) {
      const rowBase = y * w;
      const bayerRow = (y & mask) << shift;
      for (let x = 0; x < w; x += 8) {
        let byteAcc = 0;
        for (let k = 0; k < 8; k++) {
          const px = x + k;
          let u = toneSrc[rowBase + px];
          if (hasExposure && u > 0 && u < 1) {
            u = Math.pow(u, gamma);
          }

          let uc;
          if (u <= 0) {
            uc = 0;
          } else if (u >= 1) {
            uc = 1;
          } else if (u < 0.5) {
            uc = 0.5 * Math.pow(2 * u, contrastPow);
          } else {
            uc = 1 - 0.5 * Math.pow(2 * (1 - u), contrastPow);
          }

          let bit;
          if (uc <= 0) bit = 0;
          else if (uc >= 1) bit = 1;
          else bit = uc > lut[bayerRow | (px & mask)] ? 1 : 0;

          byteAcc = (byteAcc << 1) | bit;
          whiteCount += bit;

          if (outRgba) {
            const v = bit ? 255 : 0;
            outRgba[rgbaIdx] = v;
            outRgba[rgbaIdx + 1] = v;
            outRgba[rgbaIdx + 2] = v;
            outRgba[rgbaIdx + 3] = 255;
            rgbaIdx += 4;
          }
        }
        bits[byteIdx++] = byteAcc;
      }
    }
  } else {
    bits.fill(0, 0, byteLen);
    let rgbaIdx = 0;
    for (let y = 0; y < h; y++) {
      const rowBase = y * w;
      const bayerRow = (y & mask) << shift;
      for (let x = 0; x < w; x++) {
        const p = rowBase + x;
        let u = toneSrc[p];
        if (hasExposure && u > 0 && u < 1) {
          u = Math.pow(u, gamma);
        }

        let uc;
        if (u <= 0) {
          uc = 0;
        } else if (u >= 1) {
          uc = 1;
        } else if (u < 0.5) {
          uc = 0.5 * Math.pow(2 * u, contrastPow);
        } else {
          uc = 1 - 0.5 * Math.pow(2 * (1 - u), contrastPow);
        }

        let bit;
        if (uc <= 0) bit = 0;
        else if (uc >= 1) bit = 1;
        else bit = uc > lut[bayerRow | (x & mask)] ? 1 : 0;

        if (bit) {
          bits[p >>> 3] |= 0x80 >>> (p & 7);
          whiteCount++;
        }
        if (outRgba) {
          const v = bit ? 255 : 0;
          outRgba[rgbaIdx] = v;
          outRgba[rgbaIdx + 1] = v;
          outRgba[rgbaIdx + 2] = v;
          outRgba[rgbaIdx + 3] = 255;
          rgbaIdx += 4;
        }
      }
    }
  }

  return {
    bits,
    rgba: outRgba,
    width: w,
    height: h,
    stats: {
      cropX,
      cropY,
      cropW,
      cropH,
      cropSize,
      pLow: loSafe,
      pHigh: loSafe + spanSafe,
      meanLuma: lumaSum / totalPixels,
      whiteRatio: whiteCount / totalPixels,
    },
  };
}

      return {
        WIRE_CONSTANTS: WIRE_CONSTANTS,
        BAYER_4X4: BAYER_4X4,
        BAYER_8X8: BAYER_8X8,
        bytesToBase64: bytesToBase64,
        base64ToBytes: base64ToBytes,
        validateAvatarLoop: validateAvatarLoop,
        sanitizeAvatarLoop: sanitizeAvatarLoop,
        encodeFramesToLoop: encodeFramesToLoop,
        decodeLoopToFrames: decodeLoopToFrames,
        packPixelsToFrame: packPixelsToFrame,
        unpackFrameToPixels: unpackFrameToPixels,
        ditherRGBAto1Bit: ditherRGBAto1Bit,
      };
    })();

    // ========================================================================
    // PART 2: RELIQUARY LOOP PLAYER
    // ========================================================================
    function createLoopPlayerModule(deps) {
      var externalDeps = deps || null;

      /* --- Normative Wire Constants (parity with avatar_loop.py) --- */
      var WIRE_VERSION = 1;
      var LOOP_W = 64;
      var LOOP_H = 64;
      var PIXELS_PER_FRAME = 4096;
      var BYTES_PER_FRAME = 512;
      var MIN_FRAMES = 6;
      var MAX_FRAMES = 24;
      var MIN_FPS = 4;
      var MAX_FPS = 8;
      var MAX_SERIALIZED_BYTES = 24576;
      var MAX_CACHE_ENTRIES = 64;

      /* --- Canonical 4x4 Bayer Matrix (matching board_art.js:1255) --- */
      var BAYER_4X4 = new Uint8Array([
         0,  8,  2, 10,
        12,  4, 14,  6,
         3, 11,  1,  9,
        15,  7, 13,  5
      ]);

      /* --- Endianness-Safe 32-bit RGBA Palette Constants --- */
      var IS_LITTLE_ENDIAN = (new Uint8Array(new Uint32Array([1]).buffer)[0] === 1);
      var PX_ABYSS   = IS_LITTLE_ENDIAN ? 0xFF000000 : 0x000000FF; // #000000, A=255
      var PX_STARK   = 0xFFFFFFFF;                                 // #FFFFFF, A=255
      var PX_ASH_MID = IS_LITTLE_ENDIAN ? 0xFF666666 : 0x666666FF; // #666666, A=255

      /* --- Static 8KB Byte-to-8-Pixel Lookup Table (MSB-first) --- */
      var BYTE_TO_U32 = new Uint32Array(256 * 8);
      (function initByteLut() {
        for (var b = 0; b < 256; b++) {
          var base = b << 3;
          for (var k = 0; k < 8; k++) {
            BYTE_TO_U32[base | k] = (b & (0x80 >>> k)) ? PX_STARK : PX_ABYSS;
          }
        }
      })();

      /* --- Static RFC 4648 Strict Base64 Decode LUT --- */
      var B64_LUT = new Int8Array(128);
      (function initB64Lut() {
        var i;
        for (i = 0; i < 128; i++) B64_LUT[i] = -1;
        for (i = 65; i <= 90; i++) B64_LUT[i] = i - 65;        // A-Z -> 0..25
        for (i = 97; i <= 122; i++) B64_LUT[i] = i - 97 + 26;  // a-z -> 26..51
        for (i = 48; i <= 57; i++) B64_LUT[i] = i - 48 + 52;   // 0-9 -> 52..61
        B64_LUT[43] = 62; // '+'
        B64_LUT[47] = 63; // '/'
      })();

      /* --- Frozen Zero-Allocation Preset Options (MF-2) --- */
      var RENDER_OPTS = Object.freeze({
        LIVE: Object.freeze({ veiled: false, reducedMotion: false }),
        REDUCED: Object.freeze({ veiled: false, reducedMotion: true }),
        CLAIMED: Object.freeze({ veiled: true, veilMode: "claimed", reducedMotion: false }),
        SHADE: Object.freeze({ veiled: true, veilMode: "shade", reducedMotion: false })
      });

      /* --- Module-Level Reusable Scratch Buffers (MF-1) --- */
      var _scratchU32 = new Uint32Array(PIXELS_PER_FRAME);
      var _scratchCanvas = null;
      var _scratchImageData = null;
      var _scratchImageU32 = null;

      /* --- Module-Level 4x4 Bayer Pattern Tiles & Per-Context Pattern Cache (MF-3) --- */
      var _bayerTileClaimed = null;
      var _bayerTileShade = null;
      var _ctxPatternCache = typeof WeakMap === "function" ? new WeakMap() : null;

      /* --- Two-Tier Cache State (MF-4) --- */
      var _weakPlayerCache = typeof WeakMap === "function" ? new WeakMap() : null;
      var _hashEntryCache = new Map();
      var _cacheStats = {
        hitsWeak: 0,
        hitsHash: 0,
        misses: 0,
        evictions: 0
      };

      /* --- Small Helpers --- */
      function snapInt(v) {
        var r = Math.round(v);
        return r === 0 ? 0 : r;
      }

      function isCanvasEnvAvailable() {
        return (
          (typeof document !== "undefined" && typeof document.createElement === "function") ||
          typeof OffscreenCanvas === "function"
        );
      }

      function makeCanvas(w, h) {
        if (typeof document !== "undefined" && typeof document.createElement === "function") {
          var c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          return c;
        }
        if (typeof OffscreenCanvas === "function") {
          return new OffscreenCanvas(w, h);
        }
        return null;
      }

      function ensureScratchImageData(ctx2d) {
        if (_scratchImageData && _scratchImageU32) return true;
        if (!ctx2d || typeof ctx2d.createImageData !== "function") return false;
        _scratchImageData = ctx2d.createImageData(LOOP_W, LOOP_H);
        _scratchImageU32 = new Uint32Array(_scratchImageData.data.buffer);
        return true;
      }

      function makeBayerTileCanvas(threshold) {
        var c = makeCanvas(4, 4);
        if (!c) return null;
        var tctx = c.getContext("2d");
        if (!tctx || typeof tctx.createImageData !== "function") return null;
        var img = tctx.createImageData(4, 4);
        var u32 = new Uint32Array(img.data.buffer);
        for (var i = 0; i < 16; i++) {
          u32[i] = BAYER_4X4[i] < threshold ? PX_ABYSS : 0x00000000;
        }
        tctx.putImageData(img, 0, 0);
        return c;
      }

      function getBayerPatternsForCtx(ctx) {
        if (!ctx || typeof ctx.createPattern !== "function") return null;
        if (_ctxPatternCache) {
          var hit = _ctxPatternCache.get(ctx);
          if (hit !== undefined) return hit;
        }
        if (!_bayerTileClaimed) _bayerTileClaimed = makeBayerTileCanvas(10); // 10/16 = 62.5% CLAIMED
        if (!_bayerTileShade) _bayerTileShade = makeBayerTileCanvas(4);      // 4/16  = 25.0% SHADE
        if (!_bayerTileClaimed || !_bayerTileShade) return null;
        var pClaimed = null;
        var pShade = null;
        try {
          pClaimed = ctx.createPattern(_bayerTileClaimed, "repeat");
          pShade = ctx.createPattern(_bayerTileShade, "repeat");
        } catch (_) {
          pClaimed = null;
          pShade = null;
        }
        var pair = (pClaimed && pShade) ? { claimed: pClaimed, shade: pShade } : null;
        if (_ctxPatternCache) _ctxPatternCache.set(ctx, pair);
        return pair;
      }

      /* --- Strict Wire Validation & Single-Pass Canonical RFC 4648 Base64 Decode --- */
      function decodeCanonicalBase64Strict(bits, expectedBytes) {
        if (typeof bits !== "string") return null;
        var len = bits.length;
        var expectedB64Len = Math.ceil(expectedBytes / 3) * 4;
        if (len === 0 || len !== expectedB64Len || (len & 3) !== 0) return null;

        var mod = expectedBytes % 3;
        var padCount = mod === 0 ? 0 : (3 - mod);
        if (padCount === 1) {
          if (bits.charCodeAt(len - 1) !== 61 || bits.charCodeAt(len - 2) === 61) return null;
        } else if (padCount === 2) {
          if (bits.charCodeAt(len - 1) !== 61 || bits.charCodeAt(len - 2) !== 61) return null;
        } else {
          if (bits.charCodeAt(len - 1) === 61) return null;
        }

        var out = new Uint8Array(expectedBytes);
        var fullGroups = (len >> 2) - (padCount > 0 ? 1 : 0);
        var bi = 0;
        var oi = 0;
        var c0, c1, c2, c3, v0, v1, v2, v3;

        for (var g = 0; g < fullGroups; g++) {
          c0 = bits.charCodeAt(bi);
          c1 = bits.charCodeAt(bi + 1);
          c2 = bits.charCodeAt(bi + 2);
          c3 = bits.charCodeAt(bi + 3);
          bi += 4;
          if ((c0 | c1 | c2 | c3) >= 128) return null;
          v0 = B64_LUT[c0];
          v1 = B64_LUT[c1];
          v2 = B64_LUT[c2];
          v3 = B64_LUT[c3];
          if ((v0 | v1 | v2 | v3) < 0) return null;
          out[oi]     = (v0 << 2) | (v1 >>> 4);
          out[oi + 1] = ((v1 & 0x0F) << 4) | (v2 >>> 2);
          out[oi + 2] = ((v2 & 0x03) << 6) | v3;
          oi += 3;
        }

        if (padCount === 1) {
          c0 = bits.charCodeAt(bi);
          c1 = bits.charCodeAt(bi + 1);
          c2 = bits.charCodeAt(bi + 2);
          if ((c0 | c1 | c2) >= 128) return null;
          v0 = B64_LUT[c0];
          v1 = B64_LUT[c1];
          v2 = B64_LUT[c2];
          if ((v0 | v1 | v2) < 0) return null;
          if ((v2 & 0x03) !== 0) return null; // Reject non-canonical trailing bits
          out[oi]     = (v0 << 2) | (v1 >>> 4);
          out[oi + 1] = ((v1 & 0x0F) << 4) | (v2 >>> 2);
        } else if (padCount === 2) {
          c0 = bits.charCodeAt(bi);
          c1 = bits.charCodeAt(bi + 1);
          if ((c0 | c1) >= 128) return null;
          v0 = B64_LUT[c0];
          v1 = B64_LUT[c1];
          if ((v0 | v1) < 0) return null;
          if ((v1 & 0x0F) !== 0) return null; // Reject non-canonical trailing bits
          out[oi] = (v0 << 2) | (v1 >>> 4);
        }

        return out;
      }

      function validateAndDecodeLoop(avatarLoop) {
        if (!avatarLoop || typeof avatarLoop !== "object" || Array.isArray(avatarLoop)) {
          return null;
        }

        var canonical = avatarLoop;
        if (externalDeps && typeof externalDeps.sanitizeAvatarLoop === "function") {
          canonical = externalDeps.sanitizeAvatarLoop(avatarLoop);
          if (!canonical) return null;
        } else {
          // Strict 6-key check matching 06_wire_codec_spec.md
          var keys = Object.keys(avatarLoop);
          if (keys.length !== 6) return null;
          if (
            avatarLoop.v !== WIRE_VERSION ||
            avatarLoop.w !== LOOP_W ||
            avatarLoop.h !== LOOP_H ||
            !Number.isInteger(avatarLoop.fps) ||
            avatarLoop.fps < MIN_FPS ||
            avatarLoop.fps > MAX_FPS ||
            !Number.isInteger(avatarLoop.frames) ||
            avatarLoop.frames < MIN_FRAMES ||
            avatarLoop.frames > MAX_FRAMES ||
            typeof avatarLoop.bits !== "string"
          ) {
            return null;
          }
          var overhead = avatarLoop.frames < 10 ? 50 : 51;
          if (avatarLoop.bits.length + overhead > MAX_SERIALIZED_BYTES) return null;
        }

        var expectedBytes = canonical.frames * BYTES_PER_FRAME;
        var rawBytes = decodeCanonicalBase64Strict(canonical.bits, expectedBytes);
        if (!rawBytes || rawBytes.length !== expectedBytes) return null;

        return {
          v: WIRE_VERSION,
          w: LOOP_W,
          h: LOOP_H,
          fps: canonical.fps,
          frames: canonical.frames,
          bits: canonical.bits,
          rawBytes: rawBytes
        };
      }

      /* --- Dual 32-bit FNV-1a Content Fingerprint (Zero Allocations) --- */
      function hashBitsKey(v, fps, frames, bits) {
        var h1 = 0x811c9dc5;
        var h2 = 0x01000193;
        var len = bits.length;
        for (var i = 0; i < len; i++) {
          var c = bits.charCodeAt(i);
          h1 = Math.imul(h1 ^ c, 0x01000193);
          h2 = Math.imul(h2 ^ ((c + i) & 0xFFFF), 0x85ebca6b);
        }
        return (
          v + ":" + fps + ":" + frames + ":" + len + ":" +
          (h1 >>> 0).toString(36) + ":" + (h2 >>> 0).toString(36)
        );
      }

      /* --- Unrolled 8-Pixel-at-a-Time Frame Bitmask Decoder --- */
      function decodeFrameBitsIntoU32(rawBytes, frameByteOffset, dstU32) {
        for (var bi = 0; bi < BYTES_PER_FRAME; bi++) {
          var lutOff = rawBytes[frameByteOffset + bi] << 3;
          var dstOff = bi << 3;
          dstU32[dstOff]     = BYTE_TO_U32[lutOff];
          dstU32[dstOff + 1] = BYTE_TO_U32[lutOff + 1];
          dstU32[dstOff + 2] = BYTE_TO_U32[lutOff + 2];
          dstU32[dstOff + 3] = BYTE_TO_U32[lutOff + 3];
          dstU32[dstOff + 4] = BYTE_TO_U32[lutOff + 4];
          dstU32[dstOff + 5] = BYTE_TO_U32[lutOff + 5];
          dstU32[dstOff + 6] = BYTE_TO_U32[lutOff + 6];
          dstU32[dstOff + 7] = BYTE_TO_U32[lutOff + 7];
        }
      }

      /* --- MF-1: Decode All Frames ONCE into Single Sprite-Strip Atlas or Contiguous Node Buffer --- */
      function decodeLoopSurfaces(rawBytes, frameCount) {
        var atlasCanvas = null;
        var pixelFrames = null;

        if (isCanvasEnvAvailable()) {
          var strip = makeCanvas(frameCount * LOOP_W, LOOP_H);
          if (strip) {
            var sctx = strip.getContext("2d");
            if (sctx && ensureScratchImageData(sctx)) {
              sctx.imageSmoothingEnabled = false;
              for (var f = 0; f < frameCount; f++) {
                decodeFrameBitsIntoU32(rawBytes, f * BYTES_PER_FRAME, _scratchImageU32);
                sctx.putImageData(_scratchImageData, f * LOOP_W, 0);
              }
              atlasCanvas = strip;
            }
          }
        }

        // Headless Node / non-Canvas2D fallback: single contiguous ArrayBuffer
        if (!atlasCanvas) {
          var frameByteSize = PIXELS_PER_FRAME * 4;
          var backing = new ArrayBuffer(frameCount * frameByteSize);
          pixelFrames = new Array(frameCount);
          for (var nf = 0; nf < frameCount; nf++) {
            var byteOff = nf * frameByteSize;
            var u32View = new Uint32Array(backing, byteOff, PIXELS_PER_FRAME);
            decodeFrameBitsIntoU32(rawBytes, nf * BYTES_PER_FRAME, u32View);
            pixelFrames[nf] = {
              width: LOOP_W,
              height: LOOP_H,
              data: new Uint8ClampedArray(backing, byteOff, frameByteSize),
              _isPixelSurface: true
            };
          }
        }

        // Keep only 512 bytes of frame 0 for lazy veiled surface baking
        var frame0Bits = new Uint8Array(BYTES_PER_FRAME);
        frame0Bits.set(rawBytes.subarray(0, BYTES_PER_FRAME));

        return {
          atlasCanvas: atlasCanvas,
          pixelFrames: pixelFrames,
          frame0Bits: frame0Bits
        };
      }

      /* --- Lazy Pre-Baked Frame-0 Surfaces (MF-3) --- */
      function buildCanvas64FromU32(u32Pixels) {
        var c = makeCanvas(LOOP_W, LOOP_H);
        if (!c) return null;
        var cctx = c.getContext("2d");
        if (!cctx || !ensureScratchImageData(cctx)) return null;
        cctx.imageSmoothingEnabled = false;
        _scratchImageU32.set(u32Pixels);
        cctx.putImageData(_scratchImageData, 0, 0);
        return c;
      }

      function buildPixelSurface64FromU32(u32Pixels) {
        var copy = new Uint8ClampedArray(PIXELS_PER_FRAME * 4);
        new Uint32Array(copy.buffer).set(u32Pixels);
        return {
          width: LOOP_W,
          height: LOOP_H,
          data: copy,
          _isPixelSurface: true
        };
      }

      function fillFrame0U32(frame0Bits, threshold, fgColorU32, dstU32) {
        for (var y = 0; y < LOOP_H; y++) {
          var rowBayer = (y & 3) << 2;
          var rowPix = y << 6;
          var rowByte = y << 3;
          for (var x = 0; x < LOOP_W; x++) {
            if (threshold > 0 && BAYER_4X4[rowBayer | (x & 3)] < threshold) {
              dstU32[rowPix | x] = PX_ABYSS;
            } else {
              var b = frame0Bits[rowByte | (x >> 3)];
              dstU32[rowPix | x] = (b & (0x80 >>> (x & 7))) ? fgColorU32 : PX_ABYSS;
            }
          }
        }
      }

      // Shade base (unshrouded #666666/#000000) for pairing with destination-space CanvasPattern (MF-3)
      function getOrBakeShadeBaseCanvas(entry) {
        if (entry.shadeBaseCanvas) return entry.shadeBaseCanvas;
        fillFrame0U32(entry.frame0Bits, 0, PX_ASH_MID, _scratchU32);
        entry.shadeBaseCanvas = buildCanvas64FromU32(_scratchU32);
        return entry.shadeBaseCanvas;
      }

      // Pre-baked 64x64 veiled surfaces (used for headless/mock ctx fallback & getFrameSurface)
      function getOrBakeVeiledClaimedSurface(entry) {
        if (entry.veiledClaimedSurface) return entry.veiledClaimedSurface;
        fillFrame0U32(entry.frame0Bits, 10, PX_STARK, _scratchU32);
        entry.veiledClaimedSurface = entry.atlasCanvas
          ? buildCanvas64FromU32(_scratchU32)
          : buildPixelSurface64FromU32(_scratchU32);
        return entry.veiledClaimedSurface;
      }

      function getOrBakeVeiledShadeSurface(entry) {
        if (entry.veiledShadeSurface) return entry.veiledShadeSurface;
        fillFrame0U32(entry.frame0Bits, 4, PX_ASH_MID, _scratchU32);
        entry.veiledShadeSurface = entry.atlasCanvas
          ? buildCanvas64FromU32(_scratchU32)
          : buildPixelSurface64FromU32(_scratchU32);
        return entry.veiledShadeSurface;
      }

      /* --- Live OS prefers-reduced-motion tracker (OBS-1 / A11Y-05, zero per-frame alloc) --- */
      var _sysReducedMotion = false;
      var _rmMql = (typeof window !== "undefined" && typeof window.matchMedia === "function")
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
      if (_rmMql) {
        _sysReducedMotion = Boolean(_rmMql.matches);
        var _onRmChange = function (e) { _sysReducedMotion = Boolean(e && e.matches); };
        if (typeof _rmMql.addEventListener === "function") _rmMql.addEventListener("change", _onRmChange);
        else if (typeof _rmMql.addListener === "function") _rmMql.addListener(_onRmChange);
      }
      function isReducedMotion() {
        return _sysReducedMotion;
      }

      /* --- Zero-Allocation Frame Index Resolver (MF-5 overflow-safe) --- */
      function resolveFrameIndexInternal(entry, nowMs, opts) {
        var fc = entry.frameCount;
        var useReduced = (opts != null && typeof opts.reducedMotion === "boolean")
          ? opts.reducedMotion
          : _sysReducedMotion;
        if ((opts != null && opts.veiled === true) || useReduced) return 0;
        if (opts != null) {
          if (opts.paused === true) {
            if (typeof opts.frameIndex === "number" && Number.isFinite(opts.frameIndex)) {
              var pf = Math.floor(opts.frameIndex) % fc;
              return pf < 0 ? pf + fc : pf;
            }
            return 0;
          }
          if (typeof opts.frameIndex === "number" && Number.isFinite(opts.frameIndex)) {
            var ef = Math.floor(opts.frameIndex) % fc;
            return ef < 0 ? ef + fc : ef;
          }
        }
        var t = (typeof nowMs === "number" && Number.isFinite(nowMs)) ? nowMs : 0;
        if (opts != null) {
          if (typeof opts.startMs === "number" && Number.isFinite(opts.startMs)) t -= opts.startMs;
          if (typeof opts.phaseOffsetMs === "number" && Number.isFinite(opts.phaseOffsetMs)) t += opts.phaseOffsetMs;
        }
        if (!Number.isFinite(t)) return 0;
        var raw = Math.floor((t * entry.fps) / 1000);
        if (!Number.isFinite(raw)) return 0;
        var idx = raw % fc;
        return idx < 0 ? idx + fc : idx;
      }

      /* --- Build Player Handle Around Cached Entry --- */
      function buildPlayerHandle(entry) {
        var disposed = false;

        function getFrameIndex(nowMs, opts) {
          if (disposed) return 0;
          return resolveFrameIndexInternal(entry, nowMs, opts);
        }

        function renderFrame(ctx, dx, dy, dw, dh, nowMs, opts) {
          if (disposed) return false;
          if (!ctx || typeof ctx.drawImage !== "function") return false;
          if (
            !Number.isFinite(dx) ||
            !Number.isFinite(dy) ||
            !Number.isFinite(dw) ||
            !Number.isFinite(dh)
          ) {
            return false;
          }
          var iw = snapInt(dw);
          var ih = snapInt(dh);
          if (!(iw > 0 && ih > 0)) return false;
          var ix = snapInt(dx);
          var iy = snapInt(dy);

          var veiled = (opts != null && opts.veiled === true);
          var isShade = veiled && opts.veilMode === "shade";

          var prevSmooth = ctx.imageSmoothingEnabled;
          var changedSmooth = (prevSmooth !== false);
          var prevAlpha = ctx.globalAlpha;
          var changedAlpha = (typeof prevAlpha === "number" && prevAlpha !== 1);
          var prevFill = null;
          var changedFill = false;

          try {
            if (changedSmooth) ctx.imageSmoothingEnabled = false;
            if (changedAlpha) ctx.globalAlpha = 1;

            if (entry.atlasCanvas) {
              if (veiled) {
                var patterns = getBayerPatternsForCtx(ctx);
                if (patterns && typeof ctx.fillRect === "function") {
                  // MF-3: Zero-moire destination-space 1-call CanvasPattern veil
                  if (isShade) {
                    var shadeBase = getOrBakeShadeBaseCanvas(entry);
                    if (!shadeBase) return false;
                    ctx.drawImage(shadeBase, ix, iy, iw, ih);
                  } else {
                    ctx.drawImage(entry.atlasCanvas, 0, 0, LOOP_W, LOOP_H, ix, iy, iw, ih);
                  }
                  prevFill = ctx.fillStyle;
                  changedFill = true;
                  ctx.fillStyle = isShade ? patterns.shade : patterns.claimed;
                  ctx.fillRect(ix, iy, iw, ih);
                } else {
                  // Mock ctx without createPattern: fall back to pre-baked 64x64 veiled surface
                  var vCanvas = isShade
                    ? getOrBakeVeiledShadeSurface(entry)
                    : getOrBakeVeiledClaimedSurface(entry);
                  if (!vCanvas) return false;
                  ctx.drawImage(vCanvas, ix, iy, iw, ih);
                }
              } else {
                var idx = resolveFrameIndexInternal(entry, nowMs, opts);
                ctx.drawImage(entry.atlasCanvas, idx * LOOP_W, 0, LOOP_W, LOOP_H, ix, iy, iw, ih);
              }
            } else {
              // Headless Node / PixelSurface64 fallback
              var surface;
              if (veiled) {
                surface = isShade
                  ? getOrBakeVeiledShadeSurface(entry)
                  : getOrBakeVeiledClaimedSurface(entry);
              } else {
                var nIdx = resolveFrameIndexInternal(entry, nowMs, opts);
                surface = entry.pixelFrames[nIdx];
              }
              if (!surface) return false;
              ctx.drawImage(surface, ix, iy, iw, ih);
            }
          } finally {
            if (changedFill) ctx.fillStyle = prevFill;
            if (changedAlpha) ctx.globalAlpha = prevAlpha;
            if (changedSmooth) ctx.imageSmoothingEnabled = prevSmooth;
          }
          return true;
        }

        function getFrameSurface(frameIdx, variant) {
          if (disposed) return null;
          // MF-6: Lock "claimed" and "shade" variants strictly to frame 0
          if (variant === "claimed") return getOrBakeVeiledClaimedSurface(entry);
          if (variant === "shade") return getOrBakeVeiledShadeSurface(entry);
          var raw = (typeof frameIdx === "number" && Number.isFinite(frameIdx))
            ? Math.floor(frameIdx)
            : 0;
          var idx = ((raw % entry.frameCount) + entry.frameCount) % entry.frameCount;
          if (entry.pixelFrames) {
            return entry.pixelFrames[idx];
          }
          // Lazily slice a 64x64 canvas from the horizontal sprite strip only on explicit inspection
          if (!entry.slicedFrames) entry.slicedFrames = new Array(entry.frameCount);
          if (!entry.slicedFrames[idx]) {
            var slice = makeCanvas(LOOP_W, LOOP_H);
            if (slice) {
              var sctx = slice.getContext("2d");
              if (sctx) {
                sctx.imageSmoothingEnabled = false;
                sctx.drawImage(entry.atlasCanvas, idx * LOOP_W, 0, LOOP_W, LOOP_H, 0, 0, LOOP_W, LOOP_H);
              }
              entry.slicedFrames[idx] = slice;
            }
          }
          return entry.slicedFrames[idx] || entry.atlasCanvas;
        }

        function dispose() {
          if (disposed) return;
          disposed = true;
          // Decrement refCount; only evict shared cache entry if caller explicitly disposes sole handle
          entry.refCount = Math.max(0, entry.refCount - 1);
          if (entry.refCount === 0 && _hashEntryCache.get(entry.cacheKey) === entry) {
            _hashEntryCache.delete(entry.cacheKey);
            if (entry.atlasCanvas && typeof entry.atlasCanvas.width === "number") {
              entry.atlasCanvas.width = 0;
              entry.atlasCanvas.height = 0;
            }
            if (entry.shadeBaseCanvas && typeof entry.shadeBaseCanvas.width === "number") {
              entry.shadeBaseCanvas.width = 0;
              entry.shadeBaseCanvas.height = 0;
            }
            if (entry.veiledClaimedSurface && typeof entry.veiledClaimedSurface.width === "number" && !entry.veiledClaimedSurface._isPixelSurface) {
              entry.veiledClaimedSurface.width = 0;
              entry.veiledClaimedSurface.height = 0;
            }
            if (entry.veiledShadeSurface && typeof entry.veiledShadeSurface.width === "number" && !entry.veiledShadeSurface._isPixelSurface) {
              entry.veiledShadeSurface.width = 0;
              entry.veiledShadeSurface.height = 0;
            }
            entry.atlasCanvas = null;
            entry.pixelFrames = null;
            entry.shadeBaseCanvas = null;
            entry.veiledClaimedSurface = null;
            entry.veiledShadeSurface = null;
            entry.slicedFrames = null;
          }
        }

        var player = Object.freeze({
          width: LOOP_W,
          height: LOOP_H,
          fps: entry.fps,
          frameCount: entry.frameCount,
          durationMs: (entry.frameCount * 1000) / entry.fps,
          cacheKey: entry.cacheKey,
          _bitsRef: entry.bits,
          _isDisposed: function () { return disposed; },
          renderFrame: renderFrame,
          getFrameIndex: getFrameIndex,
          resolveFrameIndex: getFrameIndex,
          getFrameSurface: getFrameSurface,
          dispose: dispose
        });

        return player;
      }

      /* --- Public: createLoopPlayer(avatarLoop) --- */
      function createLoopPlayer(avatarLoop) {
        if (!avatarLoop || typeof avatarLoop !== "object" || Array.isArray(avatarLoop)) {
          return null;
        }

        // Tier-1 WeakMap lookup with O(1) mutation guard (MF-4)
        if (_weakPlayerCache) {
          var weakHit = _weakPlayerCache.get(avatarLoop);
          if (weakHit) {
            if (
              !weakHit._isDisposed() &&
              weakHit._bitsRef === avatarLoop.bits &&
              weakHit.fps === avatarLoop.fps &&
              weakHit.frameCount === avatarLoop.frames &&
              avatarLoop.v === WIRE_VERSION &&
              avatarLoop.w === LOOP_W &&
              avatarLoop.h === LOOP_H
            ) {
              _cacheStats.hitsWeak++;
              return weakHit;
            }
            // Mutated or disposed object reference -> invalidate Tier-1 binding
            _weakPlayerCache.delete(avatarLoop);
          }
        }

        var parsed = validateAndDecodeLoop(avatarLoop);
        if (!parsed) return null;

        // Tier-2 Content-Hash LRU lookup with collision-safe linear probing (MF-4)
        var baseKey = hashBitsKey(parsed.v, parsed.fps, parsed.frames, parsed.bits);
        var probeKey = baseKey;
        var probeIdx = 0;
        var existing = null;

        while (_hashEntryCache.has(probeKey)) {
          var cand = _hashEntryCache.get(probeKey);
          if (
            cand.bits === parsed.bits &&
            cand.fps === parsed.fps &&
            cand.frameCount === parsed.frames
          ) {
            existing = cand;
            break;
          }
          probeIdx++;
          probeKey = baseKey + "#" + probeIdx;
        }

        if (existing) {
          // Promote to MRU
          _hashEntryCache.delete(probeKey);
          _hashEntryCache.set(probeKey, existing);
          _cacheStats.hitsHash++;
          if (_weakPlayerCache) _weakPlayerCache.set(avatarLoop, existing.player);
          return existing.player;
        }

        // Cold decode (Tier-2 miss)
        _cacheStats.misses++;
        if (_hashEntryCache.size >= MAX_CACHE_ENTRIES) {
          var oldestKey = _hashEntryCache.keys().next().value;
          if (oldestKey !== undefined) {
            _hashEntryCache.delete(oldestKey);
            _cacheStats.evictions++;
          }
        }

        var decoded = decodeLoopSurfaces(parsed.rawBytes, parsed.frames);
        var entry = {
          cacheKey: probeKey,
          bits: parsed.bits,
          fps: parsed.fps,
          frameCount: parsed.frames,
          atlasCanvas: decoded.atlasCanvas,
          pixelFrames: decoded.pixelFrames,
          frame0Bits: decoded.frame0Bits,
          shadeBaseCanvas: null,
          veiledClaimedSurface: null,
          veiledShadeSurface: null,
          slicedFrames: null,
          refCount: 1,
          player: null
        };

        entry.player = buildPlayerHandle(entry);
        _hashEntryCache.set(probeKey, entry);
        if (_weakPlayerCache) _weakPlayerCache.set(avatarLoop, entry.player);
        return entry.player;
      }

      /* --- Convenience One-Liner & Cache Diagnostics --- */
      function renderLoopFrame(ctx, avatarLoop, dx, dy, dw, dh, nowMs, opts) {
        var player = createLoopPlayer(avatarLoop);
        if (!player) return false;
        return player.renderFrame(ctx, dx, dy, dw, dh, nowMs, opts);
      }

      function clearPlayerCache() {
        _hashEntryCache.clear();
        if (typeof WeakMap === "function") {
          _weakPlayerCache = new WeakMap();
        }
        _cacheStats.hitsWeak = 0;
        _cacheStats.hitsHash = 0;
        _cacheStats.misses = 0;
        _cacheStats.evictions = 0;
      }

      function getPlayerCacheStats() {
        return {
          tier2Size: _hashEntryCache.size,
          tier2Max: MAX_CACHE_ENTRIES,
          hitsWeak: _cacheStats.hitsWeak,
          hitsHash: _cacheStats.hitsHash,
          misses: _cacheStats.misses,
          evictions: _cacheStats.evictions
        };
      }

      return {
        createLoopPlayer: createLoopPlayer,
        renderLoopFrame: renderLoopFrame,
        clearPlayerCache: clearPlayerCache,
        getPlayerCacheStats: getPlayerCacheStats,
        isReducedMotion: isReducedMotion,
        RENDER_OPTS: RENDER_OPTS
      };
    }

    var loopPlayer = createLoopPlayerModule({
      sanitizeAvatarLoop: codec.sanitizeAvatarLoop,
    });

    // ========================================================================
    // PART 3: CAMERA CAPTURE WIDGET
    // ========================================================================
    var captureWidget = (function (hostRoot, bundledDeps) {

  var MAX_JSON_BYTES = 24576;
  var FRAME_W = 64;
  var FRAME_H = 64;
  var FRAME_BYTES = 512; // 64 * 64 / 8
  var VIDEO_READY_TIMEOUT_MS = 5000;
  var REDUCED_PREVIEW_INTERVAL_MS = 167; // <= 6 fps under prefers-reduced-motion

  // WeakMap prevents leaking detached containers on re-mount (P2-2)
  var _containerHandles = typeof WeakMap === "function" ? new WeakMap() : null;

  // Ordered Bayer matrices for standalone fallback dithering
  var _BAYER_4X4 = new Uint8Array([
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ]);
  var _BAYER_8X8 = new Uint8Array([
     0, 32,  8, 40,  2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44,  4, 36, 14, 46,  6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
     3, 35, 11, 43,  1, 33,  9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47,  7, 39, 13, 45,  5, 37,
    63, 31, 55, 23, 61, 29, 53, 21
  ]);
  var _BAYER_4X4_NORM = new Float32Array(16);
  var _BAYER_8X8_NORM = new Float32Array(64);
  for (var _bi = 0; _bi < 16; _bi++) _BAYER_4X4_NORM[_bi] = (_BAYER_4X4[_bi] + 0.5) / 16;
  for (var _bj = 0; _bj < 64; _bj++) _BAYER_8X8_NORM[_bj] = (_BAYER_8X8[_bj] + 0.5) / 64;

  // Locked accessible error/fallback copy table (A11Y-08 & P1-4)
  var ERROR_CATALOG = Object.freeze({
    PERMISSION_DENIED: Object.freeze({
      code: "PERMISSION_DENIED",
      title: "CAMERA ACCESS DENIED",
      body: "Allow camera access in your browser's address bar and tap Retry, or continue right away with a classic portrait. No audio is ever recorded.",
      recoverable: true
    }),
    NO_CAMERA: Object.freeze({
      code: "NO_CAMERA",
      title: "NO CAMERA DETECTED",
      body: "No camera was found on this device. Choose a classic portrait to enter the room immediately.",
      recoverable: false
    }),
    CAMERA_BUSY: Object.freeze({
      code: "CAMERA_BUSY",
      title: "CAMERA IN USE",
      body: "Another app is currently using your camera. Close it and tap Retry, or use a classic portrait instead.",
      recoverable: true
    }),
    OVERCONSTRAINED: Object.freeze({
      code: "OVERCONSTRAINED",
      title: "CAMERA FORMAT UNSUPPORTED",
      body: "Your camera could not match the requested video format. Tap Retry or use a classic portrait.",
      recoverable: true
    }),
    INSECURE_CONTEXT: Object.freeze({
      code: "INSECURE_CONTEXT",
      title: "HTTPS REQUIRED",
      body: "Live camera capture requires a secure HTTPS connection. Continue with a classic portrait instead.",
      recoverable: false
    }),
    UNSUPPORTED_BROWSER: Object.freeze({
      code: "UNSUPPORTED_BROWSER",
      title: "CAMERA UNSUPPORTED",
      body: "This browser does not support live camera capture. Continue with a classic portrait instead.",
      recoverable: false
    }),
    STREAM_INTERRUPTED: Object.freeze({
      code: "STREAM_INTERRUPTED",
      title: "CAMERA DISCONNECTED",
      body: "The camera feed stopped unexpectedly. Tap Retry to reconnect, or use a classic portrait.",
      recoverable: true
    }),
    TAB_HIDDEN: Object.freeze({
      code: "TAB_HIDDEN",
      title: "CAMERA PAUSED",
      body: "Your camera stopped automatically when this tab was hidden. Tap Retry to resume, or use a classic portrait.",
      recoverable: true
    }),
    CAPTURE_TIMEOUT: Object.freeze({
      code: "CAPTURE_TIMEOUT",
      title: "CAPTURE TIMED OUT",
      body: "The 3-second recording did not finish in time. Tap Retry to try again, or use a classic portrait.",
      recoverable: true
    }),
    CAMERA_ABORTED: Object.freeze({
      code: "CAMERA_ABORTED",
      title: "CAMERA INTERRUPTED",
      body: "Camera startup was interrupted by the system. Tap Retry to reconnect, or use a classic portrait.",
      recoverable: true
    }),
    NO_VIDEO_TRACK: Object.freeze({
      code: "NO_VIDEO_TRACK",
      title: "NO VIDEO SIGNAL",
      body: "The camera stream returned no active video track. Tap Retry or continue with a classic portrait.",
      recoverable: true
    }),
    CAMERA_ERROR: Object.freeze({
      code: "CAMERA_ERROR",
      title: "CAMERA UNAVAILABLE",
      body: "Camera could not be started. Tap Retry or continue right away with a classic portrait. No audio is ever recorded.",
      recoverable: true
    })
  });

  var FALLBACK_COPY = Object.freeze({
    title: "CLASSIC PORTRAIT SELECTED",
    body: "Camera is off. Pick any classic 1-bit portrait below — you can open the camera again anytime."
  });

  function safeCall(fn) {
    if (typeof fn !== "function") return;
    var args = [];
    for (var i = 1; i < arguments.length; i++) args.push(arguments[i]);
    try {
      fn.apply(null, args);
    } catch (_err) {
      // Never allow host callback errors to abort cleanup or wedge FSM (P0-5)
    }
  }

  function clampInt(val, lo, hi, fallback) {
    var n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    var r = Math.round(n) | 0;
    if (r < lo) return lo;
    if (r > hi) return hi;
    return r;
  }

  function pad2(n) {
    var v = Math.max(0, n | 0);
    return v < 10 ? "0" + v : String(v);
  }

  function formatExposureText(exp) {
    return exp > 0 ? "+" + exp : String(exp);
  }

  // Fresh constraint builder per ladder attempt — strictly audio: false (P0-2)
  function buildConstraint(level) {
    if (level === 0) {
      return {
        audio: false,
        video: {
          facingMode: "user",
          width: { ideal: 320, max: 640 },
          height: { ideal: 320, max: 640 },
          frameRate: { ideal: 15, max: 30 }
        }
      };
    }
    if (level === 1) {
      return {
        audio: false,
        video: { facingMode: "user" }
      };
    }
    return {
      audio: false,
      video: true
    };
  }

  function normalizeMediaError(err) {
    if (err && typeof err.code === "string" && ERROR_CATALOG[err.code]) {
      return Object.assign({}, ERROR_CATALOG[err.code], {
        rawName: err.name || err.code,
        rawMessage: err.message || ""
      });
    }
    var name = err && err.name ? String(err.name) : "";
    var code = "CAMERA_ERROR";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      code = "PERMISSION_DENIED";
    } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      code = "NO_CAMERA";
    } else if (name === "NotReadableError" || name === "TrackStartError") {
      code = "CAMERA_BUSY";
    } else if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") {
      code = "OVERCONSTRAINED";
    } else if (name === "SecurityError") {
      code = "INSECURE_CONTEXT";
    } else if (name === "AbortError") {
      code = "CAMERA_ABORTED";
    } else if (name === "TypeError") {
      code = "UNSUPPORTED_BROWSER";
    }
    return Object.assign({}, ERROR_CATALOG[code], {
      rawName: name || "Error",
      rawMessage: (err && err.message) ? String(err.message) : ""
    });
  }

  function isOverconstrainedError(err) {
    if (!err) return false;
    var name = String(err.name || "");
    return name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError";
  }

  function encodeBytesBase64(bytes) {
    if (bundledDeps && typeof bundledDeps.bytesToBase64 === "function") {
      return bundledDeps.bytesToBase64(bytes);
    }
    var api = hostRoot && hostRoot.OLMCameraAvatar;
    if (api && typeof api.encodeBitsToBase64 === "function") {
      return api.encodeBitsToBase64(bytes);
    }
    if (typeof Buffer === "function" && typeof Buffer.from === "function") {
      return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
    }
    var chunks = [];
    var chunkSize = 0x8000;
    for (var i = 0; i < bytes.length; i += chunkSize) {
      var sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
      chunks.push(String.fromCharCode.apply(null, sub));
    }
    return btoa(chunks.join(""));
  }

  // Standalone fallback 1-bit Bayer ditherer (anchor-preserving auto-levels, S-curve, 0% gray)
  function fallbackDitherRGBAto1Bit(rgba, srcW, srcH, outW, outH, cfg) {
    var w = outW || FRAME_W;
    var h = outH || FRAME_H;
    var mirror = cfg.mirror !== false;
    var exp = clampInt(cfg.exposure, -2, 2, 0);
    var isHigh = cfg.contrast === "high" || cfg.highContrast === true;
    var use8 = cfg.matrix === 8 || cfg.matrix === "8x8" || cfg.matrix === "bayer8" || cfg.ditherMode === "bayer8";
    var totalPixels = w * h;
    var byteLen = (totalPixels + 7) >>> 3;
    var bits = cfg.outBits || new Uint8Array(byteLen);
    var outRgba = cfg.outRgba || (cfg.previewRgba ? new Uint8ClampedArray(totalPixels * 4) : null);
    var luma = (cfg.lumaScratch && cfg.lumaScratch.length >= totalPixels) ? cfg.lumaScratch : new Float32Array(totalPixels);
    var hist = (cfg.histScratch && cfg.histScratch.length >= 256) ? cfg.histScratch : new Uint32Array(256);
    hist.fill(0);

    var cropSize = srcW < srcH ? srcW : srcH;
    var cropX = (srcW - cropSize) >> 1;
    var cropY = (srcH - cropSize) >> 1;
    var step = Math.max(1, Math.floor(cropSize / (w * 4)));
    var totalWeight = 0;

    var roiX0 = Math.floor(w * 0.2);
    var roiX1 = Math.ceil(w * 0.8);
    var roiY0 = Math.floor(h * 0.15);
    var roiY1 = Math.ceil(h * 0.85);

    for (var y = 0; y < h; y++) {
      var sy0 = cropY + Math.floor((y * cropSize) / h);
      var sy1 = Math.min(cropY + cropSize, Math.max(sy0 + 1, cropY + Math.floor(((y + 1) * cropSize) / h)));
      var rowBase = y * w;
      var inRoiY = y >= roiY0 && y < roiY1;

      for (var x = 0; x < w; x++) {
        var mx = mirror ? (w - 1 - x) : x;
        var sx0 = cropX + Math.floor((mx * cropSize) / w);
        var sx1 = Math.min(cropX + cropSize, Math.max(sx0 + 1, cropX + Math.floor(((mx + 1) * cropSize) / w)));
        var sumR = 0, sumG = 0, sumB = 0, count = 0;
        for (var sy = sy0; sy < sy1; sy += step) {
          var srcRow = sy * srcW;
          for (var sx = sx0; sx < sx1; sx += step) {
            var off = (srcRow + sx) << 2;
            var a = rgba[off + 3];
            if (a === 255) {
              sumR += rgba[off];
              sumG += rgba[off + 1];
              sumB += rgba[off + 2];
            } else if (a > 0) {
              var af = a / 255;
              sumR += rgba[off] * af;
              sumG += rgba[off + 1] * af;
              sumB += rgba[off + 2] * af;
            }
            count++;
          }
        }
        var yVal = (13933 * sumR + 46871 * sumG + 4732 * sumB) / (65536 * (count || 1));
        luma[rowBase + x] = yVal;
        var bin = (yVal + 0.5) | 0;
        if (bin < 0) bin = 0;
        else if (bin > 255) bin = 255;
        var wt = (inRoiY && x >= roiX0 && x < roiX1) ? 4 : 1;
        hist[bin] += wt;
        totalWeight += wt;
      }
    }

    var lowTarget = Math.floor(totalWeight * 0.02);
    var highTarget = Math.max(1, Math.ceil(totalWeight * 0.98));
    var acc = 0, foundLo = false, rawLo = 0, rawHi = 255;
    for (var b = 0; b < 256; b++) {
      acc += hist[b];
      if (!foundLo && acc > lowTarget) {
        rawLo = b;
        foundLo = true;
      }
      if (foundLo && acc >= highTarget) {
        rawHi = b;
        break;
      }
    }
    var rawSpan = Math.max(0, rawHi - rawLo);
    var minSpan = 48;
    var blend = rawSpan >= minSpan ? 1 : (rawSpan / minSpan);
    var lo = blend * rawLo;
    var hi = 255 - blend * (255 - rawHi);
    var invSpan = 1 / Math.max(hi - lo, 1);

    var gamma = exp !== 0 ? Math.pow(2, -0.75 * exp) : 1;
    var kExp = isHigh ? 2.1 : 1.25;
    var lut = use8 ? _BAYER_8X8_NORM : _BAYER_4X4_NORM;
    var mask = use8 ? 7 : 3;
    var shift = use8 ? 3 : 2;

    var byteIdx = 0;
    var rgbaIdx = 0;
    for (var py = 0; py < h; py++) {
      var rBase = py * w;
      var bRow = (py & mask) << shift;
      for (var px = 0; px < w; px += 8) {
        var byteAcc = 0;
        for (var bitK = 0; bitK < 8; bitK++) {
          var cx = px + bitK;
          var u = (luma[rBase + cx] - lo) * invSpan;
          if (u <= 0) u = 0;
          else if (u >= 1) u = 1;
          else if (exp !== 0) u = Math.pow(u, gamma);

          var uc;
          if (u <= 0) uc = 0;
          else if (u >= 1) uc = 1;
          else if (u < 0.5) uc = 0.5 * Math.pow(2 * u, kExp);
          else uc = 1 - 0.5 * Math.pow(2 * (1 - u), kExp);

          var bit = uc <= 0 ? 0 : (uc >= 1 ? 1 : (uc > lut[bRow | (cx & mask)] ? 1 : 0));
          byteAcc = (byteAcc << 1) | bit;
          if (outRgba) {
            var v = bit ? 255 : 0;
            outRgba[rgbaIdx] = v;
            outRgba[rgbaIdx + 1] = v;
            outRgba[rgbaIdx + 2] = v;
            outRgba[rgbaIdx + 3] = 255;
            rgbaIdx += 4;
          }
        }
        bits[byteIdx++] = byteAcc;
      }
    }
    return { bits: bits, rgba: outRgba, width: w, height: h };
  }

  function resolveDitherFn(opts) {
    if (opts && typeof opts.ditherRGBAto1Bit === "function") return opts.ditherRGBAto1Bit;
    if (bundledDeps && typeof bundledDeps.ditherRGBAto1Bit === "function") return bundledDeps.ditherRGBAto1Bit;
    var api = hostRoot && hostRoot.OLMCameraAvatar;
    if (api && typeof api.ditherRGBAto1Bit === "function") return api.ditherRGBAto1Bit;
    return fallbackDitherRGBAto1Bit;
  }

  function resolveLoopPlayerFactory(opts) {
    if (opts && typeof opts.createLoopPlayer === "function") return opts.createLoopPlayer;
    if (bundledDeps && typeof bundledDeps.createLoopPlayer === "function") return bundledDeps.createLoopPlayer;
    var api = hostRoot && hostRoot.OLMCameraAvatar;
    if (api && typeof api.createLoopPlayer === "function") return api.createLoopPlayer;
    return null;
  }

  function drawBitsToCanvas(ctx, bits, frameIdx, outRgba, imageData) {
    var base = frameIdx * FRAME_BYTES;
    var dst = outRgba;
    var p = 0;
    for (var i = 0; i < FRAME_BYTES; i++) {
      var b = bits[base + i];
      for (var k = 7; k >= 0; k--) {
        var v = ((b >>> k) & 1) ? 255 : 0;
        dst[p] = v;
        dst[p + 1] = v;
        dst[p + 2] = v;
        dst[p + 3] = 255;
        p += 4;
      }
    }
    ctx.imageSmoothingEnabled = false;
    ctx.putImageData(imageData, 0, 0);
  }

  // Draws crisp 1-bit Art Deco reticle placeholder on 64x64 viewfinder canvas
  function drawIdleReticle(ctx) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, FRAME_W, FRAME_H);

    // Subtle 1-bit outer corner brackets
    ctx.fillStyle = "#FFFFFF";
    // Top-left
    ctx.fillRect(6, 6, 10, 1);
    ctx.fillRect(6, 6, 1, 10);
    // Top-right
    ctx.fillRect(48, 6, 10, 1);
    ctx.fillRect(57, 6, 1, 10);
    // Bottom-left
    ctx.fillRect(6, 57, 10, 1);
    ctx.fillRect(6, 48, 1, 10);
    // Bottom-right
    ctx.fillRect(48, 57, 10, 1);
    ctx.fillRect(57, 48, 1, 10);

    // Minimal geometric silhouette reticle in center (strictly #000000 / #FFFFFF)
    ctx.fillRect(26, 16, 12, 1);
    ctx.fillRect(25, 17, 1, 13);
    ctx.fillRect(38, 17, 1, 13);
    ctx.fillRect(26, 30, 12, 1);
    // Shoulders arch
    ctx.fillRect(20, 35, 24, 1);
    ctx.fillRect(18, 36, 2, 1);
    ctx.fillRect(44, 36, 2, 1);
    ctx.fillRect(17, 37, 1, 12);
    ctx.fillRect(46, 37, 1, 12);
    ctx.fillRect(17, 49, 30, 1);

    // Center cross-hair pip
    ctx.fillRect(31, 23, 2, 2);
    ctx.restore();
  }

  function isElementLike(node) {
    return Boolean(node && typeof node === "object" && node.nodeType === 1 && typeof node.appendChild === "function");
  }

  function getFocusableElements(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== "function") return [];
    var nodes = rootEl.querySelectorAll(
      'button:not([disabled]), [role="slider"]:not([aria-disabled="true"]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"]):not([disabled])'
    );
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el.hidden && el.style.display !== "none" && !el.closest("[hidden]")) {
        out.push(el);
      }
    }
    return out;
  }

  function focusElSafe(el) {
    if (!el || typeof el.focus !== "function" || el.hidden || el.disabled) return false;
    if (el.getAttribute && el.getAttribute("aria-disabled") === "true") return false;
    try {
      el.focus({ preventScroll: true });
    } catch (_e) {
      try { el.focus(); } catch (_e2) { return false; }
    }
    return true;
  }

  function mountCaptureWidget(container, opts) {
    if (!isElementLike(container)) {
      throw new TypeError("mountCaptureWidget: container must be an HTMLElement");
    }

    // Auto-destroy any existing widget mounted in this container (P2-2)
    if (_containerHandles && _containerHandles.has(container)) {
      var prev = _containerHandles.get(container);
      if (prev && typeof prev.destroy === "function") {
        try { prev.destroy(); } catch (_e) {}
      }
    }

    var cfg = opts || {};
    var doc = container.ownerDocument || (typeof document !== "undefined" ? document : null);
    var win = (doc && doc.defaultView) || (typeof window !== "undefined" ? window : null);

    var clock = cfg.clock || {
      now: function () {
        if (typeof performance !== "undefined" && typeof performance.now === "function") {
          return performance.now();
        }
        return Date.now();
      },
      setTimeout: function (fn, ms) { return setTimeout(fn, ms); },
      clearTimeout: function (id) { clearTimeout(id); },
      requestAnimationFrame: function (fn) {
        if (win && typeof win.requestAnimationFrame === "function") {
          return win.requestAnimationFrame(fn);
        }
        return setTimeout(function () { fn(Date.now()); }, 16);
      },
      cancelAnimationFrame: function (id) {
        if (win && typeof win.cancelAnimationFrame === "function") {
          win.cancelAnimationFrame(id);
        } else {
          clearTimeout(id);
        }
      }
    };

    var framesCount = clampInt(cfg.frames != null ? cfg.frames : 18, 6, 24, 18);
    var fps = clampInt(cfg.fps != null ? cfg.fps : 6, 4, 8, 6);
    var frameIntervalMs = 1000 / fps;
    var totalDurationMs = framesCount * frameIntervalMs;
    var mirror = cfg.mirror !== false;
    var ditherMode = cfg.ditherMode === "bayer8" ? "bayer8" : "bayer4";
    var allowArterial = cfg.allowArterial === true;
    var mode = cfg.mode === "modal" ? "modal" : "inline";
    var ariaLabel = typeof cfg.ariaLabel === "string" && cfg.ariaLabel.trim()
      ? cfg.ariaLabel.trim()
      : "1-Bit Camera Avatar Capture";
    var returnFocusEl = cfg.returnFocusEl !== undefined
      ? cfg.returnFocusEl
      : (doc && doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : null);

    // Dynamic prefers-reduced-motion tracking (A11Y-06)
    var pinnedReducedMotion = typeof cfg.reducedMotion === "boolean";
    var rmMql = (!pinnedReducedMotion && win && typeof win.matchMedia === "function")
      ? win.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
    var effectiveReducedMotion = pinnedReducedMotion
      ? cfg.reducedMotion
      : Boolean(rmMql && rmMql.matches);

    // Internal FSM & Media Hygiene state
    var state = "IDLE";
    var destroyed = false;
    var requestSeq = 0;
    var acquiringSeq = 0; // Active iff acquiringSeq === requestSeq && acquiringSeq !== 0 (P0-3)
    var recordSeq = 0;
    var exposure = clampInt(cfg.initialExposure != null ? cfg.initialExposure : 0, -2, 2, 0);
    var highContrast = Boolean(cfg.initialHighContrast);
    var lastError = null;
    var capturedLoop = null;
    var capturedRawBits = null;
    var reviewPlayer = null;
    var capturedCount = 0;
    var rawBytes = null;
    var recordStartMs = 0;
    var announced2s = false;
    var announced1s = false;
    var lastPreviewDrawMs = 0;
    var autoLevelsState = { pLow: null, pHigh: null, alpha: 0.25 };

    // Media ownership & all 6 timer handles (P1-1, P2-1, P2-2)
    var activeStream = null;
    var ownedTracks = new Set();
    var trackListenerCleanups = [];
    var previewRafId = null;
    var recordRafId = null;
    var recordTimerId = null;
    var watchdogTimerId = null;
    var videoReadyTimerId = null;
    var reviewRafId = null;
    var videoReadyCleanup = null;

    // Zero-GC scratch buffers
    var scratchCanvas = doc.createElement("canvas");
    scratchCanvas.width = FRAME_W;
    scratchCanvas.height = FRAME_H;
    var scratchCtx = scratchCanvas.getContext("2d", { willReadFrequently: true });
    var previewBitsScratch = new Uint8Array(FRAME_BYTES);
    var previewRgbaScratch = new Uint8ClampedArray(FRAME_W * FRAME_H * 4);
    var lumaScratch = new Float32Array(FRAME_W * FRAME_H);
    var sharpScratch = new Float32Array(FRAME_W * FRAME_H);
    var histScratch = new Uint32Array(256);

    // Build DOM structure
    container.innerHTML = "";
    var uid = "olm-cam-" + Math.random().toString(36).slice(2, 8);
    var titleId = uid + "-title";

    var rootEl = doc.createElement("div");
    rootEl.className = "olm-cam-widget" + (allowArterial ? " olm-cam-widget--arterial" : "");
    if (mode === "modal") {
      rootEl.setAttribute("role", "dialog");
      rootEl.setAttribute("aria-modal", "true");
      rootEl.setAttribute("aria-labelledby", titleId);
    } else {
      rootEl.setAttribute("role", "region");
      rootEl.setAttribute("aria-label", ariaLabel);
    }
    rootEl.setAttribute("data-olm-cam-state", "idle");
    rootEl.setAttribute("data-olm-cam-busy", "false");
    rootEl.setAttribute("data-olm-cam-frame", "0");
    rootEl.setAttribute("data-olm-cam-exposure", String(exposure));
    rootEl.setAttribute("data-olm-cam-contrast", highContrast ? "high" : "std");
    rootEl.setAttribute("data-olm-cam-tracks-live", "0");
    rootEl.setAttribute("data-olm-cam-error", "");

    // Header
    var headerEl = doc.createElement("div");
    headerEl.className = "olm-cam-header";
    var titleEl = doc.createElement("h2");
    titleEl.id = titleId;
    titleEl.className = "olm-cam-title ol-type-title";
    titleEl.textContent = "CAMERA PORTRAIT";
    var subNoteEl = doc.createElement("span");
    subNoteEl.className = "olm-cam-subnote ol-type-micro";
    subNoteEl.textContent = "Video only · No audio recorded";
    headerEl.appendChild(titleEl);
    headerEl.appendChild(subNoteEl);
    rootEl.appendChild(headerEl);

    // Hidden <video> hardware sink (P1-2, A11Y-04)
    var videoEl = doc.createElement("video");
    videoEl.className = "olm-cam-video-sink";
    videoEl.muted = true;
    videoEl.defaultMuted = true;
    videoEl.volume = 0;
    videoEl.playsInline = true;
    videoEl.setAttribute("muted", "");
    videoEl.setAttribute("playsinline", "");
    videoEl.setAttribute("autoplay", "");
    videoEl.setAttribute("aria-hidden", "true");
    videoEl.setAttribute("tabindex", "-1");
    videoEl.style.position = "absolute";
    videoEl.style.width = "1px";
    videoEl.style.height = "1px";
    videoEl.style.opacity = "0";
    videoEl.style.pointerEvents = "none";
    rootEl.appendChild(videoEl);

    // Viewfinder frame + 64x64 1-bit canvas + diagnostic notice placard
    var stageEl = doc.createElement("div");
    stageEl.className = "olm-cam-stage ol-sanctum-frame";

    var canvasEl = doc.createElement("canvas");
    canvasEl.className = "olm-cam-canvas ol-pixel";
    canvasEl.width = FRAME_W;
    canvasEl.height = FRAME_H;
    canvasEl.style.imageRendering = "pixelated";
    canvasEl.setAttribute("role", "img");
    canvasEl.setAttribute("aria-label", "Camera viewfinder inactive. Open camera or choose a classic portrait.");
    var canvasCtx = canvasEl.getContext("2d");
    var canvasImageData = canvasCtx ? canvasCtx.createImageData(FRAME_W, FRAME_H) : null;
    stageEl.appendChild(canvasEl);

    // Static reduced-motion badge in REVIEW (A11Y-06)
    var staticBadgeEl = doc.createElement("div");
    staticBadgeEl.className = "olm-cam-static-badge ol-type-micro";
    staticBadgeEl.textContent = "REDUCED MOTION · FRAME 1/" + framesCount;
    staticBadgeEl.hidden = true;
    stageEl.appendChild(staticBadgeEl);

    // Error / Fallback diagnostic placard (A11Y-08)
    var noticeEl = doc.createElement("div");
    noticeEl.className = "olm-cam-notice";
    noticeEl.hidden = true;
    var noticeTitleEl = doc.createElement("div");
    noticeTitleEl.className = "olm-cam-notice__title ol-type-title";
    var noticeBodyEl = doc.createElement("p");
    noticeBodyEl.className = "olm-cam-notice__body ol-type-prose";
    noticeEl.appendChild(noticeTitleEl);
    noticeEl.appendChild(noticeBodyEl);
    stageEl.appendChild(noticeEl);

    rootEl.appendChild(stageEl);

    // Crisp 1-bit Countdown Bar (A11Y-04)
    var countdownEl = doc.createElement("div");
    countdownEl.className = "olm-cam-countdown";
    countdownEl.setAttribute("role", "progressbar");
    countdownEl.setAttribute("aria-label", "Recording progress");
    countdownEl.setAttribute("aria-valuemin", "0");
    countdownEl.setAttribute("aria-valuemax", String(framesCount));
    countdownEl.setAttribute("aria-valuenow", "0");
    countdownEl.setAttribute("aria-valuetext", "Frame 0 of " + framesCount + ", " + (totalDurationMs / 1000).toFixed(1) + " seconds remaining");
    countdownEl.hidden = true;

    var trackBarEl = doc.createElement("div");
    trackBarEl.className = "olm-cam-countdown__track";
    var fillBarEl = doc.createElement("div");
    fillBarEl.className = "olm-cam-countdown__fill";
    fillBarEl.style.width = "0%";
    trackBarEl.appendChild(fillBarEl);

    var metaBarEl = doc.createElement("div");
    metaBarEl.className = "olm-cam-countdown__meta ol-num-tabular";
    metaBarEl.setAttribute("aria-hidden", "true");
    var recBadgeEl = doc.createElement("span");
    recBadgeEl.className = "olm-cam-rec-badge";
    recBadgeEl.textContent = "REC";
    var framesTextEl = doc.createElement("span");
    framesTextEl.className = "olm-cam-countdown__frames";
    framesTextEl.textContent = "00/" + pad2(framesCount);
    var timeTextEl = doc.createElement("span");
    timeTextEl.className = "olm-cam-countdown__time";
    timeTextEl.textContent = (totalDurationMs / 1000).toFixed(1) + "S";
    metaBarEl.appendChild(recBadgeEl);
    metaBarEl.appendChild(framesTextEl);
    metaBarEl.appendChild(timeTextEl);

    countdownEl.appendChild(trackBarEl);
    countdownEl.appendChild(metaBarEl);
    rootEl.appendChild(countdownEl);

    // Viewfinder Controls: EXPOSURE (-2..+2) slider + CONTRAST toggle (A11Y-07)
    var controlsEl = doc.createElement("div");
    controlsEl.className = "olm-cam-controls";

    var expGroupEl = doc.createElement("div");
    expGroupEl.className = "olm-cam-exp-group";
    var expLabelEl = doc.createElement("span");
    expLabelEl.className = "olm-cam-exp-label ol-type-micro";
    expLabelEl.textContent = "EXP";
    var expDecBtn = doc.createElement("button");
    expDecBtn.type = "button";
    expDecBtn.className = "olm-cam-exp-btn";
    expDecBtn.setAttribute("aria-label", "Decrease exposure");
    expDecBtn.textContent = "−";

    var expSliderEl = doc.createElement("div");
    expSliderEl.className = "olm-cam-exp-slider";
    expSliderEl.setAttribute("role", "slider");
    expSliderEl.setAttribute("tabindex", "-1");
    expSliderEl.setAttribute("aria-label", "Camera exposure");
    expSliderEl.setAttribute("aria-valuemin", "-2");
    expSliderEl.setAttribute("aria-valuemax", "2");
    expSliderEl.setAttribute("aria-valuenow", String(exposure));
    expSliderEl.setAttribute("aria-valuetext", "Exposure " + formatExposureText(exposure));
    expSliderEl.setAttribute("aria-disabled", "true");

    var expPips = [];
    for (var pLvl = -2; pLvl <= 2; pLvl++) {
      var pipEl = doc.createElement("span");
      pipEl.className = "olm-cam-exp-pip";
      pipEl.setAttribute("data-exp-level", String(pLvl));
      pipEl.setAttribute("aria-hidden", "true");
      expSliderEl.appendChild(pipEl);
      expPips.push({ level: pLvl, el: pipEl });
    }

    var expIncBtn = doc.createElement("button");
    expIncBtn.type = "button";
    expIncBtn.className = "olm-cam-exp-btn";
    expIncBtn.setAttribute("aria-label", "Increase exposure");
    expIncBtn.textContent = "+";

    var expValEl = doc.createElement("span");
    expValEl.className = "olm-cam-exp-val ol-num-tabular";
    expValEl.setAttribute("aria-hidden", "true");
    expValEl.textContent = formatExposureText(exposure);

    expGroupEl.appendChild(expLabelEl);
    expGroupEl.appendChild(expDecBtn);
    expGroupEl.appendChild(expSliderEl);
    expGroupEl.appendChild(expIncBtn);
    expGroupEl.appendChild(expValEl);

    var contrastBtn = doc.createElement("button");
    contrastBtn.type = "button";
    contrastBtn.className = "olm-cam-contrast-btn";
    contrastBtn.setAttribute("aria-pressed", highContrast ? "true" : "false");
    contrastBtn.textContent = highContrast ? "CONTRAST: HIGH" : "CONTRAST: STD";

    controlsEl.appendChild(expGroupEl);
    controlsEl.appendChild(contrastBtn);
    rootEl.appendChild(controlsEl);

    // Action Bar
    var actionsEl = doc.createElement("div");
    actionsEl.className = "olm-cam-actions";

    function makeBtn(cls, text, actionAttr) {
      var b = doc.createElement("button");
      b.type = "button";
      b.className = cls;
      b.textContent = text;
      b.setAttribute("data-olm-cam-action", actionAttr);
      return b;
    }

    var openBtn = makeBtn("ol-cta-stepped olm-cam-btn olm-cam-btn--primary", "OPEN CAMERA", "open");
    var recordBtn = makeBtn("ol-cta-stepped olm-cam-btn olm-cam-btn--primary", "RECORD 3S", "record");
    var useLoopBtn = makeBtn("ol-cta-stepped olm-cam-btn olm-cam-btn--primary", "USE LOOP", "use-loop");
    var retakeBtn = makeBtn("olm-cam-btn olm-cam-btn--secondary", "RETAKE", "retake");
    var retryBtn = makeBtn("ol-cta-stepped olm-cam-btn olm-cam-btn--primary", "RETRY CAMERA", "retry");
    var classicBtn = makeBtn("olm-cam-btn olm-cam-btn--secondary", "USE CLASSIC PORTRAIT", "classic");
    var fallbackDoneBtn = makeBtn("ol-cta-stepped olm-cam-btn olm-cam-btn--primary", "DONE — PICK PORTRAIT", "fallback-done");
    var cancelBtn = makeBtn("olm-cam-btn olm-cam-btn--secondary", "CANCEL", "cancel");

    actionsEl.appendChild(openBtn);
    actionsEl.appendChild(recordBtn);
    actionsEl.appendChild(useLoopBtn);
    actionsEl.appendChild(retakeBtn);
    actionsEl.appendChild(retryBtn);
    actionsEl.appendChild(classicBtn);
    actionsEl.appendChild(fallbackDoneBtn);
    actionsEl.appendChild(cancelBtn);
    rootEl.appendChild(actionsEl);

    // Dual ARIA Live Regions (A11Y-04)
    var srStatusEl = doc.createElement("div");
    srStatusEl.className = "olm-cam-sr-only olm-cam-sr-status";
    srStatusEl.setAttribute("role", "status");
    srStatusEl.setAttribute("aria-live", "polite");
    srStatusEl.setAttribute("aria-atomic", "true");

    var srAlertEl = doc.createElement("div");
    srAlertEl.className = "olm-cam-sr-only olm-cam-sr-alert";
    srAlertEl.setAttribute("role", "alert");
    srAlertEl.setAttribute("aria-live", "assertive");
    srAlertEl.setAttribute("aria-atomic", "true");

    rootEl.appendChild(srStatusEl);
    rootEl.appendChild(srAlertEl);

    container.appendChild(rootEl);

    if (canvasCtx) drawIdleReticle(canvasCtx);

    function announceStatus(msg) {
      if (destroyed) return;
      srStatusEl.textContent = "";
      srStatusEl.textContent = msg;
    }

    function announceAlert(msg) {
      if (destroyed) return;
      srAlertEl.textContent = "";
      srAlertEl.textContent = msg;
    }

    function canUseCamera() {
      if (typeof cfg.streamFactory === "function") return true;
      if (win && win.isSecureContext === false) return false;
      var nav = win ? win.navigator : (typeof navigator !== "undefined" ? navigator : null);
      return Boolean(nav && nav.mediaDevices && typeof nav.mediaDevices.getUserMedia === "function");
    }

    function getActiveTrackCount() {
      var count = 0;
      ownedTracks.forEach(function (t) {
        if (t && t.readyState !== "ended") count++;
      });
      return count;
    }

    function updateTracksLiveAttr() {
      rootEl.setAttribute("data-olm-cam-tracks-live", String(getActiveTrackCount()));
    }

    // Cancel all 6 timers & animation loops unconditionally (P1-1)
    function stopAllTimers() {
      if (previewRafId != null) {
        clock.cancelAnimationFrame(previewRafId);
        previewRafId = null;
      }
      if (recordRafId != null) {
        clock.cancelAnimationFrame(recordRafId);
        recordRafId = null;
      }
      if (recordTimerId != null) {
        clock.clearTimeout(recordTimerId);
        recordTimerId = null;
      }
      if (watchdogTimerId != null) {
        clock.clearTimeout(watchdogTimerId);
        watchdogTimerId = null;
      }
      if (videoReadyTimerId != null) {
        clock.clearTimeout(videoReadyTimerId);
        videoReadyTimerId = null;
      }
      if (reviewRafId != null) {
        clock.cancelAnimationFrame(reviewRafId);
        reviewRafId = null;
      }
      if (videoReadyCleanup) {
        try { videoReadyCleanup(); } catch (_e) {}
        videoReadyCleanup = null;
      }
    }

    function stopReviewPlayback() {
      if (reviewRafId != null) {
        clock.cancelAnimationFrame(reviewRafId);
        reviewRafId = null;
      }
      if (reviewPlayer && typeof reviewPlayer.destroy === "function") {
        try { reviewPlayer.destroy(); } catch (_e) {}
      }
      reviewPlayer = null;
    }

    function stopStreamTracksOnly(stream) {
      if (!stream) return;
      var tracks = [];
      if (typeof stream.getTracks === "function") {
        try { tracks = tracks.concat(stream.getTracks()); } catch (_e) {}
      }
      if (typeof stream.getVideoTracks === "function") {
        try { tracks = tracks.concat(stream.getVideoTracks()); } catch (_e) {}
      }
      if (typeof stream.getAudioTracks === "function") {
        try { tracks = tracks.concat(stream.getAudioTracks()); } catch (_e) {}
      }
      var seen = new Set();
      for (var i = 0; i < tracks.length; i++) {
        var tr = tracks[i];
        if (!tr || seen.has(tr)) continue;
        seen.add(tr);
        try {
          if (typeof tr.stop === "function") tr.stop();
        } catch (_e2) {}
      }
    }

    // Exact teardown sequence (P2-2): timers -> track listeners & stop -> video detach -> clear registry
    function releaseStream(_reason) {
      stopAllTimers();

      // 1. Remove track listeners without clobbering external spies (P2-1)
      for (var i = 0; i < trackListenerCleanups.length; i++) {
        try { trackListenerCleanups[i](); } catch (_e) {}
      }
      trackListenerCleanups = [];

      // 2. Stop every track in ownedTracks U activeStream.getTracks()
      var toStop = new Set();
      ownedTracks.forEach(function (t) { if (t) toStop.add(t); });
      if (activeStream) {
        if (typeof activeStream.getTracks === "function") {
          try {
            var st = activeStream.getTracks();
            for (var j = 0; j < st.length; j++) if (st[j]) toStop.add(st[j]);
          } catch (_e2) {}
        }
        if (typeof activeStream.getVideoTracks === "function") {
          try {
            var vt = activeStream.getVideoTracks();
            for (var k = 0; k < vt.length; k++) if (vt[k]) toStop.add(vt[k]);
          } catch (_e3) {}
        }
        if (typeof activeStream.getAudioTracks === "function") {
          try {
            var at = activeStream.getAudioTracks();
            for (var m = 0; m < at.length; m++) if (at[m]) toStop.add(at[m]);
          } catch (_e3b) {}
        }
      }
      toStop.forEach(function (t) {
        try {
          if (typeof t.stop === "function") t.stop();
        } catch (_e4) {}
      });

      // 3. Detach <video> hardware sink
      try { videoEl.pause(); } catch (_e5) {}
      try { videoEl.srcObject = null; } catch (_e6) {}
      try { videoEl.removeAttribute("src"); } catch (_e7) {}

      // 4. Clear registry & update telemetry
      ownedTracks.clear();
      activeStream = null;
      updateTracksLiveAttr();
    }

    function updateCanvasAriaLabel() {
      if (state === "ERROR" || state === "FALLBACK") {
        canvasEl.setAttribute("aria-hidden", "true");
        canvasEl.removeAttribute("role");
        return;
      }
      canvasEl.removeAttribute("aria-hidden");
      canvasEl.setAttribute("role", "img");
      if (state === "IDLE") {
        canvasEl.setAttribute("aria-label", "Camera viewfinder inactive. Open camera or choose a classic portrait.");
      } else if (state === "LIVE_PREVIEW") {
        canvasEl.setAttribute(
          "aria-label",
          "Live 1-bit mirrored camera preview. Exposure " + formatExposureText(exposure) + ", " + (highContrast ? "high" : "standard") + " contrast."
        );
      } else if (state === "RECORDING") {
        canvasEl.setAttribute("aria-label", "Recording 1-bit camera portrait loop.");
      } else if (state === "REVIEW") {
        canvasEl.setAttribute(
          "aria-label",
          effectiveReducedMotion
            ? "Captured 1-bit portrait static preview, frame 1 of " + framesCount + ", reduced motion active."
            : "Captured 3-second 1-bit portrait loop preview."
        );
      }
    }

    function syncControlsUI() {
      var controlsUnlocked = (state === "LIVE_PREVIEW" && acquiringSeq === 0);
      rootEl.setAttribute("data-olm-cam-exposure", String(exposure));
      rootEl.setAttribute("data-olm-cam-contrast", highContrast ? "high" : "std");

      expSliderEl.setAttribute("aria-valuenow", String(exposure));
      expSliderEl.setAttribute("aria-valuetext", "Exposure " + formatExposureText(exposure));
      expSliderEl.setAttribute("aria-disabled", controlsUnlocked ? "false" : "true");
      expSliderEl.setAttribute("tabindex", controlsUnlocked ? "0" : "-1");
      expValEl.textContent = formatExposureText(exposure);

      for (var i = 0; i < expPips.length; i++) {
        var activePip = expPips[i].level === exposure;
        expPips[i].el.className = "olm-cam-exp-pip" + (activePip ? " olm-cam-exp-pip--active" : "");
      }

      expDecBtn.disabled = !controlsUnlocked || exposure <= -2;
      expIncBtn.disabled = !controlsUnlocked || exposure >= 2;
      contrastBtn.disabled = !controlsUnlocked;
      contrastBtn.setAttribute("aria-pressed", highContrast ? "true" : "false");
      contrastBtn.textContent = highContrast ? "CONTRAST: HIGH" : "CONTRAST: STD";
      contrastBtn.className = "olm-cam-contrast-btn" + (highContrast ? " olm-cam-contrast-btn--active" : "");

      updateCanvasAriaLabel();
    }

    function syncDOMForState(prevState, focusTargetOverride) {
      var isBusy = acquiringSeq !== 0 && acquiringSeq === requestSeq;
      rootEl.setAttribute("data-olm-cam-state", state.toLowerCase());
      rootEl.setAttribute("data-olm-cam-busy", isBusy ? "true" : "false");
      rootEl.setAttribute("data-olm-cam-error", (state === "ERROR" && lastError) ? lastError.code : "");
      updateTracksLiveAttr();

      // Countdown visibility
      countdownEl.hidden = !(state === "RECORDING" || state === "REVIEW");
      if (state === "REVIEW") {
        recBadgeEl.textContent = "LOOP";
        framesTextEl.textContent = pad2(framesCount) + "/" + pad2(framesCount);
        timeTextEl.textContent = (totalDurationMs / 1000).toFixed(1) + "S";
        fillBarEl.style.width = "100%";
        countdownEl.setAttribute("aria-valuenow", String(framesCount));
        countdownEl.setAttribute("aria-valuetext", "Captured " + framesCount + " of " + framesCount + " frames");
      }

      staticBadgeEl.hidden = !(state === "REVIEW" && effectiveReducedMotion);

      // Notice placard in ERROR / FALLBACK
      if (state === "ERROR" && lastError) {
        noticeEl.hidden = false;
        noticeEl.setAttribute("role", "alert");
        noticeTitleEl.textContent = lastError.title;
        noticeBodyEl.textContent = lastError.body;
      } else if (state === "FALLBACK") {
        noticeEl.hidden = false;
        noticeEl.removeAttribute("role");
        noticeTitleEl.textContent = FALLBACK_COPY.title;
        noticeBodyEl.textContent = FALLBACK_COPY.body;
      } else {
        noticeEl.hidden = true;
        noticeEl.removeAttribute("role");
      }

      // Action buttons visibility & styling per state (A11Y-09)
      openBtn.hidden = state !== "IDLE";
      openBtn.disabled = isBusy;
      openBtn.textContent = isBusy ? "AWAITING CAMERA..." : "OPEN CAMERA";

      recordBtn.hidden = !(state === "LIVE_PREVIEW" || state === "RECORDING");
      recordBtn.disabled = state === "RECORDING";
      recordBtn.textContent = state === "RECORDING" ? "RECORDING..." : "RECORD 3S";

      useLoopBtn.hidden = state !== "REVIEW";
      useLoopBtn.disabled = !capturedLoop;

      retakeBtn.hidden = state !== "REVIEW";
      retakeBtn.disabled = isBusy;

      var showRetry = (state === "ERROR" && lastError && lastError.recoverable) || (state === "FALLBACK" && canUseCamera());
      retryBtn.hidden = !showRetry;
      retryBtn.disabled = isBusy;
      retryBtn.className = (state === "ERROR" && showRetry)
        ? "ol-cta-stepped olm-cam-btn olm-cam-btn--primary"
        : "olm-cam-btn olm-cam-btn--secondary";

      var showClassic = state === "IDLE" || state === "ERROR";
      classicBtn.hidden = !showClassic;
      classicBtn.disabled = isBusy;
      // Promote USE CLASSIC PORTRAIT to primary when error is unrecoverable (A11Y-09)
      classicBtn.className = (state === "ERROR" && (!lastError || !lastError.recoverable))
        ? "ol-cta-stepped olm-cam-btn olm-cam-btn--primary"
        : "olm-cam-btn olm-cam-btn--secondary";

      fallbackDoneBtn.hidden = state !== "FALLBACK";
      cancelBtn.hidden = state === "FALLBACK";
      cancelBtn.disabled = false;

      syncControlsUI();

      // Deterministic Focus-on-Entry Matrix (A11Y-01, P1-4)
      if (focusTargetOverride) {
        focusElSafe(focusTargetOverride);
      } else if (prevState !== state) {
        if (state === "IDLE") {
          if (isBusy) focusElSafe(cancelBtn);
          else if (prevState && prevState !== "IDLE") focusElSafe(openBtn);
        } else if (state === "LIVE_PREVIEW") {
          focusElSafe(recordBtn);
        } else if (state === "RECORDING") {
          focusElSafe(cancelBtn);
        } else if (state === "REVIEW") {
          focusElSafe(useLoopBtn);
        } else if (state === "ERROR") {
          if (!lastError || !lastError.recoverable || lastError.code === "PERMISSION_DENIED") {
            focusElSafe(classicBtn);
          } else {
            focusElSafe(retryBtn);
          }
        } else if (state === "FALLBACK") {
          focusElSafe(fallbackDoneBtn);
        }
      }
    }

    function setState(nextState, meta) {
      if (destroyed) return;
      var prevState = state;
      state = nextState;
      syncDOMForState(prevState, null);
      if (prevState !== nextState) {
        safeCall(cfg.onStateChange, nextState, prevState, meta || {});
      }
    }

    function restoreHostFocus() {
      if (returnFocusEl && returnFocusEl.isConnected && typeof returnFocusEl.focus === "function") {
        focusElSafe(returnFocusEl);
      }
    }

    function enterError(errOrInfo, reason) {
      if (destroyed) return;
      rawBytes = null;
      stopReviewPlayback();
      releaseStream(reason || "error");
      lastError = normalizeMediaError(errOrInfo);
      setState("ERROR", { error: lastError, reason: reason || "error" });
      announceAlert(lastError.title + ". " + lastError.body);
      safeCall(cfg.onError, lastError);
    }

    // Grab current video or mock __canvasSource frame and dither to 1-bit
    function captureCurrentFrame(outBitsTarget) {
      if (!activeStream || !scratchCtx) return null;
      var src = activeStream.__canvasSource;
      var rgbaBuf = null;
      var srcW = FRAME_W;
      var srcH = FRAME_H;

      if (src) {
        if (typeof src.getRGBA === "function") {
          rgbaBuf = src.getRGBA();
          srcW = src.width || FRAME_W;
          srcH = src.height || FRAME_H;
        } else if (src.width > 0 && src.height > 0) {
          var sMin = Math.min(src.width, src.height);
          var sx = Math.floor((src.width - sMin) / 2);
          var sy = Math.floor((src.height - sMin) / 2);
          scratchCtx.imageSmoothingEnabled = true;
          scratchCtx.drawImage(src, sx, sy, sMin, sMin, 0, 0, FRAME_W, FRAME_H);
          rgbaBuf = scratchCtx.getImageData(0, 0, FRAME_W, FRAME_H).data;
          srcW = FRAME_W;
          srcH = FRAME_H;
        }
      } else {
        // Guard against 0x0 or unready <video> frame (P1-1)
        if (videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
          return null;
        }
        var vw = videoEl.videoWidth;
        var vh = videoEl.videoHeight;
        var cropS = Math.min(vw, vh);
        var cropX = Math.floor((vw - cropS) / 2);
        var cropY = Math.floor((vh - cropS) / 2);
        scratchCtx.imageSmoothingEnabled = true;
        scratchCtx.drawImage(videoEl, cropX, cropY, cropS, cropS, 0, 0, FRAME_W, FRAME_H);
        rgbaBuf = scratchCtx.getImageData(0, 0, FRAME_W, FRAME_H).data;
        srcW = FRAME_W;
        srcH = FRAME_H;
      }

      if (!rgbaBuf) return null;
      var ditherFn = resolveDitherFn(cfg);
      var res = ditherFn(rgbaBuf, srcW, srcH, FRAME_W, FRAME_H, {
        mirror: mirror,
        exposure: exposure,
        contrast: highContrast ? "high" : "normal",
        highContrast: highContrast,
        matrix: ditherMode === "bayer8" ? 8 : 4,
        ditherMode: ditherMode,
        autoLevels: true,
        autoLevelsState: autoLevelsState,
        previewRgba: true,
        outBits: outBitsTarget || previewBitsScratch,
        outRgba: previewRgbaScratch,
        lumaScratch: lumaScratch,
        sharpScratch: sharpScratch,
        histScratch: histScratch
      });

      if (canvasCtx && canvasImageData && res && res.rgba) {
        canvasImageData.data.set(res.rgba);
        canvasCtx.imageSmoothingEnabled = false;
        canvasCtx.putImageData(canvasImageData, 0, 0);
      }
      return res;
    }

    function startPreviewLoop() {
      if (previewRafId != null) {
        clock.cancelAnimationFrame(previewRafId);
        previewRafId = null;
      }
      lastPreviewDrawMs = 0;

      function tick() {
        previewRafId = null;
        if (destroyed || state !== "LIVE_PREVIEW") return;
        // Ancestor-detach safeguard on every tick (P0-4)
        if (wasConnected && !rootEl.isConnected) {
          destroy();
          return;
        }
        var now = clock.now();
        if (!effectiveReducedMotion || (now - lastPreviewDrawMs) >= REDUCED_PREVIEW_INTERVAL_MS) {
          try {
            captureCurrentFrame(previewBitsScratch);
          } catch (_e) {}
          lastPreviewDrawMs = now;
        }
        if (!destroyed && state === "LIVE_PREVIEW") {
          previewRafId = clock.requestAnimationFrame(tick);
        }
      }
      previewRafId = clock.requestAnimationFrame(tick);
    }

    function startReviewLoop() {
      stopReviewPlayback();
      if (!capturedLoop || !capturedRawBits || !canvasCtx || !canvasImageData) return;

      var loopFactory = resolveLoopPlayerFactory(cfg);
      if (loopFactory) {
        try {
          reviewPlayer = loopFactory(capturedLoop);
        } catch (_e) {
          reviewPlayer = null;
        }
      }

      function renderReviewFrame(idx, nowMs) {
        if (reviewPlayer && typeof reviewPlayer.renderFrame === "function") {
          reviewPlayer.renderFrame(canvasCtx, 0, 0, FRAME_W, FRAME_H, nowMs, {
            reducedMotion: effectiveReducedMotion
          });
        } else {
          drawBitsToCanvas(canvasCtx, capturedRawBits, idx, previewRgbaScratch, canvasImageData);
        }
      }

      // Render frame 0 immediately; if reducedMotion, do NOT schedule continuous rAF (A11Y-06)
      renderReviewFrame(0, 0);
      if (effectiveReducedMotion) return;

      var startMs = clock.now();
      var lastIdx = 0;
      function tick() {
        reviewRafId = null;
        if (destroyed || state !== "REVIEW" || effectiveReducedMotion) return;
        if (wasConnected && !rootEl.isConnected) {
          destroy();
          return;
        }
        var elapsed = Math.max(0, clock.now() - startMs);
        var idx = Math.floor(elapsed / frameIntervalMs) % framesCount;
        if (idx !== lastIdx) {
          lastIdx = idx;
          renderReviewFrame(idx, elapsed);
        }
        if (!destroyed && state === "REVIEW" && !effectiveReducedMotion) {
          reviewRafId = clock.requestAnimationFrame(tick);
        }
      }
      reviewRafId = clock.requestAnimationFrame(tick);
    }

    // Defensive audio stripping across both getAudioTracks() and getTracks() (P1-2)
    function stripAudioAndCollectVideoTracks(stream) {
      var audioSet = new Set();
      if (typeof stream.getAudioTracks === "function") {
        try {
          var aTracks = stream.getAudioTracks();
          for (var i = 0; i < aTracks.length; i++) if (aTracks[i]) audioSet.add(aTracks[i]);
        } catch (_e) {}
      }
      if (typeof stream.getTracks === "function") {
        try {
          var allTracks = stream.getTracks();
          for (var j = 0; j < allTracks.length; j++) {
            if (allTracks[j] && allTracks[j].kind === "audio") audioSet.add(allTracks[j]);
          }
        } catch (_e2) {}
      }
      audioSet.forEach(function (at) {
        try { if (typeof at.stop === "function") at.stop(); } catch (_e3) {}
        if (typeof stream.removeTrack === "function") {
          try { stream.removeTrack(at); } catch (_e4) {}
        }
      });

      var videoTracks = [];
      if (typeof stream.getVideoTracks === "function") {
        try { videoTracks = stream.getVideoTracks().slice(); } catch (_e5) {}
      }
      if (videoTracks.length === 0 && typeof stream.getTracks === "function") {
        try {
          var all = stream.getTracks();
          for (var k = 0; k < all.length; k++) {
            if (all[k] && (all[k].kind === "video" || !all[k].kind)) videoTracks.push(all[k]);
          }
        } catch (_e6) {}
      }
      var liveVideo = [];
      for (var m = 0; m < videoTracks.length; m++) {
        if (videoTracks[m] && videoTracks[m].readyState !== "ended") {
          liveVideo.push(videoTracks[m]);
        }
      }
      return liveVideo;
    }

    function attachTrackEndedListeners(tracks) {
      for (var i = 0; i < tracks.length; i++) {
        (function (tr) {
          var onEnded = function () {
            if (destroyed) return;
            if (state === "LIVE_PREVIEW" || state === "RECORDING") {
              enterError(ERROR_CATALOG.STREAM_INTERRUPTED, "track_ended");
            } else {
              updateTracksLiveAttr();
            }
          };
          if (typeof tr.addEventListener === "function") {
            tr.addEventListener("ended", onEnded);
            trackListenerCleanups.push(function () {
              try { tr.removeEventListener("ended", onEnded); } catch (_e) {}
            });
          } else {
            var prevHandler = tr.onended;
            tr.onended = function (ev) {
              if (typeof prevHandler === "function") {
                try { prevHandler.call(tr, ev); } catch (_e) {}
              }
              onEnded();
            };
            trackListenerCleanups.push(function () {
              tr.onended = prevHandler || null;
            });
          }
        })(tracks[i]);
      }
    }

    function waitForVideoReady(stream, mySeq) {
      if (stream && stream.__canvasSource) {
        return Promise.resolve(true);
      }
      return new Promise(function (resolve, reject) {
        var settled = false;
        function finish(ok, err) {
          if (settled) return;
          settled = true;
          if (videoReadyTimerId != null) {
            clock.clearTimeout(videoReadyTimerId);
            videoReadyTimerId = null;
          }
          if (videoReadyCleanup) {
            var c = videoReadyCleanup;
            videoReadyCleanup = null;
            try { c(); } catch (_e) {}
          }
          if (ok) resolve(true);
          else reject(err || new Error("Video readiness failed"));
        }

        var onReady = function () {
          if (mySeq !== requestSeq || destroyed) {
            finish(false, new Error("Cancelled"));
            return;
          }
          var playPromise = null;
          try {
            playPromise = videoEl.play();
          } catch (playErr) {
            finish(false, playErr);
            return;
          }
          if (playPromise && typeof playPromise.then === "function") {
            playPromise.then(function () { finish(true); }, function (e) { finish(false, e); });
          } else {
            finish(true);
          }
        };
        var onErr = function () {
          finish(false, Object.assign(new Error("Video element error"), { name: "AbortError" }));
        };

        videoEl.addEventListener("loadedmetadata", onReady);
        videoEl.addEventListener("error", onErr);
        videoReadyCleanup = function () {
          videoEl.removeEventListener("loadedmetadata", onReady);
          videoEl.removeEventListener("error", onErr);
        };

        // Post-acquisition video-ready timeout (P0-1)
        videoReadyTimerId = clock.setTimeout(function () {
          finish(false, Object.assign(new Error("Video startup timeout"), { name: "AbortError" }));
        }, VIDEO_READY_TIMEOUT_MS);

        try {
          videoEl.srcObject = stream;
        } catch (bindErr) {
          finish(false, bindErr);
          return;
        }
        if (videoEl.readyState >= 1) {
          onReady();
        }
      });
    }

    function acquireRawStream(mySeq) {
      var useFactory = typeof cfg.streamFactory === "function";
      var allowRetry = cfg.retryOverconstrained !== false;
      var maxAttempts = allowRetry ? 3 : 1;

      function tryLevel(level) {
        // Abort before invoking next ladder entry if cancelled/destroyed (P0-2)
        if (mySeq !== requestSeq || destroyed) {
          return Promise.resolve(null);
        }
        var constraints = buildConstraint(level);
        var p;
        try {
          if (useFactory) {
            p = Promise.resolve(cfg.streamFactory(constraints));
          } else {
            var nav = win ? win.navigator : (typeof navigator !== "undefined" ? navigator : null);
            p = nav.mediaDevices.getUserMedia(constraints);
          }
        } catch (syncErr) {
          p = Promise.reject(syncErr);
        }

        return p.catch(function (err) {
          if (mySeq !== requestSeq || destroyed) return null;
          if (isOverconstrainedError(err) && level + 1 < maxAttempts) {
            return tryLevel(level + 1);
          }
          throw err;
        });
      }

      return tryLevel(0);
    }

    function openCamera() {
      if (destroyed) return Promise.resolve(false);
      // Synchronous double-click / concurrent guard (P0-3)
      if (acquiringSeq === requestSeq && acquiringSeq !== 0) {
        return Promise.resolve(false);
      }

      // Stop any existing stream or review playback before reacquiring (P0-3)
      stopReviewPlayback();
      releaseStream("reacquire");

      // Preflight availability check (bypassed ONLY when opts.streamFactory is provided, P1-4)
      if (typeof cfg.streamFactory !== "function") {
        if (win && win.isSecureContext === false) {
          enterError(ERROR_CATALOG.INSECURE_CONTEXT, "insecure_context");
          return Promise.resolve(false);
        }
        var nav = win ? win.navigator : (typeof navigator !== "undefined" ? navigator : null);
        if (!nav || !nav.mediaDevices || typeof nav.mediaDevices.getUserMedia !== "function") {
          enterError(ERROR_CATALOG.UNSUPPORTED_BROWSER, "unsupported_browser");
          return Promise.resolve(false);
        }
      }

      requestSeq++;
      var mySeq = requestSeq;
      acquiringSeq = mySeq;
      lastError = null;
      autoLevelsState = { pLow: null, pHigh: null, alpha: 0.25 };

      // Keep public state IDLE while busy; move focus to CANCEL so disabled OPEN CAMERA never drops focus (A11Y-01)
      if (state !== "IDLE") {
        setState("IDLE", { reason: "acquiring" });
      }
      syncDOMForState("IDLE", cancelBtn);
      announceStatus("Requesting camera access. Video only, no audio.");

      return acquireRawStream(mySeq).then(function (stream) {
        // Stale async check #1 — immediately stop tracks if cancelled/destroyed (P0-1)
        if (mySeq !== requestSeq || destroyed) {
          stopStreamTracksOnly(stream);
          return false;
        }
        if (!stream) {
          enterError(ERROR_CATALOG.NO_VIDEO_TRACK, "empty_stream");
          return false;
        }

        // Immediately register all tracks before any await (P0-1, §4.2)
        var liveVideo = stripAudioAndCollectVideoTracks(stream);
        if (liveVideo.length === 0) {
          stopStreamTracksOnly(stream);
          enterError(ERROR_CATALOG.NO_VIDEO_TRACK, "no_video_track");
          return false;
        }

        activeStream = stream;
        for (var i = 0; i < liveVideo.length; i++) ownedTracks.add(liveVideo[i]);
        updateTracksLiveAttr();

        return waitForVideoReady(stream, mySeq).then(function () {
          // Stale async check #2 — after video.play() / loadedmetadata (P0-1)
          if (mySeq !== requestSeq || destroyed) {
            releaseStream("stale_after_video_ready");
            stopStreamTracksOnly(stream);
            return false;
          }
          acquiringSeq = 0;
          attachTrackEndedListeners(liveVideo);
          setState("LIVE_PREVIEW", { tracks: liveVideo.length });
          announceStatus("Camera live. Adjust exposure or contrast, then press Record 3S.");
          startPreviewLoop();
          return true;
        });
      }).catch(function (err) {
        // Stale async check #3 — never mutate state or emit onError after cancel/destroy (P0-1, P0-5)
        if (mySeq !== requestSeq || destroyed) {
          return false;
        }
        acquiringSeq = 0;
        enterError(err, "acquire_error");
        return false;
      }).then(function (ok) {
        if (mySeq === requestSeq && !destroyed) {
          acquiringSeq = 0;
          rootEl.setAttribute("data-olm-cam-busy", "false");
        }
        return Boolean(ok);
      });
    }

    function finishRecording(myRecordSeq) {
      if (destroyed || state !== "RECORDING" || myRecordSeq !== recordSeq) return;
      stopAllTimers();

      var bytesToEncode = rawBytes;
      rawBytes = null;
      var bitsB64 = encodeBytesBase64(bytesToEncode);
      var loopObj = {
        v: 1,
        w: FRAME_W,
        h: FRAME_H,
        fps: fps,
        frames: framesCount,
        bits: bitsB64
      };

      if (JSON.stringify(loopObj).length > MAX_JSON_BYTES) {
        enterError(ERROR_CATALOG.CAMERA_ERROR, "payload_too_large");
        return;
      }

      capturedLoop = loopObj;
      capturedRawBits = bytesToEncode;

      // Mandatory: stop camera tracks BEFORE transitioning to REVIEW (camera LED off!)
      releaseStream("capture_complete");

      setState("REVIEW", { frames: framesCount, fps: fps });
      announceStatus(
        effectiveReducedMotion
          ? "Recording complete. Review your static frame preview, reduced motion active."
          : "Recording complete. Review your 3-second portrait loop."
      );
      startReviewLoop();
    }

    function startRecording() {
      if (destroyed || state !== "LIVE_PREVIEW" || !activeStream) return false;
      if (!activeStream.__canvasSource && (videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight)) {
        return false;
      }

      if (previewRafId != null) {
        clock.cancelAnimationFrame(previewRafId);
        previewRafId = null;
      }

      recordSeq++;
      var myRecordSeq = recordSeq;
      capturedCount = 0;
      rawBytes = new Uint8Array(framesCount * FRAME_BYTES);
      recordStartMs = clock.now();
      announced2s = false;
      announced1s = false;

      recBadgeEl.textContent = "REC";
      fillBarEl.style.width = "0%";
      framesTextEl.textContent = "00/" + pad2(framesCount);
      timeTextEl.textContent = (totalDurationMs / 1000).toFixed(1) + "S";
      countdownEl.setAttribute("aria-valuenow", "0");
      countdownEl.setAttribute("aria-valuetext", "Frame 0 of " + framesCount + ", " + (totalDurationMs / 1000).toFixed(1) + " seconds remaining");
      rootEl.setAttribute("data-olm-cam-frame", "0");

      setState("RECORDING", { frames: framesCount, fps: fps });
      announceStatus("Recording started. " + Math.round(totalDurationMs / 1000) + " seconds.");

      // Watchdog prevents wedged capture (P1-1)
      var watchdogMs = Math.max(4500, Math.ceil(totalDurationMs + 1500));
      watchdogTimerId = clock.setTimeout(function () {
        if (destroyed || state !== "RECORDING" || myRecordSeq !== recordSeq) return;
        enterError(ERROR_CATALOG.CAPTURE_TIMEOUT, "capture_timeout");
      }, watchdogMs);

      function recordTick() {
        recordRafId = null;
        if (destroyed || state !== "RECORDING" || myRecordSeq !== recordSeq) return;
        if (wasConnected && !rootEl.isConnected) {
          destroy();
          return;
        }

        var elapsedMs = Math.max(0, clock.now() - recordStartMs);
        var remainingSec = Math.max(0, (totalDurationMs - elapsedMs) / 1000);
        timeTextEl.textContent = remainingSec.toFixed(1) + "S";

        // Throttled ARIA countdown beats: at most 2s and 1s (A11Y-04)
        if (!announced2s && elapsedMs >= 1000 && totalDurationMs >= 2500) {
          announced2s = true;
          announceStatus("2 seconds remaining.");
        } else if (!announced1s && elapsedMs >= 2000 && totalDurationMs >= 2500) {
          announced1s = true;
          announceStatus("1 second remaining.");
        }

        // Capture at most 1 frame per tick (single-frame guard)
        if (capturedCount < framesCount && elapsedMs >= capturedCount * frameIntervalMs) {
          var targetSlice = rawBytes.subarray(capturedCount * FRAME_BYTES, (capturedCount + 1) * FRAME_BYTES);
          var res = captureCurrentFrame(targetSlice);
          if (res) {
            if (res.bits && res.bits !== targetSlice) {
              targetSlice.set(res.bits.subarray(0, FRAME_BYTES));
            }
            capturedCount++;
            var pct = Math.round((capturedCount / framesCount) * 100);
            fillBarEl.style.width = pct + "%";
            framesTextEl.textContent = pad2(capturedCount) + "/" + pad2(framesCount);
            rootEl.setAttribute("data-olm-cam-frame", String(capturedCount));
            countdownEl.setAttribute("aria-valuenow", String(capturedCount));
            countdownEl.setAttribute(
              "aria-valuetext",
              "Frame " + capturedCount + " of " + framesCount + ", " + remainingSec.toFixed(1) + " seconds remaining"
            );
          }
        }

        if (capturedCount >= framesCount && elapsedMs >= (framesCount - 1) * frameIntervalMs) {
          finishRecording(myRecordSeq);
          return;
        }

        if (!destroyed && state === "RECORDING" && myRecordSeq === recordSeq) {
          recordRafId = clock.requestAnimationFrame(recordTick);
        }
      }

      recordRafId = clock.requestAnimationFrame(recordTick);
      return true;
    }

    function useLoop() {
      if (destroyed || state !== "REVIEW" || !capturedLoop) return false;
      var loopOut = capturedLoop;
      stopReviewPlayback();
      releaseStream("use_loop");
      setState("IDLE", { reason: "use_loop" });
      if (canvasCtx) drawIdleReticle(canvasCtx);
      restoreHostFocus();
      safeCall(cfg.onUseLoop, loopOut);
      return true;
    }

    function retake() {
      if (destroyed) return Promise.resolve(false);
      stopReviewPlayback();
      capturedLoop = null;
      capturedRawBits = null;
      return openCamera();
    }

    function selectClassicPortrait() {
      if (destroyed) return;
      requestSeq++;
      acquiringSeq = 0;
      recordSeq++;
      rawBytes = null;
      stopReviewPlayback();
      releaseStream("fallback");
      var info = lastError || { code: "USER_FALLBACK", recoverable: true };
      setState("FALLBACK", { error: info });
      announceStatus(FALLBACK_COPY.title + ". " + FALLBACK_COPY.body);
      safeCall(cfg.onFallback, info);
    }

    function cancel(reason) {
      if (destroyed) return;
      var fromState = state;
      var cancelReason = reason || "user_cancel";
      requestSeq++;
      acquiringSeq = 0;
      recordSeq++;
      rawBytes = null;
      capturedLoop = null;
      capturedRawBits = null;
      stopReviewPlayback();
      releaseStream("cancel");
      if (canvasCtx) drawIdleReticle(canvasCtx);
      setState("IDLE", { reason: cancelReason, fromState: fromState });
      rootEl.setAttribute("data-olm-cam-busy", "false");
      restoreHostFocus();
      safeCall(cfg.onCancel, { fromState: fromState, reason: cancelReason });
    }

    function setExposure(level) {
      if (destroyed || state === "RECORDING") return exposure;
      var next = clampInt(level, -2, 2, exposure);
      exposure = next;
      syncControlsUI();
      return exposure;
    }

    function setContrast(isHigh) {
      if (destroyed || state === "RECORDING") return highContrast;
      highContrast = Boolean(isHigh);
      syncControlsUI();
      return highContrast;
    }

    // Event Listeners
    var onOpenClick = function () { openCamera(); };
    var onRecordClick = function () { startRecording(); };
    var onUseLoopClick = function () { useLoop(); };
    var onRetakeClick = function () { retake(); };
    var onRetryClick = function () { openCamera(); };
    var onClassicClick = function () { selectClassicPortrait(); };
    var onFallbackDoneClick = function () { cancel("fallback_done"); };
    var onCancelClick = function () { cancel("cancel_button"); };
    var onExpDecClick = function () { setExposure(exposure - 1); };
    var onExpIncClick = function () { setExposure(exposure + 1); };
    var onContrastClick = function () { setContrast(!highContrast); };

    var onExpSliderKeyDown = function (ev) {
      if (state !== "LIVE_PREVIEW" || acquiringSeq !== 0) return;
      if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") {
        ev.preventDefault();
        setExposure(exposure - 1);
      } else if (ev.key === "ArrowRight" || ev.key === "ArrowUp") {
        ev.preventDefault();
        setExposure(exposure + 1);
      } else if (ev.key === "Home") {
        ev.preventDefault();
        setExposure(-2);
      } else if (ev.key === "End") {
        ev.preventDefault();
        setExposure(2);
      }
    };

    var onExpSliderClick = function (ev) {
      if (state !== "LIVE_PREVIEW" || acquiringSeq !== 0) return;
      var target = ev.target;
      if (target && target.getAttribute) {
        var lvl = target.getAttribute("data-exp-level");
        if (lvl != null) {
          setExposure(Number(lvl));
          focusElSafe(expSliderEl);
        }
      }
    };

    // Document-level Escape & modal Tab focus trap (A11Y-02, A11Y-10)
    var onDocKeyDown = function (ev) {
      if (destroyed) return;
      if (ev.key === "Escape") {
        var shouldHandleEsc = (mode === "modal") ||
          state === "LIVE_PREVIEW" ||
          state === "RECORDING" ||
          acquiringSeq !== 0 ||
          rootEl.contains(ev.target);
        if (shouldHandleEsc) {
          ev.preventDefault();
          cancel("escape_key");
        }
        return;
      }
      if (ev.key === "Tab" && mode === "modal") {
        var focusables = getFocusableElements(rootEl);
        if (focusables.length === 0) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (ev.shiftKey) {
          if (doc.activeElement === first || !rootEl.contains(doc.activeElement)) {
            ev.preventDefault();
            focusElSafe(last);
          }
        } else {
          if (doc.activeElement === last || !rootEl.contains(doc.activeElement)) {
            ev.preventDefault();
            focusElSafe(first);
          }
        }
      }
    };

    var onPageHide = function () {
      requestSeq++;
      acquiringSeq = 0;
      releaseStream("pagehide");
    };

    var onBeforeUnload = function () {
      requestSeq++;
      acquiringSeq = 0;
      releaseStream("beforeunload");
    };

    // Stop active OR pending acquisition when tab hides (P1-3)
    var onVisChange = function () {
      if (destroyed || !doc) return;
      if (doc.visibilityState === "hidden") {
        var wasPending = acquiringSeq !== 0 && acquiringSeq === requestSeq;
        if (wasPending || state === "LIVE_PREVIEW" || state === "RECORDING") {
          requestSeq++;
          acquiringSeq = 0;
          recordSeq++;
          enterError(ERROR_CATALOG.TAB_HIDDEN, "tab_hidden");
        }
      }
    };

    var onReducedMotionChange = function (ev) {
      if (destroyed || pinnedReducedMotion) return;
      effectiveReducedMotion = Boolean(ev && ev.matches);
      syncDOMForState(state, null);
      if (state === "REVIEW") {
        startReviewLoop();
      }
    };

    openBtn.addEventListener("click", onOpenClick);
    recordBtn.addEventListener("click", onRecordClick);
    useLoopBtn.addEventListener("click", onUseLoopClick);
    retakeBtn.addEventListener("click", onRetakeClick);
    retryBtn.addEventListener("click", onRetryClick);
    classicBtn.addEventListener("click", onClassicClick);
    fallbackDoneBtn.addEventListener("click", onFallbackDoneClick);
    cancelBtn.addEventListener("click", onCancelClick);
    expDecBtn.addEventListener("click", onExpDecClick);
    expIncBtn.addEventListener("click", onExpIncClick);
    contrastBtn.addEventListener("click", onContrastClick);
    expSliderEl.addEventListener("keydown", onExpSliderKeyDown);
    expSliderEl.addEventListener("click", onExpSliderClick);

    if (doc) {
      doc.addEventListener("keydown", onDocKeyDown);
      doc.addEventListener("visibilitychange", onVisChange);
    }
    if (win) {
      win.addEventListener("pagehide", onPageHide);
      win.addEventListener("beforeunload", onBeforeUnload);
    }
    if (rmMql) {
      if (typeof rmMql.addEventListener === "function") rmMql.addEventListener("change", onReducedMotionChange);
      else if (typeof rmMql.addListener === "function") rmMql.addListener(onReducedMotionChange);
    }

    // Observe document root so ancestor/modal removal triggers auto-destroy (P0-4)
    var wasConnected = Boolean(rootEl.isConnected);
    var mutationObserver = null;
    if (typeof MutationObserver === "function" && doc) {
      var rootNode = rootEl.getRootNode ? rootEl.getRootNode() : doc;
      var observeTarget = (rootNode && rootNode.body) || (doc && doc.body) || rootNode;
      if (observeTarget) {
        mutationObserver = new MutationObserver(function () {
          if (destroyed) return;
          if (!wasConnected && rootEl.isConnected) {
            wasConnected = true;
            return;
          }
          if (wasConnected && !rootEl.isConnected) {
            destroy();
          }
        });
        try {
          mutationObserver.observe(observeTarget, { childList: true, subtree: true });
        } catch (_e) {
          mutationObserver = null;
        }
      }
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      requestSeq++;
      acquiringSeq = 0;
      recordSeq++;
      rawBytes = null;
      capturedLoop = null;
      capturedRawBits = null;

      stopReviewPlayback();
      releaseStream("destroy");

      if (mutationObserver) {
        try { mutationObserver.disconnect(); } catch (_e) {}
        mutationObserver = null;
      }
      if (doc) {
        doc.removeEventListener("keydown", onDocKeyDown);
        doc.removeEventListener("visibilitychange", onVisChange);
      }
      if (win) {
        win.removeEventListener("pagehide", onPageHide);
        win.removeEventListener("beforeunload", onBeforeUnload);
      }
      if (rmMql) {
        if (typeof rmMql.removeEventListener === "function") rmMql.removeEventListener("change", onReducedMotionChange);
        else if (typeof rmMql.removeListener === "function") rmMql.removeListener(onReducedMotionChange);
      }

      openBtn.removeEventListener("click", onOpenClick);
      recordBtn.removeEventListener("click", onRecordClick);
      useLoopBtn.removeEventListener("click", onUseLoopClick);
      retakeBtn.removeEventListener("click", onRetakeClick);
      retryBtn.removeEventListener("click", onRetryClick);
      classicBtn.removeEventListener("click", onClassicClick);
      fallbackDoneBtn.removeEventListener("click", onFallbackDoneClick);
      cancelBtn.removeEventListener("click", onCancelClick);
      expDecBtn.removeEventListener("click", onExpDecClick);
      expIncBtn.removeEventListener("click", onExpIncClick);
      contrastBtn.removeEventListener("click", onContrastClick);
      expSliderEl.removeEventListener("keydown", onExpSliderKeyDown);
      expSliderEl.removeEventListener("click", onExpSliderClick);

      if (rootEl.parentNode) {
        try { rootEl.parentNode.removeChild(rootEl); } catch (_e2) {}
      }
      if (_containerHandles && _containerHandles.get(container) === handle) {
        _containerHandles.delete(container);
      }
    }

    var handle = Object.freeze({
      getState: function () { return state; },
      getCapturedLoop: function () { return capturedLoop; },
      getExposure: function () { return exposure; },
      getHighContrast: function () { return highContrast; },
      getActiveTrackCount: getActiveTrackCount,
      openCamera: openCamera,
      startRecording: startRecording,
      useLoop: useLoop,
      retake: retake,
      cancel: cancel,
      setExposure: setExposure,
      setContrast: setContrast,
      destroy: destroy,
      unmount: destroy
    });

    if (_containerHandles) {
      _containerHandles.set(container, handle);
    }

    syncDOMForState(null, null);

    if (cfg.autoOpen === true) {
      openCamera();
    }

    return handle;
  }

  return Object.freeze({
    mountCaptureWidget: mountCaptureWidget,
    ERROR_CATALOG: ERROR_CATALOG
  });
    })(hostRoot, {
      ditherRGBAto1Bit: codec.ditherRGBAto1Bit,
      createLoopPlayer: loopPlayer.createLoopPlayer,
      bytesToBase64: codec.bytesToBase64,
    });

    // ========================================================================
    // UNIFIED PUBLIC API
    // ========================================================================
    return Object.freeze({
      WIRE_CONSTANTS: codec.WIRE_CONSTANTS,
      BAYER_4X4: codec.BAYER_4X4,
      BAYER_8X8: codec.BAYER_8X8,
      bytesToBase64: codec.bytesToBase64,
      encodeBitsToBase64: codec.bytesToBase64,
      base64ToBytes: codec.base64ToBytes,
      validateAvatarLoop: codec.validateAvatarLoop,
      sanitizeAvatarLoop: codec.sanitizeAvatarLoop,
      encodeFramesToLoop: codec.encodeFramesToLoop,
      decodeLoopToFrames: codec.decodeLoopToFrames,
      packPixelsToFrame: codec.packPixelsToFrame,
      unpackFrameToPixels: codec.unpackFrameToPixels,
      ditherRGBAto1Bit: codec.ditherRGBAto1Bit,
      createLoopPlayer: loopPlayer.createLoopPlayer,
      renderLoopFrame: loopPlayer.renderLoopFrame,
      clearPlayerCache: loopPlayer.clearPlayerCache,
      getPlayerCacheStats: loopPlayer.getPlayerCacheStats,
      isReducedMotion: loopPlayer.isReducedMotion,
      RENDER_OPTS: loopPlayer.RENDER_OPTS,
      mountCaptureWidget: captureWidget.mountCaptureWidget,
      ERROR_CATALOG: captureWidget.ERROR_CATALOG,
    });
  }
);
