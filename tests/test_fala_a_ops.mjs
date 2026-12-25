// test_fala_a_ops.mjs – Fala A: may, attach, damage_to, choose_cards. Po `python3 build.py --target all`: node tests/test_fala_a_ops.mjs
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.env.SITE = process.env.SITE || R;
const require = createRequire(import.meta.url);
const { loadPage, ev, ready } = require("./flow-node.js");

let bad = 0, all = 0;
const T = (name, ok, info) => { all++; if (!ok) bad++; console.log(`  ${ok ? "ok  " : "BŁĄD"} ${name}${ok ? "" : "  → " + JSON.stringify(info)}`); };

/* ---- A: czysty moduł z atrapą środowiska ---- */
const stub = vm.createContext({ FX_OPS: { damage_to: () => false, choose_cards: () => false, move_card: () => false }, fxCompile: () => ({ ok: false }) });
vm.runInContext(fs.readFileSync(path.join(R, "src/js/cf11/fa.js"), "utf8"), stub);
const FA = stub.CFFA;

const mon = (n, extra = {}) => ({ c: { n, c: "P", stage: "Basic", t: ["Grass"], _prizes: 1 }, att: [], e: [], dmg: 0, ...extra });
const en = (t, basic = true) => ({ n: t + " Energy", c: "E", basicE: basic, _etype: t });
function world(o = {}) {
  const log = [], asks = [];
  const p = { name: "A", act: mon("a0"), bench: [], hand: [], discard: [], deck: [], ...o.p };
  const opp = { name: "B", act: mon("b0"), bench: [], ...o.o };
  const env = {
    all: X => [X.act, ...X.bench].filter(Boolean), benchRoom: X => 5 - X.bench.length, isBasic: c => c.c === "P" && c.stage === "Basic",
    ask: (X, title, opts, min, max, then) => { asks.push({ title, opts, min, max }); then((o.answer || (os => os.slice(0, max)))(opts, min, max)); },
    log: s => log.push(s), esc: s => s, nm: c => c.n, symt: { G: "Grass", R: "Fire", W: "Water" }, provOn: c => [c._etype], canAttach: () => true, afterHand: () => {},
    need: () => [], potential: f => f.pot || 0, cVal: () => 1, wanted: () => [], hp: () => 100, ko: (a, X, f) => X.bench.splice(X.bench.indexOf(f), 1),
    benchSafe: () => false, dmgActive: (ctx, n) => n * 2, tagOk: c => /^Iron /.test(c.n), shuffle: () => {}
  };
  const rt = FA.makeRuntime(env), ctx = { p, o: opp, f: p.act, name: "t", hum: !!o.hum, sel: [] };
  let done = 0; const nx = () => { done++; };
  return { rt, ctx, p, o: opp, log, asks, nx, done: () => done };
}
const bench = (n, pos = "bench", hurt = false) => ({ side: "opp", pos, n, hurt });

