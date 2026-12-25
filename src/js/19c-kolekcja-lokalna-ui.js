/* ===== Moje karty na stronie publicznej (flaga kolekcja_lokalna) =====
   Dołączane (@include) na końcu IIFE w 19-konta-2b.js. Cały ruch idzie przez api() -> window.KONTA_LOK.api
   (moduł 19a-konta-lokalne.js: kolekcja w localStorage, z kodem gracza także na Cloudflare /kolekcja).
   Bez logowania, PIN-u, rejestracji i albumów. Zapis talii (/talie) i „Mój album” (/album) działają jak dotąd. */
const LK=window.KONTA_LOK;
api=async function(m,path,body){ try{ return await LK.api(m,path,body); }catch(e){ console.warn("kolekcja",e); return {ok:false,status:0,data:{error:"Nie udało się zapisać kart."}}; } };
KT.api=api; KT.lok=true; KT.user="ta przeglądarka";
// ---- puste Moje karty = Pokédex jak dotąd: znaczniki tylko, gdy są karty albo talia „z moich kart” ----
const lokLiczba=()=>{ let t=0; for(const [k,n] of Object.entries(KT.col)) if(BYKEY[k]&&n>0) t+=n; return t; };
const lokAct=()=>lokLiczba()>0||!!(DECK&&KT.ownOf(DECK.id));
const sansUser=f=>typeof f!=="function"?f:function(){ const u=KT.user; KT.user=null; try{ return f.apply(this,arguments); }finally{ KT.user=u; } };
const gate=f=>{ const g=sansUser(f); return function(){ return lokAct()?f.apply(this,arguments):g.apply(this,arguments); }; };
tileHtml=(f=>{ const g=gate(f); return function(o){ let h=g.apply(this,arguments); if(typeof h==="string"&&o&&o.c&&o.c.basicE&&KT.unl(o.c.k)) h=h.replace(" kt-dim",""); return h; }; })(tileHtml);
decorateRows=gate(decorateRows); decorateDecks=gate(decorateDecks); paintChips=gate(paintChips); matches=gate(matches); gdzieOpen=gate(gdzieOpen); KT.gdzie=gdzieOpen;
for(const n of ["albSet","albHave","albMam","albIn","albHearts","albBlk","albPaint"]){ try{ if(typeof eval(n)==="function") eval(n+"=sansUser("+n+")"); }catch(e){} }   // „Mój album” działa jak dotąd (nie przez konto)
{ const _si=statInfo; statInfo=function(c,a){ if(a.unl&&!a.mam&&!a.dlaDeck) return {cls:"g",word:"bez limitu",dots:"",lead:"",sentence:"Energia podstawowa — bez limitu."}; return _si.apply(this,arguments); }; }
{ const _gh=gHtml; gHtml=function(){ return _gh.apply(this,arguments).replace(/<div class="a">\d+<small>w albumie<\/small><\/div>/,"").replace(/, \d+ w albumie,/,","); }; }
HE.skad_zabrac="Nie masz wolnej kopii tej karty — leży w innej talii „z moich kart”.";
{ const _hr=renderDeck; renderDeck=function(){ document.body.classList.toggle("knt-in",lokAct()); return _hr.apply(this,arguments); }; }
// ---- talie mają własną synchronizację (/talie): w kolekcji tylko talie „z moich kart” ----
{ const _m=mirror; mirror=async function(id){ if(!KT.ownOf(id)) return; return _m.apply(this,arguments); }; }
{ const _rd=removeDeck; removeDeck=function(id){ return (KT.ownOf(id)?_rd:sansUser(_rd)).apply(this,arguments); }; }
pullDecks=async function(){};   // talie nigdy nie wracają z kolekcji (usunięta na A nie wraca na B)
{ const _sm=setMode; setMode=async function(want){ const id=DECK&&DECK.id, was=!!(id&&KT.ownOf(id)); await _sm.apply(this,arguments);
  if(!want&&was&&id&&KT.decks[id]&&!KT.decks[id].own){ await api("DELETE","talie/"+encodeURIComponent(id)); await loadAll(); KT.ix=null; } }; }   // zwykła talia nie zostaje w dokumencie kolekcji
async function lokOsierocone(){ if(pgKod()&&store!=="server") return; const now=Date.now(); let ch=false;   // talie wczytane na pewno; wpis starszy niż 10 min bez talii = zwolnij karty
  for(const [id,d] of Object.entries(KT.decks)){ if(!d.own||DECKS[id]||now-(d.updated||0)<600000) continue; await api("DELETE","talie/"+encodeURIComponent(id)); ch=true; }
  if(ch){ await loadAll(); KT.ix=null; redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); } }
