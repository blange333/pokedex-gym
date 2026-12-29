/* flow-cf11-scale-start */
/* CardFlow 1.1g – P3: skalowanie `scale`, liczniki COUNT (na GATE_VAR), filtry fxMonOk, cele fxTgt, flip.n jako zmienna.
   Rdzeń bez DOM i bez stanu gry (node + index.html); wymaga window.CF11 (flow-cf11-core.js). Silnik składa env = {stad(), hp(f), rc(f)}.
   - COUNT[per](ctx,subject,filter) używa GATE_VAR (jedna semantyka z bramkami); filtry: max_hp<=N, {R} / {R} or {W}, obiekt {max_hp,types,tag,stage,name};
   - węzły v1.1 `damage_v11` / `damage_plus_v11` (mod x / +, scale, tgt opp_active|defender) są przepisywane w nakładce kompilatora na `damage_per` z `params.scale` (kompilator 4C bez zmian);
   - `flip{n:"<zmienna>"}` -> `flip{n:1,nvar:{per,subject,filter}}`: liczba rzutów liczona w silniku z COUNT (cap 40);
   - brak licznika / podmiotu / filtru spoza słownika => odrzucenie z powodem (fallback na stary parser). */
(function(root){
"use strict";
const CF=root.CF11||(typeof require!=="undefined"?require("./flow-cf11-core.js"):null);
const has=(o,k)=>o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k);
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const TYPES=CF.V.TYPES, TYPE_NAMES=new Set(Object.values(TYPES));
const typeName=t=>has(TYPES,t)?TYPES[t]:(TYPE_NAMES.has(t)?t:null);

/* ---- podmioty scale: nazwa -> {k:"mon"|"player"|"both", get(ctx)} (ujednolicone z GATE_SUBJ; own_all/opp_all/own/opp = gracz) ---- */
const SUBJ={
  this_pokemon:{k:"mon",get:c=>[c.f]}, attacker:{k:"mon",get:c=>[c.f]}, own_active:{k:"mon",get:c=>[c.p.act]}, opp_active:{k:"mon",get:c=>[c.o.act]}, defender:{k:"mon",get:c=>[c.def]},
  own_player:{k:"player",get:c=>[c.p]}, own:{k:"player",get:c=>[c.p]}, own_all:{k:"player",get:c=>[c.p]},
  opp_player:{k:"player",get:c=>[c.o]}, opp:{k:"player",get:c=>[c.o]}, opp_all:{k:"player",get:c=>[c.o]},
  both_players:{k:"player",get:c=>[c.p,c.o]}
};
const ATK_ONLY=new Set(["this_pokemon","attacker","defender"]);
const PLAYER_VARS=new Set(["bench_count","tool_count","hand_size","deck_size","prize_count"]);   /* podmiot gracz */
const FILTERABLE=new Set(["bench_count","tool_count","energy_count","damage_counters"]);
const DEFAULT_SUBJ={energy_count:"this_pokemon",damage_counters:"this_pokemon",bench_count:"own_player",tool_count:"own_player",hand_size:"own_player",deck_size:"own_player",prize_count:"own_player"};

/* ---- filtry ---- */
function parseFilter(f){
  if(f==null||f==="") return {};
  if(isObj(f)){ const o={}; for(const k of Object.keys(f)){ if(!["max_hp","types","tag","stage","name"].includes(k)) return null; }
    if(has(f,"max_hp")){ if(typeof f.max_hp!=="number") return null; o.maxHp=f.max_hp; }
    if(has(f,"types")){ if(!Array.isArray(f.types)||!f.types.length||!f.types.every(t=>typeName(t))) return null; o.types=f.types.map(typeName); }
    if(has(f,"tag")){ if(!CF.canonTag(f.tag)) return null; o.tag=f.tag; }
    if(has(f,"stage")){ if(!["Basic","Stage 1","Stage 2"].includes(f.stage)) return null; o.stage=f.stage; }
    if(has(f,"name")){ if(typeof f.name!=="string"||!f.name) return null; o.name=f.name; }
    return o; }
  if(typeof f!=="string") return null;
  let m=/^max_hp<=(\d+)$/.exec(f); if(m) return {maxHp:+m[1]};
  m=/^\{([A-Z])\}((?: or \{[A-Z]\})*)$/.exec(f); if(m){ const L=[m[1],...[...m[2].matchAll(/\{([A-Z])\}/g)].map(x=>x[1])].map(typeName); if(L.every(Boolean)) return {types:L}; }
  return null; }
/* fxMonOk(x,f,env): instancja Pokémona x spełnia filtr (obiekt po parseFilter) */
function fxMonOk(x,f,env){ if(!x) return false; if(!f) return true; const c=x.c||{};
  if(f.maxHp!=null&&!(env.hp(x)<=f.maxHp)) return false;
  if(f.types&&!f.types.some(t=>(c.t||[]).includes(t))) return false;
  if(f.tag&&!CF.cardTag(c,f.tag)) return false;
  if(f.stage&&c.stage!==f.stage) return false;
  if(f.name&&c.n!==f.name) return false;
  return true; }

/* ---- kontrola scale (kompilator): "" = wykonywalne, inaczej powód ---- */
function scaleCheck(sc,kind){
  if(!isObj(sc)) return "scale nie jest obiektem";
  for(const k of Object.keys(sc)) if(!["per","subject","filter"].includes(k)) return "scale pole "+k;
  const per=sc.per; if(!has(CF.GATE_VAR,per)) return "licznik "+per;
  const V=CF.GATE_VAR[per];
  if(V.coin){ if(has(sc,"subject")||has(sc,"filter")) return "licznik "+per+" bez podmiotu/filtru"; return ""; }
  if(!V.kinds.includes("player")&&!V.kinds.includes("mon")) return "licznik "+per+" nieobsługiwany";
  const subj=has(sc,"subject")?sc.subject:DEFAULT_SUBJ[per]; if(!has(SUBJ,subj)) return "podmiot scale "+sc.subject;
  if(SUBJ[subj].k==="mon"&&PLAYER_VARS.has(per)) return "licznik "+per+" dla podmiotu "+subj;
  if(kind==="trainer"&&ATK_ONLY.has(subj)) return "podmiot "+subj+" w Trenerze";
  if(has(sc,"filter")){ if(!FILTERABLE.has(per)) return "filtr dla licznika "+per; if(parseFilter(sc.filter)===null) return "filtr "+JSON.stringify(sc.filter); }
  return ""; }

/* ---- silnik: COUNT, fxTgt ---- */
function makeScale(env){
  function count(ctx,sc){
    const per=sc.per, V=CF.GATE_VAR[per]; if(V.coin) return V.ev(ctx);
    const flt=parseFilter(sc.filter); const subj=has(sc,"subject")?sc.subject:DEFAULT_SUBJ[per]; const D=SUBJ[subj];
    const ET=per==="energy_count"&&flt&&flt.types?flt.types:null, fltP=ET?Object.assign({},flt,{types:undefined}):flt;   /* 49: filtr typów przy energy_count = typ ENERGII (jednostki f.e, także Specjalne i „Any”), nie typ Pokémona */
    const EV0=m=>ET?(Array.isArray(m.e)&&(m.e.length||!(m.att||[]).length)?m.e:(m.att||[]).filter(x=>x&&x.c==="E").map(x=>x._etype)).filter(u=>typeof u==="string"&&ET.some(t=>CF.unitHas(u,t))).length:V.ev(ctx,m,env); const EV=m=>EV0(m)+(per==="energy_count"&&env.wild&&(!ET||ET.includes("Grass"))?env.wild(m):0);   /* Meganium „Wild Growth”: podwojone Energie też się liczą */
    const S=D.get(ctx); let tot=0;
    for(const s of S){ if(s==null) continue;                       /* brak podmiotu (np. brak Aktywnego) = 0 */
      if(D.k==="player"){
        if(per==="bench_count") tot+=flt&&Object.keys(flt).length?s.bench.filter(m=>fxMonOk(m,flt,env)).length:V.ev(ctx,s,env);
        else if(per==="tool_count") tot+=flt&&Object.keys(flt).length?CF.monsOf(s).filter(m=>m.tool&&fxMonOk(m,flt,env)).length:V.ev(ctx,s,env);
        else if(PLAYER_VARS.has(per)) tot+=V.ev(ctx,s,env);
        else for(const m of CF.monsOf(s)) if(fxMonOk(m,fltP,env)) tot+=EV(m); }       /* zmienna Pokémona na graczu = suma po wszystkich jego Pokémonach */
      else if(fxMonOk(s,fltP,env)) tot+=EV(s); }
    return tot; }
  /* licznik dla węzła damage_per / flip z params.scale (COUNT) */
  const fxCount=(ctx,q)=>count(ctx,q.scale);
  /* cele (plan b5): zwraca tablicę instancji; chosen/opp_bench_any wymagają wyboru (fxAsk) i nie są tu obsługiwane => undefined */
  function fxTgt(ctx,t){ const {p,o}=ctx; const act=a=>a?[a]:[];
    switch(t){ case "opp_active": return act(o.act); case "this": case "attacker": return act(ctx.f); case "my_active": return act(p.act); case "defender": return act(ctx.def);
      case "opp_bench_each": return o.bench.slice(); case "my_bench_each": return p.bench.slice();
      case "each_opp": return CF.monsOf(o); case "each_mine": return CF.monsOf(p); case "both": return [...CF.monsOf(p),...CF.monsOf(o)]; }
    return undefined; }
  return {count,fxCount,fxTgt,fxMonOk:(x,f)=>fxMonOk(x,typeof f==="string"||isObj(f)?parseFilter(f)||{}:f,env)}; }

/* ---- nakładka na fxCompile: przepisanie węzłów v1.1 na operacje znane kompilatorowi 4C ---- */
const TGT_DMG=new Set([undefined,"opp_active","defender"]);
function rewrite(eff){
  if(!eff||!Array.isArray(eff.nodes)) return {eff};
  const kind=eff.kind; const ns=eff.nodes; let touched=false, flipSeen=false, nvarFlip=false;
  const out=[];
  for(const n of ns){
    if(n&&n.cat==="effect"&&(n.op==="damage_v11"||n.op==="damage_plus_v11")){ touched=true; const q=n.params||{};
      if(kind!=="attack") return {why:"scale: "+n.op+" poza atakiem"};
      if(!q.scale) return {why:"scale: "+n.op+" bez scale (obsługiwane tylko obrażenia skalowane)"};
      if(typeof q.n!=="number") return {why:"scale: n nie jest liczbą"};
      const mod=q.mod; if(n.op==="damage_v11"?!["x","×"].includes(mod):mod!=="+") return {why:"scale: mod "+mod+" w "+n.op};
      if(!TGT_DMG.has(q.tgt)) return {why:"scale: cel "+q.tgt+" (obrażenia skalowane tylko na Aktywnego rywala)"};
      const w=scaleCheck(q.scale,kind); if(w) return {why:"scale: "+w};
      const V=CF.GATE_VAR[q.scale.per]; if(V.coin&&!flipSeen) return {why:"scale: licznik "+q.scale.per+" bez wcześniejszego rzutu"};
      if(q.scale.per==="tails"&&out.some(x=>x.op==="flip"&&x.params.until)) return {why:"scale: tails po rzucie do reszki"};
      const _dp={n:q.n,each:"cf11:"+q.scale.per,scale:q.scale,tgt:"opp_active",i:q.i,v11:1}; if(Array.isArray(q.ignore)&&q.ignore.length) _dp.ignore=q.ignore.slice(); /* cf11 top8a */
      out.push(Object.assign({},n,{op:"damage_per",params:_dp})); continue; }
    if(n&&n.cat==="effect"&&n.op==="flip"&&n.params&&typeof n.params.n==="string"){ touched=true; const q=n.params;
      const sc={per:q.n}; if(has(q,"subject")&&q.subject!=null) sc.subject=q.subject; if(has(q,"filter")&&q.filter!=null) sc.filter=q.filter;
      const w=scaleCheck(sc,kind); if(w) return {why:"flip.n: "+w}; if(CF.GATE_VAR[sc.per].coin) return {why:"flip.n: licznik monetowy "+sc.per};
      flipSeen=true; nvarFlip=true;
      out.push(Object.assign({},n,{params:Object.assign({},{n:1,nvar:sc},q.i!==undefined?{i:q.i}:{})})); continue; }
    if(n&&n.op==="flip") flipSeen=true;
    if(n&&n.cat==="if"&&(n.op==="coin_heads"||n.op==="coin_tails")&&nvarFlip) return {why:"flip.n zmienna: coin_heads/tails wymaga stałego n=1"};
    out.push(n); }
  if(!touched) return {eff};
  return {eff:Object.assign({},eff,{nodes:out})}; }
function wrapCompile(prev){ return function(c,eff,src){
  const r=rewrite(eff); if(r.why) return {ok:false,why:r.why,tree:null,src};
  return prev(c,r.eff,src); }; }

const API={SUBJ,parseFilter,fxMonOk,scaleCheck,makeScale,rewrite,wrapCompile,DEFAULT_SUBJ,PLAYER_VARS,FILTERABLE};
root.CF11S=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

fxCompile=CF11S.wrapCompile(fxCompile);
/* flow-cf11-scale-end */
