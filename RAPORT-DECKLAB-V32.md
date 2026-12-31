# RAPORT — Deck Lab v3.2 (branch `feat/deck-lab-v3-2`, baza `origin/main` e9ac3f1)

Zero `git push`, zero zmian w `main`/kolejce LANGE/`09c`/`08a`. Benchmark: `bench_v32.mjs` (+ `bench_decks.mjs`, `run_bench.sh` ze strażą zasobów i `flock`, 1 wątek), 8 nieoptymalnych talii Standardu (6 z `bench_labv3` + Single-prize Crustle + Basic-ex Turbo Raging Bolt), 100 par × 4 rywali (4 najpopularniejsze talie, poziom `lider`) = 400 partii na wersję, te same ziarna przed/po. „Po” = 5 kolejnych top-1 sugestii (po każdej ponowna diagnoza).

## Wyniki winrate (przed → po v3.1 → po v3.2)

### Przebieg główny (ziarno 424242, 100 par × 4 rywali na talię = 400 partii na wersję)

| talia | przed | po v3.1 | po v3.2 | Δ v3.1 (pp) | Δ v3.2 (pp) | ±95% v3.2 |
|---|---:|---:|---:|---:|---:|---:|
| dragapult-noob | 16.5% | 46.1% | 35.8% | +29.7 | **+19.3** | ±6 |
| lucario-noob | 77.8% | 73.6% | 72.6% | -4.2 | **-5.2** | ±5.6 |
| zoroark-noob | 14.7% | 20.8% | 21.7% | +6.1 | **+7.0** | ±5.1 |
| alakazam-noob | 24.3% | 46.0% | 52.0% | +21.8 | **+27.7** | ±6.6 |
| rayquaza-noob | 26.4% | 32.6% | 32.7% | +6.3 | **+6.3** | ±5.8 |
| talonflame-noob | 30.8% | 18.1% | 35.9% | -12.7 | **+5.1** | ±6 |
| crustle-noob | 55.8% | 50.0% | 60.2% | -5.8 | **+4.4** | ±7.3 |
| ragingbolt-noob | 21.3% | 19.6% | 21.1% | -1.7 | **-0.2** | ±5 |
| **średnia** | 33.5% | 38.4% | 41.5% | +4.9 | **+8.0** | |

Na plusie (>0): v3.1 4/8, v3.2 6/8; wyraźny plus (>2 pp): v3.1 4/8, v3.2 6/8; istotny statystycznie (Δ > ±95%): v3.1 3/8, v3.2 4/8.

### Przebieg kontrolny (ziarno 777, inne partie)

| talia | przed | po v3.1 | po v3.2 | Δ v3.1 (pp) | Δ v3.2 (pp) | ±95% v3.2 |
|---|---:|---:|---:|---:|---:|---:|
| dragapult-noob | 17.8% | 40.3% | 36.8% | +22.4 | **+18.9** | ±6 |
| lucario-noob | 80.1% | 73.0% | 69.4% | -7.1 | **-10.7** | ±6.3 |
| zoroark-noob | 15.7% | 18.5% | 20.6% | +2.8 | **+4.9** | ±5 |
| alakazam-noob | 23.9% | 44.2% | 46.9% | +20.2 | **+23.0** | ±7 |
| rayquaza-noob | 18.5% | 30.9% | 36.4% | +12.4 | **+17.9** | ±6.4 |
| talonflame-noob | 34.4% | 14.8% | 32.3% | -19.6 | **-2.1** | ±6.5 |
| crustle-noob | 53.0% | 46.6% | 56.2% | -6.3 | **+3.2** | ±7.2 |
| ragingbolt-noob | 22.1% | 17.5% | 18.9% | -4.5 | **-3.2** | ±4.7 |
| **średnia** | 33.2% | 35.7% | 39.7% | +2.5 | **+6.5** | |

Na plusie (>0): v3.1 4/8, v3.2 5/8; wyraźny plus (>2 pp): v3.1 4/8, v3.2 5/8; istotny statystycznie (Δ > ±95%): v3.1 3/8, v3.2 3/8.
### Średnia z dwóch ziaren (na talię)

| talia | Δ v3.1 | Δ v3.2 |
|---|---:|---:|
| dragapult-noob | +26.0 | **+19.1** |
| lucario-noob | -5.7 | **-7.9** |
| zoroark-noob | +4.4 | **+6.0** |
| alakazam-noob | +21.0 | **+25.4** |
| rayquaza-noob | +9.3 | **+12.1** |
| talonflame-noob | -16.1 | **+1.5** |
| crustle-noob | -6.0 | **+3.8** |
| ragingbolt-noob | -3.1 | **-1.7** |
| **średnia** | +3.7 | **+7.3** |

Na plusie: v3.1 4/8, v3.2 6/8; wyraźny plus (>2 pp): v3.1 4/8, v3.2 5/8.

### Jakość sugestii (top-5 zastosowane kolejno)

| talia | T1 play% przed → v3.1 → v3.2 | addCore v3.1 | addCore v3.2 | obce linie 3.1/3.2 | ACE wyrzucone 3.1/3.2 | zepsute linie 3.1/3.2 |
|---|---|---:|---:|---:|---:|---:|
| dragapult-noob | 65.8 → 72 → **73.9** | 10/10 | 7/10 | 0/0 | 0/0 | 0/0 |
| lucario-noob | 73.6 → 75.4 → **75.4** | 7/9 | 7/7 | 0/0 | 0/0 | 0/0 |
| zoroark-noob | 77.3 → 85 → **82.9** | 8/9 | 4/7 | 0/0 | 0/0 | 0/0 |
| alakazam-noob | 66.9 → 69.4 → **70.3** | 10/10 | 10/10 | 0/0 | 0/0 | 0/0 |
| rayquaza-noob | 70.1 → 73.3 → **73** | 7/9 | 9/9 | 0/0 | 0/0 | 0/0 |
| talonflame-noob | 77.8 → 81 → **81.8** | 9/11 | 5/9 | 0/0 | 0/0 | 0/0 |
| crustle-noob | 50.6 → 54.4 → **53.3** | 7/9 | 2/10 | 0/0 | 0/0 | 0/0 |
| ragingbolt-noob | 74.3 → 89.3 → **87.3** | 10/10 | 6/8 | 0/0 | 0/0 | 0/0 |
| **suma / średnia** | 69.6 → 75.0 → **74.7** | 68/77 | 50/70 | 0/0 | 0/0 | 0/0 |


