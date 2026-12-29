/* ---------- events ---------- */
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-open],[data-add],[data-inc],[data-dec],[data-rmk],[data-close],[data-newdeck],[data-tsub],[data-tomaybe],[data-frommaybe],[data-mbinc],[data-mbdec],[data-addmaybe]"); if(!t) return;
  if(t.dataset.open){ openCard(t.dataset.open); }
  else if(t.dataset.add){ addCard(t.dataset.add,1); }
  else if(t.dataset.inc){ addCard(t.dataset.inc,1); }
  else if(t.dataset.dec){ addCard(t.dataset.dec,-1); }
  else if(t.dataset.rmk){ removeByKey(t.dataset.rmk); }
  else if(t.dataset.tsub){ removeByKey(t.dataset.tsub); }
  else if(t.dataset.tomaybe){ moveMaybe(t.dataset.tomaybe,-1); }
  else if(t.dataset.frommaybe){ moveMaybe(t.dataset.frommaybe,1); }
  else if(t.dataset.mbinc){ bumpMaybe(t.dataset.mbinc,1); }
  else if(t.dataset.mbdec){ bumpMaybe(t.dataset.mbdec,-1); }
  else if(t.dataset.addmaybe){ bumpMaybe(t.dataset.addmaybe,1); }
  else if(t.hasAttribute("data-newdeck")){ snap("nowa talia"); newDeck(nextDeckName()); deckSwitched(); openCard(MODAL); }
  else if(t.hasAttribute("data-close")){ closeModal("#"+t.closest(".modal").id); }
});
["#cardModal","#ioModal","#wizModal","#playModal","#decksModal"].forEach(id=>$(id).addEventListener("click",e=>{if(e.target.id===id.slice(1)) closeModal(id);}));
document.addEventListener("keydown",e=>{
  if(e.key==="Tab"){ const m=["#ioModal","#cardModal","#playModal","#wizModal","#decksModal"].map(id=>$(id)).find(x=>x&&!x.hidden)||(GBZ.pinned&&GBZ.el&&!GBZ.el.hidden?GBZ.el:null)||document.querySelector("#gymMain .gb-ov:not(.peek) .gb-dlg"); if(m){ const f=[...m.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x=>!x.disabled&&x.offsetParent!==null); if(f.length){ const a=f[0], z=f[f.length-1]; if(!m.contains(document.activeElement)){ e.preventDefault(); a.focus(); } else if(e.shiftKey&&document.activeElement===a){ e.preventDefault(); z.focus(); } else if(!e.shiftKey&&document.activeElement===z){ e.preventDefault(); a.focus(); } } } }
  if((e.key==="ArrowRight"||e.key==="ArrowLeft"||e.key==="Home"||e.key==="End")&&e.target.closest&&e.target.closest("#ctabs .ctab")){ const tabs=[...document.querySelectorAll("#ctabs .ctab")], i=tabs.indexOf(e.target); const j=e.key==="Home"?0:e.key==="End"?tabs.length-1:(i+(e.key==="ArrowRight"?1:-1)+tabs.length)%tabs.length; e.preventDefault(); tabs[j].focus(); tabs[j].click(); return; }
  if(e.key==="Escape"){ if(!$("#ioModal").hidden) closeModal("#ioModal"); else if(!$("#cardModal").hidden) closeModal("#cardModal"); else if(!$("#decksModal").hidden) closeModal("#decksModal"); else if(!$("#playModal").hidden) closeModal("#playModal"); else if(!$("#wizModal").hidden) closeModal("#wizModal"); else { $("#filters").classList.remove("open"); if(deckOpen&&innerWidth<=760){ deckOpen=false; deckOpenSet=true; renderDeck(); updateBnav(); } } }
  if((MODAL||ARCMOD)&&(e.key==="ArrowRight"||e.key==="ArrowLeft")&&!$("#cardModal").hidden&&$("#ioModal").hidden&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!(e.target.closest&&e.target.closest("input,textarea,select,[contenteditable]"))){ e.preventDefault(); navStep(e.key==="ArrowRight"?1:-1); } });
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("#cardModal [data-mnav]"); if(b&&!b.disabled) navStep(+b.dataset.mnav,b); });
$("#qForm").addEventListener("submit",e=>{ e.preventDefault(); clearTimeout(qT); const i=$("#q2"); $("#q").value=i.value; i.blur(); S.q=i.value.trim().toLowerCase(); refresh(); });
let qT=null; for(const id of ["#q","#q2"]) $(id).addEventListener("input",e=>{ const v=e.target.value; const other=$(id==="#q"?"#q2":"#q"); if(other.value!==v) other.value=v; clearTimeout(qT);qT=setTimeout(()=>{S.q=v.trim().toLowerCase();refresh();},180);});
let hpT=null; const hpApply=fix=>{ let a=$("#hpMin").value, b=$("#hpMax").value; if(a!==""&&b!==""&&+a>+b){ [a,b]=[b,a]; if(fix){ $("#hpMin").value=a; $("#hpMax").value=b; toast(`Zamieniono: HP od ${a} do ${b}.`); } } if(a!==S.hpMin||b!==S.hpMax){ S.hpMin=a; S.hpMax=b; refresh(); } };
for(const id of ["#hpMin","#hpMax"]){ $(id).addEventListener("input",()=>{clearTimeout(hpT);hpT=setTimeout(()=>hpApply(false),300);}); $(id).addEventListener("change",()=>{clearTimeout(hpT);hpApply(true);}); }
$("#fPrints").onclick=()=>{S.prints=!S.prints;refresh()}; $("#fInDeck").onclick=()=>{S.inDeck=!S.inDeck;refresh()};
document.querySelectorAll("#modeSeg button").forEach(b=>b.onclick=()=>{ if((b.dataset.m==="1")!==ADV) setAdv(!ADV); });
$("#skinBtn").onclick=()=>{ SKIN=SKIN?"":"gb"; lsSet("ptcg-skin",SKIN); applySkin(); };
if(window.matchMedia){ const mq=matchMedia("(prefers-color-scheme: dark)"), on=e=>{ if(lsGet("ptcg-theme")) return; THEME=e.matches?"dark":"light"; document.documentElement.dataset.theme=THEME; syncChips(); }; mq.addEventListener?mq.addEventListener("change",on):mq.addListener&&mq.addListener(on); }
$("#themeBtn").onclick=()=>{ THEME=THEME==="dark"?"light":"dark"; lsSet("ptcg-theme",THEME); document.documentElement.dataset.theme=THEME; syncChips(); };
$("#sortSel").onchange=e=>{S.sort=e.target.value;saveUi();refresh()};
{ const ls=document.getElementById("langSel"); if(ls){ ls.value=S.lang; ls.onchange=()=>{ const b=document.querySelector(`#langSeg button[data-l="${ls.value}"]`); if(b) b.click(); }; } }
document.querySelectorAll("#langSeg button").forEach(b=>b.onclick=()=>{S.lang=b.dataset.l;saveUi();syncChips();rerenderGrid();if(MODAL)openCard(MODAL);try{if(typeof applyI18n==="function")applyI18n();}catch(e){}});
const doResetF=()=>{Object.assign(S,{q:"",cat:"",set:"",fan:"",hpMin:"",hpMax:"",prints:false,inDeck:false});[S.sub,S.rule,S.type,S.mark].forEach(s=>s.clear());resetMore();$("#q").value="";$("#q2").value="";$("#fSet").value="";$("#hpMin").value="";$("#hpMax").value="";buildSub();refresh();};
$("#resetTop").onclick=$("#resetEmpty").onclick=doResetF;
$("#gUndo").onclick=undo;
document.querySelectorAll("#viewSeg button").forEach(b=>b.onclick=()=>{ VIEW=b.dataset.v; lsSet("ptcg-view",VIEW); syncChips(); rerenderGrid(); });
$("#sizeR").addEventListener("input",e=>{ TILE=+e.target.value; lsSet("ptcg-tile",TILE); $("#grid").style.setProperty("--tile",TILE+"px"); if($("#arcGrid")) $("#arcGrid").style.setProperty("--tile",TILE+"px"); });
$("#moreBtn").onclick=renderMore; io.observe($("#more"));
const toggleDeck=()=>{deckOpen=!deckOpen;deckOpenSet=true;deckCollapsed=false;renderDeck();updateBnav();};
$("#deckToggle").onclick=()=>window.DKF?(window.DKF.on?window.DKF.leave(false):window.DKF.enter("cards")):toggleDeck(); $("#bnDeck").onclick=toggleDeck;
window.addEventListener("resize",()=>{ if(innerWidth>1100){ deckOpen=true; deckCollapsed=false; if($("#app").classList.contains("nodeck")||$("#deck").classList.contains("collapsed")) renderDeck(); } });
$("#bnFilters").onclick=()=>$("#filters").classList.toggle("open"); $("#fDone").onclick=()=>{$("#filters").classList.remove("open"); window.scrollTo({top:0});};
$("#app").addEventListener("click",e=>{ if(e.target.id==="app"&&deckOpen&&innerWidth<=760){ deckOpen=false; deckOpenSet=true; renderDeck(); updateBnav(); } });
let errShown=0; const errToast=m=>{ if(errShown++<2) toast("Ups, coś poszło nie tak: "+m); };
window.addEventListener("error",e=>errToast(e.message||"błąd")); window.addEventListener("unhandledrejection",e=>errToast((e.reason&&e.reason.message)||"błąd"));
const of=$("#openFilters"); const mq=matchMedia("(max-width:760px)"); const syncOF=()=>{of.style.display=mq.matches?"inline-flex":"none"}; syncOF(); mq.addEventListener("change",syncOF);
of.onclick=()=>$("#filters").classList.add("open");
document.addEventListener("click",e=>{const f=$("#filters"); if(f.classList.contains("open")&&!f.contains(e.target)&&!e.target.closest("#openFilters,#bnFilters")) f.classList.remove("open");},true);

