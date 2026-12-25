/* gym-konta */
(function(){
"use strict";
/* @if kolekcja_lokalna */
if(!window.KONTA_LOK||location.protocol==="file:") return;   // strona publiczna: kolekcja w przeglądarce (19a), bez kont
/* @else */
if((typeof PAGES!=="undefined"&&PAGES)||location.protocol==="file:") return;   // GitHub Pages / plik lokalny: bez kont, bez żądań
/* @endif */
const KT=window.KT={on:false,reg:false,user:null,col:{},set:{energia_bez_limitu:true},decks:{},view:null,_sig:""};
const $$=(s,r)=>(r||document).querySelector(s), esc2=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
async function api(m,path,body){
  try{ const r=await fetch("api/konta/"+path,{method:m,credentials:"same-origin",cache:"no-store",headers:body!==undefined?{"Content-Type":"application/json"}:{},body:body!==undefined?JSON.stringify(body):undefined});
    let d=null; try{ d=await r.json(); }catch(e){} return {ok:r.ok,status:r.status,data:d||{}}; }catch(e){ return {ok:false,status:0,data:{error:"Brak połączenia z serwerem."}}; }
}
KT.api=api;
const HE={skad_zabrac:"Nie masz wolnej kopii tej karty — leży w albumie lub talii.",brak_kart:"Nie masz tylu kart.",za_malo_w_zrodle:"W tym miejscu nie ma już tylu kopii.",wymagane_potwierdzenie:"Wymagane potwierdzenie.",talia_nie_z_moich_kart:"Ta talia nie jest z Moich kart.",wymaga_logowania:"Zaloguj się ponownie.",zly_pin:"Zła nazwa lub PIN.",nieznana_karta:"Nie znam tej karty."};
function humErr(d,fb){ d=d||{}; const e=d.error; if(!e) return fb; if(e==="skad_zabrac"&&Array.isArray(d.zrodla)&&d.zrodla.length){ const w=d.zrodla.slice(0,3).map(z=>(z.typ==="album"?"album":"talia")+" „"+(z.nazwa||"")+"”").join(", "); return "Ta karta leży w: "+w+". Wyjmij ją stamtąd (ⓘ Gdzie są), potem zmniejsz."; } if(HE[e]) return HE[e]; return /^[a-z0-9_]+$/.test(e)?fb:e; }
const redraw=()=>{ try{ KT._sig=""; renderDeck(); }catch(e){ console.warn(e); } };
// ---- dostępność kart ----
KT.ownOf=id=>!!(KT.user&&KT.decks[id]&&KT.decks[id].own);
KT.unl=k=>KT.set.energia_bez_limitu&&BYKEY[k]&&BYKEY[k].basicE;
function paintBtn(){ const b=$$("#kntBtn"); if(!b) return; b.innerHTML=KT.user?(KT.ic?KT.ic("user","s")+" ":"")+esc2(KT.user):"Konto"; document.body.classList.toggle("knt-in",!!KT.user); b.title=KT.user?"Konto: "+KT.user:"Zaloguj się albo załóż konto"; b.classList.toggle("primary",!KT.user&&false); const b2=$$("#kntBtn2"); if(b2){ b2.title=b.title; b2.setAttribute("aria-label",KT.user?"Konto: "+KT.user:"Zaloguj się albo załóż konto"); } }
// ---- okno ----
function ov(){ let o=$$("#kntOv"); if(o) return o; o=document.createElement("div"); o.id="kntOv"; o.className="knt-ov"; o.hidden=true; o.setAttribute("role","dialog"); o.setAttribute("aria-modal","true"); o.setAttribute("aria-labelledby","kntT");
  o.innerHTML='<div class="knt-box"><button class="knt-x" type="button" aria-label="Zamknij" id="kntX">✕</button><div id="kntBody"></div></div>'; document.body.appendChild(o);
  o.addEventListener("click",e=>{ if(e.target===o) close(); }); $$("#kntX").onclick=close; document.addEventListener("keydown",e=>{ if(e.key==="Escape"&&!o.hidden) close(); }); return o; }
let lastF=null;
function open(view,arg){ if(view==="kol"){ close(); return openKol(arg); } if(view==="menu"||view==="ustaw"){ close(); return openSet(arg); } const o=ov(); if(o.hidden) lastF=document.activeElement; o.hidden=false; KT.view=view; document.body.classList.add("modal-open"); VIEWS[view](arg||{}); const f=$$("#kntBody input:not([type=checkbox]),#kntBody button.pri"); if(f&&innerWidth>760) f.focus(); }
function close(){ const o=$$("#kntOv"); if(!o||o.hidden) return; o.hidden=true; KT.view=null; document.body.classList.remove("modal-open"); if(lastF&&lastF.focus) try{lastF.focus()}catch(e){} }
const body=h=>{ $$("#kntBody").innerHTML=h; };
const err=m=>{ const e=$$("#kntErr"); if(e) e.textContent=m||""; };
// ---- widoki ----
let qPend=0, qChain=Promise.resolve();
const VIEWS={
 login(a){ const reg=a.reg&&KT.reg; body(`<h2 id="kntT">${reg?"Załóż konto":"Zaloguj się"}</h2>
  <div class="knt-tabs" role="tablist"><button class="knt-b ${reg?"":"on"}" type="button" data-t="0" role="tab">Mam konto</button>${KT.reg?`<button class="knt-b ${reg?"on":""}" type="button" data-t="1" role="tab">Nowe konto</button>`:""}</div>
  <form id="kntF" autocomplete="on"><label for="kntN">Nazwa</label><input id="kntN" type="text" name="username" autocomplete="username" maxlength="24" autocapitalize="off" spellcheck="false" required>
  <label for="kntP">PIN (4–6 cyfr)</label><input id="kntP" type="password" name="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="${reg?"new-password":"current-password"}" required>
  ${reg?`<label for="kntK">Kod zaproszenia (od administratora)</label><input id="kntK" type="password" autocomplete="off" maxlength="80" required>`:""}
  <div class="knt-err" id="kntErr" role="alert"></div><div class="knt-row"><button class="knt-b pri grow" type="submit">${reg?"Załóż konto":"Zaloguj"}</button></div></form>
  <p class="knt-hint">Konto działa tylko na tym serwerze (sieć domowa/Tailscale). Twoje talie lokalne zostają w przeglądarce jako kopia zapasowa.</p>`);
  $$("#kntBody").querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>VIEWS.login({reg:b.dataset.t==="1"}));
  $$("#kntF").onsubmit=async e=>{ e.preventDefault(); const bt=$$("#kntF button[type=submit]"); bt.disabled=true; err("");
    const r=reg?await api("POST","rejestracja",{nazwa:$$("#kntN").value,pin:$$("#kntP").value,kod:$$("#kntK").value}):await api("POST","logowanie",{nazwa:$$("#kntN").value,pin:$$("#kntP").value});
    bt.disabled=false; if(!r.ok){ err(humErr(r.data,"Błąd (")+r.status+")"); $$("#kntP").value=""; return; }
    await afterLogin(r.data.nazwa); }; },
 imp(){ const ids=Object.keys(DECKS).filter(i=>!KT.decks[i]); body(`<h2 id="kntT">Przenieść lokalne talie na konto?</h2><p style="font-size:14px">Talii w tej przeglądarce, których nie ma na koncie: <b>${ids.length}</b>. Kopie lokalne zostają jako kopia zapasowa.</p>
  ${ids.slice(0,12).map(i=>`<div class="knt-hint">• ${esc2(DECKS[i].name)}</div>`).join("")}${ids.length>12?`<div class="knt-hint">… i ${ids.length-12} więcej</div>`:""}<div class="knt-err" id="kntErr" role="alert"></div>
  <div class="knt-row"><button class="knt-b pri grow" type="button" data-y ${ids.length?"":"disabled"}>Przenieś</button><button class="knt-b grow" type="button" data-n>Nie teraz</button></div>`);
  $$("[data-n]").onclick=()=>{ markImp(); close(); if(KT._postImp){ const f=KT._postImp; KT._postImp=null; f(); } }; const y=$$("[data-y]"); y.onclick=async()=>{ y.disabled=true; const t={}; for(const i of ids) t[i]={name:DECKS[i].name,cards:DECKS[i].cards};
    const r=await api("POST","import",{talie:t}); if(!r.ok){ y.disabled=false; return err(r.data.error); } markImp(); await loadAll(); redraw(); const o=r.data; toast(`Przeniesiono ${o.zaimportowane.length} talii${o.odrzucone.length?`, odrzucono ${o.odrzucone.length}`:""}.`); close(); if(KT._postImp){ const f=KT._postImp; KT._postImp=null; f(); } }; },
 eksport(){ body(`<h2 id="kntT">Eksport kolekcji</h2><textarea id="kntTa" readonly aria-label="Lista kart"></textarea><div class="knt-row"><button class="knt-b pri grow" type="button" data-c>Kopiuj</button><button class="knt-b" type="button" data-b>Wróć</button></div>`);
  const L=Object.entries(KT.col).map(([k,n])=>{ const c=BYKEY[k]; if(!c) return null; const p=PRINTS[bestPrint(c)]; return `${n} ${c.n}${p?" "+((SETS[p.s]&&SETS[p.s].c)||p.s)+" "+p.n:""}`; }).filter(Boolean).sort((a,b)=>a.replace(/^\d+ /,"").localeCompare(b.replace(/^\d+ /,"")));
  $$("#kntTa").value=L.join("\n"); $$("[data-b]").onclick=backKol; $$("[data-c]").onclick=async()=>{ try{ await navigator.clipboard.writeText($$("#kntTa").value); toast("Skopiowano."); }catch(e){ $$("#kntTa").select(); toast("Zaznaczono — skopiuj ręcznie."); } }; },
 import(a){ body(`<h2 id="kntT">Import do kolekcji</h2><p class="knt-hint" style="margin:0">Jedna karta w wierszu: <code>3 Pikachu ex</code> albo <code>3 Pikachu ex SVI 057</code> (liczba, nazwa, opcjonalnie dodatek i numer).</p>
  <textarea id="kntTa" aria-label="Lista kart do importu" placeholder="4 Boss's Orders&#10;2 Pikachu ex SVI 057"></textarea>${a.msg?`<div class="knt-warn" role="status">${esc2(a.msg)}</div>`:""}<div class="knt-err" id="kntErr" role="alert"></div>
  <div class="knt-row"><button class="knt-b pri grow" type="button" data-m="add">Dodaj do kolekcji</button><button class="knt-b grow" type="button" data-m="rep">Zastąp kolekcję</button><button class="knt-b" type="button" data-b>Wróć</button></div>`);
  $$("[data-b]").onclick=backKol; $$("#kntBody").querySelectorAll("[data-m]").forEach(b=>b.onclick=async()=>{ const R=parseList($$("#kntTa").value); if(!Object.keys(R.col).length) return err("Nie rozpoznano żadnej karty.");
    const nowa=b.dataset.m==="rep"?{}:{...KT.col}; for(const [k,n] of Object.entries(R.col)) nowa[k]=Math.min(999,(nowa[k]||0)+n);
    const r=await api("PUT","kolekcja",{karty:nowa}); if(!r.ok) return err(r.data.error); await loadAll(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid();
    const msg=`Zaimportowano ${Object.keys(R.col).length} kart.`+(R.nie.length?` Nierozpoznane (${R.nie.length}): ${R.nie.slice(0,5).join("; ")}${R.nie.length>5?"…":""}.`:"")+(R.amb.length?` Kilka wersji tej nazwy — wybrano pierwszą: ${R.amb.slice(0,4).join(", ")}.`:"")+((r.data.ostrzezenia||[]).length?" "+r.data.ostrzezenia.join(" "):"");
    close(); openKol({warn:msg}); }); },
 braki(a){ body(`<h2 id="kntT">${esc2(a.tytul||"Brakuje kart")}</h2><p style="font-size:14px;margin:0 0 6px">${esc2(a.opis||"Część kart jest zajęta w innych taliach lub nie ma ich w kolekcji.")}</p><ul class="knt-list">${(a.braki||[]).map(b=>`<li class="knt-it"><span class="knt-nm"><b>${esc2(b.nazwa)}</b><small>potrzeba ${b.potrzeba}, masz ${b.masz}${Object.keys(b.zajete_w_innych||{}).length?", zajęte w: "+Object.entries(b.zajete_w_innych).map(([i,n])=>esc2((KT.decks[i]&&KT.decks[i].nazwa)||i)+" ×"+n).join(", "):""} → dostępne ${b.dostepne}</small></span><b style="color:var(--bad)">−${b.brakuje}</b></li>`).join("")}</ul>
  <div class="knt-row"><button class="knt-b pri grow" type="button" data-b>OK</button><button class="knt-b grow" type="button" data-kol>Moje karty</button></div>`); $$("[data-b]").onclick=close; $$("[data-kol]").onclick=()=>open("kol"); }
};
function parseList(txt){ const col={},nie=[],amb=[]; const bySet={};
  for(const line of String(txt).split(/\r?\n/)){ const t=line.trim(); if(!t||t.startsWith("#")||t.startsWith("//")) continue; const m=t.match(/^(\d{1,3})\s*x?\s+(.+)$/i); if(!m){ nie.push(t.slice(0,30)); continue; } const n=+m[1]; let rest=m[2].trim(), k=null;
    const m2=rest.match(/^(.*\S)\s+([A-Za-z0-9-]{2,8})\s+(\d{1,3}[A-Za-z]?)$/); if(m2){ const code=m2[2].toLowerCase(), num=m2[3].replace(/^0+(?=\d)/,""); for(const p of Object.values(PRINTS)){ const sc=(SETS[p.s]&&SETS[p.s].c||"").toLowerCase(); if((sc===code||p.s===code)&&String(p.n).replace(/^0+(?=\d)/,"")===num){ k=p.k; break; } } if(k) rest=null; }
    if(!k){ const nm=(rest||m2&&m2[0]||t).toLowerCase(); const cand=Object.values(BYKEY).filter(c=>c.n.toLowerCase()===nm||((typeof plName==="function"&&plName(c))||"").toLowerCase()===nm); if(!cand.length&&m2){ const nm2=m2[1].toLowerCase(); cand.push(...Object.values(BYKEY).filter(c=>c.n.toLowerCase()===nm2)); }
      if(cand.length){ k=cand[0].k; if(cand.length>1) amb.push(cand[0].n); } }
    if(k) col[k]=Math.min(999,(col[k]||0)+n); else nie.push(t.slice(0,40)); }
  return {col,nie,amb}; }
const markImp=()=>{ try{ localStorage.setItem("knt-imp-"+KT.user,"1"); }catch(e){} };
async function afterLogin(nazwa){ KT.user=nazwa; KT.albId=null; KT.albDom=false; paintBtn(); await loadAll(); await pullDecks(); syncCampFromRemote();
  let done=false; try{ done=localStorage.getItem("knt-imp-"+nazwa)==="1"; }catch(e){}
  const local=Object.keys(DECKS||{}).filter(i=>!KT.decks[i]);
  if(!done&&local.length){ open("imp"); KT._postImp=()=>maybeMigrAlbum(); }
  else { close(); toast("Zalogowano jako "+nazwa+"."); await maybeMigrAlbum(); }
  redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); }
async function pullDecks(){ let ch=false; for(const [id,d] of Object.entries(KT.decks)){ if(!DECKS[id]){ DECKS[id]={id,name:d.nazwa,cards:{...d.karty},updated:Date.now()}; ch=true; } }
  if(ch){ lsSave(); for(const id of Object.keys(KT.decks)) if(DECKS[id]&&!DECKS[id].ver) _persist(DECKS[id]); } }
// ---- lustro talii na konto (serwer waliduje; 409 = cofnij lokalną zmianę) ----
const timers={}, _persist=persist, _remove=removeDeck;
let dChain=Promise.resolve(); const dq=f=>{ const p=dChain.then(f); dChain=p.catch(()=>{}); return p; };   // zapisy talii na konto po kolei (own liczone w chwili wysyłki)
async function mirror(id){ const d=DECKS[id]; if(!KT.user||!d) return; const own=KT.ownOf(id)||!!(!KT.decks[id]&&KT.gone[id]&&KT.gone[id].own);
  const r=await api("PUT","talie/"+encodeURIComponent(id),{nazwa:d.name||"Talia",karty:d.cards,own});
  if(r.ok){ KT.decks[id]=r.data; delete KT.gone[id]; KT.ix=null; paintOwn(); const za=r.data.z_albumu||[]; if(za.length){ const cf=r.data.cofnij||[]; await loadAlbums(); try{ updateTiles(za.map(z=>z.k)); renderDeck(); }catch(e){}
      const z=za[0], n=za.reduce((s,x)=>s+x.n,0); ktToast({lead:"alb",icon:"album",html:n>1?`Wzięto ${n} kopie z albumu „${esc2(z.album_nazwa)}”.`:`Wzięto 1 <b>${esc2(z.nazwa)}</b> z albumu „${esc2(z.album_nazwa)}”.`,undo:cf.length?async()=>{ for(const body of cf){ const u=await api("POST","przenies",body); if(!u.ok){ toast(humErr(u.data,"Nie udało się cofnąć.")); break; } } await settle(za.map(x=>x.k)); }:null}); } return; }
  if(r.status===409&&r.data.error==="brak_kart"){ const prev=KT.decks[id]; if(prev) d.cards={...prev.karty}; else d.cards={}; lsSave(); _persist(d); redraw(); rerenderGrid(); const b=r.data.braki||[]; if(b.length===1&&BYKEY[b[0].k]){ const c=BYKEY[b[0].k]; blockToast(c,KT.avail(c.k)); } else { toast("Nie masz tylu kart — zmiana cofnięta."); open("braki",{braki:b}); } return; }
  if(r.status===401){ KT.user=null; paintBtn(); toast("Sesja wygasła — zaloguj się ponownie."); return; }
  console.warn("konta: lustro talii",r.status,r.data.error);
}
persist=function(d){ _persist.apply(this,arguments); if(KT.user&&d&&d.id){ clearTimeout(timers[d.id]); const fast=KT._fast; KT._fast=false; timers[d.id]=setTimeout(()=>dq(()=>mirror(d.id)),fast?120:600); } };
removeDeck=function(id){ const was=KT.user&&KT.decks[id]?{own:!!KT.decks[id].own,nazwa:KT.decks[id].nazwa}:null; const r=_remove.apply(this,arguments); if(KT.user){ clearTimeout(timers[id]); delete KT.decks[id]; if(was) KT.gone[id]=was; dq(()=>delRemote(id,was)); } return r; };
// ---- R3: ikony SVG, stan kopii, ⓘ „Gdzie są”, tryb talii, toasty, chipy ----
const SPR='<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">'+[
 ["info",'<circle cx="12" cy="12" r="9.2"/><path d="M12 11v5.6" stroke-width="2.1"/><circle cx="12" cy="7.7" r="1.25" fill="currentColor" stroke="none"/>'],
 ["help",'<circle cx="12" cy="12" r="9.2"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.7"/><circle cx="12" cy="17" r="1.1" fill="currentColor" stroke="none"/>'],
 ["heart",'<path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" fill="currentColor"/>'],
 ["heart-o",'<path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>'],
 ["album",'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9.5 3v18"/><path d="M5 8h2M5 12h2M5 16h2"/>'],
 ["deck",'<rect x="8" y="3" width="11" height="15" rx="2"/><path d="M5 7v11a3 3 0 0 0 3 3h8"/>'],
 ["free",'<circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.7 2.7L16.2 9.5"/>'],
 ["box",'<path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9"/>'],
 ["lock",'<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'],
 ["warn",'<path d="M12 4l9 16H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r=".9" fill="currentColor"/>'],
 ["plus",'<path d="M12 5v14M5 12h14" stroke-width="2.4"/>'],
 ["minus",'<path d="M5 12h14" stroke-width="2.4"/>'],
 ["x",'<path d="M6 6l12 12M18 6L6 18"/>'],
 ["back",'<path d="M15 5l-7 7 7 7"/>'],
 ["more",'<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>'],
 ["search",'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'],
 ["user",'<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>'],
 ["save",'<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>'],
 ["folder",'<path d="M3.5 6.5h6l2 2h9v10h-17z"/>'],
 ["move",'<path d="M4 12h13M13 7l5 5-5 5"/>'],
 ["undo",'<path d="M8 8H4V4"/><path d="M4.5 8A8 8 0 1 1 6 17"/>'],
 ["chev",'<path d="M6 9l6 6 6-6"/>'],
 ["chevr",'<path d="M9 6l6 6-6 6"/>']
].map(([n,d])=>`<symbol id="kt-i-${n}" viewBox="0 0 24 24">${d}</symbol>`).join("")+'</svg>';
const ic=(n,c)=>`<svg class="kt-ic${c?" "+c:""}" aria-hidden="true" focusable="false"><use href="#kt-i-${n}"/></svg>`;
KT.ic=ic;
const pl3=(n,a,b,c)=>n===1?a:(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?b:c;
const wolneW=n=>pl3(n,"wolna","wolne","wolnych");
KT.albums=[]; KT.albK={}; KT.albP={}; KT.albByK={}; KT.f={mam:false,wolne:false,alb:false,auto:false}; KT.ix=null;
const autoOn=()=>KT.set.auto_z_albumu!==false;
function indexAlbums(){ KT.albK={}; KT.albP={}; KT.albByK={}; for(const al of KT.albums){ for(const it of al.pozycje||[]){ if(!(it.n>0)) continue; KT.albK[it.k]=(KT.albK[it.k]||0)+it.n; KT.albP[it.print]=(KT.albP[it.print]||0)+it.n; (KT.albByK[it.k]=KT.albByK[it.k]||[]).push({id:al.id,nazwa:al.nazwa,print:it.print,n:it.n}); } } }
async function loadAlbums(){ const [a,u]=await Promise.all([api("GET","albumy"),api("GET","ustawienia")]); if(a.ok){ KT.albums=a.data.albumy||[]; indexAlbums(); } if(u.ok&&u.data) KT.set={...KT.set,...u.data}; KT.ix=null; }
KT.loadAlbums=loadAlbums;
KT.index=()=>{ if(KT.ix) return KT.ix; const ix={}; for(const d of Object.values(KT.decks)){ if(!d.own) continue; for(const [pid,q] of Object.entries(d.karty||{})){ const p=PRINTS[pid]; if(!p) continue; const m=(ix[p.k]=ix[p.k]||{}); m[d.id]=(m[d.id]||0)+q; } } return KT.ix=ix; };
KT.usedOthers=(k,ex)=>{ const m=KT.index()[k]; let n=0; if(m) for(const [id,q] of Object.entries(m)) if(id!==ex) n+=q; return n; };
KT.avail=k=>{ const mam=KT.col[k]||0, did=DECK&&DECK.id, own=!!(did&&KT.ownOf(did)), inne=KT.usedOthers(k,own?did:null), tu=own&&typeof deckQtyByKey==="function"?deckQtyByKey(k):0, alb=KT.albK[k]||0, unl=!!KT.unl(k);
  const wolne=unl?999:Math.max(0,mam-alb-inne-tu), brak=unl?0:Math.max(0,alb+inne+tu-mam);
  return {mam,inne,tu,alb,unl,wolne,brak,take:!unl&&wolne<1&&alb>0&&autoOn(),dlaDeck:own}; };
const cname=k=>(BYKEY[k]&&BYKEY[k].n)||k;
function dotsFor(a){ const mixed=[a.tu,a.unl?0:a.wolne,a.alb,a.inne].filter(x=>x>0).length>1; if(!mixed) return ""; const kinds=[["h",a.tu],["f",a.unl?0:a.wolne],["a",a.alb],["k",a.inne]], cap=a.wolne<1?3:4; let tot=kinds.reduce((s,x)=>s+x[1],0); const take={h:0,f:0,a:0,k:0};
  if(tot<=cap){ for(const [t,n] of kinds) take[t]=n; } else { let left=cap; for(const [t,n] of kinds) if(n>0&&left>0){ take[t]=1; left--; } for(const [t,n] of kinds){ while(left>0&&take[t]<n){ take[t]++; left--; } } }
  let h=""; for(const [t] of kinds) for(let i=0;i<take[t];i++) h+=`<i class="kt-dt ${t}"></i>`; return h; }
function statInfo(c,a){ const own=a.dlaDeck, N=c.n; let cls="", word="", lead="", dots="";
  const parts=[]; if(a.mam) parts.push(`${a.wolne>=999?"bez limitu":a.wolne+" "+wolneW(a.wolne)}`); if(a.alb) parts.push(`${a.alb} w albumie`); if(a.inne) parts.push(`${a.inne} ${a.inne===1?"w innej talii":"w innych taliach"}`); if(a.tu) parts.push(`${a.tu} w tej talii`);
  const sentence=a.mam?`Masz ${a.mam}: ${parts.join(", ")}.`:"Nie masz tej karty.";
  if(a.unl&&own){ return {cls:"g",word:"bez limitu",dots:"",lead:"",sentence:"Energia podstawowa — bez limitu."}; }
  if(!a.mam){ word="nie masz"; }
  else if(own){ if(a.brak>0&&a.tu>0){ cls="r"; lead=ic("warn","s"); word=`brakuje ${Math.min(a.brak,a.tu)}`; dots=dotsFor(a); } else { cls=a.wolne>0?"g":"w"; word=a.wolne>0||(!a.alb&&!a.inne)?`${a.wolne} ${wolneW(a.wolne)}`:a.alb?"w albumie":"zajęte"; dots=dotsFor(a); } }
  else { lead=ic("box","s"); word=`masz ${a.mam}`; }
  return {cls,word,dots,lead,sentence:sentence}; }
function statHtml(c,a){ const s=statInfo(c,a); return `<button class="kt-stat ${s.cls}" type="button" data-kd="${c.k}" aria-haspopup="dialog" aria-expanded="false" aria-label="Gdzie są kopie: ${esc2(c.n)}. ${esc2(s.sentence)}">${s.dots?`<span class="kt-dots">${s.dots}</span>`:""}${s.lead}<span class="kt-w">${s.word}</span><span class="kt-ifo">${ic("info")}</span></button>`; }
async function loadAll(){
  const [k,t]=await Promise.all([api("GET","kolekcja"),api("GET","talie")]);
  if(k.ok){ KT.col=k.data.karty||{}; KT.set=k.data.ustawienia||KT.set; }
  if(t.ok){ KT.decks={}; for(const [id,d] of Object.entries(t.data.talie||{})) KT.decks[id]=d; }
  await loadAlbums();
}
KT.loadAll=loadAll;
// ---- toast z akcjami (u dołu, nie zasłania zakładek) ----
let tT=null, tEl=null;
function ktToast(o){ if(!tEl){ tEl=document.createElement("div"); tEl.className="kt-toast"; tEl.id="ktToast"; tEl.hidden=true; tEl.setAttribute("role","status"); tEl.setAttribute("aria-live","polite"); document.body.appendChild(tEl);
    const hold=()=>clearTimeout(tT); tEl.addEventListener("pointerenter",hold); tEl.addEventListener("focusin",hold); tEl.addEventListener("pointerdown",hold);
    tEl.addEventListener("click",e=>{ const b=e.target.closest("[data-ta]"); if(!b) return; const f=tEl._acts[+b.dataset.ta]; ktToastHide(); if(f) f(); const i=e.target.closest("[data-tinfo]"); }); }
  tEl._acts=[]; const acts=(o.acts||[]).map(a=>{ tEl._acts.push(a.f); return `<button class="kt-btn sm ${a.cls||""}${a.u?" kt-u":""}" type="button" data-ta="${tEl._acts.length-1}">${a.i?ic(a.i,"s"):""}${a.l}</button>`; });
  if(o.undo){ tEl._acts.push(o.undo); }
  const ub=o.undo?`<button class="kt-btn sm kt-u" type="button" data-ta="${tEl._acts.length-1}">${ic("undo","s")}Cofnij</button>`:"";
  tEl.innerHTML=`<div class="kt-top"><span class="kt-lead ${o.lead||""}">${ic(o.icon||"info","s")}</span><div class="kt-tx">${o.html}</div>${o.info?`<button class="kt-ifob" type="button" data-ta="${(tEl._acts.push(()=>gdzieOpen(o.info,null)),tEl._acts.length-1)}" aria-haspopup="dialog" aria-label="Gdzie są kopie: ${esc2(cname(o.info))}">${ic("info")}</button>`:""}${ub}</div>${acts.length?`<div class="kt-acts">${acts.join("")}</div>`:""}`;
  tEl.hidden=false; clearTimeout(tT); tT=setTimeout(ktToastHide,o.ms||8000); }
function ktToastHide(){ if(tEl) tEl.hidden=true; clearTimeout(tT); }
KT.toast=ktToast;
// ---- warstwy: arkusz / popover / dialog (pułapka fokusu, Esc) ----
let layer=null, lastOpener=null;
const FOC='a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
function layerClose(ret=true){ if(!layer) return; const l=layer; layer=null; l.root.remove(); window.removeEventListener("keydown",l.kd,true); if(l.opener) l.opener.setAttribute&&l.opener.setAttribute("aria-expanded","false"); document.body.classList.toggle("modal-open",!!document.querySelector(".modal:not([hidden]),.knt-ov:not([hidden]),.kt-scr"));
  if(ret&&l.opener){ let t=l.opener; if(!t.isConnected&&l.k) t=document.querySelector(`[data-kd="${l.k}"]`); if(t&&t.focus) try{t.focus()}catch(e){} } if(l.onclose) l.onclose(); }
function layerOpen({html,opener,k,pop,label,alert,onclose}){ layerClose(false); hidePrev();
  const root=document.createElement("div"); const el=document.createElement("div");
  root.innerHTML=`<div class="kt-layer${pop?" pop":""}" data-ktclose></div>`; el.className=pop?"kt-sheet pop":"kt-sheet"; el.setAttribute("role",alert?"alertdialog":"dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-labelledby","ktGt"); el.tabIndex=-1;
  el.innerHTML=html; root.appendChild(el); document.body.appendChild(root); if(!pop) document.body.classList.add("modal-open");
  if(opener&&opener.setAttribute) opener.setAttribute("aria-expanded","true");
  const kd=e=>{ if(!layer) return; if(e.key==="Escape"){ e.stopImmediatePropagation(); e.stopPropagation(); e.preventDefault(); layerClose(); return; } if(e.key==="Tab"){ const f=[...layer.el.querySelectorAll(FOC)].filter(x=>x.offsetParent!==null); if(!f.length){ e.preventDefault(); return; } const a=f[0], z=f[f.length-1]; if(e.shiftKey&&(document.activeElement===a||document.activeElement===layer.el)){ e.preventDefault(); z.focus(); } else if(!e.shiftKey&&document.activeElement===z){ e.preventDefault(); a.focus(); } } };
  layer={root,el,opener,k,kd,pop,onclose}; window.addEventListener("keydown",kd,true);
  root.querySelector("[data-ktclose]").addEventListener("click",()=>layerClose());
  el.addEventListener("click",e=>{ if(e.target.closest("[data-kx]")) layerClose(); });
  if(pop&&opener&&opener.getBoundingClientRect){ const r=opener.getBoundingClientRect(), w=Math.min(380,innerWidth-16); let x=Math.min(Math.max(8,r.left+r.width/2-w/2),innerWidth-w-8); el.style.left=x+"px"; const h=el.offsetHeight; let y=r.bottom+6; if(y+h>innerHeight-8) y=Math.max(8,r.top-h-6); el.style.top=y+"px"; }
  const hd=el.querySelector("#ktGt"); if(hd){ hd.tabIndex=-1; hd.focus(); } else el.focus();
  return el; }
const isPC=()=>matchMedia("(min-width:761px) and (hover:hover)").matches;
// ---- podgląd po najechaniu (PC) ----
let pvEl=null, pvT=null, pvHide=null;
function hidePrev(){ clearTimeout(pvT); clearTimeout(pvHide); if(pvEl){ pvEl.hidden=true; } document.querySelectorAll("[data-kd][aria-describedby=ktPrev]").forEach(b=>b.removeAttribute("aria-describedby")); }
function showPrev(b){ const k=b.dataset.kd, c=BYKEY[k]; if(!c) return; const a=KT.avail(k), s=statInfo(c,a); if(!pvEl){ pvEl=document.createElement("div"); pvEl.className="kt-prev"; pvEl.id="ktPrev"; pvEl.setAttribute("role","tooltip"); pvEl.hidden=true; document.body.appendChild(pvEl); pvEl.addEventListener("pointerenter",()=>clearTimeout(pvHide)); pvEl.addEventListener("pointerleave",()=>{ pvHide=setTimeout(hidePrev,150); }); }
  pvEl.innerHTML=`<b>${esc2(c.n)}</b><br>${esc2(s.sentence)}<small>Kliknij, by zobaczyć szczegóły i akcje.</small>`; pvEl.hidden=false; const r=b.getBoundingClientRect(); pvEl.style.left=Math.min(Math.max(8,r.left),innerWidth-pvEl.offsetWidth-8)+"px"; let y=r.bottom+4; if(y+pvEl.offsetHeight>innerHeight-8) y=r.top-pvEl.offsetHeight-4; pvEl.style.top=y+"px"; b.setAttribute("aria-describedby","ktPrev"); }
document.addEventListener("pointerover",e=>{ if(e.pointerType!=="mouse"||!isPC()) return; const b=e.target.closest&&e.target.closest(".kt-stat[data-kd],.kt-ifo2[data-kd]"); if(!b||layer) return; clearTimeout(pvHide); clearTimeout(pvT); pvT=setTimeout(()=>showPrev(b),300); });
document.addEventListener("pointerout",e=>{ if(e.pointerType!=="mouse") return; const b=e.target.closest&&e.target.closest(".kt-stat[data-kd],.kt-ifo2[data-kd]"); if(!b) return; clearTimeout(pvT); pvHide=setTimeout(hidePrev,150); });
// ---- potwierdzenie ----
function ktConfirm({title,html,ok,okIcon}){ return new Promise(res=>{ let done=false; const fin=v=>{ if(done) return; done=true; res(v); };
  layerOpen({alert:true,html:`<div class="kt-sh"><div class="kt-tx"><h2 class="kt-h2${/\?\s*$/.test(String(title).replace(/<[^>]*>/g,""))?" q":""}" id="ktGt">${title}</h2></div><button class="kt-x" type="button" data-kx aria-label="Anuluj">${ic("x")}</button></div><p style="margin:var(--sp2) 0 var(--sp4)">${html}</p><div class="kt-row2"><button class="kt-btn" type="button" data-kx>Anuluj</button><button class="kt-btn pri" type="button" data-ok>${okIcon?ic(okIcon,"s"):""}${ok}</button></div>`,onclose:()=>fin(false)});
  layer.el.querySelector("[data-ok]").onclick=()=>{ fin(true); layerClose(); }; }); }
// ---- operacje na kopiach ----
function syncDecks(){ for(const [id,d] of Object.entries(KT.decks)){ const L=DECKS[id]; if(!L) continue; const a=JSON.stringify(L.cards||{}), b=JSON.stringify(d.karty||{}); if(a!==b){ L.cards={...d.karty}; L.updated=Date.now(); try{ lsSave(); }catch(e){} try{ _persist(L); }catch(e){} } } }
async function settle(ks){ await loadAll(); syncDecks(); KT.ix=null; try{ renderDeck(); if(ks&&ks.length&&typeof updateTiles==="function") updateTiles(ks); else if(typeof rerenderGrid==="function") rerenderGrid(); }catch(e){ console.warn(e); } }
async function flushDeck(){ if(DECK&&KT.ownOf(DECK.id)){ clearTimeout(timers[DECK.id]); await dq(()=>mirror(DECK.id)); } }
function undoToast(r,k,html,lead,icon){ const body=r.data&&r.data.cofnij; ktToast({lead:lead||"alb",icon:icon||"album",html,undo:body?async()=>{ const u=await api("POST","przenies",body); if(!u.ok) toast(humErr(u.data,"Nie udało się cofnąć.")); await settle([k]); }:null}); }
async function moveFromAlbum(k,entry){ const e=entry||(KT.albByK[k]||[])[0]; if(!e||!DECK||!KT.ownOf(DECK.id)) return; await flushDeck();
  const r=await api("POST","przenies",{print:e.print,n:1,z:{typ:"album",id:e.id},do:{typ:"talia",id:DECK.id}});
  if(!r.ok){ toast(humErr(r.data,"Nie udało się przenieść.")); await settle([k]); return; }
  const id=DECK.id; await settle([k]); undoToast(r,k,`Wzięto 1 <b>${esc2(cname(k))}</b> z albumu „${esc2(e.nazwa)}”.`); return r; }
async function takeFromDeck(k,t){ if(!DECK||!KT.ownOf(DECK.id)) return; await flushDeck(); const body={print:t.print,n:1,z:{typ:"talia",id:t.id},do:{typ:"talia",id:DECK.id}};
  let r=await api("POST","przenies",body);
  if(r.status===409&&r.data.error==="wymagane_potwierdzenie"){ const z=r.data.z_talia||{}; const ok=await ktConfirm({title:`Wziąć 1 ${esc2(cname(k))}?`,html:`Z talii <b>„${esc2(z.nazwa||t.nazwa)}”</b> do <b>„${esc2(DECK.name)}”</b>. „${esc2(z.nazwa||t.nazwa)}” będzie miała <b>${z.n_po}/60</b> kart${z.n_po<60?` i dostanie znak ${ic("warn","s")} niepełna`:""}.`,ok:"Weź",okIcon:"move"}); if(!ok) return; r=await api("POST","przenies",{...body,potwierdzone:true}); }
  if(!r.ok){ toast(humErr(r.data,"Nie udało się przenieść.")); await settle([k]); return; }
  await settle([k]); undoToast(r,k,`Wzięto 1 <b>${esc2(cname(k))}</b> z „${esc2(t.nazwa)}”.`,"","deck"); return r; }
async function addOwn(k){ const mam=KT.col[k]||0; const r=await api("POST","kolekcja/ustaw",{k,n:mam+1}); if(!r.ok){ toast(humErr(r.data,"Nie udało się dodać.")); return; } await settle([k]);
  ktToast({lead:"own",icon:"box",html:`Dodano do Moich kart: <b>${esc2(cname(k))}</b> (masz ${mam+1}).`,undo:async()=>{ await api("POST","kolekcja/ustaw",{k,n:mam}); await settle([k]); }}); }
async function pullOut(k,e){ const r=await api("POST","przenies",{print:e.print,n:1,z:{typ:"album",id:e.id},do:{typ:"wolne"}}); if(!r.ok){ toast(humErr(r.data,"Nie udało się wyjąć.")); return; } await settle([k]); undoToast(r,k,`Wyjęto 1 <b>${esc2(cname(k))}</b> z albumu „${esc2(e.nazwa)}”. Jest wolna.`,"own","free"); }
// ---- ⓘ Gdzie są ----
function gHtml(g,k){ const c=BYKEY[k]||{n:g.nazwa||k}, edit=!!(DECK&&KT.ownOf(DECK.id)); const tu=(g.talie||[]).filter(t=>t.tu).reduce((s,t)=>s+t.n,0), inne=Math.max(0,(g.w_taliach||0)-tu), wolne=g.bez_limitu?null:g.wolne;
  const bp=BYKEY[k]?PRINTS[bestPrint(BYKEY[k])]:null, sub=[c.hp?c.hp+" HP":"",bp?((SETS[bp.s]&&SETS[bp.s].c)||"")+" "+bp.n:""].filter(Boolean).join(" · ");
  let h=`<div class="kt-grab"></div><div class="kt-sh"><div class="kt-tx"><h2 class="kt-h2" id="ktGt">Gdzie są: ${esc2(c.n)}</h2><p>${esc2(sub)}</p></div><button class="kt-x" type="button" data-kx aria-label="Zamknij">${ic("x")}</button></div>`;
  if(g.bez_limitu) return h+`<div class="kt-wh"><span class="kt-k">${ic("free","")}</span><div class="kt-tx"><b>Bez limitu</b><small>Energia podstawowa — nie zajmuje Moich kart.</small></div></div>`;
  if(!g.mam) return h+`<div class="kt-wh"><span class="kt-k">${ic("box")}</span><div class="kt-tx"><b>Nie masz tej karty</b><small>Dodaj ją do Moich kart, żeby jej używać.</small></div><button class="kt-btn own sm" type="button" data-ga="own">${ic("plus","s")}Mam nową</button></div>`;
  h+=`<div class="kt-sum" role="group" aria-label="Masz ${g.mam} ${pl3(g.mam,"kopię","kopie","kopii")}: ${wolne} ${wolneW(wolne)}, ${g.alb} w albumie, ${inne} w innych taliach, ${tu} w tej talii"><div class="f">${wolne}<small>wolne</small></div><div class="a">${g.alb}<small>w albumie</small></div><div class="k">${inne}<small>inne talie</small></div><div class="h">${tu}<small>ta talia</small></div></div>`;
  (g.albumy||[]).forEach((a,i)=>{ h+=`<div class="kt-wh"><span class="kt-k" style="color:var(--alb)">${ic("album")}</span><div class="kt-tx"><b>${a.n}</b> w albumie „${esc2(a.nazwa)}”<small>${edit?"bez potwierdzenia, można cofnąć":"leży w segregatorze"}</small></div>${edit?`<button class="kt-btn alb sm" type="button" data-ga="alb" data-i="${i}">Weź tutaj</button>`:`<button class="kt-btn alb sm" type="button" data-ga="out" data-i="${i}">Wyjmij</button>`}</div>`; });
  (g.talie||[]).forEach((t,i)=>{ const d=KT.decks[t.id], po=d?Math.max(0,(d.n||0)-1):null; if(t.tu) h+=`<div class="kt-wh"><span class="kt-k" style="color:var(--accent)">${ic("deck")}</span><div class="kt-tx"><b>${t.n}</b> w tej talii</div></div>`; else h+=`<div class="kt-wh"><span class="kt-k" style="color:var(--warn)">${ic("deck")}</span><div class="kt-tx"><b>${t.n}</b> w talii „${esc2(t.nazwa)}”${edit&&po!==null?`<small>talia będzie miała ${po}/60</small>`:""}</div>${edit?`<button class="kt-btn sm" type="button" data-ga="deck" data-i="${i}">Weź 1…</button>`:""}</div>`; });
  h+=`<div class="kt-wh"><span class="kt-k" style="color:var(--own)">${ic("free")}</span><div class="kt-tx"><b>${wolne}</b> ${wolneW(wolne)}</div><button class="kt-btn own sm" type="button" data-ga="own">${ic("plus","s")}Mam nową</button></div>`;
  if((g.dowolne||[]).length) h+=`<div class="kt-wh kt-info">Też w taliach „Dowolne”: ${g.dowolne.map(d=>esc2(d.nazwa)+" ×"+d.n).join(", ")} — nie zajmują kart.</div>`;
  h+=`<button class="kt-btn blk" type="button" data-ga="kol">${ic("box","s")}Otwórz w Moich kartach</button>`; return h; }
async function gdzieOpen(k,opener){ if(!KT.user||!BYKEY[k]) return; hidePrev(); const edit=DECK&&KT.ownOf(DECK.id); const r=await api("GET","gdzie?k="+encodeURIComponent(k)+(edit?"&talia="+encodeURIComponent(DECK.id):"")); if(!r.ok){ toast(humErr(r.data,"Nie udało się pobrać.")); return; }
  const g=r.data; ktToastHide(); const pc=isPC()&&opener&&opener.getBoundingClientRect&&opener.isConnected;
  const el=layerOpen({html:gHtml(g,k),opener,k,pop:pc}); el.dataset.k=k;
  el.addEventListener("click",async e=>{ const b=e.target.closest("[data-ga]"); if(!b) return; const a=b.dataset.ga, i=+b.dataset.i; layerClose(false);
    if(a==="alb") await moveFromAlbum(k,g.albumy[i]); else if(a==="deck") await takeFromDeck(k,g.talie.filter(t=>!t.tu)[+b.dataset.i]||g.talie[i]); else if(a==="own") await addOwn(k); else if(a==="out") await pullOut(k,g.albumy[i]); else if(a==="kol") open("kol",{q:cname(k)}); }); }
KT.gdzie=gdzieOpen;
function blockToast(c,a){ const k=c.k; if(a.mam===0) return ktToast({lead:"",icon:"lock",html:`Nie masz karty <b>${esc2(c.n)}</b>.`,acts:[{l:"Gdzie są",i:"info",f:()=>gdzieOpen(k,null)},{l:"Mam nową",i:"plus",f:()=>addOwn(k)}],ms:8000});
  const acts=[]; if(a.alb>0&&!autoOn()) acts.push({l:"Weź 1 z albumu",i:"album",cls:"alb",f:()=>moveFromAlbum(k)}); else acts.push({l:"Gdzie są",f:()=>gdzieOpen(k,null)}); acts.push({l:"Mam nową",i:"plus",f:()=>addOwn(k)});
  ktToast({icon:"lock",html:`<b>${esc2(c.n)}</b> — nie ma wolnych kopii.`,acts:(a.alb>0&&!autoOn())?[acts[0],{l:"Gdzie są",i:"info",f:()=>gdzieOpen(k,null)}]:acts}); }
// ---- legenda znaczków ----
function legendOpen(opener){ layerOpen({opener,html:`<div class="kt-grab"></div><div class="kt-sh"><div class="kt-tx"><h2 class="kt-h2" id="ktGt">Znaczki</h2><p>Każda posiadana kopia karty leży w jednym miejscu.</p></div><button class="kt-x" type="button" data-kx aria-label="Zamknij">${ic("x")}</button></div>
  <div class="kt-leg"><span class="kt-k"><i class="kt-dt f"></i></span><div class="kt-tx"><b>Wolna</b> — leży w pudełku, możesz jej użyć.</div></div>
  <div class="kt-leg"><span class="kt-k"><i class="kt-dt a"></i></span><div class="kt-tx"><b>W albumie</b> — w segregatorze; przenieś ją do talii.</div></div>
  <div class="kt-leg"><span class="kt-k"><i class="kt-dt k"></i></span><div class="kt-tx"><b>W innej talii</b> „z moich kart”.</div></div>
  <div class="kt-leg"><span class="kt-k"><i class="kt-dt h"></i></span><div class="kt-tx"><b>W tej talii</b>.</div></div>
  <div class="kt-leg"><span class="kt-k" style="color:var(--alb)">${ic("heart")}</span><div class="kt-tx"><b>Ulubiony wariant</b> — nic nie zajmuje.</div></div>
  <div class="kt-leg"><span class="kt-k" style="color:var(--muted)">${ic("lock")}</span><div class="kt-tx"><b>Kłódka</b> — teraz nie dodasz: brak wolnych kopii.</div></div>
  <div class="kt-leg"><span class="kt-k" style="color:var(--muted)">${ic("info")}</span><div class="kt-tx"><b>ⓘ</b> — gdzie są wszystkie kopie tej karty.</div></div>
  <div class="kt-leg"><span class="kt-k" style="color:var(--bad)">${ic("warn")}</span><div class="kt-tx"><b>Brakuje</b> — talia lub album niepełne.</div></div>`}); }
// ---- tryb talii: Dowolne | Z moich kart ----
function ownBlock(){ if(!KT.user||!DECK) return ""; const dk=KT.decks[DECK.id], on=KT.ownOf(DECK.id); const nb=on&&dk&&dk.niepelna?dk.braki||[]:[];
  const note=nb.length?`<div class="kt-note" role="status">${ic("warn")}<div><b>Talia niepełna — brakuje ${nb.reduce((s,b)=>s+b.brakuje,0)} ${pl3(nb.reduce((s,b)=>s+b.brakuje,0),"karty","kart","kart")}</b>${nb.slice(0,3).map(b=>esc2(b.nazwa)+" ×"+b.brakuje).join(" · ")}${nb.length>3?" …":""}</div></div>`:"";
  return `<div class="kt-own" id="kntOwn"><div class="kt-seg" role="radiogroup" aria-label="Tryb talii"><button type="button" role="radio" aria-checked="${!on}" data-mode="0" tabindex="${on?-1:0}">Dowolne</button><button type="button" role="radio" aria-checked="${on}" data-mode="1" tabindex="${on?0:-1}">${ic("box","s")}Z moich kart</button></div><p class="kt-segp">${on?"Dodasz tylko karty, które masz i które nie leżą w albumie ani w innej talii.":"Możesz dodać każdą kartę — talia nie zajmuje Moich kart."}</p>${note}</div>`; }
async function setMode(want){ if(!DECK) return; const id=DECK.id, dk=DECK, was=KT.ownOf(id); document.querySelectorAll("#kntOwn [data-mode]").forEach(b=>b.disabled=true); await flushDeck();
  const r=await dq(()=>api("PUT","talie/"+encodeURIComponent(id),{nazwa:dk.name||"Talia",karty:dk.cards,own:want}));
  if(r.ok){ KT.decks[id]=r.data; KT.ix=null; await loadAlbums(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid();
    if(!want&&was){ const n=(r.data.zwolnione||[]).reduce((s,z)=>s+z.n,0); ktToast({lead:"own",icon:"free",html:`„${esc2(dk.name)}” nie zajmuje już kart — ${n} ${pl3(n,"kopia wróciła","kopie wróciły","kopii wróciło")} do wolnych.`,undo:()=>setMode(true)}); }
    else if(want) ktToast({lead:"own",icon:"box",html:`„${esc2(dk.name)}” jest teraz „z moich kart”.`}); }
  else { paintOwn(); if(r.status===409&&r.data.braki) open("braki",{tytul:"Nie można włączyć „Z moich kart”",opis:"W tej talii jest więcej kart, niż masz wolnych w Moich kartach:",braki:r.data.braki}); else toast(humErr(r.data,"Nie udało się zmienić trybu.")); } }
function paintOwn(){ const old=$$("#kntOwn"); const h=ownBlock(); if(!KT.user||!DECK){ if(old) old.remove(); paintMode(); return; } const t=document.createElement("div"); t.innerHTML=h; const n=t.firstElementChild; if(!n) return;
  if(old) old.replaceWith(n); else { const a=$$("#deck .dsplit")||$$("#deck .dcount"); if(!a) return; a.insertAdjacentElement("afterend",n); }
  n.addEventListener("click",e=>{ const b=e.target.closest("[data-mode]"); if(!b||b.getAttribute("aria-checked")==="true") return; setMode(b.dataset.mode==="1"); });
  n.addEventListener("keydown",e=>{ if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight") return; const bs=[...n.querySelectorAll("[data-mode]")]; const o=bs.find(b=>b.getAttribute("aria-checked")!=="true"); if(o){ e.preventDefault(); o.click(); } });
  paintMode(); }
function paintMode(){ const on=!!(KT.user&&DECK&&KT.ownOf(DECK.id)); const i=$$("#kntDkIc"); if(i) i.hidden=!on; const s=$$("#dkfSub"); if(s&&on) s.dataset.ktOwn="1"; document.body.classList.toggle("knt-own-deck",on); }
// ---- chipy filtrów ----
const _matches=matches;
matches=function(c){ if(!_matches(c)) return false; if(!KT.user) return true; const f=KT.f; if(!(f.mam||f.wolne||f.alb)) return true; const a=KT.avail(c.k);
  if(f.mam&&!a.mam) return false; if(f.wolne&&!(a.unl||a.wolne>0||a.tu>0||(a.take&&a.alb>0))) return false; if(f.alb&&!(a.alb>0)) return false; return true; };
function chipsHtml(){ const own=!!(DECK&&KT.ownOf(DECK.id)), f=KT.f; const ch=(k,i,l,cls)=>`<button class="kt-chip ${cls||""}" type="button" data-kf="${k}" aria-pressed="${!!f[k]}">${ic(i,"s")}${l}</button>`;
  return ch("mam","box","Moje karty")+ch("wolne","free",own?"Wolne do tej talii":"Wolne")+ch("alb","album","W albumie","alb")+`<button class="kt-chip help" type="button" data-kf="help" aria-haspopup="dialog">${ic("help","s")}Znaczki</button>`; }
function paintChips(){ let b=$$("#kntChips"); if(!KT.user){ if(b) b.remove(); return; } const rb=$$(".rbar"); if(!rb) return; if(!b){ b=document.createElement("div"); b.id="kntChips"; b.className="kt-chips"; b.setAttribute("role","group"); b.setAttribute("aria-label","Filtry: Moje karty"); rb.insertAdjacentElement("afterend",b);
    b.addEventListener("click",e=>{ const x=e.target.closest("[data-kf]"); if(!x) return; const k=x.dataset.kf; if(k==="help"){ legendOpen(x); return; } KT.f[k]=!KT.f[k]; KT.f.auto=false; paintChips(); refresh(); }); }
  const h=chipsHtml(); if(b._h!==h){ b._h=h; const fo=document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.kf; b.innerHTML=h; if(fo){ const n=b.querySelector(`[data-kf="${fo}"]`); if(n) n.focus(); } } }
function autoChips(){ const key=KT.user&&DECK&&KT.ownOf(DECK.id)?DECK.id:""; if(key===KT._ownKey) return false; KT._ownKey=key; if(key){ if(!KT.f.wolne){ KT.f.wolne=true; KT.f.auto=true; return true; } } else if(KT.f.auto){ KT.f.wolne=false; KT.f.auto=false; return true; } return false; }
// ---- ikony przy nazwach talii, wiersze talii ----
function decorateRows(){ if(!KT.user) return; document.querySelectorAll("#deck .dline").forEach(row=>{ if(row.querySelector(".kt-ifo2")) return; const mini=row.querySelector("[data-open]"); const p=mini&&PRINTS[mini.dataset.open]; if(!p) return; const c=BYKEY[p.k]; if(!c) return; const a=KT.avail(c.k), own=a.dlaDeck;
    const qty=row.querySelector(".qty"); const def=own&&a.brak>0&&a.tu>0?`<span class="kt-defx" title="Brakuje ${Math.min(a.brak,a.tu)}">${ic("warn","s")}${Math.min(a.brak,a.tu)}</span>`:"";
    qty.insertAdjacentHTML("beforebegin",`${def}<button class="kt-ifo2" type="button" data-kd="${c.k}" aria-haspopup="dialog" aria-expanded="false" aria-label="Gdzie są kopie: ${esc2(c.n)}">${ic("info")}</button>`);
    if(own&&!a.unl&&a.wolne<1){ const inc=qty.querySelector("[data-inc]"); if(inc&&!inc.disabled){ inc.classList.add(a.take?"kt-take":"kt-lock"); inc.innerHTML=a.take?ic("plus")+`<span class="kt-mini">${ic("album","xs")}</span>`:ic("lock","s"); inc.setAttribute("aria-label",a.take?"Weź 1 z albumu: "+c.n:"Brak wolnych kopii: "+c.n+". Stuknij, by zobaczyć dlaczego."); } } }); }
function albTab(){ const t=document.querySelector("[data-albtab]"); if(!t) return; const fix=()=>{ if(t.querySelector(".kt-ic")) return; const tx=t.textContent.replace(/^[\u2665\u2661\s]+/,""); t.innerHTML=ic("album","s")+" "+esc2(tx); }; fix(); new MutationObserver(fix).observe(t,{childList:true,characterData:true,subtree:true}); }
function decorateDecks(){ if(!KT.user) return; document.querySelectorAll("#dkBox .dk").forEach(el=>{ const id=(el.querySelector("[data-dkopen]")||{dataset:{}}).dataset.dkopen; const dd=el.querySelector(".dkdel span"); if(dd&&!dd.dataset.kt&&KT.ownOf(id)){ const cn=ownDeckCopies(id); if(cn){ dd.dataset.kt="1"; dd.textContent="Usunąć tę talię? "+cn+" "+pl3(cn,"kopia wróci","kopie wrócą","kopii wróci")+" do wolnych."; } } const n=el.querySelector(".dkn"); if(!n||n.querySelector(".kt-modeic")) return; if(KT.ownOf(id)){ n.insertAdjacentHTML("afterbegin",`<span class="kt-modeic" title="Talia z moich kart">${ic("box","s")}<span class="kt-sr">Z moich kart: </span></span>`); } }); }
const _renderDecks=typeof renderDecks==="function"?renderDecks:null;
if(_renderDecks) renderDecks=function(){ const r=_renderDecks.apply(this,arguments); try{ decorateDecks(); }catch(e){ console.warn(e); } return r; };
const _renderDeck=renderDeck; let busy=false;
renderDeck=function(){ const r=_renderDeck.apply(this,arguments); try{ KT.ix=null; paintOwn(); decorateRows(); paintChips(); const chg=autoChips(); if(chg) paintChips(); const sig=(DECK?DECK.id:"")+"|"+(KT.user||"")+"|"+(KT.ownOf(DECK&&DECK.id)?1:0); if(sig!==KT._sig&&!busy){ KT._sig=sig; busy=true; try{ if(chg&&typeof refresh==="function") refresh(); else if(typeof rerenderGrid==="function") rerenderGrid(); }finally{ busy=false; } } }catch(e){ console.warn(e); } return r; };
const _addCard=addCard, _setQty=setQty, _addQty=addQty, _tile=tileHtml;
const room=a=>a.wolne+(autoOn()?a.alb:0);
addCard=function(pid,delta=1){ if(delta>0&&DECK&&KT.ownOf(DECK.id)){ const p=PRINTS[pid]; if(p){ const c=BYKEY[p.k], a=KT.avail(c.k); if(!a.unl&&a.wolne<1){ if(a.take&&!(a.mam===0)){ KT._fast=true; } else { blockToast(c,a); return; } } } } return _addCard.apply(this,arguments); };
setQty=function(pid,n){ if(DECK&&KT.ownOf(DECK.id)){ const p=PRINTS[pid]; if(p){ const c=BYKEY[p.k], a=KT.avail(c.k), cur=deckQtyByKey(c.k); if(!a.unl&&n>cur+room(a)){ n=cur+room(a); if(n<=cur){ blockToast(c,a); return; } toast(`${c.n}: dostępnych kopii tylko ${room(a)}.`); } if(n>cur+a.wolne) KT._fast=true; } } return _setQty.call(this,pid,n); };
addQty=function(c,q,quiet){ if(DECK&&KT.ownOf(DECK.id)){ const a=KT.avail(c.k); if(!a.unl){ q=Math.min(q,room(a)); if(q<=0){ if(!quiet) blockToast(c,a); return 0; } if(q>a.wolne) KT._fast=true; } } return _addQty.call(this,c,q,quiet); };
tileHtml=function(o){ const h=_tile.apply(this,arguments); if(!KT.user||!o||o.x||!o.c||typeof h!=="string"||!h.startsWith('<div class="tile')) return h; const c=o.c, p=o.p, a=KT.avail(c.k), own=a.dlaDeck, isRow=h.startsWith('<div class="tile trow');
  const cls=" kt"+(a.mam?"":" kt-dim")+(own&&a.tu>0?" kt-in":"")+(own&&a.brak>0&&a.tu>0?" kt-def":"");
  let r=h.replace('<div class="tile','<div class="tile'+cls);
  if(isRow){
    const ab=KT.albP[p.id];
    if(ab>0&&!own) r=r.replace('</div><span class="tk">',`<span class="kt-ab-row" title="${ab} w albumie">${ic("album","xs")}${ab}<span class="kt-sr"> w albumie</span></span></div><span class="tk">`);
    r=r.replace('<div class="tq',statHtml(c,a)+'<div class="tq').replace(/(data-tsub="[^"]*"[^>]*)>−<\/button>/,(m,b)=>`${b}>${ic("minus")}</button>`);
    if(own&&!a.unl&&a.wolne<1) r=r.replace(/(<button[^>]*class="tqadd)("[^>]*)>\+<\/button>/,(m,b,rest)=>{ const t=a.take&&a.mam>0; return `${b} ${t?"kt-take":"kt-lock"}${rest.replace(/aria-label="[^"]*"/,"")} aria-label="${t?"Weź 1 z albumu: ":"Brak wolnych kopii: "}${esc2(c.n)}">${t?ic("plus")+`<span class="kt-mini">${ic("album","xs")}</span>`:ic("lock","s")}</button>`; });
    else r=r.replace(/(<button[^>]*class="tqadd"[^>]*)>\+<\/button>/,(m,b)=>`${b}>${ic("plus")}</button>`);
    return r;
  }
  r=r.replace(/(<button class="thart[^>]*>)<span aria-hidden="true">([♥♡])<\/span>/,(m,b,g)=>`${b}<span aria-hidden="true">${ic(g==="♥"?"heart":"heart-o")}</span>`);
  const ab=KT.albP[p.id]; if(ab>0&&!own) r=r.replace('<div class="tmeta">',`<span class="kt-ab" title="${ab} w albumie">${ic("album","xs")}${ab}<span class="kt-sr"> w albumie</span></span><div class="tmeta">`);
  r=r.replace('<div class="tq',statHtml(c,a)+'<div class="tq').replace(/(data-tsub="[^"]*"[^>]*)>−<\/button>/,(m,b)=>`${b}>${ic("minus")}</button>`);
  if(own&&!a.unl&&a.wolne<1) r=r.replace(/(<button[^>]*class="tqadd)("[^>]*)>\+<\/button>/,(m,b,rest)=>{ const t=a.take&&a.mam>0; return `${b} ${t?"kt-take":"kt-lock"}${rest.replace(/aria-label="[^"]*"/,"")} aria-label="${t?"Weź 1 z albumu: ":"Brak wolnych kopii: "}${esc2(c.n)}">${t?ic("plus")+`<span class="kt-mini">${ic("album","xs")}</span>`:ic("lock","s")}</button>`; });
  else r=r.replace(/(<button[^>]*class="tqadd"[^>]*)>\+<\/button>/,(m,b)=>`${b}>${ic("plus")}</button>`);
  return r; };
// klik w ⓘ / pasek stanu (delegacja)
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-kd]"); if(!b||b.closest("#ktToast")) return; e.preventDefault(); e.stopPropagation(); hidePrev(); gdzieOpen(b.dataset.kd,b); },true);
// ===== ETAP 2A: pełnoekranowe „Moje karty”, „Konto”, arkusz „Skąd zabrać”, usuwanie z Cofnij =====
let scr=null;
function scrOpen(id,html,opener){ scrClose(false); const el=document.createElement("div"); el.id=id; el.className="kt-scr"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-labelledby",id+"T");
  el.innerHTML=html; document.body.appendChild(el); document.body.classList.add("modal-open","kt-scr-open"); scr={id,el,opener:opener||document.activeElement}; el.scrollTop=0;
  const h=el.querySelector(".mk-t"); if(h){ h.tabIndex=-1; h.focus({preventScroll:true}); } return el; }
function scrClose(ret=true){ if(!scr) return; const s=scr; scr=null; s.el.remove(); document.body.classList.remove("kt-scr-open"); document.body.classList.toggle("modal-open",!!document.querySelector(".modal:not([hidden]),.knt-ov:not([hidden]),.kt-scr"));
  if(KT.dirty){ KT.dirty=false; try{ redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); }catch(e){ console.warn(e); } }
  if(ret&&s.opener&&s.opener.isConnected&&s.opener.focus) try{ s.opener.focus(); }catch(e){} }
window.addEventListener("keydown",e=>{ if(e.key!=="Escape"||!scr||layer) return; const o=$$("#kntOv"); if(o&&!o.hidden) return; const m=$$("#mkMenu"); if(m&&!m.hidden){ m.hidden=true; const mb=$$("#mkMore"); if(mb){ mb.setAttribute("aria-expanded","false"); mb.focus(); } e.stopImmediatePropagation(); e.stopPropagation(); return; } e.stopImmediatePropagation(); e.stopPropagation(); scrClose(); },true);
function backKol(){ close(); if(!scr||scr.id!=="ktMk") openKol(); else mkPaint(); }
const MK={q:"",scope:null,typ:"",open:{},lim:120,warn:""};
const firstAtk=c=>{ const a=c.at&&c.at[0]; return a&&a.n?a.n:""; };
function varTitle(c){ if(c.c==="P") return [c.hp?c.hp+" HP":"",firstAtk(c)].filter(Boolean).join(" · ")||(c.stage||"Pokémon"); if(c.c==="T") return c.sub||"Trener"; return c.sub==="Basic"?"Energia podstawowa":"Energia specjalna"; }
function mkInfo(k){ const mam=KT.col[k]||0, alb=KT.albK[k]||0, ix=KT.index()[k]||{}, tal=Object.values(ix).reduce((a,b)=>a+b,0), unl=!!KT.unl(k); return {mam,alb,tal,ix,unl,wolne:unl?null:Math.max(0,mam-alb-tal),brak:unl?0:Math.max(0,alb+tal-mam)}; }
function mkTotals(){ let tot=0,roz=0,w=0,a=0,t=0; for(const [k,n] of Object.entries(KT.col)){ if(!BYKEY[k]||KT.unl(k)||!(n>0)) continue; const i=mkInfo(k); tot+=n; roz++; w+=i.wolne; a+=Math.min(i.alb,n); t+=Math.min(i.tal,Math.max(0,n-Math.min(i.alb,n))); } return {tot,roz,w,a,t}; }
function mkMatch(c,ql){ if(!ql) return true; if(c.n.toLowerCase().includes(ql)) return true; const pn=(typeof plName==="function"&&plName(c))||""; if(pn.toLowerCase().includes(ql)) return true; return (c.at||[]).some(x=>x.n&&x.n.toLowerCase().includes(ql)); }
function mkRows(){ const ql=MK.q.trim().toLowerCase(), s=ql.length>=2?ql:"", scope=MK.scope||(s?"all":"mam"); let cs=Object.values(BYKEY).filter(c=>(scope==="all"||(KT.col[c.k]||0)>0)&&(!MK.typ||c.c===MK.typ)&&mkMatch(c,s));
  const g={}; for(const c of cs) (g[c.n]=g[c.n]||[]).push(c); const names=Object.keys(g).sort((a,b)=>a.localeCompare(b,"pl")); for(const n of names) g[n].sort((x,y)=>(KT.col[y.k]||0)-(KT.col[x.k]||0)||(y.hp||0)-(x.hp||0)||varTitle(x).localeCompare(varTitle(y),"pl")); return {names,g,scope,count:cs.length}; }
function mkRow(c){ const i=mkInfo(c.k), p=PRINTS[bestPrint(c)], code=p?((SETS[p.s]&&SETS[p.s].c)||p.s)+" "+p.n:"", t=varTitle(c);
  const parts=[]; if(i.unl) parts.push(`<span class="mk-f">bez limitu</span>`); else { if(i.mam&&i.wolne>0) parts.push(`<span class="mk-f">${i.wolne} ${wolneW(i.wolne)}</span>`); if(i.alb) parts.push(`<span class="mk-a">album ${i.alb}</span>`);
    const dn=Object.entries(i.ix).map(([id,q])=>((KT.decks[id]&&KT.decks[id].nazwa)||"talia")+" "+q); if(dn.length) parts.push(esc2(dn.slice(0,2).join(", ")+(dn.length>2?" +"+(dn.length-2):""))); if(i.brak) parts.push(`<span class="mk-r">brakuje ${i.brak}</span>`); }
  const st=[esc2(code)].concat(parts).join(" · ");
  const cells=`<span class="mk-cells"><span class="mk-pill f">${i.unl?"∞":i.wolne}</span><span>${i.alb?`<span class="mk-pill a">${ic("album","xs")}${i.alb}</span>`:`<span style="color:var(--muted)">—</span>`}</span><span class="mk-pills">${Object.entries(i.ix).map(([id,q])=>`<span class="mk-pill k">${esc2((KT.decks[id]&&KT.decks[id].nazwa)||"talia")} ${q}</span>`).join("")||`<span style="color:var(--muted)">—</span>`}${i.brak?`<span class="mk-pill r">${ic("warn","xs")}brakuje ${i.brak}</span>`:""}</span></span>`;
  return `<div class="mk-li${i.mam?"":" z"}" data-k="${c.k}"><span class="mk-th" style="${p?bg(p,"t"):""}"></span><div class="mk-tx"><b>${esc2(t)}</b><span class="mk-st">${st}</span></div>
   <span class="mk-q"><button class="mk-qb" type="button" data-d="-1" data-k="${c.k}" aria-label="Mniej: ${esc2(c.n)}, ${esc2(t)}"${i.mam?"":" disabled"}>${ic("minus")}</button><b class="mk-qn" aria-label="Masz ${i.mam}">${i.mam}</b><button class="mk-qb" type="button" data-d="1" data-k="${c.k}" aria-label="Więcej: ${esc2(c.n)}, ${esc2(t)}">${ic("plus")}</button></span>${cells}
   <button class="mk-ifo" type="button" data-kd="${c.k}" aria-haspopup="dialog" aria-expanded="false" aria-label="Gdzie są kopie: ${esc2(c.n)}, ${esc2(t)}">${ic("info")}</button></div>`; }
function mkListHtml(){ const R=mkRows(); if(!R.names.length){ const q=MK.q.trim().length>=2; const none=!Object.keys(KT.col).length;
    return `<div class="mk-empty"><div class="ill">${ic(q?"search":"box")}</div><h2>${q?"Brak wyników":none?"Nie masz jeszcze kart":"Nic tu nie pasuje"}</h2><p>${q?"Spróbuj innej nazwy albo wybierz „Wszystkie”.":none?"Wpisz nazwę karty powyżej i dodaj ją plusem albo użyj importu w menu ⋯.":"Zmień filtr albo wybierz „Wszystkie”."}</p></div>`; }
  let h=`<div class="mk-hd" aria-hidden="true"><span></span><span>Karta</span><span>Mam</span><span>Wolne</span><span>W albumie</span><span>W taliach</span><span></span></div>`, shown=0, more=false;
  for(const n of R.names){ if(shown>=MK.lim){ more=true; break; } const L=R.g[n], tot=L.reduce((s,c)=>s+(KT.col[c.k]||0),0), multi=L.length>1, exp=MK.open[n]!==undefined?MK.open[n]:L.length<=3||(MK.q.trim().length>=2&&L.length<=6);
    const meta=multi?`${L.length} ${pl3(L.length,"różna","różne","różnych")} · masz ${tot}`:`masz ${tot}`;
    h+=multi?`<button class="mk-grp" type="button" data-g="${esc2(n)}" aria-expanded="${exp}"><span class="mk-gn">${esc2(n)}</span><span class="mk-gm">${meta}</span>${ic("chev","s")}</button>`:`<div class="mk-grp"><span class="mk-gn">${esc2(n)}</span><span class="mk-gm">${meta}</span></div>`;
    if(exp||!multi){ for(const c of L){ h+=mkRow(c); shown++; } } }
  if(more) h+=`<button class="mk-more" type="button" data-more>Pokaż więcej</button>`; return h; }
function mkPaint(){ if(!scr||scr.id!=="ktMk") return; const T=mkTotals(), el=scr.el; const sub=$$(".mk-t small",el); if(sub) sub.textContent=`${T.tot} ${pl3(T.tot,"karta","karty","kart")} · ${T.roz} ${pl3(T.roz,"różna","różne","różnych")}`;
  const sm=$$("#mkSum",el); if(sm) sm.innerHTML=`<div class="f">${T.w}<small>wolne</small></div><div class="a">${T.a}<small>w albumach</small></div><div class="k">${T.t}<small>w taliach</small></div>`; if(sm) sm.setAttribute("aria-label",`Masz ${T.tot}: ${T.w} wolnych, ${T.a} w albumach, ${T.t} w taliach`);
  const R=mkRows(), sc=R.scope; const ch=[["all","Wszystkie",sc==="all"&&!false],["mam","Mam",sc==="mam"]]; const tp=[["P","Pokémon"],["T","Trener"],["E","Energia"]];
  $$("#mkChips",el).innerHTML=ch.map(([k,l,on])=>`<button class="kt-chip" type="button" data-sc="${k}" aria-pressed="${on}">${l}</button>`).join("")+tp.map(([k,l])=>`<button class="kt-chip" type="button" data-ty="${k}" aria-pressed="${MK.typ===k}">${l}</button>`).join("");
  $$("#mkWarn",el).innerHTML=MK.warn?`<div class="mk-warn" role="status">${ic("warn","s")}<span>${esc2(MK.warn)}</span></div>`:"";
  const y=el.scrollTop, lf=document.activeElement&&document.activeElement.dataset&&(document.activeElement.dataset.d?document.activeElement.dataset.d+"|"+document.activeElement.dataset.k:null);
  $$("#kntL",el).innerHTML=mkListHtml(); el.scrollTop=y; if(lf){ const [d,k]=lf.split("|"); const b=el.querySelector(`[data-d="${d}"][data-k="${k}"]:not([disabled])`)||el.querySelector(`[data-d="1"][data-k="${k}"]`); if(b) b.focus({preventScroll:true}); } }
function mkRowRepaint(k){ if(!scr||scr.id!=="ktMk") return; const row=scr.el.querySelector(`.mk-li[data-k="${k}"]`); if(!row){ mkPaint(); return; } const c=BYKEY[k]; const t=document.createElement("div"); t.innerHTML=mkRow(c); const n=t.firstElementChild; const f=document.activeElement&&row.contains(document.activeElement)?document.activeElement.dataset.d:null; row.replaceWith(n); if(f){ const b=n.querySelector(`[data-d="${f}"]:not([disabled])`)||n.querySelector('[data-d="1"]'); if(b) b.focus({preventScroll:true}); }
  const T=mkTotals(); const sm=$$("#mkSum",scr.el); if(sm) sm.innerHTML=`<div class="f">${T.w}<small>wolne</small></div><div class="a">${T.a}<small>w albumach</small></div><div class="k">${T.t}<small>w taliach</small></div>`; }
function openKol(a){ a=a||{}; if(!KT.user) return open("login",{}); if(a.q!==undefined){ MK.q=a.q; MK.scope=null; MK.typ=""; } else if(!scr||scr.id!=="ktMk"){ MK.q=""; MK.scope=null; MK.typ=""; } if(a.warn!==undefined) MK.warn=a.warn; else if(!scr||scr.id!=="ktMk") MK.warn=""; MK.lim=120;
  if(scr&&scr.id==="ktMk"){ const si=$$("#kntS",scr.el); if(si&&a.q!==undefined) si.value=MK.q; mkPaint(); return; }
  const el=scrOpen("ktMk",`<div class="mk-bar"><button class="mk-bb" type="button" id="mkBack" aria-label="Wróć">${ic("back")}</button><h1 class="mk-t" id="ktMkT">Moje karty<small></small></h1><button class="mk-bb" type="button" id="mkMore" aria-haspopup="menu" aria-expanded="false" aria-controls="mkMenu" aria-label="Więcej: import, eksport, ustawienia konta">${ic("more")}</button>
   <div class="mk-menu" id="mkMenu" role="menu" hidden><button type="button" role="menuitem" data-io="imp">${ic("save","s")}Import (tekst)</button><button type="button" role="menuitem" data-io="exp">${ic("folder","s")}Eksport (tekst)</button><button type="button" role="menuitem" data-go="set">${ic("user","s")}Ustawienia konta</button></div></div>
   <div class="mk-wrap"><div class="mk-sum" id="mkSum" role="group"></div><label class="mk-search" for="kntS">${ic("search")}<input id="kntS" type="search" autocomplete="off" placeholder="Szukaj: nazwa, atak…" value="${esc2(MK.q)}" aria-label="Szukaj karty: nazwa lub atak"></label><div class="mk-chips" id="mkChips" role="group" aria-label="Filtry listy"></div><div id="mkWarn"></div><div class="mk-list" id="kntL"></div></div>`,a.opener);
  el.querySelector("h1").id="ktMkT"; el.setAttribute("aria-labelledby","ktMkT");
  $$("#mkBack",el).onclick=()=>scrClose(); const mb=$$("#mkMore",el), mm=$$("#mkMenu",el);
  mb.onclick=e=>{ e.stopPropagation(); const o=mm.hidden; mm.hidden=!o; mb.setAttribute("aria-expanded",String(o)); if(o){ const f=mm.querySelector("button"); if(f) f.focus(); } };
  el.addEventListener("click",e=>{ if(!mm.hidden&&!e.target.closest("#mkMenu")&&!e.target.closest("#mkMore")){ mm.hidden=true; mb.setAttribute("aria-expanded","false"); } });
  mm.onclick=e=>{ const b=e.target.closest("button"); if(!b) return; mm.hidden=true; mb.setAttribute("aria-expanded","false"); if(b.dataset.go==="set") return openSet({opener:mb}); open(b.dataset.io==="exp"?"eksport":"import",{}); };
  mm.onkeydown=e=>{ const bs=[...mm.querySelectorAll("button")], i=bs.indexOf(document.activeElement); if(e.key==="ArrowDown"){ e.preventDefault(); bs[(i+1)%bs.length].focus(); } else if(e.key==="ArrowUp"){ e.preventDefault(); bs[(i-1+bs.length)%bs.length].focus(); } };
  const S=$$("#kntS",el); let tm=null; S.oninput=()=>{ clearTimeout(tm); tm=setTimeout(()=>{ MK.q=S.value; MK.lim=120; mkPaint(); },200); };
  $$("#mkChips",el).onclick=e=>{ const b=e.target.closest("button"); if(!b) return; if(b.dataset.sc){ MK.scope=b.dataset.sc; } else if(b.dataset.ty){ MK.typ=MK.typ===b.dataset.ty?"":b.dataset.ty; } MK.lim=120; mkPaint(); };
  $$("#kntL",el).onclick=e=>{ const g=e.target.closest("[data-g]"); if(g){ const n=g.dataset.g, ex=g.getAttribute("aria-expanded")==="true"; MK.open[n]=!ex; mkPaint(); const nb=el.querySelector(`[data-g="${CSS.escape(n)}"]`); if(nb) nb.focus({preventScroll:true}); return; }
    if(e.target.closest("[data-more]")){ MK.lim+=120; mkPaint(); return; } const b=e.target.closest("[data-d]"); if(b) mkTap(b.dataset.k,Number(b.dataset.d)); };
  mkPaint(); return el; }
// „+” / „−” w Moich kartach zmienia KOLEKCJĘ (nie talię); zapisy po kolei, optymistyczny licznik
let mkPend=0, mkChain=Promise.resolve();
function mkTap(k,d){ const old=KT.col[k]||0, n=Math.max(0,Math.min(999,old+d)); if(n===old) return; if(n) KT.col[k]=n; else delete KT.col[k]; KT.dirty=true; mkRowRepaint(k); mkPend++;
  mkChain=mkChain.then(async()=>{ const r=await api("POST","kolekcja/ustaw",{k,n}); mkPend--;
    if(r.ok){ MK.warn=(r.data.ostrzezenia||[]).join(" "); if(mkPend>0) return; await loadAll(); mkPaint(); if(d<0) minusToast(k,n); return; }
    if(r.status===409&&r.data.error==="skad_zabrac"){ await loadAll(); mkPaint(); skadOpen(r.data,k,n,old); return; }
    await loadAll(); MK.warn=humErr(r.data,"Nie udało się zmienić liczby kart."); mkPaint(); }).catch(()=>{ mkPend=0; }); }
const albPos=(k)=>{ const c=BYKEY[k], pid=bestPrint(c); let al=KT.albums[0]; for(const a of KT.albums){ if((a.pozycje||[]).some(x=>x.k===k&&x.n>0)){ al=a; break; } } const it=al&&(al.pozycje||[]).find(x=>x.print===pid); return {al,pid,n:it?it.n:0}; };
function minusToast(k,n){ const acts=[]; if(KT.albums.length){ acts.push({l:"Odłóż do albumu",i:"album",cls:"alb",f:async()=>{ const u=await api("POST","kolekcja/ustaw",{k,n:n+1}); if(!u.ok){ toast(humErr(u.data,"Nie udało się.")); await loadAll(); mkPaint(); return; } await loadAlbums(); const P=albPos(k); const r=await api("PUT",`albumy/${P.al.id}/pozycje/${P.pid}`,{n:P.n+1}); await loadAll(); KT.dirty=true; mkPaint();
      if(!r.ok){ toast(humErr(r.data,"Nie udało się odłożyć do albumu.")); return; } ktToast({lead:"alb",icon:"album",html:`Odłożono 1 <b>${esc2(cname(k))}</b> do albumu „${esc2(P.al.nazwa)}”.`,undo:async()=>{ await api("PUT",`albumy/${P.al.id}/pozycje/${P.pid}`,{n:P.n}); await loadAll(); mkPaint(); }}); }}); }
  ktToast({lead:"own",icon:"box",html:`Zmniejszono: <b>${esc2(cname(k))}</b> — masz ${n}.`,acts,ms:6000,undo:async()=>{ const u=await api("POST","kolekcja/ustaw",{k,n:n+1}); if(!u.ok) toast(humErr(u.data,"Nie udało się cofnąć.")); await loadAll(); KT.dirty=true; mkPaint(); }}); }
// ---- arkusz „Skąd zabrać” (409 skad_zabrac) ----
function skadOpen(d,k,n,old){ const c=BYKEY[k]||{n:d.nazwa||k}, z=d.zrodla||[]; KT.skad={k,n,d};
  const rows=z.map((s,i)=>{ if(s.typ==="album") return `<div class="kt-wh"><span class="kt-k" style="color:var(--alb)">${ic("album")}</span><div class="kt-tx">Z albumu „${esc2(s.nazwa)}”<small>leży tam ${s.n} — gra się nie zmieni</small></div><button class="kt-btn${i===0?" pri":""} sm" type="button" data-z="${i}">Zabierz</button></div>`;
    const po=s.po!=null?s.po:null; return `<div class="kt-wh"><span class="kt-k" style="color:var(--busy)">${ic("deck")}</span><div class="kt-tx">Z talii „${esc2(s.nazwa)}”<small>${po!==null?`będzie ${po}/60 i `:"będzie "}${ic("warn","s")} niepełna</small></div><button class="kt-btn sm" type="button" data-z="${i}">Zabierz</button></div>`; }).join("");
  const el=layerOpen({alert:true,html:`<div class="kt-grab"></div><div class="kt-sh"><div class="kt-tx"><h2 class="kt-h2 q" id="ktGt">Skąd zabrać 1 ${esc2(c.n)}?</h2><p>Nie ma wolnej kopii. Wybierz miejsce.</p></div><button class="kt-x" type="button" data-kx aria-label="Anuluj">${ic("x")}</button></div>${rows||`<p class="kt-info">Nie znaleziono miejsc, z których można zabrać.</p>`}<button class="kt-btn blk" type="button" data-kx style="border-color:transparent">Anuluj</button>`});
  el.dataset.skad=k;
  el.addEventListener("click",async e=>{ const b=e.target.closest("[data-z]"); if(!b) return; const s=z[+b.dataset.z]; b.disabled=true; layerClose(false);
    const r=await api("POST","kolekcja/ustaw",{k,n,zabierz_z:{typ:s.typ,id:s.id,print:s.print}});
    if(!r.ok){ await settle([k]); MK.warn=humErr(r.data,"Nie udało się zabrać."); mkPaint(); toast(humErr(r.data,"Nie udało się zabrać.")); return; }
    await settle([k]); KT.dirty=true; MK.warn=""; mkPaint(); const wh=s.typ==="album"?`z albumu „${esc2(s.nazwa)}”`:`z talii „${esc2(s.nazwa)}”`;
    ktToast({lead:"own",icon:"box",html:`Zabrano 1 <b>${esc2(c.n)}</b> ${wh}. Masz ${n}.`,undo:async()=>{ const u=await api("POST","kolekcja/ustaw",{k,n:n+1}); if(u.ok){ const m=await api("POST","przenies",{print:s.print,n:1,z:{typ:"wolne"},do:{typ:s.typ,id:s.id}}); if(!m.ok) toast(humErr(m.data,"Nie udało się przywrócić.")); } else toast(humErr(u.data,"Nie udało się cofnąć.")); await settle([k]); KT.dirty=true; mkPaint(); }}); }); }
KT.skadOpen=skadOpen;
// ---- ustawienia konta (osobny ekran) ----
function openSet(a){ a=a||{}; if(!KT.user) return open("login",{}); const T=mkTotals(), lok=Object.keys(DECKS||{}).filter(i=>!KT.decks[i]).length;
  const el=scrOpen("ktSet",`<div class="mk-bar neutral"><button class="mk-bb" type="button" id="ksBack" aria-label="Wróć">${ic("back")}</button><h1 class="mk-t" id="ktSetT">Konto<small>${esc2(KT.user)}</small></h1></div>
  <div class="mk-wrap"><div class="ks-sec"><button class="ks-row" type="button" data-go="kol">${ic("box","l")}<span class="ks-tx"><b>Moje karty</b><small>${T.tot} ${pl3(T.tot,"karta","karty","kart")} · ${T.roz} ${pl3(T.roz,"różna","różne","różnych")}</small></span>${ic("chevr","s")}</button>
   <button class="ks-row" type="button" data-go="meta">${ic("deck","l")}<span class="ks-tx"><b>Talie meta (ile mam?)</b><small>Porównaj Moje karty z taliami turniejowymi</small></span>${ic("chevr","s")}</button>
   <button class="ks-row" type="button" data-go="imp">${ic("deck","l")}<span class="ks-tx"><b>Przenieś lokalne talie na konto</b><small>${lok?`W tej przeglądarce: ${lok} ${pl3(lok,"talia","talie","talii")}`:"Wszystkie talie są już na koncie"}</small></span>${ic("chevr","s")}</button>${KT.set.migr_album===false?`<button class="ks-row" type="button" data-go="migr">${ic("album","l")}<span class="ks-tx"><b>Skopiuj album domowy</b><small>Jednorazowy wybór kart z albumu domowego</small></span>${ic("chevr","s")}</button>`:""}</div>
   <div class="ks-sec"><label class="ks-row" for="kntLang"><span class="ks-tx"><b>Język aplikacji</b><small>Polski, pełny angielski (EN) lub nauka słówek</small></span><select id="kntLang" class="langsel" aria-label="Język aplikacji"><option value="pl">PL</option><option value="en">EN</option><option value="both">PL + EN</option><option value="learn">Nauka EN</option></select></label>
   <label class="ks-row sw" for="kntAuto"><span class="ks-tx"><b>Brać z albumu automatycznie</b><small>Gdy w talii „z moich kart” nie ma wolnej kopii, „+” weźmie ją z albumu (można cofnąć). Wyłączone: zapyta.</small></span><input type="checkbox" role="switch" id="kntAuto" ${autoOn()?"checked":""}><span class="ks-track" aria-hidden="true"></span></label>
   <label class="ks-row sw" for="kntEn"><span class="ks-tx"><b>Energie podstawowe bez limitu</b><small>Energie podstawowe nie zajmują Moich kart i nie trzeba ich liczyć.</small></span><input type="checkbox" role="switch" id="kntEn" ${KT.set.energia_bez_limitu?"checked":""}><span class="ks-track" aria-hidden="true"></span></label></div>
   <div class="ks-st" id="ksSt" role="status"></div>
   <div class="ks-sec"><button class="ks-row" type="button" id="ksPinB" aria-expanded="false" aria-controls="ksPinF">${ic("lock","l")}<span class="ks-tx"><b>Zmień PIN</b><small>4–6 cyfr</small></span>${ic("chev","s")}</button>
    <form class="ks-pin" id="ksPinF" hidden autocomplete="off"><label for="kntP">Obecny PIN</label><input id="kntP" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" required><label for="kntP2">Nowy PIN (4–6 cyfr)</label><input id="kntP2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" required>
     <div class="knt-err" id="kntErr" role="alert"></div><div class="kt-row2"><button class="kt-btn pri" type="submit">Zapisz PIN</button><button class="kt-btn" type="button" id="ksPinX">Anuluj</button></div></form></div>
   <button class="kt-btn blk ks-out" type="button" data-go="out">Wyloguj</button></div>`,a.opener);
  el.setAttribute("aria-labelledby","ktSetT"); const st=t=>{ $$("#ksSt",el).textContent=t||""; $$("#ksSt",el).classList.remove("bad"); };
  $$("#ksBack",el).onclick=()=>scrClose();
  el.addEventListener("click",async e=>{ const b=e.target.closest("[data-go]"); if(!b) return; const g=b.dataset.go;
    if(g==="kol") openKol({opener:b}); else if(g==="meta") openMeta({opener:b}); else if(g==="imp") open("imp"); else if(g==="migr"){ scrClose(false); maybeMigrAlbum(true); } else if(g==="out"){ await api("POST","wylogowanie",{}); KT.user=null; KT.col={}; KT.decks={}; KT.albums=[]; KT.albId=null; KT.albDom=false; indexAlbums(); scrClose(false); paintBtn(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); try{ if(typeof albRedraw==="function") albRedraw(); }catch(e){} toast("Wylogowano."); } });
  const sv=async(key,inp,msg)=>{ const want=inp.checked; inp.disabled=true; const r=await api("PUT","ustawienia",{[key]:want}); inp.disabled=false;
    if(!r.ok){ inp.checked=!want; const s=$$("#ksSt",el); s.textContent=humErr(r.data,"Nie udało się zapisać ustawienia."); s.classList.add("bad"); return; } KT.set={...KT.set,...r.data}; inp.checked=!!KT.set[key]; KT.dirty=true; await loadAll(); KT.dirty=true; st(msg(inp.checked)); };
  { const kl=$$("#kntLang",el); if(kl){ try{ if(typeof S!=="undefined"&&S.lang) kl.value=S.lang; }catch(e){} kl.onchange=()=>{ const b=document.querySelector(`#langSeg button[data-l="${kl.value}"]`); if(b) b.click(); st("Zapisano język."); }; } }
  $$("#kntAuto",el).onchange=e=>sv("auto_z_albumu",e.target,on=>on?"Zapisano: „+” w talii weźmie wolną kopię z albumu.":"Zapisano: przy braku wolnych kopii zapytam, skąd wziąć.");
  $$("#kntEn",el).onchange=e=>sv("energia_bez_limitu",e.target,on=>on?"Zapisano: energie podstawowe są bez limitu.":"Zapisano: energie podstawowe liczą się jak inne karty — uzupełnij ich liczbę w Moich kartach.");
  const pb=$$("#ksPinB",el), pf=$$("#ksPinF",el); pb.onclick=()=>{ const o=pf.hidden; pf.hidden=!o; pb.setAttribute("aria-expanded",String(o)); if(o) $$("#kntP",el).focus(); }; $$("#ksPinX",el).onclick=()=>{ pf.hidden=true; pb.setAttribute("aria-expanded","false"); pf.reset(); err(""); pb.focus(); };
  pf.onsubmit=async e=>{ e.preventDefault(); err(""); const r=await api("POST","zmiana-pin",{pin:$$("#kntP",el).value,nowy:$$("#kntP2",el).value}); if(!r.ok){ err(humErr(r.data,"Nie udało się zmienić PIN-u.")); return; } pf.reset(); pf.hidden=true; pb.setAttribute("aria-expanded","false"); st("PIN zmieniony."); toast("PIN zmieniony."); };
  return el; }
KT.openKol=openKol; KT.openSet=openSet;
// ---- Pokrycie talii meta + kopiuj listę braków ----
function metaResolveKey(name,code,num){
  try{
    if(typeof findPid==="function"){ const pid=findPid(name,code,num); if(pid&&PRINTS[pid]) return PRINTS[pid].k; }
  }catch(e){}
  const nm=String(name||"").toLowerCase().replace(/’/g,"'");
  if(nm&&typeof BYKEY!=="undefined"){
    for(const c of Object.values(BYKEY)){ if(c&&c.n&&c.n.toLowerCase().replace(/’/g,"'")===nm) return c.k; }
  }
  return null;
}
function metaCoverageOf(d){
  const needMap=new Map(); let tot=0;
  for(const row of (d&&Array.isArray(d.list)?d.list:[])){
    const q=Number(row[0])||0, name=String(row[1]||""), code=row[2], num=row[3];
    if(!(q>0)) continue; tot+=q;
    const k=metaResolveKey(name,code,num);
    const id=k?"k:"+k:"u:"+name.toLowerCase();
    const cur=needMap.get(id)||{k,name:(k&&BYKEY[k]&&BYKEY[k].n)||name,q:0,unknown:!k};
    cur.q+=q; needMap.set(id,cur);
  }
  let have=0; const missing=[];
  for(const it of needMap.values()){
    if(it.k&&KT.unl(it.k)){ have+=it.q; continue; }
    if(it.k){
      const owned=KT.col[it.k]||0;
      const got=Math.min(it.q,owned);
      have+=got;
      if(it.q>owned) missing.push({name:it.name,miss:it.q-owned,need:it.q,owned,unknown:false});
    } else {
      missing.push({name:it.name,miss:it.q,need:it.q,owned:0,unknown:true});
    }
  }
  missing.sort((a,b)=>b.miss-a.miss||a.name.localeCompare(b.name,"pl"));
  const miss=Math.max(0,tot-have);
  const pct=tot?Math.round(have/tot*100):0;
  return {name:String((d&&d.name)||"Talia"),placing:d&&d.placing,tot,have,miss,pct,missing};
}
async function copyTextFallback(txt){
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){ await navigator.clipboard.writeText(txt); return true; }
  }catch(e){}
  try{
    const ta=document.createElement("textarea"); ta.value=txt; ta.setAttribute("readonly","");
    ta.style.position="fixed"; ta.style.left="-9999px"; ta.style.top="0";
    document.body.appendChild(ta); ta.select();
    const ok=document.execCommand&&document.execCommand("copy");
    ta.remove(); return !!ok;
  }catch(e){ return false; }
}
function openMeta(a){
  a=a||{}; if(!KT.user) return open("login",{});
  const list=(typeof TDECKS!=="undefined"&&Array.isArray(TDECKS)?TDECKS:[]).map(metaCoverageOf)
    .sort((x,y)=>(y.have/(y.tot||1))-(x.have/(x.tot||1))||x.miss-y.miss||(x.placing||999)-(y.placing||999));
  const enNote=KT.set.energia_bez_limitu?"Energie podstawowe: bez limitu":"Energie podstawowe: liczone z Moich kart";
  const bodyHtml=list.length?list.map((d,i)=>{
    const full=d.miss===0;
    const missHtml=d.missing.map(m=>`<li class="kt-mc-mi"><span class="kt-mc-mq">${m.miss}×</span><span class="kt-mc-mn">${esc2(m.name)}${m.unknown?` <small>(nie w bazie)</small>`:""}</span></li>`).join("");
    return `<article class="kt-mc-card${full?" is-full":""}">
      <div class="kt-mc-hd">
        <div class="kt-mc-tx"><b>${esc2(d.name)}</b><small>${d.placing?`${d.placing}. miejsce · `:""}Masz ${d.have} / ${d.tot} kart · ${full?"Komplet!":"brakuje "+d.miss}</small></div>
        <span class="kt-mc-pct">${d.pct}%</span>
      </div>
      <div class="kt-mc-bar" role="progressbar" aria-valuenow="${d.have}" aria-valuemin="0" aria-valuemax="${d.tot}" aria-label="Pokrycie talii ${esc2(d.name)}: ${d.have} z ${d.tot}"><i class="kt-mc-fill${full?" is-full":""}" style="width:${d.pct}%"></i></div>
      ${full?`<div class="kt-mc-ok">${ic("free","s")}<span>Masz wszystkie karty do tej talii.</span></div>`:`<details class="kt-mc-det"><summary><span>Brakujące karty (${d.miss})</span>${ic("chev","s")}</summary>
        <ul class="kt-mc-list">${missHtml}</ul>
        <button class="kt-btn sm kt-mc-copy" type="button" data-copy-meta="${i}">Kopiuj braki</button></details>`}
    </article>`;
  }).join(""):`<div class="mk-empty"><div class="ill">${ic("deck")}</div><h2>Brak talii meta</h2><p>Lista talii turniejowych nie została jeszcze wczytana.</p></div>`;
  const el=scrOpen("ktMeta",`<div class="mk-bar neutral"><button class="mk-bb" type="button" id="kmBack" aria-label="Wróć">${ic("back")}</button><h1 class="mk-t" id="ktMetaT">Talie meta<small>${esc2(enNote)}</small></h1></div>
    <div class="mk-wrap"><div class="kt-mc-wrap">${bodyHtml}</div></div>`,a.opener);
  el.setAttribute("aria-labelledby","ktMetaT");
  $$("#kmBack",el).onclick=()=>openSet({opener:a.opener});
  el.addEventListener("click",async e=>{
    const b=e.target.closest("[data-copy-meta]"); if(!b) return;
    const d=list[Number(b.dataset.copyMeta)]; if(!d||!d.missing.length) return;
    const txt=`Braki do talii: ${d.name} (${d.miss} kart)\n`+d.missing.map(m=>`${m.miss}× ${m.name}`).join("\n");
    const ok=await copyTextFallback(txt);
    toast(ok?"Skopiowano listę braków.":"Nie udało się skopiować listy.");
  });
  return el;
}
KT.openMeta=openMeta;
// ---- Synchronizacja postępu Przygody (ptcg-camp-v1) z ustawieniami konta ----
const CAMP_LS="ptcg-camp-v1", CAMP_DIFF_LS="ptcg-camp-diff";
function cleanCampDone(obj){
  const out={};
  if(obj&&typeof obj==="object"&&!Array.isArray(obj)){
    for(const [k,v] of Object.entries(obj)) if(v) out[String(k)]=true;
  }
  return out;
}
function readLocalCamp(){
  try{ const raw=localStorage.getItem(CAMP_LS); const p=raw?JSON.parse(raw):{}; return (p&&typeof p==="object"&&!Array.isArray(p))?p:{}; }catch(e){ return {}; }
}
function readLocalCampDiff(){
  try{ return localStorage.getItem(CAMP_DIFF_LS)||""; }catch(e){ return ""; }
}
function campSig(done,diff){
  return JSON.stringify({d:Object.keys(done||{}).sort(),f:diff||""});
}
async function pushCamp(done,diff){
  if(!KT.user) return;
  const sig=campSig(done,diff);
  if(sig===KT._campSig) return;
  KT._campSig=sig;
  try{
    const r=await api("PUT","ustawienia",{camp:{done,diff}});
    if(r.ok&&r.data) KT.set={...KT.set,...r.data};
    else KT._campSig="";
  }catch(e){ KT._campSig=""; }
}
function syncCampFromRemote(){
  if(!KT.user) return;
/* @if kolekcja_lokalna */
  return; /* strona publiczna: postęp Przygody trzyma 13-gym-play-mp.js, osobno dla każdego kodu gracza */
/* @endif */
  try{
    const remote=(KT.set&&KT.set.camp&&typeof KT.set.camp==="object"&&!Array.isArray(KT.set.camp))?KT.set.camp:{};
    const rDone=cleanCampDone(remote.done);
    const local=readLocalCamp();
    const lDone=cleanCampDone(local.done);
    const merged=Object.assign({},rDone,lDone);
    const lDiff=readLocalCampDiff();
    const rDiff=typeof remote.diff==="string"?remote.diff:"";
    const diff=lDiff||rDiff||(typeof CAMP!=="undefined"&&CAMP&&CAMP.diff)||"junior";
    const remoteMissing=Object.keys(merged).some(k=>!rDone[k])||(diff&&diff!==rDiff);
    const localMissing=Object.keys(merged).some(k=>!lDone[k]);
    const nextLocal=Object.assign({},local,{done:merged});
    if(localMissing||(!lDiff&&rDiff)){
      try{
        localStorage.setItem(CAMP_LS,JSON.stringify(nextLocal));
        if(!lDiff&&rDiff) localStorage.setItem(CAMP_DIFF_LS,rDiff);
      }catch(e){}
    }
    if(typeof CAMP!=="undefined"&&CAMP){
      CAMP.save=nextLocal;
      if(!lDiff&&rDiff) CAMP.diff=rDiff;
    }
    KT._campSig=campSig(rDone,rDiff);
    if(remoteMissing) pushCamp(merged,diff);
  }catch(e){}
}
function maybePushLocalCamp(){
  if(!KT.user) return;
/* @if kolekcja_lokalna */
  return; /* strona publiczna: postęp Przygody trzyma 13-gym-play-mp.js, osobno dla każdego kodu gracza */
/* @endif */
  try{
    const local=readLocalCamp();
    const lDone=cleanCampDone(local.done);
    const remote=(KT.set&&KT.set.camp&&typeof KT.set.camp==="object"&&!Array.isArray(KT.set.camp))?KT.set.camp:{};
    const rDone=cleanCampDone(remote.done);
    const merged=Object.assign({},rDone,lDone);
    const diff=readLocalCampDiff()||(typeof CAMP!=="undefined"&&CAMP&&CAMP.diff)||(typeof remote.diff==="string"?remote.diff:"junior");
    const rDiff=typeof remote.diff==="string"?remote.diff:"";
    if(Object.keys(merged).some(k=>!rDone[k])||(diff&&diff!==rDiff)){
      pushCamp(merged,diff);
    }
  }catch(e){}
}
if(typeof campPersist==="function"){
  const _campPersist=campPersist;
  campPersist=function(){
    const r=_campPersist.apply(this,arguments);
    if(KT.user) maybePushLocalCamp();
    return r;
  };
}
// ---- usuwanie talii „z moich kart”: kopie wracają do wolnych, toast Cofnij; potwierdzenie z liczbą kopii ----
KT.gone={};
async function delRemote(id,was){ const x=await api("DELETE","talie/"+encodeURIComponent(id)); if(!x.ok||!was||!was.own) return x; const z=x.data.zwolnione||[], n=z.reduce((s,q)=>s+q.n,0), u=x.data.usunieta;
  if(n>0&&u){ await loadAlbums(); try{ updateTiles(z.map(q=>q.k)); }catch(e){} ktToast({lead:"own",icon:"free",ms:9000,html:`Usunięto „${esc2(u.nazwa||was.nazwa)}”. ${n} ${pl3(n,"kopia wróciła","kopie wróciły","kopii wróciło")} do wolnych.`,undo:async()=>{ const b=await api("PUT","talie/"+encodeURIComponent(id),{nazwa:u.nazwa,karty:u.karty,own:u.own}); if(!b.ok){ toast(humErr(b.data,"Nie udało się przywrócić talii.")); return; } try{ if(typeof GONE_LOCAL!=="undefined") GONE_LOCAL.delete(id); }catch(e){} delete KT.gone[id]; await loadAll(); await pullDecks(); try{ renderDecks(); redraw(); rerenderGrid(); }catch(e){} toast("Przywrócono talię."); }}); }
  return x; }
function ownDeckCopies(id){ const d=KT.decks[id]; if(!KT.user||!d||!d.own) return 0; return Object.entries(d.karty||{}).reduce((s,[pid,q])=>{ const p=PRINTS[pid]; return s+((p&&BYKEY[p.k]&&!KT.unl(p.k))?q:0); },0); }
const _cd=typeof confirmDel==="function"?confirmDel:null;
if(_cd) confirmDel=function(){ const r=_cd.apply(this,arguments); try{ const n=DECK?ownDeckCopies(DECK.id):0; const p=$$("#ioBox p"); if(n&&p) p.textContent=`Talia „z moich kart”: ${n} ${pl3(n,"kopia wróci","kopie wrócą","kopii wróci")} do wolnych w Moich kartach. Jeśli się rozmyślisz, użyj przycisku Cofnij.`; }catch(e){} return r; };
// ---- ETAP 2B: migracja albumu domowego + albumy per konto ----
KT.albId=null; KT.albDom=false;
const ktAlbCur=()=>{ if(!KT.albums.length) return null; return KT.albums.find(a=>a.id===KT.albId)||KT.albums[0]; };
const ktAlbPos=(al,pid)=>al&&(al.pozycje||[]).find(x=>x.print===pid)||null;
const ktAlbReplace=(al)=>{ if(!al||!al.id) return; const i=KT.albums.findIndex(x=>x.id===al.id); if(i>=0) KT.albums[i]=al; else KT.albums.push(al); KT.albId=al.id; indexAlbums(); KT.ix=null; };
const ktAlbAfter=async(ks)=>{ try{ if(typeof albRedraw==="function") albRedraw(); }catch(e){} try{ renderDeck(); if(ks&&ks.length&&typeof updateTiles==="function") updateTiles(ks); else if(typeof rerenderGrid==="function") rerenderGrid(); }catch(e){} };
const ktPromptName=(q,v)=>{ const n=(prompt(q,v)||"").trim().slice(0,40); return n||null; };
async function ensureAccountAlbum(){ let al=ktAlbCur(); if(al) return al;
  const r=await api("POST","albumy",{nazwa:"Mój album"}); if(!r.ok){ toast(humErr(r.data,"Nie udało się utworzyć albumu.")); return null; }
  ktAlbReplace(r.data); return r.data; }
async function ktAlbPutPos(alId,pid,body){ const r=await api("PUT",`albumy/${encodeURIComponent(alId)}/pozycje/${encodeURIComponent(pid)}`,body);
  if(r.status===409&&r.data.error==="wymagane_potwierdzenie"&&r.data.powod==="ulubiony_z_kopiami"){
    const n=r.data.kopie||0;
    const ok=await ktConfirm({title:"Usunąć z albumu?",html:`W tym albumie leży <b>${n}</b> ${pl3(n,"kopia","kopie","kopii")} tej karty. Wrócą do wolnych w Moich kartach.`,ok:"Usuń",okIcon:"x"});
    if(!ok) return null;
    return await ktAlbPutPos(alId,pid,{...body,potwierdzone:true});
  }
  if(!r.ok){
    if(r.status===409&&r.data.error==="brak_kart"){ const p=PRINTS[pid]; const c=p&&BYKEY[p.k]; if(c) blockToast(c,KT.avail(c.k)); else toast(humErr(r.data,"Brak wolnych kopii.")); }
    else toast(humErr(r.data,"Nie udało się zapisać albumu."));
    return null;
  }
  if(r.data&&r.data.album) ktAlbReplace(r.data.album);
  const p=PRINTS[pid]; await settle(p?[p.k]:[]); try{ if(typeof albRedraw==="function") albRedraw(); }catch(e){}
  return r; }
async function ktAlbToggleFav(pid){ if(KT.albDom){ toast("Album domowy jest tylko do odczytu."); return; }
  if(!pid||String(pid).startsWith("x:")||!PRINTS[pid]){ toast("Album konta obsługuje tylko karty z Pokédexu."); return; }
  const al=await ensureAccountAlbum(); if(!al) return;
  const it=ktAlbPos(al,pid), on=!(it&&(it.fav||it.n>0));
  const r=await ktAlbPutPos(al.id,pid,{fav:on});
  if(r) toast(on?`♥ Dodano do albumu „${al.nazwa}”.`:`Zabrano z albumu „${al.nazwa}”.`); }
async function ktAlbStepN(pid,delta){ if(KT.albDom){ toast("Album domowy jest tylko do odczytu."); return; }
  if(!pid||String(pid).startsWith("x:")||!PRINTS[pid]) return;
  const al=await ensureAccountAlbum(); if(!al) return;
  const it=ktAlbPos(al,pid), cur=it?it.n||0:0, next=Math.max(0,Math.min(99,cur+delta));
  if(next===cur) return;
  const r=await ktAlbPutPos(al.id,pid,{n:next});
  if(r) toast(delta>0?`Odłożono do albumu „${al.nazwa}” (${next}).`:`Wyjęto z albumu „${al.nazwa}” (${next}).`); }
// integracja hosta: albSet / albHave / albMam / albIn / albBlk / albHearts / albPaint
const _albSet=typeof albSet==="function"?albSet:null;
const _albHave=typeof albHave==="function"?albHave:null;
const _albMam=typeof albMam==="function"?albMam:null;
const _albIn=typeof albIn==="function"?albIn:null;
const _albBlk=typeof albBlk==="function"?albBlk:null;
const _albHearts=typeof albHearts==="function"?albHearts:null;
const _albPaint=typeof albPaint==="function"?albPaint:null;
const ktAlbOpts=()=>{ const cur=ktAlbCur(); return KT.albums.map(x=>`<option value="${esc2(x.id)}"${cur&&x.id===cur.id&&!KT.albDom?" selected":""}>${esc2(x.nazwa)} (${(x.pozycje||[]).filter(p=>p.fav||p.n>0).length})</option>`).join("")+`<option value="__dom__"${KT.albDom?" selected":""}>Album domowy (tylko odczyt)</option>`; };
if(_albSet) albSet=function(){ if(!KT.user||KT.albDom) return _albSet.apply(this,arguments); const al=ktAlbCur(); return new Set(((al&&al.pozycje)||[]).filter(x=>x.fav||x.n>0).map(x=>x.print)); };
if(_albHave) albHave=function(){ if(!KT.user||KT.albDom) return _albHave.apply(this,arguments); const al=ktAlbCur(); return new Set(((al&&al.pozycje)||[]).filter(x=>x.n>0).map(x=>x.print)); };
if(_albMam) albMam=function(id,on){ if(!KT.user) return _albMam.apply(this,arguments); return ()=>{}; };
if(_albIn) albIn=function(id,on){ if(!KT.user) return _albIn.apply(this,arguments); return ()=>{}; };
if(_albHearts) albHearts=function(){ const r=_albHearts.apply(this,arguments); if(!KT.user||KT.albDom) return r;
  const s=albSet(); document.querySelectorAll("#grid .thart").forEach(b=>{ const on=s.has(b.dataset.albtog); b.classList.toggle("on",on); b.setAttribute("aria-pressed",String(on)); const sp=b.querySelector("span"); if(sp) sp.innerHTML=ic(on?"heart":"heart-o"); }); return r; };
if(_albBlk) albBlk=function(pid){ if(!KT.user) return _albBlk.apply(this,arguments);
  if(KT.albDom){ const on=_albSet&&_albSet().has(pid), m=_albHave&&_albHave().has(pid);
    return `<div class="blk albblk"><div class="hd">${ic("album","s")} Album domowy <span class="kt-dom-badge">tylko odczyt</span></div>
    <div class="kt-alb-row2"><select data-albsel aria-label="Wybierz album">${ktAlbOpts()}</select><small class="hint">${on?(m?"W albumie domowym (zaznaczone: mam).":"W albumie domowym."):"Zmień album, aby edytować."}</small></div></div>`; }
  if(String(pid).startsWith("x:")||!PRINTS[pid]) return `<div class="blk albblk"><div class="hd">${ic("album","s")} Album konta</div><small class="hint">Album konta obsługuje tylko karty z Pokédexu.</small></div>`;
  const al=ktAlbCur(); if(!al) return `<div class="blk albblk"><div class="hd">${ic("album","s")} Albumy konta</div><button class="btn" type="button" data-albnew>＋ Utwórz pierwszy album</button></div>`;
  const it=ktAlbPos(al,pid), on=!!(it&&(it.fav||it.n>0)), n=it?it.n||0:0, brak=it?it.brakuje||0:0, p=PRINTS[pid], av=p?KT.avail(p.k):null;
  const canAdd=av&&(av.unl||av.wolne>0)&&n<99;
  return `<div class="blk albblk"><div class="hd">${ic("album","s")} <select data-albsel aria-label="Wybierz album">${ktAlbOpts()}</select></div>
  <div class="kt-alb-row2"><button class="btn${on?" albon":""}" type="button" data-albtog="${esc2(pid)}" aria-pressed="${on}">${on?"♥ W albumie":"♡ Do albumu"}</button>
  <span class="kt-alb-qty" aria-label="Liczba kopii w albumie"><button class="kt-qb" type="button" data-albn="-1" data-albp="${esc2(pid)}" aria-label="Wyjmij 1 kopię z albumu"${n>0?"":" disabled"}>${ic("minus","s")}</button><b title="w albumie">${n}</b><button class="kt-qb" type="button" data-albn="1" data-albp="${esc2(pid)}" aria-label="Odłóż 1 kopię do albumu"${canAdd?"":" disabled"}>${ic("plus","s")}</button></span>
  <small class="hint">${av?(av.unl?"bez limitu":`wolne: ${av.wolne}`):""}</small></div>
  ${brak>0?`<div class="kt-alb-warn" role="status">${ic("warn","s")} Brakuje ${brak} ${pl3(brak,"kopii","kopii","kopii")} w kolekcji.</div>`:""}</div>`; };
if(_albPaint) albPaint=function(){ if(!KT.user) return _albPaint.apply(this,arguments);
  try{ if(typeof arcPaint==="function") arcPaint(); }catch(e){}
  const t=document.querySelector("#ctabs [data-albtab]"), bar=$$("#albBar"); if(!t||!bar) return;
  t.setAttribute("aria-selected",!!S.alb); t.tabIndex=S.alb?0:-1; t.setAttribute("aria-controls","grid"); document.body.classList.toggle("albtab",!!S.alb);
  if(S.alb) $$("#ctabs").style.setProperty("--tcur","#c2185b");
  bar.hidden=!S.alb; const em=$$("#empty"); if(em&&em.dataset.t0==null) em.dataset.t0=em.textContent;
  if(!S.alb){ if(em) em.textContent=em.dataset.t0; return; }
  const al=ktAlbCur();
  if(KT.albDom){
    bar.innerHTML=`<label for="albSel">Album:</label><select id="albSel" data-albsel>${ktAlbOpts()}</select>
    <span class="kt-dom-badge">${ic("lock","xs")} Album domowy (tylko odczyt)</span>
    <button class="btn" type="button" data-albdom="0">Wróć do moich albumów</button>
    <div class="seg" role="group" aria-label="Pokaż w albumie">${[["","Wszystkie"],["n","Standard"],["x","Poza Standardem"]].map(([v,l])=>`<button type="button" data-albf="${v}" aria-pressed="${(S.albF||"")===v}">${l}</button>`).join("")}</div>`;
    const rinfo=$$("#rInfo"); if(rinfo) rinfo.innerHTML=`${LIST.length} w widoku · <span class="albcnt">tylko odczyt</span>`;
    if(em) em.textContent="Album domowy jest pusty lub nic nie pasuje do filtrów.";
    return;
  }
  const kopie=al?(al.pozycje||[]).reduce((s,x)=>s+(x.n||0),0):0, ulub=al?(al.pozycje||[]).filter(x=>x.fav||x.n>0).length:0, def=al?(al.pozycje||[]).reduce((s,x)=>s+(x.brakuje||0),0):0;
  bar.innerHTML=`<label for="albSel">Album:</label><select id="albSel" data-albsel>${ktAlbOpts()}</select>
   <button class="btn" type="button" data-albnew>＋ Nowy album</button>${al?`<button class="btn" type="button" data-albren>✎ Zmień nazwę</button><button class="btn" type="button" data-albdel>🗑 Usuń album</button>`:""}
   <div class="seg" role="group" aria-label="Pokaż w albumie">${[["","Wszystkie"],["n","Standard"],["x","Poza Standardem"]].map(([v,l])=>`<button type="button" data-albf="${v}" aria-pressed="${(S.albF||"")===v}">${l}</button>`).join("")}</div>
   <div class="seg" role="group" aria-label="Które karty masz">${[["","Wszystkie"],["h","Kopie w albumie"],["b","Tylko ♥"]].map(([v,l])=>`<button type="button" data-albh="${v}" aria-pressed="${(S.albH||"")===v}">${l}</button>`).join("")}</div>`;
  const rinfo=$$("#rInfo"); if(rinfo) rinfo.innerHTML=`${LIST.length} w widoku · <span class="albcnt">${kopie} ${pl3(kopie,"kopia","kopie","kopii")} · ♥ ${ulub}${def>0?` · ⚠ brakuje ${def}`:""}</span>`;
  if(em) em.textContent=!al?"Nie masz jeszcze albumu. Kliknij „＋ Nowy album” albo serduszko przy karcie.":ulub?"Żadna karta z albumu nie pasuje do filtrów.":`Album „${al.nazwa}” jest pusty. Otwórz dowolną kartę i naciśnij „♡ Do albumu”.`; };
// przechwycenie zdarzeń albumu dla zalogowanego użytkownika (capture)
document.addEventListener("click",async e=>{
  if(!KT.user) return;
  const t=e.target.closest&&e.target.closest("[data-albtog],[data-albmam],[data-albnew],[data-albren],[data-albdel],[data-albn],[data-albdom]");
  if(!t) return;
  if(t.dataset.albdom!=null){ e.preventDefault(); e.stopPropagation(); KT.albDom=t.dataset.albdom==="1"; if(typeof refresh==="function") refresh(); else ktAlbAfter(); return; }
  if(t.dataset.albn!=null){ e.preventDefault(); e.stopPropagation(); await ktAlbStepN(t.dataset.albp,Number(t.dataset.albn)); return; }
  if(t.dataset.albtog){ e.preventDefault(); e.stopPropagation(); await ktAlbToggleFav(t.dataset.albtog); return; }
  if(t.dataset.albmam){ e.preventDefault(); e.stopPropagation(); if(KT.albDom){ toast("Album domowy jest tylko do odczytu."); return; } await ktAlbStepN(t.dataset.albmam,albHave().has(t.dataset.albmam)?-1:1); return; }
  if(t.dataset.albnew!=null){ e.preventDefault(); e.stopPropagation();
    const n=ktPromptName("Nazwa nowego albumu:","Album "+(KT.albums.length+1)); if(!n) return;
    const r=await api("POST","albumy",{nazwa:n}); if(!r.ok){ toast(humErr(r.data,"Nie udało się utworzyć albumu.")); return; }
    KT.albDom=false; ktAlbReplace(r.data); if(typeof refresh==="function") refresh(); else ktAlbAfter(); toast(`Utworzono album „${r.data.nazwa}”.`); return; }
  if(t.dataset.albren!=null){ e.preventDefault(); e.stopPropagation(); const al=ktAlbCur(); if(!al) return;
    const n=ktPromptName("Nowa nazwa albumu:",al.nazwa); if(!n||n===al.nazwa) return;
    const r=await api("PUT","albumy/"+encodeURIComponent(al.id),{nazwa:n}); if(!r.ok){ toast(humErr(r.data,"Nie udało się zmienić nazwy.")); return; }
    ktAlbReplace(r.data); ktAlbAfter(); toast(`Zmieniono nazwę na „${r.data.nazwa}”.`); return; }
  if(t.dataset.albdel!=null){ e.preventDefault(); e.stopPropagation(); const al=ktAlbCur(); if(!al) return;
    const ok=await KT.albumDelete(al.id); if(ok){ KT.albId=KT.albums[0]?KT.albums[0].id:null; if(typeof refresh==="function") refresh(); else ktAlbAfter(); } return; }
},true);
document.addEventListener("change",e=>{
  if(!KT.user) return; const t=e.target; if(!t||!t.matches||!t.matches("[data-albsel]")) return;
  e.preventDefault(); e.stopPropagation();
  if(t.value==="__dom__"){ KT.albDom=true; } else { KT.albDom=false; KT.albId=t.value; }
  if(typeof refresh==="function") refresh(); else ktAlbAfter();
  if(typeof MODAL!=="undefined"&&MODAL&&!$$("#cardModal").hidden&&typeof openCard==="function") openCard(MODAL,true);
},true);
// migracja albumu domowego (jednorazowy arkusz gdy KT.set.migr_album === false)
async function maybeMigrAlbum(force){
  if(!KT.user||KT.set.migr_album!==false) return;
  const sk="knt-migr-skip-"+KT.user; if(!force) try{ if(sessionStorage.getItem(sk)==="1") return; }catch(e){}
  let dom=null; try{ const r=await fetch("api/album",{cache:"no-store"}); if(r.ok) dom=await r.json(); }catch(e){}
  const albums=dom&&Array.isArray(dom.albums)?dom.albums:[];
  const favSet=new Set(), mamSet=new Set();
  for(const al of albums){ for(const id of al.p||[]) if(!String(id).startsWith("x:")&&PRINTS[id]) favSet.add(id); for(const id of al.h||[]) if(!String(id).startsWith("x:")&&PRINTS[id]) mamSet.add(id); }
  const favIds=[...favSet], mamIds=[...mamSet].filter(id=>favSet.has(id));
  if(!favIds.length){ if(force){ toast("Album domowy jest pusty — nie ma czego kopiować."); } return; }
  const defName=KT.albums.length?KT.albums[0].nazwa:"Mój album";
  const rows=mamIds.slice(0,200).map(pid=>{ const p=PRINTS[pid], c=p&&BYKEY[p.k], st=p?bg(p,"t"):"";
    return `<li class="kt-migr-it"><input type="checkbox" data-mp="${esc2(pid)}"><span class="kt-th" style="${st}"></span><span class="kt-tx">${esc2(c?c.n:pid)}<small>${p?esc2(((SETS[p.s]&&SETS[p.s].c)||p.s)+" "+p.n):""}</small></span></li>`; }).join("");
  const el=layerOpen({onclose:()=>{ try{ sessionStorage.setItem(sk,"1"); }catch(e){} },html:`<div class="kt-grab"></div><div class="kt-sh"><div class="kt-tx"><h2 class="kt-h2" id="ktGt">Skopiować album domowy?</h2><p>Album domowy zostaje bez zmian.</p></div><button class="kt-x" type="button" data-kx aria-label="Zamknij">${ic("x")}</button></div>
    <label class="knt-sw" style="margin:6px 0"><input type="checkbox" id="ktMigrFav" checked><span>Skopiuj ♥ (${favIds.length}) do mojego albumu „${esc2(defName)}”</span></label>
    ${mamIds.length?`<div class="kt-migr-all"><span style="font-size:13px;font-weight:600">Zaznaczone jako posiadane (${mamIds.length})</span><button class="kt-btn sm" type="button" id="ktMigrAll">Zaznacz wszystkie</button></div>
      <p class="knt-hint" style="margin:0 0 4px">Domyślnie odznaczone. Wybrane karty dodadzą 1 kopię do Twojego albumu (i do Moich kart, jeśli nie masz wolnej).</p>
      <ul class="kt-migr-list" id="ktMigrL">${rows}</ul>${mamIds.length>200?`<p class="knt-hint">Pokazano 200 z ${mamIds.length} kart.</p>`:""}`:""}
    <div class="knt-err" id="ktMigrErr" role="alert"></div>
    <div class="kt-row2" style="margin-top:12px"><button class="kt-btn" type="button" id="ktMigrSkip">Pomiń</button><button class="kt-btn pri" type="button" id="ktMigrOk">Skopiuj wybór</button></div>`});
  const send=async(fav,mam)=>{ const b1=$$("#ktMigrOk",el), b2=$$("#ktMigrSkip",el); if(b1) b1.disabled=true; if(b2) b2.disabled=true;
    const body={fav,mam}; if(KT.albums.length) body.album=KT.albums[0].id; else body.nazwa="Mój album";
    const r=await api("POST","migracja/album-domowy",body);
    if(!r.ok){ if(b1) b1.disabled=false; if(b2) b2.disabled=false; const er=$$("#ktMigrErr",el); if(er) er.textContent=humErr(r.data,"Nie udało się skopiować albumu."); return; }
    KT.set.migr_album=true; layerClose(false);
    await loadAll(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); try{ if(typeof albRedraw==="function") albRedraw(); }catch(e){}
    if(!fav.length&&!mam.length) toast("Pominięto kopiowanie albumu domowego.");
    else { const dod=(r.data.dodano_do_kolekcji||[]).reduce((s,x)=>s+(x.n||0),0); toast(`Skopiowano do „${(r.data.album&&r.data.album.nazwa)||defName}” (♥ ${fav.length}, kopii: ${mam.length}${dod?`, dodano do Moich kart: ${dod}`:""}).`); } };
  const allB=$$("#ktMigrAll",el); if(allB) allB.onclick=()=>{ const cbs=[...el.querySelectorAll("[data-mp]")]; const want=cbs.some(x=>!x.checked); cbs.forEach(x=>x.checked=want); allB.textContent=want?"Odznacz wszystkie":"Zaznacz wszystkie"; };
  $$("#ktMigrSkip",el).onclick=()=>send([],[]);
  $$("#ktMigrOk",el).onclick=()=>{ const fav=$$("#ktMigrFav",el).checked?favIds:[]; const mam=[...el.querySelectorAll("[data-mp]:checked")].map(x=>x.dataset.mp); send(fav,mam); };
}
KT.maybeMigrAlbum=maybeMigrAlbum;
// ---- usuwanie albumu konta ----
KT.albumDelete=async function(id){ const al=KT.albums.find(a=>a.id===id); if(!al) return false; const kopie=(al.pozycje||[]).reduce((s,x)=>s+(x.n||0),0);
  if(kopie>0){ const ok=await ktConfirm({title:`Usunąć album „${esc2(al.nazwa)}”?`,html:`Leży w nim <b>${kopie}</b> ${pl3(kopie,"kopia","kopie","kopii")}. Wrócą do wolnych w Moich kartach.`,ok:"Usuń album",okIcon:"x"}); if(!ok) return false; }
  const r=await api("DELETE","albumy/"+encodeURIComponent(id)+(kopie>0?"?potwierdzone=1":"")); if(!r.ok){ toast(humErr(r.data,"Nie udało się usunąć albumu.")); return false; }
  const snap=JSON.parse(JSON.stringify(al)); await settle((r.data.zwolnione||[]).map(z=>z.k)); KT.dirty=true;
  ktToast({lead:"alb",icon:"album",ms:9000,html:kopie>0?`Usunięto album „${esc2(snap.nazwa)}”. ${kopie} ${pl3(kopie,"kopia wróciła","kopie wróciły","kopii wróciło")} do wolnych.`:`Usunięto album „${esc2(snap.nazwa)}”.`,undo:async()=>{ const c=await api("POST","albumy",{nazwa:snap.nazwa,id:snap.id}); if(!c.ok){ toast(humErr(c.data,"Nie udało się cofnąć.")); return; } for(const it of snap.pozycje||[]){ await api("PUT",`albumy/${snap.id}/pozycje/${it.print}`,{fav:!!it.fav,n:it.n||0}); } await settle([]); KT.dirty=true; toast("Przywrócono album."); }}); return true; };
/* @if !kolekcja_lokalna */
// ---- start: przycisk tylko gdy backend kont odpowiada ----
(async function init(){
  const st=await api("GET","status"); if(!st.ok||!st.data||st.data.konta!==true) return;   // brak backendu = nic nie pokazujemy
  KT.on=true; KT.reg=!!st.data.rejestracja; document.body.insertAdjacentHTML('beforeend',SPR); albTab(); const top=$$("header.top"); if(!top) return;
  const b=document.createElement("button"); b.className="btn"; b.id="kntBtn"; b.type="button"; b.onclick=()=>open(KT.user?"menu":"login",{}); const th=$$("#themeBtn"); if(th) th.before(b); else top.appendChild(b);
  const dbar=$$("#dkfBar"); if(dbar){ const b2=document.createElement("button"); b2.type="button"; b2.id="kntBtn2"; b2.className="dkfb"; b2.innerHTML='<span aria-hidden="true">'+KT.ic("user")+'</span>'; b2.onclick=()=>open(KT.user?"menu":"login",{}); const fs=$$("#dkfFs"); if(fs) dbar.insertBefore(b2,fs); else dbar.appendChild(b2); }   // edytor pelnoekranowy (gym-talie-full) ukrywa naglowek: osobny przycisk konta w jego pasku
  { const nm=$$("#dkfBar .dkfnm"); if(nm&&!$$("#kntDkIc")){ const i=document.createElement("span"); i.id="kntDkIc"; i.className="kt-dkic"; i.hidden=true; i.title="Talia z moich kart"; i.innerHTML=ic("box","s")+'<span class="kt-sr">Talia z moich kart</span>'; nm.before(i); } }
  if(st.data.zalogowany){ KT.user=st.data.nazwa; await loadAll(); await pullDecks(); syncCampFromRemote(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); try{ if(typeof albRedraw==="function") albRedraw(); }catch(e){} } paintBtn();
  if(KT.user&&KT.set.migr_album===false) setTimeout(()=>maybeMigrAlbum(),400);
  window.addEventListener("hashchange",()=>{ if(KT.view) close(); if(scr) scrClose(false); if(KT.user&&location.hash==="#gym") maybePushLocalCamp(); });
})();
/* @endif */
/* @if kolekcja_lokalna */
/* @include js/19c-kolekcja-lokalna-ui.js */
/* @endif */
})();