## Uczciwa ocena
- Średnia Δ: v3.1 +4,9 / +2,5 pp → **v3.2 +8,0 / +6,5 pp** (dwa niezależne ziarna). Na plusie 6/8 i 5/8 talii (v3.1: 4/8 i 4/8). Największa poprawa: `talonflame` (−16 → +1,5), `crustle` (−6 → +3,8), `alakazam`, `rayquaza`.
- Cel „co najmniej 6/8 na wyraźnym plusie” spełniony na ziarnie głównym (6/8 > +2 pp), na kontrolnym 5/8. Statystycznie istotnych (Δ > ±95%) jest 3–4/8 — pojedyncza talia ma szum ±5–7 pp.
- **Nie poprawiło się:** `lucario-noob` (baza 78–80% WR, sufit — każda zmiana ≈ szum/minus; −8 pp średnio, gorzej niż v3.1) i `ragingbolt-noob` (≈ 0/−2). `dragapult` ma mniejszy zysk niż v3.1 (+19 vs +26), choć nadal duży.
- **Regres metryki `addCore`:** 50/70 vs 68/77 w v3.1 (v3.2 częściej dodaje uniwersalne Supportery/gust niż karty z `missingCoreNames`). T1 play% średnio 74,7 vs 75,0 (v3.1) — praktycznie bez zmian, a przed Labem 69,6.
- 0 obcych linii, 0 wyrzuconych ACE SPEC, 0 uszkodzonych linii ewolucyjnych (w obu wersjach).
- Pomiary Gym wskazały, że cięcie Energii prawie zawsze szkodzi — stąd twardy próg (nie poniżej 15 / 16 z turbo).

## Mechanizmy v3.2 (0 nazw kart; wszystko z efektów, kosztów ataków i danych)
1. **Hierarchia cięć** (`packageMutants`): (0) martwe karty z `senseIssues`, (1) słabe Trenerzy (1-ofy, nadmiar draw-3/heal) wg `weakness`, (2) Energia ponad budżet / martwy typ, (3) techy i reszta; kary za cięcie ról T1 (Supporter/szukanie/Basic).
2. **Strażnik `cutSafe`**: nie schodzi poniżej minimum gustu, szukania Pokémonów, mocnych Supporterów, switchu, przyspieszenia ewolucji, 7 Basiców, budżetu Energii i minimum kopii typu wymaganego przez głównego atakującego (`_energyPlan` z kosztów ataków); `_lineSafe` pilnuje linii ewolucyjnych.
3. **Deficyty najpierw**: `_buildSymptoms` wspólne dla diagnozy i kandydatów; `_deficitGain` (waga krytyczności, strukturalna ocena linii ewolucji) i `_rankByDeficit` — #1 i #2 naprawiają najważniejsze deficyty z `diagnoseDeck()`; kandydat nie może wprowadzić nowego poważnego objawu ani obniżyć T1 play (dokładne hipergeometryczne `_t1PlayExact`).
4. **Energia**: nowy deficyt „za mało kopii typu atakującego z linii gwiazdy”; zamiana typ-za-typ przy dokładaniu Energii; obce Pokémony blokowane także w pakietach semantycznych (nowy korzeń tylko z pakietu meta, ≥60% archetypu).
5. **Lab (12-deck-lab.js)**: udział pakietów 28% → 45% przy poważnych deficytach; łagodny prior przesiewu (`labPri`) dla zamian naprawiających deficyt; `explainSwap` podaje „adresuje deficyt…”; usunięta twarda nazwa karty w `labSense` (teraz po efekcie `_S.candy`). `12c-deck-lab-ab.js` to porównywarka A/B talii (bez kolejkowania kandydatów) — bez zmian.
6. Wydajność: memoizacja `_classifyCard`/`_trainerQuality`/`_catalogStamp` (pełny ranking ≈ 0,3 s na talię).

## Testy i bramki CI
`tests/test_deck_lab_v3.mjs`: 14 → 26 testów (1381 asercji): plan Energii, hierarchia cięć, ranking deficytów, T1 play, 0 obcych linii/linie ewolucyjne, `explainSwap`, skan literałów nazw kart z `cards.json` w 12/12c/12d, syntetyczny świat 2026 i **fikcyjna rotacja 2029** (te same niezmienniki, inne nazwy). Kontrola negatywna: nowe testy oblewają na kodzie v3.1.

| bramka | wynik |
|---|---|
| `build.py --target all` + kopia `index.html` | OK |
| `build.py --target pages-live --check` | identyczne |
| `test_deck_lab_v3.mjs` | OK (26 checks, 1381 assertions) |
| `test_deck_lab_v2.mjs` | OK (19 checks) |
| `smoke-load.js` | OK |
| `test_prywatnosc.py` | OK |

Zastrzeżenia: pomiar to Gym-bot lider vs 4 talie; wyniki per talia mają ±5–7 pp; `ragingbolt`/`lucario` bez poprawy; `addCore` gorszy niż v3.1.
