// M2-R2: Katalog 14 klocków startowych — walidator pól, generator zdań EN/PL, kalkulator budżetu siły i skrót fan-<hash>.
const STAN_PL = {
  Asleep: "uśpiony",
  Burned: "poparzony",
  Confused: "zdezorientowany",
  Paralyzed: "sparaliżowany",
  Poisoned: "zatruty"
};

const SYM_E = { Grass: "G", Fire: "R", Water: "W", Lightning: "L", Psychic: "P", Fighting: "F", Darkness: "D", Metal: "M" };

let katP = null;
export function loadCatalog(url = "./data/klocki.json") {
  if (!katP) katP = fetch(url).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).catch(e => { katP = null; throw e; });
  return katP;
}

export function byId(catalog) {
  const m = new Map();
  for (const k of (catalog && catalog.klocki) || []) m.set(k.id, k);
  return m;
}

/* ACE SPEC: Item, Narzędzie albo Stadion; w talii najwyżej 1 taka karta. Klocki z `ace` są tylko na niej. */
export const ACE_TYP = ["item", "tool", "stadium"];
export const aceKlocek = (karta, map) => (karta.klocki || []).some(b => (map.get(b.id) || {}).ace);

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
    case "wiecej_gdy":
      return `If ${v.war === "pusta_reka" ? "you have no cards in your hand" : v.war === "rywal_ex" ? "your opponent's Active Pokémon is a Pokémon ex" : "your opponent's Active Pokémon already has any damage counters on it"}, this attack does ${v.ile} more damage.`;
    case "za_energie":
      return `This attack does ${v.ile} damage for each ${SYM_E[v.typ] ? `{${SYM_E[v.typ]}} ` : ""}Energy attached to this Pokémon.`;
    case "kolce_atak":
      return `During your opponent's next turn, if this Pokémon is damaged by an attack (even if this Pokémon is Knocked Out), place ${v.ile} damage counters on the Attacking Pokémon.`;
    case "zamiana_atak":
      return "Switch this Pokémon with 1 of your Benched Pokémon.";
    case "lawka":
      return `This attack also does ${v.ile} damage to 1 of your opponent's Benched Pokémon${v.cel === "zraniony" ? " that has any damage counters on it" : ""}. (Don't apply Weakness and Resistance for Benched Pokémon.)`;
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
    case "szukaj_pokemon":
      return v.ile === 1
        ? `Search your deck for a ${v.rodzaj}, reveal it, and put it into your hand. Then, shuffle your deck.`
        : `Search your deck for up to ${v.ile} ${v.rodzaj}, reveal them, and put them into your hand. Then, shuffle your deck.`;
    case "gust_trener":
      return "Switch in 1 of your opponent's Benched Pokémon to the Active Spot.";
    case "zamien_aktywnego":
      return "Switch your Active Pokémon with 1 of your Benched Pokémon.";
    case "odrzuc_reke_dobierz":
      return `Discard your hand and draw ${v.ile} cards.`;
    case "odrzuc_energie_rywala":
      return v.moneta
        ? "Flip a coin. If heads, discard an Energy from 1 of your opponent's Pokémon."
        : "Discard an Energy from 1 of your opponent's Pokémon.";
    case "dolacz_energie_odrzuc":
      return v.ile === 1
        ? "Attach a Basic Energy card from your discard pile to 1 of your Benched Pokémon."
        : `Attach up to ${v.ile} Basic Energy cards from your discard pile to 1 of your Benched Pokémon.`;
    case "obrona_trener":
      return `During your opponent's next turn, all of your Pokémon take ${v.ile} less damage from attacks from your opponent's Pokémon (after applying Weakness and Resistance).`;
    case "tool_hp":
      return `The Pokémon this card is attached to gets +${v.ile} HP.`;
    case "tool_ucieczka":
      return `The Retreat Cost of the Pokémon this card is attached to is ${"{C}".repeat(v.ile)} less.`;
    case "tool_obrazenia":
      return `Attacks used by the Pokémon this card is attached to do ${v.ile} more damage to your opponent's Active Pokémon (before applying Weakness and Resistance).`;
    case "stadion_hp_stage2":
      return `Each Stage 2 Pokémon in play (both yours and your opponent's) gets -${v.ile} HP.`;
    case "stadion_bez_tooli":
      return "Pokémon Tools attached to each Pokémon (both yours and your opponent's) have no effect.";
    case "ab_dobierz":
      return `Once during your turn, you may draw ${v.ile === 1 ? "a card" : `${v.ile} cards`}.`;
    case "ab_szukaj":
      return `Once during your turn, you may search your deck for ${v.rodzaj === "Evolution Pokémon" ? "an" : "a"} ${v.rodzaj}, reveal it, and put it into your hand. Then, shuffle your deck.`;
    case "ab_energia":
      return `Once during your turn, you may attach a Basic ${SYM_E[v.typ] ? `{${SYM_E[v.typ]}} ` : ""}Energy card from your discard pile to 1 of your Pokémon.`;
    case "ab_lecz":
      return `Once during your turn, you may heal ${v.ile} damage from ${v.kogo === "aktywny" ? "your Active Pokémon" : "1 of your Pokémon"}.`;
    case "ab_wskakuje":
      return "Once during your turn, if this Pokémon is on your Bench, you may switch it with your Active Pokémon.";
    case "ab_zamiana":
      return "Once during your turn, you may use this Ability. Switch your Active Pokémon with 1 of your Benched Pokémon.";
    case "ab_wycofanie":
      return v.kto === "sam" ? "If this Pokémon has no Energy attached, it has no Retreat Cost." : "Your Basic Pokémon in play have no Retreat Cost.";
    case "ab_sila":
      return `Attacks used by your Pokémon do ${v.ile} more damage to your opponent's Active Pokémon (before applying Weakness and Resistance).`;
    case "ab_wscieklosc":
      return `If this Pokémon has 2 or more damage counters on it, attacks used by this Pokémon do ${v.ile} more damage to your opponent's Active Pokémon (before applying Weakness and Resistance).`;
    case "ab_nagroda":
      return v.war === "podstawowy" ? "If your opponent's Basic Pokémon is Knocked Out by damage from an attack used by this Pokémon, take 1 more Prize card." : "When your opponent's Active Pokémon is Knocked Out, flip a coin. If heads, take 1 more Prize card. The effect of this Ability doesn't stack.";
    case "ab_klatwa":
      return `Once during your turn, you may put ${v.ile} damage counters on 1 of your opponent's Pokémon. If you use this Ability, this Pokémon is Knocked Out.`;
    case "ab_stan":
      return `Once during your turn, if this Pokémon is in the Active Spot, you may make your opponent's Active Pokémon ${v.stan}.`;
    case "ab_odwet":
      return `If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon (even if this Pokémon is Knocked Out), the Attacking Pokémon is now ${v.stan}.`;
    case "ab_przyciagnij":
      return "Once during your turn, you may use this Ability. Flip a coin. If heads, switch in 1 of your opponent's Benched Pokémon to the Active Spot.";
    case "ab_bez_item":
      return "As long as this Pokémon is in the Active Spot, your opponent can't play any Item cards from their hand.";
    case "ab_tarcza":
      return "Prevent all damage from and effects of attacks from your opponent's Pokémon done to your Benched Pokémon.";
    case "tool_nagroda":
      return "If your opponent's Pokémon is Knocked Out by damage from an attack used by the Pokémon this card is attached to, take 1 more Prize card.";
    case "item_nagroda":
      return "During this turn, if your opponent's Active Pokémon is Knocked Out by damage from an attack used by your Pokémon, take 1 more Prize card.";
    case "item_vital":
      return `Heal ${v.ile} damage from 1 of your Pokémon.`;
    case "item_laser":
      return "Your opponent's Active Pokémon is now Burned and Confused.";
    case "item_prime":
      return "Switch in 1 of your opponent's Benched Pokémon to the Active Spot. If you do, switch your Active Pokémon with 1 of your Benched Pokémon.";
    case "stadion_nagroda":
      return "When a player's Active Pokémon is Knocked Out by damage from an attack from their opponent's Pokémon, that opponent takes 1 more Prize card.";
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
    case "wiecej_gdy":
      return `Jeśli ${v.war === "pusta_reka" ? "nie masz kart na ręce" : v.war === "rywal_ex" ? "Aktywny Pokémon rywala to Pokémon ex" : "Aktywny Pokémon rywala ma już znaczniki obrażeń"}, ten atak zadaje o ${v.ile} więcej obrażeń.`;
    case "za_energie":
      return `Ten atak zadaje ${v.ile} obrażeń za każdą Energię${SYM_E[v.typ] ? ` typu ${typNazwa(v.typ)}` : ""} dołączoną do tego Pokémona.`;
    case "kolce_atak":
      return `W następnej turze rywala, jeśli ten Pokémon dostanie obrażenia od ataku (nawet gdy zostanie znokautowany), połóż ${v.ile} ${v.ile < 5 ? "znaczniki" : "znaczników"} obrażeń na atakującym Pokémonie.`;
    case "zamiana_atak":
      return "Zamień tego Pokémona z 1 Pokémonem ze swojej Ławki.";
    case "lawka":
      return `Ten atak zadaje też ${v.ile} obrażeń 1 Pokémonowi na Ławce rywala${v.cel === "zraniony" ? ", na którym są już znaczniki obrażeń" : ""}.`;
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
    case "szukaj_pokemon":
      return v.ile === 1
        ? `Wyszukaj w talii 1 kartę (${v.rodzaj}), pokaż ją i weź na rękę. Następnie przetasuj talię.`
        : `Wyszukaj w talii do ${v.ile} kart (${v.rodzaj}), pokaż je i weź na rękę. Następnie przetasuj talię.`;
    case "gust_trener":
      return "Wystaw 1 Pokémona z Ławki rywala na jego miejsce Aktywne.";
    case "zamien_aktywnego":
      return "Zamień swojego Aktywnego Pokémona z 1 Pokémonem ze swojej Ławki.";
    case "odrzuc_reke_dobierz":
      return `Odrzuć całą swoją rękę i dobierz ${v.ile} kart.`;
    case "odrzuc_energie_rywala":
      return `${v.moneta ? "Rzuć monetą. Jeśli wypadnie orzeł, o" : "O"}drzuć 1 Energię z wybranego Pokémona rywala.`;
    case "dolacz_energie_odrzuc":
      return v.ile === 1
        ? "Dołącz 1 Podstawową Energię ze stosu odrzuconych do 1 Pokémona na swojej Ławce."
        : `Dołącz do ${v.ile} Podstawowych Energii ze stosu odrzuconych do 1 Pokémona na swojej Ławce.`;
    case "obrona_trener":
      return `W następnej turze rywala wszystkie Twoje Pokémony otrzymują o ${v.ile} mniej obrażeń od ataków.`;
    case "tool_hp":
      return `Pokémon, do którego ta karta jest dołączona, ma +${v.ile} PŻ.`;
    case "tool_ucieczka":
      return `Koszt wycofania Pokémona z tą kartą jest mniejszy o ${v.ile}.`;
    case "tool_obrazenia":
      return `Ataki Pokémona z tą kartą zadają o ${v.ile} więcej obrażeń Aktywnemu Pokémonowi rywala.`;
    case "stadion_hp_stage2":
      return `Każdy Pokémon Stage 2 w grze (Twój i rywala) ma o ${v.ile} mniej PŻ.`;
    case "stadion_bez_tooli":
      return "Narzędzia Pokémon (Tools) dołączone do wszystkich Pokémonów w grze nie działają.";
    case "ab_dobierz":
      return `Raz w swojej turze możesz dobrać ${v.ile === 1 ? "1 kartę" : `${v.ile} karty`}.`;
    case "ab_szukaj":
      return `Raz w swojej turze możesz wyszukać w talii ${v.rodzaj === "Basic Pokémon" ? "Podstawowego Pokémona" : v.rodzaj === "Evolution Pokémon" ? "Pokémona ewolucyjnego" : "dowolnego Pokémona"}, pokazać go i wziąć na rękę. Potem przetasuj talię.`;
    case "ab_energia":
      return `Raz w swojej turze możesz dołączyć Podstawową Energię${SYM_E[v.typ] ? ` typu ${typNazwa(v.typ)}` : ""} ze stosu odrzuconych do 1 swojego Pokémona.`;
    case "ab_lecz":
      return `Raz w swojej turze możesz wyleczyć ${v.ile} obrażeń ${v.kogo === "aktywny" ? "ze swojego Aktywnego Pokémona" : "z 1 swojego Pokémona"}.`;
    case "ab_wskakuje":
      return "Raz w swojej turze, jeśli ten Pokémon jest na Ławce, możesz zamienić go ze swoim Aktywnym Pokémonem.";
    case "ab_zamiana":
      return "Raz w swojej turze możesz zamienić swojego Aktywnego Pokémona z 1 Pokémonem ze swojej Ławki.";
    case "ab_wycofanie":
      return v.kto === "sam" ? "Jeśli ten Pokémon nie ma dołączonej Energii, wycofuje się za darmo." : "Twoje Podstawowe Pokémony w grze wycofują się za darmo.";
    case "ab_sila":
      return `Ataki Twoich Pokémonów zadają o ${v.ile} więcej obrażeń Aktywnemu Pokémonowi rywala.`;
    case "ab_wscieklosc":
      return `Jeśli ten Pokémon ma co najmniej 2 znaczniki obrażeń, jego ataki zadają o ${v.ile} więcej obrażeń Aktywnemu Pokémonowi rywala.`;
    case "ab_nagroda":
      return v.war === "podstawowy" ? "Gdy ten Pokémon znokautuje atakiem Podstawowego Pokémona rywala, weź 1 Nagrodę więcej." : "Gdy Aktywny Pokémon rywala zostanie znokautowany, rzuć monetą. Jeśli wypadnie orzeł, weź 1 Nagrodę więcej. Dwie takie zdolności się nie sumują.";
    case "ab_klatwa":
      return `Raz w swojej turze możesz położyć ${v.ile} ${v.ile < 5 ? "znaczniki" : "znaczników"} obrażeń na 1 Pokémonie rywala. Jeśli to zrobisz, ten Pokémon zostaje znokautowany.`;
    case "ab_stan":
      return `Raz w swojej turze, jeśli ten Pokémon jest Aktywny, możesz sprawić, że Aktywny Pokémon rywala jest ${STAN_PL[v.stan] || v.stan}.`;
    case "ab_odwet":
      return `Gdy ten Pokémon jest Aktywny i dostanie obrażenia od ataku rywala (nawet gdy zostanie znokautowany), atakujący Pokémon jest teraz ${STAN_PL[v.stan] || v.stan}.`;
    case "ab_przyciagnij":
      return "Raz w swojej turze możesz rzucić monetą. Jeśli wypadnie orzeł, wystaw 1 Pokémona z Ławki rywala na jego miejsce Aktywne.";
    case "ab_bez_item":
      return "Dopóki ten Pokémon jest Aktywny, rywal nie może zagrywać z ręki kart Item.";
    case "ab_tarcza":
      return "Ataki rywala nie zadają obrażeń Twoim Pokémonom na Ławce i nie działają na nie ich efekty.";
    case "tool_nagroda":
      return "Gdy Pokémon z tą kartą znokautuje atakiem Pokémona rywala, weź 1 Nagrodę więcej.";
    case "item_nagroda":
      return "Jeśli w tej turze Twój Pokémon znokautuje atakiem Aktywnego Pokémona rywala, weź 1 Nagrodę więcej.";
    case "item_vital":
      return `Wylecz ${v.ile} obrażeń z 1 swojego Pokémona.`;
    case "item_laser":
      return "Aktywny Pokémon rywala jest teraz poparzony i zdezorientowany.";
    case "item_prime":
      return "Wystaw 1 Pokémona z Ławki rywala na jego miejsce Aktywne. Potem zamień swojego Aktywnego Pokémona z 1 Pokémonem ze swojej Ławki.";
    case "stadion_nagroda":
      return "Kto znokautuje atakiem Aktywnego Pokémona rywala, bierze 1 Nagrodę więcej. Działa na obu graczy.";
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
  if (spec.id === "wiecej_gdy") return ((v.ile || 0) / 10) * m.za10 * (m[v.war] || 1);
  if (spec.id === "za_energie") return ((v.ile || 0) / 10) * m.za10 * (SYM_E[v.typ] ? m.typ : 1);
  if (spec.id === "lawka") return ((v.ile || 0) / 10) * (m.za10 || 0.7) * (v.cel === "zraniony" ? (m.zraniony || 0.6) : 1);
  if (spec.id === "monety_x") return ((v.rzuty || 2) * (v.za || 20) * 0.5 / 10) * (m.za10sr || 0.45);
  if (spec.id === "odrzuc_energie_rywala") return (m.stale || 3.5) * (v.moneta ? (m.moneta || 0.55) : 1);
  if (spec.id === "ab_energia") return m.stale * (SYM_E[v.typ] ? m.typ : 1);
  if (spec.id === "ab_lecz") return (v.ile / 10) * m.za10 * (m[v.kogo] || 1);
  if (spec.id === "ab_wycofanie" || spec.id === "ab_nagroda" || spec.id === "ab_stan" || spec.id === "ab_odwet") return m[v.kto || v.war || v.stan] || 0;
  if (m.za10 !== undefined) return ((v.ile || 0) / 10) * m.za10;
  if (m.za1 !== undefined) return (v.ile || 0) * m.za1;
  if (m.stale !== undefined) return m.stale;
  return 0;
}

