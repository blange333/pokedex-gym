/* flow-cf11-43-start */
/* CardFlow 1.1g – noc43: kształty Fali 2 blokowane tylko przez adapter, wykonywane istniejącymi blokami silnika.
   Dwie warstwy o tych samych kształtach: ok(x,kind) – adapter (v2), fuse(c,eff) – silnik (węzły adaptera → węzły ze znanymi parametrami). Dopasowanie ścisłe (keysIn + tekst karty): nieznane pole = brak fuzji = stary parser. */
(function(root){
"use strict";
const J=JSON.stringify, P=n=>n.params||{}, keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k)), cardTxt=c=>{ try{ return J(c); }catch(e){ return ""; } };
const rep=(eff,nodes,edges)=>Object.assign({},eff,{nodes,edges});
const edgesOf=eff=>(eff.edges||[]).map(e=>e.from+"|"+e.out+">"+e.to).sort().join(",");
const sameTxt=(x,arr)=>{ const S=(x.sentences||[]).map(String); return S.length===arr.length&&S.every((s,i)=>arr[i] instanceof RegExp?arr[i].test(s):arr[i]===s); };
const plain=x=>!x.flip&&!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"])&&!x.condition;
const E1=(x,n)=>(x.effects||[]).length===n;
const atkNodes=(eff,n)=>eff.kind==="attack"&&Array.isArray(eff.nodes)&&eff.nodes.length===n&&!eff.requires&&!(eff.restrictions||[]).length&&eff.nodes[0].cat==="trigger"&&eff.nodes[0].op==="onAttack";
/* ---- ignore_effects: „obrażenia tego ataku nie podlegają Odporności / efektom na Aktywnym rywala”; silnik (cf11 ignore-fx) czyta params.what, adapter daje params.ignore[] ---- */
const IGN={"This attack's damage isn't affected by Resistance.":["resistance","resistance"],
  "This attack's damage isn't affected by any effects on your opponent's Active Pokémon.":[null,null]};
const okIgn=(x,kind)=>{ if(kind!=="attack"||!plain(x)||!E1(x,1)||(x.sentences||[]).length!==1) return false; const m=IGN[x.sentences[0]]; if(!m) return false; const e=x.effects[0];
  return e.i===0&&e.target==="opp_active"&&e.action==="ignore_effects"&&keysIn(e,["i","sentence","target","action","ignore","notes"])&&(m[0]?J(e.ignore)===J([m[0]]):!("ignore" in e)); };
function fuseIgn(c,eff){ if(!c||!atkNodes(eff,3)) return null; const [t,d,g]=eff.nodes;
  if(!(d.cat==="effect"&&d.op==="damage"&&g.cat==="effect"&&g.op==="ignore_effects")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+d.id,d.id+"|flow>"+g.id].sort().join(",")) return null;
  const q=P(g); if(q.tgt!=="opp_active"||q.i!==0||!keysIn(q,["ignore","tgt","i"])||"what" in q) return null;
  let what=null; if(q.ignore!==undefined){ if(J(q.ignore)!==J(["resistance"])) return null; what="resistance"; }
  const sen=what?"This attack's damage isn't affected by Resistance.":"This attack's damage isn't affected by any effects on your opponent's Active Pokémon.";
  if(cardTxt(c).indexOf(sen)<0) return null;
  const n={id:g.id,cat:"effect",st:"ok",op:"ignore_effects",params:Object.assign({},what?{what}:{},{tgt:"opp_active",i:0})};
  return rep(eff,[t,d,n],[{from:t.id,out:"flow",to:d.id},{from:d.id,out:"flow",to:n.id}]); }
/* ---- attack_fails: „Jeśli (warunek), ten atak nic nie robi.” – gate{cond}→attack_fails (blok silnika cf11 3.2: ctx.failed) ---- */
const RE_AF=/^If .+, this attack does nothing\.$/;
const okAF=(x,kind)=>{ if(kind!=="attack"||x.flip||x.requires||(x.restrictions||[]).length||(x.mode&&x.mode!=="if")||!x.when||x.when.type!=="on_use"||!x.condition||!E1(x,1)||(x.sentences||[]).length!==1||!RE_AF.test(x.sentences[0])) return false; const e=x.effects[0];
  if(!(e.i===0&&e.target==="this_pokemon"&&e.action==="attack_fails"&&keysIn(e,["i","sentence","target","action","timing","notes"])&&(e.timing===undefined||e.timing==="before_damage")&&!("condition" in e))) return false;
  return API.afAny||afCond(x.condition); };
const AF_COND=new Set([]);
const isNum=v=>typeof v==="number"&&isFinite(v);
function afCond(c){ if(!c||typeof c!=="object") return false; const K=(o,ks)=>keysIn(o,ks)&&ks.every(k=>k in o);
  if(c.op==="NOT"&&Array.isArray(c.args)&&c.args.length===1&&K(c,["op","args"])){ const g=c.args[0]; return !!g&&g.subject==="opp_active"&&g.predicate==="has_special_condition"&&["Burned","Confused"].includes(g.cond)&&K(g,["subject","predicate","cond"]); }
  if(c.predicate!=="cmp"||!K(c,["subject","predicate","var","op","value"])) return false;
  if(c.subject==="own_hand"&&c.var==="hand_size"&&c.op==="!="){ const v=c.value; return isNum(v)||(v&&v.subject==="opp_player"&&v.var==="hand_size"&&K(v,["subject","var"])); }
  if(c.subject==="own_player"&&c.var==="bench_count"&&c.op==="<="&&isNum(c.value)) return true;
  if(c.subject==="opp_active"&&c.var==="damage_counters"&&c.op==="=="&&c.value===0) return true;
  return false; }
