/* ======================= Deck Lab: optymalizacja talii symulacjami (osobny moduł obok Gym, adres #lab) ======================= */
/* Liczy w przeglądarce (labDriveLocal) albo na serwerze (runner ~/docker/karty/lab/runner.py: labServerRun + labWork na kilku stronach). */
const labOn=()=>location.hash.startsWith("#lab");
const LAB={src:null,name:"",base:null,star:null,atk:null,locks:{},opps:null,goal:"avg",budget:1,onlyOk:true,softLockTodo:lsGet("lab-softlock")!=="0",softLockInfo:null,eff:null,run:null,srv:null,view:null};
const LAB_BUDGET=[{n:"Szybko",g:30000},{n:"Dokładniej",g:100000},{n:"Na długo",g:300000}];
const LAB_STAGES=[{n:16,keep:6},{n:64,keep:2},{n:200,keep:1}], LAB_CANDS=20, LAB_SEL=200, LAB_CONF=400, LAB_LAST=500; // wybór na wspólnych ziarnach, potwierdzenie i raport na świeżych
let LAB_MS=9; // ms na partię w tej przeglądarce (mierzone na bieżąco)
LAB.bold=+(lsGet("lab-bold")||2)||2;
/* śmiałość zmian: ile zamian w jednej próbie i jak szeroko sięgać po karty spoza podobnych talii */
const LAB_BOLD=[null,{n:"1",d:"1 zamiana karty naraz, tylko karty z podobnych talii",st:()=>1,al:1.4,fl:0.01,all:0},{n:"2",d:"1–2 zamiany naraz, karty z mety",st:()=>Math.random()<.2?2:1,al:1,fl:0.03,all:0},{n:"3",d:"1–3 zamiany naraz, czasem wszystkie kopie karty, także rzadziej grane karty",st:()=>1+Math.floor(Math.random()*3),al:.6,fl:.15,all:.15},{n:"4",d:"2–6 zamian naraz, często wszystkie kopie karty, prawie cała pula kart",st:()=>2+Math.floor(Math.random()*5),al:.3,fl:.4,all:.4}];
LAB.noMarks=new Set((()=>{ try{ return JSON.parse(lsGet("lab-nomarks")||"[]"); }catch(e){ return []; } })());
let LAB_MARKS=null; const labMarks=()=>LAB_MARKS||(LAB_MARKS=[...new Set(Object.values(PRINTS).map(p=>p.m).filter(Boolean))].sort());
const labMarkOk=c=>!LAB.noMarks.size||c.basicE||c.p.some(id=>{ const m=PRINTS[id]&&PRINTS[id].m; return !m||!LAB.noMarks.has(m); });
const labNm=k=>{ const c=BYKEY[k]; return c?c.n:k; };
function labLoadEff(){ if(LAB.eff) return Promise.resolve(); LAB.eff={todo:{},czesciowo:{}}; return (FILE_MODE?loadData("lab-efekty").catch(()=>null):fetch("data/lab-efekty.json?"+Date.now()).then(r=>r.ok?r.json():null)).then(j=>{ if(j){ LAB.eff=j; if(labOn()&&!window.labRemote) renderLab(); } }).catch(()=>{}); }
const labBroken=c=>!!(LAB.eff&&c&&!c.basicE&&LAB.eff.todo[c.n]);
function labSrcDeck(src){ if(!src) return null; if(src.startsWith("td")) return tdDeck(+src.slice(2)); return DECKS[src.slice(3)]||null; }
function labToKeys(cards){ const o={}; for(const [pid,q] of Object.entries(cards||{})){ const p=PRINTS[pid]; if(p) o[p.k]=(o[p.k]||0)+q; } return o; }
function labToPids(keys){ const o={}; for(const [k,q] of Object.entries(keys)) if(q>0&&BYKEY[k]) o[BYKEY[k].p.find(id=>!LAB.noMarks.has(PRINTS[id].m))||BYKEY[k].p[0]]=q; return o; }
const labSig=keys=>Object.keys(keys).filter(k=>keys[k]>0).sort().map(k=>k+":"+keys[k]).join(",");
const labN=keys=>Object.values(keys).reduce((a,b)=>a+b,0);
function labSelect(src){ const d=labSrcDeck(src); if(!d){ LAB.src=null; LAB.base=null; return; } LAB.src=src; LAB.name=d.name; LAB.base=labToKeys(d.cards); LAB.atk=d.atk||null;
  LAB.star=d.star||withDeck(d,()=>{ const s=deckInfo().star; return s?s.k:null; });
  let saved=null; try{ saved=JSON.parse(lsGet("lab-locks-"+src)||"null"); }catch(e){}
  LAB.locks={}; if(saved) for(const k of saved){ if(LAB.base[k]) LAB.locks[k]=true; } else labLockLine();
  LAB.softLockInfo=(typeof LABV3!=="undefined"&&LABV3.softLockTodo)?LABV3.softLockTodo(LAB.base,LAB.locks):null;
  if(LAB.run&&LAB.run.done) LAB.run=null; }
function labLockLine(){ const st=BYKEY[LAB.star]; if(!st) return; const line=new Set(lineOf(st)); const cnt={Basic:0,"Stage 1":0,"Stage 2":0}; let skip=0, hasS2=st.stage==="Stage 2";
  const selfBench=c=>Array.isArray(c&&c.ab)&&c.ab.some(a=>{ const t=String(a&&a.e||""); return /if this Pok[eé]mon is in your hand[\s\S]{0,160}put this Pok[eé]mon onto your Bench/i.test(t)||/during your turn, you may put this Pok[eé]mon from your hand onto your Bench/i.test(t); });
  for(const [k,q] of Object.entries(LAB.base||{})){ if(q<=0) continue; const c=BYKEY[k]; if(!c) continue;
    if(c.c==="T"&&((c._S&&c._S.candy)||/skipping (?:the )?Stage 1|skip Stage 1/i.test(c.e||""))) skip+=q;
    if(c.c==="P"&&line.has(c.n)){ if(c.stage==="Stage 2"&&!selfBench(c)) hasS2=true; if(cnt[c.stage]!=null) cnt[c.stage]+=q; } }
  const bS1=hasS2?(cnt["Stage 1"]===0||(cnt["Stage 1"]<Math.min(3,Math.max(2,cnt["Stage 2"]))&&skip<2)||(cnt["Stage 1"]+skip<3)):(st.stage==="Stage 1"&&cnt["Stage 1"]<2);
  const bS2=hasS2&&cnt["Stage 2"]<2, bBas=(hasS2||st.stage==="Stage 1")&&cnt.Basic<2;
  for(const k of Object.keys(LAB.base)){ const c=BYKEY[k]; if(!c||!(line.has(c.n)||k===LAB.star)) continue;
    if(c.c==="P"&&c.stage==="Stage 1"&&bS1) continue;
    if(c.c==="P"&&c.stage==="Basic"&&bBas&&k!==LAB.star) continue;
    if(c.c==="P"&&c.stage==="Stage 2"&&bS2&&k!==LAB.star) continue;
    LAB.locks[k]=true; }
  labSaveLocks(); }
