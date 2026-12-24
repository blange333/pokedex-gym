/* flow-cf11-ls-start */
/* CardFlow 1.1g – P5: okna `lasting` (when.window) → pola silnika (fuzja) + rejestr ogólny f.ls{g,body} pod flagą FLOWX.lsGen (domyślnie WYŁĄCZONĄ).
   Rdzeń bez DOM i bez stanu gry (node + index.html). Czyste przekształcenie grafu efektu (nodes/edges) – wołane jako nakładka na fxPre (po fuzji 4C+: lasting → damaged_by_attack{listener} → counters).
   Fuzje (zawsze, bez flagi – wynik IDENTYCZNY ze starym torem; stare pola d.sand/d.trap):
     1. lasting{until:opp_turn_end, bind:defender, ev:attack_declared} → flip{n∈{1,2}} → gate{cmp heads/tails ≡ „co najmniej jedna reszka”} → then attack_fails{tgt:defender}
        ⇒ listen_attack{flip:n, fail:"any_tails"}   (Sandygast „Sand Attack”, Octillery „Jet of Ink”; stan: d.sand=T, d.sandN=n)
     2. lasting{until:opp_turn_end, bind:defender (bez ev)} → lock_v11{what:retreat, tgt:defender}  ⇒ lock{who:"defending", turn:"opp_next", what:"retreat"}   (Dusknoir „Shadow Bind”, stan: d.trap)
   Rejestr ogólny (TYLKO gdy FLOWX.lsGen): lasting{ev:attack_declared|damaged_by_attack, window} + reszta łańcucha jako CIAŁO ⇒ lasting_reg{body:[{n,then,else}]}; silnik zapisuje wpis w f.ls
     (k,ev,T0,T1,c,bind,body,src) i odpala ciało przy zdarzeniu (lsFireDecl w attack(), lsFire w hurtFx). Ciało: flip (max 1, n=1..2), gate cmp heads/tails (subject any), counters_v11{tgt:attacker} (tylko damaged_by_attack),
     attack_fails{tgt:defender} (tylko attack_declared). Bez choice/may/damage*. Niedopasowane okna zostają `lasting` ⇒ kompilator: „blok lasting niezaimplementowany” ⇒ stary parser (fallback bezpieczny).
   Nie ruszamy: rest/restA (U1), weak (U3), until_leaves_active kończy też ewolucja/dewolucja (lsEnd – U6). */
(function(root){
"use strict";
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const CMPF={"<":(a,b)=>a<b,"<=":(a,b)=>a<=b,"==":(a,b)=>a===b,"!=":(a,b)=>a!==b,">=":(a,b)=>a>=b,">":(a,b)=>a>b};
const CFc=()=>root.CF11||(typeof require!=="undefined"?require("./flow-cf11-core.js"):null);
const flagOn=()=>!!(root.FLOWX&&root.FLOWX.lsGen);
const WIN={opp_next_turn:1,own_next_turn:1,until_end_of_turn:1,until_leaves_active:1};

/* zbiór liczb orłów h∈0..n, dla których bramka cmp (heads|tails, subject any) jest prawdziwa; null = nie umiem */
function coinSet(g,n){
  if(!g||g.predicate!=="cmp"||g.subject!=="any"||(g.var!=="heads"&&g.var!=="tails")||typeof g.value!=="number"||!has(CMPF,g.op)) return null;
  const out=[]; for(let h=0;h<=n;h++){ const v=g.var==="heads"?h:n-h; if(CMPF[g.op](v,g.value)) out.push(h); } return out; }
const anyTails=n=>{ const a=[]; for(let h=0;h<n;h++) a.push(h); return a; };      /* co najmniej jedna reszka ⇔ orłów < n */

function index(eff){ const by={}, out={}; for(const n of eff.nodes) by[n.id]=n; for(const e of eff.edges||[]){ const k=e.from+"|"+e.out; (out[k]||(out[k]=[])).push(e.to); } return {by,out}; }
/* łańcuch od węzła `from` po wyjściu o → lista {n,then,else}; null przy cyklu/rozgałęzieniu; ids = zebrane węzły */
function chain(ix,from,o,ids,seen){
  const L=[]; const l0=ix.out[from+"|"+o]||[]; if(l0.length>1) return null; let cur=l0[0];
  while(cur){ if(seen.has(cur)) return null; seen.add(cur); ids.add(cur); const n=ix.by[cur]; if(!n) return null; const it={n,then:null,else:null};
    for(const k of Object.keys(ix.out)) if(k.indexOf(cur+"|")===0&&k!==cur+"|flow"&&k!==cur+"|then"&&k!==cur+"|else") return null;
    if(n.cat==="if"){ it.then=chain(ix,n.id,"then",ids,seen); it.else=chain(ix,n.id,"else",ids,seen); if(it.then===null||it.else===null) return null; }
    else if((ix.out[cur+"|then"]||[]).length||(ix.out[cur+"|else"]||[]).length) return null;
    L.push(it); const nx=ix.out[cur+"|flow"]||[]; if(nx.length>1) return null; cur=nx[0]; }
  return L; }
const keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k));

