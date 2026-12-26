"""Renders the game's music to web/music/. The tunes are written here as notes and
played by the FluidR3 GM sound font (MIT license); the glow behind them is made of
sine waves. One melody is borrowed: see `epitaph`.

    apt install fluidsynth fluid-soundfont-gm ffmpeg && pip install numpy
    python3 tools/sounds/music.py [tune ...]

A tune has voices. A voice is a list of (beat, key, beats, loudness), is played by
itself, and gets its place, its share of the hall and its tone when all are mixed.
"""
import os
import random
import re
import struct
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

import numpy as np

RATE = 44100
FONT = os.environ.get("FONT", "/usr/share/sounds/sf2/FluidR3_GM.sf2")
OUT = os.environ.get("OUT", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "web", "music"))
# All tunes are equally loud; the game decides how loud that is.
LOUDNESS = -20

CELESTA, VIBES, BELLS, DULCIMER = 8, 11, 14, 15
LYRE, VIOLA, CELLO, BASS, TREMOLO, HARP = 24, 41, 42, 43, 44, 46
STRINGS, CHOIR, VOICE, HORN, OBOE, FLUTE, FIDDLE, TAIKO = 49, 52, 53, 60, 68, 73, 110, 116
GLOW = -1

LYDIAN = [0, 2, 4, 6, 7, 9, 11]
IONIAN = [0, 2, 4, 5, 7, 9, 11]
MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10]
DORIAN = [0, 2, 3, 5, 7, 9, 10]
AEOLIAN = [0, 2, 3, 5, 7, 8, 10]

THIRDS, OPEN = (0, 2, 4), (0, 4, 7)


def pitch(root, scale, degree):
    octave, step = divmod(degree, len(scale))
    return root + 12 * octave + scale[step]


# --- playing ---------------------------------------------------------------------------
def varlen(n):
    out = [n & 127]
    while n := n >> 7:
        out.insert(0, n & 127 | 128)
    return bytes(out)


def midi(path, notes, program, bpm, breath):
    """`breath`: long notes swell and, late, begin to tremble, as from a bow or a mouth."""
    ticks = 480
    events = [(0, 0, bytes([0xB0, 11, 108]))]
    for beat, key, length, loud in notes:
        at = max(0, round(beat * ticks))
        end = at + max(20, round(length * ticks))
        events.append((at, 2, bytes([0x90, key, max(1, min(127, round(loud * 127)))])))
        events.append((end, 0, bytes([0x80, key, 0])))
        seconds = length * 60 / bpm
        if breath and seconds > 0.7:
            for i in range(13):
                k = i / 12
                when = round(at + k * (end - at) * 0.97)
                events.append((when, 1, bytes([0xB0, 11, round(78 + 44 * np.sin(np.pi * min(1, k * 0.8 + 0.12)))])))
                events.append((when, 1, bytes([0xB0, 1, round(breath * max(0, k - 0.3) / 0.7)])))
    events.sort(key=lambda e: e[:2])
    track = b"\0\xff\x51\x03" + struct.pack(">I", round(60e6 / bpm))[1:] + bytes([0, 0xC0, program])
    now = 0
    for at, _, data in events:
        track += varlen(at - now) + data
        now = at
    track += b"\x83\x00\xff\x2f\0"
    with open(path, "wb") as f:
        f.write(b"MThd" + struct.pack(">IHHH", 6, 0, 1, ticks) + b"MTrk" + struct.pack(">I", len(track)) + track)


def play(notes, program, bpm, breath=0):
    """One voice as stereo samples."""
    if program == GLOW:
        return glow(notes, bpm)
    with tempfile.TemporaryDirectory() as tmp:
        midi(f"{tmp}/v.mid", notes, program, bpm, breath)
        subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.5", "-R", "0", "-C", "0", "-r", str(RATE), "-O", "float", "-T", "raw", "-F", f"{tmp}/v.raw", FONT, f"{tmp}/v.mid"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return np.fromfile(f"{tmp}/v.raw", dtype="<f4").reshape(-1, 2).astype(np.float64)


def glow(notes, bpm):
    """Light without an instrument: sines, a little apart in the two ears, that come and go."""
    beat = 60 / bpm
    out = np.zeros((int((max(b + n for b, _, n, _ in notes) * beat + 6) * RATE), 2))
    rng = np.random.default_rng(5)
    for start, key, length, loud in notes:
        seconds = length * beat + 4
        t = np.arange(int(seconds * RATE)) / RATE
        shape = np.clip(t / 2.8, 0, 1) ** 2 * (3 - 2 * np.clip(t / 2.8, 0, 1)) * np.clip((seconds - t) / 4.2, 0, 1) ** 2
        f = 440 * 2 ** ((key - 69) / 12)
        at = max(0, int(start * beat * RATE))
        for k in (1, 2, 3, 4, 5):
            for ear in (0, 1):
                off = 2 ** (rng.uniform(-3.5, 3.5) / 1200)
                sway = 0.7 + 0.3 * np.sin(2 * np.pi * rng.uniform(0.05, 0.17) * t + rng.uniform(0, 6.28))
                wave = np.sin(2 * np.pi * f * k * off * t + rng.uniform(0, 6.28)) * sway * shape * loud / k**1.7
                out[at:at + len(t), ear] += wave[: len(out) - at]
    return out


