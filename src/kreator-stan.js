// Kreator kart: stan bez widoku – szablony, szkic, cofnij/ponów i bezpieczny zapis karty.
import * as KL from "./klocki.js";
import * as KF from "./kreator-foto.js";
import { tekstV2, dodaje, mnozyV2 } from "./kreator-v2.js";
export { dodaje };

export const DRAFT_KEY = "ptcg-kreator-draft-v1";
const cl = o => JSON.parse(JSON.stringify(o));

export function starterTemplate(typ = "pokemon") {
  if (typ === "supporter") return { schema: "fancard/v1", typ: "supporter", n: "Tosia's Cheer", autor: "Tosia", e: "Draw 3 cards.", epl: "Dobierz 3 karty.", il: { rodzaj: "biblioteka", id: "st-fighting-1", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "dobierz_trener", ile: 3 }] };
  if (typ === "item") return { schema: "fancard/v1", typ: "item", n: "Super Snack", autor: "Tosia", e: "Heal 40 damage from 1 of your Pokémon.", epl: "Wylecz 40 obrażeń z 1 swojego Pokémona.", il: { rodzaj: "biblioteka", id: "ace-fighting-3", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "leczenie_trener", ile: 40 }] };
  if (typ === "tool") return { schema: "fancard/v1", typ: "tool", n: "Lucky Scarf", autor: "Tosia", e: "The Pokémon this card is attached to gets +30 HP.", epl: "Pokémon z tym narzędziem ma +30 PŻ.", il: { rodzaj: "biblioteka", id: "ace-psychic-3", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "tool_hp", ile: 30 }] };
  if (typ === "stadium") return { schema: "fancard/v1", typ: "stadium", n: "Tosia's Arena", autor: "Tosia", t: "Fire", e: "Each Stage 2 Pokémon in play (both yours and your opponent's) gets -30 HP.", epl: "Każdy Pokémon Stage 2 w grze ma o 30 PŻ mniej.", il: { rodzaj: "biblioteka", id: "stad-fire-3", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "stadion_hp_stage2", ile: 30 }] };
  return {
    schema: "fancard/v1", typ: "pokemon", n: "Tosia's Sparky", autor: "Tosia",
    etap: "Basic", odmiana: null, ewolucja: null,
    hp: 90, t: "Lightning", w: "Fighting", rc: 1,
    ab: [],
    at: [{ n: "Spark Jump", cost: ["Lightning", "Colorless"], d: "40", e: "", klocki: [] }],
    il: { rodzaj: "biblioteka", id: "st-elec-1", kadr: [0.5, 0.5, 1] },
    portret: ""
  };
}

export const mnozy = a => (a.v2 ? mnozyV2(a.v2) : (a.klocki || []).find(b => b.id === "za_energie" || b.id === "monety_x"));
/* Efekty, które ustawiają albo zwiększają obrażenia: silnik liczy tylko jeden taki na atak. */
const DMG = ["wiecej_za", "wiecej_gdy", "monety_x", "za_energie"];
/* Zamiana z Ławką: kolce po ataku znikają po zejściu z Aktywnego, a obrażenia na Ławkę to drugi wybór naraz, którego silnik nie obsłuży. */
export const gryzaSie = (x, y) => x !== y && (DMG.includes(x) && DMG.includes(y) || ["kolce_atak,zamiana_atak", "lawka,zamiana_atak", "item_prime,zamien_aktywnego"].includes([x, y].sort().join()));
/* Teksty EN/PL i siła karty wynikają z klocków. */
export function syncCardFromBlocks(state, catalog) {
  const texts = KL.renderCardTexts(state, catalog); for (const [L, kd] of [[texts.at, "attack"], [texts.ab, "ability"]]) for (const a of L || []) if (a.v2) { a.klocki = []; a.e = tekstV2(a.v2, kd, a.d); }
  if ((state.typ || "pokemon") === "pokemon") {
    // „za każdą Energię” i rzuty monetą zastępują obrażenia ataku: na karcie jest wtedy np. 60×
    state.at = texts.at.map(a => { const z = mnozy(a), d = String(a.d ?? ""); return z ? { ...a, d: (z.id === "monety_x" ? z.za : z.ile) + "×" } : d.includes("×") ? { ...a, d: d.replace("×", "") } : a; });
    state.ab = texts.ab;
  } else {
    if (state.v2 && !["item", "supporter"].includes(state.typ)) delete state.v2; if (state.v2) state.klocki = [];
    state.e = state.v2 ? tekstV2(state.v2, "trainer", "") : texts.e;
    if (!KL.ACE_TYP.includes(state.typ)) delete state.ace; else if (KL.aceKlocek(state, KL.byId(catalog))) state.ace = true; else if (!state.ace) delete state.ace;
    if (!state.v2) state.epl = texts.epl;
  }
  state.moc = KL.calcPower(state, catalog);
}

