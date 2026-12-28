/* ---------- wizard ---------- */
const plMiejsc=n=>{const d=n%10,dd=n%100; return n===1?"Zostało <b>1</b> miejsce":(d>=2&&d<=4&&!(dd>=12&&dd<=14))?`Zostały <b>${n}</b> miejsca`:`Zostało <b>${n}</b> miejsc`;};
const plKart=n=>{const d=n%10,dd=n%100; return n===1?"kartę":(d>=2&&d<=4&&!(dd>=12&&dd<=14))?"karty":"kart";};
const WIZ={open:false,step:0,q:"",type:"",sq:""};
const STEPS=["Gwiazda talii","Ewolucja","Pomocnicy","Trenerzy","Energia","Sprawdź i dokończ"];
function sgItem(r,D){
  const c=r.c, p=PRINTS[bestPrint(c)], haveN=D.qn[c.n]||0, have=r.byName?haveN:deckQtyByKey(c.k), q=r.q?clamp(r.q,1,c.basicE?99:Math.max(1,4-haveN)):recQty(c,D);
  const sub=c.c==="P"?`${c.stage||""}${c.hp?" · "+c.hp+" PŻ":""}${c._dmg?" · atak do "+c._dmg:""}`:(c.c==="T"?c.sub:(c.basicE?"Energia podstawowa":"Energia specjalna"));
  return `<div class="sg" data-sgk="${c.k}"><button class="mini" type="button" data-open="${p.id}" style="${bg(p,"t")}" aria-label="Podgląd ${esc(c.n)}"></button>
/* @if pages */
  <div class="sgt"><b>${c.c==="P"?`<span class="sgty">${(c.t||[]).map(eIcon).join("")}</span>`:""}${esc(c.n)}${pgWarn(c)}</b>${c.ace?` <span class="acet">ACE</span>`:""}<small>${esc(sub)}${r.ver?` · <span class="ver">${esc(r.ver)}</span>`:""}</small>${r.why&&r.why.length?`<span class="why">${r.why.slice(0,2).map(fmt).join(" · ")}</span>`:""}<span class="simslot">${simBadge(r.sim)}</span></div>
/* @else */
  <div class="sgt"><b>${c.c==="P"?`<span class="sgty">${(c.t||[]).map(eIcon).join("")}</span>`:""}${esc(c.n)}</b>${c.ace?` <span class="acet">ACE</span>`:""}<small>${esc(sub)}${r.ver?` · <span class="ver">${esc(r.ver)}</span>`:""}</small>${r.why&&r.why.length?`<span class="why">${r.why.slice(0,2).map(fmt).join(" · ")}</span>`:""}<span class="simslot">${simBadge(r.sim)}</span></div>
/* @endif */
  <div class="sgq"><button class="btn sgsub" type="button" data-wsub="${c.k}" aria-label="Zabierz 1× ${esc(c.n)} z talii"${have?"":" disabled"}>−</button><b class="sgn${have?"":" zero"}" title="w talii" aria-label="w talii ${have}">${have}</b>${/* fixed slots: − | count | + | +N – buttons never move between clicks */""}${!c.basicE&&haveN>=4?(have?`<span class="okc">✓</span>`:`<span class="okc lim" title="Masz już 4 karty ${esc(c.n)} w innych wersjach">limit</span>`):`<button class="btn sgadd sgone${q>1?"":" primary"}" type="button" data-wadd="${c.k}" data-q="1" aria-label="Dodaj 1× ${esc(c.n)}">+</button>`}${q>1&&(c.basicE||haveN<4)?`<button class="btn primary sgadd sgmany" type="button" data-wadd="${c.k}" data-q="${q}" aria-label="Dodaj ${q}× ${esc(c.n)}">+${q}</button>`:`<span class="sgmany ph" aria-hidden="true"></span>`}</div></div>`;
}
function inDeckHtml(D,filter){
  const seen=new Set(), rows=[];
  for(const it of D.items.slice().sort((a,b)=>(D.qn[b.c.n]||0)-(D.qn[a.c.n]||0)||a.c.n.localeCompare(b.c.n))){ const c=it.c; if(seen.has(c.n)||!filter(c)) continue; seen.add(c.n); rows.push(c); }
  if(!rows.length) return "";
  const n=rows.reduce((k,c)=>k+(D.qn[c.n]||0),0);
  return `<details class="stage indeck" open><summary class="sth"><b>W Twojej talii</b><span class="okc">${n} ${plKart(n)}</span></summary><p class="hint" style="margin:4px 0">Przyciskiem − zabierzesz kartę z talii, przyciskiem + dodasz kolejną.</p>${rows.map(c=>sgItem({c,why:[],q:1,byName:true},D)).join("")}</details>`;
}
function fullDeckHtml(D){
  if(!D.n) return "";
  const seen=new Set(), groups={P:[],T:[],E:[]};
  for(const it of D.items){ const c=it.c; if(seen.has(c.n)) continue; seen.add(c.n); groups[c.c].push(c); }
  const lbl={P:"Pokémony",T:"Trenerzy",E:"Energia"};
  let h=`<details class="stage indeck" open><summary class="sth"><b>Cała Twoja talia</b><span class="okc">${D.n}/60</span></summary>`;
  for(const g of ["P","T","E"]){ const arr=groups[g].sort((a,b)=>(D.qn[b.n]||0)-(D.qn[a.n]||0)||a.n.localeCompare(b.n)); if(!arr.length) continue;
    h+=`<div class="dsec" style="padding-left:6px"><span>${lbl[g]}</span><span>${D[g]}</span></div>`+arr.map(c=>sgItem({c,why:[],q:1,byName:true},D)).join(""); }
  return h+`</details>`;
}
const STG_PL=["Basic","Stage 1","Stage 2"];
function evoVers(nm,refs){ const newest=c=>Math.max(...c.p.map(id=>SETS[PRINTS[id].s].o||0)), same=c=>inSets(c,refs);
  return (NAME2C[nm]||[]).slice().sort((a,b)=>hasReal(b)-hasReal(a)||same(b)-same(a)||(b.ab?1:0)-(a.ab?1:0)||newest(b)-newest(a)||(b.hp||0)-(a.hp||0)); }
