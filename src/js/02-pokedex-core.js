/* ---------- filters ---------- */
const CATS=[["P","Pokémon"],["T","Trener"],["E","Energia"]];
const SUBS={P:[["Basic","Basic"],["Stage1","Stage 1"],["Stage2","Stage 2"]],T:[["Item","Item"],["Supporter","Supporter"],["Tool","Pokémon Tool"],["Stadium","Stadium"]],E:[["Basic","Podstawowa"],["Special","Specjalna"]]};
const RULES={P:[["ex","Pokémon ex"],["mega","Mega"],["tera","Tera"],["ace","ACE SPEC"],["norule","Bez Rule Boxa"]],T:[["ace","ACE SPEC"]],E:[["ace","ACE SPEC"]]};
function chip(el,val,label,set,cb){const b=document.createElement("button");b.type="button";b.className="chip";b.innerHTML=label;b.dataset.v=val;
  b.onclick=()=>{set.has(val)?set.delete(val):set.add(val);cb()};el.appendChild(b);return b;}
function buildFilters(){
  const fc=$("#fCat");fc.innerHTML="";
  CATS.forEach(([v,l])=>{const b=document.createElement("button");b.type="button";b.className="chip";b.textContent=l;b.dataset.v=v;
    b.onclick=()=>{S.cat=S.cat===v?"":v;S.sub.clear();S.rule.clear();buildSub();refresh()};fc.appendChild(b)});
  const ft=$("#fType");ft.innerHTML="";Object.keys(TYPES).forEach(t=>chip(ft,t,eIcon(t)+(TYPE_PL[t]),S.type,refresh));
  const fm=$("#fMark");fm.innerHTML="";[...new Set(Object.values(PRINTS).map(p=>p.m).filter(Boolean))].sort().forEach(m=>chip(fm,m,`<span class="reg ${m}">${m}</span>`,S.mark,refresh));
  const fs=$("#fSet");Object.entries(SETS).sort((a,b)=>b[1].d.localeCompare(a[1].d)).forEach(([id,s])=>{const o=document.createElement("option");o.value=id;o.textContent=`${s.n} (${s.c})`;fs.appendChild(o)});
  fs.onchange=()=>{S.set=fs.value;refresh()};
  const fat=$("#mfAtkT");fat.innerHTML="";Object.keys(TYPES).forEach(t=>chip(fat,t,eIcon(t),MF.atkT,refresh));
  const fw=$("#mfWeak");fw.innerHTML="";Object.keys(TYPES).filter(t=>t!=="Colorless").forEach(t=>chip(fw,t,eIcon(t),MF.weak,refresh));
  const fr=$("#mfRar");[...new Set(Object.values(PRINTS).map(p=>p.r).filter(Boolean))].sort().forEach(r=>{const o=document.createElement("option");o.value=r;o.textContent=r;fr.appendChild(o)});
  fr.onchange=()=>{MF.rar=fr.value;refresh()};
  document.querySelectorAll("[data-mf]").forEach(b=>b.onclick=()=>{MF[b.dataset.mf]=!MF[b.dataset.mf];refresh()});
  let mfT=null; const mfNum=()=>{clearTimeout(mfT);mfT=setTimeout(()=>{MF.atkOp=$("#mfAtkOp").value;MF.atkN=$("#mfAtkN").value;MF.rcOp=$("#mfRcOp").value;MF.rc=$("#mfRc").value;refresh()},250)};
  for(const id of ["#mfAtkOp","#mfAtkN","#mfRcOp","#mfRc"]){ $(id).addEventListener("input",mfNum); $(id).addEventListener("change",mfNum); }
  buildSub(); buildFan();
}
/* Karty z kreatora: filtr wspólny dla Pokédexu i edytora talii, także w trybie prostym. Bez własnych kart grupa jest ukryta. */
const fanMoje=()=>CARDS.filter(c=>c.fan&&!c.obca).length;
function buildFan(){ const g=$("#gFan"), f=$("#fFan"); if(!g||!f) return; const n=fanMoje(); g.hidden=!n; if(!n) S.fan="";
  f.innerHTML=[["","Wszystkie"],["tak",`Tylko fanowskie (${n})`],["nie","Bez fanowskich"]].map(([v,l])=>`<button type="button" class="chip" data-fan="${v}" aria-pressed="${(S.fan||"")===v}">${l}</button>`).join("");
  f.querySelectorAll("button").forEach(b=>b.onclick=()=>{ S.fan=b.dataset.fan; refresh(); });
  const fs=$("#fSet"), o=fs&&fs.querySelector('option[value="FAN"]'); if(fs&&n&&!o&&SETS.FAN){ const x=document.createElement("option"); x.value="FAN"; x.textContent=`${SETS.FAN.n} (FAN)`; fs.append(x); } else if(o&&!n){ if(S.set==="FAN"){ S.set=""; fs.value=""; } o.remove(); } }
