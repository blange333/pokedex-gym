/* flow-cf11-30-start */
/* CardFlow 1.1g – Fala 3.0: domknięcie efektów A+S− przez FUZJĘ kształtów v2 na bloki, które silnik już wykonuje (wzór: flow-cf11-ls.js).
   Czyste przekształcenie grafu efektu (nodes/edges) – nakładka na fxPre. Dopasowanie ŚCISŁE (keysIn): nieznane pole = brak fuzji = kompilator odrzuca = stary parser.
   Fuzje (każda ma dowód równoważności w narzedzia/cf11-30-test.js: stary parser vs flow, ≥ 50 ziaren):
     lasting{own_next_turn} → lock_v11{attack,this}                       ⇒ lock{what:attack,who:self,turn:my_next}
     lasting{opp_next_turn,this_instance} → reduce_damage{n,this}          ⇒ shield{who:self,turn:opp_next,less:n}
     lasting{opp_next_turn,this_instance} → prevent_damage + prevent_effects (wszystkie ataki rywala) ⇒ shield{…,all:true}
     switch{from:bench,n:1,tgt:my_active}                                  ⇒ switch_self{with:"my_bench:1"}
     gust{scope:chosen,tgt:opp_bench_any}                                  ⇒ switch_gust{target:"opp_bench:1"}
     discard{what:all_energy|energy(n),tgt:this}                           ⇒ discard_energy{from:self,n:99|n[,type]}
     discard{what:hand,tgt:own_player} / card_from_hand n liczba           ⇒ discard_hand{n:99|n}
     reveal{chosen_card} między choose_cards a move_card(hand)             ⇒ usunięty (wraz z `did`, który go tylko bramkował)  */
(function(root){
"use strict";
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k));
const clone=o=>JSON.parse(JSON.stringify(o));
function index(eff){ const by={}, out={}; for(const n of eff.nodes) by[n.id]=n; for(const e of eff.edges||[]){ const k=e.from+"|"+e.out; (out[k]||(out[k]=[])).push(e.to); } return {by,out}; }
/* ogon `flow` od węzła (do końca gałęzi); null = rozgałęzienie/cykl */
function tail(ix,from){ const L=[]; const seen=new Set([from]); let cur=(ix.out[from+"|flow"]||[])[0]; if((ix.out[from+"|flow"]||[]).length>1) return null;
  while(cur){ if(seen.has(cur)) return null; seen.add(cur); const n=ix.by[cur]; if(!n) return null; L.push(n);
    for(const k of Object.keys(ix.out)) if(k.indexOf(cur+"|")===0&&k!==cur+"|flow") return null;
    const nx=ix.out[cur+"|flow"]||[]; if(nx.length>1) return null; cur=nx[0]; }
  return L; }
const P=n=>n.params||{};
const COLOR=/^\{[A-Z]\} Energy$/;

/* ---- okna lasting ---- */
function lastingFused(l,L){
  const p=P(l); if(p.from!=="now") return null;
  if(p.window==="own_next_turn"&&p.until==="my_next_turn_end"&&!has(p,"bind")&&keysIn(p,["window","from","until"])){
    if(L.length!==1) return null; const q=P(L[0]); if(L[0].op!=="lock_v11"||L[0].cat!=="effect"||q.what!=="attack"||q.tgt!=="this"||!keysIn(q,["what","tgt","i"])) return null;
    return {op:"lock",params:{what:"attack",who:"self",turn:"my_next",i:q.i}}; }
  if(p.window==="opp_next_turn"&&p.until==="opp_turn_end"&&p.bind==="this_instance"&&keysIn(p,["window","from","until","bind"])){
    if(L.length===1){ const q=P(L[0]); if(L[0].op!=="reduce_damage"||L[0].cat!=="effect"||!Number.isInteger(q.n)||q.n<1||q.n>300||q.tgt!=="this"||!keysIn(q,["n","tgt","i"])) return null;
      return {op:"shield",params:{who:"self",turn:"opp_next",less:q.n,i:q.i}}; }
    if(L.length===2){ const [a,b]=L, qa=P(a), qb=P(b);
      const okA=a.op==="prevent_damage"&&a.cat==="effect"&&qa.tgt==="this"&&keysIn(qa,["source","tgt","i"])&&qa.source&&qa.source.owner==="opp"&&qa.source.from==="attacks"&&keysIn(qa.source,["owner","from"]);
      const okB=b.op==="prevent_effects"&&b.cat==="effect"&&qb.tgt==="this"&&qb.who==="opp"&&qb.exclude_damage===false&&Array.isArray(qb.from)&&qb.from.length===1&&qb.from[0]==="attacks"&&keysIn(qb,["from","who","exclude_damage","tgt","i"]);
      if(!okA||!okB) return null; return {op:"shield",params:{who:"self",turn:"opp_next",all:true,i:qa.i}}; } }
  return null; }

