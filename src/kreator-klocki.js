// Kreator kart: układanie działania ataku albo zdolności z klocków (ten sam edytor co w Kartach) i przeliczanie go dla gry.
import { solo, addSteps, emptyV2 } from "./edytor5.js";
import { engine } from "./edytor5-silnik.js";
import { czysty, zEfektow } from "./kreator-v2.js";
const cl = o => JSON.parse(JSON.stringify(o));

/* karta silnika do sprawdzania klocków: rodzaj „atak” także dla zdolności, bo gra wykonuje ją jak efekt ataku */
const item = (c, kd, a) => ({ id: "solo", k: c.k, ix: 0, n: c.n, en: a.n, a: a.n, kd, d: kd === "attack" ? String(a.d || "") : "", src: "", ats: (c.at || []).map(x => x.n), v: null, flow: null });

/* Przepływ dla FLOWX.saved: ataki pod swoimi nazwami, zdolność jako „§nazwa”. null = nic do przeliczenia. */
export async function przeplyw(fan, c) {
  const E = await engine([c]), bezAt = await engine([{ ...c, at: [] }]), f = { schema: "cardflow/v1.1", ir: "1.1g", features: [], cardKey: c.k, cardName: c.n, approved: true, source: "kreator", effects: [] };
  const dodaj = (nazwa, a, d) => { const r = (nazwa[0] === "§" ? bezAt : E).recalc({ ...item(c, "attack", { n: nazwa, d }), src: "x" }, { ...czysty(a.v2), card: c.n, kind: "attack", sentences: [] }); if (!r.ok) { console.warn("klocki własnej karty:", c.n, nazwa, r.why); return; } f.effects.push({ ...r.effect, id: "e" + (f.effects.length + 1), kind: "attack", name: nazwa }); };
  for (const a of fan.at || []) if (a.v2) dodaj(a.n || "Attack", a, a.d); for (const a of fan.ab || []) if (a.v2) dodaj("§" + (a.n || "Ability"), a, "");
  if (!f.effects.length) return null; const N = f.effects.flatMap(e => e.nodes || []); f.features = [["gate", n => n.op === "gate"], ["res", n => n.op === "did" || n.op === "may"], ["scale", n => n.params && n.params.scale], ["window", n => n.op === "lasting"]].filter(([, t]) => N.some(t)).map(([k]) => k); return f;
}

/* Otwiera edytor klocków nad kreatorem. a = atak albo zdolność z karty. Zwraca { v2, epl } albo null, gdy gracz zrezygnował. */
export function uloz({ karta, a, kd }) {
  const k = { k: "fan-klocki", n: karta.n || "Fan Card", c: "P", stage: "Basic", hp: 100, t: ["Colorless"], fan: true, ab: [], at: (karta.at || []).map(x => ({ n: x.n, cost: x.cost || [], d: String(x.d || ""), e: "" })), prints: [] }, c = item(k, kd, a);
  let v = null, pominiete = []; if (a.v2) v = { ...emptyV2({ n: k.n, kd, src: "" }), ...cl(a.v2) }; else { v = emptyV2({ n: k.n, kd, src: "" }); const z = zEfektow(kd === "attack" ? a.klocki : []); v.flip = z.flip; pominiete = z.pominiete; if (z.kroki.length) addSteps(v, z.kroki); }
  return new Promise(ok => { const el = document.createElement("section"); document.body.append(el); solo(el, { cards: () => [k], solo: { c, v, pominiete, koniec: w => { document.body.classList.remove("ed5s-on"); el.remove(); ok(w && { v2: czysty(w.v), epl: w.epl }); } } }); document.body.classList.add("ed5s-on"); });
}