let fanT=null; /* wiele kart naraz (start strony, import) = jedno odświeżenie */
function fanZmiana(){ if(typeof READY==="undefined"||!READY) return; LIST=LIST.filter(x=>!x.c||!x.c.fan||BYKEY[x.c.k]); /* usunięta karta znika z listy od razu, zanim ktoś ją przerysuje */ clearTimeout(fanT); fanT=setTimeout(()=>{ buildFan(); const n=S.shown; refresh(); while(S.shown<Math.min(n,LIST.length)) renderMore(); },60); }
function buildSub(){
  const fs=$("#fSub"),fr=$("#fRule");fs.innerHTML="";fr.innerHTML="";
  const cat=S.cat;
  $("#gSub").hidden=!cat;$("#gHp").hidden=cat&&cat!=="P";
  (SUBS[cat]||[]).forEach(([v,l])=>chip(fs,v,l,S.sub,refresh));
  (cat?RULES[cat]:[["ex","Pokémon ex"],["mega","Mega"],["tera","Tera"],["ace","ACE SPEC"]]).forEach(([v,l])=>chip(fr,v,l,S.rule,refresh));
}
function syncChips(){
  document.querySelectorAll("#fCat .chip").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===S.cat));
  document.querySelectorAll("#ctabs .ctab").forEach(b=>{ const on=!S.alb&&!S.arc&&b.dataset.ctab===S.cat; b.setAttribute("aria-selected",on); b.tabIndex=on?0:-1; b.setAttribute("aria-controls","grid"); if(on) $("#ctabs").style.setProperty("--tcur",getComputedStyle(b).getPropertyValue("--tc")); });
  document.querySelectorAll("#modeSeg button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.m===(ADV?"1":"0"))));
  $("#themeBtn").setAttribute("aria-checked",THEME==="dark"); gbSyncThemeAria();
  document.querySelectorAll("[data-mf]").forEach(b=>b.setAttribute("aria-pressed",String(!!MF[b.dataset.mf])));
  document.querySelectorAll("#viewSeg button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.v===VIEW)));
  document.body.classList.toggle("vlist",VIEW==="list"&&!S.alb&&!S.arc); $("#grid").style.setProperty("--tile",TILE+"px"); if($("#arcGrid")) $("#arcGrid").style.setProperty("--tile",TILE+"px"); if($("#sizeR")) $("#sizeR").value=TILE;
  [["#fSub",S.sub],["#fRule",S.rule],["#fType",S.type],["#fMark",S.mark],["#mfAtkT",MF.atkT],["#mfWeak",MF.weak]].forEach(([sel,set])=>document.querySelectorAll(sel+" .chip").forEach(b=>b.setAttribute("aria-pressed",set.has(b.dataset.v))));
  document.querySelectorAll("#fFan [data-fan]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.fan===(S.fan||""))));
  $("#fPrints").setAttribute("aria-pressed",S.prints);$("#fInDeck").setAttribute("aria-pressed",S.inDeck);
  document.querySelectorAll("#langSeg button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.l===S.lang)); { const ls=document.getElementById("langSel"); if(ls) ls.value=S.lang; const kl=document.getElementById("kntLang"); if(kl) kl.value=S.lang; document.querySelectorAll("[data-gymlang]").forEach(x=>{ x.textContent=S.lang==="en"?"EN":"PL"; x.setAttribute("aria-pressed",String(S.lang==="en")); }); }
  $("#sortSel").value=S.sort;
}
function matches(c){
  if(c.obca) return false; /* karta rywala z pokoju multi: tylko na czas gry */
  if(S.fan&&(S.fan==="tak")!==!!c.fan) return false;
  if(S.cat&&c.c!==S.cat) return false;
  if(S.type.size&&!(c.t||[]).some(t=>S.type.has(t))) return false;
  if(ADV){
    if(S.sub.size&&!S.sub.has(c.sub)) return false;
    for(const r of S.rule){ if(r==="norule"){ if(c.ex||c.mega||c.tera) return false;} else if(!c[r]) return false; }
    if(S.hpMin!==""&&!(c.hp>=+S.hpMin)) return false;
    if(S.hpMax!==""&&!(c.hp<=+S.hpMax)) return false;
    if(S.inDeck&&!deckQtyByKey(c.k)) return false;
    if(!moreMatch(c)) return false;
  }
  if(S.q){ if(!c._s) c._s=normQ(searchText(c)); if(!normQ(S.q).trim().split(/\s+/).every(w=>c._s.includes(w))) return false; }
  return true;
}
function searchText(c){const parts=[c.n,PL["@"+c.n],c.e,PL[c.e]];(c.ab||[]).forEach(a=>parts.push(a.n,PL["@"+a.n],a.e,PL[a.e]));(c.at||[]).forEach(a=>parts.push(a.n,PL["@"+a.n],a.e,PL[a.e]));return parts.filter(Boolean).join(" ").toLowerCase();}
/* default look of a card: the regular print (not a full art / illustration rare), from an expansion before a promo */
const FULLART=/illustration|ultra|hyper|special|attack rare|black white|pikachu rare|rgb|futuristic|shiny|secret|gold/i;
const printRank=p=>(p.im?0:100)+(FULLART.test(p.r||"")?10:0)+(/Promo/i.test((SETS[p.s]||{}).n||"")?5:0);
function pickPrint(ids){ let best=ids[0], br=Infinity; for(const id of ids){ const r=printRank(PRINTS[id]); if(r<br){ br=r; best=id; } } return best; }
function printOk(p){ if(!ADV) return true; if(S.mark.size&&!S.mark.has(p.m)) return false; if(S.set&&p.s!==S.set) return false; if(MF.rar&&p.r!==MF.rar) return false; return true; }

let LIST=[];
function compute(){
  const out=[];
  if(S.alb){ const as=albSet(); if(S.albF!=="x") for(const c of CARDS){ if(!matches(c)) continue; for(const id of c.p) if(as.has(id)&&PRINTS[id]&&printOk(PRINTS[id])) out.push({c,p:PRINTS[id]}); } } else
  for(const c of CARDS){ if(!matches(c)) continue; const ps=c.p.filter(id=>printOk(PRINTS[id])); if(!ps.length) continue;
    if(S.prints&&ADV) ps.forEach(id=>out.push({c,p:PRINTS[id]})); else out.push({c,p:PRINTS[pickPrint(ps)]}); }
  const sort=ADV?S.sort:"set";
  const so=a=>SETS[a.p.s].o*10000+a.p.no;
  if(sort==="set") out.sort((a,b)=>so(a)-so(b));
  if(sort==="new") out.sort((a,b)=>so(b)-so(a));
  if(sort==="name") out.sort((a,b)=>a.c.n.localeCompare(b.c.n)||so(a)-so(b));
  if(sort==="hp") out.sort((a,b)=>(b.c.hp||0)-(a.c.hp||0)||a.c.n.localeCompare(b.c.n));
  if(S.alb&&S.albF!=="n") out.push(...arcAlbList());
  if(S.alb&&S.albH){ const hv=albHave(), w=S.albH==="h"; LIST=out.filter(x=>hv.has(x.p.id)===w); return; }
  LIST=out;
}
function activeFilters(){ return (S.q?1:0)+(S.cat?1:0)+(S.fan?1:0)+S.type.size+(ADV?S.sub.size+S.rule.size+S.mark.size+(S.set?1:0)+(S.hpMin?1:0)+(S.hpMax?1:0)+(S.prints?1:0)+(S.inDeck?1:0)+moreCount():0); }
function paintReset(){ const n=activeFilters(), b=$("#resetTop"); if(!b) return; b.disabled=!n; b.innerHTML=(typeof uiIcon==="function"?uiIcon("close")+" ":"")+(n?`Wyczyść filtry (${n})`:"Wyczyść filtry"); b.title=n?"Pokaż znowu wszystkie karty":"Żaden filtr nie jest włączony"; }
function refresh(){ syncChips(); paintReset(); compute(); S.shown=0; $("#grid").innerHTML=""; renderMore();
  const nU=new Set(LIST.map(x=>x.c.k)).size;
  $("#rInfo").textContent=S.prints&&ADV?`${LIST.length} druków (${nU} kart)`:`${LIST.length} kart`;
  const fd=$("#fDone"); if(fd) fd.textContent=`Pokaż karty (${LIST.length})`;
  $("#empty").hidden=LIST.length>0; albPaint(); }
const inLbl=q=>ADV?q+"×":"w talii "+q;
const tqHtml=(c,p,q,full,sm)=>`<div class="tq${sm?" sm":""}"><button type="button" data-tsub="${c.k}" aria-label="Zabierz 1× ${esc(c.n)} z talii"${q?"":" disabled"}>−</button><b class="${q?"":"zero"}" title="w talii" aria-label="w talii ${q}">${q}</b><button type="button" class="tqadd" data-add="${p.id}" aria-label="Dodaj ${esc(c.n)} do talii"${full?' disabled title="Masz już 4 karty o tej nazwie"':""}>+</button></div>`;
function rowHtml({c,p},q,st,full){
  const kind=c.c==="P"?(c.stage||"Pokémon"):c.c==="T"?(c.sub||"Trener"):(c.sub==="Basic"?"Energia podst.":"Energia spec.");
  return `<div class="tile trow" data-k="${c.k}" data-p="${p.id}"><button class="pic${st?"":" noimg"}" type="button" data-open="${p.id}" style="${st}" aria-label="${esc(c.n)}">${st?"":"?"}</button>
/* @if pages */
  <div class="tname">${esc(c.n)}${pgWarn(c)}${c.ace?' <span class="acet">ACE</span>':""}<small>${esc(plName(c)||"")}<span class="tset2">${SETS[p.s].c} ${esc(p.n)}</span></small></div><span class="tk">${esc(kind)}</span><span class="thp">${c.hp?c.hp+" HP":""}</span><span class="tty">${(c.t||[]).map(eIcon).join("")}</span><span class="tdm">${c._dmg?"atak "+c._dmg:""}</span><span class="tset">${SETS[p.s].c} ${esc(p.n)}</span>
/* @else */
  <div class="tname">${esc(c.n)}${c.ace?' <span class="acet">ACE</span>':""}<small>${esc(plName(c)||"")}<span class="tset2">${SETS[p.s].c} ${esc(p.n)}</span></small></div><span class="tk">${esc(kind)}</span><span class="thp">${c.hp?c.hp+" HP":""}</span><span class="tty">${(c.t||[]).map(eIcon).join("")}</span><span class="tdm">${c._dmg?"atak "+c._dmg:""}</span><span class="tset">${SETS[p.s].c} ${esc(p.n)}</span>
/* @endif */
  ${tqHtml(c,p,q,full,true)}</div>`;
}
function tileHtml({c,p,x}){
  if(x) return arcTile(x);
  const q=deckQtyByKey(c.k), st=bg(p,"t"), full=!c.basicE&&DECK&&nameQty(c.n)>=4;
  if(ADV&&VIEW==="list"&&!S.alb&&!S.arc) return rowHtml({c,p},q,st,full);
  const sub=[c.c==="P"?(c.hp?c.hp+" HP":""):(c.c==="T"?c.sub:(c.sub==="Basic"?"Podstawowa":"Specjalna")), `${SETS[p.s].c} ${p.n}`].filter(Boolean).join(" · ");
  return `<div class="tile${albOwnCls(p.id)}" data-k="${c.k}" data-p="${p.id}"><button class="pic${st?"":" noimg"}" type="button" data-open="${p.id}" style="${st}" aria-label="${esc(c.n)}">${st?"":esc(c.n)}</button>${albHeart(c,p)}
/* @if pages */
  <div class="tmeta"><div class="tname">${esc(c.n)}${pgWarn(c)}<small>${esc(plName(c)||sub)}${halfTag(c,p)}</small></div></div>${tqHtml(c,p,q,full,false)}</div>`;
/* @else */
  <div class="tmeta"><div class="tname">${esc(c.n)}<small>${esc(plName(c)||sub)}${halfTag(c,p)}</small></div></div>${tqHtml(c,p,q,full,false)}</div>`;
/* @endif */
}
function renderMore(){
  const g=$("#grid"); const next=LIST.slice(S.shown,S.shown+PAGE); S.shown+=next.length;
  g.insertAdjacentHTML("beforeend",next.map(tileHtml).join(""));
  $("#more").hidden=S.shown>=LIST.length;
}
function rerenderGrid(){ const n=S.shown; $("#grid").innerHTML=""; S.shown=0; const keep=PAGE;
  const g=$("#grid"); g.innerHTML=LIST.slice(0,Math.max(n,keep)).map(tileHtml).join(""); S.shown=Math.min(LIST.length,Math.max(n,keep)); $("#more").hidden=S.shown>=LIST.length; }
const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)&&S.shown<LIST.length) renderMore();},{rootMargin:"600px"});

/* ---------- card modal ---------- */
let MODAL=null,lastFocus=null;
const RULE_TXT=[
  ["tera","Tera: As long as this Pokémon is on your Bench, prevent all damage done to this Pokémon by attacks (both yours and your opponent's).","Tera: dopóki ten Pokémon jest na Ławce, ataki (Twoje i rywala) nie zadają mu obrażeń."],
  ["mega","Mega Evolution ex rule: When your Mega Evolution Pokémon ex is Knocked Out, your opponent takes 3 Prize cards.","Zasada Mega ex: gdy Twój Pokémon Mega ex zostanie znokautowany, rywal bierze 3 karty nagrody."],
  ["ex","Pokémon ex rule: When your Pokémon ex is Knocked Out, your opponent takes 2 Prize cards.","Zasada Pokémon ex: gdy Twój Pokémon ex zostanie znokautowany, rywal bierze 2 karty nagrody."],
  ["ace","ACE SPEC: You can't have more than 1 ACE SPEC card in your deck.","ACE SPEC: w talii możesz mieć tylko 1 kartę ACE SPEC."]];
function navList(){ return S.arc?arcItems().map(it=>it.x?"x:"+it.x:it.p.id):LIST.map(x=>x.p.id); }
function navPaint(){ const L=navList(), i=L.indexOf(ARCMOD||MODAL); document.querySelectorAll("#cardModal [data-mnav]").forEach(b=>{ b.hidden=i<0||L.length<2; b.disabled=b.dataset.mnav==="-1"?i<=0:i>=L.length-1; }); }
function navStep(d,btn){ const L=navList(), i=L.indexOf(ARCMOD||MODAL), j=i+d; if(i<0||j<0||j>=L.length) return;
  if(S.arc&&j>=ARC.shown){ ARC.shown=j+1; arcPaint(); } else if(!S.arc&&j>=S.shown){ renderMore(); }
  openCard(L[j]); const t=btn&&document.querySelector(`#cardModal [data-mnav="${d}"]`); if(t){ (t.disabled?document.querySelector(`#cardModal [data-mnav="${-d}"]`):t).focus(); } }
function openCard(pid,keep){
  if(String(pid).startsWith("x:")) return arcOpen(pid,keep); ARCMOD=null;
  hideTip(); const sy=keep?$("#cardModal").scrollTop:0; const p=PRINTS[pid], c=p&&BYKEY[p.k]; if(!p||!c) return; MODAL=pid; if($("#cardModal").hidden) lastFocus=document.activeElement;
  const st=bg(p,"l"); const q=deckQtyByKey(c.k);
  let h=`<button class="mclose" type="button" data-close>Zamknij ✕</button>
  <div class="big${st?"":" noimg"}" style="${st}">${st?"":esc(c.n)+"<br>brak skanu"}</div>
  <div class="mside">${S.lang==="learn"?`<p class="lhint">Najedź na słowo (na telefonie: stuknij), by zobaczyć jego polskie znaczenie.</p>`:""}<h2 id="mName">${hdName(c.n)}</h2>${plName(c)?`<div class="pl">${esc(plName(c))}</div>`:""}
  <div class="facts">`;
  if(c.c==="P"){ h+=`<span>${esc(c.stage||"")}${c.ev?` · ewoluuje z <b>${esc(c.ev)}</b>`:""}</span>${c.hp?`<span><b>${c.hp}</b> HP</span>`:""}<span>${(c.t||[]).map(eIcon).join("")}</span>`;
    if(c.w) h+=`<span>Słabość ${c.w.map(w=>eIcon(w.type)+esc(w.value||"")).join(" ")}</span>`;
    if(c.r) h+=`<span>Odporność ${c.r.map(w=>eIcon(w.type)+esc(w.value||"")).join(" ")}</span>`;
    if(c.rc!=null) h+=`<span>Wycofanie ${c.rc?Array(c.rc).fill(eIcon("Colorless")).join(""):"0"}</span>`;
  } else { const en=S.lang==="en"||S.lang==="learn"; h+=`<span><b>${c.c==="T"?(en?"Trainer":"Trener")+" – "+esc(c.sub):(c.sub==="Basic"?(en?"Basic Energy":"Energia podstawowa"):(en?"Special Energy":"Energia specjalna"))}</b></span>`; }
  if(c.ace) h+=`<span class="tag" style="background:#b3261e;color:#fff;border-radius:3px;padding:1px 6px;font-weight:700;font-size:11px">ACE SPEC</span>`;
  h+=`</div>`;
  (c.ab||[]).forEach(a=>{h+=`<div class="blk"><div class="hd"><span class="tag">${esc(a.ty||"Ability")}</span>${hdName(a.n)}${subName(a.n)}</div>${txt(a.e)}</div>`});
  (c.at||[]).forEach(a=>{h+=`<div class="blk"><div class="hd">${(a.cost||[]).map(eIcon).join("")} ${hdName(a.n)}${subName(a.n)}<span class="dmg">${esc(a.d||"")}</span></div>${txt(a.e)}</div>`});
  if(c.e) h+=`<div class="blk">${txt(c.e)}</div>`;
  if(c.rule) h+=`<div class="blk">${txt(c.rule)}</div>`;
  for(const [on,en,pl] of RULE_TXT) if(c[on]&&!(on==="ex"&&c.mega)){ if(!PL[en]) PL[en]=pl; h+=`<div class="blk rulebox">${txt(en)}</div>`; }
  h+=`<div class="blk"><div class="pinfo">${p.m?`<span class="reg ${p.m}">${p.m}</span>`:c.basicE?`<span class="okc" style="font-size:12px">zawsze legalna</span> · `:""}${esc(SETS[p.s].n)} · <span class="code">${SETS[p.s].c} ${esc(p.n)}</span> · ${esc(p.r||"")}</div>`;
  if(c.p.length>1) h+=`<div class="prints">${c.p.map(id=>`<button type="button" data-open="${id}" aria-current="${id===pid}"${albSet().has(id)?' class="inalb"':""} style="${bg(PRINTS[id],"t")}" aria-label="${esc(SETS[PRINTS[id].s].n)} ${esc(PRINTS[id].n)}${albSet().has(id)?" – w albumie":""}"></button>`).join("")}</div>`;
  h+=albBlk(pid);
  h+=`</div>`;
  h+=`<div class="blk addblk">${DECK?`<div class="hd">W talii „${esc(DECK.name)}”: <b>${q}</b></div>`:""}<div style="display:flex;gap:6px;flex-wrap:wrap">${DECK&&!c.basicE&&nameQty(c.n)>=4?`<button class="btn" type="button" disabled>Limit 4 osiągnięty</button>`:`<button class="btn primary" type="button" data-add="${pid}">${DECK?"＋ Dodaj do talii":"＋ Utwórz talię z tą kartą"}</button>`}${q?`<button class="btn" type="button" data-rmk="${c.k}">− Usuń 1</button>`:""}${ADV?`<button class="btn" type="button" data-addmaybe="${pid}" title="Odłóż kartę na listę „do rozważenia” – nie liczy się do 60">Do rozważenia${DECK&&DECK.maybe&&DECK.maybe[pid]?` (${DECK.maybe[pid]})`:""}</button>`:""}</div></div>`;
  h+=`</div>`;
  $("#mBox").innerHTML=h; $("#cardModal").hidden=false; document.body.classList.add("modal-open"); if(keep){ $("#cardModal").scrollTop=sy; } else $("#mBox [data-close]").focus(); navPaint();
}
function closeModal(id){ hideTip(); $(id).hidden=true; document.body.classList.toggle("modal-open",[...document.querySelectorAll(".modal")].some(m=>!m.hidden)); if(id==="#wizModal") WIZ.open=false; if(id==="#cardModal"){ MODAL=null; ARCMOD=null; } const om=[...document.querySelectorAll(".modal")].find(m=>!m.hidden);
  if(lastFocus&&lastFocus.isConnected&&(!om||om.contains(lastFocus))) lastFocus.focus(); else if(om){ const f=om.querySelector("[data-close],.mclose,button"); f&&f.focus(); } }

