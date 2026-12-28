const FILE_MODE=location.protocol==="file:";
let SRV={lab:false,zapis:false}; const SRVT="Działa tylko na serwerze domowym.", SRVD=` disabled title="${SRVT}"`;
const SRVOFF=(h,t,b="")=>`<div class="gres srvoff"><h3>${h}</h3><p class="hint" style="font-size:12px">${t}</p>${b}</div>`;
const loadData=n=>FILE_MODE?new Promise((ok,no)=>{ const sc=document.createElement("script"); sc.src=`data/${n}.js`; sc.onload=()=>{ const v=(window.__PKD||{})[n]; v?ok(v):no(new Error(n)); }; sc.onerror=()=>no(new Error(n)); document.head.appendChild(sc); }):fetch(`data/${n}.json`).then(r=>{ if(!r.ok) throw new Error(n); return r.json(); });
let DECKS={}, DECK=null, store="local", dbUser=null, dbCol=null, saveTimers={};
const LS_KEY="ptcg-decks";
const isMetaDoc=(id,x)=>(typeof id==="string"&&id.startsWith("__"))||Boolean(x&&x._meta==="camp");
function lsLoad(){try{const raw=JSON.parse(localStorage.getItem(LS_KEY)||"{}")||{}; for(const k of Object.keys(raw)) if(isMetaDoc(k,raw[k])) delete raw[k]; return raw;}catch(e){return {}}}
function lsSave(){try{localStorage.setItem(LS_KEY,JSON.stringify(DECKS))}catch(e){}}
/* @if pages */
function syncKey(){ return "ptcg-synced-"+(store==="local"?"x":store)+pgKodSuf(); }
/* @else */
function syncKey(){ return "ptcg-synced-"+(store==="local"?"x":store); }
/* @endif */
function syncLoad(k){ try{ const a=JSON.parse(localStorage.getItem(k||syncKey())); return Array.isArray(a)?new Set(a):null; }catch(e){ return null; } }
function syncSave(set,k){ try{ localStorage.setItem(k||syncKey(),JSON.stringify([...set])); }catch(e){} }
function syncMark(id,on){ if(store==="local") return; const st=syncLoad()||new Set(); if(on?st.has(id):!st.has(id)) return; on?st.add(id):st.delete(id); syncSave(st); }
/* talie usunięte z serwera 25.11, zanim strona zaczęła pamiętać usunięcia – nie odsyłamy ich z żadnego urządzenia */
const DECK_GONE=new Set("dmww401mptvta dmww403es4ren dmww4052za9la dmww40xik5pqp dmww40z26h2nw dmww410n2ch60 dmww425zvj0q3 dmww427ijnbl5 dmww4296q0c1j dmww43331o1ui dmww434kq9hfu dmww43673zsao dmww45n0m7vtm dmww45oj88obm dmww45q471j2z dmww47lvk1xfc".split(" "));
function activeId(){try{return localStorage.getItem("ptcg-active")}catch(e){return null}}
function setActive(id){try{id?localStorage.setItem("ptcg-active",id):localStorage.removeItem("ptcg-active")}catch(e){} }
async function initStore(){
  DECKS=lsLoad(); pickActive(); renderDeck(); rerenderGrid(); updateBnav(); paintSim();
  try{
    let kind="db";
/* @if pages */
    if(pgAcc()){ dbCol=pgCol(); kind="server"; STORE_LBL.server="Twoje konto (kod)"; labLoadEff(); }
    else if(!window.claude||!window.claude.use){
      if(FILE_MODE||PAGES){ store="local"; dbCol=null; paintStoreNote(); if(PAGES) labLoadEff(); return; }
/* @else */
    if(!window.claude||!window.claude.use){
      if(FILE_MODE){ paintStoreNote(); return; }
/* @endif */
      const st=await fetch("api/status",{cache:"no-store"}).then(r=>r.ok?r.json():null).catch(()=>null);
      if(!st||!st.decks) return; dbCol=serverCol(); STORE_LBL.server=st.label||STORE_LBL.server; kind="server"; SRV=Object.assign({lab:true,zapis:true},st.funkcje||{}); if(/[?&]nosrv/.test(location.search)) SRV={lab:false,zapis:false};
    } else {
      const [db,user]=await Promise.all([window.claude.use("db"),window.claude.use("user")]);
      if(!db||!user) return; const uid=await user.id(); if(!uid) return;
      dbCol=db.collection("data/users/"+uid);
    }
    const snap=await dbCol.get();
    const remote={}; let campDoc=null;
    snap.docs.forEach(d=>{const x=d.data(); if(isMetaDoc(d.id,x)){ if(d.id==="__camp_progress"||(x&&x._meta==="camp")) campDoc=x; return; } if(x&&x.cards) remote[d.id]={...JSON.parse(JSON.stringify(x)),id:d.id}}); // deep copy: account data is read-only
    // migrate local-only decks
    // keep whichever copy is newer; send local-only or newer local decks to the account
/* @if pages */
    const sk="ptcg-synced-"+kind+pgKodSuf(), seen=syncLoad(sk)||new Set(), onSrv=new Set(Object.keys(remote));
/* @else */
    const sk="ptcg-synced-"+kind, seen=syncLoad(sk)||new Set(), onSrv=new Set(Object.keys(remote));
/* @endif */
    for(const d of Object.values(DECKS)){ const rm=remote[d.id];
      if(!rm&&(seen.has(d.id)||DECK_GONE.has(d.id))) continue; // była w programie, a już jej nie ma → usunięta gdzie indziej
      if(!rm||(d.updated||0)>(rm.updated||0)){ try{ const r=await dbCol.doc(d.id).set(stripDeck(d)); if(r&&r.ver) d.ver=r.ver; onSrv.add(d.id); remote[d.id]=d; }catch(e){ if(!(e&&(e.code==="conflict"||e.code==="gone"))) remote[d.id]=d; } } }
    syncSave(onSrv,sk);
    const curId=DECK&&DECK.id;
    DECKS=remote; store=kind; lsSave(); paintStoreNote(); if(curId&&DECKS[curId]) DECK=DECKS[curId]; else pickActive();
/* @if pages */
    if(PAGES&&pgAcc()&&store==="server"){ try{ if(typeof campKto==="function") campKto(true); if(typeof campSyncMerge==="function") campSyncMerge(campDoc); }catch(e){} }
/* @endif */
    renderDeck(); rerenderGrid(); updateBnav(); paintSim(); if(READY&&gymOn()) renderGym(); if(READY&&labOn()) renderLab();
/* @if pages */
  }catch(e){ store="local"; dbCol=null; renderDeck(); paintStoreNote(); }
/* @else */
  }catch(e){ store="local"; renderDeck(); }
/* @endif */
}
const STORE_LBL={db:"Twoje konto claude.ai",server:"ten komputer",local:"ta przeglądarka"};
function serverCol(){ const u=id=>"api/decks/"+encodeURIComponent(id);
  const chk=r=>{ if(!r.ok){ const e=new Error("HTTP "+r.status); if(r.status===507) e.code="quota_exceeded"; throw e; } return r; };
  return { get:async()=>{ const a=await fetch("api/decks",{cache:"no-store"}).then(chk).then(r=>r.json()); return {docs:Object.entries(a).map(([id,x])=>({id,data:()=>x}))}; },
    doc:id=>({ set:o=>fetch(u(id),{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)}).then(async r=>{ if(r.status===409||r.status===410){ const j=await r.json().catch(()=>({})); const e=new Error("HTTP "+r.status); e.code=r.status===409?"conflict":"gone"; e.deck=j.deck; throw e; } chk(r); return r.json().catch(()=>({})); }), delete:()=>fetch(u(id),{method:"DELETE"}).then(chk) }) }; }
