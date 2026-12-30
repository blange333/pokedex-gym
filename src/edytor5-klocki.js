/* Edytor kart, widok klocków: opis karty jako układanka z kolorowych klocków. Ten sam szkic, panele i sprawdzanie co w widoku zdań (edytor5.js).
   Część czysta (sciezka, drzewo, wstaw) ma testy w Node; reszta rysuje i obsługuje przeciąganie. */
import { rowsOf, reorder, setGroup, isCost, addSteps, CONDS, SCALES, FILTERS, NICE, words, ql } from "./edytor5.js";
const J = JSON.stringify, cl = o => JSON.parse(J(o)), pary = ["reveal", "shuffle_deck"];

/* ===== układ: w których klamrach („jeśli…”) leży krok ===== */
export function sciezka(v, i) {
  const x = v.effects[i], p = []; if (v.condition) p.push({ t: "top", k: "top" });
  if (Number.isInteger(x.if_succeeded) && !pary.includes(x.action)) p.push({ t: "do", of: x.if_succeeded, k: "do" + x.if_succeeded });
  if (x.condition) p.push({ t: "if", g: x.condition, k: "if" + J(x.condition) }); return p;
}
export function drzewo(v) {
  const L = rowsOf(v).map((g, at) => ({ at, i: g[0], p: sciezka(v, g[0]) }));
  const grupuj = (W, d) => { const o = []; for (let a = 0; a < W.length;) { const c = W[a].p[d]; if (!c) { o.push(W[a++]); continue; } let b = a; while (b < W.length && W[b].p[d] && W[b].p[d].k === c.k) b++; o.push({ c, kids: grupuj(W.slice(a, b), d + 1), at: W[a].at, koniec: W[b - 1].at }); a = b; } return o; };
  if (v.condition && !L.length) return [{ c: { t: "top", k: "top" }, kids: [], at: 0, koniec: -1 }]; return grupuj(L, 0);
}
/* Przeniesienie kroku `z` przed krok `at`, do klamer `p`. Wejście do klamry nadaje krokowi jej warunek, wyjście go zdejmuje. false = tego układu nie da się zapisać. */
export function wstaw(v, z, at, p) {
  const R = rowsOf(v), koszt = isCost(v); if (!R[z] || koszt && z === 0) return false; if (koszt && at === 0) at = 1;
  const i = R[z][0], x = v.effects[i], w = p.find(c => c.t === "if"), d = p.find(c => c.t === "do");
  if (v.condition && !p.some(c => c.t === "top")) {   /* poza wspólną klamrę: warunek przechodzi na każdy z pozostałych kroków */
    if (R.some((g, a) => a !== z && v.effects[g[0]].condition)) return false;
    R.forEach((g, a) => { if (a !== z) setGroup(v, g[0], "condition", v.condition); }); v.condition = null;
  }
  setGroup(v, i, "condition", w ? w.g : null); if (d && d.of !== i) { x.if_succeeded = d.of; delete x.after; } else if (!pary.includes(x.action)) delete x.if_succeeded;
  const [g] = R.splice(z, 1); R.splice(at > z ? at - 1 : at, 0, g); reorder(v, R.flat()); return true;
}

/* ===== rodzaje klocków ===== */
export const KAT = [["walka", "Combat", "Walka"], ["karty", "Cards", "Karty"], ["energia", "Energy and switching", "Energia i zamiana"], ["ochrona", "Healing and protection", "Leczenie i ochrona"], ["stany", "Conditions and limits", "Stany i zakazy"], ["sterowanie", "Control", "Sterowanie"]];
const KA = { damage: "walka", counters: "walka", draw: "karty", draw_until: "karty", search_deck: "karty", move_cards: "karty", shuffle_into_deck: "karty", look_top: "karty", switch: "energia", gust: "energia", energy_attach: "energia", energy_move: "energia", heal: "ochrona", reduce_damage: "ochrona", prevent_damage: "ochrona", status: "stany", lock: "stany", attack_fails: "stany", p_dmg: "walka", p_tarcza: "ochrona", p_hp: "ochrona", p_leczy: "ochrona", p_lawka: "ochrona", p_wycof: "energia", p_kolce: "stany", p_stan: "stany", p_zakaz: "stany" };
export const kategoria = x => (x.action === "discard" ? (["energy", "all_energy"].includes(x.what) ? "energia" : "karty") : KA[x.action] || "inne");

