/* ===== Moje karty na stronie publicznej (flaga kolekcja_lokalna) =====
   Dołączane (@include) na końcu IIFE w 19-konta-2b.js. Cały ruch idzie przez api() -> window.KONTA_LOK.api
   (moduł 19a-konta-lokalne.js: kolekcja w localStorage, z kodem gracza także na Cloudflare /kolekcja).
   Bez logowania, PIN-u, rejestracji i albumów. Zapis talii (/talie) i „Mój album” (/album) działają jak dotąd. */
const LK=window.KONTA_LOK;
const T_=(pl,en)=>S.lang==="en"?en:pl;
const lokR507=r=>{ if(r&&r.status===507) r.data={...(r.data||{}),error:lokBladTxt("zapis-lokalny")}; return r; };   // pełny localStorage: jasny komunikat
let lokGotowe=null, lokRes=()=>{}, lokBase={}, lokOtw=false;
function lokBramka(){ if(lokGotowe&&!lokOtw) return; lokOtw=false; lokGotowe=new Promise(r=>{ lokRes=()=>{ lokOtw=true; r(); }; }); }   // jedna bramka do pierwszego init (nie podmieniamy jej, bo czekający zawisną)
lokBramka();   // api() czeka na pierwszy init: nic nie woła modułu kolekcji przed lokStart
api=async function(m,path,body){ await lokGotowe;
  try{ if(m==="POST"&&path==="kolekcja/ustaw"&&body&&typeof body.k==="string"&&Number.isInteger(body.n)){   // 2b liczy „ustaw n”: zamieniamy na zmianę względną (nigdy cała kolekcja z pamięci ekranu)
      const k=body.k, base=lokBase[k]||0, d=body.n-base;
      if(d===0&&!body.zabierz_z) return {ok:true,status:200,data:{ostrzezenia:[]}};
      const b2={karty:{[k]:d}}; if(body.zabierz_z) b2.zabierz_z=body.zabierz_z; const r=await LK.api("POST","kolekcja/zmien",b2); if(r&&r.ok) lokBase[k]=body.n; return lokR507(r); }
    return lokR507(await LK.api(m,path,body)); }catch(e){ console.warn("kolekcja",e); return {ok:false,status:0,data:{error:T_("Nie udało się zapisać kart.","Could not save the cards.")}}; } };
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
{ const _m=mirror; mirror=async function(id){ if(!KT.ownOf(id)&&!(KT.gone[id]&&KT.gone[id].own)) return; return _m.apply(this,arguments); }; }   // własna albo właśnie usunięta „z moich kart” (cofnięcie w oknie talii)
{ const _rd=removeDeck; removeDeck=function(id){ return (KT.ownOf(id)?_rd:sansUser(_rd)).apply(this,arguments); }; }
pullDecks=async function(){};   // talie nigdy nie wracają z kolekcji (usunięta na A nie wraca na B)
{ const _sm=setMode; setMode=async function(want){ const id=DECK&&DECK.id, was=!!(id&&KT.ownOf(id)); await _sm.apply(this,arguments);
  if(!want&&was&&id&&KT.decks[id]&&!KT.decks[id].own){ await api("DELETE","talie/"+encodeURIComponent(id)); await loadAll(); KT.ix=null; } }; }   // zwykła talia nie zostaje w dokumencie kolekcji
