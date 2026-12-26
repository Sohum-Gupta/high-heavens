"""Makes every sound of the game: python make.py [name ...]. See README.md."""
import json
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf

import kit
from recipes import ALL

HERE = Path(__file__).parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent.parent / "web/sounds"


def finish(x, wide):
    """The same loudness for all, no peaks beyond the edge, no silence around."""
    x = kit.high(x, 28)
    # The loudest twentieth of a second, as the ear hears it: less bass counts.
    heard = kit.level(kit.high(x, 110)) * 0.7 + kit.level(x) * 0.3
    x = x * (0.24 / heard)
    x = np.where(np.abs(x) > 0.6, np.sign(x) * (0.6 + 0.36 * np.tanh((np.abs(x) - 0.6) / 0.36)), x)
    loud = np.flatnonzero(np.abs(x).max(1) > 0.004)
    x = x[max(0, loud[0] - 40) : loud[-1] + 400]
    x = kit.fade(x, 0.0008, 0.03)
    return x if wide else x.mean(1, keepdims=True)


def lasting(x):
    """The loudest 0.4 seconds, less the bass: how loud it feels."""
    y = np.pad(kit.high(x, 110), ((0, int(kit.RATE * 0.4)), (0, 0))).mean(1) ** 2
    n = int(kit.RATE * 0.4)
    sums = np.cumsum(np.pad(y, (n, 0)))
    return float(np.sqrt((sums[n:] - sums[:-n]).max() / n))


def build(name):
    one = ALL[name]
    kit.used.clear()
    kit.rng = np.random.default_rng(sum(map(ord, name)))
    takes = one["make"]()
    takes = takes if isinstance(takes, list) else [takes]
    about = []
    takes = [finish(x, one["wide"]) for x in takes]
    # A long take sounds louder than a short one. None may stand out among its brothers.
    felt = [lasting(x) for x in takes]
    usual = float(np.median(felt))
    for i, (x, much) in enumerate(zip(takes, felt), 1):
        x = x * min(1, usual / much)
        wav = OUT / f"{name}.{i}.wav"
        sf.write(wav, x, kit.RATE)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-q:a", "4", "-map_metadata", "-1", wav.with_suffix(".mp3")], check=True)
        wav.unlink()
        about.append(round(len(x) / kit.RATE, 2))
    return name, about, sorted(kit.used)


def credit(used):
    """Who recorded what, from the lists that came with the recordings."""
    info = {}
    for part in ("dev", "eval"):
        info |= json.loads((kit.RAW.parent / f"fsd/{part}_info.json").read_text())
    lines = ["| Recording | By | Used in |", "| --- | --- | --- |"]
    for i in sorted(used, key=int):
        assert "publicdomain/zero" in info[i]["license"], i
        title = info[i]["title"].replace("|", "/").replace("\n", " ").strip()
        lines.append(f"| [{title}](https://freesound.org/s/{i}/) | {info[i]['uploader']} | {', '.join(used[i])} |")
    return "\n".join(lines)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    only = sys.argv[2:]
    names = [n for n in ALL if not only or n in only]
    with ProcessPoolExecutor(4) as pool:
        done = list(pool.map(build, names))
    print(sum(len(a) for _, a, _ in done), "files,", round(sum(f.stat().st_size for f in OUT.glob("*.mp3")) / 1e6, 2), "MB")
    if not only:
        rows = []
        for name, about, _ in done:
            one = ALL[name]
            rows.append(f'  "{name}": {{ takes: {len(about)}, loud: {one["loud"]}, room: {one["room"]}, bend: {one["bend"]} }},')
        (OUT / "list.js").write_text("// Made by tools/sounds/make.py: how many takes each sound has, how loud it is,\n// how much of the hall it gets, and how much its pitch wanders.\nexport const SOUNDS = {\n" + "\n".join(rows) + "\n};\n")
        used = {}
        for name, _, ids in done:
            for i in ids:
                used.setdefault(i, []).append(name)
        (OUT / "CREDITS.md").write_text(
            "# Where the sounds come from\n\nThe recordings are from [Freesound](https://freesound.org), as collected in the FSD50K dataset (Fonseca, Favory, Pons, Font, Serra). "
            "Only recordings that their makers gave to the public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)) are used. "
            "No credit is asked for, but here are the people to thank. Each was cut, bent and mixed with others; tools/sounds/recipes.py says how.\n\n"
            "Horns, harps, voices and drums are played with the FluidR3 GM sound font by Frank Wen (MIT license).\n\n" + credit(used) + "\n")
