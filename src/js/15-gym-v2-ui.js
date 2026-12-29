/* --- log partii z boku: kolory wg gracza (niebieski = Ty, czerwony = rywal) --- */
function gpLogNew(){ const L=[]; GP.logW=[]; L.push=function(...a){ for(const s of a){ const G=GP.G, w=G?(GP.pvp&&GP._coinWho!=null?GP._coinWho:GP.pvp?(G.cur===gpMeIdx()?0:1):G.cur):-1; GP.logW.push(w); if(typeof s==="string"&&s.startsWith("Rzut monetą")) gbCoinQ(s,w); } return Array.prototype.push.apply(this,a); }; return L; }
function gpLogCls(s,w){ s=String(s); const t=s.replace(/<[^>]+>/g,"").trim(), Pn=GP.G&&GP.G.P;
  if(/^Ty:/.test(t)) w=0; else if(Pn&&Pn[0]&&Pn[1]&&Pn[0].name!==Pn[1].name) for(const i of [1,0]){ const n=String(Pn[i].name||""); if(n&&(t.startsWith(n+":")||t.startsWith(esc(n)+":"))){ w=i; break; } }
  const c=[w===0?"me":w===1?"op":"sys"];
  if(s.includes('class="tn"')) c.push("tn"); else if(/pokonany/.test(s)) c.push("ko"); else if(/<i>Claude:/.test(s)) c.push("think");
  else if(/nie jest jeszcze obsługiwany|nie są jeszcze obsługiwane/.test(s)) c.push("warn"); else if(/atakuje|class="patk"/.test(s)) c.push("atk");
  if(/zaczyna grę|przegrywa/.test(s)) c.push("start"); return c.join(" "); }
/* blokada przypadkowego kliknięcia po przeciągnięciu / przewinięciu ręki / przytrzymaniu podglądu */
const GPD={block:false};
document.addEventListener("click",e=>{ if(GPD.block){ GPD.block=false; e.stopPropagation(); e.preventDefault(); } },true);
function gpTrainInfo(){ return fetch("data/trening.json?t="+Date.now(),{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{ if(!j||!j.gracz||!j.rywal) return null; const a=TDECKS.findIndex(d=>d.id===j.gracz), b=TDECKS.findIndex(d=>d.id===j.rywal); const L=[{gracz:j.gracz,rywal:j.rywal,powod:j.powod||""}].concat(j.lista||[]), Q=[], seen=new Set(); for(const x of L){ for(const [g,r,w] of [[x.gracz,x.rywal,x.powod||""],[x.rywal,x.gracz,"druga strona tej pary – wygrana obiema stronami to najlepszy sygnał dla nauki"]]){ const k=g+"|"+r, a2=TDECKS.findIndex(d=>d.id===g), b2=TDECKS.findIndex(d=>d.id===r); if(seen.has(k)||a2<0||b2<0) continue; seen.add(k); Q.push({a:a2,b:b2,powod:`Ty: ${TDECKS[a2].name} vs bot: ${TDECKS[b2].name} – ${w}`}); } }
    if(!Q.length) return null; let st={}; try{ st=JSON.parse(localStorage.getItem("gp-trening")||"{}"); }catch(e){} const key=Q.map(q=>q.a+"-"+q.b).join(","); if(st.k!==key) st={k:key,i:0}; const q=Q[(st.i||0)%Q.length]; q.next=()=>{ st.i=(st.i||0)+1; try{ localStorage.setItem("gp-trening",JSON.stringify(st)); }catch(e){} }; return q; }).catch(()=>null); } /* trening-btn + rotacja */
function gpTrainWhy(){ const el=document.getElementById("gpTrainWhy"); if(!el) return; gpTrainInfo().then(i=>{ const e2=document.getElementById("gpTrainWhy"); if(e2) e2.textContent=i?i.powod:"Brak rekomendacji na dziś."; }); }
function gpTrainGo(){ gpTrainInfo().then(i=>{ if(!i){ toast("Brak rekomendacji treningu."); return; } GP.me="td"+i.a; GP.opp="td"+i.b; GP.lvl="trudny"; if(i.next) i.next(); gpStart(); }); }
document.addEventListener("click",e=>{ const t=e.target.closest("#gymMain [data-gpreport],#gymMain [data-gptrain],#gymMain [data-gpstart],#gymMain [data-gpstad],#gymMain [data-gpwho],#gymMain [data-gplvl],#gymMain [data-gph],#gymMain [data-gpf],#gymMain [data-gpa],#gymMain [data-gpwhy],#gymMain [data-gpk],#gymMain [data-gpok],#gymMain [data-gpnew],#gymMain [data-gpsetup],#gymMain [data-gpfull]"); if(!t) return; const d=t.dataset, G=GP.G;
  if(d.gptrain!=null) gpTrainGo();
  else if(d.gpstart!=null) gpStart();
  else if(d.gpstad!=null){ GP.mode=null; GP.choice=null; GP.sel=GP.sel&&GP.sel.stad?null:{stad:1}; renderGym(); }
  else if(d.gplvl){ GP.lvl=d.gplvl; lsSet("gp-poziom",GP.lvl); renderGym(); }
  else if(d.gpwho){ GP.who=d.gpwho; GP.claudeOk=null; renderGym(); }
  else if(d.gph!=null){ GP.mode=null; GP.choice=null; GP.sel=GP.sel&&GP.sel.hi===+d.gph?null:{hi:+d.gph}; renderGym(); }
  else if(d.gpf!=null){ const me=G.P[gpMeIdx()], f=+d.gpf<0?me.act:me.bench[+d.gpf]; GP.mode=null; GP.choice=null; GP.sel=GP.sel&&GP.sel.f===f?null:{f}; renderGym(); }
  else if(d.gpa){
    if(d.gbendwarn==="1"&&!GP.endConfirm){
      GP.endConfirm=true; clearTimeout(GP.endConfirmT);
      GP.endConfirmT=setTimeout(()=>{ GP.endConfirm=false; renderGym(); },3000);
      toast(d.gbendwhy==="atk"?"Możesz jeszcze zaatakować! Kliknij ponownie „Zakończ turę”, aby potwierdzić.":"Nie wykonałeś jeszcze żadnego ruchu. Kliknij ponownie, aby zakończyć turę.");
      renderGym(); return;
    }
    gpAct(d.gpa);
  }
  else if(d.gpwhy!=null) toast(d.gpwhy);
  else if(d.gpk!=null){ t.setAttribute("aria-pressed",String(t.getAttribute("aria-pressed")!=="true")); const P0=mpGetPend(G); if(P0&&P0.max===1){ document.querySelectorAll("#gpPick [data-gpk]").forEach(b=>{ if(b!==t) b.setAttribute("aria-pressed","false"); }); }
    if(P0&&P0.max>1){ let n=document.querySelectorAll('#gpPick [data-gpk][aria-pressed="true"]').length; if(n>P0.max){ t.setAttribute("aria-pressed","false"); n--; toast(`Możesz wybrać najwyżej ${P0.max}.`); } } gpPickSync(false); }
  else if(d.gpok!=null) gpChoose();
  else if(d.gpsetup!=null){ const me=G.P[gpMeIdx()], S=GP.su||(GP.su={a:null,off:[]});
    if(d.gpsetup==="go"){ if(S.a==null) return; const bi=me.hand.map((c,k)=>k).filter(k=>me.hand[k]&&G.isSetA(me.hand[k])), pick=me.hand[S.a], bn=gbSuBench(me,S,bi).map(k=>me.hand[k]); if(GP.pvp){ mpSendSetup(S.a,gbSuBench(me,S,bi)); return; } GP.su=null; G.setupSide(me,pick,bn); gpAfterSetup(); return; }
    const i=+d.gpsetup; if(S.a===i) S.a=null; else if(S.a==null){ S.a=i; S.off=S.off.filter(x=>x!==i); } else S.off=S.off.includes(i)?S.off.filter(x=>x!==i):S.off.concat(i); renderGym(); }
  else if(d.gpnew!=null){ gpSaveAbort(); GP.G=null; renderGym(); }
/* @if cf11 */
  else if(d.gpreport!=null&&G&&G.sandbox) toast("Tryb testowy (sandbox) – zgłoszenia są wyłączone.");
/* @endif */
/* @if pages */
  else if(d.gpreport!=null&&(SRV.zapis||pgRepOk())&&G) gpAskReport(opis=>{ const fx=f=>{ if(!f) return null; const st=G.stOf(f); return {n:f.c.n,etap:f.c.stage,pz:G.hpOf(f)-f.dmg+"/"+G.hpOf(f),energie:f.e.slice(),tool:f.tool?(f.tool.n||f.tool.c&&f.tool.c.n||String(f.tool)):null,
/* @else */
  else if(d.gpreport!=null&&SRV.zapis&&G) gpAskReport(opis=>{ const fx=f=>{ if(!f) return null; const st=G.stOf(f); return {n:f.c.n,etap:f.c.stage,pz:G.hpOf(f)-f.dmg+"/"+G.hpOf(f),energie:f.e.slice(),tool:f.tool?(f.tool.n||f.tool.c&&f.tool.c.n||String(f.tool)):null,
/* @endif */
      stany:[st.sp,st.poison&&"poison",st.burn&&"burn"].filter(Boolean),w_grze_od_tury:f.in,ewolucja_w_turze:f.ev}; };
    Promise.resolve(gymSave({typ:"zgloszenie",opis,tura:G.T,zaczynal:G.first===0?"gracz":"rywal",rywal:GP.who,talie:[G.P[0].name,G.P[1].name],
      stol:G.P.map(q=>({aktywny:fx(q.act),lawka:q.bench.map(fx),reka:q.hand.filter(Boolean).map(c=>c.n+" ("+(c.stage||c.sub)+")"),talia:q.deck.length,nagrody:q.prizes.length,odrzucone:q.discard.filter(Boolean).map(c=>c.n),stadion_tura:q.stad})),
      kolej:G.cur===0?"gracz":"rywal",wybor:G.pend?G.pend.title:null,log:GP.log.map(plain),rec:GP.rec||null,stan:(()=>{ try{ return G.stanGry(null); }catch(e){ return null; } })()})).then(ok=>toast(ok?"Dzięki – zgłoszenie zapisane na serwerze.":"Nie udało się wysłać zgłoszenia – spróbuj jeszcze raz.")); });
  else if(d.gpfull!=null){ $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ${uiIcon("close")}</button><h2 id="ioTitle" style="margin:0">Przebieg partii</h2><ol class="duelog">${GP.log.map(x=>`<li>${x}</li>`).join("")}</ol>`; openIo(true); } });
document.addEventListener("change",e=>{ if(e.target.id==="gpMe") GP.me=e.target.value; else if(e.target.id==="gpOpp") GP.opp=e.target.value; });
/* =================== Gym v2 – stół w stylu TCG Live (układ i działanie) =================== */
Object.assign(GP,{mode:null,choice:null,logOpen:false,banT:-1,frame:null,logN:null,skip:false,cap:null,endConfirm:false,endConfirmT:0,hint:null,replayData:null,noFx:false});
try{ const sp=localStorage.getItem("gymSpeed"); GP.speed=sp!=null?Math.max(0,Math.min(2,+sp|0)):(localStorage.getItem("gymAnim")==="1"?2:0); }catch(e){ GP.speed=0; }
GP.anim=GP.speed>0;
/* podgląd tury rywala: bot gra od razu, a my zapisujemy stół po każdym jego ruchu i odtwarzamy klatki */
const gbWait=ms=>new Promise(r=>{ const t0=Date.now(), k=()=>GP.skip||Date.now()-t0>=ms?r():setTimeout(k,50); k(); });
function gbSig(m){ return m&&m.c?[m.c.n,(m.att||[]).length,(m.e||[]).length,m.dmg,m.tool?m.tool.n||1:""].join("|"):""; }
/* stan rywala (P[1]): karty na ręce i podpisy jego Pokémonów, żeby po ruchu wiedzieć, co zagrał i gdzie */
function gbOpSnap(G){ const op=G.P[1]; return {hand:new Set(op.hand.filter(Boolean)), sig:[gbSig(op.act),...op.bench.map(gbSig)]}; }
function gbDiff(G,a){ const b=gbOpSnap(G); return {played:[...a.hand].filter(c=>!b.hand.has(c)).map(c=>({id:bestPrint(c),n:c.n})).filter(x=>PRINTS[x.id]).slice(0,3),
  ch:b.sig.map((s,i)=>s&&s!==(a.sig[i]||"")?i:-1).filter(i=>i>=0), next:b}; }
/* duża karta zagrana przez rywala: wjeżdża od góry (z jego ręki) na środek, chwilę stoi, potem znika w stronę jego stołu */
async function gbFly(ids,cap,h){ if(!ids.length||GP.skip) return; await gbCoinIdle(); await gbQIdle(); if(GP.skip) return;  let el=document.querySelector(".gb-fly"); if(!el){ el=document.createElement("div"); el.className="gb-fly"; el.setAttribute("aria-hidden","true"); document.body.appendChild(el); }
  el.innerHTML=`<div class="gb-flyc">${ids.map(x=>`<i style="${bg(PRINTS[x.id],"l")}"></i>`).join("")}</div><b>${esc(cap||"")}</b>`;
  const mul=GP.speed===1?.45:1; el.className="gb-fly in"; await gbWait(Math.round(1275*mul));
  const tg=GP.skip?null:gbFlyDest(ids,h), red=matchMedia("(prefers-reduced-motion:reduce)").matches;
  if(tg&&!red&&el.animate){ const r=el.getBoundingClientRect(), dx=Math.round(tg.x-(r.left+r.width/2)), dy=Math.round(tg.y-(r.top+r.height/2)), dur=Math.round(330*mul);
    (GB_FX.fly||(GB_FX.fly=[])).push({k:tg.k,dx,dy}); GB_FX.fly=GB_FX.fly.slice(-20);
    el.className="gb-fly fl2"; const an=el.animate([{transform:"translate(-50%,-50%) scale(1)",opacity:1},{transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.2)`,opacity:.3}],{duration:dur,easing:"cubic-bezier(.4,0,.2,1)",fill:"forwards"});
    await gbWait(dur); try{ an.cancel(); }catch(e){} }
  else { el.className="gb-fly out"; await gbWait(Math.round(150*mul)); }
  el.className="gb-fly"; }
/*2C-anim*/
/* gdzie ma polecieć karta rywala: środek elementu na stole (stary stół – przed odświeżeniem klatki) */
function gbFlyDest(ids,h){ try{ if(!h||!ids||!ids[0]) return null; const x=ids[0], q=t=>document.querySelector(t), ctr=(e,k)=>{ const r=e&&e.getBoundingClientRect(); return r&&r.width?{x:r.left+r.width/2,y:r.top+r.height/2,k}:null; };
  const mons=[q("#gymMain .gb-side.op .gb-act [data-gbz]"),...document.querySelectorAll("#gymMain .gb-side.op .gb-bench [data-gbz]")], m=h.ch&&h.ch.length?mons[h.ch[0]]:null;
  if(x.c==="E"||x.s==="Tool") return ctr(m||mons[0],x.c==="E"?"energia":"tool");
  if(x.c==="P") return ctr(m,"ewolucja")||(x.ev&&ctr(mons.find(e=>e&&e.dataset.gbn===x.ev),"ewolucja"))||ctr(q("#gymMain .gb-side.op .gb-bench .gb-mon.slot"),"basic")||ctr(q("#gymMain .gb-side.op .gb-bench"),"basic");
  if(x.s==="Stadium") return ctr(q("#gymMain .gb-stadz"),"stadion");
  return ctr(q("#gymMain .gb-side.op .gb-pile.disc"),"trener");
  }catch(e){ return null; } }
/* animacja ataku: atakujący wyskakuje w stronę celu, cel błyska (liczba i wstrząs: gbDmgPop). side: 0 = Ty, 1 = rywal */
function gbLunge(side,red){ if(red) return; const A=document.querySelector(`#gymMain .gb-mon[data-gbm="${side}:-1"]`), D=document.querySelector(`#gymMain .gb-mon[data-gbm="${1-side}:-1"]`); if(!A||!D||!A.animate) return;
  const ra=A.getBoundingClientRect(), rd=D.getBoundingClientRect(), dx=(rd.left+rd.width/2)-(ra.left+ra.width/2), dy=(rd.top+rd.height/2)-(ra.top+ra.height/2), L=Math.hypot(dx,dy)||1, k=Math.min(.5,80/L), mx=Math.round(dx*k), my=Math.round(dy*k);
  const z=A.style.zIndex; A.style.zIndex="30"; (GB_FX.lunge||(GB_FX.lunge=[])).push({side,dx:mx,dy:my}); GB_FX.lunge=GB_FX.lunge.slice(-20);
  const an=A.animate([{transform:"none"},{transform:`translate(${mx}px,${my}px) scale(1.1)`,offset:.35,easing:"ease-out"},{transform:"none"}],{duration:420,easing:"ease-in"}); an.onfinish=an.oncancel=()=>{ A.style.zIndex=z; };
  D.animate([{filter:"none"},{filter:"brightness(1.9) saturate(1.4)",offset:.35},{filter:"none"}],{duration:380,delay:140}); gbHold(560); }

function gbPool(G){ const op=G.P[1], M=new Map(), add=c=>{ if(c&&c.n&&c.c&&!M.has(c.n)){ const id=bestPrint(c); if(PRINTS[id]) M.set(c.n,{id,n:c.n,c:c.c,s:c.sub,ev:c.ev}); } };
  const walk=v=>{ if(!v) return; if(Array.isArray(v)) v.forEach(walk); else if(v.c&&typeof v.c==="object"){ add(v.c); (v.att||[]).forEach(add); (v.e||[]).forEach(add); if(v.tool) add(v.tool); } else add(v); };
  for(const k of Object.keys(op)){ const v=op[k]; if(k!=="owner"&&v&&typeof v==="object") walk(v); } return [...M.values()]; }
const GB_PRI={T:0,E:1,P:2};
/* zmiana Aktywnego (wycofanie, Switch, Boss's Orders): bez dużej karty na środku, bo Pokémony przesuwają się na stole (gbSwapFx) */
const GB_SWCAP=/zamiana –|Aktywny teraz|nowy Aktywny|wyciąga .* na Aktywn|^Wyciąga(sz)? /;
function gbNamed(pool,cap){ if(!cap||GB_SWCAP.test(cap)||/atakuje|obrażeń|PŻ|nokaut|KO|rzut/i.test(cap)) return []; let best=null;
  for(const x of pool){ const i=cap.lastIndexOf(x.n); if(i<0) continue; const k=[GB_PRI[x.c]??3,-i,-x.n.length]; if(!best||k[0]<best.k[0]||(k[0]===best.k[0]&&(k[1]<best.k[1]||(k[1]===best.k[1]&&k[2]<best.k[2])))) best={x,k}; }
  return best?[best.x]:[]; }
/* zamiana Aktywnego z Ławką: oba Pokémony jadą ze starego miejsca na nowe (zamiast powiększania) */
function gbSwapFx(a,b,lag,red){ if(red) return; let n=0; const d=GP.speed===2?520:390, px=document.documentElement.dataset.skin==="gb";
  b.mons.forEach((m,k)=>{ if(!m.r||!m.u) return; let ok=null; a.mons.forEach((o,j)=>{ if(j!==k&&o.u===m.u&&j[0]===k[0]&&o.r) ok={o,j}; }); if(!ok||!(k.endsWith(":-1")||ok.j.endsWith(":-1"))) return;
    const e=document.querySelector(`#gymMain .gb-board:not(.gb-curtain) .gb-mon[data-gbm="${k}"]`); if(!e||!e.animate) return; const o=ok.o.r, r=m.r, up=k.endsWith(":-1"), s=o.width/r.width, dx=o.left-r.left, dy=o.top-r.top, side=(up?-1:1)*Math.min(34,r.width*.45), z=e.style.zIndex;
    e.style.zIndex=up?"31":"30"; e.style.transformOrigin="0 0"; const an=e.animate([{transform:`translate(${dx}px,${dy}px) scale(${s})`},{transform:`translate(${dx/2+side}px,${dy/2}px) scale(${(1+s)/2}) rotate(${up?-5:5}deg)`},{transform:"none"}],{duration:d,delay:lag,easing:px?"steps(6)":"cubic-bezier(.4,0,.2,1)",fill:"backwards"});
    an.onfinish=an.oncancel=()=>{ e.style.zIndex=z; e.style.transformOrigin=""; }; n++; });
  if(n){ GB_FX.sw=Date.now(); (GB_FX.swl||(GB_FX.swl=[])).push(n); GB_FX.swl=GB_FX.swl.slice(-20); gbHold(lag+d+60); } }
function gbMark(ch){ if(Date.now()-(GB_FX.sw||0)<250) return; const els=[document.querySelector("#gymMain .gb-side.op .gb-act [data-gbz]"),...document.querySelectorAll("#gymMain .gb-side.op .gb-bench [data-gbz]")]; ch.forEach(i=>els[i]&&els[i].classList.add("gb-new")); }
/* jeden krok rywala-Claude: pokaż zagraną kartę i podświetl zmienione miejsce */
async function gbClaudeStep(G,s0){ if(!s0) return; const d=gbDiff(G,s0), ln=GP.log[GP.log.length-1], cap=ln?plain(ln):""; await gbFly(gbNamed(gbPool(G),cap),cap,{ch:d.ch}); if(/ atakuje „| używa „/.test(cap)&&!GP.skip){ await gbWait(gbPad(PAD_ATK_PRZED)); if(GP.G!==G) return; } GB_FX.atk=/ atakuje „| używa „/.test(cap)?1:null; renderGym(); gbMark(d.ch); await gbWait(Math.max(900,GB_FX.until-Date.now())); }
/* podgląd tury rywala: bot gra od razu, a my zapisujemy stół po każdym jego ruchu i odtwarzamy klatki */
async function gbBotAnim(G){ const L=GP.log, own=Object.prototype.hasOwnProperty.call(L,"push"), orig=L.push, frames=[]; let snap=gbOpSnap(G); const pool=gbPool(G), lz=[], abSeen=new Set(); const gbLazy=()=>{ while(lz.length){ const z=lz.pop(); try{ const d=gbDiff(G,snap); snap=d.next; z.html=gbBoardHtml(); z.ch=d.ch; }catch(e){} } };
  L.push=function(...a){ GP.coinDefer=[]; let r; try{ r=orig.apply(this,a); } finally{ var coins=GP.coinDefer; GP.coinDefer=null; } try{ gbLazy(); const cap=plain(a[a.length-1]), d=gbDiff(G,snap); snap=d.next; GP.cap=cap; const abI=gbAbDet2(G,cap,abSeen); const fr={pz:[G.P[0].taken||0,G.P[1].taken||0],html:gbBoardHtml(),n:this.length,played:abI&&!/ atakuje „| używa „/.test(cap)?[]:gbNamed(pool,cap),ch:d.ch,cap,coins,ab:abI}; frames.push(fr); if(/ewoluuje/.test(cap)) lz.push(fr); }catch(e){} return r; };
  try{ G.botTurn(); gbLazy(); try{ const lf=frames[frames.length-1]; for(let k=0;lf&&k<5;k++){ const x=gbAbDet2(G,"",abSeen); if(!x) break; frames.push(Object.assign({},lf,{played:[],ch:[],coins:[],ab:x})); } }catch(e){} } finally{ if(own) L.push=orig; else delete L.push; GP.cap=null; }
  GP.skip=false;
  for(const f of frames){ if(GP.skip||!GP.G||GP.G!==G) break; await gbKoIdle(); if(GP.skip||!GP.G||GP.G!==G) break; GP.framePz=f.pz||null; await gbFly(f.played,f.cap,{ch:f.ch}); if(GP.skip||GP.G!==G) break; if(f.ab) gbAbPlay(f.ab,G); if(f.coins&&f.coins.length){ if(f.coins.some(c=>c.why==="dezorientacja")) await gbStPre("confused","1:-1"); await gbCoinPlay(f.coins); if(GP.skip||GP.G!==G) break; } if(/ atakuje „| używa „/.test(f.cap)&&!GP.skip){ await gbWait(gbPad(PAD_ATK_PRZED)); if(GP.skip||GP.G!==G) break; } GP.frame=f.html; GP.logN=f.n; GB_FX.atk=/ atakuje „| używa „/.test(f.cap)?1:null; GB_FX.st=gbStKind(f.cap); renderGym(); gbMark(f.ch); const baseW=GP.speed===1?(f.played.length||f.ch.length?420:280):(f.played.length||f.ch.length?1000:700); await gbWait(Math.max(baseW,GB_FX.until-Date.now())); }
  const fl=document.querySelector(".gb-fly"); if(fl) fl.className="gb-fly";
  GP.frame=null; GP.logN=null; GP.framePz=null; }
/* ręka: Pokémony (Basic, Stage 1, Stage 2) – Trenerzy (Supporter, Item, Tool, Stadium) – Energie (podstawowe, specjalne) */
const GB_CAT={P:0,T:1,E:2}, GB_SUB={Basic:0,Stage1:1,Stage2:2,Supporter:0,Item:1,Tool:2,Stadium:3};
function gbKey(c){ const cat=GB_CAT[c.c]??3, sub=c.c==="E"?(c.sub==="Special"?1:0):(GB_SUB[c.sub]??4); return [cat,sub,c.c!=="T"&&c.t&&c.t[0]||"",c.n||""]; }
function gbSortHand(hand,cards){ const K=new Map(hand.map(i=>[i,gbKey(cards[i])])); return hand.slice().sort((a,b)=>{ const x=K.get(a),y=K.get(b); for(let j=0;j<4;j++){ if(x[j]<y[j]) return -1; if(x[j]>y[j]) return 1; } return a-b; }); }
const gbNoStadHand=x=>x.k!=="prism"&&x.k!=="academy";
function gpMeIdx(){ return GP.pvp?GP.pvp.seat:0; } /* mp-6ac */
function gbL(){ const G=GP.G, mi=gpMeIdx(); return G&&G.cur===mi&&!GP.busy&&!G.over&&!mpGetPend(G)&&!GP.setup?G.legal().filter(gbNoStadHand):[]; }
function gbClear(){ GP.peek=false; GP.sel=null; GP.mode=null; GP.choice=null; }
/* cele: kto świeci na zielono, gdy wybrana jest karta z ręki albo tryb wycofania */
function gbTargets(L){ const T={mons:new Map(),bench:[],play:[]}, s=GP.sel, add=(f,id)=>{ if(!T.mons.has(f)) T.mons.set(f,[]); T.mons.get(f).push(id); };
  if(GP.mode==="retreat"){ for(const x of L) if(x.k==="retreat") add(x.f,x.id); return T; }
/* @if fix_fossil */
  T.can=new Set(); T.ab=new Set(L.filter(x=>x.k==="ability"&&x.f).map(x=>x.f)); if(!s&&!GP.mode&&!GP.choice&&GP.G) for(const x of L){ if(x.k==="attack"||x.k==="retreat") T.can.add(GP.G.P[gpMeIdx()].act); else if((x.k==="ability"||x.k==="fossil")&&x.f) T.can.add(x.f); }
/* @else */
  T.can=new Set(); T.ab=new Set(L.filter(x=>x.k==="ability"&&x.f).map(x=>x.f)); if(!s&&!GP.mode&&!GP.choice&&GP.G) for(const x of L){ if(x.k==="attack"||x.k==="retreat") T.can.add(GP.G.P[gpMeIdx()].act); else if(x.k==="ability"&&x.f) T.can.add(x.f); }
/* @endif */
  if(s&&s.hi!=null) for(const x of L){ if(x.hi!==s.hi) continue; if(x.f) add(x.f,x.id); else if(x.k==="bench") T.bench.push(x.id); else if(x.k==="trainer"||x.k==="stadium") T.play.push(x.id); }
  return T; }
const gbSlot=`<span class="gb-mon slot" aria-hidden="true"></span>`;
const GBU=new WeakMap(); let gbUn=0; const gbUid=f=>{ if(!GBU.has(f)) GBU.set(f,++gbUn); return GBU.get(f); };
function gbMon(f,G,mine,i,T){ if(!f) return gbSlot;
  const hp=G.hpOf(f), left=Math.max(0,hp-f.dmg), st=G.stOf(f), ids=T&&T.mons.get(f);
  const tags=[st.sp,st.poison&&"poison",st.burn&&"burn"].filter(Boolean).map(x=>`<span class="st-${x}">${GB_STX[x]?GB_STX[x][0]+" ":""}${G.ST_PL[x]}</span>`).join("")+(G.T!=null&&f.used===G.T?`<span class="abu" title="Zdolność użyta w tej turze">${i<0?"✓ Zdolność użyta":"✓ użyta"}</span>`:T&&T.ab&&T.ab.has(f)?`<span class="abok" title="Możesz użyć zdolności">${i<0?"✨ Zdolność":"✨"}</span>`:"")+(f.tool?`<span class="tool gb-ztag" data-gbz="${bestPrint(f.tool)}">🛠 ${esc(f.tool.n||"")}</span>`:"")
    +(i<0?[...new Set((f.att||[]).filter(c=>c&&c.c==="E"&&c.sub==="Special").map(c=>c.n))].map(n=>{ const c=f.att.find(x=>x&&x.n===n); return `<span class="sen gb-ztag" data-gbz="${bestPrint(c)}">★ ${esc(n)}</span>`; }).join(""):"");
  const attr=ids?`data-gbt="${ids.join(",")}"`:mine?`data-gpf="${i}"`:`data-gbpin="1"`;
  return `<button type="button" class="gb-mon${GP.sel&&GP.sel.f===f?" sel":""}${ids?" gb-tgt":""}${mine&&!ids&&T&&T.can&&T.can.has(f)?" gb-can":""}" ${attr} data-gbz="${bestPrint(f.c)}" data-gbm="${mine?0:1}:${i}" data-gbn="${esc(f.c.n)}" data-gbev="${esc(f.c.ev||"")}" data-gbd="${f.dmg}" data-gbu="${gbUid(f)}" aria-label="${esc(f.c.n)}${i>=0?`, Ławka ${i+1}`:", Aktywny"}, ${left} z ${hp} PŻ${f.e.length?`, Energia ${f.e.length}`:""}">
    <span class="im" style="${gpPic(f.c)}"></span><span class="gb-hp${left<=hp/4?" low":""}">${left}</span><span class="gb-hpb"><i style="width:${Math.round(left/hp*100)}%"></i></span>
    <span class="gb-tags">${tags}</span><span class="gb-en" style="--n:${f.e.length}">${f.e.map(t=>eIcon(t)).join("")}</span></button>`; }
function gbSide(p,mine,G,T){ const turn=!G.over&&G.cur===(mine?0:1), think=!mine&&GP.busy&&GP.cap==null;
  const free=Math.max(0,(G.benchMax?G.benchMax(G.P.indexOf(p)):5)-p.bench.length), slots=Array.from({length:free},(_,k)=>mine&&k===0&&T.bench.length?`<button type="button" class="gb-mon slot gb-tgt" data-gbt="${T.bench.join(",")}" aria-label="Połóż na Ławce"></button>`:gbSlot).join("");
  const act=`<div class="gb-act">${p.act?gbMon(p.act,G,mine,-1,mine?T:null):gbSlot}</div>`, bench=`<div class="gb-bench">${p.bench.map((f,i)=>gbMon(f,G,mine,i,mine?T:null)).join("")}${slots}</div>`;
  const prz=`<div class="gb-prz" title="${mine?"Twoje nagrody":"Nagrody rywala"}"><div class="gb-prizes">${Array.from({length:6},(_,k)=>`<i${k<p.taken?` class="gone"`:""}></i>`).join("")}</div><span>🏅 ${6-p.taken} z 6</span></div>`;
  const piles=`<div class="gb-piles"><span class="gb-pile" title="Talia"><b>${p.deck.length}</b><small>talia</small></span><button type="button" class="gb-pile disc" data-gbdisc="${mine?0:1}" aria-label="Odrzucone: ${p.discard.length}"><b>${p.discard.length}</b><small>odrzuc.</small></button></div>`;
  const mid=`<div class="gb-mid">${mine?act+bench:bench+act}</div>`;
  return `<div class="gb-side ${mine?"me":"op"}${turn?" turn":""}${think?" thinking":""}${mine&&T.play.length?" gb-drop":""}"${mine&&T.play.length?` data-gbdrop`:""}${think?` aria-busy="true"`:""} aria-label="${mine?"Twoja strona stołu":"Strona rywala"}">${mine?prz+mid+piles:piles+mid+prz}</div>`; }
function gbWhy(G,x){ const f=G.P[gpMeIdx()].act, st=f?G.stOf(f):{}; /* P45 */
  if(G.over) return "Partia się skończyła."; if(mpGetPend(G)) return GP.pvp&&mpPendOwner(G)!==gpMeIdx()?mpPendWaitTxt(G):"Najpierw dokończ wybór."; if(G.cur!==gpMeIdx()) return "Teraz tura rywala."; if(G.T===1) return "W pierwszej turze gry gracz, który zaczyna, nie może atakować.";
  if(st.sp==="asleep") return `${f.c.n} śpi – nie może atakować.`; if(st.sp==="paralyzed") return `${f.c.n} jest sparaliżowany – nie może atakować.`;
/* @if !cf11 */
  return x&&!x.ok?"Za mało Energii na ten atak (albo karta blokuje go w tej turze).":"Tego ataku nie można teraz użyć."; }
/* @else */
  if(x&&!x.ok&&f&&G.reqWhy){ const w=G.reqWhy(f.c,"attack",x.a.n); if(w) return w; } /* cf11 P4 */ return x&&!x.ok?"Za mało Energii na ten atak (albo karta blokuje go w tej turze).":"Tego ataku nie można teraz użyć."; }
/* @endif */
function gbAtkBtns(G,L){ const me=G.P[gpMeIdx()]; if(!me.act) return "";
  return G.atkInfo(me.act,me,G.P[1-gpMeIdx()]).map(x=>{ const a=L.find(z=>z.k==="attack"&&z.ai===x.i), raw=(me.act.c.at&&me.act.c.at[x.i]&&me.act.c.at[x.i].cost)||[];
    return `<button type="button" class="gb-atk${a&&x.ko?" ko":""}" ${a?`data-gpa="${a.id}"`:`aria-disabled="true" data-gpwhy="${esc(gbWhy(G,x))}"`} title="${a?esc(a.label):esc(gbWhy(G,x))}">${uiIcon("swords")}<span class="cost">${raw.map(t=>eIcon(t)).join("")}</span>${esc(x.a.n)}${x.x||x.a.times||x.xs!==String(x.x)?` <b>${esc(x.xs||String(x.x))}</b>`:""}${a&&x.ko?" 💥":""}</button>`; }).join(""); }
function gbCtx(G,L){ const me=G.P[gpMeIdx()], s=GP.sel, btn=x=>`<button type="button" class="btn${x.k?" gb-k-"+x.k:""}" data-gpa="${x.id}">${x.k==="ability"?uiIcon("spark")+" ":""}${esc(x.label)}</button>`, x0=`<button type="button" class="lnk" data-gbx>Anuluj</button>`;
  if(G.over) return `<b>Koniec partii</b>`;
  if(GP.cap!=null) return `<span class="gb-play">${uiIcon("play")} ${esc(GP.cap)}</span><button type="button" class="btn" data-gbskip>Pomiń ${uiIcon("next")}</button>`;
  if(GP.busy) return `<span class="gb-think-badge" role="status" aria-live="polite"><i class="gb-spin" aria-hidden="true"></i><span class="gb-wait">${GP.who!=="bot"?"Claude myśli (kilka–kilkanaście s)":"Bot myśli"}</span></span>`;
  if(!L.length) return mpGetPend(G)?`<span class="hint">${GP.pvp&&mpPendOwner(G)!==gpMeIdx()?esc(mpPendWaitTxt(G)):"Wybierz karty w okienku."}</span>`:"";
  if(GP.choice){ return `<b>Co zrobić?</b>${L.filter(x=>GP.choice.includes(x.id)).map(btn).join("")}${x0}`; }
  if(GP.mode==="retreat") return `<span class="hint">Dotknij Pokémona na Ławce, który wejdzie do walki.</span>${x0}`;
  const rets=L.filter(x=>x.k==="retreat"), retB=rets.length?`<button type="button" class="btn gb-k-retreat" data-gbret>${uiIcon("retreat")} Wycofaj (koszt ${G.rcOf(me.act)})</button>`:"", abil=f=>L.filter(x=>x.k==="ability"&&(!f||x.f===f)).map(btn).join("");
  if(s&&s.stad){ const st=G.stadium(), acts=L.filter(x=>x.stad); if(st) return `<b>${uiIcon("stadium")} ${esc(st.c.n)}</b>${acts.map(btn).join("")}${acts.length?"":`<span class="hint">Teraz nie można użyć tego Stadionu.</span>`}<button type="button" class="lnk" data-open="${bestPrint(st.c)}">podgląd</button>${x0}`; }
  if(s&&s.hi!=null){ const c=me.hand[s.hi], acts=L.filter(x=>x.hi===s.hi), onMon=acts.some(x=>x.f), free=acts.filter(x=>!x.f);
/* @if !cf11 */
    return `<i class="gb-ctxpic" style="${gpPic(c)}" aria-hidden="true"></i><b>${esc(c.n)}</b>${free.filter(x=>x.k!=="bench").map(btn).join("")}${onMon||acts.some(x=>x.k==="bench")?`<span class="hint">Dotknij świecące miejsce (albo przeciągnij tam kartę).</span>`:""}${!acts.length?`<span class="hint">Teraz nie można zagrać tej karty.</span>`:""}<button type="button" class="lnk" data-open="${bestPrint(c)}">podgląd</button>${x0}`; }
/* @else */
    return `<i class="gb-ctxpic" style="${gpPic(c)}" aria-hidden="true"></i><b>${esc(c.n)}</b>${free.filter(x=>x.k!=="bench").map(btn).join("")}${onMon||acts.some(x=>x.k==="bench")?`<span class="hint">Dotknij świecące miejsce (albo przeciągnij tam kartę).</span>`:""}${!acts.length?`<span class="hint">Teraz nie można zagrać tej karty.${G.reqWhy&&G.reqWhy(c)?" "+esc(G.reqWhy(c)):""}</span>`:""}<button type="button" class="lnk" data-open="${bestPrint(c)}">podgląd</button>${x0}`; }
/* @endif */
  if(s&&s.f){ const f=s.f, isA=f===me.act, sw=rets.find(x=>x.f===f);
    const stN=(G.stadium()||{c:{}}).c.n, abOff=f.c.ab&&f.c.ab.length&&!abil(f)&&(stN==="Legendary Pyroduct"&&f.c.stage&&f.c.stage!=="Basic"||stN==="Team Rocket's Watchtower"&&(f.c.t||[]).includes("Colorless"));
/* @if fix_fossil */
    return `<i class="gb-ctxpic" style="${gpPic(f.c)}" aria-hidden="true"></i><b>${esc(f.c.n)}</b>${isA?gbAtkBtns(G,L)+retB:""}${L.filter(x=>(x.k==="ability"||x.k==="fossil")&&x.f===f).map(x=>btn({id:x.id,k:x.k,label:gbShort(x.label)})).join("")}${abOff?`<span class="hint">${uiIcon("stadium")} ${esc(stN)}: ${stN==="Legendary Pyroduct"?"Pokémony ewolucyjne":"Pokémony {C}"} nie mają teraz zdolności.</span>`:""}<button type="button" class="lnk" data-open="${bestPrint(f.c)}">podgląd</button>${x0}`; }
/* @else */
    return `<i class="gb-ctxpic" style="${gpPic(f.c)}" aria-hidden="true"></i><b>${esc(f.c.n)}</b>${isA?gbAtkBtns(G,L)+retB:""}${L.filter(x=>x.k==="ability"&&x.f===f).map(x=>btn({id:x.id,k:x.k,label:gbShort(x.label)})).join("")}${abOff?`<span class="hint">${uiIcon("stadium")} ${esc(stN)}: ${stN==="Legendary Pyroduct"?"Pokémony ewolucyjne":"Pokémony {C}"} nie mają teraz zdolności.</span>`:""}<button type="button" class="lnk" data-open="${bestPrint(f.c)}">podgląd</button>${x0}`; }
/* @endif */
  return `<span class="hint">Dotknij kartę, żeby zobaczyć, co możesz nią zrobić.</span>`; }
