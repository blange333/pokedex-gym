/* ===== Ustawienia (zębatka w nagłówku każdej zakładki): wygląd Retro, kod gracza i propozycja zmiany ===== */
const UST_MAX=1800;
/* @if pages */
/* @if konta_pin */
function ustKodHtml(){ const k=pgKod(), ok=pgRepOk(), kt=pgKonto(), wl=PG_KST&&PG_KST.wlaczone; if(kt||wl) return `<p class="hint">${kt?`<b data-no-i18n>${esc(kt.nazwa)}</b>. ${ok?"Zapisujesz talie i albumy na swoim koncie.":"Brak połączenia albo sesja wygasła."}`:k?"Kod działa jak dotąd. Załóż konto, żeby logować się nazwą i PIN-em.":"Na koncie masz swoje talie i albumy na każdym urządzeniu."}</p><button type="button" class="btn" data-pgkod data-ustzam>${kt?"Konto i PIN":k?"Załóż konto":"Zaloguj się"}</button>${k&&!kt?` <button type="button" class="btn" data-pgkod="kod" data-ustzam>Zmień kod</button>`:""}${pgAdmin()?` <button type="button" class="btn" data-pgpanel data-ustzam>Panel administratora</button>`:""}`; return `<p class="hint">${ok?"Kod jest zatwierdzony: talie i albumy zapisują się na Twoim koncie.":k?"Kod nie działa: sprawdź, czy jest poprawny, i połączenie z internetem.":"Z kodem masz swoje talie i albumy na każdym urządzeniu."}</p><button type="button" class="btn" data-pgkod data-ustzam>${k?"Zmień kod":"Wpisz kod"}</button>`; }
/* @else */
function ustKodHtml(){ const k=pgKod(), ok=pgRepOk(); return `<p class="hint">${ok?"Kod jest zatwierdzony: talie i albumy zapisują się na Twoim koncie.":k?"Kod nie działa: sprawdź, czy jest poprawny, i połączenie z internetem.":"Z kodem masz swoje talie i albumy na każdym urządzeniu."}</p><button type="button" class="btn" data-pgkod data-ustzam>${k?"Zmień kod":"Wpisz kod"}</button>`; }
/* @endif */
const ustMozna=()=>!!pgKod();
/* kto jest zalogowany: imię z kodu przy zębatce w każdej zakładce. Reszta kodu działa jak hasło, więc jej nie pokazujemy */
/* @if konta_pin */
function ustImie(k){ const kt=pgKonto(); if(kt&&k===pgKod()) return kt.nazwa; if(pgSesja(k)) return "Konto"; const i=k.lastIndexOf("-"), n=i>1?k.slice(0,i):k.slice(0,3)+"…"; return n.charAt(0).toUpperCase()+n.slice(1).toLowerCase(); }
/* @else */
function ustImie(k){ const i=k.lastIndexOf("-"), n=i>1?k.slice(0,i):k.slice(0,3)+"…"; return n.charAt(0).toUpperCase()+n.slice(1).toLowerCase(); }
/* @endif */
let ustKtoS=null;
function ustKto(){ const k=pgKod(), ok=pgRepOk(), sig=k+"|"+ok; if(sig===ustKtoS) return; ustKtoS=sig; try{ if(campKto(ok)&&GYM.tab==="camp"&&!GP.G) renderGym(); }catch(x){} /* inny gracz = inny postęp Przygody */
  document.querySelectorAll("[data-ust]").forEach(b=>{ let e=b.querySelector(".ustkto"); if(!k){ if(e) e.remove(); b.classList.remove("ma-kto"); b.setAttribute("aria-label","Ustawienia"); b.title="Ustawienia"; return; }
    if(!e){ e=document.createElement("span"); e.className="ustkto"; e.setAttribute("data-no-i18n",""); b.prepend(e); } const n=ustImie(k); e.textContent=n; e.classList.toggle("zly",!ok); b.classList.add("ma-kto");
    const t=ok?`Zalogowany gracz: ${n}. Ustawienia`:`Kod gracza ${n} nie działa albo brak internetu. Ustawienia`; b.title=t; b.setAttribute("aria-label",t); }); }
