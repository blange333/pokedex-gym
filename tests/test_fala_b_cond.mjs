// test_fala_b_cond.mjs – Fala B: warunek parsera `cond`. Po `python3 build.py --target all`: node tests/test_fala_b_cond.mjs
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

const stub = vm.createContext({ FX_COND_OK: new Set(), fxCompile: () => ({ ok: false }) });
vm.runInContext(fs.readFileSync(path.join(R, "src/js/cf11/fb.js"), "utf8"), stub);
const FB = stub.CFFB;

/* ---- A: ewaluator z atrapą stanu (tura T=10) ---- */
const card = (n, x = {}) => ({ n, c: "P", stage: "Basic", t: ["Grass"], ab: [], ...x });
const mon = (n, x = {}, cx = {}) => ({ c: card(n, cx), att: [], e: [], dmg: 0, tool: null, rc: 1, st: {}, ...x });
const env = { T: () => 10, stad: () => null, mons: X => [X.act, ...X.bench].filter(Boolean), rc: f => f.rc, st: f => f.st,
  tag: (c, t) => !!(c.tags || []).includes(t), abilityOn: () => true, futureSupporter: n => n === "Fut", symt: { R: "Fire", D: "Darkness", W: "Water" } };
const base = () => { const f = mon("Me"); return { f, a: { cost: 2 }, p: { act: f, bench: [], discard: [] }, o: { act: mon("Foe"), bench: [], discard: [] } }; };
const sE = { n: "Special Energy", c: "E", basicE: false }, fireE = { n: "Fire Energy", c: "E", basicE: true, _etype: "Fire" };
const CASES = [
  ["has", { k: "has", who: "self", zone: "bench", n: 1, names: ["Durant"] }, x => x.p.bench.push(mon("Durant"))],
  ["has (dwie nazwy naraz)", { k: "has", who: "self", zone: "in_play", n: 1, names: ["Moltres", "Zapdos"] }, x => x.p.bench.push(mon("Moltres"), mon("Zapdos")), x => x.p.bench.push(mon("Moltres"))],
  ["has (stos odrzuconych)", { k: "has", who: "self", zone: "discard", n: 2, energyCards: "R" }, x => x.p.discard.push(fireE, fireE), x => x.p.discard.push(fireE)],
  ["has (rywal, typ)", { k: "has", who: "opp", zone: "in_play", n: 1, ptype: "W", tags: [] }, x => { x.o.act.c.t = ["Water"]; }],
  ["is", { k: "is", ptype: "D" }, x => { x.o.act.c.t = ["Darkness"]; }],
  ["is (Ewolucja)", { k: "is", stage: "Evolution" }, x => { x.o.act.c.stage = "Stage 1"; }],
  ["damage_ge", { k: "damage", n: 2 }, x => { x.f.dmg = 20; }, x => { x.f.dmg = 10; }],
  ["retreat_cost_eq", { k: "retreat0" }, x => { x.o.act.rc = 0; }],
  ["energy_ge extra", { k: "extraE", n: 2 }, x => { x.f.e = ["a", "b", "c", "d"]; }, x => { x.f.e = ["a", "b", "c"]; }],
  ["energy_ge", { k: "energy", n: 1 }, x => { x.f.e = ["a"]; }],
  ["has_energy", { k: "hasEnergy", t: "Special" }, x => x.f.att.push(sE), x => x.f.att.push(fireE)],
  ["has_tool", { k: "tool" }, x => { x.f.tool = { n: "t" }; }],
  ["has_ability", { k: "ability", name: "Festival Lead" }, x => { x.f.c.ab = [{ n: "Festival Lead" }]; }],
  ["status burned", { k: "status", s: "burned" }, x => { x.o.act.st = { burn: true }; }],
  ["status any", { k: "status", s: "any" }, x => { x.o.act.st = { sp: "asleep" }; }],
  ["ko_last_turn any", { k: "koLast", attack: false, name: "" }, x => { x.p.koNT = 9; x.p.koN = ["X"]; }, x => { x.p.koNT = 7; x.p.koN = ["X"]; }],
  ["ko_last_turn attack_damage", { k: "koLast", attack: true, name: "Ethan's" }, x => { x.p.koAtkT = 9; x.p.koAtkN = ["Ethan's Slugma"]; }, x => { x.p.koNT = 9; x.p.koN = ["Ethan's Slugma"]; }],
  ["played_this_turn", { k: "played", name: "Emma" }, x => { x.p.sup = 10; x.p.supN = "Emma"; }, x => { x.p.sup = 8; x.p.supN = "Emma"; }],
  ["evolved_this_turn", { k: "evolved", from: "Wattrel" }, x => { x.f.ev = 10; x.f.evF = "Wattrel"; }, x => { x.f.ev = 8; x.f.evF = "Wattrel"; }],
  ["moved_to_active", { k: "moved" }, x => { x.p.actAtStart = mon("Other"); }, x => { x.p.actAtStart = x.f; }],
  ["used_last_turn", { k: "used", name: "Form Ranks" }, x => { x.p.lastAtk = { T: 10, f: x.f, n: "Teraz" }; x.p.prevAtk = { T: 8, f: x.f, n: "Form Ranks" }; }, x => { x.p.prevAtk = { T: 6, f: x.f, n: "Form Ranks" }; }],
];
console.log("A. ewaluator");
for (const [name, q, yes, near] of CASES) {
  const run = (setup, neg) => { const x = base(); if (setup) setup(x); return FB.evalCond(env, x, neg ? { ...q, neg: true } : q); };
  const r = [run(yes), run(near), run(yes, true), run(near, true)];
  T(`${name}: true / false / neg`, r.join() === "true,false,false,true", r);
}
{ const x = base(); x.o.act = null; const y = base(); y.f = null;
  T("brak podmiotu: fałsz także z neg", !FB.evalCond(env, x, { k: "status", s: "burned", neg: true }) && !FB.evalCond(env, y, { k: "tool", neg: true })); }

