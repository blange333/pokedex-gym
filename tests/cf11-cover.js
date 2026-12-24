// cf11-cover.js – pokrycie kompilacji CardFlow: per efekt (Pokémon i Trenerzy, auto-flow z cardToFlow) compile.ok i lista ops,
// produkcja vs staging. node cf11-cover.js STAGING.html [PROD.html] [WYJSCIE.json]   (SITE=/site w kontenerze)
// okPrzed = produkcja, okPo = staging. Kod wyjścia 1 przy jakiejkolwiek różnicy (compile.ok/ops/why albo cardToFlow).
const {loadPage,ev,ready}=require("./flow-node.js"); const fs=require("fs");
const stg=process.argv[2], prod=process.argv[3]||"/site/index.html", outF=process.argv[4]||"/o/cover.json";
(async()=>{ const P=loadPage(prod), Q=loadPage(stg); await ready(P); await ready(Q);
  const helper="globalThis.__cc=(c,e)=>{ try{ const r=fxCompile(c,fxPre(e),'t'); return JSON.stringify({ok:!!r.ok,why:r.why||'',ops:r.ops||[]}); }catch(e){ return JSON.stringify({ok:false,why:'WYJATEK '+e}); } }; globalThis.__flow=(c)=>JSON.stringify(cardToFlow(c)); 1";
  ev(P,helper); ev(Q,helper);
  const cardsP=JSON.parse(ev(P,"JSON.stringify(CARDS.map(c=>c.k))")), cardsQ=JSON.parse(ev(Q,"JSON.stringify(CARDS.map(c=>c.k))"));
  let n=0, okPrzed=0, okPo=0, mism=0, opsDiff=0; const diff=[]; const only=[]; const T0=Date.now();
  const qk=new Set(cardsQ); const byK=ctx=>ev(ctx,"(k=>CARDS.find(c=>c.k===k))") ;
  for(const k of cardsP) if(!qk.has(k)) only.push("tylko prod: "+k);
  const pk=new Set(cardsP); for(const k of cardsQ) if(!pk.has(k)) only.push("tylko staging: "+k);
  const nC=ev(P,"CARDS.length");
  ev(P,"globalThis.__ci=0"); ev(Q,"globalThis.__ci=0");
  for(let i=0;i<nC;i++){ ev(P,"globalThis.__c=CARDS["+i+"]"); const k=ev(P,"__c.k"); const cp=ev(P,"__c.c");
    if(cp!=="P"&&cp!=="T") continue; const j=cardsQ.indexOf(k); if(j<0) continue; ev(Q,"globalThis.__c=CARDS["+j+"]");
    let fa,fb; try{ fa=ev(P,"__flow(__c)"); fb=ev(Q,"__flow(__c)"); }catch(e){ continue; }
    if(fa!==fb) mism++;
    const F=JSON.parse(fa); const FB=JSON.parse(fb);
    for(let m=0;m<(F.effects||[]).length;m++){ const ea=F.effects[m]; ctx_set(P,ea); ctx_set(Q,(FB.effects||[])[m]||ea); n++;
      const a=JSON.parse(ev(P,"__cc(__c,__e)")), b=JSON.parse(ev(Q,"__cc(__c,__e)"));
      if(a.ok) okPrzed++; if(b.ok) okPo++;
      if(JSON.stringify(a.ops)!==JSON.stringify(b.ops)) opsDiff++;
      if(JSON.stringify(a)!==JSON.stringify(b)) diff.push({k,n:ev(P,"__c.n"),eff:ea.name,prod:a,staging:b}); } }
  function ctx_set(ctx,e){ ctx.__eJ=JSON.stringify(e); ev(ctx,"globalThis.__e=JSON.parse(__eJ)"); }
  const res={efektow:n,okPrzed,okPo,roznice:diff.length,roznicOps:opsDiff,cardToFlowRozne:mism,kartyRozneZbiory:only.length,przyklady:diff.slice(0,5),ms:Date.now()-T0};
  fs.writeFileSync(outF,JSON.stringify(Object.assign({},res,{wszystkieRoznice:diff,zbiory:only})));
  console.log("COVER "+JSON.stringify(res)); process.exit((diff.length||mism||only.length)?1:0);
})().catch(e=>{ console.error(String(e&&e.stack||e).slice(0,800)); process.exit(2); });
