/* kolekcja-lokalna: backend kolekcji i talii działający w przeglądarce (port logiki serwera domowego gym_konta.py bez kont i albumów).
   Bez DOM-u i bez zależności (DOM tylko opcjonalnie: visibilitychange/pagehide/online/storage, gdy istnieją).
   Interfejs:
     window.KONTA_LOK = { api(metoda, sciezka, body) -> Promise<{ok,status,data}>,
                          init({k, pobierz, zapisz, klucz}) -> Promise<stan> (rozwiązuje się OD RAZU po wczytaniu danych lokalnych; sieć w tle),
                          stan() -> {zKodem,niewyslane,blad,gotowe,konto,lokalnie (serwer nie zna /kolekcja: 404)}, naZmiane(fn(stan,powod)) -> funkcja_wypisania, wyslijTeraz() -> Promise<stan>,
                          przejmij(kluczZrodla) -> liczba dodanych sztuk, nowy(opcje) -> osobna instancja (testy) }
   api: ścieżki jak serwer (bez prefiksu api/konta/): status, kolekcja (GET/PUT = „Zastąp”), kolekcja/zmien (zmiana względna), kolekcja/ustaw,
        talie (GET), talie/<id> (PUT/DELETE), gdzie, import, zajete, ustawienia (GET/PUT), albumy (GET -> pusta lista);
        reszta (albumy POST/PUT/DELETE, przenies, migracja, logowanie, rejestracja, wylogowanie, zmiana-pin) -> 404 {"error":"nie ma"}.
        Przed pierwszym init api czeka na init (nie tworzy własnego magazynu). Przed KAŻDĄ operacją stan jest czytany ponownie z localStorage
        (inna karta mogła go zmienić). kolekcja/zmien {karty:{k:delta},pomin?,zabierz_z?,wymus?}: delta względem aktualnego stanu; nieznane k -> 422
        z listą `nieznane` (albo pomin:true: reszta wchodzi, odpowiedź ma `pominiete`); klucze już obecne w kolekcji są zawsze dozwolone. Odpowiedź:
        jak kolekcja/ustaw + `liczby` {k:aktualna liczba}. Gdy zapis do localStorage się nie uda: status 507, stan.blad "zapis-lokalny", nic się nie zmienia.
   init:
     k        karty: {cards:[...]} albo tablica kart z cards.json (k,n,c,stage,basicE,ace,prints:[{id}]) albo {by_k,by_pid}/{BYKEY,PRINTS}; brak = globalne BYKEY/PRINTS strony.
     klucz    klucz localStorage (domyślnie "kolekcja/v1"): rekord pod klucz+":sync", lustro widoku (dokument) pod klucz. Jeden klucz = jedno konto (kod gracza).
     pobierz  () -> Promise<{status,data}>   (GET /kolekcja: 200 + dokument kolekcja/v1 z polem ver; 404 = serwer nie zna funkcji)
     zapisz   (dokument) -> Promise<{status,data}> (PUT /kolekcja: 200 {ok,ver}; 409 {kolekcja:<zdalny dokument>}). Odrzucenie obietnicy albo status 0 = offline.
     Każde init to nowe „pokolenie”: odpowiedzi sieci z poprzedniego są ignorowane (funkcje pobierz/zapisz muszą być związane z kodem, dla którego powstały).
     opcje dodatkowe (testy): storage, okno (cel zdarzeń), czas {teraz(): ms, setTimeout, clearTimeout}, zdarzenia:false.
   stan(): konto null (bez kodu lub jeszcze nie wiadomo) | true (serwer odpowiedział) | false (401/403); blad: null | "offline" | "serwer" | "kod" | "zdalny" |
        "za-duze" | "odrzucone" | "zapis-lokalny" | "schemat" (serwer ma nowszy schemat: tylko lokalnie, nic nie jest wysyłane).
   Zapis na serwer bez podwójnego liczenia: paczka zmian ma stały identyfikator, a dokument niesie znacznik ostatniej przyjętej paczki każdego urządzenia
   (talia o id "_sync", pole m); po zgubionej odpowiedzi ponowienie widzi znacznik i nie liczy drugi raz. Serwer przechowuje to jak zwykłą talię.
   Dokument: {"schema":"kolekcja/v1","ver":N,"kolekcja":{"<k>":n},"talie":{"<id>":{"nazwa","karty":{"<print>":n},"own":bool,"c","u","v"}},"ustawienia":{"energia_bez_limitu":bool}}
   (c,u,v = utworzona/zmieniona/wersja talii; pola dodatkowe, serwer je tylko przechowuje). */
