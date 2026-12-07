"""Cross-language, round-trip, and adversarial/fuzz unit tests for avatar_loop.

Compatible with BOTH `pytest` and `python3 -m unittest` (stdlib-only imports).
"""

import array
import base64
import copy
import enum
import hashlib
import json
import random
import sys
import unittest
from pathlib import Path

# Support both package-installed layout (`social_roulette.online.avatar_loop`)
# and standalone build-directory execution (`avatar_loop` next to this file).
try:
    from social_roulette.online import avatar_loop
except ImportError:  # pragma: no cover - standalone build directory fallback
    _HERE = str(Path(__file__).resolve().parent)
    if _HERE not in sys.path:
        sys.path.insert(0, _HERE)
    import avatar_loop


def _pack_predicate_frame(pred):
    """Pack a 64x64 boolean predicate into 512 MSB-first row-major bytes."""
    buf = bytearray(512)
    for y in range(64):
        row_off = y * 8
        for x in range(64):
            if pred(x, y):
                buf[row_off + (x >> 3)] |= 1 << (7 - (x & 7))
    return bytes(buf)


def _canonical_json_bytes(loop_obj):
    return json.dumps(loop_obj, separators=(",", ":"), ensure_ascii=True).encode("utf-8")


def _make_tv01():
    frames = [b"\x00" * 512] * 6
    return avatar_loop.encode_frames_to_loop(frames, fps=4)


def _make_tv02():
    frames = [b"\xff" * 512] * 7
    return avatar_loop.encode_frames_to_loop(frames, fps=5)


def _make_tv03():
    frame = _pack_predicate_frame(lambda x, y: (x + y) % 2 == 0)
    return avatar_loop.encode_frames_to_loop([frame] * 8, fps=6)


class _SampleIntEnum(enum.IntEnum):
    ONE = 1
    SIX = 6


class _ExplodingObject:
    """Hostile object whose equality/hashing raises to verify fail-safe sanitize."""

    def __eq__(self, other):
        raise RuntimeError("boom eq")

    def __hash__(self):
        raise RuntimeError("boom hash")


class TestConstantsAndSchema(unittest.TestCase):
    def test_normative_constants(self):
        self.assertEqual(avatar_loop.WIRE_VERSION, 1)
        self.assertEqual(avatar_loop.VERSION, 1)
        self.assertEqual(avatar_loop.WIDTH, 64)
        self.assertEqual(avatar_loop.HEIGHT, 64)
        self.assertEqual(avatar_loop.PIXELS_PER_FRAME, 4096)
        self.assertEqual(avatar_loop.BYTES_PER_FRAME, 512)
        self.assertEqual(avatar_loop.MIN_FRAMES, 6)
        self.assertEqual(avatar_loop.MAX_FRAMES, 24)
        self.assertEqual(avatar_loop.DEFAULT_FRAMES, 18)
        self.assertEqual(avatar_loop.MIN_FPS, 4)
        self.assertEqual(avatar_loop.MAX_FPS, 8)
        self.assertEqual(avatar_loop.DEFAULT_FPS, 6)
        self.assertEqual(avatar_loop.MAX_SERIALIZED_BYTES, 24576)
        self.assertEqual(avatar_loop.MAX_PAYLOAD_BYTES, 24576)
        self.assertEqual(
            set(avatar_loop.ALLOWED_KEYS),
            {"v", "w", "h", "fps", "frames", "bits"},
        )

    def test_none_passthrough_and_decode_none_rejected(self):
        self.assertIsNone(avatar_loop.validate_avatar_loop(None))
        self.assertIsNone(avatar_loop.sanitize_avatar_loop(None))
        with self.assertRaisesRegex(ValueError, "avatar_loop must not be None"):
            avatar_loop.decode_loop_to_frames(None)

    def test_returns_fresh_canonical_dict_and_key_order(self):
        tv01 = _make_tv01()
        # Reversed key order (APV-10)
        reversed_in = {
            "bits": tv01["bits"],
            "frames": tv01["frames"],
            "fps": tv01["fps"],
            "h": tv01["h"],
            "w": tv01["w"],
            "v": tv01["v"],
        }
        out = avatar_loop.validate_avatar_loop(reversed_in)
        self.assertIsNot(out, reversed_in)
        self.assertEqual(list(out.keys()), ["v", "w", "h", "fps", "frames", "bits"])
        self.assertEqual(
            hashlib.sha256(_canonical_json_bytes(out)).hexdigest(),
            "1606f2e001fff5b37fb966a709d35657e46133b923899111c96ee99a0d3b853c",
        )
        # Mutating caller input must not affect returned normalized copy
        reversed_in["fps"] = 999
        self.assertEqual(out["fps"], 4)


