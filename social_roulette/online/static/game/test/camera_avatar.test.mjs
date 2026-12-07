import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import mod from '../js/camera_avatar.js';

const OLMCameraAvatar =
  mod && typeof mod.ditherRGBAto1Bit === 'function'
    ? mod
    : mod && mod.default
      ? mod.default
      : mod;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CAMERA_AVATAR_JS_PATH = path.join(__dirname, '..', 'js', 'camera_avatar.js');

const BAYER_4X4 = new Uint8Array([
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
]);

// --- Deterministic Helpers ---

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function concatFrames(frames) {
  const out = new Uint8Array(frames.length * 512);
  for (let i = 0; i < frames.length; i++) {
    out.set(frames[i], i * 512);
  }
  return out;
}

function makeSolidFrame(byteVal) {
  return new Uint8Array(512).fill(byteVal);
}

function makeCheckerboardFrame() {
  const f = new Uint8Array(512);
  for (let y = 0; y < 64; y++) {
    const val = (y & 1) === 0 ? 0xaa : 0x55;
    for (let bx = 0; bx < 8; bx++) {
      f[y * 8 + bx] = val;
    }
  }
  return f;
}

function makeCrosshairFrames(count = 18) {
  const frames = [];
  for (let fi = 0; fi < count; fi++) {
    const f = new Uint8Array(512);
    const pos = (fi * 3) % 64;
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        if ((x === 0 && y === 0) || (x === 63 && y === 63) || x === pos || y === pos) {
          const p = y * 64 + x;
          f[p >>> 3] |= 0x80 >>> (p & 7);
        }
      }
    }
    frames.push(f);
  }
  return frames;
}

function makeDeterministicByteFrames(count = 24) {
  const frames = [];
  for (let fi = 0; fi < count; fi++) {
    const f = new Uint8Array(512);
    for (let i = 0; i < 512; i++) {
      f[i] = (fi * 37 + i * 13) & 0xff;
    }
    frames.push(f);
  }
  return frames;
}

function makeTV06Frames() {
  const frames = [];
  for (let fi = 0; fi < 6; fi++) {
    const f = new Uint8Array(512);
    f[0] |= 1 << (7 - fi);
    f[511] |= 1 << fi;
    frames.push(f);
  }
  return frames;
}

function makePVSeamFrames() {
  const frames = [];
  for (let fi = 0; fi < 7; fi++) {
    const f = new Uint8Array(512);
    f[0] = (0x80 | fi) & 0xff;
    f[1] = 0x01;
    f[510] = 0xa5;
    f[511] = (0x01 | ((fi + 1) << 4)) & 0xff;
    frames.push(f);
  }
  return frames;
}

function makePVBit8Frames() {
  const frames = [];
  for (let fi = 0; fi < 8; fi++) {
    const f = new Uint8Array(512);
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        if ((x === fi && y === fi) || (x === 7 - fi && y === 63 - fi)) {
          const p = y * 64 + x;
          f[p >>> 3] |= 0x80 >>> (p & 7);
        }
      }
    }
    frames.push(f);
  }
  return frames;
}

function makeRGBA(w, h, pixelFn) {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a = 255] = pixelFn(x, y);
      const off = (y * w + x) * 4;
      buf[off] = r;
      buf[off + 1] = g;
      buf[off + 2] = b;
      buf[off + 3] = a;
    }
  }
  return buf;
}

function makeMockCtx() {
  const calls = [];
  const ctx = {
    imageSmoothingEnabled: true,
    drawImage(surface, dx, dy, dw, dh) {
      calls.push({
        surface,
        dx,
        dy,
        dw,
        dh,
        smoothingDuringDraw: ctx.imageSmoothingEnabled,
      });
    },
  };
  return { ctx, calls };
}

function countBits(bytes) {
  let total = 0;
  for (let i = 0; i < bytes.length; i++) {
    let b = bytes[i];
    while (b) {
      total += b & 1;
      b >>>= 1;
    }
  }
  return total;
}

function assertStrict1BitRGBA(rgba) {
  assert.ok(rgba && rgba.length > 0 && rgba.length % 4 === 0, 'rgba buffer must be non-empty 4-byte aligned');
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const a = rgba[i + 3];
    assert.ok(
      (r === 0 || r === 255) && g === r && b === r && a === 255,
      `Non-1-bit pixel at offset ${i}: (${r}, ${g}, ${b}, ${a})`
    );
  }
}

// ============================================================================
// 1. UMD & PUBLIC API EXPORTS
// ============================================================================

describe('1. UMD & Public API Exports', () => {
  test('T01: exposes complete public API and normative WIRE_CONSTANTS', () => {
    assert.ok(OLMCameraAvatar && typeof OLMCameraAvatar === 'object');
    const requiredFns = [
      'ditherRGBAto1Bit',
      'validateAvatarLoop',
      'sanitizeAvatarLoop',
      'encodeFramesToLoop',
      'decodeLoopToFrames',
      'createLoopPlayer',
      'mountCaptureWidget',
    ];
    for (const fn of requiredFns) {
      assert.equal(typeof OLMCameraAvatar[fn], 'function', `Missing export: ${fn}`);
    }

    if (OLMCameraAvatar.WIRE_CONSTANTS) {
      const c = OLMCameraAvatar.WIRE_CONSTANTS;
      assert.equal(c.VERSION, 1);
      assert.equal(c.WIDTH, 64);
      assert.equal(c.HEIGHT, 64);
      assert.equal(c.BYTES_PER_FRAME, 512);
      assert.equal(c.MIN_FRAMES, 6);
      assert.equal(c.MAX_FRAMES, 24);
      assert.equal(c.DEFAULT_FRAMES, 18);
      assert.equal(c.MIN_FPS, 4);
      assert.equal(c.MAX_FPS, 8);
      assert.equal(c.DEFAULT_FPS, 6);
      assert.equal(c.MAX_SERIALIZED_BYTES, 24576);
    }
  });

  test('T02: browser UMD global attaches window.OLMCameraAvatar cleanly', () => {
    const src = fs.readFileSync(CAMERA_AVATAR_JS_PATH, 'utf8');
    const sandbox = {
      window: {},
      Uint8Array,
      Uint8ClampedArray,
      Uint32Array,
      Float32Array,
      Int32Array,
      ArrayBuffer,
      Map,
      Set,
      WeakMap,
      Math,
      Number,
      Object,
      Array,
      String,
      RegExp,
      Error,
      TypeError,
      RangeError,
      JSON,
      atob: globalThis.atob,
      btoa: globalThis.btoa,
    };
    sandbox.self = sandbox.window;
    sandbox.globalThis = sandbox.window;
    vm.runInNewContext(src, sandbox, { filename: 'camera_avatar.js' });

    const browserApi = sandbox.window.OLMCameraAvatar;
    assert.ok(browserApi && typeof browserApi === 'object', 'window.OLMCameraAvatar must be defined');
    assert.equal(typeof browserApi.ditherRGBAto1Bit, 'function');
    assert.equal(typeof browserApi.encodeFramesToLoop, 'function');
    assert.equal(typeof browserApi.decodeLoopToFrames, 'function');
    assert.equal(typeof browserApi.validateAvatarLoop, 'function');
    assert.equal(typeof browserApi.sanitizeAvatarLoop, 'function');
    assert.equal(typeof browserApi.createLoopPlayer, 'function');
    assert.equal(typeof browserApi.mountCaptureWidget, 'function');
  });
});

