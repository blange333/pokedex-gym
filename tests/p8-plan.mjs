// tests/p8-plan.mjs – test zgodności: plan bota „trudny” z drugiej kopii + odtworzenie vs liczenie zwykłe.
// Ładowanie strony jak w ~/.claude/skills/gym-boty/scripts/boty-node.js (loadPage skopiowane).
import {createRequire} from "node:module"; const require=createRequire(import.meta.url);
const fs=require("fs"), vm=require("vm"), path=require("path");
const SITE=process.env.SITE||process.env.HOME+"/docker/karty/dane/site";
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
/* ===== test p8: plan z drugiej kopii + odtworzenie vs liczenie zwykłe (zmniejszony budżet trudnego) ===== */
/* użycie: SITE=~/docker/karty/dane/site node tests/p8-plan.mjs STRONA.html [N=20] [sqNb=60] */
(async()=>{
const file=path.resolve(SITE,process.argv[2]||"gym-p8-b.html"), N=+(process.argv[3]||20) /* partii na tryb */, NB=+(process.argv[4]||60);
const ctx=loadPage(file); await ready(ctx);
ev(ctx,`globalThis.__T=function(seed,ta,tb,nb,mode,bad){
  const bwB=Object.assign({},botLvlW("trudny"),{sqNb:nb,sqR:2}); const bw=Object.assign({},BOTW);
  const R={v:1,seed,opt:{human:0},decks:[gpDeckObj("td"+ta),gpDeckObj("td"+tb)],who:"bot",bw,bwB,lookB:1,lvl:"trudny",calls:[]};
  const L=[]; const log={push(x){ L.push(String(x)); }};
  const G=botPlanBuild(R,log); const recd=[]; // jak gpRecWrap
  for(const n of GP_REC){ const f=G[n]; G[n]=(...a)=>{ const k=G.rngN(); const x=n==="setupSide"?[G.P.indexOf(a[0]),a[1]?a[0].hand.indexOf(a[1]):-1].concat(a[2]?[a[2].map(c=>a[0].hand.indexOf(c))]:[]):a; R.calls.push([n,x,k]); return f(...a); }; }
  const out=[]; if(G.over) return {e:"over0"}; let pn=0, rebuilt=0, used=0, tot=0, bads=0; const t0=Date.now();
  for(const p of G.P) G.setupSide(p); G.finishSetup(); let guard=0;
  while(!G.over&&guard++<400){ G.startTurn(); if(G.over) break; const c=G.cur;
    if(mode==="plan"&&c===1){ const j=Object.assign({},R,{gid:seed,calls:R.calls.slice(),rn:G.rngN()}); let pl;
      if(bad===1&&pn%2===1){ pl=botPlanWork(j).plan; if(pl&&pl.length) pl=pl.map((e,i)=>i===0?Object.assign({},e,{ds:e.ds^1}):e); }
      else if(bad===2&&pn%3===2){ pl=botPlanWork(j).plan; if(pl&&pl.length>1) pl=pl.slice(0,1); }
      else { const r=botPlanWork(j); pl=r.plan; if(r.rebuilt) rebuilt++; }
      pn++; if(pl&&pl.length){ tot+=pl.length; G.planSet(pl); } const s0=G.planSt(); G.botTurn(); const s1=G.planSt(); used+=s1.n-s0.n; bads+=s1.b-s0.b; }
    else G.botTurn();
    if(!G.over) G.endTurn();
    out.push([G.T,c,G.rngN(),JSON.stringify(G.stanGry(null)).length,L.length,L.slice(-3).join("|").length]); }
  const o=G.over||{}; return {w:o.w,T:o.T,why:o.why,out,L:L.join("\\n"),st:JSON.stringify(G.stanGry(null)),rn:G.rngN(),pn,rebuilt,used,tot,bads,ms:Date.now()-t0}; };`);
const nd=+ev(ctx,"TDECKS.length"); let bad=0, turns=0, used=0, tot=0, n=0, fb=0; const t0=Date.now();
const MODES=(process.argv[5]||"0,1,2").split(",").map(Number), G0=+(process.argv[6]||0);
for(const mode2 of MODES){ const cnt=G0+N;
  for(let g=G0;g<cnt;g++){ const seed=9001+g*7919+mode2*31, ta=g%nd, tb=Math.floor(g/nd+g+1)%nd;
    ctx.__a=[seed,ta,tb,NB,mode2]; const A=ev(ctx,"__T(__a[0],__a[1],__a[2],__a[3],'plan',__a[4])"), B=ev(ctx,"__T(__a[0],__a[1],__a[2],__a[3],'norm',0)");
    n++; if(A.e||B.e){ console.log("blad",seed,A.e,B.e); bad++; continue; }
    let d=A.out.length!==B.out.length||A.L!==B.L||A.st!==B.st||A.rn!==B.rn||A.w!==B.w; let at=-1;
    if(!d) for(let i=0;i<A.out.length;i++) if(A.out[i].join()!==B.out[i].join()){ d=true; at=i; break; }
    turns+=A.out.length; used+=A.used; tot+=A.tot; if(mode2) fb+=A.bads;
    if(d){ bad++; console.log("ROZNICA",{mode2,seed,ta,tb,at,A:A.out[at],B:B.out[at],w:[A.w,B.w],rn:[A.rn,B.rn]}); }
    else console.log(`ok mode${mode2} seed=${seed} tury=${A.out.length} rngN=${A.rn} w=${A.w} plan:${A.used}/${A.tot} rundy odtw., zbudowan=${A.rebuilt}, odrzuc=${A.bads}, ms=${A.ms}/${B.ms}`); } }
console.log(JSON.stringify({partie:n,rozne:bad,tury:turns,rundyZPlanu:used,rundyWPlanach:tot,fallbackiZepsutych:fb,s:Math.round((Date.now()-t0)/1000)})); process.exit(bad?1:0);
})().catch(e=>{ console.error(e); process.exit(3); });
