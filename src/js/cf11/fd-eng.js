/* flow-cf11-fd-eng-start */
  /* ===== CardFlow Fala D: spięcie window.CFFD z domknięciem gry (logika w js/cf11/fd.js) ===== */
  const CFFDR=window.CFFD.makeRuntime({T:()=>T,all:p=>all(p),hp:f=>hpOf(f),rocky:d=>rocky(d),benchSafe:(o,d)=>benchSafe(o,d),
    ask:(p,t,o,mn,mx,th)=>fxAsk(p,t,o,mn,mx,th),promote:(p,o)=>promote(p,o),shuffle:L=>shuffleArr(L,r),ko:(p,o,f)=>ko(p,o,f),
    heal:(p,f,n)=>{ if(!(f.dmg>0)||hLock(p,f)) return 0; const h=Math.min(hx(n===99?9999:n),f.dmg); f.dmg-=h; if(h>0) f.healT=T; fxLog(`… ${nm(f.c)} leczy ${h}.`); return h; },
    offE:(p,f,c)=>{ const ix=f.att.indexOf(c); if(ix<0) return; f.att.splice(ix,1); f.e=f.att.flatMap(x=>provOn(x,f.c)); p.discard.push(c); fxLog(`… ${nm(c)} z ${nm(f.c)} na kupkę odrzuconych.`); },
    provOn:(c,pc)=>provOn(c,pc),cVal:(p,c)=>cVal(p,c),potential:f=>potential(f),
    tagOk:(c,t)=>t==="Future"?LAB_FUT.test(c.n):LAB_ANC.test(c.n),
    cntGate:(ctx,d)=>{ const I=RUL.armed()?RUL.gate("damage_counters",{tp:RUL.ownerOf(d)||ctx.o,tf:d,src:{kind:"attack_effect",pl:ctx.p,f:ctx.f}}):null; if(I){ fxLog(`… ${nm(I.c)}: znaczniki obrażeń nie trafiają na ${nm(d.c)}.`); return true; } return false; },
    dmgActive:(ctx,n,d)=>{ const a=Object.assign({},ctx.a,{e:"",base:n,bonus:0,times:0,cond:""}); if(ctx.noW) a._cfNoW=1; if(ctx.noR) a._cfNoR=1; if(ctx.pierce) a._cfPierce=1; return dmgOf(ctx.f,a,d,ctx.p,ctx.o); },
    log:s=>fxLog(s),esc:s=>esc(s),nm:c=>nm(c),symt:SYMT});
  { const node0=fxNode0;
    fxNode0=function(ctx,it,nx){ const n=it.n, q=n.params||{};
      if(n.cat!=="if"&&Object.prototype.hasOwnProperty.call(CFFDR.OPS,n.op)) return CFFDR.OPS[n.op](ctx,q,nx);
      return node0(ctx,it,nx); }; }
/* flow-cf11-fd-eng-end */
