// test_ml_polnet_3c.mjs — weryfikacja Paczki 3C (POL_NET w sqBeam)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
process.env.SITE = process.env.SITE || ROOT;
const { loadPage, ev, ready } = require("./flow-node.js");

const POL_JSON = "/home/blange/lab/pol-net-v1/pol_net_v1.json";
const DATASET = "/home/blange/docker/karty/dane/lab/boty/sp/pol-a2-4000.jsonl";
const TRAIN_PY_DIR = "/home/blange/docker/karty/lab/ml";

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAIL: " + msg);
}

function runGame(ctx, ta, tb, seed, polV, collectLog = false) {
  ctx.__ARG = { ta, tb, seed, polV, collectLog };
  return ev(ctx, `(() => {
    const { ta, tb, seed, polV, collectLog } = __ARG;
    const mk = (ti) => {
      const s = duelSide(tdDeck(ti));
      s.W = Object.assign(botLvlW("trudny"), { polV });
      if (typeof PLANY !== "undefined" && TDECKS[ti] && PLANY[TDECKS[ti].id]) s.PLAN = PLANY[TDECKS[ti].id];
      s.look = 1;
      return s;
    };
    const L = collectLog ? [] : null;
    const log = collectLog ? { push(x) { L.push(String(x)); } } : null;
    const t0 = performance.now();
    const g = makeGame(mk(ta), mk(tb), seed, log);
    let turns = 0;
    if (!g.over) {
      for (const p of g.P) g.setupSide(p);
      g.finishSetup();
      while (!g.over) {
        g.startTurn();
        if (g.over) break;
        turns++;
        g.botTurn();
        g.endTurn();
      }
    }
    const ms = performance.now() - t0;
    return {
      w: g.over ? g.over.w : null,
      T: g.over ? g.over.T : null,
      why: g.over ? g.over.why : null,
      turns,
      ms,
      vf0: g.valFeat(0).map(x => +x.toFixed(6)),
      vf1: g.valFeat(1).map(x => +x.toFixed(6)),
      L,
      sqErr: g.sqSt().err || 0,
    };
  })()`);
}

async function workerMain() {
  const { newHtml, baseHtml, jobs } = workerData;
  const P = loadPage(newHtml);
  await ready(P);
  const P0 = loadPage(baseHtml);
  await ready(P0);
  const results = [];
  for (const [ta, tb, seed] of jobs) {
    const rBase = runGame(P0, ta, tb, seed, 0, true);
    const r0 = runGame(P, ta, tb, seed, 0, true);
    const sameRes = rBase.w === r0.w && rBase.T === r0.T && rBase.why === r0.why;
    const sameLog = rBase.L.length === r0.L.length && rBase.L.every((x, i) => x === r0.L[i]);
    const sameVf = JSON.stringify(rBase.vf0) === JSON.stringify(r0.vf0) && JSON.stringify(rBase.vf1) === JSON.stringify(r0.vf1);
    const r1 = runGame(P, ta, tb, seed, 1, false);
    const r2 = runGame(P, ta, tb, seed, 2, false);
    const res = {
      ta, tb, seed,
      same: sameRes && sameLog && sameVf,
      sameRes, sameLog, sameVf,
      logLens: [rBase.L.length, r0.L.length],
      t0: r0.turns, ms0: r0.ms, w0: r0.w,
      t1: r1.turns, ms1: r1.ms, w1: r1.w, err1: r1.sqErr,
      t2: r2.turns, ms2: r2.ms, w2: r2.w, err2: r2.sqErr,
    };
    results.push(res);
    parentPort.postMessage({ k: "prog", res });
  }
  parentPort.postMessage({ k: "done", results });
}

