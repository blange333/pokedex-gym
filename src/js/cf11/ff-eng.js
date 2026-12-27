/* flow-cf11-ff-eng-start */
  /* ===== CardFlow Fala F: spięcie window.CFFF z domknięciem gry (logika w js/cf11/ff.js) ===== */
  const CFFFR=window.CFFF.makeRuntime({all:p=>all(p),hp:f=>hpOf(f),rocky:d=>rocky(d),clearSt:f=>clearSt(f),lsEnd:f=>lsEnd(f),
    humIdx:()=>H,ask:(p,t,o,mn,mx,th)=>fxAsk(p,t,o,mn,mx,th),ko:(p,o,f)=>ko(p,o,f),
    cntGate:(ctx,d)=>{ const I=RUL.armed()?RUL.gate("damage_counters",{tp:RUL.ownerOf(d)||ctx.o,tf:d,src:{kind:"attack_effect",pl:ctx.p,f:ctx.f}}):null; if(I){ fxLog(`… ${nm(I.c)}: znaczniki obrażeń nie trafiają na ${nm(d.c)}.`); return true; } return false; },
    dmgActive:(ctx,n,d)=>{ const a=Object.assign({},ctx.a,{e:"",base:n,bonus:0,times:0,cond:""}); if(ctx.noW) a._cfNoW=1; if(ctx.noR) a._cfNoR=1; if(ctx.pierce) a._cfPierce=1; return dmgOf(ctx.f,a,d,ctx.p,ctx.o); },
    log:s=>fxLog(s),nm:c=>nm(c),symt:SYMT});
  { const node0=fxNode0, cond0=fxCond;
    fxCond=function(ctx,n){ return n.op==="cond_ff"?CFFFR.cond(ctx,n.params.ff):cond0(ctx,n); };
    fxNode0=function(ctx,it,nx){ const n=it.n, q=n.params||{};
      if(n.cat!=="if"&&Object.prototype.hasOwnProperty.call(CFFFR.OPS,n.op)) return CFFFR.OPS[n.op](ctx,q,nx);
      return node0(ctx,it,nx); }; }
/* flow-cf11-ff-eng-end */
