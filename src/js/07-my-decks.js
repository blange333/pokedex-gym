/* ---------- panel „Moje talie”: przegląd i zarządzanie wszystkimi taliami ---------- */
let DKQ="", DKSORT=lsGet("ptcg-dksort")||"upd", DKDEL=null, DKREN=null;
function statsFor(d){ const sv=DECK; DECK=d; try{ return deckStats(); } finally{ DECK=sv; } }
function deckCover(d){ let pid=null;
  if(d.star&&BYKEY[d.star]){ const own=Object.keys(d.cards).find(id=>PRINTS[id]&&PRINTS[id].k===d.star); pid=own||bestPrint(BYKEY[d.star]); }
  if(!pid){ let best=0; for(const [id,q] of Object.entries(d.cards)){ const p=PRINTS[id]; if(p&&BYKEY[p.k].c==="P"&&q>best){ best=q; pid=id; } } }
  return pid&&PRINTS[pid]?bg(PRINTS[pid],"t"):""; }
function dkTile(d,st,m){ const on=DECK&&DECK.id===d.id, id=esc(d.id), nm=esc(d.name);
  const stat=st.issues.length?`<small class="dkst bad">⚠ ${esc(st.issues[0])}${st.issues.length>1?` (+${st.issues.length-1})`:""}</small>`:`<small class="dkst ok">✓ Gotowa do gry</small>`;
  let h=`<article class="dk${on?" on":""}"><button class="dkpic" type="button" data-dkopen="${id}" style="${deckCover(d)}" aria-label="Otwórz talię ${nm}"></button><div class="dkb">`;
  h+=DKREN===d.id?`<div class="dkren"><input id="dkRenIn" value="${nm}" aria-label="Nowa nazwa talii" maxlength="60"><button class="btn primary" type="button" data-dksave="${id}">Zapisz</button></div>`:`<b class="dkn">${nm}</b>`;
  h+=`${on?`<span class="dkcur">otwarta teraz</span>`:""}<div class="dcount dkc${st.n>60?" over":""}"><b>${st.n}</b>/60<span class="bar"><i style="width:${Math.min(100,st.n/60*100)}%"></i></span></div>
    <small>Pokémon ${st.P} · Trener ${st.T} · Energia ${st.E}</small>${stat}<small class="dkt">Zmieniona ${d.updated?fmtT(d.updated):"—"}</small></div>${m?dkQuick(m):""}`;
  h+=DKDEL===d.id?`<div class="dkact dkdel"><span>Usunąć tę talię?</span><button class="btn danger" type="button" data-dkyes="${id}">Tak, usuń</button><button class="btn" type="button" data-dkno>Nie</button></div>`
    :`<div class="dkact"><button class="btn primary" type="button" data-dkopen="${id}">Otwórz</button><button class="btn dkanb" type="button" data-dkan="${id}">📊 Analiza</button><button class="btn" type="button" data-dkren="${id}">Nazwa ✎</button><button class="btn" type="button" data-dkdup="${id}">Kopia</button><button class="btn danger" type="button" data-dkdel="${id}">Usuń</button></div>`;
  return h+`</article>`; }
