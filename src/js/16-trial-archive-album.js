/* ---------- trial game (playmat) ---------- */
const PLAY={tr:null,i:0};
const FAIL_KID={start:["na stole nie było Pokémona, z którego wyrasta gwiazda","Dodaj więcej kopii pierwszego Pokémona z linii albo kart, które szukają Pokémonów."],evo:["gwiazda nie zdążyła wyewoluować","Dodaj karty, które szukają Pokémonów (a przy Stage 2 także Rare Candy)."],energy:["zabrakło Energii","Dodaj Energię albo karty, które ją przyczepiają."],hand:["na ręce zostały karty, których nie dało się zagrać","Atak działa najmocniej przy pustej ręce. Pomagają karty, które pozwalają odrzucać (np. Ultra Ball), i mniej kart, które blokują rękę."]};
function openPlay(){
  const D=deckInfo(); if(!D.star){ toast("Najpierw wybierz gwiazdę talii w kreatorze."); return; }
  if(!D.n){ toast("Talia jest pusta."); return; }
  PLAY.tr=traceGame((Math.random()*1e9)|0); PLAY.i=0; if(!PLAY.tr) return;
  if($("#playModal").hidden) lastFocus=document.activeElement;
  $("#playModal").hidden=false; document.body.classList.add("modal-open"); renderPlay(); $("#playModal").scrollTop=0;
}
function pSlot(f,big,star){
  if(!f) return `<div class="slot empty${big?" big":""}"></div>`;
  const pid=bestPrint(f.c);
  return `<button type="button" class="slot${big?" big":""}" data-open="${pid}" style="${bg(PRINTS[pid],"t")}" aria-label="${esc(f.c.n)}${f.e.length?", Energia: "+f.e.length:""}">${f.e.length?`<span class="pen">${f.e.map(eIcon).join("")}</span>`:""}${f.c.n===star.n?'<span class="pstar" title="Gwiazda talii">★</span>':""}</button>`;
}
function renderPlay(){
  const tr=PLAY.tr, D=deckInfo(), star=D.star; if(!tr||!star) return;
  const t=tr.turns[PLAY.i], last=PLAY.i===tr.turns.length-1;
  const hand=t.hand.map(c=>c?`<button type="button" class="hcard" data-open="${bestPrint(c)}" style="${bg(PRINTS[bestPrint(c)],"t")}" aria-label="${esc(c.n)}"></button>`:`<span class="hcard blank">puste<br>miejsce</span>`).join("");
  let res="";
  if(last){ if(tr.first) res=`<div class="pres ok">${esc(star.n)} zaatakował w ${tr.first}. turze!<small>${tr.first<=2?"Super szybko – lepiej się nie da, bo w 1. turze nie wolno atakować.":tr.first===3?"Dobre tempo.":"Trochę późno. Zobacz podpowiedzi w kreatorze."}</small></div>`;
    else { const F=FAIL_KID[tr.reason]||FAIL_KID.energy; res=`<div class="pres bad">W tej grze ${esc(star.n)} nie zdążył zaatakować do ${SIM_T}. tury – ${F[0]}.<small>${F[1]} Każda gra jest inna: kliknij „Nowa gra”, żeby zobaczyć kolejną.</small></div>`; } }
  const stats=SIM.sig===D.sig&&SIM.res?`<p class="hint" style="margin:0">W 2000 takich gier ${esc(star.n)} atakuje do 3. tury w <b>${pct(SIM.res.by[3])}</b> gier.</p>`:"";
  $("#pBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button>
  <div><h2 id="pTitle">Próbna gra</h2><p class="hint" style="margin:6px 0 0">Komputer gra Twoją talią, bez przeciwnika, i pokazuje każdą turę. Sprawdzasz, kiedy <b>${esc(star.n)}</b> ★ zdąży zaatakować.</p></div>
  <div class="psteps" role="tablist" aria-label="Tury">${tr.turns.map((x,j)=>`<button type="button" role="tab" data-pstep="${j}" aria-selected="${j===PLAY.i}" tabindex="${j===PLAY.i?0:-1}"${tr.first&&x.T===tr.first?' class="hit"':""}>${x.T?`Tura ${x.T}`:"Start"}</button>`).join("")}</div>
  <div class="pgrid">
   <div class="mat" aria-label="Stół">
    <div class="mtop"><div class="pile"><span class="back"></span><span>Talia</span><b>${t.deck}</b></div>
     <div class="mzone"><span class="mlabel">Aktywny</span>${pSlot(t.field[0],true,star)}</div>
     <div class="pile"><span class="back"></span><span>Nagrody</span><b>${t.prizes}</b></div></div>
    <div class="mzone"><span class="mlabel">Ławka</span><div class="mbench">${[1,2,3,4,5].map(k=>pSlot(t.field[k],false,star)).join("")}</div></div>
    <div class="mzone"><span class="mlabel">Ręka · ${t.hand.length} ${plKart(t.hand.length)}</span></div>
    <div class="mhand">${hand||'<span style="opacity:.7;font-size:13px">pusta ręka</span>'}</div>
   </div>
   <div style="display:flex;flex-direction:column;gap:10px;min-width:0">
    <ol class="pev">${t.ev.map(e=>`<li>${e}</li>`).join("")}</ol>${res}${last?stats:""}
   </div>
  </div>
  <div class="pnav"><button class="btn" type="button" data-pprev${PLAY.i?"":" disabled"}>← Wstecz</button><button class="btn" type="button" data-pnew>Nowa gra</button><button class="btn primary" type="button" data-pnext>${last?"Jeszcze raz":"Dalej →"}</button></div>`;
}
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-play],[data-pstep],[data-pprev],[data-pnext],[data-pnew],[data-impact],[data-ctab]"); if(!t) return;
  if(t.hasAttribute("data-play")) openPlay();
  else if(t.dataset.pstep!=null){ PLAY.i=+t.dataset.pstep; renderPlay(); }
  else if(t.hasAttribute("data-pprev")){ if(PLAY.i>0){ PLAY.i--; renderPlay(); } }
  else if(t.hasAttribute("data-pnext")){ if(PLAY.i<PLAY.tr.turns.length-1){ PLAY.i++; renderPlay(); } else openPlay(); }
  else if(t.hasAttribute("data-pnew")) openPlay();
  else if(t.hasAttribute("data-impact")) runImpact();
  else if(t.dataset.ctab!=null){ if(S.cat!==t.dataset.ctab||S.alb||S.arc){ S.alb=false; S.arc=false; S.cat=t.dataset.ctab; S.sub.clear(); S.rule.clear(); buildSub(); refresh(); } }
});
function setAdv(on){ ADV=on; lsSet("ptcg-adv",on?"1":"0"); document.body.classList.toggle("adv",ADV); buildSub(); refresh(); renderDeck(); paintSim(); if(WIZ.open) renderWiz();
  toast(ADV?"Tryb zaawansowany: wszystkie filtry, statystyki i skróty klawiszowe.":"Tryb prosty: duże przyciski i mniej opcji.");
  if(ADV&&!lsGet("ptcg-advhint")){ lsSet("ptcg-advhint","1"); setTimeout(showKeysHint,600); } }
/* ---------- archiwum kart: starsze dodatki z TCGdex, tylko do albumu (bez talii i Gym) ---------- */
const ARC_API="https://api.tcgdex.net/v2/en", ARC_IMG=/^https:\/\/assets\.tcgdex\.net\/[\w\/.-]+$/;
let ARC={sets:null,res:[],loc:[],shown:0,q:"",hid:0,msg:""}, ARCM={}, ARCD={}, ARCMOD=null;
async function arcSets(){ if(ARC.sets) return ARC.sets; const [r,rp]=await Promise.all([fetch(ARC_API+"/sets"),fetch(ARC_API+"/series/tcgp").catch(()=>null)]); if(!r.ok) throw new Error("HTTP "+r.status);
  const m={}; (await r.json()).forEach((s,i)=>m[s.id]={n:s.name,o:i}); try{ if(rp&&rp.ok) ((await rp.json()).sets||[]).forEach(s=>{ if(m[s.id]) m[s.id].pocket=1; }); }catch(e){} return ARC.sets=m; }
const arcSid=c=>c.id.slice(0,c.id.length-String(c.localId).length-1);
const arcNo=m=>parseInt(m.no,10)||0;
const arcSort=(a,b)=>(b.o??-1)-(a.o??-1)||arcNo(a)-arcNo(b);
async function arcSearch(q){ q=q.trim(); if(q.length<2){ toast("Wpisz co najmniej 2 litery nazwy."); return; }
  ARC.q=q; ARC.msg="Szukam starszych kart…"; ARC.res=[]; ARC.shown=0;
  { const ql=q.toLowerCase(), loc=[]; for(const c of CARDS){ if(!String(c.n).toLowerCase().includes(ql)&&!String(plName(c)||"").toLowerCase().includes(ql)) continue; for(const id of c.p) if(PRINTS[id]) loc.push({c,p:PRINTS[id]}); }
    loc.sort((a,b)=>SETS[b.p.s].o-SETS[a.p.s].o||a.p.no-b.p.no); ARC.loc=loc; }
  arcPaint();
  try{ const [sets,r]=await Promise.all([arcSets(),fetch(ARC_API+"/cards?name="+encodeURIComponent(q))]); if(!r.ok) throw new Error("HTTP "+r.status);
    const l=await r.json(); if(ARC.q!==q) return; let hid=0; const res=[];
    for(const c of (Array.isArray(l)?l:[])){ if(!c||!c.id) continue; const sid=arcSid(c); if(SETS[sid]){ hid++; continue; } const st=sets[sid]||{n:sid,o:-1}; if(st.pocket) continue;
      const m={n:String(c.name||c.id).slice(0,60),s:String(st.n).slice(0,60),no:String(c.localId||"").slice(0,12),o:st.o}; if(ARC_IMG.test(c.image||"")) m.im=c.image;
      ARCM["x:"+c.id]=m; res.push(c.id); }
    res.sort((a,b)=>(!ARCM["x:"+a].im)-(!ARCM["x:"+b].im)||arcSort(ARCM["x:"+a],ARCM["x:"+b])); ARC.res=res; ARC.hid=hid; ARC.shown=0; ARC.msg="";
  }catch(e){ if(ARC.q!==q) return; ARC.res=[]; ARC.msg="Nie udało się pobrać starszych kart z bazy TCGdex. Sprawdź internet i spróbuj jeszcze raz."; }
  arcPaint(); }
const arcImg=(m,q)=>m&&m.im&&ARC_IMG.test(m.im)?`background-image:url(${m.im}/${q}.webp)`:"";
function arcMeta(pid){ if(!ARCM[pid]){ const a=albCur(), m=a&&a.x&&a.x[pid.slice(2)]; if(m) ARCM[pid]=m; } return ARCM[pid]||{n:pid.slice(2)}; }
function arcTile(id){ const pid="x:"+id, m=arcMeta(pid), st=arcImg(m,"low");
  return `<div class="tile arc${albOwnCls(pid)}" data-p="${esc(pid)}"><button class="pic${st?"":" noimg"}" type="button" data-open="${esc(pid)}" style="${st}" aria-label="${esc(m.n)}">${st?"":esc(m.n)}</button>${albHeart({n:m.n},{id:pid})}<span class="arcb" title="Karta spoza formatu Standard">poza Standardem</span>
  <div class="tmeta"><div class="tname">${esc(m.n)}<small>${esc(m.s||"")}${m.no?" · "+esc(m.no):""}</small></div></div></div>`; }
function arcAlbList(){ const a=albCur(); if(!a) return []; const q=(S.q||"").trim().toLowerCase(); const out=[];
  for(const pid of a.p){ if(!pid.startsWith("x:")) continue; const m=arcMeta(pid); if(q&&!String(m.n).toLowerCase().includes(q)) continue; out.push({c:{k:pid,n:m.n},p:{id:pid},x:pid.slice(2),m}); }
  return out.sort((a,b)=>arcSort(a.m,b.m)); }
function arcItems(){ return [...(ARC.loc||[]),...ARC.res.map(id=>({x:id}))]; }
function arcPaint(){ const t=document.querySelector("#ctabs [data-arctab]"), box=$("#arcBox"); if(!t||!box) return;
  t.setAttribute("aria-selected",!!S.arc); t.tabIndex=S.arc?0:-1; t.setAttribute("aria-controls","arcGrid"); document.body.classList.toggle("arctab",!!S.arc); box.hidden=!S.arc;
  if(!S.arc) return; $("#ctabs").style.setProperty("--tcur","#6d4c41");
  const info=$("#arcInfo"), g=$("#arcGrid"), mb=$("#arcMore");
  if(!ARC.q){ info.textContent="Wpisz nazwę karty (po angielsku) i naciśnij „Szukaj”. Pokażę karty ze Standardu i starsze. Serduszko ♡ dodaje kartę do albumu."; g.innerHTML=""; mb.hidden=true; return; }
  const L=arcItems(), n=L.length, nl=(ARC.loc||[]).length, nx=ARC.res.length, kk=k=>k===1?"karta":k%10>=2&&k%10<=4&&(k%100<10||k%100>=20)?"karty":"kart";
  info.textContent=ARC.msg?(nl?`${nl} ${kk(nl)} „${ARC.q}” ze Standardu. ${ARC.msg}`:ARC.msg):n?`${n} ${kk(n)} „${ARC.q}”: ${nl} ze Standardu, ${nx} poza Standardem (od najnowszych).`:`Brak kart „${ARC.q}”.`;
  ARC.shown=Math.min(n,Math.max(ARC.shown,60)); g.innerHTML=L.slice(0,ARC.shown).map(tileHtml).join(""); mb.hidden=ARC.shown>=n; }
function arcOpen(pid,keep){ hideTip(); const sy=keep?$("#cardModal").scrollTop:0, id=pid.slice(2), m=arcMeta(pid), st=arcImg(m,"high"), d=ARCD[id];
  if($("#cardModal").hidden) lastFocus=document.activeElement; MODAL=null; ARCMOD=pid;
  const fx=d?[d.category&&({Pokemon:"Pokémon",Trainer:"Trener",Energy:"Energia"}[d.category]||d.category),d.hp&&d.hp+" HP",d.rarity,d.illustrator&&"ilustr. "+d.illustrator].filter(Boolean):[];
  $("#mBox").innerHTML=`<button class="mclose" type="button" data-close>Zamknij ✕</button>
  <div class="big arcbig${st?"":" noimg"}" style="${st}">${st?"":esc(m.n)+"<br>brak skanu"}</div>
  <div class="mside"><h2 id="mName">${esc(m.n)}</h2><div class="facts"><span class="arcb">poza Standardem</span><span>${esc(m.s||"")}</span>${m.no?`<span>nr ${esc(m.no)}</span>`:""}${fx.map(x=>`<span>${esc(x)}</span>`).join("")}</div>
  <div class="blk">Karta spoza formatu Standard (z bazy TCGdex) – można ją zbierać w albumie, ale nie trafia do talii ani do gry w Gym.</div>${albBlk(pid)}</div>`;
  $("#cardModal").hidden=false; document.body.classList.add("modal-open"); if(keep) $("#cardModal").scrollTop=sy; else $("#mBox [data-close]").focus(); navPaint();
  if(!d) fetch(ARC_API+"/cards/"+encodeURIComponent(id)).then(r=>r.ok?r.json():null).then(j=>{ if(!j) return; ARCD[id]={category:j.category,hp:j.hp,rarity:j.rarity,illustrator:j.illustrator}; if(ARCMOD===pid&&!$("#cardModal").hidden) arcOpen(pid,true); }).catch(()=>{}); }
document.addEventListener("submit",e=>{ if(e.target&&e.target.id==="arcForm"){ e.preventDefault(); const i=$("#arcQ"); i.blur(); arcSearch(i.value); } });
/* ---------- albumy kart (ulubione warianty, nie talia) ---------- */
let ALB={ver:0,active:"a1",albums:[{id:"a1",n:"Mój album",p:[]}]}, ALBSRV=false, ALBQ=Promise.resolve();
/* @if kolekcja_lokalna */
let ALBKOD="";
/* @endif */
const albCur=()=>ALB.albums.find(a=>a.id===ALB.active)||ALB.albums[0];
function albSet(){ const a=albCur(); return new Set(a?a.p:[]); }
const albLocal=()=>lsSet("ptcg-album",JSON.stringify(ALB));
/* @if pages */
async function albLoad(){ ALBSRV=false; try{ const l=JSON.parse(lsGet("ptcg-album")||"null"); if(l&&Array.isArray(l.albums)&&l.albums.length) ALB=l; }catch(e){}
/* @if kolekcja_lokalna */
  ALBKOD=pgKod();
/* @endif */
  if(!FILE_MODE&&(!PAGES||pgAcc())) try{ const r=await fetch(PAGES?pgBase()+"/album":"api/album",PAGES?{cache:"no-store",headers:{"X-Kod":pgKod()}}:{cache:"no-store"}); if(r.ok){ const d=await r.json(); ALBSRV=true;
/* @else */
async function albLoad(){ try{ const l=JSON.parse(lsGet("ptcg-album")||"null"); if(l&&Array.isArray(l.albums)&&l.albums.length) ALB=l; }catch(e){}
  if(!FILE_MODE) try{ const r=await fetch("api/album",{cache:"no-store"}); if(r.ok){ const d=await r.json(); ALBSRV=true;
/* @endif */
    if(d&&Array.isArray(d.albums)&&d.albums.length){ ALB=d; albLocal(); } else if(ALB.albums.some(a=>a.p.length)){ ALB.ver=0; albPush(null); } } }catch(e){}
  if(READY) albRedraw(); }
function albPush(fn){ if(!ALBSRV) return; ALBQ=ALBQ.then(async()=>{ for(let k=0;k<3;k++){ try{
/* @if pages */
/* @if kolekcja_lokalna */
    const r=await fetch(PAGES?pgBase()+"/album":"api/album",{method:"PUT",headers:PAGES?{"Content-Type":"application/json","X-Kod":ALBKOD}:{"Content-Type":"application/json"},body:JSON.stringify(ALB)});
/* @else */
    const r=await fetch(PAGES?pgBase()+"/album":"api/album",{method:"PUT",headers:PAGES?{"Content-Type":"application/json","X-Kod":pgKod()}:{"Content-Type":"application/json"},body:JSON.stringify(ALB)});
/* @endif */
/* @else */
    const r=await fetch("api/album",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(ALB)});
/* @endif */
    if(r.status===409){ const j=await r.json().catch(()=>({})); if(j.album&&j.album.albums){ ALB=j.album; if(fn) fn(ALB); albLocal(); albRedraw(); continue; } }
    if(!r.ok) throw new Error("HTTP "+r.status); const j=await r.json(); ALB.ver=j.ver; albLocal(); return;
  }catch(e){ break; } } toast("Nie udało się zapisać albumu na serwerze – zostaje w tej przeglądarce."); }); }
function albDo(fn){ fn(ALB); albLocal(); albPush(fn); albRedraw(); }
function albHave(){ const a=albCur(); return new Set(a&&a.h?a.h:[]); }
function albMam(id,on){ return d=>{ const a=d.albums.find(x=>x.id===d.active)||d.albums[0]; if(!a.p.includes(id)) return; a.h=(a.h||[]).filter(x=>x!==id); if(on) a.h.push(id); }; }
const albOwnCls=pid=>albSet().has(pid)&&albHave().has(pid)?" posiadam":"";
const albMamLbl=(on,n)=>(on?"Mam fizycznie: ":"Nie mam: ")+n;
const albMamDot=(pid,n)=>{ const inA=albSet().has(pid), on=inA&&albHave().has(pid); return `<button class="tmam${on?" on":""}" type="button" data-albmam="${esc(pid)}" aria-pressed="${on}" aria-label="${esc(albMamLbl(on,n))}" title="${on?"Mam tę kartę – kliknij, by odznaczyć":"Zaznacz, że masz tę kartę"}"${inA?"":" hidden"}><span aria-hidden="true">${on?"📦":"☐"}</span></button>`; };
const albHeart=(c,p)=>{ const on=albSet().has(p.id); return `<button class="thart${on?" on":""}" type="button" data-albtog="${p.id}" aria-pressed="${on}" aria-label="${on?"Zabierz z albumu":"Dodaj do albumu"}: ${esc(c.n)}"><span aria-hidden="true">${on?"♥":"♡"}</span></button>${albMamDot(p.id,c.n)}`; };
function albHearts(){ const s=albSet(), hv=albHave(); document.querySelectorAll("#grid .tile[data-p],#arcGrid .tile[data-p]").forEach(t=>t.classList.toggle("posiadam",s.has(t.dataset.p)&&hv.has(t.dataset.p))); document.querySelectorAll("#grid .tmam,#arcGrid .tmam").forEach(b=>{ const id=b.dataset.albmam, inA=s.has(id), on=inA&&hv.has(id), n=b.getAttribute("aria-label").replace(/^[^:]*: /,""); b.hidden=!inA; b.classList.toggle("on",on); b.setAttribute("aria-pressed",on); b.setAttribute("aria-label",albMamLbl(on,n)); b.firstChild.textContent=on?"📦":"☐"; }); document.querySelectorAll("#grid .thart,#arcGrid .thart").forEach(b=>{ const on=s.has(b.dataset.albtog); b.classList.toggle("on",on); b.setAttribute("aria-pressed",on); b.firstChild.textContent=on?"♥":"♡"; b.setAttribute("aria-label",(on?"Zabierz z albumu":"Dodaj do albumu")+b.getAttribute("aria-label").replace(/^[^:]*/,"")); }); }
function albRedraw(){ albHearts(); if(typeof MODAL!=="undefined"&&MODAL&&!$("#cardModal").hidden) openCard(MODAL,true); else if(ARCMOD&&!$("#cardModal").hidden) arcOpen(ARCMOD,true); if(S.alb) refresh(); else albPaint(); }
function albIn(id,on){ const m=ARCM[id]; return d=>{ const a=d.albums.find(x=>x.id===d.active)||d.albums[0]; const i=a.p.indexOf(id); if(on&&i<0) a.p.push(id); if(!on&&i>=0){ a.p.splice(i,1); if(a.h) a.h=a.h.filter(x=>x!==id); }
  if(id.startsWith("x:")){ if(on&&m){ a.x=a.x||{}; a.x[id.slice(2)]=m; } if(!on&&a.x) delete a.x[id.slice(2)]; } }; }
const albOpts=()=>{ const a=albCur(); return ALB.albums.map(x=>`<option value="${esc(x.id)}"${x===a?" selected":""}>${esc(x.n)} (${x.p.length})</option>`).join(""); };
function albBlk(pid){ const a=albCur(), on=albSet().has(pid);
  return `<div class="blk albblk"><div class="hd">♥ ${ALB.albums.length>1?`Album <select data-albsel aria-label="Wybierz album">${albOpts()}</select>`:`Album „${esc(a.n)}”`}</div>
  <button class="btn${on?" albon":""}" type="button" data-albtog="${pid}" aria-pressed="${on}">${on?"♥ W albumie – zabierz":"♡ Do albumu"}</button> <small class="hint">${on?"Ten wariant jest w albumie.":"Dodaj ten wariant karty do albumu."}</small>${on?(()=>{ const m=albHave().has(pid); return `<div style="margin-top:8px"><button class="btn${m?" mamon":""}" type="button" data-albmam="${esc(pid)}" aria-pressed="${m}">${m?"📦 Mam tę kartę ✓":"☐ Mam tę kartę"}</button> <small class="hint">${m?"Masz ją w ręku (w pudełku).":"Zaznacz, jeśli masz tę kartę naprawdę."}</small></div>`; })():""}</div>`; }
function albPaint(){ arcPaint(); const t=document.querySelector("#ctabs [data-albtab]"), bar=$("#albBar"); if(!t||!bar) return;
  t.setAttribute("aria-selected",!!S.alb); t.tabIndex=S.alb?0:-1; t.setAttribute("aria-controls","grid"); document.body.classList.toggle("albtab",!!S.alb);
  if(S.alb) $("#ctabs").style.setProperty("--tcur","#c2185b");
  bar.hidden=!S.alb; const em=$("#empty"); if(em&&em.dataset.t0==null) em.dataset.t0=em.textContent;
  if(!S.alb){ if(em) em.textContent=em.dataset.t0; return; }
  const a=albCur(); bar.innerHTML=`<label for="albSel">Album:</label><select id="albSel" data-albsel>${albOpts()}</select>
   <button class="btn" type="button" data-albnew>＋ Nowy album</button><button class="btn" type="button" data-albren>✎ Zmień nazwę</button><button class="btn" type="button" data-albdel>🗑 Usuń album</button>
   <div class="seg" role="group" aria-label="Pokaż w albumie">${[["","Wszystkie"],["n","Standard"],["x","Poza Standardem"]].map(([v,l])=>`<button type="button" data-albf="${v}" aria-pressed="${(S.albF||"")===v}">${l}</button>`).join("")}</div>
   <div class="seg" role="group" aria-label="Które karty masz">${[["","Wszystkie"],["h","📦 Mam"],["b","Brakuje"]].map(([v,l])=>`<button type="button" data-albh="${v}" aria-pressed="${(S.albH||"")===v}">${l}</button>`).join("")}</div>`;
  { const hv=albHave(), mam=a.p.filter(x=>hv.has(x)).length; $("#rInfo").innerHTML=`${LIST.length} w widoku · <span class="albcnt">📦 mam ${mam} z ${a.p.length}</span>`; }
  if(em) em.textContent=a.p.length?"Żadna karta z albumu nie pasuje do filtrów.":`Album „${a.n}” jest pusty. Otwórz dowolną kartę i naciśnij „♡ Do albumu” przy wariancie, który Ci się podoba.`; }
const albName=(q,v)=>{ const n=(prompt(q,v)||"").trim().slice(0,60); return n||null; };
document.addEventListener("click",e=>{ const t=e.target.closest&&e.target.closest("[data-albtab],[data-albtog],[data-albnew],[data-albren],[data-albdel],[data-arctab],[data-albf],[data-albh],[data-albmam],#arcMore"); if(!t) return;
  if(t.id==="arcMore"){ ARC.shown+=60; arcPaint(); }
  else if(t.dataset.arctab!=null){ t.scrollIntoView&&t.scrollIntoView({block:"nearest",inline:"nearest"}); if(!S.arc){ S.arc=true; S.alb=false; refresh(); if(!ARC.q&&(S.q||"").trim().length>=2){ $("#arcQ").value=S.q.trim(); arcSearch(S.q); } else if(!ARC.q) $("#arcQ").focus(); } }
  else if(t.dataset.albf!=null){ S.albF=t.dataset.albf; refresh(); }
  else if(t.dataset.albh!=null){ S.albH=t.dataset.albh; refresh(); }
  else if(t.dataset.albmam){ const id=t.dataset.albmam, on=!albHave().has(id); albDo(albMam(id,on)); toast(on?"📦 Zaznaczone: masz tę kartę.":"Odznaczone: tej karty nie masz."); }
  else if(t.dataset.albtab!=null){ if(!S.alb||S.arc){ S.arc=false; S.alb=true; S.cat=""; S.sub.clear(); S.rule.clear(); buildSub(); refresh(); } }
  else if(t.dataset.albtog){ const id=t.dataset.albtog, on=!albSet().has(id); albDo(albIn(id,on)); toast(on?`♥ Dodano do albumu „${albCur().n}”.`:`Zabrano z albumu „${albCur().n}”.`); }
  else if(t.dataset.albnew!=null){ const n=albName("Nazwa nowego albumu:","Album "+(ALB.albums.length+1)); if(!n) return; const id="a"+Date.now().toString(36); albDo(d=>{ if(!d.albums.some(x=>x.id===id)) d.albums.push({id,n,p:[]}); d.active=id; }); toast(`Nowy album „${n}” jest teraz aktywny.`); }
  else if(t.dataset.albren!=null){ const a=albCur(), id=a.id, n=albName("Nowa nazwa albumu:",a.n); if(!n) return; albDo(d=>{ const x=d.albums.find(z=>z.id===id); if(x) x.n=n; }); }
  else if(t.dataset.albdel!=null){ const a=albCur(), id=a.id; if(!confirm(`Usunąć album „${a.n}”${a.p.length?` (kart: ${a.p.length})`:""}? Karty zostają w Pokédexie, znika tylko ten album.`)) return;
    albDo(d=>{ d.albums=d.albums.filter(z=>z.id!==id); if(!d.albums.length) d.albums.push({id:"a"+Date.now().toString(36),n:"Mój album",p:[]}); if(!d.albums.some(z=>z.id===d.active)) d.active=d.albums[0].id; }); toast("Album usunięty."); } });
document.addEventListener("change",e=>{ const t=e.target; if(!t||!t.matches||!t.matches("[data-albsel]")) return; const id=t.value; albDo(d=>{ if(d.albums.some(z=>z.id===id)) d.active=id; }); });
albLoad();