# --- mixing ----------------------------------------------------------------------------
def band(x, low=None, high=None):
    """Gentle filters, done in the frequency domain."""
    n = len(x)
    size = 1 << (n - 1).bit_length()
    f = np.fft.rfftfreq(size, 1 / RATE)
    gain = np.ones_like(f)
    if low:
        gain *= 1 / np.sqrt(1 + (low / np.maximum(f, 1)) ** 4)
    if high:
        gain *= 1 / np.sqrt(1 + (f / high) ** 4)
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c], size) * gain, size)[:n] for c in (0, 1)], 1)


def hall(x, seconds, seed=3):
    """A great room: decaying noise whose treble dies first."""
    rng = np.random.default_rng(seed)
    n = int(seconds * 1.2 * RATE)
    t = np.arange(n) / RATE
    noise = rng.standard_normal((n, 2))
    echo = band(noise, 900, 5000) * np.exp(-t * 6.9 / (seconds * 0.5))[:, None] * 0.6 + band(noise, 180, 1300) * np.exp(-t * 6.9 / seconds)[:, None]
    echo *= np.minimum(1, t / 0.03)[:, None]
    echo /= np.sqrt((echo**2).sum(0))
    size = 1 << (len(x) + n - 1).bit_length()
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c], size) * np.fft.rfft(echo[:, c], size), size)[: len(x) + n] for c in (0, 1)], 1)


def mix(name, bpm, room, end, voices):
    """`voices`: name -> (hand, program, gain, side -1..1, hall, low, high[, breath])."""
    parts = [(hand.notes, *rest) for hand, *rest in voices.values() if hand.notes]
    with ThreadPoolExecutor(4) as pool:
        played = list(pool.map(lambda v: play(v[0], v[1], bpm, v[7] if len(v) > 7 else 0), parts))
    n = int((end * 60 / bpm + room + 1) * RATE)
    dry, wet = np.zeros((n, 2)), np.zeros((n, 2))
    for (_, _, gain, side, send, low, high, *_), sound in zip(parts, played):
        x = np.zeros((n, 2))
        m = min(n, len(sound))
        x[:m] = sound[:m]
        x = band(x, low, high * 1.35)
        level = np.sqrt(np.mean(x[np.abs(x).sum(1) > 1e-4] ** 2)) + 1e-9
        x *= gain * 0.1 / level
        x *= np.array([np.cos((side + 1) * np.pi / 4), np.sin((side + 1) * np.pi / 4)]) * 1.41
        dry += x
        wet += x * send * 0.6
    out = dry + hall(wet, room)[:n]
    # It comes out of silence and goes back there.
    k = int(room * RATE)
    out[-k:] *= (np.cos(np.linspace(0, np.pi / 2, k)) ** 2)[:, None]
    save(out, name)


def loudness(path):
    said = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", said)[-1])


def save(x, name):
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        def write(y, path, *how):
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-", *how, path], input=y.astype("<f4").tobytes(), check=True)

        x = x / np.abs(x).max() * 0.5
        write(x, f"{tmp}/a.wav", "-c:a", "pcm_f32le")
        x *= 10 ** ((LOUDNESS - loudness(f"{tmp}/a.wav")) / 20)
        over = np.abs(x).max()
        x = np.where(np.abs(x) > 0.6, np.sign(x) * (0.6 + 0.35 * np.tanh((np.abs(x) - 0.6) / 0.35)), x)
        path = os.path.join(OUT, f"{name}.mp3")
        write(x, path, "-ar", "32000", "-codec:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1")
    print(f"{name}: {len(x) / RATE:.0f} s, {os.path.getsize(path) // 1024} KB, peak {over:.2f}")


