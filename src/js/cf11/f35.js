/* flow-cf11-35-start */
/* CardFlow 1.1g – Fala 3.5a: dalsze efekty z A+S− wykonywane przez silnik (fuzje kształtów v2 → blok x35 / shield{kind} na funkcjach STAREGO toru).
   Zasada: fuzja tylko przy dokładnym kształcie drzewa v2 ORAZ zgodności z `c._S` / tekstem karty (nieznane pole = brak fuzji = stary parser). Decyzje bota (kiedy zagrać) zostają w starym torze; flow wykonuje skutki.
   Bloki: x35{k:"xer"|"trim"|"drawB"|…} (wykonanie: engine-glue 3.5 w fxNode0), shield{who:self,turn:opp_next,kind:abil|evo|basic}. */
(function(root){
"use strict";
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k));
const J=JSON.stringify, P=n=>n.params||{};
const clone=o=>JSON.parse(JSON.stringify(o));
function index(eff){ const by={}, out={}, inn={}; for(const n of eff.nodes) by[n.id]=n; for(const e of eff.edges||[]){ (out[e.from+"|"+e.out]||(out[e.from+"|"+e.out]=[])).push(e.to); (inn[e.to]||(inn[e.to]=[])).push(e); } return {by,out,inn}; }
/* kształt drzewa: lista węzłów (cat,op,params bez i/src/gid) + krawędzie po indeksach – do porównania z wzorcem */
function sig(eff){ const id=new Map(eff.nodes.map((n,k)=>[n.id,k]));
  return J({n:eff.nodes.map(n=>{ const p=Object.assign({},n.params||{}); delete p.i; delete p.src; delete p.gid; delete p.ref; return [n.cat,n.op,p]; }),e:(eff.edges||[]).map(e=>[id.get(e.from),e.out,id.get(e.to)]).sort((a,b)=>J(a)<J(b)?-1:1),req:eff.requires||null,rs:(eff.restrictions||[]).length}); }
const W=o=>J({n:o.n,e:o.e.slice().sort((a,b)=>J(a)<J(b)?-1:1),req:o.req||null,rs:o.rs||0});
const reqH=v=>({subject:"own_hand",predicate:"cmp",var:"hand_size",op:">=",value:v});
const rep=(eff,nodes,edges)=>Object.assign({},eff,{nodes,edges});
const cardTxt=c=>{ try{ return J(c); }catch(e){ return ""; } };
const keysS=(S,ok)=>!!S&&Object.keys(S).every(k=>ok.includes(k));
const x35=(id,k,extra,i)=>({id,cat:"effect",st:"ok",op:"x35",params:Object.assign({k},extra||{},{i})});

/* ---- grupa 5: tarcza na turę rywala z filtrem atakującego → shield{kind} (fx.shield starego toru: {a1:1,T:T+1,kind}) ---- */
const SH_KIND={abil:/prevent all damage done to this Pokémon by attacks from Pokémon that have an Ability/i,evo:/prevent all damage done to this Pokémon by attacks from Evolution Pokémon/i,basic:/prevent all damage done to this Pokémon by attacks from Basic Pokémon/i};
function fuseShield(c,eff){ if(eff.kind!=="attack"||!c) return null; const ix=index(eff), ls=eff.nodes.filter(n=>n.op==="lasting"&&n.cat==="effect"); if(ls.length!==1) return null; const l=ls[0], q=P(l);
  if(!(q.window==="opp_next_turn"&&q.from==="now"&&q.until==="opp_turn_end"&&q.bind==="this_instance"&&keysIn(q,["window","from","until","bind"]))) return null;
  const nx=ix.out[l.id+"|flow"]||[]; if(nx.length!==1||Object.keys(ix.out).some(k=>k.indexOf(l.id+"|")===0&&k!==l.id+"|flow")) return null;
  let g=null, pd=ix.by[nx[0]]; if(pd&&pd.cat==="if"&&pd.op==="gate"){ g=pd; const th=ix.out[g.id+"|then"]||[]; if(th.length!==1||Object.keys(ix.out).some(k=>k.indexOf(g.id+"|")===0&&k!==g.id+"|then")) return null; pd=ix.by[th[0]]; }
  if(!pd||pd.op!=="prevent_damage"||pd.cat!=="effect"||Object.keys(ix.out).some(k=>k.indexOf(pd.id+"|")===0)) return null; const pq=P(pd);
  if(pq.tgt!=="this"||!keysIn(pq,["source","tgt","i"])||!pq.source||pq.source.owner!=="opp") return null;
  let kind=null;
  if(!g){ if(keysIn(pq.source,["owner","has_ability","from"])&&pq.source.has_ability===true&&pq.source.from==="attacks") kind="abil"; }
  else { const gg=P(g).g; if(!keysIn(pq.source,["owner","from"])||pq.source.from!=="attacks"||!gg||!keysIn(gg,["subject","predicate"])||gg.subject!=="attacker") return null; kind=gg.predicate==="is_evolution"?"evo":gg.predicate==="is_basic"?"basic":null; }
  if(!kind||!SH_KIND[kind].test(cardTxt(c))) return null;
  const drop=new Set([pd.id].concat(g?[g.id]:[]));
  return rep(eff,eff.nodes.filter(n=>!drop.has(n.id)).map(n=>n.id===l.id?{id:l.id,cat:"effect",st:n.st||"ok",x:n.x,y:n.y,op:"shield",params:{who:"self",turn:"opp_next",kind,i:pq.i}}:n),(eff.edges||[]).filter(e=>!drop.has(e.from)&&!drop.has(e.to))); }

