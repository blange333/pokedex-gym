// Test „Moje karty” na stronie publicznej (cel pages-live): Playwright, 360x740 i 1280x800, jasny/ciemny/Retro.
// Serwer statyczny pod /pokedex-gym/, sieć zewnętrzna zaślepiona; używa prawdziwego modułu 19a (window.KONTA_LOK).
// Użycie: node tests/kolekcja-ui.mjs [STRONA=dist/pages-live/index.html] [--zrzuty=~/lab/kolekcja-zrzuty] [--szybki]
import http from "node:http"; import fs from "node:fs/promises"; import path from "node:path"; import os from "node:os";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2); const opt = Object.fromEntries(args.filter(a => a.startsWith("--")).map(a => { const [k, v] = a.slice(2).split("="); return [k, v ?? "1"]; }));
const pos = args.filter(a => !a.startsWith("--"));
const PAGE = path.resolve(pos[0] || path.join(ROOT, "dist/pages-live/index.html"));
const ZRZUTY = (opt.zrzuty || path.join(os.homedir(), "lab/kolekcja-zrzuty")).replace(/^~/, os.homedir());
await fs.mkdir(ZRZUTY, { recursive: true });
const req = createRequire(import.meta.url); let chromium;
for (const d of [process.env.PW_DIR, ROOT, os.homedir()].filter(Boolean)) { try { chromium = req(req.resolve("playwright", { paths: [d] })).chromium; break; } catch (e) {} }
if (!chromium) { console.error("brak pakietu playwright (ustaw PW_DIR)"); process.exit(2); }
const atrapa = opt.atrapa ? await fs.readFile(path.join(ROOT, "tests/kolekcja-atrapa19a.js"), "utf8") : "";   // --atrapa: do czasu scalenia nowego 19a; bez niej test używa prawdziwego modułu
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
  await ctx.route(u => !u.hostname.startsWith("127.0.0.1"), r => {
    const u = new URL(r.request().url());
    const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (u.hostname.includes("workers.dev") && u.pathname.startsWith("/talie")) {
      const m = r.request().method(), kod = r.request().headers()["x-kod"], T = ((remote.talie ||= {})[kod] ||= {}); const id = decodeURIComponent(u.pathname.split("/")[2] || "");
      if (m === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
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
  await page.addInitScript(([th, sk, a, noMock, kod]) => {
    try { if (!sessionStorage.getItem("__ini")) { sessionStorage.setItem("__ini", "1"); localStorage.setItem("ptcg-theme", th); localStorage.setItem("ptcg-skin", sk); if (kod) localStorage.setItem("ptcg-kod-organizatora", kod); localStorage.setItem("ptcg-kod-pytany", "1"); } } catch (e) {}
    if (a) (0, eval)(a);
    
  }, [skin.theme, skin.skin, atrapa, !!o.bezAtrapy, o.kod || ""]);
  await page.goto(baza + (o.query || ""), { waitUntil: "load" });
  if (o.baza) { await page.waitForSelector("#grid .tile", { timeout: 30000 }); return { ctx, page, errs, remote }; }
  try { await page.waitForSelector("#kolBtn", { timeout: 20000 }); } catch (e) { console.log("  brak #kolBtn; błędy:", errs.join(" | "), await page.evaluate(() => [typeof KONTA_LOK, typeof READY !== "undefined" && READY, (document.querySelector("#loading") || {}).textContent])); throw e; }
  await page.waitForFunction(() => !document.querySelector("#loading") || document.querySelector("#loading").hidden || getComputedStyle(document.querySelector("#loading")).display === "none", null, { timeout: 30000 }).catch(() => {});
  return { ctx, page, errs, remote };
}
const bokiOk = async (page, nazwa) => { const w = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth); ok(w <= 1, `${nazwa}: brak przewijania w bok (nadmiar ${w}px)`); };
const male = async (page, sel, nazwa) => { const bad = await page.evaluate(s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && (r.height < 43.5 || r.width < 43.5); }).map(e => (e.className || e.tagName) + ":" + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height)).slice(0, 5), sel); ok(bad.length === 0, `${nazwa}: przyciski >= 44 px${bad.length ? " — za małe: " + bad.join(", ") : ""}`); };
const shot = (page, n) => page.screenshot({ path: path.join(ZRZUTY, n + ".png") });


