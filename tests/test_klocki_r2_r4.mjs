// Test M2-R2 & R4: 14 klocków startowych (walidacja, EN/PL, round-trip w silniku 09c/CF11, budżet siły, hash z `il`) + R4 (fanDodaj, limit 4 po nazwie, auto-podmiana w taliach, brakująca karta).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import * as KL from "../src/klocki.js";

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(fs.readFileSync(path.join(R, "data/klocki.json"), "utf8"));

let bad = 0, all = 0;
const T = (name, ok, info) => { all++; if (!ok) bad++; console.log(`  ${ok ? "ok  " : "BŁĄD"} ${name}${ok ? "" : "  → " + JSON.stringify(info)}`); };

console.log("A. Katalog 52 klocków (R2 + 2. fala Trenerów/Tool/Stadium)");
T("dokładnie 52 klocków w katalogu", catalog.klocki.length === 52, catalog.klocki.length);
T("po R3: ataki/supporter/item mają droga === 'A', pasywne zdolności/tool/stadium 'B'", catalog.klocki.every(k => (k.gdzie.includes("zdolnosc") || k.gdzie.includes("tool") || k.gdzie.includes("stadium")) ? k.droga === "B" : k.droga === "A"));

for (const spec of catalog.klocki) {
  const errs = KL.validateBlock(spec, spec.domyslne || {});
  const en = KL.renderBlockEn(spec, spec.domyslne || {});
  const pl = KL.renderBlockPl(spec, spec.domyslne || {});
  T(`klocek ${spec.id}: walidacja + EN + PL`, errs.length === 0 && en.length > 8 && pl.length > 8, { errs, en, pl });
}

// Negatywna walidacja
T("walidator odrzuca nieznany stan", KL.validateBlock(KL.byId(catalog).get("stan"), { stan: "Frozen", moneta: true }).length > 0);
T("walidator odrzuca niepoprawne ile w lawka", KL.validateBlock(KL.byId(catalog).get("lawka"), { ile: 999 }).length > 0);

// Hash zawiera `il` (Plan v2 pkt 2) i pomija `k`, `ver`, `moc`, `autor`
const baseCard = { typ: "pokemon", n: "Tosia's Sparky", autor: "Tosia", hp: 90, t: "Lightning", rc: 1, at: [{ n: "Zap", cost: ["Lightning"], d: "40", klocki: [] }], il: { rodzaj: "biblioteka", id: "elec-3", kadr: [0.5, 0.5, 1] } };
const h1 = KL.fanCardHash({ ...baseCard, ver: 1, autor: "Tosia" });
const h2 = KL.fanCardHash({ ...baseCard, ver: 9, autor: "Kuba", k: "fan-old", moc: { punkty: 5, budzet: 10, mocna: false } });
const h3 = KL.fanCardHash({ ...baseCard, il: { rodzaj: "biblioteka", id: "fire-3", kadr: [0.5, 0.5, 1] } });
T("fanCardHash ignoruje ver/autor/k/moc", h1 === h2 && /^fan-[0-9a-f]{12}$/.test(h1), { h1, h2 });
T("fanCardHash zmienia się przy zmianie il (obrazek/kadr)", h1 !== h3, { h1, h3 });

// Budżet siły + wady oddają punkty
const pNormal = KL.calcPower(baseCard, catalog);
const pStrong = KL.calcPower({ ...baseCard, hp: 220, at: [{ n: "Boom", cost: ["Lightning"], d: "180", klocki: [{ id: "stan", stan: "Paralyzed", moneta: false }] }] }, catalog);
const pDrawback = KL.calcPower({ ...baseCard, at: [{ n: "Zap", cost: ["Lightning"], d: "40", klocki: [{ id: "dla_siebie", ile: 30 }] }] }, catalog);
T("budżet siły: normalna mieści się, przepakowana = mocna, wada odejmuje punkty", !pNormal.mocna && pStrong.mocna && pDrawback.punkty < pNormal.punkty, { pNormal, pStrong, pDrawback });