/*2E-talia*/
function gbPickIsDeck(P0,G){ const dk=G.P[gpMeIdx()].deck, o=P0.options; if(!dk||!dk.length||!o.length||o.some(x=>x.f||!x.c)||/Oglądasz|[Ww]ierzch|spód/.test(P0.title||"")) return false; const set=new Set(dk); if(!o.every(x=>set.has(x.c))) return false;
  const k=o.length; if(k<dk.length){ const top=new Set(dk.slice(-k)), bot=new Set(dk.slice(0,k)); if(o.every(x=>top.has(x.c))||o.every(x=>bot.has(x.c))) return false; } return true; }
function gbKeyCmp(a,b){ for(let j=0;j<a.length;j++){ if(a[j]<b[j]) return -1; if(a[j]>b[j]) return 1; } return 0; }
/* kolejność kafelków: [{o,i} | {o,ro:1,n}] – i = oryginalny indeks opcji; g = grupa kopii (tylko gdy kopii >1), dup = ukryty duplikat grupy, n = liczba kopii */
/* Pokémon, do którego dołączona jest Energia z okna wyboru (pola opcji: f, src, g, d); null = Energia z ręki, talii lub kupki */
function gbPickOwn(o){ if(!o||!o.c||o.c.c!=="E") return null; for(const k of ["f","src","g","d"]){ const f=o[k]; if(f&&f.c&&f.c.c==="P"&&Array.isArray(f.att)) return f; } return null; }
function gbPickOwnWh(f,G){ const q=G.P[0].act===f||G.P[0].bench.includes(f)?G.P[0]:G.P[1]; return f===q.act?"Aktywny":`Ławka ${q.bench.indexOf(f)+1}`; }
function gbPickOrder(P0,G){ const opts=P0.options, plain=opts.map((o,i)=>({o,i}));
  if(!opts.length||opts.some(o=>o.f||!o.c||gbPickOwn(o))) return plain;
  const kk=r=>String(r.o.c.k||r.o.c.n||""), cmp=(a,b)=>gbKeyCmp(gbKey(a.o.c),gbKey(b.o.c))||(kk(a)<kk(b)?-1:kk(a)>kk(b)?1:0)||((a.ro?1:0)-(b.ro?1:0))||((a.i||0)-(b.i||0));
  let rows=plain.slice();
  if(P0.max>1){ const gs=new Map(); rows.sort(cmp); rows.forEach(r=>{ const k=kk(r), g=gs.get(k); if(!g) gs.set(k,{n:1,first:r}); else{ g.n++; r.dup=true; } });
    rows.forEach(r=>{ const g=gs.get(kk(r)); r.n=g.n; if(g.n>1) r.g=kk(r); }); }
  if(gbPickIsDeck(P0,G)){ const rest=G.P[gpMeIdx()].deck.slice(); for(const o of opts){ const j=rest.indexOf(o.c); if(j>=0) rest.splice(j,1); }
    const m=new Map(); for(const c of rest){ if(!c) continue; const k=c.k||c.n, e=m.get(k); if(e) e.n++; else m.set(k,{o:{c},ro:1,n:1}); } rows=rows.concat([...m.values()]); }
  return rows.sort(cmp); }
