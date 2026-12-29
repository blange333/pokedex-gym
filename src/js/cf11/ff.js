/* flow-cf11-ff-start */
/* CardFlow 1.1g – Fala F: most pasywnych zdolności do RUL (4F/s35/s45), switch_gust (pick:opp / opp_bench:1 + new_active),
   warunki self_energy_ge / energy in play oraz rozszerzone counters (opp_any:1, opp_bench:1, ability).
   Bez zmian w 09c-gym-engine.js. Uruchamia się wyłącznie jako fallback. */
(function(root){
"use strict";
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const pos=v=>Number.isInteger(v)&&v>=1;
const TY={G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless"};

/* ---- 1. Pasywne zdolności -> natywne reguły RUL (4F / s35 / s45) ---- */
const W="while_in_play";
const SELF={zone:"any",owner:"self",self:true,filt:[],guess:false};
const ANY_SRC={kinds:["any"],owner:"any",filt:[],zone:"any",guess:false};
const TGT={zone:"any",owner:"both",filt:[],guess:false};
const OWN=(filt,zone)=>({zone:zone||"any",owner:"self",filt:filt||[],guess:false});
const OPP={zone:"any",owner:"opp",filt:[],guess:false};
const srcOf=(kinds,filt)=>({kinds,owner:"opp_of_target",filt:filt||[],zone:"any",guess:false});
const ATK=["attack_damage"];
const SOWN={w:"sown"}, nm=v=>({w:"sname",v}), tp=v=>({w:"stype",v});
const addR=(what,n,a,desc)=>({s35:1,op:"add",what,n,a,target:TGT,source:ANY_SRC,scope:W,desc});
const WR_A=" \\(after applying Weakness and Resistance\\)\\.";
const WR_B=" \\(before applying Weakness and Resistance\\)\\.";
const NO_STACK="(?: The effect of [^.]+ doesn't stack\\.| You can't apply more than 1 [^.]+ Ability at a time\\.)?";

const PT=[];
const addP=(id,re,fn,trig)=>PT.push({id,re,fn,trig:trig||""});
addP("red-self",new RegExp("^This Pokémon takes (\\d+) less damage from attacks"+WR_A+"$"),m=>[{op:"reduce",what:"damage",target:SELF,source:srcOf(ATK),scope:W,n:+m[1]}]);
addP("red-self-en",new RegExp("^If this Pokémon has any Energy attached, it takes (\\d+) less damage from attacks"+WR_A+"$"),m=>[{s35:1,s45:1,op:"reduce",what:"damage",target:SELF,source:srcOf(ATK),scope:W,n:+m[1],cond:{k:"c35",a:[{w:"sen"}]}}]);
addP("red-self-full",new RegExp("^If this Pokémon has full HP, it takes (\\d+) less damage from attacks from your opponent's Pokémon"+WR_A+"$"),m=>[{s35:1,s45:1,op:"reduce",what:"damage",target:SELF,source:srcOf(ATK),scope:W,n:+m[1],cond:{k:"c35",a:[{w:"sfull"}]}}]);
addP("red-own-all",new RegExp("^All of your Pokémon take (\\d+) less damage from attacks from your opponent's Pokémon"+WR_A+NO_STACK+"$"),m=>[{op:"reduce",what:"damage",target:OWN(),source:srcOf(ATK),scope:W,n:+m[1]}]);
addP("red-own-en",new RegExp("^All of your Pokémon that have any \\{([GRWLPFDMNC])\\} Energy attached take (\\d+) less damage from attacks from your opponent's Pokémon"+WR_A+NO_STACK+"$"),m=>[{op:"reduce",what:"damage",target:OWN(["energy:"+m[1]]),source:srcOf(ATK),scope:W,n:+m[2]}]);
addP("prev-ex",/^Prevent all damage done to this Pokémon by attacks from your opponent's Pokémon ex\.$/,()=>[{op:"prevent",what:"damage",target:SELF,source:srcOf(ATK,["ex"]),scope:W}]);
addP("prev-bex",/^Prevent all damage done to this Pokémon by attacks from your opponent's Basic Pokémon ex\.$/,()=>[{op:"prevent",what:"damage",target:SELF,source:srcOf(ATK,["ex","basic"]),scope:W}]);
addP("prev-tera",/^Prevent all damage from and effects of attacks from your opponent's Tera Pokémon done to this Pokémon\.$/,()=>[{op:"prevent",what:"damage+effects",target:SELF,source:srcOf(["attack_damage","attack_effect"],["tera"]),scope:W}]);
addP("prev-spec",/^Prevent all damage from and effects of attacks done to this Pokémon by your opponent's Pokémon that have any Special Energy attached\.$/,()=>[{op:"prevent",what:"damage+effects",target:SELF,source:srcOf(["attack_damage","attack_effect"],["specialE"]),scope:W}]);
addP("prev-abil",/^Prevent all damage from attacks done to this Pokémon by your opponent's Pokémon that have an Ability\.$/,()=>[{op:"prevent",what:"damage",target:SELF,source:srcOf(ATK,["hasAbility"]),scope:W}]);
addP("prev-ge",/^Prevent all damage done to this Pokémon by attacks from your opponent's Pokémon if that damage is (\d+) or more\.$/,m=>[{op:"prevent",what:"damage",target:SELF,source:srcOf(ATK),scope:W,dmgGe:+m[1]}]);
addP("ban-item",/^As long as this Pokémon is in the Active Spot, your opponent can't play any Item cards from their hand\.$/,()=>[{op:"cant",what:"play_card",target:OPP,source:ANY_SRC,scope:W,kinds:["Item"]}],"self_in_active");
addP("ban-item-tool",/^As long as this Pokémon is in the Active Spot, your opponent can't play any Item cards or Pokémon Tool cards from their hand\.$/,()=>[{op:"cant",what:"play_card",target:OPP,source:ANY_SRC,scope:W,kinds:["Item","Tool"]}],"self_in_active");
addP("ban-stad",/^As long as this Pokémon is in the Active Spot, your opponent can't play any Stadium cards from their hand\.$/,()=>[{op:"cant",what:"play_card",target:OPP,source:ANY_SRC,scope:W,kinds:["Stadium"]}],"self_in_active");
addP("rc0-basic",/^Your Basic Pokémon in play have no Retreat Cost\.$/,()=>[{op:"reduce",what:"retreat_cost",target:OWN(["basic"]),source:ANY_SRC,scope:W,n:99}]);
addP("rc0-en",/^All of your Pokémon that have \{([GRWLPFDMNC])\} Energy attached have no Retreat Cost\.$/,m=>[{op:"reduce",what:"retreat_cost",target:OWN(["energy:"+m[1]]),source:ANY_SRC,scope:W,n:99}]);
addP("rc0-noen",/^If this Pokémon has no Energy attached, it has no Retreat Cost\.$/,()=>[{s35:1,s45:1,op:"reduce",what:"retreat_cost",target:SELF,source:ANY_SRC,scope:W,n:99,cond:{k:"c35",a:[{w:"sno"}]}}]);
addP("dmg-owner",new RegExp("^Attacks used by your ([A-Z][\\w'’ -]*'s) Pokémon do (\\d+) more damage to your opponent's Active Pokémon"+WR_B+"$"),m=>[addR("attack_damage",+m[2],[SOWN,nm(m[1])],"Twoje "+m[1]+" +"+m[2])]);
addP("dmg-evo-type",new RegExp("^Attacks used by your Evolution \\{([GRWLPFDMN])\\} Pokémon do (\\d+) more damage to your opponent's Active Pokémon"+WR_B+"$"),m=>[addR("attack_damage",+m[2],[SOWN,{w:"sevo"},tp(m[1])],"Twoje Ewolucje {"+m[1]+"} +"+m[2])]);

function passiveShape(c,abName){
  if(!c||c.c!=="P"||!Array.isArray(c.ab)) return null;
  const ab=abName?c.ab.find(x=>x&&x.n===abName):c.ab.find(x=>x&&x.ty==="Ability");
  if(!ab||!ab.e) return null;
  const txt=String(ab.e).replace(/\s+/g," ").trim();
  for(const t of PT){ const m=txt.match(t.re); if(!m) continue;
    const Rs=t.fn(m);
    if(typeof fxrCheck==="function"&&Rs.some(R=>fxrCheck({params:R}))) continue;
    return {id:t.id,trig:t.trig,name:ab.n,rules:Rs}; }
  return null; }

/* ---- 2. Rozszerzenia akcji (switch_gust, new_active damage, cond, counters) ---- */
function gustShape(q,kind){
  if(!isObj(q)||!(kind==="attack"||kind==="trainer")) return null;
  if(q.pick==="opp") return {k:"oppPick"};
  if(q.target==="opp_bench:1") return {k:"mePick"};
  return null; }

function condShape(n){
  if(!n||n.cat!=="if") return null;
  const q=n.params||{};
  if(n.op==="self_energy_ge"&&pos(q.n)){
    if(!q.t||q.t==="any") return {k:"selfE",n:q.n,pt:null};
    if(TY[q.t]) return {k:"selfE",n:q.n,pt:q.t}; }
  if(n.op==="cond"&&typeof q.text==="string"&&q.slots===undefined){
    let m;
    if((m=q.text.match(/^you have at least (\d+) \{([GRWLPFDMNC])\} Energy in play$/))&&TY[m[2]]) return {k:"inPlayE",n:+m[1],pt:m[2]};
    if((m=q.text.match(/^you have at least (\d+) Energy in play$/))) return {k:"inPlayE",n:+m[1],pt:null}; }
  return null; }

function cntShape(q,kind){
  if(!isObj(q)||!(kind==="attack"||kind==="trainer")||!pos(q.n)) return null;
  if(q.target==="opp_any:1") return {n:q.n,who:"opp",pos:"any",all:false,abil:false};
  if(q.target==="opp_bench:1") return {n:q.n,who:"opp",pos:"bench",all:false,abil:false};
  const sl=isObj(q.slots)?q.slots:null, tg=sl&&isObj(sl.target)?sl.target:null;
  if(sl&&sl.verb==="counters"&&tg&&tg.zone==="mon"&&tg.n===99&&(tg.owner==="both"||tg.owner==="opp"||tg.owner==="self")){
    if(isObj(tg.filt)&&tg.filt.kind==="pokemon"&&tg.filt.ability==="any") return {n:q.n,who:tg.owner,pos:tg.pos||"any",all:true,abil:true}; }
  return null; }

function newActDmgShape(q,kind){
  if(kind!=="attack"||!isObj(q)||!pos(q.n)) return null;
  const sl=isObj(q.slots)?q.slots:null, tg=sl&&isObj(sl.target)?sl.target:null;
  if(q.target==="the new Active Pokémon"||(sl&&sl.verb==="damage"&&tg&&tg.zone==="mon"&&tg.owner==="opp"&&tg.pos==="active"&&tg.ref==="new_active"))
    return {n:q.n};
  return null; }

function rewrite(eff){
  if(!eff||!(eff.kind==="attack"||eff.kind==="trainer")||!Array.isArray(eff.nodes)||!Array.isArray(eff.edges)) return null;
  let hit=false;
  const nodes=eff.nodes.map(n=>{
    if(!n||(n.st&&n.st!=="ok")) return n;
    const q=n.params||{};
    if(n.cat==="if"){ const ff=condShape(n); if(ff){ hit=true; return {id:n.id,cat:"if",op:"cond_ff",params:{ff},st:"ok",x:n.x,y:n.y}; } }
    if(n.cat==="effect"){
      if(n.op==="switch_gust"){ const ff=gustShape(q,eff.kind); if(ff){ hit=true; return {id:n.id,cat:"effect",op:"ff_gust",params:{ff},st:"ok",x:n.x,y:n.y}; } }
      if(n.op==="counters"){ const ff=cntShape(q,eff.kind); if(ff){ hit=true; return {id:n.id,cat:"effect",op:"ff_cnt",params:{ff},st:"ok",x:n.x,y:n.y}; } }
      if(n.op==="damage_to"){ const ff=newActDmgShape(q,eff.kind); if(ff){ hit=true; return {id:n.id,cat:"effect",op:"ff_newdmg",params:{ff},st:"ok",x:n.x,y:n.y}; } } }
    return n; });
  return hit?Object.assign({},eff,{nodes}):null; }

function wrapRuleOf(prev){ return function(c,flow){
  const r=prev.call(this,c,flow);
  if((r&&r.ok)||API.off||!c||c.c!=="P") return r;
  const sh=passiveShape(c); if(!sh) return r;
  return {ok:true,why:"",rules:sh.rules.map(R=>({R,kind:"ability",trig:sh.trig,name:sh.name})),names:new Set([sh.name])}; }; }

function wrapCompile(prev){ return function(c,eff,src){
  const r=prev(c,eff,src);
  if(r.ok||API.off||!eff||eff.requires||(eff.restrictions||[]).length) return r;
  /* most pasywnych zdolności: jeśli FLOWX.ruleOf(c,{effects:[eff]}) zwraca ok:true -> zalicz pasywną zdolność (deterministycznie względem saved) */
  if(eff.kind==="ability"&&c&&Array.isArray(eff.nodes)&&eff.nodes.some(n=>n.cat==="trigger"&&n.op==="passive")){
    const ro=typeof FLOWX!=="undefined"&&FLOWX.ruleOf?FLOWX.ruleOf(c,{effects:[eff]}):null;
    if(ro&&ro.ok&&ro.names&&ro.names.has(eff.name)) return {ok:true,why:"",tree:[],src,ops:["ff_rule"],rule:true}; }
  const e2=rewrite(eff); if(!e2) return r;
  const r2=prev(c,e2,src); return r2.ok?r2:r; }; }

/* ---- runtime (bez DOM) ---- */
function makeRuntime(env){
  function cond(ctx,ff){
    if(ff.k==="selfE"){ const f=ctx.f; if(!f) return false;
      const cnt=ff.pt?(f.e||[]).filter(x=>x===env.symt[ff.pt]).length:(f.att||[]).filter(x=>x&&x.c==="E").length;
      return cnt>=ff.n; }
    if(ff.k==="inPlayE"){ let cnt=0;
      for(const g of env.all(ctx.p)) cnt+=ff.pt?(g.e||[]).filter(x=>x===env.symt[ff.pt]).length:(g.att||[]).filter(x=>x&&x.c==="E").length;
      return cnt>=ff.n; }
    return false; }

  function gust(ctx,q,nx){
    const ff=q.ff, p=ctx.p, o=ctx.o;
    if(!o.act||!o.bench.length) return nx();
    if(ctx.kind==="attack"&&env.rocky(o.act)) return nx();
    if(ctx.kind==="attack"&&ff.k==="oppPick"&&o.act.dmg>=env.hp(o.act)) return nx(); /* znokautowany nie schodzi na Ławkę: rywal i tak wystawia nowego Aktywnego (jak fx.pushD); inaczej pytanie zostawało po nokaucie i partia stawała */
    const swap=b=>{
      if(!b||!o.bench.includes(b)) return nx();
      const old=o.act; env.clearSt(old); env.lsEnd(old);
      o.bench.splice(o.bench.indexOf(b),1); o.act=b; o.bench.push(old);
      env.log(`… ${env.nm(old.c)} schodzi na Ławkę; nowym Aktywnym jest ${env.nm(b.c)}.`);
      return nx(); };
    if(ff.k==="oppPick"){
      if(o.i===env.humIdx()&&o.bench.length>1) return env.ask(o,`${ctx.name}: wybierz nowego Aktywnego z Ławki`,o.bench.map(f=>({f,c:f.c})),1,1,s=>swap(s[0].f));
      const best=o.bench.slice().sort((a,b)=>(env.hp(b)-b.dmg)-(env.hp(a)-a.dmg))[0];
      return swap(best); }
    if(ctx.hum&&o.bench.length>1) return env.ask(p,`${ctx.name}: którego Pokémona z Ławki rywala wystawić?`,o.bench.map(f=>({f,c:f.c})),1,1,s=>swap(s[0].f));
    const best=o.bench.slice().sort((a,b)=>((b.c._prizes||1)*100-(env.hp(b)-b.dmg))-((a.c._prizes||1)*100-(env.hp(a)-a.dmg)))[0];
    return swap(best); }

  function cnt(ctx,q,nx){
    const ff=q.ff, p=ctx.p, o=ctx.o;
    const apply=(pl,foe,d)=>{
      if(pl===o&&env.cntGate&&env.cntGate(ctx,d)) return;
      d.dmg+=ff.n*10; env.log(`… ${env.nm(d.c)} dostaje ${ff.n} znaczników obrażeń.`);
      if(d.dmg>=env.hp(d)) env.ko(foe,pl,d); };
    if(ff.all){
      const pool=ff.who==="both"?[...env.all(p).map(f=>[p,o,f]),...env.all(o).map(f=>[o,p,f])]:(ff.who==="opp"?env.all(o).map(f=>[o,p,f]):env.all(p).map(f=>[p,o,f]));
      for(const [pl,foe,d] of pool) if(!ff.abil||((d.c.ab||[]).length>0)) apply(pl,foe,d);
      return nx(); }
    const pool=ff.pos==="bench"?o.bench:env.all(o);
    if(!pool.length) return nx();
    if(ctx.hum&&pool.length>1) return env.ask(p,`${ctx.name}: na którego Pokémona położyć ${ff.n} znaczników?`,pool.map(f=>({f,c:f.c})),1,1,s=>{ apply(o,p,s[0].f); return nx(); });
    const best=pool.slice().sort((a,b)=>{ const ra=env.hp(a)-a.dmg, rb=env.hp(b)-b.dmg, ka=ff.n*10>=ra?1000:0, kb=ff.n*10>=rb?1000:0; return (kb-rb/10)-(ka-ra/10); })[0];
    apply(o,p,best); return nx(); }

  function newdmg(ctx,q,nx){
    const d=ctx.o.act; if(!d) return nx();
    const dmg=env.dmgActive(ctx,q.ff.n,d);
    d.dmg+=dmg; env.log(`… ${env.nm(d.c)} otrzymuje ${dmg} obrażeń.`);
    if(d.dmg>=env.hp(d)) env.ko(ctx.p,ctx.o,d);
    return nx(); }

  const OPS={ff_gust:gust,ff_cnt:cnt,ff_newdmg:newdmg};
  return {OPS,cond}; }

const API={off:false,PT,passiveShape,gustShape,condShape,cntShape,newActDmgShape,rewrite,wrapRuleOf,wrapCompile,makeRuntime};
root.CFFF=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

FX_COND_OK.add("cond_ff");
{ FX_OPS.ff_gust=(n,k)=>k==="attack"||k==="trainer";
  FX_OPS.ff_cnt=(n,k)=>k==="attack"||k==="trainer";
  FX_OPS.ff_newdmg=(n,k)=>k==="attack"; }
if(typeof FLOWX!=="undefined"&&typeof FLOWX.ruleOf==="function") FLOWX.ruleOf=CFFF.wrapRuleOf(FLOWX.ruleOf);
fxCompile=CFFF.wrapCompile(fxCompile);
/* flow-cf11-ff-end */