function labSaveLocks(src){ src=src||LAB.src; if(src) lsSet("lab-locks-"+src,JSON.stringify(Object.keys(LAB.locks).filter(k=>LAB.locks[k]))); }
function labOpps(){ if(!LAB.opps) LAB.opps=new Set(TDECKS.map((d,i)=>i)); return [...LAB.opps].filter(i=>TDECKS[i]).sort((a,b)=>a-b); }
/* ---------- kategorie kart, które Lab może zmieniać ---------- */
const LAB_CATS=[["P","Pokémony",c=>c.c==="P"],["S","Supportery",c=>c.sub==="Supporter"],["I","Itemy",c=>c.c==="T"&&c.sub==="Item"],["N","Narzędzia",c=>c.sub==="Tool"],["D","Stadiony",c=>c.sub==="Stadium"],["E","Energie podstawowe",c=>c.c==="E"&&c.basicE],["X","Energie specjalne",c=>c.c==="E"&&!c.basicE]];
LAB.cats=new Set((()=>{ try{ return JSON.parse(lsGet("lab-cats")||"null"); }catch(e){ return null; } })()||LAB_CATS.map(x=>x[0]));
const labCat=c=>{ for(const [id,,f] of LAB_CATS) if(f(c)) return id; return "I"; };
const labCatOk=k=>{ const c=BYKEY[k]; return !!c&&LAB.cats.has(labCat(c)); };
/* ---------- sens karty w talii: czy jej warunek ma pokrycie (właściciel, typ, Tera/Mega/Ancient/Future, Energia, ewolucja) ---------- */
const LAB_TY={G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon"};
var LAB_ANC=/^(Great Tusk|Scream Tail|Brute Bonnet|Flutter Mane|Slither Wing|Sandy Shocks|Roaring Moon|Walking Wake|Gouging Fire|Raging Bolt|Koraidon)\b/, LAB_FUT=/^(Iron |Miraidon\b)/;
function labReq(c){ if(c._req!==undefined) return c._req; const e=c.e||"", q={};
  if(c.c!=="P"){ const o=[...e.matchAll(/(?:^|[^A-Za-z])((?:Team Rocket|[A-Z][\w.]*)'s) Pokémon/g)].map(m=>m[1]); if(o.length) q.own=[...new Set(o)];
    const ty=new Set(); for(const m of e.matchAll(/\{(\w)\} Pokémon/g)) if(LAB_TY[m[1]]) ty.add(LAB_TY[m[1]]); for(const m of e.matchAll(/\b(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon) Pokémon/g)) ty.add(m[1]); if(ty.size) q.ty=[...ty];
    if(/Tera Pokémon/.test(e)) q.tera=1; if(/Mega Evolution Pokémon/.test(e)) q.mega=1; if(/Ancient Pokémon/.test(e)) q.anc=1; if(/Future Pokémon/.test(e)) q.fut=1; if(c.basicE) q.et=c._etype; }
  else if(c.ev) q.ev=c.ev;
  return c._req=Object.keys(q).length?q:null; }
function labSelfBench(c,mega){ return Array.isArray(c&&c.ab)&&c.ab.some(a=>{ const t=String(a&&a.e||""); return (/if this Pok[eé]mon is in your hand[\s\S]{0,160}put this Pok[eé]mon onto your Bench/i.test(t)||/during your turn, you may put this Pok[eé]mon from your hand onto your Bench/i.test(t))&&(!/Mega Evolution/i.test(t)||mega); }); }
function labSense(keys){ const P=[], names=new Set(), typesP=new Set(), need=new Set(); let tera=0,mega=0,anc=0,fut=0;
  for(const [k,q] of Object.entries(keys)){ if(q<=0) continue; const c=BYKEY[k]; if(!c) continue; names.add(c.n);
    if(c.c==="P"){ P.push(c); (c.t||[]).forEach(t=>typesP.add(t)); for(const a of c._atks||[]) for(const t of Object.keys(a.need||{})) need.add(t); for(const ab of c.ab||[]) for(const m of String(ab&&ab.e||"").matchAll(/\{([GRWLPFDMN])\}/g)) if(LAB_TY[m[1]]) need.add(LAB_TY[m[1]]); if(c.tera) tera=1; if(c.mega) mega=1; if(LAB_ANC.test(c.n)) anc=1; if(LAB_FUT.test(c.n)) fut=1; } }
  let candy=false; for(const [k,q] of Object.entries(keys)){ const c=q>0&&BYKEY[k]; if(c&&c._S&&c._S.candy){ candy=true; break; } } const bad=new Map(); /* v3.2: karta przyspieszająca ewolucję rozpoznawana po efekcie (_S.candy), nie po nazwie */
  for(const [k,q] of Object.entries(keys)){ if(q<=0) continue; const c=BYKEY[k], r=c&&labReq(c); if(!r) continue; let why="";
    if(r.own&&!r.own.some(o=>P.some(p=>p.n.startsWith(o+" ")))) why=`w talii nie ma Pokémonów ${r.own.join(" ani ")}`;
    else if(r.ty&&!r.ty.some(t=>typesP.has(t))) why=`w talii nie ma Pokémonów typu ${r.ty.join(" ani ")}`;
    else if(r.tera&&!tera) why="w talii nie ma Pokémonów Tera"; else if(r.mega&&!mega) why="w talii nie ma Pokémonów Mega";
    else if(r.anc&&!anc) why="w talii nie ma Pokémonów Ancient"; else if(r.fut&&!fut) why="w talii nie ma Pokémonów Future";
    else if(r.et&&(need.size||typesP.size)&&!need.has(r.et)&&!typesP.has(r.et)) why=`żaden Pokémon w talii nie używa Energii ${r.et}`;
    else if(r.ev&&!names.has(r.ev)&&!(candy&&names.has(lineOf(c)[0]))&&!labSelfBench(c,mega)) why=`w talii nie ma ${r.ev}, z którego ewoluuje`;
    if(why) bad.set(k,why); }
  return bad; }
/* legalność wersji talii: 60 kart, ≤4 tej samej nazwy (poza podstawową Energią), 1 ACE SPEC, co najmniej 1 Basic, blokady nietknięte */
function labLegal(keys){ if(labN(keys)!==60) return false; const byN={}; let ace=0, basics=0;
  for(const [k,q] of Object.entries(keys)){ if(q<=0) continue; const c=BYKEY[k]; if(!c) return false; if(!c.basicE){ byN[c.n]=(byN[c.n]||0)+q; if(byN[c.n]>4) return false; } if(c.ace) ace+=q; if(c.c==="P"&&c.stage==="Basic") basics+=q; }
  if(ace>1||basics<1) return false;
  for(const k of Object.keys(LAB.locks)) if(LAB.locks[k]&&(keys[k]||0)!==(LAB.base[k]||0)) return false;
  return true; }
/* pula kandydatów: karty z list mety (ważone podobieństwem talii do naszej) + karty z moich talii + Energie podstawowe */
function labPool(keys){ const names=new Set(Object.keys(keys).map(labNm)), w={};
  const add=(k,v)=>{ if(BYKEY[k]) w[k]=(w[k]||0)+v; };
  for(const d of (META_DATA&&META_DATA.decks)||[]){ const ks={}; for(const [q,name,code,num] of d.list||[]){ const pid=findPid(name,code,num); if(pid) ks[PRINTS[pid].k]=(ks[PRINTS[pid].k]||0)+q; }
    const dn=new Set(Object.keys(ks).map(labNm)); let inter=0; for(const n of dn) if(names.has(n)) inter++; const sim=inter/Math.max(1,new Set([...dn,...names]).size);
    for(const [k,q] of Object.entries(ks)) add(k,q*(sim*sim*4+0.05)); }
  for(const d of Object.values(DECKS)) for(const [k,q] of Object.entries(labToKeys(d.cards))) add(k,0.02*q);
  for(const c of CARDS) if(c.basicE) add(c.k,0.05);
  if(typeof LABV3!=="undefined"&&LABV3.metaPrior){ try{ const pr=LABV3.metaPrior(keys); for(const [k,sc] of pr.cardScores) add(k,sc.weight*1.2); }catch(e){} }
  const out=[]; for(const [k,v] of Object.entries(w)){ const c=BYKEY[k]; if(!c) continue;
    if((LAB.onlyOk||LAB.softLockTodo)&&labBroken(c)&&!keys[k]) continue;
    if(!labMarkOk(c)) continue; // seria wykluczona przez użytkownika
    if(c.c==="P"&&c.ev&&!names.has(c.ev)) continue; // ewolucja bez Pokémona, z którego ewoluuje
    out.push([k,Math.max(0.03,v-(keys[k]||0)*0.6)]); }
  out.W=w; labPool.lastW=w; return out; }
function labPick(arr){ let s=0; for(const x of arr) s+=x[1]; let r=Math.random()*s; for(const x of arr){ r-=x[1]; if(r<=0) return x[0]; } return arr[arr.length-1][0]; }
/* nowe wersje: −1 X, +1 Y (czasem dwie zamiany naraz); usuwamy chętniej karty, których podobne talie grają mniej */
function labMutants(keys,n,tabu,st){ const B=LAB_BOLD[LAB.bold]||LAB_BOLD[2], pool0=labPool(keys).filter(([k])=>labCatOk(k)), out=[], seen=new Set([labSig(keys)]); let guard=0;
  const effLocks=(LAB.softLockTodo&&typeof LABV3!=="undefined"&&LABV3.softLockTodo)?LABV3.softLockTodo(keys,LAB.locks).locks:LAB.locks;
  const pool=pool0.map(([k,v])=>[k,Math.pow(Math.max(B.fl,v),B.al)]); pool.W=labPool.lastW; const bad0=labSense(keys); st=st||{rej:0,ex:[]};
  if(!Object.keys(keys).some(k=>!effLocks[k]&&labCatOk(k))||!pool.length) return out;
  if(typeof LABV3!=="undefined"&&LABV3.packageMutants&&n>=4){
    const diag=LABV3.diagnoseDeck?LABV3.diagnoseDeck(keys):null;
    const hot=!!(diag&&diag.symptoms&&diag.symptoms.some(x=>x.severity>=3)); const pkgN=Math.max(1,Math.round(n*(hot?0.45:0.28)));
    for(const m of LABV3.packageMutants(keys,effLocks,pkgN,{tabu,onlyOk:LAB.onlyOk||LAB.softLockTodo,catOk:labCatOk,markOk:labMarkOk,preferGroups:diag?diag.targetGroups:[],senseRej:st})){
      if(out.length>=pkgN||seen.has(m.sig)||tabu.has(m.sig)) continue;
      seen.add(m.sig); out.push(m); } }
  const starLine=(LAB.star&&BYKEY[LAB.star])?new Set(lineOf(BYKEY[LAB.star])):null;
  const starLocked=!!(starLine&&Object.keys(LAB.locks).some(k=>LAB.locks[k]&&BYKEY[k]&&starLine.has(BYKEY[k].n)));
  while(out.length<n&&guard++<n*80){ const v={...keys}, ch=[]; const steps=B.st();
    for(let s=0;s<steps;s++){ const fr=[]; for(const [k,q] of Object.entries(v)) if(q>0&&!effLocks[k]&&labCatOk(k)&&!(starLocked&&BYKEY[k]&&starLine.has(BYKEY[k].n))) fr.push([k,q]); if(!fr.length) break;
      const r=labPick(fr.map(([k,q])=>[k,q/(0.25+(pool.W[k]||0)/q)])), a=labPick(pool); if(r===a||effLocks[a]) continue;
      const m=Math.random()<B.all?v[r]:1; for(let i=0;i<m;i++){ v[r]--; v[a]=(v[a]||0)+1; ch.push([r,a]); } if(!v[r]) delete v[r]; }
    if(!ch.length) continue; const sig=labSig(v); if(seen.has(sig)||tabu.has(sig)||!labLegal(v)) continue; seen.add(sig);
    let nb=null; for(const [k,why] of labSense(v)) if(!bad0.has(k)){ nb=[k,why]; break; } // sens sprawdzany na talii PO zamianie
    if(nb){ st.rej++; if(st.ex.length<5&&!st.ex.some(x=>x[0]===nb[0])) st.ex.push(nb); continue; }
    out.push({keys:v,ch,sig}); }
  return out; }
/* ---------- wspólny silnik zadań: zadanie = {a:spec, b:spec, o:ziarno, k:klucz wyniku, from, to}; spec = {td:i} albo {keys,star,atk}, opcjonalnie W (wagi bota) ---------- */
const labSeed=(o,j)=>7001+j*7919+o*104729;
const LAB_SIDES=new Map();
function labSide(sp){ const key=JSON.stringify(sp); let s=LAB_SIDES.get(key); if(s) return s; if(LAB_SIDES.size>300) LAB_SIDES.clear();
  const d=sp.td!=null?tdDeck(sp.td):{id:"lab",name:sp.name||"Lab",cards:labToPids(sp.keys),star:sp.star,atk:sp.atk||undefined}; s=duelSide(d); if(sp.W) s.W=sp.W; if(sp.look) s.look=sp.look; LAB_SIDES.set(key,s); return s; }
function labGame(t,j){ const g=duelGame(labSide(t.a),labSide(t.b),labSeed(t.o,j)); return g.w===0?1:g.w<0?.5:0; }
function labWork(json){ const T=JSON.parse(json); return JSON.stringify(T.map(t=>{ const out=[]; for(let j=t.from;j<t.to;j++) out.push(labGame(t,j)); return out; })); } // strona-robotnik na serwerze
function* labNeed(list,pairs,n,mk){ const T=[]; for(const e of list) for(const q of pairs){ const r=e.res[q.k]||(e.res[q.k]=[]); if(r.length<n) T.push(Object.assign(mk(e,q),{o:q.o,k:q.k,from:r.length,to:n,_e:e})); } if(T.length) yield T; }
const labOut=R=>R.games>=R.budget||(R.deadline&&Date.now()>R.deadline);
const labMean=(a,n)=>{ n=Math.min(n,a?a.length:0); let s=0; for(let j=0;j<n;j++) s+=a[j]; return n?s/n:null; };
/* ---------- Deck Lab: szukanie lepszej wersji talii ---------- */
const labSpec=keys=>({keys,star:LAB.star,atk:LAB.atk||null});
const labEntry=(keys,ch,meta)=>Object.assign({keys,ch:ch||[],sig:labSig(keys),spec:labSpec(keys),res:{}},meta?{pkg:meta.pkg||null,pkgName:meta.pkgName||null,group:meta.group||null,fixes:meta.fixes||null}:{});
const labMk=(e,q)=>({a:e.spec,b:q.spec});
function labScore(e,opps,n){ let s=0; for(const o of opps) s+=o.w*labMean(e.res[o.k],n); return s; }
function labDiff(v,b,opps,n){ let D=0, V=0; for(const o of opps){ const a=v.res[o.k], c=b.res[o.k]; let s=0, s2=0; for(let j=0;j<n;j++){ const d=a[j]-c[j]; s+=d; s2+=d*d; } const m=s/n, va=Math.max(0,s2/n-m*m)/Math.max(1,n-1); D+=o.w*m; V+=o.w*o.w*va; } return {D,se:Math.sqrt(V)}; }
const labBlk=(O,b)=>O.map(o=>Object.assign({},o,{k:o.k+"@"+b,o:o.o+b*1000})); // blok świeżych ziaren nr b
function labWeights(O,S0,base){ const pop=i=>Math.max(1,parseInt(TDECKS[i].lists,10)||1);
  let tot=0; O.forEach((o,i)=>{ o.w=LAB.goal==="min"?Math.pow(1.05-labMean(base.res[S0[i].k],LAB_SEL),3):pop(o.k); tot+=o.w; }); O.forEach((o,i)=>{ o.w/=tot||1; S0[i].w=o.w; }); }
function labMakeRun(oppIdx,budgetIdx){ const opps=oppIdx.filter(i=>TDECKS[i]).map(i=>({k:i,o:i,name:TDECKS[i].name,spec:{td:i},w:1}));
  return {typ:"lab",opps,start:labEntry({...LAB.base}),budget:LAB_BUDGET[budgetIdx].g,stale:4+2*budgetIdx,games:0,round:0,checked:0,acc:[],top:[],phase:"Start",name:LAB.name,star:LAB.star,atk:LAB.atk,goal:LAB.goal,t0:performance.now()}; }
const labPri=c=>(c.fixes&&c.fixes.length&&c.d)?0.5*(c.d.se||0):0; // v3.2: zamiany naprawiające deficyt z diagnozy dostają łagodny priorytet przy przesiewie (prior, nie dowód)
function* labSearch(R){ const O=R.opps, S0=labBlk(O,0); let base=R.start, stale=0;
  R.phase="Gram wersję wyjściową"; R.rep=S0; yield* labNeed([base],S0,LAB_SEL,labMk); if(R.stop){ R.phase="Zatrzymano"; R.done=true; return; }
  labWeights(O,S0,base); R.startScore=labScore(base,S0,LAB_SEL); R.cur=base; R.curScore=R.startScore;
  const tabu=new Set();
  while(!R.stop&&!labOut(R)&&stale<R.stale){ R.round++; const cands=labMutants(base.keys,LAB_CANDS,tabu,R.sense||(R.sense={rej:0,ex:[]})).map(m=>labEntry(m.keys,m.ch,m)); if(!cands.length){ R.note="Brak kart do zamiany – odblokuj więcej kart, dodaj kategorie albo wyłącz filtr „tylko działające”."; break; }
    R.checked+=cands.length; let alive=cands;
    for(const st of LAB_STAGES){ R.phase=`Runda ${R.round}: ${alive.length} ${alive.length===1?"wersja":"wersje"} × ${st.n} partii z każdym rywalem`;
      yield* labNeed(alive,S0,st.n,labMk); if(R.stop) break;
      for(const c of alive) c.d=labDiff(c,base,S0,st.n); alive.sort((a,b)=>(b.d.D+labPri(b))-(a.d.D+labPri(a))); alive=alive.slice(0,st.keep);
      R.top=alive.map(c=>({ch:c.ch,D:c.d.D,se:c.d.se,n:st.n})); if(alive[0].d.D<-0.02&&st.n>=64) break; }
    if(R.stop) break; const best=alive[0];
    if(best&&best.res[S0[0].k].length>=LAB_SEL&&best.d.D>0){ // potwierdzenie na świeżych partiach (bez tego Lab dopasowuje talię do przypadkowych ziaren)
      const C=labBlk(O,R.round); R.phase=`Runda ${R.round}: potwierdzam najlepszą zmianę na ${LAB_CONF} nowych partiach z każdym rywalem`;
      yield* labNeed([base,best],C,LAB_CONF,labMk); if(R.stop) break; const d=labDiff(best,base,C,LAB_CONF);
      R.top=[{ch:best.ch,D:d.D,se:d.se,n:LAB_CONF}];
      if(d.D>2*d.se&&d.D>0.005){ R.acc.push({ch:best.ch,D:d.D,se:d.se,round:R.round,pkg:best.pkg||null,pkgName:best.pkgName||null,group:best.group||null,fixes:best.fixes||null}); base=best; R.cur=best; R.curScore+=d.D; stale=0; tabu.clear(); continue; } }
    stale++; for(const c of cands) tabu.add(c.sig); }
  if(!R.stop&&R.acc.length){ const F=labBlk(O,999); R.phase="Sprawdzam wynik na zupełnie nowych partiach"; yield* labNeed([R.start,R.cur],F,LAB_LAST,labMk);
    if(!R.stop){ R.rep=F; R.repN=LAB_LAST; R.startScore=labScore(R.start,F,LAB_LAST); R.curScore=labScore(R.cur,F,LAB_LAST); } }
  R.phase=R.stop?"Zatrzymano":R.note?"Koniec":labOut(R)?"Koniec – wykorzystano czas":"Koniec – kolejne zmiany już nic nie dają"; R.top=[]; R.done=true; }
function labSum(R){ if(R.typ==="taktyki") return imitSum(R); if(R.typ==="karta") return labTcSum(R); if(R.typ==="bot") return botSum(R); if(R.typ==="poziomy") return botLvlSum(R); const S={typ:"lab",phase:R.phase,done:!!R.done,games:R.games,budget:R.budget,round:R.round,checked:R.checked,startScore:R.startScore,curScore:R.curScore,note:R.note||"",err:R.err||"",
  acc:R.acc.map(a=>({ch:a.ch,D:a.D,se:a.se,pkg:a.pkg||null,pkgName:a.pkgName||null,group:a.group||null,fixes:a.fixes||null})),top:(R.top||[]).slice(0,3),sense:R.sense||null,ms:R.ms||0,name:R.name,star:R.star,atk:R.atk,goal:R.goal,baseKeys:R.start?R.start.keys:null,keys:R.cur?R.cur.keys:null,softLockTodo:!!LAB.softLockTodo,
  repN:R.repN||LAB_SEL,opps:R.opps.map((o,i)=>{ const k=R.rep?R.rep[i].k:o.k; return {name:o.name,a:labMean(R.start.res[k],LAB_LAST),b:R.cur?labMean(R.cur.res[k],LAB_LAST):null}; })}; return S; }
/* ---------- trening bota: wagi strojone grą samego ze sobą (nowe wagi kontra obecne, każda para talii z mety w obie strony) ---------- */
const BOTW_SPACE={sGust:[0,20,2],sSalv:[0,15,1.5],sSearch:[0,12,1],sDraw:[0.3,2,0.15],sAccel:[0,10,1],sESearch:[0,10,1],sSwitch:[0,12,1],sMin:[0,4,0.5],swRatio:[1,2.5,0.15],retMax:[0,5,1],atLine:[0,150,15],atStep:[0,80,10],atAct:[0,80,10],atMiss:[0,30,3],iDrawHand:[4,12,1],bOther:[0,8,1],atKO:[0,200,20],atDoom:[0,100,10],retDoom:[0,1,1],bExLate:[0,3,1],laPz:[100,600,50],laHp:[0,150,15],laE:[0,40,4],laEvo:[0,60,8],laNoAct:[0,400,50],laHand:[0,10,1],laTh:[0,400,40],laThP:[0,150,15],laTho:[0,1.5,0.15],tgEvo:[0,150,15],tgEng:[0,120,10],tgE:[0,40,5],laMap:[0,300,25],bsMin:[100,300,25],ngMin:[100,250,15],sqK:[1,8,1],sqN:[0,300,20],sqTop:[1,12,1]}; /* la*: look 3 */
const BOTW_PL={laPz:"Myślenie: wartość nagrody",laHp:"Myślenie: wartość HP (na nagrodę)",laE:"Myślenie: wartość przyłączonej Energii",laEvo:"Myślenie: premia za ewolucję",laNoAct:"Myślenie: kara za brak Aktywnego",laHand:"Myślenie: wartość karty na ręce",laTh:"Myślenie: groźba KO (na nagrodę)",laThP:"Myślenie: częściowa groźba (na nagrodę)",laTho:"Myślenie: waga groźby rywala",tgEvo:"Cel: premia za Pokémona, który ewoluuje",tgEng:"Cel: premia za silnik (zdolność)",tgE:"Cel: wartość Energii na celu",laMap:"Myślenie: mapa nagród (KO do wygranej)",bsMin:"Ostatni Boss: minimalna wartość celu",ngMin:"Boss bez KO: minimalna wartość celu",sGust:"Supporter wyciągający (np. Boss)",sSalv:"Supporter ewoluujący z talii",sSearch:"Supporter szukający Pokémonów",sDraw:"Supporter dobierający karty (mnożnik)",sAccel:"Supporter dokładający Energię",sESearch:"Supporter szukający Energii",sSwitch:"Supporter zamieniający Aktywnego",sMin:"Próg zagrania Supportera",swRatio:"Wycofaj, gdy Pokémon z Ławki bije mocniej (×)",retMax:"Najwyższy koszt wycofania",atLine:"Energia: premia dla linii gwiazdy",atStep:"Energia: premia za wyższe stadium",atAct:"Energia: premia dla Aktywnego",atMiss:"Energia: kara za brakujące Energie",iDrawHand:"Itemy dobierające, gdy na ręce mniej niż",bOther:"Najwięcej Pokémonów spoza linii na Ławce",atKO:"Energia: premia, gdy da KO teraz albo w następnej turze",atDoom:"Energia: kara dla Aktywnego, który padnie w turze rywala",retDoom:"Wycofaj Pokémona za 2+ nagrody przed pewnym KO",bExLate:"Nie kładź ex spoza linii, gdy rywalowi zostało ≤N nagród"};
const BOT_STAGES=[{n:1,keep:4},{n:3,keep:2},{n:8,keep:1}], BOT_CANDS=12, BOT_CONF=40;
function botMutate(W,big,look){ const v={...W}, ks=Object.keys(BOTW_SPACE).filter(k=>look||!k.startsWith("la")), n=big?2+Math.floor(Math.random()*3):1+(Math.random()<.4)+(Math.random()<.15), ch=[]; /* boty 08: duże skoki, gdy postęp stoi */
  for(let i=0;i<n;i++){ const k=ks[Math.floor(Math.random()*ks.length)], [lo,hi,st]=BOTW_SPACE[k], d=(Math.random()<.5?-1:1)*st*(1+Math.floor(Math.random()*(big?4:2))), nv=Math.min(hi,Math.max(lo,+((v[k]??BOTW_DEF[k])+d).toFixed(3)));
    if(nv!==v[k]&&!ch.some(c=>c[0]===k)){ ch.push([k,v[k],nv]); v[k]=nv; } } return {W:v,ch}; }
function botFind(name){ name=String(name||"").replace(/^Talia:\s*/,""); const i=TDECKS.findIndex(d=>d.name===name); if(i>=0) return {td:i}; const d=Object.values(DECKS).find(x=>x.name===name); if(!d) return null;
  const D=withDeck(d,()=>deckInfo()); return D.star&&D.n===60?{keys:labToKeys(d.cards),star:d.star||D.star.k,atk:d.atk||null,name:d.name}:null; }
function botPairs(ludzie){ const L=TDECKS.map((d,i)=>({td:i})), P=[]; for(const a of L) for(const b of L) P.push({a,b,w:1});
  for(const h of ludzie||[]){ const s=botFind(h.bot), g=botFind(h.gracz); if(s&&g) P.push({a:s,b:g,w:Math.min(3,h.n||1),ludzie:1}); }
  P.forEach((q,i)=>{ q.k=i; q.o=900+i; }); return P; }
function botScore(c,P,n){ let s=0, v=0, tw=0; for(const q of P){ const r=c.res[q.k], m=labMean(r,n); let s2=0; for(let j=0;j<n;j++) s2+=(r[j]-m)**2; s+=q.w*m; v+=q.w*q.w*(s2/Math.max(1,n-1))/n; tw+=q.w; } return {s:s/tw,se:Math.sqrt(v)/tw}; }
function botDiff(c,B,P,n){ let D=0, V=0, tw=0; for(const q of P){ const a=c.res[q.k], b=B.res[q.k]; let s=0, s2=0; for(let j=0;j<n;j++){ const d=a[j]-b[j]; s+=d; s2+=d*d; } const m=s/n, va=Math.max(0,s2/n-m*m)/Math.max(1,n-1); D+=q.w*m; V+=q.w*q.w*va; tw+=q.w; } return {D:D/tw,se:Math.sqrt(V)/tw}; }
function botMakeRun(job){ const W0=Object.assign({},BOTW_DEF,BOTW), im=(job.imit||[]).filter(g=>g.wygral); return {typ:"bot",look:job.look!==false,imit:im.length>=IMIT_MIN?im:[],imitN:im.length,pairs:botPairs(job.ludzie),W0,W:{...W0},budget:job.partii||5e6,deadline:job.minuty?Date.now()+job.minuty*60000:0,games:0,round:0,checked:0,acc:[],top:[],phase:"Start",t0:performance.now(),ludzie:(job.ludzie||[]).length}; }
/* kandydat gra przeciw obecnej wersji ORAZ przeciw botowi domyślnemu; porównanie parami z obecną wersją na tych samych partiach (chroni przed „papier-kamień-nożyce”) */
function* botSearch(R){ const P0=R.pairs, P2=[]; for(const ow of [0,1]) for(const q of P0) P2.push(Object.assign({},q,{ow,k:P2.length,o:P2.length+900})); let stale=R.stale0||0;
  while(!R.stop&&!labOut(R)&&stale<(R.deadline?1e9:40)){ /* boty 08: przy treningu na czas szukaj do końca */ if(R.onRound) R.onRound(stale); /* 2026-11-27: punkt kontrolny */ R.round++; const P=labBlk(P2,R.round*2), cur=R.W, B={W:cur,res:{}}, cands=[], seen=new Set([JSON.stringify(cur)]);
    for(let g=0;cands.length<BOT_CANDS&&g<300;g++){ const m=botMutate(cur,stale>=4&&g%2===1,R.look), sig=JSON.stringify(m.W); if(!m.ch.length||seen.has(sig)) continue; seen.add(sig); cands.push({W:m.W,ch:m.ch,res:{}}); }
    R.checked+=cands.length; let alive=cands; const lk=R.look?{look:1}:{}, mk=(e,q)=>({a:Object.assign({},q.a,{W:e.W},lk),b:Object.assign({},q.b,{W:q.ow?BOTW_DEF:cur},lk)}); /* 2026-11-27: look */
    for(const st of BOT_STAGES){ R.phase=`Runda ${R.round}: ${alive.length} ${alive.length===1?"wersja":"wersje"} bota × ${(st.n*P.length).toLocaleString("pl-PL")} partii`;
      yield* labNeed([B,...alive],P,st.n,mk); if(R.stop) break;
      for(const c of alive) c.d=botDiff(c,B,P,st.n); alive.sort((a,b)=>b.d.D-a.d.D); alive=alive.slice(0,st.keep);
      R.top=alive.map(c=>({ch:c.ch,D:c.d.D,se:c.d.se,n:st.n*P.length})); if(alive[0].d.D<-0.01&&st.n>=3) break; }
    if(R.stop) break; const b=alive[0], last=BOT_STAGES[BOT_STAGES.length-1].n;
    if(b&&b.res[P[0].k].length>=last&&b.d.D>0){ const C=labBlk(P2,R.round*2+1), Bc={W:cur,res:{}}; R.phase=`Runda ${R.round}: potwierdzam najlepszą wersję na ${(BOT_CONF*P2.length).toLocaleString("pl-PL")} nowych partiach`;
      yield* labNeed([Bc,b],C,BOT_CONF,mk); if(R.stop) break; const d=botDiff(b,Bc,C,BOT_CONF); R.top=[{ch:b.ch,D:d.D,se:d.se,n:BOT_CONF*P2.length}];
      const ok=d.D>2*d.se&&d.D>0.004; (R.hist=R.hist||[]).push({r:R.round,ch:b.ch,D:+d.D.toFixed(4),se:+d.se.toFixed(4),ok}); if(R.hist.length>60) R.hist.shift();
      if(ok){ R.acc.push({ch:b.ch,D:d.D,se:d.se,round:R.round}); R.W=b.W; stale=0; continue; } }
    if(R.imit.length){ // drugi cel: decyzje bliższe zwycięzcom, o ile bot nie gra przez to gorzej sam ze sobą
      const i0=imitScore(R.imit,cur), sc=cands.map(c=>({c,im:imitScore(R.imit,c.W)})).sort((a,b)=>b.im.s-a.im.s)[0];
      if(sc&&sc.im.s-i0.s>=0.02&&sc.im.n>=50){ const C=labBlk(P2,R.round*2+1), Bc={W:cur,res:{}}, b2=sc.c; R.phase=`Runda ${R.round}: wersja bliższa graczom – sprawdzam, czy nie gra gorzej`;
        yield* labNeed([Bc,b2],C,BOT_CONF,mk); if(R.stop) break; const d=botDiff(b2,Bc,C,BOT_CONF);
        if(d.D>-0.003&&d.D+2*d.se>0){ R.acc.push({ch:b2.ch,D:d.D,se:d.se,round:R.round,imit:+(sc.im.s-i0.s).toFixed(3)}); R.W=b2.W; stale=0; continue; } } }
    stale++; }
  R.phase=R.stop?"Zatrzymano":labOut(R)?"Koniec – wykorzystano czas":"Koniec – kolejne zmiany już nic nie dają"; R.top=[]; R.done=true; }
function botSum(R){ return {typ:"bot",phase:R.phase,done:!!R.done,games:R.games,budget:R.budget,deadline:R.deadline,round:R.round,checked:R.checked,acc:R.acc,top:(R.top||[]).slice(0,3),W0:R.W0,W:R.W,ms:R.ms||0,err:R.err||"",ludzie:R.pairs.filter(q=>q.ludzie).length,pary:R.pairs.length,hist:R.hist||[],imitN:R.imitN||0,imitOn:!!(R.imit&&R.imit.length)}; }
/* ---------- trening bota na tym urządzeniu (2026-11-26): Web Workery z kopią silnika bez DOM, paczki po 40 partii jak runner.py ---------- */
const BOT_LEN=[30,60,120,240,480,720], BOT_SRV_MAX=180, BOT_PEND="lab-bot-wynik";
const botMinTxt=m=>m<60?m+" min":(m/60)+" h";
const botThrMax=()=>Math.max(1,Math.min(32,navigator.hardwareConcurrency||4));
const botThrDef=()=>Math.max(1,botThrMax()-1);
const botThrTxt=n=>n+" "+(n===1?"wątek":n<5?"wątki":"wątków");
LAB.botMin=BOT_LEN.includes(+lsGet("lab-botmin"))?+lsGet("lab-botmin"):60; LAB.botThr=Math.min(botThrMax(),+lsGet("lab-botthr")||botThrDef()); LAB.botLook=lsGet("lab-botlook")!=="0"; LAB.bot=null;
function labWkShim(base){ /* uruchamiane w Workerze przed kodem strony: atrapa DOM, tylko odczyt z serwera */
  const h={get(t,k){ if(k===Symbol.toPrimitive) return ()=>""; if(k==="length") return 0; if(k===Symbol.iterator) return function*(){}; if(k==="then") return undefined; return D; }, apply(){ return D; }, construct(){ return D; }, set(){ return true; }};
  const D=new Proxy(function(){},h);
  self.window=self; self.document=new Proxy({},{get:(t,k)=>k==="readyState"?"complete":k==="querySelectorAll"||k==="getElementsByTagName"?()=>[]:k==="cookie"?"":D,set:()=>true});
  self.localStorage={getItem:()=>null,setItem(){},removeItem(){},key:()=>null,length:0}; self.sessionStorage=self.localStorage;
  self.history={replaceState(){},pushState(){}}; self.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
  self.requestAnimationFrame=f=>setTimeout(f,16); self.getComputedStyle=()=>D; self.innerWidth=1200; self.innerHeight=800;
  for(const k of ["IntersectionObserver","ResizeObserver","MutationObserver","Image","Audio","HTMLElement","Element","Node","Event","CustomEvent","DOMParser","alert","confirm","prompt","scrollTo","open","print","CSS","visualViewport","screen","speechSynthesis","Option"]) if(!(k in self)) self[k]=D;
  const f0=self.fetch.bind(self); self.fetch=(u,o)=>o&&o.method&&o.method!=="GET"?Promise.reject(new Error("robotnik: tylko odczyt")):f0(typeof u==="string"?new URL(u,base).href:u,o);
  self.onmessage=e=>{ const m=e.data; if(m.k==="ready"){ let r=false; try{ r=!!READY&&FLOWX.rdone!==false; }catch(x){} postMessage({k:"ready",r}); return; }
    if(m.k==="w"){ try{ postMessage({k:"res",id:m.id,r:labWork(m.j)}); }catch(x){ postMessage({k:"err",id:m.id,e:String(x&&x.message||x)}); } } }; }
/* @if bot_worker */
function labWkUrl(extra){ const S=[...document.scripts].find(s=>!s.src&&s.textContent.includes("function labWkShim")); if(!S) throw new Error("brak kodu strony");
  return URL.createObjectURL(new Blob([`(${labWkShim})(${JSON.stringify(location.href)});\n`+S.textContent+(extra||"")],{type:"text/javascript"})); } /* wspólne dla puli labu i Workera bota */
function labWkPool(n){ const url=labWkUrl();
/* @else */
function labWkPool(n){ const S=[...document.scripts].find(s=>!s.src&&s.textContent.includes("function labWkShim")); if(!S) throw new Error("brak kodu strony");
  const url=URL.createObjectURL(new Blob([`(${labWkShim})(${JSON.stringify(location.href)});\n`+S.textContent],{type:"text/javascript"}));
/* @endif */
  const P={url,ws:[],free:[],q:[],cb:{},seq:0,err:null,ok:0};
  for(let i=0;i<n;i++){ const w=new Worker(url); P.ws.push(w);
    w.onmessage=e=>{ const m=e.data; if(m.k==="ready"){ if(m.r&&!w._ok){ w._ok=1; P.ok++; P.free.push(w); labWkPoolPump(P); } return; }
      const c=P.cb[m.id]; delete P.cb[m.id]; P.free.push(w); labWkPoolPump(P); if(c){ if(m.k==="err") c.no(new Error(m.e)); else c.ok(m.r); } };
    w.onerror=e=>{ P.err=e.message||"błąd wątku"; for(const id in P.cb){ P.cb[id].no(new Error(P.err)); delete P.cb[id]; } }; }
  P.ping=setInterval(()=>{ for(const w of P.ws) if(!w._ok) w.postMessage({k:"ready"}); },500); return P; }
function labWkPoolPump(P){ while(P.free.length&&P.q.length){ const w=P.free.shift(), [id,j]=P.q.shift(); w.postMessage({k:"w",id,j}); } }
function labWkPoolRun(P,j){ return new Promise((ok,no)=>{ if(P.err) return no(new Error(P.err)); const id=++P.seq; P.cb[id]={ok,no}; P.q.push([id,j]); labWkPoolPump(P); }); }
function labWkPoolEnd(P){ if(!P) return; clearInterval(P.ping); for(const w of P.ws) w.terminate(); if(P.url){ try{ URL.revokeObjectURL(P.url); }catch(e){} P.url=null; } }
async function labWkPoolRemote(P,T){ const CH=40, packs=[]; let cur=[], n=0;
  T.forEach((t,ti)=>{ for(let f=t.from;f<t.to;f=Math.min(t.to,f+CH)){ const b=Math.min(t.to,f+CH); if(cur.length&&n+(b-f)>CH){ packs.push(cur); cur=[]; n=0; } cur.push([ti,f,b]); n+=b-f; } }); if(cur.length) packs.push(cur);
  const out=T.map(()=>({}));
  await Promise.all(packs.map(async pk=>{ const res=JSON.parse(await labWkPoolRun(P,JSON.stringify(pk.map(([ti,a,b])=>Object.assign({},T[ti],{from:a,to:b}))))); pk.forEach(([ti,a],i)=>{ out[ti][a]=res[i]; }); }));
  return out.map(o=>Object.keys(o).map(Number).sort((a,b)=>a-b).flatMap(a=>o[a])); }
function botPend(){ try{ return JSON.parse(lsGet(BOT_PEND)||"null"); }catch(e){ return null; } }
function botPendDel(){ try{ localStorage.removeItem(BOT_PEND); }catch(e){} }
async function botSend(d){ try{ const r=await fetch("api/lab/wagi",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(d)}); const j=await r.json().catch(()=>({}));
    if(r.ok){ botPendDel(); if(j.zapisano){ try{ const w=await fetch("data/bot-wagi.json",{cache:"no-store"}).then(x=>x.json()); Object.assign(BOTW,w.w); BOTW_INFO=w; }catch(e){} } return j.zapisano?`Nowe wagi bota zapisane na serwerze – wersja v${j.wersja}.`:"Wynik zapisany na serwerze, wagi bota bez zmian."; }
    if(r.status===409){ botPendDel(); return "Nie zapisano: "+(j.error||"wagi zmieniły się w trakcie treningu")+"."; }
    return "Serwer nie przyjął wyniku ("+(j.error||r.status)+") – spróbuj „Wyślij wynik” później."; }
  catch(e){ return "Brak połączenia z serwerem – wynik czeka na tym urządzeniu („Wyślij wynik”)."; } }
const botLeftTxt=ms=>{ const m=Math.max(0,Math.round(ms/60000)); return m<60?m+" min":Math.floor(m/60)+" h"+(m%60?" "+(m%60)+" min":""); };
/* 2026-11-27: po każdej rundzie stan treningu (wagi, przyjęte zmiany, runda, pozostały czas) trafia do localStorage – przerwany trening da się wznowić */
async function botLocal(res){ if(LAB.bot&&!LAB.bot.done) return; const n=LAB.botThr, min=res?res.minuty:LAB.botMin, left=res?res.left:min*60000, look=res?!!res.look:LAB.botLook;
  if(!confirm(res?`Wznowić przerwany trening bota? Zostało ${botLeftTxt(left)} (${botThrTxt(n)}).\n\nRunda ${res.round}, przyjęte zmiany wag: ${(res.acc||[]).length}. Karta musi zostać otwarta, a komputer nie może zasnąć.`
    :`Trenować bota na tym urządzeniu przez ${botMinTxt(min)} (${botThrTxt(n)})?\n\n${look?"Bot myśli 1 ruch do przodu, jak Mistrz w grze z ludźmi – partie są kilka razy wolniejsze, ale trening stroi też ocenę pozycji.\n\n":"Uwaga: trening bez myślenia, a Mistrz w grze myśli 1 ruch do przodu – wagi mogą mu mniej pasować.\n\n"}Karta musi zostać otwarta, a komputer nie może zasnąć. Jeśli nowa wersja wygra wyraźnie częściej, wagi trafią na serwer i zastąpią bota poziomu Mistrz u wszystkich graczy.`)) return;
  let dane; try{ const r=await fetch("api/lab/bot-dane",{cache:"no-store"}); if(!r.ok) throw 0; dane=await r.json(); }catch(e){ toast("Nie udało się pobrać danych z serwera."); return; }
  if(((BOTW_INFO&&BOTW_INFO.wersja)||0)!==(dane.wersja||0)){ toast("Na serwerze są nowsze wagi bota – odśwież stronę."); return; }
  if(res&&(res.wersja0||0)!==(dane.wersja||0)){ toast("Wagi bota na serwerze zmieniły się od przerwania – tego treningu nie da się wznowić."); return; }
  const R=botMakeRun({typ:"bot",minuty:left/60000,ludzie:dane.ludzie,imit:dane.imit}); Object.assign(R,{wersja0:dane.wersja||0,thr:n,min,look,phase:`Uruchamiam ${botThrTxt(n)}…`});
  if(res){ Object.assign(R,{W0:res.W0,W:res.W,acc:res.acc||[],round:res.round||0,games:res.games||0,checked:res.checked||0,hist:res.hist||[],stale0:res.stale||0}); R.t0=performance.now()-(res.ms||0); }
  LAB.bot=R; labSrvPaint();
  let P=null, wl=null, nAcc=R.acc.length; const keep=async()=>{ try{ if(!wl||wl.released) wl=await navigator.wakeLock.request("screen"); }catch(e){} };
  const vis=()=>{ if(document.visibilityState==="visible"&&!R.done) keep(); }; document.addEventListener("visibilitychange",vis); await keep();
  const pack=st=>{ const d={wersja0:R.wersja0,minuty:min,urzadzenie:botThrTxt(n)+(look?", myślenie 1 ruch do przodu":""),wynik:botSum(R)};
    if(st!=null) d.wznow={wersja0:R.wersja0,minuty:min,look,left:R.deadline-Date.now(),W0:R.W0,W:R.W,acc:R.acc,round:R.round,games:R.games,checked:R.checked,hist:R.hist||[],stale:st,ms:performance.now()-R.t0,t:Date.now()};
    return d; };
  let lastSt=R.stale0||0; R.onRound=st=>{ lastSt=st; lsSet(BOT_PEND,JSON.stringify(pack(st))); };
  try{ P=labWkPool(n); const it=botSearch(R); let shown=0;
    for(;;){ const nx=it.next(); if(nx.done) break; const T=nx.value, TJ=T.map(({_e,...x})=>x); let res2;
      for(let tr=0;;tr++){ try{ res2=await labWkPoolRemote(P,TJ); break; }
        catch(e){ if(tr>=3||R.stop) throw e; R.phase=`Wątek przestał działać – uruchamiam wątki od nowa (próba ${tr+1})…`; labSrvPaint(); labWkPoolEnd(P); P=labWkPool(n); } } /* 2026-11-27 */
      T.forEach((t,i)=>{ t._e.res[t.k].push(...res2[i]); R.games+=res2[i].length; }); R.ms=performance.now()-R.t0;
      if(R.acc.length!==nAcc){ nAcc=R.acc.length; lsSet(BOT_PEND,JSON.stringify(pack(lastSt))); }
      if(performance.now()-shown>1000){ shown=performance.now(); labSrvPaint(); } } }
  catch(e){ R.err=String(e&&e.message||e); R.phase="Błąd: "+R.err; }
  labWkPoolEnd(P); document.removeEventListener("visibilitychange",vis); try{ wl&&wl.release(); }catch(e){}
  R.ms=performance.now()-R.t0; R.done=true; labSrvPaint();
  if(R.err&&!R.stop&&R.deadline-Date.now()>60000){ R.msg="Trening przerwał błąd – stan z ostatniej pełnej rundy jest zapisany na tym urządzeniu, możesz go wznowić."; }
  else if(R.err&&!R.acc.length){ R.msg="Trening przerwał błąd – wagi bota bez zmian."; botPendDel(); }
  else if(!R.acc.length&&!R.err){ botPendDel(); R.msg=await botSend(pack()); }
  else { lsSet(BOT_PEND,JSON.stringify(pack())); R.msg="Wysyłam wynik na serwer…"; labSrvPaint(); R.msg=await botSend(pack()); }
  labSrvPaint(); labPoll(); }
function botLocalHtml(){ const R=LAB.bot;
  if(R) return `<div id="labBotRun">${labRunHtml(botSum(R),{stop:R.done?"":"data-labbotstop"})}${R.done?`<p class="hint"><b>${esc(R.msg||"")}</b></p><div class="labbtns"><button class="btn" type="button" data-labbotok>OK</button></div>`
    :`<p class="hint" style="font-size:12px">💻 Liczy to urządzenie: ${botThrTxt(R.thr)}${R.games>200&&R.ms?` · ${Math.round(R.games/(R.ms/1000)).toLocaleString("pl-PL")} partii/s`:""}. Nie zamykaj tej karty; zmiany przyjęte po drodze są zapamiętane na tym urządzeniu.</p>`}</div>`;
  const m=LAB.botMin, srvOk=m<=BOT_SRV_MAX, n=LAB.botThr, pd=botPend();
  return `<p class="labml">Trenuj bota teraz</p><div class="labseg">${BOT_LEN.map(x=>`<button type="button" data-labbotmin="${x}" aria-pressed="${x===m}">${botMinTxt(x)}</button>`).join("")}</div>
   <label class="labchk">Wątki na tym urządzeniu <select id="labBotThr">${Array.from({length:botThrMax()},(_,i)=>i+1).map(i=>`<option value="${i}"${i===n?" selected":""}>${i}</option>`).join("")}</select> <small class="hint">z ${botThrMax()}</small></label>
   <label class="labchk"><input type="checkbox" id="labBotLook"${LAB.botLook?" checked":""}> Myślenie 1 ruch do przodu <small class="hint">(jak Mistrz w grze z ludźmi; kilka razy wolniej)</small></label>
   <div class="labbtns"><button class="btn" type="button" data-labbot${srvOk?"":" disabled"}>🖥 Na serwerze${srvOk?"":" (najwyżej 3 h)"}</button><button class="btn primary" type="button" data-labbotlocal>💻 Na tym urządzeniu</button></div>
   <p class="hint" style="font-size:12px">„Na serwerze” – liczy serwer domowy (3 wątki), najwyżej 3 h. „Na tym urządzeniu” – liczy ta przeglądarka na wybranej liczbie wątków; karta musi zostać otwarta, a komputer nie może zasnąć. Wynik trafia na serwer po końcu albo po „Zatrzymaj”.</p>
   ${botPendHtml(pd)}`; }
function botPendHtml(pd){ if(!pd) return ""; const nA=((pd.wynik&&pd.wynik.acc)||[]).length, z=pd.wznow, can=z&&z.left>60000&&(z.wersja0||0)===((BOTW_INFO&&BOTW_INFO.wersja)||0);
  if(!can&&!nA) return "";
  return `<p class="hint">${can?`Na tym urządzeniu jest przerwany trening bota (zapis ${esc(new Date(z.t).toLocaleString("pl-PL"))}): runda ${z.round}, ${(z.games||0).toLocaleString("pl-PL")} partii, przyjęte zmiany wag: ${nA}, zostało ${botLeftTxt(z.left)}. Liczba wątków – jak wybrana wyżej.`:`Na tym urządzeniu czeka niewysłany wynik treningu (${nA} zmian wag).`}</p>
   <div class="labbtns">${can?`<button class="btn primary" type="button" data-labbotresume>▶ Wznów trening</button>`:""}${nA?`<button class="btn" type="button" data-labbotsend>Wyślij wynik</button>`:""}<button class="btn" type="button" data-labbotdrop>Odrzuć</button></div>`; }
/* ---------- kalibracja poziomów: siła pomyłek s dobrana bisekcją tak, by poziom wygrywał z botem pierwotnym ok. cel% partii ---------- */
function botLvlRun(job){ return {typ:"poziomy",pairs:botPairs([]),budget:5e6,deadline:0,games:0,round:0,checked:0,acc:[],top:[],phase:"Start",t0:performance.now(),poz:{},wersja:BOTW_INFO?BOTW_INFO.wersja||0:0}; }
function* botLvlSearch(R){ const P0=R.pairs, def=Object.assign({},BOTW_DEF), N=6; let blk=5000;
  const play=function*(W){ const e={res:{}}, P=labBlk(P0,blk++); yield* labNeed([e],P,N,(x,q)=>({a:Object.assign({},q.a,{W}),b:Object.assign({},q.b,{W:def})})); let s=0; for(const q of P) s+=labMean(e.res[q.k],N); return s/P.length; };
  for(const L of BOT_LVL.filter(l=>l.cel)){ let lo=0, hi=2.5, best=null;
    for(let it=0;it<7&&!R.stop;it++){ const sv=(lo+hi)/2; R.phase=`${L.n}: próba ${it+1}/7 (siła pomyłek ${sv.toFixed(2)})`; const wr=yield* play(Object.assign({},def,botLvlMis(sv)));
      if(!best||Math.abs(wr-L.cel)<Math.abs(best.wr-L.cel)) best={s:+sv.toFixed(3),wr:+wr.toFixed(3)}; if(wr>L.cel) lo=sv; else hi=sv; R.checked++; }
    R.poz[L.id]=best; if(R.stop) break; }
  if(!R.stop){ R.phase="🔴 Mistrz: mierzę siłę wytrenowanego bota"; const wr=yield* play(Object.assign({},def,BOTW,botLvlMis(0))); R.poz.trudny={wr:+wr.toFixed(3)}; R.poz.normalny={s:0,wr:.5}; }
  R.phase=R.stop?"Zatrzymano":"Poziomy skalibrowane"; R.done=true; }
function botLvlSum(R){ return {typ:"poziomy",phase:R.phase,done:!!R.done,games:R.games,budget:R.budget,round:0,checked:R.checked,poziomy:R.poz,wersja:R.wersja,ms:R.ms||0,err:R.err||""}; }
function botLvlTab(P){ return `<div class="dkcmpw"><table class="dkcmp"><thead><tr><th>Poziom</th><th title="Jak często ten poziom wygrywa z Liderem Sali">Wygrywa</th><th title="Siła pomyłek bota">Pomyłki</th></tr></thead><tbody>${BOT_LVL.map(l=>{ const x=P&&P[l.id]; return `<tr><th>${l.n}</th><td>${x&&x.wr!=null?mPct(x.wr):"—"}</td><td>${l.id==="trudny"?"wytrenowany":x&&x.s!=null?x.s:"—"}</td></tr>`; }).join("")}</tbody></table></div>`; }
/* ---------- nauka z partii ludzi: odtwarzanie zapisu ruchów i porównanie decyzji człowieka z tym, co zrobiłby bot ---------- */
const IMIT_MIN=20; // od tylu wygranych partii ludzi z zapisem ruchów imitacja wchodzi do nocnego treningu
function imitGame(g,W){ const R=g.rec; if(!R||!R.decks||!R.calls) return [];
  const A=duelSide(R.decks[0]), B=duelSide(R.decks[1]), H=(R.opt&&R.opt.human)||0; A.W=Object.assign({},BOTW_DEF,R.bw||{},W||{}); B.W=R.bwB?Object.assign({},BOTW_DEF,R.bwB):Object.assign({},BOTW_DEF,R.bw||{}); B.look=R.lookB!=null?R.lookB:(R.lvl==="trudny"?1:0);
  const G=makeGame(A,B,R.seed,null,R.opt||{human:0}), out=[];
  for(const c of R.calls){ if(c[0]==="act"){ try{ G.rngTo(c[2]); const m=G.legal().find(x=>x.id===c[1][0]); if(m&&m.k!=="end"||m&&m.k==="end"){ const p=G.P[H], card=m.hi!=null?p.hand[m.hi]:null, adv=G.botAdvice(H);
          out.push({k:m.k,card:card?card.n:null,sup:!!card&&card.sub==="Supporter",gust:!!card&&(card._roles||[]).includes("gust"),f:m.f&&m.f.c?m.f.c.n:null,fAct:!!m.f&&m.f===p.act,lab:m.label||"",adv}); } }catch(e){} }
    try{ gpRecRun(G,c); }catch(e){ break; } }
  return out; }
function imitAgree(ds){ const a={sup:[0,0],e:[0,0],gust:[0,0],ret:[0,0],atk:[0,0]};
  for(const d of ds){ const v=d.adv;
    if(d.sup){ a.sup[1]++; if(v.sup===d.card) a.sup[0]++; }
    if(d.k==="energy"){ a.e[1]++; if(v.e===d.f) a.e[0]++; }
    if(d.gust){ a.gust[1]++; if(v.gust) a.gust[0]++; }
    if(d.k==="retreat"){ a.ret[1]++; if(v.sw) a.ret[0]++; }
    if(d.k==="attack"){ a.atk[1]++; if(v.atk&&d.lab.includes(v.atk)) a.atk[0]++; } }
  return a; }
function imitScore(games,W){ let s=0,n=0; for(const g of games){ const a=imitAgree(imitGame(g,W)); for(const k in a){ s+=a[k][0]; n+=a[k][1]; } } return {s:n?s/n:0,n}; }
/* raport taktyk z wygranych partii: per talia gracza */
function imitReport(games){ const by={}, all={g:0,dec:0};
  for(const g of games){ const ds=imitGame(g); const t=by[g.talia]||(by[g.talia]={talia:g.talia,partii:0,wygrane:0,boss:[],lawka:[],eAct:[0,0],sup:{},zg:{sup:[0,0],e:[0,0],gust:[0,0],ret:[0,0],atk:[0,0]}});
    t.partii++; if(!g.wygral) continue; t.wygrane++; all.g++; all.dec+=ds.length; const a=imitAgree(ds); for(const k in a){ t.zg[k][0]+=a[k][0]; t.zg[k][1]+=a[k][1]; }
    for(const d of ds){ if(d.gust) t.boss.push(d.adv.opz); if(d.k==="end") t.lawka.push(d.adv.bench); if(d.k==="energy"){ t.eAct[1]++; if(d.fAct) t.eAct[0]++; } if(d.sup) t.sup[d.card]=(t.sup[d.card]||0)+1; } }
  const avg=a=>a.length?+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1):null, pc=x=>x[1]?Math.round(x[0]/x[1]*100):null;
  const talie=Object.values(by).map(t=>({talia:t.talia,partii:t.partii,wygrane:t.wygrane,boss_przy_nagrodach_rywala:avg(t.boss),boss_razy:t.boss.length,lawka_na_koniec_tury:avg(t.lawka),energia_na_aktywnego_proc:pc(t.eAct),
    supportery:Object.entries(t.sup).sort((a,b)=>b[1]-a[1]).slice(0,4),zgodnosc_bota_proc:Object.fromEntries(Object.entries(t.zg).map(([k,v])=>[k,pc(v)])),decyzji:Object.values(t.zg).reduce((a,v)=>a+v[1],0)})).sort((a,b)=>b.wygrane-a.wygrane);
  return {partii:games.length,wygranych:all.g,decyzji:all.dec,talie,prog:IMIT_MIN}; }
function imitRun(job){ return {typ:"taktyki",games:0,budget:1,round:0,checked:0,acc:[],phase:"Start",t0:performance.now(),imit:job.imit||[]}; }
function* imitSearch(R){ R.phase=`Odtwarzam ${R.imit.length} partii`; R.raport=imitReport(R.imit); R.games=R.imit.length; R.phase="Raport gotowy"; R.done=true; }
function imitSum(R){ return {typ:"taktyki",phase:R.phase,done:!!R.done,games:R.games,budget:1,ms:R.ms||0,err:R.err||"",raport:R.raport||null}; }
const IMIT_PL={sup:"Supporter",e:"Energia",gust:"Boss",ret:"wycofanie",atk:"atak"};
function imitHtml(T){ if(!T) return `<p class="hint" style="font-size:12px">Raport taktyk ludzi pojawi się po pierwszej nocnej analizie partii.</p>`;
  let h=`<p class="hint" style="font-size:12px">Z ${T.partii} partii ludzi z zapisem ruchów ${T.wygranych} wygrali ludzie (${T.decyzji} decyzji). ${T.wygranych<T.prog?`Bot zacznie naśladować zwycięzców w nocnym treningu od ${T.prog} wygranych partii – brakuje jeszcze ${T.prog-T.wygranych}.`:"Bot uczy się naśladować zwycięzców w nocnym treningu."}</p>`;
  const L=T.talie.filter(t=>t.wygrane); if(!L.length) return h;
  return h+`<ul class="labtop">${L.map(t=>{ const z=Object.entries(t.zgodnosc_bota_proc).filter(([,v])=>v!=null); return `<li><b>${esc(t.talia)}</b> <small>(${t.wygrane} wygr.)</small>: ${t.boss_razy?`Boss ×${t.boss_razy}, gdy rywal miał średnio ${t.boss_przy_nagrodach_rywala} nagród · `:""}Ławka na koniec tury ${t.lawka_na_koniec_tury??"—"} · Energia do Aktywnego ${t.energia_na_aktywnego_proc??"—"}%${t.supportery.length?` · Supportery: ${t.supportery.map(([n,q])=>`${esc(n)} ×${q}`).join(", ")}`:""}<br><small>Bot podjąłby te same decyzje: ${z.map(([k,v])=>`${IMIT_PL[k]} ${v}%`).join(", ")||"—"}</small></li>`; }).join("")}</ul>`; }
/* ---------- sterowniki: przeglądarka (kawałki po 45 ms) i serwer (paczki do stron-robotników) ---------- */
function labDriveLocal(R,it,paint,done){ let T=null, ti=0, shown=0;
  const pump=()=>{ if(LAB.run!==R) return; const t0=performance.now(), g0=R.games; let fin=false;
    try{ while(performance.now()-t0<45){ if(R.stop) T=null;
        if(!T||ti>=T.length){ const nx=it.next(); if(nx.done){ fin=true; break; } T=nx.value; ti=0; continue; }
        const t=T[ti], arr=t._e.res[t.k]; if(arr.length<t.to){ arr.push(labGame(t,arr.length)); R.games++; } else ti++; } }
    catch(e){ console.error(e); R.err=e.message; R.phase="Błąd: "+e.message; R.done=true; fin=true; }
    if(R.games>g0) LAB_MS=LAB_MS*.9+.1*(performance.now()-t0)/(R.games-g0); R.ms=performance.now()-R.t0;
    if(fin){ done(); return; } if(performance.now()-shown>400){ shown=performance.now(); paint(); } setTimeout(pump,0); };
  setTimeout(pump,20); }
async function labServerRun(json){ const job=JSON.parse(json); for(let i=0;i<480&&!READY;i++) await new Promise(r=>setTimeout(r,250)); if(!READY) throw new Error("karty się nie wczytały");
  if(window.STORE_P) await Promise.race([window.STORE_P.catch(()=>{}),new Promise(r=>setTimeout(r,30000))]); /* P9: talie graczy z serwera */
  let R, it;
  if(job.typ==="bot"){ R=botMakeRun(job); it=botSearch(R); }
  else if(job.typ==="taktyki"){ R=imitRun(job); it=imitSearch(R); }
  else if(job.typ==="poziomy"){ R=botLvlRun(job); it=botLvlSearch(R); }
  else if(job.typ==="karta"){ await labLoadEff(); LAB.base={...job.base}; LAB.star=job.star; LAB.atk=job.atk||null; LAB.name=job.nazwa||"Talia"; LAB.locks={}; for(const k of job.locks||[]) LAB.locks[k]=true; LAB.noMarks=new Set(job.noMarks||[]); LAB.onlyOk=job.onlyOk!==false; LAB.goal="avg"; R=labTcRun(job); R.name=String(job.nazwa||"").split(":")[0]; it=labTcSearch(R); }
  else { await labLoadEff(); for(let i=0;i<40&&!(LAB.eff&&LAB.eff.zmieniono!==undefined);i++) await new Promise(r=>setTimeout(r,250));
    LAB.base={...job.base}; LAB.star=job.star; LAB.atk=job.atk||null; LAB.name=job.nazwa||"Talia"; LAB.locks={}; for(const k of job.locks||[]) LAB.locks[k]=true;
    LAB.noMarks=new Set(job.noMarks||[]); LAB.onlyOk=job.onlyOk!==false; LAB.softLockTodo=job.softLockTodo!==false; LAB.goal=job.goal==="min"?"min":"avg"; LAB.bold=Math.max(1,Math.min(4,job.bold|0||2)); LAB.cats=new Set(job.cats&&job.cats.length?job.cats:LAB_CATS.map(x=>x[0]));
    R=labMakeRun(job.opps||[],Math.max(0,Math.min(2,job.budget|0))); it=labSearch(R); }
  LAB.run=R; R.t0=performance.now();
  try{ for(;;){ const nx=it.next(); if(nx.done) break; const T=nx.value;
      const res=JSON.parse(await window.labRemote(JSON.stringify(T.map(({_e,...x})=>x))));
      T.forEach((t,i)=>{ t._e.res[t.k].push(...res[i]); R.games+=res[i].length; }); R.ms=performance.now()-R.t0;
      if(await window.labReport(JSON.stringify(labSum(R)))==="stop") R.stop=true; } }
  catch(e){ R.err=String(e&&e.message||e); R.phase="Błąd: "+R.err; R.done=true; }
  R.ms=performance.now()-R.t0; return JSON.stringify(labSum(R)); }
/* ---------- widok ---------- */
const labChTxt=ch=>{ const m=new Map(); for(const [r,a] of ch){ const k=r+">"+a; m.set(k,(m.get(k)||0)+1); } return [...m].map(([k,q])=>{ const [r,a]=k.split(">"); return `<span class="bad">−${q} ${esc(labNm(r))}</span> <span class="ok">+${q} ${esc(labNm(a))}</span>`; }).join(" · "); };
const botChTxt=ch=>ch.map(([k,a,b])=>`${esc(BOTW_PL[k]||k)}: <b>${a}</b> → <b>${b}</b>`).join(" · ");
const labPct=x=>(x>=0?"+":"−")+Math.abs(x*100).toFixed(1)+"%";
function labEta(S){ if(S.done) return ""; let ms=null; if(S.deadline) ms=Math.max(0,S.deadline-Date.now()); else if(S.games>200&&S.ms) ms=(S.budget-S.games)*S.ms/S.games; return ms==null?"":` · zostało najwyżej ok. ${Math.max(1,Math.round(ms/60000))} min`; }
function botWynik(S){ /* trening bota: jednym zdaniem, co właściwie wyszło */
  const n=(S.games||0).toLocaleString("pl-PL"), acc=S.acc||[], ver=BOTW_INFO&&BOTW_INFO.wersja;
  const stop=/zatrzym/i.test(S.phase||"")||S.err==="anulowane";
  let t, cls="";
  if(S.err&&!stop) t=`Trening przerwał błąd – wagi bota bez zmian.`;
  else if(acc.length){ const D=acc.reduce((x,a)=>x+(a.D||0),0); cls="ok";
    t=`Bot dostał ${acc.length} ${acc.length===1?"zmianę":acc.length<5?"zmiany":"zmian"} wag, razem ok. <b class="ok">${labPct(D)}</b> wygranych względem poprzedniej wersji${S.done&&ver?` (teraz wersja v${ver})`:""}.`; }
  else { const b=(S.hist||[]).filter(h=>h&&h.ch&&h.ch.length).sort((x,y)=>y.D-x.D)[0];
    t=`${S.done?"Bez zmian w bocie":"Na razie bez zmian"}${stop?" (przerwano)":""}: sprawdzono ${S.checked||0} wersji bota w ${n} partiach i żadna nie wygrywała wyraźnie częściej od obecnej. Bot gra dalej tak samo${ver?` (wersja v${ver})`:""}.`
      +(b?` Najbliżej była zmiana ${botChTxt(b.ch)}: <b>${labPct(b.D)}</b> <small>±${(b.se*200).toFixed(1)}</small> – za mały albo niepotwierdzony zysk, więc jej nie przyjęto.`:"")
      +(S.done&&!stop?` To znaczy, że obecne wagi są już blisko najlepszych dla tych talii; więcej da poprawa heurystyk bota w kodzie niż dalsze strojenie wag.`:""); }
  return `<p class="labwyn ${cls}"><b>Co się udało:</b> ${t}</p>`; }
function labRunHtml(S,o){ if(!S) return ""; o=o||{};
  if(S.typ==="karta") return labTcHtml(S,o);
  if(S.typ==="taktyki") return `<div class="gres labrun"><div class="labrh"><b>${S.done?"✅ ":"⏳ "}📊 Taktyki ludzi: ${esc(S.phase)}</b></div>${imitHtml(S.raport)}</div>`;
  if(S.typ==="poziomy") return `<div class="gres labrun"><div class="labrh"><b>${S.done?(S.err?"⚠️ ":"✅ "):"⏳ "}🎚 Poziomy bota: ${esc(S.phase)}</b>${!S.done&&o.stop?`<button class="btn" type="button" ${o.stop}>■ Zatrzymaj</button>`:""}</div><p class="hint">${(S.games||0).toLocaleString("pl-PL")} partii · ${Math.round((S.ms||0)/1000)} s</p>${botLvlTab(S.poziomy)}</div>`; const bot=S.typ==="bot", p=S.deadline?null:Math.min(1,S.games/S.budget), chT=bot?botChTxt:labChTxt;
  let h=`<div class="gres labrun"><div class="labrh"><b>${S.done?(S.err?"⚠️ ":"✅ "):"⏳ "}${bot?"🤖 Trening bota: ":""}${esc(S.phase)}</b>${!S.done&&o.stop?`<button class="btn" type="button" ${o.stop}>■ Zatrzymaj</button>`:""}</div>
   ${S.done||p==null?"":`<div class="gprog"><i style="width:${(p*100).toFixed(1)}%"></i></div>`}
   <p class="hint">${(S.games||0).toLocaleString("pl-PL")} partii · sprawdzono ${S.checked||0} ${bot?"wersji bota":"zmian"} · ${Math.round((S.ms||0)/1000)} s${labEta(S)}</p>`;
  if(bot) h+=botWynik(S);
  if(!bot&&S.startScore!=null) h+=`<p class="labsc">Wygrane z wybranymi rywalami: <b>${mPct(S.startScore)}</b> → <b class="${S.curScore>S.startScore+.005?"ok":""}">${mPct(S.curScore)}</b>${S.goal==="min"?` <small>(liczone z naciskiem na najsłabsze pojedynki)</small>`:""}</p>`;
  if(bot) h+=`<p class="hint" style="font-size:12px">Nowa wersja bota gra przeciw obecnej i przeciw botowi pierwotnemu na ${S.pary} parach talii${S.ludzie?` (w tym ${S.ludzie} z partii, w których ludzie wygrali z botem)`:""}. Zostaje tylko wtedy, gdy wygrywa wyraźnie częściej.</p>`;
  if(S.acc&&S.acc.length){
    let v3Items="";
    if(bot){ v3Items=S.acc.map(a=>`<li>${chT(a.ch)} <b class="ok">${labPct(a.D)}</b> <small>±${(a.se*200).toFixed(1)}</small>${a.imit?` <small>· bliżej graczy o ${Math.round(a.imit*100)} pkt</small>`:""}</li>`).join(""); }
    else {
      let cur=S.baseKeys?{...S.baseKeys}:null;
      const prior=(cur&&typeof LABV3!=="undefined"&&LABV3.metaPrior)?LABV3.metaPrior(cur):null;
      v3Items=S.acc.map(a=>{
        let extra="";
        if(cur&&typeof LABV3!=="undefined"&&LABV3.explainSwap){
          const nx={...cur};
          for(const [r,x] of (a.ch||[])){ if(nx[r]>0){ nx[r]--; if(!nx[r]) delete nx[r]; } nx[x]=(nx[x]||0)+1; }
          const ex=LABV3.explainSwap(cur,nx,{D:a.D,se:a.se,prior,pkgName:a.pkgName,group:a.group,fixes:a.fixes,softLocked:S.softLockTodo});
          extra=` <span class="labv3-badge ${esc(ex.badgeCls)}">${esc(ex.label)}</span>`
            +(ex.biasWarn&&ex.biasWarn.bias?`<div class="labv3-bwarn">⚠ ${esc(ex.biasWarn.message)}</div>`:"")
            +`<span class="labv3-why">${esc(ex.text)}</span>`;
          cur=nx;
        }
        return `<li>${chT(a.ch)} <b class="ok">${labPct(a.D)}</b> <small>±${(a.se*200).toFixed(1)}</small>${extra}</li>`;
      }).join("");
      if(S.baseKeys&&S.keys&&typeof labSwapBiasWarn==="function"){
        const netB=labSwapBiasWarn(S.baseKeys,S.keys);
        if(netB&&netB.bias) h+=`<h4>${bot?"Zmiany w bocie, które pomogły":"Zmiany, które pomogły"}</h4><p class="labv3-bwarn">⚠ ${esc(netB.message)}</p>${labNetDiffHtml(S.acc)}<ol class="labacc">${v3Items}</ol>`;
        else h+=`<h4>${bot?"Zmiany w bocie, które pomogły":"Zmiany, które pomogły"}</h4>${labNetDiffHtml(S.acc)}<ol class="labacc">${v3Items}</ol>`;
      } else h+=`<h4>${bot?"Zmiany w bocie, które pomogły":"Zmiany, które pomogły"}</h4>${labNetDiffHtml(S.acc)}<ol class="labacc">${v3Items}</ol>`;
    }
    if(bot) h+=`<h4>Zmiany w bocie, które pomogły</h4><ol class="labacc">${v3Items}</ol>`;
  }
  if(bot&&S.imitN!=null) h+=`<p class="hint" style="font-size:12px">Nauka od ludzi: ${S.imitOn?`włączona (${S.imitN} wygranych partii)`:`jeszcze wyłączona – ${S.imitN}/${IMIT_MIN} wygranych partii z zapisem ruchów`}.</p>`;
  else if(S.round) h+=`<p class="hint">${S.done?"Żadna zmiana nie dała pewnej poprawy.":"Na razie żadna zmiana nie dała pewnej poprawy."}</p>`;
  if(!S.done&&S.top&&S.top.length) h+=`<h4>Teraz sprawdzam</h4><ul class="labtop">${S.top.map(t=>`<li>${chT(t.ch)} <b class="${t.D>0?"ok":"bad"}">${labPct(t.D)}</b> <small>po ${t.n.toLocaleString("pl-PL")} partiach</small></li>`).join("")}</ul>`;
  if(S.sense&&S.sense.rej) h+=`<p class="hint" style="font-size:12px">Pominięto ${S.sense.rej} bezsensownych pomysłów, np. ${S.sense.ex.slice(0,3).map(([k,w])=>`${esc(labNm(k))} (${esc(w)})`).join("; ")}.</p>`;
  if(S.note) h+=`<p class="hint">${esc(S.note)}</p>`;
  if(!bot&&S.done&&S.opps&&S.startScore!=null){
    h+=`<h4>Pojedynki: przed → po</h4><div class="dkcmpw"><table class="dkcmp"><thead><tr><th>Rywal</th><th>Przed</th><th>Po</th><th>Zmiana</th></tr></thead><tbody>${S.opps.map(x=>{ const d=(x.b??x.a)-x.a; return `<tr><th>${esc(x.name)}</th><td>${mPct(x.a)}</td><td>${mPct(x.b??x.a)}</td><td class="${d>.02?"ok":d<-.02?"bad":""}">${labPct(d)}</td></tr>`; }).join("")}</tbody></table></div>
    <p class="hint" style="font-size:12px">Po ${S.repN||LAB_LAST} partii z każdym rywalem${S.repN===LAB_LAST?", na nowych partiach, których Lab nie widział przy wybieraniu zmian":""}. Różnice poniżej ok. 3% mogą być przypadkiem. Bot gra prościej niż człowiek, więc to podpowiedź, a nie wyrocznia.</p>`;
    if(S.acc.length&&o.save) h+=`<div class="labbtns"><button class="btn primary" type="button" ${o.save}>💾 Zapisz jako nową talię</button></div>`; }
  if(bot&&S.done&&S.acc&&S.acc.length) h+=`<p class="hint">Nowe wagi bota działają od następnego otwarcia strony – we wszystkich partiach z botem, w Lidze i w Deck Labie.</p>`;
  return h+`</div>`; }
function labRunPaint(){ const el=$("#labRun"); if(el) el.innerHTML=LAB.run?labRunHtml(labSum(LAB.run),{stop:"data-labstop",save:"data-labsave"}):""; }
const LAB_ST={czeka:"⏸ czeka",liczy:"⏳ liczy",gotowe:"✅ gotowe",anulowane:"✖ przerwane",blad:"⚠️ błąd"};
let LAB_TAKT=null; function labTaktLoad(){ if(LAB_TAKT!==null||!SRV.lab) return; LAB_TAKT=false; fetch("data/bot-taktyki.json?"+Date.now()).then(r=>r.ok?r.json():null).then(j=>{ if(j){ LAB_TAKT=j; labSrvPaint(); } }).catch(()=>{}); }
function labViewHtml(){ const d=LAB.view&&LAB.view.data; if(!d) return `<div id="labView"><p class="hint">Wczytuję…</p></div>`; const S=d.wynik||d.postep;
  return `<div id="labView">${S?labRunHtml(S,{stop:d.status==="liczy"||d.status==="czeka"?`data-labcancel="${esc(d.id)}"`:"",save:`data-labsrvsave="${esc(d.id)}"`}):`<p class="hint">${esc(LAB_ST[d.status]||d.status)} – jeszcze nie ma wyników.</p>`}</div>`; }
function labSrvHtml(){ if(!SRV.lab) return SRVOFF("🖥 Na serwerze","Zadania w tle, nocny trening bota i taktyki ludzi działają tylko na serwerze domowym. Tutaj użyj „Licz tutaj” – liczy się w tej przeglądarce, dopóki strona jest otwarta.",`<div class="labbtns"><button class="btn" type="button"${SRVD}>🤖 Trenuj bota teraz (30 min)</button></div>`); labTaktLoad(); const ZA=(LAB.srv&&LAB.srv.zadania)||[], Z=ZA.slice(0,10), bi=BOTW_INFO; /* lista: 10 ostatnich */
  let h=`<div class="gres"><h3>🖥 Na serwerze</h3><p class="hint" style="font-size:12px">Zadania liczą się na serwerze domowym, nawet gdy telefon jest wyłączony. Co noc o 1:30 serwer sam trenuje bota, a potem ustawia poziomy trudności.</p>`;
  h+=Z.length?Z.map(z=>{ const s=z.postep||{}, pc=s.deadline?null:s.budget?Math.min(100,Math.round(s.games/s.budget*100)):null;
    return `<div class="labjob"><span class="lj">${z.typ==="bot"?"🤖 Trening bota":z.typ==="poziomy"?"🎚 Kalibracja poziomów":z.typ==="karta"?"🔬 "+esc(z.nazwa||"Test karty"):z.typ==="taktyki"?"📊 Taktyki ludzi":"🧪 "+esc(z.nazwa||"Talia")}<small>${esc(LAB_ST[z.status]||z.status)}${z.status==="liczy"&&pc!=null?` · ${pc}%`:""} · ${esc((z.utworzono||"").replace("T"," ").slice(5,16))}${s.acc&&s.acc.length?` · zmian: ${s.acc.length}`:z.typ==="bot"&&z.status==="gotowe"?" · bez poprawy":""}</small></span>
      <button class="btn" type="button" data-labview="${esc(z.id)}" aria-expanded="${LAB.view&&LAB.view.id===z.id}">${LAB.view&&LAB.view.id===z.id?"Ukryj":"Pokaż"}</button>${z.status==="czeka"||z.status==="liczy"?`<button class="btn" type="button" data-labcancel="${esc(z.id)}" aria-label="Anuluj zadanie" title="Anuluj zadanie">✖</button>`:""}</div>${LAB.view&&LAB.view.id===z.id?labViewHtml():""}`; }).join("")
    :`<p class="hint">${LAB.srv?"Brak zadań.":"Sprawdzam…"}</p>`;
  if(LAB.view&&!Z.some(z=>z.id===LAB.view.id)) h+=labViewHtml();
  if(ZA.length>Z.length) h+=`<p class="hint" style="font-size:12px">Pokazano 10 ostatnich z ${ZA.length} zadań.</p>`;
  h+=`<h4>🤖 Bot</h4><p class="hint">${bi&&bi.wersja?`Wagi bota: wersja <b>${bi.wersja}</b> z ${esc(String(bi.zmieniono||"").slice(0,10))}.`:"Bot gra na wagach domyślnych (jeszcze nie trenowany)."}</p>
   ${bi&&bi.historia&&bi.historia.length?`<ul class="labtop">${bi.historia.slice(-5).reverse().map(x=>`<li>v${x.wersja} (${esc(String(x.data).slice(0,10))}): ${botChTxt(x.zmiany.flatMap(z=>z.ch))} <b class="ok">${labPct(x.zysk)}</b></li>`).join("")}</ul>`:""}
   <p class="labml">Poziomy trudności (Gym → Graj)</p>${botLvlTab(bi&&bi.poziomy)}${bi&&bi.poziomy?`<p class="hint" style="font-size:12px">Skalibrowane dla wag w wersji ${bi.poziomy.wersja??"?"}.</p>`:`<p class="hint" style="font-size:12px">Jeszcze nieskalibrowane – serwer zrobi to sam.</p>`}
   <p class="labml">Jak grają ludzie, którzy wygrywają z botem</p>${imitHtml(LAB_TAKT&&LAB_TAKT.raport)}
   ${botLocalHtml()}</div>`;
  return h; }
function labNetDiffHtml(acc){ const net=new Map(); for(const a of acc||[]) for(const [r,x] of (a.ch||[])){ net.set(r,(net.get(r)||0)-1); net.set(x,(net.get(x)||0)+1); }
  const rem=[], add=[]; for(const [k,v] of net){ if(v<0) rem.push([k,-v]); else if(v>0) add.push([k,v]); }
  rem.sort((a,b)=>b[1]-a[1]||labNm(a[0]).localeCompare(labNm(b[0]))); add.sort((a,b)=>b[1]-a[1]||labNm(a[0]).localeCompare(labNm(b[0])));
  if(!rem.length&&!add.length) return "";
  const parts=[...rem.map(([k,n])=>`<span class="bad">−${n} ${esc(labNm(k))}</span>`),...add.map(([k,n])=>`<span class="ok">+${n} ${esc(labNm(k))}</span>`)];
  return `<p class="labnet"><b>Zmiany netto:</b> ${parts.join(", ")}</p>`; }
function labSrvPaint(){ const el=$("#labSrv"); if(!el) return;
  const ae=document.activeElement;
  if(ae&&el.contains(ae)&&(ae.tagName==="SELECT"||ae.tagName==="INPUT"||ae.tagName==="TEXTAREA")) return;
  let fSel=null;
  if(ae&&el.contains(ae)){ if(ae.id) fSel="#"+CSS.escape(ae.id); else if(ae.dataset&&ae.dataset.labview) fSel=`[data-labview="${CSS.escape(ae.dataset.labview)}"]`; else if(ae.dataset&&ae.dataset.labcancel) fSel=`[data-labcancel="${CSS.escape(ae.dataset.labcancel)}"]`; else if(ae.dataset&&ae.dataset.labbotmin) fSel=`[data-labbotmin="${CSS.escape(ae.dataset.labbotmin)}"]`; }
  const scrolls=[...el.querySelectorAll(".dkcmpw")].map(x=>x.scrollLeft);
  const html=labSrvHtml(); if(el._lastHtml===html) return; el._lastHtml=html;
  el.innerHTML=html;
  el.querySelectorAll(".dkcmpw").forEach((x,i)=>{ if(scrolls[i]) x.scrollLeft=scrolls[i]; });
  if(fSel){ const nf=el.querySelector(fSel); if(nf) nf.focus({preventScroll:true}); } }
async function labPoll(){ clearTimeout(LAB.pollT); if(!labOn()||!SRV.lab||window.labRemote) return;
  try{ const r=await fetch("api/lab/zadania",{cache:"no-store"}); if(r.ok) LAB.srv=await r.json(); }catch(e){}
  if(LAB.view){ try{ const r=await fetch("api/lab/zadanie/"+encodeURIComponent(LAB.view.id),{cache:"no-store"}); if(r.ok) LAB.view.data=await r.json(); }catch(e){} }
  labSrvPaint(); const act=((LAB.srv&&LAB.srv.zadania)||[]).some(z=>z.status==="czeka"||z.status==="liczy");
  LAB.pollT=setTimeout(labPoll,act?5000:30000); }
async function labSrvPost(path,body){ try{ const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})}); return r.ok?await r.json():null; }catch(e){ return null; } }
function labCheck(){ if(!LAB.base) return false; if(labN(LAB.base)!==60){ toast("Talia musi mieć 60 kart."); return false; } if(!LAB.star){ toast("Talia potrzebuje gwiazdy (Pokémona, który atakuje)."); return false; }
  if(!labOpps().length){ toast("Wybierz co najmniej jednego rywala."); return false; }
  if(!LAB.cats.size){ toast("Zaznacz co najmniej jedną rzecz, którą Lab może zmieniać."); return false; } return true; }
