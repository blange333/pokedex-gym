# RAPORT — Deck Lab v3.3 (branch `feat/deck-lab-v3-3`, baza `9f4fc98` = v3.2)

Zero `git push`, zero zmian w `main`, na produkcji (`:10005`, Cloudflare), w kolejce LANGE, w `09c-gym-engine.js` i `08a-*.js`. Kod: `src/js/12d-deck-lab-v3.js` (plik to `12d-deck-lab-v3.js`, nie `12d-deck-lab-diag.js`), test: `tests/test_deck_lab_v3.mjs`, benchmark: `bench_v32.mjs` (+ tryb `--userdeck`). Konfiguracja pomiaru jak w v3.2: 8 talii × 100 par × 4 rywali = 400 partii na talię, ziarna `424242` i `777`, 1 wątek, przez `run_bench.sh` (straż zasobów + flock).

**Wynik w skrócie: kryterium sukcesu NIE zostało w pełni spełnione.** `lucario` wyraźnie lepsze, 0 obcych linii / 0 ACE / 0 zepsutych linii / 0 nazw kart, ale średnia Δ to +7,8 pp (cel ≥ +8,5), `ragingbolt` dalej lekko ujemny (cel ≥ 0), `addCore` 46/54 (cel ≥ 62/70 — patrz niżej).

## Co zrobiono (0 nazw kart)
1. **Próg pewności (`packageMutants`, `_confidenceThreshold`)**: po rankingu odrzucane są zamiany o `defScore` poniżej progu. Próg = 6 gdy talia ma krytyczny deficyt (waga ≥ 5,5: brak typu Energii, rozbita linia, brak akceleracji…), 10 gdy takiego nie ma („prawie zbalansowana”). Wynik ma flagę `.balanced`. Nowe `LABV3.balanceVerdict(keys)` + linijka „✅ Talia wygląda na zbalansowaną” w `diagnoseHtml`. Wyłączalne: `{confidence:false}`. Łańcuch top-1 zatrzymuje się sam (lucario: 2 zamiast 5 zmian, crustle 2, zoroark 3, rayquaza 3, alakazam 4).
2. **Plan Energii dla Basic-ex Turbo**: nowy deficyt `low_accel` (atak głównego Pokémona skaluje się Energią, a w talii < 4 kart akceleracji Energii — rozpoznawane z tekstu efektu `ENERGY_ACCEL_RE`, bez nazw), pakiet semantyczny `energy_accel`, ochrona: w talii z atakiem skalowanym Energią Energię wolno tylko zamieniać typ-za-typ (nigdy na Trenera), limit spadku ≤ 2.
3. **Odzysk `addCore`**: kandydaci niosą `archScore` (stopień obecności kart w archetypie z mety); w `_rankByDeficit` przy kilku kandydatach naprawiających ten sam deficyt (wynik w 30% najlepszego, T1 play nie gorszy niż −0,5 pp) wygrywa ten z kartami rdzenia archetypu; lekka korekta także w reszcie rankingu.

## Wyniki winrate (Δ pp względem talii bazowej)
Kolumny v3.1/v3.2 przepisane z `RAPORT-DECKLAB-V32.md` (ten sam pomiar i ziarna; v3.2 nie był puszczany ponownie). Wiersz „śr. ziaren”.

| talia | przed (s1/s2) | v3.1 | v3.2 s1 | v3.2 s2 | **v3.2** | v3.3 s1 | v3.3 s2 | **v3.3** | zmian | ±95% s1/s2 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| dragapult-noob | 16.5/17.8 | +26.0 | +19.3 | +18.9 | +19.1 | +18.2 | +18.1 | **+18.1** | 5 | ±6/±6.5 |
| lucario-noob | 77.8/80.1 | -5.7 | -5.2 | -10.7 | -7.9 | -0.8 | -4.5 | **-2.6** | 2 | ±4.9/±4.1 |
| zoroark-noob | 14.7/15.7 | +4.4 | +7.0 | +4.9 | +6.0 | +5.0 | +5.0 | **+5.0** | 3 | ±5.5/±5.4 |
| alakazam-noob | 24.3/23.9 | +21.0 | +27.7 | +23.0 | +25.4 | +20.8 | +23.6 | **+22.2** | 4 | ±7/±7.1 |
| rayquaza-noob | 26.4/18.5 | +9.3 | +6.3 | +17.9 | +12.1 | +14.0 | +23.9 | **+18.9** | 3 | ±6.8/±6 |
| talonflame-noob | 30.8/34.4 | -16.1 | +5.1 | -2.1 | +1.5 | +7.2 | -2.4 | **+2.4** | 5 | ±6.6/±6.6 |
| crustle-noob | 55.8/53.0 | -6.0 | +4.4 | +3.2 | +3.8 | +0.2 | -1.8 | **-0.8** | 2 | ±6.5/±6.4 |
| ragingbolt-noob | 21.3/22.1 | -3.1 | -0.2 | -3.2 | -1.7 | -0.9 | -1.3 | **-1.1** | 5 | ±4.5/±5 |
| **średnia** | | +3.7 | +8.0 | +6.5 | **+7.3** | +7.96 | +7.58 | **+7.8** | | |

