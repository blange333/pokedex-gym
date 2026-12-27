/* ---------- „Moje talie”: pojedynki z metą i prawdziwe wyniki turniejów ---------- */
let META_DATA=null, DKDUEL=null; const DUEL_N=200, DUEL_CH=20;
const mPct=x=>x==null?"—":Math.round(x*100)+"%";
const wr=v=>v&&(v[0]+v[1]+v[2])?(v[0]+v[2]/2)/(v[0]+v[1]+v[2]):null;
const realOverall=aid=>{ const M=META_DATA&&META_DATA.matchups; return M&&M.overall&&M.overall[aid]?wr(M.overall[aid]):null; };
const realN=aid=>{ const M=META_DATA&&META_DATA.matchups, v=M&&M.overall&&M.overall[aid]; return v?v[0]+v[1]+v[2]:0; };
function dkDuelRun(id){ const d=DECKS[id]; if(!d||!TDECKS.length) return; const job=++dkSimJob; const A=duelSide(d); if(!A.star){ toast("Talia potrzebuje gwiazdy."); return; }
  const sig=withDeck(d,()=>deckInfo().sig); DKDUEL={id,sig,rows:[],total:TDECKS.length,done:0,g:0}; dkRefreshAll(); let i=0, g=0, acc=null;
  const step=()=>{ if(job!==dkSimJob||!DKDUEL||DKDUEL.id!==id||($("#decksModal").hidden&&!gymOn())) return; if(!acc){ acc={n:0,w:[0,0],d:0,why:{prizes:0,nopoke:0,deck:0,time:0},T:0,B:duelSide(tdDeck(i))}; g=0; } const k=Math.min(DUEL_CH,DUEL_N-g), q=duelMany(A,acc.B,k,4242+i+g*7919); acc.n+=q.n; acc.w[0]+=q.w[0]; acc.w[1]+=q.w[1]; acc.d+=q.d; for(const x in q.why) acc.why[x]=(acc.why[x]||0)+q.why[x]; acc.T+=q.T*q.n; g+=k; DKDUEL.g=(DKDUEL.g||0)+k; document.querySelectorAll(".dkduep").forEach(p=>p.value=DKDUEL.g); if(g<DUEL_N){ setTimeout(step,0); return; } const r=acc; r.T/=r.n; acc=null;
    DKDUEL.rows.push({i,name:TDECKS[i].name,aid:TDECKS[i].id,lists:TDECKS[i].lists||1,win:(r.w[0]+r.d/2)/r.n,T:r.T,why:r.why}); DKDUEL.done=++i;
    if(i<TDECKS.length){ document.querySelectorAll(".dkduen").forEach(p=>p.textContent=i); setTimeout(step,0); } else { dkRefreshAll();
      const worst=DKDUEL.rows.slice().sort((a,b)=>a.win-b.win)[0]; gymSave({typ:"liga",talia:A.name,wyniki:DKDUEL.rows.map(x=>({rywal:x.name,wygrane:+x.win.toFixed(3),sr_tur:+x.T.toFixed(1),powody:x.why})),przyklad_najgorszy:worst?sampleLog(A,duelSide(tdDeck(worst.i)),99):null}); } };
  setTimeout(step,30); }
