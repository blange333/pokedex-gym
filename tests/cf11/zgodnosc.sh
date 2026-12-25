#!/usr/bin/env bash
# Partie zgodności: strona z flagą cf11 i zatwierdzonymi przepływami kart vs ta sama strona z pustymi kartami (stary tor).
# Pary talii i ziarna jak w "boty zgodne"; wynik ma być identyczny co do partii (zwycięzca, liczba tur, powód końca).
# ZNANE WYJĄTKI (jawnie wyłączone z porównania, bo Fala 3.8 celowo gra według tekstu karty, a nie starego uproszczenia bota):
#   Surfer (7/200 partii różni się), Energy Retrieval (1/200). Bez wyłączenia: WYLACZ= tests/cf11/zgodnosc.sh pokazuje różnice.
# Użycie: [N=200] [WATKI=2] [WYLACZ=...] tests/cf11/zgodnosc.sh
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$HERE/../.." && pwd)"
[ -f "$REPO/dist/homelab-live/index.html" ] || python3 "$REPO/build.py" --target homelab-live >/dev/null || exit 2
OUT="$(mktemp -d)"; export WYLACZ="${WYLACZ-Surfer,Energy Retrieval}"
node "$HERE/strona-f.js" "$REPO/dist/homelab-live/index.html" "$OUT/z-kartami.html" || exit 2
LOG="$OUT/zgodne.json"
SITE="$REPO" node "$REPO/tests/boty-node.js" zgodne "{\"strona\":\"$OUT/z-kartami.html\",\"strona2\":\"$REPO/dist/homelab-live/index.html\",\"n\":${N:-200},\"watki\":${WATKI:-2}}" | tee "$OUT/wyjscie.txt" | tail -3 | cut -c1-400
python3 - "$OUT/wyjscie.txt" "${N:-200}" <<'PY'
import json, sys
j = json.loads([l for l in open(sys.argv[1], encoding="utf-8") if l.startswith("{")][-1]); n = int(sys.argv[2])
ok = j["identyczne"] == f"{n}/{n}" and j["bledy"] == [0, 0]
print(("OK    " if ok else "BŁĄD  ") + f"zgodność cf11 (karty vs puste): identyczne {j['identyczne']}, błędy partii {j['bledy']}, {j['s']} s")
sys.exit(0 if ok else 1)
PY
