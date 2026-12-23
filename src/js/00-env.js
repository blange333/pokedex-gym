document.querySelectorAll("link[data-font]").forEach(l=>l.media="all"); // czcionki dociągają się w tle
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const TYPES={Grass:"G",Fire:"R",Water:"W",Lightning:"L",Psychic:"P",Fighting:"F",Darkness:"D",Metal:"M",Dragon:"N",Colorless:"C"};
const TYPE_PL={Grass:"Trawiasty",Fire:"Ognisty",Water:"Wodny",Lightning:"Elektryczny",Psychic:"Psychiczny",Fighting:"Walczący",Darkness:"Mroczny",Metal:"Metalowy",Dragon:"Smoczy",Colorless:"Bezbarwny"};
const eIcon=t=>{const k=TYPES[t]||t;return `<span class="e ${k}" title="${esc(TYPE_PL[t]||t)}">${k}</span>`};
let DB=null, PL={}, SETS={}, CARDS=[], PRINTS={}, BYKEY={};
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}}, lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
let THEME=lsGet("ptcg-theme")||(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"), ADV=lsGet("ptcg-adv")==="1";
document.documentElement.dataset.theme=THEME; document.body.classList.toggle("adv",ADV);
let SKIN=lsGet("ptcg-skin")==="gb"?"gb":""; const gbSyncThemeAria=()=>{ document.querySelectorAll("[data-gymtheme]").forEach(x=>x.setAttribute("aria-pressed",String(THEME==="dark"))); document.querySelectorAll("[data-gymskin]").forEach(x=>x.setAttribute("aria-pressed",String(!!SKIN))); }; const applySkin=()=>{ if(SKIN) document.documentElement.dataset.skin=SKIN; else delete document.documentElement.dataset.skin; const b=document.getElementById("skinBtn"); if(b) b.setAttribute("aria-pressed",String(!!SKIN)); gbSyncThemeAria(); }; applySkin();
const S={q:"",cat:"",sub:new Set(),rule:new Set(),type:new Set(),mark:new Set(),set:"",hpMin:"",hpMax:"",prints:false,inDeck:false,sort:"set",lang:"learn",shown:0};
const PAGE=72;
let VIEW=lsGet("ptcg-view")||"list", TILE=+lsGet("ptcg-tile")||150, DSORT=+lsGet("ptcg-dsort")||0, TDECKS=[], HOVER=null;
const MF={ab:false,rb:false,atkT:new Set(),atkOp:"le",atkN:"",rcOp:"le",rc:"",weak:new Set(),rar:""};
const cmpOp=(v,op,n)=>op==="eq"?v===n:op==="ge"?v>=n:v<=n;
function moreMatch(c){
  if(MF.ab&&!(c.ab&&c.ab.length)) return false;
  if(MF.rb&&!(c.ex||c.mega||c.tera)) return false;
  if(MF.atkT.size&&!(c.at||[]).some(a=>(a.cost||[]).some(t=>MF.atkT.has(t)))) return false;
  if(MF.atkN!==""){ if(!(c.at&&c.at.length)) return false; if(!cmpOp(Math.min(...c.at.map(a=>(a.cost||[]).length)),MF.atkOp,+MF.atkN)) return false; }
  if(MF.rc!==""){ if(c.rc==null||!cmpOp(c.rc,MF.rcOp,+MF.rc)) return false; }
  if(MF.weak.size&&!(c.w||[]).some(w=>MF.weak.has(w.type))) return false;
  if(MF.rar&&!c.p.some(id=>PRINTS[id].r===MF.rar)) return false;
  return true; }
const moreCount=()=>(MF.ab?1:0)+(MF.rb?1:0)+MF.atkT.size+(MF.atkN!==""?1:0)+(MF.rc!==""?1:0)+MF.weak.size+(MF.rar?1:0);
function resetMore(){ Object.assign(MF,{ab:false,rb:false,atkOp:"le",atkN:"",rcOp:"le",rc:"",rar:""}); MF.atkT.clear(); MF.weak.clear();
  for(const [id,v] of [["#mfAtkOp","le"],["#mfAtkN",""],["#mfRcOp","le"],["#mfRc",""],["#mfRar",""]]){ const el=$(id); if(el) el.value=v; } }
try{const s=JSON.parse(localStorage.getItem("ptcg-ui2")||"null");if(s){S.lang=["pl","en","both","learn"].includes(s.lang)?s.lang:"learn";S.sort=s.sort||"set";}}catch(e){}
const saveUi=()=>{try{localStorage.setItem("ptcg-ui2",JSON.stringify({lang:S.lang,sort:S.sort}))}catch(e){}};

/* ---------- text helpers ---------- */
const T=s=>(s&&PL[s])||s;
const fmt=s=>esc(s).replace(/\{([GRWLPFDMCN])\}/g,(_,t)=>`<span class="e ${t}">${t}</span>`);
/* learning mode: English text, each word shows its Polish meaning */
function lemma(w){
  const W=PL["#w"]||{}; let l=w.toLowerCase().replace(/’/g,"'");
  if(W[l]) return W[l];
  if(l.endsWith("'s")) l=l.slice(0,-2); else if(l.endsWith("'")) l=l.slice(0,-1);
  if(W[l]) return W[l];
  const c=[];
  if(l.endsWith("ies")) c.push(l.slice(0,-3)+"y");
  if(l.endsWith("es")) c.push(l.slice(0,-2));
  if(l.endsWith("s")) c.push(l.slice(0,-1));
  if(l.endsWith("ied")) c.push(l.slice(0,-3)+"y");
  if(l.endsWith("ed")) c.push(l.slice(0,-2),l.slice(0,-1),l.slice(0,-3));
  if(l.endsWith("ing")) c.push(l.slice(0,-3),l.slice(0,-3)+"e",l.slice(0,-4));
  if(l.endsWith("er")) c.push(l.slice(0,-2),l.slice(0,-1));
  if(l.endsWith("ly")) c.push(l.slice(0,-2));
  for(const x of c) if(W[x]) return W[x];
  return "";
}
/* multi-word phrases are explained as one piece ("Knocked Out" = pokonany, not "pokonany" + "na zewnątrz") */
const PHRASES={"knocked out":"pokonany (Knocked Out)","is knocked out":"zostaje pokonany","knock out":"pokonać","knocks out":"pokonuje",
 "damage counters":"żetony obrażeń","damage counter":"żeton obrażeń","discard pile":"kupka odrzuconych kart","into your hand":"do ręki","into their hand":"do ręki",
 "active pokémon":"aktywny Pokémon (ten, który walczy)","active spot":"miejsce aktywnego Pokémona","benched pokémon":"Pokémon na ławce","your bench":"twoja ławka","on your bench":"na twojej ławce","the bench":"ławka",
 "basic energy":"podstawowa Energia","basic energy card":"karta podstawowej Energii","basic energy cards":"karty podstawowej Energii","defending pokémon":"Pokémon, który się broni (przeciwnika)","top card of your deck":"wierzchnia karta twojej talii","cards from the top of your deck":"karty z wierzchu twojej talii","from your hand":"z twojej ręki","from your discard pile":"z twojej kupki odrzuconych kart","to your hand":"do twojej ręki","special energy":"specjalna Energia","energy card":"karta Energii","energy cards":"karty Energii","basic pokémon":"Pokémon podstawowy (Basic)",
 "prize card":"karta nagrody","prize cards":"karty nagród","take a prize card":"weź kartę nagrody","retreat cost":"koszt wycofania","special condition":"stan specjalny (np. uśpienie, zatrucie)","special conditions":"stany specjalne (np. uśpienie, zatrucie)",
 "shuffle your deck":"potasuj swoją talię","shuffle their deck":"tasuje swoją talię","search your deck":"przeszukaj swoją talię","top of your deck":"wierzch twojej talii","bottom of your deck":"spód twojej talii",
 "your opponent's":"przeciwnika (należący do przeciwnika)","your opponent":"twój przeciwnik","your turn":"twoja tura","your next turn":"twoja następna tura","your first turn":"twoja pierwsza tura","during your next turn":"w twojej następnej turze","once during your turn":"raz w twojej turze","during your turn":"w twojej turze","this turn":"w tej turze",
 "this attack":"ten atak","this pokémon":"ten Pokémon","in play":"w grze (na stole)","up to":"najwyżej, do","flip a coin":"rzuć monetą","if heads":"jeśli wypadnie orzeł","if tails":"jeśli wypadnie reszka","for each":"za każdy",
 "pokémon tool":"narzędzie Pokémona (przyczepiasz do Pokémona)","supporter card":"karta Supportera (pomocnika)","item card":"karta przedmiotu","stadium card":"karta stadionu","rule box":"ramka zasad (ex, Mega…)",
 "pokémon ex":"Pokémon ex (po pokonaniu daje 2 nagrody)","stage 1":"etap 1 (pierwsza ewolucja)","stage 2":"etap 2 (druga ewolucja)","evolves from":"ewoluuje z","mega evolution":"Mega Ewolucja",
 "attached to":"przyczepiony do","attach it to":"przyczep ją do","draw a card":"dobierz kartę","draw cards":"dobierz karty","look at":"popatrz na","put them into your hand":"weź je do ręki","reveal them":"pokaż je","in any way you like":"jak chcesz","at any time":"w dowolnym momencie","as often as you like":"ile razy chcesz"};
let PHRASE_RE=null;
/* phrase keys are plain words: only apostrophes, é and spaces need care in the pattern */
function phraseRe(){
  if(!PHRASE_RE){ const ks=Object.keys(PHRASES).sort((x,y)=>y.length-x.length).map(k=>k.replace(/'/g,"['’]").replace(/é/g,"[eé]").replace(/ /g,"\\s+"));
    PHRASE_RE=new RegExp(`(?<![A-Za-zÀ-ÿ'’])(${ks.join("|")})(?![A-Za-zÀ-ÿ])`,"gi"); }
  return PHRASE_RE;
}
const phraseKey=t=>t.toLowerCase().replace(/\s+/g," ").replace(/’/g,"'").replace(/pokemon/g,"pokémon");
const ARTICLE=/^(?:the|a|an)$/i, ARTICLE_END=/(?<![A-Za-zÀ-ÿ'’])(the|a|an)(\s+)$/i;
const lw=(txt,pl,cls)=>`<span class="lw${cls?" "+cls:""}" tabindex="0" data-pl="${esc(pl)}">${esc(txt)}</span>`;
function learnFmt(s){
  const parts=String(s).split(phraseRe()); let out="";
  for(let i=0;i<parts.length;i++){
    if(i%2===1){ const p=parts[i]; out+=lw(p,PHRASES[phraseKey(p)]||PHRASES[phraseKey(p.replace(/^(?:the|a|an)\s+/i,""))]||p,"lwp"); continue; }
    let t=parts[i], art="";
    // "the" / "a" right before a phrase goes into the phrase: "the Active Pokémon" is one piece
    if(i+1<parts.length){ const m=t.match(ARTICLE_END); if(m&&PHRASES[phraseKey(parts[i+1])]){ art=m[1]+m[2]; t=t.slice(0,-art.length); parts[i+1]=art+parts[i+1]; } }
    out+=learnWords(t);
  }
  return out;
}
function learnWords(s){
  const tk=String(s).split(/(\{[GRWLPFDMCN]\}|[A-Za-zÀ-ÿ]+(?:['’][A-Za-z]+)?)/); let out="";
  for(let i=0;i<tk.length;i++){
    const t=tk[i];
    if(i%2===0){ out+=esc(t); continue; }
    if(t[0]==="{"){ out+=`<span class="e ${t[1]}">${t[1]}</span>`; continue; }
    // "the card", "a coin": the article sticks to the next word, so the hint covers both
    if(ARTICLE.test(t)&&i+2<tk.length&&/^ +$/.test(tk[i+1])&&tk[i+2][0]!=="{"){ const m=lemma(tk[i+2]); if(m){ out+=lw(t+tk[i+1]+tk[i+2],m); i+=2; continue; } }
    const m=lemma(t); out+=m?lw(t,m):esc(t);
  }
  return out;
}
const learnName=n=>{const p=PL["@"+n];return p&&p!==n?`<span class="lw" tabindex="0" data-pl="${esc(p)}">${esc(n)}</span>`:esc(n)};
function txt(en){ if(!en) return "";
  const pl=PL[en];
  if(S.lang==="learn") return `<p class="txt" lang="en">${learnFmt(en)}</p>${pl?`<details class="reveal"><summary>Pokaż tłumaczenie</summary><p class="txt">${fmt(PL["~"+en]||pl)}</p></details>`:""}`;
  if(S.lang==="en"||!pl) return `<p class="txt">${fmt(en)}</p>`;
  if(S.lang==="both") return `<p class="txt">${fmt(pl)}</p><p class="txt en" lang="en">${fmt(en)}</p>`;
  return `<p class="txt">${fmt(pl)}</p>`;
}
const plName=c=>{const p=PL["@"+c.n];return p&&p!==c.n&&S.lang!=="en"&&S.lang!=="learn"?p:""};
const subName=n=>S.lang!=="en"&&S.lang!=="learn"&&PL["@"+n]&&PL["@"+n]!==n?` <span style="color:var(--muted);font-weight:400">(${esc(PL["@"+n])})</span>`:"";
const hdName=n=>S.lang==="learn"?learnName(n):esc(n);

