#!/usr/bin/env python3
"""Pakuje VAL_NET (JSON z src/js/08a-ml-weights.js) do Base64: int8 + metadane Float64 (bez utraty dokładności).
Format wzorowany na lab/ml/val_net_pack.py (tam metadane są Float32 – nie daje to === z JSON).
Nagłówek (8 B, little-endian): uint8 v, uint8 dtype(1=int8), uint16 n_in, uint16 n1, uint16 n2
Dalej: Float64 s1,s2,s3, b1[n1], b2[n2], b3; potem int8 W1[n1*n_in], W2[n2*n1], W3[n2].
Użycie: valnet_b64.py wypisz   -> linia 'const VAL_NET=valNetDecode("…");' na stdout (z JSON w pierwszej linii @else)
"""
import base64, json, re, struct, sys
from pathlib import Path
SRC = Path(__file__).resolve().parent.parent / "src/js/08a-ml-weights.js"

def pack(m):
    n_in, n1, n2 = int(m["n_in"]), len(m["b1"]), len(m["b2"])
    assert len(m["W1"]) == n1 * n_in and len(m["W2"]) == n2 * n1 and len(m["W3"]) == n2
    W = m["W1"] + m["W2"] + m["W3"]
    assert all(isinstance(w, int) and -128 <= w <= 127 for w in W)
    return (struct.pack("<BBHHH", int(m["v"]), 1, n_in, n1, n2) + struct.pack("<3d", m["s1"], m["s2"], m["s3"])
            + struct.pack(f"<{n1+n2+1}d", *m["b1"], *m["b2"], m["b3"]) + struct.pack(f"<{len(W)}b", *W))

def json_line():
    for l in SRC.read_text(encoding="utf-8").split("\n"):
        mm = re.match(r"^const VAL_NET=(\{.*?\});", l)
        if mm: return mm.group(1)
    raise SystemExit("brak const VAL_NET w 08a")

if __name__ == "__main__":
    m = json.loads(json_line())
    print('const VAL_NET=valNetDecode("%s");' % base64.b64encode(pack(m)).decode())
