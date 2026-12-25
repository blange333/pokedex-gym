/* flow-cf11-35c-start */
/* CardFlow 1.1g – Fala 3.5c: reguły pasywne HP / premie do obrażeń / koszt ataku / zakazy / Energie specjalne (v2 → bloki `rule` z flagą s35).
   Nowa logika wyłącznie tutaj (szablony + walidator atomów) i w flow-cf11-35c-eng.js (silnik na stronie). Nie zmienia flow-cf11-33.js: owija CF11T33.post.
   Reguła s35: {s35:1, op:"add", what:"hp"|"attack_damage"|"attack_cost", n, a:[atomy], target, source, scope}  (op add)  albo istniejące op prevent/cant z cond {k:"c35",a:[atomy]}.
   Atomy (AND), oceniane w silniku względem „podmiotu” S (Pokémon, którego HP/atak/koszt liczymy): sh (podmiot = nosiciel Narzędzia/Energii), sown (podmiot należy do właściciela zdolności),
   sname{v} (nazwa zaczyna się od v+" "), spoison, snorb (bez Reguły Boxa), stype{v}, sevo, sstage{v}, stera, sfuture, snot{v}, dex (obrońca = Aktywny ex), prz (właściciel ma więcej Nagród niż rywal), …
   Dopasowanie szablonu ścisłe (zdania + klucze efektów + warunek); nieznane = brak reguły = stary tor. */
