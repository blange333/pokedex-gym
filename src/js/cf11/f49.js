/* flow-cf11-49-start */
/* CardFlow 1.1g – łatka 49: poprawki NOWEGO silnika wykryte w przeglądzie noc47 (każdy błąd odtworzony przed poprawką).
   (1) in_play{subject:stadium, owner:"own"|"opp"} – „If you have / your opponent has a Stadium in play” liczy tylko Stadion danego gracza (STAD.p = właściciel).
       Brak `owner` = jak dotąd (dowolny Stadion). Klucz `owner` dodaje adapter (A49.tag) tylko, gdy zdanie karty mówi „you have” / „your opponent has”.
   (2) tag(par,opts) – adapter: znakuje bramkę Stadionu właścicielem wg zdania karty.
   Reszta poprawek (licznik Energii wg typu, Ławka, tasowanie ręki rywala) jest w łatce patche/flow-cf11-49.py jako zamiany w silniku. */
(function(root){
"use strict";
const has=(o,k)=>o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k);
function ownerOf(txt){ const t=String(txt||"");
  if(/\bif you have a Stadium in play\b/i.test(t)) return "own";
  if(/\bif your opponent has a Stadium in play\b/i.test(t)) return "opp";
  return null; }
function tagGate(g,own){ if(!g||typeof g!=="object") return g;
  if(Array.isArray(g.args)) return Object.assign({},g,{args:g.args.map(a=>tagGate(a,own))});
  if(g.subject==="stadium"&&g.predicate==="in_play"&&g.kind==="Stadium"&&!has(g,"owner")&&!has(g,"name")&&!has(g,"name_contains")) return Object.assign({},g,{owner:own});
  return g; }
function tag(par,opts){ try{ if(!par||!par.condition) return par;
  const txt=(par.sentences&&par.sentences.join(" "))||(opts&&opts.sentences&&opts.sentences.join(" "))||""; const own=ownerOf(txt); if(!own) return par;
  const g2=tagGate(par.condition,own); if(g2===par.condition) return par;
  return Object.assign({},par,{condition:g2}); }catch(e){ return par; } }
function stadPred(CF){ if(!CF||!CF.GATE_PRED||!CF.GATE_PRED.in_play||CF.GATE_PRED.in_play.ownerOk) return; const ip=CF.GATE_PRED.in_play;
  CF.GATE_PRED.in_play=Object.assign({},ip,{ownerOk:1,
    check:(g,kind)=>{ if(!has(g,"owner")) return ip.check(g,kind); if(kind!=="stadium"||(g.owner!=="own"&&g.owner!=="opp")) return "in_play owner "+g.owner; const g2=Object.assign({},g); delete g2.owner; return ip.check(g2,kind); },
    ev:(x,S,g,env)=>{ if(!has(g,"owner")) return ip.ev(x,S,g,env); if(!S||!S.c||!S.p||!x||!x.p) return false; const mine=S.p===x.p; if(g.owner==="own"?!mine:mine) return false; const g2=Object.assign({},g); delete g2.owner; return ip.ev(x,S,g2,env); }}); }
const API={tag,ownerOf,stadPred};
root.CF11T49=API; if(typeof window!=="undefined"||root.CF11) stadPred(root.CF11);
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
/* flow-cf11-49-end */
