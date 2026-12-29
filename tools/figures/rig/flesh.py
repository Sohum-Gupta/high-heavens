"""Like rig.build, for bodies that touch themselves: an arm that lies against the belly, a
cape grown to a shoulder. The skin is cut wherever two bones meet that are not grown
together (`grown` lists those that are), and every wound is closed on both sides."""

import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from rig import comps, edges, fnv, loops, paint_of, sink, span


def pairs(B, grown):
    """The table of bones that are one flesh, from "root-chest chest-head"."""
    I = {b: i for i, b in enumerate(B)}
    ok = np.eye(len(B), dtype=bool)
    for word in grown.split():
        a, b = word.split("-")
        ok[I[a], I[b]] = ok[I[b], I[a]] = True
    return ok


def crumbs(f, lab, ok, least=60, keep=()):
    """Specks of a bone that are cut off from the rest of it go to what is around them."""
    e = edges(f)
    for _ in range(6):
        same = lab[e[:, 0]] == lab[e[:, 1]]
        c = connected_components(coo_matrix((np.ones(same.sum()), e[same].T), (len(lab),) * 2), directed=False)[1]
        n = np.bincount(c)
        small = (n[c] < least) & ~np.isin(lab, list(keep))
        a = np.concatenate([e, e[:, ::-1]])
        a = a[small[a[:, 0]] & (c[a[:, 0]] != c[a[:, 1]]) & ~small[a[:, 1]]]
        if not len(a):
            break
        votes = np.zeros((len(n), lab.max() + 1))
        np.add.at(votes, (c[a[:, 0]], lab[a[:, 1]]), 1)
        got = votes.sum(1) > 0
        k = small & got[c]
        lab[k] = votes.argmax(1)[c[k]]
    return lab


def cut(f, face, ok, n):
    """Gives every group of faces that hangs together its own corners. Returns the new
    faces, which old corner each new one was, and the edges that were cut."""
    F = len(f)
    he = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    hf = np.tile(np.arange(F), 3)
    hc = np.concatenate([np.stack([np.full(F, a), np.full(F, b)], 1) for a, b in ((0, 1), (1, 2), (2, 0))])
    swap = he[:, 0] > he[:, 1]
    lo, hi = np.where(swap, he[:, 1], he[:, 0]), np.where(swap, he[:, 0], he[:, 1])
    cl, ch = np.where(swap, hc[:, 1], hc[:, 0]), np.where(swap, hc[:, 0], hc[:, 1])
    o = np.lexsort((hi, lo))
    same = (lo[o][1:] == lo[o][:-1]) & (hi[o][1:] == hi[o][:-1])
    a, b = o[:-1][same], o[1:][same]
    good = ok[face[hf[a]], face[hf[b]]]
    wound = np.stack([lo[a[~good]], hi[a[~good]]], 1)
    a, b = a[good], b[good]
    g = coo_matrix((np.ones(2 * len(a)), (np.r_[hf[a] * 3 + cl[a], hf[a] * 3 + ch[a]], np.r_[hf[b] * 3 + cl[b], hf[b] * 3 + ch[b]])), (3 * F,) * 2)
    c = connected_components(g, directed=False)[1]
    nf = c.reshape(-1, 3)
    old = np.zeros(c.max() + 1, int)
    old[c] = f.ravel()
    return nf, old, wound


def halves(l, old):
    """A ring that runs along both lips of a wound becomes two."""
    o = old[l]
    n = len(l)
    seen = {}
    for i, k in enumerate(o):
        seen.setdefault(k, []).append(i)
    twins = [p for p in seen.values() if len(p) == 2]
    if len(twins) < 2:
        return [l]
    # The ends of the wound are where a corner is its own twin: between the closest pair on each side.
    turn = {i: j for i, j in twins} | {j: i for i, j in twins}
    ends = []
    for i in range(n):
        for step in (1, 2):
            j = (i + step) % n
            if turn.get(i) == j:
                ends.append((i + (step == 2)) % n)
                break
    if len(ends) < 2:
        return [l]
    i, j = sorted(ends)[0], sorted(ends)[-1]
    if j - i < 2 or n - (j - i) < 2:
        return [l]
    return [l[i : j + 1], np.concatenate([l[j:], l[: i + 1]])]


