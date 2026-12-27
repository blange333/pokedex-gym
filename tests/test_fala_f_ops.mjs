// test_fala_f_ops.mjs – Fala F: most pasywnych zdolności do RUL, switch_gust, self_energy_ge, counters.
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

console.log("A. moduł CFFF i rozpoznawanie kształtów");
const resA = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]), C=window.CFFF;
  ok("CFFF obecny", !!C && typeof C.makeRuntime==="function");
  ok("gust: pick=opp", C.gustShape({pick:"opp"},"attack")?.k==="oppPick");
  ok("gust: target=opp_bench:1", C.gustShape({target:"opp_bench:1"},"attack")?.k==="mePick");
  ok("cond: self_energy_ge", C.condShape({cat:"if",op:"self_energy_ge",params:{n:2,t:"G"}})?.k==="selfE");
  ok("cond: inPlayE {D}", C.condShape({cat:"if",op:"cond",params:{text:"you have at least 3 {D} Energy in play"}})?.pt==="D");
  ok("cnt: opp_any:1", C.cntShape({n:1,target:"opp_any:1"},"attack")?.who==="opp");
  ok("cnt: ability all both", C.cntShape({n:6,slots:{verb:"counters",target:{zone:"mon",owner:"both",n:99,filt:{kind:"pokemon",ability:"any"}}}},"attack")?.abil===true);
  ok("newdmg: new_active", C.newActDmgShape({n:40,target:"the new Active Pokémon"},"attack")?.n===40);
  const chk=(k,effNm)=>{ const c=CARDS.find(x=>x.k===k); if(!c) return ok("karta "+k,false,"brak"); const fl=cardToFlow(c); const e=fl.effects.find(x=>x.name===effNm); const r=e?fxCompile(c,fxPre(e),"t"):null; ok("kompiluje "+c.n+" / "+effNm, !!r?.ok, {why:r?.why}); };
  chk("ab832785c2","Frozen Wood");
  chk("6bad841b64","Darkfall");
  chk("dbafc6e7eb","Push Down");
  chk("90987884bf","Drag Off");
  chk("877c5edcda","Sneaky Placement");
  chk("5af7e5326c","Law of the Underworld");
  return W; })())`));
for (const [n, c, d] of resA) T(n, c, d);

console.log("B. runtime (cond, gust, counters, newdmg)");
const resB = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]), C=window.CFFF;
  const mkMon=(name,hp,e=[],ab=[])=>({c:{c:"P",n:name,hp,_prizes:1,ab},att:e.map(x=>({c:"E",_etype:x})),e:e.slice(),dmg:0});
  const kos=[], cleared=[];
  const env={all:p=>[...(p.act?[p.act]:[]),...p.bench],hp:f=>f.c.hp,rocky:d=>!!d._rocky,clearSt:f=>cleared.push(f.c.n),lsEnd:()=>{},
    humIdx:()=>-1,ask:(p,t,o,mn,mx,th)=>th(o.slice(0,1)),ko:(p,o,f)=>kos.push(f.c.n),cntGate:(ctx,d)=>!!d._gate,dmgActive:(ctx,n)=>n,
    log:()=>{},nm:c=>c.n,symt:{G:"Grass",D:"Darkness"}};
  const rt=C.makeRuntime(env);
  const p={i:0,act:mkMon("Me",100,["Grass","Grass"]),bench:[mkMon("B",100,["Darkness","Darkness","Darkness"])]};
  const o={i:1,act:mkMon("OppA",100,[],[{n:"Ab"}]),bench:[mkMon("OppB",60)]};
  ok("cond selfE true", rt.cond({p,o,f:p.act},{k:"selfE",n:2,pt:"G"})===true);
  ok("cond selfE false", rt.cond({p,o,f:p.act},{k:"selfE",n:3,pt:"G"})===false);
  ok("cond inPlayE true", rt.cond({p,o,f:p.act},{k:"inPlayE",n:3,pt:"D"})===true);
  rt.OPS.ff_gust({p,o,f:p.act,kind:"attack",name:"Drag Off",hum:false},{ff:{k:"mePick"}},()=>{});
  ok("gust mePick zamienia Aktywnego", o.act.c.n==="OppB" && o.bench[0].c.n==="OppA" && cleared.includes("OppA"), {act:o.act.c.n,cl:cleared});
  rt.OPS.ff_newdmg({p,o,f:p.act,kind:"attack",name:"Drag Off",hum:false},{ff:{n:40}},()=>{});
  ok("newdmg zadaje 40 nowemu Aktywnemu", o.act.dmg===40, o.act.dmg);
  rt.OPS.ff_cnt({p,o,f:p.act,kind:"attack",name:"Law",hum:false},{ff:{n:6,who:"both",pos:"any",all:true,abil:true}},()=>{});
  ok("cnt ability all trafia tylko z Ab", o.bench[0].dmg===60 && o.act.dmg===40 && p.act.dmg===0, [o.bench[0].dmg,o.act.dmg,p.act.dmg]);
  rt.OPS.ff_cnt({p,o,f:p.act,kind:"attack",name:"Sneaky",hum:false},{ff:{n:2,who:"opp",pos:"any",all:false,abil:false}},()=>{});
  ok("cnt opp_any:1 dobija OppB (KO)", kos.includes("OppB"), kos);
  return W; })())`));
for (const [n, c, d] of resB) T(n, c, d);

console.log("C. pokrycie kompilacji i 0 regresji");
const resC = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]);
  const cards=CARDS.filter(c=>c.c==="P"||c.c==="T");
  const scan=(off)=>{ window.CFFF.off=off; let okE=0, totE=0; const map=new Map();
    for(const c of cards){ const fl=cardToFlow(c); for(const e of fl.effects){ totE++; const r=fxCompile(c,fxPre(e),"t"); if(r.ok) okE++; map.set(c.k+"|"+e.kind+"|"+e.name,r.ok); } }
    window.CFFF.off=false; return {okE,totE,map}; };
  const b=scan(true), a=scan(false);
  let lost=0, gained=0;
  for(const [k,v] of b.map){ if(v&&!a.map.get(k)) lost++; if(!v&&a.map.get(k)) gained++; }
  ok("0 utraconych efektów względem bazy", lost===0, {lost,before:b.okE,after:a.okE});
  ok("zysk efektów Fali F >= 60", gained>=60, {gained,before:b.okE,after:a.okE,tot:a.totE});
  return W; })())`));
for (const [n, c, d] of resC) T(n, c, d);

console.log(`\ntest_fala_f_ops: ${all - bad}/${all} OK${bad ? ` (${bad} BŁĘDÓW)` : ""}`);
process.exit(bad ? 1 : 0);
