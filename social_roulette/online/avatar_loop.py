"""Strict 1-bit 64x64 animated avatar loop wire codec and validator.

Zero external dependencies (Python standard library ``base64`` and ``json`` only).
Implements the canonical wire contract shared with ``camera_avatar.js``:
- Flat JSON object with exact keys: ``v``, ``w``, ``h``, ``fps``, ``frames``, ``bits``
- Fixed 64x64 1-bit MSB-first row-major frames (512 bytes/frame)
- Frame count in [6, 24] (default 18), playback rate in [4, 8] fps (default 6)
- Strict canonical RFC 4648 Base64 (no whitespace, no URL-safe chars, canonical padding)
- Hard 24,576-byte (24 KiB) UTF-8 serialized JSON ceiling
"""

import base64
import json

VERSION = 1
WIRE_VERSION = VERSION
WIDTH = 64
HEIGHT = 64
PIXELS_PER_FRAME = WIDTH * HEIGHT
BYTES_PER_FRAME = PIXELS_PER_FRAME // 8
MIN_FRAMES = 6
MAX_FRAMES = 24
DEFAULT_FRAMES = 18
MIN_FPS = 4
MAX_FPS = 8
DEFAULT_FPS = 6
MAX_PAYLOAD_BYTES = 24576
MAX_SERIALIZED_BYTES = MAX_PAYLOAD_BYTES

ALLOWED_KEYS = frozenset({"v", "w", "h", "fps", "frames", "bits"})
_INT_FIELDS = ("v", "w", "h", "fps", "frames")
_B64_CHARSET = frozenset(
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
)
_MAX_FMT_INT = 1_000_000_000
_MAX_EXTRA_KEYS_SHOWN = 5
_MAX_EXTRA_KEY_LEN = 32


def _fmt_int(value):
    """Format an integer safely without risking int_max_str_digits DoS."""
    if abs(value) > _MAX_FMT_INT:
        return "<out-of-range>"
    return str(value)


def _fmt_key(key):
    """Format an unknown dict key safely without TypeError or log amplification."""
    if type(key) is not str:
        return "<non-string>"
    if len(key) > _MAX_EXTRA_KEY_LEN:
        return key[:_MAX_EXTRA_KEY_LEN] + "..."
    return key


def _is_strict_rfc4648_b64_syntax(bits):
    """Verify strict ASCII RFC 4648 §4 Base64 syntax with zero whitespace."""
    n = len(bits)
    if n == 0 or (n & 3) != 0 or not bits.isascii():
        return False
    if bits.endswith("=="):
        body = bits[:-2]
    elif bits.endswith("="):
        body = bits[:-1]
    else:
        body = bits
    if not body:
        return False
    return not (set(body) - _B64_CHARSET)


def _extract_frame_bytes(frame, err_msg):
    """Validate a single 512-byte frame buffer safely (handles released memoryviews)."""
    if isinstance(frame, memoryview):
        try:
            if (
                frame.ndim != 1
                or frame.format != "B"
                or frame.nbytes != BYTES_PER_FRAME
            ):
                raise ValueError(err_msg)
            return frame.tobytes()
        except ValueError as exc:
            raise ValueError(err_msg) from exc
    if isinstance(frame, (bytes, bytearray)):
        if len(frame) != BYTES_PER_FRAME:
            raise ValueError(err_msg)
        return bytes(frame)
    raise ValueError(err_msg)


