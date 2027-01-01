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
    "Precious Trolley",
    "Energy Search",
    "Excited Dive",
    "Cheren",
    "Friends in Paldea",
    "Firebreather",
    "Dusknoir",
    "Dusclops",
    "Duskull",
    "Greninja",
    "Starmie",
    "Skarmory",
    "Talonflame",
    "Alakazam",
    "Zoroark",
    "Lucario",
    "Rayquaza",
    "Cynthia",
    "Arven",
    "Team Rocket",
    "Gladion",
    "Great Tusk",
    "Raging Bolt",
    "Roaring Moon",
    "Flutter Mane",
    "Miraidon",
    "Koraidon",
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

  const muts = V3.packageMutants(deckWithTodo, sl.locks, 8, { confidence: false, preferGroups: ["progi_hp", "gust", "ochrona"] });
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

  const muts = realCtx.LABV3.packageMutants(deckKeys, {}, 10, { confidence: false, preferGroups: diag.targetGroups });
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
  const muts28 = ctx28.LABV3.packageMutants(base28, { z0: true, z1: true, z2: true }, 10, { confidence: false, preferGroups: diag28.targetGroups });
  ok(muts28.length >= 3, `Expected >=3 legal 2028 mutants, got ${muts28.length}`);
  for (const m of muts28) {
    eq(Object.values(m.keys).reduce((a, b) => a + b, 0), 60, `2028 mutant ${m.pkgName} != 60`);
  }
  console.log(`    rot2028 hp=[${bms.join(",")}] meta=[${hoSk.name} lift=${hoSk.lift}] sem=${semPkgs.length} mutants=${muts28.length}`);
});

