// cf11-lasting-test.js – CF1.1 P5: okna `lasting` (fuzja do pól silnika: sand/trap), adapter (zdarzenie bramki -> lasting.ev), rejestr ogólny f.ls{k,ev,T0,T1,c,bind,body,src} pod FLOWX.lsGen.
// node cf11-lasting-test.js                 → część A (jednostkowa: adapter + flow-cf11-ls.js)
// node cf11-lasting-test.js STRONA          → + część E (silnik: L1–L11 + trap; tor stary = brak zapisanego flow, tor flow = zapisany flow z adaptera)
// Środowisko (Docker): SITE=/site, ML=/ml, D=/d (gold/silver; bez /d część gold pominięta). Wynik: „WYNIK: wszystkie testy przeszły (...)”.
// UWAGA: flow-eq NIE zapisuje `sand` w odcisku stanu (F(f)) – równoważność z torem starym dowodzi tylko ten test (L1/L8), nie flow-eq.
const path=require("path"), fs=require("fs");
const ML=process.env.ML||path.join(__dirname,"..");
const AD=require(path.join(ML,"flow-cf11-adapter.js")); const LS=require(path.join(ML,"flow-cf11-ls.js"));
let ok=0, bad=0; const fails=[];
const T=(name,cond,detail)=>{ if(cond) ok++; else { bad++; fails.push(name+(detail!==undefined?" | "+String(detail).slice(0,420):"")); } };
const eqv=(name,a,b)=>T(name+" (jest "+JSON.stringify(a)+", ma być "+JSON.stringify(b)+")",JSON.stringify(a)===JSON.stringify(b));
const clone=o=>JSON.parse(JSON.stringify(o));

/* ===== v2 do testów ===== */
const ATK_DECL={subject:"defender",predicate:"attack_declared"};
const HEADS0={subject:"any",predicate:"cmp",var:"heads",op:"==",value:0}, TAILS1={subject:"any",predicate:"cmp",var:"tails",op:">=",value:1};
const cmp=(v,op,value)=>({subject:"any",predicate:"cmp",var:v,op,value});
const SAND=(card,n,cond)=>({id:"t_sand",card,kind:"attack",when:{type:"lasting",window:"opp_next_turn"},flip:{n},condition:ATK_DECL,effects:[{i:0,sentence:1,target:"defender",action:"attack_fails",condition:cond}]});
const TRAP={id:"t_trap",card:"Dusknoir",kind:"attack",when:{type:"lasting",window:"opp_next_turn"},effects:[{i:0,sentence:0,target:"defender",action:"lock",what:"retreat"}]};
const ANNI={id:"t_anni",card:"Annihilape",kind:"attack",when:{type:"lasting",window:"own_next_turn"},effects:[{i:0,sentence:0,target:"this_pokemon",action:"lock",what:"specific_attack",name:"Impact Blow"}]};
const WEAK={id:"t_weak",card:"Flutter Mane",kind:"attack",when:{type:"lasting",window:"opp_next_turn"},effects:[{i:0,sentence:0,target:"defender",action:"reduce_damage",n:30,before_weakness:true}]};
const DMGD={id:"t_dmgd",card:"Mega Slowbro ex",kind:"attack",when:{type:"lasting",window:"opp_next_turn"},condition:{subject:"this_pokemon",predicate:"damaged_by_attack"},effects:[{i:0,sentence:1,target:"attacker",action:"counters",n:12}]};
const SITE=process.env.SITE||path.resolve(__dirname,"..",".."); let CJ={}; try{ for(const c of JSON.parse(fs.readFileSync(path.join(SITE,"data/cards.json"),"utf8")).cards) CJ[c.k]=c; }catch(e){}
const conv=(x,k,name)=>AD.fromV2(x,CJ[k]||{k:k||"kx",n:x.card},{name:name||"A"});
const opsOf=r=>(r.effect?r.effect.nodes:[]).filter(n=>n.cat!=="trigger").map(n=>n.op);
const preOps=(eff)=>LS.pre(eff).nodes.filter(n=>n.cat!=="trigger").map(n=>n.op);
const setFlag=v=>{ globalThis.FLOWX={lsGen:!!v}; LS.fuseOff=false; };

/* ===== A1: adapter – zdarzenie bramki -> lasting.ev (U4) ===== */
{ const r=conv(SAND("Sandygast",1,HEADS0),"0636a64405","Sand Attack");
  const l=r.effect.nodes.find(n=>n.op==="lasting");
  T("adapter w176-kształt: status ok",r.status==="ok",JSON.stringify(r.reasons));
  eqv("adapter: ops = damage(bazowe 10), lasting, flip, gate, attack_fails (bez dublowania bramki zdarzeniowej)",opsOf(r),["damage","lasting","flip","gate","attack_fails"]);
  T("adapter: lasting.p.ev=attack_declared, who=defender, until opp_turn_end, bind defender",l&&l.params.ev==="attack_declared"&&l.params.who==="defender"&&l.params.until==="opp_turn_end"&&l.params.bind==="defender",JSON.stringify(l&&l.params));
  T("adapter: exec.blockers nie zawiera pred:attack_declared",!r.exec.blockers.includes("pred:attack_declared"),JSON.stringify(r.exec));
  T("adapter: żaden węzeł gate nie ma predykatu zdarzeniowego",!r.effect.nodes.some(n=>n.op==="gate"&&/attack_declared|damaged_by_attack/.test(JSON.stringify(n.params.g))));
  /* bramka mieszana: stan + zdarzenie -> zdarzenie do ev, stan zostaje */
  const mix=SAND("Sandygast",1,HEADS0); mix.condition={op:"AND",args:[ATK_DECL,{subject:"defender",predicate:"is_basic"}]};
  const rm=conv(mix); const lm=rm.effect.nodes.find(n=>n.op==="lasting"); const gm=rm.effect.nodes.filter(n=>n.op==="gate");
  T("adapter: bramka mieszana (AND zdarzenie+stan): ev podniesione, stan zostaje w bramce",lm.params.ev==="attack_declared"&&gm.length>=1&&gm.some(n=>n.params.g.predicate==="is_basic")&&!gm.some(n=>JSON.stringify(n.params.g).includes("attack_declared")),JSON.stringify(gm.map(n=>n.params.g)));
  T("adapter: bramka mieszana – blockers bez pred:attack_declared i bez pred:is_basic",!rm.exec.blockers.some(b=>/pred:/.test(b)),JSON.stringify(rm.exec.blockers));
  /* zdarzenie w OR / NOT: NIE podnosimy (zostaje blocker) */
  const orr=SAND("Sandygast",1,HEADS0); orr.condition={op:"OR",args:[ATK_DECL,{subject:"defender",predicate:"is_basic"}]};
  const ro=conv(orr); T("adapter: zdarzenie w OR nie jest podnoszone (blocker pred:attack_declared zostaje, lasting bez ev)",ro.exec.blockers.includes("pred:attack_declared")&&!ro.effect.nodes.find(n=>n.op==="lasting").params.ev,JSON.stringify(ro.exec.blockers));
  /* damaged_by_attack */
  const rd=conv(DMGD,"f497de31f3","Shellnado Spin"); const ld=rd.effect.nodes.find(n=>n.op==="lasting");
  T("adapter: damaged_by_attack -> lasting.ev=damaged_by_attack, who=this_pokemon, bind this_instance",ld.params.ev==="damaged_by_attack"&&ld.params.who==="this_pokemon"&&ld.params.bind==="this_instance",JSON.stringify(ld.params));
  eqv("adapter: damaged_by_attack ops (damage bazowy + lasting + counters_v11)",opsOf(rd),["damage","lasting","counters_v11"]);
  /* poza lasting predykat zdarzeniowy w bramce zostaje (i jest odrzucany przez słownik bramek) */
  const out=SAND("Sandygast",1,HEADS0); out.when={type:"on_use"}; const rx=conv(out);
  T("adapter: attack_declared poza lasting NIE jest podnoszony (blocker zostaje)",rx.exec.blockers.includes("pred:attack_declared")&&!rx.effect.nodes.some(n=>n.op==="lasting"),JSON.stringify(rx.exec.blockers));
  /* m08/m09/m48 bez zmian (bez ev) */
  for(const [n,x] of [["m09 trap",TRAP],["m08 weak",WEAK],["m48 own_next_turn",ANNI]]){ const rr=conv(x); const ll=rr.effect.nodes.find(q=>q.op==="lasting"); T("adapter: "+n+" – lasting bez ev/who",ll&&!("ev" in ll.params)&&!("who" in ll.params),JSON.stringify(ll&&ll.params)); } }