/* Szkic z historią. change(fn, grupa): kolejne zmiany z tą samą grupą (pisanie nazwy, suwak) to jeden krok cofania.
   Wartość z get() jest tylko do czytania; każda zmiana idzie przez change() albo replace(). */
export function createStore({ storage = null, key = DRAFT_KEY, max = 50, start = null } = {}) {
  let state = null, undo = [], redo = [], grupa = null, zapisany = true; const subs = new Set();
  try { const d = JSON.parse(storage && storage.getItem(key)); if (d && d.typ) state = d; } catch {}
  if (!state) state = start ? start() : starterTemplate("pokemon");
  const keep = () => { try { if (storage) storage.setItem(key, JSON.stringify(state)); zapisany = true; } catch { zapisany = false; } for (const f of subs) f(state); };
  const krok = () => { undo.push(cl(state)); if (undo.length > max) undo.shift(); redo = []; };
  const cofnij = (z, na) => { if (!z.length) return false; na.push(cl(state)); state = z.pop(); grupa = null; keep(); return true; };
  return {
    get: () => state,
    change(fn, g = null) { const n = cl(state); fn(n); if (JSON.stringify(n) === JSON.stringify(state)) return false; if (!g || g !== grupa) krok(); else redo = []; grupa = g; state = n; keep(); return true; },
    replace(n) { krok(); grupa = null; state = cl(n); keep(); },
    /* bez kroku cofania: numer karty i obraz po zapisie */
    commit(n) { state = cl(n); grupa = null; keep(); },
    undo: () => cofnij(undo, redo), redo: () => cofnij(redo, undo),
    canUndo: () => undo.length > 0, canRedo: () => redo.length > 0,
    draftSaved: () => zapisany,
    subscribe(f) { subs.add(f); return () => subs.delete(f); }
  };
}

/* Najwyżej tyle własnych kart ma jedna osoba; tyle samo mieści konto (Worker: MAX_KART). Poprawka istniejącej karty przechodzi zawsze. */
export const MAX_KART = 20;

/* Zapis karty. Najpierw nowa wersja w bazie, dopiero potem usunięcie starej: błąd zapisu nie gubi karty.
   Zwraca nową kartę; `card` zostaje bez zmian, także przy wyjątku. */
export async function saveCard(card, { image, photoUrl = "", reg = null, db = KF } = {}) {
  const oldK = card.k || null, next = cl(card);
  next.k = KL.fanCardHash(next); next.ver = (next.ver || 0) + 1;
  if (db.listFanCards) { const L = await db.listFanCards(); if (L.length >= MAX_KART && !L.some(c => c.k === next.k || c.k === oldK)) throw Object.assign(new Error("limit kart"), { limit: MAX_KART }); }
  // Gotowy obraz całej karty do gry (bg() w grze czyta pr.art): bez niego karta w ręce i na planszy jest pusta.
  try { next.cardImgDataUrl = image ? await image(next) : ""; } catch { next.cardImgDataUrl = ""; }
  await db.saveFanCard(next);
  const zmiana = !!oldK && oldK !== next.k;
  if (reg) { reg.fanDodaj(next, photoUrl); if (reg.gotowe) await reg.gotowe(); if (zmiana) reg.fanPodmienWTaliach(oldK, next.k); }
  if (zmiana) { await db.deleteFanCard(oldK).catch(() => {}); if (reg) reg.fanUsun(oldK); }
  if (reg && typeof reg.syncZapisz === "function") (async () => {
    let blob = null; if (next.il && next.il.rodzaj === "zdjecie" && next.il.id) { const rec = await db.loadImage(next.il.id).catch(() => null); blob = (rec && rec.blob) || null; }
    const r = await reg.syncZapisz(next, blob);
    // stara wersja znika z konta dopiero, gdy nowa tam jest; inaczej wróciłaby przy następnym pobraniu
    if (zmiana && r && r.ok && typeof reg.syncUsun === "function") await reg.syncUsun(oldK);
  })().catch(() => {});
  return next;
}