def build(m, f, F0, ix, v, lab, B, ok, soft, tint=None, extra=None, E=None, trim=None, deep=0.03, even=4, dark=0.93, limbs=None):
    P, N, U, C = m["P"], m["N"], m["U"], m["C"]
    L = lab[f]
    face = np.where(L[:, 1] == L[:, 2], L[:, 1], L[:, 0])
    # A face between bones of different flesh goes with most of its corners.
    wf, old, wound = cut(f, face, ok, len(v))
    alone = comps(len(v), f)
    c = comps(len(old), wf)
    big = (np.bincount(c)[c] >= 60) | (np.bincount(alone)[alone[old]] < 60)
    keep = big[wf].all(1)
    print("  crumbs", (~keep).sum(), "wounds", len(wound))
    wf, F0, face = wf[keep], F0[keep], face[keep]
    votes = np.zeros((len(old), len(B)))
    np.add.at(votes, (wf.ravel(), np.repeat(face, 3)), 1)
    mine = votes[np.arange(len(old)), lab[old]] > 0
    wl = np.where(mine, lab[old], votes.argmax(1))
    # The lips are made even.
    w = v.copy()
    if len(wound):
        s = np.unique(wound)
        for _ in range(even):
            A, k = np.zeros_like(w), np.zeros(len(w))
            for a, b in (wound.T, wound.T[::-1]):
                np.add.at(A, a, w[b])
                np.add.at(k, a, 1)
            t = s[k[s] == 2]
            w[t] = 0.5 * w[t] + 0.5 * A[t] / 2
        far = np.linalg.norm(w - v, axis=1)
        w = v + (w - v) * np.minimum(1, 0.03 / (far + 1e-9))[:, None]
    wv = w[old]
    key = wf.astype(np.int64) * (len(P) + 1) + F0
    uk, ui = np.unique(key, return_inverse=True)
    cf = ui.reshape(-1, 3)
    c2w, src = uk // (len(P) + 1), uk % (len(P) + 1)
    P2, N2, U2, C2 = P[src] + (w - v)[ix[src]], N[src], U[src], C[src].copy()
    tree = cKDTree(v)
    vn = fnv(v, f)

    def inside(p):
        _, j = tree.query(p, k=6)
        out = ((p[:, None] - v[j]) * vn[j]).sum(2).mean(1)
        return p - vn[j].mean(1) * np.clip(out + deep, 0, None)[:, None] * 0.7

    first = np.zeros(len(old), int)
    first[c2w] = np.arange(len(uk))
    aP, aN, aU, aC, aF, hold, rims = [], [], [], [], [], [], []
    n = len(P2)
    caps = 0
    for ring in loops(wf):
        for l in halves(np.array(ring), old):
            if len(l) < 3:
                continue
            caps += 1
            q = wv[l]
            base = n + sum(len(a) for a in aP)
            r = np.linalg.norm(q - q.mean(0), axis=1).mean()
            T = span(q)
            if not len(T):
                continue
            L0 = len(l)
            q, T = sink(q, T, inside)
            l = l[cKDTree(q[:L0]).query(q)[1]]
            nr = np.zeros_like(q)
            g = np.cross(q[T[:, 1]] - q[T[:, 0]], q[T[:, 2]] - q[T[:, 0]])
            for i in range(3):
                np.add.at(nr, T[:, i], g)
            nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-9
            aP.append(q), aN.append(nr), aU.append(U2[first[l]]), aF.append(T + base), hold.append(l), rims.append(np.arange(len(l)) >= L0)
            aC.append(np.concatenate([E[src[first[l]]] * dark, np.zeros((len(l), 1))], 1))
            if r > 0.12:
                print("  big cap", B[wl[l[0]]], "corners", L0, "at", q.mean(0).round(2), "radius", round(r, 2))
    print("  caps", caps)
    nb = len(B)
    H = np.zeros((len(wv), nb))
    H[np.arange(len(wv)), wl] = 1
    ar = np.zeros(len(wv))
    tri = np.linalg.norm(np.cross(wv[wf[:, 1]] - wv[wf[:, 0]], wv[wf[:, 2]] - wv[wf[:, 0]]), axis=1) / 6
    np.add.at(ar, wf.ravel(), np.repeat(tri, 3))
    e = np.unique(np.sort(edges(wf), 1), axis=0)
    s = np.array([soft[b] for b in B])[wl]
    t = np.minimum(s[e[:, 0]], s[e[:, 1]]) ** 2 / 2
    n_ = len(wv)
    W = coo_matrix((np.r_[t, t], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n_, n_)).tocsr()
    A = (diags(ar + 1e-9) + diags(np.asarray(W.sum(1)).ravel()) - W).tocsc()
    lu = splu(A)
    X = lu.solve(lu.solve(H * (ar + 1e-9)[:, None]) * (ar + 1e-9)[:, None])
    X[X < 0.015] = 0
    o = np.argsort(-X, 1)[:, :4]
    k = np.take_along_axis(X, o, 1)
    k /= k.sum(1, keepdims=True)
    J = np.concatenate([o[c2w], *[o[l] for l in hold]])
    WW = np.concatenate([k[c2w], *[k[l] for l in hold]])
    out = [np.concatenate([a, *b]) for a, b in ((P2, aP), (N2, aN), (U2, aU), (C2, aC))]
    FF = np.concatenate([cf, *aF])
    seen = np.concatenate([E[src], *[c[:, :3] for c in aC]])
    if limbs:
        fill(out[0], out[1], np.concatenate([wl[c2w], *[wl[l] for l in hold]]), np.concatenate([np.zeros(len(P2), bool), *rims]), limbs, B, FF)
    if len(wound):
        clean_lips(out[0], out[3], np.concatenate([wl[c2w], *[wl[l] for l in hold]]), seen, len(P2), w[np.unique(wound)], dark)
    if trim:
        trim(out[0], J[:, 0])
    if tint is not None:
        tint(out[0], out[1], out[3], J[:, 0], seen)
    for p, nr, u, c, ff, bone in (extra(m, F0, face, E) if callable(extra) else extra or []):
        b = len(out[0])
        out = [np.concatenate([a, z]) for a, z in zip(out, (p, nr, u, c))]
        FF = np.concatenate([FF, ff + b])
        j, k = bone if isinstance(bone, tuple) else (np.tile([bone, 0, 0, 0], (len(p), 1)), np.tile([1.0, 0, 0, 0], (len(p), 1)))
        J = np.concatenate([J, j])
        WW = np.concatenate([WW, k])
    q = np.floor(WW * 255 + 0.5).astype(int)
    q[:, 0] += 255 - q.sum(1)
    J = np.where(q > 0, J, 0)
    return out, FF, J.astype("u1"), q.astype("u1")