/* ===== A2: gold/silver z /d – kształty realnych wpisów ===== */
if(fs.existsSync("/d/cardflow-gold-v2.json")&&fs.existsSync("/d/cardflow-silver-v2d.json")){
  const g=JSON.parse(fs.readFileSync("/d/cardflow-gold-v2.json","utf8")), s=JSON.parse(fs.readFileSync("/d/cardflow-silver-v2d.json","utf8"));
  const w=g.find(x=>x.id==="w176"), m9=s.find(x=>x.id==="m09"), m48=s.find(x=>x.id==="m48"), m8=s.find(x=>x.id==="m08");
  const rw=conv(w,"0636a64405","Sand Attack"), r9=conv(m9,"3adcf62323","Shadow Bind");
  eqv("gold w176: ops po adapterze",opsOf(rw),["damage","lasting","flip","gate","attack_fails"]);
  eqv("gold w176: po fuzji (CF11L.pre) = [damage, listen_attack]",preOps(rw.effect),["damage","listen_attack"]);
  eqv("silver m09: po fuzji = [damage, lock]",preOps(r9.effect),["damage","lock"]);
  eqv("silver m48: bez fuzji (zostaje lasting, lock_v11)",preOps(conv(m48,"d15c555d0b","Impact Blow").effect).filter(o=>o!=="damage"),["lasting","lock_v11"]);
  eqv("silver m08: bez fuzji (U3: weak po P7)",preOps(conv(m8).effect).filter(o=>o!=="damage"),["lasting","reduce_damage"]); }

