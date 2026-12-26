/* flow-cf11-fc-start */
/* CardFlow 1.1g – Fala C: attack_fails, „in this way” (did), okna next_turn_effect i zdolności „you may use this Ability”. Bez DOM; node + index.html.
   Przepisujemy efekt TYLKO, gdy dotychczasowy kompilator go odrzucił, i w miarę możliwości na bloki, które silnik już wykonuje
   (lock, no_item, shield{kind}, x51 sand/shield, x37 wally, x39 accelDraw, x48, accel_ab). Nieznane brzmienie albo klucz = stary tor.
   Zdolności: kiedy wolno użyć, decyduje legal() starego toru (karta._S), więc kształt musi zgadzać się z _S co do pola – razem z warunkiem. */
(function(root){
"use strict";
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const only=(o,ks)=>isObj(o)&&Object.keys(o).every(k=>o[k]===undefined||ks.includes(k));
const canon=v=>Array.isArray(v)?"["+v.map(canon).join()+"]":isObj(v)?"{"+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+":"+canon(v[k])).join()+"}":JSON.stringify(v);
const same=(a,b)=>canon(a)===canon(b);
const TY={G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless"};
const THIS={zone:"mon",owner:"self",ref:"this"}, HAND={zone:"hand",owner:"self"}, DECK={zone:"deck",owner:"self"};
/* parametry węzła bez podpowiedzi celu (tgt/tgtGuess dokleja parser) */
const is=(n,cat,op,params)=>{ if(!n||n.cat!==cat||n.op!==op||(n.st&&n.st!=="ok")) return false; if(!params) return true; const q=Object.assign({},n.params||{}); delete q.tgt; delete q.tgtGuess; return same(q,params); };
const didOf=(n,text,what)=>is(n,"if","cond",{text,slots:{verb:"cond",cond:{k:"did_in_this_way",what}}});

/* ---- graf efektu: kopia robocza ---- */
function graph(eff){
  const g={nodes:eff.nodes.slice(),edges:eff.edges.slice()};
  g.to=(id,out)=>{ const L=g.edges.filter(e=>e.from===id&&e.out===out); return L.length===1?g.nodes.find(n=>n.id===L[0].to)||null:null; };
  g.has=(id,out)=>g.edges.some(e=>e.from===id&&e.out===out);
  g.into=id=>g.edges.filter(e=>e.to===id);
  g.set=(n,cat,op,params)=>{ const m={id:n.id,cat,op,params,st:"ok",x:n.x,y:n.y}; g.nodes[g.nodes.indexOf(n)]=m; return m; };
  g.drop=n=>{ g.nodes=g.nodes.filter(x=>x!==n); g.edges=g.edges.filter(e=>e.from!==n.id&&e.to!==n.id); };
  g.link=(a,out,b)=>g.edges.push({from:a.id,out,to:b.id,in:"flow"});
  /* „if … then ten atak nic nie robi”: gałąź then = sam attack_fails, bez else */
  g.failBranch=n=>{ const a=n&&n.cat==="if"&&!g.has(n.id,"else")?g.to(n.id,"then"):null; return a&&is(a,"effect","attack_fails",{})&&!g.edges.some(e=>e.from===a.id)?a:null; };
  return g; }

/* ---- next_turn_effect ---- */
const SRC_KIND=[[{kind:"pokemon",stage:"Basic"},"Basic Pokémon","basic"],[{kind:"pokemon",stage:"Evolution"},"Evolution Pokémon","evo"],[{kind:"pokemon",ability:"any"},"Pokémon that have an Ability","abil"],
  [{kind:"pokemon",name:"Burned"},"Burned Pokémon","burned"],[{kind:"pokemon",tags:["Ancient"]},"Ancient Pokémon","ancient"],[{kind:"pokemon",stage:"Basic",ptypeNot:"C"},"Basic non-{C} Pokémon","basicNonC"]];
const NEXT_WR=" (before applying Weakness and Resistance)";
/* -> [op, params] | {coins:n} | null */
function nextShape(q,name){
  if(!only(q,["turn","text","slots"])||typeof q.text!=="string") return null; const t=q.text, s=q.slots; let m;
  if(q.turn==="opp_next"){
    if(s===undefined){
      if((m=t.match(/^if the Defending Pokémon tries to use an attack, your opponent flips (a coin|2 coins)$/))) return {coins:m[1]==="a coin"?1:2};
      if((m=t.match(/^prevent all damage done to this Pokémon by attacks if that damage is (\d+) or less$/))) return ["fc_next",{k:"le",n:+m[1]}];
      return null; }
    if(same(s,{verb:"cant",what:{act:"attack"},who:"defending"})) return t==="the Defending Pokémon can't use attacks"?["lock",{what:"attack",who:"defending",turn:"opp_next"}]:null;
    if(same(s,{verb:"cant",what:{act:"play",filt:{kind:"trainer",sub:"Item"},from:{zone:"hand",owner:"opp"}},who:"opp"})) return t==="they can't play any Item cards from their hand"?["no_item",{}]:null;
    if(only(s,["verb","what","target","source"])&&s.verb==="prevent"&&s.what==="damage"&&same(s.target,THIS)&&only(s.source,["kind","filt"])&&s.source.kind==="attack"){
      const e=SRC_KIND.find(e=>same(e[0],s.source.filt)); if(!e||t!=="prevent all damage done to this Pokémon by attacks from "+e[1]) return null;
      return ["burned","basicNonC"].includes(e[2])?["x51",{k:"shield",kind:e[2]}]:e[2]==="ancient"?["fc_next",{k:"ancient"}]:["shield",{who:"self",turn:"opp_next",kind:e[2]}]; }
    return null; }
  if(q.turn!=="my_next") return null;
  if(s===undefined) return (m=t.match(/^attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon \(before applying Weakness and Resistance\)$/))?["fc_next",{k:"boost",n:+m[1]}]:null;
  if(!only(s,["verb","n","what","target"])||s.verb!=="damage_plus"||!Number.isInteger(s.n)||s.n<1||!same(s.target,THIS)||!same(s.what,{attack:name})) return null;
  return t===`this Pokémon's ${name} attack does ${s.n} more damage${NEXT_WR}`?["fc_next",{k:"boostA",n:s.n,a:name}]:null; }

/* ---- warunki „…, this attack does nothing”, których parser nie rozkłada na sloty ---- */
function failCond(text){ let m; if(typeof text!=="string") return null;
  if((m=text.match(/^you don't have exactly (\d+) cards in your hand$/))) return {k:"handNe",n:+m[1]};
  if(text==="you don't have the same number of cards in your hand as your opponent") return {k:"handNeOpp"};
  if((m=text.match(/^your opponent doesn't have exactly (\d+) or (\d+) Prize cards remaining$/))) return {k:"oppPrizesNot",L:[+m[1],+m[2]]};
  if((m=text.match(/^you have (\d+) or fewer Benched Pokémon$/))) return {k:"benchLe",n:+m[1]};
  if(text==="your opponent's Active Pokémon has no damage counters on it before this attack does damage") return {k:"oppNoDamage"};
  if(text==="your opponent's Active Pokémon isn't a Pokémon ex") return {k:"oppNotEx"};
  if((m=text.match(/^this Pokémon has no ([\w' ]+?) \{([A-Z])\} Energy attached$/))&&TY[m[2]]) return {k:"noEnergy",name:`${m[1]} ${TY[m[2]]} Energy`};
  return null; }

/* koszt „If you can't …, this attack does nothing” -> {k:"handE",n,t} | {k:"stad"} */
function payShape(n,cond){
  if(!cond||cond.op!=="cond") return null; const q=(n&&n.params)||{}, w=isObj(q.slots)?q.slots.what:null;
  if(is(n,"effect","discard_card",{what:"Stadium",slots:{verb:"discard",what:{kind:"trainer",sub:"Stadium"},from:{zone:"in_play",owner:"any"}}})) return didOf(cond,"you can't","not")?{k:"stad"}:null;
  if(!isObj(w)||!Array.isArray(w.ptype)||w.ptype.length!==1||!TY[w.ptype[0]]||!Number.isInteger(q.n)||q.n<1) return null; const t=w.ptype[0];
  if(!is(n,"effect","discard_energy",{n:q.n,type:`Basic {${t}}`,from:"your hand",slots:{verb:"discard",what:{kind:"energy",sub:"basic",ptype:[t],count:q.n},from:HAND}})) return null;
  return didOf(cond,`you can't discard ${q.n} cards in this way`,"not")||(q.n===1&&didOf(cond,"you can't","not"))?{k:"handE",n:q.n,t}:null; }

const IDX=9100;   /* numery wyników ctx.res: poza zakresem v2 (0…) i Fali A (9000…) */
function rewriteAttack(eff){
  const g=graph(eff); let hit=false, idx=IDX;
  for(const n0 of eff.nodes){ const n=g.nodes.find(x=>x.id===n0.id); if(!n||n.loose&&!["next_turn_effect","cond"].includes(n.op)||(n.st&&n.st!=="ok")) continue;
    if(n.cat==="effect"&&n.op==="next_turn_effect"){ const r=nextShape(n.params||{},eff.name); if(!r) return null;
      if(!r.coins){ g.set(n,"effect",r[0],r[1]); hit=true; continue; }
      const c=g.to(n.id,"flow"), a=g.failBranch(c); if(!a||g.has(c.id,"flow")||!(r.coins===1?is(c,"if","coin_tails",{}):is(c,"if","cond",{text:"either of them is tails"}))) return null;
      g.drop(a); g.drop(c); g.set(n,"effect","x51",{k:"sand",n:r.coins}); hit=true; continue; }
    if(n.cat==="if"&&n.op==="coin_heads"&&g.has(n.id,"else")){   /* „If tails, nothing. If heads, …”: reszka przerywa przed obrażeniami, orzeł działa po nich */
      const a=g.to(n.id,"else"); if(!a||!is(a,"effect","attack_fails",{})||!g.has(n.id,"then")||g.edges.some(e=>e.from===a.id)) continue;
      const t={id:n.id+"_fc",cat:"if",op:"coin_tails",params:{},st:"ok"}; g.nodes.push(t);
      g.edges=g.edges.map(e=>e.to===n.id?Object.assign({},e,{to:t.id}):e.from===n.id&&e.out==="else"?Object.assign({},e,{from:t.id,out:"then"}):e);
      g.link(t,"flow",n); g.set(a,"effect","attack_fails",{tgt:"this"}); hit=true; continue; }
    const nx=g.to(n.id,"flow");
    if(n.cat==="effect"&&(n.op==="discard_energy"||n.op==="discard_card")&&g.failBranch(nx)){ const fc=payShape(n,nx); if(!fc) return null;
      /* najpierw sprawdzenie (przed obrażeniami), potem zapłata (po obrażeniach, jak w starym torze) */
      g.drop(g.failBranch(nx)); g.set(n,"effect","attack_fails",{tgt:"this",fc}); g.set(nx,"effect","fc_pay",fc); hit=true; continue; }
    if(n.cat==="effect"&&n.op==="attach"&&didAfter(g,n,idx)){ idx++; hit=true; continue; }
    if(n.cat==="if"&&n.op==="may"&&(discardHandBonus(g,n,idx))){ idx++; hit=true; continue; }
    const a=g.failBranch(n); if(!a) continue;
    if(n.op==="cond"&&n.params&&n.params.slots===undefined){ const fc=failCond(n.params.text); if(!fc||!only(n.params,["text"])) return null; g.set(n,"if","cond_fc",{fc}); }
    else if(!["cond","coin_tails","no_stadium"].includes(n.op)) return null;   /* cond ze slotami sprawdza Fala B */
    g.set(a,"effect","attack_fails",{tgt:"this"}); hit=true; }
  if(!hit) return null;
  /* „This attack's damage isn't affected by Weakness or Resistance.” przy attack_fails -> znacznik na bloku obrażeń */
  const ig=g.nodes.find(n=>is(n,"effect","damage_ignores",{what:"Weakness or Resistance"})), dm=g.nodes.filter(n=>n.op==="damage");
  if(ig&&dm.length===1&&!g.has(ig.id,"flow")&&g.nodes.some(n=>n.op==="attack_fails")){ g.drop(ig); g.set(dm[0],"effect","damage",Object.assign({},dm[0].params,{ignore:["weakness","resistance"]})); }
  return Object.assign({},eff,{nodes:g.nodes,edges:g.edges}); }

/* attach wybranych kart -> [shuffle] -> „If you attached Energy to a Pokémon in this way, …” */
function didAfter(g,n,i){ const fa=root.CFFA&&root.CFFA.attachShape(n.params||{}); if(!fa||fa.from!=="sel") return false;
  let c=g.to(n.id,"flow"); if(is(c,"effect","shuffle_deck",{})) c=g.to(c.id,"flow");
  if(!didOf(c,"you attached Energy to a Pokémon in this way","attached Energy to a Pokémon")) return false;
  g.set(n,"effect","move_card",{ref:"$sel",to:"attach",fa,i}); g.set(c,"if","did",{src:"v2",ref:i}); return true; }
/* „You may discard your hand. If you discarded any cards in this way, this attack does N more damage.” – premia przed obrażeniami, ręka po nich */
function discardHandBonus(g,n,i){ const d=g.to(n.id,"then"), c=g.to(n.id,"flow"), b=c&&g.to(c.id,"then");
  if(!is(n,"if","may",{})||g.has(n.id,"else")||!d||!b||!is(d,"effect","discard_hand",{n:99,slots:{verb:"discard",what:{kind:"card",count:99},from:HAND}})) return false;
  if(!didOf(c,"you discarded any cards in this way","discarded any cards")||g.has(c.id,"else")||!is(b,"effect","damage_plus",{n:(b.params||{}).n})) return false;
  if([d,b].some(x=>g.edges.some(e=>e.from===x.id))) return false;
  const h={id:n.id+"_fc",cat:"if",op:"cond_fc",params:{fc:{k:"handAny"}},st:"ok"}; g.nodes.push(h);
  g.edges=g.edges.filter(e=>e.to!==d.id&&e.to!==b.id); g.link(n,"then",h); g.link(h,"then",b); g.link(c,"then",d);
  g.set(n,"if","may",{src:"v2",i}); g.set(c,"if","did",{src:"v2",ref:i}); g.set(d,"effect","discard_hand",{n:99,fc:1}); return true; }

/* ---- Trenerzy (dokładne kształty) ---- */
const chainOf=eff=>{ const g=graph(eff), L=[]; let n=eff.nodes.find(x=>x.cat==="trigger"); while(n&&L.length<=eff.nodes.length){ L.push(n); n=g.to(n.id,"flow"); } return {g,L}; };
const HEALED=n=>didOf(n,"you healed any damage in this way","healed any damage");
const line=(eff,specs)=>{ const tr=eff.nodes.find(n=>n.cat==="trigger"), nodes=[Object.assign({},tr,{op:"onPlay",params:{}})], edges=[]; let k=0;
  (function add(from,out,L){ for(const s of L){ const n={id:"fc"+(++k),cat:s[0],op:s[1],params:s[2],st:"ok"}; nodes.push(n); edges.push({from,out,to:n.id,in:"flow"}); if(s[3]) add(n.id,"then",s[3]); from=n.id; out="flow"; } })(tr.id,"flow",specs);
  return Object.assign({},eff,{kind:"trainer",nodes,edges}); };
const BOTTOM={who:"opp",what:"hand",shuffle:true,slots:{verb:"move",what:{kind:"card",count:99},from:{zone:"hand",owner:"opp"},to:{zone:"deck_bottom",owner:"opp",how:"shuffle"}}};
const DID_BOTTOM={what:"odłożono karty na spód talii",slots:{verb:"cond",cond:{k:"did_in_this_way",what:"odłożono karty na spód talii"}}};
const oppDraw=n=>{ const k=n&&n.params&&n.params.n; return Number.isInteger(k)&&k>=1&&is(n,"effect","draw",{n:k,who:"opp",slots:{verb:"draw",n:k,to:{zone:"hand",owner:"opp"}}})?k:0; };
function rewriteTrainer(c,eff){
  const {g,L}=chainOf(eff), S=(c&&c._S)||{}, last=L[L.length-1], th=last&&last.cat==="if"&&!g.has(last.id,"else")?g.to(last.id,"then"):null;
  if(!th||g.edges.some(e=>e.from===th.id)||eff.nodes.length!==L.length+1) return null;
  if(L.length===4&&S.redCard){ const k=oppDraw(th), z=S.redCard.prizes;   /* warunek zagrania pilnuje legal() (_S.redCard) */
    return k&&k===S.redCard.draw&&is(L[1],"cost","only_if",{what:`your opponent has ${z} or fewer Prize cards remaining`,slots:{verb:"only_if",cond:{k:"opp_prizes_le",n:z}}})&&is(L[2],"effect","to_deck_bottom",BOTTOM)&&is(last,"if","did_in_this_way",DID_BOTTOM)
      ?line(eff,[["effect","fc_bottom",{i:IDX}],["if","did",{src:"v2",ref:IDX},[["effect","fc_draw",{n:k}]]]]):null; }
  if(L.length!==3||!HEALED(last)) return null; const h=(L[1].params||{});
  if(S.spot&&S.spot.discE&&S.spot.n===h.n&&is(L[1],"effect","heal",{n:h.n,target:"my_any:1"})&&is(th,"effect","discard_energy",{n:1,type:"any",from:"that Pokémon",slots:{verb:"discard",what:{kind:"energy",count:1},from:THIS}}))
    return line(eff,[["effect","fc_heal",{n:h.n,i:IDX}],["if","did",{src:"v2",ref:IDX},[["effect","fc_offE",{}]]]]);
  if(S.wally&&is(L[1],"effect","heal",{n:99,target:"1 of your Mega Evolution Pokémon ex",slots:{verb:"heal",target:{zone:"mon",owner:"self",n:1,filt:{kind:"pokemon",tags:["Mega","ex"]}}}})
    &&is(th,"effect","move_card",{what:"all Energy attached to that Pokémon",to:"hand",slots:{verb:"move",what:{count:99,kind:"energy",attachedTo:THIS},to:HAND}})) return line(eff,[["effect","x37",{k:"wally",i:IDX}]]);
  return null; }

/* ---- zdolności: {specs, sh} albo null ---- */
const ACC={n:1,each:false,from:"hand",types:[],only:[],tera:false,owner:"",cond:false,coin:0,ends:false,often:false,onEvo:false,self:false};
const attachHand=(n,to)=>{ const s=n&&n.params&&n.params.slots, t=s&&s.what&&Array.isArray(s.what.ptype)&&s.what.ptype.length===1?s.what.ptype[0]:null; if(!TY[t]) return null;
  const txt=[`a Basic {${t}} Energy card from your hand`,`a Basic ${TY[t]} Energy card from your hand`].find(x=>x===n.params.what);
  return txt&&is(n,"effect","attach",{what:txt,to,slots:{verb:"attach",what:{count:1,kind:"energy",sub:"basic",ptype:[t]},from:HAND,to:to==="self"?THIS:{zone:"mon",owner:"self",n:1}}})?t:null; };
const deckEnergy=(n,t,k)=>is(n,"pick","choose_cards",{who:"me",zone:"deck",filter:"basicE:"+t,min:0,max:k,out:"sel",slots:{verb:"choose",what:{kind:"energy",sub:"basic",ptype:[t],count:k,upto:true},from:DECK}});
const attachSel=(n,to,slot)=>is(n,"effect","attach",{ref:"$sel",to,slots:{verb:"attach",what:{ref:"sel"},to:slot}});
const EMOVE=[
  [{basic:false,type:"",from:"other",to:"self"},{what:"an Energy",from:"1 of your other Pokémon",to:"this Pokémon"},null,false,{zone:"mon",owner:"self",n:1,other:true},THIS],
  [{basic:false,type:"*",from:"Benched",to:"act"},{what:"a {*} Energy",from:"1 of your Benched Pokémon",to:"your Active Pokémon"},"*",false,{zone:"mon",owner:"self",n:1,pos:"bench"},{zone:"mon",owner:"self",pos:"active"}],
  [{basic:true,type:"*",from:"any",to:"any"},{what:"a Basic {*} Energy",from:"1 of your Pokémon",to:"another of your Pokémon"},"*",true,{zone:"mon",owner:"self",n:1},{zone:"mon",owner:"self",other:true,n:1}]];
function abilityShape(c,eff){
  const S=c&&c._S; if(!S||!Object.keys(S).length) return null;
  const {g,L}=chainOf(eff); if(!L[0]||L[0].op!=="onActivate"||(L[0].params&&L[0].params.cond)) return null;
  const R=L.slice(1); let cnt=1, once=false, lim=null, gate=null, may=null, use=false;
  if(is(R[0],"cost","once_per_turn",{})){ once=true; R.shift(); cnt++; }
  if(is(R[0],"cost","may_use",{})){ use=true; R.shift(); cnt++; }
  else if(R[0]&&R[0].cat==="if"&&!g.has(R[0].id,"else")){ const t=g.to(R[0].id,"then"); if(!t||g.edges.some(e=>e.from===t.id)) return null;
    if(is(t,"cost","may_use",{})){ gate=R.shift(); use=true; } else if(is(R[0],"if","may",{})){ R.shift(); may=t; } else return null; cnt+=2; }
  const z=R[R.length-1]; if(z&&z.op==="ability_limit"){ lim=(z.params||{}).name; if(!is(z,"cost","ability_limit",{max:1,name:lim,per:"turn"})) return null; R.pop(); cnt++; }
  if((S.once||null)!==lim) return null;
  /* ogon „jeśli to zrobiono”: ostatni warunek i jego jeden skutek */
  let did=null, eft=null; const e=R[R.length-1];
  if(e&&e.cat==="if"){ if(g.has(e.id,"else")) return null; did=R.pop(); eft=g.to(did.id,"then"); if(!eft||g.edges.some(x=>x.from===eft.id)) return null; cnt+=2; }
  if(cnt+R.length!==eff.nodes.length) return null;
  const keys=ks=>same(Object.keys(S).filter(k=>k!=="once").sort(),ks.slice().sort());
  const fb=()=>{ const q=gate&&gate.params; if(!gate||gate.op!=="cond"||!only(q,["text","slots"])||!only(q.slots,["verb","cond"])||!root.CFFB) return null; return root.CFFB.condShape(q.text,q.slots.cond,"ability",()=>true); };
  const ATT=n=>didOf(n,"you attached Energy to a Pokémon in this way","attached Energy to a Pokémon");
  const x48=k=>({specs:[["effect","x48",{k,i:0}]],sh:"x48"}), acc=A=>({specs:[["effect","accel_ab",{A,i:0}]],sh:"accel"});
  const act=is(gate,"if","self_in_active",{}), one=R.length===1?R[0]:null, q=(one&&one.params)||{};

  /* jak często chcesz: przeniesienie Energii */
  if(keys(["emove"])) { if(once||gate||may||did||!use||!one) return null; const w=q.slots&&q.slots.what, t=w&&Array.isArray(w.ptype)?w.ptype[0]:null;
    for(const [s,txt,ty,basic,from,to] of EMOVE){ if(!!ty!==!!t||(t&&!TY[t])) continue; const f=x=>x.replace("*",t||"");
      const what=Object.assign({count:1,kind:"energy"},basic?{sub:"basic"}:{},t?{ptype:[t]}:{});
      if(is(one,"effect","move_card",{what:f(txt.what),from:txt.from,to:txt.to,slots:{verb:"move",what,from,to}})&&same(S.emove,Object.assign({},s,{type:t?TY[t]:""}))) return x48("emove"); }
    return null; }
  if(!once||(!use&&!may&&!did)) return null;   /* „you may use this Ability” bez warunku parser pomija – zostaje sam ogon „in this way” */
  if(may){
    if(R.length||!did) return null; const dq=may.params||{};
    if(keys(["draw"])&&same(S.draw,{mode:"add",n:dq.n,self:true})&&is(may,"effect","draw",{n:dq.n})&&didOf(did,"you drew any cards in this way","drew any cards")
      &&is(eft,"effect","to_deck",{what:"this_and_attached",shuffle:true,slots:{verb:"move",what:{kind:"pokemon",ref:"this",withAttached:true},to:{zone:"deck",owner:"self",how:"shuffle"}}}))
      return {specs:[["effect","draw",{n:dq.n,i:IDX}],["if","did",{src:"v2",ref:IDX},[["effect","shuffle_into_deck",{tgt:"this",i:IDX+1}]]]],sh:"draw"};
    if(!ATT(did)||!S.accel) return null; const self=!!S.accel.self, t=attachHand(may,self?"self":"my_any:1"); if(!t||!same(S.accel,Object.assign({},ACC,{types:[TY[t]],self}))) return null;
    if(self) return keys(["accel","accelDraw","draw"])&&same(S.draw,{mode:"add",n:1})&&is(eft,"effect","draw",{n:1})?{specs:[["effect","x39",{k:"accelDraw",i:0}]],sh:"x39"}:null;
    const hn=(eft.params||{}).n, fa=root.CFFA&&root.CFFA.attachShape(may.params);
    return fa&&keys(["accel"])&&Number.isInteger(hn)&&is(eft,"effect","heal",{n:hn,target:"that Pokémon",slots:{verb:"heal",target:THIS}})
      ?{specs:[["effect","attach",{fa,i:IDX}],["if","did",{src:"v2",ref:IDX},[["effect","fc_heal",{n:hn,that:1}]]]],sh:"accel"}:null; }
  if(did){
    if(gate) return null;
    if(keys(["gwing"])) return one&&is(one,"effect","to_deck_bottom",BOTTOM)&&is(did,"if","did_in_this_way",DID_BOTTOM)&&oppDraw(eft)===S.gwing?x48("gwing"):null;
    if(!keys(["accel"])||R.length!==3||!ATT(did)) return null; const t=Object.keys(TY).find(k=>deckEnergy(R[0],k,1)), k=(eft.params||{}).n;
    return t&&attachSel(R[1],`1 of your Benched {${t}} Pokémon`,{zone:"mon",owner:"self",n:1,pos:"bench",filt:{kind:"pokemon",ptype:[t]}})&&is(R[2],"effect","shuffle_deck",{})
      &&is(eft,"effect","counters",{n:k,target:"that Pokémon",slots:{verb:"counters",target:THIS}})&&same(S.accel,Object.assign({},ACC,{from:"deck",types:[TY[t]],only:[TY[t]],benchOnly:true,counters:k}))?acc(S.accel):null; }
  if(!gate) return null;
  if(keys(["draw"])) return act&&one&&is(one,"effect","draw",{n:q.n})&&same(S.draw,{mode:"add",n:q.n,cond:false,actOnly:true})?{specs:[["if","self_in_active",{},[["effect","draw",{n:q.n}]]]],sh:"draw"}:null;
  if(keys(["healA"])) return act&&one&&is(one,"effect","heal",{n:q.n,target:"self"})&&same(S.healA,{n:q.n,self:1})?x48("healA"):null;
  if(keys(["juice"])){ const t=(gate.params||{}).t; return one&&TY[t]&&is(gate,"if","self_has_energy",{t})&&is(one,"effect","heal",{n:q.n,target:"my_any:1"})&&same(S.juice,{ty:TY[t],n:q.n})?x48("juice"):null; }
  if(keys(["showT","needMega"])) return is(gate,"if","cond",{text:"this Pokémon is on your Bench, and if you have any Mega Evolution Pokémon ex in play"})&&is(one,"effect","switch_self",{with:"my_active"})?x48("showT"):null;
  const b=fb(); if(!b||b.neg) return null;
  if(keys(["xheal"])) return one&&b.k==="has"&&b.who==="self"&&b.zone==="in_play"&&b.n===1&&b.ptype==="G"&&same(b.tags,["Mega","ex"])&&!b.stage&&is(one,"effect","heal",{n:q.n,target:"my_any:1"})&&S.xheal===q.n?x48("xheal"):null;
  if(keys(["accel","needIn"])){ const t=one&&attachHand(one,"self"); return t&&b.k==="has"&&b.zone==="in_play"&&Array.isArray(b.names)&&same(b.names,S.needIn)&&same(S.accel,Object.assign({},ACC,{types:[TY[t]],self:true}))?acc(S.accel):null; }
  if(keys(["accel","needPl"])){ const t=Object.keys(TY).find(k=>deckEnergy(R[0],k,S.accel.n)); return t&&R.length===3&&b.k==="played"&&b.name===S.needPl&&attachSel(R[1],"self",THIS)&&is(R[2],"effect","shuffle_deck",{})&&same(S.accel,Object.assign({},ACC,{n:S.accel.n,from:"deck",types:[TY[t]],self:true}))?acc(S.accel):null; }
  if(keys(["search"])){ const z=S.search;   /* legal() nie sprawdza Energii (search.need), więc bramka zostaje w drzewie */
    return R.length===3&&b.k==="energy"&&b.n===1&&!b.eq&&same(z,{n:1,basic:false,evo:true,hp:0,need:true,owner:"",type:"",first:false,noRB:false,st:""})
      &&is(R[0],"pick","choose_cards",{who:"me",zone:"deck",filter:"evo",min:0,max:1,out:"sel",slots:{verb:"choose",what:{kind:"pokemon",stage:"Evolution",count:1,upto:true},from:DECK}})
      &&is(R[1],"effect","move_card",{ref:"$sel",to:"hand",reveal:true,slots:{verb:"move",what:{ref:"sel"},to:HAND,reveal:true}})&&is(R[2],"effect","shuffle_deck",{})
      ?{specs:[["if","cond_fb",{fb:b},R.map(n=>[n.cat,n.op,n.params])]],sh:"n48"}:null; }
  return null; }

function wrapCompile(prev){ return function(c,eff,src){
  const r=prev(c,eff,src); if(r.ok||API.off||!eff||!Array.isArray(eff.nodes)||!Array.isArray(eff.edges)||eff.requires||(eff.restrictions||[]).length) return r;
  if(eff.kind==="ability"){ const a=abilityShape(c,eff); if(!a) return r; const r2=prev(null,line(eff,a.specs),src); return r2.ok?Object.assign({},r2,{ab:{sh:a.sh,same:!!c._S.once}}):r; }
  const e2=eff.kind==="attack"?rewriteAttack(eff):eff.kind==="trainer"?rewriteTrainer(c,eff):null; if(!e2) return r;
  const r2=prev(c,e2,src); return r2.ok?r2:r; }; }

/* ---- silnik ----
   env = {T(), all(p), stad(), dropStad(), hp(f), rocky(f), mega(c), ask(p,title,opts,min,max,then), heal(p,f,n)->ile, offE(p,f,card), bottomHand(o)->ile, draw(p,n), log(s), esc(s), nm(c), symt} */
function makeRuntime(env){
  const hand=p=>p.hand.filter(Boolean), basics=(p,t)=>hand(p).filter(c=>c.c==="E"&&c.basicE&&c._etype===env.symt[t]);
  function cond(ctx,q){ const {p,o,f}=ctx, D=o&&o.act;
    switch(q.k){
      case "handNe": return hand(p).length!==q.n;
      case "handNeOpp": return hand(p).length!==hand(o).length;
      case "handAny": return hand(p).length>0;
      case "oppPrizesNot": return !q.L.includes(o.prizes.length);
      case "benchLe": return p.bench.length<=q.n;
      case "oppNoDamage": return !!D&&!(D.dmg>0);
      case "oppNotEx": return !!D&&!(D.c.ex||D.c.mega);
      case "noEnergy": return !!f&&!f.att.some(e=>e&&e.n===q.name); }
    return false; }
  /* faza obrażeń: czy koszt da się zapłacić w całości */
  const canPay=(ctx,q)=>q.k==="stad"?!!env.stad():basics(ctx.p,q.t).length>=q.n;
  function fails(ctx,q,nx){ if(!canPay(ctx,q)) ctx.failed=1; return nx(); }
  function pay(ctx,q,nx){ const p=ctx.p;
    if(q.k==="stad"){ if(env.stad()) env.dropStad(); return nx(); }
    const L=basics(p,q.t).slice(0,q.n); for(const c of L){ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); }
    env.log(`… odrzucasz ${L.length} Energii z ręki.`); return nx(); }
  function discardHand(ctx,nx){ const p=ctx.p, L=hand(p); p.hand.length=0; p.discard.push(...L); env.log(`… ${env.esc(p.name)} odrzuca rękę (${L.length}).`); return nx(); }
  /* okna do końca następnej tury; znacznik fc = efekt kończy się razem z lsEnd (zejście z Aktywnego, ewolucja) */
  function next(ctx,q,nx){ const f=ctx.f, T=env.T(); if(!f||ctx.p.act!==f) return nx();
    if(q.k==="boost"){ f.nextB={T,n:q.n,fc:1}; env.log(`… w następnej turze ataki ${env.nm(f.c)} zadają o ${q.n} więcej.`); }
    else if(q.k==="boostA"){ f.mash={T:T+2,n:q.n,a:q.a,fc:1}; env.log(`… w następnej turze „${env.esc(q.a)}” zada +${q.n}.`); }
    else { f.shield=q.k==="le"?{a1:1,T:T+1,kind:"le",n:q.n}:{a1:1,T:T+1,kind:"ancient"}; env.log(`… ${env.nm(f.c)} jest chroniony w następnej turze rywala.`); }
    return nx(); }
  function heal(ctx,q,nx){ const p=ctx.p; ctx.fcHeal=0;
    const go=f=>{ ctx.fcT=f; ctx.fcHeal=f?env.heal(p,f,q.n):0; return nx(); };
    if(q.that) return go(ctx.fcT&&env.all(p).includes(ctx.fcT)?ctx.fcT:null);
    const L=env.all(p).filter(g=>g.dmg>0); if(!L.length){ ctx.fcT=null; env.log("… żaden Pokémon nie ma obrażeń."); return nx(); }
    if(ctx.hum&&L.length>1) return env.ask(p,`${ctx.name}: którego Pokémona wyleczyć?`,L.map(f=>({f,c:f.c})),1,1,s=>go(s[0].f));
    /* bot: nie zabiera ostatniej Energii Aktywnemu, dalej jak stary tor (Aktywny, potem najbardziej ranny) */
    const last=g=>g===p.act&&g.att.filter(e=>e&&e.c==="E").length===1; return go(L.slice().sort((x,y)=>last(x)-last(y)||(y===p.act)-(x===p.act)||y.dmg-x.dmg)[0]); }
  function offE(ctx,q,nx){ const f=ctx.fcT, E=f?f.att.filter(e=>e&&e.c==="E"):[]; if(!E.length) return nx(); const go=e=>{ env.offE(ctx.p,f,e); return nx(); };
    return ctx.hum&&E.length>1?env.ask(ctx.p,`${ctx.name}: którą Energię odrzucić z ${f.c.n}?`,E.map(c=>({c})),1,1,s=>go(s[0].c)):go(E.find(e=>e.basicE)||E[0]); }
  function bottom(ctx,q,nx){ ctx.fcBottom=env.bottomHand(ctx.o); return nx(); }
  function oDraw(ctx,q,nx){ env.draw(ctx.o,q.n); env.log(`… ${env.esc(ctx.o.name)} dobiera ${q.n} karty.`); return nx(); }
  const OPS={fc_pay:pay,fc_next:next,fc_heal:heal,fc_offE:offE,fc_bottom:bottom,fc_draw:oDraw};
  /* wyniki dla „in this way”: realna zmiana stanu */
  const eCount=p=>env.all(p).map(f=>[f,f.att.length]);
  const RES={ fc_heal:{post:c=>({ok:c.fcHeal>0,n:c.fcHeal||0})}, fc_bottom:{post:c=>({ok:c.fcBottom>0,n:c.fcBottom||0})},
    attach:{pre:c=>eCount(c.p),post:(c,q,s)=>{ let n=0; for(const [f,k] of s){ const d=f.att.length-k; if(d>0){ n+=d; c.fcT=f; } } if(n&&c.bot&&c.f) c.f.used=env.T(); return {ok:n>0,n}; }} };
  return {OPS,RES,cond,fails,discardHand}; }

/* koniec okna razem z innymi efektami ataku na Pokémonie (stary tor zostawia nextB/mash bez zmian) */
function endMarked(f){ if(!f) return; for(const k of ["nextB","mash"]) if(f[k]&&f[k].fc) delete f[k]; }

const API={off:false,nextShape,failCond,payShape,rewriteAttack,rewriteTrainer,abilityShape,wrapCompile,makeRuntime,endMarked};
root.CFFC=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

FX_COND_OK.add("cond_fc");
{ const pos=v=>Number.isInteger(v)&&v>=1;
  FX_OPS.fc_pay=(n,k)=>k==="attack"; FX_OPS.fc_next=(n,k)=>k==="attack"; FX_OPS.fc_heal=n=>pos(n.params.n); FX_OPS.fc_offE=(n,k)=>k==="trainer"; FX_OPS.fc_bottom=(n,k)=>k==="trainer"; FX_OPS.fc_draw=(n,k)=>k==="trainer"&&pos(n.params.n); }
for(const k of ["attach","fc_heal","fc_bottom"]) CF11E.DID_SRC.add(k);
fxCompile=CFFC.wrapCompile(fxCompile);
{ const end0=lsEnd; lsEnd=function(f){ CFFC.endMarked(f); return end0(f); }; }
/* flow-cf11-fc-end */