/* ---- grupa 3: odrzucanie – Xerosic (xerDo), Hand Trimmer (trimDo) ---- */
function fuseHandTrim(c,eff){ const S=c&&c._S; if(eff.kind!=="trainer"||!S) return null;
  if(keysS(S,["xer"])&&Number.isInteger(S.xer)){ const N=S.xer;
    const want=W({n:[["trigger","onPlay",{}],["if","gate",{g:{subject:"opp_player",predicate:"cmp",var:"hand_size",op:">",value:N}}],["effect","discard",{what:"card_from_hand",n:"hand_size - "+N,tgt:"opp_player"}]],e:[[0,"flow",1],[1,"then",2]],req:null,rs:0});
    if(!sameSig(eff,want)) return null;
    return rep(eff,[eff.nodes[0],x35(eff.nodes[2].id,"xer",{n:N},P(eff.nodes[2]).i)],[{from:eff.nodes[0].id,out:"flow",to:eff.nodes[2].id}]); }
  if(keysS(S,["trim"])&&Number.isInteger(S.trim)){ const N=S.trim, gt=who=>({subject:who,predicate:"cmp",var:"hand_size",op:">",value:N}), dc=who=>({what:"card_from_hand",n:"hand_size - "+N,tgt:who});
    const want=W({n:[["trigger","onPlay",{}],["if","gate",{g:gt("opp_player")}],["effect","discard",dc("opp_player")],["if","gate",{g:gt("own_player")}],["effect","discard",dc("own_player")]],e:[[0,"flow",1],[1,"then",2],[1,"flow",3],[3,"then",4]],req:null,rs:0});
    if(!sameSig(eff,want)) return null;
    return rep(eff,[eff.nodes[0],x35(eff.nodes[2].id,"trim",{n:N},P(eff.nodes[2]).i)],[{from:eff.nodes[0].id,out:"flow",to:eff.nodes[2].id}]); }
  return null; }
/* porównanie sygnatur po normalizacji (węzły: [cat,op,params]; wzorzec zapisany jako [cat,op,params]) */
function sameSig(eff,want){ return sig(eff)===want; }

/* ---- grupa 3: Morty's Conviction – koszt (odrzuć 1) i did zostają we flow, draw_v11{bench_count rywala} → drawEff(oppB) starego toru ---- */
function fuseMorty(c,eff){ const S=c&&c._S; if(eff.kind!=="trainer"||!S||!keysS(S,["draw","morty"])||S.morty!==1||!S.draw||S.draw.mode!=="oppB"||S.draw.n!==0) return null;
  const want=W({n:[["trigger","onPlay",{}],["cost","discard_hand",{n:1}],["if","did",{}],["effect","draw_v11",{n:1,scale:{per:"bench_count",subject:"opp_player"},tgt:"own_player"}]],e:[[0,"flow",1],[1,"flow",2],[2,"then",3]],req:reqH(2)});
  if(sig(eff)!==want) return null;   /* requires: szkic „≥2 z kartą” = silnik „≥1 poza kartą” (stary tor: S.morty wymaga ≥1 innej karty) */
  return Object.assign({},eff,{nodes:[eff.nodes[0],x35(eff.nodes[3].id,"morty",{},P(eff.nodes[3]).i)],edges:[{from:eff.nodes[0].id,out:"flow",to:eff.nodes[3].id}],requires:reqH(1)}); }

