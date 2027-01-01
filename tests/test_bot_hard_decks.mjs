import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const require = createRequire(import.meta.url);
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
process.env.SITE = process.env.SITE || ROOT;
const BASE_COMMIT = process.env.HD_BASE_COMMIT || "9cf1317";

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
  const hooks = `_t:{hdAttach,hdGain,hdLoses,attachEnergy,playSupporter,hdAgain,attacker,atks,eNeed,setT:t=>{ T=t; cur=0; }},`;
  return src.slice(0, idx) + hooks + src.slice(idx);
}

const HD = { hdV: 1 };
(async () => {
  const newHtml = fs.readFileSync(path.join(ROOT, "dist", "pages-live", "index.html"), "utf8");
  const baseHtml = execFileSync("git", ["show", `${BASE_COMMIT}:index.html`], { cwd: ROOT, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  const ctxNew = makeCtx(newHtml, "hd-new.js", patchForHooks), ctxBase = makeCtx(baseHtml, "hd-base.js");
  await Promise.all([ready(ctxNew), ready(ctxBase)]);
  assert.equal(ev(ctxNew, "BOTW_DEF.hdV"), 1, "hdV domyślnie 1");
  assert.equal(ev(ctxNew, "VAL_NET.n_in"), 108, "VAL_NET.n_in musi wynosić 108");
  assert.equal(ev(ctxNew, "typeof VAL_NET_OLD"), "undefined", "VAL_NET_OLD powinno być usunięte");

  // 1) hdV:0 (normalny, vnV:0) = baza bit w bit (3 partie) + trudny z VAL_NET 108 bez błędów (3 partie)
  for (const [seed, ta, tb, lvl] of [[101, 0, 1, "normalny"], [202, 1, 2, "normalny"], [303, 2, 0, "normalny"]]) {
    const a = runOneGame(ctxBase, seed, ta, tb, lvl, {}), b = runOneGame(ctxNew, seed, ta, tb, lvl, { hdV: 0 });
    for (const k of ["w", "why", "T", "rngN", "log", "stan"]) assert.equal(b[k], a[k], `zgodność ${k} seed=${seed}`);
  }
  for (const [seed, ta, tb] of [[404, 0, 1], [505, 1, 2], [606, 2, 0]]) {
    const b = runOneGame(ctxNew, seed, ta, tb, "trudny", { sqNb: 30, sqR: 1, hdV: 0 });
    assert.ok(b.why, `trudny hdV:0 bez wyniku seed=${seed}`);
    assert.equal(b.sqErr, 0, `trudny hdV:0 sqErr seed=${seed}`);
  }
  console.log(`ok  hdV:0 normalny bit w bit == ${BASE_COMMIT} (3 partie) + trudny VAL_NET=108 OK (3 partie)`);

  // 2) testy jednostkowe na sztucznych kartach
  const u = ev(ctxNew, `(() => {
    const card = o => Object.assign({ k: "syn" + Math.random(), _roles: [], _S: {}, _atks: [], at: [], ab: [], w: [], r: [], t: ["Colorless"], e: "", rc: 1, _prizes: 1 }, o);
    const atk = (n, cost, base) => ({ n, cost: cost.length, need: cost.filter(t => t !== "Colorless").reduce((m, t) => (m[t] = (m[t] || 0) + 1, m), {}), base, bonus: 0, eff: base, e: "" });
    const en = ty => card({ n: "Syn " + ty, c: "E", sub: "Basic", basicE: true, _etype: ty, t: [ty] });
    const poke = (n, A, o) => card(Object.assign({ n, c: "P", sub: "Basic", stage: "Basic", hp: 200, _atks: A, at: A }, o || {}));
    const mon = c => ({ c, att: [], e: [], dmg: 0, in: -5, ev: -1 });
    const game = (hdV, act, bench, hand) => { const A = duelSide(tdDeck(0)), B = duelSide(tdDeck(1)); A.W = Object.assign(botLvlW("normalny"), { hdV, emV: 0 }); B.W = Object.assign(botLvlW("normalny"), { hdV: 0 });
      const G = makeGame(A, B, 777, []); for (const q of G.P) G.setupSide(q); G.finishSetup(); const h = G.botAdvice && G._t; h.setT(5); const p = G.P[0], o = G.P[1]; p.turns = 3; p.att = p.sup = -1;
      p.act = mon(act); p.bench = bench.map(mon); p.hand = hand; p.deck.push(en("Fire"), en("Water")); p._pay = {}; o.act = mon(poke("Syn Cel", [atk("a", ["Colorless"], 10)])); o.bench = [mon(poke("Syn Cel2", []))]; return { G, h, p, o }; };
    const out = {}, cnt = f => f.att.length;
    // hdAttach: silniejszy cel potrzebuje Fire, w ręce tylko Water – przyłącz tam, gdzie pasuje
    for (const v of [0, 1]) { const { h, p } = game(v, poke("Syn Fire", [atk("x", ["Fire"], 200)]), [poke("Syn Water", [atk("y", ["Water"], 40)])], [en("Water")]); out["cel" + v] = h.attacker(p).c.n; h.attachEnergy(p); out["att" + v] = [cnt(p.act), cnt(p.bench[0]), p.hand.length]; }
    { const { h, p } = game(1, poke("Syn Fire", [atk("x", ["Fire"], 200)]), [poke("Syn Fire2", [atk("y", ["Fire"], 40)])], [en("Water")]); out.zero = h.hdGain(p, p.act, p.hand[0]); h.attachEnergy(p); out.nic = [cnt(p.act), cnt(p.bench[0]), p.hand.length]; }
    // hdPrep: Energia trafia na stół, zanim Supporter wtasuje rękę
    const sup = () => card({ n: "Syn Sup", c: "T", sub: "Supporter", e: "Shuffle your hand into your deck. Then, draw 6 cards.", _S: { draw: { n: 6 } } });
    for (const v of [0, 1]) { const { h, p, o } = game(v, poke("Syn Fire", [atk("x", ["Fire", "Fire"], 200)]), [], [sup(), en("Fire")]); h.playSupporter(p, o, false); out["ord" + v] = [cnt(p.act), p.sup === 5]; }
    out.loses = ["Shuffle your hand into your deck. Then, draw 6 cards.", "Each player shuffles their hand into their deck.", "Discard your hand and draw 7 cards.", "Draw 3 cards.", "Search your deck for a card."].map(e => h0(e)); function h0(e) { return game(1, poke("S", []), [], []).h.hdLoses({ e }); }
    // hdAgain: zdolność dobierania nowego Aktywnego i Energia jeszcze przed atakiem
    { const ab = poke("Syn Dobieracz", [atk("x", ["Fire"], 50)], { ab: [{ n: "Syn Ab", ty: "Ability", e: "" }], _S: { draw: { mode: "add", n: 2, actOnly: 1 } } }), { h, p, o } = game(1, ab, [], [en("Fire")]); h.hdAgain(p, o); out.again = [p.act.used === 5, cnt(p.act)]; }
    return JSON.stringify(out);
  })()`);
  const r = JSON.parse(u);
  assert.equal(r.cel1, "Syn Fire"); assert.deepEqual(r.att0, [0, 0, 1], "stara gałąź marnuje przyłączenie"); assert.deepEqual(r.att1, [0, 1, 0], "hdAttach: pasujący cel");
  assert.equal(r.zero, 0); assert.deepEqual(r.nic, [0, 0, 1], "bez pożytku nie przyłączaj");
  assert.deepEqual(r.ord0, [0, true]); assert.deepEqual(r.ord1, [1, true], "hdPrep: Energia przed Supporterem");
  assert.deepEqual(r.loses, [true, true, true, false, false]); assert.deepEqual(r.again, [true, 1], "hdAgain");
  console.log("ok  hdAttach, hdPrep/hdLoses, hdAgain (sztuczne karty)");

  // 3) zero nazw kart w dodanym kodzie
  const diff = execFileSync("git", ["diff", "-U0", BASE_COMMIT, "--", "src"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 }).split("\n");
  const old = diff.filter(l => /^-(?!--)/.test(l)).join("\n"), add = diff.filter(l => /^\+(?!\+\+)/.test(l)).join("\n");
  const names = [...new Set(JSON.parse(ev(ctxNew, "JSON.stringify(CARDS.map(c=>c.n))")))]; assert.ok(names.length > 500);
  const esc = n => new RegExp("(?<![\\w])" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\w])", "g"), ile = (t, n) => (t.match(esc(n)) || []).length;
  const hits = names.filter(n => ile(add, n) > ile(old, n)); assert.deepEqual(hits, [], "nazwy kart w dodanym kodzie");
  console.log(`ok  0 z ${names.length} nazw kart w dodanym kodzie`);

  // 4) 12 partii z domyślnym hdV:1 i VAL_NET=108 bez błędów
  let sq = 0; for (let i = 0; i < 12; i++) { const m = i % 2, g = runOneGame(ctxNew, 9000 + i * 31, i % 10, (i * 3 + 1) % 10, m ? "trudny" : "normalny", m ? { sqNb: 30, sqR: 1 } : {}); assert.ok(g.why, "partia bez wyniku " + i); sq += g.sqErr; }
  assert.equal(sq, 0, "sqErr"); assert.deepEqual(ctxNew.__errs, [], "błędy JS");
  console.log("ok  12 partii domyślny hdV:1 + VAL_NET=108, 0 błędów JS, 0 sqErr");
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
