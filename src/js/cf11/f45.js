/* flow-cf11-45-start */
/* CardFlow 1.1g – Fala 3.45 (noc 24/25.12): reguły pasywne z Fali 2 (koszyk D, `passive`): zmniejszanie obrażeń, zapobieganie obrażeniom z filtrem atakującego, zakaz zagrywania kart,
   koszt wycofania, bonus HP i premie do obrażeń z warunkiem na własnego Pokémona. Nowa logika wyłącznie tutaj (szablony + walidator) i w flow-cf11-45-eng.js (atomy silnika).
   Nakładka na CF11T33.post (po 35c): najpierw 33 i 35c, dla reszty szablony 45. Dopasowanie ścisłe: zdania + klucze efektów + warunek v2; nieznane = brak reguły = stary tor.
   Reguły bez warunku własnego używają istniejących bloków `rule` 4F (fxrCheck). Z warunkiem: reguła s35 (+ s45) z cond {k:"c35",a:[atomy]} albo op:"add" (hp / attack_damage) z atomami. */
(function(root){
"use strict";
const isObj=o=>o&&typeof o==="object"&&!Array.isArray(o);
const STRUCT=["i","sentence","notes"];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const effIs=(e,spec)=>isObj(e)&&Object.keys(e).filter(k=>!STRUCT.includes(k)).sort().join(",")===Object.keys(spec).sort().join(",")&&Object.keys(spec).every(k=>same(e[k],spec[k]));
const A35=root.CF11T35C||(typeof require==="function"?require("./flow-cf11-35c.js"):null);
const W="while_in_play";
const SELF={zone:"any",owner:"self",self:true,filt:[],guess:false};
const ANY_SRC={kinds:["any"],owner:"any",filt:[],zone:"any",guess:false};
const srcOf=(kinds,filt)=>({kinds,owner:"opp_of_target",filt:filt||[],zone:"any",guess:false});
const OWN=(filt,zone)=>({zone:zone||"any",owner:"self",filt:filt||[],guess:false});
const OPP={zone:"any",owner:"opp",filt:[],guess:false};
const REM=/(?: \((?:Pokémon ex, Pokémon V, etc\. have Rule Boxes\.)\))?/.source;
const WR=" \\(after applying Weakness and Resistance\\)\\.$";
/* dodatkowe atomy (silnik: flow-cf11-45-eng.js) */
const NEWATOMS={sen:0,sno:0,sfull:0,sspec:0,sengte:1,sdcge:1,hand_eq:0,stype2:1,dsevo:0};
if(A35) Object.assign(A35.atoms,NEWATOMS);
const FILT=/^(norb|specialE|tool|hasAbility|v|exv|mega|tera|basic|stage1|stage2|evo|ex|energy:(?:[A-Z]|any)|energy_le:\d+|type:[A-Z](?:\|[A-Z])?|name:[A-Z][\w'’ -]*'s)$/;
const flt=o=>Array.isArray(o.filt)&&o.filt.every(f=>FILT.test(f));
/* walidator reguł s45 z flagą s35 (op reduce/prevent/cant): kształt celu/źródła jak w fxrCheck */
function chk45(R){
  if(!R.s45||!isObj(R.target)||!isObj(R.source)||!flt(R.target)||!flt(R.source)) return "s45 kształt";
  if(R.cond&&(R.cond.k!=="c35"||!A35.atomsOk(R.cond.a))) return "s45 cond";
  if(R.op==="reduce") return (R.what==="damage"||R.what==="retreat_cost")&&typeof R.n==="number"?"":"s45 reduce "+R.what;
  return "s45 op "+R.op; }
if(A35){ const p0=A35.passOk; A35.passOk=R=>R&&R.s45?chk45(R):(p0?p0(R):"s35 "+R.op); }
const ATK=["attack_damage"];
const T=[]; const add=t=>T.push(t);
const dmgRe=(pre,mid)=>new RegExp("^"+pre+"takes (\\d+) less damage from attacks"+(mid||"")+WR.replace("\\)\\.$"," ?\\)\\.$"));
/* ===== A: zmniejszanie obrażeń (po Słabości) ===== */
add({id:"red-self",kind:"ability",re:/^This Pokémon takes (\d+) less damage from attacks \(after applying Weakness and Resistance\)\.$/,cond:null,
  effF:m=>[{target:"this_pokemon",action:"reduce_damage",n:+m[1]}],R:m=>[{op:"reduce",what:"damage",target:SELF,source:srcOf(ATK),scope:W,n:+m[1]}]});
add({id:"red-self-en",kind:"ability",re:/^If this Pokémon has any Energy attached, it takes (\d+) less damage from attacks \(after applying Weakness and Resistance\)\.$/,
  cond:{subject:"this_pokemon",predicate:"cmp",var:"energy_count",op:">",value:0},effF:m=>[{target:"this_pokemon",action:"reduce_damage",n:+m[1]}],
  R:m=>[{s35:1,s45:1,op:"reduce",what:"damage",target:SELF,source:srcOf(ATK),scope:W,n:+m[1],cond:{k:"c35",a:[{w:"sen"}]}}]});
add({id:"red-self-full",kind:"ability",re:/^If this Pokémon has full HP, it takes (\d+) less damage from attacks from your opponent's Pokémon \(after applying Weakness and Resistance\)\.$/,
  cond:{subject:"this_pokemon",predicate:"cmp",var:"damage_counters",op:"==",value:0},effF:m=>[{target:"this_pokemon",action:"reduce_damage",n:+m[1]}],
  R:m=>[{s35:1,s45:1,op:"reduce",what:"damage",target:SELF,source:srcOf(ATK),scope:W,n:+m[1],cond:{k:"c35",a:[{w:"sfull"}]}}]});
add({id:"red-self-types",kind:"ability",re:/^This Pokémon takes (\d+) less damage from attacks from your opponent's \{?([A-Z])\}? or \{?([A-Z])\}? Pokémon \(after applying Weakness and Resistance\)\.$/,
  condF:m=>({op:"OR",args:[{subject:"attacker",predicate:"is_type",type:m[2]},{subject:"attacker",predicate:"is_type",type:m[3]}]}),
  effF:m=>[{target:"this_pokemon",action:"reduce_damage",n:+m[1]}],R:m=>[{op:"reduce",what:"damage",target:SELF,source:srcOf(ATK,["type:"+m[2]+"|"+m[3]]),scope:W,n:+m[1]}]});
add({id:"red-own-all",kind:"ability",re:/^All of your Pokémon take (\d+) less damage from attacks from your opponent's Pokémon \(after applying Weakness and Resistance\)\.$/,cond:null,
  effF:m=>[{target:"all_pokemon",action:"reduce_damage",players:"own",n:+m[1]}],R:m=>[{op:"reduce",what:"damage",target:OWN(),source:srcOf(ATK),scope:W,n:+m[1]}]});
add({id:"red-own-en",kind:"ability",re:/^All of your Pokémon that have any \{?([A-Z])\}? Energy attached take (\d+) less damage from attacks from your opponent's Pokémon \(after applying Weakness and Resistance\)\.$/,cond:null,
  effF:m=>[{target:"all_pokemon",action:"reduce_damage",players:"own",filter:{has_energy:m[1]},n:+m[2]}],R:m=>[{op:"reduce",what:"damage",target:OWN(["energy:"+m[1]]),source:srcOf(ATK),scope:W,n:+m[2]}]});
/* ===== B: zapobieganie obrażeniom z filtrem atakującego ===== */
const PD=[{target:"this_pokemon",action:"prevent_damage",source:{owner:"opp",from:"attacks"}}];
const PE=[{target:"this_pokemon",action:"prevent_effects",from:["attacks"],who:"opp",exclude_damage:false}];
const HAS=(t,tag)=>({subject:"attacker",predicate:"has_tag",tag});
add({id:"prev-dmg-ex",kind:"ability",re:/^Prevent all damage done to this Pokémon by attacks from your opponent's Pokémon ex\.$/,cond:{subject:"attacker",predicate:"has_tag",tag:"ex"},eff:PD,
  R:()=>[{op:"prevent",what:"damage",target:SELF,source:srcOf(["attack_damage"],["ex"]),scope:W}]});
add({id:"prev-dmg-bex",kind:"ability",re:/^Prevent all damage done to this Pokémon by attacks from your opponent's Basic Pokémon ex\.$/,cond:{op:"AND",args:[{subject:"attacker",predicate:"has_tag",tag:"ex"},{subject:"attacker",predicate:"is_basic"}]},eff:PD,
  R:()=>[{op:"prevent",what:"damage",target:SELF,source:srcOf(["attack_damage"],["ex","basic"]),scope:W}]});
add({id:"prev-dmg-tera",kind:"ability",re:/^Prevent all damage from and effects of attacks from your opponent's Tera Pokémon done to this Pokémon\.$/,cond:{subject:"attacker",predicate:"has_tag",tag:"Tera"},eff:PD.concat(PE),
  R:()=>[{op:"prevent",what:"damage+effects",target:SELF,source:srcOf(["attack_damage","attack_effect"],["tera"]),scope:W}]});
add({id:"prev-dmg-spec",kind:"ability",re:/^Prevent all damage from and effects of attacks done to this Pokémon by your opponent's Pokémon that have any Special Energy attached\.$/,cond:{subject:"attacker",predicate:"has_energy",type:"Special"},eff:PD.concat(PE),
  R:()=>[{op:"prevent",what:"damage+effects",target:SELF,source:srcOf(["attack_damage","attack_effect"],["specialE"]),scope:W}]});
add({id:"prev-dmg-200",kind:"ability",re:/^Prevent all damage done to this Pokémon by attacks from your opponent's Pokémon if that damage is (\d+) or more\.$/,condF:m=>({subject:"this_pokemon",predicate:"cmp",var:"attack_damage",op:">=",value:+m[1]}),eff:PD,
  R:m=>[{op:"prevent",what:"damage",target:SELF,source:srcOf(["attack_damage"]),scope:W,dmgGe:+m[1]}]});
/* ===== C: zakaz zagrywania kart z ręki (Aktywny) ===== */
const LOCK=(w)=>({target:"opp_player",action:"lock",what:w});
const CP=kinds=>({op:"cant",what:"play_card",target:OPP,source:ANY_SRC,scope:W,kinds});
const INA={subject:"this_pokemon",predicate:"in_zone",zone:"active"};
add({id:"ban-item",kind:"ability",trig:"self_in_active",re:/^As long as this Pokémon is in the Active Spot, your opponent can't play any Item cards from their hand\.$/,cond:INA,eff:[LOCK("play_item")],R:()=>[CP(["Item"])]});
add({id:"ban-item-tool",kind:"ability",trig:"self_in_active",re:/^As long as this Pokémon is in the Active Spot, your opponent can't play any Item cards or Pokémon Tool cards from their hand\.$/,cond:INA,eff:[LOCK("play_item"),LOCK("play_tool")],R:()=>[CP(["Item","Tool"])]});
add({id:"ban-stadium",kind:"ability",trig:"self_in_active",re:/^As long as this Pokémon is in the Active Spot, your opponent can't play any Stadium cards from their hand\.$/,cond:INA,eff:[LOCK("play_stadium")],R:()=>[CP(["Stadium"])]});
/* ===== D: koszt wycofania ===== */
const RC=(target,n,extra)=>Object.assign({op:"reduce",what:"retreat_cost",target,source:ANY_SRC,scope:W,n},extra||{});
add({id:"rc0-basic2",kind:"ability",re:/^Your Basic Pokémon in play have no Retreat Cost\.$/,cond:null,eff:[{target:"all_pokemon",action:"retreat_cost_mod",players:"own",filter:{stage:"Basic"},op:"=",n:0}],R:()=>[RC(OWN(["basic"]),99)]});
add({id:"rc0-energy",kind:"ability",re:/^All of your Pokémon that have \{?([A-Z])\}? Energy attached have no Retreat Cost\.$/,cond:null,effF:m=>[{target:"all_pokemon",action:"retreat_cost_mod",players:"own",filter:{has_energy:m[1]},op:"=",n:0}],R:m=>[RC(OWN(["energy:"+m[1]]),99)]});
add({id:"rc-bench-active",kind:"ability",trig:"self_on_bench",re:/^As long as this Pokémon is on your Bench, your Active Pokémon's Retreat Cost is \{?C\}?\{?C\}? less\.$/,cond:{subject:"this_pokemon",predicate:"in_zone",zone:"bench"},
  eff:[{target:"own_active",action:"retreat_cost_mod",n:-2,type:"C"}],R:()=>[RC(OWN([],"active"),2)]});
add({id:"rc0-noenergy",kind:"ability",re:/^If this Pokémon has no Energy attached, it has no Retreat Cost\.$/,cond:{subject:"this_pokemon",predicate:"cmp",var:"energy_count",op:"==",value:0},
  eff:[{target:"this_pokemon",action:"retreat_cost_mod",op:"=",n:0}],R:()=>[Object.assign(RC(SELF,99),{s35:1,s45:1,cond:{k:"c35",a:[{w:"sno"}]}})]});
/* ===== E: bonus HP z warunkiem na Energie (zdolność) ===== */
const rule=A35&&A35.rule; const SH={w:"sh"}, SOWN={w:"sown"};
const GR=["Grass","G"];
add({id:"hp-en-ge",kind:"ability",re:/^If this Pokémon has (\d+) or more (?:\{?([A-Z])\}?|Grass) Energy attached, it gets \+(\d+) HP\.$/,
  condF:m=>({subject:"this_pokemon",predicate:"cmp",var:"energy_count",op:">=",value:+m[1],filter:{type:m[2]||"G"}}),effF:m=>[{target:"this_pokemon",action:"hp_bonus",n:+m[3]}],
  R:m=>[rule("hp",+m[3],[SH,{w:"sengte",v:(m[2]||"G")+":"+m[1]}],"≥"+m[1]+" Energii: +"+m[3]+" HP")]});
add({id:"hp-special",kind:"ability",re:/^If this Pokémon has any Special Energy attached, it gets \+(\d+) HP\.$/,cond:{subject:"this_pokemon",predicate:"has_energy",type:"Special"},effF:m=>[{target:"this_pokemon",action:"hp_bonus",n:+m[1]}],
  R:m=>[rule("hp",+m[1],[SH,{w:"sspec"}],"Special Energy: +"+m[1]+" HP")]});
add({id:"hp-dmg-en",kind:"ability",re:/^If this Pokémon has any \{?([A-Z])\}? Energy attached, it gets \+(\d+) HP, and the attacks it uses do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,
  condF:m=>({subject:"this_pokemon",predicate:"has_energy",type:m[1]}),effF:m=>[{target:"this_pokemon",action:"hp_bonus",n:+m[2]},{target:"opp_active",action:"damage",n:+m[3],op:"+"}],
  R:m=>[rule("hp",+m[2],[SH,{w:"sengte",v:m[1]+":1"}],"{"+m[1]+"}: +"+m[2]+" HP"),rule("attack_damage",+m[3],[SH,{w:"sengte",v:m[1]+":1"}],"{"+m[1]+"}: +"+m[3])]});
/* ===== F: premie do obrażeń (przed Słabością) ===== */
const DM=(n,a,d)=>rule("attack_damage",n,a,d);
add({id:"dmg-own-type",kind:"ability",re:/^Attacks used by your \{?([A-Z])\}? Pokémon do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,condF:m=>({subject:"attacker",predicate:"is_type",type:m[1]}),
  effF:m=>[{target:"opp_active",action:"damage",n:+m[2],op:"+"}],R:m=>[DM(+m[2],[SOWN,{w:"stype",v:m[1]}],"Twoje {"+m[1]+"} +"+m[2])]});
add({id:"dmg-own-type2",kind:"ability",re:/^Attacks used by your \{?([A-Z])\}? Pokémon and \{?([A-Z])\}? Pokémon do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,
  condF:m=>({op:"OR",args:[{subject:"attacker",predicate:"is_type",type:m[1]},{subject:"attacker",predicate:"is_type",type:m[2]}]}),effF:m=>[{target:"opp_active",action:"damage",n:+m[3],op:"+"}],
  R:m=>[DM(+m[3],[SOWN,{w:"stype2",v:m[1]+"|"+m[2]}],"Twoje {"+m[1]+"}/{"+m[2]+"} +"+m[3])]});
add({id:"dmg-own-all",kind:"ability",re:/^Attacks used by your Pokémon do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,cond:null,
  effF:m=>[{target:"opp_active",action:"damage",n:+m[1],op:"+"}],R:m=>[DM(+m[1],[SOWN],"Twoje Pokémon +"+m[1])]});
add({id:"dmg-own-vs-evo",kind:"ability",re:/^Attacks used by your Pokémon do (\d+) more damage to your opponent's Active Evolution Pokémon \(before applying Weakness and Resistance\)\.$/,cond:{subject:"opp_active",predicate:"is_evolution"},
  effF:m=>[{target:"opp_active",action:"damage",n:+m[1],op:"+"}],R:m=>[DM(+m[1],[SOWN,{w:"dsevo"}],"Twoje Pokémon +"+m[1]+" w Ewolucję")]});
add({id:"dmg-self-dc",kind:"ability",re:/^If this Pokémon has (\d+) or more damage counters on it, attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,
  condF:m=>({subject:"this_pokemon",predicate:"cmp",var:"damage_counters",op:">=",value:+m[1]}),effF:m=>[{target:"opp_active",action:"damage",n:+m[2],op:"+"}],R:m=>[DM(+m[2],[SH,{w:"sdcge",v:m[1]}],"≥"+m[1]+" znaczników: +"+m[2])]});
add({id:"dmg-self-hand",kind:"ability",re:/^If you have the same number of cards in your hand as your opponent, attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,
  cond:{subject:"own_hand",predicate:"cmp",var:"hand_size",op:"==",value:{subject:"opp_player",var:"hand_size"}},effF:m=>[{target:"opp_active",action:"damage",n:+m[1],op:"+"}],R:m=>[DM(+m[1],[SH,{w:"hand_eq"}],"ta sama liczba kart: +"+m[1])]});
/* v2 + zdania → {id,trig,rules} albo null */
function shape(par,sents){
  if(API.off||!isObj(par)||!Array.isArray(sents)||!sents.length||!sents.every(s=>typeof s==="string")) return null;
  const kind=par.kind; const w=par.when; if(!isObj(w)||w.type!=="passive"||Object.keys(w).length!==1) return null;
  if(par.flip||par.requires||(par.restrictions||[]).length||(par.mode&&par.mode!=="if")) return null;
  const txt=sents.join(" ").replace(/\s+/g," ").trim(), L=par.effects; if(!Array.isArray(L)||!L.length) return null;
  for(const t of API.T){ if(t.kind!==kind||(API.off_ids&&API.off_ids.includes(t.id))) continue; const m=txt.match(t.re); if(!m) continue;
    const want=t.effF?t.effF(m):t.eff; if(L.length!==want.length||!want.every((s,i)=>effIs(L[i],s))) continue;
    const c=Object.prototype.hasOwnProperty.call(par,"condition")?par.condition:null, wc=t.condF?t.condF(m):(t.cond||null); if(!same(c||null,wc)) continue;
    if(par.schema_gap||par.uncertain) continue;
    return {id:t.id,trig:t.trig||"",rules:t.R(m)}; }
  return null; }
const API={off:false,off_ids:[],T,shape,chk45,NEWATOMS};
function post45(r,par,opts){
  try{
    if(API.off||!r||!r.effect||!par||r.status!=="ok") return r;
    if(r.effect.rule33||r.effect.rule35c) return r;
    const sents=(opts&&opts.sentences)||par.sentences||(par.meta&&par.meta.zdania)||null;
    const sh=shape(par,sents); if(!sh) return r;
    const nodes=[{id:"n1",cat:"trigger",op:"passive",params:sh.trig?{cond:sh.trig}:{},st:"ok",x:0,y:0,d:0}], edges=[];
    sh.rules.forEach((R,i)=>{ const Q=JSON.parse(JSON.stringify(R)); nodes.push({id:"n"+(i+2),cat:"rule",op:"rule",params:Q,st:"ok",x:i+1,y:0,d:i+1}); edges.push({from:"n"+(i+1),out:"flow",to:"n"+(i+2),in:"flow"}); });
    const eff=Object.assign({},r.effect,{nodes,edges,cols:nodes.length,rows:1,status:"full",rule45:sh.id}); delete eff.draft;
    const flow=Object.assign({},r.flow,{effects:[eff],features:[]});
    return Object.assign({},r,{status:"ok",flow,effect:eff,exec:{ok:true,blockers:[]},ops:nodes.slice(1).map(()=>"rule:rule")});
  }catch(e){ return r; } }
API.post45=post45;
root.CF11T45=API;
try{ const A33=root.CF11T33||(typeof require==="function"?require("./flow-cf11-33.js"):null);
  if(A33&&!A33.__45){ const p0=A33.post; A33.post=function(r,par,opts){ const q=p0(r,par,opts); return q!==r?q:post45(r,par,opts); }; A33.__45=true; } }catch(e){}
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
/* flow-cf11-45-end */
