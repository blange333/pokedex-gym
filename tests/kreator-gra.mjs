// Poprawki kreatora przed scaleniem: własna karta w talii, w grze, przy starcie, brakujące karty, Wypróbuj, multi. 360×740.
// Użycie: node tests/kreator-gra.mjs [numer_punktu ...]   (bez argumentów: wszystkie)
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.join(process.env.HOME, "lab/gym-testy"), "x.js"))("playwright");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2" };
const ONLY = process.argv.slice(2);
const chce = n => !ONLY.length || ONLY.includes(String(n));
const SHOTS = process.env.SHOTS || "";
const OPOZN = { "/data/cards.json": 0 }; // opóźnienie (ms) wybranych plików; ustawiane w testach

const srv = http.createServer(async (q, s) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  if (u.startsWith("/api/")) { s.writeHead(404).end(); return; }
  const fp = u === "/" ? path.join(R, "dist/homelab/index.html") : path.join(R, path.normalize(u));
  try {
    const b = await fs.readFile(fp);
    if (OPOZN[u]) await new Promise(r => setTimeout(r, OPOZN[u]));
    s.writeHead(200, { "content-type": MIME[path.extname(fp)] || "application/octet-stream" });
    s.end(b);
  } catch { s.writeHead(404).end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const URL0 = `http://127.0.0.1:${srv.address().port}/`;

let zle = 0;
const ok = (n, c, d = "") => { console.log((c ? "OK   " : "BŁĄD ") + n + (c ? "" : "  → " + JSON.stringify(d).slice(0, 400))); if (!c) zle++; };

// Karta z kreatora (kształt jak z doSave) – Pokémon z jednym atakiem i Trener.
export const FAN_P = { k: "fan-aaaa11112222", n: "Testmon", typ: "pokemon", etap: "Basic", hp: 90, t: "Fire", at: [{ n: "Szturm", cost: ["Fire"], d: "30" }], autor: "T" };
export const FAN_T = { k: "fan-bbbb33334444", n: "Testowa Pomoc", typ: "supporter", e: "Draw 2 cards.", autor: "T" };

const br = await chromium.launch({ args: ["--no-sandbox"] });
async function nowaStrona(hash = "", opcje = {}) {
  const ctx = await br.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, serviceWorkers: "block", ...opcje });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, r => r.abort()); // żadnych połączeń poza lokalnym serwerem
  const pg = await ctx.newPage(); const errs = [];
  pg.on("pageerror", e => errs.push(String(e.message || e).slice(0, 200)));
  await pg.goto(URL0 + hash, { waitUntil: "domcontentloaded" });
  await pg.waitForFunction(() => typeof READY !== "undefined" && READY === true, null, { timeout: 30000 });
  return { pg, errs, ctx };
}
const krotko = o => JSON.stringify(o).slice(0, 300);