let lokTaliOk=null;   // kod, dla którego /talie wczytało się udanie ("" = tryb bez kodu); null = nie wiadomo
{ const _is=initStore; initStore=async function(){ lokTaliOk=null; const kod=pgKod(); const r=await _is.apply(this,arguments); lokTaliOk=kod?(store==="server"&&pgKod()===kod?kod:null):(store==="local"?"":null); if(lokTaliOk!==null) lokOsierocone(); return r; }; }
delRemote=async function(id,was){ const x=await api("DELETE","talie/"+encodeURIComponent(id)); if(!x.ok||!was||!was.own) return x; const z=x.data.zwolnione||[], n=z.reduce((s,q)=>s+q.n,0), u=x.data.usunieta;
  if(n>0&&u) ktToast({lead:"own",icon:"free",ms:9000,html:T_(`Usunięto „${esc2(u.nazwa||was.nazwa)}”. ${n} ${pl3(n,"kopia wróciła","kopie wróciły","kopii wróciło")} do wolnych.`,`Deleted “${esc2(u.nazwa||was.nazwa)}”. ${n} ${n===1?"copy is":"copies are"} free again.`),undo:async()=>{
    const b=await api("PUT","talie/"+encodeURIComponent(id),{nazwa:u.nazwa,karty:u.karty,own:true}); if(!b.ok){ toast(humErr(b.data,T_("Nie udało się przywrócić talii.","Could not restore the deck."))); return; }
    delete KT.gone[id]; await loadAll();   // GONE_LOCAL zostaje: sam zapis (srvSave) go zdejmuje po udanym PUT z przywroc
      // talia wraca w DECKS, na konto (/talie) i do trybu „z moich kart”
    if(!DECKS[id]){ DECKS[id]={id,name:u.nazwa,cards:{...u.karty},updated:Date.now(),_przywroc:true}; lsSave(); persist(DECKS[id]); }
    KT.ix=null; try{ renderDecks(); redraw(); rerenderGrid(); }catch(e){} toast(T_("Przywrócono talię.","Deck restored.")); }});
  return x; };
async function lokOsierocone(){ if(!READY||lokTaliOk===null||lokTaliOk!==(pgKod()||"")) return; const now=Date.now(); let ch=false;   // wpis „own” bez talii, starszy niż 10 min; updated bywa w s albo ms; talii, która istnieje, nie ruszamy
  for(const [id,d] of Object.entries(KT.decks)){ if(!d.own||DECKS[id]) continue; let u=+d.updated||0; if(!u) continue; if(u<1e12) u*=1000; if(now-u<600000) continue; await api("DELETE","talie/"+encodeURIComponent(id)); ch=true; }
  if(ch){ await loadAll(); KT.ix=null; redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); } }
// ---- Cloudflare /kolekcja (wzór: 16-trial-archive-album.js); każdy błąd sieci = praca tylko w przeglądarce ----
const LOK_BASE="ptcg-kolekcja";
/* @if konta_pin */
const lokKluczDla=kod=>{ if(!kod) return LOK_BASE; if(kod===pgKod()&&pgKonto()) return LOK_BASE+pgKonto().suf; let h=0; for(const ch of kod) h=(h*31+ch.charCodeAt(0))|0; return LOK_BASE+"-"+(h>>>0).toString(36); };   // jak pgKodSuf(), ale dla podanego kodu
/* @else */
const lokKluczDla=kod=>{ if(!kod) return LOK_BASE; let h=0; for(const ch of kod) h=(h*31+ch.charCodeAt(0))|0; return LOK_BASE+"-"+(h>>>0).toString(36); };   // jak pgKodSuf(), ale dla podanego kodu
/* @endif */
const lokMkPobierz=kod=>async function(){ const r=await fetch(pgBase()+"/kolekcja",{cache:"no-store",headers:{"X-Kod":kod}}); let d=null; try{ d=await r.json(); }catch(e){} return {status:r.status,data:d}; };   // kod zapamiętany przy wczytaniu danych, nie czytany przy wysyłce
const lokMkZapisz=kod=>async function(doc){ const r=await fetch(pgBase()+"/kolekcja",{method:"PUT",cache:"no-store",headers:{"Content-Type":"application/json","X-Kod":kod},body:JSON.stringify(doc)}); let d=null; try{ d=await r.json(); }catch(e){} return {status:r.status,data:d}; };   // błąd sieci = odrzucona obietnica = offline
const lokStan=()=>{ try{ return LK.stan()||{}; }catch(e){ return {}; } };
function lokLiczby(){ let tot=0,roz=0; for(const [k,n] of Object.entries(KT.col)){ if(BYKEY[k]&&n>0){ tot+=n; roz++; } } return {tot,roz}; }
function lokBladTxt(b){ return ({offline:T_("Brak połączenia z internetem, wyślę karty później.","No internet connection; I will send the cards later."),serwer:T_("Serwer nie odpowiada, spróbuję ponownie.","The server is not responding; I will try again."),
  kod:T_("Kod nie działa. Karty zostają w tej przeglądarce.","The code does not work. Your cards stay in this browser."),zdalny:T_("Konto ma nowszą wersję danych niż ta strona. Zmiany zostają tylko w tej przeglądarce.","The account has a newer data version than this page. Changes stay in this browser only."),
  "za-duze":T_("Kolekcja jest za duża, żeby wysłać ją na konto. Zostaje w tej przeglądarce.","The collection is too big to send to the account. It stays in this browser."),odrzucone:T_("Serwer odrzucił zapis kolekcji. Karty zostają w tej przeglądarce.","The server rejected the collection. Your cards stay in this browser."),
  schemat:T_("Serwer ma nowszą wersję danych niż ta strona. Karty zostają tylko w tej przeglądarce, odśwież stronę.","The server has a newer data version than this page. Your cards stay in this browser only; reload the page."),
  "zapis-lokalny":T_("Nie udało się zapisać w tej przeglądarce. Zmiany mogą zniknąć po zamknięciu strony.","Could not save in this browser. Changes may be lost when you close the page.")})[b]||""; }
