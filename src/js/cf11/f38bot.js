/* flow-cf11-38bot-start */
/* CardFlow 1.1g – Fala 3.8 bot: dalsze decyzje bota w węzłach flow = decyzje STAREGO toru (bez nowych heurystyk, ta sama liczba losowań RNG).
   Wstawiane przez patche/flow-cf11-38bot.py (po 36bot). Człowiek (p.i===H) nie jest dotykany.
   cf38Old(ctx): bot zagrywa Trenera z tekstem sparsowanym w c._S (stary tor) – wtedy wybór/kładzenie idzie jak w starym torze. */
function cf38Old(ctx,p,key){ return p.i!==H&&ctx.kind==="trainer"&&!!ctx.c&&!!ctx.c._S&&(!key||!!ctx.c._S[key]); }
function cf38SwPick(BL,p,o,giov){ let b=null,bv=giov?-1e9:-1; for(const f of BL){ const a=bestAtk(f,p,o); const v=a?a.x+(a.ko?500:0):(giov?0:-1); if(v>bv){bv=v;b=f;} } return b; } /* stary tor: doSwitch (Switch, Surfer) i S.giov (Giovanni) */
/* flow-cf11-38bot-end */
