// M5 + K8: Testy jednostkowe dla Stage 1/2 w Kreatorze oraz ulepszeń Edytora LEGO SPIKE (mknew, szkic w Wypróbuj, 3 zakładki mobile).
import fs from "node:fs";
import path from "node:path";
import * as KV from "../src/karta-widok.js";
import * as KL from "../src/klocki.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "data/klocki.json"), "utf8"));

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("  ok  ", name); }
  else { fail++; console.error("  FAIL", name, extra || ""); }
}

// 1. K8: Stage 1 / Stage 2 budżet siły i render karty
const s1 = { typ: "pokemon", n: "Raichu Fan", etap: "Stage 1", ewolucja: "Pikachu", hp: 140, t: "Lightning", rc: 1, at: [{ n: "Zap", cost: ["Lightning"], d: "70", e: "" }], il: "elec-3", boss: false, portret: "" };
const s2 = { typ: "pokemon", n: "Charizard Fan", etap: "Stage 2", ewolucja: "Charmeleon", hp: 180, t: "Fire", rc: 2, at: [{ n: "Flare", cost: ["Fire", "Fire"], d: "130", e: "" }], il: "fire-3", boss: false, portret: "" };
const zas = { plik: p => p, obraz: (k, id) => `${k}/${id}.webp` };

const p1 = KL.calcPower(s1, catalog);
const p2 = KL.calcPower(s2, catalog);
ok("K8: Stage 1 ma budżet 14, Stage 2 ma budżet 18", p1.budzet === 14 && p2.budzet === 18, { p1, p2 });

const h1 = KV.html(s1, zas);
const h2 = KV.html(s2, zas);
ok("K8: karta-widok renderuje STAGE 1 + Evolves from Pikachu", h1.includes("STAGE 1") && h1.includes("Evolves from Pikachu"));
ok("K8: karta-widok renderuje STAGE 2 + Evolves from Charmeleon", h2.includes("STAGE 2") && h2.includes("Evolves from Charmeleon"));

// 2. M5 Edytor: mknew, try ze szkicu, 3 zakładki mobile + migracja SQL
const edSrc = fs.readFileSync(path.join(ROOT, "src/js/cf11/edytor4e.js"), "utf8");
ok("M5 Edytor: obsługuje tworzenie pustego opisu v2 (mknew)", edSrc.includes("e4MakeEmptyV2") && edSrc.includes('data-e4="mknew"'));
ok("M5 Edytor: przycisk Wypróbuj przelicza niezapisany szkic przez edytor-m3.js", edSrc.includes("recalcDraft") && edSrc.includes("draftFlow"));
ok("M5 Edytor: ma układ 3-zakładkowy dla telefonów (.sp-mtabs)", edSrc.includes(".sp-mtabs") && edSrc.includes('data-e4="mtab"'));

const sql = fs.readFileSync(path.join(ROOT, "docs/M5-CLOUDFLARE-EDYTOR.sql"), "utf8");
ok("M5 SQL: zawiera kolumnę rola i tabelę flow_propozycje", sql.includes("ADD COLUMN rola") && sql.includes("CREATE TABLE IF NOT EXISTS flow_propozycje"));

console.log(`\ntest_m5_k8_edytor: ${pass}/${pass + fail} OK`);
if (fail) process.exit(1);
