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
    ewolucja: "ewolucja",
    atakujacy: "atakujący"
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
  let _hpPrizeCache = null;
  let _hpPrizeStamp = "";
  let _evoGraphCache = null;
  let _evoGraphStamp = "";
  let _classMemo = new WeakMap();
  let _tqMemo = new WeakMap();

  function _invalidateCaches(){
    _corpusCache = null;
    _corpusStamp = "";
    _metaPkgCache = null;
    _metaPkgStamp = "";
    _rolePoolCache = null;
    _rolePoolStamp = "";
    _hpBenchCache = null;
    _hpBenchStamp = "";
    _hpPrizeCache = null;
    _hpPrizeStamp = "";
    _evoGraphCache = null;
    _evoGraphStamp = "";
    _classMemo = new WeakMap();
    _tqMemo = new WeakMap();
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

  function _getBasicEnergyType(c){
    if (!c || !c.basicE) return "";
    if (c._etype) return String(c._etype);
    if (Array.isArray(c.t) && c.t[0]) return String(c.t[0]);
    const m = String(c.n || "").match(/Basic (\w+) Energy/i);
    return m ? m[1] : "";
  }

  function _prizeValue(c){
    if (!c || c.c !== "P") return 1;
    if (typeof c._prizes === "number" && c._prizes > 0) return c._prizes;
    if (c.mega) return 3;
    if (c.ex || /\bex\b|\bVMAX\b|\bVSTAR\b|\bV\b/.test(String(c.n || ""))) return 2;
    return 1;
  }

  function _hasSelfBenchAbility(c){
    if (!c || c.c !== "P" || !Array.isArray(c.ab)) return false;
    return c.ab.some(a => {
      const tx = a && a.e ? String(a.e) : "";
      return /if this Pok[eé]mon is in your hand[\s\S]{0,160}put this Pok[eé]mon onto your Bench/i.test(tx) ||
        /during your turn, you may put this Pok[eé]mon from your hand onto your Bench/i.test(tx);
    });
  }

  function _hasSelfKoSupportAbility(c){
    if (!c || c.c !== "P" || !Array.isArray(c.ab) || !c.ab.length) return false;
    return c.ab.some(a => {
      const tx = a && a.e ? String(a.e) : "";
      if (/\{[GRWLPFDM]\}/.test(tx)) return false;
      return /if you use this Ability,\s*this Pok[eé]mon is Knocked Out/i.test(tx) ||
        /Knock(?:ed)? Out this Pok[eé]mon/i.test(tx) ||
        /put (?:\d+\s+|up to \d+\s+)?damage counters?\b[^.]*opponent/i.test(tx);
    });
  }

  function _evoGraph(){
    const stamp = _catalogStamp();
    if (_evoGraphCache && _evoGraphStamp === stamp) return _evoGraphCache;
    const evFrom = new Map();
    const evTo = new Map();
    const stageByName = new Map();
    const keyByName = new Map();
    for (const { k, c } of _allCatalogCards()){
      if (c.c !== "P") continue;
      const nm = _canonName(c.n);
      if (!keyByName.has(nm) || _cardScoreForDedup(c) > _cardScoreForDedup(_byKey(keyByName.get(nm)))){
        keyByName.set(nm, k);
      }
      if (c.stage && !stageByName.has(nm)) stageByName.set(nm, c.stage);
      if (c.ev){
        const prev = _canonName(c.ev);
        evFrom.set(nm, prev);
        if (!evTo.has(prev)) evTo.set(prev, new Set());
        evTo.get(prev).add(nm);
      }
    }
    _evoGraphCache = { evFrom, evTo, stageByName, keyByName };
    _evoGraphStamp = stamp;
    return _evoGraphCache;
  }

  function _lineNames(cOrName){
    const g = _evoGraph();
    const start = _canonName(typeof cOrName === "string" ? cOrName : (cOrName && cOrName.n ? cOrName.n : ""));
    if (!start) return new Set();
    let rootNm = start;
    const guard = new Set([rootNm]);
    while (g.evFrom.has(rootNm)){
      const p = g.evFrom.get(rootNm);
      if (!p || guard.has(p)) break;
      guard.add(p);
      rootNm = p;
    }
    const out = new Set();
    const stack = [rootNm];
    while (stack.length){
      const cur = stack.pop();
      if (out.has(cur)) continue;
      out.add(cur);
      const nx = g.evTo.get(cur);
      if (nx){
        for (const ch of nx) if (!out.has(ch)) stack.push(ch);
      }
    }
    return out;
  }

  function _lineRootName(cOrName){
    const g = _evoGraph();
    let rootNm = _canonName(typeof cOrName === "string" ? cOrName : (cOrName && cOrName.n ? cOrName.n : ""));
    const guard = new Set([rootNm]);
    while (rootNm && g.evFrom.has(rootNm)){
      const p = g.evFrom.get(rootNm);
      if (!p || guard.has(p)) break;
      guard.add(p);
      rootNm = p;
    }
    return rootNm;
  }

  function _cardReqOwners(c){
    if (!c || c.c === "P") return [];
    const tx = _cardText(c);
    const out = new Set();
    for (const m of tx.matchAll(/(?:^|[^A-Za-z])((?:(?!The\b)[A-Z][\w.]*\s+)?[A-Z][\w.]*'s) Pok[eé]mon/g)){
      out.add(m[1].trim());
    }
    if (c._S && c._S.search && c._S.search.owner) out.add(String(c._S.search.owner));
    return [...out];
  }

  function _cardReqTypes(c){
    if (!c || c.c === "P") return [];
    const tx = _cardText(c);
    const out = new Set();
    for (const m of tx.matchAll(/\{([GRWLPFDMN])\} Pok[eé]mon/g)){
      if (ALL_SYM[m[1]]) out.add(ALL_SYM[m[1]]);
    }
    for (const m of tx.matchAll(/\b(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon) Pok[eé]mon/g)){
      out.add(m[1]);
    }
    return [...out];
  }

  function _cardReqCompat(c, ctx){
    if (!c || c.c === "P") return true;
    const reqOwn = _cardReqOwners(c);
    if (reqOwn.length && !reqOwn.some(o => ctx.owners.has(o))) return false;
    const reqTy = _cardReqTypes(c);
    if (reqTy.length && !reqTy.some(t => ctx.deckTypes.has(t))) return false;
    const tx = _cardText(c);
    if (/Tera Pok[eé]mon/i.test(tx) && !ctx.hasTera) return false;
    if (/Mega Evolution Pok[eé]mon/i.test(tx) && !ctx.hasMega) return false;
    if (/Ancient Pok[eé]mon/i.test(tx) && !ctx.hasAnc) return false;
    if (/Future Pok[eé]mon/i.test(tx) && !ctx.hasFut) return false;
    if (c.basicE){
      const et = _getBasicEnergyType(c);
      if (et && (ctx.neededEnergyTypes.size || ctx.deckTypes.size) && !ctx.neededEnergyTypes.has(et) && !ctx.deckTypes.has(et)) return false;
    }
    return true;
  }

  function _attackEnergyNeeds(c){
    const out = new Set();
    if (!c || c.c !== "P") return out;
    const atks = Array.isArray(c._atks) ? c._atks : [];
    for (const a of atks){
      if (!a) continue;
      if (a.need){
        for (const t of Object.keys(a.need)) if (t !== "Colorless") out.add(t);
      }
      const ae = String(a.e || "");
      for (const m of ae.matchAll(/\{([GRWLPFDMN])\}/g)){
        if (ENERGY_SYM[m[1]]) out.add(ENERGY_SYM[m[1]]);
      }
    }
    const rawAtks = Array.isArray(c.at) ? c.at : [];
    for (const a of rawAtks){
      if (!a) continue;
      for (const t of (Array.isArray(a.cost) ? a.cost : [])){
        if (t && t !== "Colorless") out.add(t);
      }
      const ae = String(a.e || "");
      for (const m of ae.matchAll(/\{([GRWLPFDMN])\}/g)){
        if (ENERGY_SYM[m[1]]) out.add(ENERGY_SYM[m[1]]);
      }
    }
    return out;
  }

  function _isCopyAttackCard(c){
    if (!c || c.c !== "P") return "";
    const atks = Array.isArray(c.at) ? c.at : [];
    for (const a of atks){
      const ae = String(a && a.e || "");
      if (/choose 1 of your Benched .*?attacks and use it as this attack/i.test(ae)){
        const om = ae.match(/your Benched ((?:Team )?[A-Z][\w.]*'s) Pok[eé]mon/i);
        return om ? om[1] : "*";
      }
    }
    return "";
  }

  function _isDynamicDamageCard(c){
    if (!c || c.c !== "P") return false;
    const atks = Array.isArray(c.at) ? c.at : (Array.isArray(c._atks) ? c._atks : []);
    let bestVal = 0, bestDyn = false;
    for (const a of atks){
      if (!a) continue;
      const dStr = String(a.d || "");
      const v = typeof a.eff === "number" ? a.eff : (parseInt(dStr.replace(/[^\d]/g, ""), 10) || 0);
      const dyn = /[+×x]$/.test(dStr) || !!a.times || (a.bonus > 0) || /for each/i.test(String(a.e || ""));
      if (v > bestVal){ bestVal = v; bestDyn = dyn; }
    }
    return bestDyn;
  }

  function _searchKind(c){
    if (!c || c.c !== "T") return null;
    const S = c._S || {};
    const cRoles = Array.isArray(c._roles) ? c._roles : [];
    const tx = _cardText(c);
    if (cRoles.includes("searchP") || (S.dig && S.dig.poke) ||
        /search your deck for[^.]*?\bPok[eé]mon\b/i.test(tx) ||
        /look at the (?:top|bottom) \d+ cards of your deck[^.]*?\bPok[eé]mon\b/i.test(tx)){
      return "pokemon";
    }
    if (S.tutor || /search your deck for[^.]*?\b(?:Supporter|Item|Tool|Stadium|Trainer)\b/i.test(tx) ||
        /look at the (?:top|bottom) \d+ cards of your deck[^.]*?\b(?:Supporter|Item|Tool|Stadium|Trainer)\b/i.test(tx)){
      return "trainer";
    }
    if (cRoles.includes("searchE") || S.esearch || /search your deck for[^.]*?\bEnergy\b/i.test(tx)){
      return "energy";
    }
    return null;
  }

  function _drawInfo(c){
    if (!c || c.c !== "T") return { drawN: 0, isRefresh: false };
    const tx = _cardText(c);
    const isRefresh = /shuffle your hand into your deck|discard your hand/i.test(tx);
    let drawN = 0;
    for (const m of tx.matchAll(/draw (\d+) cards?/gi)){
      const before = tx.slice(Math.max(0, m.index - 22), m.index);
      if (/opponent\s*$|they\s*$/i.test(before)) continue;
      const n = parseInt(m[1], 10) || 0;
      if (n > drawN) drawN = n;
    }
    for (const m of tx.matchAll(/draw cards until you have (\d+) cards/gi)){
      const before = tx.slice(Math.max(0, m.index - 22), m.index);
      if (/opponent\s*$|they\s*$/i.test(before)) continue;
      const n = parseInt(m[1], 10) || 0;
      if (n > drawN) drawN = n;
    }
    if (!drawN && c._S && c._S.draw && c._S.draw.n){
      drawN = Number(c._S.draw.n) || 0;
    }
    return { drawN, isRefresh };
  }

  function _trainerQuality(c){
    if (!c || c.c !== "T") return _trainerQualityRaw(c);
    let r = _tqMemo.get(c);
    if (!r){ r = _trainerQualityRaw(c); _tqMemo.set(c, r); }
    return r;
  }
  function _trainerQualityRaw(c){
    if (!c || c.c !== "T") return { tier: 2, weakness: 0, kind: "other", drawN: 0, isRefresh: false, searchKind: null };
    const tx = _cardText(c);
    const S = c._S || {};
    const cRoles = Array.isArray(c._roles) ? c._roles : [];
    const sk = _searchKind(c);
    const { drawN, isRefresh } = _drawInfo(c);
    const hasGust = cRoles.includes("gust") || /switch(?: in)? 1 of your opponent's Benched Pok[eé]mon/i.test(tx);
    const hasDisrupt = /(?:each player|your opponent) shuffles their hand|your opponent discards cards from their hand until/i.test(tx);
    const hasSwitch = cRoles.includes("switch") || /switch your Active Pok[eé]mon|have no Retreat Cost|Retreat Cost.*(?:is )?(?:\{C\}+|\d+) less/i.test(tx);
    const hasEvo = !!(S.candy || /skipping (?:the )?Stage 1|skip Stage 1|Evolution Pok[eé]mon|Stage 1 Pok[eé]mon|Stage 2 Pok[eé]mon/i.test(tx));
    const hasDmg = /do (\d+) more damage|gets -(\d+) HP/i.test(tx) || !!(S.buff && S.buff.n);
    const hasAccel = /\battach\b[^.]*\bEnergy\b/i.test(tx);
    const hasRecoverPoke = /from your discard pile[^.]*\bPok[eé]mon\b/i.test(tx) || !!(S.recover && S.recover.p);
    const hasRecoverEne = /from your discard pile[^.]*\bEnergy\b/i.test(tx);
    const hasHeal = /\bheal (?:\d+|all) damage/i.test(tx);
    const hasProtect = /prevent all damage counters.*(?:Benched|bench)|prevent all effects of attacks|gets \+\d+ HP|takes? 1 fewer Prize card|take \d+ less damage/i.test(tx);
    const hasAbiLock = /have no Abilities|no effect/i.test(tx);
    const hasCardDiscardTop = /^discard the top \d+ cards of your deck/i.test(tx.trim());
    const hasConfuseOnly = /are now Confused/i.test(tx) && !hasGust && !hasDisrupt && !sk && !drawN;

    if (c.sub === "Supporter"){
      if (hasGust) return { tier: 3, weakness: 0, kind: "gust", drawN, isRefresh, searchKind: sk };
      if (hasDmg || hasEvo) return { tier: 3, weakness: 0, kind: hasDmg ? "dmg" : "evo", drawN, isRefresh, searchKind: sk };
      if (sk === "pokemon" || sk === "trainer") return { tier: 3, weakness: 0, kind: "search", drawN, isRefresh, searchKind: sk };
      if (hasAccel) return { tier: 3, weakness: 0, kind: "energy_accel", drawN, isRefresh, searchKind: sk };
      if (drawN >= 5 || (isRefresh && drawN >= 4)){
        return { tier: 3, weakness: 0, kind: "strong_draw", drawN, isRefresh, searchKind: sk };
      }
      if (hasDisrupt) return { tier: 3, weakness: 0, kind: "disruption", drawN, isRefresh, searchKind: sk };
      if (hasSwitch || hasProtect || hasRecoverPoke) return { tier: 2, weakness: 0, kind: "utility", drawN, isRefresh, searchKind: sk };
      if (drawN === 4) return { tier: 2, weakness: 5, kind: "mid_draw", drawN, isRefresh, searchKind: sk };
      if (drawN > 0 && drawN <= 3) return { tier: 1, weakness: 26, kind: "weak_draw", drawN, isRefresh, searchKind: sk };
      if (sk === "energy" && !hasAccel) return { tier: 1, weakness: 24, kind: "energy_bulk", drawN, isRefresh, searchKind: sk };
      if (hasHeal) return { tier: 0, weakness: 32, kind: "heal", drawN, isRefresh, searchKind: sk };
      return { tier: 1, weakness: 14, kind: "other", drawN, isRefresh, searchKind: sk };
    }

    // Non-Supporter Trainer (Item / Tool / Stadium)
    if (hasGust || hasEvo || hasDmg || hasDisrupt || hasSwitch || hasProtect || hasAbiLock || hasAccel || sk === "pokemon" || sk === "trainer" || hasRecoverPoke){
      return { tier: 3, weakness: 0, kind: sk === "pokemon" ? "search" : "core", drawN, isRefresh, searchKind: sk };
    }
    if (hasCardDiscardTop) return { tier: 0, weakness: 30, kind: "self_mill", drawN, isRefresh, searchKind: sk };
    if (hasConfuseOnly) return { tier: 0, weakness: 32, kind: "weak_status", drawN, isRefresh, searchKind: sk };
    if (hasHeal) return { tier: 0, weakness: 34, kind: "heal", drawN, isRefresh, searchKind: sk };
    if (sk === "energy") return { tier: 1, weakness: 28, kind: "energy_search", drawN, isRefresh, searchKind: sk };
    if (hasRecoverEne) return { tier: 1, weakness: 20, kind: "energy_recover", drawN, isRefresh, searchKind: sk };
    if (drawN > 0) return { tier: drawN >= 3 ? 2 : 1, weakness: drawN >= 3 ? 0 : 12, kind: "draw", drawN, isRefresh, searchKind: sk };
    return { tier: 2, weakness: 4, kind: "other", drawN, isRefresh, searchKind: sk };
  }

  function _isEnergyTurboDeck(keys){
    for (const [k, qRaw] of Object.entries(keys || {})){
      if ((Number(qRaw) || 0) <= 0) continue;
      const c = _byKey(k);
      if (!c || c.c === "E") continue;
      if (c.c === "T" && _trainerQuality(c).weakness >= 20) continue;
      const tx = c.c === "P"
        ? (Array.isArray(c.ab) ? c.ab.map(a => a && a.e || "").join(" ") : "") + " " +
          (Array.isArray(c.at) ? c.at.map(a => a && a.e || "").join(" ") : "")
        : _cardText(c);
      if (/for each .*?Energy attached|for each .*?Energy you discard|from your discard pile.*Basic .*?Energy|attach .*?Energy cards? from your (?:deck|discard|hand)|attach a Basic Energy card from the top/i.test(tx)){
        return true;
      }
    }
    return false;
  }

  // v3.3: atak skaluje się liczbą dołączonych/odrzuconych Energii (Basic-ex Turbo) — wtedy talia potrzebuje akceleracji Energii, nie tylko jej ilości.
  function _hasEnergyScaling(c){
    if (!c || !Array.isArray(c.at)) return false;
    return c.at.some(a => /for each .{0,40}Energy (?:attached|you discard)|for each .{0,30}Energy card/i.test(String(a && a.e || "")));
  }

  function _isCardInDeckLine(c, ctx){
    if (!c || c.c !== "P") return false;
    const ln = _lineNames(c);
    for (const nm of ln){
      if (ctx.hasName(nm)) return true;
    }
    return false;
  }

  function _isPackageCompatibleWithDeck(pkg, ctx, baseKeys, prior){
    if (!pkg || !Array.isArray(pkg.cards) || !pkg.cards.length) return false;
    const corpus = _getCorpus();
    const isMeta = pkg.source === "meta";
    let addedNewPokeCopies = 0;
    let curPokeCopies = 0;
    for (const [k, qRaw] of Object.entries(baseKeys || {})){
      const q = Number(qRaw) || 0;
      if (q <= 0) continue;
      const c = _byKey(k);
      if (c && c.c === "P") curPokeCopies += q;
    }

    const pkgOwners = new Set();
    let hasForeignEvoOrOwner = false;
    let pkgAllExistingLines = true;
    for (const sp of pkg.cards){
      const k = (sp.k && _byKey(sp.k)) ? sp.k : _keyForName(sp.name, corpus.nameMap);
      const c = k ? _byKey(k) : null;
      if (!c) return false;
      // Protect existing ACE SPEC: never propose a package containing a different ACE SPEC
      if (c.ace && ctx.hasAce && !ctx.hasName(c.n)) return false;

      if (c.c === "P"){
        const own = _cardOwner(c);
        if (own) pkgOwners.add(own);
        const inDeckLine = _isCardInDeckLine(c, ctx);
        const isEvoLine = c.stage === "Stage 1" || c.stage === "Stage 2" || !!c.ev;
        const pkgHasEvoOfThis = pkg.cards.some(o => {
          const ok = (o.k && _byKey(o.k)) ? o.k : _keyForName(o.name, corpus.nameMap);
          const oc = ok ? _byKey(ok) : null;
          return oc && oc.c === "P" && oc.ev && _canonName(oc.ev) === _canonName(c.n);
        });
        if (!inDeckLine){
          pkgAllExistingLines = false;
          if (true){ // v3.2: obce Pokémony blokowane także w pakietach semantycznych (nie tylko z mety)
            // Foreign evolution line or foreign owner Pokemon is strictly blocked!
            if (isEvoLine || pkgHasEvoOfThis) return false;
            if (!isMeta) return false; // v3.2: pakiety semantyczne nigdy nie wprowadzają nowego Pokémona spoza talii
            if (own && !ctx.owners.has(own)) return false;
            // Foreign standalone Basic Pokemon: require archetype backing AND energy compatibility!
            const sc = prior ? prior.scoreOf(k) : { rate: 0, inArchetype: false };
            const needT = _attackEnergyNeeds(c);
            const abT = _abilityEnergyTypes(c);
            const eneCompat = (!needT.size || [...needT].some(t => ctx.deckEnergyTypes.has(t) || ctx.deckTypes.has(t))) &&
                              (!abT.size || [...abT].some(t => ctx.deckEnergyTypes.has(t) || ctx.deckTypes.has(t)));
            if (!prior || prior.archetypeCount === 0) return false;
            if (!sc.inArchetype || sc.rate < 0.6) return false; // v3.2: nowy Pokémon spoza talii tylko, gdy jest w większości list archetypu
            if (!eneCompat && !abT.size) return false;
            hasForeignEvoOrOwner = true;
          }
          addedNewPokeCopies += Math.max(1, Number(sp.qty) || 1);
        } else {
          // Card shares a line with the deck, check owner consistency
          if (own && !ctx.owners.has(own) && !ctx.hasName(c.n)) return false;
          if (!ctx.hasName(c.n)) addedNewPokeCopies += Math.max(1, Number(sp.qty) || 1);
        }
      } else if (c.c === "T"){
        const reqOwn = _cardReqOwners(c);
        if (reqOwn.length && !reqOwn.some(o => ctx.owners.has(o))) return false;
        const reqTy = _cardReqTypes(c);
        if (reqTy.length && !reqTy.some(t => ctx.deckTypes.has(t))) return false;
        const tx = _cardText(c);
        if (/Tera Pok[eé]mon/i.test(tx) && !ctx.hasTera) return false;
        if (/Mega Evolution Pok[eé]mon/i.test(tx) && !ctx.hasMega) return false;
      } else if (c.c === "E"){
        if (c.basicE){
          const et = _getBasicEnergyType(c);
          if (et && !ctx.neededEnergyTypes.has(et) && !ctx.deckTypes.has(et)){
            // Only allow foreign Basic Energy if another card in the same package uses it
            const pkgUsesIt = pkg.cards.some(o => {
              const ok = (o.k && _byKey(o.k)) ? o.k : _keyForName(o.name, corpus.nameMap);
              const oc = ok ? _byKey(ok) : null;
              return oc && oc.c === "P" && (_abilityEnergyTypes(oc).has(et) || _attackEnergyNeeds(oc).has(et));
            });
            if (!pkgUsesIt) return false;
          }
        }
      }
    }

    if (isMeta && addedNewPokeCopies > 0){
      const maxPoke = Math.max(22, curPokeCopies + (pkgAllExistingLines ? 2 : 1));
      if (curPokeCopies + addedNewPokeCopies > maxPoke && !pkgAllExistingLines) return false;
      if (hasForeignEvoOrOwner && curPokeCopies + addedNewPokeCopies > 20) return false;
    }

    if (isMeta && pkgOwners.size){
      for (const own of pkgOwners){
        if (!ctx.owners.has(own) && !pkgAllExistingLines) return false;
      }
    }
    return true;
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

  let _stampMemo = null;
  function _catalogStamp(){
    const nowT = Date.now();
    const refC = (typeof CARDS !== "undefined") ? CARDS : null;
    const refB = (typeof BYKEY !== "undefined") ? BYKEY : null;
    if (_stampMemo && nowT - _stampMemo.t < 150 && _stampMemo.c === refC && _stampMemo.b === refB && _stampMemo.n === (refC && refC.length)) return _stampMemo.v;
    const v = _catalogStampRaw();
    _stampMemo = { t: nowT, c: refC, b: refB, n: refC && refC.length, v };
    return v;
  }
  function _catalogStampRaw(){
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
        const et = _getBasicEnergyType(c);
        if (et && abNeed.has(et) && String(why).includes(et)) bad.delete(k);
      }
    }
    let hasMega = false;
    for (const [k, qRaw] of Object.entries(keys || {})){
      if ((Number(qRaw) || 0) <= 0) continue;
      const c = _byKey(k);
      if (c && c.c === "P" && c.mega){ hasMega = true; break; }
    }
    for (const [k, why] of [...bad.entries()]){
      const c = _byKey(k);
      if (!c || c.c !== "P" || !c.ev) continue;
      if (_hasSelfBenchAbility(c)){
        const tx = _cardText(c);
        if (!/Mega Evolution/i.test(tx) || hasMega) bad.delete(k);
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
    if (!c || typeof c !== "object") return _classifyCardRaw(c);
    let r = _classMemo.get(c);
    if (!r){ r = _classifyCardRaw(c); _classMemo.set(c, r); }
    return r;
  }
  // v3.3: akceleracja Energii = dokładanie/przenoszenie Energii poza normalnym dołożeniem (z talii, odrzuconych, ręki lub między Pokémonami); sam „search Basic Energy do ręki” się nie liczy.
  const ENERGY_ACCEL_RE = /(?:attach|move)\b[^.]{0,90}Energy[^.]{0,140}?(?:from (?:your|1 of your) (?:discard pile|deck|hand|Pok[eé]mon)|to (?:1 of )?your (?:Benched )?Pok[eé]mon|to (?:that|this|another) Pok[eé]mon|onto)/i;
  function _classifyCardRaw(c){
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
      searchKind: null,
      drawN: 0,
      isRefresh: false,
      supTier: 2,
      weakness: 0,
      evoSkip: false,
      evoSearch: false,
      energyAccel: false,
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
      // v3.3: akceleracja Energii z Umiejętności (tekst samych zdolności, bez ataków)
      if (Array.isArray(c.ab) && c.ab.some(a => ENERGY_ACCEL_RE.test(String(a && a.e || "")))) meta.energyAccel = true;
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

    const sk = _searchKind(c);
    const { drawN, isRefresh } = _drawInfo(c);
    if (ENERGY_ACCEL_RE.test(tx)) meta.energyAccel = true;
    const tq = _trainerQuality(c);
    meta.searchKind = sk;
    meta.drawN = drawN;
    meta.isRefresh = isRefresh;
    meta.supTier = tq.tier;
    meta.weakness = tq.weakness;
    const isSearch = !!sk || cRoles.includes("searchP") || cRoles.includes("searchE") ||
      !!(S.search || S.tutor || S.dig || S.esearch) ||
      /search your deck for (?:a|an|up to \d+|any number of) (?:[^.,]*?)(?:Pok[eé]mon|Supporter|Trainer|Item|Energy)/i.test(tx) ||
      /look at the (?:top|bottom) \d+ cards of your deck.*(?:Supporter|Pok[eé]mon|Trainer|hand)/i.test(tx);
    const isDraw = cRoles.includes("draw") || !!S.draw || drawN > 0 ||
      /(?<!opponent )(?<!they )\bdraws? (?:\d+|a) cards?\b|shuffle your hand into your deck.*draw \d+|draw cards until/i.test(tx);
    if (isSearch){
      meta.search = true;
      if (sk !== "energy" || c.sub !== "Item") roles.add("konsystencja");
    } else if (isDraw && tq.tier >= 2){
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
    const counts = { progi_hp: 0, gust: 0, ewolucja: 0, ochrona: 0, atakujacy: 0, konsystencja: 0 };
    let hasEvoPoke = false;
    let hasAtkPoke = false;
    for (const sp of cardsSpec){
      const c = sp.c || _byKey(sp.k);
      if (!c) continue;
      const { roles, meta } = _classifyCard(c);
      if (meta.dmgBoost > 0 || meta.hpCut > 0) counts.progi_hp += 3;
      if (roles.has("gust")) counts.gust += 3;
      if (meta.evoSkip || meta.evoSearch) counts.ewolucja += 3;
      if (meta.protection || roles.has("switch") || roles.has("disruption")) counts.ochrona += 2;
      if (c.c === "P"){
        const isEvo = c.stage === "Stage 1" || c.stage === "Stage 2" || !!c.ev;
        const isAtk = !!(c.ex || c.mega || _cardDmg(c) >= 90);
        if (isEvo){ hasEvoPoke = true; counts.ewolucja += 4; }
        else if (isAtk){ hasAtkPoke = true; counts.atakujacy += 4; }
        else if (roles.has("konsystencja") || roles.has("recovery")) counts.konsystencja += 1;
        else if (_cardDmg(c) >= 60){ hasAtkPoke = true; counts.atakujacy += 2; }
      } else {
        if (roles.has("konsystencja") || roles.has("recovery")) counts.konsystencja += 1;
      }
    }
    let best = hasEvoPoke ? "ewolucja" : (hasAtkPoke ? "atakujacy" : "konsystencja");
    let bestV = 0;
    const order = ["progi_hp", "gust", "ewolucja", "ochrona", "atakujacy", "konsystencja"];
    for (const g of order){
      if ((hasEvoPoke || hasAtkPoke) && g === "konsystencja") continue;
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

  /* ---------- 1. Dynamiczne progi HP z bieżącej mety (z podziałem na progi nagród) ---------- */
  function _finalizeQuantiles(samples){
    if (!samples.length) return [];
    const sorted = samples.slice().sort((a, b) => a.v - b.v);
    const raw = [_weightedQuantile(sorted, 0.5), _weightedQuantile(sorted, 0.75), _weightedQuantile(sorted, 0.9)];
    const uniq = [];
    for (const v of raw){
      if (v > 0 && !uniq.includes(v)) uniq.push(v);
    }
    uniq.sort((a, b) => a - b);
    if (uniq.length < 3){
      for (const p of [0.25, 0.65, 0.85, 0.95, 0.1]){
        if (uniq.length >= 3) break;
        const v = _weightedQuantile(sorted, p);
        if (v > 0 && !uniq.includes(v)) uniq.push(v);
      }
      uniq.sort((a, b) => a - b);
    }
    return uniq;
  }

  function metaHpBenchmarksByPrize(){
    const corpus = _getCorpus();
    if (_hpPrizeCache && _hpPrizeStamp === corpus.stamp){
      return {
        1: _hpPrizeCache[1].slice(),
        2: _hpPrizeCache[2].slice(),
        3: _hpPrizeCache[3].slice(),
        all: _hpPrizeCache.all.slice()
      };
    }

    const byPrize = { 1: [], 2: [], 3: [] };
    const allSamples = [];
    for (const rec of corpus.decks){
      const w = Math.max(1, rec.lists || 1);
      const attackers = [];
      for (const [nm, q] of Object.entries(rec.byName)){
        if (q <= 0) continue;
        const k = _keyForName(nm, corpus.nameMap);
        const c = k ? _byKey(k) : null;
        if (!c || c.c !== "P" || !(c.hp > 0)) continue;
        const dmg = _cardDmg(c);
        const pz = _prizeValue(c);
        if (dmg >= 60 || c.ex || c.mega || c.stage === "Stage 2"){
          const stageW = (c.ex || c.mega) ? 3 : (c.stage === "Stage 2" ? 3 : (c.stage === "Stage 1" ? 2 : 1));
          const dmgW = dmg >= 80 ? 1.5 : 0.8;
          attackers.push({ hp: c.hp, pz, sc: stageW * dmgW * Math.min(q, 4) });
        }
      }
      if (!attackers.length){
        for (const [nm, q] of Object.entries(rec.byName)){
          const k = _keyForName(nm, corpus.nameMap);
          const c = k ? _byKey(k) : null;
          if (c && c.c === "P" && c.hp > 0) attackers.push({ hp: c.hp, pz: _prizeValue(c), sc: q });
        }
      }
      attackers.sort((a, b) => b.sc - a.sc);
      for (let i = 0; i < Math.min(2, attackers.length); i++){
        const wt = w * (i === 0 ? 1 : 0.5);
        allSamples.push({ v: attackers[i].hp, w: wt });
        if (byPrize[attackers[i].pz]) byPrize[attackers[i].pz].push({ v: attackers[i].hp, w: wt });
      }
    }

    if (!allSamples.length){
      for (const { c } of _allCatalogCards()){
        if (c.c !== "P" || !(c.hp > 0)) continue;
        if (_cardDmg(c) >= 60 || c.ex || c.mega){
          const wt = (c.ex || c.mega) ? 2 : 1;
          const pz = _prizeValue(c);
          allSamples.push({ v: c.hp, w: wt });
          if (byPrize[pz]) byPrize[pz].push({ v: c.hp, w: wt });
        }
      }
    }

    const res = {
      1: _finalizeQuantiles(byPrize[1]),
      2: _finalizeQuantiles(byPrize[2]),
      3: _finalizeQuantiles(byPrize[3]),
      all: _finalizeQuantiles(allSamples)
    };
    _hpPrizeCache = res;
    _hpPrizeStamp = corpus.stamp;
    _hpBenchCache = res.all;
    _hpBenchStamp = corpus.stamp;
    return {
      1: res[1].slice(),
      2: res[2].slice(),
      3: res[3].slice(),
      all: res.all.slice()
    };
  }

  function metaHpBenchmarks(opts){
    const byP = metaHpBenchmarksByPrize();
    const pz = opts && (opts.prize === 1 || opts.prize === 2 || opts.prize === 3) ? opts.prize : 0;
    if (pz && byP[pz] && byP[pz].length) return byP[pz];
    return byP.all;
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
      crossEnergy: [],
      energyAccel: []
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
      if (meta.energyAccel && c.c === "T") pools.energyAccel.push(base);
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

    const buildPkg = (rp) => {
      const owners = new Set();
      let hasPokemon = false, hasEvo = false, hasAttacker = false;
      for (const s of rp.specs){
        if (s.c && s.c.c === "P"){
          hasPokemon = true;
          if (s.c.stage === "Stage 1" || s.c.stage === "Stage 2" || s.c.ev) hasEvo = true;
          if (s.c.ex || s.c.mega || _cardDmg(s.c) >= 90) hasAttacker = true;
          const own = _cardOwner(s.c);
          if (own) owners.add(own);
        }
      }
      return {
        id: "meta:" + _hashStr(rp.names.join("|")),
        name: rp.names.join(" + "),
        group: _inferPackageGroup(rp.specs),
        source: "meta",
        hasPokemon,
        hasEvo,
        hasAttacker,
        owners: [...owners],
        lift: +rp.lift.toFixed(2),
        support: rp.support,
        score: +rp.score.toFixed(2),
        cards: rp.specs.map(s => ({ name: s.name, k: s.k, qty: s.qty, medianQty: s.medianQty })),
        cond: _makeMetaCond(rp.specs)
      };
    };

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
    if (opts && (opts.deckKeys || opts.ctx)){
      const dCtx = opts.ctx || _deckCtx(opts.deckKeys);
      const dPrior = opts.prior || (opts.deckKeys ? metaPrior(opts.deckKeys) : null);
      return out.filter(p => _isPackageCompatibleWithDeck(p, dCtx, opts.deckKeys || {}, dPrior));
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
    const byPrize = metaHpBenchmarksByPrize();
    const benchmarks = byPrize.all;
    const mainAtk = ctx.attackers[0] || null;
    const bestDmg = mainAtk ? mainAtk.dmg : 0;
    const isDynamic = !!(mainAtk && (mainAtk.isDynamic || (mainAtk.isCopy && bestDmg === 0)));
    const atkPrize = mainAtk ? mainAtk.prize : 2;
    const thresholds = benchmarks.map(hp => {
      const gap = hp - bestDmg;
      const boostedGap = hp - (bestDmg + ctx.maxBoost + ctx.pingReach);
      let status = "ok";
      if (bestDmg === 0 || (isDynamic && bestDmg < 80)) status = "dynamic";
      else if (gap > 0 && gap <= 50) status = "near";
      else if (gap > 50) status = "short";
      const prizeTier = byPrize[3].includes(hp) ? 3 : (byPrize[2].includes(hp) ? 2 : 1);
      return { hp, dmg: bestDmg, gap, boostedGap, status, prizeTier };
    });
    const nearMisses = isDynamic && bestDmg < 80 ? [] : thresholds.filter(t => t.status === "near");
    return { benchmarks, benchmarksByPrize: byPrize, atkPrize, mainAtk, bestDmg, isDynamic, thresholds, nearMisses };
  }

  function discoverSemanticPackages(keys, opts){
    const base = keys || {};
    const o = opts || {};
    const ctx = o.ctx || _deckCtx(base);
    const prior = o.prior || metaPrior(base);
    const markOk = _markOkFn(o);
    const onlyOk = _onlyOkFlag(o);
    const catOk = typeof o.catOk === "function" ? o.catOk : (() => true);
    const pools = discoverRolePools({ markOk, onlyOk, catOk });
    const nameMap = _buildNameMap();
    const evoG = _evoGraph();
    const out = [];
    const seen = new Set();

    const byWeight = (a, b) => (_priorWeight(prior, b.k) - _priorWeight(prior, a.k)) || a.name.localeCompare(b.name);
    const pushPkg = (reason, group, name, rawSpecs, condFn) => {
      const validSpecs = rawSpecs.filter(s => s && s.c && !(s.c.ace && ctx.hasAce && !ctx.hasName(s.c.n)));
      const specs = _clampPackageQty(validSpecs, 4);
      if (!specs.length) return;
      const sigKey = reason + ":" + specs.map(s => s.name).sort().join("|");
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

    // (0a) Naprawa rozbitych linii ewolucji Stage 2 / Stage 1 (pomijając self-bench Ability).
    const skippersSorted = pools.evoSkip.slice().sort(byWeight);
    const evoSearchSorted = pools.evoSearch.slice().sort(byWeight);
    for (const line of ctx.evoLines){
      if (!line.broken && !line.slow) continue;
      if (line.hasStage2){
        const s1Need = Math.max(0, Math.min(2, Math.max(2, line.s2Count) - line.s1Count));
        if (s1Need > 0 && line.s1Name){
          const s1Key = evoG.keyByName.get(line.s1Name) || _keyForName(line.s1Name, nameMap);
          const s1Card = s1Key ? _byKey(s1Key) : null;
          if (s1Card && markOk(s1Card) && catOk(s1Key) && (!onlyOk || !_isTodo(s1Key))){
            const specs = [{ name: _canonName(s1Card.n), k: s1Key, c: s1Card, qty: Math.min(2, s1Need) }];
            if (skippersSorted.length && ctx.evoSkipCount < 3){
              const sk = skippersSorted[0];
              if (sk.name !== specs[0].name) specs.push({ name: sk.name, k: sk.k, c: sk.c, qty: 1 });
            }
            pushPkg(
              "evo_repair",
              "ewolucja",
              specs.map(s => s.name).join(" + "),
              specs,
              (dCtx) => specs.some(s => dCtx.qtyName(s.name) < 4)
            );
          }
        }
        if (skippersSorted.length && ctx.evoSkipCount < 3){
          const sk = skippersSorted[0];
          const partner = evoSearchSorted.find(x => x.name !== sk.name && _cardReqCompat(x.c, ctx));
          const specs = [{ name: sk.name, k: sk.k, c: sk.c, qty: Math.min(2, 4 - ctx.qtyName(sk.name)) }];
          if (partner && ctx.qtyName(partner.name) < 4 && specs[0].qty < 2){
            specs.push({ name: partner.name, k: partner.k, c: partner.c, qty: 1 });
          }
          if (specs[0].qty > 0){
            pushPkg(
              "evo_repair",
              "ewolucja",
              specs.map(s => s.name).join(" + "),
              specs,
              (dCtx) => dCtx.hasStage2 && specs.some(s => dCtx.qtyName(s.name) < 4)
            );
          }
        }
      }
    }

    // (0a2) v3.3: akceleracja Energii dla talii z atakiem skalowanym Energią (archetyp turbo) — 2 najlepsze karty z puli efektów, wg wagi w mecie.
    if (ctx.turboAttack && ctx.energyAccelCount < 4){
      const accel = pools.energyAccel
        .filter(x => _cardReqCompat(x.c, ctx) && ctx.qtyName(x.name) < (x.c.ace ? 1 : 4) && !(x.c.sub === "Supporter" && _trainerQuality(x.c).weakness >= 20))
        .sort(byWeight);
      for (const a of accel.slice(0, 3)){
        pushPkg(
          "energy_accel",
          "konsystencja",
          a.name,
          [{ name: a.name, k: a.k, c: a.c, qty: a.c.ace ? 1 : Math.min(2, 4 - ctx.qtyName(a.name)) }],
          (dCtx) => dCtx.turboAttack && dCtx.energyAccelCount < 6 && dCtx.qtyName(a.name) < (a.c.ace ? 1 : 4)
        );
      }
    }

    // (0b) Naprawa balansu Energii: brakujący typ Energii wymagany przez ataki/zdolności Pokémonów w talii.
    for (const et of ctx.missingEnergyTypes.concat(ctx.skewedEnergyTypes)){
      const eneKey = _keyForName("Basic " + et + " Energy", nameMap);
      const eneCard = eneKey ? _byKey(eneKey) : null;
      if (!eneCard || !markOk(eneCard) || !catOk(eneKey)) continue;
      const have = ctx.energyByType.get(et) || 0;
      const wantAdd = have === 0 ? 2 : (have === 1 ? 2 : 1);
      pushPkg(
        "energy_fix",
        "konsystencja",
        eneCard.n,
        [{ name: _canonName(eneCard.n), k: eneKey, c: eneCard, qty: wantAdd }],
        (dCtx) => (dCtx.energyByType.get(et) || 0) < have + wantAdd
      );
    }

    // (0c) Rdzeń archetypu z korpusu mety (tylko kompatybilne Trainery, Energie i własne linie).
    if (prior && prior.archetypeCount > 0){
      const minArchRate = prior.archetypeCount >= 3 ? 0.33 : 0.5;
      const archCands = [...prior.byName.values()]
        .filter(sc => sc.inArchetype && sc.rate >= minArchRate)
        .sort((a, b) => (b.weight - a.weight) || a.name.localeCompare(b.name));
      let archAdded = 0;
      for (const sc of archCands){
        if (archAdded >= 10) break;
        const k = _keyForName(sc.name, nameMap);
        const c = k ? _byKey(k) : null;
        if (!c || !markOk(c) || !catOk(k) || (onlyOk && _isTodo(k))) continue;
        if (c.ace && ctx.hasAce && !ctx.hasName(c.n)) continue;
        const have = ctx.qtyName(sc.name);
        const targetQ = c.basicE
          ? Math.min(10, Math.max(1, Math.round(sc.avgQty || 1)))
          : (c.ace ? 1 : Math.min(4, Math.max(1, Math.round(sc.avgQty || 1))));
        const gap = targetQ - have;
        if (gap <= 0) continue;

        if (c.c === "P"){
          const inLine = _isCardInDeckLine(c, ctx);
          const own = _cardOwner(c);
          if (own && !ctx.owners.has(own)) continue;
          const isBasicUtil = c.stage === "Basic" && sc.rate >= 0.5 && !c.mega && _cardDmg(c) < 120 &&
            (have >= 2 || (Array.isArray(c.ab) && c.ab.length > 0) || c.ex);
          if (!inLine && !isBasicUtil) continue;
          if (have >= 1 && !inLine && !(Array.isArray(c.ab) && c.ab.length > 0)) continue;
          if (c.ev && !inLine) continue;
        } else if (c.c === "T"){
          if (!_cardReqCompat(c, ctx)) continue;
          if (_trainerQuality(c).weakness >= 20) continue;
        } else if (c.c === "E"){
          if (c.basicE){
            const et = _getBasicEnergyType(c);
            if (!et || (!ctx.neededEnergyTypes.has(et) && !ctx.deckTypes.has(et))) continue;
            if (ctx.energyCount >= 12 && (ctx.energyByType.get(et) || 0) >= 2) continue;
          } else {
            if (!_cardReqCompat(c, ctx)) continue;
            if (ctx.energyCount >= 12 && !ctx.deadEnergyTypes.length) continue;
          }
        }

        const addQ = c.ace ? 1 : Math.min(2, gap);
        const grp = _inferPackageGroup([{ k, c, name: _canonName(c.n), qty: addQ }]);
        pushPkg(
          "arch_core",
          grp,
          _canonName(c.n),
          [{ name: _canonName(c.n), k, c, qty: addQ }],
          (dCtx) => dCtx.qtyName(sc.name) < targetQ
        );
        archAdded++;
      }
    }

    // (1) Cross-type Energy: tylko jeśli karta już jest w talii, należy do archetypu lub brak korpusu archetypu.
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
      if (crossAdded >= 3) break;
      if (ce.c.ev && !ctx.hasName(ce.c.ev) && !ctx.hasName(ce.name)) continue;
      const cePrior = prior ? prior.scoreOf(ce.k) : { inArchetype: false };
      if (!ctx.hasName(ce.name) && prior && prior.archetypeCount > 0 && !cePrior.inArchetype) continue;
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
      const skippers = pools.evoSkip.filter(x => _cardReqCompat(x.c, ctx)).slice().sort(byWeight);
      const evoSearchers = pools.evoSearch.filter(x => _cardReqCompat(x.c, ctx)).slice().sort(byWeight);
      const searchers = pools.konsystencja.filter(x => x.meta.searchKind === "pokemon" && x.cat === "T" && _cardReqCompat(x.c, ctx)).sort(byWeight);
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
      const evoSearchers = pools.evoSearch.filter(x => _cardReqCompat(x.c, ctx)).slice().sort(byWeight);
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

    // (2b) Silny draw (tier 3) i wyszukiwanie Pokémonów (nie szukanie samej Energii).
    const strongDraw = pools.konsystencja
      .filter(x => x.cat === "T" && x.c.sub === "Supporter" && x.meta.supTier >= 3 && _cardReqCompat(x.c, ctx) && ctx.qtyName(x.name) < (x.c.ace ? 1 : 4))
      .sort((a, b) => (_priorWeight(prior, b.k) - _priorWeight(prior, a.k)) || (b.meta.drawN - a.meta.drawN) || a.name.localeCompare(b.name));
    if (strongDraw.length){
      const sd = strongDraw[0];
      const addQ = sd.c.ace ? 1 : Math.min(2, 4 - ctx.qtyName(sd.name));
      pushPkg(
        "strong_draw",
        "konsystencja",
        sd.name,
        [{ name: sd.name, k: sd.k, c: sd.c, qty: addQ }],
        (dCtx) => dCtx.qtyName(sd.name) < (sd.c.ace ? 1 : 4)
      );
    }
    const pokeSearchers = pools.konsystencja
      .filter(x => x.cat === "T" && x.meta.searchKind === "pokemon" && _cardReqCompat(x.c, ctx) && ctx.qtyName(x.name) < (x.c.ace ? 1 : 4))
      .sort(byWeight);
    if (pokeSearchers.length){
      const pick = pokeSearchers.slice(0, 2).filter((x, i) => i === 0 || (!x.c.ace && !pokeSearchers[0].c.ace));
      pushPkg(
        "core_search",
        "konsystencja",
        pick.map(x => x.name).join(" + "),
        pick.map(x => ({ name: x.name, k: x.k, c: x.c, qty: 1 })),
        (dCtx) => pick.some(x => dCtx.qtyName(x.name) < (x.c.ace ? 1 : 4))
      );
    }

    // (3) Archetyp / Właściciel / Tag (_owner, tera, mega).
    const allCards = _allCatalogCards().filter(({ k, c }) => markOk(c) && (!onlyOk || !_isTodo(k)) && catOk(k));
    if (ctx.owners.size){
      for (const owner of ctx.owners){
        const matches = [];
        for (const { k, c } of allCards){
          if (c.ace && ctx.hasAce && !ctx.hasName(c.n)) continue;
          const tx = _cardText(c);
          const sameOwn = _cardOwner(c) === owner;
          const refOwn = tx.includes(owner + " Pokémon") || tx.includes(owner + " Pokemon") || (c._S && c._S.search && c._S.search.owner === owner);
          if (refOwn || (sameOwn && c.c === "P" && !ctx.hasName(c.n) && !c.ev)){
            if (c.c === "T" && ctx.qtyName(c.n) < (c.ace ? 1 : 4)){
              matches.push({ k, name: _canonName(c.n), c });
            } else if (!ctx.hasName(c.n) && c.c === "P"){
              matches.push({ k, name: _canonName(c.n), c });
            }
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
        .filter(({ c }) => c.c === "T" && _classifyCard(c).meta.teraSynergy && !ctx.hasName(c.n) && _cardReqCompat(c, ctx))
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
        .filter(({ c }) => c.c === "T" && _classifyCard(c).meta.megaSynergy && !ctx.hasName(c.n) && _cardReqCompat(c, ctx))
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
        if (b.c.ace && ctx.hasAce && !ctx.hasName(b.name)) return false;
        if (b.meta.boostNonRuleBox && !ctx.hasNonExAttacker) return false;
        if (b.meta.boostOnlyType && !ctx.deckTypes.has(b.meta.boostOnlyType)) return false;
        if (b.meta.boostOnlyOwner && !ctx.owners.has(b.meta.boostOnlyOwner)) return false;
        if (b.meta.hpCut > 0 && b.meta.dmgBoost === 0 && !hpInfo.nearMisses.some(t => t.hp >= 280)) return false;
        return (b.meta.dmgBoost > 0 || b.meta.hpCut > 0);
      });
      compatBoosters.sort((a, b) => {
        const wDiff = _priorWeight(prior, b.k) - _priorWeight(prior, a.k);
        if (wDiff !== 0) return wDiff;
        const va = Math.max(a.meta.dmgBoost, a.meta.hpCut);
        const vb = Math.max(b.meta.dmgBoost, b.meta.hpCut);
        const aCov = va >= targetGap ? 1 : 0;
        const bCov = vb >= targetGap ? 1 : 0;
        if (aCov !== bCov) return bCov - aCov;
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
      { role: "konsystencja", group: "konsystencja", pickN: 2, filter: x => x.cat === "T" && x.meta.weakness === 0 && _cardReqCompat(x.c, ctx) },
      { role: "gust",         group: "gust",         pickN: 1, filter: x => x.cat === "T" && _cardReqCompat(x.c, ctx) },
      { role: "disruption",   group: "ochrona",      pickN: 1, filter: x => x.cat === "T" && _cardReqCompat(x.c, ctx) },
      { role: "recovery",     group: "konsystencja", pickN: 1, filter: x => x.cat === "T" && x.meta.weakness < 20 && _cardReqCompat(x.c, ctx) },
      { role: "switch",       group: "ochrona",      pickN: 2, filter: x => (x.cat === "T" && _cardReqCompat(x.c, ctx)) || (x.c.c === "P" && x.c.stage === "Basic" && !_cardOwner(x.c) && (_priorWeight(prior, x.k) > 0 || !prior || prior.archetypeCount === 0)) }
    ];
    for (const rs of roleSpecs){
      const arr = pools[rs.role].filter(rs.filter).filter(x => {
        if (x.c.ace && ctx.hasAce && !ctx.hasName(x.name)) return false;
        return ctx.qtyName(x.name) < (x.c.ace ? 1 : 4);
      }).sort(byWeight);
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

  /* ---------- Dwupoziomowy silnik odkrywania synergii (semantic FIRST + compatibility-gated meta) ---------- */
  function discoverPackages(keys, opts){
    const base = keys || {};
    const o = opts || {};
    const ctx = o.ctx || _deckCtx(base);
    const prior = o.prior || metaPrior(base);
    const semPkgs = discoverSemanticPackages(base, Object.assign({}, o, { ctx, prior }));
    const metaPkgsRaw = discoverMetaPackages({ markOk: o.markOk, onlyOk: o.onlyOk, limit: o.metaLimit || 24 });
    const metaPkgs = metaPkgsRaw.filter(p => _isPackageCompatibleWithDeck(p, ctx, base, prior));
    const out = [];
    const seen = new Set();
    for (const pkg of semPkgs.concat(metaPkgs)){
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

    const baseCtx = _deckCtx(baseKeys);
    const addedMeta = diff.added.map(it => {
      const sc = prior.scoreOf(it.k);
      const c = _byKey(it.k);
      const usedRate = prior.archetypeCount > 0 ? sc.rate : sc.globalRate;
      const isForeignPoke = !!(c && c.c === "P" && !_isCardInDeckLine(c, baseCtx));
      return { k: it.k, name: it.name, delta: it.delta, rate: usedRate, archRate: sc.rate, globalRate: sc.globalRate, count: sc.count, globalCount: sc.globalCount, isForeignPoke };
    });

    const minRate = addedMeta.length ? Math.min(...addedMeta.map(x => x.rate)) : 0;
    const avgRate = addedMeta.length ? addedMeta.reduce((s, x) => s + x.rate, 0) / addedMeta.length : 0;
    const maxRate = addedMeta.length ? Math.max(...addedMeta.map(x => x.rate)) : 0;
    const avgGlobal = addedMeta.length ? addedMeta.reduce((s, x) => s + x.globalRate, 0) / addedMeta.length : 0;
    const metaPct = Math.round(avgRate * 100);
    const globalPct = Math.round(avgGlobal * 100);
    const hasWeakForeignPoke = addedMeta.some(x => x.isForeignPoke && x.rate < 0.25);
    const archFitOk = prior.archetypeCount === 0 || (prior.archetypeSim >= 0.4 || minRate >= 0.33);

    let tag = "neutral";
    let label = "Bez wyraźnego zysku";
    let badgeCls = "labv3-neu";
    if (biasWarn.bias){
      tag = "ostroznie";
      label = "Ostrożnie (niepewny efekt)";
      badgeCls = "labv3-warn";
    } else if (hasGain && addedMeta.length > 0 && minRate >= 0.2 && archFitOk && !hasWeakForeignPoke){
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
  // v3.2: dokładne (hipergeometryczne, bez losowania) P(ręka startowa 7 kart ma Basica i Supportera/Item-szukanie) — T1 "play%".
  function _t1PlayExact(keys){
    let N = 0, nB = 0, nS = 0;
    for (const [k, qRaw] of Object.entries(keys || {})){
      const q = Math.floor(Number(qRaw) || 0);
      if (q <= 0) continue;
      N += q;
      const c = _byKey(k);
      if (!c) continue;
      if (c.c === "P" && c.stage === "Basic") nB += q;
      else if (c.c === "T" && (c.sub === "Supporter" || (c.sub === "Item" && _classifyCard(c).meta.search))) nS += q;
    }
    if (N < 7) return 0;
    const none = (m) => {
      if (N - m < 7) return 0;
      let p = 1;
      for (let i = 0; i < 7; i++) p *= (N - m - i) / (N - i);
      return p;
    };
    return 100 * (1 - none(nB) - none(nS) + none(nB + nS));
  }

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
    let basicCount = 0, smallBasics = 0, energyCount = 0, specialEnergyCount = 0;
    let supCount = 0, strongSupCount = 0, weakSupCount = 0;
    let searchCount = 0, pokeSearchCount = 0, eneSearchCount = 0;
    let gustCount = 0, retreatCount = 0, protectionCount = 0, dmgBoostCount = 0, evoAccelCount = 0, evoSkipCount = 0, energyAccelCount = 0;
    let hasStage2 = false, hasEvo = false, hasNonExAttacker = false, hasExAttacker = false;
    let hasTera = false, hasMega = false, hasAnc = false, hasFut = false;
    let maxToolBoost = 0, maxSupBoost = 0, maxItemBoost = 0, maxHpCut = 0;
    const basicETypes = new Set();
    const energyByType = new Map();
    const neededAttackTypes = new Set();
    const neededAbilityTypes = new Set();
    const neededEnergyTypes = new Set();
    const deckEnergyTypes = new Set();
    const deckTypes = new Set();
    const owners = new Set();
    const attackers = [];
    const pingCands = [];
    const aceKeys = new Set();
    const evoMap = new Map();
    const evoG = _evoGraph();
    const starK = (typeof LAB !== "undefined" && LAB && LAB.star) ? LAB.star : null;
    const starCard = starK ? _byKey(starK) : null;
    const starLineNames = starCard ? _lineNames(starCard) : new Set();
    const hasEnergyTurbo = _isEnergyTurboDeck(keys);
    const ancRe = typeof LAB_ANC !== "undefined" ? LAB_ANC : null;
    const futRe = typeof LAB_FUT !== "undefined" ? LAB_FUT : null;
    const copyOwners = new Set();
    const primaryAtkNeeds = new Set();

    for (const [k, qRaw] of Object.entries(keys || {})){
      const q = Number(qRaw) || 0;
      if (q <= 0) continue;
      const c = _byKey(k);
      if (!c) continue;
      const { roles, meta } = _classifyCard(c);
      if (c.ace) aceKeys.add(k);

      if (c.c === "P"){
        for (const t of (Array.isArray(c.t) ? c.t : [])) deckTypes.add(t);
        const own = _cardOwner(c);
        if (own) owners.add(own);
        if (c.tera) hasTera = true;
        if (c.mega) hasMega = true;
        if (ancRe && ancRe.test(String(c.n || ""))) hasAnc = true;
        if (futRe && futRe.test(String(c.n || ""))) hasFut = true;

        const copyOwnerHere = _isCopyAttackCard(c);
        if (copyOwnerHere) copyOwners.add(copyOwnerHere);
        const atkNeeds = _attackEnergyNeeds(c);
        for (const t of atkNeeds){ neededAttackTypes.add(t); neededEnergyTypes.add(t); }
        const abNeeds = _abilityEnergyTypes(c);
        for (const t of abNeeds){ neededAbilityTypes.add(t); neededEnergyTypes.add(t); }
        const isSelfKoUtil = _hasSelfKoSupportAbility(c);
        const isPrimaryAtk = k === starK || starLineNames.has(_canonName(c.n)) ||
          (!isSelfKoUtil && q >= 2 && (_cardDmg(c) >= 60 || !!copyOwnerHere) && (c.ex || c.mega || c.stage === "Stage 2" || c.stage === "Stage 1" || !copyOwnerHere));
        if (isPrimaryAtk){
          const ownHere = _cardOwner(c);
          const isCopiedTech = copyOwners.size > 0 && !copyOwnerHere &&
            ([...copyOwners].some(co => co === "*" || (ownHere && co === ownHere)));
          if (!isCopiedTech || k === starK){
            for (const t of atkNeeds) primaryAtkNeeds.add(t);
          }
        }

        const selfBench = _hasSelfBenchAbility(c);
        if (c.stage === "Basic"){
          basicCount += q;
          if ((c.hp || 0) <= 70) smallBasics += q;
        } else if (c.stage === "Stage 1"){
          if (!selfBench) hasEvo = true;
        } else if (c.stage === "Stage 2"){
          if (!selfBench){ hasEvo = true; hasStage2 = true; }
        }

        if (!selfBench){
          const rootNm = _lineRootName(c);
          if (rootNm){
            let lr = evoMap.get(rootNm);
            if (!lr){
              lr = { root: rootNm, basicCount: 0, s1Count: 0, s2Count: 0, s1Name: "", s2Name: "", hasStage1: false, hasStage2: false };
              evoMap.set(rootNm, lr);
            }
            if (c.stage === "Basic") lr.basicCount += q;
            else if (c.stage === "Stage 1"){ lr.s1Count += q; lr.hasStage1 = true; lr.s1Name = _canonName(c.n); }
            else if (c.stage === "Stage 2"){
              lr.s2Count += q; lr.hasStage2 = true; lr.s2Name = _canonName(c.n);
              if (c.ev && !lr.s1Name) lr.s1Name = _canonName(c.ev);
            }
          }
        }

        const dmg = _cardDmg(c);
        const copyOwner = _isCopyAttackCard(c);
        const isDyn = _isDynamicDamageCard(c);
        const inStarLine = starLineNames.has(_canonName(c.n));
        if (dmg > 0 || copyOwner || k === starK){
          attackers.push({
            k, name: c.n || "", qty: q, dmg,
            isStar: k === starK,
            inStarLine,
            isEx: !!(c.ex || c.mega),
            prize: _prizeValue(c),
            stage: c.stage || "",
            isCopy: !!copyOwner,
            copyOwner,
            isDynamic: isDyn,
            owner: own
          });
          if (dmg >= 60 || copyOwner){
            if (c.ex || c.mega) hasExAttacker = true;
            else hasNonExAttacker = true;
          }
        }
        if (meta.protection) protectionCount += q;
        if (meta.energyAccel) energyAccelCount += q;
        if (meta.retreatFree || roles.has("switch")) retreatCount += q;
        if (meta.search){ searchCount += q; pokeSearchCount += q; }
        if (roles.has("gust")) gustCount += q;
        if (meta.pingDmg > 0){
          pingCands.push({ ping: meta.pingDmg, needTypes: abNeeds });
        }
      } else if (c.c === "E"){
        energyCount += q;
        if (c.basicE){
          const et = _getBasicEnergyType(c);
          if (et){
            basicETypes.add(et);
            deckEnergyTypes.add(et);
            energyByType.set(et, (energyByType.get(et) || 0) + q);
          }
        } else {
          specialEnergyCount += q;
        }
        if (meta.protection) protectionCount += q;
        if (meta.dmgBoost > 0){
          dmgBoostCount += q;
          maxItemBoost = Math.max(maxItemBoost, meta.dmgBoost);
        }
      } else if (c.c === "T"){
        if (c.sub === "Supporter"){
          supCount += q;
          if (meta.supTier >= 2) strongSupCount += q;
          else weakSupCount += q;
        }
        if (meta.search){
          searchCount += q;
          if (meta.searchKind === "pokemon") pokeSearchCount += q;
          else if (meta.searchKind === "energy") eneSearchCount += q;
          else if (c.sub === "Item" || c.sub === "Supporter") pokeSearchCount += q;
        }
        if (roles.has("gust")) gustCount += q;
        if (roles.has("switch") || meta.retreatFree) retreatCount += q;
        if (meta.protection) protectionCount += q;
        if (meta.evoSkip) evoSkipCount += q;
        if (meta.evoSkip || meta.evoSearch) evoAccelCount += q;
        if (meta.energyAccel) energyAccelCount += q;
        if (meta.dmgBoost > 0 || meta.hpCut > 0) dmgBoostCount += q;
        if (meta.dmgBoost > 0){
          if (c.sub === "Tool") maxToolBoost = Math.max(maxToolBoost, meta.dmgBoost);
          else if (c.sub === "Supporter") maxSupBoost = Math.max(maxSupBoost, meta.dmgBoost);
          else maxItemBoost = Math.max(maxItemBoost, meta.dmgBoost);
        }
        if (meta.hpCut > 0) maxHpCut = Math.max(maxHpCut, meta.hpCut);
      }
    }

    // Resolve copy-attack effective damage from matching Benched Pokemon in the deck
    for (const a of attackers){
      if (a.isCopy && a.dmg === 0){
        let bestCopy = 0;
        for (const o of attackers){
          if (o.k === a.k || o.isCopy) continue;
          if (a.copyOwner && a.copyOwner !== "*" && o.owner !== a.copyOwner) continue;
          if (o.dmg > bestCopy) bestCopy = o.dmg;
        }
        if (bestCopy > 0) a.dmg = bestCopy;
      }
    }

    const evoLines = [];
    for (const lr of evoMap.values()){
      if (!lr.hasStage1 && !lr.hasStage2) continue;
      if (lr.hasStage2 && !lr.s1Name){
        const s2k = evoG.keyByName.get(lr.s2Name);
        const s2c = s2k ? _byKey(s2k) : null;
        if (s2c && s2c.ev) lr.s1Name = _canonName(s2c.ev);
      }
      const broken = lr.hasStage2 && lr.s1Count === 0 && evoSkipCount === 0;
      const slow = (lr.hasStage2 && ((lr.s1Count < 2 && evoSkipCount < 2) || (lr.s1Count + evoSkipCount < 3))) ||
                   (!lr.hasStage2 && lr.hasStage1 && lr.basicCount < lr.s1Count && lr.basicCount < 3);
      evoLines.push(Object.assign({}, lr, { broken, slow }));
    }

    const atkScore = (a) => {
      let s = 0;
      if (a.isStar) s += 10000;
      else if (a.inStarLine && (a.stage === "Stage 2" || a.stage === "Stage 1" || a.isEx)) s += 2000;
      if (a.qty >= 2) s += 200;
      if (a.stage === "Stage 2") s += 300;
      else if (a.stage === "Stage 1") s += 150;
      if (a.isEx) s += 200;
      if (a.dmg >= 120) s += 300;
      else if (a.dmg >= 60) s += 100;
      else if (!a.isStar && !a.isCopy) s -= 400;
      return s;
    };
    attackers.sort((a, b) => (atkScore(b) - atkScore(a)) || (b.dmg - a.dmg) || (b.qty - a.qty));
    const mainAtkKey = attackers[0] ? attackers[0].k : null;

    // Re-filter primaryAtkNeeds in case copy-attacker appeared after copied Pokemon in iteration order
    const reqEnergyForCheck = new Set(neededAbilityTypes);
    for (const a of attackers){
      const ac = _byKey(a.k);
      if (a.isCopy) {
        if (ac) for (const t of _attackEnergyNeeds(ac)) reqEnergyForCheck.add(t);
        continue;
      }
      const isCopied = copyOwners.size > 0 && [...copyOwners].some(co => co === "*" || (a.owner && co === a.owner));
      if (isCopied && !a.isStar && !a.inStarLine) continue;
      if (ac && _hasSelfKoSupportAbility(ac) && a.k !== mainAtkKey && !a.isStar && !a.inStarLine) continue;
      if (a.isStar || a.inStarLine || (a.qty >= 2 && (a.dmg >= 60 || a.isEx))){
        if (ac) for (const t of _attackEnergyNeeds(ac)) reqEnergyForCheck.add(t);
      }
    }
    const deadEnergyTypes = [];
    for (const [et, cnt] of energyByType.entries()){
      if (cnt > 0 && (neededEnergyTypes.size || deckTypes.size) && !neededEnergyTypes.has(et) && !deckTypes.has(et)){
        deadEnergyTypes.push(et);
      }
    }
    const missingEnergyTypes = [];
    for (const et of reqEnergyForCheck){
      if ((energyByType.get(et) || 0) === 0) missingEnergyTypes.push(et);
    }
    const skewedEnergyTypes = [];
    const primaryTypesForSkew = new Set([...reqEnergyForCheck].filter(t => !neededAbilityTypes.has(t) || primaryAtkNeeds.has(t)));
    if (primaryTypesForSkew.size >= 2){
      let maxCnt = 0;
      for (const et of primaryTypesForSkew) maxCnt = Math.max(maxCnt, energyByType.get(et) || 0);
      for (const et of primaryTypesForSkew){
        const cnt = energyByType.get(et) || 0;
        if (cnt > 0 && cnt <= 1 && maxCnt >= 6) skewedEnergyTypes.push(et);
      }
    }

    // v3.2: typ Energii wymagany przez atakującego z linii gwiazdy, ale z kopią < 3 przy dużej puli innej Energii (np. martwej) = deficyt typu.
    {
      const starNeeds = new Set();
      for (const a of attackers){
        if (!(a.isStar || a.inStarLine) || a.isCopy) continue;
        const ac = _byKey(a.k);
        if (ac) for (const t of _attackEnergyNeeds(ac)) starNeeds.add(t);
      }
      if (starNeeds.size){
        let inNeeds = 0;
        for (const t of starNeeds) inNeeds += energyByType.get(t) || 0;
        const other = energyCount - inNeeds;
        for (const t of starNeeds){
          const cnt = energyByType.get(t) || 0;
          if (cnt > 0 && cnt < 3 && other >= 4 && !skewedEnergyTypes.includes(t) && !missingEnergyTypes.includes(t)) skewedEnergyTypes.push(t);
        }
      }
    }

    let pingReach = maxHpCut;
    for (const pc of pingCands){
      if (!pc.needTypes.size || [...pc.needTypes].some(t => basicETypes.has(t))){
        pingReach += pc.ping;
      }
    }
    const maxBoost = Math.max(maxToolBoost, maxSupBoost, maxItemBoost);

    const senseRaw = _senseMap(keys);
    return {
      byName,
      hasName: (nm) => (byName[_canonName(nm)] || 0) > 0,
      qtyName: (nm) => byName[_canonName(nm)] || 0,
      basicCount,
      smallBasics,
      energyCount,
      specialEnergyCount,
      energyByType,
      basicEnergyTypes: basicETypes.size,
      deckEnergyTypes,
      neededAttackTypes,
      neededAbilityTypes,
      neededEnergyTypes,
      deadEnergyTypes,
      missingEnergyTypes,
      skewedEnergyTypes,
      hasEnergyTurbo,
      deckTypes,
      owners,
      aceKeys,
      hasAce: aceKeys.size > 0,
      starLineNames,
      supCount,
      strongSupCount,
      weakSupCount,
      searchCount,
      pokeSearchCount,
      eneSearchCount,
      gustCount,
      retreatCount,
      protectionCount,
      dmgBoostCount,
      evoAccelCount,
      evoSkipCount,
      energyAccelCount,
      turboAttack: attackers.some(a => (a.isStar || a.inStarLine || (a.qty >= 2 && a.isEx)) && _hasEnergyScaling(_byKey(a.k))),
      evoLines,
      maxBoost,
      pingReach,
      hasStage2,
      hasEvo,
      hasNonExAttacker,
      hasExAttacker,
      hasTera,
      hasMega,
      hasAnc,
      hasFut,
      attackers,
      senseIssues: senseRaw
    };
  }

  /* v3.2: objawy talii liczone z kontekstu (ctx) — wspólne dla diagnozy i oceny kandydatów (brickStats opcjonalne). */
  function _buildSymptoms(ctx, hpInfo, brickStats){
    const symptoms = [];
    const mainAtk = hpInfo.mainAtk, bestDmg = hpInfo.bestDmg, nearMisses = hpInfo.nearMisses;
    const bs = brickStats || { noBasicPct: 0, noSupPct: 0, noEnePct: 0 };
    const addSym = (group, severity, code, title, detail) => {
      symptoms.push({ group, severity, code, title, detail });
    };

    if (bs.noBasicPct >= 15 || ctx.basicCount < 7){
      addSym("konsystencja", 3, "low_basics", "Wysokie ryzyko mulliganu", `Brak Basiców w ${bs.noBasicPct}% rozdań (${ctx.basicCount} Basiców).`);
    }
    if (ctx.strongSupCount < 6 || bs.noSupPct >= 25 || ctx.supCount < 8){
      const detail = ctx.weakSupCount > 0 && ctx.supCount >= 8
        ? `Tylko ${ctx.strongSupCount} silnych Supporterów (${ctx.weakSupCount} słabych typu draw-3/heal).`
        : `Brak Supportera lub szukania T1 w ${bs.noSupPct}% rozdań (${ctx.strongSupCount}/${ctx.supCount} mocnych Supporterów).`;
      addSym("konsystencja", 3, "low_sup", "Za mało mocnych Supporterów / szukania", detail);
    }
    if (bs.noEnePct >= 30 || ctx.energyCount < 6){
      addSym("konsystencja", 2, "low_ene", "Ryzyko braku Energii T1", `Brak Energii w ręce startowej w ${bs.noEnePct}% rozdań (${ctx.energyCount} Energii).`);
    }
    if (ctx.deadEnergyTypes.length > 0){
      addSym("konsystencja", 3, "dead_energy", "Martwa Energia niepasującego typu", `Żaden Pokémon w talii nie używa: ${ctx.deadEnergyTypes.join(", ")}.`);
    }
    if (ctx.missingEnergyTypes.length > 0 || ctx.skewedEnergyTypes.length > 0){
      const miss = ctx.missingEnergyTypes.concat(ctx.skewedEnergyTypes.map(t => `${t} (za mało kopii)`));
      addSym("konsystencja", 3, "missing_energy_type", "Brak wymaganego typu Energii", `Ataki/zdolności wymagają więcej Energii typu: ${miss.join(", ")}.`);
    }
    if (ctx.energyCount > (ctx.hasEnergyTurbo ? 14 : 12)){
      addSym("konsystencja", ctx.energyCount >= 15 ? 3 : 2, "bloated_energy", "Nadmiar Energii w talii", `${ctx.energyCount} kart Energii${ctx.hasEnergyTurbo ? "" : " bez silnika turbo/odrzucania Energii"} zabiera sloty na konsystencję.`);
    }
    if (ctx.turboAttack && ctx.energyAccelCount < 4){
      addSym("konsystencja", 3, "low_accel", "Za mało akceleracji Energii (archetyp turbo)", `Atak głównego Pokémona skaluje się Energią, a w talii jest tylko ${ctx.energyAccelCount} kart przyspieszających Energię (dokładanie/przenoszenie) przy ${ctx.energyCount} Energii.`);
    }
    if (ctx.pokeSearchCount < 5){
      const extra = ctx.eneSearchCount > 0 ? ` (pominięto ${ctx.eneSearchCount}× szukania samej Energii)` : "";
      addSym("konsystencja", 2, "low_search", "Niskie wyszukiwanie Pokémonów", `Tylko ${ctx.pokeSearchCount} kart wyszukiwania Pokémonów${extra}.`);
    }
    if (nearMisses.length > 0){
      const exList = nearMisses.map(t => `${t.hp} HP (brakuje ${t.gap} dmg)`).join(", ");
      const sev = nearMisses.some(t => t.boostedGap > 0) ? 3 : 2;
      addSym("progi_hp", sev, "hp_gap", "Brakuje 10–50 dmg do progów mety", `${mainAtk ? mainAtk.name : "Atak"} (${bestDmg} dmg) nie osiąga: ${exList}.`);
    }
    if (ctx.gustCount < 2){
      addSym("gust", 3, "low_gust", "Słaba kontrola celów (gust)", `Tylko ${ctx.gustCount} kart wyciągających Pokémony z Ławki rywala.`);
    }
    const brokenLine = ctx.evoLines.find(l => l.broken);
    const slowLine = ctx.evoLines.find(l => l.slow);
    if (brokenLine){
      addSym("ewolucja", 3, "broken_evo", "Rozbita linia ewolucji Stage 2", `${brokenLine.s2Name} (${brokenLine.basicCount}-${brokenLine.s1Count}-${brokenLine.s2Count}) bez Stage 1 i bez przyspieszania ewolucji.`);
    } else if (slowLine || (ctx.hasStage2 && ctx.evoAccelCount < 4)){
      const desc = slowLine
        ? `${slowLine.s2Name || slowLine.s1Name || slowLine.root} (${slowLine.basicCount}-${slowLine.s1Count}-${slowLine.s2Count}), przyspieszenie: ${ctx.evoSkipCount}.`
        : `Tylko ${ctx.evoAccelCount} kart przyspieszających ewolucję lub szukających linii.`;
      addSym("ewolucja", 3, "slow_evo", "Wolna linia ewolucji Stage 2", desc);
    } else if (ctx.hasEvo && ctx.pokeSearchCount < 6){
      addSym("ewolucja", 2, "evo_search", "Ewolucja bez wystarczającego szukania", "Za mało kart wyszukiwania Pokémonów, żeby konsekwentnie trafiać ewolucje.");
    }
    if (ctx.retreatCount < 2){
      addSym("ochrona", 2, "low_switch", "Mało opcji ucieczki / mobilności", `Tylko ${ctx.retreatCount} kart zamiany Aktywnego lub redukcji odwrotu.`);
    }
    if (ctx.protectionCount < 1 && ctx.smallBasics >= 3){
      addSym("ochrona", 1, "low_protect", "Brak ochrony Ławki", "Brak kart ochrony Ławki, zwiększenia HP lub kontroli obrażeń przy małych Basicach.");
    }

    return symptoms;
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

    const symptoms = _buildSymptoms(ctx, hpInfo, brickStats);
    symptoms.sort((a, b) => b.severity - a.severity);
    const targetGroups = [];
    for (const s of symptoms){
      if (!targetGroups.includes(s.group)) targetGroups.push(s.group);
    }

    const prior = metaPrior(kMap);
    const pkgs = discoverPackages(kMap, { ctx, prior });
    const metaCnt = pkgs.filter(p => p.source === "meta").length;
    const semCnt = pkgs.length - metaCnt;
    const deadEnergyCopies = ctx.deadEnergyTypes.reduce((s, t) => s + (ctx.energyByType.get(t) || 0), 0);

    return {
      cred,
      senseIssues,
      hand: brickStats,
      benchmarks: hpInfo.benchmarks,
      benchmarksByPrize: hpInfo.benchmarksByPrize,
      thresholds,
      nearMisses,
      mainAttacker: mainAtk,
      bestDmg,
      evoLines: ctx.evoLines,
      energyBalance: {
        total: ctx.energyCount,
        special: ctx.specialEnergyCount,
        byType: Object.fromEntries(ctx.energyByType.entries()),
        neededAttackTypes: [...ctx.neededAttackTypes],
        neededAbilityTypes: [...ctx.neededAbilityTypes],
        deadTypes: ctx.deadEnergyTypes,
        missingTypes: ctx.missingEnergyTypes,
        skewedTypes: ctx.skewedEnergyTypes,
        bloated: ctx.energyCount > (ctx.hasEnergyTurbo ? 14 : 12),
        hasTurbo: ctx.hasEnergyTurbo
      },
      counts: {
        basics: ctx.basicCount,
        supporters: ctx.supCount,
        strongSupporters: ctx.strongSupCount,
        weakSupporters: ctx.weakSupCount,
        search: ctx.searchCount,
        pokeSearch: ctx.pokeSearchCount,
        eneSearch: ctx.eneSearchCount,
        energy: ctx.energyCount,
        gust: ctx.gustCount,
        retreat: ctx.retreatCount,
        protection: ctx.protectionCount,
        evoAccel: ctx.evoAccelCount,
        dmgBoost: ctx.dmgBoostCount,
        deadCards: senseIssues.length + deadEnergyCopies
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
  /* ---------- v3.2: plan Energii, bezpieczne cięcia, postęp deficytów ---------- */
  function _energyStats(deckMap){
    let totE = 0, totB = 0;
    const byET = new Map();
    for (const [kk, qq] of Object.entries(deckMap || {})){
      if (qq <= 0) continue;
      const cc = _byKey(kk);
      if (!cc) continue;
      if (cc.c === "E"){
        totE += qq;
        if (cc.basicE){
          const et = _getBasicEnergyType(cc);
          if (et) byET.set(et, (byET.get(et) || 0) + qq);
        }
      } else if (cc.c === "P" && cc.stage === "Basic"){
        totB += qq;
      }
    }
    return { totE, totB, byET };
  }

  // Budżet Energii wyliczany z kosztów ataków głównych atakujących (bez nazw kart): dolny próg całości i minimum kopii każdego wymaganego typu.
  function _energyPlan(ctx){
    const minByType = new Map();
    let maxCost = 1;
    for (const a of (ctx.attackers || [])){
      if (a.isCopy) continue;
      const prim = a.isStar || a.inStarLine || (a.qty >= 2 && (a.dmg >= 60 || a.isEx));
      if (!prim) continue;
      const c = _byKey(a.k);
      if (!c || !Array.isArray(c.at)) continue;
      let best = null, bd = -1;
      for (const at of c.at){
        const d = parseInt(String(at && at.d || "0"), 10) || 0;
        if (at && Array.isArray(at.cost) && d > bd){ bd = d; best = at; }
      }
      if (!best) continue;
      maxCost = Math.max(maxCost, best.cost.length);
      const cnt = {};
      for (const t of best.cost){ if (t && t !== "Colorless") cnt[t] = (cnt[t] || 0) + 1; }
      for (const [t, n] of Object.entries(cnt)) minByType.set(t, Math.max(minByType.get(t) || 0, 3 + 2 * (n - 1)));
    }
    for (const t of (ctx.neededAbilityTypes || [])) if (!minByType.has(t)) minByType.set(t, 2);
    const floor = Math.max(8, Math.min(11, 4 + 2 * maxCost));
    const ceil = ctx.hasEnergyTurbo ? 14 : 12;
    return { floor, ceil, minByType, maxCost };
  }

  function _preEvoCount(byName, c){
    return c && c.ev ? (byName[_canonName(c.ev)] || 0) : 0;
  }

  // Linie ewolucyjne: żadna ewolucja nie traci poprzednika (ani nie schodzi poniżej połowy jej kopii), o ile baza nie była już zepsuta.
  function _lineSafe(baseByName, vKeys){
    const vBy = _qtyByName(vKeys);
    for (const [nm, q] of Object.entries(vBy)){
      if (q <= 0) continue;
      const k = _evoGraph().keyByName.get(nm);
      const c = k ? _byKey(k) : null;
      if (!c || c.c !== "P" || !c.ev) continue;
      const preB = baseByName[_canonName(c.ev)] || 0;
      if (preB <= 0) continue;
      const preV = vBy[_canonName(c.ev)] || 0;
      if (preV < Math.min(preB, Math.ceil(q / 2))) return false;
    }
    return true;
  }

  function _symptomProgress(code, b, a){
    const clip = (x) => Math.max(0, Math.min(1, x));
    const deadCopies = (x) => (x.deadEnergyTypes || []).reduce((s, t) => s + (x.energyByType.get(t) || 0), 0);
    switch (code){
      case "low_basics": return clip((a.basicCount - b.basicCount) / Math.max(1, 7 - b.basicCount));
      case "low_sup": return clip(((a.strongSupCount - b.strongSupCount) + 0.25 * (a.supCount - b.supCount)) / Math.max(1, 6 - b.strongSupCount));
      case "low_ene": return clip((a.energyCount - b.energyCount) / Math.max(1, 6 - b.energyCount));
      case "dead_energy": return clip((deadCopies(b) - deadCopies(a)) / Math.max(1, deadCopies(b)));
      case "missing_energy_type": {
        // typy potrzebne atakującemu z linii gwiazdy ważą podwójnie (bez nich talia w ogóle nie atakuje)
        const star = new Set();
        for (const at of (b.attackers || [])){
          if (!(at.isStar || at.inStarLine) || at.isCopy) continue;
          const ac = _byKey(at.k);
          if (ac) for (const t of _attackEnergyNeeds(ac)) star.add(t);
        }
        const wOf = (t) => star.has(t) ? 2 : 1;
        const tb = b.missingEnergyTypes.concat(b.skewedEnergyTypes);
        const stillA = new Set(a.missingEnergyTypes.concat(a.skewedEnergyTypes));
        let tot = 0, fixed = 0;
        for (const t of tb){ tot += wOf(t); if (!stillA.has(t)) fixed += wOf(t); }
        return clip(fixed / Math.max(1, tot));
      }
      case "bloated_energy": return clip((b.energyCount - a.energyCount) / Math.max(1, b.energyCount - (b.hasEnergyTurbo ? 14 : 12)));
      case "low_accel": return clip((a.energyAccelCount - b.energyAccelCount) / Math.max(1, 4 - b.energyAccelCount));
      case "low_search": return clip((a.pokeSearchCount - b.pokeSearchCount) / Math.max(1, 5 - b.pokeSearchCount));
      case "hp_gap": return clip((a.dmgBoostCount - b.dmgBoostCount) / 2);
      case "low_gust": return clip((a.gustCount - b.gustCount) / Math.max(1, 2 - b.gustCount));
      case "broken_evo":
      case "slow_evo": {
        // strukturalna kompletność linii (Stage 1 względem Stage 2; Basic względem Stage 1) ważniejsza niż samo szukanie ewolucji
        const struct = (x) => {
          let sc = 0;
          for (const l of x.evoLines){
            sc += l.hasStage2
              ? Math.min(1, (l.s1Count + Math.min(x.evoSkipCount, 1)) / Math.max(2, l.s2Count))
              : Math.min(1, l.basicCount / Math.max(1, Math.min(l.s1Count, 3)));
          }
          return x.evoLines.length ? sc / x.evoLines.length : 1;
        };
        const sb = struct(b), sa = struct(a);
        const structGain = (sa - sb) / Math.max(0.15, 1 - sb);
        return clip(structGain + 0.15 * Math.max(0, a.evoAccelCount - b.evoAccelCount));
      }
      case "evo_search": return clip((a.pokeSearchCount - b.pokeSearchCount) / Math.max(1, 6 - b.pokeSearchCount));
      case "low_switch": return clip((a.retreatCount - b.retreatCount) / Math.max(1, 2 - b.retreatCount));
      case "low_protect": return clip(a.protectionCount - b.protectionCount);
      default: return 0;
    }
  }

  // Zysk kandydata względem deficytów z diagnozy (ważone ciężarem i kolejnością) + kary za nowe objawy.
  // Waga krytyczności deficytu (v3.2): to, co uniemożliwia grę (brak typu Energii atakującego, rozbita linia, mulligan), idzie przed kosmetyką.
  const DEFICIT_CRIT = {
    missing_energy_type: 6, low_accel: 5.5, broken_evo: 7, slow_evo: 6, low_basics: 5, low_ene: 4, low_sup: 4,
    dead_energy: 3.5, low_gust: 3, low_search: 3, hp_gap: 3, bloated_energy: 1, low_switch: 2, evo_search: 2, low_protect: 1
  };
  function _critOf(s){ return DEFICIT_CRIT[s.code] != null ? DEFICIT_CRIT[s.code] : s.severity; }

  function _deficitGain(bCtx, bSyms, aCtx, aSyms){
    const order = bSyms.map((s, i) => ({ s, i })).sort((x, y) => (_critOf(y.s) - _critOf(x.s)) || (x.i - y.i)).map(x => x.s);
    const after = new Map(aSyms.map(s => [s.code, s]));
    let score = 0;
    const fixes = [];
    const prog = {};
    order.forEach((s, i) => {
      const w = _critOf(s) * 3 + (order.length - i) * 0.6;
      // linie ewolucyjne oceniamy strukturalnie (Stage 1 > samo szukanie), więc zniknięcie objawu nie daje automatycznie pełnych punktów
      const structural = s.code === "broken_evo" || s.code === "slow_evo";
      const p = structural ? _symptomProgress(s.code, bCtx, aCtx) : (after.has(s.code) ? Math.min(0.8, _symptomProgress(s.code, bCtx, aCtx)) : 1);
      prog[s.code] = p;
      if (p >= 0.5) fixes.push(s.code);
      score += w * p;
    });
    const baseCodes = new Set(bSyms.map(s => s.code));
    for (const s of aSyms) if (!baseCodes.has(s.code)) score -= _critOf(s) * 4;
    return { score, fixes, prog, order: order.map(s => s.code) };
  }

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

    // v3.2: plan Energii, cele ochronne i diagnoza bazy (do twardej hierarchii cięć i rankingu wg deficytów)
    const plan = _energyPlan(ctx);
    const baseE = _energyStats(base);
    const baseByName = _qtyByName(base);
    const baseSyms = _buildSymptoms(ctx, _hpAnalysis(ctx), null);
    const basePlay = _t1PlayExact(base);
    const guardMin = {
      gust: Math.min(ctx.gustCount, 2),
      pokeSearch: Math.min(ctx.pokeSearchCount, 5),
      strongSup: Math.min(ctx.strongSupCount, 6),
      retreat: Math.min(ctx.retreatCount, 2),
      evoAccel: ctx.hasStage2 ? Math.min(ctx.evoAccelCount, 4) : 0,
      basics: Math.min(ctx.basicCount, 7),
      // v3.2: pomiary Gym pokazują, że cięcie Energii prawie zawsze szkodzi — tniemy ją tylko znacznie ponad budżet (nie poniżej 15, z turbo 16)
      // v3.3: talia turbo (atak skalowany Energią) nie traci więcej niż 2 kart Energii łącznie — wycięcie martwego typu ma być zamianą na Energię potrzebnego typu, nie na Trenera
      energy: Math.min(ctx.energyCount, Math.max(plan.floor, ctx.hasEnergyTurbo ? 16 : 15, ctx.turboAttack ? ctx.energyCount - 2 : 0))
    };
    // Czy po zamianie talia nie traci krytycznych ról / minimum Energii / spójności linii (nie pogarsza istniejących deficytów)?
    const cutSafe = (vt) => {
      const st = _energyStats(vt);
      if (st.totE < guardMin.energy) return false;
      for (const [t, minN] of plan.minByType){
        if ((st.byET.get(t) || 0) < Math.min(baseE.byET.get(t) || 0, minN)) return false;
      }
      if (st.totB < guardMin.basics) return false;
      if (!_lineSafe(baseByName, vt)) return false;
      const x = _deckCtx(vt);
      if (x.gustCount < guardMin.gust || x.pokeSearchCount < guardMin.pokeSearch || x.strongSupCount < guardMin.strongSup) return false;
      if (x.retreatCount < guardMin.retreat || x.evoAccelCount < guardMin.evoAccel) return false;
      return true;
    };

    const removable = Object.entries(base)
      .filter(([k, q]) => q > 0 && !effLocks[k] && catOkFn(k))
      .map(([k, q]) => ({ k, q, w: prior.scoreOf(k).weight || 0 }));
    if (!removable.length) return out;

    const discovered = Array.isArray(o.packages)
      ? o.packages
      : discoverPackages(base, { prior, ctx, onlyOk, catOk: catOkFn, markOk: markOkFn });

    const candidates = [];
    const REASON_BOOST = {
      evo_repair: 8.5,
      energy_fix: 7.5,
      energy_accel: 8.0,
      arch_core: 3.8,
      owner: 3.8,
      tera: 3.2,
      mega: 3.2,
      evo_skip: 4.0,
      dmg_boost: 3.5,
      strong_draw: 3.4,
      core_search: 3.0,
      evo_search: 2.8,
      role_gust: 3.6,
      role_switch: 2.4,
      role_disruption: 1.8,
      role_recovery: 1.6,
      cross_energy: 1.8
    };
    for (const pkg of discovered){
      if (typeof pkg.cond === "function" && !pkg.cond(ctx)) continue;
      if (!_isPackageCompatibleWithDeck(pkg, ctx, base, prior)) continue;
      const resolved = [];
      let valid = true;
      let hasAce = false;
      let sumW = 0;
      let sumArchRate = 0;
      let cntMissing = 0;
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
        // Protect existing ACE SPEC: never propose displacing it with another ACE SPEC
        if (c.ace && ctx.hasAce && !ctx.hasName(c.n)){ valid = false; break; }
        if (c.ace) hasAce = true;
        const sc = prior.scoreOf(k);
        sumW += sc.weight || 0;
        sumArchRate += sc.rate || 0;
        cntMissing++;
        resolved.push({ k, name: c.n, qty: Math.max(1, Number(spec.qty) || 1), c });
      }
      if (!valid || !resolved.length) continue;
      const avgW = cntMissing ? (sumW / cntMissing) : 0;
      const avgArch = cntMissing ? (sumArchRate / cntMissing) : 0;
      const prefIdx = preferGroups.indexOf(pkg.group);
      const grpBoost = prefIdx >= 0 ? (10 - prefIdx * 1.1) : 1.5;
      const isEnergyAdd = resolved.some(r => r.c && r.c.c === "E");
      const srcBoost = pkg.source === "semantic"
        ? 3.0 + (REASON_BOOST[pkg.reason] || 1.2) + Math.min(3.5, avgW * 0.6)
        : 0.5 + avgArch * 3.5 + Math.min(1.0, (pkg.lift || 1) * 0.05) + Math.min(3, avgW * 0.5);
      candidates.push({ pkg, resolved, hasAce, isEnergyAdd, priority: grpBoost + srcBoost, archScore: avgArch + 0.12 * avgW });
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

    const starLineActive = ctx.starLineNames && ctx.starLineNames.size > 0 &&
      Object.keys(effLocks).some(k => effLocks[k] && _byKey(k) && ctx.starLineNames.has(_canonName(_byKey(k).n)));

    const gatherN = Math.max(count * 3, 24, Math.min(candidates.length, 80)); // v3.2: każdy pakiet dostaje szansę (ranking wg deficytów wybiera z całej puli)
    const maxTries = Math.max(gatherN * 8, candidates.length * 6, 200);
    const firstPass = Math.min(candidates.length, 160);
    for (let attempt = 0; (attempt < firstPass || out.length < gatherN) && attempt < maxTries; attempt++){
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

      // Never displace an existing ACE SPEC unless it is flagged dead in senseIssues
      if (entry.hasAce && !ctx.hasAce){
        for (const [k, q] of Object.entries(v)){
          if (needRem <= 0) break;
          if (q <= 0 || addedSet.has(k) || effLocks[k] || !catOkFn(k)) continue;
          const c = _byKey(k);
          if (c && c.ace && bad0.has(k)){
            v[k]--;
            if (!v[k]) delete v[k];
            removedKeys.push(k);
            needRem--;
          }
        }
      }

      // v3.2: twarda hierarchia cięć — (0) martwe karty z senseIssues, (1) słabe Trenerzy (1-ofy, nadmiar draw-3/heal),
      // (2) Energia ponad budżet (lub martwy typ), (3) tech/reszta. Wszystko pod strażnikiem (cutSafe).
      const jit = attempt < candidates.length ? 0.02 : 0.4;
      const cutScore = (k, stNow) => {
        const c = _byKey(k);
        if (!c) return -1;
        const wt = prior.scoreOf(k).weight || 0;
        if (ctx.turboAttack && c.c === "E" && !entry.isEnergyAdd) return -1; // v3.3: Energia w talii turbo (atak skalowany Energią) zostaje, chyba że jest zamianą typ-za-typ
        if (bad0.has(k) && c.c !== "P") return 1000 + (c.c === "T" ? 20 : 0);
        if (c.c === "E"){
          // v3.3: atak skalowany Energią — każda dołączona Energia liczy się do obrażeń, więc Energię wolno tylko zamieniać na inną Energię (typ za typ), nigdy na Trenera
          if (ctx.turboAttack && !entry.isEnergyAdd) return -1;
          const et = c.basicE ? _getBasicEnergyType(c) : null;
          const eCnt = et ? (stNow.byET.get(et) || 0) : 0;
          const addedType = et && entry.resolved.some(r => r.c && r.c.basicE && _getBasicEnergyType(r.c) === et);
          if (c.basicE){
            if (et && ctx.deadEnergyTypes.includes(et) && !addedType) return 900 + eCnt;
            // dokładanie Energii przy talii już ponad budżetem: zamiana typ za typ (nadmiarowy typ schodzi przed słabymi Trenerami)
            if (entry.isEnergyAdd && !addedType && eCnt >= 5 && eCnt > (plan.minByType.get(et) || 0) + 1) return (stNow.totE >= plan.ceil ? 870 : 560) + eCnt;
            if (stNow.totE > plan.ceil && !addedType && eCnt > Math.max(plan.minByType.get(et) || 0, 3)) return 600 + eCnt;
            return -1;
          }
          return stNow.totE > plan.ceil ? 450 : -1;
        }
        if (c.c === "T"){
          const tq = _trainerQuality(c);
          if (tq.weakness >= 20) return 800 + tq.weakness + (c.sub === "Supporter" ? 4 : 0) + Math.max(0, 6 - wt * 3);
          if (tq.tier >= 3) return 40 / (0.5 + wt);
          return 250 + Math.min(40, (12 + tq.weakness) / (0.3 + wt));
        }
        if (c.c === "P"){
          const keepPenalty = c.stage === "Basic" ? 1.5 : 2.5;
          return 100 + 40 / (0.5 + wt + keepPenalty) + ((baseByName[_canonName(c.n)] || 0) === 1 ? 6 : 0);
        }
        return 5;
      };

      let innerGuard = 0;
      let cutFail = false;
      while (needRem > 0 && innerGuard++ < 30){
        const stNow = _energyStats(v);
        const curPlay = _t1PlayExact(v);
        const ranked = [];
        for (const [k, q] of Object.entries(v)){
          if (q <= 0 || addedSet.has(k) || effLocks[k] || !catOkFn(k)) continue;
          const c = _byKey(k);
          if (!c) continue;
          if (c.ace && !bad0.has(k)) continue;
          if (starLineActive && c.c === "P" && ctx.starLineNames.has(_canonName(c.n))) continue;
          let sc = cutScore(k, stNow);
          if (sc < 0) continue;
          if (c.c === "T" || c.c === "P"){
            // v3.2: nie tnij ról, od których zależy T1 (Supporter / szukanie / Basic), jeśli jest co ciąć bez utraty grywalności ręki
            const vt = Object.assign({}, v);
            vt[k]--;
            if (!vt[k]) delete vt[k];
            sc -= 60 * Math.max(0, curPlay - _t1PlayExact(vt));
          }
          ranked.push({ k, score: sc * (1 - jit / 2 + rng() * jit) });
        }
        ranked.sort((x, y) => y.score - x.score);
        let chosen = null;
        for (const r of ranked){
          const vt = Object.assign({}, v);
          vt[r.k]--;
          if (!vt[r.k]) delete vt[r.k];
          if (cutSafe(vt)){ chosen = r.k; break; }
        }
        if (!chosen){ cutFail = true; break; }
        v[chosen]--;
        if (!v[chosen]) delete v[chosen];
        removedKeys.push(chosen);
        needRem--;
      }
      if (cutFail) continue;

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

      // v3.2: odrzuć zamiany tworzące nowy poważny objaw (np. brak Energii, gustu, rozbita linia) i policz zysk wg deficytów
      const aCtx = _deckCtx(v);
      const aSyms = _buildSymptoms(aCtx, _hpAnalysis(aCtx), null);
      const baseCodes = new Set(baseSyms.map(x => x.code));
      const famOf = (cd) => (cd === "broken_evo" || cd === "slow_evo" || cd === "evo_search") ? "evo" : cd;
      const baseFam = new Set(baseSyms.map(x => famOf(x.code)));
      if (aSyms.some(x => !baseCodes.has(x.code) && !baseFam.has(famOf(x.code)) && _critOf(x) >= 3)) continue;
      const gain = _deficitGain(ctx, baseSyms, aCtx, aSyms);
      if (!cutSafe(v)) continue;
      const playDelta = _t1PlayExact(v) - basePlay;
      if (playDelta < -1.0) continue; // zamiana nie może pogarszać grywalności ręki otwierającej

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
        support: entry.pkg.support,
        priority: entry.priority,
        archScore: +entry.archScore.toFixed(3),
        defScore: +gain.score.toFixed(2),
        fixes: gain.fixes,
        deficitOrder: gain.order,
        playDelta: +playDelta.toFixed(2),
        rankScore: gain.score * 2 + entry.priority * 0.35 + playDelta * 1.2
      });
    }
    const ranked = _rankByDeficit(out, count);
    if (o.confidence === false) return ranked;
    // v3.3: próg pewności — bez poważnych deficytów („krytycznych”, waga >= 6) wymagamy wyraźnie większego zysku; marginalne zamiany nie są proponowane.
    const thr = _confidenceThreshold(baseSyms);
    const kept = ranked.filter(m => m.defScore >= thr && ((m.fixes || []).length > 0 || thr < CONF_MIN_GAIN_BALANCED));
    kept.balanced = kept.length === 0 && ranked.length > 0;
    kept.threshold = thr;
    return kept;
  }

  // v3.3: próg opłacalności zmiany (wg wagi deficytu `defScore`). Talia z krytycznym deficytem (brak typu Energii, rozbita linia, brak akceleracji…) dostaje próg niski; talia „prawie zbalansowana” wysoki.
  const CONF_MIN_GAIN = 6, CONF_MIN_GAIN_BALANCED = 10;
  function _confidenceThreshold(baseSyms){
    return (baseSyms || []).some(s => s.code !== "low_basics" && _critOf(s) >= 5.5) ? CONF_MIN_GAIN : CONF_MIN_GAIN_BALANCED;
  }

  // Werdykt „talia zbalansowana”: żadna zmiana z pakietów nie przekracza progu pewności (wynik z cache po sygnaturze).
  const _balanceCache = new Map();
  function balanceVerdict(keys, locks){
    const sig = _sig(keys) + "|" + _catalogStamp();
    if (_balanceCache.has(sig)) return _balanceCache.get(sig);
    let r = { balanced: false, bestGain: 0, threshold: CONF_MIN_GAIN };
    try {
      const m = packageMutants(keys, locks || {}, 3, {});
      const all = packageMutants(keys, locks || {}, 3, { confidence: false });
      r = { balanced: !!m.balanced || (all.length === 0), bestGain: all.length ? all[0].defScore : 0, threshold: m.threshold != null ? m.threshold : CONF_MIN_GAIN };
    } catch (e) {}
    if (_balanceCache.size > 40) _balanceCache.clear();
    _balanceCache.set(sig, r);
    return r;
  }

  // v3.2: ranking wg deficytów — #1 i #2 naprawiają najważniejsze deficyty z diagnozy (jeśli któryś kandydat to potrafi),
  // reszta wg zysku + dotychczasowego priorytetu (meta/semantyka).
  function _rankByDeficit(list, count){
    const arr = list.slice().sort((a, b) => ((b.rankScore + 8 * (b.archScore || 0)) - (a.rankScore + 8 * (a.archScore || 0))) || String(a.sig).localeCompare(String(b.sig)));
    if (arr.length <= 1) return arr.slice(0, count);
    const order = arr[0].deficitOrder || [];
    const head = [];
    const used = new Set();
    for (const code of order){
      if (head.length >= 2) break;
      let best = null;
      const pool = arr.filter(c => !used.has(c.sig) && (c.fixes || []).includes(code));
      // v3.3: kilku kandydatów naprawia ten sam deficyt (wynik w 12% najlepszego) → wygrywa ten z kartami rdzenia archetypu (wg mety), o ile nie szkodzi T1
      const top = pool.reduce((m, c) => Math.max(m, c.rankScore), -Infinity);
      for (const c of pool){
        if (c.rankScore < top - Math.abs(top) * 0.3 || (c.playDelta != null && c.playDelta < -0.5)) continue;
        if (!best || (c.archScore || 0) > (best.archScore || 0) + 0.02 || (Math.abs((c.archScore || 0) - (best.archScore || 0)) <= 0.02 && c.rankScore > best.rankScore)) best = c;
      }
      if (!best && pool.length) best = pool.slice().sort((x, y) => y.rankScore - x.rankScore)[0];
      if (best){ head.push(best); used.add(best.sig); }
    }
    if (head.length === 1){
      const code = order.find(cd => (head[0].fixes || []).includes(cd));
      const second = arr.filter(c => !used.has(c.sig) && (c.fixes || []).includes(code)).sort((x, y) => (y.rankScore + 30 * (y.archScore || 0)) - (x.rankScore + 30 * (x.archScore || 0)))[0];
      if (second){ head.push(second); used.add(second.sig); }
    }
    const rest = arr.filter(c => !used.has(c.sig));
    return head.concat(rest).slice(0, count);
  }

  /* ---------- E. Czytelne wyjaśnienie rekomendacji ---------- */
  const SYMPTOM_PL = {
    low_basics: "ryzyko mulliganu", low_accel: "za mało akceleracji Energii", low_sup: "za mało mocnych Supporterów", low_ene: "brak Energii T1", dead_energy: "martwa Energia",
    missing_energy_type: "brakujący typ Energii", bloated_energy: "nadmiar Energii", low_search: "niskie wyszukiwanie",
    hp_gap: "progi obrażeń", low_gust: "brak gustu", broken_evo: "rozbita linia ewolucji", slow_evo: "wolna linia ewolucji",
    evo_search: "szukanie ewolucji", low_switch: "mobilność", low_protect: "ochrona Ławki"
  };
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
    if (Array.isArray(st.fixes) && st.fixes.length){
      const names = st.fixes.map(cd => SYMPTOM_PL[cd] || cd).slice(0, 3);
      parts.push(`adresuje deficyt: ${names.join(", ")}`);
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
      if (t.status === "dynamic") return `<span class="hint">${t.hp} (zmienne)</span>`;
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

    let balHtml = "";
    try {
      const bv = balanceVerdict(keys, sl && sl.locks ? sl.locks : {});
      if (bv.balanced) balHtml = `<p class="hint labv3-bal" style="font-size:12.5px;margin:6px 0 0">✅ Talia wygląda na zbalansowaną — Deck Lab nie widzi zmian o wystarczającym zysku (próg pewności ${bv.threshold}); lepiej jej nie ruszać bez testu na Gym.</p>`;
    } catch (e) {}

    const slHtml = sl && sl.message
      ? `<p class="labv3-sl">🛡 ${_esc(sl.message)}</p>`
      : "";

    return `<div class="gres labv3-diag">
      <div class="labrh"><b>📊 Diagnoza talii (Deck Lab v3.3)</b><small class="hint">${archLine}</small></div>
      <div class="labv3-grid">
        <div class="labv3-stat"><small>Wiarygodność silnika</small><b class="${credCls}">${d.cred.pct}%</b><span>${d.cred.partial ? `częściowych: ${d.cred.partial}` : "pełne: " + d.cred.full}${d.cred.raw ? ` · todo: ${d.cred.raw}` : ""}</span></div>
        <div class="labv3-stat"><small>Brick T1 (B / S / E)</small><b>${d.hand.noBasicPct}% / ${d.hand.noSupPct}% / ${d.hand.noEnePct}%</b><span>brak Basiców / Sup / Energii</span></div>
        <div class="labv3-stat"><small>Ręka grywalna T1</small><b class="${d.hand.playablePct >= 65 ? "ok" : "labv3-mid-t"}">${d.hand.playablePct}%</b><span>śr. Basiców: ${d.hand.avgBasics}</span></div>
        <div class="labv3-stat"><small>Progi HP (max ${d.bestDmg} dmg)</small><b>${hpHtml}</b><span>${d.mainAttacker ? _esc(d.mainAttacker.name) : "brak atakującego"}</span></div>
      </div>
      ${synHtml}
      ${symHtml}
      ${balHtml}
      ${slHtml}
    </div>`;
  }

  const LABV3 = {
    GROUP_PL,
    metaHpBenchmarks,
    metaHpBenchmarksByPrize,
    discoverMetaPackages,
    discoverSemanticPackages,
    discoverRolePools,
    discoverPackages,
    metaPrior,
    classifySwap,
    diagnoseDeck,
    diagnoseHtml,
    packageMutants,
    balanceVerdict,
    softLockTodo,
    explainSwap,
    isTodo: _isTodo,
    setT36,
    loadMeta36
  };

  root.LABV3 = LABV3;
  if (typeof window !== "undefined" && window !== root) window.LABV3 = LABV3;
})(typeof window !== "undefined" ? window : globalThis);