(function(root){
"use strict";
const isObj=o=>o&&typeof o==="object"&&!Array.isArray(o);
const STRUCT=["i","sentence","notes"];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const effIs=(e,spec)=>isObj(e)&&Object.keys(e).filter(k=>!STRUCT.includes(k)).sort().join(",")===Object.keys(spec).sort().join(",")&&Object.keys(spec).every(k=>same(e[k],spec[k]));
const ANY_SRC={kinds:["any"],owner:"any",filt:[],zone:"any",guess:false};
const TGT={zone:"any",owner:"both",filt:[],guess:false};
const W="while_in_play";
const REM=/(?: \((?:Pokémon ex, Pokémon V, etc\. have Rule Boxes\.)\))?/.source;
/* zamknięta lista atomów (nazwa → czy ma argument v) */
const ATOMS={sh:0,sown:0,sname:1,spoison:0,snorb:0,stype:1,sevo:0,sstage:1,stera:0,sfuture:0,snot:1,dex:0,dexh:0,anyd:0,prz:0};
const WHATS=["hp","attack_damage","attack_cost"];
function atomsOk(a){ return Array.isArray(a)&&a.every(t=>isObj(t)&&Object.prototype.hasOwnProperty.call(ATOMS,t.w)&&(ATOMS[t.w]?typeof t.v==="string"&&t.v.length>0:t.v===undefined)); }
/* walidator reguły s35 (wołany z fxrCheck na stronie): "" = silnik wykonuje */
function check(R){
  if(API.off||!R||!R.s35) return "brak s35";
  API.seen=true;
  if(R.op==="add"){ if(!WHATS.includes(R.what)) return "s35 add "+R.what; if(typeof R.n!=="number"||!isFinite(R.n)||R.n===0) return "s35 n"; if(R.what==="attack_cost"&&Math.abs(R.n)!==1) return "s35 koszt ±1"; return atomsOk(R.a)?"":"s35 atomy"; }
  if(R.op==="prevent"||R.op==="cant"||R.op==="provides"||(R.op==="reduce"&&R.s45)){ if(R.cond&&(R.cond.k!=="c35"||!atomsOk(R.cond.a))) return "s35 cond"; return API.passOk?API.passOk(R):"s35 "+R.op; }
  return "s35 op "+R.op; }
const rule=(what,n,a,desc)=>({s35:1,op:"add",what,n,a,target:TGT,source:ANY_SRC,scope:W,desc});
const SH={w:"sh"}, SOWN={w:"sown"};
const nm=v=>({w:"sname",v}), tp=v=>({w:"stype",v}), st=v=>({w:"sstage",v});
/* szablony: kind, re = całe zdanie karty, cond = dokładny warunek v2 (null = brak), eff = lista specyfikacji efektów (albo effF(m)), R(m) → lista reguł. grupa = nazwa grupy (włączanie osobno) */
const T=[];
const add=t=>{ T.push(t); };
/* ===== grupa 1: HP ===== */
add({grp:"hp",id:"hp-attached",kind:"tool",re:/^The Pokémon this card is attached to gets \+(\d+) HP\.$/,cond:null,effF:m=>[{target:"attached_to",action:"hp_bonus",n:+m[1]}],R:m=>[rule("hp",+m[1],[SH],"nosiciel +"+m[1]+" HP")]});
add({grp:"hp",id:"hp-cynthia",kind:"tool",re:/^The Cynthia's Pokémon this card is attached to gets \+(\d+) HP\.$/,cond:{subject:"attached_to",predicate:"has_tag",tag:"Cynthia's"},effF:m=>[{target:"attached_to",action:"hp_bonus",n:+m[1]}],R:m=>[rule("hp",+m[1],[SH,nm("Cynthia's")],"Cynthia's nosiciel +"+m[1]+" HP")]});
add({grp:"hp",id:"hp-gravity",kind:"stadium",re:/^Each Stage 2 Pokémon in play \(both yours and your opponent's\) gets -(\d+) HP\.$/,cond:null,effF:m=>[{target:"all_pokemon",players:"both",filter:"Stage 2",action:"hp_bonus",n:-m[1]}],R:m=>[rule("hp",-m[1],[st("Stage 2")],"Stage 2 −"+m[1]+" HP")]});
/* ===== grupa 2: premie do obrażeń (przed Słabością) ===== */
const DM=(n,a,d)=>rule("attack_damage",n,a,d);
add({grp:"dmg",id:"dmg-bangle",kind:"tool",re:new RegExp("^If the Pokémon this card is attached to doesn't have a Rule Box, the attacks it uses do (\\d+) more damage to your opponent's Active Pokémon ex \\(before applying Weakness and Resistance\\)\\."+REM+"$"),
  cond:{op:"AND",args:[{op:"NOT",args:[{subject:"attached_to",predicate:"has_rule_box"}]},{subject:"opp_active",predicate:"has_tag",tag:"ex"}]},effF:m=>[{target:"opp_active",action:"damage",n:+m[1],op:"+"}],R:m=>[DM(+m[1],[SH,{w:"snorb"},{w:"dexh"}],"bez Reguły Boxa: +"+m[1]+" w Aktywnego ex")]});
add({grp:"dmg",id:"dmg-mochi",kind:"tool",re:/^Attacks used by the Poisoned Pokémon this card is attached to do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,
  cond:{subject:"attached_to",predicate:"has_special_condition",cond:"Poisoned"},effF:m=>[{target:"opp_active",action:"damage",n:+m[1],op:"+"}],R:m=>[DM(+m[1],[SH,{w:"spoison"}],"zatruty nosiciel +"+m[1])]});
add({grp:"dmg",id:"dmg-cynthia",kind:"ability",re:/^Attacks used by your Cynthia's Pokémon do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,
  cond:null,effF:m=>[{target:"opp_active",action:"damage",op:"+",n:+m[1],condition:{subject:"attacker",predicate:"has_tag",tag:"Cynthia's"}}],R:m=>[DM(+m[1],[SOWN,nm("Cynthia's")],"Twoje Cynthia's +"+m[1])]});
add({grp:"dmg",id:"dmg-evo-type",kind:"ability",re:/^Attacks used by your Evolution \{([GRWLPFDMN])\} Pokémon do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,
  cond:null,condF:m=>({op:"AND",args:[{subject:"attacker",predicate:"is_evolution"},{subject:"attacker",predicate:"is_type",type:m[1]}]}),effF:m=>[{target:"opp_active",action:"damage",n:+m[2],op:"+"}],R:m=>[DM(+m[2],[SOWN,{w:"sevo"},tp(m[1])],"Twoje Ewolucje {"+m[1]+"} +"+m[2])]});
add({grp:"dmg",id:"dmg-future",kind:"ability",re:/^Attacks used by your Future Pokémon, except any Iron Crown ex, do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,
  cond:{op:"AND",args:[{subject:"attacker",predicate:"is_future"},{op:"NOT",args:[{subject:"attacker",predicate:"in_play",name:"Iron Crown ex"}]}]},effF:m=>[{target:"opp_active",action:"damage",n:+m[1],op:"+"}],R:m=>[Object.assign(DM(+m[1],[SOWN,{w:"sfuture"},{w:"snot",v:"Iron Crown ex"}],"Twoje Future (bez Iron Crown ex) +"+m[1]),{mS:["cobalt"]})]});   /* mS: klucze c._S starego toru wyciszane w masce */
add({grp:"dmg",id:"dmg-postwick",kind:"stadium",re:/^Attacks used by Hop's Pokémon \(both yours and your opponent's\) do (\d+) more damage to the opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,
  cond:{subject:"attacker",predicate:"has_tag",tag:"Hop's"},effF:m=>[{target:"opp_active",action:"damage",n:+m[1],op:"+",timing:"before_damage"}],R:m=>[DM(+m[1],[nm("Hop's")],"Hop's (obaj gracze) +"+m[1])]});
/* ===== grupa 3: koszt ataku ===== */
const CS=(n,a,d)=>rule("attack_cost",n,a,d);
add({grp:"cost",id:"cost-prizes",kind:"tool",re:/^If you have more Prize cards remaining than your opponent, attacks used by the Pokémon this card is attached to cost \{C\} less\.$/,
  cond:{subject:"own_player",predicate:"cmp",var:"prize_count",op:">",value:{subject:"opp_player",var:"prize_count"}},eff:[{target:"attached_to",action:"attack_cost_mod",op:"-",n:1,types:"C"}],R:()=>[CS(-1,[SH,{w:"prz"}],"więcej Nagród: −{C}")]});
add({grp:"cost",id:"cost-tera-mine",kind:"stadium",re:/^Attacks used by each Tera Pokémon in play \(both yours and your opponent's\) cost \{C\} more\.$/,
  cond:{subject:"attacker",predicate:"has_tag",tag:"Tera"},eff:[{target:"all_pokemon",players:"both",action:"attack_cost_mod",op:"+",n:1,types:"C",filter:"Tera"}],R:()=>[CS(1,[{w:"stera"}],"Tera: +{C}")]});
add({grp:"cost",id:"cost-hop-band",kind:"tool",re:/^Attacks used by the Hop's Pokémon this card is attached to cost \{C\} less and do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)\.$/,
  cond:{subject:"attached_to",predicate:"has_tag",tag:"Hop's"},effF:m=>[{target:"attached_to",action:"attack_cost_mod",op:"-",n:1,types:"C"},{target:"opp_active",action:"damage",n:+m[1],op:"+"}],
  R:m=>[CS(-1,[SH,nm("Hop's")],"Hop's: −{C}"),DM(+m[1],[SH,nm("Hop's")],"Hop's: +"+m[1])]});
/* ===== grupa 4: istniejące zakazy ===== */
const SELF={zone:"any",owner:"self",self:true,filt:[],guess:false};
const BOTH={zone:"any",owner:"both",filt:[],guess:false};
const srcOf=k=>({kinds:k,owner:"opp_of_target",filt:[],zone:"any",guess:false});
const CT=(what,target,extra)=>Object.assign({s35:1,op:"cant",what,target,source:ANY_SRC,scope:W},extra||{});
const PV=(cond)=>Object.assign({s35:1,op:"prevent",what:"effects",target:SELF,source:srcOf(["attack_effect"]),scope:W},cond?{cond:{k:"c35",a:cond}}:{});
add({grp:"ban",id:"ban-watch",kind:"ability",re:/^Damage counters on each Pokémon \(both yours and your opponent's\) can't be moved to other Pokémon\.$/,cond:null,
  eff:[{target:"all_pokemon",players:"both",action:"lock",what:"move_counters"}],R:()=>[CT("move_counters",BOTH,{mS:["watch"],desc:"zakaz przenoszenia znaczników"})]});
add({grp:"ban",id:"ban-festival",kind:"stadium",re:/^Each Pokémon that has any Energy attached \(both yours and your opponent's\) recovers from all Special Conditions and can't be affected by any Special Conditions\.$/,cond:{subject:"chosen",predicate:"has_energy"},
  eff:[{target:"all_pokemon",players:"both",action:"remove_status",cond:"all"},{target:"all_pokemon",players:"both",action:"lock",what:"status"}],
  R:()=>[CT("status",{zone:"any",owner:"both",filt:["energy:any"],guess:false},{sts:["all"],desc:"Pokémon z Energią: bez stanów"})]});
/* ===== grupa 5: Energie specjalne (pierwsze zdanie „provides” = dane karty, bez reguły) ===== */
const PROV=(m)=>({target:"attached_to",action:"energy_provides",types:m,amount:1});
const EPRE="^As long as this card is attached to a Pokémon, it provides \\{([A-Z])\\} Energy\\. ";
const ET=(id,tail,effRest,R,cond)=>add({grp:"en",id,kind:"energy",re:new RegExp(EPRE+tail),cond:cond||null,effF:m=>[PROV(m[1])].concat(effRest(m)),R});
const tc=m=>({subject:"attached_to",predicate:"is_type",type:m[1]});
ET("en-mist","Prevent all effects of attacks used by your opponent's Pokémon done to the Pokémon this card is attached to\\.(?: \\(Existing effects are not removed\\. Damage is not an effect\\.\\))?$",()=>[{target:"attached_to",action:"prevent_effects",from:["attacks"],who:"opp",exclude_damage:true}],()=>[PV(null)]);
ET("en-rocky","Prevent all effects of attacks used by your opponent's Pokémon done to the \\{\\1\\} Pokémon this card is attached to\\.(?: \\(Existing effects are not removed\\. Damage is not an effect\\.\\))?$",m=>[{target:"attached_to",action:"prevent_effects",from:["attacks"],who:"opp",exclude_damage:true,condition:tc(m)}],m=>[PV([{w:"stype",v:m[1]}])]);
ET("en-bubbly","The \\{\\1\\} Pokémon this card is attached to recovers from all Special Conditions and can't be affected by any Special Conditions\\.$",m=>[{target:"attached_to",action:"remove_status",cond:"all",condition:tc(m)},{target:"attached_to",action:"lock",what:"status",condition:tc(m)}],m=>[CT("status",SELF,{sts:["all"],cond:{k:"c35",a:[{w:"stype",v:m[1]}]},desc:"{"+m[1]+"} nosiciel: bez stanów"})]);
ET("en-grass","The \\{\\1\\} Pokémon this card is attached to gets \\+(\\d+) HP\\.$",m=>[{target:"attached_to",action:"hp_bonus",n:+m[2],condition:tc(m)}],m=>[rule("hp",+m[2],[SH,{w:"stype",v:m[1]}],"{"+m[1]+"} nosiciel +"+m[2]+" HP")]);
ET("en-voltaic","Attacks used by the \\{\\1\\} Pokémon this card is attached to do (\\d+) more damage to your opponent's Active Pokémon \\(before applying Weakness and Resistance\\)\\.$",m=>[{target:"opp_active",action:"damage",n:+m[2],op:"+",timing:"before_damage",condition:tc(m)}],m=>[DM(+m[2],[SH,{w:"stype",v:m[1]},{w:"anyd"}],"{"+m[1]+"} nosiciel +"+m[2])]);
add({grp:"en",id:"en-prism",kind:"energy",re:/^As long as this card is attached to a Pokémon, it provides \{C\} Energy\. If this card is attached to a Basic Pokémon, this card provides every type of Energy but provides only 1 Energy at a time\.$/,cond:null,
  eff:[PROV("C"),{target:"attached_to",action:"energy_provides",types:"all",amount:1,condition:{subject:"attached_to",predicate:"is_basic"},replaces:0}],
  R:()=>[{s35:1,op:"provides",base:["Colorless"],ifBasic:["Any"],target:SELF,source:ANY_SRC,scope:W,desc:"Basic: każdy typ, 1 Energia"}]});
const GRP={hp:true,dmg:true,cost:true,ban:true,en:true};   /* grupy włączone (zostają wyłącznie te, które przeszły test) */
/* v2 + zdania → {id,rules} albo null */
function shape(par,sents){
  if(API.off||!isObj(par)||!Array.isArray(sents)||!sents.length||!sents.every(s=>typeof s==="string")) return null;
  const kind=par.kind; const w=par.when; if(!isObj(w)||w.type!=="passive"||Object.keys(w).length!==1) return null;
  if(par.flip||par.requires||(par.restrictions||[]).length||(par.mode&&par.mode!=="if")) return null;
  const txt=sents.join(" ").replace(/\s+/g," ").trim(), L=par.effects; if(!Array.isArray(L)||!L.length) return null;
  for(const t of API.T){ if(t.kind!==kind||!API.grp[t.grp]) continue; const m=txt.match(t.re); if(!m) continue;
    const want=t.effF?t.effF(m):t.eff; if(L.length!==want.length||!want.every((s,i)=>effIs(L[i],s))) continue;
    const c=Object.prototype.hasOwnProperty.call(par,"condition")?par.condition:null, wc=t.condF?t.condF(m):(t.cond||null); if(!same(c||null,wc)) continue;
    if(par.schema_gap||par.uncertain) continue;
    return {id:t.id,rules:t.R(m)}; }
  return null; }
const API={off:false,grp:GRP,T,check,shape,atoms:ATOMS,whats:WHATS,atomsOk,passOk:R=>(R.op==="provides"&&Array.isArray(R.base)||R.op==="prevent"&&R.what==="effects"||R.op==="cant"&&(R.what==="move_counters"||R.what==="status"))?"":"s35 "+R.op+" "+R.what,same,effIs,ANY_SRC,TGT,W,rule};
/* nakładka na CF11T33.post: najpierw stary (33), dla reszty szablony 35c */
function post35(r,par,opts){
  try{
    if(API.off||!r||!r.effect||!par||r.status!=="ok") return r;
    if(r.effect&&r.effect.rule33) return r;
    const sents=(opts&&opts.sentences)||par.sentences||(par.meta&&par.meta.zdania)||null;
    const sh=shape(par,sents); if(!sh) return r;
    const nodes=[{id:"n1",cat:"trigger",op:"passive",params:{},st:"ok",x:0,y:0,d:0}], edges=[];
    sh.rules.forEach((R,i)=>{ nodes.push({id:"n"+(i+2),cat:"rule",op:"rule",params:JSON.parse(JSON.stringify(R)),st:"ok",x:i+1,y:0,d:i+1}); edges.push({from:"n"+(i+1),out:"flow",to:"n"+(i+2),in:"flow"}); });
    const eff=Object.assign({},r.effect,{nodes,edges,cols:nodes.length,rows:1,status:"full",rule35c:sh.id}); delete eff.draft;
    const flow=Object.assign({},r.flow,{effects:[eff],features:[]});
    return Object.assign({},r,{status:"ok",flow,effect:eff,exec:{ok:true,blockers:[]},ops:nodes.slice(1).map(()=>"rule:rule")});
  }catch(e){ return r; } }
API.post35=post35;
/* provOn energii z reguły (Prism Energy): wołane z opakowania provOn na stronie; f0 = stary provOn */
root.CF11P35=function(c,p,f0){ const X=root.FLOWX; if(!X||!X.saved||c.basicE||!X.saved.size) return f0(c,p); const sv=X.saved.get(c.k); if(!sv) return f0(c,p); const r=X.ruleOf(c,sv); if(!r||!r.ok) return f0(c,p);
  for(const x of r.rules){ const R=x.R; if(R.s35&&R.op==="provides"){ if(R.ifBasic&&p&&p.stage==="Basic") return R.ifBasic; return R.base; } } return f0(c,p); };
root.CF11T35C=API;
try{ const A33=root.CF11T33||(typeof require==="function"?require("./flow-cf11-33.js"):null);
  if(A33&&!A33.__35c){ const p0=A33.post; A33.post=function(r,par,opts){ const q=p0(r,par,opts); return q!==r?q:post35(r,par,opts); }; A33.__35c=true; } }catch(e){}
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
/* flow-cf11-35c-end */