/* ---- podstawienia 1:1 ---- */
function swap(n){
  const q=P(n); if(n.cat!=="effect"&&!(n.cat==="cost"&&n.op==="discard")) return null;
  if(n.cat==="cost"&&!(n.op==="discard"&&q.tgt==="own_player"&&(q.what==="hand"||q.what==="card_from_hand"))&&!(n.op==="discard"&&q.tgt==="this"&&(q.what==="energy"||q.what==="all_energy"))) return null;
  if(n.op==="switch"&&q.from==="bench"&&q.n===1&&q.tgt==="my_active"&&keysIn(q,["from","n","tgt","i"])) return {op:"switch_self",params:{with:"my_bench:1",i:q.i}};
  if(n.op==="choose_cards"&&q.who==="me"&&q.zone==="deck"&&q.min===1&&Number.isInteger(q.max)&&q.max>=1&&q.out==="sel"&&keysIn(q,["who","zone","filter","min","max","out","i"])) return {op:"choose_cards",params:Object.assign({},q,{min:0})};   /* szukanie w talii: min 1 -> 0 (reguły: można nie znaleźć; silnik pyta od 0) */
  if(n.op==="gust"&&q.scope==="chosen"&&q.tgt==="opp_bench_any"&&keysIn(q,["scope","tgt","i"])) return {op:"switch_gust",params:{target:"opp_bench:1",i:q.i}};
  if(n.op==="discard"&&q.tgt==="this"){
    if(q.what==="all_energy"&&keysIn(q,["what","tgt","i"])) return {op:"discard_energy",params:{from:"self",n:99,i:q.i}};
    if(q.what==="energy"&&Number.isInteger(q.n)&&q.n>=1&&keysIn(q,["what","n","tgt","i"])) return {op:"discard_energy",params:{from:"self",n:q.n,i:q.i}};
    if(q.what==="energy"&&Number.isInteger(q.n)&&q.n>=1&&/^\{[A-Z]\} Energy$/.test(String(q.filter))&&keysIn(q,["what","n","tgt","filter","i"])) return {op:"discard_energy",params:{from:"self",n:q.n,type:String(q.filter).slice(0,3),i:q.i}}; }
  if(n.op==="discard"&&q.tgt==="own_player"){
    if(q.what==="hand"&&keysIn(q,["what","tgt","i"])) return {op:"discard_hand",params:{n:99,i:q.i}};
    if(q.what==="card_from_hand"&&Number.isInteger(q.n)&&q.n>=1&&keysIn(q,["what","n","tgt","i"])) return {op:"discard_hand",params:{n:q.n,i:q.i}}; }
  return null; }