function gbPickRo(o,n){ const c=o.c; return `<button type="button" class="gpcard gp-ro" data-gpro data-gpcat="${esc(c.c||"")}" data-gbz="${bestPrint(c)}" aria-disabled="true" tabindex="-1" style="${gpPic(c)}">${n>1?`<em class="gp-n">×${n}</em>`:""}<span>${esc(c.n)}</span></button>`; }
function gbPickAllBtn(P0,G){ if(!gbPickIsDeck(P0,G)) return ""; const all=GP.pkAll===P0; return `<button class="btn" type="button" data-gpall data-n="${G.P[gpMeIdx()].deck.length}" data-m="${P0.options.length}" aria-pressed="${all}">${all?`${uiIcon("target")} Tylko do dobrania (${P0.options.length})`:`${uiIcon("book")} Pokaż całą talię (${G.P[gpMeIdx()].deck.length})`}</button>`; }
function gbPickBadges(){ const pk=document.getElementById("gpPick"); if(!pk) return; const by={}; pk.querySelectorAll("[data-gpg]").forEach(b=>{ (by[b.dataset.gpg]=by[b.dataset.gpg]||[]).push(b); });
  /* kafelek ×N po wybraniu kopii rozdziela się: każda wybrana kopia = osobny zaznaczony kafelek, jeden kafelek ×(N-k) zostaje klikalny */
  Object.values(by).forEach(m=>{ const un=m.filter(b=>b.getAttribute("aria-pressed")!=="true");
    m.forEach(b=>{ const on=b.getAttribute("aria-pressed")==="true", rep=b===un[0]; b.classList.toggle("gp-dup",!on&&!rep); const e=b.querySelector(".gp-n"); if(e) e.textContent=rep&&un.length>1?"×"+un.length:""; }); }); }
document.addEventListener("click",e=>{ const all=e.target.closest&&e.target.closest("#gpPick [data-gpall]");
  if(all){ e.stopImmediatePropagation(); e.preventDefault(); const pk=document.getElementById("gpPick"), P0=GP.G&&GP.G.pend; if(!pk||!P0) return; const on=!pk.classList.contains("gp-all"); pk.classList.toggle("gp-all",on); GP.pkAll=on?P0:null;
    all.setAttribute("aria-pressed",String(on)); all.innerHTML=on?`${uiIcon("target")} Tylko do dobrania (${all.dataset.m})`:`${uiIcon("book")} Pokaż całą talię (${all.dataset.n})`; return; }
  const t=e.target.closest&&e.target.closest("#gpPick [data-gpg]"); if(!t||t.classList.contains("gp-dup")) return;
  e.stopImmediatePropagation(); e.preventDefault(); const pk=document.getElementById("gpPick"), P0=GP.G&&GP.G.pend; if(!pk||!P0) return;
  const tot=pk.querySelectorAll('[data-gpk][aria-pressed="true"]').length;
  if(t.getAttribute("aria-pressed")==="true") t.setAttribute("aria-pressed","false"); else if(tot<P0.max) t.setAttribute("aria-pressed","true"); else toast(`Możesz wybrać najwyżej ${P0.max}.`);
  gbPickBadges(); gpPickSync(false); },true);
/* wynik z punktu widzenia tego gracza: 0 = wygrałem, 1 = przegrałem, -1 = remis (w Multiplayer mogę siedzieć na miejscu 1) */
function gbOverW(G){ const w=G.over.w; return w<0?w:w===gpMeIdx()?0:1; }
/* pytanie Tak/Nie: samo pytanie i dwa przyciski, bez dwóch takich samych kart */
const GB_YNQ={switch:"zamienić tego Pokémona z Pokémonem z Ławki?",draw_until:"dobrać karty?",draw:"dobrać karty?",damage:"zadać więcej obrażeń?",search_deck:"wziąć karty z talii?",discard:"odrzucić?",shuffle_into_deck:"wtasować tego Pokémona do talii?",move_cards:"wziąć kartę?",energy_attach:"dołączyć Energię?",energy_move:"przenieść Energię?"};
function gbYnOf(P0){ const o=P0&&P0.options; if(!o||o.length!==2||P0.max!==1||!o[0].c||!o[1].c||!/^✓ Tak/.test(o[0].c.n||"")||!/^✗ Nie/.test(o[1].c.n||"")) return null;
  const c=BYKEY[String(o[0].c.k||"").replace(/#yes$/,"")]||null, m=String(P0.title||"").match(/^Zrobić to\?(?: \((\w+)\))?$/); let q=P0.title||"", tx="";
  if(m){ q=(c?c.n+": ":"")+(GB_YNQ[m[1]]||"użyć tego efektu?"); if(!c) q=q.charAt(0).toUpperCase()+q.slice(1); const e=c&&[...(c.at||[]),...(c.ab||[]),c].map(x=>x.e||"").find(t=>/\bmay\b/i.test(t)); if(e) tx=gbTx({e}); }
  return {q,tx}; }
function gbYnHtml(y,canU){ return `<div class="gb-ov${GP.peek?" peek":""}" data-gbpeekov><button class="btn primary gb-peekback" type="button" data-gbpeek>${uiIcon("retreat")} Wróć do wyboru</button><div class="gb-dlg gb-yn" id="gpPick" role="dialog" aria-modal="true" aria-labelledby="gpPickT"><b id="gpPickT">${esc(y.q)}</b>${y.tx?`<p class="hint">${y.tx}</p>`:""}<div class="gb-ynb"><button class="btn primary" type="button" data-gbyn="0">Tak</button><button class="btn" type="button" data-gbyn="1">Nie</button></div><div class="row"><button class="btn" type="button" data-gbpeek>${uiIcon("eye")} Zobacz stół</button>${canU?`<button class="btn" type="button" data-gbundo>${uiIcon("undo")} Cofnij</button>`:""}</div></div></div>`; }
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("#gpPick [data-gbyn]"); if(b&&GP.G&&gbYnOf(mpGetPend(GP.G))) gpChoose([+b.dataset.gbyn]); });
/* pytanie, w którym liczy się napis, a nie karta (opcje z polem tx): zwykłe przyciski, dotknięcie od razu wybiera */
const gbTxtOf=P0=>!!(P0&&P0.max===1&&P0.options.length&&P0.options.every(o=>o.tx));
function gbTxtHtml(P0,canU){ return `<div class="gb-ov${GP.peek?" peek":""}" data-gbpeekov><button class="btn primary gb-peekback" type="button" data-gbpeek>${uiIcon("retreat")} Wróć do wyboru</button><div class="gb-dlg gb-yn" id="gpPick" role="dialog" aria-modal="true" aria-labelledby="gpPickT"><b id="gpPickT">${esc(P0.title)}</b><div class="gb-txb">${P0.options.map((o,i)=>{ const a=o.a, d=a&&(o.dm||a.d||(a.base?String(a.base)+(a.times?"×":a.bonus?"+":""):"")), pod=[typeof o.tx==="string"?esc(o.tx):"",a&&a.e?gbTx({e:a.e}):""].filter(Boolean).join(": "); return `<button class="btn${i===0&&!a?" primary":""}" type="button" data-gbtx="${i}"><span class="gb-txm"><b>${esc(a?a.n:o.c.n)}</b>${d?`<b>${esc(d)}</b>`:""}</span>${pod?`<small>${pod}</small>`:""}</button>`; }).join("")}${P0.min===0?`<button class="btn" type="button" data-gbtx="-1">Nie</button>`:""}</div><div class="row"><button class="btn" type="button" data-gbpeek>${uiIcon("eye")} Zobacz stół</button>${canU?`<button class="btn" type="button" data-gbundo>${uiIcon("undo")} Cofnij</button>`:""}</div></div></div>`; }
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("#gpPick [data-gbtx]"); if(b&&GP.G&&gbTxtOf(mpGetPend(GP.G))) gpChoose(+b.dataset.gbtx<0?[]:[+b.dataset.gbtx]); });
function gbOverlay(G){
  if(GP.setup&&GP.pvp&&(MP.setupDone||!MP.room||MP.room.status!=="setup")) return ""; /* Multiplayer: to samo okno wyboru co z botem, tylko raz */
  if(GP.setup){ const me=G.P[gpMeIdx()], S=GP.su||{a:null,off:[]}, bi=me.hand.map((c,k)=>k).filter(k=>me.hand[k]&&G.isSetA(me.hand[k])), bn=gbSuBench(me,S,bi);
    return `<div class="gb-ov"><div class="gb-dlg" id="gbSetup"><b>Twoja ręka startowa</b><p class="hint">${S.a==null?"Dotknij Pokémona, który zacznie jako <b>Aktywny</b>.":"Pozostałe Basic idą na Ławkę. Dotknij, żeby zostawić na ręce."}</p><div class="gppick">${bi.map(k=>{ const c=me.hand[k], r=k===S.a?"a":S.a==null?"":bn.includes(k)?"b":"h";
      return `<button type="button" class="gpcard${r?" su-"+r:""}" data-gpsetup="${k}" data-gbz="${bestPrint(c)}" aria-pressed="${r==="a"||r==="b"}" style="${gpPic(c)}">${r?`<em class="gb-su">${({a:`${uiIcon("star")} Aktywny`,b:`${uiIcon("bench")} Ławka`,h:`${uiIcon("hand")} Ręka`})[r]}</em>`:""}<span>${esc(c.n)}</span></button>`; }).join("")}</div><div class="row"><button class="btn primary" type="button" data-gpsetup="go"${S.a==null?" disabled":""}>${uiIcon("play")} Zaczynamy</button></div></div></div>`; }
  if(G.over){ if(GB_COIN.run||GB_COIN.q.length||!gbEndReady(G)) return ""; const w=gbOverW(G), pz=gpMeIdx()?[G.over.prizes[1],G.over.prizes[0]]:G.over.prizes;
/* @if przygoda2 */
    return `<div class="gb-ov"><div class="gb-dlg"><p class="gb-res ${w===0?"ok":"bad"}">${w===0?`${uiIcon("trophy")} Wygrywasz!`:w<0?"Remis":"Wygrywa rywal"}</p><p class="hint" style="text-align:center">${({prizes:"6 nagród",nopoke:"brak Pokémonów w grze",deck:"koniec talii",time:"limit tur",tie:"obaj wygrali jednocześnie"})[G.over.why]||""} · nagrody ${pz[0]}:${pz[1]} · tura ${G.over.T}</p><div class="row">${GP.camp?pg2PopBtns():""}<button class="btn${GP.camp?"":" primary"}" type="button" data-gpnew>Nowa partia</button><button class="btn" type="button" data-gpfull>Cały przebieg</button><button class="btn" type="button" data-gbclose>Zobacz stół</button></div></div></div>`; }
/* @else */
    return `<div class="gb-ov"><div class="gb-dlg"><p class="gb-res ${w===0?"ok":"bad"}">${w===0?`${uiIcon("trophy")} Wygrywasz!`:w<0?"Remis":"Wygrywa rywal"}</p><p class="hint" style="text-align:center">${({prizes:"6 nagród",nopoke:"brak Pokémonów w grze",deck:"koniec talii",time:"limit tur",tie:"obaj wygrali jednocześnie"})[G.over.why]||""} · nagrody ${pz[0]}:${pz[1]} · tura ${G.over.T}</p><div class="row">${GP.camp?`<button class="btn primary" type="button" id="campBackPop" style="background:#2e8b57;border-color:#2e8b57;color:#fff;min-height:44px" onclick="campBackToMap()">${uiIcon("map")} Powrót do mapy</button>`:""}<button class="btn${GP.camp?"":" primary"}" type="button" data-gpnew>Nowa partia</button><button class="btn" type="button" data-gpfull>Cały przebieg</button><button class="btn" type="button" data-gbclose>Zobacz stół</button></div></div></div>`; }
/* @endif */
  if(mpGetPend(G)&&(GP.pvp?mpPendOwner(G)===gpMeIdx():G.cur===0||GP.endAfterPend||!G.P[0].act)){ const P0=mpGetPend(G);
    const nP=P0.options.filter(o=>o.c&&o.c.c==="P").length, nT=P0.options.filter(o=>o.c&&o.c.c==="T").length, nE=P0.options.filter(o=>o.c&&o.c.c==="E").length;
    const pkBar=P0.options.length>10?`<div class="gb-pkf" role="group" aria-label="Filtruj opcje"><button type="button" data-gpkf="" aria-pressed="true">Wszystkie (${P0.options.length})</button>${nP?`<button type="button" data-gpkf="P" aria-pressed="false">Pokémon (${nP})</button>`:""}${nT?`<button type="button" data-gpkf="T" aria-pressed="false">Trener (${nT})</button>`:""}${nE?`<button type="button" data-gpkf="E" aria-pressed="false">Energia (${nE})</button>`:""}</div>`:"";
    const canU=gbUndoIdx()>=0, yn=gbYnOf(P0); if(yn) return gbYnHtml(yn,canU); if(gbTxtOf(P0)) return gbTxtHtml(P0,canU);
    return `<div class="gb-ov${GP.peek?" peek":""}" data-gbpeekov><button class="btn primary gb-peekback" type="button" data-gbpeek>${uiIcon("retreat")} Wróć do wyboru</button><div class="gb-dlg${GP.pkAll===P0?" gp-all":""}" id="gpPick" role="dialog" aria-modal="true" aria-labelledby="gpPickT"><b id="gpPickT">${esc(P0.title)}</b><small class="hint">${P0.min===P0.max?`Wybierz ${P0.min}`:`Wybierz od ${P0.min} do ${P0.max}`}${P0.max>=1?` · zaznaczono <b id="gpPickN">0/${P0.max}</b>`:""}</small>${pkBar}<div class="gppick">${gbPickOrder(P0,G).map(({o,i,ro,n,g,dup})=>{ if(ro) return gbPickRo(o,n); const own=gbPickOwn(o), q=o.f?(G.P[0].act===o.f||G.P[0].bench.includes(o.f)?G.P[0]:G.P[1]):null, where=o.f?(o.f===q.act?"Aktywny":`Ławka ${q.bench.indexOf(o.f)+1}`)+`<br><b>${G.hpOf(o.f)-o.f.dmg}/${G.hpOf(o.f)} PŻ</b>`:""; return `<button type="button" class="gpcard${dup?" gp-dup":""}" data-gpk="${i}"${g?` data-gpg="${esc(g)}"`:""} data-gpcat="${esc((o.c&&o.c.c)||"")}" data-gbz="${bestPrint(o.c)}" data-i="${i}" aria-pressed="false"${own?` aria-label="${esc(`${o.c.n} – ${own.c.n}, ${gbPickOwnWh(own,G)}`)}"`:""} style="${gpPic(o.c)}">${own?`<i class="gp-own" aria-hidden="true"><b style="${gpPic(own.c)}"></b></i>`:o.f?gbMini(o.f,G):""}${g?`<em class="gp-n">${dup?"":"×"+n}</em>`:""}<span>${own?`<b class="gp-ownn">${esc(own.c.n)}</b>${gbPickOwnWh(own,G)}`:esc(o.c.n)+(where?`<br>${where}`:"")}</span></button>`; }).join("")||`<span class="hint">Nie ma nic do wybrania.</span>`}</div><div class="row"><button class="btn primary" type="button" data-gpok>OK</button>${gbPickAllBtn(P0,G)}<button class="btn" type="button" data-gbpeek>${uiIcon("eye")} Zobacz stół</button>${canU?`<button class="btn" type="button" data-gbundo>${uiIcon("undo")} Cofnij</button>`:""}</div></div></div>`; }
  return ""; }
/* ===== koniec partii po animacji + „oddech" (gym-anim-koend) ===== */
/* STAŁE ODDECHU [ms] (jedno miejsce): przed atakiem bota (po podpisie karty) / po ataku (przed KO lub kolejnym komunikatem pasa) / przed NOKAUT (po liczbie obrażeń) / po NOKAUT (przed kolejnym komunikatem, nagrodą, popupem końca) */
const PAD_ATK_PRZED=300, PAD_ATK_PO=400, PAD_KO_PRZED=400, PAD_KO_PO=600, GBE_MAX=8000, GBE_MIN=120;
/* tryb szybki ×0,6 (nie mniej niż 100 ms), reduced-motion: najwyżej 120 ms */
function gbPad(x){ const red=matchMedia("(prefers-reduced-motion:reduce)").matches; return red?Math.min(120,x):Math.max(100,Math.round(x*gbQMul())); }
const GBE_SEL=".gb-fly.in,.gb-fly.fl2,.gb-fly.out,.gb-trfly,.gb-kobanner,.gb-koring,.gb-banner,.gb-kofall,.gb-koprz,.gb-curtain";
const GBE={g:null,t0:0,ok:null,tm:null};
function gbEndBusy(){ const n=Date.now(); return !!(GP.G&&!GP.skip&&(GB_FX.w||GBQ.q.length||n<GBQ.endAt||n<GBQ.spot||n<GBQ.hold||n<GB_FX.until||n<(GBQ.koDone||0)||GB_COIN.run||GB_COIN.q.length||document.querySelector(GBE_SEL))); }
function gbEndPoll(G,ms){ clearTimeout(GBE.tm); GBE.tm=setTimeout(()=>{ if(GP.G!==G||!G.over||GBE.ok===G||GP.ovHide||GYM.tab!=="play") return; if(gbEndReady(G)) renderGym(); else gbEndPoll(G,80); },ms); }
/* krótka scena przed oknem wyniku: wygrana = puchar i konfetti, przegrana = opadający napis; dotknięcie pomija. Zwraca czas [ms], 0 = bez animacji */
function gbEndFx(G){ try{ if(GP.skip||GP.replay||GYM.tab!=="play"||!document.querySelector("#gymMain .gb-wrap")||matchMedia("(prefers-reduced-motion:reduce)").matches) return 0; const w=gbOverW(G), k=w===0?"win":w<0?"tie":"lose", ms=k==="win"?1500:1200, ic=w===0?"trophy":"flag";
  const e=document.createElement("div"); e.className="gb-endfx "+k; e.setAttribute("aria-hidden","true"); const C=["#f2c94c","#2f7de1","#d6453a","#2f9e5b","#fff"];
  e.innerHTML=`<div>${k==="win"?Array.from({length:18},(_,i)=>`<i style="--a:${i*20}deg;--r:${90+(i*37)%70}px;--c:${C[i%5]};--d:${(i%4)*40}ms"></i>`).join(""):""}<em>${uiIcon(ic)}</em><b>${k==="win"?"Wygrana!":k==="tie"?"Remis":"Przegrana"}</b></div>`;
  document.body.appendChild(e); const off=()=>{ e.remove(); if(GBE.fx===G&&GBE.ok!==G){ GBE.fxT=0; if(GP.G===G) renderGym(); } }; e.addEventListener("pointerdown",ev=>{ ev.preventDefault(); }); e.addEventListener("click",off); setTimeout(()=>e.remove(),ms); return ms; }catch(x){ return 0; } }
/* true, gdy wolno już pokazać popup/pasek wyniku; zapis wyniku i postępu NIE czeka (dzieje się w renderze jak dotąd) */
function gbEndReady(G){ if(GBE.g!==G){ GBE.g=G; GBE.t0=Date.now(); GBE.ok=null; clearTimeout(GBE.tm); }
  if(GBE.ok===G) return true; const n=Date.now(), cap=GBE.t0+(GP.speed===1?GBE_MAX*.6:GBE_MAX);
  if(GBE.fx===G&&n<GBE.fxT){ gbEndPoll(G,GBE.fxT-n+20); return false; }
  if(n>=GBE.t0+GBE_MIN&&(GBE.fx===G||!gbEndBusy()||n>=cap)){ /* po scenie końca okno od razu */ if(GBE.fx!==G){ GBE.fx=G; const ms=gbEndFx(G); if(ms){ GBE.fxT=n+ms; gbEndPoll(G,ms+20); return false; } } GBE.ok=G; try{ document.querySelectorAll(".gb-dmgpop,.gb-dmgtok").forEach(e=>e.remove()); }catch(e){} GBE.log={dt:n-GBE.t0,cap:n>=cap,skip:!!GP.skip,w:!!GB_FX.w,coin:!!GB_COIN.run,el:((document.querySelector(GBE_SEL)||{}).className||""),q:GBQ.q.length,endAt:GBQ.endAt-n,hold:GBQ.hold-n,spot:GBQ.spot-n,until:GB_FX.until-n}; return true; }
  try{ (GBE.hist=GBE.hist||[]).push([n-GBE.t0,(GB_FX.w?"w ":"")+(GBQ.q.length?"q ":"")+(n<GBQ.endAt?"endAt ":"")+(n<GBQ.spot?"spot ":"")+(n<GBQ.hold?"hold ":"")+(n<GB_FX.until?"until ":"")+(GB_COIN.run||GB_COIN.q.length?"coin ":"")+((document.querySelector(GBE_SEL)||{}).className||"")]); if(GBE.hist.length>40) GBE.hist.shift(); }catch(e){}
  gbEndPoll(G,GBE_MIN);
  return false; }