function getPySamplesAndLogits() {
  const pyCode = `
import json, sys, numpy as np
sys.path.insert(0, ${JSON.stringify(TRAIN_PY_DIR)})
import train_pol
M = json.load(open(${JSON.stringify(POL_JSON)}, encoding="utf-8"))
rows = []
ck_samples = {}
with open(${JSON.stringify(DATASET)}, encoding="utf-8") as f:
    for line in f:
        if len(rows) >= 200:
            break
        g = json.loads(line)
        P = g.get("P") or {}
        C = P.get("C") or {}
        for nm, vec in C.items():
            if len(ck_samples) < 40 and nm not in ck_samples and isinstance(vec, list) and len(vec) == 52:
                ck_samples[nm] = vec
        S = P.get("S") or []
        if not S:
            continue
        for it in S[:2]:
            T, pi, rd, st, ch, q0, cands = it
            if len(st) != 86 or not cands:
                continue
            def add(bk, num, n1, n2, n3):
                c1 = C.get(n1) if n1 else None
                c2 = C.get(n2) if n2 else None
                c3 = C.get(n3) if n3 else None
                bk_oh = np.zeros((1, 9), np.float32); bk_oh[0, bk] = 1.0
                nm_a = np.asarray([num], np.float32)
                cks = [np.asarray([c if c and len(c)==52 else [0]*52], np.float32) for c in (c1, c2, c3)]
                mks = [np.asarray([[1.0 if (c and len(c)==52) else 0.0]], np.float32) for c in (c1, c2, c3)]
                V = {"s": np.asarray([st], np.float32), "bk": bk_oh, "num": nm_a, "ck": cks, "mk": mks}
                lg = float(train_pol.forward_q(M, V)[0])
                rows.append({"s": st, "bk": bk, "num": num, "ck": [c1, c2, c3], "py": lg})
            add(8, [0.0]*7, None, None, None)
            for c in cands[:6]:
                num = [float(c[4]), float(c[5]), float(c[6]), float(c[7])/5.0, float(c[8])/4.0, float(c[9])/5.0, float(c[10])]
                add(int(c[0]), num, c[1], c[2], c[3])
            if len(rows) >= 200:
                break
print(json.dumps({"rows": rows, "ck": ck_samples}))
`;
  const out = execFileSync("python3", ["-c", pyCode], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
  return JSON.parse(out);
}

async function main() {
  const unitOnly = process.argv.includes("--unit");
  const newHtml = path.join(ROOT, "dist", "pages-live", "index.html");
  assert(fs.existsSync(newHtml), "brak dist/pages-live/index.html (uruchom build.py)");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "polnet3c-"));
  const baseHtml = path.join(tmpDir, "origin-main.html");
  fs.writeFileSync(baseHtml, execFileSync("git", ["show", "origin/main:index.html"], { cwd: ROOT, maxBuffer: 20 * 1024 * 1024 }));

  try {
    const P = loadPage(newHtml);
    await ready(P);

    // 1) Weryfikacja numeryczna JS polScore vs Python forward_q + cechyKarty vs pol-a2-4000.jsonl
    const { rows, ck } = getPySamplesAndLogits();
    assert(rows.length >= 100, `za mało próbek z datasetu: ${rows.length}`);
    let maxErr = 0, sumErr = 0;
    for (const r of rows) {
      P.__R = r;
      const js = ev(P, "polScore(__R.s, __R.bk, __R.num, __R.ck[0], __R.ck[1], __R.ck[2])");
      const err = Math.abs(js - r.py);
      if (err > maxErr) maxErr = err;
      sumErr += err;
    }
    const meanErr = sumErr / rows.length;
    console.log(`[1] JS polScore vs Python forward_q: n=${rows.length}, maxErr=${maxErr.toExponential(3)}, meanErr=${meanErr.toExponential(3)}`);
    assert(maxErr < 1e-2, `błąd JS vs Python za duży: ${maxErr}`);

    P.__CK = ck;
    const ckChk = ev(P, `(() => {
      let ok = 0, diff = 0, miss = 0; const diffs = [];
      for (const [nm, ref] of Object.entries(__CK)) {
        const cs = CARDS.filter(x => x.n === nm);
        if (!cs.length) { miss++; continue; }
        const matched = cs.some(c => {
          const got = cechyKarty(c).map(x => +(+x || 0).toFixed(3));
          return got.length === 52 && got.every((v, i) => Math.abs(v - ref[i]) <= 1e-3);
        });
        if (matched) ok++; else { diff++; diffs.push(nm); }
      }
      return { ok, diff, miss, diffs: diffs.slice(0, 5) };
    })()`);
    console.log(`[1b] cechyKarty vs pol-a2-4000.jsonl P.C: ok=${ckChk.ok}, diff=${ckChk.diff}, miss=${ckChk.miss}` + (ckChk.diffs.length ? ` (${ckChk.diffs.join(", ")})` : ""));
    assert(ckChk.ok > 0 && ckChk.diff === 0, `rozbieżność cechyKarty: ${JSON.stringify(ckChk)}`);

    if (!unitOnly) {
    // 2) polV=1 i polV=2 realnie zmieniają kolejność kandydatów w sqCands (+ test pPass budżetu d=1)
    // oraz polV=3 zachowuje stratyfikację kubełków sqStratPick i sortuje wewnątrz kubełków wg POL_NET
    const ord = ev(P, `(() => {
      let states = 0, reord1 = 0, cut2 = 0, ext2 = 0, eqOrderCheck = 0, badSort = 0;
      const sampleSeeds = [[0,1,11001],[2,3,11002],[4,5,11003],[1,4,11004]];
      for (const [ta, tb, seed] of sampleSeeds) {
        const mk = (ti) => {
          const s = duelSide(tdDeck(ti));
          s.W = Object.assign(botLvlW("trudny"), { polV: 0 });
          if (typeof PLANY !== "undefined" && TDECKS[ti] && PLANY[TDECKS[ti].id]) s.PLAN = PLANY[TDECKS[ti].id];
          s.look = 1;
          return s;
        };
        const g = makeGame(mk(ta), mk(tb), seed, null);
        if (g.over) continue;
        for (const p of g.P) g.setupSide(p);
        g.finishSetup();
        let steps = 0;
        while (!g.over && steps < 6) {
          g.startTurn();
          if (g.over) break;
          steps++;
          const pi = g.cur, cap = 9;
          g.P[pi].W.polV = 0; const c0 = g.sqCands(pi, cap, 1);
          g.P[pi].W.polV = 1; const c1 = g.sqCands(pi, cap, 1);
          g.P[pi].W.polV = 2; const c2 = g.sqCands(pi, cap, 1);
          g.P[pi].W.polV = 0;
          if (c0.length >= 2 && c1.length >= 2) {
            states++;
            const k0 = c0.map(x => x.key).join("||");
            const k1 = c1.map(x => x.key).join("||");
            if (k0 !== k1) reord1++;
            for (let i = 1; i < c1.length; i++) {
              if (c1[i]._pl > c1[i-1]._pl || (c1[i]._pl === c1[i-1]._pl && c1[i].i < c1[i-1].i)) badSort++;
            }
            if (c2.length <= 4 && c1.length > 4) cut2++;
            if (c2.length > cap) ext2++;
            g.P[pi].W.polV = 1; const cAll = g.sqCands(pi, 99, 1); g.P[pi].W.polV = 0;
            const st = polStatePrep(g.valFeat(pi));
            const lPass = polLogit(st, 8, POL_ZERO_NUM, null, null, null);
            let mx = lPass; for (const it of cAll) if (it._pl > mx) mx = it._pl;
            let es = Math.exp(lPass - mx); for (const it of cAll) es += Math.exp(it._pl - mx);
            const pPass = Math.exp(lPass - mx) / es;
            const expCap = pPass > 0.85 ? Math.min(cap, 4) : pPass < 0.45 ? cap + 3 : cap;
            const expLen = Math.min(cAll.length, expCap);
            if (c2.length === expLen) eqOrderCheck++;
          }
          g.botTurn();
          g.endTurn();
        }
      }
      return { states, reord1, cut2, ext2, eqOrderCheck, badSort };
    })()`);
    console.log(`[2] sqCands ordering: states=${ord.states}, reord1=${ord.reord1}, cut2=${ord.cut2}, ext2=${ord.ext2}, pPassCapOK=${ord.eqOrderCheck}/${ord.states}, badSort=${ord.badSort}`);
    assert(ord.states >= 8, `za mało stanów testowych: ${ord.states}`);
    assert(ord.reord1 > 0, "polV=1 nie zmienił kolejności kandydatów!");
    assert(ord.badSort === 0, "złe sortowanie po logicie POL_NET!");
    assert(ord.eqOrderCheck === ord.states, `pPass cap mismatch: ${ord.eqOrderCheck}/${ord.states}`);
    assert(ord.cut2 + ord.ext2 > 0, `polV=2 nie zadziałał na cap (cut2=${ord.cut2}, ext2=${ord.ext2})`);
    }

    // 2b) Domyślne polV: 3 w BOTW_DEF + lekki unit test polV=3 (sqCands only, szybki przebieg z sqV=0/mcN=0/look=0) + bit-w-bit jawne polV=0 vs origin/main
    const defChk = ev(P, `({ def: BOTW_DEF.polV, botw: BOTW.polV, trudny: botLvlW("trudny").polV, trudnySq: botLvlW("trudny").sqV, norm: botLvlW("normalny").polV, normSq: botLvlW("normalny").sqV, off: Object.assign(botLvlW("trudny"), { polV: 0 }).polV })`);
    assert(defChk.def === 3 && defChk.botw === 3 && defChk.trudny === 3 && defChk.norm === 3, `domyślne polV != 3: ${JSON.stringify(defChk)}`);
    assert(defChk.trudnySq > 0 && defChk.normSq === 0, `sqV mismatch (polV=3 ma działać tylko w sqCands/sqBeam dla trudny/mistrz): ${JSON.stringify(defChk)}`);
    assert(defChk.off === 0, `jawne { polV: 0 } nie wyłącza POL_NET: ${JSON.stringify(defChk)}`);
    const P0 = loadPage(baseHtml);
    await ready(P0);
    const runUnit3 = `(() => {
      const BK_ALL = ["ab","sup","evo","item","en","ret","atk","oth"];
      const BK_KEY = ["sup","evo","ab","en"];
      const seenBk = { sup: 0, evo: 0, ab: 0, en: 0 };
      let states = 0, bkKeepOk = 0, bkSortOk = 0, bkSortBad = 0, capOk = 0, reordVs0 = 0, reordVs1 = 0, prMatchBad = 0, defMatchBad = 0, errCnt = 0;
      const snap0 = [];
      const seeds = [[0,1,11001],[2,3,11002],[4,5,11003],[1,4,11004],[0,3,11005],[2,5,11006]];
      for (const [ta, tb, seed] of seeds) {
        const mk = (ti) => {
          const s = duelSide(tdDeck(ti));
          s.W = Object.assign(botLvlW("trudny"), { sqStrat: 1, sqV: 0, mcN: 0 });
          if (typeof PLANY !== "undefined" && TDECKS[ti] && PLANY[TDECKS[ti].id]) s.PLAN = PLANY[TDECKS[ti].id];
          s.look = 0;
          return s;
        };
        const g = makeGame(mk(ta), mk(tb), seed, null);
        if (g.over) continue;
        for (const p of g.P) g.setupSide(p);
        g.finishSetup();
        let steps = 0;
        while (!g.over && steps < 10) {
          g.startTurn();
          if (g.over) break;
          steps++;
          const pi = g.cur, cap = 9;
          if (g.P[pi].W.polV !== 3) defMatchBad++;
          const cDef = g.sqCands(pi, cap, 1);
          g.P[pi].W.polV = 0; const c0 = g.sqCands(pi, cap, 1);
          snap0.push(c0.map(x => [x.key, x.bk, x.pr, x.i]));
          g.P[pi].W.polV = 1; const c1 = g.sqCands(pi, cap, 1);
          g.P[pi].W.polV = 3; const c3 = g.sqCands(pi, cap, 1);
          const c3All = g.sqCands(pi, 99, 1);
          if (cDef.length !== c3.length || cDef.some((x, i) => x.key !== c3[i].key || x.pr !== c3[i].pr || x.bk !== c3[i].bk)) defMatchBad++;
          if (c3.length >= 2) {
            states++;
            if (c0.map(x => x.key).join("||") !== c3.map(x => x.key).join("||")) reordVs0++;
            if (c1.map(x => x.key).join("||") !== c3.map(x => x.key).join("||")) reordVs1++;
            const byBkAll = {}, byBk3 = {};
            for (const k of BK_ALL) { byBkAll[k] = []; byBk3[k] = []; }
            for (const it of c3All) byBkAll[it.bk || "oth"].push(it);
            for (const it of c3) {
              byBk3[it.bk || "oth"].push(it);
              if (it.pr !== it._pl) prMatchBad++;
            }
            let keep = true;
            for (const k of BK_ALL) {
              if (byBkAll[k].length > 0 && byBk3[k].length === 0) keep = false;
              if (BK_KEY.includes(k) && byBkAll[k].length > 0 && byBk3[k].length > 0) seenBk[k]++;
            }
            if (keep) bkKeepOk++;
            if (byBk3.en.length <= 3 && byBk3.ret.length <= 2) capOk++;
            let sOk = true;
            for (const k of BK_ALL) {
              const a = byBk3[k];
              for (let i = 1; i < a.length; i++) {
                if (a[i]._pl > a[i-1]._pl || (a[i]._pl === a[i-1]._pl && a[i].i < a[i-1].i)) { sOk = false; bkSortBad++; }
              }
              const expTop = byBkAll[k].slice().sort((x, y) => y._pl - x._pl || x.i - y.i).slice(0, a.length);
              for (let i = 0; i < a.length; i++) {
                if (a[i].key !== expTop[i].key) { sOk = false; bkSortBad++; }
              }
            }
            if (sOk) bkSortOk++;
          }
          errCnt += g.sqSt().err || 0;
          g.botTurn();
          g.endTurn();
        }
      }
      return { states, bkKeepOk, bkSortOk, bkSortBad, capOk, reordVs0, reordVs1, prMatchBad, defMatchBad, seenBk, errCnt, snap0 };
    })()`;
    const u3 = ev(P, runUnit3);
    const runChk0 = `(() => {
      const mk = (ti) => {
        const s = duelSide(tdDeck(ti));
        s.W = Object.assign(botLvlW("trudny"), { polV: 0 });
        if (typeof PLANY !== "undefined" && TDECKS[ti] && PLANY[TDECKS[ti].id]) s.PLAN = PLANY[TDECKS[ti].id];
        s.look = 1;
        return s;
      };
      const L = [], log = { push(x) { L.push(String(x)); } };
      const g = makeGame(mk(0), mk(1), 9001, log);
      if (!g.over) {
        for (const p of g.P) g.setupSide(p);
        g.finishSetup();
        for (let k = 0; k < 2 && !g.over; k++) {
          g.startTurn(); if (g.over) break; g.botTurn(); g.endTurn();
        }
      }
      return { L, vf0: g.valFeat(0).map(x => +x.toFixed(6)), vf1: g.valFeat(1).map(x => +x.toFixed(6)) };
    })()`;
    const c0New = ev(P, runChk0);
    const c0Base = ev(P0, runChk0);
    const snapEq = JSON.stringify(c0New) === JSON.stringify(c0Base);
    console.log(`[2b] default polV=${defChk.def} & polV=3 sqCands: states=${u3.states}, bkKeep=${u3.bkKeepOk}/${u3.states}, bkSort=${u3.bkSortOk}/${u3.states}, capOk=${u3.capOk}/${u3.states}, reordVs0=${u3.reordVs0}, reordVs1=${u3.reordVs1}, defEq3Bad=${u3.defMatchBad}, seenBk=${JSON.stringify(u3.seenBk)}, polV0EqBase=${snapEq}(log=${c0New.L.length}/${c0Base.L.length}), err=${u3.errCnt}`);
    assert(snapEq, "polV=0 sqCands różni się od origin/main!");
    assert(u3.defMatchBad === 0, `domyślne polV != jawne polV=3: ${u3.defMatchBad}`);
    assert(u3.states >= 12, `za mało stanów polV=3: ${u3.states}`);
    assert(u3.bkKeepOk === u3.states, `polV=3 zgubił kubełek: ${u3.bkKeepOk}/${u3.states}`);
    assert(u3.bkSortOk === u3.states && u3.bkSortBad === 0, `polV=3 złe sortowanie w kubełku: bad=${u3.bkSortBad}`);
    assert(u3.capOk === u3.states, `polV=3 przekroczył limit en<=3/ret<=2: ${u3.capOk}/${u3.states}`);
    assert(u3.prMatchBad === 0, `polV=3 pr !== _pl: ${u3.prMatchBad}`);
    assert(u3.errCnt === 0, `polV=3 błędy JS: ${u3.errCnt}`);
    assert(u3.seenBk.sup > 0 && u3.seenBk.evo > 0 && u3.seenBk.ab > 0 && u3.seenBk.en > 0, `nie przetestowano wszystkich kubełków sup/evo/ab/en: ${JSON.stringify(u3.seenBk)}`);
    assert(u3.reordVs0 > 0, "polV=3 nie zmienił kolejności względem polV=0!");
    assert(u3.reordVs1 > 0, "polV=3 identyczny jak płaskie polV=1!");

    if (unitOnly) {
      console.log("test_ml_polnet_3c (--unit): OK");
      return;
    }

    // 3) Równolegle (3 workery): 6 par -> polV=0 vs origin/main (bit-w-bit) + 12 partii mistrz (6x polV=1, 6x polV=2) + pomiar ms/turę
    const nd = ev(P, "TDECKS.length");
    const pairs6 = [
      [0, 1, 9001], [2, 3, 9002], [4, 5, 9003],
      [6 % nd, 7 % nd, 9004], [8 % nd, 9 % nd, 9005], [1 % nd, 4 % nd, 9006],
    ];
    const buckets = [[], [], []];
    pairs6.forEach((p, i) => buckets[i % 3].push(p));
    const allRes = [];
    await Promise.all(buckets.map((jobs) => new Promise((resolve, reject) => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { newHtml, baseHtml, jobs } });
      w.on("message", (m) => {
        if (m.k === "prog") {
          const r = m.res;
          console.log(`    para (${r.ta},${r.tb},${r.seed}): bitEq=${r.same} | ms/t: v0=${(r.ms0/Math.max(1,r.t0)).toFixed(1)} v1=${(r.ms1/Math.max(1,r.t1)).toFixed(1)} v2=${(r.ms2/Math.max(1,r.t2)).toFixed(1)} | t=${r.t0}/${r.t1}/${r.t2}`);
        } else if (m.k === "done") {
          allRes.push(...m.results);
          resolve();
        }
      });
      w.on("error", reject);
      w.on("exit", (code) => { if (code !== 0) reject(new Error("worker exit " + code)); });
    })));

    let exactOk = 0, ms0 = 0, t0 = 0, ms1 = 0, t1 = 0, ms2 = 0, t2 = 0, err1 = 0, err2 = 0;
    for (const r of allRes) {
      assert(r.same, `różnica polV=0 vs origin/main (${r.ta},${r.tb},${r.seed}): res=${r.sameRes} log=${r.sameLog}(${r.logLens.join("/")}) vf=${r.sameVf}`);
      assert(r.w0 !== null && r.w1 !== null && r.w2 !== null, `partia bez wyniku (${r.ta},${r.tb},${r.seed})`);
      exactOk++;
      ms0 += r.ms0; t0 += r.t0;
      ms1 += r.ms1; t1 += r.t1;
      ms2 += r.ms2; t2 += r.t2;
      err1 += r.err1; err2 += r.err2;
    }
    const a0 = ms0 / t0, a1 = ms1 / t1, a2 = ms2 / t2;
    console.log(`[3] polV=0 vs origin/main: ${exactOk}/6 100% bit-w-bit identyczne (log + wynik + valFeat)`);
    console.log(`[4] 12 partii mistrz (6x polV=1, 6x polV=2): 0 błędów JS, sqErr=${err1}/${err2}`);
    console.log(`    czas/turę (3 workery równolegle): polV=0 ${a0.toFixed(1)} ms | polV=1 ${a1.toFixed(1)} ms (${a1 >= a0 ? "+" : ""}${(a1 - a0).toFixed(1)} ms) | polV=2 ${a2.toFixed(1)} ms (${a2 >= a0 ? "+" : ""}${(a2 - a0).toFixed(1)} ms)`);
    console.log("test_ml_polnet_3c: OK");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (isMainThread) {
  main().catch((e) => { console.error("BŁĄD:", e); process.exit(1); });
} else {
  workerMain().catch((e) => { console.error("WORKER BŁĄD:", e); process.exit(1); });
}
