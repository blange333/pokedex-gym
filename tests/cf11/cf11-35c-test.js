// cf11-35c-test.js – CardFlow 1.1 Fala 3.5c: reguły pasywne (HP, premie do obrażeń, koszt). node cf11-35c-test.js STRONA [GRUPA=wszystkie|A|B|P] [ID,ID,…]   (SEEDY=56)
// A: fuzja v2 → reguły s35 (kształt, ścisłość mutacji, off, determinizm). B: strona: stary tor ≡ flow (człowiek i bot, ≥50 ziaren; sygnatura = stan, log-RNG, HP, obrażenia), kontrola ≠ stary tor,
//    reguła aktywna (licznik ri), życie reguły (zejście z gry, blokada Narzędzi/zdolności). P: wydajność.
const path=require("path"), fs=require("fs");
const ML=process.env.ML||path.join(__dirname,".."); process.env.SITE=process.env.SITE||path.resolve(__dirname,"..","..");
const AD=require(path.join(ML,"flow-cf11-adapter.js")), T35=require(path.join(ML,"flow-cf11-35c.js"));
const {loadPage,ev,ready}=require("./flow-node.js");
const out=[]; const T=(id,name,cond,extra)=>{ out.push({id,name,ok:!!cond}); console.log((cond?"  ok  ":"  BŁĄD ")+id+" "+name+(cond?"":"  → "+String(extra===undefined?"":extra).slice(0,900))); };
const [,,strona,grupa0,only]=process.argv; const grupa=grupa0||"wszystkie"; const on=g=>grupa==="wszystkie"||grupa===g;
const WP=JSON.parse(fs.readFileSync(path.join(__dirname,"cf11-35c-wpisy.json"),"utf8")).filter(e=>!only||only.split(",").includes(e.id)), byId=new Map(WP.map(e=>[e.id,e]));
const CARDS=JSON.parse(fs.readFileSync(path.join(process.env.SITE,"data","cards.json"),"utf8")).cards, byK=new Map(CARDS.map(c=>[c.k,c]));
const GR={hp:["b2_21","S12","S107"],dmg:["S31","S34","S108","S132","S145","S156","S152"],cost:["S123","S136","S152"],ban:["S93","S44"],en:["b2_11","S36","S68","S98","S173","S190"]};
const mkR=(e)=>{ const v2=JSON.parse(JSON.stringify(e.v2)); return AD.fromV2(v2,byK.get(e.key)||null,{name:e.name,sentences:v2.sentences}); };
const pageJS=fs.readFileSync(path.join(__dirname,"cf11-35c-page.js"),"utf8");
(async()=>{
 if(on("A")){
  for(const e of WP){ if(!Object.values(GR).some(l=>l.includes(e.id))) continue; const r=mkR(e); const rs=r.effect&&r.effect.nodes.filter(n=>n.cat==="rule").map(n=>n.params)||[];
    T("A-"+e.id,`${e.card}: v2 → reguły s35 (${rs.length}; ${r.effect&&r.effect.rule35c})`,r.status==="ok"&&r.exec.ok&&rs.length>0&&rs.every(R=>T35.check(R)===""),JSON.stringify(rs).slice(0,200)); }
  if(!only){
   const e=byId.get("S31"); const mut=f=>{ const v2=JSON.parse(JSON.stringify(e.v2)); f(v2); const r=AD.fromV2(v2,byK.get(e.key)||null,{name:e.name,sentences:v2.sentences}); return r.effect&&r.effect.nodes.some(n=>n.cat==="rule"); };
   T("A-str1","mutacje: dodatkowe pole / zmienione n / dodatkowy efekt / inne zdanie / inny when / restrictions = brak fuzji",!mut(v=>{v.effects[0].xyz=1;})&&!mut(v=>{v.effects[0].n=40;})&&!mut(v=>{v.effects.push(JSON.parse(JSON.stringify(v.effects[0])));})&&!mut(v=>{v.sentences[0]=v.sentences[0].replace("Rule Box","Rule Boxx");})&&!mut(v=>{v.when={type:"on_play"};})&&!mut(v=>{v.restrictions=[{x:1}];}));
   T35.off=true; const offR=mkR(e); T35.off=false; T("A-str2","CF11T35C.off=true = brak fuzji",!offR.effect.nodes.some(n=>n.cat==="rule"));
   T("A-str3","adapter deterministyczny",JSON.stringify(mkR(e))===JSON.stringify(mkR(e)));
   const bad=T35.check({s35:1,op:"add",what:"hp",n:10,a:[{w:"zly"}]})!==""&&T35.check({s35:1,op:"add",what:"xp",n:10,a:[]})!==""&&T35.check({s35:1,op:"add",what:"hp",n:0,a:[]})!==""&&T35.check({op:"add",what:"hp",n:10,a:[]})!=="";
   T("A-str4","walidator odrzuca nieznany atom / what / n=0 / brak s35",bad);
  } }
 if(on("B")){
  const P=loadPage(strona); await ready(P); ev(P,pageJS); const N=+process.env.SEEDY||56;
  for(const grp of (process.env.GRP||"hp,dmg,cost,ban,en").split(",")) for(const id of GR[grp]){ if(only&&!only.split(",").includes(id)) continue; const e=byId.get(id); const flow=mkR(e).flow; ev(P,"__R35.setFlow("+JSON.stringify(e.key)+","+JSON.stringify(flow)+")");
   const cfgId=(grp==="cost"&&id==="S152")?"S152c":id;
   for(const tryb of ["czlowiek","bot"]){ let runs=0,same=0,rng=0,ri=0,eff=0,diffs=[],skip=0;
    for(let i=0;i<N;i++){ const sp={id:cfgId,key:e.key,seed:3+i*7,v:i,tryb};
      const run=(m)=>{ const s=Object.assign({mode:m},sp); return JSON.parse(ev(P,"JSON.stringify(__R35.run("+JSON.stringify(s)+"))")); };
      const a=run("old"), b=run("flow"), c=run("ctl"); if(a.skip||b.skip){ skip++; continue; } runs++; if(a.err||b.err){ diffs.push("err "+(a.err||"")+" / "+(b.err||"")); continue; }
      if(a.sig===b.sig) same++; else if(diffs.length<2){ let k=0; while(k<a.sig.length&&a.sig[k]===b.sig[k]) k++; diffs.push("v"+i+" @"+k+" OLD "+a.sig.slice(Math.max(0,k-80),k+90)+" ## FLOW "+b.sig.slice(Math.max(0,k-80),k+90)); }
      if(a.rn!==b.rn) rng++; if(b.ri>0) ri++; if(!c.err&&!c.skip&&c.sig!==a.sig) eff++; }
    T(`B-${tryb}-${id}${grp==="cost"&&id==="S152"?"-koszt":""}`,`${e.card}: stary tor ≡ flow (${same}/${runs}, pominięte ${skip}, RNG różnic ${rng}, reguł aktywnych w ${ri}, kontrola≠stary tor w ${eff})`,runs>=50&&same===runs&&rng===0&&ri>0&&eff>0,diffs.join(" || ")); }
   const r=JSON.parse(ev(P,"JSON.stringify(__R35.life("+JSON.stringify({id:id,key:e.key,seed:5})+"))"));
   T("B-life-"+id,`${e.card}: reguła gaśnie przy blokadzie i po zejściu z gry (aktywna ${r.on}, po blokadzie ${r.locked}, po zejściu ${r.gone}, z powrotem ${r.back})`,r.on>0&&r.locked===0&&r.back>0&&r.gone===0,JSON.stringify(r)); }
 }
 if(on("P")){ const P=loadPage(strona); await ready(P); ev(P,pageJS); const e=byId.get("b2_21"); const flow=mkR(e).flow; ev(P,"__R35.setFlow("+JSON.stringify(e.key)+","+JSON.stringify(flow)+")");
  for(let rep=0;rep<3;rep++){ const res={}; for(const m of ["old","flow"]){ let ms=0; for(let s=0;s<8;s++){ const r=JSON.parse(ev(P,"JSON.stringify(__R35.perf({mode:'"+m+"',key:'"+e.key+"',seed:"+(3+s*7)+",n:20000}))")); if(r.err) continue; ms+=r.ms; } res[m]=ms; } console.log(`  perf powt.${rep}: stary ${res.old} ms, flow ${res.flow} ms (+${((res.flow/res.old-1)*100).toFixed(1)}%)`); } }
 const bad=out.filter(x=>!x.ok); console.log(`\ncf11-35c-test: ${out.length-bad.length}/${out.length}`+(bad.length?"  BŁĄD: "+bad.map(x=>x.id).join(","):"")); process.exit(bad.length?1:0);
})().catch(e=>{ console.error(String(e&&e.stack||e).slice(0,800)); process.exit(2); });
