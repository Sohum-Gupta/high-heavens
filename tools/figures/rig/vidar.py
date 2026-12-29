"""Where the bones of Vidar hold: sure places of every part, in the measure of the model.
He strikes with his fists, so nothing is a piece of its own."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "upperL", "lowerL", "thighR", "shinR", "thighL", "shinL", "cloth1", "cloth2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
near = lambda a, b, r: segd(v, a, b) < r
S = {}
S["lowerR"] = near((-0.16, 1.93, -0.6), (-0.36, 1.77, -0.52), 0.11) | near((-0.42, 1.73, -0.47), (-0.48, 1.7, -0.42), 0.12)
S["upperR"] = near((-0.1, 2.08, -0.42), (-0.14, 1.94, -0.56), 0.16) & (x < -0.03) & (z < -0.25) & ~S["lowerR"]
S["lowerL"] = near((0.45, 1.8, 0.48), (0.2, 1.84, 0.53), 0.12) & (z > 0.4) | near((0.08, 1.9, 0.57), (0.0, 1.93, 0.58), 0.12) & (z > 0.47)
S["lowerL"] |= (y > 1.58) & (y < 1.76) & (((z > 0.45) & (x > 0.15)) | ((z > 0.3) & (x > 0.45)))
S["upperL"] = near((0.52, 2.06, 0.1), (0.57, 1.82, 0.26), 0.12) & (x > 0.42)
S["head"] = (y > 2.3) | near((0.0, 2.2, 0.22), (0.02, 2.05, 0.3), 0.12) & (z > 0.2)
S["chest"] = (y > 1.72) & (y < 2.1) & (((x > -0.02) & (x < 0.38) & (z < -0.12)) | ((x > -0.1) & (x < 0.3) & (z < 0.3) & (z > 0.05) & (y < 1.85)))
S["root"] = (y > 1.5) & (y < 1.63) & (z > -0.4)
S["thighR"] = near((-0.2, 1.3, -0.2), (-0.26, 0.98, -0.12), 0.24) & (x < -0.08) & (z > -0.42) & (z < 0.05) & (y < 1.3)
S["shinR"] = (y < 0.62) & (z < 0) & (x < 0.02) | (y < 0.3) & (z < 0.06) & (x < 0.0)
S["thighL"] = near((0.18, 1.25, 0.1), (0.28, 0.95, 0.3), 0.22) & (y < 1.25) & (z > 0.08)
S["shinL"] = (y < 0.62) & (z > 0.05)
S["cloth1"] = (y > 1.2) & (y < 1.4) & (z < -0.3) & (x > 0.05)
S["cloth2"] = (y > 0.8) & (y < 1.05) & (z < -0.2) & (x > 0.05)
seeds = {I[k]: s for k, s in S.items()}


def fix(lab):
    """The spikes under his bracer belong to the arm, not to the belly."""
    lab[np.isin(lab, [I["root"], I["chest"]]) & (y > 1.6) & (y < 1.9) & (z > 0.4)] = I["lowerL"]
    return lab


piece_of = np.zeros(len(B), int)
apart = [("lowerL", "head"), ("lowerL", "chest"), ("lowerL", "root"), ("lowerR", "chest"), ("lowerR", "root"), ("cloth2", "thighR"), ("cloth2", "thighL"), ("shinR", "shinL")]
apart = [(I[a], I[b]) for a, b in apart]
soft = dict(root=0.13, chest=0.12, head=0.06, upperR=0.08, lowerR=0.05, upperL=0.08, lowerL=0.05, thighR=0.14, shinR=0.07, thighL=0.14, shinL=0.07, cloth1=0.16, cloth2=0.16)
tint = None
extra = None
