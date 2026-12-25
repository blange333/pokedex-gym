#!/usr/bin/env python3
"""karty_cardflow.py WEJSCIE.json – zapisuje zatwierdzone karty CardFlow do data/card-flows.json (strona publiczna).
WEJSCIE = odpowiedź GET /api/card-flows?pelne=1 z serwera gry ({"flows":[…]}) albo sama lista. Tylko approved:true."""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(sys.argv[1], encoding="utf-8")); L = d["flows"] if isinstance(d, dict) else d
karty = {c["k"] for c in json.load(open(os.path.join(R, "data/cards.json"), encoding="utf-8"))["cards"]}
out, brak = [], []
for x in sorted(L, key=lambda x: x.get("cardKey") or ""):
    if x.get("approved") is not True or not isinstance(x.get("effects"), list):
        continue
    if x["cardKey"] not in karty:
        brak.append(x["cardKey"]); continue
    out.append({k: v for k, v in x.items() if k not in ("updatedAt", "source", "rev")})
p = os.path.join(R, "data/card-flows.json"); t = p + ".tmp"
with open(t, "w", encoding="utf-8") as f:
    f.write('{"flows":[\n' + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in out) + "\n]}\n")
os.replace(t, p); print(f"{len(out)} kart, {os.path.getsize(p)//1024} KB, pominięte (brak w cards.json): {brak}")
