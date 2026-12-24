#!/bin/bash
# 6 wariantów (360x740, 1280x800 x jasny/ciemny/Retro) pod wspólną blokadą N100, jeden naraz.
export PATH=$(echo ~/.nvm/versions/node/v22*/bin):$PATH
cd "$(dirname "$0")/.." || exit 1
OUT=${1:-$HOME/lab/issue-15-zrzuty}; SITE=${2:-/tmp/p2site}
for vp in "360 740" "1280 800"; do for sk in light dark gb; do
  for i in 1 2 3 4 5 6 7 8; do
    flock -w 900 /tmp/n100-heavy.lock ~/bin/lekko node tests/przygoda2-e2e.mjs $vp $sk "$SITE" "$OUT" > /tmp/p2-$sk-${vp% *}.txt 2>&1
    grep -q "lekko: STOP" /tmp/p2-$sk-${vp% *}.txt || break; sleep 25
  done
  echo "== $vp $sk: $(grep -E '^WYNIK|lekko: STOP' /tmp/p2-$sk-${vp% *}.txt | tail -1)"
done; done
