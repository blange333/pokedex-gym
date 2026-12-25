// fossil-scen.js STRONA.html [filtr|-] [fossil|blow] – scenariusze rodziny Antique * Fossil (Issue #16) i Blowtorch (#10): człowiek (legal/act) i bot.
// SITE=katalog_z_data node tests/fossil-scen.js dist/homelab/index.html [filtr]
const path=require("path"); const {loadPage,ev,ready}=require("./flow-node.js");
const JS=`globalThis.__F=(function(){
 const byN=(n,c)=>CARDS.find(x=>x.n===n&&(!c||x.c===c));
 const FOS={"Antique Armor Fossil":"Shieldon","Antique Cover Fossil":"Tirtouga","Antique Jaw Fossil":"Tyrunt","Antique Plume Fossil":"Archen","Antique Root Fossil":"Lileep","Antique Sail Fossil":"Amaura","Antique Skull Fossil":"Cranidos"};
 function side(name,list,starN){ const s=duelSide(tdDeck(0)); const L=[]; for(const n of list){ const c=typeof n==="string"?byN(n):n; if(!c) throw new Error("brak "+n); L.push(c); } let k=0; while(L.length<60){ L.push(byN("Basic Water Energy")); if(++k>99) break; } s.name=name; s.list=L; const star=starN?byN(starN):null; if(star){ s.star=star; s.X=simCtx(star); } return s; }
 const rep=(n,q)=>Array(q).fill(n);
 // skrypt: pierwsze 7 = ręka, 6 = nagrody, dalej kolejność dobierania
 function mk(A,B,o){ o=o||{}; const log=[]; const g=makeGame(side("A",A,o.starA),side("B",B,o.starB||o.starA),o.seed||7,log,{human:o.human==null?0:o.human,noShuffle:!o.shuf,first:o.first==null?0:o.first}); g.__log=log;
  for(const p of g.P){ const act=p.hand.find(c=>c&&g.isBasic(c)&&c.n===(p.i?o.actB:o.actA)); g.setupSide(p,act,p.hand.filter(c=>c!==act&&g.isBasic(c))); } g.finishSetup(); return g; }
 const pass=(g,n)=>{ for(let i=0;i<(n||1);i++){ g.endTurn(); if(g.over) return; g.startTurn(); if(g.over) return; g.botTurn(); if(g.over) return; g.endTurn(); if(g.over) return; g.startTurn(); } };
 const act=(g,k,re,idx)=>{ const L=g.legal().filter(a=>a.k===k&&(!re||new RegExp(re).test(a.label))); if(!L.length) return null; g.act(L[idx||0].id); return L[0]; };
 const has=(g,k,re)=>g.legal().some(a=>a.k===k&&(!re||new RegExp(re).test(a.label)));
 const names=a=>a.map(c=>c&&c.n);
 return {byN,FOS,mk,act,has,names,rep,side,pass};})()`;