class TestValidRoundTripAndCanonicalJson(unittest.TestCase):
    def test_sample_payload_bytes_within_24576_limit(self):
        expected_sizes = {6: 4146, 18: 12339, 24: 16435}
        for n_frames, expected_bytes in expected_sizes.items():
            frames = [bytes([(f * 31 + i * 7) & 0xFF for i in range(512)]) for f in range(n_frames)]
            loop = avatar_loop.encode_frames_to_loop(frames, fps=6)
            sample_payload_bytes = len(_canonical_json_bytes(loop))
            self.assertEqual(sample_payload_bytes, expected_bytes)
            self.assertLessEqual(sample_payload_bytes, 24576)
            self.assertLessEqual(sample_payload_bytes, avatar_loop.MAX_SERIALIZED_BYTES)

    def test_round_trip_min_6_frames(self):
        frames = [bytes([(f * 17 + i) & 0xFF for i in range(512)]) for f in range(6)]
        loop = avatar_loop.encode_frames_to_loop(frames, fps=4)
        validated = avatar_loop.validate_avatar_loop(loop)
        self.assertEqual(validated["frames"], 6)
        self.assertEqual(validated["fps"], 4)
        self.assertEqual(len(validated["bits"]), 4096)
        self.assertEqual(len(_canonical_json_bytes(validated)), 4146)
        self.assertLessEqual(len(_canonical_json_bytes(validated)), 24576)
        decoded = avatar_loop.decode_loop_to_frames(validated)
        self.assertEqual(len(decoded), 6)
        self.assertEqual(decoded, frames)

    def test_round_trip_default_18_frames(self):
        frames = [bytes([(f * 29 + i * 7) & 0xFF for i in range(512)]) for f in range(18)]
        loop = avatar_loop.encode_frames_to_loop(frames, fps=6)
        validated = avatar_loop.validate_avatar_loop(loop)
        self.assertEqual(validated["frames"], 18)
        self.assertEqual(validated["fps"], 6)
        self.assertEqual(len(validated["bits"]), 12288)
        self.assertEqual(len(_canonical_json_bytes(validated)), 12339)
        self.assertLessEqual(len(_canonical_json_bytes(validated)), 24576)
        decoded = avatar_loop.decode_loop_to_frames(validated)
        self.assertEqual(decoded, frames)

    def test_round_trip_max_24_frames(self):
        frames = [bytes([(f * 37 + i * 13) & 0xFF for i in range(512)]) for f in range(24)]
        loop = avatar_loop.encode_frames_to_loop(frames, fps=8)
        validated = avatar_loop.validate_avatar_loop(loop)
        self.assertEqual(validated["frames"], 24)
        self.assertEqual(validated["fps"], 8)
        self.assertEqual(len(validated["bits"]), 16384)
        self.assertEqual(len(_canonical_json_bytes(validated)), 16435)
        self.assertLessEqual(len(_canonical_json_bytes(validated)), 24576)
        decoded = avatar_loop.decode_loop_to_frames(validated)
        self.assertEqual(decoded, frames)

    def test_round_trip_all_base64_padding_remainders(self):
        expected_pads = {6: 0, 7: 1, 8: 2}
        for count, pad in expected_pads.items():
            frames = [bytes([0xA5] * 512) for _ in range(count)]
            loop = avatar_loop.encode_frames_to_loop(frames, fps=6)
            bits = loop["bits"]
            self.assertEqual(len(bits) - len(bits.rstrip("=")), pad)
            decoded = avatar_loop.decode_loop_to_frames(loop)
            self.assertEqual(decoded, frames)

    def test_encode_accepts_bytearray_and_1d_memoryview(self):
        src = [bytearray([(f + i) & 0xFF for i in range(512)]) for f in range(6)]
        mixed = [
            bytes(src[0]),
            bytearray(src[1]),
            memoryview(src[2]),
            bytes(src[3]),
            bytearray(src[4]),
            memoryview(bytes(src[5])),
        ]
        loop = avatar_loop.encode_frames_to_loop(mixed, fps=6)
        decoded = avatar_loop.decode_loop_to_frames(loop)
        self.assertEqual(len(decoded), 6)
        for i, frame in enumerate(decoded):
            self.assertIsInstance(frame, bytes)
            self.assertEqual(len(frame), 512)
            self.assertEqual(frame, bytes(src[i]))

    def test_encode_frames_invalid_inputs_and_memoryview_traps_rejected(self):
        valid_frame = b"\x00" * 512
        # Container must be a sequence of frame buffers, not a bare buffer/string/dict/None
        for bad_container in (
            None,
            b"\x00" * (512 * 6),
            bytearray(512 * 6),
            memoryview(b"\x00" * 3072),
            "abcdef",
            {0: valid_frame},
        ):
            with self.assertRaisesRegex(ValueError, "frames_bytes must be a sequence"):
                avatar_loop.encode_frames_to_loop(bad_container, fps=6)
        # Out-of-range frame counts
        for bad_count in (0, 5, 25):
            with self.assertRaisesRegex(ValueError, r"avatar_loop\.frames must be in \[6, 24\]"):
                avatar_loop.encode_frames_to_loop([valid_frame] * bad_count, fps=6)
        # Invalid fps values
        for bad_fps in (True, False, 6.0, "6", None):
            with self.assertRaisesRegex(ValueError, r"avatar_loop\.fps must be an integer"):
                avatar_loop.encode_frames_to_loop([valid_frame] * 6, fps=bad_fps)
        for bad_fps in (3, 9, -6):
            with self.assertRaisesRegex(ValueError, r"avatar_loop\.fps must be in \[4, 8\]"):
                avatar_loop.encode_frames_to_loop([valid_frame] * 6, fps=bad_fps)
        # Wrong per-frame byte lengths, non-bytes elements, and non-1D/non-B memoryviews (PR-10)
        mv_2d = memoryview(bytearray(512)).cast("B", shape=(64, 8))
        mv_uint32 = memoryview(array.array("I", [0] * 128))
        for bad_elem in (b"\x00" * 511, b"\x00" * 513, "a" * 512, 123, None, mv_2d, mv_uint32):
            with self.assertRaisesRegex(ValueError, "frame 5 must be bytes-like of length 512"):
                avatar_loop.encode_frames_to_loop([valid_frame] * 5 + [bad_elem], fps=6)

    def test_canonical_json_size_under_cap_for_all_valid_counts(self):
        for n_frames in range(6, 25):
            frames = [b"\x55" * 512] * n_frames
            loop = avatar_loop.encode_frames_to_loop(frames, fps=6)
            canon = _canonical_json_bytes(loop)
            self.assertLessEqual(len(canon), 24576)
            self.assertNotIn(b"\n", canon)
            self.assertNotIn(b"\r", canon)