(function(){
"use strict";
const GL=(typeof window!=="undefined")?window:globalThis;

const MAX_KART_TALII=200, MAX_TALII=99, MAX_DOK=200*1024, SCHEMA="kolekcja/v1", OPOZNIENIE_MS=1500, MAX_CZEKANIA_MS=10000;
const ID_RE=/^[A-Za-z0-9_-]{1,64}$/, KLUCZ_RE=/^[A-Za-z0-9_.:\-]{1,80}$/;
const MARKER_ID="_sync", MAX_ZNACZNIKOW=30;
const BACKOFF=[5000,15000,60000,300000];

class Blad extends Error{ constructor(kod,obj){ super("blad"); this.kod=kod; this.obj=obj; } }
function blad(kod,tekst,extra){ const o={error:tekst}; if(extra) Object.assign(o,extra); throw new Blad(kod,o); }

// ---- pomocniki zgodne z Pythonem ----
const jestObj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
const jestInt=x=>typeof x==="number"&&Number.isInteger(x);
function pyBool(x){ if(x===null||x===undefined||x===false||x===0||x==="") return false; if(Array.isArray(x)) return x.length>0; if(jestObj(x)) return Object.keys(x).length>0; return true; }
// str.strip() Pythona zdejmuje m.in. \x1c-\x1f i \x85, nie zdejmuje
const PY_SPACE="\t\n\v\f\r\x1c\x1d\x1e\x1f \x85\xa0                　";
function pyStrip(s){ let a=0,b=s.length; while(a<b&&PY_SPACE.includes(s[a])) a++; while(b>a&&PY_SPACE.includes(s[b-1])) b--; return s.slice(a,b); }
function pyStr(x){ if(!pyBool(x)) return ""; if(typeof x==="string") return x; if(x===true) return "True"; if(typeof x==="number") return String(x); return JSON.stringify(x); }
const dlugosc=s=>{ let n=0; for(const _ of s) n++; return n; };
const obetnij=(s,n)=>Array.from(String(s)).slice(0,n).join("");
function wlasc(o,k,v){ Object.defineProperty(o,k,{value:v,enumerable:true,writable:true,configurable:true}); return o; }   // bezpieczne dla klucza "__proto__"
function obj(mapa){ const o={}; for(const [k,v] of mapa) wlasc(o,k,v); return o; }
function posortuj(m){ return new Map([...m].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)); }
const kopiaJson=x=>JSON.parse(JSON.stringify(x));
function plaski(o){ const m=new Map(); for(const k of Object.keys(o)) m.set(k,o[k]); return m; }

// ---- indeks kart (jak Karty w Pythonie) ----
function indeksKart(k){
  let lista=null, bykey=null, prints=null;
  if(Array.isArray(k)) lista=k;
  else if(k&&Array.isArray(k.cards)) lista=k.cards;
  else if(k&&(k.BYKEY||k.by_k)){ bykey=k.BYKEY||k.by_k; prints=k.PRINTS||k.by_pid||null; }
  else if(typeof BYKEY!=="undefined"&&BYKEY&&Object.keys(BYKEY).length){ bykey=BYKEY; prints=(typeof PRINTS!=="undefined")?PRINTS:null; }
  if(!lista&&bykey) lista=Object.keys(bykey).map(x=>bykey[x]);
  if(!lista) lista=[];
  const by_k=new Map(), by_pid=new Map(), by_name=new Map();
  for(const c of lista){
    if(!c||typeof c.k!=="string") continue;
    const info={k:c.k,n:c.n,c:c.c||null,basicE:!!c.basicE,ace:!!c.ace,basic:c.c==="P"&&c.stage==="Basic"};
    by_k.set(c.k,info);
    if(!by_name.has(c.n)) by_name.set(c.n,[]);
    by_name.get(c.n).push(info);
    let ids=[];
    if(Array.isArray(c.prints)) ids=c.prints.map(p=>p&&p.id).filter(x=>typeof x==="string");
    else if(Array.isArray(c.p)) ids=c.p.filter(x=>typeof x==="string");
    for(const id of ids) by_pid.set(id,info);
  }
  if(prints&&typeof prints==="object") for(const id of Object.keys(prints)){ const p=prints[id]; if(p&&by_k.has(p.k)&&!by_pid.has(id)) by_pid.set(id,by_k.get(p.k)); }
  return {by_k,by_pid,by_name};
}

// ---- rdzeń: stan w pamięci + operacje jak KontaStore ----
function nowyStan(){ return {kol:new Map(),ust:{energia_bez_limitu:true,auto_z_albumu:true,migr_album:false},decks:[]}; }
function klon(S){ return {kol:new Map(S.kol),ust:Object.assign({},S.ust),decks:S.decks.map(d=>Object.assign({},d,{karty:new Map(d.karty)}))}; }
function porzadek(S){   // jak zapis do bazy: talie wg (created,id), karty talii wg klucza
  S.decks.sort((a,b)=>a.created!==b.created?a.created-b.created:(a.id<b.id?-1:a.id>b.id?1:0));
  for(const d of S.decks) d.karty=posortuj(d.karty);
  S.kol=posortuj(S.kol);
  return S;
}

function rdzen(K,teraz){
  let S=nowyStan();
  const liczy=(st,k)=>!(st.ust.energia_bez_limitu&&(K.by_k.get(k)||{}).basicE);
  const nazwaK=k=>(K.by_k.get(k)||{}).n;

  function taliaK(karty){ const out=new Map(); for(const [pid,n] of karty){ const i=K.by_pid.get(pid); if(!i) continue; out.set(i.k,(out.get(i.k)||0)+n); } return out; }
  function uzycie(st){ const u=new Map(); for(const d of st.decks){ if(!d.own) continue; for(const [pid,n] of d.karty){ const i=K.by_pid.get(pid); if(i&&liczy(st,i.k)) u.set(i.k,(u.get(i.k)||0)+n); } } return u; }
  function listaKopii(st,karty){ const out=new Map(); for(const [pid,n] of karty){ const i=K.by_pid.get(pid); if(i&&liczy(st,i.k)) out.set(i.k,(out.get(i.k)||0)+n); }
    return [...out.keys()].sort().map(k=>({k,nazwa:nazwaK(k),n:out.get(k)})); }
  function ocena(karty){ let n=0; for(const v of karty.values()) n+=v; let bez=true; for(const p of karty.keys()){ const i=K.by_pid.get(p); if(i&&i.basic){ bez=false; break; } }
    const pr=[]; if(n!==60) pr.push("Talia ma "+n+" kart (wymagane 60)."); if(bez) pr.push("Brak Podstawowego Pokémona."); return {n,legalna:!pr.length,problemy:pr}; }
  function przydzial(st){ const wolne=new Map(st.kol), braki=new Map();
    for(const d of st.decks){ if(!d.own) continue;
      for(const [k,n] of taliaK(d.karty)){ if(!liczy(st,k)) continue; const dost=Math.min(n,wolne.get(k)||0); wolne.set(k,(wolne.get(k)||0)-dost);
        if(dost<n){ if(!braki.has(d.id)) braki.set(d.id,new Map()); braki.get(d.id).set(k,n-dost); } } }
    return braki; }
  function opis(st,d,braki){ const o=ocena(d.karty); const b=braki.get(d.id)||new Map();
    Object.assign(o,{id:d.id,nazwa:d.nazwa,karty:obj(d.karty),own:d.own,ver:d.ver,updated:d.updated,niepelna:b.size>0,
      braki:[...b].map(([k,n])=>({k,nazwa:nazwaK(k),brakuje:n}))}); return o; }
  function talie(st){ const br=przydzial(st); const out={}; for(const d of st.decks) wlasc(out,d.id,opis(st,d,br)); return out; }

  function gdzieSt(st,k,tu){
    const info=K.by_k.get(k), mam=st.kol.get(k)||0, bez=!liczy(st,k), talieL=[], dowolne=[];
    for(const d of st.decks){ let dn=0;
      for(const [pid,n] of [...d.karty].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)){ const i=K.by_pid.get(pid); if(!i||i.k!==k) continue; dn+=n;
        if(d.own) talieL.push({id:d.id,nazwa:d.nazwa,print:pid,n,tu:d.id===(tu===undefined?null:tu)}); }
      if(dn&&!d.own) dowolne.push({id:d.id,nazwa:d.nazwa,n:dn}); }
    const wt=talieL.reduce((s,x)=>s+x.n,0);
    return {k,nazwa:info.n,mam,wolne:bez?null:Math.max(0,mam-wt),alb:0,w_taliach:wt,brakuje:bez?0:Math.max(0,wt-mam),bez_limitu:bez,albumy:[],talie:talieL,dowolne};
  }
  function zrodlaK(st,k){ const out=[]; for(const d of st.decks){ if(!d.own) continue;
    for(const [pid,n] of [...d.karty].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)){ const i=K.by_pid.get(pid); if(i&&i.k===k){ let s=0; for(const v of d.karty.values()) s+=v;
      out.push({typ:"talia",id:d.id,nazwa:d.nazwa,print:pid,n,po:s-1}); } } } return out; }
  function zdejmij(st,k,z,ile,log){
    if(!jestObj(z)||!(z.typ==="album"||z.typ==="talia")||!ID_RE.test(String(z.id===undefined?"None":(z.id===null?"None":z.id)))) blad(422,"Zły format źródła (typ, id, print).");
    const pid=z.print, i=(typeof pid==="string")?K.by_pid.get(pid):undefined;
    if(!i||i.k!==k) blad(422,"Wydruk nie należy do tej karty.");
    let t;
    if(z.typ==="album") return 0;   // albumów w tym backendzie nie ma
    const d=st.decks.find(x=>x.id===z.id&&x.own);
    if(!d||(d.karty.get(pid)||0)<=0) return 0;
    t=Math.min(d.karty.get(pid),ile); d.karty.set(pid,d.karty.get(pid)-t); if(d.karty.get(pid)<=0) d.karty.delete(pid);
    st.zd.add(d.id);
    log.push({typ:z.typ,id:z.id,print:pid,n:t}); return t;
  }
  function domknij(st,przed,deckId,deckK){
    const po=uzycie(st), braki=new Map();
    for(const [k,a] of po){ const b=przed.get(k)||0; if(a<=b) continue; const potrz=a-Math.max(st.kol.get(k)||0,b); if(potrz<=0) continue;
      braki.set(k,(deckK&&deckK.has(k))?deckK.get(k):a-b); }
    if(braki.size){ const fresh=S, lista=[];
      for(const [k,potrzeba] of braki){ const mam=fresh.kol.get(k)||0, g=gdzieSt(fresh,k,deckId);
        const inne=(przed.get(k)||0)-g.talie.filter(x=>x.tu).reduce((s,x)=>s+x.n,0), dost=Math.max(0,mam-inne), w=new Map();
        for(const x of g.talie) if(!x.tu) w.set(x.id,(w.get(x.id)||0)+x.n);
        lista.push({k,nazwa:nazwaK(k),potrzeba,masz:mam,zajete_w_innych:obj(w),dostepne:dost,brakuje:potrzeba-dost,w_albumach:g.alb,gdzie:g}); }
      throw new Blad(409,{error:"brak_kart",komunikat:"Nie masz tylu kart (część jest zajęta w albumie lub w innych taliach).",braki:lista,gdzie:lista[0].gdzie}); }
  }

  function walKolekcja(karty,istn){
    if(!jestObj(karty)||Object.keys(karty).length>5000) blad(422,"Zły format kolekcji.");
    const out=new Map();
    for(const k of Object.keys(karty)){ const q=karty[k];
      if(!K.by_k.has(k)&&!(istn&&istn.has(k))) blad(422,"Nieznana karta: "+obetnij(k,40));   // klucze już obecne w kolekcji (np. spoza obecnej bazy kart) zostają dozwolone
      if(!jestInt(q)||q<0||q>999) blad(422,"Liczba kart 0–999.");
      if(q) out.set(k,q); }
    return out;
  }
  function walTalia(nazwa,cards){
    nazwa=pyStrip(pyStr(nazwa).normalize("NFC"));
    const dl=dlugosc(nazwa); if(dl<1||dl>60) blad(422,"Nazwa talii: 1–60 znaków.");
    if(!jestObj(cards)||Object.keys(cards).length>400) blad(422,"Zły format kart talii.");
    const czyste=new Map(); let razem=0;
    for(const pid of Object.keys(cards)){ const n=cards[pid];
      if(!K.by_pid.has(pid)) blad(422,"Nieznana karta w talii: "+obetnij(pid,40));
      if(!jestInt(n)||n<1||n>99) blad(422,"Liczba kopii karty: 1–99.");
      czyste.set(pid,n); razem+=n; }
    if(razem>MAX_KART_TALII) blad(422,"Za dużo kart w talii (maks. "+MAX_KART_TALII+").");
    const nazwy=new Map(); let ace=0;
    for(const [pid,n] of czyste){ const i=K.by_pid.get(pid); nazwy.set(i.n,(nazwy.get(i.n)||0)+n); if(i.ace) ace+=n; }
    for(const [nm,n] of nazwy){ const inf=K.by_name.get(nm)[0]; if(n>4&&!inf.basicE) blad(422,"Za dużo kopii karty "+nm+" (maks. 4)."); }
    if(ace>1) blad(422,"W talii może być tylko 1 karta ACE SPEC.");
    return [nazwa,czyste];
  }

  // ---- operacje (każda na kopii; zatwierdzenie dopiero po sukcesie = rollback przy błędzie) ----
  function ustawKolekcje(karty){ const nowa=walKolekcja(karty,S.kol); const st=klon(S); st.kol=nowa; S=porzadek(st); return nowa; }
  function ustawKarteSt(st,k,n,zabierzZ,wymus){   // na kopii st (kolekcja + talie); rzuca Blad, nic nie zatwierdza
    if(typeof k!=="string"||!K.by_k.has(k)) blad(422,"Nieznana karta.");
    if(!jestInt(n)||n<0||n>999) blad(422,"Liczba kart 0–999.");
    const zabrano=[], uzyte=uzycie(st).get(k)||0;
    if(n<uzyte&&!wymus){
      let potrz=uzyte-n, lista=null; const brak=(zabierzZ===undefined||zabierzZ===null);
      if(brak) lista=zrodlaK(st,k);
      else { const zz=jestObj(zabierzZ)?[zabierzZ]:zabierzZ;
        if(!Array.isArray(zz)||zz.length>20) blad(422,"Zły format zabierz_z.");
        for(const z of zz){ if(potrz<=0) break; potrz-=zdejmij(st,k,z,potrz,zabrano); }
        if(potrz>0) lista=zrodlaK(st,k); }
      if(lista!==null) throw new Blad(409,{error:"skad_zabrac",k,nazwa:nazwaK(k),wolne:0,potrzeba:potrz,zrodla:lista});
    }
    if(n) st.kol.set(k,n); else st.kol.delete(k);
    return zabrano;
  }
  function ustawKarte(k,n,zabierzZ,wymus){
    const st=klon(S); st.zd=new Set(); const zabrano=ustawKarteSt(st,k,n,zabierzZ,wymus);
    for(const d of st.decks) if(st.zd.has(d.id)){ d.ver+=1; d.updated=teraz(); }
    delete st.zd; S=porzadek(st); return zabrano;
  }
  // zmiana względna na aktualnym stanie: {karty:{k:delta}}; nieznane k -> 422 z listą (albo pomin:true = reszta wchodzi), klucze już obecne w kolekcji są dozwolone
  function zmien(d){
    const kar=d.karty;
    if(!jestObj(kar)||Object.keys(kar).length>5000) blad(422,"Zły format zmiany.");
    const zm=new Map(), nieznane=[];
    for(const k of Object.keys(kar)){ const x=kar[k]; if(!jestInt(x)||x<-999||x>999) blad(422,"Zmiana liczby kart: liczba całkowita od -999 do 999.");
      if(!K.by_k.has(k)&&!S.kol.has(k)){ nieznane.push(k); continue; } if(x) zm.set(k,x); }
    const pomin=pyBool(d.pomin);
    if(nieznane.length&&!pomin) blad(422,"Nieznane karty: "+nieznane.slice(0,5).map(x=>obetnij(x,40)).join(", "),{nieznane:nieznane.slice(0,50).map(x=>obetnij(x,40))});
    const st=klon(S), zabrano=[], liczby={}; st.zd=new Set(); const wymus=pyBool(d.wymus), zz=zm.size===1?d.zabierz_z:undefined;
    for(const [k,x] of zm){ const cur=st.kol.get(k)||0, nowa=Math.max(0,Math.min(999,cur+x));
      if(K.by_k.has(k)) zabrano.push(...ustawKarteSt(st,k,nowa,zz,wymus)); else if(nowa) st.kol.set(k,nowa); else st.kol.delete(k);
      wlasc(liczby,k,nowa); }
    for(const d2 of st.decks) if(st.zd.has(d2.id)){ d2.ver+=1; d2.updated=teraz(); }
    delete st.zd; S=porzadek(st);
    return {zabrano,liczby,pominiete:pomin?nieznane.slice(0,50).map(x=>obetnij(x,40)):undefined}; }
  function zapiszTalie(id,nazwa,cards,own){
    if(!ID_RE.test(String(id))) blad(400,"Zły identyfikator talii.");
    const w=walTalia(nazwa,cards); nazwa=w[0]; cards=w[1]; own=pyBool(own);
    const extra={}, st=klon(S), przed=uzycie(st), t=teraz();
    const old=st.decks.find(d=>d.id===id);
    if(old){ if(old.own&&!own) extra.zwolnione=listaKopii(st,old.karty);
      old.nazwa=nazwa; old.karty=cards; old.own=own; old.ver+=1; old.updated=t; }
    else { if(st.decks.length>=MAX_TALII) blad(409,"Za dużo talii na koncie (maks. "+MAX_TALII+").");
      st.decks.push({id,nazwa,karty:cards,own,created:t,updated:t,ver:1}); }
    if(own) domknij(st,przed,id,taliaK(cards));
    S=porzadek(st);
    const o=talie(S)[id]; return Object.assign(o,extra);
  }
  function usunTalie(id){
    const st=klon(S), d=st.decks.find(x=>x.id===id), wynik={ok:true,zwolnione:[],usunieta:null};
    if(d){ if(d.own) wynik.zwolnione=listaKopii(st,d.karty);
      wynik.usunieta={id:d.id,nazwa:d.nazwa,karty:obj(d.karty),own:d.own};
      st.decks=st.decks.filter(x=>x!==d); S=porzadek(st); }
    return wynik;
  }
  function importuj(tal){
    if(!jestObj(tal)||Object.keys(tal).length>300) blad(422,"Zły format importu.");
    const ok=[], pominiete=[], odrzucone=[];
    for(const id of Object.keys(tal)){ const d=tal[id];
      if(!ID_RE.test(id)||!jestObj(d)){ odrzucone.push({id:obetnij(id,64),powod:"zły format"}); continue; }
      if(S.decks.some(x=>x.id===id)){ pominiete.push(id); continue; }
      try{ zapiszTalie(id,pyBool(d.name)?d.name:d.nazwa,pyBool(d.cards)?d.cards:(pyBool(d.karty)?d.karty:{}),false); ok.push(id); }
      catch(e){ if(e instanceof Blad) odrzucone.push({id,powod:e.obj.error}); else throw e; } }
    return {zaimportowane:ok,pominiete,odrzucone};
  }
  function ustawienia(){ return {energia_bez_limitu:!!S.ust.energia_bez_limitu,auto_z_albumu:!!S.ust.auto_z_albumu,migr_album:!!S.ust.migr_album}; }
  function ustawUstawienia(d){ const st=klon(S); for(const k of ["energia_bez_limitu","auto_z_albumu"]) if(Object.prototype.hasOwnProperty.call(d,k)) st.ust[k]=pyBool(d[k]); S=st; return ustawienia(); }
  function zajetePelne(){ const st=S, out=new Map(); const wpis=k=>{ if(!out.has(k)) out.set(k,{mam:st.kol.get(k)||0,zajete:0,talie:{}}); return out.get(k); };
    for(const d of st.decks){ if(!d.own) continue; for(const [k,n] of taliaK(d.karty)){ const e=wpis(k); e.zajete+=n; wlasc(e.talie,d.id,n); } }
    for(const k of st.kol.keys()) wpis(k);
    const wolne=new Map(); for(const [k,e] of out) wolne.set(k,Math.max(0,e.mam-e.zajete));
    return {zajete:obj(out),alb:{},wolne:obj(wolne),ustawienia:ustawienia()}; }
  function poZmianie(kol){
    const br=przydzial(S), niepelne=[]; for(const d of S.decks){ const o=opis(S,d,br); if(o.niepelna) niepelne.push({id:d.id,nazwa:d.nazwa,braki:o.braki}); }
    const o={karty:obj(kol),niepelne_talie:niepelne,niepelne_albumy:[]};
    if(niepelne.length) o.ostrzezenia=niepelne.map(x=>"Talia „"+x.nazwa+"” ma braki w kolekcji.");
    return o; }
  function gdzie(k,print,tu){
    if(!k&&print){ const i=K.by_pid.get(print); k=i?i.k:null; }
    if(!k) blad(400,"Podaj k albo print.");
    if(!K.by_k.has(k)) blad(422,"Nieznana karta.");
    return gdzieSt(S,k,tu); }

  function parseQs(qs){ const q={}; if(!qs) return q;
    const dek=s=>{ s=s.replace(/\+/g," "); return s.replace(/(%[0-9a-fA-F]{2})+/g,m=>{ try{ return decodeURIComponent(m); }catch(e){ return m; } }); };
    for(const part of qs.split("&")){ if(!part) continue; const i=part.indexOf("="); const k=dek(i<0?part:part.slice(0,i)), v=i<0?"":dek(part.slice(i+1)); wlasc(q,k,v); }
    return q; }
  function jsonBody(body){
    if(body===undefined) return {};
    let d=body;
    if(typeof body==="string"){ if(body==="") return {}; try{ d=JSON.parse(body); }catch(e){ blad(400,"Zły JSON."); } }
    else { try{ d=JSON.parse(JSON.stringify(body)); }catch(e){ blad(400,"Zły JSON."); } }
    if(!jestObj(d)) blad(400,"Oczekiwano obiektu JSON.");
    return d; }

  function obsluz(metoda,sciezka,body){
    metoda=String(metoda||"GET").toUpperCase();
    let path=String(sciezka===undefined||sciezka===null?"":sciezka); const qi=path.indexOf("?"); let qs="";
    if(qi>=0){ qs=path.slice(qi+1); path=path.slice(0,qi); }
    path=path.replace(/^\/?api\/konta\//,"").replace(/^\/+|\/+$/g,"");
    const r=path, q=parseQs(qs);
    if(r==="status"&&metoda==="GET") return [200,{konta:true,rejestracja:false,zalogowany:true,nazwa:"Ta przeglądarka"}];
    if(r==="ustawienia"){ if(metoda==="GET") return [200,ustawienia()]; if(metoda==="PUT") return [200,ustawUstawienia(jsonBody(body))]; }
    if(r==="kolekcja"){ if(metoda==="GET") return [200,{karty:obj(S.kol),ustawienia:ustawienia()}];
      if(metoda==="PUT"){ const nowa=ustawKolekcje(jsonBody(body).karty); return [200,poZmianie(nowa)]; } }
    if(r==="kolekcja/zmien"&&metoda==="POST"){ const w=zmien(jsonBody(body)); const o=poZmianie(S.kol); o.liczby=w.liczby; if(w.zabrano.length) o.zabrano=w.zabrano; if(w.pominiete&&w.pominiete.length) o.pominiete=w.pominiete; return [200,o]; }
    if(r==="kolekcja/ustaw"&&metoda==="POST"){ const d=jsonBody(body); const zab=ustawKarte(d.k,d.n,d.zabierz_z,pyBool(d.wymus));
      const o=poZmianie(S.kol); if(zab.length) o.zabrano=zab; return [200,o]; }
    if(r==="talie"&&metoda==="GET") return [200,{talie:talie(S)}];
    let m=/^talie\/([^/]+)$/.exec(r);
    if(m){ if(metoda==="PUT"){ const d=jsonBody(body); return [200,zapiszTalie(m[1],d.nazwa,d.karty,d.own)]; } if(metoda==="DELETE") return [200,usunTalie(m[1])]; }
    if(r==="import"&&metoda==="POST") return [200,importuj(jsonBody(body).talie)];
    if(r==="gdzie"&&metoda==="GET") return [200,gdzie(q.k,q.print,q.talia)];
    if(r==="albumy"&&metoda==="GET") return [200,{albumy:[]}];
    if(r==="zajete"&&metoda==="GET") return [200,zajetePelne()];
    return blad(404,"nie ma");
  }
  return {
    obsluz, pobierz:()=>S, ustaw:s=>{ s.ust.auto_z_albumu=S.ust.auto_z_albumu; s.ust.migr_album=S.ust.migr_album; S=porzadek(s); },   // ustawienia tylko lokalne przeżywają odświeżenie widoku
    mutuje:(metoda,sciezka)=>{ metoda=String(metoda||"GET").toUpperCase(); return metoda!=="GET"; }
  };
}

