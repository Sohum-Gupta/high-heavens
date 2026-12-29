"""Where the bones of Hades hold: sure places of every part, in the measure of the model.
His robe is one skin with him, so it is never cut: the arms lift it, the sleeves hang
straight down from them, and all that is below the hips floats after him."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "handR", "sleeveR", "upperL", "lowerL", "handL", "sleeveL", "cape1"]
I = {k: i for i, k in enumerate(B)}
on = dict(handR="lowerR", handL="lowerL", sleeveR="upperR", sleeveL="upperL", cape1="root")
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
col = color_of(m, ix, "hades")
grey = np.ptp(col, axis=1) < 0.12
S = {}
S["head"] = (y > 2.62) & (x > -0.32) & (x < 0.48) & (z < 0.42)
S["handR"] = (y > 2.47) & (x < -0.45)
S["lowerR"] = grey & (x < -0.36) & (y > 2.08) & (y < 2.36)
S["handL"] = (y > 2.4) & (x > 0.4) & (z > 0.4)
S["lowerL"] = grey & (x > 0.36) & (z > 0.4) & (y > 2.05) & (y < 2.26)
S["upperR"] = ~grey & (d((-0.31, 2.32, 0.0), (-0.38, 2.14, 0.08)) < 0.11) & (x < -0.27)
S["upperL"] = ~grey & (d((0.47, 2.34, 0.05), (0.52, 2.14, 0.15)) < 0.13) & (x > 0.42)
S["sleeveR"] = (x < -0.37) & (y < 1.85) & (y > 1.25) & (z > 0.03)
S["sleeveL"] = (x > 0.41) & (y < 1.85) & (y > 0.66)
S["chest"] = (y > 1.85) & (y < 2.4) & (x > -0.17) & (x < 0.3)
S["root"] = (y > 1.45) & (y < 1.68) & (x > -0.25) & (x < 0.28)
S["cape1"] = (y < 1.0) & (x < 0.3)
seeds = {I[k]: s for k, s in S.items()}


def fix(lab):
    cloth = (lab == I["lowerR"]) & ~grey
    lab[cloth & (x > -0.33)] = I["chest"]
    lab[(lab == I["lowerR"]) & (x > -0.3)] = I["chest"]
    return lab


piece_of = np.array([0 for b in B])
apart = []
soft = dict(root=0.2, chest=0.2, head=0.12, upperR=0.14, lowerR=0.08, handR=0.05, sleeveR=0.16, upperL=0.14, lowerL=0.08, handL=0.05, sleeveL=0.16, cape1=0.3)
tint = extra = None