/* animacja rzutu monetą: każdy wpis „Rzut monetą…” w logu */
const GB_COIN={q:[],run:false,gid:0,res:{},skip:false,wake:null};
function gbCoinWait(ms){ if(GB_COIN.skip||GP.skip) return Promise.resolve(); return new Promise(r=>{ const t=setTimeout(()=>{ GB_COIN.wake=null; r(); },ms); GB_COIN.wake=()=>{ clearTimeout(t); GB_COIN.wake=null; r(); }; }); }
function gbCoinQ(s,who){ if(GP.coinMute||!document.getElementById("gymMain")) return;
  const m=s.match(/^Rzut monetą(?: \((.*?)\))?: ((?:orzeł|reszka)(?:, (?:orzeł|reszka))*)/); if(!m) return; /* zgł. 175958: wszystkie rzuty */
  const g=++GB_COIN.gid, cs=m[2].split(", ").map((x,i,a)=>({h:x==="orzeł",why:m[1]||"",who,g,i,n:a.length}));
  if(GP.coinDefer){ GP.coinDefer.push(...cs); return; }
  while(GB_COIN.q.length+cs.length>12&&GB_COIN.q.length) GB_COIN.q.shift();
  GB_COIN.q.push(...cs); if(!GB_COIN.run) setTimeout(gbCoinRun,30); }
function gbCoinIdle(){ return new Promise(r=>{ const t=()=>!GP.skip&&!GB_COIN.skip&&(GB_COIN.run||GB_COIN.q.length)?setTimeout(t,80):r(); t(); }); }
async function gbCoinPlay(cs){ if(!cs||!cs.length||GP.skip) return; GB_COIN.q.push(...cs); if(!GB_COIN.run) gbCoinRun(); await gbCoinIdle(); }
async function gbCoinRun(){ GB_COIN.run=true; GB_COIN.skip=false; try{ await gbQIdle(); }catch(e){}
  for(let k=0;k<14&&!GP.skip&&!GB_COIN.skip&&document.querySelector(".gb-trfly");k++) await gbCoinWait(80); /* najpierw karta Trenera, potem moneta */
  while(GB_COIN.q.length&&!GP.skip&&!GB_COIN.skip){ const c=GB_COIN.q.shift(), multi=(c.n||1)>1, last=!multi||c.i===c.n-1, fast=multi||GB_COIN.q.length>1, red=matchMedia("(prefers-reduced-motion:reduce)").matches;
    let el=document.getElementById("gbCoin"); if(!el){ el=document.createElement("div"); el.id="gbCoin"; el.setAttribute("aria-live","polite"); el.title="Dotknij, aby pominąć animację"; el.addEventListener("click",()=>{ GB_COIN.skip=true; GB_COIN.q.length=0; if(GB_COIN.wake) GB_COIN.wake(); }); document.body.appendChild(el); }
    const who=c.who===0?"Twój rzut":c.who===1?"Rzut rywala":"Rzut monetą", done=GB_COIN.res[c.g]||(GB_COIN.res[c.g]=[]);
    const face=h=>`<i class="${h?"h":"t"}">${h?"🦅":"1"}</i>`;
    const tally=multi?`<span class="gb-ctally" aria-hidden="true">${Array.from({length:c.n},(_,j)=>j<done.length?face(done[j]):`<i class="q${j===c.i?" now":""}">?</i>`).join("")}</span>`:"";
    const sparks=c.h?Array.from({length:8},(_,j)=>`<em class="gb-cspark" style="--a:${j*45+22}deg"></em>`).join(""):"";
    const edge=[-3,-2,-1,0,1,2,3].map(z=>`<u style="transform:translateZ(${z}px)"></u>`).join("");
    const spd=GP.speed===1; el.className="gb-coinov"+(fast?" fast":"")+(spd?" spd":"")+(red?" red":"");
    el.innerHTML=`<div class="gb-coinbox"><div class="gb-cstage"><span class="gb-cshad"></span><span class="gb-cring ${c.h?"h":"t"}"></span>${sparks}<div class="gb-coin ${c.h?"h":"t"}"><i class="fh">🦅</i>${edge}<i class="ft">1</i></div></div><b class="${c.h?"h":"t"}">${c.h?"Orzeł!":"Reszka!"}</b><small>🪙 ${who}${c.why?` · ${esc(c.why)}`:""}${multi?` · rzut ${c.i+1} z ${c.n}`:""}</small>${tally}<span class="gb-coinskip">Dotknij, aby pominąć</span></div>`;
    void el.offsetWidth; el.classList.add("go");
    await gbCoinWait(red?1500:spd?(fast?680:950):fast?1850:2700); done.push(c.h);
    if(GB_COIN.skip||GP.skip) break;
    if(multi&&last){ const now=el.querySelector(".gb-ctally .now"); if(now){ now.className=c.h?"h":"t"; now.textContent=c.h?"🦅":"1"; }
      const sm=el.querySelector(".gb-coinbox small"), o=done.filter(Boolean).length; if(sm) sm.textContent=`🪙 ${who} · orły: ${o} z ${c.n}`;
      await gbCoinWait(red?1000:spd?500:1300); }
    if(last) delete GB_COIN.res[c.g];
    if(GB_COIN.skip||GP.skip) break;
    el.classList.add("out"); await gbCoinWait(spd?110:220); } /* "go" zostaje do końca zanikania, inaczej moneta na chwilę wraca orłem do góry */
  if(GB_COIN.skip||GP.skip){ GB_COIN.q.length=0; GB_COIN.res={}; }
  const el=document.getElementById("gbCoin"); if(el) el.className="gb-coinov"; GB_COIN.run=false; GB_COIN.skip=false;
  if(GP.G&&GP.G.over) renderGym(); }
/* animacja zagrania Trenera z ręki: ręka → środek (duża, przechylona) → odrzucone */
function gbTrPre(G,id){ try{ if(GP.skip||!document.getElementById("gymMain")) return null;
  const a=(G.legal()||[]).find(x=>x.id===id); if(!a||a.hi==null) return null; const c=G.P[gpMeIdx()].hand[a.hi]; if(!c||c.c!=="T") return null;
  const el=document.querySelector(`#gymMain .gb-hand [data-gph="${a.hi}"]`); const r=el?el.getBoundingClientRect():null;
  const d=GBD.drop; GBD.drop=null; if(d&&Date.now()-d.t<400) return {c,r:d,drop:true}; /* przeciągnięta: leci spod palca, nie drugi raz z ręki */
  return {c,r:r&&r.width?r:null}; }catch(e){ return null; } }
function gbTrFly(t){ const p=PRINTS[bestPrint(t.c)]; if(!p) return; const red=matchMedia("(prefers-reduced-motion:reduce)").matches;
  document.querySelectorAll(".gb-trfly").forEach(x=>x.remove());
  const W=Math.round(Math.min(230,innerWidth*.46,(innerHeight-160)*63/88)), H=Math.round(W*88/63), cx=innerWidth/2, cy=innerHeight*.44;
  const el=document.createElement("i"); el.className="gb-trfly"; el.setAttribute("aria-hidden","true"); el.setAttribute("style",bg(p,"l"));
  el.style.width=W+"px"; el.style.height=H+"px"; el.style.left=(cx-W/2)+"px"; el.style.top=(cy-H/2)+"px"; document.body.appendChild(el);
  const off=r=>r?`translate(${Math.round(r.left+r.width/2-cx)}px,${Math.round(r.top+r.height/2-cy)}px) scale(${(r.width/W).toFixed(3)})`:"translate(0,40px) scale(.5)";
  const sub=String(t.c.sub||""), toDisc=!/Stadium|Tool/i.test(sub);
  const d=toDisc&&document.querySelector("#gymMain .gb-side.me .gb-pile.disc"), dr=d?d.getBoundingClientRect():null;
  const end=dr&&dr.width?off({left:dr.left,top:dr.top,width:dr.width*.8,height:dr.height})+" rotate(14deg)":"translate(0,-10px) scale(.7)";
  const k=red?[{opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.8},{opacity:0}]
    :[{transform:off(t.r)+" rotate(0deg)",opacity:.9,easing:"cubic-bezier(.2,.8,.3,1)"},
      {transform:"translate(0,0) scale(1.06) rotate(-5deg)",opacity:1,offset:.191,easing:"ease-out"},
      {transform:"translate(0,0) scale(1) rotate(-3deg)",opacity:1,offset:.265},
      {transform:"translate(0,0) scale(1) rotate(-3deg)",opacity:1,offset:.794,easing:"ease-in"},
      {transform:end,opacity:toDisc?.85:0}];
  if(t.drop&&!red) k.splice(0,k.length,{transform:off(t.r)+" rotate(-4deg)",opacity:1,easing:"ease-out"},{transform:"translate(0,0) scale(1) rotate(-3deg)",opacity:1,offset:.25},{transform:"translate(0,0) scale(1) rotate(-3deg)",opacity:1,offset:.7,easing:"ease-in"},{transform:end,opacity:toDisc?.85:0});
  const an=el.animate(k,{duration:red?900:t.drop?800:1020,easing:"linear",fill:"forwards"});
  an.onfinish=()=>{ el.remove(); if(d&&!red){ d.classList.remove("gb-bump"); void d.offsetWidth; d.classList.add("gb-bump"); } };
  setTimeout(()=>el.remove(),2500); }
/* efekty stołu: porównanie stołu przed i po odświeżeniu – ewolucja, obrażenia (i ich przesuwanie), tasowanie kart do talii */
const GB_FX={until:0};
function gbHold(ms){ GB_FX.until=Math.max(GB_FX.until,Date.now()+ms); }
function gbFxSnap(){ try{ if((GYM.tab!=="play"&&!(GYM.tab==="mp"&&GP.pvp))||!GP.G) return null; const M=document.getElementById("gymMain"), B=M&&M.querySelector(".gb-board:not(.gb-curtain)"); if(!B) return null;
  const R=e=>{ const r=e&&e.getBoundingClientRect(); return r&&r.width?{left:r.left,top:r.top,width:r.width,height:r.height}:null; };
  const mons=new Map(); B.querySelectorAll(".gb-mon[data-gbm][data-gbn]").forEach(e=>mons.set(e.dataset.gbm,{n:e.dataset.gbn,u:e.dataset.gbu,ev:e.dataset.gbev||"",d:+e.dataset.gbd||0,id:e.dataset.gbz,r:R(e),st:new Set([...e.querySelectorAll('[class^="st-"]')].map(x=>x.className.slice(3)))}));
  const num=q=>{ const e=B.querySelector(q); return e?+e.textContent||0:0; }, pile=w=>`.gb-side.${w} .gb-pile:not(.disc)`;
  return {g:GP.G,mons,hand:[...B.querySelectorAll(".gb-hand [data-gph]")].slice(0,8).map(R).filter(Boolean),
    deck:[num(pile("me")+" b"),num(pile("op")+" b")],deckR:[R(B.querySelector(pile("me"))),R(B.querySelector(pile("op")))],
    ohand:R(B.querySelector(".gb-ohand .gb-backs")),side:[R(B.querySelector(".gb-side.me")),R(B.querySelector(".gb-side.op"))]}; }catch(e){ return null; } }
function gbEvOf(G,n){ for(const p of G.P) for(const v of Object.values(p)) if(Array.isArray(v)) for(const c of v){ const x=c&&(c.c&&typeof c.c==="object"?c.c:c); if(x&&x.n===n&&x.ev) return x.ev; } return ""; }
/* ===== zasłona nokautu (gym-anim-ko-plansza) ===== */
const GB_CUR={el:null,g:null,t0:0,sides:[],tm:null,x:0,y:0,sy:0,sx:0};
function gbCurGrab(){ try{ if((GYM.tab!=="play"&&!(GYM.tab==="mp"&&GP.pvp))||!GP.G) return null; const B=document.querySelector("#gymMain .gb-board:not(.gb-curtain)"); if(!B) return null; const r=B.getBoundingClientRect(); return r.width?{n:B,r:{left:r.left,top:r.top,width:r.width,height:r.height},sy:scrollY,sx:scrollX}:null; }catch(e){ return null; } }
function gbCurBg(from){ for(let e=from;e&&e.nodeType===1;e=e.parentElement){ const c=getComputedStyle(e).backgroundColor; if(c&&c!=="transparent"&&!/,\s*0\)$/.test(c)) return c; } return "#000"; }
/* stary węzeł planszy -> zasłona; wołane z gbFx przed lunge, gdy wykryto nokaut */
function gbCurMount(ob,red){ if(red||!ob||!ob.n||ob.n.isConnected) return false; const G=GP.G;
  if(GB_CUR.el&&GB_CUR.g===G) return true;
  if(GB_CUR.el) gbCurEnd(true,true);
  const w=document.querySelector("#gymMain .gb-wrap"), nb=w&&w.querySelector(".gb-board:not(.gb-curtain)"); if(!nb) return false;
  const n=ob.n, st=n.style; n.classList.add("gb-curtain"); n.setAttribute("aria-hidden","true"); n.setAttribute("inert",""); n.removeAttribute("id"); n.querySelectorAll("[id]").forEach(e=>e.removeAttribute("id"));
  st.position="fixed"; st.margin="0"; st.boxSizing="border-box"; st.left=ob.r.left+"px"; st.top=ob.r.top+"px"; st.width=ob.r.width+"px"; st.height=ob.r.height+"px"; st.overflow="hidden"; st.zIndex="65"; st.pointerEvents="none"; st.background=gbCurBg(w);
  nb.before(n); Object.assign(GB_CUR,{el:n,g:G,t0:Date.now(),sides:[],x:ob.r.left,y:ob.r.top,sy:ob.sy,sx:ob.sx}); document.body.classList.add("gb-kocur");
  clearInterval(GB_CUR.tm); GB_CUR.tm=setInterval(gbCurTick,40); return true; }
/* kolejne renderGym zastępują DOM planszy – zasłona wraca na nowe miejsce */
function gbCurKeep(){ const c=GB_CUR; if(!c.el) return true; if(c.el.isConnected) return true; const w=document.querySelector("#gymMain .gb-wrap"), nb=w&&w.querySelector(".gb-board:not(.gb-curtain)"); if(!nb) return false; nb.before(c.el); return true; }
function gbCurTick(){ const c=GB_CUR; if(!c.el) return; const n=Date.now(), G=GP.G;
  if(G!==c.g||GP.skip||(GYM.tab!=="play"&&!(GYM.tab==="mp"&&GP.pvp))||n-c.t0>9500||!gbCurKeep()) return gbCurEnd(true);
  if(n-c.t0<200) return;
  const ko=GBQ.q.some(i=>i.k==="ko"&&i.g===G)||(GBQ.cur&&GBQ.cur.k==="ko"&&n<GBQ.curEnd);
  if(!ko&&!document.querySelector(".gb-kofall,.gb-koprz,.gb-kobanner,.gb-koring")) gbCurEnd(false); }
/* koniec zasłony; force = przerwanie (tap, bezpiecznik, nowa partia): kasuje też resztę nokautu */
function gbCurEnd(force,silent){ const c=GB_CUR; if(!c.el) return; clearInterval(c.tm); c.tm=null; const el=c.el, sides=c.sides, G=c.g; c.el=null; c.sides=[]; try{ el.remove(); }catch(e){} document.body.classList.remove("gb-kocur");
  if(force&&!silent){ try{ document.querySelectorAll(".gb-kofall,.gb-koprz,.gb-kobanner,.gb-koring").forEach(e=>e.remove()); GBQ.q=GBQ.q.filter(i=>!(i.k==="ko"&&i.g===G)); if(GBQ.cur&&GBQ.cur.k==="ko"){ const n=Date.now(); GBQ.curEnd=Math.min(GBQ.curEnd,n); GBQ.endAt=Math.min(GBQ.endAt,n+120); clearTimeout(GBQ.t); GBQ.t=null; gbQKick(120); } }catch(e){} }
  if(!silent){ try{ if(!force&&!matchMedia("(prefers-reduced-motion:reduce)").matches) sides.forEach(sd=>{ const m=document.querySelector(`#gymMain .gb-side.${sd} .gb-act .gb-mon`); if(m&&m.animate) m.animate([{opacity:0,transform:"scale(.92)"},{opacity:1,transform:"none"}],{duration:200,easing:"ease-out"}); }); }catch(e){} try{ gpPickSync(); }catch(e){} } }
function gbCurMon(key){ return GB_CUR.el?GB_CUR.el.querySelector(`.gb-mon[data-gbm="${key}"]`):null; }
function gbCurHide(key){ const m=gbCurMon(key); if(m) m.style.visibility="hidden"; }
function gbCurPrz(forMe,idx,fl){ const t0=Date.now(), go=()=>{ const c=GB_CUR.el; if(!c) return; if(fl&&fl.isConnected&&+getComputedStyle(fl).opacity<=.05&&Date.now()-t0<8000) return requestAnimationFrame(go); const sl=c.querySelectorAll(`.gb-side.${forMe?"me":"op"} .gb-prizes i`)[idx]; if(sl) sl.classList.add("gone"); }; requestAnimationFrame(go); } /* slot gone w chwili, gdy karta Nagrody staje sie widoczna (start lotu) */
/* pokonany: PŻ w zasłonie schodzą do 0; gdy liczby obrażeń nie pokazał atak (Ławka, trucizna, zdolność) – pokaż pozostałe PŻ nad nim */
function gbCurDmg(dd,forMe,AK,pp,red){ if(!GB_CUR.el) return; GB_CUR.sides.push(forMe?"op":"me"); if(!dd) return; const m=gbCurMon(dd.k); if(!m) return; const h=m.querySelector(".gb-hp"), bar=m.querySelector(".gb-hpb i"), rem=h?parseInt(h.textContent,10):0;
  const act=AK===0?"1:-1":AK===1?"0:-1":""; if(!(pp&&dd.k===act)&&rem>0&&dd.r){ gbDmgPop({m:{r:dd.r},k:dd.k,dd:rem},red); GBQ.spot=Math.min(GBQ.spot,Date.now()+100); }
  if(h){ h.textContent="0"; h.classList.add("low"); } if(bar) bar.style.width="0%"; }