/* ===== A3: CF11L.pre – fuzje i odrzucenia (flaga WYŁ.) ===== */
{ setFlag(false);
  const fz=(n,cond)=>preOps(conv(SAND("X",n,cond)).effect);
  eqv("fuzja n=1 heads==0 -> listen_attack",fz(1,HEADS0),["listen_attack"]);
  eqv("fuzja n=1 tails>=1 -> listen_attack",fz(1,TAILS1),["listen_attack"]);
  eqv("fuzja n=1 tails!=0 -> listen_attack",fz(1,cmp("tails","!=",0)),["listen_attack"]);
  eqv("fuzja n=2 tails>=1 (Octillery) -> listen_attack",fz(2,TAILS1),["listen_attack"]);
  eqv("fuzja n=2 heads<2 -> listen_attack",fz(2,cmp("heads","<",2)),["listen_attack"]);
  eqv("BRAK fuzji n=2 heads==0 (to „obie reszki”, nie „którakolwiek”) -> lasting zostaje",fz(2,HEADS0),["lasting","flip","gate","attack_fails"]);
  eqv("BRAK fuzji n=1 heads>=1 (odwrotna bramka) -> lasting zostaje",fz(1,cmp("heads",">=",1)),["lasting","flip","gate","attack_fails"]);
  eqv("BRAK fuzji n=3 -> lasting zostaje",fz(3,cmp("tails",">=",1)),["lasting","flip","gate","attack_fails"]);
  const lp=conv(SAND("X",1,HEADS0)).effect; const f1=LS.pre(lp); const n1=f1.nodes.find(n=>n.op==="listen_attack");
  T("listen_attack: params {flip:1,fail:any_tails}, zachowany wyzwalacz onAttack i krawędź",n1&&n1.params.flip===1&&n1.params.fail==="any_tails"&&f1.nodes.some(n=>n.op==="onAttack")&&f1.edges.length===1,JSON.stringify([n1&&n1.params,f1.edges]));
  T("oryginał efektu nietknięty (kopia)",lp.nodes.some(n=>n.op==="lasting")&&lp.nodes.length===5);
  const tp=LS.pre(conv(TRAP).effect).nodes.find(n=>n.op==="lock"); eqv("fuzja trap: lock{retreat, defending, opp_next}",tp&&tp.params,{what:"retreat",who:"defending",turn:"opp_next"});
  T("CF11L.pre dla efektu bez lasting zwraca TEN SAM obiekt",(e=>LS.pre(e)===e)({nodes:[{id:"n1",cat:"trigger",op:"onAttack"}],edges:[]}));
  const mm=conv(ANNI).effect; T("m48-kształt (own_next_turn, specific_attack): pre zwraca ten sam obiekt (bez fuzji)",LS.pre(mm)===mm);
  /* lasting z ev, ale flaga WYŁ. -> bez zmian (kompilator: blok lasting niezaimplementowany) */
  const ld=conv(DMGD,"f497de31f3","Shellnado Spin").effect; ld.nodes=ld.nodes.filter(n=>n.op!=="damage"); ld.edges=[{from:"n1",out:"flow",to:ld.nodes.find(n=>n.op==="lasting").id,in:"flow"},{from:ld.nodes.find(n=>n.op==="lasting").id,out:"flow",to:ld.nodes.find(n=>n.op==="counters_v11").id,in:"flow"}]; T("flaga WYŁ.: lasting{ev:damaged_by_attack} bez zmian",LS.pre(ld)===ld);
  /* flaga WŁ.: lasting_reg z ciałem */
  setFlag(true); const reg=LS.pre(ld); const rn=reg.nodes.find(n=>n.op==="lasting_reg");
  T("flaga WŁ.: lasting{ev:damaged_by_attack} -> lasting_reg z ciałem [counters_v11], ",rn&&rn.params.ev==="damaged_by_attack"&&rn.params.body.length===1&&rn.params.body[0].n.op==="counters_v11"&&reg.nodes.filter(n=>n.cat!=="trigger").map(n=>n.op).join()==="lasting_reg",JSON.stringify(rn&&rn.params));
  T("lasting_reg: regOk(attack) = true, regOk(ability) = false",LS.regOk(rn,"attack")&&!LS.regOk(rn,"ability"));
  const rej=(name,fn)=>{ const e=clone(reg); const q=e.nodes.find(n=>n.op==="lasting_reg"); fn(q.params); const w=LS.regWhy(q,"attack"); T("lasting_reg odrzucone: "+name+" ("+w+")",w!==""); };
  rej("zła para ev/bind",p=>{ p.bind="defender"; }); rej("okno until_leaves_active poza słownikiem? (nieznane okno)",p=>{ p.window="while_in_play"; });
  rej("counters przy attack_declared",p=>{ p.ev="attack_declared"; p.bind="defender"; }); rej("counters n=0",p=>{ p.body[0].n.params.n=0; });
  rej("counters tgt chosen",p=>{ p.body[0].n.params.tgt="chosen"; }); rej("puste ciało",p=>{ p.body=[]; });
  rej("draw w ciele",p=>{ p.body.push({n:{cat:"effect",op:"draw",params:{n:1}},then:null,else:null}); });
  rej("choice/may w ciele",p=>{ p.body.push({n:{cat:"if",op:"may",params:{i:1}},then:[],else:[]}); });
  rej("dwa flip",p=>{ p.ev="attack_declared"; p.bind="defender"; p.body=[{n:{cat:"effect",op:"flip",params:{n:1}}},{n:{cat:"effect",op:"flip",params:{n:1}}}]; });
  rej("gate heads bez rzutu",p=>{ p.ev="attack_declared"; p.bind="defender"; p.body=[{n:{cat:"if",op:"gate",params:{g:HEADS0}},then:[{n:{cat:"effect",op:"attack_fails",params:{tgt:"defender"}},then:null,else:null}],else:[]}]; });
  rej("gate z subject spoza any (defender is_basic)",p=>{ p.ev="attack_declared"; p.bind="defender"; p.body=[{n:{cat:"effect",op:"flip",params:{n:1}}},{n:{cat:"if",op:"gate",params:{g:{subject:"defender",predicate:"is_basic"}}},then:[],else:[]}]; });
  /* ten sam attack_declared: wariant n=2 heads==0 przy fladze WŁ. dostaje ciało (ogólny rejestr go obsłuży), przy WYŁ. – lasting */
  const odd=conv(SAND("X",2,HEADS0)).effect; const ro=LS.pre(odd); T("flaga WŁ.: niefuzowalne n=2 heads==0 -> lasting_reg (ciało: flip, gate, attack_fails)",ro.nodes.some(n=>n.op==="lasting_reg")&&LS.regOk(ro.nodes.find(n=>n.op==="lasting_reg"),"attack"),JSON.stringify(ro.nodes.map(n=>n.op)));
  setFlag(false); const odd2=conv(SAND("X",2,HEADS0)).effect; T("flaga WYŁ.: to samo -> bez zmian (lasting)",LS.pre(odd2)===odd2); }
T("span(): opp_next_turn [T+1,T+1], own_next_turn [T+2,T+2], until_end_of_turn [T,T], until_leaves_active [T,∞)",JSON.stringify([LS.span("opp_next_turn",5),LS.span("own_next_turn",5),LS.span("until_end_of_turn",5)])==="[[6,6],[7,7],[5,5]]"&&LS.span("until_leaves_active",5)[1]===Infinity);
setFlag(false);