function renderDecks(){ const box=$("#dkBox"); if(!box) return; const all=Object.values(DECKS), S2=new Map(all.map(d=>[d.id,statsFor(d)]));
  const q=DKQ.trim().toLowerCase(), ready=all.filter(d=>!S2.get(d.id).issues.length).length;
  const qw=normQ(q).split(/\s+/).filter(Boolean), L=all.filter(d=>{ const n=normQ(d.name); return qw.every(w=>n.includes(w)); });
  const by={upd:(a,b)=>(b.updated||0)-(a.updated||0), name:(a,b)=>a.name.localeCompare(b.name,"pl"), n:(a,b)=>S2.get(b.id).n-S2.get(a.id).n, ok:(a,b)=>(S2.get(a.id).issues.length?1:0)-(S2.get(b.id).issues.length?1:0)||(b.updated||0)-(a.updated||0)};
  L.sort(by[DKSORT]||by.upd);
  const last=HIST.u[HIST.u.length-1];
  let h=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="dkTitle">Moje talie</h2>
  <p class="dksum">${all.length?`<b>${all.length}</b> ${all.length===1?"talia":all.length%10>=2&&all.length%10<=4&&(all.length%100<10||all.length%100>=20)?"talie":"talii"} · <b>${ready}</b> gotowych do gry`:"Nie masz jeszcze żadnej talii."} · zapis: ${esc(STORE_LBL[store])}</p>
  <div class="dktools"><button class="btn primary" type="button" data-dknew>+ Nowa talia</button><button class="btn" type="button" data-dkwiz>Kreator talii</button><button class="btn" type="button" data-dkimp>Import listy</button><a class="btn" href="#gym" title="Pojedynki talii">🏟 Gym</a>${TDECKS.length?`<button class="btn" type="button" data-dktd>Gotowe talie</button>`:""}${last?`<button class="btn" type="button" data-dkundo title="Cofnij: ${esc(last.label)}">↶ Cofnij</button>`:""}</div>`;
  if(all.length>1) h+=`<div class="dkbar"><input type="search" id="dkQ" placeholder="Szukaj talii po nazwie…" value="${esc(DKQ)}" aria-label="Szukaj talii"><select id="dkSort" aria-label="Sortuj talie"><option value="upd">Ostatnio zmieniane</option><option value="name">Nazwa A–Z</option><option value="n">Najwięcej kart</option><option value="ok">Najpierw gotowe</option></select></div>`;
  const AN=DKVIEW.startsWith("an:")&&DECKS[DKVIEW.slice(3)]?DECKS[DKVIEW.slice(3)]:null; if(DKVIEW.startsWith("an:")&&!AN) DKVIEW=DKVIEW_PREV;
  if(AN){ box.innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="dkTitle">Analiza talii</h2>`+dkAnalysis(AN); dkKick([AN.id],2000); return; }
  if(all.length>1) h+=`<div class="seg dkviews" role="group" aria-label="Widok"><button type="button" data-dkview="grid" aria-pressed="${DKVIEW==="grid"}">Kafelki</button><button type="button" data-dkview="cmp" aria-pressed="${DKVIEW==="cmp"}">Porównanie</button><button type="button" data-gymgo="meta">Meta ↗</button></div>`;
  DKVIEW_PREV=DKVIEW;
  h+=DKVIEW==="meta"?dkMetaView():L.length?(DKVIEW==="cmp"?dkCompare(L):`<div class="dkgrid">${L.map(d=>dkTile(d,S2.get(d.id),dkMetrics(d))).join("")}</div>`):all.length?`<p class="hint">Żadna talia nie pasuje do „${esc(DKQ)}”.</p>`:`<p class="hint">Zacznij od kreatora – poprowadzi Cię krok po kroku. Możesz też wziąć gotową talię z turnieju.</p>`;
  h+=`<details class="dkbak"><summary>Kopia zapasowa talii</summary><p class="hint">Zapisz wszystkie talie do pliku i przenieś je na inny komputer albo trzymaj na wszelki wypadek.</p><div class="dktools"><button class="btn" type="button" data-dkdl${all.length?"":" disabled"}>Pobierz wszystkie talie (plik)</button><button class="btn" type="button" data-dkup>Wczytaj talie z pliku</button><input type="file" id="dkFile" accept=".json,application/json" hidden></div></details>`;
  const fa=document.activeElement&&document.activeElement.id;
  box.innerHTML=h; const so=$("#dkSort"); if(so) so.value=DKSORT;
  if(fa==="dkQ"){ const i=$("#dkQ"); i.focus(); i.setSelectionRange(i.value.length,i.value.length); }
  if(DKREN){ const r=$("#dkRenIn"); if(r){ r.focus(); r.select(); } }
  dkKick(L.map(d=>d.id),600); }
function dkKick(ids,games){ const need=ids.filter(id=>{ const d=DECKS[id]; if(!d) return false; return withDeck(d,()=>{ const D=deckInfo(); if(!D.star||!D.n) return false; const o=DKSIM.get(id); return !(o&&o.sig===D.sig&&o.g>=games); }); });
  if(need.length) dkSimRun(need,games,()=>{ if(!$("#decksModal").hidden) renderDecks(); }); }
