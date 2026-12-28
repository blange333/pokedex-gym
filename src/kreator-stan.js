// Kreator kart: stan bez widoku – szablony, szkic, cofnij/ponów i bezpieczny zapis karty.
import * as KL from "./klocki.js";
import * as KF from "./kreator-foto.js";

export const DRAFT_KEY = "ptcg-kreator-draft-v1";
const cl = o => JSON.parse(JSON.stringify(o));

export function starterTemplate(typ = "pokemon") {
  if (typ === "supporter") return { schema: "fancard/v1", typ: "supporter", n: "Tosia's Cheer", autor: "Tosia", e: "Draw 3 cards.", epl: "Dobierz 3 karty.", il: { rodzaj: "biblioteka", id: "league-1", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "dobierz_trener", ile: 3 }] };
  if (typ === "item") return { schema: "fancard/v1", typ: "item", n: "Super Snack", autor: "Tosia", e: "Heal 40 damage from 1 of your Pokémon.", epl: "Wylecz 40 obrażeń z 1 swojego Pokémona.", il: { rodzaj: "biblioteka", id: "grass-3", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "leczenie_trener", ile: 40 }] };
  if (typ === "tool") return { schema: "fancard/v1", typ: "tool", n: "Lucky Scarf", autor: "Tosia", e: "The Pokémon this card is attached to gets +30 HP.", epl: "Pokémon z tym narzędziem ma +30 PŻ.", il: { rodzaj: "biblioteka", id: "water-3", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "tool_hp", ile: 30 }] };
  if (typ === "stadium") return { schema: "fancard/v1", typ: "stadium", n: "Tosia's Arena", autor: "Tosia", t: "Fire", e: "Each Stage 2 Pokémon in play (both yours and your opponent's) gets -30 HP.", epl: "Każdy Pokémon Stage 2 w grze ma o 30 PŻ mniej.", il: { rodzaj: "biblioteka", id: "fire-3", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "stadion_hp_stage2", ile: 30 }] };
  return {
    schema: "fancard/v1", typ: "pokemon", n: "Tosia's Sparky", autor: "Tosia",
    etap: "Basic", odmiana: null, ewolucja: null,
    hp: 90, t: "Lightning", w: "Fighting", rc: 1,
    ab: [],
    at: [{ n: "Spark Jump", cost: ["Lightning", "Colorless"], d: "40", e: "", klocki: [] }],
    il: { rodzaj: "biblioteka", id: "elec-3", kadr: [0.5, 0.5, 1] },
    portret: ""
  };
}

/* Szkic z historią. change(fn, grupa): kolejne zmiany z tą samą grupą (pisanie nazwy, suwak) to jeden krok cofania.
   Wartość z get() jest tylko do czytania; każda zmiana idzie przez change() albo replace(). */
export function createStore({ storage = null, key = DRAFT_KEY, max = 50 } = {}) {
  let state = null, undo = [], redo = [], grupa = null, zapisany = true; const subs = new Set();
  try { const d = JSON.parse(storage && storage.getItem(key)); if (d && d.typ) state = d; } catch {}
  if (!state) state = starterTemplate("pokemon");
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

/* Zapis karty. Najpierw nowa wersja w bazie, dopiero potem usunięcie starej: błąd zapisu nie gubi karty.
   Zwraca nową kartę; `card` zostaje bez zmian, także przy wyjątku. */
export async function saveCard(card, { image, photoUrl = "", reg = null, db = KF } = {}) {
  const oldK = card.k || null, next = cl(card);
  next.k = KL.fanCardHash(next); next.ver = (next.ver || 0) + 1;
  // Gotowy obraz całej karty do gry (bg() w grze czyta pr.art): bez niego karta w ręce i na planszy jest pusta.
  try { next.cardImgDataUrl = image ? await image(next) : ""; } catch { next.cardImgDataUrl = ""; }
  await db.saveFanCard(next);
  const zmiana = !!oldK && oldK !== next.k;
  if (reg) { reg.fanDodaj(next, photoUrl); if (zmiana) reg.fanPodmienWTaliach(oldK, next.k); }
  if (zmiana) { await db.deleteFanCard(oldK).catch(() => {}); if (reg) reg.fanUsun(oldK); }
  if (reg && typeof reg.syncZapisz === "function") (async () => {
    let blob = null; if (next.il && next.il.rodzaj === "zdjecie" && next.il.id) { const rec = await db.loadImage(next.il.id).catch(() => null); blob = (rec && rec.blob) || null; }
    const r = await reg.syncZapisz(next, blob);
    // stara wersja znika z konta dopiero, gdy nowa tam jest; inaczej wróciłaby przy następnym pobraniu
    if (zmiana && r && r.ok && typeof reg.syncUsun === "function") await reg.syncUsun(oldK);
  })().catch(() => {});
  return next;
}
