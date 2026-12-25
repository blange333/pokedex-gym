// tests/multi-efekty-unit.mjs — fast 0-browser unit test for MP special condition playback & real opponent Pokémon selection
import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
process.env.SITE = process.env.SITE || ROOT;

const { loadPage, ev, ready } = require("./flow-node.js");
const HTML = process.argv[2] || path.join(ROOT, "dist/pages-live/index.html");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}

function makeStubs(P) {
  ev(P, `
    window.__toasts = [];
    window.__sent = [];
    renderGym = () => {};
    toast = (m) => { window.__toasts.push(String(m)); };
    mpApi = async () => ({ ok: true, status: 200, data: {} });
    mpSendMove = async (c) => { window.__sent.push(c); };
    flowGotowe = () => true;
    GP.coinMute = false;
    GP.noFx = false;
    GP.skip = false;
    window.__snap = () => {
      const G = GP.G;
      const fm = x => x ? [x.c.n, x.dmg, x.att.map(c => c.n).sort().join("+"), G.stOf(x).sp, G.stOf(x).poison, G.stOf(x).burn] : null;
      return JSON.stringify({
        T: G.T,
        cur: G.cur,
        rngN: G.rngN(),
        over: G.over && G.over.w,
        pend: G.pend ? [G.pend.p, G.pend.options.length, G.pend.title] : null,
        mpPend: GP.pvp && GP.pvp.pend ? [GP.pvp.pend.p, GP.pvp.pend.options.length, GP.pvp.pend.title] : null,
        P: G.P.map(p => [fm(p.act), p.bench.map(fm), p.hand.length, p.deck.length, p.discard.length, p.taken])
      });
    };
  1`);
}

function startPair(T, seed, deckIdxA = 0, deckIdxB = 1) {
  const talie = ev(T[0], `JSON.stringify([gpDeckObj("td${deckIdxA}"), gpDeckObj("td${deckIdxB}")])`);
  for (let i = 0; i < 2; i++) {
    ev(T[i], `
      window.__toasts = [];
      window.__sent = [];
      GP.pvp = null; GP.G = null; MP.rid = "1"; MP.seat = ${i}; MP.token = "t${i}"; MP.seq = 0; MP.setupDone = true;
      MP.room = { status: "playing", decks: ${talie}, seed: ${seed}, players: [{ seat: 0, nick: "Ala" }, { seat: 1, nick: "Ola" }], calls: [] };
      mpSyncRoom();
      GP.pvp.stLog = [];
    1`);
  }
  let seq = 0;
  const apply = (call) => {
    seq++;
    for (let i = 0; i < 2; i++) {
      ev(T[i], `MP.room = { ...MP.room, calls: [{ seq: ${seq}, call: ${JSON.stringify(call)} }] }; mpSyncRoom(); 1`);
    }
    return seq;
  };
  for (const s of [0, 1]) {
    const ai = +ev(T[s], `GP.G.P[${s}].hand.findIndex(c => c && GP.G.isSetA(c))`);
    const bi = JSON.parse(ev(T[s], `JSON.stringify(GP.G.P[${s}].hand.map((c,i)=>c&&GP.G.isSetA(c)?i:-1).filter(i=>i>=0&&i!==${ai}).slice(0,2))`));
    apply(["setup", s, ai, bi]);
  }
  // Ensure both players have at least 2 bench mons for KO / promote tests
  const addBench = (seat, minLen) => {
    for (let i = 0; i < 2; i++) {
      ev(T[i], `
        (() => {
          const G = GP.G, p = G.P[${seat}];
          while (p.bench.length < ${minLen}) {
            const idx = p.deck.findIndex(c => c && c.c === "P" && c.stage === "Basic");
            if (idx < 0) break;
            const c = p.deck.splice(idx, 1)[0];
            p.bench.push({ c, att: [], e: [], dmg: 0, in: 0, ev: -1, tool: null, rest: -1, owner: p, st: { sp: null, poison: false, burn: false, parT: -1 } });
          }
          p.act.c = { ...p.act.c, hp: 330, ab: [], _sup: "", _atks: [parseAtk({ n: "Cios", cost: [], d: "30", e: "" })] };
          p.act.dmg = 0;
        })();
      1`);
    }
  };
  addBench(0, 2);
  addBench(1, 2);
  return { apply };
}

