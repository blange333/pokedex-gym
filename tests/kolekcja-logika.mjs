// Testy backendu kolekcji w przeglądarce (src/js/19a-konta-lokalne.js), node, bez sieci i bez DOM-u.
// 1) scenariusze z test_gym_konta.py (kolekcja, talie, import, zajete, gdzie, ustawienia)
// 2) test różnicowy: losowe ciągi operacji na Pythonie (gym_konta.py serwera domowego, podproces, katalog tymczasowy) i w JS, porównanie odpowiedzi
//    (gdy gym_konta.py niedostępny, np. w CI, ta część jest pomijana z komunikatem)
// 3) synchronizacja: 404, offline, 409, dwa urządzenia, pierwsze wpisanie kodu, uszkodzony zapis, dziennik po przeładowaniu
// Użycie: node tests/kolekcja-logika.mjs [--ciagi=300] [--ops=30] [--ziarno=1]   (GYM_KONTA=ścieżka do gym_konta.py; KARTY_JSON=cards.json do części na prawdziwych kartach)
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import vm from "node:vm"; import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith("--")).map(a => { const [k, v] = a.slice(2).split("="); return [k, v ?? "1"]; }));   // --tylkoNowe: tylko sekcje 4-5 (dowód czerwieni na starej wersji)
const N_CIAGOW = +(opt.ciagi || 300), N_OPS = +(opt.ops || 30), ZIARNO = +(opt.ziarno || 1);
const KOD = fs.readFileSync(path.resolve(opt.kod || path.join(ROOT, "src/js/19a-konta-lokalne.js")), "utf8");   // --kod=plik: testy na innej wersji modułu (dowód, że nowe testy są czerwone na starej)

let ok = 0, zle = 0; const bledy = [];
function t(warunek, opis, szczegol) { if (warunek) ok++; else { zle++; bledy.push(opis + (szczegol !== undefined ? " :: " + String(szczegol).slice(0, 400) : "")); } }
const kan = x => JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v)) ? Object.fromEntries(Object.keys(v).sort().map(q => [q, v[q]])) : v);
const rowne = (a, b, opis) => t(kan(a) === kan(b), opis, kan(a) + "  !=  " + kan(b));

// ---- ładowanie modułu w piaskownicy bez DOM-u (jak klasyczny <script>) ----
function zaladuj() {
  const sb = { console, setTimeout, clearTimeout }; sb.window = sb; vm.createContext(sb); vm.runInContext(KOD, sb, { filename: "19a-konta-lokalne.js" });
  return sb;
}
const SB = zaladuj();
t(!!SB.KONTA_LOK && ["api", "init", "stan", "naZmiane", "wyslijTeraz"].every(f => typeof SB.KONTA_LOK[f] === "function"), "interfejs window.KONTA_LOK");
const pusc = async () => { for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r)); };

// ---- karty (fixture jak w test_gym_konta.py + kilka dodatkowych) ----
const CARDS = { cards: [
  { k: "pika", n: "Pikachu", c: "P", stage: "Basic", prints: [{ id: "s1-1" }, { id: "s2-9" }] },
  { k: "raich", n: "Raichu", c: "P", stage: "Stage 1", prints: [{ id: "s1-2" }] },
  { k: "abra1", n: "Abra", c: "P", stage: "Basic", prints: [{ id: "s1-3" }] },
  { k: "abra2", n: "Abra", c: "P", stage: "Basic", prints: [{ id: "s3-3" }] },
  { k: "pot", n: "Potion", c: "T", sub: "Item", prints: [{ id: "s1-10" }] },
  { k: "ace1", n: "Ace One", c: "T", sub: "Item", ace: true, prints: [{ id: "s1-20" }] },
  { k: "ace2", n: "Ace Two", c: "T", sub: "Item", ace: true, prints: [{ id: "s1-21" }] },
  { k: "fire", n: "Basic Fire Energy", c: "E", sub: "Basic", basicE: true, prints: [{ id: "e-1" }, { id: "e-2" }] },
  { k: "wat", n: "Basic Water Energy", c: "E", sub: "Basic", basicE: true, prints: [{ id: "w-1" }] },
  { k: "ball", n: "Poke Ball", c: "T", sub: "Item", prints: [{ id: "s1-30" }, { id: "s2-30" }, { id: "s3-30" }] },
  { k: "boss", n: "Boss", c: "T", sub: "Supporter", prints: [{ id: "s1-40" }] },
  { k: "char", n: "Charmander", c: "P", stage: "Basic", prints: [{ id: "s1-50" }, { id: "s2-50" }] },
  { k: "sdE", n: "Special Energy", c: "E", sub: "Special", prints: [{ id: "s1-60" }] },
] };
const PIDS = CARDS.cards.flatMap(c => c.prints.map(p => p.id)), KEYS = CARDS.cards.map(c => c.k);

function pamiecLS() { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; }
function zegarTestowy(start = 1_000_000_000) {
  const z = { t: start, q: [], id: 1 };
  z.czas = { teraz: () => z.t, setTimeout: (f, ms) => { const id = z.id++; z.q.push({ id, at: z.t + ms, f }); return id; }, clearTimeout: id => { z.q = z.q.filter(x => x.id !== id); } };
  z.przesun = async ms => { const koniec = z.t + ms; for (;;) { z.q.sort((a, b) => a.at - b.at); const n = z.q[0]; if (!n || n.at > koniec) break; z.q.shift(); z.t = Math.max(z.t, n.at); n.f(); await pusc(); } z.t = koniec; await pusc(); };
  return z;
}
// lokalna instancja bez serwera
function lok(karty = CARDS, extra = {}) {
  const sb = zaladuj(), z = zegarTestowy(), st = pamiecLS();
  const L = sb.KONTA_LOK.nowy({ k: karty, storage: st, czas: z.czas, zdarzenia: false, ...extra }); L.init({});
  const call = async (m, p, b) => { z.t += 1000; const r = await L.api(m, p, b); return [r.status, r.data, r]; };
  return { L, call, z, st };
}