document.addEventListener("scroll",()=>{ const c=GB_CUR; if(c.el){ c.el.style.top=(c.y+c.sy-scrollY)+"px"; c.el.style.left=(c.x+c.sx-scrollX)+"px"; } },{passive:true});
window.addEventListener("resize",()=>{ if(GB_CUR.el) gbCurEnd(true); },{passive:true});
window.addEventListener("orientationchange",()=>{ if(GB_CUR.el) gbCurEnd(true); },{passive:true});
document.addEventListener("pointerdown",()=>{ const c=GB_CUR; if(!c.el||Date.now()-c.t0<450) return; gbCurEnd(true); const sw=ev=>{ ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener("click",sw,{capture:true,once:true}); setTimeout(()=>document.removeEventListener("click",sw,true),600); },true);
function gbFx(a,b,ob){ const AK=GB_FX.atk, ST=GB_FX.st; GB_FX.atk=null; GB_FX.st=null; if(!a||!b||a.g!==b.g||GP.skip||GP.setup||GP.noFx) return; const G=b.g, red=matchMedia("(prefers-reduced-motion:reduce)").matches; try{ const pz0=GP.framePz||gbStPz(G); if(GB_FX.pzG===G&&GB_FX.pz&&(pz0[0]>GB_FX.pz[0]||pz0[1]>GB_FX.pz[1])) gbCurMount(ob,red); }catch(e){} if(AK===0){ GBQ.q=GBQ.q.filter(i=>{ gbQLog("drop-stale",i); return false; }); } if(AK===0||AK===1){ try{ gbLunge(AK,red); }catch(e){} GBQ.hold=Math.max(GBQ.hold,Date.now()+900+gbPad(PAD_ATK_PO)); }
  const lag=document.querySelector(".gb-trfly")?850:0, evo=[], dm=[];
  b.mons.forEach((m,k)=>{ const o=a.mons.get(k); if(!o||!m.r) return; const ev=o.u===m.u&&o.n!==m.n&&!!m.ev&&(m.ev===o.n||gbEvOf(G,m.ev)===o.n);
    if(ev) evo.push({o,m,k}); if((ev||o.n===m.n)&&o.u===m.u&&m.d!==o.d) dm.push({m,k,dd:m.d-o.d}); });
  const neg=dm.filter(x=>x.dd<0), pos=dm.filter(x=>x.dd>0);
  if(neg.length===1&&pos.length===1&&-neg[0].dd===pos[0].dd) gbDmgMove(neg[0].m.r,pos[0],red); else dm.forEach(x=>gbDmgPop(x,red,ST)); try{ gbStAfter(G,a,b,dm,ST,AK===0||AK===1); }catch(e){}
  evo.forEach((e,j)=>gbEvo(e,lag+j*2200,red)); try{ gbSwapFx(a,b,lag,red); }catch(e){} let hasKo=false;
  try{
    const pzNow=GP.framePz||gbStPz(G);
    if(GB_FX.pzG===G && GB_FX.pz){
      const dMe=pzNow[0]-GB_FX.pz[0], dOp=pzNow[1]-GB_FX.pz[1]; hasKo=dMe>0||dOp>0; GB_FX.koNb=(AK===0||AK===1)?Date.now()+900+gbPad(PAD_ATK_PO):0;
      let pp=false; if(dMe>0||dOp>0){ try{ pp=gbKoDmg(a,b,AK,dMe,dOp,red); }catch(e){} }
      const kos=[]; if(dMe>0) kos.push([true,dMe]); if(dOp>0) kos.push([false,dOp]); if(AK===1) kos.reverse(); kos.forEach(k=>{ let dd=null; try{ dd=gbKoDead(a,b,k[0]); }catch(e){} try{ gbCurDmg(dd,k[0],AK,pp,red); }catch(e){} gbKoBurst(k[0],k[1],red,dd); });
    }
    GB_FX.pzG=G; GB_FX.pz=pzNow;
  }catch(e){}
  try{ if(typeof gbAnimDirPost==="function") gbAnimDirPost(G,AK,AK===0||AK===1,{evo,dm,a,b,red,ko:hasKo,st:ST}); }catch(e){}
  [0,1].forEach(i=>{ const k=b.deck[i]-a.deck[i]; if(k>=2&&b.deckR[i]) gbShuf(i?(a.ohand?[a.ohand]:null):(a.hand.length?a.hand:null),b.deckR[i],Math.min(k,7),b.side[i],lag?900:0,red,i); }); }
function gbFxEl(cls,r,html){ const e=document.createElement("i"); e.className=cls; e.setAttribute("aria-hidden","true"); if(html!=null) e.innerHTML=html;
  if(r){ e.style.left=r.left+"px"; e.style.top=r.top+"px"; e.style.width=r.width+"px"; e.style.height=r.height+"px"; } document.body.appendChild(e); setTimeout(()=>e.remove(),6000); return e; }
/* ===== centralna kolejka komunikatów (pas): KO 3 > Ewolucja 2 > banery tury 1; odstęp 180 ms; TTL; pominięcie po „Pomiń”/wejściu gracza ===== */
const GBQ={hold:0,spot:0,q:[],cur:null,curEnd:0,endAt:0,t:null,seq:0,gid:0,seen:new Set(),inp:0,log:[]};
const gbQMul=()=>GP.speed===2?1:.6, GBQ_GAP=180, gbQDur=i=>i.fixed?i.dur:Math.round(i.dur*gbQMul());
function gbQExt(){ return Date.now()<GBQ.spot||!!(GB_COIN.run||GB_COIN.q.length||document.querySelector(".gb-fly.in,.gb-fly.fl2,.gb-fly.out,.gb-trfly,.gb-kofall,.gb-koprz")); }
function gbQBacklog(){ let ms=Math.max(0,GBQ.endAt-Date.now(),...GBQ.q.map(i=>(i.nb||0)-Date.now())); GBQ.q.forEach(i=>{ ms+=gbQDur(i)+(i.gap!=null?i.gap:GBQ_GAP); }); return ms; }
function gbQLog(a,it){ GBQ.log.push({t:Date.now(),a,k:it.k,x:it.key||""}); if(GBQ.log.length>200) GBQ.log.splice(0,100); }
function gbQ(it){ if(it.key){ if(GBQ.seen.has(it.key)) return; GBQ.seen.add(it.key); if(GBQ.seen.size>80) GBQ.seen=new Set([...GBQ.seen].slice(-40)); }
  it.at=Date.now(); it.seq=++GBQ.seq; it.g=GP.G; GBQ.q.push(it); GBQ.q.sort((a,b)=>b.pri-a.pri||a.seq-b.seq); gbQLog("q",it); gbHold(gbQBacklog()); gbQKick(0); }
function gbQKick(ms){ if(GBQ.t) return; GBQ.t=setTimeout(gbQRun,Math.max(0,ms)); }
function gbQRun(){ GBQ.t=null; const now=Date.now();
  if(GP.skip||!GP.G||GYM.tab!=="play") GBQ.q=GBQ.q.filter(i=>{ if(i.pri>=3&&GP.G&&i.g===GP.G) return true; gbQLog("drop-skip",i); return false; });
  if(now<GBQ.endAt){ gbQKick(GBQ.endAt-now); return; }
  GBQ.cur=null;
  if(GBQ.q.length&&now<GBQ.hold){ gbQKick(GBQ.hold-now); return; }
  while(GBQ.q.length){ const it=GBQ.q[0];
    if((it.g&&it.g!==GP.G)||(it.valid&&!it.valid())||(it.ttl&&now-Math.max(it.at,GBQ.hold)>it.ttl)){ GBQ.q.shift(); gbQLog("drop",it); continue; }
    if(it.nb>now){ gbQKick(it.nb-now); return; } /* „nie przed”: KO dopiero po animacji ataku */
    if(it.pri<2&&GBQ.abHold>now){ gbQKick(100); return; }
    if(gbQExt()){ it.ext0=it.ext0||now; if(now-it.ext0<3500){ gbQKick(60); return; } }
    GBQ.q.shift(); const d=gbQDur(it); it.t0=now; GBQ.cur=it; GBQ.curEnd=now+d; GBQ.endAt=now+d+(it.gap!=null?it.gap:GBQ_GAP); gbQLog("start",it);
    try{ it.run(d); }catch(e){} gbQKick(d+(it.gap!=null?it.gap:GBQ_GAP)); return; } }
async function gbQIdle(){ for(let k=0;k<70&&!GP.skip&&Date.now()<GBQ.curEnd;k++) await new Promise(r=>setTimeout(r,50)); await gbKoIdle(); }
/* czeka, aż oczekujący/trwający NOKAUT (i jego oddech) zniknie z pasa; maks. 9 s */
async function gbKoIdle(){ const t0=Date.now(); while(!GP.skip&&GP.G&&Date.now()-t0<9000){ const n=Date.now(), c=GBQ.cur&&GBQ.cur.k==="ko"&&n<GBQ.endAt; if(!(GBQ.q.some(i=>i.k==="ko"&&i.g===GP.G)||c||document.querySelector(".gb-kofall,.gb-koprz,.gb-curtain"))) break; await new Promise(r=>setTimeout(r,50)); } }
document.addEventListener("pointerdown",()=>{ GBQ.inp=Date.now(); const c=GBQ.cur, n=Date.now(); if(c&&c.dismiss&&n<GBQ.curEnd&&n-c.t0>450){ try{ c.dismiss(); }catch(e){} GBQ.curEnd=n; GBQ.endAt=n+120; clearTimeout(GBQ.t); GBQ.t=null; gbQKick(120); } },true);
function gbBannerRun(it,d){ const el=document.createElement("div"); el.className="gb-banner "+(it.k==="end"?"end":"start"); el.setAttribute("aria-hidden","true"); el.textContent=it.text; el.style.animationDuration=(d/1000)+"s";
  document.body.appendChild(el); it.dismiss=()=>el.remove(); setTimeout(()=>el.remove(),d+100); }
function gbBanScan(){ document.querySelectorAll("#gymMain .gb-banmark").forEach(m=>{ if(m.__d) return; m.__d=1; const G=GP.G; if(!G) return; const end=m.dataset.k==="end", T=+m.dataset.t; G.__qid=G.__qid||++GBQ.gid;
  if(!end){ const n=Date.now(); if(GBQ.lastS&&GBQ.lastS.g===G&&n-GBQ.lastS.t<900) return; GBQ.lastS={g:G,t:n}; } /* endTurn→startTurn: dwa rendery z różnym T w ~200 ms = jeden baner */
  const it={k:end?"end":"start",key:(end?"e":"s")+T+":"+G.__qid,pri:1,dur:end?1250:1600,ttl:end?1200:4000,
    text:end?"⏳ Koniec Twojej tury · Tura rywala":"✨ Zaczyna się Twoja tura!"};
  it.valid=()=>GP.G===G&&!G.over&&(end||GBQ.inp<it.at); it.run=d=>gbBannerRun(it,d); gbQ(it); }); }
/* ===== animacja zdolności (Ability): poświata + pikselowy odznaczek nad Pokémonem, w pasie GBQ (pri 2) ===== */
const GB_ABC={Grass:"#43a047",Fire:"#f4511e",Water:"#1e88e5",Lightning:"#fdd835",Psychic:"#ab47bc",Fighting:"#c0733f",Darkness:"#7b5fc0",Metal:"#90a4ae",Dragon:"#d4a017",Fairy:"#ec6fa8",Colorless:"#cfd8dc"};
function gbAbInfo(f,side,G){ try{ if(!f||!f.c||!G) return null; const P=G.P[side], pos=f===P.act?-1:P.bench.indexOf(f); if(pos===-1&&f!==P.act) return null;
  const ab=(f.c.ab&&f.c.ab[0])||{}, ty=(f.c.t&&f.c.t[0])||"Colorless"; return {pos,mine:side===gpMeIdx(),cn:f.c.n,name:ab.n||"Zdolność",col:GB_ABC[ty]||GB_ABC.Colorless}; }catch(e){ return null; } }
function gbAbDet(G,cap,seen){ try{ if(!/^[^:]{1,30}: zdolność /.test(cap)) return null; const P=G.P[1], f=[P.act,...P.bench].filter(Boolean).find(x=>x.used===G.T&&!seen.has(x)); if(!f) return null; seen.add(f); return gbAbInfo(f,1,G); }catch(e){ return null; } }
function gbAbDet2(G,cap,seen){ try{ const P=G.P[1], f=[P.act,...P.bench].filter(Boolean).find(x=>x.used===G.T&&!seen.has(x)&&x.c&&x.c.ab&&x.c.ab.length); if(!f) return null; seen.add(f); return gbAbInfo(f,1,G); }catch(e){ return null; } }
function gbAbPlay(I,G,w){ try{ if(!I||!G||GP.skip||!GP.anim||GP.setup||!document.getElementById("gymMain")) return; if(I.mine&&G.pend&&document.getElementById("gpPick")&&(w||0)<400){ GBQ.abHold=Date.now()+700; setTimeout(()=>gbAbPlay(I,G,(w||0)+1),150); return; } /* okno wyboru zasłania Pokémona: animacja po zamknięciu okna */ if(GBQ.q.filter(x=>x.k==="ab").length>=2) return;
  GBQ.abHold=0; const it={k:"ab",pri:2,dur:1500,ttl:6000,run:d=>gbAbRun(I,d)}; it.valid=()=>GP.G===G&&Date.now()-it.at<6000; gbQ(it); clearTimeout(GBQ.t); GBQ.t=null; gbQRun(); }catch(e){} }
function gbAbPost(G){ const I=GB_FX.ab; GB_FX.ab=null; if(I) gbAbPlay(I,G); }
function gbAbRun(I,d){ const red=matchMedia("(prefers-reduced-motion:reduce)").matches, side=I.mine?0:1; let el=document.querySelector(`#gymMain .gb-mon[data-gbm="${side}:${I.pos}"]`);
  if(!el||el.dataset.gbn!==I.cn) el=[...document.querySelectorAll(`#gymMain .gb-mon[data-gbm^="${side}:"]`)].find(e=>e.dataset.gbn===I.cn); if(!el) return;
  const r=el.getBoundingClientRect(); if(!r.width) return; const mx=r.left+r.width/2, my=r.top+r.height/2, made=[];
  const mk=(cls,html)=>{ const e=document.createElement(cls==="gb-abfx"?"div":"i"); e.className=cls; e.setAttribute("aria-hidden","true"); e.style.setProperty("--ac",I.col); if(html!=null) e.innerHTML=html; document.body.appendChild(e); made.push(e); return e; };
  const b=mk("gb-abfx",`<small>✦ ZDOLNOŚĆ ✦</small><b>${esc(I.name)}</b>`), bw=b.offsetWidth, bh=b.offsetHeight;
  let x=Math.min(Math.max(mx-bw/2,6),innerWidth-bw-6), y=r.top-bh-8; if(y<6) y=Math.min(r.bottom+8,innerHeight-bh-6); b.style.left=Math.round(x)+"px"; b.style.top=Math.round(y)+"px";
  const dur=Math.max(300,d*.97);
  if(b.animate) b.animate(red?[{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.85},{opacity:0}]:[{transform:"translateY(10px) scale(.7)",opacity:0,easing:"steps(4,end)"},{transform:"translateY(0) scale(1)",opacity:1,offset:.16},{transform:"translateY(0) scale(1)",opacity:1,offset:.84},{transform:"translateY(-6px) scale(1)",opacity:0}],{duration:dur,fill:"both"});
  if(!red&&el.animate){ const im=el.querySelector(".im")||el, c=I.col;
    im.animate([{boxShadow:`0 0 0 0 ${c}`,filter:"brightness(1)"},{boxShadow:`0 0 20px 7px ${c}`,filter:"brightness(1.35)",offset:.2},{boxShadow:`0 0 4px 1px ${c}`,filter:"brightness(1.05)",offset:.42},{boxShadow:`0 0 20px 7px ${c}`,filter:"brightness(1.3)",offset:.62},{boxShadow:`0 0 0 0 ${c}`,filter:"brightness(1)"}],{duration:dur,easing:"steps(10,end)"});
    const S=Math.round(Math.max(r.width,r.height)); [0,.22].forEach(dl=>{ const g=mk("gb-abring"); g.style.left=Math.round(mx-S/2)+"px"; g.style.top=Math.round(my-S/2)+"px"; g.style.width=g.style.height=S+"px";
      g.animate([{transform:"scale(.55)",opacity:.95},{transform:"scale(1.55)",opacity:0}],{duration:dur*.55,delay:dl*dur,easing:"steps(6,end)",fill:"both"}); });
    for(let j=0;j<10;j++){ const q=mk("gb-abpx"), sz=j%3?5:7, ang=-Math.PI/2+(j/9-.5)*Math.PI*1.1, dist=r.height*(.55+Math.random()*.5);
      q.style.left=Math.round(mx-sz/2)+"px"; q.style.top=Math.round(my-sz/2)+"px"; q.style.width=q.style.height=sz+"px"; if(j%2) q.style.background="#fff";
      q.animate([{transform:"translate(0,0)",opacity:1},{transform:`translate(${Math.round(Math.cos(ang)*dist)}px,${Math.round(Math.sin(ang)*dist)}px)`,opacity:0}],{duration:dur*.6,delay:dur*(.05+.04*j),easing:"steps(5,end)",fill:"both"}); } }
  const kill=()=>made.forEach(e=>e.remove()); setTimeout(kill,d+120); return kill; }
function gbKoBurst(forMe, delta, red, dead){ const G=GP.G; if(GBQ.q.some(i=>i.k==="ko"&&i.g===G&&Date.now()-i.at<400&&i.fm===forMe)) return; const nb0=GB_FX.koNb||0, sp=GBQ.spot>Date.now()?GBQ.spot:0, nb=(nb0||sp)?Math.max(nb0,sp)+gbPad(PAD_KO_PRZED):0; GB_FX.koNb=0; const nom=red?2000:2250+150*(Math.max(1,Math.min(delta,4))-1); gbQ({k:"ko",pri:3,dur:nom,ttl:9000,nb,gap:gbPad(PAD_KO_PO),fm:forMe,run:d=>gbKoBurst0(forMe,delta,red,d,dead,nom)}); }
/* liczba obrażeń na miejscu pokonanego Pokémona (znika ze stołu, więc zwykły diff jej nie pokazuje) */
function gbKoDmg(a,b,AK,dMe,dOp,red){ if(AK!==0&&AK!==1) return; const key=AK===0?"1:-1":"0:-1", o=a.mons.get(key), m=b.mons.get(key); if(!o||!o.r||(m&&m.u===o.u)) return; if(AK===0?dMe<=0:dOp<=0) return;
  const L=GP.log||[], n=GP.logN||L.length; let dd=0; for(let i=Math.min(n,L.length)-1;i>=0&&i>=n-8;i--){ const mm=plain(L[i]).match(/atakuje „[^”]+” za (\d+)/); if(mm){ dd=+mm[1]; break; } }
  if(dd>0){ gbDmgPop({m:{r:o.r},k:key,dd},red); return true; } }
/* pokonany Pokémon (dawny prostokąt i druk) z migawki przed odświeżeniem: na stronie pokonanego zniknął element o unikalnym id */
function gbKoDead(a,b,forMe){ const sd=forMe?"1":"0", alive=new Set(); b.mons.forEach((m,k)=>{ if(k[0]===sd) alive.add(m.u); }); let best=null;
  a.mons.forEach((o,k)=>{ if(k[0]!==sd||alive.has(o.u)||!o.r) return; if(!best||k===sd+":-1") best={r:o.r,id:o.id,n:o.n,k}; }); return best; }
/* spadanie do discardu + lot nagród (pozycje z DOM w chwili startu elementu pasa) */
function gbKoSeq(forMe,delta,red,d,dead,nom){ if(GP.skip) return; const s=d/nom, sd=forMe?"op":"me", W0=document.querySelector("#gymMain"); if(!W0) return;
  const disc=W0.querySelector(`.gb-side.${sd} .gb-pile.disc`), dr=disc&&disc.getBoundingClientRect(), cen=r=>[r.left+r.width/2,r.top+r.height/2], bump=e=>{ if(e){ e.classList.remove("gb-bump"); void e.offsetWidth; e.classList.add("gb-bump"); } };
  if(red){ setTimeout(()=>bump(disc),Math.round(d*.5)); return; }
  try{ if(dead) gbCurHide(dead.k); }catch(e){}
  if(dead&&dead.r&&dr&&dr.width){ const r=dead.r, W=Math.round(Math.max(40,Math.min(r.width,100))), H=Math.round(W*88/63), [cx,cy]=cen(r), [tx,ty]=cen(dr), p=PRINTS[dead.id], T=Math.round(1350*s), dx=Math.round(tx-cx), dy=Math.round(ty-cy), sc=(Math.max(dr.width*.8,14)/W).toFixed(3);
    const mk=(att,ox,oy)=>{ const g=gbFxEl("gb-kofall"+(att?" att":""),{left:cx-W/2+ox,top:cy-H/2+oy,width:W,height:H}); if(!att&&p) g.style.cssText+=";"+bg(p,"l");
      g.animate([{transform:"scale(1.12)",opacity:1,filter:"brightness(2.2)"},{transform:"scale(1)",opacity:1,filter:"brightness(1)",offset:.1},{transform:"scale(1)",opacity:1,filter:"brightness(1)",offset:.667,easing:"cubic-bezier(.5,0,.9,.6)"},
        {transform:`translate(${dx}px,${dy}px) rotate(${att?-8:16}deg) scale(${sc})`,opacity:.9}],{duration:T,fill:"forwards"}).onfinish=()=>{ g.remove(); GBQ.koDone=Date.now()+900; if(!att) bump(disc); }; return g; };
    mk(true,-6,5); mk(true,5,8); mk(false,0,0); }
  const side=W0.querySelector(`.gb-side.${forMe?"me":"op"}`), slots=[...W0.querySelectorAll(`.gb-side.${forMe?"me":"op"} .gb-prizes i`)].filter(e=>!e.closest(".gb-curtain")), gone=slots.filter(e=>e.classList.contains("gone")), use=(gone.length?gone:slots).slice(-Math.min(delta,6));
  let hand=forMe?W0.querySelector(".gb-hand"):W0.querySelector(".gb-ohand .gb-backs"); if(!forMe&&!(hand&&hand.getBoundingClientRect().width)) hand=W0.querySelector(".gb-ohand"); const hr=(hand&&hand.getBoundingClientRect())||(side&&side.getBoundingClientRect());
  if(!hr||!hr.width||!use.length) return; const [hx,hy]=cen(hr), n=use.length;
  use.forEach((e,j)=>{ const q=e.getBoundingClientRect(); if(!q.width) return; const W=Math.max(26,Math.round(q.width*(forMe?1.5:1.1))), H=Math.round(W*88/63), [qx,qy]=cen(q), dx=Math.round(hx-qx+(j-(n-1)/2)*14), dy=Math.round(hy-qy), sg=j%2?1:-1;
    const el=gbFxEl("gb-koprz",{left:qx-W/2,top:qy-H/2,width:W,height:H}), op=forMe?1:.6;
    el.animate([{opacity:0,transform:"scale(.6)"},{opacity:op,transform:"scale(1)",offset:.08},
      {opacity:op,transform:`translate(${Math.round(dx*.5)}px,${Math.round(dy*.5-(forMe?34:12))}px) rotate(${forMe?sg*10:0}deg) scale(${forMe?1.15:.9})`,offset:.5},
      {opacity:forMe?.9:0,transform:`translate(${dx}px,${dy}px) rotate(${forMe?sg*4:0}deg) scale(${forMe?.8:.6})`}],{duration:Math.round(600*s),delay:Math.round((1350+j*150)*s),easing:"ease-in-out",fill:"both"}).onfinish=()=>{ el.remove(); GBQ.koDone=Date.now()+900; if(j===n-1){ bump(hand); } }; try{ gbCurPrz(forMe,slots.indexOf(e),el); }catch(_){} }); }
function gbKoBurst0(forMe, delta, red, d, dead, nom){
  const tgt=document.querySelector(forMe?"#gymMain .gb-side.op .gb-act":"#gymMain .gb-side.me .gb-act")||document.querySelector("#gymMain .gb-board");
  const brd=document.querySelector("#gymMain .gb-board");
  if(!red && brd){ brd.classList.remove("gb-ko-shake"); void brd.offsetWidth; brd.classList.add("gb-ko-shake"); setTimeout(()=>brd.classList.remove("gb-ko-shake"),450); }
  if(!red && tgt){
    const r=(dead&&dead.r)||tgt.getBoundingClientRect(), ring=document.createElement("div"), RS=dead&&dead.r?Math.round(Math.max(110,Math.max(r.width,r.height)*1.5)):110;
    ring.className="gb-koring"+(forMe?"":" bad");
    ring.style.left=(r.left+r.width/2)+"px"; ring.style.top=(r.top+r.height/2)+"px";
    ring.style.width=RS+"px"; ring.style.height=RS+"px";
    document.body.appendChild(ring); setTimeout(()=>ring.remove(),1000);
  }
  const b=document.createElement("div");
  b.className="gb-kobanner"+(forMe?"":" bad");
  const lbl=delta===1?"1 Nagroda":(delta>=2&&delta<=4?delta+" Nagrody":delta+" Nagród");
  b.innerHTML=forMe?`💥 NOKAUT! +${lbl}!`:`💥 Twój Pokémon padł! (rywal +${lbl})`;
  const bd=(nom&&!red)?d*2000/nom:d; b.style.animationDuration=(bd/1000*.975)+"s"; document.body.appendChild(b); setTimeout(()=>b.remove(),d+150);
  try{ gbKoSeq(forMe,delta,red,d,dead,nom); }catch(e){}
}
function gbDmgPop(x,red,st){ GBQ.spot=Math.max(GBQ.spot,Date.now()+1200); const r=x.m.r, hit=x.dd>0, e=gbFxEl("gb-dmgpop "+(hit?"hit":"heal")+(hit&&st?" dk-"+st:""),null,`${hit?"−":"+"}${Math.abs(x.dd)}`);
  e.style.left=(r.left+r.width/2)+"px"; e.style.top=(r.top+r.height*.35)+"px";
  e.animate(red?[{opacity:0},{opacity:1,offset:.2},{opacity:1,offset:.75},{opacity:0}]
    :[{transform:"translate(-50%,-50%) scale(.4)",opacity:0},{transform:"translate(-50%,-50%) scale(1.25)",opacity:1,offset:.18},{transform:"translate(-50%,-75%) scale(1)",opacity:1,offset:.65},{transform:"translate(-50%,-160%) scale(.9)",opacity:0}],{duration:1300,fill:"forwards"});
  if(hit&&!red){ const el=document.querySelector(`#gymMain .gb-mon[data-gbm="${x.k}"]`); if(el) el.animate([{transform:"none"},{transform:"translateX(-6px) rotate(-2deg)"},{transform:"translateX(6px) rotate(2deg)"},{transform:"translateX(-3px)"},{transform:"none"}],{duration:400}); }
  gbHold(900); }
function gbDmgMove(fr,x,red){ if(red||!fr){ gbDmgPop(x,red); return; } GBQ.spot=Math.max(GBQ.spot,Date.now()+1000); const tr=x.m.r, e=gbFxEl("gb-dmgtok",null,String(x.dd));
  const fx=fr.left+fr.width/2, fy=fr.top+fr.height/2, dx=tr.left+tr.width/2-fx, dy=tr.top+tr.height/2-fy; e.style.left=fx+"px"; e.style.top=fy+"px";
  const an=e.animate([{transform:"translate(-50%,-50%) scale(.5)",opacity:0},{transform:"translate(-50%,-50%) scale(1.2)",opacity:1,offset:.2},
    {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy-30}px)) scale(1)`,opacity:1,offset:.75},{transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.6)`,opacity:0}],{duration:950,easing:"ease-in-out",fill:"forwards"});
  an.onfinish=()=>{ e.remove(); gbDmgPop(x,false); }; gbHold(2000); }
