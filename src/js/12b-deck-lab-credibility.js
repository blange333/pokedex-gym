/* ======================= Deck Lab: wiarygodność symulacji i wyjaśnialność zmian ======================= */
/* Czysty, zero-zależnościowy moduł pomocniczy dla Deck Lab (ładowany razem z 12-deck-lab.js). */

function _labEscHtml(s){
  return String(s==null?"":s).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}

function _labCardByKey(cardKey){
  return (typeof BYKEY!=="undefined"&&BYKEY)?BYKEY[cardKey]||null:null;
}

function _labCardName(cardKey){
  const c=_labCardByKey(cardKey);
  return c&&c.n?c.n:String(cardKey||"");
}

function _labErfc(x){
  /* Aproksymacja Abramowitza-Steguna (7.1.26) dla erfc(x), x >= 0. */
  const z=Math.abs(x);
  const t=1/(1+0.3275911*z);
  const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-z*z);
  const erf=x<0?-y:y;
  return 1-erf;
}

/**
 * Zwraca poziom obsługi karty w silniku symulacji: "full" | "partial" | "raw" | "none".
 */
function labCardSupport(cardKey){
  const c=_labCardByKey(cardKey);
  if(!c) return "none";
  const hasText=c.c==="P"
    ?((Array.isArray(c.ab)&&c.ab.some(a=>a&&a.e))||(Array.isArray(c.at)&&c.at.some(a=>a&&a.e)))
    :!!c.e;
  if(c.basicE||(c.c==="P"&&!hasText)) return "full";
  const eff=(typeof LAB!=="undefined"&&LAB&&LAB.eff)?LAB.eff:null;
  if(eff){
    if(eff.todo&&(eff.todo[c.n]||eff.todo[cardKey])) return "raw";
    if(eff.czesciowo&&(eff.czesciowo[c.n]||eff.czesciowo[cardKey])) return "partial";
  }
  if(typeof cardToFlow==="function"){
    try{
      const flow=cardToFlow(c);
      if(flow&&flow.status) return flow.status;
    }catch(e){}
  }
  return "full";
}

/**
 * Liczy pokrycie obsługi kart dla mapy {cardKey: qty}.
 */
function labCredibility(keys){
  let total=0, full=0, partial=0, raw=0;
  const issues=[];
  for(const [k,qRaw] of Object.entries(keys||{})){
    const qty=Number(qRaw)||0;
    if(qty<=0) continue;
    const status=labCardSupport(k);
    total+=qty;
    if(status==="full") full+=qty;
    else if(status==="partial"){ partial+=qty; issues.push({k,name:_labCardName(k),qty,status}); }
    else if(status==="raw"){ raw+=qty; issues.push({k,name:_labCardName(k),qty,status}); }
  }
  issues.sort((a,b)=>b.qty-a.qty||a.name.localeCompare(b.name));
  const pct=total===0?0:Math.round((100*full)/total);
  const grade=pct>=90?"high":pct>=75?"mid":"low";
  return {total,full,partial,raw,pct,grade,issues};
}

/**
 * Zwraca listy usuniętych i dodanych kart między baseKeys a newKeys.
 */
function labDiffList(baseKeys,newKeys){
  const b=baseKeys||{}, n=newKeys||{};
  const all=new Set([...Object.keys(b),...Object.keys(n)]);
  const removed=[], added=[];
  for(const k of all){
    const d=(Number(n[k])||0)-(Number(b[k])||0);
    if(d<0) removed.push({k,name:_labCardName(k),delta:-d});
    else if(d>0) added.push({k,name:_labCardName(k),delta:d});
  }
  const byDelta=(x,y)=>y.delta-x.delta||x.name.localeCompare(y.name);
  removed.sort(byDelta);
  added.sort(byDelta);
  return {removed,added};
}

/**
 * Renderuje czytelny HTML różnic talii (.lab-diff) z chipsami .lab-d-rem i .lab-d-add.
 */
