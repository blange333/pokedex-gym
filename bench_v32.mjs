// bench_v32.mjs — rzetelny, nisko-szumowy benchmark Deck Lab (v3.1 vs v3.2): winrate przed/po top-5, T1 play%, addCore, obce linie, ACE, linie ewolucyjne.
// Uruchomienie (pod flock + straż): ./run_bench.sh <label> <siteDir> [--n=36]
// Opcje: --site=DIR --label=NAZWA --n=36 --steps=5 --threads=1 --decks=a,b --skip-sim --before-from=plik.json --out=plik.json
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { BENCH_DECKS } from "./bench_decks.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dir = path.dirname(__filename);
const argv = process.argv.slice(2);
const arg = (n, d) => { const a = argv.find((x) => x.startsWith("--" + n + "=")); return a ? a.split("=").slice(1).join("=") : d; };
const SITE = path.resolve(arg("site", __dir));
const LABEL = arg("label", "run");
const NPAIR = Math.max(4, parseInt(arg("n", "36"), 10) || 36);
const STEPS = Math.max(1, parseInt(arg("steps", "5"), 10) || 5);
const THREADS = Math.max(1, Math.min(2, parseInt(arg("threads", "1"), 10) || 1));
const OPPS = [0, 1, 2, 3]; // 4 najpopularniejsze talie lidera (TDECKS), poziom domyślny = "normalny" (lider)
const SEED_BASE = parseInt(arg("seed", "424242"), 10) || 424242;
const OUT = arg("out", path.join(__dir, "bench_out", LABEL + ".json"));