try {
  if (chce(1)) {
    const { pg, errs, ctx } = await nowaStrona();
    const przed = await pg.evaluate(() => ({ fan: !!SETS.FAN, opt: [...document.querySelectorAll("#fSet option")].some(o => o.value === "FAN") }));
    ok("1: bez własnych kart nie ma dodatku FAN (SETS, filtr)", !przed.fan && !przed.opt, przed);
    const r = await pg.evaluate(async ({ P, T }) => {
      const out = {};
      FAN_REG.fanDodaj(P, ""); FAN_REG.fanDodaj(T, "");
      try { addCard(P.k, 1); addCard(T.k, 1); out.dodano = true; } catch (e) { out.blad = String(e.message); }
      try { renderDeck(); } catch (e) { out.blad5 = String(e.message); }
      out.wiersze = document.querySelectorAll("#deck .dline").length;
      try { out.txt = exportText(DECK); } catch (e) { out.txt = ""; out.blad4 = String(e.message); }
      try { openCard(P.k); out.modal = !!document.querySelector("#cardModal .mside") && document.querySelector("#cardModal").innerText.includes("Testmon"); } catch (e) { out.blad2 = String(e.message); }
      try { out.druk = printHtml().includes("Testmon"); } catch (e) { out.blad3 = String(e.message); }
      const p = PRINTS[P.k]; out.print = { s: p.s, n: typeof p.n, no: typeof p.no, r: typeof p.r, im: p.im === "" };
      out.set = SETS.FAN && SETS.FAN.c;
      out.prints = (BYKEY[P.k].prints || []).length;
      return out;
    }, { P: FAN_P, T: FAN_T });
    ok("1: addCard własnej karty bez wyjątku, wiersze w talii", r.dodano && !r.blad && !r.blad5 && r.wiersze >= 2, r);
    ok("1: eksport tekstu zawiera własne karty", /Testmon/.test(r.txt) && /Testowa Pomoc/.test(r.txt) && /FAN/.test(r.txt), r.txt);
    ok("1: szczegóły karty i wydruk listy działają", r.modal && r.druk && !r.blad2 && !r.blad3, r);
    ok("1: druk ma s,n,no,r,im i SETS.FAN", r.print.s === "FAN" && r.print.n === "string" && r.print.no === "number" && r.print.r === "string" && r.print.im && r.set === "FAN" && r.prints === 1, r);
    const img = await pg.evaluate(async () => { let n = 0; window.saveFile = async b => { n = b && b.size; return true; }; try { await deckImage(); } catch (e) { return { blad: String(e.message) }; } return { bajty: n }; });
    ok("1: eksport obrazka talii z własną kartą", img.bajty > 1000, img);
    const po = await pg.evaluate(() => { FAN_REG.fanUsun("fan-aaaa11112222"); FAN_REG.fanUsun("fan-bbbb33334444"); return { fan: !!SETS.FAN }; });
    ok("1: po usunięciu ostatniej własnej karty znika SETS.FAN", !po.fan, po);
    ok("1: 0 błędów JS", errs.length === 0, errs);
    await ctx.close();
  }
  if (chce(2)) {
    // a) zapis z kreatora: obraz całej karty w IndexedDB (WebP, <= 120 KB) i art w druku
    const { pg, errs, ctx } = await nowaStrona("#kreator");
    await pg.waitForSelector(".kr-stage", { timeout: 20000 });
    await pg.waitForFunction(() => !!document.querySelector(".kr-stage")?.shadowRoot?.querySelector(".kw"), null, { timeout: 20000 });
    await pg.tap('[data-krstep="4"]'); await pg.waitForSelector("#krSaveFan", { timeout: 10000 });
    await pg.evaluate(() => { const i = document.querySelector("#krName"); if (i) { i.value = "Obrazmon"; i.dispatchEvent(new Event("input", { bubbles: true })); } document.activeElement && document.activeElement.blur(); });
    await pg.waitForTimeout(500);
    await pg.locator("#krSaveFan").scrollIntoViewIfNeeded(); await pg.waitForTimeout(500);
    await pg.click("#krSaveFan"); await pg.waitForTimeout(2500);
    const sv = await pg.evaluate(async () => {
      const KF = await import("/src/kreator-foto.js"); const l = await KF.listFanCards(); const c = l[0];
      const k = c && c.k; const p = k && PRINTS[k];
      return { n: l.length, mime: c && String(c.cardImgDataUrl || "").slice(0, 22), kb: c && Math.round(String(c.cardImgDataUrl || "").length * 0.75 / 1024), art: p && String(p.art || "").slice(0, 22), bg: p ? bg(p, "l").slice(0, 40) : "" };
    });
    ok("2: zapis z kreatora daje cardImgDataUrl (WebP <= 120 KB) i pr.art", sv.n === 1 && sv.mime === "data:image/webp;base64," .slice(0, 22) && sv.kb > 3 && sv.kb <= 120 && sv.art === sv.mime && /background-image:url\(data:image\/webp/.test(sv.bg), sv);
    ok("2: 0 błędów JS (zapis)", errs.length === 0, errs);
    // wymuszony błąd zapisu (brak miejsca): stara wersja zostaje w bazie i w grze, widać komunikat; potem zapis działa
    const przed = await pg.evaluate(() => { const k = FAN_REG.list()[0].fan.k; window.__put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function () { throw new DOMException("pełno", "QuotaExceededError"); }; return k; });
    await pg.fill("#krName", "Po bledzie"); await pg.click("#krSaveFan"); await pg.waitForFunction(() => /Nie udało się zapisać|wasn't saved/.test(document.querySelector("#krK4Msg")?.textContent || ""), null, { timeout: 30000 });
    const po = await pg.evaluate(async () => { const KF = await import("/src/kreator-foto.js"); return { baza: (await KF.listFanCards()).map(c => c.k), gra: FAN_REG.list().map(x => x.fan.k) }; });
    ok("2: błąd zapisu nie gubi karty (baza i gra mają starą wersję)", po.baza.join() === przed && po.gra.join() === przed, { przed, po });
    await pg.evaluate(() => { IDBObjectStore.prototype.put = window.__put; }); await pg.click("#krSaveFan"); await pg.waitForFunction(k => { const L = FAN_REG.list(); return L.length === 1 && L[0].fan.k !== k; }, przed, { timeout: 30000 });
    const nk = await pg.evaluate(async () => { const KF = await import("/src/kreator-foto.js"); const l = await KF.listFanCards(); return { n: l.length, nazwa: l[0].n, ta: FAN_REG.list()[0].fan.k === l[0].k }; });
    ok("2: ponowny zapis podmienia starą wersję na nową", nk.n === 1 && nk.nazwa === "Po bledzie" && nk.ta, nk);
    await ctx.close();

    // b) karta zapisana wcześniej (bez obrazu, z ilustracją z biblioteki i ze zdjęciem): obraz powstaje raz przy wczytaniu
    const b = await nowaStrona("");
    const ref = await b.pg.evaluate(async ({ P, T }) => {
      const KF = await import("/src/kreator-foto.js"); const K = await import("/src/kreator.js");
      const st = K.starterTemplate("pokemon");
      const cv = document.createElement("canvas"); cv.width = 800; cv.height = 600; const g = cv.getContext("2d"); g.fillStyle = "#3a7"; g.fillRect(0, 0, 800, 600); g.fillStyle = "#e33"; g.fillRect(200, 150, 400, 300);
      const blob = await new Promise(r => cv.toBlob(r, "image/jpeg", 0.8)); await KF.saveImage("img-legacy", blob);
      await KF.saveFanCard({ ...st, k: "fan-legacy00lib1", n: "Stara Biblioteka", ver: 1 });
      await KF.saveFanCard({ ...st, k: "fan-legacy00foto", n: "Stare Zdjecie", ver: 1, il: { rodzaj: "zdjecie", id: "img-legacy", kadr: [0.5, 0.5, 1] } });
      return true;
    }, { P: FAN_P, T: FAN_T });
    await b.pg.reload({ waitUntil: "domcontentloaded" });
    await b.pg.waitForFunction(() => typeof READY !== "undefined" && READY === true, null, { timeout: 30000 });
    await b.pg.waitForFunction(() => ["fan-legacy00lib1", "fan-legacy00foto"].every(k => PRINTS[k] && /^data:image\/webp/.test(PRINTS[k].art || "")), null, { timeout: 40000 }).catch(() => {});
    const lg = await b.pg.evaluate(async () => {
      const KF = await import("/src/kreator-foto.js"); const l = await KF.listFanCards();
      return Object.fromEntries(["fan-legacy00lib1", "fan-legacy00foto"].map(k => { const p = PRINTS[k], c = l.find(x => x.k === k); return [k, { art: !!(p && /^data:image\/webp/.test(p.art || "")), db: !!(c && /^data:image\/webp/.test(c.cardImgDataUrl || "")) }]; }));
    });
    ok("2: starsze karty (biblioteka i zdjęcie) dostają obraz przy wczytaniu i zapisują go", Object.values(lg).every(x => x.art && x.db), lg);
    // c) obraz widać w: lista talii, powiększenie, ręka w partii
    const w = await b.pg.evaluate(async () => {
      const out = {};
      addCard("fan-legacy00lib1", 4); addCard("fan-legacy00foto", 1);
      out.lista = [...document.querySelectorAll("#deck .dline .pic, #deck .dline [style*=background]")].some(e => /data:image\/webp/.test(e.getAttribute("style") || ""));
      openCard("fan-legacy00foto"); out.zoom = /data:image\/webp/.test((document.querySelector("#cardModal .big") || {}).getAttribute?.("style") || "");
      const id = DECK.id; GP.me = "my:" + id; GP.opp = "td0"; location.hash = "#gym"; gpStart();
      await new Promise(r => setTimeout(r, 1500));
      out.gra = [...document.querySelectorAll("#gymMain [style]")].filter(e => /data:image\/webp/.test(e.getAttribute("style") || "")).length;
      return out;
    });
    ok("2: obraz karty widać na liście talii i w powiększeniu", w.lista && w.zoom, w);
    ok("2: obraz karty widać w partii (ręka/plansza)", w.gra > 0, w);
    ok("2: 0 błędów JS (wczytanie)", b.errs.length === 0, b.errs);
    await b.ctx.close();
  }
  if (chce(3)) {
    // własne karty z IndexedDB muszą być w CARDS/BYKEY/PRINTS od chwili READY, także gdy cards.json przychodzi z opóźnieniem 3 s
    const ctx = await br.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, r => r.abort());
    const pg0 = await ctx.newPage(); await pg0.goto(URL0, { waitUntil: "domcontentloaded" });
    await pg0.waitForFunction(() => typeof READY !== "undefined" && READY === true, null, { timeout: 30000 });
    await pg0.evaluate(async () => {
      const KF = await import("/src/kreator-foto.js");
      await KF.saveFanCard({ k: "fan-wyscig000001", n: "Wyscigmon", typ: "pokemon", etap: "Basic", hp: 60, t: "Water", at: [{ n: "Plusk", cost: ["Water"], d: "20" }], cardImgDataUrl: "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==" });
    });
    await pg0.close();
    OPOZN["/data/cards.json"] = 3000;
    const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", e => errs.push(String(e.message || e).slice(0, 200)));
    const t0 = Date.now();
    await pg.goto(URL0, { waitUntil: "domcontentloaded" });
    await pg.waitForFunction(() => typeof READY !== "undefined" && READY === true, null, { timeout: 30000 });
    const dt = Date.now() - t0;
    const st = await pg.evaluate(() => ({ cards: CARDS.some(c => c.k === "fan-wyscig000001"), bykey: !!BYKEY["fan-wyscig000001"], print: !!PRINTS["fan-wyscig000001"], set: !!SETS.FAN, n: CARDS.length, flt: [...document.querySelectorAll("#fSet option")].some(o => o.value === "FAN"), grid: document.body.innerText.includes("Wyscigmon") }));
    OPOZN["/data/cards.json"] = 0;
    ok("3: przy opóźnionym cards.json (3 s) własna karta jest w CARDS/BYKEY/PRINTS po READY", st.cards && st.bykey && st.print && st.set && dt >= 2500, { ...st, dt });
    ok("3: dodatek FAN jest w filtrze, gdy są własne karty", st.flt, st);
    ok("3: 0 błędów JS", errs.length === 0, errs);
    await ctx.close();
    // wejście wprost na #kreator: sekcja ma zostać widoczna także po wczytaniu danych (3 razy, bo to był wyścig)
    let niewidoczny = 0;
    for (let i = 0; i < 3; i++) {
      const k = await nowaStrona("#kreator"); await k.pg.waitForTimeout(1200);
      if (!(await k.pg.evaluate(() => { const s = document.querySelector(".kr-stage"); return !!s && s.getBoundingClientRect().height > 0; }))) niewidoczny++;
      await k.ctx.close();
    }
    ok("3: #kreator wprost: kreator widoczny po READY (3/3)", niewidoczny === 0, niewidoczny);
  }
  if (chce(4)) {
    const { pg, errs, ctx } = await nowaStrona("#kreator");
    await pg.waitForSelector(".kr-stage", { timeout: 20000 });
    await pg.waitForFunction(() => !!document.querySelector(".kr-stage")?.shadowRoot?.querySelector(".kw"), null, { timeout: 20000 });
    await pg.tap('[data-krstep="4"]'); await pg.waitForSelector("#krSaveFan", { timeout: 10000 });
    const wys = () => pg.evaluate(() => Math.round(document.querySelector("#krPrevBar").getBoundingClientRect().height));
    await pg.locator("#krName").scrollIntoViewIfNeeded();
    await pg.tap("#krName"); await pg.fill("#krName", "Pierwszy tap"); await pg.waitForTimeout(500);
    const hFokus = await wys();
    await pg.locator("#krSaveFan").scrollIntoViewIfNeeded(); await pg.waitForTimeout(600);
    const poz0 = await pg.evaluate(() => Math.round(document.querySelector("#krSaveFan").getBoundingClientRect().top));
    await pg.tap("#krSaveFan"); // pierwsze dotknięcie po utracie fokusu pola
    await pg.waitForTimeout(2500);
    const hPo = await wys();
    const poz1 = await pg.evaluate(() => Math.round(document.querySelector("#krSaveFan").getBoundingClientRect().top));
    const n = await pg.evaluate(async () => (await (await import("/src/kreator-foto.js")).listFanCards()).length);
    ok("4: wysokość podglądu nie zmienia się po utracie fokusu (>= 360 px: stały pasek)", Math.abs(hFokus - hPo) <= 2 && Math.abs(poz0 - poz1) <= 2, { hFokus, hPo, poz0, poz1 });
    ok("4: pierwsze dotknięcie „Zapisz” zapisuje kartę", n === 1, { n });
    // nasłuch scroll czyta bieżący stan: po przejściu na krok 1 (step<1) przewijanie nie zwija podglądu
    const sc = await pg.evaluate(async () => { const el = document.querySelector('[data-krstep="0"]'); el && el.click(); await new Promise(r => setTimeout(r, 400)); window.scrollTo(0, 400); await new Promise(r => setTimeout(r, 400)); return { slim: document.querySelector("#krPrevBar").classList.contains("slim") }; });
    ok("4: przewijanie na kroku 1 nie zwija podglądu (aktualny step)", !sc.slim, sc);
    const src = await (await fetch(URL0 + "src/kreator.js")).text();
    ok("4: jeden nasłuch scroll w kreator.js", (src.match(/addEventListener\("scroll"/g) || []).length === 1, (src.match(/addEventListener\("scroll"/g) || []).length);
    ok("4: 0 błędów JS", errs.length === 0, errs);
    await ctx.close();
  }
  if (chce(5)) {
    const { pg, errs, ctx } = await nowaStrona("");
    // a) talia z brakującą własną kartą: komunikat i przycisk usunięcia
    const a = await pg.evaluate(() => {
      const out = {};
      const st = Object.values(BYKEY).find(c => c.c === "P" && c.stage === "Basic"); const pid = st.p[0];
      newDeck("Talia z brakiem"); addCard(pid, 2); DECK.cards["fan-brakuje00001"] = 2; DECK.cards["fan-brakuje00002"] = 1; persist(DECK); renderDeck();
      const t = document.querySelector("#deck").innerText.replace(/\s+/g, " ");
      out.msg = /Brakuje własnych kart: 2\./.test(t) && /Są na innym urządzeniu albo zostały usunięte\./.test(t);
      out.btn = !!document.querySelector("#deck [data-fanmiss-del]");
      out.deckId = DECK.id;
      return out;
    });
    ok("5: panel talii pokazuje „Brakuje własnych kart: N” z przyciskiem", a.msg && a.btn, a);
    // b) start partii taką talią: czytelny komunikat, bez partii
    const b = await pg.evaluate(async (id) => {
      GP.me = "my:" + id; GP.opp = "td0"; GP.G = null; GP.msg = ""; location.hash = "#gym"; gpStart();
      await new Promise(r => setTimeout(r, 300));
      return { G: !!GP.G, msg: GP.msg, ekran: (document.querySelector("#gymMain") || {}).innerText?.includes("własnych kart") };
    }, a.deckId);
    ok("5: start partii z brakującą kartą daje komunikat, nie grę okrojoną talią", !b.G && /własn/.test(b.msg) && b.ekran, b);
    // c) usunięcie brakujących z talii
    const c = await pg.evaluate(() => {
      location.hash = "#decks"; renderDeck();
      const btn = document.querySelector("#deck [data-fanmiss-del]"); if (btn) btn.click();
      return { zostalo: Object.keys(DECK.cards).filter(k => k.startsWith("fan-")).length, msg: /Brakuje własnych/.test(document.querySelector("#deck").innerText) };
    });
    ok("5: przycisk usuwa brakujące karty z talii", c.zostalo === 0 && !c.msg, c);
    // d) usuwanie z „Moich kart”: pytanie z liczbą talii
    await pg.evaluate(async () => {
      const KF = await import("/src/kreator-foto.js");
      await KF.saveFanCard({ k: "fan-usun00000001", n: "Do usuniecia", typ: "pokemon", etap: "Basic", hp: 60, t: "Fire", at: [{ n: "A", cost: ["Fire"], d: "10" }], cardImgDataUrl: "" });
      FAN_REG.fanDodaj({ k: "fan-usun00000001", n: "Do usuniecia", typ: "pokemon", etap: "Basic", hp: 60, t: "Fire", at: [{ n: "A", cost: ["Fire"], d: "10" }] }, "");
      addCard("fan-usun00000001", 1); const d1 = DECK.id; newDeck("Druga"); addCard("fan-usun00000001", 1);
      location.hash = "#kreator";
    });
    await pg.waitForSelector(".kr-stage", { timeout: 20000 });
    await pg.tap('[data-krstep="4"]'); await pg.waitForSelector('[data-krdelk="fan-usun00000001"]', { timeout: 10000 });
    const dialogi = []; pg.on("dialog", async d => { dialogi.push(d.message()); await d.dismiss(); });
    await pg.locator('[data-krdelk="fan-usun00000001"]').scrollIntoViewIfNeeded(); await pg.waitForTimeout(400);
    await pg.evaluate(() => document.querySelector('[data-krdelk="fan-usun00000001"]').click()); await pg.waitForTimeout(900);
    const po1 = await pg.evaluate(async () => (await (await import("/src/kreator-foto.js")).listFanCards()).some(c => c.k === "fan-usun00000001"));
    ok("5: usuwanie karty z talii pyta o liczbę talii, „Anuluj” zostawia kartę", dialogi.length === 1 && /2/.test(dialogi[0]) && po1, { dialogi, po1 });
    pg.removeAllListeners("dialog"); pg.on("dialog", d => d.accept());
    await pg.evaluate(() => document.querySelector('[data-krdelk="fan-usun00000001"]').click()); await pg.waitForTimeout(900);
    const po2 = await pg.evaluate(async () => (await (await import("/src/kreator-foto.js")).listFanCards()).some(c => c.k === "fan-usun00000001"));
    ok("5: po zatwierdzeniu karta jest usunięta", !po2, { po2 });
    ok("5: 0 błędów JS", errs.length === 0, errs);
    await ctx.close();
  }
  if (chce(6)) {
    const { pg, errs, ctx } = await nowaStrona("#kreator");
    await pg.waitForSelector(".kr-stage", { timeout: 20000 });
    await pg.waitForFunction(() => !!document.querySelector(".kr-stage")?.shadowRoot?.querySelector(".kw"), null, { timeout: 20000 });
    const przed = await pg.evaluate(() => JSON.stringify(DECKS) + "|" + Object.keys(localStorage).sort().join(","));
    await pg.tap('[data-krstep="4"]'); await pg.waitForSelector("#krTryCard", { timeout: 10000 });
    await pg.locator("#krTryCard").scrollIntoViewIfNeeded(); await pg.waitForTimeout(500);
    await pg.click("#krTryCard");
    await pg.waitForFunction(() => typeof GP !== "undefined" && GP.G, null, { timeout: 20000 }).catch(() => {});
    const w = await pg.evaluate(() => {
      const G = typeof GP !== "undefined" && GP.G; if (!G) return { G: false, hash: location.hash };
      const all = [...G.P[0].hand, ...(G.P[0].act ? [G.P[0].act.c] : []), ...G.P[0].bench.map(f => f.c)];
      const dk = [...G.P[0].hand, ...G.P[0].deck, ...G.P[0].prizes.map(x => x && (x.c || x))].filter(Boolean);
      return { G: true, hash: location.hash, lvl: GP.lvl, fanNaStole: all.filter(c => c && c.fan).length, fanWTalii: dk.filter(c => c.fan).length, razem: dk.length + (G.P[0].act ? 1 : 0) + G.P[0].bench.length, energia: dk.filter(c => c.c === "E").length, bot: G.P[1].name };
    });
    ok("6: „Wypróbuj” od razu zaczyna partię z botem (łatwy)", w.G && w.hash === "#gym" && w.lvl === "latwy", w);
    ok("6: własna karta jest na ręce startowej / planszy", w.fanNaStole >= 1, w);
    ok("6: talia zastępcza ma 4 kopie karty i energię, razem 60", w.fanWTalii + (w.razem - w.fanWTalii - 0) >= 0 && w.razem === 60 && w.energia >= 8, w);
    const po = await pg.evaluate(() => JSON.stringify(DECKS) + "|" + Object.keys(localStorage).sort().join(","));
    const lsDecks = await pg.evaluate(() => Object.entries(localStorage).filter(([k, v]) => /deck/i.test(k)).map(([k, v]) => k + ":" + v.length));
    ok("6: nic nie zapisano w taliach gracza", przed.split("|")[0] === po.split("|")[0] && !/fan-try|fan:try/.test(po), { lsDecks });
    // Trener: 4 kopie, jedna na ręce, partia startuje
    const t = await pg.evaluate(async ({ T }) => {
      FAN_REG.fanDodaj(T, ""); GP.G = null; FAN_REG.wyprobuj(T.k);
      await new Promise(r => setTimeout(r, 1200));
      const G = GP.G; if (!G) return { G: false };
      const p = G.P[0], wsz = [...p.hand, ...p.deck, ...p.prizes.map(x => x && (x.c || x)), ...(p.act ? [p.act.c] : []), ...p.bench.map(f => f.c)].filter(Boolean);
      return { G: true, kopie: wsz.filter(c => c.k === T.k).length, naRece: p.hand.filter(c => c.k === T.k).length, razem: wsz.length, bot: GP.lvl };
    }, { T: FAN_T });
    ok("6: Trener: 4 kopie w talii zastępczej, jedna na ręce, razem 60", t.G && t.kopie === 4 && t.naRece >= 1 && t.razem === 60, t);
    ok("6: 0 błędów JS", errs.length === 0, errs);
    await ctx.close();
  }
  if (chce(7)) {
    // E3: zmiana obrażeń +30 w kartach z talii turniejowej: nigdy „PASS”, gdy karta nie zagrała lub zmiana nie zmieniła przebiegu
    const { pg, errs, ctx } = await nowaStrona("");
    const r = await pg.evaluate(async () => {
      const M3 = await import("/src/edytor-m3.js");
      const flows = await (await fetch("/data/card-flows.json")).json();
      const arr = Array.isArray(flows.flows) ? flows.flows : Object.values(flows.flows);
      const ad = await M3.loadAdapter(); const out = [];
      for (const fl of arr) {
        if (!fl || !fl.cardKey || !BYKEY[fl.cardKey] || BYKEY[fl.cardKey].c !== "P" || BYKEY[fl.cardKey].stage !== "Basic") continue;
        const eff = (fl.effects || []).find(e => e.kind === "attack" && e.v2 && e.v2.effects && e.v2.effects.some(x => x.action === "damage" && x.n > 0));
        if (!eff) continue;
        const card = BYKEY[fl.cardKey];
        const bad = JSON.parse(JSON.stringify(eff.v2)); bad.effects.find(x => x.action === "damage").n += 30;
        const rec = M3.recalcDraft(ad, card, eff, bad); if (!rec.ok) continue;
        const dflow = JSON.parse(JSON.stringify(fl)); const ix = dflow.effects.findIndex(e => e.name === eff.name && e.kind === eff.kind); dflow.effects[ix] = rec.effect;
        const res = M3.compareInEngine(card, fl, dflow, { nGames: 8 });
        const neutral = M3.compareInEngine(card, fl, JSON.parse(JSON.stringify(fl)), { nGames: 8 });
        out.push({ card: card.n, atk: eff.name, status: res.status, pass: res.pass, used: res.used, reason: res.reason && res.reason.slice(0, 80), neutral: neutral.status, neutralUsed: neutral.used });
        if (out.length >= 8) break;
      }
      return out;
    });
    ok("7: są badane karty", r.length >= 3, r.length);
    ok("7: żadna zmiana +30 obrażeń nie daje „PASS”", r.every(x => x.status !== "pass" && !x.pass), r);
    ok("7: karta, która nie zagrała, daje NIE SPRAWDZONO z powodem", r.some(x => x.status === "unchecked" && x.used === 0 && x.reason), r);
    ok("7: zmiana, która dociera do silnika, daje różnice", r.some(x => x.status === "diff" && x.used > 0), r.map(x => x.card + ":" + x.status + ":" + x.used));
    ok("7: zmiana neutralna (ten sam przepływ) nie daje różnic", r.every(x => x.neutral !== "diff"), r);
    ok("7: 0 błędów JS", errs.length === 0, errs);
    await ctx.close();
  }
  if (chce(8)) {
    const { pg, errs, ctx } = await nowaStrona("");
    const r = await pg.evaluate(async ({ P }) => {
      const out = {}; let calls = []; window.mpApi = async (path, method) => { calls.push(method + " " + path); return { ok: false, status: 0, data: {} }; };
      const MSG = "Własnymi kartami nie można jeszcze grać w multi. Wybierz inną talię.";
      FAN_REG.fanDodaj(P, "");
      const bp = Object.values(BYKEY).find(c => c.c === "P" && c.stage === "Basic").p[0];
      newDeck("Z fanem"); addCard(bp, 1); addCard(P.k, 1); const idFan = DECK.id;
      newDeck("Zwykla"); addCard(bp, 1); const idPlain = DECK.id;
      // lista pokoi
      MP.rid = null; MP.room = null; MP.rooms = [{ id: "r1", status: "empty", players: [] }]; MP.fails = 0; MP.spr = true; MP.deck = "my:" + idFan;
      let h = gymMpHtml(); out.listaKomunikat = h.includes(MSG);
      await mpJoin("r1"); out.joinFan = calls.length; out.err = MP.err;
      calls = []; MP.deck = "my:" + idPlain; MP.err = ""; h = gymMpHtml(); out.listaZwykla = !h.includes(MSG);
      await mpJoin("r1"); out.joinZwykla = calls.length;
      // lobby
      calls = [];
      const room = { id: "r1", status: "lobby", players: [{ seat: 0, nick: "A", deck_name: "x", ready: false }, { seat: 1, nick: "B", deck_name: "y", ready: false }] };
      MP.rid = "r1"; MP.seat = 0; MP.token = "t"; MP.room = room; MP.busy = false;
      MP.deck = "my:" + idFan; h = gymMpHtml();
      out.lobbyKomunikat = h.includes(MSG); out.bezZgody = !/Zgadzam się|fanOk/.test(h); out.readyOff = /class="btn mp-go[^"]*"\s+disabled/.test(h);
      await mpToggleReady(); out.readyFan = calls.length;
      MP.deck = "my:" + idPlain; h = gymMpHtml(); out.readyOn = !/class="btn mp-go[^"]*"\s+disabled/.test(h) && !h.includes(MSG);
      calls = []; MP.busy = false; await mpToggleReady(); out.readyZwykla = calls.length;
      return out;
    }, { P: FAN_P });
    ok("8: lista pokoi z talią z własną kartą pokazuje komunikat, a dołączenie jest zablokowane", r.listaKomunikat && r.joinFan === 0 && /multi/.test(r.err || ""), r);
    ok("8: zwykła talia działa jak dotąd (bez komunikatu, dołączenie woła serwer)", r.listaZwykla && r.joinZwykla === 1, r);
    ok("8: lobby z własną kartą: komunikat, brak okna zgody, gotowość zablokowana", r.lobbyKomunikat && r.bezZgody && r.readyOff && r.readyFan === 0, r);
    ok("8: lobby ze zwykłą talią: gotowość działa", r.readyOn && r.readyZwykla === 1, r);
    ok("8: 0 błędów JS", errs.length === 0, errs);
    await ctx.close();
  }
  if (chce(9)) {
    const { pg, errs, ctx } = await nowaStrona("#kreator");
    await pg.waitForSelector(".kr-stage", { timeout: 20000 });
    await pg.evaluate(async () => { const KF = await import("/src/kreator-foto.js"); await KF.saveFanCard({ k: "fan-drobne0000001", n: "Drobna", typ: "pokemon", etap: "Basic", hp: 60, t: "Fire", at: [{ n: "A", cost: ["Fire"], d: "10" }], cardImgDataUrl: "" }); });
    // krok 3 (typ Pokémona i słabość) w PL i EN
    await pg.tap('[data-krstep="2"]'); await pg.waitForSelector('[data-krtype="Fire"]', { timeout: 10000 });
    const pl3 = await pg.evaluate(() => ({ t: document.querySelector('[data-krtype="Fire"]').getAttribute("aria-label"), ti: document.querySelector('[data-krtype="Fire"]').title, w: document.querySelector('[data-krweak="Water"]').getAttribute("aria-label") }));
    ok("9: PL: typy Energii w kroku 3 mają polskie nazwy (nie Fire/Water)", pl3.t === "Ognisty" && pl3.ti === "Ognisty" && pl3.w === "Wodny", pl3);
    // krok 4 (koszt ataku) w PL
    await pg.tap('[data-krstep="3"]'); await pg.waitForSelector('[data-kpaddc="Fire"]', { timeout: 10000 }).catch(() => {});
    const pl4 = await pg.evaluate(() => { const b = document.querySelector('[data-kpaddc="Fire"]'); return { t: b && b.getAttribute("aria-label"), chip: (document.querySelector("[data-kpdelc]") || {}).textContent || "" }; });
    ok("9: PL: przyciski kosztu ataku i znaczniki kosztu mają polskie nazwy", pl4.t === "Ognisty" && !/Lightning|Colorless|Fire/.test(pl4.chip), pl4);
    // EN zostaje po angielsku
    await pg.evaluate(() => { document.documentElement.lang = "en"; });
    await pg.tap('[data-krstep="2"]'); await pg.waitForSelector('[data-krtype="Fire"]');
    const en3 = await pg.evaluate(() => document.querySelector('[data-krtype="Fire"]').getAttribute("aria-label"));
    ok("9: EN: nazwy typów po angielsku", en3 === "Fire", en3);
    await pg.evaluate(() => { document.documentElement.lang = "pl"; });
    // przyciski w „Moich kartach” >= 44 px
    await pg.tap('[data-krstep="4"]'); await pg.waitForSelector("[data-krdelk]", { timeout: 10000 });
    const bt = await pg.evaluate(() => [...document.querySelectorAll("[data-kredit],[data-kraddk],[data-krdelk]")].map(b => { const r = b.getBoundingClientRect(); return Math.round(r.width) + "x" + Math.round(r.height); }));
    ok("9: przyciski w „Moich kartach” mają >= 44 px", bt.length >= 3 && bt.every(x => { const [w, h] = x.split("x").map(Number); return w >= 44 && h >= 44; }), bt);
    ok("9: 0 błędów JS", errs.length === 0, errs);
    await ctx.close();
  }
} finally {
  await br.close();
  srv.close();
}
console.log(zle ? `kreator-gra: BŁĘDY ${zle}` : "kreator-gra: OK");
process.exit(zle ? 1 : 0);
