#!/usr/bin/env node
// test_bot_tactics_yt.mjs – deterministyczne testy reguł YT w 09c-gym-engine.js (ytIono, ytEng, ytStall, ytDenyEx, bSpr).
// Uruchomienie: node tests/test_bot_tactics_yt.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
process.env.SITE = process.env.SITE || ROOT;
const { loadPage, ev, ready } = require("./flow-node.js");

const PAGE = path.join(ROOT, "dist", "homelab", "index.html");
let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}

const P = loadPage(PAGE);
await ready(P);

// Helpery w kontekście załadowanej strony
ev(P, `
  globalThis.__YT = {
    card(pred, side = 0) {
      const c = typeof pred === "string"
        ? (CARDS.find(x => x && x.n === pred) || CARDS.find(x => x && x.n && x.n.toLowerCase() === pred.toLowerCase()))
        : CARDS.find(pred);
      if (!c) throw new Error("Brak karty: " + String(pred));
      return Object.assign({}, c, { _owner: side });
    },
    mk(cardOrPred, opts = {}, side = 0) {
      const c = typeof cardOrPred === "object" && cardOrPred && cardOrPred.c
        ? cardOrPred
        : this.card(cardOrPred, side);
      const f = { c, att: [], e: [], dmg: opts.dmg || 0, in: -5, ev: -2, tool: null, under: [] };
      for (const en of (opts.e || [])) {
        const ec = this.card(x => x && x.basicE && (x._etype === en || x.n === en), side);
        f.att.push(ec);
        f.e.push(ec._etype || en);
      }
      return f;
    },
    newGame(W0 = {}, W1 = {}, seed = 1337) {
      const A = duelSide(tdDeck(0)), B = duelSide(tdDeck(0));
      A.W = Object.assign({}, BOTW_DEF, W0);
      B.W = Object.assign({}, BOTW_DEF, W1);
      const logs = [];
      const g = makeGame(A, B, seed, logs, {});
      g.setupSide(g.P[0]);
      g.setupSide(g.P[1]);
      g.finishSetup();
      while (g.cur !== 0 && !g.over) {
        g.startTurn();
        if (g.over) break;
        g.endTurn();
      }
      g.startTurn();
      if (g.T < 2 && !g.over) {
        g.endTurn();
        g.startTurn();
        if (g.cur !== 0) { g.endTurn(); g.startTurn(); }
      }
      // Wyczyść ewentualne efekty startowe
      const p0 = g.P[0], p1 = g.P[1];
      p0.sup = -1; p0.att = -1; p0.ret = -1; p0.stad = -1; p0.noItem = -1; p0.koT = -9;
      p1.sup = -1; p1.att = -1; p1.ret = -1; p1.stad = -1; p1.noItem = -1; p1.koT = -9;
      p0.turns = 3; p1.turns = 3;
      p0._spr = null; p1._spr = null;
      return { g, p0, p1, logs };
    },
    setPrizes(p, n) {
      while (p.prizes.length > n) p.deck.push(p.prizes.pop());
      while (p.prizes.length < n && p.deck.length) p.prizes.push(p.deck.pop());
      p.taken = 6 - p.prizes.length;
    }
  };
`);

// Sprawdzenie domyślnych wartości BOTW_DEF
check("BOTW_DEF zawiera parametry taktyk YT", () => {
  const keys = ev(P, `({ytIono:BOTW_DEF.ytIono,ytEng:BOTW_DEF.ytEng,ytStall:BOTW_DEF.ytStall,ytDenyEx:BOTW_DEF.ytDenyEx,bSpr:BOTW_DEF.bSpr})`);
  for (const k of ["ytIono", "ytEng", "ytStall", "ytDenyEx", "bSpr"]) {
    assert.ok(k in keys, `brak ${k} w BOTW_DEF`);
  }
});

