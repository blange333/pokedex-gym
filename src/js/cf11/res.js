/* flow-cf11p2-core-start */
/* CardFlow 1.1g P2 – wyniki efektów: ctx.res, `if did` / `if may`, botMay, minimalne prize_mod i shuffle_into_deck (rdzeń; node i index.html).
   Część czysta (bez stanu gry): DID_SRC, checkDidMayNode (kompilator: did/may tylko z src:"v2"), checkRes (did: źródło wcześniej, op z DID_SRC, D nie wskazuje E).
   Część silnikowa: makeRuntime(env) -> {node, fxDid, fxMay, botMay, mayPrompt, askD, RES_OK, prizeMod, shuffleInto}; env składa silnik (makeGame) ze swoich zmiennych.
   Zasada (D3, decyzja P2-1): res[i].ok = realna zmiana stanu; brak wpisu = ok:false. Węzły bez params.i (stare flow) przechodzą bez zmian. */
(function(root){
"use strict";
const has=(o,k)=>o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k);
/* @if cf11 */
const DID_SRC=new Set(["draw","draw_until","choose_cards","move_card","discard_energy","discard_hand","mill","switch_self","switch_gust","damage","damage_plus","damage_per","counters","heal","status","shuffle_deck","prize_mod","shuffle_into_deck","may"]);
const FXD=new Set(["damage","damage_plus","damage_per","flip","once_per_turn","first_turn_ok","ignore_effects","attack_fails","x51d"]); /* cf11 ignore-fx */
/* @else */
const DID_SRC=new Set(["draw","draw_until","move_card","discard_energy","discard_hand","mill","switch_self","switch_gust","damage","damage_plus","damage_per","counters","heal","status","shuffle_deck","prize_mod","shuffle_into_deck","may"]);
const FXD=new Set(["damage","damage_plus","damage_per","flip","once_per_turn","first_turn_ok","ignore_effects"]); /* cf11 ignore-fx */
/* @endif */
const isD=it=>it.n.cat==="if"?[...(it.then||[]),...(it.else||[])].every(isD):FXD.has(it.n.op);

/* kompilator: did/may tylko z src:"v2" (U1) i z liczbowym i/ref; inaczej ten sam powód co dawniej ("warunek did"/"warunek may") */
function checkDidMayNode(n){ if(!n||n.cat!=="if"||(n.op!=="did"&&n.op!=="may")) return ""; const q=n.params||{};
  if(q.src!=="v2") return "warunek "+n.op;
  if(n.op==="did") return Number.isInteger(q.ref)&&(q.alt===undefined||(Array.isArray(q.alt)&&q.alt.every(Number.isInteger)))?"":"did: ref/alt nie są liczbami";
  return Number.isInteger(q.i)?"":"may: brak liczbowego i"; }

/* kontrola drzewa po kompilacji: did po źródle (kolejność przejścia then->else), źródło z DID_SRC, did w D nie wskazuje źródła z E */
function checkRes(tree){ const src=new Map(); let why="";
  const walk=(L,ph)=>{ for(const it of L||[]){ if(why) return; const n=it.n, q=n.params||{};
      if(n.cat==="if"&&n.op==="did"){ for(const k of [q.ref,...(q.alt||[])]){ const s=src.get(k);
          if(!s){ why="did przed źródłem ("+k+")"; return; }
          if(![...s.ops].some(o=>DID_SRC.has(o))){ why="did na "+[...s.ops].join("/"); return; }
          if(ph==="D"&&s.ph==="E"){ why="did w fazie obrażeń wskazuje efekt z fazy E ("+k+")"; return; } } }
      else if(Number.isInteger(q.i)){ let s=src.get(q.i); if(!s){ s={ops:new Set(),ph}; src.set(q.i,s); } s.ops.add(n.op); if(ph==="E") s.ph="E"; }
      if(it.then) walk(it.then,ph); if(it.else) walk(it.else,ph); } };
  for(const it of tree||[]){ walk([it],isD(it)?"D":"E"); if(why) break; }
  return why; }

/* ---- silnik ---- */
const HARM=new Set(["self_damage","discard_energy","discard_hand"]);
const isCostNode=n=>n.cat==="cost"||HARM.has(n.op)||(n.op==="shuffle_into_deck"&&(n.params||{}).tgt==="this")||(n.op==="lock"&&(n.params||{}).who==="self");
function eachNode(L,fn){ for(const it of L||[]){ fn(it.n,it); eachNode(it.then,fn); eachNode(it.else,fn); } }

function makeRuntime(env){
  const live=(f,p)=>!!f&&(p.act===f||(p.bench||[]).includes(f));
  const handN=p=>p.hand.filter(Boolean).length;
  const mons=(...ps)=>ps.flatMap(x=>[x.act,...(x.bench||[])]).filter(Boolean);
  const stSnap=t=>{ const s=(t&&t.st)||{}; return {sp:s.sp||null,poison:!!s.poison,burn:!!s.burn}; };
  /* RES_OK[op] = {pre(ctx,q,n)->migawka, post(ctx,q,s,n)->{ok,n}}; wołane tylko dla węzłów z liczbowym params.i */
  const RES_OK={
    draw:{pre:c=>handN(c.p),post:(c,q,s)=>{ const k=handN(c.p)-s; return {ok:k>0,n:Math.max(0,k)}; }},
    draw_until:{pre:c=>handN(c.p),post:(c,q,s)=>{ const k=handN(c.p)-s; return {ok:k>0,n:Math.max(0,k)}; }},
    choose_cards:{post:c=>{ const k=(c.sel||[]).length; return {ok:!c.noOpts&&k>0,n:c.noOpts?0:k}; }},
    move_card:{pre:c=>c.p.deck.length,post:(c,q,s)=>{ const k=s-c.p.deck.length; return {ok:k>0,n:Math.max(0,k)}; }},
    discard_energy:{pre:c=>c.f?c.f.att.length:0,post:(c,q,s)=>{ const k=s-(c.f?c.f.att.length:0); return {ok:k>0,n:Math.max(0,k)}; }},
    discard_hand:{pre:(c,q,n)=>({len:handN(c.p),skip:!!(c.costSkip&&!c.costUsed&&n.cat==="cost")}),
      post:(c,q,s)=>{ if(s.skip) return {ok:true,n:null}; const k=s.len-handN(c.p); return {ok:k>0,n:Math.max(0,k)}; }},
    mill:{pre:(c,q)=>(q.who==="opp"?c.o:c.p).discard.length,post:(c,q,s)=>{ const k=(q.who==="opp"?c.o:c.p).discard.length-s; return {ok:k>0,n:Math.max(0,k)}; }},
    switch_self:{pre:c=>c.p.act,post:(c,q,s)=>({ok:c.p.act!==s&&!!c.p.act,n:c.p.act!==s?1:0})},
    switch_gust:{pre:c=>c.o.act,post:(c,q,s)=>({ok:c.o.act!==s&&!!c.o.act,n:c.o.act!==s?1:0})},
    counters:{pre:c=>mons(c.p,c.o).reduce((a,f)=>a+f.dmg,0),post:(c,q,s)=>{ const k=mons(c.p,c.o).reduce((a,f)=>a+f.dmg,0)-s; return {ok:k>0,n:k>0?k/10:0}; }},
    heal:{pre:c=>c.f?c.f.dmg:0,post:(c,q,s)=>{ const k=s-(c.f?c.f.dmg:0); return {ok:k>0,n:Math.max(0,k)}; }},
    status:{pre:(c,q)=>{ const t=q.who==="opp"?c.o.act:c.f; return {t,s:stSnap(t)}; },
      post:(c,q,s)=>{ const a=stSnap(s.t), b=s.s, ch=!!s.t&&(a.sp!==b.sp||a.poison!==b.poison||a.burn!==b.burn); return {ok:ch,n:ch?1:0}; }},
    prize_mod:{pre:c=>c.p.taken,post:(c,q,s)=>{ const k=c.p.taken-s; return {ok:k>0,n:Math.max(0,k)}; }},
    shuffle_into_deck:{pre:(c,q)=>q.tgt==="this"?{inPlay:live(c.f,c.p)}:{len:handN(c.p)},
      post:(c,q,s)=>q.tgt==="this"?{ok:!!s.inPlay&&!live(c.f,c.p),n:s.inPlay&&!live(c.f,c.p)?1:0}:{ok:true,n:s.len}}
    /* damage*, damage_to, flip, lock, shield, debuff, listen_damaged, shuffle_deck itd.: domyślnie {ok:true} (węzeł wykonany) */
  };
  const setRes=(ctx,i,ok,n,op)=>{ (ctx.res||(ctx.res={}))[i]={ok:!!ok,n:n==null?null:n,op}; };

  /* ---- if did: ref + alt (replaces, U3) ---- */
  function fxDid(ctx,it,nx){ const q=it.n.params||{}, R=ctx.res||{};
    let ok=!!(R[q.ref]&&R[q.ref].ok); if(!ok&&Array.isArray(q.alt)) ok=q.alt.some(k=>R[k]&&R[k].ok);
    return env.fxRun(ctx,(ok?it.then:it.else)||[],nx); }

  /* ---- if may ---- */
  function fxMay(ctx,it,nx){ const q=it.n.params||{}, i=q.i;
    const fin=y=>{ env.fxLog(`… ${env.esc(ctx.p.name)}: ${y?"tak":"nie"} (${ctx.name}).`);
      if(!y){ setRes(ctx,i,false,null,"may"); return env.fxRun(ctx,it.else||[],nx); }
      env.fxRun(ctx,it.then||[],()=>{ const r=(ctx.res||{})[i]; setRes(ctx,i,r?r.ok:true,r?r.n:null,"may"); nx(); }); };
    if(!ctx.hum) return fin(botMay(ctx,it));
    if(ctx.phase==="D") return fin(!!(ctx.a&&ctx.a._mayA&&ctx.a._mayA[i]));
    return env.ynPick(mayPrompt(ctx,it),ctx.c,fin); }

  /* koszty `may`: węzły kosztowe w then oraz w then każdego `did` odwołującego się do i (w całym drzewie) */
  function costsOf(ctx,it){ const i=it.n.params.i, out=[]; eachNode(it.then,n=>{ if(isCostNode(n)) out.push(n); });
    eachNode((ctx.pl&&ctx.pl.tree)||[],(n,x)=>{ if(n.cat==="if"&&n.op==="did"){ const q=n.params||{}; if(q.ref===i||(q.alt||[]).includes(i)) eachNode(x.then,m=>{ if(isCostNode(m)) out.push(m); }); } });
    return out; }
  function mayPrompt(ctx,it){ const {p,f}=ctx; let sum=0; eachNode(it.then,n=>{ if(n.op==="damage_plus") sum+=n.params.n; });
    let t=sum>0?`${ctx.name}: zadać o ${sum} więcej obrażeń?`:((it.n.params||{}).prompt||`${ctx.name}: zrobić to?`);
    const cs=costsOf(ctx,it); const part=[]; let lose=false;
    for(const n of cs){ const q=n.params||{};
      if(n.op==="shuffle_into_deck"&&q.tgt==="this"){ part.push(`${f?f.c.n:"Pokémon"} z dołączonymi kartami wraca do talii`); if(!p.bench.length) lose=true; }
      else if(n.op==="shuffle_into_deck") part.push("ręka wraca do talii");
      else if(n.op==="discard_energy") part.push("odrzucenie Energii");
      else if(n.op==="discard_hand") part.push("odrzucenie kart z ręki");
      else if(n.op==="self_damage") part.push(`${q.n} obrażeń dla siebie`);
      else part.push(n.op); }
    if(part.length) t+=` Koszt: ${part.join("; ")}.`;
    if(lose) t+=" UWAGA: nie masz Pokémona na Ławce – przegrasz.";
    return t; }

  /* ---- botMay: deterministyczny (bez r()/flip), D5 + decyzja P2-2 (bot płaci CZĘŚCIEJ, jak dzisiejszy optDE: tylko gdy bez premii nie ma jeszcze KO) ---- */
  function botMay(ctx,it){ const {p,o,f}=ctx; const cs=costsOf(ctx,it);
/* @if cf11 */
    if(!cs.length&&window.cf36MayNo&&window.cf36MayNo(ctx,it)) return false; /* cf11 3.6bot: Teleportation Burst – bot zostaje */
/* @endif */
    if(!cs.length){ let need=0; eachNode(it.then,n=>{ if(n.op==="draw"||n.op==="draw_until") need=Math.max(need,n.params.n||0); });
      if(need&&p.deck.length-need<1) return false; return true; }
    if(ctx.phase!=="D"||!o.act||!f) return false;
    if(cs.some(n=>n.op==="shuffle_into_deck"&&(n.params||{}).tgt==="this")&&p.bench.length===0) return false;   /* U7: bot bez Ławki nie płaci */
    let bonus=0; eachNode(it.then,n=>{ if(n.op==="damage_plus") bonus+=n.params.n; }); if(!(bonus>0)) return false;
    const rem=env.hpOf(o.act)-o.act.dmg;
    const x0=env.dmgOf(f,Object.assign({},ctx.a,{e:"",base:ctx.X,bonus:0,times:0,cond:""}),o.act,p,o);
    return x0<rem; }

  /* faza D człowieka: pierwsze `may` bez odpowiedzi w a._mayA => pytanie przed jakimkolwiek skutkiem ubocznym */
  function askD(ctx,D){ if(!ctx.hum) return null; const A=(ctx.a&&ctx.a._mayA)||{}; let q=null;
    eachNode(D,(n,x)=>{ if(!q&&n.cat==="if"&&n.op==="may"&&!has(A,n.params.i)) q={i:n.params.i,prompt:mayPrompt(ctx,x)}; });
    return q; }

  /* wrapper węzła: zapis ctx.res[i] w kontynuacji (po wyborach); stare flow (bez i) bez zmian */
  function node(ctx,it,nx,fxNode0){ const n=it.n, q=n.params||{};
    if(n.cat==="if"){ if(n.op==="did") return fxDid(ctx,it,nx); if(n.op==="may") return fxMay(ctx,it,nx); return fxNode0(ctx,it,nx); }
    if(!Number.isInteger(q.i)) return fxNode0(ctx,it,nx);
    const R=has(RES_OK,n.op)?RES_OK[n.op]:null, s=R&&R.pre?R.pre(ctx,q,n):null;
    return fxNode0(ctx,it,()=>{ const r=R&&R.post?R.post(ctx,q,s,n):{ok:true,n:null}; setRes(ctx,q.i,r.ok,r.n,n.op); nx(); }); }

  /* ---- operacje ---- */
  function prizeMod(ctx,q,nx){ const p=ctx.p; let k=0;
    for(let j=0;j<q.n&&p.prizes.length;j++){ p.hand.push(p.prizes.pop()); p.taken++; if(p.tkT!==env.T()){ p.tkT=env.T(); p.tkN=0; } p.tkN++; k++; }
    env.fxLog(k?`… ${env.esc(p.name)} bierze ${k} ${k===1?"kartę nagrody":"karty nagrody"} (${p.taken}/6).`:`… ${env.esc(p.name)}: brak kart nagrody do wzięcia.`);
    env.checkWin(); return nx(); }
  function shuffleInto(ctx,q,nx){ const p=ctx.p;
    if(q.tgt==="this"){ const f=ctx.f; if(!live(f,p)) return nx();
      if(p.act===f) p.act=null; else p.bench.splice(p.bench.indexOf(f),1);
      p.deck.push(f.c,...(f.under||[]),...f.att.filter(Boolean)); if(f.tool) p.deck.push(f.tool);
      f.dmg=0; f.att=[]; f.e=[]; f.tool=null; f.under=[]; env.lsEnd(f); env.shuffleArr(p.deck);
      env.fxLog(`… ${env.nm(f.c)} z dołączonymi kartami wraca do talii.`); return nx(); }
    const L=p.hand.filter(Boolean); p.hand.length=0; p.deck.push(...L); env.shuffleArr(p.deck);
    env.fxLog(`… ${env.esc(p.name)} tasuje rękę (${L.length}) do talii.`); return nx(); }

  return {node,fxDid,fxMay,botMay,mayPrompt,askD,RES_OK,prizeMod,shuffleInto,costsOf}; }

const API={DID_SRC,checkDidMayNode,checkRes,makeRuntime,isD};
root.CF11E=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

const V2_ONLY_OPS=new Set(["prize_mod","shuffle_into_deck"]);
FX_COND_OK.add("did"); FX_COND_OK.add("may");   /* kompilator przyjmuje je tylko z params.src==="v2" (CF11E.checkDidMayNode) */
FX_OPS.prize_mod=(n,k)=>{ const q=n.params||{}; return k==="attack"&&Number.isInteger(q.i)&&q.who==="own"&&Number.isInteger(q.n)&&q.n>=1&&q.n<=6; };
FX_OPS.shuffle_into_deck=(n,k)=>{ const q=n.params||{}; return Number.isInteger(q.i)&&((k==="attack"&&q.tgt==="this")||q.what==="hand"); };
{ const sw0=FX_OPS.switch_self; FX_OPS.switch_self=(n,k)=>{ if(!sw0(n,k)) return false; const f=n.params.filter; return f===undefined||(!!f&&typeof f==="object"&&Object.keys(f).length===1&&typeof f.name_prefix==="string"&&f.name_prefix.length>0); }; }
{ const ct0=CF11.checkTree; CF11.checkTree=function(tree){ return ct0(tree)||CF11E.checkRes(tree); }; }
/* flow-cf11p2-core-end */