// Ławka: cel „tylko już zraniony” i większe obrażenia; karty zapisane przed tą opcją nie zmieniają tekstu ani siły
const LW = KL.byId(catalog).get("lawka"), mL = o => Math.round(KL.blockPower(LW, { id: "lawka", ...o }) * 100) / 100;
T("lawka: stara karta bez pola cel = „dowolny”", KL.renderBlockEn(LW, { ile: 20 }) === KL.renderBlockEn(LW, { ile: 20, cel: "dowolny" }) && !/damage counters/.test(KL.renderBlockEn(LW, { ile: 20 })) && mL({ ile: 20 }) === 1.4 && mL({ ile: 50 }) === 3.5);
T("lawka: zraniony ma tekst jak na prawdziwej karcie i tańszą siłę", KL.renderBlockEn(LW, { ile: 120, cel: "zraniony" }) === "This attack also does 120 damage to 1 of your opponent's Benched Pokémon that has any damage counters on it. (Don't apply Weakness and Resistance for Benched Pokémon.)" && /znaczniki obrażeń/.test(KL.renderBlockPl(LW, { ile: 120, cel: "zraniony" })) && mL({ ile: 120, cel: "zraniony" }) === 5.04 && mL({ ile: 120, cel: "dowolny" }) === 8.4);
const MEOW = { typ: "pokemon", etap: "Stage 2", odmiana: "ex", hp: 320, rc: 2, at: [{ cost: ["Grass", "Grass"], d: "120", klocki: [{ id: "lawka", ile: 120, cel: "zraniony" }] }] };
T("Meowscarada ex z Delta Reign da się odtworzyć i mieści się w budżecie", !KL.calcPower(MEOW, catalog).mocna, KL.calcPower(MEOW, catalog));

// Prawdziwe karty z Pitch Black: teksty co do znaku
const TX = (id, o, t) => { const e = KL.renderBlockEn(KL.byId(catalog).get(id), o); T("tekst jak na karcie: " + id, e === t, e); };
TX("wiecej_gdy", { war: "pusta_reka", ile: 160 }, "If you have no cards in your hand, this attack does 160 more damage.");
TX("kolce_atak", { ile: 12 }, "During your opponent's next turn, if this Pokémon is damaged by an attack (even if this Pokémon is Knocked Out), place 12 damage counters on the Attacking Pokémon.");
TX("zamiana_atak", {}, "Switch this Pokémon with 1 of your Benched Pokémon.");
TX("za_energie", { ile: 60, typ: "Lightning" }, "This attack does 60 damage for each {L} Energy attached to this Pokémon.");
const PBL = { slowbro: { typ: "pokemon", etap: "Stage 1", hp: 130, rc: 3, at: [{ cost: ["Psychic"], d: "50", klocki: [{ id: "wiecej_gdy", war: "pusta_reka", ile: 160 }] }, { cost: ["Colorless", "Colorless", "Colorless"], d: "110", klocki: [] }] }, megaSlowbro: { typ: "pokemon", etap: "Stage 1", odmiana: "mega", hp: 330, rc: 3, at: [{ cost: ["Psychic", "Psychic", "Psychic"], d: "180", klocki: [{ id: "kolce_atak", ile: 12 }] }] }, megaZeraora: { typ: "pokemon", etap: "Basic", odmiana: "mega", hp: 270, rc: 1, at: [{ cost: ["Lightning"], d: "60×", klocki: [{ id: "za_energie", ile: 60, typ: "Lightning" }] }, { cost: ["Lightning", "Lightning", "Lightning"], d: "150", klocki: [{ id: "zamiana_atak" }] }] } };
for (const [n, c] of Object.entries(PBL)) console.log("       siła " + n + ": " + JSON.stringify(KL.calcPower(c, catalog)));

