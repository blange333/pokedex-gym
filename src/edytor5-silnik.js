/* Edytor CardFlow v2: szkic w silniku gry (przeliczenie, stół próbny, 16 partii) i zapis szkicu na serwer. */
import { sentences, plain } from "./cardflow-zdania.js";
import { loadAdapter, recalcDraft, compareInEngine, sandboxWithDraft } from "./edytor-m3.js";
const cl = o => JSON.parse(JSON.stringify(o)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* Adapter sprawdza opis z jego zdaniami. Po edycji stare zdania już nie pasują, więc do przeliczenia idą zdania z bieżących klocków.
   W zapisie `sentences` zostaje tekst karty. */
export function forEngine(c, v) {
  if (c.v && same(v, c.v)) return v;
  const g = sentences(v, { d: c.d, kind: c.kd }); if (g.missing.length) return v;
  const w = cl(v), E = w.effects, cz = E[0] && E[0].when; /* wspólny czas trwania wszystkich kroków silnik czyta tylko z góry opisu */
  if (cz && cz.type === "lasting" && (!w.when || w.when.type === "on_use") && E.every(x => same(x.when, cz))) { w.when = cz; for (const x of E) delete x.when; }
  w.sentences = g.steps.map(plain); w.effects.forEach((x, i) => { x.sentence = Math.max(0, g.groups.findIndex(q => q.includes(i))); }); return w;
}
export function baseFlow(c, card, W = window) {
  if (c.flow) return cl(c.flow);
  const f = typeof W.cardToFlow === "function" ? W.cardToFlow(card) : null;
  return { schema: "cardflow/v1.1", cardKey: card.k, cardName: card.n, source: "manual", effects: ((f && f.effects) || []).map(e => ({ id: e.id, kind: e.kind, name: e.name, srcText: e.srcText, nodes: (e.nodes || []).map(n => ({ id: n.id, cat: n.cat, op: n.op, params: n.params || {}, x: n.x, y: n.y })), edges: e.edges || [] })) };
}
export function effectAt(flow, c) {
  let i = c.flow ? c.ix : flow.effects.findIndex(e => e.kind === c.kd && e.name === c.en); if (i < 0) i = flow.effects.findIndex(e => e.kind === c.kd && e.srcText === c.src);
  if (i < 0) { const ids = new Set(flow.effects.map(e => e.id)); let n = flow.effects.length + 1; while (ids.has("e" + n)) n++; flow.effects.push({ id: "e" + n, kind: c.kd, name: c.en, srcText: c.src, nodes: [{ id: "n1", cat: "trigger", op: c.kd === "attack" ? "onAttack" : "onPlay", params: {}, x: 0, y: 0 }, { id: "n2", cat: "raw_unparsed", op: "raw", params: { text: c.src.slice(0, 1500) }, x: 1, y: 0 }], edges: [{ from: "n1", out: "flow", to: "n2", in: "flow" }] }); i = flow.effects.length - 1; }
  return i;
}
/* Talia próbna dla Pokémona: cała linia ewolucji po 4, Trenerzy z talii wzorcowej i Energia pod koszty ataków.
   Zwykła talia wzorcowa często nigdy nie zagrałaby tej karty i porównanie nic by nie sprawdziło. */
export function testList(card, cards, base) {
  if (card.c !== "P" || base.some(x => x && x.k === card.k)) return null;
  const line = [card]; for (let x = card; x.ev && line.length < 3;) { const p = cards.find(y => y.c === "P" && y.n === x.ev && y.stage !== x.stage); if (!p) return null; line.push(p); x = p; }
  const en = cards.filter(x => x.c === "E" && x.basicE), cost = (card.at || []).flatMap(a => a.cost || []).filter(t => t !== "Colorless"), of = t => en.find(e => e._etype === t || (e.n || "").includes(t)), need = [...new Set(cost.length ? cost : card.t || [])].map(of).filter(Boolean); if (!need.length) need.push(en[0]);
  const P = line.flatMap(x => [x, x, x, x]), T = base.filter(x => x && x.c === "T").slice(0, 60 - P.length - 18), L = [...P, ...T]; for (let i = 0; L.length < 60; i++) L.push(need[i % need.length]); return L;
}
export async function engine(cards) {
  const ad = await loadAdapter(), BY = new Map(cards.map(c => [c.k, c])), X = window.FLOWX;
  const recalc = (c, v) => { try { return recalcDraft(ad, BY.get(c.k), { kind: c.kd, name: c.en }, forEngine(c, v), X); } catch (e) { return { ok: false, why: String(e && e.message || e) }; } };
  /* przepływ karty ze wszystkimi szkicami tej karty: L = [[efekt, opis v2]] */
  function flowWith(L) {
    const c0 = L[0][0], f = baseFlow(c0, BY.get(c0.k)); f.approved = true;
    for (const [c, v] of L) { const r = recalc(c, v); if (!r.ok) return { ok: false, why: r.why }; const i = effectAt(f, c); f.effects[i] = { ...r.effect, id: f.effects[i].id, name: c.en, kind: c.kd }; }
    return { ok: true, flow: f };
  }
  /* Świeży efekt do gry: klocki silnika przeliczone z opisu v2, tekst karty i sam opis bez zmian. */
  function fresh(c, e) {
    const r = recalc(c, e.v2); if (!r.ok) return { ok: false, why: r.why };
    const o = { ...e, sents: Array.isArray(e.sents) && e.sents.length ? e.sents : (e.v2.sentences || []).map(t => ({ t, st: "ok" })), v2stale: false }; for (const k of ["nodes", "edges", "cols", "rows", "status", "requires", "onlyIf", "restrictions"]) if (r.effect[k] === undefined) delete o[k]; else o[k] = cl(r.effect[k]);
    delete o.draft; const q = X.compile(BY.get(c.k), typeof window.fxPre === "function" ? window.fxPre(cl(o)) : cl(o), "approve"); return q && q.ok ? { ok: true, effect: o } : { ok: false, why: (q && q.why) || "" };
  }
  function domknij(f) {
    const N = f.effects.flatMap(e => e.nodes || []), F = [["gate", n => n.op === "gate"], ["res", n => n.op === "did" || n.op === "may"], ["scale", n => n.params && n.params.scale], ["window", n => n.op === "lasting"]];
    f.schema = "cardflow/v1.1"; if (f.effects.some(e => e.v2)) { f.ir = "1.1g"; f.features = F.filter(([, t]) => N.some(t)).map(([k]) => k); }
  }
  /* Propozycja przyjęta przez administratora -> opis karty gotowy do pliku gry (tools/propozycje/wgraj.mjs). flow = opis po wcześniejszych propozycjach tej karty. */
  function release(c, v2, flow) {
    const f = cl(flow || baseFlow(c, BY.get(c.k))), i = c.flow || flow ? Math.max(0, f.effects.findIndex((e, n) => c.flow ? n === c.ix : e.kind === c.kd && e.name === c.en)) : effectAt(f, c), r = fresh(c, { ...f.effects[i], v2: cl(v2) }); if (!r.ok) return { ok: false, why: r.why };
    f.effects[i] = r.effect; domknij(f); f.approved = true; for (const k of ["source", "rev", "updatedAt"]) delete f[k]; return { ok: true, flow: f };
  }
  /* Zatwierdzenie karty do gry: tylko po kliknięciu człowieka. items = wszystkie efekty tej karty, takie, jakie człowiek widział.
     Samo approved:true zostawiłoby w grze stare klocki szkicu, więc każdy zmieniony opis jest tu przeliczany. */
  async function approve(items) {
    const c0 = items[0], url = "api/card-flows/" + encodeURIComponent(c0.k), g = await fetch(url, { cache: "no-store" }); if (!g.ok) return { st: g.status === 404 ? "conflict" : "error" };
    const f = await g.json(); if (!c0.flow || +f.rev !== +c0.flow.rev || !same(f.effects, c0.flow.effects)) return { st: "conflict" };
    for (let i = 0; i < f.effects.length; i++) { const e = f.effects[i]; if (!e.v2stale) continue; const c = items.find(x => x.ix === i); if (!c || !e.v2) return { st: "nocompile" }; const r = fresh(c, e); if (!r.ok) return { st: "nocompile", why: r.why }; f.effects[i] = r.effect; }
    domknij(f); f.approved = true; f.source = "manual"; delete f.updatedAt;
    const body = JSON.stringify(f); if (new TextEncoder().encode(body).length > 65000) return { st: "big" };
    const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body }); if (!r.ok) return { st: r.status === 409 ? "conflict" : "error" };
    const j = await r.json().catch(() => ({})); f.rev = j.rev; f.updatedAt = j.updatedAt;
    if (X.saved) X.saved.set(c0.k, f); if (X.drafts) X.drafts.delete(c0.k); const U = window.CF11UI; if (U) { if (U.reg) delete U.reg[c0.k]; if (U.regFlow) U.regFlow(f); } return { st: "ok", flow: f };
  }
  return {
    recalc, flowWith, fresh, approve, release,
    tryOut: L => { const r = flowWith(L); return r.ok ? !!sandboxWithDraft(L[0][0].k, r.flow) : false; },
    /* po 2 partie, żeby ekran nie zamarzał; te same ziarna co jedno porównanie 16 partii */
    async compare(L, tick = () => {}) {
      const r = flowWith(L), c = L[0][0]; if (!r.ok) return { status: "nocompile" };
      const listA = testList(BY.get(c.k), cards, window.duelSide(window.tdDeck(0)).list) || undefined, o = { status: "", nGames: 16, used: 0, diffs: 0, errors: 0, changed: false };
      for (let i = 0; i < 16; i += 2) { tick(i); await new Promise(z => setTimeout(z, 20)); const q = compareInEngine(BY.get(c.k), c.flow || { effects: [] }, r.flow, { nGames: 2, seedBase: 2026 + i * 13, listA }); o.used += q.used; o.diffs += q.diffs.length; o.errors += q.errors.length; }
      o.status = o.errors ? "error" : o.diffs ? "diff" : o.used ? "nodiff" : "unused"; return o;
    }
  };
}
/* Zapis szkicu. Serwer mógł mieć nowszą wersję: jeśli opis tego efektu zmienił się od wczytania, nic nie zapisujemy. */
export async function saveDraft(c, v, card) {
  const url = "api/card-flows/" + encodeURIComponent(c.k), g = await fetch(url, { cache: "no-store" }); let d = null, rev = 0;
  if (g.ok) { d = await g.json(); rev = +d.rev || 0; } else if (g.status !== 404) return { st: "error" };
  const base = d ? { ...c, flow: d } : c, f = d || baseFlow({ ...c, flow: null }, card), i = c.flow ? c.ix : effectAt(f, { ...base, flow: null }), e = f.effects[i];
  if (!e || e.kind !== c.kd || (d && !same(e.v2 ?? null, c.v ?? null))) return { st: "conflict" };
  e.v2 = cl(v); e.v2stale = true; f.approved = false; f.source = "manual"; f.rev = rev; delete f.updatedAt;
  const body = JSON.stringify(f); if (new TextEncoder().encode(body).length > 65000) return { st: "big" };
  const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body }); if (!r.ok) return { st: r.status === 409 ? "conflict" : "error" };
  const j = await r.json().catch(() => ({})); f.rev = j.rev; f.updatedAt = j.updatedAt;
  const X = window.FLOWX; if (X) { if (X.drafts) X.drafts.set(c.k, f); if (X.saved) X.saved.delete(c.k); } return { st: "ok", flow: f, ix: i };
}