// 1. T01: ytIono — nie marnuj Judge/Iono przy małej ręce rywala i >= 4 nagrodach
check("T01 ytIono: blokuje marnowanie Judge gdy rywal ma <=2 karty i >=4 nagrody", () => {
  const res = ev(P, `(() => {
    const run = (ytIono) => {
      const { g, p0, p1 } = __YT.newGame({ ytIono, sqV: 0 });
      p0.act = __YT.mk("Dreepy", {}, 0); p0.bench = [];
      p1.act = __YT.mk("Dreepy", {}, 1); p1.bench = [];
      p0.hand = [__YT.card("Judge", 0)];
      p1.hand = [__YT.card("Dreepy", 1)]; // 1 karta
      __YT.setPrizes(p0, 4);
      __YT.setPrizes(p1, 5);
      return g.botAdvice(0).sup;
    };
    return { off: run(0), on: run(1) };
  })()`);
  assert.equal(res.off, "Judge", `bez ytIono bot powinien zagrać Judge, dostał ${res.off}`);
  assert.equal(res.on, null, `z ytIono bot nie powinien marnować Judge, dostał ${res.on}`);
});

// 1b. T01: ytIono — premiuje Judge gdy rywal ma >=5 kart na ręce
check("T01 ytIono: premiuje Judge ponad zwykły draw-3 gdy rywal ma >=5 kart", () => {
  const res = ev(P, `(() => {
    const draw3 = CARDS.find(c => c && c.sub === "Supporter" && c._S && c._S.draw && c._S.draw.mode === "add" && c._S.draw.n === 3 && !c._S.draw.both && !c._S.draw.cond && !c._S.search && !c._S.tutor);
    if (!draw3) throw new Error("Brak Supportera draw-3");
    const run = (ytIono) => {
      const { g, p0, p1 } = __YT.newGame({ ytIono, sqV: 0 });
      p0.act = __YT.mk("Dreepy", {}, 0); p0.bench = [];
      p1.act = __YT.mk("Dreepy", {}, 1); p1.bench = [];
      p0.hand = [__YT.card("Judge", 0), Object.assign({}, draw3, { _owner: 0 }), __YT.card("Dreepy", 0), __YT.card("Dreepy", 0), __YT.card("Dreepy", 0)];
      p1.hand = Array.from({ length: 6 }, () => __YT.card("Dreepy", 1));
      __YT.setPrizes(p0, 4);
      __YT.setPrizes(p1, 4);
      return g.botAdvice(0).sup;
    };
    return { draw3: draw3.n, off: run(0), on: run(1) };
  })()`);
  assert.equal(res.off, res.draw3, `bez ytIono spodziewano się ${res.draw3}, dostał ${res.off}`);
  assert.equal(res.on, "Judge", `z ytIono spodziewano się Judge, dostał ${res.on}`);
});

// 1c. T01: ytIono — Unfair Stamp nie jest marnowany przy oh<=2 && opz>=4, ale jest grany przy oh>=5
check("T01 ytIono: steruje timingiem Unfair Stamp po KO", () => {
  const res = ev(P, `(() => {
    const run = (oh, opz, ytIono) => {
      const { g, p0, p1 } = __YT.newGame({ ytIono, sqV: 0 });
      p0.koT = g.T - 1;
      p0.act = __YT.mk("Dreepy", {}, 0); p0.bench = [__YT.mk("Dreepy", {}, 0)];
      p1.act = __YT.mk("Dreepy", {}, 1); p1.bench = [];
      const us = __YT.card("Unfair Stamp", 0);
      p0.hand = [us];
      p1.hand = Array.from({ length: oh }, () => __YT.card("Dreepy", 1));
      __YT.setPrizes(p0, 5);
      __YT.setPrizes(p1, opz);
      g.botTurn();
      return p0.discard.some(c => c && c.n === "Unfair Stamp");
    };
    return {
      wasteOff: run(1, 5, 0),
      wasteOn: run(1, 5, 1),
      bigHandOn: run(5, 4, 1),
    };
  })()`);
  assert.equal(res.wasteOff, true, "bez ytIono Unfair Stamp zostałby zużyty przy małej ręce");
  assert.equal(res.wasteOn, false, "z ytIono Unfair Stamp powinien zostać zachowany przy oh=1, opz=5");
  assert.equal(res.bigHandOn, true, "z ytIono Unfair Stamp powinien zostać zagrany przy oh=5, opz=4");
});

