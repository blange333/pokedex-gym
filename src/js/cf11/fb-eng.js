/* flow-cf11-fb-eng-start */
  /* ===== CardFlow Fala B: spięcie window.CFFB z domknięciem gry (logika w js/cf11/fb.js) ===== */
  const CFFBE={T:()=>T,stad:()=>STAD,mons:p=>all(p),rc:f=>rcOf(f),st:f=>stOf(f),tag:(c,t)=>t==="Future"?LAB_FUT.test(c.n):window.CF11.cardTag(c,t),
    abilityOn:f=>!wtOff(f),futureSupporter:n=>FUT_SUP.test(n),symt:SYMT};
  { const cond0=fxCond;
    fxCond=function(ctx,n){ return n.op==="cond_fb"?window.CFFB.evalCond(CFFBE,ctx,n.params.fb):cond0(ctx,n); };
    /* „Knocked Out by damage from an attack”: nokaut w turze atakującego po ogłoszeniu ataku, poza Pokémon Checkup (stary silnik zna tylko koNT = dowolny nokaut) */
    let inEnd=false; const end0=endTurn, ko0=ko;
    endTurn=function(){ inEnd=true; try{ return end0.apply(this,arguments); } finally{ inEnd=false; } };
    ko=function(p,o,f){ const byAtk=!inEnd&&o!==P[cur]&&!!p.lastAtk&&p.lastAtk.T===T&&(f===o.act||o.bench.includes(f)), name=f&&f.c.n;
      const r=ko0(p,o,f);
      if(byAtk){ if(o.koAtkT!==T){ o.koAtkT=T; o.koAtkN=[]; } o.koAtkN.push(name); }
      return r; }; }
/* flow-cf11-fb-eng-end */