// ---- dokument <-> stan ----
function czysteLiczby(m,maxKluczy){ // m: obiekt -> {Map poprawnych (>0), naprawiono}
  const out=new Map(); let nap=false;
  if(!jestObj(m)) return {mapa:out,nap:m!==undefined};
  for(const k of Object.keys(m)){ const v=m[k]; if(!KLUCZ_RE.test(k)||!jestInt(v)||v<0||v>999){ nap=true; continue; } if(v>0) out.set(k,v); if(out.size>maxKluczy) break; }
  return {mapa:out,nap};
}
// sanityzacja dokumentu (z localStorage albo z sieci): -> {ok,doc,nap} ; doc znormalizowany, nic poprawnego nie jest gubione
function doDokumentu(raw){
  if(!jestObj(raw)||raw.schema!==SCHEMA) return {ok:false};
  let nap=false;
  const ver=(jestInt(raw.ver)&&raw.ver>=0)?raw.ver:0; if(ver!==raw.ver&&raw.ver!==undefined) nap=true;
  const kl=czysteLiczby(raw.kolekcja,5000); if(kl.nap) nap=true;
  const talie=[];
  if(raw.talie!==undefined&&!jestObj(raw.talie)) nap=true;
  let znaczniki={};
  if(jestObj(raw.talie)) for(const id of Object.keys(raw.talie)){ const t=raw.talie[id];
    if(id===MARKER_ID){ if(jestObj(t)&&jestObj(t.m)) for(const dv of Object.keys(t.m)){ const x=t.m[dv]; if(typeof x==='string'&&x.length>0&&x.length<=40&&dv.length<=40&&Object.keys(znaczniki).length<MAX_ZNACZNIKOW) wlasc(znaczniki,dv,x); } continue; }
    if(!ID_RE.test(id)||!jestObj(t)){ nap=true; continue; }
    const k=czysteLiczby(t.karty,500); if(k.nap) nap=true;
    const kk=new Map(); for(const [p,n] of k.mapa) if(n<=99) kk.set(p,n); else { nap=true; kk.set(p,99); }
    let nazwa=typeof t.nazwa==="string"?t.nazwa:"Talia"; if(!nazwa.length||dlugosc(nazwa)>60){ nap=true; nazwa=obetnij(nazwa||"Talia",60); }
    const c=(typeof t.c==="number"&&isFinite(t.c))?t.c:0, u=(typeof t.u==="number"&&isFinite(t.u))?t.u:c, v=(jestInt(t.v)&&t.v>=1)?t.v:1;
    talie.push({id,nazwa,karty:kk,own:t.own===true,created:c,updated:u,ver:v}); }
  const ust=jestObj(raw.ustawienia)?raw.ustawienia:{};
  return {ok:true,nap,doc:{ver,kol:kl.mapa,decks:talie,energia:typeof ust.energia_bez_limitu==="boolean"?ust.energia_bez_limitu:true,m:znaczniki}};
}
function zDokumentu(d){ const S=nowyStan(); S.kol=new Map(d.kol); S.ust.energia_bez_limitu=d.energia; S.decks=d.decks.map(x=>Object.assign({},x,{karty:new Map(x.karty)})); return porzadek(S); }
function naDokument(S,ver,m){
  const talie={}; if(m&&Object.keys(m).length) wlasc(talie,MARKER_ID,{nazwa:"sync",karty:{},own:false,m}); for(const d of S.decks) wlasc(talie,d.id,{nazwa:d.nazwa,karty:obj(posortuj(d.karty)),own:!!d.own,c:d.created,u:d.updated,v:d.ver});
  return {schema:SCHEMA,ver,kolekcja:obj(posortuj(S.kol)),talie,ustawienia:{energia_bez_limitu:!!S.ust.energia_bez_limitu}};
}