const lokNaKoncie=()=>{ try{ for(let i=0;i<localStorage.length;i++) if(/^ptcg-kolekcja.*:ok$/.test(localStorage.key(i))) return true; }catch(e){} return false; };
const lokTxtKonto=()=>T_("W tej przeglądarce nie ma teraz kodu gracza, a Twoje karty są na koncie. Wpisz kod w Ustawieniach, żeby je zobaczyć.","This browser has no player code now, and your cards are on the account. Enter the code in Settings to see them.");
{ const _mp=mkPaint; mkPaint=function(){ const r=_mp.apply(this,arguments); try{ if(scr&&scr.id==="ktMk"&&!pgKod()&&!lokLiczba()&&lokNaKoncie()){ const w=$$("#mkWarn",scr.el); if(w&&!w.textContent.trim()) w.innerHTML='<div class="knt-warn" role="status">'+esc2(lokTxtKonto())+'</div>'; } }catch(e){} return r; }; }
function lokStanTxt(){ const T=lokLiczby(), s=lokStan(), kod=!!pgKod();
  let ile=T.tot?`Masz ${T.tot} ${pl3(T.tot,"kartę","karty","kart")} (${T.roz} ${pl3(T.roz,"różna","różne","różnych")}).`:"Nie dodałeś jeszcze żadnych kart.";
  let gdzie;
  if(!kod&&!T.tot&&lokNaKoncie()) ile=lokTxtKonto();
  if(!kod) gdzie="Zapis: tylko w tej przeglądarce. Z kodem gracza karty będą na każdym urządzeniu.";
  else if(lokTryb==="bez") gdzie=lokProbeSt==="zly"?"Kod nie działa. Karty zostają w tej przeglądarce.":lokProbeSt==="brak"?"Zapis: tylko w tej przeglądarce (serwer jeszcze nie zapisuje kolekcji).":"Zapis: w tej przeglądarce, łączę z kontem…";
  else gdzie=s.konto===true?(s.niewyslane?`Zapis: w tej przeglądarce, wysyłam na konto (${s.niewyslane}).`:"Zapis: na koncie (kod gracza) i w tej przeglądarce."):s.konto===false?"Kod nie działa. Karty zostają w tej przeglądarce.":s.lokalnie?"Zapis: tylko w tej przeglądarce (serwer jeszcze nie zapisuje kolekcji).":"Zapis: w tej przeglądarce, łączę z kontem…";
  return {ile,gdzie,blad:s.blad||(lokBrakLS?"zapis-lokalny":null),zKodem:s.konto===true}; }
