"""Gives a figure bones: finds its parts, cuts apart what only touches, closes the holes,
and works out how much every corner follows each bone."""

import os
import glb
import numpy as np
import heapq
import json
from scipy.sparse import coo_matrix, diags, identity
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import dijkstra

WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../web/figures")


def segd(P, a, b):
    a = np.array(a, float)
    d = np.array(b, float) - a
    t = np.clip((P - a) @ d / (d @ d + 1e-12), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * d, axis=1)


def edges(f):
    e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    return e


def fnormal(v, f):
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def segment(v, f, vn, seeds):
    """Grows the sure places over the skin; creases are hard to cross."""
    e = edges(f)
    e = np.unique(np.sort(e, 1), axis=0)
    d = v[e[:, 1]] - v[e[:, 0]]
    l = np.linalg.norm(d, axis=1) + 1e-9
    conc = np.clip(((vn[e[:, 0]] - vn[e[:, 1]]) * d).sum(1) / l, 0, 2)  # normals lean towards each other
    w = l * (1 + 25 * conc**1.2)
    g = coo_matrix((w, (e[:, 0], e[:, 1])), (len(v),) * 2).tocsr()
    lab = np.full(len(v), -1)
    best = np.full(len(v), np.inf)
    for k, s in seeds.items():
        i = np.where(s)[0]
        if not len(i):
            print("no seeds", k)
            continue
        D = dijkstra(g, directed=False, indices=i, min_only=True)
        o = D < best
        best[o] = D[o]
        lab[o] = k
    # Crumbs that hang on nothing go with what is nearest.
    lost = lab < 0
    if lost.any():
        from scipy.spatial import cKDTree

        lab[lost] = lab[~lost][cKDTree(v[~lost]).query(v[lost])[1]]
    return lab


def smooth_labels(f, lab, n, times=3):
    e = edges(f)
    for _ in range(times):
        H = np.zeros((len(lab), n))
        np.add.at(H, (e[:, 0], lab[e[:, 1]]), 1)
        np.add.at(H, (e[:, 1], lab[e[:, 0]]), 1)
        H[np.arange(len(lab)), lab] += 2.1
        lab = H.argmax(1)
    return lab


def fnv(v, f):
    n = np.zeros_like(v)
    g = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3):
        np.add.at(n, f[:, i], g)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)


def comps(n, f):
    from scipy.sparse.csgraph import connected_components

    e = edges(f)
    return connected_components(coo_matrix((np.ones(len(e)), e.T), (n, n)), directed=False)[1]


def tidy(f, lab, piece_of, least=250):
    """Crumbs of a piece go to what is around them."""
    for _ in range(4):
        p = piece_of[lab]
        e = edges(f)
        same = p[e[:, 0]] == p[e[:, 1]]
        from scipy.sparse.csgraph import connected_components

        c = connected_components(coo_matrix((np.ones(same.sum()), e[same].T), (len(lab),) * 2), directed=False)[1]
        n = np.bincount(c)
        small = n[c] < least
        x = np.where(~same & small[e[:, 0]])[0]
        done = False
        for i in x[::-1]:
            lab[e[i, 0]] = lab[e[i, 1]]
            done = True
        x = np.where(~same & small[e[:, 1]])[0]
        for i in x:
            lab[e[i, 1]] = lab[e[i, 0]]
            done = True
        if not done:
            break
    return lab


def islands(f, lab, least=60):
    """Small spots of one part in the middle of another belong to that other one."""
    from scipy.sparse.csgraph import connected_components

    if SPLINTERS:
        return lab
    e = edges(f)
    for _ in range(5):
        same = lab[e[:, 0]] == lab[e[:, 1]]
        c = connected_components(coo_matrix((np.ones(same.sum()), e[same].T), (len(lab),) * 2), directed=False)[1]
        small = np.bincount(c)[c] < least
        x = e[~same & small[e[:, 0]]]
        x = x[~small[x[:, 1]]]
        if not len(x):
            break
        lab[x[:, 0]] = lab[x[:, 1]]
    return lab


