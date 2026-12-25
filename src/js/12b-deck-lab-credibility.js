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
  window.labHandCompare=labHandCompare;
  window.labDeadCardStats=labDeadCardStats;
}

/* ======================= Hand Sim A vs B + Analizator martwych kart ======================= */

const _LAB_HS_BASIC=1, _LAB_HS_SUP=2, _LAB_HS_SEARCH=4, _LAB_HS_ENERGY=8;

function _labHsFlags(c){
  if(!c) return 0;
  let f=0;
  if(c.c==="P"&&c.stage==="Basic") f|=_LAB_HS_BASIC;
  else if(c.c==="E") f|=_LAB_HS_ENERGY;
  else if(c.c==="T"){
    if(c.sub==="Supporter") f|=_LAB_HS_SUP;
    if(c.sub==="Item"){
      const roles=c._roles;
      const S=c._S;
      if((Array.isArray(roles)&&(roles.includes("searchP")||roles.includes("searchE")))||
         !!(S&&(S.search||S.tutor||S.dig||S.esearch))){
        f|=_LAB_HS_SEARCH;
      }
    }
  }
  return f;
}

function _labHsExpand(keys){
  const tmp=[];
  for(const [k,qRaw] of Object.entries(keys||{})){
    const q=Math.floor(Number(qRaw)||0);
    if(q<=0) continue;
    const fl=_labHsFlags(_labCardByKey(k));
    for(let i=0;i<q;i++) tmp.push(fl);
  }
  const arr=typeof Uint8Array==="function"?new Uint8Array(tmp.length):new Array(tmp.length);
  for(let i=0;i<tmp.length;i++) arr[i]=tmp[i];
  return arr;
}

function _labHsSimOne(masks,runs,seed){
  const n=masks.length;
  if(n<7||runs<=0){
    return {mulliganPct:0,basicSupPct:0,basicEnePct:0,avgBasics:0};
  }
  const work=typeof Uint8Array==="function"?new Uint8Array(n):masks.slice();
  if(typeof Uint8Array==="function") work.set(masks);
  let state=(seed>>>0)||0x51a7c3d1;
  let mulligans=0, basicSup=0, basicEne=0, basicSum=0;
  for(let r=0;r<runs;r++){
    let bCnt=0, hasSupOrSearch=false, hasEnergy=false;
    for(let i=0;i<7;i++){
      state=(state+0x6d2b79f5)|0;
      let t=Math.imul(state^(state>>>15),1|state);
      t=(t+Math.imul(t^(t>>>7),61|t))^t;
      const rnd=((t^(t>>>14))>>>0)/4294967296;
      const j=i+((rnd*(n-i))|0);
      const f=work[j];
      work[j]=work[i];
      work[i]=f;
      if(f&_LAB_HS_BASIC) bCnt++;
      if(f&(_LAB_HS_SUP|_LAB_HS_SEARCH)) hasSupOrSearch=true;
      if(f&_LAB_HS_ENERGY) hasEnergy=true;
    }
    basicSum+=bCnt;
    if(bCnt===0) mulligans++;
    else {
      if(hasSupOrSearch) basicSup++;
      if(hasEnergy) basicEne++;
    }
  }
  return {
    mulliganPct:+((mulligans/runs)*100).toFixed(1),
    basicSupPct:+((basicSup/runs)*100).toFixed(1),
    basicEnePct:+((basicEne/runs)*100).toFixed(1),
    avgBasics:+(basicSum/runs).toFixed(2)
  };
}

/**
 * Szybkie parowane porównanie spójności ręki startowej A vs B (domyślnie 1000 rozdań, <10 ms).
 */
function labHandCompare(baseKeys,newKeys,n=1000){
  const runs=Math.max(1,Math.floor(Number(n)||1000));
  const seed=0x51a7c3d1;
  const a=_labHsSimOne(_labHsExpand(baseKeys),runs,seed);
  const b=_labHsSimOne(_labHsExpand(newKeys),runs,seed);
  return {
    a,
    b,
    delta:{
      mulliganPct:+(b.mulliganPct-a.mulliganPct).toFixed(1),
      basicSupPct:+(b.basicSupPct-a.basicSupPct).toFixed(1),
      basicEnePct:+(b.basicEnePct-a.basicEnePct).toFixed(1),
      avgBasics:+(b.avgBasics-a.avgBasics).toFixed(2)
    },
    runs
  };
}

/**
 * Statystyki „martwych kart” na podstawie zakończonych partii: {win, endHand, played}.
 */
function labDeadCardStats(records){
  const list=Array.isArray(records)?records:[];
  const map=new Map();
  const touch=id=>{
    let st=map.get(id);
    if(!st){
      const c=_labCardByKey(id);
      st={
        k:id,
        name:c&&c.n?c.n:String(id),
        games:0,
        deadCount:0,
        deadPct:0,
        playedCount:0,
        winWhenPlayedCount:0,
        winWhenPlayedPct:null
      };
      map.set(id,st);
    }
    return st;
  };
  for(const rec of list){
    if(!rec) continue;
    const win=!!rec.win;
    const handSet=new Set();
    const playedSet=new Set();
    if(Array.isArray(rec.endHand)){
      for(const id of rec.endHand) if(id!=null&&id!=="") handSet.add(String(id));
    }
    if(Array.isArray(rec.played)){
      for(const id of rec.played) if(id!=null&&id!=="") playedSet.add(String(id));
    }
    const seen=new Set();
    if(Array.isArray(rec.drawn)){
      for(const id of rec.drawn) if(id!=null&&id!=="") seen.add(String(id));
    }
    for(const id of handSet) seen.add(id);
    for(const id of playedSet) seen.add(id);
    for(const id of seen){
      const st=touch(id);
      st.games++;
      if(handSet.has(id)) st.deadCount++;
      if(playedSet.has(id)){
        st.playedCount++;
        if(win) st.winWhenPlayedCount++;
      }
    }
  }
  const cards=[];
  for(const st of map.values()){
    st.deadPct=st.games>0?+((st.deadCount/st.games)*100).toFixed(1):0;
    st.winWhenPlayedPct=st.playedCount>0?+((st.winWhenPlayedCount/st.playedCount)*100).toFixed(1):null;
    delete st.winWhenPlayedCount;
    cards.push(st);
  }
  const byDead=(x,y)=>y.deadPct-x.deadPct||y.deadCount-x.deadCount||x.name.localeCompare(y.name);
  cards.sort(byDead);
  const topDead=cards.filter(x=>x.games>=4).slice(0,6);
  return {totalGames:list.length,cards,topDead};
}
