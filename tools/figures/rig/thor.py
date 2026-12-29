"""Where the bones of Thor hold: sure places of every part, in the measure of the model.
The parts that touch another without being grown to it are pieces of their own."""

import sys
from rig import *

B = ["root", "chest", "head", "upperR", "lowerR", "hammer", "upperL", "lowerL", "thighR", "shinR", "thighL", "shinL", "cape1", "cape2", "collar"]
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
a1 = np.array([0.66, 0.75])
a2 = np.array([0.75, -0.66])
q = np.stack([z + 0.23, y - 2.765], 1)
block = (abs(q @ a1) < 0.2) & (abs(q @ a2) < 0.135) & (x < -0.345)
S["hammer"] = block | ((d((-0.49, 2.675, -0.12), (-0.57, 2.56, 0.09)) < 0.06) & (x < -0.4)) | ((d((-0.6, 2.45, 0.33), (-0.62, 2.41, 0.42)) < 0.045))
S["lowerR"] = (d((-0.59, 2.2, 0.03), (-0.61, 2.36, 0.14)) < 0.12) | (d((-0.61, 2.47, 0.22), (-0.62, 2.5, 0.25)) < 0.105) & ~S["hammer"]
S["upperR"] = (d((-0.36, 2.2, -0.24), (-0.5, 2.16, -0.12)) < 0.13) & (z > -0.36) & (x < -0.33) & (y < 2.34)
S["upperL"] = (d((0.32, 2.2, -0.05), (0.42, 2.05, -0.05)) < 0.1) & (z > -0.13) & (vn[:, 2] > -0.3)
S["lowerL"] = (d((0.44, 1.9, 0), (0.38, 1.7, 0.14)) < 0.075) | (d((0.36, 1.62, 0.17), (0.31, 1.45, 0.21)) < 0.06)
S["head"] = (d((0, 2.6, -0.05), (0, 2.8, -0.1)) < 0.17) | ((d((0, 2.5, 0.05), (0, 2.4, 0.17)) < 0.12) & (z > 0.12) & (y > 2.38))
S["head"] |= (x > -0.34) & (x < -0.05) & (y > 2.42) & (z > -0.12) & (y < 2.95)
S["chest"] = (np.hypot(x / 0.3, (z) / 0.24) < 1.05) & (y > 1.9) & (y < 2.28) & (z > -0.2) & (abs(x) < 0.28)
S["root"] = (np.hypot(x / 0.3, z / 0.28) < 1) & (y > 1.5) & (y < 1.8) & (z > -0.27) & (x > -0.12)
S["collar"] = (
    ((x < -0.28) & (x > -0.6) & (y > 2.42) & (z < -0.16) & ~S["hammer"])
    | ((y > 2.5) & (z < -0.33) & ~S["hammer"])
    | ((y > 2.18) & (z < -0.42))
    | ((x > 0.3) & (y > 2.42))
)
S["thighR"] = (d((-0.25, 1.6, 0.05), (-0.52, 1.4, 0.12)) < 0.2) & (x < -0.25) & (z > -0.12) & (y > 1.3)
S["shinR"] = (d((-0.47, 1.22, -0.05), (-0.42, 0.8, -0.35)) < 0.13) & (z > -0.43) & (y < 1.22) | (
    (d((-0.5, 1.31, -0.1), (-0.52, 1.2, 0.04)) < 0.13) & (z < 0.06) & (y < 1.4)
)
S["thighL"] = (d((0.03, 1.3, 0.03), (0.0, 1.0, 0.1)) < 0.15) & (y < 1.22) & (z > -0.2)
S["shinL"] = (y < 0.45) | ((d((0.0, 0.8, 0.08), (0, 0.2, 0.03)) < 0.16) & (y < 0.85) & (z > -0.2))
S["cape1"] = ((z < -0.36) & (y > 1.45) & (y < 2.0)) | ((x > 0.56) & (y > 1.45) & (y < 2.1))
S["cape2"] = (
    ((z < -0.40) & (y < 1.4) & ~S["shinR"] & (d((-0.42, 1.1, -0.3), (-0.42, 0.8, -0.35)) > 0.17)) | ((x > 0.45) & (y < 1.4)) | ((x < -0.68) & (y < 1.1))
)
S["cape1"] |= (x < -0.4) & (z < -0.335) & (y > 1.5) & (y < 2.2)
S["collar"] |= (x < -0.4) & (z < -0.335) & (y > 2.25) & (y < 2.4)
S["cape1"] |= (x > 0.4) & (z < -0.215) & (y > 1.5) & (y < 2.12)
for k in ("upperR", "upperL", "lowerL"):
    S[k] &= ~S["cape1"] & ~S["collar"]