function labStart(){ if(!labCheck()) return; const R=LAB.run=labMakeRun(labOpps(),LAB.budget); renderLab(); labDriveLocal(R,labSearch(R),labRunPaint,()=>{ renderLab(); }); }
async function labSrvStart(){ if(!labCheck()) return; const oi=labOpps();
  const j=await labSrvPost("api/lab/zadanie",{typ:"lab",nazwa:LAB.name,base:LAB.base,star:LAB.star,atk:LAB.atk,locks:Object.keys(LAB.locks).filter(k=>LAB.locks[k]),opps:oi,rywale:oi.map(i=>TDECKS[i].name),goal:LAB.goal,budget:LAB.budget,bold:LAB.bold,cats:[...LAB.cats],onlyOk:LAB.onlyOk,softLockTodo:LAB.softLockTodo,noMarks:[...LAB.noMarks]});
  if(!j){ toast("Serwer nie przyjął zadania."); return; } toast("Wysłano na serwer – możesz zamknąć telefon."); LAB.view={id:j.id}; labPoll(); }
function labSaveDeck(S){ if(!S||!S.keys) return; const id="d"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const d={id,name:(S.name+" (Lab)").slice(0,60),cards:labToPids(S.keys),star:S.star,updated:Date.now()}; if(S.atk) d.atk=S.atk;
  try{ logD(d,"Utworzono w Deck Lab: "+S.acc.map(a=>a.ch.map(([r,x])=>"−"+labNm(r)+" +"+labNm(x)).join(", ")).join("; ")); }catch(e){}
  DECKS[id]=d; persist(d); toast("Zapisano talię „"+d.name+"” w Moich taliach."); const locks={...LAB.locks}; LAB.src="my:"+id; LAB.name=d.name; LAB.base={...S.keys}; LAB.star=S.star; LAB.atk=S.atk||null; LAB.locks={}; for(const k of Object.keys(locks)) if(LAB.base[k]) LAB.locks[k]=true; labSaveLocks(); LAB.run=null; renderLab(); }