// ======================= 1. scenariusze z test_gym_konta.py =======================
async function scenariusze() {
  const { call } = lok();
  const kol = async k => { const r = await call("PUT", "kolekcja", { karty: k }); t(r[0] === 200, "PUT kolekcja 200", JSON.stringify(r[1])); return r[1]; };
  const talia = (id, cards, own = true, nazwa = "T") => call("PUT", "talie/" + id, { nazwa, karty: cards, own });
  const reset = async () => { await call("PUT", "kolekcja", { karty: {} }); for (const id of Object.keys((await call("GET", "talie"))[1].talie)) await call("DELETE", "talie/" + id); await call("PUT", "ustawienia", { energia_bez_limitu: true }); };

  // status, 404 funkcji kont
  rowne((await call("GET", "status"))[1].zalogowany, true, "status: zawsze zalogowany");
  for (const [m, p] of [["POST", "logowanie"], ["POST", "rejestracja"], ["POST", "wylogowanie"], ["POST", "zmiana-pin"], ["POST", "albumy"], ["PUT", "albumy/a1"], ["DELETE", "albumy/a1"], ["PUT", "albumy/a/pozycje/b"], ["POST", "przenies"], ["POST", "migracja/album-domowy"], ["PATCH", "kolekcja"], ["GET", "nie-ma"]])
    t((await call(m, p, {}))[0] === 404, "404 dla " + m + " " + p);
  rowne((await call("GET", "albumy"))[1], { albumy: [] }, "albumy GET = pusta lista");
  t((await call("GET", "status"))[2].ok === true && (await call("GET", "nie-ma"))[2].ok === false, "pole ok zależy od statusu");

  // kolekcja crud
  await kol({ pika: 3, pot: 2 });
  rowne((await call("GET", "kolekcja"))[1].karty, { pika: 3, pot: 2 }, "GET kolekcja");
  t((await call("POST", "kolekcja/ustaw", { k: "pika", n: 5 }))[0] === 200, "ustaw pika 5"); t((await call("POST", "kolekcja/ustaw", { k: "pot", n: 0 }))[0] === 200, "ustaw pot 0");
  rowne((await call("GET", "kolekcja"))[1].karty, { pika: 5 }, "po ustaw");
  for (const zlaK of [{ zly: 1 }, { pika: -1 }, { pika: "3" }, { pika: 1000 }, { pika: true }, { pika: 1.5 }, { pika: null }]) t((await call("PUT", "kolekcja", { karty: zlaK }))[0] === 422, "422 kolekcja " + JSON.stringify(zlaK));
  rowne((await call("GET", "kolekcja"))[1].karty, { pika: 5 }, "błędny PUT nic nie zmienia");
  t((await call("PUT", "kolekcja", { karty: [] }))[0] === 422 && (await call("PUT", "kolekcja", {}))[0] === 422, "422 zły format kolekcji");
  t((await call("PUT", "kolekcja", [1]))[0] === 400 && (await call("PUT", "kolekcja", "nie json"))[0] === 400 && (await call("PUT", "kolekcja", null))[0] === 400, "400 zły JSON / nie obiekt");
  t((await call("POST", "kolekcja/ustaw", { k: "xx", n: 1 }))[0] === 422 && (await call("POST", "kolekcja/ustaw", { k: "pika", n: -1 }))[0] === 422, "422 ustaw");

  // dwie talie dzielą kartę przy 3
  await reset(); await kol({ pika: 3 });
  t((await talia("d1", { "s1-1": 2 }))[0] === 200, "d1 2 z 3");
  let [kod, o] = await talia("d2", { "s1-1": 2 }); const b = (o.braki || [{}])[0];
  rowne([kod, o.error, b.k, b.potrzeba, b.masz, b.dostepne, b.brakuje, b.zajete_w_innych], [409, "brak_kart", "pika", 2, 3, 1, 1, { d1: 2 }], "409 brak_kart: szczegóły");
  t((await talia("d2", { "s2-9": 1 }))[0] === 200, "drugi wydruk tej samej k: 1 dostępna"); t((await talia("d2", { "s2-9": 2 }))[0] === 409, "drugi wydruk x2 = 409");

  // usunięcie / zmniejszenie zwalnia
  await reset(); await kol({ pika: 3 }); await talia("d1", { "s1-1": 3 });
  t((await talia("d2", { "s1-1": 1 }))[0] === 409, "brak wolnej"); await talia("d1", { "s1-1": 1 });
  t((await talia("d2", { "s1-1": 2 }))[0] === 200, "zmniejszenie zwalnia"); await call("DELETE", "talie/d2");
  t((await talia("d1", { "s1-1": 3 }))[0] === 200, "usunięcie zwalnia"); await talia("d1", { "s1-2": 1 }, false);
  t((await talia("d3", { "s1-1": 3 }))[0] === 200, "d1 bez s1-1 nie zajmuje");

  // talia bez trybu nie zajmuje
  await reset(); await kol({ pika: 3 });
  t((await talia("d1", { "s1-1": 3 }, false))[0] === 200 && (await talia("d2", { "s1-1": 3 }, true))[0] === 200, "own=false nie zajmuje");
  t((await talia("d3", { "s1-1": 1 }, true))[0] === 409 && (await talia("d1", { "s1-1": 3 }, true))[0] === 409, "włączenie own sprawdza rozdział");
  await call("DELETE", "talie/d2");
  t((await talia("d1", { "s1-1": 3 }, true))[0] === 200 && (await talia("d1", { "s1-1": 3 }, false))[0] === 200 && (await talia("d2", { "s1-1": 3 }, true))[0] === 200, "przełączanie own");

  // brak karty w kolekcji, nic nie zapisano
  await reset(); [kod, o] = await talia("d1", { "s1-10": 1 });
  rowne([kod, o.braki[0].masz, o.braki[0].dostepne], [409, 0, 0], "brak karty w kolekcji"); rowne((await call("GET", "talie"))[1].talie, {}, "po 409 nic nie zapisano");

  // energia bez limitu / z limitem
  await reset(); t((await talia("d1", { "e-1": 20, "e-2": 20 }))[0] === 200, "energia bez limitu");
  t((await call("PUT", "ustawienia", { energia_bez_limitu: false }))[0] === 200, "ustawienia PUT"); t((await talia("d2", { "e-1": 1 }))[0] === 409, "energia z limitem: 409");
  await call("DELETE", "talie/d1"); await kol({ fire: 5 });
  t((await talia("d2", { "e-1": 5 }))[0] === 200 && (await talia("d4", { "e-2": 1 }))[0] === 409, "energia z limitem: 5 sztuk dzielone po k");

  // zmniejszenie kolekcji poniżej użycia = braki, nic nie znika
  await reset(); await kol({ pika: 4 }); await talia("d1", { "s1-1": 2 }, true, "Pierwsza"); await talia("d2", { "s1-1": 2 }, true, "Druga");
  o = await kol({ pika: 3 }); rowne(o.niepelne_talie.map(x => x.id), ["d2"], "starsza talia ma pierwszeństwo"); t(o.ostrzezenia && o.ostrzezenia.length === 1, "ostrzeżenie");
  let tt = (await call("GET", "talie"))[1].talie; rowne([tt.d1.niepelna, tt.d2.niepelna, tt.d2.karty, tt.d2.braki[0].brakuje], [false, true, { "s1-1": 2 }, 1], "deficyt oznaczony, karty zostają");
  await kol({}); tt = (await call("GET", "talie"))[1].talie; t(tt.d1.niepelna && tt.d2.niepelna, "pusta kolekcja: obie niepełne");
  await kol({ pika: 4 }); tt = (await call("GET", "talie"))[1].talie; t(!tt.d1.niepelna && !tt.d2.niepelna, "naprawa kolekcji");

  // naprawa deficytu
  await reset(); await kol({ pika: 4 }); await talia("d1", { "s1-1": 2 }); await talia("d2", { "s1-1": 2 }); await kol({ pika: 2 });
  t((await talia("d2", { "s1-1": 2 }))[0] === 200 && (await talia("d2", { "s1-1": 1 }))[0] === 200 && (await talia("d2", { "s1-1": 2 }))[0] === 409, "deficyt: bez wzrostu OK, wzrost 409");

  // zasady talii
  await reset();
  for (const [cards, kodO] of [[{ "s1-1": 5 }, 422], [{ "s1-3": 3, "s3-3": 2 }, 422], [{ "s1-20": 1, "s1-21": 1 }, 422], [{ zly: 1 }, 422], [{ "s1-1": 0 }, 422], [{ "s1-1": 1.5 }, 422], [{ "s1-1": true }, 422],
    ["nie-dict", 422], [{ "e-1": 100 }, 422], [{ "s1-1": 4, "s1-2": 4, "s1-10": 4, "e-1": 99, "e-2": 99 }, 422]]) t((await talia("dx", cards, false))[0] === kodO, "zasady talii " + JSON.stringify(cards));
  t((await talia("dx", { "e-1": 50, "e-2": 40 }, false))[0] === 200, "energia podstawowa bez limitu 4");
  t((await talia("d!", { "s1-1": 1 }, false))[0] === 400, "zły id 400"); t((await call("PUT", "talie/dx", { nazwa: "", karty: {}, own: false }))[0] === 422, "pusta nazwa 422");
  t((await call("PUT", "talie/dx", { nazwa: "x".repeat(61), karty: {}, own: false }))[0] === 422 && (await call("PUT", "talie/dx", { nazwa: "x".repeat(60), karty: {}, own: false }))[0] === 200, "nazwa 1-60");
  t((await call("PUT", "talie/dx", { nazwa: "  é  ", karty: {}, own: false }))[1].nazwa === "é", "nazwa: strip");

  // ocena legalności
  await reset(); [kod, o] = await talia("d1", { "s1-1": 4, "e-1": 56 }, false); rowne([o.n, o.legalna], [60, true], "legalna 60");
  [kod, o] = await talia("d2", { "s1-2": 4, "e-1": 56 }, false); t(!o.legalna && o.problemy.includes("Brak Podstawowego Pokémona."), "bez Basic");
  [kod, o] = await talia("d3", { "s1-1": 4 }, false); t(o.problemy.includes("Talia ma 4 kart (wymagane 60)."), "liczba kart");

  // import
  await reset(); await talia("stara", { "s1-1": 1 }, false);
  [kod, o] = await call("POST", "import", { talie: { stara: { name: "x", cards: { "s1-1": 1 } }, nowa: { name: "N", cards: { "s1-2": 2 } }, zla: { name: "Z", cards: { zzz: 1 } }, "bad id!": {} } });
  rowne([kod, o.zaimportowane, o.pominiete, o.odrzucone.length], [200, ["nowa"], ["stara"], 2], "import"); t((await call("GET", "talie"))[1].talie.nowa.own === false, "import = own false");
  t((await call("POST", "import", { talie: 5 }))[0] === 422, "import zły format");

  // zajęte
  await reset(); await kol({ pika: 3, pot: 1 }); await talia("d1", { "s1-1": 2 }); const z = (await call("GET", "zajete"))[1].zajete;
  rowne(z.pika, { mam: 3, zajete: 2, talie: { d1: 2 } }, "zajete pika"); t(z.pot.zajete === 0, "zajete pot");

  // gdzie
  const g = (await call("GET", "gdzie?k=pika&talia=d1"))[1];
  rowne([g.mam, g.wolne, g.w_taliach, g.talie[0].tu, g.talie[0].print], [3, 1, 2, true, "s1-1"], "gdzie");
  t((await call("GET", "gdzie?print=s1-1"))[1].k === "pika" && (await call("GET", "gdzie"))[0] === 400 && (await call("GET", "gdzie?k=xx"))[0] === 422, "gdzie: print / 400 / 422");

  // zmniejszenie poniżej użycia: skad_zabrac i zabierz_z
  await reset(); await kol({ pika: 3 }); await talia("d1", { "s1-1": 2 }, true, "Pierwsza");
  [kod, o] = await call("POST", "kolekcja/ustaw", { k: "pika", n: 0 }); rowne([kod, o.error, o.potrzeba, o.zrodla[0].id, o.zrodla[0].po], [409, "skad_zabrac", 2, "d1", 1], "skad_zabrac");
  [kod, o] = await call("POST", "kolekcja/ustaw", { k: "pika", n: 1, zabierz_z: { typ: "talia", id: "d1", print: "s1-1" } }); rowne([kod, o.zabrano], [200, [{ typ: "talia", id: "d1", print: "s1-1", n: 1 }]], "zabierz_z");
  rowne((await call("GET", "talie"))[1].talie.d1.karty, { "s1-1": 1 }, "talia po zabierz_z");
  [kod, o] = await call("POST", "kolekcja/ustaw", { k: "pika", n: 0, wymus: true }); rowne([kod, o.niepelne_talie.length], [200, 1], "wymus"); t((await call("POST", "kolekcja/ustaw", { k: "pika", n: 1, zabierz_z: {} }))[0] === 200, "n>=uzycie: zabierz_z nieczytane");

  // zabierz_z: lista źródeł, przerwanie po pokryciu potrzeby (reszta nie jest walidowana), walidacja przed
  await reset(); await kol({ pika: 4 }); await talia("d1", { "s1-1": 2 }); await talia("d2", { "s1-1": 2 });
  [kod, o] = await call("POST", "kolekcja/ustaw", { k: "pika", n: 4, zabierz_z: [{ typ: "talia", id: "d1", print: "s1-1" }, {}] }); t(kod === 200 && !o.zabrano, "n>=uzycie: zabierz_z nieczytane");
  [kod, o] = await call("POST", "kolekcja/ustaw", { k: "pika", n: 3, zabierz_z: [{ typ: "talia", id: "d1", print: "s1-1" }, {}] }); rowne([kod, o.zabrano], [200, [{ typ: "talia", id: "d1", print: "s1-1", n: 1 }]], "zabierz_z: pierwsze źródło wystarcza, drugie nieczytane");
  [kod, o] = await call("POST", "kolekcja/ustaw", { k: "pika", n: 0, zabierz_z: [{ typ: "talia", id: "d2", print: "s1-1" }, {}] }); t(kod === 422, "zabierz_z: potrzeba niepokryta, zły drugi element = 422");
  [kod, o] = await call("POST", "kolekcja/ustaw", { k: "pika", n: 0, zabierz_z: [{ typ: "talia", id: "d2", print: "s1-1" }] }); rowne([kod, o.error, o.potrzeba, o.zrodla.map(x => x.id)], [409, "skad_zabrac", 1, ["d1"]], "zabierz_z: za mało = 409, potrzeba i źródła po zdjęciu");
  rowne((await call("GET", "talie"))[1].talie.d2.karty, { "s1-1": 2 }, "409 cofa zdjęcie ze źródła (rollback)");
  t((await call("POST", "kolekcja/ustaw", { k: "pika", n: 1, zabierz_z: "x" }))[0] === 422 && (await call("POST", "kolekcja/ustaw", { k: "pika", n: 1, zabierz_z: Array(21).fill({ typ: "talia", id: "d1", print: "s1-1" }) }))[0] === 422, "zabierz_z zły format / >20");
  // odpowiedź jest kopią (mutacja nie zmienia stanu)
  const r1 = (await call("GET", "kolekcja"))[1]; r1.karty.pika = 999; t((await call("GET", "kolekcja"))[1].karty.pika !== 999, "dane to kopie");
  // dziwne klucze nie psują obiektów
  await reset(); [kod, o] = await call("PUT", "talie/__proto__", { nazwa: "P", karty: { "s1-1": 1 }, own: false }); t(kod === 200 && Object.keys((await call("GET", "talie"))[1].talie).includes("__proto__"), "id __proto__ jako zwykły klucz");
  t(({}).polluted === undefined, "brak zanieczyszczenia prototypu");
}

