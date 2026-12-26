/* flow-cf11-fd-start */
/* CardFlow 1.1g – Fala D: rozszerzenia parametrów discard_energy, heal, move_card oraz łatwe warianty next_turn_effect (bez zmian w 09c).
   Uruchamia się wyłącznie jako fallback, gdy dotychczasowy kompilator (razem z Falą A/B/C) odrzuci efekt. */
(function(root){
"use strict";
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const only=(o,ks)=>isObj(o)&&Object.keys(o).every(k=>o[k]===undefined||ks.includes(k));
const pos=v=>Number.isInteger(v)&&v>=1;
const TY={G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless"};
const SUBS=new Set(["Item","Supporter","Tool","Stadium"]);

/* ---- pomocnicze: typ Energii i filtr kart ---- */
function parseEType(raw,slotWhat){
  if(isObj(slotWhat)&&slotWhat.kind==="energy"){
    const sub=slotWhat.sub==="basic"?"basic":slotWhat.sub==="special"?"special":"any";
    const pt=Array.isArray(slotWhat.ptype)&&slotWhat.ptype.length===1&&TY[slotWhat.ptype[0]]?slotWhat.ptype[0]:null;
    if(slotWhat.ptype&&!pt) return null;
    return {sub,pt}; }
  if(raw==null||raw==="any") return {sub:"any",pt:null};
  if(raw==="Special") return {sub:"special",pt:null};
  if(raw==="Basic") return {sub:"basic",pt:null};
  let m;
  if((m=String(raw).match(/^\{([A-Z])\}$/))&&TY[m[1]]) return {sub:"any",pt:m[1]};
  if((m=String(raw).match(/^Basic \{([A-Z])\}$/))&&TY[m[1]]) return {sub:"basic",pt:m[1]};
  return null; }

function parseMonFilt(filt){
  if(!filt) return null;
  if(!isObj(filt)||filt.kind!=="pokemon") return false;
  if(!only(filt,["kind","ptype","tags","stage"])) return false;
  const out={};
  if(filt.ptype!==undefined){
    if(!Array.isArray(filt.ptype)||filt.ptype.length!==1||!TY[filt.ptype[0]]) return false;
    out.pt=filt.ptype[0]; }
  if(filt.tags!==undefined){
    if(!Array.isArray(filt.tags)||!filt.tags.length||!filt.tags.every(t=>t==="ex"||t==="Mega"||t==="Future"||t==="Ancient")) return false;
    out.tags=filt.tags.slice(); }
  if(filt.stage!==undefined){
    if(filt.stage!=="Basic"&&filt.stage!=="Evolution") return false;
    out.stage=filt.stage; }
  return out; }

/* ---- 1. discard_energy (rozszerzone parametry) ---- */
function discEShape(q,kind){
  if(!isObj(q)||!(kind==="attack"||kind==="trainer")) return null;
  const n=q.n; if(!(pos(n)||n===99)) return null;
  const sl=isObj(q.slots)?q.slots:null;
  const et=parseEType(q.type,sl&&sl.what); if(!et) return null;
  /* wariant złożony: odrzuć Energię z tego Pokémona i zadaj N obrażeń 1 Pokémonowi rywala */
  if(kind==="attack"&&sl&&sl.verb==="discard"&&isObj(sl.from)&&sl.from.zone==="mon"&&sl.from.owner==="self"&&sl.from.ref==="this"&&isObj(sl.then)){
    const th=sl.then, tg=th.target;
    if(th.verb==="damage"&&pos(th.n)&&isObj(tg)&&tg.zone==="mon"&&tg.owner==="opp"&&tg.n===1&&(!tg.pos||tg.pos==="bench"||tg.pos==="active")){
      const mf=parseMonFilt(tg.filt); if(mf===false) return null;
      return {from:"self",n,et,then:{k:"dmg",n:th.n,pos:tg.pos||"any",mf}}; }
    return null; }
  /* wariant złożony (loose): odrzuć wszystkie Energie z tego Pokémona i połóż N znaczników obrażeń na 1 Pokémonie rywala */
  if(kind==="attack"&&typeof q.from==="string"){
    let m;
    if((m=q.from.match(/^this Pokémon and place (\d+) damage counters on (\d+) of your opponent's (Benched )?Pokémon$/))&&+m[2]===1){
      return {from:"self",n,et,then:{k:"cnt",n:+m[1],pos:m[3]?"bench":"any",mf:null}}; }
    if((m=q.from.match(/^this Pokémon, and this attack does (\d+) damage to (\d+) of your opponent's (Benched )?Pokémon( ex)?$/))&&+m[2]===1){
      return {from:"self",n,et,then:{k:"dmg",n:+m[1],pos:m[3]?"bench":"any",mf:m[4]?{tags:["ex"]}:null}}; } }
  if(q.from==="opp_active") return {from:"opp_active",n,et};
  if(q.from==="opp_any:1") return {from:"opp_any",n,et};
  if(q.from==="self"&&kind==="attack") return {from:"self",n,et};
  if(sl&&sl.verb==="discard"&&isObj(sl.from)&&sl.from.zone==="mon"&&sl.from.owner==="opp"&&sl.from.pos==="active"){
    const mf=parseMonFilt(sl.from.filt); if(mf===false) return null;
    return {from:"opp_active",n,et,mf}; }
  return null; }

/* ---- 2. heal (rozszerzone parametry) ---- */
function healShape(q,kind){
  if(!isObj(q)||!(kind==="attack"||kind==="trainer")) return null;
  const n=q.n; if(!(pos(n)||n===99)) return null;
  const sl=isObj(q.slots)?q.slots:null, tg=sl&&isObj(sl.target)?sl.target:null;
  if(q.target==="my_active") return {n,who:"self",pos:"active",all:false,mf:null,hpLe:0};
  if(q.target==="my_any:1") return {n,who:"self",pos:"any",all:false,mf:null,hpLe:0};
  if(q.target==="my_bench:1") return {n,who:"self",pos:"bench",all:false,mf:null,hpLe:0};
  if(q.target==="my_all") return {n,who:"self",pos:"any",all:true,mf:null,hpLe:0};
  if(q.target==="my_bench:all") return {n,who:"self",pos:"bench",all:true,mf:null,hpLe:0};
  if(sl&&sl.verb==="heal"&&tg&&tg.zone==="mon"&&(tg.owner==="self"||tg.owner==="both")){
    if(!only(tg,["zone","owner","pos","n","filt","hpLeRemaining","ref"])) return null;
    const mf=parseMonFilt(tg.filt); if(mf===false) return null;
    const hpLe=tg.hpLeRemaining!==undefined?tg.hpLeRemaining:0;
    if(hpLe!==0&&!pos(hpLe)) return null;
    if(tg.owner==="both"){
      if(tg.n!==99||tg.pos||hpLe) return null;
      return {n,who:"both",pos:"any",all:true,mf,hpLe:0}; }
    if(tg.ref==="this") return kind==="attack"?{n,who:"self",pos:"this",all:false,mf:null,hpLe:0}:null;
    const isAll=tg.n===99;
    if(!isAll&&tg.n!==undefined&&tg.n!==1) return null;
    const posM=tg.pos==="active"?"active":tg.pos==="bench"?"bench":"any";
    return {n,who:"self",pos:posM,all:isAll,mf,hpLe}; }
  return null; }

/* ---- 3. move_card (rozszerzone parametry) ---- */
function cardFiltOf(w){
  if(!isObj(w)) return null;
  if(w.kind==="pokemon"){
    const mf=parseMonFilt(w); if(mf===false) return null;
    return {kind:"P",pt:mf&&mf.pt||null,tags:mf&&mf.tags||null,stage:mf&&mf.stage||null}; }
  if(w.kind==="trainer"){
    if(w.sub&&!SUBS.has(w.sub)) return null;
    return {kind:"T",sub:w.sub||null}; }
  if(w.kind==="energy"){
    const et=parseEType(null,w); if(!et) return null;
    return {kind:"E",sub:et.sub,pt:et.pt}; }
  if(w.kind==="multi"&&w.mode==="combination"&&Array.isArray(w.list)&&w.list.length>=2){
    const L=w.list.map(cardFiltOf); if(L.some(x=>!x)) return null;
    return {kind:"anyOf",list:L}; }
  return null; }

function moveShape(q,kind){
  if(!isObj(q)||!(kind==="attack"||kind==="trainer")) return null;
  const sl=isObj(q.slots)?q.slots:null; if(!sl||sl.verb!=="move"||!isObj(sl.what)||!isObj(sl.to)) return null;
  const w=sl.what, fr=sl.from, to=sl.to;
  /* A: this Pokémon and all attached cards -> hand */
  if(kind==="attack"&&w.kind==="pokemon"&&w.ref==="this"&&w.withAttached===true&&to.zone==="hand"&&to.owner==="self"&&!fr)
    return {k:"selfHand"};
  /* B: Energy attached to this Pokémon -> hand */
  if(kind==="attack"&&w.kind==="energy"&&isObj(w.attachedTo)&&w.attachedTo.zone==="mon"&&w.attachedTo.owner==="self"&&w.attachedTo.ref==="this"&&to.zone==="hand"&&to.owner==="self"){
    const et=parseEType(null,w), n=w.count; if(!et||!(pos(n)||n===99)) return null;
    return {k:"selfEHand",n,et}; }
  /* C: Energy from mon -> mon (self->bench, my->other, my_bench->active, opp->opp_other) */
  if(w.kind==="energy"&&isObj(fr)&&fr.zone==="mon"&&to.zone==="mon"&&fr.owner===to.owner&&(fr.owner==="self"||fr.owner==="opp")){
    const et=parseEType(null,w), n=w.count; if(!et||!(pos(n)||n===99)) return null;
    const upto=!!w.upto;
    if(fr.owner==="self"){
      if(kind==="attack"&&fr.ref==="this"&&to.pos==="bench"&&to.n===1) return {k:"eMove",who:"self",fromPos:"this",toPos:"bench",n,upto,et,other:true};
      if(fr.pos==="bench"&&to.pos==="active") return {k:"eMove",who:"self",fromPos:"bench",toPos:"active",n,upto,et,other:true};
      if(!fr.pos&&fr.n===1&&to.other===true&&to.n===1) return {k:"eMove",who:"self",fromPos:"any",toPos:"any",n,upto,et,other:true}; }
    if(fr.owner==="opp"&&kind==="attack"&&!fr.pos&&fr.n===1&&to.other===true&&to.n===1)
      return {k:"eMove",who:"opp",fromPos:"any",toPos:"any",n,upto,et,other:true}; }
  /* D: Discard pile -> hand | deck (shuffle) */
  if(isObj(fr)&&fr.zone==="discard"&&fr.owner==="self"&&(to.zone==="hand"||to.zone==="deck")&&to.owner==="self"){
    const cf=cardFiltOf(w), n=w.count; if(!cf||!pos(n)) return null;
    return {k:"fromDisc",to:to.zone,shuf:to.zone==="deck"||!!q.shuffle,n,upto:!!w.upto,cf}; }
  return null; }

/* ---- 4. next_turn_effect (warianty z istniejącymi polami 09c) ---- */
function nextShape(q,kind){
  if(!isObj(q)||!only(q,["turn","text","slots"])||typeof q.text!=="string") return null;
  const t=q.text; let m;
  if(q.turn==="my_next"&&kind==="attack"&&q.slots===undefined){
    if((m=t.match(/^the Defending Pokémon takes (\d+) more damage from attacks$/))) return {k:"scrDef",n:+m[1]};
    if(t==="this Pokémon can't retreat") return {k:"selfNoRet"};
    if(t==="your Pokémon can't attack") return {k:"restP"}; }
  if(q.turn==="opp_next"&&q.slots===undefined){
    if(kind==="attack"&&(m=t.match(/^this Pokémon takes (\d+) more damage from attacks$/))) return {k:"scrSelf",n:+m[1]};
    if(kind==="attack"&&t==="they can't play any Pokémon from their hand to evolve their Pokémon") return {k:"noEvo"};
    if(kind==="attack"&&t==="prevent all damage from attacks done to this Pokémon") return {k:"shieldAll"};
    if(kind==="trainer"&&(m=t.match(/^all of your Pokémon take (\d+) less damage from attacks from your opponent's Pokémon$/))) return {k:"ironD",n:+m[1],pt:null};
    if(kind==="trainer"&&(m=t.match(/^all of your \{([A-Z])\} Pokémon take (\d+) less damage from attacks from your opponent's Pokémon$/))&&TY[m[1]]) return {k:"ironD",n:+m[2],pt:m[1]}; }
  return null; }

/* ---- przepisanie grafu efektu (fallback) ---- */
function rewrite(eff){
  if(!eff||!(eff.kind==="attack"||eff.kind==="trainer")||!Array.isArray(eff.nodes)||!Array.isArray(eff.edges)) return null;
  let hit=false;
  const nodes=eff.nodes.map(n=>{
    if(!n||n.cat!=="effect"||(n.st&&n.st!=="ok")) return n;
    const q=n.params||{};
    if(n.op==="discard_energy"){ const fd=discEShape(q,eff.kind); if(fd){ hit=true; return {id:n.id,cat:"effect",op:"fd_disce",params:{fd},st:"ok",x:n.x,y:n.y}; } }
    if(n.op==="heal"){ const fd=healShape(q,eff.kind); if(fd){ hit=true; return {id:n.id,cat:"effect",op:"fd_heal",params:{fd},st:"ok",x:n.x,y:n.y}; } }
    if(n.op==="move_card"){ const fd=moveShape(q,eff.kind); if(fd){ hit=true; return {id:n.id,cat:"effect",op:"fd_move",params:{fd},st:"ok",x:n.x,y:n.y}; } }
    if(n.op==="next_turn_effect"){ const fd=nextShape(q,eff.kind); if(fd){ hit=true; return {id:n.id,cat:"effect",op:"fd_next",params:{fd},st:"ok",x:n.x,y:n.y}; } }
    return n; });
  return hit?Object.assign({},eff,{nodes}):null; }

function wrapCompile(prev){ return function(c,eff,src){
  const r=prev(c,eff,src);
  if(r.ok||API.off||!eff||eff.requires||(eff.restrictions||[]).length) return r;
  const e2=rewrite(eff); if(!e2) return r;
  const r2=prev(c,e2,src); return r2.ok?r2:r; }; }

/* ---- runtime (bez DOM) ---- */
function makeRuntime(env){
  const eMatch=(c,et)=>{ if(!c||c.c!=="E") return false; if(et.sub==="basic"&&!c.basicE) return false; if(et.sub==="special"&&c.basicE) return false; if(et.pt&&!(env.provOn(c,null)||[]).includes(env.symt[et.pt])&&c._etype!==env.symt[et.pt]) return false; return true; };
  const monMatch=(f,mf)=>{ if(!f||!mf) return true; if(mf.pt&&!(f.c.t||[]).includes(env.symt[mf.pt])) return false; if(mf.stage==="Basic"&&f.c.stage!=="Basic") return false; if(mf.stage==="Evolution"&&(!f.c.stage||f.c.stage==="Basic")) return false;
    if(mf.tags) for(const tg of mf.tags){ if(tg==="ex"&&!(f.c.ex||f.c.mega)) return false; if(tg==="Mega"&&!(f.c.mega||/^Mega /.test(f.c.n))) return false; if((tg==="Future"||tg==="Ancient")&&!env.tagOk(f.c,tg)) return false; } return true; };
  const cardMatch=(c,cf)=>{ if(!c||!cf) return false; if(cf.kind==="anyOf") return cf.list.some(x=>cardMatch(c,x));
    if(cf.kind==="P"){ if(c.c!=="P") return false; if(cf.pt&&!(c.t||[]).includes(env.symt[cf.pt])) return false; if(cf.stage==="Basic"&&c.stage!=="Basic") return false; if(cf.stage==="Evolution"&&(!c.stage||c.stage==="Basic")) return false;
      if(cf.tags) for(const tg of cf.tags){ if(tg==="ex"&&!(c.ex||c.mega)) return false; if(tg==="Mega"&&!(c.mega||/^Mega /.test(c.n))) return false; if((tg==="Future"||tg==="Ancient")&&!env.tagOk(c,tg)) return false; } return true; }
    if(cf.kind==="T") return c.c==="T"&&(!cf.sub||c.s===cf.sub);
    if(cf.kind==="E") return eMatch(c,cf);
    return false; };

  function pickMon(ctx,p,L,title,preferFn,then){
    if(!L.length) return then(null);
    if(L.length===1) return then(L[0]);
    if(ctx.hum) return env.ask(p,title,L.map(f=>({f,c:f.c})),1,1,s=>then(s[0].f));
    return then(L.slice().sort((a,b)=>preferFn(b)-preferFn(a))[0]); }

  function pickEnergies(ctx,p,f,E,n,title,then){
    if(!E.length) return then([]);
    if(n===99||E.length<=n) return then(E.slice());
    if(ctx.hum) return env.ask(p,title,E.map(c=>({c})),n,n,s=>then(s.map(x=>x.c)));
    const sorted=E.slice().sort((a,b)=>(!b.basicE?1:0)-(!a.basicE?1:0));
    return then(sorted.slice(0,n)); }

  function disce(ctx,q,nx){
    const fd=q.fd, p=ctx.p, o=ctx.o;
    const afterSelf=()=>{
      if(!fd.then) return nx();
      const th=fd.then, pool=(th.pos==="bench"?o.bench:th.pos==="active"?(o.act?[o.act]:[]):env.all(o)).filter(d=>monMatch(d,th.mf));
      if(!pool.length) return nx();
      return pickMon(ctx,p,pool,`${ctx.name}: wybierz Pokémona rywala`,d=>{ const rem=env.hp(d)-d.dmg, amt=th.k==="cnt"?th.n*10:th.n; return (amt>=rem?1000+(d.c._prizes||1)*100:0)+amt-rem/10; },d=>{
        if(!d) return nx();
        if(th.k==="cnt"){
          if(env.cntGate&&env.cntGate(ctx,d)) return nx();
          d.dmg+=th.n*10; env.log(`… ${env.nm(d.c)} dostaje ${th.n} znaczników obrażeń.`);
          if(d.dmg>=env.hp(d)) env.ko(p,o,d);
          return nx(); }
        if(d!==o.act&&env.benchSafe(o,d)){ env.log(`… ${env.nm(d.c)} jest chroniony na Ławce.`); return nx(); }
        const dmg=d===o.act?env.dmgActive(ctx,th.n,d):th.n;
        d.dmg+=dmg; env.log(`… ${env.nm(d.c)} otrzymuje ${dmg} obrażeń.`);
        if(d.dmg>=env.hp(d)) env.ko(p,o,d);
        return nx(); }); };
    if(fd.from==="self"){
      const f=ctx.f; if(!f||!env.all(p).includes(f)) return afterSelf();
      const E=f.att.filter(c=>eMatch(c,fd.et));
      return pickEnergies(ctx,p,f,E,fd.n,`${ctx.name}: wybierz Energię do odrzucenia`,L=>{ for(const c of L) env.offE(p,f,c); return afterSelf(); }); }
    const targets=fd.from==="opp_active"?(o.act&&monMatch(o.act,fd.mf)?[o.act]:[]):env.all(o).filter(d=>d.att.some(c=>eMatch(c,fd.et)));
    const valid=targets.filter(d=>(ctx.kind!=="attack"||!env.rocky(d))&&d.att.some(c=>eMatch(c,fd.et)));
    if(!valid.length) return nx();
    return pickMon(ctx,p,valid,`${ctx.name}: z którego Pokémona rywala odrzucić Energię?`,d=>(d===o.act?20:0)+d.att.length*5+(d.c.ex||d.c.mega?10:0),d=>{
      if(!d) return nx();
      const E=d.att.filter(c=>eMatch(c,fd.et));
      return pickEnergies(ctx,p,d,E,fd.n,`${ctx.name}: którą Energię odrzucić z ${d.c.n}?`,L=>{ for(const c of L) env.offE(o,d,c); return nx(); }); }); }

  function heal(ctx,q,nx){
    const fd=q.fd, p=ctx.p, o=ctx.o;
    const okF=f=>f&&f.dmg>0&&monMatch(f,fd.mf)&&(!fd.hpLe||(env.hp(f)-f.dmg)<=fd.hpLe);
    if(fd.all){
      const pool=fd.who==="both"?[...env.all(p).map(f=>[p,f]),...env.all(o).map(f=>[o,f])]:(fd.pos==="bench"?p.bench:env.all(p)).map(f=>[p,f]);
      for(const [pl,f] of pool) if(okF(f)) env.heal(pl,f,fd.n);
      return nx(); }
    if(fd.pos==="this"){ if(okF(ctx.f)) env.heal(p,ctx.f,fd.n); return nx(); }
    if(fd.pos==="active"){ if(okF(p.act)) env.heal(p,p.act,fd.n); return nx(); }
    const pool=(fd.pos==="bench"?p.bench:env.all(p)).filter(okF);
    if(!pool.length){ env.log("… żaden Pokémon nie spełnia warunku leczenia."); return nx(); }
    return pickMon(ctx,p,pool,`${ctx.name}: którego Pokémona wyleczyć?`,f=>(f===p.act?1000:0)+f.dmg,f=>{ if(f) env.heal(p,f,fd.n); return nx(); }); }

  function move(ctx,q,nx){
    const fd=q.fd, p=ctx.p, o=ctx.o;
    if(fd.k==="selfHand"){
      const f=ctx.f; if(!f||!env.all(p).includes(f)) return nx();
      const wasAct=f===p.act;
      if(wasAct) p.act=null; else p.bench.splice(p.bench.indexOf(f),1);
      p.hand.push(f.c,...(f.under||[]),...f.att,...(f.tool?[f.tool]:[]));
      env.log(`… ${env.nm(f.c)} i dołączone karty wracają na rękę.`);
      if(wasAct&&p.bench.length){
        if(ctx.hum) return env.ask(p,`${ctx.name}: który Pokémon wchodzi na Aktywny?`,p.bench.map(g=>({f:g,c:g.c})),1,1,s=>{ const g=s[0].f; p.bench.splice(p.bench.indexOf(g),1); p.act=g; env.log(`${env.esc(p.name)}: nowy Aktywny ${env.nm(g.c)}.`); return nx(); });
        env.promote(p,o); }
      return nx(); }
    if(fd.k==="selfEHand"){
      const f=ctx.f; if(!f||!env.all(p).includes(f)) return nx();
      const E=f.att.filter(c=>eMatch(c,fd.et));
      return pickEnergies(ctx,p,f,E,fd.n,`${ctx.name}: którą Energię wziąć na rękę?`,L=>{
        for(const c of L){ f.att.splice(f.att.indexOf(c),1); p.hand.push(c); }
        f.e=f.att.flatMap(x=>env.provOn(x,f.c));
        if(L.length) env.log(`… ${L.length} Energii z ${env.nm(f.c)} wraca na rękę.`);
        return nx(); }); }
    if(fd.k==="eMove"){
      const own=fd.who==="opp"?o:p;
      const srcs=(fd.fromPos==="this"?(ctx.f&&env.all(own).includes(ctx.f)?[ctx.f]:[]):fd.fromPos==="bench"?own.bench:env.all(own)).filter(f=>(fd.who!=="opp"||ctx.kind!=="attack"||!env.rocky(f))&&f.att.some(c=>eMatch(c,fd.et)));
      const dstsOf=src=>(fd.toPos==="active"?(own.act?[own.act]:[]):fd.toPos==="bench"?own.bench:env.all(own)).filter(d=>!fd.other||d!==src);
      const validSrc=srcs.filter(s=>dstsOf(s).length>0);
      if(!validSrc.length) return nx();
      const step=(left)=>{
        if(left<=0) return nx();
        const curSrc=srcs.filter(s=>s.att.some(c=>eMatch(c,fd.et))&&dstsOf(s).length>0);
        if(!curSrc.length) return nx();
        return pickMon(ctx,p,curSrc,`${ctx.name}: z którego Pokémona przenieść Energię?`,s=>(fd.who==="opp"?(s===o.act?20:0):s===p.act?-10:0)+s.att.length,src=>{
          if(!src) return nx();
          const E=src.att.filter(c=>eMatch(c,fd.et));
          const cnt=fd.n===99?E.length:1;
          return pickEnergies(ctx,p,src,E,cnt,`${ctx.name}: którą Energię przenieść z ${src.c.n}?`,L=>{
            if(!L.length) return nx();
            const dsts=dstsOf(src);
            return pickMon(ctx,p,dsts,`${ctx.name}: na którego Pokémona przenieść Energię?`,d=>fd.who==="opp"?(d===o.act?-20:0)-d.att.length:(d===p.act?20:0)+env.potential(d),dst=>{
              if(!dst) return nx();
              for(const c of L){ src.att.splice(src.att.indexOf(c),1); dst.att.push(c); }
              src.e=src.att.flatMap(x=>env.provOn(x,src.c)); dst.e=dst.att.flatMap(x=>env.provOn(x,dst.c));
              env.log(`… przeniesiono ${L.length} Energii z ${env.nm(src.c)} na ${env.nm(dst.c)}.`);
              return fd.n===99?nx():step(left-1); }); }); }); };
      return step(fd.n===99?1:fd.n); }
    if(fd.k==="fromDisc"){
      const pool=p.discard.filter(c=>cardMatch(c,fd.cf));
      if(!pool.length) return nx();
      const mn=fd.upto?0:Math.min(fd.n,pool.length), mx=Math.min(fd.n,pool.length);
      const go=L=>{
        for(const c of L){ const ix=p.discard.indexOf(c); if(ix>=0) p.discard.splice(ix,1); if(fd.to==="hand") p.hand.push(c); else p.deck.push(c); }
        if(fd.shuf&&L.length) env.shuffle(p.deck);
        if(L.length) env.log(`… ${L.length} ${L.length===1?"karta":"kart"} ze stosu odrzuconych → ${fd.to==="hand"?"ręka":"talia (tasowanie)"}.`);
        return nx(); };
      if(ctx.hum) return env.ask(p,`${ctx.name}: wybierz karty ze stosu odrzuconych`,pool.map(c=>({c})),mn,mx,s=>go(s.map(x=>x.c)));
      const best=pool.slice().sort((a,b)=>env.cVal(p,b)-env.cVal(p,a)).slice(0,mx);
      return go(best); }
    return nx(); }

  function next(ctx,q,nx){
    const fd=q.fd, p=ctx.p, o=ctx.o, f=ctx.f, T=env.T();
    if(fd.k==="scrDef"){ const d=o.act; if(d&&d.dmg<env.hp(d)&&!env.rocky(d)){ d.scr={T:T+2,n:fd.n}; env.log(`… w twojej następnej turze ${env.nm(d.c)} dostaje o ${fd.n} więcej obrażeń od ataków.`); } return nx(); }
    if(fd.k==="scrSelf"){ if(f&&p.act===f){ f.scr={T:T+1,n:fd.n}; env.log(`… w następnej turze rywala ${env.nm(f.c)} dostaje o ${fd.n} więcej obrażeń od ataków.`); } return nx(); }
    if(fd.k==="selfNoRet"){ if(f&&p.act===f){ f.trap={ret:T+2,T:-1,n:0}; env.log(`… w następnej turze ${env.nm(f.c)} nie może się wycofać.`); } return nx(); }
    if(fd.k==="restP"){ p.restP=T; env.log(`… w następnej turze twoje Pokémony nie mogą atakować.`); return nx(); }
    if(fd.k==="noEvo"){ o.noEvo=T+1; env.log(`… w następnej turze ${env.esc(o.name)} nie może ewoluować kartami z ręki.`); return nx(); }
    if(fd.k==="shieldAll"){ if(f&&p.act===f){ f.shield={a1:1,T:T+1,kind:"all",fxo:0}; env.log(`… ${env.nm(f.c)} jest chroniony przed obrażeniami w następnej turze rywala.`); } return nx(); }
    if(fd.k==="ironD"){ const ty=fd.pt?env.symt[fd.pt]:null; p.ironD={T:T+1,n:fd.n,ty}; env.log(`… w następnej turze rywala ${ty?"Pokémony "+ty:"wszystkie twoje Pokémony"} dostają o ${fd.n} mniej obrażeń.`); return nx(); }
    return nx(); }

  const OPS={fd_disce:disce,fd_heal:heal,fd_move:move,fd_next:next};
  return {OPS}; }

const API={off:false,discEShape,healShape,moveShape,nextShape,rewrite,wrapCompile,makeRuntime};
root.CFFD=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

{ FX_OPS.fd_disce=(n,k)=>k==="attack"||k==="trainer";
  FX_OPS.fd_heal=(n,k)=>k==="attack"||k==="trainer";
  FX_OPS.fd_move=(n,k)=>k==="attack"||k==="trainer";
  FX_OPS.fd_next=(n,k)=>k==="attack"||k==="trainer"; }
fxCompile=CFFD.wrapCompile(fxCompile);
/* flow-cf11-fd-end */
