"""Where the bones of Loki hold: sure places of every part, in the measure of the model.
The arm under the feathers stays one with the cloak and moves only a little."""

import sys
from rig import *
from flesh import axis_of, colours, only, within

B = ["root", "chest", "head", "upperR", "lowerR", "upperL", "lowerL", "thighR", "shinR", "thighL", "shinL", "cape1", "cape2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
d = lambda a, b: segd(v, a, b)
col = colours(m, "loki", len(v), ix)
r, g, b = col.T
blue = (b > r * 1.25) & (b > g * 1.1)
green = (g > r * 1.05) & (g > b * 1.4)
red = (r > g * 2) & (r > b * 1.7) & (r > 0.2)
skin = (r > 0.45) & (r > b * 1.25) & (r > g * 1.1) & (r < b * 2.6)
gold = (r > 0.45) & (b < r * 0.62)
plume = blue & (b > r * 1.6)  # the boots are a little blue too
S = {}
arm = [(-0.17, 2.52, 0.16, 0.13), (-0.4, 2.42, 0.0, 0.09)]
fore = [(-0.4, 2.42, 0.0, 0.095), (-0.37, 2.05, 0.12, 0.065), (-0.38, 1.87, 0.18, 0.1)]
S["upperR"] = (axis_of(v, arm)[0] < 0.12) & ~blue & ~green & (x < -0.17)
S["lowerR"] = (axis_of(v, fore)[0] < 0.11) & ~blue & ~green & (y < 2.33) & (x < -0.27)
S["head"] = (np.linalg.norm(v - [0.34, 2.52, 0.6], axis=1) < 0.3) & (skin | gold) & (z > 0.4) & (y > 2.27)
S["chest"] = green & (y > 1.85) & (y < 2.55)
S["root"] = green & (y > 1.35) & (y < 1.62)
S["lowerL"] = (d((0.45, 2.08, 0.68), (-0.02, 2.15, 0.68)) < 0.17) & (z > 0.5)
S["upperL"] = (d((0.55, 2.5, 0.15), (0.66, 2.2, 0.3)) < 0.17) & (x > 0.55) & blue
S["thighR"] = (d((0.0, 1.25, -0.08), (-0.12, 0.85, -0.3)) < 0.16) & ~plume & (y < 1.22) & (x < 0.1) | red & (z < -0.05) & (y > 0.75) & (y < 1.25) & (x < 0.05)
S["thighL"] = red & (z > 0.12) & (y > 0.75) & (y < 1.25)
S["shinR"] = (y < 0.68) & (z < -0.36) & (x < 0) & ~plume
S["shinL"] = (y < 0.57) & (z > 0.18) & ~plume & (x > -0.15) & (x < 0.42)
S["cape1"] = blue & (y > 1.3) & (y < 2.75) & (z < 0.0) & (x > -0.1) | blue & (y > 1.3) & (y < 1.7) | blue & (y > 2.72) & (z < 0.2)
S["cape2"] = plume & (y < 1.05) & ~((y < 0.7) & (z < -0.45)) & ~((y < 0.6) & (z > 0.1) & (x < 0.2))
S["root"] |= (x < -0.02) & (y > 1.62) & (y < 1.74) & (z > -0.02) & (z < 0.45) & (x > -0.32) & (r > b * 1.5)
seeds = {I[k]: s for k, s in S.items()}
grown = "root-chest chest-head chest-upperR upperR-lowerR chest-upperL upperL-lowerL lowerL-chest root-thighR root-thighL thighR-thighL thighR-shinR thighL-shinL cape1-cape2 chest-cape1 upperL-cape1 lowerL-cape1 root-cape1"
soft = dict(root=0.14, chest=0.13, head=0.08, upperR=0.06, lowerR=0.05, upperL=0.2, lowerL=0.16, thighR=0.12, shinR=0.07, thighL=0.12, shinL=0.07, cape1=0.22, cape2=0.22)
limbs = dict(upperR=arm, lowerR=fore)
tint = extra = None


def fix(lab):
    lab = within(v, lab, I, limbs)
    # Feathers of the collar, and those that hang from the sleeve.
    lab[(lab == I["head"]) & blue & (z < 0.5)] = I["cape1"]
    lab[(lab == I["head"]) & (x < 0.17) & (z < 0.42)] = I["cape1"]
    lab[np.isin(lab, [I["cape1"], I["chest"]]) & (z > 0.52) & (y > 1.62) & (y < 2.2)] = I["lowerL"]
    return lab
