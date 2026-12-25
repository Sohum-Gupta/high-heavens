"""The workbench for the game's sounds: cutting recordings, bending them,
laying them over each other, playing notes, and saving the result."""
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt, sosfiltfilt

RATE = 44100
RAW = Path(__file__).parent / "raw"
FONT = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
rng = np.random.default_rng(7)
used = set()  # the recordings that ended up in a sound


def stereo(x):
    return x if x.ndim == 2 else np.stack([x, x], 1)


def fade(x, start=0.002, end=0.05):
    x = x.copy()
    a, b = min(len(x), int(start * RATE)), min(len(x), int(end * RATE))
    if a:
        x[:a] *= np.linspace(0, 1, a)[:, None]
    if b:
        x[-b:] *= (np.linspace(1, 0, b) ** 1.6)[:, None]
    return x


def level(x):
    """How loud the loudest 50 ms are."""
    mono = x.mean(1)
    n = int(0.05 * RATE)
    if len(mono) <= n:
        return np.sqrt(np.mean(mono**2) + 1e-12)
    return np.sqrt(np.convolve(mono**2, np.ones(n) / n, "valid").max() + 1e-12)


def even(x, to=0.25):
    return x * (to / level(x))


def low(x, hertz, order=2):
    return sosfilt(butter(order, hertz, "low", fs=RATE, output="sos"), x, axis=0)


def high(x, hertz, order=2):
    return sosfilt(butter(order, hertz, "high", fs=RATE, output="sos"), x, axis=0)


def band(x, a, b, order=2):
    return sosfilt(butter(order, [a, b], "band", fs=RATE, output="sos"), x, axis=0)


def pitch(x, by):
    """Faster and higher (by > 1), or slower and deeper, like a tape."""
    n = int(len(x) / by)
    at = np.linspace(0, len(x) - 1, n)
    if by > 1:
        x = sosfiltfilt(butter(4, min(0.95 / by, 0.95), "low", output="sos"), x, axis=0)
    return np.stack([np.interp(at, np.arange(len(x)), x[:, c]) for c in range(x.shape[1])], 1)


def rec(name, start=None, long=None, by=1.0, to=0.25, a=0.002, b=0.06, lo=None, hi=None):
    """
    A piece of a recording, `long` seconds from `start`. Without a start it
    begins at the recording's loudest beat.
    """
    x, rate = sf.read(RAW / f"{name}.wav", dtype="float64")
    used.add(str(name))
    x = stereo(x)
    if rate != RATE:
        x = resample_poly(x, RATE, rate, axis=0)
    x = high(x - x.mean(0), 25)
    if start is None:
        start = beat(x)
    i = int(start * RATE)
    x = x[i : i + int((long or 30) * by * RATE)]
    if by != 1:
        x = pitch(x, by)
    if hi:
        x = high(x, hi)
    if lo:
        x = low(x, lo)
    return fade(even(x, to), a, b)


def beat(x):
    """Where the loudest event of a recording begins."""
    w = RATE // 200
    env = np.sqrt(np.add.reduceat(x.mean(1) ** 2, np.arange(0, len(x), w)) / w)
    i = int(np.argmax(env))
    floor = max(env[i] * 0.12, np.percentile(env, 20) * 1.5)
    while i > 0 and env[i] > floor:
        i -= 1
    return i * w / RATE


def mix(*parts, long=None):
    """Parts are (sound, at, gain) or (sound, at, gain, pan)."""
    end = max(int(p[1] * RATE) + len(p[0]) for p in parts)
    out = np.zeros((end, 2))
    for x, at, gain, *pan in parts:
        i, pan = int(at * RATE), pan[0] if pan else 0
        out[i : i + len(x)] += stereo(x) * gain * np.array([1 - max(0, pan), 1 + min(0, pan)])
    if long:
        out = fade(out[: int(long * RATE)], 0, min(0.35, long / 3))
    return out


def shape(x, *points):
    """A volume drawn as (second, volume) points."""
    t = np.arange(len(x)) / RATE
    return x * np.interp(t, [p[0] for p in points], [p[1] for p in points])[:, None]