const stripDeck=d=>{const o={name:d.name,cards:d.cards,updated:d.updated||Date.now(),ver:d.ver||0}; for(const k of ["star","atk","notes","log","maybe"]) if(d[k]&&(typeof d[k]!=="object"||Object.keys(d[k]).length)) o[k]=d[k]; return o;};
/* @if pages */
function paintStoreNote(){ pgSyncRep(); const el=$("#storeNote"); if(!el) return; if(PAGES&&store==="server"){ el.innerHTML="Talie zapisują się na Twoim koncie (kod), więc są takie same na każdym urządzeniu, na którym wpiszesz ten kod."+pgNoteHtml(); return; } if(PAGES&&store==="local"&&ZBIERACZ_URL){ el.innerHTML="Talie zapisują się w tej przeglądarce."+(pgKod()?" Konto niedostępne (zły kod lub brak połączenia).":"")+pgNoteHtml(); return; }
  el.textContent=store==="db"?"Talie zapisują się na Twoim koncie claude.ai i widzisz je tylko Ty. Gdy zapis na koncie jest niedostępny, zostają w tej przeglądarce.":store==="server"?`Talie zapisują się w programie (${STORE_LBL.server}), więc są takie same na każdym urządzeniu, które go używa.`:FILE_MODE?"Talie zapisują się w tej przeglądarce (Pokédex otwarty z pliku). Nie czyść danych przeglądarki, bo talie znikną.":"Talie zapisują się w tej przeglądarce."; }
/* @else */
function paintStoreNote(){ const el=$("#storeNote"); if(!el) return; el.textContent=store==="db"?"Talie zapisują się na Twoim koncie claude.ai i widzisz je tylko Ty. Gdy zapis na koncie jest niedostępny, zostają w tej przeglądarce.":store==="server"?`Talie zapisują się w programie (${STORE_LBL.server}), więc są takie same na każdym urządzeniu, które go używa.`:FILE_MODE?"Talie zapisują się w tej przeglądarce (Pokédex otwarty z pliku). Nie czyść danych przeglądarki, bo talie znikną.":"Talie zapisują się w tej przeglądarce."; }
/* @endif */
function pickActive(){ const a=activeId(); DECK=DECKS[a]||null; if(innerWidth>1100){ deckOpen=true; deckCollapsed=false; } else if(DECK&&!deckOpenSet){ deckOpen=innerWidth>760; deckCollapsed=innerWidth<=1100; } $("#app").classList.toggle("nodeck",!deckOpen); }
/* zapisy talii: jedna kolejka na talię, wersja (ver) chroni przed nadpisaniem zmian z innego urządzenia (409), usunięte talie nie wracają (410) */
const SAVE_Q={}, INFLIGHT=new Set(), GONE_LOCAL=new Set();
function qDeck(id,run){ SAVE_Q[id]=(SAVE_Q[id]||Promise.resolve()).then(run,run); return SAVE_Q[id]; }
function persist(d){
  d.updated=Date.now(); lsSave();
  if(store!=="local"&&dbCol){ clearTimeout(saveTimers[d.id]); saveTimers[d.id]=setTimeout(()=>{ delete saveTimers[d.id]; srvSave(d.id); },700); }
}
function srvSave(id){ return qDeck(id,async()=>{ const d=DECKS[id]; if(!d||!dbCol) return; const o=stripDeck(d);
    const force=store==="server"&&(GONE_LOCAL.has(id)||d._przywroc); if(force){ o.przywroc=true; delete o.ver; }
    INFLIGHT.add(id);
    try{ const r=await dbCol.doc(id).set(o); GONE_LOCAL.delete(id); const cur=DECKS[id]; if(cur){ delete cur._przywroc; if(r&&r.ver){ cur.ver=r.ver; cur._savedAt=Date.now(); } lsSave(); } syncMark(id,true); }
    catch(e){ const nm=(DECKS[id]||{}).name||"";
      if(e&&e.code==="conflict"&&e.deck&&e.deck.cards){ DECKS[id]={...e.deck,id}; if(DECK&&DECK.id===id) DECK=DECKS[id]; lsSave(); deckSwitched(); if($("#decksModal")&&!$("#decksModal").hidden) renderDecks(); toast(`Talia „${nm}” zmieniła się na innym urządzeniu – wczytano nowszą wersję.`); }
      else if(e&&e.code==="gone"){ deckGone(id); toast(`Talia „${nm}” została usunięta na innym urządzeniu.`); }
      else if(e&&e.code==="quota_exceeded") toast("Brak miejsca na koncie – usuń starą talię."); else if(!saveWarned){ saveWarned=true; console.warn(e); toast(store==="db"?"Nie udało się zapisać na koncie – talia zostaje w tej przeglądarce.":"Nie udało się zapisać na serwerze – talia zostaje w tej przeglądarce."); } }
    finally{ INFLIGHT.delete(id); } }); }
