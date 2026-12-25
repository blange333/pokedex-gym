// Stany Specjalne w Gym: trucizna, oparzenie, sen i dezorientacja mają własny efekt i osobną chwilę (nie razem z atakiem).
// Użycie: PW_DIR=… node tests/stany-fx.mjs [strona.html] [katalog zrzutów]
import http from "node:http"; import fs from "node:fs/promises"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), HTML = process.argv[2] || path.join(R, "index.html"), ZR = process.argv[3];
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.join(process.env.HOME, "lab/gym-testy"), "x.js"))("playwright");
const srv = http.createServer(async (q, s) => { const u = decodeURIComponent(q.url.split("?")[0]).slice(1) || "index.html"; try { const b = await fs.readFile(u === "index.html" ? HTML : path.join(R, path.normalize("/" + u))); s.writeHead(200, { "content-type": u.endsWith(".html") ? "text/html; charset=utf-8" : u.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); s.end(b); } catch { s.writeHead(404).end(); } });
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const br = await chromium.launch({ args: ["--no-sandbox"] }); let zle = 0; const ok = (n, c, d = "") => { console.log((c ? "OK   " : "BŁĄD ") + n + (c ? "" : "  → " + JSON.stringify(d))); if (!c) zle++; };
async function gra({ speed = 1, skin = "", red = false, w = 360, h = 740 } = {}) {
  const cx = await br.newContext({ viewport: { width: w, height: h }, reducedMotion: red ? "reduce" : "no-preference" });
  await cx.addInitScript(([s, k]) => { localStorage.setItem("ptcg-skin", k); localStorage.setItem("ptcg-ba-done", "1"); localStorage.setItem("gymSpeed", String(s)); localStorage.setItem("ptcg-kod-pytany", "1"); }, [speed, skin]);
  const pg = await cx.newPage(); pg.err = []; pg.on("pageerror", e => pg.err.push(String(e).slice(0, 200))); await pg.route(/^https:/, r => r.abort());
  await pg.goto(`http://127.0.0.1:${srv.address().port}/`); await pg.waitForFunction(() => typeof READY !== "undefined" && READY === true, null, { timeout: 60000 });
  await pg.evaluate(async () => { location.hash = "#gym/play"; await new Promise(r => setTimeout(r, 400)); GP.who = "bot"; GP.lvl = "latwy"; GP.me = "td1"; GP.opp = "td5"; window.gymSave = () => {};
    window.OSC = []; const zap = (k, x) => OSC.push({ t: Math.round(performance.now()), k, x });
    const l0 = gbLunge, d0 = gbDmgPop, s0 = gbStFx, c0 = gbCoinPlay; gbLunge = (s, r) => { zap("atak", s); return l0(s, r); }; gbDmgPop = (x, r, st) => { zap("liczba", [x.k, x.dd, st || ""]); return d0(x, r, st); }; gbStFx = (k, m) => { const ms = s0(k, m); zap("stan", [k, m, ms]); return ms; }; gbCoinPlay = async c => { if (c && c.length) zap("moneta", c.map(x => [x.why, x.h, x.who])); return c0(c); };
    const mr = Math.random; let k = 0; Math.random = () => { k++; return k === 1 ? 0.5 : mr(); }; GP.coinMute = true; try { gpStart(); } finally { Math.random = mr; }
    const g = GP.G; if (GP.setup) { let n = 0; if (!g.pend) g.setupSide(g.P[0]); while (g.pend && n++ < 10) g.choose(n === 1 || g.pend.min > 0 ? [0] : []); if (GP.setup) gpAfterSetup(); } });
  await cisza(pg); await pg.evaluate(() => { [0, 1].forEach(i => { const f = GP.G.P[i].act; f.c = { ...f.c, hp: 330 }; }); if (GP.G.T === 1) gpAct(GP.G.legal().find(x => x.k === "end").id); }); // w 1. turze nie wolno atakować
  await pg.waitForTimeout(400); await cisza(pg); await pg.evaluate(() => { GP.coinMute = false; }); return pg; }
const spokoj = pg => pg.waitForFunction(() => { const G = GP.G; return G && (G.over || (G.cur === 0 && !GP.busy && !GP.cbusy && !G.pend && !GP.frame && G.legal().some(x => x.k === "end"))); }, null, { timeout: 90000, polling: 100 });
// koniec tury bota → 250 ms → początek tury gracza: dwa sprawdzenia, żeby nie zagrać w tej przerwie
const cisza = async pg => { await spokoj(pg); await pg.waitForTimeout(450); await spokoj(pg); };
// atak gracza za 30 (podstawiony, zwykłe obrażenia); stany nadane wprost
const przygotuj = (pg, st) => pg.evaluate(st => { const G = GP.G; OSC.length = 0; [0, 1].forEach(i => { const f = G.P[i].act; f.dmg = 0; f.c = { ...f.c, hp: 330, ab: [], _sup: "", _atks: [parseAtk({ n: "Cios", cost: [], d: "30", e: "" })] }; f.st = { sp: null, poison: false, burn: false, parT: -1, ...(st[i] || {}) }; }); GP.noFx = true; renderGym(); GP.noFx = false; }, st);
const atak = pg => pg.evaluate(() => { const a = GP.G.legal().find(x => x.k === "attack"); if (!a) return false; gpAct(a.id); return true; });
const koniec = pg => pg.evaluate(() => gpAct(GP.G.legal().find(x => x.k === "end").id));
const czekaj = (pg, f, a) => pg.waitForFunction(f, a, { timeout: 30000, polling: 30 }); const os = pg => pg.evaluate(() => OSC.slice()); const poz = (L, f) => L.findIndex(f);
const zrzut = async (pg, n) => { if (ZR) await pg.screenshot({ path: path.join(ZR, n + ".png") }); };
for (const o of [{ n: "szybko 360" }, { n: "wolno", speed: 2 }, { n: "bez animacji tury", speed: 0 }, { n: "Retro", skin: "gb" }, { n: "ograniczony ruch", red: true }, { n: "komputer", w: 1280, h: 800 }].filter((o, i) => !process.env.CI || i % 2 === 0 || o.skin)) { // w CI bez powtórek tempa
  const pg = await gra(o); const N = o.n + ": ";
  try {
    await przygotuj(pg, { 1: { poison: true, burn: true } }); const byl = await atak(pg); ok(N + "atak dostępny", byl); if (!byl) continue;
    await czekaj(pg, () => OSC.some(x => x.k === "stan" && x.x[0] === "poison" && x.x[2])); await pg.waitForTimeout(330); await zrzut(pg, "trucizna-" + o.n.replace(/ /g, "_"));
    await czekaj(pg, () => OSC.some(x => x.k === "stan" && x.x[0] === "burn" && x.x[2])); await pg.waitForTimeout(330); await zrzut(pg, "oparzenie-" + o.n.replace(/ /g, "_"));
    await czekaj(pg, () => OSC.some(x => x.k === "moneta" && x.x[0][0] === "oparzenie")); let L = await os(pg);
    const A = poz(L, x => x.k === "liczba" && x.x[2] === "" && x.x[1] > 0), P = poz(L, x => x.k === "liczba" && x.x[2] === "poison"), B = poz(L, x => x.k === "liczba" && x.x[2] === "burn"), M = poz(L, x => x.k === "moneta" && x.x[0][0] === "oparzenie");
    ok(N + "kolejność: atak → trucizna → oparzenie → moneta", A >= 0 && A < P && P < B && B < M, L); ok(N + "liczby 10 i 20", L[P]?.x[1] === 10 && L[B]?.x[1] === 20, L);
    ok(N + "odstęp atak–trucizna i trucizna–oparzenie ≥ 0,5 s", L[P]?.t - L[A]?.t >= 500 && L[B]?.t - L[P]?.t >= 500, L.map(x => [x.t - L[0].t, x.k]));
    ok(N + "ruch zablokowany w trakcie", await pg.evaluate(() => GP.busy === true)); await cisza(pg); ok(N + "gra idzie dalej", await pg.evaluate(() => !GP.frame && GP.logN == null && !GP.busy));
    if (o.n === "Retro" || o.n === "szybko 360") {
      await przygotuj(pg, { 1: { sp: "asleep" } }); await koniec(pg); await czekaj(pg, () => OSC.some(x => x.k === "stan" && x.x[0] === "asleep")); await pg.waitForTimeout(400); await zrzut(pg, "sen-" + o.n.replace(/ /g, "_"));
      await czekaj(pg, () => OSC.some(x => x.k === "stan" && /still|wake/.test(x.x[0]))); L = await os(pg); const m = L.find(x => x.k === "moneta"), k = L.filter(x => x.k === "stan").map(x => x.x[0]);
      ok(N + "sen: Zzz → moneta → " + k[1], m && m.x[0][0] === "sen" && k[0] === "asleep" && k[1] === (m.x[0][1] ? "wake" : "still"), L); ok(N + "sen: to rzut rywala", m && m.x[0][2] === 1, m); await cisza(pg);
      let orzel = false, reszka = false; for (let i = 0; i < 12 && !(orzel && reszka); i++) {
        await przygotuj(pg, { 0: { sp: "confused" } }); if (!(await atak(pg))) break; await czekaj(pg, () => OSC.some(x => x.k === "stan" && x.x[0] === "confused")); if (!i) { await pg.waitForTimeout(350); await zrzut(pg, "dezorientacja-" + o.n.replace(/ /g, "_")); }
        await czekaj(pg, () => OSC.some(x => x.k === "liczba")); L = await os(pg); const c = L.find(x => x.k === "moneta"), at = L.some(x => x.k === "atak" && x.x === 0), S = L.find(x => x.k === "liczba"), h = c?.x[0][1];
        if (h && !orzel) { orzel = true; ok(N + "dezorientacja, orzeł: efekt → moneta → atak", poz(L, x => x.k === "stan") < L.indexOf(c) && at && S.x[0] === "1:-1", L); }
        if (h === false && !reszka) { reszka = true; ok(N + "dezorientacja, reszka: bez wypadu, 30 dla siebie", !at && S.x[0] === "0:-1" && S.x[1] === 30 && S.x[2] === "selfhit", L); await zrzut(pg, "siebie-" + o.n.replace(/ /g, "_")); }
        await cisza(pg); }
      ok(N + "dezorientacja: sprawdzone oba wyniki", orzel && reszka, [orzel, reszka]);
      await przygotuj(pg, { 1: { poison: true } }); await pg.evaluate(() => { const f = GP.G.P[1].act; f.dmg = f.c.hp - 10; GP.noFx = true; renderGym(); GP.noFx = false; }); const t0 = await pg.evaluate(() => GP.G.P[0].taken); await koniec(pg); await czekaj(pg, () => OSC.some(x => x.k === "stan" && x.x[0] === "poison")); await cisza(pg);
      ok(N + "nokaut od trucizny: nagroda i dalsza gra", await pg.evaluate(t => GP.G.over || GP.G.P[0].taken > t, t0)); }
  } catch (e) { ok(N + "bez wyjątku", false, [String(e).slice(0, 300), await os(pg)]); }
  ok(N + "0 błędów JS", !pg.err.length, pg.err); await pg.context().close(); }
console.log(zle ? `stany-fx: BŁĘDY ${zle}` : "stany-fx: OK"); await br.close(); srv.close(); process.exit(zle ? 1 : 0);