seeds = {I[k]: s & (y > 0) for k, s in S.items()}


def fix(lab):
    # Fur and hair that only touch the hammer stay behind.
    near = (abs(q @ a1) < 0.225) & (abs(q @ a2) < 0.16) & (x < -0.335) | (d((-0.49, 2.67, -0.12), (-0.64, 2.39, 0.4)) < 0.068)
    bad = (lab == I["hammer"]) & ~near
    from scipy.spatial import cKDTree

    ok = np.isin(lab, [I["collar"], I["head"], I["lowerR"]])
    lab[bad] = lab[ok][cKDTree(v[ok]).query(v[bad])[1]]
    print("  off the hammer", bad.sum())
    return lab


piece_of = np.array([{"hammer": 2, "cape1": 1, "cape2": 1, "collar": 1}.get(b, 0) for b in B])
apart = []
soft = dict(
    root=0.16,
    chest=0.1,
    head=0.06,
    upperR=0.06,
    lowerR=0.05,
    hammer=0.01,
    upperL=0.07,
    lowerL=0.05,
    thighR=0.13,
    shinR=0.06,
    thighL=0.12,
    shinL=0.08,
    cape1=0.22,
    cape2=0.22,
    collar=0.14,
)


def trim(P, J):
    # The hammer gets clean faces and a round handle where fur stuck to it.
    k = np.where(J == I["hammer"])[0]
    p = P[k]
    g = np.array([0, 2.765, -0.23])
    r = np.stack([p[:, 2] - g[2], p[:, 1] - g[1]], 1)
    c1, c2 = r @ a1, r @ a2
    o = np.array([-0.49, 2.665, -0.12])
    dd = np.array([-0.64, 2.39, 0.4]) - o
    dd /= np.linalg.norm(dd)
    s = (p - o) @ dd
    head = c2 < 0.16
    lo, hi = np.percentile(c1[head], [4, 96])
    l2, h2 = np.percentile(c2[head], [4, 94])
    print("  hammer", lo, hi, l2, h2)
    n1, n2 = np.clip(c1, lo, hi), np.clip(c2, l2, h2)
    q2 = n1[:, None] * a1 + n2[:, None] * a2
    m_ = head & (s < 0.1)
    p[m_, 2] = q2[m_, 0] + g[2]
    p[m_, 1] = q2[m_, 1] + g[1]
    p[m_, 0] = np.clip(p[m_, 0], *np.percentile(p[m_, 0], [3, 93]))
    w = p - o - s[:, None] * dd
    h = np.linalg.norm(w, axis=1)
    far = (~m_) & (h > 0.05)
    p[far] = (o + s[:, None] * dd + w * (0.05 / h)[:, None])[far]
    P[k] = p