export const CSS = `
| .kl{display:flex;flex-direction:column;gap:12px}
| .gl{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
| .wid{display:inline-flex;border:1px solid var(--ln);border-radius:10px;overflow:hidden}
| .wid button{min-height:44px;padding:0 14px;border:0;background:transparent;font-size:14px;font-weight:600}
| .wid button[aria-pressed=true]{background:var(--fg);color:var(--bg)}
| .plo{position:relative;padding:14px 10px 18px;border-radius:12px;border:1px solid var(--soft);background-color:var(--bg);background-image:radial-gradient(color-mix(in srgb,var(--fg) 16%,transparent) 1.2px,transparent 1.2px);background-size:18px 18px;overflow-x:auto}
| .blk,| .hat,| .cl{--b:#1f5fbf;--t:#fff}
| .kwalka{--b:#1f5fbf}
| .kkarty{--b:#6a3fb5}
| .kenergia{--b:#a84300}
| .kochrona{--b:#1b7139}
| .kstany{--b:#b3203c}
| .kinne{--b:#555d69}
| .ksterowanie{--b:#f0b429;--t:#2a1a00}
| .blk,| .hat{position:relative;display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-height:52px;width:fit-content;max-width:100%;padding:8px 12px 8px 10px;border-radius:8px;background:var(--b);color:var(--t);font-weight:600;font-size:15px;line-height:1.25;box-shadow:inset 0 0 0 1.5px #0003,0 2px 0 #0003;user-select:none;-webkit-user-select:none}
| .blk::after,| .hat::after,| .cg::after{content:"";position:absolute;left:22px;bottom:-6px;width:26px;height:7px;border-radius:0 0 6px 6px;background:inherit;z-index:1}
| .blk[data-row]{padding-right:44px}
| .blk>.dots{position:absolute;right:0;top:4px;color:inherit}
| .hat{border-radius:22px 22px 8px 8px;padding:12px 16px 10px}
| .blk[data-row]{cursor:grab}
| .blk.wyb{outline:3px solid var(--fg);outline-offset:2px}
| .uch{flex:none;width:28px;height:36px;margin:-4px 0 -4px -4px;display:grid;place-items:center;touch-action:none;cursor:grab;font-size:18px;opacity:.85}
| .pi{min-height:36px;padding:4px 12px;border:0;border-radius:18px;background:#fff;color:#16181d;font-weight:700;font-size:15px;line-height:1.2;text-align:left}
| .pi.kw{border-radius:9px}
| .pi.act{outline-color:var(--t)}
| .cl{position:relative;width:fit-content;max-width:100%;min-width:200px;border-radius:8px;background:var(--b);color:var(--t);box-shadow:inset 0 0 0 1.5px #0003,0 2px 0 #0003}
| .cg{position:relative;display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-height:48px;padding:8px 12px;font-weight:600;font-size:15px;background:var(--b);border-radius:8px 8px 0 0}
| .cg::after{left:36px}
| .cs{margin:0 0 0 14px;padding:4px 0 2px;background:var(--bg);border-radius:8px 0 0 8px;min-height:34px}
| .cd{height:16px}
| .slot{height:8px;margin:-2px 0;border-radius:6px;pointer-events:none}
| .slot.na{position:relative;z-index:3;background:#fff;outline:3px solid var(--cl);width:min(260px,100%)}
| .pusto{padding:10px 12px;color:var(--muted);font-size:14px}
| .nad{outline:3px dashed var(--cl);outline-offset:3px}
| .duch{position:fixed;left:0;top:0;z-index:60;pointer-events:none;opacity:.92;max-width:320px}
| .leci{opacity:.35}
| .kosz{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:59;padding:14px 22px;border-radius:14px;background:var(--badb);color:var(--badf);font-weight:700;box-shadow:0 4px 18px #0005}
| .kosz.na{outline:3px solid var(--badf)}
| .pal{display:flex;flex-direction:column;gap:8px}
| .pal .kat{display:flex;flex-wrap:wrap;gap:6px}
| .pal .kat button{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:0 12px;border:1px solid var(--ln);border-radius:10px;background:transparent;font-size:14px;font-weight:600}
| .pal .kat button[aria-pressed=true]{background:var(--fg);color:var(--bg)}
| .pal .kat i{width:14px;height:14px;border-radius:4px;background:var(--b)}
| .pal .wz{display:flex;flex-direction:column;gap:12px;align-items:flex-start}
| .pal .blk{border:0;text-align:left;cursor:pointer}
| .pal .blk:disabled{opacity:.4}
| .pal .pi{display:inline-block;min-height:0;padding:3px 10px;font-size:14px}
|.gb .blk,|.gb .hat,|.gb .cl,|.gb .cg{--b:var(--card);--t:var(--fg);box-shadow:inset 0 0 0 2px var(--fg)}
|.gb .pi{background:var(--fg);color:var(--bg)}
|.desk .kl.zp{display:grid;grid-template-columns:200px minmax(0,1fr);align-items:start}
|.desk .pal .kat{flex-direction:column}
|.desk .pal .kat button{min-height:38px}
|.desk .kl.zp .pal{position:sticky;top:76px;max-height:calc(100vh - 170px);overflow:auto;padding:2px}
`;

