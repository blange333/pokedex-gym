// test_deck_lab_v3.mjs — zero-hardcoding & rotation-resilience tests for src/js/12d-deck-lab-v3.js (Node vm, 0 deps).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_12B = fs.readFileSync(path.join(ROOT, "src/js/12b-deck-lab-credibility.js"), "utf8");
const SRC_12D = fs.readFileSync(path.join(ROOT, "src/js/12d-deck-lab-v3.js"), "utf8");
const SRC_12 = fs.readFileSync(path.join(ROOT, "src/js/12-deck-lab.js"), "utf8");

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
  const cards = opts.CARDS || Object.values(byKey);
  const sandbox = {
    console, Math, Number, String, Array, Object, RegExp, Map, Set, Date, JSON, Boolean,
    Uint8Array, Promise, isNaN, isFinite, parseInt, parseFloat,
    PAGES: false,
    FILE_MODE: false,
    BYKEY: byKey,
    CARDS: cards,
    META_DATA: opts.META_DATA || { decks: [], use: {} },
    TDECKS: opts.TDECKS || [],
    LAB: opts.LAB || { eff: { todo: {}, czesciowo: {} }, locks: {}, onlyOk: true, softLockTodo: true, star: null, noMarks: new Set() },
    cardToFlow: opts.cardToFlow || (() => ({ ok: true, status: "full" })),
    labSense: opts.labSense || (() => new Map()),
    labMarkOk: opts.labMarkOk || (() => true),
    esc: (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])),
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(SRC_12B, ctx, { filename: "12b-deck-lab-credibility.js" });
  vm.runInContext(SRC_12D, ctx, { filename: "12d-deck-lab-v3.js" });
  return ctx;
}

/* ==================== 0. Zero-Hardcoding static check ==================== */
check("Zero hardcoded card names or static HP/package tables in 12d-deck-lab-v3.js", () => {
  const forbidden = [
    "TECH_PACKAGES",
    "META_HP_TARGETS",
    "210, 280, 320",
    "Munkidori",
    "Fezandipiti",
    "Poké Pad",
    "Poke Pad",
    "Dragapult",
    "Charizard",
    "Iono",
    "Boss's Orders",
    "Buddy-Buddy Poffin",
    "Ultra Ball",
    "Rare Candy",
    "Night Stretcher",
    "Prime Catcher",
    "Maximum Belt",
    "Brave Bangle",
    "Air Balloon",
    "Battle Cage",
    "Hero's Cape",
    "Gravity Mountain",
    "Shaymin",
    "Klefki",
    "Psyduck",
    "Latias",
    "Mist Energy",
    "Crispin",
    "Judge",
    "Unfair Stamp",
    "Special Red Card",
    "Dawn",
    "Hilda",
    "Lillie's Determination",
    "Adrena-Brain",
  ];
  for (const term of forbidden) {
    eq(SRC_12D.includes(term), false, `Found forbidden hardcoded token in 12d-deck-lab-v3.js: ${term}`);
  }
});

check("12-deck-lab.js labSense uses generic ability energy rule (no Munkidori hardcode)", () => {
  eq(SRC_12.includes('names.has("Munkidori")'), false, "12-deck-lab.js still has hardcoded Munkidori check");
  const startIdx = SRC_12.indexOf("const LAB_TY=");
  const endIdx = SRC_12.indexOf("/* legalność wersji talii:");
  ok(startIdx >= 0 && endIdx > startIdx, "Failed to extract labSense block from 12-deck-lab.js");
  const labSenseBlock = SRC_12.slice(startIdx, endIdx);

  const testCards = {
    "p-sprite": {
      k: "p-sprite", n: "Shadow Sprite", c: "P", stage: "Basic", hp: 100, t: ["Psychic"],
      ab: [{ n: "Void Pulse", e: "Once during your turn, if this Pokémon has any {D} Energy attached, you may move up to 3 damage counters." }],
      _atks: [{ need: { Psychic: 1 } }],
    },
    "e-dark": { k: "e-dark", n: "Basic Darkness Energy", c: "E", basicE: true, _etype: "Darkness" },
    "e-metal": { k: "e-metal", n: "Basic Metal Energy", c: "E", basicE: true, _etype: "Metal" },
  };
  const sCtx = vm.createContext({ BYKEY: testCards, lineOf: (c) => [c.n], Set, Map, Object, Array, String, RegExp });
  vm.runInContext(labSenseBlock, sCtx);
  const bad = sCtx.labSense({ "p-sprite": 1, "e-dark": 2, "e-metal": 1 });
  eq(bad.has("e-dark"), false, "Basic Darkness Energy must be allowed when Shadow Sprite ability references {D}");
  eq(bad.has("e-metal"), true, "Basic Metal Energy should still be flagged as unused");
});

