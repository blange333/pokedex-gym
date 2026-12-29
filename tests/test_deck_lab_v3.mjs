// test_deck_lab_v3.mjs — unit tests for src/js/12d-deck-lab-v3.js in Node vm (0 deps).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_12B = fs.readFileSync(path.join(ROOT, "src/js/12b-deck-lab-credibility.js"), "utf8");
const SRC_12D = fs.readFileSync(path.join(ROOT, "src/js/12d-deck-lab-v3.js"), "utf8");

let passed = 0;
let assertions = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}
function eq(a, b, msg) {
  assertions++;
  assert.equal(a, b, msg);
}
function ok(v, msg) {
  assertions++;
  assert.ok(v, msg);
}

function makeSandbox(opts = {}) {
  const byKey = opts.BYKEY || {};
  const sandbox = {
    console, Math, Number, String, Array, Object, RegExp, Map, Set, Date, JSON, Boolean,
    Uint8Array, Promise, isNaN, isFinite, parseInt, parseFloat,
    PAGES: false,
    FILE_MODE: false,
    BYKEY: byKey,
    META_DATA: opts.META_DATA || { decks: [], use: {} },
    TDECKS: opts.TDECKS || [],
    LAB: opts.LAB || { eff: { todo: {}, czesciowo: {} }, locks: {}, onlyOk: true, softLockTodo: true, star: null },
    cardToFlow: opts.cardToFlow || (() => ({ ok: true, status: "full" })),
    labSense: opts.labSense || (() => new Map()),
    labMarkOk: () => true,
    esc: (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])),
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(SRC_12B, ctx, { filename: "12b-deck-lab-credibility.js" });
  vm.runInContext(SRC_12D, ctx, { filename: "12d-deck-lab-v3.js" });
  return ctx;
}

