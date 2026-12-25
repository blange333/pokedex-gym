/* flow-cf11-44-start */
/* CardFlow 1.1g – Fala 4.4 (Fala 2 kart: Energia): ataki dokładających/przenoszących Energię, blokowane przez adapter, wykonywane przez kopie gałęzi STAREGO toru (blok x44).
   Dwie warstwy: ok(x,kind) – adapter (v2: dokładny tekst zdań i kształt efektów), fuse(c,eff) – silnik (węzły adaptera -> x44 tylko gdy atkFx(atak) ma DOKŁADNIE ten fx i węzły mają dokładnie ten kształt).
   Dopasowanie ścisłe: nieznane pole = brak fuzji = stary parser/fallback. Decyzje człowieka/bota i losowania zostają w kopii gałęzi (ta sama liczba losowań RNG). */
(function(root){
"use strict";
const J=JSON.stringify, P=n=>n.params||{}, keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k));
const SYM={Grass:"G",Fire:"R",Water:"W",Lightning:"L",Psychic:"P",Fighting:"F",Darkness:"D",Metal:"M",Dragon:"N",Colorless:"C"};
const x44=(id,k,extra,i)=>({id,cat:"effect",st:"ok",op:"x44",params:Object.assign({k},extra||{},{i})});
const rep=(eff,nodes,edges)=>Object.assign({},eff,{nodes,edges});
const edgesOf=eff=>(eff.edges||[]).map(e=>e.from+"|"+e.out+">"+e.to).sort().join(",");
const sameTxt=(x,arr)=>{ const S=(x.sentences||[]).map(String); return S.length===arr.length&&S.every((s,i)=>arr[i] instanceof RegExp?arr[i].test(s):arr[i]===s); };
const plain=x=>!x.flip&&!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"]);
const isDid=n=>n.cat==="if"&&n.op==="did";
/* oczekiwane krawędzie dla ciągu węzłów: did -> then:+1, flow:+2; węzeł tuż po did nie ma wyjścia; reszta flow:+1 */
function chainEdges(N){ const E=[]; for(let k=0;k<N.length;k++){ const n=N[k];
  if(isDid(n)){ if(N[k+1]) E.push(n.id+"|then>"+N[k+1].id); if(N[k+2]) E.push(n.id+"|flow>"+N[k+2].id); }
  else if(k>0&&isDid(N[k-1])){ /* cel gałęzi then – brak wyjścia */ }
  else if(N[k+1]) E.push(n.id+"|flow>"+N[k+1].id); }
  return E.sort().join(","); }
/* ---- teksty (adapter): dokładne zdania kształtów ---- */
const TY="(?:[A-Z] )?", RE_DECK=[/^Search your deck for (?:an? Basic (?:[A-Z] )?Energy card|up to \d+ Basic (?:[A-Z] )?Energy cards(?: and up to \d+ Basic [A-Z] Energy cards)?) and attach (?:it|them) to (?:this Pokémon|1 of your Pokémon|your Pokémon in any way you like|your Benched Pokémon in any way you like)\.$/,/^Then, shuffle your deck\.$/];
const RE_HARV=[/^Attach (?:an Energy card|a Basic [A-Z] Energy card|up to \d+ Basic [A-Z] Energy cards) from your discard pile to this Pokémon\.$/];
const RE_ACC1=["Attach a Basic Energy card from your discard pile to 1 of your Benched Pokémon."];
const RE_EMOVE=[/^Move (?:an|\d+) Energy from this Pokémon to 1 of your Benched Pokémon\.$/], RE_HURR=["Move a Basic Energy from this Pokémon to 1 of your Benched Pokémon."], RE_MV1=[/^Move an? [A-Z] Energy from this Pokémon to 1 of your Benched Pokémon\.$/], RE_SUNNY=["Move all Energy from this Pokémon to 1 of your Benched Pokémon."];
const RE_HAND=["Attach a Basic Energy card from your hand to this Pokémon."], RE_LUCKY=["Attach a Basic Energy card from your hand to 1 of your Pokémon."];
const okAtk=(x,kind)=>kind==="attack"&&plain(x)&&!x.condition&&Array.isArray(x.effects);
const okDeck=(x,kind)=>{ if(!okAtk(x,kind)||!(x.sentences||[]).length) return false; const S=(x.sentences||[]).map(String); if(S.length!==2||!RE_DECK[0].test(S[0])||!RE_DECK[1].test(S[1])) return false;
  const A=x.effects.map(e=>e.action); return A.length>=3&&A[A.length-1]==="shuffle_deck"&&A.slice(0,-1).every(a=>a==="search_deck"||a==="energy_attach")&&A.includes("search_deck")&&A.includes("energy_attach"); };
