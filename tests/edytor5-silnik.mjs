// Edytor CardFlow v2 a silnik: przeliczenie szkicu, stół próbny z cofnięciem, 16 partii, zapis szkicu; strona testowa niczego nie zapisuje.
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.join(process.env.HOME, "lab/gym-testy"), "x.js"))("playwright");
const HTML = {}, build = (...a) => { execFileSync("python3", [path.join(R, "build.py"), "--target", "homelab", ...a]); return fs.readFile(path.join(R, "dist/homelab/index.html")); };
HTML["/test.html"] = await build("--flaga", "strona_testowa=1"); HTML["/"] = await build();
const MIME = { ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".json": "application/json" };
const flows = JSON.parse(await fs.readFile(path.join(R, "data/card-flows.json"), "utf8")), L0 = Array.isArray(flows.flows) ? flows.flows : Object.values(flows.flows), DB = new Map(L0.map(f => [f.cardKey, { ...f, rev: 3 }])), zapisy = [];
const srv = http.createServer(async (q, s) => {
  const u = decodeURIComponent(q.url.split("?")[0]), js = (c, o) => { s.writeHead(c, { "content-type": "application/json" }); s.end(JSON.stringify(o)); };
  if (u.startsWith("/api/")) {
    if (q.method !== "GET") { let b = ""; for await (const x of q) b += x; zapisy.push({ m: q.method, u, b }); }
    const k = /^\/api\/card-flows\/([\w-]+)$/.exec(u); if (u === "/api/card-flows") return js(200, { flows: [...DB.values()].map(f => f.approved ? f : { cardKey: f.cardKey, approved: false, rev: f.rev }) });
    if (!k) return js(404, {}); const f = DB.get(k[1]); if (q.method === "GET") return f ? js(200, f) : js(404, {}); if (q.method !== "PUT") return js(405, {});
    const d = JSON.parse(zapisy.at(-1).b); if (f && f.rev !== d.rev) return js(409, {}); d.rev = (f ? f.rev : 0) + 1; DB.set(k[1], d); return js(200, { ok: true, rev: d.rev });
  }
  if (HTML[u]) { s.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return s.end(HTML[u]); }
  try { const fp = path.join(R, path.normalize(u)), b = await fs.readFile(fp); s.writeHead(200, { "content-type": MIME[path.extname(fp)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404).end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const URL0 = `http://127.0.0.1:${srv.address().port}`, SHOT = process.env.SHOT;
let zle = 0; const ok = (n, c, d = "") => { console.log((c ? "OK   " : "BŁĄD ") + n + (c ? "" : "  → " + JSON.stringify(d).slice(0, 1500))); if (!c) zle++; };
const br = await chromium.launch({ args: ["--no-sandbox"] }), errs = [];
async function open(p) { const pg = await (await br.newContext({ viewport: { width: 360, height: 780 } })).newPage(); pg.on("pageerror", e => errs.push(p + " " + String(e).slice(0, 300))); await pg.addInitScript(() => { try { localStorage.setItem("ptcg-ui2", JSON.stringify({ lang: "en", sort: "set" })); } catch {} window.ED5_SPR = true; try { localStorage.setItem("ptcg-opiekun", "test-klucz-opiekuna-0000"); } catch {} }); await pg.goto(URL0 + p + "#flow-edit", { waitUntil: "domcontentloaded" }); await pg.waitForSelector("#ed5 .e5-row", { timeout: 90000 }); await pg.evaluate(async () => { window.E5 = await (await import("/src/edytor5.js")).mount(document.getElementById("ed5"), {}); window.ENG = await E5.engine(); }); return pg; }
const go = async (pg, id) => { await pg.evaluate(id => { location.hash = "#flow-edit/" + id; }, id); await pg.waitForSelector('#ed5 [data-ref="try"]'); await pg.waitForTimeout(150); };
try {
  let pg = await open("/");
  const A = await pg.evaluate(async () => {
    const Z = await import("/src/cardflow-zdania.js"), cl = o => JSON.parse(JSON.stringify(o)), sig = e => JSON.stringify((e.nodes || []).map(n => [n.op, n.params])), r = { n: 0, same: 0, ok: 0, zm: 0, zmOk: 0, zmWidac: 0 }, zle = [], inne = [];
    for (const c of E5.items()) { if (!c.v) continue; r.n++; const a = ENG.recalc(c, c.v); if (a.effect && sig(a.effect) === sig(c.flow.effects[c.ix])) r.same++; else inne.push(c.n); if (a.ok) r.ok++; if (!a.ok || Z.sentences(c.v, { d: c.d, kind: c.kd }).missing.length) continue;
      const i = c.v.effects.findIndex(x => ["damage", "heal", "draw", "reduce_damage"].includes(x.action) && typeof x.n === "number"); if (i < 0) continue; const v = cl(c.v); v.effects[i].n += 170; r.zm++; const b = ENG.recalc(c, v); if (b.ok) r.zmOk++; else zle.push(c.n + ": " + b.why); if (b.effect && JSON.stringify(b.effect.nodes).includes(String(v.effects[i].n))) r.zmWidac++; }
    return { r, zle: zle.slice(0, 8), inne };
  });
  ok(`przeliczenie bez zmian: ${A.r.same}/${A.r.n} takich samych węzłów, ${A.r.ok} działa w grze`, A.r.n === 899 && A.r.same >= 896 && A.r.ok >= 889, A);
  ok(`zmieniona liczba trafia do silnika: ${A.r.zmOk}/${A.r.zm} działa, ${A.r.zmWidac} widocznych w węzłach`, A.r.zmOk >= A.r.zm * 0.98 && A.r.zmWidac >= A.r.zmOk, A);

  // zatwierdzanie: przeliczony efekt musi być taki sam jak już zatwierdzony w bazie
  const F = await pg.evaluate(() => { const so = o => Array.isArray(o) ? o.map(so) : o && typeof o === "object" ? Object.fromEntries(Object.keys(o).sort().map(k => [k, so(o[k])])) : o, j = o => JSON.stringify(so(o)), r = { n: 0, same: 0, inne: [], nie: [] }; for (const c of E5.items()) { if (!c.v) continue; r.n++; const e = c.flow.effects[c.ix], q = ENG.fresh(c, { ...e, v2stale: true }); if (!q.ok) r.nie.push(c.n); else if (j(q.effect) === j(e)) r.same++; else r.inne.push(c.n + ": " + Object.keys({ ...e, ...q.effect }).filter(k => j(e[k]) !== j(q.effect[k]))); } return r; });
  ok(`świeży efekt do zatwierdzenia taki sam jak w bazie: ${F.same}/${F.n}, ${F.nie.length} odrzuconych`, F.same + F.nie.length >= 896, F);

  // stół próbny
  const id = await pg.evaluate(() => { const L = E5.items().filter(c => c.v && c.kd === "attack" && c.v.effects.length === 1 && c.v.effects[0].action === "heal"); return L[0].id; }), k = id.split("/")[0];
  await go(pg, id); await pg.click('#ed5 [data-ref="s0.d"]'); await pg.click('#ed5 [aria-label="More: amount"]'); await pg.click("#ed5 .e5-sh .e5-pri"); const n1 = await pg.evaluate(() => E5.cur(E5.items().find(c => location.hash.endsWith(c.id))).effects[0].n);
  ok("stan silnika przy szkicu", /can play this draft/.test(await pg.textContent("#ed5")), await pg.textContent("#ed5")); if (SHOT) await pg.screenshot({ path: SHOT + "/9-silnik.png", fullPage: true });
  await pg.evaluate(k => { window.PRZED = FLOWX.saved.get(k); }, k); await pg.click('#ed5 [data-ref="try"]'); await pg.waitForFunction(() => location.hash.startsWith("#gym") && !document.body.classList.contains("ed5-on") && GP.sandbox);
  const T = await pg.evaluate(([k, n]) => ({ szkic: FLOWX.saved.get(k) !== PRZED, n: JSON.stringify(FLOWX.saved.get(k).effects.map(e => e.nodes)).includes(String(n)), karta: GP.G.P[0].act.c.k }), [k, n1]); ok("próba na stole używa szkicu", T.szkic && T.n && T.karta === k, T); if (SHOT) await pg.screenshot({ path: SHOT + "/10-stol.png" });
  await pg.goBack(); await pg.waitForSelector("#ed5 .e5-sen"); ok("po powrocie do edytora gra ma zapisaną wersję, a szkic czeka", await pg.evaluate(k => FLOWX.saved.get(k) === PRZED && Object.keys(E5.state().ED).length === 1, k));
  await pg.goForward(); await pg.waitForTimeout(400); const wr = await pg.evaluate(k => FLOWX.saved.get(k) !== PRZED, k); await pg.evaluate(() => { GP.G = null; }); await pg.waitForTimeout(400); ok("powrót na stół przywraca szkic, koniec próby zdejmuje go na stałe", wr && await pg.evaluate(k => FLOWX.saved.get(k) === PRZED, k), wr);

  // 16 partii
  await go(pg, id); await pg.click("#ed5 .e5-bar .e5-pri"); await pg.waitForSelector("#ed5 .e5-cmp"); const t0 = Date.now(); await pg.click('#ed5 button:has-text("Compare 16 games")'); await pg.waitForFunction(() => /went differently|didn't change|never used|error/.test(document.querySelector("#ed5 .e5-cmp").textContent), null, { timeout: 240000 });
  const w = await pg.textContent("#ed5 .e5-cmp"); console.log("      16 partii: " + w + " (" + Math.round((Date.now() - t0) / 1000) + " s)"); ok("porównanie 16 partii bez błędu, gra ma dalej zapisaną wersję", !/error/.test(w) && await pg.evaluate(k => FLOWX.saved.get(k) === PRZED, k), w); if (SHOT) await pg.screenshot({ path: SHOT + "/11-porownanie.png", fullPage: true });

  // talia próbna: karty spoza talii wzorcowej mają szansę użyć efektu
  const U = await pg.evaluate(async () => { const o = [], L = E5.items().filter(c => c.v && c.kd === "attack" && c.v.effects.length === 1 && c.v.effects[0].action === "damage" && c.v.effects[0].op === "+" && !c.v.effects[0].scale && c.v.flip); for (const st of ["Basic", "Stage 1", "Stage 2"]) { const c = L.find(c => CARDS.find(x => x.k === c.k).stage === st && ENG.recalc(c, c.v).ok); if (!c) continue; const v = JSON.parse(JSON.stringify(c.v)); v.effects[0].n += 100; const r = await ENG.compare([[c, v]]); o.push([c.n, st, r.status, r.used, r.diffs]); } return o; });
  console.log("      " + JSON.stringify(U)); ok("16 partii wykrywa dużą zmianę obrażeń (Basic i Stage 1)", U.filter(x => x[1] !== "Stage 2").every(x => x[2] === "diff"), U);

  // zapis: karta zatwierdzona pyta, stare pola bez zmian
  const st = JSON.parse(JSON.stringify(DB.get(k))), ix = +id.split("/")[1]; zapisy.length = 0; await pg.click('#ed5 .e5-bar button:has-text("Save draft")'); ok("zapis zatwierdzonej karty najpierw pyta", /removes the approval/.test(await pg.textContent("#ed5 .e5-sh")) && !zapisy.length); await pg.click("#ed5 .e5-sh .e5-pri"); await pg.waitForFunction(() => /Draft saved/.test(document.querySelector("#ed5").textContent));
  const nw = DB.get(k), cz = JSON.parse(JSON.stringify(nw)), oc = JSON.parse(JSON.stringify(st)); for (const f of [cz, oc]) { delete f.rev; delete f.approved; delete f.source; delete f.updatedAt; delete f.effects[ix].v2stale; delete f.effects[ix].v2.effects[0].n; }
  ok("zapis: szkic niezatwierdzony, zmieniona tylko liczba, reszta pól bez zmian", nw.approved === false && nw.effects[ix].v2stale === true && nw.effects[ix].v2.effects[0].n === n1 && JSON.stringify(cz) === JSON.stringify(oc) && zapisy.length === 1, zapisy.length);
  // lista szkiców i zatwierdzenie przez człowieka
  await pg.waitForSelector('#ed5 .e5-bar button:has-text("Approve for the game")'); if (SHOT) await pg.screenshot({ path: SHOT + "/12-zatwierdz.png", fullPage: true }); ok("sam zapis szkicu nie zatwierdza; gra ma stare zasady", DB.get(k).approved === false && await pg.evaluate(k => !FLOWX.saved.has(k), k));
  await pg.reload({ waitUntil: "domcontentloaded" }); await pg.waitForSelector('#ed5 .e5-bar button:has-text("Approve for the game"):not(:disabled)', { timeout: 90000 }); await pg.evaluate(async () => { window.E5 = await (await import("/src/edytor5.js")).mount(document.getElementById("ed5"), {}); window.ENG = await E5.engine(); });
  await pg.evaluate(() => { location.hash = "#flow-edit"; }); await pg.click('#ed5 .e5-tabs button:has-text("Drafts")'); const dl = await pg.evaluate(() => [...document.querySelectorAll("#ed5 .e5-row")].map(e => e.innerText)); ok("szkic z serwera jest na liście Drafts z powodem", dl.length >= 1 && dl.every(t => /Waiting for approval/.test(t)) && dl.some(t => /Different from the card text/.test(t)), dl); if (SHOT) await pg.screenshot({ path: SHOT + "/13-szkice.png" });
  await pg.evaluate(id => { location.hash = "#flow-edit/" + id + "/review"; }, id); const AP = '#ed5 .e5-bar button:has-text("Approve for the game")'; await pg.waitForSelector(AP + ":not(:disabled)"); zapisy.length = 0; await pg.click(AP); const pyt = await pg.textContent("#ed5 .e5-sh"); await pg.click('#ed5 .e5-sh button:has-text("Cancel")'); ok("zatwierdzenie pyta i ostrzega o różnicy; Cancel nic nie zapisuje", /doesn't fully match/.test(pyt) && !zapisy.length && DB.get(k).approved === false, pyt);
  { const f = JSON.parse(JSON.stringify(DB.get(k))); DB.set(k, { ...f, rev: f.rev + 1 }); await pg.click(AP); await pg.click("#ed5 .e5-sh .e5-pri"); await pg.waitForFunction(() => /Someone changed this card/.test(document.querySelector("#ed5").textContent)); ok("cudza zmiana blokuje zatwierdzenie", !zapisy.length); DB.set(k, f); }
  await pg.click(AP); await pg.click("#ed5 .e5-sh .e5-pri"); await pg.waitForFunction(() => /Card approved/.test(document.querySelector("#ed5").textContent)); const za = DB.get(k), ze = za.effects[ix];
  ok("po zatwierdzeniu gra ma nową liczbę w klockach, a tekst karty bez zmian", za.approved === true && ze.v2stale === false && JSON.stringify(ze.nodes).includes(String(n1)) && ze.srcText === st.effects[ix].srcText && JSON.stringify(ze.sents) === JSON.stringify(st.effects[ix].sents) && zapisy.length === 1 && await pg.evaluate(([k, n]) => FLOWX.saved.has(k) && JSON.stringify(FLOWX.saved.get(k).effects.map(e => e.nodes)).includes(String(n)), [k, n1]), ze.nodes); const zatw = JSON.parse(JSON.stringify(za));
  // konflikt: ktoś zmienił kartę w międzyczasie
  const id2 = await pg.evaluate(k => E5.items().find(c => c.v && c.k !== k && c.v.effects[0].action === "heal" && c.v.effects.length === 1).id, k), k2 = id2.split("/")[0]; await go(pg, id2); await pg.click('#ed5 [data-ref="s0.d"]'); await pg.click('#ed5 [aria-label="More: amount"]'); await pg.click("#ed5 .e5-sh .e5-pri"); { const f = JSON.parse(JSON.stringify(DB.get(k2))); f.rev++; f.effects[+id2.split("/")[1]].v2.effects[0].n = 990; DB.set(k2, f); } zapisy.length = 0; await pg.click("#ed5 .e5-bar .e5-pri"); await pg.click('#ed5 .e5-bar button:has-text("Save draft")'); await pg.click("#ed5 .e5-sh .e5-pri"); await pg.waitForFunction(() => /Someone changed this card/.test(document.querySelector("#ed5").textContent)); ok("zmiana cudza nie jest nadpisana, szkic zostaje", !zapisy.length && await pg.evaluate(() => Object.keys(E5.state().ED).length === 1));
  // karty bez opisu: jeden zapis na rodzaj karty; treść trafia do walidatora serwera, jeśli jest dostępny
  const nowe = await pg.evaluate(async () => { const S = await import("/src/edytor5-silnik.js"), E = await import("/src/edytor5.js"), kd = {}; for (const c of E5.items()) if (!c.v) (kd[c.kd + (c.flow ? "+" : "")] = kd[c.kd + (c.flow ? "+" : "")] || []).push(c); const o = []; for (const [n, L] of Object.entries(kd)) for (const c of L.slice(0, 6)) { const v = E.emptyV2(c); E.addSteps(v, [["draw", { target: "own_player", n: 2 }]]); const card = CARDS.find(x => x.k === c.k); o.push([n, c.k, (await S.saveDraft(c, v, card)).st]); } return o; });
  ok(`nowy opis dla kart bez v2 (${[...new Set(nowe.map(x => x[0]))].join(", ")})`, nowe.length > 10 && nowe.every(x => x[2] === "ok"), nowe.filter(x => x[2] !== "ok"));
  if (process.env.DUMP) await fs.writeFile(process.env.DUMP, JSON.stringify([zatw, ...[...new Set([k, ...nowe.map(x => x[1])])].map(k => DB.get(k))]));
  await pg.context().close();

  // strona testowa
  zapisy.length = 0; pg = await open("/test.html"); await go(pg, id2); await pg.click('#ed5 [data-ref="s0.d"]'); await pg.click('#ed5 [aria-label="Less: amount"]'); await pg.click("#ed5 .e5-sh .e5-pri"); await pg.click("#ed5 .e5-bar .e5-pri"); await pg.waitForSelector("#ed5 .e5-cmp");
  const tx = await pg.textContent("#ed5"); ok("strona testowa: brak przycisku zapisu i jasny komunikat", /test page/.test(tx) && !/Save draft|Approve for the game/.test(tx), tx.slice(0, 300));
  const bl = await pg.evaluate(async () => { const o = []; for (const m of ["PUT", "POST", "DELETE"]) o.push((await fetch("api/card-flows/abc", { method: m, body: "{}" })).status); o.push((await fetch(new Request("api/talie/x", { method: "PUT", body: "{}" }))).status); try { const x = new XMLHttpRequest(); x.open("PUT", "api/x"); o.push("xhr"); } catch (e) { o.push(403); } return o; }); await pg.waitForTimeout(500); ok("strona testowa: 0 zapisów dochodzi do serwera", bl.every(x => x === 403) && !zapisy.length, { bl, z: zapisy.map(x => x.m + x.u) });
  for (const c of br.contexts()) for (const pg of c.pages()) { const b5 = await pg.evaluate(async () => [...(await import("/src/edytor5-pl.js")).BRAK]).catch(() => []); if (b5.length) ok("napisy bez tłumaczenia", false, b5); }
  ok("0 błędów JS", !errs.length, errs.slice(0, 5));
} catch (e) { ok("wyjątek testu", false, String(e).slice(0, 700)); } finally { await br.close(); srv.close(); }
console.log(zle ? `\n${zle} BŁĘDÓW` : "\nOK"); process.exit(zle ? 1 : 0);
