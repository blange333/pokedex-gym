/* ---------- symulator ręki startowej (1000 rozdań, 100% lokalny JS) ---------- */
(function(){
  const RUNS = 1000;
  const HAND_SIZE = 7;
  const F_BASIC = 1, F_SUP = 2, F_SEARCH = 4, F_ENERGY = 8, F_STADIUM = 16, F_TOOL = 32;

  function ico(name){
    return typeof uiIcon === "function" ? uiIcon(name) : "";
  }

  function isSearchItem(c){
    if(!c || c.c !== "T" || c.sub !== "Item") return false;
    if(c._roles && (c._roles.includes("searchP") || c._roles.includes("searchE"))) return true;
    const S = c._S;
    return !!(S && (S.search || S.tutor || S.dig || S.esearch));
  }

  function flagsOf(c){
    if(!c) return 0;
    let f = 0;
    if(c.c === "P" && c.stage === "Basic") f |= F_BASIC;
    else if(c.c === "E") f |= F_ENERGY;
    else if(c.c === "T"){
      if(c.sub === "Supporter") f |= F_SUP;
      else if(c.sub === "Stadium") f |= F_STADIUM;
      else if(c.sub === "Tool") f |= F_TOOL;
      if(isSearchItem(c)) f |= F_SEARCH;
    }
    return f;
  }

  function expandDeck(d){
    const pids = [], masks = [];
    const counts = { P: 0, T: 0, E: 0, basic: 0, sup: 0, search: 0, stadium: 0, total: 0 };
    if(!d || !d.cards) return { pids, masks, counts };
    for(const [pid, rawQ] of Object.entries(d.cards)){
      const q = rawQ | 0;
      const p = typeof PRINTS !== "undefined" ? PRINTS[pid] : null;
      const c = p && typeof BYKEY !== "undefined" ? BYKEY[p.k] : null;
      if(!p || !c || q <= 0) continue;
      const fl = flagsOf(c);
      if(c.c === "P" || c.c === "T" || c.c === "E") counts[c.c] += q;
      if(fl & F_BASIC) counts.basic += q;
      if(fl & F_SUP) counts.sup += q;
      if(fl & F_SEARCH) counts.search += q;
      if(fl & F_STADIUM) counts.stadium += q;
      counts.total += q;
      for(let i = 0; i < q; i++){
        pids.push(pid);
        masks.push(fl);
      }
    }
    return { pids, masks, counts };
  }

  function runSim(masks, runs){
    const n = masks.length;
    const work = new Uint8Array(n);
    for(let i = 0; i < n; i++) work[i] = masks[i];
    let mulligans = 0, basicSup = 0, basicEnergy = 0, basicSum = 0;
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    for(let r = 0; r < runs; r++){
      let bCnt = 0, hasSupOrSearch = false, hasEnergy = false;
      for(let i = 0; i < HAND_SIZE; i++){
        const j = i + ((Math.random() * (n - i)) | 0);
        const f = work[j];
        work[j] = work[i];
        work[i] = f;
        if(f & F_BASIC) bCnt++;
        if(f & (F_SUP | F_SEARCH)) hasSupOrSearch = true;
        if(f & F_ENERGY) hasEnergy = true;
      }
      basicSum += bCnt;
      if(bCnt === 0) mulligans++;
      else {
        if(hasSupOrSearch) basicSup++;
        if(hasEnergy) basicEnergy++;
      }
    }
    const ms = Math.max(0.1, (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0);
    return {
      runs,
      ms,
      mullPct: (mulligans / runs) * 100,
      basicSupPct: (basicSup / runs) * 100,
      basicEnergyPct: (basicEnergy / runs) * 100,
      avgBasic: basicSum / runs
    };
  }

  function dealSample(pids){
    const arr = pids.slice();
    const n = arr.length;
    for(let i = 0; i < HAND_SIZE; i++){
      const j = i + ((Math.random() * (n - i)) | 0);
      const tmp = arr[j];
      arr[j] = arr[i];
      arr[i] = tmp;
    }
    return arr.slice(0, HAND_SIZE);
  }

  const fmtPct = v => v.toFixed(1).replace(".", ",") + "%";
  const fmtAvg = v => v.toFixed(2).replace(".", ",");
  const fmtMs = v => v < 10 ? v.toFixed(1).replace(".", ",") : Math.round(v).toString();

  function tagForCard(c){
    if(!c) return "";
    if(c.c === "P" && c.stage === "Basic") return '<span class="hs-tag hs-basic">Basic</span>';
    if(c.c === "E") return '<span class="hs-tag hs-energy">Energia</span>';
    if(c.c === "T"){
      if(c.sub === "Supporter") return '<span class="hs-tag hs-sup">Supporter</span>';
      if(isSearchItem(c)) return '<span class="hs-tag hs-search">Szukanie</span>';
      if(c.sub === "Stadium") return '<span class="hs-tag hs-stad">Stadion</span>';
      if(c.sub === "Tool") return '<span class="hs-tag hs-tool">Tool</span>';
      return '<span class="hs-tag">Item</span>';
    }
    return "";
  }

  function renderSampleHtml(hand){
    const hasBasic = hand.some(pid => {
      const p = PRINTS[pid], c = p && BYKEY[p.k];
      return c && c.c === "P" && c.stage === "Basic";
    });
    const cards = hand.map(pid => {
      const p = PRINTS[pid], c = BYKEY[p.k], st = bg(p, "l");
      return `<div class="hs-card${c.c === "P" && c.stage === "Basic" ? " is-basic" : ""}">
        <div class="hs-pic" style="${st}" role="img" aria-label="${esc(c.n)}">${st ? "" : `<span>${esc(c.n)}</span>`}</div>
        <div class="hs-cnm" title="${esc(c.n)}">${esc(c.n)}</div>
        ${tagForCard(c)}
      </div>`;
    }).join("");
    return `<div class="hs-sample-head">
      <b>Przykładowa ręka (7 kart)</b>
      <span class="hs-verdict ${hasBasic ? "ok" : "bad"}">${hasBasic ? "✓ OK (jest Basic)" : "✗ Mulligan (brak Basic)"}</span>
    </div>
    <div class="hs-hand">${cards}</div>`;
  }

  let curDeckData = null;

  function renderStatsHtml(counts, sim){
    const tot = Math.max(1, counts.total);
    const pPct = (counts.P / tot) * 100;
    const tPct = (counts.T / tot) * 100;
    const ePct = (counts.E / tot) * 100;
    return `<div class="hs-kpis">
      <div class="hs-kpi${sim.mullPct >= 20 ? " warn" : sim.mullPct <= 10 ? " good" : ""}">
        <span class="hs-lbl">Mulligan (0 Basic)</span>
        <b>${fmtPct(sim.mullPct)}</b>
      </div>
      <div class="hs-kpi">
        <span class="hs-lbl">Basic + Supporter / szuk.</span>
        <b>${fmtPct(sim.basicSupPct)}</b>
      </div>
      <div class="hs-kpi">
        <span class="hs-lbl">Basic + Energia</span>
        <b>${fmtPct(sim.basicEnergyPct)}</b>
      </div>
      <div class="hs-kpi">
        <span class="hs-lbl">Śr. Basiców na ręce</span>
        <b>${fmtAvg(sim.avgBasic)}</b>
      </div>
    </div>
    <div class="hs-split-wrap">
      <div class="hs-split-head">
        <span>Rozbicie talii (${counts.total} kart${counts.total !== 60 ? " · niepełna" : ""})</span>
        <span class="hs-time">${sim.runs} rozdań w ${fmtMs(sim.ms)} ms</span>
      </div>
      <div class="hs-bar" role="img" aria-label="Pokémon ${counts.P}, Trener ${counts.T}, Energia ${counts.E}">
        <i class="hs-bp" style="width:${pPct.toFixed(2)}%"></i>
        <i class="hs-bt" style="width:${tPct.toFixed(2)}%"></i>
        <i class="hs-be" style="width:${ePct.toFixed(2)}%"></i>
      </div>
      <div class="hs-legend">
        <span><em class="hs-dot hs-bp"></em>Pokémon ${counts.P} <small>(${Math.round(pPct)}%, Basic: ${counts.basic})</small></span>
        <span><em class="hs-dot hs-bt"></em>Trener ${counts.T} <small>(${Math.round(tPct)}%, Sup.: ${counts.sup})</small></span>
        <span><em class="hs-dot hs-be"></em>Energia ${counts.E} <small>(${Math.round(ePct)}%)</small></span>
      </div>
    </div>`;
  }

  function showHandSim(){
    const box = $("#ioBox");
    if(!box) return;
    if(!DECK){
      box.innerHTML = `<button class="mclose" type="button" data-close>Zamknij ✕</button>
        <h2 id="ioTitle" class="hs-title">${ico("hand")}Symulator ręki startowej</h2>
        <p class="hs-note">Najpierw utwórz lub wybierz talię, aby przetestować rękę startową.</p>
        <div class="hs-actions"><button class="btn primary" type="button" data-close>Zamknij</button></div>`;
      openIo(true);
      box.querySelector("[data-close]").focus();
      return;
    }
    const data = expandDeck(DECK);
    curDeckData = data;
    if(data.counts.total < HAND_SIZE){
      box.innerHTML = `<button class="mclose" type="button" data-close>Zamknij ✕</button>
        <h2 id="ioTitle" class="hs-title">${ico("hand")}Symulator ręki: ${esc(DECK.name)}</h2>
        <p class="hs-note">Talia ma tylko <b>${data.counts.total}</b> ${plN(data.counts.total, "kartę", "karty", "kart")}. Dodaj jeszcze co najmniej <b>${HAND_SIZE - data.counts.total}</b>, aby wylosować 7-kartową rękę startową.</p>
        <div class="hs-actions"><button class="btn primary" type="button" data-close>Zamknij</button></div>`;
      openIo(true);
      box.querySelector("[data-close]").focus();
      return;
    }
    const sim = runSim(data.masks, RUNS);
    const sample = dealSample(data.pids);
    box.innerHTML = `<button class="mclose" type="button" data-close>Zamknij ✕</button>
      <div class="hs-wrap">
        <h2 id="ioTitle" class="hs-title">${ico("hand")}Symulator ręki: ${esc(DECK.name)}</h2>
        <div id="hsStats">${renderStatsHtml(data.counts, sim)}</div>
        <div class="hs-actions">
          <button class="btn primary" type="button" id="hsDeal">${ico("hand")}Losuj rękę</button>
          <button class="btn" type="button" id="hsRerun">Przelicz 1000×</button>
          <button class="btn" type="button" data-close>Zamknij</button>
        </div>
        <div id="hsSample" class="hs-sample">${renderSampleHtml(sample)}</div>
      </div>`;
    openIo(true);
    const dealBtn = $("#hsDeal"), rerunBtn = $("#hsRerun");
    if(dealBtn) dealBtn.onclick = () => {
      if(!curDeckData) return;
      const el = $("#hsSample");
      if(el) el.innerHTML = renderSampleHtml(dealSample(curDeckData.pids));
    };
    if(rerunBtn) rerunBtn.onclick = () => {
      if(!curDeckData) return;
      const el = $("#hsStats");
      if(el) el.innerHTML = renderStatsHtml(curDeckData.counts, runSim(curDeckData.masks, RUNS));
    };
    if(dealBtn) dealBtn.focus();
  }

  function injectButton(){
    const deckEl = document.getElementById("deck");
    if(!deckEl) return;
    const tools = deckEl.querySelector(".dtools");
    if(!tools || tools.querySelector("[data-handsim]")) return;
    const btn = document.createElement("button");
    btn.className = "btn hs-open-btn";
    btn.type = "button";
    btn.setAttribute("data-handsim", "");
    btn.title = "Symulator ręki startowej (1000 rozdań)";
    btn.innerHTML = `${ico("hand")}<span>Ręka startowa</span>`;
    const first = tools.querySelector("[data-hand]");
    if(first && first.nextSibling) tools.insertBefore(btn, first.nextSibling);
    else tools.appendChild(btn);
  }

  document.addEventListener("click", e => {
    const t = e.target && e.target.closest ? e.target.closest("[data-handsim]") : null;
    if(t){
      e.preventDefault();
      showHandSim();
    }
  });

  const deckEl = document.getElementById("deck");
  if(deckEl){
    injectButton();
    new MutationObserver(injectButton).observe(deckEl, { childList: true });
  }

  window.openHandSim = showHandSim;
})();
