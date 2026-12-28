"""Where the bones of Zeus hold: sure places of every part, in the measure of the model.
The bolt is two bones: `weapon` stands over the fist, and `tail`, which winds round
his legs to the ground, goes out while he moves."""

import sys
import rig
from rig import *

rig.SPLINTERS = True

B = ["root", "chest", "head", "upperR", "lowerR", "upperL", "lowerL", "handL", "weapon", "tail", "thighR", "shinR", "thighL", "shinL", "cape1", "cloth1"]
I = {k: i for i, k in enumerate(B)}
on = dict(handL="lowerL", tail="handL", cloth1="root")
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
col = color_of(m, ix, "zeus")
skin = (col[:, 0] > col[:, 2] * 1.5) & (col[:, 0] > 0.2)
white = ~skin & (col.min(1) > 0.35)
u = np.zeros(len(v))
np.maximum.at(u, ix, m["U"][:, 0])
bolt = u > 0.985
body = ~bolt
over = bolt & (y > 2.03) & (z < -0.3)
S = {}
S["weapon"] = over
S["tail"] = bolt & ~over
S["handL"] = body & (z < -0.52) & (y < 2.22) & (y > 1.8)
S["lowerL"] = body & (d((0.12, 2.2, -0.3), (0.2, 2.12, -0.45)) < 0.12) & (z < -0.27)
S["upperL"] = body & (d((0.09, 2.27, -0.02), (0.1, 2.24, -0.17)) < 0.13) & skin & (z < 0.02)
S["head"] = body & (y > 2.6) & (z > 0.15) & (x < 0.2) | (body & (col.max(1) < 0.3) & (y > 2.25) & (z > 0.45) & (x > -0.25) & (x < 0.15))
S["upperR"] = body & (d((-0.52, 2.24, 0.45), (-0.6, 2.07, 0.5)) < 0.13) & (x < -0.49)
S["lowerR"] = body & (x < -0.6) & (y < 1.93)
S["chest"] = body & (y > 1.92) & (y < 2.32) & (x > -0.42) & (x < 0.0) & (z < 0.62)
S["chest"] |= body & (y > 2.32) & (y < 2.44) & (x > -0.45) & (x < 0.12) & (z < 0.45) & (z > 0.03)
S["root"] = body & (y > 1.6) & (y < 1.8) & (z < 0.45) & (x < -0.02) & (z > 0.02)
S["root"] |= body & white & (x < -0.42) & (y > 1.2) & (y < 1.75) & (z < 0.8)
S["thighR"] = body & skin & (d((-0.3, 1.6, 0.65), (-0.22, 1.5, 0.95)) < 0.19) & (z > 0.62)
S["shinR"] = body & (y < 1.25) & (z > 0.62) & (x < 0.02) & ~white
S["thighL"] = body & skin & (y > 1.05) & (y < 1.45) & (z < 0.45) & (x < 0.02) & (x > -0.4)
S["shinL"] = body & ~white & (d((0.0, 0.85, 0.15), (0.0, 0.0, 0.05)) < 0.2) & (y < 0.88) & (z < 0.5)
S["cape1"] = body & (z < -0.12) & (y > 2.36)
S["cloth1"] = body & white & (x > 0.1) & (y < 1.6)
seeds = {I[k]: s for k, s in S.items()}


def fix(lab):
    R, T, C = I["root"], I["thighR"], I["cloth1"]
    lab[(lab == I["shinR"]) & (x < -0.33) & (y > 1.17) & (z < 0.95)] = R  # the hem of the skirt
    lab[(lab == T) & white] = np.where(x[(lab == T) & white] > -0.17, C, R)
    lab[(lab == I["shinL"]) & (x > 0.115) & (y > 0.48) & (z > 0.02)] = C
    return lab


piece_of = np.array([1 if b in ("weapon", "tail") else 0 for b in B])
apart = [(I[a], I[b]) for a, b in (("cloth1", "thighR"), ("cloth1", "thighL"), ("cloth1", "shinL"), ("cloth1", "shinR"), ("cloth1", "upperL"), ("thighR", "thighL"), ("shinR", "thighL"), ("lowerR", "root"), ("lowerR", "chest"), ("lowerR", "thighR"), ("cape1", "upperL"), ("cape1", "head"), ("weapon", "tail"))]
soft = dict(root=0.14, chest=0.14, head=0.08, upperR=0.08, lowerR=0.06, upperL=0.07, lowerL=0.06, handL=0.04, weapon=0.01, tail=0.01, thighR=0.14, shinR=0.08, thighL=0.14, shinL=0.08, cape1=0.14, cloth1=0.2)
tint = extra = None