// ---- pomocnicy scenariusza ----
const kOf = (page, nazwa) => page.evaluate(n => (Object.values(BYKEY).find(c => c.n === n) || {}).k, nazwa);
const doc = page => page.evaluate(() => { const d = JSON.parse(localStorage.getItem("ptcg-kolekcja") || "{}"); d.kolekcja ||= {}; d.talie ||= {}; return d; });
const wTalii = (page, k) => page.evaluate(k => deckQtyByKey(k), k);
async function wyszukaj(page, tel, nazwa) { if (tel) await page.click("[data-dkft=cards]"); const q = tel ? "#q2" : "#q"; await page.fill(q, nazwa); await page.press(q, "Enter"); await page.waitForSelector("#grid .tile"); }
async function plus(page, tel, nazwa, ile = 1) { const k = await kOf(page, nazwa); await wyszukaj(page, tel, nazwa); for (let i = 0; i < ile; i++) { await page.locator(`#grid .tile[data-k="${k}"] .tqadd`).first().click(); await page.waitForTimeout(120); } return k; }
async function otworzEdytor(page, tel) { await page.evaluate(() => { newDeck("Moja talia"); deckSwitched(); }); if (tel) { await page.click("#bnDeck"); await page.waitForSelector("#kntOwn"); } else await page.waitForSelector("#kntOwn", { timeout: 8000 }).catch(async e => { await shot(page, "debug-edytor"); console.log("  stan:", await page.evaluate(() => [typeof DECK !== "undefined" && DECK && DECK.name, Object.keys(DECKS).length, document.body.className, !!document.querySelector("#kntOwn"), document.querySelector("#deck")?.className, innerWidth])); throw e; }); }
async function dodajKarty(page, lista) { await page.click("#ustBtn"); await page.click("#ustDlg [data-ustkol]"); await page.waitForSelector("#ktMk"); await page.click("#mkMore"); await page.click('[data-io="imp"]'); await page.waitForSelector("#kntTa"); await page.fill("#kntTa", lista); await page.click('[data-m="add"]'); await page.waitForSelector("#ktMk"); }
const bezOkien = page => page.click("#mkBack");

