"""Where the bones of Ares hold: sure places of every part, in the measure of the model.
His right arm is wrapped in the cloak and moves with the chest. The sword is in the left fist."""

import sys
from rig import *

B = ["root", "chest", "head", "upperL", "lowerL", "handL", "weapon", "thighR", "shinR", "thighL", "shinL", "cape1"]
I = {k: i for i, k in enumerate(B)}
on = dict(handL="lowerL")
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
col = color_of(m, ix, "ares")
skin = (col[:, 0] > 0.55) & (col[:, 1] > 0.38) & (col[:, 2] > col[:, 1] * 0.6)
S = {}
TIP, POMMEL = np.array((-0.68, 2.67, -0.9)), np.array((0.3, 2.82, -0.41))
blade = d(TIP, POMMEL)
S["weapon"] = (blade < 0.09) & (x < 0.07) & (y > 2.6) & (z < -0.45)
S["handL"] = (y > 2.71) & (x > 0.12) & (z < -0.36)
S["lowerL"] = (y > 2.42) & (y < 2.66) & (x > 0.09) & (z < -0.34)
S["upperL"] = (d((0.05, 2.31, -0.38), (0.14, 2.29, -0.42)) < 0.13) & skin & (x > 0.03)
S["head"] = (y > 2.5) & (x < -0.0) & (z > -0.33)
S["head"] |= (y > 2.38) & (y < 2.47) & (z > -0.06) & (x < -0.08) & (x > -0.33)
S["chest"] = (y > 1.85) & (y < 2.34) & (x < 0) & (z > -0.4) & (x > -0.4)
S["chest"] |= (y > 2.2) & (y < 2.4) & (x < -0.02)
S["root"] = (y > 1.5) & (y < 1.72) & (z > -0.2) & (x > -0.32)
S["thighR"] = (d((-0.17, 1.35, 0.1), (-0.11, 1.05, 0.12)) < 0.17) & skin
S["shinR"] = (y < 0.85) & (x < 0.22) & ((y < 0.5) | (x < 0.09)) & (z > -0.03 - 2 * (y < 0.3))
S["thighL"] = (d((0.2, 1.4, 0.0), (0.3, 1.36, 0.15)) < 0.13) & skin
S["shinL"] = (y < 1.16) & (y > 0.5) & (x > 0.19) & (z < 0.25)
S["cape1"] = (y < 1.8) & ((x < -0.42) | (z < -0.4) | ((z > 0.35) & (x < -0.28)) | ((z < -0.18) & (y < 1.3) & (x < 0.0)))
S["cape1"] |= (y < 2.1) & (z < -0.36) & (x > 0.1)
seeds = {I[k]: s for k, s in S.items()}


def fix(lab):
    # The elbow rests on the corner of the cloak.
    arm = lab == I["upperL"]
    line = np.where(x < 0.24, 2.2 + np.maximum(x - 0.19, 0) * 1.4, 2.28 + (x - 0.24) * 1.8)
    lab[arm & (x > 0.13) & (y < line)] = I["cape1"]
    lab[np.isin(lab, [I["cape1"], I["chest"]]) & (z < -0.36 - (x < 0.05)) & (x > 0.0) & (x < 0.29) & (y > line)] = I["upperL"]
    lab[arm & (x < 0.06) & (y > 2.38)] = I["chest"]
    lab[(lab == I["thighR"]) & (x > 0.02)] = I["root"]  # the lining of the skirt
    return lab


piece_of = np.array([1 if b == "weapon" else 0 for b in B])
apart = [(I[a], I[b]) for a, b in (("cape1", "thighR"), ("cape1", "thighL"), ("cape1", "shinR"), ("cape1", "upperL"), ("lowerL", "head"), ("weapon", "head"), ("lowerL", "cape1"), ("thighL", "thighR"))]
soft = dict(root=0.14, chest=0.14, head=0.06, upperL=0.07, lowerL=0.07, handL=0.03, weapon=0.01, thighR=0.14, shinR=0.08, thighL=0.12, shinL=0.07, cape1=0.3)


def tint(P, N, C, J, E):
    # The edge of the blade was painted with the skin behind it.
    steel = J == I["weapon"]
    pink = (E[:, 0] > 0.35) & (E[:, 2] > E[:, 1] * 0.62) & (E[:, 0] > E[:, 2] * 1.25)
    mend(P, C, E, steel & pink, steel & (E.max(1) < 0.35))


at = lambda k: POMMEL + (TIP - POMMEL) * k
DOWN = np.array((0, -0.032, 0))
extra = [rod(at(0.13) + DOWN * 0.7, at(0.36) + DOWN, 0.026, (0.1, 0.1, 0.11), I["weapon"])]