/* ---------- Szybka talia: z gwiazdy albo z kilku Pokémonów → Kreator (autoFill) → zablokowane Pokémony → optymalizator ---------- */
LAB.qw={open:false,mode:"star",q:"",sel:[]};
function labQwRes(){ const Q=LAB.qw, q=normQ(Q.q.trim()); if(q.length<2) return `<p class="hint" style="font-size:12px">Wpisz co najmniej 2 litery nazwy Pokémona.</p>`;
  const res=CARDS.filter(c=>c.c==="P"&&(c._atks||[]).length&&!Q.sel.includes(c.k)&&(normQ(c.n).includes(q)||normQ(PL["@"+c.n]).includes(q)))
    .sort((a,b)=>((STAPLE[b.n]||0)-(STAPLE[a.n]||0))||((b._dmg||0)-(a._dmg||0))||a.n.localeCompare(b.n)).slice(0,8);
  return res.length?`<div class="labqwres">${res.map(c=>`<button type="button" class="labcard" data-labqwadd="${esc(c.k)}"><span class="ln">${esc(c.n)} <small>${esc(verOf(c))}${c.hp?" · "+c.hp+" PŻ":""}</small></span><span class="ll">＋</span></button>`).join("")}</div>`:`<p class="hint">Nic nie znaleziono.</p>`; }