console.log("B. Round-trip 14 klocków w silniku (cardToFlow / atkFx / _S) + R4 (fanDodaj)");
process.env.SITE = process.env.SITE || R;
const require = createRequire(import.meta.url);
const { loadPage, ev, ready } = require("./flow-node.js");
const homelabPath = path.join(R, "dist/homelab/index.html");
const P = loadPage(homelabPath);
await ready(P);
// flow-node.js uruchamia tylko najdłuższy blok <script> (JS2); dociągamy blok JS4 z buildu (20b-fan-rejestr.js).
const js4 = [...fs.readFileSync(homelabPath, "utf8").matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => /window\.FAN_REG\s*=\s*\{/.test(s));
if (js4) ev(P, js4);

const engRes = JSON.parse(ev(P, `JSON.stringify((()=>{
  const out = [];
  const ok = (n, c, d) => out.push([n, !!c, c ? "" : d]);
  { const f = c => atkFx({ e: c }), z = f(${JSON.stringify(KL.renderBlockEn(KL.byId(catalog).get("lawka"), { ile: 120, cel: "zraniony" }))}), d = f(${JSON.stringify(KL.renderBlockEn(KL.byId(catalog).get("lawka"), { ile: 80, cel: "dowolny" }))});
    ok("lawka: silnik rozpoznaje 120 tylko w zranionego i 80 w dowolnego", z.bench === 120 && z.benchN === 1 && z.benchHurt === true && d.bench === 80 && !d.benchHurt, { z, d }); }
  const cat = ${JSON.stringify(catalog)};
  const enMap = ${JSON.stringify(Object.fromEntries(catalog.klocki.map(k => [k.id, KL.renderBlockEn(k, k.domyslne || {})])))};

  // Sprawdź czy silnik rozpoznaje zdania z Drogi B (atkFx / cardToFlow / _S)
  for (const k of cat.klocki) {
    const en = enMap[k.id];
    if (k.gdzie.includes("atak")) {
      const c = { k: "fan-rt-" + k.id, n: "Test " + k.id, c: "P", sub: "Basic", stage: "Basic", hp: 90, t: ["Lightning"], rc: 1, ab: [], at: [{ n: "Move", cost: ["Lightning"], d: "30", e: en }] };
      const fx = typeof atkFx === "function" ? atkFx(c.at[0]) : {};
      const fl = typeof cardToFlow === "function" ? cardToFlow(c) : null;
      const compiled = fl && fl.effects[0] ? fxCompile(c, fxPre(fl.effects[0]), "t").ok : false;
      ok("round-trip atak " + k.id, Object.keys(fx || {}).length > 0 || compiled, { en, fxKeys: Object.keys(fx || {}), compiled });
    } else if (k.gdzie.includes("zdolnosc")) {
      const c = { k: "fan-rt-" + k.id, n: "Test " + k.id, c: "P", sub: "Basic", stage: "Basic", hp: 90, t: ["Lightning"], rc: 1, ab: [{ ty: "Ability", n: "Ab", e: en }], at: [{ n: "Hit", cost: ["Colorless"], d: "20", e: "" }] };
      const fl = typeof cardToFlow === "function" ? cardToFlow(c) : null;
      const ro = FLOWX && FLOWX.ruleOf ? FLOWX.ruleOf(c) : null;
      ok("round-trip zdolność " + k.id, !!(fl && fl.effects.length) || !!(ro && ro.ok), { en, ro: ro && ro.ok });
    } else {
      const sub = k.gdzie.includes("tool") ? "Tool" : k.gdzie.includes("stadium") ? "Stadium" : (k.gdzie.includes("supporter") && !k.gdzie.includes("item")) ? "Supporter" : "Item";
      const c = { k: "fan-rt-" + k.id, n: "Test " + k.id, c: "T", sub, s: sub, e: en, _sup: en };
      const fl = typeof cardToFlow === "function" ? cardToFlow(c) : null;
      const compiled = fl && fl.effects[0] ? fxCompile(c, fxPre(fl.effects[0]), "t").ok : false;
      const ro = FLOWX && FLOWX.ruleOf ? FLOWX.ruleOf(c) : null;
      c._S = typeof parseSim === "function" ? (parseSim(c) || {}) : {};
      if (typeof xSim === "function") xSim(c);
      const simOk = Object.keys(c._S).length > 0 || (typeof ROLES !== "undefined" && ROLES.some(r => r.re.test(en))) || PZ_TOOL.test(en) || PZ_STAD.test(en) || !!toolFx({ e: en }).dmgT;
      ok("round-trip " + sub.toLowerCase() + " " + k.id, compiled || !!(ro && ro.ok) || simOk, { en, compiled, ro: ro && ro.ok, simOk });
    }
  }

  // R4: fanDodaj + BYKEY/PRINTS/CARDS + fanPodmienWTaliach + fanSprawdzBrakujace
  ok("FAN_REG obecny w homelab", !!window.FAN_REG && typeof window.FAN_REG.fanDodaj === "function");
  const c1 = window.FAN_REG.fanDodaj({ k: "fan-111111111111", typ: "pokemon", n: "Pikachu", hp: 80, t: "Lightning", rc: 1, at: [{ n: "Zap", cost: ["Lightning"], d: "30", e: "" }] }, "data:image/webp;base64,AA==");
  ok("fanDodaj rejestruje w BYKEY/PRINTS/CARDS", !!(c1 && BYKEY["fan-111111111111"] && PRINTS["fan-111111111111"] && CARDS.some(x => x.k === "fan-111111111111")));
  window.FAN_REG.fanDodaj({ k: "fan-222222222222", typ: "pokemon", n: "Pikachu", hp: 90, t: "Lightning", rc: 1, at: [{ n: "Zap", cost: ["Lightning"], d: "40", e: "" }] }, "");
  const d = newDeck("Test Fan");
  d.cards["fan-111111111111"] = 2;
  const swapped = window.FAN_REG.fanPodmienWTaliach("fan-111111111111", "fan-222222222222");
  ok("fanPodmienWTaliach podmienia stary klucz na nowy", swapped >= 1 && d.cards["fan-222222222222"] === 2 && !d.cards["fan-111111111111"], { swapped, cards: d.cards });
  const miss = window.FAN_REG.fanSprawdzBrakujace({ cards: { "fan-nieistnieje00": 1 } });
  ok("fanSprawdzBrakujace wykrywa brakującą kartę bez wyjątku", miss.length === 1 && /Brakuje karty fanowskiej/.test(miss[0].msg), miss);
  return out;
})())`));
for (const [n, c, d] of engRes) T(n, c, d);

console.log(`\ntest_klocki_r2_r4: ${all - bad}/${all} OK${bad ? ` (${bad} BŁĘDÓW)` : ""}`);
process.exit(bad ? 1 : 0);
