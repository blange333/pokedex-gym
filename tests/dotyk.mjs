// Test dotyku na stole Gym (Playwright): partia z botem na 360x740 i 1280x800, trzy skórki (jasna, ciemna, gb).
// Sprawdza w kilku stanach partii: środek każdego widocznego przycisku i każdego Pokémona trafia w ten element
// (elementFromPoint), pasek HP (.gb-hpb) <= 8 px wysokości i leży w obrysie swojego Pokémona, 0 błędów JS, brak przewijania w bok.
// Użycie: node tests/dotyk.mjs [STRONA=dist/homelab-live/index.html] [--wstrzyknij=hpb|pile] [--tury=3]
//   --wstrzyknij: kontrolowany błąd w KOPII strony w pamięci (dowód, że test go łapie): hpb = .gb-hpb{position:relative},
//                 pile = brak zakotwiczenia .gb-pile.disc::after (pozycja relative zdjęta ze stosu odrzuconych).
// Playwright: pakiet "playwright" szukany w PW_DIR, ./node_modules. Kod wyjścia 1 = błąd testu.
import http from "node:http"; import fs from "node:fs/promises"; import path from "node:path"; import os from "node:os";
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2); const opt = Object.fromEntries(args.filter(a => a.startsWith("--")).map(a => { const [k, v] = a.slice(2).split("="); return [k, v ?? "1"]; }));
const pos = args.filter(a => !a.startsWith("--"));
const PAGE = path.resolve(pos[0] || path.join(ROOT, "dist/homelab-live/index.html"));
const TURY = +(opt.tury || 3);
const req = createRequire(import.meta.url); let chromium;
for (const d of [process.env.PW_DIR, ROOT].filter(Boolean)) { try { chromium = req(req.resolve("playwright", { paths: [d] })).chromium; break; } catch (e) {} }
if (!chromium) { console.error("brak pakietu playwright (ustaw PW_DIR)"); process.exit(2); }

let html = await fs.readFile(PAGE, "utf8");
const zamien = (a, b) => { if (html.split(a).length !== 2) throw new Error("kotwica wstrzyknięcia nie występuje dokładnie raz: " + a.slice(0, 40)); html = html.replace(a, () => b); };
if (opt.wstrzyknij === "hpb") zamien(".gb-hpb{position:absolute;left:4px", ".gb-hpb{position:relative;left:4px");
else if (opt.wstrzyknij === "pile") zamien(".gb-undo, .gb-hintbtn, .gb-pile.disc { position: relative; }", ".gb-undo, .gb-hintbtn { position: relative; }");
else if (opt.wstrzyknij) { console.error("nieznane --wstrzyknij"); process.exit(2); }

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
const srv = http.createServer(async (q, s) => {
  try {
    const u = decodeURIComponent((q.url || "/").split("?")[0]).replace(/^\/+/, "") || "index.html";
    if (u === "index.html") { s.writeHead(200, { "Content-Type": MIME[".html"] }); return s.end(html); }
    const f = path.resolve(ROOT, u); if (!f.startsWith(ROOT + path.sep)) { s.writeHead(403).end(); return; }
    const b = await fs.readFile(f); s.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" }); s.end(b);
  } catch (e) { s.writeHead(404).end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r)); const url = `http://127.0.0.1:${srv.address().port}/index.html`;

// Sprawdzenie w przeglądarce: zwraca listę problemów dla bieżącego stanu stołu.
const SPRAWDZ = () => {
  const prob = []; const vis = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 2 && r.height > 2 && cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity > 0.05 && !el.closest("[hidden],[inert],[aria-hidden=true]") && !el.disabled; };
  const nm = el => (el.tagName + (el.id ? "#" + el.id : "") + "." + String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).trim().split(/\s+/).slice(0, 3).join(".") + " «" + (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 24) + "»");
  const ov = [...document.querySelectorAll(".gb-ov,#gpPick,.gb-dlg")].find(vis); if (ov) return { prob: [], sprawdzone: 0, mony: 0, paski: 0, zaslona: nm(ov) };  // otwarte okno wyboru celowo zasłania stół
  const root = document.querySelector("#gymMain") || document.body;
  const kand = [...root.querySelectorAll("button,[role=button],.gb-mon")].filter(vis);
  let sprawdzone = 0;
  for (const el of kand) {
    el.scrollIntoView({ block: "center", inline: "center" }); const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { prob.push("poza ekranem: " + nm(el)); continue; }
    const h = document.elementFromPoint(x, y); sprawdzone++;
    if (!(h === el || el.contains(h))) prob.push("środek nie trafia w element: " + nm(el) + " → trafia " + (h ? nm(h) : "null"));
  }
  const hp = [];
  for (const b of document.querySelectorAll(".gb-hpb")) { if (!vis(b)) continue; const r = b.getBoundingClientRect(); const m = b.closest(".gb-mon"); const mr = m && m.getBoundingClientRect();
    if (r.height > 8) prob.push("pasek HP wyższy niż 8 px: " + r.height.toFixed(1));
    if (mr && (r.top < mr.top - 1 || r.bottom > mr.bottom + 1 || r.left < mr.left - 1 || r.right > mr.right + 1)) prob.push("pasek HP poza obrysem Pokémona (" + Math.round(r.bottom - mr.bottom) + " px)");
    hp.push(r.height); }
  const de = document.documentElement; if (de.scrollWidth > innerWidth + 1 || document.body.scrollWidth > innerWidth + 1) prob.push("przewijanie w bok: scrollWidth " + Math.max(de.scrollWidth, document.body.scrollWidth) + " > " + innerWidth);
  window.scrollTo(0, 0);
  return { prob, sprawdzone, mony: document.querySelectorAll(".gb-mon").length, paski: hp.length };
};