// ======================= 2. test różnicowy z Pythonem =======================
function los(ziarno) { let a = ziarno >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function generuj(rnd, karty, ile) {
  const k = karty.cards.map(c => c.k), p = karty.cards.flatMap(c => (c.prints || []).map(x => x.id));
  const pick = a => a[Math.floor(rnd() * a.length)], ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), sz = x => rnd() < x;
  const idt = () => pick(["d1", "d2", "d3", "d4", "d5", "10", "x_y", "d!"]);
  const ilosc = () => sz(0.04) ? pick([-1, 1000, "3", true, null, 1.5]) : sz(0.4) ? ri(0, 3) : ri(0, 9);
  const kart = () => { const o = {}; for (let i = ri(0, 7); i > 0; i--) o[sz(0.03) ? "zzz" : pick(k)] = ilosc(); return o; };
  const cards = () => { const o = {}; const dlugosc = sz(0.03) ? ri(30, 60) : sz(0.05) ? 0 : ri(1, 4); for (let i = 0; i < dlugosc; i++) o[sz(0.03) ? "nope" : pick(p)] = sz(0.03) ? pick([0, 100, true, "2"]) : sz(0.8) ? ri(1, 3) : ri(1, 9); return o; };
  const znane = {};   // id talii -> wydruki użyte wcześniej (żeby zabierz_z i zmiany talii trafiały w istniejące talie)
  const zrodlo = () => sz(0.08) ? pick([{}, { typ: "x" }, { typ: "talia" }, { typ: "talia", id: "d1", print: "nope" }, { typ: "album", id: "a1", print: pick(p) }]) : (() => { const ids = Object.keys(znane); if (ids.length && sz(0.8)) { const id = pick(ids); return { typ: "talia", id, print: pick(znane[id]) }; } return { typ: "talia", id: idt(), print: pick(p) }; })();
  const ops = [];
  { const o = {}; for (const x of k) if (sz(0.8)) o[x] = ri(1, 9); ops.push({ m: "PUT", p: "kolekcja", b: { karty: o } }); }   // start z bogatą kolekcją: więcej zapisów talii przechodzi
  for (let i = 1; i < ile; i++) {
    const r = rnd();
    if (r < 0.14) ops.push({ m: "PUT", p: "kolekcja", b: { karty: kart() } });
    else if (r < 0.34) { const b = { k: sz(0.03) ? "nope" : pick(k), n: sz(0.04) ? pick([-1, 1000, "2", true, null]) : ri(0, 8) }; if (sz(0.3)) b.zabierz_z = sz(0.7) ? zrodlo() : sz(0.1) ? "x" : sz(0.1) ? [] : Array.from({ length: ri(1, 3) }, zrodlo); if (sz(0.1)) b.wymus = pick([true, false, 1, 0, "x"]); ops.push({ m: "POST", p: "kolekcja/ustaw", b }); }
    else if (r < 0.58) { const id = idt(); const b = { nazwa: sz(0.05) ? pick(["", "   ", "x".repeat(61), null, "  Ą́  "]) : pick(["Talia", "Ala ma kota", " spacje ", "Ł"]), karty: sz(0.03) ? pick(["x", [], null]) : (znane[id] && sz(0.5) ? Object.fromEntries(znane[id].filter(() => sz(0.8)).map(x => [x, ri(1, 3)])) : cards()), own: sz(0.7) ? sz(0.6) : pick([0, 1, "", "x", null, undefined]) }; ops.push({ m: "PUT", p: "talie/" + id, b }); if (b.karty && typeof b.karty === "object" && Object.keys(b.karty).length) znane[id] = Object.keys(b.karty).filter(x => p.includes(x)); }
    else if (r < 0.66) ops.push({ m: "DELETE", p: "talie/" + idt() });
    else if (r < 0.70) { const tal = {}; for (let j = ri(0, 4); j > 0; j--) tal[idt()] = sz(0.1) ? pick([5, null, []]) : sz(0.5) ? { name: "I" + j, cards: cards() } : { nazwa: "J" + j, karty: cards() }; ops.push({ m: "POST", p: "import", b: { talie: sz(0.05) ? 5 : tal } }); }
    else if (r < 0.74) ops.push({ m: "PUT", p: "ustawienia", b: sz(0.1) ? { camp: { done: 1 } } : { energia_bez_limitu: pick([true, false, 0, 1, "", "no", null]), ...(sz(0.3) ? { auto_z_albumu: pick([true, false]) } : {}) } });
    else if (r < 0.80) ops.push({ m: "GET", p: "talie" });
    else if (r < 0.85) ops.push({ m: "GET", p: "kolekcja" });
    else if (r < 0.90) ops.push({ m: "GET", p: sz(0.3) ? "gdzie?print=" + pick(p) + (sz(0.5) ? "&talia=" + idt() : "") : "gdzie?k=" + (sz(0.05) ? "nope" : pick(k)) + (sz(0.5) ? "&talia=" + idt() : "") });
    else if (r < 0.93) ops.push({ m: "GET", p: "zajete" });
    else if (r < 0.95) ops.push({ m: "GET", p: "ustawienia" });
    else if (r < 0.97) ops.push({ m: "GET", p: "albumy" });
    else ops.push(pick([{ m: "GET", p: "gdzie" }, { m: "PATCH", p: "kolekcja", b: {} }, { m: "GET", p: "kolekcja/ustaw" }, { m: "POST", p: "talie" }, { m: "PUT", p: "kolekcja/", b: { karty: {} } }]));
  }
  return ops;
}
const PY = String.raw`
import sys, os, json, tempfile, shutil
cfg = json.loads(sys.stdin.readline())
sys.path.insert(0, cfg["dir"])
import gym_konta as G
base = "/dev/shm" if os.path.isdir("/dev/shm") and os.access("/dev/shm", os.W_OK) else None
root = tempfile.mkdtemp(prefix="kolekcja-roz-", dir=base)
cp = os.path.join(root, "cards.json"); json.dump(cfg["cards"], open(cp, "w"))
class Z:
    t = 1_000_000.0
    def __call__(self): return self.t
out = []
try:
    for si, ops in enumerate(cfg["seqs"]):
        d = os.path.join(root, "k%d" % si); os.makedirs(d)
        json.dump({"zaproszenie": "sekret-zapr", "pieprz": "ab" * 32}, open(os.path.join(d, "konta.conf"), "w"))
        z = Z(); s = G.KontaStore(d, G.Karty(cp), clock=z, scrypt_n=2 ** 4); api = G.KontaApi(s)
        kod, obj, hd = api.handle("POST", "/api/konta/rejestracja", {}, json.dumps({"nazwa": "Ala", "pin": "2468", "kod": "sekret-zapr"}).encode(), "1.1.1.1")
        tok = hd[0][1].split(";")[0].split("=", 1)[1]; h = {"Cookie": "konta_sid=" + tok}
        res = []
        for op in ops:
            z.t += 1
            body = json.dumps(op["b"]).encode() if "b" in op and op["b"] is not None else b""
            kod, obj, _ = api.handle(op["m"], "/api/konta/" + op["p"], h, body, "1.1.1.1")
            res.append([kod, obj])
        for p in ("kolekcja", "talie", "zajete", "ustawienia"):
            kod, obj, _ = api.handle("GET", "/api/konta/" + p, h, b"", "1.1.1.1"); res.append([kod, obj])
        out.append(res); s.db.close()
finally:
    shutil.rmtree(root, ignore_errors=True)
sys.stdout.write(json.dumps(out))
`;
const bezCzasu = x => { if (Array.isArray(x)) return x.map(bezCzasu); if (x && typeof x === "object") { const o = {}; for (const k of Object.keys(x)) if (k !== "updated" && k !== "created") o[k] = bezCzasu(x[k]); return o; } return x; };
async function rozniczkowy(nazwa, karty, nCiagow, nOps, ziarno) {
  const katPy = process.env.GYM_KONTA ? path.dirname(process.env.GYM_KONTA) : path.join(os.homedir(), "docker/karty");
  if (!fs.existsSync(path.join(katPy, "gym_konta.py"))) { console.log("[różnicowy " + nazwa + "] POMINIĘTY: brak gym_konta.py w " + katPy); return; }
  const rnd = los(ziarno), seqs = Array.from({ length: nCiagow }, () => generuj(rnd, karty, nOps));
  const pr = spawnSync("python3", ["-I", "-c", PY], { input: JSON.stringify({ dir: katPy, cards: karty, seqs }) + "\n", encoding: "utf8", maxBuffer: 1 << 30, timeout: 600000 });
  if (pr.status !== 0) { t(false, "różnicowy " + nazwa + ": podproces Pythona", (pr.stderr || "").slice(-400) + " status=" + pr.status); return; }
  const py = JSON.parse(pr.stdout); let porownane = 0, kody = {}, niezgodne = 0;
  for (let si = 0; si < seqs.length; si++) {
    const { call } = lok(karty); await call("GET", "status");
    const wyn = [];
    for (const op of seqs[si]) { const r = await call(op.m, op.p, op.b === undefined ? undefined : JSON.parse(JSON.stringify(op.b === undefined ? null : op.b))); wyn.push([r[0], r[1]]); }
    for (const p of ["kolekcja", "talie", "zajete", "ustawienia"]) { const r = await call("GET", p); wyn.push([r[0], r[1]]); }
    for (let i = 0; i < wyn.length; i++) {
      const a = kan(bezCzasu(wyn[i])), b = kan(bezCzasu(py[si][i])); porownane++; kody[wyn[i][0]] = (kody[wyn[i][0]] || 0) + 1;
      if (a !== b) { niezgodne++; if (niezgodne <= 4) bledy.push("RÓŻNICA [" + nazwa + "] ciąg " + si + " op " + i + " " + JSON.stringify(seqs[si][i] || "(odczyt końcowy)").slice(0, 300) + "\n   JS: " + a.slice(0, 500) + "\n   PY: " + b.slice(0, 500)); }
    }
    // ciąg bez żadnej odpowiedzi z kodem != 200 w Pythonie byłby słaby: pilnujemy to zbiorczo poniżej
  }
  t(niezgodne === 0, "różnicowy " + nazwa + ": wszystkie odpowiedzi zgodne z Pythonem", niezgodne + " niezgodnych z " + porownane);
  const kodyPy = {}; for (const s of py) for (const [c] of s) kodyPy[c] = (kodyPy[c] || 0) + 1;
  t((kodyPy[200] || 0) > 0.3 * porownane && (kodyPy[409] || 0) > 0.03 * porownane && (kodyPy[422] || 0) > 0.04 * porownane, "różnicowy " + nazwa + ": ciągi pokrywają 200/409/422", JSON.stringify(kodyPy));
  console.log("[różnicowy " + nazwa + "] ciągów: " + seqs.length + " x " + nOps + " operacji, porównanych odpowiedzi: " + porownane + ", niezgodnych: " + niezgodne + ", kody Pythona: " + JSON.stringify(kodyPy));
}
function kartyRzeczywiste(n) {
  const sciezki = [process.env.KARTY_JSON, path.join(ROOT, "data/cards.json")].filter(Boolean); let c = null;
  for (const s of sciezki) if (fs.existsSync(s)) { c = JSON.parse(fs.readFileSync(s, "utf8")).cards; break; }
  if (!c) return null;
  const rnd = los(777), wyb = new Map();
  const dodaj = x => { if (x) wyb.set(x.k, x); };
  c.filter(x => x.basicE).slice(0, 3).forEach(dodaj); c.filter(x => x.ace).slice(0, 3).forEach(dodaj);
  const nazwy = new Map(); for (const x of c) { if (!nazwy.has(x.n)) nazwy.set(x.n, []); nazwy.get(x.n).push(x); }
  [...nazwy.values()].filter(a => a.length > 1).slice(0, 4).forEach(a => a.forEach(dodaj));
  while (wyb.size < n) dodaj(c[Math.floor(rnd() * c.length)]);
  return { cards: [...wyb.values()].map(x => ({ k: x.k, n: x.n, c: x.c, stage: x.stage, ace: x.ace, basicE: x.basicE, prints: x.prints.map(p => ({ id: p.id })) })) };
}

