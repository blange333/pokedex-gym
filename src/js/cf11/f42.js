/* flow-cf11-42-start */
/* CardFlow 1.1g – Fala 4.2 (noc 24/25.12): ataki z `discard` / gust wykonywane przez kopie gałęzi STAREGO toru (blok x42).
   Dwie warstwy o tych samych kształtach: ok(x,kind) – adapter (v2, zdejmuje blokery TYLKO dla dokładnych kształtów i tekstów), fuse(c,eff) – silnik (węzły adaptera → x42).
   Dopasowanie ścisłe (keysIn + tekst karty): nieznane pole = brak fuzji = stary parser. Rodziny (szablony Fali 2): eDisc, eDiscS, fireF, coinDiscN, gnaw, reap, stadDisc, mill, millSelf, drag. */
(function(root){
"use strict";
const J=JSON.stringify, P=n=>n.params||{}, keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k)), cardTxt=c=>{ try{ return J(c); }catch(e){ return ""; } };
const TN={F:"Fighting",R:"Fire",W:"Water",G:"Grass",L:"Lightning",P:"Psychic",D:"Darkness",M:"Metal",N:"Dragon"};
const x42=(id,k,extra,i)=>({id,cat:"effect",st:"ok",op:"x42",params:Object.assign({k},extra||{},{i})});
const dp42=(id,o42,i)=>({id,cat:"effect",st:"ok",op:"damage_plus",params:{tgt:"opp_active",o42,i}});   /* D-faza (przed obrażeniami): damage_plus z flagą o42 */
const edgesOf=eff=>(eff.edges||[]).map(e=>e.from+"|"+e.out+">"+e.to).sort().join(",");
const sameTxt=(x,arr)=>{ const S=(x.sentences||[]).map(String); return S.length===arr.length&&S.every((s,i)=>arr[i] instanceof RegExp?arr[i].test(s):arr[i]===s); };
const plain=x=>!x.flip&&!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"])&&!x.condition;
/* Rodziny: re = zdania szkicu (v2), v2e(e,m) = kształt efektów v2, node(q,m) = params węzła adaptera → {k,extra} lub null, txt(m)= tekst, który MUSI być na karcie (stary parser), pos = "after"|"before" */
const FAM=[];
const fam=o=>FAM.push(o);
const NOTES=["i","sentence","target","action","what","n","notes"];
const effKeys=(e,extra)=>keysIn(e,["i","sentence","target","action","what","n","timing","notes","filter","scale","count","scope","after"].concat(extra||[]));
/* T0034: Discard an Energy from opp Active (fx.eDisc) */
fam({k:"eDisc",pos:"after",re:[/^Discard an Energy from your opponent's Active Pokémon\.$/],v2e:e=>e.target==="opp_active"&&e.action==="discard"&&e.what==="energy"&&e.n===1&&keysIn(e,["i","sentence","target","action","what","n","notes"]),
  node:q=>q.what==="energy"&&q.n===1&&q.tgt==="opp_active"&&keysIn(q,["what","n","tgt","i"])?{}:null, txt:()=>"Discard an Energy from your opponent's Active Pokémon."});
/* T0101: Discard a Special Energy from opp Active (fx.eDiscS) */
fam({k:"eDiscS",pos:"after",re:[/^Discard a Special Energy from your opponent's Active Pokémon\.$/],v2e:e=>e.target==="opp_active"&&e.action==="discard"&&e.what==="special_energy"&&e.n===1&&keysIn(e,["i","sentence","target","action","what","n","notes"]),
  node:q=>q.what==="special_energy"&&q.n===1&&q.tgt==="opp_active"&&keysIn(q,["what","n","tgt","i"])?{}:null, txt:()=>"Discard a Special Energy from your opponent's Active Pokémon."});
/* T0341: Discard a {R} Energy from opp Active (fx.fireF) */
fam({k:"fireF",pos:"after",re:[/^Discard an? \{[GRWLPFDMN]\} Energy from your opponent's Active Pokémon\.$/],m:x=>/\{([A-Z])\}/.exec(x.sentences[0]),v2e:(e,m)=>e.target==="opp_active"&&e.action==="discard"&&e.what==="energy"&&e.n===1&&e.filter==="{"+m[1]+"}"&&keysIn(e,["i","sentence","target","action","what","n","filter","notes"]),
  node:q=>q.what==="energy"&&q.n===1&&q.tgt==="opp_active"&&/^\{[GRWLPFDMN]\}$/.test(String(q.filter))&&keysIn(q,["what","n","tgt","filter","i"])?{t:TN[q.filter[1]]}:null, txt:(m,q)=>"Discard a "+q.filter+" Energy from your opponent's Active Pokémon."});
/* T0040: Before doing damage, discard all Pokémon Tools from opp Active (fx.gnaw) */
fam({k:"gnaw",pos:"before",dp:1,re:[/^Before doing damage, discard all Pokémon Tools from your opponent's Active Pokémon\.$/],v2e:e=>e.target==="opp_active"&&e.action==="discard"&&e.what==="all_tools"&&e.timing==="before_damage"&&keysIn(e,["i","sentence","target","action","what","timing","notes"]),
  node:q=>q.what==="all_tools"&&q.timing==="before_damage"&&q.tgt==="opp_active"&&keysIn(q,["what","timing","tgt","i"])?{}:null, txt:()=>"Before doing damage, discard all Pokémon Tools from your opponent's Active Pokémon."});
/* T0307: tools + Special Energy z Aktywnego rywala przed obrażeniami (fx.gnaw+fx.reap) */
const RE_REAP=/^Before doing damage, discard all Pokémon Tools and Special Energy from your opponent's Active Pokémon\.$/;
const okReap=(x,kind)=>{ if(kind!=="attack"||!plain(x)||!sameTxt(x,[RE_REAP])||(x.effects||[]).length!==2) return false; const [a,b]=x.effects;
  return a.i===0&&b.i===1&&[a,b].every(e=>e.target==="opp_active"&&e.action==="discard"&&e.timing==="before_damage"&&keysIn(e,["i","sentence","target","action","what","timing","notes"]))&&a.what==="all_tools"&&b.what==="special_energy"; };
function fuseReap(c,eff){ if(!c||eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.nodes.length!==4||eff.requires||(eff.restrictions||[]).length) return null; const [t,a,b,d]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onAttack"&&d.cat==="effect"&&d.op==="damage"&&P(d).tgt==="opp_active"&&keysIn(P(d),["n","tgt","mod"]))) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+a.id,a.id+"|flow>"+b.id,b.id+"|flow>"+d.id].sort().join(",")) return null;
  const qa=P(a), qb=P(b); if(!(a.cat==="effect"&&a.op==="discard"&&b.cat==="effect"&&b.op==="discard"&&qa.what==="all_tools"&&qb.what==="special_energy"&&qa.timing==="before_damage"&&qb.timing==="before_damage"&&qa.tgt==="opp_active"&&qb.tgt==="opp_active"&&qb.n===undefined&&keysIn(qa,["what","timing","tgt","i"])&&keysIn(qb,["what","timing","tgt","i"]))) return null;
  if(cardTxt(c).indexOf("Before doing damage, discard all Pokémon Tools and Special Energy from your opponent's Active Pokémon.")<0) return null;
  const n=dp42(a.id,"reap",qa.i); return Object.assign({},eff,{nodes:[t,n,d],edges:[{from:t.id,out:"flow",to:n.id},{from:n.id,out:"flow",to:d.id}]}); }
/* T0345/T0071: Discard a Stadium in play (fx.stadDisc) */
fam({k:"stadDisc",pos:"after",re:[/^Discard a Stadium in play\.$/],v2e:e=>e.target==="both_players"&&e.action==="discard"&&e.what==="stadium"&&keysIn(e,["i","sentence","target","action","what","notes"]),
  node:q=>q.what==="stadium"&&q.tgt==="both_players"&&keysIn(q,["what","tgt","i"])?{}:null, txt:()=>"Discard a Stadium in play."});
/* T0051/T0104/T0151: Discard the top card(s) of opp deck (fx.mill) */
fam({k:"mill",pos:"after",re:[/^Discard the top (?:\d+ cards|card) of your opponent's deck\.$/],m:x=>/top (\d+) cards/.exec(x.sentences[0]),v2e:(e,m)=>e.target==="opp_player"&&e.action==="discard"&&e.what==="top_of_deck"&&e.n===(m?+m[1]:1)&&keysIn(e,["i","sentence","target","action","what","n","notes"]),
  node:q=>q.what==="top_of_deck"&&q.tgt==="opp_player"&&Number.isInteger(q.n)&&q.n>=1&&q.n<=10&&keysIn(q,["what","n","tgt","i"])?{n:q.n}:null, txt:(m,q)=>q.n===1?"Discard the top card of your opponent's deck.":"Discard the top "+q.n+" cards of your opponent's deck."});
/* T0152: Discard the top card of your deck (fx.millSelf) */
fam({k:"millSelf",pos:"after",re:[/^Discard the top card of your deck\.$/],v2e:e=>e.target==="own_player"&&e.action==="discard"&&e.what==="top_of_deck"&&e.n===1&&keysIn(e,["i","sentence","target","action","what","n","notes"]),
  node:q=>q.what==="top_of_deck"&&q.tgt==="own_player"&&q.n===1&&keysIn(q,["what","n","tgt","i"])?{}:null, txt:()=>"Discard the top card of your deck."});
/* T0363: Discard all Special Energy from all of opp's Pokémon (fx.cursedE) */
fam({k:"cursedE",pos:"after",re:[/^Discard all Special Energy from all of your opponent's Pokémon\.$/],v2e:()=>false,
  node:q=>q.what==="all_energy"&&q.filter==="Special Energy"&&q.players==="opp"&&q.tgt==="each_opp"&&keysIn(q,["players","what","filter","tgt","i"])?{}:null, txt:()=>"Discard all Special Energy from all of your opponent's Pokémon."});
/* T0235: Your opponent discards N cards from their hand (fx.oppDisc) */
fam({k:"oppDisc",pos:"after",re:[/^Your opponent discards \d+ cards from their hand\.$/],v2e:()=>false,
  node:q=>q.what==="card_from_hand"&&q.tgt==="opp_player"&&Number.isInteger(q.n)&&q.n>=2&&q.n<=5&&keysIn(q,["what","n","tgt","i"])?{n:q.n}:null, txt:(m,q)=>"Your opponent discards "+q.n+" cards from their hand."});
/* T0063: Put this Pokémon and all attached cards into your hand (fx.tuck) */
fam({k:"tuck",op:"move_cards",pos:"after",re:[/^Put this Pokémon and all attached cards into your hand\.$/],v2e:()=>false,
  node:q=>q.from==="in_play"&&q.to==="hand"&&q.n===1&&q.what==="pokemon_and_attached"&&q.tgt==="this"&&keysIn(q,["from","to","n","what","tgt","i"])?{}:null, txt:()=>"Put this Pokémon and all attached cards into your hand."});
/* T0085: Put an Energy attached to this Pokémon into your hand (fx.eLoop) */
fam({k:"eLoop",op:"move_cards",pos:"after",re:[/^Put an Energy attached to this Pokémon into your hand\.$/],v2e:()=>false,
  node:q=>q.from==="attached"&&q.to==="hand"&&q.n===1&&q.filter==="Energy"&&q.tgt==="this"&&keysIn(q,["from","to","n","filter","tgt","i"])?{}:null, txt:()=>"Put an Energy attached to this Pokémon into your hand."});
/* ---- adapter: ok(x,kind) ---- */
function okV2(x,kind){ if(kind!=="attack"||!plain(x)||!Array.isArray(x.effects)||x.effects.length!==1) return false;
  for(const F of FAM){ if(!sameTxt(x,F.re)) continue; const m=F.m?F.m(x):null; if(F.v2e(x.effects[0],m)) return true; } return false; }
/* ---- silnik: fuse(c,eff) ---- */
function layout(eff,pos){ if(eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.requires||(eff.restrictions||[]).length) return null; const N=eff.nodes; const t=N[0]; if(!t||!(t.cat==="trigger"&&t.op==="onAttack")) return null;
  const isD=n=>n&&n.cat==="effect"&&n.op==="damage"&&P(n).tgt==="opp_active"&&keysIn(P(n),["n","tgt","mod"]);
  const lin=()=>N.slice(1).reduce((a,n,i)=>a.concat([N[i].id+"|flow>"+n.id]),[]).sort().join(",");
  if(edgesOf(eff)!==lin()) return null;
  if(N.length===2) return {t,x:N[1],d:null,pre:false};
  if(N.length===3&&pos==="after"&&isD(N[1])) return {t,d:N[1],x:N[2],pre:false};
  if(N.length===3&&pos==="before"&&isD(N[2])) return {t,x:N[1],d:N[2],pre:true};
  return null; }
function fuseFam(c,eff){ if(!c) return null; for(const F of FAM){ const L=layout(eff,F.pos); if(!L) continue; const X=L.x; if(!(X.cat==="effect"&&X.op===(F.op||"discard"))) continue; const q=P(X); const ex=F.node(q); if(!ex) continue;
    const T=F.txt(null,q); if(cardTxt(c).indexOf(T)<0) continue;
    const n=F.dp?dp42(X.id,F.k,q.i):x42(X.id,F.k,ex,q.i); const nodes=L.pre?[L.t,n,L.d]:(L.d?[L.t,L.d,n]:[L.t,n]);
    const edges=[]; for(let i=1;i<nodes.length;i++) edges.push({from:nodes[i-1].id,out:"flow",to:nodes[i].id}); return Object.assign({},eff,{nodes,edges}); }
  return null; }
/* T0159/T0466: Flip N coins, for each heads discard an Energy from opp Active (fx.coinDiscN): [flip, (damage), discard{scale heads}] -> [(damage), x42 coinDiscN] (monety rzuca węzeł, jak stary tor – po obrażeniach) */
function fuseCoinN(c,eff){ if(!c||eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.requires||(eff.restrictions||[]).length) return null; const N=eff.nodes; if(N.length!==3&&N.length!==4) return null; const t=N[0], f=N[1], X=N[N.length-1], d=N.length===4?N[2]:null;
  if(!(t.cat==="trigger"&&t.op==="onAttack"&&f.cat==="effect"&&f.op==="flip"&&X.cat==="effect"&&X.op==="discard")) return null;
  if(d&&!(d.cat==="effect"&&d.op==="damage"&&P(d).tgt==="opp_active"&&keysIn(P(d),["n","tgt","mod"]))) return null;
  if(edgesOf(eff)!==N.slice(1).map((n,i)=>N[i].id+"|flow>"+n.id).sort().join(",")) return null;
  const pf=P(f), q=P(X); if(!(Number.isInteger(pf.n)&&pf.n>=1&&pf.n<=6&&keysIn(pf,["n"])&&q.what==="energy"&&q.n===1&&q.tgt==="opp_active"&&J(q.scale)==='{"per":"heads"}'&&keysIn(q,["what","n","tgt","scale","i"]))) return null;
  if(cardTxt(c).indexOf("Flip "+pf.n+" coins. For each heads, discard an Energy from your opponent's Active Pokémon")<0) return null;
  const nx=x42(X.id,"coinDiscN",{n:pf.n},q.i), nodes=d?[t,d,nx]:[t,nx]; return Object.assign({},eff,{nodes,edges:nodes.slice(1).map((n,i)=>({from:nodes[i].id,out:"flow",to:n.id}))}); }
/* T0364: Discard an Energy from opp Active Pokémon ex (fx.singe): [(damage), gate has_tag ex, discard] -> [(damage), x42 singe] */
function fuseSinge(c,eff){ if(!c||eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.requires||(eff.restrictions||[]).length) return null; const N=eff.nodes; if(N.length!==3&&N.length!==4) return null; const t=N[0], g=N[N.length-2], X=N[N.length-1], d=N.length===4?N[1]:null;
  if(!(t.cat==="trigger"&&t.op==="onAttack"&&g.cat==="if"&&g.op==="gate"&&X.cat==="effect"&&X.op==="discard")) return null;
  if(d&&!(d.cat==="effect"&&d.op==="damage"&&P(d).tgt==="opp_active"&&keysIn(P(d),["n","tgt","mod"]))) return null;
  const want=[]; for(let i=1;i<N.length-1;i++) want.push(N[i-1].id+"|flow>"+N[i].id); want.push(g.id+"|then>"+X.id); if(edgesOf(eff)!==want.sort().join(",")) return null;
  if(J(P(g).g)!=='{"subject":"opp_active","predicate":"has_tag","tag":"ex"}'||!keysIn(P(g),["g","src","gid"])) return null; const q=P(X); if(!(q.what==="energy"&&q.n===1&&q.tgt==="opp_active"&&keysIn(q,["what","n","tgt","i"]))) return null;
  if(!/Discard an Energy from your opponent's Active Pokémon ex\.?(?:"|$)/.test(cardTxt(c))) return null;
  const nx=x42(X.id,"singe",{},q.i), nodes=d?[t,d,nx]:[t,nx]; return Object.assign({},eff,{nodes,edges:nodes.slice(1).map((n,i)=>({from:nodes[i].id,out:"flow",to:n.id}))}); }
/* T0070/T0146: Discard N {X} Energy from this Pokémon: discard{filter:"{R}"} -> discard_energy{from:self,type:"{R}"} (to samo, co robi podstawienie CF11T30.swap dla filtra "{R} Energy"; fxPre działa PRZED fxCompile, więc robimy to tu; stary tor: fx.disc + discT) */
function fuseSelfE(c,eff){ if(!c||eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.requires||(eff.restrictions||[]).length) return null; let ch=false;
  const nodes=eff.nodes.map(n=>{ const q=P(n); if(!(n.cat==="effect"&&n.op==="discard"&&q.tgt==="this"&&q.what==="energy"&&Number.isInteger(q.n)&&q.n>=1&&q.n<=4&&/^\{[GRWLPFDMN]\}$/.test(String(q.filter))&&keysIn(q,["what","n","filter","tgt","i"]))) return n;
    const T=cardTxt(c), pre=q.n===1?["a","an","1"]:[String(q.n)]; if(!pre.some(a0=>T.indexOf("Discard "+a0+" "+q.filter+" Energy from this Pokémon")>=0)) return n; ch=true; return Object.assign({},n,{op:"discard_energy",params:{from:"self",n:q.n,type:q.filter,i:q.i}}); });
  return ch?Object.assign({},eff,{nodes}):null; }
/* T0119: Search your deck for a card that evolves from this Pokémon and put it onto this Pokémon (fx.ascend): [choose_cards, move_card, did, evolve, shuffle] -> [x42 ascend] */
function fuseAscend(c,eff){ if(!c||eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.nodes.length!==6||eff.requires||(eff.restrictions||[]).length) return null; const [t,cc,mc,di,ev,sh]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onAttack"&&cc.cat==="effect"&&cc.op==="choose_cards"&&mc.cat==="effect"&&mc.op==="move_card"&&di.cat==="if"&&di.op==="did"&&ev.cat==="effect"&&ev.op==="evolve"&&sh.cat==="effect"&&sh.op==="shuffle_deck")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+cc.id,cc.id+"|flow>"+mc.id,mc.id+"|flow>"+di.id,di.id+"|then>"+ev.id,di.id+"|flow>"+sh.id].sort().join(",")) return null;
  const a=P(cc), b=P(mc), d=P(di), e=P(ev), z=P(sh);
  if(!((J(a)===J({who:"me",zone:"deck",filter:"evolves from this Pokémon",min:1,max:1,out:"sel",i:0})||J(a)===J({who:"me",zone:"deck",filter:"evolves from this Pokémon",min:0,max:1,out:"sel",i:0}))&&J(b)===J({ref:"$sel",to:"chosen_card",i:0})&&d.ref===0&&keysIn(d,["ref","src"])&&J(e)===J({from:"chosen_card",tgt:"this",i:1})&&J(z)===J({who:"me",i:2}))) return null;
  if(cardTxt(c).indexOf("Search your deck for a card that evolves from this Pokémon and put it onto this Pokémon to evolve it. Then, shuffle your deck.")<0) return null;
  const n=x42(cc.id,"ascend",{},0); return Object.assign({},eff,{nodes:[t,n],edges:[{from:t.id,out:"flow",to:n.id}]}); }
const RE_ASC=[/^Search your deck for a card that evolves from this Pokémon and put it onto this Pokémon to evolve it\.$/,/^Then, shuffle your deck\.$/];
const okAscend=(x,kind)=>{ if(kind!=="attack"||!plain(x)||!sameTxt(x,RE_ASC)||(x.effects||[]).length!==3) return false; const [a,b,z]=x.effects;
  return J(a)===J({i:0,sentence:0,target:"own_player",action:"search_deck",n:1,filter:"evolves from this Pokémon",to:"chosen_card"})&&J(b)===J({i:1,sentence:0,target:"this_pokemon",action:"evolve",from:"chosen_card",if_succeeded:0})&&J(z)===J({i:2,sentence:1,target:"own_player",action:"shuffle_deck",who:"own",after:0}); };
const FUSE=[fuseFam,fuseReap,fuseCoinN,fuseSinge,fuseSelfE,fuseAscend], OKS=[okV2,okReap,okAscend];
function ok(x,kind){ if(API.off||!x||!Array.isArray(x.effects)) return false; for(const f of OKS){ let r=false; try{ r=f(x,kind); }catch(e){ r=false; } if(r) return true; } return false; }
function fuse(c,eff){ if(!eff||!Array.isArray(eff.nodes)||API.off) return eff; for(const f of FUSE){ let r=null; try{ r=f(c,eff); }catch(e){ r=null; } if(r) return r; } return eff; }
function compile(prev,c,eff,src){ return prev(c,fuse(c,eff),src); }
const KS=FAM.map(F=>F.k).concat(["coinDiscN","singe","ascend"]);
const API={off:false,ok,fuse,compile,KS};
root.CF11T42=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxc42=fxCompile; fxCompile=function(c,eff,src){ return CF11T42.compile(fxc42,c,eff,src); }; }   /* 4.2: fuzje kształtów v2 -> x42 */
FX_OPS.x42=(n,k)=>{ const q=n.params||{}; if(k!=="attack"||!Number.isInteger(q.i)||!CF11T42.KS.includes(q.k)) return false; const ks=["k","i"].concat(q.k==="fireF"?["t"]:["mill","oppDisc","coinDiscN"].includes(q.k)?["n"]:[]); return Object.keys(q).every(x=>ks.includes(x))&&(q.k!=="fireF"||typeof q.t==="string")&&(!["mill","oppDisc","coinDiscN"].includes(q.k)||(Number.isInteger(q.n)&&q.n>=1&&q.n<=10)); };
{ const dpp42=FX_OPS.damage_plus; FX_OPS.damage_plus=(n,k)=>{ const q=n.params||{}; if(q.o42!==undefined) return k==="attack"&&q.tgt==="opp_active"&&Number.isInteger(q.i)&&(q.o42==="gnaw"||q.o42==="reap")&&Object.keys(q).every(x=>["tgt","i","o42"].includes(x)); return dpp42(n,k); }; }   /* 4.2: D-faza: gnaw/reap (odrzucenie Narzędzia / Energii specjalnych przed obrażeniami) */
/* flow-cf11-42-end */