function gbEvo(e,delay,red){ const mine=e.k[0]==="0"; gbHold(delay+(mine?2300:1700));
  setTimeout(()=>gbQ({k:"evo",pri:2,dur:1800,fixed:1,ttl:7000,run:()=>{ if(GP.skip) return; const el=document.querySelector(`#gymMain .gb-mon[data-gbm="${e.k}"]`), r=(el&&el.getBoundingClientRect())||e.m.r; if(!r) return;
    if(el){ el.classList.remove("gb-evoglow"); void el.offsetWidth; el.classList.add("gb-evoglow"); }
    const mx=r.left+r.width/2, my=r.top+r.height/2;
    if(!red){ gbFxEl("gb-evoburst",{left:mx-95,top:my-95,width:190,height:190}).animate([{transform:"scale(.3)",opacity:0},{transform:"scale(1)",opacity:1,offset:.3},{transform:"scale(1.35)",opacity:0}],{duration:1100,fill:"forwards"});
      for(let j=0;j<22;j++){ const sp=gbFxEl("gb-spark"), ang=-Math.PI/2+(Math.random()-.5)*Math.PI*1.5, d=70+Math.random()*120, sz=Math.round(6+Math.random()*7);
        sp.style.left=mx+"px"; sp.style.top=my+"px"; sp.style.width=sp.style.height=sz+"px";
        sp.animate([{transform:"translate(-50%,-50%) scale(1)",opacity:1},{transform:`translate(calc(-50% + ${Math.round(Math.cos(ang)*d)}px),calc(-50% + ${Math.round(Math.sin(ang)*d)}px)) scale(.3)`,opacity:0}],{duration:700+Math.random()*500,delay:Math.random()*150,easing:"cubic-bezier(.2,.8,.3,1)",fill:"both"}); } }
    const p=mine&&PRINTS[e.m.id], W=Math.round(Math.min(220,innerWidth*.44,(innerHeight-200)*63/88)), H=Math.round(W*88/63), cx=innerWidth/2, cy=innerHeight*.42;
    if(p){ const c=document.createElement("i"); c.className="gb-evocard"; c.setAttribute("aria-hidden","true"); c.setAttribute("style",bg(p,"l"));
      c.style.width=W+"px"; c.style.height=H+"px"; c.style.left=(cx-W/2)+"px"; c.style.top=(cy-H/2)+"px"; document.body.appendChild(c); setTimeout(()=>c.remove(),4500);
      const at=`translate(${Math.round(mx-cx)}px,${Math.round(my-cy)}px) scale(${(r.width/W).toFixed(3)})`;
      c.animate(red?[{opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.8},{opacity:0}]
        :[{transform:at+" rotate(0deg)",opacity:0,easing:"cubic-bezier(.2,.8,.3,1)"},{transform:"translate(0,0) scale(1.08) rotate(-6deg)",opacity:1,offset:.178,easing:"ease-out"},
          {transform:"translate(0,0) scale(1) rotate(-4deg)",opacity:1,offset:.25},{transform:"translate(0,0) scale(1) rotate(-4deg)",opacity:1,offset:.821,easing:"ease-in"},{transform:at+" rotate(0deg)",opacity:0}],
        {duration:red?1700:1190,delay:red?0:550,easing:"linear",fill:"both"}); }
  }}),delay); }
function gbShuf(src,to,n,side,delay,red,s){ gbHold(delay+1200); setTimeout(()=>{ if(GP.skip) return;
  if(!red&&side){ const w=gbFxEl("gb-shufwave",side,"<b></b>"); w.firstChild.animate([{transform:"translateX(-120%) skewX(-22deg)"},{transform:"translateX(260%) skewX(-22deg)"}],{duration:1000,easing:"ease-in-out",fill:"both"}); }
  if(!red&&to&&src) for(let j=0;j<n;j++){ const f=src[j%src.length], W=Math.max(28,Math.min(f.width,64)), H=Math.round(W*88/63);
    const b=gbFxEl("gb-shback",{left:f.left+f.width/2-W/2+(src.length===1?(j-n/2)*8:0),top:f.top+f.height/2-H/2,width:W,height:H}), dx=to.left+to.width/2-(f.left+f.width/2), dy=to.top+to.height/2-(f.top+f.height/2), sg=j%2?1:-1;
    b.animate([{transform:"none",opacity:1},{transform:`translate(${Math.round(dx*.5)}px,${Math.round(dy*.5-40)}px) rotate(${sg*22}deg)`,opacity:1,offset:.5},{transform:`translate(${Math.round(dx)}px,${Math.round(dy)}px) rotate(${sg*6}deg) scale(${Math.min(1,to.width/W).toFixed(2)})`,opacity:.15}],{duration:620,delay:j*80,easing:"ease-in-out",fill:"both"}); }
  setTimeout(()=>{ const d=document.querySelector(`#gymMain .gb-side.${s?"op":"me"} .gb-pile:not(.disc)`); if(d){ d.classList.remove("gb-bump"); void d.offsetWidth; d.classList.add("gb-bump"); } },red?0:620+n*80); },delay); }
function gbShort(t){ return String(t).replace(/\s*[–-]\s*[^–]*?\s*\((?:Ławka \d+|Aktywny)\)\s*$/,"").replace(/\s*\((?:Ławka \d+|Aktywny)\)\s*$/,""); }
function gbFitPC(w){ const b=w.querySelector(".gb-board"); if(!b) return; { const sp=b.querySelector(".gb-strip"); if(sp) w.style.setProperty("--gbstrip",Math.round(sp.getBoundingClientRect().height)+"px"); } /* „Zgłoś stan gry” zawsze nad dolnym paskiem */ const vh=innerHeight, top=Math.round(b.getBoundingClientRect().top+scrollY), key="pc"+innerWidth+"x"+vh+"x"+top+"x"+Math.round(b.getBoundingClientRect().width); w.style.setProperty("--gbtop",top+"px"); /* log kończy się razem z oknem, także pod paskiem walki w Przygodzie */
  if(GB_FIT.key===key){ if(GB_FIT.cw) w.style.setProperty("--cw",GB_FIT.cw+"px"); else w.style.removeProperty("--cw"); return; }
  GB_FIT.key=key; GB_FIT.cw=0; w.style.removeProperty("--cw");
  const st=b.querySelector(".gb-strip"), room=()=>0;
  const fits=()=>{ const r=b.getBoundingClientRect(); if(r.bottom+scrollY+room()>vh-4) return false;
    for(const x of b.querySelectorAll(".gb-side .gb-bench")){ const p=x.parentElement, pr=p.getBoundingClientRect(); for(const c of x.children){ const cr=c.getBoundingClientRect(); if(cr.left<pr.left-2||cr.right>pr.right+2) return false; } } return true; }; /* tylko Ławka: pomijamy wystające pigułki HP i etykiety, sprawdzamy same karty względem .gb-mid */
  let lo=42, hi=210, best=0; while(lo<=hi){ const m=(lo+hi)>>1; w.style.setProperty("--cw",m+"px"); if(fits()){ best=m; lo=m+1; } else hi=m-1; }
  GB_FIT.cw=best; if(best) w.style.setProperty("--cw",best+"px"); else w.style.removeProperty("--cw"); }
function gbSuBench(me,S,bi){ return bi.filter(k=>k!==S.a&&!S.off.includes(k)).slice(0,5); }
function gbOpT(G){ return !!G&&!G.over&&!GP.setup&&(GP.pvp?(mpGetPend(G)?mpPendOwner(G):G.cur)!==gpMeIdx()||!!MP.sending:G.cur===1||!!GP.busy); }
function gbStad(G){ const s=G.stadium&&G.stadium(); if(!s) return ""; const id=bestPrint(s.c), pr=s.c2&&s.c.p&&s.c.p.length>1?`<u class="lgw">${[0,1].map(k=>`<i class="lgh" style="${bg(PRINTS[s.c.p[k]],"t")}"></i>`).join("")}</u>`:`<i style="${gpPic(s.c)}"></i>`;
  return `<button type="button" class="gb-stad${pr[1]==="u"?" lg":""}${s.o===0?" me":" op"}${GP.sel&&GP.sel.stad?" sel":""}" data-gpstad="1" data-gbz="${id}" aria-label="Stadion w grze: ${esc(s.c.n)} (${s.o===0?"Twój":"rywala"})">${pr}<span><small>🏟 Stadion</small><b>${esc(s.c.n)}</b></span></button>`; }
function gbMini(f,G){ const st=G.stOf(f), sts=[st.sp,st.poison&&"poison",st.burn&&"burn"].filter(Boolean);
  return `${f.e.length?`<i class="gb-en" style="--n:${f.e.length}" aria-label="Energia: ${f.e.length}">${f.e.map(t=>eIcon(t)).join("")}</i>`:""}<i class="gb-pke">${sts.map(x=>`<b class="st-${x}" title="${esc(G.ST_PL[x])}">${GB_STX[x]?GB_STX[x][0]:"!"}</b>`).join("")}${f.tool?`<b class="gb-pkt">🛠 ${esc(f.tool.n||"")}</b>`:""}</i>`; }
function gbUndoIdx(){
  const G=GP.G, R=GP.rec;
  if(!G||GP.pvp||!R||!R.calls||G.over||GP.busy||GP.cbusy||GP.setup||G.cur!==0||GP.endAfterPend) return -1;
  for(let i=R.calls.length-1;i>=0;i--){
    const n=R.calls[i][0];
    if(n==="startTurn"||n==="endTurn"||n==="botTurn"||n==="finishSetup"||n==="setupSide"||n==="benchChecks") return -1;
    if(n==="act") return i;
  }
  return -1;
}
function gbUndo(){
  const idx=gbUndoIdx(); if(idx<0){ toast("W tej turze nie ma jeszcze ruchu do cofnięcia."); return; }
  const R=GP.rec, cut=R.calls.slice(0,idx), A=duelSide(R.decks[0]), B=duelSide(R.decks[1]);
  if(!A||!B) return;
  A.W=B.W=Object.assign({},BOTW_DEF,R.bw||{}); if(R.bwB) B.W=Object.assign({},BOTW_DEF,R.bwB); B.look=R.lookB!=null?R.lookB:(R.lvl==="trudny"?1:0);
  GP.endConfirm=false; clearTimeout(GP.endConfirmT); GP.hint=null;
  GP.coinMute=true; GP.noFx=true; GP.G=null; GP.log=gpLogNew(); gbClear(); GP.ovHide=false; GP.frame=null; GP.cap=null; GP.logN=null; GP.endAfterPend=false; GP.nextAfterPend=false;
  const G=makeGame(A,B,R.seed,GP.log,R.opt||{human:0}); GP.G=G;
  try{ for(let i=0;i<cut.length;i++) gpRecRun(G,cut[i]); }catch(e){ console.error("undo:",e); }
  GP.coinMute=false; G.setActor(0); gpRecWrap(G,{...R,calls:cut});
  GP.banT=G.T; GP.seen=G; renderGym(); GP.noFx=false; toast("Cofnięto ostatni ruch.");
}
function gbHintBuild(G,L){
  const lines=[], adv=G.botAdvice(0);
  if(adv.sup&&L.some(x=>x.hi!=null&&G.P[0].hand[x.hi]&&G.P[0].hand[x.hi].n===adv.sup)) lines.push(`Zagraj Supportera: <b>${esc(adv.sup)}</b>`);
  if(adv.gust) lines.push(`Rozważ wyciągnięcie z Ławki rywala: <b>${esc(adv.gust)}</b>`);
  if(adv.e&&L.some(x=>x.k==="energy")) lines.push(`Przyłącz Energię do: <b>${esc(adv.e)}</b> (${adv.eAct?"Aktywny":"Ławka"})`);
  const evo=L.find(x=>x.k==="evolve"); if(evo) lines.push(`Możliwa ewolucja: <b>${esc(evo.label)}</b>`);
  if(adv.sw&&L.some(x=>x.k==="retreat"||x.k==="trainer")) lines.push("Rozważ zamianę Aktywnego Pokémona (wycofanie lub Switch).");
  if(adv.atk&&L.some(x=>x.k==="attack")) lines.push(`Atak: <b>${esc(adv.atk)}</b>${adv.ko?" — szansa na KO! 💥":""}`);
  if(!lines.length) lines.push("Brak jednego oczywistego zagrania — sprawdź podświetlone karty w ręce lub zakończ turę.");
  return lines;
}
const GB_SPD=[[uiIcon("speed"),"Natychmiast"],[uiIcon("fast"),"Szybko"],[uiIcon("eye"),"Szczegółowo"]];
/*2B-once*/
function gbOnceHtml(G){ if(!G||G.over||GP.setup) return ""; const opT=G.cur!==gpMeIdx(), p=G.P[G.cur], T=G.T, who=opT?"Rywal: ":"";
  const def=[
   ["att",uiIcon("energy"),"Energia",p.att===T,false,"Energia z ręki: jedna na turę"],
   ["sup",uiIcon("supporter"),"Supporter",p.sup===T,T===1&&G.first===p.i,"Supporter: jeden na turę"+(T===1&&G.first===p.i?" (w pierwszej turze zaczynający nie zagra Supportera, chyba że karta na to pozwala)":"")],
   ["ret",uiIcon("retreat"),"Wycofanie",p.ret===T,!!(p.act&&p.act.trap&&p.act.trap.ret===T),"Wycofanie Aktywnego: jedno na turę"],
   ["stad",uiIcon("stadium"),"Stadion",p.stad===T,p.noStad===T,"Stadion z ręki: jeden na turę"+(p.noStad===T?" (zablokowany w tej turze)":"")]];
  const pill=([k,ic,lb,used,lock,tip])=>{ const st=used?"us":lock?"lk":"av", mark=used?uiIcon("check"):lock?uiIcon("lock"):"", sw=used?"wykorzystana":lock?"zablokowana":"dostępna", t=`${who}${tip} – ${sw}`;
    return `<span class="gb-op ${st}" data-once="${k}" data-st="${st}" role="img" title="${esc(t)}" aria-label="${esc(t)}"><i aria-hidden="true">${ic}</i><span class="lbl">${lb}</span><b aria-hidden="true">${mark}</b></span>`; };
  const warn=[[p.noItem===T,"Bez Itemów"],[p.noEvo===T,"Bez Ewolucji"],[p.noStad===T,"Bez Stadionu"]].filter(x=>x[0]).map(x=>`<span class="gb-op wr" data-once="no" title="${who}${x[1]} w tej turze" aria-label="${who}${x[1]} w tej turze"><i aria-hidden="true">${uiIcon("ban")}</i><span class="lbl">${x[1]}</span></span>`).join("");
  return `<div class="gb-once${opT?" opt":""}" role="group" aria-label="${opT?"Akcje rywala w tej turze":"Twoje akcje w tej turze"}">${def.map(pill).join("")}${warn}</div>`; }