setInterval(()=>{ if(!document.hidden) ustKto(); },1000);
function ustWyslij(d){ return fetch(ZBIERACZ_URL,{method:"POST",headers:{"Content-Type":"application/json","X-Kod":pgKod()},body:JSON.stringify(d)}).then(r=>r.ok).catch(()=>false); }
/* @else */
function ustKodHtml(){ return `<p class="hint">Tutaj kod nie jest potrzebny: talie i album zapisują się na tym serwerze. Kod działa na stronie publicznej.</p>${window.OPIEKUN?`<p class="hint">${OPIEKUN.ok()?"Jesteś zalogowany jako opiekun kart.":"Karty zmienia tylko opiekun."}</p><button type="button" class="btn" data-opiekun data-ustzam>${OPIEKUN.ok()?"Wyloguj opiekuna":"Zaloguj opiekuna"}</button>`:""}`; }
const ustMozna=()=>true;
function ustWyslij(d){ return fetch("api/gym/game",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(d)}).then(r=>r.ok).catch(()=>false); }
/* @endif */
function ustOpen(){ let dl=document.getElementById("ustDlg"); if(dl) dl.remove(); dl=document.createElement("dialog"); dl.id="ustDlg"; dl.className="gprepdlg"; dl.setAttribute("aria-labelledby","ustT");
  const m=ustMozna(); dl.innerHTML=`<form class="gprepf"><b id="ustT">Ustawienia</b>
   <section class="ust-s"><h3>Wygląd</h3><button type="button" class="ust-sw" role="switch" data-ustretro aria-checked="${SKIN==="gb"}"><span>Retro</span><i aria-hidden="true"></i></button></section>
   <section class="ust-s"><h3><label for="ustLang">Język aplikacji</label></h3><select id="ustLang" class="langsel" aria-label="Język aplikacji"><option value="pl">PL</option><option value="en">EN</option><option value="both">PL + EN</option><option value="learn">Nauka EN</option></select></section>
   <section class="ust-s"><h3>Kod gracza</h3>${ustKodHtml()}</section>
/* @if kolekcja_lokalna */
   ${window.KT&&KT.ustHtml?`<section class="ust-s"><h3>Moje karty</h3>${KT.ustHtml()}</section>`:""}
/* @endif */
   <section class="ust-s"><h3><label for="ustTx">Zaproponuj zmianę</label></h3>${m?`<textarea id="ustTx" maxlength="${UST_MAX}" placeholder="Co poprawić albo dodać?"></textarea><p class="hint ust-st" role="status"></p><button type="submit" class="btn primary">Wyślij propozycję</button>`:`<p class="hint">Żeby wysłać propozycję, najpierw wpisz kod gracza.</p>`}</section>
   <div class="gprepb"><button type="button" class="btn" data-ustzam>Zamknij</button></div></form>`;
  document.body.append(dl); const st=dl.querySelector(".ust-st"), tx=dl.querySelector("#ustTx"), ok=dl.querySelector('[type="submit"]');
  dl.addEventListener("click",e=>{ if(e.target===dl||(e.target.closest&&e.target.closest("[data-ustzam]"))) dl.close(); }); dl.addEventListener("close",()=>dl.remove());
/* @if kolekcja_lokalna */
  { const kb=dl.querySelector("[data-ustkol]"); if(kb) kb.onclick=()=>{ dl.close(); if(KT.openKol) KT.openKol({}); }; }
/* @endif */
  dl.querySelector("[data-ustretro]").onclick=e=>{ $("#skinBtn").click(); e.currentTarget.setAttribute("aria-checked",String(SKIN==="gb")); };
  const ul=dl.querySelector("#ustLang"); if(ul){ try{ if(typeof S!=="undefined"&&S.lang) ul.value=S.lang; }catch(e){} ul.onchange=()=>{ const b=document.querySelector(`#langSeg button[data-l="${ul.value}"]`); if(b) b.click(); }; }
  dl.querySelector("form").onsubmit=async e=>{ e.preventDefault(); if(!tx||ok.disabled) return; const t=tx.value.trim(); if(t.length<3){ st.textContent="Napisz, co zmienić."; tx.focus(); return; }
    ok.disabled=true; st.textContent="Wysyłam…";
    const d={typ:"zgloszenie",sugestia:true,opis:"[Sugestia] "+t,tura:0,stol:[{},{}],log:[],talie:[],ekran:(location.hash||"#").slice(0,60),okno:innerWidth+"x"+innerHeight};
    const r=await ustWyslij(d); ok.disabled=false; if(r){ dl.close(); toast("Dzięki! Propozycja wysłana."); } else st.textContent="Nie udało się wysłać. Tekst zostaje, spróbuj jeszcze raz."; };
  try{ dl.showModal(); }catch(e){ dl.setAttribute("open",""); } }
document.addEventListener("click",e=>{ if(e.target.closest&&e.target.closest("[data-ust]")) ustOpen(); });