function showDecks(){ DKDEL=DKREN=null; if(DKVIEW.startsWith("an:")) DKVIEW="grid"; if($("#decksModal").hidden) lastFocus=document.activeElement; renderDecks(); document.body.classList.add("modal-open"); $("#decksModal").hidden=false; $("#decksModal").scrollTop=0; $("#dkBox [data-close]").focus(); }
function dkOpen(id){ const d=DECKS[id]; if(!d) return; DECK=d; setActive(id); deckOpen=true; deckOpenSet=true; deckCollapsed=false; closeModal("#decksModal"); deckSwitched(); updateBnav(); toast(`Otwarta talia „${d.name}”`); }
function dkFile(){ const all=Object.values(DECKS).map(d=>({id:d.id,...stripDeck(d)}));
  const blob=new Blob([JSON.stringify({app:"pokedex",version:1,saved:new Date().toISOString(),decks:all},null,1)],{type:"application/json"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=`pokedex-talie-${new Date().toISOString().slice(0,10)}.json`; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1000); toast(`Zapisano ${all.length} talii do pliku.`); }
function dkLoad(file){ const rd=new FileReader(); rd.onload=()=>{ let arr;
    try{ const j=JSON.parse(rd.result); arr=Array.isArray(j)?j:Array.isArray(j.decks)?j.decks:Object.entries(j).map(([id,d])=>({id,...d})); }catch(e){ toast("To nie jest plik z taliami."); return; }
    arr=arr.filter(d=>d&&typeof d==="object"&&d.cards&&typeof d.cards==="object"&&!Array.isArray(d.cards));
    if(!arr.length){ toast("W pliku nie ma talii."); return; }
    snap("wczytanie talii z pliku"); let add=0, upd=0, skip=0, bad=0;
    for(const x of arr){ const id=/^[A-Za-z0-9_-]{1,64}$/.test(x.id||"")?x.id:"d"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
      const cur=DECKS[id]; if(cur&&(cur.updated||0)>=(x.updated||0)){ skip++; continue; }
      const cards={}; for(const [pid,q] of Object.entries(x.cards)) if(+q>0){ if(PRINTS[pid]) cards[pid]=Math.min(60,Math.floor(+q)); else bad++; }
      const d={...stripDeck({...x,cards}),id,name:String(x.name||"Talia z pliku").slice(0,60)}; if(d.star&&!BYKEY[d.star]){ delete d.star; delete d.atk; } if(d.maybe) for(const pid of Object.keys(d.maybe)) if(!PRINTS[pid]) delete d.maybe[pid]; if(cur) d.ver=cur.ver; else { delete d.ver; d._przywroc=true; } cur?upd++:add++; DECKS[id]=d; if(DECK&&DECK.id===id) DECK=d; persist(d); }
    deckSwitched(); renderDecks(); toast(`Wczytane talie – nowe: ${add}${upd?`, zaktualizowane: ${upd}`:""}${skip?`, bez zmian: ${skip}`:""}${bad?`. Pominięto ${bad} ${plN(bad,"nieznaną kartę","nieznane karty","nieznanych kart")}`:""}.`); };
  rd.readAsText(file); }
document.addEventListener("click",e=>{ const t=e.target.closest("#dkBox [data-dkopen],#dkBox [data-dkren],#dkBox [data-dksave],#dkBox [data-dkdup],#dkBox [data-dkexp],#dkBox [data-dkdel],#dkBox [data-dkyes],#dkBox [data-dkno],#dkBox [data-dknew],#dkBox [data-dkwiz],#dkBox [data-dkimp],#dkBox [data-dktd],#dkBox [data-dkundo],#dkBox [data-dkdl],#dkBox [data-dkup],[data-dkall]"); if(!t) return;
  const ds=t.dataset;
  if(ds.dkall!=null){ showDecks(); return; }
  if(ds.dkopen){ dkOpen(ds.dkopen); }
  else if(ds.dkren){ DKREN=ds.dkren; DKDEL=null; renderDecks(); }
  else if(ds.dksave){ const d=DECKS[ds.dksave], v=($("#dkRenIn").value||"").trim(); DKREN=null; if(d&&v&&v!==d.name){ snap("zmiana nazwy"); d.name=v.slice(0,60); persist(d); renderDeck(); updateBnav(); } renderDecks(); }
  else if(ds.dkdup){ const src=DECKS[ds.dkdup]; if(!src) return; const prev=DECK; snap("kopia talii"); const d=newDeck(src.name.slice(0,52)+" (kopia)"); d.cards={...src.cards}; for(const k of ["notes","star","atk"]) if(src[k]) d[k]=src[k]; if(src.maybe) d.maybe={...src.maybe}; persist(d); DECK=prev; setActive(prev&&prev.id); deckSwitched(); renderDecks(); toast("Utworzono kopię talii."); }
  else if(ds.dkexp){ const d=DECKS[ds.dkexp]; if(!d) return; showExport(d); }
  else if(ds.dkdel){ DKDEL=ds.dkdel; DKREN=null; renderDecks(); }
  else if(ds.dkno!=null){ DKDEL=null; renderDecks(); }
  else if(ds.dkyes){ const d=DECKS[ds.dkyes]; DKDEL=null; if(!d) return; snap("usunięcie talii „"+d.name+"”"); removeDeck(d.id); if(!DECK||DECK.id===d.id){ DECK=Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0))[0]||null; setActive(DECK&&DECK.id); } deckSwitched(); renderDecks(); toast("Usunięto talię. Możesz to cofnąć."); const nf=$("#dkBox [data-dkundo]")||$("#dkBox [data-dkopen]")||$("#dkQ"); nf&&nf.focus(); }
  else if(ds.dkundo!=null){ undo(); renderDecks(); }
  else if(ds.dknew!=null){ snap("nowa talia"); newDeck(nextDeckName()); deckOpen=true; deckOpenSet=true; deckCollapsed=false; closeModal("#decksModal"); deckSwitched(); updateBnav(); const n=$("#dName"); if(n){ n.focus(); n.select(); } }
  else if(ds.dkwiz!=null){ closeModal("#decksModal"); const w=document.querySelector(".top [data-wizopen]"); w&&w.click(); }
  else if(ds.dkimp!=null){ showImport(); }
  else if(ds.dktd!=null){ showTDecks(); }
  else if(ds.dkdl!=null){ dkFile(); }
  else if(ds.dkup!=null){ $("#dkFile").click(); } });
