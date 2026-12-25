/* flow-cf11-52-start */
/* CardFlow 1.1g – Fala 5.2 (noc 24/25.12): zdolności wyzwalane obrażeniami od ataku (on_event + damaged_by_attack) wykonywane przez silnik CardFlow.
   Wzór: flow-cf11-35b.js (Narzędzia po obrażeniach). Kształty (sh): pois, burn (status atakującego), cnt (znaczniki, także za Energię), cntN (znaczniki za Energię, bez „in the Active Spot”), dsc (odrzuć Energię atakującemu).
   Dopasowanie ścisłe: dokładny wzorzec v2 + ciąg bloków drzewa + zgodność z tekstem i _S starego toru (oldOk); cokolwiek innego = brak kompilacji = fallback na stary tor.
   Wykonanie: blok ev_do52 (flow-cf11-52-case.js) = kopia gałęzi hurtFx; hak fxAbHurt w warunku gałęzi (flow-cf11-52-eng.js, łatka flow-cf11-52.py). Decyzje i RNG: bez zmian. */
(function(root){
"use strict";
const isObj=o=>o&&typeof o==="object"&&!Array.isArray(o);
const J=JSON.stringify;
const EK=(o,keys)=>isObj(o)&&Object.keys(o).every(k=>keys.includes(k));
const SRC={owner:"opp"};
const ZA=J({op:"AND",args:[{subject:"this_pokemon",predicate:"in_zone",zone:"active"},{subject:"this_pokemon",predicate:"damaged_by_attack",source:SRC}]});
const ZP=J({op:"AND",args:[{subject:"this_pokemon",predicate:"in_zone",zone:"active"},{subject:"this_pokemon",predicate:"damaged_by_attack"}]});
const ZN=J({subject:"this_pokemon",predicate:"damaged_by_attack",source:SRC});
const strip=e=>{ const o=Object.assign({},e); delete o.i; delete o.sentence; delete o.notes; return o; };
const SC=/^\{([A-Z])\}$/;
const PAT={
  pois:{ cz:[ZA,ZP], ops:["status"], m:E=>E.length===1&&J(E[0])===J({target:"attacker",action:"status",cond:"Poisoned"}) },
  burn:{ cz:[ZA,ZP], ops:["status"], m:E=>E.length===1&&J(E[0])===J({target:"attacker",action:"status",cond:"Burned"}) },
  dsc:{ cz:[ZA,ZP], ops:["discard"], m:E=>E.length===1&&J(E[0])===J({target:"attacker",action:"discard",what:"energy",n:1}) },
  cnt:{ cz:[ZA,ZP], ops:["counters_v11"], m:E=>E.length===1&&cntE(E[0],false) },
  cntN:{ cz:[ZN], ops:["counters_v11"], m:E=>E.length===1&&cntE(E[0],true) }
};
function cntE(e,scaled){ if(!EK(e,["target","action","n","scale"])||e.target!=="attacker"||e.action!=="counters"||!Number.isInteger(e.n)||e.n<1) return false;
  if(!e.scale) return !scaled; if(!EK(e.scale,["per","subject","filter"])||e.scale.per!=="energy_count"||e.scale.subject!=="this_pokemon"||!SC.test(e.scale.filter||"")) return false; return true; }
/* kształt v2 → {sh,E} | null (adapter: exec.ok; kompilator: wspólna część) */
function v2Shape(x){
  if(!isObj(x)||!isObj(x.when)||x.when.type!=="on_event"||x.when.event!=="damaged"||x.kind!=="ability") return null;
  const w=x.when; if(!EK(w,["type","event","who"])||w.who!=="own") return null;
  if(x.flip!=null||x.requires!=null||(x.mode&&x.mode!=="if")||(x.restrictions||[]).length) return null;
  if(!isObj(x.condition)||!Array.isArray(x.effects)) return null;
  const cz=J(x.condition), E=x.effects.map(strip);
  for(const sh of Object.keys(PAT)) if(PAT[sh].cz.includes(cz)&&PAT[sh].m(E)) return {sh,E};
  return null; }
function evOk(x,kind){ if(API.off) return false; const s=v2Shape(x); return !!s&&(kind===undefined||kind===x.kind); }
const flatOps=(eff)=>{ const by={},out={}; for(const n of eff.nodes) by[n.id]=n; for(const e of eff.edges){ if(!by[e.from]||!by[e.to]) return null; (out[e.from+"|"+e.out]=out[e.from+"|"+e.out]||[]).push(e.to); }
  const tr=eff.nodes.find(n=>n.cat==="trigger"); if(!tr) return null; const ops=[], seen=new Set();
  const chain=(from,o)=>{ let cur=(out[from+"|"+o]||[])[0]; while(cur){ if(seen.has(cur)) return false; seen.add(cur); const n=by[cur]; if(n.cat==="raw_unparsed"||n.st==="raw"||n.st==="eng") return false;
      if(n.cat==="if"){ ops.push(n.op==="gate"?"gate":n.op); if(chain(n.id,"then")===false||chain(n.id,"else")===false) return false; } else ops.push(n.op); cur=(out[n.id+"|flow"]||[])[0]; } return true; };
  if(chain(tr.id,"flow")===false||seen.size!==eff.nodes.length-1) return null; return {ops,tr}; };
const norm=s=>String(s||"").replace(/\s+/g," ").replace(/’/g,"'").trim();
const RE_POIS=/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon[^.]{0,50}, the Attacking Pokémon is now Poisoned/i;
const RE_BURN=/If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon[^.]{0,50}, the Attacking Pokémon is now Burned/i;
const RE_DSC=/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon(?: \(even if this Pokémon is Knocked Out\))?, discard an Energy from the Attacking Pokémon/i;
const RE_CNT=/If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), (?:put|place) (\d+) damage counters on the Attacking Pokémon(?: for each \{([A-Z])\} Energy attached to this Pokémon)?/i;
const RE_CNTN=/^If this Pokémon is damaged by an attack from your opponent's Pokémon(?: \(even if this Pokémon is Knocked Out\))?, put (\d+) damage counters on the Attacking Pokémon for each \{([A-Z])\} Energy attached to this Pokémon/i;
/* zgodność z parserem starego toru: jedna zdolność, pusty _S, tekst = gałąź hurtFx; zwraca parametry bloku albo null */
function oldPar(c,sh,E,eff){ const S=c&&c._S; if(!S||Object.keys(S).length) return null; const ab=(c.ab||[]).filter(a=>a&&a.ty==="Ability"); if(ab.length!==1) return null;
  const sup=c._sup||"", src=norm((eff.sents||[]).map(s=>s.t).join(" ")||eff.srcText); if(!sup||norm(sup).replace(/[{}]/g,"")!==src.replace(/[{}]/g,"")) return null;
  const abt=(c.ab||[]).map(z=>z.e||"").join(" ");
  switch(sh){
    case "pois": return RE_POIS.test(sup)?{}:null;
    case "burn": return RE_BURN.test(sup)?{}:null;
    case "dsc": return RE_DSC.test(sup)?{}:null;
    case "cnt": { const m=RE_CNT.exec(abt); if(!m||+m[1]!==E[0].n) return null; const sc=E[0].scale; if(!!sc!==!!m[2]||(sc&&sc.filter!=="{"+m[2]+"}")) return null; return {n:+m[1],sym:m[2]||""}; }
    case "cntN": { const m=RE_CNTN.exec(sup); if(!m||+m[1]!==E[0].n||E[0].scale.filter!=="{"+m[2]+"}") return null; return {n:+m[1],sym:m[2]}; }
  } return null; }
function compile(prev,c,eff,src){
  if(!eff||eff.kind!=="ability"||!Array.isArray(eff.nodes)||!eff.v2||!eff.v2.when||eff.v2.when.event!=="damaged"||!eff.nodes.some(n=>n.cat==="trigger"&&n.op==="onEvent")) return prev(c,eff,src);
  const bad=why=>({ok:false,why,tree:null,src});
  if(API.off) return bad("zdolność po obrażeniach poza 5.2");
  if(eff.v2stale) return bad("damaged: brak świeżego v2");
  const sh=v2Shape(eff.v2); if(!sh) return prev(c,eff,src);
  const F=flatOps(eff); if(!F) return bad("damaged: drzewo");
  if(F.tr.op!=="onEvent") return bad("damaged: wyzwalacz "+F.tr.op);
  const got=F.ops.filter(o=>o!=="once_per_turn"&&o!=="gate");
  if(J(got)!==J(PAT[sh.sh].ops)) return bad("damaged: ciąg bloków "+got.join(",")+" poza wzorcem "+sh.sh);
  const P=oldPar(c,sh.sh,sh.E,eff); if(!P) return bad("damaged: stary tor ma inny efekt karty (fallback)");
  return {ok:true,why:"",tree:[{n:{id:"ev1",cat:"effect",op:"ev_do52",params:Object.assign({sh:sh.sh,event:"damaged",i:0},P),st:"ok"},then:null,else:null}],src,ops:["ev_do52"],evt:{sh:sh.sh,event:"damaged"}}; }
const API={off:false,evOk,v2Shape,compile,PAT,oldPar};
root.CF11T52=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fx52=fxCompile; fxCompile=function(c,eff,src){ return CF11T52.compile(fx52,c,eff,src); }; }   /* 5.2: zdolności po obrażeniach od ataku */
/* flow-cf11-52-end */
