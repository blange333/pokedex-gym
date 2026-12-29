/* ---------- zapis partii z Gym (materiał do nauki skilla gym-trener) ---------- */
const plain=x=>String(x||"").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&lt;/g,"<").replace(/&gt;/g,">");
/* @if !pages */
function gymSave(d){ if(!SRV.zapis) return Promise.resolve(false); try{ const body=JSON.stringify(d); return fetch("api/gym/game",{method:"POST",headers:{"Content-Type":"application/json"},body,keepalive:body.length<60000}).then(r=>r.ok).catch(()=>false); }catch(e){ return Promise.resolve(false); } }
/* @endif */
function gpAskReport(go){ let dl=document.getElementById("gpRepDlg"); if(dl) dl.remove(); dl=document.createElement("dialog"); dl.id="gpRepDlg"; dl.className="gprepdlg"; dl.setAttribute("aria-labelledby","gpRepT");
  dl.innerHTML=`<form class="gprepf"><b id="gpRepT">${uiIcon("flag")} Co jest nie tak?</b><p class="hint">Napisz krótko, co się stało. Razem z opisem wyślemy stan stołu i przebieg partii.</p><textarea id="gpRepTx" rows="4" maxlength="2000" aria-label="Opis problemu" placeholder="np. Switch nie zamienił Pokémonów"></textarea><div class="gprepb"><button type="button" class="btn" data-gprepno>Anuluj</button><button type="submit" class="btn primary">Wyślij zgłoszenie</button></div></form>`;
  document.body.append(dl); const tx=dl.querySelector("textarea"); let ok=false;
  dl.querySelector("[data-gprepno]").onclick=()=>dl.close(); dl.querySelector("form").onsubmit=e=>{ e.preventDefault(); ok=true; dl.close(); };
  dl.addEventListener("close",()=>{ const v=tx.value.trim(); dl.remove(); if(ok) go(v); });
  try{ dl.showModal(); }catch(e){ dl.setAttribute("open",""); } tx.focus(); }
function sampleLog(A,B,seed){ const log=[]; const g=duelGame(A,B,seed,log); return {wynik:g,log:log.map(plain)}; }
/* =================== GYM – gra człowieka z botem lub z Claude =================== */
const GP={G:null,log:[],me:"",opp:"td0",who:"bot",sel:null,busy:false,msg:"",claudeOk:null,lvl:lvlNorm(lsGet("gp-poziom")||"normalny","gp-poziom")};
const gpSide=v=>gymSide(v);
const LGN_RE=/^Legendary (Pyroduct|Summit|Trench)$/; function lgHalfCard(c){ return !!c&&c.sub==="Stadium"&&LGN_RE.test(c.n); }
function lgNeed(h,c){ return lgHalfCard(c)&&!h.some(x=>x&&x!==c&&x.n===c.n&&(x._h==null||c._h==null||x._h!==c._h)); }
function halfTag(c,p){ return lgHalfCard(c)?` · ${c.p.indexOf(p.id)%2?"prawa":"lewa"} połówka`:""; }
function gpPic(c){ const p=PRINTS[(c&&c._h!=null&&c.p&&c.p[c._h])||bestPrint(c)]; return p?bg(p,"t"):""; }
/* zapis partii do odtworzenia: ziarno, talie i każde wywołanie silnika z pozycją losowania (rngN) */
const GP_REC=["setupSide","finishSetup","startTurn","botTurn","endTurn","act","choose","autoChoose","benchChecks","setActor"];
function gpDeckObj(v){ const d=!v?null:v.startsWith("td")?tdDeck(+v.slice(2)):DECKS[v.slice(3)]; return d?JSON.parse(JSON.stringify({name:d.name,cards:d.cards,star:d.star})):null; }
function gpRecWrap(G,rec){ GP.rec=rec; for(const n of GP_REC){ const f=G[n]; G[n]=(...a)=>{ const k=G.rngN();
    const x=n==="setupSide"?[G.P.indexOf(a[0]),a[1]?a[0].hand.indexOf(a[1]):-1].concat(a[2]?[a[2].map(c=>a[0].hand.indexOf(c))]:[]):a; rec.calls.push([n,x,k]); return f(...a); }; } }
function gpRecRun(G,c){ const [n,x,k]=c; G.rngTo(k); if(n==="setupSide"){ const p=G.P[x[0]]; return G.setupSide(p,x[1]>=0?p.hand[x[1]]:undefined,x[2]?x[2].map(i=>p.hand[i]):undefined); } return G[n](...x); }
/* @if pages */
function gpStart(){ if(!flowGotowe(gpStart)) return; if(pgNeedKod()){ pgAskKod(true).then(async ok=>{ if(ok){ await initStore(); await albLoad(); } gpStart(); }); return; } try{ labLoadEff(); }catch(e){} GP.who="bot"; const A=gpSide(GP.me), B=gpSide(GP.opp); if(!A||!B){ toast("Wybierz obie talie."); return; } B.W=botLvlW(GP.lvl); B.look=GP.lvl==="trudny"?1:0; /* look 3 */
/* @else */
function gpStart(){ if(!flowGotowe(gpStart)) return; GP.who="bot"; const A=gpSide(GP.me), B=gpSide(GP.opp); if(!A||!B){ toast("Wybierz obie talie."); return; } B.W=botLvlW(GP.lvl); B.look=GP.lvl==="trudny"?1:0; /* look 3 */
/* @endif */
/* @if kreator */
  if(window.FAN_REG&&FAN_REG.brakujaceWStarcie()) return; /* talia z własną kartą, której nie ma na tym urządzeniu: komunikat zamiast okrojonej talii */
/* @endif */
  GP.camp=null; /* zwykła partia i Pojedynek treningowy po Przygodzie: bez trenera i paska tamtej walki */
  const seed=Math.floor(Math.random()*1e9), opt={human:0};
/* @if kreator */
  if(GP.me==="fan:try"){ opt.noShuffle=1; shuffleArr(B.list,rng32(seed)); } /* „Wypróbuj”: ręka startowa z kartą; talię rywala tasujemy sami */
/* @endif */
  GP.G=null; GP.log=gpLogNew(); gbClear(); GP.ovHide=false; GP.banT=-1; GP.msg=""; GP.saved=false; GP.replay=null; GP.replayData=null; GP.hint=null; GP.endConfirm=false; clearTimeout(GP.endConfirmT); const G=makeGame(A,B,seed,GP.log,opt); GP.G=G;
  gpRecWrap(G,{v:1,seed,opt,decks:[gpDeckObj(GP.me),gpDeckObj(GP.opp)],who:GP.who,bw:{...BOTW},bwB:B.W,lookB:B.look,lvl:GP.lvl,calls:[]});
  if(G.over){ GP.msg="W talii prawie nie ma Pokémonów Basic – nie da się zacząć."; renderGym(); return; }
  const me=G.P[0], bs=me.hand.filter(G.isSetA);
  GP.setup=true; GP.su=null; G.setupSide(G.P[1]);
  if(bs.length===1){ G.setupSide(me,bs[0]); gpAfterSetup(); } else renderGym(); }
async function gpReplayLoad(f){ GYM.tab="play"; let rep;
  try{ const q=await fetch("gym-odtworz/"+encodeURIComponent(f)+(f.endsWith(".json")?"":".json"),{cache:"no-store"}); if(!q.ok) throw 0; rep=await q.json(); }
  catch(e){ toast("Nie ma takiego zgłoszenia do odtworzenia: "+f); renderGym(); return; }
  gpReplay(rep,f); }
function gpReplay(rep,f){ if(!flowGotowe(()=>gpReplay(rep,f))) return; const R=rep&&rep.rec; if(!R||!R.decks||!R.decks[0]||!R.decks[1]){ toast("To zgłoszenie nie ma zapisu ruchów (starsza wersja Gym)."); renderGym(); return; } GP.camp=null;
  const A=duelSide(R.decks[0]), B=duelSide(R.decks[1]); A.W=B.W=Object.assign({},BOTW_DEF,R.bw||{}); if(R.bwB) B.W=Object.assign({},BOTW_DEF,R.bwB); B.look=R.lookB!=null?R.lookB:(R.lvl==="trudny"?1:0); GP.G=null; GP.coinMute=true; setTimeout(()=>{ GP.coinMute=false; },0); GP.log=gpLogNew(); gbClear(); GP.ovHide=false; GP.banT=-1; GP.saved=true; GP.busy=false; GP.endAfterPend=false;
  const G=makeGame(A,B,R.seed,GP.log,R.opt||{human:0}); GP.G=G; let err=null, i=0;
  try{ for(;i<R.calls.length;i++) gpRecRun(G,R.calls[i]); }catch(e){ err=e; console.error("odtwarzanie: błąd w kroku",i,R.calls[i],e); }
  gpRecWrap(G,{...R,calls:R.calls.slice()}); GP.who="bot"; GP.setup=!G.P[0].act; GP.su=null; G.setActor(0);
  const noC=l=>!/^Claude:|^… R3[bc]: /.test(l), /* stare zgłoszenia mają w logu notatki bota */ tyN=l=>gbTy3(l).replace(/^Rywal: /,""), want=(rep.log||[]).filter(noC).map(tyN), got=GP.log.map(plain).filter(noC).map(tyN); let d=-1; for(let j=0;j<want.length;j++) if(want[j]!==got[j]){ d=j; break; }
  GP.replay={plik:f||"",opis:rep.opis||"",krokow:R.calls.length,krok:R.calls.length,blad:err?String(err):null,rozjazd:d,
    zgodne:!err&&d<0, logZgl:want.length, logOdtw:got.length};
  GP.replayData={rep,f:f||"",R,calls:R.calls.slice(),step:R.calls.length};
  GP.msg=err?`Odtworzenie przerwane w kroku ${i}: ${err}`:d>=0?`Odtworzone, ale log rozjeżdża się od linii ${d+1}: „${want[d]}” ≠ „${got[d]||"(brak)"}”.`:`Odtworzono zgłoszenie${rep.opis?` „${rep.opis}”`:""}: ${R.calls.length} kroków, log zgodny. Możesz grać dalej (rywal: bot).`;
  { const C=R.calls.slice(-4).map(c=>c[0]).join(","); GP.nextAfterPend=!!(G.pend&&!G.over&&G.cur===0&&C==="botTurn,endTurn,setActor,benchChecks"); }
  window.GYM_REPLAY=GP.replay; renderGym(); if(G.cur!==0&&!G.over&&!G.pend&&!GP.setup) setTimeout(gpNext,250); }
function gbReplayStep(step){
  const D=GP.replayData; if(!D) return; const R=D.R, tot=D.calls.length, k=Math.max(0,Math.min(tot,step));
  const A=duelSide(R.decks[0]), B=duelSide(R.decks[1]); if(!A||!B) return;
  A.W=B.W=Object.assign({},BOTW_DEF,R.bw||{}); if(R.bwB) B.W=Object.assign({},BOTW_DEF,R.bwB); B.look=R.lookB!=null?R.lookB:(R.lvl==="trudny"?1:0);
  GP.coinMute=true; GP.noFx=true; GP.G=null; GP.log=gpLogNew(); gbClear(); GP.ovHide=false; GP.hint=null; GP.endConfirm=false; clearTimeout(GP.endConfirmT); GP.busy=false; GP.endAfterPend=false; GP.nextAfterPend=false;
  const G=makeGame(A,B,R.seed,GP.log,R.opt||{human:0}); GP.G=G;
  const cut=D.calls.slice(0,k);
  try{ for(let j=0;j<cut.length;j++) gpRecRun(G,cut[j]); }catch(e){ console.error("replay step:",e); }
  GP.coinMute=false; G.setActor(0); gpRecWrap(G,{...R,calls:cut});
  D.step=k; if(GP.replay) GP.replay.krok=k;
  GP.setup=!G.P[0].act&&k===tot; GP.su=null; GP.banT=G.T; GP.seen=G;
  renderGym(); GP.noFx=false; }
/* @if bot_worker */
function gpAfterSetup(){ botWkWarm(); GP.setup=false; GP.G.finishSetup(); if(GP.G.pend){ GP.nextAfterPend=true; renderGym(); return; } gpNext(); } /* bugi-b2: pytanie o mulligan przed 1. turą */
/* @else */
function gpAfterSetup(){ GP.setup=false; GP.G.finishSetup(); if(GP.G.pend){ GP.nextAfterPend=true; renderGym(); return; } gpNext(); } /* bugi-b2: pytanie o mulligan przed 1. turą */
/* @endif */
function gpNext(){ const G=GP.G; if(!G||G.over){ renderGym(); return; }
  G.startTurn(); if(G.over){ renderGym(); return; }
  if(GP.pvp){ G.setActor(G.cur); renderGym(); return; }
  if(G.cur===0){ G.setActor(0); GP.sel=null; renderGym(); return; }
  gpOpponent(); }
async function gpOpponent(){ const G=GP.G; GP.busy=true; GP.skip=false; renderGym();
  await new Promise(r=>setTimeout(r,350));
  if(GP.who!=="bot"&&GP.claudeOk!==false){ const ok=await gpClaudeTurn(); if(!ok){ GP.claudeOk=false; GP.msg="Claude jest niedostępny – rywalem jest teraz bot."; G.botTurn(); } }
/* @if bot_worker */
  else { if(!(await botPlanWait(G))) return; if(GP.anim) await gbBotAnim(G); else G.botTurn(); }
/* @else */
  else if(GP.anim) await gbBotAnim(G); else G.botTurn();
/* @endif */
  if(GP.G!==G){ GP.busy=false; return; }
  gbStEnd(G,!GP.anim,()=>{ GP.busy=false; G.setActor(0); G.benchChecks(); GP.nextAfterPend=!!(G.pend&&!G.over); renderGym(); if(!G.over&&!G.pend) setTimeout(gpNext,250); }); }
async function gpClaudeTurn(){ const G=GP.G; G.setActor(1); let calls=0;
  while(!G.over&&calls<4&&GP.G===G){ calls++; const L=G.legal(); if(!L.length) break;
    let res; try{ const rq=await fetch("api/gym/claude",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:GP.who==="claude-sonnet"?"sonnet":"haiku",stan:G.claudeView(1),akcje:L.map(x=>x.label)})});
      if(!rq.ok) return false; res=await rq.json(); }catch(e){ return false; }
    const want=(res&&res.akcje)||[]; if(res&&res.dlaczego) GP.log.push(`<i>Claude: ${esc(String(res.dlaczego).slice(0,200))}</i>`);
    let ended=false;
    for(const lab of want){ const L2=G.legal(), a=L2.find(x=>x.label===lab); if(!a) continue; const s0=GP.anim?gbOpSnap(G):null; const r=G.act(a.id); while(G.pend) G.autoChoose(); if(r==="end"){ ended=true; break; } renderGym(); if(GP.anim&&!GP.skip) await gbClaudeStep(G,s0); }
    if(ended||!want.length) break; }
  G.setActor(0); return true; }
