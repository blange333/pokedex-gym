/* flow-cf11-fc-eng-start */
  /* ===== CardFlow Fala C: spięcie window.CFFC z domknięciem gry (logika w js/cf11/fc.js) ===== */
  const CFFCR=window.CFFC.makeRuntime({T:()=>T,all:p=>all(p),stad:()=>STAD,dropStad:()=>{ const s=STAD; stadOut(s); STAD=null; fxLog(`… Stadion ${nm(s.c)} odrzucony.`); },
    hp:f=>hpOf(f),ask:(p,t,o,mn,mx,th)=>fxAsk(p,t,o,mn,mx,th),
    heal:(p,f,n)=>{ if(!(f.dmg>0)||hLock(p,f)) return 0; const h=Math.min(hx(n===99?9999:n),f.dmg); f.dmg-=h; if(h>0) f.healT=T; fxLog(`… ${nm(f.c)} leczy ${h}.`); return h; },
    offE:(p,f,c)=>{ f.att.splice(f.att.indexOf(c),1); f.e=f.att.flatMap(x=>provOn(x,f.c)); p.discard.push(c); fxLog(`… ${nm(c)} z ${nm(f.c)} na kupkę odrzuconych.`); },
    bottomHand:o=>{ const L=o.hand.filter(Boolean); if(!L.length){ fxLog(`… ${esc(o.name)} nie ma kart na ręce – nic się nie dzieje.`); return 0; } o.hand=[]; shuffleArr(L,r); o.deck.unshift(...L); fxLog(`… ${esc(o.name)} wkłada ${L.length} kart z ręki na spód talii.`); return L.length; },
    draw:(p,n)=>draw(p,n),log:s=>fxLog(s),esc:s=>esc(s),nm:c=>nm(c),symt:SYMT});
  Object.assign(CF11R.RES_OK,CFFCR.RES);
  { const node0=fxNode0, cond0=fxCond;
    fxCond=function(ctx,n){ return n.op==="cond_fc"?CFFCR.cond(ctx,n.params.fc):cond0(ctx,n); };
    fxNode0=function(ctx,it,nx){ const n=it.n, q=n.params||{};
      if(n.cat!=="if"){
        if(Object.prototype.hasOwnProperty.call(CFFCR.OPS,n.op)) return CFFCR.OPS[n.op](ctx,q,nx);
        if(q.fc&&n.op==="attack_fails") return CFFCR.fails(ctx,q.fc,nx);
        if(q.fc&&n.op==="discard_hand") return CFFCR.discardHand(ctx,nx); }
      return node0(ctx,it,nx); }; }
/* flow-cf11-fc-eng-end */
