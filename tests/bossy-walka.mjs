// Karty bossów w prawdziwej walce, zapowiedź w Sali i rada o talii startowej. Użycie: PW_DIR=… node tests/bossy-walka.mjs [strona.html] [katalog zrzutów]
import http from "node:http"; import fs from "node:fs/promises"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), HTML = process.argv[2] || path.join(R, "index.html"), ZR = process.argv[3];
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.join(process.env.HOME, "lab/gym-testy"), "x.js"))("playwright");
const srv = http.createServer(async (q, s) => { const u = decodeURIComponent(q.url.split("?")[0]).slice(1) || "index.html"; try { const b = await fs.readFile(u === "index.html" ? HTML : path.join(R, path.normalize("/" + u))); s.writeHead(200, { "content-type": u.endsWith(".html") ? "text/html; charset=utf-8" : u.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); s.end(b); } catch { s.writeHead(404).end(); } });
await new Promise(r => srv.listen(0, "127.0.0.1", r)); const br = await chromium.launch({ args: ["--no-sandbox"] }); let zle = 0; const ok = (n, c, d = "") => { console.log((c ? "OK   " : "BŁĄD ") + n + (c ? "" : "  → " + JSON.stringify(d))); if (!c) zle++; };
async function nowa(w, h, ls = {}) { const cx = await br.newContext({ viewport: { width: w, height: h } }); await cx.addInitScript(ls => { localStorage.setItem("ptcg-kod-pytany", "1"); localStorage.setItem("ptcg-ba-done", "1"); for (const k in ls) localStorage.setItem(k, ls[k]); }, ls); const pg = await cx.newPage(); pg.er = []; pg.on("pageerror", e => pg.er.push(String(e).slice(0, 200))); await pg.route(/^https:/, r => r.abort());
  await pg.goto(`http://127.0.0.1:${srv.address().port}/#gym/camp`); await pg.waitForFunction(() => typeof READY !== "undefined" && READY === true && CAMP.data && document.querySelector(".camp-league-card"), null, { timeout: 60000 }); return pg; }
const wszystkie = (pg, diff) => pg.evaluate(d => { GP.coinMute = true; window.gymSave = () => {}; CAMP.diff = d; CAMP.save.done = {}; for (const g of CAMP.data.gyms.concat(campLigi())) for (const s of g.steps) CAMP.save.done[campKey(s.id)] = true; }, diff);
const zrzut = (pg, n) => ZR ? pg.screenshot({ path: path.join(ZR, n + ".png") }) : null;

{ const D = JSON.parse(await fs.readFile(path.join(R, "data/boss-cards.json"), "utf8")), brak = []; for (const f of [...D.cards.flatMap(c => [c.art, c.artPro]), ...D.stadiums.flatMap(x => [x.art, x.artPro]), ...D.aces.map(x => x.art)]) await fs.access(path.join(R, f)).catch(() => brak.push(f)); ok("wszystkie obrazy kart są w repo", !brak.length, brak); }
let pg = await nowa(1280, 800);
for (const diff of ["junior", "pro"]) { await wszystkie(pg, diff);
  for (const id of ["fire-3", "league-3", "johto-3", "fire-1"]) {
    const o = await pg.evaluate(async id => { const g = CAMP.data.gyms.concat(campLigi()).find(g => g.steps.some(s => s.id === id)); await campStartStep(g.id, g.steps.findIndex(s => s.id === id)); const G = GP.G, p = G.P[1], pole = [p.act, ...p.bench].filter(Boolean).flatMap(f => [f.c, ...(f.under || []), ...(f.att || [])]), all = [...p.hand, ...p.deck, ...p.prizes, ...(p.disc || []), ...pole].filter(Boolean), b = all.filter(c => c.boss && c.c === "P"); return { krok: GP.camp.step.id, n: all.length, b: b.map(c => c.k), start: b.some(c => p.hand.some(x => x.k === c.k) || pole.some(x => x.k === c.k)), ace: all.filter(c => c.ace && c.boss).map(c => c.k).join(), art: b.map(c => PRINTS[c.k].art).join(), wBazie: CARDS.some(c => /^boss-/.test(c.k)) }; }, id);
    ok(`${diff} ${id}: 60 kart, ${id === "fire-1" ? "bez karty bossa" : "karta bossa na starcie"}`, o.krok === id && o.n === 60 && !o.wBazie && (id === "fire-1" ? !o.b.length : o.b.join() === `boss-${id}-${diff}` && o.ace === (diff === "pro" ? "boss-ace-" + id : "") && o.start && o.art === `img/boss/${id}${diff === "pro" ? "-pro" : ""}.webp`), o);
    if (id === "fire-3" && diff === "junior") await zrzut(pg, "walka");
    await pg.evaluate(() => { campBackToMap(); renderGym(); });
  } }
ok("walki bez błędów JS", !pg.er.length, pg.er); await pg.context().close();

const sala = (pg, id) => pg.evaluate(async id => { CAMP.view = id; renderGym(); for (let i = 0; i < 100 && !document.querySelector(".camp-bossb"); i++) await new Promise(r => setTimeout(r, 50)); CAMP.deck = [...document.querySelectorAll("#campDeckSel option")].map(o => o.value).find(v => /^ba24-/.test(v)) || CAMP.deck; renderGym(); return { chip: document.querySelectorAll(".camp-bossb").length, rada: document.querySelectorAll(".camp-rada").length, deck: CAMP.deck, szer: document.documentElement.scrollWidth - innerWidth }; }, id);
for (const [n, w, h, ls] of [["telefon", 360, 740, {}], ["ciemny", 360, 740, { __ciemny: "1" }], ["retro", 360, 740, { __retro: "1" }], ["komputer", 1280, 800, {}]]) {
  pg = await nowa(w, h); await wszystkie(pg, "junior"); await pg.evaluate(x => { const e = document.documentElement; if (x.__ciemny) e.dataset.theme = "dark"; if (x.__retro) e.dataset.skin = "gb"; }, ls);
  const o = await sala(pg, "fire"); ok(n + ": Sala Żaru pokazuje kartę i stadion bossa", o.chip === 2 && o.szer <= 0, o);
  await pg.locator(".camp-bossb").first().scrollIntoViewIfNeeded(); await zrzut(pg, n + "-sala"); await pg.locator(".camp-bossb").first().click(); await pg.waitForSelector(".gb-zoom.pinned .camp-bossop");
  const z = await pg.evaluate(() => { const z = document.querySelector(".gb-zoom"), r = z.getBoundingClientRect(); return { t: z.innerText, pelny: !!z.querySelector("[data-gbzfull],[data-gbzflag]"), wOknie: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 }; });
  ok(n + ": powiększenie ma angielską nazwę, polski opis i liczby z Juniora", /Blaine's Magmar/.test(z.t) && /220/.test(z.t) && !/260/.test(z.t) && /Zdolność/.test(z.t) && /Aktywny Pokémon rywala/.test(z.t) && !z.pelny && z.wOknie, z); await pg.waitForTimeout(300); await zrzut(pg, n + "-karta");
  await pg.locator(".gb-zx").click(); ok(n + ": bez błędów JS", !pg.er.length, pg.er); await pg.context().close(); }

pg = await nowa(360, 740); // rada: talia startowa dopiero od 4. Sali
const rada = (ile, id) => pg.evaluate(([ile, id]) => { CAMP.diff = "junior"; CAMP.save.done = {}; CAMP.data.gyms.slice(0, ile).forEach(g => g.steps.forEach(s => CAMP.save.done[campKey(s.id)] = true)); CAMP.view = id; const d = CAMP.deck; renderGym(); return [document.querySelectorAll(".camp-rada").length, d]; }, [ile, id]);
const start = await pg.evaluate(() => { const o = [...document.querySelectorAll("#campDeckSel option")].map(x => x.value); return { s: o.find(v => /^ba24-/.test(v)), i: o.find(v => v && !/^ba24-/.test(v)) }; });
await pg.evaluate(d => { CAMP.deck = d; }, start.s); const g4 = await pg.evaluate(() => CAMP.data.gyms[3].id);
ok("rada: na początku jej nie ma", (await rada(0, null))[0] === 0, start); ok("rada: jest w 4. Sali", (await rada(3, g4))[0] === 1, start);
await pg.evaluate(d => { CAMP.deck = d; }, start.i); ok("rada: znika po zmianie talii", !!start.i && (await rada(3, g4))[0] === 0, start); ok("rada bez błędów JS", !pg.er.length, pg.er);
console.log(zle ? `bossy-walka: BŁĘDY ${zle}` : "bossy-walka: OK"); await br.close(); srv.close(); process.exit(zle ? 1 : 0);