// 2. T02: ytEng — premiuje sniping 2-nagrodowego silnika (Fezandipiti ex) i 1-nagrodowego (Noctowl)
check("T02 ytEng: wyciąga Fezandipiti ex z ławki zamiast zwykłego 2-nagrodowca z energią", () => {
  const res = ev(P, `(() => {
    const vanilla2 = CARDS.find(c => c && c.c === "P" && (c._prizes || 1) === 2 && !(c.ab || []).length && (c.hp || 0) <= 210 && (c.hp || 0) >= 120 && c.stage === "Basic");
    if (!vanilla2) throw new Error("Brak zwykłego 2-nagrodowca");
    const run = (ytEng) => {
      const { g, p0, p1 } = __YT.newGame({ ytEng, sqV: 0, ngV: 0, bmV: 0, ytStall: 0 });
      p0.act = __YT.mk("Dragapult ex", { e: ["Fire", "Psychic"] }, 0);
      // Upewnij się że dmg wystarcza na oba (Fezandipiti ex ma 210 HP, Dragapult ex bije 200 -> daj Fez 10 dmg)
      p1.act = __YT.mk(vanilla2, { e: ["Fire", "Fire"] }, 1);
      // daj aktywnemu 20 dmg by na pewno był w zasięgu KO i miał wyższą bazową wartość przez energię
      p1.act.dmg = Math.max(0, p1.act.c.hp - 180);
      const fez = __YT.mk("Fezandipiti ex", { dmg: 30 }, 1);
      p1.bench = [fez];
      p0.hand = [__YT.card("Boss's Orders", 0)];
      __YT.setPrizes(p0, 4); __YT.setPrizes(p1, 4);
      return g.botAdvice(0).gust;
    };
    return { v2: vanilla2.n, off: run(0), on: run(1) };
  })()`);
  assert.equal(res.off, null, `bez ytEng nie powinien zamieniać ${res.v2} z energią na Fezandipiti ex, dostał ${res.off}`);
  assert.equal(res.on, "Fezandipiti ex", `z ytEng powinien wybrać Fezandipiti ex, dostał ${res.on}`);
});

check("T02 ytEng: premiuje sniping Noctowl z ławki zamiast zwykłego 1-nagrodowca z energią", () => {
  const res = ev(P, `(() => {
    const evSet = new Set(CARDS.filter(c => c && c.ev).map(c => c.ev));
    const vanilla1 = CARDS.find(c => c && c.c === "P" && (c._prizes || 1) === 1 && !(c.ab || []).length && !evSet.has(c.n) && c.stage === "Basic" && (c.hp || 0) <= 100);
    const run = (ytEng) => {
      const { g, p0, p1 } = __YT.newGame({ ytEng, sqV: 0, ngV: 0, bmV: 0, ytStall: 0 });
      p0.act = __YT.mk("Dragapult ex", { e: ["Fire", "Psychic"] }, 0);
      // Aktywny 1-nagrodowiec z 4 energiami: bez ytEng 100 + 4*15 = 160 vs Noctowl 100 + 40 + 5 = 145
      p1.act = __YT.mk(vanilla1, { e: ["Fire", "Fire", "Fire", "Fire"] }, 1);
      const noctowl = __YT.card(x => x && x.n === "Noctowl" && (x.ab || []).length > 0, 1);
      p1.bench = [__YT.mk(noctowl, {}, 1)];
      p0.hand = [__YT.card("Boss's Orders", 0)];
      __YT.setPrizes(p0, 4); __YT.setPrizes(p1, 4);
      return g.botAdvice(0).gust;
    };
    return { v1: vanilla1.n, off: run(0), on: run(1) };
  })()`);
  assert.equal(res.off, null, `bez ytEng nie powinien zamieniać aktywnego na Noctowl, dostał ${res.off}`);
  assert.equal(res.on, "Noctowl", `z ytEng powinien wybrać Noctowl, dostał ${res.on}`);
});

