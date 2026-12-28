"""Where the bones of Odin hold: sure places of every part, in the measure of the model.
The parts that touch another without being grown to it are pieces of their own."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "upperL", "lowerL", "spear", "thighR", "shinR", "thighL", "shinL", "cape1", "cape2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
S = {}
col = np.zeros((len(v), 3))
cn = np.zeros(len(v))
np.add.at(col, ix, m["C"][:, :3])
np.add.at(cn, ix, 1)
col /= cn[:, None]
TIP, BUTT = np.array((-0.665, 0.28, 1.40)), np.array((1.17, 1.93, -0.345))
ax = (BUTT - TIP) / np.linalg.norm(BUTT - TIP)
along = (v - TIP) @ ax
off = segd(v, TIP, BUTT)
S["spear"] = ((off < 0.075) | ((z > 0.45) & (off < 0.13)) | ((along < 0.75) & (off < 0.16) & (z > 0.6))) & ((along < 1.79) | (along > 2.0))
S["lowerL"] = (d((0.475, 1.72, 0.29), (0.5, 1.45, 0.32)) < 0.11) | ((d((0.5, 1.36, 0.3), (0.5, 1.27, 0.29)) < 0.12) & (along > 1.83) & (along < 1.97))
S["upperL"] = (d((0.34, 2.12, 0.15), (0.44, 1.95, 0.22)) < 0.12) & (y < 2.2) & (x > 0.3) & (y > 1.86)
S["upperR"] = (d((-0.27, 2.2, -0.38), (-0.36, 2.0, -0.48)) < 0.13) & (z < -0.3)
S["lowerR"] = (d((-0.45, 1.83, -0.58), (-0.52, 1.76, -0.6)) < 0.1) | (d((-0.55, 1.72, -0.64), (-0.7, 1.62, -0.8)) < 0.13)
S["head"] = ((y > 2.6) & (z > -0.1) & ((x < 0.17) | (y > 2.72))) | (d((0.02, 2.4, 0.27), (0.03, 2.2, 0.3)) < 0.1) & (z > 0.27)
S["chest"] = (y > 1.8) & (y < 2.15) & (z < 0.29) & (z > -0.3) & (np.hypot((x + 0.03) / 0.36, (z + 0.02) / 0.3) < 1.15) & (x < 0.24) & ~S["upperR"]
S["chest"] |= (y > 2.2) & (z < -0.05) & (x > -0.1) & (y < 2.55)
S["root"] = (y > 1.4) & (y < 1.68) & (np.hypot(x / 0.36, (z - 0.03) / 0.32) < 1.2)
S["shinR"] = (x < -0.02) & (y < 0.42) & (d((-0.2, 0.6, -0.3), (-0.2, 0.1, -0.33)) < 0.13) & (z > -0.46) | ((y < 0.14) & (x < -0.05))
S["shinL"] = (x > 0.02) & (y < 0.42) & (d((0.2, 0.6, 0.1), (0.2, 0.1, 0.08)) < 0.16) & (z > -0.08) | ((y < 0.12) & (x > 0.02) & (z > -0.08))
S["thighL"] = (y > 0.6) & (y < 1.1) & (x > -0.02) & (z > 0.0)
S["thighR"] = (y > 0.6) & (y < 1.1) & (x < -0.08) & (z > -0.36) & (vn[:, 2] > -0.2)
S["cape2"] = ((x > 0) & (z < -0.17) & (y < 0.5)) | ((x <= 0) & (z < -0.48) & (y < 0.6) & (y > 0.2))
S["cape1"] = (y > 0.75) & (y < 1.15) & (vn[:, 2] < -0.6) & (z < -0.12)
for k in ("thighR", "thighL"):
    S[k] &= ~S["cape1"] & ~S["cape2"]
for k in S:
    if k != "spear":
        S[k] &= ~S["spear"] & ~((off < 0.09) & ((along < 1.79) | (along > 2.0)))
seeds = {I[k]: s for k, s in S.items()}

piece_of = np.array([1 if b == "spear" else 0 for b in B])
apart = []
soft = dict(
    root=0.13,
    chest=0.12,
    head=0.06,
    upperR=0.07,
    lowerR=0.05,
    spear=0.01,
    upperL=0.07,
    lowerL=0.05,
    thighR=0.16,
    shinR=0.06,
    thighL=0.16,
    shinL=0.06,
    cape1=0.2,
    cape2=0.2,
)
tint = None
mid = lambda a, b: (v[(off < 0.075) & (along > a) & (along < b)].min(0) + v[(off < 0.075) & (along > a) & (along < b)].max(0)) / 2
m1, m2 = mid(1.62, 1.68), mid(2.16, 2.22)
print("shaft", m1, m2, np.ptp(v[(off < 0.075) & (along > 1.62) & (along < 1.68)], 0))
extra = [rod(m1, m2, 0.029, (0.36, 0.1, 0.08), I["spear"])]
