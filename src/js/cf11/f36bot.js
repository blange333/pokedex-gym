  /* flow-cf11-36bot-start */
/* CardFlow 1.1g – Fala 3.6 bot: decyzje bota w węzłach flow = decyzje STAREGO toru (bez nowych heurystyk, bez zmiany liczby losowań RNG).
   Wstawiane przez patche/flow-cf11-36bot.py do zakresu aplikacji (wołają wanted/all/gustPlan/gustCard ze starego toru). Człowiek (p.i===H) nie jest dotykany.
   1) cf36Sel: wyszukanie Pokémona z talii przez bota (Ultra Ball i inne trenerki z S.search) = wybór fetchP bez mutacji (kolejność wanted, filtr S.search, awaryjnie pierwszy pasujący gdy <4 Pokémony w grze).
   2) cf36GustNo: Boss's Orders i pokrewne – bot gra gust tylko gdy gustPlan(p,o) wskazuje cel (stary tor: gustCard&&o.act&&gustPlan); bez celu nic nie zamienia; zapis LA_REC.gust jak stary tor; bez benchUp po gust (stary tor kończył return).
   3) cf36MayNo: `may` z zamianą własnego Aktywnego w ataku (Mew ex Teleportation Burst): bot zostaje (stary tor: fx.selfSw.may → nx()). */
function cf36Sel(p,S,nmax){ if(!S||S.dawn) return null; const w=wanted(p), got=[], n=Math.min(S.n,nmax);
  const ok=c=>c&&c.c==="P"&&(!S.basic||c.stage==="Basic")&&(!S.evo||c.stage!=="Basic")&&(!S.st||c.stage===S.st)&&(!S.hp||(c.hp||999)<=S.hp)&&(!S.owner||c.n.startsWith(S.owner+" "))&&(!S.type||(c.t||[]).includes(S.type))&&!(S.noRB&&(c.ex||c.mega))&&(!S.tera||c.tera)&&(!S.mega||c.mega)&&(!S.exOnly||c.ex);
  for(const nm0 of w){ if(got.length>=n) break; const x=p.deck.find(c=>c&&c.n===nm0&&ok(c)&&!got.includes(c)); if(x) got.push(x); }
  if(!got.length){ const x=p.deck.find(ok); if(x&&all(p).length<4) got.push(x); }
  if(S.combE) while(got.length<n){ const x=p.deck.find(c=>c&&c.basicE&&c._etype===S.combE&&!got.includes(c)); if(!x) break; got.push(x); }
  return got; }
function cf36GustNo(ctx,p,o){ if(ctx.kind!=="trainer"||!gustCard(ctx.c)) return undefined; const d=o.act&&gustPlan(p,o); ctx.noBenchUp=1; if(!d) return null; if(LA_REC) LA_REC.gust=o.bench.indexOf(d); return d; }
function cf36MayNo(ctx,it){ if(ctx.kind!=="attack"||ctx.hum) return false; let sw=false,other=false; (function w(L){ for(const x of L||[]){ if(x.n.op==="switch_self") sw=true; else if(x.n.cat!=="if") other=true; w(x.then); w(x.else); } })(it.then); return sw&&!other; }

window.cf36MayNo=cf36MayNo; /* botMay siedzi w osobnym module (IIFE) */
/* flow-cf11-36bot-end */