// ---- dziennik niewysłanych zmian: {d:{k:delta}, t:[["put",id,talia]|["del",id]], u:bool|null} ----
// x = „co najmniej tyle sztuk” (idempotentne: nakładane wielokrotnie nie liczy się podwójnie); używane tylko przy scalaniu po pierwszym połączeniu lub cofniętym serwerze
const pusteOps=()=>({d:{},t:[],u:null,x:{}});
const liczOps=o=>Object.keys(o.d).length+o.t.length+(o.u===null?0:1)+Object.keys(o.x||{}).length;
function dodajOps(a,b){ // a potem b (kopie)
  const o={d:Object.assign({},a.d),t:a.t.slice(),u:a.u,x:Object.assign({},a.x||{})};
  for(const k of Object.keys(b.d)){ const s=(o.d[k]||0)+b.d[k]; if(s) o.d[k]=s; else delete o.d[k]; if(Object.prototype.hasOwnProperty.call(o.x,k)) o.x[k]=Math.max(0,o.x[k]+b.d[k]); }
  for(const k of Object.keys(b.x||{})) o.x[k]=Math.max(o.x[k]||0,b.x[k]);
  for(const e of b.t){ o.t=o.t.filter(x=>x[1]!==e[1]); o.t.push(e); }
  if(b.u!==null) o.u=b.u;
  return o; }
