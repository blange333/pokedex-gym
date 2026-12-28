/* M2-R4: Rejestr kart fanowskich — fanDodaj(karta), rejestracja w CARDS/PRINTS/BYKEY, auto-podmiana klucza w taliach i obsługa brakujących kart. */
(function(){
  const REGISTERED = new Map(); // k -> { card, pid, imgUrl }
  const SUB_MAP = { supporter: "Supporter", item: "Item", tool: "Tool", stadium: "Stadium", tm: "Tool", ace: "Item", energy: "Special" };

  function toEngineCard(fan, imgUrl) {
    const typ = fan.typ || "pokemon";
    const k = fan.k || ("fan-" + Date.now().toString(36));
    const pid = k;
    const isP = typ === "pokemon";
    const c = isP ? {
      k, n: fan.n || "Fan Card", c: "P", sub: fan.etap || "Basic", stage: fan.etap || "Basic",
      hp: Number(fan.hp) || 70, t: [fan.t || "Colorless"],
      w: fan.w ? [{ type: fan.w, value: "×2" }] : [],
      r: [], rc: Number.isInteger(fan.rc) ? fan.rc : 1,
      ab: (fan.ab || []).map(a => ({ ty: "Ability", n: a.n || "Ability", e: a.e || "", epl: a.epl || "" })),
      at: (fan.at || []).map(a => ({ n: a.n || "Attack", cost: a.cost || [], d: String(a.d || ""), e: a.e || "", epl: a.epl || "" })),
      ex: fan.odmiana === "ex" || fan.odmiana === "tera" || fan.odmiana === "mega" ? 1 : 0,
      mega: fan.odmiana === "mega" ? 1 : 0,
      tera: fan.odmiana === "tera" ? 1 : 0,
      p: [pid], fan: true, mocna: !!(fan.moc && fan.moc.mocna), autor: fan.autor || ""
    } : {
      k, n: fan.n || "Fan Trainer", c: typ === "energy" ? "E" : "T",
      sub: SUB_MAP[typ] || "Item", s: SUB_MAP[typ] || "Item",
      e: fan.e || "", epl: fan.epl || "",
      p: [pid], fan: true, mocna: !!(fan.moc && fan.moc.mocna), autor: fan.autor || ""
    };
    // Druk w kształcie zwykłego druku (s/n/no/r/im), żeby talia, szczegóły i eksporty nie wywracały się na SETS[p.s].
    const num = k.replace(/^fan-/, "").slice(0, 6);
    const pr = { id: pid, k, s: "FAN", n: num, no: parseInt(num, 10) || 0, r: "Fan", m: "", im: "", art: fan.cardImgDataUrl || imgUrl || "", fan: true };
    c.prints = [pr];
    return { c, pr, pid };
  }

  function prepFanCard(c) {
    try {
      if (typeof NAME2C !== "undefined") {
        NAME2C[c.n] = (NAME2C[c.n] || []).filter(x => x && x.k !== c.k);
        NAME2C[c.n].push(c);
      }
      const ab = (c.ab || []).map(a => a.e || "").join(" "), at = (c.at || []).map(a => a.e || "").join(" ");
      c._tx = [c.e || "", ab, at].join(" ");
      c._sup = c.c === "P" ? ab : (c.e || "");
      c._S = typeof parseSim === "function" ? (parseSim(c) || {}) : {};
      if (typeof xSim === "function") xSim(c);
      c._roles = typeof ROLES !== "undefined" ? ROLES.filter(r => r.re.test(c._sup)).map(r => r.id) : [];
      c._atks = typeof parseAtk === "function" ? (c.at || []).map(parseAtk) : [];
      c._dmg = Math.max(0, ...c._atks.map(a => a.eff || 0));
      const best = c._atks.slice().sort((a, b) => ((b.eff || 0) - 15 * (b.cost || 0)) - ((a.eff || 0) - 15 * (a.cost || 0)) || (b.eff || 0) - (a.eff || 0))[0];
      c._best = best || null; c._need = best ? best.need : {}; c._cost = best ? best.cost : 0; c._atk = best ? best.n : "";
      c._acond = best ? best.cond : ""; c._abase = best ? best.base : 0;
      const o = (c.n || "").match(/^(.+?'s) /); c._owner = o ? o[1] : "";
      if (c.c === "E" && typeof eProv === "function") eProv(c);
      c._prizes = c.mega ? 3 : (c.ex ? 2 : 1);
    } catch (e) { if (!c._S) c._S = {}; }
  }

  // Dodatek „Własne karty” istnieje tylko, gdy jest choć jedna własna karta (filtry i statystyki nie widzą go wcześniej).
  function ensureSet() {
    if (typeof SETS === "undefined" || !SETS) return;
    if (REGISTERED.size && !SETS.FAN) SETS.FAN = { c: "FAN", n: "Własne karty", d: "0000-00-00", o: 0 };
    else if (!REGISTERED.size && SETS.FAN) delete SETS.FAN;
  }

  function fanDodaj(fan, imgUrl) {
    if (!fan || typeof fan !== "object" || !fan.k) return null;
    const { c, pr, pid } = toEngineCard(fan, imgUrl);
    if (typeof BYKEY !== "undefined") BYKEY[c.k] = c;
    if (typeof PRINTS !== "undefined") PRINTS[pid] = pr;
    if (typeof CARDS !== "undefined" && Array.isArray(CARDS)) {
      const ix = CARDS.findIndex(x => x && x.k === c.k);
      if (ix >= 0) CARDS[ix] = c; else CARDS.push(c);
    }
    prepFanCard(c);
    REGISTERED.set(c.k, { fan, c, pr, pid, imgUrl: imgUrl || "" });
    ensureSet();
    return c;
  }

  function fanUsun(k) {
    const rec = REGISTERED.get(k);
    if (typeof BYKEY !== "undefined") delete BYKEY[k];
    if (typeof PRINTS !== "undefined") delete PRINTS[k];
    if (typeof CARDS !== "undefined" && Array.isArray(CARDS)) {
      const ix = CARDS.findIndex(x => x && x.k === k);
      if (ix >= 0) CARDS.splice(ix, 1);
    }
    REGISTERED.delete(k);
    ensureSet();
    return !!rec;
  }

  // Plan v2 pkt 2: przy edycji istniejącej karty podmienia stary klucz k na nowy we wszystkich lokalnych taliach autora.
  function fanPodmienWTaliach(oldK, newK) {
    if (!oldK || !newK || oldK === newK || typeof DECKS === "undefined") return 0;
    let changed = 0;
    for (const d of Object.values(DECKS)) {
      if (!d || !d.cards || !d.cards[oldK]) continue;
      d.cards[newK] = (d.cards[newK] || 0) + d.cards[oldK];
      delete d.cards[oldK];
      changed++;
      if (typeof persist === "function") { try { persist(d); } catch (e) {} }
    }
    if (changed && typeof renderDeck === "function") { try { renderDeck(); } catch (e) {} }
    return changed;
  }

  // Obsługa brakującej karty fanowskiej w talii: czytelna lista zamiast wyjątku.
  function fanSprawdzBrakujace(deck) {
    const missing = [];
    if (!deck || !deck.cards) return missing;
    for (const pid of Object.keys(deck.cards)) {
      if (pid.startsWith("fan-") && (typeof PRINTS === "undefined" || !PRINTS[pid])) {
        missing.push({ k: pid, qty: deck.cards[pid], msg: `Brakuje karty fanowskiej (${pid}) — wgraj ją ponownie lub usuń z talii.` });
      }
    }
    return missing;
  }

  // Czy talia (obiekt {cards:{pid:qty}}) ma własną kartę? Multi jeszcze nie umie zgody na takie karty (K7).
  function deckMaFan(d) {
    if (!d || !d.cards) return false;
    return Object.keys(d.cards).some(pid => String(pid).startsWith("fan-") || (typeof BYKEY !== "undefined" && PRINTS[pid] && BYKEY[PRINTS[pid].k] && BYKEY[PRINTS[pid].k].fan));
  }
  if (typeof window.I18N_ADD === "function") window.I18N_ADD({
    "Własnymi kartami nie można jeszcze grać w multi. Wybierz inną talię.": "Custom cards can’t be used in multiplayer yet. Pick another deck."
  });

  // Panel talii: ostrzeżenie o własnych kartach, których nie ma na tym urządzeniu (inne urządzenie albo usunięte).
  function brakujaceHtml(deck) {
    const m = fanSprawdzBrakujace(deck);
    if (!m.length) return "";
    return `<div class="fanmiss" role="alert" style="margin:6px 0;padding:8px;border:1px solid var(--line);border-radius:8px"><b>Brakuje własnych kart: ${m.length}.</b> <span>Są na innym urządzeniu albo zostały usunięte.</span><div style="margin-top:6px"><button class="btn" type="button" data-fanmiss-del style="min-height:44px">Usuń z talii</button></div></div>`;
  }
  function brakujaceUsun() {
    if (typeof DECK === "undefined" || !DECK) return 0;
    const m = fanSprawdzBrakujace(DECK);
    if (!m.length) return 0;
    try { if (typeof snap === "function") snap("usunięcie brakujących własnych kart"); } catch (e) {}
    for (const x of m) delete DECK.cards[x.k];
    try { if (typeof persist === "function") persist(DECK); } catch (e) {}
    try { if (typeof afterDeckChange === "function") afterDeckChange([]); else renderDeck(); } catch (e) {}
    return m.length;
  }
  // Start partii: talia z brakującą własną kartą nie może ruszyć okrojona.
  function brakujaceWStarcie() {
    if (typeof GP === "undefined" || typeof DECKS === "undefined") return false;
    for (const v of [GP.me, GP.opp]) {
      const d = v && String(v).startsWith("my:") ? DECKS[String(v).slice(3)] : null;
      const m = d ? fanSprawdzBrakujace(d) : [];
      if (m.length) {
        GP.msg = `Brakuje własnych kart w talii „${d.name}”: ${m.length}. Są na innym urządzeniu albo zostały usunięte. Usuń je z talii w panelu talii albo wybierz inną talię.`;
        try { if (typeof toast === "function") toast(`Brakuje własnych kart: ${m.length}. Partia nie ruszy z okrojoną talią.`); } catch (e) {}
        try { renderGym(); } catch (e) {}
        return true;
      }
    }
    return false;
  }
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-fanmiss-del]")) brakujaceUsun(); });
  if (typeof window.I18N_ADD === "function") window.I18N_ADD({
    "Są na innym urządzeniu albo zostały usunięte.": "They are on another device or were deleted.",
    "Usuń z talii": "Remove from deck"
  }, [
    [/^Brakuje własnych kart: (\d+)\.$/, "Custom cards missing: $1."],
    [/^Brakuje własnych kart w talii „(.+)”: (\d+)\. Są na innym urządzeniu albo zostały usunięte\. Usuń je z talii w panelu talii albo wybierz inną talię\.$/, "Custom cards missing in deck “$1”: $2. They are on another device or were deleted. Remove them from the deck in the deck panel or pick another deck."]
  ]);

  // „Wypróbuj”: partia z botem (łatwy) talią zastępczą w pamięci: 4 kopie karty + pasująca Energia, karta na ręce startowej.
  // Talia nie trafia do DECKS (ani do localStorage); strona gry zna ją jako "fan:try".
  let PROBA_K = null;
  const jestBasic = x => x && x.c === "P" && (x.stage || x.sub) === "Basic";
  function probaSide() {
    const c = PROBA_K && BYKEY[PROBA_K];
    const base = typeof tdDeck === "function" ? tdDeck(0) : null;
    if (!c || !base) return null;
    const cardOf = pid => PRINTS[pid] && BYKEY[PRINTS[pid].k];
    const cards = {}; let total = 0;
    const add = (pid, q) => { if (q > 0) { cards[pid] = (cards[pid] || 0) + q; total += q; } };
    add(c.p[0], 4);
    const types = [];
    if (c.c === "P") {
      for (const a of c.at || []) for (const t of a.cost || []) if (t !== "Colorless" && !types.includes(t)) types.push(t);
      if (!types.length) types.push((c.t && c.t[0] && c.t[0] !== "Colorless") ? c.t[0] : "Fire");
      types.forEach((t, i) => { const e = CARDS.find(x => x.c === "E" && x.basicE && (x.t || [])[0] === t); if (e) add(bestPrint(e), Math.floor(14 / types.length) + (i < 14 % types.length ? 1 : 0)); });
      for (const [pid, q] of Object.entries(base.cards)) { const bc = cardOf(pid); if (bc && bc.c !== "E") add(pid, Math.min(q, 60 - total)); if (total >= 60) break; }
    } else {
      let zdejmij = 4; // jak w tests/test_kreator_k3_k4_k5.mjs: 4 Trenerów z talii bazowej zastąpionych kartą
      for (const [pid, q] of Object.entries(base.cards)) { const bc = cardOf(pid); let n = q; if (bc && bc.c === "T" && zdejmij > 0) { const z = Math.min(n, zdejmij); n -= z; zdejmij -= z; } add(pid, Math.min(n, 60 - total)); }
    }
    for (const t of types) { if (total >= 60) break; const e = CARDS.find(x => x.c === "E" && x.basicE && (x.t || [])[0] === t); if (e) add(bestPrint(e), 60 - total); }
    const A = duelSide({ id: "fan-try", name: "Próba: " + c.n, cards });
    // kolejność listy = kolejność talii przy opt.noShuffle: 7 kart ręki, 6 nagród, reszta potasowana
    const rnd = rng32(Math.floor(Math.random() * 1e9));
    const L = shuffleArr(A.list.slice(), rnd);
    const bierz = f => { const i = L.findIndex(f); return i >= 0 ? L.splice(i, 1)[0] : null; };
    const jestFan = x => x && x.k === c.k, matchE = x => x && x.c === "E" && (!types.length || types.includes((x.t || [])[0]));
    const reka = [bierz(jestFan)];
    if (c.c === "P") { reka.push(jestBasic(c) ? bierz(jestFan) : bierz(x => jestBasic(x) && !jestFan(x)), bierz(matchE), bierz(matchE), bierz(matchE)); }
    else { reka.push(bierz(x => jestBasic(x)), bierz(x => jestBasic(x)), bierz(x => x && x.c === "E"), bierz(x => x && x.c === "E")); }
    if (!reka.some(jestBasic)) reka.push(bierz(x => jestBasic(x) && !jestFan(x)));
    while (reka.filter(Boolean).length < 7) { const x = bierz(y => y && !jestFan(y)); if (!x) break; reka.push(x); }
    const reka7 = reka.filter(Boolean).slice(0, 7);
    const nagrody = []; while (nagrody.length < 6) { const x = bierz(y => y && !jestFan(y)); if (!x) break; nagrody.push(x); }
    A.list = [...reka7, ...nagrody, ...L];
    return A;
  }
  function wyprobuj(k) {
    if (!k || !BYKEY[k] || typeof GP === "undefined") return false;
    if (typeof tdDeck !== "function" || !tdDeck(0)) { try { toast("Nie udało się przygotować talii zastępczej (brak talii rywala)."); } catch (e) {} return false; }
    PROBA_K = k; GP.me = "fan:try"; GP.opp = "td0"; GP.lvl = "latwy"; GP.msg = "";
    try { if (typeof GYM !== "undefined") GYM.tab = "play"; } catch (e) {}
    location.hash = "#gym";
    setTimeout(() => { try { gpStart(); } catch (e) { console.error(e); } }, 0);
    return true;
  }

  // Karta zapisana przed wprowadzeniem obrazu: generuje go raz (po kolei, w tle) i dopisuje do IndexedDB.
  async function dorobObrazy(KF, lista) {
    if (!lista.length) return;
    let K = null, ostatni = false;
    try { K = await import("./src/kreator.js"); } catch (e) { return; }
    for (const { fan, rec } of lista) {
      try {
        const mapa = new Map();
        if (fan.il && fan.il.rodzaj === "zdjecie" && fan.il.id) { const r = await KF.loadImage(fan.il.id); if (r && r.blob) mapa.set(fan.il.id, await KF.blobToDataUrl(r.blob)); }
        if (fan.portret && String(fan.portret).startsWith("po-")) { const r = await KF.loadImage(fan.portret); if (r && r.blob) mapa.set(fan.portret, await KF.blobToDataUrl(r.blob)); }
        const url = await K.cardImageDataUrl(fan, mapa);
        if (!url) continue;
        fan.cardImgDataUrl = url;
        await KF.saveFanCard(fan);
        if (rec && rec.pr) rec.pr.art = url;
        ostatni = true;
      } catch (e) { /* brak obrazu = karta bez grafiki, bez blokowania reszty */ }
    }
    if (ostatni && typeof renderDeck === "function") { try { renderDeck(); } catch (e) {} }
  }

  async function initFromIdb() {
    if (typeof indexedDB === "undefined") return 0;
    try {
      const KF = await import("./src/kreator-foto.js");
      const list = await KF.listFanCards();
      let n = 0; const dorob = [];
      for (const fan of list) {
        if (!fan || !fan.k) continue;
        let url = "";
        if (fan.cardImgDataUrl) url = fan.cardImgDataUrl;
        else if (fan.il && fan.il.rodzaj === "zdjecie" && fan.il.id) {
          const rec = await KF.loadImage(fan.il.id);
          if (rec && rec.blob) url = await KF.blobToDataUrl(rec.blob);
        }
        fanDodaj(fan, url);
        if (!fan.cardImgDataUrl) dorob.push({ fan, rec: REGISTERED.get(fan.k) });
        n++;
      }
      if (n && typeof renderDeck === "function") { try { renderDeck(); } catch (e) {} }
      dorobObrazy(KF, dorob);
      return n;
    } catch (e) { return 0; }
  }

  window.FAN_REG = { fanDodaj, fanUsun, fanPodmienWTaliach, fanSprawdzBrakujace, brakujaceHtml, brakujaceWStarcie, probaSide, wyprobuj, deckMaFan, initFromIdb, list: () => [...REGISTERED.values()] };
  // Wczytanie robi boot() (17-boot-events.js) po zbudowaniu BYKEY/PRINTS; tu tylko zabezpieczenie, gdyby boot był szybszy niż ten plik.
  if (typeof READY !== "undefined" && READY) initFromIdb();
})();