document.addEventListener("keydown",e=>{ const tl=e.target.closest&&e.target.closest(".wsteps,.psteps"); if(!tl||!/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) return; /* P36 */
  const T=[...tl.querySelectorAll("[role=tab]")], i=T.indexOf(e.target.closest("[role=tab]")); if(i<0) return; e.preventDefault();
  const j=e.key==="Home"?0:e.key==="End"?T.length-1:(i+(e.key==="ArrowRight"?1:-1)+T.length)%T.length, sel=tl.classList.contains("wsteps")?".wsteps":".psteps";
  T[j].click(); const n=document.querySelector(sel+" [aria-selected=true]"); n&&n.focus(); });
document.addEventListener("input",e=>{ if(e.target.id==="dkQ"){ DKQ=e.target.value; renderDecks(); } });
document.addEventListener("change",e=>{ if(e.target.id==="dkSort"){ DKSORT=e.target.value; lsSet("ptcg-dksort",DKSORT); renderDecks(); } else if(e.target.id==="dkFile"&&e.target.files[0]) dkLoad(e.target.files[0]); });
document.addEventListener("keydown",e=>{ if(e.target.id==="dkRenIn"){ if(e.key==="Enter"){ e.preventDefault(); $("#dkBox [data-dksave]").click(); } else if(e.key==="Escape"){ e.stopPropagation(); DKREN=null; renderDecks(); } } },true);

/* ---------- „Moje talie”: statystyki i analiza każdej talii ---------- */
let DKVIEW="grid", META_LAST=null; const DKSIM=new Map(); let dkSimJob=0, dkImp=null;
const _applyMeta0=applyMeta; applyMeta=function(use){ META_LAST=use; return _applyMeta0(use); }; META_LAST=META_USE;
function withDeck(d,fn){ const sv=DECK; DECK=d; try{ return fn(); } finally{ DECK=sv; } }
function dkMetrics(d){ return withDeck(d,()=>{ const D=deckInfo(), N=Math.max(60,D.n);
  const sim=DKSIM.get(d.id); return {D,sig:D.sig,basic:D.n?1-(1-pAtLeast1(N,D.basics,7)):0,mull:1-pAtLeast1(N,D.basics,7),sup1:pAtLeast1(N,D.sup,8),e7:pAtLeast1(N,D.E,7),sim:sim&&sim.sig===D.sig?sim.res:null,simG:sim&&sim.sig===D.sig?sim.g:0}; }); }
function dkSimRun(ids,games,done){ const job=++dkSimJob; let i=0;
  const step=()=>{ if(job!==dkSimJob||$("#decksModal").hidden) return; const t0=performance.now();
    while(i<ids.length&&performance.now()-t0<45){ const d=DECKS[ids[i++]]; if(!d) continue;
      withDeck(d,()=>{ const D=deckInfo(); if(!D.star||!D.n) return; const old=DKSIM.get(d.id); if(old&&old.sig===D.sig&&old.g>=games) return;
        const res=simulate(deckList(),D.star,games,20261122); res.t1=simT1(deckList(),D.star,Math.round(games/2),20261122); DKSIM.set(d.id,{sig:D.sig,g:games,res}); }); }
    if(i<ids.length) setTimeout(step,0); else done&&done(); };
  setTimeout(step,30); }
const dkCls=(v,good,warn)=>v>=good?"ok":v<warn?"bad":"";
function dkQuick(m){ const D=m.D; if(!D.n) return "";
  const t3=m.sim?m.sim.by[3]:null;
  if(D.star&&!D.qn[D.star.n]) return `<div class="dkm"><span class="bad" title="Gwiazda ustawiona w kreatorze nie jest w talii">⚠ Gwiazdy ${esc(D.star.n)} nie ma w talii</span><span class="${dkCls(1-m.mull,.85,.75)}">Basic na start <b>${pct(1-m.mull)}</b></span></div>`;
  return `<div class="dkm"><span class="${t3==null?"":dkCls(t3,.6,.35)}" title="Symulacja: w ilu grach gwiazda atakuje najpóźniej w 3. turze">⚡ Atak do 3. tury <b>${t3==null?(D.star?"…":"—"):pct(t3)}</b></span><span class="${dkCls(1-m.mull,.85,.75)}" title="Szansa, że na start masz Pokémona Basic">Basic na start <b>${pct(1-m.mull)}</b></span><span class="${D.E>=D.eTarget-1&&D.E<=D.eTarget+2?"ok":"bad"}" title="Zalecana liczba Energii ~${D.eTarget}">Energia <b>${D.E}</b>/~${D.eTarget}</span></div>`; }