function gbReplayKoSteps(D){
  if(!D||!D.R||!D.calls||!D.calls.length) return [];
  if(D.koSteps&&D._koLen===D.calls.length) return D.koSteps;
  const R=D.R, out=[];
  let A, B;
  try{ A=duelSide(R.decks[0]); B=duelSide(R.decks[1]); }catch(e){ return []; }
  if(!A||!B){ D.koSteps=[]; D._koLen=D.calls.length; return out; }
  A.W=B.W=Object.assign({},BOTW_DEF,R.bw||{});
  if(R.bwB) B.W=Object.assign({},BOTW_DEF,R.bwB);
  B.look=R.lookB!=null?R.lookB:(R.lvl==="trudny"?1:0);
  const log=[], prevMute=GP.coinMute, prevNoFx=GP.noFx;
  GP.coinMute=true; GP.noFx=true;
  try{
    const G=makeGame(A,B,R.seed,log,R.opt||{human:0});
    let prevT0=G.P[0].taken, prevT1=G.P[1].taken, prevLogLen=log.length;
    for(let j=0;j<D.calls.length;j++){
      try{ gpRecRun(G,D.calls[j]); }catch(e){ break; }
      const d0=G.P[0].taken-prevT0, d1=G.P[1].taken-prevT1;
      let hasKo=d0>0||d1>0;
      if(!hasKo&&log.length>prevLogLen){
        for(let li=prevLogLen;li<log.length;li++){
          if(/pokonany/i.test(plain(log[li]))){ hasKo=true; break; }
        }
      }
      if(hasKo){
        out.push({step:j+1, turn:G.T||1, n:out.length+1, d0, d1, call:D.calls[j][0]||""});
      }
      prevT0=G.P[0].taken; prevT1=G.P[1].taken; prevLogLen=log.length;
    }
  }catch(e){}
  finally{ GP.coinMute=prevMute; GP.noFx=prevNoFx; }
  D.koSteps=out; D._koLen=D.calls.length;
  return out;
}
function gbReplayKoBarHtml(D, k){
  const kos=gbReplayKoSteps(D);
  if(!kos.length) return "";
  if(kos.length>6){
    const prev=kos.filter(x=>x.step<k).slice(-1)[0]||null;
    const next=kos.find(x=>x.step>k)||null;
    const cur=kos.find(x=>x.step===k)||null;
    const info=cur?`KO ${cur.n}/${kos.length} (T${cur.turn})`:`${kos.length} KO`;
    return `<div class="gb-repko" role="group" aria-label="Skok do nokautów"><button type="button" class="btn gb-repko-btn" data-gprepko="${prev?prev.step:""}" aria-label="Poprzedni KO"${prev?"":" disabled"}>◀ Poprzedni KO</button><span class="gb-repko-info${cur?" is-cur":""}">${info}</span><button type="button" class="btn gb-repko-btn" data-gprepko="${next?next.step:""}" aria-label="Następny KO"${next?"":" disabled"}>Następny KO ▶</button></div>`;
  }
  return `<div class="gb-repko" role="group" aria-label="Skok do nokautów">${kos.map(x=>`<button type="button" class="btn gb-repko-btn${x.step===k?" is-cur":""}" data-gprepko="${x.step}" aria-label="Skocz do KO ${x.n}, tura ${x.turn}, krok ${x.step}" aria-pressed="${x.step===k}" title="Skocz do kroku ${x.step} (Tura ${x.turn})">KO ${x.n} <small>(T${x.turn})</small></button>`).join("")}</div>`;
}
function gbBoardHtml(){ const G=GP.G, mi=gpMeIdx(), me=G.P[mi], op=G.P[1-mi], L=gbL(), T=gbTargets(L), my=L.length>0;
  const nh=op.hand.filter(Boolean).length, end=L.find(x=>x.k==="end"), hasAtk=L.some(x=>x.k==="attack"), canUndo=gbUndoIdx()>=0;
  const warnEnd=hasAtk||!canUndo, spd=GB_SPD[GP.speed||0]||GB_SPD[0];
  const hand=gbSortHand(me.hand.map((c,i)=>c?i:-1).filter(i=>i>=0),me.hand), ok=new Set(L.filter(x=>x.hi!=null).map(x=>x.hi)), n=hand.length;
  const ov=n>6?`calc(var(--cw)*${Math.min(.72,(n-6)*.09).toFixed(2)})`:"0px";
  let ban=""; if(my&&G.cur===mi&&GP.banT!==G.T&&!GP.setup){ GP.banT=G.T; ban=`<i class="gb-banmark" hidden data-k="start" data-t="${G.T}"></i>`; } else if(!my&&!G.over&&!GP.setup&&GP.banT>0&&GP.banEndT!==G.T){ GP.banEndT=G.T; ban=`<i class="gb-banmark" hidden data-k="end" data-t="${G.T}"></i>`; }
  const last=GP.log.length?plain(GP.log[GP.log.length-1]):"";
  const hintBox=GP.hint&&GP.hint.T===G.T&&my?`<div class="gb-hintbox" role="status"><div><b>${uiIcon("hint")} Podpowiedź</b><ul>${GP.hint.lines.map(x=>`<li>${x}</li>`).join("")}</ul></div><button type="button" class="gb-hx" data-gbhintx aria-label="Zamknij podpowiedź">${uiIcon("close")}</button></div>`:"";
  const repD=GP.replayData, repBar=repD?(()=>{ const k=repD.step, tot=repD.calls.length, cn=k>0&&repD.calls[k-1]?repD.calls[k-1][0]:"";
    return `<div class="gb-repbar" role="region" aria-label="Odtwarzanie powtórki"><button type="button" class="btn" data-gprepstep="first" aria-label="Początek" title="Początek"${k<=0?" disabled":""}>${uiIcon("prev")}</button><button type="button" class="btn" data-gprepstep="prev" aria-label="Poprzedni krok" title="Poprzedni krok"${k<=0?" disabled":""}>${uiIcon("back")}</button><span class="gb-reppos">Krok <b>${k}</b> / ${tot}${cn?` <small>(${esc(cn)})</small>`:""}</span><button type="button" class="btn" data-gprepstep="next" aria-label="Następny krok" title="Następny krok"${k>=tot?" disabled":""}>${uiIcon("play")}</button><button type="button" class="btn" data-gprepstep="last" aria-label="Koniec powtórki" title="Koniec powtórki"${k>=tot?" disabled":""}>${uiIcon("next")}</button>${gbReplayKoBarHtml(repD,k)}</div>`; })():"";
  const endBtn=end?`<button type="button" class="btn${GP.endConfirm?" gb-end-warn":hasAtk?"":" primary"} gb-end" data-gpa="${end.id}"${warnEnd&&!GP.endConfirm?` data-gbendwarn="1" data-gbendwhy="${hasAtk?"atk":"empty"}"`:""}>${GP.endConfirm?"Na pewno zakończyć? ▸":"Zakończ turę ▸"}</button>`:"";
  const TB=campTlaBoard();
  return `<div class="gb-board${TB.cls}">${TB.layer}
   ${repBar}
   <div class="gb-ohand"><button type="button" class="gb-topbtn" data-gbtop aria-label="Menu Gym" aria-expanded="${document.body.classList.contains("gb-topopen")}" title="Pokaż lub schowaj górne menu Gym">${uiIcon("menu")} <span>Menu</span></button><span>Rywal: <b>${esc(op.name)}</b> ${GP.pvp?"":GP.who!=="bot"?"(Claude)":"(bot)"}</span><span class="gb-backs" aria-hidden="true">${Array.from({length:Math.min(nh,12)},()=>"<i></i>").join("")}</span><span aria-label="Rywal ma ${nh} ${plKart(nh)} na ręce">${uiIcon("hand")} <b>${nh}</b></span><button type="button" class="gb-undo" data-gbundo aria-label="Cofnij ostatni ruch" title="Cofnij ostatni ruch w tej turze"${canUndo?"":" disabled"}>${uiIcon("undo")} <span>Cofnij</span></button><button type="button" class="gb-hintbtn" data-gbhint aria-label="Podpowiedź ruchu" aria-pressed="${!!(GP.hint&&GP.hint.T===G.T)}" title="Podpowiedź ruchu od bota"${my&&!GP.pvp?"":" disabled"}>${uiIcon("hint")} <span>Podpowiedź</span></button><button type="button" class="gb-animt" data-gbanim aria-label="Tempo tury rywala: ${spd[1]}" aria-pressed="${GP.speed>0}" title="Tempo tury rywala: ${spd[1]} (kliknij, aby zmienić)">${spd[0]} <span>${spd[1]}</span></button><button type="button" class="gb-quit" data-gbquit aria-label="Przerwij partię" title="Przerwij partię">${uiIcon("close")} <span>Przerwij</span></button></div>
   ${gbSide(op,false,G,T)}
   <div class="gb-strip${T.play.length?" gb-drop":""}"${T.play.length?` data-gbdrop`:""}>
     <span class="gb-turn ${G.over?"":G.cur===gpMeIdx()?"me":"op"}">${G.over?"Koniec":G.cur===gpMeIdx()?"Twoja tura":"Tura rywala"}<small>Tura ${G.T}${G.first===gpMeIdx()?" · zaczynasz":""}</small></span>
     <div class="gb-ctx${(GP.sel||GP.choice||GP.mode)&&!G.over&&GP.cap==null&&!GP.busy?" gb-ctxsel":""}">${gbCtx(G,L)}</div>
     <button type="button" class="btn gb-logbtn" data-gblog aria-label="Przebieg partii" aria-expanded="${GP.logOpen}">${uiIcon("scroll")}<span> Przebieg</span></button>
     ${gbOnceHtml(G)}
     ${endBtn}
   </div>
   ${hintBox}
   <div class="gb-last" aria-hidden="true">${esc(last)}</div>
   <div class="gb-stadz">${gbStad(G)||`<span class="gb-stad0" title="Tu leży Stadion" aria-label="Brak Stadionu"><i aria-hidden="true">${uiIcon("stadium")}</i><small>Stadion</small></span>`}</div>
   ${gbSide(me,true,G,T)}
   <div class="gb-hand${gbOpT(G)?" gb-wait":""}" style="--ov:${ov}" aria-label="Twoja ręka, ${n} ${plKart(n)}${gbOpT(G)?" – teraz tura rywala":""}">${hand.map((i,j)=>{ const c=me.hand[i], g=j>0&&GB_CAT[c.c]!==GB_CAT[me.hand[hand[j-1]].c]; return `<button type="button" class="gb-card${g?" gb-grp":""}${my?ok.has(i)?" ok":" no":gbOpT(G)?" wait":""}${GP.sel&&GP.sel.hi===i?" sel":""}" data-gph="${i}" data-gbz="${(c._h!=null&&c.p&&c.p[c._h])||bestPrint(c)}" style="${gpPic(c)}"${lgNeed(me.hand,c)?` title="Potrzebna druga połówka (lewa + prawa)"`:""} aria-label="${esc(c.n)}${my&&ok.has(i)?", można zagrać":""}${lgNeed(me.hand,c)?", potrzebna druga połówka":""}"><span>${esc(c.n)}</span>${lgNeed(me.hand,c)?`<em class="gb-need">potrzebna druga połówka</em>`:""}</button>`; }).join("")||`<span class="hint">Pusta ręka</span>`}</div>
   ${GP.msg?`<p class="hmsg bad">${esc(GP.msg)}</p>`:""}
/* @if pages */
   <p class="gpreport"><button class="lnk" type="button" data-gpreport${(SRV.zapis||pgRepOk())?"":SRVD}>${uiIcon("flag")} Coś jest nie tak? Zgłoś stan gry</button></p>
/* @else */
   <p class="gpreport"><button class="lnk" type="button" data-gpreport${SRV.zapis?"":SRVD}>${uiIcon("flag")} Coś jest nie tak? Zgłoś stan gry</button></p>
/* @endif */
   ${GP.ovHide&&G.over?"":gbOverlay(G)}${ban}
  </div>`; }
function gbLogHtml(){ const W=GP.logW||[];
  return `<aside class="gplogbox gb-log${GP.logOpen?" open":""}" aria-label="Przebieg partii"><div class="gploghead"><b>Przebieg</b><span class="gpleg"><i class="me"></i>Ty <i class="op"></i>Rywal <i class="ko"></i>KO<button type="button" class="lnk gb-logx" data-gblog aria-label="Zamknij przebieg">${uiIcon("close")}</button></span></div>
   <ol class="gplogl" id="gpLog">${(GP.logN!=null?GP.log.slice(0,GP.logN):GP.log).map((x,i)=>`<li class="${gpLogCls(x,W[i])}">${x}</li>`).join("")}</ol></aside>`; }
function gbQuitDlg(){ const G=GP.G, willSave=!!(SRV.zapis&&G&&!G.over&&!GP.saved&&!GP.replay&&GP.rec&&G.T>=2);
  const txt=willSave?"Ta partia zakończy się teraz i zostanie zapisana jako przerwana (zapisujemy partie od 2. tury). Potem możesz zacząć nową.":(SRV.zapis&&G&&G.T<2&&!GP.replay)?"Jesteś w 1. turze – przerwana partia nie zostanie zapisana (zapisujemy od 2. tury). Potem możesz zacząć nową.":"Ta partia się skończy i nie będzie zapisana. Potem możesz zacząć nową.";
  return `<div class="gb-ov gb-quitov"><div class="gb-dlg" role="dialog" aria-modal="true" aria-labelledby="gbQuitT"><b id="gbQuitT">Przerwać partię?</b><p class="hint">${txt}</p><div class="gb-quitb"><button type="button" class="btn" data-gbquitno>${uiIcon("retreat")} Graj dalej</button><button type="button" class="btn primary" data-gbquitok>${uiIcon("close")} Tak, przerwij</button></div></div></div>`; }
/* @if !cf11 */
function gpSaveAbort(){ const G=GP.G; if(!G||G.over||GP.saved||GP.replay||!GP.rec||G.T<2) return; GP.saved=true; try{ gymSave({typ:"czlowiek",przerwana:true,rec:GP.rec,wagi_bota:BOTW_INFO?BOTW_INFO.wersja:0,poziom:GP.who==="bot"?GP.lvl:null,rywal:GP.who==="bot"?"bot":GP.who,talia_gracza:G.P[0].name,talia_rywala:G.P[1].name,wynik:"przerwana",tury:G.T,nagrody_wziete:[G.P[0].taken,G.P[1].taken],zaczynal:G.first===0?"gracz":"rywal",log:GP.log.map(plain)}); }catch(e){} } /* zapis przerwanej partii */
/* @else */
function gpSaveAbort(){ const G=GP.G; if(!G||G.over||GP.saved||GP.replay||G.sandbox||!GP.rec||G.T<2) return; GP.saved=true; try{ gymSave({typ:"czlowiek",przerwana:true,rec:GP.rec,wagi_bota:BOTW_INFO?BOTW_INFO.wersja:0,poziom:GP.who==="bot"?GP.lvl:null,rywal:GP.who==="bot"?"bot":GP.who,talia_gracza:G.P[0].name,talia_rywala:G.P[1].name,wynik:"przerwana",tury:G.T,nagrody_wziete:[G.P[0].taken,G.P[1].taken],zaczynal:G.first===0?"gracz":"rywal",log:GP.log.map(plain)}); }catch(e){} } /* zapis przerwanej partii */
/* @endif */
function gbQuit(){ gpSaveAbort(); GP.skip=true; if(GB_COIN.wake) GB_COIN.wake(); GP.abortAsk=false; GP.busy=false; GP.G=null; GP.setup=false; GP.pend=null; GP.endAfterPend=false; GP.endConfirm=false; clearTimeout(GP.endConfirmT); GP.hint=null; GP.replay=null; GP.replayData=null; GP.frame=null; GP.cap=null; GP.logN=null; GP.logOpen=false; GP.log=gpLogNew(); GP.msg=""; gbClear(); gbZoomHide(true);
  const fl=document.querySelector(".gb-fly"); if(fl) fl.remove(); document.body.classList.remove("gb-topopen"); renderGym(); toast("Partia przerwana."); }