function labQwHtml(dis){ const Q=LAB.qw;
  if(!Q.open) return `<div class="gres"><div class="labrh"><b>⚡ Szybka talia od zera</b><button class="btn" type="button" data-labqw="open"${dis}>Otwórz</button></div><p class="hint" style="font-size:12px">Wybierz samą gwiazdę albo kilka Pokémonów – Lab zbuduje resztę talii i sam ją ulepszy.</p></div>`;
  const max=Q.mode==="star"?1:4, seg=(v,l)=>`<button type="button" data-labqwmode="${v}" aria-pressed="${Q.mode===v}"${dis}>${l}</button>`;
  return `<div class="gres"><div class="labrh"><b>⚡ Szybka talia od zera</b><button class="btn" type="button" data-labqw="close">Zwiń</button></div>
   <div class="labseg">${seg("star","Sama gwiazda")}${seg("poke","Kilka Pokémonów (do 4)")}</div>
   ${Q.sel.length?`<div class="labopps">${Q.sel.map(k=>`<button type="button" class="labopp on" data-labqwdel="${esc(k)}"${dis}>${esc(labNm(k))} ✕</button>`).join("")}</div>`:""}
   ${Q.sel.length<max?`<div class="wsearch"><input id="labQwQ" type="search" placeholder="${Q.mode==="star"?"Szukaj gwiazdy talii…":"Szukaj Pokémona…"}" value="${esc(Q.q)}" autocomplete="off"${dis}></div><div id="labQwRes">${labQwRes()}</div>`:""}
   <p class="hint" style="font-size:12px">${Q.mode==="star"?"Kreator dobierze linię ewolucji, Trenerów i Energię":"Każdy wybrany Pokémon wejdzie z linią ewolucji, a gwiazdą zostanie najmocniej atakujący"}. Wybrane Pokémony będą zablokowane 🔒, a resztę Lab ulepszy w meczach z wybranymi niżej rywalami (krok 3), ze śmiałością 3.</p>
   <div class="labbtns labgo"><button class="btn primary gbig" type="button" data-labqwgo${Q.sel.length&&!dis?"":" disabled"}>⚡ Zbuduj i ulepsz${SRV.lab?" na serwerze":""}</button></div></div>`; }