function roznica(przed,po){ // dokumenty (naDokument) -> ops
  const o=pusteOps();
  const ks=new Set([...Object.keys(przed.kolekcja),...Object.keys(po.kolekcja)]);
  for(const k of ks){ const x=(po.kolekcja[k]||0)-(przed.kolekcja[k]||0); if(x) o.d[k]=x; }
  for(const id of Object.keys(po.talie)) if(!Object.prototype.hasOwnProperty.call(przed.talie,id)||JSON.stringify(przed.talie[id])!==JSON.stringify(po.talie[id])) o.t.push(["put",id,kopiaJson(po.talie[id])]);
  for(const id of Object.keys(przed.talie)) if(!Object.prototype.hasOwnProperty.call(po.talie,id)) o.t.push(["del",id]);
  if(przed.ustawienia.energia_bez_limitu!==po.ustawienia.energia_bez_limitu) o.u=po.ustawienia.energia_bez_limitu;
  return o; }
// zmiany potrzebne, by z dokumentu z (serwer) dojść do scalonego: liczby jako „co najmniej”, talie jako całe zapisy
function roznicaMax(z,merged){ const a=naDokument(zDokumentu(z),0), b=naDokument(zDokumentu(merged),0), o=roznica(a,b); const x={}; for(const k of Object.keys(o.d)) if(o.d[k]>0) x[k]=b.kolekcja[k]; o.d={}; o.x=x; return o; }
function opsOk(o){ if(jestObj(o)&&o.x===undefined) o.x={}; return jestObj(o)&&jestObj(o.d)&&jestObj(o.x)&&Object.keys(o.x).every(k=>KLUCZ_RE.test(k)&&jestInt(o.x[k])&&o.x[k]>=0)&&Array.isArray(o.t)&&(o.u===null||typeof o.u==="boolean")&&Object.keys(o.d).every(k=>KLUCZ_RE.test(k)&&jestInt(o.d[k]))
  &&o.t.every(e=>Array.isArray(e)&&((e[0]==="put"&&ID_RE.test(String(e[1]))&&jestObj(e[2]))||(e[0]==="del"&&ID_RE.test(String(e[1]))))); }