/* Z czego składa się siła karty. Suma jest zawsze równa KL.calcPower (pilnuje tego test). p = część karty, i = numer ataku. */
export function powerParts(card, catalog) {
  const map = KL.byId(catalog), L = [], b = (x, p, i) => L.push({ typ: "klocek", id: x.id, v: KL.blockPower(map.get(x.id), x), p, i });
  if ((card.typ || "pokemon") !== "pokemon") { for (const x of card.klocki || []) b(x, "atak", 0); if (card.v2) L.push({ typ: "klocek", id: "v2", v: KL.mocV2(card.v2) * KL.krotnosc(card.v2, "trainer"), p: "atak", i: 0 }); return L; }
  L.push({ typ: "zycie", v: Math.max(0, ((Number(card.hp) || 70) - 60) / 20), p: "zycie" });
  for (const a of card.ab || []) { for (const x of a.klocki || []) b(x, "zdolnosc", 0); if (a.v2) L.push({ typ: "klocek", id: "v2", v: KL.mocV2(a.v2) * KL.krotnosc(a.v2, "ability"), p: "zdolnosc", i: 0 }); }
  (card.at || []).forEach((a, i) => { const d = parseInt(a.d, 10) || 0, o = Math.max(1, (a.cost || []).length) * 30; L.push({ typ: "obrazenia", v: Math.max(0, (d - o) / 15) + Math.min(d, o) / 30, p: "atak", i }); for (const x of a.klocki || []) b(x, "atak", i); if (a.v2) L.push({ typ: "klocek", id: "v2", v: KL.mocV2(a.v2), p: "atak", i }); });
  if (card.odmiana === "tera") L.push({ typ: "tera", v: 1, p: "zycie" });
  if (card.r) L.push({ typ: "odpornosc", v: 0.5, p: "slabosc" });
  if (card.rc === 0) L.push({ typ: "wycofanie", v: 0.8, p: "slabosc" }); else if (card.rc >= 3) L.push({ typ: "wycofanie", v: -0.5, p: "slabosc" });
  return L;
}

/* Porady dla za mocnej karty: tylko takie, które po przeliczeniu naprawdę obniżają siłę. */
export function advice(card, catalog, max = 4) {
  const teraz = KL.calcPower(card, catalog).punkty, L = [], P = (o, fn) => { const c = cl(card); if (fn(c) === false) return; const v = Math.round((KL.calcPower(c, catalog).punkty - teraz) * 10) / 10; if (v < 0) L.push({ ...o, v, fn }); };
  if ((card.typ || "pokemon") === "pokemon") {
    const at = card.at || [], dm = a => mnozy(a) ? -1 : parseInt(a.d, 10) || 0, j = at.reduce((b, a, i) => dm(a) > dm(at[b]) ? i : b, 0);
    if (at[j]) { if (dm(at[j]) > 0) P({ typ: "obrazenia", z: dm(at[j]), na: Math.max(0, dm(at[j]) - 20) }, c => { c.at[j].d = String(Math.max(0, dm(at[j]) - 20)); }); P({ typ: "koszt" }, c => { if ((c.at[j].cost || []).length > 4) return false; c.at[j].cost = [...(c.at[j].cost || []), "Colorless"]; }); }
    P({ typ: "zycie", z: +card.hp, na: Math.max(30, card.hp - 20) }, c => { c.hp = Math.max(30, c.hp - 20); });
    at.forEach((a, i) => (a.klocki || []).forEach((b, n) => { if (b.id === "stan" && !b.moneta) P({ typ: "moneta", stan: b.stan }, c => { c.at[i].klocki[n].moneta = true; }); }));
    at.forEach((a, i) => (a.klocki || []).forEach((b, n) => P({ typ: "bez", id: b.id }, c => { usunKlocek(c, i, n); })));
  } else (card.klocki || []).forEach((b, n) => P({ typ: "bez", id: b.id }, c => { usunKlocek(c, 0, n); }));
  return L.sort((a, b) => (a.typ === "bez") - (b.typ === "bez") || a.v - b.v).slice(0, max);
}
/* Usunięcie ostatniego klocka czyści też jego tekst; bez tego zostałby na karcie opis efektu, którego nie ma. */
export function usunKlocek(c, i, n) {
  const x = (c.typ || "pokemon") === "pokemon" ? c.at[i] : c; x.klocki.splice(n, 1); if (!x.klocki.length) { x.e = ""; x.epl = ""; }
}
