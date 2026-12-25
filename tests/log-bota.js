// log-bota.js – log partii z botem „Mistrz”: bez wewnętrznych notatek bota („… R3c: … (+70.8, t=7.6)”)
// i bez nazw kart, które rywal tylko obejrzał (Recon Directive). Użycie: node tests/log-bota.js [strona.html]
const path = require("path");
process.env.SITE = process.env.SITE || path.resolve(__dirname, "..");
const { loadPage, ev, ready } = require("./flow-node.js");
(async () => {
  const P = loadPage(process.argv[2] || path.join(__dirname, "../dist/homelab-live/index.html")); await ready(P);
  const r = JSON.parse(ev(P, `JSON.stringify((()=>{
    const graj=(dbg,N)=>{ window.BOT_LOG=dbg; const di=TDECKS.findIndex(d=>/Dragapult/.test(d.name)), out={R3:0,recon:0,wyciek:[],osoba:[],ruchy:0};
    for(let s=0;s<N;s++){ const A=duelSide(tdDeck(di)), B=duelSide(tdDeck(di)); A.name="Gracz"; B.name="Bot"; B.W=botLvlW("trudny"); B.look=1; const L=[]; const g=makeGame(A,B,700+s*31,L,{human:0});
      if(g.over) continue; g.setupSide(g.P[0]); while(g.pend) g.choose([0]); g.setupSide(g.P[1]); g.finishSetup(); while(g.pend) g.choose([0]);
      for(let t=0;t<14&&!g.over;t++){ g.startTurn(); if(g.over) break; g.setActor(0); if(g.cur===1){ const n=L.length; g.botTurn(); out.ruchy++; const W=L.slice(n).map(x=>String(x).replace(/<[^>]+>/g,""));
          out.R3+=W.filter(x=>/^… R3|\\(\\+[\\d.]+, t=/.test(x)).length; out.recon+=W.filter(x=>/pod talię/.test(x)).length;
          out.wyciek.push(...W.filter(x=>/pod talię/.test(x)&&!/^… bierze 1 kartę na rękę, \\d+ pod talię\\.$/.test(x)));
          out.osoba.push(...W.filter(x=>/^(Bierzesz|Wyciągasz|Dobierasz)|… masz /.test(x))); }
        while(g.pend) g.autoChoose(); if(g.over) break; g.endTurn(); while(g.pend) g.autoChoose(); } }
    return out; }; const n=graj(1,2).R3, out=graj(0,6); out.akcje=n; return out; })())`)); // akcje: notatki przy włączonym window.BOT_LOG = bot naprawdę szukał sekwencji
  const zle = []; if (!r.ruchy || !r.akcje || !r.recon) zle.push("test niczego nie sprawdził"); if (r.R3) zle.push(`notatki bota w logu: ${r.R3}`);
  if (r.wyciek.length) zle.push(`log zdradza karty rywala: ${r.wyciek[0]}`); if (r.osoba.length) zle.push(`ruch rywala w 2. osobie: ${r.osoba[0]}`);
  console.log(JSON.stringify({ tury: r.ruchy, akcje: r.akcje, recon: r.recon, R3: r.R3, wyciek: r.wyciek.length, osoba: r.osoba.length }));
  console.log(zle.length ? "log-bota: BŁĄD – " + zle.join("; ") : "log-bota: OK"); process.exit(zle.length ? 1 : 0);
})();
