/* Nowy kreator kart (flaga kreator2): #kreator jako osobna warstwa, leniwy import src/kreator2.js. */
(function(){
  let mod=null;
/* @include js/20c-warstwa-skala.js */
  async function sync(){
    const on=location.hash==="#kreator"; document.body.classList.toggle("kr2-on",on); skala();
    if(!on){ if(mod) mod.hide(); return; }
    if(typeof READY==="undefined"||!READY) return void setTimeout(sync,150);
    let el=document.getElementById("kr2"); if(!el){ el=document.createElement("section"); el.id="kr2"; document.body.append(el); }
    try{ mod=mod||await import("./src/kreator2.js"); await mod.mount(el); }catch(e){ console.error(e); el.textContent="Nie udało się wczytać kreatora. Odśwież stronę. / The card maker didn't load. Reload the page."; }
  }
  window.addEventListener("hashchange",sync);
  document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("#flowTabs [data-ftab]"); if(b&&b.dataset.ftab==="kreator") location.hash="#kreator"; },true);
  if(location.hash==="#kreator") sync();
})();
