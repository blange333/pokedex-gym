/* flow-cf11-req-start */
/* CardFlow 1.1g – P4: `requires` (legalność zagrania karty Trenera i legalność ataku) + `restrictions` (not_first_turn, once_per_turn, allow_first_turn).
   Rdzeń bez DOM i bez stanu gry (node + index.html); wymaga window.CF11 (flow-cf11-core.js). Silnik składa env = {stad(), hp(f), rc(f)}.
   Zasady (decyzje P4):
   - `requires` to bramka ze słownika CF11 sprawdzana PRZED zagraniem (trOk / atkInfo / bestAtk); bez monet (heads/tails) i bez `chosen` (nie ma jeszcze wyboru).
   - hand_size w `requires` liczy rękę BEZ zagrywanej karty (Trener w trOk jest jeszcze na ręce, w fxTrainer już na kupce) => ta sama wartość w legalności i w bramce w efekcie.
   - not_first_turn = „nie w pierwszej turze TEGO gracza” (p.turns>=2), dla obu graczy; nie jest zmienną bramki (var turn_number_own zostaje poza słownikiem `if gate`).
   - allow_first_turn (bez/z `condition`) = wolno użyć w pierwszej turze GRY (T===1; dziś: ft1 / firstOK ze starego parsera); once_per_turn tylko dla Trenera (klucz = nazwa karty, znacznik p.cf11q[nazwa]=T ustawiany w fxTrainer).
   - efekt bez `requires` i bez tych trzech restrykcji jest oddawany staremu torowi bez zmian (hasReq=false => wrapCompile = prev). Wpisy spoza trzech typów restrykcji są ignorowane (jak dotąd). */