function labQwLine(c){ const L=lineOf(c), cnt=L.length===3?[3,1,2]:L.length===2?[3,2]:[c.ex||c.mega?2:3];
  L.forEach((n,i)=>{ const v=n===c.n?c:(NAME2C[n]||[]).slice().sort((a,b)=>(b.hp||0)-(a.hp||0))[0]; if(v) addQty(v,Math.max(0,cnt[i]-(deckInfo().qn[n]||0)),true); }); }
function labQwFill(){ const sv=[persist,afterDeckChange,toast]; persist=()=>{}; afterDeckChange=()=>{}; toast=()=>{}; try{ autoFill(); } finally{ [persist,afterDeckChange,toast]=sv; } }
function labQwBuild(){ const Q=LAB.qw, sel=Q.sel.map(k=>BYKEY[k]).filter(Boolean); if(!sel.length){ toast("Wybierz Pokémona."); return; }
  const id="d"+Date.now().toString(36)+Math.random().toString(36).slice(2,6), d={id,name:(sel.map(c=>c.n).slice(0,2).join(" / ")+" (Lab)").slice(0,60),cards:{},updated:Date.now()};
  withDeck(d,()=>{ if(Q.mode==="star") d.star=sel[0].k; else { for(const c of sel) labQwLine(c); const D=deckInfo(); d.star=(D.star&&sel.some(c=>c.k===D.star.k))?D.star.k:sel.slice().sort((a,b)=>(b._dmg||0)-(a._dmg||0))[0].k; } labQwFill(); });
  const n=Object.values(d.cards).reduce((a,b)=>a+b,0); if(n!==60){ toast("Nie udało się zbudować pełnej talii ("+n+"/60) – spróbuj innego Pokémona."); return; }
  try{ logD(d,"Utworzono w Deck Lab (szybka talia): "+sel.map(c=>c.n).join(", ")); }catch(e){}
  DECKS[id]=d; persist(d); labSelect("my:"+id);
  const names=new Set(sel.flatMap(c=>lineOf(c))); LAB.locks={}; for(const k of Object.keys(LAB.base)){ const c=BYKEY[k]; if(c&&c.c==="P"&&names.has(c.n)) LAB.locks[k]=true; } labSaveLocks();
  LAB.bold=3; Q.open=false; Q.sel=[]; Q.q=""; toast("Zbudowano talię „"+d.name+"” (60 kart) – teraz Lab ją ulepsza.");
  if(!SRV.lab) labStart(); else labSrvStart(); renderLab(); }
