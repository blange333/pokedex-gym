// cf11-39-eqst.js (kopia cf11-39-eq35.js; scenariusz Stadionu) – równoważność stary tor ≡ flow dla efektów on_event (Fala 3.5b): ewolucja z ręki, zagranie z ręki na Ławkę, Narzędzie po obrażeniach.
// Użycie: const EQ=require("./cf11-35b-eq.js"); await EQ.run(strona, wpis, {seedy, tryb:"czlowiek"|"bot", policy:"take"|"refuse", neg:null|"poffin"|...}) → {runs,same,used,efekt,diffs[],rngDiff,logDiff,...}
const path=require("path"), fs=require("fs");
const ML=process.env.ML||path.join(__dirname,"..");
const AD=require(path.join(ML,"flow-cf11-adapter.js"));
const {loadPage,ev,ready}=require("./flow-node.js");
const src=fs.readFileSync(path.join(__dirname,"flow-eq-v2.js"),"utf8");
const a=src.indexOf("const strip=s=>"), b=src.indexOf("/* warianty planszy");
const COMMON=src.slice(a,b);   // strip, F, side, snap, mk, ener, POOL, BIG, BB (wspólne z flow-eq-v2)
const PAGE_JS=`globalThis.__EQ35=(function(){
${COMMON}
  const SUP=()=>CARDS.find(x=>x.c==="T"&&x.sub==="Supporter");
  const STADC=()=>CARDS.find(x=>x.n==="Artazon")||CARDS.find(x=>x.c==="T"&&x.sub==="Stadium"&&!/Gym|Tower|Mountain|Pyroduct|Underdepths|Vitality|Watchtower/.test(x.n));
  function resolve(g,pol,flags){ for(let i=0;g.pend;i++){ if(i>60) throw new Error("PEND nie schodzi"); const pd=g.pend; flags.pend=(flags.pend||0)+1;
      const yn=pd.options.length===2&&pd.options.every(o=>o.y===0||o.y===1);
      if(yn){ g.choose([pd.options.findIndex(o=>o.y===(pol==="take"?1:0))]); continue; }
      const key=o=>String((o.c||(o.f&&o.f.c)||{}).k||""); const idx=pd.options.map((o,i)=>i).sort((x,y)=>key(pd.options[y]).localeCompare(key(pd.options[x]))||x-y);
      const pr=pd.options.findIndex(o=>o.c&&o.c.k===flags.pref); if(pr>=0&&pol!=="refuse"){ g.choose([pr]); continue; } const n=pol==="refuse"?pd.min:Math.max(pd.min,Math.min(pd.max,idx.length)); g.choose(idx.slice(0,n)); } }
  const MARNIE=()=>CARDS.filter(x=>x.c==="P"&&/^Marnie's /.test(x.n));
  const WAT=v=>CARDS.filter(x=>x.c==="P"&&x.stage==="Basic"&&(x.t||[]).includes("Water")&&x.hp>=60&&(x.at||[]).length&&!x.ex&&!x.mega&&!x.tera)[v%7];
  function scenario(spec,mode,human){   /* 3.9: Stadion (raz na turę każdego gracza): gracz sam zagrywa Stadion, potem używa akcji Stadionu (człowiek) albo bot (botTurn → stad20) */
    const c0=CARDS.find(x=>x.k===spec.k), v=spec.v;
    FLOWX.saved.clear(); FLOWX.test.clear(); FLOWX.used={}; FLOWX.warns={}; FLOWX.saved.set("zzdummy000",{schema:"cardflow/v1.1",ir:"1.1g",approved:true,effects:[]});
    if(mode===1) FLOWX.saved.set(spec.k,{schema:"cardflow/v1.1",ir:"1.1g",approved:true,effects:[spec.eff]});
    const mkSide=td=>{ const s=duelSide(tdDeck(td)); s.W=Object.assign({},BOTW_DEF); return s; };
    const L=[]; const log={push(x){ L.push(strip(x)); }};
    const g=makeGame(mkSide(0),mkSide(1),spec.seed,log); if(g.over) return {skip:"over0"};
    for(const q of g.P) g.setupSide(q); g.finishSetup();
    for(let i=0;i<14;i++){ g.startTurn(); if(g.over) return {skip:"over1"}; if(g.cur===0&&g.T>=2) break; g.botTurn(); if(g.over) return {skip:"over2"}; g.endTurn(); }
    if(g.cur!==0||g.T<2||g.over) return {skip:"nie moja tura"};
    const p=g.P[0], o=g.P[1]; g.setActor(0);
    const oc=BB[v%2]; if(oc){ o.act=mk(o,oc,0); o.act.dmg=0; }
    o.bench.length=0; for(let i=0;i<[2,3,1][v%3];i++) o.bench.push(mk(o,POOL[(spec.seed*7+i*13+v)%POOL.length],0));
    p.hand=p.hand.filter(Boolean).slice(0,[6,3,5,2,6,4][v%6]);
    p.bench.length=0; for(let i=0;i<[1,2,0,3][v%4];i++) p.bench.push(mk(p,POOL[(spec.seed*5+i*11+v)%POOL.length],0));
    if(!p.act) p.act=mk(p,POOL[(spec.seed+v)%POOL.length],0);
    if(spec.kind==="spk"){ const M=MARNIE(); if(v%5!==4) for(let j=0;j<2;j++){ const at=(spec.seed*3+j*7+v)%Math.max(1,p.deck.length); p.deck.splice(at,0,Object.assign({},M[(v+j)%M.length])); } }
    if(spec.kind==="surf"){ if(v%5!==4){ p.act=mk(p,WAT(v),0); p.act.dmg=[0,30][v%2]; p.bench.push(mk(p,WAT(v+1),0)); if(v%3===0) p.bench.push(mk(p,WAT(v+2),0)); for(const f2 of [p.act].concat(p.bench)){ const e=ener("Water"); for(let j=0;j<[1,2,3][v%3];j++){ f2.att.push(Object.assign({},e)); f2.e.push(e._etype); } } } }
    p.hand.push(Object.assign({},c0)); const aidx=p.hand.length-1;
    let pend=0;
    try{
      let L0=g.legal(); let act=L0.find(x=>x.hi===aidx&&x.k!=="discard"); if(!act) return {skip:"brak zagrania Stadionu"}; g.act(act.id); resolve(g,"take",{});
      if(!g.stadium()||g.stadium().c.k!==spec.k) return {skip:"Stadion nie wszedł"};
    }catch(e){ return {err:String(e&&e.stack||e).slice(0,300),log:L.slice()}; }
    const snapPre=snap(g); const n0=L.length, h0=g.rngN(), flags={pref:null};
    try{
      if(!human){ g.setActor(-1); g.botTurn(); }
      else { const L1=g.legal(); let act=null; const ks=spec.kind==="prism"?(v%2===0?["prism"]:["prismS"]):[spec.kind==="spk"?"spikemuth":"surfbeach"];
        act=L1.find(x=>ks.includes(x.k)); if(!act) return {skip:"akcja Stadionu niedostępna"}; g.act(act.id); resolve(g,"take",flags); }
    }catch(e){ return {err:String(e&&e.stack||e).slice(0,300),log:L.slice(n0)}; }
    return {snap:snap(g),pre:snapPre,log:L.slice(n0),used:mode===1?JSON.stringify(FLOWX.used||{}):"",rn:g.rngN()-h0,warn:mode===1&&FLOWX.warns?JSON.stringify(FLOWX.warns):"",pend:flags.pend||0};
  }
  let atkName="";
  return {scenario};
})()`;
async function run(page, en, opt){
  opt=opt||{}; const seedy=opt.seedy||50, human=opt.tryb!=="bot";
  const P=loadPage(page); await ready(P); ev(P,PAGE_JS);
  const cards=JSON.parse(fs.readFileSync(path.join(process.env.SITE||path.resolve(__dirname,"..",".."),"data","cards.json"),"utf8")).cards; const byK=new Map(cards.map(c=>[c.k,c]));
  const card=byK.get(en.key); const v2=JSON.parse(JSON.stringify(en.v2)); const r=AD.fromV2(v2,card||null,{name:en.name,sentences:v2.sentences});
  const eff=r.effect; const R={id:en.id,card:en.card,exec:!!(r.exec&&r.exec.ok),runs:0,same:0,used:0,skip:0,diffs:[],logDiff:0,rngDiff:0,efekt:0,pend:0,warn:""};
  if(!eff||!R.exec){ R.noeff=true; return R; }
  eff.kind=en.kind; eff.name=en.name; P.__eff=JSON.stringify(eff);
  for(let i=0;i<seedy;i++){
    if(opt.minRuns&&R.runs>=opt.minRuns) break;
    const spec=Object.assign({k:en.key,kind:opt.kind,seed:3+i*7,v:i,policy:opt.policy||"take"},opt.spec||{}); P.__spec=JSON.stringify(spec);
    const go=m=>JSON.parse(ev(P,"JSON.stringify(__EQ35.scenario(Object.assign(JSON.parse(__spec),{eff:JSON.parse(__eff)}),"+m+","+(human?"true":"false")+"))"));
    let A,B,N; try{ A=go(0); B=go(1); N=null; }catch(e){ R.diffs.push("wyjątek "+String(e).slice(0,160)); R.runs++; continue; }
    if(A.skip||B.skip){ if(!!A.skip!==!!B.skip) R.diffs.push("legalność v"+i+": stary "+(A.skip||"gra")+" / flow "+(B.skip||"gra")); R.skip++; continue; }
    R.runs++; if(A.err||B.err){ R.diffs.push("err v"+i+" "+(A.err||"")+" / "+(B.err||"")); continue; }
    if(B.used&&B.used!=="{}") R.used++; else if(B.warn&&!R.warn) R.warn=B.warn.slice(0,160);
    R.pend+=A.pend;
    if(opt.fxRe&&B.log.some(l=>opt.fxRe.test(l))) R.efekt++; if(opt.fxRe&&A.log.some(l=>opt.fxRe.test(l))) R.efektOld=(R.efektOld||0)+1;
    if(String(B.snap.p0.b).indexOf(en.key)>=0||String(B.snap.p0.act).indexOf(en.key)===0) R.entered=(R.entered||0)+1;
    const sa=JSON.stringify(A.snap), sb=JSON.stringify(B.snap);
    if(sa===sb) R.same++; else { const d=[]; for(const s of ["p0","p1"]) for(const k of Object.keys(A.snap[s])) if(A.snap[s][k]!==B.snap[s][k]) d.push(s+"."+k+": "+String(A.snap[s][k]).slice(0,60)+" => "+String(B.snap[s][k]).slice(0,60)); if(A.snap.rn!==B.snap.rn) d.push("rng "+A.snap.rn+" => "+B.snap.rn); if(R.diffs.length<4) R.diffs.push("seed "+spec.seed+" v"+i+": "+d.slice(0,4).join(" | ")); }
    if(A.rn!==B.rn) R.rngDiff++;
    if(A.log.join("\n")!==B.log.join("\n")){ R.logDiff++; if(!R.logEx) R.logEx=A.log.join("|").slice(0,260)+" ## "+B.log.join("|").slice(0,260); }
  }
  return R;
}
module.exports={run};
if(require.main===module){ (async()=>{ const [,,page,id,tryb,kind,sd,pol]=process.argv; const E=JSON.parse(fs.readFileSync(path.join(__dirname,"cf11-39-wpisy.json"),"utf8")).find(x=>x.id===id);
  const SP={ b1_27:{},b1_28:{},S47:{},S154:{},S125:{deckE:"Darkness"},S01:{deckSup:1},S13:{stad:1},S171:{handE:"Fighting"},S182:{deckE:"Fighting"},S164:{},S163:{} }[id]||{};
  console.log(JSON.stringify(await run(page,E,{seedy:+sd||50,tryb:tryb||"czlowiek",kind,policy:pol,spec:SP})).slice(0,1500)); })().catch(e=>{ console.error(String(e&&e.stack||e).slice(0,800)); process.exit(2); }); }
