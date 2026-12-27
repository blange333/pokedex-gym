/* Kreator kart fanowskich – leniwy bootstrapper (flaga `kreator` w manifest.json; zero fontów/płyt w index.html) */
(function(){
  let mod=null, loading=null;
  async function openKreator(){
    document.body.classList.remove("gym-mode","flow-mode","lab-mode");
    document.body.classList.add("kreator-mode");
    const sec=document.getElementById("kreator"); if(sec) sec.hidden=false;
    document.querySelectorAll("#modeNav [data-mn]").forEach(a=>a.classList.toggle("on",a.dataset.mn==="kreator"));
    if(!mod){
      if(!loading) loading=import("./src/kreator.js").then(m=>{ mod=m; return m; }).catch(e=>{
        loading=null; const box=document.getElementById("kreatorMain");
        if(box) box.innerHTML=`<p class="hint">Nie udało się załadować Kreatora kart: ${String(e&&e.message||e)}</p>`;
        throw e;
      });
      await loading;
    }
    if(mod&&typeof mod.mount==="function") mod.mount(document.getElementById("kreatorMain"));
  }
  function closeKreator(){
    document.body.classList.remove("kreator-mode");
    const sec=document.getElementById("kreator"); if(sec) sec.hidden=true;
  }
  function syncHash(){ if(location.hash==="#kreator") openKreator(); else if(document.body.classList.contains("kreator-mode")) closeKreator(); }
  window.addEventListener("hashchange",syncHash);
  document.addEventListener("click",e=>{
    const a=e.target.closest&&e.target.closest("#modeNav [data-mn]");
    if(!a) return;
    if(a.dataset.mn==="kreator"){ e.preventDefault(); if(location.hash!=="#kreator") location.hash="#kreator"; else openKreator(); }
    else closeKreator();
  },true);
  if(location.hash==="#kreator") setTimeout(openKreator,0);
  window.KREATOR_BOOT={open:openKreator,close:closeKreator};
})();
