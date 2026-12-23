/* ---------- simulator: plays thousands of solo opening turns ---------- */
function rng32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
function shuffleArr(a,r){ for(let i=a.length-1;i>0;i--){ const j=(r()*(i+1))|0; const x=a[i]; a[i]=a[j]; a[j]=x; } return a; }
function simCtx(star){
  const line=lineOf(star), L=line.length;
  const lineIdx={}; line.forEach((n,i)=>lineIdx[n]=i);
  return {star,line,L,lineIdx,need:Object.entries(star._need),cost:star._cost,types:star.t||[],cond:star._acond||"",dmg:starDmg(star),dtxt:dmgTxt(star),base:star._abase};
}
const SIM_T=5;
const nmB=c=>c?`<b>${esc(c.n)}</b>`:"<b>puste miejsce</b>";
const nmL=a=>a.map(nmB).join(", ");
function playGame(list,X,r,tr){
  const lg=tr?(h=>tr.ev.push(h)):null;
  const deck=list.slice(); let hand, mull=0;
  for(let tries=0;;tries++){ shuffleArr(deck,r); hand=deck.splice(deck.length-7,7); if(hand.some(c=>c&&c.c==="P"&&c.stage==="Basic")) break; deck.push(...hand); mull++; if(tries>12){ if(lg){ lg("W talii prawie nie ma Pokémonów Basic – nie da się zacząć gry."); tr.turns.push({T:0,hand:[],field:[],deck:deck.length,prizes:0,ev:tr.ev}); tr.first=0; tr.reason="start"; } return {mull,first:0,reason:"start",prized:0}; } }
  const prizes=deck.splice(deck.length-6,6), discard=[], field=[];
  let lastGot=[], attachedT=-1, supT=-1, stadT=-1, endT=-1;
  if(lg){ if(mull) lg(`Mulligan ×${mull}: na ręce nie było Pokémona Basic, więc tasujesz talię i dobierasz od nowa.`); lg(`Dobierasz 7 kart i odkładasz 6 kart nagród (zakryte).`); }
  const isBasic=c=>c&&c.c==="P"&&c.stage==="Basic";
const cindExp=c=>!!(c&&c.c==="P"&&(c.ab||[]).some(a=>/^If this Pokémon is in your hand when you are setting up to play, you may put it face down in the Active Spot/i.test(a.e||""))), isSetA=c=>isBasic(c)||cindExp(c); /* seria 63: Explosiveness */
  const li=c=>c&&c.c==="P"&&X.lineIdx[c.n]!=null?X.lineIdx[c.n]:-1;
  const draw=n=>{ for(let i=0;i<n&&deck.length;i++) hand.push(deck.pop()); };
  const onField=n=>field.some(f=>f.c.n===n);
  const inHand=n=>hand.some(c=>c&&c.n===n);
  const maxLine=()=>{ let m=-1; for(const f of field){ const i=li(f.c); if(i>m) m=i; } return m; };
  const candyInHand=()=>hand.some(c=>c&&c._S.candy);
  function wanted(){
    const w=[], L=X.L, line=X.line, top=maxLine();
    if(top<0&&!inHand(line[0])) w.push(line[0]);
    for(let i=Math.max(top,0)+1;i<L;i++){ if(inHand(line[i])) continue; if(L===3&&i===1&&candyInHand()) continue; w.push(line[i]); }
    const nb=field.filter(f=>X.lineIdx[f.c.n]!=null).length+hand.filter(c=>c&&c.n===line[0]).length;
    if(L>1&&nb<2) w.push(line[0]);
    return w;
  }
  const keepVal=c=>!c?0:(c.c==="E"?(hand.filter(x=>x&&x.c==="E").length>2?1:4):(li(c)>=0?9:(c._S.search||c._S.draw||c._S.candy||c._S.tutor||c._S.dig||c._S.salv?6:c.c==="P"?2:3)));
  function payDiscard(k,skip){ const others=hand.filter(c=>c!==skip); if(others.length<k) return false;
    const gone=[];
    for(let j=0;j<k;j++){ let bi=-1,bv=99; hand.forEach((c,i)=>{ if(c===skip) return; const v=keepVal(c); if(v<bv){bv=v;bi=i;} }); if(bi<0) return false; const c=hand.splice(bi,1)[0]; discard.push(c); gone.push(c); }
    lg&&lg(`Żeby zagrać ${nmB(skip)}, odrzucasz z ręki: ${nmL(gone)}.`);
    return true; }
  function fetchFrom(S){ // returns true if something was taken
    let got=0; const want=wanted();
    const ok=c=>c&&c.c==="P"&&(!S.basic||c.stage==="Basic")&&(!S.evo||c.stage!=="Basic")&&(!S.st||c.stage===S.st)&&(!S.hp||(c.hp||999)<=S.hp)&&(!S.owner||c.n.startsWith(S.owner+" "))&&(!S.type||(c.t||[]).includes(S.type))&&!(S.noRB&&(c.ex||c.mega))&&(!S.tera||c.tera)&&(!S.mega||c.mega)&&(!S.exOnly||c.ex);
    lastGot=[];
    for(const n of want){ if(got>=S.n) break; const i=deck.findIndex(c=>c&&c.n===n&&ok(c)); if(i>=0){ const c=deck.splice(i,1)[0]; hand.push(c); lastGot.push(c); got++; } }
    if(S.any){ for(const st of ["Basic","Stage 1","Stage 2"]){ if(got>=3) break; const i=deck.findIndex(c=>c&&c.c==="P"&&c.stage===st&&X.lineIdx[c.n]!=null&&!want.includes(c.n)); if(i>=0){ const c=deck.splice(i,1)[0]; hand.push(c); lastGot.push(c); got++; } } }
    if(got){ shuffleArr(deck,r); } return got>0; }
  const gotTxt=()=>lastGot.length?`bierzesz z talii: ${nmL(lastGot)}`:"ale w talii nie ma już potrzebnego Pokémona";
  function bench(){
    const cand=hand.filter(isBasic).sort((a,b)=>(li(b)>=0?3:b._S.draw||b._S.search||b._S.accel?2:1)-(li(a)>=0?3:a._S.draw||a._S.search||a._S.accel?2:1));
    for(const c of cand){ if(field.length>=6) break; hand.splice(hand.indexOf(c),1); const f={c,e:[],in:T,ev:-1}; field.push(f);
      lg&&lg(field.length===1?`Wystawiasz ${nmB(c)} jako Pokémona <b>Aktywnego</b>.`:`Kładziesz ${nmB(c)} na <b>Ławce</b>.`);
      if(T>0){ const S=c._S; if(S.search&&S.search.onPlay&&wanted().length){ fetchFrom(S.search); lg&&lg(`${nmB(c)} wchodząc do gry: ${gotTxt()}.`); } else if(S.draw&&S.draw.onPlay){ const k=drawEff(S.draw); lg&&lg(`${nmB(c)} wchodząc do gry: dobierasz ${k} ${plKart(k)}.`); }
        else if(S.tutor&&S.tutor.onPlay&&tutorUse(S.tutor)){ const g=tutorDo(S.tutor); lg&&lg(`${nmB(c)} wchodząc do gry: bierzesz z talii ${nmL(g)}.`); }
        else if(S.dig&&S.dig.onPlay&&digUse(S.dig)){ const g=digDo(S.dig); lg&&lg(`${nmB(c)} wchodząc do gry: ${g.length?"bierzesz "+nmL(g):"nic potrzebnego"}.`); }
        else if(S.accel&&S.accel.onPlay&&!S.accel.cond){ const g=S.accel.self?f:target(); if(g&&needLeft(g).tot>0&&accel(S.accel,g)) lg&&lg(`${nmB(c)} wchodząc do gry: ${accTxt()}.`); } } }
  }
  function target(){ let best=null,bv=-2; for(const f of field){ const v=li(f.c); if(v>bv){bv=v;best=f;} } return bv>=0?best:null; }
  const needLeft=f=>{ // energy types still missing on the attacker
    const pool=f.e.slice(), miss=[];
    for(const [t,k] of X.need) for(let i=0;i<k;i++){ let j=pool.indexOf(t); if(j<0) j=pool.findIndex(u=>u!==t&&unitFits(u,t)); if(j>=0) pool.splice(j,1); else miss.push(t); }
    const tot=Math.max(0,X.cost-f.e.length); return {miss,tot}; };
  function attachFrom(arr,f,types){
    const nl=needLeft(f); if(nl.tot<=0&&!nl.miss.length) return false;
    let i=-1;
    for(const t of nl.miss){ i=arr.findIndex(c=>c&&c.c==="E"&&(c._etype===t)&&(!types||!types.length||types.includes(t))); if(i<0&&(!types||!types.length)) i=arr.findIndex(c=>c&&c.c==="E"&&!c.basicE&&provOn(c,f.c).some(u=>unitFits(u,t))); if(i>=0) break; }
    if(i<0&&nl.tot>nl.miss.length) i=arr.findIndex(c=>c&&c.c==="E"&&(!types||!types.length||types.includes(c._etype)));
    if(i<0) return false; const c=arr.splice(i,1)[0]; f.e.push(...provOn(c,f.c)); return true;
  }
  let lastAcc=null, lastAccN=0, lastCoin=false;
  const accTxt=()=>lastAcc?`przyczepiasz ${lastAccN} ${lastAccN===1?"Energię":"Energie"} z ${lastAcc.src==="deck"?"talii":lastAcc.src==="discard"?"stosu odrzuconych":"ręki"} do ${nmB(lastAcc.c)}`:lastCoin?"rzut monetą się nie udał – nic się nie dzieje":"ale nie ma czego przyczepić";
  const accOk=(S,f)=>!!f&&!(S.tera&&!field.some(g=>g.c.tera))&&!(S.only&&S.only.length&&!(f.c.t||[]).some(t=>S.only.includes(t)))&&!(S.owner&&!f.c.n.startsWith(S.owner+" "));
  function accel(S,f0){
    lastAcc=null; lastAccN=0; lastCoin=false;
    const f=f0||target(); if(!accOk(S,f)) return false;
    if(S.coin&&r()>=S.coin){ lastCoin=true; return false; }
    if(S.from==="top"){ const top=deck.splice(Math.max(0,deck.length-S.look)); let k=0; for(let i=0;i<S.n;i++) if(attachFrom(top,f,S.types)) k++; deck.push(...top); shuffleArr(deck,r); lastAcc=k?{c:f.c,src:"deck"}:null; lastAccN=k; return k>0; }
    const src=S.from==="deck"?deck:S.from==="discard"?discard:hand; let k=0;
    for(let i=0;i<S.n;i++) if(attachFrom(src,f,S.types)) k++;
    if(k&&S.from==="deck") shuffleArr(deck,r); lastAcc=k?{c:f.c,src:S.from}:null; lastAccN=k; return k>0;
  }
  // can this card leave the hand right now? (used to empty the hand before an "if you have no cards in your hand" attack)
  const restricted=c=>/you can use this card only if/i.test(c._tx||"");
  function canDump(c,t){
    if(!c) return false;
    if(c.c==="P"){ if(c.stage==="Basic") return field.length<6; return field.some(f=>f.c.n===c.ev&&f.in<t&&f.ev!==t); }
    if(c.c==="E") return attachedT!==t&&field.length>0;
    if(restricted(c)) return false;
    if(c.sub==="Supporter") return (t>=2||X.second)&&supT!==t&&!c._S.draw;
    if(c.sub==="Stadium") return stadT!==t;
    if(c.sub==="Tool") return field.some(f=>!f.tool);
    if(c._S.draw||c._S.candy) return false;
    if(c._S.search&&c._S.search.cost) return hand.length-1>=c._S.search.cost;
    return true;
  }
  function dumpOne(c,t,did){
    const i=hand.indexOf(c); hand.splice(i,1);
    if(c.c==="P"){ if(c.stage==="Basic"){ field.push({c,e:[],in:t,ev:-1}); did.push(`kładziesz ${nmB(c)} na Ławce`); }
      else { const f=field.find(f=>f.c.n===c.ev&&f.in<t&&f.ev!==t); did.push(`ewoluujesz ${nmB(f.c)} w ${nmB(c)}`); f.c=c; f.ev=t; } return; }
    if(c.c==="E"){ const f=field[field.length-1]; f.e.push(...provOn(c,f.c)); attachedT=t; did.push(`przyczepiasz ${nmB(c)} do ${nmB(f.c)}`); return; }
    if(c.sub==="Supporter"){ supT=t; discard.push(c); did.push(`zagrywasz ${nmB(c)}`); return; }
    if(c.sub==="Stadium"){ stadT=t; did.push(`kładziesz Stadion ${nmB(c)}`); return; }
    if(c.sub==="Tool"){ const f=field.find(f=>!f.tool); f.tool=true; did.push(`podpinasz ${nmB(c)} do ${nmB(f.c)}`); return; }
    discard.push(c);
    if(c._S.search&&c._S.search.cost){ const gone=[]; for(let k=0;k<c._S.search.cost;k++){ let j=hand.findIndex(x=>!canDump(x,t)); if(j<0) j=hand.length-1; const x=hand.splice(j,1)[0]; discard.push(x); gone.push(x); } did.push(`zagrywasz ${nmB(c)} i odrzucasz ${nmL(gone)}`); return; }
    did.push(`zagrywasz ${nmB(c)}`);
  }
  function condOk(t){
    if(X.cond!=="emptyHand"||!hand.length) return true;
    const save={hand:hand.slice(),discard:discard.slice(),field:field.map(f=>({...f,e:f.e.slice()})),att:attachedT,sup:supT,stad:stadT};
    const did=[];
    for(let g=0;g<40&&hand.length;g++){ const discarders=hand.filter(c=>c&&c.c==="T"&&c._S.search&&c._S.search.cost&&canDump(c,t)); // cards that discard others go first
      const c=discarders[0]||hand.find(c=>canDump(c,t)); if(!c) break; dumpOne(c,t,did); }
    if(!hand.length){ lg&&lg(`Opróżniasz rękę przed atakiem: ${did.join(", ")}.`); return true; }
    const left=hand.slice();
    hand.length=0; hand.push(...save.hand); discard.length=0; discard.push(...save.discard); field.length=0; field.push(...save.field);
    attachedT=save.att; supT=save.sup; stadT=save.stad;
    lg&&lg(`${nmB(X.star)} ma już Energię, ale na ręce zostałyby: ${nmL(left)}. Bez pustej ręki „${esc(X.star._atk)}” zada tylko ${X.base}, więc czekasz.`);
    return false;
  }
  function canAttack(){ for(const f of field){ if(f.c.n!==X.star.n) continue; const nl=needLeft(f); if(!nl.miss.length&&nl.tot<=0) return true; } return false; }
  function items(){
    for(let guard=0;guard<12;guard++){ let used=false;
      for(let i=0;i<hand.length;i++){ const c=hand[i]; if(!c||c.c!=="T"||c.sub!=="Item") continue; const S=c._S;
        if(S.search&&wanted().length){ if(S.search.coin&&r()<.5){ discard.push(hand.splice(i,1)[0]); lg&&lg(`Zagrywasz ${nmB(c)}: rzut monetą – reszka, nic się nie dzieje.`); used=true; break; }
          if(S.search.cost&&!payDiscard(S.search.cost,c)) continue; const idx=hand.indexOf(c); hand.splice(idx,1); discard.push(c); fetchFrom(S.search); lg&&lg(`Zagrywasz ${nmB(c)} i ${gotTxt()}.`); if(S.esearch&&needE()){ const g=eFetch(1); if(g.length) lg&&lg(`Bierzesz też Energię: ${nmL(g)}.`); } used=true; break; }
        if(S.draw&&!S.draw.cost){ hand.splice(i,1); discard.push(c); const k=drawEff(S.draw); lg&&lg(`Zagrywasz ${nmB(c)} i dobierasz ${k} ${plKart(k)}.`); used=true; break; }
        if(S.accel&&!S.accel.cond&&!S.accel.self&&!S.accel.ends){ const f=target(); if(f&&needLeft(f).tot>0&&accOk(S.accel,f)){ hand.splice(i,1); discard.push(c); accel(S.accel); lg&&lg(`Zagrywasz ${nmB(c)} i ${accTxt()}.`); used=true; break; } }
        if(S.tutor&&!S.tutor.active&&!S.tutor.ends&&(!S.tutor.sec1||(X.second&&T===1))&&(!S.tutor.cost||hand.length-1>=S.tutor.cost)&&tutorUse(S.tutor)){ if(S.tutor.cost&&!payDiscard(S.tutor.cost,c)) continue; hand.splice(hand.indexOf(c),1); discard.push(c); const got=tutorDo(S.tutor); lg&&lg(`Zagrywasz ${nmB(c)} i bierzesz z talii: ${nmL(got)}.`); used=true; break; }
        if(S.recover&&recUse(S.recover)){ hand.splice(i,1); discard.push(c); const got=recDo(S.recover); lg&&lg(`Zagrywasz ${nmB(c)} i bierzesz z kupki odrzuconych: ${nmL(got)}.`); used=true; break; }
        if(S.dig&&digUse(S.dig)){ hand.splice(hand.indexOf(c),1); discard.push(c); const got=digDo(S.dig); lg&&lg(`Zagrywasz ${nmB(c)}, oglądasz ${S.dig.look} ${S.dig.bottom?"dolnych":"górnych"} kart talii i ${got.length?"bierzesz: "+nmL(got):"nie znajdujesz nic potrzebnego"}.`); used=true; break; }
        if(S.esearch&&!hand.some(x=>x&&x.c==="E")){ hand.splice(i,1); discard.push(c); lg&&lg(`Zagrywasz ${nmB(c)} i bierzesz Energię z talii.`); for(let k=0;k<S.esearch;k++){ const j=deck.findIndex(x=>x&&x.basicE&&X.need.some(([t])=>t===x._etype))>=0?deck.findIndex(x=>x&&x.basicE&&X.need.some(([t])=>t===x._etype)):deck.findIndex(x=>x&&x.basicE); if(j>=0) hand.push(deck.splice(j,1)[0]); } used=true; break; }
      }
      if(!used) break; bench();
    }
  }
  const digPok=(D,c)=>c&&c.c==="P"&&D.poke&&(!D.poke.type||(c.t||[]).includes(D.poke.type))&&(!D.poke.basic||c.stage==="Basic");
  const digE=(D,c)=>c&&c.basicE&&D.energy&&(!D.energy.type||c._etype===D.energy.type);
  const needE=()=>{ const f=target(); return (!f||needLeft(f).tot>0)&&!hand.some(x=>x&&x.c==="E"); };
  function digUse(D){ return D.any||D.trainer||(D.poke&&wanted().length)||(D.energy&&needE())||(D.sup&&!hand.some(x=>x&&x.sub==="Supporter")); }
  function digDo(D){ const top=D.bottom?deck.slice(0,D.look):deck.slice(-D.look), got=[], take=c=>{ if(got.length>=D.k||!c||got.includes(c)) return; got.push(c); };
    if(D.any||D.trainer){ const pool=top.filter(c=>c&&(D.any||c.c==="T"||digPok(D,c))).sort((a,b)=>tVal(b)-tVal(a)); for(const c of pool) if(tVal(c)>0||D.any) take(c); for(const c of got){ deck.splice(deck.lastIndexOf(c),1); hand.push(c); } shuffleArr(deck,r); return got; }
    for(const n of wanted()) take(top.find(c=>c&&c.n===n&&digPok(D,c)));
    if(needE()) take(top.find(c=>digE(D,c)&&X.need.some(([t])=>t===c._etype))||top.find(c=>digE(D,c)));
    if(D.sup){ const sv=c=>!c||c.sub!=="Supporter"?-1:(c._S.draw?c._S.draw.n:0)+(c._S.search?5:0)+(c._S.accel?4:0); const b=top.filter(c=>sv(c)>=0).sort((a,b)=>sv(b)-sv(a))[0]; take(b); }
    const eN=()=>hand.filter(x=>x&&x.c==="E").length+got.filter(x=>x.c==="E").length;
    for(const c of top) if(digE(D,c)&&eN()<2) take(c);
    for(const c of top) if(digPok(D,c)&&X.lineIdx[c.n]!=null) take(c);
    for(const c of top) if(digPok(D,c)) take(c);
    for(const c of got){ deck.splice(deck.lastIndexOf(c),1); hand.push(c); } shuffleArr(deck,r); return got; }
  function tVal(c){ if(!c) return 0; const S=c._S||{}, w=wanted();
    if(c.c==="P") return w.includes(c.n)?10:0;
    if(c.c==="E") return needE()&&c.basicE?(X.need.some(([t])=>t===c._etype)?9:6):0;
    if(c.c!=="T") return 0; let v=0;
    if(S.search&&w.length) v=Math.max(v,8-(S.search.cost||0)-(S.search.coin?3:0));
    if(S.candy&&X.L===3&&!candyInHand()) v=Math.max(v,7);
    if(S.esearch&&needE()) v=Math.max(v,7);
    if(S.salv&&salvTarget()) v=Math.max(v,8);
    if(S.accel&&!S.accel.cond&&!S.accel.coin&&target()&&needLeft(target()).tot>0&&accOk(S.accel,target())) v=Math.max(v,7);
    if(S.dig) v=Math.max(v,3);
    if(c.sub==="Supporter"&&S.draw&&!hand.some(x=>x&&x.sub==="Supporter")) v=Math.max(v,2+S.draw.n/2);
    return v; }
  const tKind=(T,c)=>c&&(T.kinds.includes("any")||(c.c==="T"&&(T.kinds.includes("Trainer")||T.kinds.includes(c.sub))))&&(!T.name||c.n.includes(T.name));
  const tutorUse=T=>deck.some(c=>tKind(T,c)&&tVal(c)>0);
  function tutorDo(T){ const got=[]; for(let i=0;i<T.n;i++){ let b=null,bv=0; for(const c of deck) if(tKind(T,c)&&!got.includes(c)){ const v=tVal(c); if(v>bv){bv=v;b=c;} } if(!b) break; got.push(b); }
    for(const c of got) deck.splice(deck.indexOf(c),1); shuffleArr(deck,r); if(T.top) deck.push(...got); else hand.push(...got); return got; }
  const recOk=(R,c)=>c&&((R.p&&c.c==="P"&&wanted().includes(c.n)&&!(R.noRB&&c._prizes>1))||(R.e&&c.basicE&&needE()&&(!R.type||c._etype===R.type)))&&(!R.type||c.c!=="P"||(c.t||[]).includes(R.type));
  const recUse=R=>discard.some(c=>recOk(R,c));
  function recDo(R){ const got=[]; for(let i=0;i<R.n;i++){ const c=discard.find(x=>recOk(R,x)&&!got.includes(x)); if(!c) break; got.push(c); discard.splice(discard.indexOf(c),1); hand.push(c); } return got; }
  function salvTarget(){ for(const f of field){ const i=li(f.c); if(i<0||i>=X.L-1||f.ev===T) continue; const nx=deck.find(c=>c&&c.n===X.line[i+1]&&c.ev===f.c.n&&!c._sup); if(nx) return {f,nx}; } return null; }
  function salvDo(){ const st=salvTarget(); if(!st) return null; deck.splice(deck.indexOf(st.nx),1); shuffleArr(deck,r); const old=st.f.c; st.f.evF=st.f.c.n; st.f.c=st.nx; st.f.ev=T; evoAcc(st.f); return [old,st.nx]; }
  function eFetch(k){ const got=[]; k=Math.min(k,3); for(let i=0;i<k;i++){ let j=deck.findIndex(x=>x&&x.basicE&&X.need.some(([t])=>t===x._etype)); if(j<0) j=deck.findIndex(x=>x&&x.basicE); if(j<0) break; got.push(deck.splice(j,1)[0]); } hand.push(...got); if(got.length) shuffleArr(deck,r); return got; }
  function drawEff(D){
    const h0=hand.length;
    if(D.mode==="add") draw(D.n);
    else if(D.mode==="refill") draw(Math.max(0,D.n-hand.length));
    else if(D.mode==="discard"){ discard.push(...hand.splice(0)); draw(D.n); return hand.length; }
    else { deck.push(...hand.splice(0)); shuffleArr(deck,r); draw(D.n); return hand.length; }
    return hand.length-h0;
  }
  function supporter(t){
    const first1=t<2&&!X.second; // the player going first can't play a Supporter on turn 1 (wyjątki: Carmine, Team Rocket's Proton)
    let best=-1,bv=0; const want=wanted().length;
    hand.forEach((c,i)=>{ if(!c||c.c!=="T"||c.sub!=="Supporter") return; const S=c._S; let v=0; if(first1&&!S.firstOK) return;
      if(S.search&&S.search.cost&&hand.length-1<S.search.cost) return;
      if(S.last&&hand.filter(Boolean).length>1||S.amarys&&hand.length>2) return; /* seria 113 */
      if(S.salv&&salvTarget()) v=9;
      if(S.esearch&&needE()) v=Math.max(v,5);
      if(S.tutor&&tutorUse(S.tutor)) v=Math.max(v,5);
      if(S.recover&&recUse(S.recover)) v=Math.max(v,4);
      if(S.dig&&!(S.dig.notFirst&&t<2)&&digUse(S.dig)) v=Math.max(v,S.dig.any?6:5);
      if(S.search&&want) v=6+S.search.n;
      if(S.draw){ const D=S.draw; v=Math.max(v,D.mode==="add"?D.n:D.mode==="refill"?D.n-(hand.length-1):D.mode==="discard"?D.n-(hand.length-1)*0.9:D.n-(hand.length-1)*0.7); }
      if(S.accel&&!S.accel.self&&target()&&needLeft(target()).tot>0&&accOk(S.accel,target())&&!(S.accel.ends&&needLeft(target()).tot>S.accel.n+1)) v=Math.max(v,4+S.accel.n);
      if(v>bv){bv=v;best=i;} });
    if(best<0||bv<=0.5) return;
    const c=hand.splice(best,1)[0]; discard.push(c); const S=c._S; supT=t;
    if(S.search&&S.search.cost) payDiscard(S.search.cost,c);
    if(S.salv&&salvTarget()){ const ev=salvDo(); lg&&lg(`Zagrywasz Supportera ${nmB(c)}: ${nmB(ev[0])} od razu ewoluuje w ${nmB(ev[1])} prosto z talii.`); }
    else if(S.search&&want&&(!S.draw||6+S.search.n>=bv)){ fetchFrom(S.search); lg&&lg(`Zagrywasz Supportera ${nmB(c)} i ${gotTxt()}.`); if(S.esearch&&needE()){ const g=eFetch(1); if(g.length) lg&&lg(`Bierzesz też Energię: ${nmL(g)}.`); } }
    else if(S.esearch&&needE()&&!S.draw){ const g=eFetch(S.esearch); lg&&lg(`Zagrywasz Supportera ${nmB(c)} i bierzesz z talii: ${nmL(g)}.`); }
    else if(S.tutor&&tutorUse(S.tutor)&&!S.draw){ const g=tutorDo(S.tutor); lg&&lg(`Zagrywasz Supportera ${nmB(c)} i ${S.tutor.top?"kładziesz na wierzchu talii":"bierzesz z talii"}: ${nmL(g)}.`); }
    else if(S.recover&&recUse(S.recover)&&!S.draw){ const g=recDo(S.recover); lg&&lg(`Zagrywasz Supportera ${nmB(c)} i bierzesz z kupki odrzuconych: ${nmL(g)}.`); }
    else if(S.dig&&digUse(S.dig)&&!S.draw&&!S.accel){ const g=digDo(S.dig); lg&&lg(`Zagrywasz Supportera ${nmB(c)}, oglądasz ${S.dig.look} kart talii i ${g.length?"bierzesz: "+nmL(g):"nie znajdujesz nic potrzebnego"}.`); }
    else if(S.draw){ const sh=S.draw.mode==="shuffle"; const k=drawEff(S.draw); lg&&lg(`Zagrywasz Supportera ${nmB(c)}${sh?", tasujesz rękę do talii":""} i dobierasz ${k} ${plKart(k)}.`); }
    else if(S.accel){ accel(S.accel); lg&&lg(`Zagrywasz Supportera ${nmB(c)} i ${accTxt()}.`); if(S.accel.ends){ endT=t; lg&&lg(`Ta karta kończy Twoją turę – w tej turze już nie zaatakujesz.`); } }
  }
  function abilities(t){
    for(const f of field.slice()){ const S=f.c._S; if(f.used===t) continue;
      if(S.dig&&!S.dig.onPlay&&!S.dig.onEvo&&(!S.dig.active||f===field[0])&&digUse(S.dig)){ f.used=t; const g=digDo(S.dig); lg&&lg(`Zdolność ${nmB(f.c)}: oglądasz ${S.dig.look} kart talii i ${g.length?"bierzesz: "+nmL(g):"nie znajdujesz nic potrzebnego"}.`); }
      else if(S.tutor&&!S.tutor.onPlay&&!S.tutor.onEvo&&(!S.tutor.active||f===field[0])&&(!S.tutor.empty||!hand.length)&&tutorUse(S.tutor)){ f.used=t; const g=tutorDo(S.tutor); lg&&lg(`Zdolność ${nmB(f.c)}: ${S.tutor.top?"kładziesz na wierzchu talii":"bierzesz z talii"} ${nmL(g)}.`); }
      else if(S.esearch&&!S.search&&needE()){ f.used=t; const g=eFetch(S.esearch); lg&&lg(`Zdolność ${nmB(f.c)}: bierzesz z talii ${nmL(g)}.`); }
      else if(S.draw&&!S.draw.cond&&!S.draw.kod&&!S.draw.onPlay&&!S.draw.onEvo){ f.used=t; const k=drawEff(S.draw); lg&&lg(`Zdolność ${nmB(f.c)}: dobierasz ${k} ${plKart(k)}.`); if(S.draw.self){ const i=field.indexOf(f); if(i>0){ field.splice(i,1); deck.push(f.c); shuffleArr(deck,r);} } }
      else if(S.search&&!S.search.coin&&!S.search.onPlay&&!S.search.onEvo&&(!S.search.first||t===1)&&wanted().length&&(!S.search.need||f.e.length)){ f.used=t; fetchFrom(S.search); if(lastGot.length) lg&&lg(`Zdolność ${nmB(f.c)}: ${gotTxt()}.`); }
      else if(S.accel&&!S.accel.cond&&!S.accel.onPlay&&!S.accel.onEvo&&(!S.accel.self||li(f.c)>=0)){ const g=S.accel.self?f:target(); if(g&&needLeft(g).tot>0&&accOk(S.accel,g)){ f.used=t; if(accel(S.accel,g)) lg&&lg(`Zdolność ${nmB(f.c)}: ${accTxt()}.`); } }
    }
  }
  function evoAcc(f){ const Z=f.c._S||{};
    if(Z.draw&&Z.draw.onEvo&&!Z.draw.cond){ const k=drawEff(Z.draw); lg&&lg(`${nmB(f.c)} po ewolucji: dobierasz ${k} ${plKart(k)}.`); }
    else if(Z.search&&Z.search.onEvo&&wanted().length){ fetchFrom(Z.search); lg&&lg(`${nmB(f.c)} po ewolucji: ${gotTxt()}.`); }
    else if(Z.dig&&Z.dig.onEvo&&digUse(Z.dig)){ const g=digDo(Z.dig); lg&&lg(`${nmB(f.c)} po ewolucji: ${g.length?"bierzesz "+nmL(g):"nic potrzebnego"}.`); }
    else if(Z.tutor&&Z.tutor.onEvo&&tutorUse(Z.tutor)){ const g=tutorDo(Z.tutor); lg&&lg(`${nmB(f.c)} po ewolucji: bierzesz ${nmL(g)}.`); }
    const S=Z.accel; if(!S||!S.onEvo||S.cond) return; const g=S.self?f:target(); if(g&&needLeft(g).tot>0&&accel(S,g)) lg&&lg(`${nmB(f.c)} po ewolucji: ${accTxt()}.`); }
  function evolve(t){
    if(t<2) return;
    // Rare Candy: Basic -> Stage 2
    if(X.L===3){ const ci=hand.findIndex(c=>c&&c._S.candy), si=hand.findIndex(c=>c&&c.n===X.line[2]);
      const midReady=field.some(g=>g.c.n===X.line[1]&&g.in<t&&g.ev!==t);
      if(ci>=0&&si>=0&&!midReady){ const f=field.find(f=>f.c.n===X.line[0]&&f.in<t&&f.ev!==t); if(f){ const st=hand[si], cd=hand[ci]; hand.splice(Math.max(ci,si),1); hand.splice(Math.min(ci,si),1); discard.push(cd); lg&&lg(`Zagrywasz ${nmB(cd)}: ${nmB(f.c)} od razu ewoluuje w ${nmB(st)}, z pominięciem etapu pośredniego!`); f.c=st; f.ev=t; evoAcc(f); } } }
    for(let pass=0;pass<2;pass++) for(const f of field){ if(f.in>=t||f.ev===t) continue; const i=hand.findIndex(c=>c&&c.c==="P"&&c.ev===f.c.n&&(li(c)>=0||li(f.c)<0)); if(i>=0){ const nc=hand.splice(i,1)[0]; lg&&lg(`Ewoluujesz ${nmB(f.c)} w ${nmB(nc)}.`); f.c=nc; f.ev=t; evoAcc(f); } }
  }
  const snap=()=>{ if(!tr) return; tr.turns.push({T,hand:hand.slice(),field:field.map(f=>({c:f.c,e:f.e.slice()})),deck:deck.length,prizes:prizes.length,discard:discard.length,ev:tr.ev}); tr.ev=[]; };
  let T=0; bench(); field.forEach(f=>f.in=0); snap();
  let first=0, reason="";
  for(T=1;T<=SIM_T;T++){
    if(!deck.length){ lg&&lg("Talia się skończyła."); snap(); break; }
    draw(1); lg&&lg(hand[hand.length-1]?`Dobierasz kartę na początek tury: ${nmB(hand[hand.length-1])}.`:`Dobierasz kartę na początek tury: <b>puste miejsce</b> (talia ma mniej niż 60 kart, więc symulacja dolicza puste miejsca).`);
    if(lg&&T===1) lg(X.second?"To Twoja pierwsza tura, a rywal zaczął grę – więc możesz zagrać Supportera i zaatakować (ewoluować jeszcze nie wolno).":"To Twoja pierwsza tura, a zaczynasz grę – więc nie wolno Ci zagrać Supportera ani zaatakować.");
    bench(); items(); abilities(T); supporter(T); bench(); items(); abilities(T); evolve(T); items();
    const f=target(); if(f){ const nl=needLeft(f); if(nl.tot>0||nl.miss.length){ if(attachFrom(hand,f,null)){ attachedT=T; lg&&lg(`Przyczepiasz Energię ${eIcon(f.e[f.e.length-1])} do ${nmB(f.c)} (wolno raz na turę).`); } else if(lg){ const he=[...new Set(hand.filter(c=>c&&c.c==="E").map(c=>c._etype||"spec"))]; lg(he.length?`Chcesz przyczepić Energię do ${nmB(f.c)}, ale na ręce nie ma pasującej: potrzebna ${nl.miss.map(eIcon).join("")||"inna"}, a masz tylko ${he.map(t=>t==="spec"?"Energię specjalną":eIcon(t)).join(" ")}.`:`Chcesz przyczepić Energię do ${nmB(f.c)}, ale nie masz żadnej Energii na ręce.`); } } }
    evolve(T);
    if((T>=2||X.second)&&T!==endT&&canAttack()&&condOk(T)){ first=T;
      if(lg){ const ai=field.findIndex(f=>{ if(f.c.n!==X.star.n) return false; const nl=needLeft(f); return !nl.miss.length&&nl.tot<=0; });
        if(ai>0){ const a=field[0]; field[0]=field[ai]; field[ai]=a; lg(`Zamieniasz Pokémony: ${nmB(field[0].c)} idzie do walki jako Aktywny, a ${nmB(a.c)} wraca na Ławkę.`); } }
      lg&&lg(`<span class="patk">Atak!</span> ${nmB(X.star)} ma dość Energii i używa ataku „${esc(X.star._atk||"")}” ${X.dtxt}!`); snap(); break; }
    if(T===3){ const m=maxLine(); reason=m<0?"start":(!onField(X.star.n)?"evo":canAttack()?"hand":"energy"); }
    snap();
  }
  if(tr){ tr.first=first; tr.reason=first?"":(maxLine()<0?"start":(!onField(X.star.n)?"evo":canAttack()?"hand":"energy")); }
  const starCopies=list.filter(c=>c&&c.n===X.star.n).length;
  return {mull,first,reason,prized:starCopies&&prizes.filter(c=>c&&c.n===X.star.n).length===starCopies?1:0};
}
function traceGame(seed){ const D=deckInfo(); if(!D.star||!D.n) return null; const tr={turns:[],ev:[]}; playGame(deckList(),simCtx(D.star),rng32(seed),tr); return tr; }
function simT1(list,star,games,seed){ const X={...simCtx(star),second:true}, r=rng32((seed||20261122)+1); let n=0; for(let i=0;i<games;i++){ const o=playGame(list,X,r); if(o.first===1) n++; } return n/games; }
function simulate(list,star,games,seed){
  const X=simCtx(star), r=rng32(seed||20261122);
  const res={g:games,mull:0,by:[0,0,0,0,0,0],speed:0,fail:{start:0,evo:0,energy:0,hand:0},prized:0,failN:0};
  for(let i=0;i<games;i++){ const o=playGame(list,X,r); if(o.mull) res.mull++;
    if(o.first){ for(let t=o.first;t<=SIM_T;t++) res.by[t]++; res.speed+=SIM_T+1-o.first; }
    if(!o.first||o.first>3){ res.failN++; if(o.reason) res.fail[o.reason]++; }
    res.prized+=o.prized; }
  res.by=res.by.map(x=>x/games); res.speed/=games; res.mull/=games; res.prized/=games;
  return res;
}
function deckList(extra,removeKey){ // the deck as a 60-card list (empty slots = blank cards)
  // changes keep every other card in the same position, so tests with the same seed shuffle identically
  const list=[]; let hole=-1;
  for(const {c,q} of deckInfo().items){ for(let i=0;i<q;i++){ if(hole<0&&removeKey&&c.k===removeKey){ hole=list.length; list.push(null); continue; } list.push(c); } }
  while(list.length<60) list.push(null);
  if(extra) for(const [c,q] of extra) for(let i=0;i<q;i++){ if(hole>=0){ list[hole]=c; hole=-1; } else { const j=list.lastIndexOf(null); if(j>=0) list[j]=c; else list.push(c); } }
  return list;
}
const SIM={sig:null,res:null,job:0,what:{}};
function simBase(){ const D=deckInfo(); if(!D.star||!D.n) return null; if(SIM.sig===D.sig) return SIM.res; SIM.sig=D.sig; SIM.what={}; SIM.res=simulate(deckList(),D.star,2000); SIM.res.t1=simT1(deckList(),D.star,1000); return SIM.res; }
function simHtml(res,D){
  if(!D.star) return `<p class="hint">Wybierz gwiazdę talii, a policzę, jak szybko zaatakuje.</p>`;
  if(!res) return `<p class="hint">Liczę…</p>`;
  const bars=(res.t1!=null?`<div class="sbar" title="Gdy zaczyna rywal. Gdy Ty zaczynasz grę, w 1. turze nie wolno atakować."><span>w 1. turze*</span><i><b style="width:${Math.round(res.t1*100)}%"></b></i><em>${pct(res.t1)}</em></div>`:"")+[2,3,4].map(t=>`<div class="sbar"><span>do ${t}. tury</span><i><b style="width:${Math.round(res.by[t]*100)}%"></b></i><em>${pct(res.by[t])}</em></div>`).join("");
  const fails=Object.entries(res.fail).sort((a,b)=>b[1]-a[1]); const [fk,fv]=fails[0]||[]; const fShare=res.failN?fv/res.failN:0;
  const FAIL={start:[`nie ma na stole ${esc(D.line[0]||"")}`,`dodaj kopie ${esc(D.line[0]||"")} albo karty szukające Pokémonów`],evo:[`gwiazda nie zdążyła wyewoluować`,D.line.length>2?"dodaj Rare Candy i karty szukające Pokémonów":"dodaj karty szukające Pokémonów"],energy:["brakuje Energii","dodaj Energię albo karty, które ją przyczepiają"],hand:["nie udało się opróżnić ręki","mniej kart, których nie da się zagrać (druga Energia, drugi Supporter), a więcej takich jak Ultra Ball, które pozwalają odrzucać"]};
  const tip=res.failN&&fk&&fv?`<p class="simtip"><b>Najczęstszy kłopot:</b> ${FAIL[fk][0]} (${pct(fShare)} wolnych gier). <span>Podpowiedź: ${FAIL[fk][1]}.</span></p>`:"";
  return `<div class="simh"><b>Symulacja 2000 gier</b><small>Gwiazda ${esc(D.star.n)} atakuje „${esc(D.star._atk||"")}” ${dmgTxt(D.star)}${atkCondNote(D.star)} (gdy zaczynasz grę)</small></div>${bars}${tip}<button class="btn primary play-btn" type="button" data-play>Zobacz próbną grę</button>`
    +(res.t1!=null?`<p class="hint" style="font-size:11.5px">* W 1. turze może zaatakować tylko gracz, który jest drugi – ten wynik liczę dla takiej sytuacji. Pozostałe: gdy zaczynasz grę.</p>`:"")+(res.prized>=0.01?`<p class="hint" style="font-size:12px">Wszystkie kopie gwiazdy trafiają do nagród w ${pct(res.prized)} gier${(D.qn[D.star.n]||0)<3?" – warto mieć więcej kopii":""}.</p>`:"")
    +(D.n<60?`<p class="hint" style="font-size:11.5px">Puste miejsca do 60 liczę jako karty, które nic nie robią.</p>`:"");
}
let simT=null;
function paintSim(){
  const D=deckInfo(); const boxes=document.querySelectorAll(".simbox");
  if(!D.star||!D.n){ boxes.forEach(b=>b.innerHTML=simHtml(null,D)); return; }
  if(SIM.sig===D.sig&&SIM.res){ boxes.forEach(b=>b.innerHTML=simHtml(SIM.res,D)); paintMini(); return; }
  boxes.forEach(b=>b.innerHTML=simHtml(null,D));
  clearTimeout(simT); simT=setTimeout(()=>{ simBase(); const D2=deckInfo(); document.querySelectorAll(".simbox").forEach(b=>b.innerHTML=simHtml(SIM.res,D2)); paintMini(); },60);
}
/* what-if: how much faster the star attacks with extra copies of a card */
function whatIf(c,q){
  const D=deckInfo(); if(!D.star) return null; const key=c.k+"x"+q; if(SIM.what[key]!=null) return SIM.what[key];
  if(D.n>=60) return null;
  if(!SIM.baseW||SIM.baseW.sig!==D.sig) SIM.baseW={sig:D.sig,res:simulate(deckList(),D.star,1200,777)};
  const base=SIM.baseW.res; let list=deckList();
  let k=0; for(let i=list.length-1;i>=0&&k<q;i--) if(list[i]===null){ list[i]=c; k++; }
  const res=simulate(list,D.star,1200,777); const d=res.speed-base.speed; const d3=res.by[3]-base.by[3];
  return SIM.what[key]={d,d3};
}
function runWhatIfs(rows,done){
  const job=++SIM.job; let i=0;
  const step=()=>{ if(job!==SIM.job) return; const t0=performance.now();
    while(i<rows.length&&performance.now()-t0<40){ const r=rows[i++]; r.sim=whatIf(r.c,r.q||recQty(r.c,deckInfo())); }
    if(i<rows.length) setTimeout(step,0); else done(); };
  setTimeout(step,20);
}
const simBadge=s=>!s?"":s.d3>=0.02?`<span class="simd up">⚡ ${pct(s.d3).replace(/^/,"+")} atak do 3. tury</span>`:s.d3<=-0.04?`<span class="simd down">nie pomaga gwieździe</span>`:"";