/* ---------- Przetestuj kartę: talia z kartą i bez niej, na tych samych i świeżych partiach ---------- */
LAB.tc={open:false,q:"",add:null,n:1,mode:"auto",rem:{}};
function labTcMax(keys,add){ const c=BYKEY[add]; if(!c) return 0; if(c.basicE) return 4; let n=0; for(const [k,q] of Object.entries(keys)) if(BYKEY[k]&&BYKEY[k].n===c.n) n+=q; let m=4-n; if(c.ace&&Object.entries(keys).some(([k,q])=>q>0&&BYKEY[k]&&BYKEY[k].ace)) m=0; return Math.max(0,Math.min(4,m)); }
function labTcVariants(keys,add,q,rem){ const mk=v=>{ v[add]=(v[add]||0)+q; return v; };
  if(rem){ const v={...keys}; for(const [k,n] of rem){ v[k]=(v[k]||0)-n; if(v[k]<=0) delete v[k]; } return [{keys:mk(v),rem}]; }
  const W=labPool(keys).W||{}, fr=Object.entries(keys).filter(([k,n])=>n>0&&!LAB.locks[k]&&k!==add&&labNm(k)!==labNm(add)).sort((a,b)=>((W[a[0]]||0)/a[1])-((W[b[0]]||0)/b[1])), out=[], seen=new Set();
  for(let i=0;i<fr.length&&out.length<4;i++){ const v={...keys}, rm=[]; let left=q; for(let j=i;j<fr.length&&left>0;j++){ const [k]=fr[j], t=Math.min(left,v[k]); v[k]-=t; if(!v[k]) delete v[k]; rm.push([k,t]); left-=t; }
    if(left>0) break; mk(v); const sg=labSig(v); if(seen.has(sg)||!labLegal(v)) continue; seen.add(sg); out.push({keys:v,rem:rm}); }
  return out; }
function labTcRun(job){ const R=labMakeRun(job.opps||[],0); R.typ="karta"; R.add=job.card; R.q=Math.min(job.n|0,labTcMax(R.start.keys,job.card)); R.budget=0; job={...job,n:R.q};
  const vs=R.q<1?[]:labTcVariants(R.start.keys,job.card,job.n,job.rem&&job.rem.length?job.rem:null); R.vars=vs.map(v=>Object.assign(labEntry(v.keys,v.rem.map(([k,n])=>Array(n).fill([k,job.card])).flat()),{rem:v.rem}));
  R.budget=R.opps.length*((1+R.vars.length)*LAB_SEL+2*LAB_LAST); const bad0=labSense(R.start.keys); R.warn=[]; for(const v of R.vars) for(const [k,w] of labSense(v.keys)) if(!bad0.has(k)&&!R.warn.some(x=>x[0]===k)) R.warn.push([k,w]); return R; }
function* labTcSearch(R){ const O=R.opps, S0=labBlk(O,0), base=R.start; if(!R.vars.length){ R.note="Nie da się dołożyć tej karty (limit kopii, ACE SPEC albo wszystkie karty zablokowane)."; R.phase="Koniec"; R.done=true; return; }
  R.phase=R.vars.length>1?`Gram talię bez zmian i ${R.vars.length} wersje z kartą`:"Gram talię bez zmian i z kartą"; yield* labNeed([base,...R.vars],S0,LAB_SEL,labMk); if(R.stop){ R.phase="Zatrzymano"; R.done=true; return; }
  labWeights(O,S0,base); for(const v of R.vars) v.d=labDiff(v,base,S0,LAB_SEL); R.vars.sort((a,b)=>b.d.D-a.d.D); const best=R.vars[0];
  const F=labBlk(O,777); R.phase="Sprawdzam najlepszą wersję na nowych partiach"; yield* labNeed([base,best],F,LAB_LAST,labMk); if(R.stop){ R.phase="Zatrzymano"; R.done=true; return; }
  best.f=labDiff(best,base,F,LAB_LAST); R.cur=best; R.rep=F; R.repN=LAB_LAST; R.startScore=labScore(base,F,LAB_LAST); R.curScore=labScore(best,F,LAB_LAST); R.phase="Gotowe"; R.done=true; }
function labTcSum(R){ const F=R.rep, b=R.cur, se1=(a,c)=>{ let s=0,s2=0,n=Math.min(a.length,c.length); for(let j=0;j<n;j++){ const d=a[j]-c[j]; s+=d; s2+=d*d; } const m=s/n; return Math.sqrt(Math.max(0,s2/n-m*m)/Math.max(1,n-1)); };
  return {typ:"karta",phase:R.phase,done:!!R.done,games:R.games,budget:R.budget,ms:R.ms||0,err:R.err||"",note:R.note||"",add:R.add,q:R.q,warn:R.warn,name:R.name,star:R.star,atk:R.atk,
    vars:(R.vars||[]).map(v=>({rem:v.rem,D:v.d?v.d.D:null,se:v.d?v.d.se:null})),startScore:R.startScore,curScore:R.curScore,
    best:b&&b.f?{rem:b.rem,D:b.f.D,se:b.f.se}:null,keys:b&&b.f?b.keys:null,acc:b&&b.f?[{ch:b.ch,D:b.f.D,se:b.f.se}]:[],
    opps:F&&b&&b.f?R.opps.map((o,i)=>{ const k=F[i].k; return {name:o.name,a:labMean(R.start.res[k],LAB_LAST),b:labMean(b.res[k],LAB_LAST),se:se1(b.res[k],R.start.res[k])}; }):[]}; }
function labTcHtml(S,o){ const nm=`+${S.q} ${esc(labNm(S.add))}`, remT=r=>r.map(([k,n])=>`−${n} ${esc(labNm(k))}`).join(", ");
  let h=`<div class="gres labrun"><div class="labrh"><b>${S.done?(S.err?"⚠️ ":"✅ "):"⏳ "}🔬 Test karty ${nm}: ${esc(S.phase)}</b>${!S.done&&o.stop?`<button class="btn" type="button" ${o.stop}>■ Zatrzymaj</button>`:""}</div>
   ${S.done?"":`<div class="gprog"><i style="width:${Math.min(100,S.games/Math.max(1,S.budget)*100).toFixed(1)}%"></i></div>`}<p class="hint">${(S.games||0).toLocaleString("pl-PL")} partii · ${Math.round((S.ms||0)/1000)} s</p>`;
  if(S.warn&&S.warn.length) h+=`<p class="hint bad">⚠ Ta zmiana może nie mieć sensu: ${S.warn.map(([k,w])=>`${esc(labNm(k))} – ${esc(w)}`).join("; ")}.</p>`;
  if(S.note) h+=`<p class="hint">${esc(S.note)}</p>`;
  if(S.vars&&S.vars.length>1&&S.vars[0].D!=null) h+=`<h4>Co wyrzucić (wstępnie, po ${LAB_SEL} partiach)</h4><ul class="labtop">${S.vars.map(v=>`<li>${remT(v.rem)} <b class="${v.D>0?"ok":"bad"}">${labPct(v.D)}</b> <small>±${(v.se*200).toFixed(1)}</small></li>`).join("")}</ul>`;
  if(S.best){ const D=S.best.D, se=S.best.se, v=D>2*se?["ok","pomaga"]:D<-2*se?["bad","szkodzi"]:["","nie widać wyraźnej różnicy"];
    h+=`<p class="labsc">${nm} zamiast ${remT(S.best.rem)}: <b class="${v[0]}">${labPct(D)}</b> <small>±${(se*200).toFixed(1)}</small> – <b class="${v[0]}">${v[1]}</b></p>
    <p class="hint" style="font-size:12px">Wygrane: ${mPct(S.startScore)} bez karty → ${mPct(S.curScore)} z kartą, na ${LAB_LAST} nowych partiach z każdym rywalem (± to dwa odchylenia: różnica mniejsza niż ± może być przypadkiem).</p>
    <div class="dkcmpw"><table class="dkcmp"><thead><tr><th>Rywal</th><th>Bez</th><th>Z kartą</th><th>Zmiana</th></tr></thead><tbody>${S.opps.map(x=>{ const d=x.b-x.a; return `<tr><th>${esc(x.name)}</th><td>${mPct(x.a)}</td><td>${mPct(x.b)}</td><td class="${d>2*x.se?"ok":d<-2*x.se?"bad":""}">${labPct(d)} <small>±${(x.se*200).toFixed(0)}</small></td></tr>`; }).join("")}</tbody></table></div>`;
    if(D>2*se&&o.save) h+=`<div class="labbtns"><button class="btn primary" type="button" ${o.save}>💾 Zapisz jako nową talię</button></div>`; }
  return h+`</div>`; }
function labTcRes(){ const T=LAB.tc, q=normQ(T.q.trim()); if(q.length<2) return `<p class="hint" style="font-size:12px">Wpisz co najmniej 2 litery nazwy karty.</p>`;
  const res=CARDS.filter(c=>(normQ(c.n).includes(q)||normQ(PL["@"+c.n]).includes(q))).sort((a,b)=>((STAPLE[b.n]||0)-(STAPLE[a.n]||0))||a.n.localeCompare(b.n)).slice(0,8);
  return res.length?`<div class="labqwres">${res.map(c=>`<button type="button" class="labcard" data-labtcadd="${esc(c.k)}"><span class="ln">${esc(c.n)} <small>${esc(verOf(c))}${labBroken(c)?" · ⚠ efekt nie działa w Gym":""}</small></span><span class="ll">＋</span></button>`).join("")}</div>`:`<p class="hint">Nic nie znaleziono.</p>`; }
function labTcBoxHtml(dis){ const T=LAB.tc;
  if(!T.open) return `<div class="gres"><div class="labrh"><b>🔬 Przetestuj kartę</b><button class="btn" type="button" data-labtc="open"${dis}>Otwórz</button></div><p class="hint" style="font-size:12px">Sprawdź, czy konkretna karta pomoże tej talii w meczach z rywalami z kroku 3.</p></div>`;
  const mx=T.add?labTcMax(LAB.base,T.add):0; if(T.n>mx) T.n=Math.max(1,mx);
  let h=`<div class="gres"><div class="labrh"><b>🔬 Przetestuj kartę</b><button class="btn" type="button" data-labtc="close">Zwiń</button></div>`;
  if(!T.add) h+=`<div class="wsearch"><input id="labTcQ" type="search" placeholder="Szukaj karty do dołożenia…" value="${esc(T.q)}" autocomplete="off"${dis}></div><div id="labTcRes">${labTcRes()}</div>`;
  else { const ch=Object.entries(T.rem).filter(([,n])=>n>0), sum=ch.reduce((a,[,n])=>a+n,0), rem=T.mode==="self"&&sum===T.n?ch:null;
    const vs=mx&&!(T.mode==="self"&&!rem)?labTcVariants(LAB.base,T.add,T.n,rem):[] /* P58 */, bad0=labSense(LAB.base), warn=[]; for(const v of vs) for(const [k,w] of labSense(v.keys)) if(!bad0.has(k)&&!warn.some(x=>x[0]===k)) warn.push([k,w]);
    h+=`<div class="labopps"><button type="button" class="labopp on" data-labtcdel${dis}>${esc(labNm(T.add))} ✕</button></div>
     ${mx?`<p class="labml">Ile kopii dołożyć</p><div class="labseg">${[1,2,3,4].filter(n=>n<=mx).map(n=>`<button type="button" data-labtcn="${n}" aria-pressed="${T.n===n}"${dis}>${n}</button>`).join("")}</div>
     <p class="labml">Co wyrzucić</p><div class="labseg"><button type="button" data-labtcmode="auto" aria-pressed="${T.mode==="auto"}"${dis}>Niech Lab wybierze</button><button type="button" data-labtcmode="self" aria-pressed="${T.mode==="self"}"${dis}>Wybiorę sam</button></div>
     ${T.mode==="self"?`<p class="hint" style="font-size:12px">Stuknij karty do wyrzucenia (razem ${T.n}): wybrano ${sum}.</p><div class="labopps">${Object.entries(LAB.base).filter(([k])=>!LAB.locks[k]&&k!==T.add).map(([k,q])=>`<button type="button" class="labopp${T.rem[k]?" on":""}" data-labtcrem="${esc(k)}"${dis}>${T.rem[k]?`−${T.rem[k]} `:""}${esc(labNm(k))} <small>${q}×</small></button>`).join("")}</div>`:`<p class="hint" style="font-size:12px">Lab sprawdzi do 4 wersji – wyrzuci karty najrzadziej grane w podobnych taliach – i zostawi najlepszą.</p>`}
     ${warn.length?`<p class="hint bad">⚠ Ta zmiana może nie mieć sensu: ${warn.map(([k,w])=>`${esc(labNm(k))} – ${esc(w)}`).join("; ")}.</p>`:""}${labBroken(BYKEY[T.add])?`<p class="hint bad">⚠ Efekt tej karty jeszcze nie działa w Gym – wynik będzie zaniżony.</p>`:""}
     <div class="labbtns labgo"><button class="btn${SRV.lab?" primary gbig":""}" type="button" data-labtcgo="srv"${!SRV.lab?SRVD:(T.mode==="self"&&!rem)||dis?" disabled":""}>🖥 Testuj na serwerze</button><button class="btn${SRV.lab?"":" primary gbig"}" type="button" data-labtcgo="here"${(T.mode==="self"&&!rem)||dis?" disabled":""}>Testuj tutaj</button></div>`:`<p class="hint bad">Tej karty nie da się dołożyć (w talii są już 4 kopie albo inna karta ACE SPEC).</p>`}`; }
  return h+`</div>`; }
function labTcJob(){ const T=LAB.tc, ch=Object.entries(T.rem).filter(([,n])=>n>0); return {typ:"karta",nazwa:`${LAB.name}: +${T.n} ${labNm(T.add)}`,base:LAB.base,star:LAB.star,atk:LAB.atk,locks:Object.keys(LAB.locks).filter(k=>LAB.locks[k]),opps:labOpps(),rywale:labOpps().map(i=>TDECKS[i].name),card:T.add,n:T.n,rem:T.mode==="self"?ch:null,onlyOk:LAB.onlyOk,noMarks:[...LAB.noMarks]}; }
async function labTcGo(where){ if(!labCheck()) return; const job=labTcJob();
  if(where==="srv"){ const j=await labSrvPost("api/lab/zadanie",job); if(!j){ toast("Serwer nie przyjął zadania."); return; } toast("Test karty wysłany na serwer."); LAB.view={id:j.id}; labPoll(); return; }
  const R=LAB.run=labTcRun(job); renderLab(); labDriveLocal(R,labTcSearch(R),labRunPaint,()=>renderLab()); }
