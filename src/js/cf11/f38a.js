/* flow-cf11-38a-start */
/* CardFlow 1.1g – Fala 3.8a: efekty blokowane przez adapter, wykonywane przez kopie gałęzi STAREGO toru (blok x38).
   Dwie warstwy o tych samych kształtach: ok(x,kind) – adapter (v2, zdejmuje blokery TYLKO dla dokładnych kształtów i tekstów), fuse(c,eff) – silnik (węzły adaptera → x38).
   Dopasowanie ścisłe (keysIn + tekst karty): nieznane pole = brak fuzji = stary parser. Decyzje człowieka/bota i losowania zostają w funkcjach starego toru. */
(function(root){
"use strict";
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const J=JSON.stringify, P=n=>n.params||{}, keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k)), cardTxt=c=>{ try{ return J(c); }catch(e){ return ""; } };
const x38=(id,k,extra,i)=>({id,cat:"effect",st:"ok",op:"x38",params:Object.assign({k},extra||{},{i})});
const rep=(eff,nodes,edges)=>Object.assign({},eff,{nodes,edges});
const edgesOf=eff=>(eff.edges||[]).map(e=>e.from+"|"+e.out+">"+e.to).sort().join(",");
const sameTxt=(x,arr)=>{ const S=(x.sentences||[]).map(String); return S.length===arr.length&&S.every((s,i)=>arr[i] instanceof RegExp?arr[i].test(s):arr[i]===s); };
const plain=x=>!x.flip&&!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"]);
const E1=(x,n)=>(x.effects||[]).length===n;
/* ---- b2_20 Energy Switch (S.eswitch: człowiek pick+pickOne, bot – plan xItemPlan) ---- */
const okESw=(x,kind)=>{ if(kind!=="trainer"||!plain(x)||x.condition||!E1(x,1)||!sameTxt(x,["Move a Basic Energy from 1 of your Pokémon to another of your Pokémon."])) return false; const e=x.effects[0];
  return e.i===0&&e.target==="chosen"&&e.owner==="own"&&e.action==="energy_move"&&e.from==="in_play"&&e.to==="in_play"&&e.n===1&&e.filter==="Basic Energy"&&keysIn(e,["i","sentence","target","owner","action","from","to","n","filter","notes"]); };
function fuseESw(c,eff){ if(eff.kind!=="trainer"||!c||!c._S||!c._S.eswitch||!Array.isArray(eff.nodes)||eff.nodes.length!==2||eff.requires||(eff.restrictions||[]).length) return null; const [t,m]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onPlay"&&m.op==="energy_move")||edgesOf(eff)!==t.id+"|flow>"+m.id) return null;
  if(J(P(m))!==J({owner:"own",from:"in_play",to:"in_play",n:1,filter:"Basic Energy",tgt:"chosen",i:0})||cardTxt(c).indexOf("Move a Basic Energy from 1 of your Pokémon to another of your Pokémon.")<0) return null;
  return rep(eff,[t,x38(m.id,"eswitch",{},0)],[{from:t.id,out:"flow",to:m.id}]); }
/* ---- S169 Rocket Mirror (fx.mvC: {tr:true,any:false}) ---- */
const okMvC=(x,kind)=>{ if(kind!=="attack"||!plain(x)||x.condition||!E1(x,1)||!sameTxt(x,["Move all damage counters from 1 of your Benched Team Rocket's Pokémon to your opponent's Active Pokémon."])) return false; const e=x.effects[0];
  return e.i===0&&e.target==="opp_active"&&e.action==="move_counters"&&e.from==="bench"&&e.to==="active"&&e.all===true&&e.filter==="Team Rocket's Pokemon"&&keysIn(e,["i","sentence","target","action","from","to","all","filter","notes"]); };
function fuseMvC(c,eff){ if(eff.kind!=="attack"||!c||!Array.isArray(eff.nodes)||eff.nodes.length!==2||eff.requires||(eff.restrictions||[]).length) return null; const [t,m]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onAttack"&&m.op==="move_counters")||edgesOf(eff)!==t.id+"|flow>"+m.id) return null;
  if(J(P(m))!==J({from:"bench",to:"active",all:true,filter:"Team Rocket's Pokemon",tgt:"opp_active",i:0})||cardTxt(c).indexOf("Move all damage counters from 1 of your Benched Team Rocket's Pokémon to your opponent's Active Pokémon.")<0) return null;
  return rep(eff,[t,x38(m.id,"mvC",{},0)],[{from:t.id,out:"flow",to:m.id}]); }
const FUSE=[fuseESw,fuseMvC];
const OKS=[okESw,okMvC];
function ok(x,kind){ if(API.off||!x||!Array.isArray(x.effects)) return false; for(const f of OKS){ let r=false; try{ r=f(x,kind); }catch(e){ r=false; } if(r) return true; } return false; }
function fuse(c,eff){ if(!eff||!Array.isArray(eff.nodes)||API.off) return eff; for(const f of FUSE){ let r=null; try{ r=f(c,eff); }catch(e){ r=null; } if(r) return r; } return eff; }
function compile(prev,c,eff,src){ return prev(c,fuse(c,eff),src); }
const API={off:false,ok,fuse,compile};
root.CF11T38A=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxc38=fxCompile; fxCompile=function(c,eff,src){ return CF11T38A.compile(fxc38,c,eff,src); }; }   /* 3.8a: fuzje kształtów v2 -> x38 */
CF11T32B.teraOn=true;   /* 3.8a: S16 Glass Trumpet – wymaga Pokémona Tera (tekst karty; stary tor: trOk/trumpetTg A.tera) */
FX_OPS.x38=(n,k)=>{ const q=n.params||{}; if(!Number.isInteger(q.i)) return false; const K=(a,t)=>Object.keys(q).every(x=>a.includes(x))&&t===k;
  switch(q.k){
    case "eswitch": return K(["k","i"],"trainer");
    case "mvC": return K(["k","i"],"attack");
  } return false; };
/* flow-cf11-38a-end */
