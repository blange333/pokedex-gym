# CardFlow v2 Drafts — External Review Guide

This read-only preview publishes all **103 Fala 1 `execOk` CardFlow v2 drafts** (`approved: false` for every item) so an external reviewer/bot can audit semantic accuracy before any approval or staging merge.

## Links

- **HTML preview:** https://blange333.github.io/pokedex-gym/drafts.html
- **Raw JSON data:** https://blange333.github.io/pokedex-gym/data/card-flows-drafts.json
- **Chunk index:** https://blange333.github.io/pokedex-gym/data/drafts-parts.json

## Minified Review Chunks (`< 10 KB` each)

All 103 drafts are also split into 11 compact, lossless minified JSON files strictly under 10,000 bytes each so external bots with a ~12 KB fetch limit can audit every single entry:

| Part | URL | Count | Bytes | ID Range |
|---|---|---:|---:|---|
| 1 | https://blange333.github.io/pokedex-gym/data/drafts-part1.json | 13 | 8081 | `b1_01`..`b1_13` |
| 2 | https://blange333.github.io/pokedex-gym/data/drafts-part2.json | 9 | 7588 | `b1_14`..`b1_22` |
| 3 | https://blange333.github.io/pokedex-gym/data/drafts-part3.json | 9 | 7872 | `b1_25`..`b1_41` |
| 4 | https://blange333.github.io/pokedex-gym/data/drafts-part4.json | 11 | 7624 | `b1_42`..`S07` |
| 5 | https://blange333.github.io/pokedex-gym/data/drafts-part5.json | 9 | 8016 | `S14`..`S41` |
| 6 | https://blange333.github.io/pokedex-gym/data/drafts-part6.json | 9 | 8156 | `S42`..`S61` |
| 7 | https://blange333.github.io/pokedex-gym/data/drafts-part7.json | 10 | 8381 | `S62`..`S86` |
| 8 | https://blange333.github.io/pokedex-gym/data/drafts-part8.json | 8 | 7473 | `S87`..`S110` |
| 9 | https://blange333.github.io/pokedex-gym/data/drafts-part9.json | 9 | 7655 | `S113`..`S131` |
| 10 | https://blange333.github.io/pokedex-gym/data/drafts-part10.json | 8 | 8100 | `S138`..`S162` |
| 11 | https://blange333.github.io/pokedex-gym/data/drafts-part11.json | 8 | 7151 | `S166`..`S189` |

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
