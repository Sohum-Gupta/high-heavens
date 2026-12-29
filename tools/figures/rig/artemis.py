"""Where the bones of Artemis hold: sure places of every part, in the measure of the model.
Bow, arrow, string and quiver are pieces of their own."""

import sys
from rig import *
from scipy.spatial import cKDTree

B = ["root", "chest", "head", "upperL", "lowerL", "bow", "bowU", "bowD", "string1", "string", "string2", "upperR", "lowerR", "weapon", "thighR", "shinR", "thighL", "shinL", "cloth1", "quiver", "hair1", "hair2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
S = {}
bow = [(-0.2, 3.26, -0.03), (-0.21, 3.15, -0.03), (-0.0, 2.98, 0.04), (0.12, 2.8, 0.09), (0.24, 2.55, 0.14), (0.29, 2.35, 0.155), (0.3, 2.2, 0.165), (0.295, 2.03, 0.165), (0.26, 1.85, 0.15), (0.2, 1.65, 0.125), (0.05, 1.44, 0.085)]
nb = np.min([d(a, b) for a, b in zip(bow, bow[1:])], 0)
S["bow"] = (nb < 0.06) & ((y > 2.3) | (y < 2.08))
arrow = d((-0.3, 2.15, -0.05), (0.82, 2.265, 0.28))
S["weapon"] = (arrow < 0.03) & (x > -0.02) & (x < 0.25) | (x > 0.4) & (arrow < 0.07) & (z > 0.14) | (d((-0.24, 2.16, -0.03), (-0.13, 2.17, 0.0)) < 0.06) & (y > 2.12)
S["bowU"], S["bowD"] = S["bow"] & (y > 2.7), S["bow"] & (y < 1.7)
S["bow"] &= (y > 1.95) & (y < 2.45)
S["lowerL"] = (d((0.2, 2.13, 0.08), (0.12, 2.1, 0.05)) < 0.07) | (d((0.33, 2.2, 0.17), (0.34, 2.19, 0.17)) < 0.06)
S["upperL"] = d((-0.05, 2.07, -0.03), (0.02, 2.08, 0.0)) < 0.07
S["upperR"] = d((-0.34, 2.03, -0.28), (-0.42, 1.99, -0.3)) < 0.09
S["lowerR"] = (d((-0.42, 2.08, -0.2), (-0.36, 2.14, -0.12)) < 0.08) & (x < -0.3)
S["head"] = (d((-0.2, 2.35, -0.1), (-0.17, 2.3, -0.1)) < 0.17) & (y > 2.22)
S["hair1"] = (y > 1.9) & (z < -0.25) & (z > -0.5) & (y < 2.45) & (x > -0.32) & (x < 0.2) & (d((-0.34, 2.03, -0.28), (-0.42, 1.99, -0.3)) > 0.17)
S["hair2"] = (z < -0.55) & (y > 1.7) | ((x > 0.3) & (z < -0.2) & (y > 1.75))
S["chest"] = (y > 1.72) & (y < 1.95) & (z > -0.24) & (x < 0.0)
S["root"] = (y > 1.5) & (y < 1.66) & (x < 0.02)
S["quiver"] = (d((-0.42, 1.42, -0.47), (0.17, 0.64, -0.49)) < 0.14) & (z < -0.37) & (d((-0.12, 1.1, -0.36), (-0.05, 0.05, -0.5)) > 0.13) | (d((-0.42, 1.42, -0.47), (-0.52, 1.5, -0.45)) < 0.13) & (x < -0.36)
S["cloth1"] = (y < 1.42) & (y > 1.18) & ~S["quiver"] & (z > -0.3) & (vn[:, 1] > -0.3)
S["thighR"] = (d((-0.18, 1.08, -0.26), (-0.12, 0.8, -0.34)) < 0.15) & (y < 1.1) & (x < -0.03) & (z > -0.42)
S["thighL"] = (d((0.0, 1.08, 0.15), (0.06, 0.8, 0.22)) < 0.16) & (y < 1.1) & (z > 0.0)
S["shinR"] = (y < 0.55) & (z < -0.2)
S["shinL"] = (y < 0.62) & (z > 0.0)
for k in S:
    if k not in ("bow", "bowU", "bowD", "weapon"):
        S[k] = S[k] & (nb > 0.06) & ~S["weapon"]
seeds = {I[k]: s for k, s in S.items()}



def fix(lab):
    held = d((0.33, 2.2, 0.17), (0.31, 2.18, 0.16)) < 0.075
    lab[(arrow < 0.024) & (x > -0.27) & ~held & (nb > 0.045)] = I["weapon"]
    case = (d((-0.4, 1.4, -0.47), (0.17, 0.64, -0.49)) < 0.125) | (d((-0.42, 1.42, -0.47), (-0.55, 1.56, -0.45)) < 0.16)
    lab[(d((-0.45, 1.46, -0.47), (-0.55, 1.56, -0.45)) < 0.14)] = I["quiver"]
    lab = only(v, lab, I["quiver"], case, [I["cloth1"], I["root"], I["thighR"], I["thighL"], I["shinR"], I["shinL"]])
    for b in ("bow", "bowU", "bowD"):
        lab = only(v, lab, I[b], (nb < 0.075) | (y > 2.6), [I[k] for k in B if not k.startswith("bow")])
    return lab


apart = [(I[a], I[b]) for a, b in (("chest", "lowerR"), ("upperL", "upperR"))]
piece_of = np.array([{"bow": 1, "bowU": 1, "bowD": 1, "weapon": 2, "quiver": 4, "hair1": 5, "hair2": 5, "head": 5}.get(b, 0) for b in B])
soft = dict(root=0.1, chest=0.08, head=0.05, upperR=0.05, lowerR=0.04, bow=0.12, bowU=0.12, bowD=0.12, weapon=0.01, quiver=0.02, upperL=0.05, lowerL=0.04, thighR=0.08, shinR=0.05, thighL=0.08, shinL=0.05, cloth1=0.12, hair1=0.12, hair2=0.15)
UP, NOCK, DOWN = (-0.205, 3.15, -0.03), (-0.315, 2.15, -0.06), (-0.195, 1.24, -0.03)


def tint(P, N, C, J, E):
    # The painted string stiffens with bow and hand. A new one, which can snap, takes its place.
    was = P.copy()
    p, pale = P[:, 1], E.min(1) > 0.38
    old = (segd(P, UP, (-0.305, 2.27, -0.06)) < 0.03) & (p > 2.25) & (p < 3.12) & (pale | (p > 2.6))
    low = (segd(P, NOCK, (-0.27, 1.97, -0.05)) < 0.03) & (p < 2.09) & (J == I["lowerR"])
    crown = old & (J == I["head"])
    P[old & (p > 2.7)] = UP
    P[old & (p <= 2.7) | low] = NOCK
    rest = (J == I["head"]) & ~crown
    P[crown] = P[rest][cKDTree(P[rest]).query(was[crown])[1]]
    # Where the skirt and a leg leaned on the quiver it is round and blue, too.
    a, w = np.array((-0.42, 1.42, -0.47)), np.array((0.59, -0.78, -0.02)) / 0.978
    far = (was - a) @ w
    out = was - a - np.outer(far, w)
    r = np.linalg.norm(out, axis=1)
    here = (J == I["quiver"]) & (far > 0.3) & (far < 0.95)
    wide = 0.112 - 0.047 * far
    big = here & (r > wide)
    P[big] -= (out * (1 - wide / (r + 1e-9))[:, None])[big]
    blue = E[:, 2] > E[:, 0] * 1.3
    recolor(P, C, E, here & (far < 0.55) & ~blue, here & blue, 1)
    # And what leaned on it has no paint of the quiver.
    near = (r < 0.24) & (far > 0.1)
    leg = np.isin(J, [I["thighR"], I["shinR"]])
    gold = (E[:, 2] < E[:, 0] * 0.5) & (E[:, 1] > E[:, 0] * 0.55)
    odd = gold | (E[:, 2] > E[:, 0])
    recolor(P, C, E, leg & near & odd, leg & ~odd & (E[:, 0] > 0.55), 0.92)
    print("  old string", old.sum(), low.sum())


GOLD = (0.85, 0.61, 0.15)
extra = [
    rod((-0.29, 2.152, -0.047), (0.74, 2.257, 0.257), 0.0135, (0.8, 0.78, 0.72), I["weapon"]),
    # The end of the bow that the skirt hides.
    tube([(0.152, 1.564, 0.106), (0.103, 1.494, 0.089), (0.045, 1.42, 0.066), (-0.04, 1.345, 0.035), (-0.13, 1.28, 0.0), (-0.195, 1.23, -0.03), (-0.215, 1.17, -0.035), (-0.19, 1.1, -0.03)], [0.024, 0.032, 0.032, 0.03, 0.027, 0.022, 0.015, 0.004], GOLD, I["bowD"]),
    tube([UP, NOCK, DOWN], 0.0085, (0.86, 0.82, 0.74), [I["string1"], I["string"], I["string2"]], n=7),
]