function deckGone(id){ delete DECKS[id]; lsSave(); syncMark(id,false); if(DECK&&DECK.id===id){ DECK=null; pickActive(); } deckSwitched(); if($("#decksModal")&&!$("#decksModal").hidden) renderDecks(); }
async function removeDeck(id){ clearTimeout(saveTimers[id]); delete saveTimers[id]; delete DECKS[id]; GONE_LOCAL.add(id); lsSave(); if(store!=="local"&&dbCol) return qDeck(id,async()=>{ try{await dbCol.doc(id).delete(); syncMark(id,false);}catch(e){ console.warn(e); } }); }
/* inna karta albo inne urządzenie zmieniło talie → wczytaj z serwera (pomija talie, które właśnie się zapisują) */
let srvRefBusy=false, srvRefT=null;
async function srvRefresh(){ if(store!=="server"||!dbCol||srvRefBusy) return; srvRefBusy=true; const t0=Date.now();
  try{ const snap=await dbCol.get(); const remote={}; let campDoc=null;
    snap.docs.forEach(x=>{ const v=x.data(); if(isMetaDoc(x.id,v)){ if(x.id==="__camp_progress"||(v&&v._meta==="camp")) campDoc=v; return; } if(v&&v.cards) remote[x.id]={...JSON.parse(JSON.stringify(v)),id:x.id}; });
    const busy=id=>saveTimers[id]||INFLIGHT.has(id); let ch=false;
    for(const [id,rm] of Object.entries(remote)){ if(busy(id)||GONE_LOCAL.has(id)) continue; const cur=DECKS[id];
      if(!cur||(rm.ver||0)>(cur.ver||0)){ DECKS[id]=rm; if(DECK&&DECK.id===id) DECK=rm; ch=true; } }
    for(const [id,d] of Object.entries(DECKS)) if(!remote[id]&&!busy(id)&&(d.ver||0)>0&&!((d._savedAt||0)>=t0)){ delete DECKS[id]; if(DECK&&DECK.id===id){ DECK=null; } ch=true; }
    if(ch){ lsSave(); if(!DECK) pickActive(); deckSwitched(); if($("#decksModal")&&!$("#decksModal").hidden) renderDecks(); }
/* @if pages */
    if(PAGES&&pgAcc()&&campDoc){ try{ if(typeof campSyncMerge==="function"&&!CAMP_SYNC.resetPending) campSyncMerge(campDoc); }catch(e){} }
/* @endif */
  }catch(e){ console.warn(e); } finally{ srvRefBusy=false; } }
function srvRefreshSoon(){ clearTimeout(srvRefT); srvRefT=setTimeout(srvRefresh,400); }
document.addEventListener("visibilitychange",()=>{ if(!document.hidden) srvRefreshSoon(); });
addEventListener("storage",e=>{ if(e.key===LS_KEY) srvRefreshSoon(); });
function newDeck(name){ deckOpenSet=true; if(innerWidth>760) deckOpen=true; const id="d"+Date.now().toString(36)+Math.random().toString(36).slice(2,6); const d={id,name:name||"Nowa talia",cards:{},updated:Date.now()}; logD(d,"Utworzono talię"); DECKS[id]=d; DECK=d; setActive(id); persist(d); return d; }
const deckQtyByKey=k=>{ if(!DECK) return 0; let n=0; for(const [pid,q] of Object.entries(DECK.cards)){ const p=PRINTS[pid]; if(p&&p.k===k) n+=q; } return n; };
function nameQty(name){ let n=0; for(const [pid,q] of Object.entries(DECK.cards)){ const p=PRINTS[pid]; if(p&&BYKEY[p.k].n===name) n+=q; } return n; }
/* cofnij / ponów: migawki wszystkich talii przed każdą zmianą (kilka zmian w jednym kliknięciu = jedna migawka) */
const HIST={u:[],r:[]}; let snapLock=false;
const deckState=()=>({decks:JSON.parse(JSON.stringify(DECKS)),active:DECK&&DECK.id});
function snap(label){ if(snapLock) return; snapLock=true; setTimeout(()=>snapLock=false,0); HIST.u.push({label,...deckState()}); if(HIST.u.length>50) HIST.u.shift(); HIST.r.length=0; paintUndo(); }
function applyState(st){ for(const id of Object.keys(DECKS)) if(!st.decks[id]) removeDeck(id);
  for(const [id,d] of Object.entries(st.decks)) if(JSON.stringify(DECKS[id])!==JSON.stringify(d)){ if(DECKS[id]) d.ver=DECKS[id].ver; DECKS[id]=d; persist(d); }
  DECK=DECKS[st.active]||null; setActive(DECK&&DECK.id); deckSwitched(); }
function undo(){ const e=HIST.u.pop(); if(!e){ toast("Nie ma czego cofnąć."); return; } HIST.r.push({label:e.label,...deckState()}); applyState(e); paintUndo(); toast("Cofnięto: "+e.label); }
function redo(){ const e=HIST.r.pop(); if(!e){ toast("Nie ma czego ponowić."); return; } HIST.u.push({label:e.label,...deckState()}); applyState(e); paintUndo(); toast("Ponowiono: "+e.label); }
function paintUndo(){ const last=HIST.u[HIST.u.length-1], nx=HIST.r[HIST.r.length-1];
  for(const b of [$("#dUndo"),$("#gUndo")]) if(b){ b.disabled=!last; b.title=last?"Cofnij: "+last.label:"Nie ma czego cofnąć"; }
  const g=$("#gUndo"); if(g) g.hidden=!last; const r=$("#dRedo"); if(r){ r.disabled=!nx; r.title=nx?"Ponów: "+nx.label:"Nie ma czego ponowić"; } }