/* Siła działania ułożonego z klocków: przybliżenie w tej samej skali co klocki z katalogu. */
export function mocV2(v) {
  if (v && v.rodzaj === "stala") return Math.round(v.effects.reduce((s, x) => { const T = x.kogo === "team", m = { p_dmg: x.n / 10 * (T ? 1.6 : 1), p_tarcza: x.n / 10 * (T ? 2 : 1), p_hp: x.n / 10 * (T ? 1.4 : 0.5), p_leczy: x.n / 10 * (T ? 1.6 : 0.8), p_wycof: T ? 2.5 : 0.8, p_kolce: x.n * 1.2, p_stan: { Paralyzed: 5, Confused: 2.5, Asleep: 2.5 }[x.stan] || 1.5, p_lawka: 2.5, p_zakaz: { play_item: 4.5, play_item_tool: 5.5 }[x.co] || 1.5 }[x.action] || 0; return s + m * (v.condition ? 0.7 : 1) * (x.condition ? 0.7 : 1); }, 0) * 10) / 10;
  let s = 0; const cz = g => (!g ? 1 : g.var === "heads" ? 0.5 : 0.7);
  for (const x of (v && v.effects) || []) { const n = typeof x.n === "number" ? x.n : 2, swoj = ["this_pokemon", "own_active"].includes(x.target); let m = 0;
    switch (x.action) { case "damage": m = swoj ? -n / 10 * 0.4 : x.target === "opp_active" ? n / 10 * 0.67 : n / 10 * 0.7 * (x.count || 1); if (x.scale) m *= x.op === "x" ? 1.2 : 2; break; case "counters": m = n * 0.7 * (x.target === "all_pokemon" ? 3 : 1); break; case "status": m = { Paralyzed: 3, Confused: 2, Asleep: 1.8, Burned: 1.5, Poisoned: 1.2 }[x.cond] || 1.5; if (swoj) m = -m; break;
      case "heal": m = n / 10 * 0.35 * (x.target === "all_pokemon" ? 3 : 1); break; case "draw": m = (x.target === "opp_player" ? -1 : 1) * n * 1.1 * (x.scale ? 2 : 1); break; case "draw_until": m = Math.max(1, n - 2) * 0.9; break; case "search_deck": m = n * 1.6; break; case "move_cards": m = n * 1.2; break; case "shuffle_into_deck": m = -0.5; break;
      case "discard": m = swoj || x.target === "own_player" ? -1.2 * (x.what === "energy" ? n : 1.5) : 2.2 * (x.what === "energy" ? n : 2); break; case "switch": m = 0.6; break; case "gust": m = 3; break; case "lock": m = swoj ? -2 : x.what === "retreat" ? 1.2 : 3; break; case "attack_fails": m = -2; break; case "reduce_damage": m = n / 10 * 0.8; break; case "prevent_damage": m = 5; break; }
    s += m * cz(v.condition) * cz(x.condition); }
  return Math.round(s * 10) / 10;
}

