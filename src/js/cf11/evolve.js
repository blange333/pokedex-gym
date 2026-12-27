/* flow-cf11-evolve-start */
/* CardFlow 1.1g – P6a: Rare Candy (w046): `choose{own_player, what:"basic_in_play"}`,
   `evolve{from:"hand", stage:"Stage 2", evolves_from:"chosen", skips:"Stage 1"}`,
   oraz restrykcja `not_if_put_this_turn` (z `applies_to: 1`).
   Rdzeń bez DOM i bez stanu gry (node + index.html).
   Zasady:
   - choose: wybiera własnego Pokémona Basic w grze (aktywnego lub z Ławki) i zapisuje w ctx.chosen;
     res[i] = {ok: !!ctx.chosen, n: ctx.chosen ? 1 : 0}.
   - evolve: ewoluuje ctx.chosen z karty Stage 2 z ręki pomijając Stage 1;
     respektuje `not_if_put_this_turn` (z `eff.restrictions` dla `applies_to === q.i` lub bez `applies_to`):
     gdy !(f.in < T && f.ev !== T) (bez fov), ewolucja jest zablokowana (ctx.evolved = false).
     Gdy brak pasującej Stage 2 na ręce -> ctx.evolved = false, res[i] = {ok: false, n: 0}.
   - Efekty bez `choose`/`evolve` przechodzą przez wrapCompile dokładnie starą ścieżką (bit w bit). */
