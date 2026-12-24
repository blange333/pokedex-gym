/* cf11-35c-page.js – wstrzykiwane do strony (node, vm): scenariusze reguł s35 (HP, obrażenia, koszt): stary tor ≡ flow; kontrola (reguła-nic + zamaskowany stary tor) ≠ stary tor */
globalThis.__R35=(function(){
  const strip=s=>String(s).replace(/<[^>]+>/g,"");
  const mk=(p,c,T)=>({c,att:[],e:[],dmg:0,in:T||0,ev:-1,tool:null,rest:-1,owner:p,st:{sp:null,poison:false,burn:false,parT:-1}});
  const ener=t=>CARDS.find(x=>x.basicE&&x._etype===t);
  const addE=(f,t,k)=>{ for(let i=0;i<k;i++){ const e=ener(t); f.att.push(e); f.e.push(e._etype); } };
  const ty0=f=>(f.c.t||["Colorless"])[0];
  const addCost=(f,at,delta)=>{ const ty=ty0(f); let L=(at.cost||[]).slice(); if(delta<0){ for(let i=0;i<-delta;i++){ const j=L.lastIndexOf("Colorless"); if(j>=0) L.splice(j,1); } } for(const t of L) addE(f,t==="Colorless"?(ty==="Colorless"?"Fire":ty):t,1); };
  const byName=n=>CARDS.find(x=>x.n===n);
  const byKey=k=>CARDS.find(x=>x.k===k);
  const FL={}; const setFlow=(k,f)=>{ FL[k]=f; };
  const drain=g=>{ for(let i=0;g.pend;i++){ if(i>40) throw new Error("PEND nie schodzi"); g.autoChoose(); } };
  const doAtk=(g,name)=>{ const a=g.legal().find(x=>x.k==="attack"&&x.label.startsWith("Atak "+name+" ")); if(!a) return "brak:"+name; g.act(a.id); drain(g); return "ok"; };
  const F=f=>f&&[f.c.k,f.dmg,f.e.join(","),JSON.stringify(f.st||null),f.tool&&f.tool.k,f.rest].join("/");
  const side=q=>({act:F(q.act),bench:q.bench.map(F).join(";"),hand:q.hand.filter(Boolean).length,disc:q.discard.length,pr:q.prizes.length,deck:q.deck.length});
  const snap=g=>JSON.stringify({p0:side(g.P[0]),p1:side(g.P[1]),T:g.T,ov:g.over&&g.over.w,rn:g.rngN()});
  const simple=c=>(c.at||[]).find(a=>/^[0-9]+$/.test(a.d||"")&&!a.e&&(a.cost||[]).length<=3&&+a.d>=20);
  const MONS=()=>CARDS.filter(c=>c.c==="P");
  const catk=c=>(c.at||[]).find(a=>(a.cost||[]).includes("Colorless")&&(a.cost||[]).length<=3&&/^[0-9]+$/.test(a.d||""));
  const CM={tera:()=>MONS().find(c=>c.tera&&c.stage==="Basic"&&catk(c)), cany:v=>MONS().filter(c=>c.stage==="Basic"&&!c.ex&&!c.tera&&catk(c)&&!/^(Hop|Cynthia)/.test(c.n))[v%7], hop:()=>MONS().find(c=>/^Hop's /.test(c.n)&&catk(c))};
  const P_={ plain:v=>MONS().find(c=>c.stage==="Basic"&&!c.ex&&!c.tera&&!c.ab&&c.hp>=90&&(c.t||[])[0]===(v%2?"Water":"Fire")&&simple(c)&&!/^(Hop|Cynthia)/.test(c.n)),
    ex:()=>MONS().find(c=>c.stage==="Basic"&&c.ex&&!c.mega&&simple(c)), hop:()=>MONS().find(c=>/^Hop's /.test(c.n)&&c.stage==="Basic"&&!c.ex&&simple(c)),
    cyn:()=>MONS().find(c=>/^Cynthia's /.test(c.n)&&!c.ex&&simple(c)), cynAny:()=>MONS().find(c=>/^Cynthia's /.test(c.n)&&!c.ex),
    evoR:()=>MONS().find(c=>c.stage&&c.stage!=="Basic"&&!c.ex&&(c.t||[])[0]==="Fire"&&simple(c)), basR:()=>MONS().find(c=>c.stage==="Basic"&&!c.ex&&(c.t||[])[0]==="Fire"&&simple(c)),
    evoW:()=>MONS().find(c=>c.stage&&c.stage!=="Basic"&&!c.ex&&(c.t||[])[0]==="Water"&&simple(c)),
    fut:()=>MONS().find(c=>/^Iron /.test(c.n)&&c.n!=="Iron Crown ex"&&simple(c))||MONS().find(c=>/^Iron /.test(c.n)&&c.n!=="Iron Crown ex"), mir:()=>MONS().find(c=>/^Miraidon/.test(c.n)&&simple(c)),
    tera:()=>MONS().find(c=>c.tera&&c.stage==="Basic"&&simple(c)&&(simple(c).cost||[]).includes("Colorless")), st2:()=>MONS().find(c=>c.stage==="Stage 2"&&!c.ex&&c.hp>=150), bas:()=>MONS().find(c=>c.stage==="Basic"&&!c.ex&&!c.tera&&c.hp>=100&&simple(c)) };
  const SA=()=>MONS().filter(c=>c.stage==="Basic"&&!c.ex&&!c.tera&&(c.at||[]).some(a=>/^[0-9]+$/.test(a.d||"")&&+a.d>=30&&(a.cost||[]).length<=3&&/Your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Confused|Paralyzed)\.$/.test(a.e||"")));
  P_.byT=t=>MONS().find(c=>c.stage==="Basic"&&!c.ex&&!c.tera&&c.hp>=90&&(c.t||[])[0]===t&&simple(c));
  function arm(mode,key,cfg){ FLOWX.saved.clear(); FLOWX.test.clear(); FLOWX.rtest.clear(); FLOWX.used={}; FLOWX.warns={}; FLOWX.saved.set("zzdummy000",{schema:"cardflow/v1.1",ir:"1.1g",approved:true,effects:[]});
    if(mode==="flow"||mode==="ctl"){ const f=JSON.parse(JSON.stringify(FL[key])); f.approved=true; if(mode==="ctl") for(const e of f.effects) for(const n of e.nodes) if(n.cat==="rule"&&n.params.s35) { const P0=n.params, nev={w:"sname",v:"\u0001"}; if(P0.op==="add") P0.a=(P0.a||[]).concat([nev]); else if(P0.op==="provides") P0.ifBasic=null; else P0.cond={k:"c35",a:((P0.cond&&P0.cond.a)||[]).concat([nev])}; } FLOWX.saved.set(key,f); } }
  function start(seed){ const L=[]; const log={push(x){ L.push(strip(x)); }}; const mkSide=td=>{ const s=duelSide(tdDeck(td)); s.W=Object.assign({},BOTW_DEF); return s; };
    const g=makeGame(mkSide(0),mkSide(1),seed,log); if(g.over) return {skip:"over0"}; for(const p of g.P) g.setupSide(p); g.finishSetup();
    for(let i=0;i<14;i++){ g.startTurn(); if(g.over) return {skip:"over1"}; if(g.cur===0&&g.T>=2) break; g.botTurn(); if(g.over) return {skip:"over2"}; g.endTurn(); }
    if(g.cur!==0||g.T<2||g.over) return {skip:"nie moja tura"}; return {g,L}; }
  const inf=(g,f,p,o,n)=>{ const r=g.atkInfo(f,p,o).find(z=>z.a.n===n); return r?r.x+"/"+r.ok:"-"; };
  const prepC=R=>{ const c=baPrep(Object.assign({},R,{n:R.n+"\u0001"})); return Object.assign({},c,{n:R.n}); };
  const cnt=g=>g.rul.insts().filter(I=>I.R.s35).length;
  /* konfiguracje kart: cls hp|dmg|cost */
  const CFG={
    b2_21:{cls:"hp",src:"tool",h:v=>[P_.bas,P_.ex,P_.st2][v%3]()}, S107:{cls:"hp",src:"tool",h:v=>(v%3===2?P_.bas():P_.cynAny())}, S12:{cls:"hp",src:"stad",h:v=>(v%2?P_.bas():P_.st2())},
    S31:{cls:"dmg",src:"tool",att:v=>(v%3===2?P_.ex():P_.plain(v)),def:v=>(v%2?P_.ex():P_.plain(v+1))}, S34:{cls:"dmg",src:"tool",att:v=>P_.plain(v),def:v=>P_.plain(v+1),pz:v=>v%3!==2},
    S152:{cls:"dmg",src:"tool",att:v=>(v%3===2?P_.plain(v):P_.hop()),def:v=>P_.plain(v)},
    S108:{cls:"dmg",src:"abil",att:v=>(v%3===2?P_.plain(v):P_.cyn()),def:v=>P_.plain(v)}, S132:{cls:"dmg",src:"abil",att:v=>[P_.evoR,P_.basR,P_.evoW][v%3](),def:v=>P_.plain(v)},
    S145:{cls:"dmg",src:"abil",att:v=>[P_.fut,P_.mir,P_.plain][v%3](v),def:v=>P_.plain(v)}, S156:{cls:"dmg",src:"stad",att:v=>(v%3===2?P_.plain(v):P_.hop()),def:v=>P_.plain(v)},
    S152c:{cls:"cost",src:"tool",att:v=>(v%3===2?CM.cany(v):CM.hop())},
    S98:{cls:"hp",src:"en",h:v=>(v%2?P_.byT("Water"):P_.byT("Grass"))}, S190:{cls:"dmg",src:"en",att:v=>(v%2?P_.byT("Fire"):P_.byT("Lightning")),def:v=>P_.plain(v)},
    b2_11:{cls:"prev",src:"en"}, S36:{cls:"prev",src:"en",h:v=>(v%2?P_.byT("Water"):P_.byT("Fighting"))}, S68:{cls:"prev",src:"en",st:1,h:v=>(v%2?P_.byT("Fire"):P_.byT("Water"))}, S44:{cls:"prev",src:"stad",st:1,h:v=>P_.plain(v)},
    S93:{cls:"watch",src:"abil"}, S173:{cls:"prism",src:"en"},
    S123:{cls:"cost",src:"tool",att:v=>CM.cany(v)}, S136:{cls:"cost",src:"stad",att:v=>(v%3===2?CM.cany(v):CM.tera())} };
  function run(sp){
    const C=CFG[sp.id]; arm("old",sp.key); const S=start(sp.seed); if(S.skip) return {skip:S.skip}; const {g}=S; const p=g.P[0], o=g.P[1], v=sp.v; const R=byKey(sp.key);
    p.hand=p.hand.filter(Boolean).slice(0,5); p.bench.length=0; o.bench.length=0; p.prizes.length=Math.max(p.prizes.length,4); o.prizes.length=Math.max(o.prizes.length,4);
    const bot=sp.tryb==="bot"; const go=fn=>{ if(bot) g.botTurn(); else fn(); }; let extra="", ri0=-1;
    const attachE=f=>{ const c=Object.assign({},R); f.att.push(c); f.e.push(...provOn(c,f.c)); };
    const putSrc=(f,who)=>{ if(C.src==="en") attachE(f); else if(C.src==="tool") f.tool=Object.assign({},R); else if(C.src==="stad") g.setStad(Object.assign({},R),who===o?1:0); };
    try{
      if(C.cls==="hp"){ const hc=C.h(v), ac=P_.plain(v); if(!hc||!ac) return {skip:"brak kart"}; const h=mk(o,hc,0); o.act=h; const at=simple(ac); const f=mk(p,ac,0); addCost(f,at,0); p.act=f; putSrc(h,o);
        const hp0=g.hpOf(h), D=g.dmgOf(f,at,h,p,o); h.dmg=Math.max(0,hp0-D+((v%3)-1)*10); arm(sp.mode,sp.key); ri0=cnt(g); g.setActor(0); const hp1=g.hpOf(h);
        go(()=>{ extra+=doAtk(g,at.n); }); extra+="|hp:"+hp0+"/"+hp1+"|"+(o.act?F(o.act):"-");
        /* zniknięcie źródła: HP po zdjęciu = HP bazowe, ten sam moment KO */
        if(!g.over){ const tgt=o.act||h; if(C.src==="en"){ tgt.att=tgt.att.filter(x=>x.k!==R.k); tgt.e=tgt.att.flatMap(x=>provOn(x,tgt.c)); } else if(C.src==="tool") tgt.tool=null; else g.setStad(null,0); extra+="|po:"+g.hpOf(tgt)+"/"+tgt.dmg; try{ g.checkWin&&g.checkWin(); }catch(e){} extra+="|ov:"+(g.over&&g.over.w); } }
      else if(C.cls==="dmg"){ const ac=C.att(v), dc=C.def(v); if(!ac||!dc) return {skip:"brak kart"}; const at=simple(ac); if(!at) return {skip:"brak ataku"}; const f=mk(p,ac,0); addCost(f,at,0); p.act=f; const d=mk(o,dc,0); o.act=d; if(C.pz&&C.pz(v)) f.st.poison=true;
        if(C.src==="en") attachE(f); else if(C.src==="tool") f.tool=Object.assign({},R); else if(C.src==="stad") g.setStad(Object.assign({},R),v%2); else { const h=mk(p,prepC(R),0); p.bench.push(h); }
        arm(sp.mode,sp.key); ri0=cnt(g); g.setActor(0); const x1=inf(g,f,p,o,at.n); const x2=inf(g,d,o,p,simple(dc).n); extra="d:"+x1+","+x2+"|";
        go(()=>{ extra+=doAtk(g,at.n); }); extra+=(o.act?o.act.dmg:"ko"); }
      else if(C.cls==="prev"){ const hc=C.h?C.h(v):P_.plain(v), sa=SA(); if(!hc||!sa.length) return {skip:"brak kart"}; const ac=sa[v%sa.length], A=ac.at.find(a=>/^[0-9]+$/.test(a.d||"")&&+a.d>=30&&(a.cost||[]).length<=3&&/Your opponent's Active Pokémon is now (Poisoned|Burned|Asleep|Confused|Paralyzed)\.$/.test(a.e||"")); const f=mk(p,ac,0); addCost(f,A,0); p.act=f; const h=mk(o,hc,0); o.act=h;
        if(v%5===4){} else if(C.src==="en") attachE(h); else g.setStad(Object.assign({},R),v%2); if(C.src==="stad"&&v%5!==4&&v%3===0) addE(h,"Fire",1); if(C.st&&v%3===1){ h.st.poison=true; }
        if(C.src==="stad"&&v%2===1) { h.e.length=0; h.att.length=0; } arm(sp.mode,sp.key); ri0=cnt(g); g.setActor(0); go(()=>{ extra+=doAtk(g,A.n); }); extra+="|"+JSON.stringify(g.stOf(o.act||h))+"|"+(o.act?o.act.dmg:"ko"); }
      else if(C.cls==="watch"){ const mu=CARDS.find(c=>c.n==="Munkidori"), hc=CARDS.find(c=>c.n==="Patrat"&&c.k===sp.key)||R; if(!mu) return {skip:"brak Munkidori"}; const m=mk(p,prepC(mu),0); addE(m,"Darkness",1); p.act=m; p.bench.push(mk(p,P_.plain(v),0)); p.act.dmg=0; p.bench[0].dmg=30; o.act=mk(o,P_.plain(v+1),0); o.bench.push(mk(o,P_.plain(v),0));
        const where=v%4; const hh=mk(where%2?o:p,prepC(R),0); if(where===0) p.bench.push(hh); else if(where===1) o.bench.push(hh); else if(where===2) p.bench.push(hh); arm(sp.mode,sp.key); ri0=cnt(g); g.setActor(0);
        extra=g.legal().map(x=>x.label).filter(l=>/Adrena/.test(l)).join("|")+"#"; go(()=>{ const a=g.legal().find(x=>/Adrena/.test(x.label)); if(a){ g.act(a.id); drain(g); extra+="did"; } }); extra+="|"+[p.act,...p.bench,o.act,...o.bench].map(x=>x&&x.dmg).join(","); }
      else if(C.cls==="prism"){ const ty=["Fire","Water","Lightning","Grass","Psychic"][v%5], ac=(v%3===0?P_.evoR():MONS().find(c=>c.stage==="Basic"&&!c.ex&&(c.t||[])[0]===ty&&(c.at||[]).some(a=>(a.cost||[]).length>=1&&(a.cost||[]).length<=3&&a.cost[0]===ty&&/^[0-9]+$/.test(a.d||""))&&!c.tera)); if(!ac) return {skip:"brak kart"};
        const at=(ac.at||[]).find(a=>(a.cost||[]).length>=1&&(a.cost||[]).length<=3&&/^[0-9]+$/.test(a.d||"")); if(!at) return {skip:"brak ataku"}; arm(sp.mode,sp.key); ri0=cnt(g); g.setActor(0); const f=mk(p,ac,0); const pr=Object.assign({},R); f.att.push(pr); f.e.push(...provOn(pr,f.c)); for(let i=0;i<(at.cost.length-1);i++) addE(f,at.cost[i+1]==="Colorless"?"Fire":at.cost[i+1],1); p.act=f; o.act=mk(o,P_.plain(v),0);
        ri0=cnt(g); extra=JSON.stringify(f.e)+"|"+g.atkInfo(f,p,o).map(z=>z.a.n+z.ok).join(",")+"|"; go(()=>{ extra+=doAtk(g,at.n); }); extra+=(o.act?o.act.dmg:"ko"); }
      else { const ac=C.att(v); if(!ac) return {skip:"brak kart"}; const at=catk(ac); if(!at) return {skip:"brak ataku"}; const f=mk(p,ac,0); const k=v%2; addCost(f,at,-k); p.act=f; o.act=mk(o,P_.plain(v),0);
        if(C.src==="tool"){ f.tool=Object.assign({},R); if(v%4<2){ p.prizes.length=6; o.prizes.length=Math.min(o.prizes.length,5);} else { p.prizes.length=4; o.prizes.length=5; } } else g.setStad(Object.assign({},R),v%2);
        arm(sp.mode,sp.key); ri0=cnt(g); g.setActor(0); const ai=g.legal().filter(x=>x.k==="attack").map(x=>x.label).join("|"); extra=ai+"|"; go(()=>{ extra+=doAtk(g,at.n); }); extra+=(o.act?o.act.dmg:"ko"); }
    }catch(e){ return {err:String(e&&e.stack||e).slice(0,260)}; }
    return {sig:snap(g)+"#"+extra,rn:g.rngN(),ri:sp.mode!=="old"?ri0:0}; }
  /* życie reguły: źródło znika / blokada Narzędzi (Jamming Tower) / blokada zdolności */
  function life(sp){ const C=CFG[sp.id]; arm("old",sp.key); const S=start(sp.seed); if(S.skip) return {err:S.skip}; const {g}=S; const p=g.P[0], o=g.P[1]; const R=byKey(sp.key); arm("flow",sp.key);
    p.bench.length=0; o.bench.length=0; const dm=P_.plain(0); p.act=mk(p,dm,0); o.act=mk(o,dm,0); const r={};
    if(C.src==="en"){ const c=Object.assign({},R); p.act.att.push(c); p.act.e.push(...provOn(c,p.act.c)); r.on=cnt(g); r.locked=0; r.back=r.on; p.act.att.length=0; r.gone=cnt(g); }
    else if(C.src==="tool"){ p.act.tool=Object.assign({},R); r.on=cnt(g); g.setStad(Object.assign({},byName("Jamming Tower")),1); r.locked=cnt(g); g.setStad(null,0); r.back=cnt(g); p.act.tool=null; r.gone=cnt(g); }
    else if(C.src==="stad"){ g.setStad(Object.assign({},R),0); r.on=cnt(g); r.locked=0; g.setStad(Object.assign({},byName("Jamming Tower")),0); r.gone=cnt(g); g.setStad(Object.assign({},R),0); r.back=cnt(g); }
    else { p.bench.length=0; const h=mk(p,prepC(R),0); p.act=h; r.on=cnt(g); o.act=mk(o,byName("Flutter Mane"),0); r.locked=cnt(g); o.act=mk(o,dm,0); r.back=cnt(g); p.act=mk(p,dm,0); r.gone=cnt(g); }
    return r; }
  /* wydajność: ta sama pętla hpOf/dmgOf/cAdj (armed) z regułami i bez */
  function perf(sp){ arm(sp.mode,sp.key); const S=start(sp.seed); if(S.skip) return {err:S.skip}; const {g}=S; const p=g.P[0], o=g.P[1]; const ac=P_.plain(1), at=simple(ac); p.act=mk(p,ac,0); o.act=mk(o,P_.st2(),0); o.act.tool={...byKey(sp.key)}; const t0=Date.now(); let s=0; for(let i=0;i<sp.n;i++){ s+=g.hpOf(o.act)+g.hpOf(p.act)+g.dmgOf(p.act,at,o.act,p,o); } return {ms:Date.now()-t0,s}; }
  return {run,life,setFlow,CFG,perf};
})()