/* @if !cf11 */
function gbHtml(){ return campBannerHtml(GP.G)+mpBannerHtml()+baCoachHtml(GP.G)+`<div class="gpwrap gb-wrap"${campRewersAttr()}>${GP.frame||gbBoardHtml()}${gbLogHtml()}${GP.abortAsk?gbQuitDlg():""}</div>`; }
/* @else */
function cfSandboxBannerHtml(G){ if(!G||!G.sandbox) return ""; const nm=G.sandboxCard?esc(G.sandboxCard.n):""; return `<div class="gb-sbban" role="status" style="margin:0 0 6px;padding:6px 10px;border-radius:10px;border:1px dashed var(--line,#888);background:var(--surface,#1b1f2a);font-size:13px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span><b>🧪 Tryb testowy (sandbox):</b> ${nm||"karta"}</span><span class="hint" style="margin:0">Tura startowa 2 · nie wysyła danych do zbieracza ani zgłoszeń</span></div>`; }
function gbHtml(){ return campBannerHtml(GP.G)+mpBannerHtml()+baCoachHtml(GP.G)+cfSandboxBannerHtml(GP.G)+`<div class="gpwrap gb-wrap"${campRewersAttr()}>${GP.frame||gbBoardHtml()}${gbLogHtml()}${GP.abortAsk?gbQuitDlg():""}</div>`; }
/* @endif */
function gbTarget(ids){ ids=ids.split(","); if(ids.length===1){ gpAct(ids[0]); return; } GP.choice=ids; renderGym(); }
document.addEventListener("click",e=>{ if(!e.target.closest||!e.target.closest("#gymMain .gb-wrap")) return; const t=e.target.closest("[data-gbquit],[data-gbquitok],[data-gbquitno],[data-gbtop],[data-gbanim],[data-gbskip],[data-gbt],[data-gbret],[data-gbx],[data-gbdisc],[data-gblog],[data-gbclose],[data-gbpeek],[data-gbundo],[data-gbhint],[data-gbhintx],[data-gpkf],[data-gprepstep],[data-gprepko],[data-gbpin]");
  if(!t){ const pv=e.target.closest(".gb-ov.peek"); if(pv){ GP.peek=false; pv.classList.remove("peek"); return; } if(e.target.closest("button,a,select,input,.gb-log")) return; const dz=e.target.closest("[data-gbdrop]"); if(dz){ const P=gbTargets(gbL()).play; if(P.length===1){ gpAct(P[0]); return; } if(P.length){ GP.choice=P; renderGym(); return; } } if(e.target.closest(".gb-board")&&(GP.sel||GP.mode||GP.choice)){ gbClear(); renderGym(); } return; }
  const d=t.dataset, G=GP.G;
  if(d.gbquit!=null) { if(GP.pvp&&typeof mpPoddaj==="function"){ mpPoddaj(); return; }  GP.abortAsk=true; renderGym(); setTimeout(()=>{ const b=document.querySelector("[data-gbquitno]"); if(b) b.focus(); },0); }
  else if(d.gbquitok!=null) gbQuit();
  else if(d.gbquitno!=null){ GP.abortAsk=false; renderGym(); }
  else if(d.gbtop!=null){ const o=document.body.classList.toggle("gb-topopen"); t.setAttribute("aria-expanded",String(o)); GB_FIT.key=""; GB_FIT.done=false; gbFit(); }
  else if(d.gbanim!=null){ GP.speed=((GP.speed||0)+1)%3; GP.anim=GP.speed>0; try{ localStorage.setItem("gymSpeed",String(GP.speed)); localStorage.setItem("gymAnim",GP.anim?"1":"0"); }catch(e){} if(!GP.anim){ GP.skip=true; if(GB_COIN.wake) GB_COIN.wake(); } const spd=GB_SPD[GP.speed]; t.setAttribute("aria-pressed",String(GP.anim)); t.setAttribute("aria-label","Tempo tury rywala: "+spd[1]); t.title="Tempo tury rywala: "+spd[1]+" (kliknij, aby zmienić)"; t.innerHTML=`${spd[0]} <span>${spd[1]}</span>`; toast("Tempo tury rywala: "+spd[1]+"."); }
  else if(d.gbskip!=null){ GP.skip=true; if(GB_COIN.wake) GB_COIN.wake(); }
  else if(d.gbundo!=null){ try{ gbCurEnd(true,true); }catch(e){} gbUndo(); }
  else if(d.gbhint!=null){ const L=gbL(); if(!L.length){ toast("Podpowiedź jest dostępna w Twojej turze."); return; } GP.hint=GP.hint&&GP.hint.T===G.T?null:{T:G.T,lines:gbHintBuild(G,L)}; renderGym(); }
  else if(d.gbhintx!=null){ GP.hint=null; renderGym(); }
  else if(d.gpkf!=null){ const pk=document.getElementById("gpPick"); if(!pk) return; pk.querySelectorAll("[data-gpkf]").forEach(b=>b.setAttribute("aria-pressed",String(b===t))); const cat=d.gpkf; pk.querySelectorAll("[data-gpk],[data-gpro]").forEach(b=>{ b.hidden=!!(cat&&b.dataset.gpcat!==cat); }); }
  else if(d.gprepstep!=null){ const D=GP.replayData; if(!D) return; const w=d.gprepstep; gbReplayStep(w==="first"?0:w==="prev"?D.step-1:w==="next"?D.step+1:D.calls.length); }
  else if(d.gprepko!=null){ if(!GP.replayData||d.gprepko==="") return; const st=Number(d.gprepko); if(Number.isFinite(st)) gbReplayStep(st); }
  else if(d.gbpin!=null){ gbZoomShow(t,true); }
  else if(d.gbt) gbTarget(d.gbt);
  else if(d.gbret!=null){ const R=gbL().filter(x=>x.k==="retreat"); if(R.length===1) gpAct(R[0].id); else { GP.sel=null; GP.choice=null; GP.mode="retreat"; renderGym(); } }
  else if(d.gbx!=null){ gbClear(); renderGym(); }
  else if(d.gblog!=null){ GP.logOpen=!GP.logOpen; renderGym(); }
  else if(d.gbclose!=null){ GP.ovHide=true; renderGym(); }
  else if(d.gbpeek!=null){ GP.peek=!GP.peek; const ov=t.closest(".gb-ov"); if(ov) ov.classList.toggle("peek",GP.peek); const f=ov&&ov.querySelector(GP.peek?".gb-peekback":"[data-gbpeek]:not(.gb-peekback)"); if(f) f.focus(); }
  else if(d.gbdisc!=null){ const p=G.P[+d.gbdisc];
    $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ${uiIcon("close")}</button><h2 id="ioTitle" style="margin:0 0 10px">${+d.gbdisc?"Odrzucone rywala":"Twoje odrzucone"} (${p.discard.length})</h2><div class="gppick">${p.discard.map(c=>`<button type="button" class="gpcard" data-open="${bestPrint(c)}" style="${gpPic(c)}"><span>${esc(c.n)}</span></button>`).join("")||`<p class="hint">Nic tu jeszcze nie ma.</p>`}</div>`; openIo(true); } });
document.addEventListener("keydown",e=>{ if(e.key!=="Escape"||!$("#gymMain .gb-wrap")) return; if(GBZ.pinned){ gbZoomHide(true); } else if(GP.abortAsk){ GP.abortAsk=false; renderGym(); } else if(GP.logOpen){ GP.logOpen=false; renderGym(); } else if(GP.sel||GP.mode||GP.choice){ gbClear(); renderGym(); } });
/* przeciąganie kart z ręki (mysz i dotyk): w trakcie świecą miejsca, gdzie karta może trafić */
const GBD={hi:null};
function gbInHand(x,y){ const h=document.querySelector("#gymMain .gb-hand"); if(!h) return false; const r=h.getBoundingClientRect(); return !!(r.width&&r.height&&y>=r.top-6&&y<=r.bottom+40&&x>=r.left-40&&x<=r.right+40); }
function gbHit(x,y){ if(gbInHand(x,y)) return null; const el=document.elementFromPoint(x,y), t=el&&el.closest&&el.closest("#gymMain [data-gbt],#gymMain [data-gbdrop]"); if(t) return t;
  const bs=z=>z.querySelector(":scope>.gb-mon.slot[data-gbt]"), b=el&&el.closest&&el.closest("#gymMain .gb-bench"); if(b&&bs(b)) return bs(b);
  let best=null, bd=32; document.querySelectorAll("#gymMain [data-gbt],#gymMain [data-gbdrop],#gymMain .gb-bench").forEach(z=>{ const s=z.classList.contains("gb-bench")?bs(z):z; if(!s||getComputedStyle(z).visibility==="hidden") return; const r=z.getBoundingClientRect(); if(!r.width||!r.height) return;
    const d=Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom)); if(d<bd){ bd=d; best=s; } }); return best; }
/* ręka na dotyk: przewijanie w bok palcem (touch-action:none), żeby przeglądarka nie przerywała przeciągania po skosie */
const GBS={id:null};
document.addEventListener("pointerdown",e=>{ GBS.id=null; if(e.pointerType==="mouse") return; const h=e.target.closest&&e.target.closest("#gymMain .gb-hand"); if(!h||h.scrollWidth<=h.clientWidth+1) return; Object.assign(GBS,{id:e.pointerId,x:e.clientX,y:e.clientY,sl:h.scrollLeft,on:false,c:e.target.closest("[data-gph]")}); },true);
document.addEventListener("pointermove",e=>{ if(GBS.id!==e.pointerId||GBD.on) return; const dx=e.clientX-GBS.x, dy=e.clientY-GBS.y;
  if(!GBS.on){ if(Math.hypot(dx,dy)<8) return; if(Math.abs(dx)<=Math.abs(dy)*2.2){ GBS.id=null; return; } GBS.on=true; GBS.hi=GBD.hi; GBD.hi=null; }
  if(dy<-22&&GBS.hi!=null&&GBS.c&&GBS.c.isConnected){ GBS.id=null; GBS.on=false; Object.assign(GBD,{hi:GBS.hi,id:e.pointerId,el:GBS.c,x:e.clientX,y:e.clientY+9,on:false}); return; }
  const h=document.querySelector("#gymMain .gb-hand"); if(h) h.scrollLeft=GBS.sl-dx; e.preventDefault(); },{capture:true,passive:false});
document.addEventListener("pointerup",e=>{ if(GBS.id===e.pointerId&&GBS.on){ GPD.block=true; setTimeout(()=>GPD.block=false,60); } GBS.id=null; },true);
document.addEventListener("pointercancel",e=>{ if(GBS.id===e.pointerId) GBS.id=null; },true);

/* zdarzenia wysłane do odłączonej karty (Safari/Chrome po przerysowaniu) przekazujemy do dokumentu */
function gbFwd(c){ if(c._gbf) return; c._gbf=1; ["pointermove","pointerup","pointercancel"].forEach(t=>c.addEventListener(t,ev=>{ if(c.isConnected||ev._gbf) return;
  const n=new PointerEvent(ev.type,{bubbles:true,cancelable:true,pointerId:ev.pointerId,pointerType:ev.pointerType,isPrimary:ev.isPrimary,clientX:ev.clientX,clientY:ev.clientY,screenX:ev.screenX,screenY:ev.screenY,button:ev.button,buttons:ev.buttons});
  n._gbf=1; if(ev.type==="pointermove"&&ev.cancelable) ev.preventDefault(); document.dispatchEvent(n); },{passive:false})); }
/* po przerysowaniu wkładamy z powrotem tę samą kartę (z nowym wyglądem), żeby palec jej nie „zgubił” */
function gbKeep(o){ const n=o&&!o.isConnected&&document.querySelector(`#gymMain .gb-hand [data-gph="${o.dataset.gph}"]`); if(!n) return;
  [...o.attributes].forEach(a=>o.removeAttribute(a.name)); [...n.attributes].forEach(a=>o.setAttribute(a.name,a.value)); o.innerHTML=n.innerHTML; n.replaceWith(o); }
function gbDragEnd(){ if(GBD.ghost) GBD.ghost.remove(); document.querySelectorAll(".gb-ghost").forEach(x=>x.remove()); document.querySelectorAll("#gymMain .gb-hot").forEach(x=>x.classList.remove("gb-hot")); document.body.classList.remove("gb-drag"); Object.assign(GBD,{hi:null,on:false,ghost:null}); }
document.addEventListener("pointerdown",e=>{ if(GBD.on||GBD.ghost||document.querySelector(".gb-ghost")){ gbDragEnd(); renderGym(); } const c=e.target.closest&&e.target.closest("#gymMain .gb-hand [data-gph]"); if(!c||(e.button||0)>0) return;
  const hi=+c.dataset.gph; if(!gbL().some(x=>x.hi===hi)) return; Object.assign(GBD,{hi,x:e.clientX,y:e.clientY,on:false,id:e.pointerId,el:c}); gbFwd(c); });
document.addEventListener("pointermove",e=>{ if(GBD.hi==null||e.pointerId!==GBD.id) return;
  if(!GBD.on){ if(Math.hypot(e.clientX-GBD.x,e.clientY-GBD.y)<8) return; GBD.on=true; const r=GBD.el.getBoundingClientRect(), g=document.createElement("div");
    g.className="gb-ghost"; g.setAttribute("style",GBD.el.getAttribute("style")||""); g.style.width=r.width+"px"; g.style.height=r.height+"px"; GBD.ox=GBD.x-r.left; GBD.oy=GBD.y-r.top; document.body.appendChild(g); GBD.ghost=g;
    document.body.classList.add("gb-drag"); GP.sel={hi:GBD.hi}; GP.mode=null; GP.choice=null; renderGym(); gbKeep(GBD.el); }
  e.preventDefault(); GBD.ghost.style.transform=`translate(${e.clientX-GBD.ox}px,${e.clientY-GBD.oy}px) rotate(-4deg)`;
  const t=gbHit(e.clientX,e.clientY); document.querySelectorAll("#gymMain .gb-hot").forEach(x=>{ if(x!==t) x.classList.remove("gb-hot"); }); if(t) t.classList.add("gb-hot"); },{passive:false});
document.addEventListener("pointerup",e=>{ if(GBD.hi==null||e.pointerId!==GBD.id) return; if(!GBD.on){ GBD.hi=null; return; }
  const gr=GBD.ghost.getBoundingClientRect(); GBD.drop={left:gr.left,top:gr.top,width:GBD.ghost.offsetWidth,height:GBD.ghost.offsetHeight,t:Date.now()};
  GBD.ghost.style.display="none"; const t=gbHit(e.clientX,e.clientY); GPD.block=true; setTimeout(()=>GPD.block=false,50); gbDragEnd();
  if(t&&t.dataset.gbt) gbTarget(t.dataset.gbt);
  else if(t){ const P=gbTargets(gbL()).play; if(P.length===1) gpAct(P[0]); else if(P.length){ GP.choice=P; renderGym(); } }
  else if(!gbInHand(e.clientX,e.clientY)) toast("Upuść kartę na świecącym miejscu – albo dotknij je teraz."); });
document.addEventListener("pointercancel",e=>{ if(GBD.hi!=null&&e.pointerId===GBD.id){ gbDragEnd(); renderGym(); } });
const gbDragAbort=()=>{ if(GBD.on||document.querySelector(".gb-ghost")){ gbDragEnd(); renderGym(); } else GBD.hi=null; };
addEventListener("blur",gbDragAbort); document.addEventListener("visibilitychange",()=>{ if(document.hidden) gbDragAbort(); });
/* powiększenie karty: najechanie myszą albo przytrzymanie palcem */
const GB_STX={asleep:["💤","nie może atakować ani się wycofać. Między turami rzut monetą: orzeł – budzi się."],paralyzed:["⚡","w tej turze nie może atakować ani się wycofać."],confused:["💫","przy ataku rzut monetą: reszka – atak nie wychodzi i dostaje 30 obrażeń."],poison:["☠️","między turami dostaje 10 obrażeń."],burn:["🔥","między turami dostaje 20 obrażeń, potem rzut monetą: orzeł – gaśnie."]};
function gbTx(c){ let t=c&&((typeof c.e==="string"&&c.e)||c._tx||""); if(!t) return ""; t=String(PL[t]||t).replace(/\s+/g," "); return esc(t).replace(/\{([A-Z])\}/g,(m,x)=>eIcon(x)); }
function gbZInfo(src){ const G=GP.G, m=src.dataset.gbm; if(!G||!m) return ""; const [o,i]=m.split(":").map(Number), P=G.P[o], f=P&&(i<0?P.act:P.bench[i]); if(!f||!f.c) return "";
  const hp=G.hpOf(f), left=Math.max(0,hp-f.dmg), st=G.stOf(f), r=[];
  const spE=(f.att||[]).filter(c=>c&&c.c==="E"&&c.sub==="Special"); const en=f.e.map(t=>eIcon(t)).join("")+(spE.length?`<span class="gb-zsp" title="Energia specjalna">★</span>`:"");
  r.push(`<div class="gb-zhp">❤️ <b>${left}</b>/${hp} PŻ<span class="gb-zen">${en||"<small>bez energii</small>"}</span></div>`);
  [st.sp,st.poison&&"poison",st.burn&&"burn"].filter(Boolean).forEach(x=>{ const d=GB_STX[x]; r.push(`<p>${d?d[0]:"❗"} <b>${esc(G.ST_PL[x]||x)}</b>${d?` – ${d[1]}`:""}</p>`); });
  if(f.tool) r.push(`<p>🛠 <b>${esc(f.tool.n||"Narzędzie")}</b>${gbTx(f.tool)?` – ${gbTx(f.tool)}`:""}</p>`);
  const seen=new Set(); spE.forEach(c=>{ if(seen.has(c.n)) return; seen.add(c.n); const k=spE.filter(x=>x.n===c.n).length; r.push(`<p>★ <b>${esc(c.n)}${k>1?` ×${k}`:""}</b>${gbTx(c)?` – ${gbTx(c)}`:""}</p>`); });
  if(f.c.ab&&f.used===G.T) r.push(`<p>✨ Zdolność już użyta w tej turze</p>`);
  if(f.in===G.T) r.push(`<p>🆕 Zagrany w tej turze – nie może jeszcze ewoluować</p>`);
  else if(f.ev===G.T) r.push(`<p>⬆️ Ewoluował w tej turze</p>`);
  return r.join(""); }
const GBZ={t:0,el:null,back:null,pinned:false,retFocus:null};
function gbCardBrief(p){ const c=p&&BYKEY[p.k]; if(!c) return ""; const r=[];
  r.push(`<p><b>${esc(c.n)}</b>${c.hp?` · ${c.hp} PŻ`:c.sub?` · ${esc(c.sub)}`:""}</p>`);
  (c.ab||[]).forEach(a=>{ if(a&&a.n) r.push(`<p>✨ <b>${esc(a.n)}</b>${a.e?` – ${gbTx({e:a.e})}`:""}</p>`); });
  (c.at||[]).forEach(a=>{ if(a&&a.n) r.push(`<p>${(a.cost||[]).map(t=>eIcon(t)).join("")} <b>${esc(a.n)}</b>${a.d?` <b>${esc(a.d)}</b>`:""}${a.e?` – ${gbTx({e:a.e})}`:""}</p>`); });
  if(c.c!=="P"&&c.e) r.push(`<p>${gbTx(c)}</p>`);
  return r.join(""); }
function gbZoomShow(src,pin){ const pid=src.dataset.gbz, p=PRINTS[pid]; if(!p) return;
  if(!pin&&GBZ.pinned) return;
  let z=GBZ.el; if(!z){ z=GBZ.el=document.createElement("div"); z.className="gb-zoom"; z.setAttribute("aria-hidden","true"); document.body.appendChild(z); }
  if(pin){
    if(!GBZ.back){ GBZ.back=document.createElement("div"); GBZ.back.className="gb-zback"; GBZ.back.addEventListener("click",()=>gbZoomHide(true)); document.body.appendChild(GBZ.back); }
    GBZ.retFocus=document.activeElement; GBZ.pinned=true; GBZ.back.hidden=false;
  }
  z.textContent=""; z.className="gb-zoom"+(pin?" pinned":"");
  if(pin){
    z.removeAttribute("aria-hidden"); z.setAttribute("role","dialog"); z.setAttribute("aria-modal","true"); z.setAttribute("aria-label","Podgląd karty");
    const xb=document.createElement("button"); xb.type="button"; xb.className="gb-zx"; xb.innerHTML=uiIcon("close"); xb.setAttribute("aria-label","Zamknij podgląd"); xb.onclick=()=>gbZoomHide(true); z.appendChild(xb);
  } else { z.setAttribute("aria-hidden","true"); z.removeAttribute("role"); z.removeAttribute("aria-modal"); }
  const im=document.createElement("i"); im.className="gb-zc"; im.setAttribute("style",bg(p,"l")); try{ if(typeof gbHoloZoom==="function") gbHoloZoom(im,p); }catch(e){} z.appendChild(im);
  const info=GP.G?gbZInfo(src):"", brief=p.bossC?campBossOpis(p.bossC):pin?gbCardBrief(p):"";
  const body=info&&brief?info+`<hr style="border:0;border-top:1px solid var(--line);margin:6px 0">`+brief:(info||brief);
  z.classList.toggle("wi",!!body); z.classList.toggle("fit",!!body);
  let d=null; if(p.bossC){ d=document.createElement("div"); d.className="gb-zi"; d.innerHTML=body; z.appendChild(d); } /* karty bossa nie ma w Pokédexie: opis od razu, bez „Pełny opis karty” */
  else if(body||pin){
    d=document.createElement("div"); d.className="gb-zi";
/* @if !cf11 */
    d.innerHTML=(body||"")+(pin?`<div class="gb-zfoot"><button type="button" class="btn" data-gbzfull="${esc(pid)}">${uiIcon("book")} Pełny opis karty</button></div>`:"");
    if(pin){ const fb=d.querySelector("[data-gbzfull]"); if(fb) fb.onclick=()=>{ gbZoomHide(true); openCard(pid); }; }
/* @else */
    const _cfRfGym=pin&&document.body.classList.contains("gym-mode")&&typeof GP!=="undefined"&&GP&&GP.G;const _cfRfOn=_cfRfGym&&window.cfReviewFlags&&window.cfReviewFlags.list().some(x=>x.cardKey===p.k);d.innerHTML=(body||"")+(pin?`<div class="gb-zfoot"><button type="button" class="btn" data-gbzfull="${esc(pid)}">${uiIcon("book")} Pełny opis karty</button>${_cfRfGym?`<button type="button" class="btn gb-zflag" data-gbzflag="${esc(p.k)}" aria-pressed="${_cfRfOn?"true":"false"}">${_cfRfOn?`${uiIcon("flag")} W review (edytuj)`:`${uiIcon("flag")} Oznacz do review`}</button>`:""}</div>`:"");
    if(pin){ const fb=d.querySelector("[data-gbzfull]"); if(fb) fb.onclick=()=>{ gbZoomHide(true); openCard(pid); }; const rb=d.querySelector("[data-gbzflag]"); if(rb) rb.onclick=()=>{ if(!window.cfReviewFlags) return; const cur=window.cfReviewFlags.list().find(x=>x.cardKey===p.k); const note=window.prompt("Krótka notatka do review (opcjonalnie):",cur&&cur.note?cur.note:""); if(note===null) return; const turn=(typeof GP!=="undefined"&&GP&&GP.G&&GP.G.T!=null)?GP.G.T:null; const nm=(BYKEY[p.k]&&BYKEY[p.k].n)||p.k; window.cfReviewFlags.add({cardKey:p.k,cardName:nm,note:note.trim(),turn}); rb.setAttribute("aria-pressed","true"); rb.innerHTML=`${uiIcon("flag")} W review (edytuj)`; if(typeof toast==="function") toast(cur?"Zaktualizowano flagę review: "+nm:"Oznaczono do review: "+nm); }; }
/* @endif */
    z.appendChild(d);
  }
  if(!pin){
    const r=src.getBoundingClientRect(), left=(r.left+r.right)/2>innerWidth/2; z.classList.toggle("left",left); z.classList.toggle("right",!left);
  }
  z.hidden=false;
  if(pin){ const xb=z.querySelector(".gb-zx"); if(xb) xb.focus({preventScroll:true}); }
  else if(d){ const fit=()=>{ const w=Math.max(96,Math.min(z.clientWidth,(innerHeight-40-d.offsetHeight-8)*63/88)); im.style.width=w+"px"; };
    fit(); if(d.offsetHeight>innerHeight*.6){ d.classList.add("sm"); fit(); } } }
/*2D-tip*/
const GB_TIP={el:null,t:null};
function gbTipInfo(t){ const G=GP.G; if(!G||G.over) return null; let f=null;
  if(t.matches(".abok,.abu")){ const mon=t.closest(".gb-mon[data-gbm]"); if(mon){ const [sd,ix]=mon.dataset.gbm.split(":"), P=G.P[+sd]; f=+ix<0?P.act:P.bench[+ix]; } }
  else if(t.dataset&&t.dataset.gpa){ const x=gbL().find(y=>y.id===t.dataset.gpa); if(x&&x.k==="ability") f=x.f; }
  if(!f||!f.c||!f.c.ab||!f.c.ab.length) return null;
  const ab=f.c.ab.find(a=>(a.ty||"Ability")==="Ability")||f.c.ab[0], L=gbL(), stN=(G.stadium()||{c:{}}).c.n;
  const mine=G.P[gpMeIdx()].act===f||G.P[gpMeIdx()].bench.includes(f), used=G.T!=null&&f.used===G.T, can=mine&&L.some(x=>x.k==="ability"&&x.f===f);
  const off=(stN==="Legendary Pyroduct"&&f.c.stage&&f.c.stage!=="Basic")||(stN==="Team Rocket's Watchtower"&&(f.c.t||[]).includes("Colorless"));
  const st=used?"✓ już użyta w tej turze":off?`🏟 zablokowana przez Stadion ${stN}`:can?"✨ dostępna w tej turze":mine?"niedostępna w tej chwili":"zdolność Pokémona rywala";
  return {name:ab.n||"Zdolność",poke:f.c.n,st,text:txt(ab.e||"")}; }
function gbTipHide(){ clearTimeout(GB_TIP.t); const e=GB_TIP.el; if(e){ e.hidden=true; if(e._t){ e._t.removeAttribute("aria-describedby"); e._t=null; } } }
function gbTipShow(t,info){ let e=GB_TIP.el; if(!e){ e=GB_TIP.el=document.createElement("div"); e.id="gbTip"; e.className="gb-tip"; e.setAttribute("role","tooltip"); e.hidden=true; document.body.appendChild(e); }
  e.innerHTML=`<b>${esc(info.name)}</b><small>${esc(info.poke)} · ${esc(info.st)}</small>${info.text}`; e.hidden=false; e._t=t; t.setAttribute("aria-describedby","gbTip");
  const r=t.getBoundingClientRect(), w=e.offsetWidth, h=e.offsetHeight; let x=r.left+r.width/2-w/2, y=r.top-h-8; if(y<6) y=r.bottom+8;
  x=Math.max(6,Math.min(x,innerWidth-w-6)); y=Math.max(6,Math.min(y,innerHeight-h-6)); e.style.left=Math.round(x)+"px"; e.style.top=Math.round(y)+"px"; }
document.addEventListener("pointerover",e=>{ if(e.pointerType!=="mouse") return; const t=e.target.closest&&e.target.closest("#gymMain .abok,#gymMain .abu,#gymMain [data-gpa]"); if(!t) return;
  let info=null; try{ info=gbTipInfo(t); }catch(x){ info=null; } if(!info) return;
  e.stopImmediatePropagation(); gbZoomHide(); clearTimeout(GB_TIP.t); GB_TIP.t=setTimeout(()=>{ try{ gbTipShow(t,info); }catch(x){} },120); },true);
document.addEventListener("pointerout",e=>{ if(e.pointerType!=="mouse") return; const t=e.target.closest&&e.target.closest("#gymMain .abok,#gymMain .abu,#gymMain [data-gpa]"); if(t&&!t.contains(e.relatedTarget)) gbTipHide(); },true);
document.addEventListener("pointerdown",()=>gbTipHide(),true);
document.addEventListener("keydown",e=>{ if(e.key==="Escape") gbTipHide(); },true);
function gbZoomHide(force){ clearTimeout(GBZ.t); if(GBZ.pinned&&!force) return;
  if(GBZ.el) GBZ.el.hidden=true; if(GBZ.back) GBZ.back.hidden=true;
  const rf=GBZ.pinned?GBZ.retFocus:null; GBZ.pinned=false; GBZ.retFocus=null;
  if(rf&&rf.isConnected&&rf.focus) try{ rf.focus({preventScroll:true}); }catch(e){} }
document.addEventListener("pointerover",e=>{ if(e.pointerType!=="mouse"||GBD.on||GBZ.pinned) return; const c=e.target.closest&&e.target.closest("#gymMain [data-gbz]"); if(!c) return; clearTimeout(GBZ.t); GBZ.t=setTimeout(()=>gbZoomShow(c,false),220); });
document.addEventListener("pointerout",e=>{ if(e.pointerType!=="mouse"||GBZ.pinned) return; const c=e.target.closest&&e.target.closest("#gymMain [data-gbz]"); if(c&&!c.contains(e.relatedTarget)) gbZoomHide(); });
document.addEventListener("pointerdown",e=>{ if(GBZ.pinned) return; gbZoomHide(); if(e.pointerType==="mouse") return; const c=e.target.closest&&e.target.closest("#gymMain [data-gbz]"); if(!c) return; const x=e.clientX,y=e.clientY;
  GBZ.lp={x,y,id:e.pointerId}; GBZ.t=setTimeout(()=>{ if(GBD.on) return; GBZ.long=true; gbZoomShow(c,true); },450); },true);
document.addEventListener("pointermove",e=>{ if(GBZ.lp&&e.pointerId===GBZ.lp.id&&Math.hypot(e.clientX-GBZ.lp.x,e.clientY-GBZ.lp.y)>8){ clearTimeout(GBZ.t); GBZ.lp=null; } if(GBD.on) gbZoomHide(true); },true);
document.addEventListener("pointerup",()=>{ clearTimeout(GBZ.t); GBZ.lp=null; if(GBZ.long){ GBZ.long=false; GPD.block=true; setTimeout(()=>GPD.block=false,80); } },true);
document.addEventListener("contextmenu",e=>{ if(e.target.closest&&e.target.closest("#gymMain [data-gbz]")) e.preventDefault(); });