const one=(x,kind,re,act)=>okAtk(x,kind)&&sameTxt(x,re)&&x.effects.length===1&&x.effects[0].action===act;
const OKS=[okDeck,(x,k)=>one(x,k,RE_HARV,"energy_attach"),(x,k)=>one(x,k,RE_ACC1,"energy_attach"),(x,k)=>one(x,k,RE_EMOVE,"energy_move"),(x,k)=>one(x,k,RE_HURR,"energy_move"),(x,k)=>one(x,k,RE_MV1,"energy_move"),(x,k)=>one(x,k,RE_SUNNY,"energy_move"),(x,k)=>one(x,k,RE_HAND,"energy_attach"),(x,k)=>one(x,k,RE_LUCKY,"energy_attach")];
/* ---- silnik: baza ataku [trigger][damage?] + reszta ---- */
function base(eff){ if(eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.requires||(eff.restrictions||[]).length) return null; const N=eff.nodes, t=N[0]; if(!(t&&t.cat==="trigger"&&t.op==="onAttack")) return null;
  const hasD=!!(N[1]&&N[1].cat==="effect"&&N[1].op==="damage"); return {head:N.slice(0,hasD?2:1),rest:N.slice(hasD?2:1),N}; }
const filt=ty=>ty?"Basic {"+SYM[ty]+"} Energy":"Basic Energy";
function famDeck(rest,fx){ const D=fx.deckAtt; if(!D||!keysIn(fx,["deckAtt"])||!keysIn(D,["L","bench","self"])||typeof D.bench!=="boolean"||typeof D.self!=="boolean"||!Array.isArray(D.L)||D.L.length<1||D.L.length>2) return null;
  for(const l of D.L){ if(!keysIn(l,["n","ty"])||!Number.isInteger(l.n)||l.n<1||l.n>4||typeof l.ty!=="string"||(l.ty&&!SYM[l.ty])) return null; } if(D.self&&D.bench) return null;
  const c0=rest[0]; if(!c0||c0.op!=="choose_cards") return null; const mn=P(c0).min; if(mn!==0&&mn!==1) return null; if(D.L.length===2&&mn!==0) return null; if(mn===1&&D.L[0].n!==1) return null;
  const ops=[]; D.L.forEach(()=>ops.push("choose_cards","move_card")); if(D.L.length===1){ if(isDid(rest[2])) ops.push("did"); ops.push("energy_attach"); } else ops.push("did","energy_attach","did","energy_attach"); ops.push("shuffle_deck");
  if(rest.length!==ops.length||!rest.every((n,i)=>(ops[i]==="did"?isDid(n):(n.cat==="effect"&&n.op===ops[i])))) return null;
  let I=0, dids=0; for(let j=0;j<D.L.length;j++){ const l=D.L[j], ch=rest[2*j], mv=rest[2*j+1];
    if(J(P(ch))!==J({who:"me",zone:"deck",filter:l.ty?filt(l.ty):"basicE",min:mn,max:l.n,out:"sel",i:j})) return null;
    if(J(P(mv))!==J({ref:"$sel",to:"chosen_card",i:j})) return null; }
  const aTg=(n,l,j)=>{ const q=P(n), up=l.n>1; if(D.self){ if(J(q)!==J(Object.assign({from:"chosen_card",n:l.n},up?{up_to:true}:{},D.L.length===2?{filter:filt(l.ty)}:{},{tgt:"this",i:j}))) return false; return true; }
    if(D.bench){ return J(q)===J(Object.assign({players:"own",zone:"bench",from:"chosen_card",n:l.n},up?{up_to:true}:{},D.L.length===2?{filter:filt(l.ty)}:{},{tgt:"each_mine",i:j})); }
    if(l.n===1&&D.L.length===1) return J(q)===J(Object.assign({owner:"own",from:"chosen_card",n:1,count:1},{tgt:"chosen",i:j}))||J(q)===J({owner:"own",from:"chosen_card",n:1,tgt:"chosen",i:j});
    if(l.n>=2||D.L.length===2) return J(q)===J(Object.assign({players:"own",from:"chosen_card",n:l.n},up?{up_to:true}:{},D.L.length===2?{filter:filt(l.ty)}:{},{tgt:"each_mine",i:j})); return false; };
  if(D.L.length===1){ const ai=rest.findIndex(n=>n.op==="energy_attach"); if(!aTg(rest[ai],D.L[0],1)) return null; if(isDid(rest[ai-1])&&J(P(rest[ai-1]))!==J({ref:0,src:"v2"})) return null; if(J(P(rest[rest.length-1]))!==J({who:"me",i:2})) return null; }
  else { if(!aTg(rest[5],D.L[0],2)||!aTg(rest[7],D.L[1],3)) return null; if(J(P(rest[4]))!==J({ref:0,src:"v2"})||J(P(rest[6]))!==J({ref:1,src:"v2"})||J(P(rest[8]))!==J({who:"me",i:4})) return null; }
  return {k:"deckAtt",D:JSON.parse(J(D)),i:0}; }