function labDiffHtml(baseKeys,newKeys){
  const {removed,added}=labDiffList(baseKeys,newKeys);
  const chip=(cls,sign,it)=>{
    const c=_labCardByKey(it.k);
    const pid=c&&Array.isArray(c.p)&&c.p[0]?c.p[0]:"";
    const open=pid?` data-open="${_labEscHtml(pid)}"`:"";
    return `<span class="${cls}"${open}>${sign}${it.delta}\u00d7 ${_labEscHtml(it.name)}</span>`;
  };
  const parts=[
    ...removed.map(it=>chip("lab-d-rem","\u2212",it)),
    ...added.map(it=>chip("lab-d-add","+",it))
  ];
  return `<div class="lab-diff">${parts.join("")}</div>`;
}

/**
 * Wykrywa asymetrię obsługi: podmiana usuwa karty partial/raw i wstawia karty full.
 */
function labSwapBiasWarn(baseKeys,newKeys){
  const {removed,added}=labDiffList(baseKeys,newKeys);
  const removedWeak=[];
  for(const it of removed){
    const status=labCardSupport(it.k);
    if(status==="partial"||status==="raw") removedWeak.push({k:it.k,name:it.name,delta:it.delta,status});
  }
  const addedFull=[];
  for(const it of added){
    if(labCardSupport(it.k)==="full") addedFull.push({k:it.k,name:it.name,delta:it.delta,status:"full"});
  }
  const bias=removedWeak.length>0&&addedFull.length>0;
  const message=bias
    ?`Uwaga: zamiana usuwa karty słabiej obsługiwane (${removedWeak.map(x=>x.name).join(", ")}) i dodaje w pełni obsługiwane (${addedFull.map(x=>x.name).join(", ")}). Różnica winrate może wynikać z asymetrii silnika.`
    :"";
  return {bias,removedWeak,addedFull,message};
}

/**
 * Ocena statystyczna różnicy winrate D (ułamek) przy błędzie standardowym se i kCands porównaniach.
 */
function labVerdict(D,se,kCands=1){
  const diff=Number(D)||0;
  const err=Number(se)||0;
  const k=Math.max(1,Number(kCands)||1);
  const ci95=1.96*err;
  const z=err>0?diff/err:0;
  const p=Math.min(1,Math.max(0,_labErfc(Math.abs(z)/Math.SQRT2)));
  const pAdj=Math.min(1,1-Math.pow(1-p,k));
  let level="noise", label="W granicach szumu";
  if(diff>0&&pAdj<0.05){ level="strong"; label="Pewna poprawa"; }
  else if(diff>0&&p<0.05&&pAdj>=0.05){ level="promising"; label="Obiecująca (warto potwierdzić)"; }
  else if(diff<0&&p<0.05){ level="regress"; label="Regresja"; }
  return {
    pp:+(diff*100).toFixed(1),
    ci95pp:+(ci95*100).toFixed(1),
    z:+z.toFixed(2),
    p:+p.toFixed(4),
    pAdj:+pAdj.toFixed(4),
    level,
    label
  };
}

/**
 * Czy dostępna jest kolekcja zalogowanego użytkownika (false w trybie PAGES lub bez logowania).
 */
function labHasCollection(){
  if(typeof PAGES!=="undefined"&&PAGES) return false;
  return !!(typeof window!=="undefined"&&window.KT&&window.KT.user&&window.KT.col);
}

/**
 * Zwraca posiadaną liczbę kopii danej karty (99 dla Basic Energy przy nieograniczonej energii).
 */
function labOwnedQty(cardKey){
  if(!labHasCollection()) return 0;
  const KT=window.KT;
  const c=_labCardByKey(cardKey);
  const unlimited=KT.ust?KT.ust.energia_bez_limitu!==0:!(KT.set&&KT.set.energia_bez_limitu===false);
  if(c&&c.basicE&&unlimited) return 99;
  const q=Number(KT.col[cardKey]||0);
  return q>0?q:0;
}

if(typeof window!=="undefined"){
  window.labCardSupport=labCardSupport;
  window.labCredibility=labCredibility;
  window.labSwapBiasWarn=labSwapBiasWarn;
  window.labVerdict=labVerdict;
  window.labDiffList=labDiffList;
  window.labDiffHtml=labDiffHtml;
  window.labOwnedQty=labOwnedQty;
  window.labHasCollection=labHasCollection;
}