# --- writing ---------------------------------------------------------------------------
class Hand:
    """Turns written phrases into notes, a little uneven, as a player would."""

    def __init__(self, root, scale, seed):
        self.root, self.scale = root, scale
        self.rng = random.Random(seed)
        self.notes = []

    def add(self, beat, degree, beats, loud=0.6, loose=0.012):
        self.notes.append((max(0, beat + self.rng.gauss(0, loose)), pitch(self.root, self.scale, degree), beats, min(1, loud * self.rng.uniform(0.92, 1.06))))

    def line(self, beat, phrase, loud=0.6, up=0, ring=1.0):
        """`phrase`: words like `4:1` (degree:beats), `-:1` (rest), `4*:1` (with a
        grace note from above), `4,2:1` (two at once). Bars are only for the reader."""
        words = [w.split(":") for w in phrase.replace("|", "").split()]
        total = sum(float(b) for _, b in words)
        start = beat
        for step, beats in words:
            beats = float(beats)
            if step != "-":
                # A phrase grows to its middle and lets go of its end.
                arc = 0.86 + 0.2 * np.sin(np.pi * ((beat - start) / total * 0.85 + 0.1))
                for one in step.split(","):
                    degree = int(one.rstrip("*")) + up
                    if one.endswith("*"):
                        self.add(beat - 0.12, degree + 1, 0.13, loud * 0.6, 0.004)
                    self.add(beat, degree, beats * ring, loud * arc)
            beat += beats
        return beat

    def chord(self, beat, root, beats, loud=0.4, tones=THIRDS, low=-7, roll=0.0):
        """Low enough to stay below the tune: the tones are folded into one octave from `low`."""
        for i, d in enumerate(sorted(low + (root + t - low) % 7 for t in tones)):
            self.add(beat + i * roll, d, beats, loud)

    def picks(self, beat, root, beats, pattern, step, loud=0.4, ring=2.5):
        """A chord one string after the other, again and again."""
        for i in range(round(beats / step)):
            d = pattern[i % len(pattern)]
            if d is not None:
                self.add(beat + i * step, root + d, step * ring, loud * (1.12 if i % len(pattern) == 0 else 0.92))


class Skin(Hand):
    """Drums: their pitch is a key, not a degree."""

    def hit(self, beat, key, loud):
        self.notes.append((max(0, beat + self.rng.gauss(0, 0.008)), key, 1, min(1, loud * self.rng.uniform(0.86, 1.08))))


def hands(root, scale, count, seed):
    return [Hand(root, scale, seed + i) for i in range(count)]


# --- the tunes --------------------------------------------------------------------------
# The theme of the whole game: a fifth, the octave, and down again by another way.
THEME = ["0:1.5 4:.5 7:2 | 6:1 4:1 5:2 | 4:1.5 2:.5 1:1 2:1 | 4:4", "0:1.5 4:.5 8:2 | 7:1 6:1 4:2 | 5:1.5 4:.5 2:1 1:1 | 0:4"]


