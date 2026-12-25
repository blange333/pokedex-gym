// boty-node.js – partie botów Gym bez przeglądarki (node). W CI: tryb "zgodne" = ta sama strona z zatwierdzonymi przepływami CF11 vs bez nich.
// node boty-node.js TRYB ARGS_JSON
//   TRYB ab      {strona, A, B, n, watki}     – A/B dwóch ustawień bota na tej samej stronie, pary ziaren z zamianą talii
//   TRYB zgodne  {strona, strona2, A, n, watki} – czy dwie strony dają identyczne partie (nowy kod z wyłączoną flagą = produkcja)
//   TRYB macierz {strona, A, n, watki, meta}  – macierz top-10 talii z mety (bot vs ten sam bot) + porównanie z turniejami
//   TRYB scen    {strona, plik, tylko}        – scenariusze decyzji bota (gym-taktyki.js)
// Strona strony bota (A/B): {lvl:"mistrz"|"lider"|"trener"|"nowicjusz", W:{…nadpisania wag/flag}, look:0|1}
const fs=require("fs"), vm=require("vm"), path=require("path"), WT=require("worker_threads");
const SITE=process.env.SITE||path.resolve(__dirname,"..");

function loadPage(file){
  const html=fs.readFileSync(file,"utf8"); const bl=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]); const app=bl.sort((a,b)=>b.length-a.length)[0];
  const h={get(t,k){ if(k===Symbol.toPrimitive) return ()=>""; if(k==="length") return 0; if(k===Symbol.iterator) return function*(){}; if(k==="then") return undefined; return D; }, apply(){ return D; }, construct(){ return D; }, set(){ return true; }, has(){ return true; }};
  const D=new Proxy(function(){},h);
  const BASE_SITE=path.resolve(SITE);
  const fetchF=(u)=>{ u=String(u).replace(/^\.?\//,"").split("?")[0]; const p=path.resolve(BASE_SITE,u);
    if((p!==BASE_SITE&&!p.startsWith(BASE_SITE+path.sep))||!fs.existsSync(p)) return Promise.resolve({ok:false,status:404,json:async()=>null,text:async()=>""});
    const t=fs.readFileSync(p,"utf8"); return Promise.resolve({ok:true,status:200,json:async()=>JSON.parse(t),text:async()=>t}); };
  const ls={getItem:()=>null,setItem(){},removeItem(){},key:()=>null,length:0};
  const ctx={console:{log(){},warn(){},error(){},info(){}}, setTimeout:(f,ms)=>setTimeout(f,Math.min(ms||0,50)), clearTimeout, setInterval:()=>0, clearInterval(){}, requestAnimationFrame:()=>0,
    fetch:fetchF, localStorage:ls, sessionStorage:ls, navigator:D, location:{hash:"",href:"http://x/",search:"",pathname:"/",origin:"http://x"}, history:{replaceState(){},pushState(){}},
    document:new Proxy({},{get:(t,k)=>k==="readyState"?"complete":k==="querySelectorAll"||k==="getElementsByTagName"?()=>[]:k==="cookie"?"":D,set:()=>true}),
    addEventListener(){}, removeEventListener(){}, matchMedia:()=>({matches:false,addEventListener(){},addListener(){}}), getComputedStyle:()=>D, innerWidth:1200, innerHeight:800,
    Math, Date, JSON, Promise, URL, URLSearchParams, TextEncoder, TextDecoder, Intl, structuredClone, performance, Blob:D, Worker:D };
  for(const k of ["IntersectionObserver","ResizeObserver","MutationObserver","Image","Audio","HTMLElement","Element","Node","Event","CustomEvent","DOMParser","alert","confirm","prompt","scrollTo","open","print","CSS","visualViewport","screen","speechSynthesis","Option"]) ctx[k]=D;
  ctx.window=ctx; ctx.self=ctx; ctx.globalThis=ctx; vm.createContext(ctx);
  try{ vm.runInContext(app,ctx,{filename:path.basename(file)}); }catch(e){ throw new Error("kod strony przerwał się przy starcie: "+String(e).slice(0,200)); }
  return ctx; }
const ev=(ctx,s)=>vm.runInContext(s,ctx);
async function ready(ctx){ for(let i=0;i<400;i++){ if(ev(ctx,"typeof READY!=='undefined'&&READY===true")) return; await new Promise(r=>setTimeout(r,25)); } throw new Error("strona nie wstała (READY)"); }