/* ===================== część E: silnik ===================== */
async function engineParts(){
  const {loadPage,ev,ready}=require("./flow-node.js");
  let html=fs.readFileSync(process.argv[2],"utf8");
  const a2="function flip(why){ const h=r()<.5;";
  if(html.split(a2).length!==2) throw new Error("kotwica testowa (flip)");
  html=html.replace(a2,"function flip(why){ const h=(globalThis.__FF&&globalThis.__FF.length)?globalThis.__FF.shift():r()<.5;");
  const tmp=path.join(require("os").tmpdir(),"cf11-lasting-stg.html"); fs.writeFileSync(tmp,html);
  const P=loadPage(tmp); await ready(P);
  const hasP5=ev(P,"typeof CF11L!=='undefined'&&typeof FX_OPS.listen_attack==='function'");
  /* flow z adaptera (zapisane, approved:true) */
  const mk=(x,k,nm)=>{ const r=conv(x,k,nm); if(r.status!=="ok") throw new Error("adapter: "+x.id+" "+JSON.stringify(r.reasons)); const f=clone(r.flow); f.approved=true; return f; };
  const SANDY="0636a64405", OCT="24f0d779b8", DUSK="3adcf62323", SLOW="f497de31f3";
  const FL={ sand:mk(SAND("Sandygast",1,HEADS0),SANDY,"Sand Attack"), oct:mk(SAND("Octillery",2,TAILS1),OCT,"Jet of Ink"), trap:mk(TRAP,DUSK,"Shadow Bind"),
    regdmg:mk(DMGD,SLOW,"Shellnado Spin"), odd:mk(SAND("Octillery",2,HEADS0),OCT,"Jet of Ink"), anni:mk(ANNI,"d15c555d0b","Impact Blow") };
  FL.listen={schema:"cardflow/v1.1",ir:"1.1g",cardKey:SLOW,cardName:"Mega Slowbro ex",approved:true,effects:[{id:"e1",kind:"attack",name:"Shellnado Spin",status:"full",
    nodes:[{id:"n1",cat:"trigger",op:"onAttack",params:{},st:"ok"},{id:"n2",cat:"effect",op:"listen_damaged",params:{n:12,ko:true},st:"ok"}],edges:[{from:"n1",out:"flow",to:"n2",in:"flow"}]}]};
  P.__flows=JSON.stringify(FL);
  ev(P,`globalThis.__CT=(function(){
  const strip=s=>String(s).replace(/<[^>]+>/g,"");
  const mk=(p,c,T)=>({c,att:[],e:[],dmg:0,in:T,ev:-1,tool:null,rest:-1,owner:p,st:{sp:null,poison:false,burn:false,parT:-1}});
  const ener=t=>CARDS.find(x=>x.basicE&&x._etype===t);
  const nmC=(n,pred)=>CARDS.find(x=>x.n===n&&(!pred||pred(x)));
  const K=k=>CARDS.find(c=>c.k===k);
  const addE=(f,t,k)=>{ for(let i=0;i<k;i++){ const e=ener(t); f.att.push(e); f.e.push(e._etype); } };
  const rival=(p,T)=>{ let b=null; for(const c of CARDS){ if(c.c!=="P"||c.stage!=="Basic"||!!c.ex||c.mega||c.hp<130||c.ab) continue; const a=(c.at||[]).find(a=>(a.cost||[]).length<=2&&/^[0-9]+$/.test(a.d||"")&&!a.e&&+a.d>=20&&+a.d<=60); if(a&&(!b||c.hp>b.c.hp)) b={c,a}; } const f=mk(p,b.c,T); for(const t of b.a.cost) addE(f,t==="Colorless"?"Fire":t,1); addE(f,"Fire",6); f.__atk=b.a.n; return f; };
  const start=(seed)=>{ const L=[]; const log={push(x){ L.push(strip(x)); }}; const mkSide=td=>{ const s=duelSide(tdDeck(td)); s.W=Object.assign({},BOTW_DEF); return s; };
    const g=makeGame(mkSide(0),mkSide(1),seed,log); for(const p of g.P) g.setupSide(p); g.finishSetup();
    for(let i=0;i<12;i++){ g.startTurn(); if(g.cur===0&&g.T>=2) break; g.botTurn(); g.endTurn(); }
    if(g.cur!==0) throw new Error("nie moja tura"); g.setActor(0); return {g,L}; };
  const drain=g=>{ for(let i=0;g.pend;i++){ if(i>40) throw new Error("PEND nie schodzi"); g.autoChoose(); } };
  const doAtk=(g,name)=>{ const a=g.legal().find(x=>x.k==="attack"&&x.label.startsWith("Atak "+name+" ")); if(!a) throw new Error("brak ataku "+name+" | "+g.legal().map(x=>x.label).join(" / ")); g.act(a.id); drain(g); };
  const nextTurn=g=>{ g.endTurn(); g.startTurn(); g.setActor(g.cur); };
  const giveHand=(p,names)=>{ p.hand=names.map(n=>Object.assign({},nmC(n))); };
  const play=(g,p,name,chooser)=>{ const i=p.hand.findIndex(c=>c&&c.n===name); const a=g.legal().find(x=>x.k==="trainer"&&x.hi===i); if(!a) throw new Error("brak "+name+" | "+g.legal().map(x=>x.label).join(" / ")); g.act(a.id); for(let k=0;g.pend;k++){ if(k>10) throw new Error("PEND"); const P0=g.pend; let ix=chooser?P0.options.findIndex(chooser):-1; if(ix<0) ix=0; g.choose([ix]); } };
  const used=c=>Object.keys(FLOWX.used||{}).filter(k=>k.indexOf(c.k+"|")===0).length;
  const reset=o=>{ FLOWX.saved.clear(); FLOWX.test.clear(); FLOWX.used={}; FLOWX.warns={}; FLOWX.last=null; FLOWX.lsGen=!!o.lsGen; CF11L.fuseOff=!!o.fuseOff; };
  const evoPair=()=>{ for(const B of CARDS){ if(B.c!=="P"||B.stage!=="Basic"||B.ex||B.ab) continue; for(const E of CARDS){ if(E.c==="P"&&E.stage==="Stage 1"&&E.ev===B.n&&!E.ex){ const a=(E.at||[]).find(a=>(a.cost||[]).length<=3&&/^[0-9]+$/.test(a.d||"")&&!a.e); if(a) return {B,E,a}; } } } return null; };
  const API={
    compile(o){ reset(o); const fl=JSON.parse(__flows)[o.flow]; const r=FLOWX.compile(K(fl.cardKey),JSON.parse(JSON.stringify(fl.effects[0])),"zapisany"); return {ok:!!r.ok,why:r.why||"",ops:r.ops||[]}; },
    /* o: {seed,key,atk,flow,lsGen,fuseOff,mode,ff,koLeft(=hp-X po dmg ataku),hp,fork} */
    run(o){ const {g,L}=start(o.seed||11); const p=g.P[0], q=g.P[1]; p.hand=p.hand.filter(Boolean).slice(0,6);
      reset(o); const fl=o.flow?JSON.parse(__flows)[o.flow]:null; if(fl) FLOWX.saved.set(fl.cardKey,fl); globalThis.__FF=(o.ff||[]).slice();
      const C=K(o.key); const me=mk(p,C,0); const at=C.at.find(a=>a.n===o.atk); for(const t of at.cost) addE(me,t==="Colorless"?"Fire":t,1); addE(me,"Fire",2); p.act=me; p.bench.length=0;
      p.bench.push(mk(p,CARDS.find(x=>x.c==="P"&&x.stage==="Basic"&&x.hp>=60&&!x.ex&&!x.ab&&(x.t||[])[0]==="Water"),0)); p.bench.push(mk(p,CARDS.find(x=>x.c==="P"&&x.stage==="Basic"&&x.hp>=60&&!x.ex&&!x.ab&&(x.t||[])[0]==="Grass"),0));
      let rv; let E=null;
      if(o.mode==="evolve"){ const pr=evoPair(); rv=mk(q,pr.B,0); for(const t of pr.a.cost) addE(rv,t==="Colorless"?"Fire":t,1); addE(rv,"Fire",4); rv.__atk=pr.a.n; E=pr.E; rv.c=Object.assign({},rv.c,{hp:900}); }
      else { rv=rival(q,0); if(o.hp) rv.c=Object.assign({},rv.c,{hp:o.hp}); }
      q.act=rv; q.bench.length=0; q.bench.push(rival(q,0)); q.prizes.length=Math.max(q.prizes.length,4); p.prizes.length=Math.max(p.prizes.length,4);
      if(o.koLeft!=null) rv.dmg=rv.c.hp-o.koLeft; if(o.preLs) me.ls=[{ev:"damaged",T:g.T+1,n:1,c:me.c}];
      g.setActor(0); const n0=L.length; const T0=g.T; doAtk(g,o.atk);
      const reg={T:g.T===T0,sand:rv.sand==null?null:rv.sand-T0,sandN:rv.sandN==null?null:rv.sandN,trap:rv.trap?JSON.stringify({ret:rv.trap.ret-T0,T:rv.trap.T<0?rv.trap.T:rv.trap.T-T0,n:rv.trap.n}):null,ls:(rv.ls||[]).map(e=>({k:e.k||null,ev:e.ev,T0:e.T0==null?null:e.T0-T0,T1:e.T1==null?null:(e.T1===Infinity?"inf":e.T1-T0),body:!!e.body,T:e.T==null?null:e.T-T0})),rvDmg:rv.dmg,rvAlive:q.act===rv||q.bench.includes(rv),lsMe:(me.ls||[]).map(e=>({k:e.k||null,ev:e.ev,T0:e.T0==null?null:e.T0-T0,T1:e.T1==null?null:(e.T1===Infinity?"inf":e.T1-T0),body:!!e.body,T:e.T==null?null:e.T-T0}))};
      let rvNow=q.act, info={};
      const mode=o.mode||"none";
      if(mode==="boss"){ nextTurn(g); giveHand(q,["Boss's Orders"]); play(g,q,"Boss's Orders",opt=>opt.f&&opt.f!==me); info.meOnBench=p.bench.includes(me); info.meActive=p.act===me; info.sandAfterBoss=rv.sand==null?null:rv.sand-T0; info.lsAfterBoss=(rv.ls||[]).length; rvNow=q.act; }
      else if(mode==="switch"){ nextTurn(g); giveHand(q,["Switch","Switch"]); play(g,q,"Switch",opt=>opt.f&&opt.f!==rv); info.sandOnBench=rv.sand==null?null:rv.sand-T0; info.lsOnBench=(rv.ls||[]).length; play(g,q,"Switch",opt=>opt.f===rv); info.back=q.act===rv; info.sandBack=rv.sand==null?null:rv.sand-T0; info.lsBack=(rv.ls||[]).length; rvNow=q.act; }
      else if(mode==="prime"){ nextTurn(g); giveHand(q,["Prime Catcher","Switch"]); play(g,q,"Prime Catcher",opt=>opt.f&&opt.f.owner===q&&opt.f!==rv); if(g.pend) drain(g); info.rvAfterPrime=q.act===rv; info.sandAfterPrime=rv.sand==null?null:rv.sand-T0; play(g,q,"Switch",opt=>opt.f===rv); info.back=q.act===rv; info.sandBack=rv.sand==null?null:rv.sand-T0; info.lsBack=(rv.ls||[]).length; rvNow=q.act; }
      else if(mode==="retreat"){ nextTurn(g); const ra=g.legal().find(x=>x.k==="retreat"); info.retreatLegalFirst=!!ra; if(ra){ g.act(ra.id); drain(g); } info.rvOnBench=q.bench.includes(rv); info.sandOnBench=rv.sand==null?null:rv.sand-T0; giveHand(q,["Switch"]); play(g,q,"Switch",opt=>opt.f===rv); info.back=q.act===rv; info.sandBack=rv.sand==null?null:rv.sand-T0; rvNow=q.act; }
      else if(mode==="evolve"){ nextTurn(g); q.hand.push(Object.assign({},E)); const ea=g.legal().find(x=>x.k==="evolve"); info.canEvolve=!!ea; if(ea){ g.act(ea.id); drain(g); } info.evolved=rv.c.n===E.n; info.sandAfterEvo=rv.sand==null?null:rv.sand-T0; info.lsAfterEvo=(rv.ls||[]).length; rvNow=q.act; }
      else if(mode==="expire"){ nextTurn(g); nextTurn(g); nextTurn(g); rvNow=q.act; }
      else if(mode==="ko"){ nextTurn(g); rvNow=q.act; info.koPromoted=rvNow!==rv; info.newSand=rvNow.sand==null?null:rvNow.sand-T0; }
      else if(mode==="skipnext"){ nextTurn(g); nextTurn(g); rvNow=q.act; }
      else { nextTurn(g); rvNow=q.act; }
      info.retreatLegal=!!g.legal().find(x=>x.k==="retreat"); info.T=g.T-T0;
      const ra=g.legal().find(x=>x.k==="attack"&&x.label.startsWith("Atak "+rvNow.__atk+" ")); if(!ra) return {err:"brak ataku rywala "+rvNow.__atk+" | "+g.legal().map(x=>x.label).join(" / ")};
      const nA=L.length; const meAct=p.act; const d0=p.act.dmg, rd0=rvNow.dmg; g.act(ra.id); drain(g);
      const lines=L.slice(n0).map(x=>x.replace(/\\d+/g,"#"));
      return {reg,info,hit:meAct.dmg-d0,rvSelf:rvNow.dmg-rd0,rvDmg:rvNow.dmg,meDmg:me.dmg,rn:g.rngN(),used:used(C),log:L.slice(n0),logN:lines,attackLines:L.slice(nA),over:!!g.over,
        coin:L.slice(nA).filter(x=>/Rzut monetą/.test(x)).length,failed:L.slice(nA).some(x=>/atak nie dochodzi do skutku/.test(x)),lsKeys:(rvNow.ls||[]).length}; }
  }; return API; })()`);
  const call=(fn,o)=>{ P.__o=JSON.stringify(o||{}); return JSON.parse(ev(P,`JSON.stringify(__CT.${fn}(JSON.parse(__o)))`)); };
  const dbg=r=>JSON.stringify(r).slice(0,520);
  const stripLog=a=>a.filter(x=>!/rzuca (monetą|\d+ monetami) przed atakiem|efekt okna/.test(x));
  const base=(o)=>Object.assign({key:SANDY,atk:"Sand Attack",seed:11},o);
  const SEEDS=[11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30];
  const same=(name,a,b,cols)=>{ const pick=r=>cols.map(c=>[c,r[c]]); T(name,!a.err&&!b.err&&JSON.stringify(pick(a))===JSON.stringify(pick(b)),a.err||b.err||("stary="+dbg(pick(a))+" flow="+dbg(pick(b)))); };
  const ALL=["reg","info","hit","rvSelf","rvDmg","meDmg","rn","log"];

  T("strona zawiera P5 (CF11L, FX_OPS.listen_attack)",hasP5===true);
  if(!hasP5) return;
  /* ---- kompilacja ---- */
  { const c1=call("compile",{flow:"sand"}); T("L1 compile Sandygast: ok, ops zawiera listen_attack, bez lasting",c1.ok&&c1.ops.includes("listen_attack")&&!c1.ops.includes("lasting"),dbg(c1));
    const c2=call("compile",{flow:"oct"}); T("L8 compile Octillery: ok, listen_attack",c2.ok&&c2.ops.includes("listen_attack"),dbg(c2));
    const c3=call("compile",{flow:"trap"}); T("trap compile Dusknoir: ok, lock",c3.ok&&c3.ops.includes("lock")&&!c3.ops.includes("lasting"),dbg(c3));
    const c4=call("compile",{flow:"anni"}); T("L9 compile m48 (own_next_turn, specific_attack): ok:false, powód blok lasting niezaimplementowany albo (od 3.2b) blok rest_self",(!c4.ok&&/lasting/.test(c4.why))||(c4.ok&&(c4.ops||[]).includes("rest_self")),dbg(c4));
    const c5=call("compile",{flow:"odd"}); T("L9 compile n=2 heads==0 (nie fuzowalne, flaga WYŁ.): ok:false, lasting",!c5.ok&&/lasting/.test(c5.why),dbg(c5));
    const c6=call("compile",{flow:"regdmg"}); T("L10 compile lasting{ev:damaged_by_attack} bez flagi: ok:false (zero wpływu na grę)",!c6.ok&&/lasting/.test(c6.why),dbg(c6));
    const c7=call("compile",{flow:"regdmg",lsGen:true}); T("L10 compile ten sam flow z FLOWX.lsGen: ok, lasting_reg",c7.ok&&c7.ops.includes("lasting_reg"),dbg(c7));
    const c8=call("compile",{flow:"odd",lsGen:true}); T("n=2 heads==0 z lsGen: ok, lasting_reg (ciało flip+gate+attack_fails)",c8.ok&&c8.ops.includes("lasting_reg"),dbg(c8));
    const c9=call("compile",{flow:"anni",lsGen:true}); T("L9 m48 z lsGen nadal ok:false (okno own_next_turn bez zdarzenia) albo (od 3.2b) blok rest_self",(!c9.ok&&/lasting/.test(c9.why))||(c9.ok&&(c9.ops||[]).includes("rest_self")),dbg(c9));
    /* attack_declared w zwykłym `if gate` (poza lasting) – odrzucone przez słownik bramek */
    P.__e=JSON.stringify({id:"e",kind:"attack",name:"A",nodes:[{id:"n1",cat:"trigger",op:"onAttack",params:{},st:"ok"},{id:"n2",cat:"if",op:"gate",params:{g:ATK_DECL,src:"v2"},st:"ok",then:null,else:null},{id:"n3",cat:"effect",op:"draw",params:{n:1},st:"ok"}],edges:[{from:"n1",out:"flow",to:"n2",in:"flow"},{from:"n2",out:"then",to:"n3",in:"flow"}]});
    const r=JSON.parse(ev(P,"JSON.stringify((r=>({ok:r.ok,why:r.why}))(FLOWX.compile(null,JSON.parse(__e),'t')))")); T("L9 attack_declared w zwykłym if gate: ok:false (bramka poza słownikiem)",!r.ok&&/bramka|attack_declared|słownik/i.test(r.why||""),dbg(r)); }

  /* ---- L1 Sandygast ≡ stary tor (ziarna 11–30) ---- */
  { let heads=0,tails=0,bad1=[],okN=0;
    for(const seed of SEEDS){ const a=call("run",base({seed,mode:"none"})), b=call("run",base({seed,mode:"none",flow:"sand"}));
      if(a.err||b.err){ bad1.push(seed+":"+(a.err||b.err)); continue; }
      const same1=JSON.stringify(ALL.map(c=>a[c]))===JSON.stringify(ALL.map(c=>b[c])); if(!same1||b.used!==1||a.used!==0) bad1.push(seed+":"+dbg([a.reg,b.reg,a.rn,b.rn,a.used,b.used])); else okN++;
      if(b.failed) tails++; else if(b.coin>=1) heads++; }
    T("L1 Sandygast: flow ≡ stary tor na ziarnach 11–30 (sand,sandN,dmg,rngN,log identyczne; flow użyty 1×, stary 0×) ("+okN+"/"+SEEDS.length+")",okN===SEEDS.length,bad1.slice(0,2).join(" | "));
    T("L1 w zbiorze ziaren wystąpiła i reszka (atak przepada), i orzeł (atak dochodzi): reszki="+tails+", orły="+heads,tails>=1&&heads>=1);
    const b=call("run",base({mode:"none",flow:"sand",ff:[false]})); T("L1 stan po ataku Sandygasta: Obrońca ma sand=T+? (T0+0) i sandN=1; atak rywala: 1 rzut „Sand Attack”, reszka = atak przepada, brak obrażeń",b.reg.sand===0&&b.reg.sandN===1&&b.coin===1&&b.failed&&b.hit===0,dbg([b.reg,b.coin,b.failed,b.hit]));
    const c=call("run",base({mode:"none",flow:"sand",ff:[true]})); T("L1 orzeł: atak dochodzi (obrażenia > 0), 1 rzut",c.coin===1&&!c.failed&&c.hit>0,dbg([c.coin,c.failed,c.hit]));
    const d=call("run",base({mode:"none",flow:"sand",ff:[false]})); T("L1 stan po ataku rywala: sand skasowany (jednorazowy), jak w starym torze",d.lsKeys===0&&JSON.stringify(d.reg)===JSON.stringify(b.reg)); }
  /* ---- L2 KO (i kolejność faz, L11) ---- */
  { for(const seed of [11,12,13]){ const a=call("run",base({seed,mode:"ko",koLeft:10})), b=call("run",base({seed,mode:"ko",koLeft:10,flow:"sand"}));
      same("L2 KO obrońcy (ziarno "+seed+"): flow ≡ stary tor",a,b,ALL);
      T("L2 KO: Obrońca zniknął, nowy Aktywny bez sand i atakuje BEZ rzutu (ziarno "+seed+")",!b.err&&b.reg.rvAlive===false&&b.info.koPromoted&&b.info.newSand===null&&b.coin===0&&b.used===1,dbg([b.reg.rvAlive,b.info,b.coin])); }
    for(const left of [11,12]){ const a=call("run",base({mode:"none",koLeft:left,ff:[false]})), b=call("run",base({mode:"none",koLeft:left,ff:[false],flow:"sand"}));
      same("L11 faza: Obrońca z "+(left-10)+" HP po obrażeniach (przeżywa) dostaje sand w fazie E: flow ≡ stary tor",a,b,ALL);
      T("L11 przeżywa: sand ustawiony po obrażeniach tego samego ataku (reg.sand=0), rzut rywala wykonany",!b.err&&b.reg.sand===0&&b.coin===1,dbg([b.reg,b.coin])); } }
  /* ---- L3 Boss's Orders rywala na mojego Sandygasta ---- */
  for(const ff of [[false],[true]]){ const a=call("run",base({mode:"boss",ff})), b=call("run",base({mode:"boss",ff,flow:"sand"}));
    same("L3 Boss's Orders na Sandygasta (ff "+ff+"): flow ≡ stary tor",a,b,ALL);
    T("L3 po Bossie: Sandygast na Ławce (lsEnd trafił MOJEGO Aktywnego), sand na Obrońcy ZOSTAJE, Obrońca rzuca monetą (ff "+ff+")",!b.err&&b.info.meOnBench&&!b.info.meActive&&b.info.sandAfterBoss===0&&b.coin===1&&b.failed===(ff[0]===false),dbg([b.info,b.coin,b.failed])); }
  /* ---- L4 Switch / Prime Catcher rywala, L5 ucieczka, L6 ewolucja, L7 wygasanie ---- */
  for(const mode of ["switch","prime","retreat"]){ const a=call("run",base({mode})), b=call("run",base({mode,flow:"sand"}));
    same("L4/L5 "+mode+": flow ≡ stary tor",a,b,ALL);
    const gone=mode==="switch"?b.info.sandOnBench===null:mode==="prime"?b.info.sandAfterPrime===null:b.info.sandOnBench===null;
    T("L4/L5 "+mode+": Obrońca zszedł na Ławkę -> sand skasowany (lsEnd), powrót w tej samej turze go NIE przywraca, atak BEZ rzutu",!b.err&&gone&&b.info.back&&b.info.sandBack===null&&b.coin===0&&b.used===1,dbg([b.info,b.coin])); }
  { const a=call("run",base({mode:"evolve"})), b=call("run",base({mode:"evolve",flow:"sand"})); same("L6 ewolucja Obrońcy: flow ≡ stary tor",a,b,ALL);
    T("L6 ewolucja Obrońcy w T+1: lsEnd kasuje sand, atak BEZ rzutu",!b.err&&b.info.canEvolve&&b.info.evolved&&b.info.sandAfterEvo===null&&b.coin===0,dbg([b.info,b.coin])); }
  { const a=call("run",base({mode:"expire"})), b=call("run",base({mode:"expire",flow:"sand"})); same("L7 wygasanie (T+3, rywal nie atakował w T+1): flow ≡ stary tor",a,b,ALL);
    T("L7 w kolejnej turze rywala (T+3) sand nie działa: atak BEZ rzutu",!b.err&&b.info.T===3&&b.coin===0&&!b.failed,dbg([b.info,b.coin])); }
  /* ---- L8 Octillery Jet of Ink (2 monety, „którakolwiek reszka”) ---- */
  { let okN=0,bad8=[]; const O=Object.assign({key:OCT,atk:"Jet of Ink"});
    for(const seed of SEEDS.slice(0,10)){ const a=call("run",Object.assign({},O,{seed,mode:"none"})), b=call("run",Object.assign({},O,{seed,mode:"none",flow:"oct"})); if(!a.err&&!b.err&&JSON.stringify(ALL.map(c=>a[c]))===JSON.stringify(ALL.map(c=>b[c]))&&b.used===1&&b.reg.sandN===2) okN++; else bad8.push(seed+":"+dbg([a.err||a.reg,b.err||b.reg,a.rn,b.rn])); }
    T("L8 Octillery: flow ≡ stary tor (sandN=2, 2 rzuty „Jet of Ink”, rngN) na ziarnach 11–20 ("+okN+"/10)",okN===10,bad8.slice(0,2).join(" | "));
    for(const [ff,failed] of [[[true,true],false],[[true,false],true],[[false,true],true],[[false,false],true]]){ const a=call("run",Object.assign({},O,{mode:"none",ff})), b=call("run",Object.assign({},O,{mode:"none",ff,flow:"oct"}));
      same("L8 Octillery monety "+ff+": flow ≡ stary tor",a,b,ALL); T("L8 monety "+ff+": 2 rzuty, atak "+(failed?"przepada (którakolwiek reszka)":"dochodzi (2 orły)"),!b.err&&b.coin===2&&b.failed===failed,dbg([b.coin,b.failed])); }
    const b=call("run",Object.assign({},O,{mode:"none",ff:[true,true],flow:"oct"})); T("L8 log rejestracji: „rzuca 2 monetami przed atakiem”",b.log.some(x=>/rzuca 2 monetami przed atakiem/.test(x)),dbg(b.log.slice(0,6))); }
  /* ---- trap: Dusknoir Shadow Bind (U3) ---- */
  { const D=Object.assign({key:DUSK,atk:"Shadow Bind",hp:700});
    const a=call("run",Object.assign({},D,{mode:"none"})), b=call("run",Object.assign({},D,{mode:"none",flow:"trap"})); same("trap Dusknoir: flow ≡ stary tor (trap, dmg, log, rngN)",a,b,ALL);
    T("trap: Obrońca ma d.trap {ret:T+1,T:-1,n:0}, w T+1 NIE może się wycofać (legal bez retreat), flow użyty",!b.err&&b.reg.trap===JSON.stringify({ret:1,T:-1,n:0})&&b.info.retreatLegal===false&&b.used===1,dbg([b.reg.trap,b.info,b.used]));
    const c=call("run",Object.assign({},D,{mode:"expire",flow:"trap"})); T("trap: w T+3 Obrońca znów może się wycofać (efekt wygasł)",!c.err&&c.info.retreatLegal===true,dbg(c.info));
    const e=call("run",Object.assign({},D,{mode:"switch",flow:"trap"})), e0=call("run",Object.assign({},D,{mode:"switch"})); same("trap + Switch rywala (ucieczka ze trapu przez efekt karty): flow ≡ stary tor",e0,e,ALL); }
  /* ---- L10 rejestr ogólny pod flagą ---- */
  { const S=Object.assign({key:SLOW,atk:"Shellnado Spin",hp:700}); const cnt=r=>r.log.filter(x=>/dostaje 12 znaczników/.test(x));
    for(const seed of [11,12,13]){ const old=call("run",Object.assign({},S,{seed,mode:"none"})), li=call("run",Object.assign({},S,{seed,mode:"none",flow:"listen"})), rg=call("run",Object.assign({},S,{seed,mode:"none",flow:"regdmg",lsGen:true}));
      T("L10 Mega Slowbro (ziarno "+seed+"): listen_damaged ≡ stary tor (obrażenia atakującego, log trafienia)",!old.err&&!li.err&&old.rvSelf===li.rvSelf&&cnt(old).length===cnt(li).length&&cnt(li).length===1,dbg([old.rvSelf,li.rvSelf,cnt(old),cnt(li)]));
      T("L10 rejestr ogólny (lsGen) ≡ listen_damaged: ten sam rvSelf, ten sam log trafienia, rngN (ziarno "+seed+")",!rg.err&&rg.rvSelf===li.rvSelf&&rg.rvSelf===120&&JSON.stringify(cnt(rg))===JSON.stringify(cnt(li))&&rg.rn===li.rn,dbg([rg.err,rg.rvSelf,li.rvSelf,cnt(rg),cnt(li),rg.rn,li.rn]));
      T("L10 wpis ogólny: klucz k, T0=T1=T+1, ciało, brak starego pola T (ziarno "+seed+")",!rg.err&&rg.reg.lsMe.length===1&&rg.reg.lsMe[0].k===SLOW+"|Shellnado Spin|damaged_by_attack"&&rg.reg.lsMe[0].ev==="damaged"&&rg.reg.lsMe[0].T0===1&&rg.reg.lsMe[0].T1===1&&rg.reg.lsMe[0].body&&rg.reg.lsMe[0].T===null,dbg(rg.reg&&rg.reg.lsMe)); }
    const off=call("run",Object.assign({},S,{mode:"none",flow:"regdmg",lsGen:false})); T("L10 z flagą WYŁ.: flow lasting nie kompiluje się, gra na starym torze – obrażenia atakującego jak stary tor, brak wpisów ogólnych",!off.err&&off.reg.lsMe.every(e=>!e.body)&&off.rvSelf===call("run",Object.assign({},S,{mode:"none"})).rvSelf&&off.used===0,dbg([off.reg.lsMe,off.rvSelf,off.used]));
    const pre=call("run",Object.assign({},S,{mode:"none",flow:"regdmg",lsGen:true,preLs:true})); T("L10 stary wpis {ev:damaged,T,n,c} NIE jest kasowany przez wpis z kluczem k (2 wpisy), oba odpalają (1 + 12 znaczników = 130 obrażeń)",!pre.err&&pre.reg.lsMe.length===2&&pre.reg.lsMe.some(e=>e.T===1&&!e.k)&&pre.reg.lsMe.some(e=>e.k&&e.body)&&pre.rvSelf===130,dbg([pre.reg.lsMe,pre.rvSelf]));
    for(const mode of ["boss","switch","evolve","expire"]){ const a=call("run",Object.assign({},S,{mode})), b=call("run",Object.assign({},S,{mode,flow:"regdmg",lsGen:true})); T("L10 rejestr ogólny ("+mode+") ≡ stary tor co do obrażeń atakującego",!a.err&&!b.err&&a.rvSelf===b.rvSelf,dbg([a.err||a.rvSelf,b.err||b.rvSelf,b.info])); } }
  /* ---- L10b ogólny attack_declared (fuseOff + lsGen) ≡ stary tor ---- */
  { let okN=0,bad=[]; const rows=[];
    for(const [mode,ff] of [["none",[false]],["none",[true]],["boss",[false]],["boss",[true]],["switch",[]],["prime",[]],["retreat",[]],["evolve",[]],["expire",[]],["ko",[]]]){
      const o0=base({mode,ff,koLeft:mode==="ko"?10:undefined}); const a=call("run",o0), b=call("run",Object.assign({},o0,{flow:"sand",lsGen:true,fuseOff:true}));
      const cols=["hit","rvSelf","rvDmg","meDmg","rn","info"]; const ok1=!a.err&&!b.err&&JSON.stringify(cols.map(c=>c==="info"?{T:a.info.T}:a[c]))===JSON.stringify(cols.map(c=>c==="info"?{T:b.info.T}:b[c]))&&JSON.stringify(stripLog(a.attackLines))===JSON.stringify(stripLog(b.attackLines))&&a.coin===b.coin&&a.failed===b.failed;
      if(ok1&&b.used===1) okN++; else bad.push(mode+JSON.stringify(ff)+":"+dbg([a.err||[a.hit,a.coin,a.failed,a.rn],b.err||[b.hit,b.coin,b.failed,b.rn,b.used]])); rows.push(mode); }
    T("L10b Sandygast przez rejestr ogólny (fuzja wyłączona, lsGen) ≡ stary tor w 10 scenariuszach (atak/Boss/Switch/Prime/ucieczka/ewolucja/wygasanie/KO) ("+okN+"/"+rows.length+")",okN===rows.length,bad.slice(0,2).join(" | "));
    const b=call("run",base({mode:"none",ff:[false],flow:"sand",lsGen:true,fuseOff:true})); T("L10b wpis ogólny na Obrońcy: ev=attack_declared, T0=T1=T+1, ciało; brak d.sand (stary tor nie użyty)",!b.err&&b.reg.sand===null&&b.reg.ls.length===1&&b.reg.ls[0].ev==="attack_declared"&&b.reg.ls[0].T0===1&&b.reg.ls[0].T1===1&&b.reg.ls[0].body,dbg(b.reg));
    const c=call("run",base({mode:"switch",flow:"sand",lsGen:true,fuseOff:true})); T("L10b Switch rywala czyści wpis ogólny (lsEnd -> delete f.ls); powrót tą samą turą go nie przywraca",!c.err&&c.info.lsOnBench===0&&c.info.lsBack===0&&c.coin===0,dbg([c.info,c.coin]));
    const d=call("run",base({mode:"none",ff:[false],flow:"sand",lsGen:false,fuseOff:true})); T("L10b bez flagi: fuzja wyłączona -> flow się nie kompiluje, gra na starym torze (sand ustawiony przez stary parser)",!d.err&&d.used===0&&d.reg.sand===0&&d.coin===1,dbg([d.used,d.reg,d.coin])); }
  { /* flaga WŁ., fuzja WŁ.: Sandygast nadal idzie fuzją (sand), nie rejestrem ogólnym */
    const b=call("run",base({mode:"none",ff:[false],flow:"sand",lsGen:true})); T("flaga WŁ. + fuzja: Sandygast nadal przez listen_attack (d.sand), bez wpisu ogólnego",!b.err&&b.reg.sand===0&&b.reg.ls.length===0&&b.used===1,dbg([b.reg,b.used])); }
}
(async()=>{
  if(process.argv[2]){ try{ await engineParts(); }catch(e){ bad++; fails.push("część E: wyjątek "+String(e&&e.message||e).slice(0,400)); } } else console.log("(część E pominięta – brak ścieżki strony)");
  console.log("A+E: "+ok+" ok, "+bad+" błędów");
  if(bad){ for(const f of fails.slice(0,30)) console.log("BŁĄD: "+f); console.log("WYNIK: błędy ("+bad+")"); process.exit(1); }
  console.log("WYNIK: wszystkie testy przeszły ("+ok+" ok)");
})();
