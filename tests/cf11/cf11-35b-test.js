// cf11-35b-test.js – CardFlow 1.1 Fala 3.5b: efekty on_event przez flow (ewolucja z ręki, zagranie z ręki na Ławkę, Narzędzie po obrażeniach).
// node cf11-35b-test.js STRONA35B [GRUPA=wszystkie|A|B1|B2|B3|C|D]   (SITE, ML ustawiane samo)
// A: kształty/kompilator/adapter; B: równoważność stary tor ≡ flow (człowiek i bot, ≥ 50 przebiegów, stan+log+RNG, efekt realny);
// C: odmowa „may” (człowiek odmawia: to samo co stary tor); D: negatywy (ewolucja z talii, wejście na Ławkę z talii), fallback drugiego efektu, S19/S70/S10/S37 poza zakresem.
const path=require("path"), fs=require("fs");
const ML=process.env.ML||path.join(__dirname,"..");
const T35=require(path.join(ML,"flow-cf11-35b.js")), AD=require(path.join(ML,"flow-cf11-adapter.js")), EQ=require("./cf11-35b-eq.js");
const out=[]; const T=(id,name,cond,extra)=>{ out.push({id,name,ok:!!cond}); console.log((cond?"  ok  ":"  BŁĄD ")+id+" "+name+(cond?"":"  → "+String(extra===undefined?"":extra).slice(0,300))); };
const WP=JSON.parse(fs.readFileSync(path.join(__dirname,"cf11-35b-wpisy.json"),"utf8")), byId=new Map(WP.map(e=>[e.id,e]));
const [,,strona,grupa0]=process.argv; const grupa=grupa0||"wszystkie"; const on=g=>grupa==="wszystkie"||grupa===g;
const CARDS=JSON.parse(fs.readFileSync(path.join(process.env.SITE||path.resolve(__dirname,"..",".."),"data","cards.json"),"utf8")).cards, byK=new Map(CARDS.map(c=>[c.k,c]));
const KIND={b1_27:"evo",b1_28:"evo",S47:"evo",S154:"evo",S125:"evo",S01:"bench",S13:"bench",S171:"bench",S182:"bench",S164:"tool",S163:"tool"};
const SP={S125:{deckE:"Darkness"},S01:{deckSup:1},S13:{stad:1},S171:{handE:"Fighting"},S182:{deckE:"Fighting"}};
const IDS=Object.keys(KIND);
const fromV2=(id,mut)=>{ const e=byId.get(id), v2=JSON.parse(JSON.stringify(e.v2)); if(mut) mut(v2); return AD.fromV2(v2,byK.get(e.key)||null,{name:e.name,sentences:v2.sentences}); };
const eqRun=(id,tryb,o)=>EQ.run(strona,byId.get(id),Object.assign({tryb,kind:KIND[id],spec:SP[id]||{},seedy:150,minRuns:50},o||{}));
(async()=>{
if(on("A")){
 T("A1","adapter: 11 efektów exec.ok",IDS.every(i=>{ const r=fromV2(i); return r.exec&&r.exec.ok; }),IDS.filter(i=>!fromV2(i).exec.ok).join(","));
 T("A2","kształty: 11 efektów rozpoznane (draw,gust,punk,tutor,stad,accel,dig,tdraw,tfan)",IDS.every(i=>!!T35.v2Shape(byId.get(i).v2))&&new Set(IDS.map(i=>T35.v2Shape(byId.get(i).v2).sh)).size===9,IDS.map(i=>(T35.v2Shape(byId.get(i).v2)||{}).sh).join(","));
 const mutOk=(id,f)=>{ const x=JSON.parse(JSON.stringify(byId.get(id).v2)); f(x); return T35.evOk(x); };
 T("A3","negatywy v2: inne zdarzenie / who / drugi efekt / inna Energia / restrykcja / flip = brak",
   !mutOk("b1_27",x=>{x.when.event="attached";})&&!mutOk("b1_27",x=>{x.when.event="knocked_out";})&&!mutOk("b1_27",x=>{x.when.who="opp";})&&!mutOk("b1_27",x=>{x.effects.push({i:1,sentence:1,target:"own_player",action:"draw",n:1});})
   &&!mutOk("b1_27",x=>{x.restrictions=[{sentence:0,type:"once_per_turn",scope:"each_player"}];})&&!mutOk("b1_27",x=>{x.flip={};})&&!mutOk("S171",x=>{x.effects[0].filter="Energy";})&&!mutOk("S171",x=>{x.effects[0].from="deck";})
   &&!mutOk("S182",x=>{x.effects[0].to="hand";})&&!mutOk("S164",x=>{x.condition={subject:"attached_to",predicate:"in_zone",zone:"bench"};})&&!mutOk("S163",x=>{x.effects[0].n=2;})&&!mutOk("S13",x=>{x.condition={subject:"this_pokemon",predicate:"played_card",kind:"Pokémon",from:"deck"};}));
 T("A4","S19 (Rapid Vernier, przenoszenie Energii): od Fali 3.9 adapter NIE blokuje (blok x39 vern; kiedyś poza zakresem)",!!fromV2("S19").exec.ok);
 T("A5","API.off=true = brak (adapter i kompilator)",(()=>{ T35.off=true; const a=T35.evOk(byId.get("S164").v2), c=T35.compile(()=>({ok:false,why:"prev"}),null,{kind:"tool",nodes:[{cat:"trigger",op:"onEvent"}],edges:[]},"x"); T35.off=false; return !a&&c&&c.ok===false; })());
 T("A6","zdarzenie damaged tylko dla Narzędzia, evolved/put_on_bench tylko dla zdolności",!mutOk("S164",x=>{x.kind="ability";})&&!mutOk("b1_27",x=>{x.kind="tool";}));
}
function J2(a){ return JSON.stringify(a); }
if(on("B1")||on("B2")||on("B3")){
 const grp={B1:["b1_27","b1_28","S47","S154","S125"],B2:["S01","S13","S171","S182"],B3:["S164","S163"]};
 for(const G of Object.keys(grp)) if(on(G)) for(const mode of ["czlowiek","bot"]) for(const id of grp[G]){ const r=await eqRun(id,mode);
   T("B"+(mode==="bot"?"b":"h")+"-"+id,`${r.card}: stary tor ≡ flow (${mode}) runs=${r.runs} same=${r.same} used=${r.used} efekt=${r.efekt} logDiff=${r.logDiff} rngDiff=${r.rngDiff}`,
     r.runs>=50&&r.same===r.runs&&r.diffs.length===0&&r.rngDiff===0&&r.logDiff===0&&r.used>=(mode==="bot"?8:Math.floor(r.runs*0.9))&&r.efekt>=(mode==="bot"?4:10),JSON.stringify(r.diffs).slice(0,200)+" "+(r.logEx||"")+" warn="+r.warn); }
}
if(on("C")){
 for(const id of ["S47","S154","S125","S01","S182","S13"]){ const r=await eqRun(id,"czlowiek",{policy:"refuse",minRuns:40});
   T("C-"+id,`odmowa „may” (człowiek): stary tor ≡ flow runs=${r.runs} same=${r.same} used=${r.used} pend=${r.pend} efekt=${r.efekt}`,r.runs>=40&&r.same===r.runs&&r.diffs.length===0&&r.rngDiff===0&&r.logDiff===0&&r.used===r.runs&&r.pend>0,JSON.stringify(r.diffs).slice(0,200)); }
 const r=await eqRun("b1_27","czlowiek",{policy:"refuse",minRuns:30});
 T("C-b1_27","pytań brak: stary tor dobiera bez pytania (pend=0), flow tak samo",r.same===r.runs&&r.pend===0&&r.used===r.runs&&r.efekt>0);
}
if(on("D")){
 for(const id of ["b1_28","S47","S154"]){ const r=await eqRun(id,"czlowiek",{kind:"gt",minRuns:30,noeff:true});
   T("D1-"+id,`ewolucja z talii (Grand Tree) NIE wyzwala flow: used=${r.used}, stan ≡ stary tor (runs=${r.runs}, ewoluował ${r.entered||0})`,r.runs>=30&&r.used===0&&r.same===r.runs&&r.diffs.length===0&&(r.entered||0)>=10,JSON.stringify(r.diffs).slice(0,200)); }
 { const r=await eqRun("S182","czlowiek",{kind:"neg",minRuns:30,noeff:true,spec:{deckE:"Fighting"}});
   T("D2-S182","wejście na Ławkę z talii (Buddy-Buddy Poffin) NIE wyzwala flow: used="+r.used+` runs=${r.runs} na planszy=${r.entered||0}`,r.runs>=30&&r.used===0&&r.same===r.runs&&r.diffs.length===0&&(r.entered||0)>=5,JSON.stringify(r.diffs).slice(0,200)); }
 { const src=fs.readFileSync(strona,"utf8"); const cnt=s=>src.split(s).length-1;
   T("D3","kotwice: evoFx z talii (4 miejsca) oznaczone \"deck\", hak evolved w evoFx, 2 haki Ławki, 2 haki Narzędzi",cnt('evoFx(p,f,"deck")')===4&&cnt('function evoFx(p,f,src){ if(fxEvGo(p,f,"evolved",f.c,src)) return;')===1&&cnt('fxEvGo(p,f,"put_on_bench",c)')===2&&cnt('fxToolEv(p,o,d,f,"tfan")')===1&&cnt('fxToolEv(p,o,d,f,"tdraw")')===1); }
 // fallback: karta z drugim, nieobjętym efektem (page: kompilator odrzuca)
 const {loadPage,ev,ready}=require("./flow-node.js"); const P=loadPage(strona); await ready(P);
 const comp=(id,mut)=>{ const e=byId.get(id), r=fromV2(id); const eff=r.effect; eff.kind=e.kind; eff.name=e.name; P.__eff=JSON.stringify(eff); P.__k=e.key; P.__m=mut||""; return ev(P,"(()=>{const c=Object.assign({},CARDS.find(x=>x.k===__k)); const m=__m; if(m==='sup'){ if(c.c==='T') c.e+=' Heal 30 damage from this Pokémon.'; else c._sup+=' Heal 30 damage from this Pokémon.'; } if(m==='S') c._S=Object.assign({},c._S,{heal:{n:3}}); if(m==='n'&&c._S&&c._S.draw) c._S=Object.assign({},c._S,{draw:Object.assign({},c._S.draw,{n:9})}); const q=FLOWX.compile(c,JSON.parse(__eff),'zapisany'); return q.ok?'OK':'NIE '+q.why})()"); };
 for(const id of IDS){ T("D4-"+id,"kompilator: czysta karta OK; drugi efekt w tekście / w _S = fallback",comp(id)==="OK"&&/^NIE/.test(comp(id,"sup"))&&/^NIE/.test(comp(id,"S")),comp(id)+" | "+comp(id,"sup")+" | "+comp(id,"S")); }
 T("D5","inne n w _S niż w drzewie = fallback",/^NIE/.test(comp("b1_27","n"))&&/^NIE/.test(comp("b1_28","n")));
 T("D6","S19 (Rapid Vernier): od Fali 3.9 wykonuje silnik (kiedyś odrzucał, zostawał stary tor)",(()=>{ const r=fromV2("S19"); return !!(r.exec&&r.exec.ok); })());
}
const bad=out.filter(x=>!x.ok); console.log(`\ncf11-35b-test: ${out.length-bad.length}/${out.length} (${Math.round(100*(out.length-bad.length)/Math.max(1,out.length))}%)`+(bad.length?" BŁĄD: "+bad.map(x=>x.id).join(","):""));
process.exit(bad.length?1:0);
})().catch(e=>{ console.error(String(e&&e.stack||e).slice(0,800)); process.exit(2); });
