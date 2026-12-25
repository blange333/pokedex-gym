/* gym-talie-full */
(function(){
  const app=document.getElementById("app"); if(!app) return;
  const B=document.body, H=document.documentElement, g=s=>document.querySelector(s);
  const bar=document.createElement("div"); bar.id="dkfBar"; bar.className="dkfbar"; bar.setAttribute("role","toolbar"); bar.setAttribute("aria-label","Edytor talii");
  bar.innerHTML='<button type="button" class="dkfb" id="dkfBack" aria-label="Zamknij edytor i wróć"><span aria-hidden="true">←</span><em>Wróć</em></button>'
   +'<div class="dkfnm"><b id="dkfName">Brak talii</b><small id="dkfSub"></small></div>'
   +'<button type="button" class="dkfcnt" id="dkfCnt" aria-label="Liczba kart w talii – pokaż talię"><b>0</b>/60</button>'
   +'<button type="button" class="dkfb dkfonly2" id="dkfFil" aria-label="Filtry kart"><span aria-hidden="true">☰</span><em>Filtry</em></button>'
   +'<button type="button" class="dkfb" id="dkfList" data-dkall aria-label="Moje talie – lista"><span aria-hidden="true">📂</span><em>Talie</em></button>'
   +'<button type="button" class="dkfb" id="dkfSave" aria-label="Zapisz talię"><span aria-hidden="true">💾</span><em>Zapisz</em></button>'
   +'<button type="button" class="dkfb" id="dkfFs" aria-label="Pełny ekran przeglądarki" title="Pełny ekran przeglądarki">⛶</button>';
  app.prepend(bar);
  const tabs=document.createElement("nav"); tabs.id="dkfTabs"; tabs.className="dkftabs"; tabs.setAttribute("aria-label","Widok edytora");
  tabs.innerHTML='<button type="button" data-dkft="cards"><span>🔎 Karty</span></button><button type="button" data-dkft="filters"><span>☰ Filtry</span></button><button type="button" data-dkft="deck"><span>🂠 Talia</span><small id="dkfTabN">0/60</small></button>';
  app.append(tabs);
  let on=false, prevOpen=false, ownFs=false, popBusy=false, filWas=false;
  const narrow=()=>innerWidth<700;
  function stats(){ try{ return deckStats(); }catch(e){ return {n:0,issues:[]}; } }
  function sync(){
    if(!on) return;
    const st=stats(), has=!!DECK;
    g("#dkfName").textContent=has?DECK.name:"Brak talii";
    const sub=g("#dkfSub"); sub.className=has?(st.issues.length?"bad":"ok"):"";
    sub.textContent=has?(st.issues.length?"⚠ "+st.issues.length+" "+(st.issues.length===1?"uwaga":"uwagi")+": "+st.issues[0]:"✓ zgodna z zasadami Standardu"):"utwórz lub wybierz talię";
    const c=g("#dkfCnt"); c.querySelector("b").textContent=has?st.n:0; c.className="dkfcnt"+(has&&st.n>60?" over":has&&st.n===60&&!st.issues.length?" full":"");
    g("#dkfTabN").textContent=has?st.n+"/60":"brak";
    const ct=app.querySelector(".ctabs"); if(ct) app.style.setProperty("--dkfct",ct.offsetHeight+"px");
  }
  function setTab(t){
    if(t==="filters"){ const f=g("#filters"); f.classList.toggle("open"); tabs.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.dkft==="filters"&&f.classList.contains("open")||(!f.classList.contains("open")&&b.dataset.dkft===B.dataset.dkt)))); return; }
    B.dataset.dkt=t; g("#filters").classList.remove("open");
    tabs.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.dkft===t)));
    const sc=t==="deck"?g("#deck"):g(".results"); if(sc) sc.scrollTop=0;
  }
  /* filtr „Rodzaj karty” w Filtrach (zamiast zakładek Pokémony/Trenerzy/Energia); te same S.cat i refresh() co zakładki */
  function rodzaj(w){
    const fc=g("#fCat"); if(!fc) return; const lb=fc.parentElement.querySelector(".lbl");
    if(lb){ if(w){ lb.dataset.old=lb.textContent; lb.textContent="Rodzaj karty"; } else if(lb.dataset.old) lb.textContent=lb.dataset.old; }
    if(w&&!fc.querySelector("[data-all]")){
      const b=document.createElement("button"); b.type="button"; b.className="chip"; b.textContent="Wszystkie"; b.dataset.v=""; b.dataset.all="1";
      b.onclick=()=>{ S.cat=""; S.sub.clear(); S.rule.clear(); buildSub(); refresh(); };
      fc.prepend(b); try{ syncChips(); }catch(e){}
    }
  }
  function enter(tab){
    if(on){ if(tab) setTab(tab); return; }
    on=true; prevOpen=deckOpen; B.classList.add("dkfull"); H.classList.add("dkf");
    rodzaj(true);
    deckOpen=true; deckOpenSet=true; deckCollapsed=false;
    const dt=g("#deckToggle"); if(dt) dt.setAttribute("aria-pressed",String(on));
    try{ renderDeck(); updateBnav(); }catch(e){ console.error(e); }
    setTab(tab||(narrow()&&DECK?"deck":"cards"));
    try{ history.pushState({dkf:1},"",location.href); }catch(e){}
    const fs=g("#dkfFs"); if(fs&&!document.fullscreenEnabled) fs.style.display="none";
    sync();
  }
  function leave(fromPop){
    if(!on) return; on=false;
    rodzaj(false);
    B.classList.remove("dkfull"); H.classList.remove("dkf"); delete B.dataset.dkt; g("#filters").classList.remove("open");
    if(ownFs&&document.fullscreenElement){ try{ document.exitFullscreen(); }catch(e){} } ownFs=false;
    deckOpen=innerWidth>1100?true:(innerWidth<=760?false:prevOpen); deckCollapsed=innerWidth>1100?false:deckCollapsed; deckOpenSet=true;
    const dt=g("#deckToggle"); if(dt) dt.setAttribute("aria-pressed",String(on));
    try{ renderDeck(); updateBnav(); rerenderGrid(); }catch(e){ console.error(e); }
    if(!fromPop&&history.state&&history.state.dkf){ popBusy=true; history.back(); }
  }
  addEventListener("popstate",()=>{ if(popBusy){ popBusy=false; return; } if(on) leave(true); });
  addEventListener("hashchange",()=>setTimeout(()=>{ if(on&&/(gym|lab|flow)-mode/.test(B.className)) leave(true); },60));
  document.addEventListener("click",e=>{ const t=e.target.closest&&e.target.closest("[data-dkf]"); if(t){ e.preventDefault(); enter(narrow()?"deck":"cards"); } });
  g("#dkfBack").onclick=()=>leave(false);
  g("#dkfCnt").onclick=()=>{ if(narrow()) setTab("deck"); else { const d=g("#deck"); if(d) d.scrollTop=0; } };
  addEventListener("pointerdown",e=>{ const f=g("#filters"); filWas=f.classList.contains("open"); },true);
  g("#dkfFil").onclick=()=>{ g("#filters").classList.toggle("open",!filWas); };
  tabs.addEventListener("click",e=>{ const b=e.target.closest("[data-dkft]"); if(!b) return; if(b.dataset.dkft==="filters"){ g("#filters").classList.toggle("open",!filWas); tabs.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.dkft===(g("#filters").classList.contains("open")?"filters":B.dataset.dkt)))); } else setTab(b.dataset.dkft); });
  g("#fDone").addEventListener("click",()=>{ if(on){ tabs.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.dkft===B.dataset.dkt))); const r=g(".results"); if(r) r.scrollTop=0; } });
  g("#dkfSave").onclick=async()=>{
    const b=g("#dkfSave"); if(!DECK){ toast("Najpierw utwórz lub wybierz talię."); return; }
    try{ persist(DECK); if(store!=="local"&&dbCol) await srvSave(DECK.id); }catch(e){ console.error(e); toast("Nie udało się zapisać na serwerze – talia zostaje w tej przeglądarce."); return; }
    b.classList.add("ok"); toast("Zapisano talię „"+DECK.name+"”."); setTimeout(()=>b.classList.remove("ok"),1800);
  };
  g("#dkfFs").onclick=()=>{ try{ if(document.fullscreenElement){ document.exitFullscreen(); ownFs=false; } else { H.requestFullscreen().then(()=>{ ownFs=true; }).catch(()=>toast("Przeglądarka nie pozwala na pełny ekran.")); } }catch(e){} };
  document.addEventListener("keydown",e=>{ if(e.key!=="Escape"||!on) return; if(document.querySelector(".modal:not([hidden])")) return; if(document.fullscreenElement) return; const f=g("#filters"); if(f.classList.contains("open")){ f.classList.remove("open"); return; } leave(false); },true);
  /* kliknięcie w tło #app nie zamyka panelu talii */
  app.addEventListener("click",e=>{ if(on&&e.target===app) e.stopPropagation(); },true);
  /* telefon: przycisk Talia otwiera edytor pełnoekranowy */
  const bn=g("#bnDeck"); if(bn){ const orig=bn.onclick; bn.onclick=e=>{ if(innerWidth<=760){ if(on) leave(false); else enter("deck"); } else if(orig) orig.call(bn,e); }; }
  /* telefon: każde otwarcie talii (np. Moje talie → Otwórz) = edytor pełnoekranowy */
  new MutationObserver(()=>{ if(!on&&innerWidth<=760&&!app.classList.contains("nodeck")&&typeof deckOpen!=="undefined"&&deckOpen) enter("deck"); }).observe(app,{attributes:true,attributeFilter:["class"]});
  /* odświeżanie paska po zmianach talii */
  const mo=new MutationObserver(()=>sync()); mo.observe(g("#deck"),{childList:true});
  g("#deck").addEventListener("input",()=>{ clearTimeout(sync._t); sync._t=setTimeout(()=>{ if(DECK) g("#dkfName").textContent=DECK.name; },60); });
  addEventListener("resize",()=>{ if(!on) return; if(!narrow()&&B.dataset.dkt) { /* dwie kolumny – zakładki nieistotne */ } sync(); });
  window.DKF={enter,leave,setTab,sync,get on(){return on;}};
})();