function dkDuelHtml(d,D){ const id=esc(d.id);
  let h=`<section class="dksec"><h3>⚔ Pojedynki z metą</h3><p class="hint">Bot gra Twoją talią przeciwko ${TDECKS.length} najpopularniejszym taliom z turniejów – po ${DUEL_N} pełnych partii z każdą. Obie strony gra ten sam prosty bot (uproszczone zasady), więc traktuj wynik jako porównanie talii, nie dokładną prognozę.</p>`;
  if(!TDECKS.length) return h+`<p class="hint">Brak talii turniejowych – zaktualizuj dane.</p></section>`;
  if(!D.star) return h+`<p class="hint">Potrzebna gwiazda talii.</p></section>`;
  if(DKDUEL&&DKDUEL.id===d.id&&DKDUEL.sig===D.sig&&DKDUEL.done===DKDUEL.total){ const R=DKDUEL.rows, tot=R.reduce((a,x)=>a+x.lists,0), avg=R.reduce((a,x)=>a+x.win*x.lists,0)/tot;
    h+=`<p class="dkduesum">Średnio z metą (ważone popularnością talii): <b class="${avg>=.55?"ok":avg<.45?"bad":""}">${mPct(avg)}</b> wygranych</p>
    <div class="dkcmpw"><table class="dkcmp"><thead><tr><th scope="col">Rywal</th><th title="Ile partii wygrał bot Twoją talią">Twoje wygrane</th><th title="Średnia długość partii w turach (obu graczy)">Tury</th><th title="Jak ta talia radzi sobie w prawdziwych turniejach (wszystkie gry, ostatnie tygodnie)">Rywal w turniejach</th><th scope="col"></th></tr></thead><tbody>${R.slice().sort((a,b)=>a.win-b.win).map(x=>`<tr><th scope="row">${esc(x.name)}</th><td class="${x.win>=.55?"ok":x.win<.45?"bad":""}">${mPct(x.win)}</td><td>${x.T.toFixed(0)}</td><td title="${realN(x.aid)} gier">${mPct(realOverall(x.aid))}</td><td><button class="lnk" type="button" data-dkgame="${id}|${x.i}">przykładowa partia</button></td></tr>`).join("")}</tbody></table></div>
    <p class="hint" style="font-size:12px">Najtrudniejsze pojedynki są na górze. „Rywal w turniejach” to prawdziwy odsetek wygranych tej talii z prawdziwymi graczami – im wyżej, tym groźniejszy rywal.</p><button class="btn" type="button" data-dkduel="${id}">↻ Rozegraj jeszcze raz</button>`; }
  else if(DKDUEL&&DKDUEL.id===d.id&&DKDUEL.sig===D.sig) h+=`<p class="hint" role="status">Gram… <span class="dkduen">${DKDUEL.done}</span>/${DKDUEL.total} rywali</p><progress class="dkduep" max="${DKDUEL.total*DUEL_N}" value="${DKDUEL.g||0}" aria-label="Postęp pojedynków" style="display:block;width:100%;height:10px"></progress>`;
  else h+=`<button class="btn primary" type="button" data-dkduel="${id}">Rozegraj ${DUEL_N*TDECKS.length} partii z metą</button>`;
  if(!gymOn()) h+=`<button class="btn" type="button" data-gymgo="duel|${id}">🏟 Otwórz tę talię w Gym</button>`;
  return h+`</section>`; }
