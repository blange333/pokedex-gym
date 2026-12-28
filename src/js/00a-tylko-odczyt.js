/* Strona testowa (flaga strona_testowa): żadnych zapisów do api/. Odczyty działają normalnie. */
window.TYLKO_ODCZYT=true;
(function(){
  const zapis=(u,m)=>{ if(/^(GET|HEAD)$/i.test(m||"GET")) return false; try{ return /\/api\//.test(new URL(String(u),document.baseURI).pathname); }catch(e){ return true; } };
  const f=window.fetch; window.fetch=function(u,o){ const r=u&&typeof u==="object"&&"url" in u, url=r?u.url:u, m=(o&&o.method)||(r?u.method:"GET"); if(zapis(url,m)){ console.info("[strona testowa] zatrzymany zapis: "+m+" "+url); return Promise.resolve(new Response(JSON.stringify({error:"Strona testowa niczego nie zapisuje na serwerze."}),{status:403,headers:{"Content-Type":"application/json"}})); } return f.apply(this,arguments); };
  const op=XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open=function(m,u){ if(zapis(u,m)) throw new Error("Strona testowa niczego nie zapisuje na serwerze."); return op.apply(this,arguments); };
  if(navigator.sendBeacon){ const b=navigator.sendBeacon.bind(navigator); navigator.sendBeacon=(u,d)=>zapis(u,"POST")?false:b(u,d); }
})();