/* historia zmian talii (ostatnie 50 wpisów) */
function logD(d,txt,name,delta){ if(!d) return; const L=d.log||(d.log=[]), now=Date.now(), last=L[L.length-1];
  if(name&&last&&last.n===name&&now-last.t<60000&&Math.sign(last.d)===Math.sign(delta)){ last.d+=delta; last.t=now; }
  else L.push(name?{t:now,n:name,d:delta}:{t:now,x:txt});
  if(L.length>50) L.splice(0,L.length-50); }
const fmtT=t=>new Date(t).toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
const plN=(n,a,b,c)=>n===1?a:(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?b:c; /* 1 karta / 2 karty / 5 kart */
function addCard(pid,delta=1){
  const p=PRINTS[pid]; if(!p) return; const c=BYKEY[p.k];
  if(DECK&&delta>0&&!c.basicE&&nameQty(c.n)>=4){ toast(`Masz już 4 karty ${c.n} – więcej nie wolno.`); return; }
  if(DECK&&delta>0&&c.ace&&deckInfo().ace>=1){ toast("W talii może być tylko 1 karta ACE SPEC."); return; }
  snap(`${delta>0?"dodanie":"zabranie"} ${c.n}`);
  if(!DECK){ newDeck(DECK_NAME_FOR(c)); toast("Utworzyłem nową talię."); }
  DECK.cards[pid]=(DECK.cards[pid]||0)+delta; if(DECK.cards[pid]<=0) delete DECK.cards[pid]; logD(DECK,null,c.n,delta);
  persist(DECK); afterDeckChange([c.k]);
  if(delta>0){ const n=deckInfo().n; toast(n>60?`Dodano ${c.n} · w talii ${n}/60 – o ${n-60} ${plN(n-60,"kartę","karty","kart")} za dużo!`:`Dodano ${c.n} · w talii ${n}/60`); }
}
function removeByKey(k,quiet){ if(!DECK) return; const pid=Object.keys(DECK.cards).filter(id=>PRINTS[id]&&PRINTS[id].k===k).pop(); if(!pid) return; if(quiet){ DECK.cards[pid]--; if(DECK.cards[pid]<=0) delete DECK.cards[pid]; logD(DECK,null,BYKEY[k].n,-1); } else addCard(pid,-1); }
function afterDeckChange(keys){
  renderDeck(); if(keys&&!S.inDeck) updateTiles(keys); else rerenderGrid();
  if(MODAL) openCard(MODAL,true); if(WIZ.open) renderWiz(); updateBnav(true); paintSim();
}
function updateTiles(keys){ const names=new Set(keys.map(k=>BYKEY[k]&&BYKEY[k].n));
  document.querySelectorAll("#grid .tile,#arcGrid .tile").forEach(t=>{ const c=BYKEY[t.dataset.k], p=PRINTS[t.dataset.p]; if(!c||!p||!names.has(c.n)) return;
    const fa=document.activeElement, role=t.contains(fa)?(fa.dataset.add?"[data-add]":fa.dataset.tsub?"[data-tsub]":"[data-open]"):null;
    const tmp=document.createElement("div"); tmp.innerHTML=tileHtml({c,p}); const n=tmp.firstElementChild; t.replaceWith(n);
    if(role){ const f=n.querySelector(role); (f&&!f.disabled?f:n.querySelector("[data-open]")).focus(); }
    if(keys.includes(c.k)){ const a=n.querySelector(".tqadd"); if(a&&!a.disabled) a.classList.add("pop"); } }); }
function updateBnav(bump){ const b=$("#bnDeck"); if(!b) return; const n=deckInfo().n; b.innerHTML=`<b>${DECK?n+"/60":"Talia"}</b><small>${DECK?esc(DECK.name):"utwórz talię"}</small>${DECK?`<i class="bprog"><span style="width:${Math.min(100,n/60*100)}%"></span></i>`:""}`; const b2=$("#bnDecks"); if(b2){ const dc=Object.keys(DECKS).length; const sm=b2.querySelector("small"); if(sm) sm.textContent=dc?dc+(dc===1?" talia":dc%10>=2&&dc%10<=4&&(dc%100<10||dc%100>=20)?" talie":" talii"):"lista talii"; } $("#deckToggle").textContent=DECK?`Talia ${n}/60`:"Talie"; b.setAttribute("aria-pressed",String(deckOpen)); if(bump){ b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); } }
function deckStats(){
  const st={n:0,P:0,T:0,E:0,issues:[]}; if(!DECK) return st;
  const byName={}; let ace=0, basic=0;
  for(const [pid,q] of Object.entries(DECK.cards)){ const p=PRINTS[pid]; if(!p) continue; const c=BYKEY[p.k]; st.n+=q; st[c.c]+=q; if(!c.basicE) byName[c.n]=(byName[c.n]||0)+q; if(c.ace) ace+=q; if(c.c==="P"&&c.stage==="Basic") basic+=q; }
  if(st.n!==60) st.issues.push(st.n<60?`Brakuje ${60-st.n} ${plN(60-st.n,"karty","kart","kart")} do 60.`:`O ${st.n-60} ${plN(st.n-60,"kartę","karty","kart")} za dużo (limit 60).`);
  Object.entries(byName).filter(([,q])=>q>4).forEach(([n,q])=>st.issues.push(`${n}: ${q} kopie (maks. 4).`));
  if(ace>1) st.issues.push(`ACE SPEC: ${ace} karty (maks. 1 w talii).`);
  if(st.n&&!basic) st.issues.push("Brak Pokémona Basic.");
  return st;
}
let deckOpen=false, deckCollapsed=false, deckOpenSet=false, saveWarned=false;
/* Panel talii: po kliknięciu + albo − karta zostaje na swoim miejscu (także ta z liczbą 0), żeby drugi klik trafił w tę samą. Układ według liczby wraca, gdy kursor wyjdzie z panelu, po kliknięciu poza nim i po zmianie talii. */
const DKH={on:false,deck:null,sort:0,ord:{},pid:null};
function dkHoldOff(paint){ if(!DKH.on) return; DKH.on=false; DKH.pid=null; const a=document.activeElement; if(paint&&!(a&&a.closest&&a.closest("#deck")&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))) renderDeck(); }
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("#deck .dline [data-inc],#deck .dline [data-dec]"); if(b){ DKH.on=true; DKH.pid=b.dataset.inc||b.dataset.dec; } else if(!(e.target.closest&&e.target.closest("#deck"))) dkHoldOff(false); },true);
$("#deck").addEventListener("pointerleave",e=>{ if(e.pointerType==="mouse") dkHoldOff(true); });
function dkHoldSort(g,arr){ const old=DKH.ord[g];
  if(DKH.on&&old){ const now=new Map(arr.map(x=>[x[0].id,x])), out=old.filter(id=>PRINTS[id]).map(id=>now.get(id)||[PRINTS[id],0]), known=new Set(old);
    arr.forEach((x,i)=>{ if(known.has(x[0].id)) return; let at=0; for(let j=i-1;j>=0;j--){ const k=out.findIndex(y=>y[0].id===arr[j][0].id); if(k>=0){ at=k+1; break; } } out.splice(at,0,x); });
    arr.length=0; arr.push(...out); }
  DKH.ord[g]=arr.map(x=>x[0].id); }
