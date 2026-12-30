import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const require = createRequire(import.meta.url);
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
process.env.SITE = process.env.SITE || ROOT;
const BASE_COMMIT = process.env.BW_BASE_COMMIT || "b8c0675";

function makeCtx(html, tag, patchScript) {
  const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  let app = blocks.sort((a, b) => b.length - a.length)[0];
  if (patchScript) app = patchScript(app);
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
    has() { return true; }
  };
  const D = new Proxy(function () {}, h);
  const BASE = path.resolve(process.env.SITE);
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
  const errs = [];
  const ctx = {
    console: { log() {}, warn() {}, error: (...a) => errs.push(a.join(" ")), info() {} },
    setTimeout: (f, ms) => setTimeout(f, Math.min(ms || 0, 50)),
    clearTimeout, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0,
    fetch: fetchF, localStorage: ls, sessionStorage: ls, navigator: D,
    location: { hash: "", href: "http://x/", search: "", pathname: "/", origin: "http://x" },
    history: { replaceState() {}, pushState() {} },
    document: new Proxy({}, { get: (t, k) => k === "readyState" ? "complete" : (k === "querySelectorAll" || k === "getElementsByTagName") ? () => [] : k === "cookie" ? "" : D, set: () => true }),
    addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    getComputedStyle: () => D, innerWidth: 1200, innerHeight: 800,
    Math, Date, JSON, Promise, URL, URLSearchParams, TextEncoder, TextDecoder, Intl, structuredClone, performance, Blob: D, Worker: D
  };
  for (const k of ["IntersectionObserver", "ResizeObserver", "MutationObserver", "Image", "Audio", "HTMLElement", "Element", "Node", "Event", "CustomEvent", "DOMParser", "alert", "confirm", "prompt", "scrollTo", "open", "print", "CSS", "visualViewport", "screen", "speechSynthesis", "Option"]) {
    ctx[k] = D;
  }
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(app, ctx, { filename: tag });
  ctx.__errs = errs;
  return ctx;
}

const ev = (ctx, code) => vm.runInContext(code, ctx);
async function ready(ctx) {
  for (let i = 0; i < 400; i++) {
    if (ev(ctx, "typeof READY!=='undefined'&&READY===true")) return;
    await new Promise(r => setTimeout(r, 25));
  }
  throw new Error("Strona nie wstała (READY)");
}

function runOneGame(ctx, seed, ta, tb, lvl, extraW) {
  ctx.__args = [seed, ta, tb, lvl, extraW || {}];
  return ev(ctx, `(() => {
    const [seed, ta, tb, lvl, extraW] = __args;
    const mkSide = ti => {
      const s = duelSide(tdDeck(ti));
      s.W = Object.assign(botLvlW(lvl), extraW);
      if (lvl === "trudny") s.look = 1;
      return s;
    };
    const L = [];
    const G = makeGame(mkSide(ta), mkSide(tb), seed, L);
    if (!G.over) {
      for (const p of G.P) G.setupSide(p);
      G.finishSetup();
      let guard = 0;
      while (!G.over && guard++ < 300) {
        G.startTurn();
        if (G.over) break;
        G.botTurn();
        if (!G.over) G.endTurn();
      }
    }
    const o = G.over || {};
    return {
      w: o.w, why: o.why, T: o.T, rngN: G.rngN(),
      log: L.join("\\n"),
      stan: JSON.stringify(G.stanGry(null)),
      sqErr: G.sqSt ? G.sqSt().err : 0
    };
  })()`);
}

function patchForHooks(src) {
  const anchor = "botAdvice:i=>{";
  const idx = src.indexOf(anchor);
  if (idx < 0) throw new Error("Nie znaleziono kotwicy botAdvice w silniku");
  const hooks = `_tPick:(t,o,mn,mx,th)=>pick(t,o,mn,mx,th),_tBotWybor:()=>botWybor(),_tBwIsOd:ti=>bwIsOd(ti),_tBwFromDisc:ti=>bwIsFromDiscard(ti),_tSqCands:(S,pi,seq,ds,p,cap)=>sqCands(S,pi,seq,ds,p,cap),_tSnap:()=>laSnap(),_tSetH:i=>{H=i;},_tPut:(p,c)=>put(p,c),`;
  return src.slice(0, idx) + hooks + src.slice(idx);
}

