// cf11-33-test.js – CardFlow 1.1 Fala 3.3: reguły pasywne v2 -> bloki `rule` 4F (adapter + flow-cf11-33.js), dowód na stronie.
// node cf11-33-test.js STRONA33 [GRUPA=wszystkie|A|B] [ID,ID,…]   (SITE, ML ustawiane samo; jedno uruchomienie ≤ ~60 s: używaj GRUPA/ID)
// A: równość reguł z regułą starego parsera (cardToFlow -> ruleOf, po normalizacji bez desc), ścisłość (mutacje = brak fuzji), S43 za flagą gapOk.
// B: strona: stary tor (bez flow) ≡ flow z adaptera (stan OBU stron, liczba losowań, ≥ 50 ziaren, człowiek i bot), a kontrola „reguła-nic + zamaskowany stary tor" ≠ stary tor (reguła naprawdę działa);
//    + wygaszanie zdolności (blokada zdolności, Watchtower) i zejście z gry.
const path=require("path"), fs=require("fs");
const ML=process.env.ML||path.join(__dirname,".."); process.env.SITE=process.env.SITE||path.resolve(__dirname,"..","..");
const AD=require(path.join(ML,"flow-cf11-adapter.js")), T33=require(path.join(ML,"flow-cf11-33.js"));
const {loadPage,ev,ready}=require("./flow-node.js");
const out=[]; const T=(id,name,cond,extra)=>{ out.push({id,name,ok:!!cond}); console.log((cond?"  ok  ":"  BŁĄD ")+id+" "+name+(cond?"":"  → "+String(extra===undefined?"":extra).slice(0,900))); };
const [,,strona,grupa0,only]=process.argv; const grupa=grupa0||"wszystkie"; const on=g=>grupa==="wszystkie"||grupa===g;
const WP=JSON.parse(fs.readFileSync(path.join(__dirname,"cf11-33-wpisy.json"),"utf8")).filter(e=>!only||only.split(",").includes(e.id)), byId=new Map(WP.map(e=>[e.id,e]));
const CARDS=JSON.parse(fs.readFileSync(path.join(process.env.SITE,"data","cards.json"),"utf8")).cards, byK=new Map(CARDS.map(c=>[c.k,c]));
const BASE=path.join(__dirname,"cf11-33-stare-reguly.json");   /* reguły starego parsera (cardToFlow→ruleOf na stronie bazowej) zapisane przez tryb `zapisz` */
const CLS={b0_11:"fx",b0_12:"fx",b0_13:"fx",S50:"fx",S73:"fx",S148:"red",b2_09:"bench",S115:"bench",S21:"cage",b2_07:"ret",S57:"ret",S43:"play"};
const HOLD=new Set(["b2_09","S115"]);
const mkR=(id,gap)=>{ T33.gapOk=!!gap; T33.benchOk=HOLD.has(id); const e=byId.get(id), v2=JSON.parse(JSON.stringify(e.v2)); const r=AD.fromV2(v2,byK.get(e.key)||null,{name:e.name,sentences:v2.sentences}); T33.gapOk=false; T33.benchOk=false; return r; };
const pageJS=fs.readFileSync(path.join(__dirname,"cf11-33-page.js"),"utf8");
(async()=>{
 const P=loadPage(strona); await ready(P);
 if(grupa==="zapisz"){ const o={}; for(const e of WP){ ev(P,"globalThis.__c=CARDS.find(c=>c.k==="+JSON.stringify(e.key)+"); delete __c._flow; 0"); o[e.id]=JSON.parse(ev(P,"JSON.stringify((()=>{ cardToFlow(__c); const q=FLOWX.ruleOf(__c); return q&&q.ok?q.rules.map(z=>z.R):null; })())")); } fs.writeFileSync(BASE,JSON.stringify(o)); console.log("zapisano",Object.keys(o).length); return; }
 if(on("A")){
  const old=JSON.parse(fs.readFileSync(BASE,"utf8"));
  for(const e of WP){ const oldR=old[e.id]; if(!oldR) continue; const gap=e.id==="S43";
    const off=mkR(e.id,false); if(gap) T("A-"+e.id+"-gap","S43: bez flagi gapOk zostaje w fallbacku (schema_gap autora v2)",!off.exec.ok&&off.status==="uncertain");
    const r=mkR(e.id,gap), rs=r.effect.nodes.filter(n=>n.cat==="rule").map(n=>n.params);
    T("A-"+e.id,`${e.card}: reguła adaptera ≡ reguła starego parsera (${rs.length} reguł, ${r.effect.rule33})`,r.status==="ok"&&r.exec.ok&&rs.length===oldR.length&&rs.every((R,i)=>T33.norm(R)===T33.norm(oldR[i])),JSON.stringify(rs).slice(0,200)); }
  const mut=(id,f)=>{ const e=byId.get(id), v2=JSON.parse(JSON.stringify(e.v2)); f(v2); T33.gapOk=true; const r=AD.fromV2(v2,byK.get(e.key)||null,{name:e.name,sentences:v2.sentences}); T33.gapOk=false; return r.effect&&r.effect.nodes.some(n=>n.cat==="rule"); };
  if(!only){
   T("A-str1","mutacje: dodatkowe pole efektu / zmienione n / dodatkowy efekt / inne zdanie / inny when / restrictions = brak fuzji",
     !mut("S50",v=>{v.effects[0].xyz=1;})&&!mut("S148",v=>{v.effects[0].n=30;})&&!mut("S50",v=>{v.effects.push(JSON.parse(JSON.stringify(v.effects[0])));})&&!mut("S57",v=>{v.sentences[0]=v.sentences[0].replace("N's","M's");})&&!mut("S21",v=>{v.when={type:"passive",x:1};})&&!mut("b2_07",v=>{v.restrictions=[{type:"x"}];})&&!mut("S50",v=>{v.effects[0].from=["attacks","abilities"];})&&!mut("S73",v=>{v.effects[0].filter="Team Rocket's Pokémon";})&&!mut("S43",v=>{v.condition=null;}));
   T33.off=true; const offR=mkR("S50",false); T33.off=false; T("A-str2","CF11T33.off=true = brak fuzji (adapter jak przed paczką)",!offR.effect.nodes.some(n=>n.cat==="rule"));
   const a=JSON.stringify(mkR("S50")), b=JSON.stringify(mkR("S50")); T("A-str3","adapter deterministyczny (dwa wywołania identyczne)",a===b);
   T("A-str4","kind tool/energy i atak nie są fuzowane (ruleShape null)",T33.ruleShape(Object.assign(JSON.parse(JSON.stringify(byId.get("S50").v2)),{kind:"tool"}),byId.get("S50").v2.sentences)===null&&T33.ruleShape(Object.assign(JSON.parse(JSON.stringify(byId.get("S50").v2)),{kind:"attack"}),byId.get("S50").v2.sentences)===null); }
 }
 if(on("B")){
  ev(P,pageJS);
  const N=+process.env.SEEDY||56;
  for(const e of WP){ const cls=CLS[e.id]; const flow=mkR(e.id,e.id==="S43").flow; flow.approved=true; ev(P,"__R33.setFlow("+JSON.stringify(e.key)+","+JSON.stringify(flow)+")");
   if(HOLD.has(e.id)){ T("B-hold-"+e.id,`${e.card}: bez flagi benchOk adapter zostaje w fallbacku (bot ≠ stary tor: różnica do decyzji)`,!(()=>{ const r=AD.fromV2(JSON.parse(JSON.stringify(e.v2)),byK.get(e.key),{name:e.name,sentences:e.v2.sentences}); return r.effect.nodes.some(n=>n.cat==="rule"); })()); }
   for(const tryb of (HOLD.has(e.id)?["czlowiek"]:["czlowiek","bot"])){
    let runs=0,same=0,rng=0,eff=0,ri=0,skip=0,diffs=[],effsame=0,synN=0,synSame=0,synEff=0;
    for(let i=0;i<N*(tryb==="bot"?1:1);i++){ const sp={id:e.id,key:e.key,cls,seed:3+i*7,v:i,tryb};
      let a,b,c,sf=null,sc=null; try{ a=JSON.parse(ev(P,"JSON.stringify(__R33.run("+JSON.stringify(Object.assign({mode:"old"},sp))+"))")); b=JSON.parse(ev(P,"JSON.stringify(__R33.run("+JSON.stringify(Object.assign({mode:"flow"},sp))+"))")); c=tryb==="czlowiek"?JSON.parse(ev(P,"JSON.stringify(__R33.run("+JSON.stringify(Object.assign({mode:"ctl"},sp))+"))")):null; if(tryb==="czlowiek"){ sf=JSON.parse(ev(P,"JSON.stringify(__R33.run("+JSON.stringify(Object.assign({mode:"flow",syn:1},sp))+"))")); sc=JSON.parse(ev(P,"JSON.stringify(__R33.run("+JSON.stringify(Object.assign({mode:"ctl",syn:1},sp))+"))")); } }catch(x){ diffs.push("wyjątek "+String(x).slice(0,100)); runs++; continue; }
      if(a.skip||b.skip){ skip++; continue; } runs++;
      if(a.err||b.err){ diffs.push("err "+(a.err||"")+" / "+(b.err||"")); continue; }
      if(a.sig===b.sig) same++; else if(diffs.length<3) { let k=0; while(k<a.sig.length&&a.sig[k]===b.sig[k]) k++; diffs.push("v"+i+" @"+k+" OLD "+a.sig.slice(Math.max(0,k-120),k+100)+" ## FLOW "+b.sig.slice(Math.max(0,k-120),k+100)); } if(a.rn!==b.rn) rng++;
      if(b.ri>0) ri++; if(sf&&!sf.skip&&!sf.err&&sc&&!sc.skip&&!sc.err){ synN++; if(sf.sig===a.sig) synSame++; if(sc.sig!==a.sig) synEff++; } if(c&&!c.skip&&!c.err){ if(c.sig!==a.sig) eff++; else effsame++; } }
    const need=tryb==="czlowiek";
    T(`B-${tryb}-${e.id}`,`${e.card}: stary tor ≡ flow (${same}/${runs}, RNG różnic ${rng}, reguł aktywnych w ${ri}, kontrola≠stary tor w ${eff}${need?`; BEZ tekstu starego toru: reguła ≡ stary tor w ${synSame}/${synN}, reguła-nic ≠ stary tor w ${synEff}`:" (bot: bez kontroli)"})`,runs>=50&&same===runs&&rng===0&&ri>0&&(!need||(synEff>0&&synSame===synN&&synN>=50)),diffs.join(" | ")); } }
  /* wygaszanie i zejście z gry (jedno ziarno na przypadek, wprost przez g.rul.insts()) */
  for(const id of ["b0_13","S148","S50","S115"]){ if(only&&!only.split(",").includes(id)) continue; const e=byId.get(id);
    const r=JSON.parse(ev(P,"JSON.stringify(__R33.life("+JSON.stringify({key:e.key,id,seed:5})+"))"));
    T("B-life-"+id,`${e.card}: reguła gaśnie przy blokadzie zdolności (Flutter Mane = abLock) i po zejściu z gry (aktywna ${r.on}, po blokadzie ${r.locked}, po zejściu ${r.gone})`,r.on>0&&r.locked===0&&r.back>0&&r.gone===0,JSON.stringify(r)); }
 }
 const bad=out.filter(x=>!x.ok); console.log(`\ncf11-33-test: ${out.length-bad.length}/${out.length}`+(bad.length?"  BŁĘDY: "+bad.map(x=>x.id).join(","):"")); process.exit(bad.length?1:0);
})().catch(e=>{ console.error(String(e&&e.stack||e).slice(0,800)); process.exit(2); });
