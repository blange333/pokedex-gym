#!/usr/bin/env bash
# Testy silnika kart CF11 na danych z repozytorium (bez serwera, bez dockera).
# Użycie: tests/cf11/run.sh [nazwa ...]    (domyślnie wszystkie; JOBS=3 równoległych zadań)
# Moduły CF11 składane są z src/js/cf11, strona = dist/homelab-live (python3 build.py --target homelab-live).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$HERE/../.." && pwd)"
OUT="${OUT:-$(mktemp -d)}"; mkdir -p "$OUT"
[ -f "$REPO/dist/homelab-live/index.html" ] || python3 "$REPO/build.py" --target homelab-live >/dev/null || exit 2
export ML="$OUT/ml" SITE="$REPO"
node "$HERE/zbuduj-ml.js" "$ML" || exit 2
node "$HERE/strona-f.js" "$REPO/dist/homelab-live/index.html" "$OUT/strona-f.html" || exit 2
PLAIN="$REPO/dist/homelab-live/index.html"; FPAGE="$OUT/strona-f.html"
# Nie przeniesiono cf11-38bot-test.js: po wyłączeniu modułu f38a i po zmianie wyboru bota nadal przechodzi (nic nie wykrywa).
# nazwa:plik:strona
ALL="33:cf11-33-test.js:$PLAIN 34:cf11-34-test.js:$PLAIN 35b:cf11-35b-test.js:$PLAIN 35c:cf11-35c-test.js:$PLAIN 36atk:cf11-36atk-test.js:$PLAIN 36bot:cf11-36bot-test.js:$FPAGE 37:cf11-37-test.js:$PLAIN 39:cf11-39-test.js:$PLAIN 40:cf11-40-test.js:$PLAIN lasting:cf11-lasting-test.js:$FPAGE"
WANT=" ${*:-} "; LIST=""
for t in $ALL; do n="${t%%:*}"; if [ "$WANT" = "  " ] || [[ "$WANT" == *" $n "* ]]; then LIST="$LIST $t"; fi; done
run1() { t="$1"; n="${t%%:*}"; r="${t#*:}"; f="${r%%:*}"; p="${r#*:}"; s=$(date +%s)
  ( cd "$HERE" && timeout 900 $RUN_PREFIX node "$f" "$p" ) >"$OUT/$n.log" 2>&1; echo $? >"$OUT/$n.rc"; echo "$(( $(date +%s)-s ))" >"$OUT/$n.sec"; }
export -f run1; export HERE OUT; export RUN_PREFIX="${RUN_PREFIX:-}"
printf '%s\n' $LIST | xargs -P "${JOBS:-3}" -I{} bash -c 'run1 {}'
rc=0
for t in $LIST; do n="${t%%:*}"; L="$OUT/$n.log"
  bad=$(grep -cE "BŁ[ĄĘ]D" "$L"); sum=$(grep -E "^cf11-[0-9a-z]+-test: [0-9]+/[0-9]+|^WYNIK: wszystkie testy przeszły" "$L" | tail -1)
  ok=1; [ "$(cat "$OUT/$n.rc")" = 0 ] || ok=0; [ "$bad" = 0 ] || ok=0; [ -n "$sum" ] || ok=0
  case "$sum" in *" 0/0"*) ok=0;; esac
  if [ $ok = 1 ]; then echo "OK    $n ($(cat "$OUT/$n.sec") s)  $sum"; else echo "BŁĄD  $n (rc=$(cat "$OUT/$n.rc"), błędów=$bad)  ${sum:-brak linii podsumowania}"; grep -E "BŁ[ĄĘ]D" "$L" | head -5 | cut -c1-260; tail -3 "$L" | cut -c1-260; rc=1; fi
done
exit $rc