(async () => {
  const newHtml = fs.readFileSync(path.join(ROOT, "dist", "pages-live", "index.html"), "utf8");
  const baseHtml = execFileSync("git", ["show", `${BASE_COMMIT}:index.html`], {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024
  });

  const ctxNew = makeCtx(newHtml, "pages-live-new.js", patchForHooks);
  const ctxBase = makeCtx(baseHtml, "pages-live-base.js");
  await Promise.all([ready(ctxNew), ready(ctxBase)]);

  assert.equal(ev(ctxNew, "BOTW_DEF.bwV"), 1, "BOTW_DEF.bwV musi domyślnie wynosić 1");
  for (const lvl of ["latwy", "sredni", "normalny", "trudny"]) {
    assert.equal(ev(ctxNew, `botLvlW("${lvl}").bwV`), 1, `botLvlW("${lvl}").bwV musi wynosić 1`);
  }

  // 1) Bit-for-bit parity: explicit bwV: 0 vs origin/main (b8c0675) on 6 games
  const nDecks = ev(ctxNew, "TDECKS.length");
  assert.ok(nDecks >= 2, "Za mało talii TDECKS");
  const parityCases = [
    [101, 0, 1, "normalny", { bwV: 0, polV: 0 }],
    [202, 1, 2 % nDecks, "normalny", { bwV: 0, polV: 0 }],
    [303, 2 % nDecks, 0, "normalny", { bwV: 0, polV: 0 }],
    [404, 0, 1, "trudny", { bwV: 0, polV: 0, sqNb: 30, sqR: 1 }],
    [505, 1, 2 % nDecks, "trudny", { bwV: 0, polV: 0, sqNb: 30, sqR: 1 }],
    [606, 2 % nDecks, 0, "trudny", { bwV: 0, polV: 0, sqNb: 30, sqR: 1 }]
  ];
  for (const [seed, ta, tb, lvl, extraW] of parityCases) {
    const baseW = Object.assign({}, extraW);
    delete baseW.bwV;
    delete baseW.polV;
    const rA = runOneGame(ctxBase, seed, ta, tb, lvl, baseW);
    const rB = runOneGame(ctxNew, seed, ta, tb, lvl, extraW);
    assert.equal(rB.w, rA.w, `parity w seed=${seed}`);
    assert.equal(rB.why, rA.why, `parity why seed=${seed}`);
    assert.equal(rB.T, rA.T, `parity T seed=${seed}`);
    assert.equal(rB.rngN, rA.rngN, `parity rngN seed=${seed}`);
    assert.equal(rB.log, rA.log, `parity log seed=${seed}`);
    assert.equal(rB.stan, rA.stan, `parity stan seed=${seed}`);
  }
  console.log("ok  bwV:0 bit-for-bit == " + BASE_COMMIT + " (6 partii)");

  // 2) Unit tests for all 4 fixes (100% zero hardcoded card names)
  const unitRes = ev(ctxNew, `(() => {
    const mkCard = o => Object.assign({ k: "syn_" + Math.random().toString(36).slice(2, 8), _roles: [], _S: {}, _atks: [], at: [], ab: [], w: [], r: [], t: ["Colorless"], e: "", rc: 1, _prizes: 1 }, o);
    const mkAtk = (n, cost, base, eff) => ({ n, cost: cost.length, need: cost.reduce((m, t) => (m[t] = (m[t] || 0) + 1, m), {}), base, bonus: 0, eff: eff != null ? eff : base, e: "" });
    const mkEnergy = (ty, n) => mkCard({ n: n || ("Syn " + ty + " Energy"), c: "E", sub: "Basic", basicE: true, _etype: ty, t: [ty] });
    const mkPoke = (o) => {
      const c = mkCard(Object.assign({ c: "P", sub: o.stage || "Basic", stage: o.stage || "Basic", hp: 100 }, o));
      c._prizes = o._prizes || (o.ex || o.mega ? 2 : 1);
      return c;
    };
    const mkGame = (bwV, extraW) => {
      const d = tdDeck(0);
      const A = duelSide(d), B = duelSide(tdDeck(1 % TDECKS.length));
      A.W = Object.assign(botLvlW("normalny"), { bwV }, extraW || {});
      B.W = Object.assign(botLvlW("normalny"), { bwV }, extraW || {});
      const G = makeGame(A, B, 777, []);
      const p0 = G.P[0], p1 = G.P[1];
      p0.deck = []; p0.hand = []; p0.discard = []; p0.bench = []; p0.act = null;
      p1.deck = []; p1.hand = []; p1.discard = []; p1.bench = []; p1.act = null;
      p0.prizes = [mkEnergy("Fire"), mkEnergy("Fire")];
      p1.prizes = [mkEnergy("Fire"), mkEnergy("Fire")];
      G._tSetH(0);
      return { G, p0, p1 };
    };
    const attach = (f, list) => { f.att = list.slice(); f.e = list.map(x => x._etype); };
    const out = {};

    // Case 0: intent classification helpers
    {
      const { G } = mkGame(1);
      out.intent = {
        recFalse: !G._tBwIsOd("Weź z kupki odrzuconych (do 1)"),
        recFromTrue: G._tBwFromDisc("Weź z kupki odrzuconych (do 1)"),
        recEnFalse: !G._tBwIsOd("Put 1 card from your discard pile into your hand"),
        enemyFalse: !G._tBwIsOd("Test: z którego Pokémona rywala odrzucić Energię?"),
        enemyEnFalse: !G._tBwIsOd("Discard 1 Energy from opponent's Active Pokémon"),
        discTrue: G._tBwIsOd("Odrzuć 2 karty z ręki"),
        botTrue: G._tBwIsOd("Put 1 card on the bottom of your deck"),
        shufTrue: G._tBwIsOd("Shuffle 2 cards into your deck")
      };
    }

    // Case 1a: Recovery from discard via real G.wykonaj on a structurally located Item card
    {
      const recItem = CARDS.find(c => c && c.c === "T" && c.sub === "Item" && c._S && c._S.recover && c._S.recover.p && !c._S.draw && !c._S.search && !c._S.cost && (!c._S.recover.noRB));
      if (!recItem) throw new Error("Brak strukturalnego Itema recovery w CARDS");
      const runRec = bwV => {
        const { G, p0, p1 } = mkGame(bwV);
        const bas = mkPoke({ n: "SynBasA", hp: 100, _atks: [mkAtk("Hit", ["Colorless"], 40)] });
        p0.act = G._tPut(p0, bas);
        p1.act = G._tPut(p1, mkPoke({ n: "SynOppA", hp: 120 }));
        const target = mkPoke({ n: "SynDiscP", hp: 110, _atks: [mkAtk("Zap", ["Colorless"], 50)] });
        p0.discard = [target];
        p0.hand = [Object.assign({}, recItem)];
        p0.deck = [mkEnergy("Fire"), mkEnergy("Fire")];
        const actObj = G.akcjeLegalne(0).find(a => a.k === "trainer" && a.hi === 0);
        if (!actObj) throw new Error("Recovery Item nie jest legalny");
        G.wykonaj(actObj);
        return p0.hand.some(c => c && c.n === "SynDiscP");
      };
      out.recRealV0 = runRec(0);
      out.recRealV1 = runRec(1);
    }

    // Case 1b: sqCands does NOT block branching for recovery from discard when bwV:1 (and DOES block discard)
    {
      const recItem = CARDS.find(c => c && c.c === "T" && c.sub === "Item" && c._S && c._S.recover && c._S.recover.p && c._S.recover.e && c._S.recover.n === 1);
      if (!recItem) throw new Error("Brak strukturalnego Itema recover(p+e,n=1) w CARDS");
      const runSq = bwV => {
        const { G, p0, p1 } = mkGame(bwV, { sqV: 2, sqStrat: 1 });
        p0.act = G._tPut(p0, mkPoke({ n: "SynAct", hp: 100, _atks: [mkAtk("Hit", ["Fire"], 40)] }));
        p1.act = G._tPut(p1, mkPoke({ n: "SynOpp", hp: 100 }));
        p0.discard = [mkPoke({ n: "SynDiscP2", hp: 90, _atks: [mkAtk("Hit", ["Colorless"], 30)] }), mkEnergy("Fire")];
        p0.hand = [Object.assign({}, recItem)];
        p0.deck = [mkEnergy("Fire"), mkEnergy("Fire")];
        const cands = G._tSqCands(G._tSnap(), 0, [], 123, p0, 9);
        return cands.filter(c => c.key.includes("#")).length;
      };
      out.sqRecBranchesV0 = runSq(0);
      out.sqRecBranchesV1 = runSq(1);
    }

    // Case 2: Energy attach does NOT skip Active Pokémon when eNeed === 1
    {
      const runAtt = (bwV, fullAll) => {
        const { G, p0, p1 } = mkGame(bwV);
        const cAct = mkPoke({ n: "SynAct1", hp: 90, _atks: [mkAtk("Strike", ["Fire", "Fire"], 120)] });
        const cBen = mkPoke({ n: "SynBen2", hp: 200, _atks: [mkAtk("Heavy", ["Fire", "Fire", "Fire"], 130)] });
        const fAct = G._tPut(p0, cAct), fBen = G._tPut(p0, cBen);
        if (fullAll) {
          attach(fAct, [mkEnergy("Fire"), mkEnergy("Fire")]);
          attach(fBen, [mkEnergy("Fire"), mkEnergy("Fire"), mkEnergy("Fire")]);
        } else {
          attach(fAct, [mkEnergy("Fire")]);
          attach(fBen, [mkEnergy("Fire")]);
        }
        p0.act = fAct; p0.bench = [fBen];
        p1.act = G._tPut(p1, mkPoke({ n: "SynOpp", hp: 120 }));
        let picked = null;
        G._tPick("Test: do którego Pokémona przyłączyć Energię? (1 z 2, możesz skończyć)", [{ f: fAct, c: fAct.c }, { f: fBen, c: fBen.c }], 0, 1, sel => { picked = sel.map(x => x.f.c.n); });
        G._tBotWybor();
        return picked;
      };
      out.attachV0 = runAtt(0, false);
      out.attachV1 = runAtt(1, false);
      out.attachFullV1 = runAtt(1, true);
    }

    // Case 3a: Gust targets 2-prize KO over higher-HP non-KO Mega ex
    {
      const runGust = bwV => {
        const { G, p0, p1 } = mkGame(bwV);
        const fAct = G._tPut(p0, mkPoke({ n: "SynHero", hp: 200, _atks: [mkAtk("Blast", ["Fire"], 180)] }));
        attach(fAct, [mkEnergy("Fire")]);
        p0.act = fAct;
        p1.act = G._tPut(p1, mkPoke({ n: "SynWall", hp: 150 }));
        const b1 = G._tPut(p1, mkPoke({ n: "SynSmall", hp: 60, _prizes: 1 }));
        const b2 = G._tPut(p1, mkPoke({ n: "SynExKO", hp: 170, ex: true, _prizes: 2, ab: [{ ty: "Ability", n: "A", e: "Draw 1" }] }));
        const b3 = G._tPut(p1, mkPoke({ n: "SynMegaNoKO", hp: 300, mega: true, _prizes: 3 }));
        p1.bench = [b1, b2, b3];
        let picked = null;
        G._tPick("Którego Pokémona rywala wyciągnąć na Aktywnego?", p1.bench.map(f => ({ f, c: f.c })), 1, 1, sel => { picked = sel[0].f.c.n; });
        G._tBotWybor();
        return picked;
      };
      out.gustV0 = runGust(0);
      out.gustV1 = runGust(1);
    }

    // Case 3b: Discard Energy on opponent targets threat with most Energy (not weak low-HP)
    {
      const runDiscE = bwV => {
        const { G, p0, p1 } = mkGame(bwV);
        p0.act = G._tPut(p0, mkPoke({ n: "SynMe", hp: 150 }));
        p1.act = G._tPut(p1, mkPoke({ n: "SynOppWall", hp: 120 }));
        const bWeak = G._tPut(p1, mkPoke({ n: "SynWeak1E", hp: 60, _atks: [mkAtk("Tap", ["Colorless"], 20)] }));
        const bThreat = G._tPut(p1, mkPoke({ n: "SynThreat3E", hp: 200, _atks: [mkAtk("Doom", ["Fire", "Fire", "Fire"], 210)] }));
        attach(bWeak, [mkEnergy("Fire")]);
        attach(bThreat, [mkEnergy("Fire"), mkEnergy("Fire"), mkEnergy("Fire")]);
        p1.bench = [bWeak, bThreat];
        let picked = null;
        G._tPick("Test: z którego Pokémona rywala odrzucić Energię?", p1.bench.map(f => ({ f, c: f.c })), 1, 1, sel => { picked = sel[0].f.c.n; });
        G._tBotWybor();
        return picked;
      };
      out.discEV0 = runDiscE(0);
      out.discEV1 = runDiscE(1);
    }

    // Case 4: Discard from hand keeps gust, recover, ACE SPEC, matching evo; discards junk Basics
    {
      const runDiscH = bwV => {
        const { G, p0, p1 } = mkGame(bwV);
        p0.act = G._tPut(p0, mkPoke({ n: "SynLineBase", hp: 70, _atks: [mkAtk("Hit", ["Fire"], 20)] }));
        p1.act = G._tPut(p1, mkPoke({ n: "SynOpp", hp: 120 }));
        p1.bench = [G._tPut(p1, mkPoke({ n: "SynOppB", hp: 90 }))];
        const cRec = mkCard({ n: "SynRec", c: "T", sub: "Item", _roles: ["recover"], _S: { recover: { n: 1, p: 1 } } });
        const cGust = mkCard({ n: "SynGust", c: "T", sub: "Supporter", _roles: ["gust"] });
        const cAce = mkCard({ n: "SynAce", c: "T", sub: "Tool", ace: true });
        const cEvo = mkPoke({ n: "SynLineS1", stage: "Stage 1", ev: "SynLineBase", hp: 120 });
        const cJunk1 = mkPoke({ n: "SynJunk", stage: "Basic", hp: 60 });
        const cJunk2 = mkPoke({ n: "SynJunk", stage: "Basic", hp: 60 });
        // cVal === 0 for all of them when we put another Supporter? No, leave hand with cRec, cGust, cAce, cEvo, cJunk1, cJunk2:
        p0.hand = [cRec, cGust, cAce, cEvo, cJunk1, cJunk2];
        let dropped = null;
        G._tPick("Odrzuć 2 karty z ręki", p0.hand.map(c => ({ c })), 2, 2, sel => { dropped = sel.map(x => x.c.n); });
        G._tBotWybor();
        return dropped;
      };
      out.discHV0 = runDiscH(0);
      out.discHV1 = runDiscH(1);
    }

    // Case 5: Heal picks damaged Active, returns 0 when all undamaged
    {
      const runHeal = (bwV, damaged) => {
        const { G, p0, p1 } = mkGame(bwV);
        const fAct = G._tPut(p0, mkPoke({ n: "SynActDmg", hp: 150 }));
        const fBen = G._tPut(p0, mkPoke({ n: "SynBenFull", hp: 250 }));
        fAct.dmg = damaged ? 120 : 0;
        fBen.dmg = 0;
        p0.act = fAct; p0.bench = [fBen];
        p1.act = G._tPut(p1, mkPoke({ n: "SynOpp", hp: 120 }));
        let picked = null;
        G._tPick("Test: ulecz Pokémona", [{ f: fAct, c: fAct.c }, { f: fBen, c: fBen.c }], 0, 1, sel => { picked = sel.map(x => x.f.c.n); });
        G._tBotWybor();
        return picked;
      };
      out.healV0 = runHeal(0, true);
      out.healV1 = runHeal(1, true);
      out.healNoneV1 = runHeal(1, false);
    }

    // Case 6: Search tie-breaker (!od) beats options[0]
    {
      const runSearchTie = bwV => {
        const { G, p0, p1 } = mkGame(bwV);
        p0.act = G._tPut(p0, mkPoke({ n: "SynStarter", hp: 80 }));
        p0.bench = [G._tPut(p0, mkPoke({ n: "SynB1", hp: 80 })), G._tPut(p0, mkPoke({ n: "SynB2", hp: 80 }))];
        p1.act = G._tPut(p1, mkPoke({ n: "SynOpp", hp: 120 }));
        const cPlain = mkPoke({ n: "SynVanilla", hp: 60, _atks: [mkAtk("Ping", ["Colorless"], 10)] });
        const cDraw = mkPoke({ n: "SynDrawAb", hp: 110, ab: [{ ty: "Ability", n: "Draw", e: "Draw 2 cards." }], _atks: [mkAtk("Hit", ["Colorless"], 80)] });
        p0.deck = [cPlain, cDraw];
        let picked = null;
        G._tPick("Wybierz Pokémona z talii (do 1)", [{ c: cPlain }, { c: cDraw }], 1, 1, sel => { picked = sel.map(x => x.c.n); });
        G._tBotWybor();
        return picked;
      };
      out.searchTieV0 = runSearchTie(0);
      out.searchTieV1 = runSearchTie(1);
    }

    return out;
  })()`);

  const res = JSON.parse(JSON.stringify(unitRes));
  assert.deepEqual(res.intent, {
    recFalse: true, recFromTrue: true, recEnFalse: true,
    enemyFalse: true, enemyEnFalse: true,
    discTrue: true, botTrue: true, shufTrue: true
  }, "bwIsOd intent classification");
  assert.equal(res.recRealV0, false, "bwV:0 reprodukuje błąd recovery");
  assert.equal(res.recRealV1, true, "bwV:1 naprawia recovery z kupki odrzuconych");
  assert.equal(res.sqRecBranchesV0, 0, "bwV:0 blokuje rozgałęzianie recovery w sqCands");
  assert.ok(res.sqRecBranchesV1 >= 2, `bwV:1 rozgałęzia recovery w sqCands (dostałem ${res.sqRecBranchesV1})`);
  assert.deepEqual(res.attachV0, ["SynBen2"], "bwV:0 pomija Aktywnego");
  assert.deepEqual(res.attachV1, ["SynAct1"], "bwV:1 nie pomija Aktywnego przy eNeed===1");
  assert.deepEqual(res.attachFullV1, [], "bwV:1 zatrzymuje opcjonalny attach gdy wszyscy mają komplet Energii");
  assert.equal(res.gustV0, "SynMegaNoKO", "bwV:0 wybiera najwyższe HP zamiast KO");
  assert.equal(res.gustV1, "SynExKO", "bwV:1 wybiera KO za 2 nagrody");
  assert.equal(res.discEV0, "SynWeak1E", "bwV:0 traktuje odrzucenie Energii rywala jak od=true");
  assert.equal(res.discEV1, "SynThreat3E", "bwV:1 celuje w najgroźniejszego Pokémona rywala z 3 Energią");
  assert.deepEqual(res.discHV0, ["SynRec", "SynGust"], "bwV:0 wyrzuca recovery i gust");
  assert.deepEqual(res.discHV1, ["SynJunk", "SynJunk"], "bwV:1 wyrzuca zbędne karty i zachowuje recovery/gust/ACE/evo");
  assert.deepEqual(res.healV0, ["SynBenFull"], "bwV:0 leczy nieuszkodzonego Pokémona");
  assert.deepEqual(res.healV1, ["SynActDmg"], "bwV:1 leczy uszkodzonego Aktywnego");
  assert.deepEqual(res.healNoneV1, [], "bwV:1 nie marnuje opcjonalnego leczenia przy 0 obrażeń");
  assert.deepEqual(res.searchTieV0, ["SynVanilla"], "bwV:0 bierze options[0] przy remisie");
  assert.deepEqual(res.searchTieV1, ["SynDrawAb"], "bwV:1 używa tie-breakera Ability/potencjał");
  console.log("ok  testy jednostkowe wszystkich 4 napraw + leczenie + sqCands + tie-breaker");

  // 3) 6 quick games with bwV: 1 (0 JS errors, 0 sqErr)
  const err0 = ctxNew.__errs.length;
  const runCases = [
    [701, 0, 1, "normalny", {}],
    [702, 1, 2 % nDecks, "normalny", {}],
    [703, 2 % nDecks, 0, "normalny", {}],
    [801, 0, 1, "trudny", { sqNb: 30, sqR: 1 }],
    [802, 1, 2 % nDecks, "trudny", { sqNb: 30, sqR: 1 }],
    [803, 2 % nDecks, 0, "trudny", { sqNb: 30, sqR: 1 }]
  ];
  let sqErrTot = 0;
  for (const [seed, ta, tb, lvl, extraW] of runCases) {
    const r = runOneGame(ctxNew, seed, ta, tb, lvl, extraW);
    assert.ok(r.w === 0 || r.w === 1 || r.w === -1, `gra bwV:1 seed=${seed} nie skończyła się poprawnie: ${JSON.stringify(r.w)}`);
    sqErrTot += r.sqErr || 0;
  }
  assert.equal(sqErrTot, 0, `sqErr=${sqErrTot}`);
  assert.equal(ctxNew.__errs.length - err0, 0, `JS errors: ${ctxNew.__errs.slice(err0).join(" | ")}`);
  console.log("ok  6 partii z domyślnym bwV:1 (0 błędów JS, 0 sqErr)");
  process.exit(0);
})().catch(e => {
  console.error("FAIL:", e);
  process.exit(1);
});