// ---- Cloudflare /kolekcja (wzór: 16-trial-archive-album.js); każdy błąd sieci = praca tylko w przeglądarce ----
const lokKlucz=()=>"ptcg-kolekcja"+(typeof pgKodSuf==="function"?pgKodSuf():"");
async function lokPobierz(){ const r=await fetch(pgBase()+"/kolekcja",{cache:"no-store",headers:{"X-Kod":pgKod()}}); let d=null; try{ d=await r.json(); }catch(e){} return {status:r.status,data:d}; }
async function lokZapisz(doc){ const r=await fetch(pgBase()+"/kolekcja",{method:"PUT",cache:"no-store",headers:{"Content-Type":"application/json","X-Kod":pgKod()},body:JSON.stringify(doc)}); let d=null; try{ d=await r.json(); }catch(e){} return {status:r.status,data:d}; }   // błąd sieci = odrzucona obietnica = offline
const lokStan=()=>{ try{ return LK.stan()||{}; }catch(e){ return {}; } };
function lokLiczby(){ let tot=0,roz=0; for(const [k,n] of Object.entries(KT.col)){ if(BYKEY[k]&&n>0){ tot+=n; roz++; } } return {tot,roz}; }
function lokStanTxt(){ const T=lokLiczby(), s=lokStan();
  const ile=T.tot?`Masz ${T.tot} ${pl3(T.tot,"kartę","karty","kart")} (${T.roz} ${pl3(T.roz,"różna","różne","różnych")}).`:"Nie dodałeś jeszcze żadnych kart.";
  const gdzie=s.zKodem?(s.niewyslane?`Zapis: w tej przeglądarce, wysyłam na konto (${s.niewyslane}).`:"Zapis: na koncie (kod gracza) i w tej przeglądarce."):"Zapis: tylko w tej przeglądarce. Z kodem gracza karty będą na każdym urządzeniu.";
  return {ile,gdzie,blad:s.blad||null,zKodem:!!s.zKodem}; }
KT.ustHtml=()=>{ const t=lokStanTxt(); return `<p class="hint ust-kol">${esc2(t.ile)}<br>${esc2(t.gdzie)}${t.blad?"<br>"+esc2(t.blad==="kod"?"Kod gracza nie działa, karty zostają w tej przeglądarce.":"Nie udało się wysłać na konto, spróbuję ponownie."):""}</p><button type="button" class="btn ust-kolb" data-ustkol>Otwórz Moje karty</button>`; };
// ---- ładowanie / zmiana kodu gracza ----
let lokSeq=0;
async function lokStart(opt){ const my=++lokSeq;
  const kod=!!(pgKod()&&ZBIERACZ_URL);
  if(kod){ try{ const base="ptcg-kolekcja", kl=lokKlucz();   // pierwszy kod gracza przejmuje karty wpisane bez kodu (raz; kolejny kod ich już nie dostaje)
    if(kl!==base&&localStorage.getItem(kl)===null&&localStorage.getItem(base)&&!localStorage.getItem(base+":przejete")){ localStorage.setItem(kl,localStorage.getItem(base)); const o=localStorage.getItem(base+":ops"); if(o!==null) localStorage.setItem(kl+":ops",o); localStorage.setItem(base+":przejete",kl); } }catch(e){} }
  try{ await LK.init({k:{by_k:BYKEY,by_pid:PRINTS},pobierz:kod?lokPobierz:null,zapisz:kod?lokZapisz:null,klucz:lokKlucz()}); }catch(e){ console.warn("kolekcja init",e); }
  if(my!==lokSeq) return; KT.albId=null; KT.albDom=false; await loadAll(); await lokOsierocone(); KT.ix=null; lokPrev=lokAct(); document.body.classList.toggle("knt-in",lokPrev); redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); lokPaintBtn(); }
{ const _la=loadAll; loadAll=async function(){ const r=await _la.apply(this,arguments); lokPaintBtn(); return r; }; KT.loadAll=loadAll; }   // licznik na przycisku „Moje karty” po każdym odczycie
let lokT=null;
function lokOdswiez(){ clearTimeout(lokT); lokT=setTimeout(async()=>{ if(mkPend>0) return; await loadAll(); await lokOsierocone(); KT.ix=null; if(scr&&scr.id==="ktMk") mkPaint(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); lokPaintBtn(); },150); }
if(typeof pgAskKod==="function"){ const _ask=pgAskKod; pgAskKod=function(){ const old=pgKod(); return Promise.resolve(_ask.apply(this,arguments)).then(v=>{ if(pgKod()!==old) lokStart({bezTalii:true}); return v; }); }; }   // zmiana lub usunięcie kodu: właściwa kolekcja
// ---- wejście: „Moje karty” w Pokédexie ----
let lokPrev=null;
function lokSyncAct(){ const a=lokAct(); document.body.classList.toggle("knt-in",a); if(lokPrev!==null&&a!==lokPrev){ lokPrev=a; KT._sig=""; try{ renderDeck(); if(typeof rerenderGrid==="function") rerenderGrid(); }catch(e){ console.warn(e); } } else lokPrev=a; }
function lokPaintBtn(){ lokSyncAct(); const b=$$("#kolBtn"); if(!b) return; const n=lokLiczby().tot; b.querySelector(".kolb-n").textContent=n?String(n):""; b.setAttribute("aria-label",n?`Moje karty: ${n}`:"Moje karty"); }
function lokBtn(){ if($$("#kolBtn")) return; const b=document.createElement("button"); b.type="button"; b.id="kolBtn"; b.className="btn kolbtn";
  b.innerHTML=`${ic("box","s")}<span class="kolb-t">Moje karty</span><span class="kolb-n"></span>`; b.onclick=()=>KT.openKol({opener:b});
  const host=$$("#rInfo"); if(host) host.insertAdjacentElement("afterend",b); else document.body.prepend(b); }