// ============================================================================
// 2. BITMASK ENCODE/DECODE ROUND-TRIP & PYTHON-JS CROSS-LANGUAGE PARITY
// ============================================================================

describe('2. Bitmask Codec Round-Trip & Python-JS Cross-Language Parity', () => {
  test('T03: TV-01 minimum loop (6 frames @ 4 fps, all-black, 0 pad) matches Python SHA-256', () => {
    const frames = Array.from({ length: 6 }, () => makeSolidFrame(0x00));
    const loop = OLMCameraAvatar.encodeFramesToLoop(frames, 4);
    const jsonStr = JSON.stringify(loop);

    assert.equal(loop.v, 1);
    assert.equal(loop.w, 64);
    assert.equal(loop.h, 64);
    assert.equal(loop.fps, 4);
    assert.equal(loop.frames, 6);
    assert.equal(loop.bits.length, 4096);
    assert.equal(Buffer.byteLength(jsonStr, 'utf8'), 4146);
    assert.equal(
      sha256Hex(concatFrames(frames)),
      'e80232b4d18d0bb7e794be263ba937626f383f9917d4b8a737ba893a8f752293'
    );
    assert.equal(
      sha256Hex(jsonStr),
      '1606f2e001fff5b37fb966a709d35657e46133b923899111c96ee99a0d3b853c'
    );

    const decoded = OLMCameraAvatar.decodeLoopToFrames(loop);
    assert.equal(decoded.length, 6);
    for (let i = 0; i < 6; i++) {
      assert.deepEqual(decoded[i], frames[i]);
    }
  });

  test('T04: TV-02 all-white loop with 1-char Base64 padding (7 frames @ 5 fps) matches Python', () => {
    const frames = Array.from({ length: 7 }, () => makeSolidFrame(0xff));
    const loop = OLMCameraAvatar.encodeFramesToLoop(frames, 5);
    const jsonStr = JSON.stringify(loop);

    assert.equal(loop.bits.length, 4780);
    assert.ok(loop.bits.endsWith('///8='), 'Expected canonical 1-char "=" padding ending in ///8=');
    assert.equal(Buffer.byteLength(jsonStr, 'utf8'), 4830);
    assert.equal(
      sha256Hex(jsonStr),
      '479d79d366adc548203b31a6069f7a28337bd476949c84afdce5ee371d395e2c'
    );

    const decoded = OLMCameraAvatar.decodeLoopToFrames(loop);
    assert.equal(decoded.length, 7);
    assert.equal(
      sha256Hex(concatFrames(decoded)),
      '92feb2e31d43ffb2ce5935a4a58559c35aa422cf7e6f829ddaa5aef1a69190c9'
    );
  });

  test('T05: TV-03 1x1 checkerboard with 2-char Base64 padding (8 frames @ 6 fps) matches Python', () => {
    const frames = Array.from({ length: 8 }, () => makeCheckerboardFrame());
    const loop = OLMCameraAvatar.encodeFramesToLoop(frames, 6);
    const jsonStr = JSON.stringify(loop);

    assert.equal(loop.bits.length, 5464);
    assert.ok(loop.bits.startsWith('qqqqqqqqqqpVVVVVVVVVVaqqqqqqqqqqVVVVVVVVVVWqqqqq'));
    assert.ok(loop.bits.endsWith('VVWqqqqqqqqqqlVVVVVVVVVVqqqqqqqqqqpVVVVVVVVVVQ=='));
    assert.equal(Buffer.byteLength(jsonStr, 'utf8'), 5514);
    assert.equal(
      sha256Hex(jsonStr),
      '2b6cc34da4ee2927e8d9b4ffa01479490fec44d72fe63262d5e3a1291e5474f8'
    );

    const decoded = OLMCameraAvatar.decodeLoopToFrames(loop);
    assert.equal(
      sha256Hex(concatFrames(decoded)),
      '79de488334abaabf5d4b9ba966836135fd64f04f8ec26cdce210f3f381379dd2'
    );
  });

  test('T06: TV-04 default 3-second crosshair loop (18 frames @ 6 fps, <= 24576 B) matches Python', () => {
    const frames = makeCrosshairFrames(18);
    const loop = OLMCameraAvatar.encodeFramesToLoop(frames, 6);
    const jsonStr = JSON.stringify(loop);

    assert.equal(loop.frames, 18);
    assert.equal(loop.fps, 6);
    assert.equal(loop.bits.length, 12288);
    assert.equal(Buffer.byteLength(jsonStr, 'utf8'), 12339);
    assert.ok(Buffer.byteLength(jsonStr, 'utf8') <= 24576);
    assert.ok(loop.bits.startsWith('//////////+AAAAAAAAAAIAAAAAAAAAAgAAAAAAAAACAAAAA'));
    assert.ok(loop.bits.endsWith('AAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAB'));
    assert.equal(
      sha256Hex(jsonStr),
      'e352265e48882bff11534f1599fa7574a2948ff62273a99dae928ed19891652d'
    );

    const decoded = OLMCameraAvatar.decodeLoopToFrames(loop);
    assert.equal(
      sha256Hex(concatFrames(decoded)),
      'ed02fcb9a1cc314e21b0adec97add8fb67990e7a9e979beae3ead84b0029c1aa'
    );
  });

  test('T07: TV-05 maximum loop (24 frames @ 8 fps, 12288 raw B) matches Python without stack overflow', () => {
    const frames = makeDeterministicByteFrames(24);
    const loop = OLMCameraAvatar.encodeFramesToLoop(frames, 8);
    const jsonStr = JSON.stringify(loop);

    assert.equal(loop.bits.length, 16384);
    assert.equal(Buffer.byteLength(jsonStr, 'utf8'), 16435);
    assert.ok(Buffer.byteLength(jsonStr, 'utf8') <= 24576);
    assert.equal(
      sha256Hex(jsonStr),
      '8cd7ddf3a7cf06f8f76c0af77455088174eb75344b9fef3a0fcff98f0822a3f9'
    );

    const decoded = OLMCameraAvatar.decodeLoopToFrames(loop);
    assert.equal(decoded.length, 24);
    assert.equal(
      sha256Hex(concatFrames(decoded)),
      '8e60489b920639d9205de99f2a5ca0b61e8fca9eeffc7a18609e656fc069f249'
    );
  });

  test('T08: TV-06, PV-SEAM & PV-BIT8 MSB bit-position and frame-seam vectors match Python', () => {
    const loop06 = OLMCameraAvatar.encodeFramesToLoop(makeTV06Frames(), 6);
    assert.equal(
      sha256Hex(JSON.stringify(loop06)),
      '1505daaa75521523594d6355b45e108c6829507d704f9b2430a3e7fd51f36559'
    );

    const loopSeam = OLMCameraAvatar.encodeFramesToLoop(makePVSeamFrames(), 7);
    assert.ok(loopSeam.bits.startsWith('gAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'));
    assert.ok(loopSeam.bits.endsWith('AAAAAAAAAAAAAAAAAAAAAAAAAAAApXE='));
    assert.equal(
      sha256Hex(JSON.stringify(loopSeam)),
      '39b42d068c2c3f6dca0837fdf3639c3557d6b57aab6fca76fe16d4c77432b27d'
    );

    const loopBit8 = OLMCameraAvatar.encodeFramesToLoop(makePVBit8Frames(), 8);
    assert.equal(
      sha256Hex(JSON.stringify(loopBit8)),
      'cb8e9787651ac29ce3edaa1315b40418fb8950b401713a58a9d11c0a60af0f52'
    );
  });

  test('T09: decodeLoopToFrames returns independent 512-byte buffers & encodeFramesToLoop is byteOffset-safe', () => {
    // APV-12: verify no subarray aliasing on decode
    const seamLoop = OLMCameraAvatar.encodeFramesToLoop(makePVSeamFrames(), 7);
    const decoded = OLMCameraAvatar.decodeLoopToFrames(seamLoop);
    assert.equal(decoded.length, 7);
    const origFrame1Byte0 = decoded[1][0];
    decoded[0][0] ^= 0xff;
    assert.equal(decoded[1][0], origFrame1Byte0);
    assert.equal(decoded[0].byteLength, 512);
    assert.equal(decoded[0].buffer.byteLength, 512, 'Decoded frame must not alias full multi-frame ArrayBuffer');

    // PR-09: sliced views with non-zero byteOffset into larger shared buffer
    const bigBacking = new Uint8Array(512 * 8).fill(0xee);
    const slicedFrames = [];
    for (let i = 0; i < 6; i++) {
      const slice = bigBacking.subarray((i + 1) * 512, (i + 2) * 512);
      slice.fill(i);
      slicedFrames.push(slice);
    }
    const encoded = OLMCameraAvatar.encodeFramesToLoop(slicedFrames, 6);
    const roundTripped = OLMCameraAvatar.decodeLoopToFrames(encoded);
    for (let i = 0; i < 6; i++) {
      assert.equal(roundTripped[i][0], i);
      assert.equal(roundTripped[i][511], i);
    }
  });
});