function dkShowGame(id,i){ const d=DECKS[id]; if(!d||!TDECKS[i]) return; const A=duelSide(d), B=duelSide(tdDeck(i)); const log=[]; const g=duelGame(A,B,777+Math.floor(Math.random()*1e6),log);
  const won=g.w===0, why={prizes:"zebranie 6 nagród",nopoke:"rywal nie ma Pokémonów w grze",deck:"rywalowi skończyła się talia",time:"limit tur (wygrywa ten, kto ma więcej nagród)"}[g.why]||g.why;
  $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="ioTitle" style="font-family:var(--f-display);margin:0;font-size:24px">${esc(d.name)} vs ${esc(TDECKS[i].name)}</h2>
   <p class="hmsg ${won?"ok":"bad"}">${g.w<0?"Remis":won?"Wygrywa Twoja talia":"Wygrywa "+esc(TDECKS[i].name)} – ${why}. Nagrody ${g.prizes[0]}:${g.prizes[1]}, ${g.T} tur.</p>
   <ol class="duelog">${log.map(s=>`<li>${s}</li>`).join("")}</ol><button class="btn" type="button" data-dkgame="${esc(id)}|${i}">Zagraj jeszcze raz</button>`;
  openIo(true); $("#ioBox [data-close]").focus(); }
function dkMetaView(){ const M=META_DATA&&META_DATA.matchups; if(!M||!M.games) return `<p class="hint">Prawdziwe wyniki pojedynków pojawią się po najbliższej aktualizacji danych.</p>`;
  const ids=(META_DATA.decks||[]).map(x=>x.id).filter(a=>M.overall[a]).slice(0,10), nm=a=>(META_DATA.decks.find(x=>x.id===a)||{}).name||a;
  const cell=(a,b)=>{ if(a===b) return `<td class="mx">—</td>`; const v=M.m[a]&&M.m[a][b], n=v?v[0]+v[1]+v[2]:0, x=wr(v); if(n<10) return `<td title="za mało gier (${n})">·</td>`; return `<td class="${x>=.55?"ok":x<.45?"bad":""}" title="${n} gier">${mPct(x)}</td>`; };
  return `<p class="hint">Prawdziwe gry z turniejów online (Limitless, od ${esc(META_DATA.from||"")}: ${M.tournaments} turniejów, ${M.games.toLocaleString("pl-PL")} gier). Wiersz = talia, kolumna = rywal, liczba = ile gier wygrywa talia z wiersza.${M.partial?" Dane jeszcze się uzupełniają.":""}</p>
  <div class="dkcmpw"><table class="dkcmp dkmx"><thead><tr><th scope="col">Talia</th><th scope="col">Ogółem</th>${ids.map(a=>`<th scope="col" title="${esc(nm(a))}">${esc(metaShort(a,ids,nm))}</th>`).join("")}</tr></thead><tbody>${ids.map(a=>`<tr><th scope="row">${esc(nm(a))}</th><td class="${wr(M.overall[a])>=.55?"ok":wr(M.overall[a])<.45?"bad":""}" title="${realN(a)} gier"><b>${mPct(wr(M.overall[a]))}</b></td>${ids.map(b=>cell(a,b)).join("")}</tr>`).join("")}</tbody></table></div>
  <p class="hint" style="font-size:12px">Remis liczy się jako pół wygranej. Kropka = mniej niż 10 gier między tymi taliami.</p>`+botCalHtml(); }
document.addEventListener("click",e=>{ const t=e.target.closest("[data-dkduel],[data-dkgame]"); if(!t) return;
  if(t.dataset.dkduel) dkDuelRun(t.dataset.dkduel); else { const [id,i]=t.dataset.dkgame.split("|"); dkShowGame(id,+i); } });
/* ---------- zgodność bota z prawdziwymi wynikami ---------- */
let BOTCAL=null;
function botCalRun(){ const M=META_DATA&&META_DATA.matchups; if(!M) return; const job=++dkSimJob; const idx=TDECKS.map((d,i)=>i).filter(i=>M.overall[TDECKS[i].id]);
  const S=idx.map(i=>duelSide(tdDeck(i))), pairs=[]; for(let a=0;a<idx.length;a++) for(let b=a+1;b<idx.length;b++) pairs.push([a,b]);
  BOTCAL={idx,bot:{},done:0,total:pairs.length,res:null}; dkRefreshAll(); let k=0;
  const step=()=>{ if(job!==dkSimJob||!BOTCAL) return; const t0=performance.now();
    while(k<pairs.length&&performance.now()-t0<60){ const [a,b]=pairs[k++]; const x=duelMany(S[a],S[b],100,99+a*17+b); const w=(x.w[0]+x.d/2)/x.n; const ia=TDECKS[idx[a]].id, ib=TDECKS[idx[b]].id; (BOTCAL.bot[ia]=BOTCAL.bot[ia]||{})[ib]=w; (BOTCAL.bot[ib]=BOTCAL.bot[ib]||{})[ia]=1-w; }
    BOTCAL.done=k; if(k<pairs.length){ document.querySelectorAll(".calN").forEach(p=>p.textContent=k); setTimeout(step,0); } else { botCalSum(); dkRefreshAll(); } };
  setTimeout(step,30); }
function botCalSum(){ const M=META_DATA.matchups, ids=BOTCAL.idx.map(i=>TDECKS[i].id), xs=[], ys=[], per=[];
  for(const a of ids){ let rw=0,rn=0,bw=0,bn=0; for(const b of ids){ if(a===b) continue; const v=M.m[a]&&M.m[a][b], n=v?v[0]+v[1]+v[2]:0; const bt=BOTCAL.bot[a][b];
      bw+=bt; bn++; if(n>=10){ rw+=wr(v)*n; rn+=n; if(a<b){ xs.push(wr(v)); ys.push(bt); } } }
    per.push({a,real:rn?rw/rn:null,bot:bn?bw/bn:null}); }
  const mean=v=>v.reduce((x,y)=>x+y,0)/v.length, mx=mean(xs), my=mean(ys); let sxy=0,sx=0,sy=0; xs.forEach((x,i)=>{ sxy+=(x-mx)*(ys[i]-my); sx+=(x-mx)**2; sy+=(ys[i]-my)**2; });
  BOTCAL.res={per,corr:xs.length>2?sxy/Math.sqrt(sx*sy):null,mae:xs.length?mean(xs.map((x,i)=>Math.abs(x-ys[i]))):null,n:xs.length,agree:xs.length?xs.filter((x,i)=>(x-.5)*(ys[i]-.5)>0||Math.abs(x-.5)<.03).length/xs.length:null}; }
function botCalHtml(){ if(!META_DATA||!META_DATA.matchups||!TDECKS.length) return "";
  let h=`<section class="dksec"><h3>🤖 Jak dobrze gra bot?</h3><p class="hint">Bot rozgrywa partie między taliami z turniejów (po 100 na parę), a ja porównuję wyniki z prawdziwymi grami ludzi.</p>`;
  if(!BOTCAL) return h+`<button class="btn" type="button" data-botcal>Sprawdź bota na prawdziwych wynikach</button></section>`;
  if(!BOTCAL.res) return h+`<p class="hint">Gram… <span class="calN">${BOTCAL.done}</span>/${BOTCAL.total} par talii</p></section>`;
  const R=BOTCAL.res, nm=a=>(META_DATA.decks.find(x=>x.id===a)||{}).name||a;
  h+=`<p class="dkduesum">Bot wskazuje tego samego faworyta co turnieje w <b>${mPct(R.agree)}</b> pojedynków; średnio myli się o <b>${R.mae!=null?Math.round(R.mae*100):"—"} pkt proc.</b> (korelacja ${R.corr!=null?R.corr.toFixed(2):"—"}, ${R.n} par z min. 10 grami).</p>
   <div class="dkcmpw"><table class="dkcmp"><thead><tr><th scope="col">Talia</th><th scope="col">Turnieje</th><th scope="col">Bot</th><th scope="col">Różnica</th></tr></thead><tbody>${R.per.slice().sort((a,b)=>(b.real||0)-(a.real||0)).map(x=>{ const d=x.real!=null&&x.bot!=null?x.bot-x.real:null; return `<tr><th scope="row">${esc(nm(x.a))}</th><td>${mPct(x.real)}</td><td>${mPct(x.bot)}</td><td class="${d!=null&&Math.abs(d)>.15?"bad":"ok"}">${d==null?"—":(d>0?"+":"−")+Math.abs(Math.round(d*100))}</td></tr>`; }).join("")}</tbody></table></div>
   <p class="hint" style="font-size:12px">Wyniki liczone tylko między tymi taliami. Duża różnica = bot nie umie grać tą talią (jej siła to zwykle efekty, których jeszcze nie rozumie) – wyniki „Pojedynków z metą” dla tej talii są mniej wiarygodne.</p>`;
  return h+`</section>`; }
document.addEventListener("click",e=>{ if(e.target.closest("[data-botcal]")) botCalRun(); });
/* =================== GYM – osobny moduł: pojedynki talii (bot kontra bot) =================== */
let READY=false; const GYM={tab:"play",me:"",opp:"td0",n:300,res:null,busy:0,log:null,logSeed:0};
const gymOn=()=>location.hash.startsWith("#gym");
function gymSide(v){ if(!v) return null; if(v.startsWith("td")) return duelSide(tdDeck(+v.slice(2))); const d=DECKS[v.slice(3)]; return d?duelSide(d):null; }
const gymName=v=>v.startsWith("td")?(TDECKS[+v.slice(2)]||{}).name:(DECKS[v.slice(3)]||{}).name;
/* @if kreator */
{ const gs0=gymSide; gymSide=v=>v==="fan:try"?(window.FAN_REG?FAN_REG.probaSide():null):gs0(v); }
/* @endif */
function dkRefreshAll(){ if(!$("#decksModal").hidden) renderDecks(); if(gymOn()) renderGym(); }
function gymRun(){ const A=gymSide(GYM.me), B=gymSide(GYM.opp); if(!A||!B){ toast("Wybierz obie talie."); return; } if(!A.star||!B.star){ toast("Obie talie potrzebują gwiazdy (Pokémona, który atakuje)."); return; }
  const job=++GYM.busy, n=GYM.n, R={n:0,w:0,l:0,d:0,T:0,why:{},st:[0,0],sc:[0,0],me:GYM.me,opp:GYM.opp}; GYM.res=R; GYM.log=null; renderGym(); let i=0;
  const step=()=>{ if(job!==GYM.busy) return; const t0=performance.now();
    while(i<n&&performance.now()-t0<50){ const g=duelGame(A,B,1000+i*7919); i++; R.n++; R.T+=g.T; if(g.w<0) R.d++; else if(g.w===0) R.w++; else R.l++;
      const k=g.w===0?"w_"+g.why:g.w===1?"l_"+g.why:"d"; R.why[k]=(R.why[k]||0)+1; const s=g.first===0?0:1; (s?R.sc:R.st)[0]++; if(g.w===0) (s?R.sc:R.st)[1]++; }
    if(i<n){ const p=$("#gymProg"); if(p) p.style.width=(i/n*100)+"%"; setTimeout(step,0); } else { R.done=true; renderGym();
      const ex=sampleLog(A,B,4242+n); gymSave({typ:"boty",talia_a:A.name,talia_b:B.name,partii:R.n,wygrane_a:R.w,wygrane_b:R.l,remisy:R.d,sr_tur:+(R.T/R.n).toFixed(1),powody:R.why,a_zaczyna:R.st,b_zaczyna:R.sc,przyklad:ex}); } };
  setTimeout(step,20); }
function gymGame(){ const A=gymSide(GYM.me), B=gymSide(GYM.opp); if(!A||!B) return; const log=[]; GYM.logSeed=Math.floor(Math.random()*1e9); const g=duelGame(A,B,GYM.logSeed,log); GYM.log={g,log,a:A.name,b:B.name}; renderGym(); const el=$("#gymLog"); if(el) el.scrollIntoView({block:"start",behavior:"smooth"}); }
function gymDuelHtml(){ const my=Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0));
  if(!GYM.me&&my.length) GYM.me="my:"+((DECK&&DECK.id)||my[0].id);
  const opt=(v,l)=>`<option value="${esc(v)}">${esc(l)}</option>`;
  const myOpts=my.map(d=>opt("my:"+d.id,d.name+` (${withDeck(d,()=>deckInfo().n)}/60)`)).join(""), tdOpts=TDECKS.map((d,i)=>opt("td"+i,d.name)).join("");
  let h=`<div class="gpick"><label class="gside"><span>Twoja talia</span><select id="gymMe"><optgroup label="Talie z Pokédexa">${myOpts}</optgroup>${tdOpts?`<optgroup label="Talie z turniejów">${tdOpts}</optgroup>`:""}</select></label>
    <div class="gvs" aria-hidden="true">VS</div>
    <label class="gside"><span>Rywal</span><select id="gymOpp">${tdOpts?`<optgroup label="Talie z turniejów">${tdOpts}</optgroup>`:""}<optgroup label="Talie z Pokédexa">${myOpts}</optgroup></select></label></div>
   <div class="grun"><label>Partii: <select id="gymN">${[100,300,1000].map(n=>`<option${n===GYM.n?" selected":""}>${n}</option>`).join("")}</select></label><button class="btn primary gbig" type="button" data-gymrun>⚔ Walcz!</button><button class="btn" type="button" data-gymgame>Pokaż jedną partię</button></div>`;
  if(!my.length) h=`<p class="hint">Nie masz jeszcze talii w Pokédexie – możesz zestawić ze sobą dwie talie z turniejów.</p>`+h;
  const R=GYM.res;
  if(R&&R.me===GYM.me&&R.opp===GYM.opp){ const wp=(R.w+R.d/2)/Math.max(1,R.n);
    if(!R.done) h+=`<div class="gres"><p class="hint">Gram ${R.n}/${GYM.n}…</p><div class="gprog"><i id="gymProg" style="width:${R.n/GYM.n*100}%"></i></div></div>`;
    else { const pc=x=>mPct(x/Math.max(1,R.n)); const st=R.st[0]?R.st[1]/R.st[0]:null, sc=R.sc[0]?R.sc[1]/R.sc[0]:null;
      h+=`<div class="gres"><div class="gscore"><b class="${wp>=.55?"ok":wp<.45?"bad":""}">${mPct(wp)}</b><span>wygranych ${esc(gymName(R.me))}<br><small>${R.w} wygranych · ${R.l} przegranych${R.d?` · ${R.d} remisów`:""} · śr. ${(R.T/R.n).toFixed(0)} tur</small></span></div>
       <div class="gbar" aria-hidden="true"><i style="flex:${R.w}" class="gw"></i><i style="flex:${R.d}" class="gd"></i><i style="flex:${R.l}" class="gl"></i></div>
       <div class="kv"><span>Gdy zaczynasz grę</span><b>${mPct(st)}</b><span>Gdy zaczyna rywal</span><b>${mPct(sc)}</b>
        <span>Wygrane: 6 nagród / rywal bez Pokémonów / rywalowi skończyła się talia</span><b>${pc(R.why.w_prizes||0)} / ${pc(R.why.w_nopoke||0)} / ${pc(R.why.w_deck||0)}</b>
        <span>Przegrane: 6 nagród / bez Pokémonów / koniec talii</span><b>${pc(R.why.l_prizes||0)} / ${pc(R.why.l_nopoke||0)} / ${pc(R.why.l_deck||0)}</b></div></div>`; } }
  if(GYM.log){ const g=GYM.log.g, why={prizes:"zebranie 6 nagród",nopoke:"rywal nie ma Pokémonów",deck:"koniec talii",time:"limit tur"}[g.why]||g.why;
    h+=`<div class="gres" id="gymLog"><p class="hmsg ${g.w===0?"ok":"bad"}">${g.w<0?"Remis":g.w===0?"Wygrywa "+esc(GYM.log.a):"Wygrywa "+esc(GYM.log.b)} – ${why}. Nagrody ${g.prizes[0]}:${g.prizes[1]}, ${g.T} tur.</p><ol class="duelog">${GYM.log.log.map(s=>`<li>${s}</li>`).join("")}</ol><button class="btn" type="button" data-gymgame>Następna partia</button></div>`; }
  return h; }
function metaShort(a,ids,nm){ const w=x=>nm(x).split(" ").filter(t=>!/^(Mega|ex|Basic)$/i.test(t)), me=w(a); /* P48 */
  for(let k=1;k<=me.length;k++){ const s=me.slice(0,k).join(" "); if(!ids.some(b=>b!==a&&w(b).slice(0,k).join(" ")===s)) return s; } return nm(a); }
function gymLeagueHtml(){ const my=Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0)); if(!my.length) return `<p class="hint">Najpierw zbuduj talię w Pokédexie.</p>`;
  const cur=(GYM.me&&GYM.me.startsWith("my:")&&DECKS[GYM.me.slice(3)])||DECK||my[0];
  let h=`<label class="gside gwide"><span>Twoja talia w lidze</span><select id="gymLeagueSel">${my.map(d=>`<option value="${esc(d.id)}"${d.id===cur.id?" selected":""}>${esc(d.name)}</option>`).join("")}</select></label>`;
  return h+withDeck(cur,()=>dkDuelHtml(cur,deckInfo())); }
const GB_FIT={key:"",cw:0,done:false};
function gbFit(){ try{ const w=document.querySelector("#gymMain .gb-wrap"), hand=w&&w.querySelector(".gb-hand"); if(!hand) return;
  if(innerWidth>900){ gbFitPC(w); return; }
  const st=w.querySelector(".gb-strip"), ctxOpen=!!w.querySelector(".gb-ctxsel")||(typeof GBD!=="undefined"&&!!GBD.on)||!!w.querySelector("#gpPick,.gb-ov"); /* bugi-b4 */
  if(st&&innerWidth<=620) w.style.setProperty("--dockh",Math.ceil(st.getBoundingClientRect().height)+"px");
  const vh=Math.round(window.visualViewport?visualViewport.height:innerHeight);
  const bMe=w.querySelectorAll(".gb-side.me .gb-bench>.gb-mon").length>=6?1:0;
  const bOp=w.querySelectorAll(".gb-side.op .gb-bench>.gb-mon").length>=6?1:0;
  const hc=hand.querySelectorAll(".gb-card").length, hw=hc>10?2:hc>4?1:0;
  const topO=document.body.classList.contains("gb-topopen")?1:0;
  const key=innerWidth+"x"+vh+"x"+bMe+bOp+hw+topO+"x"+Math.round(w.getBoundingClientRect().top+scrollY)+"x"+(st?Math.ceil(st.getBoundingClientRect().height):0); /* pasek nad stołem (Przygoda, Multiplayer) też zmienia miejsce */
  if(ctxOpen){ if(GB_FIT.cw) w.style.setProperty("--cw",GB_FIT.cw+"px"); return; }
  if(GB_FIT.key===key&&GB_FIT.done){ if(GB_FIT.cw) w.style.setProperty("--cw",GB_FIT.cw+"px"); else w.style.removeProperty("--cw"); return; }
  GB_FIT.key=key; GB_FIT.cw=0; GB_FIT.done=false; w.style.removeProperty("--cw");
  let p=w.querySelector(".gb-cwp"); if(!p){ p=document.createElement("i"); p.className="gb-cwp"; w.appendChild(p); }
  const de=document.scrollingElement||document.documentElement, fits=()=>de.scrollHeight<=vh+1;
  if(fits()){ GB_FIT.done=true; return; }
  let lo=30, hi=Math.floor(p.getBoundingClientRect().width)-1, best=30;
  while(lo<=hi){ const m=(lo+hi)>>1; w.style.setProperty("--cw",m+"px"); if(fits()){ best=m; lo=m+1; } else hi=m-1; }
  GB_FIT.cw=best; GB_FIT.done=true; w.style.setProperty("--cw",best+"px");
  }catch(e){} }
const gbRefit=()=>{ GB_FIT.key=""; GB_FIT.done=false; if(document.querySelector("#gymMain .gb-hand")) gbFit(); };
(window.visualViewport||window).addEventListener("resize",gbRefit);
/* pełny ekran: przeglądarka zmienia rozmiar w kilku krokach, więc dopasuj jeszcze raz, gdy się uspokoi */
{ let t=0; const po=()=>{ clearTimeout(t); t=setTimeout(gbRefit,250); }; if(window.visualViewport) window.addEventListener("resize",po); document.addEventListener("fullscreenchange",po); }
function renderGym(){ try{ if(!GBD.on) document.querySelectorAll(".gb-ghost").forEach(x=>x.remove()); }catch(e){} const a=GB_FX.pa||gbFxSnap(), ob=GB_FX.pob||gbCurGrab(); renderGym0(); gbFit(); try{ gbBanScan(); }catch(e){} try{ const b=gbFxSnap(); if(GB_COIN.run||GB_COIN.q.length){ GB_FX.pa=a; GB_FX.pob=ob; GB_FX.pb=b; if(!GB_FX.w){ GB_FX.w=1; gbCoinIdle().then(()=>{ GB_FX.w=0; const x=GB_FX.pa, y=GB_FX.pb, z=GB_FX.pob; GB_FX.pa=GB_FX.pb=GB_FX.pob=null; try{ gbFx(x,y,z); }catch(e){} try{ if(!gbCurKeep()) gbCurEnd(true); }catch(e){} }); } } else gbFx(a,b,ob); }catch(e){} try{ if(!gbCurKeep()) gbCurEnd(true); }catch(e){} try{ gpPickSync(); }catch(e){} }
addEventListener("resize",()=>{ const l=document.getElementById("gpLog"); if(l&&l.clientHeight&&l.scrollTop===0&&l.scrollHeight>l.clientHeight) l.scrollTop=l.scrollHeight; }); /* P50 */
function gpPickSync(focus){ const pk=document.getElementById("gpPick"), P0=GP.G&&mpGetPend(GP.G); if(!pk||!P0) return; /* P44 */
  const n=pk.querySelectorAll('[data-gpk][aria-pressed="true"]').length, ok=pk.querySelector("[data-gpok]"), bad=n<P0.min||n>P0.max; if(ok){ ok.setAttribute("aria-disabled",String(bad)); ok.classList.toggle("gpokoff",bad); }
  const cnt=document.getElementById("gpPickN"); if(cnt) cnt.textContent=`${n}/${P0.max}`;
  if(focus!==false&&!pk.contains(document.activeElement)){ const f=pk.querySelector("[data-gpk]:not([hidden]),[data-gpok]"); f&&f.focus({preventScroll:true}); } }
function renderGym0(){ const el=$("#gymMain"); if(!el) return; if(!READY){ el.innerHTML=`<p class="loading">Wczytuję karty…</p>`; return; }
  document.querySelectorAll("#gymTabs button").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.gtab===GYM.tab)));
  const ae=document.activeElement, fa=ae&&ae.id, faSel=!fa&&ae&&ae.closest&&ae.closest("#gymMain")?(ae.dataset.gph!=null?`[data-gph="${ae.dataset.gph}"]`:ae.dataset.gbm?`[data-gbm="${ae.dataset.gbm}"]`:ae.dataset.gbundo!=null?"[data-gbundo]":ae.dataset.gbhint!=null?"[data-gbhint]":null):null;
  const ol=$("#gpLog"), stick=!ol||ol.scrollTop+ol.clientHeight>=ol.scrollHeight-30, top0=ol?ol.scrollTop:0, hs0=$("#gymMain .gb-hand"), hl0=hs0?hs0.scrollLeft:0;
  el.innerHTML=GYM.tab==="ba"?gymBaHtml():GYM.tab==="mp"?gymMpHtml():GYM.tab==="camp"?gymCampHtml():gpHtml();
  const me=$("#gymMe"), op=$("#gymOpp"); if(me) me.value=GYM.me; if(op){ op.value=GYM.opp; if(!op.value&&op.options.length){ GYM.opp=op.options[0].value; op.value=GYM.opp; } }
  const nl=$("#gpLog"); if(nl) nl.scrollTop=stick?nl.scrollHeight:top0; const nh0=$("#gymMain .gb-hand"); if(nh0&&hl0) nh0.scrollLeft=hl0;
  const gw=$(".gpwrap"); if(gw&&GP.G&&GP.seen!==GP.G){ GP.seen=GP.G; gw.scrollIntoView({block:"start"}); }
  if(fa&&$("#"+fa)) $("#"+fa).focus({preventScroll:true}); else if(faSel){ const f=el.querySelector(faSel); if(f&&!f.disabled) f.focus({preventScroll:true}); }
  if(GP.log&&GP.log.length&&GP._liveN!==GP.log.length){ GP._liveN=GP.log.length; let lv=document.getElementById("gbLive"); if(!lv){ lv=document.createElement("div"); lv.id="gbLive"; lv.className="sr-only"; lv.setAttribute("aria-live","polite"); document.body.appendChild(lv); } lv.textContent=plain(GP.log[GP.log.length-1]); } }
function mnavSync(){ const b=document.body.classList, k=b.contains("flow-mode")?"flow":b.contains("lab-mode")?"lab":b.contains("gym-mode")?"gym":"dex"; document.querySelectorAll("#modeNav [data-mn]").forEach(a=>{ if(a.dataset.mn===k) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current"); }); const n=document.getElementById("modeNav"), h=document.querySelector(k==="dex"?"body>header.top":"#"+k+" .gtop"), t=h&&h.querySelector("h1");
  if(n&&t&&t.nextSibling!==n) t.after(n); if(k==="lab") window.scrollTo(0,0); }
const VP0=document.getElementById("vp").content;
function gymZoom(on){ const v=document.getElementById("vp"); if(!v) return; const sc=(VP0.match(/initial-scale=([\d.]+)/)||[,"1"])[1];
  const want=on?`width=device-width,initial-scale=${sc},maximum-scale=${sc},user-scalable=no`:VP0; if(v.content!==want) v.content=want; }
["gesturestart","gesturechange","gestureend"].forEach(t=>document.addEventListener(t,e=>{ if(document.body.classList.contains("gym-mode")) e.preventDefault(); },{passive:false}));
window.addEventListener("wheel",e=>{ if(e.ctrlKey&&document.body.classList.contains("gym-mode")) e.preventDefault(); },{passive:false});
window.addEventListener("keydown",e=>{ if((e.ctrlKey||e.metaKey)&&!e.altKey&&document.body.classList.contains("gym-mode")&&/^(\+|=|-|_|0)$/.test(e.key)) e.preventDefault(); },true);
function route(){ setTimeout(mnavSync,0); try{ labRoute(); }catch(e){ console.error(e); } try{ flowRoute(); }catch(e){ console.error(e); } const g=gymOn(); document.body.classList.toggle("gym-mode",g); gymZoom(g); $("#gym").hidden=!g; document.title=g?"Gym – pojedynki talii Pokémon TCG":document.body.classList.contains("lab-mode")?"Deck Lab – ulepszanie talii Pokémon TCG":"Pokédex – talie Pokémon TCG";
  if(g){ const m=location.hash.match(/^#gym\/(\w+)(?:\/(.+))?/); if(m&&m[1]==="odtworz"&&m[2]){ GYM.tab="play"; if(READY&&GP.replayF!==m[2]){ GP.replayF=m[2]; gpReplayLoad(decodeURIComponent(m[2])); } }
    else if(m){ GP.replayF=null; GYM.tab=m[1]; if(m[2]) GYM.me="my:"+decodeURIComponent(m[2]); } closeModal("#decksModal"); renderGym(); window.scrollTo(0,0); } }
addEventListener("hashchange",route);
document.addEventListener("change",e=>{ const id=e.target.id;
  if(id==="gymMe"){ GYM.me=e.target.value; renderGym(); } else if(id==="gymOpp"){ GYM.opp=e.target.value; renderGym(); } else if(id==="gymN"){ GYM.n=+e.target.value; }
  else if(id==="gymLeagueSel"){ GYM.me="my:"+e.target.value; renderGym(); } });
document.addEventListener("click",e=>{ const t=e.target.closest("[data-gymrun],[data-gymgame],[data-gtab],[data-gymgo],[data-gymtheme],[data-gymskin],[data-gymlang]"); if(!t) return;
  if(t.dataset.gtab){ GYM.tab=t.dataset.gtab; history.replaceState(null,"","#gym/"+GYM.tab); renderGym(); }
  else if(t.hasAttribute("data-gymrun")) gymRun(); else if(t.hasAttribute("data-gymgame")) gymGame();
  else if(t.hasAttribute("data-gymtheme")) $("#themeBtn").click(); else if(t.hasAttribute("data-gymskin")) $("#skinBtn").click(); else if(t.hasAttribute("data-gymlang")){ const nxt=S.lang==="en"?"pl":"en"; const b=document.querySelector(`#langSeg button[data-l="${nxt}"]`); if(b) b.click(); }
  else if(t.dataset.gymgo!=null){ const [tab,id]=t.dataset.gymgo.split("|"); location.hash="#gym/"+tab+(id?"/"+encodeURIComponent(id):""); } });
/* @if cf11 */
/* @include js/cf11/ui.js */
/* @endif */
/* flow-4a-start */
/* CardFlow 4A – dekompilator cardToFlow(c) (CardFlow IR v1) + widok tylko do odczytu (#flow). Zero zmian w silniku gry.
   Źródło prawdy: ten plik; nakłada go patche/flow-4a.py (idempotentnie). Zasady: zasady/PLAN-CARD-FLOW-GUI.md */
const FLOW_VER="4G3";
const FLOW={cache:new Map(), cover:null, coverRun:false, q:"", cat:"all", st:"all", sel:null, view:"auto", shown:30, cardsOk:false};