function renderDeck(){
  if(!DECK||DKH.deck!==DECK.id||DKH.sort!==DSORT){ DKH.on=DKH.on&&!!DECK&&DKH.deck===DECK.id&&DKH.sort===DSORT; DKH.deck=DECK?DECK.id:null; DKH.sort=DSORT; DKH.ord={}; }
  const dkY=()=>{ const b=DKH.on&&DKH.pid&&document.querySelector(`#deck .dline [data-inc="${DKH.pid}"]`); return b?b.getBoundingClientRect().top:null; }, y0=dkY();
  const el=$("#deck"), qaF=document.activeElement&&document.activeElement.id==="dqaIn"?document.activeElement.selectionStart:null; const effOpen=innerWidth>1100?true:deckOpen; if(innerWidth>1100){ deckOpen=true; deckCollapsed=false; } $("#app").classList.toggle("nodeck",!effOpen);
  $("#deckToggle").setAttribute("aria-pressed",String(Boolean(window.DKF&&window.DKF.on)));
  const opts=Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0)).map(d=>`<option value="${d.id}"${DECK&&d.id===DECK.id?" selected":""}>${esc(d.name)}</option>`).join("");
  let h=`<div class="dhead"><div class="r" style="display:flex"><select id="deckSel" aria-label="Wybierz talię"><option value="">— wybierz talię —</option>${opts}</select><button class="btn" type="button" id="dNew">Nowa</button><button class="btn only-narrow" type="button" id="dCollapse" aria-label="${innerWidth<=760?"Zamknij panel talii":"Zwiń panel talii"}">${innerWidth<=760?"Zamknij ✕":deckCollapsed?"▲":"▼"}</button></div>`;
  if(DECK&&deckCollapsed&&innerWidth>760){ h+=`<div class="dmini"><b>${deckInfo().n}</b>/60 · ${esc(DECK.name)}</div>`; }
  const undoRow=`<div class="dacts"><button class="btn undo-btn" type="button" id="dUndo">↶ Cofnij</button><button class="btn undo-btn adv-only" type="button" id="dRedo">↷ Ponów</button><button class="btn dkfopen" type="button" data-dkf title="Edytor talii na cały ekran">⛶ Pełny ekran</button><button class="btn" type="button" data-dkall title="Przegląd i zarządzanie wszystkimi taliami">☰ Wszystkie talie (${Object.keys(DECKS).length})</button>${DECK?`<button class="btn" type="button" data-dkanx="${esc(DECK.id)}" title="Pełna analiza tej talii">📊 Analiza</button>`:""}</div>`;
  if(!DECK){ h+=(HIST.u.length||HIST.r.length?undoRow:"")+`<div class="dempty">Utwórz talię albo wybierz zapisaną. Potem dodawaj karty przyciskiem <b>+</b> pod kartą lub w podglądzie.<br><br><button class="btn primary" type="button" data-wizopen>Zbuduj talię z kreatorem</button> ${TDECKS.length?`<button class="btn" type="button" data-tdecks>Gotowe talie z turniejów</button> `:""}<button class="btn" type="button" id="dImport2">Importuj listę z PTCG Live</button>${Object.keys(DECKS).length?` <button class="btn" type="button" data-dkall>Moje talie (${Object.keys(DECKS).length})</button>`:""}</div><div class="store">${"Zapis: "+STORE_LBL[store]}</div></div>`; el.innerHTML=h; bindDeck(); return; }
  const st=deckStats();
  h+=undoRow+`<input class="dname" id="dName" maxlength="60" value="${esc(DECK.name)}" aria-label="Nazwa talii">
  <div class="dcount${st.n>60?" over":""}"><b>${st.n}</b>/60<span class="bar"><i style="width:${Math.min(100,st.n/60*100)}%"></i></span></div>
  <div class="dsplit"><span>Pokémon ${st.P}</span><span>Trener ${st.T}</span><span>Energia ${st.E}</span></div>
  <div class="issues">${st.issues.length?st.issues.map(i=>`<span class="bad">• ${esc(i)}</span>`).join(""):`<span class="ok">✓ Talia spełnia zasady Standardu</span>`}</div>${qaHtml()}</div><div class="dlist">`;
/* @if kreator */
  if(window.FAN_REG) h+=FAN_REG.brakujaceHtml(DECK);
