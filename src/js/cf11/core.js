/* flow-cf11-core-start */
/* CardFlow 1.1g – P1 + P1.1 (poprawki recenzji): bramka `if` + `gate` (rdzeń, bez DOM i bez stanu gry – działa w node i w index.html).
   - rejestry: GATE_SUBJ (rozwiązywanie podmiotu), GATE_PRED (predykaty: check + ev), GATE_VAR (zmienne cmp), parser wyrażeń (fxVal: liczba, zmienna, a±b, a*b; BEZ eval);
   - gateCheck(g) = "" gdy bramka wykonywalna, inaczej powód odrzucenia (kompilator => fallback na stary parser);
   - checkEffect(eff) / checkTree(tree) = kontrole kompilatora dla węzłów `if gate` (słownik, kolejność monet);
   - makeGate(env) = fxGate/fxVal/fxSubj dla silnika (env: stad(), hp(f), rc(f), symt{litera->nazwa typu}) – silnik (makeGame) składa env z własnych zmiennych;
   - wartość spoza słownika => odrzucenie z powodem (adapter P0 oznacza taki wpis jako uncertain). Brak zmian dla starych flow: nic nie zmienia się bez węzła `if gate`. */
(function(root){
"use strict";
const has=(o,k)=>o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k);
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const TYPES={G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless"};
const TYPE_NAMES=new Set(Object.values(TYPES));
const typeName=t=>has(TYPES,t)?TYPES[t]:(TYPE_NAMES.has(t)?t:null);
const OWNER_TAG=/^[A-Z0-9][A-Za-z0-9.&\- ]*'s$/;
/* P3 (W7/Q3): kanoniczne tagi – ex (także Mega ex i Tera ex), Mega, Tera, „<Właściciel>'s” (także Trenerzy). Przedrostki, które NIE są właścicielem (fałszywe trafienia): */
const TAG_NOT_OWNER=new Set(["Boss's","Hero's","Explorer's","Ogre's"]);
const TAG_CANON={"pokemon ex":"ex","pokémon ex":"ex","ex":"ex","mega ex":"Mega","mega evolution pokemon ex":"Mega","mega evolution pokémon ex":"Mega","mega evolution":"Mega","mega":"Mega","tera":"Tera","tera pokemon":"Tera","tera pokémon":"Tera","tera ex":"Tera","tera pokemon ex":"Tera"};
function canonTag(t){ if(typeof t!=="string") return null; const k=t.trim().replace(/[’`]/g,"'"); const lo=k.toLowerCase(); if(has(TAG_CANON,lo)) return TAG_CANON[lo]; return OWNER_TAG.test(k)?k:null; }
/* czy karta (Pokémon albo Trener/Energia) ma tag; właściciel: nazwa zaczyna się od „<Właściciel>'s ”, z wyjątkiem TAG_NOT_OWNER */
function cardTag(c,tag){ if(!c||typeof c!=="object") return false; const t=canonTag(tag); if(!t) return false; const n=String(c.n||"");
  if(t==="ex") return !!c.ex||(c.c==="P"&&/(^| )ex$/.test(n)); if(t==="Mega") return !!c.mega||(c.c==="P"&&/^Mega /.test(n)); if(t==="Tera") return !!c.tera;
  if(TAG_NOT_OWNER.has(t)) return false; return n.startsWith(t+" "); }
/* P3 (W3/Q2): „Any” i „A|B” spełniają każdy typ z listy; Colorless (C) jako typ to tylko Energia Colorless (albo Any) – NIE „jakakolwiek” */
const unitHas=(u,T)=>typeof u==="string"&&(u===T||u==="Any"||u.split("|").includes(T));
/* Energie (karty) dołączone do Pokémona; gdy stan nie ma `att` (sztuczne testy) – jednostki z `e` jako zastępnik */
const energyCards=S=>Array.isArray(S.att)&&S.att.length?S.att.filter(x=>x&&x.c==="E"):null;
const energyCount=S=>{ const L=energyCards(S); return L?L.length:(S.e||[]).length; };
const cardHasType=(c,T)=>c._etype===T||(Array.isArray(c._prov)&&c._prov.some(u=>unitHas(u,T)));
const STATUS={asleep:"asleep",burned:"burn",confused:"confused",paralyzed:"paralyzed",poisoned:"poison"};
const CMP={"<":(a,b)=>a<b,"<=":(a,b)=>a<=b,"==":(a,b)=>a===b,"!=":(a,b)=>a!==b,">=":(a,b)=>a>=b,">":(a,b)=>a>b};
const cardOf=S=>S&&typeof S.c==="object"?S.c:S;         /* instancja Pokémona ma .c = karta (obiekt); karta ma .c = "P"/"T"/"E" */
const handN=p=>p.hand.filter(Boolean).length;
const monsOf=p=>[p.act,...(p.bench||[])].filter(Boolean);

/* ---- podmioty: kind = mon (instancja Pokémona) | card (wybrana karta) | player | stadium | any ---- */
const GATE_SUBJ={
  this_pokemon:{kind:"mon",get:x=>x.f,atk:1}, attacker:{kind:"mon",get:x=>x.f,atk:1},   /* atk: tylko w ataku (Trener ma f:null); source/attached_to – do P5 (wymagają ctx.src/ctx.host) */
  own_active:{kind:"mon",get:x=>x.p.act}, opp_active:{kind:"mon",get:x=>x.o.act}, defender:{kind:"mon",get:x=>x.def,atk:1},   /* defender = ctx.def zapisany w fxAtk (instancja z chwili ataku), bez zastępczego o.act */
  chosen:{kind:"card",get:x=>(x.sel&&x.sel[0])||null},
  own_player:{kind:"player",get:x=>x.p}, opp_player:{kind:"player",get:x=>x.o}, own_hand:{kind:"player",get:x=>x.p},
  stadium:{kind:"stadium",get:(x,env)=>env.stad()}, any:{kind:"any",get:()=>true}
};
/* ---- zmienne cmp: kinds = podmioty, dla których zmienna ma sens (heads/tails: każdy) ---- */
const ALLK=["mon","card","player","stadium","any"];
const GATE_VAR={
  heads:{kinds:ALLK,coin:1,ev:x=>x.h},
  tails:{kinds:ALLK,coin:1,ev:x=>x.n-x.h},
  hand_size:{kinds:["player"],ev:(x,S)=>handN(S)},
  deck_size:{kinds:["player"],ev:(x,S)=>S.deck.length},
  prize_count:{kinds:["player"],ev:(x,S)=>S.prizes.length},
  bench_count:{kinds:["player"],ev:(x,S)=>S.bench.length},
  energy_count:{kinds:["mon"],ev:(x,S)=>energyCount(S)},   /* P3/Q2: karty Energii (Double Turbo = 1), nie jednostki */
  tool_count:{kinds:["player"],ev:(x,S)=>monsOf(S).filter(m=>m.tool).length},   /* P3: Narzędzia na wszystkich Pokémonach gracza */
  damage_counters:{kinds:["mon"],ev:(x,S)=>Math.floor((S.dmg||0)/10)},
  hp:{kinds:["mon"],ev:(x,S,env)=>Math.max(0,env.hp(S)-(S.dmg||0))},   /* Q1: pozostałe HP */
  max_hp:{kinds:["mon"],ev:(x,S,env)=>env.hp(S)},
  retreat_cost:{kinds:["mon"],ev:(x,S,env)=>env.rc(S)},
  extra_energy:{kinds:["mon"],ev:(x,S)=>{ const a=x&&x.a; if(!a) return 0; const c=Array.isArray(a.cost)?a.cost.length:(typeof a.cost==="number"?a.cost:(Array.isArray(a.c)?a.c.length:(typeof a.c==="number"?a.c:null))); return c==null?0:Math.max(0,energyCount(S)-c); }} /* cf11 top8b */
};

/* ---- wyrażenia: liczba | zmienna | a+b | a-b | a*b (priorytet * nad +/-), bez eval ---- */
const AST_CACHE=new Map();
function parseVal(v){
  if(typeof v==="number") return Number.isFinite(v)?{t:"num",v}:null;
  if(isObj(v)){ /* cf11 top8b: cmp.value: {subject, var} */
    const ks=Object.keys(v);
    if(ks.length===2&&has(v,"subject")&&has(v,"var")&&typeof v.subject==="string"&&typeof v.var==="string"&&/^[A-Za-z_]\w*$/.test(v.subject)&&/^[A-Za-z_]\w*$/.test(v.var)) return {t:"var",v:v.subject+"."+v.var};
    return null; }
  if(typeof v!=="string"||v.length>80) return null;
  if(AST_CACHE.has(v)) return AST_CACHE.get(v);
  const tk=[]; const re=/\s*(\d+(?:\.\d+)?|[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?|[-+*])/gy; let m, pos=0;
  while(pos<v.length&&(re.lastIndex=pos,m=re.exec(v))){ tk.push(m[1]); pos=re.lastIndex; }
  let ast=null;
  if(v.slice(pos).trim()===""&&tk.length){ let i=0;
    const atom=()=>{ const t=tk[i++]; if(t===undefined) return null; if(/^\d/.test(t)) return {t:"num",v:parseFloat(t)}; if(/^[A-Za-z_]/.test(t)) return {t:"var",v:t}; return null; };
    const term=()=>{ let a=atom(); while(a&&tk[i]==="*"){ i++; const b=atom(); if(!b) return null; a={t:"bin",o:"*",a,b}; } return a; };
    const expr=()=>{ let a=term(); while(a&&(tk[i]==="+"||tk[i]==="-")){ const o=tk[i++]; const b=term(); if(!b) return null; a={t:"bin",o,a,b}; } return a; };
    const r=expr(); if(r&&i===tk.length) ast=r; }
  AST_CACHE.set(v,ast); return ast; }
function astVars(a,acc){ if(a.t==="var") acc.push(a.v); else if(a.t==="bin"){ astVars(a.a,acc); astVars(a.b,acc); } return acc; }
/* Q7: zmienna może mieć przedrostek podmiotu: "opp.hand_size" (own=own_player, opp=opp_player, albo nazwa podmiotu z GATE_SUBJ) */
const VAL_ALIAS={own:"own_player",opp:"opp_player"};
function splitVar(n){ const i=n.indexOf("."); if(i<0) return {v:n,subj:null}; const pf=n.slice(0,i); return {v:n.slice(i+1),subj:has(VAL_ALIAS,pf)?VAL_ALIAS[pf]:pf}; }
function valCheck(v,kind,ekind){ const a=parseVal(v); if(!a) return "wyrażenie "+JSON.stringify(v);
  for(const n of astVars(a,[])){ const sv=splitVar(n); const V=has(GATE_VAR,sv.v)?GATE_VAR[sv.v]:null; if(!V) return "zmienna "+n;
    let k=kind; if(sv.subj){ const D=has(GATE_SUBJ,sv.subj)?GATE_SUBJ[sv.subj]:null; if(!D||D.kind==="any") return "podmiot zmiennej "+n; if(D.atk&&ekind==="trainer") return "podmiot "+sv.subj+" w Trenerze"; k=D.kind; }
    if(!V.kinds.includes(k)) return "zmienna "+n+" dla "+k;
    if(V.coin&&sv.subj) return "zmienna monetowa z podmiotem "+n; } return ""; }
function evalAst(a,get){ if(a.t==="num") return a.v; if(a.t==="var") return get(a.v);
  const x=evalAst(a.a,get), y=evalAst(a.b,get); return a.o==="+"?x+y:a.o==="-"?x-y:x*y; }
const fxVal=(v,get)=>{ const a=parseVal(v); return a?evalAst(a,get):NaN; };

/* ---- predykaty: kinds = dozwolone podmioty, check(g) = powód odrzucenia lub "", ev(ctx,S,g,env) = true/false ---- */
const KEYS0=["subject","predicate","notes"];
const onlyKeys=(g,ks)=>{ for(const k of Object.keys(g)) if(!KEYS0.includes(k)&&!ks.includes(k)) return "nieznane pole "+k; return ""; };
const tName=t=>typeName(t);
const GATE_PRED={
  cmp:{kinds:ALLK,check:g=>onlyKeys(g,["var","op","value"])||(!has(CMP,g.op)?"op "+g.op:""),ev:null},   /* ev w makeGate (potrzebuje wartości) */
  has_energy:{kinds:["mon"],check:g=>onlyKeys(g,["type"])||(tName(g.type)?"":"typ energii "+g.type),
    ev:(x,S,g)=>(S.e||[]).some(u=>unitHas(u,tName(g.type)))},   /* P3/W3: Any i A|B spełniają każdy typ; C = tylko Colorless/Any */
  is_type:{kinds:["mon","card"],check:g=>onlyKeys(g,["type"])||(tName(g.type)?"":"is_type "+g.type),ev:(x,S,g)=>((cardOf(S).t)||[]).includes(tName(g.type))},
  is_basic:{kinds:["mon","card"],check:g=>onlyKeys(g,[]),ev:(x,S)=>{ const c=cardOf(S); return c.c==="P"&&c.stage==="Basic"; }},
  is_evolution:{kinds:["mon","card"],check:g=>onlyKeys(g,["type"])||(has(g,"type")&&!["Stage 1","Stage 2"].includes(g.type)?"is_evolution "+g.type:""),
    ev:(x,S,g)=>{ const c=cardOf(S); return c.c==="P"&&c.stage!=="Basic"&&(!has(g,"type")||c.stage===g.type); }},
  has_rule_box:{kinds:["mon","card"],check:g=>onlyKeys(g,[]),ev:(x,S)=>{ const c=cardOf(S); return c.c==="P"&&!!(c.ex||c.mega); }},
  has_tag:{kinds:["mon","card"],check:g=>onlyKeys(g,["tag"])||(canonTag(g.tag)?"":"has_tag "+g.tag),
    ev:(x,S,g)=>cardTag(cardOf(S),g.tag)},
  tool_attached:{kinds:["mon"],check:g=>onlyKeys(g,[]),ev:(x,S)=>!!S.tool},
  has_special_condition:{kinds:["mon"],check:g=>onlyKeys(g,["condition"])||(has(g,"condition")&&!has(STATUS,g.condition)?"stan "+g.condition:""),
    ev:(x,S,g)=>{ const s=S.st; if(!s) return false; if(!has(g,"condition")) return !!(s.sp||s.poison||s.burn); const k=STATUS[g.condition]; return k==="poison"?!!s.poison:k==="burn"?!!s.burn:s.sp===k; }},
  in_zone:{kinds:["mon"],check:g=>onlyKeys(g,["zone"])||(["active","bench"].includes(g.zone)?"":"strefa "+g.zone),
    ev:(x,S,g)=>{ const own=x.p, opp=x.o; if(g.zone==="active") return own.act===S||opp.act===S; return (own.bench||[]).includes(S)||(opp.bench||[]).includes(S); }},
  healed_this_turn:{kinds:["mon"],check:g=>onlyKeys(g,[]), /* cf11 P1b */
    ev:(x,S,g,env)=>{ const t=env&&typeof env.T==="function"?env.T():(x&&x.T); if(t===undefined||t===null) return false; return !!S&&(S.healT===t||(S.d0T===t&&(S.dmg||0)<S.d0)); }},
  in_play:{kinds:["player","stadium"],check:(g,kind)=>{ const w=onlyKeys(g,["name","name_contains","kind"]); if(w) return w;
      const hasN=has(g,"name"), hasC=has(g,"name_contains"), hasK=has(g,"kind");
      if(hasN+hasC+hasK!==1) return "in_play: dokładnie jedno z name/name_contains/kind";
      if(hasN) return typeof g.name==="string"&&g.name?"":"in_play name";
      if(hasC) return typeof g.name_contains==="string"&&g.name_contains?"":"in_play name_contains";
      if(kind==="stadium") return g.kind==="Stadium"?"":"in_play kind "+g.kind;
      return "in_play kind bez nazwy"; },                                  /* Q5: kind bez nazwy (gracz) => odrzucenie */
    ev:(x,S,g,env)=>{ const m=c=>has(g,"name")?c.n===g.name:has(g,"name_contains")?String(c.n||"").includes(g.name_contains):true;
      if(S&&Array.isArray(S.bench)) return monsOf(S).some(f=>m(f.c));
      const st=S&&S.c?S:null; if(!st) return false; return m(st.c); }}
};

/* ---- kontrola bramki: "" = wykonywalna, inaczej powód ---- */
function gateCheck(g,depth,ekind){
  depth=depth||0; if(depth>8) return "za głęboka bramka";
  if(g==null) return "";
  if(!isObj(g)) return "bramka nie jest obiektem";
  if(g.predicate===undefined&&g.op!==undefined){
    if(!["AND","OR","NOT"].includes(g.op)) return "op "+g.op;
    if(!Array.isArray(g.args)||!g.args.length||(g.op==="NOT"&&g.args.length!==1)) return "arność "+g.op;
    for(const a of g.args){ if(a==null) return "pusty argument "+g.op; const w=gateCheck(a,depth+1,ekind); if(w) return w; } return ""; }
  const S=has(GATE_SUBJ,g.subject)?GATE_SUBJ[g.subject]:null; if(!S) return "subject "+g.subject;
  const P=has(GATE_PRED,g.predicate)?GATE_PRED[g.predicate]:null; if(!P) return "predicate "+g.predicate;
  if(S.atk&&ekind==="trainer") return "subject "+g.subject+" w Trenerze (f:null)";
  if(!P.kinds.includes(S.kind)) return "predicate "+g.predicate+" dla "+g.subject;
  const w=P.check(g,S.kind); if(w) return w;
  if(g.predicate==="cmp"){ const V=has(GATE_VAR,g.var)?GATE_VAR[g.var]:null; if(!V) return "cmp var "+g.var;
    if(!V.kinds.includes(S.kind)) return "cmp var "+g.var+" dla "+g.subject;
    const vw=valCheck(g.value,S.kind,ekind); if(vw) return "cmp "+vw; }
  return ""; }
const leavesOf=(g,acc)=>{ if(isObj(g)){ if(g.predicate===undefined&&Array.isArray(g.args)) g.args.forEach(a=>leavesOf(a,acc)); else acc.push(g); } return acc; };
/* zmienne monetowe użyte przez bramkę (do kontroli kolejności „rzut przed bramką”) */
function coinVars(g){ const out=new Set(); for(const l of leavesOf(g,[])){ if(l.predicate!=="cmp") continue; const vs=[l.var,...(parseVal(l.value)?astVars(parseVal(l.value),[]):[])]; for(const v of vs) if(has(GATE_VAR,v)&&GATE_VAR[v].coin) out.add(v); } return out; }

/* kontrola węzłów efektu przed kompilatorem 4C: każda bramka ze słownika (inaczej odrzucenie z powodem) */
function checkGateNode(n,ekind){ if(!n||n.cat!=="if"||n.op!=="gate") return ""; const q=n.params||{}; if(!has(q,"g")) return "if gate bez params.g"; return gateCheck(q.g,0,ekind); }
function checkEffect(eff,ekind){ ekind=ekind||(eff&&eff.kind); for(const n of (eff&&eff.nodes)||[]){ const w=checkGateNode(n,ekind); if(w) return w; } return ""; }
/* kontrola drzewa po kompilacji: heads/tails tylko po wcześniejszym `flip` (tails wymaga stałego n, nie until_tails) */
function checkTree(tree){ let lastFlip=null, chosenOk=false, why="";
  const walk=L=>{ for(const it of L||[]){ if(why) return; const n=it.n;
      if(n.op==="flip") lastFlip=n;
      if(n.op==="choose_cards") chosenOk=true; if(n.op==="move_card") chosenOk=false;
      if(n.cat==="if"&&n.op==="gate"){ if(!chosenOk&&leavesOf(n.params.g,[]).some(l=>l.subject==="chosen")){ why="bramka chosen bez wyboru kart"; return; } for(const v of coinVars(n.params.g)){ if(!lastFlip){ why="bramka "+v+" bez wcześniejszego rzutu"; return; }
          if(v==="tails"&&lastFlip.params.until){ why="bramka tails po rzucie do reszki"; return; } } }
      if(it.then) walk(it.then); if(it.else) walk(it.else); if(it.opts) it.opts.forEach(walk); } };
  walk(tree); return why; }

/* ---- ewaluator dla silnika: env = {stad(), hp(f), rc(f)}; ctx = kontekst execFlow {p,o,f,def,sel,h,n} ---- */
function makeGate(env){
  let miss=false;                                            /* Q8: brak podmiotu => fałsz CAŁEJ bramki (NOT nie robi prawdy z braku podmiotu) */
  function fxSubj(ctx,s){ const D=GATE_SUBJ[s]; return D?D.get(ctx,env):undefined; }
  function getter(ctx,S){ return v=>{ const sv=splitVar(v); let T=S; if(sv.subj){ T=fxSubj(ctx,sv.subj); if(T==null){ miss=true; return NaN; } } return GATE_VAR[sv.v].ev(ctx,T,env); }; }
  function cmpEv(ctx,S,g){ const get=getter(ctx,S);
    const a=get(g.var), b=fxVal(g.value,get); if(typeof a!=="number"||typeof b!=="number"||a!==a||b!==b) return false; return CMP[g.op](a,b); }
  function ev(ctx,g){
    if(g==null) return true;
    if(g.predicate===undefined){
      if(g.op==="AND") return g.args.map(x=>ev(ctx,x)).every(Boolean);      /* bez skrótu: brak podmiotu w dowolnym liściu musi być widoczny */
      if(g.op==="OR") return g.args.map(x=>ev(ctx,x)).some(Boolean);
      if(g.op==="NOT") return !ev(ctx,g.args[0]);
      return false; }
    const S=fxSubj(ctx,g.subject);
    const D=has(GATE_SUBJ,g.subject)?GATE_SUBJ[g.subject]:null;
    if(!D){ miss=true; return false; }
    if(D.kind!=="any"&&D.kind!=="stadium"&&S==null){ miss=true; return false; }
    const P=has(GATE_PRED,g.predicate)?GATE_PRED[g.predicate]:null; if(!P){ miss=true; return false; }
    return !!(g.predicate==="cmp"?cmpEv(ctx,S,g):P.ev(ctx,S,g,env)); }
  /* gid: bramka akapitu rozdzielona na fazy D i E liczona RAZ; wynik w ctx.gv[gid] i ctx.res[gid].ok (W1) */
  function fxGate(ctx,g,gid){
    const memo=gid!=null&&gid!==undefined;
    if(memo){ if(ctx.gv&&has(ctx.gv,gid)) return ctx.gv[gid]; }
    miss=false; const r=ev(ctx,g)===true&&!miss;
    if(memo){ (ctx.gv||(ctx.gv={}))[gid]=r; (ctx.res||(ctx.res={}))[gid]={ok:r}; }
    return r; }
  return {fxGate,fxVal:(ctx,v,S)=>fxVal(v,getter(ctx,S)),fxSubj}; }

/* nakładka na fxCompile (4G-2): efekty bez `if gate` idą dokładnie starą ścieżką; z bramką – kontrola słownika przed, kontrola monet po kompilacji 4C */
function wrapCompile(prev){ return function(c,eff,src){
  if(!eff||!Array.isArray(eff.nodes)||!eff.nodes.some(n=>n&&n.cat==="if"&&n.op==="gate")) return prev(c,eff,src);
  const bad=why=>({ok:false,why:"bramka: "+why,tree:null,src});
  const w=checkEffect(eff,eff.kind); if(w) return bad(w);
  const r=prev(c,eff,src); if(!r.ok) return r;
  const w2=checkTree(r.tree); if(w2) return bad(w2);
  return r; }; }

const API={canonTag,cardTag,unitHas,energyCount,energyCards,cardHasType,monsOf,TAG_NOT_OWNER,wrapCompile,splitVar,checkGateNode,GATE_SUBJ,GATE_PRED,GATE_VAR,CMP,parseVal,valCheck,fxVal,gateCheck,coinVars,checkEffect,checkTree,makeGate,typeName,V:{TYPES}};
root.CF11=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

FX_COND_OK.add("gate");
fxCompile=CF11.wrapCompile(fxCompile);
/* flow-cf11-core-end */