/* ---------- deck analyses ---------- */
const TYPE_PLURAL={Grass:"trawiaste",Fire:"ogniste",Water:"wodne",Lightning:"elektryczne",Psychic:"psychiczne",Fighting:"walczące",Darkness:"mroczne",Metal:"metalowe",Dragon:"smocze",Colorless:"bezbarwne"};
function analysesHtml(D){
  if(!D.star||!D.n) return "";
  const out=[];
  // 1. one-hit power vs the format's ex / Mega
  const dmg=starDmg(D.star); if(dmg&&FMT_EX_HP.length){ const k=FMT_EX_HP.filter(h=>h<=dmg).length/FMT_EX_HP.length;
    out.push(`<div class="an"><b>Siła ciosu</b><span>Atak za ${dmg}${atkCondNote(D.star)} pokonuje jednym ciosem <b>${pct(k)}</b> Pokémonów ex i Mega w tym formacie${dmg*2>=330?" (a z Słabością prawie wszystkie)":""}.</span></div>`); }
  // 2. weakness concentration
  const wk={}; let pw=0; for(const {c,q} of D.items) if(c.c==="P"){ pw+=q*c._prizes; for(const w of c.w||[]) wk[w.type]=(wk[w.type]||0)+q*c._prizes; }
  const topW=Object.entries(wk).sort((a,b)=>b[1]-a[1])[0];
  if(topW&&pw){ const share=topW[1]/pw; out.push(`<div class="an ${share>=0.7?"warn":""}"><b>Słabość</b><span>${share>=0.7?"Uwaga: ":""}${share>=0.99?"Wszystkie Twoje Pokémony mają":pct(share)+" Twoich Pokémonów (licząc ich wartość w nagrodach) ma"} Słabość ${eIcon(topW[0])} ${esc(TYPE_PL[topW[0]]||topW[0])}. ${TYPE_PLURAL[topW[0]]?`Pokémony ${TYPE_PLURAL[topW[0]]} rywala`:"Takie Pokémony rywala"} zadadzą im podwójne obrażenia.</span></div>`); }
  // 3. prize race
  const big=D.items.filter(i=>i.c.c==="P"&&i.c._prizes>1), m3=D.items.some(i=>i.c.c==="P"&&i.c._prizes===3);
  if(big.length) out.push(`<div class="an"><b>Nagrody</b><span>${m3?"Za pokonanie Mega rywal bierze 3 nagrody – wystarczą mu 2 takie ciosy, by wygrać.":"Za pokonanie Pokémona ex rywal bierze 2 nagrody – wystarczą mu 3 takie ciosy."} Warto mieć też Pokémony bez „ex”, za które rywal bierze tylko 1 nagrodę.</span></div>`);
  // 4. retreat
  if(D.rcN){ const rc=D.rc/D.rcN; if(rc>=2&&D.roles.switch<2) out.push(`<div class="an warn"><b>Ucieczka</b><span>Twoje Pokémony są ciężkie (średnio ${rc.toFixed(1)} Energii, żeby uciec), a kart zamiany masz ${D.roles.switch}. Dodaj Switch albo coś podobnego.</span></div>`); }
  return out.length?`<div class="ans">${out.join("")}</div>`:"";
}

