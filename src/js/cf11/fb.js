/* flow-cf11-fb-start */
/* CardFlow 1.1g – Fala B: warunek parsera `if cond` (slots.cond.k). Bez DOM; node + index.html.
   Przepisujemy efekt TYLKO, gdy dotychczasowy kompilator go odrzucił. Sloty muszą się zgadzać z brzmieniem tekstu (parser potrafi gubić zastrzeżenia),
   wszystko inne zostaje na starym torze. */
(function(root){
"use strict";
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const only=(o,ks)=>isObj(o)&&Object.keys(o).every(k=>o[k]===undefined||ks.includes(k));   /* parser zostawia klucze z undefined */
const TL=/^[GRWLPFDMNC]$/;
const posInt=v=>Number.isInteger(v)&&v>=1&&v<=20;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const isOpp=(on,pos)=>isObj(on)&&only(on,["zone","owner","pos"])&&on.zone==="mon"&&on.owner==="opp"&&on.pos===pos;

/* „you have …” -> kryterium liczenia; null = nieznane brzmienie */
function hasShape(text,c){
  if(!only(c,["k","who","zone","what","cmp","n","neg"])||c.cmp!=="ge"||!posInt(c.n)||!["self","opp"].includes(c.who)||!["in_play","bench","discard"].includes(c.zone)) return null;
  const w=c.what, neg=!!c.neg; if(!isObj(w)) return null;
  const out=extra=>Object.assign({k:"has",who:c.who,zone:c.zone,n:c.n,neg},extra);
  const place={in_play:"in play",bench:"on your Bench",discard:"in your discard pile"}[c.zone];
  let m;
  if((w.kind==="card"||(w.kind==="pokemon"&&only(w,["kind","name"])&&w.name))&&only(w,["kind","name"])){
    if(c.who!=="self"||c.n!==1||typeof w.name!=="string") return null;
    if(!neg&&text===`${w.name} is ${place}`&&c.zone==="bench") return out({names:[w.name]});
    if(!(m=text.match(/^you (don't )?have (.+?) (in play|on your Bench)$/))||!!m[1]!==neg||m[3]!==place) return null;
    if(m[2]===w.name) return out({names:[w.name]});
    const two=m[2].split(" and "); return two.length===2&&two.join(" ")===w.name?out({names:two}):null; }
  m=text.match(/^(you have|your opponent has|you don't have) (any |a |\d+ or more )?(.+?) (in play|on your Bench|in your discard pile)$/);
  if(!m||m[4]!==place||(m[1]==="your opponent has")!==(c.who==="opp")||(m[1]==="you don't have")!==neg) return null;
  const q=(m[2]||"").trim(), n=/^\d/.test(q)?parseInt(q,10):1; if(n!==c.n) return null;
  const noun=m[3], pt=w.ptype&&Array.isArray(w.ptype)&&w.ptype.length===1&&TL.test(w.ptype[0])?w.ptype[0]:null; if(w.ptype!==undefined&&!pt) return null;
  if(w.kind==="energy"&&w.sub==="basic"&&c.zone==="discard"&&only(w,["kind","sub","ptype"])&&pt) return noun===`Basic {${pt}} Energy cards`?out({energyCards:pt}):null;
  if(w.kind==="energy"&&c.zone==="in_play"&&only(w,["kind"])) return noun==="Energy"?out({energyUnits:true}):null;
  if(w.kind==="trainer"&&w.sub==="Stadium"&&c.zone==="in_play"&&c.who==="self"&&only(w,["kind","sub","count"])) return noun==="Stadium"&&c.n===1?out({stadium:true}):null;
  if(w.kind!=="pokemon") return null;
  if(w.ability!==undefined) return only(w,["kind","ability"])&&noun===`Pokémon that have the ${w.ability} Ability`?out({ability:w.ability}):null;
  if(!only(w,["kind","ptype","tags","stage"])) return null;
  const tags=w.tags||[], stage=w.stage; if(stage!==undefined&&!["Stage 1","Stage 2"].includes(stage)) return null;
  const tagTxt=same(tags,[])?"Pokémon":same(tags,["Tera"])?"Tera Pokémon":same(tags,["Future"])?"Future Pokémon":same(tags,["Mega","ex"])?"Mega Evolution Pokémon ex":null;
  if(tagTxt===null||noun!==(stage?stage+" ":"")+(pt?`{${pt}} `:"")+tagTxt) return null;
  return out({ptype:pt,tags,stage:stage||null}); }

/* shape(text, slots.cond, kind, isSupporter) -> znormalizowany predykat albo null */
function condShape(text,c,kind,isSupporter){
  if(!isObj(c)||typeof text!=="string") return null;
  const self=kind!=="trainer"; let m;
  switch(c.k){
    case "has": return hasShape(text,c);
    case "is": {
      if(!only(c,["k","on","filt","neg"])||c.neg||!isOpp(c.on,"active")) return null;
      const f=c.filt; if(!only(f,["kind","ptype","stage","tags"])||f.kind!=="pokemon"||Object.keys(f).filter(x=>f[x]!==undefined).length!==2) return null;
      if(!(m=text.match(/^your opponent's Active Pokémon is an? (.+)$/))) return null;
      if(f.ptype) return f.ptype.length===1&&TL.test(f.ptype[0])&&m[1]===`{${f.ptype[0]}} Pokémon`?{k:"is",ptype:f.ptype[0]}:null;
      if(f.stage) return ["Stage 1","Stage 2","Evolution"].includes(f.stage)&&m[1]===`${f.stage} Pokémon`?{k:"is",stage:f.stage}:null;
      if(same(f.tags,["Tera"])) return m[1]==="Tera Pokémon"?{k:"is",tags:["Tera"]}:null;
      return same(f.tags,["ex","V"])&&m[1]==="Pokémon ex or Pokémon V"?{k:"is",tags:["ex","V"]}:null; }
    case "damage_ge": {
      if(!only(c,["k","on","n","cmp"])) return null;
      if(c.on==="my_bench") return c.n===1&&c.cmp===undefined&&text==="your Benched Pokémon have any damage counters on them"?{k:"damage",bench:true,n:1}:null;
      if(c.on!=="this"||!self) return null;
      if(c.cmp==="eq") return c.n===0&&text==="this Pokémon has no damage counters on it"?{k:"damage",n:0,eq:true}:null;
      return c.cmp===undefined&&posInt(c.n)&&text===`this Pokémon has ${c.n} or more damage counters on it`?{k:"damage",n:c.n}:null; }
    case "retreat_cost_eq":
      return only(c,["k","on","n"])&&c.n===0&&isOpp(c.on,"active")&&text==="your opponent's Active Pokémon has no Retreat Cost"?{k:"retreat0"}:null;
    case "energy_ge":
      if(!only(c,["k","on","n","cmp","extra"])||c.on!=="this"||!self) return null;
      if(c.extra===true) return c.cmp===undefined&&kind==="attack"&&posInt(c.n)&&text===`this Pokémon has at least ${c.n} extra Energy attached`?{k:"extraE",n:c.n}:null;
      if(c.cmp==="eq") return c.n===0&&c.extra===undefined&&text==="this Pokémon has no Energy attached"?{k:"energy",n:0,eq:true}:null;
      return c.n===1&&c.cmp===undefined&&c.extra===undefined&&text==="this Pokémon has any Energy attached"?{k:"energy",n:1}:null;
    case "has_energy": {
      if(!only(c,["k","on","what"])||c.on!=="this"||!self||!only(c.what,["kind","ptype"])||c.what.kind!=="energy"||!Array.isArray(c.what.ptype)||c.what.ptype.length!==1) return null;
      const t=c.what.ptype[0]; return ["Special","Team Rocket's"].includes(t)&&text===`this Pokémon has any ${t} Energy attached`?{k:"hasEnergy",t}:null; }
    case "has_tool": return only(c,["k","on"])&&c.on==="this"&&self&&text==="this Pokémon has a Pokémon Tool attached"?{k:"tool"}:null;
    case "has_ability": return only(c,["k","on","name"])&&c.on==="active"&&text===`your Active Pokémon has the ${c.name} Ability`?{k:"ability",name:c.name}:null;
    case "status": {
      if(!only(c,["k","on","s","neg"])||!isOpp(c.on,"active")) return null;
      if(c.s==="any") return !c.neg&&text==="your opponent's Active Pokémon is affected by a Special Condition"?{k:"status",s:"any",neg:false}:null;
      const W={asleep:"Asleep",burned:"Burned",confused:"Confused",paralyzed:"Paralyzed",poisoned:"Poisoned"}[c.s];
      return W&&text===`your opponent's Active Pokémon ${c.neg?"isn't":"is"} ${W}`?{k:"status",s:c.s,neg:!!c.neg}:null; }
    case "ko_last_turn": {
      if(!only(c,["k","who","by","filt"])||c.who!=="self"||!["attack_damage","any"].includes(c.by)) return null;
      const name=c.filt?(only(c.filt,["kind","name"])&&c.filt.kind==="pokemon"&&/^\S+'s$/.test(c.filt.name)?c.filt.name:null):""; if(name===null) return null;
      return text===`any of your ${name?name+" ":""}Pokémon were Knocked Out ${c.by==="attack_damage"?"by damage from an attack ":""}during your opponent's last turn`?{k:"koLast",attack:c.by==="attack_damage",name}:null; }
    case "played_this_turn": {
      if(!only(c,["k","name"])||typeof c.name!=="string"||!(m=text.match(/^you played (.+?) from your hand (?:during )?this turn$/))||m[1]!==c.name) return null;
      if(c.name==="a Future Supporter card") return {k:"played",future:true};
      const q=c.name.match(/^a Supporter card that has "([^"]+)" in its name$/); if(q) return {k:"played",part:q[1]};
      return isSupporter(c.name)?{k:"played",name:c.name}:null; }   /* silnik pamięta tylko zagranego Supportera */
    case "evolved_this_turn": return only(c,["k","on","from"])&&c.on==="this"&&self&&text===`this Pokémon evolved from ${c.from} during this turn`?{k:"evolved",from:c.from}:null;
    case "moved_to_active": return only(c,["k","on","turn"])&&c.on==="this"&&self&&c.turn==="this"&&text==="this Pokémon moved from your Bench to the Active Spot this turn"?{k:"moved"}:null;
    case "used_last_turn": return only(c,["k","on","name"])&&c.on==="this"&&self&&text===`this Pokémon used ${c.name} during your last turn`?{k:"used",name:c.name}:null;
  }
  return null; }

/* ctx = {p,o,f,a}; env = {T(), stad(), mons(p), rc(f), st(f), tag(card,tag), abilityOn(f), futureSupporter(name)} */
const NEEDS_D=new Set(["is","retreat0","status"]), NEEDS_F=new Set(["extraE","energy","hasEnergy","tool","evolved","moved","used"]);
function evalCond(env,ctx,q){
  if((NEEDS_D.has(q.k)&&!(ctx.o&&ctx.o.act))||((NEEDS_F.has(q.k)||(q.k==="damage"&&!q.bench))&&!ctx.f)) return false;   /* brak podmiotu: fałsz także po negacji */
  const r=evalPos(env,ctx,q); return q.neg?!r:r; }
function evalPos(env,ctx,q){
  const {p,o,f,a}=ctx, T=env.T(), D=o&&o.act, has=(c,t)=>t==="V"?/ V(?:STAR|MAX)?$/.test(c.n):env.tag(c,t);
  switch(q.k){
    case "has": {
      const X=q.who==="opp"?o:p; let r;
      if(q.stadium){ const s=env.stad(); r=!!s&&s.p===X; }
      else {
        const L=q.zone==="discard"?X.discard.filter(Boolean):(q.zone==="bench"?X.bench:env.mons(X)).filter(Boolean).map(g=>g.c);
        if(q.names) r=q.names.every(n=>L.some(c=>c.n===n));
        else if(q.energyCards) r=L.filter(c=>c.c==="E"&&c.basicE&&c._etype===env.symt[q.energyCards]).length>=q.n;
        else if(q.energyUnits) r=env.mons(X).reduce((k,g)=>k+g.e.length,0)>=q.n;
        else r=L.filter(c=>c.c==="P"&&(q.ability?(c.ab||[]).some(x=>x.n===q.ability):(!q.ptype||(c.t||[]).includes(env.symt[q.ptype]))&&(!q.stage||c.stage===q.stage)&&(q.tags||[]).every(t=>has(c,t)))).length>=q.n; }
      return r; }
    case "is": return (q.ptype?(D.c.t||[]).includes(env.symt[q.ptype]):q.stage==="Evolution"?D.c.stage!=="Basic":q.stage?D.c.stage===q.stage:q.tags.some(t=>has(D.c,t)));
    case "damage": if(q.bench) return p.bench.some(g=>g.dmg>=10); return (q.eq?f.dmg===0:f.dmg>=10*q.n);
    case "retreat0": return env.rc(D)===0;
    case "extraE": { const c=a&&(Array.isArray(a.cost)?a.cost.length:a.cost); return !!f&&typeof c==="number"&&f.e.length>=c+q.n; }
    case "energy": return (q.eq?f.e.length===0:f.e.length>=q.n);
    case "hasEnergy": return f.att.some(x=>x&&x.c==="E"&&(q.t==="Special"?!x.basicE:String(x.n).startsWith(q.t+" ")));
    case "tool": return !!f.tool;
    case "ability": return !!p.act&&env.abilityOn(p.act)&&(p.act.c.ab||[]).some(x=>x.n===q.name);
    case "status": { const s=env.st(D); return q.s==="any"?!!(s.sp||s.poison||s.burn):q.s==="poisoned"?!!s.poison:q.s==="burned"?!!s.burn:s.sp===q.s; }
    case "koLast": { const t=q.attack?p.koAtkT:p.koNT, L=(q.attack?p.koAtkN:p.koN)||[]; return t===T-1&&L.some(n=>!q.name||n.startsWith(q.name+" ")); }
    case "played": return p.sup===T&&!!p.supN&&(q.future?env.futureSupporter(p.supN):q.part?p.supN.includes(q.part):p.supN===q.name);
    case "evolved": return f.ev===T&&f.evF===q.from;
    case "moved": return p.act===f&&p.actAtStart!==f;
    case "used": { const L=p.lastAtk&&p.lastAtk.T!==T?p.lastAtk:p.prevAtk; return !!L&&L.T===T-2&&L.f===f&&L.n===q.name; }
  }
  return false; }

function rewrite(eff,isSupporter){
  if(!eff||!Array.isArray(eff.nodes)) return null;
  const kind=eff.kind==="attack"?"attack":eff.kind==="ability"?"ability":"trainer"; let hit=false;
  const nodes=eff.nodes.map(n=>{ if(!n||n.cat!=="if"||n.op!=="cond"||n.loose||(n.st&&n.st!=="ok")) return n;
    const s=(n.params||{}).slots; if(!only(s,["verb","cond"])) return n;
    const q=condShape(n.params.text,s.cond,kind,isSupporter); if(!q) return n;
    hit=true; return Object.assign({},n,{op:"cond_fb",params:{fb:q}}); });
  return hit?Object.assign({},eff,{nodes}):null; }
function wrapCompile(prev,isSupporter){ return function(c,eff,src){
  const r=prev(c,eff,src); if(r.ok||API.off) return r;
  const e2=rewrite(eff,isSupporter); if(!e2) return r;
  const r2=prev(c,e2,src); return r2.ok?r2:r; }; }

const API={off:false,condShape,evalCond,rewrite,wrapCompile};
root.CFFB=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

FX_COND_OK.add("cond_fb");   /* osobna nazwa: surowy węzeł `cond` nadal jest odrzucany */
fxCompile=CFFB.wrapCompile(fxCompile,name=>typeof CARDS!=="undefined"&&CARDS.some(c=>c.n===name&&c.sub==="Supporter"));
/* flow-cf11-fb-end */
