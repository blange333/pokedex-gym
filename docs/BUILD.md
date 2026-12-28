# Budowanie `index.html` z `src/`

`build.py` (sam Python, bez npm) składa jednoplikową stronę z `src/` według `src/manifest.json`.

| Cel | Co to jest |
|---|---|
| `pages-live` | bajt w bajt obecny `index.html` w tym repo |
| `homelab-live` | bajt w bajt produkcja ~/docker/karty/site/index.html (sha256 cf7533cd…) = staging `gym-cf11-34.html` (Fale 2–3.4, sha256 cc9801e0…) + łatki `fix-trzy-karty` (flaga `fix_trzy`) i `cf11-hold` (w ramach flagi `cf11`; od Fali 3.6 lista `FLOWX.hold` jest pusta). Produkcja serwera = `homelab-live` + `--flaga bot_worker=1 --flaga valnet_b64=1` (sha256 75e1ee74…, = staging Fal 3.5–3.6: łatki 35, 35b, 35c, 36bot, 36atk) |
| `pages` | Pages + poprawka #11 + Konta 2B |
| `homelab` | serwer + poprawki #5, #6, #11 + Konta 2B |
| `pages-cf11` | jak `pages`, z silnikiem CardFlow 1.1 |

```bash
python3 build.py --check                          # oba cele *-live, pages-live musi równać się index.html
python3 build.py --target homelab                 # dist/homelab/index.html
python3 build.py --target homelab --flaga fix_boss=0
```

Flagi: `edytor5` (nowy edytor CardFlow `src/edytor5.js`, trasa `#flow-edit`; tylko cel `homelab`), `strona_testowa` (blokuje wszystkie zapisy do `api/`; wyłączona we wszystkich celach, włączana przez `--flaga strona_testowa=1`), `pages`, `cf11` (silnik CF11, lista wstrzymanych kart `FLOWX.hold` jest teraz pusta), `fix_fossil` (#5, #6), `fix_boss` (#11), `fix_trzy` (Split Bomb, Azurill, Glass Trumpet; zmienia reguły gry; włączona dla `homelab`, `homelab-live`, wyłączona dla `pages*`: decyzja użytkownika), `fix_karty2` (poprawki starego toru: Torrential Pump z „You may shuffle”, Bug's Cannon/Hydro Jet, Guarded Rolling, Thunder bez „also”, Poison Ring Whirlipede, Flip a coin for each Energy, Magical Leaf, Haunt/Furtive Drop jako znaczniki, Fly i pokrewne chronią także przed efektami, tasowanie po pustym szukaniu zdolności; zmienia reguły gry; włączona dla `homelab`, `homelab-live`, wyłączona dla `pages*`), `konta_2b`, `bot_worker` (myślenie bota „trudny” w Web Workerze, #13; `src/js/13b-bot-worker.js`, testy `tests/p8-*.mjs`), `valnet_b64` (VAL_NET jako Base64 int8 + Float64, `tools/valnet_b64.py`), `fix_fossil2` (#16: rodzina Antique * Fossil wg tekstu karty: PŻ, typ, brak wycofania, odporność na Stany Specjalne i odrzucenie z gry tylko, gdy tekst to mówi; włączona dla `homelab` i `homelab-live`, wymusza `fix_fossil`; testy `tests/fossil-scen.js` i `tests/fossil-gry.js`), `edytor4e` (wizualny edytor klocków opisu v2 w #flow, `src/js/cf11/edytor4e.js`; tylko cel `homelab`, zapisuje wyłącznie szkice). W plikach źródłowych dyrektywy zajmują całą linię:

**Strona publiczna = silnik serwera domowego (od 25.12.2026):** `pages-live` ma włączone `cf11`, `fix_fossil2`, `fix_trzy`, `fix_karty2`, `bot_worker`, `valnet_b64`. Zatwierdzone karty CardFlow czyta z `data/card-flows.json`; plik odświeża `python3 tools/karty_cardflow.py ODPOWIEDZ.json`, gdzie wejściem jest odpowiedź serwera gry na `GET /api/card-flows?pelne=1`. `tests/cover-cf11.js` pilnuje, że `homelab-live` i `pages-live` kompilują karty tak samo. Wcześniejsze zdania o wyłączeniu tych flag dla `pages*` dotyczą już tylko celów `pages` i `pages-cf11`.
`/* @if FLAGA */`, `/* @if !FLAGA */`, `/* @else */`, `/* @endif */`, `/* @include ścieżka */`.

- Pliki `src/js/00…17` tworzą jeden wspólny `<script>`: kolejność w manifeście ma znaczenie, nie owijaj ich w IIFE.
- Zmiana wspólna dla obu stron trafia poza `@if`; wtedy cele `*-live` przestają być zgodne z wdrożonymi plikami do czasu wdrożenia.
- Gdy flaga jest włączona na stałe w obu miejscach, usuń ją razem z gałęzią `@else`.

Moduły łatek CF11 Fal 3.0–3.4: `src/js/cf11/f30.js`…`f34.js` (dołączane w `09c-gym-engine.js` po `ls.js`, przed `evolve.js`). Fale 3.5–3.6: `f35c.js` (przed `f34.js`), `f35b.js`, `f35.js`, `f36atk.js` (po `f34.js`) i `f36bot.js` (w części silnika, `@include` w `09c`). Kolejne łatki: nowy plik w `src/js/cf11/` + `@include` w tym miejscu (kolejność = kolejność łańcucha), a zmiany w istniejących liniach przez `@if cf11` / `@else` / `@endif`.

Fale 3.7–4.0: `f37.js`, `f38a.js` (`@include` po `f36atk.js`), `f40.js` i `f39.js` (w tej kolejności, po `f38a.js`, przed `evolve.js`; kolejność jak w stagingu: blok 4.0 przed 3.9), `f38bot.js` (część botowa, `@include` w `09c` obok `f36bot.js`). Bloki `case` silnika (`x37`, `x38`, `x39`, `x40`) i blok `eng` Fali 3.9 są wpisane wprost w `09c-gym-engine.js` w obrębie `@if cf11`; zmiany we wspólnych liniach (Stadiony Spikemuth, Surfing Beach, Prism Tower) są za `@if cf11` / `@else`.

Paczki 41–53 (Fala 2: 1358 z 2147 szkiców, 188 z 257 kart Fali 1 w nowym silniku): `f45.js` po `f35c.js`; `f49.js`, `f44.js`, `f44b.js`, `f48.js`, `f53.js`, `f43.js`, `f43b.js`, `f51.js`, `f42.js`, `f50.js`, `f41.js` po `f40.js`; `f52.js` po `f39.js`. Kolejność ma znaczenie (nakładki `fxCompile`/`fxPre` działają w kolejności bloków w pliku). Bloki `case` i `eng` tych paczek są w `09c-gym-engine.js` pod `@if cf11`, zmiany wspólnych linii pod `@if cf11/@else`. Przełącznik `CF41` (8 kart „według tekstu”) jest domyślnie wyłączony.
