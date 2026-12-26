/* flow-cf11-fa-start */
/* CardFlow 1.1g – Fala A: kształty parsera `may`, `attach`, rozszerzone `damage_to` i `choose_cards` (bez DOM; node + index.html).
   Zasada bezpieczeństwa: przepisujemy efekt TYLKO, gdy dotychczasowy kompilator go odrzucił – to, co kompilowało się wcześniej, działa bez zmian.
   Wszystko spoza białej listy (klucze slotów + brzmienie tekstu) zostaje na starym torze, bo sloty parsera potrafią gubić zastrzeżenia. */
(function(root){
"use strict";
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const only=(o,ks)=>isObj(o)&&Object.keys(o).every(k=>ks.includes(k));
const cnt=v=>v===99||(Number.isInteger(v)&&v>=1&&v<=10);
const TL=/^[GRWLPFDMNC]$/;

/* ---- damage_to -> {side:"opp"|"my"|"both", pos:"bench"|"any", n, hurt} ---- */
const DT_TEXT=/^(\d+|each) of your opponent's (Benched )?Pokémon( that (has|have) any damage counters on (it|them))?$|^each Benched Pokémon \(both yours and your opponent's\)$/;
function damageShape(q){
  if(!only(q,["n","target","also","tgt","noWR","slots","tgtGuess"])||!Number.isInteger(q.n)||q.n<=0||typeof q.target!=="string") return null;
  let m;
  if(!q.slots){
    if((m=q.target.match(/^(opp|my)_(bench|any):([12])$/))) return {side:m[1],pos:m[2],n:+m[3],hurt:false};
    return q.target==="opp_all"?{side:"opp",pos:"any",n:99,hurt:false}:null; }
  const s=q.slots, t=s.target;
  if(!only(s,["verb","target"])||s.verb!=="damage"||!only(t,["zone","owner","n","pos","hurt"])||t.zone!=="mon"||!["opp","both"].includes(t.owner)) return null;
  if(![1,2,99].includes(t.n)||(t.pos!==undefined&&t.pos!=="bench")||(t.hurt!==undefined&&t.hurt!==true)||!(m=q.target.match(DT_TEXT))) return null;
  const both=q.target.startsWith("each Benched");
  if(both!==(t.owner==="both")||(both?t.pos!=="bench"||t.n!==99:!!m[2]!==(t.pos==="bench")||!!m[3]!==!!t.hurt||(m[1]==="each"?99:+m[1])!==t.n)) return null;
  return {side:t.owner,pos:t.pos||"any",n:t.n,hurt:!!t.hurt}; }

/* ---- choose_cards (talia) -> {kind:"basicP"|"evolves"|"energyTypes", max} ---- */
const CH_TEXT={basicP:/^(a|an|up to \d+|any number of) Basic Pokémon$/i, evolves:/^evolves_from:this Pokémon$/i,
  energyTypes:/^(up to \d+ |any number of )?Basic Energy( cards?)? of different types$/i};
function chooseShape(q){
  const s=q.slots; if(q.zone!=="deck"||q.who!=="me"||q.out!=="sel"||(q.min||0)!==0||!only(s,["verb","what","from"])||!only(s.from,["zone","owner"])||s.from.zone!=="deck"||s.from.owner!=="self") return null;
  const w=s.what; if(!isObj(w)||!cnt(w.count)) return null; let kind=null;
  if(w.kind==="pokemon"&&w.stage==="Basic"&&only(w,["kind","stage","count","upto"])) kind="basicP";
  else if(w.kind==="pokemon"&&w.evolvesFrom==="this Pokémon"&&only(w,["kind","evolvesFrom","count","upto"])) kind="evolves";
  else if(w.kind==="energy"&&w.sub==="basic"&&w.differentTypes===true&&only(w,["kind","sub","differentTypes","count","upto"])) kind="energyTypes";
  return kind&&CH_TEXT[kind].test(String(q.filter))?{kind,max:w.count}:null; }

/* ---- attach -> {from:"sel"|"hand"|"discard", ptype, count, upto, self, bench, spread, filt} ---- */
const AT_WHAT=/^(a|an|up to \d+|any number of) Basic (\{[A-Z]\} )?Energy cards? from your (hand|discard pile)$/i;
const AT_TO=/^(self|this Pokémon|my_(any|bench):1|(your|1 of your) (Benched )?(\{[A-Z]\} |Future |Ancient |N's )?Pokémon( in any way you like)?)$/;
function attachShape(q){
  if(!only(q,["ref","to","what","slots"])) return null;
  const s=q.slots; if(!only(s,["verb","what","from","to"])||s.verb!=="attach"||typeof q.to!=="string"||!AT_TO.test(q.to)) return null;
  const t=s.to, w=s.what, o={self:false,bench:false,spread:false,filt:null,ptype:null,count:99,upto:true};
  if(!only(t,["zone","owner","ref","n","pos","how","filt"])||t.zone!=="mon"||t.owner!=="self") return null;
  if(t.ref!==undefined){ if(t.ref!=="this"||t.n!==undefined||t.how!==undefined||t.pos!==undefined||t.filt!==undefined) return null; o.self=true; }
  else if(t.how!==undefined){ if(t.how!=="spread"||t.n!==undefined) return null; o.spread=true; }
  else if(t.n!==1) return null;
  if(t.pos!==undefined){ if(t.pos!=="bench") return null; o.bench=true; }
  if(/Benched |my_bench/.test(q.to)!==o.bench) return null;
  if(t.filt!==undefined){ const f=t.filt; if(!only(f,["kind","ptype","tags","name"])||f.kind!=="pokemon") return null;
    if(f.ptype!==undefined&&!(Array.isArray(f.ptype)&&f.ptype.length&&f.ptype.every(x=>TL.test(x)))) return null;
    if(f.tags!==undefined&&!(Array.isArray(f.tags)&&f.tags.length&&f.tags.every(x=>x==="Future"||x==="Ancient"))) return null;
    if(f.name!==undefined&&f.name!=="N's") return null;
    o.filt=f; }
  if(!o.filt&&/\{[A-Z]\}|Future|Ancient|N's/.test(q.to)) return null;
  if(q.ref!==undefined){ if(q.ref!=="$sel"||s.from!==undefined||!only(w,["ref"])||w.ref!=="sel") return null; o.from="sel"; return o; }
  const m=String(q.what).match(AT_WHAT);
  if(!m||!only(s.from,["zone","owner"])||!["hand","discard"].includes(s.from.zone)||s.from.owner!=="self") return null;
  if(!only(w,["kind","sub","ptype","count","upto"])||w.kind!=="energy"||w.sub!=="basic"||!cnt(w.count)) return null;
  if((m[3].toLowerCase()==="hand")!==(s.from.zone==="hand")||!!m[2]!==!!w.ptype) return null;
  if(w.ptype!==undefined&&!(Array.isArray(w.ptype)&&w.ptype.length&&w.ptype.every(x=>TL.test(x)))) return null;
  o.from=s.from.zone; o.ptype=w.ptype||null; o.count=w.count; o.upto=!!w.upto; return o; }

/* ---- may ---- */
const MAY_TXT={draw:"dobrać karty",draw_until:"dobrać karty",heal:"uleczyć",attach:"przyłączyć Energię",choose_cards:"przeszukać talię",switch_self:"zamienić Aktywnego",
  switch_gust:"wyciągnąć Pokémona rywala",discard_energy:"odrzucić Energię",damage_plus:"zadać więcej obrażeń"};
const GOOD=new Set(["draw","draw_until","heal","attach","choose_cards","move_card","shuffle_deck","did","damage_plus"]);
const flatIt=L=>(L||[]).flatMap(it=>[it.n,...flatIt(it.then),...flatIt(it.else)]);
/* bot: false = odmawia; true = decyzję (także koszt za premię obrażeń) podejmuje dotychczasowy botMay */
function mayAllowed(it){ const ns=flatIt(it.then); if(ns.some(n=>n.op==="damage_plus")) return true;
  return ns.length>0&&ns.every(n=>GOOD.has(n.op))&&ns.every(n=>n.op!=="move_card"||((n.params||{}).to!=="discard"&&ns.some(x=>x.op==="choose_cards"))); }
function mayPromptOf(eff,n){ const next={}; for(const e of eff.edges) if(e.from===n.id&&e.out==="then") next.id=e.to;
  const t=eff.nodes.find(x=>x.id===next.id), what=t&&MAY_TXT[t.op];
  return `${eff.name||"Efekt"}: ${what?what+"?":"zrobić to?"}`; }

/* ---- przepisanie efektu; accepts(n) = czy dotychczasowy walidator bloku przyjmuje węzeł. null = nic nowego ---- */
function rewrite(eff,accepts){
  if(!eff||!Array.isArray(eff.nodes)||!Array.isArray(eff.edges)) return null;
  let hit=false, mi=9000;
  const nodes=eff.nodes.map(n=>{ if(!n||n.loose||(n.st&&n.st!=="ok")) return n; const q=n.params||{};
    const put=(op,params)=>{ hit=true; return Object.assign({},n,{op,params}); };
    if(n.cat==="if") return n.op==="may"&&q.src===undefined&&only(q,["prompt"])&&eff.edges.some(e=>e.from===n.id&&e.out==="then")?put("may",{src:"v2",i:mi++,fa:1,prompt:mayPromptOf(eff,n)}):n;
    if(n.cat!=="effect"&&n.cat!=="pick") return n;
    if(n.op==="attach"){ const fa=attachShape(q); return !fa?n:fa.from==="sel"?put("move_card",{ref:"$sel",to:"attach",fa}):put("attach",{fa}); }
    if(n.op==="damage_to"&&!accepts(n,eff)){ const fa=damageShape(q); return fa?put("damage_to",{n:q.n,target:"fa",fa}):n; }
    if(n.op==="choose_cards"&&!accepts(n,eff)){ const fa=chooseShape(q); return fa?put("choose_cards",{who:"me",zone:"deck",filter:"fa:"+fa.kind,min:0,max:fa.max,out:"sel",fa}):n; }
    return n; });
  return hit?Object.assign({},eff,{nodes}):null; }
function wrapCompile(prev,accepts){ return function(c,eff,src){
  const r=prev(c,eff,src); if(r.ok||API.off) return r;
  const e2=rewrite(eff,accepts); if(!e2) return r;
  const r2=prev(c,e2,src); return r2.ok?r2:r; }; }

/* ---- silnik ----
   env = {all(p), benchRoom(p), isBasic(c), ask(p,title,opts,min,max,then), log(s), esc(s), nm(c), symt{litera->typ}, provOn(card,pokemonCard), canAttach(p,f), afterHand(p,f),
          need(f)->[brakujące typy], potential(f), cVal(p,c), wanted(p), hp(f), ko(p,o,f), benchSafe(o,d), dmgActive(ctx,n,d), tagOk(c,tag), shuffle(a)} */
function makeRuntime(env){
  const kw=k=>k===1?"kartę":(k%10>=2&&k%10<=4&&(k<10||k>20)?"karty":"kart");
  const isEnergy=c=>!!c&&c.c==="E"&&!!c.basicE;
  const fits=(c,f)=>!(typeof c._owner==="string"&&c._owner&&!f.c.n.startsWith(c._owner+" "));
  const typeOk=(c,L)=>!L||L.some(x=>env.symt[x]===c._etype);

  function targets(ctx,a){ const p=ctx.p, f=a.filt;
    const L=a.self?(env.all(p).includes(ctx.f)?[ctx.f]:[]):a.bench?p.bench.filter(Boolean):env.all(p);
    return L.filter(g=>env.canAttach(p,g)&&(!f||((!f.ptype||f.ptype.some(x=>(g.c.t||[]).includes(env.symt[x])))&&(!f.tags||f.tags.some(t=>env.tagOk(g.c,t)))&&(!f.name||String(g.c.n).startsWith(f.name+" "))))); }
  const score=(g,c)=>(env.need(g).includes(c._etype)?2000:env.need(g).length?1000:0)+env.potential(g);
  const best=(L,c)=>L.slice().sort((x,y)=>score(y,c)-score(x,c))[0];
  const put=(p,c,f,from)=>{ f.att.push(c); f.e.push(...env.provOn(c,f.c)); env.log(`… ${env.nm(c)} → ${env.nm(f.c)}.`); if(from==="hand") env.afterHand(p,f); };

  /* wspólna końcówka attach: karty już wybrane, leżą w `zone` */
  function place(ctx,a,cards,zone,done){ const p=ctx.p;
    const one=(c,f)=>{ const i=zone.lastIndexOf(c); if(i<0) return; zone.splice(i,1); put(p,c,f,a.from); };
    const tg=c=>targets(ctx,a).filter(g=>fits(c,g));
    if(a.spread){ let i=0; const step=()=>{ if(i>=cards.length) return done(); const c=cards[i++], L=tg(c); if(!L.length) return step();
        if(!ctx.hum||L.length===1){ one(c,best(L,c)); return step(); }
        return env.ask(p,`${ctx.name}: do którego Pokémona ${env.nm(c)}? (${i}/${cards.length})`,L.map(f=>({f,c:f.c})),1,1,sel=>{ one(c,sel[0].f); step(); }); };
      return step(); }
    const L=targets(ctx,a).filter(g=>cards.some(c=>fits(c,g))); if(!L.length||!cards.length) return done();
    const go=f=>{ for(const c of cards) if(fits(c,f)) one(c,f); return done(); };
    if(!ctx.hum||L.length===1) return go(best(L,cards[0]));
    return env.ask(p,`${ctx.name}: do którego Pokémona przyłączyć Energię?`,L.map(f=>({f,c:f.c})),1,1,sel=>go(sel[0].f)); }

  function attachSel(ctx,q,nx){ const p=ctx.p, a=q.fa, cards=(ctx.sel||[]).filter(c=>c&&c.c==="E"&&p.deck.includes(c));   /* „an Energy card” = także specjalna */
    const done=()=>{ ctx.sel=[]; ctx.noOpts=0; return nx(); };
    if(!cards.length){ env.log(`… ${env.esc(p.name)}: nie ma Energii do przyłączenia.`); return done(); }
    if(!targets(ctx,a).length){ env.log(`… ${env.esc(p.name)}: brak Pokémona, do którego można przyłączyć Energię.`); return done(); }
    return place(ctx,a,cards,p.deck,done); }

  function attach(ctx,q,nx){ const p=ctx.p, a=q.fa, zone=a.from==="hand"?p.hand:p.discard, zn=a.from==="hand"?"na ręce":"w stosie kart odrzuconych";
    const tg=targets(ctx,a), src=zone.filter(c=>isEnergy(c)&&typeOk(c,a.ptype)&&tg.some(g=>fits(c,g)));
    if(!tg.length){ env.log(`… ${env.esc(p.name)}: brak Pokémona, do którego można przyłączyć Energię.`); return nx(); }
    if(!src.length){ env.log(`… ${env.esc(p.name)}: brak pasującej Energii ${zn}.`); return nx(); }
    const k=Math.min(a.count,src.length), go=cards=>place(ctx,a,cards,zone,nx);
    if(!a.upto&&src.length<=k) return go(src);
    if(!ctx.hum){ const want=tg.flatMap(g=>env.need(g)), r=c=>want.includes(c._etype)?0:1; return go(src.slice().sort((x,y)=>r(x)-r(y)).slice(0,k)); }
    return env.ask(p,`${ctx.name}: wybierz ${a.upto?"do ":""}${k} ${kw(k)} Energii`,src.map(c=>({c})),a.upto?0:k,k,sel=>go(sel.map(s=>s.c))); }

  const PRED={ basicP:()=>x=>x.c==="P"&&x.stage==="Basic", evolves:ctx=>x=>x.c==="P"&&!!ctx.f&&x.ev===ctx.f.c.n, energyTypes:()=>isEnergy };
  function botPick(ctx,cards,max,dif){ const p=ctx.p, w=env.wanted(p), rank=c=>{ const i=w.indexOf(c.n); return i<0?99:i; };
    const srt=cards.slice().sort((x,y)=>rank(x)-rank(y)||env.cVal(p,y)-env.cVal(p,x)), out=[], seen=new Set();
    for(const c of srt){ if(out.length>=max) break; if(dif){ if(seen.has(c._etype)) continue; seen.add(c._etype); } out.push(c); }
    return out; }
  /* dest = cel późniejszego move_card (hand/bench/attach/…) */
  function choose(ctx,q,dest,nx){ const p=ctx.p, kind=q.fa.kind, dif=kind==="energyTypes", ok=PRED[kind](ctx);
    const cards=p.deck.filter(x=>x&&ok(x)&&(dest!=="bench"||env.isBasic(x))); let max=Math.min(q.max,cards.length);
    if(dest==="bench") max=Math.max(0,Math.min(max,env.benchRoom(p)));
    if(dif) max=Math.min(max,new Set(cards.map(c=>c._etype)).size);
    ctx.sel=[];
    if(!cards.length){ env.log("W talii nie ma pasujących kart."); ctx.noOpts=1; return nx(); }
    if(!ctx.hum){ ctx.sel=botPick(ctx,cards,max,dif); return nx(); }
    if(!dif) return env.ask(p,`${ctx.name}: wybierz do ${max} ${max===1?"karty":"kart"} z talii`,cards.map(c=>({c})),0,max,sel=>{ ctx.sel=sel.map(s=>s.c); nx(); });
    const got=[], step=()=>{ const L=[], seen=new Set(got.map(c=>c._etype)); for(const c of cards) if(!seen.has(c._etype)){ seen.add(c._etype); L.push(c); }
      if(got.length>=max||!L.length){ ctx.sel=got; return nx(); }
      return env.ask(p,`${ctx.name}: wybierz Energię innego typu (${got.length}/${max})`,L.map(c=>({c})),0,1,sel=>{ if(!sel.length){ ctx.sel=got; return nx(); } got.push(sel[0].c); step(); }); };
    return step(); }
  /* bot + wyszukiwanie pod attach ze zwykłym filtrem basicE[:X]: botWybor uznaje Energię za bezwartościową, więc wybieramy sami */
  function chooseEnergyBot(ctx,q,nx){ const m=String(q.filter).match(/^(?:basicE(?::([A-Z]))?|energy)$/); if(!m) return false;
    const any=q.filter==="energy", cards=ctx.p.deck.filter(x=>(any?x&&x.c==="E":isEnergy(x))&&(!m[1]||x._etype===env.symt[m[1]])), want=env.all(ctx.p).flatMap(g=>env.need(g)), r=c=>want.includes(c._etype)?0:1;
    ctx.sel=cards.slice().sort((x,y)=>r(x)-r(y)).slice(0,q.max); if(!ctx.sel.length) ctx.noOpts=1; nx(); return true; }

  function damage(ctx,q,nx){ const {p,o}=ctx, a=q.fa, n=q.n;
    const pool=X=>(a.pos==="bench"?X.bench.slice():env.all(X)).filter(d=>d&&(!a.hurt||d.dmg>0));
    const safe=(X,d)=>d!==X.act&&(X===o?env.benchSafe(o,d):!!d.c.tera);
    const hit=(X,d)=>{ if(safe(X,d)){ env.log(`… ${env.nm(d.c)} na Ławce jest chroniony – nie dostaje obrażeń.`); return; }
      const x=X===o&&d===o.act?env.dmgActive(ctx,n,d):n; d.dmg+=x; env.log(`… ${env.nm(d.c)} dostaje ${x}.`); };
    const fin=()=>{ if(a.side!=="opp") for(const d of p.bench.slice()) if(d.dmg>=env.hp(d)) env.ko(o,p,d); return nx(); };
    if(a.side==="both"){ for(const X of [o,p]) for(const d of pool(X)) hit(X,d); return fin(); }
    const X=a.side==="my"?p:o; let L=pool(X); const open=L.filter(d=>!safe(X,d)); if(a.n<99&&open.length) L=open;
    if(!L.length){ env.log(`… ${ctx.name}: brak celu.`); return nx(); }
    if(L.length<=a.n){ for(const d of L) hit(X,d); return fin(); }
    if(ctx.hum) return env.ask(p,`${ctx.name}: wybierz ${a.n===1?"Pokémona":a.n+" Pokémony"} (${n} obrażeń)`,L.map(d=>({f:d,c:d.c})),a.n,a.n,sel=>{ for(const s of sel) hit(X,s.f); fin(); });
    const ko=d=>d.dmg+n>=env.hp(d), sc=X===o?d=>(ko(d)?1000*(d.c._prizes||1):0)+env.potential(d)+d.dmg:d=>-((ko(d)?1e5*(d.c._prizes||1):0)+env.potential(d));
    for(const d of L.slice().sort((x,y)=>sc(y)-sc(x)).slice(0,a.n)) hit(X,d);
    return fin(); }

  return {targets,attach,attachSel,choose,chooseEnergyBot,damage}; }

const API={off:false,damageShape,chooseShape,attachShape,mayAllowed,rewrite,wrapCompile,makeRuntime};
root.CFFA=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

{ const dt0=FX_OPS.damage_to, ch0=FX_OPS.choose_cards, mv0=FX_OPS.move_card;
  FX_OPS.damage_to=(n,k)=>n.params.fa?k==="attack":dt0(n,k);
  FX_OPS.choose_cards=n=>n.params.fa?true:ch0(n);
  FX_OPS.move_card=n=>n.params.fa?n.params.ref==="$sel"&&n.params.to==="attach":mv0(n);
  FX_OPS.attach=n=>!!(n.params&&n.params.fa);
  fxCompile=CFFA.wrapCompile(fxCompile,(n,eff)=>(n.op==="damage_to"?dt0:ch0)(n,eff.kind==="attack"?"attack":"trainer")); }
/* flow-cf11-fa-end */
