// cf11-36bot-test.js STRONA – Fala 3.6 bot: człowiek (Ultra Ball, Boss's Orders, Mew ex) zgodny z tekstem karty: wybór, odmowa, brak celu; flow aktywny (nie hold); bot = stary tor (decyzje).
// node cf11-36bot-test.js /site/s36-f.html     (SITE=/site; strona z wczytanymi 117 kartami)
const path=require("path"); process.env.SITE=process.env.SITE||path.resolve(__dirname,"..","..");
const {loadPage,ev,ready}=require("./flow-node.js");
const out=[]; const T=(id,name,cond,extra)=>{ out.push({id,ok:!!cond}); console.log((cond?"  ok  ":"  BŁĄD ")+id+" "+name+(cond?"":"  → "+String(extra===undefined?"":extra).slice(0,700))); };
const JS=`globalThis.__H36=(function(){
  const strip=s=>String(s).replace(/<[^>]+>/g,"");
  const byN=n=>CARDS.find(x=>x.n===n), cp=c=>Object.assign({},c);
  const pe=()=>CARDS.find(x=>x.basicE&&x._etype==="Psychic"), fe=()=>CARDS.find(x=>x.basicE&&x._etype==="Fire");
  const mk=(p,c)=>({c,att:[],e:[],dmg:0,in:0,ev:-1,tool:null,rest:-1,owner:p,st:{sp:null,poison:false,burn:false,parT:-1}});
  const mons=n=>CARDS.filter(c=>c.c==="P"&&c.stage==="Basic"&&!c.ex&&!c.mega).slice(0,n);
  function start(seed){ const L=[]; const log={push(x){ L.push(strip(x)); }}; const mkSide=td=>{ const s=duelSide(tdDeck(td)); s.W=Object.assign({},BOTW_DEF); return s; };
    const g=makeGame(mkSide(0),mkSide(1),seed,log); for(const p of g.P) g.setupSide(p); g.finishSetup();
    for(let i=0;i<14;i++){ g.startTurn(); if(g.cur===0&&g.T>=2) break; g.botTurn(); g.endTurn(); } g.setActor(0); return {g,L}; }
  const opt=g=>g.pend?{t:strip(g.pend.title||""),n:g.pend.options.length,min:g.pend.min,max:g.pend.max,names:g.pend.options.map(o=>o.c&&o.c.n)}:null;
  const lab=(g,s)=>g.legal().find(a=>a.label.indexOf(s)>=0);
  function ub(seed,sc){ const {g,L}=start(seed), p=g.P[0]; const U=byN("Ultra Ball"); p.hand=[cp(U),cp(fe()),cp(fe()),cp(pe())];
    if(sc==="brak") p.deck=p.deck.filter(c=>c&&c.c!=="P"); const nP=p.deck.filter(c=>c&&c.c==="P").length, nDist=new Set(p.deck.filter(c=>c&&c.c==="P").map(c=>c.n)).size, d0=p.deck.length, dis0=p.discard.length;
    const a=lab(g,"Ultra Ball"); if(!a) return {noact:1,legal:g.legal().map(x=>x.label).slice(0,12)}; g.act(a.id); const r={nP,nDist,d0}; r.p1=opt(g);
    if(g.pend){ g.choose([0,1]); r.p2=opt(g); if(g.pend){ if(sc==="odmowa") g.choose([]); else g.choose([0]); } }
    r.pend=!!g.pend; r.hand=p.hand.filter(Boolean).map(c=>c.n); r.disc=p.discard.length-dis0; r.deck=p.deck.length; r.log=L.slice(-6); return r; }
  function ubReq(seed){ const {g}=start(seed), p=g.P[0]; p.hand=[cp(byN("Ultra Ball")),cp(fe())]; return {act:!!lab(g,"Ultra Ball")}; }
  function boss(seed,sc){ const {g,L}=start(seed), p=g.P[0], o=g.P[1]; p.hand=[cp(byN("Boss's Orders"))]; const [a,b]=mons(2);
    if(sc==="brak"){ o.bench.length=0; } else { o.bench.length=0; o.bench.push(mk(o,cp(a)),mk(o,cp(b))); }
    const act0=o.act.c.k; const x=lab(g,"Boss"); if(!x) return {noact:1}; g.act(x.id); const r={}; r.p1=opt(g);
    if(g.pend){ const idx=g.pend.options.findIndex(q=>q.c.k===b.k); g.choose([idx<0?0:idx]); }
    r.pend=!!g.pend; r.act=o.act.c.k===b.k; r.changed=o.act.c.k!==act0; r.bench=o.bench.length; r.sup=p.sup===g.T; r.log=L.slice(-4); return r; }
  function mew(seed,sc){ const {g,L}=start(seed), p=g.P[0], o=g.P[1]; const M=byN("Mew ex"), [a,b]=mons(2); const f=mk(p,cp(M)); f.att.push(cp(pe())); f.e.push("Psychic"); p.act=f; p.bench.length=0; if(sc!=="brak") p.bench.push(mk(p,cp(a)),mk(p,cp(b))); p.hand=[cp(pe())];
    const x=g.legal().find(q=>q.k==="attack"&&q.label.indexOf("Teleportation")>=0); if(!x) return {noact:1,legal:g.legal().map(q=>q.label).slice(0,10)}; g.act(x.id); const r={}; const seq=[];
    for(let i=0;g.pend&&i<5;i++){ seq.push(opt(g)); if(g.pend.options.length&&sc==="wybor"&&seq.length>=2){ g.choose([1]); } else if(sc==="odmowa"){ g.choose([1]); } else if(sc==="wybor"){ g.choose([0]); } else g.choose([0]); }
    r.seq=seq; r.act=p.act&&p.act.c.k; r.mew=p.act===f; r.bench=p.bench.map(g2=>g2.c.n); r.log=L.slice(-5); return r; }
  function used(){ return JSON.stringify(Object.keys(FLOWX.used||{})); }
  return {ub,ubReq,boss,mew,used,hold:()=>[...FLOWX.hold],loaded:()=>globalThis.__FLN&&globalThis.__FLN[0]};
})()`;
(async()=>{ const P=loadPage(process.argv[2]||process.env.SITE+"/s36-f.html"); await ready(P); ev(P,JS); const J=s=>JSON.parse(ev(P,"JSON.stringify("+s+")"));
  const hold=J("__H36.hold()"); T("H-0","hold nie zawiera Ultra Ball / Boss / Mew ex; wczytane karty "+J("__H36.loaded()"),!hold.some(k=>["92c23927c7","d17e8306c8","4b6dabf4ba"].includes(k))&&J("__H36.loaded()")===117,JSON.stringify(hold));
  const SEEDS=[3,10,17,24];
  for(const s of SEEDS){ const r=J(`__H36.ub(${s},"wybor")`); T("UB-wybor-"+s,`Ultra Ball: koszt 2 karty (pick min=max=2), potem lista Pokémonów z talii (${r.nDist} różnych z ${r.nP}), 1 na rękę, talia −1, odrzucone +3`,r.p1&&r.p1.min===2&&r.p1.max===2&&r.p2&&r.p2.n===r.nDist&&r.p2.max===1&&!r.pend&&r.disc===3&&r.d0-r.deck===1&&r.hand.length===1+1+0||false,JSON.stringify(r)); }
  { const r=J(`__H36.ub(3,"wybor")`); T("UB-reka","Ultra Ball: po zagraniu na ręce zostaje tylko wzięty Pokémon (z 4 kart: UB + 2 odrzucone + 1 zostaje, +1 Pokémon = 2)",r.hand&&r.hand.length===2,JSON.stringify(r.hand)); }
  { const r=J(`__H36.ub(3,"odmowa")`); T("UB-odmowa","Ultra Ball: odmowa wyboru Pokémona – nic nie bierze, koszt zapłacony (odrzucone 3)",!r.pend&&r.disc===3&&r.d0===r.deck&&r.hand.length===1,JSON.stringify(r)); }
  { const r=J(`__H36.ub(3,"brak")`); T("UB-brak-celu","Ultra Ball: brak Pokémona w talii – bez pytania o wybór, koszt zapłacony",!r.pend&&r.disc===3&&!r.p2&&r.hand.length===1,JSON.stringify(r)); }
  { const r=J(`__H36.ubReq(3)`); T("UB-wymaganie","Ultra Ball: z 1 inną kartą na ręce nie można zagrać",r.act===false,JSON.stringify(r)); }
  for(const s of SEEDS){ const r=J(`__H36.boss(${s},"wybor")`); T("BO-wybor-"+s,"Boss's Orders: człowiek wybiera cel z Ławki rywala (2 opcje), wybrany wchodzi na Aktywnego",r.p1&&r.p1.n===2&&r.act&&r.bench===2&&r.sup&&!r.pend,JSON.stringify(r)); }
  { const r=J(`__H36.boss(3,"brak")`); T("BO-brak-celu","Boss's Orders: rywal bez Ławki – nic się nie zmienia, bez pytania",!r.noact?(!r.p1&&!r.changed):true,JSON.stringify(r)); }
  for(const s of SEEDS){ const r=J(`__H36.mew(${s},"wybor")`); if(process.env.DBG) console.log(JSON.stringify(r)); T("MEW-wybor-"+s,"Mew ex: człowiek odpowiada tak i wybiera zawodnika z Ławki – Mew schodzi na Ławkę",!r.noact&&r.seq.length>=2&&!r.mew&&r.bench.includes("Mew ex")&&r.bench.length===2,JSON.stringify(r)); }
  { const r=J(`__H36.mew(3,"odmowa")`); T("MEW-odmowa","Mew ex: człowiek odmawia – Mew zostaje Aktywny",!r.noact&&r.mew&&r.bench.length===2,JSON.stringify(r)); }
  { const r=J(`__H36.mew(3,"brak")`); T("MEW-brak-celu","Mew ex: brak Ławki – Mew zostaje Aktywny",!r.noact&&r.mew&&r.bench.length===0,JSON.stringify(r)); }
  console.log("  flow użyty: "+ev(P,"__H36.used()").slice(0,300));
  const bad=out.filter(x=>!x.ok); console.log(`\ncf11-36bot-test: ${out.length-bad.length}/${out.length}`+(bad.length?"  BŁĄD: "+bad.map(x=>x.id).join(","):"")); process.exit(bad.length?1:0);
})().catch(e=>{ console.error(String(e&&e.stack||e).slice(0,800)); process.exit(2); });
