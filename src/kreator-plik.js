// Kreator kart: plik z kartami (eksport i import). Plik może pochodzić od kogokolwiek, więc import buduje kartę od nowa z dozwolonych pól.
import * as KL from "./klocki.js";
import * as KF from "./kreator-foto.js";
import * as KV from "./karta-widok.js";
import { czysty } from "./kreator-v2.js";

const TYP = "pokedex-karty", MAX_PLIK = 40 * 1024 * 1024, MAX_KART = 300, MAX_OBRAZ = 200 * 1024;

export async function kartyDoPliku(karty) {
  const L = [];
  for (const c of karty) {
    const { cardImgDataUrl, updated, moc, ...karta } = JSON.parse(JSON.stringify(c)), obrazy = {};
    for (const id of [karta.il && karta.il.rodzaj === "zdjecie" && karta.il.id, /^po-/.test(karta.portret || "") && karta.portret]) if (id) { const r = await KF.loadImage(id); if (!r || !r.blob) throw new Error("brak obrazu " + id); obrazy[id] = await KF.blobToDataUrl(r.blob); }
    L.push({ karta, obrazy });
  }
  return new Blob([JSON.stringify({ typ: TYP, wersja: 1, karty: L })], { type: "application/json" });
}

const tekst = (x, max) => (typeof x === "string" ? x.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : ""), typE = x => (KV.TYPY.includes(x) ? x : null), lb = (x, a, b) => Math.min(b, Math.max(a, Math.round(Number(x)) || 0));
/* tylko klocki z katalogu, w dobrym miejscu i z dozwolonymi wartościami; brakujące pole dostaje wartość domyślną */
function klocki(L, map, gdzie, max) {
  const o = []; for (const b of Array.isArray(L) ? L : []) { const s = b && map.get(b.id); if (!s || !s.gdzie.includes(gdzie) || o.some(x => x.id === s.id)) throw new Error("nieznany efekt"); const x = { id: s.id }; for (const p of Object.keys(s.pola || {})) x[p] = b[p] === undefined ? s.domyslne[p] : b[p]; if (KL.validateBlock(s, x).length) throw new Error("zła wartość efektu"); o.push(x); } if (o.length > max) throw new Error("za dużo efektów"); return o;
}
async function obraz(id, obrazy, wz) {   // własne zdjęcie: poprawny identyfikator, znany format, da się otworzyć
  if (!wz.test(id)) throw new Error("zły obraz"); const u = obrazy && obrazy[id]; if (typeof u !== "string" || !/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(u) || u.length > MAX_OBRAZ * 1.4) throw new Error("zły obraz");
  const img = await KF.loadImgElement(u); if (!img.naturalWidth || img.naturalWidth > 2000 || img.naturalHeight > 2000) throw new Error("zły obraz"); const b = Uint8Array.from(atob(u.slice(u.indexOf(",") + 1)), z => z.charCodeAt(0));
  if (!(await KF.loadImage(id))) await KF.saveImage(id, new Blob([b], { type: /^data:(image\/\w+)/.exec(u)[1] }), {}); return id;
}
async function karta(w, { map, obrazy: IL, portrety: PO }) {
  const c = w && w.karta; if (!c || typeof c !== "object") throw new Error("brak karty"); const typ = ["pokemon", "supporter", "item", "tool", "stadium"].includes(c.typ) ? c.typ : ""; if (!typ) throw new Error("zły rodzaj");
  const n = tekst(c.n, 40); if (!n) throw new Error("brak nazwy"); const o = { schema: "fancard/v1", typ, n, autor: tekst(c.autor, 40) }, il = c.il || {}, kadr = Array.isArray(il.kadr) && il.kadr.length === 3 && il.kadr.every(Number.isFinite) ? il.kadr.map(Number) : [0.5, 0.5, 1];
  if (il.rodzaj === "zdjecie") o.il = { rodzaj: "zdjecie", id: await obraz(String(il.id), w.obrazy, /^img-[\w-]{1,60}$/), kadr }; else if (IL.includes(il.id)) o.il = { rodzaj: "biblioteka", id: il.id, kadr }; else throw new Error("zły obraz");
  if (typ !== "pokemon") { const t = typE(c.t); if (t && typ === "stadium") o.t = t; if (c.v2 && ["item", "supporter"].includes(typ)) { o.klocki = []; o.v2 = czysty(c.v2); } else o.klocki = klocki(c.klocki, map, typ, 2); if (!o.klocki.length && !o.v2) throw new Error("karta bez efektu"); if (KL.ACE_TYP.includes(typ) && (c.ace === true || KL.aceKlocek(o, map))) o.ace = true; o.e = o.epl = ""; return o; }
  o.etap = ["Basic", "Stage 1", "Stage 2"].includes(c.etap) ? c.etap : "Basic"; o.odmiana = ["ex", "tera", "mega"].includes(c.odmiana) ? c.odmiana : null; o.ewolucja = o.etap === "Basic" ? null : tekst(c.ewolucja, 40) || null; if (o.etap !== "Basic" && !o.ewolucja) throw new Error("brak poprzednika");
  o.hp = Math.round(lb(c.hp, 30, 380) / 10) * 10; o.t = typE(c.t) || "Colorless"; o.w = typE(c.w); if (typE(c.r) && c.r !== o.w) o.r = c.r; o.rc = lb(c.rc, 0, 4);
  o.at = (Array.isArray(c.at) ? c.at : []).slice(0, 2).map(a => ({ n: tekst(a && a.n, 40) || "Attack", cost: (Array.isArray(a.cost) ? a.cost : []).filter(typE).slice(0, 5), d: String(lb(parseInt(a.d, 10), 0, 260)), e: "", epl: "", ...(a.v2 ? { klocki: [], v2: czysty(a.v2) } : { klocki: klocki(a.klocki, map, "atak", 2) }) })); if (!o.at.length) throw new Error("brak ataku");
  o.ab = (Array.isArray(c.ab) ? c.ab : []).slice(0, 1).map(a => ({ n: tekst(a && a.n, 40) || "Ability", e: "", epl: "", ...(a.v2 ? { klocki: [], v2: czysty(a.v2) } : { klocki: klocki(a.klocki, map, "zdolnosc", 1) }) })).filter(a => a.klocki.length || a.v2); if (o.ab.length) o.at = o.at.slice(0, 1);
  o.portret = PO.includes(c.portret) ? c.portret : /^po-/.test(c.portret || "") ? await obraz(String(c.portret), w.obrazy, /^po-[\w-]{1,60}$/) : ""; return o;
}
/* Zwraca { karty, zle }. Zły plik = wyjątek; pojedyncza zła karta tylko podnosi licznik, reszta się wczytuje. */
export async function kartyZPliku(plik, { kat, obrazy, portrety }) {
  if (plik.size > MAX_PLIK) throw new Error("za duży plik"); const d = JSON.parse(await plik.text()); if (!d || d.typ !== TYP || !Array.isArray(d.karty)) throw new Error("to nie plik z kartami");
  const map = KL.byId(kat), karty = []; let zle = Math.max(0, d.karty.length - MAX_KART); for (const w of d.karty.slice(0, MAX_KART)) try { karty.push(await karta(w, { map, obrazy, portrety })); } catch (e) { console.warn("import karty:", e.message); zle++; } return { karty, zle };
}
