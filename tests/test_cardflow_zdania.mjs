// Zdania edytora CardFlow (src/cardflow-zdania.js): zgodność z tekstem kart i brak cichych pominięć.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(R, "src/cardflow-zdania.js"), "utf8");
const M = await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));
const J = f => JSON.parse(fs.readFileSync(path.join(R, f), "utf8"));
const raw = J("data/card-flows.json"), flows = Array.isArray(raw.flows) ? raw.flows : Object.values(raw.flows);
const cr = J("data/cards.json"), cards = new Map((Array.isArray(cr) ? cr : cr.cards).map(c => [c.k, c]));
let bad = 0, all = 0;
const T = (n, ok, info) => { all++; if (!ok) bad++; console.log(`  ${ok ? "ok  " : "BŁĄD"} ${n}${ok ? "" : "  → " + JSON.stringify(info).slice(0, 900)}`); };
const items = [];
for (const f of flows) for (const e of f.effects || []) if (e.v2) {
  const c = cards.get(f.cardKey) || {}, a = (c.at || []).find(x => x.n === e.name) || {};
  items.push({ n: f.cardName || c.n, v: e.v2, src: e.srcText || (e.kind === "attack" ? a.e : c.e) || "", ctx: { d: a.d, kind: e.kind } });
}
const cl = o => JSON.parse(JSON.stringify(o));

console.log("A. Zgodność z tekstem kart");
const cnt = { same: 0, wording: 0, differs: 0, form: 0 };
for (const t of items) cnt[M.compare(t.v, t.src, t.ctx).state]++;
console.log("     ", items.length, JSON.stringify(cnt));
T("co najmniej 95% zdań jak na karcie", (cnt.same + cnt.wording) / items.length >= 0.95, cnt);

console.log("B. Każda zmiana jest widoczna w zdaniu albo zgłoszona w missing");
const mut = {
  n: x => typeof x.n === "number" && (x.n += 1), target: x => { x.target = x.target === "opp_player" ? "own_player" : "opp_player"; },
  cond: x => x.cond && (x.cond = x.cond === "Burned" ? "Asleep" : "Burned"), what: x => x.what && (x.what = "zzz"),
  op: x => x.op && (x.op = "zzz"), count: x => x.count && (x.count += 1), may: x => { if (x.may) delete x.may; else x.may = true; },
  scale: x => x.scale && (x.scale.per = "zzz"), filter: x => x.filter && (x.filter = "Item"), to: x => x.to && (x.to = "zzz"), from: x => typeof x.from === "string" && (x.from = "zzz"),
  up_to: x => { if (x.up_to) delete x.up_to; else x.up_to = true; }, players: x => x.players && (x.players = "zzz"), owner: x => x.owner && (x.owner = "own"),
  condition: x => { x.condition = { subject: "zzz", predicate: "zzz" }; }, nowe_pole: x => { x.zzz = 1; }, akcja: x => { x.action = "zzz"; },
};
const silent = {}; let prob = 0;
for (const t of items) {
  const b = M.compare(t.v, t.src, t.ctx), key = r => r.text + "|" + r.g.missing.join();
  for (const [m, f] of Object.entries(mut)) t.v.effects.forEach((_, i) => {
    if (b.g.forms[i]) return; /* formularz i tak pokazuje wszystkie pola */ const v = cl(t.v), before = JSON.stringify(v); f(v.effects[i]); if (JSON.stringify(v) === before) return;
    prob++; if (key(M.compare(v, t.src, t.ctx)) === key(b)) (silent[m] = silent[m] || []).push(`${t.n}#${i} ${t.v.effects[i].action}`);
  });
  const top = [v => { v.flip = v.flip ? null : { n: 1 }; }, v => { v.condition = { subject: "zzz", predicate: "zzz" }; }, v => { v.requires = { subject: "zzz", predicate: "zzz" }; }, v => { v.zzz = 1; }, v => v.when && v.when.window && (v.when.window = "zzz")];
  top.forEach((f, i) => { const v = cl(t.v), before = JSON.stringify(v); f(v); if (JSON.stringify(v) === before) return; prob++; if (key(M.compare(v, t.src, t.ctx)) === key(b)) (silent["góra" + i] = silent["góra" + i] || []).push(t.n); });
}
T(`${prob} zmian, żadna nie przeszła po cichu`, !Object.keys(silent).length, Object.fromEntries(Object.entries(silent).map(([k, L]) => [k, [L.length, ...new Set(L.map(s => s))].slice(0, 9)])));

console.log("C. Przypadki");
const one = (e, o, ctx) => M.compare({ effects: [{ i: 0, ...e }], ...o }, "", { d: "10", kind: "attack", ...ctx }).text;
T("rywal dobiera", one({ action: "draw", target: "opp_player", n: 3 }) === "Your opponent draws 3 cards.", one({ action: "draw", target: "opp_player", n: 3 }));
T("nieznane działanie daje formularz, nie wyjątek", /form/.test(one({ action: "zzz", target: "opp_active" })));
T("split nie łączy stanów", M.sentences({ effects: [{ action: "status", target: "opp_active", cond: "Burned" }, { action: "status", target: "opp_active", cond: "Poisoned" }] }, { split: 1 }).steps.length === 2);
T("grupy obejmują każdy krok dokładnie raz", items.every(t => { const g = M.sentences(t.v, { ...t.ctx, split: 1 }).groups.flat().sort((a, b) => a - b); return JSON.stringify(g) === JSON.stringify(t.v.effects.map((_, i) => i)); }), items.filter(t => JSON.stringify(M.sentences(t.v, { ...t.ctx, split: 1 }).groups.flat().sort((a, b) => a - b)) !== JSON.stringify(t.v.effects.map((_, i) => i))).map(t => t.n).slice(0, 8));
console.log(bad ? `\n${bad} z ${all} BŁĘDÓW` : `\nOK ${all}/${all}`);
process.exit(bad ? 1 : 0);