def validate_avatar_loop(obj):
    """Validate and normalize an untrusted ``avatar_loop`` payload.

    Returns ``None`` if ``obj is None``, otherwise returns a newly constructed
    canonical ``dict`` with key order ``("v", "w", "h", "fps", "frames", "bits")``.
    Raises ``ValueError`` with a deterministic message on any invalid input.
    """
    # Step 1: Null pass-through
    if obj is None:
        return None

    # Step 2: Strict container type
    if type(obj) is not dict:
        raise ValueError("avatar_loop must be a dict or None")

    # Step 3a: Missing required keys (O(1) lookup, avoids building set on huge dicts)
    missing = [k for k in ALLOWED_KEYS if k not in obj]
    if missing:
        missing.sort()
        raise ValueError(
            f"avatar_loop missing required keys: {', '.join(missing)}"
        )

    # Step 3b: Extra / unknown keys (safe against non-str keys & amplification)
    if len(obj) != len(ALLOWED_KEYS):
        extra_strs = []
        extra_count = 0
        for k in obj.keys():
            if type(k) is not str or k not in ALLOWED_KEYS:
                extra_count += 1
                if len(extra_strs) < 32:
                    extra_strs.append(_fmt_key(k))
        extra_strs.sort()
        if extra_count > _MAX_EXTRA_KEYS_SHOWN:
            shown = (
                ", ".join(extra_strs[:_MAX_EXTRA_KEYS_SHOWN])
                + f", ... (+{extra_count - _MAX_EXTRA_KEYS_SHOWN} more)"
            )
        else:
            shown = ", ".join(extra_strs)
        raise ValueError(f"avatar_loop contains unknown keys: {shown}")

    # Step 4: Strict integer types (rejects bool, float, NaN/Inf, str, IntEnum)
    for field in _INT_FIELDS:
        if type(obj[field]) is not int:
            raise ValueError(f"avatar_loop.{field} must be an integer")

    v = obj["v"]
    w = obj["w"]
    h = obj["h"]
    fps = obj["fps"]
    frames = obj["frames"]

    # Step 5: Wire version
    if v != VERSION:
        raise ValueError(f"avatar_loop.v must be {VERSION}, got {_fmt_int(v)}")

    # Step 6: Fixed 64x64 dimensions
    if w != WIDTH or h != HEIGHT:
        raise ValueError(
            f"avatar_loop dimensions must be {WIDTH}x{HEIGHT}, "
            f"got {_fmt_int(w)}x{_fmt_int(h)}"
        )

    # Step 7: FPS bounds
    if not (MIN_FPS <= fps <= MAX_FPS):
        raise ValueError(
            f"avatar_loop.fps must be in [{MIN_FPS}, {MAX_FPS}], got {_fmt_int(fps)}"
        )

    # Step 8: Frame count bounds
    if not (MIN_FRAMES <= frames <= MAX_FRAMES):
        raise ValueError(
            f"avatar_loop.frames must be in [{MIN_FRAMES}, {MAX_FRAMES}], "
            f"got {_fmt_int(frames)}"
        )

    # Step 9a: bits type
    bits = obj["bits"]
    if type(bits) is not str:
        raise ValueError("avatar_loop.bits must be a base64 string")

    # Step 9b: Pre-decode UTF-8 byte cap (O(1) guard + astral Unicode parity)
    json_overhead = 50 if frames < 10 else 51
    max_bits_utf8 = MAX_PAYLOAD_BYTES - json_overhead
    if len(bits) > max_bits_utf8:
        raise ValueError(
            f"avatar_loop serialized size exceeds {MAX_PAYLOAD_BYTES} bytes"
        )
    if not bits.isascii():
        try:
            utf8_len = len(bits.encode("utf-8"))
        except UnicodeEncodeError:
            raise ValueError("avatar_loop.bits is not valid base64") from None
        if utf8_len > max_bits_utf8:
            raise ValueError(
                f"avatar_loop serialized size exceeds {MAX_PAYLOAD_BYTES} bytes"
            )

    # Step 10a: Strict RFC 4648 Base64 syntax & decode
    if not _is_strict_rfc4648_b64_syntax(bits):
        raise ValueError("avatar_loop.bits is not valid base64")
    try:
        raw = base64.b64decode(bits.encode("ascii"), validate=True)
    except ValueError as exc:
        raise ValueError("avatar_loop.bits is not valid base64") from exc

    # Step 10b: Canonical round-trip check (rejects non-zero trailing pad bits)
    if base64.b64encode(raw).decode("ascii") != bits:
        raise ValueError("avatar_loop.bits is not canonical base64")

    # Step 11: Exact raw byte length
    expected_bytes = frames * BYTES_PER_FRAME
    if len(raw) != expected_bytes:
        raise ValueError(
            f"avatar_loop byte length mismatch: expected {expected_bytes} bytes "
            f"for {frames} frames, got {len(raw)}"
        )

    # Step 12: Canonical dict & serialized JSON UTF-8 cap
    normalized = {
        "v": VERSION,
        "w": WIDTH,
        "h": HEIGHT,
        "fps": fps,
        "frames": frames,
        "bits": bits,
    }
    serialized = json.dumps(
        normalized, separators=(",", ":"), ensure_ascii=True
    ).encode("utf-8")
    if len(serialized) > MAX_PAYLOAD_BYTES:
        raise ValueError(
            f"avatar_loop serialized size exceeds {MAX_PAYLOAD_BYTES} bytes"
        )
    return normalized