/* --- porównanie wszystkich talii --- */
function dkCompare(list){ const rows=list.map(d=>({d,m:dkMetrics(d),st:statsFor(d)}));
  const td=(v,cls,t)=>`<td class="${cls||""}"${t?` title="${esc(t)}"`:""}>${v}</td>`;
  const role=(D,id)=>{ const r=ROLE[id], v=D.roles[id]; return td(v,v>=r.min?"ok":"bad",`${r.pl}: zalecane min. ${r.min}`); };
  return `<div class="dkcmpw"><table class="dkcmp"><thead><tr><th scope="col">Talia</th><th title="Liczba kart">Karty</th><th title="Atak gwiazdy w 1. turze, gdy zaczyna rywal">⚡ T1*</th><th title="Symulacja: atak gwiazdy do 3. tury">⚡ T3</th><th title="Pokémon Basic na start">Basic</th><th title="Supporter w 1. turze">Supporter T1</th><th scope="col">Dobieranie</th><th scope="col">Szukanie Pokémonów</th><th scope="col">Zamiana</th><th title="Energia / zalecana">Energia</th><th title="Pokémony ex / Mega">ex / Mega</th><th title="Najczęstsza Słabość Twoich Pokémonów">Słabość</th><th scope="col">Stan</th></tr></thead><tbody>${rows.map(({d,m,st})=>{ const D=m.D;
    const wk={}; for(const {c,q} of D.items) if(c.c==="P") for(const w of c.w||[]) wk[w.type]=(wk[w.type]||0)+q; const tw=Object.entries(wk).sort((a,b)=>b[1]-a[1])[0];
    return `<tr><th scope="row"><button class="lnk" type="button" data-dkan="${esc(d.id)}">${esc(d.name)}</button></th>${td(`${st.n}/60`,st.n===60?"ok":"bad")}${td(m.sim&&m.sim.t1!=null?pct(m.sim.t1):D.star&&D.n?"…":"—")}${td(m.sim?pct(m.sim.by[3]):D.star&&D.n?"…":"—",m.sim?dkCls(m.sim.by[3],.6,.35):"")}${td(pct(1-m.mull),dkCls(1-m.mull,.85,.75))}${td(pct(m.sup1),dkCls(m.sup1,.75,.6))}${role(D,"draw")}${role(D,"searchP")}${role(D,"switch")}${td(`${D.E}/~${D.eTarget}`,D.E>=D.eTarget-1&&D.E<=D.eTarget+2?"ok":"bad")}${td(`${D.ex} / ${D.mega}`)}${td(tw?eIcon(tw[0]):"—")}${td(st.issues.length?"⚠ "+st.issues.length:"✓",st.issues.length?"bad":"ok",st.issues.join(" "))}</tr>`; }).join("")}</tbody></table></div>
  <p class="hint dkleg">* T1 – gdy zaczyna rywal (zaczynając grę nie wolno atakować w 1. turze). <span class="ok">zielone</span> = dobrze, <span class="bad">pomarańczowe</span> = warto poprawić. Kliknij nazwę talii, żeby zobaczyć pełną analizę.</p>`; }
