/* tests/test_i18n_en.mjs — Unit test for English i18n layer (00c-i18n.js + dex/gym/modes/flow) */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const JS_DIR = path.resolve(__dirname, "../src/js");

const CORE_FILE = path.join(JS_DIR, "00c-i18n.js");
const DICT_FILES = [
  "00c-i18n-dex.js",
  "00c-i18n-gym.js",
  "00c-i18n-modes.js",
  "00c-i18n-flow.js"
];

let assertions = 0;
function check(fn) {
  fn();
  assertions++;
}

// 1. Require core + all 4 dictionary files
check(() => assert.ok(fs.existsSync(CORE_FILE), `Missing core file: ${CORE_FILE}`));
for (const name of DICT_FILES) {
  const full = path.join(JS_DIR, name);
  check(() => assert.ok(fs.existsSync(full), `Missing dictionary file: ${full}`));
}

// 2. Load into isolated Node vm context (no browser required)
const sandbox = {
  console,
  S: { lang: "pl" },
  document: undefined
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
const ctx = vm.createContext(sandbox);

function loadScript(filePath) {
  const code = fs.readFileSync(filePath, "utf8");
  vm.runInContext(code, ctx, { filename: filePath });
}

loadScript(CORE_FILE);

// Capture every registered pattern so we can verify no regex throws
const capturedPatterns = [];
const origAdd = ctx.I18N_ADD;
ctx.I18N_ADD = function (exactObj, patternArr) {
  if (Array.isArray(patternArr)) {
    for (const item of patternArr) {
      if (Array.isArray(item) && item.length >= 2) {
        capturedPatterns.push(item);
      }
    }
  }
  return origAdd(exactObj, patternArr);
};

for (const name of DICT_FILES) {
  loadScript(path.join(JS_DIR, name));
}

// 3. Stats check
const stats = ctx.I18N_STATS();
check(() => assert.ok(stats.exact >= 400, `Expected exact >= 400, got ${stats.exact}`));
check(() => assert.ok(stats.patterns >= 20, `Expected patterns >= 20, got ${stats.patterns}`));

// 4. PL mode must be 100% no-op
ctx.S.lang = "pl";
check(() => assert.equal(ctx.I18N_IS_EN(), false));
check(() => assert.equal(ctx.I18N_T("Filtry"), "Filtry"));
check(() => assert.equal(ctx.I18N_T("Filtry", "Custom"), "Filtry"));
check(() => assert.equal(ctx.I18N_T("Każdy status"), "Każdy status"));

// 5. EN mode translates exact strings
ctx.S.lang = "en";
check(() => assert.equal(ctx.I18N_IS_EN(), true));
check(() => assert.equal(ctx.I18N_T("Filtry"), "Filters"));
check(() => assert.equal(ctx.I18N_T("Filtry", "Custom"), "Custom"));

// 6. Pattern & exact translations across domains
// Pokédex
check(() => {
  const out = ctx.I18N_TR("Filtry");
  assert.equal(out, "Filters");
});

// Gym
check(() => {
  const out = ctx.I18N_TR("Tura 3");
  assert.notEqual(out, "Tura 3", `Expected translation for "Tura 3"`);
  assert.match(out, /Turn 3/i);
});

// Adventure (Przygoda)
check(() => {
  const out = ctx.I18N_TR("Odznaki: 2/4");
  assert.notEqual(out, "Odznaki: 2/4", `Expected translation for "Odznaki: 2/4"`);
  assert.match(out, /Badges: 2\/4/i);
});

// Accounts (Konta)
check(() => {
  const candidates = ["Konta", "Profil", "Zaloguj", "Ustawienia"];
  const translated = candidates.map((s) => ctx.I18N_TR(s));
  assert.ok(
    translated.some((out, i) => out !== candidates[i]),
    `Expected at least one Accounts label to translate: ${JSON.stringify(translated)}`
  );
});

// CardFlow (#flow)
const flowSamples = [
  ["BRAMKA — jeśli:", "GATE — if:"],
  ["❓ BRAMKA — jeśli:", "❓ GATE — if:"],
  ["Warunek zagrania: ten Pokémon", "Play condition: ten Pokémon"],
  ["Nie kumuluje się", "Does not stack"],
  ["Wypróbuj kartę", "Try card"],
  ["Uwagi", "Notes"],
  ["Zgłoś", "Submit"],
  ["Każdy status", "Any status"],
  ["Pełny", "Full"],
  ["Częściowy", "Partial"],
  ["Stos", "Stack"],
  ["Graf", "Graph"],
  ["Tekst", "Text"],
  ["Klocki", "Blocks"],
  ["Obrażenia: Aktywny rywala", "Damage: Aktywny rywala"],
  ["Lecz: Twój Aktywny", "Heal: Twój Aktywny"],
  ["Dobierz: 3 karty", "Draw: 3 karty"],
  ["Przetasuj: ręka → Twoja talia", "Shuffle: ręka → Twoja talia"],
  ["Znaczniki obrażeń: Aktywny rywala", "Damage counters: Aktywny rywala"],
  ["5 kart", "5 cards"]
];
for (const [src, expected] of flowSamples) {
  check(() => assert.equal(ctx.I18N_TR(src), expected, `I18N_TR(${JSON.stringify(src)})`));
}

// Preserves leading/trailing whitespace
check(() => assert.equal(ctx.I18N_TR("  BRAMKA — jeśli:  "), "  GATE — if:  "));

// 7. No regex in PATTERNS throws on test inputs
const probeInputs = [
  "",
  "Filtry",
  "Tura 3",
  "Odznaki: 2/4",
  "BRAMKA — jeśli:",
  "Obrażenia: 120+",
  "Przetasuj: ręka → talia",
  "5 kart",
  "a".repeat(200),
  "zażółć gęślą jaźń 123 → ← 🔥"
];
check(() => {
  assert.ok(capturedPatterns.length >= 20, `Expected capturedPatterns >= 20, got ${capturedPatterns.length}`);
  for (let i = 0; i < capturedPatterns.length; i++) {
    const [re, rep] = capturedPatterns[i];
    assert.ok(re instanceof RegExp || Object.prototype.toString.call(re) === "[object RegExp]", `Pattern #${i} is not a RegExp`);
    for (const s of probeInputs) {
      re.test(s);
      s.replace(re, rep);
    }
  }
});

// 8. 100% EN coverage guard: campaign.json (all Polish strings), whitespace/multiline, new Przygoda badges
const campPath = path.resolve(__dirname, "../data/campaign.json");
if (fs.existsSync(campPath)) {
  const campData = JSON.parse(fs.readFileSync(campPath, "utf8"));
  const PL_DIAC = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
  const campMissed = [];
  (function walkCamp(o) {
    if (typeof o === "string") {
      if (PL_DIAC.test(o) && PL_DIAC.test(ctx.I18N_TR(o))) campMissed.push(o);
    } else if (Array.isArray(o)) o.forEach(walkCamp);
    else if (o && typeof o === "object") Object.values(o).forEach(walkCamp);
  })(campData);
  check(() => assert.equal(campMissed.length, 0, `Untranslated campaign.json strings: ${campMissed.slice(0, 5).join(" | ")}`));
}
check(() => assert.equal(ctx.I18N_TR("Walka 2/3"), "Battle 2/3"));
check(() => assert.equal(ctx.I18N_TR("LIDER SALI"), "GYM LEADER"));
check(() => assert.equal(ctx.I18N_TR("MISTRZ LIGI"), "LEAGUE CHAMPION"));
check(() => assert.equal(ctx.I18N_TR("Wypróbuj\n   kartę"), "Try card"));
check(() => assert.equal(ctx.I18N_TR("Uwagi\nZgłoś"), "Notes\nSubmit"));

console.log(`PASS test_i18n_en.mjs: ${assertions} assertions, exact=${stats.exact}, patterns=${stats.patterns}`);