def sanitize_avatar_loop(obj):
    """Fail-safe wrapper around ``validate_avatar_loop`` that never raises."""
    try:
        return validate_avatar_loop(obj)
    except Exception:
        return None


def encode_frames_to_loop(frames_bytes, fps=DEFAULT_FPS):
    """Pack a sequence of 512-byte 1-bit frames into a canonical wire dict."""
    if (
        frames_bytes is None
        or isinstance(frames_bytes, (bytes, bytearray, memoryview, str, dict))
        or hasattr(frames_bytes, "keys")
        or not (hasattr(frames_bytes, "__len__") and hasattr(frames_bytes, "__getitem__"))
    ):
        raise ValueError("frames_bytes must be a sequence of frame byte buffers")

    if type(fps) is not int:
        raise ValueError("avatar_loop.fps must be an integer")
    if not (MIN_FPS <= fps <= MAX_FPS):
        raise ValueError(
            f"avatar_loop.fps must be in [{MIN_FPS}, {MAX_FPS}], got {_fmt_int(fps)}"
        )

    frame_count = len(frames_bytes)
    if not (MIN_FRAMES <= frame_count <= MAX_FRAMES):
        raise ValueError(
            f"avatar_loop.frames must be in [{MIN_FRAMES}, {MAX_FRAMES}], "
            f"got {frame_count}"
        )

    chunks = []
    for i in range(frame_count):
        err_msg = f"frame {i} must be bytes-like of length {BYTES_PER_FRAME}"
        chunks.append(_extract_frame_bytes(frames_bytes[i], err_msg))

    raw = b"".join(chunks)
    bits = base64.b64encode(raw).decode("ascii")
    return validate_avatar_loop(
        {
            "v": VERSION,
            "w": WIDTH,
            "h": HEIGHT,
            "fps": fps,
            "frames": frame_count,
            "bits": bits,
        }
    )


def decode_loop_to_frames(loop_obj):
    """Validate a wire object and unpack it into independent 512-byte frames."""
    if loop_obj is None:
        raise ValueError("avatar_loop must not be None")
    normalized = validate_avatar_loop(loop_obj)
    raw = base64.b64decode(normalized["bits"].encode("ascii"), validate=True)
    return [
        raw[i * BYTES_PER_FRAME : (i + 1) * BYTES_PER_FRAME]
        for i in range(normalized["frames"])
    ]


def pack_pixels_to_frame(pixels):
    """Pack 4096 row-major binary pixels (0/1 or bool) into 512 MSB-first bytes."""
    if (
        pixels is None
        or isinstance(pixels, (str, dict))
        or hasattr(pixels, "keys")
        or not (hasattr(pixels, "__len__") and hasattr(pixels, "__getitem__"))
        or len(pixels) != PIXELS_PER_FRAME
    ):
        raise ValueError(f"pixels must be a sequence of length {PIXELS_PER_FRAME}")
    out = bytearray(BYTES_PER_FRAME)
    for p in range(PIXELS_PER_FRAME):
        if pixels[p]:
            out[p >> 3] |= 1 << (7 - (p & 7))
    return bytes(out)


def unpack_frame_to_pixels(frame):
    """Unpack a 512-byte MSB-first frame into 4096 row-major ints (0 or 1)."""
    raw = _extract_frame_bytes(
        frame, f"frame must be bytes-like of length {BYTES_PER_FRAME}"
    )
    pixels = [0] * PIXELS_PER_FRAME
    for byte_idx in range(BYTES_PER_FRAME):
        b = raw[byte_idx]
        if b:
            base = byte_idx << 3
            for bit in range(8):
                if b & (1 << (7 - bit)):
                    pixels[base + bit] = 1
    return pixels


__all__ = [
    "VERSION",
    "WIRE_VERSION",
    "WIDTH",
    "HEIGHT",
    "PIXELS_PER_FRAME",
    "BYTES_PER_FRAME",
    "MIN_FRAMES",
    "MAX_FRAMES",
    "DEFAULT_FRAMES",
    "MIN_FPS",
    "MAX_FPS",
    "DEFAULT_FPS",
    "MAX_PAYLOAD_BYTES",
    "MAX_SERIALIZED_BYTES",
    "ALLOWED_KEYS",
    "validate_avatar_loop",
    "sanitize_avatar_loop",
    "encode_frames_to_loop",
    "decode_loop_to_frames",
    "pack_pixels_to_frame",
    "unpack_frame_to_pixels",
]
