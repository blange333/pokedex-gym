# Budowanie `index.html` z `src/`

`build.py` (sam Python, bez npm) składa jednoplikową stronę z `src/` według `src/manifest.json`.

| Cel | Co to jest |
|---|---|
| `pages-live` | bajt w bajt obecny `index.html` w tym repo |
| `homelab-live` | bajt w bajt produkcja ~/docker/karty/site/index.html (sha256 cf7533cd…) = staging `gym-cf11-34.html` (Fale 2–3.4, sha256 cc9801e0…) + łatki `fix-trzy-karty` (flaga `fix_trzy`) i `cf11-hold` (w ramach flagi `cf11`) |
| `pages` | Pages + poprawka #11 + Konta 2B |
| `homelab` | serwer + poprawki #5, #6, #11 + Konta 2B |
| `pages-cf11` | jak `pages`, z silnikiem CardFlow 1.1 |

```bash
python3 build.py --check                          # oba cele *-live, pages-live musi równać się index.html
python3 build.py --target homelab                 # dist/homelab/index.html
python3 build.py --target homelab --flaga fix_boss=0
```

Flagi: `pages`, `cf11` (silnik CF11, w tym lista wstrzymanych kart `cf11-hold` w `FLOWX.compile`), `fix_fossil` (#5, #6), `fix_boss` (#11), `fix_trzy` (Split Bomb, Azurill, Glass Trumpet; zmienia reguły gry; włączona dla `homelab`, `homelab-live`, wyłączona dla `pages*`: decyzja użytkownika), `konta_2b`, `bot_worker` (myślenie bota „trudny” w Web Workerze, #13; `src/js/13b-bot-worker.js`, testy `tests/p8-*.mjs`), `valnet_b64` (VAL_NET jako Base64 int8 + Float64, `tools/valnet_b64.py`). W plikach źródłowych dyrektywy zajmują całą linię:
`/* @if FLAGA */`, `/* @if !FLAGA */`, `/* @else */`, `/* @endif */`, `/* @include ścieżka */`.

- Pliki `src/js/00…17` tworzą jeden wspólny `<script>`: kolejność w manifeście ma znaczenie, nie owijaj ich w IIFE.
- Zmiana wspólna dla obu stron trafia poza `@if`; wtedy cele `*-live` przestają być zgodne z wdrożonymi plikami do czasu wdrożenia.
- Gdy flaga jest włączona na stałe w obu miejscach, usuń ją razem z gałęzią `@else`.

Moduły łatek CF11 Fal 3.0–3.4: `src/js/cf11/f30.js`…`f34.js` (dołączane w `09c-gym-engine.js` po `ls.js`, przed `evolve.js`). Kolejne łatki 35a–c: nowy plik `src/js/cf11/f35a.js` + `@include` w tym miejscu (kolejność = kolejność łańcucha), a zmiany w istniejących liniach przez `@if cf11` / `@else` / `@endif`.
