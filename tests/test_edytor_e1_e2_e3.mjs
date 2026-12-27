// Test M3-E1, E2, E3: Przeliczanie szkicu na żywo + zmiana 40->60 w piaskownicy (E1), wizualny diff tekstu (E2), twarde porównanie w silniku: neutralna=0 różnic, zła=wykryta (E3).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import * as M3 from "../src/edytor-m3.js";

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const adapter = require(path.join(R, "src/js/cf11/adapter.js"));
const flowsRaw = JSON.parse(fs.readFileSync(path.join(R, "data/card-flows.json"), "utf8"));
const flowsObj = Array.isArray(flowsRaw.flows) ? Object.fromEntries(flowsRaw.flows.filter(f => f && f.cardKey).map(f => [f.cardKey, f])) : (flowsRaw.flows || flowsRaw);

let bad = 0, all = 0;
const T = (name, ok, info) => { all++; if (!ok) bad++; console.log(`  ${ok ? "ok  " : "BŁĄD"} ${name}${ok ? "" : "  → " + JSON.stringify(info)}`); };

console.log("A. E2: Generator tekstu z v2 + wizualny diff");
const v2Sample = { flip: { n: 1 }, effects: [{ action: "damage", target: "opp_active", n: 40 }, { action: "status", target: "opp_active", cond: "Burned" }] };
const txt40 = M3.v2ToText(v2Sample);
const txt60 = M3.v2ToText({ ...v2Sample, effects: [{ action: "damage", target: "opp_active", n: 60 }, { action: "status", target: "opp_active", cond: "Burned" }] });
const diffEq = M3.wordDiff(txt40, txt40);
const diffCh = M3.wordDiff(txt40, txt60);
T("E2: identyczny tekst daje equal=true i 100%", diffEq.equal && diffEq.matchPct === 100, diffEq);
T("E2: zmiana 40->60 podświetlona w diff (<del>40</del> i <ins>60</ins>)", !diffCh.equal && diffCh.html.includes("<del") && diffCh.html.includes("40") && diffCh.html.includes("<ins") && diffCh.html.includes("60"), diffCh.html);

console.log("B. E1 & E3: Przeliczanie szkicu na żywo + porównanie w silniku");
process.env.SITE = process.env.SITE || R;
const { loadPage, ev, ready } = require("./flow-node.js");
const P = loadPage(path.join(R, "dist/homelab/index.html"));
await ready(P);

// Wybierz prawdziwą kartę z tdDeck(0), która ma zapisany efekt v2 (np. Supporter draw albo atak z damage)
const pickInfo = JSON.parse(ev(P, `JSON.stringify((()=>{
  const d0 = tdDeck(0);
  const s0 = duelSide(d0);
  const cnt = new Map();
  for (const c of s0.list) cnt.set(c.k, (cnt.get(c.k) || 0) + 1);
  return [...cnt.entries()].sort((a, b) => b[1] - a[1]).map(([k, count]) => ({ k, count, n: BYKEY[k]?.n, c: BYKEY[k]?.c }));
})())`));

let chosen = null;
for (const item of pickInfo) {
  const fl = flowsObj[item.k];
  if (!fl || !Array.isArray(fl.effects)) continue;
  const eff = fl.effects.find(e => e && e.v2 && Array.isArray(e.v2.effects) && e.v2.effects.some(x => (x.action === "draw" || x.action === "damage" || x.action === "heal") && typeof x.n === "number" && x.n > 0));
  if (eff) { chosen = { k: item.k, n: item.n, fl, eff }; break; }
}
T("Znaleziono kartę z talii tdDeck(0) z opisem v2", !!chosen, pickInfo.slice(0, 5));

