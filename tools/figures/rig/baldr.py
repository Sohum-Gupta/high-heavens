"""Where the bones of Baldr hold: sure places of every part, in the measure of the model.
The parts that touch another without being grown to it are pieces of their own."""

import sys
from rig import *
from flesh import colours, copied, only, within

B = ["root", "chest", "head", "upperL", "lowerL", "spear", "upperR", "lowerR", "shield", "thighR", "shinR", "thighL", "shinL", "cape1", "cape2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
col = colours(m, "baldr", len(v), ix)
teal = (col[:, 1] > col[:, 0] * 1.25) & (col[:, 2] > col[:, 0] * 1.15)
S = {}
# The shaft is a little bent.
cx = np.interp(y, [0.05, 0.45, 0.65, 1.4, 1.65, 1.85, 2.15, 2.45, 3], [0.155, 0.21, 0.25, 0.338, 0.368, 0.39, 0.416, 0.435, 0.5])
cz = np.interp(y, [0.05, 1.5, 3], [0.155, 0.172, 0.165])
off = np.hypot(x - cx, z - cz)
S["spear"] = (off < 0.05) & ((y > 2.12) | (y < 0.87) | ((y > 1.29) & (y < 1.86) & (z > 0.13))) | ((y > 2.42) & (off < 0.13) & (x > 0.33) & (z > 0.06) & (z < 0.27))
mid, axis = np.array([-0.333, 0.752, 0.249]), np.array([0.954, -0.153, -0.257])
high = (v - mid) @ axis
wide = np.linalg.norm(v - mid - high[:, None] * axis, axis=1)
S["shield"] = (wide < 0.5) & (abs(high) < 0.07) & (z > -0.12) & (~teal | (z > 0.02)) & ~((y > 1.17) & (z < 0.22) & (z > 0.05))
S["shield"] |= (wide < 0.25) & (high < 0) & (high > -0.16)
S["head"] = (y > 2.56) & (x < 0.3)
S["chest"] = (y > 1.78) & (y < 2.2) & (x > -0.18) & (x < 0.22) & ~teal
S["root"] = (y > 1.45) & (y < 1.68) & (x > -0.19) & ~teal
S["upperL"] = d((0.34, 2.2, -0.08), (0.42, 1.95, -0.2)) < 0.12
S["lowerL"] = (d((0.41, 1.8, -0.14), (0.4, 1.98, 0.12)) < 0.12) | (d((0.4, 2.0, 0.18), (0.4, 1.98, 0.2)) < 0.09)
S["upperR"] = (d((-0.31, 2.2, 0.0), (-0.33, 1.9, 0.0)) < 0.13) & (x < -0.24)
S["lowerR"] = (d((-0.31, 1.72, 0.0), (-0.24, 1.3, 0.12)) < 0.12) & (x < -0.195)
S["thighR"] = (d((-0.1, 1.3, 0), (-0.06, 0.9, 0)) < 0.14) & (x > -0.2) | (y > 1.15) & (y < 1.36) & (x > -0.16) & (x < 0.05) & (z > 0)
S["shinR"] = (d((-0.05, 0.62, -0.03), (-0.1, 0.1, 0.0)) < 0.17) | ((y < 0.15) & (x < 0.05) & (x > -0.3) & (z > -0.1))
S["thighL"] = (d((0.22, 1.3, 0.1), (0.38, 0.95, 0.18)) < 0.14) & (x > 0.13)
S["shinL"] = (d((0.42, 0.65, 0.15), (0.45, 0.1, 0.12)) < 0.18) | ((y < 0.15) & (x > 0.3))
S["cape1"] = teal & (y > 1.3)
S["cape2"] = teal & (y < 1.1)
own = ["spear", "shield"]
for k in S:
    if k not in own:
        S[k] = S[k] & ~S["spear"] & ~S["shield"]
        if k not in ("cape1", "cape2"):
            S[k] = S[k] & ~teal
seeds = {I[k]: s for k, s in S.items()}
grown = "root-chest chest-head chest-upperL upperL-lowerL chest-upperR upperR-lowerR root-thighR root-thighL thighR-thighL thighR-shinR thighL-shinL cape1-cape2 chest-cape1"
whole = ("spear", "shield")
soft = dict(root=0.13, chest=0.12, head=0.07, upperL=0.06, lowerL=0.05, spear=0.01, upperR=0.07, lowerR=0.05, shield=0.01, thighR=0.12, shinR=0.07, thighL=0.12, shinL=0.07, cape1=0.22, cape2=0.22)


def trim(P, J):
    # A straight and even shaft, without what stuck to it.
    k = np.where((J == I["spear"]) & (P[:, 1] < 2.4))[0]
    p = P[k]
    c = np.stack([np.interp(p[:, 1], [0.05, 0.45, 0.65, 1.4, 1.65, 1.85, 2.15, 2.45, 3], [0.155, 0.21, 0.25, 0.338, 0.368, 0.39, 0.416, 0.435, 0.5]), 0.17 + 0 * p[:, 1]], 1)
    o = p[:, [0, 2]] - c
    r = np.linalg.norm(o, axis=1, keepdims=True) + 1e-9
    o *= np.where(p[:, 1:2] < 2.13, 0.032 / r, np.minimum(1, 0.036 / r))
    line = 0.155 + (p[:, 1] - 0.05) * (0.435 - 0.155) / 2.4
    P[k, 0], P[k, 2] = line + o[:, 0], 0.17 + o[:, 1]


def tint(P, N, C, J, E):
    of = lambda *names: [I[n] for n in names]
    only(P, C, J, E, of("cape1", "cape2"), lambda c: (c[:, 1] > c[:, 0] * 1.25) & (c[:, 2] > c[:, 0] * 1.1), here=(P[:, 1] < 2.15) | (P[:, 2] < -0.05))
    only(P, C, J, E, of("shield"), lambda c: (c[:, 0] > c[:, 2] * 1.45) & (c[:, 0] > c[:, 1] * 1.1) & (c.max(1) > 0.3))
    only(P, C, J, E, of("spear"), lambda c: (c[:, 0] > c[:, 2] * 1.4) & (c.max(1) > 0.3))
    only(P, C, J, E, of("upperL", "lowerL", "upperR", "lowerR"), lambda c: (c[:, 0] > c[:, 1] * 1.12) & (c.max(1) > 0.28))


at = lambda h: (0.155 + (h - 0.05) * 0.28 / 2.4, h, 0.17)
spun = lambda p, place: 2 * ((p - mid * place) @ axis / (axis @ axis))[:, None] * axis - (p - mid * place) + mid * place


def extra(m, F0, face, E):
    # The part of the shield that the cape hid is that of the other side.
    p, *more = copied(m, F0, face, E, I["shield"], spun, lambda c: ((c[:, 2] > 0.46) | (c[:, 1] < 0.42)) & (np.linalg.norm(c - mid, axis=1) > 0.2))
    p = p - ((p - mid) @ axis)[:, None] * axis * 0.02
    p[:, 2] = np.maximum(p[:, 2], -0.155)  # it stays inside the cape
    return [rod(at(a), at(b), 0.03, (0.62, 0.45, 0.2), I["spear"]) for a, b in ((0.8, 1.46), (1.82, 2.16))] + [(p, *more)]


limbs = dict(
    shield=lambda p: p - ((p - mid) @ axis)[:, None] * axis,
    upperL=[(0.33, 2.24, -0.06, 0.11), (0.42, 1.9, -0.2, 0.095)],
    lowerL=[(0.42, 1.84, -0.2, 0.09), (0.41, 1.95, 0.05, 0.065), (0.4, 1.99, 0.2, 0.08)],
    upperR=[(-0.29, 2.24, 0, 0.11), (-0.32, 1.85, 0, 0.09)],
    lowerR=[(-0.32, 1.8, 0, 0.09), (-0.26, 1.4, 0.1, 0.06), (-0.25, 1.24, 0.15, 0.085)],
)


def fix(lab):
    lab = within(v, lab, I, limbs)
    lab[S["spear"]] = I["spear"]
    return lab
