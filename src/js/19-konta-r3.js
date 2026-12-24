/* gym-konta */
(function(){
"use strict";
if((typeof PAGES!=="undefined"&&PAGES)||location.protocol==="file:") return;   // GitHub Pages / plik lokalny: bez kont, bez żądań
const KT=window.KT={on:false,reg:false,user:null,col:{},set:{energia_bez_limitu:true},decks:{},view:null,_sig:""};
const $$=(s,r)=>(r||document).querySelector(s), esc2=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
async function api(m,path,body){
  try{ const r=await fetch("api/konta/"+path,{method:m,credentials:"same-origin",cache:"no-store",headers:body!==undefined?{"Content-Type":"application/json"}:{},body:body!==undefined?JSON.stringify(body):undefined});
    let d=null; try{ d=await r.json(); }catch(e){} return {ok:r.ok,status:r.status,data:d||{}}; }catch(e){ return {ok:false,status:0,data:{error:"Brak połączenia z serwerem."}}; }
}
KT.api=api;
const HE={skad_zabrac:"Nie masz wolnej kopii tej karty — leży w albumie lub talii.",brak_kart:"Nie masz tylu kart.",za_malo_w_zrodle:"W tym miejscu nie ma już tylu kopii.",wymagane_potwierdzenie:"Wymagane potwierdzenie.",talia_nie_z_moich_kart:"Ta talia nie jest z Moich kart.",wymaga_logowania:"Zaloguj się ponownie.",zly_pin:"Zła nazwa lub PIN."};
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
function open(view,arg){ const o=ov(); if(o.hidden) lastF=document.activeElement; o.hidden=false; KT.view=view; document.body.classList.add("modal-open"); VIEWS[view](arg||{}); const f=$$("#kntBody input:not([type=checkbox]),#kntBody button.pri"); if(f&&innerWidth>760) f.focus(); }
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
 menu(){ body(`<h2 id="kntT">Konto: ${esc2(KT.user)}</h2><div class="knt-row" style="flex-direction:column;align-items:stretch">
  <button class="knt-b pri" type="button" data-go="kol">Moje karty</button><button class="knt-b" type="button" data-go="imp">Przenieś lokalne talie na konto</button>
  <button class="knt-b" type="button" data-go="pin">Zmień PIN</button><button class="knt-b" type="button" data-go="out">Wyloguj</button></div>
  <p class="knt-hint">Talie na koncie: ${Object.keys(KT.decks).length}. W edytorze wybierz „Z moich kart” przy talii, żeby karty były rozdzielane między talie.</p>`);
  $$("#kntBody").querySelectorAll("[data-go]").forEach(b=>b.onclick=async()=>{ const g=b.dataset.go; if(g==="out"){ await api("POST","wylogowanie",{}); KT.user=null; KT.col={}; KT.decks={}; paintBtn(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); close(); toast("Wylogowano."); } else open(g); }); },
 pin(){ body(`<h2 id="kntT">Zmień PIN</h2><form id="kntF"><label for="kntP">Obecny PIN</label><input id="kntP" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" required>
  <label for="kntP2">Nowy PIN (4–6 cyfr)</label><input id="kntP2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" required><div class="knt-err" id="kntErr" role="alert"></div>
  <div class="knt-row"><button class="knt-b pri grow" type="submit">Zapisz</button><button class="knt-b" type="button" data-b>Wróć</button></div></form>`);
  $$("[data-b]").onclick=()=>open("menu"); $$("#kntF").onsubmit=async e=>{ e.preventDefault(); const r=await api("POST","zmiana-pin",{pin:$$("#kntP").value,nowy:$$("#kntP2").value}); if(!r.ok) return err(r.data.error); toast("PIN zmieniony."); open("menu"); }; },
 imp(){ const ids=Object.keys(DECKS).filter(i=>!KT.decks[i]); body(`<h2 id="kntT">Przenieść lokalne talie na konto?</h2><p style="font-size:14px">Talii w tej przeglądarce, których nie ma na koncie: <b>${ids.length}</b>. Kopie lokalne zostają jako kopia zapasowa.</p>
  ${ids.slice(0,12).map(i=>`<div class="knt-hint">• ${esc2(DECKS[i].name)}</div>`).join("")}${ids.length>12?`<div class="knt-hint">… i ${ids.length-12} więcej</div>`:""}<div class="knt-err" id="kntErr" role="alert"></div>
  <div class="knt-row"><button class="knt-b pri grow" type="button" data-y ${ids.length?"":"disabled"}>Przenieś</button><button class="knt-b grow" type="button" data-n>Nie teraz</button></div>`);
  $$("[data-n]").onclick=()=>{ markImp(); close(); }; const y=$$("[data-y]"); y.onclick=async()=>{ y.disabled=true; const t={}; for(const i of ids) t[i]={name:DECKS[i].name,cards:DECKS[i].cards};
    const r=await api("POST","import",{talie:t}); if(!r.ok){ y.disabled=false; return err(r.data.error); } markImp(); await loadAll(); redraw(); const o=r.data; toast(`Przeniesiono ${o.zaimportowane.length} talii${o.odrzucone.length?`, odrzucono ${o.odrzucone.length}`:""}.`); close(); }; },
 kol(a){ const q=(a.q||"").trim(), ql=q.toLowerCase(); let cs;
  if(ql.length>=2) cs=Object.values(BYKEY).filter(c=>c.n.toLowerCase().includes(ql)||((typeof plName==="function"&&plName(c))||"").toLowerCase().includes(ql)).sort((x,y)=>x.n.localeCompare(y.n)).slice(0,40);
  else cs=Object.keys(KT.col).map(k=>BYKEY[k]).filter(Boolean).sort((x,y)=>x.n.localeCompare(y.n));
  const tot=Object.values(KT.col).reduce((x,y)=>x+y,0), shown=cs.slice(0,200);
  body(`<h2 id="kntT">Moja kolekcja</h2><p class="knt-hint" style="margin:0 0 6px">Masz ${tot} kart (${Object.keys(KT.col).length} różnych).</p>${a.warn?`<div class="knt-warn" role="status">${esc2(a.warn)}</div>`:""}
  <label for="kntS" style="margin-top:4px">Szukaj karty (min. 2 litery)</label><input id="kntS" type="search" value="${esc2(q)}" autocomplete="off" placeholder="np. Pikachu">
  <ul class="knt-list" id="kntL">${shown.map(c=>{ const p=PRINTS[bestPrint(c)]; const n=KT.col[c.k]||0; return `<li class="knt-it"><span class="knt-th" style="${p?bg(p,"t"):""}"></span><span class="knt-nm">${esc2(c.n)}<small>${p?esc2((SETS[p.s]&&SETS[p.s].c)+" "+p.n):""}${c.basicE&&KT.set.energia_bez_limitu?" · bez limitu":""}</small></span>
   <span class="knt-q"><button class="knt-b" type="button" data-d="-1" data-k="${c.k}" aria-label="Mniej: ${esc2(c.n)}"${n?"":" disabled"}>−</button><b aria-label="Masz ${n}">${n}</b><button class="knt-b" type="button" data-d="1" data-k="${c.k}" aria-label="Więcej: ${esc2(c.n)}">+</button></span></li>`; }).join("")||`<li class="knt-hint">${ql.length>=2?"Brak wyników.":"Kolekcja jest pusta — wyszukaj kartę powyżej albo użyj importu."}</li>`}</ul>
  ${cs.length>shown.length?`<p class="knt-hint">Pokazano ${shown.length} z ${cs.length}. Zawęź wyszukiwanie.</p>`:""}
  <label class="knt-sw" style="margin-top:12px"><input type="checkbox" id="kntEn" ${KT.set.energia_bez_limitu?"checked":""}> Energie podstawowe bez limitu</label>
  <div class="knt-row"><button class="knt-b grow" type="button" data-io="exp">Eksport (tekst)</button><button class="knt-b grow" type="button" data-io="imp">Import (tekst)</button><button class="knt-b" type="button" data-b>Wróć</button></div>`);
  const S=$$("#kntS"); let tm=null; S.oninput=()=>{ clearTimeout(tm); tm=setTimeout(()=>{ const v=S.value; VIEWS.kol({q:v}); const s2=$$("#kntS"); s2.focus(); s2.setSelectionRange(v.length,v.length); },250); };
  $$("#kntL").onclick=e=>{ const b=e.target.closest("[data-d]"); if(!b) return; const k=b.dataset.k, n=Math.max(0,Math.min(999,(KT.col[k]||0)+Number(b.dataset.d)));
    if(n) KT.col[k]=n; else delete KT.col[k]; const li=b.closest("li"); li.querySelector("b").textContent=n; li.querySelector('[data-d="-1"]').disabled=!n;   // natychmiast; zapisy idą po kolei (kolejka)
    qPend++; qChain=qChain.then(async()=>{ const r=await api("POST","kolekcja/ustaw",{k,n}); qPend--; if(!r.ok){ await loadAll(); if(KT.view==="kol") VIEWS.kol({q,warn:humErr(r.data,"Nie udało się zmienić liczby kart.")}); return; }
      if(qPend>0) return; await loadAll(); const w=(r.data.ostrzezenia||[]).join(" "); if(KT.view==="kol"){ const y=$$("#kntBody").scrollTop; VIEWS.kol({q,warn:w}); $$("#kntBody").scrollTop=y; } redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); }).catch(()=>{ qPend=0; }); };
  $$("#kntEn").onchange=async e=>{ const r=await api("PUT","ustawienia",{energia_bez_limitu:e.target.checked}); if(r.ok){ KT.set=r.data; await loadAll(); redraw(); VIEWS.kol({q,warn:(KT.set.energia_bez_limitu?"":"Energie podstawowe liczą się teraz jak inne karty — uzupełnij ich liczbę w kolekcji.")}); } };
  $$("[data-b]").onclick=()=>open("menu"); $$("#kntBody").querySelectorAll("[data-io]").forEach(b=>b.onclick=()=>open(b.dataset.io==="exp"?"eksport":"import",{})); },
 eksport(){ body(`<h2 id="kntT">Eksport kolekcji</h2><textarea id="kntTa" readonly aria-label="Lista kart"></textarea><div class="knt-row"><button class="knt-b pri grow" type="button" data-c>Kopiuj</button><button class="knt-b" type="button" data-b>Wróć</button></div>`);
  const L=Object.entries(KT.col).map(([k,n])=>{ const c=BYKEY[k]; if(!c) return null; const p=PRINTS[bestPrint(c)]; return `${n} ${c.n}${p?" "+((SETS[p.s]&&SETS[p.s].c)||p.s)+" "+p.n:""}`; }).filter(Boolean).sort((a,b)=>a.replace(/^\d+ /,"").localeCompare(b.replace(/^\d+ /,"")));
  $$("#kntTa").value=L.join("\n"); $$("[data-b]").onclick=()=>open("kol"); $$("[data-c]").onclick=async()=>{ try{ await navigator.clipboard.writeText($$("#kntTa").value); toast("Skopiowano."); }catch(e){ $$("#kntTa").select(); toast("Zaznaczono — skopiuj ręcznie."); } }; },
 import(a){ body(`<h2 id="kntT">Import do kolekcji</h2><p class="knt-hint" style="margin:0">Jedna karta w wierszu: <code>3 Pikachu ex</code> albo <code>3 Pikachu ex SVI 057</code> (liczba, nazwa, opcjonalnie dodatek i numer).</p>
  <textarea id="kntTa" aria-label="Lista kart do importu" placeholder="4 Boss's Orders&#10;2 Pikachu ex SVI 057"></textarea>${a.msg?`<div class="knt-warn" role="status">${esc2(a.msg)}</div>`:""}<div class="knt-err" id="kntErr" role="alert"></div>
  <div class="knt-row"><button class="knt-b pri grow" type="button" data-m="add">Dodaj do kolekcji</button><button class="knt-b grow" type="button" data-m="rep">Zastąp kolekcję</button><button class="knt-b" type="button" data-b>Wróć</button></div>`);
  $$("[data-b]").onclick=()=>open("kol"); $$("#kntBody").querySelectorAll("[data-m]").forEach(b=>b.onclick=async()=>{ const R=parseList($$("#kntTa").value); if(!Object.keys(R.col).length) return err("Nie rozpoznano żadnej karty.");
    const nowa=b.dataset.m==="rep"?{}:{...KT.col}; for(const [k,n] of Object.entries(R.col)) nowa[k]=Math.min(999,(nowa[k]||0)+n);
    const r=await api("PUT","kolekcja",{karty:nowa}); if(!r.ok) return err(r.data.error); await loadAll(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid();
    const msg=`Zaimportowano ${Object.keys(R.col).length} kart.`+(R.nie.length?` Nierozpoznane (${R.nie.length}): ${R.nie.slice(0,5).join("; ")}${R.nie.length>5?"…":""}.`:"")+(R.amb.length?` Kilka wersji tej nazwy — wybrano pierwszą: ${R.amb.slice(0,4).join(", ")}.`:"")+((r.data.ostrzezenia||[]).length?" "+r.data.ostrzezenia.join(" "):"");
    VIEWS.kol({warn:msg}); }); },
 braki(a){ body(`<h2 id="kntT">${esc2(a.tytul||"Brakuje kart")}</h2><p style="font-size:14px;margin:0 0 6px">${esc2(a.opis||"Część kart jest zajęta w innych taliach lub nie ma ich w kolekcji.")}</p><ul class="knt-list">${(a.braki||[]).map(b=>`<li class="knt-it"><span class="knt-nm"><b>${esc2(b.nazwa)}</b><small>potrzeba ${b.potrzeba}, masz ${b.masz}${Object.keys(b.zajete_w_innych||{}).length?", zajęte w: "+Object.entries(b.zajete_w_innych).map(([i,n])=>esc2((KT.decks[i]&&KT.decks[i].nazwa)||i)+" ×"+n).join(", "):""} → dostępne ${b.dostepne}</small></span><b style="color:var(--bad)">−${b.brakuje}</b></li>`).join("")}</ul>
  <div class="knt-row"><button class="knt-b pri grow" type="button" data-b>OK</button><button class="knt-b grow" type="button" data-kol>Moja kolekcja</button></div>`); $$("[data-b]").onclick=close; $$("[data-kol]").onclick=()=>open("kol"); },
 zajete(){ const d=DECK; const rows=[]; for(const [k,mam] of Object.entries(KT.col)){ const inne={}; for(const x of Object.values(KT.decks)){ if(!x.own||(d&&x.id===d.id)) continue; let n=0; for(const [pid,q] of Object.entries(x.karty)){ const p=PRINTS[pid]; if(p&&p.k===k) n+=q; } if(n) inne[x.nazwa]=n; } if(Object.keys(inne).length) rows.push({c:BYKEY[k],mam,inne,tu:deckQtyByKey(k)}); }
  rows.sort((a,b)=>a.c.n.localeCompare(b.c.n)); body(`<h2 id="kntT">Zajęte w innych taliach</h2><p class="knt-hint" style="margin:0">Karty z kolekcji użyte w innych taliach w trybie „Tylko posiadane”.</p><ul class="knt-list">${rows.map(r=>{ const z=Object.values(r.inne).reduce((a,b)=>a+b,0); return `<li class="knt-it"><span class="knt-nm"><b>${esc2(r.c.n)}</b><small>masz ${r.mam} · zajęte ${z} (${Object.entries(r.inne).map(([n,q])=>esc2(n)+" ×"+q).join(", ")}) → dostępne ${Math.max(0,r.mam-z-r.tu)}</small></span></li>`; }).join("")||`<li class="knt-hint">Żadne karty nie są zajęte w innych taliach.</li>`}</ul><div class="knt-row"><button class="knt-b pri grow" type="button" data-b>OK</button></div>`); $$("[data-b]").onclick=close; }
};
function parseList(txt){ const col={},nie=[],amb=[]; const bySet={};
  for(const line of String(txt).split(/\r?\n/)){ const t=line.trim(); if(!t||t.startsWith("#")||t.startsWith("//")) continue; const m=t.match(/^(\d{1,3})\s*x?\s+(.+)$/i); if(!m){ nie.push(t.slice(0,30)); continue; } const n=+m[1]; let rest=m[2].trim(), k=null;
    const m2=rest.match(/^(.*\S)\s+([A-Za-z0-9-]{2,8})\s+(\d{1,3}[A-Za-z]?)$/); if(m2){ const code=m2[2].toLowerCase(), num=m2[3].replace(/^0+(?=\d)/,""); for(const p of Object.values(PRINTS)){ const sc=(SETS[p.s]&&SETS[p.s].c||"").toLowerCase(); if((sc===code||p.s===code)&&String(p.n).replace(/^0+(?=\d)/,"")===num){ k=p.k; break; } } if(k) rest=null; }
    if(!k){ const nm=(rest||m2&&m2[0]||t).toLowerCase(); const cand=Object.values(BYKEY).filter(c=>c.n.toLowerCase()===nm||((typeof plName==="function"&&plName(c))||"").toLowerCase()===nm); if(!cand.length&&m2){ const nm2=m2[1].toLowerCase(); cand.push(...Object.values(BYKEY).filter(c=>c.n.toLowerCase()===nm2)); }
      if(cand.length){ k=cand[0].k; if(cand.length>1) amb.push(cand[0].n); } }
    if(k) col[k]=Math.min(999,(col[k]||0)+n); else nie.push(t.slice(0,40)); }
  return {col,nie,amb}; }
const markImp=()=>{ try{ localStorage.setItem("knt-imp-"+KT.user,"1"); }catch(e){} };
async function afterLogin(nazwa){ KT.user=nazwa; paintBtn(); await loadAll(); await pullDecks();
  let done=false; try{ done=localStorage.getItem("knt-imp-"+nazwa)==="1"; }catch(e){}
  const local=Object.keys(DECKS||{}).filter(i=>!KT.decks[i]); if(!done&&local.length) open("imp"); else { close(); toast("Zalogowano jako "+nazwa+"."); } redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); }
