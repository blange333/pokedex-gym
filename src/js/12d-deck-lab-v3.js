/* ======================= Deck Lab v3: zero-hardcoding synergy discovery (PMI/Lift + semantyka CARDS), dynamiczne progi HP, diagnoza i soft-lock ======================= */
/* Samodzielny moduł ładowany zaraz po 12c-deck-lab-ab.js; eksportuje window.LABV3. */
(function(root){
  "use strict";

  const ENERGY_SYM = {
    G: "Grass", R: "Fire", W: "Water", L: "Lightning",
    P: "Psychic", F: "Fighting", D: "Darkness", M: "Metal"
  };
  const ALL_SYM = Object.assign({ N: "Dragon", C: "Colorless" }, ENERGY_SYM);

  const GROUP_PL = {
    konsystencja: "konsystencja",
    progi_hp: "progi HP",
    gust: "gust",
    ochrona: "ochrona",
    ewolucja: "ewolucja"
  };

  const ROLE_KEYS = ["konsystencja", "gust", "disruption", "recovery", "switch"];

  let _t36Cache = Array.isArray(root.LABV3_T36) ? root.LABV3_T36 : null;
  let _t36Promise = null;
  let _t36Done = Array.isArray(root.LABV3_T36);

  let _corpusCache = null;
  let _corpusStamp = "";
  let _metaPkgCache = null;
  let _metaPkgStamp = "";
  let _rolePoolCache = null;
  let _rolePoolStamp = "";
  let _hpBenchCache = null;
  let _hpBenchStamp = "";

  function _invalidateCaches(){
    _corpusCache = null;
    _corpusStamp = "";
    _metaPkgCache = null;
    _metaPkgStamp = "";
    _rolePoolCache = null;
    _rolePoolStamp = "";
    _hpBenchCache = null;
    _hpBenchStamp = "";
  }

  /* ---------- pomocnicze ---------- */
  function _esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function _hashStr(s){
    let h = 2166136261 >>> 0;
    const str = String(s || "");
    for (let i = 0; i < str.length; i++){
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function _byKey(k){
    if (typeof BYKEY !== "undefined" && BYKEY && BYKEY[k]) return BYKEY[k];
    if (typeof CARDS !== "undefined" && Array.isArray(CARDS)){
      for (let i = 0; i < CARDS.length; i++){
        if (CARDS[i] && CARDS[i].k === k) return CARDS[i];
      }
    }
    return null;
  }

  function _allCatalogCards(){
    const out = [];
    const seen = new Set();
    if (typeof BYKEY !== "undefined" && BYKEY){
      for (const [k, c] of Object.entries(BYKEY)){
        if (!c || !c.n) continue;
        const ck = c.k || k;
        if (seen.has(ck)) continue;
        seen.add(ck);
        out.push({ k: ck, c });
      }
    }
    if (typeof CARDS !== "undefined" && Array.isArray(CARDS)){
      for (const c of CARDS){
        if (!c || !c.n || !c.k) continue;
        if (seen.has(c.k)) continue;
        seen.add(c.k);
        out.push({ k: c.k, c });
      }
    }
    return out;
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

  function _canonName(name){
    const raw = String(name || "").trim();
    return _basicEnergyAlias(raw) || raw;
  }

  function _cardText(c){
    if (!c) return "";
    if (c.c === "P"){
      const abTx = Array.isArray(c.ab)
        ? c.ab.map(a => a ? String(a.e || "") : "").filter(Boolean).join("\n")
        : "";
      return abTx || String(c._sup || "");
    }
    return String(c.e || c._sup || "");
  }

  function _abilityEnergyTypes(c){
    const out = new Set();
    if (!c || c.c !== "P" || !Array.isArray(c.ab)) return out;
    for (const a of c.ab){
      const tx = a && a.e ? String(a.e) : "";
      for (const m of tx.matchAll(/\{([GRWLPFDM])\}/g)){
        if (ENERGY_SYM[m[1]]) out.add(ENERGY_SYM[m[1]]);
      }
    }
    return out;
  }

  function _cardOwner(c){
    if (!c || c.c !== "P") return "";
    if (c._owner) return String(c._owner);
    const m = String(c.n || "").match(/^((?:Team )?[A-Z][\w.]*'s) /);
    return m ? m[1] : "";
  }

  function _cardScoreForDedup(c){
    if (!c) return 0;
    let s = 0;
    if (c.basicE) s += 10;
    if (c.e && String(c.e).trim()) s += 4;
    if (Array.isArray(c.ab) && c.ab.some(a => a && a.e)) s += 3;
    if (Array.isArray(c.at) && c.at.some(a => a && (a.d || a.e))) s += 2;
    if (c.hp) s += 1;
    if (c._S && Object.keys(c._S).length) s += 2;
    return s;
  }

  function _buildNameMap(){
    const map = new Map();
    for (const { k, c } of _allCatalogCards()){
      const nm = _normName(c.n);
      if (!map.has(nm)){
        map.set(nm, k);
      } else {
        const prevC = _byKey(map.get(nm));
        if (_cardScoreForDedup(c) > _cardScoreForDedup(prevC)) map.set(nm, k);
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
      const canon = _canonName(rawName);
      let k = null;
      if (typeof findPid === "function" && typeof PRINTS !== "undefined" && PRINTS){
        try {
          const pid = findPid(rawName, code, num);
          if (pid && PRINTS[pid] && PRINTS[pid].k && _byKey(PRINTS[pid].k)) k = PRINTS[pid].k;
        } catch(e){}
      }
      if (!k) k = _keyForName(canon, nameMap);
      const dispName = k ? _canonName(_cardName(k)) : canon;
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
      const nm = _canonName(_cardName(k));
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
    if (typeof labBroken === "function"){
      try { return !!labBroken(c); } catch(e){}
    }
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

  function _markOkFn(opts){
    if (opts && typeof opts.markOk === "function") return opts.markOk;
    return (c) => {
      if (typeof labMarkOk === "function"){
        try { return !!labMarkOk(c); } catch(e){ return true; }
      }
      return true;
    };
  }

  function _onlyOkFlag(opts){
    if (opts && typeof opts.onlyOk === "boolean") return opts.onlyOk;
    return (typeof LAB !== "undefined" && LAB) ? LAB.onlyOk !== false : true;
  }

  function _rotationStamp(){
    const noM = (typeof LAB !== "undefined" && LAB && LAB.noMarks)
      ? [...LAB.noMarks].sort().join(",")
      : "";
    const effTodo = (typeof LAB !== "undefined" && LAB && LAB.eff && LAB.eff.todo)
      ? Object.keys(LAB.eff.todo).sort().join(",")
      : "";
    const onlyOk = _onlyOkFlag(null) ? "1" : "0";
    return `${noM}|${onlyOk}|${_hashStr(effTodo)}`;
  }

  function _catalogStamp(){
    const cards = _allCatalogCards();
    let acc = "";
    for (let i = 0; i < cards.length; i += Math.max(1, Math.floor(cards.length / 12))){
      acc += cards[i].k + ":" + cards[i].c.n + ";";
    }
    return `${cards.length}|${_hashStr(acc)}|${_rotationStamp()}`;
  }

  function _deckArraySig(arr){
    if (!Array.isArray(arr) || !arr.length) return "0";
    let s = arr.length + ":";
    for (let i = 0; i < arr.length; i++){
      const d = arr[i];
      if (!d) continue;
      s += (d.id || d.name || "") + "#" + (d.lists || 0) + "#" + (Array.isArray(d.list) ? d.list.length : 0) + ",";
    }
    return _hashStr(s);
  }

  function _median(values){
    if (!values || !values.length) return 1;
    const sorted = values.slice().sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    if (sorted.length % 2 === 1) return sorted[mid];
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }

  function _weightedQuantile(samples, p){
    if (!samples.length) return 0;
    const totalW = samples.reduce((s, x) => s + x.w, 0);
    if (totalW <= 0) return 0;
    const target = totalW * p;
    let acc = 0;
    for (const x of samples){
      acc += x.w;
      if (acc >= target) return Math.round(x.v / 10) * 10;
    }
    return Math.round(samples[samples.length - 1].v / 10) * 10;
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

  /* Ogólna reguła bez nazw kart: jeśli Pokémon w talii ma symbol Energii {X} w tekście Zdolności (ab), typ X jest traktowany jako potrzebny. */
  function _senseMap(keys){
    let bad = new Map();
    if (typeof labSense === "function"){
      try {
        bad = new Map(labSense(keys));
      } catch(e){ bad = new Map(); }
    }
    const abNeed = new Set();
    for (const [k, qRaw] of Object.entries(keys || {})){
      if ((Number(qRaw) || 0) <= 0) continue;
      const c = _byKey(k);
      if (!c || c.c !== "P") continue;
      for (const ty of _abilityEnergyTypes(c)) abNeed.add(ty);
    }
    if (abNeed.size){
      for (const [k, why] of [...bad.entries()]){
        const c = _byKey(k);
        if (!c || !c.basicE) continue;
        const et = c._etype || (String(c.n || "").match(/Basic (\w+) Energy/i) || [])[1];
        if (et && abNeed.has(et) && String(why).includes(et)) bad.delete(k);
      }
    }
    return bad;
  }

  let _currentBase = null;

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

  /* ---------- semantyczna klasyfikacja pojedynczej karty (ZERO nazw kart) ---------- */
  function _classifyCard(c){
    const roles = new Set();
    const meta = {
      dmgBoost: 0,
      boostNonRuleBox: false,
      boostOnlyType: "",
      boostOnlyOwner: "",
      boostOnlyVsEx: false,
      hpCut: 0,
      pingDmg: 0,
      search: false,
      evoSkip: false,
      evoSearch: false,
      protection: false,
      retreatFree: false,
      teraSynergy: false,
      megaSynergy: false
    };
    if (!c) return { roles, meta };
    const S = c._S || {};
    const cRoles = Array.isArray(c._roles) ? c._roles : [];
    const tx = _cardText(c);

    if (c.c === "E"){
      if (/prevent all effects of attacks/i.test(tx) || /takes? \d+ less damage/i.test(tx)){
        meta.protection = true;
      }
      const em = tx.match(/do (\d+) more damage/i);
      if (em) meta.dmgBoost = +em[1];
      return { roles, meta };
    }

    if (c.c === "P"){
      if (/have no Retreat Cost|Retreat Cost.*(?:is )?(?:\{C\}+|\d+) less/i.test(tx)){
        meta.retreatFree = true;
        roles.add("switch");
      }
      const pm = tx.match(/move up to (\d+) damage counters/i);
      if (pm){
        meta.pingDmg = (+pm[1]) * 10;
        meta.protection = true;
      }
      if (/lose all Abilities|prevent all damage counters.*(?:Benched|bench)|prevent all effects of attacks|takes? \d+ less damage/i.test(tx)){
        meta.protection = true;
      }
      if (cRoles.includes("searchP") || S.search || S.tutor || S.dig){
        meta.search = true;
        roles.add("konsystencja");
      }
      if (cRoles.includes("draw") || S.draw){
        roles.add("konsystencja");
      }
      if (cRoles.includes("gust") || /switch(?: in)? 1 of your opponent's Benched Pokémon/i.test(tx)){
        roles.add("gust");
      }
      if (cRoles.includes("recover") || S.recover || S.reshuf){
        roles.add("recovery");
      }
      if (/(?:each player|your opponent) shuffles their hand/i.test(tx)){
        roles.add("disruption");
      }
      if (/Tera Pokémon/i.test(tx)) meta.teraSynergy = true;
      if (/Mega Evolution Pokémon/i.test(tx)) meta.megaSynergy = true;
      return { roles, meta };
    }

    // Trainer (Item / Supporter / Tool / Stadium)
    if (cRoles.includes("gust") || /switch(?: in)? 1 of your opponent's Benched Pokémon/i.test(tx)){
      roles.add("gust");
    }
    if (/(?:each player|your opponent) shuffles their hand/i.test(tx) ||
        /your opponent discards cards from their hand until/i.test(tx)){
      roles.add("disruption");
    }
    if (cRoles.includes("recover") || S.recover || S.reshuf ||
        /from your discard pile into your (?:hand|deck)/i.test(tx)){
      roles.add("recovery");
    }
    if (cRoles.includes("switch") ||
        /switch your Active Pokémon|have no Retreat Cost|Retreat Cost.*(?:is )?(?:\{C\}+|\d+) less/i.test(tx)){
      roles.add("switch");
      if (/have no Retreat Cost|Retreat Cost.*(?:is )?(?:\{C\}+|\d+) less/i.test(tx)) meta.retreatFree = true;
    }

    const isSearch = cRoles.includes("searchP") || cRoles.includes("searchE") ||
      !!(S.search || S.tutor || S.dig || S.esearch) ||
      /search your deck for (?:a|an|up to \d+|any number of) (?:[^.,]*?)(?:Pokémon|Supporter|Trainer|Item|Energy)/i.test(tx) ||
      /look at the top \d+ cards of your deck.*(?:Supporter|Pokémon|Trainer|hand)/i.test(tx);
    const isDraw = cRoles.includes("draw") || !!S.draw ||
      /(?<!opponent )(?<!they )\bdraws? (?:\d+|a) cards?\b|shuffle your hand into your deck.*draw \d+|draw cards until/i.test(tx);
    if (isSearch){
      meta.search = true;
      roles.add("konsystencja");
    } else if (isDraw){
      roles.add("konsystencja");
    }

    if (S.candy || /skipping (?:the )?Stage 1|skip Stage 1|put (?:that|a) Stage 2 (?:card|Pokémon).*(?:onto|evolve)/i.test(tx)){
      meta.evoSkip = true;
    }
    if ((S.search && (S.search.evo || S.search.dawn || S.search.st === "Stage 1" || S.search.st === "Stage 2")) ||
        /search your deck for.*(?:Evolution Pokémon|Stage 1 Pokémon|Stage 2 Pokémon)/i.test(tx)){
      meta.evoSearch = true;
    }

    const dm = tx.match(/do (\d+) more damage/i);
    if (dm){
      meta.dmgBoost = +dm[1];
    } else if (S.buff && S.buff.n){
      meta.dmgBoost = +S.buff.n;
    }
    if (meta.dmgBoost > 0){
      meta.boostNonRuleBox = /doesn't have a Rule Box|don't have a Rule Box/i.test(tx) || !!(S.buff && S.buff.noRB);
      meta.boostOnlyVsEx = /Active Pokémon ex\b/i.test(tx) || !!(S.buff && S.buff.ex);
      const tm = tx.match(/your \{([GRWLPFDMN])\} Pokémon/i) || tx.match(/the \{([GRWLPFDMN])\} Pokémon/i);
      if (tm && ALL_SYM[tm[1]]) meta.boostOnlyType = ALL_SYM[tm[1]];
      else if (S.buff && S.buff.type) meta.boostOnlyType = S.buff.type;
      const om = tx.match(/((?:Team )?[A-Z][\w.]*'s) Pokémon/);
      if (om) meta.boostOnlyOwner = om[1];
    }

    const hm = tx.match(/gets -(\d+) HP/i);
    if (hm) meta.hpCut = +hm[1];

    if (/prevent all damage counters.*(?:Benched|bench)|prevent all effects of attacks|gets \+\d+ HP|takes? 1 fewer Prize card|prevent all damage done to.*Benched/i.test(tx)){
      meta.protection = true;
    }
    if (/Tera Pokémon/i.test(tx) || (S.search && S.search.tera)) meta.teraSynergy = true;
    if (/Mega Evolution Pokémon/i.test(tx) || (S.search && S.search.mega)) meta.megaSynergy = true;

    return { roles, meta };
  }

  function _inferPackageGroup(cardsSpec){
    const counts = { progi_hp: 0, gust: 0, ewolucja: 0, ochrona: 0, konsystencja: 0 };
    for (const sp of cardsSpec){
      const c = sp.c || _byKey(sp.k);
      if (!c) continue;
      const { roles, meta } = _classifyCard(c);
      if (meta.dmgBoost > 0 || meta.hpCut > 0) counts.progi_hp += 3;
      if (roles.has("gust")) counts.gust += 3;
      if (meta.evoSkip || meta.evoSearch) counts.ewolucja += 3;
      if (meta.protection || roles.has("switch") || roles.has("disruption")) counts.ochrona += 2;
      if (roles.has("konsystencja") || roles.has("recovery")) counts.konsystencja += 1;
    }
    let best = "konsystencja", bestV = 0;
    for (const g of ["progi_hp", "gust", "ewolucja", "ochrona", "konsystencja"]){
      if (counts[g] > bestV){ best = g; bestV = counts[g]; }
    }
    return best;
  }

  /* ---------- ładowanie 36 talii turniejowych ---------- */
  function setT36(list){
    _t36Cache = Array.isArray(list) ? list.filter(d => d && Array.isArray(d.list) && d.list.length > 0) : [];
    _t36Done = true;
    _invalidateCaches();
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
    const catSig = _catalogStamp();
    const stamp = `${_deckArraySig(metaDecks)}|${_deckArraySig(tDecks)}|${_deckArraySig(t36)}|${catSig}`;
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
    const useDenom = Math.max(1, metaDecks.length || decks.length || 1);
    for (const [nm, pair] of Object.entries(rawUse)){
      const cnt = Array.isArray(pair) ? Number(pair[0]) || 0 : Number(pair) || 0;
      const avg = Array.isArray(pair) && pair.length > 1 ? Number(pair[1]) || 1 : 1;
      const canon = _canonName(nm);
      useRates.set(canon, { useRate: Math.min(1, cnt / useDenom), avgQty: avg, count: cnt });
    }

    _corpusCache = { decks, globalCounts, globalQty, useRates, nameMap, hasMeta36: t36.length > 0, stamp };
    _corpusStamp = stamp;
    return _corpusCache;
  }

  /* ---------- 1. Dynamiczne progi HP z bieżącej mety ---------- */
  function metaHpBenchmarks(){
    const corpus = _getCorpus();
    if (_hpBenchCache && _hpBenchStamp === corpus.stamp) return _hpBenchCache.slice();

    const samples = [];
    for (const rec of corpus.decks){
      const w = Math.max(1, rec.lists || 1);
      const attackers = [];
      for (const [nm, q] of Object.entries(rec.byName)){
        if (q <= 0) continue;
        const k = _keyForName(nm, corpus.nameMap);
        const c = k ? _byKey(k) : null;
        if (!c || c.c !== "P" || !(c.hp > 0)) continue;
        const dmg = _cardDmg(c);
        if (dmg >= 60 || c.ex || c.mega || c.stage === "Stage 2"){
          const stageW = (c.ex || c.mega) ? 3 : (c.stage === "Stage 2" ? 3 : (c.stage === "Stage 1" ? 2 : 1));
          const dmgW = dmg >= 80 ? 1.5 : 0.8;
          attackers.push({ hp: c.hp, sc: stageW * dmgW * Math.min(q, 4) });
        }
      }
      if (!attackers.length){
        for (const [nm, q] of Object.entries(rec.byName)){
          const k = _keyForName(nm, corpus.nameMap);
          const c = k ? _byKey(k) : null;
          if (c && c.c === "P" && c.hp > 0) attackers.push({ hp: c.hp, sc: q });
        }
      }
      attackers.sort((a, b) => b.sc - a.sc);
      for (let i = 0; i < Math.min(2, attackers.length); i++){
        samples.push({ v: attackers[i].hp, w: w * (i === 0 ? 1 : 0.5) });
      }
    }

    if (!samples.length){
      for (const { c } of _allCatalogCards()){
        if (c.c !== "P" || !(c.hp > 0)) continue;
        if (_cardDmg(c) >= 60 || c.ex || c.mega){
          samples.push({ v: c.hp, w: (c.ex || c.mega) ? 2 : 1 });
        }
      }
    }

    if (!samples.length){
      _hpBenchCache = [];
      _hpBenchStamp = corpus.stamp;
      return [];
    }

    samples.sort((a, b) => a.v - b.v);
    const raw = [_weightedQuantile(samples, 0.5), _weightedQuantile(samples, 0.75), _weightedQuantile(samples, 0.9)];
    const uniq = [];
    for (const v of raw){
      if (v > 0 && !uniq.includes(v)) uniq.push(v);
    }
    uniq.sort((a, b) => a - b);

    // Jeśli dwa kwantyle zaokrągliły się identycznie, a w danych są inne progi HP, spróbuj rozszerzyć z P25/P95.
    if (uniq.length < 3){
      for (const p of [0.25, 0.65, 0.85, 0.95, 0.1]){
        if (uniq.length >= 3) break;
        const v = _weightedQuantile(samples, p);
        if (v > 0 && !uniq.includes(v)) uniq.push(v);
      }
      uniq.sort((a, b) => a - b);
    }

    _hpBenchCache = uniq;
    _hpBenchStamp = corpus.stamp;
    return uniq.slice();
  }

  /* ---------- 2. Warstwa 2: dynamiczne pule ról z CARDS (ZERO nazw kart) ---------- */
  function discoverRolePools(opts){
    const useCache = !opts || (!opts.markOk && typeof opts.onlyOk !== "boolean" && typeof opts.catOk !== "function");
    const stamp = _catalogStamp();
    if (useCache && _rolePoolCache && _rolePoolStamp === stamp) return _rolePoolCache;

    const markOk = _markOkFn(opts);
    const onlyOk = _onlyOkFlag(opts);
    const catOk = opts && typeof opts.catOk === "function" ? opts.catOk : (() => true);

    const pools = {
      konsystencja: [],
      gust: [],
      disruption: [],
      recovery: [],
      switch: [],
      evoSkip: [],
      evoSearch: [],
      dmgBoost: [],
      protection: [],
      crossEnergy: []
    };

    const bestByName = new Map();
    for (const { k, c } of _allCatalogCards()){
      if (!markOk(c)) continue;
      if (onlyOk && _isTodo(k)) continue;
      if (!catOk(k)) continue;
      const nm = _canonName(c.n);
      const prev = bestByName.get(nm);
      if (!prev || _cardScoreForDedup(c) > _cardScoreForDedup(prev.c)){
        bestByName.set(nm, { k, c, nm });
      }
    }

    for (const entry of bestByName.values()){
      const { k, c, nm } = entry;
      const { roles, meta } = _classifyCard(c);
      const base = { k, name: nm, c, sub: c.sub || "", cat: c.c, meta };
      for (const rk of ROLE_KEYS){
        if (roles.has(rk)) pools[rk].push(base);
      }
      if (meta.evoSkip) pools.evoSkip.push(base);
      if (meta.evoSearch) pools.evoSearch.push(base);
      if (meta.dmgBoost > 0 || meta.hpCut > 0) pools.dmgBoost.push(base);
      if (meta.protection) pools.protection.push(base);
      if (c.c === "P"){
        const abTypes = _abilityEnergyTypes(c);
        const ownTypes = new Set(Array.isArray(c.t) ? c.t : []);
        const foreign = [...abTypes].filter(t => !ownTypes.has(t));
        if (foreign.length && ((Array.isArray(c.ab) && c.ab.length > 0) || (c._S && Object.keys(c._S).length > 0) || _cardDmg(c) >= 60)){
          pools.crossEnergy.push(Object.assign({}, base, { foreignTypes: foreign }));
        }
      }
    }

    if (useCache){
      _rolePoolCache = pools;
      _rolePoolStamp = stamp;
    }
    return pools;
  }

  /* ---------- 3. Warstwa 1: statystyczne odkrywanie pakietów PMI / Lift z mety ---------- */
  function _clampPackageQty(items, maxTotal){
    const out = items.map(it => Object.assign({}, it, {
      medianQty: Math.max(1, it.qty),
      qty: Math.max(1, Math.min(4, it.qty))
    }));
    let sum = out.reduce((s, x) => s + x.qty, 0);
    while (sum > maxTotal){
      let idx = -1, bestQ = 1;
      for (let i = 0; i < out.length; i++){
        if (out[i].qty > bestQ){ bestQ = out[i].qty; idx = i; }
      }
      if (idx < 0) break;
      out[idx].qty--;
      sum--;
    }
    return out;
  }

  function _makeMetaCond(cardsSpec){
    return (ctx) => {
      let canAdd = false;
      for (const sp of cardsSpec){
        const cur = ctx.qtyName(sp.name);
        if (sp.c && sp.c.basicE){
          if (cur < sp.qty) canAdd = true;
        } else if (cur < 4 && cur < Math.max(sp.qty, sp.medianQty || sp.qty)){
          canAdd = true;
        }
      }
      return canAdd;
    };
  }

  function discoverMetaPackages(opts){
    const useCache = !opts || (!opts.markOk && typeof opts.onlyOk !== "boolean");
    const corpus = _getCorpus();
    const markOk = _markOkFn(opts);
    const onlyOk = _onlyOkFlag(opts);
    const limit = (opts && Number(opts.limit) > 0) ? Math.floor(Number(opts.limit)) : 24;
    const stamp = `${corpus.stamp}|${limit}`;
    if (useCache && _metaPkgCache && _metaPkgStamp === stamp) return _metaPkgCache;

    const N = corpus.decks.length;
    if (N < 2){
      if (useCache){ _metaPkgCache = []; _metaPkgStamp = stamp; }
      return [];
    }

    const deckCardMaps = [];
    const cardDeckCount = new Map();
    const cardMeta = new Map();

    for (const rec of corpus.decks){
      const m = new Map();
      for (const [rawNm, q] of Object.entries(rec.byName)){
        if (q <= 0) continue;
        const nm = _canonName(rawNm);
        const k = _keyForName(nm, corpus.nameMap);
        if (!k) continue;
        const c = _byKey(k);
        if (!c) continue;
        if (!markOk(c)) continue;
        if (onlyOk && _isTodo(k)) continue;
        m.set(nm, (m.get(nm) || 0) + q);
        if (!cardMeta.has(nm)) cardMeta.set(nm, { k, c, name: nm });
      }
      if (m.size < 2) continue;
      deckCardMaps.push(m);
      for (const nm of m.keys()){
        cardDeckCount.set(nm, (cardDeckCount.get(nm) || 0) + 1);
      }
    }

    const effN = deckCardMaps.length;
    if (effN < 2){
      if (useCache){ _metaPkgCache = []; _metaPkgStamp = stamp; }
      return [];
    }

    const pairSupport = new Map();
    const pairQty = new Map();
    for (const m of deckCardMaps){
      const names = [...m.keys()].sort();
      for (let i = 0; i < names.length; i++){
        const a = names[i];
        const qA = m.get(a);
        for (let j = i + 1; j < names.length; j++){
          const b = names[j];
          const pKey = a + "\x1f" + b;
          pairSupport.set(pKey, (pairSupport.get(pKey) || 0) + 1);
          let pq = pairQty.get(pKey);
          if (!pq){ pq = [[], []]; pairQty.set(pKey, pq); }
          pq[0].push(qA);
          pq[1].push(m.get(b));
        }
      }
    }

    const pairs = [];
    const pairMap = new Map();
    for (const [pKey, sup] of pairSupport.entries()){
      if (sup < 2) continue;
      const [a, b] = pKey.split("\x1f");
      if (a === b) continue;
      const pA = (cardDeckCount.get(a) || 0) / effN;
      const pB = (cardDeckCount.get(b) || 0) / effN;
      if (pA <= 0 || pB <= 0) continue;
      if (pA > 0.65 && pB > 0.65) continue;
      const pAB = sup / effN;
      const lift = pAB / (pA * pB);
      if (lift < 1.55) continue;
      const pq = pairQty.get(pKey);
      const qA = _median(pq[0]);
      const qB = _median(pq[1]);
      const score = lift * Math.log(1 + sup);
      const item = { a, b, support: sup, lift, score, qA, qB };
      pairs.push(item);
      pairMap.set(pKey, item);
    }

    pairs.sort((x, y) => y.score - x.score || y.support - x.support || x.a.localeCompare(y.a));

    // Łączenie silnych trójkątów (A↔B, B↔C, najlepiej także A↔C) w pakiety 3-kartowe (max 4 kopie łącznie).
    const adj = new Map();
    const topPairs = pairs.slice(0, 120);
    for (const p of topPairs){
      if (!adj.has(p.a)) adj.set(p.a, []);
      if (!adj.has(p.b)) adj.set(p.b, []);
      adj.get(p.a).push({ other: p.b, p });
      adj.get(p.b).push({ other: p.a, p });
    }

    const triplesSeen = new Set();
    const rawPackages = [];

    for (const p of topPairs.slice(0, 60)){
      const neighborsA = adj.get(p.a) || [];
      const neighborsB = adj.get(p.b) || [];
      const setB = new Map(neighborsB.map(x => [x.other, x.p]));
      for (const na of neighborsA){
        const cName = na.other;
        if (cName === p.b || !setB.has(cName)) continue;
        const tri = [p.a, p.b, cName].sort();
        const tKey = tri.join("\x1f");
        if (triplesSeen.has(tKey)) continue;
        triplesSeen.add(tKey);

        const qLists = [[], [], []];
        let sup3 = 0;
        for (const m of deckCardMaps){
          if (m.has(tri[0]) && m.has(tri[1]) && m.has(tri[2])){
            sup3++;
            qLists[0].push(m.get(tri[0]));
            qLists[1].push(m.get(tri[1]));
            qLists[2].push(m.get(tri[2]));
          }
        }
        if (sup3 < 2) continue;

        const pBC = setB.get(cName);
        const avgLift = (p.lift + na.p.lift + pBC.lift) / 3;
        if (avgLift < 1.55) continue;
        const score = avgLift * Math.log(1 + sup3);
        const specs = _clampPackageQty([
          { name: tri[0], k: cardMeta.get(tri[0]).k, c: cardMeta.get(tri[0]).c, qty: _median(qLists[0]) },
          { name: tri[1], k: cardMeta.get(tri[1]).k, c: cardMeta.get(tri[1]).c, qty: _median(qLists[1]) },
          { name: tri[2], k: cardMeta.get(tri[2]).k, c: cardMeta.get(tri[2]).c, qty: _median(qLists[2]) }
        ], 4);
        rawPackages.push({ names: tri, specs, support: sup3, lift: avgLift, score });
      }
    }

    for (const p of pairs){
      const specs = _clampPackageQty([
        { name: p.a, k: cardMeta.get(p.a).k, c: cardMeta.get(p.a).c, qty: p.qA },
        { name: p.b, k: cardMeta.get(p.b).k, c: cardMeta.get(p.b).c, qty: p.qB }
      ], 4);
      rawPackages.push({ names: [p.a, p.b], specs, support: p.support, lift: p.lift, score: p.score });
    }

    rawPackages.sort((x, y) =>
      y.score - x.score ||
      y.names.length - x.names.length ||
      y.support - x.support ||
      x.names[0].localeCompare(y.names[0])
    );

    const out = [];
    const seenExact = new Set();
    const cardFreq = new Map();
    const maxPerCard = effN >= 10 ? 2 : 4;
    const deferred = [];

    const buildPkg = (rp) => ({
      id: "meta:" + _hashStr(rp.names.join("|")),
      name: rp.names.join(" + "),
      group: _inferPackageGroup(rp.specs),
      source: "meta",
      lift: +rp.lift.toFixed(2),
      support: rp.support,
      score: +rp.score.toFixed(2),
      cards: rp.specs.map(s => ({ name: s.name, k: s.k, qty: s.qty, medianQty: s.medianQty })),
      cond: _makeMetaCond(rp.specs)
    });

    for (const rp of rawPackages){
      const exKey = rp.names.join("\x1f");
      if (seenExact.has(exKey)) continue;
      seenExact.add(exKey);
      if (out.some(p => rp.names.length < p.cards.length && rp.names.every(nm => p.cards.some(c => c.name === nm)))) continue;
      const crowded = rp.names.some(nm => (cardFreq.get(nm) || 0) >= maxPerCard);
      if (crowded){
        if (deferred.length < limit) deferred.push(rp);
        continue;
      }
      out.push(buildPkg(rp));
      for (const nm of rp.names) cardFreq.set(nm, (cardFreq.get(nm) || 0) + 1);
      if (out.length >= limit) break;
    }

    if (out.length < limit){
      for (const rp of deferred){
        if (out.length >= limit) break;
        out.push(buildPkg(rp));
      }
    }

    if (useCache){
      _metaPkgCache = out;
      _metaPkgStamp = stamp;
    }
    return out;
  }

  /* ---------- 4. Warstwa 2: semantyczne odkrywanie pakietów z CARDS ---------- */
  function _priorWeight(prior, kOrName){
    if (!prior || typeof prior.scoreOf !== "function") return 0;
    const sc = prior.scoreOf(kOrName);
    return sc ? (Number(sc.weight) || 0) : 0;
  }

  function _hpAnalysis(ctx){
    const benchmarks = metaHpBenchmarks();
    const mainAtk = ctx.attackers[0] || null;
    const bestDmg = mainAtk ? mainAtk.dmg : 0;
    const thresholds = benchmarks.map(hp => {
      const gap = hp - bestDmg;
      const boostedGap = hp - (bestDmg + ctx.maxBoost + ctx.pingReach);
      let status = "ok";
      if (bestDmg === 0) status = "unknown";
      else if (gap > 0 && gap <= 50) status = "near";
      else if (gap > 50) status = "short";
      return { hp, dmg: bestDmg, gap, boostedGap, status };
    });
    const nearMisses = thresholds.filter(t => t.status === "near");
    return { benchmarks, mainAtk, bestDmg, thresholds, nearMisses };
  }

  function discoverSemanticPackages(keys, opts){
    const base = keys || {};
    const o = opts || {};
    const ctx = o.ctx || _deckCtx(base);
    const prior = o.prior || null;
    const markOk = _markOkFn(o);
    const onlyOk = _onlyOkFlag(o);
    const catOk = typeof o.catOk === "function" ? o.catOk : (() => true);
    const pools = discoverRolePools({ markOk, onlyOk, catOk });
    const nameMap = _buildNameMap();
    const out = [];
    const seen = new Set();

    const byWeight = (a, b) => (_priorWeight(prior, b.k) - _priorWeight(prior, a.k)) || a.name.localeCompare(b.name);
    const pushPkg = (reason, group, name, rawSpecs, condFn) => {
      const specs = _clampPackageQty(rawSpecs.filter(Boolean), 4);
      if (!specs.length) return;
      const sigKey = specs.map(s => s.name).sort().join("|");
      if (seen.has(sigKey)) return;
      seen.add(sigKey);
      out.push({
        id: "sem:" + reason + ":" + _hashStr(sigKey),
        name,
        group,
        source: "semantic",
        reason,
        lift: null,
        support: null,
        cards: specs.map(s => ({ name: s.name, k: s.k, qty: s.qty })),
        cond: condFn || ((dCtx) => specs.some(s => dCtx.qtyName(s.name) < (s.c && s.c.basicE ? s.qty : 4)))
      });
    };

    // (1) Cross-type Energy: Pokémon ze zdolnością zawierającą symbol Energii {X} spoza typu głównego talii.
    const deckTypes = ctx.deckTypes || new Set();
    const crossCands = pools.crossEnergy.slice().sort((a, b) => {
      const wDiff = _priorWeight(prior, b.k) - _priorWeight(prior, a.k);
      if (wDiff !== 0) return wDiff;
      const aSupp = (a.meta.pingDmg > 0 ? 3 : 0) + (a.c.stage === "Basic" ? 2 : 0) + (!a.c.ex ? 1 : 0);
      const bSupp = (b.meta.pingDmg > 0 ? 3 : 0) + (b.c.stage === "Basic" ? 2 : 0) + (!b.c.ex ? 1 : 0);
      return (bSupp - aSupp) || a.name.localeCompare(b.name);
    });
    let crossAdded = 0;
    for (const ce of crossCands){
      if (crossAdded >= 4) break;
      // Jeśli ewolucja, wymaga linii w talii (albo sama jest Basic).
      if (ce.c.ev && !ctx.hasName(ce.c.ev) && !ctx.hasName(ce.name)) continue;
      const foreign = ce.foreignTypes.filter(t => !deckTypes.has(t));
      const targetType = foreign[0] || ce.foreignTypes[0];
      if (!targetType) continue;
      const eneKey = _keyForName("Basic " + targetType + " Energy", nameMap);
      const eneCard = eneKey ? _byKey(eneKey) : null;
      if (!eneCard || !markOk(eneCard) || !catOk(eneKey)) continue;
      if (ctx.hasName(ce.name) && ctx.qtyName(eneCard.n) >= 2) continue;
      const grp = ce.meta.pingDmg > 0 ? "progi_hp" : "ochrona";
      pushPkg(
        "cross_energy",
        grp,
        `${ce.name} + ${eneCard.n}`,
        [
          { name: ce.name, k: ce.k, c: ce.c, qty: 1 },
          { name: eneCard.n, k: eneKey, c: eneCard, qty: 2 }
        ],
        (dCtx) => !dCtx.hasName(ce.name) || dCtx.qtyName(eneCard.n) < 2
      );
      crossAdded++;
    }

    // (2) Ewolucja + skip Stage 1 / evo search.
    if (ctx.hasStage2){
      const skippers = pools.evoSkip.slice().sort(byWeight);
      const evoSearchers = pools.evoSearch.slice().sort(byWeight);
      const searchers = pools.konsystencja.filter(x => x.meta.search && x.cat === "T").sort(byWeight);
      if (skippers.length){
        const sk = skippers[0];
        const partner = evoSearchers.find(x => x.name !== sk.name) || searchers.find(x => x.name !== sk.name);
        const specs = [{ name: sk.name, k: sk.k, c: sk.c, qty: 1 }];
        if (partner) specs.push({ name: partner.name, k: partner.k, c: partner.c, qty: 1 });
        pushPkg(
          "evo_skip",
          "ewolucja",
          specs.map(s => s.name).join(" + "),
          specs,
          (dCtx) => dCtx.hasStage2 && specs.some(s => dCtx.qtyName(s.name) < 4)
        );
      }
      if (evoSearchers.length){
        const e1 = evoSearchers[0];
        const e2 = evoSearchers.find(x => x.name !== e1.name);
        const specs = [{ name: e1.name, k: e1.k, c: e1.c, qty: 1 }];
        if (e2) specs.push({ name: e2.name, k: e2.k, c: e2.c, qty: 1 });
        pushPkg(
          "evo_search",
          "ewolucja",
          specs.map(s => s.name).join(" + "),
          specs,
          (dCtx) => dCtx.hasEvo && specs.some(s => dCtx.qtyName(s.name) < 4)
        );
      }
    } else if (ctx.hasEvo){
      const evoSearchers = pools.evoSearch.slice().sort(byWeight);
      if (evoSearchers.length){
        const e1 = evoSearchers[0];
        const e2 = evoSearchers.find(x => x.name !== e1.name);
        const specs = [{ name: e1.name, k: e1.k, c: e1.c, qty: 1 }];
        if (e2) specs.push({ name: e2.name, k: e2.k, c: e2.c, qty: 1 });
        pushPkg(
          "evo_search",
          "ewolucja",
          specs.map(s => s.name).join(" + "),
          specs,
          (dCtx) => dCtx.hasEvo && specs.some(s => dCtx.qtyName(s.name) < 4)
        );
      }
    }

    // (3) Archetyp / Właściciel / Tag (_owner, tera, mega).
    const allCards = _allCatalogCards().filter(({ k, c }) => markOk(c) && (!onlyOk || !_isTodo(k)) && catOk(k));
    if (ctx.owners.size){
      for (const owner of ctx.owners){
        const matches = [];
        for (const { k, c } of allCards){
          const tx = _cardText(c);
          const sameOwn = _cardOwner(c) === owner;
          const refOwn = tx.includes(owner + " Pokémon") || tx.includes(owner + " ") || (c._S && c._S.search && c._S.search.owner === owner);
          if (refOwn || (sameOwn && c.c === "P" && !ctx.hasName(c.n) && !c.ev)){
            if (!ctx.hasName(c.n)) matches.push({ k, name: _canonName(c.n), c });
          }
        }
        matches.sort((a, b) => (b.c.c === "T" ? 1 : 0) - (a.c.c === "T" ? 1 : 0) || byWeight(a, b));
        if (matches.length){
          const pick = matches.slice(0, 2);
          pushPkg(
            "owner",
            "konsystencja",
            pick.map(x => x.name).join(" + "),
            pick.map(x => ({ name: x.name, k: x.k, c: x.c, qty: 1 })),
            (dCtx) => dCtx.owners.has(owner) && pick.some(x => dCtx.qtyName(x.name) < (x.c.ace ? 1 : 4))
          );
        }
      }
    }
    if (ctx.hasTera){
      const teraCards = allCards
        .filter(({ c }) => c.c === "T" && _classifyCard(c).meta.teraSynergy && !ctx.hasName(c.n))
        .map(({ k, c }) => ({ k, name: _canonName(c.n), c }))
        .sort(byWeight);
      if (teraCards.length){
        const pick = teraCards.slice(0, 2);
        pushPkg("tera", "konsystencja", pick.map(x => x.name).join(" + "),
          pick.map(x => ({ name: x.name, k: x.k, c: x.c, qty: 1 })),
          (dCtx) => dCtx.hasTera && pick.some(x => dCtx.qtyName(x.name) < (x.c.ace ? 1 : 4)));
      }
    }
    if (ctx.hasMega){
      const megaCards = allCards
        .filter(({ c }) => c.c === "T" && _classifyCard(c).meta.megaSynergy && !ctx.hasName(c.n))
        .map(({ k, c }) => ({ k, name: _canonName(c.n), c }))
        .sort(byWeight);
      if (megaCards.length){
        const pick = megaCards.slice(0, 2);
        pushPkg("mega", "konsystencja", pick.map(x => x.name).join(" + "),
          pick.map(x => ({ name: x.name, k: x.k, c: x.c, qty: 1 })),
          (dCtx) => dCtx.hasMega && pick.some(x => dCtx.qtyName(x.name) < (x.c.ace ? 1 : 4)));
      }
    }

    // (4) Boostery progów obrażeń gdy luka 10..50 dmg do dynamicznych progów HP mety.
    const hpInfo = _hpAnalysis(ctx);
    if (hpInfo.nearMisses.length > 0){
      const targetGap = Math.min(...hpInfo.nearMisses.map(t => t.gap));
      const compatBoosters = pools.dmgBoost.filter(b => {
        if (b.cat !== "T") return false;
        if (!["Tool", "Supporter", "Stadium", "Item"].includes(b.sub)) return false;
        if (b.meta.boostNonRuleBox && !ctx.hasNonExAttacker) return false;
        if (b.meta.boostOnlyType && !ctx.deckTypes.has(b.meta.boostOnlyType)) return false;
        if (b.meta.boostOnlyOwner && !ctx.owners.has(b.meta.boostOnlyOwner)) return false;
        if (b.meta.hpCut > 0 && b.meta.dmgBoost === 0 && !hpInfo.nearMisses.some(t => t.hp >= 280)) return false;
        return (b.meta.dmgBoost > 0 || b.meta.hpCut > 0);
      });
      compatBoosters.sort((a, b) => {
        const va = Math.max(a.meta.dmgBoost, a.meta.hpCut);
        const vb = Math.max(b.meta.dmgBoost, b.meta.hpCut);
        const aCov = va >= targetGap ? 1 : 0;
        const bCov = vb >= targetGap ? 1 : 0;
        if (aCov !== bCov) return bCov - aCov;
        const wDiff = _priorWeight(prior, b.k) - _priorWeight(prior, a.k);
        if (wDiff !== 0) return wDiff;
        const aAce = a.c.ace ? 1 : 0;
        const bAce = b.c.ace ? 1 : 0;
        if (aAce !== bAce) return aAce - bAce;
        return vb - va || a.name.localeCompare(b.name);
      });
      for (const b of compatBoosters.slice(0, 3)){
        if (ctx.qtyName(b.name) >= (b.c.ace ? 1 : 4)) continue;
        pushPkg(
          "dmg_boost",
          "progi_hp",
          b.name,
          [{ name: b.name, k: b.k, c: b.c, qty: 1 }],
          (dCtx) => dCtx.qtyName(b.name) < (b.c.ace ? 1 : 4)
        );
      }
    }

    // (5) Pakiety z dynamicznych pul ról (konsystencja / gust / disruption / recovery / switch).
    const roleSpecs = [
      { role: "konsystencja", group: "konsystencja", pickN: 2, filter: x => x.cat === "T" },
      { role: "gust",         group: "gust",         pickN: 1, filter: x => x.cat === "T" },
      { role: "disruption",   group: "ochrona",      pickN: 1, filter: x => x.cat === "T" },
      { role: "recovery",     group: "konsystencja", pickN: 1, filter: x => x.cat === "T" },
      { role: "switch",       group: "ochrona",      pickN: 2, filter: x => x.cat === "T" || (x.c.c === "P" && x.c.stage === "Basic") }
    ];
    for (const rs of roleSpecs){
      const arr = pools[rs.role].filter(rs.filter).filter(x => ctx.qtyName(x.name) < (x.c.ace ? 1 : 4)).sort(byWeight);
      if (!arr.length) continue;
      const chosen = [];
      let hasAce = false;
      for (const item of arr){
        if (chosen.length >= rs.pickN) break;
        if (item.c.ace && hasAce) continue;
        if (item.c.ace) hasAce = true;
        chosen.push({ name: item.name, k: item.k, c: item.c, qty: 1 });
      }
      if (chosen.length){
        pushPkg(
          "role_" + rs.role,
          rs.group,
          chosen.map(s => s.name).join(" + "),
          chosen,
          (dCtx) => chosen.some(s => dCtx.qtyName(s.name) < (s.c.ace ? 1 : 4))
        );
      }
    }

    return out;
  }

  /* ---------- Dwupoziomowy silnik odkrywania synergii ---------- */
  function discoverPackages(keys, opts){
    const base = keys || {};
    const o = opts || {};
    const metaPkgs = discoverMetaPackages({ markOk: o.markOk, onlyOk: o.onlyOk, limit: o.metaLimit || 24 });
    const semPkgs = discoverSemanticPackages(base, o);
    const out = [];
    const seen = new Set();
    for (const pkg of metaPkgs.concat(semPkgs)){
      const sigKey = pkg.cards.map(c => c.name).sort().join("|");
      if (seen.has(sigKey)) continue;
      seen.add(sigKey);
      out.push(pkg);
    }
    return out;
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
        const nm = _canonName(_cardName(kOrName));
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

  /* ---------- B. Diagnoza talii bazowej (100% semantyczna) ---------- */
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
          if (c.sub === "Item" && _classifyCard(c).meta.search) f |= 4;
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
    let gustCount = 0, retreatCount = 0, protectionCount = 0, dmgBoostCount = 0, evoAccelCount = 0;
    let hasStage2 = false, hasEvo = false, hasNonExAttacker = false, hasExAttacker = false;
    let hasTera = false, hasMega = false;
    let maxToolBoost = 0, maxSupBoost = 0, maxItemBoost = 0, maxHpCut = 0;
    const basicETypes = new Set();
    const deckTypes = new Set();
    const owners = new Set();
    const attackers = [];
    const pingCands = [];
    const starK = (typeof LAB !== "undefined" && LAB && LAB.star) ? LAB.star : null;

    for (const [k, qRaw] of Object.entries(keys || {})){
      const q = Number(qRaw) || 0;
      if (q <= 0) continue;
      const c = _byKey(k);
      if (!c) continue;
      const { roles, meta } = _classifyCard(c);

      if (c.c === "P"){
        for (const t of (Array.isArray(c.t) ? c.t : [])) deckTypes.add(t);
        const own = _cardOwner(c);
        if (own) owners.add(own);
        if (c.tera) hasTera = true;
        if (c.mega) hasMega = true;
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
          attackers.push({ k, name: c.n || "", dmg, isStar: k === starK, isEx: !!(c.ex || c.mega), stage: c.stage || "" });
          if (dmg >= 60){
            if (c.ex || c.mega) hasExAttacker = true;
            else hasNonExAttacker = true;
          }
        }
        if (meta.protection) protectionCount += q;
        if (meta.retreatFree || roles.has("switch")) retreatCount += q;
        if (meta.search) searchCount += q;
        if (roles.has("gust")) gustCount += q;
        if (meta.pingDmg > 0){
          pingCands.push({ ping: meta.pingDmg, needTypes: _abilityEnergyTypes(c) });
        }
      } else if (c.c === "E"){
        energyCount += q;
        if (c.basicE){
          const et = c._etype || (String(c.n || "").match(/Basic (\w+) Energy/i) || [])[1];
          if (et) basicETypes.add(et);
        }
        if (meta.protection) protectionCount += q;
        if (meta.dmgBoost > 0){
          dmgBoostCount += q;
          maxItemBoost = Math.max(maxItemBoost, meta.dmgBoost);
        }
      } else if (c.c === "T"){
        if (c.sub === "Supporter") supCount += q;
        if (meta.search) searchCount += q;
        if (roles.has("gust")) gustCount += q;
        if (roles.has("switch") || meta.retreatFree) retreatCount += q;
        if (meta.protection) protectionCount += q;
        if (meta.evoSkip || meta.evoSearch) evoAccelCount += q;
        if (meta.dmgBoost > 0 || meta.hpCut > 0) dmgBoostCount += q;
        if (meta.dmgBoost > 0){
          if (c.sub === "Tool") maxToolBoost = Math.max(maxToolBoost, meta.dmgBoost);
          else if (c.sub === "Supporter") maxSupBoost = Math.max(maxSupBoost, meta.dmgBoost);
          else maxItemBoost = Math.max(maxItemBoost, meta.dmgBoost);
        }
        if (meta.hpCut > 0) maxHpCut = Math.max(maxHpCut, meta.hpCut);
      }
    }

    let pingReach = maxHpCut;
    for (const pc of pingCands){
      if (!pc.needTypes.size || [...pc.needTypes].some(t => basicETypes.has(t))){
        pingReach += pc.ping;
      }
    }
    const maxBoost = Math.max(maxToolBoost, maxSupBoost, maxItemBoost);

    attackers.sort((a, b) => (b.isStar - a.isStar) || (b.dmg - a.dmg));
    return {
      byName,
      hasName: (nm) => (byName[_canonName(nm)] || 0) > 0,
      qtyName: (nm) => byName[_canonName(nm)] || 0,
      basicCount,
      smallBasics,
      energyCount,
      basicEnergyTypes: basicETypes.size,
      deckTypes,
      owners,
      supCount,
      searchCount,
      gustCount,
      retreatCount,
      protectionCount,
      dmgBoostCount,
      evoAccelCount,
      maxBoost,
      pingReach,
      hasStage2,
      hasEvo,
      hasNonExAttacker,
      hasExAttacker,
      hasTera,
      hasMega,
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
    const hpInfo = _hpAnalysis(ctx);
    const mainAtk = hpInfo.mainAtk;
    const bestDmg = hpInfo.bestDmg;
    const thresholds = hpInfo.thresholds;
    const nearMisses = hpInfo.nearMisses;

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
      addSym("konsystencja", 2, "low_search", "Niskie wyszukiwanie Pokémonów", `Tylko ${ctx.searchCount} kart wyszukiwania w talii.`);
    }
    if (nearMisses.length > 0){
      const exList = nearMisses.map(t => `${t.hp} HP (brakuje ${t.gap} dmg)`).join(", ");
      const sev = nearMisses.some(t => t.boostedGap > 0) ? 3 : 2;
      addSym("progi_hp", sev, "hp_gap", "Brakuje 10–50 dmg do progów mety", `${mainAtk ? mainAtk.name : "Atak"} (${bestDmg} dmg) nie osiąga: ${exList}.`);
    }
    if (ctx.gustCount < 2){
      addSym("gust", 3, "low_gust", "Słaba kontrola celów (gust)", `Tylko ${ctx.gustCount} kart wyciągających Pokémony z Ławki rywala.`);
    }
    if (ctx.hasStage2 && ctx.evoAccelCount < 4){
      addSym("ewolucja", 3, "slow_evo", "Wolna linia ewolucji Stage 2", `Tylko ${ctx.evoAccelCount} kart przyspieszających ewolucję lub szukających linii.`);
    } else if (ctx.hasEvo && ctx.searchCount < 6){
      addSym("ewolucja", 2, "evo_search", "Ewolucja bez wystarczającego szukania", "Za mało kart wyszukiwania, żeby konsekwentnie trafiać ewolucje.");
    }
    if (ctx.retreatCount < 2){
      addSym("ochrona", 2, "low_switch", "Mało opcji ucieczki / mobilności", `Tylko ${ctx.retreatCount} kart zamiany Aktywnego lub redukcji odwrotu.`);
    }
    if (ctx.protectionCount < 1 && ctx.smallBasics >= 3){
      addSym("ochrona", 1, "low_protect", "Brak ochrony Ławki", "Brak kart ochrony Ławki, zwiększenia HP lub kontroli obrażeń przy małych Basicach.");
    }

    symptoms.sort((a, b) => b.severity - a.severity);
    const targetGroups = [];
    for (const s of symptoms){
      if (!targetGroups.includes(s.group)) targetGroups.push(s.group);
    }

    const prior = metaPrior(kMap);
    const pkgs = discoverPackages(kMap, { ctx, prior });
    const metaCnt = pkgs.filter(p => p.source === "meta").length;
    const semCnt = pkgs.length - metaCnt;

    return {
      cred,
      senseIssues,
      hand: brickStats,
      benchmarks: hpInfo.benchmarks,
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
        protection: ctx.protectionCount,
        evoAccel: ctx.evoAccelCount,
        dmgBoost: ctx.dmgBoostCount
      },
      symptoms,
      targetGroups,
      synergies: {
        total: pkgs.length,
        meta: metaCnt,
        semantic: semCnt
      },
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

  /* ---------- C. Mutacje pakietowe (dynamicznie odkrywane PMI/Lift + semantyka CARDS) ---------- */
  function packageMutants(keys, locks, n, opts){
    const count = Math.max(0, Math.floor(Number(n) || 0));
    if (!count) return [];
    const o = opts || {};
    const base = keys || {};
    const effLocks = Object.assign({}, locks || {});
    const tabu = o.tabu instanceof Set ? o.tabu : new Set();
    const onlyOk = _onlyOkFlag(o);
    const catOkFn = typeof o.catOk === "function" ? o.catOk : (() => true);
    const markOkFn = _markOkFn(o);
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

    const discovered = Array.isArray(o.packages)
      ? o.packages
      : discoverPackages(base, { prior, ctx, onlyOk, catOk: catOkFn, markOk: markOkFn });

    const candidates = [];
    for (const pkg of discovered){
      if (typeof pkg.cond === "function" && !pkg.cond(ctx)) continue;
      const resolved = [];
      let valid = true;
      let hasAce = false;
      for (const spec of pkg.cards){
        let k = null;
        for (const [bk, bq] of Object.entries(base)){
          if (bq > 0 && _normName(_canonName(_cardName(bk))) === _normName(_canonName(spec.name))){ k = bk; break; }
        }
        if (!k && spec.k && _byKey(spec.k)) k = spec.k;
        if (!k) k = _keyForName(spec.name, corpus.nameMap);
        if (!k){ valid = false; break; }
        const c = _byKey(k);
        if (!c){ valid = false; break; }
        if (onlyOk && _isTodo(k)){ valid = false; break; }
        if (!catOkFn(k) || !markOkFn(c)){ valid = false; break; }
        if (effLocks[k]){ valid = false; break; }
        if (c.ace) hasAce = true;
        resolved.push({ k, name: c.n, qty: Math.max(1, Number(spec.qty) || 1), c });
      }
      if (!valid || !resolved.length) continue;
      const prefIdx = preferGroups.indexOf(pkg.group);
      const grpBoost = prefIdx >= 0 ? (10 - prefIdx) : 1;
      const srcBoost = pkg.source === "meta" ? 0.5 + Math.min(2, (pkg.lift || 1) * 0.15) : 0.2;
      candidates.push({ pkg, resolved, hasAce, priority: grpBoost + srcBoost });
    }

    if (!candidates.length) return out;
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
          if (!it.c.basicE){
            let curByName = 0;
            for (const [kk, qq] of Object.entries(v)){
              const cc = _byKey(kk);
              if (cc && cc.n === it.c.n) curByName += qq;
            }
            if (curByName >= (it.c.ace ? 1 : 4)) continue;
          }
          v[it.k] = (v[it.k] || 0) + 1;
          addedKeys.push(it.k);
        }
      }
      if (!addedKeys.length) continue;

      const addedSet = new Set(addedKeys);
      const removedKeys = [];
      let needRem = addedKeys.length;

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

      let innerGuard = 0;
      while (needRem > 0 && innerGuard++ < 20){
        const poolRem = Object.entries(v)
          .filter(([k, q]) => q > 0 && !addedSet.has(k) && !effLocks[k] && catOkFn(k))
          .map(([k]) => {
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
        group: entry.pkg.group,
        source: entry.pkg.source,
        lift: entry.pkg.lift,
        support: entry.pkg.support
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

    const synHtml = `<p class="hint" style="font-size:12px;margin:6px 0 0">Wykryte synergie z mety: <b>${d.synergies.total}</b> pakietów (${d.synergies.meta} PMI + ${d.synergies.semantic} semantyka)</p>`;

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
      ${synHtml}
      ${symHtml}
      ${slHtml}
    </div>`;
  }

  const LABV3 = {
    GROUP_PL,
    metaHpBenchmarks,
    discoverMetaPackages,
    discoverSemanticPackages,
    discoverRolePools,
    discoverPackages,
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
