/* flow-cf11-fa-eng-start */
  /* ===== CardFlow Fala A: spięcie window.CFFA z domknięciem gry (logika w js/cf11/fa.js) ===== */
  const CFFAR=window.CFFA.makeRuntime({all:p=>all(p),benchRoom:p=>benchMax(p)-p.bench.length,isBasic:c=>isBasic(c),ask:(p,t,o,mn,mx,th)=>fxAsk(p,t,o,mn,mx,th),
    log:s=>fxLog(s),esc:s=>esc(s),nm:c=>nm(c),symt:SYMT,provOn:(c,pc)=>provOn(c,pc),canAttach:(p,f)=>!RUL.cant("energy_attach",{tp:p,tf:f}),afterHand:(p,f)=>gnawFx(p,f),
    need:f=>{ const a=topAtk(f); return a?missing(f,a).miss:[]; },potential:f=>potential(f),cVal:(p,c)=>cVal(p,c),wanted:p=>wanted(p),hp:f=>hpOf(f),ko:(p,o,f)=>ko(p,o,f),benchSafe:(o,d)=>benchSafe(o,d),
    tagOk:(c,t)=>t==="Future"?LAB_FUT.test(c.n):LAB_ANC.test(c.n),
    dmgActive:(ctx,n,d)=>{ const a=Object.assign({},ctx.a,{e:"",base:n,bonus:0,times:0,cond:""}); if(ctx.noW) a._cfNoW=1; if(ctx.noR) a._cfNoR=1; if(ctx.pierce) a._cfPierce=1; return dmgOf(ctx.f,a,d,ctx.p,ctx.o); }});
  { const node0=fxNode0;
    fxNode0=function(ctx,it,nx){ const n=it.n, q=n.params||{};
      if(n.cat!=="if"){
        if(q.fa){ if(n.op==="damage_to") return CFFAR.damage(ctx,q,nx); if(n.op==="attach") return CFFAR.attach(ctx,q,nx); if(n.op==="move_card") return CFFAR.attachSel(ctx,q,nx);
          if(n.op==="choose_cards") return CFFAR.choose(ctx,q,ctx.dest||cf49Dest(ctx),nx); }
        else if(n.op==="choose_cards"&&!ctx.hum&&(ctx.dest||cf49Dest(ctx))==="attach"&&CFFAR.chooseEnergyBot(ctx,q,nx)) return; }
      return node0(ctx,it,nx); };
    const res0=CF11R.node;
    CF11R.node=function(ctx,it,nx,run){ const n=it.n, q=n.params||{};
      if(n.cat==="if"&&n.op==="may"&&q.fa&&!ctx.hum&&!window.CFFA.mayAllowed(it)){ (ctx.res||(ctx.res={}))[q.i]={ok:false,n:null,op:"may"}; fxLog(`… ${esc(ctx.p.name)}: nie (${ctx.name}).`); return fxRun(ctx,it.else||[],nx); }
      return res0(ctx,it,nx,run); }; }
/* flow-cf11-fa-eng-end */