function evoCard(nm,D,refs){ let best=null,bq=0; for(const it of D.items) if(it.c.n===nm&&it.q>bq){ best=it.c; bq=it.q; } return best||evoVers(nm,refs)[0]||null; }
// every evolution family in the deck (star first), with simple checks instead of a fixed template
function evoLines(D,mode){
  const pk=D.items.filter(it=>it.c.c==="P").map(it=>it.c), evFrom=new Set(pk.map(c=>c.ev).filter(Boolean));
  const fams=[], byBase={};
  const add=(top,star)=>{ const L=lineOf(top); let f=byBase[L[0]]; if(!f){ f=byBase[L[0]]={st:[[],[],[]],star:false,L}; fams.push(f); }
    if(star){ f.star=true; f.L=L; } L.forEach((n,i)=>{ if(i<3&&!f.st[i].includes(n)) f.st[i].push(n); }); };
  add(D.star,true);
  for(const c of pk) if(c.ev&&!evFrom.has(c.n)) add(c,false);
  const q=n=>D.qn[n]||0, sum=a=>a.reduce((s,n)=>s+q(n),0);
  const rcC=NAME2C["Rare Candy"]&&NAME2C["Rare Candy"][0], rc0=q("Rare Candy");
  const fix={}, put=(c,n)=>{ if(!c||n<=0) return; const room=c.basicE?n:Math.max(0,4-q(c.n)-(fix[c.k]||0)); n=Math.min(n,room); if(n>0) fix[c.k]=(fix[c.k]||0)+n; return n; };
  let rcNeed=0, html="";
  const refs=setsOf(D.star);
  const order=mode==="star"?fams.filter(f=>f.star):fams.filter(f=>!f.star&&f.st[1].length).sort((a,b)=>sum(b.st.flat())-sum(a.st.flat()));
  for(const f of order){
    const depth=f.st[2].length?3:f.st[1].length?2:1, s=f.st.map(sum), names=f.st.map(a=>a.join(" / "));
    const cards={}; f.st.flat().forEach(n=>cards[n]=evoCard(n,D,refs));
    const issues=[], tip=[];
    if(f.star&&q(D.star.n)===0){
      const plan=depth===3?[4,2,3]:depth===2?[4,3]:[4];
      f.L.forEach((n,i)=>put(cards[n],plan[i]-q(n)));
      if(depth===3) rcNeed=Math.max(rcNeed,4-rc0);
      tip.push(depth===3?"Na start proponuję 4 – 2 – 3 i 4 Rare Candy. Potem możesz to zmienić.":depth===2?"Na start proponuję 4 – 3.":"Na start proponuję 4 sztuki – wtedy częściej trafisz ją na rękę.");
    } else if(depth>1){
      const top=Math.max(s[1],s[2]);
      if(s[0]===0){ issues.push(`Brakuje ${names[0]} (Basic). Bez niego ${names[depth-1]} nie wejdzie do gry.`); put(cards[f.st[0][0]],Math.max(top,2)); }
      else if(s[0]<top){ issues.push(`Za mało ${names[0]}: masz ${s[0]}, a ewolucji ${top}. Basic powinno być co najmniej tyle, ile ewolucji.`); put(cards[f.st[0][0]],top-s[0]); }
      if(depth===3&&s[2]>0&&s[1]+rc0<s[2]){
        const d=s[2]-s[1]-rc0;
        if(s[1]===0&&rc0===0) issues.push(`${names[2]} potrzebuje ${names[1]} albo Rare Candy – nie masz żadnej z tych kart.`);
        else issues.push(`Masz ${s[2]}× ${names[2]}, ale tylko ${s[1]}× ${names[1]}${rc0?` i ${rc0}× Rare Candy`:""} – część z nich nie zdąży ewoluować.`);
        const a1=f.st[1].length===1?(put(cards[f.st[1][0]],d)||0):0;
        if(d-a1>0) rcNeed=Math.max(rcNeed,d-a1);
      }
    } else if(f.star&&q(D.star.n)<3) tip.push(`Masz tylko ${q(D.star.n)}× ${esc(D.star.n)}. Zwykle gra się 3–4, żeby szybko trafić gwiazdę na rękę.`);
    const ok=!issues.length; if(mode!=="star"&&ok) continue;
    const head=depth===1?`${esc(names[0])} · Basic`:f.st.slice(0,depth).map(a=>a.map(esc).join(" / ")).join(" → ");
    html+=`<div class="stage evl"><div class="sth"><b>${f.star?"⭐ ":""}${head}</b>${f.star&&q(D.star.n)===0?`<span class="wc">jeszcze nie w talii</span>`:ok?`<span class="okc">✓ w porządku</span>`:`<span class="wc">do poprawy</span>`}</div>`;
    html+=issues.map(t=>`<p class="evwarn">⚠ ${esc(t)}</p>`).join("")+tip.map(t=>`<p class="hint" style="margin:0 0 4px">${t}</p>`).join("");
    const alts=[];
    f.st.forEach((arr,i)=>arr.forEach(n=>{ const c=cards[n];
      if(!c){ html+=`<p class="hint">${esc(n)} – tej karty nie ma w Standardzie.</p>`; return; }
      const pr=PRINTS[bestPrint(c)], star=c.n===D.star.n;
      html+=sgItem({c,byName:true,q:fix[c.k]||1,why:star?["gwiazda talii"]:[],ver:`${SETS[pr.s].c} ${pr.n}`},D);
      if(q(n)<4) evoVers(n,refs).filter(v=>v.k!==c.k).slice(0,3).forEach(v=>alts.push(v)); }));
    if(mode==="star"&&alts.length) html+=`<details class="evalt"><summary>Inne wersje tych kart (${alts.length})</summary>${alts.map(v=>{const pr=PRINTS[bestPrint(v)];return sgItem({c:v,q:1,why:v.ab?["Umiejętność: "+v.ab[0].n]:[],ver:`${SETS[pr.s].c} ${pr.n}`},D)}).join("")}</details>`;
    html+=`</div>`;
  }
  if(rcC&&(mode==="star"?order[0].st[2].length:rcNeed>0)){ put(rcC,rcNeed);
    html+=`<div class="stage"><div class="sth"><b>Rare Candy</b>${rc0?`<span class="okc">w talii ${rc0}</span>`:""}</div>${sgItem({c:rcC,q:fix[rcC.k]||1,why:["pozwala położyć Stage 2 od razu na Basic, z pominięciem Stage 1"]},D)}</div>`; }
  return {html,fix:Object.entries(fix).filter(x=>x[1]>0)};
}
function atkPickHtml(D,multi){
/* @if kreator2 */
  const st=D.star, base=BYKEY[st.k]; if(!base||!base._atks||base._atks.length<(multi?2:1)) return ""; /* gwiazda mogła być usuniętą własną kartą */
/* @else */
  const st=D.star, base=BYKEY[st.k]; if(!base._atks||base._atks.length<(multi?2:1)) return "";
/* @endif */
  const row=a=>{ const on=a.n===st._atk; const extra=a.bonus?(COND_PL[a.cond]?` · <b>${a.eff}</b> ${COND_PL[a.cond]}, inaczej ${a.base}`:` · +${a.bonus} tylko w szczególnej sytuacji`):"";
    return `<button type="button" class="atkopt" data-watk="${esc(a.n)}" aria-pressed="${on}"><span class="ac">${(base.at.find(x=>x.n===a.n).cost||[]).map(eIcon).join("")||"–"}</span><span class="an2"><b>${esc(a.n)}</b><small>${a.times?a.base+"× (zależy od opisu)":a.base||a.bonus?(a.base||0)+(a.bonus?"+":""):"obrażenia zależą od opisu"}${extra}</small></span>${on?'<span class="okc">główny ✓</span>':""}</button>`; };
  return `<div class="stage"><div class="sth"><b>Główny atak gwiazdy</b><span class="hint">kliknij, żeby zmienić</span></div>${base._atks.map(row).join("")}${COND_PL[st._acond]?`<p class="hint" style="margin:6px 0 0">Ten atak ma warunek: działa najmocniej ${COND_PL[st._acond]}. Symulacja próbuje go spełnić – np. zagrywa wszystkie karty z ręki, zanim zaatakuje.</p>`:""}</div>`;
}
function wizAsk(){
  $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="ioTitle" style="font-family:var(--f-display);margin:0;font-size:26px">Kreator talii</h2><p style="margin:0">Co chcesz zrobić?</p><div class="wask"><button class="btn primary" type="button" id="wkEdit"><b>Popraw obecną talię</b><small>${esc(DECK.name)} · ${deckInfo().n}/60</small></button><button class="btn" type="button" id="wkNew"><b>Zbuduj nową talię</b><small>obecna zostanie zapisana</small></button></div>`;
  openIo(); $("#wkEdit").focus();
  $("#wkEdit").onclick=()=>{ closeModal("#ioModal"); openWiz(); };
  $("#wkNew").onclick=()=>{ closeModal("#ioModal"); snap("nowa talia"); newDeck(nextDeckName()); deckSwitched(); openWiz(0); };
}
function openWiz(step){
  WIZ.open=true; const D=deckInfo();
  WIZ.step=step!=null?step:(!DECK||!D.star||D.n<12?0:D.n<60?3:5);
  if($("#wizModal").hidden) lastFocus=document.activeElement;
  $("#wizModal").hidden=false; document.body.classList.add("modal-open"); renderWiz(); $("#wBox .mclose").focus();
}
const SQ_CFG={2:{f:c=>c.c==="P",ph:"Szukaj innego Pokémona…"},3:{f:c=>c.c==="T",ph:"Szukaj innego Trenera…"},4:{f:c=>c.c==="E",ph:"Szukaj Energii…"},5:{f:()=>true,ph:"Szukaj dowolnej karty…"}};
function normQ(x){ return (x||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/ł/g,"l"); }
function wizSearch(D,st){
  const cfg=SQ_CFG[st]; if(!cfg) return "";
  let h=`<div class="wsearch"><input id="wsq" type="search" placeholder="${cfg.ph}" value="${esc(WIZ.sq)}" aria-label="${cfg.ph}" autocomplete="off"></div>`;
  const q=normQ(WIZ.sq.trim()); if(q.length<2) return h;
  const sc=new Map(scoreAll(D).map(r=>[r.c,r]));
  const res=[];
  for(const c of CARDS){ if(!cfg.f(c)) continue; if(!(normQ(c.n).includes(q)||normQ(PL["@"+c.n]).includes(q))) continue; res.push(sc.get(c)||{c,s:-999,why:[]}); }
  res.sort((a,b)=>b.s-a.s||a.c.n.localeCompare(b.c.n));
  // different cards with the same name are shown separately (3 Inkay = 3 rows); only big groups (30 Pikachu) are trimmed to the best 3
  const PER=3, per=c=>c.c==="P"?PER:1, grp=c=>c.n+"|"+(c.c==="P"?tsig(c):""), cntG={}, shownG={}; /* Trainers/Energy with one name are one card */ for(const x of res) cntG[grp(x.c)]=(cntG[grp(x.c)]||0)+1;
  const done=new Set(), uniq=res.filter(x=>{ const g=grp(x.c); shownG[g]=(shownG[g]||0)+1; return shownG[g]<=per(x.c); }).map(x=>{
    if((NAME2C[x.c.n]||[]).length<2) return x; // only one card with this name: no version label needed
    const g=grp(x.c), n=cntG[g]-per(x.c); let ver=verOf(x.c);
    if(n>0&&!done.has(g)){ done.add(g); ver+=` (+${n} ${n===1?"inna wersja":(n%10>=2&&n%10<=4&&(n%100<12||n%100>14))?"inne wersje":"innych wersji"})`; }
    return {...x,ver}; });
  h+=`<div class="stage"><div class="sth"><b>Wyniki wyszukiwania</b><span class="hint">${uniq.length>30?"pierwsze 30 z "+uniq.length:uniq.length}</span></div>`
    +(uniq.slice(0,30).map(x=>sgItem(x.s<0&&x.s>-999?{...x,why:["mało pasuje do tej talii"]}:x,D)).join("")||`<p class="hint">Nic nie znaleziono. Spróbuj innej nazwy (po angielsku albo po polsku).</p>`)+`</div>`;
  h+=evoLineHtml(uniq,sc,D);
  return h+fullDeckHtml(D);
}
const sqOn=()=>normQ(WIZ.sq.trim()).length>=2;
const verOf=c=>{ const pr=PRINTS[bestPrint(c)]; return `${SETS[pr.s].c} ${pr.n}`; };
const tsig=c=>(c.t||[]).join("/");
/* search hit is a Basic or an evolution → also offer the rest of its evolution line */
function evoLineHtml(uniq,sc,D){
  const hits=uniq.filter(x=>x.c.c==="P").slice(0,6); if(!hits.length) return "";
  const shown=new Set(uniq.map(x=>x.c.n+"|"+tsig(x.c))), rel=new Map();
  const add=(nm,kind,other,S)=>{
    const groups={}; for(const c of NAME2C[nm]||[]) (groups[tsig(c)]=groups[tsig(c)]||[]).push(c);
    for(const [ts,vs] of Object.entries(groups)){ const key=nm+"|"+ts; if(shown.has(key)) continue;
      let e=rel.get(key); if(!e){ const r=vs.map(c=>sc.get(c)||{c,s:-999,why:[]}).sort((a,b)=>hasReal(b.c)-hasReal(a.c)||inSets(b.c,S)-inSets(a.c,S)||b.s-a.s||(b.c.hp||0)-(a.c.hp||0))[0]; e={...r,kind,others:[],same:inSets(r.c,S),ver:vs.length>1||(NAME2C[nm]||[]).length>1?verOf(r.c):""}; rel.set(key,e); }
      if(!e.others.includes(other)) e.others.push(other); } };
  for(const {c} of hits){
    let x=c, g=0; while(x.ev&&g++<3){ const nm=x.ev; add(nm,"up",x.n,setsOf(x)); x=(NAME2C[nm]||[])[0]; if(!x) break; }
    const down=(n,d,S)=>{ if(d>2) return; for(const k of new Set((EVO_TO[n]||[]).map(k=>k.n))){ add(k,"down",n,S); down(k,d+1,S); } };
    down(c.n,1,setsOf(c));
  }
  if(!rel.size) return "";
  const rows=[...rel.values()].slice(0,14).map(e=>({...e,why:[(e.kind==="up"?"z niego ewoluuje: ":"ewoluuje z: ")+e.others.join(", ")].concat(e.same?["z tego samego dodatku"]:[])}));
  return `<div class="stage"><div class="sth"><b>Z tej samej linii ewolucji</b><span class="hint">${rows.length}</span></div><p class="hint" style="margin:4px 0">Żeby zagrać ewolucję, potrzebujesz też Pokémona, z którego ewoluuje.</p>${rows.map(x=>sgItem(x,D)).join("")}</div>`;
}
function energyPlan(D){
  const tgt=D.eTarget; let types=D.needTypes.filter((t,i)=>i===0||(D.star&&D.star._need[t])||(D.needs[t]||0)>=4).slice(0,3);
  if(!types.length) types=[D.ptypes[0]||(Object.keys(D.eType)[0])||"Fighting"]; // only {C} costs: any Energy works
  const w={}; if(D.star) for(const [t,v] of Object.entries(D.star._need)) w[t]=(w[t]||0)+v*3; for(const t of types) w[t]=(w[t]||0)+(D.needs[t]||0);
  const tot=types.reduce((n,t)=>n+(w[t]||0),0)||1;
  const plan={}; let left=tgt-D.specE; types.forEach((t,i)=>{ const v=i===types.length-1?left:Math.max(1,Math.round((tgt-D.specE)*(w[t]||0)/tot)); plan[t]=Math.max(0,v); left-=v; });
  return {tgt,types,plan};
}
function autoFill(){
  if(!DECK) return; let guard=0, added=0;
  const D0=deckInfo(); if(!D0.star) return;
  const ep=energyPlan(D0); const eLeft=()=>{ const D=deckInfo(); return Math.max(0,ep.tgt-D.E); };
  const room=()=>60-deckInfo().n-eLeft();
  const put=(c,q)=>{ q=Math.min(q,room()); if(q<=0) return 0; const a=addQty(c,q,true); added+=a; return a; };
  // 1. the star's evolution line (+ Rare Candy for Stage 2)
  const L=D0.line, st1=L.length===3&&(NAME2C[L[1]]||[]).some(c=>c.ab&&c.ab.length); // Stage 1 with an Ability (e.g. Drakloak) is played as 4, Rare Candy barely
  const plan=L.length===3?(st1?[4,4,3]:[4,2,3]):L.length===2?[4,3]:[4]; const planQ=Object.fromEntries(L.map((n,i)=>[n,plan[i]]));
  for(let i=L.length-1;i>=0;i--){ const nm=L[i], S=lineRefSets(deckInfo(),i); const v=i===L.length-1&&D0.star.n===nm?D0.star:(NAME2C[nm]||[]).slice().sort((a,b)=>hasReal(b)-hasReal(a)||inSets(b,S)-inSets(a,S)||(b.ab?1:0)-(a.ab?1:0)||(b.hp||0)-(a.hp||0))[0]; if(v) put(v,plan[i]-(deckInfo().qn[nm]||0)); }
  if(L.length===3){ const rc=NAME2C["Rare Candy"]&&NAME2C["Rare Candy"][0]; if(rc) put(rc,(st1?1:2)-(deckInfo().qn["Rare Candy"]||0)); }
  // 2. trainers that cover the basic jobs (draw, search, switch, gust, recover)
  for(const R of ROLES.filter(x=>x.min>0)){ let g=0; while(deckInfo().roles[R.id]<R.min&&room()>0&&g++<6){ const D=deckInfo(); const r=ranked(D,c=>c.c==="T"&&c._roles.includes(R.id)&&(D.qn[c.n]||0)<(STAPLE_Q[c.n]||(c.ace?1:4)),1)[0]; if(!r) break; if(!put(r.c,Math.min(recQty(r.c,D),R.min-D.roles[R.id]+(R.id==="draw"?1:0)))) break; } }
  // 3. up to two helper Pokémon
  for(const r of ranked(deckInfo(),c=>c.c==="P"&&c.stage==="Basic"&&!c.mega&&!D0.line.includes(c.n)&&(c._roles.length>0||STAPLE[c.n]>=16),3)) if(r.s>=40) put(r.c,STAPLE_Q[r.c.n]||(r.c.ex?1:2));
  // 3b. enough Basic Pokémon to avoid mulligans
  // only useful Basics (line, helpers, popular support) – no random filler Pokémon
  for(let g2=0;deckInfo().basics<9&&room()>0&&g2<6;g2++){ const D=deckInfo(); const r=ranked(D,c=>c.c==="P"&&c.stage==="Basic"&&!c.mega&&(D.line.includes(c.n)?(D.qn[c.n]||0)<4:(c._roles.length>0||STAPLE[c.n])&&(D.qn[c.n]||0)<(STAPLE_Q[c.n]||1)),1)[0]; if(!r||r.s<30) break; const cap=D.line.includes(r.c.n)?4:(STAPLE_Q[r.c.n]||1); if(!put(r.c,Math.max(1,Math.min(cap-(D.qn[r.c.n]||0),9-D.basics)))) break; }
  // 4. energy by plan
  for(const t of ep.types){ const c=CARDS.find(x=>x.basicE&&x._etype===t); const need=ep.plan[t]-(deckInfo().eType[t]||0); if(c&&need>0) added+=addQty(c,Math.min(need,60-deckInfo().n),true); }
  // 5. fill the rest: new useful trainers (few Tools / Stadiums), then more copies of good cards, then a little extra energy
  const cnt=sub=>deckInfo().items.filter(i=>i.c.sub===sub).length;
  const SUP_MAX=11; // tournament lists play about 8–12 Supporters
  const c1=c=>STAPLE_Q[c.n]||(c.ace?1:2), cap=(c,D)=>c.n==="Rare Candy"?(st1?2:3):c.c==="P"?(planQ[c.n]||STAPLE_Q[c.n]||1):(STAPLE_Q[c.n]||2);
  // popular helper Pokémon: Basics, and their evolutions once the Basic is in (Dunsparce -> Dudunsparce)
  const okNew=(c,D)=>(c.c==="T"||(c.c==="E"&&!c.basicE)||(c.c==="P"&&!c.mega&&STAPLE[c.n]>=14&&(c.stage==="Basic"||(c.ev&&D.names.has(c.ev)))))&&!D.names.has(c.n)&&!(c.c!=="P"&&c._roles.length&&c._roles.every(x=>ROLE[x].min&&D.roles[x]>=ROLE[x].min))&&!(c.sub==="Supporter"&&D.sup>=SUP_MAX)&&!(c.sub==="Tool"&&cnt("Tool")>=2)&&!(c.sub==="Stadium"&&cnt("Stadium")>=1)&&!(c.c==="E"&&D.specE>=4);
  while(room()>0&&guard++<40){ const D=deckInfo(); const r=ranked(D,c=>okNew(c,D),1)[0]; if(!r||r.s<25) break; if(!put(r.c,r.c.sub==="Supporter"?Math.max(1,Math.min(c1(r.c),SUP_MAX-D.sup)):c1(r.c))) break; }
  while(room()>0&&guard++<70){ const D=deckInfo(); const r=ranked(D,c=>D.names.has(c.n)&&!c.basicE&&(c.c!=="P"||D.items.some(i=>i.c.k===c.k))&&(c.c!=="T"||c.sub==="Item"||(c.sub==="Supporter"&&D.sup<SUP_MAX))&&(D.qn[c.n]||0)<cap(c,D),1)[0]; if(!r||r.s<20) break; if(!put(r.c,1)) break; }
  const eT=ep.types[0]; const eCard=CARDS.find(x=>x.basicE&&x._etype===eT);
  while(deckInfo().n<60&&guard++<120){ const D=deckInfo(); const r=ranked(D,c=>c.c==="T"&&(c.sub==="Item"||(c.sub==="Supporter"&&D.sup<SUP_MAX))&&(D.qn[c.n]||0)<cap(c,D),1)[0]; if(!r||r.s<15||!addQty(r.c,1,true)){ if(!eCard) break; addQty(eCard,1,true); } added++; }
  persist(DECK); afterDeckChange(null); toast(`Dodano ${added} ${plKart(added)} – talia ma ${deckInfo().n}/60.`);
}
function renderWiz(){
  if($("#wizModal").hidden){ WIZ.open=false; return; }
  const D=deckInfo();
  let main="";
  if(WIZ.step===1) WIZ.step=0;
  const st=WIZ.step; let after=null;
  if(st===0){
    if(D.star){
      const L=D.line, sn=esc(D.star.n), inDeck=(D.qn[D.star.n]||0)>0;
      main+=`<h3>1. Gwiazda talii: ${sn}</h3><p class="hint">${L.length===3?`${sn} to Pokémon Stage 2. Gra się go tak: <b>${esc(L[0])}</b> (Basic) → <b>${esc(L[1])}</b> (Stage 1) → <b>${sn}</b>. Wszystkie te karty muszą być w talii. Rare Candy pozwala pominąć Stage 1.`:L.length===2?`${sn} to Pokémon Stage 1. Gra się go tak: <b>${esc(L[0])}</b> (Basic) → <b>${sn}</b>. Obie karty muszą być w talii.`:`${sn} to Pokémon Basic – możesz go położyć od razu, nie potrzebuje innych kart.`}</p>`;
      const R=evoLines(D,"star"); main+=R.html;
      const n=R.fix.reduce((a,x)=>a+x[1],0);
      main+=n?`<button class="btn primary big-btn" type="button" data-wline='${JSON.stringify(R.fix)}' data-wlbl="dodanie gwiazdy">${inDeck?`Popraw (+${n} ${plKart(n)})`:L.length>1?`Dodaj gwiazdę i jej ewolucje (+${n} ${plKart(n)})`:`Dodaj ${sn} (+${n} ${plKart(n)})`}</button>`
        :`<div class="cur">Gwiazda jest gotowa. <button class="btn primary" type="button" data-wstep="2">Dalej: Pomocnicy →</button></div>`;
      main+=atkPickHtml(D)+`<h3 style="margin-top:14px">Zmień gwiazdę</h3>`;
    } else main+=`<h3>1. Wybierz gwiazdę talii</h3><p class="hint">To Pokémon, który będzie najczęściej atakował. Wokół niego zbudujemy resztę. Kliknij kartę, żeby ją wybrać.</p>`;
    main+=`<div class="wfil"><input id="wq" type="search" placeholder="Szukaj Pokémona…" value="${esc(WIZ.q)}" aria-label="Szukaj gwiazdy"><div class="chips">${Object.keys(TYPES).map(t=>`<button type="button" class="chip" data-wtype="${t}" aria-pressed="${WIZ.type===t}" aria-label="${esc(TYPE_PL[t])}" title="${esc(TYPE_PL[t])}">${eIcon(t)}</button>`).join("")}</div></div>`;
    const q=normQ(WIZ.q);
    const list=CARDS.filter(c=>c.c==="P"&&c._dmg>=90&&(!WIZ.type||(c.t||[]).includes(WIZ.type))&&(!q||normQ(c.n).includes(q)||normQ(PL["@"+c.n]).includes(q)))
      .map(c=>({c,v:c._dmg+(c.mega?80:c.ex?50:0)+(c.hp||0)/10+(c._roles.length?10:0)})).sort((a,b)=>b.v-a.v).slice(0,q?60:24);
    if(!list.length&&q){ const wn=new Set(CARDS.filter(c=>c.c==="P"&&(normQ(c.n).includes(q)||normQ(PL["@"+c.n]).includes(q))).map(c=>c.n));
      if(wn.size){ const n1=new Set(CARDS.filter(c=>c.c==="P"&&wn.has(c.ev)).map(c=>c.n)), evn=new Set([...n1,...CARDS.filter(c=>c.c==="P"&&n1.has(c.ev)).map(c=>c.n)]);
        const ev=CARDS.filter(c=>c.c==="P"&&c._dmg>=90&&evn.has(c.n)&&(!WIZ.type||(c.t||[]).includes(WIZ.type))).map(c=>({c,v:c._dmg+(c.mega?80:c.ex?50:0)+(c.hp||0)/10})).sort((a,b)=>b.v-a.v).slice(0,24);
        const wl=[...wn].slice(0,3).map(esc).join(", ");
        main+=`<p class="hint">${wl}${wn.size>3?"…":""} – ${wn.size>1?"mają":"ma"} za słabe ataki na gwiazdę talii (gwiazda potrzebuje ataku za co najmniej 90). ${ev.length?"Wybierz ewolucję:":"Ta linia nie ma mocniejszej ewolucji – wybierz innego Pokémona."}</p>`;
        list.push(...ev); } }
    main+=`<div class="stars">${list.map(({c})=>{const p=PRINTS[bestPrint(c)];return `<button type="button" class="star${D.star&&D.star.k===c.k?" on":""}" data-wstar="${c.k}" aria-pressed="${!!(D.star&&D.star.k===c.k)}"><span class="pic" style="${bg(p,"t")}"></span><span class="sn">${esc(c.n)}</span><small>${(c.t||[]).map(eIcon).join("")} ${c.hp||""} PŻ · atak ${c._dmg}</small></button>`}).join("")||`<p class="hint">Nic nie pasuje.</p>`}</div>`;
  }
  else if(!D.star){ main+=`<h3>${STEPS[st]}</h3><p class="hint">Najpierw wybierz gwiazdę talii.</p><button class="btn primary" type="button" data-wstep="0">← Wybierz gwiazdę</button>`; }
  else if(st===2){
    main+=`<h3>2. Pomocnicy</h3><p class="hint">Inne Pokémony, które pasują do ${esc(D.star.n)}: pomagają dobierać karty, przyczepiać Energię albo szukać innych Pokémonów.</p>`;
    { const R=evoLines(D,"other"), n=R.fix.reduce((a,x)=>a+x[1],0); if(R.html) main+=R.html+(n?`<button class="btn primary big-btn" type="button" data-wline='${JSON.stringify(R.fix)}' data-wlbl="poprawa ewolucji">Popraw (+${n} ${plKart(n)})</button>`:""); }
    main+=wizSearch(D,2);
    if(!sqOn()){ const r=ranked(D,c=>c.c==="P"&&!D.line.includes(c.n),10); main+=r.length?`<div class="stage" id="wRank">${r.map(x=>sgItem(x,D)).join("")}</div>`:`<p class="hint">Brak wyraźnych pomocników – to też jest w porządku.</p>`; after=r;
      main+=inDeckHtml(D,c=>c.c==="P"&&!D.line.includes(c.n)); }
  }
  else if(st===3){
    main+=`<h3>3. Trenerzy</h3><p class="hint">Każda talia potrzebuje kart do dobierania, szukania i zamiany Pokémonów. Zielone rzeczy już masz, pomarańczowe warto dodać.</p>`;
    main+=wizSearch(D,3);
    if(!sqOn()){ after=[];
      for(const R of ROLES.filter(x=>x.min>0)){
        const v=D.roles[R.id], ok=v>=R.min;
        main+=`<div class="stage"><div class="sth"><b>${R.pl}</b><span class="${ok?"okc":"wc"}">${ok?"✓ ":""}masz ${v} / warto ${R.min}+</span></div>`;
        if(!ok){ const rr=ranked(D,c=>c.c==="T"&&c._roles.includes(R.id),3); after.push(...rr); main+=rr.map(x=>sgItem(x,D)).join(""); }
        main+=`</div>`;
      }
      const syn=ranked(D,c=>c.c==="T",40).filter(x=>x.why.some(w=>!ROLES.some(R=>R.why===w)&&w!=="często grana karta")).slice(0,6);
      if(syn.length){ after.push(...syn); main+=`<div class="stage"><div class="sth"><b>Specjalnie do Twojej talii</b></div>${syn.map(x=>sgItem(x,D)).join("")}</div>`; }
      main+=inDeckHtml(D,c=>c.c==="T");
    }
  }
  else if(st===4){
    const ep=energyPlan(D);
    main+=`<h3>4. Energia</h3><p class="hint">Główny atak gwiazdy („${esc(D.star._atk)}”) kosztuje ${D.star._cost} ${D.star._cost===1?"Energię":D.star._cost<5?"Energie":"Energii"}. Proponuję około <b>${ep.tgt}</b> kart Energii.</p>`;
    main+=wizSearch(D,4);
    if(!ep.types.length) main+=`<p class="hint">Ataki w talii używają tylko Energii {C} – pasuje każda. Wybierz typ, który lubisz, albo dodaj Energię specjalną.</p>`;
    const fill=[];
    main+=ep.types.map(t=>{const have=D.eType[t]||0,want=ep.plan[t]||0;const c=CARDS.find(x=>x.basicE&&x._etype===t); if(c&&have<want) fill.push([c.k,want-have]); return c?`<div class="stage"><div class="sth"><b>${eIcon(t)} ${esc(TYPE_PL[t]||t)}</b><span class="${have>=want?"okc":"wc"}">masz ${have} / proponuję ${want}</span></div>${sgItem({c,why:[D.star._need[t]?`gwiazda potrzebuje ${D.star._need[t]}× {${TSYM[t]}}`:`ataki potrzebują {${TSYM[t]}}`],q:Math.max(1,want-have)},D)}</div>`:""}).join("");
    if(fill.length) main+=`<button class="btn primary big-btn" type="button" data-wline='${JSON.stringify(fill)}' data-wlbl="uzupełnienie Energii">Uzupełnij Energię (${fill.reduce((n,x)=>n+x[1],0)} ${plKart(fill.reduce((n,x)=>n+x[1],0))})</button>`;
    const sp=ranked(D,c=>c.c==="E"&&!c.basicE,4); if(sp.length&&!sqOn()) main+=`<div class="stage"><div class="sth"><b>Energie specjalne, które mogą pomóc</b></div>${sp.map(x=>sgItem(x,D)).join("")}</div>`;
    if(!sqOn()) main+=inDeckHtml(D,c=>c.c==="E"&&!(c.basicE&&ep.types.includes(c._etype)));
  }
  else if(st===5){
    const left=60-D.n;
    main+=`<h3>5. Sprawdź i dokończ</h3><p class="hint">${left>0?`${plMiejsc(left)}. Karty poniżej sprawdziłem w symulacji – ⚡ znaczy, że przyspieszają Twoją gwiazdę.`:left<0?`Masz o <b>${-left}</b> ${plKart(-left)} za dużo – usuń najmniej potrzebne w panelu talii.`:"Talia ma 60 kart! Poniżej analiza i pomysły na zamiany."}</p>`;
    if(D.star) main+=atkPickHtml(D,true);
    const iss=deckStats().issues.filter(i=>!/^Brakuje/.test(i)); if(iss.length) main+=`<div class="issues">${iss.map(i=>`<span class="bad">• ${esc(i)}</span>`).join("")}</div>`;
    main+=analysesHtml(D);
    main+=wizSearch(D,5);
    if(left>0&&!sqOn()){
      main+=`<div class="autobar"><button class="btn primary big-btn" type="button" data-wauto>Dopełnij automatycznie do 60</button><small>Dodam najlepiej pasujące karty i Energię. Potem możesz wszystko zmienić.</small></div>`;
      const r=ranked(D,null,12); after=r; main+=`<div class="stage" id="wRank">${r.map(x=>sgItem(x,D)).join("")}</div>`;
    }
    if(left<=0&&!sqOn()) main+=`<div class="stage" id="wSwap"><div class="sth"><b>Pomysły na zamiany</b><span class="hint">liczę…</span></div></div>`;
  }
  const nav=`<div class="wnav">${st>0?`<button class="btn" type="button" data-wstep="${st===2?0:st-1}">← Wstecz</button>`:""}<span class="sp"></span>${st<5?`<button class="btn primary" type="button" data-wstep="${st===0?2:st+1}">Dalej →</button>`:`<button class="btn primary" type="button" data-close>Gotowe</button>`}</div>`;
  const by3=SIM.sig===D.sig&&SIM.res?pct(SIM.res.by[3]):"…";
  $("#wBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button>
   <div class="wsteps" role="tablist" aria-label="Kroki kreatora">${STEPS.map((s,i)=>i===1?"":`<button type="button" role="tab" aria-selected="${i===st}" tabindex="${i===st?0:-1}" data-wstep="${i}"><span>${i?i:1}</span>${s}</button>`).join("")}</div>
   <div class="wmini" aria-live="polite"><b>${D.n}</b>/60 kart${D.star?` · atak do 3. tury: <b class="mini3">${by3}</b>`:""}<a href="#wStats">statystyki ↓</a></div>
   <div class="wmain"><h2 id="wTitle">Kreator talii</h2>${DECK?`<p class="hint" style="margin-top:-6px">${esc(DECK.name)}</p>`:""}${main}${nav}</div>
   <aside class="wstats" id="wStats"><div class="wcount"><b>${D.n}</b>/60 <small>Pokémony ${D.P} · Trenerzy ${D.T} · Energia ${D.E}</small></div><div class="simbox"></div><details class="moreStats"${innerWidth>1000?" open":""}><summary>Więcej statystyk</summary>${statsHtml(D)}</details></aside>`;
  for(const [id,key] of [["#wq","q"],["#wsq","sq"]]){ const el=$(id); if(!el) continue; el.oninput=e=>{WIZ[key]=e.target.value;clearTimeout(el._t);el._t=setTimeout(()=>{renderWiz();const n=$(id);if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length);}},250);}; }
  paintSim();
  { const sb=document.querySelector('.wsteps [aria-selected="true"]'), wr=sb&&sb.parentElement; if(wr&&wr.scrollWidth>wr.clientWidth) wr.scrollLeft=Math.max(0,sb.offsetLeft-wr.offsetLeft-40); }
  if(after&&after.length&&D.star&&D.n<60){ const rows=after.map(r=>({...r,q:recQty(r.c,D)})); runWhatIfs(rows,()=>{ if(deckInfo().sig!==D.sig) return;
      for(const r of rows){ const el=document.querySelector(`#wBox [data-sgk="${r.c.k}"] .simslot`); if(el) el.innerHTML=simBadge(r.sim); }
      if(st===5){ // re-rank the finishing list by heuristic + simulated speed-up
        const box=$("#wRank"); if(box){ rows.sort((a,b)=>(b.s+(b.sim?b.sim.d3*600:0))-(a.s+(a.sim?a.sim.d3*600:0))); box.innerHTML=rows.map(x=>sgItem(x,D)).join(""); } }
    }); }
  if(st===5&&D.n>=60&&D.star&&!sqOn()) swapIdeas(D);
}
/* full deck: find cards that help the star least and test swaps */
function swapIdeas(D){
  const box=$("#wSwap"); if(!box) return;
  const job=++SIM.job;
  const base=simBase(), G=800, seed=99;
  const baseS=simulate(deckList(),D.star,G,seed); // same seed as the tests below, so the comparison is fair
  const testable=D.items.filter(({c})=>!(c._roles.some(r=>["gust","switch","recover","heal"].includes(r)))&&c.sub!=="Stadium"&&c.sub!=="Tool"&&!c.ace&&c.n!==D.star.n);
  const tasks=testable.map(({c})=>({kind:"cut",c})); const cuts=[], ideas=[]; let i=0, phase=0, worst=[], adds=[];
  const step=()=>{ if(job!==SIM.job) return; const t0=performance.now();
    while(performance.now()-t0<35){
      if(phase===0){ if(i>=tasks.length){ cuts.sort((a,b)=>a.d-b.d); worst=cuts.slice(0,3); adds=ranked(D,c=>!c.basicE||D.needTypes.slice(0,2).includes(c._etype),8);
          for(const w of worst) for(const a of adds) if(a.c.n!==w.c.n) tasks.push({kind:"swap",w,a}); phase=1; continue; }
        const c=tasks[i++].c; const res=simulate(deckList(null,c.k),D.star,G,seed); cuts.push({c,d:baseS.by[3]-res.by[3]}); }
      else { if(i>=tasks.length){ phase=2; break; } const {w,a}=tasks[i++]; const res=simulate(deckList([[a.c,1]],w.c.k),D.star,G,seed); ideas.push({out:w.c,in:a.c,g:res.by[3]-baseS.by[3],why:a.why}); }
    }
    if(phase<2){ setTimeout(step,0); return; }
    ideas.sort((a,b)=>b.g-a.g); const seenIn=new Set(); const good=ideas.filter(x=>x.g>=0.03&&!seenIn.has(x.in.n)&&seenIn.add(x.in.n)).slice(0,4);
    box.innerHTML=`<div class="sth"><b>Pomysły na zamiany</b><span class="hint">sprawdzone symulacją</span></div>`
      +(good.length?good.map(x=>`<div class="swap"><span>−1 <b>${esc(x.out.n)}</b> → +1 <b>${esc(x.in.n)}</b><small>${x.why&&x.why[0]?fmt(x.why[0])+" · ":""}⚡ +${pct(x.g)} atak do 3. tury</small></span><button class="btn primary" type="button" data-wswap="${x.out.k}|${x.in.k}">Zamień</button></div>`).join("")
      :`<p class="hint">Nie znalazłem zamiany, która wyraźnie przyspiesza gwiazdę.${deckStats().issues.length||!(baseS.by[3]>0)?" Najpierw popraw problemy talii (statystyki wyżej) – wtedy podpowiedzi będą trafniejsze.":" Talia wygląda dobrze!"}</p>`)
      +(worst.length?`<p class="hint" style="font-size:12px">Najmniej pomagają gwieździe: ${worst.map(w=>esc(w.c.n)).join(", ")}. (Karty do wyciągania z Ławki, zamiany i leczenia pomijam – symulacja ich nie ocenia.)</p>`:"");
  };
  setTimeout(step,40);
}
function advHtml(res,D){
  if(!res) return `<p class="hint">Liczę…</p>`;
  const bv=t=>t===1&&res.t1!=null?res.t1:res.by[t];
  const bars=[1,2,3,4,5].map(t=>`<div${t===1?` title="Gdy zaczyna rywal – zaczynając grę nie wolno atakować w 1. turze"`:""}><b>${pct(bv(t))}</b><i style="height:${Math.max(1,Math.round(bv(t)*80))}px"></i><span>T${t}${t===1?"*":""}</span></div>`).join("");
  const fl=res.failN||1, F=res.fail;
  let h=`<h4>Atak gwiazdy do tury (2000 gier)</h4><div class="vbars">${bars}</div><p class="hint" style="font-size:11.5px;margin:0">* T1 – gdy zaczyna rywal; T2–T5 – gdy zaczynasz grę.</p>
  <div class="kv"><span>Mulligan (brak Basic na start)</span><b>${pct(res.mull)}</b><span>Wszystkie kopie gwiazdy w nagrodach</span><b>${pct(res.prized)}</b><span>Średnio tur ataku w pierwszych ${SIM_T}</span><b>${res.speed.toFixed(2)}</b>
  <span>Wolne gry (brak ataku do T3)</span><b>${pct(res.failN/res.g)}</b><span>· z tego brak Pokémona z linii</span><b>${pct(F.start/fl)}</b><span>· nie zdążył ewoluować</span><b>${pct(F.evo/fl)}</b><span>· brak Energii</span><b>${pct(F.energy/fl)}</b>${F.hand?`<span>· ręka nie była pusta</span><b>${pct(F.hand/fl)}</b>`:""}</div>`;
  const I=SIM.impact;
  if(I&&I.sig===D.sig&&I.rows){ h+=`<h4>Wpływ kart: co się stanie bez 1 kopii</h4><table class="imp"><thead><tr><th scope="col">Karta</th><th scope="col">szt.</th><th scope="col">atak do T3</th></tr></thead><tbody>${I.rows.map(r=>`<tr><td>${esc(r.c.n)}</td><td>${r.q}</td><td class="${r.d3<=-0.03?"neg":r.d3>=0.03?"pos":""}">${r.d3>0?"+":r.d3<0?"−":"±"}${pct(Math.abs(r.d3))}</td></tr>`).join("")}</tbody></table><p class="hint" style="font-size:11.5px">Czerwone = karta mocno pomaga (bez niej gorzej). Zielone = bez niej szybciej. Szare = różnica mniejsza niż 3%, czyli przypadek (800 gier na kartę).</p>`; }
  else if(I&&I.sig===D.sig) h+=`<p class="hint">Liczę wpływ kart… ${I.done||0}/${I.total||0}</p>`;
  else h+=`<button class="btn" type="button" data-impact>Policz wpływ każdej karty</button>`;
  return h;
}
function runImpact(){
  const D=deckInfo(); if(!D.star||!D.n) return; const sig=D.sig;
  const items=D.items.filter(i=>i.c); SIM.impact={sig,rows:null,done:0,total:items.length}; paintAdv();
  const base=simulate(deckList(),D.star,800,99), rows=[]; let i=0;
  const step=()=>{ if(deckInfo().sig!==sig) return; const t0=performance.now();
    while(i<items.length&&performance.now()-t0<40){ const it=items[i++]; const res=simulate(deckList(null,it.c.k),D.star,800,99); rows.push({c:it.c,q:it.q,d3:res.by[3]-base.by[3]}); }
    SIM.impact.done=i;
    if(i<items.length){ paintAdv(); setTimeout(step,0); } else { rows.sort((a,b)=>a.d3-b.d3); SIM.impact.rows=rows; paintAdv(); } };
  setTimeout(step,30);
}
function paintAdv(){ const D=deckInfo(); document.querySelectorAll(".advsim").forEach(b=>b.innerHTML=advHtml(SIM.sig===D.sig?SIM.res:null,D)); }
function paintMini(){ const D=deckInfo(); paintAdv(); const el=document.querySelector("#wBox .mini3"); if(el&&SIM.sig===D.sig&&SIM.res) el.textContent=pct(SIM.res.by[3]); const dm=document.querySelector("#deck .dsim3"); if(dm&&SIM.sig===D.sig&&SIM.res) dm.textContent=pct(SIM.res.by[3]); }
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-wstep],[data-wstar],[data-wadd],[data-wsub],[data-watk],[data-wline],[data-wtype],[data-wizopen],[data-wauto],[data-wswap]"); if(!t) return;
  const lbl=t.dataset.watk!=null?"zmiana ataku":t.dataset.wstar?"wybór gwiazdy":t.dataset.wauto!=null?"Dopełnij do 60":t.dataset.wswap?"zamiana karty":t.dataset.wline?(t.dataset.wlbl||"dodanie kart"):null; if(lbl) snap(lbl);
  if(t.dataset.watk!=null){ if(!DECK) return; const base=BYKEY[DECK.star]; if(base&&base._best&&base._best.n===t.dataset.watk) delete DECK.atk; else DECK.atk=t.dataset.watk; persist(DECK); afterDeckChange(null); toast(`Główny atak: ${t.dataset.watk}`); return; }
  if(t.dataset.wsub){ const c=BYKEY[t.dataset.wsub]; if(!DECK||!c) return; const pids=Object.keys(DECK.cards).filter(id=>PRINTS[id]&&BYKEY[PRINTS[id].k].n===c.n); const pid=pids.find(id=>PRINTS[id].k===c.k)||pids.pop(); if(pid){ addCard(pid,-1); toast(`Zabrano 1× ${c.n} · w talii ${deckInfo().n}/60`); } return; }
  if(t.dataset.wizopen!=null){ if(DECK&&Object.keys(DECK.cards).length&&t.closest(".top,#bnav")) wizAsk(); else openWiz(); return; }
  if(t.dataset.wstep!=null){ if(WIZ.step!==+t.dataset.wstep) WIZ.sq=""; WIZ.step=+t.dataset.wstep; renderWiz(); $("#wBox").scrollTop=0; $("#wizModal").scrollTop=0; return; }
  if(t.dataset.wtype!=null){ WIZ.type=WIZ.type===t.dataset.wtype?"":t.dataset.wtype; renderWiz(); return; }
  if(t.dataset.wstar){ const c=BYKEY[t.dataset.wstar]; if(!DECK){ newDeck(DECK_NAME_FOR(c)); } else if(!Object.keys(DECK.cards).length&&/^(Talia: |Talia \d+$|Nowa talia$)/.test(DECK.name)){ DECK.name=DECK_NAME_FOR(c); }
    DECK.star=c.k; delete DECK.atk; persist(DECK); WIZ.step=0; afterDeckChange(null); toast(`Gwiazda talii: ${c.n}`); $("#wizModal").scrollTop=0; $("#wBox").scrollTop=0; return; }
  if(t.dataset.wadd){ addQty(BYKEY[t.dataset.wadd],+t.dataset.q||1); return; }
  if(t.dataset.wauto!=null){ const n0=deckInfo().n; autoFill(); const n1=deckInfo().n; if(DECK&&n1>n0) logD(DECK,`Dopełnij do 60: +${n1-n0} kart`); return; }
  if(t.dataset.wswap){ const [o,i]=t.dataset.wswap.split("|"); removeByKey(o,true); addQty(BYKEY[i],1,true); persist(DECK); afterDeckChange(null); toast(`Zamieniono ${BYKEY[o].n} na ${BYKEY[i].n}.`); return; }
  if(t.dataset.wline){ const arr=JSON.parse(t.dataset.wline); if(!DECK) newDeck(); let n=0; for(const [k,q] of arr) n+=addQty(BYKEY[k],q,true); persist(DECK); afterDeckChange(null); toast(`Dodano ${n} ${plKart(n)} · w talii ${deckInfo().n}/60`); return; }
});
let deckStatsOpen=innerWidth>760;
function deckExtras(){ const D=deckInfo(); const sug=D.n<60?ranked(D,null,3):[];
  const sim=D.star&&D.n?`<div class="dsimline">Gwiazda ${esc(D.star.n)} atakuje do 3. tury w <b class="dsim3">${SIM.sig===D.sig&&SIM.res?pct(SIM.res.by[3]):"…"}</b> gier</div><button class="btn primary play-btn" type="button" data-play>Zobacz próbną grę</button>${atkPickHtml(D,true)}`:"";
  const adv=ADV&&D.star&&D.n?`<div class="advbox advsim">${advHtml(SIM.sig===D.sig?SIM.res:null,D)}</div>`:"";
  return `<details class="dstats" id="dStatsD"${deckStatsOpen||ADV?" open":""}><summary>${ADV?"Statystyki i podpowiedzi":"Podpowiedzi"}</summary>${sim}${adv}${ADV?statsHtml(D,true):""}${sug.length?`<div class="dsug"><div class="dsec" style="padding-left:0"><span>Co dodać dalej</span></div>${sug.map(x=>sgItem(x,D)).join("")}</div>`:""}<button class="btn" type="button" data-wizopen>Otwórz kreator talii</button></details>`; }

