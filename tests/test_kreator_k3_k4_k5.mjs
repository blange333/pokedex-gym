// Test M2-K3, K4, K5: 50 partii botów na każdy z 14 klocków startowych (0 błędów JS, 0 zawieszeń) + kalibracja budżetu siły K5 (4 kopie w talii zastępczej).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import * as KL from "../src/klocki.js";

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(fs.readFileSync(path.join(R, "data/klocki.json"), "utf8"));
process.env.SITE = process.env.SITE || R;
const require = createRequire(import.meta.url);
const { loadPage, ev, ready } = require("./flow-node.js");

const N_PER_BLOCK = Number(process.env.K4_N || 50);
const P = loadPage(path.join(R, "dist/homelab/index.html"));
await ready(P);

// Załaduj też JS4 (FAN_REG) z dist/homelab/index.html
const htmlTxt = fs.readFileSync(path.join(R, "dist/homelab/index.html"), "utf8");
const scripts = [...htmlTxt.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const js4 = scripts.find(s => /window\.FAN_REG\s*=\s*\{/.test(s));
if (js4) ev(P, js4);

const enMap = Object.fromEntries(catalog.klocki.map(k => [k.id, KL.renderBlockEn(k, k.domyslne || {})]));
const powMap = Object.fromEntries(catalog.klocki.map(k => {
  const isP = k.gdzie.includes("atak") || k.gdzie.includes("zdolnosc");
  const card = isP
    ? { typ: "pokemon", n: "Fan " + k.id, hp: 90, t: "Lightning", rc: 1, ab: k.gdzie.includes("zdolnosc") ? [{ n: "Ab", klocki: [{ id: k.id, ...(k.domyslne || {}) }] }] : [], at: [{ n: "Zap", cost: ["Colorless"], d: "30", klocki: k.gdzie.includes("atak") ? [{ id: k.id, ...(k.domyslne || {}) }] : [] }] }
    : { typ: k.id === "dobierz_trener" ? "supporter" : "item", n: "Fan " + k.id, klocki: [{ id: k.id, ...(k.domyslne || {}) }] };
  return [k.id, KL.calcPower(card, catalog)];
}));

const res = JSON.parse(ev(P, `JSON.stringify((()=>{
  const cat = ${JSON.stringify(catalog)};
  const enMap = ${JSON.stringify(enMap)};
  const N = ${N_PER_BLOCK};
  const dA = tdDeck(0), dB = tdDeck(1);
  if (!dA || !dB) return { err: "brak talii tdDeck(0/1)" };
  const mkSide = (baseDeck, listOverride) => {
    const s = duelSide(baseDeck);
    if (listOverride) s.list = listOverride;
    s.W = typeof botLvlW === "function" ? botLvlW("normalny") : {};
    return s;
  };
  const baseSideA = mkSide(dA), baseSideB = mkSide(dB);
  const baseA = baseSideA.list.slice();

  const simMatch = (listA, n) => {
    let wA = 0, errs = 0;
    const sA = mkSide(dA, listA), sB = mkSide(dB);
    for (let i = 0; i < n; i++) {
      try {
        const r = duelGame(sA, sB, 1000 + i * 7, null);
        if (r && r.w === 0) wA++;
      } catch (e) { errs++; }
    }
    return { wA, pct: Math.round(1000 * wA / n) / 10, errs };
  };

  const baseRes = simMatch(baseA, N);
  const rows = [];
  for (const k of cat.klocki) {
    const isP = k.gdzie.includes("atak") || k.gdzie.includes("zdolnosc");
    const fan = isP
      ? { k: "fan-k4-" + k.id, typ: "pokemon", n: "Fan " + k.id, hp: 90, t: "Lightning", rc: 1,
          ab: k.gdzie.includes("zdolnosc") ? [{ n: "Ab", e: enMap[k.id] }] : [],
          at: [{ n: "Zap", cost: ["Colorless"], d: "30", e: k.gdzie.includes("atak") ? enMap[k.id] : "" }] }
      : { k: "fan-k4-" + k.id, typ: k.id === "dobierz_trener" ? "supporter" : "item", n: "Fan " + k.id, e: enMap[k.id] };
    const engC = window.FAN_REG.fanDodaj(fan, "");
    // Podmień 4 kopie w talii A (K5: 4 kopie w talii zastępczej)
    const modA = baseA.slice();
    let rep = 0;
    for (let i = 0; i < modA.length && rep < 4; i++) {
      if ((isP && modA[i].c === "P" && modA[i].stage === "Basic") || (!isP && modA[i].c === "T")) {
        modA[i] = engC; rep++;
      }
    }
    const r = simMatch(modA, N);
    rows.push({ id: k.id, n: N, errs: r.errs, pct: r.pct, delta: Math.round((r.pct - baseRes.pct) * 10) / 10, replaced: rep });
  }
  return { baseRes, rows };
})())`));

if (res.err) { console.error("BŁĄD:", res.err); process.exit(1); }

let bad = 0;
console.log(`Baza (${N_PER_BLOCK} partii): winrate=${res.baseRes.pct}%, błędy=${res.baseRes.errs}`);
for (const r of res.rows) {
  const pw = powMap[r.id];
  const ok = r.errs === 0 && r.replaced === 4;
  if (!ok) bad++;
  console.log(`  ${ok ? "ok  " : "BŁĄD"} ${r.id.padEnd(20)} | ${r.n} partii | błędy=${r.errs} | win=${r.pct}% (Δ=${r.delta >= 0 ? "+" : ""}${r.delta} pp) | moc=${pw.punkty}/${pw.budzet}`);
}

// Zapisz tabelę kalibracji K5 do docs/BUDZET-SILY.md
const md = [
  "# Kalibracja budżetu siły (M2 — K5)",
  "",
  `Pomiar na talii zastępczej (4 kopie karty fanowskiej vs talia bazowa BA, \`n = ${N_PER_BLOCK}\` partii na klocek, baza: **${res.baseRes.pct}%**):`,
  "",
  "| Klocek | Punkty / Budżet | Winrate (4 kopie) | Δ vs baza (pp) | Błędy |",
  "|---|---:|---:|---:|---:|",
  ...res.rows.map(r => {
    const pw = powMap[r.id];
    return `| \`${r.id}\` | ${pw.punkty} / ${pw.budzet} | ${r.pct}% | ${r.delta >= 0 ? "+" : ""}${r.delta} | ${r.errs} |`;
  }),
  ""
].join("\n");
fs.writeFileSync(path.join(R, "docs/BUDZET-SILY.md"), md, "utf8");
console.log(`Zapisano docs/BUDZET-SILY.md | wynik: ${bad ? "BŁĘDY " + bad : "OK (14/14 klocków, 0 błędów)"}`);
process.exit(bad ? 1 : 0);
