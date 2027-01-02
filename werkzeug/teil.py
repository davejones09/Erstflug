#!/usr/bin/env python3
"""Macht aus texturlosen GLBs (z. B. Entwürfen von Meshy) kleine Geometrien für js/teile.js. Das Spiel färbt sie selbst ein.
Aufruf: teil.py sitz.glb rad.glb > js/teile.js. Braucht numpy."""
import base64, json, struct, sys
import numpy as np
def lies(f):
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
    def acc(i):
        q = j['accessors'][i]; v = j['bufferViews'][q['bufferView']]; c = {'VEC3': 3, 'SCALAR': 1}[q['type']]; return np.frombuffer(B, {5126: '<f4', 5123: '<u2', 5125: '<u4'}[q['componentType']], q['count'] * c, v.get('byteOffset', 0) + q.get('byteOffset', 0)).reshape(-1, c)
    p = j['meshes'][0]['primitives'][0]; P, w = np.unique(np.round(acc(p['attributes']['POSITION']).astype(float), 5), axis=0, return_inverse=True); I = w.ravel()[acc(p['indices']).reshape(-1, 3).astype(int)]
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; par = list(range(len(P)))
    def f(x):
        while par[x] != x: x = par[x]
        return x
    for t in I:
        for k in t[1:]: par[f(k)] = f(t[0])
    return P, I, np.array([f(t[0]) for t in I])
def pack(P, I):
    u, v = np.unique(I.ravel(), return_inverse=True); b = lambda x: base64.b64encode(x.tobytes()).decode(); m = np.abs(P).max(); return [round(float(m / 32767), 9), b(np.round(P[u] / m * 32767).astype('<i2')), b(v.astype('<u2'))]
def sitz(f):  # Blick nach +x, steht auf y = 0, Breite 1, Höhe 1, Tiefe 1; Stoff, Kopfkissen, Gestell
    P, I, K = lies(f); P = np.stack([P[:, 2], P[:, 1], -P[:, 0]], 1); lo, hi = P.min(0), P.max(0); P = (P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) / (hi - lo); g = np.full(len(I), 2)
    for k in np.unique(K):
        q = P[I[K == k].ravel()]; w = np.ptp(q, 0)
        if w[2] > .6 and w[1] > .1 and not (w[2] > .97): g[K == k] = 1 if q[:, 1].min() > .75 else 0
    return [pack(P, I[g == i]) for i in range(3)]
def rad(f):  # Achse z, Halbmesser 1, Radkappe nach +z; Reifen (samt Bremsseite), Felge
    P, I, K = lies(f); P = P * 2; M = P[I].mean(1); r = np.hypot(M[:, 0], M[:, 1]); reifen = (r > .62) | ((r < .5) & (M[:, 2] < 0)); P = P * [1, 1, .8]; return [pack(P, I[reifen]), pack(P, I[~reifen])]
print('// Erzeugt mit werkzeug/teil.py: Formen von Sitz und Rad, je Teil [Maßstab, Punkte, Dreiecke]\nexport const TEILE = ' + json.dumps({'sitz': sitz(sys.argv[1]), 'rad': rad(sys.argv[2])}, separators=(',', ':')) + ';')