def threshold():
    """Above the clouds. The first thing one hears: wide, bright and slow."""
    bpm = 58
    horn, harp, bells, choir, strings, bass, light, flute = hands(50, LYDIAN, 8, 1)
    chords = [[0, 5, 4, 0], [0, 5, 1, 0]]
    bridge = "9:2 8:1 7:1 | 8:3 6:1 | 7:2 5:1 4:1 | 5:1 6:1 4:2 | 9:2 8:1 7:1 | 10:2 9:1 8:1 | 7:1.5 6:.5 5:2 | 4:4"
    under = [5, 1, 5, 4, 5, 1, 5, 4]
    plan = ["dawn", "horn", "flute", "bridge", "both", "dusk"]
    at = 0
    for part in plan:
        roots = under if part == "bridge" else chords[0] + chords[1]
        if part == "horn":
            horn.line(at, " ".join(THEME), 0.52)
        if part == "flute":
            flute.line(at, " ".join(THEME), 0.5, up=7)
            horn.line(at + 14, "4:2 | 5:2 4:2 | -:4 | 3:2 1:2 | 2:4", 0.34)
        if part == "bridge":
            flute.line(at, bridge, 0.52)
            choir.line(at + 16, "5:4 | 3:4 | 4:4 | 4:4", 0.4)
        if part == "both":
            horn.line(at, " ".join(THEME), 0.62)
            flute.line(at, "-:4 | 11:2 9:2 | 8:2 6:2 | 7:4 | -:4 | 9:2 11:2 | 12:2 10:2 | 9:4", 0.42)
        if part == "dusk":
            horn.line(at, THEME[0], 0.4)
            bells.line(at + 16, "7:1.5 11:.5 14:2 | 13:1 11:1 12:2 | 11:1.5 9:.5 8:1 7:1 | 7:4", 0.4, ring=2)
        for i, r in enumerate(roots):
            t = at + i * 4
            full = part in ("bridge", "both")
            if part != "dusk" or i < 7:
                harp.picks(t, 0, 4, [r - 7, r - 3, r, r + 2, r + 4, r + 2, r, r - 3], 0.5, 0.42 if full else 0.34)
            strings.chord(t, r, 4.2, 0.44 if full else 0.34)
            light.chord(t, r, 4, 0.5, low=0)
            bass.add(t, r - 7 if r < 4 else r - 14, 4.1, 0.45)
            if part in ("both", "dusk") or part == "horn" and i > 3:
                choir.chord(t, r, 4.1, 0.36, low=2)
            if part in ("dawn", "bridge", "flute") and i % 2:
                bells.line(t + 1, ["14:1 11:.5 9:1.5", "11:.5 12:.5 16:2"][i // 2 % 2] if r == 0 else f"{r + 9}:1 {r + 11}:2", 0.3, ring=2)
        at += 32
    for i, d in enumerate((-7, -3, 0, 2, 4, 7)):
        harp.add(at + i * 0.14, d, 6, 0.42)
    strings.chord(at, 0, 6, 0.34)
    light.chord(at, 0, 5, 0.5, low=0)
    mix("threshold", bpm, 5.5, at + 6, {
        "horn": (horn, HORN, 0.8, -0.2, 0.65, 90, 2600, 12),
        "flute": (flute, FLUTE, 0.6, 0.25, 0.6, 220, 4600, 34),
        "harp": (harp, HARP, 0.62, 0.3, 0.45, 70, 5200),
        "bells": (bells, CELESTA, 0.34, -0.45, 0.8, 300, 6000),
        "choir": (choir, CHOIR, 0.42, 0, 0.7, 160, 2800),
        "strings": (strings, STRINGS, 0.55, 0, 0.55, 110, 2600),
        "bass": (bass, CELLO, 0.4, 0.05, 0.3, 45, 1200, 10),
        "light": (light, GLOW, 0.3, 0, 0.5, 200, 4000),
    })


def embers():
    """A long hall in the north after dark: a fiddle, a drone and a slow drum, in three."""
    bpm = 66
    fiddle, cello, drone, lyre, low, horn, choir = hands(50, DORIAN, 7, 20)
    drum = Skin(0, [0], 29)
    a = ["0:1 2:.5 3:.5 4:1", "4:.5 5:.5 4*:.5 2:.5 3:1", "2:1 1:.5 0:.5 1:1", "-1:1 0:2"]
    a2 = ["0:1 2:.5 3:.5 4:1", "6*:1 5:.5 4:.5 5:1", "4:.5 3:.5 2*:1 1:1", "0:3"]
    b = ["7:1.5 6:.5 8:1", "7*:1 4:2", "5:1 6:.5 5:.5 4:1", "3*:1 4:2"]
    b2 = ["7:1.5 8:.5 9:1", "8*:1 7:.5 6:.5 7:1", "5:.5 4:.5 3*:1 1:1", "0:3"]
    c = ["4:2 3:1", "4:1 6:2", "5:2 3:1", "4:3"]
    c2 = ["7:2 6:1", "4:1 5:2", "3:1 2:1 1:1", "0:3"]
    roots = {"a": [0, 0, 6, 0, 0, 3, 6, 0], "b": [0, 0, 3, 4, 0, 6, 3, 0], "c": [0, 6, 3, 4, 0, 3, 6, 0]}
    tune = {"a": a + a2, "b": b + b2, "c": c + c2}
    plan = [("a", None), ("a", "fiddle"), ("a", "cello"), ("b", "fiddle"), ("c", "horn"), ("a", "both"), ("b", "both"), ("c", "choir"), ("a", "last")]
    at = 0
    for part, (form, who) in enumerate(plan):
        words = " | ".join(tune[form])
        if who in ("fiddle", "both", "last"):
            fiddle.line(at, words, 0.5 if who == "last" else 0.58, up=7)
        if who == "cello":
            cello.line(at, words, 0.6)
        if who == "both":
            # The cello answers in long notes under the fiddle.
            cello.line(at, "4:3 | 2:3 | 1:3 | 0:3 | 2:3 | 3:3 | 1:2 -1:1 | 0:3" if form == "a" else "2:3 | 4:3 | 3:3 | 1:3 | 2:3 | 1:3 | 3:2 1:1 | 0:3", 0.46)
        if who == "horn":
            horn.line(at, words, 0.5)
        if who == "choir":
            choir.line(at, words, 0.5)
            cello.line(at + 12, " | ".join(c2), 0.42)
        for i, r in enumerate(roots[form]):
            t = at + i * 3
            below = r - 7 if r > 2 else r
            lyre.picks(t, below, 3, [0, 4, 7, 4, 9, 4] if i % 2 else [0, 4, 7, 9, 7, 4], 0.5, 0.36)
            low.add(t, below - 7 if below > -3 else below, 3.05, 0.5)
            drone.add(t, 0, 3.05, 0.4)
            drone.add(t, 4, 3.05, 0.3)
            if form == "c" or who == "both":
                choir.chord(t, r, 3.05, 0.3, OPEN, low=0) if who != "choir" else None
            if part and who != "last":
                drum.hit(t, 36, 0.52)
                if i % 2:
                    drum.hit(t + 2, 41, 0.26)
                if i % 4 == 3:
                    drum.hit(t + 2.5, 41, 0.2)
        at += 24
    for i, d in enumerate((-7, -3, 0, 4, 7)):
        lyre.add(at + i * 0.1, d, 5, 0.42)
    fiddle.add(at, 7, 4, 0.36)
    low.add(at, -7, 5, 0.45)
    drone.chord(at, 0, 5, 0.34, OPEN, low=0)
    mix("embers", bpm, 4, at + 5, {
        "fiddle": (fiddle, FIDDLE, 0.52, 0.2, 0.55, 200, 3400, 30),
        "viola": (fiddle, VIOLA, 0.4, 0.1, 0.6, 200, 3000, 30),
        "cello": (cello, CELLO, 0.75, -0.25, 0.45, 70, 2400, 26),
        "horn": (horn, HORN, 0.7, -0.35, 0.75, 90, 2000, 10),
        "choir": (choir, VOICE, 0.42, 0, 0.75, 130, 2200),
        "lyre": (lyre, LYRE, 0.62, 0.3, 0.35, 80, 4200),
        "drone": (drone, STRINGS, 0.32, 0, 0.4, 90, 1500),
        "low": (low, CELLO, 0.42, 0, 0.25, 45, 900),
        "drum": (drum, TAIKO, 0.5, 0, 0.45, 40, 1600),
    })


# The song on the tombstone of Seikilos, from the first or second century: the oldest
# one we still have from its first note to its last. "While you live, shine."
SEIKILOS = [
    "0:1 4:2 4:3 | 2:1 3:1 4:1 3:3",
    "2:2 3:1 4:1 3:1 2:1 | 1:1 0:2 1:1.5 -1:1.5",
    "0:1 2:1 4:1 3:1 2:1 3:1 | 2:1 0:2 1:1.5 -1:1.5",
    "0:1 2:1 1:1 3:1 4:1 2:1 | 0:2 0:1 0:1 -2:1 -3:1",
]


def epitaph():
    """An old song and what one could play around it, on a lyre, a flute and a few voices."""
    bpm = 138  # eighths
    lyre, harp, flute, oboe, drone, strings, choir, bells = hands(57, MIXOLYDIAN, 8, 40)
    drum = Skin(0, [0], 49)
    song = " | ".join(SEIKILOS)
    # Our own middle part, in the same steps.
    other = "7:3 6:2 5:1 | 4:3 5:3 | 4:2 3:1 2:2 1:1 | 2:6 | 4:3 5:2 6:1 | 7:3 4:3 | 3:2 2:1 1:2 -1:1 | 0:6"
    below = "4:6 | 2:6 | 1:6 | 0:3 -1:3 | 2:6 | 4:6 | 1:6 | 0:6"
    under = {"song": [0, 3, 3, 6, 0, 6, 6, 0], "other": [0, 3, 1, 0, 0, 0, 6, 0]}
    plan = [("intro", "song"), ("lyre", "song"), ("flute", "song"), ("other", "other"), ("oboe", "song"), ("other2", "other"), ("all", "song"), ("last", "song")]
    at = 0
    for part, form in plan:
        bars = 4 if part == "intro" else 8
        if part in ("lyre", "last"):
            lyre.line(at, song, 0.62, ring=1.6)
        if part == "flute":
            flute.line(at, song, 0.52, up=7)
        if part == "oboe":
            oboe.line(at, song, 0.46)
            flute.line(at, below, 0.36, up=7)
        if part == "all":
            flute.line(at, song, 0.55, up=7)
            lyre.line(at, song, 0.55, ring=1.6)
            choir.line(at, below, 0.42)
        if part == "other":
            flute.line(at, other, 0.52)
        if part == "other2":
            lyre.line(at, other, 0.6, ring=2)
            oboe.line(at, below, 0.36)
        for i in range(bars):
            t = at + i * 6
            r = [0, 0, 0, 0][i] if part == "intro" else under[form][i]
            r = r - 7 if r > 2 else r
            quiet = part in ("lyre", "last")
            harp.picks(t, r - 7, 6, [0, 7, None, 4, 7, None] if quiet else [0, 4, 7, 9, 7, 4], 1, 0.3 if quiet else 0.38)
            drone.add(t, -7, 6.1, 0.4)
            drone.add(t, -3, 6.1, 0.3)
            if not quiet:
                strings.chord(t, r, 6.1, 0.34, OPEN if form == "song" else THIRDS, low=-7)
            if part in ("flute", "other", "oboe", "other2", "all"):
                drum.hit(t, 40, 0.34)
                drum.hit(t + 3, 47, 0.2)
                if i % 2:
                    drum.hit(t + 5, 47, 0.16)
            if part in ("intro", "other", "all") and i % 2 == 0:
                bells.line(t + 3, "14:1 11:1 9:2" if i % 4 else "11:1 14:3", 0.26, ring=2)
        at += bars * 6
    for i, d in enumerate((-7, -3, 0, 4, 7)):
        lyre.add(at + i * 0.22, d, 10, 0.46)
    drone.add(at, -7, 10, 0.36)
    mix("epitaph", bpm, 3.8, at + 10, {
        "lyre": (lyre, LYRE, 0.85, -0.15, 0.4, 90, 5000),
        "shine": (lyre, HARP, 0.4, -0.2, 0.5, 120, 5600),
        "harp": (harp, HARP, 0.6, 0.35, 0.4, 70, 4600),
        "flute": (flute, FLUTE, 0.66, 0.15, 0.55, 220, 4600, 32),
        "oboe": (oboe, OBOE, 0.42, -0.3, 0.6, 200, 3200, 24),
        "choir": (choir, CHOIR, 0.4, 0, 0.7, 160, 2600),
        "strings": (strings, STRINGS, 0.4, 0, 0.5, 110, 2000),
        "drone": (drone, CELLO, 0.36, 0, 0.35, 50, 1200),
        "bells": (bells, CELESTA, 0.24, 0.5, 0.8, 300, 5600),
        "drum": (drum, TAIKO, 0.3, 0.05, 0.4, 60, 2200),
    })


def longships():
    """Out on grey water: oars, low strings, and a horn from the next ship."""
    bpm = 76
    horn, cello, oars, pad, low, fiddle, choir, lyre = hands(52, AEOLIAN, 8, 60)
    drum = Skin(0, [0], 69)
    a = "0:2 4:1 3:1 | 4:3 2:1 | 3:2 2:1 1:1 | 0:4"
    a2 = "0:2 4:1 5:1 | 6:3 4:1 | 5:1 4:1 3:1 1:1 | 2:4"
    b = "7:2 6:1 4:1 | 5:3 4:1 | 3:1 4:1 5:1 3:1 | 4:4"
    b2 = "7:2 8:1 9:1 | 8:2 6:2 | 5:1 4:1 2:1 1:1 | 0:4"
    chords = {"a": [0, 0, 6, 0, 0, 2, 3, 2], "b": [0, 5, 3, 4, 0, 6, 5, 0]}
    plan = [("a", None), ("a", "cello"), ("b", "horn"), ("a", "fiddle"), ("b", "both"), ("a", "rest"), ("b", "choir"), ("a", "last")]
    at = 0
    for form, who in plan:
        words = " | ".join((a, a2) if form == "a" else (b, b2))
        if who in ("cello", "last"):
            cello.line(at, words, 0.6)
        if who == "horn":
            horn.line(at, words, 0.54)
        if who == "fiddle":
            fiddle.line(at, words, 0.5, up=7)
            horn.line(at + 12, "4:4 | 7:4 | 6:4 | 5:4 | 4:4", 0.34)
        if who == "both":
            horn.line(at, words, 0.6)
            fiddle.line(at, "11:4 | 9:4 | 10:4 | 8:4 | 11:4 | 13:4 | 12:2 9:2 | 7:4", 0.42)
        if who == "choir":
            choir.line(at, words, 0.56)
            cello.line(at, "4:4 | 2:4 | 3:4 | 1:4 | 2:4 | 1:4 | 0:2 1:2 | 0:4", 0.42)
        for i, r in enumerate(chords[form]):
            t = at + i * 4
            r = r - 7 if r > 3 else r
            if who != "rest":
                oars.picks(t, r - 7 if r > -2 else r, 4, [0, 7, 4, 7, 0, 7, 4, 2 if i % 2 else 7], 0.5, 0.42, 0.9)
            lyre.picks(t, r, 4, [None, 4, 7, 9] if who != "rest" else [0, 4, 7, 9, 11, 9, 7, 4], 1 if who != "rest" else 0.5, 0.34)
            pad.chord(t, r, 4.1, 0.38, THIRDS if form == "b" else OPEN)
            low.add(t, r - 7 if r > -3 else r, 4.05, 0.46)
            if who not in ("rest", "last"):
                for beat, key, loud in [(0, 36, 0.56), (1.5, 41, 0.22), (2, 38, 0.36), (3.5, 41, 0.2)]:
                    if who or beat == 0:
                        drum.hit(t + beat, key, loud)
        at += 32
    cello.add(at, 0, 6, 0.42)
    pad.chord(at, 0, 6, 0.34, OPEN)
    low.add(at, -7, 6, 0.44)
    drum.hit(at, 36, 0.4)
    mix("longships", bpm, 4.2, at + 6, {
        "horn": (horn, HORN, 0.8, -0.3, 0.7, 90, 2400, 10),
        "cello": (cello, CELLO, 0.75, 0.15, 0.45, 70, 2400, 26),
        "fiddle": (fiddle, VIOLA, 0.55, 0.3, 0.6, 200, 3200, 30),
        "choir": (choir, CHOIR, 0.55, 0, 0.7, 130, 2400),
        "oars": (oars, CELLO, 0.42, -0.1, 0.35, 60, 1500),
        "lyre": (lyre, LYRE, 0.45, 0.4, 0.4, 90, 4200),
        "pad": (pad, STRINGS, 0.45, 0, 0.55, 110, 1900),
        "low": (low, BASS, 0.4, 0, 0.2, 42, 700),
        "drum": (drum, TAIKO, 0.55, 0, 0.45, 40, 1500),
    })


def olives():
    """Noon on a hill in the south, in seven: three, two and two."""
    bpm = 150  # eighths
    lyre, harp, flute, oboe, strings, low, bells = hands(52, DORIAN, 7, 80)
    drum = Skin(0, [0], 89)
    a = "4:3 5:2 4:2 | 2:3 3:2 4:2 | 3*:3 2:2 1:2 | 2:7 | 4:3 5:2 4:2 | 6:3 5:2 4:2 | 3:1 2:1 1:1 2:2 -1:2 | 0:7"
    b = "7:3 8:2 7:2 | 6:3 4:4 | 5:3 6:2 5:2 | 4:7 | 7:3 8:2 9:2 | 8*:3 6:4 | 5:1 4:1 3:1 4:2 1:2 | 0:7"
    c = "2:7 | 4:3 1:4 | 3:7 | 1:5 2:2 | 2:3 4:4 | 6:3 4:4 | 3:3 1:4 | 0:7"
    chords = {"a": [0, 0, 6, 2, 0, 2, 6, 0], "b": [0, 2, 3, 4, 0, 6, 3, 0], "c": [0, 4, 3, 6, 0, 2, 6, 0]}
    form = {"a": a, "b": b, "c": c}
    plan = [("a", None), ("a", "lyre"), ("a", "flute"), ("b", "lyre"), ("c", "flute"), ("a", "both"), ("b", "both"), ("c", "oboe"), ("a", "last")]
    at = 0
    for part, (which, who) in enumerate(plan):
        if who in ("lyre", "both", "last"):
            lyre.line(at, form[which], 0.6, up=0 if who == "both" else 7 if which == "a" else 0, ring=1.8)
        if who in ("flute", "both"):
            flute.line(at, form[which], 0.5, up=7)
        if who == "oboe":
            oboe.line(at, form[which], 0.46, up=7)
        for i, r in enumerate(chords[which]):
            t = at + i * 7
            r = r - 7 if r > 3 else r
            harp.picks(t, r - 7 if r > 0 else r, 7, [0, 4, 7, 9, 7, 4, 7] if i % 2 else [0, 4, 7, 4, 9, 7, 4], 1, 0.4 if who != "last" else 0.32)
            strings.chord(t, r, 7.1, 0.34)
            low.add(t, r - 7 if r > -3 else r, 2.8, 0.44)
            low.add(t + 3, r - 7 if r > -3 else r, 3.9, 0.36)
            if who not in (None, "last"):
                for beat, key, loud in [(0, 43, 0.4), (3, 50, 0.24), (5, 50, 0.26)]:
                    drum.hit(t + beat, key, loud)
            if part % 3 == 0 and i % 4 == 3:
                bells.line(t + 2, "7:1 9:1 11:3", 0.26, up=7 if r == 0 else r + 7, ring=2)
        at += 56
    for i, d in enumerate((-7, -3, 0, 2, 4, 7)):
        harp.add(at + i * 0.3, d, 12, 0.42)
    strings.chord(at, 0, 12, 0.3)
    mix("olives", bpm, 3.4, at + 12, {
        "lyre": (lyre, LYRE, 0.85, -0.2, 0.35, 90, 5000),
        "shine": (lyre, DULCIMER, 0.2, -0.3, 0.5, 250, 4600),
        "flute": (flute, FLUTE, 0.62, 0.2, 0.5, 220, 4400, 32),
        "oboe": (oboe, OBOE, 0.42, 0.25, 0.6, 200, 3200, 24),
        "harp": (harp, HARP, 0.65, 0.35, 0.4, 70, 4800),
        "strings": (strings, STRINGS, 0.38, 0, 0.5, 120, 2000),
        "low": (low, BASS, 0.34, 0, 0.2, 45, 800),
        "bells": (bells, CELESTA, 0.22, 0.5, 0.8, 300, 5600),
        "drum": (drum, TAIKO, 0.34, 0, 0.35, 60, 2200),
    })


def aurora():
    """Far out, where the board floats: hardly anything, and light that moves."""
    bpm = 50
    light, bells, voice, vibes, low, strings = hands(49, LYDIAN, 6, 100)
    chords = [0, 4, 5, 1, 0, 5, 2, 4, 5, 1, 4, 0, 0, 4, 5, 1, 5, 0]
    sung = {4: "4:3 2:1 | 0:2 1:2 | 2:4 | 1:4", 8: "5:3 4:1 | 3:2 1:2 | 2:3 1:1 | 0:4", 12: "4:3 6:1 | 8:2 6:2 | 7:3 5:1 | 5:4 | 5:2 4:2 | 4:4"}
    for i, r in enumerate(chords):
        t = i * 8
        light.chord(t, r, 8, 0.6, THIRDS if r == 5 else (0, 2, 4, 8) if i % 3 else (0, 4, 8), low=0)
        strings.chord(t, r, 8.2, 0.34, OPEN)
        low.add(t, r - 7 if r > 3 else r, 8, 0.4)
        rng = random.Random(i)
        for k in range(5):
            bells.add(t + 0.75 + k * 1.5 + rng.choice((0, 0.25, 0.5)), 7 + r % 7 + rng.choice((0, 2, 4, 4, 8, 7)), 4, 0.24 + 0.14 * rng.random(), 0.03)
        vibes.picks(t, r, 8, [0, None, 4, None, 8, None, 4, None], 1, 0.3, 4)
    for bar, words in sung.items():
        t = bar * 8
        voice.line(t, " ".join(f"{d}:{float(b) * 2}" for d, b in (w.split(":") for w in words.replace("|", "").split())), 0.46, up=0)
    end = len(chords) * 8
    mix("aurora", bpm, 7, end + 1, {
        "voice": (voice, VOICE, 0.52, 0, 0.9, 200, 2600),
        "light": (light, GLOW, 0.8, 0, 0.5, 130, 4200),
        "bells": (bells, CELESTA, 0.42, 0.35, 0.9, 300, 6000),
        "vibes": (vibes, VIBES, 0.36, -0.35, 0.8, 150, 3600),
        "strings": (strings, STRINGS, 0.4, 0, 0.6, 110, 1800),
        "low": (low, CELLO, 0.3, 0, 0.3, 45, 800),
    })


def twilight():
    """A home is about to fall. The theme again, but the light has gone out of it."""
    bpm = 72
    horn, cello, strings, choir, pulse, low, harp, fiddle = hands(50, AEOLIAN, 8, 120)
    drum = Skin(0, [0], 129)
    dark = ["0:1.5 4:.5 7:2 | 6:1 4:1 5:2 | 4:1.5 2:.5 1:1 2:1 | 4:4", "0:1.5 4:.5 8:2 | 7:1 6:1 4:2 | 5:1.5 4:.5 2:1 1:1 | 0:4"]
    other = "4:1 5:1 4:1 2:1 | 3:3 2:1 | 2:1 3:1 4:1 6:1 | 5:4 | 7:2 6:1 5:1 | 4:2 2:2 | 3:1 2:1 1:2 | 0:4"
    chords = {"theme": [0, 3, 2, 0, 0, 2, 6, 0], "other": [0, 3, 0, 5, 5, 0, 6, 0]}
    plan = [("theme", None), ("theme", "cello"), ("other", "strings"), ("theme", "horn"), ("other", "choir"), ("theme", "all"), ("other", "cello"), ("theme", "last")]
    at = 0
    for which, who in plan:
        words = " | ".join(dark) if which == "theme" else other
        if who in ("cello", "last"):
            cello.line(at, words, 0.6)
        if who in ("horn", "all"):
            horn.line(at, words, 0.6)
        if who in ("strings", "all"):
            fiddle.line(at, words if who == "strings" else "11:4 | 10:4 | 9:4 | 7:4 | 7:4 | 9:4 | 8:4 | 7:4", 0.46, up=7 if who == "strings" else 0)
        if who == "choir":
            choir.line(at, words, 0.54)
        for i, r in enumerate(chords[which]):
            t = at + i * 4
            r = r - 7 if r > 3 else r
            pulse.picks(t, r - 7 if r > -2 else r, 4, [0, 7, 7, 4, 7, 7, 4, 7], 0.5, 0.4, 0.7)
            strings.chord(t, r, 4.1, 0.38)
            low.add(t, r - 7 if r > -3 else r, 4.05, 0.46)
            if who in ("horn", "all"):
                choir.chord(t, r, 4.1, 0.36, low=0)
            if i % 2:
                harp.line(t + 2, "7:.5 9:.5 11:1", 0.3, up=r if r > 0 else r + 7, ring=2)
            if who != "last":
                drum.hit(t, 33, 0.52)
                drum.hit(t + 0.5, 33, 0.3)
                if who in ("horn", "all", "choir"):
                    drum.hit(t + 2, 38, 0.36)
                    drum.hit(t + 3.5, 38, 0.24)
        at += 32
    cello.add(at, 0, 6, 0.4)
    strings.chord(at, 0, 6, 0.32, OPEN)
    low.add(at, -7, 6, 0.42)
    drum.hit(at, 33, 0.4)
    mix("twilight", bpm, 4.2, at + 6, {
        "horn": (horn, HORN, 0.85, -0.25, 0.65, 90, 2600, 10),
        "cello": (cello, CELLO, 0.78, 0.15, 0.45, 70, 2400, 26),
        "fiddle": (fiddle, VIOLA, 0.55, 0.3, 0.6, 200, 3000, 30),
        "choir": (choir, CHOIR, 0.5, 0, 0.7, 130, 2400),
        "strings": (strings, STRINGS, 0.45, 0, 0.5, 110, 1900),
        "pulse": (pulse, CELLO, 0.4, -0.15, 0.3, 60, 1500),
        "harp": (harp, HARP, 0.34, 0.45, 0.6, 150, 4600),
        "low": (low, BASS, 0.4, 0, 0.2, 40, 700),
        "drum": (drum, TAIKO, 0.55, 0, 0.45, 36, 1300),
    })


TUNES = {f.__name__: f for f in (threshold, embers, epitaph, longships, olives, aurora, twilight)}

if __name__ == "__main__":
    for name in sys.argv[1:] or TUNES:
        TUNES[name]()