/* zdolność raz na turę nic nie kosztuje, a Trenera zagrywa się obok ataku, więc te same klocki są tam warte więcej */
export const krotnosc = (v, kd) => (v.rodzaj === "stala" || kd === "attack" ? 1 : kd === "ability" ? 1.6 : 1.45);

export function calcPower(card, catalog) {
  const map = byId(catalog);
  const typ = card.typ || "pokemon";
  let budzet = 10;
  if (typ === "pokemon") {
    budzet = card.etap === "Stage 2" ? 18 : card.etap === "Stage 1" ? 14 : 10;
    if (card.odmiana === "mega") budzet += 11;
    else if (card.odmiana === "ex" || card.odmiana === "tera") budzet += 6;
  } else {
    budzet = card.ace ? 10 : typ === "supporter" ? 8 : 6;
  }
  let pts = 0;
  if (typ === "pokemon") {
    const hp = Number(card.hp) || 70;
    pts += Math.max(0, (hp - 60) / 20);
    for (const ab of (card.ab || [])) {
      for (const b of (ab.klocki || [])) pts += blockPower(map.get(b.id), b);
      if (ab.v2) pts += mocV2(ab.v2) * krotnosc(ab.v2, "ability");
    }
    for (const at of (card.at || [])) {
      const dmg = parseInt(at.d, 10) || 0;
      const costN = Math.max(1, (at.cost || []).length);
      const expected = costN * 30;
      pts += Math.max(0, (dmg - expected) / 15) + Math.min(dmg, expected) / 30;
      for (const b of (at.klocki || [])) pts += blockPower(map.get(b.id), b);
      if (at.v2) pts += mocV2(at.v2);
    }
    if (card.odmiana === "tera") pts += 1;   // ochrona na Ławce
    if (card.r) pts += 0.5;
    if (card.rc === 0) pts += 0.8;
    else if (card.rc >= 3) pts -= 0.5;
  } else {
    for (const b of (card.klocki || [])) pts += blockPower(map.get(b.id), b);
    if (card.v2) pts += mocV2(card.v2) * krotnosc(card.v2, "trainer");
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

// Nazwy typów Energii w interfejsie PL (jak TYPE_PL w 00-env.js); w EN zostają angielskie klucze.
export const TYP_PL = { Grass: "Trawiasty", Fire: "Ognisty", Water: "Wodny", Lightning: "Elektryczny", Psychic: "Psychiczny", Fighting: "Walczący", Darkness: "Mroczny", Metal: "Metalowy", Dragon: "Smoczy", Colorless: "Bezbarwny" };
export const typNazwa = (ty, en) => (en ? ty : (TYP_PL[ty] || ty));

export function fanCardHash(card) {
  const clean = { ...(card || {}) };
  delete clean.k; delete clean.ver; delete clean.moc; delete clean.autor; delete clean.updated; delete clean.cardImgDataUrl;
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