console.log("A2. biała lista");
const sh = (text, c, kind = "attack") => FB.condShape(text, c, kind, n => n === "Emma");
T("tekst zgodny ze slotami", !!sh("your opponent's Active Pokémon isn't Burned", { k: "status", on: { zone: "mon", owner: "opp", pos: "active" }, s: "burned", neg: true }));
T("dodatkowe zastrzeżenie w tekście = stary tor", !sh("this Pokémon has a Pokémon Tool attached and is Burned", { k: "has_tool", on: "this" }));
T("zgubiona negacja = stary tor", !sh("you don't have Lunatone on your Bench", { k: "has", who: "self", zone: "bench", what: { kind: "card", name: "Lunatone" }, cmp: "ge", n: 1, neg: false }));
T("nieznany klucz slotu = stary tor", !sh("this Pokémon has a Pokémon Tool attached", { k: "has_tool", on: "this", extra: 1 }));
T("„this Pokémon” w Trenerze = stary tor", !sh("this Pokémon has a Pokémon Tool attached", { k: "has_tool", on: "this" }, "trainer"));
T("zagrany Item (nieśledzony) = stary tor", !sh("you played Poké Ball from your hand this turn", { k: "played_this_turn", name: "Poké Ball" }));
T("klucz undefined z parsera nie przeszkadza", !!sh("this Pokémon has a Pokémon Tool attached", { k: "has_tool", on: "this", neg: undefined }));