/* ---------- learning-mode word tooltip ---------- */
const tip=document.createElement("div"); tip.id="wtip"; tip.hidden=true; tip.setAttribute("role","tooltip"); document.body.appendChild(tip);
let tipEl=null;
function showTip(el){ if(tipEl&&tipEl!==el) tipEl.classList.remove("on"); tipEl=el; el.classList.add("on");
  tip.textContent=el.dataset.pl; tip.hidden=false;
  const r=el.getBoundingClientRect(), tw=tip.offsetWidth, th=tip.offsetHeight;
  let x=r.left+r.width/2-tw/2; x=Math.max(12,Math.min(x,innerWidth-tw-12));
  let y=r.top-th-6; if(y<8) y=r.bottom+6;
  tip.style.left=x+"px"; tip.style.top=y+"px"; }
function hideTip(){ tip.hidden=true; if(tipEl) tipEl.classList.remove("on"); tipEl=null; }
document.addEventListener("pointerover",e=>{const w=e.target.closest&&e.target.closest(".lw"); if(w&&e.pointerType==="mouse") showTip(w);});
document.addEventListener("pointerout",e=>{const w=e.target.closest&&e.target.closest(".lw"); if(w&&e.pointerType==="mouse"&&!w.contains(e.relatedTarget)) hideTip();});
document.addEventListener("focusin",e=>{const w=e.target.closest&&e.target.closest(".lw"); w?showTip(w):(tipEl&&hideTip());});
document.addEventListener("click",e=>{const w=e.target.closest&&e.target.closest(".lw"); if(w){ e.stopPropagation(); (tipEl===w&&!tip.hidden&&matchMedia("(hover:none)").matches)?hideTip():showTip(w);} else if(tipEl) hideTip();});
document.addEventListener("scroll",()=>tipEl&&hideTip(),true);