/* ==================== 1. Testy syntetyczne (mock) ==================== */
const MOCK_CARDS = {
  "p-dreepy":   { k: "p-dreepy",   n: "Dreepy",   c: "P", stage: "Basic",   hp: 70,  t: ["Dragon"], _dmg: 10 },
  "p-drakloak": { k: "p-drakloak", n: "Drakloak", c: "P", stage: "Stage 1", hp: 90,  t: ["Dragon"], ev: "Dreepy", _dmg: 70 },
  "p-pult":     { k: "p-pult",     n: "Dragapult ex", c: "P", stage: "Stage 2", hp: 320, ex: true, t: ["Dragon"], ev: "Drakloak", _dmg: 200 },
  "p-munk":     { k: "p-munk",     n: "Munkidori", c: "P", stage: "Basic", hp: 110, t: ["Psychic"], _dmg: 60 },
  "p-fez":      { k: "p-fez",      n: "Fezandipiti ex", c: "P", stage: "Basic", hp: 210, ex: true, t: ["Darkness"], _dmg: 100 },
  "p-latias":   { k: "p-latias",   n: "Latias ex", c: "P", stage: "Basic", hp: 210, ex: true, t: ["Psychic"], _dmg: 200 },
  "t-boss":     { k: "t-boss",     n: "Boss's Orders", c: "T", sub: "Supporter", e: "Switch in 1 of your opponent's Benched Pokémon." },
  "t-lillie":   { k: "t-lillie",   n: "Lillie's Determination", c: "T", sub: "Supporter", e: "Shuffle your hand into your deck and draw 6." },
  "t-judge":    { k: "t-judge",    n: "Judge", c: "T", sub: "Supporter", e: "Each player shuffles and draws 4." },
  "t-dawn":     { k: "t-dawn",     n: "Dawn", c: "T", sub: "Supporter", e: "Search for Basic, Stage 1, Stage 2." },
  "t-hilda":    { k: "t-hilda",    n: "Hilda", c: "T", sub: "Supporter", e: "Search for Evo and Energy." },
  "t-crispin":  { k: "t-crispin",  n: "Crispin", c: "T", sub: "Supporter", e: "Search for 2 Basic Energy of different types." },
  "t-blackbelt":{ k: "t-blackbelt",n: "Black Belt's Training", c: "T", sub: "Supporter", e: "+40 dmg vs ex." },
  "t-poffin":   { k: "t-poffin",   n: "Buddy-Buddy Poffin", c: "T", sub: "Item", e: "Search your deck for up to 2 Basic Pokémon with 70 HP or less.", _roles: ["searchP"] },
  "t-pad":      { k: "t-pad",      n: "Poké Pad", c: "T", sub: "Item", e: "Search your deck for a Pokémon without Rule Box.", _roles: ["searchP"] },
  "t-uball":    { k: "t-uball",    n: "Ultra Ball", c: "T", sub: "Item", e: "Search your deck for a Pokémon.", _roles: ["searchP"] },
  "t-candy":    { k: "t-candy",    n: "Rare Candy", c: "T", sub: "Item", e: "Skip Stage 1." },
  "t-stretch":  { k: "t-stretch",  n: "Night Stretcher", c: "T", sub: "Item", e: "Recover 1 Pokémon or Basic Energy." },
  "t-gear":     { k: "t-gear",     n: "Pokégear 3.0", c: "T", sub: "Item", e: "Look at top 7 for a Supporter." },
  "t-switch":   { k: "t-switch",   n: "Switch", c: "T", sub: "Item", e: "Switch Active." },
  "t-stamp":    { k: "t-stamp",    n: "Unfair Stamp", c: "T", sub: "Item", ace: true, e: "Disrupt hand." },
  "t-pcatch":   { k: "t-pcatch",   n: "Prime Catcher", c: "T", sub: "Item", ace: true, e: "Gust and switch." },
  "t-redcard":  { k: "t-redcard",  n: "Special Red Card", c: "T", sub: "Item", e: "Shuffle opp hand to 3." },
  "t-eswitch":  { k: "t-eswitch",  n: "Energy Switch", c: "T", sub: "Item", e: "Move Basic Energy." },
  "t-eret":     { k: "t-eret",     n: "Energy Retrieval", c: "T", sub: "Item", e: "Recover 2 Basic Energy." },
  "t-balloon":  { k: "t-balloon",  n: "Air Balloon", c: "T", sub: "Tool", e: "Retreat cost -2." },
  "t-belt":     { k: "t-belt",     n: "Maximum Belt", c: "T", sub: "Tool", ace: true, e: "+50 dmg vs ex." },
  "t-bangle":   { k: "t-bangle",   n: "Brave Bangle", c: "T", sub: "Tool", e: "+30 dmg non-ex." },
  "t-cape":     { k: "t-cape",     n: "Hero's Cape", c: "T", sub: "Tool", ace: true, e: "+100 HP." },
  "t-cage":     { k: "t-cage",     n: "Battle Cage", c: "T", sub: "Stadium", e: "Prevent bench damage counters." },
  "t-gmount":   { k: "t-gmount",   n: "Gravity Mountain", c: "T", sub: "Stadium", e: "Stage 2 get -30 HP." },
  "t-todo":     { k: "t-todo",     n: "Energy Search Pro", c: "T", sub: "Item", ace: true, e: "Search Basic Energies." },
  "t-weird":    { k: "t-weird",    n: "Obscure Tech", c: "T", sub: "Item", e: "Draw 1 card." },
  "e-psy":      { k: "e-psy",      n: "Basic Psychic Energy", c: "E", basicE: true, _etype: "Psychic" },
  "e-fire":     { k: "e-fire",     n: "Basic Fire Energy", c: "E", basicE: true, _etype: "Fire" },
  "e-dark":     { k: "e-dark",     n: "Basic Darkness Energy", c: "E", basicE: true, _etype: "Darkness" },
  "t-fill-1":   { k: "t-fill-1",   n: "Filler Item 1", c: "T", sub: "Item", e: "Heal 10." },
  "t-fill-2":   { k: "t-fill-2",   n: "Filler Item 2", c: "T", sub: "Item", e: "Heal 10." },
  "t-fill-3":   { k: "t-fill-3",   n: "Filler Item 3", c: "T", sub: "Item", e: "Heal 10." },
  "t-fill-4":   { k: "t-fill-4",   n: "Filler Item 4", c: "T", sub: "Item", e: "Heal 10." },
  "t-fill-5":   { k: "t-fill-5",   n: "Filler Item 5", c: "T", sub: "Item", e: "Heal 10." },
  "t-fill-6":   { k: "t-fill-6",   n: "Filler Item 6", c: "T", sub: "Item", e: "Heal 10." },
  "t-fill-7":   { k: "t-fill-7",   n: "Filler Item 7", c: "T", sub: "Item", e: "Heal 10." },
  "t-fill-8":   { k: "t-fill-8",   n: "Filler Item 8", c: "T", sub: "Item", e: "Heal 10." },
};