/* ---- reveal chosen_card: usuń (+ `did` bramkujący tylko reveal) ---- */
function dropReveals(eff){
  const ix=index(eff); const rm=new Set(); const rewire=[];
  for(const r of eff.nodes){ if(r.op!=="reveal"||r.cat!=="effect") continue; const q=P(r); if(q.what!=="chosen_card"||q.tgt!=="own_player"||!keysIn(q,["what","tgt","i"])) continue;
    const inE=(eff.edges||[]).filter(e=>e.to===r.id); if(inE.length!==1) continue; const e0=inE[0]; if((ix.out[r.id+"|flow"]||[]).length||Object.keys(ix.out).some(k=>k.indexOf(r.id+"|")===0)) continue;
    const par=ix.by[e0.from]; let ok=false;
    if(par&&par.op==="did"&&par.cat==="if"&&e0.out==="then"&&keysIn(P(par),["ref","src"])){ /* did{ref:choose_cards}: then=[reveal] */
      const src=eff.nodes.find(x=>P(x).i===P(par).ref&&x.op==="choose_cards"); if(!src) continue;
      if((ix.out[par.id+"|then"]||[]).length!==1||(ix.out[par.id+"|else"]||[]).length) continue;
      /* między choose_cards a move_card(hand) albo tuż po przeniesieniu (Ultra Ball) – reveal tylko po wyszukiwaniu, zawsze do ręki */
      const mv=eff.nodes.find(x=>x.op==="move_card"&&P(x).ref==="$sel"&&P(x).i===P(par).ref); if(!mv||P(mv).to!=="hand") continue;
      rm.add(r.id); rm.add(par.id); rewire.push(par.id); ok=true; }
    if(!ok) continue; }
  if(!rm.size) return eff;
  /* usunięcie węzłów: krawędź wchodząca do `did` podłączana do jego następnika `flow` (jeśli jest) */
  let edges=(eff.edges||[]).slice(); const nodes=eff.nodes.filter(n=>!rm.has(n.id));
  for(const id of rewire){ const inc=edges.filter(e=>e.to===id), nxt=edges.filter(e=>e.from===id&&e.out==="flow"); if(inc.length!==1||nxt.length>1) return eff;
    const keep=edges.filter(e=>e.from!==id&&e.to!==id); if(nxt.length) keep.push(Object.assign({},inc[0],{to:nxt[0].to})); edges=keep; }
  edges=edges.filter(e=>!rm.has(e.from)&&!rm.has(e.to));
  return Object.assign({},eff,{nodes,edges}); }

function pre(eff){
  if(!eff||!Array.isArray(eff.nodes)||!Array.isArray(eff.edges||[])||API.off) return eff;
  let e=eff, ch=false;
  /* 1) lasting (każdy osobno; ogon po `flow` w obrębie gałęzi) */
  for(const l of e.nodes.filter(n=>n.op==="lasting"&&n.cat==="effect")){
    const ix=index(e); const L=tail(ix,l.id); if(!L||!L.length) continue; if(L.some(n=>n.cat!=="effect")) continue;
    const fu=lastingFused(l,L); if(!fu) continue; const ids=new Set(L.map(n=>n.id));
    e=Object.assign({},e,{nodes:e.nodes.filter(n=>!ids.has(n.id)).map(n=>n.id===l.id?Object.assign({id:l.id,cat:"effect",st:"ok",x:n.x,y:n.y},fu):n),edges:(e.edges||[]).filter(x=>x.from!==l.id&&!ids.has(x.from)&&!ids.has(x.to))}); ch=true; }
  /* 2) podstawienia 1:1 */
  const inBr=new Set((e.edges||[]).filter(x=>x.out==="then"||x.out==="else").map(x=>x.to));   /* gust w gałęzi (Pokémon Catcher: moneta): stary parser nie rzuca monetą przy pustej Ławce rywala ⇒ różnica RNG, zostaje w fallbacku (do decyzji) */
  const nn=e.nodes.map(n=>{ if(n.op==="gust"&&inBr.has(n.id)&&!API.catcher) return n; const s=swap(n); if(!s) return n; ch=true; return Object.assign({},n,s); });
  if(ch) e=Object.assign({},e,{nodes:nn});
  /* 3) reveal */
  const e2=dropReveals(e); if(e2!==e){ e=e2; ch=true; }
  return ch?e:eff; }

const API={off:false,catcher:false,pre,swap,lastingFused,dropReveals};
root.CF11T30=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxPre1=fxPre; fxPre=eff=>CF11T30.pre(fxPre1(eff)); }   /* 3.0: fuzje v2 -> bloki silnika */
/* flow-cf11-30-end */
