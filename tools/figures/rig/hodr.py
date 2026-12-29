"""Where the bones of Hodr hold: sure places of every part, in the measure of the model.
His string and the shaft of his arrow were thin and grown to him: they are made anew."""

import sys
from rig import *
from flesh import axis_of, colours, sleeve, within

B = ["root", "chest", "head", "upperR", "lowerR", "bow", "nock", "upperL", "lowerL", "weapon", "shinR", "shinL", "cloth1", "cloth2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
col = colours(m, "hodr", len(v), ix)
brown = (col[:, 0] > col[:, 2] * 1.7) & (col[:, 0] > col[:, 1] * 1.4)
grey = abs(col[:, 0] - col[:, 2]) < 0.09
green = (col[:, 1] > col[:, 0] * 1.05) & (col[:, 1] > col[:, 2] * 1.2)
hold, high, low = (-0.205, 2.335, -0.205), (-0.02, 2.765, 0.205), (-0.22, 1.485, 0.56)  # where the string is held and where it ends
neck = (-0.405, 2.515, 0.74)  # where the leaves begin
wood = [(0.16, 3, -0.03, 0.09), (0.06, 2.9, 0.12, 0.12), (-0.05, 2.77, 0.28, 0.11), (-0.2, 2.6, 0.43, 0.09), (-0.27, 2.42, 0.53, 0.06), (-0.29, 2.25, 0.6, 0.08), (-0.29, 2.1, 0.66, 0.085), (-0.29, 1.9, 0.7, 0.08), (-0.26, 1.65, 0.66, 0.08), (-0.21, 1.4, 0.56, 0.06)]
S = {}
S["bow"] = (axis_of(v, wood)[0] < 0.11) & ((y > 2.52) | (y < 2.27)) & grey & (z > -0.1)
line = np.minimum(d(hold, high), d(hold, low))
S["nock"] = (line < 0.022) & (np.linalg.norm(v - hold, axis=1) > 0.09) & (np.linalg.norm(v - high, axis=1) > 0.05) & (np.linalg.norm(v - low, axis=1) > 0.04) & ((y > 2.4) | (y < 1.95) | (z < -0.06))
shaft = d(hold, neck) < 0.035
S["weapon"] = (d(neck, (-0.47, 2.58, 1.12)) < 0.12) & (z > 0.7) | shaft & (z > -0.02) & (z < 0.4) & (d((-0.205, 2.35, -0.205), (-0.32, 2.44, 0.4)) < 0.03)
S["head"] = (y > 2.3) & (np.linalg.norm(v - [0.13, 2.38, 0.02], axis=1) < 0.24) & (x > -0.02)
S["chest"] = (y > 1.7) & (y < 2.0) & (x > -0.08) & (x < 0.3)
S["root"] = (y > 1.2) & (y < 1.5)
S["upperR"] = (d((0.0, 2.1, 0.17), (-0.11, 2.21, 0.31)) < 0.1) & (z > 0.14) & ~brown
S["lowerR"] = (d((-0.15, 2.25, 0.36), (-0.24, 2.35, 0.48)) < 0.08) | (np.linalg.norm(v - [-0.29, 2.4, 0.53], axis=1) < 0.115) & ~grey & ~green
S["upperL"] = (d((0.4, 2.03, -0.18), (0.57, 1.9, -0.37)) < 0.12) & ~brown
S["lowerL"] = (d((0.45, 1.99, -0.38), (0.0, 2.2, -0.3)) < 0.1) & ~brown | (np.linalg.norm(v - [-0.14, 2.3, -0.27], axis=1) < 0.09)
red = (col[:, 0] > col[:, 1] * 2.6) & (col[:, 0] > col[:, 2] * 1.6)
S["shinR"] = (y < 0.3) & (z > 0.05) | (d((0.0, 0.2, 0.28), (0.02, 0.44, 0.24)) < 0.15) & red & (y < 0.45)
S["shinL"] = (y < 0.25) & (z < -0.12) | (d((0.26, 0.2, -0.43), (0.22, 0.36, -0.38)) < 0.14) & red & (y < 0.34)
S["cloth1"] = (y > 0.85) & (y < 1.05)
S["cloth2"] = (y > 0.35) & (y < 0.68) & (brown | (col.min(1) > 0.45)) & ~S["shinR"] & ~S["shinL"]
for k in S:
    for own in ("nock", "weapon", "bow"):
        if k != own and k not in ("nock",) and not (own == "bow" and k == "weapon"):
            S[k] = S[k] & ~S[own]
seeds = {I[k]: s for k, s in S.items()}
grown = "root-chest chest-head chest-upperR upperR-lowerR lowerR-bow chest-upperL root-cloth1 cloth1-cloth2"
whole = ("nock", "weapon", "bow")
least = 40
soft = dict(root=0.15, chest=0.13, head=0.09, upperR=0.06, lowerR=0.05, bow=0.01, nock=0.01, upperL=0.07, lowerL=0.05, weapon=0.01, shinR=0.1, shinL=0.1, cloth1=0.22, cloth2=0.22)
limbs = dict(
    upperR=[(0.03, 2.08, 0.12, 0.12), (-0.13, 2.22, 0.33, 0.08)],
    lowerR=[(-0.13, 2.22, 0.33, 0.075), (-0.24, 2.35, 0.48, 0.05), (-0.3, 2.41, 0.54, 0.09)],
    upperL=[(0.3, 2.04, -0.1, 0.15), (0.58, 1.89, -0.38, 0.1)],
    lowerL=[(0.59, 1.9, -0.38, 0.1), (0.05, 2.18, -0.31, 0.06), (-0.14, 2.3, -0.27, 0.08)],
)



def trim(P, J):
    # The old string and the old shaft shrink to nothing.
    P[J == I["nock"]] = hold
    k = (J == I["weapon"]) & (P[:, 2] < 0.7)
    P[k] = neck


tint = None
_string = [rod(hold, end, 0.011, (0.78, 0.72, 0.6), 0) for end in (high, low)]


def extra(m, F0, face, E):
    out = [rod(hold, neck, 0.016, (0.33, 0.17, 0.09), I["weapon"])]
    out.append(sleeve([(0.565, 1.905, -0.375, 0.08), (0.4, 1.99, -0.37, 0.07)], (0.8, 0.75, 0.66), I["lowerL"]))
    for p, *more, _ in _string:
        k = np.linalg.norm(p - np.array(hold), axis=1) < 0.05
        J = np.zeros((len(p), 4), int)
        J[:, 0] = np.where(k, I["nock"], I["bow"])
        out.append((p, *more, (J, np.tile([1.0, 0, 0, 0], (len(p), 1)))))
    return out


def fix(lab):
    lab = within(v, lab, I, limbs)
    arm = (lab == I["chest"]) & (x > 0.3) & (y > 1.76) & (z < 0.05)
    lab[arm] = I["upperL"]
    # The shoulder strap and the hood lie on the chest.
    lab[(lab == I["upperL"]) & ((x < 0.22) | brown & (x < 0.36))] = I["chest"]
    h, foot, wide = axis_of(v, limbs["lowerL"])
    lab[np.isin(lab, [I["chest"], I["head"]]) & (h < wide * 1.3) & (((v - foot) * vn).sum(1) > 0.5 * h) & (z < -0.2) & (x < 0.4)] = I["lowerL"]
    # The shaft goes through the fist.
    lab[(d(hold, neck) < 0.034) & (z > 0.36) & (z < 0.75) & (col[:, 0] < 0.6) & (col[:, 0] > col[:, 2] * 1.7)] = I["weapon"]
    return lab
