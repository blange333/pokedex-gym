# CardFlow v2 Drafts — External Review Guide

This read-only preview publishes all **103 Fala 1 `execOk` CardFlow v2 drafts** (`approved: false` for every item) so an external reviewer/bot can audit semantic accuracy before any approval or staging merge.

## Links

- **HTML preview:** https://blange333.github.io/pokedex-gym/drafts.html
- **Raw JSON data:** https://blange333.github.io/pokedex-gym/data/card-flows-drafts.json

## 5-Point Semantic Review Checklist

For each entry, compare `srcText` (original English card text) against `v2`:

1. **Triggers & conditions** — Verify `when` (`on_use` vs `lasting` + `window`), `flip`, `requires`, and `condition` match the card text (e.g., hand-size requirements, bench/in-play checks, coin-flip gates, next-turn windows).
2. **Base damage & multipliers** — Check numeric values (`n`), `scale` (`per`, `subject`, `filter`), and `exclude_damage` flags so recoil, bonus damage, counters, and scaling formulas match the printed text.
3. **Target & ordering** — Confirm `target`, `scope`, `who`, `owner`, `from`, `to`, `after`, and effect array order (`i`) match who chooses, which Pokémon/zone is affected, and the sequence of sentences.
4. **Optional / bounded / chained clauses** — Inspect `may` (optional action), `up_to` (bounded count), `count`, `filter`, and `if_succeeded` (dependent follow-up clause) so mandatory effects are not marked optional and vice versa.
5. **Schema consistency** — Verify `id`, `card`, `kind`, `sentences` vs `srcText`, `ops`, `restrictions`, and `approved: false` are internally consistent and free of dropped sentences or stray keys.

## Merge Warnings (2 Cards)

Two cards already have a different effect (`e1`) on `:10005`. **Do NOT overwrite `e1`** — if approved later, these must be merged alongside the existing entry:

| ID | Batch | Card Key | Card Name | Draft Effect | Existing on `:10005` |
|---|---|---|---|---|---|
| `S14` | `batch3a` | `b9969be0a2` | Wellspring Mask Ogerpon ex | `Torrential Pump` (`attack`) | `e1` (`attack`: `Sob`) |
| `S83` | `batch3c` | `1c252c6e0b` | Mega Sharpedo ex | `Hungry Jaws` (`attack`) | `e1` (`attack`: `Greedy Fang`) |

Both are flagged with `mergeWarning: true` and `mergeNote` in `data/card-flows-drafts.json` and highlighted under the **Merge** filter chip in `drafts.html`.

## How to Report Issues

For each issue found, report:

- `id` (e.g. `b1_01`, `S14`)
- `cardKey` (e.g. `192190664f`)
- `effectName` (e.g. `Wild Press`)
- **Problem description** — what differs between `srcText` and `v2` (and which checklist item it falls under)
- **Suggested `v2` fix** — minimal JSON patch or full replacement object for the affected field(s)

> Note: This preview is strictly read-only. Never flip `approved` to `true` directly on the Pages preview repo.