/* @endif */
  const groups={P:[],T:[],E:[]};
  for(const [pid,q] of Object.entries(DECK.cards)){ const p=PRINTS[pid]; if(!p) continue; groups[BYKEY[p.k].c].push([p,q]); }
  const lbl={P:"Pokémon",T:"Trener",E:"Energia"};
  const order={P:a=>a,T:null,E:null};
  let any=false;
  for(const g of ["P","T","E"]){ const arr=groups[g]; if(!arr.length&&!(DKH.on&&(DKH.ord[g]||[]).length)) continue; any=true;
    const tsub={Supporter:0,Item:1,Tool:2,Stadium:3};
    if(DSORT===1) arr.sort((a,b)=>BYKEY[a[0].k].n.localeCompare(BYKEY[b[0].k].n)||b[1]-a[1]); else arr.sort((a,b)=>g==="T"?((tsub[BYKEY[a[0].k].sub]??9)-(tsub[BYKEY[b[0].k].sub]??9)||b[1]-a[1]||BYKEY[a[0].k].n.localeCompare(BYKEY[b[0].k].n)):(b[1]-a[1]||BYKEY[a[0].k].n.localeCompare(BYKEY[b[0].k].n)));
    dkHoldSort(g,arr);
    h+=`<div class="dsec"><span>${lbl[g]}</span><span>${arr.reduce((n,x)=>n+x[1],0)}</span></div>`;
    arr.forEach(([p,q])=>{const c=BYKEY[p.k];h+=`<div class="dline${ADV?" hasmb":""}${q?"":" is-zero"}"><button class="mini" type="button" data-open="${p.id}" style="${bg(p,"t")}" aria-label="Podgląd ${esc(c.n)}"></button><div class="nm">${esc(c.n)}<small>${SETS[p.s].c} ${esc(p.n)}</small></div><div class="qty"><button type="button" data-dec="${p.id}" aria-label="Odejmij 1× ${esc(c.n)}"${q?"":" disabled"}>−</button><b>${q}</b><button type="button" data-inc="${p.id}" aria-label="Dodaj 1× ${esc(c.n)}"${(!c.basicE&&nameQty(c.n)>=4)||(c.ace&&deckInfo().ace>=1)?" disabled":""}>+</button></div>${ADV?`<button type="button" class="tomb" data-tomaybe="${p.id}" title="Przenieś 1 kopię do listy „do rozważenia”" aria-label="Przenieś 1× ${esc(c.n)} do rozważenia">↓</button>`:""}</div>`});
  }
  if(!any) h+=`<div class="dempty">Talia jest pusta. Dodaj karty przyciskiem <b>+</b>.</div>`;
  h+=`</div>${ADV?maybeHtml()+notesHtml()+histHtml():""}${deckExtras()}<div class="dtools"><button class="btn" type="button" data-hand>Wylosuj rękę</button><button class="btn" type="button" data-deckimg>Zapisz jako obrazek</button>${TDECKS.length?`<button class="btn" type="button" data-tdecks>Gotowe talie</button>`:""}<button class="btn adv-only" type="button" data-print>Lista na turniej</button></div><div class="dfoot"><button class="btn primary" type="button" id="dExport">Eksport</button><button class="btn" type="button" id="dImport">Import</button><button class="btn" type="button" id="dDup">Duplikuj</button><button class="btn danger" type="button" id="dDel">Usuń</button><span class="store" style="width:100%">${store==="db"?"Zapisano na Twoim koncie claude.ai":store==="server"?"Zapisano: "+esc(STORE_LBL.server):"Zapisano w tej przeglądarce"}</span></div>`;
  el.innerHTML=h; bindDeck();
  if(y0!=null){ const y1=dkY(); if(y1!=null&&Math.abs(y1-y0)>1) for(let p=document.querySelector("#deck .dlist");p&&p!==document.body;p=p.parentElement) if(p.scrollHeight>p.clientHeight+1&&/auto|scroll/.test(getComputedStyle(p).overflowY)){ p.scrollTop+=y1-y0; break; } } /* komunikat nad listą zmienił wysokość: przycisk zostaje pod palcem */
  if(qaF!=null){ const i=$("#dqaIn"); if(i){ i.focus(); i.setSelectionRange(qaF,qaF); } }
}
function maybeHtml(){ const mb=Object.entries(DECK.maybe||{}).filter(([id,q])=>PRINTS[id]&&q>0), n=mb.reduce((a,[,q])=>a+q,0);
  return `<details class="dmaybe"${n?" open":""}><summary>Do rozważenia (${n})</summary>${n?mb.map(([id,q])=>{ const p=PRINTS[id], c=BYKEY[p.k]; return `<div class="mbline"><button class="mini" type="button" data-open="${id}" style="${bg(p,"t")}" aria-label="Podgląd ${esc(c.n)}"></button><div class="nm">${esc(c.n)}<small>${SETS[p.s].c} ${esc(p.n)}</small></div><div class="qty"><button type="button" data-mbdec="${id}" aria-label="Odejmij">−</button><b>${q}</b><button type="button" data-mbinc="${id}" aria-label="Dodaj">+</button></div><button class="btn" type="button" data-frommaybe="${id}" title="Przenieś 1 kopię do talii">↑ do talii</button></div>`; }).join(""):`<p class="hint" style="font-size:12.5px">Odkładasz tu karty, których nie chcesz jeszcze w talii. Nie liczą się do 60 i nie trafiają do eksportu. Dodasz je przyciskiem ↓ przy karcie w talii albo „Do rozważenia” w podglądzie karty.</p>`}</details>`; }
function notesHtml(){ return `<label class="dnotes"><span>Notatki</span><textarea id="dNotes" rows="3" placeholder="np. plan gry, co zmienić po turnieju…">${esc(DECK.notes||"")}</textarea></label>`; }
function histHtml(){ const L=(DECK.log||[]).slice().reverse();
  return `<details class="dhist"><summary>Historia zmian (${L.length})</summary>${L.length?`<ol>${L.map(e=>`<li>${e.n?`<span class="${e.d>0?"plus":"minus"}">${e.d>0?"+":"−"}${Math.abs(e.d)}</span> ${esc(e.n)}`:esc(e.x)}<small>${fmtT(e.t)}</small></li>`).join("")}</ol>`:`<p class="hint" style="font-size:12.5px">Tu pojawią się zmiany talii.</p>`}</details>`; }