const MOCK_META = {
  decks: [
    {
      id: "dragapult-1",
      name: "Dragapult A",
      lists: 200,
      list: [
        [4, "Dreepy"], [4, "Drakloak"], [3, "Dragapult ex"], [2, "Munkidori"],
        [1, "Fezandipiti ex"], [4, "Boss's Orders"], [4, "Lillie's Determination"],
        [4, "Ultra Ball"], [4, "Buddy-Buddy Poffin"], [3, "Night Stretcher"],
        [1, "Unfair Stamp"], [6, "Psychic Energy"], [4, "Fire Energy"], [2, "Darkness Energy"],
      ],
    },
    {
      id: "dragapult-2",
      name: "Dragapult B",
      lists: 120,
      list: [
        [4, "Dreepy"], [4, "Drakloak"], [3, "Dragapult ex"], [1, "Munkidori"],
        [4, "Boss's Orders"], [4, "Ultra Ball"], [4, "Poké Pad"],
        [4, "Lillie's Determination"], [3, "Rare Candy"], [2, "Judge"],
        [6, "Psychic Energy"], [4, "Fire Energy"], [1, "Darkness Energy"],
      ],
    },
    {
      id: "other-1",
      name: "Other Archetype",
      lists: 50,
      list: [[4, "Filler Item 1"], [4, "Switch"], [4, "Judge"]],
    },
  ],
  use: {
    "Boss's Orders": [3, 3],
    "Ultra Ball": [2, 4],
    "Munkidori": [2, 2],
  },
};

const MOCK_BASE_60 = {
  "p-dreepy": 4,
  "p-drakloak": 4,
  "p-pult": 3,
  "t-lillie": 4,
  "t-uball": 4,
  "t-fill-1": 4,
  "t-fill-2": 4,
  "t-fill-3": 4,
  "t-fill-4": 4,
  "t-fill-5": 4,
  "t-fill-6": 4,
  "t-fill-7": 4,
  "t-fill-8": 2,
  "e-psy": 6,
  "e-fire": 4,
  "t-boss": 1,
}; // total = 60, legal (<=4 copies per card name)

const ctx = makeSandbox({
  BYKEY: MOCK_CARDS,
  META_DATA: MOCK_META,
  TDECKS: [MOCK_META.decks[0]], // celowo duplikuje dragapult-1, sprawdzamy deduplikację
  LAB: {
    eff: { todo: { "Energy Search Pro": 1 }, czesciowo: { "Dummy Partial": 1 } },
    locks: {},
    onlyOk: true,
    softLockTodo: true,
    star: "p-pult",
  },
});

const V3 = ctx.LABV3;

check("TECH_PACKAGES exposes exactly 16 atomic packages", () => {
  ok(V3 && Array.isArray(V3.TECH_PACKAGES), "window.LABV3.TECH_PACKAGES must be an array");
  eq(V3.TECH_PACKAGES.length, 16, `expected 16 packages, got ${V3.TECH_PACKAGES.length}`);
  const ids = new Set(V3.TECH_PACKAGES.map((p) => p.id));
  eq(ids.size, 16, "all 16 package ids must be unique");
});

check("metaPrior deduplicates TDECKS + META_DATA.decks and finds archetype co-occurrence", () => {
  const pr = V3.metaPrior(MOCK_BASE_60);
  eq(pr.corpusSize, 3, `expected 3 deduplicated tournament decks, got ${pr.corpusSize}`);
  eq(pr.archetypeCount, 2, `expected 2 similar Dragapult decks, got ${pr.archetypeCount}`);
  const boss = pr.scoreOf("t-boss");
  eq(boss.rate, 1, `Boss's Orders should be in 100% of similar decks, got ${boss.rate}`);
  const munki = pr.scoreOf("p-munk");
  eq(munki.rate, 1, `Munkidori should be in 100% of similar decks, got ${munki.rate}`);
  const weird = pr.scoreOf("t-weird");
  eq(weird.rate, 0, "Obscure Tech should have 0% rate");
});

check("diagnoseDeck detects HP threshold gap (200 vs 210), low gust, low switch & hand bricks", () => {
  const d = V3.diagnoseDeck(MOCK_BASE_60);
  eq(d.bestDmg, 200, "Dragapult ex bestDmg should be 200");
  const t210 = d.thresholds.find((t) => t.hp === 210);
  ok(t210 && t210.status === "near" && t210.gap === 10, `expected 210 HP near-miss of 10 dmg, got ${JSON.stringify(t210)}`);
  ok(d.targetGroups.includes("progi_hp"), "targetGroups must include progi_hp");
  ok(d.targetGroups.includes("gust"), "targetGroups must include gust (only 1 Boss's Orders)");
  ok(d.targetGroups.includes("ochrona"), "targetGroups must include ochrona (0 switches/protection)");
  ok(d.hand.noBasicPct >= 0 && d.hand.noBasicPct <= 100, "noBasicPct out of range");
  ok(d.hand.noSupPct >= 0 && d.hand.noSupPct <= 100, "noSupPct out of range");
  ok(d.hand.noEnePct >= 0 && d.hand.noEnePct <= 100, "noEnePct out of range");
  ok(d.hand.playablePct >= 0 && d.hand.playablePct <= 100, "playablePct out of range");
  ok(d.cred.pct === 100 && d.cred.grade === "high", `expected 100% credibility, got ${d.cred.pct}`);
});