// ======================= 3. synchronizacja =======================
class Serwer {   // jak worker /kolekcja: GET -> dokument, PUT z ver bazowym, 409 {kolekcja}
  constructor() { this.dok = { schema: "kolekcja/v1", ver: 0, kolekcja: {}, talie: {}, ustawienia: {} }; this.online = true; this.tryb404 = false; this.get = 0; this.put = 0; this.odrzuc = null; this.poGet = null; }
  getSync() { this.get++; return { status: 200, data: JSON.parse(JSON.stringify(this.dok)) }; }
  putSync(d) { this.put++; d = JSON.parse(JSON.stringify(d)); if ((d.ver || 0) !== this.dok.ver) return { status: 409, data: { error: "kolekcja zmieniona gdzie indziej", kolekcja: JSON.parse(JSON.stringify(this.dok)) } };
    this.dok = { schema: "kolekcja/v1", ver: this.dok.ver + 1, kolekcja: d.kolekcja, talie: d.talie || {}, ustawienia: d.ustawienia || {} }; return { status: 200, data: { ok: true, ver: this.dok.ver } }; }
  transport() {
    return {
      pobierz: async () => { if (!this.online) { this.get++; throw new Error("offline"); } if (this.tryb404) { this.get++; return { status: 404, data: { error: "nie ma" } }; } if (this.poGet) { this.get++; return this.poGet(); } return this.getSync(); },
      zapisz: async d => { if (!this.online) { this.put++; throw new Error("offline"); } if (this.tryb404) { this.put++; return { status: 404, data: {} }; } if (this.odrzuc) { this.put++; return this.odrzuc; } return this.putSync(d); },
    };
  }
}
const tal = s => Object.keys(s.dok.talie).filter(x => x !== "_sync");   // znacznik paczek na serwerze to talia _sync
function urzadzenie(serwer, { storage = pamiecLS(), z = zegarTestowy(), klucz = "kolekcja/v1", karty = CARDS } = {}) {
  const sb = zaladuj(); const L0 = sb.KONTA_LOK.nowy({ k: karty, storage, czas: z.czas, zdarzenia: false });
  let init0 = false;
  const L = { api: (...a) => L0.api(...a), stan: () => L0.stan(), naZmiane: f => L0.naZmiane(f), wyslijTeraz: () => L0.wyslijTeraz(), przejmij: x => L0.przejmij(x),
    init: async o => { init0 = true; const r = await L0.init(o); await pusc(); return r; } };
  const call = async (m, p, b) => { if (!init0) await L.init({ klucz }); const r = await L0.api(m, p, b); return [r.status, r.data]; };
  const tr = serwer ? serwer.transport() : {};
  return { L, call, z, storage, klucz, start: async () => { await L.init({ klucz, ...tr }); return L0.stan(); }, kol: async () => (await call("GET", "kolekcja"))[1].karty };
}
async function synchronizacja() {
  // --- 404: serwer nie zna funkcji
  { if (process.env.DBG) console.log("blok 1"); const s = new Serwer(); s.tryb404 = true; const d = urzadzenie(s); const st = await d.start();
    rowne([st.zKodem, st.blad], [false, null], "404: tryb lokalny bez błędu"); t((await d.call("PUT", "kolekcja", { karty: { pika: 2 } }))[0] === 200, "404: api działa");
    await d.z.przesun(5000); const g = s.get, p = s.put; await d.z.przesun(600000); await d.L.wyslijTeraz();
    rowne([s.get, s.put], [g, p], "404: po wykryciu brak kolejnych żądań"); rowne([(await d.L.stan()).blad, (await d.L.stan()).zKodem], [null, false], "404: stan bez błędu"); rowne([(await d.L.stan()).lokalnie, (await d.L.stan()).konto], [true, null], "404: stan().lokalnie=true (interfejs pokazuje „tylko w tej przeglądarce”)");
    t(d.storage.getItem("kolekcja/v1").includes('"pika":2'), "404: zapis w localStorage"); }
  // --- debounce 1,5 s i scalanie edycji
  { if (process.env.DBG) console.log("blok 2"); const s = new Serwer(); const d = urzadzenie(s); await d.start(); rowne(s.get, 1, "init: jedno GET");
    await d.call("POST", "kolekcja/ustaw", { k: "pika", n: 1 }); await d.call("POST", "kolekcja/ustaw", { k: "pika", n: 3 }); await d.call("PUT", "talie/d1", { nazwa: "A", karty: { "s1-1": 2 }, own: true });
    await d.z.przesun(1400); rowne(s.put, 0, "debounce: przed 1,5 s nic nie wysłano"); t((await d.L.stan()).niewyslane > 0, "stan: są niewysłane");
    await d.z.przesun(200); rowne(s.put, 1, "debounce: po 1,5 s jeden PUT"); rowne([s.dok.ver, s.dok.kolekcja, tal(s)], [1, { pika: 3 }, ["d1"]], "serwer ma dokument");
    const st = d.L.stan(); rowne([st.zKodem, st.niewyslane, st.blad], [true, 0, null], "stan po zapisie");
    await d.call("POST", "kolekcja/ustaw", { k: "pika", n: 4 }); const w = d.L.wyslijTeraz(); await w; rowne([s.put, s.dok.kolekcja.pika], [2, 4], "wyslijTeraz (ukrycie strony) wysyła od razu"); }
  // --- offline: ponawianie
  { if (process.env.DBG) console.log("blok 3"); const s = new Serwer(); s.online = false; const d = urzadzenie(s); const st = await d.start();
    rowne([st.zKodem, st.blad], [false, "offline"], "offline przy starcie"); t((await d.call("PUT", "kolekcja", { karty: { pika: 2, fire: 1 } }))[0] === 200, "offline: api działa");
    await d.z.przesun(2000); t(d.L.stan().niewyslane > 0 && d.L.stan().blad === "offline", "offline: niewysłane rosną, błąd offline", JSON.stringify(d.L.stan()));
    s.online = true; await d.z.przesun(400000); rowne([d.L.stan().zKodem, d.L.stan().niewyslane, d.L.stan().blad], [true, 0, null], "offline: po powrocie wysłano");
    rowne(s.dok.kolekcja, { fire: 1, pika: 2 }, "offline: serwer ma kolekcję"); }
  // --- offline w trakcie zapisu: nic nie ginie
  { if (process.env.DBG) console.log("blok 4"); const s = new Serwer(); const d = urzadzenie(s); await d.start(); await d.call("POST", "kolekcja/ustaw", { k: "pika", n: 2 }); s.online = false; await d.z.przesun(1600);
    t(d.L.stan().niewyslane > 0, "offline podczas zapisu: dziennik zachowany"); rowne(await d.kol(), { pika: 2 }, "offline: lokalnie nadal pika 2"); s.online = true; await d.z.przesun(10000); rowne(s.dok.kolekcja, { pika: 2 }, "offline: po powrocie zapisano"); }
  // --- 409: dwa urządzenia, sumowanie zmian
  { if (process.env.DBG) console.log("blok 5"); const s = new Serwer(); const A = urzadzenie(s), B = urzadzenie(s); await A.start(); await B.start();
    await A.call("POST", "kolekcja/ustaw", { k: "pika", n: 2 }); await A.L.wyslijTeraz(); rowne(s.dok.kolekcja, { pika: 2 }, "A zapisało pika 2");
    await B.call("POST", "kolekcja/ustaw", { k: "pika", n: 1 }); await B.call("POST", "kolekcja/ustaw", { k: "fire", n: 4 }); await B.call("PUT", "talie/b1", { nazwa: "B", karty: { "s1-1": 1 }, own: false });
    await B.L.wyslijTeraz();
    rowne(s.dok.kolekcja, { fire: 4, pika: 3 }, "409: zmiany obu urządzeń się sumują"); t(s.dok.talie.b1 && s.dok.ver === 2, "409: talia B zapisana, ver 2", JSON.stringify(s.dok));
    rowne(await B.kol(), { fire: 4, pika: 3 }, "409: B ma zdalne + swoje"); rowne([B.L.stan().niewyslane, B.L.stan().blad], [0, null], "409: stan czysty");
    await A.call("PUT", "talie/a1", { nazwa: "A", karty: { "s1-2": 2 }, own: false }); await A.L.wyslijTeraz();
    rowne(tal(s).sort(), ["a1", "b1"], "409: talie obu urządzeń"); rowne(await A.kol(), { fire: 4, pika: 3 }, "409: A po scaleniu widzi kartę z B");
    // odpowiedź GET pokazuje talie z obu
    rowne(Object.keys((await A.call("GET", "talie"))[1].talie).sort(), ["a1", "b1"], "A: GET talie po scaleniu"); }
  // --- 409: to samo urządzenie zmienia i kasuje; nigdy nie maleje przez sync
  { if (process.env.DBG) console.log("blok 6"); const s = new Serwer(); const A = urzadzenie(s), B = urzadzenie(s); await A.start(); await B.start();
    await A.call("PUT", "kolekcja", { karty: { pika: 4, pot: 2 } }); await A.L.wyslijTeraz();
    await B.call("POST", "kolekcja/ustaw", { k: "fire", n: 7 }); await B.L.wyslijTeraz();    // B (stare ver 0) nakłada +7 fire na zdalne, pika/pot zostają
    rowne(s.dok.kolekcja, { fire: 7, pika: 4, pot: 2 }, "synchronizacja nie zmniejsza (B nie widziało pika/pot)"); rowne(await B.kol(), { fire: 7, pika: 4, pot: 2 }, "B po scaleniu ma wszystko"); }
  // --- wyścig edycji w trakcie lotu zapisu
  { const s = new Serwer(); const d = urzadzenie(s); await d.start(); const tr = s.transport(), zw = []; let wstrzymaj = true;
    await d.L.init({ klucz: d.klucz, pobierz: tr.pobierz, zapisz: d2 => wstrzymaj ? new Promise(r => zw.push(() => r(tr.zapisz(d2)))) : tr.zapisz(d2) });
    await d.call("POST", "kolekcja/ustaw", { k: "pika", n: 1 }); const w = d.L.wyslijTeraz(); await pusc(); rowne(zw.length, 1, "w locie: zapis wysłany"); await d.call("POST", "kolekcja/ustaw", { k: "fire", n: 2 });
    zw[0](); await pusc(); rowne(s.dok.kolekcja, { pika: 1 }, "w locie: zapisano migawkę sprzed edycji"); t(d.L.stan().niewyslane > 0, "w locie: nowa edycja czeka");
    wstrzymaj = false; if (zw[1]) zw[1](); await w; await d.z.przesun(2000); rowne(s.dok.kolekcja, { fire: 2, pika: 1 }, "w locie: druga edycja wysłana później"); rowne(d.L.stan().niewyslane, 0, "w locie: po wszystkim 0 niewysłanych"); }
  // --- pierwsze wpisanie kodu: większa liczba sztuk, nic nie usuwa
  { if (process.env.DBG) console.log("blok 8"); const s = new Serwer(); s.dok = { schema: "kolekcja/v1", ver: 5, kolekcja: { pika: 5, pot: 1, fire: 1 }, talie: { z1: { nazwa: "Z", karty: { "s1-1": 2 }, own: false } }, ustawienia: { energia_bez_limitu: true } };
    const d = urzadzenie(s); d.storage.setItem(d.klucz, JSON.stringify({ schema: "kolekcja/v1", ver: 0, kolekcja: { pika: 3, fire: 2, ball: 4 }, talie: { l1: { nazwa: "L", karty: { "s1-3": 1 }, own: false }, z1: { nazwa: "inna", karty: { "s1-2": 1 }, own: false } }, ustawienia: {} }));   // zapis w starym formacie (lustro bez rekordu): dane sprzed kodu
    await d.start(); await d.L.wyslijTeraz();
    rowne(await d.kol(), { ball: 4, fire: 2, pika: 5, pot: 1 }, "kod: lokalnie max z obu stron"); rowne(s.dok.kolekcja, { ball: 4, fire: 2, pika: 5, pot: 1 }, "kod: serwer dostał max");
    t(s.dok.talie.z1.nazwa === "Z" && s.dok.talie.l1 && tal(s).length === 3 && tal(s).map(i => s.dok.talie[i]).some(x => x.nazwa === "inna"), "kod: talie z obu stron, bez nadpisań", JSON.stringify(tal(s)));
    t(s.dok.ver === 6, "kod: ver rośnie o 1", s.dok.ver); }
  // --- pierwsze wpisanie kodu: konto puste, lokalnie karty -> wysłane; lokalnie puste, konto ma karty -> przejęte
  { if (process.env.DBG) console.log("blok 9"); const s = new Serwer(); const d = urzadzenie(s); await d.call("PUT", "kolekcja", { karty: { pika: 2 } }); await d.start(); await d.L.wyslijTeraz(); rowne(s.dok.kolekcja, { pika: 2 }, "kod: puste konto dostaje lokalne karty");
    const d2 = urzadzenie(s); await d2.start(); rowne(await d2.kol(), { pika: 2 }, "kod: puste lokalnie przejmuje konto"); }
  // --- powrót urządzenia: zdalne zmiany przejmowane, zmiany lokalne zachowane
  { if (process.env.DBG) console.log("blok 10"); const s = new Serwer(); const A = urzadzenie(s); await A.start(); await A.call("PUT", "kolekcja", { karty: { pika: 2 } }); await A.L.wyslijTeraz();
    const B = urzadzenie(s); await B.start(); await B.call("POST", "kolekcja/ustaw", { k: "fire", n: 1 }); await B.L.wyslijTeraz();
    await A.L.init({ klucz: A.klucz, ...s.transport() }); rowne(await A.kol(), { fire: 1, pika: 2 }, "powrót: A przejmuje zmiany z B");
    // serwer wyzerowany (ver 0) a lokalnie są karty: nic nie ginie, serwer odzyskuje
    s.dok = { schema: "kolekcja/v1", ver: 0, kolekcja: {}, talie: {}, ustawienia: {} }; await A.L.init({ klucz: A.klucz, ...s.transport() }); await A.L.wyslijTeraz();
    rowne(await A.kol(), { fire: 1, pika: 2 }, "reset serwera: lokalnie nic nie znika"); rowne(s.dok.kolekcja, { fire: 1, pika: 2 }, "reset serwera: serwer odtworzony z lokalnych"); }
  // --- niewysłane po przeładowaniu strony
  { if (process.env.DBG) console.log("blok 11"); const s = new Serwer(); s.online = false; const st = pamiecLS(); const z = zegarTestowy(); const A = urzadzenie(s, { storage: st, z }); await A.start();
    await A.call("PUT", "kolekcja", { karty: { pika: 3 } }); await A.call("PUT", "talie/d1", { nazwa: "T", karty: { "s1-1": 3 }, own: true });
    s.online = true; const B = urzadzenie(s, { storage: st, z: zegarTestowy() });   // „przeładowanie”: nowa instancja, ten sam localStorage
    await B.start(); await B.L.wyslijTeraz();
    rowne([s.dok.kolekcja, tal(s)], [{ pika: 3 }, ["d1"]], "przeładowanie: niewysłane zmiany dotarły"); rowne([s.dok.talie.d1.own, s.dok.talie.d1.karty], [true, { "s1-1": 3 }], "przeładowanie: talia"); }
  // --- uszkodzony zapis lokalny
  { if (process.env.DBG) console.log("blok 12"); const s = new Serwer(); const st = pamiecLS(); st.setItem("kolekcja/v1", "{to nie jest json"); const d = urzadzenie(s, { storage: st }); let wyj = null;
    try { await d.start(); } catch (e) { wyj = e; } t(wyj === null, "uszkodzony zapis: init bez wyjątku", wyj && wyj.message);
    rowne(await d.kol(), {}, "uszkodzony zapis: czysty start"); t([...st.m.keys()].some(k => k.startsWith("kolekcja/v1.uszkodzony.")) && [...st.m.values()].some(v => v.includes("to nie jest json")), "uszkodzony zapis: kopia pod innym kluczem");
    const st2 = pamiecLS(); st2.setItem("kolekcja/v1", JSON.stringify({ schema: "inny", x: 1 })); const d2 = urzadzenie(null, { storage: st2 }); await d2.start(); rowne(await d2.kol(), {}, "zły schemat: czysty start");
    const st3 = pamiecLS(); st3.setItem("kolekcja/v1", JSON.stringify({ schema: "kolekcja/v1", ver: 0, kolekcja: { pika: 3, zly: -4, fire: "x", pot: 1000, ball: 2 }, talie: { d1: { nazwa: "ok", karty: { "s1-1": 2, "s1-2": -1 }, own: true }, "zły id!": { nazwa: "x", karty: {} }, d2: 5 } }));
    const d3 = urzadzenie(null, { storage: st3 }); await d3.start(); rowne(await d3.kol(), { ball: 2, pika: 3 }, "częściowo zły zapis: poprawne wpisy zostają"); rowne(Object.keys((await d3.call("GET", "talie"))[1].talie), ["d1"], "częściowo zły zapis: poprawna talia zostaje");
    t([...st3.m.keys()].some(k => k.includes(".uszkodzony.")), "częściowo zły zapis: kopia oryginału"); const nz = [...st3.m.keys()].filter(k => k.includes(".uszkodzony.")).length; await urzadzenie(null, { storage: st3 }).start(); rowne([...st3.m.keys()].filter(k => k.includes(".uszkodzony.")).length, nz, "naprawiony zapis nie mnoży kopii");
    const st4 = pamiecLS(); st4.setItem("kolekcja/v1", JSON.stringify({ schema: "kolekcja/v1", ver: 3, kolekcja: { pika: 2 }, talie: {} })); st4.setItem("kolekcja/v1:ops", "{{{"); const s4 = new Serwer(); s4.dok = { schema: "kolekcja/v1", ver: 3, kolekcja: { pot: 1 }, talie: {}, ustawienia: {} };
    const d4 = urzadzenie(s4, { storage: st4 }); await d4.start(); await d4.L.wyslijTeraz(); rowne(s4.dok.kolekcja, { pika: 2, pot: 1 }, "zepsuty dziennik: scalenie jak pierwszy raz, nic nie ginie"); }
  // --- uszkodzona odpowiedź serwera
  { if (process.env.DBG) console.log("blok 13"); const s = new Serwer(); s.dok = { schema: "kolekcja/v1", ver: 2, kolekcja: { pika: 1 }, talie: {}, ustawienia: {} }; const d = urzadzenie(s); await d.call("PUT", "kolekcja", { karty: { fire: 2 } }); s.poGet = async () => ({ status: 200, data: { nie: "dokument" } });
    await d.start(); rowne([d.L.stan().blad, s.put], ["zdalny", 0], "zły dokument z sieci: błąd, brak nadpisania serwera"); rowne(await d.kol(), { fire: 2 }, "zły dokument z sieci: lokalnie bez zmian");
    s.poGet = async () => ({ status: 200, data: { schema: "kolekcja/v1", ver: 2, kolekcja: { pika: 1, zly: -3, ball: "x" }, talie: {} } }); await d.start(); await d.L.wyslijTeraz(); rowne(s.dok.kolekcja, { fire: 2, pika: 1 }, "częściowo zły dokument z sieci: poprawne wpisy użyte"); }
  // --- błędy serwera i kody
  { if (process.env.DBG) console.log("blok 14"); const s = new Serwer(); const d = urzadzenie(s); await d.start(); await d.call("POST", "kolekcja/ustaw", { k: "pika", n: 1 });
    s.odrzuc = { status: 500, data: {} }; await d.L.wyslijTeraz(); rowne([d.L.stan().blad, d.L.stan().niewyslane > 0], ["serwer", true], "500: błąd i ponawianie"); s.odrzuc = null; await d.z.przesun(10000); rowne([s.dok.kolekcja, d.L.stan().blad], [{ pika: 1 }, null], "500: po naprawie zapisano");
    s.odrzuc = { status: 403, data: {} }; await d.call("POST", "kolekcja/ustaw", { k: "pika", n: 2 }); await d.L.wyslijTeraz(); rowne(d.L.stan().blad, "kod", "403: błąd kodu"); rowne(await d.kol(), { pika: 2 }, "403: lokalnie nic nie ginie");
    s.odrzuc = null; let ile = 0; const odb = d.L.naZmiane(() => ile++); await d.call("POST", "kolekcja/ustaw", { k: "pika", n: 3 }); t(ile > 0, "naZmiane: powiadomienia"); odb(); const ile2 = ile; await d.call("POST", "kolekcja/ustaw", { k: "pika", n: 4 }); rowne(ile, ile2, "naZmiane: wypisanie"); await d.L.wyslijTeraz(); }
  // --- dwie karty (zakładki) na tym samym localStorage
  { if (process.env.DBG) console.log("blok 15"); const st = pamiecLS(); const X = urzadzenie(null, { storage: st }), Y = urzadzenie(null, { storage: st }); await X.start(); await Y.start();
    await X.call("PUT", "kolekcja", { karty: { pika: 2 } }); rowne(await Y.kol(), { pika: 2 }, "zakładki: Y widzi zmianę X"); await Y.call("POST", "kolekcja/ustaw", { k: "fire", n: 1 }); await X.call("POST", "kolekcja/ustaw", { k: "pika", n: 3 });
    rowne(await X.kol(), { fire: 1, pika: 3 }, "zakładki: zmiana Y nie jest nadpisana"); }
  // --- bez init: api działa na localStorage; limit talii; rozmiar
  { const { call } = lok(); let kod = 200; for (let i = 0; i < 100 && kod === 200; i++) kod = (await call("PUT", "talie/t" + i, { nazwa: "T", karty: { "s1-1": 1 }, own: false }))[0]; rowne(kod, 409, "limit liczby talii = 409"); }
  // --- 2 jednoczesne wywołania api zachowują kolejność
  { if (process.env.DBG) console.log("blok 17"); const { L, z } = lok(); const [a, b] = await Promise.all([L.api("POST", "kolekcja/ustaw", { k: "pika", n: 1 }), L.api("GET", "kolekcja")]); rowne([a.status, b.data.karty], [200, { pika: 1 }], "kolejność równoległych wywołań"); }
}