/* ---- B: prawdziwa gra na zbudowanej stronie ---- */
console.log("B. silnik (dist/pages-live)");
const P = loadPage(process.argv[2] || path.join(R, "dist/pages-live/index.html")); await ready(P); await new Promise(r => setTimeout(r, 1500));
const res = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":d]);
  const K=n=>CARDS.find(c=>c.n===n), di=TDECKS.findIndex(d=>/Dragapult/.test(d.name)), E=ty=>CARDS.find(c=>c.c==="E"&&c.basicE&&c._etype===ty);
  const flowFor=(name,re)=>{ for(const c of CARDS.filter(c=>c.n===name)){ const F=window.cardToFlow(c); const e=F.effects.find(x=>re.test(x.srcText||"")); if(e){ window.FLOWX.saved.set(c.k,F); return {c,e,pl:window.FLOWX.compile(c,e,"zapisany")}; } } return null; };
  const start=L=>{ const A=duelSide(tdDeck(di)), B=duelSide(tdDeck(di)); A.name="Gracz"; B.name="Bot"; A.W=B.W=botLvlW("latwy"); const g=makeGame(A,B,11,L,{human:0});
    g.setupSide(g.P[0]); while(g.pend) g.choose([0]); g.setupSide(g.P[1]); g.finishSetup();
    for(let i=0;i<12;i++){ g.startTurn(); g.setActor(0); if(g.cur===0&&g.P[0].turns>=2) break; if(g.cur===1) g.botTurn(); while(g.pend) g.autoChoose(); g.endTurn(); while(g.pend) g.autoChoose(); }
    return g; };
  const filler=K("Dreepy"), tank=K("Snorlax"), mk=(g,c)=>({...g.P[0].act,c,att:[],e:[],under:[],dmg:0,tool:null,st:{},used:0,rest:0});
  const attack=(name,re,setup)=>{ const x=flowFor(name,re); if(!x){ ok(name+": karta w bazie",0); return null; } if(!x.pl.ok){ ok(name+": kompiluje się",0,x.pl.why); return null; }
    const L=[], g=start(L), p=g.P[0], o=g.P[1]; p.act.c=x.c; p.act.under=[]; p.act.dmg=0; const at=x.c.at.find(a=>re.test(a.e||""));
    p.act.att=(at.cost||[]).map(t=>E(t==="Colorless"?"Psychic":t)); p.act.e=p.act.att.map(c=>c._etype); p.act.tool=null; p.actAtStart=p.act;
    while(o.bench.length<2) o.bench.push(mk(g,filler)); o.act.c=tank; o.act.dmg=0; o.act.tool=null;
    if(setup) setup(g,p,o,at);
    const a=g.legal().find(z=>z.k==="attack"&&String(z.label).includes(at.n)); if(!a){ ok(name+": atak dostępny",0,g.legal().map(z=>z.label)); return null; }
    const d=o.act; g.act(a.id); for(let n=0;g.pend&&n<20;n++) g.choose([0]); return {g,p,o,d,L,dmg:d.dmg}; };
  /* para: warunek spełniony -> większe obrażenia niż bez */
  const pair=(name,re,yes,no)=>{ const a=attack(name,re,yes), b=attack(name,re,no); if(a&&b) ok(name+": premia tylko przy spełnionym warunku",a.dmg>b.dmg,[a.dmg,b.dmg,a.L.slice(-4)]); };
  pair("Cobalion",/has a Pokémon Tool attached/,(g,p)=>{ p.act.tool=CARDS.find(c=>c.sub==="Tool"&&!(c.e||"").includes("damage")); },null);
  pair("Keldeo ex",/moved from your Bench to the Active Spot/,(g,p)=>{ p.actAtStart=p.bench[0]||mk(g,filler); },null);
  pair("Durant",/is on your Bench/,(g,p)=>{ p.bench[0]=mk(g,K("Durant")); },(g,p)=>{ p.bench.length=0; p.bench.push(mk(g,filler)); });
  pair("Togedemaru ex",/used Spiky Rolling during your last turn/,(g,p)=>{ p.lastAtk={T:g.stanGry().tura-2,f:p.act,n:"Spiky Rolling"}; },(g,p)=>{ p.lastAtk=null; p.prevAtk=null; });
  { const x=flowFor("Alolan Marowak",/Knocked Out by damage from an attack/); ok("Alolan Marowak: kompiluje się",x&&x.pl.ok,x&&x.pl.why); }
  /* śledzenie nokautu: atakiem tak, w Pokémon Checkup nie */
  { let s=attack("Cobalion",/has a Pokémon Tool attached/,(g,p,o)=>{ o.act.c=filler; o.act.dmg=filler.hp-10; });
    if(s) ok("nokaut atakiem jest zapamiętany",Array.isArray(s.o.koAtkN)&&s.o.koAtkN.includes(filler.n),[s.o.koAtkT,s.o.koAtkN,s.L.slice(-4)]);
    s=attack("Cobalion",/has a Pokémon Tool attached/);
    if(s){ const g=s.g, o=s.o; o.koAtkT=undefined; o.koNT=undefined; o.act.dmg=g.hpOf(o.act)-10; o.act.st={sp:null,poison:true,burn:false}; g.endTurn(); while(g.pend) g.autoChoose();
      ok("nokaut od trucizny nie liczy się jako atak",o.koNT!==undefined&&o.koAtkT===undefined,[o.koNT,o.koAtkT,s.L.slice(-5)]); } }
  return W; })())`));
for (const [n, c, d] of res) T(n, c, d);
console.log(bad ? `fala-b: ${bad}/${all} BŁĘDÓW` : `fala-b: OK (${all})`);
process.exit(bad || res.length < 5 ? 1 : 0);