def limb_of(name):
    """Which limb a bone belongs to; the trunk is ""."""
    for kind, limb in (("upper", "arm"), ("lower", "arm"), ("thigh", "leg"), ("shin", "leg")):
        if name.startswith(kind):
            return limb + name[len(kind):]
    return "cape" + name[5:] if name[:4] == "cape" else ""


def by_limb(loop, limb):
    """Cuts the rim of a hole into one rim for each limb and one for the trunk, so that no
    skin is spanned from an arm to a leg. Neighbours share the corners where they meet."""
    loop = list(loop)
    rims = []
    while True:
        n = len(loop)
        ends = [k for k in range(n) if limb[loop[k]] != limb[loop[k - 1]]]
        runs = [(a, (b - a) % n) for a, b in zip(ends, ends[1:] + ends[:1]) if limb[loop[a]]]
        if len(ends) < 2 or not runs:
            break
        a, size = min(runs, key=lambda r: r[1])
        run = [loop[(a + k) % n] for k in range(-1, size + 1)]
        if len(set(run)) > 2:
            rims.append(list(dict.fromkeys(run)))
        loop = [loop[(a + size + k) % n] for k in range(n - size)]
        if len(loop) < 3:
            break
    if len(set(loop)) > 2:
        rims.append(list(dict.fromkeys(loop)))
    return rims


def loops(f):
    """Borders of a mesh with consistent faces, as closed rings of corners."""
    e = edges(f)
    s = {(a, b) for a, b in e.tolist()}
    nxt = {}
    for a, b in s:
        if (b, a) not in s:
            nxt.setdefault(b, []).append(a)
    out = []
    while nxt:
        a = next(iter(nxt))
        path = [a]
        while True:
            c = nxt.get(path[-1])
            if not c:
                if len(path) > 2:
                    print("  lost border of", len(path))
                break
            b = c.pop()
            if not c:
                del nxt[path[-1]]
            if b in path:
                k = path.index(b)
                out.append(path[k:])
                path = path[: k + 1]
            else:
                path.append(b)
            if len(path) == 1 and path[0] not in nxt:
                break

    return [l for l in out if len(l) > 2]