/* ==================== 1. Testy syntetyczne (podstawowe API v3) ==================== */
const MOCK_CARDS = {
  "p-a1":       { k: "p-a1",       n: "Alpha Seed",    c: "P", stage: "Basic",   hp: 70,  t: ["Dragon"], _dmg: 10 },
  "p-a2":       { k: "p-a2",       n: "Alpha Mid",     c: "P", stage: "Stage 1", hp: 90,  t: ["Dragon"], ev: "Alpha Seed", _dmg: 70 },
  "p-a3":       { k: "p-a3",       n: "Alpha Drake ex",c: "P", stage: "Stage 2", hp: 320, ex: true, t: ["Dragon"], ev: "Alpha Mid", _dmg: 200 },
  "p-sup":      { k: "p-sup",      n: "Hex Sprite",    c: "P", stage: "Basic",   hp: 110, t: ["Psychic"], _dmg: 60,
                  ab: [{ n: "Hex", e: "Once during your turn, if this Pokémon has any {D} Energy attached, you may move up to 3 damage counters from 1 of your Pokémon to 1 of your opponent's Pokémon." }] },
  "p-opp":      { k: "p-opp",      n: "Omega Beast ex",c: "P", stage: "Basic",   hp: 210, ex: true, t: ["Darkness"], _dmg: 150 },
  "t-gust":     { k: "t-gust",     n: "Call Signal",   c: "T", sub: "Supporter", e: "Switch in 1 of your opponent's Benched Pokémon to the Active Spot." },
  "t-draw":     { k: "t-draw",     n: "Fresh Hand",    c: "T", sub: "Supporter", e: "Shuffle your hand into your deck and draw 6 cards." },
  "t-disrupt":  { k: "t-disrupt",  n: "Mind Reset",    c: "T", sub: "Supporter", e: "Each player shuffles their hand into their deck and draws 4 cards." },
  "t-search":   { k: "t-search",   n: "Sphere Finder", c: "T", sub: "Item",      e: "Search your deck for a Pokémon.", _roles: ["searchP"] },
  "t-skip":     { k: "t-skip",     n: "Evo Catalyst",  c: "T", sub: "Item",      e: "Put a Stage 2 card onto your Basic Pokémon, skipping the Stage 1." },
  "t-recover":  { k: "t-recover",  n: "Echo Vial",     c: "T", sub: "Item",      e: "Put a Pokémon or Basic Energy card from your discard pile into your hand." },
  "t-switch":   { k: "t-switch",   n: "Quick Step",    c: "T", sub: "Item",      e: "Switch your Active Pokémon with 1 of your Benched Pokémon." },
  "t-boost":    { k: "t-boost",    n: "Power Charm",   c: "T", sub: "Tool",      e: "Attacks used by the Pokémon this card is attached to do 30 more damage to your opponent's Active Pokémon ex." },
  "t-todo":     { k: "t-todo",     n: "Unfinished Ace",c: "T", sub: "Item", ace: true, e: "Search your deck for any cards." },
  "t-weird":    { k: "t-weird",    n: "Obscure Tech",  c: "T", sub: "Item",      e: "Heal 10 damage." },
  "e-psy":      { k: "e-psy",      n: "Basic Psychic Energy",  c: "E", basicE: true, _etype: "Psychic" },
  "e-fire":     { k: "e-fire",     n: "Basic Fire Energy",     c: "E", basicE: true, _etype: "Fire" },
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
      id: "alpha-1", name: "Alpha A", lists: 200,
      list: [
        [4, "Alpha Seed"], [4, "Alpha Mid"], [3, "Alpha Drake ex"], [2, "Hex Sprite"],
        [4, "Call Signal"], [4, "Fresh Hand"], [4, "Sphere Finder"], [3, "Echo Vial"],
        [6, "Psychic Energy"], [4, "Fire Energy"], [2, "Darkness Energy"],
      ],
    },
    {
      id: "alpha-2", name: "Alpha B", lists: 120,
      list: [
        [4, "Alpha Seed"], [4, "Alpha Mid"], [3, "Alpha Drake ex"], [1, "Hex Sprite"],
        [4, "Call Signal"], [4, "Sphere Finder"], [4, "Fresh Hand"], [3, "Evo Catalyst"],
        [2, "Mind Reset"], [6, "Psychic Energy"], [4, "Fire Energy"], [1, "Darkness Energy"],
      ],
    },
    {
      id: "omega-1", name: "Omega Archetype", lists: 180,
      list: [[4, "Omega Beast ex"], [4, "Filler Item 1"], [4, "Quick Step"], [4, "Mind Reset"]],
    },
    {
      id: "other-1", name: "Other Deck", lists: 50,
      list: [[4, "Filler Item 2"], [4, "Quick Step"], [4, "Mind Reset"]],
    },
  ],
  use: { "Call Signal": [3, 3], "Sphere Finder": [2, 4], "Hex Sprite": [2, 2] },
};