// ======================= 4. poprawki po recenzji (błędy 1, 5, 6, 8, 9, 10 + przejmij, nowszy schemat) =======================
const zLimitem = (p, ms, opis) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("przekroczony czas " + ms + " ms (" + opis + ")")), ms))]);
async function bezpiecznie(nazwa, f) { try { await zLimitem(f(), 5000, nazwa); } catch (e) { t(false, nazwa + ": wyjątek", e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e); } }
function oknoTestowe() { const h = {}; return { addEventListener: (typ, f) => { (h[typ] = h[typ] || []).push(f); }, wyslij: (typ, e) => (h[typ] || []).forEach(f => f(e)) }; }
function dwieKarty(st, z, karty = CARDS) {   // dwie instancje na tym samym localStorage (dwie karty przeglądarki)
  const mk = () => { const sb = zaladuj(), okno = oknoTestowe(), L = sb.KONTA_LOK.nowy({ k: karty, storage: st, czas: z.czas, zdarzenia: false, okno }); return { L, okno, call: async (m, p, b) => { const r = await L.api(m, p, b); return [r.status, r.data]; } }; };
  return [mk(), mk()];
}
async function poprawki() {
  // ---- (1) zmiany względne na świeżym stanie, zdarzenie storage ----
  await bezpiecznie("1 zmien", async () => {
    const st = pamiecLS(), z = zegarTestowy(), [X, Y] = dwieKarty(st, z); await X.L.init({ klucz: "K" }); await Y.L.init({ klucz: "K" });
    let r = await X.call("POST", "kolekcja/zmien", { karty: { pika: 2, fire: 1 } }); rowne([r[0], r[1].karty, r[1].liczby], [200, { fire: 1, pika: 2 }, { fire: 1, pika: 2 }], "zmien: odpowiedź (karty + liczby)");
    r = await Y.call("POST", "kolekcja/zmien", { karty: { pika: 3 } }); rowne([r[0], r[1].karty], [200, { fire: 1, pika: 5 }], "1: druga karta dodaje do świeżego stanu (nie do własnej kopii)");
    r = await X.call("POST", "kolekcja/zmien", { karty: { pika: -1, fire: -5 } }); rowne([r[0], r[1].karty], [200, { pika: 4 }], "zmien: ujemna delta, nie schodzi poniżej 0");
    rowne((await Y.call("GET", "kolekcja"))[1].karty, { pika: 4 }, "1: GET w drugiej karcie widzi zmianę");
    rowne((await X.call("POST", "kolekcja/zmien", { karty: { pika: 1.5 } }))[0], 422, "zmien: nie-całkowita delta = 422");
    rowne((await X.call("POST", "kolekcja/zmien", { karty: [] }))[0], 422, "zmien: zły format = 422");
    // nieznane k
    r = await X.call("POST", "kolekcja/zmien", { karty: { pika: 1, nieznana: 2 } }); rowne([r[0], r[1].nieznane], [422, ["nieznana"]], "zmien: nieznane k = 422 z listą"); rowne((await X.call("GET", "kolekcja"))[1].karty, { pika: 4 }, "zmien: przy 422 nic nie zmieniono");
    r = await X.call("POST", "kolekcja/zmien", { karty: { pika: 1, nieznana: 2 }, pomin: true }); rowne([r[0], r[1].pominiete, r[1].karty], [200, ["nieznana"], { pika: 5 }], "zmien: pomin dodaje znane i zwraca pominiete");
    // zmiana poniżej użycia w talii: jak kolekcja/ustaw
    await X.call("PUT", "talie/d1", { nazwa: "T", karty: { "s1-1": 4 }, own: true }); r = await X.call("POST", "kolekcja/zmien", { karty: { pika: -3 } }); rowne([r[0], r[1].error], [409, "skad_zabrac"], "zmien: poniżej użycia = 409 skad_zabrac");
    r = await X.call("POST", "kolekcja/zmien", { karty: { pika: -3 }, zabierz_z: { typ: "talia", id: "d1", print: "s1-1" } }); rowne([r[0], r[1].karty, r[1].zabrano[0].n], [200, { pika: 2 }, 2], "zmien: zabierz_z");
    // (10) karta spoza bazy kart: klucz już obecny w kolekcji jest dozwolony
    st.setItem("N:sync", JSON.stringify({ v: 2, dev: "d", baza: { schema: "kolekcja/v1", ver: 3, kolekcja: { pika: 1, stara: 4 }, talie: {} }, zsynch: true, inflight: null, ops: { d: {}, t: [], u: null }, przejete: {} }));
    const [P] = dwieKarty(st, z); await P.L.init({ klucz: "N" });
    r = await P.call("POST", "kolekcja/zmien", { karty: { stara: 1, pika: 1 } }); rowne([r[0], r[1].karty], [200, { pika: 2, stara: 5 }], "10: klucz spoza bazy, ale już w kolekcji, jest dozwolony");
    r = await P.call("PUT", "kolekcja", { karty: { stara: 5, pika: 2, fire: 1 } }); rowne([r[0], r[1].karty], [200, { fire: 1, pika: 2, stara: 5 }], "10: Zastąp zachowuje klucz spoza bazy");
    r = await P.call("POST", "import", { talie: { x1: { name: "X", cards: { "s1-1": 1 } }, x2: { name: "Y", cards: { "brak-takiej": 1 } } } }); rowne([r[1].zaimportowane, r[1].odrzucone.length], [["x1"], 1], "10: zła karta w jednej talii nie blokuje importu reszty");
  });
  await bezpiecznie("1 storage", async () => {
    const st = pamiecLS(), z = zegarTestowy(), [X, Y] = dwieKarty(st, z); await X.L.init({ klucz: "K" }); await Y.L.init({ klucz: "K" });
    const powiad = []; Y.L.naZmiane((s, powod) => powiad.push(powod)); await X.call("POST", "kolekcja/zmien", { karty: { pika: 2 } });
    Y.okno.wyslij("storage", { key: "K:sync" }); t(powiad.includes("dane"), "1: zdarzenie storage odświeża stan i woła naZmiane(st,\"dane\")", powiad.join());
    Y.okno.wyslij("storage", { key: "inny-klucz" }); const n = powiad.length; Y.okno.wyslij("storage", { key: "inny-klucz" }); rowne(powiad.length, n, "1: storage cudzego klucza ignorowane");
  });
  // ---- (5) pokolenia: odpowiedź starego kodu nie miesza kont ----
  await bezpiecznie("5 pokolenia", async () => {
    const sA = new Serwer(), sB = new Serwer(); sA.dok = { schema: "kolekcja/v1", ver: 4, kolekcja: { pika: 9, pot: 3 }, talie: {}, ustawienia: {} };
    const d = urzadzenie(null); let zwolnijA; const trB = sB.transport();
    const trA = { pobierz: () => new Promise(r => { zwolnijA = () => r(sA.getSync()); }), zapisz: async x => sA.putSync(x) };
    await d.L.init({ klucz: "A", ...trA }); await d.L.init({ klucz: "B", ...trB });
    await d.call("POST", "kolekcja/zmien", { karty: { fire: 1 } }); zwolnijA(); await pusc(); await d.L.wyslijTeraz(); await pusc();
    rowne(await d.kol(), { fire: 1 }, "5: spóźniona odpowiedź GET starego kodu nie dołącza jego kart"); rowne(sB.dok.kolekcja, { fire: 1 }, "5: konto B dostało tylko swoje"); rowne(sA.dok.kolekcja, { pika: 9, pot: 3 }, "5: konto A nietknięte");
    // spóźniona odpowiedź PUT starego kodu
    const sC = new Serwer(), sD = new Serwer(); let zwolnijC; const trC = { pobierz: async () => sC.getSync(), zapisz: x => new Promise(r => { zwolnijC = () => r(sC.putSync(x)); }) };
    const e = urzadzenie(null); await e.L.init({ klucz: "C", ...trC }); await e.call("POST", "kolekcja/zmien", { karty: { pika: 2 } }); const w = e.L.wyslijTeraz(); await pusc(); await e.L.init({ klucz: "D", ...sD.transport() }); zwolnijC(); await pusc(); await w;
    rowne(await e.kol(), {}, "5: po zmianie kodu widok to konto D (puste)"); rowne(sD.dok.kolekcja, {}, "5: konto D nie dostało zmian z C"); rowne(sC.dok.kolekcja, { pika: 2 }, "5: konto C dostało swoje");
    // powrót do C: paczka rozliczona, nic nie liczy się drugi raz
    await e.L.init({ klucz: "C", ...sC.transport() }); await e.L.wyslijTeraz(); await pusc(); rowne([sC.dok.kolekcja, (await e.kol())], [{ pika: 2 }, { pika: 2 }], "5: powrót do C bez podwojenia");
  });
  // ---- (6) zgubiona odpowiedź PUT / zamknięta karta: bez podwójnego liczenia ----
  await bezpiecznie("6 zgubiona odpowiedź", async () => {
    for (const znak of [1, -1]) {
      const s = new Serwer(); s.dok = { schema: "kolekcja/v1", ver: 1, kolekcja: { pika: 3 }, talie: {}, ustawienia: {} }; const d = urzadzenie(s); await d.start();
      let gubi = true; const tr = s.transport(); await d.L.init({ klucz: d.klucz, pobierz: tr.pobierz, zapisz: async x => { const r = await tr.zapisz(x); if (gubi) throw new Error("zgubiona odpowiedź"); return r; } });
      await d.call("POST", "kolekcja/zmien", { karty: { pika: znak } }); await d.L.wyslijTeraz(); rowne(s.dok.kolekcja.pika, 3 + znak, "6: PUT dotarł (znak " + znak + ")");
      gubi = false; await d.z.przesun(400000); rowne([s.dok.kolekcja.pika, (await d.kol()).pika, d.L.stan().niewyslane], [3 + znak, 3 + znak, 0], "6: zgubiona odpowiedź, ponowienie nie liczy drugi raz (znak " + znak + ")"); }
    { const s = new Serwer(); s.dok = { schema: "kolekcja/v1", ver: 1, kolekcja: { pika: 3 }, talie: {}, ustawienia: {} }; const d = urzadzenie(s); let gubi = true; const tr = s.transport();   // to samo przez kolekcja/ustaw (działa też na starej wersji)
      await d.L.init({ klucz: d.klucz, pobierz: tr.pobierz, zapisz: async x => { const r = await tr.zapisz(x); if (gubi) throw new Error("zgubiona odpowiedź"); return r; } }); await d.call("POST", "kolekcja/ustaw", { k: "pika", n: 4 }); await d.L.wyslijTeraz();
      gubi = false; await d.z.przesun(400000); rowne([s.dok.kolekcja.pika, (await d.kol()).pika], [4, 4], "6: zgubiona odpowiedź przy kolekcja/ustaw: bez podwójnego liczenia"); }
    // karta zamknięta w trakcie: nowa instancja na tym samym localStorage
    const s = new Serwer(), st = pamiecLS(); const A = urzadzenie(s, { storage: st }); await A.start(); const tr = s.transport();
    await A.L.init({ klucz: A.klucz, pobierz: tr.pobierz, zapisz: x => { tr.zapisz(x); return new Promise(() => {}); } });
    await A.call("POST", "kolekcja/zmien", { karty: { pika: 2 } }); A.L.wyslijTeraz(); await pusc(); rowne(s.dok.kolekcja, { pika: 2 }, "6: PUT dotarł, karta zamknięta");
    const B = urzadzenie(s, { storage: st }); await B.start(); await B.L.wyslijTeraz(); await pusc(); rowne([s.dok.kolekcja, await B.kol()], [{ pika: 2 }, { pika: 2 }], "6: po zamknięciu karty nowa nie liczy drugi raz");
    // dwie karty tego samego urządzenia wysyłają tę samą paczkę
    const s2 = new Serwer(), st2 = pamiecLS(), z2 = zegarTestowy(); const X = urzadzenie(s2, { storage: st2, z: z2 }), Y = urzadzenie(s2, { storage: st2, z: z2 }); await X.start(); await Y.start();
    await X.call("POST", "kolekcja/zmien", { karty: { pika: 4 } }); await Promise.all([X.L.wyslijTeraz(), Y.L.wyslijTeraz()]); await pusc(); rowne(s2.dok.kolekcja, { pika: 4 }, "6: dwie karty, jedna paczka: policzona raz");
  });
  // ---- (8) api przed init ----
  await bezpiecznie("8 api przed init", async () => {
    const st = pamiecLS(), z = zegarTestowy(), sb = zaladuj(); const L = sb.KONTA_LOK.nowy({ k: CARDS, storage: st, czas: z.czas, zdarzenia: false });
    let wynik = null; L.api("POST", "kolekcja/zmien", { karty: { pika: 1 } }).then(r => { wynik = r; }); await pusc(); await z.przesun(5000);
    t(wynik === null && st.m.size === 0, "8: api przed init czeka i niczego nie zapisuje", wynik && JSON.stringify(wynik).slice(0, 100) + " klucze=" + [...st.m.keys()]);
    let gotowe = false; const wisi = () => new Promise(() => {}); L.init({ klucz: "K8", pobierz: wisi, zapisz: wisi }).then(() => { gotowe = true; }); await pusc();
    t(gotowe, "8: init rozwiązuje się od razu, bez czekania na sieć"); t(wynik && wynik.ok, "8: oczekujące api wykonało się po init", JSON.stringify(wynik)); t([...st.m.keys()].every(k => k.startsWith("K8")) && st.m.size > 0, "8: zapis tylko pod kluczem z init", [...st.m.keys()].join());
    t(L.stan().gotowe === true, "8: stan().gotowe");
  });
  // ---- (9) pełny localStorage ----
  await bezpiecznie("9 pełny magazyn", async () => {
    const st = pamiecLS(); let pelny = false; const orig = st.setItem; st.setItem = (k, v) => { if (pelny) { const e = new Error("QuotaExceededError"); e.name = "QuotaExceededError"; throw e; } orig(k, v); };
    const d = urzadzenie(null, { storage: st }); await d.L.init({ klucz: "K9" }); await d.call("POST", "kolekcja/zmien", { karty: { pika: 2 } });
    pelny = true; const r = await d.L.api("POST", "kolekcja/zmien", { karty: { pika: 1, fire: 1 } });
    t(r.ok === false && r.status >= 500, "9: pełny magazyn: operacja nie udaje sukcesu", JSON.stringify(r).slice(0, 150)); rowne(d.L.stan().blad, "zapis-lokalny", "9: stan.blad = zapis-lokalny");
    rowne(await d.kol(), { pika: 2 }, "9: widok bez zmiany po nieudanym zapisie"); pelny = false; const r2 = await d.L.api("POST", "kolekcja/zmien", { karty: { fire: 1 } }); t(r2.ok && d.L.stan().blad === null, "9: po zwolnieniu miejsca działa i błąd znika", JSON.stringify(d.L.stan()));
    rowne(await d.kol(), { fire: 1, pika: 2 }, "9: stan po powrocie");
    // pełny magazyn nie psuje dziennika z siecią
    const s = new Serwer(); const e = urzadzenie(s, { storage: st }); await e.L.init({ klucz: "K9b", ...s.transport() }); pelny = true; const r3 = await e.L.api("PUT", "talie/t1", { nazwa: "T", karty: { "s1-1": 1 }, own: false }); t(!r3.ok, "9: talia też nie udaje sukcesu"); pelny = false;
  });
  // ---- przejmij ----
  await bezpiecznie("przejmij", async () => {
    const st = pamiecLS(), z = zegarTestowy(); const s = new Serwer(); s.dok = { schema: "kolekcja/v1", ver: 5, kolekcja: { pika: 5, pot: 1 }, talie: {}, ustawienia: {} };
    const sbA = zaladuj(); const A = sbA.KONTA_LOK.nowy({ k: CARDS, storage: st, czas: z.czas, zdarzenia: false }); await A.init({ klucz: "anon" }); await A.api("POST", "kolekcja/zmien", { karty: { pika: 3, fire: 2 } });
    const sb = zaladuj(); const L = sb.KONTA_LOK.nowy({ k: CARDS, storage: st, czas: z.czas, zdarzenia: false }); const tr = s.transport(); let pobr = null; await L.init({ klucz: "kod", pobierz: () => new Promise(r => { pobr = () => r(tr.pobierz()); }), zapisz: tr.zapisz });
    rowne(L.przejmij("anon"), 0, "przejmij: bez konta===true nic nie robi"); rowne(L.stan().konto, null, "stan.konto null przed odpowiedzią"); pobr(); await pusc();
    rowne(L.stan().konto, true, "stan.konto true po odpowiedzi serwera"); const k0 = (await L.api("GET", "kolekcja")).data.karty; rowne(k0, { pika: 5, pot: 1 }, "po GET: kolekcja konta");
    rowne(L.przejmij("anon"), 5 - 5 + 2, "przejmij: większa liczba sztuk, zwraca liczbę dodanych"); rowne((await L.api("GET", "kolekcja")).data.karty, { fire: 2, pika: 5, pot: 1 }, "przejmij: max z obu stron, nic nie ubyło");
    rowne(L.przejmij("anon"), 0, "przejmij: ponowne wywołanie nic nie zmienia"); await A.api("POST", "kolekcja/zmien", { karty: { pika: 3, ball: 1 } });
    rowne(L.przejmij("anon"), 4, "przejmij: po nowych kartach w źródle dołącza tylko przyrost"); rowne((await L.api("GET", "kolekcja")).data.karty, { ball: 1, fire: 2, pika: 8, pot: 1 }, "przejmij: przyrost dodany do konta");
    await L.api("POST", "kolekcja/zmien", { karty: { ball: -1 } }); rowne(L.przejmij("anon"), 0, "przejmij: karta zdjęta świadomie nie wraca"); rowne(L.przejmij("kod"), 0, "przejmij: własny klucz = 0"); rowne(L.przejmij("nie-ma-takiego"), 0, "przejmij: pusty klucz = 0");
    await L.wyslijTeraz(); await pusc(); rowne([s.dok.kolekcja.pika, s.dok.kolekcja.fire], [8, 2], "przejmij: wyniki trafiają na serwer");
  });
  // ---- nowszy schemat z serwera ----
  await bezpiecznie("nowszy schemat", async () => {
    const s = new Serwer(); s.dok = { schema: "kolekcja/v2", ver: 7, kolekcja: { pika: 9 }, talie: {}, ustawienia: {}, nowe: 1 }; const d = urzadzenie(s); await d.call("POST", "kolekcja/zmien", { karty: { fire: 1 } }); await d.start(); await d.L.wyslijTeraz(); await pusc();
    rowne([d.L.stan().blad, d.L.stan().konto, s.put], ["schemat", true, 0], "nowszy schemat: błąd, brak zapisu na serwer"); rowne(s.dok.ver, 7, "nowszy schemat: serwer nietknięty"); rowne(await d.kol(), { fire: 1 }, "nowszy schemat: lokalnie działa");
    await d.call("POST", "kolekcja/zmien", { karty: { fire: 1 } }); await d.z.przesun(60000); rowne(s.put, 0, "nowszy schemat: nadal nic nie wysyła"); t(d.L.stan().niewyslane > 0, "nowszy schemat: zmiany czekają lokalnie");
    const s2 = new Serwer(); s2.odrzuc = { status: 409, data: { kolekcja: { schema: "kolekcja/v3", ver: 2 } } }; const e = urzadzenie(s2); await e.call("POST", "kolekcja/zmien", { karty: { fire: 1 } }); await e.start(); await e.L.wyslijTeraz(); rowne(e.L.stan().blad, "schemat", "409 z nowszym schematem: tryb tylko lokalny");
    const s3 = new Serwer(); s3.odrzuc = { status: 403, data: {} }; const f = urzadzenie(s3); await f.start(); await f.call("POST", "kolekcja/zmien", { karty: { fire: 1 } }); await f.L.wyslijTeraz(); rowne(f.L.stan().konto, false, "stan.konto false po 401/403");
  });
}