/* --- pełna analiza jednej talii --- */
function dkAnalysis(d){ return withDeck(d,()=>{ const D=deckInfo(), st=deckStats(), sim=DKSIM.get(d.id), res=sim&&sim.sig===D.sig?sim.res:null, id=esc(d.id);
  const L=d.log||[], made=L.length?L[0].t:null;
  let h=`<div class="dkanh"><button class="btn" type="button" data-dkback>← Wszystkie talie</button></div>
  <div class="dkhero"><span class="dkpic" style="${deckCover(d)}"></span><div class="dkb"><b class="dkn">${esc(d.name)}</b>
   <div class="dcount dkc${st.n>60?" over":""}"><b>${st.n}</b>/60<span class="bar"><i style="width:${Math.min(100,st.n/60*100)}%"></i></span></div>
   <small>${st.issues.length?`<span class="bad">⚠ ${st.issues.map(esc).join(" ")}</span>`:`<span class="ok">✓ Talia spełnia zasady Standardu</span>`}</small>
   ${D.star?`<small>Gwiazda: <b>${esc(D.star.n)}</b> – atak „${esc(D.star._atk||"")}” ${dmgTxt(D.star)}</small>`:""}${D.star&&D.n&&!D.qn[D.star.n]?`<small class="bad">⚠ Gwiazdy ${esc(D.star.n)} nie ma w tej talii, więc symulacja pokazuje 0%. Wybierz nową gwiazdę w kreatorze („Popraw w kreatorze”).</small>`:""}
   <small>Zmieniona ${d.updated?fmtT(d.updated):"—"}${made?` · utworzona ${fmtT(made)}`:""} · zapisanych zmian: ${L.length}</small></div>
   <div class="dkact"><button class="btn primary" type="button" data-dkopen="${id}">Otwórz talię</button><button class="btn" type="button" data-dkwizd="${id}">Popraw w kreatorze</button><button class="btn" type="button" data-dkexp="${id}"${st.n?"":" disabled"}>Eksport</button></div></div>`;
  if(!D.n) return h+`<p class="hint">Talia jest pusta – dodaj karty, a pojawi się analiza.</p>`;
  // szybkość
  h+=`<section class="dksec"><h3>⚡ Szybkość gwiazdy</h3>${D.star?(res?simHtml(res,D).replace(/<button[^>]*data-play[^>]*>[^<]*<\/button>/,""):`<p class="hint">Liczę 2000 próbnych gier…</p>`):`<p class="hint">Talia nie ma jeszcze gwiazdy – wybierz ją w kreatorze.</p>`}</section>`;
  // skład
  const seg=(n,c,l)=>n?`<i class="${c}" style="flex:${n}" title="${l} ${n}">${n>=4?l+" "+n:n}</i>`:"";
  h+=`<section class="dksec"><h3>🧩 Skład talii</h3><div class="dkstack">${seg(D.P,"sp","Pokémon")}${seg(D.T,"st","Trener")}${seg(D.E,"se","Energia")}${seg(Math.max(0,60-D.n),"s0","puste")}</div>
   <div class="kv dkkv"><span>Supporter / Item / Narzędzie / Stadion</span><b>${D.sup} / ${D.items_} / ${D.tools} / ${D.stad}</b><span>Energia podstawowa / specjalna</span><b>${D.E-D.specE} / ${D.specE}</b><span>Pokémon Basic</span><b>${D.basics}</b><span>Pokémony ex / Mega (2 / 3 nagrody)</span><b>${D.ex} / ${D.mega}</b>${D.hpN?`<span>Średnie PŻ Pokémonów</span><b>${Math.round(D.hp/D.hpN)}</b>`:""}${D.rcN?`<span>Średni koszt ucieczki</span><b>${(D.rc/D.rcN).toFixed(1)}</b>`:""}</div>`;
  if(D.line.length>1){ const qs=D.line.map(n=>D.qn[n]||0); const bad=qs.some((q,i)=>i&&q>qs[i-1]); const rare=D.qn["Rare Candy"]||0;
    h+=`<p class="dkline ${bad||(D.line.length>2&&!rare&&qs[1]<3)?"bad":""}"><b>Linia ewolucji gwiazdy:</b> ${D.line.map((n,i)=>`${qs[i]}× ${esc(n)}`).join(" → ")}${D.line.length>2?` · Rare Candy: ${rare}`:""}${bad?" – kolejny etap ma więcej kopii niż poprzedni, część z nich może utknąć na ręce.":""}</p>`; }
  h+=`</section>`;
  // statystyki i analizy (te same, co w panelu talii)
  h+=`<section class="dksec"><h3>📊 Szanse i role kart</h3>${statsHtml(D,false)}</section>`;
  const an=analysesHtml(D); if(an) h+=`<section class="dksec"><h3>🔍 Mocne i słabe strony</h3>${an}</section>`;
  // meta
  const use=META_LAST||{}, tops=Object.entries(use).filter(([n])=>CARDS.some(c=>c.n===n));
  const miss=tops.filter(([n,[a]])=>!(D.qn[n])&&a>=4).sort((a,b)=>b[1][0]-a[1][0]).slice(0,6);
  const less=tops.filter(([n,[,q]])=>D.qn[n]&&D.qn[n]<q).sort((a,b)=>b[1][0]-a[1][0]).slice(0,5);
  if(miss.length||less.length){ const card=n=>CARDS.find(c=>c.n===n);
    const row=(n,a,q,txt)=>{ const c=card(n), p=PRINTS[bestPrint(c)], room=c.basicE?99:4-(D.qn[n]||0), add=Math.min(q-(D.qn[n]||0),room,60-D.n);
      return `<div class="sg"><button class="mini" type="button" data-open="${p.id}" style="${bg(p,"t")}" aria-label="Podgląd ${esc(n)}"></button><div class="sgt"><b>${esc(n)}</b><small>${txt} · gra ją ${a} z 15 najpopularniejszych talii, zwykle ${q}×</small></div>${add>0?`<button class="btn" type="button" data-dkadd="${id}|${c.k}|${add}">+${add}</button>`:""}</div>`; };
    h+=`<section class="dksec"><h3>🏆 Porównanie z turniejami</h3><p class="hint">Karty, które najczęściej wybierają gracze w turniejach (ostatnie tygodnie). Nie każda pasuje do każdej talii – to podpowiedź, nie obowiązek.</p>${miss.map(([n,[a,q]])=>row(n,a,q,"nie masz jej")).join("")}${less.map(([n,[a,q]])=>row(n,a,q,`masz ${D.qn[n]}×`)).join("")}</section>`; }
  // co dodać
  if(D.n<60){ const sug=ranked(D,null,5); if(sug.length) h+=`<section class="dksec"><h3>➕ Co dodać dalej</h3>${sug.map(r=>{ const c=r.c,p=PRINTS[bestPrint(c)],q=recQty(c,D); return `<div class="sg"><button class="mini" type="button" data-open="${p.id}" style="${bg(p,"t")}" aria-label="Podgląd ${esc(c.n)}"></button><div class="sgt"><b>${esc(c.n)}</b>${r.why&&r.why.length?`<span class="why">${r.why.slice(0,2).map(fmt).join(" · ")}</span>`:""}</div><button class="btn" type="button" data-dkadd="${id}|${c.k}|${q}">+${q}</button></div>`; }).join("")}</section>`; }
  // wpływ kart
  h+=dkDuelHtml(d,D);
  h+=`<section class="dksec"><h3>🧪 Które karty pomagają najbardziej</h3>`;
  if(!D.star) h+=`<p class="hint">Potrzebna gwiazda talii.</p>`;
  else if(res&&res.by[3]<0.02) h+=`<p class="hint">Gwiazda prawie nigdy nie atakuje do 3. tury, więc nie da się porównać kart między sobą. Najpierw popraw najczęstszy kłopot z sekcji „Szybkość gwiazdy”${!D.qn[D.star.n]?" (tu: gwiazdy nie ma w talii)":""}.</p>`;
  else if(dkImp&&dkImp.id===d.id&&dkImp.sig===D.sig&&dkImp.rows) h+=`<table class="imp"><thead><tr><th scope="col">Karta</th><th scope="col">szt.</th><th scope="col">bez 1 kopii: atak do T3</th></tr></thead><tbody>${dkImp.rows.map(r=>`<tr><td>${esc(r.c.n)}</td><td>${r.q}</td><td class="${r.d3<=-0.03?"neg":r.d3>=0.03?"pos":""}">${r.d3>0?"+":r.d3<0?"−":"±"}${pct(Math.abs(r.d3))}</td></tr>`).join("")}</tbody></table><p class="hint" style="font-size:12px">Czerwone = karta mocno pomaga gwieździe. Zielone = bez niej gwiazda atakuje szybciej, więc to kandydat do wymiany. Karty do wyciągania z Ławki, zamiany i leczenia też pomagają, choć symulacja tego nie widzi.</p>`;
  else if(dkImp&&dkImp.id===d.id&&dkImp.sig===D.sig) h+=`<p class="hint">Liczę… <span class="dkimpn">${dkImp.done}</span>/${dkImp.total}</p>`;
  else h+=`<p class="hint">Sprawdzę 800 gier bez każdej karty po kolei. Trwa to kilka sekund.</p><button class="btn" type="button" data-dkimpact="${id}">Policz wpływ każdej karty</button>`;
  return h+`</section>`; }); }
