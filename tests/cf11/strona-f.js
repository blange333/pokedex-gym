// Dokleja do strony (po największym <script>) zapisane i zatwierdzone przepływy kart (flows-serwer.json), jak robił to zbuduj.py ("-f.html").
// Użycie: node strona-f.js STRONA.html WYJSCIE.html
const fs = require("fs"), path = require("path");
const [, , inp, outp] = process.argv;
const WYLACZ = (process.env.WYLACZ || "").split(",").filter(Boolean);   // nazwy kart, których przepływu nie wstawiać (zob. zgodnosc.sh)
const html = fs.readFileSync(inp, "utf8");
const F = JSON.parse(fs.readFileSync(path.join(__dirname, "flows-serwer.json"), "utf8")).filter(d => d.approved === true && !WYLACZ.includes(d.cardName));
const m = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].sort((a, b) => b[1].length - a[1].length)[0];
const end = m.index + 8 + m[1].length;
const kod = "\n;(()=>{ for(const d of " + JSON.stringify(F).replace(/<\//g, "<\\/") +
  "){ try{ window.FG.migrate(d); if(window.CF11UI&&window.CF11UI.regFlow) window.CF11UI.regFlow(d); }catch(e){} FLOWX.saved.set(d.cardKey,d); globalThis.__FLN=[FLOWX.saved.size,[]]; } })();\n";
fs.writeFileSync(outp, html.slice(0, end) + kod + html.slice(end));
console.log("strona z " + F.length + " przepływami: " + outp);