if (chosen) {
  const origV2 = JSON.parse(JSON.stringify(chosen.eff.v2));
  const badV2 = JSON.parse(JSON.stringify(chosen.eff.v2));
  const targetAct = badV2.effects.find(x => (x.action === "draw" || x.action === "damage" || x.action === "heal") && typeof x.n === "number" && x.n > 0);
  const origN = targetAct.n;
  targetAct.n = origN + (targetAct.action === "draw" ? 5 : 60);

  // E1: przeliczenie szkicu przez adapter -> nowe IR bez zapisywania
  const cardObj = JSON.parse(ev(P, `JSON.stringify(BYKEY[${JSON.stringify(chosen.k)}])`));
  const recOrig = M3.recalcDraft(adapter, cardObj, chosen.eff, origV2, null);
  const recBad = M3.recalcDraft(adapter, cardObj, chosen.eff, badV2, null);
  T("E1: adapter przelicza oryginalny i zmieniony szkic (status ok)", recOrig.status === "ok" && recBad.status === "ok", { recOrig: recOrig.status, recBad: recBad.status });
  const hasNewN = JSON.stringify(recBad.effect.nodes).includes(String(targetAct.n));
  T(`E1: zmieniona liczba (${origN} -> ${targetAct.n}) widoczna od razu w IR bez zapisu`, hasNewN, recBad.effect.nodes);

  // E3: porównanie w silniku — neutralna zmiana (0 różnic) vs znana zła zmiana (wykryta!)
  const origFlow = JSON.parse(JSON.stringify(chosen.fl));
  const neutralFlow = JSON.parse(JSON.stringify(chosen.fl));
  const badFlow = JSON.parse(JSON.stringify(chosen.fl));
  const ix = badFlow.effects.findIndex(e => e.name === chosen.eff.name && e.kind === chosen.eff.kind);
  badFlow.effects[ix] = recBad.effect;

  const cmpRes = JSON.parse(ev(P, `JSON.stringify((()=>{
    const card = BYKEY[${JSON.stringify(chosen.k)}];
    const origFlow = ${JSON.stringify(origFlow)};
    const neutralFlow = ${JSON.stringify(neutralFlow)};
    const badFlow = ${JSON.stringify(badFlow)};
    const dA = tdDeck(0), dB = tdDeck(1);
    const run = (fl, seed) => {
      const prev = FLOWX.saved.get(card.k), had = FLOWX.saved.has(card.k), pf = FLOWX.flag;
      FLOWX.saved.set(card.k, fl); FLOWX.flag = true;
      try {
        const sA = duelSide(dA); sA.W = botLvlW("normalny"); sA.W.flowOn = 1;
        const sB = duelSide(dB); sB.W = botLvlW("normalny"); sB.W.flowOn = 1;
        const lg = [];
        const ov = duelGame(sA, sB, seed, lg);
        return { w: ov && ov.w, T: ov && ov.T, why: ov && ov.why, n: lg.length };
      } finally {
        FLOWX.flag = pf;
        if (had) FLOWX.saved.set(card.k, prev); else FLOWX.saved.delete(card.k);
      }
    };
    let neutralDiffs = 0, badDiffs = 0;
    for (let i = 0; i < 12; i++) {
      const seed = 3000 + i * 17;
      const a = run(origFlow, seed), b = run(neutralFlow, seed), c = run(badFlow, seed);
      if (JSON.stringify(a) !== JSON.stringify(b)) neutralDiffs++;
      if (JSON.stringify(a) !== JSON.stringify(c)) badDiffs++;
    }
    return { card: card.n, act: ${JSON.stringify(targetAct.action)}, from: ${origN}, to: ${targetAct.n}, neutralDiffs, badDiffs };
  })())`));

  T("E3: zmiana neutralna = 0 różnic w silniku (12/12 identyczne)", cmpRes.neutralDiffs === 0, cmpRes);
  T("E3: znana zła zmiana zostaje WYKRYTA w silniku", cmpRes.badDiffs > 0, cmpRes);
}

console.log(`\ntest_edytor_e1_e2_e3: ${all - bad}/${all} OK${bad ? ` (${bad} BŁĘDÓW)` : ""}`);
process.exit(bad ? 1 : 0);
