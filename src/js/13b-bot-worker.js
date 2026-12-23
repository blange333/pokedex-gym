/* Myślenie bota „trudny” (sqBeam) w Web Workerze (issue #13: zamarzanie UI na telefonie).
   Worker nie dostaje stanu gry, tylko nagranie partii (GP.rec) i odtwarza je jak gpReplay; liczy plan tury (G.planRec),
   a wątek główny wykonuje turę z tym planem (G.planSet). Każda runda ma sumę kontrolną ds; niezgodność → liczenie na miejscu. */
const BW_ST={w:null,url:null,ready:null,seq:0,cb:{},gid:0,gids:new WeakMap(),fail:0,off:false,ping:0};
const BW_MS=8000;
function botWkOk(){ return !BW_ST.off&&typeof Worker!=="undefined"&&typeof Blob!=="undefined"&&typeof URL!=="undefined"&&location.protocol!=="file:"; }
function botWkEnd(){ const S=BW_ST; clearInterval(S.ping); S.ping=0; if(S.w){ try{ S.w.terminate(); }catch(e){} } S.w=null; S.ready=null; if(S.url){ try{ URL.revokeObjectURL(S.url); }catch(e){} S.url=null; }
  for(const id in S.cb){ S.cb[id].no(new Error("robotnik zakończony")); delete S.cb[id]; } }
function botWkStart(){ const S=BW_ST; if(S.w||!botWkOk()) return;
  try{ S.url=labWkUrl(`\n;{ const o=self.onmessage; self.onmessage=e=>{ const m=e.data; if(m&&m.k==="bp"){ try{ postMessage({k:"bpr",id:m.id,r:botPlanWork(m.j)}); }catch(x){ postMessage({k:"bpe",id:m.id,e:String(x&&x.message||x)}); } return; } o(e); }; }`);
    const w=new Worker(S.url); S.w=w; let ok; S.ready=new Promise((res,no)=>{ ok={res,no}; });
    w.onmessage=e=>{ const m=e.data; if(m.k==="ready"){ if(m.r&&ok){ clearInterval(S.ping); S.ping=0; ok.res(true); ok=null; } return; }
      const c=S.cb[m.id]; if(!c) return; delete S.cb[m.id]; if(m.k==="bpe") c.no(new Error(m.e)); else c.ok(m.r); };
    w.onerror=e=>{ const er=new Error((e&&e.message)||"błąd robotnika"); if(ok){ ok.no(er); ok=null; } for(const id in S.cb){ S.cb[id].no(er); delete S.cb[id]; } };
    S.ready.catch(()=>{}); S.ping=setInterval(()=>{ try{ w.postMessage({k:"ready"}); }catch(e){} },300); w.postMessage({k:"ready"});
  }catch(e){ botWkEnd(); S.off=true; } }
/* czy ta partia kwalifikuje się do robotnika: bot „trudny” z look i sqBeam, rywal po stronie 1 */
function botWkWant(){ const R=GP.rec, G=GP.G; return !!(botWkOk()&&G&&R&&R.calls&&!GP.pvp&&GP.who==="bot"&&GP.lvl==="trudny"&&R.lookB&&R.bwB&&R.bwB.sqV===2); }
function botWkWarm(){ try{ if(botWkWant()) botWkStart(); else botWkEnd(); }catch(e){ botWkEnd(); } }
/* czeka na plan z robotnika; zwraca false tylko gdy ta tura została porzucona (inna partia / nowsze wywołanie) */
async function botPlanWait(G){ const my=G._bwTok=(G._bwTok|0)+1; let plan=null;
  try{ if(botWkWant()&&G.cur===1&&!G.over&&typeof G.planSet==="function"){ botWkStart(); const S=BW_ST; if(S.w){ const R=GP.rec, n=R.calls.length; let gid=S.gids.get(G); if(!gid){ gid=++S.gid; S.gids.set(G,gid); }
      const j={gid,seed:R.seed,opt:R.opt,decks:R.decks,bw:R.bw,bwB:R.bwB,lookB:R.lookB,lvl:R.lvl,calls:R.calls.slice(),rn:G.rngN()}; let tm;
      const run=(async()=>{ await S.ready; return new Promise((ok,no)=>{ const id=++S.seq; S.cb[id]={ok,no}; S.w.postMessage({k:"bp",id,j}); }); })();
      run.catch(()=>{}); const to=new Promise((_,no)=>{ tm=setTimeout(()=>no(new Error("limit czasu")),BW_MS); });
      try{ const res=await Promise.race([run,to]); if(res&&res.plan&&R.calls.length===n&&GP.rec===R) plan=res.plan; S.fail=0; }
      finally{ clearTimeout(tm); } } } }
  catch(e){ console.warn("robotnik bota:",e&&e.message||e); botWkEnd(); if(++BW_ST.fail>=2) BW_ST.off=true; plan=null; }
  if(GP.G!==G||G._bwTok!==my) return false;
  try{ if(plan&&G.cur===1&&!G.over) G.planSet(plan); }catch(e){}
  return true; }
/* ---- strona Workera (działa też w głównym wątku w testach): odtwarza nagranie i liczy plan ---- */
const BW_W={gid:0,G:null,n:0,sk:false};
function botPlanBuild(R,log){ const A=duelSide(R.decks[0]), B=duelSide(R.decks[1]); A.W=B.W=Object.assign({},BOTW_DEF,R.bw||{}); if(R.bwB) B.W=Object.assign({},BOTW_DEF,R.bwB); B.look=R.lookB!=null?R.lookB:(R.lvl==="trudny"?1:0);
  return makeGame(A,B,R.seed,log,R.opt||{human:0}); }
function botPlanWork(j){ const W=BW_W, calls=j.calls; let rebuilt=false;
  if(!W.G||W.gid!==j.gid||W.n>calls.length||(W.sk&&(!calls[W.n]||calls[W.n][0]!=="botTurn"))){ W.G=botPlanBuild(j,{push(){}}); W.gid=j.gid; W.n=0; W.sk=false; rebuilt=true; }
  const G=W.G;
  while(W.n<calls.length){ const c=calls[W.n]; if(W.sk){ W.sk=false; W.n++; continue; } gpRecRun(G,c); W.n++; }
  if(W.sk) throw new Error("robotnik: rozjazd kroków");
  G.rngTo(j.rn); G.planRec(true); let plan=null; try{ G.botTurn(); plan=G.planGet(); } finally{ G.planRec(false); } W.sk=true;
  return {plan,rebuilt}; }
