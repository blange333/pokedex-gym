// Kreator: stan bez widoku – cofnij/ponów, szkic i bezpieczny zapis (błąd zapisu nie gubi karty).
import { createStore, saveCard, starterTemplate } from "../src/kreator-stan.js";
let zle = 0; const ok = (n, c, d = "") => { console.log((c ? "OK   " : "BŁĄD ") + n + (c ? "" : "  → " + JSON.stringify(d).slice(0, 600))); if (!c) zle++; };
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };

{ const st = mem(), s = createStore({ storage: st }), a = s.get();
  ok("nowy szkic z szablonu, nic do cofnięcia", a.typ === "pokemon" && !s.canUndo() && !s.canRedo());
  for (const n of ["P", "Pi", "Pik"]) s.change(c => { c.n = n; }, "nazwa"); s.change(c => { c.hp = 120; }); s.change(c => { c.hp = 120; });
  ok("pisanie nazwy = jeden krok; zmiana bez różnicy = brak kroku", s.get().n === "Pik" && s.undo() && s.get().hp === a.hp && s.get().n === "Pik" && s.undo() && s.get().n === a.n && !s.canUndo(), s.get());
  ok("ponów przywraca po kolei", s.redo() && s.get().n === "Pik" && s.get().hp === a.hp && s.redo() && s.get().hp === 120 && !s.canRedo());
  s.undo(); s.change(c => { c.hp = 60; }); ok("nowa zmiana kasuje ponów", !s.canRedo() && s.get().hp === 60);
  s.replace(starterTemplate("item")); ok("zmianę rodzaju da się cofnąć", s.get().typ === "item" && s.undo() && s.get().hp === 60);
  s.change(c => { c.n = "A"; }, "nazwa"); s.undo(); s.change(c => { c.n = "B"; }, "nazwa"); ok("po cofnięciu pisanie zaczyna nowy krok", s.undo() && s.get().n === "Pik");
  ok("szkic przetrwa ponowne otwarcie", JSON.stringify(createStore({ storage: st }).get()) === JSON.stringify(s.get()));
  for (let i = 0; i < 80; i++) s.change(c => { c.hp = 30 + i; }); let n = 0; while (s.undo()) n++; ok("historia ma limit 50 kroków", n === 50, n);
  const p = createStore({ storage: { getItem: () => "{zepsute", setItem: () => { throw new Error("pełno"); } } }); p.change(c => { c.hp = 50; }); ok("brak miejsca: zmiana działa, a widok wie, że szkic nie jest zapisany", p.get().hp === 50 && !p.draftSaved()); }

const baza = blad => { const K = new Map(), log = []; return { K, log, saveFanCard: async c => { log.push("zapis"); if (blad.zapis) throw new Error("QuotaExceeded"); K.set(c.k, c); }, deleteFanCard: async k => { log.push("usun"); if (blad.usun) throw new Error("x"); K.delete(k); }, loadImage: async () => ({ blob: "B" }) }; };
const rej = sync => { const L = []; return { L, fanDodaj: c => L.push("dodaj " + c.k), fanUsun: k => L.push("usun " + k), fanPodmienWTaliach: (a, b) => L.push("talie " + a + ">" + b), syncZapisz: async c => { L.push("konto+ " + c.k); return { ok: sync }; }, syncUsun: async k => { L.push("konto- " + k); } }; };
const czekaj = () => new Promise(r => setTimeout(r, 5));
{ const bl = {}, db = baza(bl), r = rej(true), c1 = await saveCard(starterTemplate("pokemon"), { db, reg: r, image: async () => "data:x" }); await czekaj();
  ok("pierwszy zapis: klucz, wersja 1, obraz", /^fan-/.test(c1.k) && c1.ver === 1 && c1.cardImgDataUrl === "data:x" && db.K.size === 1 && !db.log.includes("usun"), c1);
  const e = { ...c1, hp: 200 }, przed = JSON.stringify(e); bl.zapis = true; r.L.length = 0; let wyj = ""; try { await saveCard(e, { db, reg: r }); } catch (x) { wyj = x.message; } await czekaj();
  ok("błąd zapisu: stara karta zostaje w bazie, w grze i w taliach, szkic bez zmian", wyj === "QuotaExceeded" && db.K.has(c1.k) && !r.L.length && JSON.stringify(e) === przed, { wyj, L: r.L });
  bl.zapis = false; db.log.length = 0; const c2 = await saveCard(e, { db, reg: r }); await czekaj();
  ok("edycja: najpierw zapis, potem usunięcie; talie podmienione przed usunięciem", c2.k !== c1.k && c2.ver === 2 && db.log.join() === "zapis,usun" && db.K.size === 1 && r.L.indexOf(`talie ${c1.k}>${c2.k}`) < r.L.indexOf("usun " + c1.k), r.L);
  ok("konto: stara wersja usunięta dopiero po zapisaniu nowej", r.L.indexOf("konto- " + c1.k) > r.L.indexOf("konto+ " + c2.k), r.L);
  const r2 = rej(false); bl.usun = true; const c3 = await saveCard({ ...c2, hp: 70 }, { db, reg: r2, image: async () => { throw new Error("canvas"); } }); await czekaj();
  ok("konto niedostępne: stara wersja na koncie zostaje; błąd obrazu i usuwania nie przerywa zapisu", db.K.has(c3.k) && c3.cardImgDataUrl === "" && !r2.L.some(x => x.startsWith("konto-")), r2.L); }
console.log(zle ? `\n${zle} BŁĘDÓW` : "\nOK"); process.exit(zle ? 1 : 0);