function moveMaybe(pid,dir){ const p=PRINTS[pid]; if(!DECK||!p) return; const c=BYKEY[p.k]; DECK.maybe=DECK.maybe||{};
  if(dir>0){ if(!c.basicE&&nameQty(c.n)>=4){ toast(`Masz już 4 karty ${c.n} w talii.`); return; } if(!(DECK.maybe[pid]>0)) return; snap(`do talii: ${c.n}`); DECK.maybe[pid]--; DECK.cards[pid]=(DECK.cards[pid]||0)+1; logD(DECK,null,c.n,1); }
  else { if(!(DECK.cards[pid]>0)) return; snap(`do rozważenia: ${c.n}`); DECK.cards[pid]--; if(!DECK.cards[pid]) delete DECK.cards[pid]; DECK.maybe[pid]=(DECK.maybe[pid]||0)+1; logD(DECK,`↓ do rozważenia: ${c.n}`); }
  if(!(DECK.maybe[pid]>0)) delete DECK.maybe[pid]; persist(DECK); afterDeckChange([c.k]); }
function bumpMaybe(pid,d){ const p=PRINTS[pid]; if(!p) return; if(d<0&&!(DECK&&DECK.maybe&&DECK.maybe[pid]>0)) return; if(!DECK){ snap("nowa talia"); newDeck(DECK_NAME_FOR(BYKEY[p.k])); } snap(`do rozważenia: ${BYKEY[p.k].n}`); DECK.maybe=DECK.maybe||{}; DECK.maybe[pid]=Math.max(0,(DECK.maybe[pid]||0)+d); if(!DECK.maybe[pid]) delete DECK.maybe[pid]; persist(DECK); renderDeck(); if(MODAL) openCard(MODAL,true); if(d>0) toast(`Odłożono ${BYKEY[p.k].n} do rozważenia.`); }
function nextDeckName(){ const used=new Set(Object.values(DECKS).map(d=>d.name)); let i=1; while(used.has("Talia "+i)) i++; return "Talia "+i; }
function deckSwitched(){ renderDeck(); rerenderGrid(); updateBnav(); paintSim(); if(WIZ.open) renderWiz(); }
function bindDeck(){
  const el=$("#deck"); el.classList.toggle("collapsed",deckCollapsed);
  $("#deckSel").onchange=e=>{DECK=DECKS[e.target.value]||null;setActive(DECK&&DECK.id);deckSwitched();$("#deckSel")&&$("#deckSel").focus();};
  $("#dNew").onclick=()=>{snap("nowa talia");newDeck(nextDeckName());deckSwitched();$("#dName")&&$("#dName").select();};
  const un=$("#dUndo"); if(un) un.onclick=undo; const rd=$("#dRedo"); if(rd) rd.onclick=redo; paintUndo();
  const no=$("#dNotes"); if(no) no.oninput=()=>{ DECK.notes=no.value; clearTimeout(no._t); no._t=setTimeout(()=>persist(DECK),600); };
  const col=$("#dCollapse"); if(col) col.onclick=()=>{ if(innerWidth>1100) return; if(innerWidth<=760){ deckOpen=false; deckOpenSet=true; renderDeck(); updateBnav(); return; } deckCollapsed=!deckCollapsed;renderDeck();};
  const n=$("#dName"); if(n){ n.oninput=()=>{ const v=n.value.trim().slice(0,60)||"Bez nazwy"; if(DECK&&DECK.name!==v){ DECK.name=v; clearTimeout(n._t); n._t=setTimeout(()=>{ persist(DECK); updateBnav(); },400); } }; n.onchange=()=>{ clearTimeout(n._t); const v=n.value.trim().slice(0,60)||"Bez nazwy"; if(DECK){ DECK.name=v; persist(DECK); updateBnav(); } }; }
  const ex=$("#dExport"); if(ex) ex.onclick=()=>showExport(DECK);
  const im=$("#dImport")||$("#dImport2"); if(im) im.onclick=showImport;
  const du=$("#dDup"); if(du) du.onclick=()=>{snap("kopia talii");const src=DECK;const d=newDeck(src.name.slice(0,52)+" (kopia)");d.cards={...src.cards};if(src.notes)d.notes=src.notes;if(src.maybe)d.maybe={...src.maybe};if(src.star)d.star=src.star;if(src.atk)d.atk=src.atk;persist(d);deckSwitched();toast("Utworzono kopię talii.");};
  const de=$("#dDel"); if(de) de.onclick=()=>confirmDel();
  const sd=$("#dStatsD"); if(sd) sd.ontoggle=()=>{deckStatsOpen=sd.open};
}
function openIo(wide){ if($("#ioModal").hidden) lastFocus=document.activeElement; $("#ioBox").classList.toggle("wide",!!wide); document.body.classList.add("modal-open"); $("#ioModal").hidden=false; }
function confirmDel(){
  $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="ioTitle" style="font-family:var(--f-display);margin:0;font-size:26px">Usunąć talię „${esc(DECK.name)}”?</h2><p style="margin:0">Jeśli się rozmyślisz, użyj przycisku Cofnij.</p><div style="display:flex;gap:8px"><button class="btn danger" type="button" id="yesDel">Usuń talię</button><button class="btn" type="button" data-close>Anuluj</button></div>`;
  openIo(); $("#yesDel").focus();
  $("#yesDel").onclick=()=>{ if(!DECK){ closeModal("#ioModal"); return; } const id=DECK.id; snap("usunięcie talii „"+DECK.name+"”"); closeModal("#ioModal"); removeDeck(id); DECK=Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0))[0]||null; setActive(DECK&&DECK.id); deckSwitched(); toast("Usunięto talię."); }; // close at once; the account delete runs in the background
}
function exportText(d){
  d=(d&&DECKS[d.id])||d||DECK; if(!d) return "";
  const groups={P:[],T:[],E:[]};
  for(const [pid,q] of Object.entries(d.cards||{})){ const p=PRINTS[pid]; if(!p) continue; const c=BYKEY[p.k]; groups[c.c].push(`${q} ${c.n} ${SETS[p.s].c} ${p.n.replace(/^0+(?=\d)/,"")}`); }
  const cnt=g=>Object.entries(d.cards||{}).filter(([id])=>PRINTS[id]&&BYKEY[PRINTS[id].k].c===g).reduce((n,[,q])=>n+q,0);
  const sec=[["Pokémon","P"],["Trainer","T"],["Energy","E"]].filter(([,g])=>groups[g].length).map(([l,g])=>`${l}: ${cnt(g)}\n${groups[g].join("\n")}`);
  return sec.concat(`Total Cards: ${cnt("P")+cnt("T")+cnt("E")}`).join("\n\n");
}
function showExport(d){
  d=(d&&d.cards&&DECKS[d.id])||(d&&d.cards?d:DECK); d=(d&&DECKS[d.id])||d; if(!d) return;
  const t=exportText(d);
  $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="ioTitle" style="font-family:var(--f-display);margin:0;font-size:26px">Eksport: ${esc(d.name)}</h2><p style="margin:0;color:var(--muted)">Format Pokémon TCG Live / Limitless. Skopiuj i wklej w grze (Deck Manager → Import).</p><textarea id="exTa" readonly>${esc(t)}</textarea><div><button class="btn primary" type="button" id="cpy">Kopiuj do schowka</button></div>`;
  openIo();
  $("#cpy").onclick=()=>{const ta=$("#exTa");navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t).then(()=>toast("Skopiowano listę."),()=>{ta.select();toast("Zaznaczono tekst – skopiuj Ctrl+C.");}):(ta.select(),toast("Zaznaczono tekst – skopiuj Ctrl+C."));};
  $("#cpy").focus();
}
function findPid(name,code,num){ let pid=null;
  const em=name.match(/^(?:Basic )?(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|\{[GRWLPFDM]\}) Energy$/i);
  if(em){ const t=em[1].startsWith("{")?Object.keys(TSYM).find(k=>TSYM[k]===em[1][1]):em[1][0].toUpperCase()+em[1].slice(1).toLowerCase(); const c=CARDS.find(c=>c.basicE&&c._etype===t); if(c) pid=bestPrint(c); }
  if(!pid&&code){ const sid=Object.keys(SETS).find(s=>SETS[s].c===code); if(sid){ pid=Object.keys(PRINTS).find(id=>PRINTS[id].s===sid&&String(+PRINTS[id].n||PRINTS[id].n)===String(+num||num)); } }
  if(!pid){ const nm=name.toLowerCase().replace(/’/g,"'"); const c=CARDS.find(c=>c.n.toLowerCase().replace(/’/g,"'")===nm); if(c) pid=bestPrint(c); }
  return pid; }
