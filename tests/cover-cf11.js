// cover-cf11.js – pokrycie kompilacji CardFlow (tests/cf11-cover.js, wersja z narzędzi ML) między celami.
//  1) homelab-live vs pages-live: strona publiczna ma ten sam silnik kart co serwer domowy (0 różnic, kod 0 z cf11-cover).
//  2) homelab vs pages, pages-cf11 vs pages: silnik CF11 może tylko DODAWAĆ pokrycie – żaden efekt ok w bazie nie może
//     przestać być ok, liczba okPo >= okPrzed, ten sam zbiór kart. (cf11-cover sam kończy się kodem 1 przy każdej różnicy, a ta jest zamierzona.)
// SITE=korzeń repo node tests/cover-cf11.js   (po build.py --target all)
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const R = path.resolve(__dirname, ".."), cover = path.join(__dirname, "cf11-cover.js");
const dist = c => path.join(R, "dist", c, "index.html");
const odwroc = process.env.COVER_ODWROC === "1";   // tylko do wykazania, że kontrola łapie regresję (staging <-> baza)
function run(stg, base) {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cover-")), "o.json");
  const r = cp.spawnSync(process.execPath, [cover, dist(odwroc ? base : stg), dist(odwroc ? stg : base), out], { env: { ...process.env, SITE: R }, encoding: "utf8" });
  if (r.status === 2 || !fs.existsSync(out)) throw new Error(`cf11-cover ${stg}/${base}: ${(r.stderr || r.stdout || "").slice(0, 300)}`);
  return { rc: r.status, j: JSON.parse(fs.readFileSync(out, "utf8")) };
}
let bad = 0;
const T = (nazwa, ok, info) => { if (!ok) bad++; console.log(`  ${ok ? "ok  " : "BŁĄD"} ${nazwa}${ok ? "" : "  → " + info}`); };
try {
  { const { rc, j } = run("homelab-live", "pages-live");
    T("homelab-live == pages-live (0 różnic w kompilacji)", rc === 0 && j.efektow > 3000 && j.roznice === 0 && j.cardToFlowRozne === 0, `rc=${rc} efektow=${j.efektow} roznice=${j.roznice}`); }
  for (const [stg, base] of [["homelab", "pages"], ["pages-cf11", "pages"]]) {
    const { j } = run(stg, base);
    const regr = (j.wszystkieRoznice || []).filter(d => (odwroc ? d.staging.ok && !d.prod.ok : d.prod.ok && !d.staging.ok));
    T(`${stg} vs ${base}: brak regresji pokrycia (efektow=${j.efektow}, ok ${j.okPrzed}->${j.okPo}, różnic=${j.roznice})`,
      j.efektow > 3000 && j.okPo >= j.okPrzed && regr.length === 0 && j.kartyRozneZbiory === 0,
      `regresji=${regr.length} (np. ${regr.slice(0, 2).map(d => d.n + "/" + d.eff).join(", ")}) okPrzed=${j.okPrzed} okPo=${j.okPo} zbiory=${j.kartyRozneZbiory}`);
  }
} catch (e) { bad++; console.log("  BŁĄD " + String(e.message || e).slice(0, 400)); }
console.log(bad ? `cover-cf11: ${bad} błędów` : "cover-cf11: OK");
process.exit(bad ? 1 : 0);