// ============================================================================
// 3. STRICT VALIDATION, SANITIZATION & ADVERSARIAL FUZZ / DoS REJECTION
// ============================================================================

describe('3. Strict Validation, Sanitization & Fuzz/DoS Rejection', () => {
  const validTV01 = OLMCameraAvatar.encodeFramesToLoop(
    Array.from({ length: 6 }, () => makeSolidFrame(0x00)),
    4
  );

  test('T10: null/undefined pass-through, canonical key order (APV-10), and fresh defensive copy', () => {
    assert.equal(OLMCameraAvatar.validateAvatarLoop(null), null);
    assert.equal(OLMCameraAvatar.validateAvatarLoop(undefined), null);
    assert.equal(OLMCameraAvatar.sanitizeAvatarLoop(null), null);
    assert.equal(OLMCameraAvatar.sanitizeAvatarLoop(undefined), null);

    // Reversed key order canonicalizes to exact TV-01 json_sha256
    const reversed = {
      bits: validTV01.bits,
      frames: validTV01.frames,
      fps: validTV01.fps,
      h: validTV01.h,
      w: validTV01.w,
      v: validTV01.v,
    };
    const norm = OLMCameraAvatar.validateAvatarLoop(reversed);
    assert.notEqual(norm, reversed);
    assert.deepEqual(Object.keys(norm), ['v', 'w', 'h', 'fps', 'frames', 'bits']);
    assert.equal(
      sha256Hex(JSON.stringify(norm)),
      '1606f2e001fff5b37fb966a709d35657e46133b923899111c96ee99a0d3b853c'
    );
  });

  test('T11: rejects non-plain objects, missing keys, extra keys, and prototype smuggling (NV-01..03)', () => {
    const nonObjects = [[], 'abc', 42, true, false, new Date(), new Uint8Array(10)];
    for (const bad of nonObjects) {
      assert.throws(() => OLMCameraAvatar.validateAvatarLoop(bad));
    }

    // Missing required key
    const missingBits = { v: 1, w: 64, h: 64, fps: 4, frames: 6 };
    assert.throws(() => OLMCameraAvatar.validateAvatarLoop(missingBits), /missing required keys/i);

    // Extra unknown key
    const withExtra = { ...validTV01, extra: 1 };
    assert.throws(() => OLMCameraAvatar.validateAvatarLoop(withExtra), /unknown keys/i);

    // Mutated prototype object (PR-07)
    const protoSmuggle = Object.assign(Object.create({ polluted: 1 }), validTV01);
    assert.throws(() => OLMCameraAvatar.validateAvatarLoop(protoSmuggle));
  });

  test('T12: rejects bad types, bad version, non-64x64 dimensions, and out-of-range fps/frames (NV-04..13)', () => {
    const cases = [
      [{ ...validTV01, v: true }, /integer/i],
      [{ ...validTV01, fps: 6.5 }, /integer/i],
      [{ ...validTV01, w: '64' }, /integer/i],
      [{ ...validTV01, v: 0 }, /v must be 1/i],
      [{ ...validTV01, v: 2 }, /v must be 1/i],
      [{ ...validTV01, w: 32, h: 64 }, /64x64/i],
      [{ ...validTV01, w: 64, h: 128 }, /64x64/i],
      [{ ...validTV01, fps: 3 }, /fps/i],
      [{ ...validTV01, fps: 9 }, /fps/i],
      [{ ...validTV01, frames: 5 }, /frames/i],
      [{ ...validTV01, frames: 25 }, /frames/i],
    ];
    for (const [payload, pattern] of cases) {
      assert.throws(() => OLMCameraAvatar.validateAvatarLoop(payload), pattern);
    }
  });

  test('T13: rejects invalid, non-canonical, unpadded, whitespace, and URL-safe Base64 (APV-01..07)', () => {
    const tv02 = OLMCameraAvatar.encodeFramesToLoop(
      Array.from({ length: 7 }, () => makeSolidFrame(0xff)),
      5
    );
    const tv03 = OLMCameraAvatar.encodeFramesToLoop(
      Array.from({ length: 8 }, () => makeCheckerboardFrame()),
      6
    );

    const badPayloads = [
      { ...validTV01, bits: null },
      { ...validTV01, bits: 12345 },
      { ...validTV01, bits: '' },
      { ...validTV01, bits: validTV01.bits + '\n' }, // APV-01
      { ...validTV01, bits: validTV01.bits.slice(0, -1) + '\n' }, // APV-02
      { ...validTV01, bits: 'AAAA\n' + validTV01.bits.slice(4) },
      { ...validTV01, bits: '!!!!' + validTV01.bits.slice(4) },
      { ...validTV01, bits: validTV01.bits + '=' }, // APV-05 excess pad
      { ...tv02, bits: tv02.bits.slice(0, -2) + '9=' }, // APV-03 non-canonical 1-pad
      { ...tv03, bits: tv03.bits.slice(0, -3) + 'R==' }, // APV-04 non-canonical 2-pad
      { ...tv03, bits: tv03.bits.slice(0, -2) }, // APV-06 unpadded
      { ...tv02, bits: tv02.bits.replace(/\//g, '_').replace(/\+/g, '-') }, // APV-07 URL-safe
    ];

    for (const payload of badPayloads) {
      assert.throws(() => OLMCameraAvatar.validateAvatarLoop(payload), /base64/i);
    }
  });

  test('T14: rejects raw byte-length mismatches (too short & too long, NV-20..21)', () => {
    const shortBits = Buffer.alloc(3071, 0).toString('base64');
    const longBits = Buffer.alloc(3584, 0).toString('base64');

    assert.throws(
      () => OLMCameraAvatar.validateAvatarLoop({ ...validTV01, frames: 6, bits: shortBits }),
      /byte length mismatch/i
    );
    assert.throws(
      () => OLMCameraAvatar.validateAvatarLoop({ ...validTV01, frames: 6, bits: longBits }),
      /byte length mismatch/i
    );
  });

  test('T15: rejects oversized DoS payloads and UTF-8 astral-Unicode cap (NV-22, APV-08..09)', () => {
    const tv04Base = { v: 1, w: 64, h: 64, fps: 6, frames: 18 };
    const overPayloads = [
      { ...tv04Base, bits: 'A'.repeat(24526) }, // APV-09: 24526 + 51 = 24577 > 24576
      { ...validTV01, bits: 'A'.repeat(24540) }, // NV-22
      { ...validTV01, bits: 'A'.repeat(1_000_000) }, // 1 MB DoS
      { ...validTV01, bits: '😀'.repeat(13000) }, // APV-08: 52,000 UTF-8 bytes
    ];

    const t0 = performance.now();
    for (const payload of overPayloads) {
      assert.throws(() => OLMCameraAvatar.validateAvatarLoop(payload), /24576|exceeds|size/i);
    }
    const elapsed = performance.now() - t0;
    assert.ok(elapsed < 100, `DoS cap checks should be O(1)/fast, took ${elapsed.toFixed(2)}ms`);
  });

  test('T16: sanitizeAvatarLoop never throws and returns null on all corrupt payloads', () => {
    const corrupt = [
      null,
      undefined,
      42,
      'corrupt',
      [],
      { v: 2, w: 64, h: 64, fps: 6, frames: 18, bits: 'AAAA' },
      { ...validTV01, bits: 'A'.repeat(50000) },
      { ...validTV01, extra: 'smuggle' },
      { ...validTV01, frames: 18 },
    ];
    for (const item of corrupt) {
      assert.equal(OLMCameraAvatar.sanitizeAvatarLoop(item), null);
    }
    const clean = OLMCameraAvatar.sanitizeAvatarLoop(validTV01);
    assert.deepEqual(clean, validTV01);
  });

  test('T17: decodeLoopToFrames(null) & encodeFramesToLoop bad-arg rejection', () => {
    assert.throws(() => OLMCameraAvatar.decodeLoopToFrames(null));
    assert.throws(() => OLMCameraAvatar.decodeLoopToFrames(undefined));

    const f512 = makeSolidFrame(0);
    assert.throws(() => OLMCameraAvatar.encodeFramesToLoop(f512, 6)); // bare Uint8Array
    assert.throws(() => OLMCameraAvatar.encodeFramesToLoop(Array(5).fill(f512), 6));
    assert.throws(() => OLMCameraAvatar.encodeFramesToLoop(Array(25).fill(f512), 6));
    assert.throws(() => OLMCameraAvatar.encodeFramesToLoop(Array(6).fill(f512), 3));
    assert.throws(() => OLMCameraAvatar.encodeFramesToLoop(Array(6).fill(f512), 9));
    assert.throws(() => OLMCameraAvatar.encodeFramesToLoop(Array(6).fill(f512), 6.5));
    assert.throws(() => OLMCameraAvatar.encodeFramesToLoop([...Array(5).fill(f512), new Uint8Array(511)], 6));
    assert.throws(() => OLMCameraAvatar.encodeFramesToLoop([...Array(5).fill(f512), new Uint8Array(513)], 6));
  });

  test('T18: deterministic fuzz suite (100 adversarial mutations) cleanly rejected', () => {
    let seed = 0x5eed1234;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    for (let i = 0; i < 100; i++) {
      const mode = i % 5;
      let mutated;
      if (mode === 0) {
        mutated = { ...validTV01, frames: 6 + (i % 18) + 1 }; // frames != decoded bytes
      } else if (mode === 1) {
        const cut = Math.max(1, Math.floor(rand() * 100));
        mutated = { ...validTV01, bits: validTV01.bits.slice(0, validTV01.bits.length - cut) };
      } else if (mode === 2) {
        const pos = Math.floor(rand() * validTV01.bits.length);
        mutated = {
          ...validTV01,
          bits: validTV01.bits.slice(0, pos) + '@' + validTV01.bits.slice(pos + 1),
        };
      } else if (mode === 3) {
        mutated = { ...validTV01, w: 64 + (i % 7) + 1 };
      } else {
        mutated = { ...validTV01, [`k${i}`]: i };
      }
      assert.throws(() => OLMCameraAvatar.validateAvatarLoop(mutated));
      assert.equal(OLMCameraAvatar.sanitizeAvatarLoop(mutated), null);
    }
  });
});

// ============================================================================
// 4. REAL-TIME 1-BIT BAYER DITHER ENGINE (ditherRGBAto1Bit)
// ============================================================================

describe('4. Real-Time 1-Bit Bayer Dithering Engine (ditherRGBAto1Bit)', () => {
  test('T19: produces strictly 2-color #000000/#FFFFFF RGBA & 512-byte bitmask for 4x4 and 8x8 Bayer', () => {
    // Rich full-spectrum noisy RGB image (including warm skin/gold tones)
    const noisy = makeRGBA(128, 96, (x, y) => [
      (x * 17 + y * 31) & 0xff,
      (x * 43 + y * 13 + 80) & 0xff,
      (x * 7 + y * 59 + 40) & 0xff,
      255,
    ]);

    for (const matrix of [4, 8]) {
      const res = OLMCameraAvatar.ditherRGBAto1Bit(noisy, 128, 96, 64, 64, {
        matrix,
        previewRgba: true,
      });
      assert.ok(res.bits instanceof Uint8Array);
      assert.equal(res.bits.length, 512);
      assert.ok(res.rgba instanceof Uint8ClampedArray || res.rgba instanceof Uint8Array);
      assert.equal(res.rgba.length, 64 * 64 * 4);
      assertStrict1BitRGBA(res.rgba);

      // Verify bitmask matches RGBA pixel-for-pixel (MSB-first)
      for (let p = 0; p < 4096; p++) {
        const bit = (res.bits[p >>> 3] & (0x80 >>> (p & 7))) ? 1 : 0;
        const pxVal = res.rgba[p * 4];
        assert.equal(pxVal, bit ? 255 : 0);
      }
    }
  });

  test('T20: center-crops 16:9, 4:3, 9:16, and 1:1 aspect ratios to exact 1:1 square', () => {
    const aspects = [
      [160, 90],  // 16:9 landscape
      [120, 90],  // 4:3 classic webcam
      [90, 160],  // 9:16 portrait mobile
      [64, 64],   // 1:1 square
    ];

    for (const [sw, sh] of aspects) {
      const cs = Math.min(sw, sh);
      const cx = Math.floor((sw - cs) / 2);
      const cy = Math.floor((sh - cs) / 2);

      // Center square is pure black; outside pillars/bars are pure white
      const buf = makeRGBA(sw, sh, (x, y) => {
        const inCenter = x >= cx && x < cx + cs && y >= cy && y < cy + cs;
        const v = inCenter ? 0 : 255;
        return [v, v, v, 255];
      });

      const res = OLMCameraAvatar.ditherRGBAto1Bit(buf, sw, sh, 64, 64, { previewRgba: true });
      assert.equal(countBits(res.bits), 0, `Aspect ${sw}x${sh} leaked white pixels from outside center square`);
      assertStrict1BitRGBA(res.rgba);
    }
  });

  test('T21: horizontal mirror toggle (mirror: true default vs mirror: false)', () => {
    // Left half pure white, right half pure black
    const split = makeRGBA(64, 64, (x) => {
      const v = x < 32 ? 255 : 0;
      return [v, v, v, 255];
    });

    const mirroredDefault = OLMCameraAvatar.ditherRGBAto1Bit(split, 64, 64, 64, 64, { autoLevels: false });
    const unmirrored = OLMCameraAvatar.ditherRGBAto1Bit(split, 64, 64, 64, 64, {
      mirror: false,
      autoLevels: false,
    });

    // Unmirrored: bytes 0..3 of row 0 are 0xFF, bytes 4..7 are 0x00
    assert.equal(unmirrored.bits[0], 0xff);
    assert.equal(unmirrored.bits[3], 0xff);
    assert.equal(unmirrored.bits[4], 0x00);
    assert.equal(unmirrored.bits[7], 0x00);

    // Mirrored (default): bytes 0..3 of row 0 are 0x00, bytes 4..7 are 0xFF
    assert.equal(mirroredDefault.bits[0], 0x00);
    assert.equal(mirroredDefault.bits[3], 0x00);
    assert.equal(mirroredDefault.bits[4], 0xff);
    assert.equal(mirroredDefault.bits[7], 0xff);

    // Single top-left pixel (0,0) check
    const single = makeRGBA(64, 64, (x, y) => (x === 0 && y === 0 ? [255, 255, 255, 255] : [0, 0, 0, 255]));
    const rOff = OLMCameraAvatar.ditherRGBAto1Bit(single, 64, 64, 64, 64, { mirror: false, autoLevels: false });
    const rOn = OLMCameraAvatar.ditherRGBAto1Bit(single, 64, 64, 64, 64, { mirror: true, autoLevels: false });
    assert.equal(rOff.bits[0], 0x80);
    assert.equal(rOn.bits[7], 0x01);
  });

  test('T22: exposure (-2..+2) is strictly monotonic and clamps out-of-range values', () => {
    const ramp = makeRGBA(64, 64, (x) => {
      const v = Math.round((x / 63) * 255);
      return [v, v, v, 255];
    });

    const exposures = [-2, -1, 0, 1, 2];
    const counts = exposures.map((exposure) =>
      countBits(OLMCameraAvatar.ditherRGBAto1Bit(ramp, 64, 64, 64, 64, { exposure, autoLevels: false }).bits)
    );

    for (let i = 1; i < counts.length; i++) {
      assert.ok(
        counts[i] > counts[i - 1],
        `Expected exposure ${exposures[i]} (${counts[i]}) > ${exposures[i - 1]} (${counts[i - 1]})`
      );
    }

    // Out-of-range clamping
    const clampedLo = countBits(
      OLMCameraAvatar.ditherRGBAto1Bit(ramp, 64, 64, 64, 64, { exposure: -99, autoLevels: false }).bits
    );
    const clampedHi = countBits(
      OLMCameraAvatar.ditherRGBAto1Bit(ramp, 64, 64, 64, 64, { exposure: 99, autoLevels: false }).bits
    );
    assert.equal(clampedLo, counts[0]);
    assert.equal(clampedHi, counts[4]);
  });

  test('T23: contrast ("high" vs "normal") deepens shadow/highlight separation on midtone ramp', () => {
    const midRamp = makeRGBA(64, 64, (x) => {
      const v = 70 + Math.round((x / 63) * 115); // [70..185]
      return [v, v, v, 255];
    });

    const norm = OLMCameraAvatar.ditherRGBAto1Bit(midRamp, 64, 64, 64, 64, {
      mirror: false,
      autoLevels: false,
      contrast: 'normal',
      previewRgba: true,
    });
    const high = OLMCameraAvatar.ditherRGBAto1Bit(midRamp, 64, 64, 64, 64, {
      mirror: false,
      autoLevels: false,
      contrast: 'high',
      previewRgba: true,
    });

    assertStrict1BitRGBA(norm.rgba);
    assertStrict1BitRGBA(high.rgba);

    // Count pure-black (0x00) and pure-white (0xFF) octets; high contrast must have strictly more
    const countExtremeBytes = (bits) => {
      let c = 0;
      for (let i = 0; i < bits.length; i++) {
        if (bits[i] === 0x00 || bits[i] === 0xff) c++;
      }
      return c;
    };
    assert.ok(
      countExtremeBytes(high.bits) > countExtremeBytes(norm.bits),
      'High contrast must produce more solid black/white extreme octets than normal contrast'
    );
  });

  test('T24: percentile auto-levels recovers facial contrast in dim rooms', () => {
    const dimRoom = makeRGBA(64, 64, (x) => {
      const v = 16 + Math.round((x / 63) * 60); // dim room [16..76]
      return [v, v, v, 255];
    });

    const withAuto = OLMCameraAvatar.ditherRGBAto1Bit(dimRoom, 64, 64, 64, 64, { autoLevels: true });
    const withoutAuto = OLMCameraAvatar.ditherRGBAto1Bit(dimRoom, 64, 64, 64, 64, { autoLevels: false });

    const autoRatio = countBits(withAuto.bits) / 4096;
    const rawRatio = countBits(withoutAuto.bits) / 4096;
    assert.ok(autoRatio >= 0.35 && autoRatio <= 0.65, `Expected auto-levels whiteRatio in [0.35,0.65], got ${autoRatio}`);
    assert.ok(rawRatio < 0.25, `Expected raw dim room whiteRatio < 0.25, got ${rawRatio}`);
  });

  test('T25: flat solid-color frames are divide-by-zero safe with zero NaN', () => {
    const black = makeRGBA(64, 64, () => [0, 0, 0, 255]);
    const white = makeRGBA(64, 64, () => [255, 255, 255, 255]);
    const gray = makeRGBA(64, 64, () => [128, 128, 128, 255]);

    const rB = OLMCameraAvatar.ditherRGBAto1Bit(black, 64, 64, 64, 64, { autoLevels: true, previewRgba: true });
    const rW = OLMCameraAvatar.ditherRGBAto1Bit(white, 64, 64, 64, 64, { autoLevels: true, previewRgba: true });
    const rG = OLMCameraAvatar.ditherRGBAto1Bit(gray, 64, 64, 64, 64, { autoLevels: true, previewRgba: true });

    assert.equal(countBits(rB.bits), 0);
    assert.equal(countBits(rW.bits), 4096);
    assert.equal(countBits(rG.bits), 2048);
    assertStrict1BitRGBA(rB.rgba);
    assertStrict1BitRGBA(rW.rgba);
    assertStrict1BitRGBA(rG.rgba);

    // Uniform 50% gray produces exact 0xAA / 0x55 Bayer checkerboard
    for (let y = 0; y < 64; y++) {
      const expected = (y & 1) === 0 ? 0xaa : 0x55;
      for (let bx = 0; bx < 8; bx++) {
        assert.equal(rG.bits[y * 8 + bx], expected);
      }
    }

    if (rB.stats) {
      for (const val of Object.values(rB.stats)) {
        assert.ok(Number.isFinite(val), `Non-finite stat detected: ${val}`);
      }
    }
  });

  test('T26: pre-allocated scratch buffers (outBits, outRgba, lumaScratch, histScratch) reuse cleanly', () => {
    const src = makeRGBA(64, 64, (x, y) => [(x * 4) & 255, (y * 4) & 255, 128, 255]);
    const outBits = new Uint8Array(512).fill(0xff); // pre-dirtied to catch stale-bit bugs
    const outRgba = new Uint8ClampedArray(64 * 64 * 4).fill(123);
    const lumaScratch = new Float32Array(64 * 64);
    const histScratch = new Uint32Array(256);

    const fresh = OLMCameraAvatar.ditherRGBAto1Bit(src, 64, 64, 64, 64, { previewRgba: true });
    const reused = OLMCameraAvatar.ditherRGBAto1Bit(src, 64, 64, 64, 64, {
      outBits,
      outRgba,
      lumaScratch,
      histScratch,
    });

    assert.equal(reused.bits, outBits);
    assert.equal(reused.rgba, outRgba);
    assert.deepEqual(reused.bits, fresh.bits);
    assert.deepEqual(reused.rgba, fresh.rgba);
  });

  test('T27: end-to-end 18-frame dither -> encode -> validate -> decode pipeline stays <= 24576 B', () => {
    const captured = [];
    for (let f = 0; f < 18; f++) {
      const frameRgba = makeRGBA(160, 90, (x, y) => {
        const dx = x - 80 + (f - 9);
        const dy = y - 45;
        const d = Math.hypot(dx, dy);
        const v = d < 32 ? Math.max(0, Math.min(255, Math.round(255 - d * 6))) : 12;
        return [v, v, v, 255];
      });
      const { bits } = OLMCameraAvatar.ditherRGBAto1Bit(frameRgba, 160, 90, 64, 64);
      captured.push(bits);
    }

    const wire = OLMCameraAvatar.encodeFramesToLoop(captured, 6);
    const validated = OLMCameraAvatar.validateAvatarLoop(wire);
    assert.ok(Buffer.byteLength(JSON.stringify(validated), 'utf8') <= 24576);
    const decoded = OLMCameraAvatar.decodeLoopToFrames(validated);
    assert.equal(decoded.length, 18);
    for (let i = 0; i < 18; i++) {
      assert.deepEqual(decoded[i], captured[i]);
    }
  });
});

// ============================================================================
// 5. RELIQUARY LOOP PLAYER (createLoopPlayer & renderFrame)
// ============================================================================

describe('5. Reliquary Loop Player (createLoopPlayer, reducedMotion & veiled)', () => {
  // Build 18 distinct frames (frame 0 = all-white, frames 1..17 = unique crosshair patterns)
  const animFrames = makeCrosshairFrames(18);
  animFrames[0] = makeSolidFrame(0xff); // distinct all-white frame 0 for crystal-clear freeze/veil verification
  const animLoop = OLMCameraAvatar.encodeFramesToLoop(animFrames, 6);

  test('T28: createLoopPlayer returns null safely on invalid inputs and valid player on valid loop', () => {
    assert.equal(OLMCameraAvatar.createLoopPlayer(null), null);
    assert.equal(OLMCameraAvatar.createLoopPlayer(undefined), null);
    assert.equal(OLMCameraAvatar.createLoopPlayer({ v: 2, w: 64, h: 64, fps: 6, frames: 18, bits: 'AAAA' }), null);
    assert.equal(OLMCameraAvatar.createLoopPlayer({ ...animLoop, bits: 'BAD!!' }), null);

    const player = OLMCameraAvatar.createLoopPlayer(animLoop);
    assert.ok(player && typeof player === 'object');
    assert.equal(player.width, 64);
    assert.equal(player.height, 64);
    assert.equal(player.fps, 6);
    assert.equal(player.frameCount, 18);
    assert.equal(player.durationMs, 3000);
    assert.equal(typeof player.renderFrame, 'function');
  });

  test('T29: cycles frames deterministically by nowMs and enforces imageSmoothingEnabled = false', () => {
    const player = OLMCameraAvatar.createLoopPlayer(animLoop);
    assert.ok(player);

    if (typeof player.resolveFrameIndex === 'function') {
      assert.equal(player.resolveFrameIndex(0), 0);
      assert.equal(player.resolveFrameIndex(166), 0);
      assert.equal(player.resolveFrameIndex(167), 1);
      assert.equal(player.resolveFrameIndex(1000), 6);
      assert.equal(player.resolveFrameIndex(2999), 17);
      assert.equal(player.resolveFrameIndex(3000), 0);
      assert.equal(player.resolveFrameIndex(-167), 16);
      assert.equal(player.resolveFrameIndex(NaN), 0);
      assert.equal(player.resolveFrameIndex(undefined), 0);
    }

    const { ctx, calls } = makeMockCtx();
    ctx.imageSmoothingEnabled = true;

    assert.equal(player.renderFrame(ctx, 10.4, 20.6, 72, 72, 0), true);
    assert.equal(player.renderFrame(ctx, 10, 20, 72, 72, 167), true);
    assert.equal(player.renderFrame(ctx, 10, 20, 72, 72, 1000), true);
    assert.equal(player.renderFrame(ctx, 10, 20, 72, 72, 3000), true);

    assert.equal(calls.length, 4);
    // Smoothing forced false during drawImage and restored afterward
    for (const c of calls) {
      assert.equal(c.smoothingDuringDraw, false);
    }
    assert.equal(ctx.imageSmoothingEnabled, true);
    // Integer coordinate snapping
    assert.equal(calls[0].dx, 10);
    assert.equal(calls[0].dy, 21);
    // Frame 0 (t=0) and Frame 0 (t=3000) share the same surface; Frame 1 (t=167) and Frame 6 (t=1000) differ
    assert.equal(calls[0].surface, calls[3].surface);
    assert.notEqual(calls[0].surface, calls[1].surface);
    assert.notEqual(calls[1].surface, calls[2].surface);

    // Invalid ctx or zero-area rect returns false safely
    assert.equal(player.renderFrame(null, 0, 0, 64, 64, 0), false);
    assert.equal(player.renderFrame(ctx, 0, 0, 0, 64, 0), false);
  });

  test('T30: opts.reducedMotion freezes cleanly on frame 0 across all timestamps', () => {
    const player = OLMCameraAvatar.createLoopPlayer(animLoop);
    const { ctx, calls } = makeMockCtx();

    const frame0Call = [];
    player.renderFrame(ctx, 0, 0, 64, 64, 0);
    frame0Call.push(calls[0].surface);

    for (const t of [0, 167, 500, 1500, 2900]) {
      if (typeof player.resolveFrameIndex === 'function') {
        assert.equal(player.resolveFrameIndex(t, { reducedMotion: true }), 0);
      }
      player.renderFrame(ctx, 0, 0, 64, 64, t, { reducedMotion: true });
    }

    for (let i = 1; i < calls.length; i++) {
      assert.equal(calls[i].surface, frame0Call[0], 'reducedMotion must always render frame 0 surface');
    }
  });

  test('T31: opts.veiled (claimed default) freezes on frame 0 with 1-bit dark Bayer 4x4 veil', () => {
    const player = OLMCameraAvatar.createLoopPlayer(animLoop);
    const { ctx, calls } = makeMockCtx();

    player.renderFrame(ctx, 0, 0, 64, 64, 0); // unveiled frame 0 (all white)
    player.renderFrame(ctx, 0, 0, 64, 64, 0, { veiled: true });
    player.renderFrame(ctx, 0, 0, 64, 64, 1500, { veiled: true });
    player.renderFrame(ctx, 0, 0, 64, 64, 2800, { veiled: true });

    if (typeof player.resolveFrameIndex === 'function') {
      assert.equal(player.resolveFrameIndex(1500, { veiled: true }), 0);
    }

    // All veiled calls must reuse the exact same frozen veiled frame-0 surface
    assert.equal(calls[1].surface, calls[2].surface);
    assert.equal(calls[2].surface, calls[3].surface);
    assert.notEqual(calls[1].surface, calls[0].surface);

    // Inspect headless PixelSurface64 data: strictly #000000/#FFFFFF and darkened by Bayer 4x4 (10/16 = 62.5% black)
    const surf = calls[1].surface;
    if (surf && surf.data) {
      assertStrict1BitRGBA(surf.data);
      let blackPixels = 0;
      for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
          const off = (y * 64 + x) * 4;
          const r = surf.data[off];
          if (r === 0) blackPixels++;
          if (BAYER_4X4[((y & 3) << 2) | (x & 3)] < 10) {
            assert.equal(r, 0, `Expected Bayer shroud black pixel at (${x},${y})`);
          }
        }
      }
      assert.equal(blackPixels, 4096 * (10 / 16), 'Veiled all-white frame 0 must have exact 10/16 Bayer darkness');
    }
  });

  test('T32: opts.veiled with veilMode "shade" enforces 0% #FFFFFF & two-tier cache avoids re-decode', () => {
    if (typeof OLMCameraAvatar.clearPlayerCache === 'function') {
      OLMCameraAvatar.clearPlayerCache();
    }

    const player1 = OLMCameraAvatar.createLoopPlayer(animLoop);
    const player2 = OLMCameraAvatar.createLoopPlayer(animLoop); // Tier-1 WeakMap hit
    const clonedLoop = JSON.parse(JSON.stringify(animLoop));
    const player3 = OLMCameraAvatar.createLoopPlayer(clonedLoop); // Tier-2 content-hash hit

    assert.equal(player1, player2, 'Same loop object reference should hit Tier-1 WeakMap cache');
    assert.equal(player1, player3, 'Cloned JSON loop should hit Tier-2 content-hash cache');

    if (typeof OLMCameraAvatar.getPlayerCacheStats === 'function') {
      const stats = OLMCameraAvatar.getPlayerCacheStats();
      assert.equal(stats.misses, 1);
      assert.ok(stats.hitsWeak >= 1);
      assert.ok(stats.hitsHash >= 1);
    }

    // SHADE veil check: frozen on frame 0, strictly #000000 and #666666 (0% #FFFFFF, 0% #C8102E)
    const { ctx, calls } = makeMockCtx();
    player1.renderFrame(ctx, 0, 0, 64, 64, 1500, { veiled: true, veilMode: 'shade' });
    player1.renderFrame(ctx, 0, 0, 64, 64, 2900, { veiled: true, veilMode: 'shade' });
    assert.equal(calls[0].surface, calls[1].surface);

    const surf = calls[0].surface;
    if (surf && surf.data) {
      let ashPixels = 0;
      for (let i = 0; i < surf.data.length; i += 4) {
        const r = surf.data[i];
        const g = surf.data[i + 1];
        const b = surf.data[i + 2];
        const a = surf.data[i + 3];
        assert.ok(
          (r === 0 || r === 0x66) && g === r && b === r && a === 255,
          `SHADE pixel must be #000000 or #666666 only, got (${r},${g},${b},${a})`
        );
        if (r === 0x66) ashPixels++;
      }
      assert.equal(ashPixels, 4096 * (12 / 16), 'SHADE veiled all-white frame 0 must have exact 12/16 #666666 pixels');
    }
  });

  test('T33: renderFrame guards NaN/Infinity coords, timestamp overflow, and restores ctx on throw', () => {
    const player = OLMCameraAvatar.createLoopPlayer(animLoop);
    assert.ok(player);
    const { ctx, calls } = makeMockCtx();

    assert.equal(player.renderFrame(ctx, NaN, 0, 64, 64, 0), false);
    assert.equal(player.renderFrame(ctx, 0, Infinity, 64, 64, 0), false);
    assert.equal(player.renderFrame(ctx, 0, 0, NaN, 64, 0), false);
    assert.equal(player.renderFrame(ctx, 0, 0, 64, -10, 0), false);
    assert.equal(calls.length, 0);

    // Post-arithmetic timestamp overflow (1e308 + 1e308 = Infinity) must safely resolve to frame 0
    assert.equal(player.getFrameIndex(1e308, { phaseOffsetMs: 1e308 }), 0);
    assert.equal(player.renderFrame(ctx, 0, 0, 64, 64, 1e308, { phaseOffsetMs: 1e308 }), true);
    assert.equal(calls.length, 1);

    // Exception-safe restoration of imageSmoothingEnabled & globalAlpha
    const throwingCtx = {
      imageSmoothingEnabled: true,
      globalAlpha: 0.5,
      drawImage() {
        assert.equal(this.imageSmoothingEnabled, false);
        assert.equal(this.globalAlpha, 1);
        throw new Error('simulated drawImage failure');
      },
    };
    assert.throws(() => player.renderFrame(throwingCtx, 0, 0, 64, 64, 0), /simulated drawImage failure/);
    assert.equal(throwingCtx.imageSmoothingEnabled, true);
    assert.equal(throwingCtx.globalAlpha, 0.5);
  });

  test('T34: RENDER_OPTS frozen presets, getFrameSurface frame-0 lock & Tier-1 mutation invalidation', () => {
    assert.ok(Object.isFrozen(OLMCameraAvatar.RENDER_OPTS));
    assert.ok(Object.isFrozen(OLMCameraAvatar.RENDER_OPTS.LIVE));
    assert.ok(Object.isFrozen(OLMCameraAvatar.RENDER_OPTS.REDUCED));
    assert.ok(Object.isFrozen(OLMCameraAvatar.RENDER_OPTS.CLAIMED));
    assert.ok(Object.isFrozen(OLMCameraAvatar.RENDER_OPTS.SHADE));

    const player = OLMCameraAvatar.createLoopPlayer(animLoop);
    assert.equal(player.getFrameSurface(5, 'claimed'), player.getFrameSurface(0, 'claimed'));
    assert.equal(player.getFrameSurface(12, 'shade'), player.getFrameSurface(0, 'shade'));

    // Mutating a cached loop object in-place must invalidate Tier-1 WeakMap cleanly
    const mutableLoop = JSON.parse(JSON.stringify(animLoop));
    const pBefore = OLMCameraAvatar.createLoopPlayer(mutableLoop);
    assert.ok(pBefore);
    mutableLoop.fps = 8;
    const pAfter = OLMCameraAvatar.createLoopPlayer(mutableLoop);
    assert.ok(pAfter);
    assert.notEqual(pAfter, pBefore);
    assert.equal(pAfter.fps, 8);
  });

  test('T35: player.dispose() is idempotent and allows clean re-creation', () => {
    const disposableLoop = OLMCameraAvatar.encodeFramesToLoop(makeCrosshairFrames(6), 4);
    const p1 = OLMCameraAvatar.createLoopPlayer(disposableLoop);
    assert.ok(p1);
    const { ctx } = makeMockCtx();
    assert.equal(p1.renderFrame(ctx, 0, 0, 64, 64, 0), true);

    p1.dispose();
    p1.dispose(); // idempotent
    assert.equal(p1.renderFrame(ctx, 0, 0, 64, 64, 0), false);
    assert.equal(p1.getFrameSurface(0), null);

    // Re-creating after dispose yields a fresh working player
    const p2 = OLMCameraAvatar.createLoopPlayer(disposableLoop);
    assert.ok(p2);
    assert.notEqual(p2, p1);
    assert.equal(p2.renderFrame(ctx, 0, 0, 64, 64, 0), true);
  });

  test('T36: edge clamping (DEF-04) leaves zero stray white pixels at x=0, x=63, y=0, y=63 under mirror & odd dims', () => {
    const dims = [
      [320, 180], // 16:9
      [240, 180], // 4:3
      [180, 320], // 9:16
      [241, 181], // odd landscape
      [127, 127], // odd square
    ];
    for (const [sw, sh] of dims) {
      const cs = Math.min(sw, sh);
      const cx = Math.floor((sw - cs) / 2);
      const cy = Math.floor((sh - cs) / 2);
      const center = makeRGBA(sw, sh, (x, y) => {
        // Pure white outside crop (should be cropped) + bright centered disc inside crop + pure black 10% inner border
        const inCrop = x >= cx && x < cx + cs && y >= cy && y < cy + cs;
        if (!inCrop) return [255, 255, 255, 255];
        const nx = (x - cx) / cs - 0.5;
        const ny = (y - cy) / cs - 0.5;
        const r = Math.hypot(nx, ny);
        const v = r < 0.30 ? 230 : 0;
        return [v, v, v, 255];
      });

      for (const mirror of [true, false]) {
        for (const matrix of [4, 8]) {
          const res = OLMCameraAvatar.ditherRGBAto1Bit(center, sw, sh, 64, 64, {
            mirror,
            matrix,
            autoLevels: true,
            previewRgba: true,
          });
          assertStrict1BitRGBA(res.rgba);
          // Inspect all 4 perimeter edges (x=0, x=63, y=0, y=63)
          for (let i = 0; i < 64; i++) {
            const topBit = (res.bits[i >>> 3] & (0x80 >>> (i & 7))) ? 1 : 0;
            const botP = 63 * 64 + i;
            const botBit = (res.bits[botP >>> 3] & (0x80 >>> (botP & 7))) ? 1 : 0;
            const leftP = i * 64;
            const leftBit = (res.bits[leftP >>> 3] & (0x80 >>> (leftP & 7))) ? 1 : 0;
            const rightP = i * 64 + 63;
            const rightBit = (res.bits[rightP >>> 3] & (0x80 >>> (rightP & 7))) ? 1 : 0;
            assert.equal(topBit, 0, `Stray top-edge pixel at x=${i} (${sw}x${sh}, mirror=${mirror})`);
            assert.equal(botBit, 0, `Stray bottom-edge pixel at x=${i} (${sw}x${sh}, mirror=${mirror})`);
            assert.equal(leftBit, 0, `Stray left-edge pixel at y=${i} (${sw}x${sh}, mirror=${mirror})`);
            assert.equal(rightBit, 0, `Stray right-edge pixel at y=${i} (${sw}x${sh}, mirror=${mirror})`);
          }
        }
      }
    }
  });

  test('T37: centered chiaroscuro bust keeps pure #000000 corners dot-free with balanced whiteRatio', () => {
    const bust = makeRGBA(128, 128, (x, y) => {
      const dx = (x - 64) / 48;
      const dy = (y - 64) / 54;
      const d = Math.hypot(dx, dy);
      if (d > 1.0) return [0, 0, 0, 255];
      const v = Math.round(255 * Math.max(0, 1 - d * 0.5));
      return [v, v, v, 255];
    });
    const res = OLMCameraAvatar.ditherRGBAto1Bit(bust, 128, 128, 64, 64, {
      autoLevels: true,
      contrast: 'normal',
      previewRgba: true,
    });
    assertStrict1BitRGBA(res.rgba);
    const ratio = countBits(res.bits) / 4096;
    assert.ok(ratio >= 0.20 && ratio <= 0.55, `Expected balanced chiaroscuro whiteRatio in [0.20, 0.55], got ${ratio}`);
    // Top-left and top-right 8x8 corners must be pure #000000 (0 dot floor)
    assert.equal(res.bits[0], 0x00);
    assert.equal(res.bits[7], 0x00);
  });

  test('T38: transparent RGBA premultiplies over #000000 & ERROR_CATALOG exposes frozen fallback codes', () => {
    const transparentWhite = makeRGBA(64, 64, () => [255, 255, 255, 0]);
    const res = OLMCameraAvatar.ditherRGBAto1Bit(transparentWhite, 64, 64, 64, 64, {
      autoLevels: true,
      previewRgba: true,
    });
    assert.equal(countBits(res.bits), 0, 'Fully transparent RGBA must premultiply to pure #000000');
    assertStrict1BitRGBA(res.rgba);

    if (OLMCameraAvatar.ERROR_CATALOG) {
      assert.ok(Object.isFrozen(OLMCameraAvatar.ERROR_CATALOG));
      for (const code of [
        'PERMISSION_DENIED',
        'NO_CAMERA',
        'CAMERA_BUSY',
        'OVERCONSTRAINED',
        'INSECURE_CONTEXT',
        'UNSUPPORTED_BROWSER',
      ]) {
        assert.ok(OLMCameraAvatar.ERROR_CATALOG[code], `Missing ERROR_CATALOG.${code}`);
      }
    }
  });
});