function fuseSand(L,p){
  if(p.ev!=="attack_declared"||p.until!=="opp_turn_end"||p.bind!=="defender") return null;
  if(L.length!==2) return null; const [fl,gt]=L;
  if(fl.n.op!=="flip"||fl.n.cat!=="effect"||fl.then||fl.else||!keysIn(fl.n.params,["n"])||![1,2].includes(fl.n.params.n)) return null;
  if(gt.n.cat!=="if"||gt.n.op!=="gate"||!keysIn(gt.n.params,["g","src","gid"])||(gt.else&&gt.else.length)||!gt.then||gt.then.length!==1) return null;
  const af=gt.then[0]; if(af.n.op!=="attack_fails"||af.then||af.else||!keysIn(af.n.params,["tgt","i"])||af.n.params.tgt!=="defender") return null;
  const n=fl.n.params.n, cs=coinSet(gt.n.params.g,n), want=anyTails(n);
  if(!cs||JSON.stringify(cs)!==JSON.stringify(want)) return null;
  return {op:"listen_attack",params:{flip:n,fail:"any_tails"}}; }
function fuseTrap(L,p){
  if(has(p,"ev")||p.until!=="opp_turn_end"||p.bind!=="defender"||p.window!=="opp_next_turn") return null;
  if(L.length!==1) return null; const it=L[0]; if(it.then||it.else) return null;
  const q=it.n.params||{}; if(it.n.op!=="lock_v11"||it.n.cat!=="effect"||!["retreat","status","move_counters","tool_effects"].includes(q.what)||q.tgt!=="defender"||!keysIn(q,["what","tgt","i"])) return null;
  return {op:"lock",params:{what:q.what,who:"defending",turn:"opp_next"}}; }

/* walidacja CIAŁA rejestru ogólnego; zwraca "" albo powód */
function bodyWhy(body,ev){
  const C=CFc(); let flips=0, lastFlip=null, why="";
  const walk=L=>{ for(const it of L||[]){ if(why) return; const n=it.n, q=n.params||{};
      if(n.cat==="if"){ if(n.op!=="gate"){ why="okno: warunek "+n.op; return; }
        const g=q.g; if(!g||g.predicate!=="cmp"||g.subject!=="any"||(g.var!=="heads"&&g.var!=="tails")||typeof g.value!=="number"||!has(CMPF,g.op)){ why="okno: bramka ciała tylko cmp heads/tails"; return; }
        const w0=C&&C.checkGateNode?C.checkGateNode(n,"attack"):""; if(w0){ why="okno: bramka: "+w0; return; }
        if(!lastFlip){ why="okno: bramka heads/tails bez rzutu"; return; }
        walk(it.then); walk(it.else); continue; }
      if(n.cat!=="effect"){ why="okno: ciało "+n.cat; return; }
      if(n.op==="flip"){ if(++flips>1||!keysIn(q,["n"])||![1,2].includes(q.n)){ why="okno: flip (max 1, n=1..2)"; return; } lastFlip=n; }
      else if(n.op==="counters_v11"){ if(ev!=="damaged_by_attack"||q.tgt!=="attacker"||!Number.isInteger(q.n)||q.n<1||q.n>30||!keysIn(q,["n","tgt","i"])){ why="okno: counters_v11 tylko {attacker, n 1..30} przy damaged_by_attack"; return; } }
      else if(n.op==="attack_fails"){ if(ev!=="attack_declared"||q.tgt!=="defender"||!keysIn(q,["tgt","i"])){ why="okno: attack_fails tylko {defender} przy attack_declared"; return; } }
      else { why="okno: ciało "+n.op; return; }
      if(it.then||it.else){ why="okno: dzieci węzła "+n.op; return; } } };
  if(!Array.isArray(body)||!body.length) return "okno: puste ciało";
  walk(body); return why; }