/* ---------- gotowe talie z turniejów ---------- */
function tdStar(d){ const base=String(d.id||"").split("-")[0].toLowerCase(); let best=null;
  for(const [q,name,code,num] of d.list){ const pid=findPid(name,code,num); if(!pid) continue; const c=BYKEY[PRINTS[pid].k]; if(c.c!=="P") continue;
    const sc=(base&&c.n.toLowerCase().includes(base)?1000:0)+(c.ex||c.mega?200:0)+(c.hp||0)+q; if(!best||sc>best.sc) best={sc,c,pid}; }
  return best; }
const noEmo=t=>String(t||"").replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}\u{1F1E6}-\u{1F1FF}]/gu," ").replace(/\s{2,}/g," ").replace(/\s*\|\s*/g," | ").replace(/^[\s|]+|[\s|]+$/g,"");
function showTDecks(){ if(!TDECKS.length){ toast("Brak gotowych talii – zaktualizuj dane."); return; }
  $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="ioTitle" style="font-family:var(--f-display);margin:0;font-size:26px">Gotowe talie z turniejów</h2><p class="hint">Najczęściej grane talie z ostatnich turniejów. Każda to lista gracza, który zajął najwyższe miejsce. Po kliknięciu „Weź tę talię” dostajesz kopię, którą możesz zmieniać.</p><div class="tdecks">${TDECKS.map((d,i)=>{ const st=d._star||(d._star=tdStar(d)||{}); return `<div class="tdeck"><span class="pic" style="${st.pid?bg(PRINTS[st.pid],"t"):""}"></span><b>${esc(d.name)}</b><small>${d.placing}. miejsce na turnieju (${d.players} graczy)<br>${esc(noEmo(d.event))}${d.date?" · "+esc(d.date.split("-").reverse().join(".")):""}</small><button class="btn primary" type="button" data-takedeck="${i}">Weź tę talię</button></div>`; }).join("")}</div>`;
  openIo(true); $("#ioBox [data-close]").focus(); }
function takeTDeck(i){ const d=TDECKS[i]; if(!d) return; const cards={}; let miss=0;
  for(const [q,name,code,num] of d.list){ const pid=findPid(name,code,num); if(pid) cards[pid]=(cards[pid]||0)+q; else miss+=q; }
  snap("gotowa talia"); const nd=newDeck(d.name+" (turniej)"); nd.cards=cards; const st=d._star||tdStar(d); if(st&&st.c) nd.star=st.c.k;
  logD(nd,`Gotowa talia: ${d.name}, ${d.placing}. miejsce`); persist(nd); closeModal("#ioModal"); deckSwitched(); const dn=[$("#dName"),$("#bnDeck")].find(x=>x&&x.offsetParent); if(dn) dn.focus();
  toast(miss?`Gotowa talia ${d.name}. Brakuje ${miss} ${plN(miss,"karty","kart","kart")} spoza Standardu – uzupełnij w kreatorze.`:`Gotowa talia ${d.name} – możesz ją zmieniać.`); }
/* ---------- wylosuj rękę ---------- */
function showHand(){ if(!DECK) return; const pool=[]; for(const [pid,q] of Object.entries(DECK.cards)) if(PRINTS[pid]) for(let i=0;i<q;i++) pool.push(pid);
  if(!pool.length){ toast("Talia jest pusta."); return; }
  for(let i=pool.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [pool[i],pool[j]]=[pool[j],pool[i]]; }
  const hand=pool.slice(0,7), basic=hand.some(pid=>{ const c=BYKEY[PRINTS[pid].k]; return c.c==="P"&&c.stage==="Basic"; });
  $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="ioTitle" style="font-family:var(--f-display);margin:0;font-size:26px">Twoja ręka na start</h2>
  <div class="handgrid">${hand.map(pid=>{ const p=PRINTS[pid], st=bg(p,"l"); return `<div class="hbig" style="${st}" role="img" aria-label="${esc(BYKEY[p.k].n)}">${st?"":esc(BYKEY[p.k].n)}</div>`; }).join("")}</div>
  <p class="hmsg ${basic?"ok":"bad"}">${basic?"✓ Masz Pokémona Basic – możesz zacząć grę.":"✗ Nie masz Pokémona Basic. W prawdziwej grze pokazujesz rękę rywalowi, tasujesz i losujesz jeszcze raz (to mulligan)."}</p>
  ${pool.length<60?`<p class="hint" style="font-size:13px">Talia ma ${pool.length} ${plN(pool.length,"kartę","karty","kart")}, więc ręka jest losowana tylko z nich.</p>`:""}
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" type="button" data-hand>Jeszcze raz</button><button class="btn" type="button" data-close>Zamknij</button></div>`;
  openIo(true); $("#ioBox [data-hand]").focus(); }