// 3. T05: ytStall — Boss Stall na ciężkie wsparcie bez energii przy małej ręce rywala
check("T05 ytStall: wyciąga ciężkie wsparcie bez energii przy ręce rywala <=3 i braku KO", () => {
  const res = ev(P, `(() => {
    const run = (ytStall, opHandN) => {
      const { g, p0, p1 } = __YT.newGame({ ytStall, sqV: 0, ngV: 0, bmV: 0 });
      // Dreepy ma niski atak (brak KO)
      p0.act = __YT.mk("Dreepy", { e: ["Psychic"] }, 0);
      // Aktywny rywala ma niski retreat (1) i brak ataku / 0 energii
      p1.act = __YT.mk("Dreepy", {}, 1);
      // Na ławce rywala Dudunsparce (RC=3, zdolność Run Away Draw, 0 energii, wysokie HP)
      p1.bench = [__YT.mk("Dudunsparce", {}, 1)];
      p0.hand = [__YT.card("Boss's Orders", 0)];
      p1.hand = Array.from({ length: opHandN }, () => __YT.card("Dreepy", 1));
      __YT.setPrizes(p0, 4); __YT.setPrizes(p1, 4);
      return g.botAdvice(0).gust;
    };
    return { off: run(0, 2), onSmall: run(1, 2), onBig: run(1, 5) };
  })()`);
  assert.equal(res.off, null, `bez ytStall nie powinien stallować, dostał ${res.off}`);
  assert.equal(res.onSmall, "Dudunsparce", `z ytStall i małą ręką rywala powinien wyciągnąć Dudunsparce, dostał ${res.onSmall}`);
  assert.equal(res.onBig, null, `z ytStall przy ręce rywala 5 nie powinien stallować, dostał ${res.onBig}`);
});

// 4. T07: ytDenyEx — nie dokłada pasywnego 2-nagrodowego ex gdy rywal ma <=2 nagrody i ławka nie jest pusta
check("T07 ytDenyEx: unika dokładania pasywnego ex przy <=2 nagrodach rywala (nie przy pustej ławce)", () => {
  const res = ev(P, `(() => {
    const run = (ytDenyEx, benchN) => {
      const { g, p0, p1 } = __YT.newGame({ ytDenyEx, sqV: 0, bSpr: 0, bExLate: 0 });
      p0.act = __YT.mk("Dreepy", {}, 0);
      p0.bench = Array.from({ length: benchN }, () => __YT.mk("Dreepy", {}, 0));
      p1.act = __YT.mk("Dreepy", {}, 1); p1.bench = [];
      p0.hand = [__YT.card("Fezandipiti ex", 0)];
      p0.koT = -9; // brak aktywnego Flip the Script
      __YT.setPrizes(p0, 3); __YT.setPrizes(p1, 2);
      g.botTurn();
      return p0.bench.some(f => f.c.n === "Fezandipiti ex");
    };
    return { off: run(0, 1), onHasBench: run(1, 1), onEmptyBench: run(1, 0) };
  })()`);
  assert.equal(res.off, true, "bez ytDenyEx bot dokłada Fezandipiti ex");
  assert.equal(res.onHasBench, false, "z ytDenyEx bot nie powinien dokładać pasywnego Fezandipiti ex przy opz=2 i ławce!=0");
  assert.equal(res.onEmptyBench, true, "przy pustej ławce bot musi położyć Pokémona (nie przegrać przez pustą ławkę)");
});