/* ---------- boot ---------- */
(async function boot(){
  route();
  $("#themeBtn").setAttribute("aria-checked",THEME==="dark"); gbSyncThemeAria(); document.querySelectorAll("#langSeg button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.l===S.lang)); { const ls=document.getElementById("langSel"); if(ls) ls.value=S.lang; document.querySelectorAll("[data-gymlang]").forEach(x=>{ x.textContent=S.lang==="en"?"EN":"PL"; x.setAttribute("aria-pressed",String(S.lang==="en")); }); }
  try{
    const [d,pl,meta,bw]=await Promise.all([loadData("cards"),loadData("pl").catch(()=>({})),loadData("meta").catch(()=>null),FILE_MODE?loadData("bot-wagi").catch(()=>null):fetch("data/bot-wagi.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).catch(()=>null)]);
    if(bw&&bw.w){ Object.assign(BOTW,bw.w); BOTW_INFO=bw; }
/* @if fix_trzy */
    PL=pl; SETS=d.sets; CARDS=d.cards; for(const c of CARDS) if(c.ab&&c.at){ const n=c.ab.length; c.ab=c.ab.filter(b=>!c.at.some(a=>a.n===b.n&&(a.e||"").trim()===(b.e||"").trim())); if(!c.ab.length&&n) delete c.ab; } /* dane: ten sam wpis jako atak i zdolnosc (Azurill) = tylko atak */
/* @else */
    PL=pl; SETS=d.sets; CARDS=d.cards;
/* @endif */
    if(meta&&meta.use&&Object.keys(meta.use).length>5) applyMeta(meta.use);
    META_DATA=meta||null; TDECKS=(meta&&meta.decks||[]).filter(d=>d.list&&d.list.length).slice(0,10);
    if(d.updated){ const dt=new Date(d.updated); if(!isNaN(dt)) $("#dataDate").textContent=dt.toLocaleDateString("pl-PL"); }
    if(d.marks&&d.marks.length){ $("#hdrMarks").innerHTML=d.marks.map(x=>`<span class="reg ${esc(x)}">${esc(x)}</span>`).join(""); } 
    if(d.marks&&d.marks.length){ const m=d.marks; $("#dataMarks").textContent="ze znakiem "+(m.length>1?m.slice(0,-1).join(", ")+" lub "+m[m.length-1]:m[0]); }
    for(const c of CARDS){ BYKEY[c.k]=c; c.p=c.prints.map(p=>{p.k=c.k;p.no=parseInt(p.n,10)||0;PRINTS[p.id]=p;return p.id;}); }
    prepBrain();
/* @if kreator */
    try{ if(window.FAN_REG&&FAN_REG.initFromIdb) await Promise.race([FAN_REG.initFromIdb(),new Promise(r=>setTimeout(r,4000))]); }catch(e){ console.warn("Własne karty: nie wczytano",e); }
/* @endif */
    $("#totalInfo").textContent=`${CARDS.length} kart · ${Object.keys(PRINTS).length} druków`;
    $("#loading").remove(); buildFilters(); refresh(); window.STORE_P=initStore(); READY=true; route(); try{if(typeof applyI18n==="function")applyI18n();}catch(e){}
/* @if kreator */
    try{ if(location.hash==="#kreator"&&window.KREATOR_BOOT) KREATOR_BOOT.open(); }catch(e){} /* route() po wczytaniu danych chowa sekcję otwartą wcześniej z #kreator */
/* @endif */
  }catch(e){ console.error(e); const L=$("#loading"); if(L) L.textContent="Nie udało się wczytać danych kart. Odśwież stronę."; else toast("Ups, coś poszło nie tak: "+e.message); }
})();
