"""Puts bones into a figure: python3 make.py thor
Takes the still figure web/figures/ID.glb and writes web/figures/moving/ID.glb. A painting
of its own can lie beside it as moving/ID.webp (then its rig says `painted`).
Run small.py afterwards for the light copy. Needs numpy, scipy, Pillow, and npx (gltfpack).
Also writes ID-parts.glb to the temporary folder, where each part has its own colour."""

import colorsys
import importlib
import os
import subprocess
import sys
import tempfile
import numpy as np
import glb
import rig

god = sys.argv[1]
work = tempfile.gettempdir()
plain, parts, boned = (f"{work}/{god}-{k}.glb" for k in ("plain", "parts", "boned"))
pack = lambda a, b, *how: subprocess.run(["npx", "--yes", "gltfpack@1", "-i", a, "-o", b, *how], check=True, capture_output=True)
pack(f"{rig.WEB}/{god}.glb", plain, "-noq", "-kn", "-kv")
sys.argv[2:] = [plain]
# What bones usually hang on; a god may say otherwise in `on`.
PARENT = dict(chest="root", head="chest", upperR="chest", lowerR="upperR", upperL="chest", lowerL="upperL", thighR="root", shinR="thighR", thighL="root", shinL="thighL", cape1="chest", cape2="cape1")

s = importlib.import_module(god)
m, v, ix, f, F0, vn = s.m, s.v, s.ix, s.f, s.F0, s.vn
label = rig.smooth_labels(f, rig.segment(v, f, vn, s.seeds), len(s.B))
if hasattr(s, "fix"):
    label = s.fix(label)
if not hasattr(s, "grown"):
    least = getattr(s, "least", 250)
    label = rig.tidy(f, rig.islands(f, label, min(60, least)), s.piece_of, least)
print({b: int((label == i).sum()) for i, b in enumerate(s.B)})
colors = np.array([colorsys.hsv_to_rgb((i * 0.382) % 1, 0.75 if i % 2 else 0.45, 1 if i % 3 else 0.75) for i in range(len(s.B))])
on = dict(PARENT, **getattr(s, "on", {}))
apart = getattr(s, "apart", None)
if not hasattr(s, "grown"):
    rig.touches(v, f, label, s.B, on, s.piece_of, apart or [])
glb.save(parts, *glb.write(None, m["P"], m["N"], m["U"], np.concatenate([colors[label][ix], np.zeros((len(ix), 1))], 1), F0))
if hasattr(s, "grown"):
    import flesh

    ok = flesh.pairs(s.B, s.grown)
    label = flesh.crumbs(f, label, ok, getattr(s, "least", 60), [s.I[k] for k in getattr(s, "whole", ())])
    out, F, J, W = flesh.build(m, f, F0, ix, v, label, s.B, ok, s.soft, s.tint, s.extra, rig.paint_of(m, god), getattr(s, "trim", None), limbs=getattr(s, "limbs", None))
else:
    more = {k: getattr(s, k, None) for k in ("tint", "extra", "trim")}
    out, F, J, W = rig.build(m, f, F0, ix, v, label, s.B, s.I, s.piece_of, s.soft, E=rig.paint_of(m, god), apart=apart, **more)
glb.save(boned, *glb.write(None, *out, F, extra=dict(JOINTS_0=(J, 5121), WEIGHTS_0=(W, 5121))))
pack(boned, f"{rig.WEB}/moving/{god}.glb", "-cc", "-kn", "-kv", "-vp", "13", "-vn", "9", "-vtf")
