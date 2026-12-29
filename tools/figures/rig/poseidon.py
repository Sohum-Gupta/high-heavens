"""Where the bones of Poseidon hold: sure places of every part, in the measure of the model.
The trident is a piece of its own, and the crossed shins only touch."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "handR", "weapon", "upperL", "lowerL", "thighR", "shinR", "thighL", "shinL"]
I = {k: i for i, k in enumerate(B)}
on = dict(handR="lowerR")
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
S = {}
TOP, BUTT = (0.012, 2.35, 0.155), (-0.39, 0.17, 0.22)
shaft = d(TOP, BUTT)
S["weapon"] = ((y > 2.3) & (z > 0.09)) | ((shaft < 0.055) & (z > 0.1) & ((y < 1.86) | (y > 2.12)))
S["lowerR"] = (d((-0.36, 2.0, -0.12), (-0.14, 2.0, 0.08)) < 0.09) & (x < -0.17)
S["handR"] = ((d((-0.07, 2.02, 0.2), (-0.06, 1.95, 0.2)) < 0.11) & (shaft > 0.05) & (z > 0.06))
S["upperR"] = (d((-0.2, 2.3, -0.24), (-0.34, 2.12, -0.24)) < 0.12) & (x < -0.15) & (y > 2.08)
S["upperL"] = (d((0.46, 2.26, -0.5), (0.49, 2.08, -0.62)) < 0.1) & (x > 0.42) & (y > 2.06)
S["lowerL"] = d((0.54, 1.9, -0.62), (0.72, 1.62, -0.42)) < 0.12
S["head"] = ((y > 2.5) & (z < 0.05)) | ((d((0.3, 2.45, -0.05), (0.37, 2.28, -0.02)) < 0.12) & (z > -0.09) & (z < 0.07))
S["chest"] = (y > 1.95) & (y < 2.2) & (np.hypot((x - 0.2) / 0.22, (z + 0.35) / 0.2) < 1.2) & (x < 0.4) & (x > 0.0)
S["chest"] |= (d((0.0, 2.43, -0.2), (-0.02, 2.4, -0.42)) < 0.07) | (d((0.47, 2.38, -0.4), (0.44, 2.4, -0.5)) < 0.06)
S["root"] = (y > 1.55) & (y < 1.8) & (d((0.12, 1.6, -0.3), (0.14, 1.8, -0.32)) < 0.33) & (z < -0.05)
S["thighL"] = d((0.34, 1.3, -0.08), (0.42, 1.15, 0.08)) < 0.13
S["shinL"] = (d((0.41, 0.97, 0.0), (0.25, 0.6, -0.1)) < 0.12) | (d((0.2, 0.52, -0.14), (0.2, 0.28, -0.1)) < 0.09) & (z < -0.04) & (x > 0.145)
S["shinL"] |= (d((0.12, 0.52, -0.17), (0.17, 0.48, -0.2)) < 0.07) & (z < -0.13)
S["thighR"] = d((0.03, 1.2, -0.16), (0.06, 1.0, -0.08)) < 0.13
S["shinR"] = (d((0.06, 0.78, -0.08), (0.08, 0.5, -0.07)) < 0.1) | ((y < 0.2) & (z > -0.06)) | (d((0.05, 0.34, -0.12), (0.07, 0.36, -0.13)) < 0.05)
S["shinR"] |= (d((0.1, 0.45, -0.01), (0.12, 0.28, 0.02)) < 0.05) & (z > -0.035)
seeds = {I[k]: s for k, s in S.items()}
piece_of = np.array([1 if b == "weapon" else 0 for b in B])
apart = [(I[a], I[b]) for a, b in (("shinL", "shinR"), ("thighL", "shinR"), ("lowerR", "chest"), ("lowerR", "root"), ("lowerL", "root"), ("lowerL", "thighL"))]
soft = dict(root=0.14, chest=0.12, head=0.09, upperR=0.07, lowerR=0.05, handR=0.03, weapon=0.01, upperL=0.07, lowerL=0.05, thighR=0.15, shinR=0.07, thighL=0.15, shinL=0.07)


def tint(P, N, C, J, E):
    # Holes in the painting left white spots in the hair.
    hair = (J == I["head"]) & ((P[:, 2] < -0.12) | (P[:, 1] > 2.7))
    grey = np.ptp(E, 1) < 0.3 * E.max(1)
    mend(P, C, E, hair & (E.max(1) > 0.5) & grey, hair & (E.max(1) < 0.42))


at = lambda y: np.array(TOP) + (np.array(BUTT) - TOP) * (TOP[1] - y) / (TOP[1] - BUTT[1])
extra = [rod(at(2.12), at(1.89), 0.022, (0.36, 0.24, 0.13), I["weapon"])]
