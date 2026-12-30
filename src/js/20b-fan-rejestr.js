/* M2-R4: Rejestr kart fanowskich — fanDodaj(karta), rejestracja w CARDS/PRINTS/BYKEY, auto-podmiana klucza w taliach i obsługa brakujących kart. */
(function(){
  const REGISTERED = new Map(); // k -> { card, pid, imgUrl }
  const ROOM_TEMP = new Set();  // tymczasowe klucze kart rywala z pokoju Multi (K7)
  const SYNC_IMG_KEY = "ptcg-fan-sync-img";
  const MAX_ROOM_PHOTOS = 15;
  const MAX_CARD_JSON_BYTES = 8 * 1024;
  const SUB_MAP = { supporter: "Supporter", item: "Item", tool: "Tool", stadium: "Stadium", tm: "Tool", ace: "Item", energy: "Special" };

  /* Silnik poznaje po zapisie obrażeń, że atak coś dolicza („50+”) albo mnoży („30×”); kreator trzyma samą liczbę. */
  function dmgZapis(a) {
    const K = a.klocki || [], x = K.find(b => b.id === "za_energie" || b.id === "monety_x"), d = String(a.d || "");
    if (x) return (x.id === "monety_x" ? x.za : x.ile) + "×"; if (a.v2) return /^\d+$/.test(d) && a.v2.effects.some(q => q.action === "damage" && q.target === "opp_active" && q.op === "+") ? d + "+" : d;
    return /^\d+$/.test(d) && K.some(b => b.id === "wiecej_za" || b.id === "wiecej_gdy") ? d + "+" : d;
  }
  /* Dwa efekty na jednym ataku: wiele wzorców silnika działa tylko na początku tekstu, więc każdy efekt czytamy osobno i łączymy wyniki. */
  const FAN_ZDANIA = new Map(), FAN_FX = new WeakMap(), SY = { G: "Grass", R: "Fire", W: "Water", L: "Lightning", P: "Psychic", F: "Fighting", D: "Darkness", M: "Metal" };
  function zdania(e) {
    const L = [];
    for (const z of String(e || "").split(/(?<=[.)])\s+/)) if (L.length && (/^(\(|Then, |If you do, )/.test(z) || /^Flip (a|\d+) coins?\.$/.test(L[L.length - 1]))) L[L.length - 1] += " " + z; else if (z) L.push(z);
    return L;
  }
  if (typeof atkFx === "function") {
    const _fx = atkFx;
    atkFx = function (a) {
      const Z = a && a.e && FAN_ZDANIA.get(a.e); if (!Z) return _fx(a);
      if (FAN_FX.has(a)) return FAN_FX.get(a);
      const o = {}; for (const e of Z) { const swoj = !a.ctext || e === a.ctext, f = _fx({ ...a, e, bonus: swoj ? a.bonus : 0, cond: swoj ? a.cond : "", ctext: swoj ? a.ctext : "" }); for (const [k, v] of Object.entries(f)) if (o[k] == null || o[k] === false) o[k] = v; const m = /^This attack does \d+ damage for each \{([A-Z])\} Energy attached to this/.exec(e); if (m) o.perETy = SY[m[1]]; }
      FAN_FX.set(a, o); return o;
    };
  }

  /* zdolność ciągła: lista efektów, które silnik sprawdza przy każdym liczeniu (fanPas w 09c) */
  const stale = v => v.effects.map(x => ({ op: String(x.action).replace(/^p_/, ""), n: +x.n || 0, kogo: x.kogo === "team" ? "team" : "self", co: x.co || "", stan: { Burned: "burn", Poisoned: "poison", Asleep: "asleep", Confused: "confused", Paralyzed: "paralyzed" }[x.stan] || "", war: [v.condition, x.condition].filter(Boolean) }));
  function toEngineCard(fan, imgUrl) {
    const typ = fan.typ || "pokemon";
    const k = fan.k || ("fan-" + Date.now().toString(36));
    const pid = k;
    const isP = typ === "pokemon";
    const c = isP ? {
      k, n: fan.n || "Fan Card", c: "P", sub: fan.etap || "Basic", stage: fan.etap || "Basic", ev: (fan.etap || "Basic") !== "Basic" && fan.ewolucja ? String(fan.ewolucja).trim() : undefined,
      hp: Number(fan.hp) || 70, t: [fan.t || "Colorless"],
      w: fan.w ? [{ type: fan.w, value: "×2" }] : [],
      r: fan.r ? [{ type: fan.r, value: "-30" }] : [], rc: Number.isInteger(fan.rc) ? fan.rc : 1,
      ab: (fan.ab || []).map(a => ({ ty: "Ability", n: a.n || "Ability", e: a.e || "", epl: a.epl || "", ...(a.v2 ? { fx: 1 } : {}) })),
      ...((fan.ab || [])[0] && fan.ab[0].v2 && fan.ab[0].v2.rodzaj === "stala" ? { pas: stale(fan.ab[0].v2) } : (fan.ab || [])[0] && fan.ab[0].v2 ? { abfx: "§" + (fan.ab[0].n || "Ability"), abv: fan.ab[0].v2.effects.map(({ action, target, n }) => ({ action, target, n })) } : {}),
      at: (fan.at || []).map(a => ({ n: a.n || "Attack", cost: a.cost || [], d: dmgZapis(a), e: a.e || "", epl: a.epl || "" })),
      ex: fan.odmiana === "ex" || fan.odmiana === "tera" || fan.odmiana === "mega" ? 1 : 0,
      mega: fan.odmiana === "mega" ? 1 : 0,
      tera: fan.odmiana === "tera" ? 1 : 0,
      p: [pid], fan: true, mocna: !!(fan.moc && fan.moc.mocna), autor: fan.autor || ""
    } : {
      k, n: fan.n || "Fan Trainer", c: typ === "energy" ? "E" : "T",
      sub: SUB_MAP[typ] || "Item", s: SUB_MAP[typ] || "Item",
      e: fan.e || "", epl: fan.epl || "", ...(fan.ace && ["item", "tool", "stadium"].includes(typ) ? { ace: true } : {}), ...(fan.v2 && ["item", "supporter"].includes(typ) ? { trfx: "§karta", abv: fan.v2.effects.map(({ action, target, n }) => ({ action, target, n })) } : {}),
      p: [pid], fan: true, mocna: !!(fan.moc && fan.moc.mocna), autor: fan.autor || ""
    };
    // Druk w kształcie zwykłego druku (s/n/no/r/im), żeby talia, szczegóły i eksporty nie wywracały się na SETS[p.s].
    const num = k.replace(/^fan-/, "").slice(0, 6);
    const pr = { id: pid, k, s: "FAN", n: num, no: parseInt(num, 10) || 0, r: "Fan", m: "", im: "", art: fan.cardImgDataUrl || imgUrl || "", fan: true };
    c.prints = [pr];
    return { c, pr, pid };
  }

  function prepFanCard(c, spis = true) {
    try {
      if (spis && typeof NAME2C !== "undefined") {
        NAME2C[c.n] = (NAME2C[c.n] || []).filter(x => x && x.k !== c.k);
        NAME2C[c.n].push(c);
      }
      const ab = (c.ab || []).filter(a => !a.fx).map(a => a.e || "").join(" "), at = (c.at || []).map(a => a.e || "").join(" ");
      c._tx = [c.e || "", ab, at].join(" ");
      c._sup = c.c === "P" ? ab : c.trfx ? "" : (c.e || ""); if (c.trfx) c._tx = "";
      c._S = typeof parseSim === "function" ? (parseSim(c) || {}) : {};
      if (typeof xSim === "function") xSim(c);
      c._roles = typeof ROLES !== "undefined" ? ROLES.filter(r => r.re.test(c._sup)).map(r => r.id) : [];
      c._atks = typeof parseAtk === "function" ? (c.at || []).map(a => { const z = c.fan ? zdania(a.e).find(x => /does \d+ more damage/i.test(x)) : ""; return z ? { ...parseAtk({ ...a, e: z }), e: a.e } : parseAtk(a); }) : [];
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

  /* Działania ułożone z klocków: opis v2 przeliczony na przepływ silnika. Bez niego gra czytałaby tekst karty. */
  const FAN_FLOW = [], liczStale = () => { if (typeof FAN_PAS !== "undefined") FAN_PAS.n = [...REGISTERED.values()].filter(x => x.c.pas).length; };
  async function fanFlow(fan, c) { try { const M = await import("./src/kreator-klocki.js"), f = await M.przeplyw(fan, c); if (REGISTERED.get(c.k) && REGISTERED.get(c.k).c === c && f) FLOWX.saved.set(c.k, f); } catch (e) { console.warn("własna karta: klocki", e); } }
  const fanGotowe = async () => { while (FAN_FLOW.length) await FAN_FLOW.shift(); };

  function fanDodaj(fan, imgUrl) {
    if (!fan || typeof fan !== "object" || !fan.k) return null;
    const { c, pr, pid } = toEngineCard(fan, imgUrl);
    if (typeof BYKEY !== "undefined") BYKEY[c.k] = c;
    if (typeof PRINTS !== "undefined") PRINTS[pid] = pr;
    if (typeof CARDS !== "undefined" && Array.isArray(CARDS)) {
      const ix = CARDS.findIndex(x => x && x.k === c.k);
      if (ix >= 0) CARDS[ix] = c; else CARDS.push(c);
    }
    for (const a of c.at || []) if (a.e) FAN_ZDANIA.set(a.e, zdania(a.e));
    prepFanCard(c);
    /* Item i Supporter z 2 efektami: silnik zna po jednym efekcie na kartę, więc zagrywa obie części po kolei (czGraj, czBot) */
    const Z = (c.sub === "Item" || c.sub === "Supporter") && (fan.klocki || []).length === 2 ? zdania(c.e) : [];
    if (Z.length === 2) c.cz = Z.map((e, i) => { const x = { ...c, e, czI: 1, k: c.k + "#" + (i + 1), n: i ? c.n + " (2)" : c.n }; delete x.cz; prepFanCard(x, false); return x; });
    REGISTERED.set(c.k, { fan, c, pr, pid, imgUrl: imgUrl || "" });
    liczStale(); if (fan.v2 || (fan.at || []).some(a => a.v2) || (fan.ab || []).some(a => a.v2 && a.v2.rodzaj !== "stala")) FAN_FLOW.push(fanFlow(fan, c));
    ensureSet(); if (typeof fanZmiana === "function") fanZmiana();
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
    REGISTERED.delete(k); if (rec && typeof FLOWX !== "undefined") FLOWX.saved.delete(k); liczStale();
    ensureSet(); if (typeof fanZmiana === "function") fanZmiana();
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
    // Stage 1 i Stage 2: cała linia ewolucji w talii i na ręce startowej, inaczej karty nie dałoby się zagrać
    const linia = [];
    for (let x = c; x && x.ev && linia.length < 2;) { x = CARDS.find(y => y !== c && y.c === "P" && y.n === x.ev && !y.fan) || CARDS.find(y => y !== c && y.c === "P" && y.n === x.ev); if (x) linia.push(x); }
    for (const x of linia) add(x.fan ? x.p[0] : bestPrint(x), 4);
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
    if (c.c === "P") { for (const l of linia) reka.push(bierz(x => x && x.k === l.k)); reka.push(jestBasic(c) ? bierz(jestFan) : linia.some(jestBasic) ? null : bierz(x => jestBasic(x) && !jestFan(x)), bierz(matchE), bierz(matchE), bierz(matchE)); }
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
    try { K = await import("./src/kreator-eksport.js"); } catch (e) { return; }
    for (const { fan, rec } of lista) {
      try {
        const mapa = new Map();
        if (fan.il && fan.il.rodzaj === "zdjecie" && fan.il.id) { const r = await KF.loadImage(fan.il.id); if (r && r.blob) mapa.set(fan.il.id, await KF.blobToDataUrl(r.blob)); }
        if (fan.portret && String(fan.portret).startsWith("po-")) { const r = await KF.loadImage(fan.portret); if (r && r.blob) mapa.set(fan.portret, await KF.blobToDataUrl(r.blob)); }
        /* zdjęcia nie ma na tym urządzeniu (wyłączone wysyłanie): karta dostaje obraz zastępczy, ale go nie zapamiętuje */
        const brak = fan.il && fan.il.rodzaj === "zdjecie" && !mapa.has(fan.il.id), bezP = /^po-/.test(fan.portret || "") && !mapa.has(fan.portret);
        const url = await K.cardImageDataUrl({ ...fan, ...(brak ? { il: { rodzaj: "biblioteka", id: "st-colorless-1", kadr: [0.5, 0.5, 1] } } : {}), ...(bezP ? { portret: "" } : {}) }, mapa);
        if (url && (brak || bezP)) { if (rec && rec.pr) rec.pr.art = url; ostatni = true; continue; }
        if (!url) continue;
        fan.cardImgDataUrl = url;
        await KF.dopiszObraz(fan.k, url);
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
      dorobObrazy(KF, dorob); await fanGotowe();
      return n;
    } catch (e) { return 0; }
  }

  /* Własne karty na koncie gracza: Worker /wlasne i /wlasne-obraz. Kod musi najpierw potwierdzić serwer; bez tego karty zostają „bez kodu” na tym urządzeniu. */
  const syncImgWlaczone = () => { try { return localStorage.getItem(SYNC_IMG_KEY) !== "0"; } catch (e) { return true; } };
  const syncImgUstaw = on => { try { localStorage.setItem(SYNC_IMG_KEY, on ? "1" : "0"); } catch (e) {} };
  const naKoncie = () => typeof PAGES !== "undefined" && PAGES && typeof pgAcc === "function" && pgAcc();
  const lsJ = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, OK_KEY = "ptcg-fan-konto", ZN_KEY = "ptcg-fan-sync";
  const wlasciciel = () => { try { const s = naKoncie() ? pgKodSuf() : ""; return s && localStorage.getItem(OK_KEY + s) === "1" ? s : ""; } catch (e) { return ""; } };
  function stripLocal(fan) { const o = { ...fan }; delete o.cardImgDataUrl; delete o.updated; return o; }
  let syncSt = "", syncT = null, syncIdzie = null, syncZnow = false;   // "", "konto", "czeka", "limit" (limit gracza), "pelno" (wspólny), "kod", "brak"
  const syncUstaw = s => { if (s !== syncSt) { syncSt = s; try { window.dispatchEvent(new Event("fan-sync")); } catch (e) {} } };
  const syncOpis = () => (naKoncie() ? syncSt || "czeka" : "bez");
  async function syncApi(m, p, b) { const r = await fetch(pgBase() + p, { method: m, cache: "no-store", headers: { "X-Kod": pgKod(), ...(b ? { "Content-Type": b.startsWith("data:") ? "text/plain" : "application/json" } : {}) }, body: b }); let d = null; try { d = await r.json(); } catch (e) {} return { st: r.status, d }; }
  const obrazyKarty = f => [f.il && f.il.rodzaj === "zdjecie" && f.il.id, f.portret].filter(x => /^(img|po)-[0-9a-f]{12}$/.test(x || ""));
  function sync() {   // jedno naraz; kolejne prośby łączą się w jeden przebieg po bieżącym
    if (!naKoncie() || typeof indexedDB === "undefined") return Promise.resolve({ ok: false, skipped: true });
    if (syncIdzie) { syncZnow = true; return syncIdzie; }
    syncIdzie = (async () => { let r; do { syncZnow = false; try { r = await syncRaz(); } catch (e) { console.warn("własne karty: konto", e); syncUstaw("czeka"); r = { ok: false }; } } while (syncZnow); syncIdzie = null; return r; })(); return syncIdzie;
  }
  async function syncRaz() {
    const suf = pgKodSuf(), inny = () => !naKoncie() || pgKodSuf() !== suf, KF = await import("./src/kreator-foto.js"), s = await syncApi("GET", "/wlasne"); if (inny()) return { ok: false };
    if (s.st !== 200 || !s.d || !Array.isArray(s.d.karty)) { syncUstaw(s.st === 401 || s.st === 403 ? "kod" : s.st === 404 ? "brak" : "czeka"); return { ok: false, status: s.st }; }
    if (wlasciciel() !== suf) { localStorage.setItem(OK_KEY + suf, "1"); await KF.przejmijKarty(suf); if (inny()) return { ok: false }; await przeladuj(false); }
    const L = new Map((await KF.listFanCards()).map(c => [c.k, c])), Rm = new Map(s.d.karty.map(x => [x.k, x.ver])), D = new Set(s.d.usuniete || []), Z = lsJ(ZN_KEY + suf, {}), zapZ = () => { try { localStorage.setItem(ZN_KEY + suf, JSON.stringify(Z)); } catch (e) {} };
    let limit = "", nowe = 0, zwolnione = 0; const pelno = x => { limit = limit === "pelno" || (x.d && x.d.powod === "wspolny") ? "pelno" : "limit"; };
    const wyslij = async f => { if (!/^fan-[0-9a-f]{12}$/.test(f.k)) return;
      if (syncImgWlaczone()) for (const id of obrazyKarty(f)) { if (Z["i:" + id]) continue; const o = await KF.loadImage(id).catch(() => null); if (!o || !o.blob) continue; const x = await syncApi("PUT", "/wlasne-obraz/" + id, await KF.blobToDataUrl(o.blob)); if (x.st === 200) { Z["i:" + id] = 1; zapZ(); } else if (x.st >= 500 && x.st !== 507) throw new Error("HTTP " + x.st); else pelno(x); }
      const x = await syncApi("PUT", "/wlasne/" + f.k, JSON.stringify(stripLocal({ ...f, ver: f.ver || 1 }))); if (x.st === 200) { Z[f.k] = f.ver || 1; zapZ(); } else if (x.st >= 500 && x.st !== 507) throw new Error("HTTP " + x.st); else pelno(x); };
    const pobierz = async k => { const x = await syncApi("GET", "/wlasne/" + k), f = x.d && x.d.karta; if (x.st !== 200 || !f || f.k !== k || typeof f.n !== "string") return;
      for (const id of obrazyKarty(f)) { if (await KF.loadImage(id).catch(() => null)) { Z["i:" + id] = 1; continue; } const o = await syncApi("GET", "/wlasne-obraz/" + id), u = o.st === 200 && o.d && o.d.dane; if (typeof u !== "string" || !/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(u)) continue; await KF.saveImage(id, new Blob([Uint8Array.from(atob(u.slice(u.indexOf(",") + 1)), z => z.charCodeAt(0))], { type: /^data:(image\/\w+)/.exec(u)[1] }), {}); Z["i:" + id] = 1; }
      if (inny()) return; await KF.saveFanCard(stripLocal(f)); Z[k] = f.ver || 1; zapZ(); nowe++; };
    for (const [k, f] of L) { if (inny()) return { ok: false }; if (D.has(k) && Z[k]) { await KF.deleteFanCard(k); fanUsun(k); delete Z[k]; zapZ(); } else if (!Rm.has(k)) await wyslij(f); else if ((f.ver || 1) > Rm.get(k)) await wyslij(f); else if ((f.ver || 1) < Rm.get(k)) await pobierz(k); else Z[k] = f.ver || 1; }
    for (const [k] of Rm) { if (inny()) return { ok: false }; if (L.has(k)) continue; if (Z[k]) { const x = await syncApi("DELETE", "/wlasne/" + k); if (x.st === 200) { delete Z[k]; for (const i of Object.keys(Z)) if (i.startsWith("i:")) delete Z[i]; /* serwer mógł usunąć też zdjęcie, więc przy następnym zapisie wyślij je znowu */ zapZ(); zwolnione++; } } else await pobierz(k); }
    if (limit && zwolnione) syncZnow = true;
    zapZ(); if (nowe && !inny()) { await initFromIdb(); try { window.dispatchEvent(new Event("fan-sync")); } catch (e) {} } syncUstaw(limit || "konto"); return { ok: !limit, count: nowe };
  }
  /* inny gracz albo potwierdzony kod: w grze zostają tylko karty, które ma widzieć */
  async function przeladuj(iSync = true) { for (const k of [...REGISTERED.keys()]) if (!ROOM_TEMP.has(k)) fanUsun(k); await initFromIdb(); try { window.dispatchEvent(new Event("fan-sync")); } catch (e) {} if (iSync) await sync(); }
  const syncZapisz = () => sync(), syncUsun = () => sync(), syncPobierz = () => sync();
  if (typeof pgAskKod === "function") { const _ask = pgAskKod; pgAskKod = function () { const bylo = naKoncie() ? pgKod() : ""; return Promise.resolve(_ask.apply(this, arguments)).then(v => { if ((naKoncie() ? pgKod() : "") !== bylo) { syncSt = ""; przeladuj().catch(e => console.warn(e)); } return v; }); }; }
  let syncOst = 0; const syncCzasem = () => { if (document.visibilityState === "visible" && Date.now() - syncOst > 60000) { syncOst = Date.now(); clearTimeout(syncT); syncT = setTimeout(sync, 500); } };
  window.addEventListener("online", sync); document.addEventListener("visibilitychange", syncCzasem);

  // M4-K7: eksport kart fanowskich z talii do pokoju Multi (limit 15 własnych zdjęć) + tymczasowe wczytanie kart rywala.
  function eksportDoPokoju(deckObj) {
    const out = [], missing = [];
    let photos = 0;
    if (!deckObj || !deckObj.cards) return { ok: true, fan_cards: out, photos: 0, missing };
    for (const pid of Object.keys(deckObj.cards)) {
      if (!String(pid).startsWith("fan-")) continue;
      const rec = REGISTERED.get(pid);
      if (!rec || !rec.fan) { missing.push(pid); continue; }
      const f = stripLocal(rec.fan);
      if (f.il && f.il.rodzaj === "zdjecie") photos++;
      out.push(f);
    }
    if (missing.length) return { ok: false, reason: "missing", missing, fan_cards: out, photos };
    if (photos > MAX_ROOM_PHOTOS) return { ok: false, reason: "photo_limit", max: MAX_ROOM_PHOTOS, fan_cards: out, photos };
    return { ok: true, fan_cards: out, photos, missing };
  }
  function wczytajZPokoju(fanCards) {
    if (!Array.isArray(fanCards) || !fanCards.length) return 0;
    let n = 0;
    for (const f of fanCards) {
      if (!f || !f.k || REGISTERED.has(f.k)) continue;
      const obca = fanDodaj(f, f.img_url || ""); if (obca) obca.obca = 1;
      ROOM_TEMP.add(f.k);
      n++;
    }
    return n;
  }
  function wyczyscZPokoju() {
    let n = 0;
    for (const k of [...ROOM_TEMP]) {
      fanUsun(k);
      ROOM_TEMP.delete(k);
      n++;
    }
    return n;
  }

  window.FAN_REG = {
    fanDodaj, fanUsun, fanPodmienWTaliach, fanSprawdzBrakujace, brakujaceHtml, brakujaceWStarcie,
    gotowe: fanGotowe, probaSide, wyprobuj, deckMaFan, initFromIdb,
    sync, syncOpis, wlasciciel, syncPobierz, syncZapisz, syncUsun, syncImgWlaczone, syncImgUstaw,
    eksportDoPokoju, wczytajZPokoju, wyczyscZPokoju,
    list: () => [...REGISTERED.values()]
  };
  // Wczytanie robi boot() (17-boot-events.js) po zbudowaniu BYKEY/PRINTS; tu tylko zabezpieczenie, gdyby boot był szybszy niż ten plik.
  if (typeof READY !== "undefined" && READY) initFromIdb().then(() => syncPobierz());
})();