def lips(l, of):
    """A cut that ends within a skin is one ring, down one lip and up the other. Each lip
    gets a cap of its own, or the limb behind it would stand open."""
    n, o = len(l), of[l]
    where = {}
    for i, k in enumerate(o.tolist()):
        where.setdefault(k, []).append(i)
    pairs = [w for w in where.values() if len(w) == 2]
    if n < 24 or len(pairs) * 2 < n * 0.7:
        return [l]
    turn, much = np.unique([sum(w) % n for w in pairs], return_counts=True)
    if much.max() < len(pairs) * 0.6:
        return [l]
    a = int(turn[much.argmax()]) // 2
    b = a + n // 2
    ring = np.r_[l, l]
    print("  two lips of", n // 2)
    return [ring[a : b + 1], ring[b : a + n + 1]]


def span(q):
    """The smallest skin over a ring of corners."""
    n = len(q)
    D = np.zeros((n, n))
    K = np.zeros((n, n), int)
    for g in range(2, n):
        for i in range(n - g):
            j = i + g
            k = np.arange(i + 1, j)
            c = D[i, k] + D[k, j] + np.linalg.norm(np.cross(q[k] - q[i], q[j] - q[i]), axis=1)
            b = c.argmin()
            D[i, j] = c[b]
            K[i, j] = k[b]
    out = []
    st = [(0, n - 1)]
    while st:
        i, j = st.pop()
        if j - i < 2:
            continue
        k = K[i, j]
        out.append((i, k, j))
        st += [(i, k), (k, j)]
    return np.array(out)


def sink(q, T, inside, most=0.055):
    """Splits a cap finely and draws it under the skin of the whole figure."""
    q = list(q)
    n0 = len(q)
    T = [tuple(t) for t in T]
    ring = {frozenset((i, (i + 1) % n0)) for i in range(n0)}
    for _ in range(24):
        E = {}
        for k, t in enumerate(T):
            for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
                E.setdefault(frozenset((a, b)), []).append(k)
        c = [(np.linalg.norm(q[min(e)] - q[max(e)]), e) for e, k in E.items() if e not in ring and len(k) == 2]
        c = [x for x in c if x[0] > most]
        if not c:
            break
        c.sort(key=lambda x: -x[0])
        gone = set()
        new = []
        for _, e in c:
            if any(k in gone for k in E[e]):
                continue
            a, b = tuple(e)
            m = len(q)
            q.append((q[a] + q[b]) / 2)
            for k in E[e]:
                gone.add(k)
                t = T[k]
                new += [tuple(m if x == a else x for x in t), tuple(m if x == b else x for x in t)]
        T = [t for k, t in enumerate(T) if k not in gone] + new
    q = np.array(q)
    T = np.array(T)
    if len(q) > n0:
        e = np.unique(np.sort(edges(T), 1), axis=0)
        for r in range(40):
            A = np.zeros_like(q)
            d = np.zeros(len(q))
            np.add.at(A, e[:, 0], q[e[:, 1]])
            np.add.at(A, e[:, 1], q[e[:, 0]])
            np.add.at(d, e.ravel(), 1)
            q[n0:] = inside((A / d[:, None])[n0:])
    return q, T


def paint_of(m, name):
    """What colour every corner really shows."""
    from PIL import Image

    own = f"{WEB}/moving/{name}.webp"
    im = np.asarray(Image.open(own if os.path.exists(own) else f"{WEB}/{name}.webp").convert("RGB")).astype(float) / 255
    h, w, _ = im.shape
    u = m["U"]
    t = im[np.clip((u[:, 1] * h).astype(int), 0, h - 1), np.clip((u[:, 0] * w).astype(int), 0, w - 1)]
    a = np.clip((m["C"][:, 3:] - 0.1) / 0.7, 0, 1)
    a = a * a * (3 - 2 * a)
    return m["C"][:, :3] * (1 - a) + t * a


SPLINTERS = False  # whether a weapon is made of tiny pieces, which then stay as they are


def color_of(m, ix, name):
    """The same for the corners of the welded skin."""
    col = np.zeros((ix.max() + 1, 3))
    np.add.at(col, ix, paint_of(m, name))
    return col / np.bincount(ix)[:, None]


def split(q, T, most):
    """Splits a skin until no inner edge is longer than `most`; its rim stays."""
    q, T = list(q), [tuple(t) for t in T]
    n0 = len(q)
    ring = {frozenset((i, (i + 1) % n0)) for i in range(n0)}
    for _ in range(24):
        E = {}
        for k, t in enumerate(T):
            for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
                E.setdefault(frozenset((a, b)), []).append(k)
        c = [(np.linalg.norm(q[min(e)] - q[max(e)]), e) for e, k in E.items() if e not in ring and len(k) == 2]
        c = sorted((x for x in c if x[0] > most), key=lambda x: -x[0])
        if not c:
            break
        gone, new = set(), []
        for _, e in c:
            if any(k in gone for k in E[e]):
                continue
            a, b = tuple(e)
            m = len(q)
            q.append((q[a] + q[b]) / 2)
            for k in E[e]:
                gone.add(k)
                t = T[k]
                new += [tuple(m if x == a else x for x in t), tuple(m if x == b else x for x in t)]
        T = [t for k, t in enumerate(T) if k not in gone] + new
    return np.array(q), np.array(T)


def umbrella(n, T, p=None):
    """How far every corner is from the middle of its neighbours, as a matrix."""
    e = np.unique(np.sort(edges(T), 1), axis=0)
    w = np.ones(len(e)) if p is None else 1 / (np.linalg.norm(p[e[:, 0]] - p[e[:, 1]], axis=1) + 0.003)
    A = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr()
    s = np.asarray(A.sum(1)).ravel()
    return identity(n, format="csr") - diags(1 / np.maximum(s, 1e-9)) @ A


def swell(l, wv, wf, inside, most=0.035):
    """Closes a hole so that the skin around it goes on without a bend. Answers the corners
    of the cap (first those of the ring `l`), its triangles and the normals of all of them."""
    q, T = split(wv[l], span(wv[l]), most)
    n0 = len(l)
    # The skin around it, three rings wide.
    ring = np.zeros(len(wv), bool)
    ring[l] = True
    for _ in range(3):
        near = wf[ring[wf].any(1)]
        ring[near.ravel()] = True
    rest = np.setdiff1d(np.unique(near), l)
    place = np.full(len(wv), -1)
    place[l] = np.arange(n0)
    place[rest] = len(q) + np.arange(len(rest))
    p = np.concatenate([q, wv[rest]])
    all_ = np.concatenate([T, place[near]])
    free = np.arange(n0, len(q))
    if len(free):
        stay = np.setdiff1d(np.arange(len(p)), free)
        L = umbrella(len(p), T, None).tocsr()
        p[free] = splu(L[free][:, free].tocsc()).solve(-(L[free][:, stay] @ p[stay]))
        flat, far = p[free].copy(), 0.8 * np.linalg.norm(p[:n0] - p[:n0].mean(0), axis=1).mean()
        for _ in range(3):
            L = umbrella(len(p), all_, p).tocsr()
            M = (L.T @ L).tocsr()
            p[free] = splu((M[free][:, free] + identity(len(free)) * 1e-9).tocsc()).solve(-(M[free][:, stay] @ p[stay]))
            # A ragged rim must not throw up a spike.
            off = p[free] - flat
            size = np.linalg.norm(off, axis=1, keepdims=True)
            p[free] = flat + off * np.minimum(1, far / np.maximum(size, 1e-9))
            # Never out of the skin that the figure had.
            p[free] = inside(p[free], 0.004)
    return p[: len(q)], T, fnv(p, all_)[: len(q)]


def groups(f, lab, n, piece_of, apart):
    """For every corner of every face the part of the skin it stays with: at a corner where
    faces of bones meet that are kept apart, each side gets a corner of its own."""
    near = piece_of[:, None] == piece_of[None]
    for a, b in apart:
        near[a, b] = near[b, a] = False
    cnt = np.stack([(lab[f] == k).sum(1) for k in range(n)], 1)
    fl = cnt.argmax(1)
    of = {}
    for c, k in zip(f.ravel().tolist(), np.repeat(fl, 3).tolist()):
        d = of.setdefault(c, {})
        d[k] = d.get(k, 0) + 1
    name = {}
    for c, d in of.items():
        todo = sorted(d, key=lambda k: -d[k])
        while todo:
            group = [todo.pop(0)]
            for a in group:
                for b in [b for b in todo if near[a, b]]:
                    group.append(b)
                    todo.remove(b)
            keep = lab[c] if lab[c] in group else group[0]
            for k in group:
                name[c, k] = keep
    return np.array([name[c, k] for c, k in zip(f.ravel().tolist(), np.repeat(fl, 3).tolist())]).reshape(-1, 3)


def build(m, f, F0, ix, v, lab, B, I, piece_of, soft, tint=None, extra=None, E=None, trim=None, apart=None):
    """Cuts the pieces apart, closes the holes, and spreads the hold of the bones. `apart`
    are pairs of bones of one piece whose skins only touch, such as two shins."""
    vp = piece_of[lab]
    cnt = np.stack([(vp[f] == p).sum(1) for p in range(piece_of.max() + 1)], 1)
    fp = cnt.argmax(1)
    P, N, U, C = m["P"], m["N"], m["U"], m["C"]
    side = fp[:, None] if apart is None else groups(f, lab, len(B), piece_of, apart)
    key = ix[F0] * 64 + side
    ck = F0 * 64 + side  # welded, and painted corners
    wk, wi = np.unique(key, return_inverse=True)
    wf = wi.reshape(-1, 3)
    wv = v[wk // 64]
    wp = wk % 64
    cc_ = comps(len(wk), wf)
    big = np.bincount(cc_)[cc_] >= 60
    # What was a small thing of its own before the cuts is meant to be there.
    was = comps(len(v), f)[wk // 64]
    big |= (np.bincount(comps(len(v), f))[was] < 400) & (np.bincount(cc_)[cc_] >= 12)
    keep = big[wf].all(1) | (SPLINTERS & (fp > 0))
    print("  crumbs", (~keep).sum())
    wf = wf[keep]
    F0 = F0[keep]
    fp = fp[keep]
    ck = ck[keep]
    wl = lab[wk // 64].copy()
    # A corner that lies in a foreign piece takes the label of its nearest in its own.
    from scipy.spatial import cKDTree

    if apart is not None:
        wl = wp.copy()
    for p in range(piece_of.max() + 1 if apart is None else 0):
        bad = (wp == p) & (piece_of[wl] != p)
        good = (wp == p) & (piece_of[wl] == p)
        if bad.any():
            wl[bad] = wl[good][cKDTree(wv[good]).query(wv[bad])[1]]
    uk, ui = np.unique(ck, return_inverse=True)
    cf = ui.reshape(-1, 3)
    src = uk // 64
    P2, N2, U2, C2 = P[src], N[src].copy(), U[src], C[src].copy()
    c2w = np.zeros(len(uk), int)
    c2w[cf.ravel()] = wf.ravel()
    # caps
    tree = cKDTree(v)
    vn = fnv(v, f)

    def inside(p, deep=0.03):
        d, j = tree.query(p, k=6)
        out = ((p[:, None] - v[j]) * vn[j]).sum(2).mean(1)
        return p - vn[j].mean(1) * np.clip(out + deep, 0, None)[:, None] * 0.7

    caps = 0
    aP, aN, aU, aC, aF, aW = [], [], [], [], [], []
    n = len(P2)
    w_of = []
    cv = []
    cfw = []
    first = np.zeros(len(wv), int)
    first[c2w] = np.arange(len(uk))
    if apart is not None:
        # The cut is a smooth line, not the teeth of the triangles.
        rims = [np.array(l) for l in loops(wf)]
        for _ in range(12):
            for l in rims:
                if len(l) > 7:
                    wv[l] = wv[l] / 2 + (wv[np.roll(l, 1)] + wv[np.roll(l, -1)]) / 4
        P2 = wv[c2w]
        # A hole that runs along an arm, the coat and a leg is closed for each by itself.
        limb = np.array([limb_of(b) for b in B])[wl]
        rims = [np.array(rim) for l in rims for half in lips(l, wk // 64) for rim in by_limb(half, limb)]
        for l in rims:
            caps += 1
            base = n + sum(len(a) for a in aP)
            q, T, nr = swell(l, wv, wf, inside)
            L0 = len(l)
            near = cKDTree(q[:L0]).query(q)[1]
            # Its colour is that of the lit skin around; the paint of the seam is all shadow.
            here = np.isin(c2w, np.where(cKDTree(wv[l]).query(wv)[0] < 0.13)[0])
            mine = np.isin(wl[c2w], np.unique(wl[l]))
            far = cKDTree(wv[l]).query(P2)[0]
            ok = np.where(here & mine & (far > 0.03))[0]
            light = E[src].max(1)
            if len(ok) > 8 and L0 > 12:
                ok = ok[light[ok] >= np.percentile(light[ok], 50)]
                tone = lambda at: E[src][ok][cKDTree(P2[ok]).query(at, k=min(40, len(ok)))[1]].mean(1)
                cc = tone(q)
                k = np.where(mine & (far < 0.035))[0]
                h = np.clip(1.25 - far[k] / 0.035, 0, 1)[:, None]
                C2[k, :3] = E[src][k] * (1 - h) + tone(P2[k]) * h
                C2[k, 3] *= 1 - h[:, 0]
            else:
                cc = E[src[first[l]]][near] * 0.9
            # Skin and cap meet without a crease.
            rim = np.full(len(wv), -1)
            rim[l] = np.arange(L0)
            k = np.where(rim[c2w] >= 0)[0]
            if not (piece_of[wl[l]] > 0).any():
                N2[k] = nr[rim[c2w[k]]]
            aP.append(q)
            aN.append(nr)
            aC.append(np.concatenate([cc, np.zeros((len(cc), 1))], 1))
            aU.append(np.tile(U2[first[l[0]]], (len(q), 1)))  # one place, or the painting gives it wrinkles
            aF.append(T + base)
            w_of.append((l[near], 1))
            if np.linalg.norm(wv[l] - wv[l].mean(0), axis=1).mean() > 0.12:
                print("  big cap:", B[np.bincount(wl[l]).argmax()], len(l), "corners at", wv[l].mean(0).round(2))
    for p in range(piece_of.max() + 1 if apart is None else 0):
        for l in loops(wf[fp == p]):
            l = np.array(l)
            q = wv[l]
            c = q.mean(0)
            r = np.linalg.norm(q - c, axis=1).mean()
            caps += 1
            base = n + sum(len(a) for a in aP)
            T = span(q)
            L0 = len(l)
            q, T = sink(q, T, inside)
            near = cKDTree(q[:L0]).query(q)[1]
            l = l[near]
            cc = E[src[first[l]]].copy() * 0.8
            cc = np.concatenate([cc, np.zeros((len(l), 1))], 1)
            nr = np.zeros_like(q)
            g = np.cross(q[T[:, 1]] - q[T[:, 0]], q[T[:, 2]] - q[T[:, 0]])
            for i in range(3):
                np.add.at(nr, T[:, i], g)
            nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-9
            aP.append(q)
            aN.append(nr)
            aC.append(cc)
            aU.append(U2[first[l]])
            aF.append(T + base)
            w_of.append((l, 1))
            if r > 0.12:
                print("  big cap piece", p, "corners", len(l), "at", c.round(2), "radius", round(r, 2))
    print("  caps", caps)
    # --- weights ---
    nb = len(B)
    H = np.zeros((len(wv), nb))
    H[np.arange(len(wv)), wl] = 1
    ar = np.zeros(len(wv))
    tri = np.linalg.norm(np.cross(wv[wf[:, 1]] - wv[wf[:, 0]], wv[wf[:, 2]] - wv[wf[:, 0]]), axis=1) / 6
    np.add.at(ar, wf.ravel(), np.repeat(tri, 3))
    e = np.unique(np.sort(edges(wf), 1), axis=0)
    s = np.array([soft.get(b, 0.01) for b in B])[wl]
    t = np.minimum(s[e[:, 0]], s[e[:, 1]]) ** 2 / 2
    n_ = len(wv)
    W = coo_matrix((np.r_[t, t], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n_, n_)).tocsr()
    Lp = diags(np.asarray(W.sum(1)).ravel()) - W
    A = (diags(ar + 1e-9) + Lp).tocsc()
    X = splu(A).solve(H * (ar + 1e-9)[:, None])
    X = splu(A).solve(X * (ar + 1e-9)[:, None])
    X[X < 0.015] = 0
    o = np.argsort(-X, 1)[:, :4]
    w = np.take_along_axis(X, o, 1)
    w /= w.sum(1, keepdims=True)
    J = o[c2w]
    WW = w[c2w]
    cj = [J]
    cw = [WW]
    for l, r in w_of:
        big = X[l].mean(0)
        k = np.argsort(-big)[:4]
        bw = big[k] / big[k].sum()
        jl, wl_ = o[l], w[l]
        for q in range(r):
            cj.append(jl if q == 0 else np.tile(k, (len(l), 1)))
            cw.append(wl_ if q == 0 else np.tile(bw, (len(l), 1)))
        pass
    out = [np.concatenate([a, *b]) for a, b in ((P2, aP), (N2, aN), (U2, aU), (C2, aC))]
    FF = np.concatenate([cf, *aF])
    J = np.concatenate(cj)
    WW = np.concatenate(cw)
    if trim:
        trim(out[0], J[:, 0])
    # Where the painting shows, the corner's own colour is white, and that white would shine
    # through as a pale line at the edge of the painting. It gets the painting's colour.
    shown = np.concatenate([E[src], *[c[:, :3] for c in aC]])
    front = out[3][:, 3] > 0.5
    out[3][front, :3] = shown[front]
    if tint is not None:
        tint(out[0], out[1], out[3], J[:, 0], shown)
    for p, nr, u, c, ff, bone in extra or []:
        b = len(out[0])
        out = [np.concatenate([a, z]) for a, z in zip(out, (p, nr, u, c))]
        FF = np.concatenate([FF, ff + b])
        J = np.concatenate([J, np.outer(np.broadcast_to(bone, len(p)), [1, 0, 0, 0])])
        WW = np.concatenate([WW, np.tile([1.0, 0, 0, 0], (len(p), 1))])
    q = np.floor(WW * 255 + 0.5).astype(int)
    q[:, 0] += 255 - q.sum(1)
    J = np.where(q > 0, J, 0)
    return out, FF, J.astype("u1"), q.astype("u1")


def rod(a, b, r, color, bone, uv=(0, 0), n=14):
    a, b = np.array(a, float), np.array(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    s = np.cross(d, [0, 0, 1.0])
    s /= np.linalg.norm(s)
    t = np.cross(d, s)
    g = np.arange(n) / n * 2 * np.pi
    nr = np.cos(g)[:, None] * s + np.sin(g)[:, None] * t
    p = np.concatenate([a + nr * r, b + nr * r])
    j = np.arange(n)
    k = (j + 1) % n
    return (
        p,
        np.concatenate([nr, nr]),
        np.tile(uv, (2 * n, 1)).astype(float),
        np.tile([*color, 0.0], (2 * n, 1)),
        np.concatenate([np.stack([j, k, j + n], 1), np.stack([k, k + n, j + n], 1)]),
        bone,
    )


def tube(points, radii, colors, bones, n=12, uv=(0, 0)):
    """A bent rod: rings of corners around points. Each ring has its own bone."""
    p = np.array(points, float)
    k = len(p)
    way = np.gradient(p, axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    side = np.cross(way[0], [0.31, 0.2, 0.93])
    P, N, C = [], [], []
    g = np.arange(n) / n * 2 * np.pi
    for i in range(k):
        side = side - way[i] * (side @ way[i])
        side /= np.linalg.norm(side)
        nr = np.cos(g)[:, None] * side + np.sin(g)[:, None] * np.cross(way[i], side)
        P.append(p[i] + nr * np.broadcast_to(radii, k)[i])
        N.append(nr)
        C.append(np.tile([*np.broadcast_to(colors, (k, 3))[i], 0.0], (n, 1)))
    j = np.arange(n)
    q = (j + 1) % n
    F = [np.concatenate([np.stack([j, q, j + n], 1), np.stack([q, q + n, j + n], 1)]) + i * n for i in range(k - 1)]
    P, N, C = np.concatenate(P), np.concatenate(N), np.concatenate(C)
    return P, N, np.tile(uv, (len(P), 1)).astype(float), C, np.concatenate(F), np.repeat(np.broadcast_to(bones, k), n)


def ball(at, r, color, bone, n=16):
    """A round lump of flesh, for a joint that was never modelled."""
    a, h = np.meshgrid(np.arange(n) / n * 2 * np.pi, np.linspace(0, np.pi, n // 2 + 1))
    N = np.stack([np.sin(h) * np.cos(a), np.cos(h), np.sin(h) * np.sin(a)], -1).reshape(-1, 3)
    i, j = (q.ravel() for q in np.meshgrid(np.arange(n), np.arange(n // 2)))
    k = (i + 1) % n
    F = np.concatenate([np.stack([j * n + i, j * n + k, j * n + n + i], 1), np.stack([j * n + k, j * n + n + k, j * n + n + i], 1)])
    return np.array(at) + N * r, N, np.zeros((len(N), 2)), np.tile([*color, 0.0], (len(N), 1)), F, bone


def only(v, lab, bone, near, among=None):
    """What a bone took outside of `near` goes to the nearest of the others."""
    from scipy.spatial import cKDTree

    bad = (lab == bone) & ~near
    ok = (lab != bone) if among is None else np.isin(lab, among)
    if bad.any():
        lab[bad] = lab[ok][cKDTree(v[ok]).query(v[bad])[1]]
    return lab


def recolor(P, C, E, bad, good, dim=0.88, k=60):
    """Gives corners the usual colour of the good ones around them, instead of what was painted there."""
    from scipy.spatial import cKDTree

    if bad.any() and good.any():
        j = cKDTree(P[good]).query(P[bad], k=min(k, good.sum()))[1]
        C[bad, :3] = np.median(E[good][j], 1) * dim
        C[bad, 3] = 0
    print("  painted anew", bad.sum(), "after", good.sum())


def start(path):
    """The model with corners at the same place joined, and without empty triangles."""
    m = glb.read(path)
    v, ix = glb.weld(m["P"])
    f = ix[m["F"]]
    ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])
    vn = np.zeros_like(v)
    np.add.at(vn, ix, m["N"])
    vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9
    return m, v, ix, f[ok], m["F"][ok], vn


def touches(v, f, lab, B, on, piece_of, apart):
    """Prints where parts are grown together that do not hang on each other."""
    e = np.unique(np.sort(edges(f), 1), axis=0)
    a, b = np.sort(lab[e], 1).T
    for i, j in np.unique(np.stack([a, b], 1), axis=0):
        if i == j or on.get(B[i]) == B[j] or on.get(B[j]) == B[i] or piece_of[i] != piece_of[j] or (i, j) in apart or (j, i) in apart:
            continue
        k = (a == i) & (b == j)
        p = v[e[k]].mean(1)
        print(f"  {B[i]} touches {B[j]}: {k.sum()} at {p.mean(0).round(2)} from {p.min(0).round(2)} to {p.max(0).round(2)}")


def mend(P, C, E, bad, good, wide=0.03, k=60):
    """Paints the corners `bad` like the `good` ones around them, softly up to `wide` past
    their edge. The painting itself does not show there any more."""
    from scipy.spatial import cKDTree

    if not bad.any() or good.sum() < k:
        return
    far = cKDTree(P[bad]).query(P)[0]
    clean = good & (far > wide)
    if clean.sum() < k:
        clean = good
    todo = bad | (good & (far < wide))
    r, j = cKDTree(P[clean]).query(P[todo], k=k)
    w = 1 / (r + 0.02) ** 2
    tone = (E[clean][j] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
    h = np.clip((wide - far[todo]) / (wide * 0.6), 0, 1)[:, None]
    h = h * h * (3 - 2 * h)
    C[todo, :3] = E[todo] * (1 - h) + tone * h
    C[todo, 3] *= 1 - h[:, 0]