(function(root){
"use strict";
const has=(o,k)=>o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k);
const onlyKeys=(q,ks)=>Object.keys(q).every(k=>ks.includes(k));
const HANDLED=new Set(["choose","evolve"]);
const handles=n=>!!n&&n.cat==="effect"&&HANDLED.has(n.op);

/* kontrola kształtu węzła (FX_OPS): true = w zakresie P6a */
function opOk(n,k){
  const q=(n&&n.params)||{};
  if(!Number.isInteger(q.i)) return false;
  switch(n.op){
    case "choose":
      return k==="trainer"&&q.tgt==="own_player"&&q.what==="basic_in_play"&&onlyKeys(q,["tgt","what","i"]);
    case "evolve":
      return k==="trainer"&&q.tgt==="chosen"&&q.owner==="own"&&q.from==="hand"&&
        q.stage==="Stage 2"&&q.evolves_from==="chosen"&&q.skips==="Stage 1"&&
        onlyKeys(q,["skips","owner","from","stage","evolves_from","tgt","i"]);
  }
  return false;
}

/* numery i węzłów `evolve`, do których stosuje się `not_if_put_this_turn` */
function noPutList(eff){
  const out=[];
  const rs=Array.isArray(eff&&eff.restrictions)?eff.restrictions:[];
  const nodes=Array.isArray(eff&&eff.nodes)?eff.nodes:[];
  for(const r of rs){
    if(!r||typeof r!=="object"||r.type!=="not_if_put_this_turn") continue;
    if(has(r,"applies_to")&&r.applies_to!=null){
      if(Number.isInteger(r.applies_to)&&!out.includes(r.applies_to)) out.push(r.applies_to);
    } else {
      for(const n of nodes){
        if(n&&n.op==="evolve"&&Number.isInteger((n.params||{}).i)&&!out.includes(n.params.i)) out.push(n.params.i);
      }
    }
  }
  return out;
}

/* walidacja kolejności: evolve z chosen wymaga wcześniejszego choose{basic_in_play} */
function check(eff){
  const nodes=Array.isArray(eff&&eff.nodes)?eff.nodes:[];
  for(const n of nodes){
    if(!n||n.cat!=="effect"||n.op!=="evolve") continue;
    const q=n.params||{};
    if(!Number.isInteger(q.i)) continue;
    if((q.evolves_from==="chosen"||q.tgt==="chosen")&&
       !nodes.some(x=>x&&x.cat==="effect"&&x.op==="choose"&&x.params&&
         x.params.what==="basic_in_play"&&x.params.tgt==="own_player"&&
         Number.isInteger(x.params.i)&&x.params.i<q.i)){
      return "evolve chosen bez wcześniejszego choose basic_in_play";
    }
  }
  return "";
}

function hasEv(eff){
  return !!eff&&Array.isArray(eff.nodes)&&eff.nodes.some(handles);
}

/* nakładka na fxCompile: efekty bez choose/evolve -> dokładnie prev */
function wrapCompile(prev){
  return function(c,eff,src){
    if(!hasEv(eff)) return prev(c,eff,src);
    const w=check(eff);
    if(w) return {ok:false,why:w,tree:null,src};
    const r=prev(c,eff,src);
    if(!r||!r.ok) return r;
    const noPut=noPutList(eff);
    return Object.assign({},r,{ev:{noPut}});
  };
}

/* ---- silnik ----
   env = {all(p), byKeyEv(n), fov(s2,f), fxLog(s), esc(s), nm(c), lsEnd(f), evoClr(f), evoFx(p,f), ask(p,t,o,mn,mx,th), getT()} */
function makeRuntime(env){
  const evMatches=(p,f)=>p.hand.filter(x=>x&&x.c==="P"&&x.stage==="Stage 2"&&env.byKeyEv(x.ev)===f.c.n);
  const canEvoTurn=(f,s2,T)=>((f.in<T&&f.ev!==T)||(env.fov&&s2&&env.fov(s2,f)));

  function doChoose(ctx,q,nx){
    const p=ctx.p;
    const T=env.getT();
    const basics=env.all(p).filter(f=>f&&f.c&&f.c.stage==="Basic");
    ctx.chosen=null;
    if(!basics.length){
      env.fxLog(`… ${env.esc(p.name)}: brak Pokémona Basic w grze.`);
      return nx();
    }
    if(ctx.evPick&&ctx.evPick.f&&basics.includes(ctx.evPick.f)){
      ctx.chosen=ctx.evPick.f;
      return nx();
    }
    /* preferuj Basic, dla którego mamy Stage 2 na ręce (i można go ewoluować) */
    const ready=basics.filter(f=>evMatches(p,f).some(s2=>canEvoTurn(f,s2,T)));
    const pool=ready.length?ready:basics;
    if(!ctx.hum||pool.length===1){
      ctx.chosen=pool[0];
      return nx();
    }
    const opts=pool.map(f=>({c:f.c,f}));
    return env.ask(p,"Wybierz Pokémona Basic w grze:",opts,1,1,sel=>{
      ctx.chosen=(sel&&sel[0])?sel[0].f:null;
      nx();
    });
  }

  function doEvolve(ctx,q,nx){
    const p=ctx.p, f=ctx.chosen;
    const T=env.getT();
    ctx.evolved=false;
    if(!f||!f.c||f.c.stage!=="Basic"||!env.all(p).includes(f)){
      env.fxLog(`… ${env.esc(p.name)}: brak wybranego Pokémona Basic do ewolucji.`);
      return nx();
    }
    const enforceNoPut=!!(ctx.pl&&ctx.pl.ev&&Array.isArray(ctx.pl.ev.noPut)&&ctx.pl.ev.noPut.includes(q.i));
    const matches=evMatches(p,f);
    if(!matches.length){
      env.fxLog(`… ${env.esc(p.name)}: brak Stage 2 na ręce dla ${env.nm(f.c)}.`);
      return nx();
    }
    const valid=enforceNoPut?matches.filter(s2=>canEvoTurn(f,s2,T)):matches;
    if(!valid.length){
      env.fxLog(`… ${env.esc(p.name)}: ${env.nm(f.c)} nie może ewoluować w tej samej turze (not_if_put_this_turn).`);
      return nx();
    }
    const fin=s2=>{
      const si=p.hand.indexOf(s2);
      if(si<0){ ctx.evolved=false; return nx(); }
      p.hand.splice(si,1);
      env.fxLog(`… ${env.esc(p.name)}: ${ctx.name} – ${env.nm(f.c)} → ${env.nm(s2)}.`);
      (f.under||(f.under=[])).push(f.c);
      f.c=s2;
      f.ev=T;
      env.lsEnd(f);
      env.evoClr(f);
      env.evoFx(p,f);
      ctx.evolved=true;
      return nx();
    };
    if(ctx.evPick&&ctx.evPick.s2&&valid.includes(ctx.evPick.s2)) return fin(ctx.evPick.s2);
    if(!ctx.hum||valid.length===1) return fin(valid[0]);
    const opts=valid.map(s2=>({c:s2}));
    return env.ask(p,"Wybierz kartę Stage 2 do ewolucji:",opts,1,1,sel=>{
      if(sel&&sel[0]) return fin(sel[0].c);
      nx();
    });
  }

  function run(ctx,n,q,nx){
    if(n.op==="choose") return doChoose(ctx,q,nx);
    if(n.op==="evolve") return doEvolve(ctx,q,nx);
    return nx();
  }

  function install(R){
    R.RES_OK.choose={post:(ctx)=>({ok:!!ctx.chosen,n:ctx.chosen?1:0})};
    R.RES_OK.evolve={post:(ctx)=>({ok:!!ctx.evolved,n:ctx.evolved?1:0})};
  }

  return {handles,run,install};
}

const API={handles,opOk,noPutList,check,hasEv,wrapCompile,makeRuntime};
root.CF11EV=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

fxCompile=CF11EV.wrapCompile(fxCompile);
V2_ONLY_OPS.add("choose"); V2_ONLY_OPS.add("evolve");
V2_ONLY_OPS.add("discard"); FX_OPS.discard=(n,k)=>{ const q=n.params||{}; return Number.isInteger(q.i)&&(q.what==="all_attached"||q.what==="pokemon_and_attached"); }; /* cf11 top8c */
V2_ONLY_OPS.add("ignore_effects"); FX_OPS.ignore_effects=(n,k)=>{ const q=n.params||{}; return k==="attack"&&Number.isInteger(q.i); }; /* cf11 ignore-fx */
const PFX_FROM=new Set(["attacks","abilities","supporters","items","trainers","all"]), PFX_WHO=new Set(["opp","any"]); /* cf11 prevent-fx */
V2_ONLY_OPS.add("prevent_effects"); FX_OPS.prevent_effects=(n,k)=>{ const q=n.params||{}; if(!Number.isInteger(q.i)) return false; if(!Array.isArray(q.from)||!q.from.length||!q.from.every(x=>typeof x==="string"&&PFX_FROM.has(x))) return false; if(q.who!==undefined&&!PFX_WHO.has(q.who)) return false; if(q.exclude_damage!==undefined&&typeof q.exclude_damage!=="boolean") return false; return true; }; /* cf11 prevent-fx */
FX_OPS.choose=(n,k)=>CF11EV.opOk(n,k); FX_OPS.evolve=(n,k)=>CF11EV.opOk(n,k);
/* flow-cf11-evolve-end */
/* @include js/cf11/fa.js */
/* @include js/cf11/fb.js */
/* @include js/cf11/fc.js */
/* @include js/cf11/fd.js */
/* @include js/cf11/fe.js */
/* @include js/cf11/ff.js */
