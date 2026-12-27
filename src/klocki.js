// M2-R2: Katalog 14 klocków startowych — walidator pól, generator zdań EN/PL, kalkulator budżetu siły i skrót fan-<hash>.
const STAN_PL = {
  Asleep: "uśpiony",
  Burned: "poparzony",
  Confused: "zdezorientowany",
  Paralyzed: "sparaliżowany",
  Poisoned: "zatruty"
};

export function byId(catalog) {
  const m = new Map();
  for (const k of (catalog && catalog.klocki) || []) m.set(k.id, k);
  return m;
}

export function validateBlock(spec, inst) {
  const errs = [];
  if (!spec) return ["nieznany klocek"];
  if (!inst || typeof inst !== "object") return ["brak obiektu klocka"];
  const pola = spec.pola || {};
  for (const [k, def] of Object.entries(pola)) {
    const v = inst[k];
    if (def === "bool") {
      if (typeof v !== "boolean") errs.push(`${spec.id}.${k}: wymagane true/false`);
    } else if (Array.isArray(def)) {
      if (!def.includes(v)) errs.push(`${spec.id}.${k}: dozwolone ${def.join(", ")}`);
    }
  }
  return errs;
}

export function renderBlockEn(spec, inst) {
  if (!spec) return "";
  const v = { ...(spec.domyslne || {}), ...(inst || {}) };
  switch (spec.id) {
    case "stan":
      return v.moneta
        ? `Flip a coin. If heads, your opponent's Active Pokémon is now ${v.stan}.`
        : `Your opponent's Active Pokémon is now ${v.stan}.`;
    case "wiecej_za":
      if (v.co === "znaczniki") return `This attack does ${v.ile} more damage for each damage counter on this Pokémon.`;
      if (v.co === "nagrody") return `This attack does ${v.ile} more damage for each Prize card your opponent has taken.`;
      return `This attack does ${v.ile} more damage for each Energy attached to this Pokémon.`;
    case "monety_x":
      return `Flip ${v.rzuty} coins. This attack does ${v.za} damage for each heads.`;
    case "lawka":
      return `This attack also does ${v.ile} damage to 1 of your opponent's Benched Pokémon. (Don't apply Weakness and Resistance for Benched Pokémon.)`;
    case "dla_siebie":
      return `This Pokémon also does ${v.ile} damage to itself.`;
    case "dobierz_atak":
      return v.ile === 1 ? "Draw a card." : `Draw ${v.ile} cards.`;
    case "wylecz_siebie":
      return `Heal ${v.ile} damage from this Pokémon.`;
    case "odrzuc_energie":
      return v.ile === 1 ? "Discard an Energy from this Pokémon." : `Discard ${v.ile} Energy from this Pokémon.`;
    case "mniej_obrazen":
      return `This Pokémon takes ${v.ile} less damage from attacks (after applying Weakness and Resistance).`;
    case "kolce":
      return `If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon, put ${v.ile} damage ${v.ile === 1 ? "counter" : "counters"} on the Attacking Pokémon.`;
    case "przetrwa":
      return "If this Pokémon has full HP and would be Knocked Out by damage from an attack, it is not Knocked Out, and its remaining HP becomes 10.";
    case "drozsze_wycofanie":
      return `Your opponent's Active Pokémon's Retreat Cost is ${"{C}".repeat(v.ile)} more.`;
    case "leczenie_trener":
      return `Heal ${v.ile} damage from 1 of your Pokémon.`;
    case "dobierz_trener":
      return `Draw ${v.ile} cards.`;
    default:
      return "";
  }
}

export function renderBlockPl(spec, inst) {
  if (!spec) return "";
  const v = { ...(spec.domyslne || {}), ...(inst || {}) };
  switch (spec.id) {
    case "stan":
      return `${v.moneta ? "Rzuć monetą. Jeśli wypadnie orzeł, " : ""}Aktywny Pokémon rywala jest teraz ${STAN_PL[v.stan] || v.stan}.`;
    case "wiecej_za":
      if (v.co === "znaczniki") return `Ten atak zadaje o ${v.ile} więcej obrażeń za każdy znacznik obrażeń na tym Pokémonie.`;
      if (v.co === "nagrody") return `Ten atak zadaje o ${v.ile} więcej obrażeń za każdą Nagrodę wziętą przez rywala.`;
      return `Ten atak zadaje o ${v.ile} więcej obrażeń za każdą Energię dołączoną do tego Pokémona.`;
    case "monety_x":
      return `Rzuć ${v.rzuty} monetami. Ten atak zadaje ${v.za} obrażeń za każdego orła.`;
    case "lawka":
      return `Ten atak zadaje też ${v.ile} obrażeń 1 Pokémonowi na Ławce rywala.`;
    case "dla_siebie":
      return `Ten Pokémon zadaje też ${v.ile} obrażeń samemu sobie.`;
    case "dobierz_atak":
      return v.ile === 1 ? "Dobierz 1 kartę." : `Dobierz ${v.ile} karty.`;
    case "wylecz_siebie":
      return `Wylecz ${v.ile} obrażeń z tego Pokémona.`;
    case "odrzuc_energie":
      return v.ile === 1 ? "Odrzuć 1 Energię z tego Pokémona." : `Odrzuć ${v.ile} Energie z tego Pokémona.`;
    case "mniej_obrazen":
      return `Ten Pokémon otrzymuje o ${v.ile} mniej obrażeń od ataków.`;
    case "kolce":
      return `Gdy ten Pokémon jest Aktywny i dostanie obrażenia od ataku rywala, połóż ${v.ile} ${v.ile === 1 ? "znacznik" : "znaczniki"} obrażeń na atakującym Pokémonie.`;
    case "przetrwa":
      return "Jeśli ten Pokémon ma pełne PŻ i miałby zostać znokautowany przez atak, przetrwa z 10 PŻ.";
    case "drozsze_wycofanie":
      return `Koszt wycofania Aktywnego Pokémona rywala jest większy o ${v.ile}.`;
    case "leczenie_trener":
      return `Wylecz ${v.ile} obrażeń z 1 swojego Pokémona.`;
    case "dobierz_trener":
      return `Dobierz ${v.ile} karty.`;
    default:
      return "";
  }
}

