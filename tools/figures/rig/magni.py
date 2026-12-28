"""Where the bones of Magni hold: sure places of every part, in the measure of the model.
The hammer is a piece of its own, and gets a handle that goes through his hand."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "hammer", "upperL", "lowerL", "thighR", "shinR", "thighL", "shinL"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
near = lambda a, b, r: segd(v, a, b) < r
S = {}
S["hammer"] = (x < -0.6) & (y < 2)
S["lowerR"] = near((-0.44, 1.85, -0.33), (-0.5, 1.6, -0.24), 0.13) & (x > -0.585) & (y < 1.88)
S["upperR"] = near((-0.32, 2.22, -0.25), (-0.4, 2.02, -0.37), 0.13) & (x < -0.24)
S["upperL"] = near((0.42, 2.45, 0.08), (0.46, 2.08, 0.16), 0.17) & (x > 0.33)
S["lowerL"] = near((0.46, 1.88, 0.25), (0.35, 1.55, 0.5), 0.12) & (y < 1.92)
S["head"] = (y > 2.66) & (x > -0.15) & (x < 0.22) & (z > -0.02)
S["chest"] = (y > 1.98) & (y < 2.4) & (x > -0.2) & (x < 0.2)
S["chest"] |= (y > 2.3) & (x < -0.26) & (z < 0) & (y > 2.45)
S["root"] = (y > 1.5) & (y < 1.72) & (x > -0.35) & (x < 0.18) & (z < 0.38)
S["thighR"] = near((-0.26, 1.25, -0.02), (-0.27, 0.95, -0.08), 0.18) & (x < -0.12) & (y < 1.25)
S["shinR"] = (y < 0.75) & (x < -0.1)
S["thighL"] = near((0.12, 1.25, 0.15), (0.17, 0.95, 0.15), 0.18) & (x > 0.02) & (y < 1.25)
S["shinL"] = (y < 0.75) & (x > 0.1)
seeds = {I[k]: s for k, s in S.items()}

piece_of = np.array([1 if b == "hammer" else 0 for b in B])
apart = [("lowerL", "root"), ("lowerL", "chest"), ("lowerR", "root"), ("lowerR", "thighR"), ("shinR", "shinL")]
apart = [(I[a], I[b]) for a, b in apart]
soft = dict(root=0.13, chest=0.12, head=0.05, upperR=0.09, lowerR=0.06, hammer=0.01, upperL=0.08, lowerL=0.05, thighR=0.15, shinR=0.06, thighL=0.15, shinL=0.06)
tint = None
extra = [rod((-0.68, 1.645, -0.225), (-0.37, 1.545, -0.19), 0.03, (0.45, 0.27, 0.12), I["hammer"])]