function famHarv(rest,fx){ if(!keysIn(fx,["harv","harvN"])||typeof fx.harv!=="string"||fx.harv==="") return null; const N=fx.harvN==null?1:fx.harvN; if(!Number.isInteger(N)||N<1||N>3) return null; if(fx.harv!=="any"&&!SYM[fx.harv]) return null;
  if(rest.length!==1||rest[0].op!=="energy_attach") return null; const want=Object.assign({from:"discard",n:N},N>1?{up_to:true}:{},{filter:fx.harv==="any"?"Energy":filt(fx.harv),tgt:"this",i:P(rest[0]).i});
  if(J(P(rest[0]))!==J(want)) return null; return {k:"harv",harv:fx.harv,harvN:N,i:P(rest[0]).i}; }
function famAcc(rest,fx){ const A=fx.acc; if(!keysIn(fx,["acc"])||!A||!keysIn(A,["n","type","from","bench"])||A.n!==1||A.type!==""||A.from!=="discard"||A.bench!==true) return null; if(rest.length!==1||rest[0].op!=="energy_attach") return null;
  if(J(P(rest[0]))!==J({from:"discard",n:1,scope:"chosen",count:1,filter:"Basic Energy",tgt:"my_bench_any",i:P(rest[0]).i})) return null; return {k:"acc1",i:P(rest[0]).i}; }
const mvNode=(extra,i)=>J(Object.assign({scope:"chosen",from:"attached"},extra.pre||{},{count:1,tgt:"my_bench_any",i}));
function famMove(rest,fx){ if(rest.length!==1||rest[0].op!=="energy_move") return null; const q=P(rest[0]), i=q.i;
  if(keysIn(fx,["eMove"])&&Number.isInteger(fx.eMove)&&fx.eMove>=1&&fx.eMove<=3){ if(J(q)!==J({scope:"chosen",from:"attached",n:fx.eMove,count:1,tgt:"my_bench_any",i})) return null; return {k:"eMove",n:fx.eMove,i}; }
  if(keysIn(fx,["hurr"])&&fx.hurr===1){ if(J(q)!==J({scope:"chosen",from:"attached",n:1,filter:"Basic Energy",count:1,tgt:"my_bench_any",i})) return null; return {k:"hurr",i}; }
  if(keysIn(fx,["mvE1"])&&SYM[fx.mvE1]){ if(J(q)!==J({scope:"chosen",from:"attached",n:1,filter:"{"+SYM[fx.mvE1]+"} Energy",count:1,tgt:"my_bench_any",i})) return null; return {k:"mvE1",ty:fx.mvE1,i}; }
  if(keysIn(fx,["sunnyA"])&&fx.sunnyA===1){ if(J(q)!==J({scope:"chosen",from:"attached",all:true,count:1,tgt:"my_bench_any",i})) return null; return {k:"sunnyA",i}; } return null; }
