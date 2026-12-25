/* flow-cf11-40-start */
/* CardFlow 1.1g – Fala 4.0 (3.10): efekty blokowane przez adapter, wykonywane przez kopie gałęzi STAREGO toru (blok x40 oraz damage_plus z flagą o40).
   Dwie warstwy o tych samych kształtach: ok(x,kind) – adapter (v2), fuse(c,eff) – silnik (węzły adaptera → x40). Dopasowanie ścisłe (keysIn + tekst karty): nieznane pole = brak fuzji = stary parser. */
(function(root){
"use strict";
const J=JSON.stringify, P=n=>n.params||{}, keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k)), cardTxt=c=>{ try{ return J(c); }catch(e){ return ""; } };
const x40=(id,k,extra,i)=>({id,cat:"effect",st:"ok",op:"x40",params:Object.assign({k},extra||{},{i})});
const dp40=(id,o40,extra,i)=>({id,cat:"effect",st:"ok",op:"damage_plus",params:Object.assign({},extra||{},{tgt:"opp_active",o40,i})});
const rep=(eff,nodes,edges)=>Object.assign({},eff,{nodes,edges});
const edgesOf=eff=>(eff.edges||[]).map(e=>e.from+"|"+e.out+">"+e.to).sort().join(",");
const sameTxt=(x,arr)=>{ const S=(x.sentences||[]).map(String); return S.length===arr.length&&S.every((s,i)=>arr[i] instanceof RegExp?arr[i].test(s):arr[i]===s); };
const plain=x=>!x.flip&&!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"]);
const E1=(x,n)=>(x.effects||[]).length===n;
const atkNodes=(eff,n)=>eff.kind==="attack"&&Array.isArray(eff.nodes)&&eff.nodes.length===n&&!eff.requires&&!(eff.restrictions||[]).length&&eff.nodes[0].cat==="trigger"&&eff.nodes[0].op==="onAttack";
/* ---- S176 Unown Mysterious Signal: „1 więcej Nagrody” – stary tor ustawia p.xPrize=T z tekstu ataku (przed obrażeniami); węzeł robi to samo (idempotentnie) ---- */
const RE_XP=/^If your opponent's Pokémon is Knocked Out by damage from this attack, take 1 more Prize card\.$/;
const okXPrize=(x,kind)=>{ if(kind!=="attack"||!plain(x)||x.condition||!E1(x,1)||!sameTxt(x,[RE_XP])) return false; const e=x.effects[0];
  return e.i===0&&e.target==="own_player"&&e.action==="prize_mod"&&e.n===1&&e.who==="own"&&J(e.condition)==='{"subject":"opp_active","predicate":"knocked_out_by_attack"}'&&keysIn(e,["i","sentence","target","action","n","who","condition","notes"]); };
function fuseXPrize(c,eff){ if(!c||!atkNodes(eff,4)) return null; const [t,d,g,pm]=eff.nodes;
  if(!(d.cat==="effect"&&d.op==="damage"&&g.cat==="if"&&g.op==="gate"&&pm.cat==="effect"&&pm.op==="prize_mod")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+d.id,d.id+"|flow>"+g.id,g.id+"|then>"+pm.id].sort().join(",")) return null;
  if(J(P(g).g)!=='{"subject":"opp_active","predicate":"knocked_out_by_attack"}'||!keysIn(P(g),["g","src","gid"])) return null;
  if(J(P(pm))!==J({n:1,who:"own",tgt:"own_player",i:0})) return null;
  if(cardTxt(c).indexOf("If your opponent's Pokémon is Knocked Out by damage from this attack, take 1 more Prize card.")<0) return null;
  const n=x40(pm.id,"xPrize",{},0); return rep(eff,[t,d,n],[{from:t.id,out:"flow",to:d.id},{from:d.id,out:"flow",to:n.id}]); }
/* ---- S111 Mega Lopunny Gale Thrust: +N, gdy Pokémon przeszedł z Ławki na Aktywne w tej turze (bonOk "fromBench": p.act===f&&p.actAtStart!==f) ---- */
const RE_FB=/^If this Pokémon moved from your Bench to the Active Spot this turn, this attack does (\d+) more damage\.$/;
const okFromBench=(x,kind)=>{ if(kind!=="attack"||!plain(x)||!E1(x,1)||!sameTxt(x,[RE_FB])) return false; const m=RE_FB.exec(x.sentences[0]), e=x.effects[0];
  return J(x.condition)==='{"subject":"this_pokemon","predicate":"entered_active_this_turn"}'&&e.i===0&&e.target==="opp_active"&&e.action==="damage"&&e.n===+m[1]&&e.op==="+"&&keysIn(e,["i","sentence","target","action","n","op"]); };
function fuseFromBench(c,eff){ if(!c||!atkNodes(eff,4)) return null; const [t,d,g,dp]=eff.nodes;
  if(!(d.cat==="effect"&&d.op==="damage"&&g.cat==="if"&&g.op==="gate"&&dp.cat==="effect"&&dp.op==="damage_plus")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+d.id,d.id+"|flow>"+g.id,g.id+"|then>"+dp.id].sort().join(",")) return null;
  if(J(P(g).g)!=='{"subject":"this_pokemon","predicate":"entered_active_this_turn"}'||!keysIn(P(g),["g","src","gid"])) return null;
  const q=P(dp); if(!(q.tgt==="opp_active"&&Number.isInteger(q.n)&&q.n>=10&&q.i===0&&keysIn(q,["n","tgt","i"]))) return null;
  if(cardTxt(c).indexOf("If this Pokémon moved from your Bench to the Active Spot this turn, this attack does "+q.n+" more damage.")<0) return null;
  const n=dp40(dp.id,"fromBench",{n:q.n},0); return rep(eff,[t,d,n],[{from:t.id,out:"flow",to:d.id},{from:d.id,out:"flow",to:n.id}]); }
