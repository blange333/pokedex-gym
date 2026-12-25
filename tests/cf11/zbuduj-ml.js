// Składa katalog "ML" dla testów cf11-* z modułów w src/js/cf11 (te same, które trafiają do strony):
// z każdego pliku bierze bloki (function(root){ ... })(typeof window ...); — bez kleju do strony (fxCompile=… itd.).
// Użycie: node tests/cf11/zbuduj-ml.js KATALOG_WYJSCIOWY   (drukuje listę plików)
const fs = require("fs"), path = require("path");
const REPO = path.resolve(__dirname, "..", "..");
const out = process.argv[2];
if (!out) { console.error("użycie: zbuduj-ml.js KATALOG"); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const src = path.join(REPO, "src/js/cf11");
let n = 0;
for (const f of fs.readdirSync(src).filter(x => x.endsWith(".js"))) {
  const L = fs.readFileSync(path.join(src, f), "utf8").split("\n");
  const mods = []; let cur = null;
  for (let i = 0; i < L.length; i++) {
    if (cur === null && /^\(function\(root\)\{/.test(L[i])) cur = [];
    if (cur) { cur.push(L[i]); if (/^\}\)\(typeof window/.test(L[i])) { mods.push(cur.join("\n") + "\n"); cur = null; } }
  }
  if (!mods.length) continue;
  const b = f.replace(/\.js$/, "").replace(/^f(?=\d)/, "");
  // f31.js zawiera dwa moduły: wspólny parser filtrów (flow-cf11-f.js) i właściwą łatkę 3.1
  const nazwy = b === "31" ? ["f", "31"] : [b];
  if (nazwy.length !== mods.length) throw new Error(f + ": " + mods.length + " modułów, oczekiwano " + nazwy.length);
  nazwy.forEach((nm, i) => { fs.writeFileSync(path.join(out, "flow-cf11-" + nm + ".js"), mods[i]); n++; });
}
fs.copyFileSync(path.join(__dirname, "adapter.js"), path.join(out, "flow-cf11-adapter.js"));
console.log("ML: " + n + " modułów + adapter w " + out);
