// Kreator kart: działania ułożone z klocków (opis v2). Bez widoku: czyszczenie, tekst karty, zamiana zwykłych efektów na klocki.
import { sentences, plain } from "./cardflow-zdania.js";

const AKCJE = ["damage", "counters", "status", "draw", "draw_until", "search_deck", "reveal", "shuffle_deck", "move_cards", "shuffle_into_deck", "discard", "switch", "gust", "lock", "heal", "reduce_damage", "prevent_damage", "prevent_effects", "attack_fails"];
const POLA = ["action", "target", "n", "op", "scale", "count", "scope", "owner", "players", "cond", "what", "name", "filter", "from", "to", "up_to", "may", "if_succeeded", "after", "condition", "when", "source", "who", "exclude_damage", "ignore"], GLEB = ["scale", "condition", "when", "source", "value"], SLOWO = /^[\p{L}\p{N} _{}'’.,:;+×!?&()-]{0,60}$/u, POROWN = ["<", ">", "<=", ">=", "==", "="];
function pole(x, g) {
  if (x === null || typeof x === "boolean") return x; if (typeof x === "number") { if (!Number.isInteger(x) || x < 0 || x > 400) throw new Error("zła liczba w klocku"); return x; } if (typeof x === "string") { if (!SLOWO.test(x) && !POROWN.includes(x)) throw new Error("zły napis w klocku"); return x; }
  if (Array.isArray(x)) { if (x.length > 4 || x.some(y => typeof y !== "string")) throw new Error("zła lista w klocku"); return x.map(y => pole(y, 0)); }
  if (g < 1 || typeof x !== "object") throw new Error("zły klocek"); const o = {}; for (const [k, y] of Object.entries(x)) { if (!/^[a-z_]{1,24}$/.test(k) || Object.keys(o).length > 8) throw new Error("zły klocek"); o[k] = pole(y, g - 1); } return o;
}
/* Opis z pliku albo z konta może pochodzić od kogokolwiek: składamy go od nowa tylko ze znanych pól. Wyjątek = zły opis. */
/* Zdolność ciągła (rodzaj „stala”): efekty silnik sprawdza cały czas, więc mają własne klocki i pola. */
const STALE = { p_dmg: { n: 100, kogo: 1 }, p_tarcza: { n: 100, kogo: 1 }, p_hp: { n: 150, kogo: 1 }, p_leczy: { n: 100, kogo: 1 }, p_wycof: { kogo: 1 }, p_kolce: { n: 10 }, p_stan: { stan: 1 }, p_lawka: {}, p_zakaz: { co: 1 } }, STANY = ["Burned", "Poisoned", "Asleep", "Confused", "Paralyzed"], CO = { play_item: "Item cards", play_item_tool: "Item cards or Pokémon Tool cards", play_stadium: "Stadium cards" };
export const stala = v => !!v && v.rodzaj === "stala";
function czystyStaly(v) {
  if (!Array.isArray(v.effects) || !v.effects.length || v.effects.length > 6) throw new Error("zły opis z klocków"); const w = g => { if (!g) return null; const o = pole(g, 2); if (!warunekEn(o)) throw new Error("nieznany warunek"); return o; };
  return { rodzaj: "stala", flip: null, requires: null, when: { type: "on_use" }, condition: w(v.condition), mode: "if", restrictions: [], effects: v.effects.map((x, i) => { const s = x && Object.hasOwn(STALE, x.action) && STALE[x.action]; if (!s) throw new Error("nieznany klocek"); const y = { i, action: x.action, target: "this_pokemon" };
    if (s.n) { if (!Number.isInteger(x.n) || x.n < 1 || x.n > s.n) throw new Error("zła liczba w klocku"); y.n = x.n; } if (s.kogo) y.kogo = x.kogo === "team" ? "team" : "self"; if (s.stan) { if (!STANY.includes(x.stan)) throw new Error("zły stan"); y.stan = x.stan; } if (s.co) { if (!Object.hasOwn(CO, x.co)) throw new Error("zły zakaz"); y.co = x.co; } if (x.condition) y.condition = w(x.condition); return y; }) };
}
/* warunek zdolności ciągłej słowami karty; "" = silnik takiego nie sprawdza */
export function warunekEn(g) {
  const n = g.value, il = (o, a, b) => (o === "<=" ? `${n} or fewer ${b}` : o === ">=" ? `${n} or more ${b}` : o === ">" && Number.isInteger(n) ? `${n + 1} or more ${b}` : o === "==" ? `exactly ${n} ${n === 1 ? a : b}` : ""), k = g.subject + "." + (g.predicate === "cmp" ? g.var : g.predicate);
  if (k === "this_pokemon.damage_counters") return g.op === "==" && n === 0 ? "this Pokémon has no damage counters on it" : g.op === ">" && n === 0 ? "this Pokémon has any damage counters on it" : il(g.op) && `this Pokémon has ${il(g.op, "damage counter", "damage counters")} on it`; if (k === "opp_active.damage_counters") return g.op === ">" && n === 0 ? "your opponent's Active Pokémon has any damage counters on it" : "";
  if (k === "own_player.prize_count" && n && typeof n === "object") return "you have more Prize cards remaining than your opponent"; const Z = { "own_player.prize_count": ["you have", "Prize card", "Prize cards", " remaining"], "opp_player.prize_count": ["your opponent has", "Prize card", "Prize cards", " remaining"], "own_hand.hand_size": ["you have", "card", "cards", " in your hand"], "opp_player.hand_size": ["your opponent has", "card", "cards", " in their hand"], "opp_player.bench_count": ["your opponent has", "Benched Pokémon", "Benched Pokémon", ""], "own_player.bench_count": ["you have", "Benched Pokémon", "Benched Pokémon", ""], "this_pokemon.energy_count": ["this Pokémon has", "Energy", "Energy", " attached"] }[k];
  if (Z) return k === "own_hand.hand_size" && g.op === "==" && n === 0 ? "you have no cards in your hand" : Number.isInteger(n) && il(g.op, Z[1], Z[2]) ? `${Z[0]} ${il(g.op, Z[1], Z[2])}${Z[3]}` : "";
  return { "this_pokemon.is_active": "this Pokémon is in the Active Spot", "this_pokemon.on_bench": "this Pokémon is on your Bench", "this_pokemon.tool_attached": "this Pokémon has a Pokémon Tool attached", "this_pokemon.has_special_condition": "this Pokémon is affected by a Special Condition", "opp_active.has_tag": g.tag === "ex" ? "your opponent's Active Pokémon is a Pokémon ex" : "", "opp_active.is_evolution": "your opponent's Active Pokémon is an Evolution Pokémon", "opp_active.tool_attached": "your opponent's Active Pokémon has a Pokémon Tool attached", "opp_active.has_special_condition": "your opponent's Active Pokémon is affected by a Special Condition", "stadium.in_play": "a Stadium is in play" }[k] || "";
}
const ZD = {
  p_dmg: x => `attacks used by ${x.kogo === "team" ? "your" : "this"} Pokémon do ${x.n} more damage to your opponent's Active Pokémon (before applying Weakness and Resistance)`, p_tarcza: x => (x.kogo === "team" ? `all of your Pokémon take ${x.n} less damage from attacks from your opponent's Pokémon` : `this Pokémon takes ${x.n} less damage from attacks`) + " (after applying Weakness and Resistance)",
  p_hp: x => (x.kogo === "team" ? `all of your Pokémon in play get +${x.n} HP` : `this Pokémon gets +${x.n} HP`), p_leczy: x => `during Pokémon Checkup, heal ${x.n} damage from ${x.kogo === "team" ? "each of your" : "this"} Pokémon`, p_wycof: x => (x.kogo === "team" ? "all of your Pokémon in play have no Retreat Cost" : "this Pokémon has no Retreat Cost"),
  p_kolce: x => `when this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon, put ${x.n} damage counter${x.n === 1 ? "" : "s"} on the Attacking Pokémon`, p_stan: x => `when this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon, the Attacking Pokémon is now ${x.stan}`,
  p_lawka: () => "prevent all damage done to your Benched Pokémon by attacks from your opponent's Pokémon", p_zakaz: x => `your opponent can't play any ${CO[x.co]} from their hand`
};
export const tekstStalej = v => v.effects.map(x => { const W = [v.condition, x.condition].filter(Boolean).map(warunekEn).join(" and "), z = ZD[x.action](x); return W ? `If ${W}, ${z}.` : z[0].toUpperCase() + z.slice(1) + "."; }).join(" ");
export function czysty(v) {
  if (stala(v)) return czystyStaly(v);
  if (!v || typeof v !== "object" || !Array.isArray(v.effects) || !v.effects.length || v.effects.length > 10) throw new Error("zły opis z klocków");
  const f = v.flip && v.flip.n, o = { flip: Number.isInteger(f) && f >= 1 && f <= 10 || f === "until_tails" ? { n: f } : null, requires: null, when: v.when ? pole(v.when, 1) : { type: "on_use" }, condition: v.condition ? pole(v.condition, 2) : null, mode: "if", effects: [], restrictions: [] };
  o.effects = v.effects.map((x, i) => { if (!x || !AKCJE.includes(x.action)) throw new Error("nieznany klocek"); const y = { i }; for (const k of POLA) if (x[k] !== undefined) { if (x[k] && typeof x[k] === "object" && !Array.isArray(x[k]) && !GLEB.includes(k)) throw new Error("zły klocek"); y[k] = pole(x[k], 2); } for (const k of ["if_succeeded", "after"]) if (y[k] !== undefined && !(Number.isInteger(y[k]) && y[k] < i)) throw new Error("zła kolejność klocków"); return y; });
  if (JSON.stringify(o).length > 3000) throw new Error("za dużo klocków"); return o;
}
export const RAZ = "Once during your turn, you may use this Ability.";
export const tekstV2 = (v, kd, d) => { if (stala(v)) return tekstStalej(v); const s = sentences(v, { d: String(d || ""), kind: kd }).steps.map(plain).join(" "); return kd === "ability" ? RAZ + (s ? " " + s : "") : s; };
const akt = v => v.effects.find(x => x.action === "damage" && x.target === "opp_active");
export const dodaje = v => { const x = akt(v); return !!x && x.op === "+"; }, mnozyV2 = v => { const x = akt(v); return x && x.op === "x" ? { id: "v2", ile: x.n } : undefined; };

/* zwykłe efekty ataku jako klocki: punkt startu, żeby nie układać od zera. Zwraca { kroki, flip, condition, pominiete } */
const cmp = (subject, v, op, value) => ({ subject, predicate: "cmp", var: v, op, value });
export function zEfektow(klocki) {
  const o = { flip: null, condition: null, kroki: [], pominiete: [] }, k = (action, x) => o.kroki.push([action, x]), ORZEL = cmp("own_player", "heads", ">=", 1), moneta = () => { if (o.flip && o.flip.n !== 1) return false; o.flip = { n: 1 }; return true; };
  for (const b of klocki || []) switch (b.id) {
    case "stan": if (b.moneta && !moneta()) { o.pominiete.push(b.id); break; } k("status", { target: "opp_active", cond: b.stan, ...(b.moneta ? { condition: ORZEL } : {}) }); break;
    case "wiecej_za": k("damage", { target: "opp_active", op: "+", n: b.ile, scale: b.co === "znaczniki" ? { per: "damage_counters", subject: "this_pokemon" } : b.co === "nagrody" ? { per: "prizes_taken", subject: "opp_player" } : { per: "energy_count", subject: "this_pokemon" } }); if (b.co === "nagrody") { o.kroki.pop(); o.pominiete.push(b.id); } break;
    case "wiecej_gdy": k("damage", { target: "opp_active", op: "+", n: b.ile, condition: b.war === "rywal_ex" ? { subject: "opp_active", predicate: "has_tag", tag: "ex" } : b.war === "pusta_reka" ? cmp("own_hand", "hand_size", "==", 0) : cmp("opp_active", "damage_counters", ">", 0) }); break;
    case "za_energie": if (b.typ && b.typ !== "dowolna") { o.pominiete.push(b.id); break; } k("damage", { target: "opp_active", op: "x", n: b.ile, scale: { per: "energy_count", subject: "this_pokemon" } }); break;
    case "monety_x": if (o.flip) { o.pominiete.push(b.id); break; } o.flip = { n: b.rzuty }; k("damage", { target: "opp_active", op: "x", n: b.za, scale: { per: "heads" } }); break;
    case "lawka": if (b.cel === "zraniony") { o.pominiete.push(b.id); break; } k("damage", { target: "opp_bench", scope: "chosen", count: 1, n: b.ile, ignore: ["weakness", "resistance"] }); break;
    case "dla_siebie": k("damage", { target: "this_pokemon", n: b.ile }); break; case "dobierz_atak": k("draw", { target: "own_player", n: b.ile }); break; case "wylecz_siebie": k("heal", { target: "this_pokemon", n: b.ile }); break;
    case "odrzuc_energie": k("discard", { target: "this_pokemon", what: "energy", n: b.ile }); break; case "dobierz_trener": k("draw", { target: "own_player", n: b.ile }); break; case "odrzuc_reke_dobierz": k("discard", { target: "own_player", what: "hand" }); k("draw", { target: "own_player", n: b.ile }); break; case "gust_trener": k("gust", { target: "opp_bench", scope: "chosen" }); break;
    case "szukaj_pokemon": k("search_deck", { target: "own_player", n: b.ile, filter: b.rodzaj, to: "hand", ...(b.ile > 1 ? { up_to: true } : {}) }); { const i = o.kroki.length - 1; k("reveal", { target: "own_player", what: "chosen_card", if_succeeded: i }); k("shuffle_deck", { target: "own_player", who: "own", after: i }); } break;
    case "item_laser": k("status", { target: "opp_active", cond: "Burned" }); k("status", { target: "opp_active", cond: "Confused" }); break; case "item_prime": k("gust", { target: "opp_bench", scope: "chosen" }); k("switch", { target: "own_active", from: "bench", n: 1 }); break;
    case "zamien_aktywnego": case "zamiana_atak": k("switch", { target: "own_active", from: "bench", n: 1 }); break; default: o.pominiete.push(b.id);
  }
  return o;
}