/* ---------- zapis pliku (artefakt: okno pobierania claude.ai, poza nim zwykłe pobranie) ---------- */
const safeName=n=>String(n||"talia").replace(/[\\/:*?"<>|]+/g,"").replace(/\s+/g," ").trim().slice(0,80)||"talia";
async function saveFile(blob,name){
  if(window.claude&&window.claude.use){ try{ const dl=await window.claude.use("downloads"); if(dl){ await dl.save({filename:name,data:blob}); return true; } }catch(e){ if(e&&e.code==="declined") return false; if(e&&e.code&&e.code!=="unavailable"&&e.code!=="not_granted"){ toast("Nie udało się zapisać pliku."); return false; } } }
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500); return true; }
/* ---------- talia jako obrazek ---------- */
async function deckImage(){ if(!DECK) return; const items=Object.entries(DECK.cards).filter(([id,q])=>PRINTS[id]&&q>0).map(([id,q])=>({p:PRINTS[id],c:BYKEY[PRINTS[id].k],q}));
  if(!items.length){ toast("Talia jest pusta."); return; }
  const ord={P:0,T:1,E:2}; items.sort((a,b)=>ord[a.c.c]-ord[b.c.c]||b.q-a.q||a.c.n.localeCompare(b.c.n));
  toast("Rysuję obrazek…");
/* @if pages */
  const sheets={}; if(!FILE_MODE&&!PAGES) await Promise.all([...new Set(items.filter(x=>x.p.im).map(x=>x.p.im[0][0]))].map(sh=>new Promise(res=>{ const im=new Image(); im.onload=()=>{ sheets[sh]=im; res(); }; im.onerror=()=>res(); im.src=`img/t${sh}.webp`; })));
/* @else */
  const sheets={}; if(!FILE_MODE) await Promise.all([...new Set(items.filter(x=>x.p.im).map(x=>x.p.im[0][0]))].map(sh=>new Promise(res=>{ const im=new Image(); im.onload=()=>{ sheets[sh]=im; res(); }; im.onerror=()=>res(); im.src=`img/t${sh}.webp`; })));
/* @endif */
  const any=Object.values(sheets)[0], tw=any?Math.round(any.naturalWidth/8):150, th=any?Math.round(any.naturalHeight/8):210;
  const wrap=(t,w)=>{ const out=[]; let ln=""; for(const wd of t.split(" ")){ const tr=ln?ln+" "+wd:wd; if(g.measureText(tr).width>w&&ln){ out.push(ln); ln=wd; } else ln=tr; } if(ln) out.push(ln); return out; };
  const cols=Math.min(10,items.length,Math.max(5,Math.ceil(Math.sqrt(items.length*1.6)))), rows=Math.ceil(items.length/cols), gap=10, pad=24, head=78;
  const cv=document.createElement("canvas"); cv.width=pad*2+cols*tw+(cols-1)*gap; cv.height=pad*2+head+rows*th+(rows-1)*gap+26;
  const g=cv.getContext("2d"); g.fillStyle="#16171c"; g.fillRect(0,0,cv.width,cv.height); g.fillStyle="#c62828"; g.fillRect(0,0,cv.width,8);
  g.fillStyle="#fff"; g.font="700 34px 'Barlow Condensed',Arial,sans-serif"; g.textBaseline="top"; g.fillText(DECK.name,pad,pad);
  const D=deckInfo(); g.fillStyle="#b9bcc6"; g.font="16px Inter,Arial,sans-serif"; g.fillText(`${D.n}/60 kart · Pokémon ${D.P} · Trener ${D.T} · Energia ${D.E}`,pad,pad+42);
  items.forEach((x,i)=>{ const cx=pad+(i%cols)*(tw+gap), cy=pad+head+Math.floor(i/cols)*(th+gap); const sh=x.p.im&&sheets[x.p.im[0][0]];
    if(sh){ const k=x.p.im[0][1]; g.drawImage(sh,(k%8)*tw,Math.floor(k/8)*th,tw,th,cx,cy,tw,th); }
    else { g.fillStyle={P:"#2a2c34",T:"#2b3140",E:"#33302a"}[x.c.c]||"#2a2c34"; g.fillRect(cx,cy,tw,th); g.fillStyle="#fff"; g.font="600 16px Inter,Arial"; wrap(x.c.n,tw-14).slice(0,4).forEach((l,j)=>g.fillText(l,cx+7,cy+9+j*20)); g.fillStyle="#9a9daa"; g.font="12px Inter,Arial"; g.fillText(`${(SETS[x.p.s]||{}).c||""} ${x.p.n}`,cx+7,cy+th-22); }
    const r=Math.max(15,Math.round(tw*0.14)); g.beginPath(); g.arc(cx+tw-r-4,cy+th-r-4,r,0,Math.PI*2); g.fillStyle="#c62828"; g.fill(); g.lineWidth=3; g.strokeStyle="#fff"; g.stroke();
    g.fillStyle="#fff"; g.font=`700 ${Math.round(r*1.15)}px Inter,Arial,sans-serif`; g.textAlign="center"; g.textBaseline="middle"; g.fillText(String(x.q),cx+tw-r-4,cy+th-r-3); g.textAlign="left"; g.textBaseline="top"; });
  g.fillStyle="#7d808a"; g.font="13px Inter,Arial,sans-serif"; g.fillText("Pokédex · talie Pokémon TCG · "+new Date().toLocaleDateString("pl-PL"),pad,cv.height-pad-10);
  const blob=await new Promise(r=>cv.toBlob(r,"image/png")); if(!blob){ toast("Nie udało się narysować obrazka."); return; }
  if(await saveFile(blob,safeName(DECK.name)+".png")) toast("Zapisano obrazek talii."); }
/* ---------- lista na turniej (do druku) ---------- */
const PRINT_CSS=".sheet{font:12px/1.35 Arial,sans-serif;color:#000;max-width:760px;margin:0 auto}.sheet h1{font-size:18px;margin:0 0 10px}.pf{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;margin-bottom:14px}.pf label{display:flex;gap:8px;font-weight:700;align-items:flex-end}.pf span{flex:1;border-bottom:1px solid #000;font-weight:400;min-height:16px}.sheet table{width:100%;border-collapse:collapse;margin-bottom:10px}.sheet th,.sheet td{border:1px solid #000;padding:3px 6px;text-align:left}.sheet thead tr:first-child th{background:#e8e8e8;font-size:13px}.sheet td:first-child,.sheet tr:nth-child(2) th:first-child{width:46px;text-align:center}.sheet td:nth-child(3),.sheet td:nth-child(4){width:70px}.tot{font-weight:700;text-align:right;font-size:13px}";
function printHtml(){ const groups={P:[],T:[],E:[]};
  for(const [pid,q] of Object.entries(DECK.cards)){ const p=PRINTS[pid]; if(!p) continue; const c=BYKEY[p.k]; groups[c.c].push([q,c.n,SETS[p.s].c,p.n.replace(/^0+(?=\d)/,"")]); }
  const sec=(t,g)=>{ const rows=groups[g].sort((a,b)=>b[0]-a[0]||a[1].localeCompare(b[1])), n=rows.reduce((a,r)=>a+r[0],0);
    return `<table><thead><tr><th colspan="4">${t} (${n})</th></tr><tr><th scope="col">QTY</th><th scope="col">NAME</th><th scope="col">SET</th><th scope="col">COLL #</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r[0]}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join("")}${'<tr><td>&nbsp;</td><td></td><td></td><td></td></tr>'.repeat(Math.max(0,2-rows.length))}</tbody></table>`; };
  return `<div class="sheet"><h1>Pokémon TCG – Deck Registration Sheet</h1><div class="pf"><label>Player Name<span></span></label><label>Player ID<span></span></label><label>Date of Birth<span></span></label><label>Age Division<span></span></label><label>Event<span></span></label><label>Deck<span>${esc(DECK.name)}</span></label></div>${sec("Pokémon","P")}${sec("Trainer","T")}${sec("Energy","E")}<p class="tot">Total cards: ${deckInfo().n}</p></div>`; }
async function printList(){ if(!DECK) return; const body=printHtml();
  if(window.claude&&window.claude.use){ const html=`<!doctype html><meta charset="utf-8"><title>${esc(DECK.name)} – lista na turniej</title><style>${PRINT_CSS}@page{margin:12mm}</style>${body}<script>onload=()=>print()<\/script>`;
    if(await saveFile(new Blob([html],{type:"text/html"}),safeName(DECK.name)+" - lista na turniej.html")) toast("Otwórz pobrany plik – od razu pokaże okno drukowania."); return; }
  let pa=$("#printArea"); if(!pa){ pa=document.createElement("div"); pa.id="printArea"; document.body.appendChild(pa); } pa.innerHTML=`<style>${PRINT_CSS}</style>`+body; window.print(); }
/* ---------- skróty klawiszowe (tryb zaawansowany) ---------- */
function setQty(pid,n){ const p=PRINTS[pid]; if(!p) return; const c=BYKEY[p.k]; if(!DECK){ snap("nowa talia"); newDeck(DECK_NAME_FOR(c)); }
  const cur=deckQtyByKey(c.k), max=c.basicE?99:Math.max(0,4-(nameQty(c.n)-cur)), tgt=Math.min(n,max); if(tgt===cur){ if(tgt<n) toast(`Masz już 4 karty ${c.n}.`); return; }
  snap(`${c.n}: ${tgt} szt.`);
  if(tgt>cur) DECK.cards[pid]=(DECK.cards[pid]||0)+(tgt-cur);
  else { let left=cur-tgt; for(const id of Object.keys(DECK.cards).filter(id=>PRINTS[id]&&PRINTS[id].k===c.k).reverse()){ const d=Math.min(left,DECK.cards[id]); DECK.cards[id]-=d; left-=d; if(!DECK.cards[id]) delete DECK.cards[id]; if(!left) break; } }
  logD(DECK,null,c.n,tgt-cur); persist(DECK); afterDeckChange([c.k]); toast(tgt<n?`${c.n}: ${tgt} (limit 4 kart o tej nazwie)`:`${c.n}: ${tgt} w talii`); }
const KEYS=[["<kbd>+</kbd> albo <kbd>A</kbd>","dodaj 1 kopię karty pod kursorem (albo otwartej w podglądzie)"],["<kbd>−</kbd> albo <kbd>R</kbd>","zabierz 1 kopię"],["<kbd>0</kbd> – <kbd>9</kbd>","ustaw liczbę kopii"],["<kbd>Spacja</kbd>","wyczyść wyszukiwarkę i przejdź do niej"],["<kbd>←</kbd> <kbd>→</kbd>","poprzednia / następna karta w podglądzie"],["<kbd>S</kbd>","zmień kolejność kart w talii"],["<kbd>Ctrl</kbd>+<kbd>Z</kbd>","cofnij"],["<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>","ponów"],["<kbd>H</kbd>","ta pomoc"],["<kbd>Esc</kbd>","zamknij okno"]];
function showKeys(){ const kh=$("#khint"); if(kh) kh.remove();
  $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="ioTitle" style="font-family:var(--f-display);margin:0;font-size:26px">Skróty klawiszowe</h2><p class="hint">Działają w trybie zaawansowanym. Najedź myszą na kartę w siatce albo w talii i naciśnij klawisz.</p><div class="keys">${KEYS.map(([k,t])=>`<span>${k}</span><span>${t}</span>`).join("")}</div>`;
  openIo(); $("#ioBox [data-close]").focus(); }
function showKeysHint(){ if(!matchMedia("(hover:hover)").matches||$("#khint")) return; const d=document.createElement("div"); d.id="khint"; d.setAttribute("role","status");
  d.innerHTML=`<span>W trybie zaawansowanym działają skróty klawiszowe.</span><button class="btn primary" type="button" id="khShow">Pokaż skróty</button><button class="btn" type="button" id="khX" aria-label="Zamknij podpowiedź">✕</button>`;
  document.body.appendChild(d); $("#khShow").onclick=showKeys; $("#khX").onclick=()=>d.remove(); setTimeout(()=>d.isConnected&&d.remove(),15000); }
document.addEventListener("pointerover",e=>{ const t=e.target.closest&&e.target.closest("#grid .tile,.dline,.mbline"); if(t){ const o=t.querySelector("[data-open]"); HOVER=o?o.dataset.open:null; } });
document.addEventListener("pointerout",e=>{ const t=e.target.closest&&e.target.closest("#grid .tile,.dline,.mbline"); if(t&&!t.contains(e.relatedTarget)) HOVER=null; });
document.addEventListener("keydown",e=>{
  const typing=e.target.closest&&e.target.closest("input,textarea,select,[contenteditable]");
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&/^[zZyY]$/.test(e.key)){ if(typing) return; e.preventDefault(); (e.key==="y"||e.key==="Y"||e.shiftKey)?redo():undo(); return; }
  if(!ADV||typing||e.ctrlKey||e.metaKey||e.altKey) return;
  const cardOpen=!$("#cardModal").hidden, other=["#ioModal","#playModal","#wizModal"].some(id=>!$(id).hidden);
  if(e.key==="h"||e.key==="H"||e.key==="?"){ if(other) return; e.preventDefault(); showKeys(); return; }
  if(other&&!cardOpen) return;
  const pid=cardOpen?MODAL:HOVER;
  if(pid&&(e.key==="+"||e.key==="="||e.key==="a"||e.key==="A")){ e.preventDefault(); addCard(pid,1); return; }
  if(pid&&(e.key==="-"||e.key==="r"||e.key==="R")){ e.preventDefault(); removeByKey(PRINTS[pid].k); return; }
  if(pid&&/^[0-9]$/.test(e.key)){ e.preventDefault(); setQty(pid,+e.key); return; }
  if(cardOpen||other) return;
  if(e.key===" "&&!(e.target.closest&&e.target.closest("button,a,summary,[tabindex]"))){ e.preventDefault(); const q=innerWidth<=760?$("#q2"):$("#q"); $("#q").value=""; $("#q2").value=""; if(S.q){ S.q=""; refresh(); } q.focus(); return; }
  if(e.key==="s"||e.key==="S"){ DSORT=DSORT?0:1; lsSet("ptcg-dsort",DSORT); renderDeck(); toast(DSORT?"Talia: kolejność alfabetyczna.":"Talia: kolejność według rodzaju i liczby kopii."); }
});
document.addEventListener("click",e=>{ const t=e.target.closest("[data-hand],[data-deckimg],[data-tdecks],[data-takedeck],[data-print]"); if(!t) return;
  if(t.hasAttribute("data-hand")) showHand(); else if(t.hasAttribute("data-deckimg")) deckImage(); else if(t.hasAttribute("data-tdecks")) showTDecks(); else if(t.dataset.takedeck!=null) takeTDeck(+t.dataset.takedeck); else if(t.hasAttribute("data-print")) printList(); });