const R=[]; function T(name,fn){ R.push([name,fn]); }
const J=(P,s)=>JSON.parse(ev(P,"JSON.stringify((function(){"+s+"})())"));
function suite(P){ const F=[["Antique Armor Fossil","Shieldon"],["Antique Cover Fossil","Tirtouga"],["Antique Jaw Fossil","Tyrunt"],["Antique Plume Fossil","Archen"],["Antique Root Fossil","Lileep"],["Antique Sail Fossil","Amaura"],["Antique Skull Fossil","Cranidos"]];
 const out=[]; const add=(n,ok,info)=>out.push({n,ok:!!ok,info:info===undefined?"":info});
 for(const [f,evo] of F){
  // talia gracza: ręka [Relicanth,Relicanth,Fossil,Evo,E,E,E], potem nagrody, potem dobierane
  const A=`["Relicanth","Relicanth","${f}","${evo}","Basic Water Energy","Basic Water Energy","Basic Water Energy"].concat(__F.rep("Basic Water Energy",6),["${f}"],__F.rep("Basic Water Energy",20))`;
  const B=`["Relicanth","Relicanth"].concat(__F.rep("Basic Water Energy",5),__F.rep("Basic Water Energy",6),__F.rep("Basic Water Energy",20))`;
  const pre=`const g=__F.mk(${A},${B},{actA:"Relicanth",actB:"Relicanth",starA:"Relicanth"}); g.startTurn(); const p=g.P[0], o=g.P[1]; `;
  // 1 zagranie na Ławkę
  let r=J(P,pre+`const hb=p.bench.length; const had=__F.has(g,"bench",${JSON.stringify(f)}); __F.act(g,"bench",${JSON.stringify(f)}); const fo=p.bench[p.bench.length-1]; return {had,added:p.bench.length-hb,c:fo&&fo.c.c,stage:fo&&fo.c.stage,hp:fo&&g.hpOf(fo),t:fo&&fo.c.t,inDisc:p.discard.some(c=>c&&c.n===${JSON.stringify(f)}),inHand:p.hand.some(c=>c&&c.n===${JSON.stringify(f)}),basic:fo&&g.isBasic(fo.c),prizesTaken:p.taken,dmg:fo&&fo.dmg};`);
  add(f+": z ręki na Ławkę (P, Basic, 60 PŻ, {C}, nie w odrzuconych)",r.had&&r.added===1&&r.c==="P"&&r.stage==="Basic"&&r.hp===60&&(r.t||[])[0]==="Colorless"&&!r.inDisc&&r.basic,JSON.stringify(r));
  // 2 ławka pełna
  r=J(P,pre+`for(let i=0;i<5;i++) if(p.bench.length<5) p.bench.push(JSON.parse(JSON.stringify({}))&&p.bench[0]); return {had:__F.has(g,"bench",${JSON.stringify(f)}),n:p.bench.length};`);
  add(f+": pełna Ławka blokuje zagranie",!r.had&&r.n===5,JSON.stringify(r));
  // 3 blokada Itemów
  r=J(P,pre+`p.noItem=g.T; return {had:__F.has(g,"bench",${JSON.stringify(f)})};`);
  add(f+": blokada Itemów blokuje zagranie",!r.had,JSON.stringify(r));
  // 4 brak wycofania, odrzucenie z gry, Aktywny
  r=J(P,pre+`__F.act(g,"bench",${JSON.stringify(f)}); const fo=p.bench[p.bench.length-1]; p.bench.splice(p.bench.indexOf(fo),1); const old=p.act; p.bench.push(old); p.act=fo; const e=p.hand.find(c=>c&&c.basicE); p.hand.splice(p.hand.indexOf(e),1); fo.att.push(e); fo.e=["Water"];
   const canRet=__F.has(g,"retreat"); const canFos=__F.has(g,"fossil"); const ctrl=(function(){ p.act=old; p.bench.splice(p.bench.indexOf(old),1); p.bench.push(fo); const e2=p.hand.find(c=>c&&c.basicE); p.hand.splice(p.hand.indexOf(e2),1); old.att.push(e2); old.e=["Water"]; const r0=__F.has(g,"retreat"); p.act=fo; p.bench.splice(p.bench.indexOf(fo),1); p.bench.push(old); return r0; })();
   return {canRet,canFos,ctrlRet:ctrl};`);
  add(f+": Aktywna skamielina nie może się wycofać (kontrola: zwykły Pokémon może)",!r.canRet&&r.ctrlRet&&r.canFos,JSON.stringify(r));
  r=J(P,pre+`__F.act(g,"bench",${JSON.stringify(f)}); const fo=p.bench[p.bench.length-1]; const e=p.hand.find(c=>c&&c.basicE); p.hand.splice(p.hand.indexOf(e),1); fo.att.push(e); fo.e=["Water"]; const nb=p.bench.length; const lab=g.legal().filter(a=>a.k==="fossil").map(a=>a.label); __F.act(g,"fossil"); const left=p.bench.length; return {nb,left,lab,inDisc:p.discard.some(c=>c&&c.n===${JSON.stringify(f)}),eDisc:p.discard.includes(e),hpAfter:null,over:!!g.over};`);
  add(f+": odrzucenie z Ławki w swojej turze (karta i Energia na kupkę)",r.left===r.nb-1&&r.inDisc&&r.eDisc&&r.lab.length>=1&&!r.over,JSON.stringify(r));
  r=J(P,pre+`__F.act(g,"bench",${JSON.stringify(f)}); const fo=p.bench[p.bench.length-1]; p.bench.splice(p.bench.indexOf(fo),1); const old=p.act; p.bench.push(old); p.act=fo; __F.act(g,"fossil"); const noAct=!p.act; g.benchChecks(); const pend=!!g.pend; if(g.pend) g.choose([0]); return {noAct,pend,act:p.act&&p.act.c.n,inDisc:p.discard.some(c=>c&&c.n===${JSON.stringify(f)}),over:!!g.over};`);
  add(f+": odrzucenie Aktywnej skamieliny, wybór nowego Aktywnego",r.act==="Relicanth"&&r.inDisc&&!r.over,JSON.stringify(r));
  // 5 jedyny Pokémon: nie odrzucać
  r=J(P,pre+`__F.act(g,"bench",${JSON.stringify(f)}); const fo=p.bench[p.bench.length-1]; p.bench.length=0; p.act=fo; return {can:__F.has(g,"fossil")};`);
  add(f+": jedyny Pokémon w grze: brak odrzucenia (żeby nie przegrać przypadkiem)",!r.can,JSON.stringify(r));
  // 6 stan specjalny od rywala (Amaura Powder Snow -> Uśpienie) na Aktywną skamielinę; kontrola Relicanth
  const BL=`["Misty's Lapras","Relicanth"].concat(__F.rep("Basic Water Energy",5),__F.rep("Basic Water Energy",6),__F.rep("Basic Water Energy",20))`;
  const BA=`["Spheal","Relicanth"].concat(__F.rep("Basic Water Energy",5),__F.rep("Basic Water Energy",6),__F.rep("Basic Water Energy",20))`;
  const pre2=`const g=__F.mk(${A},${BA},{actA:"Relicanth",actB:"Spheal",starA:"Relicanth",first:0}); g.startTurn(); const p=g.P[0], o=g.P[1]; `;
  r=J(P,pre2+`__F.act(g,"bench",${JSON.stringify(f)}); const fo=p.bench[p.bench.length-1]; p.bench.splice(p.bench.indexOf(fo),1); const old=p.act; p.bench.push(old); p.act=fo; const en=o.hand.filter(c=>c&&c.basicE).slice(0,2); for(const e of en){ o.hand.splice(o.hand.indexOf(e),1); o.act.att.push(e);} o.act.e=["Water","Water"]; g.endTurn(); g.startTurn(); g.botTurn(); const s1=fo.st&&JSON.stringify(fo.st); const fs=p.act===fo?fo.dmg:-1; 
   return {s1,dmg:fo.dmg,act:p.act&&p.act.c.n,cur:g.cur,T:g.T};`);
  add(f+": Uśpienie (Powder Snow) od rywala nie działa na skamielinę, obrażenia tak",r.dmg===10&&(!r.s1||!/"sp":"asleep"/.test(r.s1)),JSON.stringify(r));
  r=J(P,pre2+`const old=p.act; const en=o.hand.filter(c=>c&&c.basicE).slice(0,2); for(const e of en){ o.hand.splice(o.hand.indexOf(e),1); o.act.att.push(e);} o.act.e=["Water","Water"]; g.endTurn(); g.startTurn(); g.botTurn(); return {s1:JSON.stringify(old.st),dmg:old.dmg};`);
  add("kontrola (Relicanth Aktywny dostaje Uśpienie od Powder Snow)",/asleep/.test(r.s1||"")&&r.dmg===10,JSON.stringify(r));
  // 7 KO skamieliny: 60 obrażeń, Nagroda, kupka
  const pre3=`const g=__F.mk(${A},${BL},{actA:"Relicanth",actB:"Misty's Lapras",starA:"Relicanth",first:0}); g.startTurn(); const p=g.P[0], o=g.P[1]; `;
  r=J(P,pre3+`__F.act(g,"bench",${JSON.stringify(f)}); const fo=p.bench[p.bench.length-1]; p.bench.splice(p.bench.indexOf(fo),1); const old=p.act; p.bench.push(old); p.act=fo;  const en=o.hand.filter(c=>c&&c.basicE).slice(0,2); for(const e of en){ o.hand.splice(o.hand.indexOf(e),1); o.act.att.push(e);} o.act.e=["Water","Water"]; const e1=p.hand.find(c=>c&&c.basicE); p.hand.splice(p.hand.indexOf(e1),1); fo.att.push(e1); fo.e=["Water"]; g.endTurn(); g.startTurn(); g.botTurn(); g.benchChecks(); if(g.pend) g.choose([0]);
   return {oTaken:o.taken,inDisc:p.discard.some(c=>c&&c.n===${JSON.stringify(f)}),eDisc:p.discard.includes(e1),act:p.act&&p.act.c.n,fosInPlay:g.all(p).some(x=>x.c.n===${JSON.stringify(f)}),over:!!g.over};`);
  add(f+": nokaut Aktywnej skamieliny: 1 Nagroda, karta+Energia na kupce, nowy Aktywny",r.oTaken===1&&r.inDisc&&r.eDisc&&r.act==="Relicanth"&&!r.fosInPlay,JSON.stringify(r));
  // 8 ewolucja
  r=J(P,pre+`__F.pass(g); __F.act(g,"bench",${JSON.stringify(f)}); const fo=p.bench[p.bench.length-1]; const same=__F.has(g,"evolve",${JSON.stringify(evo)}); __F.pass(g); const ok=__F.has(g,"evolve",${JSON.stringify(evo)}); const lab=g.legal().filter(a=>a.k==="evolve").map(a=>a.label); return {same,ok,lab};`);
  add(f+": ewolucja "+evo+" dopiero w następnej turze po zagraniu",r.same===false&&r.ok===true,JSON.stringify(r));
  r=J(P,pre+`__F.pass(g); __F.act(g,"bench",${JSON.stringify(f)}); const fo=p.bench[p.bench.length-1]; __F.pass(g); const L=g.legal().filter(a=>a.k==="evolve"&&a.label.indexOf(${JSON.stringify(f)})>=0); if(!L.length) return {none:1,lab:g.legal().filter(a=>a.k==="evolve").map(a=>a.label)}; g.act(L[0].id); const ev1=p.bench.find(x=>x.c.n===${JSON.stringify(evo)}); return {evo:!!ev1,hp:ev1&&g.hpOf(ev1),under:ev1&&ev1.under.map(c=>c.n),stage:ev1&&ev1.c.stage,fosGone:!g.all(p).some(x=>x.c.n===${JSON.stringify(f)})};`);
  add(f+": ewolucja w "+evo+" (skamielina pod spodem, PŻ 100)",r.evo&&r.hp>=80&&(r.under||[])[0]===f&&r.fosGone,JSON.stringify(r));
  // 9 wyszukiwanie w talii jako Item (Boxed Order)
  r=J(P,`const bo=__F.byN("Boxed Order"); const g=__F.mk(["Relicanth","Relicanth","Boxed Order","Basic Water Energy","Basic Water Energy","Basic Water Energy","Basic Water Energy"].concat(__F.rep("Basic Water Energy",6),__F.rep("Basic Water Energy",4),[${JSON.stringify(f)}],__F.rep("Basic Water Energy",20)),${B},{actA:"Relicanth",actB:"Relicanth",starA:"Relicanth"}); g.startTurn(); const p=g.P[0]; const had=__F.has(g,"item"); const L=g.legal().filter(a=>/Boxed/.test(a.label)); if(!L.length) return {no:1,lab:g.legal().map(a=>a.k+":"+a.label)}; g.act(L[0].id); if(g.pend){ const o=g.pend.options; const ix=o.map((x,i)=>x.c&&x.c.n===${JSON.stringify(f)}?i:-1).filter(i=>i>=0); const offered=ix.length>0; g.choose(ix.slice(0,1)); const ended=g.cur!==0; __F.pass(g); return {offered,ended,inHand:p.hand.some(c=>c&&c.n===${JSON.stringify(f)}),canBench:__F.has(g,"bench",${JSON.stringify(f)})}; } return {nopend:1,inHand:p.hand.some(c=>c&&c.n===${JSON.stringify(f)})};`);
  add(f+": wyszukiwanie w talii jako Item (Boxed Order) i zagranie na Ławkę",r.offered&&r.inHand&&r.canBench,JSON.stringify(r));
 }
 return out; }