def tint(P, N, C, J, E):
    # The hand was painted on the cape behind it too.
    from scipy.spatial import cKDTree

    here = (
        np.isin(J, [I["cape1"], I["cape2"], I["collar"]])
        & (P[:, 0] > 0.12)
        & (P[:, 0] < 0.56)
        & (P[:, 2] < -0.03)
        & (P[:, 1] < 2.2)
        & (P[:, 1] > 1.1)
        & (N[:, 2] > -0.3)
    )
    skin = here & (E.max(1) > 0.22)
    print("  painted hand", skin.sum(), "of", here.sum())
    near = here & (cKDTree(P[skin]).query(P)[0] < 0.07)
    clean = here & ~near
    q, j = cKDTree(P[clean]).query(P[near], k=12)
    C[near, :3] = E[clean][j].mean(1)
    C[near, 3] = 0
    # The side of the arms that the cape hid has the cape's colours.
    for names, lit in ((["upperL", "lowerL"], 0.36), (["upperR"], 0.27)):
        arm = np.isin(J, [I[n] for n in names])
        dark = arm & ((E.max(1) < lit) | (E[:, 0] < E[:, 2] * 1.03))
        good = arm & ~dark & (E.max(1) > 0.5)
        T_ = cKDTree(P[arm])
        part = np.array([dark[arm][k].mean() for k in T_.query_ball_point(P[arm], 0.05)])
        k = np.where(arm)[0]
        dark[k] = part > np.where((N[k, 2] < 0.35) & (P[k, 0] > 0), 0.03, 0.22)
        g = good & ~dark
        r, j = cKDTree(P[g]).query(P[dark], k=60)
        print("  arm", names, dark.sum(), "of", arm.sum())
        C[dark, :3] = np.median(E[g][j], 1) * 0.86
        C[dark, 3] = 0
        k = np.where(arm)[0]
        # No torn line where the new skin meets the painted one.
        now = np.where(C[arm, 3:] < 0.05, C[arm, :3], E[arm])
        part = np.array([(dark[arm][n].mean(), *now[n].mean(0)) for n in cKDTree(P[arm]).query_ball_point(P[arm], 0.075)])
        seam = (part[:, 0] > 0.04) & (part[:, 0] < 0.96)
        C[k[seam], :3] = part[seam, 1:]
        C[k[seam], 3] = 0
    # Under the collar there was nothing: now there is fur, and the shade below the hair.
    red = (E[:, 0] > E[:, 1] * 1.75) | (C[:, 3] < 0.05)
    neck = red & (P[:, 1] > 2.3) & (P[:, 1] < 2.68) & (np.hypot(P[:, 0] - 0.02, P[:, 2] + 0.11) < 0.3) & (P[:, 2] < 0.1)
    for names, color in ((["collar", "cape1", "chest"], (0.17, 0.105, 0.06)), (["head"], (0.16, 0.05, 0.025))):
        k = np.where(neck & np.isin(J, [I[n] for n in names]))[0]
        C[k, :3] = np.array(color) * (0.8 + 0.4 * np.abs(np.sin(P[k] @ np.array((61.0, 83.0, 47.0)))))[:, None]
        C[k, 3] = 0
    # The coat below the arm that is lifted has no skin on it.
    k = np.where(np.isin(J, [I["chest"], I["root"]]) & (P[:, 0] < -0.12) & (P[:, 1] < 2.3) & (P[:, 1] > 1.5) & (E[:, 0] > E[:, 1] * 1.7) & (E.max(1) > 0.2))[0]
    print("  coat", len(k))
    C[k, :3] = E[k].max(1)[:, None] * np.array((0.72, 0.52, 0.36))
    C[k, 3] = 0
    k = np.where(J == I["hammer"])[0]
    p = P[k]
    top = (np.stack([p[:, 2] + 0.23, p[:, 1] - 2.765], 1) @ a2) < 0.125
    e_ = E[k]
    brown = top & ((e_[:, 0] > e_[:, 2] * 1.12) | (e_.max(1) < 0.2))
    g = top & ~brown
    j = cKDTree(p[g]).query(p[brown], k=50)[1]
    C[k[brown], :3] = np.median(e_[g][j], 1) * 0.9
    C[k[brown], 3] = 0
    print("  hammer painted", brown.sum(), g.sum())


extra = [rod((-0.555, 2.585, 0.06), (-0.625, 2.43, 0.33), 0.036, (0.35, 0.2, 0.1), I["hammer"])]