/* ---- S134 Mega Absol Terminal Period: dokładnie N znaczników → KO (stary tor: fx.koSix w dmgOf0 = pozostałe PŻ, bez W/R) ---- */
const RE_KS=/^If your opponent's Active Pokémon has exactly (\d+) damage counters on it, that Pokémon is Knocked Out\.$/;
const okKoSix=(x,kind)=>{ if(kind!=="attack"||!plain(x)||!E1(x,1)||!sameTxt(x,[RE_KS])) return false; const m=RE_KS.exec(x.sentences[0]), e=x.effects[0], c=x.condition;
  return !!c&&c.subject==="opp_active"&&c.predicate==="cmp"&&c.var==="damage_counters"&&c.op==="=="&&c.value===+m[1]&&keysIn(c,["subject","predicate","var","op","value"])&&e.i===0&&e.target==="opp_active"&&e.action==="knock_out"&&keysIn(e,["i","sentence","target","action"]); };
function fuseKoSix(c,eff){ if(!c||!atkNodes(eff,3)) return null; const [t,g,k]=eff.nodes;
  if(!(g.cat==="if"&&g.op==="gate"&&k.cat==="effect"&&k.op==="knock_out")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+g.id,g.id+"|then>"+k.id].sort().join(",")) return null;
  const gg=P(g).g; if(!gg||!keysIn(P(g),["g","src","gid"])||!keysIn(gg,["subject","predicate","var","op","value"])||gg.subject!=="opp_active"||gg.predicate!=="cmp"||gg.var!=="damage_counters"||gg.op!=="=="||!Number.isInteger(gg.value)||gg.value<1||gg.value>20) return null;
  if(J(P(k))!==J({tgt:"opp_active",i:0})) return null;
  if(cardTxt(c).indexOf("If your opponent's Active Pokémon has exactly "+gg.value+" damage counters on it, that Pokémon is Knocked Out.")<0) return null;
  const n=dp40(k.id,"koSix",{n:gg.value},0); return rep(eff,[t,n],[{from:t.id,out:"flow",to:n.id}]); }
/* ---- S159 AZ's Tranquility: zamiana (człowiek: pick jak stary tor, bot: doSwitch starego toru) + azFx (leczenie ex) w LOKALNYM węźle x40 azSw; ogólny switch_self nietknięty ---- */
const okAz40=(x,kind)=>{ const A=root.CF11T37; return !!(A&&A.okAz&&A.okAz(x,kind)); };
function fuseAz40(c,eff){ const A=root.CF11T37; if(!A||!A.fuseAz) return null; const r=A.fuseAz(c,eff); if(!r||!Array.isArray(r.nodes)||r.nodes.length!==2) return null; const [t,sw]=r.nodes; if(!(t.op==="onPlay"&&sw.op==="switch_self"&&J(P(sw))===J({with:"my_bench:1",i:0}))) return null;
  const n=x40(sw.id,"azSw",{},0); return rep(eff,[t,n],[{from:t.id,out:"flow",to:n.id}]); }
/* S120: fuzja fuseMatcha z 3.6atk (x36 matcha) – patrz FUSE */
const fuseMatcha40=(c,eff)=>{ const A=root.CF11T36ATK; return A&&A.fuseMatcha?A.fuseMatcha(c,eff):null; };
const FUSE=[fuseXPrize,fuseFromBench,fuseKoSix,fuseAz40];   /* fuseMatcha40 (S120) wyłączona: człowiek 30/30 równoważny, ale bot starego toru nigdy nie wybiera Matcha Spin (atks() bez fx.matcha) – brak licznika efektu u bota = fallback do decyzji */
const OKS=[okXPrize,okFromBench,okKoSix,okAz40];
function ok(x,kind){ if(API.off||!x||!Array.isArray(x.effects)) return false; for(const f of OKS){ let r=false; try{ r=f(x,kind); }catch(e){ r=false; } if(r) return true; } return false; }
function fuse(c,eff){ if(!eff||!Array.isArray(eff.nodes)||API.off) return eff; for(const f of FUSE){ let r=null; try{ r=f(c,eff); }catch(e){ r=null; } if(r) return r; } return eff; }
function compile(prev,c,eff,src){ return prev(c,fuse(c,eff),src); }
const API={off:false,ok,fuse,compile,fuseMatcha40};
root.CF11T40=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxc40=fxCompile; fxCompile=function(c,eff,src){ return CF11T40.compile(fxc40,c,eff,src); }; }   /* 4.0: fuzje kształtów v2 -> x40 / damage_plus{o40} */
FX_OPS.x40=(n,k)=>{ const q=n.params||{}; if(!Number.isInteger(q.i)) return false; const K=(a,t)=>Object.keys(q).every(x=>a.includes(x))&&t===k;
  switch(q.k){
    case "xPrize": return K(["k","i"],"attack");
    case "azSw": return K(["k","i"],"trainer");
  } return false; };
{ const dpp40=FX_OPS.damage_plus; FX_OPS.damage_plus=(n,k)=>{ const q=n.params||{}; if(q.o40!==undefined) return k==="attack"&&q.tgt==="opp_active"&&Number.isInteger(q.i)&&((q.o40==="fromBench"&&Number.isInteger(q.n)&&q.n>=10&&Object.keys(q).every(x=>["n","tgt","i","o40"].includes(x)))||(q.o40==="koSix"&&Number.isInteger(q.n)&&q.n>=1&&q.n<=20&&Object.keys(q).every(x=>["n","tgt","i","o40"].includes(x)))); return dpp40(n,k); }; }   /* 4.0: premie z flagą o40 (fromBench, koSix) */
/* flow-cf11-40-end */
