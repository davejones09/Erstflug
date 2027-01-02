#!/usr/bin/env python3
"""Bereitet ein GLB (z. B. von Meshy) fürs Spiel vor: dreht die Front nach +x, rechnet in Meter um,
stellt es auf den Boden, trennt Räder als eigene Knoten ab und verkleinert die Texturen.
Aufruf: modell.py ein.glb aus.glb --laenge 3.6 --heck 1.3 --raeder 376
--front x, wenn das Modell schon nach +x schaut. --gabel 0.78: Teile, die ganz vor diesem Anteil der Länge liegen, werden der bewegliche Knoten „gabel“.
--raeder: Dreiecke je Rad (zusammenhängendes Teil); mehrere Zahlen mit Komma; ohne Angabe bleibt alles ein Stück. Braucht numpy und Pillow."""
import argparse, io, json, struct
import numpy as np
from PIL import Image
a = argparse.ArgumentParser(); a.add_argument('ein'); a.add_argument('aus'); a.add_argument('--laenge', type=float, required=True); a.add_argument('--heck', type=float); a.add_argument('--raeder', default=''); a.add_argument('--front', default='z'); a.add_argument('--gabel', type=float); a = a.parse_args()
d = open(a.ein, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
def acc(i):
    q = j['accessors'][i]; v = j['bufferViews'][q['bufferView']]; c = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[q['type']]
    return np.frombuffer(B, {5126: '<f4', 5123: '<u2', 5125: '<u4'}[q['componentType']], q['count'] * c, v.get('byteOffset', 0) + q.get('byteOffset', 0)).reshape(-1, c)
p = j['meshes'][0]['primitives'][0]; P, UV, N, I = acc(p['attributes']['POSITION']), acc(p['attributes']['TEXCOORD_0']), acc(p['attributes']['NORMAL']), acc(p['indices']).reshape(-1, 3).astype(int)
dreh = (lambda v: v) if a.front == 'x' else lambda v: np.stack([v[:, 2], v[:, 1], -v[:, 0]], 1)  # Front +z nach +x
P, N = dreh(P).astype(float), dreh(N); lo, hi = P.min(0), P.max(0); s = a.laenge / (hi[0] - lo[0]); P = (P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * s
if a.heck is not None: P[:, 0] += -a.heck - P[:, 0].min()
# Zusammenhängende Teile
W = np.unique(np.round(P, 4), axis=0, return_inverse=True)[1].ravel(); par = list(range(W.max() + 1))
def f(x):
    while par[x] != x: par[x] = par[par[x]]; x = par[x]
    return x
for t in I:
    for k in t[1:]: par[f(W[k])] = f(W[t[0]])
K = np.array([f(W[t[0]]) for t in I]); teil = np.zeros(len(I), int); mitte = [np.zeros(3)]
if a.raeder:
    u, c = np.unique(K, return_counts=True); R = [(P[I[K == k].ravel()].min(0), P[I[K == k].ravel()].max(0)) for k in u[np.isin(c, [int(x) for x in a.raeder.split(',')])]]; mitte += [(q + w) / 2 for q, w in R]
    for k in u:
        q = P[I[K == k].ravel()]; l, h = q.min(0), q.max(0)
        for i, (rl, rh) in enumerate(R):
            if (l >= rl - .02).all() and (h <= rh + .02).all(): teil[K == k] = i + 1  # samt Nabe und Schrauben
gab = 0
if a.gabel:
    x0, x1 = P[:, 0].min(), P[:, 0].max(); gab = len(mitte); mitte.append(np.zeros(3))
    for k in np.unique(K):
        if P[I[K == k].ravel()][:, 0].min() > x0 + (x1 - x0) * a.gabel: teil[K == k] = gab
bin_, views, accs, nodes, meshes = b'', [], [], [], []
def leg(b, z=None):
    global bin_
    bin_ += b'\0' * (-len(bin_) % 4); views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), **({'target': z} if z else {})}); bin_ += b; return len(views) - 1
def A(x, typ, ct, z): accs.append({'bufferView': leg(x.tobytes(), z), 'componentType': ct, 'count': len(x), 'type': typ, **({'min': x.min(0).tolist(), 'max': x.max(0).tolist()} if z == 34962 and typ == 'VEC3' else {})}); return len(accs) - 1
for i, m in enumerate(mitte):
    T = I[teil == i]; u, inv = np.unique(T.ravel(), return_inverse=True)
    if not len(u): continue
    meshes.append({'primitives': [{'attributes': {'POSITION': A((P[u] - m).astype('<f4'), 'VEC3', 5126, 34962), 'NORMAL': A(N[u].astype('<f4'), 'VEC3', 5126, 34962), 'TEXCOORD_0': A(UV[u].astype('<f4'), 'VEC2', 5126, 34962)}, 'indices': A(inv.astype('<u2'), 'SCALAR', 5123, 34963), 'material': 0}]})
    nodes.append({'name': 'rumpf' if not i else 'gabel' if i == gab else f'rad{i}', 'mesh': len(meshes) - 1, 'translation': [round(float(x), 4) for x in m]})
mt = j['materials'][0]; pb = mt['pbrMetallicRoughness']; gr = {}
for q, px in ((pb.get('baseColorTexture'), 1024), (pb.get('metallicRoughnessTexture'), 512), (mt.get('normalTexture'), 1024)):
    if q: gr[j['textures'][q['index']]['source']] = px
img = []
for i, x in enumerate(j['images']):
    v = j['bufferViews'][x['bufferView']]; o = io.BytesIO(); Image.open(io.BytesIO(B[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB').resize((gr.get(i, 1024),) * 2, Image.LANCZOS).save(o, 'JPEG', quality=88, optimize=True); img.append({'mimeType': 'image/jpeg', 'bufferView': leg(o.getvalue())})
o = {'asset': {'version': '2.0', 'generator': 'erstflug/werkzeug/modell.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'materials': j['materials'], 'textures': j['textures'], 'samplers': j.get('samplers', []), 'images': img, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_) + -len(bin_) % 4}]}
J = json.dumps(o, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4); bin_ += b'\0' * (-len(bin_) % 4)
open(a.aus, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(bin_)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(bin_), 0x004E4942) + bin_)
print([(q['name'], q['translation']) for q in nodes], len(bin_) // 1024, 'KB', np.round(P.min(0), 2), np.round(P.max(0), 2), 'Dreiecke', [int((teil == i).sum()) for i in range(len(mitte))])
