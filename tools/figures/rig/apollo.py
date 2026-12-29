"""Where the bones of Apollo hold: sure places of every part, in the measure of the model.
The burning arrow and the bow are pieces of their own."""

import sys
from rig import *

B = ["root", "chest", "head", "upperL", "lowerL", "weapon", "upperR", "lowerR", "bow", "string1", "string", "string2", "thighR", "shinR", "thighL", "shinL", "cloth1"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
S = {}
S["weapon"] = (d((-0.08, 2.5, 0.51), (0.23, 2.98, 0.29)) < 0.09) & (y > 2.49) & (z > 0.25) | (d((-0.2, 2.31, 0.59), (-0.27, 2.2, 0.63)) < 0.06) & (y < 2.325)
S["lowerL"] = (d((-0.15, 2.41, 0.54), (-0.13, 2.41, 0.54)) < 0.1) & ~S["weapon"] | (d((0.0, 2.33, 0.45), (0.12, 2.26, 0.4)) < 0.09) & (z > 0.33)
S["upperL"] = (d((0.36, 2.17, 0.02), (0.33, 2.15, 0.2)) < 0.13) & (z > 0.0) & (y > 2.03)
S["upperR"] = d((-0.25, 2.05, -0.38), (-0.35, 1.85, -0.44)) < 0.11
S["lowerR"] = (d((-0.43, 1.65, -0.46), (-0.48, 1.45, -0.44)) < 0.08) | (d((-0.48, 1.37, -0.4), (-0.5, 1.33, -0.36)) < 0.07) & (y > 1.34)
S["head"] = (y > 2.38) & (z < 0.0)
S["chest"] = (y > 1.7) & (y < 2.1) & (z > -0.35) & (z < 0.16) & (x < 0.3) & (x > -0.18)
S["root"] = (y > 1.5) & (y < 1.58) & (z > -0.25)
S["bow"] = (x < -0.66) | (d((0.67, 1.89, -0.33), (0.36, 1.6, -0.35)) < 0.06) & (x > 0.35) & (y > 1.58)
S["cloth1"] = (y < 1.4) & (y > 1.2) & (z > -0.3) & (x > -0.38) & (vn[:, 1] > -0.3)
S["thighR"] = (y < 1.0) & (y > 0.8) & (x < -0.1) & (z < 0.0) & (x > -0.38)
S["thighL"] = (y < 1.05) & (y > 0.85) & (x > 0.08) & (z > 0.05) & (z < 0.42)
S["shinR"] = (y < 0.6) & (x < 0)
S["shinL"] = (y < 0.6) & (x > 0) | (d((0.25, 0.87, 0.53), (0.26, 0.7, 0.49)) < 0.1) & (z > 0.47)
seeds = {I[k]: s for k, s in S.items()}



def fix(lab):
    arrow = d((-0.02, 2.6, 0.45), (-0.27, 2.19, 0.635)) < 0.055
    fist = d((-0.15, 2.41, 0.54), (-0.12, 2.41, 0.54)) < 0.095
    lab[arrow & ~fist & (lab == I["lowerL"])] = I["weapon"]
    hand = (d((-0.43, 1.65, -0.46), (-0.5, 1.31, -0.37)) < 0.13) & ((x < -0.41) | (y > 1.5))
    return only(v, lab, I["lowerR"], hand, [I["cloth1"], I["root"], I["upperR"]])


apart = [(I[a], I[b]) for a, b in (("thighR", "thighL"),)]
least = 40
piece_of = np.array([{"weapon": 1, "bow": 2, "cloth1": 3}.get(b, 0) for b in B])
soft = dict(root=0.1, chest=0.09, head=0.05, upperR=0.06, lowerR=0.05, weapon=0.01, bow=0.01, upperL=0.06, lowerL=0.05, thighR=0.09, shinR=0.05, thighL=0.09, shinL=0.05, cloth1=0.12)
A, C = np.array((-1.1, 1.18, 0.19)), np.array((0.65, 1.885, -0.325))
extra = [
    # The middle of the bow, which the skirt has swallowed, and a string that can be drawn.
    tube([(-0.6, 1.26, -0.27), (-0.54, 1.305, -0.32), (-0.47, 1.34, -0.375), (-0.3, 1.385, -0.44), (-0.1, 1.415, -0.47), (0.1, 1.45, -0.45), (0.2, 1.495, -0.39), (0.284, 1.557, -0.327), (0.374, 1.652, -0.295), (0.44, 1.742, -0.292)], [0.03, 0.04, 0.04, 0.04, 0.04, 0.038, 0.037, 0.036, 0.03, 0.015], (0.43, 0.24, 0.16), I["bow"]),
    tube([A, (A + C) / 2, C], 0.0085, (0.95, 0.8, 0.5), [I["string1"], I["string"], I["string2"]], n=7),
    rod((-0.03, 2.58, 0.47), (-0.21, 2.29, 0.6), 0.03, (0.95, 0.6, 0.1), I["weapon"]),
]