def noise(long, a, b):
    return band(rng.standard_normal((int(long * RATE), 2)), a, b) * 0.4


def sweep(long, f0, f1, wide=0.5, peak=0.5):
    """Air: noise whose colour glides from f0 to f1, swelling to its peak."""
    n = int(long * RATE)
    x = rng.standard_normal(n + 2048)
    out = np.zeros(n + 2048)
    size, hop = 1024, 256
    win = np.hanning(size)
    freq = np.fft.rfftfreq(size, 1 / RATE) + 1
    for i in range(0, n, hop):
        f = f0 * (f1 / f0) ** (i / n)
        s = np.fft.rfft(x[i : i + size] * win) * np.exp(-0.5 * (np.log2(freq / f) / wide) ** 2)
        out[i : i + size] += np.fft.irfft(s) * win
    k = np.linspace(0, 1, n)
    env = np.where(k < peak, (k / peak) ** 2, ((1 - k) / (1 - peak)) ** 1.7)
    return even(stereo(out[:n] * env))


def thump(long=0.5, f0=120, f1=38, to=0.15):
    """The weight under a blow: a sine that drops."""
    t = np.arange(int(long * RATE)) / RATE
    f = f1 + (f0 - f1) * np.exp(-t * 18)
    x = np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.exp(-t * 4.6 / long)
    return fade(even(stereo(np.tanh(x * 3)), to), 0.002, 0.05)


def notes(program, score, long, bank=0, wet=False, volume=110):
    """Notes from the sound font: score is a list of (at, note, length, force)."""
    ticks = 480
    events = []
    for at, note, length, force in score:
        events += [(at, 1, bytes([0x90, note, force])), (at + length, 0, bytes([0x80, note, 0]))]
    events.sort(key=lambda e: (e[0], e[1]))

    def var(n):
        out = [n & 127]
        while n := n >> 7:
            out.insert(0, n & 127 | 128)
        return bytes(out)

    track = b"\x00\xff\x51\x03\x07\xa1\x20" + bytes([0, 0xB0, 0, bank, 0, 0xC0, program, 0, 0xB0, 7, volume])
    now = 0
    for at, _, data in events:
        tick = round(at * ticks * 2)
        track += var(tick - now) + data
        now = tick
    track += b"\x00\xff\x2f\x00"
    midi = b"MThd\x00\x00\x00\x06\x00\x00\x00\x01" + ticks.to_bytes(2, "big") + b"MTrk" + len(track).to_bytes(4, "big") + track
    with tempfile.TemporaryDirectory() as d:
        Path(d, "a.mid").write_bytes(midi)
        subprocess.run(["fluidsynth", "-niq", "-g", "0.7", "-R", "1" if wet else "0", "-C", "0", "-r", str(RATE), "-F", f"{d}/a.wav", FONT, f"{d}/a.mid"], check=True, capture_output=True)
        x, _ = sf.read(f"{d}/a.wav")
    x = x[: int(long * RATE)]
    return fade(even(np.pad(x, ((0, max(0, int(long * RATE) - len(x))), (0, 0)))), 0, min(0.4, long / 3))


def hall(x, long=1.8, wet=0.3, dark=5000, more=0.8):
    """A stone hall around a sound."""
    n = int(long * RATE)
    t = np.arange(n) / RATE
    echo = np.random.default_rng(3).standard_normal((n, 2)) * np.exp(-6.9 * t / long)[:, None]
    echo = low(high(echo, 140), dark)
    echo /= np.sqrt((echo**2).sum(0))
    x = np.pad(x, ((0, int(more * RATE)), (0, 0)))
    tail = np.stack([fftconvolve(x[:, c], echo[:, c])[: len(x)] for c in (0, 1)], 1)
    return fade(x + tail * wet, 0, min(0.5, more * 0.8 + 0.02))


def back(x):
    return x[::-1].copy()


def drive(x, by=2.0):
    """Rougher and denser."""
    return np.tanh(x * by) / np.tanh(by)
