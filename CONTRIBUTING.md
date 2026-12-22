# Jak współpracować w `blange333/pokedex-gym`

Repozytorium hostuje wersję **GitHub Pages** aplikacji **Pokédex + Gym** oraz dokumentację, makiety UI i propozycje łatek.

## Przepływ pracy
1. **Zacznij od Issue** i oznacz je odpowiednią etykietą:
   - `agent-ready` — jasne zadanie gotowe do wykonania,
   - `in-progress` — aktualnie robione,
   - `needs-lab-test` — gotowe do weryfikacji na stagingu (`langesrv`),
   - `blocked` — czeka na decyzję lub brakujące dane,
   - `ui-redesign` — makiety i zmiany wizualne.
2. **Pracuj zawsze na osobnym branchu** (np. `docs/...`, `ui/...`, `fix/...`). Gałąź `main` jest chroniona i wymaga **Pull Requestu**.
3. **Gdzie wrzucać pliki:**
   - `docs/mockups/modern/` — makiety nowoczesnego UI (jasna / ciemna skórka),
   - `docs/mockups/retro/` — makiety skórki Retro (`[data-skin="gb"]`),
   - `docs/mockups/badges/` — propozycje odznak, avatarów i ikon,
   - `patches/` — idempotentne łatki / szkice zmian do zintegrowania z głównym repo na serwerze `langesrv`.
4. **Nie edytuj ręcznie `index.html` ani `data/`** — te pliki są generowane automatycznie z `make_pages.py` i synchronizowane przez `rsync` (pliki `CLAUDE.md`, `CONTRIBUTING.md`, `docs/` i `patches/` są wykluczone z `--delete`).

## Czego nie wrzucać
- Żadnych tokenów API, kluczy SSH, haseł ani kodów dostępu (`X-Kod`).
- Żadnych prywatnych plików taktyki botów (`bot-taktyki`) ani lokalnych backupów.

## Checklist przed PR
- [ ] Zmiana dotyczy tylko właściwych plików (nie nadpisuje `index.html`/`data/` bez uzgodnienia).
- [ ] Brak sekretów i danych osobowych w diffie.
- [ ] Dla zmian UI: podgląd / opis zachowania na `360×740` (telefon) i desktopie w 3 skórkach (jasna, ciemna, Retro).
- [ ] Dla zmian logiki w `patches/`: opis jak odtworzyć i jakie testy (`boty.sh zgodne`, Playwright) są wymagane.