class TestCrossLanguageParityVectors(unittest.TestCase):
    def _assert_vector(self, frames, fps, raw_sha, json_sha, raw_len, b64_len, json_len):
        loop = avatar_loop.encode_frames_to_loop(frames, fps=fps)
        validated = avatar_loop.validate_avatar_loop(loop)
        raw = b"".join(avatar_loop.decode_loop_to_frames(validated))
        canon = _canonical_json_bytes(validated)
        self.assertEqual(len(raw), raw_len)
        self.assertEqual(len(validated["bits"]), b64_len)
        self.assertEqual(len(canon), json_len)
        self.assertLessEqual(len(canon), 24576)
        self.assertEqual(hashlib.sha256(raw).hexdigest(), raw_sha)
        self.assertEqual(hashlib.sha256(canon).hexdigest(), json_sha)

    def test_tv01_all_black_min(self):
        self._assert_vector(
            [b"\x00" * 512] * 6,
            fps=4,
            raw_sha="e80232b4d18d0bb7e794be263ba937626f383f9917d4b8a737ba893a8f752293",
            json_sha="1606f2e001fff5b37fb966a709d35657e46133b923899111c96ee99a0d3b853c",
            raw_len=3072,
            b64_len=4096,
            json_len=4146,
        )

    def test_tv02_all_white_1pad(self):
        self._assert_vector(
            [b"\xff" * 512] * 7,
            fps=5,
            raw_sha="92feb2e31d43ffb2ce5935a4a58559c35aa422cf7e6f829ddaa5aef1a69190c9",
            json_sha="479d79d366adc548203b31a6069f7a28337bd476949c84afdce5ee371d395e2c",
            raw_len=3584,
            b64_len=4780,
            json_len=4830,
        )

    def test_tv03_checkerboard_2pad_msb_order(self):
        frame = _pack_predicate_frame(lambda x, y: (x + y) % 2 == 0)
        self.assertEqual(frame[:8], b"\xaa" * 8)
        self.assertEqual(frame[8:16], b"\x55" * 8)
        self._assert_vector(
            [frame] * 8,
            fps=6,
            raw_sha="79de488334abaabf5d4b9ba966836135fd64f04f8ec26cdce210f3f381379dd2",
            json_sha="2b6cc34da4ee2927e8d9b4ffa01479490fec44d72fe63262d5e3a1291e5474f8",
            raw_len=4096,
            b64_len=5464,
            json_len=5514,
        )

    def test_tv04_default_18f_crosshair(self):
        frames = [
            _pack_predicate_frame(
                lambda x, y, pos=(f * 3) % 64: (x == 0 and y == 0)
                or (x == 63 and y == 63)
                or x == pos
                or y == pos
            )
            for f in range(18)
        ]
        self._assert_vector(
            frames,
            fps=6,
            raw_sha="ed02fcb9a1cc314e21b0adec97add8fb67990e7a9e979beae3ead84b0029c1aa",
            json_sha="e352265e48882bff11534f1599fa7574a2948ff62273a99dae928ed19891652d",
            raw_len=9216,
            b64_len=12288,
            json_len=12339,
        )

    def test_tv05_max_24f_deterministic_bytes(self):
        frames = [bytes((f * 37 + i * 13) & 0xFF for i in range(512)) for f in range(24)]
        self._assert_vector(
            frames,
            fps=8,
            raw_sha="8e60489b920639d9205de99f2a5ca0b61e8fca9eeffc7a18609e656fc069f249",
            json_sha="8cd7ddf3a7cf06f8f76c0af77455088174eb75344b9fef3a0fcff98f0822a3f9",
            raw_len=12288,
            b64_len=16384,
            json_len=16435,
        )

    def test_tv06_msb_single_pixel_probe(self):
        frames = [
            _pack_predicate_frame(
                lambda x, y, f=f: (x == f and y == 0) or (x == 63 - f and y == 63)
            )
            for f in range(6)
        ]
        self._assert_vector(
            frames,
            fps=6,
            raw_sha="e257f45fe498c17155864b7134f656e371cd3df55d7dbe445fda5fa696f01a7b",
            json_sha="1505daaa75521523594d6355b45e108c6829507d704f9b2430a3e7fd51f36559",
            raw_len=3072,
            b64_len=4096,
            json_len=4146,
        )

    def test_pv_seam_interframe_boundary_probe(self):
        frames = []
        for f in range(7):
            buf = bytearray(512)
            buf[0] = (0x80 | f) & 0xFF
            buf[1] = 0x01
            buf[510] = 0xA5
            buf[511] = (0x01 | ((f + 1) << 4)) & 0xFF
            frames.append(bytes(buf))
        self._assert_vector(
            frames,
            fps=7,
            raw_sha="88bba452fecb2e3ece294ab9620f7427d6bc6814d32e51f748e1e9c605fe250b",
            json_sha="39b42d068c2c3f6dca0837fdf3639c3557d6b57aab6fca76fe16d4c77432b27d",
            raw_len=3584,
            b64_len=4780,
            json_len=4830,
        )

    def test_pv_bit8_full_8bit_msb_sweep_and_pixel_helpers(self):
        frames = [
            _pack_predicate_frame(
                lambda x, y, f=f: (x == f and y == f) or (x == 7 - f and y == 63 - f)
            )
            for f in range(8)
        ]
        self._assert_vector(
            frames,
            fps=8,
            raw_sha="a4b685cbcb2ba23fec0162a2a7cca0b930bf87d2b04140f517dece3fc3dde79d",
            json_sha="cb8e9787651ac29ce3edaa1315b40418fb8950b401713a58a9d11c0a60af0f52",
            raw_len=4096,
            b64_len=5464,
            json_len=5514,
        )
        # Strict pixel-helper round-trip & invalid-input checks
        pixels = [1 if (i % 64 == 0 or i == 4095) else 0 for i in range(4096)]
        packed = avatar_loop.pack_pixels_to_frame(pixels)
        self.assertEqual(len(packed), 512)
        self.assertEqual(packed[0], 0x80)
        self.assertEqual(packed[511], 0x01)
        self.assertEqual(avatar_loop.unpack_frame_to_pixels(packed), pixels)
        self.assertEqual(avatar_loop.unpack_frame_to_pixels(memoryview(packed)), pixels)
        for bad_pixels in (None, "0" * 4096, {0: 1}, [0] * 4095, [0] * 4097):
            with self.assertRaises(ValueError):
                avatar_loop.pack_pixels_to_frame(bad_pixels)
        mv_2d = memoryview(bytearray(512)).cast("B", shape=(64, 8))
        for bad_frame in (None, b"\x00" * 511, b"\x00" * 513, "a" * 512, mv_2d):
            with self.assertRaises(ValueError):
                avatar_loop.unpack_frame_to_pixels(bad_frame)


