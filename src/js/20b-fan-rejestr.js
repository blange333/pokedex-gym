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
    if (x) return (x.id === "monety_x" ? x.za : x.ile) + "×";
    return /^\d+$/.test(d) && K.some(b => b.id === "wiecej_za" || b.id === "wiecej_gdy") ? d + "+" : d;
  }
  /* Dwa efekty na jednym ataku: wiele wzorców silnika działa tylko na początku tekstu, więc każdy efekt czytamy osobno i łączymy wyniki. */
  const FAN_ZDANIA = new Map(), FAN_FX = new WeakMap(), SY = { G: "Grass", R: "Fire", W: "Water", L: "Lightning", P: "Psychic", F: "Fighting", D: "Darkness", M: "Metal" };
  function zdania(e) {
    const L = [];
    for (const z of String(e || "").split(/(?<=[.)])\s+/)) if (L.length && (/^\(/.test(z) || /^Flip (a|\d+) coins?\.$/.test(L[L.length - 1]))) L[L.length - 1] += " " + z; else if (z) L.push(z);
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
      ab: (fan.ab || []).map(a => ({ ty: "Ability", n: a.n || "Ability", e: a.e || "", epl: a.epl || "" })),
      at: (fan.at || []).map(a => ({ n: a.n || "Attack", cost: a.cost || [], d: dmgZapis(a), e: a.e || "", epl: a.epl || "" })),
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
    REGISTERED.set(c.k, { fan, c, pr, pid, imgUrl: imgUrl || "" });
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
    REGISTERED.delete(k);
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

  // M4-K6: synchronizacja kart fanowskich z kontem (D1 /fankarty + R2 /fanobrazy; graceful no-op przed wdrożeniem Workera).
  const syncImgWlaczone = () => { try { return localStorage.getItem(SYNC_IMG_KEY) !== "0"; } catch (e) { return true; } };
  const syncImgUstaw = on => { try { localStorage.setItem(SYNC_IMG_KEY, on ? "1" : "0"); } catch (e) {} };
  function syncCfg() {
    if (typeof PAGES !== "undefined" && PAGES) {
      if (typeof pgAcc !== "function" || !pgAcc()) return null;
      return { base: pgBase(), headers: { "X-Kod": pgKod() } };
    }
    return null;
  }
  function stripLocal(fan) {
    const o = { ...fan };
    delete o.cardImgDataUrl;
    return o;
  }
  async function syncZapisz(fan, imgBlob) {
    const cfg = syncCfg();
    if (!cfg || !fan || !fan.k) return { ok: false, skipped: true };
    try {
      const clean = stripLocal(fan);
      const body = JSON.stringify(clean);
      if (body.length > MAX_CARD_JSON_BYTES) return { ok: false, reason: "too_large" };
      if (imgBlob && syncImgWlaczone() && clean.il && clean.il.rodzaj === "zdjecie" && clean.il.id && imgBlob.size <= 102400) {
        await fetch(cfg.base + "/fanobrazy/" + encodeURIComponent(clean.il.id), {
          method: "PUT", headers: { ...cfg.headers, "Content-Type": imgBlob.type || "image/webp" }, body: imgBlob
        }).catch(() => {});
      }
      const r = await fetch(cfg.base + "/fankarty/" + encodeURIComponent(clean.k), {
        method: "PUT", headers: { ...cfg.headers, "Content-Type": "application/json" }, body
      });
      return { ok: r.ok, status: r.status };
    } catch (e) { return { ok: false, err: String(e && e.message || e) }; }
  }
  async function syncUsun(k) {
    const cfg = syncCfg();
    if (!cfg || !k) return { ok: false, skipped: true };
    try {
      const r = await fetch(cfg.base + "/fankarty/" + encodeURIComponent(k), { method: "DELETE", headers: cfg.headers });
      return { ok: r.ok, status: r.status };
    } catch (e) { return { ok: false, err: String(e && e.message || e) }; }
  }
  async function syncPobierz() {
    const cfg = syncCfg();
    if (!cfg) return { ok: false, skipped: true, count: 0 };
    try {
      const r = await fetch(cfg.base + "/fankarty", { cache: "no-store", headers: cfg.headers });
      if (!r.ok) return { ok: false, status: r.status, count: 0 };
      const j = await r.json().catch(() => ({}));
      const list = Array.isArray(j.cards) ? j.cards : (Array.isArray(j) ? j : []);
      let n = 0;
      let KF = null;
      try { if (typeof indexedDB !== "undefined") KF = await import("./src/kreator-foto.js"); } catch (e) {}
      for (const item of list) {
        const fan = typeof item.json === "string" ? JSON.parse(item.json) : (item.json || item);
        if (!fan || !fan.k) continue;
        const imgUrl = item.img_url || "";
        fanDodaj(fan, imgUrl);
        if (KF) { try { await KF.saveFanCard(fan); } catch (e) {} }
        n++;
      }
      if (n && typeof renderDeck === "function") { try { renderDeck(); } catch (e) {} }
      return { ok: true, count: n };
    } catch (e) { return { ok: false, err: String(e && e.message || e), count: 0 }; }
  }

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
    probaSide, wyprobuj, deckMaFan, initFromIdb,
    syncPobierz, syncZapisz, syncUsun, syncImgWlaczone, syncImgUstaw,
    eksportDoPokoju, wczytajZPokoju, wyczyscZPokoju,
    list: () => [...REGISTERED.values()]
  };
  // Wczytanie robi boot() (17-boot-events.js) po zbudowaniu BYKEY/PRINTS; tu tylko zabezpieczenie, gdyby boot był szybszy niż ten plik.
  if (typeof READY !== "undefined" && READY) initFromIdb().then(() => syncPobierz());
})();
