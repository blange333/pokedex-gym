# Karty custom: szablon i instrukcja

Wszystkie własne karty (bossowie, stadiony, przyszłe) robimy tym samym szablonem. Wygląd pochodzi z kart wzorcowych v2 i nie zmieniamy go przy pojedynczej karcie.

## Szybki start

```bash
node tools/karty/karta.mjs moja-karta.json moja-karta.webp   # jedna karta
node tools/karty/karta.mjs --bossowie                        # wszystkie z data/boss-cards.json
node tools/karty/karta.mjs --bossowie fire-3                 # wybrane
node tools/karty/karta.mjs --bossowie --do /tmp/karty         # do innego katalogu (porównanie)
```

Potrzebny jest Playwright (`PW_DIR` = katalog z `node_modules`). Każdy wiersz wyniku ma kończyć się `ok`. „TEKST SIĘ NIE MIEŚCI” = skróć opis. Wzory opisów: `tools/karty/przyklady/`.

## Co jest w szablonie (`tools/karty/`)

| Katalog | Zawartość |
|---|---|
| `plyty/` | czyste ramki 822×1150 z przezroczystym oknem: 10 typów Pokémonów, `Stadium`, `Supporter`, `Item`, `Tool`, `AceSpec`, `Energy` |
| `energie/` | krążki Energii |
| `ilustracje/` | obrazki do okna (Pokémon ok. 686×428, stadion ok. 689×419) |
| `portrety/` | portrety trenerów do medalionu |
| `font/` | czcionki i licencje |
| `karta.mjs` | generator (Node + Playwright): pliki, zrzut, zapis WebP |

Wygląd karty (HTML, CSS, dopasowanie tekstu, lista czcionek) jest w `src/karta-widok.js`. Ten sam moduł działa w przeglądarce: `wstaw(element, karta, zasoby)` rysuje kartę odizolowaną od stylów strony. Zmiana wyglądu = zmiana tylko w tym pliku, potem `node tests/karta-widok.mjs`.

Płyty Darkness, Metal i Colorless są przebarwione z płyty Water, bo nie było dla nich wzorca.

## Rodzaje kart (`typ`)

| Rodzaj | Pola | Przykład w `przyklady/` |
|---|---|---|
| Basic (domyślnie boss) | `typ: "pokemon"` | `pokemon.json` |
| Stage 1, Stage 2 | dodaj `etap` i `ewolucja` | `stage-1.json`, `stage-2.json` |
| Pokémon ex | `odmiana: "ex"` | `pokemon-ex.json` |
| Tera ex | `odmiana: "tera"` | `tera-ex.json` |
| Supporter, Item, Pokémon Tool | `typ: "supporter"`, `"item"`, `"tool"` | tak samo nazwane pliki |
| Technical Machine | `typ: "tm"` i `at[]` | `tm.json` |
| Stadion | `typ: "stadium"` | `stadion.json` |
| ACE SPEC | `typ: "ace"`, `sub: "Item"` albo `"Tool"` | `ace-spec.json` |
| Energia specjalna | `typ: "energy"` | `energia.json` |

`boss: false` zamienia znaczek BOSS na FAN. `zasada` zmienia tekst zasady: dla Pokémona `["Tytuł", "tekst"]`, dla Trenera sam tekst.

## Czcionki (stałe dla wszystkich kart)

- **Nazwa, PŻ, zdolność, atak, obrażenia:** Gillius ADF No2 Condensed Bold.
- **Opisy i podpis poziomu:** Gillius ADF No2 (zwykła, kursywa).
- **Paski „Trained by” i miejsce:** Open Sans.
- **Teksty z polskimi literami:** cała karta przechodzi sama na Cabin, bo Gillius nie ma ą, ę, ł.

Pliki są w repo, więc karta wygląda tak samo na każdym komputerze. Nie podmieniaj ich na systemowe.

## Pola opisu

Pokémon: `n`, `trener`, `miejsce`, `poziom`, `lv`, `hp`, `t`, `ab[]` (`n`, `e`), `at[]` (`n`, `cost[]`, `d`, `e`), `w`, `rc`, `il`, `portret`.
Stadion: `typ: "stadium"`, `n`, `t`, `e`, `lv`, `il`.

- `il` i `portret`: nazwa z `ilustracje/` lub `portrety/` albo ścieżka do pliku.
- W tekście `{R}` `{W}` `{L}` `{G}` `{P}` `{F}` `{D}` `{M}` `{N}` `{C}` zamienia się w symbol.
- Typy: Grass, Fire, Water, Lightning, Psychic, Fighting, Darkness, Metal, Dragon, Colorless.

## Zasady treści

1. **Język:** na karcie wszystko po angielsku. Polski opis (`epl`) idzie do danych i pokazuje się pod kartą.
2. **Nazwa:** `Trener's Pokémon` („Blaine's Magmar”), stadion `Trener's Miejsce`.
3. **Efekty:** używaj zdań z prawdziwych kart, które silnik już rozumie. Nowe zdanie = najpierw test w silniku.
4. **Liczba na obrazku = liczba w danych.** Po zmianie danych wygeneruj obraz od nowa.
5. **Karta ma na dole „Fan-made boss card”.** Nie usuwamy tego.
6. **Nazwa jak na prawdziwej karcie** (np. „Misty's Psyduck”) jest dozwolona, ale klucz `k` musi zaczynać się od `boss-`, inaczej gra weźmie prawdziwą kartę.
7. **ACE SPEC:** jedna na talię. Tekst bierzemy z prawdziwej karty ACE SPEC, zmieniamy nazwę i ilustrację.

## Ilustracje

Styl: czyste anime, wyraźny kontur, 2–3 odcienie cienia, scena w tle. Zęby tylko u Pokémonów, które je mają. Zostaw lewy górny róg spokojny, bo zasłania go medalion.

Prompt do generatora obrazów:

> Clean 1990s TV anime cel illustration of **[Pokémon, poza]** in **[miejsce]**, bold dark outlines, flat colours with two or three shadow tones, official Pokémon design, detailed but uncluttered background, no text, no frame, no border, landscape 8:5.

Stadion: to samo, bez postaci, `empty battle arena with painted court circle, wide shot`.
Portret: `head and shoulders of [trener], plain light grey background, square`.

## Dodanie bossa do Przygody

1. Ilustracja i portret do `tools/karty/ilustracje/<krok>.webp` i `portrety/<krok>.webp`.
2. Wpis w `data/boss-cards.json`: `junior` i `pro` (Wyzwanie), `trainer`, `place`, `art`, `artPro`; stadion ma `card` i `pro`; ACE SPEC jest w `aces` i działa tylko na Wyzwaniu.
3. `node tools/karty/karta.mjs --bossowie <krok>`.
4. Testy: `node tests/bossy-karty.js`, `node tests/bossy-ace.js`, `node tests/bossy-stadiony.js`, `node tests/bossy-walka.mjs`.
5. Pomiar trudności, gdy zmieniasz liczby.

Stadion działa przez pole `bs`: `t` (typ), `wiecej` (obrażenia ataków), `mniej` (obrażenia otrzymywane), `wycofanie` (ujemne: tańsze dla typu `t`; dodatnie: droższe dla pozostałych). Pola można łączyć.
