#!/bin/bash
# run_bench.sh <label> <siteDir> [opcje bench_v32.mjs] — czeka na chłodny N100 (straż: OK, <76°C, load<4.5), potem flock + node
export PATH=/home/blange/.nvm/versions/node/v22.23.5/bin:$PATH
L="$1"; S="$2"; shift 2
D="$(cd "$(dirname "$0")" && pwd)"
for i in $(seq 1 60); do
  ST=$(~/bin/straz-zasobow --stan); echo "straż: $ST"
  T=$(echo "$ST" | grep -o '[0-9]*°C' | head -1 | tr -d '°C'); LD=$(echo "$ST" | grep -o 'load [0-9.]*' | cut -d' ' -f2)
  if echo "$ST" | grep -q '^OK' && [ "${T:-99}" -lt 76 ] && awk "BEGIN{exit !(${LD:-9} < 4.5)}"; then
    exec flock -w 600 /tmp/n100-heavy.lock node "$D/bench_v32.mjs" --label="$L" --site="$S" "$@"
  fi
  sleep 20
done
echo "straż nie dała zgody (60 prób)"; exit 3
