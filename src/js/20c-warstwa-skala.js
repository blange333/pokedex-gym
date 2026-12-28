  /* Aplikacja ma na telefonie skalę 75%. Edytor i kreator są zaprojektowane na 360 px, więc na czas otwarcia dostają 100% (przyciski 44 px, a nie 33). */
  const skala=()=>setTimeout(()=>{ const v=document.getElementById("vp"); if(!v||typeof VP0==="undefined"||!/initial-scale=0\./.test(VP0)) return; const on=document.body.matches(".ed5-on,.kr2-on"), pelna="width=device-width,initial-scale=1";
    if(on){ v.content=pelna; return; } if(v.content!==pelna) return;
    const sc=VP0.match(/initial-scale=([\d.]+)/)[1]; v.content=VP0+",maximum-scale="+sc; /* bez tego przeglądarka zostaje przy 100% */ setTimeout(()=>{ if(!document.body.matches(".ed5-on,.kr2-on")&&v.content===VP0+",maximum-scale="+sc) v.content=VP0; },400); },0);