/* ---------- robotnik: rozgrywa paczki partii ---------- */
async function worker(){ const {strona,allDecks,taliePlik}=WT.workerData; const ctx=loadPage(strona); await ready(ctx);
  if(allDecks||taliePlik){
    ev(ctx,`if(typeof META_DATA!=="undefined"&&META_DATA&&Array.isArray(META_DATA.decks)){ const seen=new Set(TDECKS.map(d=>d.id)); for(const d of META_DATA.decks) if(d&&d.id&&d.list&&d.list.length&&!seen.has(d.id)){ TDECKS.push(d); seen.add(d.id); } }`);
    if(taliePlik&&fs.existsSync(taliePlik)){ const ex=JSON.parse(fs.readFileSync(taliePlik,"utf8")); ctx.__EXD=Array.isArray(ex)?ex:(ex.decks||[]);
      ev(ctx,`{ const seen=new Set(TDECKS.map(d=>d.id)); for(const d of __EXD) if(d&&d.id&&d.list&&d.list.length&&!seen.has(d.id)){ TDECKS.push(d); seen.add(d.id); } }`); }
  }
  ev(ctx,`globalThis.__BS=function(sp,td){ const lv={mistrz:"trudny",lider:"normalny",normalny:"normalny",trener:"sredni",nowicjusz:"latwy"}[sp.lvl||"lider"]||"normalny";
     const s=duelSide(tdDeck(td)); s.W=Object.assign(botLvlW(lv),sp.W||{},(sp.Wt&&TDECKS[td]&&sp.Wt[TDECKS[td].id])||{}); /* P3: wagi per talia */ if(!sp.noPlan&&typeof PLANY!=="undefined"&&TDECKS[td]&&PLANY[TDECKS[td].id]) s.PLAN=PLANY[TDECKS[td].id]; /* P9 */ const lk=sp.look!=null?sp.look:(lv==="trudny"?1:0); if(lk) s.look=lk; return s; };
   globalThis.__G=function(a,b,ta,tb,seed){ const t0=performance.now(); let g; try{ g=duelGame(__BS(a,ta),__BS(b,tb),seed); }catch(e){ return {e:String(e&&e.message||e).slice(0,160)}; } return {w:g.w,T:g.T,why:g.why,ms:performance.now()-t0}; };
   globalThis.__SP=function(a,b,ta,tb,seed,stan,val,exp){ /* projekt nauka P2 + A2.2 val: stan na start/koniec każdej tury */ const L=[]; let g=null; const log={push(x){ L.push([g?g.cur:-1,String(x).replace(/<[^>]+>/g,"")]); }};
     g=makeGame(__BS(a,ta),__BS(b,tb),seed,val?null:log); const R=[]; if(g.over) return {e:"over0"};
     if(val){ /* A2.2: wektory valFeat(pi) po endTurn() (identyczna dystrybucja jak w sqLeaf!) + opcjonalna eksploracja T1-T2 */
       let rs=(seed^0x9e3779b9)>>>0; const rnd=()=>{ rs=(Math.imul(rs,1664525)+1013904223)>>>0; return rs/4294967296; };
       for(const p of g.P) g.setupSide(p); g.finishSetup();
       while(!g.over){ g.startTurn(); if(g.over) break; const c=g.cur;
         if(exp>0&&g.T<=2&&rnd()<exp&&typeof g.akcjeLegalne==="function"){ const L0=g.akcjeLegalne(c).filter(x=>x.k!=="end"&&x.k!=="attack"); if(L0.length){ try{ g.wykonaj(L0[Math.floor(rnd()*L0.length)]); }catch(e){} } }
         if(!g.over){ g.botTurn(); if(!g.over) g.endTurn(); }
         if(!g.over&&typeof g.valFeat==="function"){ R.push([g.T,c,g.valFeat(c).map(x=>+x.toFixed(4))],[g.T,1-c,g.valFeat(1-c).map(x=>+x.toFixed(4))]); } }
       const o=g.over||{}; const pr=typeof g.polRec==="function"?g.polRec():null; /* A3.2a: dane Policy Head (W.polRec) */ return {w:o.w,why:o.why,T:o.T,first:o.first,R,...(pr&&pr.S.length?{P:pr}:{})}; }
     const thr=(f,p,o)=>{ if(!f||!o.act) return [0,0]; let x=0; try{ for(const i of g.atkInfo(f,p,o)) if(i.ok&&i.x!=null) x=Math.max(x,+i.x||0); }catch(e){} const hl=g.hpOf(o.act)-o.act.dmg; return [x,x>=hl&&x>0?1:0]; };
     const side=(q,o)=>{ const A=g.all(q); let hp=0,e=0,ex=0,s2=0,dm=0; for(const f of A){ hp+=Math.max(0,g.hpOf(f)-f.dmg); e+=f.att.length; if((f.c._prizes||1)>1) ex++; if(f.c.stage==="Stage 2") s2++; dm+=f.dmg; }
       const ac=q.act, th=thr(ac,q,o); return [q.prizes.length,q.deck.length,q.hand.filter(Boolean).length,q.bench.length,ac?Math.max(0,g.hpOf(ac)-ac.dmg):0,ac?ac.att.length:0,ac?(ac.c._prizes||1):0,hp,e,ex,s2,dm,q.discard.length,th[0],th[1],q.taken]; };
     for(const p of g.P) g.setupSide(p); g.finishSetup();
     while(!g.over){ g.startTurn(); if(g.over) break; const c=g.cur, me=g.P[c], op=g.P[1-c], n0=L.length;
       const st={t:g.T,c,s:stan&&typeof g.stanGry==="function"?g.stanGry(null):undefined,f:[side(me,op),side(op,me)],k:[g.all(me).map(f=>f.c.n),g.all(op).map(f=>f.c.n)],h:me.hand.filter(Boolean).map(x=>x.n)};
       g.botTurn(); const pl=[]; let at=null; for(const [cc,l] of L.slice(n0)){ if(cc!==c) continue; let m;
         if((m=l.match(/^.+?: (?:zagrywa|Supporter|Stadion) (.+?)\.$/))) pl.push(m[1]); else if((m=l.match(/^.+?: (.+?) na Ławkę\.$/))) pl.push("B:"+m[1]); else if((m=l.match(/ewoluuje w (.+?)\.$/))) pl.push("V:"+m[1]);
         else if((m=l.match(/^.+?: (?:Basic |Special )?(.+? Energy) do (.+?)\.$/))) pl.push("E:"+m[1]+">"+m[2]); else if(!at&&(m=l.match(/: (.+?) atakuje „([^”]+)”(?: za (\d+))?/))) at=[m[1],m[2],+(m[3]||0)]; }
       st.p=pl; st.a=at; R.push(st); g.endTurn(); }
     const o=g.over||{}; return {w:o.w,why:o.why,T:o.T,first:o.first,R}; };
   globalThis.__SPACE=()=>(typeof BOTW_SPACE!=="undefined"?BOTW_SPACE:{});
   globalThis.__AU=function(a,b,ta,tb,seed,K,co,stan){ /* audyt decyzji: część tur -> g.audit(K) */ let g=makeGame(__BS(a,ta),__BS(b,tb),seed,null); const out=[]; if(g.over) return {e:"over0"}; let rs=seed>>>0; const rnd=()=>{ rs=(Math.imul(rs,1664525)+1013904223)>>>0; return rs/4294967296; };
     for(const p of g.P) g.setupSide(p); g.finishSetup();
     while(!g.over){ g.startTurn(); if(g.over) break; if(g.T>=2&&rnd()<co&&typeof g.audit==="function"){ const c=g.cur, me=g.P[c], op=g.P[1-c];
         const thr=(f,p,o)=>{ if(!f||!o.act) return [0,0]; let x=0; try{ for(const i of g.atkInfo(f,p,o)) if(i.ok&&i.x!=null) x=Math.max(x,+i.x||0); }catch(e){} const hl=g.hpOf(o.act)-o.act.dmg; return [x,x>=hl&&x>0?1:0]; };
         const side=(q,o)=>{ let hp=0,e=0,ex=0,s2=0,dm=0; for(const f of g.all(q)){ hp+=Math.max(0,g.hpOf(f)-f.dmg); e+=f.att.length; if((f.c._prizes||1)>1) ex++; if(f.c.stage==="Stage 2") s2++; dm+=f.dmg; } const ac=q.act, th=thr(ac,q,o); return [q.prizes.length,q.deck.length,q.hand.filter(Boolean).length,q.bench.length,ac?Math.max(0,g.hpOf(ac)-ac.dmg):0,ac?ac.att.length:0,ac?(ac.c._prizes||1):0,hp,e,ex,s2,dm,q.discard.length,th[0],th[1],q.taken]; };
         const pk=f=>{ let rc=0; try{ rc=g.rcOf(f); }catch(e){} return [f.c.n,Math.max(0,g.hpOf(f)-f.dmg),f.c._prizes||1,rc,f.att.length,(f.c.ab||[]).length?1:0,f.c.stage||""]; };
         const pk2=f=>{ const b=pk(f); let mx=0, brak=9; try{ for(const i of g.atkInfo(f,me,op)){ if(i.ok&&i.x!=null) mx=Math.max(mx,+i.x||0); } }catch(e){} for(const a of (f.c.at||[])) brak=Math.min(brak,Math.max(0,(a.cost||[]).length-f.att.length)); return b.concat([mx,brak,f===me.act?1:0]); };
         const F=[side(me,op),side(op,me)], OB=op.bench.map(pk), OA=op.act?pk(op.act):null, H=me.hand.filter(Boolean).map(x=>x.n); const MB=g.all(me).map(pk2);
         const r=g.audit(K); out.push({T:g.T,c,s:stan&&typeof g.stanGry==="function"?g.stanGry(null):undefined,talia:TDECKS[[ta,tb][c]].id,pz:[me.prizes.length,op.prizes.length],f:F,ob:OB,oa:OA,h:H,mb:MB,A:r.A.map(x=>[x.Vr,x.v]),B:r.B.map(x=>[x.Vr,x.v]),rec:r.A[0]&&r.A[0].rec}); }
       g.botTurn(); g.endTurn(); }
     return {w:(g.over||{}).w,S:out}; };
   globalThis.__TD=()=>TDECKS.map(d=>({id:d.id,name:d.name}));
   globalThis.__PR=function(a,b,ta,tb,seed,me){ const L=[]; let g=null; const log={push(s){ L.push([g?g.cur:-1,String(s).replace(/<[^>]+>/g,"")]); }};
     const G0=Object.assign({},window.GSTAT||{}); g=makeGame(__BS(a,ta),__BS(b,tb),seed,log); const turns=[];
     if(!g.over){ for(const p of g.P) g.setupSide(p); g.finishSetup();
       while(!g.over){ g.startTurn(); if(g.over) break; const c=g.cur, n0=L.length; g.botTurn();
         if(c===me){ const p=g.P[me], tl=L.slice(n0).filter(x=>x[0]===me).map(x=>x[1]); const at=tl.map(l=>l.match(/: (.+?) atakuje „([^”]+)”(?: za (\\d+))?/)||l.match(/: (.+?) używa „[^”]+” – kopiuje atak „([^”]+)”(?:.*? za (\\d+))?/)).find(Boolean);
           const f=p.act; turns.push({a:f?f.c.n:null,e:f?f.e.length:0,h:p.hand.length,b:p.bench.length,atk:at?at[1]+" → "+at[2]:null,d:at&&at[3]?+at[3]:0}); }
         g.endTurn(); } }
     const p=g.P[me], nmP=p.name, att={}, play={}, ko=[], lost=[];
     for(const [c,l] of L){ let m;
       if(c===me&&(m=l.match(/^.+?: (?:Basic |Special )?(.+? Energy) do (.+?)\\.$/))) att[m[2]]=(att[m[2]]||0)+1;
       if(c===me&&(m=l.match(/^.+?: (?:zagrywa|Supporter|Stadion) (.+?)\\.$/))) play[m[1]]=(play[m[1]]||0)+1;
       if(c===me&&(m=l.match(/^.+?: (.+?) na Ławkę\\.$/))) play["Ławka: "+m[1]]=(play["Ławka: "+m[1]]||0)+1;
       if(c===me&&(m=l.match(/ewoluuje w (.+?)\\.$/))) play["Ewo: "+m[1]]=(play["Ewo: "+m[1]]||0)+1;
       if((m=l.match(/^(.+?) pokonany – (.+?) bierze (\\d)/))){ if(m[2]===nmP) ko.push(m[1]); else lost.push([m[1],+m[3]]); } }
     const G1=window.GSTAT||{}, ab={}; for(const k in G1) if(k.startsWith("ab:")&&(G1[k]-(G0[k]||0))>0) ab[k.slice(3)]=G1[k]-(G0[k]||0);
     const o=g.over||{}; return {w:o.w,why:o.why,T:o.T,first:o.first===me,turns,att,play,ko,lost,ab,hand:p.hand.filter(Boolean).map(c=>c.n),prz:p.prizes.filter(Boolean).map(c=>c.n),deck:p.deck.length}; };
   globalThis.__MAP=function(ti){ const d=TDECKS[ti], S=duelSide(tdDeck(ti)); const seen=new Map(); for(const c of S.list){ if(!c||typeof c!=="object") continue; const k=c.k||c.n; if(!seen.has(k)) seen.set(k,{c,n:0}); seen.get(k).n++; }
     const ET=new Set(); for(const {c} of seen.values()) if(c.c==="E"){ if(c._etype) ET.add(c._etype); const e=(c.e||"").toLowerCase(); if(e.includes("every type")) ET.add("*"); for(const t of ["Grass","Fire","Water","Lightning","Psychic","Fighting","Darkness","Metal","Dragon","Fairy"]) if(e.includes("provides "+t.toLowerCase())||e.includes(t.toLowerCase()+" energy")&&e.includes("provide")) ET.add(t); }
     const pay=a=>ET.has("*")||(a.cost||[]).every(t=>t==="Colorless"||ET.has(t)); const out=[{energia_talii:[...ET].join(",")}]; for(const {c,n} of seen.values()){ const r={n:c.n,x:n,typ:c.c+(c.sub?"/"+c.sub:"")+(c.stage?"/"+c.stage:"")};
       if(c.c==="P"){ r.hp=c.hp; r.ev=c.ev||undefined; r.ab=(c.ab||[]).map(a=>a.n+": "+(a.e||"").slice(0,140)); r.at=(c.at||[]).map(a=>{ const A=(c._atks||[]).find(x=>x.n===a.n)||a; let fx={}; try{ fx=atkFx(A)||{}; }catch(e){} return a.n+" ["+(a.cost||[]).map(t=>t[0]).join("")+"] "+(a.d||"")+(pay(a)?"":" NIEPŁATNY")+" fx:"+Object.keys(fx).filter(k=>fx[k]).join(",")+(a.e?" | "+a.e.slice(0,110):""); }); }
       else { r.S=Object.keys(c._S||{}).filter(k=>c._S[k]).join(","); r.e=(c.e||"").slice(0,160); }
       out.push(r); } return {name:d.name,id:d.id,karty:out}; };
   globalThis.__L=function(a,b,ta,tb,seed){ const L=[]; let g=null; const log={push(s){ L.push([g?g.cur:-1,String(s).replace(/<[^>]+>/g,"")]); }}; g=makeGame(__BS(a,ta),__BS(b,tb),seed,log); if(!g.over){ for(const p of g.P) g.setupSide(p); g.finishSetup(); while(!g.over){ g.startTurn(); if(g.over) break; g.botTurn(); g.endTurn(); } } return {L,over:g.over,g}; };`);
  { const pp=WT.parentPort, pm=pp.postMessage.bind(pp); pp.postMessage=m=>{ if(m&&m.k==="r") m.hm=V8.getHeapStatistics().used_heap_size; return pm(m); }; } /* regulacja RAM: sterta robotnika do recyklingu */
  WT.parentPort.on("message",m=>{ if(m.k==="td"){ WT.parentPort.postMessage({k:"td",td:ev(ctx,"__TD()")}); return; }
    if(m.k==="g"){ ctx.__J=m.j; const r=ev(ctx,"__J.map(j=>__G(j.a,j.b,j.ta,j.tb,j.seed))"); WT.parentPort.postMessage({k:"r",id:m.id,r}); }
    if(m.k==="log"){ ctx.__J=m.j; const r=ev(ctx,"(()=>{ const x=__L(__J.a,__J.b,__J.ta,__J.tb,__J.seed); return {L:x.L,over:x.over}; })()"); WT.parentPort.postMessage({k:"log",r}); }
    if(m.k==="pr"){ ctx.__J=m.j; const r=ev(ctx,"__J.map(j=>{ try{ return __PR(j.a,j.b,j.ta,j.tb,j.seed,j.me); }catch(e){ return {e:String(e&&e.message||e).slice(0,160)}; } })"); WT.parentPort.postMessage({k:"r",id:m.id,r}); }
    if(m.k==="sp"){ ctx.__J=m.j; const r=ev(ctx,"__J.map(j=>{ try{ return __SP(j.a,j.b,j.ta,j.tb,j.seed,j.stan,j.val,j.exp); }catch(e){ return {e:String(e&&e.message||e).slice(0,160)}; } })"); WT.parentPort.postMessage({k:"r",id:m.id,r}); }
    if(m.k==="space"){ WT.parentPort.postMessage({k:"space",r:ev(ctx,"__SPACE()"),d:ev(ctx,"BOTW_DEF")}); return; }
    if(m.k==="au"){ ctx.__J=m.j; const r=ev(ctx,"__J.map(j=>{ try{ return __AU(j.a,j.b,j.ta,j.tb,j.seed,j.K,j.co,j.stan); }catch(e){ return {e:String(e&&e.message||e).slice(0,160)}; } })"); WT.parentPort.postMessage({k:"r",id:m.id,r}); }
    if(m.k==="stan"){ ctx.__J=m.j; const r=ev(ctx,"__J.map(j=>{ try{ const x=stanOdtworz(j.rep,{tury:!!j.tury,widok:j.widok,do:j.do}); return {blad:x.blad,krokow:x.krokow,razem:x.razem,stan:x.stan,tury:x.tury,log:x.log.map(l=>String(l).replace(/<[^>]+>/g,''))}; }catch(e){ return {blad:String(e&&e.message||e).slice(0,200)}; } })"); WT.parentPort.postMessage({k:"stan",r}); return; }
    if(m.k==="js"){ let r; try{ r=ev(ctx,m.kod); }catch(e){ r={blad:String(e&&e.stack||e).slice(0,600)}; } WT.parentPort.postMessage({k:"js",r}); return; }
    if(m.k==="map"){ ctx.__J=m.j; WT.parentPort.postMessage({k:"map",r:ev(ctx,"__MAP(__J)")}); }
    if(m.k==="scen"){ WT.parentPort.postMessage({k:"scen",r:scenRun(ctx,m.plik,m.tylko,m.W)}); } });
  WT.parentPort.postMessage({k:"ok"}); }

