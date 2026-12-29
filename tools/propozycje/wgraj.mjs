// Przyjęte propozycje graczy -> data/card-flows.json. Każdy opis przelicza silnik gry; czego nie umie zagrać albo co zmieniło się w międzyczasie, zostaje pominięte z powodem.
// python3 build.py --target homelab && node tools/propozycje/wgraj.mjs propozycje.json [--proba]
import http from "node:http"; import fs from "node:fs/promises"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), PL = path.join(R, "data/card-flows.json"), { chromium } = createRequire(path.join(process.env.PW_DIR || path.join(process.env.HOME, "lab/gym-testy"), "x.js"))("playwright");
const wej = JSON.parse(await fs.readFile(process.argv[2], "utf8")), prop = (wej.propozycje || wej).filter(p => p && p.v2), tekst = await fs.readFile(PL, "utf8"), baza = JSON.parse(tekst);
const srv = http.createServer(async (q, s) => { const u = decodeURIComponent(q.url.split("?")[0]), f = u === "/" ? path.join(R, "dist/homelab/index.html") : path.join(R, path.normalize(u)); try { const b = await fs.readFile(f); s.writeHead(200, { "content-type": { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css" }[path.extname(f)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404).end(); } }); await new Promise(r => srv.listen(0, "127.0.0.1", r));
const br = await chromium.launch({ args: ["--no-sandbox"] }), pg = await br.newPage(); await pg.goto(`http://127.0.0.1:${srv.address().port}/#flow-edit`); await pg.waitForSelector("#ed5 .e5-row", { timeout: 120000 });
const w = await pg.evaluate(async prop => {
  const M = await import("/src/edytor5.js"), E = await M.mount(document.getElementById("ed5"), {}), S = await E.engine(), BY = new Map(E.items().map(c => [c.id, c])), F = {}, stan = {}, rap = [];
  for (const p of prop) { const id = p.karta + "/" + p.efekt, c = BY.get(id), z = (s, why = "") => rap.push({ id: p.id, karta: p.nazwa, atak: p.atak, po: p.po, stan: s, why }); if (!c) { z("pominięta", "nie ma takiej karty"); continue; }
    const teraz = stan[id] || c.v || M.emptyV2(c); if (JSON.stringify(teraz) === JSON.stringify(p.v2)) { z("już w grze"); continue; } if (M.h32(teraz) !== p.baza) { z("pominięta", "karta zmieniła się od wysłania propozycji"); continue; }
    let r; try { r = S.release(c, p.v2, F[c.k]); } catch (e) { r = { ok: false, why: String(e && e.message || e) }; } if (!r.ok) { z("pominięta", "silnik nie umie tego zagrać: " + String(r.why).slice(0, 200)); continue; } F[c.k] = r.flow; stan[id] = p.v2; z("wgrana"); }
  return { F, rap };
}, prop); await br.close(); srv.close();
for (const r of w.rap) console.log(`${r.stan.toUpperCase()}  #${r.id} ${r.karta}${r.atak ? " / " + r.atak : ""}: ${r.po.slice(0, 140)}${r.why ? "  (" + r.why + ")" : ""}`);
const L = baza.flows; for (const [k, f] of Object.entries(w.F)) { const i = L.findIndex(x => x.cardKey === k); if (i >= 0) L[i] = f; else { const j = L.findIndex(x => x.cardKey > k); L.splice(j < 0 ? L.length : j, 0, f); } }
const n = Object.keys(w.F).length; if (n && !process.argv.includes("--proba")) await fs.writeFile(PL, JSON.stringify(baza, null, 2) + (tekst.endsWith("\n") ? "\n" : "")); console.log(`kart do zmiany: ${n}${process.argv.includes("--proba") ? " (próba, plik bez zmian)" : ""}`);
