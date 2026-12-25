// flow-eq-39.js (kopia flow-eq-37.js + arrange: top) (kopia flow-eq-36atk.js + arrange: discAb, attNm, optE) – równoważność flow (kształty v2 z adaptera) vs stary parser, na wielu ziarnach i planszach (CardFlow Fala 3.0).
// Nie zmienia flow-eq.js (ten obejmuje tylko karty z cardToFlow). Tu: efekt = AD.fromV2(wpis v2) → FLOWX.saved (approved) → ten sam scenariusz bez flow (stary parser) i z flow.
// Użycie jako moduł: const EQ=require("./flow-eq-v2.js"); await EQ.run(strona, wpisy, {seedy:50, tryb:"czlowiek"|"bot"}) → [{id,card,runs,same,used,diffs[],logDiff,rngDiff}]
// CLI: node flow-eq-v2.js STRONA WPISY.json [id,id,...|all] [seedy] [bot] ; env SITE/ML.
const path=require("path"), fs=require("fs");
const ML=process.env.ML||path.join(__dirname,"..");
const AD=require(path.join(ML,"flow-cf11-adapter.js"));
const {loadPage,ev,ready}=require("./flow-node.js");

const PAGE_JS=`globalThis.__EQ2=(function(){
  const strip=s=>String(s).replace(/<[^>]+>/g,"");
  const F=f=>f&&[f.c.k,f.dmg,(f.att||[]).map(x=>x&&x.k).join(","),(f.e||[]).join(","),JSON.stringify(f.st||null),f.tool&&f.tool.k,f.rest,f.restA,f.shield&&JSON.stringify(f.shield),f.in,f.guard&&JSON.stringify(f.guard),f.weak&&JSON.stringify(f.weak),f.trap&&JSON.stringify(f.trap),f.sand,f.sandN,f.healT,JSON.stringify(f.ls||null),JSON.stringify(f.fxT||null),JSON.stringify(f.deb||null),JSON.stringify(f.lk||null)].join("|");
  let ABM=false; const side=q=>({h:q.hand.map(x=>x&&x.k).join(","),d:q.deck.map(x=>x&&x.k).join(","),dis:q.discard.map(x=>x&&x.k).join(","),pr:q.prizes.length,tk:q.taken,act:F(q.act),b:q.bench.map(F).join(";"),sup:q.sup,att:q.att,ret:q.ret,noItem:q.noItem,ab:ABM?JSON.stringify(q.abT||null):"",us:ABM?[q.act].concat(q.bench).map(f=>f?f.used:"-").join(","):""});
  const snap=g=>({p0:side(g.P[0]),p1:side(g.P[1]),T:g.T,ov:g.over&&g.over.w,rn:g.rngN(),st:g.stadium()&&g.stadium().c.k,cur:g.cur});
  const mk=(p,c,T)=>({c,att:[],e:[],dmg:0,in:T||0,ev:-1,tool:null,rest:-1,owner:p,st:{sp:null,poison:false,burn:false,parT:-1}});
  const ener=t=>CARDS.find(x=>x.basicE&&x._etype===t);
  const POOL=CARDS.filter(c=>c.c==="P"&&c.stage==="Basic"&&c.hp>=60&&(c.at||[]).length&&!c.ex&&!c.mega&&!c.tera);
  const BIG=ex=>{ let b=null; for(const c of CARDS){ if(c.c!=="P"||c.stage!=="Basic"||!!c.ex!==!!ex||c.mega||!(c.at||[]).length) continue; if(!b||(c.hp||0)>(b.hp||0)) b=c; } return b; };
  const BB=[BIG(false),BIG(true)];
  /* warianty planszy (v = 0..9) */
  const VAR=[
    {},
    {ob:3,mb:2},
    {ob:0,mb:0},
    {extraE:2,ob:4,obd:30},
    {oex:1,odmg:30,fdmg:40,hand:2,ob:2},
    {ob:2,obd:999,mb:1},
    {hand:0,mb:1,ob:1},
    {hand:10,tool:1,mb:3,ob:5},
    {ob:1,obd:60,odmg:80,extraE:1,mb:2},
    {ob:4,mb:0,fdmg:20,extraE:3}
  ];
  let fAb=null; function setup(spec,on,mode){ fAb=null;
    const c=CARDS.find(x=>x.k===spec.k); const bd=VAR[spec.v%VAR.length];
    const mkSide=td=>{ const s=duelSide(tdDeck(td)); s.W=Object.assign({},BOTW_DEF); return s; };   /* bez flowOn: przedmeczowe tury botów identyczne w obu przebiegach */
    arm(false,spec);
    const L=[]; const log={push(x){ L.push(strip(x)); }};
    const g=makeGame(mkSide(0),mkSide(1),spec.seed,log);
    if(g.over) return {skip:"over0"}; for(const p of g.P) g.setupSide(p); g.finishSetup();
    for(let i=0;i<14;i++){ g.startTurn(); if(g.over) return {skip:"over1"}; if(g.cur===0&&g.T>=2) break; g.botTurn(); if(g.over) return {skip:"over2"}; g.endTurn(); }
    if(g.cur!==0||g.T<2||g.over) return {skip:"nie moja tura"};
    const p=g.P[0], o=g.P[1]; if(mode!=="bot") g.setActor(0);
    const oc=BB[bd.oex?1:0]; if(oc){ o.act=mk(o,oc,0); o.act.dmg=bd.odmg||0; }
    o.bench.length=0; const nob=bd.ob==null?2:bd.ob; for(let i=0;i<nob;i++){ const b=mk(o,POOL[(spec.seed*7+i*13+spec.v)%POOL.length],0); if(bd.obd&&i===0) b.dmg=Math.min(bd.obd,b.c.hp-10<0?0:(bd.obd===999?b.c.hp-10:bd.obd)); o.bench.push(b); }
    p.hand=p.hand.filter(Boolean).slice(0,bd.hand==null?6:bd.hand);
    let aidx=-1;
    if(spec.kind==="attack"){ const f=mk(p,c,0); const at=(c.at||[]).find(x=>x.n===spec.name); if(!at) return {skip:"brak ataku"};
      const ty=(c.t||["Colorless"])[0]; const extra=bd.extraE||0;
      for(const t of (at.cost||[]).slice().concat(Array(extra).fill("Colorless"))){ const e=ener(t==="Colorless"?(ty==="Colorless"?"Fire":ty):t)||ener("Fire"); f.att.push(e); f.e.push(e._etype); }
      f.dmg=bd.fdmg||0; if(bd.tool){ const tl=CARDS.find(x=>x.sub==="Tool"); if(tl) f.tool=tl; } p.act=f;
      p.bench.length=0; const nmb=bd.mb==null?1:bd.mb; for(let i=0;i<nmb;i++){ const b=mk(p,POOL[(spec.seed*5+i*11+spec.v)%POOL.length],0); if(i===0&&bd.fdmg) b.dmg=10; p.bench.push(b); }
    } else if(spec.kind==="ability"){ ABM=true; const A=spec.arrange||{}; const f=mk(p,c,0); const zone=A.zone==="act"?"act":A.zone==="bench"?"bench":(spec.v%2===0?"act":"bench");   /* 3.4: Pokémon ze zdolnością w grze (Aktywny/Ławka wg arrange.zone albo parzystość wariantu) */
      p.bench.length=0; const nmb=bd.mb==null?1:bd.mb; if(zone==="act"){ p.act=f; } else { p.bench.push(f); } for(let i=0;i<nmb;i++) p.bench.push(mk(p,POOL[(spec.seed*5+i*11+spec.v)%POOL.length],0));
      fAb=f; if(A.discardN){ for(let j=0;j<A.discardN;j++){ const dc=p.deck.pop(); if(dc) p.discard.push(dc); } }
    } else { const cc=Object.assign({},c); p.hand.push(cc); aidx=p.hand.length-1;
      p.bench.length=0; const nmb=bd.mb==null?1:bd.mb; for(let i=0;i<nmb;i++) p.bench.push(mk(p,POOL[(spec.seed*5+i*11+spec.v)%POOL.length],0)); }
    if(spec.arrange){ const A=spec.arrange;   /* Fala 3.1: układ planszy pod dowód (solo = w ręce tylko ta karta; dk = karty, które MUSZĄ być w talii gracza, wstawione bez losowania) */
      if(A.solo&&spec.kind!=="attack"){ p.hand.length=0; p.hand.push(Object.assign({},c)); aidx=0; }
      if(A.dk){ for(let j=0;j<A.dk.length;j++){ const kk=A.dk[(j+spec.v)%A.dk.length], cc2=CARDS.find(x=>x.k===kk); if(!cc2) continue; const at=((spec.seed*3+j*7+spec.v)%Math.max(1,p.deck.length)); p.deck.splice(at,0,Object.assign({},cc2)); } }
      if(A.discAb){ const cs=CARDS.filter(x=>x.c==="P"&&(x.ab||[]).some(b=>b.n===A.discAb.ab)); const cnt=A.discAb.counts[spec.v%A.discAb.counts.length]; for(let j=0;j<cnt&&cs.length;j++) p.discard.push(Object.assign({},cs[(j+spec.v)%cs.length])); }   /* 3.6atk: Pokémony ze zdolnością w kupce (liczby wokół progu) */
      if(A.attNm){ const ce=CARDS.find(x=>x.n===A.attNm.n); if(ce&&A.attNm.mod[spec.v%A.attNm.mod.length]){ const ff=aidx<0?p.act:null; if(ff){ ff.att.push(Object.assign({},ce)); } } }   /* 3.6atk: nazwana karta Energii dołączona do Aktywnego (wg wzoru mod) */
      if(A.optE){ const ff=p.act; if(ff){ const nE=A.optE.n[spec.v%A.optE.n.length]; ff.att.length=0; ff.e.length=0; for(let j=0;j<nE;j++){ const e=ener(A.optE.t); ff.att.push(e); ff.e.push(e._etype); } } }   /* 3.6atk: liczba Energii typu t na Aktywnym */
      if(A.actDE){ const ff=p.act; if(ff){ const nE=A.actDE.e[spec.v%A.actDE.e.length], dm=A.actDE.dmg[spec.v%A.actDE.dmg.length]; ff.att.length=0; ff.e.length=0; for(let j=0;j<nE;j++){ const e=ener(["Fire","Water","Psychic"][j%3]); ff.att.push(Object.assign({},e)); ff.e.push(e._etype); } ff.dmg=Math.min(dm,Math.max(0,(ff.c.hp||100)-10)); } }   /* 3.7: Aktywny gracza: liczba Energii i obrażenia wg wariantu */
      if(A.tools){ const T=A.tools, tl=CARDS.filter(x=>x.sub==="Tool"), se=CARDS.find(x=>x.c==="E"&&!x.basicE), pk=(arr)=>arr&&arr[spec.v%arr.length];   /* 3.7: Narzędzia (gracz/rywal) i Energia specjalna rywala wg wzorców wariantu */
        if(pk(T.mine)&&p.act&&!p.act.tool) p.act.tool=tl[(spec.v+1)%tl.length]; if(pk(T.mineB)&&p.bench[0]&&!p.bench[0].tool) p.bench[0].tool=tl[(spec.v+2)%tl.length];
        if(pk(T.opp)&&o.act) o.act.tool=tl[(spec.v+3)%tl.length]; if(pk(T.oppB)&&o.bench[0]) o.bench[0].tool=tl[(spec.v+4)%tl.length];
        if(se&&pk(T.se)&&o.act){ o.act.att.push(Object.assign({},se)); o.act.e.push(...(se.prov||[])); } if(se&&pk(T.seB)&&o.bench[0]){ o.bench[0].att.push(Object.assign({},se)); } }
      if(A.oppE){ const nE=A.oppE[spec.v%A.oppE.length]; for(let j=0;j<nE;j++){ const e=ener(["Water","Fire","Psychic"][(j+spec.v)%3]); if(e&&o.act){ o.act.att.push(Object.assign({},e)); o.act.e.push(e._etype); } } }   /* 3.6atk: Energie na Aktywnym rywala (liczba wg wariantu) */
      if(A.top){ for(const q of A.top){ const n=q.n[spec.v%q.n.length]; for(let j=0;j<n;j++){ const cc=q.sel==="sup"?CARDS.find(x=>x.c==="T"&&x.sub==="Supporter"):ener(q.sel.slice(2)); if(cc) p.deck.push(Object.assign({},cc)); } } }   /* 3.9: karty na wierzchu talii (E:Typ = Energia podstawowa, sup = Supporter) */
      if(A.benchE){ for(const f2 of p.bench){ if(f2===fAb) continue; const t0=(f2.c.t||[])[0], e=t0&&ener(t0), nE=A.benchE.n[spec.v%A.benchE.n.length]; if(!e) continue; for(let j=0;j<nE;j++){ f2.att.push(Object.assign({},e)); f2.e.push(e._etype); } } }   /* 3.9: Energie na Pokémonach z Ławki (bot ma czym atakować) */
      if(A.noEnergyHand) p.hand=p.hand.filter(x=>x&&x.c!=="E");
      if(A.oppHand!=null){ while(o.hand.filter(Boolean).length<A.oppHand&&o.deck.length) o.hand.push(o.deck.pop()); }   /* 3.5a: ręka rywala co najmniej N kart (Hand Trimmer / Xerosic u bota) */
      if(A.bench&&spec.v%2===0){ const cb=CARDS.find(x=>x.c==="P"&&x.n===A.bench); if(cb) p.bench.push(mk(p,cb,0)); }   /* 3.2: nazwany Pokémon na Ławce (parzyste warianty) */
      if(A.lock){ const fm=CARDS.find(x=>x.c==="P"&&x.n==="Flutter Mane"); if(fm) o.act=mk(o,fm,0); }   /* 3.4: Flutter Mane Aktywny rywala = abLock Aktywnego (zdolność niedostępna) */
      if(A.handE){ for(let j=0;j<A.handE.length;j++){ const e=ener(A.handE[j]); if(e&&spec.v%6!==5) p.hand.push(Object.assign({},e)); } }   /* 3.4: Energie podstawowe wskazanych typów na ręce (v%6==5: brak) */
      if(A.disE){ const ty=A.disE.types||["Fire","Water","Psychic","Colorless"]; for(let j=0;j<(A.disE.n||3);j++){ const e=ener(ty[(j+spec.v)%ty.length]==="Colorless"?"Fire":ty[(j+spec.v)%ty.length]); if(e&&(spec.v%5!==4)) p.discard.push(Object.assign({},e)); } }   /* 3.2b: Energie podstawowe w kupce (v%5==4: brak) */
      if(A.pk){ for(const q of A.pk){ if(q.mod&&spec.v%q.mod!==(q.eq||0)) continue; const cb=CARDS.find(x=>x.c==="P"&&(q.n?x.n===q.n:(!q.stage||x.stage===q.stage)&&(!q.type||(x.t||[]).includes(q.type))&&(!q.tera||x.tera)&&(!q.pref||x.n.startsWith(q.pref)))); if(cb){ const g2=mk(p,cb,0); if(q.dmg) g2.dmg=Math.min(q.dmg[spec.v%q.dmg.length],Math.max(0,(cb.hp||100)-10)); if(q.en){ const nE=q.en[spec.v%q.en.length]; for(let j=0;j<nE;j++){ const e=ener(['Fire','Water','Psychic'][j%3]); g2.att.push(Object.assign({},e)); g2.e.push(e._etype); } } if(q.zone==="act") p.act=g2; else p.bench.push(g2); } } }   /* 3.2b: Pokémony na planszy gracza (mod/eq = warianty) */
      if(A.oppPrizes){ const n=A.oppPrizes[spec.v%A.oppPrizes.length]; while(o.prizes.length>n) o.prizes.pop(); }   /* 3.2b: liczba Nagród rywala */
      if(A.prizeDelta){ const k=spec.v%4===3?-A.prizeDelta:(spec.v%4===2?0:A.prizeDelta); while(k>0&&o.prizes.length>0&&p.prizes.length-o.prizes.length<k) o.prizes.pop(); while(k<0&&p.prizes.length>0&&o.prizes.length-p.prizes.length<-k) p.prizes.pop(); }   /* 3.2b: różnica Nagród (v%4: 0,1 = jestem do tyłu, 2 = remis, 3 = prowadzę) */
      if(A.ko){ const m=spec.v%3; if(m===0){ p.koT=g.T-1; p.koNT=g.T-1; p.koN=A.ko.yes.slice(); } else if(m===1){ p.koT=g.T-1; p.koNT=g.T-1; p.koN=A.ko.no.slice(); } } }   /* Fala 3.2: KO w ostatniej turze rywala (0: pasujące nazwy, 1: inne, 2: brak) */
    return {g,p,o,L,aidx,c,fAb};
  }
  function arm(on,spec){ FLOWX.saved.clear(); FLOWX.test.clear(); FLOWX.used={}; FLOWX.warns={}; FLOWX.saved.set("zzdummy000",{schema:"cardflow/v1.1",ir:"1.1g",approved:true,effects:[]}); /* oba przebiegi z uzbrojonym FLOWX.saved (RUL.armed) – inaczej różnica niezależna od efektu */ if(on){ FLOWX.saved.set(spec.k,{schema:"cardflow/v1.1",ir:"1.1g",approved:true,effects:[spec.eff]}); } }
  /* 3.4: wybór deterministyczny niezależny od kolejności opcji (stary tor i flow różnią się tylko kolejnością listy: talia vs alfabet) – bierze max opcji o największym kluczu karty */
  function detPick(g){ const pd=g.pend; const key=o=>String((o.c||(o.f&&o.f.c)||{}).k||""); const idx=pd.options.map((o,i)=>i).sort((a,b)=>key(pd.options[b]).localeCompare(key(pd.options[a]))||a-b);
    const n=Math.max(pd.min,Math.min(pd.max,idx.length)); g.choose(idx.slice(0,n)); }
  function scenario(spec,on,mode){
    const S=setup(spec,on,mode); if(S.skip) return S; const {g,p,o,L,aidx}=S;
    if(spec.noab&&S.fAb) S.fAb.c=Object.assign({},S.fAb.c,{_S:{}});   /* 3.9: wariant bez zdolności (dowód, że zdolność zmienia stan) */
    arm(on,spec);
    const D0=new Set(g.P[0].discard.filter(Boolean)); /* 3.5a: karty z kupki przed akcją (tożsamość obiektów) */ const n0=L.length, h0=g.rngN(), dk0=p.deck.length; const KY=()=>{ const q=g.P[0]; return JSON.stringify([q.hand.length,q.deck.length,q.discard.length,[q.act].concat(q.bench).map(f=>f?(f.att||[]).length+"/"+f.dmg:"-")]); }; const pre0=KY();
    try{
      if(mode==="bot"){ g.botTurn(); }
      else { const L0=g.legal(); let act=null;
        if(spec.kind==="attack") act=L0.find(x=>x.k==="attack"&&x.label.startsWith("Atak "+spec.name+" "));
        else if(spec.kind==="ability") act=L0.find(x=>x.k==="ability"&&x.f===S.fAb);
        else act=L0.find(x=>x.k==="trainer"&&x.hi===aidx);
        if(!act) return {skip:"akcja niedostępna"};
        g.act(act.id); for(let i=0;g.pend;i++){ if(i>40) throw new Error("PEND nie schodzi"); if(spec.kind==="ability"||(spec.arrange&&spec.arrange.detPick)) detPick(g); else g.autoChoose(); } }
    }catch(e){ return {err:String(e&&e.stack||e).slice(0,200),log:L.slice(n0)}; }
    let again="",next="";
    if(spec.kind==="ability"&&S.fAb){ const has=()=>{ try{ return g.legal().some(x=>x.k==="ability"&&x.f===S.fAb); }catch(e){ return "err"; } }; again=has()?"1":"0";   /* drugie użycie w tej samej turze */
      if(spec.next){ try{ g.endTurn(); for(let i=0;i<3&&!g.over;i++){ g.startTurn(); if(g.cur===0&&g.T>=2) break; g.botTurn(); if(g.over) break; g.endTurn(); } if(!g.over&&g.cur===0){ if(mode!=="bot") g.setActor(0); next=has()?"1":"0"; } else next="x"; }catch(e){ next="e:"+String(e).slice(0,40); } } }
    const used=JSON.stringify(FLOWX.used||{}); const W=FLOWX.warns?JSON.stringify(FLOWX.warns):"";
    const q0=g.P[0], mv=q0.hand.some(x=>D0.has(x))||q0.deck.some(x=>D0.has(x))?1:0; return {mv,snap:snap(g),log:L.slice(n0),used:on?used:"",rn:g.rngN()-h0,warn:on?W:"",dd:dk0-g.P[0].deck.length,again,next,ch:KY()!==pre0};
  }
  return {scenario};
})()`;