/* ---------- scenariusze ---------- */
function scenRun(ctx,plik,tylko,Wov){
  ctx.__W=Wov||null;
  ev(ctx,`globalThis.__H=function(g,lg){ const H={g,log:lg};
    H.karta=(name,side=0)=>{ const l=name.toLowerCase(); const c=CARDS.find(x=>x.k===name)||CARDS.find(x=>x.n===name)||CARDS.find(x=>x.n.toLowerCase()===l)||CARDS.find(x=>x.n.toLowerCase().includes(l)); if(!c) throw new Error("nie ma karty: "+name); return Object.assign({},c,{_owner:side}); };
    H.mk=(n,o={},side=0)=>{ const f={c:typeof n==="string"?H.karta(n,side):n,att:[],e:[],dmg:o.dmg||0,in:-5,ev:-1}; for(const e of [].concat(o.e||[])){ const c=H.karta(/Energy$/.test(e)?e:e+" Energy",side); f.att.push(c); f.e.push(c.t[0]); } if(o.pz!=null) f.dmg=Math.max(0,g.hpOf(f)-o.pz); return f; };
    H.stol=(side,o)=>{ const p=g.P[side]; if(o.act) p.act=H.mk(...[].concat(o.act).slice(0,2),side); if(o.lawka) p.bench=o.lawka.map(x=>H.mk(...[].concat(x).slice(0,2),side));
      if(o.reka) p.hand=o.reka.map(n=>H.karta(n,side)); if(o.nagrody!=null){ while(p.prizes.length>o.nagrody) p.deck.push(p.prizes.pop()); p.taken=6-p.prizes.length; } if(o.talia) p.deck.push(...o.talia.slice().reverse().map(n=>H.karta(n,side))); p.turns=Math.max(p.turns||0,3); return H; };
    H.adv=i=>g.botAdvice(i==null?g.cur:i);
    H.mon=f=>f?f.c.n+" "+Math.max(0,g.hpOf(f)-f.dmg)+"/"+g.hpOf(f):null;
    H.has=t=>lg.some(l=>String(l).replace(/<[^>]+>/g,"").includes(t));
    return H; };
   globalThis.__RUN=function(sc){ const lv=sc.lvl||"lider", W=Object.assign(botLvlW({mistrz:"trudny",lider:"normalny"}[lv]||"normalny"),__W||{},sc.W||{});
     const td=(sc.talie||["dragapult","ogerpon"]).map(x=>typeof x==="string"?TDECKS.findIndex(d=>d&&d.id===x):x); const brak=(sc.talie||[]).filter((x,i)=>td[i]<0||!TDECKS[td[i]]); if(brak.length) return {n:sc.n,cel:sc.cel,skip:true,ok:true,powod:"brak talii w mecie: "+brak.join(", ")}; const A=duelSide(tdDeck(td[0])), B=duelSide(tdDeck(td[1])); A.W=W; B.W=Object.assign({},BOTW_DEF); if(sc.look||lv==="mistrz") A.look=1;
     for(let s=sc.seed||72, k=0;k<40;k++,s+=7919){ const lg=[]; const g=makeGame(A,B,s,lg); if(g.over) continue; for(const p of g.P) g.setupSide(p); g.finishSetup();
       for(let q=0;q<30&&!g.over;q++){ g.startTurn(); if(g.over) break; if(g.T>=3&&g.cur===0&&g.P[0].act&&g.P[1].act) break; g.botTurn(); g.endTurn(); }
       if(g.over) continue; const H=__H(g,lg); sc.stol(H); const n0=lg.length; g.botTurn(); const nowe=lg.slice(n0).map(l=>String(l).replace(/<[^>]+>/g,"")); H.nowe=nowe; let ok;
       try{ ok=sc.ok(H); }catch(e){ ok="wyjątek: "+String(e.message).slice(0,120); } return {n:sc.n,cel:sc.cel,ok:ok===true,blad:ok===true?null:String(ok),log:ok===true?undefined:nowe.slice(0,12)}; }
     return {n:sc.n,ok:false,blad:"nie udało się dojść do tury 3"}; };`);
  const src=fs.readFileSync(plik,"utf8"); ctx.__SRC=src; ctx.__TYLKO=tylko||"";
  return ev(ctx,`(()=>{ const SC=(new Function(__SRC+"\\n;return SC;"))(); const out=[]; for(const sc of SC){ if(__TYLKO&&!sc.n.includes(__TYLKO)) continue; try{ out.push(__RUN(sc)); }catch(e){ out.push({n:sc.n,ok:false,blad:"wyjątek: "+String(e&&e.message||e).slice(0,160)}); } } return out; })()`); }