console.log("A. moduł");
{ const w = world(); w.rt.damage(w.ctx, { n: 30, fa: bench(1) }, w.nx);
  T("damage_to: pusta Ławka = no-op bez błędu", w.done() === 1 && w.o.act.dmg === 0, [w.done(), w.log]); }
{ const w = world({ o: { bench: [mon("b1")] } }); w.rt.damage(w.ctx, { n: 30, fa: bench(2) }, w.nx);
  T("damage_to: mniej celów niż n = tylko dostępne", w.done() === 1 && w.o.bench[0].dmg === 30, w.o.bench); }
{ const w = world({ o: { bench: [mon("b1"), mon("b2", { dmg: 10 })] } }); w.rt.damage(w.ctx, { n: 60, fa: bench(1, "bench", true) }, w.nx);
  T("damage_to: hurt = tylko Pokémony z licznikami", w.o.bench[0].dmg === 0 && w.o.bench[1].dmg === 70, w.o.bench); }
{ const w = world({ o: { bench: [mon("b1")] } }); w.rt.damage(w.ctx, { n: 20, fa: bench(99, "any") }, w.nx);
  T("damage_to: opp_all – Aktywny liczony przez dmgActive (W/R), Ławka bez", w.o.act.dmg === 40 && w.o.bench[0].dmg === 20, [w.o.act.dmg, w.o.bench[0].dmg]); }
{ const w = world(); w.rt.attach(w.ctx, { fa: { from: "discard", count: 2, upto: true } }, w.nx);
  T("attach: brak Energii w Discard = no-op", w.done() === 1 && w.p.act.att.length === 0 && !w.asks.length, w.log); }
{ const w = world({ p: { discard: [en("Fire")] } }); w.rt.attach(w.ctx, { fa: { from: "discard", bench: true, count: 1 } }, w.nx);
  T("attach: brak legalnego celu (pusta Ławka) = no-op, karta zostaje", w.done() === 1 && w.p.discard.length === 1, w.log); }
{ const w = world({ p: { discard: [en("Fire"), en("Water")], bench: [mon("a1")] } }); w.rt.attach(w.ctx, { fa: { from: "discard", bench: true, count: 1, ptype: ["W"] } }, w.nx);
  T("attach: filtr typu i cel na Ławce", w.p.bench[0].att.map(c => c._etype).join() === "Water" && w.p.discard.length === 1, w.p.bench[0]); }
{ const w = world({ hum: true, p: { hand: [en("Fire"), en("Water")], bench: [mon("a1")] } }); w.rt.attach(w.ctx, { fa: { from: "hand", spread: true, count: 99, upto: true } }, w.nx);
  T("attach: spread – gracz wybiera cel dla każdej karty", w.done() === 1 && w.asks.length === 3 && w.p.hand.length === 0 && w.p.act.att.length === 2, w.asks.map(a => a.title)); }
{ const w = world({ p: { bench: [mon("Iron Bundle"), mon("a2")] } }); const e = en("Fire", false); w.p.deck = [e]; w.ctx.sel = [e];
  w.rt.attachSel(w.ctx, { fa: { from: "sel", spread: true, filt: { kind: "pokemon", tags: ["Future"] } } }, w.nx);
  T("attach: $sel z talii + filtr tagu (także Energia specjalna)", w.p.deck.length === 0 && w.p.bench[0].att.length === 1 && w.p.act.att.length === 0, w.p.bench); }
for (const hum of [false, true]) {
  const w = world({ hum, p: { deck: [en("Fire"), en("Fire"), en("Water"), en("Grass"), en("Grass")] }, answer: os => os.slice(0, 1) });
  w.rt.choose(w.ctx, { max: 99, fa: { kind: "energyTypes" } }, "hand", w.nx);
  T(`choose_cards: differentTypes – ${hum ? "gracz" : "bot"} bierze po jednej z typu`, w.done() === 1 && w.ctx.sel.length === 3 && new Set(w.ctx.sel.map(c => c._etype)).size === 3, w.ctx.sel); }
{ const w = world({ p: { deck: [{ n: "x", c: "P", stage: "Basic" }], bench: [1, 2, 3, 4, 5] } }); w.rt.choose(w.ctx, { max: 2, fa: { kind: "basicP" } }, "bench", w.nx);
  T("choose_cards: pełna Ławka = nic nie wybiera", w.done() === 1 && w.ctx.sel.length === 0, w.ctx.sel); }
{ const it = ops => ({ then: ops.map(op => ({ n: { op, params: {} } })) });
  T("may: bot bierze draw/heal/attach, odmawia knock_out/to_deck/switch_self/discard",
    ["draw", "draw_until", "heal", "attach"].every(op => FA.mayAllowed(it([op]))) && ["knock_out", "to_deck", "switch_self", "discard_energy", "move_card"].every(op => !FA.mayAllowed(it([op])))); }
T("sloty z nieznanym kluczem = stary tor", FA.damageShape({ n: 10, target: "each of your opponent's Benched Pokémon", slots: { verb: "damage", target: { zone: "mon", owner: "opp", n: 99, pos: "bench", each: {} } } }) === null &&
  FA.chooseShape({ zone: "deck", who: "me", out: "sel", min: 0, filter: "a Basic Pokémon with 70 HP or less", slots: { from: { zone: "deck", owner: "self" }, what: { kind: "pokemon", stage: "Basic", count: 1 } } }) === null);