function regWhy(n,k){
  const p=n&&n.params||{}; if(k!=="attack") return "okno: tylko ataki";
  if(!has(WIN,p.window)) return "okno: "+p.window;
  const okCombo=(p.ev==="attack_declared"&&p.bind==="defender")||(p.ev==="damaged_by_attack"&&p.bind==="this_instance"); if(!okCombo) return "okno: ev/bind "+p.ev+"/"+p.bind;
  return bodyWhy(p.body,p.ev); }

function strip(eff,ids,lid,fused){
  const nodes=eff.nodes.filter(n=>!ids.has(n.id)).map(n=>n.id===lid?Object.assign({id:lid,cat:"effect",st:"ok",x:n.x,y:n.y},fused):n);
  const edges=(eff.edges||[]).filter(e=>e.from!==lid&&!ids.has(e.from)&&!ids.has(e.to));
  return Object.assign({},eff,{nodes,edges}); }

/* nakładka na fxPre: eff → eff (kopia) albo ten sam obiekt */
function pre(eff){
  if(!eff||!Array.isArray(eff.nodes)||!Array.isArray(eff.edges||[])) return eff;
  const ls=eff.nodes.filter(n=>n.op==="lasting"); if(ls.length!==1) return eff; const l=ls[0], p=l.params||{};
  if((eff.edges||[]).filter(e=>e.to===l.id).length!==1) return eff;
  const ix=index(eff), ids=new Set(), seen=new Set([l.id]); const L=chain(ix,l.id,"flow",ids,seen); if(!L||!L.length) return eff;
  const f1=API.fuseOff?null:(fuseSand(L,p)||fuseTrap(L,p)); if(f1) return strip(eff,ids,l.id,{op:f1.op,params:f1.params});
  if(flagOn()&&has(WIN,p.window)&&(p.ev==="attack_declared"||p.ev==="damaged_by_attack")){
    const reg={op:"lasting_reg",params:{window:p.window,ev:p.ev,bind:p.bind,until:p.until,body:L.map(function cl(it){ return {n:JSON.parse(JSON.stringify(it.n)),then:it.then&&it.then.map(cl),else:it.else&&it.else.map(cl)}; })}};
    return strip(eff,ids,l.id,reg); }
  return eff; }

const API={fuseOff:false,pre,coinSet,anyTails,bodyWhy,regWhy,
  listenOk:(n,k)=>k==="attack"&&!!n.params&&[1,2].includes(n.params.flip)&&n.params.fail==="any_tails",
  regOk:(n,k)=>regWhy(n,k)==="",
  /* okno → [T0,T1] względem tury T nałożenia (opp_next_turn: T+1; own_next_turn: T+2; until_end_of_turn: T; until_leaves_active: [T,∞)) */
  span:(win,T)=>win==="opp_next_turn"?[T+1,T+1]:win==="own_next_turn"?[T+2,T+2]:win==="until_end_of_turn"?[T,T]:[T,Infinity]};
root.CF11L=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

{ const fxPre0=fxPre; fxPre=eff=>CF11L.pre(fxPre0(eff)); }          /* P5: okna lasting -> pola silnika (fuzja) / rejestr ogólny pod flagą */
FX_OPS.listen_attack=(n,k)=>CF11L.listenOk(n,k); FX_OPS.lasting_reg=(n,k)=>CF11L.regOk(n,k);
if(typeof FLOWX.lsGen==="undefined") FLOWX.lsGen=false;             /* U2: rejestr ogólny domyślnie WYŁĄCZONY */
/* flow-cf11-ls-end */
