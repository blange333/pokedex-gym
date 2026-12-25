// grimsley.js – Grimsley's Move (dowolny Pokémon {D}, też Stage 1/2, z 7 kart na Ławkę) i Crobat (karta z wierzchu talii = następne dobranie).
// Użycie: node tests/grimsley.js [strona.html]
const path = require("path"); process.env.SITE = process.env.SITE || path.resolve(__dirname, "..");
const { loadPage, ev, ready } = require("./flow-node.js");
(async () => {
  const P = loadPage(process.argv[2] || path.join(__dirname, "../dist/pages-live/index.html")); await ready(P);
  const w = JSON.parse(ev(P, `JSON.stringify((()=>{ const W=[], ok=(n,c,d)=>W.push([n,!!c,c?"":JSON.stringify(d)]);
    const K=n=>CARDS.find(c=>c.n===n), cro=CARDS.find(c=>c.n==="Crobat"&&/Nighttime/.test(JSON.stringify(c.ab))), gr=K("Grimsley's Move"), di=TDECKS.findIndex(d=>/Dragapult/.test(d.name));
    const start=(s,L)=>{ const A=duelSide(tdDeck(di)), B=duelSide(tdDeck(di)); A.name="Gracz"; B.name="Bot"; A.W=B.W=botLvlW("latwy"); const g=makeGame(A,B,s,L,{human:0}); g.setupSide(g.P[0]); while(g.pend) g.choose([0]); g.setupSide(g.P[1]); g.finishSetup(); while(g.pend) g.choose([0]); return g; };
    const doMnie=(g,min)=>{ for(let i=0;i<12&&!g.over;i++){ g.startTurn(); g.setActor(0); if(g.cur===0&&g.P[0].turns>=min) return true; if(g.cur===1) g.botTurn(); while(g.pend) g.autoChoose(); g.endTurn(); while(g.pend) g.autoChoose(); } return false; };
    const ma=(g,p)=>g.legal().find(x=>x.k==="trainer"&&g.P[0].hand[x.hi]===gr);
    for(const [n,st] of [["Basic","Basic"],["Stage 1","Stage 1"],["Stage 2","Stage 2"]]){ const L=[], g=start(11,L), p=g.P[0]; if(!doMnie(g,2)){ ok("start",0); continue; }
      const cel=st==="Stage 2"?cro:CARDS.find(c=>c.c==="P"&&c.stage===st&&(c.t||[])[0]==="Darkness"); p.bench.length=Math.min(p.bench.length,2); p.hand.push(gr); p.sup=0; const seen=p.deck.slice(-7), d0=p.deck.length; p.deck[p.deck.length-3]=cel; const wid=p.deck.slice(-7), a=ma(g); if(!a){ ok(n+": da się zagrać",0,g.legal().map(x=>x.label).slice(0,9)); continue; }
      const h0=p.hand.length; g.act(a.id); const i=g.pend?g.pend.options.findIndex(o=>(o.c||o)===cel):-1; ok(n+": jest w wyborze",i>=0,g.pend&&g.pend.options.map(o=>(o.c||o).n)); if(i<0) continue; g.choose([i]);
      ok(n+": trafia na Ławkę, nie na rękę",p.bench.some(f=>f.c===cel)&&!p.hand.includes(cel)&&p.hand.length===h0-1,L.slice(-3)); ok(n+": 6 kart na spodzie talii",p.deck.length===d0-1&&wid.filter(x=>x!==cel).every(x=>p.deck.slice(0,6).includes(x)),p.deck.length); }
    { const L=[], g=start(11,L), p=g.P[0]; doMnie(g,1); p.hand.push(gr); p.sup=0; ok("1. tura gracza: nie wolno",!ma(g)); }
    { const L=[], g=start(11,L), p=g.P[0]; doMnie(g,2); p.hand.push(gr); p.sup=0; const f=p.bench[0]||p.act; while(p.bench.length<5) p.bench.push({...f,att:[],e:[],under:[]}); ok("pełna Ławka: nie wolno",!ma(g)); }
    { const L=[], g=start(12,L); let i=0; for(;i<12;i++){ g.startTurn(); g.setActor(0); if(g.cur===1&&g.P[1].turns>=2) break; if(g.cur===1) g.botTurn(); while(g.pend) g.autoChoose(); g.endTurn(); while(g.pend) g.autoChoose(); }
      const p=g.P[1]; p.bench.length=Math.min(p.bench.length,1); p.hand.length=0; p.hand.push(gr); p.S.list.push(cro); p.deck.push(cro); g.botTurn(); ok("bot: Pokémon Stage 2 na Ławkę",p.bench.some(f=>f.c===cro)||p.act&&p.act.c===cro,L.slice(-5)); }
    for(let s=0;s<20;s++){ const L=[], g=start(40+s,L), p=g.P[0]; if(!doMnie(g,2)) continue; p.act.c=cro; p.act.used=0; p.act.dmg=0; const a=g.legal().find(x=>x.k==="ability"&&x.f===p.act); if(!a){ ok("Crobat: zdolność dostępna",0); break; }
      g.act(a.id); const c=g.pend.options[s%g.pend.options.length].c; g.choose([s%g.pend.options.length]); const pz=p.taken; while(g.pend) g.autoChoose(); g.endTurn(); while(g.pend) g.autoChoose(); if(g.over) continue; g.startTurn(); g.setActor(0); g.botTurn(); while(g.pend) g.autoChoose(); if(g.over) continue; g.endTurn(); while(g.pend) g.autoChoose(); if(g.over) continue; const tas=L.slice(-25).some(x=>/Gracz.*tasuje/.test(x)); g.startTurn(); if(!tas&&(p.drew!==c||!p.hand.includes(c))){ ok("Crobat: następne dobranie = karta z wierzchu",0,[c.n,p.drew&&p.drew.n]); break; } if(s===19) ok("Crobat: następne dobranie = karta z wierzchu",1); }
    { const L=[], g=start(11,L), p=g.P[0]; doMnie(g,2); const ig=K("Ignition Energy"), a0=CARDS.find(c=>c.n==="Slowpoke"), e1=CARDS.find(c=>c.n==="Slowbro"&&c.ev==="Slowpoke")||CARDS.find(c=>c.ev==="Slowpoke"), f=p.act; f.c=a0; f.under=[]; f.att=[]; f.e=[]; f.in=0; f.ev=-1; f.dmg=0; p.hand.length=0; p.hand.push(ig,e1); p.eT=-1; const x=g.legal().find(z=>z.k==="energy"&&z.f===f); if(x) g.act(x.id); ok("Ignition na Basic: 1 Energia",f.att.includes(ig)&&f.e.length===1,[!!x,f.e]);
      const y=g.legal().find(z=>z.k==="evolve"&&z.f===f); if(y) g.act(y.id); while(g.pend) g.autoChoose(); ok("Ignition po ewolucji: 3 Energie",f.c===e1&&f.e.length===3,[!!y,f.c.n,f.e]); }
    return W; })())`));
  let z = 0; for (const [n, c, d] of w) { console.log((c ? "OK   " : "BŁĄD ") + n + (c ? "" : " → " + d)); if (!c) z++; }
  console.log(z || w.length < 13 ? `grimsley: BŁĄD (${z}, sprawdzeń ${w.length})` : "grimsley: OK"); process.exit(z || w.length < 13 ? 1 : 0);
})();