// nałożenie dziennika na zdalny dokument (sanityzowany) -> nowy dokument; liczby tylko się sumują, karty nie znikają same
const kopiaDok=z=>({ver:z.ver,kol:new Map(z.kol),decks:z.decks.map(x=>Object.assign({},x,{karty:new Map(x.karty)})),energia:z.energia,m:Object.assign({},z.m||{})});
function nalozOps(zdalny,ops,teraz){
  const d=kopiaDok(zdalny);
  for(const k of Object.keys(ops.d)){ const n=Math.max(0,Math.min(999,(d.kol.get(k)||0)+ops.d[k])); if(n) d.kol.set(k,n); else d.kol.delete(k); }
  for(const e of ops.t){
    const i=d.decks.findIndex(x=>x.id===e[1]);
    if(e[0]==="del"){ if(i>=0) d.decks.splice(i,1); continue; }
    const w=doDokumentu({schema:SCHEMA,talie:{[e[1]]:e[2]}}).doc.decks[0]; if(!w) continue;
    if(i>=0){ const s=d.decks[i]; d.decks[i]=Object.assign({},w,{created:s.created,ver:Math.max(s.ver+1,w.ver)}); } else d.decks.push(w); }
  for(const k of Object.keys(ops.x||{})) if((d.kol.get(k)||0)<ops.x[k]) d.kol.set(k,Math.min(999,ops.x[k]));
  if(ops.u!==null) d.energia=ops.u;
  return d; }
function rowne(a,b){ return a.nazwa===b.nazwa&&a.own===b.own&&JSON.stringify([...posortuj(a.karty)])===JSON.stringify([...posortuj(b.karty)]); }
// pierwsze wpisanie kodu: większa liczba sztuk każdej karty, talie z obu stron, nic nie jest usuwane
function scalMax(lokal,zdalny){
  const d=kopiaDok(zdalny);
  for(const [k,n] of lokal.kol) if(n>(d.kol.get(k)||0)) d.kol.set(k,n);
  for(const x of lokal.decks){ const z=d.decks.find(y=>y.id===x.id);
    if(!z){ d.decks.push(Object.assign({},x,{karty:new Map(x.karty)})); continue; }
    if(rowne(x,z)) continue;
    let id=(x.id.length>60?x.id.slice(0,60):x.id)+"-lok", i=2; while(d.decks.some(y=>y.id===id)) id=(x.id.length>56?x.id.slice(0,56):x.id)+"-lok"+(i++);
    d.decks.push(Object.assign({},x,{id,karty:new Map(x.karty)})); }
  return d; }

// ---- instancja ----
// Rekord zapisu pod klucz+":sync": {v:2,dev,baza,zsynch,inflight:{id,ops}|null,ops,przejete}.
//   baza     = ostatni znany dokument serwera (z ver i znacznikami paczek m); u nowicjusza pusty, ver 0
//   inflight = paczka zmian wysyłana na serwer (jedna naraz, ma stały identyfikator: ponowienie jest idempotentne dzięki znacznikowi w dokumencie)
//   ops      = zmiany względne (delty liczb, całe talie) jeszcze niewysłane
//   widok (stan dla UI) = baza + inflight + ops, wyliczany po każdym świeżym odczycie rekordu; klucz (bez sufiksu) to lustro widoku (tylko do odczytu dla innych)
const losId=()=>Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,8);
const pustaBaza=()=>({ver:0,kol:new Map(),decks:[],energia:true,m:{}});
const nowyRec=()=>({dev:losId(),baza:pustaBaza(),zsynch:false,stare:null,inflight:null,ops:pusteOps(),przejete:{}});
const widokDoc=(S)=>({ver:0,kol:new Map(S.kol),decks:S.decks.map(x=>Object.assign({},x,{karty:new Map(x.karty)})),energia:S.ust.energia_bez_limitu,m:{}});
const docNa=(d)=>naDokument(zDokumentu(d),d.ver,d.m);
function nowszySchemat(raw){ if(!jestObj(raw)||typeof raw.schema!=="string") return false; const m=/^kolekcja\/v(\d+)$/.exec(raw.schema); return !!m&&+m[1]>1; }
function serRec(r){ return JSON.stringify({v:2,dev:r.dev,baza:docNa(r.baza),zsynch:!!r.zsynch,stare:r.stare,inflight:r.inflight,ops:r.ops,przejete:r.przejete}); }
function recZJson(j){
  if(!jestObj(j)||j.v!==2||typeof j.dev!=="string"||!j.dev||j.dev.length>40) return null;
  const b=doDokumentu(j.baza); if(!b.ok) return null;
  if(!opsOk(j.ops)) return null;
  let inflight=null; if(j.inflight!==null&&j.inflight!==undefined){ if(!jestObj(j.inflight)||typeof j.inflight.id!=="string"||!j.inflight.id||j.inflight.id.length>40||!opsOk(j.inflight.ops)) return null; inflight={id:j.inflight.id,ops:j.inflight.ops}; }
  let stare=null; if(j.stare!==null&&j.stare!==undefined){ if(!opsOk(j.stare)) return null; stare=j.stare; }
  const prz={}; if(jestObj(j.przejete)) for(const z of Object.keys(j.przejete)){ const o=j.przejete[z]; if(!jestObj(o)) continue; const c={}; for(const k of Object.keys(o)) if(KLUCZ_RE.test(k)&&jestInt(o[k])&&o[k]>0) wlasc(c,k,o[k]); wlasc(prz,z,c); }
  return {rec:{dev:j.dev,baza:b.doc,zsynch:j.zsynch===true,stare,inflight,ops:j.ops,przejete:prz},nap:b.nap};
}
function widokRec(r,teraz){ const d0=r.stare?nalozOps(r.baza,r.stare,teraz):r.baza; const d1=nalozOps(d0,r.inflight?r.inflight.ops:pusteOps(),teraz); return zDokumentu(nalozOps(d1,r.ops,teraz)); }

