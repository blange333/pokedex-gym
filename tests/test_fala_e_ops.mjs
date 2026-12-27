// test_fala_e_ops.mjs – Fala E: pasywne Narzędzia (Tool) i Stadiony (Stadium) przez RUL (4F / s35 / s45).
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.env.SITE = process.env.SITE || R;
const require = createRequire(import.meta.url);
const { loadPage, ev, ready } = require("./flow-node.js");

let bad = 0, all = 0;
const T = (name, ok, info) => { all++; if (!ok) bad++; console.log(`  ${ok ? "ok  " : "BŁĄD"} ${name}${ok ? "" : "  → " + JSON.stringify(info)}`); };
const P = loadPage(process.argv[2] || path.join(R, "dist/pages-live/index.html")); await ready(P); await new Promise(r => setTimeout(r, 1500));

console.log("A. moduł CFFE i dopasowania Tool / Stadium");
const resA = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]), C=window.CFFE;
  ok("CFFE obecny", !!C && typeof C.ruleShape==="function");
  const checkCard=(name,kind,wantId)=>{
    const c=CARDS.find(x=>x.n===name && x.c==="T");
    if(!c) return ok("karta "+name, false, "brak w CARDS");
    const sh=C.ruleShape(c,kind);
    const ro=FLOWX.ruleOf(c);
    const fl=cardToFlow(c);
    const ef=fl.effects.find(e=>e.kind===kind);
    const cp=ef?fxCompile(c,fxPre(ef),"t"):null;
    ok(kind+": "+name+" ("+wantId+")", sh?.id===wantId && ro?.ok===true && cp?.ok===true, {sh:sh?.id,ro:ro?.ok,cp:cp?.ok,why:cp?.why});
  };
  checkCard("Hero's Cape","tool","hp-flat");
  checkCard("Cynthia's Power Weight","tool","hp-owner");
  checkCard("Binding Mochi","tool","dmg-poison");
  checkCard("Brave Bangle","tool","dmg-norb-ex");
  checkCard("Counter Gain","tool","cost-prz");
  checkCard("Hop's Choice Band","tool","cost-dmg-owner");
  checkCard("Air Balloon","tool","ret-less");
  checkCard("Sacred Charm","tool","red-abil");
  checkCard("Gravity Mountain","stadium","hp-stage2");
  checkCard("Postwick","stadium","dmg-owner");
  checkCard("Nighttime Mine","stadium","cost-tera");
  checkCard("Full Metal Lab","stadium","red-type");
  checkCard("Granite Cave","stadium","red-owner");
  checkCard("N's Castle","stadium","ret0-owner");
  checkCard("Jamming Tower","stadium","cant-tools");
  checkCard("Festival Grounds","stadium","cant-status-en");
  checkCard("Battle Cage","stadium","prev-bench-cnt");
  checkCard("Neutralization Zone","stadium","prev-norb-exv");
  ok("nieznany tool = null", C.ruleShape({c:"T",sub:"Tool",n:"X",e:"Do something strange."},"tool")===null);
  ok("nieznany stadium = null", C.ruleShape({c:"T",sub:"Stadium",n:"X",e:"Do something strange."},"stadium")===null);
  return W; })())`));
for (const [n, c, d] of resA) T(n, c, d);

console.log("B. pokrycie kompilacji i 0 regresji");
const resB = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]);
  const cards=CARDS.filter(c=>c.c==="P"||c.c==="T");
  const scan=(off)=>{ window.CFFE.off=off; let okE=0, totE=0; const map=new Map();
    for(const c of cards){ const fl=cardToFlow(c); for(const e of fl.effects){ totE++; const r=fxCompile(c,fxPre(e),"t"); if(r.ok) okE++; map.set(c.k+"|"+e.kind+"|"+e.name,r.ok); } }
    window.CFFE.off=false; return {okE,totE,map}; };
  const b=scan(true), a=scan(false);
  let lost=0, gained=0;
  for(const [k,v] of b.map){ if(v&&!a.map.get(k)) lost++; if(!v&&a.map.get(k)) gained++; }
  ok("0 utraconych efektów względem bazy", lost===0, {lost,before:b.okE,after:a.okE});
  ok("zysk efektów Fali E >= 18", gained>=18, {gained,before:b.okE,after:a.okE,tot:a.totE});
  return W; })())`));
for (const [n, c, d] of resB) T(n, c, d);

console.log(`\ntest_fala_e_ops: ${all - bad}/${all} OK${bad ? ` (${bad} BŁĘDÓW)` : ""}`);
process.exit(bad ? 1 : 0);