KT.ustHtml=()=>{ const t=lokStanTxt(); return `<p class="hint ust-kol">${esc2(t.ile)}<br>${esc2(t.gdzie)}${t.blad&&!(t.blad==="kod"&&/Kod nie działa/.test(t.gdzie))?"<br>"+esc2(lokBladTxt(t.blad)):""}</p><button type="button" class="btn ust-kolb" data-ustkol>Otwórz Moje karty</button>`; };
// ---- ładowanie / zmiana kodu gracza ----
let lokSeq=0;
let lokPrzejete=false, lokKodZly=false, lokOstBlad=null, lokBrakLS=false, lokTryb="bez", lokProbeSt="", lokProbeT=null, lokCzysc=false, lokKodStart="";
// Kolekcja „bez kodu” (klucz LOK_BASE) jest pokazywana i zapisywana, dopóki kod nie został POTWIERDZONY przez serwer (flaga :ok przy kluczu kodu).
// Po potwierdzeniu: tryb „konto”, przejęcie kolekcji „bez kodu” i tryb „z moich kart” talii, a po udanym zapisie na koncie kasujemy ją stąd (należy do pierwszego kodu).
async function lokStart(){ const my=++lokSeq; lokBramka(); lokPrzejete=false; lokKodZly=false; lokCzysc=false; clearTimeout(lokProbeT); lokProbeSt="";
  const kod=(ZBIERACZ_URL&&pgKod())||""; lokKodStart=kod; let ok=false; try{ ok=!!kod&&localStorage.getItem(lokKluczDla(kod)+":ok")==="1"; }catch(e){}
  lokTryb=kod&&ok?"konto":"bez"; const klucz=lokTryb==="konto"?lokKluczDla(kod):LOK_BASE;
  try{ await LK.init({k:{by_k:BYKEY,by_pid:PRINTS},pobierz:lokTryb==="konto"?lokMkPobierz(kod):null,zapisz:lokTryb==="konto"?lokMkZapisz(kod):null,klucz}); }catch(e){ console.warn("kolekcja init",e); }
  lokBrakLS=!(()=>{ try{ localStorage.setItem("__kt","1"); localStorage.removeItem("__kt"); return true; }catch(e){ return false; } })(); if(lokBrakLS) toast(lokBladTxt("zapis-lokalny"));
  lokRes(); if(my!==lokSeq) return;
  KT.albId=null; KT.albDom=false; await loadAll(); KT.ix=null; lokPrev=lokAct(); document.body.classList.toggle("knt-in",lokPrev); redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); lokPaintBtn();   // dane lokalne od razu
  if(kod&&lokTryb==="bez") lokProbe(kod,my); else lokKonto(); lokOsierocone(); }
async function lokProbe(kod,my){ clearTimeout(lokProbeT); let st=0; try{ const r=await fetch(pgBase()+"/kolekcja",{cache:"no-store",headers:{"X-Kod":kod}}); st=r.status; }catch(e){ st=0; }
  if(my!==lokSeq||pgKod()!==kod) return;
  if(st===200){ try{ localStorage.setItem(lokKluczDla(kod)+":ok","1"); }catch(e){ lokProbeSt="siec"; return; } lokStart(); return; }
  lokProbeSt=(st===401||st===403)?"zly":(st===404||st===405||st===501)?"brak":"siec";
  if(lokProbeSt==="zly"){ if(!lokKodZly){ lokKodZly=true; toast(lokBladTxt("kod")); } }
  else lokProbeT=setTimeout(()=>lokProbe(kod,my),lokProbeSt==="brak"?120000:15000); }
window.addEventListener("online",()=>{ if(lokTryb==="bez"&&lokKodStart&&lokProbeSt==="siec") lokProbe(lokKodStart,lokSeq); });
// kod zmieniony w innej karcie przeglądarki: nic nie wysyłamy starym kodem — odświeżamy stronę (kolekcja, talie i album z nowego kodu)
let lokReloadT=null;
const lokGra=()=>typeof GP!=="undefined"&&GP&&GP.G&&!GP.G.over;
async function lokReloadTeraz(){ try{ const ids=Object.keys(saveTimers); await Promise.race([Promise.all(ids.map(id=>{ clearTimeout(saveTimers[id]); delete saveTimers[id]; return DECKS[id]?srvSave(id):null; })),new Promise(r=>setTimeout(r,4000))]); }catch(e){}   // czekający zapis talii (700 ms) idzie od razu, dla starego kodu
  location.reload(); }
