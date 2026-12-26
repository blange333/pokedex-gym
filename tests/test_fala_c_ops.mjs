// test_fala_c_ops.mjs – Fala C: attack_fails, did_in_this_way, next_turn_effect, may_use. Po `python3 build.py --target all`: node tests/test_fala_c_ops.mjs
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

/* ---- A: rozpoznawanie kształtów i ewaluator (czysty moduł ze strony) ---- */
console.log("A. moduł");
const resA = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]), C=window.CFFC, TH={zone:"mon",owner:"self",ref:"this"};
  const nx=(turn,text,slots,name)=>C.nextShape({turn,text,slots},name||"X"), pd=filt=>({verb:"prevent",what:"damage",target:TH,source:{kind:"attack",filt}});
  ok("okno: tarcza od Basic",nx("opp_next","prevent all damage done to this Pokémon by attacks from Basic Pokémon",pd({kind:"pokemon",stage:"Basic"}))[0]==="shield");
  ok("okno: slot szerszy niż tekst = stary tor",nx("opp_next","prevent all damage done to this Pokémon by attacks from Basic {R} Pokémon",pd({kind:"pokemon",stage:"Basic"}))===null);
  ok("okno: nieznany klucz slotu = stary tor",nx("opp_next","the Defending Pokémon can't use attacks",{verb:"cant",what:{act:"attack"},who:"defending",n:1})===null);
  ok("okno: zła tura = stary tor",nx("my_next","the Defending Pokémon can't use attacks",{verb:"cant",what:{act:"attack"},who:"defending"})===null);
  ok("okno: premia dla innego ataku niż własny = stary tor",nx("my_next","this Pokémon's Y attack does 50 more damage (before applying Weakness and Resistance)",{verb:"damage_plus",n:50,what:{attack:"Y"},target:TH},"X")===null);
  const e={T:()=>10,all:X=>[X.act,...X.bench],stad:()=>null,symt:{R:"Fire"},log:()=>{},esc:s=>s,nm:c=>c.n}, rt=C.makeRuntime(e);
  const w=()=>({p:{act:null,bench:[1,2,3,4],hand:[{},{},{}],prizes:[1]},o:{act:{c:{},dmg:0},bench:[],hand:[{},{}],prizes:[1,2,3]},f:{att:[{n:"Voltaic Lightning Energy"}]}});
  const cond=(t,yes,no)=>{ const q=C.failCond(t); if(!q) return ok("warunek: "+t,0,"brak"); const a=w(), b=w(); yes(a); no(b); ok("warunek: "+t,rt.cond(a,q)===true&&rt.cond(b,q)===false,[rt.cond(a,q),rt.cond(b,q)]); };
  cond("you don't have exactly 3 cards in your hand",x=>x.p.hand.pop(),x=>{});
  cond("you don't have the same number of cards in your hand as your opponent",x=>{},x=>x.p.hand.pop());
  cond("your opponent doesn't have exactly 3 or 4 Prize cards remaining",x=>x.o.prizes.pop(),x=>{});
  cond("you have 4 or fewer Benched Pokémon",x=>{},x=>x.p.bench.push(5));
  cond("your opponent's Active Pokémon has no damage counters on it before this attack does damage",x=>{},x=>{ x.o.act.dmg=10; });
  cond("your opponent's Active Pokémon isn't a Pokémon ex",x=>{},x=>{ x.o.act.c.ex=1; });
  cond("this Pokémon has no Voltaic {L} Energy attached",x=>{ x.f.att=[]; },x=>{});
  ok("warunek z dopiskiem = stary tor",C.failCond("you don't have exactly 3 cards in your hand and it's raining")===null);
  { const f={nextB:{T:1,n:1,fc:1},mash:{T:1}}; C.endMarked(f); ok("koniec okna usuwa tylko wpisy Fali C",!f.nextB&&!!f.mash,f); }
  return W; })())`));
for (const [n, c, d] of resA) T(n, c, d);

/* ---- B: prawdziwa gra ---- */
console.log("B. silnik (dist/pages-live)");
const res = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]);
  const K=n=>CARDS.find(c=>c.n===n), di=TDECKS.findIndex(d=>/Dragapult/.test(d.name)), E=ty=>CARDS.find(c=>c.c==="E"&&c.basicE&&c._etype===ty);
  const flowFor=(name,re)=>{ for(const c of CARDS.filter(c=>c.n===name)){ const F=window.cardToFlow(c); const e=F.effects.find(x=>re.test(x.srcText||"")); if(e){ window.FLOWX.saved.set(c.k,F); return {c,e,pl:window.FLOWX.compile(c,e,"zapisany")}; } } return null; };
  const start=(L,seed)=>{ const A=duelSide(tdDeck(di)), B=duelSide(tdDeck(di)); A.name="Gracz"; B.name="Bot"; A.W=B.W=botLvlW("latwy"); const g=makeGame(A,B,seed||11,L,{human:0});
    g.setupSide(g.P[0]); while(g.pend) g.choose([0]); g.setupSide(g.P[1]); g.finishSetup();
    for(let i=0;i<12;i++){ g.startTurn(); g.setActor(0); if(g.cur===0&&g.P[0].turns>=2) break; if(g.cur===1) g.botTurn(); while(g.pend) g.autoChoose(); g.endTurn(); while(g.pend) g.autoChoose(); }
    return g; };
  const filler=K("Dreepy"), plain=(n,x)=>Object.assign({},K(n),{w:[],r:[],ab:[],_sup:"",hp:900},x||{}), tank=plain("Snorlax");
  const mk=(g,c)=>({...g.P[0].act,c,att:[],e:[],under:[],dmg:0,tool:null,st:{sp:null,poison:false,burn:false},used:0,rest:-1,shield:null});
  const power=(f,cost)=>{ f.att=(cost||[]).map(t=>E(t==="Colorless"?"Psychic":t)); f.e=f.att.map(c=>c._etype); };
  const prep=(x,setup,seed)=>{ const L=[], g=start(L,seed), p=g.P[0], o=g.P[1]; g.setStad(null); p.bench=p.bench.slice(0,2); o.bench=o.bench.slice(0,2);
    while(p.bench.length<2) p.bench.push(mk(g,filler)); while(o.bench.length<2) o.bench.push(mk(g,filler));
    p.act=mk(g,x.c); o.act=Object.assign(mk(g,tank),{owner:o}); power(o.act,tank.at[0].cost); if(setup) setup(g,p,o); return {g,p,o,L,f:p.act,d:o.act}; };
  const need=(name,re)=>{ const x=flowFor(name,re); if(!x||!x.pl.ok){ ok(name+": kompiluje się",0,x?x.pl.why:"brak karty"); return null; } return x; };
  const fire=(s,at,answer)=>{ const a=s.g.legal().find(z=>z.k==="attack"&&String(z.label).includes(at.n)); if(!a) return null; const d=s.o.act, d0=d.dmg; s.asks=[]; s.g.act(a.id);
    for(let n=0;s.g.pend&&n<30;n++){ s.asks.push(s.g.pend.title); s.g.choose(answer?answer(s.g.pend):[0]); } s.dmg=d.dmg-d0; return s; };
  const attack=(name,re,setup,o2)=>{ const x=need(name,re); if(!x) return null; const at=x.c.at.find(a=>re.test(a.e||"")), s=prep(x,(g,p,o)=>{ power(p.act,at.cost); if(setup) setup(g,p,o); },o2&&o2.seed); s.at=at;
    if(!fire(s,at,o2&&o2.answer)){ ok(name+": atak dostępny",0,s.g.legal().map(z=>z.label)); return null; } return s; };
  const turn=(s,who)=>{ s.g.endTurn(); while(s.g.pend) s.g.autoChoose(); s.g.startTurn(); s.g.setActor(who); while(s.g.pend) s.g.autoChoose(); };
  const atks=s=>s.g.legal().filter(z=>z.k==="attack").length, fails=s=>s.L.some(t=>/nic nie robi/.test(t));
  const seeds=(name,re,f)=>{ let h=0,t=0,err=null; for(let i=11;i<31&&!(h&&t);i++){ const s=attack(name,re,null,{seed:i}); if(!s) return [0,0,"atak"]; const tails=fails(s); tails?t++:h++; if(!f(s,tails)) err=[i,tails,s.dmg,s.L.slice(-4)]; } return [h,t,err]; };
  let s,r;

  /* 1. attack_fails */
  r=seeds("Charcadet",/^Flip a coin. If tails, this attack does nothing/,(s,tails)=>tails?s.dmg===0:s.dmg===40);
  ok("attack_fails: reszka = 0 obrażeń, orzeł = pełne",r[0]&&r[1]&&!r[2],r);
  r=seeds("Tranquill",/If heads, during your opponent's next turn, prevent/,(s,tails)=>tails?s.dmg===0&&!s.f.shield:s.dmg===40&&s.f.shield&&s.f.shield.kind==="all");
  ok("attack_fails (else): reszka przerywa też tarczę, orzeł: obrażenia + tarcza",r[0]&&r[1]&&!r[2],r);
  const pair=(name,re,good,badS)=>{ const a=attack(name,re,good), b=attack(name,re,badS); if(a&&b) ok(name+": działa tylko przy spełnionym warunku",a.dmg>0&&!fails(a)&&b.dmg===0&&fails(b),[a.dmg,b.dmg,b.L.slice(-3)]); };
  const hand=k=>(g,p)=>{ p.hand=Array.from({length:k},()=>filler); };
  pair("Medicham",/exactly 7 cards/,hand(7),hand(6));
  pair("Camerupt",/isn't Burned, this attack does nothing/,(g,p,o)=>{ o.act.st.burn=true; },null);
  pair("Fan Rotom",/no Stadium in play, this attack does nothing/,g=>g.setStad(CARDS.find(c=>c.sub==="Stadium"&&c.n==="Postwick"),1),null);
  pair("Mesprit",/Uxie and Azelf/,(g,p)=>{ p.bench=[mk(g,K("Uxie")),mk(g,K("Azelf"))]; },(g,p)=>{ p.bench=[mk(g,K("Uxie")),mk(g,filler)]; });
  pair("Sawk",/isn't a Pokémon ex, this attack does nothing/,(g,p,o)=>{ o.act.c=plain("Snorlax",{ex:1}); },null);
  { const a=attack("Solrock",/Lunatone on your Bench/,(g,p,o)=>{ p.bench[0]=mk(g,K("Lunatone")); o.act.c=plain("Snorlax",{w:[{type:"Fighting",value:"×2"}]}); }); if(a) ok("Solrock: obrażenia bez Słabości",a.dmg===70,[a.dmg,a.L.slice(-3)]); }

  /* 2. did_in_this_way */
  const G=k=>(g,p)=>{ p.hand=[filler,...Array.from({length:k},()=>E("Grass"))]; p.discard=[]; };
  s=attack("Lurantis",/Discard 2 Basic \\{G\\}/,G(3)); if(s) ok("odrzuć 2 z ręki: opłacone = obrażenia i 2 karty na kupce",s.dmg===130&&s.p.discard.length===2&&s.p.hand.length===2,[s.dmg,s.p.discard.length,s.L.slice(-4)]);
  s=attack("Lurantis",/Discard 2 Basic \\{G\\}/,G(1)); if(s) ok("odrzuć 2 z ręki: za mało = atak nic nie robi, karta zostaje",s.dmg===0&&fails(s)&&s.p.hand.length===2,[s.dmg,s.p.hand.length,s.L.slice(-4)]);
  s=attack("Eternatus",/Discard a Stadium in play. If you can't/,g=>g.setStad(K("Postwick"),1)); if(s) ok("World Ender: Stadion odrzucony",s.dmg===230&&!s.g.stadium(),[s.dmg,s.L.slice(-3)]);
  s=attack("Eternatus",/Discard a Stadium in play. If you can't/); if(s) ok("World Ender: bez Stadionu nic nie robi",s.dmg===0&&fails(s),s.dmg);
  const V=/You may discard your hand/, yes={answer:()=>[0]}, no={answer:()=>[1]};
  s=attack("Veluza ex",V,hand(2),yes); if(s) ok("Veluza ex: Tak = +120, ręka odrzucona",s.asks.length===1&&s.dmg===240&&!s.p.hand.length,[s.asks,s.dmg,s.p.hand.length,s.L.slice(-4)]);
  s=attack("Veluza ex",V,hand(2),no); if(s) ok("Veluza ex: Nie = bez premii, ręka zostaje",s.dmg===120&&s.p.hand.length===2,[s.asks,s.dmg,s.p.hand.length]);
  s=attack("Veluza ex",V,hand(0),yes); if(s) ok("Veluza ex: pusta ręka = bez premii mimo Tak",s.dmg===120,[s.dmg,s.L.slice(-4)]);
  const D=E("Darkness");
  s=attack("Okidogi ex",/attach them to this Pokémon/,(g,p)=>{ p.deck.push(D,D); },{answer:q=>Array.from({length:q.max},(_,i)=>i)}); if(s) ok("Okidogi ex: przyłączono = Zatruty",s.f.att.filter(c=>c._etype==="Darkness").length>=2&&s.f.st.poison,[s.asks,s.f.st,s.L.slice(-4)]);
  s=attack("Okidogi ex",/attach them to this Pokémon/,(g,p)=>{ p.deck=p.deck.filter(c=>c._etype!=="Darkness"); }); if(s) ok("Okidogi ex: nic nie przyłączono = bez Zatrucia",!s.f.st.poison,[s.asks,s.f.st]);
  const trainer=(name,setup,answer)=>{ const x=need(name,/./); if(!x) return null; const s=prep({c:tank},(g,p,o)=>{ p.hand=[x.c]; p.discard=[]; p.sup=-1; p.noItem=-1; if(setup) setup(g,p,o); }); const a=s.g.legal().find(z=>z.k==="trainer"); if(!a) return Object.assign(s,{none:1}); s.asks=[]; s.g.act(a.id); for(let n=0;s.g.pend&&n<20;n++){ s.asks.push(s.g.pend.title); s.g.choose(answer?answer(s.g.pend):[0]); } return s; };
  s=trainer("Super Potion",(g,p)=>{ p.act.dmg=100; power(p.act,["Fire","Water"]); }); if(s) ok("Super Potion: leczy 60 i odrzuca 1 Energię",s.f.dmg===40&&s.f.att.length===1&&s.f.e.length===1&&s.p.discard.some(c=>c.c==="E"),[s.none,s.f.dmg,s.f.att.length,s.L.slice(-4)]);
  s=trainer("Special Red Card",(g,p,o)=>{ o.prizes=o.prizes.slice(0,3); o.hand=[filler,filler,filler,filler,filler]; }); if(s) ok("Special Red Card: ręka na spód, rywal dobiera 3",s.o.hand.length===3&&s.o.deck.slice(0,5).every(c=>c===filler),[s.none,s.o.hand.length,s.L.slice(-4)]);
  s=trainer("Special Red Card",(g,p,o)=>{ o.prizes=o.prizes.slice(0,3); o.hand=[]; }); if(s) ok("Special Red Card: pusta ręka = brak dobierania",s.o.hand.length===0,[s.none,s.o.hand.length,s.L.slice(-3)]);

  /* 3. next_turn_effect: działanie, wygaśnięcie po turze, wygaśnięcie po zejściu z Aktywnego */
  const down=s=>{ /* rywal schodzi z Aktywnego i wraca (prawdziwe wycofanie w legal/act) */ const d=s.o.act; d.e=["Psychic","Psychic","Psychic","Psychic","Psychic"]; d.att=d.e.map(E); const a=s.g.legal().find(z=>z.k==="retreat"); if(!a) return null; s.g.act(a.id); for(let n=0;s.g.pend&&n<20;n++) s.g.choose(Array.from({length:Math.max(1,s.g.pend.min||1)},(_,i)=>i)); return s.o.act!==d?d:null; };
  s=attack("Aurorus",/can't use attacks/); if(s){ turn(s,1); const a=atks(s); turn(s,0); turn(s,1); const b=atks(s); ok("lock_attack: rywal nie atakuje w następnej turze, potem już tak",a===0&&b>0,[a,b]); }
  s=attack("Aurorus",/can't use attacks/); if(s){ turn(s,1); const n0=atks(s), d=down(s); if(!d) ok("lock_attack: wycofanie",0,s.g.legal().map(z=>z.label)); else { s.o.bench.splice(s.o.bench.indexOf(d),1); s.o.bench.push(s.o.act); s.o.act=d; power(d,tank.at[0].cost); const n=atks(s); ok("lock_attack: znika po wycofaniu na Ławkę",n0===0&&n>0,[n0,n]); } }
  r=(()=>{ let h=0,t=0,err=null; for(let i=11;i<31&&!(h&&t);i++){ const s=attack("Hippopotas",/tries to use an attack/,null,{seed:i}); if(!s) return [0,0,"atak"]; turn(s,1); const a=s.g.legal().find(z=>z.k==="attack"), n=s.L.length, f0=s.f.dmg; s.g.act(a.id); while(s.g.pend) s.g.autoChoose(); const tails=s.L.slice(n).some(x=>/nie dochodzi do skutku/.test(x)); tails?t++:h++; if(tails&&s.f.dmg!==f0) err=[i,s.L.slice(n)]; } return [h,t,err]; })();
  ok("coin_check: rywal rzuca przed atakiem, reszka = atak przepada",r[0]&&r[1]&&!r[2],r);
  s=attack("Hippopotas",/tries to use an attack/); if(s){ const on=s.d.sand!=null; turn(s,1); down(s); ok("coin_check: znika po wycofaniu",on&&!s.d.sand,[on,s.d.sand]); }
  s=attack("Hippopotas",/tries to use an attack/); if(s){ turn(s,1); turn(s,0); turn(s,1); const n=s.L.length; s.g.act(s.g.legal().find(z=>z.k==="attack").id); while(s.g.pend) s.g.autoChoose(); ok("coin_check: wygasa po turze",!s.L.slice(n).some(x=>/Sand Attack/.test(x)),s.L.slice(n)); }
  s=attack("Octillery",/flips 2 coins/); if(s) ok("coin_check: 2 monety",s.d.sandN===2,s.d.sandN);
  const again=s=>fire(s,s.at)?s.dmg:null;
  s=attack("Donphan",/attacks used by this Pokémon do 120 more/); if(s){ const a=s.dmg; turn(s,1); turn(s,0); const b=again(s); turn(s,1); turn(s,0); s.f.nextB=null; const c=again(s); ok("boost_damage: +120 w mojej następnej turze",a===20&&b===140&&c===20,[a,b,c]); }
  s=attack("Donphan",/attacks used by this Pokémon do 120 more/); if(s){ turn(s,1); turn(s,0); turn(s,1); turn(s,0); const b=again(s); ok("boost_damage: wygasa, gdy tura minie bez ataku",b===20,b); }
  s=attack("Donphan",/attacks used by this Pokémon do 120 more/); if(s){ turn(s,1); turn(s,0); const f=s.f; s.f.att=[1,2,3,4,5].map(()=>E("Fighting")); s.f.e=s.f.att.map(c=>c._etype); const a=s.g.legal().find(z=>z.k==="retreat"); if(a){ s.g.act(a.id); for(let n=0;s.g.pend&&n<20;n++) s.g.choose(Array.from({length:Math.max(1,s.g.pend.min||1)},(_,i)=>i)); } ok("boost_damage: znika po zejściu z Aktywnego",s.p.act!==f&&!f.nextB,[!!a,f.nextB]); }
  s=attack("Metagross",/Meteor Mash attack does 60 more/); if(s){ turn(s,1); turn(s,0); const b=again(s); ok("boost_damage: premia nazwanego ataku",b===120,b); }
  s=attack("Budew",/can't play any Item/); if(s){ const it=K("Super Potion"), items=()=>{ s.o.hand=[K("Poké Pad")||K("Ultra Ball"),K("Buddy-Buddy Poffin"),filler,filler,filler].filter(Boolean); return s.g.legal().filter(z=>z.k==="trainer").length; }; turn(s,1); const a=items(); turn(s,0); turn(s,1); const b=items(); ok("item_lock: brak Itemów tylko w następnej turze rywala",a===0&&b>0,[a,b]); }
  const hitBack=(name,re,atk,setup)=>{ const s=attack(name,re,setup); if(!s) return null; s.f.c=Object.assign({},s.f.c,{hp:900}); const go=()=>{ s.o.act.c=atk; s.f.dmg=0; power(s.o.act,atk.at[0].cost); const a=s.g.legal().find(z=>z.k==="attack"); if(!a) return null; s.g.act(a.id); while(s.g.pend) s.g.autoChoose(); return s.f.dmg; }; turn(s,1); const a=go(); turn(s,0); turn(s,1); const b=go(); return [a,b,s.L.slice(-3)]; };
  const at=(n,x)=>plain(n,Object.assign({at:[{n:"Cios",cost:["Colorless"],dmg:"50",e:""}],_atks:null},x)), blow=(base,x)=>{ const src=CARDS.find(c=>c.c==="P"&&c._atks&&c._atks.length===1&&c._atks[0].base>=50&&!(c._atks[0].e||"")&&!(c.ab||[]).length&&c.stage===base&&!c.ex&&!c.mega&&!/^(Iron|Hop's|Cynthia's)/.test(c.n)&&!(c.t||[]).includes("Colorless")); return src?Object.assign({},src,{hp:900}):null; };
  const bas=blow("Basic"), evo=blow("Stage 1");
  r=hitBack("Archaludon",/attacks from Basic Pokémon/,bas); if(r) ok("prevent_damage: Basic nic nie zadaje, po turze już tak",r[0]===0&&r[1]>0,r);
  r=hitBack("Archaludon",/attacks from Basic Pokémon/,evo); if(r) ok("prevent_damage (Basic): Ewolucja zadaje obrażenia",r[0]>0,r);
  r=hitBack("Manectric",/attacks from Evolution Pokémon/,evo); if(r) ok("prevent_damage: Evolution",r[0]===0&&r[1]>0,r);
  r=hitBack("Iron Moth",/attacks from Ancient Pokémon/,bas); if(r) ok("prevent_damage (Ancient): zwykły Basic zadaje obrażenia",r[0]>0,r);
  { const s=attack("Iron Moth",/attacks from Ancient Pokémon/); if(s) ok("prevent_damage (Ancient): tarcza przypięta do Pokémona",s.f.shield&&s.f.shield.kind==="ancient"&&s.f.shield.a1===1,s.f.shield); }
  { const s=attack("Metapod",/if that damage is 60 or less/); if(s) ok("prevent_damage: próg obrażeń",s.f.shield&&s.f.shield.kind==="le"&&s.f.shield.n===60,s.f.shield); }

  /* 4. may_use */
  const ability=(name,re,setup,answer)=>{ const x=need(name,re); if(!x) return null; const s=prep(x,(g,p,o)=>{ p.att=-1; if(setup) setup(g,p,o); }); s.can=()=>s.g.legal().filter(z=>z.k==="ability"&&z.f===s.f); const a=s.can()[0]; s.none=!a; s.asks=[]; if(!a) return s; window.FLOWX.last=null; s.g.act(a.id); for(let n=0;s.g.pend&&n<20;n++){ s.asks.push(s.g.pend.title); s.g.choose(answer?answer(s.g.pend):[0]); } s.flow=!!window.FLOWX.last&&window.FLOWX.last.c===x.c; return s; };
  s=ability("Wishiwashi ex",/Heal 50 damage/,(g,p)=>{ p.act.dmg=80; }); if(s) ok("may_use: Aktywny – leczy 50 przez flow, raz na turę",s.flow&&s.f.dmg===30&&!s.can().length,[s.none,s.flow,s.f.dmg]);
  s=ability("Wishiwashi ex",/Heal 50 damage/,(g,p)=>{ const f=p.act; f.dmg=80; p.act=p.bench[0]; p.bench[0]=f; }); if(s) ok("may_use: na Ławce niedostępna",!s.g.legal().some(z=>z.k==="ability"&&/Wishiwashi/.test(z.label)),s.g.legal().map(z=>z.label));
  s=ability("Mega Kangaskhan ex",/Draw 2 cards/,hand(1)); if(s) ok("may_use: Run Errand dobiera 2 i zużywa limit nazwy",s.flow&&s.p.hand.length===3&&s.p.abT&&Object.keys(s.p.abT).includes("Run Errand"),[s.none,s.flow,s.p.hand.length,s.p.abT]);
  s=ability("Shuckle",/Heal 30 damage/,(g,p)=>{ p.act.dmg=50; }); if(s) ok("may_use: bez wymaganej Energii niedostępna",s.none,s.asks);
  s=ability("Shuckle",/Heal 30 damage/,(g,p)=>{ p.act.dmg=50; power(p.act,["Grass"]); }); if(s) ok("may_use: z Energią leczy 30",s.flow&&s.f.dmg===20,[s.none,s.flow,s.f.dmg]);
  s=ability("Azumarill ex",/Move an Energy/,(g,p)=>{ power(p.bench[0],["Water","Fire"]); }); if(s) ok("may_use: przeniesienie Energii bez limitu użyć",s.flow&&s.f.att.length===1&&s.can().length>0,[s.none,s.flow,s.f.att.length,s.can().length]);
  s=ability("Dragonair",/Evolution Pokémon, reveal/,(g,p)=>{ p.hand=[]; }); if(s) ok("may_use: bramka Energii w drzewie – bez Energii brak wyszukiwania",s.p.hand.length===0,[s.none,s.p.hand.length]);
  s=ability("Dragonair",/Evolution Pokémon, reveal/,(g,p)=>{ p.hand=[]; power(p.act,["Water"]); }); if(s) ok("may_use: z Energią bierze Ewolucję",s.flow&&s.p.hand.length===1&&s.p.hand[0].stage!=="Basic",[s.none,s.flow,s.p.hand.map(c=>c.n)]);
  s=ability("Teal Mask Ogerpon ex",/attach a Basic/,(g,p)=>{ p.hand=[E("Grass")]; }); if(s) ok("did: Teal Dance przyłącza i dobiera 1",s.flow&&s.f.att.length===1&&s.p.hand.length===1,[s.none,s.flow,s.f.att.length,s.p.hand.length]);
  s=ability("Hydrapple ex",/heal 30 damage from that/,(g,p)=>{ p.hand=[E("Grass")]; p.act.dmg=100; p.bench[0].dmg=30; }); if(s) ok("did: Ripening Charge leczy tego, komu przyłączono",s.flow&&[s.f,...s.p.bench].some(f=>f.att.length===1&&f.dmg===(f===s.f?70:0))&&[s.f,...s.p.bench].reduce((k,f)=>k+f.att.length,0)===1,[s.none,s.flow,s.asks,s.f.dmg,s.p.bench.map(f=>[f.dmg,f.att.length])]);
  s=ability("Dudunsparce",/Run|draw 3 cards/,hand(0)); if(s) ok("did: Run Away Draw dobiera 3 i wraca do talii",s.flow&&s.p.hand.length===3&&s.p.act!==s.f&&!s.p.bench.includes(s.f),[s.none,s.flow,s.p.hand.length]);
  s=ability("Vivillon",/bottom of their deck/,(g,p,o)=>{ o.hand=[filler,filler]; }); if(s) ok("did: Grand Wing – rywal dobiera 4",s.flow&&s.o.hand.length===4,[s.none,s.flow,s.o.hand.length]);
  s=ability("Toxtricity",/place 2 damage counters/,(g,p)=>{ p.bench[0]=mk(g,K("Pecharunt")||filler); p.bench[0].c=Object.assign({},p.bench[0].c,{t:["Darkness"]}); p.deck.push(D); }); if(s) ok("did: Sinister Surge – Energia i 2 znaczniki",s.flow&&s.p.bench.some(f=>f.att.length===1&&f.dmg===20),[s.none,s.flow,s.p.bench.map(f=>[f.att.length,f.dmg])]);
  { const x=need("Hydrapple ex",/heal 30 damage from that/); if(x){ const s=prep(x,(g,p)=>{ p.act.dmg=0; }); s.g.endTurn(); while(s.g.pend) s.g.autoChoose(); s.g.startTurn(); s.g.setActor(0); const o=s.o; o.act=Object.assign(mk(s.g,x.c),{owner:o}); o.act.dmg=100; o.hand=[E("Grass"),E("Grass"),E("Grass"),E("Grass")]; const n=s.L.length; s.g.botTurn(); while(s.g.pend) s.g.autoChoose();
      const k=s.L.slice(n).filter(t=>/Basic Grass Energy → /.test(t)).length; ok("bot: zdolność z attach najwyżej raz na turę",k===1,[k,s.L.slice(n,n+12)]); } }
  return W; })())`));
for (const [n, c, d] of res) T(n, c, d);

/* ---- C: pokrycie i nietykalność starego toru ---- */
console.log("C. pokrycie");
const cov = JSON.parse(ev(P, `JSON.stringify((()=>{ const n=()=>{ window.FLOWX.cmp=new WeakMap(); const S=new Set(); for(const c of CARDS){ const F=window.cardToFlow(c); F.effects.forEach((e,i)=>{ if(window.FLOWX.compile(c,e,"auto").ok) S.add(c.k+"|"+i); }); } return S; };
  const on=n(); window.CFFC.off=true; const off=n(); window.CFFC.off=false; return {on:on.size,off:off.size,lost:[...off].filter(k=>!on.has(k)).length}; })())`));
T(`Fala C tylko dodaje pokrycie (${cov.off} -> ${cov.on})`, cov.lost === 0 && cov.on > cov.off, cov);
console.log(bad ? `fala-c: ${bad}/${all} BŁĘDÓW` : `fala-c: OK (${all})`);
process.exit(bad || res.length < 40 ? 1 : 0);
