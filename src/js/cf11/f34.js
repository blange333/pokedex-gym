/* flow-cf11-34-start */
/* CardFlow 1.1g – Fala 3.4: zdolności aktywowane (kind:"ability", wyzwalacz onActivate) wykonywane przez silnik CardFlow.
   Kompilator: efekt ability → te same bloki co Trener (fxCompile0 mapuje ability→trainer, wyzwalacz onPlay; kontrola bramek jako ability, więc this_pokemon dozwolony) + restrykcje once_per_turn (scope turn | same_name) zdjęte z efektu; wynik niesie .ab={sh,same}.
   Wykonanie: engine-glue 3.4 (fxAbGo/fxAbBot) w miejscu k:"ability" w act() i useAbilities0() – decyzja „czy użyć” (legal(), warunki bota, wtOff/abLock/needIn/onceOk) zostaje starego toru; flow wykonuje TYLKO skutki.
   Stan: te same pola co stary tor: f.used===T (raz na turę, na instancji), p.abT[S.once]===T (same_name, na graczu).
   Kształt (sh) = dokładny wzorzec drzewa bloków dla zdolności o danym `_S` starego toru; inny kształt = fałszywy kompilat → fallback na stary tor. */
(function(root){
"use strict";
const isObj=o=>o&&typeof o==="object"&&!Array.isArray(o);
const J=JSON.stringify;
/* drzewo → postać znormalizowana (bez i/src/ref, bez bloków once_per_turn) */
function norm(L){ const out=[]; for(const it of L||[]){ const n=it.n; if(n.cat==="cost"&&n.op==="once_per_turn") continue;
  if(n.cat==="if"){ const o={op:n.op}; if(n.op==="gate") o.g=(n.params||{}).g; o.then=norm(it.then); if(it.else&&it.else.length) o.else=norm(it.else); out.push(o); }
  else { const p=Object.assign({},n.params||{}); delete p.i; delete p.src; delete p.ref; out.push({op:n.op,p}); } }
 return out; }
const G_ACT={subject:"this_pokemon",predicate:"in_zone",zone:"active"};
const G_KO={subject:"own_player",predicate:"knocked_out_by_attack",during:"opp_last_turn"};
const gate=(g,then)=>g?[{op:"gate",g,then}]:then;
const TLET={Metal:"M",Fire:"R",Water:"W",Grass:"G",Lightning:"L",Psychic:"P",Fighting:"F",Darkness:"D",Dragon:"N",Colorless:"C"};
/* energy_attach zdolności → parametry starego akceleratora (S.accel); fuzja tylko, gdy wynik == c._S.accel co do pola */
const TINV=Object.fromEntries(Object.entries(TLET).map(([k,v])=>[v,k]));
function accelA(q){ if(!isObj(q)||!Number.isInteger(q.n)||q.n<1||q.n>2) return null; const A={n:q.n,each:false,from:q.from,types:[],only:[],tera:false,owner:"",cond:false,coin:0,ends:false,often:false,onEvo:false,self:false};
  if(q.up_to&&!(q.n===2&&q.from==="hand")) return null; if(!q.up_to&&q.n!==1) return null;
  let f=String(q.filter||""), m=f.match(/^Basic (?:\{([A-Z])\} )?Energy(?: to (.+)'s Pokemon)?$/); if(!m) return null; if(m[1]){ if(!TINV[m[1]]) return null; A.types=[TINV[m[1]]]; } if(m[2]) A.owner=m[2]+"'s";
  if(q.tgt==="this"&&!q.scope&&!m[2]&&q.from==="discard") A.self=true;
  else if(q.tgt==="my_bench_any"&&q.scope==="chosen"&&q.from==="discard"&&!m[2]) A.benchOnly=true;
  else if(q.tgt==="my_bench_any"&&q.scope==="chosen"&&q.from==="hand"&&m[2]) A.bench=1;
  else return null;
  return A; }
const sortJ=o=>J(Object.keys(o).sort().map(k=>[k,o[k]]));
function fuseAccel(c,nodes){ const S=c&&c._S; if(!S||!S.accel||Object.keys(S).some(k=>k!=="accel"&&k!=="once")) return nodes;
  const ea=nodes.filter(n=>n.cat==="effect"&&n.op==="energy_attach"); if(ea.length!==1||nodes.filter(n=>n.cat==="effect").length!==1) return nodes;
  const A=accelA(ea[0].params); if(!A||sortJ(A)!==sortJ(S.accel)) return nodes;
  return nodes.map(n=>n===ea[0]?Object.assign({},n,{op:"accel_ab",params:{A,i:(n.params||{}).i}}):n); }
const SHAPES={
  accel:{ match(S,N){ return !!S.accel&&Object.keys(S).every(k=>k==="accel"||k==="once")&&N.length===1&&N[0].op==="accel_ab"&&sortJ(N[0].p.A)===sortJ(S.accel); } },
  /* S.search proste (Pokémon z talii: Ewolucja typu / nazwa właściciela) → choose_cards, [did] reveal, move_card hand, shuffle_deck */
  search:{ match(S,N){ const d=S.search; if(!d||Object.keys(S).some(k=>k!=="search"&&k!=="once")) return false;
      if(Object.keys(d).some(k=>!["n","basic","evo","hp","need","owner","type","first","noRB","st","coin","onPlay","onEvo"].includes(k))) return false;
      if(d.basic||d.hp||d.need||d.first||d.noRB||d.st||d.coin||d.onPlay||d.onEvo||!Number.isInteger(d.n)||d.n<1) return false;
      let F=null; if(d.evo&&TLET[d.type]&&!d.owner) F="Evolution {"+TLET[d.type]+"} Pokémon"; else if(d.owner&&!d.evo&&!d.type) F=d.owner+" Pokémon"; if(!F) return false;
      const ch={op:"choose_cards",p:{who:"me",zone:"deck",filter:F,min:0,max:d.n,out:"sel"}}, rv={op:"reveal",p:{what:"chosen_card",tgt:"own_player"}}, mv={op:"move_card",p:{to:"hand"}}, sh={op:"shuffle_deck",p:{who:"me"}};
      const A=J([ch,rv,mv,sh]), B=J([ch,{op:"did",then:[rv]},mv,sh]), C=J([ch,mv,sh]), x=J(N); return x===A||x===B||x===C;   /* C: reveal usuwany przez przepisanie P3c (tylko log) */ } },
  /* S.draw proste: dobierz N (+ bramka Aktywny / KO w ostatniej turze rywala) (+ „shuffle this Pokémon” po did) */
  draw:{ match(S,N){ const d=S.draw; if(!d||Object.keys(S).some(k=>k!=="draw"&&k!=="once")) return false;
      if(Object.keys(d).some(k=>!["mode","n","cond","self","actOnly","kod"].includes(k))||d.mode!=="add"||d.cond||!Number.isInteger(d.n)||d.n<1) return false;
      if(d.kod&&d.actOnly) return false;
      let base=[{op:"draw",p:{n:d.n}}]; if(d.self) base.push({op:"did",then:[{op:"shuffle_into_deck",p:{tgt:"this"}}]});
      return J(N)===J(gate(d.kod?G_KO:d.actOnly?G_ACT:null,base)); } }
};
function shapeOf(c,tree){ const S=c&&c._S; if(!S) return null; const N=norm(tree); for(const k of Object.keys(SHAPES)) if(SHAPES[k].match(S,N)) return k; return null; }
/* restrykcje zdolności: tylko once_per_turn (turn | same_name) bez applies_to/condition */
function restrOk(eff){ let same=false; for(const r of eff.restrictions||[]){ if(!isObj(r)) continue;
    if(r.type!=="once_per_turn") return "restrictions: "+r.type;
    if(r.applies_to!=null||r.condition!=null) return "restrictions: once_per_turn z applies_to/condition";
    if(r.scope==="same_name") same=true; else if(r.scope!==undefined&&r.scope!==null&&r.scope!=="turn") return "restrictions: once_per_turn scope "+r.scope; }
  return {same}; }
function compile(prev,c,eff,src){
  if(!eff||eff.kind!=="ability") return prev(c,eff,src);
  const bad=why=>({ok:false,why,tree:null,src});
  if(API.off) return bad("rodzaj ability poza 4C");
  if(!Array.isArray(eff.nodes)||!Array.isArray(eff.edges)) return bad("brak węzłów");
  const trs=eff.nodes.filter(n=>n.cat==="trigger"); if(trs.length!==1||trs[0].op!=="onActivate"||(trs[0].params&&trs[0].params.cond)) return bad("wyzwalacz zdolności "+(trs[0]&&trs[0].op));
  if(eff.requires!=null) return bad("requires w zdolności");
  const R=restrOk(eff); if(typeof R==="string") return bad(R);
  /* wyszukiwanie w talii: min>0 → 0 (stary tor pozwala nie znaleźć nic: człowiek wybiera 0..n) */
  const e2=Object.assign({},eff,{restrictions:[],nodes:eff.nodes.map(n=>n.cat==="trigger"?Object.assign({},n,{op:"onPlay"}):(n.op==="choose_cards"&&n.params&&n.params.zone==="deck"&&n.params.min>0?Object.assign({},n,{params:Object.assign({},n.params,{min:0})}):n))});
  e2.nodes=fuseAccel(c,e2.nodes);
  const r=prev(null,e2,src); if(!r||!r.ok) return r;
  API.lastNorm=norm(r.tree); API.lastTree=r.tree;   /* diagnostyka testów */
  const sh=shapeOf(c,r.tree); API.dbg=[!!c,c&&!!c._S,sh,J(API.lastNorm)]; if(!sh) return bad("kształt zdolności poza torem 3.4");
  return Object.assign({},r,{ab:{sh,same:R.same}}); }
/* adapter: kształt v2 zdolności „energy_attach (kupka/ręka) → dokładnie ten akcelerator” (jedyny efekt, bez warunków i rzutów) */
function abAccelOk(x){ if(!x||x.condition||x.flip||x.requires||!Array.isArray(x.effects)||x.effects.length!==1) return false; const e=x.effects[0];
  if(!e||e.action!=="energy_attach"||e.if_succeeded!==undefined||e.after!==undefined||e.role) return false;
  if(Object.keys(e).some(k=>!["i","sentence","target","scope","action","from","n","up_to","filter","notes"].includes(k))) return false;
  const tgt=e.target==="this_pokemon"?"this":e.target==="own_bench"?"my_bench_any":null; if(!tgt) return false;
  return !!accelA({from:e.from,n:e.n,up_to:e.up_to,filter:e.filter,scope:e.scope,tgt}); }
const API={off:false,abAccelOk,compile,shapeOf,norm,SHAPES,restrOk};
root.CF11T34=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxc34=fxCompile; fxCompile=function(c,eff,src){ return CF11T34.compile(fxc34,c,eff,src); }; }   /* 3.4: kind:"ability" */
FX_OPS.accel_ab=(n,k)=>k==="trainer"&&!!n.params&&!!n.params.A&&Number.isInteger(n.params.i);   /* 3.4: akcelerator zdolności */
{ const sh34=FX_OPS.shuffle_into_deck; FX_OPS.shuffle_into_deck=(n,k)=>sh34(n,k)||(k==="trainer"&&!!n.params&&n.params.tgt==="this"&&Number.isInteger(n.params.i)&&Object.keys(n.params).every(x=>x==="tgt"||x==="i")); }   /* 3.4: „shuffle this Pokémon” (S03) */
/* flow-cf11-34-end */