function lokReloadPoPartii(){ if(!lokGra()){ lokReloadTeraz(); return; } if(lokReloadT) return;
  toast(T_("Kod gracza zmieniono w innej karcie. Strona odświeży się po zakończeniu partii.","The player code was changed in another tab. The page will reload when the game ends."));
  lokReloadT=setInterval(()=>{ if(!lokGra()){ clearInterval(lokReloadT); lokReloadT=null; lokReloadTeraz(); } },1500); }
window.addEventListener("storage",e=>{ if(e.key===PG_KOD&&(e.newValue||"").trim()!==lokKodStart) setTimeout(lokReloadPoPartii,100); });
// przeniesienie talii „z moich kart” z kolekcji „bez kodu” (wpisy own) na konto; gdy się nie da: jasny komunikat
async function lokPrzeniesOwn(){ let doc=null; try{ doc=JSON.parse(localStorage.getItem(LOK_BASE)||"null"); }catch(e){} const T=(doc&&doc.talie)||{}, zle=[]; let ile=0;
  for(const [id,d] of Object.entries(T)){ if(id==="_sync"||!d||!d.own||KT.decks[id]) continue; const L=DECKS[id]; if(!L) continue;
    const r=await api("PUT","talie/"+encodeURIComponent(id),{nazwa:L.name||d.nazwa,karty:L.cards,own:true}); if(r.ok) ile++; else zle.push(L.name||d.nazwa); }
  if(ile){ await loadAll(); KT.ix=null; redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); }
  if(zle.length) toast(T_(`Nie udało się przenieść trybu „z moich kart” dla: ${zle.slice(0,3).join(", ")}. Te talie są teraz zwykłe (karty zostały).`,`Could not move the “from my cards” mode for: ${zle.slice(0,3).join(", ")}. These decks are now regular (the cards are kept).`)); }
// kolejne przejęcia (po pierwszym i skasowaniu kolekcji „bez kodu”): nowo wpisane karty DODAJĄ się do konta (zmiana względna); pierwsze przejęcie bierze „większą liczbę” (przejmij)
async function lokDolacz(){ let doc=null; try{ doc=JSON.parse(localStorage.getItem(LOK_BASE)||"null"); }catch(e){} const kar={}; let n=0; for(const [k,q] of Object.entries((doc&&doc.kolekcja)||{})) if(BYKEY[k]&&Number.isInteger(q)&&q>0){ kar[k]=q; n+=q; }
  if(!n) return 0; const r=await api("POST","kolekcja/zmien",{karty:kar,pomin:true}); if(!r||!r.ok) throw new Error("dołączenie kart nie powiodło się");
  try{ localStorage.removeItem(LOK_BASE); localStorage.removeItem(LOK_BASE+":sync"); localStorage.setItem(LOK_BASE+":przejete","1"); }catch(e){}   // zmiana jest już zapisana lokalnie pod kodem; nie czekamy na serwer (F5 przy 429/5xx liczyłby drugi raz)
  return n; }