for (const [vn, w, h] of VIEWPORTS) for (const [sn, skin] of SKINS) {
  if (opt.tylko || (opt.szybki && !(sn === "jasny"))) continue;
  const tel = w < 700, tag = `${vn}-${sn}`; console.log(`\n== ${tag} (${w}x${h}) ==`);
  const { ctx, page, errs } = await nowa([0, w, h], skin); await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(BASE).origin }).catch(() => {});
  await bokiOk(page, "Pokédeks z przyciskiem"); await shot(page, `${tag}-01-pokedex`);
  const hb = await page.evaluate(() => document.querySelector("header.top").getBoundingClientRect().height);
  const hb0 = await page.evaluate(() => { const b = document.querySelector("#kolBtn"); return b.closest("header") ? 1 : 0; });
  ok(hb0 === 0, `${tag}: przycisk „Moje karty” poza nagłówkiem (nagłówek ${Math.round(hb)} px)`);
  const kb = await page.evaluate(() => { const r = document.querySelector("#kolBtn").getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }); ok(kb[0] >= 44 && kb[1] >= 44, `${tag}: „Moje karty” ${kb.join("x")} px (>= 44)`);
  // Ustawienia: stan
  await page.click("#ustBtn"); await page.waitForSelector("#ustDlg [data-ustkol]"); const st = await page.textContent("#ustDlg .ust-kol");
  ok(/Nie dodałeś/.test(st) && /tylko w tej przeglądarce/.test(st), `${tag}: Ustawienia, pusty stan: „${st.slice(0, 80)}…”`); await shot(page, `${tag}-02-ustawienia`);
  await male(page, "#ustDlg button", `${tag}: Ustawienia`); await bokiOk(page, "okno Ustawienia");
  await page.click("#ustDlg [data-ustkol]"); await page.waitForSelector("#ktMk");
  { const al = await page.evaluate(() => { const t = [...document.querySelectorAll("#ktMk *")].filter(e => e.offsetParent && !e.children.length && /album/i.test(e.textContent + (e.getAttribute("aria-label") || ""))).map(e => e.className + ":" + e.textContent.slice(0, 30)); return t; }); ok(al.length === 0, `${tag}: Moje karty bez słowa „album”${al.length ? " — " + al.slice(0, 3).join(" | ") : ""}`); }
  // import z listy tekstowej
  await page.click("#mkMore"); const menu = await page.textContent("#mkMenu"); ok(!/konta|Konto/.test(menu), `${tag}: menu bez słów o koncie („${menu.replace(/\s+/g, " ").trim().slice(0, 60)}”)`);
  await page.click('[data-io="imp"]'); await page.waitForSelector("#kntTa"); await shot(page, `${tag}-03-import`);
  await page.fill("#kntTa", "4 Pikachu ex\n2 Boss's Orders\n1 Rare Candy\n3 Nieistniejąca Karta Xyz"); await page.click('[data-m="add"]'); await page.waitForSelector("#ktMk");
  let d = await doc(page); const kP = await kOf(page, "Pikachu ex"), kB = await kOf(page, "Boss's Orders"), kR = await kOf(page, "Rare Candy");
  ok(d.kolekcja[kP] === 4 && d.kolekcja[kB] === 2 && d.kolekcja[kR] === 1, `${tag}: import dodał 4/2/1 karty (${d.kolekcja[kP]}/${d.kolekcja[kB]}/${d.kolekcja[kR]})`);
  ok(/Pominięto 1 wiersz/.test(await page.textContent("#mkWarn")), `${tag}: import zgłasza nierozpoznany wiersz`);
  // „+” i „−” w Moich kartach
  await page.click(`#kntL [data-k="${kR}"][data-d="1"]`); await page.waitForFunction(k => JSON.parse(localStorage.getItem("ptcg-kolekcja")).kolekcja[k] === 2, kR); ok(true, `${tag}: „+” w Moich kartach: Rare Candy 1→2`);
  await page.click(`#kntL [data-k="${kR}"][data-d="-1"]`); await page.waitForFunction(k => JSON.parse(localStorage.getItem("ptcg-kolekcja")).kolekcja[k] === 1, kR); ok(true, `${tag}: „−” w Moich kartach: Rare Candy 2→1`);
  await page.waitForSelector("#ktToast:not([hidden])").catch(() => {}); await page.evaluate(() => { const t = document.querySelector("#ktToast"); if (t) t.hidden = true; });
  await bokiOk(page, "lista Moich kart"); await shot(page, `${tag}-04-moje-karty`);
  await male(page, "#ktMk button:not([data-g]):not(.mk-grp)", `${tag}: lista Moich kart`);
  await page.click("#mkBack"); await page.waitForTimeout(200);
  const ctn = await page.textContent("#kolBtn .kolb-n"); ok(ctn === "7", `${tag}: licznik na przycisku „Moje karty”: ${ctn}`);
  // talia z posiadanych kart
  await otworzEdytor(page, tel); await page.click('#kntOwn [data-mode="1"]'); await page.waitForSelector('#kntOwn [data-mode="1"][aria-checked="true"]'); await shot(page, `${tag}-05-edytor-moje`);
  await plus(page, tel, "Rare Candy", 2); let q = await wTalii(page, kR); ok(q === 1, `${tag}: blokada: Rare Candy 2. raz nie wchodzi (w talii ${q}, mam 1)`);
  ok(await page.evaluate(() => /nie ma wolnych kopii|Nie masz karty/.test((document.querySelector("#ktToast") || {}).textContent || "")), `${tag}: komunikat o braku wolnych kopii`); await shot(page, `${tag}-06-blokada`);
  await plus(page, tel, "Boss's Orders", 3); q = await wTalii(page, kB); ok(q === 2, `${tag}: Boss's Orders 3. raz zablokowane (w talii ${q}, mam 2)`);
  const kE = await plus(page, tel, "Basic Grass Energy", 7); q = await wTalii(page, kE); ok(q === 7, `${tag}: energia podstawowa bez limitu (w talii ${q}, mam 0)`);
  await page.waitForFunction(() => Object.values(JSON.parse(localStorage.getItem("ptcg-kolekcja") || "{}").talie || {}).some(x => x.own && Object.keys(x.karty).length >= 3), null, { timeout: 8000 }).catch(() => {});
  d = await doc(page); const zap = Object.values(d.talie).find(x => x.own); ok(!!zap && Object.keys(zap.karty).length >= 3, `${tag}: talia „z moich kart” zapisana w dokumencie`);
  // brakujące karty w trybie Dowolne
  if (tel) await page.click("[data-dkft=deck]"); await page.click('#kntOwn [data-mode="0"]'); await page.waitForSelector('#kntOwn [data-mode="0"][aria-checked="true"]');
  await plus(page, tel, "Boss's Orders", 2); if (tel) await page.click("[data-dkft=deck]"); await page.waitForSelector(".kt-miss-b");
  ok(/Brakuje 2 /.test(await page.textContent(".kt-miss-b")), `${tag}: „Brakuje 2 karty” (4 w talii, 2 w kolekcji)`);
  await page.click(".kt-miss-b"); await page.waitForSelector("[data-bcopy]"); await shot(page, `${tag}-07-brakujace`);
  await page.click("[data-bcopy]"); await page.waitForTimeout(200); const schow = await page.evaluate(() => navigator.clipboard.readText().catch(() => "?"));
  ok(/2× Boss/.test(schow) || schow === "?", `${tag}: kopiowanie listy braków (schowek: „${schow.replace(/\n/g, " / ").slice(0, 50)}”)`);
  await male(page, "#kntOv button", `${tag}: okno braków`); await page.click("#kntOv [data-b]");
  // przeładowanie zachowuje dane
  const przed = await doc(page); await page.waitForTimeout(700); await page.reload({ waitUntil: "load" }); await page.waitForSelector("#kolBtn"); 
  const po = await doc(page); ok(JSON.stringify(po.kolekcja) === JSON.stringify(przed.kolekcja) && Object.keys(po.talie).length === Object.keys(przed.talie).length, `${tag}: po przeładowaniu kolekcja i talie bez zmian (${Object.keys(po.kolekcja).length} kart, ${Object.keys(po.talie).length} talia)`);
  ok((await page.textContent("#kolBtn .kolb-n")) === "7", `${tag}: licznik po przeładowaniu = 7`);
  await bokiOk(page, "po przeładowaniu");
  ok(errs.length === 0, `${tag}: 0 błędów JS${errs.length ? " — " + errs.slice(0, 3).join(" | ") : ""}`);
  await ctx.close();
}

