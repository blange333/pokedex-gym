// test_valfeat_v2.mjs — weryfikacja Filar 2 Krok 2A: valFeat v2 (86 -> 108 bez-nazwowych cech strukturalnych)
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
process.env.SITE = process.env.SITE || ROOT;
const { loadPage, ev, ready } = require("./flow-node.js");

const NEW_PAGES = path.join(ROOT, "dist", "pages-live", "index.html");
const NEW_HOME = path.join(ROOT, "dist", "homelab-live", "index.html");
const BASE_HTML_STR = execFileSync("git", ["show", "origin/main:index.html"], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 });
const BASE_TMP = path.join(ROOT, "tests", ".tmp_origin_main_valfeat.html");

function finiteAll(arr, label) {
  for (let i = 0; i < arr.length; i++) {
    assert.equal(typeof arr[i], "number", `${label}[${i}] nie jest liczbą`);
    assert.ok(Number.isFinite(arr[i]), `${label}[${i}]=${arr[i]} (NaN/Infinity)`);
  }
}

function exactVecs(a, b, label) {
  assert.equal(a.length, b.length, `${label}: długość ${a.length} !== ${b.length}`);
  for (let i = 0; i < a.length; i++) {
    assert.ok(Object.is(a[i], b[i]), `${label}[${i}]: ${a[i]} !== ${b[i]}`);
  }
}

