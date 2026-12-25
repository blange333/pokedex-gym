// cf11-34-test.js – CardFlow 1.1 Fala 3.4: zdolności aktywowane (kind:"ability", onActivate) + once_per_turn (turn | same_name) wykonywane przez flow.
// node cf11-34-test.js STRONA34 [GRUPA=wszystkie|A|B|C|D]   (SITE, ML ustawiane samo; LEGAL=1)
// A: kształty/kompilator/adapter (moduł CF11T34); B: strona – stary tor ≡ flow (człowiek ORAZ bot, ≥ 50 przebiegów, used>0, stan obu stron + liczba losowań),
// C: drugie użycie w tej samej turze niemożliwe, następna tura możliwa, zdolność zablokowana (abLock) niedostępna; D: uczciwe fallbacki (kształty poza torem 3.4).
const path=require("path"), fs=require("fs");
process.env.LEGAL="1";
const ML=process.env.ML||path.join(__dirname,"..");
const T34=require(path.join(ML,"flow-cf11-34.js")), AD=require(path.join(ML,"flow-cf11-adapter.js")), EQ=require("./flow-eq-v2.js");
const out=[]; const T=(id,name,cond,extra)=>{ out.push({id,name,ok:!!cond}); console.log((cond?"  ok  ":"  BŁĄD ")+id+" "+name+(cond?"":"  → "+String(extra===undefined?"":extra).slice(0,300))); };
const WP=JSON.parse(fs.readFileSync(path.join(__dirname,"cf11-34-wpisy.json"),"utf8")), byId=new Map(WP.map(e=>[e.id,e]));
const GR={ draw:["S03","S02","b2_06","S143"], search:["S52","S104"], accel:["S167","S185","S45"] };
const ALL=[].concat(GR.draw,GR.search,GR.accel);
const FALL=["S06","S24","S27","S39","S11","S158","S77","S84","b1_30","b2_15","b2_18"];   /* kształty poza torem 3.4 (zostają na starym torze) */
const SEEDY={b2_06:95,S185:80,S03:60};              /* liczba ziaren tak, by realnych przebiegów (runs) było ≥ 50 */
const [,,strona,grupa0]=process.argv; const grupa=grupa0||"wszystkie"; const on=g=>grupa==="wszystkie"||grupa===g;
const CARDS=JSON.parse(fs.readFileSync(path.join(process.env.SITE||path.resolve(__dirname,"..",".."),"data","cards.json"),"utf8")).cards, byK=new Map(CARDS.map(c=>[c.k,c]));
const mk=id=>{ const e=byId.get(id)||{}; if(!e.v2) return null; const v2=JSON.parse(JSON.stringify(e.v2)); return AD.fromV2(v2,byK.get(e.key)||null,{name:e.name,sentences:v2.sentences}); };
const okAd=id=>{ const r=mk(id); return !!(r&&r.exec&&r.exec.ok); };
(async()=>{
if(on("A")){
 const S={draw:{mode:"add",n:3,self:true}}, G_ACT={subject:"this_pokemon",predicate:"in_zone",zone:"active"};
 const base=[{op:"draw",p:{n:3}},{op:"did",then:[{op:"shuffle_into_deck",p:{tgt:"this"}}]}];
 T("A1","kształt draw: S03 (draw 3 + did shuffle this) rozpoznany",T34.SHAPES.draw.match(S,base));
 T("A2","kształt draw: inne n / brak shuffle / dodatkowy blok / zła bramka = brak",!T34.SHAPES.draw.match(S,[{op:"draw",p:{n:2}},base[1]])&&!T34.SHAPES.draw.match(S,[base[0]])&&!T34.SHAPES.draw.match(S,base.concat([{op:"draw",p:{n:1}}]))&&!T34.SHAPES.draw.match(S,[{op:"gate",g:G_ACT,then:base}]));
 T("A3","kształt draw: S.draw z kosztem/cond/recon = brak",["cost","cond","recon","costE","bot"].every(k=>!T34.SHAPES.draw.match({draw:Object.assign({mode:"add",n:3,self:true},{[k]:1})},base)));
 const sr={search:{n:2,basic:false,evo:true,hp:0,need:false,owner:"",type:"Metal",first:false,noRB:false,st:""}};
 const ch={op:"choose_cards",p:{who:"me",zone:"deck",filter:"Evolution {M} Pokémon",min:0,max:2,out:"sel"}}, mv={op:"move_card",p:{to:"hand"}}, sh={op:"shuffle_deck",p:{who:"me"}};
 T("A4","kształt search: S52 rozpoznany; zły filtr / max / first / coin = brak",T34.SHAPES.search.match(sr,[ch,mv,sh])&&!T34.SHAPES.search.match(sr,[Object.assign({},ch,{p:Object.assign({},ch.p,{filter:"Evolution {R} Pokémon"})}),mv,sh])&&!T34.SHAPES.search.match(sr,[Object.assign({},ch,{p:Object.assign({},ch.p,{max:1})}),mv,sh])&&!T34.SHAPES.search.match({search:Object.assign({},sr.search,{first:true})},[ch,mv,sh])&&!T34.SHAPES.search.match({search:Object.assign({},sr.search,{coin:1})},[ch,mv,sh]));
 const mut=(id,f)=>{ const x=JSON.parse(JSON.stringify(byId.get(id).v2)); f(x.effects[0]); return T34.abAccelOk(x); };
 T("A5","akcelerator: S167/S185/S45 rozpoznane; n=3, from=deck, inny filtr, up_to bez ręki, brak owner dla ręki = brak",["S167","S185","S45"].every(i=>T34.abAccelOk(byId.get(i).v2))&&!mut("S167",e=>{e.n=3;})&&!mut("S167",e=>{e.from="deck";})&&!mut("S185",e=>{e.filter="Energy";})&&!mut("S185",e=>{e.up_to=true;})&&!mut("S45",e=>{e.filter="Basic {R} Energy";})&&!mut("S45",e=>{e.n=3;}));
 T("A6","restrOk: once_per_turn turn/same_name ok; each_player, applies_to, inny typ = powód",(()=>{ const R=e=>T34.restrOk({restrictions:e}); return R([{type:"once_per_turn",scope:"turn"}]).same===false&&R([{type:"once_per_turn",scope:"same_name"}]).same===true&&typeof R([{type:"once_per_turn",scope:"each_player"}])==="string"&&typeof R([{type:"once_per_turn",applies_to:"x"}])==="string"&&typeof R([{type:"not_first_turn"}])==="string"; })());
 T("A7","API.off=true = zdolność poza 4C (kompilator odrzuca)",(()=>{ T34.off=true; const r=T34.compile(()=>({ok:true}),null,{kind:"ability",nodes:[],edges:[]},"x"); T34.off=false; return r&&r.ok===false; })());
 T("A8","adapter: wszystkie 12 efektów grup bez blokad",ALL.every(okAd),ALL.filter(i=>!okAd(i)).join(","));
 T("A9","adapter: abAccelOk odrzuca dodatkowe pola i inne cele",(()=>{ const x=JSON.parse(JSON.stringify(byId.get("S167").v2)); if(!T34.abAccelOk(x)) return false; const y=JSON.parse(JSON.stringify(x)); y.effects[0].n=3; const z=JSON.parse(JSON.stringify(x)); z.effects[0].xx=1; const w=JSON.parse(JSON.stringify(x)); w.effects[0].target="opp_active"; return !T34.abAccelOk(y)&&!T34.abAccelOk(z)&&!T34.abAccelOk(w); })());
}
if(on("B")){
 for(const mode of ["czlowiek","bot"]){
   for(const id of ALL){ const n=mode==="bot"?55:(SEEDY[id]||60); const r=(await EQ.run(strona,[byId.get(id)],{seedy:n,tryb:mode}))[0];
     T("B"+(mode==="bot"?"b":"h")+"-"+id,`${r.card}: stary tor ≡ flow (${mode}) runs=${r.runs} same=${r.same} used=${r.used} efekt=${r.efekt||0} rng=${r.rngDiff}`,r.runs>=50&&r.same===r.runs&&r.used>0&&(mode==="bot"||r.used===r.runs)&&r.diffs.length===0&&r.rngDiff===0&&(r.efekt||0)>0,JSON.stringify(r.diffs).slice(0,200)+" warn="+r.warn); }
 }
}
if(on("C")){
 for(const id of ["S02","S104","S52","S167","S185","S45","b2_06"]){ const r=(await EQ.run(strona,[byId.get(id)],{seedy:40,tryb:"czlowiek",next:true}))[0];
   const ag=Object.keys(r.again||{}), nx=Object.keys(r.nx||{});
   T("C1-"+id,`drugie użycie w tej samej turze niemożliwe (stary/flow): ${JSON.stringify(r.again)}`,r.runs>=20&&ag.length===1&&ag[0]==="0/0"&&r.diffs.length===0);
   T("C2-"+id,`następna tura: zdolność znów możliwa, stary = flow: ${JSON.stringify(r.nx)}`,nx.length>0&&nx.every(k=>{ const [a,b]=k.split("/"); return a===b; })&&(id==="b2_06"||nx.some(k=>k==="1/1"))&&r.diffs.length===0); }   /* b2_06: w następnej turze brak KO w „ostatniej turze rywala” = niedostępna w obu torach */
 for(const id of ["S02","S03","S52","S167","S185","S45"]){ const r=(await EQ.run(strona,[byId.get(id+"_lock")],{seedy:20,tryb:"czlowiek"}))[0], rb=(await EQ.run(strona,[byId.get(id+"_lock")],{seedy:20,tryb:"bot"}))[0];
   T("C3-"+id,`zablokowana zdolność (abLock: Flutter Mane) niedostępna i nieużywana (człowiek runs=${r.runs}, bot used=${rb.used}/20 vs 20/20 bez blokady)`,r.runs===0&&r.skip===20&&r.diffs.length===0&&rb.used<=3&&rb.diffs.length===0); }   /* bot: Aktywny z abLock nie używa; rzadkie użycie = Pokémon przeszedł na Ławkę (lock dotyczy tylko Aktywnego), tak samo w starym torze (diffs=0) */
}
const DZIALA39=new Set(["S06","S11","S24","S27","S39","S77","S84","S158"]);   /* od Fali 3.9 (blok x39: accelDraw/accel/lunar/recon/dig/chains) te efekty DZIAŁAJĄ w silniku (kiedyś oczekiwany fallback); oczekiwanie zaktualizowane, reszta FALL bez zmian */
if(on("D")){
 const {loadPage,ev,ready}=require("./flow-node.js"); const P=loadPage(strona); await ready(P);
 for(const id of FALL){ const e=byId.get(id), r=mk(id); const effect=r&&r.effect; let comp="brak efektu", ok=false;
   if(effect){ effect.kind="ability"; effect.name=e.name; P.__eff=JSON.stringify(effect); P.__k=e.key; comp=ev(P,"(()=>{const c=CARDS.find(x=>x.k===__k);const q=FLOWX.compile(c,JSON.parse(__eff),'zapisany');return q.ok?'OK':'NIE '+q.why})()"); }
   const adOk=!!(r&&r.exec&&r.exec.ok); ok=DZIALA39.has(id)?(adOk&&comp==="OK"):!(adOk&&comp==="OK");
   T("D-"+id,`${DZIALA39.has(id)?"działa od Fali 3.9":"fallback bez fałszywego S+"}: adapter ${adOk?"ok":"blokuje ("+((r&&r.exec&&r.exec.blockers)||[]).join("+").slice(0,60)+")"}, silnik: ${String(comp).slice(0,70)}`,ok); }
}
const bad=out.filter(x=>!x.ok); console.log(`\ncf11-34-test: ${out.length-bad.length}/${out.length} (${Math.round(100*(out.length-bad.length)/Math.max(1,out.length))}%)`+(bad.length?" BŁĘDY: "+bad.map(x=>x.id).join(","):""));
process.exit(bad.length?1:0);
})().catch(e=>{ console.error(String(e&&e.stack||e).slice(0,800)); process.exit(2); });