const MOCK_BASE_60 = {
  "p-a1": 4, "p-a2": 4, "p-a3": 3, "t-draw": 4, "t-search": 4,
  "t-fill-1": 4, "t-fill-2": 4, "t-fill-3": 4, "t-fill-4": 4,
  "t-fill-5": 4, "t-fill-6": 4, "t-fill-7": 4, "t-fill-8": 2,
  "e-psy": 6, "e-fire": 4, "t-gust": 1,
};

const ctx = makeSandbox({
  BYKEY: MOCK_CARDS,
  META_DATA: MOCK_META,
  TDECKS: [MOCK_META.decks[0]], // celowy duplikat alpha-1
  LAB: { eff: { todo: { "Unfinished Ace": 1 }, czesciowo: {} }, locks: {}, onlyOk: true, softLockTodo: true, star: "p-a3", noMarks: new Set() },
});
const V3 = ctx.LABV3;

check("metaPrior deduplicates TDECKS + META_DATA.decks and finds archetype co-occurrence", () => {
  const pr = V3.metaPrior(MOCK_BASE_60);
  eq(pr.corpusSize, 4, `expected 4 deduplicated decks, got ${pr.corpusSize}`);
  eq(pr.archetypeCount, 2, `expected 2 similar Alpha decks, got ${pr.archetypeCount}`);
  eq(pr.scoreOf("t-gust").rate, 1, "Call Signal should be in 100% of similar decks");
  eq(pr.scoreOf("p-sup").rate, 1, "Hex Sprite should be in 100% of similar decks");
  eq(pr.scoreOf("t-weird").rate, 0, "Obscure Tech should have 0% rate");
});

check("diagnoseDeck uses dynamic metaHpBenchmarks, detects gaps, gust/switch & renders synergy count", () => {
  const bms = V3.metaHpBenchmarks();
  ok(bms.includes(210) && bms.includes(320), `expected dynamic benchmarks to include 210 & 320, got ${JSON.stringify(bms)}`);
  const d = V3.diagnoseDeck(MOCK_BASE_60);
  eq(d.bestDmg, 200, "Alpha Drake ex bestDmg should be 200");
  const t210 = d.thresholds.find((t) => t.hp === 210);
  ok(t210 && t210.status === "near" && t210.gap === 10, `expected 210 HP near-miss of 10 dmg, got ${JSON.stringify(t210)}`);
  ok(d.targetGroups.includes("progi_hp"), "targetGroups must include progi_hp");
  ok(d.targetGroups.includes("gust"), "targetGroups must include gust");
  ok(d.targetGroups.includes("ochrona"), "targetGroups must include ochrona");
  ok(d.synergies && d.synergies.total > 0 && d.synergies.meta > 0 && d.synergies.semantic > 0, `expected synergies counts, got ${JSON.stringify(d.synergies)}`);
  const html = V3.diagnoseHtml(MOCK_BASE_60);
  ok(html.includes("Wykryte synergie z mety:"), `diagnoseHtml missing synergy line: ${html}`);
  eq(d.cred.pct, 100, "expected 100% credibility");
});