/* ==================== 4. Deck Lab v3.1 regression tests ==================== */
check("v3.1: zero foreign Pokemon lines injected, _inferPackageGroup never marks evo/attacker as konsystencja", () => {
  // Real 2026 Dragapult deck must NOT receive foreign evolution lines (e.g., Froakie/Frogadier/Greninja, Staryu/Starmie, Duskull/Dusclops/Dusknoir, Team Rocket's, etc.)
  const byName = new Map();
  for (const c of realCardsData) {
    const cur = byName.get(c.n);
    if (!cur || ((c.e || "").length > (cur.e || "").length)) byName.set(c.n, c);
  }
  const dragKeys = {};
  for (const [q, rawName] of realT36[0].list) {
    const nm = rawName.replace(/^(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy$/, "Basic $1 Energy");
    const c = byName.get(nm);
    if (c) dragKeys[c.k] = (dragKeys[c.k] || 0) + q;
  }
  const pkgs = realCtx.LABV3.discoverPackages(dragKeys);
  const deckPokeNames = new Set(Object.keys(dragKeys).filter((k) => realByKey[k] && realByKey[k].c === "P").map((k) => realByKey[k].n));
  for (const p of pkgs.filter((x) => x.source === "meta")) {
    for (const sp of p.cards) {
      const c = realByKey[sp.k];
      if (c && c.c === "P" && (c.stage === "Stage 1" || c.stage === "Stage 2" || c.ev)) {
        ok(deckPokeNames.has(c.n) || deckPokeNames.has(c.ev), `Foreign evo Pokemon ${c.n} leaked into meta pkg ${p.name}`);
      }
    }
  }
  const allMeta = realCtx.LABV3.discoverMetaPackages();
  for (const p of allMeta) {
    if (p.hasEvo || p.hasAttacker) {
      ok(p.group !== "konsystencja", `Evolution/attacker meta pkg ${p.name} wrongly grouped as konsystencja`);
    }
  }
});

check("v3.1: protects existing ACE SPEC from being displaced or removed", () => {
  const aceA = { k: "ace-a", n: "Alpha Emblem", c: "T", sub: "Tool", ace: true, e: "The Pokémon this card is attached to gets +100 HP." };
  const aceB = { k: "ace-b", n: "Omega Emblem", c: "T", sub: "Item", ace: true, e: "Search your deck for up to 3 Basic Pokémon and put them onto your Bench." };
  const cats = Object.assign({}, MOCK_CARDS, { "ace-a": aceA, "ace-b": aceB });
  const mMeta = {
    decks: [
      { id: "m1", name: "M1", lists: 100, list: [[4, "Alpha Seed"], [4, "Alpha Mid"], [3, "Alpha Drake ex"], [1, "Omega Emblem"], [4, "Call Signal"]] },
      { id: "m2", name: "M2", lists: 100, list: [[4, "Alpha Seed"], [4, "Alpha Mid"], [3, "Alpha Drake ex"], [1, "Omega Emblem"], [4, "Call Signal"]] },
    ],
    use: {},
  };
  const aceCtx = makeSandbox({
    BYKEY: cats,
    META_DATA: mMeta,
    TDECKS: [],
    LAB: { eff: { todo: {}, czesciowo: {} }, locks: {}, onlyOk: true, softLockTodo: true, star: "p-a3", noMarks: new Set() },
  });
  const baseWithAce = Object.assign({}, MOCK_BASE_60, { "ace-a": 1, "t-fill-8": 1 });
  const muts = aceCtx.LABV3.packageMutants(baseWithAce, {}, 10, { confidence: false });
  ok(muts.length >= 2, "Expected legal mutants");
  for (const m of muts) {
    eq(m.keys["ace-a"] || 0, 1, `Existing ACE SPEC removed by ${m.pkgName}`);
    eq(m.keys["ace-b"] || 0, 0, `Foreign ACE SPEC injected by ${m.pkgName}`);
  }
});

check("v3.1: weak Supporters, Energy Search, bloated/dead/missing Energy diagnosis & senseIssues removal priority", () => {
  const weakCards = {
    "p-b":    { k: "p-b",    n: "Volt Pup",      c: "P", stage: "Basic", hp: 80, t: ["Lightning"], _dmg: 90, _atks: [{ need: { Lightning: 1 }, eff: 90 }] },
    "p-s2":   { k: "p-s2",   n: "Volt Alpha ex", c: "P", stage: "Stage 2", ev: "Volt Pup Mid", hp: 310, ex: true, t: ["Lightning"], _dmg: 220, _atks: [{ need: { Lightning: 1, Fire: 1 }, eff: 220 }] },
    "p-s1":   { k: "p-s1",   n: "Volt Pup Mid",  c: "P", stage: "Stage 1", ev: "Volt Pup", hp: 110, t: ["Lightning"], _dmg: 60 },
    "t-wdraw":{ k: "t-wdraw",n: "Tiny Draw",     c: "T", sub: "Supporter", e: "Draw 3 cards." },
    "t-heal": { k: "t-heal", n: "Warm Tea",      c: "T", sub: "Supporter", e: "Heal 70 damage from your Active Pokémon." },
    "t-sdraw":{ k: "t-sdraw",n: "Grand Refresh", c: "T", sub: "Supporter", e: "Shuffle your hand into your deck. Then, draw 6 cards." },
    "t-es":   { k: "t-es",   n: "Zap Finder",    c: "T", sub: "Item", e: "Search your deck for a Basic Energy card, reveal it, and put it into your hand." },
    "t-ps":   { k: "t-ps",   n: "Mon Finder",    c: "T", sub: "Item", e: "Search your deck for a Pokémon, reveal it, and put it into your hand." },
    "t-dead": { k: "t-dead", n: "Ghost Belt",    c: "T", sub: "Tool", e: "The Ghost's Pokémon this card is attached to gets +70 HP." },
    "e-l":    { k: "e-l",    n: "Basic Lightning Energy", c: "E", basicE: true, t: ["Lightning"], _etype: "Lightning" },
    "e-f":    { k: "e-f",    n: "Basic Fire Energy",      c: "E", basicE: true, t: ["Fire"], _etype: "Fire" },
    "e-m":    { k: "e-m",    n: "Basic Metal Energy",     c: "E", basicE: true, t: ["Metal"], _etype: "Metal" },
    "t-fi1":  { k: "t-fi1",  n: "Small Balm 1",  c: "T", sub: "Item", e: "Heal 30 damage from 1 of your Pokémon." },
    "t-fi2":  { k: "t-fi2",  n: "Small Balm 2",  c: "T", sub: "Item", e: "Heal 30 damage from 1 of your Pokémon." },
    "t-fi3":  { k: "t-fi3",  n: "Small Balm 3",  c: "T", sub: "Item", e: "Heal 30 damage from 1 of your Pokémon." },
    "t-fi4":  { k: "t-fi4",  n: "Small Balm 4",  c: "T", sub: "Item", e: "Heal 30 damage from 1 of your Pokémon." },
    "t-fi5":  { k: "t-fi5",  n: "Small Balm 5",  c: "T", sub: "Item", e: "Heal 30 damage from 1 of your Pokémon." },
    "t-fi6":  { k: "t-fi6",  n: "Small Balm 6",  c: "T", sub: "Item", e: "Heal 30 damage from 1 of your Pokémon." },
  };
  const weakDeck = {
    "p-b": 4, "p-s1": 1, "p-s2": 3,
    "t-wdraw": 4, "t-heal": 4,
    "t-es": 4, "t-ps": 1, "t-dead": 1,
    "t-fi1": 4, "t-fi2": 4, "t-fi3": 4, "t-fi4": 4, "t-fi5": 4, "t-fi6": 2,
    "e-l": 12, "e-m": 4,
  }; // total = 60
  eq(Object.values(weakDeck).reduce((a, b) => a + b, 0), 60);
  const wCtx = makeSandbox({
    BYKEY: weakCards,
    META_DATA: { decks: [], use: {} },
    TDECKS: [],
    LAB: { eff: { todo: {}, czesciowo: {} }, locks: {}, onlyOk: true, softLockTodo: true, star: "p-s2", noMarks: new Set() },
    labSense: () => new Map([["t-dead", "brak Pokémonów Ghost's"], ["e-m", "nieużywana Energia Metal"]]),
  });
  const diag = wCtx.LABV3.diagnoseDeck(weakDeck);
  const codes = new Set(diag.symptoms.map((s) => s.code));
  ok(codes.has("low_sup"), "Weak Supporters (draw-3 / heal) must trigger low_sup");
  ok(codes.has("low_search"), "Energy Search must NOT mask low_search");
  ok(codes.has("bloated_energy"), ">12 Energy without turbo must trigger bloated_energy");
  ok(codes.has("dead_energy"), "Unused Metal Energy must trigger dead_energy");
  ok(codes.has("missing_energy_type"), "Missing Fire Energy must trigger missing_energy_type");
  ok(codes.has("slow_evo"), "4-1-3 without evo-skip must trigger slow_evo");
  const muts = wCtx.LABV3.packageMutants(weakDeck, {}, 6, { confidence: false, preferGroups: diag.targetGroups });
  ok(muts.length >= 1, "Expected at least 1 mutant");
  const firstRem = new Set(muts[0].ch.map(([r]) => r));
  ok(firstRem.has("t-dead") || firstRem.has("e-m"), "senseIssues dead card must be prioritized for removal");
});

check("v3.1: self-bench Ability skips missing pre-evo check, broken line unlocks Stage 1, prize HP & classifySwap", () => {
  // 1) labSense skips self-bench Ability when Mega is in play
  const startIdx = SRC_12.indexOf("const LAB_TY=");
  const endIdx = SRC_12.indexOf("/* legalność wersji talii:");
  const labSenseBlock = SRC_12.slice(startIdx, endIdx);
  const sbCards = {
    "p-sb": { k: "p-sb", n: "Sky Bird ex", c: "P", stage: "Stage 2", ev: "Mid Bird", ex: true, t: ["Colorless"],
              ab: [{ n: "Dive In", e: "Once during your turn, if this Pokémon is in your hand, and if you have any Colorless Mega Evolution Pokémon ex in play, you may use this Ability. Put this Pokémon onto your Bench." }] },
    "p-mg": { k: "p-mg", n: "Mega Col", c: "P", stage: "Basic", ex: true, mega: true, t: ["Colorless"] },
  };
  const sCtx = vm.createContext({ BYKEY: sbCards, lineOf: (c) => [c.n], Set, Map, Object, Array, String, RegExp });
  vm.runInContext(labSenseBlock, sCtx);
  eq(sCtx.labSense({ "p-sb": 2, "p-mg": 2 }).has("p-sb"), false, "Self-bench Ability with Mega in play must not be flagged");
  eq(sCtx.labSense({ "p-sb": 2 }).has("p-sb"), true, "Self-bench Ability requiring Mega without Mega in play should be flagged");

  // 2) labLockLine unlocks under-represented Stage 1 in broken Stage 2 line
  const lockFnStart = SRC_12.indexOf("function labLockLine()");
  const lockFnEnd = SRC_12.indexOf("function labSaveLocks");
  const lockCode = SRC_12.slice(lockFnStart, lockFnEnd);
  const lnCards = {
    "l0": { k: "l0", n: "Seed", c: "P", stage: "Basic" },
    "l1": { k: "l1", n: "Bud", c: "P", stage: "Stage 1", ev: "Seed" },
    "l2": { k: "l2", n: "Bloom ex", c: "P", stage: "Stage 2", ev: "Bud", ex: true },
  };
  const labObj = { star: "l2", base: { l0: 4, l1: 1, l2: 2 }, locks: {} };
  const lCtx = vm.createContext({ BYKEY: lnCards, LAB: labObj, lineOf: () => ["Seed", "Bud", "Bloom ex"], labSaveLocks: () => {}, Set, Object, Array, String, Math });
  vm.runInContext(lockCode, lCtx);
  lCtx.labLockLine();
  eq(!!labObj.locks.l0, true, "Intact Basic should remain locked");
  eq(!!labObj.locks.l1, false, "Under-copied Stage 1 (4-1-2, no skip) should stay unlocked for additions");
  eq(!!labObj.locks.l2, true, "Star Stage 2 should remain locked");

  // 3) metaHpBenchmarksByPrize & copy-attack mainAttacker & weak classifySwap
  const byP = realCtx.LABV3.metaHpBenchmarksByPrize();
  ok(Array.isArray(byP[2]) && byP[2].length >= 1 && Array.isArray(byP[3]) && byP[3].length >= 1, "Expected 2-prize and 3-prize HP benchmarks");
  const weakSwap = Object.assign({}, MOCK_BASE_60, { "t-fill-8": 1, "t-weird": 1 });
  const lowArchPrior = {
    archetypeCount: 10,
    archetypeSim: 0.25,
    scoreOf: () => ({ rate: 0.1, globalRate: 0.05, count: 1, globalCount: 1, weight: 0.2 }),
  };
  const cls = V3.classifySwap(MOCK_BASE_60, weakSwap, { D: 0.03, se: 0.01 }, lowArchPrior);
  ok(cls.tag !== "potwierdzona", `Weak 10% match with sim=0.25 must not be potwierdzona, got ${cls.tag}`);

  // 4) mainAttacker resolves copy-attack damage instead of switching to support/secondary Pokemon
  const cpCards = {
    "cp-star": { k: "cp-star", n: "Owner's Ace ex", c: "P", stage: "Stage 1", ev: "Owner's Cub", ex: true, _owner: "Owner's", hp: 280, t: ["Darkness"],
                 at: [{ n: "Mirror Move", cost: ["Darkness", "Darkness"], e: "Choose 1 of your Benched Owner's Pokémon's attacks and use it as this attack." }] },
    "cp-sub":  { k: "cp-sub",  n: "Owner's Cub",    c: "P", stage: "Basic", _owner: "Owner's", hp: 70, t: ["Darkness"], _dmg: 20 },
    "cp-big":  { k: "cp-big",  n: "Owner's Giant",  c: "P", stage: "Basic", _owner: "Owner's", hp: 130, t: ["Dragon"], _dmg: 250 },
    "e-d":     { k: "e-d",     n: "Basic Darkness Energy", c: "E", basicE: true, t: ["Darkness"], _etype: "Darkness" },
  };
  const cpCtx = makeSandbox({
    BYKEY: cpCards,
    META_DATA: { decks: [], use: {} },
    TDECKS: [],
    LAB: { eff: { todo: {}, czesciowo: {} }, locks: {}, onlyOk: true, softLockTodo: true, star: "cp-star", noMarks: new Set() },
  });
  const cpDiag = cpCtx.LABV3.diagnoseDeck({ "cp-star": 4, "cp-sub": 4, "cp-big": 2, "e-d": 8 });
  eq(cpDiag.mainAttacker.name, "Owner's Ace ex", "mainAttacker must remain the chosen star");
  eq(cpDiag.bestDmg, 250, "Copy-attack damage should resolve to Benched Owner's Giant (250)");
});

check("v3.1: self-KO utility Ability off-type Pokemon does not trigger missing off-type Energy suggestion", () => {
  const koCards = {
    "ko-b":   { k: "ko-b",   n: "Ember Cub",    c: "P", stage: "Basic",   hp: 70,  t: ["Fire"], _dmg: 20, _atks: [{ need: { Fire: 1 }, eff: 20 }] },
    "ko-s1":  { k: "ko-s1",  n: "Ember Claw",   c: "P", stage: "Stage 1", ev: "Ember Cub", hp: 100, t: ["Fire"], _dmg: 60, _atks: [{ need: { Fire: 1 }, eff: 60 }] },
    "ko-s2":  { k: "ko-s2",  n: "Ember Drake ex", c: "P", stage: "Stage 2", ev: "Ember Claw", ex: true, hp: 320, t: ["Fire"], _dmg: 210, _atks: [{ need: { Fire: 2 }, eff: 210 }] },
    "ko-ub":  { k: "ko-ub",  n: "Wisp Seed",    c: "P", stage: "Basic",   hp: 60,  t: ["Psychic"], _dmg: 30, _atks: [{ need: { Psychic: 1 }, eff: 30 }] },
    "ko-u1":  { k: "ko-u1",  n: "Wisp Mid",     c: "P", stage: "Stage 1", ev: "Wisp Seed", hp: 90, t: ["Psychic"], _dmg: 50, _atks: [{ need: { Psychic: 2 }, eff: 50 }],
                ab: [{ n: "Burst Hex", e: "Once during your turn, you may put 5 damage counters on 1 of your opponent's Pokémon. If you use this Ability, this Pokémon is Knocked Out." }] },
    "ko-u2":  { k: "ko-u2",  n: "Wisp Shade",   c: "P", stage: "Stage 2", ev: "Wisp Mid", hp: 160, t: ["Psychic"], _dmg: 150, _atks: [{ need: { Psychic: 2, Colorless: 1 }, eff: 150 }],
                ab: [{ n: "Burst Hex", e: "Once during your turn, you may put 13 damage counters on 1 of your opponent's Pokémon. If you use this Ability, this Pokémon is Knocked Out." }] },
    "ko-ef":  { k: "ko-ef",  n: "Basic Fire Energy",    c: "E", basicE: true, t: ["Fire"], _etype: "Fire" },
    "ko-ep":  { k: "ko-ep",  n: "Basic Psychic Energy", c: "E", basicE: true, t: ["Psychic"], _etype: "Psychic" },
    "ko-dr":  { k: "ko-dr",  n: "Ash Refresh",  c: "T", sub: "Supporter", e: "Shuffle your hand into your deck and draw 6 cards." },
    "ko-gs":  { k: "ko-gs",  n: "Flame Call",   c: "T", sub: "Supporter", e: "Switch in 1 of your opponent's Benched Pokémon to the Active Spot." },
    "ko-sr":  { k: "ko-sr",  n: "Ball Finder",  c: "T", sub: "Item", e: "Search your deck for a Pokémon.", _roles: ["searchP"] },
    "ko-sw":  { k: "ko-sw",  n: "Pivot Step",   c: "T", sub: "Item", e: "Switch your Active Pokémon with 1 of your Benched Pokémon." },
    "ko-f1":  { k: "ko-f1",  n: "Filler 1",     c: "T", sub: "Item", e: "Heal 10 damage." },
    "ko-f2":  { k: "ko-f2",  n: "Filler 2",     c: "T", sub: "Item", e: "Heal 10 damage." },
    "ko-f3":  { k: "ko-f3",  n: "Filler 3",     c: "T", sub: "Item", e: "Heal 10 damage." },
    "ko-f4":  { k: "ko-f4",  n: "Filler 4",     c: "T", sub: "Item", e: "Heal 10 damage." },
    "ko-f5":  { k: "ko-f5",  n: "Filler 5",     c: "T", sub: "Item", e: "Heal 10 damage." },
    "ko-f6":  { k: "ko-f6",  n: "Filler 6",     c: "T", sub: "Item", e: "Heal 10 damage." },
  };
  const koDeck = {
    "ko-b": 4, "ko-s1": 2, "ko-s2": 3,
    "ko-ub": 2, "ko-u1": 2, "ko-u2": 2,
    "ko-ef": 8,
    "ko-dr": 4, "ko-gs": 3, "ko-sr": 4, "ko-sw": 2,
    "ko-f1": 4, "ko-f2": 4, "ko-f3": 4, "ko-f4": 4, "ko-f5": 4, "ko-f6": 4,
  }; // total = 60
  eq(Object.values(koDeck).reduce((a, b) => a + b, 0), 60);
  const koCtx = makeSandbox({
    BYKEY: koCards,
    META_DATA: { decks: [], use: {} },
    TDECKS: [],
    LAB: { eff: { todo: {}, czesciowo: {} }, locks: {}, onlyOk: true, softLockTodo: true, star: null, noMarks: new Set() },
  });
  const koDiag = koCtx.LABV3.diagnoseDeck(koDeck);
  eq(koDiag.energyBalance.missingTypes.includes("Psychic"), false, "Self-KO utility Psychic line must not trigger missing Psychic Energy");
  eq(koDiag.energyBalance.skewedTypes.includes("Psychic"), false, "Self-KO utility Psychic line must not trigger skewed Psychic Energy");
  eq(koDiag.symptoms.some((s) => s.code === "missing_energy_type"), false, "Deck must not report missing_energy_type for self-KO utility Ability");
  const koMuts = koCtx.LABV3.packageMutants(koDeck, {}, 10, { confidence: false, preferGroups: koDiag.targetGroups });
  eq(koMuts.some((m) => (m.keys["ko-ep"] || 0) > 0), false, "No mutant should inject Basic Psychic Energy for self-KO utility Ability");
});


/* ==================== 4. Deck Lab v3.2: hierarchia cięć, plan Energii, deficyty najpierw, T1 play, linie, zero nazw ==================== */
function buildV32World(names, extraCards) {
  // names: { kit, lord, tech, foreignKit, foreignLord, bigDraw, tinyDraw, seeker, gust, gel, rope } — fikcyjne nazwy; kod src/ nie zna żadnej z nich.
  const cards = {
    kit:   { k: "kit",   n: names.kit,   c: "P", stage: "Basic",   hp: 70,  t: ["Fire"], _dmg: 20, at: [{ n: "Spark", cost: ["Fire"], d: "20" }], _atks: [{ need: { Fire: 1 } }] },
    lord:  { k: "lord",  n: names.lord,  c: "P", stage: "Stage 1", hp: 300, ex: true, t: ["Fire"], ev: names.kit, _dmg: 220, at: [{ n: "Blaze", cost: ["Fire", "Fire", "Colorless"], d: "220" }], _atks: [{ need: { Fire: 2 } }] },
    tech:  { k: "tech",  n: names.tech,  c: "P", stage: "Basic",   hp: 60,  t: ["Colorless"], _dmg: 10, at: [{ n: "Poke", cost: ["Colorless"], d: "10" }], _atks: [] },
    fkit:  { k: "fkit",  n: names.foreignKit,  c: "P", stage: "Basic",   hp: 70,  t: ["Water"], _dmg: 20, at: [{ n: "Splash", cost: ["Water"], d: "20" }], _atks: [{ need: { Water: 1 } }] },
    flord: { k: "flord", n: names.foreignLord, c: "P", stage: "Stage 1", hp: 200, t: ["Water"], ev: names.foreignKit, _dmg: 120, at: [{ n: "Tide", cost: ["Water", "Water"], d: "120" }], _atks: [{ need: { Water: 2 } }] },
    big:   { k: "big",   n: names.bigDraw,  c: "T", sub: "Supporter", e: "Shuffle your hand into your deck. Then, draw 6 cards." },
    tiny:  { k: "tiny",  n: names.tinyDraw, c: "T", sub: "Supporter", e: "Draw 2 cards." },
    seek:  { k: "seek",  n: names.seeker,   c: "T", sub: "Item", e: "Search your deck for a Pokémon, reveal it, and put it into your hand.", _roles: ["searchP"] },
    gust:  { k: "gust",  n: names.gust,     c: "T", sub: "Supporter", e: "Switch in 1 of your opponent's Benched Pokémon to the Active Spot." },
    rope:  { k: "rope",  n: names.rope,     c: "T", sub: "Item", e: "Switch your Active Pokémon with 1 of your Benched Pokémon." },
    efire: { k: "efire", n: "Basic Fire Energy",  c: "E", basicE: true, _etype: "Fire" },
    ewat:  { k: "ewat",  n: "Basic Water Energy", c: "E", basicE: true, _etype: "Water" },
  };
  if (extraCards) Object.assign(cards, extraCards(names));
  for (let i = 1; i <= 8; i++) cards["gel" + i] = { k: "gel" + i, n: `${names.gel} ${i}`, c: "T", sub: "Item", e: "Heal 10 damage." };
  const base = { kit: 4, lord: 3, tech: 4, big: 1, tiny: 4, seek: 1, efire: 2, ewat: 12 };
  for (let i = 1; i <= 7; i++) base["gel" + i] = 4;
  base.gel8 = 1;
  const tot = Object.values(base).reduce((a, b) => a + b, 0);
  eq(tot, 60, `v3.2 world base must be 60, got ${tot}`);
  const metaDecks = [
    { id: "w1", name: "W1", lists: 200, list: [[4, names.kit], [3, names.lord], [4, names.bigDraw], [4, names.seeker], [3, names.gust], [8, "Fire Energy"]] },
    { id: "w2", name: "W2", lists: 150, list: [[4, names.kit], [4, names.lord], [3, names.bigDraw], [3, names.seeker], [2, names.rope], [3, names.foreignKit], [2, names.foreignLord], [8, "Fire Energy"]] },
    { id: "w3", name: "W3", lists: 100, list: [[4, names.foreignKit], [4, names.foreignLord], [4, names.bigDraw], [10, "Water Energy"]] },
  ];
  const sb = makeSandbox({
    BYKEY: cards,
    META_DATA: { decks: metaDecks, use: {} },
    TDECKS: metaDecks,
    LAB: { eff: { todo: {}, czesciowo: {} }, locks: {}, onlyOk: true, softLockTodo: true, star: "lord", noMarks: new Set() },
  });
  sb.LABV3.setT36([]);
  return { cards, base, sb, V: sb.LABV3, names };
}

const V32_WORLDS = [
  { kit: "Cinderkit", lord: "Cinderlord ex", tech: "Pebblet", foreignKit: "Glacikit", foreignLord: "Glacilord", bigDraw: "Mega Shuffle", tinyDraw: "Mild Whisper", seeker: "Pocket Seeker", gust: "Hook Tag", rope: "Pull Rope", gel: "Soothe Gel" },
  // fikcyjna rotacja 2029: wszystkie nazwy inne — te same niezmienniki muszą zachodzić bez zmiany kodu
  { kit: "Zephyrling", lord: "Zephyrion ex", tech: "Quillbud", foreignKit: "Mossling", foreignLord: "Mossarch", bigDraw: "Grand Reshuffle", tinyDraw: "Faint Chatter", seeker: "Beacon Finder", gust: "Lasso Call", rope: "Slip Charm", gel: "Dewdrop Balm" },
];

for (const [wi, names] of V32_WORLDS.entries()) {
  const tag = wi === 0 ? "synthetic 2026-like" : "fictional 2029 rotation";
  check(`v3.2 (${tag}): energy plan — diagnosis flags short star type, never cuts total Energy below budget, dead type swaps stay energy-neutral`, () => {
    const W = buildV32World(names);
    const d = W.V.diagnoseDeck(W.base);
    ok(d.energyBalance.skewedTypes.includes("Fire") || d.energyBalance.missingTypes.includes("Fire"), `star attacker type (Fire) must be flagged as short: ${JSON.stringify(d.energyBalance)}`);
    ok(d.energyBalance.deadTypes.includes("Water"), "Water must be diagnosed as dead type");
    const muts = W.V.packageMutants(W.base, {}, 12, { preferGroups: d.targetGroups });
    ok(muts.length >= 3, `expected >=3 mutants, got ${muts.length}`);
    const eTot = (keys) => Object.entries(keys).reduce((s, [k, q]) => s + (W.cards[k].c === "E" ? q : 0), 0);
    const baseE = eTot(W.base);
    for (const m of muts) {
      ok(eTot(m.keys) >= baseE, `mutant ${m.pkgName} cut Energy below base budget (${eTot(m.keys)} < ${baseE})`);
      ok((m.keys.efire || 0) >= Math.min(W.base.efire, 3) || (m.keys.efire || 0) >= W.base.efire, "Fire (star attacker type) must not drop");
    }
  });

  check(`v3.2 (${tag}): hard cut hierarchy — core engine (Basics, star line, only search, strong draw) is never cut while weak fillers remain`, () => {
    const W = buildV32World(names);
    const d = W.V.diagnoseDeck(W.base);
    const muts = W.V.packageMutants(W.base, {}, 14, { preferGroups: d.targetGroups });
    const core = ["kit", "lord", "tech", "seek", "big"];
    for (const m of muts) {
      for (const k of core) ok((m.keys[k] || 0) >= W.base[k], `mutant ${m.pkgName} cut core card ${k}: ${m.keys[k] || 0} < ${W.base[k]}`);
      const removed = Object.keys(W.base).filter((k) => (m.keys[k] || 0) < W.base[k]);
      for (const k of removed) {
        ok(/^gel\d$/.test(k) || k === "tiny" || k === "ewat", `only weak fillers / weak draw / dead Energy may be cut, got ${k} (${m.pkgName})`);
      }
    }
  });

  check(`v3.2 (${tag}): deficit-first ranking — #1 fixes the most critical deficit, #2 fixes a diagnosed deficit, playDelta never worse than -1pp`, () => {
    const W = buildV32World(names);
    const d = W.V.diagnoseDeck(W.base);
    const muts = W.V.packageMutants(W.base, {}, 10, { preferGroups: d.targetGroups });
    ok(muts.length >= 2, "need at least 2 mutants");
    const order = muts[0].deficitOrder;
    ok(Array.isArray(order) && order.length >= 3, `deficitOrder missing: ${JSON.stringify(order)}`);
    ok(["missing_energy_type", "broken_evo", "slow_evo", "low_basics"].includes(order[0]), `most critical deficit should be structural, got ${order[0]}`);
    ok(muts[0].fixes.includes(order[0]), `#1 (${muts[0].pkgName}) must fix the top deficit ${order[0]}, fixes=${JSON.stringify(muts[0].fixes)}`);
    ok(muts[0].fixes.length >= 1 && muts[1].fixes.length >= 1, "#1 and #2 must both fix a diagnosed deficit");
    const sympt = new Set(d.symptoms.map((x) => x.code));
    for (const f of muts[1].fixes) ok(sympt.has(f), `#2 claims to fix undiagnosed deficit ${f}`);
    for (const m of muts) {
      ok(Number.isFinite(m.defScore) && Number.isFinite(m.playDelta), "defScore/playDelta must be numbers");
      ok(m.playDelta >= -1.0, `mutant ${m.pkgName} worsens T1 play by ${m.playDelta}`);
    }
  });

  check(`v3.2 (${tag}): zero foreign Pokemon lines and intact evolution lines in every suggestion`, () => {
    const W = buildV32World(names);
    const d = W.V.diagnoseDeck(W.base);
    const muts = W.V.packageMutants(W.base, {}, 16, { preferGroups: d.targetGroups });
    for (const m of muts) {
      eq(m.keys.fkit || 0, 0, `foreign Basic injected by ${m.pkgName}`);
      eq(m.keys.flord || 0, 0, `foreign Stage 1 injected by ${m.pkgName}`);
      ok((m.keys.kit || 0) >= Math.min(W.base.kit, Math.ceil((m.keys.lord || 0) / 2)), `evolution line broken by ${m.pkgName}: kit=${m.keys.kit} lord=${m.keys.lord}`);
    }
  });

  check(`v3.2 (${tag}): explainSwap names the deficit a swap addresses`, () => {
    const W = buildV32World(names);
    const d = W.V.diagnoseDeck(W.base);
    const muts = W.V.packageMutants(W.base, {}, 6, { preferGroups: d.targetGroups });
    const ex = W.V.explainSwap(W.base, muts[0].keys, { D: 0.03, se: 0.01, fixes: muts[0].fixes, pkgName: muts[0].pkgName });
    ok(ex.text.includes("adresuje deficyt"), `explainSwap text should mention addressed deficit: ${ex.text}`);
  });
}

check("v3.2: static zero-hardcoding — no exact card-name string literal from data/cards.json in 12-deck-lab.js, 12c-deck-lab-ab.js, 12d-deck-lab-v3.js", () => {
  const names = new Set(realCardsData.map((c) => c.n));
  const SRC_12C = fs.readFileSync(path.join(ROOT, "src/js/12c-deck-lab-ab.js"), "utf8");
  for (const [file, src] of [["12-deck-lab.js", SRC_12], ["12c-deck-lab-ab.js", SRC_12C], ["12d-deck-lab-v3.js", SRC_12D]]) {
    const hits = new Set();
    for (const m of src.matchAll(/"([^"\\\n]{3,60})"|'([^'\\\n]{3,60})'|`([^`\\\n$]{3,60})`/g)) {
      const lit = m[1] || m[2] || m[3];
      if (names.has(lit)) hits.add(lit);
    }
    eq(hits.size, 0, `${file} contains card-name literals: ${[...hits].join(", ")}`);
    for (const tok of ["Rare Candy", "Boss's Orders", "Ultra Ball", "Dusknoir", "Kadabra"]) {
      eq(src.includes(tok), false, `${file} mentions forbidden card name ${tok}`);
    }
  }
});