/* ---------- główny wątek ---------- */
/* ---------- regulacja RAM (2026-12-05, po zwiesze laptopa: 14 robotników × ~0,5 GB) ----------
   ramWatek  – limit sterty jednego robotnika w MB (resourceLimits; przekroczenie = robotnik pada, paczka liczona od nowa w świeżym)
   ramMax    – budżet RAM całego procesu w MB (domyślnie 40% RAM, maks. 6144) → liczba robotników = min(watki, budżet / koszt robotnika)
   ramWolne  – ile MB wolnego RAM systemu zostawić (domyślnie 2048); poniżej robotnicy są zwalniani (do 1), przy 1 – pauza
   recykl    – robotnik ze stertą > recykl × ramWatek jest wymieniany na świeży (wycieki w kodzie strony), domyślnie 0.7
   priorytet – 0 = bez obniżania priorytetu procesu (domyślnie obniżony: system i inne programy mają pierwszeństwo)
   Te klucze nie wchodzą do klucza ckpt – zmiana limitów nie gubi postępu. */
const OS=require("os"), V8=require("v8"); const RAM={watek:768,max:6144,wolne:2048,recykl:0.7,koszt:0,log:0,zwolnieni:0,wymienieni:0,padli:0};
function linuxCgroupLimitMb(){ if(process.platform!=="linux") return null;
  for(const p of ["/sys/fs/cgroup/memory.max","/sys/fs/cgroup/memory/memory.limit_in_bytes"]){
    try{ const v=fs.readFileSync(p,"utf8").trim(); if(/^\d+$/.test(v)){ const mb=Number(v)/1048576; if(mb>64&&mb<1e7) return mb; } }catch(e){} } return null; }
function linuxCgroupCurMb(){ if(process.platform!=="linux") return null;
  for(const p of ["/sys/fs/cgroup/memory.current","/sys/fs/cgroup/memory/memory.usage_in_bytes"]){
    try{ const v=fs.readFileSync(p,"utf8").trim(); if(/^\d+$/.test(v)) return Number(v)/1048576; }catch(e){} } return null; }
function freeMb(){ let mb=OS.freemem()/1048576;
  if(process.platform==="linux"){
    try{ const m=fs.readFileSync("/proc/meminfo","utf8").match(/^MemAvailable:\s+(\d+)/m); if(m) mb=Number(m[1])/1024; }catch(e){}
    const cgMax=linuxCgroupLimitMb(), cgCur=linuxCgroupCurMb();
    if(cgMax!=null&&cgCur!=null) mb=Math.min(mb,Math.max(0,cgMax-cgCur)); }
  return mb; }
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function ramLog(s,force){ const t=Date.now(); if(!force&&t-RAM.log<60000) return; RAM.log=t; console.error("RAM: "+s); }
function ramInit(A){ const hostTot=OS.totalmem()/1048576, cgMax=linuxCgroupLimitMb(), tot=cgMax!=null?Math.min(hostTot,cgMax):hostTot;
  const num=(v,d)=>v!=null&&isFinite(+v)&&+v>0?+v:d;
  RAM.watek=num(A.ramWatek??process.env.BOTY_RAM_WATEK,768);
  RAM.max=num(A.ramMax??process.env.BOTY_RAM_MAX,Math.min(6144,Math.round(tot*(cgMax!=null?0.8:0.4))));
  RAM.wolne=num(A.ramWolne??process.env.BOTY_RAM_WOLNE,Math.min(2048,Math.round(tot*0.15)));
  RAM.recykl=num(A.recykl,0.7);
  RAM.koszt=Math.round(RAM.watek*0.75+120); /* zmierzone: robotnik ~0,5 GB przy pełnej stercie; sterta rzadko dobija limitu */
  if(A.priorytet!==0) try{ OS.setPriority(0,OS.constants.priority.PRIORITY_BELOW_NORMAL); }catch(e){} }