check("packageMutants generates legal 60-card decks respecting locks, ACE SPEC & soft-lock", () => {
  const deckWithTodo = Object.assign({}, MOCK_BASE_60, { "t-todo": 1, "t-fill-8": 1 });
  const origLocks = { "p-a1": true, "p-a2": true, "p-a3": true };
  const sl = V3.softLockTodo(deckWithTodo, origLocks);
  eq(origLocks["t-todo"], undefined, "softLockTodo must not mutate caller locks");
  eq(sl.locks["t-todo"], true, "t-todo must be soft-locked");
  eq(sl.protectedCopies, 1, "expected 1 protected copy");
  ok(sl.message.includes("Unfinished Ace"), `expected card name in message: ${sl.message}`);

  const muts = V3.packageMutants(deckWithTodo, sl.locks, 8, { preferGroups: ["progi_hp", "gust", "ochrona"] });
  ok(muts.length >= 4, `expected >=4 mutants, got ${muts.length}`);
  for (const m of muts) {
    const tot = Object.values(m.keys).reduce((a, b) => a + b, 0);
    eq(tot, 60, `mutant ${m.pkg} must have 60 cards`);
    eq(m.keys["t-todo"] || 0, 1, `soft-locked todo card removed by ${m.pkg}`);
    for (const [lk, on] of Object.entries(origLocks)) {
      if (on) eq(m.keys[lk] || 0, deckWithTodo[lk] || 0, `locked card ${lk} changed`);
    }
    let ace = 0;
    const byN = {};
    for (const [k, q] of Object.entries(m.keys)) {
      const c = MOCK_CARDS[k];
      ok(c, `unknown card ${k}`);
      if (c.ace) ace += q;
      if (!c.basicE) {
        byN[c.n] = (byN[c.n] || 0) + q;
        ok(byN[c.n] <= 4, `exceeded 4 copies of ${c.n}`);
      }
    }
    ok(ace <= 1, `ACE SPEC limit exceeded: ${ace}`);
    ok(m.source === "meta" || m.source === "semantic", `invalid mutant source: ${m.source}`);
  }
});

check("explainSwap classifies potwierdzona, eksperyment and ostroznie accurately", () => {
  const candMeta = Object.assign({}, MOCK_BASE_60, { "t-fill-8": 1, "t-gust": 2 });
  const exOk = V3.explainSwap(MOCK_BASE_60, candMeta, { D: 0.04, se: 0.01, softLocked: true });
  eq(exOk.tag, "potwierdzona");
  ok(exOk.text.includes("100% podobnych talii"));

  const candExp = Object.assign({}, MOCK_BASE_60, { "t-fill-8": 1, "t-weird": 1 });
  const exExp = V3.explainSwap(MOCK_BASE_60, candExp, { D: 0.03, se: 0.01 });
  eq(exExp.tag, "eksperyment");
  ok(exExp.text.includes("0%"));

  const baseTodo = Object.assign({}, MOCK_BASE_60, { "t-fill-8": 1, "t-todo": 1 });
  const candDropTodo = Object.assign({}, MOCK_BASE_60, { "t-fill-8": 1, "t-gust": 2 });
  const exWarn = V3.explainSwap(baseTodo, candDropTodo, { D: 0.05, se: 0.01 });
  eq(exWarn.tag, "ostroznie");
  ok(exWarn.text.includes("Unfinished Ace"));
});

