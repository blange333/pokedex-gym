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
    if (remote.delay) await new Promise(res => setTimeout(res, remote.delay));
    if (remote.drop && remote.drop(r.request().method(), u.pathname)) return r.abort("failed");
    const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (u.hostname.includes("workers.dev") && u.pathname.startsWith("/talie")) {
      const m = r.request().method(), kod = r.request().headers()["x-kod"], T = ((remote.talie ||= {})[kod] ||= {}); const id = decodeURIComponent(u.pathname.split("/")[2] || "");
      if (m === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
      if (m === "GET" && remote.taliFail) return r.fulfill({ status: 500, headers: CORS, body: "{}" });
      if (m === "GET") return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify(T) });
      if (m === "PUT") { const b = JSON.parse(r.request().postData()); T[id] = { ...b, ver: (T[id] ? T[id].ver : 0) + 1 }; (remote.tlog ||= []).push("PUT " + id); return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify({ ok: true, ver: T[id].ver }) }); }
      if (m === "DELETE") { delete T[id]; (remote.tlog ||= []).push("DEL " + id); return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: "{}" }); }
    }
    if (u.hostname.includes("workers.dev") && u.pathname === "/kolekcja") {
      const m = r.request().method(); const kod = r.request().headers()["x-kod"];
      if (remote.fail404) return r.fulfill({ status: 404, body: "{}" });
      if (!kod) return r.fulfill({ status: 401, body: "{}" });
      const store = (remote.perKod ||= {}); const d = store[kod];
      if (m === "GET") { remote.gets++; return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(d || { schema: "kolekcja/v1", ver: 0, kolekcja: {}, talie: {}, ustawienia: {} }) }); }
      if (m === "PUT") { remote.puts++; const b = JSON.parse(r.request().postData()); store[kod] = { ...b, ver: (d ? d.ver : 0) + 1 }; return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, ver: store[kod].ver }) }); }
      return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    }
    return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: "{}" });
  });
  const page = await ctx.newPage(); const errs = [];
  page.on("pageerror", e => errs.push("pageerror: " + String(e).slice(0, 200)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR/.test(m.text())) errs.push("console: " + m.text().slice(0, 200)); });
  await page.addInitScript(([th, sk, a, noMock, kod, opoz]) => {
    try { if (!sessionStorage.getItem("__ini")) { sessionStorage.setItem("__ini", "1"); localStorage.setItem("ptcg-theme", th); localStorage.setItem("ptcg-skin", sk); if (kod) localStorage.setItem("ptcg-kod-organizatora", kod); localStorage.setItem("ptcg-kod-pytany", "1"); } } catch (e) {}
    if (!noMock) { (0, eval)(a); if (opoz) window.__atr.initDelay = opoz; }
    
  }, [skin.theme, skin.skin, atrapa, !!o.bezAtrapy, o.kod || "", o.opoznijInit || 0]);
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
const blok = async (nm, fn) => { try { await fn(); } catch (e) { fails++; console.log(`  BŁĄD ${nm}: wyjątek ${String(e).split("\n")[0].slice(0, 110)}`); } };