function blowSuite(P){ const out=[]; const add=(n,ok,info)=>out.push({n,ok:!!ok,info:info===undefined?"":info});
 const W="__F.rep('Basic Water Energy',";
 // ręka: Blowtorch + 6 kart z listy `h`; rywal Relicanth z Narzędziem / Energią specjalną
 const hand=(h)=>`["Relicanth","Relicanth","Blowtorch"].concat(${JSON.stringify(h)}).slice(0,7).concat(__F.rep("Basic Water Energy",30))`;
 const pre=(h,opts)=>`const g=__F.mk(["Relicanth","Relicanth","Blowtorch"].concat(${JSON.stringify(h)}).concat(__F.rep("Basic Water Energy",40)),["Relicanth","Relicanth"].concat(__F.rep("Basic Water Energy",50)),{actA:"Relicanth",actB:"Relicanth",starA:"Relicanth"}); g.startTurn(); const p=g.P[0], o=g.P[1]; const tool=n=>{ const c=__F.byN(n); return c; }; ${opts||""} const bt=()=>g.legal().filter(a=>/Blowtorch/.test(a.label)); `;
 const tl=`o.act.tool=__F.byN("Air Balloon");`, sp=`o.act.att.push(__F.byN("Bubbly Water Energy"));`, be=`o.act.att.push(__F.byN("Basic Water Energy"));`;
 const FIRE=["Basic Fire Energy","Basic Water Energy","Basic Water Energy","Basic Water Energy"];
 let r;
 r=J(P,pre(["Basic Water Energy","Basic Water Energy","Basic Water Energy","Basic Water Energy"],tl)+`return {n:bt().length};`); add("Blowtorch: bez Basic Fire Energy w ręce nie do zagrania (cel: Narzędzie)",r.n===0,JSON.stringify(r));
 r=J(P,pre(["Nitro Fire Energy","Basic Water Energy","Basic Water Energy","Basic Water Energy"],tl)+`return {n:bt().length};`); add("Blowtorch: Nitro Fire Energy (specjalna) nie spełnia kosztu",r.n===0,JSON.stringify(r));
 r=J(P,pre(FIRE,"")+`return {n:bt().length};`); add("Blowtorch: Fire Energy w ręce, ale brak celów (Narzędzie/Specjalna/Stadion) -> nie do zagrania",r.n===0,JSON.stringify(r));
 r=J(P,pre(FIRE,be)+`return {n:bt().length};`); add("Blowtorch: Basic Energy rywala nie jest celem",r.n===0,JSON.stringify(r));
 r=J(P,pre(FIRE,`p.act.tool=__F.byN("Air Balloon"); p.act.att.push(__F.byN("Bubbly Water Energy"));`)+`return {n:bt().length};`); add("Blowtorch: własne Narzędzie/Energia specjalna nie są celami",r.n===0,JSON.stringify(r));
 r=J(P,pre(FIRE,tl)+`const nh=p.hand.length; const fe=p.hand.filter(c=>c&&c.n==="Basic Fire Energy").length; const n=bt().length; g.act(bt()[0].id); let opts=g.pend&&g.pend.options.map(x=>x.c.n); if(g.pend) g.choose([0]); return {n,opts,toolGone:!o.act.tool,airInDisc:o.discard.some(c=>c&&c.n==="Air Balloon"),fireDisc:p.discard.some(c=>c&&c.n==="Basic Fire Energy"),btDisc:p.discard.some(c=>c&&c.n==="Blowtorch"),fireLeft:p.hand.filter(c=>c&&c.n==="Basic Fire Energy").length};`);
 add("Blowtorch: cel Narzędzie rywala: Narzędzie i Fire Energy odrzucone",r.n===1&&r.toolGone&&r.airInDisc&&r.fireDisc&&r.btDisc&&r.fireLeft===0,JSON.stringify(r));
 r=J(P,pre(FIRE,sp+tl+be)+`g.act(bt()[0].id); const opts=g.pend&&g.pend.options.map(x=>x.c.n); const ix=g.pend.options.findIndex(x=>x.c.n==="Bubbly Water Energy"); g.choose([ix]); return {opts,att:o.act.att.map(c=>c.n),tool:o.act.tool&&o.act.tool.n};`);
 add("Blowtorch: wybór Energii specjalnej; Basic Energy zostaje; opcje bez Basic",r.att.length===1&&r.att[0]==="Basic Water Energy"&&r.tool==="Air Balloon"&&r.opts.length===2,JSON.stringify(r));
 // Stadion: zagraj Stadion, potem Blowtorch
 r=J(P,pre(["Basic Fire Energy","Community Center","Basic Water Energy","Basic Water Energy"],"")+`const st=g.legal().find(a=>/Community Center/.test(a.label)); if(!st) return {nost:g.legal().map(a=>a.k+":"+a.label)}; g.act(st.id); const stad=g.STAD&&g.STAD.c.n; const n=bt().length; g.act(bt()[0].id); const opts=g.pend&&g.pend.options.map(x=>x.c.n); if(g.pend) g.choose([0]); return {stad,n,opts,after:g.STAD&&g.STAD.c.n,fireDisc:p.discard.some(c=>c&&c.n==="Basic Fire Energy")};`);
 add("Blowtorch: cel Stadion w grze (własny też): odrzucony, Fire Energy odrzucona",r.stad==="Community Center"&&r.n===1&&!r.after&&r.fireDisc,JSON.stringify(r));
 // bot
 const preB=(h,opts)=>`const g=__F.mk(["Relicanth","Relicanth"].concat(__F.rep("Basic Water Energy",50)),["Relicanth","Relicanth","Blowtorch"].concat(${JSON.stringify(h)}).concat(__F.rep("Basic Water Energy",40)),{actA:"Relicanth",actB:"Relicanth",starA:"Relicanth"}); g.startTurn(); const p=g.P[0], o=g.P[1]; ${opts||""} `;
 r=J(P,preB(["Basic Water Energy","Basic Water Energy","Basic Water Energy","Basic Water Energy"],`p.act.tool=__F.byN("Air Balloon");`)+`g.endTurn(); g.startTurn(); g.botTurn(); return {tool:!!p.act.tool,log:g.__log.filter(l=>/Blowtorch/.test(l)).length};`);
 add("Blowtorch (bot): bez Fire Energy w ręce nie zagrywa",r.tool&&r.log===0,JSON.stringify(r));
 r=J(P,preB(["Basic Fire Energy","Basic Water Energy","Basic Water Energy","Basic Water Energy"],`p.act.tool=__F.byN("Air Balloon");`)+`g.endTurn(); g.startTurn(); g.botTurn(); return {tool:!!p.act.tool,fireDisc:o.discard.some(c=>c&&c.n==="Basic Fire Energy"),btDisc:o.discard.some(c=>c&&c.n==="Blowtorch"),log:g.__log.filter(l=>/Blowtorch/.test(l)).length};`);
 add("Blowtorch (bot): z Fire Energy odrzuca ją i Narzędzie gracza",!r.tool&&r.fireDisc&&r.btDisc,JSON.stringify(r));
 r=J(P,preB(["Basic Fire Energy","Basic Water Energy","Basic Water Energy","Basic Water Energy"],``)+`g.endTurn(); g.startTurn(); g.botTurn(); return {fireInHand:o.hand.some(c=>c&&c.n==="Basic Fire Energy")||o.act.att.some(c=>c.n==="Basic Fire Energy"),btDisc:o.discard.some(c=>c&&c.n==="Blowtorch")};`);
 add("Blowtorch (bot): bez celów nie marnuje karty ani Fire Energy",!r.btDisc,JSON.stringify(r));
 return out; }

