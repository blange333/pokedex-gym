// anim-director-unit.mjs — szybkie testy jednostkowe UI icons i AnimDirector w Node vm (0 zależności).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const iconsSrc = fs.readFileSync(path.join(ROOT, "src/js/00b-ui-icons.js"), "utf8");
const animSrc = fs.readFileSync(path.join(ROOT, "src/js/15b-anim-director.js"), "utf8");

// Minimalny sandbox bez przeglądarki i bez AudioContext
const sandbox = {
  console,
  Map,
  Set,
  Date,
  Math,
  Number,
  String,
  Array,
  Object,
  RegExp,
  parseFloat,
  setTimeout: () => 0,
  clearTimeout: () => {},
  requestAnimationFrame: (fn) => { fn(); return 0; },
  matchMedia: () => ({ matches: false }),
  localStorage: { getItem: () => null, setItem: () => {} },
  window: {},
  GP: { speed: 1, skip: false, noFx: false, cap: "", log: [], logN: 0 },
  document: {
    documentElement: { dataset: {} },
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ style: {}, className: "", setAttribute: () => {}, remove: () => {} }),
    body: { appendChild: () => {} },
  },
};

const ctx = vm.createContext(sandbox);
vm.runInContext(iconsSrc, ctx, { filename: "00b-ui-icons.js" });
vm.runInContext(animSrc, ctx, { filename: "15b-anim-director.js" });

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}

// 1) uiIcon()
check("uiIcon returns <svg ...> for known icon", () => {
  const svg = ctx.uiIcon("play");
  assert.match(svg, /^<svg\b[^>]*>.*<\/svg>$/);
  assert.ok(svg.includes('class="ui-ico"'));
  const svgCls = ctx.uiIcon("menu", "extra");
  assert.ok(svgCls.includes('class="ui-ico extra"'));
});

check("uiIcon returns empty string for unknown icon", () => {
  assert.equal(ctx.uiIcon("nieIstnieje"), "");
  assert.equal(ctx.uiIcon(""), "");
  assert.equal(ctx.uiIcon(undefined), "");
});

// 2) gbStadType() dla wszystkich 7 typów
const stadCases = [
  [{ c: { n: "Magma Basin", e: "" } }, "fire"],
  [{ c: { n: "Ocean Basin", e: "" } }, "water"],
  [{ c: { n: "Lush Forest", e: "" } }, "grass"],
  [{ c: { n: "Mesagoza", e: "" } }, "psychic"],
  [{ c: { n: "Team Rocket Watchtower", e: "" } }, "darkness"],
  [{ c: { n: "Thunder Storm", e: "" } }, "lightning"],
  [{ c: { n: "Plain Arena", e: "Draw 1 card." } }, "neutral"],
];
for (const [st, expected] of stadCases) {
  check(`gbStadType(${expected})`, () => {
    assert.equal(ctx.gbStadType(st), expected);
  });
}
check("gbStadType returns empty string for missing stadium", () => {
  assert.equal(ctx.gbStadType(null), "");
  assert.equal(ctx.gbStadType({}), "");
});

// 3) gbHasWeakLog() z kursorem GB_LOG_SEEN i resetem po zmianie gry G
check("gbHasWeakLog detects weakness once, skips duplicates, resets on new G", () => {
  // Początkowy stan gry g1
  const g1 = { id: 1 };
  ctx.gbHpLagSync(g1);
  assert.equal(vm.runInContext("GB_LOG_SEEN", ctx), 0);

  sandbox.GP.cap = "";
  sandbox.GP.log = ["Start tury", "Atak za 120 (słabość!)"];
  sandbox.GP.logN = 2;

  assert.equal(ctx.gbHasWeakLog(), true, "powinien wykryć słabość przy pierwszym sprawdzeniu");
  assert.equal(vm.runInContext("GB_LOG_SEEN", ctx), 2);
  assert.equal(ctx.gbHasWeakLog(), false, "nie powinien dublować bez nowych wpisów");

  // Zmiana gry na g2 powinna zresetować kursor GB_LOG_SEEN
  const g2 = { id: 2 };
  ctx.gbHpLagSync(g2);
  assert.equal(vm.runInContext("GB_LOG_SEEN", ctx), 0);
  assert.equal(ctx.gbHasWeakLog(), true, "po resecie gry powinien ponownie wykryć wpis w logu");
});

// 4) gbSfx() bez AudioContext nie rzuca wyjątku
check("gbSfx('hit') and gbSfx('ko') do not throw without AudioContext", () => {
  vm.runInContext("GB_SFX.on = true;", ctx);
  assert.doesNotThrow(() => ctx.gbSfx("hit"));
  assert.doesNotThrow(() => ctx.gbSfx("ko"));
  assert.doesNotThrow(() => ctx.gbSfx("weak"));
  assert.doesNotThrow(() => ctx.gbSfx("prize"));
  assert.doesNotThrow(() => ctx.gbSfx("card"));
});

console.log(`anim-director-unit: OK (${passed} checks)`);
