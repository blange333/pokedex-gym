// bench_compare.mjs <v31.json> <v32.json> [<v31_seed2.json> <v32_seed2.json>] — tabela markdown przed → po v3.1 → po v3.2
import fs from "node:fs";

const [f31, f32, g31, g32] = process.argv.slice(2);
const load = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const A = load(f31), B = load(f32);
const A2 = g31 ? load(g31) : null, B2 = g32 ? load(g32) : null;
const by = (j) => Object.fromEntries(j.decks.map((d) => [d.id, d]));
const a = by(A), b = by(B), a2 = A2 ? by(A2) : null, b2 = B2 ? by(B2) : null;
const f1 = (x) => (x == null ? "–" : x.toFixed(1));
const sg = (x) => (x >= 0 ? "+" : "") + x.toFixed(1);
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / (xs.length || 1);

function table(a, b, title) {
  const ids = Object.keys(b);
  const rows = [];
  rows.push(`### ${title}`);
  rows.push("");
  rows.push("| talia | przed | po v3.1 | po v3.2 | Δ v3.1 (pp) | Δ v3.2 (pp) | ±95% v3.2 |");
  rows.push("|---|---:|---:|---:|---:|---:|---:|");
  const d1 = [], d2 = [];
  for (const id of ids) {
    const x = a[id].stats, y = b[id].stats;
    // „przed” to te same ziarna/talie w obu przebiegach (before-from), więc bierzemy z v3.2
    rows.push(`| ${id} | ${f1(y.before)}% | ${f1(x.after)}% | ${f1(y.after)}% | ${sg(x.deltaPp)} | **${sg(y.deltaPp)}** | ±${y.se95pp} |`);
    d1.push(x.deltaPp); d2.push(y.deltaPp);
  }
  rows.push(`| **średnia** | ${f1(mean(ids.map((i) => b[i].stats.before)))}% | ${f1(mean(ids.map((i) => a[i].stats.after)))}% | ${f1(mean(ids.map((i) => b[i].stats.after)))}% | ${sg(mean(d1))} | **${sg(mean(d2))}** | |`);
  const plus = (d, t) => d.filter((x) => x > t).length;
  rows.push("");
  rows.push(`Na plusie (>0): v3.1 ${plus(d1, 0)}/${ids.length}, v3.2 ${plus(d2, 0)}/${ids.length}; wyraźny plus (>2 pp): v3.1 ${plus(d1, 2)}/${ids.length}, v3.2 ${plus(d2, 2)}/${ids.length}; istotny statystycznie (Δ > ±95%): v3.1 ${ids.filter((i) => a[i].stats.deltaPp > a[i].stats.se95pp).length}/${ids.length}, v3.2 ${ids.filter((i) => b[i].stats.deltaPp > b[i].stats.se95pp).length}/${ids.length}.`);
  rows.push("");
  return { text: rows.join("\n"), m1: mean(d1), m2: mean(d2) };
}

const t1 = table(a, b, `Przebieg główny (ziarno ${B.seed || 424242}, ${B.nPair} par × 4 rywali na talię = ${B.nPair * 4} partii na wersję)`);
let out = t1.text;
let all1 = [t1.m1], all2 = [t1.m2];
if (a2 && b2) {
  const t2 = table(a2, b2, `Przebieg kontrolny (ziarno ${B2.seed}, inne partie)`);
  out += "\n" + t2.text;
  all1.push(t2.m1); all2.push(t2.m2);
  // uśrednienie obu ziaren na talię
  const ids = Object.keys(b);
  out += "### Średnia z dwóch ziaren (na talię)\n\n| talia | Δ v3.1 | Δ v3.2 |\n|---|---:|---:|\n";
  const e1 = [], e2 = [];
  for (const id of ids) {
    const x = (a[id].stats.deltaPp + a2[id].stats.deltaPp) / 2, y = (b[id].stats.deltaPp + b2[id].stats.deltaPp) / 2;
    e1.push(x); e2.push(y);
    out += `| ${id} | ${sg(x)} | **${sg(y)}** |\n`;
  }
  out += `| **średnia** | ${sg(mean(e1))} | **${sg(mean(e2))}** |\n\nNa plusie: v3.1 ${e1.filter((x) => x > 0).length}/${ids.length}, v3.2 ${e2.filter((x) => x > 0).length}/${ids.length}; wyraźny plus (>2 pp): v3.1 ${e1.filter((x) => x > 2).length}/${ids.length}, v3.2 ${e2.filter((x) => x > 2).length}/${ids.length}.\n\n`;
}

// metryki jakości sugestii (deterministyczne, z analizy – niezależne od ziaren)
out += "### Jakość sugestii (top-5 zastosowane kolejno)\n\n| talia | T1 play% przed → v3.1 → v3.2 | addCore v3.1 | addCore v3.2 | obce linie 3.1/3.2 | ACE wyrzucone 3.1/3.2 | zepsute linie 3.1/3.2 |\n|---|---|---:|---:|---:|---:|---:|\n";
let s = { c1: 0, t1: 0, c2: 0, t2: 0, f1: 0, f2: 0, ac1: 0, ac2: 0, n1: 0, n2: 0 };
for (const id of Object.keys(b)) {
  const x = a[id], y = b[id];
  out += `| ${id} | ${x.playBefore} → ${x.playAfter} → **${y.playAfter}** | ${x.addCore}/${x.addTot} | ${y.addCore}/${y.addTot} | ${x.foreign}/${y.foreign} | ${x.aceDropped}/${y.aceDropped} | ${x.newBroken.length}/${y.newBroken.length} |\n`;
  s.c1 += x.addCore; s.t1 += x.addTot; s.c2 += y.addCore; s.t2 += y.addTot; s.f1 += x.foreign; s.f2 += y.foreign; s.ac1 += x.aceDropped; s.ac2 += y.aceDropped; s.n1 += x.newBroken.length; s.n2 += y.newBroken.length;
}
const pl = (k) => mean(Object.values(b).map((d) => d[k]));
out += `| **suma / średnia** | ${pl("playBefore").toFixed(1)} → ${mean(Object.values(a).map((d) => d.playAfter)).toFixed(1)} → **${pl("playAfter").toFixed(1)}** | ${s.c1}/${s.t1} | ${s.c2}/${s.t2} | ${s.f1}/${s.f2} | ${s.ac1}/${s.ac2} | ${s.n1}/${s.n2} |\n`;
console.log(out);