/* ===== widok; A = narzędzia z edytor5.js ===== */
export function klocki(A) {
  const { h, btn, tl, raw: goly, en, openRef } = A, raw = x => h("span", {}, goly(x)), t = (e, p) => h("span", {}, raw(en() ? e : p)), s = (e, p) => (en() ? e : p);
  let kat = "walka", lot = null;
  const tekst = f => { for (const [, L] of FILTERS) for (const [k, n] of L) if (k === f) return tl(n); return f; };
  /* krótki opis warunku w języku interfejsu; nieznany warunek pokazujemy słowami karty */
  const war = (g, v, karta) => {
    const lo = g.var === "heads" && g.predicate === "cmp" && typeof g.value === "number" && v.flip && v.flip.n !== 1; if (lo && g.value > 0) return ({ ">=": s("at least ", "co najmniej "), "<=": s("at most ", "najwyżej "), "==": s("exactly ", "dokładnie ") }[g.op] || g.op + " ") + tl(g.value + " heads");
    const num = x => x && x.predicate === "cmp" && typeof x.value === "number" && x.var !== "heads" && x.value > 0;
    for (const [te, L] of CONDS(v)) for (const [x, n] of L) if (J(x) === J(g) || num(x) && num(g) && J({ ...x, value: 0 }) === J({ ...g, value: 0 })) {
      const lic = num(g) && x.var !== "damage_counters" ? ": " + tl((ql(g.op, g.value) + " " + ({ prize_count: "Prize cards", hand_size: "cards in hand", bench_count: "Benched Pokémon", extra_energy: "extra Energy", energy_count: "Energy" }[g.var] || "")).trim()) : ""; return (["Coin", "Other"].includes(te) ? tl(n) : tl(te) + ": " + tl(n).replace(/^(?!Pokémon)./, m => m.toLowerCase())) + lic; }
    return karta || s("custom condition", "własny warunek");
  };
  const cel = x => {
    const n = x.count || 1; if (x.target === "chosen") return s(`${n} of opponent's Pokémon`, n === 1 ? "dowolny Pokémon rywala" : `dowolne Pokémony rywala: ${n}`);
    if (x.target === "opp_bench") return !x.scope && !x.count ? s("each of opponent's Benched Pokémon", "każdy na Ławce rywala") : s(`${n} on opponent's Bench`, `${n} na Ławce rywala`);
    if (x.target === "all_pokemon") return x.players === "opp" ? s("each of opponent's Pokémon", "każdy Pokémon rywala") : x.players === "own" ? s("each of your Pokémon", "każdy Twój Pokémon") : s("all Pokémon", "wszystkie Pokémony");
    if (x.target === "defender") return tl("Opponent's Active"); return NICE[x.target] ? tl(NICE[x.target]) : words(x.target);
  };
  const co = x => ({ energy: s("Energy", "Energię"), all_energy: s("all Energy", "całą Energię"), card_from_hand: s("from hand", kart(x.n || 1) + " z ręki"), hand: s("the whole hand", "całą rękę"), top_of_deck: s("from the top of the deck", kart(x.n || 1) + " z wierzchu talii"), stadium: s("the Stadium in play", "Stadion w grze") }[x.what] || words(x.what || ""));
  const zakaz = x => (x.what === "specific_attack" ? x.name || "" : { attack: s("attack", "atakować"), retreat: s("retreat", "wycofać się"), play_item: s("play Item cards", "zagrywać kart Item") }[x.what] || words(x.what || ""));
  const ich = x => (x.kogo === "team" ? s("your Pokémon", "Twoje Pokémony") : s("this Pokémon", "ten Pokémon"));
  const ile = x => (typeof x.n === "number" ? (x.up_to ? s("up to ", "do ") : "") + x.n : s("any number", "dowolnie wiele"));
  const KAZDY = { Coin: ["heads", "każdego orła"], Energy: ["Energy", "każdą Energię"], "Damage counters": ["damage counter", "każdy znacznik obrażeń"], Bench: ["Benched Pokémon", "każdego na Ławce"], "Cards in hand": ["card in hand", "każdą kartę na ręce"] }, kart = n => (en() ? (n === 1 ? "card" : "cards") : n === 1 ? "kartę" : n % 10 > 1 && n % 10 < 5 && (n < 12 || n > 14) ? "karty" : "kart");
  const licz = (g, v) => { for (const [te, L] of SCALES(v)) for (const [x, n] of L) if (J(x) === J(g)) return s(...KAZDY[te]) + (te === "Coin" ? "" : ": " + tl(n)); return words(g.per); };
  const OKNA = { own_next_turn: "During your next turn", opp_next_turn: "During your opponent's next turn", until_end_of_turn: "During this turn" };
  /* treść klocka: napisy i pola. P(ref, tekst) = pole do dotknięcia; bez `zywe` (paleta, duch) pole jest tylko obrazkiem */
  function tresc(x, i, v, ma, P) {
    const d = (n, k) => P(`s${i}.d`, n, k), c = () => (ma.has(`s${i}.c`) ? P(`s${i}.c`, cel(x), 1) : raw(cel(x))), f = () => (x.filter ? [d(tekst(x.filter), 1)] : [raw(kart(typeof x.n === "number" ? x.n : 5))]);
    const W = {
      damage: () => [x.op === "+" ? t("add", "dodaj") : t("deal", "zadaj"), d(String(x.n)), x.op === "+" && x.target === "opp_active" ? t("damage to this attack", "obrażeń do tego ataku") : t("damage to", "obrażeń:"), !(x.op === "+" && x.target === "opp_active") && c(), x.op === "+" && x.target === "opp_active" && ma.has(`s${i}.c`) && c()],
      counters: () => [t("put", "połóż"), d(String(x.n)), t("damage counters on", "znaczniki obrażeń:"), c()], heal: () => [t("heal", "wylecz"), d(String(x.n)), t("damage from", "obrażeń:"), c()],
      reduce_damage: () => [c(), t("takes", "dostaje o"), d(String(x.n)), t("less damage", "mniej obrażeń")], prevent_damage: () => { const y = v.effects[i + 1], e = y && y.action === "prevent_effects"; return [t("protect", "chroń:"), c(), t("from", "przed:"), d(e ? s("damage and effects", "obrażeniami i efektami") : s("damage", "obrażeniami"), 1)]; },
      status: () => [c(), t("is now", "dostaje stan"), d(tl(x.cond), 1)], draw: () => [x.target === "opp_player" ? t("opponent draws", "rywal dobiera") : t("draw", "dobierz"), d(ile(x)), raw(kart(typeof x.n === "number" ? x.n : 5))], draw_until: () => [t("draw until you have", "dobieraj, aż masz"), d(String(x.n)), t("cards in hand", (x.n === 1 ? "kartę" : kart(x.n)) + " na ręce")],
      search_deck: () => [t("search your deck for", "znajdź w swojej talii"), d(ile(x)), ...f(), t("and put into", "i daj na"), ma.has(`s${i}.c`) ? P(`s${i}.c`, x.to === "bench" ? s("your Bench", "Ławkę") : s("your hand", "rękę"), 1) : raw(x.to === "bench" ? s("your Bench", "Ławkę") : s("your hand", "rękę"))],
      move_cards: () => [t("take", "weź"), d(ile(x)), ...f(), t("from your discard pile", "ze stosu odrzuconych")], look_top: () => [t("look at the top", "podejrzyj z wierzchu"), d(String(x.n)), raw(kart(x.n))],
      shuffle_into_deck: () => [t("shuffle", "wtasuj do talii:"), d(x.target === "this_pokemon" ? (x.what === "attached" ? s("all its Energy", "całą jego Energię") : s("this Pokémon and its cards", "tego Pokémona i jego karty")) : x.what === "hand" ? s("your hand", "swoją rękę") : s("cards from your discard pile", "karty ze stosu odrzuconych"), 1), en() && t("into the deck", "")],
      discard: () => { const ma_n = ["energy", "card_from_hand", "top_of_deck"].includes(x.what); return [t("discard", "odrzuć"), ma_n && d(ile(x)), d(co(x) + (x.filter ? " " + tekst(x.filter) : ""), 1), x.what !== "stadium" && !(x.target === "own_player") && [["energy", "all_energy"].includes(x.what) ? t("from", "z:") : t("by", "kto:"), c()]]; },
      switch: () => [t("switch your Active Pokémon with one from your Bench", "zamień swojego Aktywnego z kimś z Ławki")], gust: () => [t("pull a Pokémon from your opponent's Bench to the Active Spot", "wyciągnij Pokémona z Ławki rywala na Aktywnego")],
      p_dmg: () => [d(ich(x), 1), x.kogo === "team" ? t("hit harder by", "biją mocniej o") : t("hits harder by", "bije mocniej o"), d(String(x.n)), t("damage", "obrażeń")], p_tarcza: () => [d(ich(x), 1), x.kogo === "team" ? t("take less damage:", "dostają mniej obrażeń o") : t("takes less damage:", "dostaje mniej obrażeń o"), d(String(x.n))], p_hp: () => [d(ich(x), 1), x.kogo === "team" ? t("get more HP:", "mają więcej PŻ o") : t("gets more HP:", "ma więcej PŻ o"), d(String(x.n))],
      p_leczy: () => [t("between turns, heal", "między turami wylecz"), d(String(x.n)), d(x.kogo === "team" ? s("each of your Pokémon", "każdy Twój Pokémon") : s("this Pokémon", "ten Pokémon"), 1)], p_wycof: () => [d(ich(x), 1), x.kogo === "team" ? t("have no Retreat Cost", "wycofują się za darmo") : t("has no Retreat Cost", "wycofuje się za darmo")], p_lawka: () => [t("attacks don't damage your Bench", "ataki nie ranią Twojej Ławki")],
      p_kolce: () => [t("whoever hits this Pokémon gets", "kto uderzy tego Pokémona, dostaje"), d(String(x.n)), t("damage counters", "znaczniki obrażeń")], p_stan: () => [t("whoever hits this Pokémon is", "kto uderzy tego Pokémona, dostaje stan"), d(tl(x.stan), 1)], p_zakaz: () => [t("opponent can't play", "rywal nie może zagrywać"), d({ play_item: s("Items", "Itemów"), play_item_tool: s("Items and Tools", "Itemów i Narzędzi"), play_stadium: s("Stadiums", "Stadionów") }[x.co], 1)],
      lock: () => [c(), x.what === "specific_attack" ? t("can't use", "nie może użyć") : t("can't", "nie może"), d(zakaz(x), 1)], attack_fails: () => [x.target === "this_pokemon" ? t("this attack does nothing", "ten atak nic nie robi") : t("opponent's attack fails", "atak rywala się nie udaje")]
    }[x.action];
    const okno = x.when && x.when.window, L = W ? W().flat(2) : [t("other step:", "inny krok:"), raw(words(x.action))];
    if (x.role === "cost") L.unshift(t("cost:", "koszt:")); if (x.scale) L.push(t("for each", "za"), P(`s${i}.scale`, licz(x.scale, v), 1)); if (x.may) L.push(d(s("optional", "jeśli chcesz"), 1)); if (okno && OKNA[okno]) L.push(P(`s${i}.win`, tl(OKNA[okno]), 1)); return L.filter(Boolean);
  }
  const pole = c => (ref, n, k) => btn({ cls: "pi" + (k ? " kw" : ""), "data-ref": ref, "aria-haspopup": "dialog", on: e => { e.stopPropagation(); openRef(c, ref); } }, raw(n)), obraz = (ref, n, k) => h("span", { cls: "pi" + (k ? " kw" : "") }, raw(n));

  function plotno(c, v, g) {
    const glowny = new Map(), R = rowsOf(v), koszt = isCost(v), P = pole(c); g.steps.forEach((z, p) => { if (g.groups[p].length) glowny.set(g.groups[p][0], { i: g.idx[p], ma: new Set([...z.matchAll(/\[[kdc]@([^:]*):/g)].map(m => m[1])), form: g.forms[g.idx[p]], cond: (/\[k@s\d+\.cond:([^\]]*)\]/.exec(z) || [])[1] }); });
    const top = (/\[k@cond:([^\]]*)\]/.exec(g.steps.join(" ")) || [])[1], req = (/\[k@req:([^\]]*)\]/.exec(g.steps.join(" ")) || [])[1];
    const slot = (at, p) => { const e = h("div", { cls: "slot", "aria-hidden": "true" }); e.__s = { at, p }; return e; };
    const wiersz = r => { const m = glowny.get(r.i) || { i: r.i, ma: new Set() }, x = v.effects[m.i], wyb = A.wybrany() === r.at, stoi = koszt && r.at === 0;
      const e = h("div", { cls: "blk k" + kategoria(x) + (wyb ? " wyb" : ""), "data-row": String(r.at), on: () => A.wybierz(wyb ? -1 : r.at) }, !stoi && h("span", { cls: "uch", "aria-hidden": "true" }, "⠿"), ...(m.form && !x.action.startsWith("p_") ? [t("other step:", "inny krok:"), P(`s${m.i}.form`, words(x.action), 1)] : tresc(x, m.i, v, m.ma, P)), btn({ cls: "ib dots", "data-ref": "m" + r.at, "aria-label": "Step options", "aria-expanded": String(wyb), on: ev => { ev.stopPropagation(); A.wybierz(wyb ? -1 : r.at); } }, "⋯"));
      if (!stoi) lap(e, () => ({ z: r.at, el: e })); return wyb ? [e, A.pasek(r.at, m.i)] : [e]; };
    const klamra = (n, pre) => { const rows = n.koniec < n.at ? [] : R.slice(n.at, n.koniec + 1).map(q => q[0]), jedna = rows.length === 1, m = glowny.get(rows[0]) || {};
      const nag = n.c.t === "do" ? [t("if the step above worked", "jeśli krok wyżej się udał")] : [t("if", "jeśli"), n.c.t === "top" ? P("cond", war(v.condition, v, top), 1) : btn({ cls: "pi kw", "data-ref": `s${rows[0]}.cond`, "aria-haspopup": "dialog", on: e => { e.stopPropagation(); jedna ? openRef(c, `s${rows[0]}.cond`) : A.warunek(c, rows); } }, raw(war(n.c.g, v, m.cond)))];
      return h("div", { cls: "cl ksterowanie" }, h("div", { cls: "cg" }, ...nag), h("div", { cls: "cs" }, ...lista(n.kids, [...pre, n.c], n.at)), h("div", { cls: "cd" })); };
    const lista = (L, pre, at0) => { const o = [slot(at0, pre)]; if (!L.length) o.push(h("p", { cls: "pusto" }, t("Put a block here", "Wstaw tu klocek"))); for (const n of L) { o.push(...(n.c ? [klamra(n, pre)] : wiersz(n))); o.push(slot((n.c ? n.koniec : n.at) + 1, pre)); } return o; };
    const hat = { attack: ["when this Pokémon uses", "gdy ten Pokémon używa ataku"], ability: A.solo ? ["once during your turn:", "raz na turę, zdolność:"] : ["Ability", "zdolność"], passive: ["all the time, Ability:", "cały czas, zdolność:"], trainer: ["when you play", "gdy zagrywasz"], stadium: ["while in play:", "gdy jest w grze:"], tool: ["while attached:", "gdy jest dołączone:"], energy: ["while attached:", "gdy jest dołączona:"] }[c.kd] || ["when used:", "po użyciu:"];
    const w = h("div", { cls: "plo", "data-ref": "plotno", role: "group", "aria-label": "Blocks of this card" }, h("div", { cls: "hat ksterowanie" }, t(...hat), h("strong", { lang: "en" }, raw(c.a || c.n)), c.kd === "attack" && c.d && t(`(${c.d} damage)`, `(obrażenia ${c.d})`)), v.requires && !koszt && h("div", { cls: "blk ksterowanie" }, t("only if", "tylko jeśli"), P("req", war(v.requires, v, req), 1)));
    if (v.flip) w.append(h("div", { cls: "blk ksterowanie", style: "margin-top:4px" }, t("flip", "rzuć"), P("flip", Number.isInteger(v.flip.n) ? String(v.flip.n) : v.flip.n === "until_tails" ? s("until tails", "aż do reszki") : s("some", "kilkoma")), v.flip.n === 1 ? t("coin", "monetą") : t("coins", "monetami")));
    w.append(...lista(drzewo(v), [], 0)); return w;
  }

  /* ===== paleta ===== */
  function wzory(c, v) {
    const L = []; for (const [, X] of A.TPL(c.kd)) for (const [kroki] of X) { const x = { ...kroki[0][1], action: kroki[0][0] }; L.push({ k: kategoria(x), x, kroki }); }
    const w = A.wybrany(), R = rowsOf(v), cel1 = w >= 0 ? w : R.length - 1, x = R[cel1] && v.effects[R[cel1][0]], S = (n, id, ok, go, na) => L.push({ k: "sterowanie", n, id, ok, go, na });
    const stala = v.rodzaj === "stala"; if (!stala) S(s("flip a coin", "rzuć monetą"), "moneta", !v.flip, () => A.moneta(c)); S(s("if …", "jeśli …"), "jesli", R.length > 0 && (w >= 0 ? !x.condition : !v.condition), () => (w >= 0 ? openRef(c, `s${R[w][0]}.cond`) : openRef(c, "cond")), at => openRef(c, `s${R[at][0]}.cond`));
    if (stala) return L; S(s("if the step above worked", "jeśli krok wyżej się udał"), "udalo", R.length > 1 && cel1 > 0 && !(isCost(v) && cel1 === 1) && !Number.isInteger(x.if_succeeded), () => A.udalo(c, cel1), at => at > 0 && A.udalo(c, at));
    const sk = q => q && (q.action === "damage" || q.action === "draw" && q.target === "own_player"); S(s("for each …", "za każdy …"), "zakazdy", !!sk(x) && !x.scale, () => openRef(c, `s${R[cel1][0]}.scale`), at => sk(v.effects[R[at][0]]) && openRef(c, `s${R[at][0]}.scale`)); if (c.kd === "trainer" && !A.solo) S(s("only if …", "tylko jeśli …"), "tylko", !v.requires && R.length > 0, () => openRef(c, "req")); return L;
  }
  function paleta(c, v, poDodaniu) {
    const W = wzory(c, v), jest = KAT.filter(([k]) => W.some(w => w.k === k)); if (!jest.some(([k]) => k === kat)) kat = jest[0][0];
    return h("div", { cls: "pal", role: "group", "aria-label": "New blocks" }, h("div", { cls: "kat" }, ...jest.map(([k, e, p]) => btn({ "data-f": "kat" + k, "data-ref": "kat" + k, "aria-pressed": String(k === kat), on: () => { kat = k; A.odswiez(); } }, h("i", { cls: "k" + k }), t(e, p)))),
      h("div", { cls: "wz" }, ...W.filter(w => w.k === kat).map((w, n) => { const e = btn({ cls: "blk k" + w.k, "data-f": "wz" + n, "data-wz": w.id || w.x.action, disabled: w.ok === false, on: () => { if (w.go) { if (poDodaniu) A.zamknij(); w.go(); } else A.dodaj(c, w.kroki, null); } }, ...(w.x ? tresc(w.x, 0, { effects: [w.x], flip: null }, new Set(), obraz) : [raw(w.n)])); if (!poDodaniu && w.ok !== false) lap(e, () => (w.go ? { na: w.na, el: e } : { kroki: w.kroki, el: e })); return e; })));
  }

  /* ===== przeciąganie: myszą za cały klocek, palcem za uchwyt (reszta przewija stronę) ===== */
  /* kliknięcie, które przeglądarka wysyła po puszczeniu klocka, nie może niczego otworzyć */
  const cicho = () => { const f = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener("click", f, { capture: true, once: true }); setTimeout(() => removeEventListener("click", f, true), 60); };
  function lap(e, co) {
    e.addEventListener("pointerdown", ev => { if (ev.button || lot) return; if (ev.pointerType !== "mouse" && !ev.target.closest(".e5-uch")) return; const x0 = ev.clientX, y0 = ev.clientY, dotyk = ev.pointerType !== "mouse";
      const rusz = m => { if (m.pointerId !== ev.pointerId) return; if (!lot) { if (Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return; start(co(), e, x0, y0, dotyk); } m.preventDefault(); ruch(m.clientX, m.clientY); };
      const koniec = m => { if (m.pointerId !== ev.pointerId) return; removeEventListener("pointermove", rusz); removeEventListener("pointerup", koniec); removeEventListener("pointercancel", koniec); removeEventListener("keydown", esc); if (lot) { cicho(); pusc(m.type === "pointerup"); } }, esc = k => { if (k.key === "Escape" && lot) pusc(false); };
      addEventListener("pointermove", rusz, { passive: false }); addEventListener("pointerup", koniec); addEventListener("pointercancel", koniec); addEventListener("keydown", esc); });
  }
  function start(o, e, x0, y0) {
    const b = e.getBoundingClientRect(), d = e.cloneNode(true); d.classList.add("e5-duch"); d.classList.remove("e5-wyb"); d.style.width = b.width + "px"; d.removeAttribute("data-row"); const plo = A.root.querySelector(".e5-plo"); if (!plo) return;
    lot = { ...o, d, dx: x0 - b.left, dy: y0 - b.top, plo, cel: null }; A.root.append(d); if (o.z != null) { e.classList.add("e5-leci"); lot.kosz = h("div", { cls: "kosz" }, t("Drop here to delete", "Upuść tu, żeby usunąć")); A.root.append(lot.kosz); }
  }
  const w = (r, x, y, m = 0) => x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;
  function ruch(x, y) {
    const L = lot; L.d.style.transform = `translate(${x - L.dx}px,${y - L.dy}px)`; if (y < 90) scrollBy(0, -10); else if (y > innerHeight - 90 && !L.kosz) scrollBy(0, 10); else if (y > innerHeight - 40) scrollBy(0, 10);
    if (L.cel && L.cel.el) L.cel.el.classList.remove("e5-na", "e5-nad"); L.cel = null;
    if (L.kosz) { const pal = A.root.querySelector("main .e5-pal"); if (w(L.kosz.getBoundingClientRect(), x, y) || pal && w(pal.getBoundingClientRect(), x, y)) { L.kosz.classList.add("e5-na"); L.cel = { kosz: 1 }; return; } L.kosz.classList.remove("e5-na"); }
    if (!w(L.plo.getBoundingClientRect(), x, y, 40)) return;
    if (L.na !== undefined || !L.kroki && L.z == null) { const b = [...L.plo.querySelectorAll("[data-row]")].find(q => w(q.getBoundingClientRect(), x, y, 6)); if (b && L.na) { b.classList.add("e5-nad"); L.cel = { el: b, row: +b.dataset.row }; } return; }
    /* najbliższe miejsce między klockami; mierzymy krawędź lecącego klocka, więc z klamry da się wyjść, przesuwając go niżej */
    const gora = y - L.dy, lewo = x - L.dx; let naj = null, m = 1e9; for (const e of L.plo.querySelectorAll(".e5-slot")) { const r = e.getBoundingClientRect(), o = Math.abs(r.top + r.height / 2 - gora) + Math.max(0, r.left - lewo) * 0.4; if (o < m) { m = o; naj = e; } } if (naj) { naj.classList.add("e5-na"); L.cel = { el: naj, ...naj.__s }; }
  }
  function pusc(ok) {
    const L = lot; lot = null; L.d.remove(); if (L.kosz) L.kosz.remove(); L.plo.querySelectorAll(".e5-na,.e5-nad,.e5-leci").forEach(e => e.classList.remove("e5-na", "e5-nad", "e5-leci")); if (!ok || !L.cel) return;
    if (L.cel.kosz) A.usun(L.z); else if (L.cel.row != null) L.na(L.cel.row); else if (L.kroki) A.dodaj(A.karta(), L.kroki, L.cel); else A.przenies(L.z, L.cel.at, L.cel.p);
  }
  /* całe działanie jednym polskim opisem (na kartach napisy są po angielsku, opis pomaga dziecku) */
  function poPolsku(c, v) { return A.poPl(() => { const slowa = L => L.map(e => e.textContent).join(" ").replace(/\s+/g, " ").replace(/ ([,:.])/g, "$1").trim(), Z = x => x[0].toUpperCase() + x.slice(1) + ".", g = A.kroki(c, v), ma = new Map(); g.steps.forEach((z, p) => { if (g.groups[p].length) ma.set(g.groups[p][0], g.idx[p]); });
    const lista = L => L.map(n => (n.c ? (n.c.t === "do" ? "Jeśli krok wyżej się udał: " : "Jeśli " + war(n.c.t === "top" ? v.condition : n.c.g, v).replace(/^./, m => m.toLowerCase()) + ": ") + lista(n.kids).replace(/^./, m => m.toLowerCase()) : Z(slowa(tresc(v.effects[ma.get(n.i) ?? n.i], ma.get(n.i) ?? n.i, v, new Set(), obraz))))).join(" ");
    return [c.kd === "passive" && "Działa cały czas.", c.kd === "ability" && "Raz w swojej turze możesz użyć tej zdolności.", v.flip && Z(v.flip.n === "until_tails" ? "rzucaj monetą aż do reszki" : v.flip.n === 1 ? "rzuć monetą" : `rzuć ${v.flip.n} monetami`), lista(drzewo(v))].filter(Boolean).join(" "); }); }
  return { plotno, paleta, poPolsku };
}
export { addSteps };