function nowy(opcje){
  opcje=opcje||{};
  const czas=Object.assign({teraz:()=>Date.now(),setTimeout:(f,ms)=>setTimeout(f,ms),clearTimeout:t=>clearTimeout(t)},opcje.czas||{});
  const sek=()=>czas.teraz()/1000;
  const okno=opcje.okno||(typeof window!=="undefined"?window:null);
  let K=indeksKart(opcje.k), R=rdzen(K,sek), klucz=opcje.klucz||SCHEMA, storage=opcje.storage||null;
  let pobierz=null, zapisz=null;
  let podejrzany=0, gen=0, inited=false, rec=nowyRec(), recRaw=null, polaczony=false, lokalny=false, readonly=false, konto=null, blad_=null, timer=null, retry=null, proby=0, lot=Promise.resolve();
  const pamiec={}, sluchacze=new Set(), czekajacy=[];

  function mag(){ if(storage) return storage; try{ if(typeof localStorage!=="undefined") return localStorage; }catch(e){} return null; }
  const getRaw=k=>{ const m=mag(); if(!m){ return pamiec[k]===undefined?null:pamiec[k]; } const v=m.getItem(k); return v===undefined?null:v; };
  const setRaw=(k,v)=>{ const m=mag(); if(!m){ pamiec[k]=v; return; } m.setItem(k,v); };
  function stan(){ return {zKodem:!!(pobierz&&zapisz&&polaczony&&!lokalny&&konto!==false),niewyslane:liczOps(rec.ops)+(rec.stare?liczOps(rec.stare):0)+(rec.inflight?liczOps(rec.inflight.ops)||1:0),blad:blad_,gotowe:inited,konto,lokalnie:!!lokalny}; }
  function powiadom(powod){ const s=stan(); for(const f of [...sluchacze]) try{ f(s,powod||"stan"); }catch(e){} }
  function ustawBlad(b){ if(blad_!==b){ blad_=b; powiadom("stan"); } }
  function kopiaUszkodzona(k,raw,opis){ try{ setRaw(k+".uszkodzony."+czas.teraz()+"."+losId().slice(0,4),JSON.stringify({opis,raw:typeof raw==="string"?raw.slice(0,MAX_DOK):raw})); }catch(e){} }

  function wczytajKlucz(k){ // -> {rec,raw,legacy,nap}; nigdy nie rzuca
    let raw=null, lustro=null;
    try{ raw=getRaw(k+":sync"); lustro=getRaw(k); }catch(e){ return {rec:nowyRec(),raw:null}; }
    if(raw!==null){ let r=null; try{ r=recZJson(JSON.parse(raw)); }catch(e){}
      if(r){ if(r.nap) kopiaUszkodzona(k,raw,"naprawiony"); return {rec:r.rec,raw,nap:r.nap}; }
      kopiaUszkodzona(k,raw,"zapis"); }
    if(lustro!==null){ let w={ok:false}; try{ w=doDokumentu(JSON.parse(lustro)); }catch(e){}
      if(w.ok){ if(w.nap) kopiaUszkodzona(k,lustro,"naprawiony"); const r=nowyRec(); r.stare=roznica(naDokument(nowyStan(),0),naDokument(zDokumentu(w.doc),0)); return {rec:r,raw:null,legacy:true}; }
      kopiaUszkodzona(k,lustro,"dokument"); }
    return {rec:nowyRec(),raw:null,pusty:true};
  }
  function zapiszRec(r){ // false = nie zapisano (pełny magazyn); lustro tylko jako dodatek
    let s; try{ s=serRec(r); setRaw(klucz+":sync",s); }catch(e){ ustawBlad("zapis-lokalny"); return false; }
    recRaw=s; try{ setRaw(klucz,JSON.stringify(naDokument(widokRec(r,sek),r.baza.ver))); }catch(e){}
    if(blad_==="zapis-lokalny") ustawBlad(null); return true; }
  function swiezy(){ // ponowny odczyt magazynu (inna karta mogła zmienić); true = stan się zmienił
    let raw; try{ raw=getRaw(klucz+":sync"); }catch(e){ return false; }
    if(raw===recRaw) return false;
    if(raw===null){ if(recRaw!==null) zapiszRec(rec); return false; }
    const w=wczytajKlucz(klucz); rec=w.rec; recRaw=w.raw; R.ustaw(widokRec(rec,sek)); return true; }
  const odswiezWidok=()=>R.ustaw(widokRec(rec,sek));
  function zatwierdz(r2){ if(!zapiszRec(r2)) return false; rec=r2; odswiezWidok(); return true; }

  function zaplanuj(){ if(!pobierz||!zapisz||lokalny||readonly||timer!==null) return; const g=gen; timer=czas.setTimeout(()=>{ timer=null; if(g===gen) wyslij(); },OPOZNIENIE_MS); }
  function anulujTimery(){ if(timer!==null){ czas.clearTimeout(timer); timer=null; } if(retry!==null){ czas.clearTimeout(retry); retry=null; } }
  async function wywolaj(f,arg){ try{ const r=await (arg===undefined?f():f(arg)); if(r&&typeof r==="object"&&r.status===undefined&&r.schema) return {status:200,data:r}; if(!r||typeof r!=="object"||!jestInt(r.status)||r.status===0) return {status:0,data:null}; return r; }
    catch(e){ return {status:0,data:null}; } }
  function odlozPonowienie(g){ if(retry!==null) return; const ms=BACKOFF[Math.min(proby,BACKOFF.length-1)]; proby++; retry=czas.setTimeout(()=>{ retry=null; if(g===gen) wyslij(); },ms); }
  function znacz(m,dev,id){ const o=Object.assign({},m); delete o[dev]; o[dev]=id; const ks=Object.keys(o); for(let i=0;i<ks.length-MAX_ZNACZNIKOW;i++) delete o[ks[i]]; return o; }

  function przyjmijZdalny(z){ // GET: zdalny dokument (sanityzowany) -> rekord; true gdy zmienił się widok
    swiezy(); const przed=JSON.stringify(naDokument(R.pobierz(),0)); let r2;
    if(rec.zsynch&&z.ver<rec.baza.ver){ if(++podejrzany<2) return "powtorz"; } else podejrzany=0;   // niższa wersja: spóźniona odpowiedź czy cofnięty serwer? decyduje drugi odczyt z rzędu
    podejrzany=0;
    if(!rec.zsynch&&!rec.stare) r2=Object.assign({},rec,{baza:z,zsynch:true});   // nowy klucz bez dawnych danych: zmiany z okna przed odpowiedzią to zwykłe delty
    else if(!rec.zsynch){   // dane lokalne sprzed połączenia z kodem: większa liczba sztuk każdej karty, nic nie ginie; późniejsze zmiany to delty
      const merged=scalMax(nalozOps(rec.baza,rec.stare,sek),z);
      r2=Object.assign({},rec,{baza:z,stare:null,zsynch:true,ops:dodajOps(roznicaMax(z,merged),rec.ops)}); }
    else if(z.ver<rec.baza.ver){   // serwer cofnięty (np. wyzerowany): ponownie większa liczba sztuk, nic nie ginie
      const merged=scalMax(widokDoc(R.pobierz()),z);
      r2=Object.assign({},rec,{baza:z,inflight:null,zsynch:true,ops:roznicaMax(z,merged)}); }
    else if(z.ver===rec.baza.ver) r2=rec;
    else r2=Object.assign({},rec,{baza:z,inflight:(rec.inflight&&z.m[rec.dev]===rec.inflight.id)?null:rec.inflight});
    if(r2!==rec&&!zatwierdz(r2)) return false;
    return JSON.stringify(naDokument(R.pobierz(),0))!==przed; }

  async function cykl(g){
    const zywy=()=>g===gen;
    for(let obrot=0;obrot<8;obrot++){
      if(!zywy()||!pobierz||!zapisz||lokalny||readonly) return;
      swiezy();
      if(!polaczony){
        const r=await wywolaj(pobierz); if(!zywy()) return;
        if(r.status===404||r.status===405||r.status===501){ lokalny=true; ustawBlad(null); powiadom("stan"); return; }
        if(r.status===0||r.status>=500||r.status===429){ ustawBlad(r.status===0?"offline":"serwer"); odlozPonowienie(g); return; }
        if(r.status===401||r.status===403){ konto=false; ustawBlad("kod"); return; }
        if(r.status!==200){ ustawBlad("serwer"); return; }
        konto=true;
        if(nowszySchemat(r.data)){ readonly=true; ustawBlad("schemat"); return; }
        const z=doDokumentu(r.data); if(!z.ok){ ustawBlad("zdalny"); return; }
        const zmiana=przyjmijZdalny(z.doc); if(zmiana==="powtorz") continue; polaczony=true; proby=0; ustawBlad(null); powiadom(zmiana?"dane":"stan"); }
      swiezy();
      if(!rec.inflight&&liczOps(rec.ops)){ const r2=Object.assign({},rec,{inflight:{id:losId(),ops:rec.ops},ops:pusteOps()}); if(!zatwierdz(r2)) return; }
      if(!rec.inflight) return;
      const id=rec.inflight.id, dok0=nalozOps(rec.baza,rec.inflight.ops,sek); dok0.m=znacz(rec.baza.m,rec.dev,id);
      const dok=docNa(dok0);
      if(JSON.stringify(dok).length>MAX_DOK){ ustawBlad("za-duze"); return; }
      powiadom("stan");
      const r=await wywolaj(zapisz,dok); if(!zywy()) return;
      swiezy();
      if(!rec.inflight||rec.inflight.id!==id) continue;   // ta paczka została już rozliczona (np. przez inną kartę): nie ponawiamy
      if(r.status===200&&r.data&&jestInt(r.data.ver)){ konto=true; proby=0;
        if(zatwierdz(Object.assign({},rec,{baza:r.data.ver>=rec.baza.ver?Object.assign({},dok0,{ver:r.data.ver}):rec.baza,inflight:null,zsynch:true}))){ ustawBlad(null); powiadom("stan"); } else return; continue; }
      if(r.status===409){ konto=true;
        if(nowszySchemat(r.data&&r.data.kolekcja)){ readonly=true; ustawBlad("schemat"); return; }
        const zz=r.data&&doDokumentu(r.data.kolekcja); if(!zz||!zz.ok){ ustawBlad("zdalny"); return; }
        const z=zz.doc; let r2;
        if(z.ver<rec.baza.ver&&++podejrzany<2) continue;   // spóźniony 409 albo cofnięty serwer: ponów (drugi taki odczyt = cofnięty)
        if(z.ver>=rec.baza.ver) podejrzany=0;
        if(z.ver<rec.baza.ver) r2=Object.assign({},rec,{baza:z,inflight:null,zsynch:true,ops:roznicaMax(z,scalMax(widokDoc(R.pobierz()),z))});
        else r2=Object.assign({},rec,{baza:z,inflight:z.m[rec.dev]===id?null:rec.inflight});   // znacznik = serwer już przyjął tę paczkę (zginęła odpowiedź): nie liczymy drugi raz
        if(!zatwierdz(r2)) return; powiadom("dane"); continue; }
      if(r.status===404||r.status===405||r.status===501){ lokalny=true; ustawBlad(null); powiadom("stan"); return; }
      if(r.status===0||r.status>=500||r.status===429){ ustawBlad(r.status===0?"offline":"serwer"); odlozPonowienie(g); return; }
      if(r.status===401||r.status===403){ konto=false; ustawBlad("kod"); return; }
      ustawBlad(r.status===413?"za-duze":"odrzucone"); return;
    }
    odlozPonowienie(g);
  }
  function wyslij(){ anulujTimery(); const g=gen; lot=lot.then(()=>cykl(g)).catch(()=>{ if(g===gen) ustawBlad("serwer"); }).then(()=>stan()); return lot; }

  async function api(metoda,sciezka,body){
    if(!inited) await new Promise(r=>czekajacy.push(r));
    if(swiezy()) powiadom("dane");
    const S0=R.pobierz(), mut=R.mutuje(metoda,sciezka), przed=mut?JSON.stringify(naDokument(S0,0)):null;
    let kod,data;
    try{ [kod,data]=R.obsluz(metoda,sciezka,body); }
    catch(e){ if(e instanceof Blad){ kod=e.kod; data=e.obj; } else { kod=500; data={error:"błąd serwera"}; } }
    if(kod===200&&przed!==null){ const po=naDokument(R.pobierz(),0);
      if(JSON.stringify(po)!==przed){
        const r2=Object.assign({},rec,{ops:dodajOps(rec.ops,roznica(JSON.parse(przed),po))});
        if(!zapiszRec(r2)){ R.ustaw(S0); return {ok:false,status:507,data:{error:"Nie udało się zapisać w przeglądarce (brak miejsca). Zmiana nie została zapisana.",kod:"zapis-lokalny"}}; }
        rec=r2; odswiezWidok(); zaplanuj(); powiadom("stan"); } }
    return {ok:kod===200,status:kod,data:kopiaJson(data)};
  }
  function init(o){
    o=o||{}; gen++; const g=gen; anulujTimery();
    if(o.storage) storage=o.storage;
    if(o.klucz) klucz=o.klucz;
    if(o.k!==undefined) K=indeksKart(o.k); else if(!K.by_k.size) K=indeksKart(undefined);
    R=rdzen(K,sek);
    pobierz=typeof o.pobierz==="function"?o.pobierz:null; zapisz=typeof o.zapisz==="function"?o.zapisz:null;
    polaczony=false; lokalny=false; readonly=false; konto=null; blad_=null; proby=0; podejrzany=0; lot=Promise.resolve();
    const w=wczytajKlucz(klucz); rec=w.rec; recRaw=w.raw;
    if(w.legacy||w.nap) zapiszRec(rec);
    R.ustaw(widokRec(rec,sek)); inited=true;
    while(czekajacy.length) czekajacy.shift()();
    if(pobierz&&zapisz) lot=lot.then(()=>cykl(g)).catch(()=>{ if(g===gen) ustawBlad("serwer"); });
    powiadom("dane"); return Promise.resolve(stan()); }
  function naZmiane(f){ if(typeof f==="function") sluchacze.add(f); return ()=>sluchacze.delete(f); }
  function wyslijTeraz(){ if(!inited) return Promise.resolve(stan()); return wyslij(); }

  // dołączenie kolekcji z innego klucza (np. wpisanej bez kodu): większa liczba sztuk, nic nie jest usuwane; tylko gdy konto odpowiedziało (konto===true)
  function przejmij(zrodlo){
    if(!inited||konto!==true||typeof zrodlo!=="string"||!zrodlo||zrodlo===klucz) return 0;
    swiezy(); const w=wczytajKlucz(zrodlo); if(w.pusty) return 0;
    const src=widokRec(w.rec,sek).kol, prev=Object.prototype.hasOwnProperty.call(rec.przejete,zrodlo)?rec.przejete[zrodlo]:null;
    const S0=R.pobierz(), st=klon(S0); let dodane=0;
    for(const [k,n] of src){ const cur=st.kol.get(k)||0; const d=prev===null?Math.max(0,n-cur):Math.max(0,n-(prev[k]||0)); if(d>0){ const nn=Math.min(999,cur+d); dodane+=nn-cur; st.kol.set(k,nn); } }
    const np={}; if(prev) for(const k of Object.keys(prev)) wlasc(np,k,prev[k]); for(const [k,n] of src) if(n>(np[k]||0)) wlasc(np,k,n);
    const prz=Object.assign({},rec.przejete); wlasc(prz,zrodlo,np);
    const ops=dodajOps(rec.ops,roznica(naDokument(S0,0),naDokument(porzadek(st),0)));
    if(!zatwierdz(Object.assign({},rec,{ops,przejete:prz}))) return 0;
    if(dodane>0){ zaplanuj(); powiadom("dane"); } return dodane; }

  // zdarzenia strony (opcjonalne)
  try{
    if(opcje.zdarzenia!==false&&typeof document!=="undefined"&&document&&document.addEventListener) document.addEventListener("visibilitychange",()=>{ if(document.hidden) wyslijTeraz(); else if(polaczony&&pobierz&&!lokalny&&!liczOps(rec.ops)&&!rec.inflight){ polaczony=false; wyslijTeraz(); } });
    if(okno&&okno.addEventListener){
      okno.addEventListener("storage",e=>{ if(!inited) return; if(e&&e.key&&e.key!==klucz&&e.key!==klucz+":sync") return; if(swiezy()) powiadom("dane"); });
      if(opcje.zdarzenia!==false){ okno.addEventListener("pagehide",()=>{ wyslijTeraz(); }); okno.addEventListener("online",()=>{ proby=0; wyslijTeraz(); }); } }
  }catch(e){}
  return {api,init,stan,naZmiane,wyslijTeraz,przejmij,nowy};
}

const glowna=nowy();
GL.KONTA_LOK=glowna;
if(typeof module!=="undefined"&&module&&module.exports) module.exports=glowna;
})();