function lokCzyscBase(){ const s=lokStan(); if(!lokCzysc||lokTryb!=="konto"||s.konto!==true||s.niewyslane||s.blad) return; lokCzysc=false; try{ localStorage.removeItem(LOK_BASE); localStorage.removeItem(LOK_BASE+":sync"); localStorage.setItem(LOK_BASE+":przejete","1"); }catch(e){} }
// przejęcie dopiero, gdy serwer potwierdził kod (konto===true); zły kod niczego nie zabiera
function lokKonto(){ const s=lokStan(); if(!pgKod()||lokTryb!=="konto") return;
  if(s.konto===true&&!lokPrzejete&&typeof LK.przejmij==="function"){ lokPrzejete=true; const my=lokSeq; (async()=>{ try{ const n=localStorage.getItem(LOK_BASE+":przejete")==="1"?await lokDolacz():await LK.przejmij(LOK_BASE); if(my!==lokSeq) return; await loadAll(); await lokPrzeniesOwn(); if(my!==lokSeq) return;
      if(n>0){ KT.ix=null; redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); toast(T_(`Dodano do konta ${n} ${pl3(n,"kartę","karty","kart")} wpisane bez kodu.`,`Added ${n} card(s) entered without a code to the account.`)); }
      lokCzysc=true; try{ await LK.wyslijTeraz(); }catch(e){} lokCzyscBase(); }catch(e){ console.warn("przejmij",e); lokPrzejete=false; } })(); }
  else if(s.konto===false&&!lokKodZly){ lokKodZly=true; toast(lokBladTxt("kod")); } }