// ---- kod gracza: zapis na Cloudflare, pierwszy kod przejmuje karty, zmiana kodu nie miesza kolekcji, 404 serwera ----
if (!opt.tylko && !opt.atrapa) {
  const tag = "kod"; console.log(`\n== ${tag} (360x740) ==`);
  const { ctx, page, errs, remote } = await nowa([0, 360, 740], SKINS[0][1]);
  const licznik = async () => (await page.textContent("#kolBtn .kolb-n")).trim();
  const wpiszKod = async v => { await page.click("#ustBtn"); await page.click("#ustDlg [data-pgkod]"); await page.fill("#pgKodIn", v); await page.press("#pgKodIn", "Enter"); await page.waitForTimeout(1500); };
  await dodajKarty(page, "4 Pikachu ex\n2 Boss's Orders"); await bezOkien(page); await page.waitForTimeout(800);
  ok(await licznik() === "6", `${tag}: bez kodu 6 kart`);
  await wpiszKod("KOD-A"); console.log("  licznik po kodzie A:", await licznik(), JSON.stringify(await page.evaluate(() => Object.keys(localStorage).filter(k => /kolekcja/.test(k)))));
  const kP = await kOf(page, "Pikachu ex"); await page.waitForFunction(() => true);
  for (let i = 0; i < 30 && !(remote.perKod && remote.perKod["KOD-A"]); i++) await page.waitForTimeout(300);
  const A = remote.perKod && remote.perKod["KOD-A"]; ok(!!A && A.kolekcja[kP] === 4, `${tag}: pierwszy kod przejął karty bez kodu na konto (Pikachu ex: ${A && A.kolekcja[kP]})`);
  await page.click("#ustBtn"); ok(/na koncie/.test(await page.textContent("#ustDlg .ust-kol")), `${tag}: Ustawienia: zapis na koncie`); await shot(page, "tel-jasny-08-z-kodem"); await page.evaluate(() => document.querySelector("#ustDlg").close());
  const kRc = await kOf(page, "Rare Candy"); await dodajKarty(page, "1 Rare Candy"); await bezOkien(page);   // karta dopisana już „na koncie A”
  for (let i = 0; i < 40 && !(remote.perKod["KOD-A"].kolekcja[kRc] === 1); i++) await page.waitForTimeout(300);
  const A2 = JSON.stringify(remote.perKod["KOD-A"].kolekcja); ok(JSON.parse(A2)[kRc] === 1, `${tag}: karta dopisana na koncie A dotarła na serwer`);
  await wpiszKod("KOD-B"); await page.waitForTimeout(2500);
  ok(await licznik() === "", `${tag}: zmiana A→B: kolekcja „bez kodu” należała do pierwszego kodu (A), B zaczyna pusty (licznik „${await licznik()}”)`);
  const Bdoc = remote.perKod && remote.perKod["KOD-B"]; ok(!Bdoc || Object.keys(Bdoc.kolekcja || {}).length === 0, `${tag}: na koncie B brak kart z A`);
  ok(JSON.stringify(remote.perKod["KOD-A"].kolekcja) === A2, `${tag}: konto A bez zmian`);
  await wpiszKod("KOD-A"); await page.waitForFunction(() => document.querySelector("#kolBtn .kolb-n").textContent.trim() === "7", null, { timeout: 8000 }).then(() => ok(true, `${tag}: powrót B→A: znowu 7 kart`)).catch(async () => ok(false, `${tag}: powrót B→A: licznik „${await licznik()}”`));
  await wpiszKod(""); await page.waitForTimeout(600); ok(await licznik() === "", `${tag}: usunięcie kodu: kolekcja „bez kodu” jest pusta (karty przeszły na konto A) (${await licznik()})`);
  ok(errs.length === 0, `${tag}: 0 błędów JS${errs.length ? " — " + errs.slice(0, 3).join(" | ") : ""}`); await ctx.close();
  // serwer nie zna /kolekcja (404): działa w przeglądarce, bez błędów
  const n = await nowa([0, 360, 740], SKINS[0][1], { kod: "KOD-X", fail404: true }); await dodajKarty(n.page, "3 Rare Candy"); await bezOkien(n.page); await n.page.waitForTimeout(500);
  await n.page.click("#ustBtn"); const t404 = await n.page.textContent("#ustDlg .ust-kol"); ok(/tylko w tej przeglądarce/.test(t404) && (await n.page.textContent("#kolBtn .kolb-n")).trim() === "3", `${tag}: serwer bez /kolekcja (404): karty zostają w przeglądarce („${t404.slice(0, 70)}…”)`);
  ok(n.errs.length === 0, `${tag}: 404: 0 błędów JS${n.errs.length ? " — " + n.errs.slice(0, 3).join(" | ") : ""}`); await n.ctx.close();
}

