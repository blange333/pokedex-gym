/* flow-cf11-32-start */
/* CardFlow 1.1g – Fala 3.2: ataki i Trenerzy – blok `snipe` (obrażenia w wybrany cel) na funkcjach STAREGO toru (splitAtk / pick / bot wg `sc`).
   Fuzja (ścisła, keysIn; nieznane pole = brak fuzji = stary parser):
     shuffle_into_deck{attached,all_energy,this} ⇒ shuffle_energy{}
     damage_v11{scope:chosen,tgt:opp_bench_any[,scale damage_counters]} ⇒ snipe_bench{d[,perD]}
     damage_v11{tgt:chosen, owner:opp, mod:"", n:d, count?:1..3}  ⇒ snipe{n:count||1, d, wr:1}
   Semantyka (tekst karty = stary parser): „d obrażeń w N Pokémonów rywala (nie stosuj Słabości/Odporności dla Ławki)”: różne cele, Aktywny ze Słabością i Odpornością, Ławka bez i chroniona przez benchSafe;
   wybór człowieka = pick, bot = ranking `sc` splitAtk; KO/Nagrody/promocja = afterHit na końcu ataku (post-atak starego toru). */
(function(root){
"use strict";
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k));
const P=n=>n.params||{};
function swap(n){
  if(n.cat==="effect"&&n.op==="shuffle_into_deck"){ const z=P(n); if(z.from==="attached"&&z.what==="attached"&&z.filter==="all_energy"&&z.tgt==="this"&&keysIn(z,["from","what","filter","tgt","i"])) return {op:"shuffle_energy",params:{i:z.i}}; return null; }   /* „tasuje całą Energię z siebie do talii” (eShufDo starego toru; v1 shuffle_into_deck/attached tasuje CAŁEGO Pokémona) */
  if(n.cat!=="effect"||n.op!=="damage_v11") return null; const q=P(n);
  /* „d obrażeń w 1 Pokémona z Ławki rywala” (bez Słabości/Odporności; ewent. „za każdy znacznik obrażeń na nim” = tylko ranni) */
  if(q.scope==="chosen"&&q.tgt==="opp_bench_any"&&Number.isInteger(q.n)&&q.n>=10&&q.n%10===0&&q.count===1||(q.scope==="chosen"&&q.tgt==="opp_bench_any"&&!has(q,"count")&&Number.isInteger(q.n)&&q.n>=10&&q.n%10===0)){
    const ign=Array.isArray(q.ignore)&&q.ignore.length===2&&q.ignore.includes("weakness")&&q.ignore.includes("resistance");
    if(ign&&q.mod===""&&!has(q,"scale")&&!has(q,"op")&&keysIn(q,["scope","n","count","ignore","tgt","mod","i"])) return {op:"snipe_bench",params:{d:q.n,i:q.i}};
    if((ign||!has(q,"ignore"))&&q.mod==="x"&&q.op==="x"&&q.scale&&q.scale.per==="damage_counters"&&q.scale.subject==="defender"&&keysIn(q.scale,["per","subject"])&&!has(q,"count")&&keysIn(q,["scope","n","ignore","op","scale","tgt","mod","i"])) return {op:"snipe_bench",params:{d:q.n,perD:1,i:q.i}};
    return null; }
  if(q.tgt==="chosen"&&q.owner==="opp"&&q.mod===""&&Number.isInteger(q.n)&&q.n>=10&&q.n%10===0&&(!has(q,"count")||[1,2,3].includes(q.count))&&keysIn(q,["owner","n","count","tgt","mod","i"]))
    return {op:"snipe",params:{n:q.count||1,d:q.n,wr:1,i:q.i}};
  return null; }
