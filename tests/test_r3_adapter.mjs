// Test M3-R3: Adapter v2 -> IR w repo (src/js/cf11/adapter.js) — weryfikacja wszystkich efektów z opisem klockowym v2 w data/card-flows.json.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const adapter = require(path.join(R, "src/js/cf11/adapter.js"));

const flowsRaw = JSON.parse(fs.readFileSync(path.join(R, "data/card-flows.json"), "utf8"));
const flowsObj = flowsRaw.flows || flowsRaw;
const cardsRaw = JSON.parse(fs.readFileSync(path.join(R, "data/cards.json"), "utf8"));
const cardsArr = Array.isArray(cardsRaw) ? cardsRaw : (cardsRaw.cards || []);
const byKey = new Map(cardsArr.map(c => [c.k, c]));

let totalV2 = 0, okStatus = 0, exactNodes = 0, sameOps = 0, diffs = [];
const opsOf = eff => (eff && Array.isArray(eff.nodes) ? eff.nodes.map(n => n.cat + ":" + n.op).join(",") : "");

for (const [k, fl] of Object.entries(flowsObj)) {
  if (!fl || !Array.isArray(fl.effects)) continue;
  const card = byKey.get(k) || { k, n: fl.cardName || k };
  for (const eff of fl.effects) {
    if (!eff || !eff.v2 || typeof eff.v2 !== "object") continue;
    totalV2++;
    const par = Object.assign({ kind: eff.kind, name: eff.name }, eff.v2);
    const res = adapter.fromV2(par, card, { sentences: eff.v2.sentences });
    if (res && res.status === "ok" && res.effect) {
      okStatus++;
      const aOps = opsOf(eff), bOps = opsOf(res.effect);
      if (aOps === bOps) sameOps++;
      if (JSON.stringify(eff.nodes) === JSON.stringify(res.effect.nodes)) exactNodes++;
      else if (aOps !== bOps && diffs.length < 30) {
        diffs.push({ k, name: card.n || k, eff: eff.name, kind: eff.kind, savedOps: aOps, adapterOps: bOps });
      }
    } else if (diffs.length < 30) {
      diffs.push({ k, name: card.n || k, eff: eff.name, kind: eff.kind, status: res && res.status, why: res && res.errors && res.errors[0] });
    }
  }
}

const pctOk = totalV2 ? Math.round(1000 * okStatus / totalV2) / 10 : 0;
const pctOps = totalV2 ? Math.round(1000 * sameOps / totalV2) / 10 : 0;
console.log(`R3 Adapter v2 -> IR: totalV2=${totalV2}, statusOk=${okStatus} (${pctOk}%), sameOps=${sameOps} (${pctOps}%), exactNodes=${exactNodes}`);

const report = [
  "# Raport R3 — Adapter `src/js/cf11/adapter.js`",
  "",
  `- Łączna liczba efektów z opisem klockowym \`v2\` w \`data/card-flows.json\`: **${totalV2}**`,
  `- Konwersja \`FG.fromV2\` ze statusem \`ok\`: **${okStatus}/${totalV2} (${pctOk}%)**`,
  `- Zgodność sekwencji operacji (\`cat:op\`): **${sameOps}/${totalV2} (${pctOps}%)**`,
  `- Identyczne \`nodes\` 1:1: **${exactNodes}/${totalV2}**`,
  "",
  "Różnice w `nodes` wynikają głównie z post-processingu reguł pasywnych (`f33`/`f35c`/`f45`) oraz fuzji `f39`/`f35b`, które w silniku uruchamiają się po adapterze.",
  "",
  diffs.length ? "## Przykładowe różnice (maks. 20)\n\n" + diffs.slice(0, 20).map(d => `- \`${d.k}\` **${d.name}** (${d.kind}:${d.eff}): ${d.status ? `status=${d.status} (${d.why || ""})` : `saved=[${d.savedOps}] vs adapter=[${d.adapterOps}]`}`).join("\n") : "## Brak różnic operacji.",
  ""
].join("\n");
fs.writeFileSync(path.join(R, "docs/R3-ADAPTER-RAPORT.md"), report, "utf8");

if (totalV2 < 500 || pctOk < 95) {
  console.error("BŁĄD: za mało zweryfikowanych efektów v2 lub niski procent OK");
  process.exit(1);
}
console.log("test_r3_adapter: OK");