class TestAdversarialValidationRejections(unittest.TestCase):
    def test_reject_non_dict_types(self):
        for bad in ([], "abc", 42, True, False, 3.14, b"{}", (1, 2), {1, 2}, object()):
            with self.assertRaisesRegex(ValueError, "must be a dict or None"):
                avatar_loop.validate_avatar_loop(bad)

    def test_reject_missing_keys(self):
        base = _make_tv01()
        for key in ("v", "w", "h", "fps", "frames", "bits"):
            mutated = copy.deepcopy(base)
            del mutated[key]
            with self.assertRaisesRegex(ValueError, f"missing required keys: {key}"):
                avatar_loop.validate_avatar_loop(mutated)

    def test_reject_extra_proto_non_string_and_amplified_keys(self):
        base = _make_tv01()
        for extra_key in ("extra", "__proto__", "constructor", "prototype"):
            mutated = copy.deepcopy(base)
            mutated[extra_key] = 1
            with self.assertRaisesRegex(ValueError, "contains unknown keys:"):
                avatar_loop.validate_avatar_loop(mutated)
        # Non-string key must raise ValueError, NEVER TypeError in sorted()
        non_str = copy.deepcopy(base)
        non_str[123] = "bad"
        non_str["extra"] = "also_bad"
        with self.assertRaisesRegex(ValueError, "avatar_loop contains unknown keys:"):
            avatar_loop.validate_avatar_loop(non_str)
        # 200 extra keys must not amplify error message size (H6)
        flood = copy.deepcopy(base)
        for i in range(200):
            flood[f"junk_key_{i:03d}_" + "x" * 40] = i
        with self.assertRaises(ValueError) as ctx:
            avatar_loop.validate_avatar_loop(flood)
        self.assertIn("avatar_loop contains unknown keys:", str(ctx.exception))
        self.assertLess(len(str(ctx.exception)), 300)

    def test_reject_bool_as_int_trap(self):
        base = _make_tv01()
        for field in ("v", "w", "h", "fps", "frames"):
            for bval in (True, False):
                mutated = copy.deepcopy(base)
                mutated[field] = bval
                with self.assertRaisesRegex(
                    ValueError, f"avatar_loop\\.{field} must be an integer"
                ):
                    avatar_loop.validate_avatar_loop(mutated)

    def test_reject_floats_nan_inf_strings_and_intenum(self):
        base = _make_tv01()
        bad_values = [
            1.0,
            6.0,
            6.5,
            float("nan"),
            float("inf"),
            float("-inf"),
            "64",
            None,
            [1],
            {"x": 1},
            _SampleIntEnum.SIX,
        ]
        for field in ("v", "w", "h", "fps", "frames"):
            for val in bad_values:
                mutated = copy.deepcopy(base)
                mutated[field] = val
                with self.assertRaisesRegex(
                    ValueError, f"avatar_loop\\.{field} must be an integer"
                ):
                    avatar_loop.validate_avatar_loop(mutated)

    def test_reject_wrong_version_and_huge_int_dos(self):
        base = _make_tv01()
        for bad_v in (0, 2, -1, 999):
            mutated = copy.deepcopy(base)
            mutated["v"] = bad_v
            with self.assertRaisesRegex(ValueError, f"avatar_loop\\.v must be 1, got {bad_v}"):
                avatar_loop.validate_avatar_loop(mutated)
        # Huge integer (> 4300 digits) must not trigger int_max_str_digits crash (H8)
        huge = copy.deepcopy(base)
        huge["v"] = 10**5000
        with self.assertRaises(ValueError) as ctx:
            avatar_loop.validate_avatar_loop(huge)
        self.assertEqual(str(ctx.exception), "avatar_loop.v must be 1, got <out-of-range>")

    def test_reject_non_64x64_dimensions(self):
        base = _make_tv01()
        for w, h in ((32, 64), (64, 128), (0, 64), (64, 0), (-64, 64), (64, -64), (128, 128)):
            mutated = copy.deepcopy(base)
            mutated["w"] = w
            mutated["h"] = h
            with self.assertRaisesRegex(
                ValueError, f"avatar_loop dimensions must be 64x64, got {w}x{h}"
            ):
                avatar_loop.validate_avatar_loop(mutated)

    def test_reject_fps_out_of_bounds(self):
        base = _make_tv01()
        for bad_fps in (-6, 0, 3, 9, 60):
            mutated = copy.deepcopy(base)
            mutated["fps"] = bad_fps
            with self.assertRaisesRegex(
                ValueError, rf"avatar_loop\.fps must be in \[4, 8\], got {bad_fps}"
            ):
                avatar_loop.validate_avatar_loop(mutated)
        huge = copy.deepcopy(base)
        huge["fps"] = 10**5000
        with self.assertRaisesRegex(
            ValueError, r"avatar_loop\.fps must be in \[4, 8\], got <out-of-range>"
        ):
            avatar_loop.validate_avatar_loop(huge)

    def test_reject_frames_out_of_bounds(self):
        base = _make_tv01()
        for bad_frames in (-18, 0, 5, 25, 100):
            mutated = copy.deepcopy(base)
            mutated["frames"] = bad_frames
            with self.assertRaisesRegex(
                ValueError, rf"avatar_loop\.frames must be in \[6, 24\], got {bad_frames}"
            ):
                avatar_loop.validate_avatar_loop(mutated)
        huge = copy.deepcopy(base)
        huge["frames"] = 10**5000
        with self.assertRaisesRegex(
            ValueError, r"avatar_loop\.frames must be in \[6, 24\], got <out-of-range>"
        ):
            avatar_loop.validate_avatar_loop(huge)

    def test_reject_non_string_and_empty_bits(self):
        base = _make_tv01()
        for bad_bits in (None, 123, b"AAAA", ["AAAA"], {"a": 1}):
            mutated = copy.deepcopy(base)
            mutated["bits"] = bad_bits
            with self.assertRaisesRegex(ValueError, "avatar_loop\\.bits must be a base64 string"):
                avatar_loop.validate_avatar_loop(mutated)
        empty = copy.deepcopy(base)
        empty["bits"] = ""
        with self.assertRaisesRegex(ValueError, "avatar_loop\\.bits is not valid base64"):
            avatar_loop.validate_avatar_loop(empty)

    def test_reject_whitespace_and_trailing_newline_in_base64(self):
        base = _make_tv01()
        b = base["bits"]
        bad_variants = [
            b + "\n",                 # APV-01: Python re.match $ trailing newline trap
            b + "\r\n",
            b[:-1] + "\n",            # APV-02: preserves % 4 == 0 with trailing \n
            "AAAA\n" + b[4:],         # NV-16: embedded newline
            " " + b[1:],              # leading space
            b[:100] + "\t" + b[101:], # embedded tab
            b[:100] + " " + b[101:],  # embedded space
        ]
        for variant in bad_variants:
            mutated = copy.deepcopy(base)
            mutated["bits"] = variant
            with self.assertRaisesRegex(ValueError, "avatar_loop\\.bits is not valid base64"):
                avatar_loop.validate_avatar_loop(mutated)

    def test_reject_invalid_urlsafe_unpadded_and_excess_pad_base64(self):
        tv01 = _make_tv01()
        tv02 = _make_tv02()
        tv03 = _make_tv03()

        # URL-safe alphabet (- or _)
        urlsafe = copy.deepcopy(tv02)
        urlsafe["bits"] = tv02["bits"].replace("/", "_").replace("+", "-")
        with self.assertRaisesRegex(ValueError, "avatar_loop\\.bits is not valid base64"):
            avatar_loop.validate_avatar_loop(urlsafe)

        # Unpadded base64 (APV-06)
        unpadded = copy.deepcopy(tv03)
        unpadded["bits"] = tv03["bits"].rstrip("=")
        with self.assertRaisesRegex(ValueError, "avatar_loop\\.bits is not valid base64"):
            avatar_loop.validate_avatar_loop(unpadded)

        # Excess trailing '=' on 0-pad (APV-05 — Python b64decode validate=True trap)
        excess_pad = copy.deepcopy(tv01)
        excess_pad["bits"] = tv01["bits"] + "="
        with self.assertRaisesRegex(ValueError, "avatar_loop\\.bits is not valid base64"):
            avatar_loop.validate_avatar_loop(excess_pad)

        # Garbage chars & non-multiple-of-4 length (NV-18)
        for bad_b64 in ("!!!!", "AAA", "A===", "AA=A", "===="):
            mutated = copy.deepcopy(tv01)
            mutated["bits"] = bad_b64
            with self.assertRaisesRegex(ValueError, "avatar_loop\\.bits is not valid base64"):
                avatar_loop.validate_avatar_loop(mutated)

    def test_reject_non_canonical_trailing_pad_bits(self):
        # 1-pad non-canonical (APV-03 / NV-19): ...//8= -> ...//9=
        tv02 = _make_tv02()
        self.assertTrue(tv02["bits"].endswith("8="))
        mut1 = copy.deepcopy(tv02)
        mut1["bits"] = tv02["bits"][:-2] + "9="
        with self.assertRaisesRegex(ValueError, "avatar_loop\\.bits is not canonical base64"):
            avatar_loop.validate_avatar_loop(mut1)

        # 2-pad non-canonical (APV-04): ...VQ== -> ...VR==
        tv03 = _make_tv03()
        self.assertTrue(tv03["bits"].endswith("VQ=="))
        mut2 = copy.deepcopy(tv03)
        mut2["bits"] = tv03["bits"][:-4] + "VR=="
        with self.assertRaisesRegex(ValueError, "avatar_loop\\.bits is not canonical base64"):
            avatar_loop.validate_avatar_loop(mut2)

    def test_reject_wrong_byte_length(self):
        base = _make_tv01()  # frames = 6 -> expects 3072 bytes
        for wrong_len in (1, 512, 3071, 3073, 3584):
            mutated = copy.deepcopy(base)
            mutated["bits"] = base64.b64encode(b"\x00" * wrong_len).decode("ascii")
            with self.assertRaisesRegex(
                ValueError,
                (
                    "avatar_loop byte length mismatch: expected 3072 bytes "
                    f"for 6 frames, got {wrong_len}"
                ),
            ):
                avatar_loop.validate_avatar_loop(mutated)

    def test_reject_oversized_dos_and_unicode_amplification(self):
        base = _make_tv01()
        # NV-22: oversized ASCII payloads
        for size in (24527, 24540, 100_000, 1_000_000):
            mutated = copy.deepcopy(base)
            mutated["bits"] = "A" * size
            with self.assertRaisesRegex(
                ValueError, "avatar_loop serialized size exceeds 24576 bytes"
            ):
                avatar_loop.validate_avatar_loop(mutated)

        # APV-09: 24526 chars with 2-digit frames -> 24577 JSON bytes (> 24576)
        mut18 = copy.deepcopy(base)
        mut18["frames"] = 18
        mut18["bits"] = "A" * 24526
        with self.assertRaisesRegex(
            ValueError, "avatar_loop serialized size exceeds 24576 bytes"
        ):
            avatar_loop.validate_avatar_loop(mut18)

        # APV-08 / PR-04: astral multi-byte Unicode amplification (40 KB & 52 KB UTF-8)
        for emoji_payload in ("\U0001f525" * 10000, "\U0001f600" * 13000):
            mut_u = copy.deepcopy(base)
            mut_u["bits"] = emoji_payload
            with self.assertRaisesRegex(
                ValueError, "avatar_loop serialized size exceeds 24576 bytes"
            ):
                avatar_loop.validate_avatar_loop(mut_u)


