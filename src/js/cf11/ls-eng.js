/* flow-cf11-ls-eng-start */
  /* ===== CardFlow 1.1g P5: okna `lasting` – fuzja do pól silnika (d.sand) + rejestr ogólny f.ls{k,ev,T0,T1,c,bind,body,src} pod FLOWX.lsGen (domyślnie WYŁ.) =====
     Kontrakt lsEnd: czyści f.ls (zejście na Ławkę, ewolucja, dewolucja) – wpisy ogólne są przypięte do INSTANCJI; efekty przypięte do gracza (nie do Pokémona) to przyszłe p.ls (poza P5). */
  function fxListenAtk(ctx,q,nx){ const o=ctx.o, d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.sand=T; d.sandN=q.flip; fxLog(`… w następnej turze ${nm(d.c)} rzuca ${q.flip>1?q.flip+" monetami":"monetą"} przed atakiem – reszka: atak przepada.`); } return nx(); }
  const lsAct=(e,f)=>e.T0<=T&&T<=e.T1&&e.c===f.c;
  function fxLsReg(ctx,q,nx){ const tg=q.ev==="attack_declared"?ctx.o.act:ctx.f; if(!tg) return nx(); if(q.ev==="attack_declared"&&(tg.dmg>=hpOf(tg)||rocky(tg))) return nx();
    const sp=CF11L.span(q.window,T);
    lsAdd(tg,{k:((ctx.c&&ctx.c.k)||"?")+"|"+ctx.name+"|"+q.ev,ev:q.ev==="attack_declared"?"attack_declared":"damaged",T0:sp[0],T1:sp[1],c:tg.c,bind:q.bind,body:q.body,src:{pi:ctx.p.i,f:ctx.f,name:ctx.name,ck:ctx.c&&ctx.c.k}});
    fxLog(`… ${nm(tg.c)}: efekt okna (${q.window}) – ${q.ev==="attack_declared"?"przy ataku":"po trafieniu"}.`); return nx(); }
  function lsBody(e,x){ const pi=e.src.pi, ctx={p:P[pi],o:P[1-pi],f:x.f,def:x.def,attacker:x.attacker||null,c:null,a:null,kind:"attack",name:e.src.name,X:0,h:0,n:0,touched:0,hum:false,phase:"L",cancel:false,sel:[]};
    fxRun(ctx,e.body,()=>{}); return ctx; }
  function lsFireGen(a,d){ if(!window.FLOWX.lsGen) return; for(const e of (d.ls||[]).slice()){ if(e.body&&e.ev==="damaged"&&lsAct(e,d)) lsBody(e,{f:d,def:d,attacker:a}); } }
  function lsFireDecl(f){ if(!window.FLOWX.lsGen) return true; let ok=true; for(const e of (f.ls||[]).slice()){ if(!e.body||e.ev!=="attack_declared"||!lsAct(e,f)) continue; f.ls=f.ls.filter(x=>x!==e); const ctx=lsBody(e,{f,def:P[e.src.pi].act,attacker:f}); if(ctx.cancel) ok=false; } return ok; }
  function fxLsOp(ctx,n,q,nx){
    if(n.op==="attack_fails"){ ctx.cancel=true; fxLog(`${nm(ctx.f.c)}: reszka – atak nie dochodzi do skutku.`); return nx(); }
    if(n.op==="counters_v11"&&ctx.attacker){ const I=RUL.armed()?RUL.gate("damage_counters",{tp:RUL.ownerOf(ctx.attacker)||ctx.o,tf:ctx.attacker,src:{kind:"attack_effect",pl:ctx.p,f:ctx.def}}):null; if(I){ fxLog(`… ${nm(I.c)}: znaczniki obrażeń nie trafiają na ${nm(ctx.attacker.c)}.`); return nx(); } ctx.attacker.dmg+=10*q.n; fxLog(`… ${nm(ctx.def.c)}: ${nm(ctx.attacker.c)} dostaje ${q.n} znaczników obrażeń.`); return nx(); }
    fxLog("… CardFlow: nieznany blok okna "+n.op); return nx(); }
/* flow-cf11-ls-eng-end */
/* @include js/cf11/fa-eng.js */
/* @include js/cf11/fb-eng.js */
/* @include js/cf11/fc-eng.js */
/* @include js/cf11/fd-eng.js */
/* @include js/cf11/ff-eng.js */
