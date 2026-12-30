/* Edytor CardFlow v2, flaga edytor5: dwa widoki tego samego szkicu, zdania („zdanie jest edytorem”) i klocki (edytor5-klocki.js). Interfejs w języku z ustawień: w kodzie jest po angielsku, a h() tłumaczy napisy słownikiem edytor5-pl.js.
   Treść kart (zdania, nazwy) zawsze po angielsku: idzie przez raw(), czyli jako gotowy węzeł tekstu.
   Widok: lista kart, zdanie z polami, panel od dołu, przegląd zmian. Szkice zostają w tej przeglądarce (localStorage);
   na serwer trafia tylko szkic po „Save draft” i nigdy ze strony testowej. Silnik i zapis: edytor5-silnik.js. Zdania i porównanie z kartą: cardflow-zdania.js. */
import { sentences, compare, plain } from "./cardflow-zdania.js";
import { pl, plWynik, BRAK } from "./edytor5-pl.js";
import { klocki, wstaw, CSS as CSS_K } from "./edytor5-klocki.js";

const KEY = "cf5-drafts", WIDOK = "cf5-widok", HASH = "#flow-edit";
const cl = o => JSON.parse(JSON.stringify(o)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const TY = { Grass: "#5a9e4b", Fire: "#e0703a", Water: "#4f93c9", Lightning: "#d9b02c", Psychic: "#a070c0", Fighting: "#b5683c", Darkness: "#45606b", Metal: "#8a979e", Dragon: "#b89a2c", Colorless: "#b9b9ad" };
const EN = [["G", "Grass"], ["R", "Fire"], ["W", "Water"], ["L", "Lightning"], ["P", "Psychic"], ["F", "Fighting"], ["D", "Darkness"], ["M", "Metal"]];

/* ===== operacje na opisie v2 (czyste, testowane w Node) ===== */
const hasHeads = o => /"heads"/.test(JSON.stringify(o || 0));
export function dropHeads(v) {
  if (hasHeads(v.condition)) v.condition = null;
  for (const x of v.effects) { if (hasHeads(x.condition)) delete x.condition; if (hasHeads(x.scale)) { delete x.scale; if (x.op === "x") delete x.op; } }
}
/* order: lista starych numerów kroków w nowej kolejności; brakujące = usunięte */
export function reorder(v, order) {
  const map = {}; order.forEach((o, n) => { map[o] = n; });
  v.effects = order.map(o => v.effects[o]);
  v.effects.forEach((x, i) => {
    for (const k of ["if_succeeded", "after", "replaces"]) if (Number.isInteger(x[k])) { const n = map[x[k]]; if (n === undefined || n >= i) delete x[k]; else x[k] = n; }
    x.i = i;
  });
}
export const isCost = v => !!(v.requires && v.effects[0] && v.effects[0].role === "cost" && v.requires.value === v.effects[0].n);
export const rowsOf = v => sentences(v, { split: 1 }).groups.filter(g => g.length);
export function moveRow(v, p, d) {
  const R = rowsOf(v), q = p + d, min = isCost(v) ? 1 : 0;
  if (p < min || q < min || q >= R.length) return false;
  [R[p], R[q]] = [R[q], R[p]]; reorder(v, R.flat()); return true;
}
export function deleteRow(v, p) { const R = rowsOf(v); if (p === 0 && isCost(v)) v.requires = null; R.splice(p, 1); reorder(v, R.flat()); }
/* prevent_effects jest częścią zdania prevent_damage, więc warunek i czas zmieniają się razem */
export function setGroup(v, i, key, val) {
  const x = v.effects[i], old = x[key], L = [x], y = v.effects[i + 1];
  if (x.action === "prevent_damage" && y && y.action === "prevent_effects" && y.target === x.target && same(y[key] ?? null, old ?? null)) L.push(y);
  for (const o of L) if (val == null) delete o[key]; else o[key] = cl(val);
}
const attachOf = (v, i) => v.effects.find(y => y.action === "energy_attach" && y.from === "chosen_card" && (y.if_succeeded ?? y.after) === i);
const revealOf = (v, i) => v.effects.findIndex(y => y.action === "reveal" && y.what === "chosen_card" && (y.if_succeeded ?? y.after) === i);
export function setCount(v, i, n, up) {
  const x = v.effects[i], a = attachOf(v, i); let L = [x]; if (a && a.n === x.n) L.push(a);
  if (i === 0 && isCost(v)) v.requires.value = n;
  for (const y of L) { if (n != null) y.n = n; if (up !== undefined) { if (up) y.up_to = true; else delete y.up_to; } }
}
export function toggleReveal(v, i) {
  const r = revealOf(v, i), all = v.effects.map((_, a) => a);
  if (r >= 0) return reorder(v, all.filter(a => a !== r));
  v.effects.push({ i: v.effects.length, action: "reveal", target: "own_player", what: "chosen_card", if_succeeded: i });
  all.splice(i + 1, 0, all.length); reorder(v, all);
}
export function toggleEffects(v, i) {
  const y = v.effects[i + 1], all = v.effects.map((_, a) => a);
  if (y && y.action === "prevent_effects") return reorder(v, all.filter(a => a !== i + 1));
  const x = v.effects[i], e = { i: v.effects.length, action: "prevent_effects", target: x.target, from: ["attacks"], who: "opp", exclude_damage: false };
  for (const k of ["condition", "when"]) if (x[k]) e[k] = cl(x[k]);
  v.effects.push(e); all.splice(i + 1, 0, all.length); reorder(v, all);
}
export function addSteps(v, L) {
  const b = v.effects.length;
  L.forEach(([a, o], n) => { const x = { i: b + n, action: a, ...cl(o) }; for (const k of ["if_succeeded", "after"]) if (Number.isInteger(x[k])) x[k] += b; v.effects.push(x); });
  return b;
}
export const emptyV2 = t => ({ card: t.n, kind: t.kd, sentences: t.src ? [t.src] : [], flip: null, requires: null, when: { type: "on_use" }, condition: null, mode: "if", effects: [], restrictions: [], source: "editor5" });

/* ===== słowniki ===== */
const G = (subject, predicate, o) => ({ subject, predicate, ...o }), cmp = (s, v, op, value) => G(s, "cmp", { var: v, op, value });
export const ql = (o, n) => o === "<=" ? n + " or fewer" : o === ">=" ? n + " or more" : o === ">" ? (n + 1) + " or more" : "Exactly " + n;
const STALA_KROKI = [["Hit harder", [[[["p_dmg", { target: "this_pokemon", n: 30, kogo: "self" }]], "More damage"]]], ["Protection", [[[["p_tarcza", { target: "this_pokemon", n: 20, kogo: "self" }]], "Take less damage"], [[["p_hp", { target: "this_pokemon", n: 40, kogo: "self" }]], "More HP"], [[["p_leczy", { target: "this_pokemon", n: 20, kogo: "self" }]], "Heal between turns"], [[["p_lawka", { target: "this_pokemon" }]], "Bench shield"]]], ["Limits", [[[["p_wycof", { target: "this_pokemon", kogo: "team" }]], "No Retreat Cost"], [[["p_kolce", { target: "this_pokemon", n: 2 }]], "Counters on the attacker"], [[["p_stan", { target: "this_pokemon", stan: "Burned" }]], "Special Condition for the attacker"], [[["p_zakaz", { target: "this_pokemon", co: "play_item" }]], "Opponent can't play cards"]]]];
/* zdolność ciągła zna tylko warunki, które silnik sprawdza przy każdym liczeniu */
const CONDS_STALA = () => [["This Pokémon", [[G("this_pokemon", "is_active"), "In the Active Spot"], [G("this_pokemon", "on_bench"), "On the Bench"], [cmp("this_pokemon", "damage_counters", ">", 0), "Damaged"], [cmp("this_pokemon", "damage_counters", "==", 0), "Undamaged"], [cmp("this_pokemon", "energy_count", ">=", 2), "Attached Energy"], [G("this_pokemon", "tool_attached"), "Has a Tool"], [G("this_pokemon", "has_special_condition"), "Special Condition"]]],
  ["Opponent's Active", [[G("opp_active", "has_tag", { tag: "ex" }), "Pokémon ex"], [G("opp_active", "is_evolution"), "Evolution"], [cmp("opp_active", "damage_counters", ">", 0), "Damaged"], [G("opp_active", "tool_attached"), "Has a Tool"], [G("opp_active", "has_special_condition"), "Special Condition"]]],
  ["Prizes", [[cmp("own_player", "prize_count", "<=", 3), "Yours"], [cmp("opp_player", "prize_count", "<=", 3), "Opponent's"], [cmp("own_player", "prize_count", ">", { subject: "opp_player", var: "prize_count" }), "You have more"]]],
  ["Other", [[cmp("own_hand", "hand_size", "==", 0), "Your hand is empty"], [cmp("opp_player", "hand_size", "<=", 3), "Opponent's hand"], [cmp("opp_player", "bench_count", ">=", 3), "Opponent's Bench"], [cmp("own_player", "bench_count", ">=", 3), "Your Bench"], [G("stadium", "in_play", { kind: "Stadium" }), "Stadium in play"]]]];
export function CONDS(v) {
  if (v.rodzaj === "stala") return CONDS_STALA();
  const n = v.flip && v.flip.n, R = [];
  if (Number.isInteger(n)) R.push(["Coin", [[cmp("own_player", "heads", ">=", 1), n === 1 ? "Heads" : "At least 1 heads"], [cmp("own_player", "heads", "<=", 0), n === 1 ? "Tails" : "All tails"], ...(n > 1 ? [[cmp("own_player", "heads", "==", n), "All heads"]] : [])]]);
  R.push(["Opponent's Active", [[G("opp_active", "has_tag", { tag: "ex" }), "Pokémon ex"], [G("opp_active", "is_evolution"), "Evolution"], [cmp("opp_active", "damage_counters", ">", 0), "Damaged"], [G("opp_active", "tool_attached"), "Has a Tool"], [G("opp_active", "has_special_condition"), "Special Condition"]]],
    ["This Pokémon", [[cmp("this_pokemon", "damage_counters", ">", 0), "Damaged"], [cmp("this_pokemon", "damage_counters", "==", 0), "Undamaged"], [G("this_pokemon", "tool_attached"), "Has a Tool"], [G("this_pokemon", "healed_this_turn"), "Healed this turn"], [cmp("this_pokemon", "extra_energy", ">=", 2), "Extra Energy"]]],
    ["Prizes", [[cmp("own_player", "prize_count", "<=", 3), "Yours"], [cmp("opp_player", "prize_count", "<=", 3), "Opponent's"], [cmp("own_player", "prize_count", ">", { subject: "opp_player", var: "prize_count" }), "You have more"]]],
    ["Other", [[cmp("own_hand", "hand_size", "==", 0), "Your hand is empty"], [cmp("opp_player", "hand_size", "<=", 3), "Opponent's hand"], [cmp("opp_player", "bench_count", ">=", 3), "Opponent's Bench"], [G("own_player", "knocked_out_by_attack", { during: "opp_last_turn" }), "Knocked Out last turn"], [G("stadium", "in_play", { kind: "Stadium" }), "Stadium in play"]]]);
  return R;
}
const S_ = (per, subject) => subject ? { per, subject } : { per };
export const SCALES = v => [...(v.flip ? [["Coin", [[S_("heads"), "Heads"]]]] : []), ["Energy", [[S_("energy_count", "this_pokemon"), "This Pokémon"], [S_("energy_count", "opp_active"), "Opponent's Active"], [S_("energy_count", "both_players"), "All Pokémon"]]], ["Damage counters", [[S_("damage_counters", "this_pokemon"), "This Pokémon"], [S_("damage_counters", "opp_active"), "Opponent's Active"], [S_("damage_counters", "opp_all"), "All of opponent's"]]], ["Bench", [[S_("bench_count", "own_player"), "Yours"], [S_("bench_count", "opp_player"), "Opponent's"], [S_("bench_count", "both_players"), "Both"]]], ["Cards in hand", [[S_("hand_size", "own_player"), "Yours"], [S_("hand_size", "opp_player"), "Opponent's"]]]];
export const FILTERS = [["Any", [["", "Any card"]]], ["Pokémon", [["Pokémon", "Any Pokémon"], ["Basic Pokémon", "Basic"], ["Evolution Pokémon", "Evolution"], ["Pokémon ex", "Pokémon ex"], ["Pokémon without Rule Box", "No Rule Box"]]], ["Energy", [["Energy", "Any Energy"], ["Basic Energy", "Basic"], ["Special Energy", "Special"]]], ["Basic Energy type", EN.map(([k, t]) => [`Basic {${k}} Energy`, t])], ["Trainer", [["Trainer", "Any Trainer"], ["Supporter", "Supporter"], ["Item", "Item"], ["Pokémon Tool", "Pokémon Tool"], ["Stadium", "Stadium"]]]];
export const ST = { Burned: "2 damage counters each Checkup, then flip", Poisoned: "1 damage counter each Checkup", Asleep: "Can't attack or retreat, heads wakes it up", Paralyzed: "Can't attack or retreat for a turn", Confused: "Flips to attack, tails damages itself" };
const LAST = w => ({ type: "lasting", window: w });
export function TPL(kd) {
  if (kd === "passive") return STALA_KROKI;
  const atk = kd === "attack", self = atk || kd === "ability" ? "this_pokemon" : "own_active", me = { target: "own_player" };
  return [
    ...(atk ? [["Damage", [[[["damage", { target: "opp_active", op: "+", n: 30 }]], "More damage"], [[["damage", { target: "opp_bench", scope: "chosen", count: 1, n: 20, ignore: ["weakness", "resistance"] }]], "Hit the Bench"], [[["damage", { target: "this_pokemon", n: 10 }]], "Damage itself"], [[["counters", { target: "opp_active", n: 1 }]], "Damage counters"], [[["attack_fails", { target: "this_pokemon" }]], "Attack fails"]]]] : []),
    ["Status", Object.keys(ST).map(k => [[["status", { target: "opp_active", cond: k }]], k])],
    ["Get cards", [[[["draw", { ...me, n: 2 }]], "Draw"], [[["draw_until", { ...me, n: 6 }]], "Draw until"], [[["search_deck", { ...me, n: 1, filter: "Pokémon", to: "hand" }], ["reveal", { ...me, what: "chosen_card", if_succeeded: 0 }], ["shuffle_deck", { ...me, who: "own", after: 0 }]], "Search your deck"], [[["move_cards", { ...me, from: "discard", to: "hand", n: 1, filter: "Pokémon" }]], "From discard pile"], [[["shuffle_into_deck", { ...me, what: "hand" }]], "Shuffle hand into deck"]]],
    ["Discard", [[[["discard", { target: self, what: "energy", n: 1 }]], "Energy"], [[["discard", { ...me, what: "card_from_hand", n: 1 }]], "From your hand"], [[["discard", { ...me, what: "top_of_deck", n: 1 }]], "Top of your deck"], [[["discard", { ...me, what: "stadium" }]], "Stadium"]]],
    ["Switch", [[[["switch", { target: "own_active", from: "bench", n: 1 }]], "Switch yours"], [[["gust", { target: "opp_bench", scope: "chosen" }]], "Switch opponent's"]]],
    ["Limits", [...(atk ? [[[["lock", { target: "defender", what: "retreat", when: LAST("opp_next_turn") }]], "Opponent can't retreat"], [[["lock", { target: "this_pokemon", what: "attack", when: LAST("own_next_turn") }]], "Can't attack next turn"]] : []), [[["lock", { target: "opp_player", what: "play_item", when: LAST("opp_next_turn") }]], "No Item cards"]]],
    ["Protection", [[[["heal", { target: self, n: 30 }]], "Heal"], ...(self === "this_pokemon" ? [[[["reduce_damage", { target: "this_pokemon", n: 30, when: LAST("opp_next_turn") }]], "Take less damage"], [[["prevent_damage", { target: "this_pokemon", source: { owner: "opp", from: "attacks" }, when: LAST("opp_next_turn") }], ["prevent_effects", { target: "this_pokemon", from: ["attacks"], who: "opp", exclude_damage: false, when: LAST("opp_next_turn") }]], "Prevent all damage"]] : [])]]];
}
export const NICE = { opp_active: "Opponent's Active", opp_bench: "Opponent's Bench", opp_player: "Opponent", own_active: "Your Active", own_bench: "Your Bench", own_player: "You", this_pokemon: "This Pokémon", both_players: "Both players", all_pokemon: "All Pokémon", n: "Amount", what: "What", target: "Target", action: "Action", cond: "Condition", condition: "Condition", scale: "For each", filter: "Filter", ignore: "Ignores", notes: "Note", players: "Players", owner: "Owner", may: "Optional", op: "Operation", count: "Times", predicate: "Check", subject: "Who", value: "Value", var: "Of", during: "During", if_succeeded: "If step succeeds" };
export const words = s => NICE[s] || String(s).replace(/_/g, " ").replace(/^./, m => m.toUpperCase());

/* ===== wyniki rzutu lub warunku ===== */
const DOES = { search_deck: "search the deck", move_cards: "take from the discard pile", shuffle_into_deck: "shuffle into the deck", switch: "switch your Active", gust: "switch opponent's Active", prevent_damage: "no damage taken", reduce_damage: "less damage taken", discard: "discard", energy_attach: "attach Energy", energy_move: "move Energy" };
const SILENT = ["shuffle_deck", "reveal", "prevent_effects", "look_top"];
export function outcomes(c, v) {
  const n = v.flip && v.flip.n, int = Number.isInteger(n); if (v.flip && !int || n > 6 || !v.effects.length) return null;
  const conds = [v.condition, ...v.effects.map(x => x.condition)].filter(Boolean), other = conds.filter(g => !hasHeads(g)); if (!int && !other.length) return null;
  const ev = (g, k, met) => { if (!g) return true; if (!hasHeads(g)) return met; const b = g.value; return { ">=": k >= b, "<=": k <= b, "==": k === b, ">": k > b, "<": k < b }[g.op]; };
  const run = (k, met) => {
    let t = parseInt(c.d) || 0; if (/×/.test(c.d)) t = 0; const ex = [], S = x => x.scale && x.scale.per !== "heads" ? " for each" : ""; let fail = false; const ran = [];
    v.effects.forEach((x, i) => {
      if (!(ev(v.condition, k, met) && ev(x.condition, k, met)) || (Number.isInteger(x.if_succeeded) && !ran[x.if_succeeded])) return; ran[i] = true;
      const m = x.scale && x.scale.per === "heads" ? x.n * k : x.n, own = ["this_pokemon", "own_active"].includes(x.target), who = x.target === "opp_player" ? "opponent draws " : "draw ";
      if (SILENT.includes(x.action)) return;
      if (x.action === "damage") { if (x.target === "opp_active" && !(x.ignore || []).length) { if (S(x)) ex.push((x.op === "+" ? "+" : "") + x.n + " for each"); else if (x.op === "+") t += m; else t = m; } else if (x.target === "this_pokemon") ex.push(m + " to itself"); else if (x.target !== "opp_active") ex.push(`${m} to ${x.count || (x.target === "opp_bench" ? "each" : 1)} ${x.target === "opp_bench" ? "on Bench" : "Pokémon"}`); }
      else if (x.action === "status") ex.push(`${own ? c.n : "opponent"} ${x.cond}`); else if (x.action === "draw") ex.push(who + m + S(x)); else if (x.action === "draw_until") ex.push(`draw up to ${x.n} in hand`); else if (x.action === "heal") ex.push(`heal ${x.n}`); else if (x.action === "counters") ex.push(x.n + (x.n === 1 ? " damage counter" : " damage counters")); else if (x.action === "attack_fails") { if (x.target === "this_pokemon") fail = true; else ex.push("opponent's attack fails"); }
      else if (x.action === "lock") ex.push(x.target === "this_pokemon" ? `${c.n} can't ${x.what === "retreat" ? "retreat" : "attack"}` : x.what === "retreat" ? "opponent can't retreat" : x.what === "play_item" ? "no Items" : "opponent can't attack"); else ex.push(DOES[x.action] || "other effect");
    });
    if (fail) return "Attack does nothing"; const p = []; if (c.kd === "attack" && (t || !ex.length)) p.push(t + " damage"); const r = p.concat(ex).join(", ") || "Nothing happens"; return r[0].toUpperCase() + r.slice(1);
  };
  if (int) { const C = (a, b) => { let r = 1; for (let i = 0; i < b; i++) r = r * (a - i) / (i + 1); return r; }, R = []; for (let k = n; k >= 0; k--) R.push([n === 1 ? (k ? "Heads" : "Tails") : `${k} heads`, run(k, true), Math.round(100 * C(n, k) / 2 ** n) + "%"]); return { R, note: other.length ? "Assumes the other conditions are met." : "" }; }
  return { R: [["Condition met", run(0, true), ""], ["Not met", run(0, false), ""]], note: "" };
}
export function diff(a, b) {
  const A = a.split(/\s+/).filter(Boolean), B = b.split(/\s+/).filter(Boolean), n = A.length, m = B.length, k = s => s.toLowerCase().replace(/[{}.,()]/g, ""), D = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = k(A[i]) === k(B[j]) ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
  const o = []; let i = 0, j = 0; while (i < n || j < m) { if (i < n && j < m && k(A[i]) === k(B[j])) { o.push(["=", B[j]]); i++; j++; } else if (j >= m || i < n && D[i + 1][j] >= D[i][j + 1]) o.push(["-", A[i++]]); else o.push(["+", B[j++]]); } return o;
}
/* skrót opisu karty: po nim widać, czy karta zmieniła się od wysłania propozycji */
export const h32 = o => { let x = 0x811c9dc5; for (const c of JSON.stringify(o)) x = Math.imul(x ^ c.charCodeAt(0), 0x01000193) >>> 0; return x.toString(36); };
/* karty + zapisane opisy -> lista efektów do edycji (także bez opisu v2) */
export function buildItems(cards, flows) {
  const BY = new Map(cards.map(c => [c.k, c])), out = [];
  const has = new Set(flows.map(f => f.cardKey)), KD = { Stadium: "stadium", "Pokémon Tool": "tool", Tool: "tool" };
  /* karty bez zapisanego opisu: efekty prosto z tekstu karty */
  const bare = cards.filter(c => c.k && !has.has(c.k)).map(c => ({ cardKey: c.k, effects: c.c === "P" ? [...[].concat(c.ab || []).filter(a => a && a.e).map(a => ({ kind: "ability", name: a.n, srcText: a.e })), ...(c.at || []).filter(a => a.e).map(a => ({ kind: "attack", name: a.n, srcText: a.e }))] : c.e ? [{ kind: KD[c.sub] || (c.c === "E" ? "energy" : "trainer"), name: c.n, srcText: c.e }] : [] }));
  for (const f of [...flows, ...bare]) {
    const c = BY.get(f.cardKey); if (!c) continue; const ats = (c.at || []).map(a => a.n);
    (f.effects || []).forEach((e, i) => {
      const a = e.kind === "attack" ? (c.at || []).find(x => x.n === e.name) : null, src = e.srcText || (a && a.e) || (e.kind === "attack" ? "" : c.e) || ""; if (!src) return;
      out.push({ id: c.k + "/" + i, k: c.k, ix: i, n: c.n, en: e.name || c.n, flow: f.schema ? f : null, a: e.kind === "attack" || e.kind === "ability" ? e.name : "", kd: e.kind, d: (a && a.d) || "", t: (c.t || [])[0], set: (c.prints || []).slice(0, 1).map(p => `${String(p.s || "").toUpperCase()} ${p.n}`)[0] || "", src, ats, v: e.v2 && Array.isArray(e.v2.effects) ? e.v2 : null });
    });
  }
  return out.sort((x, y) => x.n.localeCompare(y.n) || x.id.localeCompare(y.id));
}

/* ===== styl (kolory z motywu aplikacji); klasy dostają prefiks e5-, żeby nie zderzyć się ze stylami strony ===== */
const CSS = `
|{--card:var(--surface);--ln:color-mix(in srgb,var(--fg) 45%,var(--surface));--soft:var(--line);--head:#8f4a08;--link:#7a3d04;--k:#fdebc8;--kf:#5c3900;--kl:#c98a12;--d:#eadff8;--df:#47247f;--dl:#8257c4;--c:#d9e8fb;--cf:#123f78;--cl:#3a78c2;--okb:#dff2e8;--okf:#125238;--badb:#fbe4e2;--badf:#7d1712;--mat5:#2d6b4e;--matl:#a9cdbb;display:block;min-height:100vh;margin:0 calc(-1*max(16px,env(safe-area-inset-right,0px))) 0 calc(-1*max(16px,env(safe-area-inset-left,0px)));background:var(--bg);color:var(--fg);font:400 15px/1.45 var(--f-body)}
|.dark{--head:#6b3706;--link:#f0b071;--k:#4a3510;--kf:#fbdfa6;--d:#3a2a59;--df:#decdfa;--dl:#9b74da;--c:#1c3a5e;--cf:#cbe1fb;--cl:#5b98e0;--okb:#143a2a;--okf:#a5e6c6;--badb:#4b1a18;--badf:#ffc9c4;--mat5:#173d2d;--matl:#6f9d87}
|.gb{--head:#22402b;--link:var(--fg)}
| *{box-sizing:border-box}
| [hidden]{display:none!important}
| .w{max-width:720px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
| button,| input{font:inherit;color:inherit;letter-spacing:normal}
| button{cursor:pointer}
| button:disabled{cursor:default;opacity:.5}
| :focus-visible{outline:3px solid var(--cl);outline-offset:2px}
| .hdr{position:sticky;top:0;z-index:5;background:var(--head);color:#fff;padding-top:env(safe-area-inset-top,0px)}
| .hdr .w{display:flex;align-items:center;gap:8px;min-height:60px;padding-top:8px;padding-bottom:8px}
| h1{margin:0;font:700 25px/1.05 var(--f-display);color:#fff;text-shadow:none;text-transform:none;letter-spacing:normal}
| .hdr p{margin:0;font-size:13px;color:#fff}
| .hdr .t{flex:1;min-width:0}
| .ib{width:44px;height:44px;flex:none;border:0;background:transparent;display:grid;place-items:center;border-radius:10px;padding:0}
| .ib.dots{font-size:24px;font-weight:700}
| .back{margin-left:-12px}
| .app{padding-top:14px;padding-bottom:110px;display:flex;flex-direction:column;gap:14px}
| h2{margin:0;font:600 13px/1.4 var(--f-body);color:var(--muted);text-transform:none;letter-spacing:normal}
| p{margin:0}
| .q{width:100%;height:48px;padding:0 14px;border:1px solid var(--ln);border-radius:10px;background:var(--card);color:var(--fg);font-size:16px}
| .tabs{display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid var(--soft)}
| .tabs button{height:46px;border:0;border-bottom:3px solid transparent;background:transparent;color:var(--muted);font-weight:500}
| .tabs button[aria-pressed=true],| .seg button[aria-pressed=true]{border-color:var(--head);color:var(--link);font-weight:700}
| .rows{display:flex;flex-direction:column;border-radius:14px;overflow:hidden;background:var(--card)}
| .row{display:flex;gap:12px;align-items:center;width:100%;padding:11px 12px;border:0;border-bottom:1px solid var(--soft);background:transparent;text-align:left}
| .row:last-child{border-bottom:0}
| .mini{flex:none;width:32px;height:44px;border-radius:4px;border:3px solid #c9ccd2;background:var(--ty)}
| .row .x{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
| .row b{font-size:16px}
| .row .s{color:var(--muted);font-size:13.5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
| .tags{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px}
| .tag{padding:1px 7px;border-radius:6px;font-size:13px;font-weight:600;background:var(--c);color:var(--cf)}
| .tag.bad{background:var(--badb);color:var(--badf)}
| .box{background:var(--card);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:10px}
| .st{display:flex;gap:8px;align-items:flex-start;border-bottom:1px solid var(--soft);padding-bottom:10px}
| .st:last-child{border-bottom:0;padding-bottom:0}
| .num{font:700 22px/46px var(--f-display);color:var(--muted);flex:none;width:16px}
| .sen{flex:1;min-width:0;font-size:16px;font-weight:500;line-height:48px}
| .act{outline:3px solid var(--fg);outline-offset:2px}
| .tail{line-height:1.4;font-size:13.5px;color:var(--muted);font-weight:400;display:block}
| .sl{display:inline;min-height:44px;padding:9px 8px;margin:0;border:0;border-bottom:3px solid;border-radius:8px;font-weight:600;text-align:left;line-height:1.3;white-space:normal;-webkit-box-decoration-break:clone;box-decoration-break:clone}
| .k{background:var(--k);color:var(--kf);border-color:var(--kl)}
| .d{background:var(--d);color:var(--df);border-color:var(--dl)}
| .c{background:var(--c);color:var(--cf);border-color:var(--cl)}
|.gb .d{border-bottom-style:double;border-bottom-width:5px}
|.gb .c{border-bottom-style:dashed}
| .tb{display:flex;flex-wrap:wrap;gap:6px;padding-top:8px;line-height:1.3}
| .tb button,| .chip{min-height:44px;padding:0 13px;border:1px solid var(--ln);border-radius:10px;background:transparent;font-size:14px;font-weight:600}
| .chips{display:flex;flex-wrap:wrap;gap:8px}
| .note{display:flex;gap:10px;align-items:center;padding:8px 12px;min-height:46px;border-radius:10px;font-weight:600}
| .note span{flex:1}
| .note.ok{background:var(--okb);color:var(--okf)}
| .note.bad{background:var(--badb);color:var(--badf)}
| .note button{min-height:44px;padding:0 12px;border:1px solid currentColor;border-radius:8px;background:transparent;font-weight:600}
| .src{font-size:15px;line-height:1.6;white-space:pre-line}
| .src mark,| del{background:var(--badb);color:var(--badf);border-radius:4px;padding:1px 3px}
| .src mark,| ins{font-weight:600}
| ins{background:var(--okb);color:var(--okf);border-radius:4px;padding:1px 3px;text-decoration:none}
| .oc{display:grid;grid-template-columns:auto 1fr auto;border-radius:14px;background:var(--card);overflow:hidden}
| .oc>div{padding:10px 12px;border-bottom:1px solid var(--soft)}
| .oc>div:nth-last-child(-n+3){border-bottom:0}
| .oc .p{color:var(--muted);font-variant-numeric:tabular-nums;text-align:right}
| .form{width:100%;margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 14px;line-height:1.4;font-size:14.5px;padding:8px 0}
| .form dt{color:var(--muted)}
| .form dd{margin:0;font-weight:600;overflow-wrap:anywhere}
| .adv summary{min-height:44px;display:flex;align-items:center;color:var(--muted);font-weight:600;cursor:pointer}
| .adv pre{margin:0;padding:12px;border-radius:10px;background:var(--card);font:12px/1.45 var(--f-mono);overflow:auto;max-height:50vh}
| .bar{position:fixed;left:0;right:0;bottom:0;z-index:4;background:var(--card);border-top:1px solid var(--soft);padding-bottom:env(safe-area-inset-bottom,0px)}
| .bar .w{display:flex;gap:8px;padding-top:10px;padding-bottom:10px}
| .bt{min-height:48px;padding:0 16px;border:1px solid var(--ln);border-radius:10px;background:transparent;font-weight:600}
| .pri{flex:1;background:var(--fg);color:var(--bg);border-color:var(--fg)}
| .veil{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;background:rgba(14,16,20,.22)}
| .sh{width:100%;max-width:560px;max-height:72%;overflow:auto;background:var(--card);border-radius:16px 16px 0 0;padding:10px 16px calc(18px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:12px}
| .sh .hd{display:flex;align-items:center;justify-content:space-between;position:sticky;top:-10px;background:var(--card);z-index:1}
| .sh>*{flex:none}
| h3{margin:0;font:700 24px/1.1 var(--f-display);color:var(--fg);text-transform:none;letter-spacing:normal}
| .ops{display:flex;flex-direction:column;gap:4px}
| .op{display:flex;align-items:center;gap:10px;min-height:50px;padding:7px 12px;border:2px solid transparent;border-radius:10px;background:var(--bg);text-align:left;font-weight:600}
| .op[aria-pressed=true],| .pk button[aria-pressed=true]{border-color:var(--fg)}
| .op span{flex:1;min-width:0}
| .op small{display:block;color:var(--muted);font-size:13px;font-weight:400}
| .op i{font-style:normal;font-size:13px;padding:3px 8px;border-radius:6px;background:var(--okb);color:var(--okf)}
| .seg{display:flex;flex-wrap:wrap;gap:0 4px;border-bottom:1px solid var(--soft)}
| .seg button{min-height:44px;padding:0 10px;border:0;border-bottom:3px solid transparent;background:transparent;color:var(--muted);font-weight:500;font-size:14.5px}
| .pk{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
| .pk button{min-height:52px;padding:6px 10px;border:2px solid transparent;border-radius:10px;background:var(--bg);font-weight:600;line-height:1.25}
| .cap{text-align:center;color:var(--muted)}
| .two{display:flex;gap:8px}
| .step{display:flex;align-items:center;justify-content:center;gap:16px}
| .step button{width:56px;height:52px;border:1px solid var(--ln);border-radius:12px;background:var(--bg);font-size:24px;font-weight:600}
| .step output{min-width:88px;text-align:center;font:700 36px/1 var(--f-display);font-variant-numeric:tabular-nums}
| .mat{display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px;border-radius:14px;background:var(--mat5);color:#fff}
| .mat button{width:100%;max-width:230px;min-height:58px;padding:6px 10px;border:3px solid transparent;border-radius:10px;background:var(--card);color:var(--fg);font-weight:600}
| .mat .be{max-width:none}
| .mat button:disabled{background:transparent;border:1.5px dashed var(--matl);color:#fff;opacity:.8}
| .mat button[aria-pressed=true]{border-color:#6fb0ff;background:var(--c);color:var(--cf)}
| .vt{display:grid;grid-template-columns:1fr 1fr;gap:8px}
| .vt .bt[aria-pressed=true]{background:var(--fg);color:var(--bg);border-color:var(--fg)}
| .ta{width:100%;min-height:96px;padding:12px 14px;border:1px solid var(--ln);border-radius:10px;background:var(--bg);color:var(--fg);font:16px/1.4 var(--f-body);resize:vertical}
| .sc{flex:none;min-width:44px;text-align:center;font:700 22px/1.1 var(--f-display);font-variant-numeric:tabular-nums}
| .sc small{display:block;font:500 12px/1.2 var(--f-body);color:var(--muted)}
| .empty{padding:28px 16px;text-align:center;color:var(--muted)}
| .obr{width:100%;aspect-ratio:63/88;border-radius:4.5%;background-color:var(--soft)}
| .bok,| .praw{display:none}
|.desk{--gora:61px}
|.desk .w{max-width:none}
|.desk .uk{display:grid;grid-template-columns:minmax(0,1fr) 330px;max-width:1500px;margin:0 auto;align-items:start}
|.desk .uk.szer{grid-template-columns:290px minmax(0,1fr) 330px}
|.desk .uk.sama{grid-template-columns:minmax(0,1fr);max-width:900px}
|.desk .uk.sama>.bok{display:none}
|.desk .bok .tabs{grid-template-columns:repeat(4,auto)}
|.desk .bok .tabs button{padding:0 2px;font-size:13px}
|.desk .bar .w{max-width:1500px;justify-content:center}
|.desk .bar .pri{flex:0 1 340px}
|.desk .praw:has(>.veil:not([hidden])) .obr{max-width:150px}
|.desk .app{padding-bottom:110px!important;min-width:0;width:100%;margin:0}
|.desk .bok>*{flex:none}
|.desk .uk.szer:not(.sama)>.bok,|.desk .uk:not(.sama)>.praw{display:flex;flex-direction:column;gap:12px;position:sticky;top:var(--gora);height:calc(100vh - var(--gora) - 70px);overflow:auto;padding:14px 16px}
|.desk .uk.szer>.bok{border-right:1px solid var(--soft)}
|.desk .bok .row[aria-current=true]{background:var(--c);color:var(--cf)}
|.desk .bok .row[aria-current=true] .s{color:inherit}
|.desk .praw>*{flex:none}
|.desk .obr{max-width:290px;align-self:center}
|.desk .praw .veil{position:static;display:block;background:none}
|.desk .praw .sh{max-width:none;max-height:none;overflow:visible;border-radius:14px;border:2px solid var(--cl)}
|.desk .praw .sh .hd{position:static}
|.desk .praw .sh:focus-visible{outline:none}
| .pasm{display:flex;align-items:center;gap:12px;padding:6px max(16px,env(safe-area-inset-right,0px)) 6px max(16px,env(safe-area-inset-left,0px));background:var(--card);color:var(--fg);border-bottom:1px solid var(--soft)}
| .pasm .kpod{flex:none;width:52px;min-height:73px;padding:0;border:0;border-radius:4px;background:var(--soft);overflow:hidden}
| .pasm .kpod>div{width:100%;pointer-events:none}
| .moc{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px;font-weight:600;font-size:15px}
| .moc div{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
| .moc .tak{color:var(--okf)}
| .moc .nie{color:var(--badf)}
| .moc i{display:block;height:8px;border-radius:4px;background:var(--soft);overflow:hidden}
| .moc i b{display:block;height:100%;background:#1b7139}
| .moc i.nie b{background:#b3203c}
| .kduz{width:min(100%,330px);align-self:center;border-radius:4%;overflow:hidden}
|.desk .praw .pasm{flex-direction:column;align-items:stretch;padding:0;background:none;border:0}
|.desk .praw .pasm .kpod{width:100%;max-width:290px;align-self:center;border-radius:12px}
|.desk .praw:has(>.veil:not([hidden])) .kpod{max-width:170px}
`;

/* ===== widok ===== */
let inst = null;
export async function mount(root, env) { if (!inst) inst = view(root, env); await inst.ready; inst.nav(); return inst; }
export function hide() { if (inst) inst.close(); }
/* samo układanie jednego opisu (kreator kart): bez listy, zapisu i adresu strony; wynik oddaje env.solo.koniec */
export function solo(root, env) { const s = view(root, env); s.ready.then(() => s.start()); return s; }

function view(root, env) {
  const SO = env.solo || null, mojaKlasa = SO ? "ed5s-on" : "ed5-on", mojeId = SO ? "ed5s" : "ed5", widac = () => document.body.classList.contains(mojaKlasa) && (SO || !document.body.classList.contains("ed5s-on"));
  if (!document.getElementById("ed5css")) { const s = document.createElement("style"); s.id = "ed5css"; s.textContent = (CSS + CSS_K).replace(/\.([a-z])/g, ".e5-$1").replace(/^\|/gm, ":is(#ed5,#ed5s)").replace(/,\|/g, ",:is(#ed5,#ed5s)") + "body.ed5-on>*:not(#ed5):not(#pgKodDlg):not(#opDlg){display:none!important}body:not(.ed5-on)>#ed5{display:none}body.ed5s-on.ed5s-on>*:not(#ed5s):not(#ed5s){display:none!important}body.ed5s-on.ed5s-on.ed5s-on>#ed5s{display:block!important}"; document.head.append(s); }
  root.id = mojeId; root.setAttribute("data-no-i18n", "");
  let wymusPl = false; const jest_en = () => !wymusPl && (typeof window.I18N_IS_EN === "function" ? window.I18N_IS_EN() : true), spr = (f, s) => { const x = !jest_en() || window.ED5_SPR ? f(s) : s; return jest_en() ? s : x; }, /* ED5_SPR: testy sprawdzają tłumaczenia także po angielsku */ tl = s => (typeof s !== "string" ? s : spr(pl, s)), raw = s => document.createTextNode(s == null ? "" : String(s));
  const h = (t, p, ...ch) => { const e = document.createElement(t); for (const [k, v] of Object.entries(p || {})) { if (k === "on") e.onclick = v; else if (k === "cls") e.className = (v || "").split(" ").filter(Boolean).map(x => "e5-" + x).join(" "); else if (v === true) e.setAttribute(k, ""); else if (v !== false && v != null) e.setAttribute(k, k === "aria-label" || k === "placeholder" ? tl(v) : v); } for (const c of ch.flat()) if (c != null && c !== false) e.append(tl(c)); return e; };
  const btn = (p, ...c) => h("button", { type: "button", ...p }, ...c);
  const uk = h("div", { cls: "uk" }), bok = h("aside", { cls: "bok" }), praw = h("aside", { cls: "praw" }), obr = h("div", { cls: "obr", role: "img" }), back = btn({ cls: "ib back", "aria-label": "Back" }, "←"), h1 = h("h1"), sub = h("p"), app = h("main", { cls: "w app" }), barw = h("div", { cls: "w" }), barEl = h("div", { cls: "bar", hidden: true }, barw), sh = h("section", { cls: "sh", role: "dialog", "aria-modal": "true", "aria-labelledby": "ed5t", tabindex: "-1" }), veil = h("div", { cls: "veil", hidden: true }, sh), hdr = h("header", { cls: "hdr" }, h("div", { cls: "w" }, back, h("div", { cls: "t" }, h1, sub)));
  back.style.fontSize = "24px"; uk.append(bok, app, praw); root.replaceChildren(hdr, uk, barEl, veil);
  /* od 960 px panel stoi z prawej pod obrazkiem karty, od 1240 px z lewej jest też lista */
  const deskQ = matchMedia("(min-width:960px)"), szerM = matchMedia("(min-width:1240px)"), szerQ = { get matches() { return szerM.matches && !SO; } }, desk = () => deskQ.matches;
  let widok = SO ? "klocki" : "zdania"; try { if (localStorage.getItem(WIDOK) === "klocki") widok = "klocki"; } catch (e) {}
  /* kreator: podgląd karty i siła, zawsze na widoku (telefon: pasek pod nagłówkiem, komputer: prawa kolumna) */
  const POD = SO && SO.podglad, kHost = h("div"), mocEl = h("div", { cls: "moc", role: "status" }), pas = POD && h("div", { cls: "pasm" }, btn({ cls: "kpod", "data-ref": "podglad", "aria-label": "Card preview", on: () => { if (!desk()) sheet("Card preview", () => { const e = h("div", { cls: "kduz" }); POD.rysuj(e, cur(SO.c)); return [e, done()]; }); } }, kHost), mocEl);
  function odswiezPas(v) {
    POD.rysuj(kHost, v); const m = POD.moc(v), za = m.punkty > m.budzet, l = x => { const s = String(Math.round(x * 10) / 10); return jest_en() ? s : s.replace(".", ","); };
    mocEl.replaceChildren(h("div", {}, h("span", {}, raw(jest_en() ? `Power ${l(m.punkty)} of ${m.budzet}` : `Siła ${l(m.punkty)} z ${m.budzet}`)), h("span", { cls: za ? "nie" : "tak" }, raw(za ? (jest_en() ? "Over by " : "Mocna o ") + l(m.punkty - m.budzet) : (jest_en() ? "Left: " : "Zostało ") + l(m.budzet - m.punkty)))), h("i", { cls: za ? "nie" : "", "aria-hidden": "true" }, h("b", { style: `width:${Math.min(100, m.punkty / m.budzet * 100)}%` })));
  }
  function uklad() { root.classList.toggle("e5-desk", desk()); uk.classList.toggle("e5-szer", szerQ.matches); if (desk()) { if (veil.parentNode !== praw) praw.replaceChildren(...(POD ? [pas] : [obr]), veil); } else { if (veil.parentNode !== root) root.append(veil); if (POD && pas.parentNode !== hdr) hdr.append(pas); } }
  uklad(); for (const q of [deskQ, szerM]) q.addEventListener("change", () => { uklad(); if (widac() && DATA.length) { close(); draw(); } });
  function obrazek(c) { const x = c && env.cards().find(z => z.k === c.k), p = x && (x.prints || [])[0]; obr.hidden = !p; if (p && obr.dataset.k !== c.k) { obr.dataset.k = c.k; obr.style.cssText = typeof bg === "function" ? bg(p, "l") : ""; } if (c) obr.setAttribute("aria-label", c.n); return obr; }
  const $r = ref => root.querySelector(`[data-ref="${ref}"]`);
  /* ---- stan ---- */
  let DATA = [], BY = new Map(), ED = {}, H = {}, tab = "fix", q = "", shown = 40, openRow = -1, msg = "", last = "", ly = 0, ret = null, refresh = null, warn = "", eng = null, engErr = false, cmpRes = null, busy = false;
  /* propozycje (env.prop): lista, głosy, decyzje; wszystko przez serwer, bo tylko on wie, kto głosuje i kto jest administratorem */
  const PR = env.prop || null; let pst = null, prL = null, prO = "nowa", prP = null, prErr = "";
  const st0 = new Map();
  const theme = () => { const d = document.documentElement.dataset, dark = d.theme ? d.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches; root.classList.toggle("e5-dark", dark); root.classList.toggle("e5-gb", d.skin === "gb"); };
  theme(); new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-skin"] });
  try { matchMedia("(prefers-color-scheme:dark)").addEventListener("change", theme); } catch (e) {}
  const ready = SO ? (async () => { await null; DATA = [SO.c]; BY = new Map([[SO.c.id, SO.c]]); st0.set(SO.c.id, "none"); ED[SO.c.id] = cl(SO.v); await engP(); })() : (async () => {
    h1.textContent = tl("Cards"); app.replaceChildren(h("p", { cls: "empty" }, "Loading cards…"));
    try { DATA = buildItems(PR ? env.cards().filter(c => !c.fan) : env.cards(), await env.flows()); } catch (e) { warn = "The cards didn't load. Check your connection and reload the page."; }
    BY = new Map(DATA.map(c => [c.id, c])); for (const c of DATA) st0.set(c.id, c.v ? check(c, c.v).state : "none");
    try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); for (const k of Object.keys(o)) if (BY.has(k) && o[k] && Array.isArray(o[k].effects)) ED[k] = o[k]; } catch (e) {}
  })();
  let S5 = null; const engP = () => S5 || (S5 = import("./edytor5-silnik.js").then(async m => { eng = { ...(await m.engine(env.cards())), saveDraft: m.saveDraft }; }).catch(e => { console.error(e); engErr = true; S5 = null; }).then(() => { if (at() && (at().c || at().pr)) draw(); }));
  /* wszystkie szkice tej karty (karta z dwoma atakami ma dwa opisy) */
  const isDraft = c => !!(c.flow && c.flow.approved !== true), stale = c => !!(c.flow && (c.flow.effects[c.ix] || {}).v2stale), stateOf = c => ED[c.id] ? check(c, ED[c.id]).state : st0.get(c.id), toCheck = c => ["differs", "form"].includes(stateOf(c));
  const allOf = c => { const L = DATA.filter(x => x.k === c.k && (x === c || ED[x.id] || stale(x))).map(x => [x, cur(x)]); return L.sort((a, b) => (a[0] === c ? -1 : b[0] === c ? 1 : 0)); };
  const orig = c => c.v || emptyV2(c), cur = c => ED[c.id] || orig(c), ctx = c => ({ d: c.d, kind: c.kd }), check = (c, v) => compare(v, c.src, ctx(c)), text = (c, v) => sentences(v, ctx(c)).steps.map(plain).join(" ");
  const good = s => s === "same" || s === "wording";
  function keep() { if (SO) return; try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); for (const k of Object.keys(o)) if (BY.has(k)) delete o[k]; localStorage.setItem(KEY, JSON.stringify({ ...o, ...ED })); warn = ""; } catch (e) { warn = "This browser can't store the draft. It's lost when you close the page."; } }
  function put(c, v) { if (same(v, cur(c))) return; (H[c.id] = H[c.id] || []).push(ED[c.id] ? cl(ED[c.id]) : null); if (!SO && same(v, orig(c))) delete ED[c.id]; else ED[c.id] = v; keep(); }
  function change(c, f) { const v = cl(cur(c)); f(v); put(c, v); draw(); }
  /* ---- panel od dołu ---- */
  function sheet(title, build) {
    if (veil.hidden) ret = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.ref || null : null;
    refresh = () => { const y = sh.scrollTop, a = document.activeElement, f = a && sh.contains(a) ? a.dataset.f : null; sh.replaceChildren(h("div", { cls: "hd" }, h("h3", { id: "ed5t" }, title), btn({ cls: "ib", "aria-label": "Close", on: close }, "✕")), ...build().flat().filter(Boolean)); sh.scrollTop = y; if (f) { const e = sh.querySelector(`[data-f="${f}"]`); if (e && !e.disabled) e.focus(); else sh.focus({ preventScroll: true }); } };
    veil.hidden = false; refresh(); sh.scrollTop = 0; sh.focus({ preventScroll: true }); reveal();
  }
  function reveal() {
    root.querySelectorAll(".e5-act").forEach(e => e.classList.remove("e5-act")); if (veil.hidden) return; const e = ret && $r(ret); app.style.paddingBottom = sh.offsetHeight + 40 + "px"; if (!e) return; e.classList.add("e5-act");
    const b = e.getBoundingClientRect(), top = desk() ? innerHeight - 90 : sh.getBoundingClientRect().top - 14, hd = hdr.getBoundingClientRect().bottom + 8; if (b.bottom > top) scrollBy(0, Math.min(b.bottom - top, b.top - hd)); else if (b.top < hd) scrollBy(0, b.top - hd);
  }
  function close() { if (veil.hidden) return; veil.hidden = true; refresh = null; app.style.paddingBottom = ""; reveal(); const e = ret && $r(ret); if (e) e.focus({ preventScroll: true }); }
  veil.onclick = e => { if (e.target === veil) close(); };
  document.addEventListener("keydown", e => { if (veil.hidden || !widac()) return; if (e.key === "Escape") close(); if (e.key === "Tab" && !desk()) { const L = [...sh.querySelectorAll("button:not(:disabled)")], a = L[0], b = L[L.length - 1], x = document.activeElement; if (e.shiftKey && (x === a || x === sh)) { e.preventDefault(); b.focus(); } else if (!e.shiftKey && x === b) { e.preventDefault(); a.focus(); } } });
  const live = (c, f) => { change(c, f); if (refresh) refresh(); reveal(); }, pick = (c, f) => { change(c, f); close(); };
  const op = (label, on, go, hint, tag) => btn({ cls: "op", "aria-pressed": String(!!on), "data-f": "x" + (label.data || label), on: go }, h("span", {}, label, hint && h("small", {}, hint)), tag && h("i", {}, tag));
  const ops = (...x) => h("div", { cls: "ops" }, ...x);
  const stepper = (val, min, max, by, set, lab) => h("div", { cls: "step" }, btn({ "data-f": "m" + lab, "aria-label": "Less: " + lab, disabled: val <= min, on: () => set(Math.max(min, val - by)) }, "−"), h("output", { "aria-live": "polite" }, String(val)), btn({ "data-f": "p" + lab, "aria-label": "More: " + lab, disabled: val >= max, on: () => set(Math.min(max, val + by)) }, "+"));
  const done = () => btn({ cls: "bt pri", on: close }, "Done");
  function fields(o) { const r = []; for (const [k, v] of Object.entries(o || {})) { if (["i", "after", "sentence"].includes(k)) continue; r.push(h("dt", {}, words(k)), h("dd", { lang: "en" }, raw(k === "if_succeeded" ? String(v + 1) : typeof v === "object" && v ? Object.values(v).map(x => typeof x === "object" ? JSON.stringify(x) : words(x)).join(", ") : v === true ? "Yes" : v === false ? "No" : k === "notes" || typeof v === "number" ? String(v) : words(v)))); } return r; }
  const locked = o => [h("p", {}, "This part has no editor yet. It stays unchanged when you save."), h("dl", { cls: "form" }, ...fields(o)), done()];
  /* najpierw temat, potem krótkie etykiety */
  function topics(R, eq, has, tr, choose) {
    const at = R.findIndex(([, L]) => L.some(([x]) => eq(x))), custom = has && at < 0; if (tr.t == null) tr.t = custom ? -1 : Math.max(0, at); if (tr.t >= R.length) tr.t = 0;
    return [custom && h("p", {}, "The current choice has no short label. Pick another one to replace it."), h("div", { cls: "seg", role: "group", "aria-label": "Based on" }, ...R.map(([t], i) => btn({ "data-f": "t" + i, "aria-pressed": String(tr.t === i), on: () => { tr.t = i; refresh(); reveal(); } }, t))),
      tr.t >= 0 && h("div", { cls: "pk", role: "group", "aria-label": R[tr.t][0] }, ...R[tr.t][1].map(([x, t], i) => btn({ "data-f": "o" + i, "aria-pressed": String(!!eq(x)), on: () => { if (!eq(x)) choose(x); } }, t)))];
  }
  /* ---- panele ---- */
  function condSheet(c, get, set, ref, title) {
    const tr = {}; if (ref) ret = ref; sheet(title || "Condition", () => {
      const v = cur(c), g = get(v), num = x => x && x.predicate === "cmp" && typeof x.value === "number" && x.var !== "heads" && x.value > 0, eq = x => g && (same(x, g) || num(x) && num(g) && same({ ...x, value: 0 }, { ...g, value: 0 }));
      return [...topics(CONDS(v), eq, g, tr, x => live(c, w => set(w, cl(x)))), num(g) && h("p", { cls: "cap" }, ql(g.op, g.value) + " " + ({ prize_count: "Prize cards", hand_size: "cards in hand", bench_count: "Benched Pokémon", extra_energy: "extra Energy", energy_count: "Energy", damage_counters: "damage counters" }[g.var] || "")),
        num(g) && stepper(g.value, 1, g.var === "prize_count" ? 6 : g.var === "bench_count" ? 5 : 20, 1, n => live(c, w => { const y = cl(get(w)); y.value = n; set(w, y); }), "number"), h("div", { cls: "two" }, g && btn({ cls: "bt", on: () => pick(c, w => set(w, null)) }, "Remove"), done())];
    }); ret = ref; reveal();
  }
  const topCond = c => condSheet(c, w => w.condition, (w, g) => { w.condition = g; }, "cond"), stepCond = (c, i) => condSheet(c, w => w.effects[i].condition, (w, g) => setGroup(w, i, "condition", g), `s${i}.cond`);
  function flipSheet(c) {
    sheet("Coin flip", () => {
      const v = cur(c), n = v.flip && v.flip.n; if (!v.flip) return []; const int = Number.isInteger(n);
      return [int ? stepper(n, 1, 10, 1, k => live(c, w => { const o = w.flip.n; w.flip.n = k; for (const g of [w.condition, ...w.effects.map(x => x.condition)]) if (g && g.var === "heads" && g.op === "==" && g.value === o) g.value = k; }), "coins") : h("p", {}, n === "until_tails" ? "You keep flipping until tails." : "The number of coins depends on the game."),
        ops(op("Fixed number of coins", int, () => live(c, w => { if (!Number.isInteger(w.flip.n)) w.flip.n = 1; })), op("Until you get tails", n === "until_tails", () => live(c, w => { w.flip.n = "until_tails"; if (hasHeads(w.condition)) w.condition = null; for (const x of w.effects) if (hasHeads(x.condition)) delete x.condition; }))), h("div", { cls: "two" }, btn({ cls: "bt", on: () => pick(c, w => { w.flip = null; dropHeads(w); }) }, "Remove"), done())];
    });
  }
  function scaleSheet(c, i) { const tr = {}, rf = `s${i}.scale`; sheet("For each", () => { const v = cur(c), x = v.effects[i]; return [...topics(SCALES(v), y => x.scale && same(y, x.scale), x.scale, tr, y => live(c, w => { w.effects[i].scale = cl(y); })), h("div", { cls: "two" }, x.scale && btn({ cls: "bt", on: () => pick(c, w => { const y = w.effects[i]; delete y.scale; if (y.op === "x") delete y.op; }) }, "Remove"), done())]; }); ret = rf; reveal(); }
  const WINS = [["own_next_turn", "During your next turn"], ["opp_next_turn", "During your opponent's next turn"], ["until_end_of_turn", "During this turn"]];
  function winSheet(c, i) { sheet("When", () => { const v = cur(c), x = v.effects[i], w0 = (x.when || v.when || {}).window; return [ops(...WINS.map(([k, t]) => op(t, k === w0, () => pick(c, w => { const y = w.effects[i]; if (y.when || !(w.when && w.when.window)) setGroup(w, i, "when", LAST(k)); else w.when.window = k; }))))]; }); }
  const may = (c, x, set) => op("Optional (“you may”)", !!x.may, () => set(y => { if (y.may) delete y.may; else y.may = true; }));
  /* liczba i rodzaj kart: szukanie w talii, stos odrzuconych, wtasowanie */
  function cardsPart(c, i, x, tr) {
    const any = x.n === undefined; return [typeof x.n === "number" ? stepper(x.n, 1, 10, 1, n => live(c, w => setCount(w, i, n)), "cards") : h("p", {}, any ? "Any number of cards." : "The amount depends on the game."),
      ops(op("Up to this many", !any && !!x.up_to, () => live(c, w => { if (any) { delete w.effects[i].notes; setCount(w, i, 1, true); } else setCount(w, i, null, !x.up_to); }), "You can take fewer cards")), h("p", { cls: "cap" }, "Which cards"), ...topics(FILTERS, y => (x.filter || "") === y, x.filter, tr, y => live(c, w => { const z = w.effects[i]; if (y) z.filter = y; else delete z.filter; }))];
  }
  const TITLE = { damage: "Damage", heal: "Healing", reduce_damage: "Less damage", draw: "Draw", status: "Special Condition", lock: "Can't do", discard: "Discard", attack_fails: "Attack does nothing", search_deck: "Search your deck", move_cards: "From your discard pile", shuffle_into_deck: "Shuffle into deck", draw_until: "Draw until", switch: "Switch", gust: "Switch opponent's Pokémon", counters: "Damage counters", look_top: "Look at cards", prevent_damage: "Prevent damage" };
  /* pola klocków zdolności ciągłej */
  function stalaSheet(c, i) {
    const a0 = cur(c).effects[i].action; sheet({ p_dmg: "More damage", p_tarcza: "Take less damage", p_hp: "More HP", p_leczy: "Heal between turns", p_wycof: "No Retreat Cost", p_kolce: "Counters on the attacker", p_stan: "Special Condition for the attacker", p_lawka: "Bench shield", p_zakaz: "Opponent can't play cards" }[a0], () => {
      const x = cur(c).effects[i], set = f => live(c, w => f(w.effects[i])), kr = a0 === "p_kolce" ? 1 : 10, mx = { p_kolce: 10, p_hp: 150 }[a0] || 100;
      return [typeof x.n === "number" && stepper(x.n, kr, mx, kr, n => set(y => { y.n = n; }), "amount"), x.kogo && ops(op("Only this Pokémon", x.kogo === "self", () => set(y => { y.kogo = "self"; })), op("All your Pokémon", x.kogo === "team", () => set(y => { y.kogo = "team"; }))),
        x.stan && ops(...Object.entries(ST).map(([k, t]) => op(k, x.stan === k, () => set(y => { y.stan = k; }), t))), x.co && ops(...[["play_item", "Item cards"], ["play_item_tool", "Items and Tools"], ["play_stadium", "Stadiums"]].map(([k, t]) => op(t, x.co === k, () => set(y => { y.co = k; })))), a0 === "p_lawka" && h("p", {}, "Nothing to set here. You can add a condition."), done()]; });
  }
  function actSheet(c, i) {
    if (cur(c).effects[i].action.startsWith("p_")) return stalaSheet(c, i);
    const a = cur(c).effects[i].action, PER10 = { damage: 1, heal: 1, reduce_damage: 1 }, tr = {}, te = {};
    sheet(TITLE[a] || words(a), () => {
      const v = cur(c), x = v.effects[i], o = c.v && c.v.effects[i], set = f => live(c, w => f(w.effects[i])), go = f => pick(c, w => f(w.effects[i]));
      const num = typeof x.n === "number" && stepper(x.n, PER10[a] ? 10 : 1, PER10[a] ? 400 : a === "draw_until" ? 10 : 20, PER10[a] ? 10 : 1, n => live(c, w => setCount(w, i, n)), "amount");
      const sc = (a === "damage" || a === "draw" && x.target === "own_player") && btn({ cls: "bt", on: () => scaleSheet(c, i) }, x.scale ? "Change “for each”" : "Add “for each”");
      switch (a) {
        case "status": return [ops(...Object.entries(ST).map(([k, t]) => op(k, k === x.cond, () => go(y => { y.cond = k; }), t, o && o.action === "status" && good(st0.get(c.id)) && o.cond === k && "On card")))];
        case "damage": return [num || h("p", {}, "The amount depends on the game."), x.target === "opp_active" && !(x.ignore || []).length && ops(op("More damage", "+" === x.op, () => set(y => { y.op = "+"; }), "Added to the attack's damage"), op("Total damage", "+" !== x.op, () => set(y => { if (y.scale) y.op = "x"; else delete y.op; }), "Replaces the attack's damage")), (x.target === "this_pokemon" || x.op === "+" || x.may) && ops(may(c, x, set)), sc, done()];
        case "lock": return [ops(...[["attack", "Attack", x.target !== "opp_player"], ["retreat", "Retreat", x.target !== "opp_player"], ["play_item", "Play Item cards", x.target === "opp_player"]].filter(r => r[2]).map(([k, t]) => op(t, k === x.what, () => go(y => { y.what = k; delete y.name; }))), ...(x.target === "this_pokemon" ? c.ats.map(n => op(raw(tl("Use ") + n), x.what === "specific_attack" && x.name === n, () => go(y => { y.what = "specific_attack"; y.name = n; }))) : []))];
        case "draw": return [num || h("p", {}, "The amount depends on the game."), !x.scale && !Number.isInteger(x.replaces) && !(x.condition && v.effects.slice(0, i).some(y => y.action === "draw")) && ops(op("You draw", x.target === "own_player", () => set(y => { y.target = "own_player"; })), op("Your opponent draws", x.target === "opp_player", () => set(y => { y.target = "opp_player"; delete y.may; }))), x.target === "own_player" && ops(may(c, x, set)), sc, done()];
        case "draw_until": return [num, ops(may(c, x, set)), done()];
        case "switch": return [h("p", {}, "You choose the new Active Pokémon from your Bench."), ops(may(c, x, set)), done()];
        case "gust": return [h("p", {}, "You choose one of your opponent's Benched Pokémon. Nothing else to set here."), done()];
        case "counters": case "look_top": return [num, done()];
        case "attack_fails": return [h("p", {}, "Nothing to set here. Change the condition to decide when the attack fails."), done()];
        case "search_deck": return [...cardsPart(c, i, x, tr), ops(op("Reveal the cards", revealOf(v, i) >= 0, () => live(c, w => toggleReveal(w, i)), "Show them to your opponent"), may(c, x, set)), done()];
        case "move_cards": return [...cardsPart(c, i, x, tr), done()];
        case "shuffle_into_deck": {
          const KS = [["Your hand", { target: "own_player", what: "hand" }], ["This Pokémon and its cards", { target: "this_pokemon" }], ["All its Energy", { target: "this_pokemon", from: "attached", what: "attached", filter: "all_energy" }], ["Cards from your discard pile", { target: "own_player", from: "discard", what: "discard", n: 1 }]].filter(([, y]) => y.target !== "this_pokemon" || c.kd === "attack" || c.kd === "ability");
          const on = y => x.target === y.target && (x.from || "") === (y.from || "") && (x.what || "") === (y.what || "");
          return [ops(...KS.map(([t, y]) => op(t, on(y), () => { if (!on(y)) set(z => { for (const k of ["from", "what", "filter", "n", "up_to", "notes", "scale"]) delete z[k]; Object.assign(z, y); }); }))), x.from === "discard" && cardsPart(c, i, x, tr), ops(may(c, x, set)), done()];
        }
        case "prevent_damage": {
          const y = v.effects[i + 1], eff = !!(y && y.action === "prevent_effects"), g = v.condition, by = g && g.subject === "attacker" ? g.predicate : "", ab = !!(x.source || {}).has_ability, only = v.effects.every(z => z.action === "prevent_damage"), from = k => () => live(c, w => { const s = w.effects[i].source = { ...w.effects[i].source }; delete w.effects[i].notes; if (k === "ability") s.has_ability = true; else delete s.has_ability; if (w.condition && w.condition.subject === "attacker") w.condition = null; if (k === "is_basic" || k === "is_evolution") w.condition = { subject: "attacker", predicate: k }; });
          return [ops(op("Damage only", !eff, () => eff && live(c, w => toggleEffects(w, i))), op("Damage and effects of attacks", eff, () => { if (!eff) live(c, w => { const s = w.effects[i].source; if (s) delete s.has_ability; delete w.effects[i].notes; if (w.condition && w.condition.subject === "attacker") w.condition = null; toggleEffects(w, i); }); })), !eff && h("p", { cls: "cap" }, "Attacks from"), !eff && ops(op("Any Pokémon", !by && !ab, from("")), op("Pokémon with an Ability", ab, from("ability")), only && (!g || by) && op("Basic Pokémon", by === "is_basic", from("is_basic")), only && (!g || by) && op("Evolution Pokémon", by === "is_evolution", from("is_evolution"))), done()];
        }
        case "discard": {
          const poke = !["own_player", "opp_player", "both_players"].includes(x.target), ho = [["energy", "Energy", c.kd !== "stadium"], ["all_energy", "All Energy", c.kd !== "stadium"], ["card_from_hand", "Cards from your hand", true], ["hand", "Your whole hand", true], ["top_of_deck", "Top cards of a deck", true], ["stadium", "A Stadium in play", true]], en = ["energy", "all_energy"].includes(x.what), cost = i === 0 && isCost(v);
          return [num, !cost && ops(...ho.filter(r => r[2]).map(([k, t]) => op(t, k === x.what, () => set(y => { if (y.what === k) return; const pk = ["energy", "all_energy"].includes(k); y.what = k; if (["all_energy", "hand", "stadium"].includes(k)) delete y.n; else if (typeof y.n !== "number") y.n = 1; if (!pk) delete y.filter; delete y.notes; if (pk) { if (!["this_pokemon", "opp_active", "own_active"].includes(y.target)) y.target = c.kd === "trainer" ? "own_active" : "this_pokemon"; } else y.target = "own_player"; })))),
            en && poke && topics([["Energy", [["", "Any type"]]], ["Type", EN.map(([k, t]) => [`{${k}} Energy`, t])]], y => (x.filter || "") === y, x.filter, te, y => set(z => { if (y) z.filter = y; else delete z.filter; })), !cost && ops(may(c, x, set)), done()].flat();
        }
        case "heal": case "reduce_damage": return [num || h("p", {}, "The amount depends on the game."), done()];
        default: return locked(x);
      }
    });
  }
  function tgtSheet(c, i) {
    const x0 = cur(c).effects[i], a = x0.action, self = c.kd === "trainer" || c.kd === "stadium" ? "own_active" : "this_pokemon", choose = (t, L) => sheet(t, () => { const x = cur(c).effects[i]; return [ops(...L.map(([s, on, f]) => op(s, on(x), () => pick(c, w => f(w.effects[i]))))), done()]; });
    if (a === "search_deck" && ["hand", "bench"].includes(x0.to)) return choose("Where the cards go", [["Your hand", x => x.to === "hand", y => { y.to = "hand"; }], ["Your Bench", x => x.to === "bench", y => { y.to = "bench"; }]]);
    if (a === "discard" && x0.what === "top_of_deck") return choose("Whose deck", [["Your deck", x => x.target === "own_player", y => { y.target = "own_player"; }], ["Your opponent's deck", x => x.target === "opp_player", y => { y.target = "opp_player"; }]]);
    if (a === "draw") return actSheet(c, i);
    if (a === "discard" && x0.what === "card_from_hand") return choose("Who discards", [["You", x => x.target === "own_player", y => { y.target = "own_player"; }], ["Your opponent", x => x.target === "opp_player", y => { y.target = "opp_player"; }], ["Each player", x => x.target === "both_players", y => { y.target = "both_players"; }]]);
    const ok = { damage: ["any", "ob", "oa", "ya"], status: ["oa", "ya"], heal: ["ya", "all"], lock: x0.what === "play_item" ? ["op"] : ["oa", "ya"], discard: ["oa", "ya"], reduce_damage: ["ya"], prevent_damage: ["ya"], counters: ["oa", "eo", "ya"] }[a];
    if (!ok) return sheet("Details", () => locked(cur(c).effects[i]));
    sheet("Target", () => {
      const x = cur(c).effects[i], z = x.target === "chosen" ? "any" : x.target === "opp_bench" ? "ob" : ["opp_active", "defender"].includes(x.target) ? "oa" : ["this_pokemon", "own_active"].includes(x.target) ? "ya" : x.target === "all_pokemon" ? x.players === "opp" ? "eo" : "all" : x.target === "opp_player" ? "op" : "", each = z === "ob" && !x.scope && !x.count;
      const to = k => () => { if (k !== z) live(c, w => { const y = w.effects[i], cnt = y.count || 1; for (const f of ["scope", "owner", "count", "players", "notes"]) delete y[f]; if (k !== "oa") { delete y.op; delete y.ignore; } if (k === "any") Object.assign(y, { target: "chosen", owner: "opp", count: cnt }); else if (k === "ob") Object.assign(y, { target: "opp_bench", scope: "chosen", count: cnt }, a === "damage" && { ignore: ["weakness", "resistance"] }); else if (k === "oa") y.target = a === "lock" ? "defender" : "opp_active"; else if (k === "ya") y.target = self; else if (k === "all" || k === "eo") Object.assign(y, { target: "all_pokemon", players: k === "eo" ? "opp" : "own" }); }); };
      const b = (k, t, cls) => btn({ cls, "data-f": k, disabled: !ok.includes(k), "aria-pressed": String(z === k), on: to(k) }, t), why = { status: "Special Conditions only affect Active Pokémon.", heal: "Healing works on your own Pokémon.", reduce_damage: "This effect protects this Pokémon only.", prevent_damage: "This effect protects this Pokémon only.", lock: "This effect works on Active Pokémon." }[a];
      return [h("div", { cls: "mat" }, ok.includes("any") && b("any", "Any of opponent's Pokémon", "be"), ok.includes("eo") && b("eo", "Each of opponent's Pokémon", "be"), ok.includes("op") && b("op", "Opponent (player)", "be"), b("ob", "Opponent's Bench", "be"), b("oa", "Opponent's Active"), b("ya", self === "own_active" ? "Your Active" : "This Pokémon"), btn({ cls: "be", disabled: true }, "Your Bench"), ok.includes("all") && b("all", "Each of your Pokémon", "be")),
        z === "ob" && ops(op("Choose how many", !each, () => each && live(c, w => Object.assign(w.effects[i], { scope: "chosen", count: 1 }))), op("Each Benched Pokémon", each, () => live(c, w => { delete w.effects[i].scope; delete w.effects[i].count; }))),
        (z === "any" || z === "ob" && !each) && stepper(x.count || 1, 1, z === "ob" ? 5 : 6, 1, n => live(c, w => { w.effects[i].count = n; if (z === "ob") w.effects[i].scope = "chosen"; }), "Pokémon"), why && h("p", {}, why), done()];
    });
  }
  function addSheet(c) {
    const tr = {}; sheet("Add step", () => topics(TPLS(c.kd), () => false, false, tr, L => { openRow = -1; const i = cur(c).effects.length; pick(c, w => { addSteps(w, L); }); if (L[0][1].n) { actSheet(c, i); ret = `s${i}.d`; reveal(); } else { const e = $r(`s${i}.d`); if (e) { e.scrollIntoView({ block: "center" }); e.focus({ preventScroll: true }); } } }));
  }
  function openRef(c, ref) {
    if (ref === "flip") return flipSheet(c); if (ref === "cond") return topCond(c); if (ref === "req") return condSheet(c, w => w.requires, (w, g) => { w.requires = g; }, "req", "Play condition");
    const m = /^s(\d+)\.(\w+)$/.exec(ref), i = +m[1]; return ({ cond: stepCond, win: winSheet, scale: scaleSheet, c: tgtSheet }[m[2]] || actSheet)(c, i);
  }
  /* ---- edytor ---- */
  function sentence(c, s) {
    const e = h("div", { cls: "sen", lang: "en" }); let tail = "", p = 0; s = s.replace(/ (\(Don't apply[^)]*\)|\(after applying[^)]*\)\.?)$/, (m, a) => { tail = a.replace(/\)\.$/, ")"); return ""; });
    for (const m of s.matchAll(/\[([kdc])@([^:]*):([^\]]*)\]([.,]?)/g)) { e.append(s.slice(p, m.index)); e.append(btn({ cls: "sl " + m[1], "data-ref": m[2], "aria-haspopup": "dialog", on: () => openRef(c, m[2]) }, raw((m[3].startsWith("<") ? "custom condition" : m[3]) + m[4]))); p = m.index + m[0].length; }
    e.append(s.slice(p)); if (tail) e.append(h("span", { cls: "tail" }, raw(tail))); return e;
  }
  /* przyciski wybranego kroku, wspólne dla zdań i klocków */
  function pasek(c, at, i) {
    const v = cur(c), G = rowsOf(v), R = G.length, cost = isCost(v);
    const x = v.effects[i], fixed = cost && at === 0, prev = at > 0 ? G[at - 1][0] : -1, hasIf = Number.isInteger(x.if_succeeded);
        return (h("div", { cls: "tb" }, R > 1 && btn({ "data-ref": "up", "aria-label": "Move step up", disabled: fixed || at <= (cost ? 1 : 0), on: () => { openRow = at - 1; change(c, w => { moveRow(w, at, -1); }); } }, "↑"), R > 1 && btn({ "data-ref": "down", "aria-label": "Move step down", disabled: fixed || at === R - 1, on: () => { openRow = at + 1; change(c, w => { moveRow(w, at, 1); }); } }, "↓"),
      !fixed && !x.condition && btn({ on: () => stepCond(c, i) }, "+ Condition"), at > 0 && !(cost && at === 1) && v.rodzaj !== "stala" && btn({ "data-ref": "ifdo", "aria-pressed": String(hasIf), on: () => change(c, w => { const y = w.effects[i]; if (hasIf) delete y.if_succeeded; else { y.if_succeeded = prev; delete y.after; } }) }, hasIf ? "Remove “If you do”" : "+ “If you do”"), btn({ on: () => { openRow = -1; change(c, w => deleteRow(w, at)); } }, "Delete step")));
  }
  function editor(c) {
    const v = cur(c), k = check(c, v), g = sentences(v, { ...ctx(c), split: 1 }), n = v.effects.length, dirty = !!ED[c.id], cost = isCost(v), R = g.groups.filter(x => x.length).length;
    h1.textContent = c.n; sub.textContent = [c.a && !(SO && SO.trener) && tl(["ability", "passive"].includes(c.kd) ? "Ability: " : "Attack: ") + c.a + (c.d ? ", " + c.d : ""), c.set].filter(Boolean).join(" · ");
    const przel = h("div", { cls: "gl" }, h("h2", {}, "In game"), !(SO && SO.stala) && h("div", { cls: "wid", role: "group", "aria-label": "Editor view" }, ...[["zdania", "Sentences"], ["klocki", "Blocks"]].map(([k, x]) => btn({ "data-ref": "wid" + k, "aria-pressed": String(widok === k), on: () => { if (widok === k) return; widok = k; try { localStorage.setItem(WIDOK, k); } catch (e) {} close(); openRow = -1; draw(); } }, x))));
    const box = h("section", { cls: "box" }, przel); if (widok === "klocki") klockiBox(c, v, g, box); else {
    if (!n) box.append(h("p", {}, c.v ? "No steps yet. Add the first one below." : "This card has no steps yet. Build them below to match the card text."));
    let r = -1; g.steps.forEach((s, p) => {
      const i = g.idx[p], isRow = g.groups[p].length > 0; if (isRow) r++; const at = r, row = h("div", { cls: "st" }); if (R > 1 && isRow) row.append(h("span", { cls: "num" }, String(at + 1)));
      let e; if (g.forms[i]) e = h("div", { cls: "sen" }, h("dl", { cls: "form" }, ...fields(v.effects[i])), h("span", { cls: "tail" }, "This step has no sentence yet. It stays unchanged when you save.")); else e = sentence(c, s);
      if (isRow && openRow === at) {
        e.append(pasek(c, at, i));
      }
      row.append(e); if (isRow) row.append(btn({ cls: "ib dots", "data-ref": "m" + at, "aria-label": "Step options", "aria-expanded": String(openRow === at), on: () => { openRow = openRow === at ? -1 : at; draw(); } }, "⋯")); box.append(row);
    });
    box.append(h("div", { cls: "chips" }, btn({ cls: "chip", "data-ref": "add", on: () => addSheet(c) }, "+ Step"), !v.flip && btn({ cls: "chip", on: () => { change(c, w => { w.flip = { n: 1 }; if (!w.condition && n) w.condition = cmp("own_player", "heads", ">=", 1); }); flipSheet(c); ret = "flip"; reveal(); } }, "+ Coin flip"), !v.condition && n > 0 && btn({ cls: "chip", on: () => topCond(c) }, "+ Condition"), !v.requires && c.kd === "trainer" && n > 0 && btn({ cls: "chip", on: () => openRef(c, "req") }, "+ Play condition")));
    }
    const out = [box];
    if (SO) { if (SO.pominiete.length) out.push(h("div", { cls: "note bad" }, h("span", {}, "Some effects have no block, so they were left out."))); if (n) out.push(h("section", { cls: "box" }, h("h2", {}, "Text on your card"), h("p", { cls: "src", lang: "en" }, raw(SO.tekst ? SO.tekst(v) : k.text)))); }
    else if (good(k.state)) out.push(h("div", { cls: "note ok", role: "status" }, h("span", {}, k.state === "same" ? "Same as the card text" : "Same meaning as the card text")));
    else {
      const p = h("p", { cls: "src", lang: "en" }); if (k.state === "form" && !dirty || !n) p.append(c.src); else for (const [o, w] of diff(k.text, c.src)) if (o !== "-") p.append(o === "+" ? h("mark", {}, raw(w)) : w, " ");
      const was = good(st0.get(c.id)); out.push(h("section", { cls: "box" }, h("h2", {}, "Card text"), p, n > 0 && h("div", { cls: "note bad", role: "status" }, h("span", {}, k.state === "form" ? "Some of this card can't be edited yet" : dirty && was ? "Different from the card text" : "Worded differently from the card"), dirty && was && btn({ on: () => { put(c, cl(orig(c))); draw(); } }, "Match card"))));
    }
    const oc = !(SO && SO.stala) && outcomes(c, v); if (oc) out.push(h("section", { style: "display:flex;flex-direction:column;gap:8px" }, h("h2", {}, "Outcomes"), h("div", { cls: "oc" }, ...oc.R.flatMap(x => [h("div", {}, h("b", {}, x[0])), h("div", {}, raw(spr(plWynik, x[1]))), h("div", { cls: "p" }, x[2])])), oc.note && h("p", {}, oc.note)));
    let why = ""; if (n) {
      if (!eng && !engErr) engP(); const rec = eng && licz(c, v); why = rec && !rec.ok ? String(rec.why || "") : "";
      out.push(h("section", { cls: "box" }, h("h2", {}, "Game check"), h("p", { role: "status" }, engErr ? "The game check didn't load. Reload the page to try again." : !rec ? "Checking…" : rec.ok ? "The game can play this " + (dirty ? "draft." : "card.") : "The game can't play this " + (dirty ? "draft" : "card") + " yet."), !SO && h("div", { cls: "two" }, btn({ cls: "bt", "data-ref": "try", disabled: !(rec && rec.ok), on: () => { if (!eng.tryOut(allOf(c))) { warn = "The board didn't open. Another draft of this card may not work in the game yet."; draw(); } } }, "Try it on the board"))));
    }
    const wasOpen = app.querySelector(".e5-adv"), adv = h("details", { cls: "adv", open: !!(wasOpen && wasOpen.open && last === HASH + "/" + c.id) }, h("summary", {}, "Advanced: card data"), why && h("p", { lang: "pl" }, raw(why)), h("pre", { tabindex: "0" }, raw(JSON.stringify(v, null, 1)))); const kO = app.querySelector(".e5-kobr"); if (!desk() && !SO) out.push(h("details", { cls: "adv kobr", open: !!(kO && kO.open && last === HASH + "/" + c.id) }, h("summary", {}, "Show the card"), obrazek(c))); if (!SO) out.push(adv); if (warn) out.unshift(h("div", { cls: "note bad", role: "alert" }, h("span", {}, warn)));
    if (!dirty && isDraft(c)) out.unshift(h("div", { cls: "note bad" }, h("span", {}, "Saved draft. The game uses its older rules for this card until you approve it.")));
    app.replaceChildren(...out); const uzyj = SO && btn({ cls: "bt pri", "data-ref": "uzyj", disabled: !n || !eng || !licz(c, v).ok, on: () => SO.koniec({ v: cl(cur(c)), epl: KLO.poPolsku(c, cur(c)) }) }, "Use on my card");
    bar(btn({ cls: "bt", disabled: !(H[c.id] || []).length, on: () => { const o = H[c.id].pop(); if (o) ED[c.id] = o; else delete ED[c.id]; keep(); openRow = -1; draw(); } }, "Undo"), uzyj || btn({ cls: "bt pri", disabled: !dirty && !isDraft(c), on: () => { location.hash = HASH + "/" + c.id + "/review"; } }, dirty ? "Review changes" : isDraft(c) ? "Review draft" : "No changes"));
  }
  /* ---- widok klocków ---- */
  const dodaj = (c, kroki, gdzie) => { let i = 0, ok = true; const przed = rowsOf(cur(c)).length; openRow = -1; change(c, w => { const b = addSteps(w, kroki), R = rowsOf(w); if (gdzie) ok = wstaw(w, R.length - 1, gdzie.at, gdzie.p); i = gdzie && ok ? rowsOf(w)[Math.min(gdzie.at, R.length - 1)][0] : b; }); if (refresh && !desk()) close(); if (rowsOf(cur(c)).length > przed && (kroki[0][1].n || kroki[0][1].stan || kroki[0][1].co || kroki[0][1].kogo)) { actSheet(c, i); ret = `s${i}.d`; reveal(); } };
  /* wspólna klamra kilku kroków: warunek zmienia się we wszystkich naraz */
  const warunekWielu = (c, L) => condSheet(c, w => w.effects[L[0]].condition, (w, g) => { for (const i of L) setGroup(w, i, "condition", g); }, `s${L[0]}.cond`);
  const KLO = klocki({ h, btn, tl, raw, en: jest_en, root, kroki: (c, v) => sentences(v, { ...ctx(c), split: 1 }), TPL: kd => TPLS(kd), poPl: f => { wymusPl = true; try { return f(); } finally { wymusPl = false; } }, solo: !!SO, openRef: (c, ref) => { const m = /^s(\d+)\.form$/.exec(ref); if (m) { ret = ref; sheet("Details", () => locked(cur(c).effects[+m[1]])); ret = ref; reveal(); } else openRef(c, ref); },
    wybrany: () => openRow, wybierz: at => { openRow = at; draw(); }, pasek: (at, i) => { const p = pasek(at0().c, at, i); p.prepend(btn({ on: () => { actSheet(at0().c, i); ret = `s${i}.d`; reveal(); } }, "Edit")); return p; }, warunek: warunekWielu, zamknij: () => close(), odswiez: () => { draw(); if (refresh) refresh(); }, karta: () => at0().c,
    moneta: c => { change(c, w => { w.flip = { n: 1 }; if (!w.condition && w.effects.length) w.condition = cmp("own_player", "heads", ">=", 1); }); flipSheet(c); ret = "flip"; reveal(); },
    udalo: (c, nr) => change(c, w => { const R = rowsOf(w), x = w.effects[R[nr][0]]; x.if_succeeded = R[nr - 1][0]; delete x.after; }), dodaj,
    usun: nr => { openRow = -1; change(at0().c, w => deleteRow(w, nr)); }, przenies: (z, nr, p) => { openRow = -1; const c = at0().c, w = cl(cur(c)); if (wstaw(w, z, nr, p)) { put(c, w); msgK = ""; } else msgK = "This block can't go there, because some blocks have their own conditions."; draw(); } });
  let msgK = ""; const at0 = () => at();
  function klockiBox(c, v, g, box) {
    const k = h("div", { cls: "kl" + (desk() ? " zp" : "") }); if (desk()) k.append(KLO.paleta(c, v)); k.append(KLO.plotno(c, v, g)); box.append(k); if (msgK) box.append(h("p", { role: "status" }, msgK)); msgK = "";
    if (!desk()) box.append(h("div", { cls: "chips" }, btn({ cls: "chip", "data-ref": "add", on: () => sheet("Add a block", () => [KLO.paleta(c, cur(c), true)]) }, "+ Block")));
    box.append(h("p", { cls: "tail" }, desk() ? "Drag blocks to arrange them, or click a field to change it." : "Tap a field to change it. Drag a block by its dots to move it."));
  }
  /* ---- propozycje graczy ---- */
  const data = ms => new Date(ms).toLocaleDateString(jest_en() ? "en-GB" : "pl-PL", { day: "numeric", month: "short", year: "numeric" });
  const otwarte = () => !!(pst && pst.wlaczone && pst.propozycje), ktoJa = () => (PR ? PR.konto() : null), stanPR = async () => { try { pst = await PR.stan(); } catch (e) { pst = null; } };
  const blad = r => r.st === 0 ? "No connection. Check your internet and try again." : r.st === 409 && r.d.id ? "Someone already proposed the same change. Vote for it instead." : r.st === 409 ? "This proposal is already closed." : r.st === 429 ? "You've reached today's limit. Try again tomorrow." : r.st === 401 || r.st === 403 ? "You can't do this with your current login. Log in again." : r.st === 404 ? "This proposal no longer exists." : "This didn't work. Try again.";
  function zaloguj(po) { PR.zaloguj(); const t = setInterval(async () => { if (document.getElementById("pgKodDlg")) return; clearInterval(t); await stanPR(); prL = null; prP = null; if (po && ktoJa()) po(); else draw(); }, 300); }
  const zapros = () => h("div", { cls: "box" }, h("p", {}, !pst ? "Proposals couldn't be loaded. Check your internet and reload the page." : !otwarte() ? "Proposals aren't open yet." : "Log in to propose changes and vote."), otwarte() && btn({ cls: "bt", on: () => zaloguj() }, "Log in"));
  const STP = { nowa: "Open", przyjeta: "Accepted", odrzucona: "Rejected", wycofana: "Withdrawn" }, wynik = p => (p.za - p.przeciw > 0 ? "+" : "") + String(p.za - p.przeciw).replace("-", "−");
  async function wczytajPR() { const r = await PR.api("GET", "?status=" + (prO === "nowa" ? "nowa" : "zamkniete")); prErr = r.st === 200 ? "" : blad(r); prL = r.st === 200 ? r.d.propozycje : []; if (tab === "prop" && (!at() || szerQ.matches)) draw(); }
  function listaPR(s) {
    if (!otwarte() || !ktoJa()) return [zapros()]; if (!prL) { wczytajPR(); return [h("p", { cls: "empty" }, "Loading proposals…")]; }
    const L = prL.filter(p => !s || (p.nazwa + " " + p.atak + " " + p.autor + " " + p.po).toLowerCase().includes(s)), sw = (k, t) => btn({ "aria-pressed": String(prO === k), on: () => { prO = k; prL = null; draw(); } }, t);
    return [h("div", { cls: "seg", role: "group", "aria-label": "Status" }, sw("nowa", "Open"), sw("zamkniete", "Decided")), prErr && h("div", { cls: "note bad", role: "alert" }, h("span", {}, prErr)), L.length ? h("div", { cls: "rows" }, ...L.map(p => btn({ cls: "row", on: () => { location.hash = HASH + "/p/" + p.id; } }, h("span", { cls: "sc" }, raw(wynik(p)), h("small", {}, "votes")), h("span", { cls: "x" }, h("b", {}, raw(p.nazwa)), h("span", { cls: "s", lang: "en" }, raw((p.atak ? p.atak + ": " : "") + p.po)), h("span", { cls: "tags" }, h("span", { cls: "tag" + (p.status === "odrzucona" ? " bad" : "") }, p.moja ? "Yours" : raw(tl("By ") + p.autor)), p.status !== "nowa" && h("span", { cls: "tag" + (p.status === "odrzucona" ? " bad" : "") }, STP[p.status])))))) : !prErr && h("p", { cls: "empty" }, s ? "No proposals match this search." : prO === "nowa" ? "No open proposals. Edit a card to make the first one." : "Nothing decided yet.")].filter(Boolean);
  }
  async function akcja(id, co, b) { busy = true; draw(); const r = await PR.api("POST", `/${id}/${co}`, b); busy = false; prL = null; if (r.st === 200) { prP = { id, p: r.d.propozycja, admin: prP && prP.admin }; msg = ""; } else { msg = blad(r); if (r.st === 409) prP = null; } if (at() && at().pr === id) draw(); }
  function propozycja(id) {
    h1.textContent = tl("Proposal"); sub.textContent = ""; bar(); if (!pst) { stanPR().then(() => { if (at() && at().pr === id) draw2(); }); app.replaceChildren(h("p", { cls: "empty" }, "Loading…")); return; }
    if (!otwarte() || !ktoJa()) return void app.replaceChildren(zapros());
    if (!prP || prP.id !== id) { app.replaceChildren(h("p", { cls: "empty" }, "Loading…")); PR.api("GET", "/" + id).then(r => { prP = { id, p: r.st === 200 ? r.d.propozycja : null, admin: !!(r.d && r.d.administrator), err: r.st === 200 ? "" : blad(r) }; if (at() && at().pr === id) draw(); }); return; }
    const p = prP.p; if (!p) return void app.replaceChildren(h("p", { cls: "empty" }, prP.err)); const c = BY.get(p.karta + "/" + p.efekt), nowa = p.status === "nowa"; h1.textContent = p.nazwa; sub.textContent = [p.atak, tl(STP[p.status])].filter(Boolean).join(" · ");
    let k = null; if (c) try { k = check(c, p.v2); } catch (e) { console.warn(e); } const po = k ? k.text : p.po, z = h("p", { cls: "src", lang: "en" }); for (const [o, w] of diff(c ? text(c, orig(c)) : p.przed, po)) z.append(o === "=" ? w : h(o === "-" ? "del" : "ins", {}, raw(w)), " ");
    const out = [h("section", { cls: "box" }, h("h2", {}, "Proposed change"), z, h("p", { cls: "cap", style: "text-align:left" }, raw((p.moja ? tl("Your proposal") : tl("Proposed by ") + p.autor) + ", " + data(p.utworzono))), p.uwaga && h("p", {}, raw("“" + p.uwaga + "”")))];
    if (c) out.push(h("section", { cls: "box" }, h("h2", {}, "Card text"), h("p", { cls: "src", lang: "en" }, raw(c.src)), k && h("div", { cls: "note " + (good(k.state) ? "ok" : "bad") }, h("span", {}, good(k.state) ? "The proposal says the same as the card" : "The proposal differs from the card text")))); if (c && nowa && p.baza !== h32(orig(c))) out.push(h("div", { cls: "note bad" }, h("span", {}, "This card changed after the proposal was made.")));
    let rec = null; if (c && k) { if (!eng && !engErr) engP(); rec = eng && eng.recalc(c, p.v2); out.push(h("section", { cls: "box" }, h("h2", {}, "Game check"), h("p", { role: "status" }, engErr ? "The game check didn't load. Reload the page to try again." : !rec ? "Checking…" : rec.ok ? "The game can play this version." : "The game can't play this version yet."), h("div", { cls: "two" }, btn({ cls: "bt", disabled: !(rec && rec.ok), on: () => { if (!eng.tryOut([[c, p.v2]])) { msg = "The board didn't open."; draw(); } } }, "Try it on the board")))); }
    if (nowa && !p.moja) out.push(h("section", { cls: "box" }, h("h2", {}, "Do you agree with this change?"), h("div", { cls: "vt" }, [[1, "Agree", p.za], [-1, "Disagree", p.przeciw]].map(([g, t, n]) => btn({ cls: "bt", "data-ref": "v" + g, "aria-pressed": String(p.moj_glos === g), disabled: busy, on: () => akcja(id, "glos", { glos: p.moj_glos === g ? 0 : g }) }, `${t} (${n})`))), h("p", { cls: "cap", style: "text-align:left" }, "Votes help decide what to look at first. The administrator makes the decision."))); else out.push(h("section", { cls: "box" }, h("h2", {}, "Votes"), h("p", {}, `${p.za} agree, ${p.przeciw} disagree`)));
    if (p.status === "przyjeta") out.push(h("div", { cls: "note ok" }, h("span", {}, c && c.v && same(c.v, p.v2) ? "Accepted and already in the game" : "Accepted. It goes into the game with the next update."))); if (p.status === "odrzucona") out.push(h("div", { cls: "note bad" }, h("span", {}, raw(tl("Rejected") + (p.powod ? ": " + p.powod : "."))))); if (msg) out.push(h("div", { cls: "note bad", role: "alert" }, h("span", {}, msg))); app.replaceChildren(...out);
    const edytuj = c && nowa && btn({ cls: "bt", on: () => { put(c, cl(p.v2)); location.hash = HASH + "/" + c.id; } }, p.moja ? "Edit" : "Edit a copy");
    if (nowa && prP.admin) bar(btn({ cls: "bt", disabled: busy, on: () => sheet("Reject this proposal?", () => { const t = h("textarea", { cls: "ta", maxlength: 300, "aria-label": "Reason, optional", placeholder: "Reason, optional" }); return [t, h("div", { cls: "two" }, btn({ cls: "bt", on: close }, "Cancel"), btn({ cls: "bt pri", on: () => { const w = t.value; close(); akcja(id, "decyzja", { przyjmij: false, powod: w }); } }, "Reject"))]; }) }, "Reject"), btn({ cls: "bt pri", disabled: busy || !(rec && rec.ok), on: () => sheet("Accept this proposal?", () => [h("p", {}, "The card will work this way for everyone after the next game update."), k && !good(k.state) && h("div", { cls: "note bad" }, h("span", {}, "The proposal differs from the card text.")), h("div", { cls: "two" }, btn({ cls: "bt", on: close }, "Cancel"), btn({ cls: "bt pri", on: () => { close(); akcja(id, "decyzja", { przyjmij: true }); } }, "Accept"))]) }, "Accept"));
    else if (nowa && p.moja) bar(edytuj, btn({ cls: "bt", disabled: busy, on: () => sheet("Withdraw this proposal?", () => [h("p", {}, "Other players won't see it anymore, and its votes will be gone."), h("div", { cls: "two" }, btn({ cls: "bt", on: close }, "Cancel"), btn({ cls: "bt pri", on: () => { close(); akcja(id, "wycofaj", {}); } }, "Withdraw"))]) }, "Withdraw")); else if (edytuj) bar(edytuj);
  }
  const draw2 = () => draw();
  /* wysłanie szkicu jako propozycji */
  function wyslijPR(c) {
    if (!ktoJa()) return zaloguj(() => wyslijPR(c)); const v = cl(cur(c)); sheet("Send proposal", () => { const t = h("textarea", { cls: "ta", maxlength: 500, "aria-label": "Why should this change? Optional", placeholder: "Why should this change? Optional" }); return [h("p", {}, "Other players can vote on it. The administrator decides whether it goes into the game."), t, h("div", { cls: "two" }, btn({ cls: "bt", on: close }, "Cancel"), btn({ cls: "bt pri", on: async () => { const uwaga = t.value; close(); busy = true; msg = ""; draw();
      const r = await PR.api("POST", "", { karta: c.k, efekt: c.ix, nazwa: c.n, atak: c.a || "", v2: v, baza: h32(orig(c)), przed: text(c, orig(c)).slice(0, 2000), po: text(c, v).slice(0, 2000), uwaga }); busy = false; prL = null; prP = null; if (r.st === 200) { delete ED[c.id]; H[c.id] = []; keep(); } if (r.st === 200 || r.st === 409 && r.d.id) { const m = r.st === 200 ? "" : blad(r); tab = "prop"; prO = "nowa"; location.hash = HASH + "/p/" + r.d.id; if (m) setTimeout(() => { msg = m; if (at() && at().pr) draw(); }, 400); } else { msg = blad(r); if (at() && at().rev) draw(); } } }, "Send"))]; });
  }
  /* ---- zatwierdzanie zapisanego szkicu: cała karta naraz, zawsze ręcznie ---- */
  const SAY = { form: "Some of this card can't be edited yet", differs: "Different from the card text", none: "No steps yet. The game reads this effect from the card text." };
  function approval(c) {
    const X = DATA.filter(x => x.k === c.k), open = X.some(x => ED[x.id]), bad = X.filter(toCheck); if (!eng && !engErr) engP(); h1.textContent = tl("Review draft"); sub.textContent = c.n;
    const no = eng ? X.filter(x => stale(x) && !(x.v && eng.fresh(x, x.flow.effects[x.ix]).ok)) : [], out = X.map(x => { const k = stateOf(x), g = good(k); return h("section", { cls: "box" }, h("h2", {}, x.a ? raw(x.a) : "Card effect"), x.v && h("p", { cls: "src", lang: "en" }, raw(text(x, cur(x)))), h("div", { cls: "note " + (g ? "ok" : "bad") }, h("span", {}, g ? "Same as the card text" : SAY[k])), !g && h("h2", {}, "Card text"), !g && h("p", { cls: "src", lang: "en" }, raw(x.src))); });
    out.push(h("section", { cls: "box" }, h("h2", {}, "Game check"), h("p", { role: "status" }, engErr ? "The game check didn't load. Reload the page to try again." : !eng ? "Checking…" : no.length ? "The game can't play this draft yet." : "The game can play this draft.")));
    if (open) out.push(h("p", { role: "status" }, "This card has changes you haven't saved. Save or discard them before you approve it.")); if (!env.save) out.push(h("p", {}, env.opiekun ? "Only the card keeper can save and approve cards. Log in to do it." : "This is a test page. You can't approve cards here."));
    if (msg) out.push(h("div", { cls: "note " + (OKMSG.includes(msg) ? "ok" : "bad"), role: "status" }, h("span", {}, msg))); app.replaceChildren(...out);
    const go = async () => { close(); busy = true; msg = ""; draw(); let r; try { r = await eng.approve(X); } catch (e) { console.error(e); r = { st: "error" }; } busy = false; if (r.st === "ok") for (const x of X) x.flow = r.flow;
      msg = { ok: "Card approved.", conflict: "Someone changed this card after you opened it. Reload the page and review it again.", big: "This card is too large to save.", nocompile: "The game can't play this draft yet." }[r.st] || "The card wasn't approved. Check your connection and try again."; if (at() && at().rev) draw(); };
    bar(btn({ cls: "bt", on: () => { location.hash = HASH + "/" + c.id; } }, "Edit"), opiekunBtn(), env.save && btn({ cls: "bt pri", disabled: !eng || busy || open || no.length > 0, on: () => sheet("Approve this card?", () => [h("p", {}, "The game will play this card the way it's described here, for everyone who uses this server."), bad.length > 0 && h("div", { cls: "note bad" }, h("span", {}, "The description doesn't fully match the card text.")), h("div", { cls: "two" }, btn({ cls: "bt", on: close }, "Cancel"), btn({ cls: "bt pri", on: go }, "Approve"))]) }, "Approve for the game"));
  }
  /* serwer domowy: zapis tylko dla opiekuna kart */
  const opiekunBtn = () => !env.save && env.opiekun && btn({ cls: "bt pri", "data-ref": "opiekun", on: async () => { if (await env.opiekun.zaloguj()) draw(); } }, "Log in to save");
  const OKMSG = ["Draft saved.", "Card approved."];
  function review(c) {
    if (!ED[c.id] && isDraft(c)) return approval(c);
    const v = cur(c), k = check(c, v), p = h("p", { cls: "src", lang: "en" }); h1.textContent = tl("Review changes"); sub.textContent = [c.n, c.a].filter(Boolean).join(", "); for (const [o, w] of diff(text(c, orig(c)), k.text)) p.append(o === "=" ? w : h(o === "-" ? "del" : "ins", {}, raw(w)), " ");
    app.replaceChildren(h("section", { cls: "box" }, h("h2", {}, "Changes"), p), h("div", { cls: "note " + (good(k.state) ? "ok" : "bad") }, h("span", {}, good(k.state) ? "Same as the card text" : k.state === "form" ? "Some of this card can't be edited yet" : "Different from the card text")), good(k.state) ? "" : h("section", { cls: "box" }, h("h2", {}, "Card text"), h("p", { cls: "src", lang: "en" }, raw(c.src))), h("p", { role: "status" }, warn || (ED[c.id] ? PR ? "This draft is only in this browser until you send it." : env.save ? "This draft is only in this browser until you save it." : env.opiekun ? "This draft is only in this browser. Only the card keeper can save it to the server." : "This is a test page. Your draft stays in this browser and never reaches the game." : "No changes.")));
    if (!eng && !engErr) engP(); const ok = eng && eng.recalc(c, v).ok, R = cmpRes && cmpRes.id === c.id && same(cmpRes.v, v) ? cmpRes : null, g = x => x + (x === 1 ? " game" : " games");
    const T = { diff: r => `${r.diffs} of 16 games went differently with your draft.`, nodiff: r => `The effect was used in ${g(r.used)}, but the draft didn't change any of them.`, unused: () => "The card never used this effect in 16 games, so the draft wasn't tested.", error: r => `The game reported an error in ${g(r.errors)}.`, nocompile: () => "The game can't play this draft yet." };
    if (ED[c.id]) app.append(h("section", { cls: "box" }, h("h2", {}, "Test games"), h("p", { role: "status", cls: "cmp" }, R ? R.r ? T[R.r.status](R.r) : "Playing…" : "Plays the same 16 games with the current card and with your draft."), h("div", { cls: "two" }, btn({ cls: "bt", disabled: !ok || busy, on: async () => { const my = cmpRes = { id: c.id, v: cl(v), r: null }; busy = true; draw(); try { my.r = await eng.compare(allOf(c), i => { const e = app.querySelector(".e5-cmp"); if (e && at() && at().rev && at().c === c) e.textContent = tl(`Playing game ${i + 1} of 16…`); }); } catch (e) { console.error(e); my.r = { status: "error", errors: 16 }; } busy = false; if (at() && at().rev) draw(); } }, "Compare 16 games"))));
    if (msg) app.append(h("div", { cls: "note " + (OKMSG.includes(msg) ? "ok" : "bad"), role: "status" }, h("span", {}, msg)));
    const go = async () => { close(); busy = true; msg = ""; draw(); let r; try { r = await eng.saveDraft(c, v, env.cards().find(x => x.k === c.k)); } catch (e) { r = { st: "error" }; } busy = false;
      if (r.st === "ok") { for (const x of DATA) if (x.k === c.k) x.flow = r.flow; c.ix = r.ix; c.v = cl(v); delete ED[c.id]; H[c.id] = []; st0.set(c.id, check(c, c.v).state); keep(); }
      msg = { ok: "Draft saved.", conflict: "Someone changed this card after you opened it. Reload the page, then make your change again.", big: "This card is too large to save." }[r.st] || "The draft wasn't saved. Check your connection and try again."; if (at() && at().rev) draw(); };
    bar(btn({ cls: "bt", on: () => { location.hash = HASH + "/" + c.id; } }, "Edit"), ED[c.id] && btn({ cls: "bt", on: () => { put(c, cl(orig(c))); location.hash = HASH + "/" + c.id; } }, jest_en() ? "Discard" : "Discard changes"), PR && otwarte() && btn({ cls: "bt pri", disabled: !ED[c.id] || !ok || busy, on: () => wyslijPR(c) }, ktoJa() ? "Send proposal" : "Log in to send"), ED[c.id] && opiekunBtn(), env.save && btn({ cls: "bt pri", disabled: !ED[c.id] || !eng || busy, on: () => { if (c.flow && c.flow.approved === true) sheet("Save draft?", () => [h("p", {}, "This card is approved for the game. Saving a draft removes the approval, and the game uses its older rules for this card until someone approves it again."), h("div", { cls: "two" }, btn({ cls: "bt", on: close }, "Cancel"), btn({ cls: "bt pri", on: go }, "Save draft"))]); else go(); } }, "Save draft"));
  }
  /* ---- lista ---- */
  const tags = c => { const T = [ED[c.id] ? "Not saved" : isDraft(c) && "Waiting for approval", toCheck(c) && (stateOf(c) === "form" ? "Can't be fully edited yet" : "Different from the card text")]; return T.some(Boolean) && h("span", { cls: "tags" }, T[0] && h("span", { cls: "tag" }, T[0]), T[1] && h("span", { cls: "tag bad" }, T[1])); };
  function list(host = app) {
    const glowna = host === app;
    back.setAttribute("aria-label", tl("Back")); if (glowna) { h1.textContent = tl("Cards"); bar(); } const s = q.trim().toLowerCase();
    const L = DATA.filter(c => !s || (c.n + " " + c.a + " " + c.src).toLowerCase().includes(s)).filter(c => tab === "all" || (tab === "ed" ? ED[c.id] || isDraft(c) : tab === "no" ? !c.v && !ED[c.id] : toCheck(c))); if (glowna) sub.textContent = tl(L.length === DATA.length ? DATA.length + " effects" : `${L.length} of ${DATA.length} effects`);
    const T = [["fix", "To check"], ["ed", "Drafts"], PR ? ["prop", "Proposals"] : ["no", "No steps"], ["all", "All"]].map(([k, t]) => btn({ "aria-pressed": String(tab === k), on: () => { tab = k; shown = 40; if (k === "prop") prL = null; draw(); } }, t));
    const pr = tab === "prop"; if (pr && glowna) sub.textContent = tl("Proposals from players"); const rows = L.length ? h("div", { cls: "rows" }, ...L.slice(0, shown).map(c => btn({ cls: "row", "aria-current": !glowna && at() && at().c === c ? "true" : null, on: () => { openRow = -1; location.hash = HASH + "/" + c.id; } }, h("span", { cls: "mini", style: "--ty:" + (TY[c.t] || "#9aa0aa"), "aria-hidden": "true" }), h("span", { cls: "x" }, h("b", {}, raw(c.n)), h("span", { cls: "s", lang: "en" }, raw((c.a ? c.a + ": " : "") + c.src)), tags(c))))) : h("p", { cls: "empty" }, warn || (s ? "No cards match this search in this tab." : tab === "ed" ? "Cards you change will appear here." : tab === "no" ? "Every card has steps." : "Nothing to check."));
    const more = !pr && L.length > shown && btn({ cls: "bt", on: () => { shown += 60; draw(); } }, `Show more (${L.length - shown})`), rest = [h("div", { cls: "tabs", role: "group", "aria-label": "List view" }, ...T), ...(pr ? listaPR(s) : [rows]), ...(more ? [more] : [])]; let inp = host.querySelector(".e5-q");
    if (inp) { inp.placeholder = tl("Name, attack or card text"); inp.setAttribute("aria-label", tl("Search cards")); [...host.children].slice(1).forEach(e => e.remove()); host.append(...rest); } else { inp = h("input", { cls: "q", type: "search", placeholder: "Name, attack or card text", "aria-label": "Search cards" }); inp.value = q; inp.oninput = () => { q = inp.value; if (q && tab === "fix") tab = "all"; shown = 40; draw(); }; host.replaceChildren(inp, ...rest); }
  }
  function bar(...b) { barEl.hidden = !b.length; barw.replaceChildren(...b); }
  const at = () => { if (SO) return { c: SO.c }; const pm = PR && /^#flow-edit\/p\/(\d+)$/.exec(location.hash); if (pm) return { pr: +pm[1] }; const m = /^#flow-edit\/([\w-]+)(?:\/(\d+))?(\/review)?$/.exec(location.hash); if (!m) return null; const c = BY.get(m[1] + "/" + (m[2] || 0)) || DATA.find(x => x.k === m[1]); return c ? { c, rev: !!m[3] } : { none: env.cards().find(x => x.k === m[1]) }; };
  /* w kreatorze pokazujemy tylko klocki, które gra umie wykonać; zdolność działa jak efekt ataku */
  const licz = (c, v) => (SO && SO.stala ? { ok: v.effects.length > 0 } : SO ? eng.recalc({ ...c, kd: "attack" }, { ...v, kind: "attack", ...(SO.trener ? { effects: v.effects.map(x => (x.target === "own_active" && x.action !== "switch" ? { ...x, target: "this_pokemon" } : x)) } : {}) }) : eng.recalc(c, v)), umie = new Map(), TPLS = kd => (!SO || !eng || SO.stala ? TPL(kd) : TPL(kd).map(([t, L]) => [t, L.filter(([k]) => { const q = JSON.stringify(k); if (!umie.has(q)) { const w = emptyV2({ n: SO.c.n, kd: "attack", src: "" }); addSteps(w, k); umie.set(q, licz(SO.c, w).ok); } return umie.get(q); })]).filter(x => x[1].length));
  function draw() { if (POD) odswiezPas(cur(SO.c)); const a = at(), y0 = bok.scrollTop, e = document.activeElement, f = e && e.dataset ? e.dataset.ref : null; if (!a) list(); else if (a.pr) propozycja(a.pr); else if (!a.c) { h1.textContent = a.none ? a.none.n : tl("Card not found"); sub.textContent = ""; bar(); app.replaceChildren(h("p", { cls: "empty" }, warn || (a.none ? "This card has no effect text to edit." : "This link doesn't match any card."))); } else if (a.rev) review(a.c); else editor(a.c); if (f && veil.hidden) { const x = $r(f); if (x && !x.disabled) x.focus({ preventScroll: true }); } last = a ? location.hash : ""; if (desk()) { uk.classList.toggle("e5-sama", !a); const pc = !SO && a && (a.c || a.pr && prP && prP.p && BY.get(prP.p.karta + "/" + prP.p.efekt)); obrazek(pc || null); if (a && szerQ.matches) { list(bok); bok.scrollTop = y0; } } }
  function nav() { if (!location.hash.startsWith(HASH)) return; close(); const was = last, a = at(); if (!was) ly = scrollY; if (!a || was !== location.hash) { openRow = -1; msg = ""; if (a && a.pr) prP = null; } back.setAttribute("aria-label", tl("Back")); document.title = a && a.c ? a.c.n + tl(" – card editor") : tl("Card editor"); draw(); scrollTo(0, a ? 0 : ly); }
  back.onclick = () => { if (SO) { if ((H[SO.c.id] || []).length && !confirm(tl("Leave without using these blocks?"))) return; close(); SO.koniec(null); return; } const a = at(); if (!a) location.hash = "#flow"; else location.hash = a.c && a.rev ? HASH + "/" + a.c.id : HASH; };
  if (PR) stanPR().then(() => ready).then(() => { if (document.body.classList.contains("ed5-on")) draw(); });
  return { start() { widok = "klocki"; back.setAttribute("aria-label", tl("Back")); draw(); scrollTo(0, 0); }, ready, engine: async () => { await engP(); return eng; }, nav, close, items: () => DATA, brak: () => [...BRAK], open: openRef, cur, state: () => ({ ED, st0 }) };
}
