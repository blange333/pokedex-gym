/* flow-cf11-sandbox-start */
function cfSandboxMatchEnergy(c,n){
  const list=typeof CARDS!=="undefined"?CARDS:[];
  const basicByT=t=>list.find(x=>x&&x.c==="E"&&x.basicE&&x._etype===t);
  const anyBasic=()=>basicByT("Water")||basicByT("Fire")||basicByT("Lightning")||basicByT("Grass")||basicByT("Psychic")||basicByT("Fighting")||basicByT("Darkness")||basicByT("Metal")||list.find(x=>x&&x.c==="E"&&x.basicE);
  const want=[];
  for(const a of (c&&c._atks)||[]){
    for(const [t,k] of Object.entries(a.need||{})){
      if(t==="Colorless") continue;
      for(let i=0;i<(k||0);i++) want.push(t);
    }
  }
  for(const t of (c&&c.t)||[]){
    if(t&&t!=="Colorless"&&t!=="Dragon") want.push(t);
  }
  const out=[];
  for(let i=0;i<n;i++){
    const t=want[i]||want[0]||null;
    const e=(t&&basicByT(t))||anyBasic();
    if(e) out.push(Object.assign({},e));
  }
  return out;
}
function cfSandboxClone(c){ return c&&typeof c==="object"?Object.assign({},c):c; }
function cfSandboxBasicPicks(excludeKey,n,preferPrefix){
  const list=typeof CARDS!=="undefined"?CARDS:[];
  const byPref=preferPrefix?list.filter(x=>x&&x.c==="P"&&x.stage==="Basic"&&x.k!==excludeKey&&x.n&&x.n.startsWith(preferPrefix)):[];
  const pool=list.filter(x=>x&&x.c==="P"&&x.stage==="Basic"&&x.k!==excludeKey&&!x.mega&&(x.hp||0)>=70&&(x.hp||0)<=140);
  const fallback=list.filter(x=>x&&x.c==="P"&&x.stage==="Basic"&&x.k!==excludeKey);
  const src=byPref.length?byPref.concat(pool):pool.length>=n?pool:fallback;
  const out=[], seen=new Set();
  for(const x of src){ if(seen.has(x.n)) continue; seen.add(x.n); out.push(x); if(out.length>=n) break; }
  while(out.length<n&&src.length) out.push(src[out.length%src.length]);
  return out;
}
function cfSandboxTank(){
  const list=typeof CARDS!=="undefined"?CARDS:[];
  return list.find(x=>x&&x.c==="P"&&x.stage==="Basic"&&x.ex&&(x.hp||0)>=250)
    ||list.find(x=>x&&x.c==="P"&&x.ex&&(x.hp||0)>=250)
    ||list.find(x=>x&&x.c==="P"&&(x.hp||0)>=250)
    ||list.find(x=>x&&x.c==="P"&&x.stage==="Basic"&&(x.hp||0)>=200)
    ||list.find(x=>x&&x.c==="P"&&x.stage==="Basic");
}
function cfSandboxFiller(excludeKey,count,includeEnergy){
  const list=typeof CARDS!=="undefined"?CARDS:[];
  const e0=list.find(x=>x&&x.c==="E"&&x.basicE&&x._etype==="Water")||list.find(x=>x&&x.c==="E"&&x.basicE);
  const basics=cfSandboxBasicPicks(excludeKey,6);
  const out=[];
  if(includeEnergy&&e0) out.push(cfSandboxClone(e0));
  let i=0;
  while(out.length<count){
    const pick=(i%2===0&&basics.length)?basics[i%basics.length]:(e0||basics[i%Math.max(1,basics.length)]);
    if(!pick) break;
    out.push(cfSandboxClone(pick));
    i++;
  }
  return out;
}
function cfSandboxMon(p,c,eCards){
  const att=(eCards||[]).map(cfSandboxClone);
  const e=att.flatMap(x=>Array.isArray(x._prov)&&x._prov.length?x._prov:[x._etype||"Colorless"]);
  return {c:cfSandboxClone(c),att,e,dmg:0,in:0,ev:-1,tool:null,rest:-1,owner:p,st:{sp:null,poison:false,burn:false,parT:-1}};
}
window.cfSandboxStart=function(cardKey){
  const list=typeof CARDS!=="undefined"?CARDS:[];
  const c=list.find(x=>x&&x.k===cardKey);
  if(!c){ if(typeof toast==="function") toast("Nie znaleziono karty."); return null; }
  if(c.c==="E"&&c.basicE){ if(typeof toast==="function") toast("Podstawowa Energia nie ma osobnego efektu do testowania."); return null; }
  const isPoke=c.c==="P";
  const ownerMatch=!isPoke&&String(c.n||"").match(/^([A-Z][\w\s.]+?'s )/);
  const myBasics=cfSandboxBasicPicks(c.k,4,ownerMatch?ownerMatch[1]:null);
  const oppTank=cfSandboxTank()||myBasics[0];
  const oppBasics=cfSandboxBasicPicks(oppTank&&oppTank.k,4);
  const e0=list.find(x=>x&&x.c==="E"&&x.basicE&&x._etype==="Water")||list.find(x=>x&&x.c==="E"&&x.basicE);
  const emptyX=()=>({line:[],lineIdx:{},L:0,need:[],cost:0});
  const seedList=(basics,e)=>{ const arr=[]; for(let i=0;i<16;i++) arr.push(cfSandboxClone(basics[i%basics.length])); for(let i=0;i<14;i++) if(e) arr.push(cfSandboxClone(e)); return arr; };
  const A={name:"Sandbox: "+c.n,list:seedList(myBasics,e0),star:isPoke?c:myBasics[0],X:emptyX(),n:30,W:Object.assign({},typeof BOTW_DEF!=="undefined"?BOTW_DEF:{})};
  const B={name:"Sandbox rywal",list:seedList(oppBasics,e0),star:oppTank,X:emptyX(),n:30,W:Object.assign({},typeof BOTW_DEF!=="undefined"?BOTW_DEF:{})};
  const log=typeof gpLogNew==="function"?gpLogNew():[];
  const seed=424242;
  const G=makeGame(A,B,seed,log,{human:0,first:1});
  G.sandbox=true;
  G.sandboxCard=c;
  G.setupSide(G.P[1]);
  G.setupSide(G.P[0]);
  G.finishSetup();
  G.startTurn();
  G.endTurn();
  G.startTurn();
  // Ustaw czysty, legalny stan sandboxowy (tura 2, ewolucje i ataki odblokowane)
  const p0=G.P[0], p1=G.P[1];
  p0.turns=2; p1.turns=2;
  p0.att=-1; p0.sup=-1; p0.ret=-1; p0.stad=-1;
  p1.att=-1; p1.sup=-1; p1.ret=-1; p1.stad=-1;
  p0.discard=[]; p1.discard=[];
  p0.act=isPoke?cfSandboxMon(p0,c,cfSandboxMatchEnergy(c,4)):cfSandboxMon(p0,myBasics[0],cfSandboxMatchEnergy(myBasics[0],2));
  p0.bench=[cfSandboxMon(p0,myBasics[1]||myBasics[0],[]),cfSandboxMon(p0,myBasics[2]||myBasics[0],[])];
  p0.hand=isPoke?cfSandboxFiller(c.k,5,true):[cfSandboxClone(c),...cfSandboxFiller(c.k,4,true)];
  p0.deck=cfSandboxFiller(c.k,20,true);
  p0.prizes=cfSandboxFiller(c.k,6,false);
  p0.actAtStart=p0.act;
  p1.act=cfSandboxMon(p1,oppTank,cfSandboxMatchEnergy(oppTank,2));
  p1.bench=[cfSandboxMon(p1,oppBasics[0]||myBasics[0],[]),cfSandboxMon(p1,oppBasics[1]||myBasics[0],[])];
  p1.hand=cfSandboxFiller(oppTank&&oppTank.k,5,true);
  p1.deck=cfSandboxFiller(oppTank&&oppTank.k,20,true);
  p1.prizes=cfSandboxFiller(oppTank&&oppTank.k,6,false);
  p1.actAtStart=p1.act;
  G.setActor(0);
  if(typeof GP!=="undefined"){
    GP.G=G; GP.log=log; GP.who="bot"; GP.setup=false; GP.su=null; GP.busy=false;
    GP.pend=null; GP.endAfterPend=false; GP.endConfirm=false; clearTimeout(GP.endConfirmT);
    GP.hint=null; GP.replay=null; GP.replayData=null; GP.frame=null; GP.cap=null; GP.logN=null;
    GP.ovHide=false; GP.banT=-1; GP.msg=""; GP.saved=true; GP.rec=null; GP.camp=null; GP.sandbox=true;
    if(typeof gbClear==="function") gbClear();
    log.push(`<b>🧪 Tryb testowy (sandbox):</b> ${esc(c.n)} — gotowy stół w 2. turze (nie zapisuje partii ani zgłoszeń).`);
  }
  if(typeof GYM!=="undefined") GYM.tab="play";
  if(typeof location!=="undefined"&&location.hash!=="#gym/play"){
    try{ location.hash="#gym/play"; }catch(e){}
  }
  if(typeof renderGym==="function") renderGym();
  return G;
};
function flowSandboxPaint(){
  const c=CARDS.find(x=>x.k===FLOW.sel);
  const card=document.querySelector("#flowDetail .fl-card");
  if(!c||!card) return;
  const old=document.getElementById("flowSandboxBtn");
  if(old) old.remove();
  if(c.c==="E"&&c.basicE) return;
  const b=document.createElement("button");
  b.type="button";
  b.id="flowSandboxBtn";
  b.className="btn";
  b.dataset.flsb=c.k;
  b.style.cssText="align-self:flex-start;margin:4px 0";
  b.textContent="🧪 Wypróbuj kartę";
  b.title="Otwórz mini-stół testowy Gym z tą kartą (bez budowania talii)";
  const exec=document.getElementById("flowExec");
  const meta=card.querySelector(".fl-meta");
  if(exec&&exec.parentNode) exec.parentNode.insertBefore(b,exec.nextSibling);
  else if(meta&&meta.parentNode) meta.parentNode.insertBefore(b,meta.nextSibling);
  else (card.querySelector(".fl-hi")||card).appendChild(b);
}
{ const _fdSb=flowDetail; flowDetail=function(){ _fdSb(); try{ flowSandboxPaint(); }catch(e){ console.error(e); } }; }
document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest("[data-flsb]");
  if(!b||!document.body.classList.contains("flow-mode")) return;
  window.cfSandboxStart(b.dataset.flsb);
});
/* flow-cf11-sandbox-end */
