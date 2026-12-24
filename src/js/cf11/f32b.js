/* flow-cf11-32b-start */
/* CardFlow 1.1g – Fala 3.2b: blok `accel_do` (energy_attach z kupki odrzuconych w Trenerach) na funkcjach STAREGO akceleratora (accTg / accel / trumpetTg / trumpetDo / accPick).
   Blok jest wspólny: params.A = pola S.accel starego parsera {n, from, types, only, stage, owner, bench, multi, tera}; następne paczki (zdolności) podają inne A bez zmian silnika.
   Fuzja ścisła: kształt v2 + dokładne zdanie karty (to samo, z czego stary parser wylicza S.accel); nieznane pole = brak fuzji = stary parser.
   Semantyka (stary tor): człowiek = pick celu/celów, bot = accPick / trumpetTg; dołączenie z efektu NIE zużywa dołączenia tury (p.att nietknięte); źródło „deck” tasuje talię (accel), także bez trafienia. */
(function(root){
"use strict";
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k));
const SYMT={G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless"};
const STRUCT=["i","sentence","notes","if_succeeded","after","may","condition"];
const ex=(e,ok)=>Object.keys(e).filter(k=>!STRUCT.includes(k)&&!ok.includes(k)).length===0;
const REQ_TERA=r=>r&&r.subject==="own_player"&&r.predicate==="in_play"&&r.filter&&Object.keys(r.filter).length===1&&r.filter.tag==="Tera"&&Object.keys(r).length===3;
/* v2 (par z adaptera: sentences, requires, effects, restrictions, flip, condition, when, mode) → A albo null */
function accelShape(v){
  if(!v||v.kind!=="trainer"&&v.kind!=="item"&&v.kind!=="supporter") return null;
  if(v.flip||v.condition||(v.restrictions||[]).length||(v.mode&&v.mode!=="if")||!v.when||v.when.type!=="on_use") return null;
  const L=v.effects||[], S=(v.sentences||[]).map(String); if(L.length!==1) return null; const e=L[0];
  if(e.action!=="energy_attach"||e.from!=="discard"||has(e,"after")||has(e,"if_succeeded")||has(e,"may")||has(e,"condition")) return null;
  const last=S[S.length-1]||""; let m;
  const base={n:1,each:false,from:"discard",types:[],only:[],tera:false,owner:"",cond:false,coin:0,ends:false,often:false,onEvo:false,self:false};
  if(S.length===1&&!v.requires&&e.target==="own_bench"&&e.scope==="chosen"&&e.n===1&&!has(e,"count")&&!has(e,"up_to")&&ex(e,["target","scope","from","n","action","filter"])){
    if((m=last.match(/^Attach a Basic \{([GRWLPFDMN])\} Energy card from your discard pile to 1 of your Benched \{\1\} Pokémon\.$/))&&e.filter==="Basic {"+m[1]+"} Energy") return Object.assign(base,{types:[SYMT[m[1]]],only:[SYMT[m[1]]],bench:1});
    if((m=last.match(/^Attach a Basic Energy card from your discard pile to 1 of your Benched ([A-Z][A-Za-z]*'s) Pokémon\.$/))&&e.filter==="Basic Energy to "+m[1].replace("é","e")+" Pokemon") return Object.assign(base,{owner:m[1],bench:1}); }
  if(API.teraOn&&S.length===2&&REQ_TERA(v.requires)&&e.target==="own_bench"&&e.scope==="chosen"&&e.n===1&&e.count===2&&e.up_to===true&&e.filter==="Basic Energy"&&ex(e,["target","scope","from","n","count","up_to","action","filter"])
     &&(m=last.match(/^Choose up to (2) of your Benched \{([GRWLPFDMNC])\} Pokémon and attach a Basic Energy card from your discard pile to each of them\.$/))) return Object.assign(base,{only:[SYMT[m[2]]],tera:true,bench:1,multi:2});
  if(S.length===2&&v.requires&&v.requires.subject==="own_player"&&v.requires.predicate==="cmp"&&v.requires.var==="prize_count"&&v.requires.op===">"&&JSON.stringify(v.requires.value)==='{"subject":"opp_player","var":"prize_count"}'&&Object.keys(v.requires).length===5&&e.target==="chosen"&&e.owner==="own"&&e.n===2&&e.up_to===true&&e.filter==="Basic Energy"&&!has(e,"count")&&ex(e,["target","owner","from","n","up_to","action","filter"])
     &&(m=last.match(/^Attach up to (2) Basic Energy cards from your discard pile to 1 of your (Stage 2|Stage 1|Basic) Pokémon\.$/))) return Object.assign(base,{n:2,stage:m[2]});
  return null; }
/* b1_23 / b1_24: lasting{own_next_turn,now→my_next_turn_end} → lock_v11{specific_attack,name,this} ⇒ rest_self{name} (f.rest=T, f.restA=nazwa ataku jak fx.rest starego toru; „nie może użyć X w Twojej następnej turze”) */
function restFuse(eff){
  const P=n=>n.params||{}, E=eff.edges||[], by={}; for(const n of eff.nodes) by[n.id]=n;
  const l=eff.nodes.find(n=>n.op==="lasting"&&n.cat==="effect"); if(!l) return null; const q=P(l);
  if(!(q.window==="own_next_turn"&&q.from==="now"&&q.until==="my_next_turn_end"&&keysIn(q,["window","from","until"]))) return null;
  const e1=E.filter(e=>e.from===l.id); if(e1.length!==1||e1[0].out!=="flow") return null; const k=by[e1[0].to];
  if(!k||k.op!=="lock_v11"||k.cat!=="effect"||P(k).what!=="specific_attack"||P(k).tgt!=="this"||typeof P(k).name!=="string"||P(k).name!==eff.name||!keysIn(P(k),["what","name","tgt","i"])||E.some(e=>e.from===k.id)) return null;
  if(E.filter(e=>e.to===l.id).length!==1) return null;
  return Object.assign({},eff,{nodes:eff.nodes.filter(n=>n.id!==k.id).map(n=>n.id===l.id?{id:l.id,cat:"effect",st:n.st||"ok",x:n.x,y:n.y,op:"rest_self",params:{name:P(k).name,i:P(k).i}}:n),edges:E.filter(e=>e.from!==l.id&&e.to!==k.id)}); }
function pre(eff){
  if(eff&&eff.kind==="attack"&&Array.isArray(eff.nodes)&&!API.off){ const f=restFuse(eff); if(f) return f; return eff; }
  if(!eff||!Array.isArray(eff.nodes)||API.off||!eff.v2||(eff.kind!=="trainer")) return eff;
  const ns=eff.nodes; if(ns.length!==2||ns[0].op!=="onPlay"||ns[1].op!=="energy_attach"||ns[1].cat!=="effect"||(eff.edges||[]).length!==1) return eff;
  const A=accelShape(Object.assign({kind:"trainer"},eff.v2)); if(!A) return eff;
  return Object.assign({},eff,{nodes:[ns[0],Object.assign({},ns[1],{op:"accel_do",params:{A:A,i:(ns[1].params||{}).i}})]}); }
/* in_play{filter:{tag:"Tera"}} dla gracza = all(p).some(g=>g.c.tera) (stary tor: A.tera w trOk/trumpetTg); inne filtry bez zmian */
function teraPred(CF){ if(!CF||!CF.GATE_PRED||!CF.GATE_PRED.in_play||CF.GATE_PRED.in_play.teraOk) return; const ip=CF.GATE_PRED.in_play;
  const isT=g=>g&&g.filter&&typeof g.filter==="object"&&Object.keys(g.filter).length===1&&g.filter.tag==="Tera"&&Object.keys(g).every(k=>["subject","predicate","filter","notes"].includes(k));
  CF.GATE_PRED.in_play=Object.assign({},ip,{teraOk:1,check:(g,kind)=>isT(g)&&kind==="player"?"":ip.check(g,kind),
    ev:(x,S,g,env)=>{ if(!isT(g)) return ip.ev(x,S,g,env); return !!(S&&[S.act].concat(S.bench||[]).some(f=>f&&f.c&&f.c.tera)); }}); }
const API={off:false,teraOn:false,pre,accelShape,teraPred};   /* teraOn: S16 (Glass Trumpet) – różnica do decyzji: stary tor nie wymaga Tera przy zagraniu człowieka (tekst karty tak) */
root.CF11T32B=API; if(typeof window!=="undefined"||root.CF11) teraPred(root.CF11);
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxPre3b=fxPre; fxPre=eff=>CF11T32B.pre(fxPre3b(eff)); }   /* 3.2b: energy_attach (kupka) -> accel_do */
FX_OPS.rest_self=(n,k)=>k==="attack"&&typeof (n.params||{}).name==="string";
FX_OPS.accel_do=(n,k)=>{ const A=(n.params||{}).A; return k==="trainer"&&!!A&&A.from==="discard"&&Number.isInteger(A.n)&&A.n>=1&&A.n<=2; };
/* flow-cf11-32b-end */