// ---- ustawienia „Moje karty” zamiast „Konto” (bez PIN-u, albumów, wylogowania) ----
openSet=function(a){ a=a||{}; const t=lokStanTxt();
  const el=scrOpen("ktSet",`<div class="mk-bar neutral"><button class="mk-bb" type="button" id="ksBack" aria-label="Wróć">${ic("back")}</button><h1 class="mk-t" id="ktSetT">Ustawienia kart<small>${esc2(t.zKodem?"z kodem gracza":"tylko ta przeglądarka")}</small></h1></div>
  <div class="mk-wrap"><div class="ks-sec"><button class="ks-row" type="button" data-go="kol">${ic("box","l")}<span class="ks-tx"><b>Moje karty</b><small>${esc2(t.ile)}</small></span>${ic("chevr","s")}</button>
   <button class="ks-row" type="button" data-go="meta">${ic("deck","l")}<span class="ks-tx"><b>Talie meta (ile mam?)</b><small>Porównaj Moje karty z taliami turniejowymi</small></span>${ic("chevr","s")}</button></div>
   <div class="ks-sec"><label class="ks-row sw" for="kntEn"><span class="ks-tx"><b>Energie podstawowe bez limitu</b><small>Energie podstawowe nie zajmują Moich kart i nie trzeba ich liczyć.</small></span><input type="checkbox" role="switch" id="kntEn" ${KT.set.energia_bez_limitu?"checked":""}><span class="ks-track" aria-hidden="true"></span></label></div>
   <div class="ks-st" id="ksSt" role="status"></div><p class="knt-hint ks-zapis">${esc2(t.gdzie)}</p></div>`,a.opener);
  el.setAttribute("aria-labelledby","ktSetT"); $$("#ksBack",el).onclick=()=>scrClose();
  el.addEventListener("click",e=>{ const b=e.target.closest("[data-go]"); if(!b) return; if(b.dataset.go==="kol") openKol({opener:b}); else openMeta({opener:b}); });
  $$("#kntEn",el).onchange=async e=>{ const inp=e.target, want=inp.checked, s=$$("#ksSt",el); inp.disabled=true; const r=await api("PUT","ustawienia",{energia_bez_limitu:want}); inp.disabled=false;
    if(!r.ok){ inp.checked=!want; s.textContent=humErr(r.data,"Nie udało się zapisać ustawienia."); s.classList.add("bad"); return; }
    KT.set={...KT.set,...r.data}; inp.checked=!!KT.set.energia_bez_limitu; KT.dirty=true; await loadAll(); KT.dirty=true; s.classList.remove("bad");
    s.textContent=inp.checked?"Zapisano: energie podstawowe są bez limitu.":"Zapisano: energie podstawowe liczą się jak inne karty — uzupełnij ich liczbę w Moich kartach."; };
  return el; };