function gpAct(id){ const G=GP.G; if(!G||GP.busy||GP.cbusy) return; if(GP.pvp&&!GP.pvp._replaying){ GP.hint=null; gbClear(); mpSendMove(["act",id]); return; } GP.endConfirm=false; clearTimeout(GP.endConfirmT); GP.hint=null; const tf=gbTrPre(G,id); let cnf=false; try{ const a0=G.legal().find(x=>x.id===id); cnf=!!(a0&&a0.k==="attack"&&G.P[0].act&&G.stOf(G.P[0].act).sp==="confused"); GB_FX.atk=a0&&a0.k==="attack"?0:null; GB_FX.ab=a0&&a0.k==="ability"&&GP.anim?gbAbInfo(a0.f,G.cur,G):null; }catch(e){ GB_FX.atk=null; GB_FX.ab=null; } GP.coinDefer=[]; let r, cs; try{ r=G.act(id); } finally{ cs=GP.coinDefer||[]; GP.coinDefer=null; } gbClear(); cnf=cnf&&cs.find(c=>c.why==="dezorientacja"); if(cnf&&!cnf.h){ GB_FX.atk=null; GB_FX.st="selfhit"; } /* dezorientacja: reszka = nie ma ataku */
  const fin=()=>{ if(r==="end"&&!G.pend){ gpEndHuman(); return; } if(r==="end") GP.endAfterPend=true; renderGym(); };
  if(!cs.length||GP.skip){ if(tf) setTimeout(()=>gbTrFly(tf),0); fin(); gbAbPost(G); return; }
  gbAbPost(G); GP.cbusy=true; (async()=>{ try{ if(tf){ gbTrFly(tf); await gbWait(1050); } if(cnf) await gbStPre("confused","0:-1"); await gbCoinPlay(cs); } finally{ GP.cbusy=false; } if(GP.G===G) fin(); })(); }
function gpEndHuman(){ const G=GP.G; GP.endAfterPend=false; if(GP.pvp&&!GP.pvp._replaying){ mpSendMove(["end"]); return; } gbStEnd(G,true,()=>{ G.benchChecks(); if(G.over||G.pend){ renderGym(); return; } gpNext(); }); }
function gpChoose(sel){ const G=GP.G, P0=mpGetPend(G); if(!P0) return; const idx=Array.isArray(sel)?sel:[...document.querySelectorAll('#gpPick [data-gpk][aria-pressed="true"]')].map(b=>+b.dataset.i);
  if(idx.length<P0.min||idx.length>P0.max){ toast(P0.min===P0.max?`Wybierz ${P0.min}.`:`Wybierz od ${P0.min} do ${P0.max}.`); return; }
  if(GP.pvp&&!GP.pvp._replaying){ if(mpPendOwner(G)!==gpMeIdx()){ toast(mpPendWaitTxt(G)); return; } mpSendMove(["choose",idx]); return; } G.choose(idx); if(GP.setup){} if(G.pend){ renderGym(); return; } if(GP.endAfterPend){ gpEndHuman(); return; }
  if(GP.nextAfterPend){ GP.nextAfterPend=false; if(!G.over){ setTimeout(gpNext,200); } renderGym(); return; }
  if(G.cur!==0&&!G.over){ setTimeout(gpNext,200); renderGym(); return; } renderGym(); }

function gpSetupHtml(){ setTimeout(gpTrainWhy,0); const my=Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0)); if(!GP.me) GP.me=my.length?"my:"+((DECK&&DECK.id)||my[0].id):"td0";
  const opt=(v,l)=>`<option value="${esc(v)}"${v===GP.me?" selected":""}>${esc(l)}</option>`, opt2=(v,l)=>`<option value="${esc(v)}"${v===GP.opp?" selected":""}>${esc(l)}</option>`;
  return `<div class="gpick"><label class="gside"><span>Grasz talią</span><select id="gpMe"><optgroup label="Talie z Pokédexa">${my.map(d=>opt("my:"+d.id,d.name)).join("")}</optgroup><optgroup label="Talie z turniejów">${TDECKS.map((d,i)=>opt("td"+i,d.name)).join("")}</optgroup></select></label>
   <div class="gvs" aria-hidden="true">VS</div>
   <label class="gside"><span>Talia rywala</span><select id="gpOpp"><optgroup label="Talie z turniejów">${TDECKS.map((d,i)=>opt2("td"+i,d.name)).join("")}</optgroup><optgroup label="Talie z Pokédexa">${my.map(d=>opt2("my:"+d.id,d.name)).join("")}</optgroup></select></label></div>
   <p class="labml">Poziom bota</p>${botLvlHtml()}
/* @if kreator */
   ${GP.msg&&!GP.G?`<p class="hmsg bad" role="alert">${esc(GP.msg)}</p>`:""}
/* @endif */
/* @if pages */
   <button class="btn primary gbig" type="button" data-gpstart style="margin-bottom:8px">${uiIcon("play")} Zacznij partię</button>
   <button class="btn gbig" type="button" data-gptrain id="gpTrain" style="margin-bottom:8px">${uiIcon("speed")} Pojedynek treningowy</button><small class="hint" id="gpTrainWhy" style="display:block;margin:-2px 0 10px">Rekomendacja ładuje się…</small>${pgKodHtml()}`; }