// 5. T09: bSpr — przeciwko spreadowi nie wystawia zbędnego Basica <=70 HP bez zdolności i bez ewolucji
check("T09 bSpr: ogranicza słabe Basici <=70 HP przeciwko zagrożeniu spreadem", () => {
  const res = ev(P, `(() => {
    const evSet = new Set(CARDS.filter(c => c && c.ev).map(c => c.ev));
    const weak = CARDS.find(c => c && c.c === "P" && c.stage === "Basic" && (c.hp || 0) > 0 && (c.hp || 0) <= 70 && !(c.ab || []).length && !evSet.has(c.n) && !c.ex && !c.mega);
    if (!weak) throw new Error("Brak słabego Basica <=70 HP");
    const run = (bSpr) => {
      const { g, p0, p1 } = __YT.newGame({ bSpr, sqV: 0, ytDenyEx: 0 });
      p0.act = __YT.mk("Dreepy", {}, 0);
      p0.bench = [__YT.mk("Dreepy", {}, 0)];
      p1.act = __YT.mk("Dragapult ex", {}, 1); // spread threat!
      p1.bench = [];
      p0.hand = [Object.assign({}, weak, { _owner: 0 })];
      __YT.setPrizes(p0, 5); __YT.setPrizes(p1, 5);
      g.botTurn();
      return p0.bench.some(f => f.c.n === weak.n);
    };
    return { weak: weak.n, off: run(0), on: run(1) };
  })()`);
  assert.equal(res.off, true, `bez bSpr bot wystawiłby ${res.weak}`);
  assert.equal(res.on, false, `z bSpr bot nie powinien wystawiać ${res.weak} przeciwko Dragapult ex`);
});

// 6. Odporność na rotację (2028+): czysto strukturalne rozpoznawanie silników i darmowego odwrotu
check("Rotacja 2028: ytEng wykrywa fikcyjną kartę Chrono Owl ex wyłącznie po tekście Zdolności", () => {
  const res = ev(P, `(() => {
    const vanilla2 = CARDS.find(c => c && c.c === "P" && (c._prizes || 1) === 2 && !(c.ab || []).length && (c.hp || 0) <= 210 && (c.hp || 0) >= 120 && c.stage === "Basic");
    if (!vanilla2) throw new Error("Brak zwykłego 2-nagrodowca");
    const run = (ytEng, supMode) => {
      const { g, p0, p1 } = __YT.newGame({ ytEng, sqV: 0, ngV: 0, bmV: 0, ytStall: 0 });
      p0.act = __YT.mk("Dragapult ex", { e: ["Fire", "Psychic"] }, 0);
      p1.act = __YT.mk(vanilla2, { e: ["Fire", "Fire"] }, 1);
      p1.act.dmg = Math.max(0, p1.act.c.hp - 180);
      const chronoOwl = {
        c: "P", n: "Chrono Owl ex", stage: "Basic", hp: 200, t: ["Colorless"], rc: 1,
        _prizes: 2, ex: true, at: [], _atks: [], _dmg: 0, _S: {}, _roles: [], _owner: 1,
        ab: [{ ty: "Ability", n: "Chrono Draw", e: "Once during your turn, you may draw 2 cards." }],
      };
      if (supMode === "sup") chronoOwl._sup = chronoOwl.ab[0].e;
      p1.bench = [__YT.mk(chronoOwl, { dmg: 10 }, 1)];
      p0.hand = [__YT.card("Boss's Orders", 0)];
      __YT.setPrizes(p0, 4); __YT.setPrizes(p1, 4);
      return g.botAdvice(0).gust;
    };
    return { off: run(0, "sup"), onSup: run(1, "sup"), onAbOnly: run(1, "ab") };
  })()`);
  assert.equal(res.off, null, `bez ytEng nie powinien wyciągać Chrono Owl ex, dostał ${res.off}`);
  assert.equal(res.onSup, "Chrono Owl ex", `z ytEng i _sup powinien wyciągnąć Chrono Owl ex, dostał ${res.onSup}`);
  assert.equal(res.onAbOnly, "Chrono Owl ex", `z ytEng i samym polem ab powinien wyciągnąć Chrono Owl ex, dostał ${res.onAbOnly}`);
});