KT.openSet=openSet;
{ const _openKol=openKol; openKol=function(a){ if(a&&typeof a.warn==="string") a.warn=a.warn.replace(/^Zaimportowano (\d+) kart\./,"Import: $1 kart."); const el=_openKol.apply(this,arguments); if(el&&el.querySelector){ const b=el.querySelector('[data-go="set"]'); if(b){ b.lastChild.textContent="Ustawienia kart"; } const mb=el.querySelector("#mkMore"); if(mb) mb.setAttribute("aria-label","Więcej: import, eksport, ustawienia"); } return el; }; KT.openKol=openKol; }
// ---- brakujące karty w bieżącej talii (z kopiowaniem), niezależnie od trybu talii ----
function lokBraki(){ if(!DECK) return []; const need={}; for(const [pid,q] of Object.entries(DECK.cards||{})){ const p=PRINTS[pid]; if(p) need[p.k]=(need[p.k]||0)+q; }
  const out=[]; for(const [k,q] of Object.entries(need)){ if(KT.unl(k)) continue; const mam=KT.col[k]||0, inne=KT.usedOthers(k,DECK.id), dost=Math.max(0,mam-inne), br=Math.max(0,q-dost);
    if(br>0){ const zaj={}; const m=KT.index()[k]||{}; for(const [id,n] of Object.entries(m)) if(id!==DECK.id) zaj[id]=n; out.push({k,nazwa:cname(k),potrzeba:q,masz:mam,zajete_w_innych:zaj,dostepne:dost,brakuje:br}); } }
  return out.sort((a,b)=>a.nazwa.localeCompare(b.nazwa)); }
{ const _ob=ownBlock; ownBlock=function(){ let h=_ob.apply(this,arguments); if(!h||!DECK) return h; h=h.replace("Dodasz tylko karty, które masz i które nie leżą w albumie ani w innej talii.","Dodasz tylko karty, które masz i które nie są w innej talii „z moich kart”."); if(!lokAct()) return h; const nc=Object.values(DECK.cards||{}).reduce((s,x)=>s+x,0); if(!nc) return h; const br=lokBraki(), n=br.reduce((s,b)=>s+b.brakuje,0);
  const row=n?`<button class="kt-btn sm kt-miss-b" type="button" data-lokbr>${ic("warn","s")}Brakuje ${n} ${pl3(n,"karty","kart","kart")} — pokaż listę</button>`:`<p class="kt-segp kt-miss-ok">${ic("free","s")}Masz wszystkie karty do tej talii.</p>`;
  return h.replace(/<\/div>$/,`<div class="kt-miss">${row}</div></div>`); }; }
document.addEventListener("click",e=>{ if(e.target.closest&&e.target.closest("[data-lokbr]")){ const br=lokBraki(); open("braki",{tytul:"Brakujące karty",opis:`Talia „${DECK?DECK.name:""}”: tych kopii nie masz albo są zajęte w innych taliach „z moich kart”.`,braki:br}); } });
{ const _vb=VIEWS.braki; VIEWS.braki=function(a){ _vb.apply(this,arguments); const row=$$("#kntBody .knt-row"); if(!row||!(a.braki||[]).length) return; const c=document.createElement("button"); c.type="button"; c.className="knt-b grow"; c.setAttribute("data-bcopy",""); c.textContent="Kopiuj listę";
    c.onclick=async()=>{ const txt=(a.tytul||"Brakujące karty")+"\n"+a.braki.map(b=>`${b.brakuje}× ${b.nazwa}`).join("\n"); const ok=await copyTextFallback(txt); toast(ok?"Skopiowano listę braków.":"Nie udało się skopiować listy."); }; row.prepend(c); }; }
{ const _vi=VIEWS.import; VIEWS.import=function(){ _vi.apply(this,arguments); const ta=$$("#kntTa"); if(ta&&S.lang==="en") ta.setAttribute("aria-label","List of cards to import"); }; }   // tłumacz pomija textarea
// ---- bez albumów i kont ----
syncCampFromRemote=function(){}; maybePushLocalCamp=function(){}; maybeMigrAlbum=async function(){};
document.body.classList.add("knt-lok");
// ---- start ----
(async function initLok(){ document.body.insertAdjacentHTML("beforeend",SPR); KT.on=true; lokBtn();
  window.addEventListener("hashchange",()=>{ if(KT.view) close(); if(scr) scrClose(false); });
  try{ LK.naZmiane((st,powod)=>{ if(powod==='dane') lokOdswiez(); else lokPaintBtn(); }); }catch(e){}
  for(let i=0;i<600&&!(typeof READY!=="undefined"&&READY);i++) await new Promise(r=>setTimeout(r,100));   // karty i talie wczytują się po starcie strony
  try{ await window.STORE_P; }catch(e){}
  await lokStart();
  { const nm=$$("#dkfBar .dkfnm"); if(nm&&!$$("#kntDkIc")){ const i=document.createElement("span"); i.id="kntDkIc"; i.className="kt-dkic"; i.hidden=true; i.title="Talia z moich kart"; i.innerHTML=ic("box","s")+'<span class="kt-sr">Talia z moich kart</span>'; nm.before(i); } } })();