function ramWatki(want){ const bud=Math.floor((RAM.max-300)/RAM.koszt), wolne=Math.floor((freeMb()-RAM.wolne)/RAM.koszt);
  const n=Math.max(1,Math.min(want,bud,Math.max(1,wolne)));
  ramLog(`robotników ${n} (chciano ${want}; budżet ${RAM.max} MB → ${bud}, wolne teraz ${Math.round(freeMb())} MB → ${wolne}; sterta robotnika ≤ ${RAM.watek} MB)`,true); return n; }
function mkW(strona,wopt){ const w=new WT.Worker(__filename,{workerData:Object.assign({strona},wopt||{}),resourceLimits:{maxOldGenerationSizeMb:RAM.watek}}); w.__s=strona; w.__wo=wopt||null; w.__hm=0;
  w.on("error",e=>{ w.__err=String(e&&e.message||e).slice(0,160); });
  return new Promise((ok,no)=>{ w.once("message",m=>m.k==="ok"?ok(w):no(new Error("robotnik"))); w.once("exit",c=>no(new Error("robotnik padł przy starcie: "+(w.__err||c)))); }); }
function pool(strona,n,wopt){ return Promise.all(Array.from({length:n},()=>mkW(strona,wopt))); }
/* zapis cząstkowy (ckpt): wyniki każdej paczki dopisywane do ckpt/<klucz>.jsonl; ponowne uruchomienie tych samych argumentów (bez "watki") pomija gotowe. postep.json co ≥20 s */
let CK=null; const CR=require("crypto"), H=(x,n)=>CR.createHash("sha1").update(x).digest("hex").slice(0,n);
function ckInit(A,tryb,argPath){ try{ const dir=A.ckpt||(argPath?path.join(path.dirname(argPath),"ckpt"):null); if(!dir) return; fs.mkdirSync(dir,{recursive:true});
    for(const f of fs.readdirSync(dir)){ const p=path.join(dir,f); try{ if(Date.now()-fs.statSync(p).mtimeMs>7*864e5) fs.unlinkSync(p); }catch(e){} }
    let pg=""; try{ pg=H(fs.readFileSync(A.strona),32); }catch(e){} const A2=Object.assign({},A); delete A2.watki; delete A2.ckpt; delete A2.postep; for(const k of ["ramWatek","ramMax","ramWolne","recykl","priorytet"]) delete A2[k];
    CK={plik:path.join(dir,H(tryb+"|"+JSON.stringify(A2)+"|"+pg,16)+".jsonl"),post:A.postep||path.join(path.dirname(dir),"postep.json"),done:new Map(),t:0,tryb,wzn:0,host:A.sshHost,noSsh:A.bezSsh};
    if(fs.existsSync(CK.plik)){ const txt=fs.readFileSync(CK.plik,"utf8"); if(txt.length&&!txt.endsWith("\n")) fs.appendFileSync(CK.plik,"\n");
      for(const l of txt.split("\n")){ if(!l) continue; try{ const x=JSON.parse(l); if(!CK.done.has(x.c)) CK.done.set(x.c,new Map()); CK.done.get(x.c).set(x.s,x.r); }catch(e){} } } }
  catch(e){ CK=null; console.error("ckpt wyłączony:",e.message); } }
function ckPost(d,n,force){ if(!CK) return; const t=Date.now(); if(!force&&t-CK.t<20000) return; CK.t=t; const js=JSON.stringify({tryb:CK.tryb,zrobione:d,razem:n,wznowione:CK.wzn,t:new Date(t).toISOString()});
  try{ fs.writeFileSync(CK.post,js); }catch(e){}
}
async function runAll(ws,jobs,chunk=8,kind="g"){ const res=new Array(jobs.length); let ck=null;
  if(CK){ ck=H(kind+"|"+JSON.stringify(jobs),12); const d=CK.done.get(ck); if(d) for(const [s,r] of d) r.forEach((x,k)=>{ if(s+k<jobs.length&&res[s+k]===undefined){ res[s+k]=x; CK.wzn++; } }); }
  const todo=[]; for(let s=0;s<jobs.length;s+=chunk){ for(let k=s;k<Math.min(jobs.length,s+chunk);k++) if(res[k]===undefined){ todo.push(s); break; } }
  let i=0, id=0, nd=0; for(let k=0;k<res.length;k++) if(res[k]!==undefined) nd++; ckPost(nd,jobs.length,true);
  /* regulacja RAM: przy braku wolnej pamięci robotnik jest zwalniany (zostaje min. 1, wtedy pauza); robotnik z rozdętą stertą
     wymieniany na świeży; robotnik, który padł (limit sterty), zastępowany, a jego paczka liczona ponownie (po 3 porażkach – błąd w wynikach) */
  const retry=[], fails=new Map(), strona=ws[0]&&ws[0].__s; const take=()=>retry.length?retry.shift():i<todo.length?todo[i++]:null;
  const swap=(w,nw)=>{ const k=ws.indexOf(w); if(k>=0) ws[k]=nw; else ws.push(nw); return nw; };
  let act=ws.length; /* pętle, które jeszcze biorą paczki – zwalniać można tylko, gdy zostaje ktoś, kto dokończy */
  await Promise.all(ws.slice().map(w0=>new Promise(done0=>{ let w=w0; const done=()=>{ act--; done0(); };
    const next=async()=>{ const s=take(); if(s===null){ done(); return; }
      while(freeMb()<RAM.wolne){ if(act>1&&ws.length>1){ retry.unshift(s); const k=ws.indexOf(w); if(k>=0) ws.splice(k,1); w.terminate(); RAM.zwolnieni++;
          ramLog(`mało wolnego RAM (${Math.round(freeMb())} MB < ${RAM.wolne}) – zwalniam robotnika, zostaje ${ws.length}`,true); done(); return; }
        ramLog(`mało wolnego RAM (${Math.round(freeMb())} MB < ${RAM.wolne}) – pauza`); await sleep(5000); }
      if(strona&&w.__hm>RAM.recykl*RAM.watek*1048576){ try{ const nw=await mkW(strona,w.__wo); w.terminate(); w=swap(w,nw); RAM.wymienieni++; }catch(e){} }
      const my=++id, J=jobs.slice(s,s+chunk);
      const off=()=>{ w.off("message",h); w.off("exit",ex); };
      const h=m=>{ if(m.k==="r"&&m.id===my){ off(); w.__hm=m.hm||0; m.r.forEach((x,k)=>{ if(res[s+k]===undefined) nd++; res[s+k]=x; });
          if(ck) try{ fs.appendFileSync(CK.plik,JSON.stringify({c:ck,s,r:m.r})+"\n"); }catch(e){} ckPost(nd,jobs.length); next(); } };
      const ex=async code=>{ off(); RAM.padli++; const f=(fails.get(s)||0)+1; fails.set(s,f);
        console.error(`robotnik padł (${w.__err||"kod "+code}), paczka ${s} – próba ${f}/3`);
        if(f<3) retry.push(s); else J.forEach((_,k)=>{ if(res[s+k]===undefined){ res[s+k]={e:"robotnik padł 3× (limit RAM?): "+(w.__err||code)}; nd++; } });
        try{ w=swap(w,await mkW(strona,w.__wo)); next(); }catch(e){ const k=ws.indexOf(w); if(k>=0) ws.splice(k,1); done(); } };
      w.on("message",h); w.once("exit",ex); w.postMessage({k:kind,id:my,j:J}); };
    next(); })));
  for(let k=0;k<res.length;k++) if(res[k]===undefined){ res[k]={e:"nie policzono (brak robotników)"}; nd++; }
  ckPost(nd,jobs.length,true); return res; }