(function(root){
"use strict";
const CF=root.CF11||(typeof require!=="undefined"?require("./flow-cf11-core.js"):null);
const has=(o,k)=>o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k);
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const RTYPES=new Set(["once_per_turn","not_first_turn","allow_first_turn"]);
const leaves=(g,acc)=>{ if(isObj(g)){ if(g.predicate===undefined&&Array.isArray(g.args)) g.args.forEach(a=>leaves(a,acc)); else acc.push(g); } return acc; };

const hasReq=eff=>!!eff&&typeof eff==="object"&&((has(eff,"requires")&&eff.requires!=null)||(Array.isArray(eff.restrictions)&&eff.restrictions.some(r=>isObj(r)&&RTYPES.has(r.type))));

/* kontrola słownika: "" = ok, inaczej powód odrzucenia (flow nieaktywny, gra zostaje przy starym parserze) */
function gateOk(g,kind){
  const w=CF.gateCheck(g,0,kind); if(w) return w;
  if(CF.coinVars(g).size) return "moneta (heads/tails) w warunku zagrania";
  if(leaves(g,[]).some(l=>l.subject==="chosen")) return "chosen w warunku zagrania";
  return ""; }
function check(eff,kind){
  kind=kind||(eff&&eff.kind);
  if(has(eff,"requires")&&eff.requires!=null){ const w=gateOk(eff.requires,kind); if(w) return "requires: "+w; }
  for(const r of Array.isArray(eff.restrictions)?eff.restrictions:[]){
    if(!isObj(r)||!RTYPES.has(r.type)) continue;
    if(kind!=="attack"&&kind!=="trainer") return "restrictions: "+r.type+" tylko w ataku/Trenerze";
    if(has(r,"applies_to")&&r.applies_to!=null) return "restrictions: "+r.type+" z applies_to";
    if(r.type==="once_per_turn"){ if(kind!=="trainer") return "restrictions: once_per_turn tylko w Trenerze"; if(r.scope!==undefined&&r.scope!==null&&r.scope!=="turn") return "restrictions: once_per_turn scope "+r.scope; }
    if(has(r,"condition")&&r.condition!=null){ if(r.type!=="allow_first_turn") return "restrictions: "+r.type+" z condition"; const w=gateOk(r.condition,kind); if(w) return "restrictions: allow_first_turn condition: "+w; } }
  return ""; }
/* plan wykonawczy z efektu (po check): {gate, notFirst, once, allow:[null|bramka,...]} */
function plan(eff){
  const pl={gate:has(eff,"requires")&&eff.requires!=null?eff.requires:null,notFirst:false,once:false,allow:[]};
  for(const r of Array.isArray(eff.restrictions)?eff.restrictions:[]){ if(!isObj(r)) continue;
    if(r.type==="not_first_turn") pl.notFirst=true; else if(r.type==="once_per_turn") pl.once=true;
    else if(r.type==="allow_first_turn") pl.allow.push(has(r,"condition")&&r.condition!=null?r.condition:null); }
  return pl; }

/* nakładka na fxCompile: efekty bez requires/restrykcji idą dokładnie starą ścieżką; z nimi – kontrola słownika, wynik niesie .req */
function wrapCompile(prev){ return function(c,eff,src){
  if(!hasReq(eff)) return prev(c,eff,src);
  const w=check(eff,eff.kind); if(w) return {ok:false,why:w,tree:null,src};
  const r=prev(c,eff,src); if(!r||!r.ok) return r;
  return Object.assign({},r,{req:plan(eff)}); }; }

/* ---- opis powodu po polsku (UI: człowiek widzi, dlaczego karta/atak jest zablokowany) ---- */
const SUBJ_PL={own_player:"Ty",opp_player:"rywal",own_hand:"Twoja ręka",own_active:"Twój Aktywny",opp_active:"Aktywny rywala",this_pokemon:"ten Pokémon",attacker:"atakujący",defender:"Obrońca",stadium:"Stadion",any:"gra"};
const VAR_PL={prize_count:"liczba Nagród",hand_size:"liczba kart na ręce",deck_size:"liczba kart w talii",bench_count:"liczba Pokémonów na Ławce",energy_count:"liczba Energii",damage_counters:"liczba znaczników obrażeń",hp:"pozostałe HP",max_hp:"maks. HP",retreat_cost:"koszt wycofania",tool_count:"liczba Narzędzi"};
const OP_PL={"<=":"≤",">=":"≥","==":"=","!=":"≠","<":"<",">":">"};

function makeReq(env){
  const G=CF.makeGate(env);
  const view=(p,c)=>{ const i=p.hand?p.hand.indexOf(c):-1; if(i<0) return p; const v=Object.create(p); Object.defineProperty(v,"hand",{value:p.hand.filter((x,j)=>j!==i)}); return v; };
  const ctxOf=x=>({p:x.kind==="trainer"?view(x.p,x.c):x.p,o:x.o,f:x.kind==="attack"?(x.f||null):null,def:x.kind==="attack"&&x.o?x.o.act:null,c:x.c,kind:x.kind,sel:[],h:0,n:0});
  const gate=(x,g)=>G.fxGate(ctxOf(x),g)===true;
  function describe(x,g){
    if(!isObj(g)) return "?";
    if(g.predicate===undefined&&Array.isArray(g.args)){ const L=g.args.map(a=>describe(x,a)); return g.op==="NOT"?"nie ("+L[0]+")":"("+L.join(g.op==="OR"?" lub ":" i ")+")"; }
    const s=SUBJ_PL[g.subject]||g.subject;
    if(g.predicate==="cmp"){ let cur=""; try{ const S=CF.GATE_SUBJ[g.subject].get(ctxOf(x),env); const sv=CF.splitVar(g.var); if(S!=null&&CF.GATE_VAR[sv.v]) cur=" (teraz: "+CF.GATE_VAR[sv.v].ev(ctxOf(x),S,env)+")"; }catch(e){}
      return s+": "+(VAR_PL[g.var]||g.var)+" "+(OP_PL[g.op]||g.op)+" "+g.value+cur; }
    return s+": "+g.predicate+(g.kind?" "+g.kind:"")+(g.filter?" "+g.filter:""); }
  /* "" = grywalne; inaczej powód */
  function why(pl,x){
    if(!pl) return "";
    if(pl.notFirst&&(x.p.turns||0)<2) return "Tej karty nie można użyć w Twojej pierwszej turze.";
    if(pl.once&&x.p.cf11q&&x.c&&x.p.cf11q[x.c.n]===x.T) return "Tę kartę można zagrać tylko raz na turę.";
    if(pl.gate&&!gate(x,pl.gate)) return "Warunek zagrania niespełniony: "+describe(x,pl.gate)+".";
    return ""; }
  const ok=(pl,x)=>why(pl,x)==="";
  const firstOk=(pl,x)=>!!pl&&pl.allow.some(g=>g==null||gate(x,g));
  const mark=(pl,x)=>{ if(pl&&pl.once&&x.p&&x.c){ (x.p.cf11q||(x.p.cf11q={}))[x.c.n]=x.T; } };
  return {why,ok,firstOk,mark,describe};
}

const API={RTYPES,hasReq,check,plan,wrapCompile,makeReq,gateOk};
root.CF11Q=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

fxCompile=CF11Q.wrapCompile(fxCompile);
/* flow-cf11-req-end */
