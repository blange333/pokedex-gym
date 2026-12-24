/* flow-cf11-33-start */
/* CardFlow 1.1g – Fala 3.3: reguły pasywne (when:passive: zdolność, Narzędzie, Stadion) v2 → istniejące bloki `rule` silnika 4F (target/source/op/what/n/cond/kinds), bez nowego interpretera.
   Dopasowanie ścisłe: kształt v2 (klucze efektów, warunek, restrictions, when) ORAZ dokładne zdanie karty; nieznane pole/zdanie = brak reguły = stary tor (fallback).
   Wynik ruleShape = {trig, rules:[R]} gdzie R jest RÓWNY (po normalizacji: bez `desc`) regule ze starego parsera (cardToFlow → ruleOf) – to dowód równoważności w cf11-33-test.js.
   post(r,par,opts): podmienia węzły efektu adaptera na [passive, rule…]; ruleOf(c,flow) i fxrCheck decydują, czy silnik wykona. Karta z regułą i drugim, nieprzetłumaczonym efektem:
   mask() wycisza tylko zdolności z names (ability) – dla Narzędzi i Stadionów wyciszany jest CAŁY tekst, więc tam fuzja wymaga, by v2 pokrywał cały tekst karty (patrz ruleShape: wszystkie zdania). */
(function(root){
"use strict";
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const isObj=o=>o&&typeof o==="object"&&!Array.isArray(o);
const STRUCT=["i","sentence","notes"];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/* efekt ma dokładnie te klucze (poza strukturalnymi) o dokładnie tych wartościach */
const effIs=(e,spec)=>isObj(e)&&Object.keys(e).filter(k=>!STRUCT.includes(k)).sort().join(",")===Object.keys(spec).sort().join(",")&&Object.keys(spec).every(k=>same(e[k],spec[k]));
const SELF={zone:"any",owner:"self",self:true,filt:[],guess:false};
const srcOf=(kinds)=>({kinds,owner:"opp_of_target",filt:[],zone:"any",guess:false});
const ANY_SRC={kinds:["any"],owner:"any",filt:[],zone:"any",guess:false};
const W="while_in_play";
const REMIND=/(?: \((?:Damage is not an effect\.|Existing effects are not removed\. Damage is not an effect\.|Damage from attacks is still taken\.|Pokémon ex, Pokémon V, etc\. have Rule Boxes\.)\))?/.source;
/* szablony: re = całe zdanie karty (zdania sklejone spacją), v2 = lista efektów, cond = wymagany warunek v2 (null = brak), build → {trig, rules} */
const T=[
 { id:"prev-self-atk-ab", kind:"ability", re:new RegExp("^Prevent all effects of your opponent's Pokémon's attacks and Abilities done to this Pokémon\\."+REMIND+"$"),
   eff:[{action:"prevent_effects",target:"this_pokemon",from:["attacks","abilities"],who:"opp",exclude_damage:true}],
   R:()=>({op:"prevent",what:"effects",target:SELF,source:srcOf(["attack_effect","ability"]),scope:W}) },
 { id:"prev-self-atk", kind:"ability", re:new RegExp("^Prevent all effects of attacks used by your opponent's Pokémon done to this Pokémon\\."+REMIND+"$"),
   eff:[{action:"prevent_effects",target:"this_pokemon",from:["attacks"],who:"opp",exclude_damage:true}],
   R:()=>({op:"prevent",what:"effects",target:SELF,source:srcOf(["attack_effect"]),scope:W}) },
 { id:"prev-tr-basic", kind:"ability", re:new RegExp("^Prevent all effects of attacks used by your opponent's Pokémon done to your Basic Team Rocket's Pokémon\\."+REMIND+"$"),
   eff:[{action:"prevent_effects",target:"all_pokemon",players:"own",from:["attacks"],who:"opp",exclude_damage:true,filter:"Basic Team Rocket's Pokémon"}],
   R:()=>({op:"prevent",what:"effects",target:{zone:"any",owner:"self",filt:["basic","name:Team Rocket's"],guess:false},source:srcOf(["attack_effect"]),scope:W}) },
 { id:"prev-bench-dmg-fx", kind:"ability", hold:"benchOk", re:/^Prevent all damage from and effects of attacks from your opponent's Pokémon done to your Benched Pokémon\.$/,
   eff:[{action:"prevent_damage",target:"own_bench",scope:"each"},{action:"prevent_effects",target:"own_bench",scope:"each",from:["attacks"],who:"opp",exclude_damage:false}],
   R:()=>({op:"prevent",what:"damage+effects",target:{zone:"bench",owner:"self",filt:[],guess:false},source:srcOf(["attack_damage","attack_effect"]),scope:W}) },
 { id:"prev-bench-norb", kind:"ability", hold:"benchOk", re:/^Prevent all damage done to your Benched Pokémon that don't have a Rule Box by attacks from your opponent's Pokémon\.(?: \(Pokémon ex, Pokémon V, etc\. have Rule Boxes\.\))?$/,
   eff:[{action:"prevent_damage",target:"own_bench",scope:"each",filter:"no_rule_box",condition:{op:"NOT",args:[{subject:"defender",predicate:"has_rule_box"}]}}],
   R:()=>({op:"prevent",what:"damage",target:{zone:"bench",owner:"self",filt:["norb"],guess:false},source:srcOf(["attack_damage"]),scope:W}) },
 { id:"cage", kind:"stadium", re:/^Prevent all damage counters from being placed on Benched Pokémon \(both yours and your opponent's\) by effects of attacks and Abilities from the opponent's Pokémon\.(?: \(Damage from attacks is still taken\.\))?$/,
   eff:[{action:"prevent_effects",target:"all_pokemon",players:"both",filter:"bench",from:["attacks","abilities"],who:"opp",exclude_damage:true}],
   R:()=>({op:"prevent",what:"damage_counters",target:{zone:"bench",owner:"both",filt:[],guess:false},source:srcOf(["attack_effect","ability"]),scope:W}) },
 { id:"rc0-own-basic", kind:"ability", re:/^Your Basic Pokémon in play have no Retreat Cost\.$/,
   eff:[{action:"retreat_cost_mod",target:"all_pokemon",players:"own",filter:"Basic Pokémon",op:"=",n:0}],
   R:()=>({op:"reduce",what:"retreat_cost",target:{zone:"any",owner:"self",filt:["basic"],guess:false},source:ANY_SRC,scope:W,n:99}) },
 { id:"rc0-n", kind:"stadium", re:/^N's Pokémon in play \(both yours and your opponent's\) have no Retreat Cost\.$/,
   eff:[{action:"retreat_cost_mod",target:"all_pokemon",players:"both",op:"=",n:0,filter:"N's"}],
   R:()=>({op:"reduce",what:"retreat_cost",target:{zone:"any",owner:"both",filt:["name:N's"],guess:false},source:ANY_SRC,scope:W,n:99}) },
 { id:"red20", kind:"ability", re:/^This Pokémon takes (\d+) less damage from attacks \(after applying Weakness and Resistance\)\.$/,
   effF:m=>[{action:"reduce_damage",target:"this_pokemon",n:+m[1],after_weakness:true}],
   R:m=>({op:"reduce",what:"damage",target:SELF,source:srcOf(["attack_damage"]),scope:W,n:+m[1]}) },
 { id:"ace-lock", kind:"ability", gap:"lock.what lacks play_ace_spec", re:/^If this Pokémon has a Pokémon Tool attached, your opponent can't play any ACE SPEC cards from their hand\.$/,
   cond:{subject:"this_pokemon",predicate:"tool_attached"},
   eff:[{action:"other",target:"opp_player"}],
   R:()=>({op:"cant",what:"play_card",target:{zone:"any",owner:"opp",filt:[],guess:false},source:ANY_SRC,scope:W,cond:{k:"self_tool"},kinds:["ACE"]}) },
];
/* v2 (par) + zdania → {id,trig,rules:[R],gap} albo null */
function ruleShape(par,sents){
  if(API.off||!isObj(par)||!Array.isArray(sents)||!sents.length||!sents.every(s=>typeof s==="string")) return null;
  const kind=par.kind; if(kind!=="ability"&&kind!=="stadium"&&kind!=="tool") return null;
  const w=par.when; if(!isObj(w)||w.type!=="passive"||Object.keys(w).length!==1) return null;
  if(par.flip||par.requires||(par.restrictions||[]).length||(par.mode&&par.mode!=="if")) return null;
  const txt=sents.join(" ").replace(/\s+/g," ").trim(), L=par.effects;
  if(!Array.isArray(L)||!L.length) return null;
  for(const t of T){ if(t.kind!==kind) continue; const m=txt.match(t.re); if(!m) continue;
    if(t.hold&&!API[t.hold]) continue;   /* benchOk: tryb bot różni się od starego toru (osłona Ławki, b2_09/S115) – różnica do decyzji, domyślnie fallback */
    const want=t.effF?t.effF(m):t.eff; if(L.length!==want.length||!want.every((s,i)=>effIs(L[i],s))) continue;
    const c=has(par,"condition")?par.condition:null; if(!same(c||null,t.cond||null)) continue;
    const gap=par.schema_gap||par.uncertain; if(gap&&!(t.gap&&String(gap).startsWith(t.gap)&&API.gapOk)) continue;
    return {id:t.id,trig:"",rules:[t.R(m)],gap:gap?String(gap):""}; }
  return null; }
/* normalizacja do porównania z regułą starego parsera: bez opisów (desc), klucze posortowane */
function norm(R){ const f=o=>Array.isArray(o)?o.map(f):isObj(o)?Object.keys(o).filter(k=>k!=="desc"&&o[k]!==undefined).sort().reduce((a,k)=>(a[k]=f(o[k]),a),{}):o; return JSON.stringify(f(R)); }
/* r = wynik fromV2 adaptera; zwraca r (zmieniony) albo ten sam r */
function post(r,par,opts){
  try{
    if(API.off||!r||!r.effect||!par) return r;
    const gapOnly=r.status==="uncertain"&&API.gapOk&&r.reasons.length===1&&r.reasons[0].code==="v2:schema_gap";
    if(r.status!=="ok"&&!gapOnly) return r;
    const sents=(opts&&opts.sentences)||par.sentences||(par.meta&&par.meta.zdania)||null;
    const sh=ruleShape(par,sents); if(!sh) return r;
    const nodes=[{id:"n1",cat:"trigger",op:"passive",params:sh.trig?{cond:sh.trig}:{},st:"ok",x:0,y:0,d:0}], edges=[];
    sh.rules.forEach((R,i)=>{ nodes.push({id:"n"+(i+2),cat:"rule",op:"rule",params:JSON.parse(JSON.stringify(R)),st:"ok",x:i+1,y:0,d:i+1}); edges.push({from:"n"+(i+1),out:"flow",to:"n"+(i+2),in:"flow"}); });
    const eff=Object.assign({},r.effect,{nodes,edges,cols:nodes.length,rows:1,status:"full",rule33:sh.id});
    delete eff.draft;
    const flow=Object.assign({},r.flow,{effects:[eff],features:[]});
    return Object.assign({},r,{status:"ok",reasons:gapOnly?[]:r.reasons,warnings:(r.warnings||[]).concat(sh.gap?["33: pominięto schema_gap: "+sh.gap.slice(0,80)]:[]),flow,effect:eff,exec:{ok:true,blockers:[]},ops:nodes.slice(1).map(n=>"rule:rule")});
  }catch(e){ return r; } }
const API={off:false,gapOk:false,benchOk:false,ruleShape,post,norm,T};
root.CF11T33=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
/* flow-cf11-33-end */
