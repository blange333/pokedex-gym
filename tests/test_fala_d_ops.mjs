// test_fala_d_ops.mjs – Fala D: discard_energy, heal, move_card, next_turn_effect. Po `python3 build.py --target all`: node tests/test_fala_d_ops.mjs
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

console.log("A. moduł i rozpoznawanie kształtów");
const resA = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]), C=window.CFFD;
  ok("CFFD obecny", !!C && typeof C.makeRuntime==="function");
  /* discEShape */
  ok("disce: opp_active any", C.discEShape({n:1,type:"any",from:"opp_active"},"attack")?.from==="opp_active");
  ok("disce: opp_active Special", C.discEShape({n:1,type:"Special",from:"opp_active"},"attack")?.et?.sub==="special");
  ok("disce: opp_any:1 trainer", C.discEShape({n:1,type:"any",from:"opp_any:1"},"trainer")?.from==="opp_any");
  ok("disce: self all {L}", C.discEShape({n:99,type:"{L}",from:"self"},"attack")?.et?.pt==="L");
  ok("disce: self+damage compound", C.discEShape({n:99,type:"any",from:"this Pokémon, and this attack does 120 damage to 1 of your opponent's Pokémon",slots:{verb:"discard",what:{kind:"energy",count:99},from:{zone:"mon",owner:"self",ref:"this"},then:{verb:"damage",n:120,target:{zone:"mon",owner:"opp",n:1}}}},"attack")?.then?.n===120);
  ok("disce: self+counters loose", C.discEShape({n:99,type:"any",from:"this Pokémon and place 12 damage counters on 1 of your opponent's Pokémon"},"attack")?.then?.k==="cnt");
  ok("disce: ability odrzucone", C.discEShape({n:1,type:"any",from:"opp_active"},"ability")===null);
  ok("disce: nieznany from odrzucony", C.discEShape({n:1,type:"any",from:"discard"},"attack")===null);
  /* healShape */
  ok("heal: my_active trainer", C.healShape({n:30,target:"my_active"},"trainer")?.pos==="active");
  ok("heal: my_any:1 attack", C.healShape({n:40,target:"my_any:1"},"attack")?.pos==="any");
  ok("heal: my_bench:all", C.healShape({n:100,target:"my_bench:all"},"attack")?.all===true);
  ok("heal: hpLeRemaining", C.healShape({n:99,target:"1 of your Pokémon that has 30 HP or less remaining",slots:{verb:"heal",target:{zone:"mon",owner:"self",n:1,hpLeRemaining:30}}},"trainer")?.hpLe===30);
  ok("heal: ptype each", C.healShape({n:60,target:"each of your {L} Pokémon",slots:{verb:"heal",target:{zone:"mon",owner:"self",n:99,filt:{kind:"pokemon",ptype:["L"]}}}},"trainer")?.mf?.pt==="L");
  ok("heal: both", C.healShape({n:50,target:"each Pokémon",slots:{verb:"heal",target:{zone:"mon",owner:"both",n:99}}},"trainer")?.who==="both");
  ok("heal: ability odrzucone", C.healShape({n:30,target:"my_any:1"},"ability")===null);
  /* moveShape */
  ok("move: selfHand", C.moveShape({slots:{verb:"move",what:{kind:"pokemon",ref:"this",withAttached:true},to:{zone:"hand",owner:"self"}}},"attack")?.k==="selfHand");
  ok("move: selfEHand", C.moveShape({slots:{verb:"move",what:{count:1,kind:"energy",attachedTo:{zone:"mon",owner:"self",ref:"this"}},to:{zone:"hand",owner:"self"}}},"attack")?.k==="selfEHand");
  ok("move: eMove self->bench", C.moveShape({slots:{verb:"move",what:{count:1,kind:"energy"},from:{zone:"mon",owner:"self",ref:"this"},to:{zone:"mon",owner:"self",pos:"bench",n:1}}},"attack")?.k==="eMove");
  ok("move: eMove opp->opp", C.moveShape({slots:{verb:"move",what:{count:1,kind:"energy"},from:{zone:"mon",owner:"opp",n:1},to:{zone:"mon",owner:"opp",other:true,n:1}}},"attack")?.who==="opp");
  ok("move: fromDisc combo", C.moveShape({slots:{verb:"move",what:{kind:"multi",mode:"combination",count:5,upto:true,list:[{kind:"pokemon"},{kind:"energy",sub:"basic"}]},from:{zone:"discard",owner:"self"},to:{zone:"hand",owner:"self"}}},"trainer")?.k==="fromDisc");
  /* nextShape */
  ok("next: Screech", C.nextShape({turn:"my_next",text:"the Defending Pokémon takes 30 more damage from attacks"},"attack")?.k==="scrDef");
  ok("next: Roost", C.nextShape({turn:"my_next",text:"this Pokémon can't retreat"},"attack")?.k==="selfNoRet");
  ok("next: Electivire", C.nextShape({turn:"my_next",text:"your Pokémon can't attack"},"attack")?.k==="restP");
  ok("next: Mabosstiff", C.nextShape({turn:"opp_next",text:"this Pokémon takes 100 more damage from attacks"},"attack")?.k==="scrSelf");
  ok("next: Evolution Jammer", C.nextShape({turn:"opp_next",text:"they can't play any Pokémon from their hand to evolve their Pokémon"},"attack")?.k==="noEvo");
  ok("next: Iron Defender", C.nextShape({turn:"opp_next",text:"all of your {M} Pokémon take 30 less damage from attacks from your opponent's Pokémon"},"trainer")?.pt==="M");
  ok("next: Jasmine's Gaze", C.nextShape({turn:"opp_next",text:"all of your Pokémon take 30 less damage from attacks from your opponent's Pokémon"},"trainer")?.pt===null);
  ok("next: Giratina shieldAll", C.nextShape({turn:"opp_next",text:"prevent all damage from attacks done to this Pokémon"},"attack")?.k==="shieldAll");
  ok("next: nieznany tekst = null", C.nextShape({turn:"opp_next",text:"something weird"},"attack")===null);
  return W; })())`));
for (const [n, c, d] of resA) T(n, c, d);

console.log("B. wykonanie (runtime bot + człowiek + blokady)");
const resB = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]), C=window.CFFD;
  const mkE=(name,ty,basic=true)=>({c:"E",n:name,basicE:basic,_etype:ty});
  const mkMon=(name,hp,t,att=[],dmg=0,extra={})=>Object.assign({c:Object.assign({c:"P",n:name,hp,t,stage:"Basic",_prizes:1},extra),att:att.slice(),e:att.map(x=>x._etype),dmg,under:[],tool:null}, {});
  const mkEnv=(opts={})=>{
    const logs=[], asks=[], kos=[];
    const env={
      T:()=>10, all:p=>[...(p.act?[p.act]:[]),...p.bench], hp:f=>f.c.hp, rocky:d=>!!d._rocky, benchSafe:(o,d)=>!!d._safe,
      ask:(p,t,o,mn,mx,th)=>{ asks.push({t,n:o.length,mn,mx}); return th(o.slice(0,Math.max(mn,1))); },
      promote:(p)=>{ if(!p.act&&p.bench.length) p.act=p.bench.shift(); },
      shuffle:()=>{}, ko:(p,o,f)=>{ kos.push(f.c.n); },
      heal:(p,f,n)=>{ if(f._hlock) return 0; const h=Math.min(n===99?9999:n,f.dmg); f.dmg-=h; return h; },
      offE:(p,f,c)=>{ const i=f.att.indexOf(c); if(i>=0){ f.att.splice(i,1); f.e=f.att.map(x=>x._etype); p.discard.push(c); } },
      provOn:c=>[c._etype], cVal:(p,c)=>c._v||1, potential:f=>f._pot||1, tagOk:()=>false,
      cntGate:(ctx,d)=>!!d._cntGate, dmgActive:(ctx,n)=>n,
      log:s=>logs.push(s), esc:s=>s, nm:c=>c.n, symt:{G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless"}
    };
    return {env,rt:C.makeRuntime(env),logs,asks,kos};
  };
  /* 1. fd_disce: opp_active preferuje Special u bota + respektuje rocky */
  { const {rt}=mkEnv(), e1=mkE("Fire","Fire",true), e2=mkE("Jet","Colorless",false);
    const p={name:"Ja",act:mkMon("A",100,["Fire"]),bench:[],hand:[],discard:[],deck:[]};
    const o={name:"On",act:mkMon("B",100,["Water"],[e1,e2]),bench:[],hand:[],discard:[],deck:[]};
    rt.OPS.fd_disce({p,o,f:p.act,kind:"attack",name:"Acid Spray",hum:false},{fd:C.discEShape({n:1,type:"any",from:"opp_active"},"attack")},()=>{});
    ok("disce opp_active: bot wybiera Special", o.act.att.length===1 && o.discard[0]===e2, o.discard);
    o.act._rocky=true;
    rt.OPS.fd_disce({p,o,f:p.act,kind:"attack",name:"Acid Spray",hum:false},{fd:C.discEShape({n:1,type:"any",from:"opp_active"},"attack")},()=>{});
    ok("disce opp_active: rocky chroni", o.act.att.length===1, o.act.att.length); }
  /* 2. fd_disce: compound self + bench damage + benchSafe */
  { const {rt,kos}=mkEnv(), e1=mkE("Fire","Fire",true);
    const p={name:"Ja",act:mkMon("Arm",120,["Fire"],[e1]),bench:[],hand:[],discard:[],deck:[]};
    const b1=mkMon("B1",100,["Grass"]), b2=mkMon("B2",200,["Grass"]); b1._safe=true;
    const o={name:"On",act:mkMon("OA",100,["Water"]),bench:[b1,b2],hand:[],discard:[],deck:[]};
    const fd=C.discEShape({n:99,type:"{R}",from:"this Pokémon, and this attack does 120 damage to 1 of your opponent's Benched Pokémon",slots:{verb:"discard",what:{kind:"energy",ptype:["R"],count:99},from:{zone:"mon",owner:"self",ref:"this"},then:{verb:"damage",n:120,target:{zone:"mon",owner:"opp",pos:"bench",n:1}}}},"attack");
    rt.OPS.fd_disce({p,o,f:p.act,kind:"attack",name:"Blaster",hum:false},{fd},()=>{});
    ok("disce compound: odrzuca {R} i respektuje benchSafe", p.act.att.length===0 && b1.dmg===0 && kos.length===0, {att:p.act.att.length,b1:b1.dmg}); }
  /* 3. fd_heal: hpLeRemaining (Bianca) + both (Grisham) + hLock */
  { const {rt}=mkEnv();
    const m1=mkMon("M1",100,["Fire"],[],80), m2=mkMon("M2",100,["Fire"],[],50);
    const p={name:"Ja",act:m1,bench:[m2],hand:[],discard:[],deck:[]}, o={name:"On",act:mkMon("O1",100,["Water"],[],40),bench:[],hand:[],discard:[],deck:[]};
    rt.OPS.fd_heal({p,o,f:m1,kind:"trainer",name:"Bianca",hum:false},{fd:C.healShape({n:99,target:"1",slots:{verb:"heal",target:{zone:"mon",owner:"self",n:1,hpLeRemaining:30}}},"trainer")},()=>{});
    ok("heal Bianca: leczy tylko <=30 HP pozostało", m1.dmg===0 && m2.dmg===50, [m1.dmg,m2.dmg]);
    m1.dmg=50; m1._hlock=true;
    rt.OPS.fd_heal({p,o,f:m1,kind:"trainer",name:"Grisham",hum:false},{fd:C.healShape({n:40,target:"each",slots:{verb:"heal",target:{zone:"mon",owner:"both",n:99}}},"trainer")},()=>{});
    ok("heal Grisham: obie strony + hLock", m1.dmg===50 && m2.dmg===10 && o.act.dmg===0, [m1.dmg,m2.dmg,o.act.dmg]); }
  /* 4. fd_move: selfHand + promote, eMove, fromDisc */
  { const {rt,asks}=mkEnv(), e1=mkE("Grass","Grass",true), sup={c:"T",s:"Supporter",n:"Arven",_v:5}, itm={c:"T",s:"Item",n:"Nest",_v:2};
    const m1=mkMon("Combee",50,["Grass"],[e1]), m2=mkMon("Vesp",120,["Grass"]);
    const p={name:"Ja",act:m1,bench:[m2],hand:[],discard:[sup,itm],deck:[]}, o={name:"On",act:mkMon("O",100,["Fire"]),bench:[],hand:[],discard:[],deck:[]};
    rt.OPS.fd_move({p,o,f:m1,kind:"attack",name:"Fade Out",hum:false},{fd:C.moveShape({slots:{verb:"move",what:{kind:"pokemon",ref:"this",withAttached:true},to:{zone:"hand",owner:"self"}}},"attack")},()=>{});
    ok("move selfHand: wraca z energią i promuje ławkę", p.act===m2 && p.hand.length===2 && p.bench.length===0, {act:p.act?.c?.n,h:p.hand.length});
    rt.OPS.fd_move({p,o,f:m2,kind:"attack",name:"Beckon",hum:false},{fd:C.moveShape({slots:{verb:"move",what:{count:1,kind:"trainer",sub:"Supporter"},from:{zone:"discard",owner:"self"},to:{zone:"hand",owner:"self"}}},"attack")},()=>{});
    ok("move fromDisc: bierze Supportera", p.hand.includes(sup) && !p.discard.includes(sup), p.hand.length);
    /* eMove human ask */
    const e2=mkE("Fire","Fire",true), b1=mkMon("B1",100,["Fire"]), b2=mkMon("B2",100,["Fire"]);
    p.act=mkMon("Act",100,["Fire"],[e1,e2]); p.bench=[b1,b2];
    rt.OPS.fd_move({p,o,f:p.act,kind:"attack",name:"Volt",hum:true},{fd:C.moveShape({slots:{verb:"move",what:{count:1,kind:"energy"},from:{zone:"mon",owner:"self",ref:"this"},to:{zone:"mon",owner:"self",pos:"bench",n:1}}},"attack")},()=>{});
    ok("move eMove hum: pyta o energię i ławkę", asks.length===2 && p.act.att.length===1 && b1.att.length===1, {asks:asks.length,a:p.act.att.length,b:b1.att.length}); }
  /* 5. fd_next: wszystkie 7 wariantów */
  { const {rt}=mkEnv();
    const p={name:"Ja",act:mkMon("A",100,["Metal"]),bench:[],hand:[],discard:[],deck:[]};
    const o={name:"On",act:mkMon("B",100,["Fire"]),bench:[],hand:[],discard:[],deck:[]};
    const runN=(fd,k="attack")=>rt.OPS.fd_next({p,o,f:p.act,kind:k,name:"T",hum:false},{fd},()=>{});
    runN({k:"scrDef",n:30}); ok("next scrDef: d.scr T+2", o.act.scr?.T===12 && o.act.scr?.n===30, o.act.scr);
    runN({k:"scrSelf",n:100}); ok("next scrSelf: f.scr T+1", p.act.scr?.T===11 && p.act.scr?.n===100, p.act.scr);
    runN({k:"selfNoRet"}); ok("next selfNoRet: f.trap.ret T+2", p.act.trap?.ret===12, p.act.trap);
    runN({k:"restP"}); ok("next restP: p.restP T", p.restP===10, p.restP);
    runN({k:"noEvo"}); ok("next noEvo: o.noEvo T+1", o.noEvo===11, o.noEvo);
    runN({k:"shieldAll"}); ok("next shieldAll: f.shield all", p.act.shield?.kind==="all" && p.act.shield?.T===11, p.act.shield);
    runN({k:"ironD",n:30,pt:"M"},"trainer"); ok("next ironD: p.ironD Metal", p.ironD?.T===11 && p.ironD?.n===30 && p.ironD?.ty==="Metal", p.ironD); }
  return W; })())`));