// (1) zapisy to ZMIANY względne: druga karta przeglądarki zmieniła dane, ekran jest nieświeży
await blok("(1)", async () => { console.log("\n== (1) delta =="); const { ctx, page, errs } = await nowa([0, 360, 740], SK); const kP = await kOf(page, "Pikachu ex"), kR = await kOf(page, "Rare Candy");
  await page.evaluate(([k]) => { localStorage.setItem("ptcg-kolekcja", JSON.stringify({ schema: "kolekcja/v1", ver: 1, kolekcja: { [k]: 2 }, talie: {}, ustawienia: { energia_bez_limitu: true } })); }, [kP]);
  await page.evaluate(() => KONTA_LOK.init && 0); await page.reload({ waitUntil: "load" }); await page.waitForSelector("#kolBtn"); await page.waitForTimeout(800); await otworz(page);
  await page.evaluate(([k]) => { const d = JSON.parse(localStorage.getItem("ptcg-kolekcja")); d.kolekcja[k] = 5; localStorage.setItem("ptcg-kolekcja", JSON.stringify(d)); }, [kP]);   // „inna karta” zmienia dane w tle
  await page.evaluate(() => window.__atr.log.length = 0);
  await page.click(`#kntL [data-k="${kP}"][data-d="1"]`); await page.waitForTimeout(500);
  let d = await docOf(page); ok(d.kolekcja[kP] === 6, `(1) „+” na nieświeżym ekranie: 5+1=6, nie 3 (jest ${d.kolekcja[kP]})`);
  let L = await log(page); ok(L.some(x => x === "POST kolekcja/zmien") && !L.some(x => /USTAW|^PUT kolekcja$/.test(x)), `(1) „+” woła tylko kolekcja/zmien (${L.filter(x => /kolekcja/.test(x)).join(", ")})`);
  await page.evaluate(([k]) => { const d = JSON.parse(localStorage.getItem("ptcg-kolekcja")); d.kolekcja[k] = 9; localStorage.setItem("ptcg-kolekcja", JSON.stringify(d)); }, [kP]); await page.evaluate(() => window.__atr.log.length = 0);
  await importuj(page, "1 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.waitForTimeout(400);
  d = await docOf(page); L = await log(page); ok(d.kolekcja[kP] === 9 && d.kolekcja[kR] === 1, `(1) import „Dodaj” nie nadpisuje zmian z tła (Pikachu ${d.kolekcja[kP]}=9, Candy ${d.kolekcja[kR]})`);
  ok(!L.some(x => /^PUT kolekcja$|USTAW/.test(x)), `(1) „Dodaj” bez PUT całej kolekcji`);
  await importuj(page, "2 Boss's Orders", "rep"); await page.waitForSelector(".kt-sheet [data-ok]"); const tx = await page.textContent(".kt-sheet"); ok(/10/.test(tx) && /zniknie <?b?>?\s*10|10/.test(tx), `(1) „Zastąp” pyta o potwierdzenie z liczbą kart, które znikną („${tx.replace(/\s+/g, " ").slice(0, 110)}”)`);
  d = await docOf(page); ok(d.kolekcja[kP] === 9, "(1) przed potwierdzeniem nic się nie zmieniło"); await page.click(".kt-sheet [data-ok]"); await page.waitForTimeout(500); d = await docOf(page); ok(!d.kolekcja[kP] && Object.values(d.kolekcja).reduce((a, b) => a + b, 0) === 2, "(1) po potwierdzeniu kolekcja = lista (2 karty)");
  await page.click("#mkMore"); await shot(page, "tel-jasny-20-zastap-po"); ok(errs.length === 0, `(1) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });

// (2) Cofnij po usunięciu talii „z moich kart” przywraca ją naprawdę (dymek i okno talii)
for (const droga of ["dymek", "okno"]) await blok("(2) " + droga, async () => { console.log(`\n== (2) cofnij: ${droga} ==`); const remote = { puts: 0 }; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { kod: "KOD-U" + droga, remote }); const KOD = "KOD-U" + droga;
  await page.click("#kolBtn"); await page.waitForSelector("#ktMk"); await importuj(page, "4 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack");
  const id = await page.evaluate(() => { const d = newDeck("Moja"); deckSwitched(); return d.id; }); await page.evaluate(() => { const p = Object.keys(PRINTS).find(x => BYKEY[PRINTS[x].k].n === "Rare Candy"); addCard(p, 1); addCard(p, 1); });
  await page.click("#bnDeck"); await page.waitForSelector('#kntOwn [data-mode="1"]'); await page.click('#kntOwn [data-mode="1"]'); await page.waitForFunction(i => KT.ownOf(i), id, { timeout: 8000 }); await page.waitForTimeout(1500);
  ok(!!(remote.talie && remote.talie[KOD] && remote.talie[KOD][id]), `(2) talia jest na koncie (/talie) przed usunięciem`);
  await page.evaluate(i => { snap("usunięcie talii"); removeDeck(i); DECK = null; deckSwitched(); }, id); await page.waitForTimeout(1200);
  ok(!(remote.talie[KOD] || {})[id] && !(await page.evaluate(i => !!DECKS[i], id)), `(2) po usunięciu brak talii w DECKS i na koncie`);
  if (droga === "dymek") { await page.waitForSelector("#ktToast:not([hidden]) [data-ta]", { timeout: 6000 }); await page.click("#ktToast .kt-u"); } else { await page.evaluate(() => undo()); }
  await page.waitForTimeout(2500);
  const st = await page.evaluate(i => ({ decks: !!DECKS[i], cards: DECKS[i] && Object.values(DECKS[i].cards).reduce((a, b) => a + b, 0), own: KT.ownOf(i) }), id);
  ok(st.decks && st.cards === 2 && st.own, `(2) po „Cofnij” (${droga}): talia w DECKS z 2 kartami, z trybem „z moich kart” (${JSON.stringify(st)})`);
  ok(!!(remote.talie[KOD] && remote.talie[KOD][id]), `(2) po „Cofnij” (${droga}): talia znów na koncie (/talie)`);
  const dk = await docOf(page, await klucz(page)); ok(!!(dk.talie && dk.talie[id] && dk.talie[id].own), `(2) po „Cofnij” (${droga}): wpis „own” w kolekcji`);
  ok(errs.length === 0, `(2) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });

// (4) przejęcie kart bez kodu: dopiero po potwierdzeniu kodu (konto===true); zły kod nic nie zabiera
await blok("(4)", async () => { console.log("\n== (4) przejęcie =="); const remote = {}; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { remote });
  const wpisz = async v => { await page.click("#ustBtn"); await page.click("#ustDlg [data-pgkod]"); await page.fill("#pgKodIn", v); await page.press("#pgKodIn", "Enter"); await page.waitForTimeout(1500); };
  await otworz(page); await importuj(page, "3 Rare Candy", "add"); await page.waitForSelector("#ktMk"); await page.click("#mkBack"); const kR = await kOf(page, "Rare Candy");
  await page.evaluate(() => { window.__atr.konto = false; }); await wpisz("ZLY-KOD");
  let L = await log(page); const jaw = await page.evaluate(() => (document.querySelector("#toast") || {}).textContent || ""); const dz = await docOf(page, await klucz(page));
  ok(!L.some(x => /^przejmij .*konto=(null|false)$/.test(x)) || (await page.evaluate(() => window.__atr.log.filter(x => /^przejmij/.test(x)).every(x => /konto=true/.test(x)))), `(4) zły kod: przejmij nie jest wołane przy konto≠true (${L.filter(x => /przejmij/.test(x)).join(",") || "brak"})`);
  ok(!dz.kolekcja[kR], `(4) zły kod: nic nie przeszło na ten klucz (${dz.kolekcja[kR] || 0})`); ok(/Kod nie działa/.test(jaw + await page.evaluate(() => document.body.innerText)), `(4) zły kod: komunikat „Kod nie działa”`);
  await page.evaluate(() => { window.__atr.konto = true; }); await wpisz("DOBRY-KOD"); await page.waitForTimeout(800);
  const kk = await klucz(page); const d2 = await docOf(page, kk); ok(d2.kolekcja[kR] === 3, `(4) dobry kod: karty bez kodu przeszły na konto (${d2.kolekcja[kR]})`);
  await wpisz(""); await page.evaluate(() => { const d = JSON.parse(localStorage.getItem("ptcg-kolekcja")); const k = Object.keys(d.kolekcja)[0]; d.kolekcja[k] += 2; localStorage.setItem("ptcg-kolekcja", JSON.stringify(d)); }); await page.reload({ waitUntil: "load" }); await page.waitForSelector("#kolBtn");
  await wpisz("DOBRY-KOD"); await page.waitForTimeout(800); const d3 = await docOf(page, await klucz(page)); ok(d3.kolekcja[kR] === 5, `(4) karty dopisane później bez kodu też przechodzą po ponownym wpisaniu kodu (${d3.kolekcja[kR]})`);
  ok(errs.length === 0, `(4) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });

// (7) reguła 10 minut: updated w sekundach; tylko po udanym odczycie /talie; talii, która istnieje, nie ruszamy
await blok("(7)", async () => { console.log("\n== (7) osierocone =="); for (const wariant of ["ok", "talieBlad"]) {
    const remote = { taliFail: wariant === "talieBlad" }; const KOD = "KOD-S" + wariant; const { ctx, page, errs } = await nowa([0, 360, 740], SK, { kod: KOD, remote });
    const pidR = await page.evaluate(() => Object.keys(PRINTS).find(x => BYKEY[PRINTS[x].k].n === "Rare Candy")), kR = await kOf(page, "Rare Candy"); const kk = await klucz(page); const sek = Math.floor(Date.now() / 1000);
    await page.evaluate(([kk, kR, pid, sek]) => { const w = (id, u) => ({ nazwa: id, karty: { [pid]: 1 }, own: true, u, c: u, v: 1 }); localStorage.setItem(kk, JSON.stringify({ schema: "kolekcja/v1", ver: 3, kolekcja: { [kR]: 2 }, talie: { swiezy: w("swiezy", sek), stary: w("stary", sek - 1200) }, ustawienia: { energia_bez_limitu: true } })); }, [kk, kR, pidR, sek]);
    await page.reload({ waitUntil: "load" }); await page.waitForSelector("#kolBtn"); await page.waitForTimeout(3500);
    const ks = Object.keys((await docOf(page, kk)).talie); if (process.env.DBG) console.log(await page.evaluate(() => [store, READY, Object.keys(DECKS), Object.keys(KT.decks), window.__atr.log.join("|")]));
    if (wariant === "ok") ok(ks.includes("swiezy") && !ks.includes("stary"), `(7) updated w sekundach: świeży (<10 min) zostaje, stary (20 min) zwolniony (${ks.join(",")})`);
    else ok(ks.includes("swiezy") && ks.includes("stary"), `(7) /talie nie wczytało się (500): nic nie zwalniamy (${ks.join(",")})`);
    ok(errs.length === 0, `(7) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); } });