// ---- pusta kolekcja = Pokédex jak dotąd (porównanie HTML ze stroną bez funkcji: --baza=PLIK) ----
if (opt.baza && (!opt.tylko || /pusta/.test(opt.tylko))) {
  const tag = "pusta"; console.log(`\n== ${tag} (360x740) ==`);
  const dane = async (page, edytor) => page.evaluate(async ed => {
    const out = {}; await new Promise(r => setTimeout(r, 400));
    out.siatka = [...document.querySelectorAll("#grid .tile")].slice(0, 14).map(t => t.outerHTML).join("\n");
    out.chipy = !!document.querySelector("#kntChips"); out.znaczki = document.querySelectorAll("#grid .tile.kt,.kt-stat,.kt-ifo2").length;
    if (ed) { newDeck("T"); deckSwitched(); const p = Object.keys(PRINTS).find(x => BYKEY[PRINTS[x].k].n === "Rare Candy"); addCard(p, 1); await new Promise(r => setTimeout(r, 400));
      const c = document.querySelector("#deck").cloneNode(true); c.querySelectorAll("#kntOwn,#kntDkIc").forEach(e => e.remove()); out.edytor = c.innerHTML.replace(/\bd[a-z0-9]{10,14}\b/g, "ID"); out.wiersze = document.querySelectorAll("#deck .dline").length; out.ifo2 = document.querySelectorAll("#deck .kt-ifo2").length; }
    return out; }, edytor);
  const bz = await nowa([0, 360, 740], SKINS[0][1], { baza: true }), pz = await nowa([0, 360, 740], SKINS[0][1], {});
  await pz.page.waitForSelector("#grid .tile");
  const rozn = (x, y) => { const i = [...x].findIndex((c, n) => c !== y[n]); return i < 0 ? "" : `…${x.slice(Math.max(0, i - 60), i + 80)} ≠ ${y.slice(Math.max(0, i - 60), i + 80)}`; };
  const D0 = await dane(bz.page, true), D1 = await dane(pz.page, true);
  ok(D1.siatka === D0.siatka, `${tag}: HTML siatki kart identyczny jak bez funkcji (${D0.siatka.length} znaków)${D1.siatka === D0.siatka ? "" : " " + rozn(D1.siatka, D0.siatka)}`);
  ok(D1.edytor === D0.edytor && D1.wiersze === 1, `${tag}: HTML edytora (wiersz karty) identyczny${D1.edytor === D0.edytor ? "" : " " + rozn(D1.edytor, D0.edytor)}`);
  ok(!D1.chipy && D1.znaczki === 0 && D1.ifo2 === 0, `${tag}: bez chipów, znaczków, kt-ifo2 (chipy ${D1.chipy}, znaczki ${D1.znaczki})`);
  await shot(pz.page, "tel-jasny-10-pusta-kolekcja");
  // pierwsza karta: znaczniki się pojawiają; ostatnia usunięta: znikają
  const pg = pz.page; await pg.evaluate(() => { DECK = null; deckSwitched(); });
  await dodajKarty(pg, "2 Rare Candy"); await pg.click("#mkBack"); await pg.waitForSelector("#kntChips", { timeout: 8000 }).then(() => ok(true, `${tag}: po dodaniu karty pojawiają się chipy i znaczniki`)).catch(() => ok(false, `${tag}: po dodaniu karty brak chipów`));
  const kE = await kOf(pg, "Basic Grass Energy"); await wyszukaj(pg, true, "Basic Grass Energy").catch(async () => { await pg.fill("#q2", "Basic Grass Energy"); await pg.press("#q2", "Enter"); });
  const en = await pg.evaluate(k => { const t = document.querySelector(`#grid .tile[data-k="${k}"]`); return t ? [/nie masz/.test(t.textContent), t.classList.contains("kt-dim")] : null; }, kE);
  ok(!!en && !en[0] && !en[1], `${tag}: energia podstawowa bez „nie masz” i bez wyszarzenia (${JSON.stringify(en)})`);
  await shot(pg, "tel-jasny-11-niepusta-kolekcja");
  const dim = await pg.evaluate(() => { const t = document.querySelector("#grid .tile.kt-dim .pic"); return t ? getComputedStyle(t).opacity : "brak"; }); ok(dim === "brak" || +dim >= 0.75, `${tag}: karty bez posiadania nie są mocno wyszarzone (opacity ${dim})`);
  await pg.fill("#q2", ""); await pg.press("#q2", "Enter");
  await pg.click("#kolBtn"); await pg.waitForSelector("#ktMk"); const kR = await kOf(pg, "Rare Candy");
  for (let i = 0; i < 2; i++) { await pg.click(`#kntL [data-k="${kR}"][data-d="-1"]`); await pg.waitForTimeout(400); }
  await pg.waitForFunction(k => !(JSON.parse(localStorage.getItem("ptcg-kolekcja") || "{}").kolekcja || {})[k], kR); await pg.click("#mkBack"); await pg.waitForTimeout(500);
  const D2 = await dane(pg, false), D3 = await dane(bz.page, false); ok(!D2.chipy && D2.znaczki === 0, `${tag}: po usunięciu ostatniej karty znaczniki znikają`);
  ok(D2.siatka.replace(/ data-[a-z]+="[^"]*"/g, "").length > 0, `${tag}: siatka po opróżnieniu renderuje się`);
  ok(pz.errs.length === 0 && bz.errs.length === 0, `${tag}: 0 błędów JS${pz.errs.concat(bz.errs).slice(0, 2).join(" | ")}`);
  await pz.ctx.close(); await bz.ctx.close();
}

// ---- dwa urządzenia, wspólny serwer (/talie + /kolekcja): talie zwykłe nie trafiają do kolekcji, usunięcia nie wracają ----
if ((!opt.tylko && !opt.atrapa) || /2urz/.test(opt.tylko || "")) {
  const tag = "2urz"; console.log(`\n== ${tag} ==`); const remote = { doc: null, puts: 0, gets: 0 }; const KOD = "KOD-2";
  const A = await nowa([0, 360, 740], SKINS[0][1], { kod: KOD, remote });
  await dodajKarty(A.page, "1 Rare Candy\n2 Boss's Orders"); await A.page.click("#mkBack");
  const kR = await kOf(A.page, "Rare Candy"), pidR = await A.page.evaluate(() => Object.keys(PRINTS).find(x => BYKEY[PRINTS[x].k].n === "Rare Candy"));
  const ids = await A.page.evaluate(pid => { const a = newDeck("Zwykła"); addCard(pid, 1); persist(a); const b = newDeck("Moja z kart"); addCard(pid, 1); persist(b); return [a.id, b.id]; }, pidR);
  await A.page.evaluate(() => deckSwitched()); await A.page.click("#bnDeck"); await A.page.waitForSelector('#kntOwn [data-mode="1"]'); await A.page.click('#kntOwn [data-mode="1"]');
  for (let i = 0; i < 40; i++) { const d = remote.perKod && remote.perKod[KOD]; if (d && Object.values(d.talie || {}).some(x => x.own) && remote.talie && remote.talie[KOD] && Object.keys(remote.talie[KOD]).length === 2) break; await A.page.waitForTimeout(300); }
  const dk = remote.perKod[KOD], TA = remote.talie[KOD];
  ok(Object.keys(TA).length === 2, `${tag}: /talie na serwerze ma obie talie (${Object.keys(TA).length})`);
  ok(Object.keys(dk.talie).filter(x => x !== "_sync").length === 1 && Object.entries(dk.talie).filter(([i]) => i !== "_sync")[0][1].own === true, `${tag}: w dokumencie kolekcji tylko talia „z moich kart” (poza znacznikiem _sync: ${Object.keys(dk.talie).filter(x => x !== "_sync").length})`);
  const B = await nowa([0, 360, 740], SKINS[0][1], { kod: KOD, remote }); await B.page.waitForTimeout(1500);
  const stB = await B.page.evaluate(() => ({ decki: Object.keys(DECKS).length, own: Object.values(KT.decks).filter(d => d.own).length, reg: Object.keys(KT.decks).length }));
  ok(stB.decki === 2 && stB.own === 1 && stB.reg === 1, `${tag}: urządzenie B widzi 2 talie, 1 „z moich kart” (${JSON.stringify(stB)})`);
  // A zmienia „z moich kart” na zwykłą i usuwa zwykłą
  await A.page.evaluate(i => { removeDeck(i); }, ids[0]); await A.page.waitForTimeout(1200);
  ok(!(remote.talie[KOD][ids[0]]), `${tag}: usunięcie zwykłej talii na A: znika z /talie`); ok(Object.keys(remote.perKod[KOD].talie).filter(x => x !== "_sync").length === 1, `${tag}: usunięcie zwykłej nie zmienia dokumentu kolekcji`);
  await A.page.evaluate(i => { removeDeck(i); }, ids[1]);
  for (let i = 0; i < 30 && Object.keys(remote.perKod[KOD].talie).filter(x => x !== "_sync").length; i++) await A.page.waitForTimeout(300);
  ok(Object.keys(remote.perKod[KOD].talie).filter(x => x !== "_sync").length === 0 && Object.keys(remote.talie[KOD]).length === 0, `${tag}: usunięcie talii „z moich kart” czyści /talie i kolekcję (karty zwolnione)`);
  await B.page.reload({ waitUntil: "load" }); await B.page.waitForSelector("#kolBtn"); await B.page.waitForTimeout(2500);
  const stB2 = await B.page.evaluate(() => ({ decki: Object.keys(DECKS).length, kolekcjaTalie: Object.keys(JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /^ptcg-kolekcja-/.test(k) && !/:/.test(k))) || "{}").talie || {}).length }));
  ok(stB2.decki === 0 && stB2.kolekcjaTalie === 0, `${tag}: B po usunięciu: brak wskrzeszonych talii (${JSON.stringify(stB2)})`);
  ok(Object.keys(remote.talie[KOD]).length === 0 && Object.keys(remote.perKod[KOD].talie).filter(x => x !== "_sync").length === 0, `${tag}: serwer nadal bez talii po synchronizacji B`);
  // osierocony wpis „own”: świeży zostaje, starszy niż 10 min zwalnia karty
  const stare = Date.now() - 20 * 60000, swiezy = Date.now();
  const d0 = remote.perKod[KOD]; const wpis = u => ({ nazwa: "Sierota", karty: { [pidR]: 1 }, own: true, c: u, u, v: 1 });
  remote.perKod[KOD] = { ...d0, ver: d0.ver + 1, talie: { s1: wpis(swiezy), s2: wpis(stare) } };
  await B.page.reload({ waitUntil: "load" }); await B.page.waitForSelector("#kolBtn"); await B.page.waitForTimeout(3000);
  const ost = await B.page.evaluate(() => Object.keys(KT.decks)); ok(ost.includes("s1") && !ost.includes("s2"), `${tag}: osierocony wpis: świeży zostaje, starszy niż 10 min zwolniony (${ost.join(",")})`);
  ok(A.errs.length === 0 && B.errs.length === 0, `${tag}: 0 błędów JS${A.errs.concat(B.errs).slice(0, 2).join(" | ")}`); await A.ctx.close(); await B.ctx.close();
}

