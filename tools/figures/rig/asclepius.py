"""Where the bones of Asclepius hold: sure places of every part, in the measure of the model.
The staff with its serpent and the flame are pieces of their own."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "staff", "neck", "fang", "upperL", "lowerL", "weapon", "thighR", "shinR", "thighL", "shinL"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
S = {}
line = d((-0.53, 2.6, -0.35), (-0.45, 1.9, -0.24)) < 0.05
low = (d((-0.47, 1.95, -0.24), (-0.4, 1.1, -0.15)) < 0.17) & (x < -0.34) & (y < 1.94) | (d((-0.42, 1.2, -0.17), (-0.33, 0.05, -0.04)) < 0.14) & (x < -0.3 - 0 * y) & (z < 0.05)
S["staff"] = low & (y < 1.94) & ~((y < 0.3) & (x > -0.32)) | (line & (y > 2.27)) | (d((-0.55, 2.17, -0.3), (-0.45, 2.16, -0.3)) < 0.07) & (y > 2.125)
S["neck"] = d((-0.4, 2.26, -0.26), (-0.42, 2.38, -0.24)) < 0.06
S["fang"] = d((-0.36, 2.46, -0.2), (-0.24, 2.46, -0.15)) < 0.055
S["lowerR"] = (d((-0.47, 2.05, -0.22), (-0.49, 2.04, -0.2)) < 0.1) & (y < 2.12) & (y > 1.96) | (d((-0.38, 2.0, -0.4), (-0.34, 1.97, -0.5)) < 0.1)
S["upperR"] = d((-0.22, 2.3, -0.48), (-0.28, 2.1, -0.55)) < 0.1
S["head"] = (y > 2.6) & (x < 0.2) & (x > -0.35) & (z > -0.5) & (d((-0.53, 2.6, -0.35), (-0.5, 2.3, -0.3)) > 0.1)
S["chest"] = (y > 1.72) & (y < 2.25) & (x > -0.3) & (x < 0.16) & (z > -0.32)
S["upperL"] = d((0.18, 2.37, 0.08), (0.3, 2.2, 0.18)) < 0.1
S["lowerL"] = (d((0.45, 2.12, 0.27), (0.62, 2.18, 0.34)) < 0.1) | (x > 0.62) & (y < 2.235)
S["weapon"] = (x > 0.6) & (y > 2.3)
S["root"] = (y > 1.35) & (y < 1.62) & (x > -0.33) & ~S["staff"]
S["thighL"] = (y > 0.8) & (y < 1.1) & (x > -0.2) & (z < 0.0) & ~low
S["thighR"] = (y > 0.8) & (y < 1.1) & (z > 0.12)
S["shinL"] = (y < 0.45) & (z < -0.12) & ~low
S["shinR"] = (y < 0.45) & (z > 0.18)
seeds = {I[k]: s for k, s in S.items()}

apart = [(I[a], I[b]) for a, b in (("head", "upperR"), ("head", "upperL"))]
piece_of = np.array([{"staff": 1, "neck": 1, "fang": 1, "weapon": 2}.get(b, 0) for b in B])
soft = dict(root=0.16, chest=0.12, head=0.05, upperR=0.06, lowerR=0.05, staff=0.02, neck=0.05, fang=0.04, upperL=0.07, lowerL=0.05, weapon=0.01, thighR=0.2, shinR=0.18, thighL=0.2, shinL=0.18)
