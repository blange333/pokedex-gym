// Poprawki po recenzji (delta, Cofnij, przejęcie kart, 10 minut, bramka init, komunikaty) — atrapa KONTA_LOK z nowym interfejsem.
// (stary nagłówek) Test „Moje karty” na stronie publicznej (cel pages-live): Playwright, 360x740 i 1280x800, jasny/ciemny/Retro.
// Serwer statyczny pod /pokedex-gym/, sieć zewnętrzna zaślepiona; używa prawdziwego modułu 19a (window.KONTA_LOK).
// Użycie: node tests/kolekcja-ui.mjs [STRONA=dist/pages-live/index.html] [--zrzuty=~/lab/kolekcja-zrzuty] [--szybki]
import http from "node:http"; import fs from "node:fs/promises"; import path from "node:path"; import os from "node:os";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2); const opt = Object.fromEntries(args.filter(a => a.startsWith("--")).map(a => { const [k, v] = a.slice(2).split("="); return [k, v ?? "1"]; }));
const pos = args.filter(a => !a.startsWith("--"));
const PAGE = path.resolve(pos[0] || path.join(ROOT, "dist/pages-live/index.html"));
const SZYBKI_=1;
const ZRZUTY = (opt.zrzuty || path.join(os.homedir(), "lab/kolekcja-zrzuty")).replace(/^~/, os.homedir());
await fs.mkdir(ZRZUTY, { recursive: true });
const req = createRequire(import.meta.url); let chromium;
for (const d of [process.env.PW_DIR, ROOT, os.homedir()].filter(Boolean)) { try { chromium = req(req.resolve("playwright", { paths: [d] })).chromium; break; } catch (e) {} }
if (!chromium) { console.error("brak pakietu playwright (ustaw PW_DIR)"); process.exit(2); }
const REAL = !!opt.prawdziwy;
const atrapa = await fs.readFile(path.join(ROOT, "tests/kolekcja-atrapa19a.js"), "utf8");
const html = await fs.readFile(PAGE, "utf8");
const htmlBaza = opt.baza ? await fs.readFile(path.resolve(opt.baza), "utf8") : null;
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer(async (q, s) => {
  try {
    let u = decodeURIComponent((q.url || "/").split("?")[0]); let h = html;
    if (u.startsWith("/pokedex-base/") && htmlBaza) { h = htmlBaza; u = u.replace("/pokedex-base/", "/pokedex-gym/"); }
    if (!u.startsWith("/pokedex-gym/")) { s.writeHead(404).end(); return; }
    u = u.slice("/pokedex-gym/".length) || "index.html";
    if (u === "index.html") { s.writeHead(200, { "Content-Type": MIME[".html"] }); return s.end(h); }
    const f = path.resolve(ROOT, u); if (!f.startsWith(ROOT + path.sep)) { s.writeHead(403).end(); return; }
    const b = await fs.readFile(f); s.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" }); s.end(b);
  } catch (e) { s.writeHead(404).end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${srv.address().port}/pokedex-gym/`; const BASE_BAZA = BASE.replace("pokedex-gym", "pokedex-base");

let fails = 0; const ok = (c, m) => { if (c) console.log("  ok  ", m); else { fails++; console.log("  BŁĄD", m); } };
const browser = await chromium.launch();
const SKINS = [["jasny", { theme: "light", skin: "" }], ["ciemny", { theme: "dark", skin: "" }], ["retro", { theme: "light", skin: "gb" }]];
const VIEWPORTS = [["tel", 360, 740], ["pc", 1280, 800]];

async function nowa(vp, skin, o = {}) {
  const baza = o.baza ? BASE_BAZA : BASE;
  const ctx = await browser.newContext({ viewport: { width: vp[1], height: vp[2] }, hasTouch: vp[1] < 700, isMobile: vp[1] < 700, serviceWorkers: "block" });
  const remote = o.remote || { doc: null, puts: 0, gets: 0, fail404: !!o.fail404 };
  await ctx.route(u => !u.hostname.startsWith("127.0.0.1"), async r => {
    const u = new URL(r.request().url());
    if (remote.offline) return r.abort("internetdisconnected");
    if (remote.delay) await new Promise(res => setTimeout(res, remote.delay));
    if (remote.drop && remote.drop(r.request().method(), u.pathname)) return r.abort("failed");
    const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (u.hostname.includes("workers.dev") && u.pathname.startsWith("/talie")) {
      const m = r.request().method(), kod = r.request().headers()["x-kod"], T = ((remote.talie ||= {})[kod] ||= {}); const id = decodeURIComponent(u.pathname.split("/")[2] || "");
      if (m === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
      if (m === "GET" && remote.talieDelay) await new Promise(res => setTimeout(res, remote.talieDelay));
      if (m === "GET" && remote.taliFail) return r.fulfill({ status: 500, headers: CORS, body: "{}" });
      if (m === "GET") return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify(T) });
      const TB = ((remote.tomb ||= {})[kod] ||= {});
      if (m === "PUT") { const b = JSON.parse(r.request().postData()); if (TB[id] && !b.przywroc) return r.fulfill({ status: 410, contentType: "application/json", headers: CORS, body: "{}" }); delete TB[id]; delete b.przywroc; T[id] = { ...b, ver: (T[id] ? T[id].ver : 0) + 1 }; (remote.tlog ||= []).push("PUT " + id); return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify({ ok: true, ver: T[id].ver }) }); }
      if (m === "DELETE") { delete T[id]; TB[id] = 1; (remote.tlog ||= []).push("DEL " + id); return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: "{}" }); }
    }
    if (u.hostname.includes("workers.dev") && u.pathname === "/kolekcja") {
      const m = r.request().method(), kod = r.request().headers()["x-kod"]; const J = (st, b) => r.fulfill({ status: st, contentType: "application/json", headers: CORS, body: JSON.stringify(b) });
      if (m === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
      if (remote.fail404) return J(404, {}); if (!kod || (remote.zleKody || []).includes(kod)) return J(401, { error: "kod" });
      const store = (remote.perKod ||= {}), d = store[kod], pusty = { schema: "kolekcja/v1", ver: 0, kolekcja: {}, talie: {}, ustawienia: {} };
      if (m === "GET") { remote.gets = (remote.gets || 0) + 1; return J(200, d || pusty); }
      if (m === "PUT") { remote.puts = (remote.puts || 0) + 1; if (remote.put429) return J(429, {}); if (remote.put413) return J(413, { error: "za duże" }); const b = JSON.parse(r.request().postData()); const old = d ? d.ver : 0;
        if ((b.ver || 0) !== old) return J(409, { error: "kolekcja zmieniona gdzie indziej", kolekcja: d || pusty }); store[kod] = { ...b, ver: old + 1 }; return J(200, { ok: true, ver: old + 1 }); }
    }
    return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: "{}" });
  });
  const page = await ctx.newPage(); const errs = [];
  page.on("pageerror", e => errs.push("pageerror: " + String(e).slice(0, 200)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR/.test(m.text())) errs.push("console: " + m.text().slice(0, 200)); });
  await page.addInitScript(([th, sk, a, noMock, kod, opoz]) => {
    try { if (!sessionStorage.getItem("__ini")) { sessionStorage.setItem("__ini", "1"); localStorage.setItem("ptcg-theme", th); localStorage.setItem("ptcg-skin", sk); if (kod) localStorage.setItem("ptcg-kod-organizatora", kod); localStorage.setItem("ptcg-kod-pytany", "1"); } } catch (e) {}
    if (!noMock) { (0, eval)(a); if (opoz) window.__atr.initDelay = opoz; }
    else { const A = window.__atr = { log: [], przedInit: [], initDelay: opoz || 0, inited: false }; let W; const wrap = M => { if (!M || M.__spy) return M; const w = { __spy: 1 }; for (const k of Object.keys(M)) w[k] = M[k];
      w.api = async (m, p, b) => { A.log.push(m + " " + p); if (!A.inited) A.przedInit.push(m + " " + p); return M.api(m, p, b); };
      w.init = async o => { A.inited = false; if (A.initDelay) await new Promise(r => setTimeout(r, A.initDelay)); A.inited = true; A.log.push("init"); return M.init(o); };
      w.przejmij = async z => { A.log.push("przejmij " + z); return M.przejmij(z); }; return w; };
      Object.defineProperty(window, "KONTA_LOK", { configurable: true, get: () => W, set: v => { W = wrap(v); } }); }
    
  }, [skin.theme, skin.skin, atrapa, REAL || !!o.bezAtrapy, o.kod || "", o.opoznijInit || 0]);
  await page.goto(baza + (o.query || ""), { waitUntil: "load" });
  if (o.baza) { await page.waitForSelector("#grid .tile", { timeout: 30000 }); return { ctx, page, errs, remote }; }
  try { await page.waitForSelector("#kolBtn", { timeout: 20000 }); } catch (e) { console.log("  brak #kolBtn; błędy:", errs.join(" | "), await page.evaluate(() => [typeof KONTA_LOK, typeof READY !== "undefined" && READY, (document.querySelector("#loading") || {}).textContent])); throw e; }
  await page.waitForFunction(() => !document.querySelector("#loading") || document.querySelector("#loading").hidden || getComputedStyle(document.querySelector("#loading")).display === "none", null, { timeout: 30000 }).catch(() => {});
  return { ctx, page, errs, remote };
}
const bokiOk = async (page, nazwa) => { const w = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth); ok(w <= 1, `${nazwa}: brak przewijania w bok (nadmiar ${w}px)`); };
const male = async (page, sel, nazwa) => { const bad = await page.evaluate(s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && (r.height < 43.5 || r.width < 43.5); }).map(e => (e.className || e.tagName) + ":" + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height)).slice(0, 5), sel); ok(bad.length === 0, `${nazwa}: przyciski >= 44 px${bad.length ? " — za małe: " + bad.join(", ") : ""}`); };
const shot = (page, n) => page.screenshot({ path: path.join(ZRZUTY, n + ".png") });



// ---- pomocnicy ----
const kOf = (page, n) => page.evaluate(n => (Object.values(BYKEY).find(c => c.n === n) || {}).k, n);
const klucz = page => page.evaluate(() => "ptcg-kolekcja" + pgKodSuf());
const docOf = async (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{"kolekcja":{},"talie":{}}'), k || "ptcg-kolekcja");
const log = page => page.evaluate(() => window.__atr.log.slice());
const otworz = async page => { await page.click("#kolBtn"); await page.waitForSelector("#ktMk"); };
const importuj = async (page, txt, tryb) => { await page.click("#mkMore"); await page.click('[data-io="imp"]'); await page.waitForSelector("#kntTa"); await page.fill("#kntTa", txt); await page.click(`[data-m="${tryb}"]`); };
const SK = SKINS[0][1];
const blok = async (nm, fn) => { try { await fn(); } catch (e) { fails++; console.log(`  BŁĄD ${nm}: wyjątek ${String(e).split("\n")[0].slice(0, 110)} @${(String(e.stack).match(/poprawki\.mjs:(\d+)/) || [])[1]}`); } };
const sumaK = d => Object.values(d.kolekcja || {}).reduce((a, b) => a + b, 0);
const wpiszKod = async (page, v) => { await page.evaluate(() => document.querySelector("#ustBtn").click()); await page.click("#ustDlg [data-pgkod]"); await page.fill("#pgKodIn", v); await page.press("#pgKodIn", "Enter"); await page.waitForTimeout(1800); };
// zmiana „z drugiej karty przeglądarki”: ten sam kontekst (wspólny localStorage), prawdziwe wywołanie modułu
const zTla = async (ctx, k, delta) => { const p2 = await ctx.newPage(); await p2.goto(BASE, { waitUntil: "load" }); await p2.waitForFunction(() => window.KONTA_LOK && KONTA_LOK.stan && KONTA_LOK.stan().gotowe !== false, null, { timeout: 20000 }).catch(() => {}); await p2.waitForTimeout(2500);
  const r = await p2.evaluate(([k, d]) => KONTA_LOK.api("POST", "kolekcja/zmien", { karty: { [k]: d } }), [k, delta]); await p2.close(); return r; };
console.log(REAL ? "TRYB: prawdziwy 19a (spy wokół modułu)" : "TRYB: atrapa KONTA_LOK");

// (1) zapisy to ZMIANY względne
await blok("(1)", async () => { console.log("\n== (1) delta =="); const { ctx, page, errs } = await nowa([0, 360, 740], SK); const kP = await kOf(page, "Pikachu ex"), kR = await kOf(page, "Rare Candy");
  await otworz(page); await importuj(page, "2 Pikachu ex", "add"); await page.waitForSelector("#ktMk"); await page.waitForTimeout(500);
  await zTla(ctx, kP, 3);   // druga karta: 2 -> 5
  await page.evaluate(() => window.__atr.log.length = 0); await page.click(`#kntL [data-k="${kP}"][data-d="1"]`); await page.waitForTimeout(800);
  const kk = await klucz(page); let d = await docOf(page, kk); ok(d.kolekcja[kP] === 6, `(1) „+” po zmianie z drugiej karty: 5+1=6, nie 3 (jest ${d.kolekcja[kP]})`);
  let L = await log(page); ok(L.some(x => x === "POST kolekcja/zmien") && !L.some(x => /kolekcja\/ustaw$|^PUT kolekcja$/.test(x)), `(1) „+” woła tylko kolekcja/zmien (${L.filter(x => /kolekcja/.test(x)).join(", ")})`);
  { const kU = await kOf(page, "Ultra Ball"); await page.fill("#kntS", "Ultra Ball"); await page.waitForTimeout(500); await page.click(`#kntL [data-k="${kU}"][data-d="1"]`); await page.waitForTimeout(1500);   // karta, której jeszcze nie ma w kolekcji
    const dU = await docOf(page, kk); ok(dU.kolekcja[kU] === 1, `(1) „+” przy karcie spoza kolekcji (wyszukiwanie) dodaje ją (${dU.kolekcja[kU]})`); await page.fill("#kntS", ""); await page.waitForTimeout(400); }
  await zTla(ctx, kP, 3); await page.evaluate(() => window.__atr.log.length = 0);   // 9
  await importuj(page, "1 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.waitForTimeout(600);
  d = await docOf(page, kk); L = await log(page); ok(d.kolekcja[kP] === 9 && d.kolekcja[kR] === 1, `(1) import „Dodaj” nie nadpisuje zmian z drugiej karty (Pikachu ${d.kolekcja[kP]}=9, Candy ${d.kolekcja[kR]})`);
  ok(!L.some(x => /^PUT kolekcja$|kolekcja\/ustaw$/.test(x)), "(1) „Dodaj” bez PUT całej kolekcji");
  await importuj(page, "2 Boss's Orders", "rep"); await page.waitForSelector(".kt-sheet [data-ok]"); const tx = await page.textContent(".kt-sheet"); ok(/11/.test(tx), `(1) „Zastąp” pyta o potwierdzenie z liczbą kart, które znikną („${tx.replace(/\s+/g, " ").slice(0, 110)}”)`);
  d = await docOf(page, kk); ok(d.kolekcja[kP] === 9, "(1) przed potwierdzeniem nic się nie zmieniło"); await page.click(".kt-sheet [data-ok]"); await page.waitForTimeout(800); d = await docOf(page, kk); ok(!d.kolekcja[kP] && sumaK(d) === 2, "(1) po potwierdzeniu kolekcja = lista (2 karty)");
  ok(errs.length === 0, `(1) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });

// (2) Cofnij po usunięciu talii „z moich kart” przywraca ją naprawdę (dymek i okno talii)
for (const droga of ["dymek", "okno"]) await blok("(2) " + droga, async () => { console.log(`\n== (2) cofnij: ${droga} ==`); const remote = { puts: 0 }; const KOD = "KOD-U" + droga; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { kod: KOD, remote });
  await page.click("#kolBtn"); await page.waitForSelector("#ktMk"); await importuj(page, "4 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack");
  const id = await page.evaluate(() => { const d = newDeck("Moja"); deckSwitched(); return d.id; }); await page.evaluate(() => { const p = Object.keys(PRINTS).find(x => BYKEY[PRINTS[x].k].n === "Rare Candy"); addCard(p, 1); addCard(p, 1); });
  await page.click("#bnDeck"); await page.waitForSelector('#kntOwn [data-mode="1"]'); await page.click('#kntOwn [data-mode="1"]'); await page.waitForFunction(i => KT.ownOf(i), id, { timeout: 8000 }); await page.waitForTimeout(1500);
  ok(!!(remote.talie && remote.talie[KOD] && remote.talie[KOD][id]), "(2) talia jest na koncie (/talie) przed usunięciem");
  await page.evaluate(i => { snap("usunięcie talii"); removeDeck(i); DECK = null; deckSwitched(); }, id); await page.waitForTimeout(1200);
  ok(!(remote.talie[KOD] || {})[id] && !(await page.evaluate(i => !!DECKS[i], id)), "(2) po usunięciu brak talii w DECKS i na koncie");
  if (droga === "dymek") { await page.waitForSelector("#ktToast:not([hidden]) [data-ta]", { timeout: 6000 }); await page.click("#ktToast .kt-u"); } else { await page.evaluate(() => undo()); }
  await page.waitForTimeout(2500);
  const st = await page.evaluate(i => ({ decks: !!DECKS[i], cards: DECKS[i] && Object.values(DECKS[i].cards).reduce((a, b) => a + b, 0), own: KT.ownOf(i) }), id);
  ok(st.decks && st.cards === 2 && st.own, `(2) po „Cofnij” (${droga}): talia w DECKS z 2 kartami, z trybem „z moich kart” (${JSON.stringify(st)})`);
  ok(!!(remote.talie[KOD] && remote.talie[KOD][id]), `(2) po „Cofnij” (${droga}): talia znów na koncie (/talie)`);
  const dk = await docOf(page, await klucz(page)); ok(!!(dk.talie && dk.talie[id] && dk.talie[id].own), `(2) po „Cofnij” (${droga}): wpis „own” w kolekcji`);
  ok(errs.length === 0, `(2) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });

// (4) przejęcie kart bez kodu: dopiero po potwierdzeniu kodu; zły kod nic nie zabiera
await blok("(4)", async () => { console.log("\n== (4) przejęcie =="); const remote = { zleKody: ["ZLY-KOD"] }; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { remote });
  await otworz(page); await importuj(page, "3 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack"); const kR = await kOf(page, "Rare Candy");
  if (!REAL) await page.evaluate(() => { window.__atr.konto = false; }); await wpiszKod(page, "ZLY-KOD");
  const L = await log(page); const dz = await docOf(page, await klucz(page)); const txt = await page.evaluate(() => document.body.innerText);
  ok(!L.some(x => /^przejmij/.test(x)) || !REAL && L.every(x => !/^przejmij .*konto=(null|false)$/.test(x)), `(4) zły kod: przejęcie nie rusza kart (${L.filter(x => /przejmij/.test(x)).join(",") || "brak wywołań"})`);
  ok(!dz.kolekcja[kR], `(4) zły kod: nic nie przeszło na klucz tego kodu (${dz.kolekcja[kR] || 0})`); ok(/Kod nie działa/.test(txt), "(4) zły kod: komunikat „Kod nie działa”");
  ok((await docOf(page, "ptcg-kolekcja")).kolekcja[kR] === 3, "(4) zły kod: karty bez kodu nadal na miejscu (3)");
  if (!REAL) await page.evaluate(() => { window.__atr.konto = true; }); await wpiszKod(page, "DOBRY-KOD"); await page.waitForTimeout(1500);
  const kk = await klucz(page); const d2 = await docOf(page, kk); ok(d2.kolekcja[kR] === 3, `(4) dobry kod: karty bez kodu przeszły na konto (${d2.kolekcja[kR]})`);
  if (REAL) ok(((remote.perKod || {})["DOBRY-KOD"] || { kolekcja: {} }).kolekcja[kR] === 3, "(4) dobry kod: karty są na serwerze");
  await wpiszKod(page, ""); await otworz(page); await importuj(page, "2 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.waitForTimeout(500); await page.click("#mkBack");
  await wpiszKod(page, "DOBRY-KOD"); await page.waitForTimeout(1500); const d3 = await docOf(page, await klucz(page)); ok(d3.kolekcja[kR] === 5, `(4) karty dopisane później bez kodu też przechodzą po ponownym wpisaniu kodu (${d3.kolekcja[kR]})`);
  ok(errs.length === 0, `(4) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });

// (7) reguła 10 minut: updated w sekundach; tylko po udanym odczycie /talie; talii, która istnieje, nie ruszamy
await blok("(7)", async () => { console.log("\n== (7) osierocone =="); for (const wariant of ["ok", "talieBlad"]) {
    const remote = { taliFail: wariant === "talieBlad" }; const KOD = "KOD-S" + wariant; const sek = Math.floor(Date.now() / 1000);
    const pidR = "me01-125";   // Rare Candy
    if (REAL) { const kR0 = "x"; remote.perKod = { [KOD]: { schema: "kolekcja/v1", ver: 3, kolekcja: { __K__: 2 }, talie: {}, ustawienia: { energia_bez_limitu: true } } }; }
    const { ctx, page, errs } = await nowa([0, 360, 740], SK, { kod: KOD, remote }); const kR = await kOf(page, "Rare Candy"); const kk = await klucz(page);
    const w = (id, u) => ({ nazwa: id, karty: { [pidR]: 1 }, own: true, c: u, u, v: 1 });
    if (REAL) { const d = remote.perKod[KOD]; d.kolekcja = { [kR]: 2 }; d.talie = { swiezy: w("swiezy", sek), stary: w("stary", sek - 1200) }; d.ver = 4;
      await page.reload({ waitUntil: "load" }); await page.waitForSelector("#kolBtn"); await page.waitForTimeout(4000); }
    else { await page.evaluate(([kk, kR, pid, sek]) => { const w = (id, u) => ({ nazwa: id, karty: { [pid]: 1 }, own: true, u, c: u, v: 1 }); localStorage.setItem(kk, JSON.stringify({ schema: "kolekcja/v1", ver: 3, kolekcja: { [kR]: 2 }, talie: { swiezy: w("swiezy", sek), stary: w("stary", sek - 1200) }, ustawienia: { energia_bez_limitu: true } })); }, [kk, kR, pidR, sek]);
      await page.reload({ waitUntil: "load" }); await page.waitForSelector("#kolBtn"); await page.waitForTimeout(3500); }
    const ks = Object.keys((await docOf(page, kk)).talie).filter(x => x !== "_sync");
    if (wariant === "ok") ok(ks.includes("swiezy") && !ks.includes("stary"), `(7) updated w sekundach: świeży (<10 min) zostaje, stary (20 min) zwolniony (${ks.join(",")})`);
    else ok(ks.includes("swiezy") && ks.includes("stary"), `(7) /talie nie wczytało się (500): nic nie zwalniamy (${ks.join(",")})`);
    ok(errs.length === 0, `(7) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); } });

// (8) nic nie woła api przed init (init trwa długo, klik w „Moje karty” od razu)
await blok("(8)", async () => { console.log("\n== (8) bramka init =="); const { ctx, page, errs } = await nowa([0, 360, 740], SK, { opoznijInit: 1500 });
  await page.evaluate(() => { window.__atr.przedInit.length = 0; }); await page.click("#kolBtn", { timeout: 3000 }).catch(() => {}); await page.waitForSelector("#ktMk", { timeout: 3000 }).catch(() => {}); await importuj(page, "1 Rare Candy", "add").catch(() => {}); await page.waitForTimeout(4500);
  const pi = await page.evaluate(() => window.__atr.przedInit.slice()); ok(pi.length === 0, `(8) żadnego wywołania api przed init (${pi.join(", ") || "brak"})`);
  const dd = await docOf(page, await klucz(page)); ok(sumaK(dd) === 1, "(8) karta dodana w trakcie init nie ginie (czeka na init)"); await ctx.close(); });

// (8b) wolne /talie: import zaraz po starcie nie ginie (bramka init nie zawisa na podmienionej obietnicy)
await blok("(8b)", async () => { console.log("\n== (8b) wolny start =="); const remote = { talieDelay: 3500 }; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { kod: "KOD-WOLNY", remote });
  await otworz(page); await importuj(page, "4 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.waitForTimeout(400); const od = await page.evaluate(() => Object.values(KT.col).reduce((x, y) => x + y, 0)); ok(od === 4, `(8b) dane lokalne widać od razu, mimo wolnego /talie (${od})`); await page.waitForTimeout(8000); await page.reload({ waitUntil: "load" }); await page.waitForSelector("#kolBtn"); await page.waitForTimeout(1500);
  const dd = await docOf(page, await klucz(page)); ok(sumaK(dd) === 4, `(8b) import zaraz po starcie (wolne /talie) przetrwał przeładowanie (${sumaK(dd)} kart)`); ok(errs.length === 0, `(8b) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });


// ===== druga recenzja (A–F) — tylko z prawdziwym 19a =====
if (REAL) {
const czekaj = (page, fn, arg, t = 15000) => page.waitForFunction(fn, arg, { timeout: t }).then(() => true).catch(() => false);
const licz = page => page.evaluate(() => Object.values(KT.col).reduce((a, b) => a + b, 0));
const zalogowany = async (page) => { await page.waitForFunction(() => READY && KONTA_LOK.stan().gotowe, null, { timeout: 30000 }); await page.waitForTimeout(1500); };

// (A) „Cofnij” z dymka po usunięciu talii „z moich kart” nie znika po kilku sekundach (PUT 410)
await blok("(A)", async () => { console.log("\n== (A) cofnij z dymka, trwale =="); const remote = {}; const KOD = "KOD-A1"; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { kod: KOD, remote });
  await otworz(page); await importuj(page, "4 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack");
  const id = await page.evaluate(() => { const d = newDeck("Moja"); deckSwitched(); return d.id; }); await page.evaluate(() => { const p = Object.keys(PRINTS).find(x => BYKEY[PRINTS[x].k].n === "Rare Candy"); addCard(p, 1); addCard(p, 1); });
  await page.click("#bnDeck"); await page.click('#kntOwn [data-mode="1"]'); await page.waitForFunction(i => KT.ownOf(i), id, { timeout: 8000 }); await page.waitForTimeout(2500);
  await page.evaluate(i => { removeDeck(i); DECK = null; deckSwitched(); }, id); await page.waitForTimeout(1500); await page.waitForSelector("#ktToast:not([hidden]) .kt-u", { timeout: 6000 }); await page.click("#ktToast .kt-u"); await page.waitForTimeout(500);
  const t0 = await page.evaluate(i => !!DECKS[i], id); await page.waitForTimeout(5000);
  const t1 = await page.evaluate(i => !!DECKS[i] && KT.ownOf(i), id); ok(t0 && t1, `(A) po „Cofnij” talia jest po 0,5 s (${t0}) i nadal po 5,5 s z trybem „z moich kart” (${t1})`);
  ok(!!(remote.talie[KOD] && remote.talie[KOD][id]), "(A) talia jest na koncie (/talie) po kilku sekundach");
  await page.reload({ waitUntil: "load" }); await zalogowany(page); ok(await page.evaluate(i => !!DECKS[i], id), "(A) talia po F5"); ok(errs.length === 0, `(A) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });

// (B) kod zmieniony w drugiej karcie przeglądarki: stara karta nie nadpisuje nowego konta starymi kartami
await blok("(B)", async () => { console.log("\n== (B) zmiana kodu w drugiej karcie =="); const remote = { perKod: { "KOD-D4": { schema: "kolekcja/v1", ver: 1, kolekcja: {}, talie: {}, ustawienia: {} } } };
  const kU = "x"; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { kod: "KOD-D3", remote }); const kUb = await kOf(page, "Ultra Ball"), kC = await kOf(page, "Rare Candy");
  remote.perKod["KOD-D4"].kolekcja = { [kUb]: 4 }; await otworz(page); await importuj(page, "4 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.waitForTimeout(3500); await page.click("#mkBack");
  const p2 = await ctx.newPage(); await p2.goto(BASE, { waitUntil: "load" }); await zalogowany(p2); await wpiszKod(p2, "KOD-D4"); await p2.waitForTimeout(3500);
  await page.waitForTimeout(2500); await page.waitForFunction(() => READY && KONTA_LOK.stan().gotowe, null, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(1500);
  await page.evaluate(() => KT.openKol({ q: "Rare Candy" })).catch(() => {}); const kk = await page.evaluate(() => { const b = document.querySelector('#kntL [data-d="1"]'); return b ? b.dataset.k : null; }); if (kk) await page.click(`#kntL [data-k="${kk}"][data-d="1"]`).catch(() => {}); await page.waitForTimeout(5000);
  const d4 = remote.perKod["KOD-D4"], d3 = remote.perKod["KOD-D3"];
  ok((d4.kolekcja[kC] || 0) <= 1 && d4.kolekcja[kUb] === 4, `(B) konto D4 nie dostało 4 kart Candy z D3 (Ultra ${d4.kolekcja[kUb]}, Candy ${d4.kolekcja[kC] || 0}; 1 = „+” już na koncie D4)`);
  ok(d3.kolekcja[kC] === 4 && !d3.kolekcja[kUb], `(B) konto D3 zostało z własnymi kartami (Candy ${d3.kolekcja[kC]})`);
  ok(errs.length === 0, `(B) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });

// (C+D) zły kod / brak sieci / 404: kolekcja „bez kodu” widoczna i zapisywana; po potwierdzeniu kodu dołączona; literówka nie gubi kart
await blok("(C)", async () => { console.log("\n== (C/D) kolekcja bez kodu pod niepotwierdzonym kodem =="); const remote = { zleKody: ["KOD-LIT"] }; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { remote });
  await otworz(page); await importuj(page, "4 Pikachu ex", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack"); const kP = await kOf(page, "Pikachu ex"), kR = await kOf(page, "Rare Candy");
  await wpiszKod(page, "KOD-LIT"); ok((await licz(page)) === 4, `(D) literówka w kodzie: ekran nie jest pusty (${await licz(page)} kart)`);
  await otworz(page); await importuj(page, "3 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack"); ok((await licz(page)) === 7, "(D) karty wpisane pod literówką zostają (7)");
  await wpiszKod(page, "KOD-POPRAWNY"); await page.waitForTimeout(4000); const D = (remote.perKod || {})["KOD-POPRAWNY"] || { kolekcja: {} }; ok(D.kolekcja[kP] === 4 && D.kolekcja[kR] === 3, `(D) po poprawnym kodzie wszystko jest na koncie (Pikachu ${D.kolekcja[kP]}, Candy ${D.kolekcja[kR]})`);
  ok(await page.evaluate(() => localStorage.getItem("ptcg-kolekcja") === null), "(E) po przejęciu kolekcja „bez kodu” skasowana z przeglądarki");
  await wpiszKod(page, "KOD-DRUGI"); await page.waitForTimeout(3500); ok((await licz(page)) === 0, `(E) drugi kod na tym komputerze zaczyna bez cudzych kart (${await licz(page)})`);
  ok(errs.length === 0, `(C) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });
for (const [nazwa, ustaw] of [["404", r => { r.fail404 = true; }], ["offline", r => { r.offline = true; }]]) await blok("(C) " + nazwa, async () => { console.log(`\n== (C) pierwszy kod przy: ${nazwa} ==`); const remote = {}; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { remote });
  await otworz(page); await importuj(page, "4 Pikachu ex", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack"); const kR = await kOf(page, "Rare Candy"); ustaw(remote); await wpiszKod(page, "KOD-N3"); await page.waitForTimeout(1500);
  ok((await licz(page)) === 4, `(C) ${nazwa}: kolekcja „bez kodu” widoczna (${await licz(page)})`); await page.reload({ waitUntil: "load" }); await zalogowany(page); ok((await licz(page)) === 4, `(C) ${nazwa}: po F5 nadal 4`);
  await otworz(page); await importuj(page, "2 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack"); remote.fail404 = false; remote.offline = false;
  await page.reload({ waitUntil: "load" }); await zalogowany(page); await page.waitForTimeout(4000); const D = (remote.perKod || {})["KOD-N3"] || { kolekcja: {} };
  ok(D.kolekcja[kR] === 2 && Object.values(D.kolekcja).reduce((a, b) => a + b, 0) === 6, `(C) ${nazwa}: po powrocie serwera na koncie jest wszystko (${JSON.stringify(Object.values(D.kolekcja))})`); ok(errs.length === 0, `(C) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });
await blok("(C) potwierdzone konto offline", async () => { const remote = {}; const { ctx, page } = await nowa([0, 360, 740], SK, { kod: "KOD-POT", remote }); await otworz(page); await importuj(page, "5 Ultra Ball", "add"); await page.waitForSelector("#ktMk"); await page.waitForTimeout(3500);
  remote.offline = true; await page.reload({ waitUntil: "load" }); await zalogowany(page); ok((await licz(page)) === 5, `(C) potwierdzone konto offline pokazuje swoje dane (${await licz(page)})`); await ctx.close(); });

// (F) pierwsze wpisanie kodu przenosi tryb „z moich kart”
await blok("(F)", async () => { console.log("\n== (F) tryb „z moich kart” przy pierwszym kodzie =="); const remote = {}; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { remote });
  await otworz(page); await importuj(page, "4 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack");
  const id = await page.evaluate(() => { const d = newDeck("Moja"); deckSwitched(); return d.id; }); await page.evaluate(() => { const p = Object.keys(PRINTS).find(x => BYKEY[PRINTS[x].k].n === "Rare Candy"); addCard(p, 1); addCard(p, 1); });
  await page.click("#bnDeck"); await page.click('#kntOwn [data-mode="1"]'); await page.waitForFunction(i => KT.ownOf(i), id, { timeout: 8000 }); await page.waitForTimeout(1500);
  await wpiszKod(page, "KOD-F1"); await page.waitForTimeout(4500); const D = ((remote.perKod || {})["KOD-F1"] || { talie: {} }).talie;
  ok(await page.evaluate(i => KT.ownOf(i), id), "(F) talia nadal „z moich kart” po pierwszym kodzie"); ok(!!(D[id] && D[id].own), "(F) wpis own jest na koncie (serwer)"); ok(errs.length === 0, `(F) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });

// ===== trzecia recenzja =====
// (P1) kolejne przejęcie „bez kodu” nie liczy podwójnie przy F5, gdy PUT zwraca 429
await blok("(P1)", async () => { console.log("\n== (P1) kolejne przejęcie, PUT 429, F5 =="); const remote = {}; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { remote });
  await otworz(page); await importuj(page, "2 Pikachu ex", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack"); await wpiszKod(page, "KOD-P1"); await page.waitForTimeout(4000);
  await wpiszKod(page, ""); await otworz(page); await importuj(page, "4 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.waitForTimeout(500);
  const sprawdz = async () => { const kC = await kOf(page, "Rare Candy"); return (await docOf(page, lokKluczP1)).kolekcja[kC]; };
  var lokKluczP1 = await page.evaluate(() => "ptcg-kolekcja" + (() => { let h = 0; for (const ch of "KOD-P1") h = (h * 31 + ch.charCodeAt(0)) | 0; return "-" + (h >>> 0).toString(36); })());
  const kC = await kOf(page, "Rare Candy"); remote.put429 = true; await page.click("#mkBack"); await wpiszKod(page, "KOD-P1"); await page.waitForTimeout(3000);
  for (let i = 0; i < 2; i++) { await page.reload({ waitUntil: "load" }); await zalogowany(page); await page.waitForTimeout(3500); }
  const n = (await docOf(page, lokKluczP1)).kolekcja[kC]; ok(n === 4, `(P1) po dwóch F5 przy PUT 429 Candy = 4, nie 8/12 (${n})`);
  ok(await page.evaluate(() => localStorage.getItem("ptcg-kolekcja") === null), "(P1) „bez kodu” skasowane od razu po lokalnym zapisie"); ok(errs.length === 0, `(P1) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });

// (P2) zmiana kodu w innej karcie podczas partii z botem: odświeżenie dopiero po partii; (P3) czekający zapis talii idzie od razu
await blok("(P2)", async () => { console.log("\n== (P2/P3) zmiana kodu w trakcie partii =="); const remote = {}; const KOD = "KOD-P2"; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { kod: KOD, remote });
  await zalogowany(page); await page.evaluate(() => { window.__marker = 1; GP.G = { over: false }; });
  const p2 = await ctx.newPage(); await p2.goto(BASE, { waitUntil: "load" }); await p2.waitForTimeout(1500); await p2.evaluate(() => localStorage.setItem("ptcg-kod-organizatora", "KOD-P2B")); await page.waitForTimeout(900);
  const kom = await page.evaluate(() => document.body.innerText); await page.waitForTimeout(3500);
  ok(await page.evaluate(() => window.__marker === 1), "(P2) podczas partii strona NIE przeładowuje się po zmianie kodu w innej karcie");
  ok(/po zakończeniu partii/.test(kom), "(P2) jest komunikat „odświeży się po zakończeniu partii”");
  await page.evaluate(() => { GP.G.over = true; }); await page.waitForTimeout(5000); ok(await page.evaluate(() => window.__marker !== 1), "(P2) po partii strona się odświeża"); await p2.close();
  // (P3) zapis talii czekający 700 ms
  const remote3 = {}; const K3 = "KOD-P3"; const n3 = await nowa([0, 360, 740], SK, { kod: K3, remote: remote3 }); const pg = n3.page; await zalogowany(pg);
  const id = await pg.evaluate(() => { const d = newDeck("Szybka"); deckSwitched(); return d.id; }); await pg.waitForTimeout(2500);
  const p3 = await n3.ctx.newPage(); await p3.goto(BASE, { waitUntil: "load" }); await p3.waitForTimeout(1500);
  await pg.evaluate(() => { const p = Object.keys(PRINTS).find(x => BYKEY[PRINTS[x].k].n === "Rare Candy"); addCard(p, 1); addCard(p, 1); addCard(p, 1); });
  await p3.evaluate(() => localStorage.setItem("ptcg-kod-organizatora", "KOD-P3B")); await pg.waitForTimeout(6000);
  const T = (remote3.talie || {})[K3] || {}; const ile = T[id] ? Object.values(T[id].cards || {}).reduce((a, b) => a + b, 0) : -1; ok(ile === 3, `(P3) zapis talii czekający 700 ms poszedł na stary kod przed odświeżeniem (na koncie ${ile} kart)`);
  ok(errs.length === 0 && n3.errs.length === 0, `(P2) 0 błędów JS ${errs.concat(n3.errs).slice(0, 2).join("|")}`); await ctx.close(); await n3.ctx.close(); });

// (P5) po usunięciu kodu pusta kolekcja pokazuje, że karty są na koncie
await blok("(P5)", async () => { console.log("\n== (P5) po usunięciu kodu =="); const remote = {}; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { kod: "KOD-P5", remote });
  await zalogowany(page); await otworz(page); await importuj(page, "3 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.waitForTimeout(3500); await page.click("#mkBack"); await wpiszKod(page, ""); await page.waitForTimeout(1000);
  await otworz(page); const t = await page.textContent("#ktMk"); ok(/karty są na koncie/.test(t), `(P5) pusty ekran Moje karty po usunięciu kodu mówi, że karty są na koncie („${t.replace(/\s+/g, " ").slice(0, 90)}…”)`);
  await page.click("#mkBack"); await page.evaluate(() => document.querySelector("#ustBtn").click()); const u = await page.textContent("#ustDlg .ust-kol"); ok(/karty są na koncie/.test(u), "(P5) Ustawienia mówią to samo"); ok(errs.length === 0, `(P5) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });
}

// (9) komunikaty
await blok("(9)", async () => { console.log("\n== (9) komunikaty =="); { const { ctx, page, errs } = await nowa([0, 360, 740], SK);
    if (REAL) { await page.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/^ptcg-kolekcja/.test(k)) throw new DOMException("quota", "QuotaExceededError"); return o.apply(this, arguments); }; }); await otworz(page); await importuj(page, "2 Rare Candy", "add"); }
    else await page.evaluate(() => window.__atr.emit("zapis-lokalny"));
    await page.waitForTimeout(800); const t = await page.evaluate(() => document.body.innerText); ok(/Nie udało się zapisać w tej przeglądarce/.test(t), "(9) pełny localStorage / zapis-lokalny: „Nie udało się zapisać w tej przeglądarce”"); await ctx.close(); }
  { const c2 = await browser.newContext({ viewport: { width: 360, height: 740 }, serviceWorkers: "block" }); await c2.route(u => !u.hostname.startsWith("127.0.0.1"), r => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    const p2 = await c2.newPage(); await p2.addInitScript(a => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("denied", "SecurityError"); } }); if (a) (0, eval)(a); }, REAL ? "" : atrapa);
    await p2.goto(BASE, { waitUntil: "load" }).catch(() => {}); await p2.waitForTimeout(6000); await p2.click("#ustBtn", { timeout: 5000 }).catch(() => {}); const tb = await p2.evaluate(() => document.body.innerText); console.log("  (brak LS) kolBtn:", await p2.evaluate(() => !!document.querySelector("#kolBtn")), "ust:", (await p2.evaluate(() => (document.querySelector("#ustDlg .ust-kol") || {}).textContent || "")).slice(0, 120)); ok(/Nie udało się zapisać w tej przeglądarce/.test(tb), "(9) brak localStorage: komunikat „Nie udało się zapisać w tej przeglądarce”"); await c2.close(); }
  { const remote = { put413: true }; const { ctx, page, errs } = await nowa([0, 360, 740], SK, REAL ? { kod: "KOD-413", remote } : {});
    if (REAL) { await otworz(page); await importuj(page, "2 Rare Candy", "add"); await page.waitForTimeout(6000); } else await page.evaluate(() => window.__atr.emit("za-duze"));
    await page.waitForTimeout(300); await page.evaluate(() => document.querySelectorAll(".kt-scr").forEach(e => e.remove())); await page.click("#ustBtn"); const u = await page.textContent("#ustDlg .ust-kol");
    ok(/za duża/.test(u) && !/spróbuję|ponown|później/i.test(u), `(9) 413/za-duze bez obietnicy ponowienia („${u.replace(/\s+/g, " ").slice(0, 100)}”)`); await ctx.close(); }
  { const { ctx, page, errs } = await nowa([0, 360, 740], SK); await otworz(page); await importuj(page, "2 Pikachu ex\n1 Nieistniejąca Xyz\n3 Boss's Orders", "add"); await page.waitForSelector("#mkWarn *"); const w = await page.textContent("#mkWarn");
    ok(/Pominięto 1 wiersz/.test(w) && /Nieistniejąca Xyz/.test(w), `(9) import mówi, ile pominięto i które („${w.replace(/\s+/g, " ").slice(0, 140)}”)`); ok(errs.length === 0, `(9) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); } });

// prawdziwy 19a: znacznik _sync niewidoczny, nowszy schemat serwera = tylko odczyt lokalny
if (REAL) await blok("(10)", async () => { console.log("\n== (10) _sync i schemat =="); const KOD = "KOD-SYNC"; const remote = {}; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { kod: KOD, remote });
  await otworz(page); await importuj(page, "2 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.waitForTimeout(3500); await page.click("#mkBack");
  const id = await page.evaluate(() => { const d = newDeck("Zwykła"); deckSwitched(); persist(d); return d.id; }); await page.waitForTimeout(1500);
  const vis = await page.evaluate(() => ({ decks: Object.keys(DECKS), kt: Object.keys(KT.decks), txt: document.body.innerText.includes("_sync") })); await page.click("#decksBtn").catch(() => {}); await page.waitForTimeout(500); const txt2 = await page.evaluate(() => document.body.innerText);
  ok(!vis.decks.includes("_sync") && !vis.kt.includes("_sync") && !vis.txt && !/_sync|\bsync\b/.test(txt2), `(10) znacznik _sync niewidoczny w DECKS, KT.decks i na stronie (${vis.decks.length} talii)`);
  ok(!Object.keys((remote.talie || {})[KOD] || {}).includes("_sync"), "(10) w /talie na serwerze nie ma _sync");
  await ctx.close();
  const R2 = { perKod: { "KOD-NOWY": { schema: "kolekcja/v9", ver: 5, kolekcja: { zz: 1 }, talie: {}, ustawienia: {} } } }; const n2 = await nowa([0, 360, 740], SK, { kod: "KOD-NOWY", remote: R2 }); await otworz(n2.page); await importuj(n2.page, "2 Rare Candy", "add"); await n2.page.waitForSelector("#ktMk"); await n2.page.waitForTimeout(4000);
  await n2.page.evaluate(() => document.querySelectorAll(".kt-scr").forEach(e => e.remove())); await n2.page.click("#ustBtn"); const tt = await n2.page.textContent("#ustDlg .ust-kol"); ok(/nowszą wersję danych/.test(tt), "(10) nowszy schemat serwera: komunikat „nowsza wersja danych”"); ok((R2.puts || 0) === 0 && R2.perKod["KOD-NOWY"].schema === "kolekcja/v9", `(10) nowszy schemat: nic nie wysłano na serwer (PUT: ${R2.puts || 0})`); await n2.ctx.close(); });
await browser.close(); srv.close();
console.log(fails ? `\nBŁĘDY: ${fails}` : "\nWSZYSTKO OK"); process.exit(fails ? 1 : 0);