/* ---- B: prawdziwa gra na zbudowanej stronie ---- */
console.log("B. silnik (dist/pages-live)");
const P = loadPage(process.argv[2] || path.join(R, "dist/pages-live/index.html")); await ready(P); await new Promise(r => setTimeout(r, 1500));
const res = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]);
  const K=n=>CARDS.find(c=>c.n===n), di=TDECKS.findIndex(d=>/Dragapult/.test(d.name));
  const E=ty=>CARDS.find(c=>c.c==="E"&&c.basicE&&c._etype===ty);
  const flowFor=(name,re)=>{ for(const c of CARDS.filter(c=>c.n===name)){ const F=window.cardToFlow(c); const e=F.effects.find(x=>re.test(x.srcText||"")); if(e){ window.FLOWX.saved.set(c.k,F); return {c,e,pl:window.FLOWX.compile(c,e,"zapisany")}; } } return null; };
  const start=(L,seed)=>{ const A=duelSide(tdDeck(di)), B=duelSide(tdDeck(di)); A.name="Gracz"; B.name="Bot"; A.W=B.W=botLvlW("latwy"); const g=makeGame(A,B,seed||11,L,{human:0});
    g.setupSide(g.P[0]); while(g.pend) g.choose([0]); g.setupSide(g.P[1]); g.finishSetup();
    for(let i=0;i<12;i++){ g.startTurn(); g.setActor(0); if(g.cur===0&&g.P[0].turns>=2) break; if(g.cur===1) g.botTurn(); while(g.pend) g.autoChoose(); g.endTurn(); while(g.pend) g.autoChoose(); }
    return g; };
  const filler=K("Dreepy"), mk=(g,c)=>{ const f=g.P[0].act; return {...f,c,att:[],e:[],under:[],dmg:0,tool:null,st:{},used:0,rest:0}; };
  /* atak gracza kartą: Aktywny podmieniony, Energia wg kosztu; answer(pend) -> indeksy */
  const attack=(name,re,setup,answer)=>{ const x=flowFor(name,re); if(!x){ ok(name+": karta w bazie",0); return null; } if(!x.pl.ok){ ok(name+": kompiluje się",0,x.pl.why); return null; }
    const L=[], g=start(L), p=g.P[0], o=g.P[1]; p.act.c=x.c; p.act.under=[]; p.act.dmg=0; const at=x.c.at.find(a=>re.test(a.e||""));
    p.act.att=(at.cost||[]).map(t=>E(t==="Colorless"?"Psychic":t)); p.act.e=p.act.att.map(c=>c._etype);
    while(p.bench.length<2) p.bench.push(mk(g,filler)); while(o.bench.length<2) o.bench.push(mk(g,filler)); o.act.c=K("Snorlax")||o.act.c; o.act.dmg=0;
    if(setup) setup(g,p,o);
    const a=g.legal().find(z=>z.k==="attack"&&String(z.label).includes(at.n)); if(!a){ ok(name+": atak dostępny",0,g.legal().map(z=>z.label)); return null; }
    const asks=[]; const snap={g,p,o,L,asks,f:p.act,before:o.bench.map(f=>f.dmg),hand:p.hand.length};
    g.act(a.id); for(let n=0;g.pend&&n<30;n++){ const q=g.pend; asks.push(q.title); g.choose(answer?answer(q):Array.from({length:q.max||1},(_,i)=>i)); } return snap; };
  let s;
  s=attack("Cyclizar",/also does 30 damage to 1 of your opponent's Benched/);
  if(s) ok("Cyclizar: gracz wybiera 1 cel na Ławce rywala, 30 bez W/R",s.asks.length===1&&s.o.bench.filter(f=>f.dmg===30).length===1,[s.asks,s.o.bench.map(f=>f.dmg),s.L.slice(-5)]);
  s=attack("Cyclizar",/also does 30 damage to 1 of your opponent's Benched/,(g,p,o)=>{ o.bench.length=0; });
  if(s) ok("Cyclizar: pusta Ławka rywala – atak bez błędu",s.asks.length===0&&s.o.act.dmg>0,[s.asks,s.L.slice(-5)]);
  s=attack("Chansey",/Attach a Basic Energy card from your hand/,(g,p)=>{ p.hand.length=0; p.hand.push(E("Fire")); });
  if(s) ok("Chansey: Energia z ręki na wybranego Pokémona",s.p.hand.filter(Boolean).every(c=>c.n!==E("Fire").n)&&[s.f,...s.p.bench].some(f=>f.att.includes(E("Fire"))),[s.asks,s.L.slice(-5)]);
  s=attack("Furfrou",/from your discard pile to 1 of your Benched/,(g,p)=>{ p.discard=p.discard.filter(c=>c.c!=="E"); });
  if(s) ok("Furfrou: brak Energii w Discard = no-op",s.asks.length===0&&s.p.bench.every(f=>!f.att.length),[s.asks,s.L.slice(-5)]);
  s=attack("Furfrou",/from your discard pile to 1 of your Benched/,(g,p)=>{ p.discard.push(E("Fire")); });
  if(s) ok("Furfrou: Energia z Discard na Ławkę",s.p.bench.some(f=>f.att.includes(E("Fire"))),[s.asks,s.L.slice(-5)]);
  const yn=want=>q=>/draw|dobra|\\?/i.test(q.title)&&q.options.length===2&&!q.options[0].c?.n?[want?0:1]:[want?0:1];
  s=attack("Cyclizar ex",/You may draw 5 cards/,null,yn(true));
  if(s) ok("may: Tak = dobiera 5",s.asks.length===1&&s.p.hand.length-s.p.taken===s.hand+5,[s.asks,s.hand,s.p.hand.length]);
  s=attack("Cyclizar ex",/You may draw 5 cards/,null,yn(false));
  if(s) ok("may: Nie = bez dobierania",s.asks.length===1&&s.p.hand.length-s.p.taken===s.hand,[s.asks,s.hand,s.p.hand.length,s.L.slice(-4)]);
  s=attack("Eevee",/Basic Energy cards of different types/,(g,p)=>{ p.deck.push(E("Fire"),E("Water"),E("Fire")); },q=>[0]);
  if(s){ const got=s.p.hand.slice(s.hand).filter(c=>c.c==="E"); ok("Colorful Catch: 3 Energie różnych typów",got.length===3&&new Set(got.map(c=>c._etype)).size===3,[s.asks,got.map(c=>c.n)]); }
  s=attack("Altaria",/attach them to your Pokémon in any way you like/,null,q=>Array.from({length:q.options[0].f?1:q.max},(_,i)=>i));
  if(s) ok("Humming Charge: 2 Energie z talii na Pokémony",[s.f,...s.p.bench].reduce((k,f)=>k+f.att.length,0)===3&&s.asks.length===3,[s.asks,s.L.slice(-6)]);
  /* bot: te same efekty w turze bota */
  const botRun=(name,re,setup)=>{ const x=flowFor(name,re); if(!x||!x.pl.ok) return null; let used=null;
    for(let seed=11;seed<31&&!used;seed++){ const L=[], g=start(L,seed), p=g.P[1]; if(g.over) continue; g.endTurn(); while(g.pend) g.autoChoose(); g.startTurn(); g.setActor(1); if(g.cur!==1) continue;
      p.act.c=x.c; p.act.under=[]; p.act.dmg=0; const at=x.c.at.find(a=>re.test(a.e||"")); p.act.att=(at.cost||[]).map(t=>E(t==="Colorless"?"Psychic":t)); p.act.e=p.act.att.map(c=>c._etype); if(setup) setup(g,p);
      const key=x.c.k+"|"+at.n, U=window.FLOWX.used||{}, u0=U[key]||0, h0=p.hand.length; g.botTurn(); while(g.pend) g.autoChoose(); if(((window.FLOWX.used||{})[key]||0)>u0) used={L,p,h0}; }
    return used; };
  s=botRun("Cyclizar ex",/You may draw 5 cards/);
  ok("may (bot): korzystne dobranie = tak",!!s&&s.L.some(t=>/: tak \\(/.test(t)),s&&s.L.slice(-8));
  return W; })())`));
for (const [n, c, d] of res) T(n, c, d);
console.log(bad ? `fala-a: ${bad}/${all} BŁĘDÓW` : `fala-a: OK (${all})`);
process.exit(bad || res.length < 10 ? 1 : 0);