/* ---- x43: kopie gałęzi starego toru (heal1: „Heal N damage from 1 of your Pokémon”; ctrAny: „Place N damage counters on 1 of your opponent's Pokémon”) ---- */
const x43=(id,k,extra,i)=>({id,cat:"effect",st:"ok",op:"x43",params:Object.assign({k},extra||{},{i})});
const RE_H1=/^Heal (\d+) damage from 1 of your Pokémon\.$/, RE_CA=/^Place (\d+) damage counters on 1 of your opponent's Pokémon\.$/;
const okHeal1=(x,kind)=>{ if(kind!=="attack"||!plain(x)||!E1(x,1)||(x.sentences||[]).length!==1) return false; const m=RE_H1.exec(x.sentences[0]); if(!m) return false; const e=x.effects[0];
  return e.i===0&&e.target==="chosen"&&e.owner==="own"&&e.action==="heal"&&e.n===+m[1]&&e.count===1&&keysIn(e,["i","sentence","target","owner","action","n","count"]); };
const okCtrAny=(x,kind)=>{ if(kind!=="attack"||!plain(x)||!E1(x,1)||(x.sentences||[]).length!==1) return false; const m=RE_CA.exec(x.sentences[0]); if(!m) return false; const e=x.effects[0];
  return e.i===0&&e.target==="chosen"&&e.owner==="opp"&&e.action==="counters"&&e.n===+m[1]&&e.count===1&&keysIn(e,["i","sentence","target","owner","action","n","count","notes"]); };
function fuseOne(op,k,sen,own){ return function(c,eff){ if(!c||!atkNodes(eff,2)) return null; const [t,h]=eff.nodes; if(!(h.cat==="effect"&&h.op===op)) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+h.id].join(",")) return null; const q=P(h); if(!(Number.isInteger(q.n)&&q.n>=1&&q.owner===own&&q.count===1&&q.tgt==="chosen"&&q.i===0&&keysIn(q,["owner","n","count","tgt","i"]))) return null;
  if(cardTxt(c).indexOf(sen(q.n))<0) return null; return rep(eff,[t,x43(h.id,k,{n:q.n},0)],[{from:t.id,out:"flow",to:h.id}]); }; }
const fuseHeal1=fuseOne("heal_v11","heal1",n=>"Heal "+n+" damage from 1 of your Pokémon.","own");
const fuseCtrAny=fuseOne("counters_v11","ctrAny",n=>"Place "+n+" damage counters on 1 of your opponent's Pokémon.","opp");
const FUSE=[fuseIgn,fuseHeal1,fuseCtrAny], OKS=[okIgn,okAF,okHeal1,okCtrAny];
function ok(x,kind){ if(API.off||!x||!Array.isArray(x.effects)) return false; for(const f of OKS){ let r=false; try{ r=f(x,kind); }catch(e){ r=false; } if(r) return true; } return false; }
/* ---- bramki: adapter pisze has_special_condition{cond:"Burned"}, kompilator zna {condition:"burned"} (STATUS) – czyste przemianowanie klucza ---- */
const STAT={asleep:1,burned:1,confused:1,paralyzed:1,poisoned:1};
function normG(g){ if(!g||typeof g!=="object") return g; if(Array.isArray(g.args)) return Object.assign({},g,{args:g.args.map(normG)});
  if(g.predicate==="has_special_condition"&&typeof g.cond==="string"&&!("condition" in g)&&STAT[g.cond.toLowerCase()]){ const r={}; for(const k of Object.keys(g)) r[k==="cond"?"condition":k]=k==="cond"?g.cond.toLowerCase():g[k]; return r; } return g; }
function normGates(eff){ if(!eff||!Array.isArray(eff.nodes)) return eff; let ch=false; const nodes=eff.nodes.map(n=>{ if(n.cat==="if"&&n.params&&n.params.g){ const g2=normG(n.params.g); if(J(g2)!==J(n.params.g)){ ch=true; return Object.assign({},n,{params:Object.assign({},n.params,{g:g2})}); } } return n; }); return ch?Object.assign({},eff,{nodes}):eff; }
function fuse(c,eff){ if(!eff||!Array.isArray(eff.nodes)||API.off) return eff; eff=normGates(eff); for(const f of FUSE){ let r=null; try{ r=f(c,eff); }catch(e){ r=null; } if(r) return r; } return eff; }
function compile(prev,c,eff,src){ return prev(c,fuse(c,eff),src); }
const API={off:false,afAny:false,AF_COND,ok,fuse,compile};
root.CF11T43=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxc43=fxCompile; fxCompile=function(c,eff,src){ return CF11T43.compile(fxc43,c,eff,src); }; }   /* noc43: fuzje kształtów v2 (ignore_effects.what itd.) */
FX_OPS.x43=(n,k)=>{ const q=n.params||{}; if(!Number.isInteger(q.i)||k!=="attack"||!Number.isInteger(q.n)||q.n<1) return false; return (q.k==="heal1"||q.k==="ctrAny")&&Object.keys(q).every(x=>["k","n","i"].includes(x)); };
/* flow-cf11-43-end */
