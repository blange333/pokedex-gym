globalThis.__R33=(function(){
  const strip=s=>String(s).replace(/<[^>]+>/g,"");
  const mk=(p,c,T)=>({c,att:[],e:[],dmg:0,in:T||0,ev:-1,tool:null,rest:-1,owner:p,st:{sp:null,poison:false,burn:false,parT:-1}});
  const ener=t=>CARDS.find(x=>x.basicE&&x._etype===t);
  const addE=(f,t,k)=>{ for(let i=0;i<k;i++){ const e=ener(t); f.att.push(e); f.e.push(e._etype); } };
  const addCost=(f,at,extra)=>{ const ty=(f.c.t||["Colorless"])[0]; for(const t of (at.cost||[]).concat(Array(extra||0).fill("Colorless"))){ addE(f,t==="Colorless"?(ty==="Colorless"?"Fire":ty):t,1); } };
  const byName=(n,pred)=>CARDS.find(x=>x.n===n&&(!pred||pred(x)));
  const byKey=k=>CARDS.find(x=>x.k===k);
  const FL={}; const setFlow=(k,f)=>{ FL[k]=f; };
  const drain=g=>{ for(let i=0;g.pend;i++){ if(i>40) throw new Error("PEND nie schodzi"); g.autoChoose(); } };
  const doAtk=(g,name)=>{ const a=g.legal().find(x=>x.k==="attack"&&x.label.startsWith("Atak "+name+" ")); if(!a) throw new Error("brak ataku "+name+" | "+g.legal().map(x=>x.label).join(" / ").slice(0,160)); g.act(a.id); drain(g); };
  const playStad=(g,p,c)=>{ p.stad=-1; p.noStad=-1; p.hand.push(Object.assign({},c)); const i=p.hand.length-1; const a=g.legal().find(x=>x.k==="stadium"&&x.hi===i); if(!a) throw new Error("brak Stadionu stad="+p.stad+" noS="+p.noStad+" ST="+(g.stadium()&&g.stadium().c.n)+" T="+g.T); g.act(a.id); drain(g); };
  const F=f=>f&&[f.c.k,f.dmg,f.e.join(","),JSON.stringify(f.st||null),f.tool&&f.tool.k,f.rest,f.restA].join("/");
  const side=q=>({act:F(q.act),bench:q.bench.map(F).join(";"),hand:q.hand.filter(Boolean).length,disc:q.discard.length,pr:q.prizes.length,deck:q.deck.length,att:q.att,ret:q.ret});
  const snap=g=>JSON.stringify({p0:side(g.P[0]),p1:side(g.P[1]),T:g.T,ov:g.over&&g.over.w,st:g.stadium()&&g.stadium().c.k,rn:g.rngN()});
  const labelsOf=(g,re)=>g.legal().map(x=>x.label).filter(l=>re.test(l)).join(" | ");
  function arm(mode,key){ FLOWX.saved.clear(); FLOWX.test.clear(); FLOWX.rtest.clear(); FLOWX.used={}; FLOWX.warns={}; FLOWX.saved.set("zzdummy000",{schema:"cardflow/v1.1",ir:"1.1g",approved:true,effects:[]});
    if(mode==="flow") FLOWX.saved.set(key,FL[key]);
    if(mode==="ctl"){ const f=JSON.parse(JSON.stringify(FL[key])); const ef=f.effects[0]; for(const n of ef.nodes) if(n.cat==="rule") n.params={op:"reduce",what:"damage",n:0,target:{zone:"any",owner:"self",self:true,filt:[],guess:false},source:{kinds:["attack_damage"],owner:"opp_of_target",filt:[],zone:"any",guess:false},scope:"while_in_play"}; FLOWX.saved.set(key,f); } }
  function start(seed){ const L=[]; const log={push(x){ L.push(strip(x)); }}; const mkSide=td=>{ const s=duelSide(tdDeck(td)); s.W=Object.assign({},BOTW_DEF); return s; };
    const g=makeGame(mkSide(0),mkSide(1),seed,log); if(g.over) return {skip:"over0"}; for(const p of g.P) g.setupSide(p); g.finishSetup();
    for(let i=0;i<14;i++){ g.startTurn(); if(g.over) return {skip:"over1"}; if(g.cur===0&&g.T>=2) break; g.botTurn(); if(g.over) return {skip:"over2"}; g.endTurn(); }
    if(g.cur!==0||g.T<2||g.over) return {skip:"nie moja tura"}; return {g,L}; }
  const dummy=(h,pred)=>CARDS.find(c=>c.c==="P"&&c.stage==="Basic"&&!c.ex&&!c.mega&&!c.ab&&(c.at||[]).length&&c.hp>=h&&(!pred||pred(c)));
  const atkOf=(n,a)=>{ const c=byName(n); return {c,a:c.at.find(x=>x.n===a)}; };
  const plain=(v)=>CARDS.find(c=>c.c==="P"&&c.stage==="Basic"&&!c.ex&&!c.tera&&!c.ab&&c.hp>=90&&(c.t||[])[0]===(v%2?"Water":"Fire")&&(c.at||[]).some(a=>(a.cost||[]).length<=2&&/^[0-9]+$/.test(a.d||"")&&!a.e&&+a.d>=40&&+a.d<=100));
  function run(sp){
    arm("old",sp.key); const S=start(sp.seed); if(S.skip) return {skip:S.skip}; const {g,L}=S; const p=g.P[0], o=g.P[1]; let R=byKey(sp.key); const v=sp.v; if(sp.syn) R=Object.assign({},R,{ab:(R.ab||[]).map(x=>Object.assign({},x,{e:""})),e:"",_sup:"",_tx:"",_flow:undefined,_S:{}}); /* syn: ten sam klucz, ale stary tor (tekst) wyczyszczony – działa tylko reguła */
    p.hand=p.hand.filter(Boolean).slice(0,5); p.bench.length=0; o.bench.length=0; p.prizes.length=Math.max(p.prizes.length,4); o.prizes.length=Math.max(o.prizes.length,4);
    arm(sp.mode,sp.key); g.setActor(0); const bot=sp.tryb==="bot"; let extra="";
    const go=(fn)=>{ if(bot) g.botTurn(); else fn(); };
    try{
      if(sp.cls==="fx"){ const d=dummy(120); const holder=mk(o,R,0); let pos=v%3===0?"bench":"act";
        if(sp.id==="S73"){ const tr=CARDS.find(c=>/^Team Rocket's /.test(c.n)&&c.stage==="Basic"&&c.k!==sp.key&&!c.ex); if(v%4===1){ o.act=mk(o,tr,0); o.bench.push(holder); } else if(v%4===3){ o.act=mk(o,d,0); o.bench.push(holder); } else o.act=holder; }
        else if(pos==="bench"){ o.act=mk(o,d,0); o.bench.push(holder); } else o.act=holder;
        const useJab=v%2===1; const A=useJab?atkOf("Gligar","Poison Jab"):atkOf("Brute Bonnet","Poison Spray"); const f=mk(p,A.c,0); addCost(f,A.a,0); p.act=f;
        go(()=>doAtk(g,A.a.n)); extra=JSON.stringify(o.act&&o.act.st)+"/"+(o.act&&o.act.dmg); }
      else if(sp.cls==="red"){ const at=plain(v), a=at.at.find(x=>/^[0-9]+$/.test(x.d||"")&&!x.e&&(x.cost||[]).length<=2&&+x.d>=40); const f=mk(p,at,0); addCost(f,a,v%3===0?1:0); p.act=f; o.act=mk(o,R,0); if(v%4===2) o.act.dmg=30; go(()=>doAtk(g,a.n)); extra=String(o.act&&o.act.dmg); }
      else if(sp.cls==="bench"){ const A=atkOf("Turtonator","Spit-Out Shot"); const f=mk(p,A.c,0); addCost(f,A.a,0); p.act=f; o.act=mk(o,dummy(150),0); const h=mk(o,R,0), ex=mk(o,CARDS.find(c=>c.c==="P"&&c.stage==="Basic"&&c.ex&&!c.mega),0);
        if(v%3===0) o.bench.push(h); else if(v%3===1) o.bench.push(ex,h); else o.bench.push(h,ex); go(()=>doAtk(g,A.a.n)); extra=o.bench.map(x=>x.dmg).join(","); }
      else if(sp.cls==="cage"){ const A=atkOf("Flutter Mane","Hex Hurl"); const f=mk(p,A.c,0); addCost(f,A.a,0); p.act=f; const d=dummy(130); o.act=mk(o,d,0); o.bench.push(mk(o,d,0),mk(o,d,0)); p.bench.push(mk(p,d,0));
        if(v%3!==2) playStad(g,p,R); go(()=>doAtk(g,A.a.n)); extra=o.bench.map(x=>x.dmg).join(",")+"|"+p.bench.map(x=>x.dmg).join(","); }
      else if(sp.cls==="ret"){ let act; const n=v%3;
        if(sp.id==="b2_07"){ act=v%4===3?CARDS.find(c=>c.stage==="Stage 1"&&!c.ex&&!c.ab&&(c.rc||0)>=2):dummy(60,c=>(c.rc||0)>=2); p.bench.push(mk(p,sp.none?dummy(60):R,0)); }
        else { act=v%4===3?dummy(60,c=>(c.rc||0)>=2):CARDS.find(c=>/^N's /.test(c.n)&&c.stage==="Basic"&&(c.rc||0)>=1&&!c.ab); p.bench.push(mk(p,dummy(60),0)); }
        const f=mk(p,act,0); addE(f,"Fire",n); p.act=f; o.act=mk(o,dummy(60),0); if(sp.id==="S57"&&v%5!==4) playStad(g,p,R);
        go(()=>{}); extra=labelsOf(g,/Wycofaj/)+"|"+(bot?"":""); }
      else if(sp.cls==="play"){ const d=dummy(100); p.act=mk(p,d,0); p.bench.push(mk(p,d,0)); o.act=mk(o,R,0); if(v%2===0) o.act.tool=Object.assign({},CARDS.find(c=>c.sub==="Tool"));
        const ace=CARDS.find(c=>c.ace&&c.c==="T"&&c.sub==="Item"), item=byName("Ultra Ball")||byName("Poké Ball"); p.hand=[Object.assign({},ace),Object.assign({},item),Object.assign({},CARDS.find(c=>c.ace&&c.c==="T"&&c.sub==="Tool")||ace)].filter(Boolean);
        go(()=>{}); extra=labelsOf(g,/Ultra|Poké|Zagraj|Użyj|Przyłącz/)+"|"+p.hand.filter(Boolean).length; }
    }catch(e){ return {err:String(e&&e.stack||e).slice(0,200)}; }
    return {sig:snap(g)+"#"+extra+"#"+(sp.cls==="ret"||sp.cls==="play"?g.legal().map(x=>x.label).join("|").slice(0,400):""),rn:g.rngN(),ri:sp.mode!=="old"&&g.rul?g.rul.insts().length:0}; }
  /* wygaszanie: reguła aktywna → blokada zdolności (Legendary Pyroduct dla nie-Basic) → zejście z gry */
  function life(sp){ arm("old",sp.key); const S=start(sp.seed); if(S.skip) return {err:S.skip}; const {g}=S; const p=g.P[0], o=g.P[1]; const R=byKey(sp.key); arm("flow",sp.key); g.setActor(0);
    p.hand=p.hand.filter(Boolean).slice(0,5); const me=mk(p,R,0); p.act=me; p.bench.length=0; o.bench.length=0; o.act=mk(o,dummy(60),0); const on=g.rul.insts().length; let locked=-1;
    o.act=mk(o,byName("Flutter Mane"),0); locked=g.rul.insts().length; o.act=mk(o,dummy(60),0); const back=g.rul.insts().length;
    const dm=dummy(60); p.act=mk(p,dm,0); const gone=g.rul.insts().length; return {on,locked,back,gone}; }
  return {run,life,setFlow};
})()
