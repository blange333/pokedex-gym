/* tests/test_przygoda_sync.mjs — Fast 0-browser unit test for Przygoda cross-device sync & meta doc filtering */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`  ok  ${name}`);
}

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    _raw: map,
  };
}

function stripIfPages(src) {
  return src
    .replace(/\/\* @if pages \*\//g, "")
    .replace(/\/\* @else \*\/[\s\S]*?\/\* @endif \*\//g, "")
    .replace(/\/\* @endif \*\//g, "");
}

function extractCampBlock() {
  const src = fs.readFileSync(path.join(ROOT, "src/js/13-gym-play-mp.js"), "utf8");
  const start = src.indexOf("const CAMP = {");
  const end = src.indexOf("const CAMP_TRYB=");
  assert.ok(start > 0 && end > start, "Could not locate CAMP block in 13-gym-play-mp.js");
  return stripIfPages(src.slice(start, end));
}

function makeCampCtx({ localStorageData = {}, kod = "testcode123", pages = true, store = "server", pgColImpl = null, pg2Stats = {} } = {}) {
  const ls = makeStorage(localStorageData);
  const timers = [];
  const sandbox = {
    console,
    Math,
    Object,
    Array,
    Set,
    Number,
    String,
    Boolean,
    JSON,
    Date,
    Promise,
    localStorage: ls,
    PAGES: pages,
    store,
    READY: false,
    gymOn: () => false,
    renderGym: () => {},
    pgAcc: () => Boolean(pages && kod),
    pgKodSuf: () => (kod ? "-" + kod.slice(0, 6) : ""),
    pgCol: pgColImpl || (() => ({ doc: () => ({ set: async () => ({ ok: true, ver: 1 }) }) })),
    PG2: { s: pg2Stats },
    pg2Save: () => { ls.setItem("ptcg-camp-stats-v1", JSON.stringify({ v: 1, s: sandbox.PG2.s })); },
    setTimeout: (fn) => { const id = timers.push(fn); return id; },
    clearTimeout: (id) => { if (id >= 1 && id <= timers.length) timers[id - 1] = null; },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(extractCampBlock(), ctx, { filename: "13-gym-play-mp.js#camp" });
  return {
    ctx,
    sandbox,
    ls,
    flushTimers: async () => {
      const pending = timers.splice(0, timers.length);
      for (const fn of pending) if (typeof fn === "function") await fn();
      await new Promise((r) => setImmediate(r));
    },
  };
}

await test("manifest enables przygoda2 for pages and pages-live", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "src/manifest.json"), "utf8"));
  assert.equal(manifest.targets["pages"].przygoda2, true);
  assert.equal(manifest.targets["pages-live"].przygoda2, true);
  assert.equal(manifest.targets["homelab"].przygoda2, true);
  assert.equal(manifest.targets["homelab-live"].przygoda2, true);
});

await test("campMergeData unions done across devices & difficulties without losing wins", () => {
  const { sandbox } = makeCampCtx();
  const local = { done: { "fire-1": true, "pro:fire-1": true }, stars: { fire: 1 }, stats: {} };
  const remote = { done: { "fire-2": true, "elec-1": true, "pro:elec-1": true }, stars: { fire: 0, elec: 2 }, diff: "pro" };
  const m = sandbox.campMergeData(local, remote, "");
  assert.deepEqual(Object.keys(m.done).sort(), ["elec-1", "fire-1", "fire-2", "pro:elec-1", "pro:fire-1"]);
  assert.equal(m.stars.fire, 1);
  assert.equal(m.stars.elec, 2);
  assert.equal(m.diff, "pro");
});

await test("campMergeData keeps explicit local diff and takes max of stars", () => {
  const { sandbox } = makeCampCtx();
  const m = sandbox.campMergeData(
    { done: { "fire-1": true }, stars: { fire: 3, dark: 1 } },
    { done: { "fire-1": true }, stars: { fire: 2, dark: 2 }, diff: "pro" },
    "junior"
  );
  assert.equal(m.diff, "junior");
  assert.equal(m.stars.fire, 3);
  assert.equal(m.stars.dark, 2);
});

await test("campMergeStats is non-destructive and idempotent", () => {
  const { sandbox } = makeCampCtx();
  const a = { "fire-1": { t: 2, w: 1, l: 1, r: 0, best: 6, first: 2 } };
  const b = { "fire-1": { t: 3, w: 1, l: 2, r: 1, best: 4, first: 1 }, "elec-1": { t: 1, w: 0, l: 1, r: 0, best: 0, first: 0 } };
  const ab = sandbox.campMergeStats(a, b);
  assert.deepEqual(JSON.parse(JSON.stringify(ab["fire-1"])), { t: 3, w: 1, l: 2, r: 1, best: 4, first: 1 });
  assert.deepEqual(JSON.parse(JSON.stringify(ab["elec-1"])), { t: 1, w: 0, l: 1, r: 0, best: 0, first: 0 });
  // Idempotence: merging a state with itself must not double counts
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.campMergeStats(ab, ab))), JSON.parse(JSON.stringify(ab)));
});