function renderLab(){ const el=$("#labMain"); if(!el) return; if(!READY){ el.innerHTML=`<p class="loading">Wczytuję karty…</p>`; return; } labLoadEff(); if(typeof LABV3!=="undefined"&&LABV3.loadMeta36) LABV3.loadMeta36();
  const my=Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0)); if(!LAB.src) labSelect(my.length?"my:"+my[0].id:TDECKS.length?"td0":null);
  const opt=(v,l)=>`<option value="${esc(v)}"${v===LAB.src?" selected":""}>${esc(l)}</option>`, busy=LAB.run&&!LAB.run.done, dis=busy?" disabled":"";
  let h=labQwHtml(dis)+`<div class="gres"><label class="gside"><span>1. Talia do ulepszenia</span><select id="labSrc"${dis}>${my.length?`<optgroup label="Talie z Pokédexa">${my.map(d=>opt("my:"+d.id,d.name)).join("")}</optgroup>`:""}${TDECKS.length?`<optgroup label="Talie z turniejów">${TDECKS.map((d,i)=>opt("td"+i,d.name)).join("")}</optgroup>`:""}</select></label>`;
  if(!LAB.base){ el.innerHTML=h+`<p class="hint">Brak talii.</p></div><div id="labSrv">${labSrvHtml()}</div>`; labPoll(); return; }
  const slInfo=(typeof LABV3!=="undefined"&&LABV3.softLockTodo)?LABV3.softLockTodo(LAB.base,LAB.locks):null; LAB.softLockInfo=slInfo;
  const slSet=new Set(LAB.softLockTodo&&slInfo?slInfo.allTodoKeys:[]);
  const n=labN(LAB.base), items=Object.entries(LAB.base).map(([k,q])=>({k,q,c:BYKEY[k]})).filter(x=>x.c), lockN=items.filter(x=>LAB.locks[x.k]||slSet.has(x.k)).reduce((a,x)=>a+x.q,0);
  const ord={P:0,T:1,E:2}; items.sort((a,b)=>(ord[a.c.c]-ord[b.c.c])||(b.q-a.q)||a.c.n.localeCompare(b.c.n));
  const diagHtml=(typeof LABV3!=="undefined"&&LABV3.diagnoseHtml)?LABV3.diagnoseHtml(LAB.base,LAB.softLockTodo?slInfo:null):"";
  h+=`<p class="hint">${n}/60 kart · gwiazda: <b>${esc(LAB.star?labNm(LAB.star):"brak")}</b>${n!==60?` · <span class="bad">talia musi mieć 60 kart</span>`:""}</p></div>${diagHtml}
  <div class="gres"><h3>2. Karty nietykalne 🔒</h3><p class="hint">Stuknij kartę, żeby ją zablokować. Zablokowanych kart Lab nie ruszy, a resztę będzie podmieniał. Zablokowane: <b>${lockN}</b> · do zmiany: <b>${n-lockN}</b></p>
   <label class="labchk"><input type="checkbox" id="labSoftLock"${LAB.softLockTodo?" checked":""}${dis}> Chroń karty nieobsługiwane przez silnik${slInfo&&slInfo.todoCopies?` <small class="hint">(${slInfo.todoCopies} szt.)</small>`:""}</label>
   <div class="labbtns"><button class="btn" type="button" data-lablk="line"${dis}>🔒 Linia gwiazdy</button><button class="btn" type="button" data-lablk="poke"${dis}>🔒 Wszystkie Pokémony</button><button class="btn" type="button" data-lablk="none"${dis}>🔓 Odblokuj wszystko</button></div>
   <div class="labcards">${items.map(x=>`<button type="button" class="labcard${LAB.locks[x.k]||slSet.has(x.k)?" on":""}" data-labk="${esc(x.k)}" aria-pressed="${!!(LAB.locks[x.k]||slSet.has(x.k))}"${dis}><span class="lq">${x.q}×</span><span class="ln">${esc(x.c.n)}${x.k===LAB.star?" ⭐":""}${labBroken(x.c)?` <small class="bad" title="Efekt tej karty jeszcze nie działa w Gym">⚠</small>`:""}</span><span class="ll">${LAB.locks[x.k]?"🔒":(slSet.has(x.k)?"🛡":"🔓")}</span></button>`).join("")}</div>
   <p class="labml">Co Lab może zmieniać:</p><div class="labopps">${LAB_CATS.map(([id,n])=>`<button type="button" class="labopp${LAB.cats.has(id)?" on":""}" data-labcat="${id}" aria-pressed="${LAB.cats.has(id)}"${dis}>${n}</button>`).join("")}</div>
   ${items.some(x=>labBroken(x.c))?`<p class="hint" style="font-size:12px">⚠ = efekt karty jeszcze nie działa w Gym, więc w symulacji ta karta jest słabsza niż naprawdę.</p>`:""}</div>`;
  const oi=new Set(labOpps()), tot=TDECKS.reduce((a,d)=>a+(parseInt(d.lists,10)||0),0)||1;
  h+=`<div class="gres"><h3>3. Rywale</h3><div class="labbtns"><button class="btn" type="button" data-labop="all"${dis}>Cała meta</button><button class="btn" type="button" data-labop="none"${dis}>Żaden</button></div>
   <div class="labopps">${TDECKS.map((d,i)=>`<button type="button" class="labopp${oi.has(i)?" on":""}" data-labo="${i}" aria-pressed="${oi.has(i)}"${dis}>${esc(d.name)} <small>${Math.round((parseInt(d.lists,10)||0)/tot*100)}%</small></button>`).join("")}</div>
   <p class="hint" style="font-size:12px">Procent = jak często ta talia gra w turniejach. Przy „Średnio z metą” popularniejsi rywale liczą się bardziej.</p></div>`;
  const seg=(a,v,l,cur)=>`<button type="button" data-${a}="${v}" aria-pressed="${v===cur}"${dis}>${l}</button>`;
  const per=Math.max(1,oi.size)*(LAB_CANDS*16+6*48+2*136+2*LAB_CONF);
  h+=`<div class="gres"><h3>4. Cel i czas</h3><div class="labseg">${seg("labgoal","avg","Średnio z metą",LAB.goal)}${seg("labgoal","min","Najsłabsze pojedynki",LAB.goal)}</div>
   <div class="labseg">${LAB_BUDGET.map((b,i)=>seg("labbud",String(i),`${b.n}<small>${Math.max(1,Math.round(b.g*LAB_MS/60000))} min tutaj</small>`,String(LAB.budget))).join("")}</div>
   <p class="hint" style="font-size:12px">Jedna runda (${LAB_CANDS} pomysłów na zmianę) to ok. ${per.toLocaleString("pl-PL")} partii.</p>
   <p class="labml">Śmiałość zmian: ${LAB_BOLD[LAB.bold].n} z 4</p><input type="range" id="labBold" class="labrange" min="1" max="4" step="1" value="${LAB.bold}" aria-label="Śmiałość zmian"${dis}>
   <div class="labrl" aria-hidden="true">${LAB_BOLD.slice(1).map(b=>`<span>${b.n}</span>`).join("")}</div>
   <p class="hint" style="font-size:12px">${LAB_BOLD[LAB.bold].d}.${LAB.bold>=3?" Większe zmiany trudniej potwierdzić, ale pozwalają znaleźć zupełnie inną wersję talii.":""}</p>
   <p class="labml">Nie dokładaj kart z serii:</p><div class="labseg">${labMarks().map(m=>`<button type="button" data-labmark="${esc(m)}" aria-pressed="${LAB.noMarks.has(m)}"${dis}>${LAB.noMarks.has(m)?"🚫 ":""}${esc(m)}</button>`).join("")}</div>
   ${LAB.noMarks.size?`<p class="hint" style="font-size:12px">Karty tylko z serii ${[...LAB.noMarks].join(", ")} nie będą dokładane. Te, które już są w talii, mogą zostać albo wylecieć.${(()=>{ const n=Object.keys(LAB.base).filter(k=>BYKEY[k]&&!labMarkOk(BYKEY[k])).reduce((a,k)=>a+LAB.base[k],0); return n?` W talii jest ich teraz <b>${n}</b>.`:""; })()}</p>`:""}
   <label class="labchk"><input type="checkbox" id="labOk"${LAB.onlyOk?" checked":""}${dis}> Dokładaj tylko karty, które działają w Gym</label>
   <div class="labbtns labgo"><button class="btn${SRV.lab?" primary gbig":""}" type="button" data-labsrvgo${SRV.lab?dis:SRVD}>🖥 Licz na serwerze</button><button class="btn${SRV.lab?"":" primary gbig"}" type="button" data-labgo${dis}>🧪 Licz tutaj</button></div>
   ${!SRV.lab?(typeof PAGES!=="undefined"&&PAGES?"":`<p class="hint" style="font-size:12px">🖥 ${SRVT}</p>`):`<p class="hint" style="font-size:12px">„Na serwerze” – liczy się dalej po zamknięciu telefonu, wynik zobaczysz niżej. „Tutaj” – ekran musi być włączony, a karta otwarta.</p>`}</div>
   ${labTcBoxHtml(dis)}
   <div id="labRun"></div><div id="labSrv">${labSrvHtml()}</div>`;
  el.innerHTML=h; labRunPaint(); labPoll(); }
function labRoute(){ const on=labOn(); document.body.classList.toggle("lab-mode",on); const s=$("#lab"); if(s) s.hidden=!on; if(on){ document.title="Deck Lab – ulepszanie talii Pokémon TCG"; closeModal("#decksModal"); renderLab(); window.scrollTo(0,0); } else clearTimeout(LAB.pollT); }
document.addEventListener("click",async e=>{ const t=e.target.closest("[data-labk],[data-lablk],[data-labo],[data-labop],[data-labgoal],[data-labbud],[data-labgo],[data-labsrvgo],[data-labstop],[data-labsave],[data-labmark],[data-labview],[data-labcancel],[data-labsrvsave],[data-labbot],[data-labbotmin],[data-labbotlocal],[data-labbotstop],[data-labbotok],[data-labbotsend],[data-labbotresume],[data-labbotdrop],[data-labqw],[data-labqwmode],[data-labcat],[data-labtc],[data-labtcadd],[data-labtcdel],[data-labtcn],[data-labtcmode],[data-labtcrem],[data-labtcgo],[data-labqwadd],[data-labqwdel],[data-labqwgo]"); if(!t||t.disabled) return;
  const ds=t.dataset;
  if(ds.labtc){ LAB.tc.open=ds.labtc==="open"; }
  else if(ds.labtcadd){ LAB.tc.add=ds.labtcadd; LAB.tc.q=""; LAB.tc.rem={}; LAB.tc.n=1; }
  else if(t.hasAttribute("data-labtcdel")){ LAB.tc.add=null; LAB.tc.rem={}; }
  else if(ds.labtcn){ LAB.tc.n=+ds.labtcn; LAB.tc.rem={}; }
  else if(ds.labtcmode){ LAB.tc.mode=ds.labtcmode; LAB.tc.rem={}; }
  else if(ds.labtcrem){ const T=LAB.tc, k=ds.labtcrem, sum=Object.values(T.rem).reduce((a,b)=>a+b,0); if(sum<T.n&&(T.rem[k]||0)<LAB.base[k]) T.rem[k]=(T.rem[k]||0)+1; else delete T.rem[k]; }
  else if(ds.labtcgo){ labTcGo(ds.labtcgo); return; }
  else if(ds.labcat){ LAB.cats.has(ds.labcat)?LAB.cats.delete(ds.labcat):LAB.cats.add(ds.labcat); lsSet("lab-cats",JSON.stringify([...LAB.cats])); }
  else if(ds.labqw){ LAB.qw.open=ds.labqw==="open"; }
  else if(ds.labqwmode){ LAB.qw.mode=ds.labqwmode; if(ds.labqwmode==="star") LAB.qw.sel=LAB.qw.sel.slice(0,1); }
  else if(ds.labqwadd){ const max=LAB.qw.mode==="star"?1:4; if(LAB.qw.sel.length<max) LAB.qw.sel.push(ds.labqwadd); LAB.qw.q=""; }
  else if(ds.labqwdel){ LAB.qw.sel=LAB.qw.sel.filter(k=>k!==ds.labqwdel); }
  else if(t.hasAttribute("data-labqwgo")){ labQwBuild(); return; }
  else if(ds.labk){ LAB.locks[ds.labk]=!LAB.locks[ds.labk]; if(!LAB.locks[ds.labk]) delete LAB.locks[ds.labk]; labSaveLocks(); }
  else if(ds.lablk){ if(ds.lablk==="none") LAB.locks={}; else if(ds.lablk==="line") labLockLine(); else for(const k of Object.keys(LAB.base)) if(BYKEY[k]&&BYKEY[k].c==="P") LAB.locks[k]=true; labSaveLocks(); }
  else if(ds.labo!=null){ labOpps(); const i=+ds.labo; LAB.opps.has(i)?LAB.opps.delete(i):LAB.opps.add(i); }
  else if(ds.labop){ LAB.opps=new Set(ds.labop==="all"?TDECKS.map((d,i)=>i):[]); }
  else if(ds.labmark){ const m=ds.labmark; LAB.noMarks.has(m)?LAB.noMarks.delete(m):LAB.noMarks.add(m); lsSet("lab-nomarks",JSON.stringify([...LAB.noMarks])); }
  else if(ds.labgoal) LAB.goal=ds.labgoal; else if(ds.labbud!=null) LAB.budget=+ds.labbud;
  else if(t.hasAttribute("data-labgo")){ labStart(); return; }
  else if(t.hasAttribute("data-labsrvgo")){ labSrvStart(); return; }
  else if(t.hasAttribute("data-labstop")){ if(LAB.run) LAB.run.stop=true; return; }
  else if(t.hasAttribute("data-labsave")){ if(LAB.run) labSaveDeck(labSum(LAB.run)); return; }
  else if(ds.labview){ LAB.view=LAB.view&&LAB.view.id===ds.labview?null:{id:ds.labview}; labSrvPaint(); labPoll(); return; }
  else if(ds.labcancel){ if(!confirm("Przerwać to zadanie na serwerze? Dotychczasowy postęp może zostać utracony.")) return; await labSrvPost("api/lab/zadanie/"+encodeURIComponent(ds.labcancel)+"/anuluj"); toast("Zadanie zostanie przerwane."); labPoll(); return; }
  else if(ds.labsrvsave){ const d=LAB.view&&LAB.view.data; if(d&&d.id===ds.labsrvsave) labSaveDeck(d.wynik||d.postep); return; }
  else if(ds.labbotmin){ LAB.botMin=+ds.labbotmin; lsSet("lab-botmin",LAB.botMin); labSrvPaint(); return; }
  else if(t.hasAttribute("data-labbotlocal")){ botLocal(); return; }
  else if(t.hasAttribute("data-labbotstop")){ if(LAB.bot){ LAB.bot.stop=true; LAB.bot.phase="Zatrzymuję po bieżącej paczce partii…"; labSrvPaint(); } return; }
  else if(t.hasAttribute("data-labbotok")){ LAB.bot=null; labSrvPaint(); return; }
  else if(t.hasAttribute("data-labbotresume")){ const pd=botPend(); if(pd&&pd.wznow) botLocal(pd.wznow); return; }
  else if(t.hasAttribute("data-labbotdrop")){ if(confirm("Odrzucić zapisany trening? Tego nie da się cofnąć.")){ botPendDel(); labSrvPaint(); } return; }
  else if(t.hasAttribute("data-labbotsend")){ const pd=botPend(); if(pd) toast(await botSend(pd)); labSrvPaint(); labPoll(); return; }
  else if(t.hasAttribute("data-labbot")){ const mn=Math.min(BOT_SRV_MAX,LAB.botMin); if(!confirm(`Trenować bota na serwerze (${botMinTxt(mn)})?\n\nJeśli nowa wersja wygra wyraźnie częściej, zastąpi bota poziomu Mistrz u wszystkich graczy.`)) return; const j=await labSrvPost("api/lab/zadanie",{typ:"bot",minuty:mn}); if(j){ toast("Trening bota wysłany na serwer."); LAB.view={id:j.id}; } else toast("Serwer nie przyjął zadania."); labPoll(); return; }
  if(LAB.run&&LAB.run.done) LAB.run=null;
  renderLab(); });
document.addEventListener("change",e=>{ if(e.target.id==="labBotLook"){ LAB.botLook=e.target.checked; lsSet("lab-botlook",LAB.botLook?"1":"0"); return; } if(e.target.id==="labBotThr"){ LAB.botThr=+e.target.value; lsSet("lab-botthr",LAB.botThr); labSrvPaint(); return; } if(e.target.id==="labSrc"){ labSelect(e.target.value); renderLab(); } else if(e.target.id==="labOk"){ LAB.onlyOk=e.target.checked; } else if(e.target.id==="labSoftLock"){ LAB.softLockTodo=e.target.checked; lsSet("lab-softlock",LAB.softLockTodo?"1":"0"); renderLab(); } else if(e.target.id==="labBold"){ LAB.bold=+e.target.value; lsSet("lab-bold",LAB.bold); renderLab(); } });
/* hashchange dla labRoute wywołuje główny route() */
document.addEventListener("input",e=>{ if(e.target.id==="labTcQ"){ LAB.tc.q=e.target.value; const r=$("#labTcRes"); if(r) r.innerHTML=labTcRes(); } else if(e.target.id==="labQwQ"){ LAB.qw.q=e.target.value; const r=$("#labQwRes"); if(r) r.innerHTML=labQwRes(); } });
/* ==== koniec Deck Lab ==== */