def colours(m, name, n, ix):
    """The painted colour of every joined corner."""
    c, k = np.zeros((n, 3)), np.zeros(n)
    np.add.at(c, ix, paint_of(m, name))
    np.add.at(k, ix, 1)
    return c / k[:, None]


def clean_lips(P, C, bone, E, n, wound, dark, near=0.075, unlike=0.13):
    """What touched has the other's paint on it. Along a wound every bone takes the
    colour it has a little farther off, and so does the inside of the wound."""
    far = cKDTree(wound).query(P)[0]
    cap = np.arange(len(P)) >= n
    for b in np.unique(bone):
        me = bone == b
        good = me & ~cap & (far > near)
        if good.sum() < 40:
            continue
        k = np.where(me & (cap | (far < near)))[0]
        if not len(k):
            continue
        j = cKDTree(P[good]).query(P[k], k=24)[1]
        want = np.median(E[good][j], 1)
        if cap[k].any():
            j = cKDTree(P[good]).query(P[k[cap[k]]], k=30)[1]
            want[cap[k]] = E[good][j].mean(1)
        off = np.linalg.norm(E[k] - want, axis=1) > unlike
        c = cap[k]
        k2 = k[c | off]
        E[k2] = want[c | off] * np.where(c[c | off], dark, 1)[:, None]
        C[k2, :3] = E[k2]
        C[k2, 3] = 0


def only(P, C, J, E, bones, right, k=20, here=None):
    """Corners of these bones whose colour is not `right` take that of the nearest that is."""
    me = np.isin(J, bones)
    if here is not None:
        me &= here
    ok = me & right(E)
    bad = np.where(me & ~right(E))[0]
    if not len(bad) or ok.sum() < k:
        return
    want = np.median(E[ok][cKDTree(P[ok]).query(P[bad], k=k)[1]], 1)
    C[bad, :3] = E[bad] = want
    C[bad, 3] = 0


def axis_of(P, line):
    """How far points are from a line of (x, y, z, radius) places, the nearest point on it, and the radius there."""
    line = np.array(line, float)
    best = np.full(len(P), np.inf)
    foot, wide = np.zeros((len(P), 3)), np.zeros(len(P))
    for a, b in zip(line[:-1], line[1:]):
        d = b[:3] - a[:3]
        t = np.clip((P - a[:3]) @ d / (d @ d), 0, 1)
        q = a[:3] + t[:, None] * d
        h = np.linalg.norm(P - q, axis=1)
        k = h < best
        best[k], foot[k], wide[k] = h[k], q[k], (a[3] + t * (b[3] - a[3]))[k]
    return best, foot, wide


def fill(P, N, bone, inner, limbs, B, F):
    """The inside of a wound on a limb is made as round as the limb is there."""
    for name, line in limbs.items():
        k = np.where(inner & (bone == B.index(name)))[0]
        if not len(k):
            continue
        if callable(line):
            P[k] = line(P[k])
            continue
        h, foot, wide = axis_of(P[k], line)
        out = (P[k] - foot) / (h[:, None] + 1e-6)
        P[k] = np.where((h < wide)[:, None], foot + out * wide[:, None], P[k])
    n = np.zeros_like(P)
    g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for i in range(3):
        np.add.at(n, F[:, i], g)
    k = inner
    N[k] = n[k] / (np.linalg.norm(n[k], axis=1, keepdims=True) + 1e-9)


