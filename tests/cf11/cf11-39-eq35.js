// cf11-39-eq35.js (kopia cf11-35b-eq.js + spec.actE) – równoważność stary tor ≡ flow dla efektów on_event (Fala 3.5b): ewolucja z ręki, zagranie z ręki na Ławkę, Narzędzie po obrażeniach.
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
  function scenario(spec,mode,human){
    const c0=CARDS.find(x=>x.k===spec.k), c=Object.assign({},c0), kind=spec.kind;   /* kind: evo | bench | tool | neg */
    FLOWX.saved.clear(); FLOWX.test.clear(); FLOWX.used={}; FLOWX.warns={}; FLOWX.saved.set("zzdummy000",{schema:"cardflow/v1.1",ir:"1.1g",approved:true,effects:[]});
    if(mode===1) FLOWX.saved.set(spec.k,{schema:"cardflow/v1.1",ir:"1.1g",approved:true,effects:[spec.eff]});
    if(mode===2){ if(kind==="tool") c.e=""; else { c._S={}; c._sup=""; } }   /* efekt wyłączony: dowód, że efekt realnie zmienia stan */
    const mkSide=td=>{ const s=duelSide(tdDeck(td)); s.W=Object.assign({},BOTW_DEF); return s; };
    const L=[]; const log={push(x){ L.push(strip(x)); }};
    const g=makeGame(mkSide(0),mkSide(1),spec.seed,log); if(g.over) return {skip:"over0"};
    for(const q of g.P) g.setupSide(q); g.finishSetup();
    const v=spec.v, st=STADC(); if(spec.stad&&v%3===0&&st) g.P[1].hand.push(Object.assign({},st));
    for(let i=0;i<14;i++){ g.startTurn(); if(g.over) return {skip:"over1"}; if(g.cur===0&&g.T>=2) break; g.botTurn(); if(g.over) return {skip:"over2"}; g.endTurn(); }
    if(g.cur!==0||g.T<2||g.over) return {skip:"nie moja tura"};
    const p=g.P[0], o=g.P[1]; if(human) g.setActor(0);
    const oc=BB[v%2]; if(oc){ o.act=mk(o,oc,0); o.act.dmg=(v%4===3)?Math.max(0,oc.hp-30):0; }
    o.bench.length=0; const nob=[2,3,0,1,4][v%5]; for(let i=0;i<nob;i++) o.bench.push(mk(o,POOL[(spec.seed*7+i*13+v)%POOL.length],0));
    p.hand=p.hand.filter(Boolean).slice(0,[6,3,5,2,6,4][v%6]);
    p.bench.length=0; const nmb=[1,2,0,3][v%4]; for(let i=0;i<nmb;i++) p.bench.push(mk(p,POOL[(spec.seed*5+i*11+v)%POOL.length],0));
    const addDeck=(cd,n)=>{ for(let j=0;j<n;j++){ const at=(spec.seed*3+j*7+v)%Math.max(1,p.deck.length); p.deck.splice(at,0,Object.assign({},cd)); } };
    let aidx=-1, base=null, atkMon=null;
    if(spec.deckE){ const e=ener(spec.deckE); if(e) addDeck(e,v%4===0?0:3+(v%3)); }
    if(spec.deckSup){ const s=SUP(); if(s&&v%5!==4) addDeck(s,2); }
    if(spec.actE){ const e=ener(spec.actE); if(e){ const nE=[3,2,4,1][v%4]; for(const f2 of [p.act].concat(p.bench)){ if(!f2) continue; for(let j=0;j<nE;j++){ f2.att.push(Object.assign({},e)); f2.e.push(e._etype); } } } }   /* 3.9: Energie na Pokémonach gracza (przenoszenie Rapid Vernier) */
    if(spec.handE){ const e=ener(spec.handE); if(e&&v%6!==5){ p.hand.push(Object.assign({},e)); if(v%2) p.hand.push(Object.assign({},e)); p.hand.push(Object.assign({},e)); } }
    if(kind==="evo"||kind==="gt"){ const bc=CARDS.find(x=>x.c==="P"&&x.n===c0.ev); if(!bc) return {skip:"brak bazy"}; base=mk(p,bc,0); if(v%2===0||!p.bench.length&&false){ p.act=base; } else { p.bench.push(base); if(!p.act) p.act=mk(p,POOL[(spec.seed+v)%POOL.length],0); }
      if(spec.baseDmg&&v%3===1) base.dmg=20;
      if(kind==="gt"){ const gtc=CARDS.find(x=>x.n==="Grand Tree"); addDeck(c0,1); p.deck.splice(0,0,Object.assign({},c0)); p.hand.push(Object.assign({},gtc)); aidx=p.hand.length-1; } else { p.hand.push(c); aidx=p.hand.length-1; } }
    else if(kind==="bench"||kind==="neg"){ if(p.bench.length>=4) p.bench.length=3; if(!p.act) p.act=mk(p,POOL[(spec.seed+v)%POOL.length],0); if(kind==="bench"){ p.hand.push(c); aidx=p.hand.length-1; }
      else { const tgt=Object.assign({},c0); addDeck(tgt,1); p.deck.splice(p.deck.length-1,0,tgt); const nb=CARDS.find(x=>x.n==="Buddy-Buddy Poffin"); p.hand.push(Object.assign({},nb)); aidx=p.hand.length-1; } }
    else if(kind==="tool"){ const AT=CARDS.filter(x=>x.c==="P"&&x.stage==="Basic"&&!x.ex&&!x.mega&&!x.tera&&(x.at||[]).some(a=>/^\\d+$/.test(a.d||"")&&+a.d>=30&&(a.cost||[]).length<=2&&!a.e));
      const ac=AT[(spec.seed*3+v)%AT.length], at=ac.at.find(a=>/^\\d+$/.test(a.d||"")&&+a.d>=30&&(a.cost||[]).length<=2&&!a.e); const f=mk(p,ac,0); const ty=(ac.t||["Colorless"])[0];
      for(const t of at.cost){ const e=ener(t==="Colorless"?(ty==="Colorless"?"Fire":ty):t)||ener("Fire"); f.att.push(e); f.e.push(e._etype); } f.in=0; p.act=f; atkMon=f; p.bench.length=0; for(let i=0;i<(v%3);i++) p.bench.push(mk(p,POOL[(spec.seed*5+i*11+v)%POOL.length],0));
      const dc=BB[(v+1)%2]; o.act=mk(o,dc,0); o.act.tool=c; o.act.dmg=(v%3===2)?Math.max(0,dc.hp-at.d.replace(/\\D/g,"")*1):0; if(v%3===2) o.act.dmg=Math.max(0,dc.hp-(+at.d)); if(v%7===5) o.act.dmg=Math.max(0,dc.hp-(+at.d)-0); atkName=at.n; }
    const st0=g.stadium()&&g.stadium().c.k, snapPre=snap(g);
    const n0=L.length, h0=g.rngN(), flags={pref:spec.k};
    try{
      if(!human){ g.botTurn(); }
      else { const L0=g.legal(); let act=null;
        if(kind==="evo") act=L0.find(x=>x.k==="evolve"&&x.hi===aidx&&x.f===base);
        else if(kind==="gt"){ act=L0.find(x=>x.hi===aidx&&x.k!=="discard"); if(!act) return {skip:"brak stadionu"}; g.act(act.id); resolve(g,"take",flags); const gt=g.legal().find(x=>x.k==="grandTree"); if(!gt) return {skip:"Grand Tree niedostępne"}; act=gt; }
        else if(kind==="bench") act=L0.find(x=>x.k==="bench"&&x.hi===aidx);
        else if(kind==="neg") act=L0.find(x=>x.k==="trainer"&&x.hi===aidx);
        else act=L0.find(x=>x.k==="attack"&&x.label.indexOf(atkName)>=0);
        if(!act) return {skip:"akcja niedostępna"}; g.act(act.id); resolve(g,spec.policy||"take",flags); }
    }catch(e){ return {err:String(e&&e.stack||e).slice(0,300),log:L.slice(n0)}; }
    return {snap:snap(g),pre:snapPre,log:L.slice(n0),used:mode===1?JSON.stringify(FLOWX.used||{}):"",rn:g.rngN()-h0,warn:mode===1&&FLOWX.warns?JSON.stringify(FLOWX.warns):"",st0,pend:flags.pend||0};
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
    let A,B,N; try{ A=go(0); B=go(1); N=opt.noeff?null:go(2); }catch(e){ R.diffs.push("wyjątek "+String(e).slice(0,160)); R.runs++; continue; }
    if(A.skip||B.skip){ if(!!A.skip!==!!B.skip) R.diffs.push("legalność v"+i+": stary "+(A.skip||"gra")+" / flow "+(B.skip||"gra")); R.skip++; continue; }
    R.runs++; if(A.err||B.err){ R.diffs.push("err v"+i+" "+(A.err||"")+" / "+(B.err||"")); continue; }
    if(B.used&&B.used!=="{}") R.used++; else if(B.warn&&!R.warn) R.warn=B.warn.slice(0,160);
    R.pend+=A.pend;
    if(N&&!N.skip&&!N.err&&JSON.stringify(N.snap)!==JSON.stringify(B.snap)) R.efekt++;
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
