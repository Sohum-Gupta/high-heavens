"""Where the bones of Heracles hold: sure places of every part, in the measure of the model.
The lion's skin is a piece of its own, so that it can swing."""

import sys
from rig import *
from scipy.spatial import cKDTree

B = ["root", "chest", "head", "upperR", "lowerR", "upperL", "lowerL", "thighR", "shinR", "thighL", "shinL", "cloth1", "cape1", "cape2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
S = {}
S["head"] = ((y > 2.42) & (z > -0.3)) | ((y > 2.6) & (z > -0.45))
S["chest"] = (y > 1.68) & (y < 2.12) & (np.hypot((x + 0.03) / 0.3, (z - 0.03) / 0.26) < 1.15) & (x > -0.32) & (x < 0.3) & (z > -0.08)
S["chest"] |= (d((-0.12, 2.12, 0.36), (-0.12, 1.8, 0.33)) < 0.1) & (z > 0.25)
S["root"] = (y > 1.47) & (y < 1.6) & (np.hypot((x + 0.03) / 0.36, (z - 0.05) / 0.32) < 1.15) & (z > -0.3)
S["upperR"] = (d((-0.44, 2.15, -0.2), (-0.5, 1.95, -0.27)) < 0.16) & (x < -0.38) & (z > -0.42)
S["lowerR"] = (d((-0.66, 1.75, -0.22), (-0.87, 1.85, 0.08)) < 0.17) & (x < -0.58)
S["upperL"] = (d((0.46, 2.18, 0.12), (0.55, 1.95, 0.16)) < 0.16) & (x > 0.36) & (z > -0.02)
S["lowerL"] = (d((0.64, 1.7, 0.3), (0.63, 1.46, 0.62)) < 0.16) & (z > 0.22) & (x > 0.45)
S["thighR"] = (d((-0.37, 1.25, 0.0), (-0.4, 0.98, 0.04)) < 0.2) & (x < -0.27) & (z > -0.22) & (y > 0.92)
S["thighL"] = (d((0.18, 1.3, 0.24), (0.2, 0.98, 0.32)) < 0.18) & (x > 0.04) & (z > 0.06) & (y > 0.95)
S["shinR"] = (y < 0.66) & (x < -0.24)
S["shinL"] = (y < 0.7) & (x > 0.1) & (d((0.3, 0.75, 0.3), (0.52, 0.05, 0.05)) < 0.3) & (z > -0.07) | ((y < 0.3) & (x > 0.25))
S["cloth1"] = (d((-0.14, 1.4, 0.32), (-0.12, 0.65, 0.27)) < 0.13) & (y < 1.42) & (x > -0.24) & (x < 0.0) & (z > 0.14)
S["cape1"] = (z < -0.33) & (y > 1.45) & (y < 2.2) & (x > -0.18) & (x < 0.5)
S["cape1"] |= (x > 0.28) & (z < -0.12) & (y > 1.35) & (y < 2.1)
S["cape2"] = (z < -0.2) & (y > 0.36) & (y < 1.0) & (x > -0.08) & (x < 0.4)
seeds = {I[k]: s for k, s in S.items()}

apart = [(I["thighR"], I["thighL"])]
piece_of = np.array([1 if b.startswith("cape") or b == "head" else 0 for b in B])
soft = dict(root=0.14, chest=0.12, head=0.12, upperR=0.07, lowerR=0.05, upperL=0.07, lowerL=0.05, thighR=0.12, shinR=0.06, thighL=0.12, shinL=0.06, cloth1=0.12, cape1=0.22, cape2=0.22)


def tint(P, N, C, J, E):
    # Behind the lion's skin he has skin of his own, and his cloth goes round.
    new = cKDTree(v).query(P)[0] > 0.004
    hid = cKDTree(P[new]).query(P)[0] < 0.035
    red = E[:, 0] > E[:, 1] * 2.6
    skin = (E[:, 0] > E[:, 2] * 1.7) & (E[:, 0] > 0.42) & (E[:, 1] < E[:, 0] * 0.72) & ~red
    low = P[:, 1] < 1.5
    for names in (["upperR"], ["upperL"], ["chest", "root"]):
        here = np.isin(J, [I[k] for k in names]) & ~low
        recolor(P, C, E, here & hid & ~skin, here & ~hid & skin & (P[:, 2] < 0.25), 0.95)
    here = (J == I["root"]) & low
    recolor(P, C, E, here & hid & ~red, here & ~hid & red & (E[:, 0] > 0.2), 0.9)


# A round shoulder under the lion's skin, for when the arm comes forward.
extra = [ball((-0.36, 2.17, -0.2), 0.14, (0.72, 0.47, 0.3), I["upperR"])]