/* @else */
   <button class="btn primary gbig" type="button" data-gpstart style="margin-bottom:8px">${uiIcon("play")} Zacznij partię</button>
   <button class="btn gbig" type="button" data-gptrain id="gpTrain" style="margin-bottom:8px">${uiIcon("speed")} Pojedynek treningowy</button><small class="hint" id="gpTrainWhy" style="display:block;margin:-2px 0 10px">Rekomendacja ładuje się…</small>`; }
/* @endif */

/* p5-battle-academy: leniwe ładowanie Battle Academy 2024 + silnik lekcji dla dziecka */
let BA_DATA=null, BA_ERR="", BA_FREE_ME="ba24-armarouge", BA_FREE_OPP="ba24-pikachu";
async function baEnsure(){
  if(BA_DATA) return BA_DATA;
  try{ const r=await fetch("data/battle-academy.json",{cache:"no-cache"}); if(!r.ok) throw new Error("HTTP "+r.status); BA_DATA=await r.json(); BA_ERR=""; }
  catch(e){ BA_ERR="Nie udało się wczytać Battle Academy ("+e.message+")."; }
  renderGym(); return BA_DATA;
}
function baPrep(raw){
  const match=!/^boss-/.test(raw.k||"")&&(typeof CARDS!=="undefined")&&CARDS.find(x=>x&&x.n===raw.n&&x.p&&x.p.length);
  if(match) return match; /* karty bossów mają czasem nazwę prawdziwej karty (Misty's Psyduck), więc nigdy nie szukamy ich po nazwie */
  const c=Object.assign({basicE:raw.c==="E"&&raw.sub==="Basic",_prizes:raw.ex?2:1},raw);
  const ab=(c.ab||[]).map(a=>a.e||"").join(" "), at=(c.at||[]).map(a=>a.e||"").join(" ");
  c._tx=[c.e||"",ab,at].join(" "); c._sup=c.c==="P"?ab:(c.e||"");
  c._S=parseSim(c); xSim(c); c._roles=ROLES.filter(r=>r.re.test(c._sup)).map(r=>r.id); c._atks=(c.at||[]).map(parseAtk);
  const b=c._atks.reduce((m,a)=>a.dmg>m.dmg?a:m,{dmg:0,cost:[],need:[]}); c._dmg=b.dmg; c._best=b; c._need=b.need||[]; c._cost=b.cost.length;
  if(c.basicE){ const m=c.n.match(/^Basic (\w+) Energy$/); c._etype=m?m[1]:(c.t||[])[0]; }
  if(c.c==="E") eProv(c);
  if(typeof PRINTS!=="undefined"&&!PRINTS[c.k]) PRINTS[c.k]={id:c.k,k:c.k,s:"BA24",n:c.n,im:""};
  if(typeof SETS!=="undefined"&&!SETS["BA24"]) SETS["BA24"]={c:"BA24",n:"Battle Academy 2024"};
  c.p=[c.k]; c.prints=[c.k];
  return c;
}
function baSide(deckId){
  const d=BA_DATA&&BA_DATA.decks.find(x=>x.id===deckId); if(!d) return null;
  const list=d.ordered.map(k=>{ const c=BA_DATA.cards[k]; return c?baPrep(c):null; }).filter(Boolean);
  const star=list.find(c=>c.ex)||list.find(c=>c.c==="P")||null;
  return {name:d.name,list,star,X:{line:star?[star.n]:[],lineIdx:star?{[star.n]:0}:{},L:star?1:0,need:[],cost:0},n:list.length};
}
function baFilterLegal(G, allL){
  const me=G.P[0], T=G.T;
  const pick=fn=>{ const f=allL.filter(fn); return f.length?f:null; };
  if(T<=1){
    if(me.att!==T) return pick(a=>a.k==="energy"&&a.f===me.act)||pick(a=>a.k==="energy");
    if(me.bench.length===0) return pick(a=>a.k==="bench"&&me.hand[a.hi]&&me.hand[a.hi].n==="Growlithe")||pick(a=>a.k==="bench");
    return pick(a=>a.k==="end");
  }
  if(T<=3){
    if(me.sup!==T){ const sup=pick(a=>a.k==="trainer"&&me.hand[a.hi]&&me.hand[a.hi].sub==="Supporter"); if(sup) return sup; }
    const evo=pick(a=>a.k==="evolve"&&me.hand[a.hi]&&me.hand[a.hi].n==="Armarouge ex")||pick(a=>a.k==="evolve");
    if(evo) return evo;
    if(me.att!==T) return pick(a=>a.k==="energy"&&a.f===me.act)||pick(a=>a.k==="energy");
    const atk=pick(a=>a.k==="attack"); if(atk) return atk;
    return pick(a=>a.k==="end");
  }
  return null;
}
function baStart(mode, meId, oppId){
  if(!BA_DATA){ baEnsure().then(()=>BA_DATA&&baStart(mode,meId,oppId)); return; }
  if(!flowGotowe(()=>baStart(mode,meId,oppId))) return;
  const A=baSide(meId||"ba24-armarouge"), B=baSide(oppId||"ba24-pikachu");
  if(!A||!B){ toast("Brak talii Battle Academy."); return; }
  GP.who="bot"; GP.lvl="latwy"; B.W=botLvlW("latwy"); B.look=0;
  GP.camp=null; GP.pvp=null; GP.rec=null; /* wygrana w Battle Academy nie zalicza przerwanej walki Przygody; nagranie poprzedniej partii nie zostaje */
  const isLesson=(mode==="lesson"), opt={human:0, noShuffle:isLesson, first:isLesson?0:null};
  const seed=isLesson?20240101:Math.floor(Math.random()*1e9);
  GP.G=null; GP.log=gpLogNew(); gbClear(); GP.ovHide=false; GP.banT=-1; GP.msg=""; GP.saved=false; GP.replay=null; GP.replayData=null; GP.hint=null; GP.endConfirm=false; clearTimeout(GP.endConfirmT);
  GP.ba=isLesson?{mode:"lesson",free:false}:null;
  const G=makeGame(A,B,seed,GP.log,opt);
  if(isLesson){
    const _origLegal=G.legal.bind(G);
    G.legal=()=>{ const allL=_origLegal(); if(!GP.ba||GP.ba.free||GP.setup||G.over) return allL; return baFilterLegal(G,allL)||allL; };
  }
  GP.G=G;
  GYM.tab="play";
  const me=G.P[0], bs=me.hand.filter(G.isSetA);
  GP.setup=true; GP.su=null; G.setupSide(G.P[1]);
  if(bs.length===1){ G.setupSide(me,bs[0]); gpAfterSetup(); } else renderGym();
}
function baCoachHtml(G){
  if(!GP.ba||GP.ba.free||!G) return "";
  if(G.over){
    try{ localStorage.setItem("ptcg-ba-done","1"); }catch(e){}
    return `<div id="baCoach" style="margin:6px 0 10px;padding:12px 14px;border-radius:12px;border:2px solid #2e8b57;background:var(--surface);line-height:1.45">
      <strong>${uiIcon("grad")} Brawo! Lekcja Battle Academy ukończona!</strong><br>
      Znasz już setup, Energię (1 na turę), Ławkę, zakaz Supportera i ataku w 1. turze, ewolucję, Supportera (1 na turę) i Nagrody (2 za Pokémona <em>ex</em>)!
    </div>`;
  }
  const me=G.P[0], T=G.T;
  let step="", tip="", locked=true;
  if(GP.setup){
    step="Krok 1/7 · Setup (przygotowanie stołu)";
    tip="Masz 7 kart na ręce. Wybierz <strong>Charcadeta</strong> jako <strong>Aktywnego Pokémona</strong> (na środku) — gra automatycznie odłoży 6 kart Nagród.";
  } else if(T<=1){
    if(me.att!==T){
      step="Krok 2/7 · Przyłącz 1 Energię na turę";
      tip="W każdej turze możesz przyłączyć <strong>tylko 1 Energię</strong>. Pozostałe akcje są teraz zablokowane — kliknij podświetloną <strong>Basic Fire Energy</strong> i przyłącz ją do Aktywnego Pokémona.";
    } else if(me.bench.length===0){
      step="Krok 3/7 · Wystaw Pokémona na Ławkę";
      tip="Pokémony <strong>Basic</strong> możesz wystawiać na Ławkę (do 5 sztuk), żeby mieć zapas. Kliknij podświetlonego <strong>Growlithe'a</strong> i wystaw go na Ławkę!";
    } else {
      step="Krok 4/7 · Koniec 1. tury (bez ataku i Supportera)";
      tip="Gracz, który zaczyna partię, <strong>nie może w 1. turze zagrać Supportera ani zaatakować</strong>. Kliknij teraz <strong>Zakończ turę</strong> — zobaczysz ruch rywala!";
    }
  } else if(T<=3){
    if(me.sup!==T && me.hand.some(c=>c&&c.sub==="Supporter")){
      step="Krok 5/7 · Supporter (1 na turę)";
      tip="Od 2. tury możesz zagrać <strong>1 kartę Supportera na turę</strong>. Kliknij podświetlone <strong>Friends in Paldea</strong>, żeby dobrać 3 nowe karty!";
    } else if(me.hand.some(c=>c&&c.c==="P"&&c.ev)){
      step="Krok 6/7 · Ewolucja (od 2. tury!)";
      tip="Twój Pokémon jest w grze od poprzedniej tury, więc możesz go teraz <strong>ewoluować</strong>! Kliknij podświetloną ewolucję (np. <strong>Armarouge ex</strong>) i nałóż ją na Pokémona.";
    } else if(me.att!==T){
      step="Krok 6/7 · Kolejna Energia (1 na turę)";
      tip="W nowej turze znów możesz przyłączyć <strong>1 Energię</strong>! Kliknij podświetloną <strong>Basic Fire Energy</strong> i dołącz ją do Aktywnego Pokémona.";
    } else {
      step="Krok 7/7 · Atak, Słabość (×2) i 2 Nagrody za ex!";
      tip="Kliknij swojego Aktywnego Pokémona i wybierz <strong>atak</strong> (albo <strong>Zakończ turę</strong>, jeśli potrzebujesz jeszcze 1 Energii). Za zwykłego Pokémona bierzesz <strong>1 Nagrodę</strong>, a za <strong>ex</strong> aż <strong>2 Nagrody</strong>!";
    }
  } else {
    locked=false;
    step="Pełna swoboda! Graj dalej do 6 Nagród";
    tip="Wszystkie akcje są już odblokowane! Pamiętaj: 1 Energia/turę, 1 Supporter/turę, dowolnie wiele Itemów (<strong>Potion</strong>, <strong>Switch</strong>, <strong>Energy Search</strong>).";
  }
  return `<div id="baCoach" style="margin:6px 0 10px;padding:10px 14px;border-radius:12px;border:2px solid ${locked?'#c84321':'#2e8b57'};background:var(--surface);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;line-height:1.4">
    <div style="flex:1 1 240px"><strong>${uiIcon("grad")} ${step}</strong>${locked?' <span style="font-size:.82em;opacity:.8">(prowadzenie za rękę)</span>':''}<br><span>${tip}</span></div>
    <button type="button" class="btn" style="flex:0 0 auto" onclick="GP.ba.free=true;renderGym()">Graj dalej sam</button>
  </div>`;
}
function gymBaHtml(){
  if(!BA_DATA&&!BA_ERR){ baEnsure(); return `<section class="dksec"><p class="loading">Wczytuję Battle Academy 2024…</p></section>`; }
  if(BA_ERR) return `<section class="dksec"><p>${esc(BA_ERR)}</p><button class="btn" onclick="BA_ERR='';baEnsure()">Spróbuj ponownie</button></section>`;
  let done=false; try{ done=localStorage.getItem("ptcg-ba-done")==="1"; }catch(e){}
  const opts=BA_DATA.decks.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join("");
  return `<section class="dksec" style="max-width:760px;margin:0 auto;display:flex;flex-direction:column;gap:14px">
    <div style="padding:14px 16px;border-radius:14px;border:1px solid var(--line);background:var(--surface)">
      <h3 style="margin:0 0 6px">${uiIcon("grad")} Battle Academy 2024 — nauka gry krok po kroku ${done?`<span style="color:#2e8b57;font-size:.85em">${uiIcon("check")} ukończono</span>`:''}</h3>
      <p style="margin:0 0 12px;opacity:.9">Idealne na start dla dziecka: ponumerowane talie (<strong>Armarouge ex</strong> vs <strong>Pikachu ex</strong>) bez losowego tasowania i dymek trenera po polsku, który tłumaczy każdą zasadę po kolei.</p>
      <button type="button" class="btn" style="background:#c84321;color:#fff;border-color:#c84321;font-weight:700;padding:10px 16px" onclick="baStart('lesson','ba24-armarouge','ba24-pikachu')">${uiIcon("play")} Zacznij lekcję z trenerem</button>
    </div>
    <div style="padding:14px 16px;border-radius:14px;border:1px solid var(--line);background:var(--surface)">
      <h3 style="margin:0 0 8px">${uiIcon("retro")} Gra swobodna (bot „Uczeń”)</h3>
      <p style="margin:0 0 10px;opacity:.9">Wybierz dowolną z 3 talii z pudełka Battle Academy 2024 i zagraj normalną partię z tasowaniem przeciwko łagodnemu botowi.</p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
        <label>Twoja talia: <select onchange="BA_FREE_ME=this.value">${opts}</select></label>
        <label>Rywal: <select onchange="BA_FREE_OPP=this.value">${BA_DATA.decks.map(d=>`<option value="${d.id}"${d.id===BA_FREE_OPP?' selected':''}>${esc(d.name)}</option>`).join("")}</select></label>
        <button type="button" class="btn" onclick="baStart('free',BA_FREE_ME,BA_FREE_OPP)">${uiIcon("swords")} Zagraj swobodnie</button>
      </div>
    </div>
  </section>`;
}


/* mp-6ac: Multiplayer 4 pokoje (serwer /api/gym/rooms* + GitHub Pages X-Kod) */
const MP_NAMES={"1":"🏔️ Pewter Gym","2":"💧 Cerulean Gym","3":"⚡ Vermilion Gym","4":"🏆 Indigo Plateau"}; /* mp-room-names */
const mpName=id=>MP_NAMES[String(id)]||("Pokój "+id);
const MP = {
/* @if pages */
  base: "https://gym-zbieracz.blange333.workers.dev/rooms",
/* @else */
  base: "/api/gym/rooms",
/* @endif */
  rooms: null,
  room: null,
  rid: null,
  seat: null,
  token: null,
  seq: 0,
  nick: (function(){ try{ return localStorage.getItem("ptcg-mp-nick")||"Gracz"; }catch(e){ return "Gracz"; } })(),
  deck: "",
  timer: null,
  busy: false,
  err: "",
  setupDone: false
};
function mpHeaders(){
  const h = {"Content-Type":"application/json"};
  if(MP.token) h["X-Seat-Token"] = MP.token;
/* @if pages */
  try{ const kod = localStorage.getItem(PG_KOD); if(kod) h["X-Kod"] = kod; }catch(e){}
/* @else */
  try{ const kod = localStorage.getItem("ptcg-pages-kod"); if(kod) h["X-Kod"] = kod; }catch(e){}
/* @endif */
  return h;
}
/* @if !mp2 */
async function mpApi(path, method, body){
  const opt = {method: method||"GET", headers: mpHeaders()};
  if(body!==undefined) opt.body = JSON.stringify(body);
  try{
    const r = await fetch(MP.base + path, opt);
    const data = await r.json().catch(()=>({error:"bad_json"}));
    return {ok: r.ok, status: r.status, data};
  }catch(e){
    return {ok:false, status:0, data:{error:"network", message:"Brak połączenia z serwerem Multiplayer."}};
  }
}
/* @endif */
function mpStopPoll(){ if(MP.timer){ clearTimeout(MP.timer); MP.timer=null; } }
/* @if !mp2 */
function mpSchedulePoll(){
  mpStopPoll();
  if(typeof document!=="undefined" && document.visibilityState==="hidden") return;
  if(GYM.tab!=="mp" && !GP.pvp) return;
  let ms = 4500;
  if(GP.pvp && MP.room){
    if(MP.room.status==="setup") ms = 1500;
    else if(MP.room.status==="playing"){
      const po = GP.G ? mpPendOwner(GP.G) : null;
      const myTurn = GP.G && (po!=null ? po===MP.seat : GP.G.cur===MP.seat);
      ms = myTurn ? 15000 : 1500; // oszczędny polling: własna tura = tylko heartbeat 15s
    }
  }
  MP.timer = setTimeout(mpPollOnce, ms);
}
/* @endif */
if(typeof document!=="undefined"){
  document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible") mpPollOnce(); else mpStopPoll(); });
}
/* @if !mp2 */
async function mpRefreshRooms(){
  const r = await mpApi("", "GET");
  if(r.ok && r.data.rooms){ MP.rooms = r.data.rooms; MP.err = ""; }
  else MP.err = "Błąd pokoi (" + (r.data.error||r.status) + ")";
  renderGym(); mpSchedulePoll();
}
/* @endif */
/* @if !mp2 */
async function mpJoin(rid){
  if(MP.busy) return; MP.busy = true;
  try{
    const dv = MP.deck || GP.me || "td0";
    const dobj = gpDeckObj(dv);
    if(!dobj){ MP.err = "Najpierw wybierz talię (brak załadowanych talii)."; renderGym(); return; }
    try{ localStorage.setItem("ptcg-mp-nick", MP.nick); }catch(e){}
    const r = await mpApi("/"+rid+"/join", "POST", {nick: MP.nick, deck_name: dobj.name, deck_obj: dobj});
    if(!r.ok){ toast("Nie udało się dołączyć: "+(r.data.error||r.status)); await mpRefreshRooms(); return; }
    MP.rid = rid; MP.seat = r.data.seat; MP.token = r.data.seat_token; MP.room = r.data.room; MP.seq = 0; MP.setupDone = false;
    renderGym(); mpSchedulePoll();
  } finally { MP.busy = false; }
}
/* @endif */
/* @if !mp2 */
async function mpToggleReady(){
  if(!MP.rid||!MP.token||MP.busy) return; MP.busy = true;
  try{
    const meP = (MP.room&&MP.room.players||[]).find(x=>x.seat===MP.seat);
    const next = !(meP&&meP.ready);
    const r = await mpApi("/"+MP.rid+"/ready", "POST", {ready: next});
    if(r.ok && r.data.room){ MP.room = r.data.room; mpSyncRoom(); }
    renderGym(); mpSchedulePoll();
  } finally { MP.busy = false; }
}
/* @endif */
/* @if !mp2 */
async function mpLeave(){
  mpStopPoll();
  if(MP.rid&&MP.token) await mpApi("/"+MP.rid+"/leave", "POST", {});
  MP.rid=null; MP.seat=null; MP.token=null; MP.room=null; MP.seq=0; MP.setupDone=false; GP.pvp=null; GP.G=null;
  GYM.tab="mp"; await mpRefreshRooms();
}
/* @endif */
/* @if !mp2 */
async function mpRematch(){
  if(!MP.rid||!MP.token) return;
  const r = await mpApi("/"+MP.rid+"/rematch", "POST", {});
  if(r.ok && r.data.room){ MP.room=r.data.room; MP.seq=0; MP.setupDone=false; GP.pvp=null; GP.G=null; GYM.tab="mp"; renderGym(); mpSchedulePoll(); }
}
/* @endif */
function mpGetPend(G){
  return (G && G.pend) || (GP.pvp && GP.pvp.pend) || null;
}
/* Które miejsce (0 lub 1) jest właścicielem bieżącego wyboru G.pend / GP.pvp.pend. */
function mpPendOwner(G){
  const P0 = mpGetPend(G);
  if(!P0) return null;
  if(P0.p===0 || P0.p===1) return P0.p;
  if(P0.who===0 || P0.who===1) return P0.who;
  if(P0.side===0 || P0.side===1) return P0.side;
  return G ? G.cur : null;
}
function mpPendWaitTxt(G){
  const P0 = mpGetPend(G);
  const isPoke = !!(P0 && ((P0.options||[]).some(o=>o&&o.f) || /Pokémon|Aktywn/i.test(P0.title||"")));
  return isPoke ? "Rywal wybiera Pokémona…" : "Rywal podejmuje decyzję…";
}
function mpStSnap(G){
  if(!G || !G.P) return [null, null];
  return G.P.map(p=>{
    const f = p && p.act;
    if(!f || !f.c) return null;
    const s = G.stOf(f);
    return {name: f.c.n, dmg: f.dmg, sp: s.sp||null, poison: !!s.poison, burn: !!s.burn};
  });
}
function mpStLabel(kind){
  if(typeof GB_ST_TXT!=="undefined" && GB_ST_TXT[kind]) return GB_ST_TXT[kind];
  const fb = {poison:"☠️ Trucizna",burn:"🔥 Oparzenie",asleep:"💤 Sen",still:"💤 Śpi dalej",wake:"☀️ Budzi się!",confused:"💫 Dezorientacja",selfhit:"💫 Trafia siebie!",paralyzed:"⚡ Paraliż",paroff:"⚡ Paraliż mija",burnon:"🔥 Dalej się pali",burnoff:"💨 Oparzenie mija"};
  return fb[kind] || kind;
}
/* Odtwarzanie efektów stanów specjalnych w MP — wyłącznie warstwa UI (zero zmian w G ani RNG). */
function mpStCollect(G, pre, logLen0, mode, cur0){
  const L = GP.log || [], out = [], me = gpMeIdx();
  const lines = L.slice(logLen0).map(plain);
  const used = {poison:new Set(), burn:new Set(), burnFlip:new Set(), sleepFlip:new Set(), par:new Set()};
  const matchSeat = (key, pred)=>{
    for(const i of [0, 1]){
      if(used[key].has(i)) continue;
      if(pre[i] && pred(pre[i])){ used[key].add(i); return i; }
    }
    return null;
  };
  const pushEv = (kind, seat, text, dmg)=>{
    const rel = seat!=null ? (seat===me ? 0 : 1) : -1;
    out.push({kind, seat, rel, key: rel>=0 ? rel+":-1" : "", label: mpStLabel(kind), text: text || mpStLabel(kind), dmg: dmg||0});
  };
  for(const ln of lines){
    let m;
    if((m = ln.match(/^(.+?) – trucizna: (\d+) obrażeń\.?$/))){
      const seat = matchSeat("poison", s=>s.poison && s.name===m[1]) ?? matchSeat("poison", s=>s.poison);
      pushEv("poison", seat, `☠️ ${m[1]}: trucizna (−${m[2]})`, +m[2]);
    } else if((m = ln.match(/^(.+?) – oparzenie: (\d+) obrażeń\.?$/))){
      const seat = matchSeat("burn", s=>s.burn && s.name===m[1]) ?? matchSeat("burn", s=>s.burn);
      pushEv("burn", seat, `🔥 ${m[1]}: oparzenie (−${m[2]})`, +m[2]);
    } else if((m = ln.match(/^(.+?): oparzenie mija\.$/))){
      const seat = pre.findIndex(s=>s&&s.burn&&s.name===m[1]);
      if(seat>=0) used.burnFlip.add(seat);
      pushEv("burnoff", seat>=0?seat:null, `💨 ${m[1]}: oparzenie mija`);
    } else if(/^Rzut monetą \(oparzenie\): reszka/.test(ln)){
      const seat = matchSeat("burnFlip", s=>s.burn);
      pushEv("burnon", seat, `🔥 ${seat!=null&&pre[seat]?pre[seat].name+": ":""}dalej się pali`);
    } else if((m = ln.match(/^(.+?) budzi się\.$/))){
      const seat = pre.findIndex(s=>s&&s.sp==="asleep"&&s.name===m[1]);
      if(seat>=0) used.sleepFlip.add(seat);
      pushEv("wake", seat>=0?seat:null, `☀️ ${m[1]} budzi się!`);
    } else if(/^Rzut monetą \(sen\): reszka/.test(ln)){
      const seat = matchSeat("sleepFlip", s=>s.sp==="asleep");
      pushEv("still", seat, `💤 ${seat!=null&&pre[seat]?pre[seat].name+": ":""}śpi dalej`);
    } else if((m = ln.match(/^(.+?) nie jest już sparaliżowany\.$/))){
      const seat = matchSeat("par", s=>s.sp==="paralyzed" && s.name===m[1]) ?? matchSeat("par", s=>s.sp==="paralyzed");
      pushEv("paroff", seat, `⚡ ${m[1]}: paraliż mija`);
    } else if((m = ln.match(/^(.+?) jest zdezorientowany – reszka[:,]\s*(\d+) obrażeń/))){
      pushEv("selfhit", cur0, `💫 ${m[1]} trafia siebie (−${m[2]})`, +m[2]);
    }
  }
  if(mode==="act"){
    const post = mpStSnap(G);
    for(const i of [0, 1]){
      const a = pre[i], b = post[i];
      if(!a || !b || a.name!==b.name) continue;
      if(!a.poison && b.poison) pushEv("poison", i, `☠️ ${b.name}: trucizna`);
      if(!a.burn && b.burn) pushEv("burn", i, `🔥 ${b.name}: oparzenie`);
      if(a.sp!==b.sp && b.sp) pushEv(b.sp, i, `${mpStLabel(b.sp)}: ${b.name}`);
    }
  }
  if(out.length && GP.pvp){
    GP.pvp.stLog = (GP.pvp.stLog || []).concat(out).slice(-40);
    GP.pvp.stCap = {text: out.map(e=>e.text).join(" · "), t: Date.now()};
    mpStPlay(out);
  }
  return out;
}
function mpStPlay(events){
  if(!events || !events.length || GP.noFx || GP.coinMute || GP.skip) return;
  try{
    if(typeof toast==="function"){
      const msg = events.map(e=>e.text).filter(Boolean).join(" · ");
      if(msg) toast(msg);
    }
  }catch(e){}
  const hasBoard = typeof gbStFx==="function" && typeof gbLiveBoard==="function" && !!gbLiveBoard();
  if(!hasBoard) return;
  const last = events[events.length-1];
  if(typeof GB_FX!=="undefined" && last) GB_FX.st = last.kind;
  events.forEach((ev, idx)=>{
    if(!ev.key) return;
    setTimeout(()=>{
      try{
        if(GP.pvp && !GP.skip && !GP.noFx && gbLiveBoard()) gbStFx(ev.kind, ev.key);
      }catch(e){}
    }, idx * 450);
  });
}
function mpSnapOpp(G, seat){
  const o = G && G.P && G.P[seat];
  if(!o) return null;
  return {
    i: seat,
    name: o.name,
    act: o.act,
    bench: o.bench.slice(),
    dmg: new Map([o.act, ...o.bench].filter(Boolean).map(f=>[f, f.dmg]))
  };
}
/* Jeśli silnik w trybie pvp wywołał bota promote() zamiast wyboru właściciela (np. pushD, swopp, whirlDo, biteDo),
   cofnij tymczasowo auto-wybór i otwórz prawdziwe okno wyboru dla właściciela Pokémonów (zero RNG, deterministycznie na obu urządzeniach). */
function mpInterceptOppPromote(G, oSnap, logLen0){
  if(!GP.pvp || !oSnap || G.over || G.pend || GP.pvp.pend) return false;
  if(!oSnap.act || oSnap.bench.length < 2) return false;
  const o = G.P[oSnap.i];
  if(!o || !o.act || o.act === oSnap.act || !oSnap.bench.includes(o.act)) return false;
  if(o.act.dmg !== oSnap.dmg.get(o.act)) return false;
  const lines = (GP.log || []).slice(logLen0).map(plain);
  const pref = oSnap.name + ": nowy Aktywny ";
  if(!lines.some(l=>l.startsWith(pref))) return false;
  if(lines.some(l=>/nowy Aktywny .* dostaje \d+/.test(l))) return false;
  const wasPushed = o.bench.includes(oSnap.act);
  const wasKOd = !wasPushed && oSnap.act.c && o.discard.includes(oSnap.act.c);
  if(!wasPushed && !wasKOd) return false;
  o.act = null;
  o.bench = oSnap.bench.slice();
  GP.pvp.pend = {
    title: "Wybierz nowego Aktywnego Pokémona",
    options: oSnap.bench.map(f=>({f, c:f.c})),
    min: 1,
    max: 1,
    p: oSnap.i,
    _mpKind: "promote",
    _pushed: wasPushed ? oSnap.act : null,
    _seat: oSnap.i
  };
  return true;
}
function mpEndTurnSt(G){
  const L = GP.log, pre = mpStSnap(G), len0 = L ? L.length : 0, cur0 = G.cur;
  const own = L && Object.prototype.hasOwnProperty.call(L, "push"), orig = L && L.push;
  const used = new Set(), me = gpMeIdx(), prevWho = GP._coinWho;
  const pickWho = why=>{
    const key = why==="sen" ? "asleep" : "burn";
    for(const i of [0, 1]){
      const s = pre[i];
      if(s && !used.has(key+i) && (key==="burn" ? s.burn : s.sp==="asleep")){
        used.add(key+i);
        return i;
      }
    }
    return null;
  };
  if(L){
    L.push = function(...a){
      const s = a[a.length-1];
      let saved = false;
      if(typeof s==="string"){
        const m = s.match(/^Rzut monetą \((sen|oparzenie)\):/);
        if(m){
          const owner = pickWho(m[1]);
          if(owner!=null){ GP._coinWho = owner===me ? 0 : 1; saved = true; }
        }
      }
      try{ return orig.apply(this, a); }
      finally{ if(saved) GP._coinWho = prevWho; }
    };
  }
  try{ G.endTurn(); }
  finally{
    if(L){ if(own) L.push = orig; else delete L.push; }
    GP._coinWho = prevWho;
  }
  mpStCollect(G, pre, len0, "checkup", cur0);
}
function mpInitLocalGame(room){
  const A = duelSide(room.decks[0]), B = duelSide(room.decks[1]);
  GP.who = "pvp"; GP.ba = null; GP.G = null; GP.log = gpLogNew(); gbClear(); GP.ovHide = false; GP.msg = ""; GP.saved = false;
  const G = makeGame(A, B, room.seed, GP.log, {human: MP.seat, pvp: true});
  for(const q of room.players||[]) if(G.P[q.seat] && q.nick) G.P[q.seat].name = String(q.nick); /* w logu i nagłówku imiona graczy zamiast nazw talii */
  GP.camp = null; GP.G = G; GP.setup = true; GP.pvp = {rid: MP.rid, seat: MP.seat, seed: room.seed, _replaying: false, etap: null, pend: null, stLog: [], stCap: null}; GP.su = null; GP.busy = false; GP.cbusy = false; GP.skip = false; GP.replay = null;
  MP.seq = 0; MP.setupDone = false;
  GYM.tab = "play";
}
function mpSendSetup(actIdx, bench){
  if(!GP.pvp||MP.setupDone) return;
  MP.setupDone = true; GP.su = null;
  MP.setupCall = ["setup", MP.seat, actIdx, bench||[]]; MP.setupT = Date.now(); MP.gotowy = false;
  mpSendMove(MP.setupCall);
}
/* po ruchu: koniec tury → wybór nowych Aktywnych → początek następnej tury. Każdy krok czeka na wybory gracza (G.pend / GP.pvp.pend), więc oba urządzenia idą tak samo */
function mpDalej(){
  const G = GP.G, V = GP.pvp;
  for(let k=0; k<6 && V.etap && !G.over && !mpGetPend(G); k++){
    if(V.etap==="koniec"){ V.etap = "start"; mpEndTurnSt(G); }
    else { G.benchChecks(); if(G.over || mpGetPend(G)) return; V.etap = null; G.startTurn(); }
  }
  if(!G.over && !mpGetPend(G)) G.setActor(G.cur);
}
function mpApplyCall(rec){
  const G = GP.G; if(!G) return;
  const c = rec.call; if(!c||!c.length) return;
  GP.pvp._replaying = true;
  try{
    if(c[0]==="setup"){
      const s = c[1], ai = c[2], bi = c[3]||[];
      const p = G.P[s];
      G.setupSide(p, p.hand[ai]||p.hand.find(G.isSetA), bi.map(i=>p.hand[i]).filter(Boolean));
      if(G.P[0].act && G.P[1].act){
        GP.setup = false; G.finishSetup(); GP.pvp.etap = "start"; mpDalej();
      }
    } else if(c[0]==="act"){
      if(GP.pvp.pend) GP.pvp.pend = null;
      G.setActor(G.cur);
      let abI=null; try{ if(GP.anim){ const a0=G.legal().find(x=>x.id===c[1]); if(a0&&a0.k==="ability") abI=gbAbInfo(a0.f,G.cur,G); } }catch(e){}
      const pre = mpStSnap(G), len0 = GP.log ? GP.log.length : 0, cur0 = G.cur;
      const oSnap = mpSnapOpp(G, 1 - cur0);
      const prevWho = GP._coinWho;
      GP._coinWho = cur0===gpMeIdx() ? 0 : 1;
      let r;
      try{ r = G.act(c[1]); }
      finally{ GP._coinWho = prevWho; }
      mpStCollect(G, pre, len0, "act", cur0);
      mpInterceptOppPromote(G, oSnap, len0);
      if(abI) setTimeout(()=>gbAbPlay(abI,G),0);
      if(r==="end") GP.pvp.etap = "koniec"; mpDalej();
    } else if(c[0]==="choose"){
      const pp = GP.pvp.pend;
      if(pp && pp._mpKind==="promote" && !G.pend){
        GP.pvp.pend = null;
        const idx = Array.isArray(c[1]) ? c[1] : [];
        const pickOpt = pp.options[idx[0]] || pp.options[0];
        const p = G.P[pp._seat];
        if(p && pickOpt){
          const chosen = pickOpt.f;
          p.act = chosen;
          p.bench = pp.options.map(o=>o.f).filter(x=>x!==chosen);
          if(pp._pushed) p.bench.push(pp._pushed);
          if(GP.log) GP.log.push(`${esc(p.name)}: nowy Aktywny ${esc(chosen.c.n)}.`);
        }
        mpDalej();
      } else {
        G.choose(c[1]);
        mpDalej();
      }
    } else if(c[0]==="end"){
      GP.pvp.etap = "koniec"; mpDalej();
    } else if(c[0]==="forfeit"){
      toast(c[1]===MP.seat ? "Poddałeś partię." : "Rywal opuścił pokój — wygrywasz walkowerem!");
    }
  } finally { GP.pvp._replaying = false; }
}
function mpSyncRoom(){
  const rm = MP.room; if(!rm) return;
  /* rewanż: rywal kliknął „Jeszcze raz” albo zaczęła się nowa partia (inne ziarno), więc stara schodzi ze stołu także u nas */
  if(GP.pvp && (rm.status==="waiting" || rm.status==="lobby" || (rm.seed && GP.pvp.seed && rm.seed!==GP.pvp.seed))){ GP.pvp = null; GP.G = null; GP.su = null; MP.seq = 0; MP.setupDone = false; MP.setupCall = null; MP.gotowy = false; GYM.tab = "mp"; if(rm.seed) rm.calls = []; }
  if((rm.status==="setup"||rm.status==="playing") && !GP.pvp && rm.decks && rm.decks[0] && rm.decks[1]){
    if(!flowGotowe(mpSyncRoom)) return;
    mpInitLocalGame(rm);
  }
  if(GP.pvp && rm.calls && rm.calls.length){
    for(const rec of rm.calls){
      if(rec.seq > MP.seq){ mpApplyCall(rec); MP.seq = rec.seq; }
    }
  }
  if(GP.pvp && GP.G && GP.G.over && rm.status==="playing" && MP.seat===0){
    mpApi("/"+MP.rid+"/move", "POST", {expected_seq: MP.seq, call: ["over", GP.G.over.w, GP.G.over.why||"prizes"]});
  }
}
/* @if !mp2 */
async function mpSendMove(call){
  if(!MP.rid||!MP.token) return;
  const r = await mpApi("/"+MP.rid+"/move", "POST", {expected_seq: MP.seq, call});
  if(r.status===409 && r.data.calls){
    for(const rec of r.data.calls){ if(rec.seq>MP.seq){ mpApplyCall(rec); MP.seq=rec.seq; } }
    renderGym(); mpSchedulePoll(); return;
  }
  if(r.ok && r.data.room){ MP.room = r.data.room; mpSyncRoom(); renderGym(); mpSchedulePoll(); }
}
/* @endif */
/* @if !mp2 */
async function mpPollOnce(){
  if(MP.rid){
    const r = await mpApi("/"+MP.rid+"?since="+MP.seq, "GET");
    if(r.ok && r.data.room){ MP.room = r.data.room; mpSyncRoom(); renderGym(); }
  } else if(GYM.tab==="mp"){
    await mpRefreshRooms(); return;
  }
  mpSchedulePoll();
}
/* @endif */
/* @if !mp2 */
function mpBannerHtml(){
  if(!GP.pvp||!MP.room) return "";
  const G = GP.G, rm = MP.room;
  let txt = "";
  if(rm.status==="setup"){
    if(!MP.setupDone){
      const me = G.P[MP.seat];
      const btns = me.hand.map((c,i)=>c&&G.isSetA(c)?`<button type="button" class="btn" style="margin:2px" onclick="mpSendSetup(${i})">${esc(c.n)}</button>`:"").join("");
      txt = `<strong>${uiIcon("users")} ${mpName(MP.rid)} · Tajny Setup:</strong> wybierz swojego Aktywnego Pokémona: ${btns}`;
    } else txt = `<strong>${uiIcon("users")} ${mpName(MP.rid)}:</strong> ${uiIcon("hourglass")} Czekam aż rywal wybierze swojego Aktywnego Pokémona…`;
  } else if(rm.status==="finished"){
    const win = rm.winner===MP.seat;
    txt = `<strong>${uiIcon("users")} ${mpName(MP.rid)} · Koniec (${win?"Wygrana!":"Przegrana"})</strong> <button type="button" class="btn" onclick="mpRematch()">${uiIcon("refresh")} Rewanż</button> <button type="button" class="btn" onclick="mpLeave()">Wyjdź</button>`;
  } else if(G && mpGetPend(G) && mpPendOwner(G)!==MP.seat){
    txt = `<strong>${uiIcon("users")} ${mpName(MP.rid)}:</strong> ${uiIcon("hourglass")} ${mpPendWaitTxt(G)}`;
  } else if(G && mpGetPend(G) && mpPendOwner(G)===MP.seat){
    txt = `<strong>${uiIcon("users")} ${mpName(MP.rid)}:</strong> ${uiIcon("check")} Twój wybór!`;
  } else if(G && G.cur!==MP.seat){
    txt = `<strong>${uiIcon("users")} ${mpName(MP.rid)}:</strong> ${uiIcon("hourglass")} Tura rywala — czekam na ruch…`;
  } else {
    txt = `<strong>${uiIcon("users")} ${mpName(MP.rid)}:</strong> ${uiIcon("check")} Twoja tura!`;
  }
  return `<div id="mpBar" style="margin:6px 0 8px;padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between">
    <div>${txt}</div>
    <button type="button" class="btn" onclick="mpLeave()">Opuść / Poddaj się</button>
  </div>`;
}
/* @endif */
/* @if !mp2 */
function gymMpHtml(){
  if(!MP.rooms && !MP.err){ mpRefreshRooms(); return `<section class="dksec"><p class="loading">Wczytuję 4 pokoje Multiplayer…</p></section>`; }
  const my = Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0));
  if(!MP.deck) MP.deck = GP.me || (my.length?"my:"+my[0].id:"td0");
  const dOpts = [
    ...my.map(d=>`<option value="my:${esc(d.id)}"${MP.deck==="my:"+d.id?" selected":""}>Moja: ${esc(d.name)}</option>`),
    ...TDECKS.map((d,i)=>`<option value="td${i}"${MP.deck==="td"+i?" selected":""}>Meta: ${esc(d.name)}</option>`)
  ].join("");
  if(MP.rid && MP.room){
    const rm = MP.room;
    const meP = (rm.players||[]).find(x=>x.seat===MP.seat);
    const pHtml = [0,1].map(i=>{
      const pl = (rm.players||[]).find(x=>x.seat===i);
      return pl ? `<li>Gracz ${i+1}: <strong>${esc(pl.nick)}</strong> (${esc(pl.deck_name)}) — ${pl.ready?`${uiIcon("check")} Gotowy`:`${uiIcon("hourglass")} Czeka`}</li>`
                : `<li style="opacity:.6">Gracz ${i+1}: wolne miejsce…</li>`;
    }).join("");
    return `<section class="dksec" style="max-width:680px;margin:0 auto">
      <div style="padding:14px 16px;border-radius:14px;border:1px solid var(--line);background:var(--surface)">
        <h3 style="margin:0 0 8px">${esc(mpName(rm.id))} — Lobby (${(rm.players||[]).length}/2)</h3>
        <ul style="margin:0 0 12px;padding-left:18px;line-height:1.6">${pHtml}</ul>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          <button type="button" class="btn" style="background:${meP&&meP.ready?'#2e8b57':'#c84321'};color:#fff;font-weight:700" onclick="mpToggleReady()">${meP&&meP.ready?`${uiIcon("check")} Gotowy (kliknij by cofnąć)`:`Jestem gotowy ${uiIcon("check")}`}</button>
          <button type="button" class="btn" onclick="mpLeave()">Opuść pokój</button>
        </div>
      </div>
    </section>`;
  }
  const stLbl = {empty:"Wolny (0/2)",waiting:"Czeka gracz (1/2)",lobby:"Lobby (2/2)",setup:"Setup (2/2)",playing:"W trakcie gry",finished:"Zakończony"};
  const cards = (MP.rooms||[]).map(rm=>{
    const canJoin = rm.status==="empty"||rm.status==="waiting"||rm.status==="finished";
    const who = (rm.players||[]).map(p=>`${esc(p.nick)} (${p.ready?uiIcon("check"):"…"})`).join(" vs ") || "Brak graczy";
    return `<div style="padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--surface);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <div><strong>${esc(mpName(rm.id))}</strong> · <span>${stLbl[rm.status]||rm.status}</span><br><small style="opacity:.8">${who}</small></div>
      <button type="button" class="btn" ${canJoin?"":"disabled"} onclick="mpJoin('${esc(rm.id)}')">${canJoin?"Dołącz":"Zajęty"}</button>
    </div>`;
  }).join("");
  return `<section class="dksec mp-lobby">
    <div class="mp-bar">
      <label class="mp-field">Nick: <input type="text" value="${esc(MP.nick)}" maxlength="24" onchange="MP.nick=this.value.trim()||'Gracz'"></label>
      <label class="mp-field">Talia: <select onchange="MP.deck=this.value">${dOpts}</select></label>
      <button type="button" class="btn" onclick="mpRefreshRooms()">${uiIcon("refresh")} Odśwież</button>
    </div>
    ${MP.err?`<p class="mp-err">${esc(MP.err)}</p>`:""}
    ${cards?`<div class="mp-rooms">${cards}</div>`:`<p class="mp-empty">Brak aktywnych pokoi. Kliknij „Odśwież” lub sprawdź połączenie.</p>`}
  </section>`;
}
/* @endif */


/* p-kampania: prototyp kampanii 4 Sale -> 4 Odznaki -> Liga Indigo */
const CAMP = {
  data: null,
  err: "",
  view: null, // null = mapa Sal, gymId lub "indigo" = ścieżka walk
  diff: (function(){ try{ return localStorage.getItem("ptcg-camp-diff")||"junior"; }catch(e){ return "junior"; } })(),
  deck: "",
  save: (function(){ try{ return JSON.parse(localStorage.getItem("ptcg-camp-v1")||"{}"); }catch(e){ return {}; } })()
};
/* postęp osobno dla każdego poziomu: Junior pod "fire-1", Wyzwanie pod "pro:fire-1" (jeden słownik, więc synchronizacja konta działa bez zmian) */
const campKey = (id,diff)=>((diff||CAMP.diff)==="pro"?"pro:":"")+id;
/* Zapis Przygody jest osobny dla każdego kodu gracza (dawniej wspólny dla całej przeglądarki, więc po zmianie kodu przechodził na drugą osobę).
   "ptcg-camp-v1" = gra bez kodu; "ptcg-camp-v1-<skrót kodu>" = konto. Postęp bez kodu dołącza do konta dopiero, gdy kod naprawdę zadziała (literówka niczego nie zabiera). */
const CAMP_LSK = "ptcg-camp-v1", campSuf = ()=>{ try{ return typeof pgKodSuf==="function" ? pgKodSuf() : ""; }catch(e){ return ""; } };
const campRd = k=>{ try{ const o = JSON.parse(localStorage.getItem(k)||"null"); return o&&typeof o==="object"&&!Array.isArray(o) ? o : null; }catch(e){ return null; } };
function campNorm(s){ s = s||{}; s.done = s.done&&typeof s.done==="object"&&!Array.isArray(s.done) ? s.done : {}; if(s.v>=2) return s;
  if(CAMP.diff==="pro") for(const k of Object.keys(s.done)) if(s.done[k]&&!/^pro:/.test(k)) s.done["pro:"+k] = true; /* stary zapis nie wiedział, na jakim poziomie: Junior zawsze, Wyzwanie, gdy było wybrane */
  s.v = 2; return s; }
const CAMP_SYNC_ID = "__camp_progress";
const CAMP_SYNC = { ver: 0, timer: null, busy: false, pending: false, resetPending: false, sig: "" };
function campSyncResetState(){
  if(CAMP_SYNC.timer){ clearTimeout(CAMP_SYNC.timer); CAMP_SYNC.timer = null; }
  CAMP_SYNC.ver = 0; CAMP_SYNC.busy = false; CAMP_SYNC.pending = false; CAMP_SYNC.resetPending = false; CAMP_SYNC.sig = "";
}
function campCleanDone(obj){
  const out = {};
  if(obj && typeof obj==="object" && !Array.isArray(obj)) for(const [k,v] of Object.entries(obj)) if(v) out[String(k)] = true;
  return out;
}
function campCleanStars(obj){
  const out = {};
  if(obj && typeof obj==="object" && !Array.isArray(obj)){
    for(const [k,v] of Object.entries(obj)){
      const n = Number(v);
      if(Number.isFinite(n) && n>0) out[String(k)] = n;
    }
  }
  return out;
}
function campCleanStatEntry(x){
  if(!x || typeof x!=="object" || Array.isArray(x)) return null;
  const pos = v=>{ const n = Math.floor(Number(v)||0); return n>0 ? n : 0; };
  const w = pos(x.w), l = pos(x.l), r = pos(x.r), t = Math.max(pos(x.t), w+l), best = pos(x.best), first = pos(x.first);
  if(!t && !w && !l && !r && !best && !first) return null;
  return {t, w, l, r, best, first};
}
function campCleanStats(obj){
  const out = {};
  if(obj && typeof obj==="object" && !Array.isArray(obj)){
    for(const [k,v] of Object.entries(obj)){
      const e = campCleanStatEntry(v);
      if(e) out[String(k)] = e;
    }
  }
  return out;
}
function campMergeStats(local, remote){
  const a = campCleanStats(local), b = campCleanStats(remote), out = {};
  const minPos = (x,y)=>(x>0 && y>0) ? Math.min(x,y) : (x>0 ? x : (y>0 ? y : 0));
  for(const k of new Set([...Object.keys(a), ...Object.keys(b)])){
    const x = a[k] || {t:0,w:0,l:0,r:0,best:0,first:0}, y = b[k] || {t:0,w:0,l:0,r:0,best:0,first:0};
    const w = Math.max(x.w, y.w), l = Math.max(x.l, y.l), r = Math.max(x.r, y.r);
    const t = Math.max(x.t, y.t, w+l);
    const best = minPos(x.best, y.best), first = minPos(x.first, y.first);
    if(t || w || l || r || best || first) out[k] = {t, w, l, r, best, first};
  }
  return out;
}
function campMergeData(local, remote, localDiff){
  const l = (local && typeof local==="object" && !Array.isArray(local)) ? local : {};
  const r = (remote && typeof remote==="object" && !Array.isArray(remote)) ? remote : {};
  const done = Object.assign({}, campCleanDone(r.done), campCleanDone(l.done));
  const ls = campCleanStars(l.stars), rs = campCleanStars(r.stars), stars = {};
  for(const k of new Set([...Object.keys(rs), ...Object.keys(ls)])) stars[k] = Math.max(ls[k]||0, rs[k]||0);
  const stats = campMergeStats(l.stats, r.stats);
  const ld = (localDiff==="pro" || localDiff==="junior") ? localDiff : "";
  const rd = (r.diff==="pro" || r.diff==="junior") ? r.diff : "";
  const diff = ld || rd || "junior";
  return {v:2, done, stars, stats, diff};
}
function campSyncSig(d){
  const sortObj = o=>{ const out = {}; for(const k of Object.keys(o||{}).sort()) out[k] = o[k]; return out; };
  return JSON.stringify({d:Object.keys(d.done||{}).sort(), s:sortObj(d.stars), st:sortObj(d.stats), f:d.diff||"junior"});
}
/* kto = czyj zapis jest w CAMP.save; ok = kod potwierdzony przez serwer */
function campKto(ok){ const suf = campSuf(), prev = CAMP.kto, base = campRd(CAMP_LSK), mam = campRd(CAMP_LSK+suf), n = o=>o&&o.done ? Object.keys(o.done).filter(k=>o.done[k]).length : 0; let nowy = prev!==suf;
  if(nowy) campSyncResetState();
  if(suf && ok && n(base)){ const b = campNorm(base), k = campNorm(mam); Object.assign(k.done,b.done); if(b.stars||k.stars) k.stars = Object.assign({}, b.stars||{}, k.stars||{}); if(b.stats||k.stats) k.stats = campMergeStats(k.stats, b.stats); try{ localStorage.setItem(CAMP_LSK+suf,JSON.stringify(k)); localStorage.removeItem(CAMP_LSK); }catch(e){ return; } CAMP.kto = suf; CAMP.save = k; nowy = true; }
  else if(nowy){ CAMP.kto = suf; CAMP.save = campNorm(mam || (suf && !ok ? null : base)); }
  if(nowy && prev && typeof PG2!=="undefined" && PG2){ PG2.s = campCleanStats(CAMP.save.stats); try{ if(typeof pg2Save==="function") pg2Save(true); }catch(e){} }
  return nowy; }
campKto(false);
const campLigi = ()=>CAMP.data ? [CAMP.data.league, CAMP.data.johto].filter(Boolean) : [];
const campGrp = id=>CAMP.data ? CAMP.data.gyms.concat(campLigi()).find(g=>g.id===id) : null;
/* odblokowanie Ligi/Sali: Indigo po 4 odznakach Sal podstawowych, Johto oraz 4 dodatkowe Sale po wygranej Indigo (na tym samym poziomie) */
const campCoreBadgesCount = ()=>CAMP.data ? CAMP.data.gyms.filter(g=>!g.requiresLeague && campBadgeWon(g)).length : 0;
function campGrpOpen(g){ return !g.requiresLeague || campBadgeWon(campGrp(g.requiresLeague)); }
function campLigaOpen(lg){ return lg.requiresLeague ? campBadgeWon(campGrp(lg.requiresLeague)) : campCoreBadgesCount()>=lg.requiredBadges; }
/* wygrana walka: zalicza poziom, na którym się zaczęła (c.diff), nawet gdy ktoś przełączy poziom w trakcie */
function campWin(c){ const byla = campBadgeWon(c.grp,c.diff); CAMP.save.done = CAMP.save.done||{}; CAMP.save.done[campKey(c.step.id,c.diff)] = true; campPersist(); if(!byla && campBadgeWon(c.grp,c.diff)) c.nowaOdznaka = true; }
/* @if pages */
function campSyncOk(){ return typeof PAGES!=="undefined" && !!PAGES && typeof pgAcc==="function" && !!pgAcc() && typeof store!=="undefined" && store==="server" && typeof pgCol==="function"; }
function campLocalDiff(){ try{ const d = localStorage.getItem("ptcg-camp-diff")||""; return (d==="pro"||d==="junior") ? d : ""; }catch(e){ return ""; } }
function campSnapshotLocal(){
  const pgStats = (typeof PG2!=="undefined" && PG2 && PG2.s) ? PG2.s : {};
  const stats = campMergeStats(CAMP.save.stats, pgStats);
  return {v:2, done:campCleanDone(CAMP.save.done), stars:campCleanStars(CAMP.save.stars), stats, diff:campLocalDiff() || CAMP.diff || "junior"};
}
function campSaveLocalOnly(){
  try{ localStorage.setItem(CAMP_LSK+CAMP.kto, JSON.stringify(CAMP.save)); localStorage.setItem("ptcg-camp-diff", CAMP.diff); }catch(e){}
}
function campApplyMerged(merged, hadLocalDiff){
  const prevSig = campSyncSig(campSnapshotLocal());
  const nextSig = campSyncSig(merged);
  CAMP.save.v = 2;
  CAMP.save.done = merged.done;
  if(Object.keys(merged.stars).length) CAMP.save.stars = merged.stars; else delete CAMP.save.stars;
  if(Object.keys(merged.stats).length) CAMP.save.stats = merged.stats; else delete CAMP.save.stats;
  if(!hadLocalDiff && merged.diff) CAMP.diff = merged.diff;
  if(typeof PG2!=="undefined" && PG2){ PG2.s = JSON.parse(JSON.stringify(merged.stats)); try{ if(typeof pg2Save==="function") pg2Save(true); }catch(e){} }
  campSaveLocalOnly();
  return prevSig !== nextSig;
}
function campSyncMerge(remoteDoc){
  if(!campSyncOk()) return false;
  const r = (remoteDoc && typeof remoteDoc==="object" && !Array.isArray(remoteDoc)) ? remoteDoc : null;
  if(r && Number.isInteger(Number(r.ver)) && Number(r.ver)>0) CAMP_SYNC.ver = Number(r.ver);
  else if(!r) CAMP_SYNC.ver = 0;
  const hadLocalDiff = !!campLocalDiff();
  const local = campSnapshotLocal();
  const merged = campMergeData(local, r, campLocalDiff());
  const rNorm = r ? {done:campCleanDone(r.done), stars:campCleanStars(r.stars), stats:campCleanStats(r.stats), diff:(r.diff==="pro"||r.diff==="junior")?r.diff:"junior"} : null;
  if(rNorm) CAMP_SYNC.sig = campSyncSig(rNorm);
  const changed = campApplyMerged(merged, hadLocalDiff);
  const mSig = campSyncSig(merged);
  const hasAny = Object.keys(merged.done).length || Object.keys(merged.stars).length || Object.keys(merged.stats).length || hadLocalDiff;
  if((!rNorm && hasAny) || (rNorm && mSig !== CAMP_SYNC.sig)) campSyncSoon(false);
  if(changed){ try{ if(typeof READY!=="undefined" && READY && typeof gymOn==="function" && gymOn()) renderGym(); }catch(e){} }
  return changed;
}
function campSyncSoon(reset){
  if(!campSyncOk()) return;
  if(reset) CAMP_SYNC.resetPending = true;
  if(CAMP_SYNC.timer) clearTimeout(CAMP_SYNC.timer);
  const expectedSuf = campSuf();
  CAMP_SYNC.timer = setTimeout(()=>{
    CAMP_SYNC.timer = null;
    if(expectedSuf !== campSuf()) return;
    campSyncPush(CAMP_SYNC.resetPending);
  }, 1500);
}
async function campSyncPush(forceReset, retried){
  if(!campSyncOk()) return false;
  if(CAMP_SYNC.busy){ CAMP_SYNC.pending = true; if(forceReset) CAMP_SYNC.resetPending = true; return false; }
  const expectedSuf = campSuf();
  if(CAMP.kto !== expectedSuf) return false;
  const data = campSnapshotLocal();
  const sig = campSyncSig(data);
  if(!forceReset && sig === CAMP_SYNC.sig) return false;
  CAMP_SYNC.busy = true;
  try{
    const payload = {name:CAMP_SYNC_ID, cards:{}, _meta:"camp", v:2, updated:Date.now(), ver:CAMP_SYNC.ver||0, done:data.done, stars:data.stars, stats:data.stats, diff:data.diff};
    const res = await pgCol().doc(CAMP_SYNC_ID).set(payload);
    if(expectedSuf !== campSuf()) return false;
    if(res && Number.isInteger(Number(res.ver)) && Number(res.ver)>0) CAMP_SYNC.ver = Number(res.ver);
    CAMP_SYNC.sig = sig;
    if(forceReset) CAMP_SYNC.resetPending = false;
    return true;
  }catch(e){
    if(expectedSuf !== campSuf()) return false;
    if(e && e.code==="conflict" && e.deck && !retried){
      if(Number.isInteger(Number(e.deck.ver)) && Number(e.deck.ver)>0) CAMP_SYNC.ver = Number(e.deck.ver);
      if(!forceReset){
        const merged = campMergeData(campSnapshotLocal(), e.deck, campLocalDiff());
        campApplyMerged(merged, !!campLocalDiff());
      }
      CAMP_SYNC.busy = false;
      return campSyncPush(forceReset, true);
    }
    return false;
  }finally{
    CAMP_SYNC.busy = false;
    if(CAMP_SYNC.pending && expectedSuf === campSuf()){
      CAMP_SYNC.pending = false;
      campSyncSoon(CAMP_SYNC.resetPending);
    }
  }
}
/* @endif */
function campPersist(reset){ /* druga karta przeglądarki mogła w tym czasie coś wygrać: dołącz jej postęp (poza zerowaniem) */
  if(!reset && CAMP.kto===campSuf()){ const d = campRd(CAMP_LSK+CAMP.kto); if(d && d.done) CAMP.save.done = Object.assign({}, d.done, CAMP.save.done); }
  if(CAMP.kto!==campSuf()) campKto(false);
  if(!reset && typeof PG2!=="undefined" && PG2 && PG2.s && Object.keys(PG2.s).length) CAMP.save.stats = campMergeStats(CAMP.save.stats, PG2.s);
  try{ localStorage.setItem(CAMP_LSK+CAMP.kto, JSON.stringify(CAMP.save)); localStorage.setItem("ptcg-camp-diff", CAMP.diff); }catch(e){}
/* @if pages */
  if(typeof campSyncSoon==="function") campSyncSoon(!!reset);
/* @endif */
}
const CAMP_TRYB={junior:(typeof uiIcon==="function"?uiIcon("grad")+" ":"")+"Junior", pro:(typeof uiIcon==="function"?uiIcon("swords")+" ":"")+"Wyzwanie"};
function campModeLvls(mode){ const k=mode==="pro"?"lvlPro":"lvlJunior", used=new Set(), D=CAMP.data; if(D) for(const g of (D.gyms||[]).concat(campLigi())) for(const st of g.steps) used.add(lvlNorm(st[k],"kampania "+st.id)); return BOT_LVL.filter(l=>used.has(l.id)).map(l=>l.n); }
function campModeInfo(){ const m=CAMP.diff==="pro"?"pro":"junior"; campModeLvls(m==="pro"?"junior":"pro"); return CAMP_TRYB[m]+" – rywale: "+campModeLvls(m).join(" → "); }
function campDone(stepId,diff){ return !!(CAMP.save.done && CAMP.save.done[campKey(stepId,diff)]); }
function campBadgeWon(g,diff){ return g.steps.every(st=>campDone(st.id,diff)); }
const campStar = g=>campBadgeWon(g) && campBadgeWon(g,"pro"); /* odznaka z gwiazdką = zdobyta na Wyzwaniu */
function campBadgesCount(){ return CAMP.data ? CAMP.data.gyms.filter(campBadgeWon).length : 0; }
async function campEnsure(){
  if(CAMP.data) return CAMP.data;
  try{
    const r = await fetch("data/campaign.json", {cache:"no-cache"});
    if(!r.ok) throw new Error("HTTP "+r.status);
    CAMP.data = await r.json(); CAMP.err = "";
  } catch(e){ CAMP.err = "Nie udało się wczytać Kampanii ("+e.message+")."; }
  renderGym(); return CAMP.data;
}
const CAMPT = {data:null, err:""};
async function campCtEnsure(){
  if(CAMPT.data) return CAMPT.data;
  try{ const r = await fetch("data/campaign-talie.json", {cache:"no-cache"}); if(!r.ok) throw new Error("HTTP "+r.status); CAMPT.data = await r.json(); }
  catch(e){ CAMPT.err = String(e.message||e); }
  return CAMPT.data;
}
async function campCtSide(id){
  const T = await campCtEnsure(); const d = T && T.decks.find(x=>x.id===id); if(!d) return null;
  const list = (CAMP.diff!=="pro" && d.listJunior) ? d.listJunior : d.list;
  const cards = {}; let miss = 0;
  for(const [q,name,code,num] of list){ const pid = findPid(name,code,num); if(pid) cards[pid] = (cards[pid]||0)+q; else miss += q; }
  if(miss){ toast("Talia "+d.postac+": brakuje "+miss+" kart w bazie."); return null; }
  const st = tdStar({id:d.id, list}) || {};
  return duelSide({id:d.id, name:d.postac, cards, star: st.c ? st.c.k : undefined});
}
async function campSideFor(id){
  if(id && id.startsWith("ct-")) return campCtEnsure().then(()=>campCtSide(id));
  if(id && id.startsWith("ba24-")){
    if(!BA_DATA) await baEnsure();
    return baSide(id);
  }
  return gpSide(id);
}
/* Karty bossów (data/boss-cards.json): tylko w talii rywala w Przygodzie, nigdy w Pokédexie, taliach gracza ani Multiplayer */
const BOSSK = {dane:null};
async function campBossDane(){
  if(!BOSSK.dane){ try{ const r = await fetch("data/boss-cards.json", {cache:"no-cache"}); if(!r.ok) return null; BOSSK.dane = await r.json(); }catch(e){ return null; } }
  return BOSSK.dane;
}
const campBossWpis = stepId=>BOSSK.dane ? (BOSSK.dane.cards||[]).find(x=>x.step===stepId)||null : null;
/* Ilustracja pochodzi z prawdziwej karty tego Pokémona i jest pobierana z tego samego miejsca, co obrazy w Pokédexie. Plik w img/boss to sama ramka z pustym oknem. */
async function campBossObraz(ramka, w, c){ try{ return await (await import("./src/boss-obraz.js")).zloz(ramka, w.obraz, (c.t||[])[0]); }catch(e){ console.warn("obraz bossa:", e); return ramka; } }
async function campBossKarta(stepId, diff){
  if(!await campBossDane()) return null;
  const w = (BOSSK.dane.cards||[]).find(x=>x.step===stepId); if(!w) return null;
  const c = baPrep(JSON.parse(JSON.stringify(diff==="pro" ? w.pro : w.junior)));
  for(const x of [...(c.ab||[]),...(c.at||[])]) if(x.e && x.epl) PL[x.e] = x.epl;
  c.boss = 1; PRINTS[c.k].art = await campBossObraz(diff==="pro" ? w.artPro : w.art, w, c); PRINTS[c.k].bossC = c; const karty = [c];
  const z = (BOSSK.dane.stadiums||[]).find(x=>x.step===stepId); if(z){ const mocny = diff==="pro" && z.pro, zc = mocny ? z.pro : z.card, d = baPrep(JSON.parse(JSON.stringify(zc))); if(zc.epl) PL[zc.e] = zc.epl; d.boss = 1; PRINTS[d.k].art = mocny ? z.artPro : z.art; PRINTS[d.k].bossC = d; karty.push(d); }
  const as = diff==="pro" && (BOSSK.dane.aces||[]).find(x=>x.step===stepId); if(as){ const q = baPrep(JSON.parse(JSON.stringify(as.card))); PL[as.card.e] = as.card.epl; q.boss = 1; PRINTS[q.k].art = as.art; PRINTS[q.k].bossC = q; karty.push(q); }
  return karty;
}
/* opis karty bossa w powiększeniu: liczby z poziomu, na którym się gra */
function campBossOpis(c){
  const en = typeof S!=="undefined" && S.lang==="en", t = x=>gbTx({e: en ? x.e : (x.epl||x.e)}), n = x=>esc(x.n);
  if(c.c==="T") return `<div class="camp-bossop"><b>${n(c)}</b><p>${t(c)}</p></div>`;
  return `<div class="camp-bossop"><b>${n(c)}</b> · ${c.hp} PŻ${(c.ab||[]).map(a=>`<p><u>Zdolność</u> <b>${n(a)}</b><br>${t(a)}</p>`).join("")}${(c.at||[]).map(a=>`<p>${a.cost.map(eIcon).join("")} <b>${n(a)}</b> <b>${esc(a.d)}</b><br>${t(a)}</p>`).join("")}</div>`;
}
/* podgląd karty bossa z ekranu Sali */
async function campBossPokaz(stepId, ktora){ const L = await campBossKarta(stepId, CAMP.diff), c = L && L.find(x=>ktora===2 ? x.ace : ktora===1 ? x.sub==="Stadium" : x.c==="P"); if(!c) return; const e = document.createElement("i"); e.dataset.gbz = c.k; gbZoomShow(e, true); }
/* karta bossa wchodzi za jedną kopię najliczniejszej karty Trenera, więc talia dalej ma 60 kart */
function campBossDoTalii(side, c){
  const ile = new Map(); for(const x of side.list) if(x && x.c==="T" && !x.boss) ile.set(x.n,(ile.get(x.n)||0)+1);
  let i = -1; if(c.ace) i = side.list.findIndex(x=>x && x.ace); /* w talii może być 1 ACE SPEC */
  if(i<0) side.list.forEach((x,k)=>{ if(x && x.c==="T" && !x.boss && !x.ace && (i<0 || ile.get(x.n)>ile.get(side.list[i].n))) i = k; });
  if(i<0) return; side.list = side.list.slice(); side.list[i] = c;
}
/* boss zawsze zaczyna ze swoją kartą na ręce (bez losowania, więc przebieg partii zostaje odtwarzalny) */
function campBossNaReke(p, c){
  if(p.hand.some(x=>x && x.k===c.k)) return; const k = p.deck.findIndex(x=>x && x.k===c.k); if(k<0) return; /* po kluczu: silnik trzyma kopie kart */
  let h = p.hand.findIndex(x=>x && !x.boss && !(x.c==="P" && x.stage==="Basic")); if(h<0) h = 0; [p.hand[h], p.deck[k]] = [p.deck[k], p.hand[h]];
}
async function campStartStep(groupId, stepIdx){
  if(!flowGotowe(()=>campStartStep(groupId, stepIdx))) return;
  if(!CAMP.data) await campEnsure();
  const grp = campGrp(groupId);
  if(!grp || !grp.steps[stepIdx]) return;
  if(!campGrpOpen(grp)){ toast("Zdobądź Puchar Ligi Indigo, aby odblokować tę Salę!"); return; }
  const st = grp.steps[stepIdx];
  const myDeckId = CAMP.deck || GP.me || "ba24-armarouge";
  const A = await campSideFor(myDeckId);
  const B = await campSideFor(st.deck);
  if(!A || !B){ toast("Nie udało się wczytać talii do tej walki."); return; }
/* @if kreator */
  { const d=String(myDeckId||"").startsWith("my:")?DECKS[myDeckId.slice(3)]:null, m=d&&window.FAN_REG?FAN_REG.fanSprawdzBrakujace(d):[]; if(m.length){ toast(`Brakuje własnych kart: ${m.length}. Partia nie ruszy z okrojoną talią.`); return; } } /* jak w gpStart */
  if(localStorage.getItem("ptcg-camp-fan-me")==="0" && A.list && A.list.some(c=>c&&(c.fan||String(c.k||"").startsWith("fan-")))){
    toast("Wyłączyłeś własne karty gracza w Przygodzie — włącz przełącznik albo wybierz zwykłą talię.");
    return;
  }
  const bossK = localStorage.getItem("ptcg-camp-fan-bot")==="0" ? null : await campBossKarta(st.id, CAMP.diff);
/* @else */
  const bossK = await campBossKarta(st.id, CAMP.diff);
/* @endif */
  if(bossK) for(const x of bossK) campBossDoTalii(B, x);
  const lvl = lvlNorm(CAMP.diff==="pro" ? st.lvlPro : st.lvlJunior, "kampania "+st.id);
  GP.who="bot"; GP.lvl=lvl; GP.ba=null; GP.pvp=null; GP.rec=null; /* bez nagrania poprzedniej partii (robotnik bota liczyłby tamtą) */
  B.W = botLvlW(lvl); B.look = lvl==="trudny"?1:0;
  const seed = Math.floor(Math.random()*1e9), opt = {human:0};
  GP.G=null; GP.log=gpLogNew(); gbClear(); GP.ovHide=false; GP.banT=-1; GP.msg=""; GP.saved=false; GP.replay=null; GP.replayData=null; GP.hint=null; GP.endConfirm=false; clearTimeout(GP.endConfirmT);
  GP.camp = {groupId, stepIdx, step:st, grp, diff:CAMP.diff, recorded:false, lastMePz:0, lastOpPz:0, lastT:0, line:st.quote};
  const G = makeGame(A, B, seed, GP.log, opt); GP.G = G; if(bossK) for(const x of bossK) if(!x.ace) campBossNaReke(G.P[1], x);
  GYM.tab = "play";
  const me = G.P[0], bs = me.hand.filter(G.isSetA);
  GP.setup = true; GP.su = null; G.setupSide(G.P[1]);
  if(bs.length===1){ G.setupSide(me, bs[0]); gpAfterSetup(); } else renderGym();
}
function campAvatarHtml(st, sz){
  const s=sz||48;
  return `<div style="position:relative;width:${s}px;height:${s}px;border-radius:50%;overflow:hidden;border:2px solid ${st.bg||'rgba(255,255,255,.45)'};flex:0 0 auto;box-shadow:0 2px 10px rgba(0,0,0,.35);background:${st.bg||'#222'}"><img src="img/trainers/${esc(st.id)}.webp" alt="${esc(st.title)}" width="${s}" height="${s}" style="width:100%;height:100%;object-fit:cover;display:block" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='grid'"><span aria-hidden="true" style="display:none;place-items:center;width:100%;height:100%;font-size:${Math.round(s*0.52)}px;line-height:1">${esc(st.avatar||"🎮")}</span></div>`;
}