const SKORKI = [["light", ""], ["dark", ""], ["dark", "gb"]]; const VP = [[360, 740], [1280, 800]];
const br = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
let bledy = 0, razem = 0, stany = 0;
for (const [W, H] of VP) for (const [theme, skin] of SKORKI) {
  const etyk = `${W}x${H} ${skin || theme}`;
  const ctx = await br.newContext({ viewport: { width: W, height: H }, hasTouch: W <= 500 }); const pg = await ctx.newPage(); const jsErr = [];
  await ctx.addInitScript(([t, s]) => { try { localStorage.setItem("ptcg-theme", t); localStorage.setItem("ptcg-skin", s); localStorage.setItem("ptcg-ba-done", "1"); } catch (e) {} }, [theme, skin]);
  pg.on("pageerror", e => jsErr.push("pageerror: " + String(e).slice(0, 160)));
  pg.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) jsErr.push("console: " + m.text().slice(0, 160)); });
  const wyniki = [];
  try {
    await pg.goto(url, { waitUntil: "load" }); await pg.waitForFunction(() => typeof READY !== "undefined" && READY === true, null, { timeout: 60000 });
    await pg.evaluate(async () => { location.hash = "#gym/play"; await new Promise(r => setTimeout(r, 400));
      GP.who = "bot"; GP.lvl = "latwy"; GP.me = "td1"; GP.opp = "td5"; window.gymSave = () => {}; GP.coinMute = true; GP.anim = false;
      const mr = Math.random; let k = 0; Math.random = () => { k++; return k === 1 ? 0.5 : mr(); }; try { gpStart(); } finally { Math.random = mr; }
      const g = GP.G; if (GP.setup) { let n = 0; if (!g.pend) g.setupSide(g.P[0]); while (g.pend && n++ < 10) g.choose(n === 1 || g.pend.min > 0 ? [0] : []); if (GP.setup) gpAfterSetup(); } });
    const idle = () => pg.waitForFunction(() => { const G = GP.G; return G && (G.over || (G.cur === 0 && !GP.busy && !G.pend && G.legal().some(x => x.k === "end"))); }, null, { timeout: 60000, polling: 200 });
    await idle(); await pg.waitForTimeout(500);
    for (let t = 0; t <= TURY; t++) {
      if (await pg.evaluate(() => !!GP.G.over)) break;
      wyniki.push(await pg.evaluate(SPRAWDZ));
      // kilka zwykłych ruchów (bez ataku i końca tury), żeby na stole były Energie, Ława i narzędzia
      for (let a = 0; a < 3; a++) {
        const ok = await pg.evaluate(() => { const G = GP.G; const L = G.legal().filter(x => x.k !== "end" && x.k !== "attack" && x.k !== "retreat"); if (!L.length || G.pend) return false; gpAct(L[0].id); return true; });
        if (!ok) break; await pg.waitForTimeout(250);
        await pg.evaluate(() => { const d = document.querySelector("#gpPick,.gb-ov,.gb-dlg"); if (d) { const b = [...d.querySelectorAll("button")].find(x => /przerwij|anuluj|zamknij|wróć|pomiń|nie /i.test(x.textContent)); if (b) b.click(); } });
        await pg.waitForTimeout(200); if (await pg.evaluate(() => !!GP.G.pend)) break;
      }
      await pg.waitForTimeout(300); if (!(await pg.evaluate(() => !GP.G.pend && !GP.busy))) await pg.waitForTimeout(500);
      wyniki.push(await pg.evaluate(SPRAWDZ));
      const koniec = await pg.evaluate(() => { const G = GP.G; if (G.pend) return false; const a = G.legal().find(x => x.k === "end"); if (!a) return false; gpAct(a.id); return true; });
      if (!koniec) break;
      await pg.waitForFunction(() => GP.G.over || GP.busy || GP.G.cur === 1, null, { timeout: 5000 }).catch(() => {});
      await idle().catch(() => {}); await pg.waitForTimeout(500);
    }
  } catch (e) { jsErr.push("wyjątek testu: " + String(e).slice(0, 200)); }
  const prob = [...new Set(wyniki.flatMap(w => w.prob))]; const spr = wyniki.reduce((s, w) => s + w.sprawdzone, 0); const monMax = Math.max(0, ...wyniki.map(w => w.mony)), paski = Math.max(0, ...wyniki.map(w => w.paski));
  const bl = [...prob, ...jsErr]; const ocen = wyniki.filter(w => !w.zaslona).length; if (ocen < 2) bl.push("za mało ocenionych stanów stołu: " + ocen);
  if (spr < 5 || monMax < 2 || paski < 1) bl.push(`za mało elementów do sprawdzenia (przyciski/Pokémony=${spr}, Pokémony=${monMax}, paski HP=${paski})`);
  stany += wyniki.length; razem += spr; bledy += bl.length;
  console.log(`${bl.length ? "BŁĄD" : "ok  "} ${etyk}: stanów ${wyniki.length}, sprawdzonych elementów ${spr}, Pokémonów ${monMax}, pasków HP ${paski}, błędów JS ${jsErr.length}`);
  for (const b of bl.slice(0, 6)) console.log("      " + b);
  await ctx.close();
}
await br.close(); srv.close();
console.log(`dotyk: ${bledy ? "BŁĘDY " + bledy : "wszystko ok"} (${VP.length * SKORKI.length} widoków, ${stany} stanów, ${razem} elementów${opt.wstrzyknij ? ", wstrzyknięto: " + opt.wstrzyknij : ""})`);
process.exit(bledy ? 1 : 0);