async function run(page, entries, opt){
  opt=opt||{}; const seedy=opt.seedy||50, mode=opt.tryb||"czlowiek";
  const P=loadPage(page); await ready(P); ev(P,PAGE_JS);
  const res=[]; const cards=JSON.parse(fs.readFileSync(path.join(process.env.SITE||path.resolve(__dirname,"..",".."),"data","cards.json"),"utf8")).cards; const byK=new Map(cards.map(c=>[c.k,c]));
  for(const en of entries){
    const card=byK.get(en.key); const v2=JSON.parse(JSON.stringify(en.v2)); const r=AD.fromV2(v2,card||null,{name:en.name,sentences:v2.sentences});
    const eff=r.effect||(r.flow&&r.flow.effects&&r.flow.effects[0]); const R={id:en.id,card:en.card,kind:en.kind,exec:!!(r.exec&&r.exec.ok),runs:0,same:0,used:0,skip:0,diffs:[],logDiff:0,rngDiff:0,warn:"",found:0};
    if(!eff||!R.exec){ R.noeff=true; res.push(R); continue; }
    eff.kind=en.kind; eff.name=en.name;
    P.__eff=JSON.stringify(eff);
    for(let i=0;i<seedy;i++){ if(opt.idx&&!opt.idx.includes(i)) continue;
      const spec={k:en.key,kind:en.kind,name:en.name,seed:3+i*7,v:i,arrange:en.arrange||null,next:!!opt.next}; P.__spec=JSON.stringify(spec);
      const go=on=>JSON.parse(ev(P,"JSON.stringify(__EQ2.scenario(Object.assign(JSON.parse(__spec),{eff:JSON.parse(__eff)}),"+(on?1:0)+","+JSON.stringify(mode)+"))"));
      let a,b; try{ a=go(false); b=go(!opt.stare); }catch(e){ R.diffs.push("wyjątek "+String(e).slice(0,100)); R.runs++; continue; }
      if(process.env.DUMP){ console.log('OLD',JSON.stringify(a.log).slice(0,1500),JSON.stringify(a.snap).slice(0,1800)); console.log('NEW',JSON.stringify(b.log).slice(0,1500),JSON.stringify(b.snap).slice(0,1800)); }
      if(a.skip||b.skip){ if((opt.legal||process.env.LEGAL)&&!!a.skip!==!!b.skip) R.diffs.push("legalność v"+(i%10)+": stary "+(a.skip||"gra")+" / flow "+(b.skip||"gra")); R.skip++; continue; }   /* 3.2: LEGAL=1 – różnica dostępności akcji = różnica */
      R.runs++; if(a.dd>0) R.found++; if(b.mv) R.mv=(R.mv||0)+1; if(a.mv) R.mvOld=(R.mvOld||0)+1; if(b.ch) R.efekt=(R.efekt||0)+1;   /* efekt = stan gracza zmienił się po użyciu zdolności (flow) */
      if(a.err||b.err){ R.diffs.push("err v"+(i%10)+" "+(a.err||"")+" / "+(b.err||"")); continue; }
      if(b.used&&b.used!=="{}") R.used++; else if(b.warn&&!R.warn) R.warn=b.warn.slice(0,160);
      if(en.kind==="ability"){ R.again=R.again||{}; R.again[a.again+"/"+b.again]=(R.again[a.again+"/"+b.again]||0)+1; if(a.again!==b.again&&R.diffs.length<4) R.diffs.push("drugie użycie v"+(i%10)+": stary "+a.again+" / flow "+b.again); if(opt.next){ R.nx=R.nx||{}; R.nx[a.next+"/"+b.next]=(R.nx[a.next+"/"+b.next]||0)+1; if(a.next!==b.next&&R.diffs.length<4) R.diffs.push("następna tura v"+(i%10)+": stary "+a.next+" / flow "+b.next); } }
      if(opt.noab&&mode==="bot"){ let c0=null; try{ c0=JSON.parse(ev(P,"JSON.stringify(__EQ2.scenario(Object.assign(JSON.parse(__spec),{noab:1,eff:JSON.parse(__eff)}),0,'bot'))")); }catch(e){} if(c0&&!c0.skip&&JSON.stringify(c0.snap)!==JSON.stringify(a.snap)) R.abEf=(R.abEf||0)+1; }   /* 3.9: zdolność (stary tor) zmieniła wynik tury bota vs zdolność niedostępna */
      const sa=JSON.stringify(a.snap), sb=JSON.stringify(b.snap);
      if(sa===sb) R.same++; else { const d=[]; for(const s of ["p0","p1"]) for(const k of Object.keys(a.snap[s])) if(a.snap[s][k]!==b.snap[s][k]) d.push(s+"."+k+": "+String(a.snap[s][k]).slice(0,70)+" => "+String(b.snap[s][k]).slice(0,70)); if(a.snap.rn!==b.snap.rn) d.push("rng "+a.snap.rn+" => "+b.snap.rn); if(R.diffs.length<4) R.diffs.push("seed "+spec.seed+" v"+(i%10)+": "+d.slice(0,4).join(" | ")); R.diffsN=(R.diffsN||0)+1; }
      if(opt.fxRe&&(b.log.some(l=>opt.fxRe.test(l))||(opt.snapRe&&opt.snapRe.test(sb)))) R.fx=(R.fx||0)+1; if(opt.fxRe&&(a.log.some(l=>opt.fxRe.test(l))||(opt.snapRe&&opt.snapRe.test(sa)))) R.fxOld=(R.fxOld||0)+1;   /* 3.5a: dowód, że efekt zadziałał (log lub stan) – osobno stary tor i flow */
      if(a.snap.rn!==b.snap.rn) R.rngDiff++;
      const nl=x=>x.filter(l=>!/Rzut monetą|CardFlow|Wciągasz|Wyciągasz/.test(l)).slice().sort().join("\n"); if(nl(a.log)!==nl(b.log)){ R.logDiff++; if(!R.logEx) { const la=nl(a.log).split("\n"), lb=nl(b.log).split("\n"); R.logEx="STARY-ONLY: "+la.filter(x=>!lb.includes(x)).join(" / ").slice(0,300)+" ## FLOW-ONLY: "+lb.filter(x=>!la.includes(x)).join(" / ").slice(0,300)+(la.length!==lb.length?" (len "+la.length+"/"+lb.length+")":" (kolejność)"); } }
    }
    res.push(R);
  }
  return res;
}
module.exports={run};
if(require.main===module){ (async()=>{
  const [,,page,wf,sel,sd,md]=process.argv; let E=JSON.parse(fs.readFileSync(wf,"utf8")); if(sel&&sel!=="all"){ const s=new Set(sel.split(",")); E=E.filter(x=>s.has(x.id)); }
  const R=await run(page,E,{seedy:+sd||50,tryb:md||"czlowiek",idx:process.env.IDX?process.env.IDX.split(',').map(Number):null,stare:!!process.env.STARE});
  for(const r of R) console.log(JSON.stringify(r).slice(0,900));
})().catch(e=>{ console.error(String(e&&e.stack||e).slice(0,800)); process.exit(1); }); }
