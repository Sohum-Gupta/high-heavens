"""Makes the light copies of the figures in web/figures/small/: fewer triangles
and a painting half as wide. Slow lines get them first, slow computers keep them.

    python3 tools/figures/small.py          # those that are missing or older
    python3 tools/figures/small.py thor     # these

Needs Pillow and npx (it fetches gltfpack)."""
import os
import subprocess
import sys

from PIL import Image

HERE = os.path.join(os.path.dirname(__file__), "../../web/figures")


def age(path):
    return os.path.getmtime(path) if os.path.exists(path) else 0


def make(name):
    model, paint = (f"{HERE}/{name}.{kind}" for kind in ("glb", "webp"))
    to = f"{HERE}/small/{name}"
    subprocess.run(
        # Asgard is made of many pieces, which only the bolder way (-sa) can make smaller.
        ["npx", "--yes", "gltfpack@1", "-i", model, "-o", f"{to}.glb", *(["-si", "0.45", "-sa"] if name == "asgard" else ["-si", "0.3"]), "-cc", "-kn", "-kv", "-vp", "12", "-vn", "8", "-vtf"],
        check=True, capture_output=True,
    )
    picture = Image.open(paint).convert("RGB")
    picture.resize([side // 2 for side in picture.size], Image.LANCZOS).save(f"{to}.webp", quality=76, method=6)
    print(name, sum(os.path.getsize(f"{to}.{kind}") for kind in ("glb", "webp")) // 1024, "KB")


os.makedirs(f"{HERE}/small", exist_ok=True)
names = sorted(f[:-4] for f in os.listdir(HERE) if f.endswith(".glb"))
for name in sys.argv[1:] or [n for n in names if age(f"{HERE}/small/{n}.glb") < max(age(f"{HERE}/{n}.glb"), age(f"{HERE}/{n}.webp"))]:
    make(name)
