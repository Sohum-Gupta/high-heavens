"""Where the bones of Tyr hold: sure places of every part, in the measure of the model.
The spear is a piece of its own; hand and cloak only touch the coat."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "upperL", "lowerL", "spear", "thighR", "shinR", "thighL", "shinL", "cape1", "cape2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
near = lambda a, b, r: segd(v, a, b) < r
BUTT, TIP = np.array((0.223, 0.0, 0.162)), np.array((0.406, 3.0, 0.832))
shaft = segd(v, BUTT, TIP)
S = {}
S["spear"] = (shaft < 0.075) & ((y < 1.96) | (y > 2.24)) | (shaft < 0.14) & (y > 2.55)
S["lowerL"] = near((0.42, 1.95, 0.2), (0.37, 2.08, 0.62), 0.11) & (z > 0.14)
S["upperL"] = near((0.36, 2.2, 0.0), (0.42, 1.95, 0.05), 0.12) & (x > 0.27) & (z < 0.13) & (z > -0.09)
S["upperR"] = near((-0.42, 2.18, 0.02), (-0.54, 1.88, -0.02), 0.13) & (x < -0.36) & (y > 1.85)
S["lowerR"] = near((-0.53, 1.68, -0.03), (-0.44, 1.28, -0.02), 0.11) & (y < 1.74) & (x < -0.36)
S["head"] = (y > 2.5) & (z > -0.2) & (x < 0.36) | near((-0.08, 2.4, 0.3), (-0.08, 2.28, 0.36), 0.1) & (z > 0.27)
S["chest"] = (y > 1.75) & (y < 2.2) & (z > 0.05) & (x > -0.32) & (x < 0.2)
S["root"] = (y > 1.05) & (y < 1.62) & (z > 0.0) & (x > -0.3) & (x < 0.2)
S["thighR"] = near((-0.27, 0.95, 0.12), (-0.29, 0.65, 0.2), 0.13) & (y < 0.98)
S["shinR"] = (y < 0.55) & (x < -0.12) & (z > -0.12)
S["thighL"] = near((0.1, 0.95, -0.05), (0.2, 0.65, -0.15), 0.12) & (y < 0.98) & (z > -0.22)
S["shinL"] = (y < 0.55) & (x > 0.02) & (z > -0.31) & (y < 0.4)
S["cape1"] = (y > 1.5) & (y < 2.2) & (z < -0.24)
S["cape2"] = (y < 1.4) & (z < -0.26) & (y > 0.42) | (x > 0.42) & (y < 1.5)
for k in S:
    if k != "spear":
        S[k] &= ~S["spear"]
seeds = {I[k]: s for k, s in S.items()}

skin = paint_of(m, "tyr").max(1)
fur = np.ones(len(v))
np.minimum.at(fur, ix, skin)


def fix(lab):
    """The cloak is black fur; what of it stuck to arms and legs goes back to it."""
    limbs = np.isin(lab, [I[b] for b in ("upperR", "lowerR", "upperL", "lowerL", "thighR", "thighL", "chest", "root")])
    back = limbs & (fur < 0.24) & (z < -0.09) & (y > 0.5)
    back |= limbs & (fur < 0.24) & (y > 2.27) & (abs(x + 0.05) > 0.22) & (z < 0.16)
    back |= (lab == I["thighL"]) & ~near((0.12, 1.05, -0.03), (0.22, 0.55, -0.2), 0.14) & (y < 0.98)
    back |= (lab == I["shinL"]) & (y > 0.4) & (z < -0.33)
    # The lining behind the arm that hangs.
    arm = np.minimum(segd(v, (-0.55, 1.95, -0.02), (-0.53, 1.5, -0.01)), segd(v, (-0.53, 1.5, -0.01), (-0.42, 1.24, 0.0)))
    back |= (lab == I["lowerR"]) & ((arm > 0.115) | (y < 1.16)) | (lab == I["upperR"]) & (y < 2.0) & (arm > 0.15) & (z < 0)
    back &= shaft > 0.1
    lab[back] = np.where(y[back] > 1.45, I["cape1"], I["cape2"])
    print("  cloak", back.sum())
    return smooth_labels(f, lab, len(B))


piece_of = np.array([1 if b == "spear" else 0 for b in B])
body = ["root", "thighR", "shinR", "thighL", "shinL", "upperR", "lowerR", "upperL", "lowerL"]
apart = [(c, b) for c in ("cape1", "cape2") for b in body] + [("cape2", "chest"), ("lowerR", "root"), ("lowerR", "chest"), ("lowerL", "chest"), ("lowerR", "thighR"), ("shinR", "shinL")]
apart = [(I[a], I[b]) for a, b in apart]
soft = dict(root=0.12, chest=0.12, head=0.06, upperR=0.08, lowerR=0.06, upperL=0.07, lowerL=0.05, spear=0.01, thighR=0.12, shinR=0.07, thighL=0.12, shinL=0.07, cape1=0.2, cape2=0.2)
tint = None
grip = lambda h: BUTT + (TIP - BUTT) * h / 3
extra = [rod(grip(1.9), grip(2.3), 0.03, (0.3, 0.17, 0.1), I["spear"])]