def within(v, lab, I, limbs, more=1.35):
    """What a limb got that lies far from it goes to what is next to it."""
    for name, line in limbs.items():
        if callable(line):
            continue
        h, _, wide = axis_of(v, line)
        bad = (lab == I[name]) & (h > wide * more)
        rest = lab != I[name]
        if bad.any():
            lab[bad] = lab[rest][cKDTree(v[rest]).query(v[bad])[1]]
    return lab


def copied(m, F0, face, E, bone, turn, sure=None):
    """The faces of a bone once more, somewhere else: `turn` moves places, or directions if told so."""
    k = face == bone
    if sure is not None:
        k = k & sure(m["P"][F0].mean(1))
    u, i = np.unique(F0[k], return_inverse=True)
    return (turn(m["P"][u], True), turn(m["N"][u], False), m["U"][u], m["C"][u], i.reshape(-1, 3), bone)


def trunk(rings, low, high, paint, n=40):
    """A body where there was none, behind something that hid it. `rings` are (y, x, z,
    half width, half depth, how much of it is the higher bone's), from below."""
    rings = np.array(rings, float)
    y = np.linspace(rings[0, 0], rings[-1, 0], 24)
    r = np.stack([np.interp(y, rings[:, 0], rings[:, k]) for k in range(6)], 1)
    a = np.arange(n) / n * 2 * np.pi
    P = np.stack([r[:, 1:2] + r[:, 3:4] * np.sin(a), np.repeat(r[:, :1], n, 1), r[:, 2:3] + r[:, 4:5] * np.cos(a)], 2).reshape(-1, 3)
    N = np.stack([np.tile(np.sin(a), 24) / np.repeat(r[:, 3], n), 0 * P[:, 0], np.tile(np.cos(a), 24) / np.repeat(r[:, 4], n)], 1)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    i, j = np.meshgrid(np.arange(23), np.arange(n), indexing="ij")
    p, q = (i * n + j).ravel(), (i * n + (j + 1) % n).ravel()
    F = np.concatenate([np.stack([p, q, q + n], 1), np.stack([p, q + n, p + n], 1)])
    w = np.repeat(r[:, 5], n)
    J = np.tile([high, low, 0, 0], (len(P), 1))
    return P, N, np.zeros((len(P), 2)), np.concatenate([paint(P), np.zeros((len(P), 1))], 1), F, (J, np.stack([w, 1 - w, 0 * w, 0 * w], 1))


def sleeve(line, color, bone, n=18):
    """A round piece of limb along a line of (x, y, z, radius) places, closed at both ends:
    for an elbow or a wrist that was hidden in what the limb lay on."""
    line = np.array(line, float)
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line[:, :3], axis=0), axis=1))]
    s = np.linspace(0, along[-1], 14)
    q = np.stack([np.interp(s, along, line[:, k]) for k in range(4)], 1)
    way = np.gradient(q[:, :3], axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    a = np.sin(np.radians([90, 72, 54, 36, 18]))
    b = np.cos(np.radians([90, 72, 54, 36, 18]))
    rings = [(q[0, :3] - way[0] * q[0, 3] * u, q[0, 3] * w + 1e-4, way[0]) for u, w in zip(a, b)]
    rings += [(p[:3], p[3], d) for p, d in zip(q, way)]
    rings += [(q[-1, :3] + way[-1] * q[-1, 3] * u, q[-1, 3] * w + 1e-4, way[-1]) for u, w in zip(a[::-1], b[::-1])]
    up = np.array([0.0, 0, 1]) if abs(way[0][2]) < 0.8 else np.array([1.0, 0, 0])
    g = np.arange(n) / n * 2 * np.pi
    P = []
    for c, r, d in rings:
        i = np.cross(d, up)
        i /= np.linalg.norm(i)
        j = np.cross(d, i)
        P.append(c + r * (np.cos(g)[:, None] * i + np.sin(g)[:, None] * j))
    k = len(rings)
    i, j = np.meshgrid(np.arange(k - 1), np.arange(n), indexing="ij")
    p, o = (i * n + j).ravel(), (i * n + (j + 1) % n).ravel()
    F = np.concatenate([np.stack([p, o, o + n], 1), np.stack([p, o + n, p + n], 1)])
    P = np.concatenate(P)
    return P, fnv(P, F), np.zeros((len(P), 2)), np.tile([*color, 0.0], (len(P), 1)), F, bone