/* ==================== 2. Test 1: Prawdziwa meta 2026 (Limitless 36) ==================== */
const realCardsData = JSON.parse(fs.readFileSync(path.join(ROOT, "data/cards.json"), "utf8")).cards;
const realEff = JSON.parse(fs.readFileSync(path.join(ROOT, "data/lab-efekty.json"), "utf8"));
const realMeta = JSON.parse(fs.readFileSync(path.join(ROOT, "data/meta.json"), "utf8"));
const realT36 = JSON.parse(fs.readFileSync(path.join(ROOT, "data/talie-36-limitless.json"), "utf8")).decks;

const realByKey = {};
for (const c of realCardsData) realByKey[c.k] = c;

const realCtx = makeSandbox({
  BYKEY: realByKey,
  CARDS: realCardsData,
  META_DATA: realMeta,
  TDECKS: realMeta.decks.slice(0, 10),
  LAB: { eff: realEff, locks: {}, onlyOk: true, softLockTodo: true, star: null, noMarks: new Set() },
});
realCtx.LABV3.setT36(realT36);

check("Test 1 (real 2026 meta): discoverMetaPackages & metaHpBenchmarks work automatically with zero TODO cards", () => {
  const bms = realCtx.LABV3.metaHpBenchmarks();
  ok(bms.length === 3, `Expected 3 dynamic HP benchmarks, got ${JSON.stringify(bms)}`);
  ok(bms[0] >= 180 && bms[2] <= 380 && bms[0] < bms[2], `Unexpected 2026 HP benchmarks: ${JSON.stringify(bms)}`);

  const metaPkgs = realCtx.LABV3.discoverMetaPackages();
  ok(metaPkgs.length >= 10 && metaPkgs.length <= 24, `Expected 10..24 meta packages, got ${metaPkgs.length}`);
  const todo = realEff.todo || {};
  for (const pkg of metaPkgs) {
    eq(pkg.source, "meta", "package source must be meta");
    ok(pkg.lift >= 1.55, `package ${pkg.name} lift below 1.55: ${pkg.lift}`);
    ok(pkg.support >= 2, `package ${pkg.name} support below 2: ${pkg.support}`);
    const totalQty = pkg.cards.reduce((s, c) => s + c.qty, 0);
    ok(totalQty <= 4, `package ${pkg.name} exceeds 4 total copies: ${totalQty}`);
    const names = pkg.cards.map((c) => c.name);
    eq(new Set(names).size, names.length, `duplicate card name in ${pkg.name}`);
    for (const sp of pkg.cards) {
      ok(!todo[sp.name], `meta package ${pkg.name} contains TODO card: ${sp.name}`);
    }
  }
  const sample = metaPkgs.slice(0, 5).map((p) => `${p.name} (lift=${p.lift}, sup=${p.support})`).join(" | ");
  console.log(`    meta2026 hp=[${bms.join(",")}] top5: ${sample}`);
});

