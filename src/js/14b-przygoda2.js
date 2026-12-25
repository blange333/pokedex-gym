/* ===== Przygoda 2 (flaga przygoda2): statystyki walk, rewanż, nowe reakcje liderów =====
   Zapis statystyk: osobny klucz "ptcg-camp-stats-v1" ({v:1,s:{idKroku:{t,w,l,r,best,first}}}); zapis odznak "ptcg-camp-v1" zostaje bez zmian,
   więc stare zapisy działają dalej. t=próby (zakończone walki), w=wygrane, l=porażki/remisy, r=rewanże (walka z już pokonanym),
   best=najmniej tur w wygranej (0=brak), first=numer próby pierwszej wygranej.
   Odznaka zależy wyłącznie od CAMP.save.done: rewanż nigdy jej nie zabiera ani nie daje drugi raz. */
const PG2_KEY = "ptcg-camp-stats-v1";
const PG2 = {s:(function(){ try{ const o = JSON.parse(localStorage.getItem(PG2_KEY)||"{}"); return o && typeof o.s==="object" && o.s ? o.s : {}; }catch(e){ return {}; } })()};
function pg2Save(skipSync){
  try{ localStorage.setItem(PG2_KEY, JSON.stringify({v:1, s:PG2.s})); }catch(e){}
  if(!skipSync){
    try{
      if(typeof CAMP!=="undefined" && CAMP && CAMP.save && typeof campMergeStats==="function"){
        CAMP.save.stats = campMergeStats(CAMP.save.stats, PG2.s);
        if(typeof campPersist==="function") campPersist(false);
      }
    }catch(e){}
  }
}
/* krok pokonany w starym zapisie bez statystyk liczymy jako 1 próba i 1 wygrana */
function pg2Stat(id){
  const k = campKey(id), x = PG2.s[k] || (typeof CAMP!=="undefined" && CAMP && CAMP.save && CAMP.save.stats && CAMP.save.stats[k]); if(x) return x;
  return campDone(id) ? {t:1,w:1,l:0,r:0,best:0,first:1} : {t:0,w:0,l:0,r:0,best:0,first:0};
}
function pg2Record(c, G){
  const id = c.step.id, win = G.over.w === 0, x = Object.assign({}, pg2Stat(id));
  x.t++; if(win){ x.w++; if(!x.first) x.first = x.t; const T = G.over.T||0; if(T>0 && (!x.best || T<x.best)) x.best = T; } else x.l++;
  if(c.wasDone) x.r = (x.r||0)+1;
  PG2.s[campKey(id,c.diff)] = x; pg2Save();
}
function pg2Fmt(x){
  if(!x.t) return "Jeszcze nie walczyłeś";
  return "Próby: "+x.t+" · wygrane: "+x.w+(x.best?" · najlepszy wynik: "+x.best+" tur":"")+(x.first?" · pierwsza wygrana w próbie "+x.first:"");
}
function pg2StatsHtml(grp){
  let t=0, w=0, r=0, best=0, first=0;
  grp.steps.forEach(st=>{ const x = pg2Stat(st.id); t+=x.t; w+=x.w; r+=(x.r||0); if(x.best && (!best||x.best<best)) best = x.best; });
  const won = grp.steps.every(st=>campDone(st.id));
  const tile = (n,l)=>`<div class="pg2-tile"><b>${n}</b><span>${l}</span></div>`;
  return `<div class="pg2-stats" id="pg2Stats" role="group" aria-label="Statystyki: ${esc(grp.badge)}">
    <strong>📊 Statystyki: ${esc(grp.badge)}${won?" ✓":""}</strong>
    <div class="pg2-tiles">${tile(t,"walk")}${tile(w,"wygranych")}${tile(r,"rewanży")}${tile(best?best:"–","najlepszy wynik (tury)")}</div>
  </div>`;
}
function pg2Pick(arr, seed, fb){ return Array.isArray(arr)&&arr.length ? arr[Math.abs(seed) % arr.length] : (arr||fb||""); }
function pg2Pokes(P){ return [P.act].concat(P.bench||[]).filter(f=>f && f.c); }
function pg2IsEx(f){ return (f.c._prizes||1) >= 2 || /\sex$/i.test(String(f.c.n||"")); }
/* nowe pokémony ex po danej stronie, których jeszcze nie komentowaliśmy */
function pg2NewEx(c, P, key){
  c[key] = c[key] || []; let found = false;
  pg2Pokes(P).forEach(f=>{ if(pg2IsEx(f) && c[key].indexOf(f)<0){ c[key].push(f); found = true; } });
  return found;
}
function campBannerHtml(G){
  if(!GP.camp || !G){ campReactHide(); return ""; }
  const c = GP.camp, {grp, step, stepIdx} = c, r = step.react || {};
  const gLore = campGroupLore(grp.id), sLore = campStepLore(step.id), typeAttr = gLore ? ` data-type="${esc(gLore.type)}"` : "", baseLine = (sLore && sLore.pre) || step.quote;
  if(c.wasDone === undefined){ c.wasDone = campDone(step.id); if(c.wasDone) c.line = pg2Pick(r.rematch, 0, baseLine); }
  if(G.over && !c.recorded){
    c.recorded = true;
    pg2Record(c, G);
    if(G.over.w === 0){ campWin(c); }
  }
  if(G.over){
    campReactHide();
    if(!gbEndReady(G)) return "";
    if(c.nowaOdznaka){ c.nowaOdznaka = false; setTimeout(()=>campBadgeFx(c.grp, c.diff==="pro"),350); }
    const win = G.over.w === 0, isBoss = stepIdx === grp.steps.length - 1, was = c.wasDone;
    const msg = win
      ? (was ? `🎉 Rewanż wygrany z ${esc(step.title)}!${isBoss?" Odznaka już jest Twoja, nic się nie zmienia.":""}`
             : isBoss ? `🎉 Zwycięstwo! Zdobywasz: ${grp.icon} ${esc(grp.badge)}${c.diff==="pro"?" z gwiazdką ⭐":""}!` : `🎉 Wygrana z ${esc(step.title)}! Kolejna walka odblokowana!`)
      : (was ? `Rewanż przegrany — Twoje odznaki są bezpieczne. Spróbuj jeszcze raz!` : `Porażka z ${esc(step.title)} — nic nie tracisz, spróbuj ponownie!`);
    const quote = win ? ((sLore && sLore.post) || r.win || "Świetna walka!") : (r.lose || "Spróbuj jeszcze raz!");
    const rankLine = win ? ` · Ranga: ${esc(campProgressStats().rank.title)}` : "";
    const nxt = win && !isBoss && grp.steps[stepIdx+1];
    return `<div id="campBar" class="camp-bar pg2-bar ${win?"is-win pg2-win":"is-lose pg2-lose"}"${typeAttr}>
      <div class="camp-bar-who">${campAvatarHtml(step,44)}<div class="camp-bar-copy"><strong>${msg}</strong><small style="opacity:.75">${esc(grp.name)}${rankLine}</small><div class="camp-dlg ${win?"is-win":"is-lose"}">„${esc(quote)}”</div><small class="pg2-st" id="pg2BarStat">${esc(pg2Fmt(pg2Stat(step.id)))}</small></div></div>
      <div class="pg2-btns">
        <button type="button" class="btn pg2-btn" id="campRematch" onclick="campStartStep('${esc(grp.id)}',${stepIdx})">⚔ Rewanż</button>
        ${nxt?`<button type="button" class="btn pg2-btn" id="campNext" onclick="campStartStep('${esc(grp.id)}',${stepIdx+1})">▶ Następna walka</button>`:""}
        <button type="button" class="btn pg2-btn" id="campSala" onclick="campReactHide();GP.camp=null;GP.G=null;CAMP.view='${esc(grp.id)}';GYM.tab='camp';renderGym()">🏟️ Do Sali</button>
        <button type="button" class="btn pg2-btn camp-win-btn" id="campBack" onclick="campBackToMap()">🗺️ Powrót do mapy</button>
      </div>
    </div>`;
  }
  const prevLine = c.line, mePz = G.P[0].taken||0, opPz = G.P[1].taken||0, T = G.T||0, remMe = (G.P[0].prizes||[]).length, remOp = (G.P[1].prizes||[]).length;
  if(!c.seeded && !GP.setup && G.P[0].act && G.P[1].act){ c.seeded = true; c.exOp = pg2Pokes(G.P[1]).slice(); c.exMe = pg2Pokes(G.P[0]).slice(); } /* ex wystawione na starcie nie są „nowe” */
  if(mePz > c.lastMePz){ c.line = campPickLine(r.ko, mePz + T) || baseLine; c.lastMePz = mePz; c.lastT = T; }
  else if(opPz > c.lastOpPz){ c.line = campPickLine(r.behind, opPz + T) || baseLine; c.lastOpPz = opPz; c.lastT = T; }
  else if(r.ex && c.seeded && pg2NewEx(c, G.P[1], "exOp")){ c.line = pg2Pick(r.ex, T, baseLine); }
  else if(r.exMe && c.seeded && pg2NewEx(c, G.P[0], "exMe")){ c.line = pg2Pick(r.exMe, T, baseLine); }
  else if(r.closeMe && remMe>0 && remMe<=2 && c.closeMe!==remMe){ c.closeMe = remMe; c.line = pg2Pick(r.closeMe, T, baseLine); }
  else if(r.closeOp && remOp>0 && remOp<=2 && c.closeOp!==remOp){ c.closeOp = remOp; c.line = pg2Pick(r.closeOp, T, baseLine); }
  else if(T > c.lastT && T >= 3){
    if(opPz > mePz) c.line = campPickLine(r.behind, T) || baseLine;
    else if(G.P[1].act && G.P[1].act.dmg > 0) c.line = campPickLine(r.hit, T) || baseLine;
    c.lastT = T;
  }
  /* cienki pasek; kwestia trenera jako dymek w turze rywala (PR #33: karty zostają duże) */
  const popTxt = c.line || baseLine, arenaKey = TLA_MAP[step.id] ? TLA_MAP[step.id][0] : "", boss = stepIdx === grp.steps.length - 1;
  if((c.line && c.line !== prevLine) || c.popShownT == null) c.popPending = true;
  if(G.cur === 1){ if(c.popPending && c.popShownT !== T && popTxt){ c.popPending = false; c.popShownT = T; campReactShow(step, step.title, arenaKey, boss, `${step.id}:${T}:${popTxt}`, popTxt); } }
  else campReactHide();
  return `<div id="campBar" class="camp-bar is-compact"${typeAttr}${arenaKey?` data-arena="${arenaKey}"`:""} data-line="${esc(popTxt)}">
    <div class="camp-bar-who">${campAvatarHtml(step,28)}<div class="camp-bar-head"><strong>${grp.icon} ${esc(step.title)}</strong> <small class="camp-bar-meta">${esc(grp.name)}</small>${c.wasDone?"<small>rewanż</small>":""}</div></div>
    <div class="camp-bar-act"><button type="button" class="btn" onclick="campReactHide();GP.camp=null;GP.G=null;GYM.tab='camp';renderGym()">← Mapa</button></div>
  </div>`;
}
/* przyciski w oknie końca walki (to okno przykrywa pasek, więc rewanż musi być też tutaj) */
function pg2PopBtns(){
  const c = GP.camp, G = GP.G; if(!c || !G || !G.over) return "";
  const grp = c.grp, i = c.stepIdx, nxt = G.over.w===0 && grp.steps[i+1];
  return `<button class="btn primary pg2-btn" type="button" id="campRematchPop" onclick="campStartStep('${esc(grp.id)}',${i})">⚔ Rewanż</button>`
    + (nxt?`<button class="btn pg2-btn" type="button" id="campNextPop" onclick="campStartStep('${esc(grp.id)}',${i+1})">▶ Następna walka</button>`:"")
    + `<button class="btn primary pg2-btn" type="button" id="campBackPop" style="background:#2e8b57;border-color:#2e8b57;color:#fff" onclick="campBackToMap()">🗺️ Powrót do mapy</button>`;
}