// ======================= 5. test losowy: 2 urządzenia x 2 karty, gubione odpowiedzi, opóźnienia, 409, zamykanie, zmiana kodu =======================
async function losowaSynchronizacja(przebiegi, ziarno) {
  let zleRuny = 0; const pierwsze = [];
  for (let run = (+process.env.LOS_ONLY || 0) || 0; run < ((process.env.LOS_ONLY !== undefined) ? (+process.env.LOS_ONLY + 1) : przebiegi); run++) {
    const LOG = process.env.LOS_ONLY !== undefined; const rnd = los(ziarno + run * 7919), pick = a => a[Math.floor(rnd() * a.length)], ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const z = zegarTestowy(), konta = { A: new Serwer(), B: new Serwer() }, oczekujace = [], oczek = { A: {}, B: {} };
    const WYL = (process.env.LOS_WYL || "").split(","); let pGubOdp = WYL.includes("gub") ? 0 : 0.15, pGubZap = WYL.includes("gub") ? 0 : 0.06, pOpoz = WYL.includes("opoz") ? 0 : 0.25;
    const urzadzenia = [0, 1].map(i => ({ i, st: pamiecLS(), tabs: [], kod: "A", mine: {} }));
    if (LOG) for (const d of urzadzenia) { const o = d.st.setItem; d.st.setItem = (k, v) => { if (k.endsWith(":sync")) { const j = JSON.parse(v); console.log("  WRITE dev" + d.i, k, "baza.ver", j.baza.ver, "infl", j.inflight && j.inflight.id.slice(0, 4) + JSON.stringify(j.inflight.ops.d), "ops", JSON.stringify(j.ops.d), "stare", j.stare && JSON.stringify(j.stare.d)); } o(k, v); }; }
    const sb = zaladuj();
    function transport(kod, tab) {
      const S = konta[kod], zadanie = (typ, d) => new Promise((resolve, reject) => { oczekujace.push({ typ, d, S, tab, resolve, reject }); });
      return { pobierz: () => zadanie("get"), zapisz: d => zadanie("put", d) };
    }
    function obsluzNastepne(wymus) {
      if (!oczekujace.length) return false; const it = oczekujace.splice(Math.floor(rnd() * oczekujace.length), 1)[0];
      if (it.odp) { if (!it.tab.closed) (it.blad ? it.reject(new Error("sieć")) : it.resolve(it.odp)); return true; }
      if (!wymus && rnd() < pGubZap) { if (!it.tab.closed) it.reject(new Error("sieć")); return true; }   // żądanie zgubione przed serwerem
      const odp = it.typ === "get" ? it.S.getSync() : it.S.putSync(it.d);
      if (LOG) console.log("  srv", it.typ, "tab", it.tab.dev.i + it.tab.klucz, it.typ === "put" ? "base " + it.d.ver + " m=" + JSON.stringify(it.d.talie._sync && it.d.talie._sync.m) + " pot=" + it.d.kolekcja.pot : "", "->", odp.status, odp.data.ver, "pot=" + (odp.status === 409 ? odp.data.kolekcja.kolekcja.pot : it.S.dok.kolekcja.pot));
      if (!wymus && rnd() < pGubOdp) { if (!it.tab.closed) it.reject(new Error("sieć")); return true; }   // serwer przyjął, odpowiedź zgubiona
      if (!wymus && rnd() < pOpoz) { oczekujace.push({ odp, tab: it.tab, resolve: it.resolve, reject: it.reject }); return true; }   // odpowiedź spóźniona
      if (!it.tab.closed) it.resolve(odp); return true; }
    function otworz(dev, kod) {
      const tab = { closed: false, dev, kod, klucz: "k:" + kod }, okno = oknoTestowe(); tab.okno = okno;
      const czas = { teraz: z.czas.teraz, setTimeout: (f, ms) => z.czas.setTimeout(() => { if (!tab.closed) f(); }, ms), clearTimeout: z.czas.clearTimeout };
      tab.L = sb.KONTA_LOK.nowy({ k: CARDS, storage: dev.st, czas, zdarzenia: false, okno });
      tab.L.init({ klucz: tab.klucz, ...transport(kod, tab) }); dev.tabs.push(tab); return tab; }
    const zamknij = tab => { tab.closed = true; tab.dev.tabs = tab.dev.tabs.filter(x => x !== tab); };
    const powiadomKarty = (tab, p) => { for (const o of tab.dev.tabs) if (o !== tab && rnd() < p) o.okno.wyslij("storage", { key: tab.klucz + ":sync" }); };
    for (const d of urzadzenia) { otworz(d, "A"); if (rnd() < 0.7) otworz(d, "A"); }
    const kroki = ri(25, 55);
    for (let i = 0; i < kroki; i++) {
      const r = rnd(), d = pick(urzadzenia);
      if (r < 0.50 && d.tabs.length) {   // świadoma zmiana liczby sztuk
        const tab = pick(d.tabs), k = pick(["pika", "fire", "pot", "boss"]), mk = tab.klucz + "|" + d.i; d.mine[mk] = d.mine[mk] || {};
        let delta = ri(1, 3); if (rnd() < 0.35 && (d.mine[mk][k] || 0) > 0) delta = -ri(1, d.mine[mk][k]);
        const res = await zLimitem(tab.L.api("POST", "kolekcja/zmien", { karty: { [k]: delta } }), 200, "api w losowym teście").catch(e => ({ status: 599, data: { error: String(e.message) } }));
        if (LOG) console.log("  api", d.i + tab.klucz, k, delta, res.status);
        if (res.status === 200) { d.mine[mk][k] = (d.mine[mk][k] || 0) + delta; oczek[tab.kod][k] = (oczek[tab.kod][k] || 0) + delta; } else { pierwsze.push("run " + run + ": api status " + res.status); zleRuny++; }
        powiadomKarty(tab, 0.5); }
      else if (r < 0.75) { const n = ri(1, 4); for (let j = 0; j < n; j++) { obsluzNastepne(false); await pusc(); } }
      else if (r < 0.87) await z.przesun(ri(100, 6000));
      else if (r < 0.92 && d.tabs.length) { const tab = pick(d.tabs); tab.L.wyslijTeraz(); await pusc(); }
      else if (r < 0.96 && d.tabs.length && !WYL.includes("zamk")) { zamknij(pick(d.tabs)); if (rnd() < 0.7 || !d.tabs.length) otworz(d, pick(["A", "A", "B"])); }   // zamknięcie karty (jej odpowiedzi ginął)
      else if (d.tabs.length && !WYL.includes("kod")) { const tab = pick(d.tabs), nowy = tab.kod === "A" ? "B" : "A"; tab.kod = nowy; tab.klucz = "k:" + nowy; tab.L.init({ klucz: tab.klucz, ...transport(nowy, tab) }); await pusc(); }   // zmiana kodu w karcie
    }
    // ---- rozliczenie: sieć działa, wszystkie klucze otwarte na nowo i wysłane ----
    pGubOdp = pGubZap = pOpoz = 0;
    for (let i = 0; i < 40 && oczekujace.length; i++) { obsluzNastepne(true); await pusc(); }
    for (const d of urzadzenia) for (const tab of [...d.tabs]) zamknij(tab);
    const koncowe = []; for (const d of urzadzenia) for (const kod of ["A", "B"]) koncowe.push(otworz(d, kod));
    for (let obrot = 0; obrot < 12; obrot++) {
      for (const tab of koncowe) tab.L.wyslijTeraz(); for (let i = 0; i < 30; i++) { if (!obsluzNastepne(true)) await pusc(); else await pusc(); }
      await z.przesun(400000); if (koncowe.every(tb => tb.L.stan().niewyslane === 0) && !oczekujace.length) break; }
    for (const tab of koncowe) { tab.L.init({ klucz: tab.klucz, ...transport(tab.kod, tab) }); }   // ostatnie odświeżenie widoku z serwera (jak powrót do karty)
    for (let i = 0; i < 20; i++) { obsluzNastepne(true); await pusc(); } await z.przesun(1000); for (let i = 0; i < 20; i++) { obsluzNastepne(true); await pusc(); }
    const nieczyste = koncowe.filter(tb => tb.L.stan().niewyslane !== 0).length;
    let zlo = nieczyste ? ["niewysłane: " + nieczyste] : [];
    for (const kod of ["A", "B"]) for (const k of ["pika", "fire", "pot", "boss"]) { const ma = konta[kod].dok.kolekcja[k] || 0, ma0 = oczek[kod][k] || 0; if (ma !== ma0) zlo.push("konto " + kod + " " + k + ": serwer " + ma + " != suma zmian " + ma0); }
    for (const tab of koncowe) { const widok = (await tab.L.api("GET", "kolekcja")).data.karty; for (const k of ["pika", "fire", "pot", "boss"]) if ((widok[k] || 0) !== (oczek[tab.kod][k] || 0)) zlo.push("widok " + tab.klucz + "/" + tab.dev.i + " " + k + ": " + (widok[k] || 0) + " != " + (oczek[tab.kod][k] || 0)); }
    if (zlo.length && process.env.LOS_DBG) { console.log("DBG run", run, zlo.join("; ")); for (const d of urzadzenia) for (const [k, v] of d.st.m) if (k.endsWith(":sync")) console.log("  dev", d.i, k, v.slice(0, 700)); console.log("  A:", JSON.stringify(konta.A.dok).slice(0, 400), "oczek", JSON.stringify(oczek)); }
    if (zlo.length) { zleRuny++; if (pierwsze.length < 6) pierwsze.push("przebieg " + run + " (ziarno " + (ziarno + run * 7919) + "): " + zlo.slice(0, 3).join("; ")); }
    for (const tab of koncowe) zamknij(tab);
  }
  t(zleRuny === 0, "losowa synchronizacja: końcowa liczba sztuk = suma świadomych zmian (" + przebiegi + " przebiegów, 2 urządzenia x 2 karty)", zleRuny + " złych; " + pierwsze.join(" || "));
  console.log("[losowa synchronizacja] przebiegów: " + przebiegi + ", złych: " + zleRuny);
}