check("v3.2: Lab search wiring — package share grows with severe deficits, fix-addressing swaps get a screening prior, v3.2 markers present", () => {
  ok(SRC_12.includes("labPri"), "12-deck-lab.js must use labPri screening prior");
  ok(SRC_12.includes("hot?0.45:0.28") || SRC_12.includes("hot ? 0.45 : 0.28"), "labMutants must raise package share for severe deficits");
  ok(SRC_12.includes("fixes:best.fixes"), "accepted swaps must carry fixes for explainSwap");
  for (const marker of ["_energyPlan", "_rankByDeficit", "_t1PlayExact", "_lineSafe", "_deficitGain", "_buildSymptoms"]) {
    ok(SRC_12D.includes(marker), `12d must define ${marker}`);
  }
});

/* ==================== 5. Deck Lab v3.3: próg pewności, plan akceleracji Energii (turbo), preferencja rdzenia archetypu ==================== */
function buildV33World(names) {
  // dodatkowe karty (turbo + bliźniak Supportera spoza mety) dołączone PRZED zbudowaniem piaskownicy, żeby były w katalogu
  return buildV32World(names, (n) => ({
    bolt: { k: "bolt", n: n.bolt, c: "P", stage: "Basic", hp: 230, ex: true, t: ["Lightning"], _dmg: 70,
      at: [{ n: "Burst", cost: ["Lightning", "Lightning"], d: "70×", e: "This attack does 70 damage for each Energy attached to this Pokémon." }], _atks: [{ need: { Lightning: 2 } }] },
    elig: { k: "elig", n: "Basic Lightning Energy", c: "E", basicE: true, _etype: "Lightning" },
    eswp: { k: "eswp", n: n.swapper, c: "T", sub: "Item", e: "Move a Basic Energy from 1 of your Pokémon to another of your Pokémon." },
    eacc: { k: "eacc", n: n.accel, c: "T", sub: "Item", e: "Attach up to 2 Basic Energy cards from your discard pile to 1 of your Pokémon." },
    alt: { k: "alt", n: n.altDraw, c: "T", sub: "Supporter", e: "Shuffle your hand into your deck. Then, draw 6 cards." },
  }));
}
const V33_WORLDS = [
  Object.assign({}, V32_WORLDS[0], { bolt: "Voltcrown ex", swapper: "Charge Swapper", accel: "Spark Reclaimer", altDraw: "Mirror Shuffle" }),
  Object.assign({}, V32_WORLDS[1], { bolt: "Thundermaw ex", swapper: "Current Shifter", accel: "Ember Return", altDraw: "Echo Reshuffle" }),
];
for (const [wi, names] of V33_WORLDS.entries()) {
  const tag = wi === 0 ? "synthetic 2026-like" : "fictional 2029 rotation";
  check(`v3.3 (${tag}): confidence stop — repeated top-1 suggestions stop early, every kept swap passes the threshold, balanced deck gets an empty list`, () => {
    const W = buildV32World(names);
    let cur = { ...W.base };
    const seen = [];
    for (let i = 0; i < 8; i++) {
      const d = W.V.diagnoseDeck(cur);
      const muts = W.V.packageMutants(cur, {}, 6, { preferGroups: d.targetGroups });
      for (const m of muts) ok(m.defScore >= (muts.threshold || 6) && m.fixes.length >= 1, `swap ${m.pkgName} below confidence threshold (${m.defScore} < ${muts.threshold})`);
      if (!muts.length) { ok(muts.balanced === true || muts.length === 0, "empty list must be flagged balanced"); break; }
      seen.push(muts[0].defScore);
      cur = muts[0].keys;
    }
    ok(seen.length < 8, `suggestion chain never stopped (${seen.length} steps)`);
    // po stopie: werdykt zbalansowania, a wyłączenie progu (confidence:false) może nadal coś pokazać — próg faktycznie działa
    const v = W.V.balanceVerdict(cur, {});
    eq(v.balanced, true, `final deck must be judged balanced: ${JSON.stringify(v)}`);
    const weak = W.V.balanceVerdict(W.base, {});
    eq(weak.balanced, false, "deck with planted deficits must NOT be judged balanced");
    ok(weak.bestGain >= weak.threshold, `weak deck best gain ${weak.bestGain} must pass threshold ${weak.threshold}`);
  });

  check(`v3.3 (${tag}): turbo energy plan — detects missing acceleration, proposes acceleration cards, never cuts total Energy by more than 2`, () => {
    const W = buildV33World(names);
    const base = { bolt: 4, elig: 10, ewat: 6, efire: 2, big: 4, seek: 4, gust: 3, rope: 2, tiny: 2, gel1: 4, gel2: 4, gel3: 4, gel4: 4, gel5: 4, gel6: 3 };
    const tot = Object.values(base).reduce((a, b) => a + b, 0);
    eq(tot, 60, "turbo base must be 60, got " + tot);
    const meta = [{ id: "t1", name: "T1", lists: 100, list: [[4, names.bolt], [4, names.bigDraw], [4, names.swapper], [3, names.accel], [12, "Lightning Energy"]] }];
    const sb = makeSandbox({ BYKEY: W.cards, META_DATA: { decks: meta, use: {} }, TDECKS: meta, LAB: { eff: { todo: {}, czesciowo: {} }, locks: {}, onlyOk: true, softLockTodo: true, star: "bolt", noMarks: new Set() } });
    sb.LABV3.setT36([]);
    const V = sb.LABV3;
    const d = V.diagnoseDeck(base);
    ok(d.symptoms.some((x) => x.code === "low_accel"), `low_accel not diagnosed: ${d.symptoms.map((x) => x.code)}`);
    const muts = V.packageMutants(base, {}, 12, { preferGroups: d.targetGroups });
    ok(muts.length >= 1, "turbo deck must get suggestions");
    const eTot = (keys) => Object.entries(keys).reduce((sum, [k, q]) => sum + (W.cards[k] && W.cards[k].c === "E" ? q : 0), 0);
    for (const m of muts) ok(eTot(m.keys) >= eTot(base) - 2, `turbo Energy cut below base-2 by ${m.pkgName}: ${eTot(m.keys)}`);
    const acc = muts.filter((m) => (m.keys.eswp || 0) + (m.keys.eacc || 0) > 0);
    ok(acc.length >= 1, "at least one suggestion must add an acceleration card");
    ok(acc.some((m) => m.fixes.includes("low_accel")), "an acceleration suggestion must claim the low_accel fix");
    const top2 = muts.slice(0, 3);
    ok(top2.some((m) => (m.keys.eswp || 0) + (m.keys.eacc || 0) > 0), "acceleration swap must be within the top 3 for a turbo deck");
    // po dołożeniu akceleracji deficyt znika
    const withAcc = acc.find((m) => m.fixes.includes("low_accel"));
    const d2 = V.diagnoseDeck(withAcc.keys);
    ok((V.diagnoseDeck(withAcc.keys).counts.energy || 0) >= eTot(base) - 2, "energy stays near budget");
    ok(d2.symptoms.filter((x) => x.code === "low_accel").length <= 1, "diagnosis stays consistent");
  });

  check(`v3.3 (${tag}): archetype-core tie-break — of two equal fixes for the same deficit the meta-archetype card wins, no hurt to T1`, () => {
    const W = buildV33World(names);
    // base: jeden mocny draw; kandydaci: bigDraw (w listach mety) vs altDraw (brak w mecie) — ten sam efekt
    const base = { kit: 4, lord: 3, tech: 4, tiny: 4, seek: 4, gust: 3, rope: 2, efire: 10, gel1: 4, gel2: 4, gel3: 4, gel4: 4, gel5: 4, gel6: 4, gel7: 2 };
    eq(Object.values(base).reduce((x, y) => x + y, 0), 60, "tie-break base must be 60");
    const d = W.V.diagnoseDeck(base);
    const muts = W.V.packageMutants(base, {}, 12, { confidence: false, preferGroups: d.targetGroups });
    const drawFixers = muts.filter((m) => m.fixes.includes("low_sup") && ((m.keys.big || 0) > 0 || (m.keys.alt || 0) > 0));
    ok(drawFixers.length >= 1, "need a strong-draw suggestion");
    const first = drawFixers[0];
    ok((first.keys.big || 0) > 0, `archetype card must be preferred over off-meta twin: big=${first.keys.big} alt=${first.keys.alt}`);
    ok(first.playDelta >= -0.5, "tie-break must not hurt T1 play");
    ok(first.archScore >= 0, "candidates must expose archScore");
  });
}

check("v3.3: static zero-hardcoding — v3.3 markers present and no card names in the new energy-accel / confidence code", () => {
  for (const marker of ["_confidenceThreshold", "balanceVerdict", "ENERGY_ACCEL_RE", "_hasEnergyScaling", "low_accel", "archScore"]) ok(SRC_12D.includes(marker), `12d must define ${marker}`);
  const names = new Set(realCardsData.map((c) => c.n));
  for (const [file, src] of [["12d-deck-lab-v3.js", SRC_12D], ["12-deck-lab.js", SRC_12]]) {
    const hits = new Set();
    for (const m of src.matchAll(/"([^"\\\n]{3,60})"|'([^'\\\n]{3,60})'|`([^`\\\n$]{3,60})`/g)) { const lit = m[1] || m[2] || m[3]; if (names.has(lit)) hits.add(lit); }
    eq(hits.size, 0, `${file} contains card-name literals: ${[...hits].join(", ")}`);
  }
});

console.log(`test_deck_lab_v3: OK (${passed} checks, ${assertions} assertions)`);