function dkImpact(id){ const d=DECKS[id]; if(!d) return; const job=++dkSimJob;
  const prep=withDeck(d,()=>{ const D=deckInfo(); return {sig:D.sig,items:D.items.slice(),base:simulate(deckList(),D.star,800,99)}; });
  dkImp={id,sig:prep.sig,rows:null,done:0,total:prep.items.length}; renderDecks(); const rows=[]; let i=0;
  const step=()=>{ if(job!==dkSimJob||!DECKS[id]) return; const t0=performance.now();
    withDeck(d,()=>{ const D=deckInfo(); if(D.sig!==prep.sig){ i=1e9; return; }
      while(i<prep.items.length&&performance.now()-t0<40){ const it=prep.items[i++]; const r=simulate(deckList(null,it.c.k),D.star,800,99); rows.push({c:it.c,q:it.q,d3:r.by[3]-prep.base.by[3]}); } });
    dkImp.done=Math.min(i,prep.items.length);
    if(i<prep.items.length){ const p=document.querySelector("#dkBox .dkimpn"); if(p) p.textContent=dkImp.done; setTimeout(step,0); } else { rows.sort((a,b)=>a.d3-b.d3); dkImp.rows=rows; renderDecks(); } };
  setTimeout(step,30); }
function dkAddCard(id,k,q){ const d=DECKS[id], c=BYKEY[k]; if(!d||!c) return; snap(`dodanie ${q}× ${c.n}`);
  const added=withDeck(d,()=>{ const pid=bestPrint(c); let n=0; for(let i=0;i<q;i++){ if(!c.basicE&&nameQty(c.n)>=4) break; d.cards[pid]=(d.cards[pid]||0)+1; n++; } return n; });
  if(!added){ toast(`W talii jest już 4× ${c.n}.`); return; } logD(d,null,c.n,added); persist(d); if(DECK&&DECK.id===d.id) afterDeckChange([c.k]); renderDecks(); toast(`Dodano ${added}× ${c.n} do „${d.name}”.`); }