/* ---- grupa 1: wyszukiwanie ---- */
const WANT=(n,e,req)=>J({n,e:e.slice().sort((a,b)=>J(a)<J(b)?-1:1),req:req||null,rs:0});
const CH=f=>["effect","choose_cards",{who:"me",zone:"deck",filter:f,min:0,max:1,out:"sel"}], MV=["effect","move_card",{to:"hand"}], SHF=["effect","shuffle_deck",{who:"me"}];
/* Ultra Ball / Canari: koszt → did → wyszukanie → tasowanie. Zmiany: (1) tasowanie przeniesione do gałęzi `then` (koszt zawsze opłacony: requires); (2) koszt = x35 dcost (bot: discardHandCost starego toru, człowiek: jak discard_hand);
   (3) filtr „pokemon” → „Pokémon” (wybór bota przez selekcję fetchP, jak w 3.1); (4) requires: szkic liczy rękę Z zagrywaną kartą (N = koszt+1), silnik BEZ niej (flow-cf11-req) ⇒ wartość = koszt (tekst: „discard N other cards”). */
function fuseSearchCost(c,eff){ const S=c&&c._S; if(eff.kind!=="trainer"||!S||c.sub!=="Item"||   /* Supporter (Canari): stary tor dopuszcza zagranie bez kart do odrzucenia i bot nie płaci kosztu bez trafień – zostaje stary tor */ !keysS(S,["search"])||!S.search||!Number.isInteger(S.search.cost)||S.search.cost<1) return null;
  const n=eff.nodes, N=S.search.cost; if(n.length!==6||n[3].op!=="choose_cards") return null; const q3=P(n[3]); if(!(q3.who==="me"&&q3.zone==="deck"&&q3.min===0&&q3.out==="sel"&&q3.max===S.search.n&&typeof q3.filter==="string")) return null;
  const q3c=Object.assign({},q3); delete q3c.i; const rq=Object.assign({},eff.requires||{}); const rqs=eff.requires; if(!rqs||J(rqs)!==J(reqH(N+1))) return null;
  const want=W({n:[["trigger","onPlay",{}],["cost","discard_hand",{n:N}],["if","did",{}],["effect","choose_cards",q3c],MV,SHF],e:[[0,"flow",1],[1,"flow",2],[2,"then",3],[3,"flow",4],[2,"flow",5]],req:reqH(N+1)});
  if(sig(eff)!==want) return null;
  const nn=n.map((x,k)=>k===1?{id:x.id,cat:"cost",st:x.st||"ok",x:x.x,y:x.y,op:"x35",params:{k:"dcost",n:N,i:P(x).i}}:k===3&&q3.filter==="pokemon"?Object.assign({},x,{params:Object.assign({},q3,{filter:"Pokémon"})}):x);
  return Object.assign({},eff,{nodes:nn,requires:reqH(N),edges:eff.edges.filter(e=>!(e.from===n[2].id&&e.to===n[5].id&&e.out==="flow")).concat([{from:n[4].id,out:"flow",to:n[5].id}])}); }

/* ---- grupa 2: Energy Recycler – shuffle_into_deck{discard → talia, Basic Energy, do N} ⇒ x35 reshuf (człowiek: pick jak stary tor; bot: selekcja lambdy xItemPlan) ---- */
function fuseReshuf(c,eff){ const S=c&&c._S; if(eff.kind!=="trainer"||!S||!keysS(S,["reshuf"])||!S.reshuf||S.reshuf.e!==true||!Number.isInteger(S.reshuf.n)) return null;
  const want=W({n:[["trigger","onPlay",{}],["effect","shuffle_into_deck",{from:"discard",what:"discard",n:S.reshuf.n,up_to:true,filter:"Basic Energy",tgt:"own_player"}]],e:[[0,"flow",1]]});
  if(sig(eff)!==want) return null; return rep(eff,[eff.nodes[0],x35(eff.nodes[1].id,"reshuf",{n:S.reshuf.n},P(eff.nodes[1]).i)],eff.edges); }

/* ---- grupa 2: Night Stretcher (Item) – move_cards{discard → ręka, Pokémon lub Basic Energy, 1} ⇒ x35 recov (człowiek: pick jak stary tor; bot: selekcja gałęzi Itemów starego toru). Lana's Aid / Tarragon: stary tor człowieka ignoruje „bez Rule Box”/typ ⇒ fallback. ---- */
function fuseRecover(c,eff){ const S=c&&c._S; if(eff.kind!=="trainer"||c.sub!=="Item"||!S||!keysS(S,["recover"])) return null; const R=S.recover;
  if(!R||R.n!==1||R.p!==true||R.e!==true||R.noRB||R.type||R.s||Object.keys(R).some(k=>!["n","p","e","noRB","type"].includes(k))) return null;
  const want=W({n:[["trigger","onPlay",{}],["effect","move_cards",{from:"discard",to:"hand",n:1,filter:"Pokémon or Basic Energy",tgt:"own_player"}]],e:[[0,"flow",1]]});
  if(sig(eff)!==want) return null; return rep(eff,[eff.nodes[0],x35(eff.nodes[1].id,"recov",{n:1},P(eff.nodes[1]).i)],eff.edges); }

