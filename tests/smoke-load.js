// smoke-load.js – każdy zbudowany cel wstaje w node (vm) do READY i ma kartę/efekt CardFlow jak oczekiwano.
// SITE=korzeń repo node tests/smoke-load.js   (po build.py --target all)
const path = require("path"), fs = require("fs");
process.env.SITE = process.env.SITE || path.resolve(__dirname, "..");
const { loadPage, ev, ready } = require("./flow-node.js");
const CELE = ["pages-live", "homelab-live", "pages", "homelab", "pages-cf11"];
(async () => {
  let bad = 0, n0 = null;
  for (const cel of CELE) {
    const f = path.join(__dirname, "..", "dist", cel, "index.html");
    try {
      if (!fs.existsSync(f)) throw new Error("brak " + f);
      const P = loadPage(f); await ready(P);
      const n = ev(P, "CARDS.length"), hasFlow = ev(P, "typeof FLOWX!=='undefined'&&typeof cardToFlow==='function'");
      if (!(n > 1000)) throw new Error("CARDS.length=" + n);
      if (n0 === null) n0 = n; else if (n !== n0) throw new Error(`CARDS.length ${n} != ${n0}`);
      if (!hasFlow) throw new Error("brak FLOWX/cardToFlow");
      if (!ev(P, "typeof FLOWX.compile==='function'")) throw new Error("brak FLOWX.compile");
      console.log(`  ok  ${cel}: READY, kart=${n}, FLOWX.compile`);
    } catch (e) { bad++; console.log(`  BŁĄD ${cel}: ${String(e.message || e).slice(0, 300)}`); }
  }
  console.log(bad ? `smoke-load: ${bad} błędów` : "smoke-load: OK");
  process.exit(bad ? 1 : 0);
})();
