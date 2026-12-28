/* Kreator kart fanowskich – podstrona w #flow (Karty) z wyróżnieniem jak Przygoda; leniwy import src/kreator.js */
(function(){
  let mod=null, loading=null, curTab="cf";
  function setFlowTab(tab){
    curTab=tab==="kreator"?"kreator":"cf";
    const fm=document.getElementById("flowMain"), km=document.getElementById("kreatorMain");
    if(fm) fm.hidden=(curTab==="kreator");
    if(km) km.hidden=(curTab!=="kreator");
    document.querySelectorAll("#flowTabs [data-ftab]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.ftab===curTab)));
  }
  async function openKreator(){
    if(typeof openFlow==="function") try{ openFlow(); }catch(e){}
    document.body.classList.remove("gym-mode","lab-mode");
    document.body.classList.add("flow-mode");
    const sec=document.getElementById("flow"); if(sec) sec.hidden=false;
    document.querySelectorAll("#modeNav [data-mn]").forEach(a=>a.classList.toggle("on",a.dataset.mn==="flow"));
    setFlowTab("kreator");
    if(!mod){
      if(!loading) loading=import("./src/kreator.js").then(m=>{ mod=m; return m; }).catch(e=>{
        loading=null; const box=document.getElementById("kreatorMain");
        if(box) box.innerHTML=`<p class="hint">Nie udało się załadować Kreatora kart: ${String(e&&e.message||e)}</p>`;
        throw e;
      });
      await loading;
    }
    if(mod&&typeof mod.mount==="function") mod.mount(document.getElementById("kreatorMain"));
    if(location.hash==="#kreator"){
      document.body.classList.add("flow-mode");
      if(sec) sec.hidden=false;
      setFlowTab("kreator");
    }
  }
  function syncHash(){
    if(location.hash==="#kreator") openKreator();
    else if(location.hash==="#flow"&&curTab==="kreator") setFlowTab("cf");
  }
  window.addEventListener("hashchange",syncHash);
  document.addEventListener("click",e=>{
    const tb=e.target.closest&&e.target.closest("#flowTabs [data-ftab]");
    if(tb){
      if(tb.dataset.ftab==="kreator"){ if(location.hash!=="#kreator") location.hash="#kreator"; else openKreator(); }
      else { setFlowTab("cf"); if(location.hash==="#kreator") history.replaceState(null,"","#flow"); }
      return;
    }
    const mn=e.target.closest&&e.target.closest("#modeNav [data-mn='flow']");
    if(mn&&curTab==="kreator") setFlowTab("cf");
  },true);
  if(location.hash==="#kreator") setTimeout(openKreator,0);
  window.KREATOR_BOOT={open:openKreator,setTab:setFlowTab};
})();