check("packageMutants generates legal 60-card decks respecting locks & ACE SPEC", () => {
  const locks = { "p-dreepy": true, "p-drakloak": true, "p-pult": true };
  const muts = V3.packageMutants(MOCK_BASE_60, locks, 8, { preferGroups: ["progi_hp", "gust", "ochrona"] });
  ok(muts.length >= 4, `expected at least 4 package mutants, got ${muts.length}`);
  for (const m of muts) {
    const tot = Object.values(m.keys).reduce((a, b) => a + b, 0);
    eq(tot, 60, `mutant ${m.pkg} must have 60 cards, got ${tot}`);
    for (const [lk, on] of Object.entries(locks)) {
      if (on) eq(m.keys[lk] || 0, MOCK_BASE_60[lk] || 0, `locked card ${lk} changed in ${m.pkg}`);
    }
    let ace = 0;
    const byN = {};
    for (const [k, q] of Object.entries(m.keys)) {
      const c = MOCK_CARDS[k];
      ok(c, `unknown card key ${k}`);
      if (c.ace) ace += q;
      if (!c.basicE) {
        byN[c.n] = (byN[c.n] || 0) + q;
        ok(byN[c.n] <= 4, `exceeded 4 copies of ${c.n} in ${m.pkg}`);
      }
    }
    ok(ace <= 1, `ACE SPEC limit exceeded in ${m.pkg}: ${ace}`);
    ok(m.pkg && m.pkgName && m.group, "mutant must include pkg metadata");
  }
});

check("softLockTodo protects LAB.eff.todo cards without mutating input locks", () => {
  const deckWithTodo = Object.assign({}, MOCK_BASE_60, { "t-todo": 1, "t-fill-8": 1 });
  const origLocks = { "p-pult": true };
  const sl = V3.softLockTodo(deckWithTodo, origLocks);
  eq(origLocks["t-todo"], undefined, "softLockTodo must not mutate caller locks");
  eq(sl.locks["t-todo"], true, "t-todo must be soft-locked");
  eq(sl.locks["p-pult"], true, "existing lock must be preserved");
  eq(sl.protectedCopies, 1, `expected 1 protected copy, got ${sl.protectedCopies}`);
  ok(sl.message.includes("Energy Search Pro"), `expected card name in message: ${sl.message}`);

  const muts = V3.packageMutants(deckWithTodo, sl.locks, 8);
  for (const m of muts) {
    eq(m.keys["t-todo"] || 0, 1, `soft-locked todo card was removed by package ${m.pkg}`);
  }
});

check("explainSwap classifies potwierdzona, eksperyment and ostroznie accurately", () => {
  // 1) potwierdzona: -1 Filler Item 8 +1 Boss's Orders (100% w podobnych taliach)
  const candMeta = Object.assign({}, MOCK_BASE_60, { "t-fill-8": 1, "t-boss": 2 });
  const exOk = V3.explainSwap(MOCK_BASE_60, candMeta, { D: 0.04, se: 0.01, softLocked: true });
  eq(exOk.tag, "potwierdzona", `expected potwierdzona, got ${exOk.tag}`);
  ok(exOk.label.includes("Potwierdzona"), `unexpected label: ${exOk.label}`);
  ok(exOk.text.includes("100% podobnych talii"), `unexpected text: ${exOk.text}`);

  // 2) eksperyment: -1 Filler Item 8 +1 Obscure Tech (0% w turniejach)
  const candExp = Object.assign({}, MOCK_BASE_60, { "t-fill-8": 1, "t-weird": 1 });
  const exExp = V3.explainSwap(MOCK_BASE_60, candExp, { D: 0.03, se: 0.01 });
  eq(exExp.tag, "eksperyment", `expected eksperyment, got ${exExp.tag}`);
  ok(exExp.label.includes("Eksperyment bota"), `unexpected label: ${exExp.label}`);
  ok(exExp.text.includes("0%"), `unexpected text: ${exExp.text}`);

  // 3) ostroznie: usuwa Energy Search Pro (todo) i dodaje Boss's Orders (full)
  const baseTodo = Object.assign({}, MOCK_BASE_60, { "t-fill-8": 1, "t-todo": 1 });
  const candDropTodo = Object.assign({}, MOCK_BASE_60, { "t-fill-8": 1, "t-boss": 2 });
  const exWarn = V3.explainSwap(baseTodo, candDropTodo, { D: 0.05, se: 0.01 });
  eq(exWarn.tag, "ostroznie", `expected ostroznie, got ${exWarn.tag}`);
  ok(exWarn.label.includes("Ostrożnie"), `unexpected label: ${exWarn.label}`);
  ok(exWarn.text.includes("Energy Search Pro"), `unexpected text: ${exWarn.text}`);
});