const tdOf=w=>new Promise(ok=>{ const h=m=>{ if(m.k==="td"){ w.off("message",h); ok(m.td); } }; w.on("message",h); w.postMessage({k:"td"}); });
const pct=x=>(100*x).toFixed(1);
const ci=(p,n)=>1.96*Math.sqrt(Math.max(p*(1-p),1e-9)/Math.max(1,n));
const score=(r,side)=>r.e?null:r.w===side?1:r.w<0?.5:0;

async function main(){ const [tryb,aj0]=process.argv.slice(2); const aj=aj0&&aj0[0]==="@"?fs.readFileSync(aj0.slice(1),"utf8").replace(/^﻿/,""):aj0; /* @plik: argumenty z pliku (Windows) */ const A=JSON.parse(aj||"{}"); ramInit(A); const zg=tryb==="zgodne"?2:1, nw=["scen","js","log","stan"].includes(tryb)?1:Math.max(1,Math.floor(ramWatki(Math.max(1,A.watki||3)*zg)/zg)), t0=Date.now(); ckInit(A,tryb,aj0&&aj0[0]==="@"?aj0.slice(1):null);
  if(tryb==="scen"){ const [w]=await pool(A.strona,1); const r=await new Promise(ok=>{ w.on("message",m=>m.k==="scen"&&ok(m.r)); w.postMessage({k:"scen",plik:A.plik,tylko:A.tylko,W:A.W||null}); });
    const sk=r.filter(x=>x.skip), z=r.filter(x=>!x.ok); console.log(JSON.stringify({ok:r.length-z.length-sk.length,z:r.length-sk.length,pominiete:sk.map(x=>x.n+" – "+x.powod),zle:z,s:Math.round((Date.now()-t0)/1000)})); process.exit(0); }
  if(tryb==="stan"){ /* R1: stan gry z zapisu ruchów (rec) zgłoszeń/partii: A.pliki = nazwy w SITE/gym-odtworz, A.tury=1 → stany na początku/końcu każdej tury; A.widok 0|1|null; zapis JSONL w A.zapisz */
    const [w]=await pool(A.strona,1); const J=(A.pliki||[]).map(f=>({plik:f,rep:JSON.parse(fs.readFileSync(path.join(SITE,"gym-odtworz",f.endsWith(".json")?f:f+".json"),"utf8")),tury:!!A.tury,widok:A.widok==null?null:A.widok}));
    const r=await new Promise(ok=>{ w.on("message",m=>m.k==="stan"&&ok(m.r)); w.postMessage({k:"stan",j:J}); }); const out=J.map((j,i)=>Object.assign({plik:j.plik},r[i]));
    if(A.zapisz){ fs.mkdirSync(path.dirname(A.zapisz),{recursive:true}); fs.writeFileSync(A.zapisz,out.map(o=>JSON.stringify(o)).join("\n")+"\n"); }
    console.log(JSON.stringify(A.pelne?out:out.map(o=>({plik:o.plik,blad:o.blad,krokow:o.krokow,razem:o.razem,tura:o.stan&&o.stan.tura,md5:CR.createHash("md5").update(JSON.stringify(o.stan||null)).digest("hex").slice(0,12),tury:(o.tury||[]).length}))));
    process.exit(0); }
  if(tryb==="js"){ /* debug: kod JS w kontekście strony (A.kod), wynik JSON */ const [w]=await pool(A.strona,1); const r=await new Promise(ok=>{ w.on("message",m=>m.k==="js"&&ok(m.r)); w.postMessage({k:"js",kod:A.kod}); }); console.log(JSON.stringify(r,null,1)); process.exit(0); }
  if(tryb==="log"){ const [w]=await pool(A.strona,1,A.taliePlik?{allDecks:true,taliePlik:A.taliePlik}:null); const r=await new Promise(ok=>{ w.on("message",m=>m.k==="log"&&ok(m.r)); w.postMessage({k:"log",j:{a:A.A||{},b:A.B||A.A||{},ta:A.ta|0,tb:A.tb|0,seed:A.seed||9001}}); });
    for(const [c,l] of r.L) console.log(c+" "+l); console.log(JSON.stringify(r.over)); process.exit(0); }
  if(A.zapisz) fs.mkdirSync(path.dirname(A.zapisz),{recursive:true}); const tp=A.taliePlik?(fs.existsSync(A.taliePlik)?A.taliePlik:path.join(path.dirname(A.zapisz||"."),A.taliePlik)):null; const wopt=(A.pary||A.wszystkieTalie||tp)?{allDecks:true,taliePlik:tp}:null; const ws=await pool(A.strona,nw,wopt); const TD=await tdOf(ws[0]); const nd=TD.length, n=A.n||400;
  if(tryb==="audyt"){ /* audyt decyzji -> JSONL stanów */ const jobs=[]; for(let g=0;g<n;g++){ const h=Math.imul(77+g,2654435761)>>>0; jobs.push({a:A.A||{},b:A.B||A.A||{},ta:h%nd,tb:(h>>>8)%nd,seed:(A.seed0||5)*1000003+g*7919,K:A.K||12,co:A.co||0.2,...(A.stan?{stan:1}:{})}); }
    const R=await runAll(ws,jobs,1,"au"); const out=fs.createWriteStream(A.zapisz); let err=0, ns=0; const errs=[];
    R.forEach((r,i)=>{ if(r.e){ err++; errs.push(r.e); return; } for(const st of r.S){ ns++; out.write(JSON.stringify(Object.assign({ta:TD[jobs[i].ta].id,tb:TD[jobs[i].tb].id,w:r.w},st))+"\n"); } });
    await new Promise(ok=>out.end(ok)); console.log(JSON.stringify({partii:n-err,stanow:ns,bledy:err,przyklad:errs[0],zapis:A.zapisz,s:Math.round((Date.now()-t0)/1000)})); for(const w of ws) w.terminate(); process.exit(0); }
  if(tryb==="stroj"){ /* P3: strojenie wag jednej talii (para: X z kandydatem vs X z bazą, te same ziarna i rywale) */
    const X=A.talia|0, XID=TD[X].id, base=A.A||{lvl:"lider"}, per=Math.max(1,Math.round(n/(2*(nd-1)))), dead=Date.now()+(A.min||30)*60e3;
    const {r:SPACE,d:DEF}=await new Promise(ok=>{ const h=m=>{ if(m.k==="space"){ ws[0].off("message",h); ok(m); } }; ws[0].on("message",h); ws[0].postMessage({k:"space"}); });
    const keys=Object.keys(SPACE).filter(k=>A.look||!k.startsWith("la"));
    const mkJobs=(s0,pp)=>{ const J=[]; for(let j=0;j<nd;j++){ if(j===X) continue; for(let k=0;k<pp;k++){ const seed=s0+j*104729+k*7919; J.push({ta:X,tb:j,seed,me:0},{ta:j,tb:X,seed,me:1}); } } return J; };
    const play=async(J,Wx)=>{ const spec=Object.assign({},base,{Wt:{[XID]:Wx}}); const jobs=J.map(j=>j.me===0?{a:spec,b:base,ta:j.ta,tb:j.tb,seed:j.seed}:{a:base,b:spec,ta:j.ta,tb:j.tb,seed:j.seed});
      const R=await runAll(ws,jobs); return R.map((r,i)=>r.e?null:score(r,J[i].me)); };
    const diff=(a,b)=>{ let s=0,s2=0,c=0; a.forEach((x,i)=>{ if(x==null||b[i]==null) return; const d=x-b[i]; s+=d; s2+=d*d; c++; }); const m=s/Math.max(1,c); return {d:m,ci:1.96*Math.sqrt(Math.max(1e-9,s2/Math.max(1,c)-m*m)/Math.max(1,c)),n:c}; };
    const avg=a=>{ const v=a.filter(x=>x!=null); return v.reduce((x,y)=>x+y,0)/Math.max(1,v.length); };
    let cur=Object.assign({},A.start||{}); const acc=[]; let rnd=0; const S1=mkJobs(31337,per), b1=await play(S1,{}); let curR=b1; const w0=avg(b1);
    while(Date.now()<dead){ rnd++; const S=mkJobs(5000+rnd*7777,per), bS=await play(S,cur); let best=null;
      const pri=(A.pri||[]).filter(k=>keys.includes(k)), ks=pri.concat(keys.filter(k=>!pri.includes(k)).sort(()=>Math.random()-.5).slice(0,Math.max(0,(A.k||6)-pri.length)));
      for(const k of ks){ const [lo,hi,st]=SPACE[k]; const v0=cur[k]!=null?cur[k]:(DEF[k]!=null?DEF[k]:lo); for(const sg of [-1,1]){ const nv=+Math.min(hi,Math.max(lo,v0+sg*st*(1+Math.floor(Math.random()*2)))).toFixed(3); if(nv===v0) continue;
          const c=Object.assign({},cur,{[k]:nv}), rr=await play(S,c), dd=diff(rr,bS); if(!best||dd.d>best.dd.d) best={k,v0,nv,c,dd}; if(Date.now()>dead) break; } if(Date.now()>dead) break; }
      if(best&&best.dd.d>(A.prog||0.03)){ const S2=mkJobs(900000+rnd*7777,per*2), r0=await play(S2,cur), r1=await play(S2,best.c), cf=diff(r1,r0);
        if(cf.d>0.01){ cur=best.c; acc.push({rnd,k:best.k,z:best.v0,na:best.nv,szuk:+(100*best.dd.d).toFixed(1),potw:+(100*cf.d).toFixed(1)}); } }
      console.error(JSON.stringify({rnd,best:best&&{k:best.k,nv:best.nv,d:+(100*best.dd.d).toFixed(1)},przyjete:acc.length})); }
    const SH=mkJobs(424242,per*3), h0=await play(SH,{}), h1=await play(SH,cur), hd=diff(h1,h0);
    console.log(JSON.stringify({talia:XID,start_wygrane:pct(w0),rund:rnd,przyjete:acc,Wt:cur,zysk_pp_holdout:+(100*hd.d).toFixed(1),ci95:"±"+(100*hd.ci).toFixed(1),partii_holdout:hd.n,s:Math.round((Date.now()-t0)/1000)}));
    for(const w of ws) w.terminate(); process.exit(0); }
  if(tryb==="dane"){ /* projekt nauka P2 + A2.2 val: self-play -> JSONL (1 partia = 1 linia) */ const jobs=[]; const s0=A.seed0||1;
    const idx=x=>{ if(typeof x==="number") return x|0; const k=TD.findIndex(d=>d.id===x); if(k<0) throw new Error("nieznana talia w A.pary: "+x); return k; };
    const PR=Array.isArray(A.pary)&&A.pary.length?A.pary.map(([x,y])=>[idx(x),idx(y)]):null;
    for(let g=0;g<n;g++){ const h=Math.imul(s0+g,2654435761)>>>0; const [ta,tb]=PR?PR[g%PR.length]:[h%nd,(h>>>8)%nd]; jobs.push({a:A.A||{},b:A.B||A.A||{},ta,tb,seed:s0*1000003+g*7919,...(A.stan?{stan:1}:{}),...(A.val?{val:1,exp:A.exp==null?0.15:+A.exp}:{})}); }
    const out=fs.createWriteStream(A.zapisz); let err=0; const R=await runAll(ws,jobs,4,"sp");
    R.forEach((r,i)=>{ if(r.e){ err++; return; } const j=jobs[i]; out.write(JSON.stringify({ta:TD[j.ta].id,tb:TD[j.tb].id,seed:j.seed,w:r.w,why:r.why,T:r.T,first:r.first,R:r.R,...(r.P?{P:r.P}:{})})+"\n"); });
    await new Promise(ok=>out.end(ok)); console.log(JSON.stringify({partii:n-err,bledy:err,zapis:A.zapisz,s:Math.round((Date.now()-t0)/1000)})); for(const w of ws) w.terminate(); process.exit(0); }
  if(tryb==="profil"){ const ti=A.talia|0; const map=await new Promise(ok=>{ const h=m=>{ if(m.k==="map"){ ws[0].off("message",h); ok(m.r); } }; ws[0].on("message",h); ws[0].postMessage({k:"map",j:ti}); });
    const per=Math.max(1,Math.round(n/(2*(nd-1)))); const jobs=[];
    for(let j=0;j<nd;j++){ if(j===ti) continue; for(let k=0;k<per;k++){ const seed=7001+j*104729+k*7919; jobs.push({a:A.A||{},b:A.B||A.A||{},ta:ti,tb:j,seed,me:0,op:j},{a:A.B||A.A||{},b:A.A||{},ta:j,tb:ti,seed,me:1,op:j}); } }
    const R=await runAll(ws,jobs,4,"pr"); const ok=R.map((r,i)=>[r,jobs[i]]).filter(([r])=>r&&!r.e);
    const inc=(o,k,v=1)=>{ o[k]=(o[k]||0)+v; }; const N=ok.length; let win=0, T=0, fa=0, faN=0, tt=0, ta=0, dsum=0; const vs={}, why={}, atk={}, noA={}, att={}, play={}, ab={}, hand={}, ko={}, lost={}, first=[0,0,0,0];
    for(const [r,j] of ok){ const wv=r.w===j.me?1:r.w<0?.5:0; win+=wv; T+=r.T||0; const od=TD[j.op].id; (vs[od]=vs[od]||[0,0]); vs[od][0]+=wv; vs[od][1]++; inc(why,(wv===1?"wygrana: ":"przegrana: ")+r.why); first[r.first?0:2]+=wv; first[r.first?1:3]++;
      const i0=r.turns.findIndex(t=>t.atk); if(i0>=0){ fa+=i0+1; faN++; }
      r.turns.forEach((t,i)=>{ if(i0<0||i<i0) return; tt++; if(t.atk){ ta++; dsum+=t.d; const a=(atk[t.atk]=atk[t.atk]||[0,0]); a[0]++; a[1]+=t.d; } else inc(noA,(t.a||"brak")+" (E:"+t.e+")"); });
      for(const k in r.att) inc(att,k,r.att[k]); for(const k in r.play) inc(play,k,r.play[k]); for(const k in r.ab) inc(ab,k,r.ab[k]); for(const c of r.hand) inc(hand,c); for(const c of r.ko) inc(ko,c); for(const [c,z] of r.lost) inc(lost,c+" ("+z+")"); }
    const top=(o,k=12,div=N)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,k).map(([x,v])=>x+": "+(v/div).toFixed(2));
    const out={talia:map.name,partii:N,bledy:R.length-N,wygrane:pct(win/Math.max(1,N)),ci95:"±"+pct(ci(win/Math.max(1,N),N)),"zaczyna/drugi":[pct(first[0]/Math.max(1,first[1])),pct(first[2]/Math.max(1,first[3]))],sr_tur:+(T/Math.max(1,N)).toFixed(1),
      pierwszy_atak_moja_tura:+(fa/Math.max(1,faN)).toFixed(2),nigdy_nie_atakuje:pct(1-faN/Math.max(1,N))+"%",tury_z_atakiem_od_pierwszego:pct(ta/Math.max(1,tt))+"%",sr_obrazenia:Math.round(dsum/Math.max(1,ta)),
      vs:Object.fromEntries(Object.entries(vs).map(([k,[v,m]])=>[k,pct(v/m)])),wyniki:top(why,6),
      ataki_na_partie:Object.entries(atk).sort((a,b)=>b[1][0]-a[1][0]).slice(0,10).map(([k,[c,d]])=>k+": "+(c/N).toFixed(2)+", śr. "+Math.round(d/c)),
      tura_bez_ataku_aktywny:top(noA,10),energia_do:top(att,10),zagrania_na_partie:top(play,30),zdolnosci_obie_strony:top(ab,10),martwe_w_rece_na_koniec:top(hand,10),bije:top(ko,8),traci:top(lost,8)};
    if(A.mapa) out.mapa=map.karty;
    if(A.zapisz) fs.writeFileSync(A.zapisz,JSON.stringify(Object.assign({},out,{mapa:map.karty}),null,1));
    console.log(JSON.stringify(out,null,1)); for(const w of ws) w.terminate(); process.exit(0); }
  if(tryb==="ab"){ /* pary: to samo ziarno i te same talie, raz A ma talię i, raz B */ const jobs=[]; let k=0;
    for(let g=0;jobs.length<n;g++){ const ta=g%nd, tb=Math.floor(g/nd)%nd, seed=9001+g*7919; jobs.push({a:A.A||{},b:A.B||{},ta,tb,seed,sa:0},{a:A.B||{},b:A.A||{},ta,tb,seed,sa:1}); }
    const R=await runAll(ws,jobs); let s=0,c=0,err=0,ms=0; const per={}; const errs=[];
    R.forEach((r,i)=>{ const j=jobs[i]; if(r.e){ err++; if(errs.length<3) errs.push(r.e); return; } ms+=r.ms; const v=score(r,j.sa===0?0:1); s+=v; c++; const d=TD[j.sa===0?j.ta:j.tb].id; (per[d]=per[d]||[0,0]); per[d][0]+=v; per[d][1]++; });
    const U=[]; let sumU=0, nDiff=0;
    for(let i=0;i+1<jobs.length;i+=2){ const r0=R[i], r1=R[i+1]; if(!r0||!r1||r0.e||r1.e) continue;
      const u=(score(r0,0)+score(r1,1))/2; U.push(u); sumU+=u; if(u!==0.5) nDiff++; }
    const p=s/Math.max(1,c), np=U.length, mu=np?sumU/np:p;
    let sumSq=0; for(const u of U) sumSq+=(u-mu)*(u-mu);
    const vu=np>1?sumSq/(np-1):0, se=Math.sqrt(Math.max(0,vu)/Math.max(1,np)), ciPar=1.96*se, z=se>1e-12?(mu-0.5)/se:0;
    const erfc=x=>{ const ax=Math.abs(x), t=1/(1+0.3275911*ax); return t*(0.254829592+t*(-0.284496736+t*(1.421413741+t*(-1.453152027+t*1.061405429))))*Math.exp(-ax*ax); };
    const pval=se>1e-12?erfc(Math.abs(z)/Math.SQRT2):1;
    console.log(JSON.stringify({A_wygrywa:pct(p)+"%",ci95:"±"+pct(np>=5?ciPar:ci(p,c)),ci95_niespar:"±"+pct(ci(p,c)),zysk_pp:+(100*(mu-0.5)).toFixed(2),p_val:+pval.toFixed(4),pary:np,pary_rozne:nDiff,partii:c,bledy:err,przyklad_bledu:errs[0],ms_partia:Math.round(ms/Math.max(1,c)),s:Math.round((Date.now()-t0)/1000),
      talie_A:Object.fromEntries(Object.entries(per).map(([d,[v,m]])=>[d,pct(v/m)]))}));
  } else if(tryb==="zgodne"){ const ws2=await pool(A.strona2,nw,wopt); const jobs=[]; for(let g=0;g<n;g++) jobs.push({a:A.A||{},b:A.A||{},ta:g%nd,tb:Math.floor(g/nd)%nd,seed:9001+g*7919});
    const [R1,R2]=await Promise.all([runAll(ws,jobs),runAll(ws2,jobs)]); let same=0; const diff=[];
    R1.forEach((r,i)=>{ const q=R2[i]; if(r.w===q.w&&r.T===q.T&&r.why===q.why&&!r.e===!q.e) same++; else if(diff.length<(A.maxDiff||5)) diff.push({i,seed:jobs[i].seed,talie:[TD[jobs[i].ta].id,TD[jobs[i].tb].id],a:r,b:q}); });
    console.log(JSON.stringify({bledy:[R1.filter(r=>r.e).length,R2.filter(r=>r.e).length],identyczne:same+"/"+n,rozne:diff,s:Math.round((Date.now()-t0)/1000)})); for(const w of ws2) w.terminate();
  } else if(tryb==="macierz"){ const per=Math.max(2,Math.round(n/(nd*nd))); const jobs=[];
    for(let i=0;i<nd;i++) for(let j=0;j<nd;j++) for(let k=0;k<per;k++) jobs.push({a:A.A||{},b:A.A||{},ta:i,tb:j,seed:9001+(i*nd+j)*104729+k*7919,i,j});
    const R=await runAll(ws,jobs); const M=TD.map(()=>TD.map(()=>[0,0])); let err=0;
    R.forEach((r,x)=>{ const j=jobs[x]; if(r.e){ err++; return; } M[j.i][j.j][0]+=score(r,0); M[j.i][j.j][1]++; M[j.j][j.i][0]+=1-score(r,0); M[j.j][j.i][1]++; });
    const W=M.map(row=>row.map(([v,m])=>m?v/m:null)); let real=null;
    try{ const meta=JSON.parse(fs.readFileSync(path.join(SITE,"data/meta.json"),"utf8")).matchups; const xs=[],ys=[];
      TD.forEach((a,i)=>TD.forEach((b,j)=>{ if(i===j) return; const c=meta.m[a.id]&&meta.m[a.id][b.id]; if(!c||c[0]+c[1]<30) return; xs.push(W[i][j]); ys.push(c[0]/(c[0]+c[1]+(c[2]||0))); }));
      const mx=xs.reduce((a,b)=>a+b,0)/xs.length, my=ys.reduce((a,b)=>a+b,0)/ys.length; let sxy=0,sx=0,sy=0; xs.forEach((x,k)=>{ sxy+=(x-mx)*(ys[k]-my); sx+=(x-mx)**2; sy+=(ys[k]-my)**2; });
      real={korelacja_z_turniejami:+(sxy/Math.sqrt(sx*sy)).toFixed(3),par:xs.length,sredni_blad_pp:+(100*xs.reduce((a,x,k)=>a+Math.abs(x-ys[k]),0)/xs.length).toFixed(1)}; }catch(e){ real={blad:String(e.message).slice(0,80)}; }
    const rows=TD.map((d,i)=>({talia:d.id,wynik:pct(W[i].reduce((a,x,j)=>j===i||x==null?a:a+x,0)/(nd-1))}));
    const out={t:new Date().toISOString(),strona:path.basename(A.strona),A:A.A||{},partii:jobs.length-err,bledy:err,talie:TD.map(d=>d.id),W,...real};
    if(A.zapisz){ fs.writeFileSync(A.zapisz,JSON.stringify(out)); }
    console.log(JSON.stringify({partii:out.partii,bledy:err,...real,talie:rows,s:Math.round((Date.now()-t0)/1000),zapis:A.zapisz||null}));
  } else { console.error("tryb: ab | zgodne | macierz | scen"); process.exit(2); }
  for(const w of ws) w.terminate(); process.exit(0); }

if(WT.isMainThread) process.on("exit",()=>{ if(RAM.zwolnieni||RAM.wymienieni||RAM.padli) console.error(`RAM: zwolnieni ${RAM.zwolnieni}, wymienieni ${RAM.wymienieni}, padli ${RAM.padli}`); });
if(WT.isMainThread) main().catch(e=>{ console.error("BŁĄD:",String(e&&e.stack||e).slice(0,400)); process.exit(1); }); else worker();
