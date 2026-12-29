# Taktyki turniejowe z YouTube (`feat/bot-tactics-yt`)

Dokumentacja wdrożenia **Tor 2 (Część 2)**: katalog 16 taktyk turniejowych Pokémon TCG Standard (2025–2026) wyekstrahowanych z 6 transkryptów YT, mapowanie na flagi `BOTW_DEF` w [`src/js/09c-gym-engine.js`](../src/js/09c-gym-engine.js), narzędzie [`tools/yt-taktyki.py`](../tools/yt-taktyki.py) oraz wyniki sparowanych benchmarków A/B.

## 1. Przeanalizowane materiały YouTube (6 transkryptów)

| Video ID | Tytuł | Metoda / rozmiar |
| --- | --- | --- |
| `KQ-32rHXKM8` | Andrew Hedrick vs Diego Cassiraga — Pokémon TCG Masters Finals \| 2026 Pokémon World Championships | `yt-dlp`, 3416 linii |
| `S6ceZhVQosE` | Edwyn Mesman vs Drew Stephenson — Pokémon TCG Masters Finals \| EUIC 2026 | `yt-dlp`, 5240 linii |
| `MaWHADL2mCg` | Ryuki Okada VS Natalie Millar — Pokémon TCG Masters Finals \| EUIC 2025 | `yt-dlp`, 1332 linii |
| `F8uUDsgWJrY` | Deck Selection and Pult Supremacy with Lucas Xing (Celio's Network) | `yt-dlp`, 1668 linii |
| `_KRdX7IjBeo` | Charizard vs Dragapult — Stuttgart Regional Championships Finals — 2026 Season (AzulGG) | `yt-dlp`, 1100 linii |
| `m6eAjZvYzoo` | My Thoughts on Dragapult Charizard (AzulGG) | `yt-dlp`, 4321 linii |

> Źródła zablokowane HTTP 429 podczas ekstrakcji: `IWA_e9ff_EA` (NAIC 2026 Finals), `Y3Am-zpYB3s` (OmniPoke Dragapult Worlds Spotlight 2025). Uzupełniono przewodnikami webowymi (TCGprotectors, TCGplayer / Reddit Competitive Analysis).

## 2. Katalog 16 reguł taktycznych (`T01`–`T16`)

| ID | Priorytet | Kategoria | Reguła | Status w `09c-gym-engine.js` |
| --- | --- | --- | --- | --- |
| T01 | P0 | disruption | Timing `Iono`/`Judge`/`Unfair Stamp`: premiuj gdy `o.hand >= 5` lub `o.prizes <= 2`; nie marnuj gdy `o.hand <= 2 && o.prizes >= 4`. | **Wdrożone** (`ytIono: 1`, `supBest` + `xItemPlan`) |
| T02 | P0 | gust | Engine sniping: dodatkowa premia w `tgVal` dla silników dobierania/wsparcia na ławce wykrywanych **w 100% strukturalnie** po polach i tekście Zdolności (bez żadnych nazw kart). | **Wdrożone** (`ytEng: 1`, `tgVal` + `ytIsEng`) |
| T03 | P0 | gust | Przegrywając w nagrodach, zachowuj slot Supportera używając itemowego gusta (`Counter Catcher`) zamiast `Boss's Orders`. | Katalog (przyszła iteracja) |
| T04 | P0 | prize_map | Zostawienie rannego 2-nagrodowca pod multi-KO, gdy rywal ma gotowe `Fezandipiti ex` lub `Unfair Stamp`. | Katalog (przyszła iteracja) |
| T05 | P0 | checkmate | Boss Stall / Retreat Lock: bez korzystnego KO i przy `o.hand <= 3` wyciągnij wsparcie bez energii z `rcOf(d) >= 2` (z pominięciem Basiców pod dowolną Zdolnością darmowego wycofania `/Basic Pok[eé]mon in play have no Retreat Cost/i`). | **Wdrożone** (`ytStall: 1`, `gustPlan0`) |
| T06 | P0 | sequencing | Dobieraj zdolnościami zanim przeszukasz talię (topdeck przed Nest/Ultra Ball/Fighting Gong). | Katalog (częściowo już w `botTurn0`) |
| T07 | P1 | prize_map | Deny 2-2-2: przy `o.prizes <= 2` nie dokładaj pasywnych 2-nagrodowych `ex` na ławkę, jeśli nie są potrzebne do ataku/KO (nie blokuje gdy ławka pusta). | **Wdrożone** (`ytDenyEx: 1`, `benchUp`) |
| T08 | P1 | sequencing | Odchudź stół (`Night Stretcher`, ewolucje, energia) przed resetem/odrzuceniem ręki (`Iono`/`Research`). | Katalog (przyszła iteracja) |
| T09 | P1 | bench | Ograniczaj ławkę przeciwko spreadowi (`Dragapult ex`): nie wystawiaj nadmiarowych Basiców `<= 70 HP` bez zdolności i bez ewolucji. | **Wdrożone** (`bSpr: 1`, `benchUp`, `bSprHp: 70`) |
| T10 | P1 | prize_map | Pre-damage math w `spreadV`: ustawiaj cele pod dokładne progi KO w kolejnej turze zamiast losowo po wysokim HP. | Katalog (przyszła iteracja) |
| T11 | P1 | sequencing | Rozkładaj energię na rezerwowego atakującego, gdy Aktywny ma już opłacony atak nieskalujący się od nadmiarowej energii. | Katalog (przyszła iteracja) |
| T12 | P1 | bench | Zostawiaj wolny slot na ławce w midgame pod sytuacyjne Basici (`Fezandipiti ex`, `Bloodmoon Ursaluna ex`, `Latias ex`, `Hawlucha`). | Katalog (przyszła iteracja) |
| T13 | P1 | checkmate | Timing `Cursed Blast` (`Dusclops`/`Dusknoir`): nie oddawaj przedostatniej nagrody bez zamknięcia, zakłócenia ręki lub odpowiedzi na bombę rywala. | Katalog (przyszła iteracja) |
| T14 | P1 | gust | Oszczędzaj ostatniego `Boss's Orders` i `Jet Energy` na końcówkę. | Katalog (częściowo `bossSave`) |
| T15 | P2 | disruption | Utrzymuj Item Lock (`Budew` / `Itchy Pollen`) o turę dłużej we wczesnej grze. | Katalog (przyszła iteracja) |
| T16 | P2 | checkmate | Podwójne zamknięcie w endgame: okno `Briar` przy `o.prizes === 2` oraz gra na deck-out przy `o.deck <= 4`. | Katalog (przyszła iteracja) |

### Szczegóły implementacji w `src/js/09c-gym-engine.js`

- Wszystkie 5 parametrów znajduje się w `BOTW_DEF` i domyślnie ma wartość `1`:
  `bSpr:1, ..., ytIono:1, ytEng:1, ytStall:1, ytDenyEx:1`.
- W obecnym zbiorze `data/cards.json` aktywnymi kartami disruption są m.in. `Judge` (`_S.draw.both`), `Unfair Stamp` (`_S.ustamp`) oraz `Team Rocket's Archer` (`_S.ustamp`); reguła `ytIono` jest **w 100% strukturalna** (flaga `D.both` lub wzorzec tasowania rąk obu graczy bez `D.harl`, zero sztywnych nazw kart).
- `ytIsEng(c)` jest **w 100% strukturalne i odporne na każdą przyszłą rotację** (ZERO nazw konkretnych kart): wykrywa silniki na Ławce po polach `c._S` (`abDraw`, `abSearch`, `abAcc`, `abFreeRc` oraz istniejące role `draw`/`search`/`tutor`/`accel`/`adrena`/`lunar`/`skyline`), `c._roles` (`draw`, `searchP`, `accel`) i tekście Zdolności (`c._sup`, fallback `c.ab` dla `ty === "Ability"`): dobieranie, wyszukiwanie w talii, przegląd wierzchu talii na rękę, akceleracja Energii oraz darmowe wycofanie drużyny.
- `ytStall` sprawdza darmowe wycofanie Basiców strukturalnie (`S.abFreeRc`, `S.skyline` lub `/Basic Pok[eé]mon in play have no Retreat Cost/i` w tekście Zdolności dowolnego Pokémona rywala na stole).
- Testy jednostkowe: [`tests/test_bot_tactics_yt.mjs`](../tests/test_bot_tactics_yt.mjs) — **12/12 testów OK, 0 błędów JS** (deterministyczna weryfikacja `ytIono`, `ytEng`, `ytStall`, `ytDenyEx`, `bSpr`, test odporności na rotację 2028 dla fikcyjnych kart `Chrono Owl ex` i `Gravity Field Mon` oraz strażnik braku sztywnych nazw kart z 2026 r. w kodzie `yt*`).
- Zgodność przy wyłączonych flagach (`ytIono:0, ytEng:0, ytStall:0, ytDenyEx:0, bSpr:0`): `pages-live` vs `origin/main:index.html` (`tests/boty-node.js zgodne`, `n=100`) = **100/100 identycznych partii, `bledy: [0,0]`**.

## 3. Użycie narzędzia `tools/yt-taktyki.py`

Skrypt nie ma zewnętrznych zależności (stdlib Python 3). Pobiera angielskie napisy z `captionTracks` strony YouTube, a przy braku/limitach używa fallbacku `yt-dlp` (z `PATH` lub `/tmp/yt-dlp`):

```bash
python3 tools/yt-taktyki.py KQ-32rHXKM8 "https://www.youtube.com/watch?v=S6ceZhVQosE"
python3 tools/yt-taktyki.py --out-dir ~/lab/yt-tactics/transcripts --delay 2.0 _KRdX7IjBeo
```

Opcje:
- `videos` — jeden lub więcej 11-znakowych ID filmów albo pełnych URL-i YouTube.
- `--out-dir` — katalog wyjściowy (domyślnie `~/lab/yt-tactics/transcripts`).
- `--delay` — opóźnienie między filmami w sekundach (domyślnie `1.5`).

## 4. Wyniki sparowanego benchmarku A/B (`tests/boty-node.js ab`)

Środowisko: `dist/homelab/index.html`, Node `v22.23.5`, `watki: 1` pod `flock -w 300 /tmp/n100-heavy.lock`, poziom `trudny` (`sqV:2` + `sqFix:1` + `sqStrat:1` + `evV:2` + `vnV:1`).
Bazą `B` (o ile nie podano inaczej) jest `{"lvl":"trudny","W":{"ytIono":0,"ytEng":0,"ytStall":0,"ytDenyEx":0,"bSpr":0}}`.

| Porównanie (A vs B) | Partii (pary) | Pary różne | `A_wygrywa` | `CI95` (spar.) | `zysk_pp` | `p_val` | Błędy | Czas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Wszystkie 5 (`all5`) vs `all-off`** | 120 (60) | 7 | **52.5%** | ±4.3% | **+2.50** | 0.2557 | 0 | 15 s |
| **Wszystkie 5 (`all5`) vs `all-off`** | 240 (120) | 15 | **51.2%** | ±3.2% | **+1.25** | 0.4393 | 0 | 27 s |
| Tylko `ytIono:1` vs `all-off` | 120 (60) | 6 | 51.7% | ±4.0% | +1.67 | 0.4155 | 0 | 15 s |
| Tylko `ytEng:1` vs `all-off` | 120 (60) | 1 | 49.2% | ±1.6% | -0.83 | 0.3173 | 0 | 15 s |
| Tylko `ytEng:1` vs `all-off` | 240 (120) | 2 | 49.2% | ±1.2% | -0.83 | 0.1556 | 0 | 28 s |
| `all5` vs `noEng` (`ytEng:0`) | 240 (120) | 0 | 50.0% | ±0.0% | 0.00 | 1.0000 | 0 | 27 s |
| Tylko `ytStall:1` vs `all-off` | 120 (60) | 0 | 50.0% | ±0.0% | 0.00 | 1.0000 | 0 | 15 s |
| Tylko `ytDenyEx:1` vs `all-off` | 120 (60) | 0 | 50.0% | ±0.0% | 0.00 | 1.0000 | 0 | 15 s |
| Tylko `bSpr:1` vs `all-off` | 120 (60) | 0 | 50.0% | ±0.0% | 0.00 | 1.0000 | 0 | 15 s |

Wyniki per talia dla `all5 vs all-off`:
- `n=120`: `dragapult 81.3%`, `alakazam 83.3%`, `lucario-mega 68.8%`, `excadrill-mega 66.7%`, `rayquaza-mega 56.3%`, `ogerpon 50.0%`, `kangaskhan-mega 50.0%`, `zoroark 37.5%`, `slowking 18.8%`, `honchkrow 16.7%`.
- `n=240`: `dragapult 75.0%`, `lucario-mega 63.6%`, `rayquaza-mega 63.6%`, `kangaskhan-mega 59.1%`, `alakazam 59.1%`, `excadrill-mega 54.5%`, `ogerpon 53.1%`, `zoroark 36.4%`, `slowking 22.7%`, `honchkrow 13.6%`.

### Wnioski

1. Zestaw 5 taktyk (`all5`) poprawia wynik względem bazy zarówno przy `n=120` (`+2.50 pp`) jak i `n=240` (`+1.25 pp`), ale przy małej liczbie różniących się par (`7/60` i `15/120`) przewaga nie osiąga jeszcze istotności statystycznej (`p=0.2557` i `p=0.4393`).
2. Głównym źródłem różnicy w obecnej 10-taliowej mecie jest `ytIono` (`+1.67 pp`, `6/60` różnych par).
3. `ytEng` solo różniło wynik jedynie w `2/120` parach (`-0.83 pp`, `p=0.1556` — nieistotne), a w obecności pozostałych 4 flag (`all5 vs noEng`, `n=240`) wynik był identyczny (`50.0%`, `0` różnych par). Wszystkie 5 flag pozostaje domyślnie włączonych (`1`), bo zestaw łącznie nie szkodzi i wypada dodatnio (`+1.25 pp` przy `n=240`), a każdą z nich można niezależnie wyłączyć przez `W`.
4. `ytStall`, `ytDenyEx` i `bSpr` są sytuacyjnymi zabezpieczeniami (w aktualnej próbce `n=120` neutralne: `0.00 pp`, `0` różnych par); ich poprawne działanie zostało potwierdzone deterministycznie w `tests/test_bot_tactics_yt.mjs`.