async function pullDecks(){ let ch=false; for(const [id,d] of Object.entries(KT.decks)){ if(!DECKS[id]){ DECKS[id]={id,name:d.nazwa,cards:{...d.karty},updated:Date.now()}; ch=true; } }
  if(ch){ lsSave(); for(const id of Object.keys(KT.decks)) if(DECKS[id]&&!DECKS[id].ver) _persist(DECKS[id]); } }
// ---- lustro talii na konto (serwer waliduje; 409 = cofnij lokalną zmianę) ----
const timers={}, _persist=persist, _remove=removeDeck;
let dChain=Promise.resolve(); const dq=f=>{ const p=dChain.then(f); dChain=p.catch(()=>{}); return p; };   // zapisy talii na konto po kolei (own liczone w chwili wysyłki)
async function mirror(id){ const d=DECKS[id]; if(!KT.user||!d) return; const own=KT.ownOf(id);
  const r=await api("PUT","talie/"+encodeURIComponent(id),{nazwa:d.name||"Talia",karty:d.cards,own});
  if(r.ok){ KT.decks[id]=r.data; KT.ix=null; paintOwn(); const za=r.data.z_albumu||[]; if(za.length){ const cf=r.data.cofnij||[]; await loadAlbums(); try{ updateTiles(za.map(z=>z.k)); renderDeck(); }catch(e){}
      const z=za[0], n=za.reduce((s,x)=>s+x.n,0); ktToast({lead:"alb",icon:"album",html:n>1?`Wzięto ${n} kopie z albumu „${esc2(z.album_nazwa)}”.`:`Wzięto 1 <b>${esc2(z.nazwa)}</b> z albumu „${esc2(z.album_nazwa)}”.`,undo:cf.length?async()=>{ for(const body of cf){ const u=await api("POST","przenies",body); if(!u.ok){ toast(humErr(u.data,"Nie udało się cofnąć.")); break; } } await settle(za.map(x=>x.k)); }:null}); } return; }
  if(r.status===409&&r.data.error==="brak_kart"){ const prev=KT.decks[id]; if(prev) d.cards={...prev.karty}; else d.cards={}; lsSave(); _persist(d); redraw(); rerenderGrid(); const b=r.data.braki||[]; if(b.length===1&&BYKEY[b[0].k]){ const c=BYKEY[b[0].k]; blockToast(c,KT.avail(c.k)); } else { toast("Nie masz tylu kart — zmiana cofnięta."); open("braki",{braki:b}); } return; }
  if(r.status===401){ KT.user=null; paintBtn(); toast("Sesja wygasła — zaloguj się ponownie."); return; }
  console.warn("konta: lustro talii",r.status,r.data.error);
}
persist=function(d){ _persist.apply(this,arguments); if(KT.user&&d&&d.id){ clearTimeout(timers[d.id]); const fast=KT._fast; KT._fast=false; timers[d.id]=setTimeout(()=>dq(()=>mirror(d.id)),fast?120:600); } };
removeDeck=function(id){ const r=_remove.apply(this,arguments); if(KT.user){ clearTimeout(timers[id]); delete KT.decks[id]; dq(()=>api("DELETE","talie/"+encodeURIComponent(id))); } return r; };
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
 ["undo",'<path d="M8 8H4V4"/><path d="M4.5 8A8 8 0 1 1 6 17"/>']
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
function layerClose(ret=true){ if(!layer) return; const l=layer; layer=null; l.root.remove(); window.removeEventListener("keydown",l.kd,true); if(l.opener) l.opener.setAttribute&&l.opener.setAttribute("aria-expanded","false"); document.body.classList.toggle("modal-open",!!document.querySelector(".modal:not([hidden]),.knt-ov:not([hidden])"));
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
function decorateDecks(){ if(!KT.user) return; document.querySelectorAll("#dkBox .dk").forEach(el=>{ const id=(el.querySelector("[data-dkopen]")||{dataset:{}}).dataset.dkopen; const n=el.querySelector(".dkn"); if(!n||n.querySelector(".kt-modeic")) return; if(KT.ownOf(id)){ n.insertAdjacentHTML("afterbegin",`<span class="kt-modeic" title="Talia z moich kart">${ic("box","s")}<span class="kt-sr">Z moich kart: </span></span>`); } }); }
const _renderDecks=typeof renderDecks==="function"?renderDecks:null;
if(_renderDecks) renderDecks=function(){ const r=_renderDecks.apply(this,arguments); try{ decorateDecks(); }catch(e){ console.warn(e); } return r; };
const _renderDeck=renderDeck; let busy=false;
renderDeck=function(){ const r=_renderDeck.apply(this,arguments); try{ KT.ix=null; paintOwn(); decorateRows(); paintChips(); const chg=autoChips(); if(chg) paintChips(); const sig=(DECK?DECK.id:"")+"|"+(KT.user||"")+"|"+(KT.ownOf(DECK&&DECK.id)?1:0); if(sig!==KT._sig&&!busy){ KT._sig=sig; busy=true; try{ if(chg&&typeof refresh==="function") refresh(); else if(typeof rerenderGrid==="function") rerenderGrid(); }finally{ busy=false; } } }catch(e){ console.warn(e); } return r; };
const _addCard=addCard, _setQty=setQty, _addQty=addQty, _tile=tileHtml;
const room=a=>a.wolne+(autoOn()?a.alb:0);
addCard=function(pid,delta=1){ if(delta>0&&DECK&&KT.ownOf(DECK.id)){ const p=PRINTS[pid]; if(p){ const c=BYKEY[p.k], a=KT.avail(c.k); if(!a.unl&&a.wolne<1){ if(a.take&&!(a.mam===0)){ KT._fast=true; } else { blockToast(c,a); return; } } } } return _addCard.apply(this,arguments); };
setQty=function(pid,n){ if(DECK&&KT.ownOf(DECK.id)){ const p=PRINTS[pid]; if(p){ const c=BYKEY[p.k], a=KT.avail(c.k), cur=deckQtyByKey(c.k); if(!a.unl&&n>cur+room(a)){ n=cur+room(a); if(n<=cur){ blockToast(c,a); return; } toast(`${c.n}: dostępnych kopii tylko ${room(a)}.`); } if(n>cur+a.wolne) KT._fast=true; } } return _setQty.call(this,pid,n); };
addQty=function(c,q,quiet){ if(DECK&&KT.ownOf(DECK.id)){ const a=KT.avail(c.k); if(!a.unl){ q=Math.min(q,room(a)); if(q<=0){ if(!quiet) blockToast(c,a); return 0; } if(q>a.wolne) KT._fast=true; } } return _addQty.call(this,c,q,quiet); };
tileHtml=function(o){ const h=_tile.apply(this,arguments); if(!KT.user||!o||o.x||!o.c||typeof h!=="string"||!h.startsWith('<div class="tile')||h.startsWith('<div class="tile trow')) return h; const c=o.c, p=o.p, a=KT.avail(c.k), own=a.dlaDeck;
  const cls=" kt"+(a.mam?"":" kt-dim")+(own&&a.tu>0?" kt-in":"")+(own&&a.brak>0&&a.tu>0?" kt-def":"");
  let r=h.replace('<div class="tile','<div class="tile'+cls).replace(/(<button class="thart[^>]*>)<span aria-hidden="true">([♥♡])<\/span>/,(m,b,g)=>`${b}<span aria-hidden="true">${ic(g==="♥"?"heart":"heart-o")}</span>`);
  const ab=KT.albP[p.id]; if(ab>0&&!own) r=r.replace('<div class="tmeta">',`<span class="kt-ab" title="${ab} w albumie">${ic("album","xs")}${ab}<span class="kt-sr"> w albumie</span></span><div class="tmeta">`);
  r=r.replace('<div class="tq',statHtml(c,a)+'<div class="tq').replace(/(data-tsub="[^"]*"[^>]*)>−<\/button>/,(m,b)=>`${b}>${ic("minus")}</button>`);
  if(own&&!a.unl&&a.wolne<1) r=r.replace(/(<button[^>]*class="tqadd)("[^>]*)>\+<\/button>/,(m,b,rest)=>{ const t=a.take&&a.mam>0; return `${b} ${t?"kt-take":"kt-lock"}${rest.replace(/aria-label="[^"]*"/,"")} aria-label="${t?"Weź 1 z albumu: ":"Brak wolnych kopii: "}${esc2(c.n)}">${t?ic("plus")+`<span class="kt-mini">${ic("album","xs")}</span>`:ic("lock","s")}</button>`; });
  else r=r.replace(/(<button[^>]*class="tqadd"[^>]*)>\+<\/button>/,(m,b)=>`${b}>${ic("plus")}</button>`);
  return r; };
// klik w ⓘ / pasek stanu (delegacja)
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-kd]"); if(!b||b.closest("#ktToast")) return; e.preventDefault(); e.stopPropagation(); hidePrev(); gdzieOpen(b.dataset.kd,b); },true);
// ---- start: przycisk tylko gdy backend kont odpowiada ----
(async function init(){
  const st=await api("GET","status"); if(!st.ok||!st.data||st.data.konta!==true) return;   // brak backendu = nic nie pokazujemy
  KT.on=true; KT.reg=!!st.data.rejestracja; document.body.insertAdjacentHTML('beforeend',SPR); albTab(); const top=$$("header.top"); if(!top) return;
  const b=document.createElement("button"); b.className="btn"; b.id="kntBtn"; b.type="button"; b.onclick=()=>open(KT.user?"menu":"login",{}); const th=$$("#themeBtn"); if(th) th.before(b); else top.appendChild(b);
  const dbar=$$("#dkfBar"); if(dbar){ const b2=document.createElement("button"); b2.type="button"; b2.id="kntBtn2"; b2.className="dkfb"; b2.innerHTML='<span aria-hidden="true">'+KT.ic("user")+'</span>'; b2.onclick=()=>open(KT.user?"menu":"login",{}); const fs=$$("#dkfFs"); if(fs) dbar.insertBefore(b2,fs); else dbar.appendChild(b2); }   // edytor pelnoekranowy (gym-talie-full) ukrywa naglowek: osobny przycisk konta w jego pasku
  { const nm=$$("#dkfBar .dkfnm"); if(nm&&!$$("#kntDkIc")){ const i=document.createElement("span"); i.id="kntDkIc"; i.className="kt-dkic"; i.hidden=true; i.title="Talia z moich kart"; i.innerHTML=ic("box","s")+'<span class="kt-sr">Talia z moich kart</span>'; nm.before(i); } }
  if(st.data.zalogowany){ KT.user=st.data.nazwa; await loadAll(); await pullDecks(); redraw(); if(typeof rerenderGrid==="function") rerenderGrid(); } paintBtn();
  window.addEventListener("hashchange",()=>{ if(KT.view) close(); });
})();
})();