## Uczciwa ocena względem kryteriów
- **Średnia Δ ≥ +8,5 — NIE** (+7,8; v3.2 +7,3). Różnica +0,5 pp jest w granicach szumu (±5–7 pp na talię, ok. ±2 pp na średniej z 8 talii) — nie twierdzę poprawy średniej.
- **lucario poprawione — TAK** (−7,9 → −2,6; w ziarnie 1 −0,8). Nadal nie ≥ 0: pierwsza zamiana (gust) sama w pomiarach pojedynczych dawała ok. −7 ±6, więc reszta szkody to prawdopodobnie nie próg, tylko wartość gustu dla silnej talii — nie rozwiązane.
- **ragingbolt ≥ 0 — NIE** (−1,1). Diagnoza z pomiarów pojedynczych kandydatów (n=60–80): szkodziły zamiany „Energia → Supporter szukający” (−5…−7 pp) — to usunięte (Energia tylko typ-za-typ), akceleracja i gust dawały +1…+4. Mimo to łańcuch 5 zmian nie wyszedł na plus (różnica w granicach szumu ±4,5); nie wiem, czy brakuje jeszcze czegoś strukturalnego, czy talia po prostu ma sufit ~21% przy tych 5 zmianach.
- **crustle, talonflame pogorszone względem v3.2 po średniej** (+3,8 → −0,8; +1,5 → +2,4 — talonflame lekko lepsze, crustle gorsze): próg obciął im kroki 3–5; w granicach szumu, ale możliwe, że część tych zamian faktycznie pomagała.
- **addCore ≥ 62/70 — NIE w wartościach bezwzględnych:** 46/54 (85%; v3.2 50/70 = 71%, v3.1 68/77 = 88%). Próg pewności zmniejszył liczbę zamian (54 dodane karty zamiast 70), więc licznik 62 jest nieosiągalny; odsetek rdzenia wzrósł z 71% do 85%. Jedynie dragapult 9/10 (v3.2 7/10), zoroark 4/5 (v3.2 4/7).
- `dragapult` +18,1 (v3.2 +19,1, v3.1 +26,0) — **nie odzyskano** wyniku v3.1; `zoroark` +5,0 (v3.2 +6,0) — bez poprawy. Przy obecnej konfiguracji tie-break rdzenia poprawił metrykę `addCore`, ale nie przełożył się na winrate.
- **0 obcych linii, 0 wyrzuconych ACE SPEC, 0 zepsutych linii ewolucyjnych** (oba ziarna), T1 play średnio 73,8% (v3.2 74,7; przed Labem 69,6). 0 nazw kart w kodzie (test skanu literałów = 0).

## Talia użytkownika „Slowborys” (odczyt eksportu partii, 60 kart, tylko diagnoza)
`bench_v32.mjs --userdeck=<plik>`; gwiazda wybrana heurystycznie (ex o największym HP → Lillie's Clefairy ex, może nie być prawdziwym głównym atakującym). Objawy bazy: `low_basics`, `low_gust` (1 karta gustu), `low_protect`; Energii tylko 9, T1 play 72,3%, brak martwych kart/linii.
- **v3.3 proponuje 1 zmianę i kończy** („zbalansowana”): −1 Energy Search, +1 Boss's Orders (gust 1→2, def 10,2). Sim 400 partii: 10,6% → 10,4% (−0,2 pp ±3) — czyli Lab nie znalazł strukturalnej naprawy; niski winrate (~10%) to kwestia archetypu/planu gry, nie deficytów, które Lab potrafi wykryć.
- Bez progu (`--noconf`) następne kroki to: (2) −Energy Search, −Jacinthe → +2 Lillie's Determination (def 0), (3) −2 Prism Tower → +2 Mist Energy (def 3,6, naprawia `low_protect`), (4–5) −Academy at Night/Prism Tower → +2 Ultra Ball (def 0) — próg słusznie je odrzuca jako marginalne.
- Uwaga: nazwy kart występują tylko w wyniku diagnozy, nie w kodzie.

## Testy i bramki CI
`tests/test_deck_lab_v3.mjs`: 26 → 33 checks (1502 asercji). Nowe (każde w 2 światach: syntetycznym 2026 i fikcyjnej rotacji 2029): próg pewności (łańcuch top-1 zatrzymuje się, talia po łańcuchu oceniona jako zbalansowana, słaba talia nie), plan turbo (diagnoza `low_accel`, karta akceleracji w top-3, Energia ≥ baza−2), tie-break rdzenia archetypu; oraz skan 0 nazw kart. Starsze testy legalności/ACE/itp. (sprzed v3.2) dostały `confidence:false`, bo dawały <5 mutantów na zbalansowanych taliach z Limitless.

| bramka | wynik |
|---|---|
| `build.py --target all` + kopia `index.html` | OK |
| `build.py --target pages-live --check` | identyczne |
| `test_deck_lab_v3.mjs` | OK (33 checks, 1502 assertions) |
| `test_deck_lab_v2.mjs` | OK (19 checks) |
| `smoke-load.js` | OK |
| `test_prywatnosc.py` | OK |

## Zastrzeżenia
- Pomiar: Gym-bot poziomu lider vs 4 najpopularniejsze talie; wyniki na talię ±5–7 pp, ostatnie strojenie (tylko jeden pełny przebieg końcowy obu ziaren) mogło się nakładać na szum; pierwszy przebieg v3.3 (próg bez wariantu turbo-energii) dał +7,74/+8,39 (śr. +8,07) — różnica między wariantami jest szumem.
- Wartości v3.1/v3.2 z poprzedniego raportu, nie z ponownego uruchomienia.
- Produkcja, `main` i zdalne repo nietknięte; commit tylko lokalny.
