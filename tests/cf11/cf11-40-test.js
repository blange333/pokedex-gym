// cf11-40-test.js – CardFlow Fala 4.0: kompilacja silnika + równoważność stary tor ≡ flow (człowiek, bot).
// node cf11-40-test.js STRONA36 [A|B|D] [id,id,…]    (SITE, ML jak w cf11-35-test.js; LEGAL=1)
const path=require("path"), fs=require("fs"); process.env.LEGAL="1";
const ML=process.env.ML||path.join(__dirname,"..");
const AD=require(path.join(ML,"flow-cf11-adapter.js")), EQ=require("./flow-eq-40.js");
const out=[]; const T=(id,name,cond,extra)=>{ out.push({id,name,ok:!!cond}); console.log((cond?"  ok  ":"  BŁĄD ")+id+" "+name+(cond?"":"  → "+String(extra===undefined?"":extra).slice(0,300))); };
const WP=JSON.parse(fs.readFileSync(path.join(__dirname,"cf11-40-wpisy.json"),"utf8")), byId=new Map(WP.map(e=>[e.id,e]));
const CFG=JSON.parse(fs.readFileSync(path.join(__dirname,"cf11-40-cfg.json"),"utf8"));   /* {fused:{id:{fx,sn,mv,seedy,noflowBot}}, fall:[ids]} */
const [,,strona,grupa0,sel]=process.argv; const grupa=grupa0||"wszystkie"; const on=g=>grupa==="wszystkie"||grupa===g;
const FUSED=Object.fromEntries(Object.entries(CFG.fused).filter(([k])=>!sel||sel.split(",").includes(k)));
const CARDS=JSON.parse(fs.readFileSync(path.join(process.env.SITE||path.resolve(__dirname,"..",".."),"data","cards.json"),"utf8")).cards, byK=new Map(CARDS.map(c=>[c.k,c]));
(async()=>{
const {loadPage,ev,ready}=require("./flow-node.js"); const P=loadPage(strona); await ready(P);
const comp=(id)=>{ const e=byId.get(id), v2=JSON.parse(JSON.stringify(e.v2)), r=AD.fromV2(v2,byK.get(e.key)||null,{name:e.name,sentences:v2.sentences}); const eff=r&&r.effect; if(!eff) return "brak efektu"; eff.kind=e.kind; eff.name=e.name; P.__eff=JSON.stringify(eff); P.__k=e.key;
  return ev(P,"(()=>{const c=CARDS.find(x=>x.k===__k);const eff=JSON.parse(__eff);const q=FLOWX.compile(c,eff,'zapisany');return q.ok?'OK':'NIE '+q.why})()"); };
/* ZNANE WYJĄTKI (jawnie): S120 Sinistcha – blok counters_v11 niezaimplementowany w silniku (kompilator odrzuca, efekt zostaje na starym torze: used=0). Test przypina ten stan (stary ≡ flow, flow nieużywany); po wdrożeniu bloku pęknie i wyjątek trzeba zdjąć. */
const ZNANE_A=new Set(["S120"]), ZNANE=new Set(["czlowiek-S120","bot-S120"]);
if(on("A")) for(const id of Object.keys(FUSED)){ const r=comp(id); if(ZNANE_A.has(id)){ T("A-"+id,`ZNANY WYJĄTEK ${byId.get(id).card}: silnik odrzuca (${r})`,/^NIE blok counters_v11/.test(r),r); continue; } T("A-"+id,`${byId.get(id).card}: silnik kompiluje (${r})`,r==="OK",r); }
if(on("B")) for(const mode of ["czlowiek","bot"]) for(const id of Object.keys(FUSED)){ const F=FUSED[id];
  const r=(await EQ.run(strona,[byId.get(id)],{seedy:(mode==="czlowiek"&&F.seedy)||60,tryb:mode,fxRe:F.fx?new RegExp(F.fx):null,snapRe:F.sn?new RegExp(F.sn):null}))[0];
  const noflow=mode==="bot"&&F.noflowBot; const proof=F.fx||F.sn?(r.fx||0)>0&&(r.fx||0)===(r.fxOld||0):(r.efekt||0)>0;
  if(ZNANE.has(mode+"-"+id)){ T("B"+(mode==="bot"?"b":"h")+"-"+id,`ZNANY WYJĄTEK ${r.card}: stary ≡ flow (${mode}) runs=${r.runs} same=${r.same} used=${r.used}`,r.runs>=50&&r.same===r.runs&&r.diffs.length===0&&r.rngDiff===0&&r.used===0,JSON.stringify(r.diffs).slice(0,200)+" used="+r.used); continue; }
  T("B"+(mode==="bot"?"b":"h")+"-"+id,`${r.card}: stary ≡ flow (${mode}) runs=${r.runs} same=${r.same} used=${r.used} efekt stary/flow=${F.fx||F.sn?(r.fxOld||0)+"/"+(r.fx||0):r.efekt||0} rng=${r.rngDiff} log=${r.logDiff}`,
    r.runs>=50&&r.same===r.runs&&r.diffs.length===0&&r.rngDiff===0&&proof&&(noflow||(r.used>0&&(mode==="bot"||r.used===r.runs))),JSON.stringify(r.diffs).slice(0,260)+" used="+r.used+" "+(r.logEx||"")); }
if(on("D")) for(const id of CFG.fall.filter(x=>!sel||sel.split(",").includes(x))){ const r=comp(id); T("D-"+id,`fallback bez fałszywego S+: ${byId.get(id).card} – silnik: ${String(r).slice(0,80)}`,/^NIE/.test(r),r); }
const bad=out.filter(x=>!x.ok); console.log(`\ncf11-40-test: ${out.length-bad.length}/${out.length}`+(bad.length?" BŁĘDY: "+bad.map(x=>x.id).join(","):""));
process.exit(bad.length?1:0);
})().catch(e=>{ console.error(String(e&&e.stack||e).slice(0,800)); process.exit(2); });
