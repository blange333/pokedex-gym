#!/usr/bin/env python3
# Issue #11: Boss's Orders — nie wyciągaj Pokémona z darmowym odwrotem (rcOf(d) === 0, np. Latias ex / Skylight / Air Balloon) bez KO.
# Zgłoszenia: 20261129-091735-73fe49.json, 20261207-160501-5361bb.json
# Idempotentny: kolejne uruchomienie na już spatchowanym pliku kończy się bez błędu.
import sys

def apply_pair(s, old, new, label):
    if new in s:
        return s, f"{label}: already"
    cnt = s.count(old)
    assert cnt == 1, f"{label}: expected 1 occurrence, got {cnt}"
    return s.replace(old, new, 1), f"{label}: ok"

def main():
    p = sys.argv[1]
    s = open(p, encoding="utf-8").read()
    statuses = []

    # 1. ngV branch (Boss bez KO — heurystyka 2HKO)
    o1 = (
        'if(!best&&p.W.ngV&&!(now&&now.ko)){ let nv=p.W.ngMin||140; '
        'for(const d of o.bench){ const a=bestAtk(p.act,p,o,d); '
        'if(!a||a.ko||!(a.x>0)) continue; const hl=hpOf(d)-d.dmg; '
        'if(a.x*2<hl) continue; const v=tgVal(p,o,d); '
        'if(v>=nv){nv=v;best=d;} } } /* boty E2 */'
    )
    n1 = (
        'if(!best&&p.W.ngV&&!(now&&now.ko)){ let nv=p.W.ngMin||140; '
        'for(const d of o.bench){ const a=bestAtk(p.act,p,o,d); '
        'if(!a||a.ko||!(a.x>0)) continue; '
        'let rc=1; try{ rc=rcOf(d); }catch(e){} if(rc<=0) continue; '
        'const hl=hpOf(d)-d.dmg; if(a.x*2<hl) continue; '
        'const v=tgVal(p,o,d); if(v>=nv){nv=v;best=d;} } } /* boty E2; #11 */'
    )
    s, st1 = apply_pair(s, o1, n1, "ngV")
    statuses.append(st1)

    # 2. bmV branch (model BOSS_GBR bez KO)
    o2 = (
        'for(const d of o.bench){ const hp=Math.max(0,hpOf(d)-d.dmg), '
        'st=d.c.stage==="Stage 2"?2:d.c.stage==="Stage 1"?1:0; '
        'let rc=0; try{ rc=rcOf(d); }catch(e){}\n'
        '        const x=me.concat(op,[hp,d.c._prizes||1,rc,'
    )
    n2 = (
        'for(const d of o.bench){ const hp=Math.max(0,hpOf(d)-d.dmg), '
        'st=d.c.stage==="Stage 2"?2:d.c.stage==="Stage 1"?1:0; '
        'let rc=0; try{ rc=rcOf(d); }catch(e){ rc=1; } '
        'if(rc<=0) continue; /* #11 */\n'
        '        const x=me.concat(op,[hp,d.c._prizes||1,rc,'
    )
    s, st2 = apply_pair(s, o2, n2, "bmV")
    statuses.append(st2)

    if any(st.endswith(": ok") for st in statuses):
        open(p, "w", encoding="utf-8").write(s)
    print(f"fix-boss-free-retreat ({p}): " + ", ".join(statuses))

if __name__ == "__main__":
    main()