function showImport(){
  $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="ioTitle" style="font-family:var(--f-display);margin:0;font-size:26px">Import listy</h2><p style="margin:0;color:var(--muted)">Wklej listę w formacie PTCG Live, np. <span class="code">4 Boss's Orders MEG 114</span>. Powstanie nowa talia.</p><input id="imName" type="text" placeholder="Nazwa talii" style="font:inherit;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg)"><textarea id="imTa" placeholder="Pokémon: 12&#10;4 Dreepy TWM 128&#10;..."></textarea><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn primary" type="button" id="doImp">Importuj</button><span id="imMsg" class="store"></span></div>`;
  openIo(); $("#imTa").focus();
  $("#doImp").onclick=()=>{
    const lines=$("#imTa").value.split(/\r?\n/); const cards={}; const miss=[];
    const bad=[];
    for(const raw of lines){ const l=raw.trim(); if(!l) continue; if(/^(Pokémon|Pokemon|Trainer|Trener|Energy|Energia|Total Cards)\b/i.test(l)) continue;
      const m=l.match(/^(\d+)\s*[xX×]?\s+(.+?)\s+([A-Z0-9-]{2,6})\s+([A-Za-z0-9-]+)$/)||l.match(/^(\d+)\s*[xX×]?\s+(.+)$/); if(!m){ bad.push(l); continue; }
      const q=+m[1], name=m[2].trim(), code=m[3], num=m[4]; if(!(q>0)){ bad.push(l); continue; }
      const pid=findPid(name,code,num);
      if(pid) cards[pid]=(cards[pid]||0)+q; else miss.push(l);
    }
    if(!Object.keys(cards).length){ $("#imMsg").textContent=bad.length?`Nie rozpoznano żadnej karty. Linia powinna wyglądać jak „4 Riolu MEG 76” albo „4x Riolu”.`:"Nie rozpoznano żadnej karty."; return; }
    snap("import listy"); const d=newDeck($("#imName").value.trim()||"Import"); d.cards=cards; logD(d,"Import listy"); persist(d); deckSwitched();
    const tot=Object.values(cards).reduce((x,y)=>x+y,0), byN={}; for(const [pid,q] of Object.entries(cards)){ const c=BYKEY[PRINTS[pid].k]; if(!c.basicE) byN[c.n]=(byN[c.n]||0)+q; }
    const warn=[]; if(tot!==60) warn.push(`Talia ma ${tot} ${plKart(tot)}, a powinna mieć dokładnie 60.`);
    for(const [n,q] of Object.entries(byN)) if(q>4) warn.push(`${n}: ${q} sztuk – wolno najwyżej 4.`);
    if(miss.length||bad.length||warn.length){ $("#ioBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button><h2 id="ioTitle" style="font-family:var(--f-display);margin:0;font-size:26px">Zaimportowano, ale ${warn.length&&!miss.length&&!bad.length?"popraw talię":"nie wszystko"}</h2><p style="margin:0">Talia „${esc(d.name)}” została utworzona.</p>${warn.length?`<p style="margin:0"><b>Do poprawy:</b></p><ul class="misslist">${warn.map(w=>`<li>${esc(w)}</li>`).join("")}</ul>`:""}${miss.length?`<p style="margin:0">Tych kart nie znaleziono (${miss.length}) – to karty spoza Standardu albo literówki:</p><ul class="misslist">${miss.map(l=>`<li class="code">${esc(l)}</li>`).join("")}</ul>`:""}${bad.length?`<p style="margin:0">Tych linii nie zrozumiałem (${bad.length}) – linia powinna wyglądać jak „4 Riolu MEG 76” albo „4x Riolu”:</p><ul class="misslist">${bad.map(l=>`<li class="code">${esc(l)}</li>`).join("")}</ul>`:""}<div><button class="btn primary" type="button" data-close>OK</button></div>`; $("#ioBox .btn.primary").focus(); }
    else { closeModal("#ioModal"); toast("Zaimportowano talię."); }
  };
}
let toastT=null; function toast(m){const t=$("#toast");t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,3200);}