function famHand(rest,fx){ if(rest.length!==1||rest[0].op!=="energy_attach") return null; const q=P(rest[0]), i=q.i;
  if(keysIn(fx,["handAtt"])&&fx.handAtt===1){ if(J(q)!==J({from:"hand",n:1,filter:"Basic Energy",tgt:"this",i})) return null; return {k:"handAtt",i}; }
  if(keysIn(fx,["luckyA"])&&fx.luckyA===1){ if(J(q)!==J({from:"hand",n:1,count:1,filter:"Basic Energy",owner:"own",tgt:"chosen",i})) return null; return {k:"luckyA",i}; } return null; }
const FAMS=[famDeck,famHarv,famAcc,famMove,famHand];
function fuse(c,eff){ if(API.off||!c||!eff||!root.CF11T44_fxOf) return eff; const B=base(eff); if(!B||!B.rest.length||typeof eff.name!=="string") return eff;
  const a=(c.at||[]).find(z=>z&&z.n===eff.name); if(!a) return eff; let fx=null; try{ fx=JSON.parse(J(root.CF11T44_fxOf(a))); }catch(e){ return eff; } if(!fx||typeof fx!=="object") return eff;
  for(const F of FAMS){ let r=null; try{ r=F(B.rest,fx); }catch(e){ r=null; } if(!r) continue;
    const ex=Object.assign({},r); delete ex.k; delete ex.i; const nd=x44(B.rest[B.rest.length-1].id,r.k,ex,r.i);
    if(edgesOf(eff)!==chainEdges(B.N)) return eff;   /* krawędzie muszą być dokładnie wzorcowe */
    const nodes=B.head.concat([nd]), edges=[]; for(let k=0;k<nodes.length-1;k++) edges.push({from:nodes[k].id,out:"flow",to:nodes[k+1].id});
    return rep(eff,nodes,edges); }
  return eff; }
function ok(x,kind){ if(API.off||!x||!Array.isArray(x.effects)) return false; for(const f of OKS){ let r=false; try{ r=f(x,kind); }catch(e){ r=false; } if(r) return true; } return false; }
function compile(prev,c,eff,src){ return prev(c,fuse(c,eff),src); }
const API={off:false,ok,fuse,compile};
root.CF11T44=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
CF11T44_fxOf=a=>atkFx(a);   /* 4.4: fx starego toru ataku (kopia JSON w fuse) */
{ const fxc44=fxCompile; fxCompile=function(c,eff,src){ return CF11T44.compile(fxc44,c,eff,src); }; }   /* 4.4: fuzje kształtów v2 -> x44 */
FX_OPS.x44=(n,k)=>{ const q=n.params||{}; if(k!=="attack"||!Number.isInteger(q.i)) return false; const K=a=>Object.keys(q).every(x=>["k","i"].concat(a).includes(x)); const TYS=["Grass","Fire","Water","Lightning","Psychic","Fighting","Darkness","Metal","Dragon"];
  switch(q.k){
    case "deckAtt": { const D=q.D; if(!K(["D"])||!D||!Object.keys(D).every(x=>["L","bench","self"].includes(x))||typeof D.bench!=="boolean"||typeof D.self!=="boolean"||D.self&&D.bench||!Array.isArray(D.L)||D.L.length<1||D.L.length>2) return false; return D.L.every(l=>l&&Object.keys(l).every(x=>["n","ty"].includes(x))&&Number.isInteger(l.n)&&l.n>=1&&l.n<=4&&typeof l.ty==="string"&&(!l.ty||TYS.includes(l.ty))); }
    case "harv": return K(["harv","harvN"])&&typeof q.harv==="string"&&(q.harv==="any"||TYS.includes(q.harv))&&Number.isInteger(q.harvN)&&q.harvN>=1&&q.harvN<=3;
    case "acc1": case "hurr": case "sunnyA": case "handAtt": case "luckyA": return K([]);
    case "eMove": return K(["n"])&&Number.isInteger(q.n)&&q.n>=1&&q.n<=3;
    case "mvE1": return K(["ty"])&&TYS.includes(q.ty);
  } return false; };
/* flow-cf11-44-end */
