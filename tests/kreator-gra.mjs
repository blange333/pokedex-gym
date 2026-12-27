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
} finally {
  await br.close();
  srv.close();
}
console.log(zle ? `kreator-gra: BŁĘDY ${zle}` : "kreator-gra: OK");
process.exit(zle ? 1 : 0);