check("Test 1 (real 2026 meta): Limitless Dragapult produces legal 60-card dynamic package mutants", () => {
  const byName = new Map();
  for (const c of realCardsData) {
    const cur = byName.get(c.n);
    if (!cur || ((c.e || "").length > (cur.e || "").length)) byName.set(c.n, c);
  }
  const deckKeys = {};
  for (const [q, rawName] of realT36[0].list) {
    const nm = rawName.replace(/^(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy$/, "Basic $1 Energy");
    const c = byName.get(nm);
    ok(c, `Missing real card: ${rawName}`);
    deckKeys[c.k] = (deckKeys[c.k] || 0) + q;
  }
  eq(Object.values(deckKeys).reduce((a, b) => a + b, 0), 60);

  const pr = realCtx.LABV3.metaPrior(deckKeys);
  ok(pr.corpusSize >= 36 && pr.hasMeta36);

  const diag = realCtx.LABV3.diagnoseDeck(deckKeys);
  eq(diag.thresholds.length, 3, "Expected 3 dynamic HP thresholds");
  ok(diag.synergies.total >= 15, `Expected >=15 discovered synergies, got ${diag.synergies.total}`);

  const muts = realCtx.LABV3.packageMutants(deckKeys, {}, 10, { preferGroups: diag.targetGroups });
  ok(muts.length >= 5, `Expected >=5 mutants, got ${muts.length}`);
  for (const m of muts) {
    eq(Object.values(m.keys).reduce((a, b) => a + b, 0), 60, `mutant ${m.pkgName} != 60`);
    let ace = 0;
    const cnt = {};
    for (const [k, q] of Object.entries(m.keys)) {
      const c = realByKey[k];
      if (c.ace) ace += q;
      if (!c.basicE) {
        cnt[c.n] = (cnt[c.n] || 0) + q;
        ok(cnt[c.n] <= 4, `>4 copies of ${c.n} in ${m.pkgName}`);
      }
    }
    ok(ace <= 1, `>1 ACE SPEC in ${m.pkgName}`);
  }
});

/* ==================== 3. Test 2: Symulowana rotacja / fikcyjny rok 2028 ==================== */
check("Test 2 (fictional 2028 rotation): discovers HP thresholds, PMI/Lift, cross-type Energy, dmg booster, evo skip, owner & roles", () => {
  const CARDS_2028 = [
    { k: "z0", n: "Zorble",        c: "P", stage: "Basic",   hp: 70,  t: ["Psychic"], _dmg: 20 },
    { k: "z1", n: "Zorblo",        c: "P", stage: "Stage 1", hp: 110, t: ["Psychic"], ev: "Zorble", _dmg: 90 },
    { k: "z2", n: "Zorblax ex",    c: "P", stage: "Stage 2", hp: 360, ex: true, mega: true, t: ["Psychic"], ev: "Zorblo", _dmg: 330 },
    { k: "nc", n: "Nova's Captain ex", c: "P", stage: "Basic", hp: 340, ex: true, t: ["Fire"], _owner: "Nova's", _dmg: 310 },
    { k: "ss", n: "Shadow Sprite", c: "P", stage: "Basic",   hp: 90,  t: ["Psychic"], _dmg: 40,
      ab: [{ n: "Abyss Shift", e: "Once during your turn, if this Pokémon has any {D} Energy attached, you may move up to 3 damage counters from 1 of your Pokémon to 1 of your opponent's Pokémon." }] },
    { k: "vb", n: "Volt Buddy",    c: "P", stage: "Basic",   hp: 80,  t: ["Lightning"], _dmg: 30 },
    { k: "ho", n: "Hyper Orb",     c: "T", sub: "Item",      e: "Search your deck for a Pokémon, reveal it, and put it into your hand." },
    { k: "as", n: "Astro Searcher",c: "T", sub: "Supporter", e: "Shuffle your hand into your deck. Then, draw 6 cards." },
    { k: "wl", n: "Warp Lasso",    c: "T", sub: "Supporter", e: "Switch in 1 of your opponent's Benched Pokémon to the Active Spot." },
    { k: "qd", n: "Quantum Disruptor", c: "T", sub: "Item",  e: "Each player shuffles their hand into their deck and draws 4 cards." },
    { k: "tr", n: "Time Rewind",   c: "T", sub: "Item",      e: "Put a Pokémon or a Basic Energy card from your discard pile into your hand." },
    { k: "jb", n: "Jet Boots",     c: "T", sub: "Tool",      e: "The Retreat Cost of the Pokémon this card is attached to is {C}{C} less." },
    { k: "sk", n: "Star Skipper",  c: "T", sub: "Item",      e: "Choose 1 of your Basic Pokémon in play. Put a Stage 2 card onto it, skipping the Stage 1." },
    { k: "mb", n: "Mega Boost Belt", c: "T", sub: "Tool",    e: "Attacks used by the Pokémon this card is attached to do 30 more damage to your opponent's Active Pokémon ex." },
    { k: "nm", n: "Nova's Command", c: "T", sub: "Supporter", e: "Search your deck for a Nova's Pokémon and put it into your hand." },
    { k: "f1", n: "Cosmo Dust 1",  c: "T", sub: "Item",      e: "Heal 10 damage." },
    { k: "f2", n: "Cosmo Dust 2",  c: "T", sub: "Item",      e: "Heal 10 damage." },
    { k: "f3", n: "Cosmo Dust 3",  c: "T", sub: "Item",      e: "Heal 10 damage." },
    { k: "f4", n: "Cosmo Dust 4",  c: "T", sub: "Item",      e: "Heal 10 damage." },
    { k: "f5", n: "Cosmo Dust 5",  c: "T", sub: "Item",      e: "Heal 10 damage." },
    { k: "f6", n: "Cosmo Dust 6",  c: "T", sub: "Item",      e: "Heal 10 damage." },
    { k: "ep", n: "Basic Psychic Energy",  c: "E", basicE: true, _etype: "Psychic" },
    { k: "ed", n: "Basic Darkness Energy", c: "E", basicE: true, _etype: "Darkness" },
    { k: "ef", n: "Basic Fire Energy",     c: "E", basicE: true, _etype: "Fire" },
    { k: "el", n: "Basic Lightning Energy",c: "E", basicE: true, _etype: "Lightning" },
  ];
  const BYKEY_2028 = Object.fromEntries(CARDS_2028.map((c) => [c.k, c]));
  const TDECKS_2028 = [
    { id: "z-a", name: "Zorblax Turbo", lists: 300, list: [[4, "Zorble"], [4, "Zorblax ex"], [3, "Hyper Orb"], [3, "Star Skipper"], [4, "Astro Searcher"], [2, "Time Rewind"], [1, "Shadow Sprite"], [2, "Darkness Energy"], [6, "Psychic Energy"]] },
    { id: "z-b", name: "Zorblax Control", lists: 180, list: [[4, "Zorble"], [4, "Zorblax ex"], [2, "Hyper Orb"], [2, "Star Skipper"], [4, "Astro Searcher"], [2, "Time Rewind"], [2, "Warp Lasso"], [6, "Psychic Energy"]] },
    { id: "n-a", name: "Nova Aggro", lists: 240, list: [[4, "Nova's Captain ex"], [4, "Nova's Command"], [4, "Astro Searcher"], [2, "Time Rewind"], [8, "Fire Energy"]] },
    { id: "v-a", name: "Volt Surge", lists: 140, list: [[4, "Volt Buddy"], [4, "Astro Searcher"], [2, "Time Rewind"], [4, "Jet Boots"], [8, "Lightning Energy"]] },
  ];
  const ctx28 = makeSandbox({
    BYKEY: BYKEY_2028,
    CARDS: CARDS_2028,
    TDECKS: TDECKS_2028,
    META_DATA: { decks: TDECKS_2028, use: {} },
    LAB: { eff: { todo: {}, czesciowo: {} }, locks: {}, onlyOk: true, softLockTodo: true, star: "z2", noMarks: new Set() },
  });
  ctx28.LABV3.setT36([]);

  // (a) Dynamic HP thresholds automatically shift to 2028 Mega ex range (340..360)!
  const bms = ctx28.LABV3.metaHpBenchmarks();
  ok(bms.includes(360) && bms.includes(340), `2028 HP benchmarks should include 340 & 360, got ${JSON.stringify(bms)}`);

  // (b) PMI/Lift discovers Hyper Orb + Star Skipper (lift=2, sup=2) and filters ubiquitous Astro Searcher + Time Rewind!
  const metaPkgs = ctx28.LABV3.discoverMetaPackages();
  const hoSk = metaPkgs.find((p) => p.cards.some((c) => c.name === "Hyper Orb") && p.cards.some((c) => c.name === "Star Skipper"));
  ok(hoSk, `Expected PMI/Lift to discover Hyper Orb + Star Skipper, got: ${metaPkgs.map((p) => p.name).join(", ")}`);
  ok(hoSk.lift >= 1.9 && hoSk.support === 2, `Unexpected Hyper Orb + Star Skipper stats: ${JSON.stringify(hoSk)}`);
  const staplePair = metaPkgs.find((p) => p.cards.length === 2 && p.cards.some((c) => c.name === "Astro Searcher") && p.cards.some((c) => c.name === "Time Rewind"));
  eq(staplePair, undefined, "Ubiquitous staple pair Astro Searcher + Time Rewind must be filtered out (P>0.65 / lift=1)");

  // (c) Semantic discovery finds cross-type Energy, damage booster, evo skip, and owner synergy!
  const base28 = {
    z0: 4, z1: 4, z2: 3, nc: 1,
    as: 4, ep: 8, ef: 2,
    f1: 4, f2: 4, f3: 4, f4: 4, f5: 4, f6: 4,
    ho: 4, tr: 4, wl: 2,
  }; // total = 60
  eq(Object.values(base28).reduce((a, b) => a + b, 0), 60);

  const semPkgs = ctx28.LABV3.discoverSemanticPackages(base28);
  const crossPkg = semPkgs.find((p) => p.reason === "cross_energy" && p.cards.some((c) => c.name === "Shadow Sprite") && p.cards.some((c) => c.name === "Basic Darkness Energy"));
  ok(crossPkg, `Expected cross-type Energy package Shadow Sprite + Basic Darkness Energy, got: ${semPkgs.map((p) => p.reason + ":" + p.name).join(", ")}`);

  const boostPkg = semPkgs.find((p) => p.reason === "dmg_boost" && p.cards.some((c) => c.name === "Mega Boost Belt"));
  ok(boostPkg, `Expected dmg_boost package Mega Boost Belt (330 vs 360 HP gap=30), got: ${semPkgs.map((p) => p.reason + ":" + p.name).join(", ")}`);

  const skipPkg = semPkgs.find((p) => p.reason === "evo_skip" && p.cards.some((c) => c.name === "Star Skipper"));
  ok(skipPkg, "Expected evo_skip package Star Skipper");

  const ownerPkg = semPkgs.find((p) => p.reason === "owner" && p.cards.some((c) => c.name === "Nova's Command"));
  ok(ownerPkg, "Expected owner synergy package Nova's Command");

  // (d) Dynamic role pools classify every 2028 role with zero hardcoded names!
  const roles = ctx28.LABV3.discoverRolePools();
  ok(roles.konsystencja.some((x) => x.name === "Hyper Orb") && roles.konsystencja.some((x) => x.name === "Astro Searcher"), "konsystencja role pool missing 2028 cards");
  ok(roles.gust.some((x) => x.name === "Warp Lasso"), "gust role pool missing Warp Lasso");
  ok(roles.disruption.some((x) => x.name === "Quantum Disruptor"), "disruption role pool missing Quantum Disruptor");
  ok(roles.recovery.some((x) => x.name === "Time Rewind"), "recovery role pool missing Time Rewind");
  ok(roles.switch.some((x) => x.name === "Jet Boots"), "switch role pool missing Jet Boots");

  // (e) packageMutants produces legal 60-card 2028 mutants including cross-type Energy package (accepted by ability energy rule)!
  const diag28 = ctx28.LABV3.diagnoseDeck(base28);
  const t360 = diag28.thresholds.find((t) => t.hp === 360);
  ok(t360 && t360.status === "near" && t360.gap === 30, `Expected 360 HP near-miss of 30 dmg, got ${JSON.stringify(t360)}`);
  const muts28 = ctx28.LABV3.packageMutants(base28, { z0: true, z1: true, z2: true }, 10, { preferGroups: diag28.targetGroups });
  ok(muts28.length >= 3, `Expected >=3 legal 2028 mutants, got ${muts28.length}`);
  for (const m of muts28) {
    eq(Object.values(m.keys).reduce((a, b) => a + b, 0), 60, `2028 mutant ${m.pkgName} != 60`);
  }
  console.log(`    rot2028 hp=[${bms.join(",")}] meta=[${hoSk.name} lift=${hoSk.lift}] sem=${semPkgs.length} mutants=${muts28.length}`);
});

console.log(`test_deck_lab_v3: OK (${passed} checks, ${assertions} assertions)`);
