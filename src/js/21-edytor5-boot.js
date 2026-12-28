/* Nowy edytor CardFlow (flaga edytor5): #flow-edit[/karta[/efekt]]; leniwy import src/edytor5.js. Tylko odczyt z serwera. */
(function(){
  let mod=null;
/* @include js/20c-warstwa-skala.js */
  const flows=async()=>{ for(const u of ["api/card-flows?pelne=1","data/card-flows.json"]) try{ const r=await fetch(u,{cache:"no-cache"}); if(!r.ok) continue; const j=await r.json(), f=Array.isArray(j)?j:(j&&(j.flows||j.items)), L=Array.isArray(f)?f:Object.values(f||{}); if(!L.length) continue;
    /* serwer podaje niezatwierdzone szkice tylko jako nagłówki: dociągnij je */
    const br=L.filter(x=>x&&!Array.isArray(x.effects)&&x.cardKey); let n=0; await Promise.all(Array.from({length:6},async()=>{ while(n<br.length){ const x=br[n++]; const q=await fetch("api/card-flows/"+encodeURIComponent(x.cardKey),{cache:"no-store"}); if(!q.ok) throw new Error("HTTP "+q.status); Object.assign(x,await q.json()); } })); return L.filter(x=>x&&Array.isArray(x.effects)); }catch(e){ console.warn("edytor5",u,e); } throw new Error("card-flows"); };
  async function sync(){
    const on=location.hash.startsWith("#flow-edit"); document.body.classList.toggle("ed5-on",on); skala();
    if(!on){ if(mod) mod.hide(); return; }
    if(typeof READY==="undefined"||!READY) return void setTimeout(sync,150);
    let el=document.getElementById("ed5"); if(!el){ el=document.createElement("section"); el.id="ed5"; document.body.append(el); }
    try{ mod=mod||await import("./src/edytor5.js"); await mod.mount(el,{cards:()=>CARDS,flows,save:!window.TYLKO_ODCZYT}); }catch(e){ console.error(e); el.textContent="The editor didn't load. Reload the page."; }
  }
  window.addEventListener("hashchange",sync); if(location.hash.startsWith("#flow-edit")) sync();
  /* wejście z widoku karty w #flow (flowDetail jest zamknięte w swoim module, więc patrzymy na DOM) */
  const add=()=>{ const c=document.querySelector("#flowDetail .fl-card"), k=typeof FLOW!=="undefined"&&FLOW.sel; if(!c||!k||c.querySelector("#flowEd5")) return; const b=document.createElement("a"); b.id="flowEd5"; b.className="btn"; b.href="#flow-edit/"+k; b.textContent="Edytuj zdania karty"; b.style.cssText="align-self:flex-start;margin:4px 0;min-height:44px;display:inline-flex;align-items:center"; const m=c.querySelector(".fl-meta"); if(m) m.after(b); else c.prepend(b); };
  const fm=document.getElementById("flowMain"); if(fm) new MutationObserver(add).observe(fm,{childList:true,subtree:true});
})();
