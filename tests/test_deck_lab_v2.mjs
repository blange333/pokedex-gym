// test_deck_lab_v2.mjs — unit tests for src/js/12b-deck-lab-credibility.js in Node vm (0 deps).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_PATH = path.join(ROOT, "src/js/12b-deck-lab-credibility.js");

const src = fs.readFileSync(SRC_PATH, "utf8");

// Mock card catalog with coverage levels: full / partial / raw
const MOCK_BYKEY = {
  "full-1": { key: "full-1", n: "Full Alpha", t: "Trainer", coverage: "full" },
  "full-2": { key: "full-2", n: "Full Beta", t: "Trainer", coverage: "full" },
  "full-3": { key: "full-3", n: "Full Gamma", t: "Pokemon", coverage: "full" },
  "part-1": { key: "part-1", n: "Partial Delta", t: "Trainer", coverage: "partial" },
  "raw-1":  { key: "raw-1",  n: "Raw Epsilon", t: "Trainer", coverage: "raw" },
  "raw-2":  { key: "raw-2",  n: "Raw Zeta", t: "Pokemon", coverage: "raw" },
};

const sandbox = {
  console,
  Math,
  Number,
  String,
  Array,
  Object,
  RegExp,
  Map,
  Set,
  Date,
  JSON,
  Boolean,
  isNaN,
  isFinite,
  parseInt,
  parseFloat,
  PAGES: false,
  BYKEY: MOCK_BYKEY,
  LAB: {},
  KT: { user: null },
  cardToFlow: (card) => {
    const k = typeof card === "string" ? card : card?.key;
    const c = MOCK_BYKEY[k] || card;
    if (!c) return { ok: false, status: "raw", tier: "raw", coverage: "raw" };
    if (c.coverage === "full") return { ok: true, status: "full", tier: "full", coverage: "full" };
    if (c.coverage === "partial") return { ok: false, status: "partial", tier: "partial", coverage: "partial" };
    return { ok: false, status: "raw", tier: "raw", coverage: "raw" };
  },
  esc: (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;"),
};

const ctx = vm.createContext(sandbox);
vm.runInContext(src, ctx, { filename: "12b-deck-lab-credibility.js" });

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

// Helper to build a 20-card map cleanly
function makeDeck(entries) {
  return Object.assign({}, entries);
}

// 1) labCredibility()
check("labCredibility: empty deck -> 0", () => {
  const r = ctx.labCredibility({});
  eq(r.total, 0, "empty deck total should be 0");
  eq(r.pct, 0, "empty deck pct should be 0");
});

check("labCredibility: high (>=90%)", () => {
  const deck = makeDeck({ "full-1": 18, "raw-1": 2 }); // 90%
  const r = ctx.labCredibility(deck);
  ok(r.pct >= 90, `expected pct >= 90, got ${r.pct}`);
  eq(r.grade, "high", "expected grade 'high'");
});

check("labCredibility: mid (75-89%)", () => {
  const deck = makeDeck({ "full-1": 16, "part-1": 4 }); // 80%
  const r = ctx.labCredibility(deck);
  ok(r.pct >= 75 && r.pct < 90, `expected pct in 75-89, got ${r.pct}`);
  eq(r.grade, "mid", "expected grade 'mid'");
});

check("labCredibility: low (<75%)", () => {
  const deck = makeDeck({ "full-1": 10, "raw-1": 6, "part-1": 4 }); // 50%
  const r = ctx.labCredibility(deck);
  ok(r.pct < 75, `expected pct < 75, got ${r.pct}`);
  eq(r.grade, "low", "expected grade 'low'");
});

// 2) labSwapBiasWarn()
check("labSwapBiasWarn: raw -> full triggers bias: true", () => {
  const r = ctx.labSwapBiasWarn({ "raw-1": 2 }, { "full-1": 2 });
  eq(r.bias, true, "raw -> full should warn bias: true");
});

check("labSwapBiasWarn: partial -> full triggers bias: true", () => {
  const r = ctx.labSwapBiasWarn({ "part-1": 2 }, { "full-1": 2 });
  eq(r.bias, true, "partial -> full should warn bias: true");
});

check("labSwapBiasWarn: full -> full gives bias: false", () => {
  const r = ctx.labSwapBiasWarn({ "full-1": 2 }, { "full-2": 2 });
  eq(r.bias, false, "full -> full should give bias: false");
});

// 3) labVerdict()
check("labVerdict: strong (D=0.06, se=0.015, kCands=1)", () => {
  const v = ctx.labVerdict(0.06, 0.015, 1);
  const code = typeof v === "string" ? v : v.code || v.id || v.level;
  eq(code, "strong", `expected 'strong', got ${code}`);
});

check("labVerdict: promising after multi-candidate correction (D=0.032, se=0.015, kCands=20)", () => {
  const v = ctx.labVerdict(0.032, 0.015, 20);
  const code = typeof v === "string" ? v : v.code || v.id || v.level;
  eq(code, "promising", `expected 'promising', got ${code}`);
});

check("labVerdict: noise (D=0.005, se=0.02)", () => {
  const v = ctx.labVerdict(0.005, 0.02, 1);
  const code = typeof v === "string" ? v : v.code || v.id || v.level;
  eq(code, "noise", `expected 'noise', got ${code}`);
});

check("labVerdict: regress (D=-0.05, se=0.015)", () => {
  const v = ctx.labVerdict(-0.05, 0.015, 1);
  const code = typeof v === "string" ? v : v.code || v.id || v.level;
  eq(code, "regress", `expected 'regress', got ${code}`);
});

// 4) labDiffList() and labDiffHtml()
check("labDiffList and labDiffHtml produce accurate −N× and +N×", () => {
  const deckA = { "full-1": 4, "full-2": 2, "raw-1": 1 };
  const deckB = { "full-1": 2, "full-2": 2, "full-3": 3 };
  const diff = ctx.labDiffList(deckA, deckB);
  ok(Array.isArray(diff.removed) && Array.isArray(diff.added), "diff should have removed and added arrays");
  const remSum = diff.removed.reduce((s, x) => s + (x.delta ?? x.n ?? x.count ?? 0), 0);
  const addSum = diff.added.reduce((s, x) => s + (x.delta ?? x.n ?? x.count ?? 0), 0);
  eq(remSum, 3, "expected 3 removed cards (2x full-1, 1x raw-1)");
  eq(addSum, 3, "expected 3 added cards (3x full-3)");

  const html = ctx.labDiffHtml(deckA, deckB);
  ok(typeof html === "string" && html.length > 0, "labDiffHtml should return non-empty HTML");
  ok(html.includes("−2×") && html.includes("−1×"), `expected −2× and −1× in HTML: ${html}`);
  ok(html.includes("+3×"), `expected +3× in HTML: ${html}`);
  ok(html.includes("lab-d-rem") && html.includes("lab-d-add"), "HTML should use lab-d-rem / lab-d-add classes");
});

// 5) labHasCollection()
check("labHasCollection: false when PAGES=true even if logged in", () => {
  sandbox.PAGES = true;
  sandbox.KT.user = { id: "u1", name: "Tester" };
  eq(ctx.labHasCollection(), false, "PAGES=true must disable collection");
});

check("labHasCollection: false when KT.user is missing", () => {
  sandbox.PAGES = false;
  sandbox.KT.user = null;
  eq(ctx.labHasCollection(), false, "missing KT.user must disable collection");
});

check("labHasCollection: true when PAGES=false and KT.user present", () => {
  sandbox.PAGES = false;
  sandbox.KT.user = { id: "u1", name: "Tester" };
  sandbox.KT.col = { "full-1": 4 };
  ctx.window = ctx;
  eq(ctx.labHasCollection(), true, "logged-in user on non-PAGES should enable collection");
});

console.log(`test_deck_lab_v2: OK (${passed} checks, ${assertions} assertions)`);