/* ---- grupa 6: premia do obrażeń na tę turę (Premium Power Pro, Gladion's Final Battle): lasting{turn_end} + bramka atakującego + damage_plus ⇒ x35 buff (addBuff starego toru: p.buff{T,L}) ---- */
const TNAME={F:"Fighting",R:"Fire",W:"Water",G:"Grass",L:"Lightning",P:"Psychic",D:"Darkness",M:"Metal",N:"Dragon"};
function fuseBuff(c,eff){ const S=c&&c._S; if(eff.kind!=="trainer"||!S||!S.buff||Object.keys(S).some(k=>k!=="buff"&&k!=="last")) return null; const B=S.buff;
  if(!Number.isInteger(B.n)||B.n<10||B.ex||Object.keys(B).some(k=>!["n","type","noRB","last","nm"].includes(k))) return null;
  let gate, rq=null; if(B.type&&!B.noRB){ const t=Object.keys(TNAME).find(k=>TNAME[k]===B.type); if(!t) return null; gate={subject:"attacker",predicate:"is_type",type:t}; } else if(!B.type&&B.noRB){ gate={op:"NOT",args:[{subject:"attacker",predicate:"has_rule_box"}]}; } else return null;
  if(B.last){ if(!S.last) return null; rq=eff.requires; if(!rq||rq.subject!=="own_hand"||rq.predicate!=="cmp"||rq.var!=="hand_size"||rq.op!=="=="||rq.value!==1) return null; } else if(S.last) return null;
  const want=W({n:[["trigger","onPlay",{}],["effect","lasting",{window:"until_end_of_turn",from:"now",until:"turn_end"}],["if","gate",{g:gate}],["effect","damage_plus",{n:B.n,tgt:"opp_active"}]],e:[[0,"flow",1],[1,"flow",2],[2,"then",3]],req:rq});
  if(sig(eff)!==want) return null; const d=eff.nodes[3];
  return Object.assign({},eff,{nodes:[eff.nodes[0],x35(d.id,"buff",{},P(d).i)],edges:[{from:eff.nodes[0].id,out:"flow",to:d.id}],requires:B.last?{subject:"own_hand",predicate:"cmp",var:"hand_size",op:"==",value:0}:eff.requires}); }

const FUSE=[fuseShield,fuseHandTrim,fuseMorty,fuseReshuf,fuseRecover,fuseBuff]   /* fuseSearchCost (Ultra Ball) wyłączona na prośbę koordynatora: badane osobno (partie botów różne mimo 50 ziaren) */;
function fuse(c,eff){ if(!eff||!Array.isArray(eff.nodes)||API.off) return eff; for(const f of FUSE){ let r=null; try{ r=f(c,eff); }catch(e){ r=null; } if(r) return r; } return eff; }
function compile(prev,c,eff,src){ return prev(c,fuse(c,eff),src); }
const API={off:false,fuse,compile,sig};
root.CF11T35=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxc35=fxCompile; fxCompile=function(c,eff,src){ return CF11T35.compile(fxc35,c,eff,src); }; }   /* 3.5a: fuzje kształtów v2 -> x35 / shield{kind} */
{ const sh35=FX_OPS.shield; FX_OPS.shield=(n,k)=>{ const q=n.params||{}; return sh35(n,k)||(k==="attack"&&q.who==="self"&&q.turn==="opp_next"&&["abil","evo","basic"].includes(q.kind)&&Object.keys(q).every(x=>["who","turn","kind","i"].includes(x))); }; }   /* 3.5a: tarcza z filtrem atakującego */
FX_OPS.x35=(n,k)=>{ const q=n.params||{}; if(k!=="trainer"||!Number.isInteger(q.i)) return false; if(q.k==="xer"||q.k==="trim") return Number.isInteger(q.n)&&q.n>=1&&q.n<=20&&Object.keys(q).every(x=>["k","n","i"].includes(x)); if(q.k==="buff") return Object.keys(q).every(x=>["k","i"].includes(x)); if(q.k==="recov") return q.n===1&&Object.keys(q).every(x=>["k","n","i"].includes(x)); if(q.k==="reshuf") return Number.isInteger(q.n)&&q.n>=1&&q.n<=10&&Object.keys(q).every(x=>["k","n","i"].includes(x)); if(q.k==="morty") return k==="trainer"&&Object.keys(q).every(x=>["k","i"].includes(x)); if(q.k==="dcost") return Number.isInteger(q.n)&&q.n>=1&&q.n<=5&&Object.keys(q).every(x=>["k","n","i"].includes(x)); return false; };   /* 3.5a */
window.CF11E.DID_SRC.add("x35");   /* 3.5a: x35 dcost jest źródłem did (RES_OK podpięte w silniku) */
/* flow-cf11-35-end */