function variantSuite(P){ const out=[]; const add=(n,ok,info)=>out.push({n,ok:!!ok,info:info===undefined?"":info});
 const mkV=(nm,txt)=>`(function(){ const b=CARDS.find(c=>c.n==="Antique Cover Fossil"); let v=CARDS.find(c=>c.n===${JSON.stringify(nm)}); if(!v){ v=Object.assign({},b,{n:${JSON.stringify(nm)},k:"zz"+${JSON.stringify(nm)}.length+"v",e:${JSON.stringify(txt)}}); CARDS.push(v); } return v; })();`;
 const A=n=>`["Relicanth","Relicanth",${JSON.stringify(n)},"Basic Water Energy","Basic Water Energy","Basic Water Energy","Basic Water Energy"].concat(__F.rep("Basic Water Energy",6),__F.rep("Basic Water Energy",30))`;
 const B=`["Spheal","Relicanth"].concat(__F.rep("Basic Water Energy",50))`;
 const run=(nm,txt,body)=>J(P,mkV(nm,txt)+`const g=__F.mk(${A(nm)},${B},{actA:"Relicanth",actB:"Spheal",starA:"Relicanth"}); g.startTurn(); const p=g.P[0], o=g.P[1]; __F.act(g,"bench",${JSON.stringify(nm)}); const fo=p.bench[p.bench.length-1]; ${body}`);
 const T1="Play this card as if it were a 70-HP Basic {W} Pokémon. This card can't be affected by any Special Conditions and can't retreat.\n\nAt any time during your turn, you may discard this card from play.";
 let r=run("Antique Wet Fossil",T1,`return {hp:g.hpOf(fo),t:fo.c.t,canFos:__F.has(g,"fossil")};`); add("wariant tekstu: 70 PŻ {W} -> PŻ i typ z tekstu",r.hp===70&&r.t[0]==="Water"&&r.canFos,JSON.stringify(r));
 const T2="Play this card as if it were a 60-HP Basic {C} Pokémon.";
 r=run("Antique Plain Fossil",T2,`p.bench.splice(p.bench.indexOf(fo),1); const old=p.act; p.bench.push(old); p.act=fo; const e=p.hand.find(c=>c&&c.basicE); p.hand.splice(p.hand.indexOf(e),1); old.att.push(e); fo.att.push(p.hand.splice(p.hand.findIndex(c=>c&&c.basicE),1)[0]); fo.e=["Water"]; return {ret:__F.has(g,"retreat"),fos:__F.has(g,"fossil")};`); add("wariant tekstu: bez 'can't retreat' -> wycofanie możliwe, bez klauzuli odrzucenia brak akcji",r.ret===true&&r.fos===false,JSON.stringify(r));
 r=run("Antique Plain Fossil",T2,`p.bench.splice(p.bench.indexOf(fo),1); const old=p.act; p.bench.push(old); p.act=fo; for(const e of o.hand.filter(c=>c&&c.basicE).slice(0,2)){ o.hand.splice(o.hand.indexOf(e),1); o.act.att.push(e);} o.act.e=["Water","Water"]; g.endTurn(); g.startTurn(); g.botTurn(); return {st:JSON.stringify(fo.st)};`); add("wariant tekstu: bez klauzuli Stanów Specjalnych -> Uśpienie działa",/asleep/.test(r.st),JSON.stringify(r));
 return out; }

