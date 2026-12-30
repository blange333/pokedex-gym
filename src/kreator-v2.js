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
export function czysty(v) {
  if (!v || typeof v !== "object" || !Array.isArray(v.effects) || !v.effects.length || v.effects.length > 10) throw new Error("zły opis z klocków");
  const f = v.flip && v.flip.n, o = { flip: Number.isInteger(f) && f >= 1 && f <= 10 || f === "until_tails" ? { n: f } : null, requires: null, when: v.when ? pole(v.when, 1) : { type: "on_use" }, condition: v.condition ? pole(v.condition, 2) : null, mode: "if", effects: [], restrictions: [] };
  o.effects = v.effects.map((x, i) => { if (!x || !AKCJE.includes(x.action)) throw new Error("nieznany klocek"); const y = { i }; for (const k of POLA) if (x[k] !== undefined) { if (x[k] && typeof x[k] === "object" && !Array.isArray(x[k]) && !GLEB.includes(k)) throw new Error("zły klocek"); y[k] = pole(x[k], 2); } for (const k of ["if_succeeded", "after"]) if (y[k] !== undefined && !(Number.isInteger(y[k]) && y[k] < i)) throw new Error("zła kolejność klocków"); return y; });
  if (JSON.stringify(o).length > 3000) throw new Error("za dużo klocków"); return o;
}
export const RAZ = "Once during your turn, you may use this Ability.";
export const tekstV2 = (v, kd, d) => { const s = sentences(v, { d: String(d || ""), kind: kd }).steps.map(plain).join(" "); return kd === "ability" ? RAZ + (s ? " " + s : "") : s; };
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
    case "odrzuc_energie": k("discard", { target: "this_pokemon", what: "energy", n: b.ile }); break; case "zamiana_atak": k("switch", { target: "own_active", from: "bench", n: 1 }); break; default: o.pominiete.push(b.id);
  }
  return o;
}
