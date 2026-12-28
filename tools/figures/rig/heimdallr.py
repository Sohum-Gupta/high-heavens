"""Where the bones of Heimdallr hold: sure places of every part, in the measure of the model.
The horn stays in his left hand. His right hand lets go of it for the sword: the hilt at
his belt is a piece of its own, and disappears when the drawn sword is in his fist."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "sword", "upperL", "lowerL", "thighR", "shinR", "thighL", "shinL", "cape1", "cape2", "hilt"]
I = {k: i for i, k in enumerate(B)}
m, v, ix, f, F0, vn = start(sys.argv[2])
x, y, z = v.T
near = lambda a, b, r: segd(v, a, b) < r
GUARD, POMMEL = np.array((-0.155, 1.43, 0.41)), np.array((-0.01, 1.7, 0.37))
hilt = segd(v, GUARD, POMMEL)
horn = near((0.24, 2.63, 0.29), (0.36, 2.7, 0.24), 0.07) & (x > 0.22) | (y > 2.78) & (x > 0.24)
S = {}
S["lowerL"] = horn | near((0.5, 2.36, 0.02), (0.45, 2.62, 0.13), 0.12) & (x > 0.36) & (y > 2.34)
S["upperL"] = near((0.32, 2.36, -0.06), (0.46, 2.24, 0.0), 0.1) & (x > 0.29) & (y < 2.4)
S["lowerR"] = near((0.02, 2.31, 0.44), (0.13, 2.56, 0.36), 0.09) & (z > 0.3) | near((0.12, 2.6, 0.35), (0.17, 2.65, 0.33), 0.06)
S["upperR"] = near((-0.3, 2.35, 0.17), (-0.1, 2.22, 0.42), 0.17) & (z > 0.12) & (z + x * 0.5 > 0.08)
S["head"] = (y > 2.58) & (x < 0.0) | (y > 2.7) & (x < 0.17) | near((0.02, 2.62, 0.2), (0.05, 2.5, 0.22), 0.07)
S["chest"] = (y > 1.8) & (y < 2.12) & (z > 0.1) & (x < 0.18) | (y > 2.1) & (y < 2.4) & (abs(x - 0.12) < 0.08) & (z > 0.05) & (z < 0.3)
S["root"] = (y > 1.15) & (y < 1.66) & (z > 0.05) & (x < 0.26) & (hilt > 0.13)
S["hilt"] = (hilt < 0.085) & (z > 0.33)
S["thighR"] = near((-0.27, 1.02, 0.15), (-0.27, 0.78, 0.15), 0.2) & (y < 1.03) & (x > -0.45)
S["shinR"] = (y < 0.6) & (x < -0.08) & (z > -0.1)
S["thighL"] = near((0.22, 1.02, -0.1), (0.25, 0.78, -0.13), 0.16) & (y < 1.03) & (z > -0.24)
S["shinL"] = (y < 0.52) & (x > 0.05)
S["cape1"] = (y > 1.5) & (y < 2.4) & (z < -0.27)
S["cape2"] = (y < 1.4) & (y > 0.62) & (z < -0.3) | (x > 0.42) & (y < 1.9) & (y > 0.9)
seeds = {I[k]: s for k, s in S.items()}

rgb = paint_of(m, "heimdallr")
skin = np.ones(len(v))
np.minimum.at(skin, ix, rgb.max(1))


def fix(lab):
    """The scabbard hangs at the belt, not at the leg."""
    sheath = near((-0.17, 1.41, 0.41), (-0.62, 0.87, 0.43), 0.085) & (lab != I["hilt"])
    lab[sheath] = I["root"]
    # So does the heel of the hand at his mouth; the face looks the other way.
    palm = near((0.14, 2.52, 0.24), (0.16, 2.64, 0.22), 0.11) & (lab == I["head"]) & (vn[:, 0] < 0.1) & (x > 0.06) & (x + z > 0.3)
    lab[palm] = I["lowerR"]
    print("  palm", palm.sum(), v[palm].min(0) if palm.any() else 0, v[palm].max(0) if palm.any() else 0)
    print("  scabbard", sheath.sum())
    return lab


def blade(hand, way, flat, bone):
    """A sword drawn with a few numbers: pommel, grip, guard, and a blade with a ridge."""
    hand, way, flat = (np.array(a, float) for a in (hand, way, flat))
    way /= np.linalg.norm(way)
    flat = np.cross(way, flat)
    flat /= np.linalg.norm(flat)  # the way the edges point
    side = np.cross(way, flat)
    steel, gold, dark = (0.8, 0.83, 0.88), (0.83, 0.62, 0.2), (0.22, 0.1, 0.06)
    parts = []

    def tube(rings, color, n):
        """rings: (along, half the width, half the thickness)"""
        q = [hand + way * a + np.cos(g) * w * flat + np.sin(g) * t * side for a, w, t in rings for g in np.arange(n) / n * 2 * np.pi]
        tri = []
        for r in range(len(rings) - 1):
            for j in range(n):
                k = (j + 1) % n
                a, b, c, d = r * n + j, r * n + k, r * n + n + k, r * n + n + j
                tri += [(a, b, c), (a, c, d)]
        q, tri = np.array(q), np.array(tri)
        p = q[tri].reshape(-1, 3)
        nr = np.cross(p[1::3] - p[::3], p[2::3] - p[::3])
        ok = np.linalg.norm(nr, axis=1) > 1e-9
        p, nr = p.reshape(-1, 3, 3)[ok].reshape(-1, 3), nr[ok]
        nr = np.repeat(nr / np.linalg.norm(nr, axis=1, keepdims=True), 3, 0)
        parts.append((p, nr, np.zeros((len(p), 2)), np.tile([*color, 0.0], (len(p), 1)), np.arange(len(p)).reshape(-1, 3), bone))

    ball = lambda at, r, n=5: [(at - r * np.cos(g), r * np.sin(g), r * np.sin(g)) for g in np.linspace(0, np.pi, n + 1)]
    tube(ball(-0.15, 0.043), gold, 8)
    tube([(-0.13, 0.024, 0.024), (0, 0.03, 0.027), (0.1, 0.026, 0.024)], dark, 8)
    tube([(0.09, 0, 0), (0.09, 0.14, 0.03), (0.105, 0.155, 0.034), (0.125, 0.14, 0.03), (0.125, 0, 0)], gold, 8)
    tube([(0.12, 0.052, 0.015), (0.6, 0.048, 0.014), (0.98, 0.04, 0.011), (1.16, 0, 0)], steel, 4)
    return parts


piece_of = np.array([1 if b == "hilt" else 0 for b in B])
body = ["root", "thighR", "shinR", "thighL", "shinL", "upperR", "lowerR", "upperL", "lowerL"]
apart = [(c, b) for c in ("cape1", "cape2") for b in body] + [("cape2", "chest")]
apart += [(a, b) for a in ("lowerR", "lowerL") for b in ("head", "chest", "root")] + [("lowerR", "lowerL"), ("upperR", "head"), ("upperL", "head"), ("shinR", "shinL")]
apart = [(I[a], I[b]) for a, b in apart]
soft = dict(root=0.12, chest=0.12, head=0.06, upperR=0.08, lowerR=0.06, sword=0.01, upperL=0.07, lowerL=0.05, thighR=0.12, shinR=0.07, thighL=0.12, shinL=0.07, cape1=0.2, cape2=0.2, hilt=0.01)


def tint(P, N, C, J, paint):
    """What his hand and the hilt had covered: the beard goes on, and the belt is leather."""
    step = lambda a, b, q: np.clip((q - a) / (b - a), 0, 1)
    grain = 0.72 + 0.56 * np.abs(np.sin(P @ np.array((91.0, 37.0, 53.0)) * 2.3) * np.cos(P @ np.array((17.0, 71.0, 29.0)) * 3.1))[:, None]
    u, w = (P[:, 0] + P[:, 2]) * 0.707, (P[:, 0] - P[:, 2]) * 0.707
    grey = step(0.2, 0.12, paint.max(1) - paint.min(1))
    beard = (J == I["head"]) * grey * step(0.1, 0.07, w) * step(-0.1, -0.06, w) * step(0.04, 0.09, u) * step(2.65, 2.62, P[:, 1]) * step(2.44, 2.47, P[:, 1])
    belt = (J == I["root"]) * step(0.125, 0.1, segd(P, GUARD, POMMEL)) * step(0.27, 0.32, P[:, 2])
    for much, color in ((beard, (0.2, 0.115, 0.075)), (belt, (0.16, 0.09, 0.07))):
        k = np.where(much > 0)[0]
        h = much[k][:, None]
        C[k, :3] = paint[k] * (1 - h) + np.array(color) * grain[k] * h
        C[k, 3] = 0


extra = blade((0.14, 2.62, 0.34), (0.86, 0.12, -0.5), (0, 1, 0), I["sword"])