// ---- tryb EN: żadnych polskich napisów z nowej funkcji ----
if (!opt.tylko || /EN/.test(opt.tylko)) {
  const tag = "EN"; console.log(`\n== ${tag} (360x740) ==`);
  const E = await nowa([0, 360, 740], SKINS[0][1], { query: "?lang=en" }); const pg = E.page; await pg.waitForTimeout(800);
  const PL = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]|\b(Moje karty|Ustawienia|Brakuje|talia|kart[aęy]?|Zapis|przeglądarce)\b/;
  const pol = async (sel, nm) => { await pg.waitForTimeout(500); const t = await pg.evaluate(s => { const out = []; for (const root of document.querySelectorAll(s)) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const v = n.textContent.trim(); if (v && n.parentElement.offsetParent) out.push(v); } root.querySelectorAll("[aria-label],[title],[placeholder]").forEach(e => ["aria-label", "title", "placeholder"].forEach(a => { const v = e.getAttribute(a); if (v) out.push(v); })); } return out; }, sel);
    const bad = t.filter(x => PL.test(x) && !/^(Pikachu|Boss|Rare Candy)/.test(x)); ok(bad.length === 0, `${tag}: ${nm} bez polskich napisów${bad.length ? " — " + bad.slice(0, 14).join(" | ") : ""} (${t.length} napisów)`); };
  await pol("#kolBtn", "przycisk „Moje karty”");
  await pg.click("#ustBtn"); await pg.waitForSelector("#ustDlg [data-ustkol]"); await pol("#ustDlg .ust-s:has([data-ustkol])", "Ustawienia → Moje karty"); await shot(pg, "tel-jasny-12-en-ustawienia");
  await pg.click("#ustDlg [data-ustkol]"); await pg.waitForSelector("#ktMk"); await pol("#ktMk", "ekran Moje karty (pusty)");
  await pg.click("#mkMore"); await pg.click('[data-io="imp"]'); await pg.waitForSelector("#kntTa"); await pol("#kntOv", "import");
  await pg.fill("#kntTa", "4 Pikachu ex\n2 Boss's Orders\n1 Rare Candy\n2 Xyz Nieznana"); await pg.click('[data-m="add"]'); await pg.waitForSelector("#ktMk"); await pg.waitForTimeout(500); await pol("#ktMk", "ekran Moje karty z kartami"); await shot(pg, "tel-jasny-13-en-moje-karty");
  await pg.click("#mkMore"); await pg.click('[data-go="set"]'); await pg.waitForSelector("#ktSet"); await pol("#ktSet", "ustawienia kart"); await pg.click("#ksBack"); await pg.waitForSelector("#ktMk").catch(() => {});
  await pg.evaluate(() => { document.querySelectorAll(".kt-scr").forEach(e => e.remove()); document.body.classList.remove("kt-scr-open", "modal-open"); });
  await pg.evaluate(() => { newDeck("Deck"); deckSwitched(); }); await pg.click("#bnDeck"); await pg.waitForSelector("#kntOwn"); await pol("#kntOwn", "przełącznik talii");
  await plus(pg, true, "Boss's Orders", 4); await pg.click("[data-dkft=deck]"); await pg.waitForSelector(".kt-miss-b"); await pol("#kntOwn", "edytor z brakami"); await shot(pg, "tel-jasny-14-en-edytor");
  await pg.click(".kt-miss-b"); await pg.waitForSelector("[data-bcopy]"); await pol("#kntOv", "lista braków"); await pg.click("#kntOv [data-b]");
  await pg.click('#kntOwn [data-mode="1"]').catch(() => {}); await pg.waitForTimeout(600); await pol("#kntOv,#ktToast", "okno i komunikat po włączeniu „z moich kart”");
  ok(E.errs.length === 0, `${tag}: 0 błędów JS${E.errs.slice(0, 2).join(" | ")}`); await E.ctx.close();
}
await browser.close(); srv.close();
console.log(fails ? `\nBŁĘDY: ${fails}` : "\nWSZYSTKO OK"); process.exit(fails ? 1 : 0);
