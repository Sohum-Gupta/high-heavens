import json
import struct
import numpy as np

CT = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def read(path):
    b = open(path, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20 : 20 + n])
    bl = b[28 + n :]

    def acc(i):
        a = j["accessors"][i]
        v = j["bufferViews"][a["bufferView"]]
        t = np.dtype(CT[a["componentType"]])
        c = NC[a["type"]]
        st = v.get("byteStride") or t.itemsize * c
        o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        raw = np.lib.stride_tricks.as_strided(np.frombuffer(bl, "u1")[o:], (a["count"], t.itemsize * c), (st, 1)).copy()
        x = raw.view(t).reshape(-1, c)
        if a.get("normalized"):
            x = np.maximum(x / np.iinfo(t).max, -1)
        return x

    pr = j["meshes"][0]["primitives"][0]
    A = {k: acc(i) for k, i in pr["attributes"].items()}
    F = acc(pr["indices"]).reshape(-1, 3).astype(int)
    nd = next(x for x in j["nodes"] if "mesh" in x)
    P = A["POSITION"] * np.array(nd.get("scale", [1, 1, 1])) + np.array(nd.get("translation", [0, 0, 0]))
    N = A["NORMAL"].astype(float)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    return dict(P=P.astype(float), N=N, U=A["TEXCOORD_0"].astype(float), C=A["COLOR_0"].astype(float), F=F, A=A)


def weld(P):
    v, i = np.unique(P.round(5), axis=0, return_inverse=True)
    return v, i.ravel()


def write(path, P, N, U, C, F, extra={}):
    parts = (
        [
            ("POSITION", P.astype("<f4"), 5126, "VEC3"),
            ("NORMAL", N.astype("<f4"), 5126, "VEC3"),
            ("TEXCOORD_0", U.astype("<f4"), 5126, "VEC2"),
            ("COLOR_0", np.clip(C * 255 + 0.5, 0, 255).astype("u1"), 5121, "VEC4"),
        ]
        + [(k, a, t, "VEC4") for k, (a, t) in extra.items()]
        + [("", F.astype("<u4").reshape(-1), 5125, "SCALAR")]
    )
    blob = b""
    views = []
    ac = []
    for i, (name, a, t, k) in enumerate(parts):
        b = a.tobytes()
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(b), target=34963 if not name else 34962))
        x = dict(bufferView=i, componentType=t, count=len(a), type=k)
        if i == 0:
            x.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        if t == 5121 and name != "JOINTS_0":
            x["normalized"] = True
        ac.append(x)
        blob += b + b"\0" * (-len(b) % 4)
    j = dict(
        asset=dict(version="2.0"),
        buffers=[dict(byteLength=len(blob))],
        bufferViews=views,
        accessors=ac,
        meshes=[dict(primitives=[dict(attributes={p[0]: i for i, p in enumerate(parts) if p[0]}, indices=len(parts) - 1)])],
        nodes=[dict(mesh=0)],
        scenes=[dict(nodes=[0])],
        scene=0,
    )
    return j, blob


def save(path, j, blob):
    j = dict(j)
    j["buffers"][0]["byteLength"] = len(blob)
    s = json.dumps(j).encode()
    s += b" " * (-len(s) % 4)
    open(path, "wb").write(
        struct.pack("<III", 0x46546C67, 2, 28 + len(s) + len(blob))
        + struct.pack("<II", len(s), 0x4E4F534A)
        + s
        + struct.pack("<II", len(blob), 0x4E4942)
        + blob
    )
