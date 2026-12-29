"""Where the bones of Hel hold: sure places of every part, in the measure of the model.
The shroud lies over her right arm and hangs from her left hand: it is grown to both, and
stretches between them. Her dress and her feet stay as they are; she glides."""

import sys
from rig import *
from flesh import axis_of, colours, only, sleeve, within

B = ["root", "chest", "head", "upperR", "lowerR", "upperL", "lowerL", "cloth1", "cape1", "cape2"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
col = colours(m, "hel", len(v), ix)
r, g, b = col.T
purple = (r > g * 1.22) & (b > g * 1.3) & (b > 0.25)
skin = (r > 0.4) & (r > b * 1.25)
dark = (col.max(1) < 0.36) & ~purple
S = {}
line = dict(
    upperR=[(-0.21, 2.46, 0.2, 0.09), (-0.16, 1.96, 0.3, 0.075)],
    lowerR=[(-0.16, 1.95, 0.3, 0.075), (0.14, 1.85, 0.5, 0.055)],
    upperL=[(0.29, 2.45, 0.1, 0.08), (0.7, 2.12, 0.11, 0.065)],
    lowerL=[(0.7, 2.11, 0.11, 0.065), (0.49, 2.42, 0.42, 0.055), (0.42, 2.44, 0.54, 0.08)],
)
for k in line:
    S[k] = (axis_of(v, line[k])[0] < 0.1) & skin
S["upperR"] &= (x < -0.12) & (y > 2.03) & (y < 2.42)
S["lowerR"] &= (y < 1.95) & (x < 0.16) & (z > 0.28)
S["upperL"] &= (x > 0.33) & (z < 0.2) & (y < 2.42)
S["lowerL"] &= (z > 0.17)
S["cloth1"] = purple & (y < 2.3) & (y > 1.72) & (x > 0.24) & (z > 0.25)
S["head"] = (y > 2.62) | (x > 0.02) & (x < 0.28) & (z > 0.4) & (y > 2.4) & dark
S["chest"] = (y > 1.95) & (y < 2.45) & (z > 0.05) & (z < 0.42) & (x > -0.08) & (x < 0.17) & ~purple & ~dark
S["root"] = (y < 1.7) & ~dark & (z > 0.0) & (y > 0.35) & (x < 0.36)
S["root"] |= (y < 0.14) & (abs(x) < 0.2) & (z > -0.15) | (x > 0) & (x < 0.27) & (z > 0.15) & (y < 1.2)
S["cape1"] = dark & (z < -0.05) & (y > 1.25) & (y < 2.1)
S["cape2"] = dark & (z < -0.08) & (y < 1.0) & (y > 0.2)
seeds = {I[k]: s for k, s in S.items()}
grown = "root-chest chest-head chest-upperR upperR-lowerR lowerR-cloth1 cloth1-lowerL lowerL-upperL upperL-chest chest-cape1 cape1-cape2 head-cape1"
soft = dict(root=0.14, chest=0.12, head=0.12, upperR=0.06, lowerR=0.05, upperL=0.06, lowerL=0.05, cloth1=0.16, cape1=0.22, cape2=0.22)
limbs = line
flesh_color = tuple(np.median(col[S["upperL"]], 0))
extra = [
    sleeve([(0.24, 2.42, 0.1, 0.062), (0.42, 2.35, 0.105, 0.062)], flesh_color, I["upperL"]),
    sleeve([(0.05, 2.38, 0.14, 0.08), (0.27, 2.42, 0.1, 0.075)], flesh_color, I["chest"]),
]


def tint(P, N, C, J, E):
    # What the shroud hid of the dress is as white as the rest of it.
    white = lambda c: c.min(1) > 0.42
    only(P, C, J, E, [I["chest"], I["root"]], white, here=(P[:, 1] > 1.82) & (P[:, 1] < 2.12) & (P[:, 2] > 0.1))
    only(P, C, J, E, [I["chest"]], lambda c: ~((c[:, 0] > c[:, 1] * 1.15) & (c[:, 2] > c[:, 1] * 1.2)), here=P[:, 1] > 2.1)


def fix(lab):
    return within(v, lab, I, limbs)
