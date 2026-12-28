/* mp2 (#23, #14): odporny Multiplayer (limit czasu, ponawianie z rosnącą przerwą, jedna pętla odpytywania, ruch wysyłany jeden raz)
   i nowe lobby na telefonie. Zastępuje funkcje z 13-gym-play-mp.js (tam owinięte w @if !mp2). Serwer bez zmian. */
const MP_TMO = 10000, MP_BACK = [3000, 6000, 12000, 30000];
MP.gen = 0;        // zmienia się przy wyjściu z pokoju: spóźnione odpowiedzi są wtedy ignorowane
MP.fails = 0;      // kolejne nieudane próby (sieć lub błąd serwera 5xx)
MP.polling = false;
MP.wake = null;    // przerywa czekanie przed kolejną próbą ruchu (powrót sieci, „Spróbuj teraz”)
MP.sending = null; // ruch w drodze (jeden naraz)
MP.pick = false;   // lista talii rozwinięta
/* Odświeżanie w tle nie może przeszkadzać: rysujemy tylko, gdy coś się zmieniło, i nigdy w trakcie pisania imienia ani przeciągania karty */
function mpZajety(){ const a = document.activeElement; return !!(a && a.closest && a.closest("#gymMain .mp-lobby") && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) || (typeof GBD!=="undefined" && !!GBD.on); }
function mpRysuj(){
  const rm = MP.room, po = GP.G ? mpPendOwner(GP.G) : null, sig = JSON.stringify(MP.rid ? [MP.rid, MP.seq, rm&&rm.status, rm&&rm.players, rm&&rm.winner, MP.setupDone, MP.fails>0, po] : [MP.rooms, MP.err, MP.fails>0]);
  if(sig===MP.sig && document.querySelector("#gymMain .mp-lobby, #gymMain .gb-wrap")) return;
  if(mpZajety()){ MP.odloz = true; return; }
  MP.sig = sig; MP.odloz = false; renderGym();
}
document.addEventListener("focusout", ()=>setTimeout(()=>{ if(MP.odloz && !mpZajety()) mpRysuj(); }, 60));
/* miejsce w pokoju zapamiętane w przeglądarce: po awarii albo odświeżeniu wracasz do swojej gry */
const MP_MIEJSCE = "ptcg-mp-miejsce";
function mpZapamietaj(){ try{ if(MP.rid && MP.token) localStorage.setItem(MP_MIEJSCE, JSON.stringify({rid:MP.rid, seat:MP.seat, token:MP.token, t:Date.now()})); else localStorage.removeItem(MP_MIEJSCE); }catch(e){} }
async function mpWroc(){
  if(MP.rid || MP.wraca) return false; let m = null; try{ m = JSON.parse(localStorage.getItem(MP_MIEJSCE)||"null"); }catch(e){}
  if(!m || !m.token || Date.now()-m.t > 864e5){ if(m) mpZapamietaj(); return false; }
  MP.wraca = true; const gen = MP.gen;
  try{
    const r = await mpApi("/"+m.rid+"?since=0", "GET", undefined, m.token);
    if(gen!==MP.gen || MP.rid) return false;
    if(mpNetErr(r)) return false;
    const rm = r.data && r.data.room;
    if(!r.ok || !rm || rm.my_seat==null){ mpZapamietaj(); return false; }
    if(GYM.tab!=="mp" && (rm.status==="waiting"||rm.status==="lobby"||rm.status==="finished")){ await mpApi("/"+m.rid+"/leave", "POST", {}, m.token); mpZapamietaj(); return false; } /* gracz jest gdzie indziej: zwolnij miejsce */
    MP.rid = String(m.rid); MP.seat = rm.my_seat; MP.token = m.token; MP.room = rm; MP.seq = 0; MP.setupDone = false; MP.err = "";
    if(rm.status==="setup"||rm.status==="playing"){
      const cm = GP.coinMute; GP.coinMute = true; GP.noFx = true; /* odtwarzamy całą partię naraz, bez monet i efektów */
      try{ mpSyncRoom(); if(rm.my_setup_sent) MP.setupDone = true; if(!/^#gym/.test(location.hash)) location.hash = "#gym/play"; renderGym(); } finally { GP.coinMute = cm; GP.noFx = false; }
      toast("Wracasz do swojej gry."); mpSchedulePoll(); return true;
    }
    renderGym(); mpSchedulePoll(); return true;
  } finally { MP.wraca = false; }
}
/* poza pokojem: z poczekalni wychodzisz po 20 s, z trwającej gry po 2 min (wcześniej przypomnienie) */
const MP_POZA = {poczekalnia:20000, gra:120000};
function mpPilnuj(){
  if(!MP.rid){ MP.poza = 0; return; }
  const w = /^#gym/.test(location.hash) && (GYM.tab==="mp" || (GYM.tab==="play" && !!GP.pvp)), gra = !!(MP.room && (MP.room.status==="setup"||MP.room.status==="playing"));
  if(w){ MP.poza = 0; return; }
  if(!MP.poza){ MP.poza = Date.now(); toast(gra ? "Trwa Twoja gra. Wróć do pokoju w ciągu 2 minut." : "Za chwilę wyjdziesz z pokoju."); return; }
  if(Date.now()-MP.poza > (gra ? MP_POZA.gra : MP_POZA.poczekalnia)){ MP.poza = 0; mpLeave(true); toast(gra ? "Wyszedłeś z gry w Multiplayer." : "Wyszedłeś z pokoju."); }
}
setInterval(mpPilnuj, 2000);
/* start aplikacji: sprawdź raz, czy nie czeka zapamiętane miejsce */
{ let n = 0; const t = setInterval(()=>{ n++; let gotowe = typeof READY!=="undefined" && READY===true;
/* @if pages */
  gotowe = gotowe && pgRepOk();
/* @endif */
  if(gotowe || n>40) clearInterval(t); if(gotowe) mpWroc(); }, 500); }
window.addEventListener("pagehide", ()=>{ if(MP.rid && MP.token && MP.room && (MP.room.status==="waiting"||MP.room.status==="lobby"||MP.room.status==="finished")){ try{ fetch(MP.base+"/"+MP.rid+"/leave", {method:"POST", headers:mpHeaders(), body:"{}", keepalive:true}); localStorage.removeItem(MP_MIEJSCE); }catch(e){} } });
const mpNetErr = r => r.status === 0 || r.status >= 500;
function mpErrTxt(r){
  if(!r) return "Coś poszło nie tak.";
  if(r.status === 0) return "Brak połączenia. Spróbuj za chwilę.";
  if(r.status >= 500) return "Serwer ma kłopot. Spróbuj za chwilę.";
  const e = r.data && r.data.error;
  return ({room_full:"Pokój jest już pełny.", room_in_game:"W tym pokoju trwa gra.", unknown_room:"Nie ma takiego pokoju.", invalid_token:"Twoje miejsce wygasło. Wejdź do pokoju jeszcze raz.", not_playing:"Serwer zgubił start gry. Wyjdźcie obaj z pokoju i zacznijcie jeszcze raz.", not_in_setup:"Ten wybór jest już zapisany."})[e] || ("Nie udało się (" + (e || r.status) + ").");
}
function mpNoteNet(r){
  const was = MP.fails > 0;
  if(mpNetErr(r)) MP.fails++; else MP.fails = 0;
  const now = MP.fails > 0;
  if(!now && MP.wake){ const w = MP.wake; MP.wake = null; w(); }
  if(was !== now){
    if(was && !now) toast("Połączenie wróciło.");
    MP.sig = ""; mpRysuj();
  }
}
async function mpApi(path, method, body, token){
  const h = mpHeaders(); if(token==="-") delete h["X-Seat-Token"]; else if(token) h["X-Seat-Token"] = token;
  const opt = {method: method||"GET", headers: h};
  if(body!==undefined) opt.body = JSON.stringify(body);
  let ac = null, tm = null;
  try{ ac = new AbortController(); opt.signal = ac.signal; tm = setTimeout(()=>ac.abort(), MP_TMO); }catch(e){}
  let res;
  try{
    const r = await fetch(MP.base + path, opt);
    const data = await r.json().catch(()=>({error:"bad_json"}));
    res = {ok: r.ok, status: r.status, data};
  }catch(e){
    res = {ok:false, status:0, data:{error:"offline", message:"Brak połączenia z serwerem Multiplayer."}};
  }finally{ if(tm) clearTimeout(tm); }
  if(!(method==="POST" && /\/leave$/.test(path))) mpNoteNet(res);
  return res;
}
function mpRetryNow(){ if(MP.wake){ const w = MP.wake; MP.wake = null; w(); } if(MP.rid || GYM.tab==="mp") mpPollOnce(); }
function mpBackoff(){ return MP_BACK[Math.min(MP.fails, MP_BACK.length) - 1]; }
function mpSchedulePoll(){
  mpStopPoll();
  if(typeof document!=="undefined" && document.visibilityState==="hidden") return;
  if(GYM.tab!=="mp" && !GP.pvp) return;
  let ms = 4500;
  if(GP.pvp && MP.room){
    if(MP.room.status==="setup") ms = 1500;
    else if(MP.room.status==="playing"){
      const po = GP.G ? mpPendOwner(GP.G) : null;
      const myTurn = GP.G && (po!=null ? po===MP.seat : GP.G.cur===MP.seat);
      ms = myTurn ? 5000 : 1500; /* w swojej turze: szybciej widać, że rywal wyszedł */
    }
  }
  if(MP.fails > 0) ms = Math.max(ms, mpBackoff());
  MP.timer = setTimeout(mpPollOnce, ms);
}
if(typeof window!=="undefined") window.addEventListener("online", ()=>{ if(MP.fails>0 && (MP.rid || GYM.tab==="mp")) mpPollOnce(); });
/* dwa żądania w tej samej chwili mogły się na serwerze nadpisać: jeśli zginęło „Jestem gotowy” albo wybór na start, wyślij je jeszcze raz (serwer nie liczy ich podwójnie) */
async function mpPonow(){
  const rm = MP.room, gen = MP.gen; if(!rm || !MP.token || MP.busy || MP.sending) return;
  const me = (rm.players||[]).find(x=>x.seat===MP.seat); let r = null;
  if((rm.status==="lobby"||rm.status==="waiting") && MP.gotowy && me && !me.ready) r = await mpApi("/"+MP.rid+"/ready", "POST", {ready:true});
  else if(rm.status==="setup" && MP.setupDone && MP.setupCall && Date.now()-MP.setupT > 4000){ MP.setupT = Date.now(); r = await mpApi("/"+MP.rid+"/move", "POST", {expected_seq:0, call:MP.setupCall}); }
  if(r && gen===MP.gen && r.ok && r.data.room){ MP.room = r.data.room; mpSyncRoom(); mpRysuj(); }
}
async function mpPollOnce(){
  if(MP.polling) return;
  MP.polling = true; mpStopPoll();
  const gen = MP.gen, rid = MP.rid;
  try{
    if(rid){
      /* Odpytywanie z żetonem miejsca zapisuje stan pokoju na serwerze i mogło cofnąć ruch rywala zrobiony w tej samej chwili (pierwszy gracz nie mógł potem nic zagrać).
         Dlatego zwykle pytamy bez żetonu, a „jestem w pokoju” wysyłamy rzadko i nigdy podczas wyboru na start. */
      const zyje = !(MP.room && MP.room.status==="setup") && Date.now()-(MP.zyl||0) > 25000; if(zyje) MP.zyl = Date.now();
      const r = await mpApi("/"+rid+"?since="+MP.seq, "GET", undefined, zyje ? MP.token : "-");
      if(gen!==MP.gen || rid!==MP.rid) return;
      if(r.ok && r.data.room){
        if(zyje && r.data.room.my_seat==null){ mpWyrzucony(); return; }
        MP.room = r.data.room; mpSyncRoom(); mpRysuj(); await mpPonow();
      }
    } else if(GYM.tab==="mp"){
      await mpRefreshRooms(true); return;
    }
  } finally { MP.polling = false; }
  if(gen===MP.gen) mpSchedulePoll();
}
function mpWyrzucony(){ MP.gen++; MP.rid=null; MP.seat=null; MP.token=null; MP.room=null; MP.seq=0; MP.setupDone=false; MP.sending=null; MP.sig=""; GP.pvp=null; GP.G=null; mpZapamietaj(); if(GYM.tab==="play") GYM.tab="mp"; toast("Twoje miejsce w pokoju wygasło."); renderGym(); mpSchedulePoll(); }
async function mpRefreshRooms(fromPoll){
  const gen = MP.gen;
  const r = await mpApi("", "GET");
  if(gen!==MP.gen || MP.rid) return;
  if(r.ok && r.data.rooms){ MP.rooms = r.data.rooms; MP.err = ""; }
  else if(mpNetErr(r)) MP.err = "";
  else MP.err = mpErrTxt(r);
  mpRysuj();
  if(fromPoll) MP.polling = false;
  mpSchedulePoll();
}
async function mpJoin(rid){
  if(MP.busy) return; MP.busy = true;
  try{
    const dv = MP.deck || GP.me || "td0";
    const dobj = gpDeckObj(dv);
    if(!dobj){ MP.err = "Najpierw wybierz talię."; renderGym(); return; }
/* @if kreator */
    let fanPayload = null;
    if(window.FAN_REG&&FAN_REG.deckMaFan(dobj)){
      const rmInfo = (MP.rooms||[]).find(x=>x.id===rid);
      if(!rmInfo || rmInfo.fan_supported !== true){ MP.err = FAN_MP_MSG; renderGym(); return; }
      const ex = FAN_REG.eksportDoPokoju(dobj);
      if(!ex.ok){
        MP.err = ex.reason === "photo_limit"
          ? `Limit: najwyżej ${ex.max} własnych zdjęć na pokój (masz ${ex.photos}).`
          : "Brakuje części własnych kart na tym urządzeniu — usuń je z talii lub zsynchronizuj konto.";
        renderGym(); return;
      }
      fanPayload = ex.fan_cards;
    }
/* @endif */
    try{ localStorage.setItem("ptcg-mp-nick", MP.nick); }catch(e){}
    const joinBody = {nick: MP.nick, deck_name: dobj.name, deck_obj: dobj};
    if(typeof fanPayload !== "undefined" && fanPayload) joinBody.fan_cards = fanPayload;
    const r = await mpApi("/"+rid+"/join", "POST", joinBody);
    if(!r.ok){ toast(mpErrTxt(r)); if(!mpNetErr(r)) await mpRefreshRooms(); return; }
    MP.rid = rid; MP.seat = r.data.seat; MP.token = r.data.seat_token; MP.room = r.data.room; MP.seq = 0; MP.setupDone = false; MP.err = ""; MP.zyl = Date.now(); MP.gotowy = false; MP.setupCall = null; mpZapamietaj();
    renderGym(); mpSchedulePoll();
  } finally { MP.busy = false; }
}
async function mpToggleReady(){
  if(!MP.rid||!MP.token||MP.busy) return; MP.busy = true;
  try{
    const meP = (MP.room&&MP.room.players||[]).find(x=>x.seat===MP.seat);
    const next = !(meP&&meP.ready);
/* @if kreator */
    if(next && window.FAN_REG && FAN_REG.deckMaFan(gpDeckObj(MP.deck||GP.me||"td0"))){
      const rm0 = MP.room;
      const sup = !!(rm0 && rm0.fan_supported === true);
      const bothOk = sup && (rm0.players||[]).length===2 && (rm0.players||[]).every(p=>p.fan_ok===true);
      if(!bothOk){ MP.err = sup ? "Obaj gracze muszą najpierw kliknąć „Zgadzam się” na własne karty." : FAN_MP_MSG; toast(MP.err); renderGym(); return; }
    }
/* @endif */
    MP.gotowy = next; /* gdyby serwer zgubił kliknięcie, odpytywanie je ponowi */
    const r = await mpApi("/"+MP.rid+"/ready", "POST", {ready: next});
    if(r.ok && r.data.room){ MP.room = r.data.room; mpSyncRoom(); }
    else toast(mpErrTxt(r));
    renderGym(); mpSchedulePoll();
  } finally { MP.busy = false; }
}
async function mpLeave(cicho){ /* cicho = gracz jest w innej części aplikacji: nie przenosimy go do pokoi */
  const rid = MP.rid, token = MP.token;
  MP.gen++; MP.polling = false; if(MP.wake){ const w = MP.wake; MP.wake = null; w(); } MP.sending = null; mpStopPoll();
  MP.rid=null; MP.seat=null; MP.token=null; MP.room=null; MP.seq=0; MP.setupDone=false; MP.fails=0; GP.pvp=null; GP.G=null;
/* @if kreator */
  if(window.FAN_REG && typeof FAN_REG.wyczyscZPokoju === "function") FAN_REG.wyczyscZPokoju();
/* @endif */
  MP.sig=""; MP.poza=0; mpZapamietaj();
  if(!cicho){ GYM.tab="mp"; renderGym(); }
  if(rid && token) mpApi("/"+rid+"/leave", "POST", {}, token); // bez czekania: wyjście ma być natychmiast
  if(!cicho) await mpRefreshRooms();
}
async function mpRematch(){
  if(!MP.rid||!MP.token) return;
  const r = await mpApi("/"+MP.rid+"/rematch", "POST", {});
  if(r.ok && r.data.room){ MP.room=r.data.room; MP.seq=0; MP.setupDone=false; GP.pvp=null; GP.G=null; GYM.tab="mp"; renderGym(); mpSchedulePoll(); }
  else toast(mpErrTxt(r));
}
/* Ruch: jeden naraz, ten sam expected_seq przy każdej próbie. 409 z listą ruchów = stosujemy je raz (po numerze seq),
   więc ruch, który jednak dotarł, nie zostanie zdublowany ani wysłany drugi raz. */
async function mpSendMove(call){
  if(!MP.rid||!MP.token) return;
  if(MP.sending){ toast("Poczekaj, wysyłam poprzedni ruch."); return; }
  const gen = MP.gen, exp = MP.seq;
  MP.sending = {call, exp}; renderGym();
  let n = 0;
  try{
    for(;;){
      const r = await mpApi("/"+MP.rid+"/move", "POST", {expected_seq: exp, call});
      if(gen!==MP.gen) return;
      if(mpNetErr(r)){
        n++; const ms = MP_BACK[Math.min(n, MP_BACK.length) - 1];
        await new Promise(ok=>{ const t = setTimeout(()=>{ MP.wake = null; ok(); }, ms); MP.wake = ()=>{ clearTimeout(t); ok(); }; });
        if(gen!==MP.gen) return;
        continue;
      }
      if(r.status===409 && r.data.calls){
        for(const rec of r.data.calls){ if(rec.seq>MP.seq){ mpApplyCall(rec); MP.seq=rec.seq; } }
      } else if(r.data && r.data.room){ MP.room = r.data.room; mpSyncRoom(); }
      else if(!r.ok) toast(mpErrTxt(r));
      break;
    }
  } finally { if(gen===MP.gen){ MP.sending = null; renderGym(); mpSchedulePoll(); } }
}

/* ---------- widok ---------- */
function mpNetHtml(){
  if(MP.fails<=0) return "";
  const nx = Math.round(mpBackoff()/1000);
  return `<div class="mp-net" role="status" aria-live="polite"><span class="mp-net-ic">📡</span><span><b>Brak połączenia, próbuję ponownie…</b><small>Nic nie robisz źle. Następna próba za chwilę (co ${nx} s).${MP.sending?" Twój ruch czeka i wyśle się sam.":""}</small></span><button type="button" class="btn" onclick="mpRetryNow()">Spróbuj teraz</button></div>`;
}
function mpPoddaj(){ if(MP.room && (MP.room.status==="setup"||MP.room.status==="playing") && !confirm("Poddać partię i wyjść z pokoju?")) return; mpLeave(); }
function mpBannerHtml(){
  if(!GP.pvp||!MP.room) return "";
  const G = GP.G, rm = MP.room;
  let txt = "";
  if(rm.status==="setup"){
    if(!MP.setupDone){
      txt = `<strong>👥 ${esc(mpName(MP.rid))}:</strong> wybierz Pokémona na start (rywal go nie widzi)`;
    } else txt = `<strong>👥 ${esc(mpName(MP.rid))}:</strong> ⏳ Czekam, aż rywal wybierze Pokémona…`;
  } else if(rm.status==="finished"){
    const win = rm.winner===MP.seat;
    txt = `<strong>👥 ${esc(mpName(MP.rid))} · Koniec: ${win?"wygrałeś!":"przegrałeś"}</strong> <button type="button" class="btn" onclick="mpRematch()">🔄 Jeszcze raz</button> <button type="button" class="btn" onclick="mpLeave()">Wyjdź</button>`;
  } else if(MP.sending){
    txt = `<strong>👥 ${esc(mpName(MP.rid))}:</strong> 📤 Wysyłam ruch…`;
  } else if(G && mpGetPend(G) && mpPendOwner(G)!==MP.seat){
    txt = `<strong>👥 ${esc(mpName(MP.rid))}:</strong> ⏳ ${mpPendWaitTxt(G)}`;
  } else if(G && mpGetPend(G) && mpPendOwner(G)===MP.seat){
    txt = `<strong>👥 ${esc(mpName(MP.rid))}:</strong> ✅ Twój wybór!`;
  } else if(G && G.cur!==MP.seat){
    txt = `<strong>👥 ${esc(mpName(MP.rid))}:</strong> ⏳ Tura rywala, czekam…`;
  } else {
    txt = `<strong>👥 ${esc(mpName(MP.rid))}:</strong> ✅ Twoja tura!`;
  }
  return `${mpNetHtml()}<div id="mpBar" class="mp-gbar">
    <div class="mp-gtxt">${txt}</div>
    <button type="button" class="btn" onclick="mpPoddaj()">${MP.room.status==="finished"?"Wyjdź":"Poddaj się"}</button>
  </div>`;
}
/* talia: nazwa, podgląd (do 3 największych Pokémonów) i liczby */
function mpDeckInfo(v){
  const d = gpDeckObj(v); if(!d) return null;
  let n=0, pk=0, tr=0, en=0; const top=[];
  for(const [pid,q] of Object.entries(d.cards||{})){
    const p = PRINTS[pid], c = p && BYKEY[p.k]; if(!c) continue;
    n += q;
    if(c.c==="P"){ pk += q; top.push({pid, sc:(c.ex||c.mega?200:0)+(c.hp||0)+q}); } else if(c.c==="E") en += q; else tr += q;
  }
  top.sort((a,b)=>b.sc-a.sc);
  return {name:d.name, n, pk, tr, en, pics: top.slice(0,3).map(x=>PRINTS[x.pid])};
}
function mpDeckHtml(v, big){
  const i = mpDeckInfo(v); if(!i) return "";
  const pics = i.pics.map(p=>`<span class="mp-th" style="${bg(p,"t")}"></span>`).join("");
  return `<span class="mp-dpics">${pics}</span><span class="mp-dtxt"><b>${esc(i.name)}</b><small>${i.n} kart: ${i.pk} Pokémonów, ${i.tr} Trenerów, ${i.en} Energii${i.n!==60?" (uwaga: talia ma "+i.n+" kart, nie 60)":""}</small></span>`;
}
function mpDeckList(){
  const my = Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0));
  const item = (v)=>`<button type="button" class="mp-ditem${MP.deck===v?" on":""}" aria-pressed="${MP.deck===v}" onclick="MP.deck='${v}';MP.pick=false;renderGym()">${mpDeckHtml(v)}<span class="mp-tick">${MP.deck===v?"✓":""}</span></button>`;
  let h = "";
  if(my.length) h += `<h4 class="mp-h4">Moje talie</h4>` + my.map(d=>item("my:"+d.id)).join("");
  if(TDECKS.length) h += `<h4 class="mp-h4">Gotowe talie z turniejów</h4>` + TDECKS.map((d,i)=>item("td"+i)).join("");
  return h || `<p class="mp-empty">Nie ma jeszcze żadnych talii.</p>`;
}
function mpDeckBox(){
  return `<div class="mp-deck">
    <div class="mp-lbl">Twoja talia</div>
    <div class="mp-dcur">${mpDeckHtml(MP.deck)}</div>
    <button type="button" class="btn mp-dchg" aria-expanded="${MP.pick}" onclick="MP.pick=!MP.pick;renderGym()">${MP.pick?"Zwiń listę":"Zmień talię"}</button>
    ${MP.pick?`<div class="mp-dlist">${mpDeckList()}</div>`:""}
  </div>`;
}
/* @if pages */
/* strona publiczna: Multiplayer tylko z działającym kodem gracza */
function mpBezKodu(){ const k = pgKod(); return `<section class="dksec mp-lobby"><div class="mp-card"><h3 class="mp-h3">Multiplayer działa z kodem gracza</h3><p class="mp-hint">${k?"Sprawdzam Twój kod. Jeśli to trwa długo, kod jest błędny albo nie ma internetu.":"Dzięki kodowi rywal widzi, z kim gra, a Ty wracasz do swojej gry po awarii."}</p><button type="button" class="btn mp-go" data-pgkod>${k?"Zmień kod":"Wpisz kod"}</button></div></section>`; }
/* @endif */
/* @if kreator */
/* @if kreator */
async function mpFanConsent(ok){
  if(!MP.rid||!MP.token||MP.busy) return; MP.busy = true;
  try{
    const r = await mpApi("/"+MP.rid+"/fan-consent", "POST", {ok: !!ok});
    if(r.ok && r.data.room){ MP.room = r.data.room; mpSyncRoom(); }
    else toast(mpErrTxt(r));
    renderGym(); mpSchedulePoll();
  } finally { MP.busy = false; }
}
/* @endif */
const FAN_MP_MSG = "Własnymi kartami nie można jeszcze grać w multi. Wybierz inną talię.";
/* @endif */
function gymMpHtml(){
/* @if pages */
  if(!pgRepOk()){ if(!MP.czeka){ MP.czeka = setInterval(()=>{ if(pgRepOk()||GYM.tab!=="mp"){ clearInterval(MP.czeka); MP.czeka = 0; if(GYM.tab==="mp" && !document.querySelector("#gymMain .mp-field")) renderGym(); } },700); } return mpBezKodu(); }
  if(MP.nick==="Gracz") MP.nick = ustImie(pgKod());
/* @endif */
  if(!MP.rid && !MP.spr){ MP.spr = true; mpWroc(); }
  if(!MP.rid && !MP.rooms && !MP.err && MP.fails<=0){ mpRefreshRooms(); return `<section class="dksec mp-lobby"><p class="mp-empty">Wczytuję pokoje…</p></section>`; }
  const my = Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0));
  if(!MP.deck) MP.deck = GP.me || (my.length?"my:"+my[0].id:"td0");
  if(MP.rid && MP.room){
    const rm = MP.room;
    const meP = (rm.players||[]).find(x=>x.seat===MP.seat);
    const pHtml = [0,1].map(i=>{
      const pl = (rm.players||[]).find(x=>x.seat===i);
      const you = i===MP.seat;
      return pl ? `<li class="mp-pl${pl.ready?" rdy":""}"><span class="mp-pn">${esc(pl.nick)}${you?" (ty)":""}</span><small>${esc(pl.deck_name)}</small><span class="mp-chip ${pl.ready?"ok":"wait"}">${pl.ready?"✓ Gotowy":"⏳ Jeszcze nie"}</span></li>`
                : `<li class="mp-pl free"><span class="mp-pn">Wolne miejsce</span><small>Czekamy na drugiego gracza</small><span class="mp-chip">…</span></li>`;
    }).join("");
    const two = (rm.players||[]).length===2;
/* @if kreator */
    const mpFanCards = (()=>{
      const out = [], seen = new Set();
      const scanDeckObj = (cardsObj) => {
        if(!cardsObj) return;
        for(const pid of Object.keys(cardsObj)){
          const c = (typeof BYKEY!=="undefined" && BYKEY[pid]) || (typeof PRINTS!=="undefined" && PRINTS[pid] && BYKEY[PRINTS[pid].k]);
          if((c && c.fan) || String(pid).startsWith("fan-")){
            const k = (c && c.k) || pid;
            if(!seen.has(k)){ seen.add(k); out.push({ k, n: (c && c.n) || pid, mocna: !!(c && c.mocna) }); }
          }
        }
      };
      for(const pl of (rm.players||[])) scanDeckObj(pl.deck_cards || pl.cards || (pl.deck && pl.deck.cards));
      if(MP.deck && MP.deck.startsWith("my:") && DECKS[MP.deck.slice(3)]) scanDeckObj(DECKS[MP.deck.slice(3)].cards);
      return out;
    })();
    const fanSup = rm.fan_supported === true;
    if(fanSup && rm.fan_cards && window.FAN_REG && typeof FAN_REG.wczytajZPokoju === "function") FAN_REG.wczytajZPokoju(rm.fan_cards);
    const fanNeed = mpFanCards.length > 0;
    const fanMeOk = !!(meP && meP.fan_ok === true);
    const fanBothOk = !fanNeed || (fanSup && two && (rm.players||[]).every(p => p.fan_ok === true));
    const fanBox = fanNeed ? (fanSup ? `<div class="mp-fanbox" role="region" aria-label="Zgoda na własne karty">
      <b>W pokoju są własne karty (${mpFanCards.length}) — obaj gracze muszą się zgodzić:</b>
      <div class="mp-fanstrip">${mpFanCards.map(fc=>`<span class="mp-fanchip">${esc(fc.n)}${fc.mocna?' <span class="kr-badge-strong">MOCNA</span>':""}</span>`).join("")}</div>
      <div class="kr-row">
        <button type="button" class="btn${fanMeOk?" primary":""}" onclick="mpFanConsent(true)">${fanMeOk?"✓ Zgodziłeś się":"Zgadzam się"}</button>
        <button type="button" class="btn" onclick="mpFanConsent(false)">Poproś o zwykłą talię</button>
      </div>
    </div>` : `<div class="mp-fanbox" role="alert">
      <b>${FAN_MP_MSG}</b>
      <div class="mp-fanstrip">${mpFanCards.map(fc=>`<span class="mp-fanchip">${esc(fc.n)}${fc.mocna?' <span class="kr-badge-strong">MOCNA</span>':""}</span>`).join("")}</div>
    </div>`) : "";
    const hint = fanNeed && !fanBothOk
      ? (fanSup ? "Kliknij „Zgadzam się” (obaj gracze muszą zaakceptować własne karty przed startem)." : FAN_MP_MSG)
      : (!two ? "Czekasz na drugiego gracza. Możesz już kliknąć „Jestem gotowy”." : (meP&&meP.ready ? "Czekasz, aż rywal będzie gotowy." : "Obaj gracze są w pokoju. Kliknij „Jestem gotowy”."));
    return `<section class="dksec mp-lobby">
      ${mpNetHtml()}
      <div class="mp-card">
        <h3 class="mp-h3">${esc(mpName(rm.id))}</h3>
        <ul class="mp-pls">${pHtml}</ul>
        ${fanBox}
        <p class="mp-hint">${hint}</p>
        <button type="button" class="btn mp-go${meP&&meP.ready?" on":""}" ${fanNeed&&!fanBothOk?"disabled":""} onclick="mpToggleReady()">${meP&&meP.ready?"✓ Gotowy (kliknij, by cofnąć)":"Jestem gotowy ✓"}</button>
        <button type="button" class="btn mp-out" onclick="mpLeave()">Wyjdź z pokoju</button>
      </div>
    </section>`;
/* @else */
    const hint = !two ? "Czekasz na drugiego gracza. Możesz już kliknąć „Jestem gotowy”." : (meP&&meP.ready ? "Czekasz, aż rywal będzie gotowy." : "Obaj gracze są w pokoju. Kliknij „Jestem gotowy”.");
    return `<section class="dksec mp-lobby">
      ${mpNetHtml()}
      <div class="mp-card">
        <h3 class="mp-h3">${esc(mpName(rm.id))}</h3>
        <ul class="mp-pls">${pHtml}</ul>
        <p class="mp-hint">${hint}</p>
        <button type="button" class="btn mp-go${meP&&meP.ready?" on":""}" onclick="mpToggleReady()">${meP&&meP.ready?"✓ Gotowy (kliknij, by cofnąć)":"Jestem gotowy ✓"}</button>
        <button type="button" class="btn mp-out" onclick="mpLeave()">Wyjdź z pokoju</button>
      </div>
    </section>`;
/* @endif */
  }
  const st = {empty:["Wolny","ok"], waiting:["Czeka 1 gracz","ok"], lobby:["Pełny, zaraz zaczną","busy"], setup:["Zaczynają grę","busy"], playing:["Trwa gra","busy"], finished:["Gra skończona","ok"]};
  const cards = (MP.rooms||[]).map(rm=>{
    const canJoin = rm.status==="empty"||rm.status==="waiting"||rm.status==="finished";
    const [lbl, cls] = st[rm.status]||[rm.status,"busy"];
    const who = (rm.players||[]).map(p=>esc(p.nick)+(p.ready?" ✓":"")).join(" i ") || "Nikogo nie ma";
    return `<div class="mp-room ${cls}">
      <div class="mp-rinfo"><strong>${esc(mpName(rm.id))}</strong><span class="mp-chip ${cls}">${lbl}</span><small>${who}</small></div>
      <button type="button" class="btn mp-join" ${canJoin&&!MP.busy?"":"disabled"} onclick="mpJoin('${esc(rm.id)}')">${canJoin?"Dołącz":"Zajęty"}</button>
    </div>`;
  }).join("");
  return `<section class="dksec mp-lobby">
    ${mpNetHtml()}
    <div class="mp-card">
      <label class="mp-field">Twoje imię<input type="text" value="${esc(MP.nick)}" maxlength="24" autocomplete="off" oninput="MP.nick=this.value.trim()||'Gracz'" onkeydown="if(event.key==='Enter')this.blur()"></label>
      ${mpDeckBox()}
    </div>
    <div class="mp-rhead"><h3 class="mp-h3">Pokoje</h3><button type="button" class="btn" onclick="mpRefreshRooms()">↻ Odśwież</button></div>
    ${MP.err?`<p class="mp-err">${esc(MP.err)}</p>`:""}
/* @if kreator */
    ${window.FAN_REG&&FAN_REG.deckMaFan(gpDeckObj(MP.deck||GP.me||"td0"))?`<p class="mp-err" role="alert">${FAN_MP_MSG}</p>`:""}
/* @endif */
    ${cards?`<div class="mp-rooms">${cards}</div>`:`<p class="mp-empty">${MP.fails>0?"Nie mogę pobrać pokoi. Sprawdź internet.":"Nie ma pokoi do pokazania."}</p>`}
  </section>`;
}