/* damage_v11{chosen,count 1..3,ignore W+R} → ignore_effects{chosen}: bez Słabości/Odporności także dla Aktywnego (stary tor: salvo bez wr; efekty na celach stary tor ignoruje tak samo) ⇒ snipe{wr:0}, węzeł ignore_effects usunięty */
function ieFuse(eff){
  const ie=eff.nodes.filter(n=>n.op==="ignore_effects"&&n.cat==="effect"); if(ie.length!==1) return null; const g=ie[0], gq=P(g);
  if(gq.tgt!=="chosen"||gq.owner!=="opp"||!keysIn(gq,["owner","tgt","i"])) return null;
  const ein=(eff.edges||[]).filter(e=>e.to===g.id); if(ein.length!==1||ein[0].out!=="flow"||(eff.edges||[]).some(e=>e.from===g.id)) return null;
  const d=eff.nodes.find(n=>n.id===ein[0].from); if(!d||d.op!=="damage_v11"||d.cat!=="effect") return null; const q=P(d);
  if(!(q.tgt==="chosen"&&q.owner==="opp"&&q.mod===""&&Number.isInteger(q.n)&&q.n>=10&&q.n%10===0&&[1,2,3].includes(q.count)&&Array.isArray(q.ignore)&&q.ignore.length===2&&q.ignore.includes("weakness")&&q.ignore.includes("resistance")&&keysIn(q,["owner","n","count","ignore","tgt","mod","i"]))) return null;
  return Object.assign({},eff,{nodes:eff.nodes.filter(n=>n.id!==g.id).map(n=>n.id===d.id?Object.assign({},n,{op:"snipe",params:{n:q.count,d:q.n,wr:0,i:q.i}}):n),edges:(eff.edges||[]).filter(e=>e.to!==g.id&&e.from!==g.id)}); }
/* Unfair Stamp / Archer: shuffle_into_deck{hand,both_players} → draw{n} → draw_v11{opp_player,n} (prosty łańcuch flow) ⇒ ustamp{me,op} (ustampDo starego toru: tasuje obie ręce, dobiera) */
function stampFuse(eff){
  const E=eff.edges||[], by={}; for(const n of eff.nodes) by[n.id]=n; const nx=id=>E.filter(e=>e.from===id);
  const a=eff.nodes.find(n=>n.op==="shuffle_into_deck"&&n.cat==="effect"&&P(n).what==="hand"&&P(n).tgt==="both_players"&&keysIn(P(n),["from","what","tgt","i"])&&(!has(P(n),"from")||P(n).from==="hand")); if(!a) return null;
  const e1=nx(a.id); if(e1.length!==1||e1[0].out!=="flow") return null; const b=by[e1[0].to];
  if(!b||b.op!=="draw"||b.cat!=="effect"||!Number.isInteger(P(b).n)||P(b).n<1||!keysIn(P(b),["n","i"])) return null;
  const e2=nx(b.id); if(e2.length!==1||e2[0].out!=="flow") return null; const c=by[e2[0].to];
  if(!c||c.op!=="draw_v11"||c.cat!=="effect"||P(c).tgt!=="opp_player"||!Number.isInteger(P(c).n)||P(c).n<1||!keysIn(P(c),["n","tgt","i"])||nx(c.id).length) return null;
  const ein=E.filter(e=>e.to===a.id); if(ein.length!==1) return null;
  return Object.assign({},eff,{nodes:eff.nodes.filter(n=>n.id!==b.id&&n.id!==c.id).map(n=>n.id===a.id?Object.assign({},n,{op:"ustamp",params:{me:P(b).n,op:P(c).n,i:P(a).i}}):n),edges:E.filter(e=>e.from!==a.id&&e.from!==b.id&&e.to!==b.id&&e.to!==c.id)}); }
/* b2_17 (Budew): lasting{opp_next_turn,this_instance} → lock_v11{play_item,opp_player} ⇒ no_item (o.noItem=T+1, jak fx.noItem starego toru) */
function itemLockFuse(eff){
  const E=eff.edges||[], by={}; for(const n of eff.nodes) by[n.id]=n;
  const l=eff.nodes.find(n=>n.op==="lasting"&&n.cat==="effect"); if(!l) return null; const q=P(l);
  if(!(q.window==="opp_next_turn"&&q.from==="now"&&q.until==="opp_turn_end"&&q.bind==="this_instance"&&keysIn(q,["window","from","until","bind"]))) return null;
  const e1=E.filter(e=>e.from===l.id); if(e1.length!==1||e1[0].out!=="flow") return null; const k=by[e1[0].to];
  if(!k||k.op!=="lock_v11"||k.cat!=="effect"||P(k).what!=="play_item"||P(k).tgt!=="opp_player"||!keysIn(P(k),["what","tgt","i"])||E.some(e=>e.from===k.id)) return null;
  if(E.filter(e=>e.to===l.id).length!==1) return null;
  return Object.assign({},eff,{nodes:eff.nodes.filter(n=>n.id!==k.id).map(n=>n.id===l.id?{id:l.id,cat:"effect",st:n.st||"ok",x:n.x,y:n.y,op:"no_item",params:{i:P(k).i}}:n),edges:E.filter(e=>e.from!==l.id&&e.to!==k.id)}); }