for (const [n, c, d] of resB) T(n, c, d);

console.log("C. pokrycie kompilacji (0 regresji + zysk Fali D + 8 nazwanych kart)");
const resC = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]);
  const cards=CARDS.filter(c=>c.c==="P"||c.c==="T");
  const scan=(off)=>{ window.CFFD.off=off; let okE=0, totE=0; const map=new Map();
    for(const c of cards){ const fl=cardToFlow(c); for(const e of fl.effects){ totE++; const r=fxCompile(c,fxPre(e),"t"); if(r.ok) okE++; map.set(c.k+"|"+e.kind+"|"+e.name,r.ok); } }
    window.CFFD.off=false; return {okE,totE,map}; };
  const b=scan(true), a=scan(false);
  let lost=0, gained=0;
  for(const [k,v] of b.map){ if(v&&!a.map.get(k)) lost++; if(!v&&a.map.get(k)) gained++; }
  ok("0 utraconych efektów względem bazy", lost===0, {lost,before:b.okE,after:a.okE});
  ok("zysk efektów Fali D >= 60", gained>=60, {gained,before:b.okE,after:a.okE,tot:a.totE});
  const named=["Screech","Roost","Pouncing Trap","Unleash Lightning","Plunging Headbutt","Evolution Jammer","Iron Defender","Jasmine's Gaze"];
  for(const nm of named){
    let found=0, compiled=0;
    for(const c of cards){ const fl=cardToFlow(c); for(const e of fl.effects) if(e.name===nm){ found++; if(fxCompile(c,fxPre(e),"t").ok) compiled++; } }
    ok("nazwany efekt kompiluje się: "+nm, found>0 && compiled===found, {found,compiled}); }
  return W; })())`));
for (const [n, c, d] of resC) T(n, c, d);

console.log(`\ntest_fala_d_ops: ${all - bad}/${all} OK${bad ? ` (${bad} BŁĘDÓW)` : ""}`);
process.exit(bad ? 1 : 0);
