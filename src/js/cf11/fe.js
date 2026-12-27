/* flow-cf11-fe-start */
/* CardFlow 1.1g – Fala E: pasywne Narzędzia (Tool) i Stadiony (Stadium) mapowane na natywne reguły RUL (4F / s35 / s45).
   Bez zmian w 09c-gym-engine.js. Uruchamia się wyłącznie jako fallback w FLOWX.ruleOf oraz fxCompile. */
(function(root){
"use strict";
const W="while_in_play";
const ANY_SRC={kinds:["any"],owner:"any",filt:[],zone:"any",guess:false};
const TGT={zone:"any",owner:"both",filt:[],guess:false};
const SELF={zone:"any",owner:"self",self:true,filt:[],guess:false};
const BOTH=(filt,zone)=>({zone:zone||"any",owner:"both",filt:filt||[],guess:false});
const srcOf=(kinds,filt)=>({kinds,owner:"opp_of_target",filt:filt||[],zone:"any",guess:false});
const ATK=["attack_damage"];
const SH={w:"sh"}, nm=v=>({w:"sname",v}), st=v=>({w:"sstage",v});
const addR=(what,n,a,desc)=>({s35:1,op:"add",what,n,a,target:TGT,source:ANY_SRC,scope:W,desc});
const REM="(?: \\(Pokémon ex, Pokémon V, etc\\. have Rule Boxes\\.\\))?";
const WR_B=" \\(before applying Weakness and Resistance\\)\\.";
const WR_A=" \\(after applying Weakness and Resistance\\)\\.";

const T=[];
const add=(kind,id,re,fn)=>T.push({kind,id,re,fn});

/* ---- Pokémon Tool (pasywne reguły RUL) ---- */
add("tool","hp-flat",/^The Pokémon this card is attached to gets \+(\d+) HP\.$/,m=>[addR("hp",+m[1],[SH],"nosiciel +"+m[1]+" HP")]);
add("tool","hp-owner",/^The ([A-Z][\w'’ -]*'s) Pokémon this card is attached to gets \+(\d+) HP\.$/,m=>[addR("hp",+m[2],[SH,nm(m[1])],m[1]+" nosiciel +"+m[2]+" HP")]);
add("tool","dmg-poison",new RegExp("^Attacks used by the Poisoned Pokémon this card is attached to do (\\d+) more damage to your opponent's Active Pokémon"+WR_B+"$"),m=>[addR("attack_damage",+m[1],[SH,{w:"spoison"}],"zatruty nosiciel +"+m[1])]);
add("tool","dmg-norb-ex",new RegExp("^If the Pokémon this card is attached to doesn't have a Rule Box, the attacks it uses do (\\d+) more damage to your opponent's Active Pokémon ex"+WR_B+REM+"$"),m=>[addR("attack_damage",+m[1],[SH,{w:"snorb"},{w:"dexh"}],"bez Reguły Boxa: +"+m[1]+" w ex")]);
add("tool","dmg-flat",new RegExp("^Attacks used by the Pokémon this card is attached to do (\\d+) more damage to your opponent's Active Pokémon"+WR_B+"$"),m=>[addR("attack_damage",+m[1],[SH],"nosiciel +"+m[1])]);
add("tool","dmg-ex",new RegExp("^Attacks used by the Pokémon this card is attached to do (\\d+) more damage to your opponent's Active Pokémon ex"+WR_B+"$"),m=>[addR("attack_damage",+m[1],[SH,{w:"dexh"}],"nosiciel +"+m[1]+" w ex")]);
add("tool","dmg-prz",new RegExp("^If you have more Prize cards remaining than your opponent, attacks used by the Pokémon this card is attached to do (\\d+) more damage to your opponent's Active Pokémon"+WR_B+"$"),m=>[addR("attack_damage",+m[1],[SH,{w:"prz"}],"więcej Nagród: +"+m[1])]);
add("tool","cost-prz",/^If you have more Prize cards remaining than your opponent, attacks used by the Pokémon this card is attached to cost \{C\} less\.$/,()=>[addR("attack_cost",-1,[SH,{w:"prz"}],"więcej Nagród: −{C}")]);
add("tool","cost-dmg-owner",new RegExp("^Attacks used by the ([A-Z][\\w'’ -]*'s) Pokémon this card is attached to cost \\{C\\} less and do (\\d+) more damage to your opponent's Active Pokémon"+WR_B+"$"),m=>[addR("attack_cost",-1,[SH,nm(m[1])],m[1]+": −{C}"),addR("attack_damage",+m[2],[SH,nm(m[1])],m[1]+": +"+m[2])]);
add("tool","ret-less",/^The Retreat Cost of the Pokémon this card is attached to is ((?:\{C\})+) less\.$/,m=>[{op:"reduce",what:"retreat_cost",target:SELF,source:ANY_SRC,scope:W,n:m[1].length/3}]);
add("tool","red-abil",new RegExp("^The Pokémon this card is attached to takes (\\d+) less damage from attacks from your opponent's Pokémon that have an Ability"+WR_A+"$"),m=>[{op:"reduce",what:"damage",target:SELF,source:srcOf(ATK,["hasAbility"]),scope:W,n:+m[1]}]);
add("tool","red-flat",new RegExp("^The Pokémon this card is attached to takes (\\d+) less damage from attacks from your opponent's Pokémon"+WR_A+"$"),m=>[{op:"reduce",what:"damage",target:SELF,source:srcOf(ATK),scope:W,n:+m[1]}]);

/* ---- Stadium (pasywne reguły RUL) ---- */
add("stadium","hp-stage2",/^Each Stage 2 Pokémon in play \(both yours and your opponent's\) gets -(\d+) HP\.$/,m=>[addR("hp",-+m[1],[st("Stage 2")],"Stage 2 −"+m[1]+" HP")]);
add("stadium","hp-basic",/^Each Basic Pokémon in play \(both yours and your opponent's\) gets \+(\d+) HP\.$/,m=>[addR("hp",+m[1],[st("Basic")],"Basic +"+m[1]+" HP")]);
add("stadium","dmg-owner",new RegExp("^Attacks used by ([A-Z][\\w'’ -]*'s) Pokémon \\(both yours and your opponent's\\) do (\\d+) more damage to the opponent's Active Pokémon"+WR_B+"$"),m=>[addR("attack_damage",+m[2],[nm(m[1])],m[1]+" +"+m[2])]);
add("stadium","cost-tera",/^Attacks used by each Tera Pokémon in play \(both yours and your opponent's\) cost \{C\} more\.$/,()=>[addR("attack_cost",1,[{w:"stera"}],"Tera: +{C}")]);
add("stadium","red-type",new RegExp("^\\{([GRWLPFDMNC])\\} Pokémon \\(both yours and your opponent's\\) take (\\d+) less damage from attacks from the opponent's Pokémon"+WR_A+"$"),m=>[{op:"reduce",what:"damage",target:BOTH(["type:"+m[1]]),source:srcOf(ATK),scope:W,n:+m[2]}]);
add("stadium","red-owner",new RegExp("^([A-Z][\\w'’ -]*'s) Pokémon \\(both yours and your opponent's\\) take (\\d+) less damage from attacks from the opponent's Pokémon"+WR_A+"$"),m=>[{op:"reduce",what:"damage",target:BOTH(["name:"+m[1]]),source:srcOf(ATK),scope:W,n:+m[2]}]);
add("stadium","ret0-owner",/^([A-Z][\w'’ -]*'s) Pokémon in play \(both yours and your opponent's\) have no Retreat Cost\.$/,m=>[{op:"reduce",what:"retreat_cost",target:BOTH(["name:"+m[1]]),source:ANY_SRC,scope:W,n:99}]);
add("stadium","cant-tools",/^Pokémon Tools attached to each Pokémon \(both yours and your opponent's\) have no effect\.$/,()=>[{op:"cant",what:"tool_effects",target:BOTH([]),source:ANY_SRC,scope:W}]);
add("stadium","cant-status-en",/^Each Pokémon that has any Energy attached \(both yours and your opponent's\) recovers from all Special Conditions and can't be affected by any Special Conditions\.$/,()=>[{s35:1,op:"cant",what:"status",target:BOTH(["energy:any"]),source:ANY_SRC,scope:W,sts:["all"],desc:"Pokémon z Energią: bez stanów"}]);
add("stadium","prev-bench-cnt",/^Prevent all damage counters from being placed on Benched Pokémon \(both yours and your opponent's\) by effects of attacks and Abilities from the opponent's Pokémon\.(?: \(Damage from attacks is still taken\.\))?$/,()=>[{op:"prevent",what:"damage_counters",target:BOTH([],"bench"),source:srcOf(["attack_effect","ability"]),scope:W}]);
add("stadium","prev-norb-exv",new RegExp("^Prevent all damage done to Pokémon that don't have a Rule Box \\(both yours and your opponent's\\) by attacks from the opponent's Pokémon ex and Pokémon V\\."+REM+"(?: This card can't be put into your hand or deck from the discard pile\\.)?$"),()=>[{op:"prevent",what:"damage",target:BOTH(["norb"]),source:srcOf(ATK,["exv"]),scope:W}]);

function ruleShape(c,kind){
  if(!c||!(kind==="tool"||kind==="stadium")) return null;
  const txt=String(c.e||"").replace(/\s+/g," ").trim(); if(!txt) return null;
  for(const t of T){ if(t.kind!==kind) continue; const m=txt.match(t.re); if(!m) continue;
    const Rs=t.fn(m);
    if(typeof fxrCheck==="function"&&Rs.some(R=>fxrCheck({params:R}))) continue;
    return {id:t.id,rules:Rs}; }
  return null; }

function wrapRuleOf(prev){ return function(c,flow){
  const r=prev.call(this,c,flow);
  if((r&&r.ok)||API.off||!c||c.c!=="T") return r;
  const kind=c.sub==="Tool"?"tool":c.sub==="Stadium"?"stadium":null; if(!kind) return r;
  const sh=ruleShape(c,kind); if(!sh) return r;
  return {ok:true,why:"",rules:sh.rules.map(R=>({R,kind,trig:"",name:c.n})),names:new Set()}; }; }

function wrapCompile(prev){ return function(c,eff,src){
  const r=prev(c,eff,src);
  if(r.ok||API.off||!c||!eff||!(eff.kind==="tool"||eff.kind==="stadium")) return r;
  const sh=ruleShape(c,eff.kind); if(!sh) return r;
  return {ok:true,why:"",tree:[],src,ops:["fe_rule"],rule:true,fe:sh.id}; }; }

const API={off:false,T,ruleShape,wrapRuleOf,wrapCompile};
root.CFFE=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

if(typeof FLOWX!=="undefined"&&typeof FLOWX.ruleOf==="function") FLOWX.ruleOf=CFFE.wrapRuleOf(FLOWX.ruleOf);
fxCompile=CFFE.wrapCompile(fxCompile);
/* flow-cf11-fe-end */