class TestSanitizeAndRandomizedFuzz(unittest.TestCase):
    def test_sanitize_avatar_loop_failsafe_never_raises(self):
        # Valid inputs succeed
        tv01 = _make_tv01()
        self.assertEqual(avatar_loop.sanitize_avatar_loop(tv01), tv01)
        self.assertIsNone(avatar_loop.sanitize_avatar_loop(None))

        # Hostile inputs must return None and never raise
        hostile_inputs = [
            [],
            "not-a-dict",
            12345,
            True,
            False,
            float("nan"),
            float("inf"),
            {},
            {
                1: "non-str-key",
                "v": 1, "w": 64, "h": 64, "fps": 6, "frames": 6,
                "bits": tv01["bits"],
            },
            {"v": 10**5000, "w": 64, "h": 64, "fps": 6, "frames": 6, "bits": tv01["bits"]},
            {"v": 1, "w": 64, "h": 64, "fps": 6, "frames": 6, "bits": "A" * 500_000},
            {"v": 1, "w": 64, "h": 64, "fps": 6, "frames": 6, "bits": tv01["bits"] + "\n"},
            _ExplodingObject(),
            {
                "v": _ExplodingObject(),
                "w": 64, "h": 64, "fps": 6, "frames": 6,
                "bits": tv01["bits"],
            },
        ]
        for bad in hostile_inputs:
            self.assertIsNone(avatar_loop.sanitize_avatar_loop(bad))

    def test_randomized_valid_fuzz_round_trip(self):
        rng = random.Random(20260711)
        for _ in range(20):
            n_frames = rng.randint(6, 24)
            fps = rng.randint(4, 8)
            frames = [rng.randbytes(512) for _ in range(n_frames)]
            loop = avatar_loop.encode_frames_to_loop(frames, fps=fps)
            validated = avatar_loop.validate_avatar_loop(loop)
            sanitized = avatar_loop.sanitize_avatar_loop(loop)
            self.assertEqual(validated, sanitized)
            self.assertLessEqual(len(_canonical_json_bytes(validated)), 24576)
            self.assertEqual(avatar_loop.decode_loop_to_frames(validated), frames)

    def test_randomized_adversarial_fuzz_rejections(self):
        rng = random.Random(133742)
        base = _make_tv01()
        int_fields = ("v", "w", "h", "fps", "frames")

        for i in range(100):
            mode = i % 10
            if mode == 0:
                payload = rng.choice([[], "str", 0, -1, True, False, 3.14, b"bytes"])
            elif mode == 1:
                payload = copy.deepcopy(base)
                del payload[rng.choice(list(base.keys()))]
            elif mode == 2:
                payload = copy.deepcopy(base)
                payload[f"k_{rng.randint(0, 9999)}"] = rng.randint(0, 100)
            elif mode == 3:
                payload = copy.deepcopy(base)
                payload[rng.choice(int_fields)] = rng.choice(
                    [True, False, 6.5, float("nan"), float("inf"), "6"]
                )
            elif mode == 4:
                payload = copy.deepcopy(base)
                f = rng.choice(int_fields)
                payload[f] = rng.choice([-100, -1, 0, 9999])
            elif mode == 5:
                payload = copy.deepcopy(base)
                b = payload["bits"]
                pos = rng.randint(0, len(b) - 1)
                ws = rng.choice([" ", "\n", "\r", "\t", "!", "-", "_"])
                payload["bits"] = b[:pos] + ws + b[pos + 1 :]
            elif mode == 6:
                payload = copy.deepcopy(base)
                wrong_n = rng.choice([1, 511, 513, 3071, 3073, 4096])
                payload["bits"] = base64.b64encode(rng.randbytes(wrong_n)).decode("ascii")
            elif mode == 7:
                payload = copy.deepcopy(base)
                payload["bits"] = "A" * rng.randint(24530, 30000)
            elif mode == 8:
                payload = copy.deepcopy(base)
                payload["bits"] = rng.choice(["", "A", "AA", "AAA", "A=", "AA=", "A==="])
            else:
                payload = copy.deepcopy(base)
                payload[rng.randint(1, 999)] = "non-str-key"

            with self.assertRaises(ValueError):
                avatar_loop.validate_avatar_loop(payload)
            self.assertIsNone(avatar_loop.sanitize_avatar_loop(payload))


if __name__ == "__main__":
    unittest.main()
