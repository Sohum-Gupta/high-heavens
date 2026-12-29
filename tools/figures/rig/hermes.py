"""Where the bones of Hermes hold: sure places of every part, in the measure of the model.
The staff and the cloak are pieces of their own."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "weapon", "upperL", "lowerL", "thighR", "shinR", "thighL", "shinL", "cape1", "cape2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
S = {}
S["weapon"] = (x < -0.33) & (y < 2.8) & (y > 2.0) & (d((-0.27, 2.76, 0.04), (-0.68, 2.42, 0.13)) < 0.45) & (d((-0.27, 2.76, 0.04), (-0.24, 2.72, 0.03)) > 0.11)
S["weapon"] |= d((-0.17, 2.84, 0.0), (0.03, 2.98, -0.05)) < 0.06
S["lowerR"] = (d((-0.12, 2.6, 0.0), (-0.21, 2.7, 0.0)) < 0.09) | (d((-0.26, 2.76, 0.03), (-0.27, 2.77, 0.03)) < 0.075) & ~S["weapon"]
S["upperR"] = d((0.09, 2.06, 0.0), (-0.02, 2.38, 0.0)) < 0.11
S["upperL"] = (d((0.44, 2.04, -0.0), (0.6, 2.33, -0.02)) < 0.1) & (z > -0.09)
S["lowerL"] = (d((0.72, 2.48, 0.02), (0.88, 2.56, 0.05)) < 0.08) & (z > -0.05) | (x > 0.88)
S["head"] = (d((0.23, 1.95, 0.2), (0.24, 2.1, 0.2)) < 0.17) & (z > 0.13) & (y > 1.87) | ((y > 2.0) & (y < 2.35) & (z > 0.1) & (x > 0.0) & (x < 0.5) & (z < 0.36))
S["chest"] = (y > 1.58) & (y < 1.8) & (z < 0.26) | (y > 1.6) & (y < 1.92) & (z < 0.11)
S["root"] = (y > 1.32) & (y < 1.5) & (z < 0.18) & (x < 0.33)
S["thighR"] = (y > 0.86) & (y < 1.12) & (x < 0.13) & (z < 0.22)
S["shinR"] = (y < 0.7) & (z < 0.3)
S["thighL"] = (d((0.2, 1.4, 0.35), (0.22, 1.46, 0.55)) < 0.14) & (z > 0.3)
S["shinL"] = (z > 0.38) & (y < 1.3) & (d((0.22, 1.3, 0.62), (0.18, 0.8, 0.9)) < 0.25)
S["shinL"] |= (z > 0.38) & (y < 1.42) & ((x < 0.09) | (x > 0.37))
S["root"] |= (d((0.41, 1.46, 0.03), (0.62, 1.0, 0.05)) < 0.09) & (x > 0.38)
S["cape1"] = (z < -0.11) & (y > 1.96) & (y < 2.3)
S["cape2"] = (z < -0.15) & (y > 2.45) | (z < -0.05) & (y > 2.45) & (x > 0.12) & (x < 0.55)
front = (z < 0.07) & (x > 0.16) & (x < 0.4 + (y - 2.17) * 0.72)
S["cape1"] |= front & (y > 2.22) & (y < 2.34) & (z > -0.2)
S["cape2"] |= front & (y > 2.4) & (y < 2.75)
for k in ("upperL", "lowerL"):
    S[k] &= ~front
for k in ("shinR", "head", "chest", "root"):
    S[k] &= ~S["shinL"] & ~S["cape1"]
seeds = {I[k]: s for k, s in S.items()}



def fix(lab):
    # What is red is cloth, also where it lies on the arm.
    c = np.zeros((len(v), 3))
    np.add.at(c, ix, paint_of(m, "hermes"))
    c /= np.bincount(ix)[:, None]
    red = (c[:, 1] < c[:, 0] * 0.42) & (c[:, 2] < c[:, 0] * 0.45) & (y > 2.0) & (z < 0.09)
    red = smooth_labels(f, red.astype(int), 2, 6) > 0
    arm = np.isin(lab, [I["upperL"], I["lowerL"]])
    lab[arm & red] = I["cape2"]
    return lab


apart = [(I[a], I[b]) for a, b in (("head", "upperR"), ("chest", "thighL"), ("thighR", "shinL"), ("upperR", "cape1"))]
piece_of = np.array([{"weapon": 1}.get(b, 0) for b in B])
soft = dict(root=0.12, chest=0.1, head=0.05, upperR=0.07, lowerR=0.05, weapon=0.01, upperL=0.07, lowerL=0.05, thighR=0.1, shinR=0.05, thighL=0.1, shinL=0.05, cape1=0.18, cape2=0.18)