let exitCode = 0;
try {
  fs.writeFileSync(BASE_TMP, BASE_HTML_STR);

  // 1) Load dist/pages-live vs origin/main:index.html and dist/homelab-live
  const Pbase = loadPage(BASE_TMP);
  await ready(Pbase);
  const Pnew = loadPage(NEW_PAGES);
  await ready(Pnew);
  const Phome = loadPage(NEW_HOME);
  await ready(Phome);

  // Default flags check
  const def = ev(Phome, `({ def: BOTW_DEF.vfV, botw: BOTW.vfV, trudny: botLvlW("trudny").vfV, norm: botLvlW("normalny").vfV, polV: BOTW_DEF.polV, bwV: BOTW_DEF.bwV, hdV: BOTW_DEF.hdV, valIn: VAL_NET.n_in, polS: POL_NET.n_s })`);
  assert.equal(def.def, 1, "BOTW_DEF.vfV musi domyślnie wynosić 1");
  assert.equal(def.trudny, 1, "botLvlW('trudny').vfV musi domyślnie wynosić 1");
  assert.equal(def.norm, 1, "botLvlW('normalny').vfV musi domyślnie wynosić 1");
  assert.equal(def.polV, 3, "BOTW_DEF.polV musi nadal wynosić 3");
  assert.equal(def.bwV, 1, "BOTW_DEF.bwV musi nadal wynosić 1");
  assert.equal(def.hdV, 1, "BOTW_DEF.hdV musi domyślnie wynosić 1");
  assert.equal(def.valIn, 108, "VAL_NET.n_in powinien wynosić 108");
  assert.equal(def.polS, 86, "POL_NET.n_s powinien wynosić 86");
  console.log("[1] domyślne flagi i wymiary sieci OK:", JSON.stringify(def));

  // 2) Bit-for-bit equality vfV=1 vs origin/main across 3 games (every turn end)
  let checkedTurns = 0;
  for (let i = 0; i < 3; i++) {
    const run = (ctx) => ev(ctx, `(() => {
      const mk = (ti) => { const s = duelSide(tdDeck(ti)); s.W = Object.assign({}, BOTW_DEF, { hdV: 0 }); return s; };
      const g = makeGame(mk(${i}), mk(${(i + 1) % 6}), ${9101 + i * 7919}, null);
      const snaps = [];
      if (!g.over) {
        for (const p of g.P) g.setupSide(p);
        g.finishSetup();
        let guard = 0;
        while (!g.over && guard++ < 40) {
          g.startTurn(); if (g.over) break;
          g.botTurn(); if (!g.over) g.endTurn();
          if (!g.over) snaps.push([g.T, g.valFeat(0), g.valFeat(1)]);
        }
      }
      return { w: g.over ? g.over.w : null, T: g.over ? g.over.T : null, snaps };
    })()`);
    const rb = run(Pbase), rn = run(Pnew);
    assert.equal(rb.w, rn.w, `gra ${i}: inny zwycięzca`);
    assert.equal(rb.T, rn.T, `gra ${i}: inna tura końca`);
    assert.equal(rb.snaps.length, rn.snaps.length, `gra ${i}: inna liczba snapshotów`);
    for (let k = 0; k < rb.snaps.length; k++) {
      assert.equal(rb.snaps[k][0], rn.snaps[k][0]);
      assert.equal(rn.snaps[k][1].length, 86);
      assert.equal(rn.snaps[k][2].length, 86);
      exactVecs(rb.snaps[k][1], rn.snaps[k][1], `gra${i}_t${k}_p0`);
      exactVecs(rb.snaps[k][2], rn.snaps[k][2], `gra${i}_t${k}_p1`);
      checkedTurns++;
    }
  }
  console.log(`[2] vfV=1 vs origin/main: ${checkedTurns} snapshotów 100% bit-w-bit identyczne (length=86)`);

  // 3) Synthetic + real-state verification of ALL 11 new features (me: 86..96, op: 97..107)
  const featCheck = ev(Phome, `(() => {
    const mk = (ti, vfV) => { const s = duelSide(tdDeck(ti)); s.W = Object.assign({}, BOTW_DEF, { vfV }); return s; };
    const g = makeGame(mk(0, 2), mk(1, 1), 12345, null); // A has vfV=2, B has vfV=1 -> dane must still get 108 for both!
    for (const p of g.P) g.setupSide(p);
    g.finishSetup();
    g.startTurn();
    g.endTurn();
    g.startTurn();
    const v20 = g.valFeat(0), v21 = g.valFeat(1), v10 = g.valFeat(0, 1);
    const results = { len0: v20.length, len1: v21.length, lenExplicit1: v10.length };
    if (v20.length !== 108 || v21.length !== 108 || v10.length !== 86) throw new Error("złe długości");
    for (let i = 0; i < 86; i++) if (!Object.is(v20[i], v10[i])) throw new Error("prefix86 diff @" + i);

    // polStatePrep(vec108) === polStatePrep(vec86)
    const st1 = polStatePrep(v10), st2 = polStatePrep(v20);
    for (let i = 0; i < st1.hs.length; i++) if (!Object.is(st1.hs[i], st2.hs[i])) throw new Error("polStatePrep hs diff @" + i);
    for (let i = 0; i < st1.p2s.length; i++) if (!Object.is(st1.p2s[i], st2.p2s[i])) throw new Error("polStatePrep p2s diff @" + i);
    for (let i = 0; i < st1.W2eff.length; i++) if (!Object.is(st1.W2eff[i], st2.W2eff[i])) throw new Error("polStatePrep W2eff diff @" + i);

    // Verify each of the 11 new features reacts (using zero hardcoded card names!)
    const me = g.P[0], op = g.P[1];
    // Reset hand to empty and bench to 1 clean Basic Pokémon
    const basicPool = CARDS.filter(c => c && c.c === "P" && c.stage === "Basic" && (c.at || []).some(a => a.d >= 30 && (a.cost || []).length <= 2));
    const basE = CARDS.find(c => c && c.basicE && c._etype === (basicPool[0].at.find(a => a.d >= 30 && (a.cost || []).length <= 2).cost.find(t => t !== "Colorless") || "Fire")) || CARDS.find(c => c && c.basicE);
    const poke = basicPool.find(c => c.at.some(a => a.d >= 30 && (a.cost || []).every(t => t === "Colorless" || t === basE._etype))) || basicPool[0];
    const gustC = CARDS.find(c => c && c.c === "T" && cechyKarty(c)[42] > 0);
    const searchC = CARDS.find(c => c && c.c === "T" && (cechyKarty(c)[35] > 0 || cechyKarty(c)[36] > 0 || cechyKarty(c)[38] > 0));
    const recSwC = CARDS.find(c => c && c.c === "T" && (cechyKarty(c)[41] > 0 || cechyKarty(c)[44] > 0 || (c._S && c._S.candy)));
    if (!gustC || !searchC || !recSwC) throw new Error("brak kart pomocniczych z cechyKarty");

    const mkF = (c) => ({ c, att: [], e: [], dmg: 0, in: -5, ev: -1, tool: null, rest: -1, owner: me, st: { sp: null, poison: false, burn: false, parT: -1 } });
    me.act = mkF(Object.assign({}, poke, { _prizes: 1 }));
    me.bench = [mkF(Object.assign({}, poke, { _prizes: 2 }))];
    me.hand = [];
    while (me.prizes.length < 6) me.prizes.push(basE); me.prizes.length = 6;
    while (op.prizes.length < 6) op.prizes.push(basE); op.prizes.length = 6;
    if (!op.act) op.act = mkF(Object.assign({}, poke, { _prizes: 1 }));
    me.noItem = -1; me.restP = -1;
    const base = g.valFeat(0, 2).slice(86, 97);
    results.base = base;

    // 0: aSp (status: asleep / poison / burn)
    me.act.st.sp = "asleep"; const fSp1 = g.valFeat(0, 2)[86];
    me.act.st.sp = null; me.act.st.poison = true; const fSp2 = g.valFeat(0, 2)[86];
    me.act.st.poison = false; me.act.st.burn = true; const fSp3 = g.valFeat(0, 2)[86];
    me.act.st.burn = false; const fSp0 = g.valFeat(0, 2)[86];
    results.aSp = [fSp0, fSp1, fSp2, fSp3];

    // 1: aLock (trap / rest / noItem)
    me.act.trap = { ret: g.T + 1, T: -1, n: 0 }; const fLk1 = g.valFeat(0, 2)[87];
    me.act.rest = g.T; const fLk2 = g.valFeat(0, 2)[87];
    me.noItem = g.T + 1; const fLk3 = g.valFeat(0, 2)[87];
    delete me.act.trap; me.act.rest = -1; me.noItem = -1;
    results.aLock = [base[1], fLk1, fLk2, fLk3];

    // 2: aShield (shield all, shield ex, guard 40)
    me.act.shield = { T: g.T + 1, kind: "all" }; const fSh1 = g.valFeat(0, 2)[88];
    me.act.shield = { T: g.T + 1, kind: "ex" }; const fSh2 = g.valFeat(0, 2)[88];
    delete me.act.shield; me.act.guard = { T: g.T + 1, n: 40 }; const fSh3 = g.valFeat(0, 2)[88];
    delete me.act.guard;
    results.aShield = [base[2], fSh1, fSh2, fSh3];

    // 3..6: bench energy count, bench energy sum, bench damaged count, bench max atk dmg
    me.bench[0].att.push(basE, basE); me.bench[0].e.push(basE._etype, basE._etype);
    me.bench[0].dmg = 20;
    const vb = g.valFeat(0, 2);
    results.bench = vb.slice(89, 93);
    // verify symmetry in player 1's view (op indices 97..107)
    const vbOp = g.valFeat(1, 2);
    for (let i = 0; i < 11; i++) if (!Object.is(vb[86 + i], vbOp[97 + i])) throw new Error("asymmetry @" + i);

    // 7..9: hGust, hSearch, hRecSw
    me.hand = [gustC]; const fHg = g.valFeat(0, 2)[93];
    me.hand = [searchC]; const fHs = g.valFeat(0, 2)[94];
    me.hand = [recSwC]; const fHr = g.valFeat(0, 2)[95];
    results.hand = [fHg, fHs, fHr];

    // 10: pzRisk
    const pz0 = g.valFeat(0, 2)[96];
    me.prizes.length = 2; const pz1 = g.valFeat(0, 2)[96];
    op.prizes.length = 2; const pz2 = g.valFeat(0, 2)[96]; // me.bench[0] has _prizes: 2
    me.bench[0].c._prizes = 1; const pz3 = g.valFeat(0, 2)[96]; // no multi-prizer
    results.pzRisk = [pz0, pz1, pz2, pz3];

    // Also confirm all 108 features are finite
    results.vec = g.valFeat(0, 2);
    return results;
  })()`);
  finiteAll(featCheck.vec, "featCheck.vec");
  exactVecs(Array.from(featCheck.aSp), [0, 1, 1, 1], "aSp");
  exactVecs(Array.from(featCheck.aLock), [0, 0.5, 1, 1], "aLock");
  exactVecs(Array.from(featCheck.aShield), [0, 1, 0.7, 0.4], "aShield");
  assert.ok(Math.abs(featCheck.bench[0] - 0.2) < 1e-12, `bEnCnt=${featCheck.bench[0]}`);
  assert.ok(Math.abs(featCheck.bench[1] - 0.25) < 1e-12, `bEnSum=${featCheck.bench[1]}`);
  assert.ok(Math.abs(featCheck.bench[2] - 0.2) < 1e-12, `bDmgCnt=${featCheck.bench[2]}`);
  assert.ok(featCheck.bench[3] > 0 && featCheck.bench[3] <= 1.5, `b2Dmg=${featCheck.bench[3]}`);
  assert.ok(Math.abs(featCheck.hand[0] - 0.5) < 1e-12, `hGust=${featCheck.hand[0]}`);
  assert.ok(Math.abs(featCheck.hand[1] - 1 / 3) < 1e-12, `hSearch=${featCheck.hand[1]}`);
  assert.ok(Math.abs(featCheck.hand[2] - 1 / 3) < 1e-12, `hRecSw=${featCheck.hand[2]}`);
  exactVecs(Array.from(featCheck.pzRisk), [0, 0.5, 1, 0.5], "pzRisk");
  console.log("[3] wszystkie 11 nowych cech (86..96 i lustrzane 97..107) + polStatePrep(108===86) OK");

  // 4) 6 fast games of mistrz with W: { vfV: 2 } — 0 errors, VAL_NET(108) & POL_NET(86) smooth (full sqV=2/vnV=1/polV=3/bwV=1/hdV=1 path with light N100 budget), and bit-for-bit same game outcome as vfV: 1!
  let records = 0, mistrzMs = 0;
  for (let i = 0; i < 6; i++) {
    const runM = (vfV) => ev(Phome, `(() => {
      const mk = (ti) => {
        const s = duelSide(tdDeck(ti));
        s.W = Object.assign(botLvlW("trudny"), { vfV: ${vfV}, sqNb: 36, sqKb: 1, sqK2: 0, sqD: 2, sqB: 2, sqR: 1, sqC: 5, sqTR: 2, mcK: 2, mcN: 8 });
        if (typeof PLANY !== "undefined" && TDECKS[ti] && PLANY[TDECKS[ti].id]) s.PLAN = PLANY[TDECKS[ti].id];
        s.look = 1;
        return s;
      };
      const t0 = performance.now();
      const g = makeGame(mk(${i % 6}), mk(${(i + 2) % 6}), ${20261 + i * 7919}, null);
      const R = [];
      if (!g.over) {
        for (const p of g.P) g.setupSide(p);
        g.finishSetup();
        while (!g.over) {
          g.startTurn(); if (g.over) break;
          const c = g.cur;
          g.botTurn(); if (!g.over) g.endTurn();
          if (!g.over) {
            const v0 = g.valFeat(c), v1 = g.valFeat(1 - c);
            R.push(v0, v1);
          }
        }
      }
      return { w: g.over ? g.over.w : null, T: g.over ? g.over.T : null, why: g.over ? g.over.why : null, sqErr: g.sqSt().err || 0, sqT: g.sqSt().t || 0, nR: R.length, lens: [...new Set(R.map(x => x.length))], bad: R.filter(x => x.some(y => typeof y !== "number" || !Number.isFinite(y))).length, ms: performance.now() - t0 };
    })()`);
    const r1 = runM(1), r2 = runM(2);
    assert.equal(r2.sqErr, 0, `mistrz gra ${i}: sqErr=${r2.sqErr}`);
    assert.ok(r2.sqT > 0, `mistrz gra ${i}: sqBeam nie uruchomiony`);
    assert.equal(r2.bad, 0, `mistrz gra ${i}: NaN/Inf w wektorach`);
    exactVecs(Array.from(r2.lens), [108], `mistrz gra ${i}: lens`);
    assert.equal(r1.w, r2.w, `mistrz gra ${i}: vfV=2 zmienił zwycięzcę (${r1.w} vs ${r2.w})`);
    assert.equal(r1.T, r2.T, `mistrz gra ${i}: vfV=2 zmienił turę końca (${r1.T} vs ${r2.T})`);
    assert.equal(r1.why, r2.why, `mistrz gra ${i}: vfV=2 zmienił powód końca`);
    records += r2.nR;
    mistrzMs += r2.ms;
    console.log(`    gra ${i + 1}/6 OK: T=${r2.T}, R=${r2.nR}×108, sqT=${r2.sqT}, ${Math.round(r2.ms)} ms`);
  }
  console.log(`[4] 6 partii mistrz (vfV=2, VAL_NET=108, POL_NET=86): 0 błędów, ${records} wektorów×108, 6/6 identyczne z vfV=1 (${Math.round(mistrzMs)} ms)`);

  // 5) ZERO card names from data/cards.json newly introduced in src/js/09c-gym-engine.js
  const diff = execFileSync("git", ["diff", "-U0", "origin/main", "--", "src/js/09c-gym-engine.js"], { cwd: ROOT, encoding: "utf8" });
  const lines = diff.split("\n");
  const added = lines.filter(l => l.startsWith("+") && !l.startsWith("+++")).map(l => l.slice(1)).join("\n");
  const removed = lines.filter(l => l.startsWith("-") && !l.startsWith("---")).map(l => l.slice(1)).join("\n");
  const rawCards = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "cards.json"), "utf8"));
  const cards = Array.isArray(rawCards) ? rawCards : (rawCards.cards || Object.values(rawCards));
  const names = [...new Set(cards.map(c => c && (c.n || c.name)).filter(n => typeof n === "string" && n.trim().length >= 3))];
  const hits = [];
  for (const n of names) {
    const esc = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?<![A-Za-z0-9_])${esc}(?![A-Za-z0-9_])`, "g");
    if ((added.match(re) || []).length > (removed.match(re) || []).length) hits.push(n);
  }
  assert.equal(hits.length, 0, `Wykryto nazwy kart z data/cards.json w dodanym kodzie: ${hits.slice(0, 10).join(", ")}`);
  console.log(`[5] 0 nazw kart (sprawdzono ${names.length} nazw z data/cards.json) w dodanym kodzie OK`);
} catch (err) {
  console.error("FAIL:", err);
  exitCode = 1;
} finally {
  try { fs.unlinkSync(BASE_TMP); } catch {}
}
process.exit(exitCode);
