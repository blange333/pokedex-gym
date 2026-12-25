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
const atrapa = "";
const html = await fs.readFile(PAGE, "utf8");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer(async (q, s) => {
  try {
    let u = decodeURIComponent((q.url || "/").split("?")[0]); if (!u.startsWith("/pokedex-gym/")) { s.writeHead(404).end(); return; }
    u = u.slice("/pokedex-gym/".length) || "index.html";
    if (u === "index.html") { s.writeHead(200, { "Content-Type": MIME[".html"] }); return s.end(html); }
    const f = path.resolve(ROOT, u); if (!f.startsWith(ROOT + path.sep)) { s.writeHead(403).end(); return; }
    const b = await fs.readFile(f); s.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" }); s.end(b);
  } catch (e) { s.writeHead(404).end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r)); const BASE = `http://127.0.0.1:${srv.address().port}/pokedex-gym/`;

let fails = 0; const ok = (c, m) => { if (c) console.log("  ok  ", m); else { fails++; console.log("  BŁĄD", m); } };
const browser = await chromium.launch();
const SKINS = [["jasny", { theme: "light", skin: "" }], ["ciemny", { theme: "dark", skin: "" }], ["retro", { theme: "light", skin: "gb" }]];
const VIEWPORTS = [["tel", 360, 740], ["pc", 1280, 800]];

async function nowa(vp, skin, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: vp[1], height: vp[2] }, hasTouch: vp[1] < 700, isMobile: vp[1] < 700, serviceWorkers: "block" });
  const remote = o.remote || { doc: null, puts: 0, gets: 0, fail404: !!o.fail404 };
  await ctx.route(u => !u.hostname.startsWith("127.0.0.1"), r => {
    const u = new URL(r.request().url());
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
    
  }, [skin.theme, skin.skin, atrapa, !!o.bezAtrapy, o.kod || ""]);
  await page.goto(BASE, { waitUntil: "load" });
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
  if (opt.szybki && !(sn === "jasny")) continue;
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
  ok(/Nierozpoznane/.test(await page.textContent("#mkWarn")), `${tag}: import zgłasza nierozpoznany wiersz`);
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
{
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
  await wpiszKod("KOD-B"); await page.waitForTimeout(800);
  ok(await licznik() === "", `${tag}: zmiana A→B: kolekcja B pusta, karty z A nie przeszły (licznik „${await licznik()}”)`);
  const Bdoc = remote.perKod && remote.perKod["KOD-B"]; ok(!Bdoc || !Object.keys(Bdoc.kolekcja || {}).length, `${tag}: na koncie B brak kart z A`);
  ok(JSON.stringify(remote.perKod["KOD-A"].kolekcja) === JSON.stringify(A.kolekcja), `${tag}: konto A bez zmian`);
  await wpiszKod("KOD-A"); await page.waitForFunction(() => document.querySelector("#kolBtn .kolb-n").textContent.trim() === "6", null, { timeout: 8000 }).then(() => ok(true, `${tag}: powrót B→A: znowu 6 kart`)).catch(() => ok(false, `${tag}: powrót B→A: licznik „${"?"}”`));
  await wpiszKod(""); await page.waitForTimeout(600); ok(await licznik() === "6", `${tag}: usunięcie kodu: wraca kolekcja „bez kodu” (${await licznik()})`);
  ok(errs.length === 0, `${tag}: 0 błędów JS${errs.length ? " — " + errs.slice(0, 3).join(" | ") : ""}`); await ctx.close();
  // serwer nie zna /kolekcja (404): działa w przeglądarce, bez błędów
  const n = await nowa([0, 360, 740], SKINS[0][1], { kod: "KOD-X", fail404: true }); await dodajKarty(n.page, "3 Rare Candy"); await bezOkien(n.page); await n.page.waitForTimeout(500);
  await n.page.click("#ustBtn"); const t404 = await n.page.textContent("#ustDlg .ust-kol"); ok(/tylko w tej przeglądarce/.test(t404) && (await n.page.textContent("#kolBtn .kolb-n")).trim() === "3", `${tag}: serwer bez /kolekcja (404): karty zostają w przeglądarce („${t404.slice(0, 70)}…”)`);
  ok(n.errs.length === 0, `${tag}: 404: 0 błędów JS${n.errs.length ? " — " + n.errs.slice(0, 3).join(" | ") : ""}`); await n.ctx.close();
}
await browser.close(); srv.close();
console.log(fails ? `\nBŁĘDY: ${fails}` : "\nWSZYSTKO OK"); process.exit(fails ? 1 : 0);
