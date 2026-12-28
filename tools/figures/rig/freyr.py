"""Where the bones of Freyr hold: sure places of every part, in the measure of the model.
His sword flies by itself, so it hangs on the hips and on no hand."""

import sys
from rig import *
from flesh import only, within

B = ["root", "chest", "head", "upperR", "lowerR", "upperL", "lowerL", "weapon", "thighR", "shinR", "thighL", "shinL"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
S = {}
alone = comps(len(v), f)
main = alone == np.bincount(alone).argmax()
S["weapon"] = ~main & (x < -0.2)
dagger = ~main & (x > 0)
S["lowerR"] = dagger | (d((0.05, 1.93, 0.52), (0.36, 2.22, 0.5)) < 0.09) | (d((0.36, 2.42, 0.5), (0.37, 2.12, 0.46)) < 0.1) & (z > 0.33) & (x > 0.2)
S["upperR"] = (d((-0.36, 2.2, 0.12), (-0.1, 1.88, 0.42)) < 0.1) & (z > 0.05)
S["upperL"] = (d((0.36, 2.2, -0.1), (0.42, 1.9, -0.3)) < 0.12) & (x > 0.27)
S["lowerL"] = (d((0.4, 1.78, -0.28), (0.3, 1.72, 0.15)) < 0.1) & (x > 0.24) | (d((0.3, 1.72, 0.2), (0.29, 1.72, 0.27)) < 0.11) & (z > 0.12)
S["head"] = (y > 2.5) & (d((0, 2.6, 0.2), (0, 2.65, 0.1)) < 0.3) | (d((0, 2.45, 0.3), (0, 2.4, 0.36)) < 0.1) & (z > 0.3)
S["chest"] = (y > 1.7) & (y < 2.3) & (z < -0.05) & (x < 0.2) & (x > -0.3) & (vn[:, 2] < 0) | (y > 1.75) & (y < 2.1) & (abs(x - 0.05) < 0.15) & (z > 0) & (z < 0.33)
S["chest"] |= (y > 1.86) & (y < 2.12) & (x > 0.1) & (x < 0.285) & (z > -0.15) & (z < 0.33)
S["root"] = (y > 1.1) & (y < 1.5) & (np.hypot((x - 0.03) / 0.3, z / 0.3) < 1.3) & ~((y < 1.2) & (z > 0.1) & (x > 0.1)) | (d((-0.15, 1.35, 0.25), (-0.57, 0.65, 0.1)) < 0.09) & (x < -0.2) & (y < 1.2)
S["thighR"] = (d((-0.12, 0.85, 0.05), (-0.13, 0.62, 0.02)) < 0.16) & (y < 0.83) & (x > -0.29)
S["shinR"] = (y < 0.42) & (x < -0.06) | (y < 0.55) & (z < -0.22) & (x < 0)
S["thighL"] = (d((0.33, 1.0, 0.22), (0.36, 0.78, 0.3)) < 0.18) & (x > 0.2) & (z > 0.05) & (y < 1.03)
S["shinL"] = (y < 0.55) & (x > 0.1)
for k in S:
    if k != "weapon":
        S[k] = S[k] & ~S["weapon"]
seeds = {I[k]: s for k, s in S.items()}
grown = "root-chest chest-head chest-upperL upperL-lowerL chest-upperR upperR-lowerR root-thighR root-thighL thighR-thighL thighR-shinR thighL-shinL"
whole = ("weapon", "lowerR")
soft = dict(root=0.14, chest=0.12, head=0.07, upperR=0.07, lowerR=0.05, upperL=0.07, lowerL=0.05, weapon=0.01, thighR=0.1, shinR=0.07, thighL=0.1, shinL=0.07)


def tint(P, N, C, J, E):
    # The arms were painted on the tunic behind them too.
    here = (P[:, 1] < 2.27) & (P[:, 2] > -0.05)
    only(P, C, J, E, [I["chest"]], lambda c: c[:, 0] < 0.42, here=here)
    only(P, C, J, E, [I[k] for k in ("upperL", "lowerL", "upperR")], lambda c: (c[:, 0] > 0.5) & (c[:, 0] > c[:, 2] * 1.2), here=P[:, 1] < 2.2)


extra = []
limbs = dict(
    upperR=[(-0.36, 2.26, 0.1, 0.13), (-0.08, 1.87, 0.45, 0.095)],
    lowerR=[(-0.05, 1.87, 0.48, 0.09), (0.3, 2.15, 0.5, 0.075), (0.36, 2.25, 0.5, 0.11), (0.36, 2.42, 0.5, 0.13), (0.37, 2.1, 0.46, 0.13)],
    upperL=[(0.35, 2.26, -0.08, 0.13), (0.42, 1.86, -0.32, 0.095)],
    lowerL=[(0.42, 1.79, -0.3, 0.095), (0.31, 1.72, 0.12, 0.075), (0.3, 1.71, 0.25, 0.1)],
)


def fix(lab):
    lab = within(v, lab, I, limbs)
    lab[S["weapon"]] = I["weapon"]
    lab[dagger] = I["lowerR"]
    return lab