function lokNaZmiane(st,powod){ if(powod==="dane") lokOdswiez(); lokKonto(); lokCzyscBase(); const b=(st&&st.blad)||null;
  if(b!==lokOstBlad){ lokOstBlad=b; if(b==="zapis-lokalny"||b==="za-duze"||b==="odrzucone"||b==="zdalny"||b==="schemat") toast(lokBladTxt(b)); }
  lokPaintBtn(); }
{ const _la=loadAll; loadAll=async function(){ const r=await _la.apply(this,arguments); lokBase={...KT.col}; lokPaintBtn(); return r; }; KT.loadAll=loadAll; }   // licznik na przycisku „Moje karty” po każdym odczycie
let lokT=null;
function lokOdswiez(){ clearTimeout(lokT); lokT=setTimeout(async()=>{ if(mkPend>0) return; await loadAll(); lokOsierocone(); KT.ix=null; if(scr&&scr.id==="ktMk") mkPaint(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); lokPaintBtn(); },150); }
if(typeof pgAskKod==="function"){ const _ask=pgAskKod; pgAskKod=function(){ const old=pgKod(); return Promise.resolve(_ask.apply(this,arguments)).then(v=>{ if(pgKod()!==old) lokStart(); return v; }); }; }   // zmiana lub usunięcie kodu: właściwa kolekcja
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
{ const _openKol=openKol; openKol=function(a){ const el=_openKol.apply(this,arguments); if(el&&el.querySelector){ const b=el.querySelector('[data-go="set"]'); if(b){ b.lastChild.textContent="Ustawienia kart"; } const mb=el.querySelector("#mkMore"); if(mb) mb.setAttribute("aria-label","Więcej: import, eksport, ustawienia"); } return el; }; KT.openKol=openKol; }
// blok „Dowolne | Z moich kart” przebudowujemy tylko, gdy zmieniła się jego treść: samo odtworzenie elementu przy każdym + / − przesuwało przewinięcie panelu talii (telefon)
{ const _po=paintOwn; paintOwn=function(){ const old=$$("#kntOwn"); const h=(KT.user&&DECK)?ownBlock():""; if(old&&h&&old._lokH===h) return paintMode(); _po.apply(this,arguments); const n=$$("#kntOwn"); if(n) n._lokH=h; }; }
// renderDeck mierzy pozycję przycisku przed i po przebudowie panelu, żeby zostawić go pod palcem; blok „Dowolne | Z moich kart” musi więc wrócić od razu po przebudowie, nie po powrocie z renderDeck
{ const _bd=bindDeck; bindDeck=function(){ const r=_bd.apply(this,arguments); try{ paintOwn(); }catch(e){ console.warn(e); } return r; }; }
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
{ const _vi=VIEWS.import; VIEWS.import=function(){ _vi.apply(this,arguments); const ta=$$("#kntTa"); if(ta&&S.lang==="en") ta.setAttribute("aria-label","List of cards to import");   // tłumacz pomija textarea
  $$("#kntBody").querySelectorAll("[data-m]").forEach(b=>{ b.onclick=async()=>{ const R=parseList($$("#kntTa").value), nowa=R.col; if(!Object.keys(nowa).length) return err(T_("Nie rozpoznano żadnej karty.","No card recognized."));
    const sum=o=>Object.values(o).reduce((s,x)=>s+x,0); let r, dodano=sum(nowa), pomin=[];
    if(b.dataset.m==="rep"){ const cur={...KT.col}; let zn=0; for(const [k,n] of Object.entries(cur)) zn+=Math.max(0,n-(nowa[k]||0));   // „Zastąp” tylko po potwierdzeniu z liczbą kart, które znikną
      const okc=await ktConfirm({title:T_("Zastąpić całą kolekcję?","Replace the whole collection?"),ok:T_("Zastąp","Replace"),
        html:T_(`Masz teraz <b>${sum(cur)}</b> kart, lista ma <b>${sum(nowa)}</b>. Zniknie <b>${zn}</b> ${pl3(zn,"karta","karty","kart")}. Tego nie da się cofnąć.`,`You have <b>${sum(cur)}</b> cards now, the list has <b>${sum(nowa)}</b>. <b>${zn}</b> card(s) will disappear. This cannot be undone.`)});
      if(!okc) return; r=await api("PUT","kolekcja",{karty:Object.fromEntries(Object.entries(nowa).map(([k,n])=>[k,Math.min(999,n)]))}); }
    else { r=await api("POST","kolekcja/zmien",{karty:nowa,pomin:true}); pomin=(r.data&&r.data.pominiete)||[]; }
    if(!r.ok) return err(humErr(r.data,T_("Nie udało się zapisać kart.","Could not save the cards."))||"");
    const pn=pomin.map(x=>cname(typeof x==="string"?x:x&&x.k)); dodano-=pomin.length?pn.length:0;
    await loadAll(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid();
    const lst=(l,n)=>l.slice(0,n).join("; ")+(l.length>n?"…":"");
    const msg=T_(`Import: ${Object.keys(nowa).length-pn.length} ${pl3(Object.keys(nowa).length-pn.length,"karta","karty","kart")} (razem ${dodano} szt.).`,`Import: ${Object.keys(nowa).length-pn.length} card(s) (${dodano} copies).`)
      +(R.nie.length?T_(` Pominięto ${R.nie.length} ${pl3(R.nie.length,"wiersz","wiersze","wierszy")}, których nie rozpoznano: ${lst(R.nie,5)}.`,` Skipped ${R.nie.length} line(s) not recognized: ${lst(R.nie,5)}.`):"")
      +(pn.length?T_(` Pominięto ${pn.length} ${pl3(pn.length,"kartę","karty","kart")} (nieznane tej wersji): ${lst(pn,5)}.`,` Skipped ${pn.length} card(s) unknown to this version: ${lst(pn,5)}.`):"")
      +(R.amb.length?T_(` Kilka wersji tej nazwy, wybrano pierwszą: ${lst(R.amb,4)}.`,` Several versions of this name, the first was chosen: ${lst(R.amb,4)}.`):"");
    close(); openKol({warn:msg}); }; }); }; }
// ---- bez albumów i kont ----
syncCampFromRemote=function(){}; maybePushLocalCamp=function(){}; maybeMigrAlbum=async function(){};
document.body.classList.add("knt-lok");
// ---- start ----
(async function initLok(){ document.body.insertAdjacentHTML("beforeend",SPR); KT.on=true; lokBtn();
  window.addEventListener("hashchange",()=>{ if(KT.view) close(); if(scr) scrClose(false); });
  try{ LK.naZmiane(lokNaZmiane); }catch(e){}
  for(let i=0;i<600&&!(typeof READY!=="undefined"&&READY);i++) await new Promise(r=>setTimeout(r,100));   // karty i talie wczytują się po starcie strony
  await lokStart();
  { const nm=$$("#dkfBar .dkfnm"); if(nm&&!$$("#kntDkIc")){ const i=document.createElement("span"); i.id="kntDkIc"; i.className="kt-dkic"; i.hidden=true; i.title="Talia z moich kart"; i.innerHTML=ic("box","s")+'<span class="kt-sr">Talia z moich kart</span>'; nm.before(i); } } })();