await test("campSyncMerge merges remote wins, updates local, and pushes missing local wins", async () => {
  const calls = [];
  const { ctx, sandbox, ls, flushTimers } = makeCampCtx({
    localStorageData: {
      "ptcg-camp-v1-testco": JSON.stringify({ v: 2, done: { "fire-1": true } }),
      "ptcg-camp-diff": "junior",
    },
    pgColImpl: () => ({
      doc: (id) => ({
        set: async (payload) => {
          calls.push({ id, payload });
          return { ok: true, ver: 4 };
        },
      }),
    }),
    pg2Stats: { "fire-1": { t: 1, w: 1, l: 0, r: 0, best: 5, first: 1 } },
  });
  sandbox.campSyncMerge({
    _meta: "camp",
    ver: 3,
    done: { "elec-1": true, "pro:fire-1": true },
    stars: { elec: 1 },
    stats: { "elec-1": { t: 2, w: 1, l: 1, r: 0, best: 7, first: 2 } },
    diff: "pro",
  });
  const camp = vm.runInContext("CAMP", ctx);
  assert.equal(camp.save.done["fire-1"], true);
  assert.equal(camp.save.done["elec-1"], true);
  assert.equal(camp.save.done["pro:fire-1"], true);
  assert.equal(camp.diff, "junior");
  assert.equal(sandbox.PG2.s["elec-1"].best, 7);
  assert.equal(sandbox.PG2.s["fire-1"].best, 5);
  await flushTimers();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].id, "__camp_progress");
  assert.equal(calls[0].payload._meta, "camp");
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0].payload.cards)), {});
  assert.equal(calls[0].payload.ver, 3);
  assert.equal(calls[0].payload.done["fire-1"], true);
  assert.equal(calls[0].payload.done["elec-1"], true);
  assert.equal(vm.runInContext("CAMP_SYNC.ver", ctx), 4);
  const persisted = JSON.parse(ls.getItem("ptcg-camp-v1-testco"));
  assert.equal(persisted.done["elec-1"], true);
  assert.equal(persisted.done["fire-1"], true);
});

await test("campSyncPush resolves 409 conflict non-destructively and retries with server ver", async () => {
  const attempts = [];
  const { ctx, sandbox } = makeCampCtx({
    localStorageData: {
      "ptcg-camp-v1-testco": JSON.stringify({ v: 2, done: { "fire-1": true } }),
    },
    pgColImpl: () => ({
      doc: (id) => ({
        set: async (payload) => {
          attempts.push({ id, payload });
          if (attempts.length === 1) {
            const err = new Error("HTTP 409");
            err.code = "conflict";
            err.deck = { _meta: "camp", ver: 5, done: { "dark-1": true }, stars: {}, stats: {}, diff: "junior" };
            throw err;
          }
          return { ok: true, ver: 6 };
        },
      }),
    }),
  });
  const ok = await sandbox.campSyncPush(false);
  assert.equal(ok, true);
  assert.equal(attempts.length, 2);
  assert.equal(attempts[1].payload.ver, 5);
  assert.equal(attempts[1].payload.done["fire-1"], true);
  assert.equal(attempts[1].payload.done["dark-1"], true);
  assert.equal(vm.runInContext("CAMP_SYNC.ver", ctx), 6);
});

await test("campSyncPush is silent no-op without code or when offline", async () => {
  const noCode = makeCampCtx({ kod: "" });
  assert.equal(await noCode.sandbox.campSyncPush(false), false);

  const offline = makeCampCtx({
    localStorageData: { "ptcg-camp-v1-testco": JSON.stringify({ v: 2, done: { "fire-1": true } }) },
    pgColImpl: () => ({ doc: () => ({ set: async () => { throw new Error("network down"); } }) }),
  });
  assert.equal(await offline.sandbox.campSyncPush(false), false);
});

await test("03-decks-store ignores __camp_progress and _meta:'camp' in lsLoad and initStore/srvRefresh", () => {
  const storeSrc = fs.readFileSync(path.join(ROOT, "src/js/03-decks-store.js"), "utf8");
  assert.match(storeSrc, /const isMetaDoc=\(id,x\)=>/);
  assert.match(storeSrc, /lsLoad\(\)\{[\s\S]*?isMetaDoc\(k,raw\[k\]\)[\s\S]*?delete raw\[k\]/);
  assert.match(storeSrc, /snap\.docs\.forEach\(d=>\{const x=d\.data\(\); if\(isMetaDoc\(d\.id,x\)\)\{/);
  assert.match(storeSrc, /snap\.docs\.forEach\(x=>\{ const v=x\.data\(\); if\(isMetaDoc\(x\.id,v\)\)\{/);

  // Directly run isMetaDoc + lsLoad logic
  const ls = makeStorage({
    "ptcg-decks": JSON.stringify({
      d1: { id: "d1", name: "Moja talia", cards: { "sv10-001": 1 } },
      __camp_progress: { name: "__camp_progress", cards: {}, _meta: "camp", done: { "fire-1": true } },
      weird: { name: "Meta", cards: {}, _meta: "camp" },
    }),
  });
  const ctx = vm.createContext({ localStorage: ls, JSON, Object });
  vm.runInContext(
    `const LS_KEY="ptcg-decks";` +
      storeSrc.match(/const isMetaDoc=[^\n]+/)[0] +
      "\n" +
      storeSrc.match(/function lsLoad\(\)[^\n]+/)[0],
    ctx
  );
  const decks = vm.runInContext("lsLoad()", ctx);
  assert.deepEqual(Object.keys(decks), ["d1"]);
});

console.log(`test_przygoda_sync: PASS (${passed} tests)`);
