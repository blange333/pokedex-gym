#!/usr/bin/env python3
"""Issue #5 (zgłoszenie pages-2026-12-15-46): Stadion Fossil Quarry.

Tekst karty: "Once during each player's turn, that player may search their deck for up to 2
Item cards that have "Antique" in their name and put them onto their Bench. Then, that player
shuffles their deck."

WYMAGA wcześniejszego nałożenia patches/fix-fossil-items.py (Issue #6): bez niego skamieliny
nie potrafią być Pokémonami w grze, więc Stadion nie miałby czego położyć. Skrypt to sprawdza.

Rozwiązanie: akcja Stadionu dla gracza (raz na turę, do 2 skamielin z talii, tyle ile jest
miejsca na Ławce, potem tasowanie) i to samo dla bota. Bot bierze tylko skamieliny, których
ewolucję ma w talii, a przy pustej Ławce dowolne.

Partie bez tego Stadionu: bez zmian i bez dodatkowych losowań.

Użycie: py patches/fix-fossil-quarry.py [ścieżka do HTML, domyślnie index.html]
Skrypt jest idempotentny. Wszystkie podmiany mieszczą się w jednej linii, a plik jest czytany
i zapisywany z newline="", więc końce linii (LF lub CRLF) zostają bez zmian.
"""
import sys

REQUIRES = "/* issue-6: skamieliny */"
MARK = "/* issue-5: Fossil Quarry */"

PAIRS = [
    # 1. Stadion obsługiwany (znika dopisek w logu)
    ('Postwick|Full Metal Lab)$/.test(n); }',
     'Postwick|Full Metal Lab|Fossil Quarry)$/.test(n); }'),
    # 2. warunek, wykonanie i użycie przez bota
    ('function factUse(p){',
     MARK + ' function fqOk(p){ return stadIs("Fossil Quarry")&&p.fosQ!==T&&p.bench.length<benchMax(p)&&p.deck.some(isFos); } '
     'function fqDo(p,cs,who){ p.fosQ=T; const put1=[]; for(const c of cs.slice(0,2)){ const i=p.deck.indexOf(c); if(i<0||p.bench.length>=benchMax(p)) continue; p.deck.splice(i,1); p.bench.push(put(p,c)); put1.push(c); } '
     'shuffleArr(p.deck,r); lg&&lg(`${who}: Fossil Quarry – ${put1.length?`na Ławkę: ${put1.map(nm).join(", ")}`:"nic nie bierze z talii"}.`); } '
     'function fqUse(p){ if(!fqOk(p)) return; const cs=[]; for(const c of p.deck) if(isFos(c)&&cs.length<2&&(!p.bench.length&&!cs.length||p.S.list.some(x=>x&&x.ev===c.n)&&all(p).filter(g=>g.c.n===c.n).length+cs.filter(x=>x.n===c.n).length<2)) cs.push(c); if(cs.length) fqDo(p,cs,esc(p.name)); } '
     'function factUse(p){'),
    # 3. akcja gracza
    ('if(stadIs("Academy at Night")&&p.acad!==T&&p.hand.some(Boolean)) L.push({k:"academyS"',
     'if(fqOk(p)) L.push({k:"fossilQ",stad:1,label:"Fossil Quarry: do 2 skamielin (Antique) z talii na Ławkę"}); '
     'if(stadIs("Academy at Night")&&p.acad!==T&&p.hand.some(Boolean)) L.push({k:"academyS"'),
    ('else if(a.k==="factory"){',
     'else if(a.k==="fossilQ"){ const n=Math.min(2,benchMax(p)-p.bench.length); pick(`Fossil Quarry: wybierz do ${n} skamielin na Ławkę`,p.deck.filter(isFos).map(c=>({c})),0,n,sel=>fqDo(p,sel.map(x=>x.c),"Ty")); } '
     'else if(a.k==="factory"){'),
    # 4. tura bota
    ('()=>factUse(p),', '()=>factUse(p),()=>fqUse(p),'),
]


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "index.html"
    with open(path, encoding="utf-8", newline="") as f:
        s = f.read()

    assert s.count(REQUIRES) == 1, "najpierw naloz patches/fix-fossil-items.py (Issue 6)"

    if MARK in s:
        assert s.count(MARK) == 1, "niespojny stan pliku"
        for _, new in PAIRS:
            assert s.count(new) == 1, "poprawka nalozona czesciowo: " + ascii(new[:70])
        print("Poprawka jest juz nalozona - bez zmian:", path)
        return

    for old, new in PAIRS:
        assert s.count(old) == 1, "oczekiwano 1 wystapienia, jest %d: %s" % (s.count(old), ascii(old[:70]))
        s = s.replace(old, new)

    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(s)
    print("Nalozono poprawke:", path)


if __name__ == "__main__":
    main()