export function blockPower(spec, inst) {
  if (!spec || !spec.moc) return 0;
  const v = { ...(spec.domyslne || {}), ...(inst || {}) };
  const m = spec.moc;
  if (spec.id === "stan") {
    const base = m[v.stan] !== undefined ? m[v.stan] : (m.inne || 1.5);
    return base * (v.moneta ? (m.moneta || 0.5) : 1);
  }
  if (spec.id === "wiecej_za") return (m.baza || 1) + ((v.ile || 10) / 10) * (m.za10 || 0.8);
  if (spec.id === "monety_x") return ((v.rzuty || 2) * (v.za || 20) * 0.5 / 10) * (m.za10sr || 0.45);
  if (m.za10 !== undefined) return ((v.ile || 0) / 10) * m.za10;
  if (m.za1 !== undefined) return (v.ile || 0) * m.za1;
  if (m.stale !== undefined) return m.stale;
  return 0;
}

export function calcPower(card, catalog) {
  const map = byId(catalog);
  const typ = card.typ || "pokemon";
  let budzet = 10;
  if (typ === "pokemon") {
    budzet = card.etap === "Stage 2" ? 18 : card.etap === "Stage 1" ? 14 : 10;
    if (card.odmiana === "ex" || card.odmiana === "tera") budzet += 6;
  } else {
    budzet = typ === "supporter" ? 8 : 6;
  }
  let pts = 0;
  if (typ === "pokemon") {
    const hp = Number(card.hp) || 70;
    pts += Math.max(0, (hp - 60) / 20);
    for (const ab of (card.ab || [])) {
      for (const b of (ab.klocki || [])) pts += blockPower(map.get(b.id), b);
    }
    for (const at of (card.at || [])) {
      const dmg = parseInt(at.d, 10) || 0;
      const costN = Math.max(1, (at.cost || []).length);
      const expected = costN * 30;
      pts += Math.max(0, (dmg - expected) / 15) + Math.min(dmg, expected) / 30;
      for (const b of (at.klocki || [])) pts += blockPower(map.get(b.id), b);
    }
    if (card.rc === 0) pts += 0.8;
    else if (card.rc >= 3) pts -= 0.5;
  } else {
    for (const b of (card.klocki || [])) pts += blockPower(map.get(b.id), b);
  }
  const punkty = Math.max(0, Math.round(pts * 10) / 10);
  return { punkty, budzet, mocna: punkty > budzet };
}

export function renderCardTexts(card, catalog) {
  const map = byId(catalog);
  const join = (kl, fn) => (kl || []).map(b => fn(map.get(b.id), b)).filter(Boolean).join(" ");
  if ((card.typ || "pokemon") !== "pokemon") {
    const en = join(card.klocki, renderBlockEn) || card.e || "";
    const pl = join(card.klocki, renderBlockPl) || card.epl || "";
    return { e: en, epl: pl };
  }
  const at = (card.at || []).map(a => {
    const hasK = Array.isArray(a.klocki) && a.klocki.length > 0;
    return {
      ...a,
      e: hasK ? join(a.klocki, renderBlockEn) : (a.e || ""),
      epl: hasK ? join(a.klocki, renderBlockPl) : (a.epl || "")
    };
  });
  const ab = (card.ab || []).map(a => {
    const hasK = Array.isArray(a.klocki) && a.klocki.length > 0;
    return {
      ...a,
      e: hasK ? join(a.klocki, renderBlockEn) : (a.e || ""),
      epl: hasK ? join(a.klocki, renderBlockPl) : (a.epl || "")
    };
  });
  return { at, ab };
}

// Deterministyczny skrót treści fan-<12 hex> (bez k, ver, moc, autor; pole `il` WCHODZI do skrótu wg Planu v2 pkt 2).
function canon(v) {
  if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}";
  return JSON.stringify(v);
}

export function fanCardHash(card) {
  const clean = { ...(card || {}) };
  delete clean.k; delete clean.ver; delete clean.moc; delete clean.autor; delete clean.updated;
  const str = canon(clean);
  // FNV-1a 64-bit split w 2×32-bit hex (działa synchronicznie w Node i przeglądarce bez crypto.subtle)
  let h1 = 0x811c9dc5 >>> 0, h2 = 0x01000193 >>> 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return "fan-" + (h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")).slice(0, 12);
}