check("Rotacja 2028: ytStall wykrywa fikcyjną kartę Gravity Field Mon i chroni Basici przed Boss Stallem", () => {
  const res = ev(P, `(() => {
    const mkMon = (o) => Object.assign({
      c: "P", stage: "Basic", hp: 200, t: ["Colorless"], rc: 1,
      _prizes: 1, at: [], _atks: [], _dmg: 0, _S: {}, _roles: [], _owner: 1, ab: [], _sup: "",
    }, o);
    const run = (withGravity, withStage1) => {
      const { g, p0, p1 } = __YT.newGame({ ytStall: 1, sqV: 0, ngV: 0, bmV: 0 });
      p0.act = __YT.mk("Dreepy", { e: ["Psychic"] }, 0);
      p1.act = __YT.mk("Dreepy", {}, 1);
      const anchor = mkMon({ n: "Anchor Tortoise", rc: 3 });
      p1.bench = [__YT.mk(anchor, {}, 1)];
      if (withGravity) {
        const grav = mkMon({
          n: "Gravity Field Mon", rc: 2,
          ab: [{ ty: "Ability", n: "Gravity Field", e: "Your Basic Pokémon in play have no Retreat Cost." }],
          _sup: "Your Basic Pokémon in play have no Retreat Cost.",
        });
        p1.bench.push(__YT.mk(grav, {}, 1));
      }
      if (withStage1) {
        const s1 = mkMon({ n: "Heavy Golem 2028", stage: "Stage 1", rc: 3 });
        p1.bench.push(__YT.mk(s1, {}, 1));
      }
      p0.hand = [__YT.card("Boss's Orders", 0)];
      p1.hand = [__YT.card("Dreepy", 1), __YT.card("Dreepy", 1)];
      __YT.setPrizes(p0, 4); __YT.setPrizes(p1, 4);
      return g.botAdvice(0).gust;
    };
    return { noGravity: run(false, false), withGravity: run(true, false), withGravityAndStage1: run(true, true) };
  })()`);
  assert.equal(res.noGravity, "Anchor Tortoise", `bez Gravity Field Mon powinien stallować Anchor Tortoise, dostał ${res.noGravity}`);
  assert.equal(res.withGravity, null, `z Gravity Field Mon nie powinien stallować Basiców, dostał ${res.withGravity}`);
  assert.equal(res.withGravityAndStage1, "Heavy Golem 2028", `z Gravity Field Mon powinien wybrać Stage 1, dostał ${res.withGravityAndStage1}`);
});

check("Kod yt* w 09c-gym-engine.js nie zawiera sztywnych nazw kart z 2026 roku", () => {
  const src = fs.readFileSync(path.join(ROOT, "src", "js", "09c-gym-engine.js"), "utf8");
  assert.equal(src.includes("YT_ENG_RE"), false, "YT_ENG_RE nie powinno istnieć w 09c-gym-engine.js");
  const ytLines = src
    .split("\n")
    .filter(line => /\bYT_[A-Z0-9_]+|\byt[A-Z]\w*/.test(line))
    .map(line => line.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/, ""));
  const ytCode = ytLines.join("\n");
  const forbidden = [
    "Fezandipiti", "Pidgeot", "Drakloak", "Kirlia", "Latias", "Noctowl", "Bibarel",
    "Squawkabilly", "Mew ex", "Gardevoir", "Zoroark", "Ogerpon", "Dudunsparce",
    "Lunatone", "Genesect", "Iono", "Judge", "Unfair Stamp",
  ];
  const hits = forbidden.filter(name => new RegExp("\\b" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(ytCode));
  assert.deepEqual(hits, [], `wykryto sztywne nazwy kart w kodzie yt*: ${hits.join(", ")}`);
});

console.log(`test_bot_tactics_yt: OK (${passed} testów, 0 błędów JS)`);