// (8) nic nie woła api przed init (init trwa długo, klik w „Moje karty” od razu)
await blok("(8)", async () => { console.log("\n== (8) bramka init =="); const { ctx, page, errs } = await nowa([0, 360, 740], SK, { opoznijInit: 1500 });
  await page.evaluate(() => { window.__atr.przedInit.length = 0; }); await page.click("#kolBtn", { timeout: 3000 }).catch(() => {}); await page.waitForSelector("#ktMk", { timeout: 3000 }).catch(() => {}); await importuj(page, "1 Rare Candy", "add").catch(() => {}); await page.waitForTimeout(4000);
  const pi = await page.evaluate(() => window.__atr.przedInit.slice()); ok(pi.length === 0, `(8) żadnego wywołania api przed init (${pi.join(", ") || "brak"})`);
  const dd = await docOf(page, await klucz(page)); ok(Object.values(dd.kolekcja).reduce((a, b) => a + b, 0) === 1, "(8) karta dodana w trakcie init nie ginie (czeka na init)"); await ctx.close(); });

// (9) komunikaty
await blok("(9)", async () => { console.log("\n== (9) komunikaty =="); const { ctx, page, errs } = await nowa([0, 360, 740], SK);
  await page.evaluate(() => window.__atr.emit("zapis-lokalny")); await page.waitForTimeout(300); let t = await page.evaluate(() => document.body.innerText);
  ok(/Nie udało się zapisać w tej przeglądarce/.test(t), "(9) zapis-lokalny: „Nie udało się zapisać w tej przeglądarce”");
  await page.evaluate(() => window.__atr.emit("za-duze")); await page.waitForTimeout(300); await page.click("#ustBtn"); const u = await page.textContent("#ustDlg .ust-kol");
  ok(/za duża/.test(u) && !/spróbuję|ponown|później/i.test(u), `(9) 413/za-duze bez obietnicy ponowienia („${u.replace(/\s+/g, " ").slice(0, 100)}”)`); await page.evaluate(() => document.querySelector("#ustDlg").close());
  await otworz(page); await importuj(page, "2 Pikachu ex\n1 Nieistniejąca Xyz\n3 Boss's Orders", "add"); await page.waitForSelector("#mkWarn .knt-warn,#mkWarn *"); const w = await page.textContent("#mkWarn");
  ok(/Pominięto 1 wiersz/.test(w) && /Nieistniejąca Xyz/.test(w), `(9) import mówi, ile pominięto i które („${w.replace(/\s+/g, " ").slice(0, 140)}”)`);
  ok(errs.length === 0, `(9) 0 błędów JS ${errs.slice(0, 2).join("|")}`); await ctx.close(); });
await browser.close(); srv.close();
console.log(fails ? `\nBŁĘDY: ${fails}` : "\nWSZYSTKO OK"); process.exit(fails ? 1 : 0);