/* ==================== 2. Test integracyjny na prawdziwych danych repo ==================== */
const realCardsData = JSON.parse(fs.readFileSync(path.join(ROOT, "data/cards.json"), "utf8")).cards;
const realEff = JSON.parse(fs.readFileSync(path.join(ROOT, "data/lab-efekty.json"), "utf8"));
const realMeta = JSON.parse(fs.readFileSync(path.join(ROOT, "data/meta.json"), "utf8"));
const realT36 = JSON.parse(fs.readFileSync(path.join(ROOT, "data/talie-36-limitless.json"), "utf8")).decks;

const realByKey = {};
for (const c of realCardsData) realByKey[c.k] = c;

const realCtx = makeSandbox({
  BYKEY: realByKey,
  META_DATA: realMeta,
  TDECKS: realMeta.decks.slice(0, 10),
  LAB: { eff: realEff, locks: {}, onlyOk: true, softLockTodo: true, star: null },
});
realCtx.LABV3.setT36(realT36);

check("All 16 TECH_PACKAGES resolve in real data/cards.json with zero TODO cards", () => {
  const names = new Set(realCardsData.map((c) => c.n));
  const todo = realEff.todo || {};
  for (const pkg of realCtx.LABV3.TECH_PACKAGES) {
    for (const sp of pkg.cards) {
      ok(names.has(sp.name), `Package ${pkg.id} references missing card: ${sp.name}`);
      ok(!todo[sp.name], `Package ${pkg.id} references TODO card: ${sp.name}`);
    }
  }
});

check("Real Limitless Dragapult deck produces legal 60-card package mutants & full meta prior", () => {
  const byName = new Map();
  for (const c of realCardsData) {
    const cur = byName.get(c.n);
    if (!cur || ((c.e || "").length > (cur.e || "").length)) byName.set(c.n, c);
  }
  const deckKeys = {};
  for (const [q, rawName] of realT36[0].list) {
    const nm = rawName.replace(/^(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy$/, "Basic $1 Energy");
    const c = byName.get(nm);
    ok(c, `Missing real card for Dragapult deck: ${rawName}`);
    deckKeys[c.k] = (deckKeys[c.k] || 0) + q;
  }
  const tot0 = Object.values(deckKeys).reduce((a, b) => a + b, 0);
  eq(tot0, 60, `Real Dragapult deck should have 60 cards, got ${tot0}`);

  const pr = realCtx.LABV3.metaPrior(deckKeys);
  ok(pr.corpusSize >= 36, `Expected corpusSize >= 36, got ${pr.corpusSize}`);
  ok(pr.hasMeta36, "Expected hasMeta36 === true");

  const diag = realCtx.LABV3.diagnoseDeck(deckKeys);
  ok(diag.cred.pct >= 0 && diag.cred.pct <= 100, "Invalid real cred pct");
  ok(diag.thresholds.length === 3, "Expected 3 HP thresholds (210/280/320)");

  const muts = realCtx.LABV3.packageMutants(deckKeys, {}, 10, { preferGroups: diag.targetGroups });
  ok(muts.length >= 5, `Expected >=5 real package mutants, got ${muts.length}`);
  for (const m of muts) {
    const tot = Object.values(m.keys).reduce((a, b) => a + b, 0);
    eq(tot, 60, `Real mutant ${m.pkg} must have 60 cards, got ${tot}`);
    let ace = 0;
    const cnt = {};
    for (const [k, q] of Object.entries(m.keys)) {
      const c = realByKey[k];
      if (c.ace) ace += q;
      if (!c.basicE) {
        cnt[c.n] = (cnt[c.n] || 0) + q;
        ok(cnt[c.n] <= 4, `Exceeded 4 copies of ${c.n} in real mutant ${m.pkg}`);
      }
    }
    ok(ace <= 1, `Real mutant ${m.pkg} has ${ace} ACE SPEC cards`);
  }
});

console.log(`test_deck_lab_v3: OK (${passed} checks, ${assertions} assertions)`);