function assertSync(T, label) {
  const s0 = ev(T[0], "__snap()");
  const s1 = ev(T[1], "__snap()");
  assert.equal(s0, s1, `Desync at "${label}":\n  seat0=${s0}\n  seat1=${s1}`);
}

(async () => {
  const T = [loadPage(HTML), loadPage(HTML)];
  for (const P of T) {
    await ready(P);
    makeStubs(P);
  }

  // 1) Ownership detection helpers
  {
    const { apply } = startPair(T, 9001);
    check("ownership: mpPendOwner detects p, who, side, and fallback G.cur", () => {
      assert.equal(ev(T[0], `mpPendOwner({ cur: 0, pend: { p: 1, options: [], min: 1, max: 1, title: "x" } })`), 1);
      assert.equal(ev(T[0], `mpPendOwner({ cur: 1, pend: { p: 0, options: [], min: 1, max: 1, title: "x" } })`), 0);
      assert.equal(ev(T[0], `mpPendOwner({ cur: 0, pend: { who: 1, options: [], min: 1, max: 1, title: "x" } })`), 1);
      assert.equal(ev(T[0], `mpPendOwner({ cur: 0, pend: { side: 1, options: [], min: 1, max: 1, title: "x" } })`), 1);
      assert.equal(ev(T[0], `mpPendOwner({ cur: 1, pend: { options: [], min: 1, max: 1, title: "x" } })`), 1);
      assert.equal(ev(T[0], `mpPendOwner({ cur: 0, pend: null })`), null);
    });
    assertSync(T, "ownership init");
    void apply;
  }

  // 2) Poison + Burn checkup playback & deterministic sync
  {
    const { apply } = startPair(T, 9102);
    for (let i = 0; i < 2; i++) {
      ev(T[i], `(() => {
        GP.pvp.stLog = []; window.__toasts = [];
        const f = GP.G.P[1].act;
        f.st = { sp: null, poison: true, burn: true, parT: -1 };
      })(); 1`);
    }
    apply(["end"]);
    assertSync(T, "poison+burn checkup");
    check("status playback: Poison + Burn + flip recorded on both clients with correct relative seat", () => {
      const log0 = JSON.parse(ev(T[0], `JSON.stringify(GP.pvp.stLog)`));
      const log1 = JSON.parse(ev(T[1], `JSON.stringify(GP.pvp.stLog)`));
      const kinds0 = log0.map(e => e.kind);
      const kinds1 = log1.map(e => e.kind);
      assert.ok(kinds0.includes("poison"), `Expected poison in ${JSON.stringify(log0)}`);
      assert.ok(kinds0.includes("burn"), `Expected burn in ${JSON.stringify(log0)}`);
      assert.ok(kinds0.includes("burnoff") || kinds0.includes("burnon"), `Expected burn flip result in ${JSON.stringify(log0)}`);
      assert.deepEqual(kinds0, kinds1, "Both clients must record identical status event kinds");
      // Seat 1's Pokémon is opponent (rel=1) for seat 0, and mine (rel=0) for seat 1
      assert.equal(log0.find(e => e.kind === "poison").rel, 1);
      assert.equal(log1.find(e => e.kind === "poison").rel, 0);
      // Both clients surfaced a toast caption
      const t0 = JSON.parse(ev(T[0], `JSON.stringify(window.__toasts)`));
      const t1 = JSON.parse(ev(T[1], `JSON.stringify(window.__toasts)`));
      assert.ok(t0.length > 0 && /trucizna/i.test(t0[0]), `Expected toast on seat 0, got ${JSON.stringify(t0)}`);
      assert.ok(t1.length > 0 && /oparzenie/i.test(t1[0]), `Expected toast on seat 1, got ${JSON.stringify(t1)}`);
    });
  }

  // 3) Sleep flip (both wake & still across seeds) + Paralysis recovery
  {
    let sawWake = false, sawStill = false;
    for (let sd = 9200; sd < 9220 && !(sawWake && sawStill); sd++) {
      const { apply } = startPair(T, sd);
      for (let i = 0; i < 2; i++) {
        ev(T[i], `
          GP.pvp.stLog = []; window.__toasts = [];
          GP.G.P[1].act.st = { sp: "asleep", poison: false, burn: false, parT: -1 };
        1`);
      }
      apply(["end"]);
      assertSync(T, `sleep seed ${sd}`);
      const log0 = JSON.parse(ev(T[0], `JSON.stringify(GP.pvp.stLog)`));
      if (log0.some(e => e.kind === "wake")) sawWake = true;
      if (log0.some(e => e.kind === "still")) sawStill = true;
    }
    check("status playback: Sleep wake-up and still-asleep flips both captured deterministically", () => {
      assert.ok(sawWake, "Expected to observe sleep wake-up (heads)");
      assert.ok(sawStill, "Expected to observe still asleep (tails)");
    });

    // Paralysis recovery
    const { apply } = startPair(T, 9303);
    for (let i = 0; i < 2; i++) {
      ev(T[i], `(() => {
        GP.pvp.stLog = []; window.__toasts = [];
        const cur = GP.G.cur;
        GP.G.P[cur].act.st = { sp: "paralyzed", poison: false, burn: false, parT: GP.G.T - 1 };
      })(); 1`);
    }
    apply(["end"]);
    assertSync(T, "paralysis recovery");
    check("status playback: Paralysis recovery captured cleanly on both clients", () => {
      const log0 = JSON.parse(ev(T[0], `JSON.stringify(GP.pvp.stLog)`));
      const log1 = JSON.parse(ev(T[1], `JSON.stringify(GP.pvp.stLog)`));
      assert.ok(log0.some(e => e.kind === "paroff"), `Expected paroff in ${JSON.stringify(log0)}`);
      assert.ok(log1.some(e => e.kind === "paroff"), `Expected paroff in ${JSON.stringify(log1)}`);
    });
  }

  // 4) Confusion self-hit flip on ["act", atkId]
  {
    let sawSelfHit = false;
    for (let sd = 9400; sd < 9430 && !sawSelfHit; sd++) {
      const { apply } = startPair(T, sd);
      // Advance to turn 2 so attacking is allowed
      apply(["end"]);
      for (let i = 0; i < 2; i++) {
        ev(T[i], `(() => {
          GP.pvp.stLog = []; window.__toasts = [];
          const p = GP.G.P[GP.G.cur];
          p.act.c = { ...p.act.c, hp: 330, ab: [], _sup: "", _atks: [parseAtk({ n: "Cios", cost: [], d: "30", e: "" })] };
          p.act.st = { sp: "confused", poison: false, burn: false, parT: -1 };
          p.act.dmg = 0;
        })(); 1`);
      }
      const atkId = ev(T[0], `(GP.G.setActor(GP.G.cur), (GP.G.legal().find(x => x.k === "attack") || {}).id)`);
      if (!atkId) continue;
      apply(["act", atkId]);
      assertSync(T, `confusion seed ${sd}`);
      const log0 = JSON.parse(ev(T[0], `JSON.stringify(GP.pvp.stLog)`));
      if (log0.some(e => e.kind === "selfhit")) {
        sawSelfHit = true;
        check("status playback: Confusion self-hit captured & synced on both clients", () => {
          const log1 = JSON.parse(ev(T[1], `JSON.stringify(GP.pvp.stLog)`));
          assert.ok(log1.some(e => e.kind === "selfhit"), `Expected selfhit on seat 1 too: ${JSON.stringify(log1)}`);
        });
      }
    }
    assert.ok(sawSelfHit, "Expected to trigger confusion self-hit in seed range");
  }

  // 5) Reconnect / noFx silence guard
  {
    const { apply } = startPair(T, 9505);
    for (let i = 0; i < 2; i++) {
      ev(T[i], `GP.noFx = true; window.__toasts = []; GP.G.P[1].act.st = { sp: null, poison: true, burn: false, parT: -1 }; 1`);
    }
    apply(["end"]);
    assertSync(T, "noFx poison checkup");
    check("status playback: GP.noFx suppresses toast playback during bulk replay", () => {
      assert.equal(ev(T[0], `window.__toasts.length`), 0);
      assert.equal(ev(T[1], `window.__toasts.length`), 0);
    });
    for (let i = 0; i < 2; i++) ev(T[i], `GP.noFx = false; 1`);
  }

  // 6) Real opponent Pokémon choice via G.pend after KO (poison KO during checkup)
  {
    const { apply } = startPair(T, 9606);
    for (let i = 0; i < 2; i++) {
      ev(T[i], `
        GP.G.P[1].act.dmg = GP.G.hpOf(GP.G.P[1].act) - 10;
        GP.G.P[1].act.st = { sp: null, poison: true, burn: false, parT: -1 };
      1`);
    }
    const bench1Name = ev(T[1], `GP.G.P[1].bench[1].c.n`);
    apply(["end"]);
    assertSync(T, "after KO checkup pend");
    check("opponent pick (KO): seat 1 owns G.pend, seat 0 sees wait banner and is blocked from choosing", () => {
      assert.equal(ev(T[0], `mpPendOwner(GP.G)`), 1);
      assert.equal(ev(T[1], `mpPendOwner(GP.G)`), 1);
      // Seat 0 UI shows waiting text, NO #gpPick
      const ban0 = ev(T[0], `mpBannerHtml()`);
      const ov0 = ev(T[0], `gbOverlay(GP.G)`);
      assert.match(ban0, /Rywal wybiera Pokémona…/);
      assert.equal(ov0, "");
      // Seat 0 trying to choose is blocked!
      ev(T[0], `window.__sent = []; gpChoose([0]); 1`);
      assert.equal(ev(T[0], `window.__sent.length`), 0);
      // Seat 1 UI shows #gpPick and "Twój wybór!" banner
      const ban1 = ev(T[1], `mpBannerHtml()`);
      const ov1 = ev(T[1], `gbOverlay(GP.G)`);
      assert.match(ban1, /Twój wybór!/);
      assert.match(ov1, /id="gpPick"/);
      // Seat 1 sends ["choose", [1]]
      ev(T[1], `window.__sent = []; gpChoose([1]); 1`);
      assert.equal(ev(T[1], `JSON.stringify(window.__sent)`), `[["choose",[1]]]`);
    });
    apply(["choose", [1]]);
    assertSync(T, "after opponent choose [1]");
    check("opponent pick (KO): both clients promote opponent's exact chosen Pokémon", () => {
      assert.equal(ev(T[0], `GP.G.P[1].act.c.n`), bench1Name);
      assert.equal(ev(T[1], `GP.G.P[1].act.c.n`), bench1Name);
      assert.equal(ev(T[0], `mpGetPend(GP.G)`), null);
    });
  }

  // 7) Real opponent Pokémon choice intercepting engine promote() (pushD / swopp / whirlDo)
  {
    const { apply } = startPair(T, 9707);
    const chosenName = ev(T[0], `GP.G.P[1].bench[1].c.n`);
    check("opponent pick (promote intercept): synthetic GP.pvp.pend replaces bot auto-pick deterministically", () => {
      for (let i = 0; i < 2; i++) {
        ev(T[i], `
          (() => {
            const G = GP.G, o = G.P[1], len0 = GP.log.length;
            const oSnap = mpSnapOpp(G, 1);
            // Simulate engine promote() pushing Active to Bench and auto-picking bench[0]
            const old = o.act;
            const botPick = o.bench.splice(0, 1)[0];
            o.act = botPick;
            o.bench.push(old);
            GP.log.push(esc(o.name) + ": nowy Aktywny " + esc(botPick.c.n) + ".");
            const hit = mpInterceptOppPromote(G, oSnap, len0);
            if (!hit) throw new Error("expected mpInterceptOppPromote to return true");
          })();
        1`);
      }
      assertSync(T, "after promote intercept");
      assert.equal(ev(T[0], `mpPendOwner(GP.G)`), 1);
      assert.match(ev(T[0], `mpBannerHtml()`), /Rywal wybiera Pokémona…/);
      assert.equal(ev(T[0], `gbOverlay(GP.G)`), "");
      assert.match(ev(T[1], `mpBannerHtml()`), /Twój wybór!/);
      assert.match(ev(T[1], `gbOverlay(GP.G)`), /id="gpPick"/);
      // Apply opponent's real pick: index 1 (NOT bot's index 0!)
      apply(["choose", [1]]);
      assertSync(T, "after intercepted choose [1]");
      assert.equal(ev(T[0], `GP.G.P[1].act.c.n`), chosenName);
      assert.equal(ev(T[1], `GP.G.P[1].act.c.n`), chosenName);
      assert.equal(ev(T[0], `mpGetPend(GP.G)`), null);
    });
  }

  console.log(`multi-efekty-unit: OK (${passed} checks)`);
  process.exit(0);
})().catch(e => {
  console.error("multi-efekty-unit: FAIL:", e && e.stack ? e.stack : e);
  process.exit(1);
});
