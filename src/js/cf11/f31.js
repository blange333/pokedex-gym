/* flow-cf11-31-start */
/* CardFlow 1.1g – Fala 3.1: JEDEN parser filtra kart (tekst -> struktura | null) i JEDEN matcher, wspólne dla:
   kompilatora (FX_FILT: choose_cards), wykonania (choose_cards), wyboru bota (fxBranchVal), podpowiedzi UI, adaptera (blocker filter:text) i fxMonOk.
   parse(tekst[,{names:Set|fn}]) -> {c,sub,stage,type[],namePrefix,nameHas,name[],hpMax,ex,mega,tera,noRB,basicE,ability,not:{name},any} | {or:[…]} | null
   null = filtr niepewny: nigdy zgadywanie (efekt zostaje w fallbacku). Gołe nazwy kart ("Froakie") tylko, gdy podano opt.names i nazwa istnieje.
   match(f,karta) -> bool. Semantyka = stary parser (fetchP/tKind): "Pokémon ex" obejmuje Mega ex (mega ⊂ ex), „bez Rule Boxa” = !(ex||mega), HP = (hp||999)<=hpMax,
   właściciel = nazwa zaczyna się od „Owner's ”, Evolution = Stage 1/2, Basic Energy typu = basicE && typ. */
(function(root){
"use strict";
const TY={G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless"};
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const norm=s=>String(s==null?"":s).replace(/[’‘]/g,"'").replace(/Pokemon/g,"Pokémon").replace(/\s+/g," ").trim();
const OWN="((?:Team Rocket|[A-Z][a-z]*)'s)";
/* klucze historyczne silnika (FX_FILT) – ta sama semantyka co switch w choose_cards */
const LEG={any:{any:true},basicP:{c:"P",stage:"Basic"},pokemon:{c:"P"},basicE:{c:"E",basicE:true},energy:{c:"E"},supporter:{c:"T",sub:"Supporter"},item:{c:"T",sub:"Item"},tool:{c:"T",sub:"Tool"},stadium:{c:"T",sub:"Stadium"},trainer:{c:"T"},evo:{c:"P",stage:"Evolution"},"stage 1":{c:"P",stage:"Stage 1"},"stage 2":{c:"P",stage:"Stage 2"},pokemonEx:{c:"P",ex:true},specialE:{c:"E",basicE:false},tera:{c:"P",tera:true}};
const TRN={"Trainer":{c:"T"},"Item":{c:"T",sub:"Item"},"Supporter":{c:"T",sub:"Supporter"},"Stadium":{c:"T",sub:"Stadium"},"Pokémon Tool":{c:"T",sub:"Tool"},"Tool":{c:"T",sub:"Tool"}};
const typeList=(first,rest)=>{ const L=[first,...[...String(rest||"").matchAll(/\{([A-Z])\}/g)].map(m=>m[1])]; return L.every(k=>has(TY,k))?L.map(k=>TY[k]):null; };
const nameOk=s=>/^[A-Z][A-Za-z0-9.'\- :é]*$/.test(s)&&s.length<=40;

function atom(s,opt){
  s=norm(s); if(!s) return null; let m;
  if(has(LEG,s)) return Object.assign({},LEG[s]);
  if((m=/^(basicE|pokemon|basicP):([A-Z])$/.exec(s))&&has(TY,m[2])){ const b=Object.assign({},LEG[m[1]]); b.type=[TY[m[2]]]; return b; }
  if(has(TRN,s)||has(TRN,s.replace(/ cards?$/,""))) return Object.assign({},TRN[s.replace(/ cards?$/,"")]);
  if((m=/^(Trainer|Item|Supporter|Stadium|Pokémon Tool) (?:card )?(?:with|that has|that have) "([^"]{2,40})" in (?:its |their )?names?$/.exec(s))) return Object.assign({},TRN[m[1]],{nameHas:m[2]});
  if((m=/^(Basic |Special )?(?:\{([A-Z])\}((?: or \{[A-Z]\})*) )?Energy(?: cards?)?$/.exec(s))){
    if(m[2]&&m[1]!=="Basic ") return null;   /* „{M} Energy” bez Basic: czy Energie Specjalne się liczą? – niepewne */
    const f={c:"E"}; if(m[1]==="Basic ") f.basicE=true; else if(m[1]==="Special ") f.basicE=false;
    if(m[2]){ const t=typeList(m[2],m[3]); if(!t) return null; f.type=t; } return f; }
  if((m=new RegExp("^(?:(Basic|Evolution|Stage 1|Stage 2|Mega Evolution|Tera) )?(?:\\{([A-Z])\\} )?(?:"+OWN+" )?Pokémon(?: (ex))?(?: with (\\d+) HP or less)?(?: (without (?:a )?Rule Box))?(?:, not (.+))?$").exec(s))){
    const f={c:"P"}; const st=m[1];
    if(st==="Basic"||st==="Evolution"||st==="Stage 1"||st==="Stage 2") f.stage=st; else if(st==="Mega Evolution"){ f.mega=true; }  else if(st==="Tera") f.tera=true;
    if(st==="Mega Evolution"&&!m[4]) return null;   /* „Mega Evolution Pokémon” bez ex: nie występuje; nie zgadujemy */
    if(m[2]){ if(!has(TY,m[2])) return null; f.type=[TY[m[2]]]; }
    if(m[3]) f.namePrefix=m[3];
    if(m[4]&&st!=="Mega Evolution") f.ex=true;
    if(m[5]){ f.hpMax=+m[5]; if(!(f.hpMax>0)) return null; }
    if(m[6]) f.noRB=true;
    if(m[7]){ if(!nameOk(m[7])) return null; f.not={name:m[7]}; }
    return f; }
  if((m=/^Pokémon with (.{3,40}?) Ability$/.exec(s))&&!/\b(an?|any|no|more|less)\b/i.test(m[1])) return {c:"P",ability:m[1]};
  if(opt&&opt.names&&nameOk(s)){ const ok=typeof opt.names==="function"?opt.names(s):opt.names.has(s); if(ok) return {c:undefined,name:[s]}; }
  return null; }

function parse(text,opt){
  if(typeof text!=="string"){ if(text===undefined||text===null) return {any:true}; return null; }
  const s=norm(text); if(!s) return null;
  if(/^(?:\d+|an?|up to \d+|any number of) /i.test(s)) return null;      /* licznik w filtrze: inna semantyka (np. „1 Evolution Pokémon”) */
  const a=atom(s,opt); if(a) return a;
  if(!/ or /.test(s)) return null;
  const parts=s.split(/ or /); if(parts.length<2||parts.length>4) return null;
  const L=[]; for(const p of parts){ if(/^(?:\d+|an?|up to \d+|any number of) /i.test(p.trim())) return null; const x=atom(p,opt); if(!x||x.any) return null; L.push(x); }
  /* gołe nazwy: „Beedrill or Beedrill ex” -> jeden węzeł name[] */
  if(L.every(x=>x.name&&x.c===undefined&&Object.keys(x).length===2)) return {name:L.map(x=>x.name[0])};
  if(L.some(x=>x.c===undefined&&x.name)) return null;
  return {or:L}; }

function energyType(x){ return x._etype||((x.t||[])[0])||""; }
function match(f,x){
  if(!f||!x) return false;
  if(f.or) return f.or.some(g=>match(g,x));
  if(f.any) return true;
  if(f.c&&x.c!==f.c) return false;
  if(f.sub!==undefined&&x.sub!==f.sub) return false;
  if(f.basicE!==undefined&&!!x.basicE!==f.basicE) return false;
  if(f.stage){ const st=x.stage; if(f.stage==="Basic"){ if(st!=="Basic") return false; } else if(f.stage==="Evolution"){ if(!st||st==="Basic") return false; } else if(st!==f.stage) return false; }
  if(f.type){ if(x.c==="E"){ if(!f.type.includes(energyType(x))) return false; } else if(!f.type.some(t=>(x.t||[]).includes(t))) return false; }
  if(f.namePrefix&&!String(x.n||"").startsWith(f.namePrefix+" ")) return false;
  if(f.nameHas&&!String(x.n||"").includes(f.nameHas)) return false;
  if(f.name&&!f.name.includes(x.n)) return false;
  if(f.not&&f.not.name===x.n) return false;
  if(f.hpMax!=null&&!((x.hp||999)<=f.hpMax)) return false;
  if(f.ex&&!x.ex) return false;
  if(f.mega&&!x.mega) return false;
  if(f.tera&&!x.tera) return false;
  if(f.noRB&&(x.ex||x.mega)) return false;
  if(f.ability&&!(x.ab||[]).some(a=>a&&a.n===f.ability&&a.ty==="Ability")) return false;
  return true; }
const count=(list,f)=>list.filter(x=>match(f,x)).length;
/* filtry ROZUMIANE przez parser, ale wstrzymane w kompilatorze/adapterze: dowód człowiek OK, bot: stary tor wybiera inaczej niż flow (różnica do decyzji, Fala 3.1) */
const HOLD=new Set(['Supporter with "Team Rocket" in name',"Basic {F} Energy or Basic {F} Pokémon","Ethan's Pokémon or Basic {R} Energy","any"]);   /* „any” (S179 Brilliant Blender): człowiek: stary tor odrzuca inne karty niż flow */
const usable=(t,opt)=>{ if(t===undefined||t===null) return null; const f=parse(t,opt); return f&&!HOLD.has(norm(t))?f:null; };
const kind=f=>{ if(!f) return null; if(f.or){ const k=f.or.map(kind); return k.every(x=>x&&x===k[0])?k[0]:null; } return f.c||null; };
const API={parse,usable,match,count,kind,HOLD,TY,norm};
root.CF11F=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
/* CardFlow 1.1g – Fala 3.1: wyszukiwanie w talii z filtrem tekstowym (filtr = flow-cf11-f.js: CF11F.parse/match).
   Tu: fuzja kształtu `reveal{chosen_card}` stojącego BEZPOŚREDNIO między choose_cards a move_card(hand) (bez `did`) – usuwana jak w 3.0 (log „pokazuje” bierze stary tor),
   oraz dopuszczenie filtrów rozumianych przez CF11F w kompilatorze (FX_OPS.choose_cards). Ścisłe dopasowanie (keysIn): nieznane pole = brak fuzji = stary parser. */
(function(root){
"use strict";
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k));
const P=n=>n.params||{};
function dropDirectReveals(eff){
  if(!eff||!Array.isArray(eff.nodes)) return eff;
  const E=eff.edges||[]; let nodes=eff.nodes, edges=E, ch=false;
  for(const r of eff.nodes){
    if(r.op!=="reveal"||r.cat!=="effect") continue; const q=P(r);
    if(q.what!=="chosen_card"||q.tgt!=="own_player"||!keysIn(q,["what","tgt","i"])) continue;
    const inE=edges.filter(e=>e.to===r.id), outE=edges.filter(e=>e.from===r.id);
    if(inE.length!==1||outE.length!==1||inE[0].out!=="flow"||outE[0].out!=="flow") continue;
    const a=nodes.find(n=>n.id===inE[0].from), b=nodes.find(n=>n.id===outE[0].to);
    if(!a||!b||a.op!=="choose_cards"||a.cat!=="effect"||b.op!=="move_card"||b.cat!=="effect") continue;
    if(P(b).ref!=="$sel"||P(b).to!=="hand"||P(b).i!==P(a).i) continue;                       /* reveal tylko po wyszukiwaniu i zawsze do ręki */
    if(edges.filter(e=>e.from===a.id).length!==1||edges.filter(e=>e.to===b.id).length!==1) continue;
    nodes=nodes.filter(n=>n.id!==r.id); edges=edges.filter(e=>e.from!==r.id&&e.to!==r.id).concat([Object.assign({},inE[0],{to:b.id})]); ch=true; }
  return ch?Object.assign({},eff,{nodes,edges}):eff; }
function pre(eff){ if(!eff||API.off) return eff; return dropDirectReveals(eff); }
const API={off:false,pre,dropDirectReveals};
root.CF11T31=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxPre2=fxPre; fxPre=eff=>CF11T31.pre(fxPre2(eff)); }   /* 3.1: reveal między choose_cards a move_card */
{ const cc0=FX_OPS.choose_cards; FX_OPS.choose_cards=n=>{ if(cc0(n)) return true; const p=n.params||{}; return p.zone==="deck"&&p.who==="me"&&typeof p.filter==="string"&&!!CF11F.usable(p.filter)&&typeof p.max==="number"&&p.max>=1&&(p.min||0)===0; }; }   /* 3.1: filtry tekstowe = parser CF11F */
/* flow-cf11-31-end */
