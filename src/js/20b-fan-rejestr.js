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
    const pr = { id: pid, k, set: "FAN", num: k.slice(4, 10), img: imgUrl || "", fan: true };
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

  async function initFromIdb() {
    if (typeof indexedDB === "undefined") return 0;
    try {
      const KF = await import("./src/kreator-foto.js");
      const list = await KF.listFanCards();
      let n = 0;
      for (const fan of list) {
        if (!fan || !fan.k) continue;
        let url = "";
        if (fan.cardImgDataUrl) url = fan.cardImgDataUrl;
        else if (fan.il && fan.il.rodzaj === "zdjecie" && fan.il.id) {
          const rec = await KF.loadImage(fan.il.id);
          if (rec && rec.blob) url = await KF.blobToDataUrl(rec.blob);
        }
        fanDodaj(fan, url);
        n++;
      }
      if (n && typeof renderDeck === "function") { try { renderDeck(); } catch (e) {} }
      return n;
    } catch (e) { return 0; }
  }

  window.FAN_REG = { fanDodaj, fanUsun, fanPodmienWTaliach, fanSprawdzBrakujace, initFromIdb, list: () => [...REGISTERED.values()] };
  setTimeout(() => { initFromIdb(); }, 50);
})();
