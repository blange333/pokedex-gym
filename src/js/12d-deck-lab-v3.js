/* ======================= Deck Lab v3: Meta Prior, diagnoza talii, pakiety synergiczne, soft-lock i wyjaśnienia ======================= */
/* Samodzielny moduł ładowany zaraz po 12c-deck-lab-ab.js; eksportuje window.LABV3. */
(function(root){
  "use strict";

  const META_HP_TARGETS = [210, 280, 320];

  /* Katalog 16 atomowych pakietów synergicznych (wyłącznie prawdziwe karty ze Standardu 2026). */
  const TECH_PACKAGES = [
    {
      id: "munkidori",
      name: "Silnik Munkidori",
      group: "ochrona",
      cards: [{ name: "Munkidori", qty: 1 }, { name: "Basic Darkness Energy", qty: 1 }],
      cond: (ctx) => !ctx.hasName("Munkidori") || ctx.qtyName("Basic Darkness Energy") < 1
    },
    {
      id: "fezandipiti",
      name: "Silnik Fezandipiti ex",
      group: "konsystencja",
      cards: [{ name: "Fezandipiti ex", qty: 1 }, { name: "Night Stretcher", qty: 1 }],
      cond: (ctx) => ctx.qtyName("Fezandipiti ex") < 1
    },
    {
      id: "konsystencja",
      name: "Pakiet Konsystencji",
      group: "konsystencja",
      cards: [{ name: "Buddy-Buddy Poffin", qty: 1 }, { name: "Poké Pad", qty: 1 }],
      cond: (ctx) => ctx.smallBasics >= 2 && (ctx.qtyName("Buddy-Buddy Poffin") < 4 || ctx.qtyName("Poké Pad") < 4)
    },
    {
      id: "lillie_ball",
      name: "Pakiet Szybkiego Startu",
      group: "konsystencja",
      cards: [{ name: "Lillie's Determination", qty: 1 }, { name: "Ultra Ball", qty: 1 }],
      cond: (ctx) => ctx.qtyName("Lillie's Determination") < 4 || ctx.qtyName("Ultra Ball") < 4
    },
    {
      id: "ewolucja_candy",
      name: "Pakiet Ewolucji (Rare Candy)",
      group: "ewolucja",
      cards: [{ name: "Rare Candy", qty: 1 }, { name: "Ultra Ball", qty: 1 }],
      cond: (ctx) => ctx.hasStage2 && ctx.qtyName("Rare Candy") < 4
    },
    {
      id: "ewolucja_search",
      name: "Pakiet Wyszukiwania Ewolucji",
      group: "ewolucja",
      cards: [{ name: "Dawn", qty: 1 }, { name: "Hilda", qty: 1 }],
      cond: (ctx) => ctx.hasEvo && (ctx.qtyName("Dawn") < 3 || ctx.qtyName("Hilda") < 3)
    },
    {
      id: "gust",
      name: "Pakiet Gust",
      group: "gust",
      cards: [{ name: "Boss's Orders", qty: 1 }, { name: "Pokégear 3.0", qty: 1 }],
      cond: (ctx) => ctx.qtyName("Boss's Orders") < 4
    },
    {
      id: "disruption",
      name: "Pakiet Hand Disruption",
      group: "konsystencja",
      cards: [{ name: "Judge", qty: 1 }, { name: "Unfair Stamp", qty: 1 }],
      cond: (ctx) => ctx.qtyName("Unfair Stamp") < 1
    },
    {
      id: "red_card_disrupt",
      name: "Pakiet Presji na Rękę",
      group: "ochrona",
      cards: [{ name: "Judge", qty: 1 }, { name: "Special Red Card", qty: 1 }],
      cond: (ctx) => ctx.qtyName("Judge") < 4 || ctx.qtyName("Special Red Card") < 3
    },
    {
      id: "progi_belt",
      name: "Pakiet Progów Obrażeń (ACE SPEC)",
      group: "progi_hp",
      cards: [{ name: "Maximum Belt", qty: 1 }, { name: "Black Belt's Training", qty: 1 }],
      cond: (ctx) => ctx.qtyName("Maximum Belt") < 1
    },
    {
      id: "progi_bangle",
      name: "Pakiet Progów Obrażeń (Non-ex)",
      group: "progi_hp",
      cards: [{ name: "Brave Bangle", qty: 1 }, { name: "Gravity Mountain", qty: 1 }],
      cond: (ctx) => ctx.hasNonExAttacker && (ctx.qtyName("Brave Bangle") < 3 || ctx.qtyName("Gravity Mountain") < 3)
    },
    {
      id: "ucieczka_switch",
      name: "Pakiet Ucieczki",
      group: "ochrona",
      cards: [{ name: "Switch", qty: 1 }, { name: "Air Balloon", qty: 1 }],
      cond: (ctx) => ctx.qtyName("Switch") < 4 || ctx.qtyName("Air Balloon") < 4
    },
    {
      id: "ucieczka_latias",
      name: "Pakiet Mobilności (Latias ex)",
      group: "ochrona",
      cards: [{ name: "Latias ex", qty: 1 }, { name: "Prime Catcher", qty: 1 }],
      cond: (ctx) => ctx.basicCount >= 5 && ctx.qtyName("Latias ex") < 2
    },
    {
      id: "energia_crispin",
      name: "Pakiet Energii (Crispin)",
      group: "konsystencja",
      cards: [{ name: "Crispin", qty: 1 }, { name: "Energy Switch", qty: 1 }],
      cond: (ctx) => ctx.basicEnergyTypes >= 2 && ctx.qtyName("Crispin") < 4
    },
    {
      id: "energia_recovery",
      name: "Pakiet Odzysku Energii",
      group: "konsystencja",
      cards: [{ name: "Energy Retrieval", qty: 1 }, { name: "Night Stretcher", qty: 1 }],
      cond: (ctx) => ctx.energyCount >= 5 && (ctx.qtyName("Energy Retrieval") < 3 || ctx.qtyName("Night Stretcher") < 4)
    },
    {
      id: "ochrona_cage",
      name: "Pakiet Ochrony Ławki",
      group: "ochrona",
      cards: [{ name: "Battle Cage", qty: 1 }, { name: "Hero's Cape", qty: 1 }],
      cond: (ctx) => ctx.qtyName("Hero's Cape") < 1
    }
  ];

  const GROUP_PL = {
    konsystencja: "konsystencja",
    progi_hp: "progi HP",
    gust: "gust",
    ochrona: "ochrona",
    ewolucja: "ewolucja"
  };

  let _t36Cache = Array.isArray(root.LABV3_T36) ? root.LABV3_T36 : null;
  let _t36Promise = null;
  let _t36Done = Array.isArray(root.LABV3_T36);
  let _corpusCache = null;
  let _corpusStamp = "";

  /* ---------- pomocnicze ---------- */
  function _esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function _byKey(k){
    return (typeof BYKEY !== "undefined" && BYKEY) ? (BYKEY[k] || null) : null;
  }

  function _cardName(k){
    const c = _byKey(k);
    return c && c.n ? c.n : String(k || "");
  }

  function _normName(s){
    return String(s || "").trim().toLowerCase().replace(/\u2019/g, "'");
  }

  function _basicEnergyAlias(name){
    const m = String(name || "").trim().match(/^(?:Basic )?(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy$/i);
    if (!m) return null;
    const t = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    return "Basic " + t + " Energy";
  }

  function _buildNameMap(){
    const map = new Map();
    const scoreCard = (c) => {
      if (!c) return 0;
      let s = 0;
      if (c.basicE) s += 10;
      if (c.e && String(c.e).trim()) s += 4;
      if (Array.isArray(c.ab) && c.ab.some(a => a && a.e)) s += 3;
      if (Array.isArray(c.at) && c.at.some(a => a && (a.d || a.e))) s += 2;
      if (c.hp) s += 1;
      return s;
    };
    if (typeof BYKEY !== "undefined" && BYKEY){
      for (const [k, c] of Object.entries(BYKEY)){
        if (!c || !c.n) continue;
        const nm = _normName(c.n);
        if (!map.has(nm)){
          map.set(nm, k);
        } else {
          const prevC = _byKey(map.get(nm));
          if (scoreCard(c) > scoreCard(prevC)) map.set(nm, k);
        }
      }
    }
    return map;
  }

  function _keyForName(name, nameMap){
    const nm = _normName(name);
    if (nameMap.has(nm)) return nameMap.get(nm);
    const alias = _basicEnergyAlias(name);
    if (alias){
      const anm = _normName(alias);
      if (nameMap.has(anm)) return nameMap.get(anm);
    }
    if (typeof findPid === "function" && typeof PRINTS !== "undefined" && PRINTS){
      try {
        const pid = findPid(name);
        if (pid && PRINTS[pid] && PRINTS[pid].k && _byKey(PRINTS[pid].k)) return PRINTS[pid].k;
      } catch(e){}
    }
    return null;
  }

  function _deckListToMaps(list, nameMap){
    const keys = {};
    const byName = {};
    for (const item of (Array.isArray(list) ? list : [])){
      if (!Array.isArray(item) || item.length < 2) continue;
      const qty = Number(item[0]) || 0;
      const rawName = String(item[1] || "").trim();
      const code = item[2];
      const num = item[3];
      if (qty <= 0 || !rawName) continue;
      const canonName = _basicEnergyAlias(rawName) || rawName;
      let k = null;
      if (typeof findPid === "function" && typeof PRINTS !== "undefined" && PRINTS){
        try {
          const pid = findPid(rawName, code, num);
          if (pid && PRINTS[pid] && PRINTS[pid].k && _byKey(PRINTS[pid].k)) k = PRINTS[pid].k;
        } catch(e){}
      }
      if (!k) k = _keyForName(canonName, nameMap);
      const dispName = k ? _cardName(k) : canonName;
      byName[dispName] = (byName[dispName] || 0) + qty;
      if (k) keys[k] = (keys[k] || 0) + qty;
    }
    return { keys, byName };
  }

  function _total(keys){
    let s = 0;
    for (const q of Object.values(keys || {})) s += Math.max(0, Number(q) || 0);
    return s;
  }

  function _sig(keys){
    return Object.keys(keys || {})
      .filter(k => (Number(keys[k]) || 0) > 0)
      .sort()
      .map(k => k + ":" + keys[k])
      .join(",");
  }

  function _qtyByName(keys){
    const m = {};
    for (const [k, qRaw] of Object.entries(keys || {})){
      const q = Number(qRaw) || 0;
      if (q <= 0) continue;
      const nm = _cardName(k);
      m[nm] = (m[nm] || 0) + q;
    }
    return m;
  }

  function _cardDmg(c){
    if (!c || c.c !== "P") return 0;
    if (typeof c._dmg === "number" && isFinite(c._dmg) && c._dmg > 0) return c._dmg;
    let best = 0;
    const atks = Array.isArray(c._atks) ? c._atks : (Array.isArray(c.at) ? c.at : []);
    for (const a of atks){
      if (!a) continue;
      if (typeof a.eff === "number" && isFinite(a.eff) && a.eff > best) best = a.eff;
      else if (typeof a.dmg === "number" && isFinite(a.dmg) && a.dmg > best) best = a.dmg;
      else if (a.d != null){
        const v = parseInt(String(a.d).replace(/[^\d]/g, ""), 10);
        if (isFinite(v) && v > best) best = v;
      }
    }
    return best;
  }

  function _isTodo(cardKey){
    const c = _byKey(cardKey);
    if (c && c.basicE) return false;
    const eff = (typeof LAB !== "undefined" && LAB && LAB.eff) ? LAB.eff : null;
    if (!eff || !eff.todo) return false;
    return !!(eff.todo[cardKey] || (c && c.n && eff.todo[c.n]));
  }

  function _isPartial(cardKey){
    const c = _byKey(cardKey);
    if (c && c.basicE) return false;
    const eff = (typeof LAB !== "undefined" && LAB && LAB.eff) ? LAB.eff : null;
    if (!eff || !eff.czesciowo) return false;
    return !!(eff.czesciowo[cardKey] || (c && c.n && eff.czesciowo[c.n]));
  }

  function _cardSupportFallback(cardKey){
    if (typeof labCardSupport === "function"){
      try { return labCardSupport(cardKey); } catch(e){}
    }
    if (_isTodo(cardKey)) return "raw";
    if (_isPartial(cardKey)) return "partial";
    return "full";
  }

  function _diffList(baseKeys, candKeys){
    if (typeof labDiffList === "function"){
      try { return labDiffList(baseKeys, candKeys); } catch(e){}
    }
    const b = baseKeys || {}, n = candKeys || {};
    const all = new Set([...Object.keys(b), ...Object.keys(n)]);
    const removed = [], added = [];
    for (const k of all){
      const d = (Number(n[k]) || 0) - (Number(b[k]) || 0);
      if (d < 0) removed.push({ k, name: _cardName(k), delta: -d });
      else if (d > 0) added.push({ k, name: _cardName(k), delta: d });
    }
    const byD = (x, y) => y.delta - x.delta || x.name.localeCompare(y.name);
    removed.sort(byD);
    added.sort(byD);
    return { removed, added };
  }

  function _biasWarn(baseKeys, candKeys){
    if (typeof labSwapBiasWarn === "function"){
      try { return labSwapBiasWarn(baseKeys, candKeys); } catch(e){}
    }
    const { removed, added } = _diffList(baseKeys, candKeys);
    const removedWeak = [];
    for (const it of removed){
      const st = _cardSupportFallback(it.k);
      if (st === "partial" || st === "raw") removedWeak.push({ k: it.k, name: it.name, delta: it.delta, status: st });
    }
    const addedFull = [];
    for (const it of added){
      if (_cardSupportFallback(it.k) === "full") addedFull.push({ k: it.k, name: it.name, delta: it.delta, status: "full" });
    }
    const bias = removedWeak.length > 0 && addedFull.length > 0;
    return {
      bias,
      removedWeak,
      addedFull,
      message: bias
        ? `Uwaga: zamiana usuwa karty słabiej obsługiwane (${removedWeak.map(x => x.name).join(", ")}) i dodaje w pełni obsługiwane (${addedFull.map(x => x.name).join(", ")}). Różnica winrate może wynikać z asymetrii silnika.`
        : ""
    };
  }

  function _senseMap(keys){
    let bad = new Map();
    if (typeof labSense === "function"){
      try {
        bad = new Map(labSense(keys));
      } catch(e){ bad = new Map(); }
    }
    // Munkidori wymaga Basic Darkness Energy dla zdolności Adrena-Brain, choć sam jest typu Psychic.
    const names = new Set(Object.keys(keys || {}).filter(k => (Number(keys[k]) || 0) > 0).map(_cardName));
    if (names.has("Munkidori")){
      for (const [k, why] of [...bad.entries()]){
        const c = _byKey(k);
        if (c && c.basicE && c._etype === "Darkness" && /Darkness/.test(String(why))) bad.delete(k);
        if (c && c.n === "Basic Darkness Energy" && /Darkness/.test(String(why))) bad.delete(k);
      }
    }
    return bad;
  }

  function _isLegal(keys, locks){
    if (_total(keys) !== 60) return false;
    const byN = {};
    let ace = 0, basics = 0;
    for (const [k, qRaw] of Object.entries(keys || {})){
      const q = Number(qRaw) || 0;
      if (q <= 0) continue;
      const c = _byKey(k);
      if (!c) return false;
      if (!c.basicE){
        byN[c.n] = (byN[c.n] || 0) + q;
        if (byN[c.n] > 4) return false;
      }
      if (c.ace) ace += q;
      if (c.c === "P" && c.stage === "Basic") basics += q;
    }
    if (ace > 1 || basics < 1) return false;
    const lk = locks || {};
    for (const k of Object.keys(lk)){
      if (lk[k] && (Number(keys[k]) || 0) !== (Number((_currentBase || keys)[k]) || 0)) return false;
    }
    return true;
  }

  let _currentBase = null;

  function _isLegalPair(baseKeys, candKeys, locks){
    _currentBase = baseKeys;
    try { return _isLegal(candKeys, locks); } finally { _currentBase = null; }
  }

  function _pokeWeightsFromMap(byName, nameMap){
    const w = new Map();
    for (const [nm, q] of Object.entries(byName || {})){
      if (q <= 0) continue;
      const k = _keyForName(nm, nameMap);
      const c = k ? _byKey(k) : null;
      if (!c || c.c !== "P") continue;
      let wt = 1;
      if (c.ex || c.mega || c.stage === "Stage 2") wt = 3;
      else if (c.stage === "Stage 1") wt = 2;
      if (typeof LAB !== "undefined" && LAB && LAB.star && k === LAB.star) wt = 4;
      w.set(nm, Math.max(w.get(nm) || 0, wt));
    }
    return w;
  }

  function _deckSimilarity(basePokeW, baseNames, rec){
    let pInter = 0, pUnion = 0;
    const allP = new Set([...basePokeW.keys(), ...rec.pokeW.keys()]);
    for (const nm of allP){
      const wb = basePokeW.get(nm) || 0;
      const wr = rec.pokeW.get(nm) || 0;
      pUnion += Math.max(wb, wr);
      if (wb > 0 && wr > 0) pInter += Math.min(wb, wr);
    }
    const pokeSim = pUnion > 0 ? pInter / pUnion : 0;
    let cInter = 0;
    for (const nm of baseNames) if (rec.names.has(nm)) cInter++;
    const cUnion = Math.max(1, new Set([...baseNames, ...rec.names]).size);
    const allSim = cInter / cUnion;
    const sim = (basePokeW.size > 0 && rec.pokeW.size > 0) ? (0.7 * pokeSim + 0.3 * allSim) : allSim;
    let sharedCore = false;
    for (const [nm, wb] of basePokeW.entries()){
      if (wb >= 2 && (rec.pokeW.get(nm) || 0) >= 2){ sharedCore = true; break; }
    }
    return { sim, pokeSim, allSim, sharedCore };
  }

  /* ---------- ładowanie 36 talii Limitless ---------- */
  function setT36(list){
    _t36Cache = Array.isArray(list) ? list.filter(d => d && Array.isArray(d.list) && d.list.length > 0) : [];
    _t36Done = true;
    _corpusCache = null;
    _corpusStamp = "";
    return _t36Cache.length;
  }

  function loadMeta36(){
    if (_t36Done) return Promise.resolve(_t36Cache || []);
    if (_t36Promise) return _t36Promise;
    const isFile = typeof FILE_MODE !== "undefined" && FILE_MODE;
    if (isFile && typeof loadData === "function"){
      _t36Promise = loadData("talie-36-limitless")
        .then(j => {
          const arr = Array.isArray(j) ? j : (j && Array.isArray(j.decks) ? j.decks : []);
          setT36(arr);
          if (typeof labOn === "function" && labOn() && !root.labRemote && typeof renderLab === "function") renderLab();
          return _t36Cache;
        })
        .catch(() => { _t36Done = true; return []; });
      return _t36Promise;
    }
    if (typeof fetch !== "function"){
      _t36Done = true;
      return Promise.resolve([]);
    }
    _t36Promise = fetch("data/talie-36-limitless.json")
      .then(r => (r && r.ok) ? r.json() : null)
      .then(j => {
        const arr = Array.isArray(j) ? j : (j && Array.isArray(j.decks) ? j.decks : []);
        setT36(arr);
        if (typeof labOn === "function" && labOn() && !root.labRemote && typeof renderLab === "function") renderLab();
        return _t36Cache;
      })
      .catch(() => { _t36Done = true; return []; });
    return _t36Promise;
  }

  function _getCorpus(){
    const metaDecks = (typeof META_DATA !== "undefined" && META_DATA && Array.isArray(META_DATA.decks)) ? META_DATA.decks : [];
    const tDecks = (typeof TDECKS !== "undefined" && Array.isArray(TDECKS)) ? TDECKS : [];
    const t36 = Array.isArray(_t36Cache) ? _t36Cache : [];
    const byKeyLen = (typeof BYKEY !== "undefined" && BYKEY) ? Object.keys(BYKEY).length : 0;
    const stamp = `${metaDecks.length}|${tDecks.length}|${t36.length}|${byKeyLen}`;
    if (_corpusCache && _corpusStamp === stamp) return _corpusCache;

    const nameMap = _buildNameMap();
    const dedup = new Map();
    const addDeck = (d, src) => {
      if (!d || !Array.isArray(d.list) || !d.list.length) return;
      const maps = _deckListToMaps(d.list, nameMap);
      const id = String(d.id || d.name || "").trim().toLowerCase();
      const topSig = Object.entries(maps.byName)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 6)
        .map(([nm, q]) => nm + ":" + q)
        .join(",");
      const key = id || topSig;
      const lists = Math.max(1, parseInt(d.lists, 10) || 1);
      const prev = dedup.get(key);
      if (prev){
        if (lists > prev.lists || (src === "t36" && prev.src !== "t36")){
          dedup.set(key, {
            id: d.id || key,
            name: d.name || prev.name || key,
            lists: Math.max(lists, prev.lists),
            src,
            keys: maps.keys,
            byName: maps.byName,
            names: new Set(Object.keys(maps.byName)),
            pokeW: _pokeWeightsFromMap(maps.byName, nameMap)
          });
        }
        return;
      }
      dedup.set(key, {
        id: d.id || key,
        name: d.name || key,
        lists,
        src,
        keys: maps.keys,
        byName: maps.byName,
        names: new Set(Object.keys(maps.byName)),
        pokeW: _pokeWeightsFromMap(maps.byName, nameMap)
      });
    };

    for (const d of metaDecks) addDeck(d, "meta");
    for (const d of tDecks) addDeck(d, "tdecks");
    for (const d of t36) addDeck(d, "t36");

    const decks = [...dedup.values()];
    const globalCounts = new Map();
    const globalQty = new Map();
    for (const rec of decks){
      for (const [nm, q] of Object.entries(rec.byName)){
        globalCounts.set(nm, (globalCounts.get(nm) || 0) + 1);
        globalQty.set(nm, (globalQty.get(nm) || 0) + q);
      }
    }

    const useRates = new Map();
    const rawUse = (typeof META_DATA !== "undefined" && META_DATA && META_DATA.use && typeof META_DATA.use === "object") ? META_DATA.use : {};
    const useDenom = Math.max(1, metaDecks.length || 15);
    for (const [nm, pair] of Object.entries(rawUse)){
      const cnt = Array.isArray(pair) ? Number(pair[0]) || 0 : Number(pair) || 0;
      const avg = Array.isArray(pair) && pair.length > 1 ? Number(pair[1]) || 1 : 1;
      const canon = _basicEnergyAlias(nm) || nm;
      useRates.set(canon, { useRate: Math.min(1, cnt / useDenom), avgQty: avg, count: cnt });
    }

    _corpusCache = { decks, globalCounts, globalQty, useRates, nameMap, hasMeta36: t36.length > 0 };
    _corpusStamp = stamp;
    return _corpusCache;
  }

  /* ---------- A. Meta Prior z prawdziwych turniejów ---------- */
  function metaPrior(keys){
    const corpus = _getCorpus();
    const decks = corpus.decks;
    const baseByName = _qtyByName(keys);
    const baseNames = new Set(Object.keys(baseByName));
    const basePokeW = _pokeWeightsFromMap(baseByName, corpus.nameMap);

    const scored = decks.map(rec => ({ rec, ..._deckSimilarity(basePokeW, baseNames, rec) }))
      .sort((a, b) => b.sim - a.sim);

    let arch = scored.filter(x => x.sim >= 0.35);
    if (arch.length < 2){
      const soft = scored.filter(x => x.sim >= 0.22 && x.sharedCore);
      if (soft.length > arch.length) arch = soft;
    }

    const archCount = arch.length;
    const archWTotal = arch.reduce((s, x) => s + Math.sqrt(x.rec.lists), 0) || 1;
    const archCounts = new Map();
    const archWeighted = new Map();
    const archQty = new Map();
    for (const x of arch){
      const w = Math.sqrt(x.rec.lists);
      for (const [nm, q] of Object.entries(x.rec.byName)){
        archCounts.set(nm, (archCounts.get(nm) || 0) + 1);
        archWeighted.set(nm, (archWeighted.get(nm) || 0) + w);
        archQty.set(nm, (archQty.get(nm) || 0) + q);
      }
    }

    const allNames = new Set([
      ...corpus.globalCounts.keys(),
      ...corpus.useRates.keys(),
      ...Object.keys(baseByName)
    ]);
    const byName = new Map();
    const cardScores = new Map();
    const denomG = Math.max(1, decks.length);
    for (const nm of allNames){
      const gCnt = corpus.globalCounts.get(nm) || 0;
      const gRate = gCnt / denomG;
      const aCnt = archCounts.get(nm) || 0;
      const aRate = archCount > 0 ? aCnt / archCount : 0;
      const aWeighted = archCount > 0 ? (archWeighted.get(nm) || 0) / archWTotal : 0;
      const useObj = corpus.useRates.get(nm) || { useRate: 0, avgQty: 0, count: 0 };
      const avgQty = aCnt > 0
        ? +((archQty.get(nm) || 0) / aCnt).toFixed(2)
        : (gCnt > 0 ? +((corpus.globalQty.get(nm) || 0) / gCnt).toFixed(2) : useObj.avgQty);
      const info = {
        name: nm,
        rate: +aRate.toFixed(3),
        weightedRate: +aWeighted.toFixed(3),
        globalRate: +gRate.toFixed(3),
        useRate: +useObj.useRate.toFixed(3),
        avgQty,
        count: aCnt,
        globalCount: gCnt,
        inArchetype: aCnt > 0,
        weight: +(aRate * 3.0 + aWeighted * 1.5 + gRate * 0.8 + useObj.useRate * 0.6).toFixed(3)
      };
      byName.set(nm, info);
      const k = _keyForName(nm, corpus.nameMap);
      if (k) cardScores.set(k, info);
    }

    const prior = {
      corpusSize: decks.length,
      hasMeta36: corpus.hasMeta36,
      archetypeCount: archCount,
      archetypeNames: arch.slice(0, 3).map(x => x.rec.name),
      archetypeSim: arch.length ? +arch[0].sim.toFixed(3) : 0,
      cardScores,
      byName,
      scoreOf(kOrName){
        if (cardScores.has(kOrName)) return cardScores.get(kOrName);
        const nm = _basicEnergyAlias(_cardName(kOrName)) || _cardName(kOrName);
        return byName.get(nm) || {
          name: nm, rate: 0, weightedRate: 0, globalRate: 0, useRate: 0,
          avgQty: 0, count: 0, globalCount: 0, inArchetype: false, weight: 0
        };
      },
      classify(baseKeys, candKeys, stats){
        return classifySwap(baseKeys, candKeys, stats, prior);
      }
    };
    return prior;
  }

  function classifySwap(baseKeys, candKeys, stats, priorIn){
    const prior = priorIn || metaPrior(baseKeys);
    const st = stats || {};
    const biasWarn = _biasWarn(baseKeys, candKeys);
    const diff = _diffList(baseKeys, candKeys);
    const hasGain = st.D != null ? Number(st.D) > 0 : true;

    const addedMeta = diff.added.map(it => {
      const sc = prior.scoreOf(it.k);
      const usedRate = prior.archetypeCount > 0 ? sc.rate : sc.globalRate;
      return { k: it.k, name: it.name, delta: it.delta, rate: usedRate, archRate: sc.rate, globalRate: sc.globalRate, count: sc.count, globalCount: sc.globalCount };
    });

    const minRate = addedMeta.length ? Math.min(...addedMeta.map(x => x.rate)) : 0;
    const avgRate = addedMeta.length ? addedMeta.reduce((s, x) => s + x.rate, 0) / addedMeta.length : 0;
    const maxRate = addedMeta.length ? Math.max(...addedMeta.map(x => x.rate)) : 0;
    const avgGlobal = addedMeta.length ? addedMeta.reduce((s, x) => s + x.globalRate, 0) / addedMeta.length : 0;
    const metaPct = Math.round(avgRate * 100);
    const globalPct = Math.round(avgGlobal * 100);

    let tag = "neutral";
    let label = "Bez wyraźnego zysku";
    let badgeCls = "labv3-neu";
    if (biasWarn.bias){
      tag = "ostroznie";
      label = "Ostrożnie (niepewny efekt)";
      badgeCls = "labv3-warn";
    } else if (hasGain && addedMeta.length > 0 && minRate > 0){
      tag = "potwierdzona";
      label = "Potwierdzona (Meta + Gym)";
      badgeCls = "labv3-ok";
    } else if (hasGain && addedMeta.length > 0 && maxRate === 0){
      tag = "eksperyment";
      label = "Eksperyment bota (sprawdź ręcznie)";
      badgeCls = "labv3-exp";
    } else if (hasGain && addedMeta.length > 0){
      tag = "eksperyment";
      label = "Eksperyment bota (sprawdź ręcznie)";
      badgeCls = "labv3-exp";
    }

    return {
      tag,
      label,
      badgeCls,
      metaRate: +avgRate.toFixed(3),
      metaPct,
      globalPct,
      minRate: +minRate.toFixed(3),
      archetypeCount: prior.archetypeCount,
      biasWarn,
      addedMeta
    };
  }

  /* ---------- B. Diagnoza talii bazowej ---------- */
  function _handBrickStats(keys, runs){
    const nDeals = Math.max(100, Math.floor(Number(runs) || 800));
    const arr = [];
    for (const [k, qRaw] of Object.entries(keys || {})){
      const q = Math.floor(Number(qRaw) || 0);
      if (q <= 0) continue;
      const c = _byKey(k);
      let f = 0;
      if (c){
        if (c.c === "P" && c.stage === "Basic") f |= 1;
        else if (c.c === "E") f |= 8;
        else if (c.c === "T"){
          if (c.sub === "Supporter") f |= 2;
          if (c.sub === "Item"){
            const roles = c._roles;
            const S = c._S;
            if ((Array.isArray(roles) && (roles.includes("searchP") || roles.includes("searchE"))) ||
                !!(S && (S.search || S.tutor || S.dig || S.esearch)) ||
                /Search your deck for (?:a|up to \d+) (?:Basic )?Pokémon|Look at the top \d+ cards.*(?:Supporter|Pokémon)/i.test(c.e || "")){
              f |= 4;
            }
          }
        }
      }
      for (let i = 0; i < q; i++) arr.push(f);
    }
    const len = arr.length;
    if (len < 7){
      return {
        runs: nDeals, noBasicPct: 100, noSupPct: 100, noEnePct: 100,
        playablePct: 0, playableWithEnePct: 0, brickPct: 100, avgBasics: 0
      };
    }
    const work = arr.slice();
    let state = 0x51a7c3d1 >>> 0;
    let noBasic = 0, noSup = 0, noEne = 0, playable = 0, playableEne = 0, basicSum = 0;
    for (let r = 0; r < nDeals; r++){
      let bCnt = 0, hasSupOrSearch = false, hasEne = false;
      for (let i = 0; i < 7; i++){
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        const rnd = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        const j = i + ((rnd * (len - i)) | 0);
        const f = work[j];
        work[j] = work[i];
        work[i] = f;
        if (f & 1) bCnt++;
        if (f & 6) hasSupOrSearch = true;
        if (f & 8) hasEne = true;
      }
      basicSum += bCnt;
      if (bCnt === 0) noBasic++;
      if (!hasSupOrSearch) noSup++;
      if (!hasEne) noEne++;
      if (bCnt > 0 && hasSupOrSearch) playable++;
      if (bCnt > 0 && hasSupOrSearch && hasEne) playableEne++;
    }
    const pPlay = +((playable / nDeals) * 100).toFixed(1);
    return {
      runs: nDeals,
      noBasicPct: +((noBasic / nDeals) * 100).toFixed(1),
      noSupPct: +((noSup / nDeals) * 100).toFixed(1),
      noEnePct: +((noEne / nDeals) * 100).toFixed(1),
      playablePct: pPlay,
      playableWithEnePct: +((playableEne / nDeals) * 100).toFixed(1),
      brickPct: +(100 - pPlay).toFixed(1),
      avgBasics: +(basicSum / nDeals).toFixed(2)
    };
  }

  function _deckCtx(keys){
    const byName = _qtyByName(keys);
    let basicCount = 0, smallBasics = 0, energyCount = 0, supCount = 0, searchCount = 0;
    let gustCount = 0, retreatCount = 0, protectionCount = 0, dmgBoostCount = 0;
    let hasStage2 = false, hasEvo = false, hasNonExAttacker = false, hasExAttacker = false;
    const basicETypes = new Set();
    const attackers = [];
    const starK = (typeof LAB !== "undefined" && LAB && LAB.star) ? LAB.star : null;

    for (const [k, qRaw] of Object.entries(keys || {})){
      const q = Number(qRaw) || 0;
      if (q <= 0) continue;
      const c = _byKey(k);
      if (!c) continue;
      const nm = c.n || "";
      if (c.c === "P"){
        if (c.stage === "Basic"){
          basicCount += q;
          if ((c.hp || 0) <= 70) smallBasics += q;
        } else if (c.stage === "Stage 1"){
          hasEvo = true;
        } else if (c.stage === "Stage 2"){
          hasEvo = true;
          hasStage2 = true;
        }
        const dmg = _cardDmg(c);
        if (dmg > 0){
          attackers.push({ k, name: nm, dmg, isStar: k === starK, isEx: !!(c.ex || c.mega), stage: c.stage || "" });
          if (dmg >= 60){
            if (c.ex || c.mega) hasExAttacker = true;
            else hasNonExAttacker = true;
          }
        }
        if (/^(Shaymin|Klefki|Psyduck|Munkidori)$/.test(nm)) protectionCount += q;
        if (nm === "Latias ex") retreatCount += q;
      } else if (c.c === "E"){
        energyCount += q;
        if (c.basicE) basicETypes.add(c._etype || nm);
        if (nm === "Mist Energy") protectionCount += q;
      } else if (c.c === "T"){
        if (c.sub === "Supporter") supCount += q;
        if (/^(Buddy-Buddy Poffin|Poké Pad|Ultra Ball|Pokégear 3\.0|Dusk Ball|Precious Trolley)$/.test(nm)) searchCount += q;
        if (/^(Boss's Orders|Prime Catcher|Pokémon Catcher)$/.test(nm)) gustCount += q;
        if (/^(Switch|Air Balloon|Rescue Board|Prime Catcher)$/.test(nm)) retreatCount += q;
        if (/^(Battle Cage|Hero's Cape|Survival Brace|Neutralization Zone|Lillie's Pearl)$/.test(nm)) protectionCount += q;
        if (/^(Brave Bangle|Black Belt's Training|Maximum Belt|Gravity Mountain)$/.test(nm)) dmgBoostCount += q;
      }
    }

    attackers.sort((a, b) => (b.isStar - a.isStar) || (b.dmg - a.dmg));
    return {
      byName,
      hasName: (nm) => (byName[nm] || 0) > 0,
      qtyName: (nm) => byName[nm] || 0,
      basicCount,
      smallBasics,
      energyCount,
      basicEnergyTypes: basicETypes.size,
      supCount,
      searchCount,
      gustCount,
      retreatCount,
      protectionCount,
      dmgBoostCount,
      hasStage2,
      hasEvo,
      hasNonExAttacker,
      hasExAttacker,
      attackers
    };
  }

  function diagnoseDeck(keys){
    const kMap = keys || {};
    const cred = (typeof labCredibility === "function")
      ? labCredibility(kMap)
      : { total: _total(kMap), full: _total(kMap), partial: 0, raw: 0, pct: 100, grade: "high", issues: [] };
    const senseRaw = _senseMap(kMap);
    const senseIssues = [...senseRaw.entries()].map(([k, why]) => ({ k, name: _cardName(k), why }));

    const hc = (typeof labHandCompare === "function") ? labHandCompare(kMap, kMap, 800) : null;
    const brickStats = _handBrickStats(kMap, 800);
    if (hc && hc.a){
      brickStats.noBasicPct = hc.a.mulliganPct;
      brickStats.avgBasics = hc.a.avgBasics;
    }

    const ctx = _deckCtx(kMap);
    const mainAtk = ctx.attackers[0] || null;
    const bestDmg = mainAtk ? mainAtk.dmg : 0;

    let maxBoost = 0;
    if (ctx.hasName("Brave Bangle") && ctx.hasNonExAttacker) maxBoost += 30;
    if (ctx.hasName("Black Belt's Training")) maxBoost = Math.max(maxBoost, 40);
    if (ctx.hasName("Maximum Belt")) maxBoost = Math.max(maxBoost, 50);
    const pingReach = (ctx.hasName("Munkidori") && ctx.hasName("Basic Darkness Energy") ? 30 : 0) +
      (ctx.hasName("Gravity Mountain") ? 30 : 0);

    const thresholds = META_HP_TARGETS.map(hp => {
      const gap = hp - bestDmg;
      const boostedGap = hp - (bestDmg + maxBoost + pingReach);
      let status = "ok";
      if (bestDmg === 0) status = "unknown";
      else if (gap > 0 && gap <= 30) status = "near";
      else if (gap > 30) status = "short";
      return { hp, dmg: bestDmg, gap, boostedGap, status };
    });

    const nearMisses = thresholds.filter(t => t.status === "near");
    const symptoms = [];
    const addSym = (group, severity, code, title, detail) => {
      symptoms.push({ group, severity, code, title, detail });
    };

    if (brickStats.noBasicPct >= 15 || ctx.basicCount < 7){
      addSym("konsystencja", 3, "low_basics", "Wysokie ryzyko mulliganu", `Brak Basiców w ${brickStats.noBasicPct}% rozdań (${ctx.basicCount} Basiców).`);
    }
    if (brickStats.noSupPct >= 25 || ctx.supCount < 8){
      addSym("konsystencja", 3, "low_sup", "Za mało Supporterów / szukania", `Brak Supportera lub szukania T1 w ${brickStats.noSupPct}% rozdań (${ctx.supCount} Supporterów).`);
    }
    if (brickStats.noEnePct >= 30 || ctx.energyCount < 6){
      addSym("konsystencja", 2, "low_ene", "Ryzyko braku Energii T1", `Brak Energii w ręce startowej w ${brickStats.noEnePct}% rozdań (${ctx.energyCount} Energii).`);
    }
    if (ctx.searchCount < 5){
      addSym("konsystencja", 2, "low_search", "Niskie wyszukiwanie Pokémonów", `Tylko ${ctx.searchCount} kart wyszukiwania (Poffin/Poké Pad/Ultra Ball).`);
    }
    if (nearMisses.length > 0){
      const exList = nearMisses.map(t => `${t.hp} HP (brakuje ${t.gap} dmg)`).join(", ");
      const sev = nearMisses.some(t => t.boostedGap > 0) ? 3 : 2;
      addSym("progi_hp", sev, "hp_gap", "Brakuje 10–30 dmg do progów mety", `${mainAtk ? mainAtk.name : "Atak"} (${bestDmg} dmg) nie osiąga: ${exList}.`);
    }
    if (ctx.gustCount < 2){
      addSym("gust", 3, "low_gust", "Słaba kontrola celów (gust)", `Tylko ${ctx.gustCount} kart typu Boss's Orders / Prime Catcher.`);
    }
    if (ctx.hasStage2 && (ctx.qtyName("Rare Candy") + ctx.qtyName("Dawn") + ctx.qtyName("Hilda") < 4)){
      addSym("ewolucja", 3, "slow_evo", "Wolna linia ewolucji Stage 2", "Mało kart przyspieszających ewolucję (Rare Candy / Dawn / Hilda).");
    } else if (ctx.hasEvo && ctx.searchCount < 6){
      addSym("ewolucja", 2, "evo_search", "Ewolucja bez wystarczającego szukania", "Dodaj Ultra Ball / Poké Pad / Dawn, żeby częściej trafiać ewolucje.");
    }
    if (ctx.retreatCount < 2){
      addSym("ochrona", 2, "low_switch", "Mało opcji ucieczki / mobilności", `Tylko ${ctx.retreatCount} kart typu Switch / Air Balloon / Latias ex.`);
    }
    if (ctx.protectionCount < 1 && ctx.smallBasics >= 3){
      addSym("ochrona", 1, "low_protect", "Brak ochrony Ławki", "Brak Battle Cage / Hero's Cape / Mist Energy / Munkidori przy małych Basicach.");
    }

    symptoms.sort((a, b) => b.severity - a.severity);
    const targetGroups = [];
    for (const s of symptoms){
      if (!targetGroups.includes(s.group)) targetGroups.push(s.group);
    }

    const prior = metaPrior(kMap);
    return {
      cred,
      senseIssues,
      hand: brickStats,
      thresholds,
      nearMisses,
      mainAttacker: mainAtk,
      bestDmg,
      counts: {
        basics: ctx.basicCount,
        supporters: ctx.supCount,
        search: ctx.searchCount,
        energy: ctx.energyCount,
        gust: ctx.gustCount,
        retreat: ctx.retreatCount,
        protection: ctx.protectionCount
      },
      symptoms,
      targetGroups,
      archetype: {
        count: prior.archetypeCount,
        names: prior.archetypeNames,
        corpusSize: prior.corpusSize,
        hasMeta36: prior.hasMeta36
      }
    };
  }

  /* ---------- D. Auto Soft-Lock kart z LAB.eff.todo ---------- */
  function softLockTodo(keys, locks){
    const baseLocks = locks || {};
    const merged = Object.assign({}, baseLocks);
    const allTodoKeys = [];
    const protectedKeys = [];
    const blockedNamesSet = new Set();
    let todoCopies = 0;
    let protectedCopies = 0;

    for (const [k, qRaw] of Object.entries(keys || {})){
      const q = Number(qRaw) || 0;
      if (q <= 0) continue;
      if (!_isTodo(k)) continue;
      allTodoKeys.push(k);
      todoCopies += q;
      blockedNamesSet.add(_cardName(k));
      if (!baseLocks[k]){
        merged[k] = true;
        protectedKeys.push(k);
        protectedCopies += q;
      }
    }

    const blockedNames = [...blockedNamesSet].sort();
    const kopiiTxt = todoCopies === 1 ? "1 kopię" : (todoCopies < 5 ? `${todoCopies} kopie` : `${todoCopies} kopii`);
    const message = todoCopies > 0
      ? `Ochroniono ${kopiiTxt} kart bez pełnego efektu w Gym (${blockedNames.join(", ")}).`
      : "";

    return {
      locks: merged,
      protectedKeys,
      allTodoKeys,
      protectedCopies,
      todoCopies,
      blockedNames,
      message
    };
  }

  /* ---------- C. Mutacje pakietowe (TECH_PACKAGES) ---------- */
  function packageMutants(keys, locks, n, opts){
    const count = Math.max(0, Math.floor(Number(n) || 0));
    if (!count) return [];
    const o = opts || {};
    const base = keys || {};
    const effLocks = Object.assign({}, locks || {});
    const tabu = o.tabu instanceof Set ? o.tabu : new Set();
    const onlyOk = o.onlyOk !== false && (typeof LAB !== "undefined" && LAB ? LAB.onlyOk !== false : true);
    const catOkFn = typeof o.catOk === "function" ? o.catOk : (() => true);
    const markOkFn = typeof o.markOk === "function"
      ? o.markOk
      : ((c) => (typeof labMarkOk === "function" ? labMarkOk(c) : true));
    const preferGroups = Array.isArray(o.preferGroups) ? o.preferGroups : [];

    const corpus = _getCorpus();
    const prior = o.prior || metaPrior(base);
    const ctx = _deckCtx(base);
    const bad0 = _senseMap(base);
    const out = [];
    const seen = new Set([_sig(base)]);

    const removable = Object.entries(base)
      .filter(([k, q]) => q > 0 && !effLocks[k] && catOkFn(k))
      .map(([k, q]) => ({ k, q, w: prior.scoreOf(k).weight || 0 }));
    if (!removable.length) return out;

    const candidates = [];
    for (const pkg of TECH_PACKAGES){
      if (typeof pkg.cond === "function" && !pkg.cond(ctx)) continue;
      const resolved = [];
      let valid = true;
      let hasAce = false;
      for (const spec of pkg.cards){
        let k = null;
        // Preferuj klucz już obecny w talii dla tej samej nazwy karty (np. konkretny wariant Ultra Ball).
        for (const [bk, bq] of Object.entries(base)){
          if (bq > 0 && _normName(_cardName(bk)) === _normName(spec.name)){ k = bk; break; }
        }
        if (!k) k = _keyForName(spec.name, corpus.nameMap);
        if (!k){ valid = false; break; }
        const c = _byKey(k);
        if (!c){ valid = false; break; }
        if (onlyOk && _isTodo(k)){ valid = false; break; }
        if (!catOkFn(k) || !markOkFn(c)){ valid = false; break; }
        if (effLocks[k]){ valid = false; break; }
        if (c.ace) hasAce = true;
        resolved.push({ k, name: c.n, qty: spec.qty, c });
      }
      if (!valid || !resolved.length) continue;
      const prefIdx = preferGroups.indexOf(pkg.group);
      const priority = prefIdx >= 0 ? (10 - prefIdx) : 1;
      candidates.push({ pkg, resolved, hasAce, priority });
    }

    if (!candidates.length) return out;
    // Stabilna rotacja priorytetowa: pakiety trafiające w objawy diagnozy idą najpierw.
    candidates.sort((a, b) => b.priority - a.priority);

    let seed = 0x2f6e2b1 ^ _sig(base).length;
    const rng = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const maxTries = Math.max(count * 25, candidates.length * 6);
    for (let attempt = 0; out.length < count && attempt < maxTries; attempt++){
      const entry = candidates[attempt % candidates.length];
      const v = Object.assign({}, base);
      const addedKeys = [];
      for (const it of entry.resolved){
        for (let i = 0; i < it.qty; i++){
          // Nie przekraczaj limitu 4 kopii tej samej nazwy (poza Basic Energy).
          if (!it.c.basicE){
            let curByName = 0;
            for (const [kk, qq] of Object.entries(v)){
              const cc = _byKey(kk);
              if (cc && cc.n === it.c.n) curByName += qq;
            }
            if (curByName >= 4) continue;
          }
          v[it.k] = (v[it.k] || 0) + 1;
          addedKeys.push(it.k);
        }
      }
      if (!addedKeys.length) continue;

      const addedSet = new Set(addedKeys);
      const removedKeys = [];
      let needRem = addedKeys.length;

      // Jeśli pakiet zawiera ACE SPEC, a talia ma już odblokowaną inną ACE SPEC, wyrzuć ją najpierw.
      if (entry.hasAce){
        for (const [k, q] of Object.entries(v)){
          if (needRem <= 0) break;
          if (q <= 0 || addedSet.has(k) || effLocks[k] || !catOkFn(k)) continue;
          const c = _byKey(k);
          if (c && c.ace){
            v[k]--;
            if (!v[k]) delete v[k];
            removedKeys.push(k);
            needRem--;
          }
        }
      }

      // Wybieraj najsłabsze wg meta prior (z lekkim losowaniem dla różnorodności).
      let innerGuard = 0;
      while (needRem > 0 && innerGuard++ < 20){
        const poolRem = Object.entries(v)
          .filter(([k, q]) => q > 0 && !addedSet.has(k) && !effLocks[k] && catOkFn(k))
          .map(([k, q]) => {
            const c = _byKey(k);
            const wt = prior.scoreOf(k).weight || 0;
            const keepPenalty = (c && c.c === "P" && c.stage === "Basic") ? 0.5 : 0;
            return { k, score: (1 / (0.2 + wt + keepPenalty)) * (0.65 + rng() * 0.7) };
          });
        if (!poolRem.length) break;
        poolRem.sort((a, b) => b.score - a.score);
        const pick = poolRem[Math.min(poolRem.length - 1, Math.floor(rng() * Math.min(3, poolRem.length)))].k;
        v[pick]--;
        if (!v[pick]) delete v[pick];
        removedKeys.push(pick);
        needRem--;
      }

      if (removedKeys.length !== addedKeys.length) continue;
      const sig = _sig(v);
      if (seen.has(sig) || tabu.has(sig)) continue;
      if (!_isLegalPair(base, v, effLocks)) continue;

      const badAfter = _senseMap(v);
      let badNew = null;
      for (const [k, why] of badAfter){
        if (!bad0.has(k)){ badNew = [k, why]; break; }
      }
      if (badNew){
        if (o.senseRej && o.senseRej.rej != null){
          o.senseRej.rej++;
          if (o.senseRej.ex && o.senseRej.ex.length < 5 && !o.senseRej.ex.some(x => x[0] === badNew[0])){
            o.senseRej.ex.push(badNew);
          }
        }
        continue;
      }

      seen.add(sig);
      const ch = addedKeys.map((a, idx) => [removedKeys[idx], a]);
      out.push({
        keys: v,
        ch,
        sig,
        pkg: entry.pkg.id,
        pkgName: entry.pkg.name,
        group: entry.pkg.group
      });
    }
    return out;
  }

  /* ---------- E. Czytelne wyjaśnienie rekomendacji ---------- */
  function explainSwap(baseKeys, candKeys, stats){
    const st = stats || {};
    const prior = st.prior || metaPrior(baseKeys);
    const cls = classifySwap(baseKeys, candKeys, st, prior);
    const parts = [];

    if (cls.tag === "ostroznie"){
      const weakNames = cls.biasWarn.removedWeak.map(x => x.name).join(", ");
      parts.push(`Usuwa kartę z niepełnym efektem w Gym (${weakNames}) — wynik może wynikać z asymetrii silnika`);
    } else if (cls.tag === "potwierdzona"){
      if (cls.archetypeCount > 0){
        parts.push(`Potwierdzona w ${cls.metaPct}% podobnych talii turniejowych`);
      } else {
        parts.push(`Potwierdzona globalnie w ${cls.globalPct}% talii turniejowych`);
      }
    } else if (cls.tag === "eksperyment"){
      parts.push("0% w podobnych taliach turniejowych (eksperyment bota — sprawdź ręcznie)");
    } else {
      parts.push("Zmiana bez potwierdzonego zysku w Gym");
    }

    let handDelta = null;
    if (typeof labHandCompare === "function"){
      try {
        const hc = labHandCompare(baseKeys, candKeys, 600);
        handDelta = hc && hc.delta ? hc.delta : null;
      } catch(e){}
    }
    if (handDelta){
      if (handDelta.basicSupPct >= 1.5){
        parts.push(`poprawia spójność ręki T1 (+${Math.round(handDelta.basicSupPct)} pp)`);
      } else if (handDelta.basicSupPct <= -1.5){
        parts.push(`obniża spójność ręki T1 (−${Math.round(Math.abs(handDelta.basicSupPct))} pp)`);
      }
      if (handDelta.mulliganPct <= -1.0){
        parts.push(`zmniejsza ryzyko mulliganu (−${Math.abs(handDelta.mulliganPct).toFixed(1).replace(".", ",")} pp)`);
      } else if (handDelta.mulliganPct >= 1.0){
        parts.push(`zwiększa ryzyko mulliganu (+${handDelta.mulliganPct.toFixed(1).replace(".", ",")} pp)`);
      }
    }

    if (st.pkgName){
      parts.push(`pakiet: ${st.pkgName}`);
    }
    const diff = _diffList(baseKeys, candKeys);
    const removedTodo = diff.removed.some(it => _isTodo(it.k));
    if (st.softLocked && !removedTodo){
      parts.push("chroni karty bez pełnego efektu");
    }

    return {
      text: parts.join(" · "),
      tag: cls.tag,
      label: cls.label,
      badgeCls: cls.badgeCls,
      metaPct: cls.metaPct,
      globalPct: cls.globalPct,
      biasWarn: cls.biasWarn,
      handDelta
    };
  }

  /* ---------- render HTML diagnozy ---------- */
  function diagnoseHtml(keys, softLockInfo){
    if (!keys) return "";
    const d = diagnoseDeck(keys);
    const sl = softLockInfo || (typeof LAB !== "undefined" && LAB && LAB.softLockTodo ? softLockTodo(keys, LAB.locks) : null);
    const credCls = d.cred.grade === "high" ? "ok" : (d.cred.grade === "mid" ? "labv3-mid-t" : "bad");
    const hpHtml = d.thresholds.map(t => {
      if (t.status === "ok") return `<span class="ok">${t.hp}✓</span>`;
      if (t.status === "near") return `<span class="labv3-mid-t">${t.hp} (−${t.gap})</span>`;
      if (t.status === "short") return `<span class="bad">${t.hp} (−${t.gap})</span>`;
      return `<span>${t.hp}?</span>`;
    }).join(" · ");

    const archLine = d.archetype.count > 0
      ? `Archetyp: <b>${d.archetype.count}</b> ${d.archetype.count === 1 ? "podobna talia" : "podobnych talii"} (${_esc(d.archetype.names.join(", "))}) · baza: ${d.archetype.corpusSize}${d.archetype.hasMeta36 ? " (Limitless 36)" : " (meta)"}`
      : `Archetyp własny (brak bliskiego odpowiednika w ${d.archetype.corpusSize} taliach turniejowych)`;

    const symHtml = d.symptoms.length
      ? `<ul class="labv3-syms">${d.symptoms.slice(0, 5).map(s =>
          `<li class="labv3-sym sev-${s.severity}"><span class="labv3-grp">${_esc(GROUP_PL[s.group] || s.group)}</span> <b>${_esc(s.title)}:</b> ${_esc(s.detail)}</li>`
        ).join("")}</ul>`
      : `<p class="hint" style="font-size:12.5px;margin:4px 0 0">Brak krytycznych braków — dobra baza pod optymalizację.</p>`;

    const slHtml = sl && sl.message
      ? `<p class="labv3-sl">🛡 ${_esc(sl.message)}</p>`
      : "";

    return `<div class="gres labv3-diag">
      <div class="labrh"><b>📊 Diagnoza talii (Deck Lab v3)</b><small class="hint">${archLine}</small></div>
      <div class="labv3-grid">
        <div class="labv3-stat"><small>Wiarygodność silnika</small><b class="${credCls}">${d.cred.pct}%</b><span>${d.cred.partial ? `częściowych: ${d.cred.partial}` : "pełne: " + d.cred.full}${d.cred.raw ? ` · todo: ${d.cred.raw}` : ""}</span></div>
        <div class="labv3-stat"><small>Brick T1 (B / S / E)</small><b>${d.hand.noBasicPct}% / ${d.hand.noSupPct}% / ${d.hand.noEnePct}%</b><span>brak Basiców / Sup / Energii</span></div>
        <div class="labv3-stat"><small>Ręka grywalna T1</small><b class="${d.hand.playablePct >= 65 ? "ok" : "labv3-mid-t"}">${d.hand.playablePct}%</b><span>śr. Basiców: ${d.hand.avgBasics}</span></div>
        <div class="labv3-stat"><small>Progi HP (max ${d.bestDmg} dmg)</small><b>${hpHtml}</b><span>${d.mainAttacker ? _esc(d.mainAttacker.name) : "brak atakującego"}</span></div>
      </div>
      ${symHtml}
      ${slHtml}
    </div>`;
  }

  const LABV3 = {
    TECH_PACKAGES,
    META_HP_TARGETS,
    GROUP_PL,
    metaPrior,
    classifySwap,
    diagnoseDeck,
    diagnoseHtml,
    packageMutants,
    softLockTodo,
    explainSwap,
    isTodo: _isTodo,
    setT36,
    loadMeta36
  };

  root.LABV3 = LABV3;
  if (typeof window !== "undefined" && window !== root) window.LABV3 = LABV3;
})(typeof window !== "undefined" ? window : globalThis);
