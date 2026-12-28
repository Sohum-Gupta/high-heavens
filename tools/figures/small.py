"""Makes the light copies of the figures in web/figures/small/ and web/figures/moving/small/: fewer triangles
and a painting half as wide. Slow lines get them first, slow computers keep them.

    python3 tools/figures/small.py          # those that are missing or older
    python3 tools/figures/small.py thor moving/thor   # these

Needs Pillow and npx (it fetches gltfpack)."""
import os
import subprocess
import sys

from PIL import Image

HERE = os.path.join(os.path.dirname(__file__), "../../web/figures")


def age(path):
    return os.path.getmtime(path) if os.path.exists(path) else 0


def files(name):
    """The model, its painting, and where their light copies go."""
    folder, _, id = name.rpartition("/")
    return *(f"{HERE}/{name}.{kind}" for kind in ("glb", "webp")), f"{HERE}/{folder}/small/{id}"


def make(name):
    model, paint, to = files(name)
    os.makedirs(os.path.dirname(to), exist_ok=True)
    subprocess.run(
        # Asgard is made of many pieces, which only the bolder way (-sa) can make smaller.
        ["npx", "--yes", "gltfpack@1", "-i", model, "-o", f"{to}.glb", *(["-si", "0.45", "-sa"] if name == "asgard" else ["-si", "0.3"]), "-cc", "-kn", "-kv", "-vp", "12", "-vn", "8", "-vtf"],
        check=True, capture_output=True,
    )
    if os.path.exists(paint):  # most of those that move share the painting of the still figure
        picture = Image.open(paint).convert("RGB")
        picture.resize([side // 2 for side in picture.size], Image.LANCZOS).save(f"{to}.webp", quality=76, method=6)
    print(name, os.path.getsize(f"{to}.glb") // 1024, "KB")


def old(name):
    model, paint, to = files(name)
    return age(f"{to}.glb") < max(age(model), age(paint))


names = [folder + f[:-4] for folder in ("", "moving/") for f in sorted(os.listdir(f"{HERE}/{folder}")) if f.endswith(".glb")]
for name in sys.argv[1:] or filter(old, names):
    make(name)
