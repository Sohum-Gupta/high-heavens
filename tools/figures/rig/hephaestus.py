"""Where the bones of Hephaestus hold: sure places of every part, in the measure of the model.
The hammer, the tongs with the ember, and the bag on his back are pieces of their own."""

import sys
from rig import *

B = ["root", "chest", "head", "upperL", "lowerL", "weapon", "upperR", "lowerR", "tongs", "thighR", "shinR", "thighL", "shinL", "cloth1"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
S = {}
# From the end of the handle to the head.
S["weapon"] = (d((-0.2, 1.48, -0.74), (-0.03, 1.72, -0.79)) < 0.09) & (y < 1.74) | (d((0.12, 1.99, -0.82), (0.17, 2.03, -0.84)) < 0.16) & (y > 1.975)
S["lowerL"] = (d((0.1, 1.84, -0.88), (0.08, 1.86, -0.85)) < 0.13) & ~S["weapon"] | (d((0.02, 1.98, -0.72), (-0.02, 2.05, -0.66)) < 0.1) & ~S["weapon"]
S["upperL"] = d((-0.22, 2.32, -0.33), (-0.12, 2.18, -0.5)) < 0.12
S["head"] = (y > 2.62) & (x > -0.58) & (x < -0.12) & (z < 0.33) | (d((-0.37, 2.5, 0.24), (-0.35, 2.42, 0.26)) < 0.11) & (z > 0.2) & (x > -0.52)
S["tongs"] = (d((-0.7, 2.75, 0.31), (-0.68, 2.55, 0.35)) < 0.09) | (d((-0.66, 2.4, 0.42), (-0.6, 2.22, 0.48)) < 0.11) & (z > 0.36) | (d((-0.67, 2.19, 0.62), (-0.74, 2.05, 0.72)) < 0.06) & (z > 0.55)
S["lowerR"] = (d((-1.0, 2.05, 0.4), (-0.88, 1.93, 0.6)) < 0.11) | (d((-0.8, 1.87, 0.66), (-0.75, 1.86, 0.64)) < 0.11) & ~S["tongs"]
S["upperR"] = (d((-0.92, 2.42, 0.17), (-1.08, 2.25, 0.15)) < 0.14) & (x < -0.82)
S["chest"] = (y > 1.78) & (y < 2.15) & (z > 0.0) & (x > -0.72) & (x < -0.12) & (z < 0.42) | (y > 1.95) & (y < 2.3) & (x > -0.95) & (x < -0.72) & (z < -0.05) & (z > -0.24)
S["root"] = (y > 1.6) & (y < 1.7) & (z > -0.1)
S["thighR"] = (d((-0.42, 1.4, 0.3), (-0.32, 1.12, 0.5)) < 0.22) & (z > 0.2) & (y > 1.05) & (y < 1.45) & (x < -0.2)
S["shinR"] = (y < 0.85) & (x < -0.12) & (d((-0.25, 0.85, 0.45), (-0.25, 0.1, 0.05)) < 0.32) & (z > -0.12) | (d((-0.22, 1.0, 0.65), (-0.22, 0.95, 0.65)) < 0.14) & (z > 0.6)
S["thighL"] = (d((0.1, 1.55, -0.08), (0.2, 1.05, -0.12)) < 0.16) & (x > 0.02) & (y > 0.9) & (vn[:, 0] > 0)
S["shinL"] = (y < 0.68) & (x > 0.2) | (d((0.35, 0.8, -0.22), (0.5, 0.4, -0.3)) < 0.17) & (x > 0.22) & (y < 0.8)
S["cloth1"] = (y < 1.3) & (y > 0.5) & (z < -0.2) & (x < 0.17) & (x > -0.4) | (y < 0.9) & (x > -0.12) & (x < 0.18) & (y > 0.45)
S["chest"] |= (z < -0.33) & (y > 1.65) & (y < 2.05) & (x < -0.38) & (x > -0.85) | (d((-0.62, 2.45, -0.17), (-0.6, 2.1, -0.3)) < 0.1) & (z < -0.15)
S["cloth1"] |= (d((-0.4, 1.4, -0.42), (-0.32, 1.12, -0.48)) < 0.1) & (z < -0.36) & (x < -0.28)
seeds = {I[k]: s for k, s in S.items()}

S["thighR"] |= (y > 0.86) & (y < 1.15) & (z > 0.3) & (z < 0.56) & (x > -0.24) & (x < 0.12) & (vn[:, 0] > 0)
S["cloth1"] &= ~S["thighR"]
seeds = {I[k]: s for k, s in S.items()}


def fix(lab):
    handle = d((-0.17, 1.46, -0.74), (0.17, 2.0, -0.85))
    fist = d((0.1, 1.84, -0.88), (0.08, 1.86, -0.85)) < 0.135
    lab[(handle < 0.066) & ~fist & np.isin(lab, [I["lowerL"], I["cloth1"]])] = I["weapon"]
    up = np.array((0.34, 0.54, -0.11)) / 0.647
    p = v - (0.1, 1.86, -0.82)
    head = (p @ up > 0.085) & (np.linalg.norm(p - np.outer(p @ up, up), axis=1) < 0.15) & (y > 1.93)
    lab[head & (lab == I["lowerL"])] = I["weapon"]
    lab = only(v, lab, I["tongs"], z > 0.3)
    return only(v, lab, I["weapon"], (handle < 0.075) | head)


apart = []
piece_of = np.array([{"weapon": 1, "tongs": 2}.get(b, 0) for b in B])
soft = dict(root=0.14, chest=0.12, head=0.05, upperR=0.06, lowerR=0.05, weapon=0.01, tongs=0.01, upperL=0.07, lowerL=0.05, thighR=0.13, shinR=0.05, thighL=0.14, shinL=0.06, cloth1=0.18)
extra = [rod((-0.12, 1.54, -0.757), (0.16, 1.985, -0.846), 0.04, (0.36, 0.2, 0.08), I["weapon"])]