function extraSuite(P){ const out=[]; const add=(n,ok,info)=>out.push({n,ok:!!ok,info:info===undefined?"":info});
 const W=(n)=>`__F.rep("Basic Water Energy",${n})`;
 const E="Basic Water Energy";
 const mkA=(hand,rest)=>`["Relicanth","Relicanth"].concat(${JSON.stringify(hand)}).concat(${W(6)},${JSON.stringify(rest||[])},${W(40)})`;
 const B=`["Relicanth","Relicanth"].concat(${W(50)})`;
 const pre=(A,o)=>`const g=__F.mk(${A},${B},Object.assign({actA:"Relicanth",actB:"Relicanth",starA:"Relicanth"},${JSON.stringify(o||{})})); g.startTurn(); const p=g.P[0], o=g.P[1]; `;
 let r;
 // Fossil Quarry: 2 skamieliny z talii na Ławkę, raz na turę, tasowanie
 const F1="Antique Cover Fossil",F2="Antique Jaw Fossil";
 r=J(P,pre(mkA(["Fossil Quarry",E,E,E,E],[F1,F2,F1]))+`const dk=p.deck.length; const st=g.legal().find(a=>/Fossil Quarry/.test(a.label)); g.act(st.id); const can=__F.has(g,"fossilQ"); const nb=p.bench.length; g.act(g.legal().find(a=>a.k==="fossilQ").id); const n1=g.pend&&g.pend.options.map(x=>x.c.n); if(g.pend) g.choose(g.pend.options.map((x,i)=>i).slice(0,2)); const nb2=p.bench.length; return {can,nb,nb2,n1,again:__F.has(g,"fossilQ"),fosPlay:g.all(p).filter(f=>/Antique/.test(f.c.n)&&f.c.c==="P").length};`);
 add("Fossil Quarry: do 2 skamielin na Ławkę (jako Pokémon), raz na turę",r.can&&r.nb2-r.nb===2&&!r.again&&r.fosPlay===2,JSON.stringify(r));
 // Rare Candy: skamielina -> Stage 2
 r=J(P,pre(mkA(["Antique Jaw Fossil","Rare Candy","Tyrantrum",E,E]))+`__F.act(g,"bench","Antique Jaw Fossil"); const same=__F.has(g,"candy"); __F.pass(g); const L=g.legal().filter(a=>a.k==="candy"); if(!L.length) return {same,none:1}; g.act(L[0].id); const t=p.bench.find(f=>f.c.n==="Tyrantrum"); return {same,t:!!t,hp:t&&g.hpOf(t),under:t&&t.under.map(c=>c.n)};`);
 add("Rare Candy: skamielina -> Stage 2 (dopiero w następnej turze)",r.same===false&&r.t&&r.hp===180&&r.under[0]==="Antique Jaw Fossil",JSON.stringify(r));
 // Switch: Aktywna skamielina może być zamieniona kartą Switch
 r=J(P,pre(mkA(["Antique Jaw Fossil","Switch",E,E,E]))+`__F.act(g,"bench","Antique Jaw Fossil"); const fo=p.bench[p.bench.length-1]; p.bench.splice(p.bench.indexOf(fo),1); const old=p.act; p.bench.push(old); p.act=fo; const sw=g.legal().find(a=>/Switch/.test(a.label)); if(!sw) return {nosw:g.legal().map(a=>a.label)}; g.act(sw.id); if(g.pend) g.choose([0]); return {act:p.act&&p.act.c.n,fosOnBench:p.bench.some(f=>f===fo)};`);
 add("Switch: Aktywną skamielinę można zamienić efektem (nie jest to wycofanie)",r.act==="Relicanth"&&r.fosOnBench,JSON.stringify(r));
 // Narzędzie na skamielinie
 r=J(P,pre(mkA(["Antique Jaw Fossil","Air Balloon",E,E,E]))+`__F.act(g,"bench","Antique Jaw Fossil"); const L=g.legal().filter(a=>a.k==="tool"); return {n:L.length,lab:L.map(a=>a.label)};`);
 add("Narzędzie można przypiąć do skamieliny na Ławce",r.n>=2&&r.lab.some(l=>/Antique Jaw Fossil/.test(l)),JSON.stringify(r));
 // KO ewoluowanej skamieliny: kupka ma skamielinę i ewolucję, 1 Nagroda
 const BL=`["Misty's Lapras","Relicanth"].concat(${W(50)})`;
 r=J(P,`const g=__F.mk(${mkA(["Antique Jaw Fossil","Tyrunt",E,E,E])},${BL},{actA:"Relicanth",actB:"Misty's Lapras",starA:"Relicanth"}); g.startTurn(); const p=g.P[0], o=g.P[1]; __F.act(g,"bench","Antique Jaw Fossil"); __F.pass(g); const L=g.legal().filter(a=>a.k==="evolve"); g.act(L[0].id); const t=p.bench.find(f=>f.c.n==="Tyrunt"); p.bench.splice(p.bench.indexOf(t),1); const old=p.act; p.bench.push(old); p.act=t; t.dmg=60; for(const e of o.hand.filter(c=>c&&c.basicE).slice(0,2)){ o.hand.splice(o.hand.indexOf(e),1); o.act.att.push(e);} o.act.e=["Water","Water"]; g.endTurn(); g.startTurn(); g.botTurn(); g.benchChecks(); if(g.pend) g.choose([0]); return {taken:o.taken,disc:p.discard.map(c=>c&&c.n).filter(n=>/Tyrunt|Fossil/.test(n)),over:!!g.over};`);
 add("KO ewoluowanej skamieliny (Tyrunt): kupka ma Tyrunt i skamielinę, rywal 1 Nagrodę",r.taken===1&&r.disc.includes("Tyrunt")&&r.disc.includes("Antique Jaw Fossil"),JSON.stringify(r));
 // start: skamielina w ręce nie jest Basic (mulligan) i nie startuje
 r=J(P,`let nf=0,bad=0,mullOk=0,noBasicFos=0; for(let sd=1;sd<=40;sd++){ const g=__F.mk(["Antique Jaw Fossil","Antique Jaw Fossil","Antique Jaw Fossil","Antique Jaw Fossil","Relicanth","Relicanth"].concat(${W(54)}),${B},{actA:"Relicanth",actB:"Relicanth",starA:"Relicanth",seed:sd,shuf:1}); const p=g.P[0]; for(const c of p.hand) if(c&&c.n==="Antique Jaw Fossil"){ nf++; if(g.isBasic(c)) bad++; } if(p.act&&p.act.c.n==="Relicanth") mullOk++; if(g.over) noBasicFos++; } return {nf,bad,mullOk,over:noBasicFos};`);
 add("Start: skamielina w ręce nigdy nie jest Basic (nie startuje, nie ratuje przed mulliganem)",r.nf>0&&r.bad===0&&r.mullOk>=39,JSON.stringify(r));
 return out; }
(async()=>{ const page=process.argv[2]; const P=loadPage(page); await ready(P); ev(P,JS); const flt=process.argv[3]&&process.argv[3]!=='-'?process.argv[3]:''; const out=(process.argv[4]==='blow'?blowSuite(P):process.argv[4]==='fossil'?suite(P):suite(P).concat(variantSuite(P),extraSuite(P),blowSuite(P))).filter(x=>!flt||x.n.includes(flt)); let bad=0; for(const x of out){ if(!x.ok) bad++; console.log((x.ok?"ok   ":"FAIL ")+x.n+(x.ok?"":"  "+String(x.info).slice(0,300))); } console.log(`fossil-scen: ${out.length-bad}/${out.length} ok, ${bad} FAIL`); process.exit(bad?1:0); })().catch(e=>{console.log("BŁĄD",String(e.stack||e).split("\n").map(l=>l.slice(0,160)).join("|").slice(0,700));process.exit(2)});
