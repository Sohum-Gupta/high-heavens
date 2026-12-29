"""Where the bones of Idunn hold: sure places of every part, in the measure of the model.
Both hands hold the basket, so both arms are one: they swing from the shoulders and the elbows."""

import sys
from rig import *
from flesh import axis_of, colours, trunk

B = ["root", "chest", "head", "upperBoth", "lowerBoth", "thighR", "shinR", "thighL", "shinL", "hair1", "hair2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
col = colours(m, "idunn", len(v), ix)
blond = (col[:, 2] < col[:, 0] * 0.68) & (col[:, 0] > 0.4)
pale = (col[:, 2] > col[:, 0] * 0.44) & (col[:, 0] > 0.4)
S = {}
S["upperR"] = (d((-0.29, 2.42, 0.06), (-0.26, 2.1, 0.12)) < 0.1) & (x < -0.17) & ~blond & (z > -0.03)
h, foot, _ = axis_of(v, [(-0.27, 1.99, 0.13, 1), (-0.13, 1.83, 0.32, 1), (0.04, 1.71, 0.42, 1), (0.1, 1.69, 0.43, 1)])
S["lowerR"] = (h < 0.085) & (((v - foot) * vn).sum(1) > 0.3 * h) & (vn @ np.array([-0.45, -0.3, 0.8]) > 0.1) & (x < 0.13)
S["upperL"] = (d((0.3, 2.42, -0.1), (0.34, 2.12, -0.13)) < 0.09) & pale & (x > 0.24)
S["lowerL"] = (d((0.37, 2.0, -0.08), (0.42, 1.88, 0.1)) < 0.085) & pale & (x > 0.3) | (d((0.42, 1.86, 0.12), (0.36, 1.75, 0.3)) < 0.075) & pale & (x > 0.36)
bowl = np.linalg.norm((v - [0.12, 1.87, 0.24]) / [0.32, 0.27, 0.27], axis=1)
S["basket"] = (bowl < 1.05) & (z > 0.14) & (col[:, 2] < col[:, 0] * 0.4) & (y < 2.13) & (y > 1.66)
S["basket"] |= (bowl < 1.1) & (z > 0.05) & (y > 1.85) & (y < 2.1) & (x > -0.1) & (z < 0.2) & (d((0.35, 2.03, -0.12), (0.42, 1.88, 0.1)) > 0.12)
S["head"] = (y > 2.68)
S["chest"] = (y > 2.12) & (y < 2.5) & (abs(x) < 0.18) & (z > 0) | blond & (y > 2.15) & (y < 2.5) & (x > 0.08) & (z > 0.06)
S["root"] = (y > 1.15) & (y < 1.55) & (z > -0.1) & (abs(x - 0.03) < 0.27)
S["root"] |= (x < -0.14) & (y < 1.92) & (y > 1.55) & (z < 0.2) & (z > 0) & ~blond | (x > 0.12) & (y > 1.5) & (y < 1.68) & (z < 0.02) & (z > -0.12) & ~blond | (abs(x) < 0.15) & (y > 1.5) & (y < 1.63) & (z > 0) & ~blond
S["basket"] &= ~S["root"] & ~S["lowerR"]
S["thighR"] = (y > 0.55) & (y < 0.95) & (x < -0.02)
S["thighL"] = (y > 0.55) & (y < 0.95) & (x > 0.06)
S["shinR"] = (y < 0.3) & (x < -0.0) & (d((-0.05, 0.3, 0.02), (-0.1, 0.02, 0.1)) < 0.17)
S["shinL"] = (y < 0.3) & (x > 0.02) & (d((0.08, 0.3, -0.05), (0.15, 0.02, 0.05)) < 0.2)
S["hair1"] = blond & (z < -0.06) & (y > 1.65) & (y < 2.45) & (vn[:, 2] < 0.5)
S["hair2"] = blond & (z < -0.04) & (y < 1.5) & (y > 0.75)
S["hair1"] |= blond & (x < -0.31) & (y > 1.65) & (y < 2.3)
side = blond & (x < -0.12) & (y > 0.95) & (y < 1.62) & ((x < -0.3) | (z > 0.2))
S["hair2"] |= side
S["root"] &= ~S["hair1"] & ~S["hair2"]
S["upperBoth"] = S.pop("upperR") | S.pop("upperL")
S["lowerBoth"] = S.pop("lowerR") | S.pop("lowerL") | S.pop("basket")
seeds = {I[k]: s for k, s in S.items()}
grown = "root-chest chest-head chest-upperBoth upperBoth-lowerBoth root-thighR root-thighL thighR-thighL thighR-shinR thighL-shinL head-hair1 hair1-hair2 chest-hair1"
soft = dict(root=0.2, chest=0.14, head=0.12, upperBoth=0.07, lowerBoth=0.05, thighR=0.22, shinR=0.08, thighL=0.22, shinL=0.08, hair1=0.2, hair2=0.2)
tint = None
limbs = dict(chest=lambda p: [0.02, 0, -0.02] + (p - [0.02, 0, -0.02]) * [0.6, 1, 0.5], root=lambda p: [0.02, 0, -0.02] + (p - [0.02, 0, -0.02]) * [0.6, 1, 0.5])


def cloth(P):
    # The green bodice ends above the belt; there the dress begins.
    n = np.clip((P[:, 1] - 1.97) / 0.03, 0, 1)[:, None]
    fold = 1 + 0.12 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 13 + P[:, 1] * 4)[:, None] * (1 - n)
    return np.array([0.36, 0.28, 0.27]) * (1 - n) * fold + np.array([0.13, 0.2, 0.14]) * n


extra = [trunk([(1.4, 0.02, -0.02, 0.2, 0.1, 0), (1.52, 0.01, 0, 0.23, 0.165, 0.1), (1.64, 0.01, 0.0, 0.24, 0.175, 0.3), (1.8, 0.02, -0.01, 0.215, 0.15, 0.8), (1.95, 0.01, -0.01, 0.2, 0.14, 1), (2.12, 0, -0.01, 0.19, 0.12, 1), (2.24, 0, -0.03, 0.16, 0.06, 1)], I["root"], I["chest"], cloth)]


def fix(lab):
    # The strands beside her hip are hair, however dark they are.
    k = np.isin(lab, [I["root"], I["thighR"], I["chest"]]) & (x < -0.285) & (y > 1.15) & (y < 2.3)
    lab[k] = np.where(y[k] > 1.62, I["hair1"], I["hair2"])
    return lab