/* ---------- statistics block ---------- */
function statsHtml(D,compact){
  if(!DECK||!D.n) return `<div class="dempty" style="padding:8px">Statystyki pojawią się, gdy dodasz karty.</div>`;
  const N=Math.max(60,D.n), mull=1-pAtLeast1(N,D.basics,7);
  const lineBasic=D.line.length?(D.qn[D.line[0]]||0):0;
  const rows=[];
  const r=(lbl,val,ok,hint)=>rows.push(`<div class="srow ${ok===true?"good":ok===false?"warn":""}"><span>${lbl}${hint?`<small>${hint}</small>`:""}</span><b>${val}</b></div>`);
  r("Pokémon Basic na start",pct(1-mull),mull<=0.15,`szansa na mulligan ${pct(mull)}`);
  if(D.star&&lineBasic) r(`${esc(D.line[0])} na ręce na start`,pct(pAtLeast1(N,lineBasic,7)),pAtLeast1(N,lineBasic,7)>=0.4,`${lineBasic} ${plN(lineBasic,"kopia","kopie","kopii")} w talii`);
  r("Supporter w 1. turze",pct(pAtLeast1(N,D.sup,8)),pAtLeast1(N,D.sup,8)>=0.75,`${D.sup} Supporterów`);
  r("Energia na start",pct(pAtLeast1(N,D.E,7)),pAtLeast1(N,D.E,7)>=0.6,`${D.E} kart Energii`);
  if(!compact){
    if(D.hpN) r("Średnie PŻ Pokémonów",Math.round(D.hp/D.hpN),null);
    if(D.rcN) r("Średni koszt ucieczki",(D.rc/D.rcN).toFixed(1),D.rc/D.rcN<=2,"ile Energii, by zejść na Ławkę");
    r("Pokémony ex / Mega",`${D.ex} / ${D.mega}`,null,"rywal bierze za nie 2 / 3 nagrody");
    r("Item / Supporter / Narzędzie / Stadion",`${D.items_} / ${D.sup} / ${D.tools} / ${D.stad}`,null);
  }
  let h=(D.n<60?`<p class="hint" style="font-size:11.5px">Szanse liczone dla pełnej talii 60 kart.</p>`:"")+`<div class="stats">${rows.join("")}</div>`;
  const types=[...new Set([...D.needTypes.slice(0,3),...Object.keys(D.eType)])];
  if(types.length){ h+=`<div class="ebars">`+types.map(t=>{const have=D.eType[t]||0,need=D.needs[t]||0;return `<span class="eb" title="${esc(TYPE_PL[t]||t)}">${eIcon(t)}<b>${have}</b><small>${need?"w kosztach ataków: "+need:"nie używasz w atakach"}</small></span>`}).join("")+`</div>`; }
  h+=`<div class="roles">`+ROLES.filter(x=>x.min>0||D.roles[x.id]).map(x=>{const v=D.roles[x.id],ok=x.min?v>=x.min:true;return `<span class="role ${ok?"good":"warn"}">${ok?"✓":"!"} ${x.pl}: <b>${v}</b>${x.min?` (min. ${x.min})`:""}</span>`}).join("")
   +`<span class="role ${D.E>=D.eTarget-1&&D.E<=D.eTarget+2?"good":"warn"}">${D.E>=D.eTarget-1&&D.E<=D.eTarget+2?"✓":"!"} Energia: <b>${D.E}</b> (zalecane ~${D.eTarget})</span></div>`;
  return h;
}

