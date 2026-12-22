#!/usr/bin/env python3
"""Issue #2 (zgłoszenie 20261215-193251-e8ec55): animacja ewolucji po cofnięciu na Ławkę.

Przyczyna: gbFx(a, b) porównuje stół przed i po odświeżeniu po kluczu miejsca
("strona:indeks"). Gdy na miejsce Dreepy trafiał inny, już wyewoluowany Pokémon
(np. Dragapult ex), wyglądało to jak ewolucja Dreepy -> Dragapult ex.

Poprawka: ewolucja liczy się tylko wtedy, gdy na tym miejscu stoi ten sam Pokémon
(snapshot ma już stały identyfikator `u` z gbUid). Prawdziwa ewolucja podmienia
kartę w tym samym obiekcie, więc `u` się nie zmienia i animacja działa dalej.

Użycie: py patches/fix-evo-bench-anim.py [ścieżka do HTML, domyślnie index.html]
Skrypt jest idempotentny. Podmiana mieści się w jednej linii, a plik jest czytany
i zapisywany z newline="", więc końce linii (LF lub CRLF) zostają bez zmian.
"""
import sys

OLD = "const ev=o.n!==m.n&&!!m.ev&&"
NEW = "const ev=o.u===m.u&&o.n!==m.n&&!!m.ev&&"


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "index.html"
    with open(path, encoding="utf-8", newline="") as f:
        s = f.read()

    if NEW in s:
        assert s.count(NEW) == 1 and s.count(OLD) == 0, "niespojny stan pliku"
        print("Poprawka jest juz nalozona - bez zmian:", path)
        return

    old, new = OLD, NEW
    assert s.count(old) == 1, "oczekiwano 1 wystapienia, jest %d" % s.count(old)
    s = s.replace(old, new)

    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(s)
    print("Nalozono poprawke:", path)


if __name__ == "__main__":
    main()
