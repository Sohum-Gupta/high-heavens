"""Where the bones of Kronos hold: sure places of every part, in the measure of the model.
The scythe is a piece of its own; the rags at the front and the back hang free."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "upperL", "lowerL", "handL", "weapon", "thighR", "shinR", "thighL", "shinL", "cape1", "cloth1"]
I = {k: i for i, k in enumerate(B)}
on = dict(handL="lowerL", cape1="root", cloth1="root")
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
col = color_of(m, ix, "kronos")
blue = col[:, 2] > col[:, 0] * 1.02
grey = (np.ptp(col, 1) < 0.1 * col.max(1) + 0.03) & (col.max(1) > 0.2)
S = {}
handle = [(0.58, 3.0, 0.0), (0.55, 2.6, 0.0), (0.45, 2.25, 0.0), (0.4, 1.98, 0.0), (0.39, 1.78, 0.02), (0.42, 1.62, 0.02), (0.28, 1.4, 0.02)]
shaft = np.min([d(a, b) for a, b in zip(handle, handle[1:])], 0)
S["weapon"] = (y > 2.56) | ((y > 2.35) & (x < -0.27)) | (d((-0.4, 2.33, 0.21), (-0.52, 2.2, 0.25)) < 0.05) | ((shaft < 0.09) & (x > 0.29) & ((y > 2.05) & (z > -0.09) & (x > 0.4) | (y < 1.76) & (y > 1.46)))
S["handL"] = (d((0.42, 1.95, 0.06), (0.42, 1.85, 0.04)) < 0.11) & (shaft > 0.07) & (x > 0.36)
S["lowerL"] = (d((0.36, 1.88, -0.12), (0.3, 1.88, -0.36)) < 0.09)
S["upperL"] = (d((0.3, 2.1, -0.24), (0.27, 1.98, -0.4)) < 0.11) & (y > 1.97) & (x > 0.2) & (z < -0.15)
S["upperR"] = (d((-0.32, 2.02, 0.3), (-0.47, 1.74, 0.28)) < 0.14) & (x < -0.24)
S["lowerR"] = (d((-0.5, 1.52, 0.29), (-0.28, 1.3, 0.38)) < 0.11) | (d((-0.2, 1.22, 0.42), (-0.12, 1.0, 0.48)) < 0.1) & (z > 0.33)
S["head"] = (d((0.17, 2.4, 0.38), (0.17, 2.2, 0.45)) < 0.17) & (z > 0.2) | (d((0.17, 2.1, 0.47), (0.17, 1.9, 0.44)) < 0.1) & (z > 0.37)
S["chest"] = (y > 1.8) & (y < 2.1) & (d((0.0, 1.9, 0.0), (0.05, 2.1, 0.0)) < 0.3) & (x < 0.18) & (x > -0.2)
S["chest"] |= (d((0.33, 2.22, -0.08), (0.2, 2.25, -0.05)) < 0.12) & (z > -0.13)
S["chest"] |= (d((0.27, 2.0, 0.17), (0.29, 2.2, 0.12)) < 0.1) & (x < 0.34) & (z > 0.1) & (z < 0.27) & ~grey
S["chest"] |= (d((-0.12, 2.2, 0.2), (-0.12, 2.05, 0.3)) < 0.1) & ~grey
S["head"] |= grey & (y > 2.27) & (y < 2.5) & (abs(x) < 0.4) & (z > 0)
S["root"] = (y > 1.42) & (y < 1.66) & (abs(x + 0.05) < 0.24) & (z < 0.12)
S["thighR"] = d((-0.25, 1.3, 0.03), (-0.42, 1.05, 0.05)) < 0.17
S["shinR"] = d((-0.54, 0.75, 0.0), (-0.62, 0.3, -0.15)) < 0.13
S["thighL"] = d((0.27, 1.25, 0.08), (0.38, 1.0, 0.16)) < 0.17
S["shinL"] = d((0.44, 0.75, 0.1), (0.43, 0.3, 0.0)) < 0.14
S["shinR"] |= (y < 0.15) & (x < -0.3)
S["shinL"] |= (y < 0.15) & (x > 0.3)
S["cape1"] = blue & (z < -0.2) & (y < 1.35) & (abs(x) < 0.24)
S["cloth1"] = blue & (z > 0.02) & (y < 1.2) & (abs(x) < 0.24) & (y > 0.4)
for k in ("thighR", "thighL"):
    S[k] &= ~blue
S["lowerR"] &= ~blue
seeds = {I[k]: s for k, s in S.items()}


def fix(lab):
    # The handle leans on the shoulder and the thigh, and the fist on the chest.
    W, H, C = I["weapon"], I["handL"], I["chest"]
    side = (y > 1.98) & (y < 2.4) & (x > 0.2)
    lab[side & np.isin(lab, [W, H, I["head"]]) & (shaft > 0.082) & ~grey & ((lab != H) | (y > 2.03) | (x < 0.3))] = C
    lab[side & np.isin(lab, [C, H]) & (shaft < 0.058) & (y > 2.03)] = W
    lab[(lab == H) & (((x < 0.31) & (z < 0.0)) | (x < 0.27))] = C
    lab[(lab == I["upperL"]) & (z > -0.105) & (y < 2.09)] = C
    lab[(shaft < 0.075) & (y > 1.385) & (y < 1.55) & (x > 0.2)] = W
    return lab


piece_of = np.array([1 if b == "weapon" else 0 for b in B])
apart = [(I[a], I[b]) for a, b in (("cape1", "thighL"), ("cape1", "thighR"), ("cloth1", "thighL"), ("cloth1", "thighR"), ("cloth1", "cape1"), ("lowerR", "cloth1"), ("lowerR", "thighR"), ("lowerR", "root"), ("handL", "upperL"), ("handL", "chest"), ("handL", "head"), ("lowerL", "chest"), ("lowerL", "root"), ("upperR", "head"))]
soft = dict(root=0.14, chest=0.14, head=0.1, upperR=0.08, lowerR=0.06, weapon=0.01, upperL=0.07, lowerL=0.05, handL=0.03, thighR=0.14, shinR=0.08, thighL=0.14, shinL=0.08, cape1=0.16, cloth1=0.16)


def tint(P, N, C, J, E):
    # The far side of the handle was painted like the night behind it.
    wood = (J == I["weapon"]) & (P[:, 1] < 1.95)
    cold = E[:, 0] < E[:, 2] * 1.15
    mend(P, C, E, wood & (cold | (E.max(1) > 0.5)), wood & ~cold & (E.max(1) < 0.5))
    # Skin that lay behind the cloth, and the hand that was painted on it.
    for name in ("thighR", "thighL", "shinR", "shinL", "chest", "upperL"):
        part = J == I[name]
        cold = E[:, 0] < E[:, 2] * 1.2
        mend(P, C, E, part & cold, part & ~cold & (E.max(1) > 0.4))
    rag = np.isin(J, [I["cloth1"], I["root"]]) & (P[:, 1] < 1.35) & (P[:, 2] > 0)
    warm = E[:, 0] > E[:, 2] * 1.05
    mend(P, C, E, rag & warm, rag & ~warm)


extra = [rod((0.4, 2.05, -0.002), (0.372, 1.77, 0.0), 0.027, (0.3, 0.19, 0.12), I["weapon"])]