function loadPage(siteDir) {
  const file = path.join(siteDir, "index.html");
  const html = fs.readFileSync(file, "utf8");
  const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const app = blocks.sort((a, b) => b.length - a.length)[0];
  const h = {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => "";
      if (k === "length") return 0;
      if (k === Symbol.iterator) return function* () {};
      if (k === "then") return undefined;
      return D;
    },
    apply() { return D; },
    construct() { return D; },
    set() { return true; },
    has() { return true; },
  };
  const D = new Proxy(function () {}, h);
  const BASE = path.resolve(siteDir);
  const fetchF = (u) => {
    u = String(u).replace(/^\.?\//, "").split("?")[0];
    const p = path.resolve(BASE, u);
    if ((p !== BASE && !p.startsWith(BASE + path.sep)) || !fs.existsSync(p)) {
      return Promise.resolve({ ok: false, status: 404, json: async () => null, text: async () => "" });
    }
    const t = fs.readFileSync(p, "utf8");
    return Promise.resolve({ ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t });
  };
  const ls = { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
  const ctx = {
    console: { log() {}, warn() {}, error() {}, info() {} },
    setTimeout: (f, ms) => setTimeout(f, Math.min(ms || 0, 50)),
    clearTimeout,
    setInterval: () => 0,
    clearInterval() {},
    requestAnimationFrame: () => 0,
    fetch: fetchF,
    localStorage: ls,
    sessionStorage: ls,
    navigator: D,
    location: { hash: "", href: "http://x/", search: "", pathname: "/", origin: "http://x" },
    history: { replaceState() {}, pushState() {} },
    document: new Proxy({}, {
      get: (t, k) => (k === "readyState" ? "complete" : k === "querySelectorAll" || k === "getElementsByTagName" ? () => [] : k === "cookie" ? "" : D),
      set: () => true,
    }),
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    getComputedStyle: () => D,
    innerWidth: 1200,
    innerHeight: 800,
    Math, Date, JSON, Promise, URL, URLSearchParams, TextEncoder, TextDecoder, Intl,
    structuredClone, performance, Blob: D, Worker: D,
  };
  for (const k of [
    "IntersectionObserver", "ResizeObserver", "MutationObserver", "Image", "Audio",
    "HTMLElement", "Element", "Node", "Event", "CustomEvent", "DOMParser",
    "alert", "confirm", "prompt", "scrollTo", "open", "print", "CSS",
    "visualViewport", "screen", "speechSynthesis", "Option",
  ]) ctx[k] = D;
  ctx.window = ctx;
  ctx.self = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(app, ctx, { filename: "index.html" });
  return ctx;
}

async function waitReady(ctx) {
  for (let i = 0; i < 400; i++) {
    if (vm.runInContext("typeof READY !== 'undefined' && READY === true", ctx)) break;
    await new Promise((r) => setTimeout(r, 25));
  }
  await vm.runInContext("labLoadEff()", ctx);
  await vm.runInContext("LABV3.loadMeta36()", ctx);
}


if (!isMainThread) {
  (async () => {
    const ctx = loadPage(workerData.site);
    await waitReady(ctx);
    vm.runInContext(`
      globalThis.__evalDeck = function(spec, oppIndices, nPerOpp, seedBase) {
        const out = {};
        const dA = { id: "bench", name: spec.name || "Bench", cards: labToPids(spec.keys), star: spec.star || null };
        const sA = duelSide(dA);
        for (const oi of oppIndices) {
          const sB = duelSide(tdDeck(oi));
          const arr = [];
          for (let j = 0; j < nPerOpp; j++) {
            const seed = seedBase + oi * 104729 + j * 7919;
            try { const g = duelGame(sA, sB, seed); arr.push(g.w === 0 ? 1 : g.w < 0 ? 0.5 : 0); } catch (e) { arr.push(null); }
          }
          out[oi] = arr;
        }
        return out;
      };
    `, ctx);
    parentPort.on("message", (msg) => {
      const { id, spec, oppIndices, nPerOpp, seedBase } = msg;
      ctx.__SPEC = spec; ctx.__OI = oppIndices;
      const res = vm.runInContext(`globalThis.__evalDeck(__SPEC, __OI, ${nPerOpp}, ${seedBase})`, ctx);
      parentPort.postMessage({ id, res });
    });
    parentPort.postMessage({ ready: true });
  })();
} else {
  main().catch((e) => { console.error("BENCH ERROR:", e); process.exit(1); });
}

async function runPool(tasks) {
  const workers = [];
  await Promise.all(Array.from({ length: Math.min(THREADS, tasks.length) }, () => new Promise((resolve, reject) => {
    const w = new Worker(__filename, { workerData: { site: SITE }, argv: process.argv.slice(2) });
    w.once("message", (m) => (m && m.ready ? resolve() : reject(new Error("worker not ready"))));
    w.once("error", reject);
    workers.push(w);
  })));
  const results = new Map();
  let idx = 0;
  await Promise.all(workers.map((w) => new Promise((resolve) => {
    const next = () => {
      if (idx >= tasks.length) return resolve();
      const t = tasks[idx++];
      const onMsg = (m) => { if (m.id === t.id) { w.off("message", onMsg); results.set(t.id, m.res); console.log("  sim done", t.id); next(); } };
      w.on("message", onMsg);
      w.postMessage({ id: t.id, spec: t.spec, oppIndices: OPPS, nPerOpp: NPAIR, seedBase: SEED_BASE });
    };
    next();
  })));
  await Promise.all(workers.map((w) => w.terminate()));
  return results;
}

function stats(resB, resA, oppW) {
  let mB = 0, mA = 0, D = 0, V = 0, n = 0;
  const perOpp = [];
  for (const ow of oppW) {
    const b = resB[ow.oi] || [], a = resA[ow.oi] || [];
    const m = Math.min(a.length, b.length);
    let sb = 0, sa = 0, s = 0, s2 = 0, c = 0;
    for (let j = 0; j < m; j++) {
      if (a[j] == null || b[j] == null) continue;
      sb += b[j]; sa += a[j]; const d = a[j] - b[j]; s += d; s2 += d * d; c++;
    }
    const wb = c ? sb / c : 0, wa = c ? sa / c : 0, dm = c ? s / c : 0;
    const va = c > 1 ? Math.max(0, s2 / c - dm * dm) / (c - 1) : 0;
    mB += ow.w * wb; mA += ow.w * wa; D += ow.w * dm; V += ow.w * ow.w * va; n += c;
    perOpp.push({ name: ow.name, before: +(wb * 100).toFixed(1), after: +(wa * 100).toFixed(1) });
  }
  const se = Math.sqrt(V);
  return { before: +(mB * 100).toFixed(1), after: +(mA * 100).toFixed(1), deltaPp: +(D * 100).toFixed(1), se95pp: +(1.96 * se * 100).toFixed(1), games: n, perOpp };
}

async function main() {
  const t0 = performance.now();
  const only = arg("decks", "");
  const cfgs = BENCH_DECKS.filter((d) => !only || only.split(",").includes(d.id));
  const ctx = loadPage(SITE);
  await waitReady(ctx);
  const tdecks = vm.runInContext("TDECKS.map((d,i)=>({i,name:d.name,lists:parseInt(d.lists,10)||1}))", ctx);
  const t36 = JSON.parse(fs.readFileSync(path.join(SITE, "data/talie-36-limitless.json"), "utf8")).decks;
  vm.runInContext(String.raw`
    globalThis.__names = new Map();
    for (const c of CARDS) { const n = String(c.n||"").trim(); if (!__names.has(n)) __names.set(n, c); }
    globalThis.__resolve = function(list){
      const nameMap = new Map();
      const score = c => (c.basicE ? 10 : 0) + (c.e ? 4 : 0) + ((c.ab && c.ab.length) ? 3 : 0) + ((c.at && c.at.length) ? 2 : 0) + (c.hp ? 1 : 0);
      for (const c of CARDS) { const nm = String(c.n||"").trim().toLowerCase().replace(/’/g,"'"); const prev = nameMap.get(nm); if (!prev || score(c) > score(BYKEY[prev])) nameMap.set(nm, c.k); }
      const keys = {}, missing = [];
      for (const [qty, rawName, code, num] of list) {
        let k = null;
        if (code && num && typeof findPid === "function") { const pid = findPid(rawName, code, num); if (pid && PRINTS[pid]) k = PRINTS[pid].k; }
        if (!k) { const alias = String(rawName).trim().replace(/^(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy$/i, "Basic $1 Energy"); k = nameMap.get(alias.toLowerCase().replace(/’/g,"'")) || nameMap.get(String(rawName).toLowerCase().replace(/’/g,"'")); }
        if (!k) { missing.push(rawName); continue; }
        keys[k] = (keys[k] || 0) + qty;
      }
      return { keys, missing };
    };
    globalThis.__root = function(c){ let g = 0; while (c && c.ev && g++ < 5) { const p = __names.get(c.ev); if (!p) break; c = p; } return c ? c.n : ""; };
    globalThis.__byName = function(keys){ const o = {}; for (const [k,q] of Object.entries(keys)) if (q>0&&BYKEY[k]) o[BYKEY[k].n] = (o[BYKEY[k].n]||0)+q; return o; };
    globalThis.__energyInfo = function(keys){ let tot=0; const by={}; for (const [k,q] of Object.entries(keys)) { const c=BYKEY[k]; if(!c||q<=0||c.c!=="E") continue; tot+=q; const t = c.basicE ? String(c.n).replace(/^Basic /,"").replace(/ Energy$/,"") : "special"; by[t]=(by[t]||0)+q; } return {tot, by}; };
    globalThis.__brokenEvo = function(keys){ const nm = __byName(keys); const out = []; for (const n of Object.keys(nm)) { const c = __names.get(n); if (c && c.c==="P" && c.ev && !(nm[c.ev] > 0)) out.push(n); } return out; };
    globalThis.__cands = function(cfg, K){
      const res = __resolve(cfg.list); const base = res.keys;
      LAB.base = { ...base }; LAB.name = cfg.id; LAB.onlyOk = true; LAB.softLockTodo = true; LAB.bold = 2;
      LAB.cats = new Set(LAB_CATS.map(x => x[0])); LAB.noMarks = new Set();
      LAB.star = Object.keys(base).find(k => BYKEY[k] && BYKEY[k].n === cfg.starName) || null;
      LAB.locks = {}; labLockLine(); const defaultLocks = { ...LAB.locks };
      const dg = LABV3.diagnoseDeck(base); const sl = LABV3.softLockTodo(base, defaultLocks); const pr = LABV3.metaPrior(base);
      const muts = LABV3.packageMutants(base, sl.locks, K, { prior: pr, onlyOk: true, catOk: labCatOk, markOk: labMarkOk, preferGroups: dg.targetGroups });
      return muts.map((m, i) => { const df = labDiffList(base, m.keys); return { rank: i + 1, fixes: m.fixes, keys: m.keys, group: m.group, pkg: m.pkgName, rem: df.removed.map(x => [x.delta, x.name]), add: df.added.map(x => [x.delta, x.name]) }; });
    };
    globalThis.__analyze = function(cfg, refList, steps){
      const res = __resolve(cfg.list); if (res.missing.length) throw new Error(cfg.id + " missing: " + res.missing.join(", "));
      const base = res.keys; const refKeys = __resolve(refList).keys;
      LAB.base = { ...base }; LAB.name = cfg.id; LAB.onlyOk = true; LAB.softLockTodo = true; LAB.bold = 2;
      LAB.cats = new Set(LAB_CATS.map(x => x[0])); LAB.noMarks = new Set();
      LAB.star = Object.keys(base).find(k => BYKEY[k] && BYKEY[k].n === cfg.starName) || null;
      LAB.locks = {}; labLockLine(); const defaultLocks = { ...LAB.locks };
      const norm = s => String(s||"").replace(/^(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy$/i, "Basic $1 Energy");
      const weak = new Set(cfg.weakFillerNames.map(norm)), core = new Set(cfg.missingCoreNames.map(norm));
      let cur = { ...base }; const seq = []; const used = new Set();
      const diagB = LABV3.diagnoseDeck(base);
      for (let step = 0; step < steps; step++) {
        const dg = LABV3.diagnoseDeck(cur); const sl = LABV3.softLockTodo(cur, defaultLocks); const pr = LABV3.metaPrior(cur);
        const muts = LABV3.packageMutants(cur, sl.locks, 12, { prior: pr, onlyOk: true, catOk: labCatOk, markOk: labMarkOk, preferGroups: dg.targetGroups });
        const ch = muts.find(m => !used.has(m.pkg)) || muts[0]; if (!ch) break; used.add(ch.pkg);
        const df = labDiffList(cur, ch.keys);
        seq.push({ group: ch.group, pkg: ch.pkgName, rem: df.removed.map(x => [x.delta, x.name]), add: df.added.map(x => [x.delta, x.name]), symptomsBefore: dg.symptoms.map(s => s.code), defScore: ch.defScore, fixes: ch.fixes, playDelta: ch.playDelta, stop: ch.stop || null });
        cur = ch.keys;
      }
      const diagA = LABV3.diagnoseDeck(cur);
      const df = labDiffList(base, cur);
      const baseNames = __byName(base), refNames = __byName(refKeys);
      const knownRoots = new Set(); for (const n of [...Object.keys(baseNames), ...Object.keys(refNames)]) { const c = __names.get(n); if (c && c.c === "P") knownRoots.add(__root(c)); }
      let foreign = 0, addTot = 0, addCore = 0, remWeak = 0, remGood = 0, remTot = 0;
      for (const x of df.added) { addTot += x.delta; if (core.has(norm(x.name))) addCore += x.delta; const c = __names.get(x.name); if (c && c.c === "P" && !knownRoots.has(__root(c))) foreign += x.delta; }
      for (const x of df.removed) { remTot += x.delta; if (weak.has(norm(x.name))) remWeak += x.delta; else remGood += x.delta; }
      let aceDropped = 0; for (const [k,q] of Object.entries(base)) { const c = BYKEY[k]; if (c && c.ace && q>0 && !((cur[k]||0)>0)) aceDropped++; }
      const brB = __brokenEvo(base), brA = __brokenEvo(cur);
      return {
        id: cfg.id, beforeKeys: base, afterKeys: cur, starKey: LAB.star, refKeys, refStarKey: Object.keys(refKeys).find(k => BYKEY[k] && BYKEY[k].n === cfg.starName) || LAB.star,
        steps: seq, symptomsBefore: diagB.symptoms.map(s => s.code), symptomsAfter: diagA.symptoms.map(s => s.code),
        playBefore: diagB.hand.playablePct, playAfter: diagA.hand.playablePct,
        addTot, addCore, remTot, remWeak, remGood, foreign, aceDropped, brokenBefore: brB.length, brokenAfter: brA.length, newBroken: brA.filter(n => !brB.includes(n)),
        energyBefore: __energyInfo(base), energyAfter: __energyInfo(cur),
        removed: df.removed.map(x => [x.delta, x.name]), added: df.added.map(x => [x.delta, x.name]),
      };
    };
  `, ctx);

  const udf = arg("userdeck", "");
  if (udf) {
    // tryb diagnozy talii użytkownika (tylko odczyt eksportu partii): top-N kolejnych sugestii + diagnoza przed/po, bez nazw kart w kodzie
    const ex = JSON.parse(fs.readFileSync(udf, "utf8"));
    ctx.__UD = { noconf: argv.includes("--noconf"), id: ex.talia_gracza || "user", list: (ex.talia_gracza_lista || []).map((x) => [x.k, x.ile]), steps: STEPS };
    const r = vm.runInContext(`(function(){
      const keys = {}; for (const [k,q] of __UD.list) if (BYKEY[k]) keys[k] = (keys[k]||0) + q;
      const tot = Object.values(keys).reduce((a,b)=>a+b,0);
      let star = null, bh = -1; for (const k of Object.keys(keys)) { const c = BYKEY[k]; if (c && c.c==="P" && (c.ex||c.mega) && (c.hp||0) > bh) { bh = c.hp||0; star = k; } }
      LAB.base = { ...keys }; LAB.name = __UD.id; LAB.onlyOk = true; LAB.softLockTodo = true; LAB.bold = 2;
      LAB.cats = new Set(LAB_CATS.map(x => x[0])); LAB.noMarks = new Set(); LAB.star = star; LAB.locks = {}; labLockLine(); const dl = { ...LAB.locks };
      const fx = (keysX) => { const o = {}; for (const [k,q] of Object.entries(keysX)) o[k] = q; return o; };
      const diag = (kk) => { const d = LABV3.diagnoseDeck(kk); return { symptoms: d.symptoms.map(s => s.code), play: d.hand.playablePct, energy: d.counts.energy, accel: d.counts, verdict: LABV3.balanceVerdict(kk, dl) }; };
      const out = { total: tot, star: star && BYKEY[star].n, before: diag(keys), steps: [] };
      let cur = { ...keys };
      for (let i = 0; i < __UD.steps; i++) {
        const dg = LABV3.diagnoseDeck(cur); const sl = LABV3.softLockTodo(cur, dl); const pr = LABV3.metaPrior(cur);
        const muts = LABV3.packageMutants(cur, sl.locks, 12, { confidence: !__UD.noconf, prior: pr, onlyOk: true, catOk: labCatOk, markOk: labMarkOk, preferGroups: dg.targetGroups });
        const ch = muts[0]; if (!ch) { out.stop = { at: i + 1, balanced: !!muts.balanced, threshold: muts.threshold }; break; }
        const df = labDiffList(cur, ch.keys);
        out.steps.push({ group: ch.group, def: ch.defScore, fixes: ch.fixes, rem: df.removed.map(x => [x.delta, x.name]), add: df.added.map(x => [x.delta, x.name]), sym: dg.symptoms.map(s => s.code) });
        cur = ch.keys;
      }
      out.after = diag(cur); out.afterKeys = cur; out.beforeKeys = keys;
      return out;
    })()`, ctx);
    console.log(JSON.stringify({ total: r.total, star: r.star, before: r.before, stop: r.stop || null, steps: r.steps, after: r.after }, null, 1));
    if (!argv.includes("--skip-sim")) {
      const tdx = tdecks.filter((d) => OPPS.includes(d.i)); const totL = tdx.reduce((s, d) => s + d.lists, 0) || 1;
      const ow = tdx.map((d) => ({ oi: d.i, name: d.name, w: d.lists / totL }));
      const sim = await runPool([{ id: "ub", spec: { name: "ub", keys: r.beforeKeys } }, { id: "ua", spec: { name: "ua", keys: r.afterKeys } }]);
      const st = stats(sim.get("ub"), sim.get("ua"), ow);
      console.log("SIM userdeck:", st.before + "% -> " + st.after + "% (" + st.deltaPp + " pp ±" + st.se95pp + ")");
    }
    return;
  }
  const reports = [];
  for (const cfg of cfgs) {
    const ref = t36.find((d) => d.id === cfg.refId); if (!ref) throw new Error("brak ref " + cfg.refId);
    ctx.__CFG = cfg; ctx.__REF = ref.list; ctx.__STEPS = STEPS;
    const r = vm.runInContext("globalThis.__analyze(__CFG, __REF, __STEPS)", ctx);
    reports.push(r);
    console.log(`[${r.id}] play ${r.playBefore}->${r.playAfter} addCore ${r.addCore}/${r.addTot} remWeak ${r.remWeak}/${r.remTot} foreign=${r.foreign} aceDropped=${r.aceDropped} newBroken=${r.newBroken.length}`);
    for (const s of r.steps) console.log(`   ${s.group} def=${s.defScore} fx=${(s.fixes||[]).join("+")} sym=${s.symptomsBefore.join("+")}: -[${s.rem.map((x) => x.join("x ")).join(", ")}] +[${s.add.map((x) => x.join("x ")).join(", ")}]`);
  }

  const K = parseInt(arg("cands", "0"), 10) || 0;
  if (K > 0) {
    const out = [];
    const tasks = [];
    for (const cfg of cfgs) {
      ctx.__CFG = cfg; ctx.__K = K;
      const cs = vm.runInContext("globalThis.__cands(__CFG, __K)", ctx);
      const rep = reports.find((r) => r.id === cfg.id);
      tasks.push({ id: cfg.id + ":base", spec: { name: cfg.id, keys: rep.beforeKeys, star: rep.starKey } });
      for (const c of cs) tasks.push({ id: cfg.id + ":c" + c.rank, spec: { name: cfg.id + c.rank, keys: c.keys, star: rep.starKey } });
      out.push({ id: cfg.id, cs });
    }
    const tdx = tdecks.filter((d) => OPPS.includes(d.i)); const totL = tdx.reduce((s, d) => s + d.lists, 0) || 1;
    const ow = tdx.map((d) => ({ oi: d.i, name: d.name, w: d.lists / totL }));
    if (argv.includes("--skip-sim")) {
      for (const o of out) { console.log("== " + o.id); for (const c of o.cs) console.log(`  #${c.rank} [${c.group}] -[${c.rem.map((x) => x.join("x ")).join(", ")}] +[${c.add.map((x) => x.join("x ")).join(", ")}] fixes=${(c.fixes || []).join(",")}`); }
      return;
    }
    console.log(`CANDS: ${tasks.length} talii x ${OPPS.length} x ${NPAIR}`);
    const sim = await runPool(tasks);
    for (const o of out) {
      console.log(`== ${o.id}`);
      for (const c of o.cs) {
        const st = stats(sim.get(o.id + ":base"), sim.get(o.id + ":c" + c.rank), ow);
        c.delta = st.deltaPp; c.se = st.se95pp; delete c.keys;
        console.log(`  #${c.rank} ${st.deltaPp >= 0 ? "+" : ""}${st.deltaPp} (±${st.se95pp}) [${c.group}] -[${c.rem.map((x) => x.join("x ")).join(", ")}] +[${c.add.map((x) => x.join("x ")).join(", ")}]`);
      }
    }
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    return;
  }
  let prevBefore = null;
  const bf = arg("before-from", "");
  if (bf && fs.existsSync(bf)) prevBefore = JSON.parse(fs.readFileSync(bf, "utf8"));
  const oppRaw = tdecks.filter((d) => OPPS.includes(d.i));
  const tot = oppRaw.reduce((s, d) => s + d.lists, 0) || 1;
  const oppW = oppRaw.map((d) => ({ oi: d.i, name: d.name, w: d.lists / tot }));
  if (!argv.includes("--skip-sim")) {
    const tasks = [];
    for (const r of reports) {
      const pb = prevBefore && prevBefore.decks.find((d) => d.id === r.id && d.nPair === NPAIR && JSON.stringify(d.beforeKeys) === JSON.stringify(r.beforeKeys) && (prevBefore.seed || 424242) === SEED_BASE);
      if (pb && pb.simBefore) r.simBefore = pb.simBefore;
      else tasks.push({ id: r.id + ":before", spec: { name: r.id + "-before", keys: r.beforeKeys, star: r.starKey } });
      tasks.push({ id: r.id + ":after", spec: { name: r.id + "-after", keys: r.afterKeys, star: r.starKey } });
    }
    console.log(`Sim: ${tasks.length} talii x ${OPPS.length} rywali x ${NPAIR} partii = ${tasks.length * OPPS.length * NPAIR} (wątki: ${THREADS})`);
    const ts = performance.now();
    const sim = await runPool(tasks);
    for (const r of reports) {
      if (sim.get(r.id + ":before")) r.simBefore = sim.get(r.id + ":before");
      r.simAfter = sim.get(r.id + ":after");
      r.nPair = NPAIR;
      r.stats = stats(r.simBefore, r.simAfter, oppW);
      console.log(`SIM ${r.id}: ${r.stats.before}% -> ${r.stats.after}%  (${r.stats.deltaPp >= 0 ? "+" : ""}${r.stats.deltaPp} pp ±${r.stats.se95pp})`);
    }
    console.log("Sim ms", Math.round(performance.now() - ts));
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ label: LABEL, seed: SEED_BASE, generatedAt: new Date().toISOString(), site: SITE, nPair: NPAIR, steps: STEPS, opponents: oppW, decks: reports }, null, 1));
  const ds = reports.filter((r) => r.stats);
  if (ds.length) {
    const mean = ds.reduce((s, r) => s + r.stats.deltaPp, 0) / ds.length;
    console.log(`ŚREDNIA delta: ${mean.toFixed(2)} pp; na plusie: ${ds.filter((r) => r.stats.deltaPp > 0).length}/${ds.length}; wyraźny plus (>2pp): ${ds.filter((r) => r.stats.deltaPp > 2).length}`);
  }
  console.log("Zapisano", OUT, Math.round(performance.now() - t0), "ms");
}