document.addEventListener("click",e=>{ const t=e.target.closest("#dkBox [data-dkview],#dkBox [data-dkan],#dkBox [data-dkback],#dkBox [data-dkimpact],#dkBox [data-dkadd],#dkBox [data-dkwizd]"); if(!t) return; const ds=t.dataset;
  if(ds.dkview){ DKVIEW=ds.dkview; renderDecks(); }
  else if(ds.dkan){ DKVIEW="an:"+ds.dkan; DKDEL=DKREN=null; renderDecks(); $("#decksModal").scrollTop=0; const bf=$("#dkBox [data-dkback]")||$("#dkBox button"); bf&&bf.focus(); }
  else if(ds.dkback!=null){ DKVIEW=DKVIEW.startsWith("an:")?(DKVIEW_PREV||"grid"):DKVIEW; renderDecks(); }
  else if(ds.dkimpact){ dkImpact(ds.dkimpact); }
  else if(ds.dkadd){ const [id,k,q]=ds.dkadd.split("|"); dkAddCard(id,k,+q||1); }
  else if(ds.dkwizd){ const d=DECKS[ds.dkwizd]; if(!d) return; DECK=d; setActive(d.id); closeModal("#decksModal"); deckSwitched(); updateBnav(); openWiz(); } });
let DKVIEW_PREV="grid";

/* ---------- szybkie dodawanie karty w panelu talii ---------- */
let DQA="";
function qaFind(q){ q=normQ(q.trim()); if(q.length<2) return []; const a=[],b=[];
  for(const c of CARDS){ const n=normQ(c.n), pl=normQ(PL["@"+c.n]||""); if(n.startsWith(q)||pl.startsWith(q)) a.push(c); else if(n.includes(q)||pl.includes(q)) b.push(c); if(a.length>=8) break; }
  const seen=new Set(); return a.concat(b).filter(c=>{ const k=c.n+"|"+(c.hp||"")+"|"+(c._atk||""); if(seen.has(k)) return false; seen.add(k); return true; }).slice(0,6); }
function qaHtml(){ const res=qaFind(DQA);
  return `<div class="dqa"><input id="dqaIn" type="search" placeholder="Szybko dodaj kartę: wpisz nazwę…" value="${esc(DQA)}" aria-label="Szybko dodaj kartę do talii" autocomplete="off" enterkeyhint="done">${DQA.trim().length>=2?`<div class="dqares" role="list">${res.length?res.map((c,i)=>{ const pid=bestPrint(c), p=PRINTS[pid], have=DECK?nameQty(c.n):0, full=!c.basicE&&have>=4;
    const sub=c.c==="P"?`${c.stage||""}${c.hp?" · "+c.hp+" PŻ":""}`:c.c==="T"?(c.sub||"Trener"):(c.basicE?"Energia podstawowa":"Energia specjalna");
    return `<div class="dqar${i===0?" first":""}" role="listitem"><button class="mini" type="button" data-open="${pid}" style="${bg(p,"t")}" aria-label="Podgląd ${esc(c.n)}"></button><div class="nm">${esc(c.n)}<small>${esc(sub)}</small></div><div class="dqaq"><button class="btn" type="button" data-rmk="${c.k}"${DECK&&deckQtyByKey(c.k)?"":" disabled"} aria-label="Zabierz 1× ${esc(c.n)}">−</button><b class="${have?"":"zero"}" title="w talii">${have}</b><button class="btn${full?"":" primary"}" type="button" data-add="${pid}"${full?" disabled title=\"Masz już 4 kopie\"":""} aria-label="Dodaj ${esc(c.n)}">${full?"4/4":"+1"}</button></div></div>`; }).join(""):`<p class="hint" style="font-size:12.5px;margin:4px 2px">Nie znalazłem karty „${esc(DQA)}”.</p>`}</div>`:""}</div>`; }
document.addEventListener("input",e=>{ if(e.target.id==="dqaIn"){ DQA=e.target.value; renderDeck(); } });
document.addEventListener("keydown",e=>{ if(e.target.id!=="dqaIn") return;
  if(e.key==="Enter"){ e.preventDefault(); const b=document.querySelector(".dqar.first [data-add]:not(:disabled)"); if(b) addCard(b.dataset.add,1); else if(document.querySelector(".dqar.first [data-add]")) toast("Tej karty nie można już dodać (limit kopii)."); }
  else if(e.key==="Escape"&&DQA){ e.stopPropagation(); DQA=""; renderDeck(); } },true);
document.addEventListener("click",e=>{ const t=e.target.closest("[data-dkanx]"); if(!t) return; showDecks(); DKVIEW="an:"+t.dataset.dkanx; renderDecks(); $("#decksModal").scrollTop=0; });