// ======================= uruchomienie =======================
const t0 = Date.now();
if (!opt.tylkoNowe) await scenariusze(); if (!opt.tylkoNowe) console.log("[scenariusze] gotowe, asercji dotąd: " + ok + ", błędów: " + zle);
if (!opt.tylkoNowe) await synchronizacja(); await poprawki(); console.log("[synchronizacja] gotowe, asercji dotąd: " + ok + ", błędów: " + zle);
await losowaSynchronizacja(+(opt.losowe || 500), ZIARNO); console.log("[losowa] gotowe, błędów: " + zle);
if (!opt.tylkoNowe) await rozniczkowy("fixture", CARDS, N_CIAGOW, N_OPS, ZIARNO);
const KR = opt.tylkoNowe ? null : kartyRzeczywiste(60); if (opt.tylkoNowe) console.log("[różnicowy] pominięty (--tylkoNowe)"); else if (KR) await rozniczkowy("karty z cards.json", KR, Math.max(50, Math.round(N_CIAGOW / 3)), N_OPS, ZIARNO + 100); else console.log("[różnicowy karty z cards.json] POMINIĘTY: brak data/cards.json");
for (const b of bledy) console.log("BŁĄD: " + b);
console.log((zle ? "NIE PRZESZŁO" : "OK") + ": asercji " + (ok + zle) + ", błędów " + zle + ", czas " + ((Date.now() - t0) / 1000).toFixed(1) + " s");
process.exit(zle ? 1 : 0);
