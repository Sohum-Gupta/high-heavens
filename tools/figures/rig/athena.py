"""Where the bones of Athena hold: sure places of every part, in the measure of the model.
The spear is a piece of its own. The shield is one with the hand that holds its rim."""

import sys
from rig import *

B = ["root", "chest", "head", "hair1", "upperR", "lowerR", "handR", "weapon", "upperL", "lowerL", "handL", "thighR", "shinR", "thighL", "shinL", "cloth1"]
I = {k: i for i, k in enumerate(B)}
on = dict(hair1="head", handR="lowerR", handL="lowerL", cloth1="root")
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
col = color_of(m, ix, "athena")
skin = col[:, 0] > col[:, 2] * 1.3
dark = col.max(1) < 0.3
S = {}
TIP, BUTT = np.array((-0.745, 3.0, -0.27)), np.array((-0.42, 0.0, 0.0))
shaft = d(TIP, BUTT)
S["weapon"] = ((y > 2.4) & (x < -0.6)) | ((shaft < 0.045) & ((y > 1.86) | (y < 1.6)) & ((y > 1.05) | (y < 0.12)))
S["handR"] = (d((-0.58, 1.76, -0.2), (-0.57, 1.68, -0.2)) < 0.1) & (shaft > 0.05)
S["lowerR"] = d((-0.46, 1.74, -0.38), (-0.34, 1.76, -0.51)) < 0.08
S["upperR"] = (d((-0.27, 2.2, -0.3), (-0.26, 1.95, -0.45)) < 0.085) & (~dark | (y < 2.02))
S["upperL"] = d((0.18, 2.15, 0.09), (0.25, 1.95, 0.07)) < 0.09
S["lowerL"] = d((0.31, 1.7, 0.09), (0.39, 1.45, 0.19)) < 0.09
S["handL"] = (x > 0.02) & (y < 1.0) & (z - 0.18 > -0.25 - (x - 0.42) * 1.6)
S["handL"] |= d((0.41, 1.27, 0.2), (0.42, 1.2, 0.24)) < 0.09
S["head"] = (y > 2.62) & (x > -0.45) | (d((-0.05, 2.5, 0.12), (-0.05, 2.42, 0.15)) < 0.12)
S["hair1"] = dark & (x < -0.2) & (z < -0.2) & (y > 2.04) & (y < 2.5) & (x > -0.6) & (shaft > 0.07)
S["chest"] = (y > 1.85) & (y < 2.2) & (d((-0.15, 1.85, -0.02), (-0.12, 2.2, -0.02)) < 0.26) & (x < 0.08) & (x > -0.33) & ~dark
S["chest"] |= (d((-0.2, 2.3, 0.06), (0.08, 2.33, 0.03)) < 0.09) & (y < 2.36) & ~dark
S["chest"] |= (x > 0.0) & (x < 0.115) & (y > 1.85) & (y < 2.25) & (z < 0.2)
S["root"] = (y > 1.45) & (y < 1.68) & (d((-0.15, 1.5, -0.1), (-0.15, 1.7, -0.05)) < 0.33) & (x < 0.1)
S["thighL"] = d((-0.06, 1.3, 0.24), (-0.3, 1.0, 0.32)) < 0.11
S["thighL"] |= (d((-0.3, 1.02, 0.28), (-0.38, 0.9, 0.3)) < 0.14) & (z > 0.2) & skin
S["shinL"] = (d((-0.35, 0.78, 0.27), (-0.2, 0.35, 0.16)) < 0.1) & skin | ((y < 0.12) & (z > 0.05) & (x < 0) & (x > -0.38))
S["thighR"] = (d((-0.18, 1.25, -0.3), (-0.17, 0.95, -0.3)) < 0.15) & (z < -0.2)
S["shinR"] = (d((-0.13, 0.7, -0.38), (-0.14, 0.2, -0.38)) < 0.13) & (z < -0.25) & (x > -0.28) | ((y < 0.12) & (z < -0.02) & (x < 0) & (x > -0.38))
S["cloth1"] = ~skin & (y < 0.95) & (((x < -0.42) & (y > 0.2)) | ((x < -0.28) & (z > -0.3) & (z < 0.12) & (y > 0.2) & (y < 0.8))) & (shaft > 0.06)
seeds = {I[k]: s for k, s in S.items()}


def fix(lab):
    # A fold of the dress lies against the right shin.
    lab[(lab == I["shinR"]) & (x < -0.212) & (y > 0.27) & (y < 0.45)] = I["cloth1"]
    return lab


piece_of = np.array([1 if b == "weapon" else 0 for b in B])
apart = [(I[a], I[b]) for a, b in (("hair1", "upperR"), ("hair1", "chest"), ("lowerR", "root"), ("lowerR", "chest"), ("handL", "thighL"), ("handL", "root"), ("handL", "shinL"), ("cloth1", "shinL"), ("cloth1", "shinR"), ("cloth1", "thighL"), ("shinL", "shinR"), ("thighL", "shinR"), ("shinL", "thighR"))]
soft = dict(root=0.14, chest=0.12, head=0.07, hair1=0.12, upperR=0.07, lowerR=0.06, handR=0.03, weapon=0.01, upperL=0.07, lowerL=0.06, handL=0.025, thighR=0.16, shinR=0.12, thighL=0.12, shinL=0.07, cloth1=0.2)


def tint(P, N, C, J, E):
    # The dress was painted on the bare leg behind it, and the shadow of the hair on the arm.
    leg = np.isin(J, [I["thighL"], I["shinL"]]) & (P[:, 1] < 1.0)
    leg |= (J == I["shinR"]) & (P[:, 1] < 0.48)
    pale = E[:, 0] < E[:, 2] * 1.5
    mend(P, C, E, leg & pale, leg & ~pale & (E.max(1) > 0.45), 0.055)
    arm = np.isin(J, [I["upperR"], I["lowerR"]])
    pale = E[:, 0] < E[:, 2] * 1.35
    mend(P, C, E, arm & pale, arm & ~pale & (E.max(1) > 0.45), 0.055)


# The shaft goes on inside the fist, and behind the paint that is lost along the leg.
HIGH, FIST, LOW = (-0.6, 1.95, -0.194), (-0.559, 1.5, -0.143), (-0.425, 0.1, 0.005)
extra = [rod(a, b, 0.0212, (0.33, 0.2, 0.13), I["weapon"]) for a, b in ((HIGH, FIST), (FIST, LOW))]
