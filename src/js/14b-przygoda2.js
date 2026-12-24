/* ===== Przygoda 2 (flaga przygoda2): statystyki walk, rewanż, nowe reakcje liderów =====
   Zapis statystyk: osobny klucz "ptcg-camp-stats-v1" ({v:1,s:{idKroku:{t,w,l,r,best,first}}}); zapis odznak "ptcg-camp-v1" zostaje bez zmian,
   więc stare zapisy działają dalej. t=próby (zakończone walki), w=wygrane, l=porażki/remisy, r=rewanże (walka z już pokonanym),
   best=najmniej tur w wygranej (0=brak), first=numer próby pierwszej wygranej.
   Odznaka zależy wyłącznie od CAMP.save.done: rewanż nigdy jej nie zabiera ani nie daje drugi raz. */
const PG2_KEY = "ptcg-camp-stats-v1";
const PG2 = {s:(function(){ try{ const o = JSON.parse(localStorage.getItem(PG2_KEY)||"{}"); return o && typeof o.s==="object" && o.s ? o.s : {}; }catch(e){ return {}; } })()};
function pg2Save(){ try{ localStorage.setItem(PG2_KEY, JSON.stringify({v:1, s:PG2.s})); }catch(e){} }
/* krok pokonany w starym zapisie bez statystyk liczymy jako 1 próba i 1 wygrana */
function pg2Stat(id){
  const x = PG2.s[id]; if(x) return x;
  return campDone(id) ? {t:1,w:1,l:0,r:0,best:0,first:1} : {t:0,w:0,l:0,r:0,best:0,first:0};
}
function pg2Record(c, G){
  const id = c.step.id, win = G.over.w === 0, x = Object.assign({}, pg2Stat(id));
  x.t++; if(win){ x.w++; if(!x.first) x.first = x.t; const T = G.over.T||0; if(T>0 && (!x.best || T<x.best)) x.best = T; } else x.l++;
  if(c.wasDone) x.r = (x.r||0)+1;
  PG2.s[id] = x; pg2Save();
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
function pg2RowsHtml(grp){
  return grp.steps.map((st, idx)=>{
    const done = campDone(st.id), unlocked = idx===0 || campDone(grp.steps[idx-1].id), x = pg2Stat(st.id);
    const lvl = lvlNorm(CAMP.diff==="pro" ? st.lvlPro : st.lvlJunior, "kampania "+st.id);
    return `<div class="pg2-row${done?" pg2-done":""}" data-step="${esc(st.id)}" style="opacity:${unlocked?1:.55}">
      <div style="display:flex;gap:10px;align-items:center;flex:1 1 200px;min-width:0">${campAvatarHtml(st,40)}<div style="min-width:0"><strong>${idx+1}. ${esc(st.title)}</strong> <small style="opacity:.75;white-space:nowrap" title="Poziom rywala (bot)">(${botLvlName(lvl)})</small>${done?' <span style="color:#2e8b57">✓</span>':''}<br><small style="opacity:.85">„${esc(st.quote)}”</small>${st.arch?`<br><small style="opacity:.7">🎴 ${esc(st.arch)}</small>`:""}${unlocked&&x.t?`<br><small class="pg2-st">${esc(pg2Fmt(x))}</small>`:""}</div></div>
      <button type="button" class="btn pg2-btn" ${unlocked?"":"disabled"} style="${unlocked&&!done?'background:#c84321;color:#fff;font-weight:700':''}" onclick="campStartStep('${esc(grp.id)}',${idx})">${!unlocked?'🔒 Zablokowana':done?'⚔ Rewanż':'⚔ Walcz!'}</button>
    </div>`;
  }).join("");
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
  if(!GP.camp || !G) return "";
  const c = GP.camp, {grp, step, stepIdx} = c, r = step.react || {};
  if(c.wasDone === undefined){ c.wasDone = campDone(step.id); if(c.wasDone) c.line = pg2Pick(r.rematch, 0, step.quote); }
  if(G.over && !c.recorded){
    c.recorded = true;
    pg2Record(c, G);
    if(G.over.w === 0){ CAMP.save.done = CAMP.save.done || {}; CAMP.save.done[step.id] = true; campPersist(); }
  }
  if(G.over){
    if(!gbEndReady(G)) return "";
    const win = G.over.w === 0, isBoss = stepIdx === grp.steps.length - 1, was = c.wasDone;
    const msg = win
      ? (was ? `🎉 Rewanż wygrany z ${esc(step.title)}!${isBoss?" Odznaka już jest Twoja, nic się nie zmienia.":""}`
             : isBoss ? `🎉 Zwycięstwo! Zdobywasz: ${grp.icon} ${esc(grp.badge)}!` : `🎉 Wygrana z ${esc(step.title)}! Kolejna walka odblokowana!`)
      : (was ? `Rewanż przegrany — Twoje odznaki są bezpieczne. Spróbuj jeszcze raz!` : `Porażka z ${esc(step.title)} — nic nie tracisz, spróbuj ponownie!`);
    const quote = win ? (r.win||"Świetna walka!") : (r.lose||"Spróbuj jeszcze raz!");
    const nxt = win && !isBoss && grp.steps[stepIdx+1];
    return `<div id="campBar" class="pg2-bar ${win?"pg2-win":"pg2-lose"}">
      <div style="display:flex;gap:10px;align-items:center;flex:1 1 220px;min-width:0">${campAvatarHtml(step,44)}<div style="min-width:0"><strong>${msg}</strong><br><small style="opacity:.9">„${esc(quote)}”</small><br><small class="pg2-st" id="pg2BarStat">${esc(pg2Fmt(pg2Stat(step.id)))}</small></div></div>
      <div class="pg2-btns">
        <button type="button" class="btn pg2-btn" id="campRematch" onclick="campStartStep('${esc(grp.id)}',${stepIdx})">⚔ Rewanż</button>
        ${nxt?`<button type="button" class="btn pg2-btn" id="campNext" onclick="campStartStep('${esc(grp.id)}',${stepIdx+1})">▶ Następna walka</button>`:""}
        <button type="button" class="btn pg2-btn" id="campSala" onclick="GP.camp=null;GP.G=null;CAMP.view='${esc(grp.id)}';GYM.tab='camp';renderGym()">🏟️ Do Sali</button>
        <button type="button" class="btn pg2-btn" id="campBack" style="background:#2e8b57;color:#fff;font-weight:700" onclick="campBackToMap()">🗺️ Powrót do mapy</button>
      </div>
    </div>`;
  }
  const mePz = G.P[0].taken||0, opPz = G.P[1].taken||0, T = G.T||0, remMe = (G.P[0].prizes||[]).length, remOp = (G.P[1].prizes||[]).length;
  if(!c.seeded && !GP.setup && G.P[0].act && G.P[1].act){ c.seeded = true; c.exOp = pg2Pokes(G.P[1]).slice(); c.exMe = pg2Pokes(G.P[0]).slice(); } /* ex wystawione na starcie nie są „nowe” */
  if(mePz > c.lastMePz){ c.line = campPickLine(r.ko, mePz + T) || step.quote; c.lastMePz = mePz; c.lastT = T; }
  else if(opPz > c.lastOpPz){ c.line = campPickLine(r.behind, opPz + T) || step.quote; c.lastOpPz = opPz; c.lastT = T; }
  else if(r.ex && c.seeded && pg2NewEx(c, G.P[1], "exOp")){ c.line = pg2Pick(r.ex, T, step.quote); }
  else if(r.exMe && c.seeded && pg2NewEx(c, G.P[0], "exMe")){ c.line = pg2Pick(r.exMe, T, step.quote); }
  else if(r.closeMe && remMe>0 && remMe<=2 && c.closeMe!==remMe){ c.closeMe = remMe; c.line = pg2Pick(r.closeMe, T, step.quote); }
  else if(r.closeOp && remOp>0 && remOp<=2 && c.closeOp!==remOp){ c.closeOp = remOp; c.line = pg2Pick(r.closeOp, T, step.quote); }
  else if(T > c.lastT && T >= 3){
    if(opPz > mePz) c.line = campPickLine(r.behind, T) || step.quote;
    else if(G.P[1].act && G.P[1].act.dmg > 0) c.line = campPickLine(r.hit, T) || step.quote;
    c.lastT = T;
  }
  return `<div id="campBar" class="pg2-bar" style="border-color:${step.bg||grp.color||'var(--line)'}">
    <div style="display:flex;gap:10px;align-items:center;flex:1 1 220px;min-width:0">${campAvatarHtml(step,42)}<div style="min-width:0"><strong>${grp.icon} ${esc(step.title)}</strong> <small style="opacity:.7">(${esc(grp.name)})${c.wasDone?" · rewanż":""}</small><br><small style="opacity:.92" id="pg2Line">„${esc(c.line||step.quote)}”</small></div></div>
    <button type="button" class="btn pg2-btn" onclick="GP.camp=null;GP.G=null;GYM.tab='camp';renderGym()">← Mapa</button>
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
