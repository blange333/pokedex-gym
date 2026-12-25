/* ======================= Deck Lab: Szybki test A/B (2 warianty) ======================= */
/* Samodzielny moduł wstrzykujący panel #labAbPanel na górę #labMain bez ingerencji w 12-deck-lab.js. */
/* Korzysta z helperów z 12b-deck-lab-credibility.js (labCredibility, labDiffHtml, labSwapBiasWarn, labVerdict, labHasCollection, labOwnedQty). */
(function(){
  "use strict";

  const AB_BATCH_PAIRS = 4;
  const AB_BUDGETS = [
    { n: 20, label: "20 par (Szybko ~3 s)" },
    { n: 50, label: "50 par (Dokładnie)" },
    { n: 100, label: "100 par (Pewnie)" }
  ];
  const AB_META_LIMIT = 10;

  const S = {
    open: true,
    src: null,
    baseName: "",
    baseStar: null,
    baseAtk: null,
    baseKeys: {},
    bKeys: {},
    query: "",
    onlyOwned: false,
    oppMode: "meta", // "meta" | "holdout" | "meta36" | "one"
    oppOne: 0,
    budget: 20,
    run: null,
    lastSavedId: null,
    lastSavedSig: null
  };

  let ab36Cache = null;
  let ab36Loaded = false;
  let ab36Loading = false;
  let ab36Fallback = false;
  let ab36Promise = null;
  const abOppSideCache = new Map();

  let panelEl = null;
  let observer = null;
  let observedMain = null;
  let initDone = false;

  /* ---------- pomocnicze ---------- */
  function abEsc(v){
    return String(v == null ? "" : v).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function abNorm(v){
    if (typeof normQ === "function") return normQ(String(v || ""));
    return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");
  }

  function abFmtNum(num, digits){
    return Number(num || 0).toFixed(digits == null ? 1 : digits).replace(".", ",");
  }

  function abFmtPct(frac, digits){
    return abFmtNum((Number(frac) || 0) * 100, digits == null ? 1 : digits) + "%";
  }

  function abFmtPP(pp){
    const v = Number(pp) || 0;
    const sign = v > 0 ? "+" : (v < 0 ? "\u2212" : "");
    return sign + abFmtNum(Math.abs(v), 1) + " pp";
  }

  function abFmtP(p){
    const v = Number(p);
    if (!isFinite(v)) return "–";
    if (v < 0.001) return "p < 0,001";
    return "p = " + abFmtNum(v, v < 0.01 ? 4 : 3);
  }

  function abCard(k){
    return (typeof BYKEY !== "undefined" && BYKEY) ? (BYKEY[k] || null) : null;
  }

  function abCardName(k){
    const c = abCard(k);
    if (c && c.n) return c.n;
    return typeof labNm === "function" ? labNm(k) : String(k || "");
  }

  function abTotal(keys){
    let n = 0;
    for (const q of Object.values(keys || {})) n += Number(q) || 0;
    return n;
  }

  function abSig(keys){
    return Object.keys(keys || {})
      .filter(k => (Number(keys[k]) || 0) > 0)
      .sort()
      .map(k => k + ":" + keys[k])
      .join(",");
  }

  function abCleanKeys(keys){
    const out = {};
    for (const [k, qRaw] of Object.entries(keys || {})) {
      const q = Math.floor(Number(qRaw) || 0);
      if (q > 0 && abCard(k)) out[k] = q;
    }
    return out;
  }

  function abHasCol(){
    return typeof labHasCollection === "function" && !!labHasCollection();
  }

  function abOwned(k){
    return (typeof labOwnedQty === "function") ? (Number(labOwnedQty(k)) || 0) : 0;
  }

  function abToast(msg){
    if (typeof toast === "function") toast(msg);
  }

  function abNameCount(keys, name){
    let total = 0;
    for (const [k, q] of Object.entries(keys || {})) {
      const c = abCard(k);
      if (c && c.n === name) total += Number(q) || 0;
    }
    return total;
  }

  function abCheckLegal(keys){
    const clean = abCleanKeys(keys);
    const total = abTotal(clean);
    const issues = [];
    if (total !== 60) issues.push(`liczba kart: ${total}/60`);

    const byName = {};
    let ace = 0;
    let basics = 0;
    for (const [k, q] of Object.entries(clean)) {
      const c = abCard(k);
      if (!c) { issues.push(`nieznana karta: ${k}`); continue; }
      if (!c.basicE) {
        byName[c.n] = (byName[c.n] || 0) + q;
        if (byName[c.n] > 4) issues.push(`za dużo kopii ${c.n} (${byName[c.n]}/4)`);
      }
      if (c.ace) ace += q;
      if (c.c === "P" && c.stage === "Basic") basics += q;
    }
    if (ace > 1) issues.push(`za dużo kart ACE SPEC (${ace}/1)`);
    if (basics < 1) issues.push("brak Pokémona Basic");

    let legal = issues.length === 0;
    if (typeof labLegal === "function" && typeof LAB !== "undefined" && LAB) {
      const savedLocks = LAB.locks;
      try {
        LAB.locks = {};
        legal = !!labLegal(clean) && issues.length === 0;
      } finally {
        LAB.locks = savedLocks;
      }
    }
    return { legal, total, issues };
  }

  function abDiffCount(baseKeys, bKeys){
    const all = new Set([...Object.keys(baseKeys || {}), ...Object.keys(bKeys || {})]);
    let rem = 0, add = 0;
    for (const k of all) {
      const d = (Number(bKeys[k]) || 0) - (Number(baseKeys[k]) || 0);
      if (d < 0) rem += -d;
      else if (d > 0) add += d;
    }
    return { rem, add, total: rem + add };
  }

  function abCred(keys){
    if (typeof labCredibility === "function") return labCredibility(keys);
    return { total: abTotal(keys), full: abTotal(keys), partial: 0, raw: 0, pct: 100, grade: "high", issues: [] };
  }

  function abBias(baseKeys, bKeys){
    if (typeof labSwapBiasWarn === "function") return labSwapBiasWarn(baseKeys, bKeys);
    return { bias: false, removedWeak: [], addedFull: [], message: "" };
  }

  function abDiffMarkup(baseKeys, bKeys){
    if (typeof labDiffHtml === "function") return labDiffHtml(baseKeys, bKeys);
    return `<div class="lab-diff"></div>`;
  }

  function abVerdictObj(D, se){
    if (typeof labVerdict === "function") return labVerdict(D, se, 1);
    const ci95 = 1.96 * (Number(se) || 0);
    return {
      pp: +((Number(D) || 0) * 100).toFixed(1),
      ci95pp: +(ci95 * 100).toFixed(1),
      z: 0,
      p: 1,
      pAdj: 1,
      level: "noise",
      label: "W granicach szumu"
    };
  }

  /* ---------- wybór talii i rywali ---------- */
  function abMyDecks(){
    if (typeof DECKS === "undefined" || !DECKS) return [];
    return Object.values(DECKS).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  }

  function abTDecks(){
    return (typeof TDECKS !== "undefined" && Array.isArray(TDECKS)) ? TDECKS : [];
  }

  function abMetaIndices(){
    const tds = abTDecks();
    const list = tds.map((d, i) => ({ i, w: parseInt(d && d.lists, 10) || 1 }));
    list.sort((a, b) => b.w - a.w || a.i - b.i);
    return list.slice(0, AB_META_LIMIT).map(x => x.i).sort((a, b) => a - b);
  }

  function abTop10Sets(){
    const tds = abTDecks();
    const ids = new Set();
    const names = new Set();
    for (const d of tds) {
      if (!d) continue;
      if (d.id) ids.add(String(d.id).trim().toLowerCase());
      if (d.name) names.add(String(d.name).trim().toLowerCase());
    }
    return { ids, names };
  }

  function abHoldoutDecks(pool){
    const { ids, names } = abTop10Sets();
    return (pool || []).filter(d => {
      if (!d) return false;
      const did = d.id ? String(d.id).trim().toLowerCase() : "";
      const dnm = d.name ? String(d.name).trim().toLowerCase() : "";
      if (did && ids.has(did)) return false;
      if (dnm && names.has(dnm)) return false;
      return true;
    });
  }

  function abLoad36(){
    if (ab36Loaded && ab36Cache) return Promise.resolve(ab36Cache);
    if (ab36Promise) return ab36Promise;
    ab36Loading = true;
    const finishFallback = () => {
      ab36Cache = abTDecks().slice();
      ab36Fallback = true;
      ab36Loaded = true;
      ab36Loading = false;
      ab36Promise = null;
      return ab36Cache;
    };
    if (typeof fetch !== "function") {
      return Promise.resolve(finishFallback());
    }
    ab36Promise = fetch("data/talie-36-limitless.json")
      .then(r => (r && r.ok) ? r.json() : null)
      .then(j => {
        const arr = Array.isArray(j) ? j : (j && Array.isArray(j.decks) ? j.decks : null);
        const valid = arr ? arr.filter(d => d && Array.isArray(d.list) && d.list.length > 0) : [];
        if (!valid.length) return finishFallback();
        ab36Cache = valid;
        ab36Fallback = false;
        ab36Loaded = true;
        ab36Loading = false;
        ab36Promise = null;
        return ab36Cache;
      })
      .catch(() => finishFallback());
    return ab36Promise;
  }

  function abSelectedOpps(){
    const tds = abTDecks();
    if (S.oppMode === "one") {
      if (!tds.length) return [];
      const idx = Math.max(0, Math.min(tds.length - 1, Number(S.oppOne) || 0));
      return [{ idx, name: tds[idx].name || ("Talia #" + (idx + 1)), deck: tds[idx], tdIdx: idx, rawW: 1, w: 1 }];
    }
    if (S.oppMode === "holdout" || S.oppMode === "meta36") {
      const pool = (ab36Cache && ab36Cache.length) ? ab36Cache : tds;
      const picked = (S.oppMode === "holdout" && !ab36Fallback) ? abHoldoutDecks(pool) : pool;
      const finalList = picked.length ? picked : tds;
      if (!finalList.length) return [];
      const raw = finalList.map((d, idx) => ({
        idx,
        name: d.name || ("Talia #" + (idx + 1)),
        deck: d,
        tdIdx: ab36Fallback ? idx : null,
        rawW: Math.max(1, parseInt(d.lists, 10) || 1),
        w: 0
      }));
      const tot = raw.reduce((s, o) => s + o.rawW, 0) || 1;
      for (const o of raw) o.w = o.rawW / tot;
      return raw;
    }
    if (!tds.length) return [];
    const idxs = abMetaIndices();
    const raw = idxs.map(idx => ({
      idx,
      name: tds[idx].name || ("Talia #" + (idx + 1)),
      deck: tds[idx],
      tdIdx: idx,
      rawW: Math.max(1, parseInt(tds[idx].lists, 10) || 1),
      w: 0
    }));
    const tot = raw.reduce((s, o) => s + o.rawW, 0) || 1;
    for (const o of raw) o.w = o.rawW / tot;
    return raw;
  }

  function abOppSide(deckObj, tdIdx, fallbackIdx){
    if (tdIdx != null && typeof labSide === "function") return labSide({ td: tdIdx });
    if (tdIdx != null && typeof tdDeck === "function" && typeof duelSide === "function") return duelSide(tdDeck(tdIdx));
    if (!deckObj) return null;
    const cacheKey = (deckObj.id || deckObj.name || ("idx-" + (fallbackIdx || 0)));
    if (abOppSideCache.has(cacheKey)) return abOppSideCache.get(cacheKey);
    const cards = {};
    if (Array.isArray(deckObj.list) && typeof findPid === "function") {
      for (const [q, name, code, num] of deckObj.list) {
        const pid = findPid(name, code, num);
        if (pid) cards[pid] = (cards[pid] || 0) + q;
      }
    }
    const st = deckObj._star || (deckObj._star = (typeof tdStar === "function" ? tdStar(deckObj) : null) || {});
    const d = {
      id: "td36-" + (deckObj.id || fallbackIdx || 0),
      name: deckObj.name || "Rywal",
      cards,
      star: st.c ? st.c.k : undefined,
      meta: deckObj.id
    };
    const side = duelSide(d);
    if (abOppSideCache.size > 80) abOppSideCache.clear();
    abOppSideCache.set(cacheKey, side);
    return side;
  }

  function abLoadBaseDeck(src){
    if (typeof labSrcDeck !== "function" || typeof labToKeys !== "function") return false;
    const d = labSrcDeck(src);
    if (!d || !d.cards) return false;
    S.src = src;
    S.baseName = d.name || "Talia";
    S.baseAtk = d.atk || null;
    S.baseStar = d.star || null;
    if (!S.baseStar && typeof withDeck === "function" && typeof deckInfo === "function") {
      try { S.baseStar = withDeck(d, () => { const s = deckInfo().star; return s ? s.k : null; }); } catch (e) {}
    }
    S.baseKeys = abCleanKeys(labToKeys(d.cards));
    S.bKeys = Object.assign({}, S.baseKeys);
    S.lastSavedId = null;
    S.lastSavedSig = null;
    return true;
  }

  function abEnsureDefaultSrc(){
    if (S.src && typeof labSrcDeck === "function" && labSrcDeck(S.src)) return;
    if (typeof LAB !== "undefined" && LAB && LAB.src && abLoadBaseDeck(LAB.src)) return;
    const my = abMyDecks();
    if (my.length && abLoadBaseDeck("my:" + my[0].id)) return;
    const tds = abTDecks();
    if (tds.length) abLoadBaseDeck("td0");
  }

  /* ---------- silnik parowanego testu A/B ---------- */
  function abBuildSide(keys, label){
    const pids = labToPids(abCleanKeys(keys));
    const d = { id: "lab-ab", name: label, cards: pids };
    if (S.baseStar) d.star = S.baseStar;
    if (S.baseAtk) d.atk = S.baseAtk;
    if (!d.star && typeof withDeck === "function" && typeof deckInfo === "function") {
      try { d.star = withDeck(d, () => { const s = deckInfo().star; return s ? s.k : null; }); } catch (e) {}
    }
    return duelSide(d);
  }

  function abExtractCardsFromGame(G, out){
    if (!out || !G || !G.P || !G.P[0]) return;
    const p0 = G.P[0];
    const keyOf = c => (c && (c.k || c.n)) ? (c.k || c.n) : null;
    const endHand = [];
    for (const c of (p0.hand || [])) { const k = keyOf(c); if (k) endHand.push(k); }
    const played = [];
    for (const c of (p0.discard || [])) { const k = keyOf(c); if (k) played.push(k); }
    const pushFighter = f => {
      if (!f) return;
      const fk = keyOf(f.c); if (fk) played.push(fk);
      if (f.tool) { const tk = keyOf(f.tool); if (tk) played.push(tk); }
      for (const a of (f.att || [])) { const ak = keyOf(a); if (ak) played.push(ak); }
    };
    pushFighter(p0.act);
    for (const f of (p0.bench || [])) pushFighter(f);
    out.endHand = endHand;
    out.played = played;
  }

  function abPlayGame(sideP, sideOpp, seed, forceFirst, out){
    if (typeof makeGame === "function" && (forceFirst === 0 || forceFirst === 1)) {
      const G = makeGame(sideP, sideOpp, seed, null, { first: forceFirst });
      if (G.over) {
        abExtractCardsFromGame(G, out);
        return G.over;
      }
      for (const p of G.P) G.setupSide(p);
      G.finishSetup();
      while (!G.over) {
        G.startTurn();
        if (G.over) break;
        G.botTurn();
        G.endTurn();
      }
      abExtractCardsFromGame(G, out);
      return G.over;
    }
    return duelGame(sideP, sideOpp, seed);
  }

  function abScore(g){
    if (!g) return 0.5;
    return g.w === 0 ? 1 : (g.w < 0 ? 0.5 : 0);
  }

  function abComputeStats(run){
    const opps = run.opps;
    let D = 0, V = 0, wSum = 0;
    let winA = 0, winB = 0;
    let a0 = 0, b0 = 0, d0 = 0, w0 = 0, n0 = 0;
    let a1 = 0, b1 = 0, d1 = 0, w1 = 0, n1 = 0;
    const rows = [];

    for (let oi = 0; oi < opps.length; oi++) {
      const o = opps[oi];
      const st = run.stats[oi];
      const n = st.n;
      if (!n) continue;
      const mA = st.sumA / n;
      const mB = st.sumB / n;
      const mD = st.sumD / n;
      const varD = Math.max(0, st.sumD2 / n - mD * mD) / Math.max(1, n - 1);

      D += o.w * mD;
      V += o.w * o.w * varD;
      wSum += o.w;
      winA += o.w * mA;
      winB += o.w * mB;

      if (st.n0 > 0) {
        a0 += o.w * (st.a0 / st.n0);
        b0 += o.w * (st.b0 / st.n0);
        d0 += o.w * ((st.b0 - st.a0) / st.n0);
        w0 += o.w;
        n0 += st.n0;
      }
      if (st.n1 > 0) {
        a1 += o.w * (st.a1 / st.n1);
        b1 += o.w * (st.b1 / st.n1);
        d1 += o.w * ((st.b1 - st.a1) / st.n1);
        w1 += o.w;
        n1 += st.n1;
      }

      rows.push({
        idx: o.idx,
        name: o.name,
        w: o.w,
        n,
        winA: mA,
        winB: mB,
        deltaPP: mD * 100
      });
    }

    if (wSum > 0 && Math.abs(wSum - 1) > 1e-6) {
      D /= wSum;
      V /= wSum * wSum;
      winA /= wSum;
      winB /= wSum;
    }

    const se = Math.sqrt(Math.max(0, V));
    const verdict = abVerdictObj(D, se);
    rows.sort((x, y) => y.deltaPP - x.deltaPP || y.w - x.w || x.name.localeCompare(y.name));

    return {
      donePairs: run.donePairs,
      totalPairs: run.totalPairs,
      aborted: !!run.aborted,
      elapsedMs: Math.max(0, Math.round(performance.now() - run.t0)),
      winA,
      winB,
      D,
      se,
      verdict,
      first0: {
        n: n0,
        winA: w0 > 0 ? a0 / w0 : 0,
        winB: w0 > 0 ? b0 / w0 : 0,
        deltaPP: w0 > 0 ? (d0 / w0) * 100 : 0
      },
      first1: {
        n: n1,
        winA: w1 > 0 ? a1 / w1 : 0,
        winB: w1 > 0 ? b1 / w1 : 0,
        deltaPP: w1 > 0 ? (d1 / w1) * 100 : 0
      },
      rows,
      oppMode: run.oppMode,
      oppFallback: !!run.oppFallback,
      handSim: (typeof labHandCompare === "function") ? labHandCompare(run.baseKeys, run.bKeys, 1000) : null,
      deadCards: (typeof labDeadCardStats === "function") ? labDeadCardStats(run.deadRecsB || []) : null
    };
  }

  function abStartRun(){
    if (S.run && !S.run.done) return;
    if (typeof READY !== "undefined" && !READY) { abToast("Poczekaj, aż wczytają się karty."); return; }
    const leg = abCheckLegal(S.bKeys);
    if (!leg.legal) {
      abToast("Wariant B jest nielegalny: " + leg.issues.join(", ") + ".");
      return;
    }
    if ((S.oppMode === "holdout" || S.oppMode === "meta36") && !ab36Loaded) {
      abLoad36().then(() => {
        abRender();
        if (!S.run || S.run.done) abStartRun();
      });
      return;
    }
    const opps = abSelectedOpps();
    if (!opps.length) {
      abToast("Brak dostępnych talii rywali.");
      return;
    }
    const nPerOpp = Number(S.budget) || 20;
    let sideA, sideB, oppSides;
    try {
      sideA = abBuildSide(S.baseKeys, S.baseName + " (A)");
      sideB = abBuildSide(S.bKeys, S.baseName + " (B)");
      oppSides = opps.map(o => abOppSide(o.deck, o.tdIdx, o.idx));
    } catch (e) {
      console.error(e);
      abToast("Nie udało się przygotować talii do symulacji.");
      return;
    }

    const run = {
      done: false,
      aborted: false,
      timer: null,
      t0: performance.now(),
      opps,
      oppMode: S.oppMode,
      oppFallback: (S.oppMode === "holdout" || S.oppMode === "meta36") && ab36Fallback,
      nPerOpp,
      totalPairs: opps.length * nPerOpp,
      donePairs: 0,
      oi: 0,
      j: 0,
      sideA,
      sideB,
      oppSides,
      baseKeys: Object.assign({}, S.baseKeys),
      bKeys: Object.assign({}, S.bKeys),
      baseName: S.baseName,
      deadRecsB: [],
      stats: opps.map(() => ({ n: 0, sumA: 0, sumB: 0, sumD: 0, sumD2: 0, n0: 0, a0: 0, b0: 0, n1: 0, a1: 0, b1: 0 })),
      result: null
    };
    S.run = run;
    abRender();

    const step = () => {
      if (run.aborted) {
        run.done = true;
        run.result = abComputeStats(run);
        abRender();
        return;
      }
      let doneBatch = 0;
      while (doneBatch < AB_BATCH_PAIRS && run.oi < run.opps.length) {
        const o = run.opps[run.oi];
        const j = run.j;
        const seed = (typeof labSeed === "function") ? labSeed(o.idx, j) : (7001 + j * 7919 + o.idx * 104729);
        const forceFirst = j % 2;
        const oppSide = run.oppSides[run.oi];

        const gA = abPlayGame(run.sideA, oppSide, seed, forceFirst);
        const gInfoB = {};
        const gB = abPlayGame(run.sideB, oppSide, seed, forceFirst, gInfoB);
        const sA = abScore(gA);
        const sB = abScore(gB);
        if (Array.isArray(gInfoB.endHand)) {
          run.deadRecsB.push({ win: sB === 1, endHand: gInfoB.endHand, played: gInfoB.played || [] });
        }
        const d = sB - sA;
        const st = run.stats[run.oi];
        st.n++;
        st.sumA += sA;
        st.sumB += sB;
        st.sumD += d;
        st.sumD2 += d * d;

        if (gA && gA.first === 0) { st.n0++; st.a0 += sA; }
        else if (gA && gA.first === 1) { st.n1++; st.a1 += sA; }
        if (gB && gB.first === 0) st.b0 += sB;
        else if (gB && gB.first === 1) st.b1 += sB;

        run.donePairs++;
        doneBatch++;
        run.j++;
        if (run.j >= run.nPerOpp) {
          run.j = 0;
          run.oi++;
        }
      }

      if (run.oi >= run.opps.length) {
        run.done = true;
        run.result = abComputeStats(run);
        abRender();
        return;
      }
      abUpdateProgress();
      run.timer = setTimeout(step, 0);
    };

    run.timer = setTimeout(step, 0);
  }

  function abAbortRun(){
    if (S.run && !S.run.done) {
      S.run.aborted = true;
      if (S.run.timer) { clearTimeout(S.run.timer); S.run.timer = null; }
      S.run.done = true;
      S.run.result = abComputeStats(S.run);
      abRender();
      abToast("Przerwano test A/B – pokazano wyniki częściowe.");
    }
  }

  /* ---------- zapisywanie wariantu B i skok do Gym ---------- */
  function abSaveVariantB(silent){
    const keys = abCleanKeys(S.bKeys);
    const sig = abSig(keys);
    if (S.lastSavedId && S.lastSavedSig === sig && typeof DECKS !== "undefined" && DECKS[S.lastSavedId]) {
      return S.lastSavedId;
    }
    const leg = abCheckLegal(keys);
    if (!leg.legal) {
      abToast("Nie można zapisać nielegalnej talii: " + leg.issues.join(", ") + ".");
      return null;
    }
    const id = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const d = {
      id,
      name: ((S.baseName || "Talia") + " (B)").slice(0, 60),
      cards: labToPids(keys),
      updated: Date.now()
    };
    if (S.baseStar) d.star = S.baseStar;
    if (S.baseAtk) d.atk = S.baseAtk;
    try {
      const diff = abDiffCount(S.baseKeys, keys);
      if (typeof logD === "function") {
        logD(d, `Utworzono w Szybkim teście A/B (podmian: ${diff.rem} → ${diff.add})`);
      }
    } catch (e) {}

    DECKS[id] = d;
    if (typeof persist === "function") persist(d);
    S.lastSavedId = id;
    S.lastSavedSig = sig;
    if (!silent) abToast(`Zapisano wariant B jako „${d.name}” w Moich taliach.`);
    abRefreshSrcSelect();
    return id;
  }

  function abTryInGym(){
    const id = abSaveVariantB(true);
    if (!id) return;
    if (typeof GP !== "undefined" && GP) GP.me = "my:" + id;
    if (typeof GYM !== "undefined" && GYM) GYM.me = "my:" + id;
    abToast("Wariant B zapisany i ustawiony w Gym.");
    location.hash = "#gym";
  }

  /* ---------- modyfikacja wariantu B ---------- */
  function abChangeQty(key, delta){
    if (S.run && !S.run.done) return;
    const c = abCard(key);
    if (!c) return;
    const cur = Number(S.bKeys[key]) || 0;
    const next = cur + delta;
    if (next < 0) return;
    if (delta > 0) {
      if (!c.basicE) {
        const sameName = abNameCount(S.bKeys, c.n);
        if (sameName + delta > 4) {
          abToast(`Limit 4 kopii dla „${c.n}”.`);
          return;
        }
      }
      if (abTotal(S.bKeys) + delta > 70) return;
    }
    if (next === 0) delete S.bKeys[key];
    else S.bKeys[key] = next;
    S.lastSavedId = null;
    S.lastSavedSig = null;
    abUpdateDeckPanels();
  }

  /* ---------- renderowanie ---------- */
  function abCredBoxHtml(baseKeys, bKeys){
    const cA = abCred(baseKeys);
    const cB = abCred(bKeys);
    const warn = abBias(baseKeys, bKeys);
    const gradeLabel = g => g === "high" ? "wysoka" : (g === "mid" ? "średnia" : "niska");
    const row = (lbl, c) =>
      `<div class="lab-cred-row"><strong>${lbl}:</strong> ` +
      `<span class="lab-cred-pct lab-cred-${abEsc(c.grade)}">${c.pct}% pełna obsługa (${gradeLabel(c.grade)})</span>` +
      `<span class="lab-ab-muted">pełne: ${c.full}, częściowe: ${c.partial}, surowe: ${c.raw}</span></div>`;

    const allIssues = [];
    const seen = new Set();
    for (const it of [...(cA.issues || []), ...(cB.issues || [])]) {
      if (seen.has(it.k)) continue;
      seen.add(it.k);
      allIssues.push(it);
    }
    const issuesHtml = allIssues.length
      ? `<details class="lab-cred-issues"><summary>Karty z niepełną obsługą (${allIssues.length})</summary>` +
        `<ul>${allIssues.slice(0, 12).map(it => `<li>${abEsc(it.name)} <small>(${it.status === "raw" ? "nieobsługiwana" : "częściowa"})</small></li>`).join("")}</ul></details>`
      : "";

    const warnHtml = warn && warn.bias
      ? `<div class="lab-cred-warn" role="alert">${abEsc(warn.message)}</div>`
      : "";

    return `<div class="lab-cred-box">${row("Wariant A", cA)}${row("Wariant B", cB)}${issuesHtml}${warnHtml}</div>`;
  }

  function abSummaryHtml(){
    const leg = abCheckLegal(S.bKeys);
    const diff = abDiffCount(S.baseKeys, S.bKeys);
    const legCls = leg.legal ? "is-ok" : "is-bad";
    const legText = leg.legal
      ? `${leg.total}/60 kart · legalna ✓`
      : `${leg.total}/60 kart · ${abEsc(leg.issues.join("; "))}`;
    const diffInner = diff.total > 0
      ? abDiffMarkup(S.baseKeys, S.bKeys)
      : `<div class="lab-diff"><span class="lab-ab-muted">Brak podmian (wariant B jest identyczny z A).</span></div>`;

    return `
      <div class="lab-ab-status ${legCls}">${legText}</div>
      <div class="lab-ab-subhead">Podmiany A → B <small>(−${diff.rem} / +${diff.add})</small></div>
      ${diffInner}
      ${abCredBoxHtml(S.baseKeys, S.bKeys)}
    `;
  }

  /* miniatura karty w wierszach list */
  function abPic(c){
    let st = "";
    try { st = typeof gpPic === "function" ? gpPic(c) : ""; } catch (e) {}
    return `<i class="lab-ab-pic" aria-hidden="true" style="${st}"></i>`;
  }

  function abDeckListHtml(){
    const busy = !!(S.run && !S.run.done);
    const dis = busy ? " disabled" : "";
    const keys = new Set([...Object.keys(S.baseKeys), ...Object.keys(S.bKeys)]);
    const ord = { P: 0, T: 1, E: 2 };
    const items = [...keys]
      .map(k => ({ k, q: Number(S.bKeys[k]) || 0, qA: Number(S.baseKeys[k]) || 0, c: abCard(k) }))
      .filter(x => x.c && (x.q > 0 || x.qA > 0))
      .sort((a, b) => (ord[a.c.c] - ord[b.c.c]) || (b.q - a.q) || a.c.n.localeCompare(b.c.n));

    if (!items.length) return `<p class="hint">Brak kart w wybranej talii.</p>`;
    const GRP = { P: "Pokémony", T: "Trenerzy", E: "Energia" };
    let grp = "";
    return `<div class="lab-ab-list">${items.map(it => {
      const nowa = it.c.c !== grp;
      grp = it.c.c;
      const ile = nowa ? items.reduce((n, x) => n + (x.c.c === grp ? x.q : 0), 0) : 0;
      const hd = nowa ? `<div class="lab-ab-grp">${GRP[grp] || "Inne"} <b>${ile}</b></div>` : "";
      const diff = it.q - it.qA;
      const dCls = diff > 0 ? " is-add" : (diff < 0 ? " is-rem" : "");
      const dTag = diff > 0 ? ` <small class="lab-ab-dtag">+${diff}</small>` : (diff < 0 ? ` <small class="lab-ab-dtag">\u2212${-diff}</small>` : "");
      return `${hd}<div class="lab-ab-item${dCls}">
        ${abPic(it.c)}
        <span class="lab-ab-item-name">${abEsc(it.c.n)}${dTag}</span>
        <span class="lab-ab-qty">
          <button type="button" class="lab-ab-step" data-abdec="${abEsc(it.k)}" aria-label="Odejmij ${abEsc(it.c.n)}"${dis || it.q <= 0 ? " disabled" : ""}>\u2212</button>
          <span class="lab-ab-qnum">${it.q}</span>
          <button type="button" class="lab-ab-step" data-abinc="${abEsc(it.k)}" aria-label="Dodaj ${abEsc(it.c.n)}"${dis}>+</button>
        </span>
      </div>`;
    }).join("")}</div>`;
  }

  function abSearchResHtml(){
    const q = abNorm(S.query.trim());
    if (q.length < 2) return `<p class="hint">Wpisz co najmniej 2 litery nazwy karty.</p>`;
    if (typeof CARDS === "undefined" || !Array.isArray(CARDS)) return `<p class="hint">Karty jeszcze się wczytują…</p>`;

    const hasCol = abHasCol();
    const onlyCol = hasCol && S.onlyOwned;
    const busy = !!(S.run && !S.run.done);
    const dis = busy ? " disabled" : "";

    const matches = [];
    for (const c of CARDS) {
      if (!c || !c.k) continue;
      if (onlyCol && abOwned(c.k) <= 0) continue;
      const plName = (typeof PL !== "undefined" && PL && PL["@" + c.n]) ? PL["@" + c.n] : "";
      if (abNorm(c.n).includes(q) || (plName && abNorm(plName).includes(q))) {
        matches.push(c);
      }
    }
    const staple = (typeof STAPLE !== "undefined" && STAPLE) ? STAPLE : {};
    matches.sort((a, b) =>
      ((staple[b.n] || 0) - (staple[a.n] || 0)) ||
      ((Number(S.bKeys[b.k]) || 0) - (Number(S.bKeys[a.k]) || 0)) ||
      a.n.localeCompare(b.n)
    );

    const top = matches.slice(0, 10);
    if (!top.length) {
      return `<p class="hint">${onlyCol ? "Brak pasujących kart w Twojej kolekcji." : "Brak pasujących kart."}</p>`;
    }

    return `<div class="lab-ab-res">${top.map(c => {
      const cur = Number(S.bKeys[c.k]) || 0;
      const own = hasCol ? abOwned(c.k) : 0;
      const meta = [c.c === "P" ? (c.stage || "Pokémon") : (c.sub || c.c)];
      if (cur) meta.push(`w talii: ${cur}`);
      if (hasCol) meta.push(`mam: ${own >= 99 ? "∞" : own}`);
      return `<div class="lab-ab-rrow">
        ${abPic(c)}
        <span class="lab-ab-rname">${abEsc(c.n)}<small>${abEsc(meta.join(" · "))}</small></span>
        <button type="button" class="btn lab-ab-addbtn" data-abinc="${abEsc(c.k)}"${dis} aria-label="Dodaj ${abEsc(c.n)}">+ Dodaj</button>
      </div>`;
    }).join("")}</div>`;
  }

  function abProgressHtml(){
    const run = S.run;
    if (!run || run.done) return "";
    const pct = run.totalPairs > 0 ? Math.min(100, (run.donePairs / run.totalPairs) * 100) : 0;
    const curOpp = run.opps[run.oi] ? run.opps[run.oi].name : "…";
    return `<div id="labAbProgress" class="lab-ab-progress">
      <div class="lab-ab-prog-head">
        <span>Symuluję: <strong>${abEsc(curOpp)}</strong> · ${run.donePairs}/${run.totalPairs} par (${Math.round(pct)}%)</span>
        <button type="button" class="btn" data-ababort>Przerwij</button>
      </div>
      <div class="lab-ab-bar"><div class="lab-ab-bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
    </div>`;
  }

  function abUpdateProgress(){
    const box = panelEl && panelEl.querySelector("#labAbProgress");
    if (!box || !S.run) return;
    const run = S.run;
    const pct = run.totalPairs > 0 ? Math.min(100, (run.donePairs / run.totalPairs) * 100) : 0;
    const curOpp = run.opps[run.oi] ? run.opps[run.oi].name : "…";
    const span = box.querySelector(".lab-ab-prog-head span");
    if (span) span.innerHTML = `Symuluję: <strong>${abEsc(curOpp)}</strong> · ${run.donePairs}/${run.totalPairs} par (${Math.round(pct)}%)`;
    const fill = box.querySelector(".lab-ab-bar-fill");
    if (fill) fill.style.width = pct.toFixed(1) + "%";
  }

  function abHandSimHtml(hs){
    if (!hs || !hs.a || !hs.b || !hs.delta) return "";
    const row = (label, aVal, bVal, dVal, unit, digits, lowerIsBetter) => {
      const aTxt = abFmtNum(aVal, digits) + unit;
      const bTxt = abFmtNum(bVal, digits) + unit;
      const sign = dVal > 0 ? "+" : (dVal < 0 ? "\u2212" : "");
      const dUnit = unit === "%" ? " pp" : unit;
      const dTxt = sign + abFmtNum(Math.abs(dVal), digits) + dUnit;
      const good = lowerIsBetter ? dVal < -0.05 : dVal > 0.05;
      const bad = lowerIsBetter ? dVal > 0.05 : dVal < -0.05;
      const cls = good ? "is-pos" : (bad ? "is-neg" : "");
      return `<tr>
        <td>${label}</td>
        <td>${aTxt} \u2192 <strong>${bTxt}</strong></td>
        <td class="${cls}">${dTxt}</td>
      </tr>`;
    };
    return `
      <div class="lab-ab-card lab-ab-handsim">
        <div class="lab-ab-subhead">Sp\u00f3jno\u015b\u0107 r\u0119ki startowej (${hs.runs || 1000} rozda\u0144)</div>
        <div class="lab-ab-table-wrap">
          <table class="lab-ab-table">
            <thead>
              <tr><th>Metryka</th><th>A \u2192 B</th><th>\u0394</th></tr>
            </thead>
            <tbody>
              ${row("Mulligany", hs.a.mulliganPct, hs.b.mulliganPct, hs.delta.mulliganPct, "%", 1, true)}
              ${row("Basic + Supporter / szuk.", hs.a.basicSupPct, hs.b.basicSupPct, hs.delta.basicSupPct, "%", 1, false)}
              ${row("Basic + Energia", hs.a.basicEnePct, hs.b.basicEnePct, hs.delta.basicEnePct, "%", 1, false)}
              ${row("\u015ar. Basic\u00f3w na r\u0119ce", hs.a.avgBasics, hs.b.avgBasics, hs.delta.avgBasics, "", 2, false)}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  function abDeadCardsHtml(dead){
    if (!dead || !dead.totalGames) return "";
    const top = Array.isArray(dead.topDead) ? dead.topDead : [];
    if (!top.length) {
      return `
        <div class="lab-ab-card lab-ab-dead">
          <div class="lab-ab-subhead">Analiza kart (najcz\u0119\u015bciej martwe na r\u0119ce)</div>
          <p class="hint">Za ma\u0142o partii, aby wskaza\u0107 martwe karty (wymagane min. 4 partie z kart\u0105).</p>
        </div>`;
    }
    const rowsHtml = top.map(it => {
      const c = abCard(it.k);
      const pid = c && Array.isArray(c.p) && c.p[0] ? c.p[0] : "";
      const nameCell = pid
        ? `<button type="button" class="btn lab-ab-preview" data-open="${abEsc(pid)}" title="Podgl\u0105d karty">${abEsc(it.name)}</button>`
        : abEsc(it.name);
      const dCls = it.deadPct >= 45 ? "is-neg" : "";
      const wrTxt = it.winWhenPlayedPct != null ? abFmtNum(it.winWhenPlayedPct, 1) + "%" : "\u2013";
      const hintTxt = it.deadPct >= 45 ? "<em>kandydat do wymiany</em>" : "\u2013";
      return `<tr>
        <td>${nameCell}</td>
        <td>${it.games}</td>
        <td class="${dCls}">${abFmtNum(it.deadPct, 1)}% <small>(${it.deadCount}/${it.games})</small></td>
        <td>${wrTxt}</td>
        <td>${hintTxt}</td>
      </tr>`;
    }).join("");
    return `
      <div class="lab-ab-card lab-ab-dead">
        <div class="lab-ab-subhead">Analiza kart (najcz\u0119\u015bciej martwe na r\u0119ce)</div>
        <div class="lab-ab-table-wrap">
          <table class="lab-ab-table">
            <thead>
              <tr><th>Karta</th><th>Partie</th><th>Martwe</th><th>WR po zagraniu</th><th>Wskaz\u00f3wka</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>`;
  }

  function abReportHtml(){
    const run = S.run;
    if (!run || !run.done || !run.result) return "";
    const R = run.result;
    const v = R.verdict;
    const levelCls = "is-" + (v.level || "noise");
    const elapsed = (R.elapsedMs / 1000).toFixed(1).replace(".", ",");
    const partialNote = R.aborted
      ? `<p class="hint">Przerwano po ${R.donePairs}/${R.totalPairs} parach – poniższe liczby są częściowe.</p>`
      : "";
    const isWeighted = R.oppMode === "meta" || R.oppMode === "meta36" || R.oppMode === "holdout";
    const modeNote = R.oppFallback
      ? `<p class="hint">Pula 36 talii niedostępna – użyto zapasowego Top 10 meta.</p>`
      : "";

    const splitCard = (title, s) => `
      <div class="lab-ab-split-card">
        <div class="lab-ab-split-title">${title}</div>
        <div class="lab-ab-split-val">${s.n ? abFmtPP(s.deltaPP) : "–"}</div>
        <div class="lab-ab-split-sub">${s.n ? `A: ${abFmtPct(s.winA)} → B: ${abFmtPct(s.winB)} (${s.n} par)` : "Brak partii"}</div>
      </div>`;

    const rowsHtml = R.rows.map(r => {
      const dCls = r.deltaPP > 0.05 ? "is-pos" : (r.deltaPP < -0.05 ? "is-neg" : "");
      const weightTxt = isWeighted ? ` <small>${abFmtNum(r.w * 100, r.w < 0.05 ? 1 : 0)}%</small>` : "";
      return `<tr>
        <td>${abEsc(r.name)}${weightTxt}</td>
        <td>${r.n}</td>
        <td>${abFmtPct(r.winA)}</td>
        <td>${abFmtPct(r.winB)}</td>
        <td class="${dCls}">${abFmtPP(r.deltaPP)}</td>
      </tr>`;
    }).join("");

    return `
      <div class="lab-ab-verdict">
        <div class="lab-ab-verdict-top">
          <span class="lab-ab-badge ${levelCls} lab-ab-badge--${abEsc(v.level)}" data-level="${abEsc(v.level)}">${abEsc(v.label)}</span>
          <span class="lab-ab-meta">${R.donePairs} par · ${elapsed} s</span>
        </div>
        <div class="lab-ab-verdict-num">
          <strong>${abFmtPP(v.pp)}</strong>
          <span class="lab-ab-ci">± ${abFmtNum(v.ci95pp, 1)} pp</span>
          <span class="lab-ab-pval">${abFmtP(v.p)}</span>
        </div>
        <div class="lab-ab-verdict-wr">Winrate: A <strong>${abFmtPct(R.winA)}</strong> → B <strong>${abFmtPct(R.winB)}</strong></div>
        ${partialNote}
        ${modeNote}
      </div>

      ${abHandSimHtml(R.handSim)}

      <div class="lab-ab-split">
        ${splitCard("Zaczynasz (1. tura)", R.first0)}
        ${splitCard("Idziesz drugi (2. tura)", R.first1)}
      </div>

      ${abDeadCardsHtml(R.deadCards)}

      <div class="lab-ab-card">
        <div class="lab-ab-subhead">Matchupy (posortowane po Δ pp: największe zyski → straty)</div>
        <div class="lab-ab-table-wrap">
          <table class="lab-ab-table">
            <thead>
              <tr><th>Rywal</th><th>Pary</th><th>A</th><th>B</th><th>Δ pp</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>

      <div class="lab-ab-actions">
        <button type="button" class="btn primary" data-absave>Zapisz wariant B jako nową talię</button>
        <button type="button" class="btn" data-abgym>Wypróbuj B w Gym</button>
      </div>
    `;
  }

  function abSrcOptionsHtml(){
    const my = abMyDecks();
    const tds = abTDecks();
    const opt = (val, label) => `<option value="${abEsc(val)}"${val === S.src ? " selected" : ""}>${abEsc(label)}</option>`;
    return (my.length ? `<optgroup label="Moje talie">${my.map(d => opt("my:" + d.id, d.name)).join("")}</optgroup>` : "") +
      (tds.length ? `<optgroup label="Talie z turniejów">${tds.map((d, i) => opt("td" + i, d.name)).join("")}</optgroup>` : "");
  }

  function abRefreshSrcSelect(){
    const sel = panelEl && panelEl.querySelector("#labAbSrc");
    if (sel) sel.innerHTML = abSrcOptionsHtml();
  }

  function abUpdateDeckPanels(){
    if (!panelEl) return;
    const sum = panelEl.querySelector("#labAbSummary");
    if (sum) sum.innerHTML = abSummaryHtml();
    const list = panelEl.querySelector("#labAbDeckList");
    if (list) list.innerHTML = abDeckListHtml();
    const res = panelEl.querySelector("#labAbSearchRes");
    if (res) res.innerHTML = abSearchResHtml();
    const btn = panelEl.querySelector("#labAbRunBtn");
    if (btn) {
      const busy = !!(S.run && !S.run.done);
      const leg = abCheckLegal(S.bKeys);
      btn.disabled = busy || !leg.legal || !abTDecks().length;
    }
  }

  function abRender(){
    if (!panelEl) return;
    const ready = (typeof READY === "undefined") ? true : !!READY;
    const toggleTxt = S.open ? "Zwiń" : "Rozwiń";

    const head = `
      <div class="lab-ab-head">
        <div>
          <h2>Szybki test A/B (2 warianty)</h2>
          <p class="lab-ab-desc">Sprawdź 1–4 konkretne podmiany na wspólnych ziarnach z rozbiciem na kolejność tury i wskaźnikiem wiarygodności.</p>
        </div>
        <button type="button" class="btn lab-ab-toggle" data-abtoggle aria-expanded="${S.open ? "true" : "false"}">${toggleTxt}</button>
      </div>`;

    if (!S.open) {
      panelEl.innerHTML = head;
      return;
    }
    if (!ready) {
      panelEl.innerHTML = head + `<p class="hint">Wczytuję karty…</p>`;
      return;
    }

    abEnsureDefaultSrc();
    if (!initDone) {
      initDone = true;
      if (typeof labLoadEff === "function") { try { labLoadEff(); } catch (e) {} }
    }

    const busy = !!(S.run && !S.run.done);
    const dis = busy ? " disabled" : "";
    const tds = abTDecks();
    const hasCol = abHasCol();
    const leg = abCheckLegal(S.bKeys);
    const oppOpts = tds.map((d, i) => `<option value="${i}"${i === S.oppOne ? " selected" : ""}>${abEsc(d.name)}</option>`).join("");
    const budgetOpts = AB_BUDGETS.map(b => `<option value="${b.n}"${b.n === S.budget ? " selected" : ""}>${abEsc(b.label)}</option>`).join("");
    const metaCount = Math.min(AB_META_LIMIT, tds.length);
    const pool36Count = (ab36Cache && !ab36Fallback) ? ab36Cache.length : 36;
    const holdoutCount = (ab36Cache && !ab36Fallback) ? abHoldoutDecks(ab36Cache).length : 26;
    const poolNote = (S.oppMode === "holdout" || S.oppMode === "meta36")
      ? (ab36Loading
        ? `<p class="hint">Wczytuję pulę 36 talii Limitless…</p>`
        : (ab36Fallback ? `<p class="hint">Brak pliku data/talie-36-limitless.json – używam zapasowego Top 10 meta.</p>` : ""))
      : "";

    panelEl.innerHTML = head + `
      <div class="lab-ab-body">
        <div class="lab-ab-grid">
          <div class="lab-ab-card">
            <label class="lab-ab-field">
              <span>Talia bazowa (A)</span>
              <select id="labAbSrc"${dis}>${abSrcOptionsHtml()}</select>
            </label>
            <div class="lab-ab-row">
              <label class="lab-ab-field">
                <span>Rywale</span>
                <select id="labAbOppMode"${dis}>
                  <option value="meta"${S.oppMode === "meta" ? " selected" : ""}>Top 10 meta (${metaCount} talii)</option>
                  <option value="holdout"${S.oppMode === "holdout" ? " selected" : ""}>Holdout ${holdoutCount} (spoza Top 10)</option>
                  <option value="meta36"${S.oppMode === "meta36" ? " selected" : ""}>Pełna meta (${pool36Count} talii Limitless)</option>
                  <option value="one"${S.oppMode === "one" ? " selected" : ""}>1 wybrany rywal (kontra)</option>
                </select>
              </label>
              <label class="lab-ab-field">
                <span>Liczba par na rywala</span>
                <select id="labAbBudget"${dis}>${budgetOpts}</select>
              </label>
            </div>
            ${poolNote}
            ${S.oppMode === "one" && tds.length ? `
              <label class="lab-ab-field">
                <span>Wybrany rywal</span>
                <select id="labAbOppOne"${dis}>${oppOpts}</select>
              </label>` : ""}
            <div id="labAbSummary">${abSummaryHtml()}</div>
            <div class="lab-ab-actions">
              <button type="button" id="labAbRunBtn" class="btn primary" data-abrun${busy || !leg.legal || !tds.length ? " disabled" : ""}>Uruchom test A/B</button>
              <button type="button" class="btn" data-abreset${dis}>Resetuj zmiany (B = A)</button>
            </div>
          </div>

          <div class="lab-ab-card">
            <div class="lab-ab-subhead">Podmiany do wariantu B</div>
            <div class="lab-ab-search">
              <input type="search" id="labAbQuery" value="${abEsc(S.query)}" placeholder="Szukaj karty do dodania (EN/PL)…" aria-label="Szukaj karty do dodania"${dis}>
              ${hasCol ? `
                <label class="lab-ab-chk">
                  <input type="checkbox" id="labAbOnlyOwned"${S.onlyOwned ? " checked" : ""}${dis}>
                  <span>Tylko z mojej kolekcji</span>
                </label>` : ""}
            </div>
            <div id="labAbSearchRes">${abSearchResHtml()}</div>
            <div class="lab-ab-subhead">Lista kart wariantu B</div>
            <div id="labAbDeckList">${abDeckListHtml()}</div>
          </div>
        </div>
        ${abProgressHtml()}
        ${abReportHtml()}
      </div>
    `;
  }

  /* ---------- zdarzenia delegowane ---------- */
  function abBindEvents(el){
    el.addEventListener("click", ev => {
      const t = ev.target && ev.target.closest ? ev.target.closest("button") : null;
      if (!t || !el.contains(t)) return;
      if (t.hasAttribute("data-abtoggle")) {
        S.open = !S.open;
        abRender();
      } else if (t.hasAttribute("data-abinc")) {
        abChangeQty(t.getAttribute("data-abinc"), 1);
      } else if (t.hasAttribute("data-abdec")) {
        abChangeQty(t.getAttribute("data-abdec"), -1);
      } else if (t.hasAttribute("data-abreset")) {
        if (S.run && !S.run.done) return;
        S.bKeys = Object.assign({}, S.baseKeys);
        S.lastSavedId = null;
        S.lastSavedSig = null;
        abUpdateDeckPanels();
      } else if (t.hasAttribute("data-abrun")) {
        abStartRun();
      } else if (t.hasAttribute("data-ababort")) {
        abAbortRun();
      } else if (t.hasAttribute("data-absave")) {
        abSaveVariantB(false);
      } else if (t.hasAttribute("data-abgym")) {
        abTryInGym();
      }
    });

    el.addEventListener("change", ev => {
      const t = ev.target;
      if (!t) return;
      if (t.id === "labAbSrc") {
        abLoadBaseDeck(t.value);
        S.run = null;
        abRender();
      } else if (t.id === "labAbOppMode") {
        const val = t.value;
        S.oppMode = (val === "one" || val === "holdout" || val === "meta36") ? val : "meta";
        if ((S.oppMode === "holdout" || S.oppMode === "meta36") && !ab36Loaded) {
          abRender();
          abLoad36().then(() => {
            if (S.oppMode === "holdout" || S.oppMode === "meta36") abRender();
          });
          return;
        }
        abRender();
      } else if (t.id === "labAbOppOne") {
        S.oppOne = parseInt(t.value, 10) || 0;
      } else if (t.id === "labAbBudget") {
        S.budget = parseInt(t.value, 10) || 20;
      } else if (t.id === "labAbOnlyOwned") {
        S.onlyOwned = !!t.checked;
        const res = el.querySelector("#labAbSearchRes");
        if (res) res.innerHTML = abSearchResHtml();
      }
    });

    el.addEventListener("input", ev => {
      const t = ev.target;
      if (t && t.id === "labAbQuery") {
        S.query = t.value || "";
        const res = el.querySelector("#labAbSearchRes");
        if (res) res.innerHTML = abSearchResHtml();
      }
    });
  }

  /* ---------- montaż w #labMain (hashchange + MutationObserver) ---------- */
  function abEnsurePanel(){
    const main = document.getElementById("labMain");
    if (!main) return;

    if (!panelEl) {
      panelEl = document.createElement("section");
      panelEl.id = "labAbPanel";
      panelEl.className = "lab-ab-panel";
      panelEl.setAttribute("aria-label", "Szybki test A/B (2 warianty)");
      abBindEvents(panelEl);
    }

    if (observedMain !== main) {
      if (observer) observer.disconnect();
      observedMain = main;
      observer = new MutationObserver(() => {
        if (!location.hash.startsWith("#lab")) return;
        const curMain = document.getElementById("labMain");
        if (!curMain) return;
        if (curMain.firstElementChild !== panelEl) {
          curMain.insertBefore(panelEl, curMain.firstChild);
          if (!initDone && (typeof READY === "undefined" || READY)) abRender();
        } else if (!initDone && typeof READY !== "undefined" && READY) {
          abRender();
        }
      });
      observer.observe(main, { childList: true });
    }

    if (main.firstElementChild !== panelEl) {
      main.insertBefore(panelEl, main.firstChild);
    }
    abRender();
  }

  function abOnRoute(){
    if (location.hash.startsWith("#lab")) {
      setTimeout(abEnsurePanel, 0);
    }
  }

  if (typeof window !== "undefined") {
    window.abLoad36 = abLoad36;
  }

  window.addEventListener("hashchange", abOnRoute);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", abOnRoute);
  } else {
    abOnRoute();
  }
})();
