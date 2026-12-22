#!/usr/bin/env python3
"""Issue #6 (zgłoszenie pages-2026-12-15-48): skamieliny Antique ... Fossil wchodzą na Ławkę.

Tekst karty: "Play this card as if it were a 60-HP Basic {C} Pokémon. This card can't be
affected by any Special Conditions and can't retreat. At any time during your turn, you may
discard this card from play."

Rozwiązanie: karta zostaje tym samym obiektem przez całą partię, a jej pola (rodzaj, stopień,
PŻ, typ) zależą od miejsca: w grze to Pokémon Basic {C} 60 PŻ, a w ręce, talii, nagrodach, na
kupce odrzuconych i pod ewolucją to Item. Dzięki temu nokaut, powrót na rękę czy cofnięcie
ewolucji nie wymagają osobnej obsługi. Rozpoznawanie idzie po tekście karty, więc działa dla
wszystkich 7 skamielin z bazy.

Partie bez skamielin: żadna nowa ścieżka się nie włącza i nie ma dodatkowych losowań.

Użycie: py patches/fix-fossil-items.py [ścieżka do HTML, domyślnie index.html]
Skrypt jest idempotentny. Wszystkie podmiany mieszczą się w jednej linii, a plik jest czytany
i zapisywany z newline="", więc końce linii (LF lub CRLF) zostają bez zmian.
"""
import sys

MARK = "/* issue-6: skamieliny */"

PAIRS = [
    # 1. karta-skamielina: pola zależne od tego, czy karta jest w grze
    ('const P=[mk(A,0),mk(B,1)];',
     'const P=[mk(A,0),mk(B,1)]; ' + MARK + ' let FOSP=null; const isFos=c=>!!c&&c._fos===1, '
     'fosIn=c=>c===FOSP||P.some(q=>q.act&&q.act.c===c||q.bench.some(g=>g.c===c)); '
     'for(const q of P) for(const c of q.deck){ const m=c&&c.c==="T"&&c.sub==="Item"&&(c.e||"").match(/^Play this card as if it were a (\\d+)-HP Basic \\{C\\} Pokémon/i); if(!m) continue; '
     'Object.defineProperty(c,"_fos",{value:1}); '
     'for(const [k,on,off] of [["c","P","T"],["sub","Basic","Item"],["stage","Basic",undefined],["hp",+m[1],undefined],["t",["Colorless"],undefined],["rc",0,undefined],["_S",{},c._S||{}],["_sup","",c._sup||""]]) '
     'Object.defineProperty(c,k,{enumerable:true,configurable:true,get:()=>fosIn(c)?on:off}); }'),
    # 2. wejście do gry (FOSP: karta liczy się jako Pokémon już w chwili kładzenia, np. dla Risky Ruins)
    ('const put=(p,c)=>riskyR({c,att:[],e:[],dmg:0,in:T,ev:-1,tool:null,rest:-1,owner:p,st:{sp:null,poison:false,burn:false,parT:-1}});',
     'const put=(p,c)=>{ FOSP=isFos(c)?c:null; try{ return riskyR({c,att:[],e:[],dmg:0,in:T,ev:-1,tool:null,rest:-1,owner:p,st:{sp:null,poison:false,burn:false,parT:-1}}); } finally{ FOSP=null; } };'),
    # 3. brak Warunków Specjalnych
    ('function bubbly(f){ return !!f&&',
     'function bubbly(f){ return !!f&&isFos(f.c)||!!f&&'),
    # 4. brak wycofania (gracz) i odrzucenie z gry w swojej turze
    ('if(p.act&&p.bench.length&&p.ret!==T&&canAct(p.act)&&!RUL.cant("retreat",{tp:p,tf:p.act})&&',
     'if(all(p).length>1) for(const f of all(p)) if(isFos(f.c)) L.push({k:"fossil",f,label:`Odrzuć z gry ${W(f)}`}); '
     'if(p.act&&!isFos(p.act.c)&&p.bench.length&&p.ret!==T&&canAct(p.act)&&!RUL.cant("retreat",{tp:p,tf:p.act})&&'),
    ('else if(a.k==="retreat"){ const cost=rcOf(p.act);',
     'else if(a.k==="fossil") fosOut(p,a.f,"Ty"); else if(a.k==="retreat"){ const cost=rcOf(p.act);'),
    # 5. zagranie z ręki na Ławkę (dalej jest Itemem, więc blokady Itemów działają)
    ('if(c.sub==="Item"&&p.noItem!==T&&!ocean(p)&&!gaze(p)){ if(c._S.candy)',
     'if(isFos(c)){ if(p.noItem!==T&&!ocean(p)&&!gaze(p)&&p.bench.length<benchMax(p)) L.push({k:"bench",hi,label:`${c.n} na Ławkę`}); } '
     'else if(c.sub==="Item"&&p.noItem!==T&&!ocean(p)&&!gaze(p)){ if(c._S.candy)'),
    # 6. bot: nie wycofuje skamieliny, tylko ją odrzuca, gdy z Ławki może wejść ktoś, kto zaatakuje
    ('function retreat(p,o){ if(p.ret===T',
     'function fosOut(p,f,who){ lg&&lg(`${who}: ${nm(f.c)} odrzucony z gry.`); if(f===p.act) p.act=null; else p.bench.splice(p.bench.indexOf(f),1); p.discard.push(f.c,...(f.under||[]),...f.att); if(f.tool) p.discard.push(f.tool); } '
     'function retreat(p,o){ if(p.act&&isFos(p.act.c)){ if(p.bench.some(g=>!isFos(g.c)&&(bestAtk(g,p,o)||{x:0}).x>0)){ fosOut(p,p.act,esc(p.name)); promote(p,o); } return; } if(p.ret===T'),
    # 7. bot: kładzie skamielinę, gdy talia ma jej ewolucję albo Ławka jest pusta
    ('for(const c of p.hand.slice()){ if(!c||c.c!=="T"||c.sub!=="Item") continue; try{',
     'for(const c of p.hand.slice()){ if(!c||c.c!=="T"||c.sub!=="Item") continue; '
     'if(isFos(c)){ if(p.bench.length<benchMax(p)&&(!p.bench.length||p.S.list.some(x=>x&&x.ev===c.n)&&all(p).filter(g=>g.c.n===c.n).length<2)){ p.hand.splice(p.hand.indexOf(c),1); p.bench.push(put(p,c)); used=true; lg&&lg(`${esc(p.name)}: ${nm(c)} na Ławkę.`); break; } continue; } try{'),
    # 8. nokaut: typ {C} czytany już po zejściu karty z gry
    ('STAD.c.n==="Legendary Summit"&&(f.c.t||[]).includes("Colorless")',
     'STAD.c.n==="Legendary Summit"&&(isFos(f.c)||(f.c.t||[]).includes("Colorless"))'),
    # 9. interfejs: przycisk odrzucenia po dotknięciu skamieliny
    ('else if(x.k==="ability"&&x.f) T.can.add(x.f);',
     'else if((x.k==="ability"||x.k==="fossil")&&x.f) T.can.add(x.f);'),
    ('L.filter(x=>x.k==="ability"&&x.f===f).map(x=>btn({',
     'L.filter(x=>(x.k==="ability"||x.k==="fossil")&&x.f===f).map(x=>btn({'),
]


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "index.html"
    with open(path, encoding="utf-8", newline="") as f:
        s = f.read()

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