function pre(eff){
  if(!eff||!Array.isArray(eff.nodes)||API.off) return eff;
  { const f=itemLockFuse(eff); if(f) eff=f; }
  { const f=stampFuse(eff); if(f) eff=f; }
  { const f=ieFuse(eff); if(f) return f; }
  let ch=false; const nn=eff.nodes.map(n=>{ const s=swap(n); if(!s) return n; ch=true; return Object.assign({},n,s); });
  return ch?Object.assign({},eff,{nodes:nn}):eff; }
/* predykat knocked_out_by_attack{during:"opp_last_turn"[,filter]} = `koLast` starego toru: p.koNT===T-1 i któryś z p.koN (nazwy KO w turze rywala) zaczyna się od przedrostka (filter) */
const koPref=g=>{ const f=g.filter; if(f===undefined) return ""; const s=typeof f==="string"?f:(f&&typeof f==="object"&&Object.keys(f).length===1&&typeof f.tag==="string"?f.tag:null); return s&&/^[A-Z0-9][A-Za-z0-9.&\- ]*'s$/.test(s)?s:null; };
function koPred(CF){ if(!CF||!CF.GATE_PRED||CF.GATE_PRED.knocked_out_by_attack) return;
  CF.GATE_PRED.knocked_out_by_attack={kinds:["player"],check:g=>{ for(const k of Object.keys(g)) if(!["subject","predicate","during","filter","notes"].includes(k)) return "nieznane pole "+k; if(g.during!=="opp_last_turn") return "knocked_out_by_attack during "+g.during; return koPref(g)===null?"knocked_out_by_attack filter":""; },
    ev:(x,S,g,env)=>{ const pr=koPref(g); return !!(env&&env.T&&S&&S.koNT===env.T()-1&&(S.koN||[]).some(n=>!pr||String(n).startsWith(pr))); }}; }
/* in_play{name,zone:"bench"} dla gracza (S40: „nie masz Lunatone na Ławce”) = needOk("lunatone"): p.bench.some(g=>g.c.n===name) (sama Ławka, nazwa dokładna) */
function ipZone(CF){ if(!CF||!CF.GATE_PRED||!CF.GATE_PRED.in_play||CF.GATE_PRED.in_play.zoneOk) return; const ip=CF.GATE_PRED.in_play;
  CF.GATE_PRED.in_play={zoneOk:1,kinds:ip.kinds,check:(g,kind)=>{ if(!has(g,"zone")) return ip.check(g,kind); if(g.zone!=="bench"||kind!=="player"||!has(g,"name")||has(g,"name_contains")||has(g,"kind")) return "in_play zone "+g.zone; const g2=Object.assign({},g); delete g2.zone; return ip.check(g2,kind); },
    ev:(x,S,g,env)=>{ if(!has(g,"zone")) return ip.ev(x,S,g,env); return !!(S&&Array.isArray(S.bench)&&S.bench.some(f=>f.c.n===g.name)); }}; }
const API={off:false,pre,swap,koPred,koPref,ipZone};
root.CF11T32=API; if(typeof window!=="undefined"||root.CF11) { koPred(root.CF11); ipZone(root.CF11); }
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxPre3=fxPre; fxPre=eff=>CF11T32.pre(fxPre3(eff)); }   /* 3.2: damage_v11{chosen} -> snipe */
FX_OPS.snipe=(n,k)=>{ const q=n.params||{}; return k==="attack"&&Number.isInteger(q.n)&&q.n>=1&&q.n<=3&&Number.isInteger(q.d)&&q.d>=10&&(q.wr===1||q.wr===0); };
FX_OPS.shuffle_energy=(n,k)=>k==="attack";
FX_OPS.no_item=(n,k)=>k==="attack";
FX_OPS.attack_fails=(n,k)=>k==="attack"&&(n.params||{}).tgt==="this";
FX_OPS.ustamp=(n,k)=>{ const q=n.params||{}; return k==="trainer"&&Number.isInteger(q.me)&&Number.isInteger(q.op); };
FX_OPS.snipe_bench=(n,k)=>{ const q=n.params||{}; return k==="attack"&&Number.isInteger(q.d)&&q.d>=10; };
/* flow-cf11-32-end */
