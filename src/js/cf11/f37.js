/* flow-cf11-37-start */
/* CardFlow 1.1g – Fala 3.7: efekty blokowane przez adapter, wykonywane przez kopie gałęzi STAREGO toru (blok x37).
   Dwie warstwy o tych samych kształtach: ok(x,kind) – adapter (v2, zdejmuje blokery TYLKO dla dokładnych kształtów i tekstów), fuse(c,eff) – silnik (węzły adaptera → x37).
   Dopasowanie ścisłe (keysIn + tekst karty): nieznane pole = brak fuzji = stary parser. Decyzje człowieka/bota i losowania zostają w funkcjach starego toru. */
(function(root){
"use strict";
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const J=JSON.stringify, P=n=>n.params||{}, keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k)), cardTxt=c=>{ try{ return J(c); }catch(e){ return ""; } };
const x37=(id,k,extra,i)=>({id,cat:"effect",st:"ok",op:"x37",params:Object.assign({k},extra||{},{i})});
const rep=(eff,nodes,edges)=>Object.assign({},eff,{nodes,edges});
const edgesOf=eff=>(eff.edges||[]).map(e=>e.from+"|"+e.out+">"+e.to).sort().join(",");
const sameTxt=(x,arr)=>{ const S=(x.sentences||[]).map(String); return S.length===arr.length&&S.every((s,i)=>arr[i] instanceof RegExp?arr[i].test(s):arr[i]===s); };
const plain=x=>!x.flip&&!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"]);
const E1=(x,n)=>(x.effects||[]).length===n;
/* ---- S38 Jumbo Ice Cream: bramka energy_count>=N na Aktywnym → heal (S.heal starego toru: {n,minE}) ---- */
const RE_HEAL_ACT=/^Heal (\d+) damage from your Active Pokémon that has (\d+) or more Energy attached\.$/;
const okHealAct=(x,kind)=>{ if(kind!=="trainer"||!plain(x)||!E1(x,1)||!sameTxt(x,[RE_HEAL_ACT])) return false; const m=RE_HEAL_ACT.exec(x.sentences[0]), e=x.effects[0], c=x.condition;
  return !!c&&c.subject==="own_active"&&c.predicate==="cmp"&&c.var==="energy_count"&&c.op===">="&&c.value===+m[2]&&keysIn(c,["subject","predicate","var","op","value"])&&e.target==="own_active"&&e.action==="heal"&&e.n===+m[1]&&keysIn(e,["i","sentence","target","action","n"]); };
function fuseHealAct(c,eff){ if(eff.kind!=="trainer"||!c||!Array.isArray(eff.nodes)||eff.nodes.length!==3||eff.requires||(eff.restrictions||[]).length) return null; const [t,g,d]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onPlay"&&g.cat==="if"&&g.op==="gate"&&d.cat==="effect"&&d.op==="heal_v11")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+g.id,g.id+"|then>"+d.id].sort().join(",")) return null;
  const gg=P(g).g, q=P(d); if(!gg||!keysIn(P(g),["g","src","gid"])||!keysIn(gg,["subject","predicate","var","op","value"])||gg.subject!=="own_active"||gg.predicate!=="cmp"||gg.var!=="energy_count"||gg.op!==">="||!Number.isInteger(gg.value)) return null;
  if(!(q.tgt==="my_active"&&Number.isInteger(q.n)&&q.n>=10&&keysIn(q,["n","tgt","i"]))) return null;
  if(cardTxt(c).indexOf("Heal "+q.n+" damage from your Active Pokémon that has "+gg.value+" or more Energy attached.")<0) return null;
  return rep(eff,[t,x37(d.id,"healAct",{n:q.n,minE:gg.value},q.i)],[{from:t.id,out:"flow",to:d.id}]); }
/* ---- S46 Shining Feathers: damage → heal każdego własnego Pokémona (fx.healAll) ---- */
const RE_HEAL_ALL=/^Heal (\d+) damage from each of your Pokémon\.$/;
const okHealAll=(x,kind)=>{ if(kind!=="attack"||!plain(x)||x.condition||!E1(x,1)||!sameTxt(x,[RE_HEAL_ALL])) return false; const m=RE_HEAL_ALL.exec(x.sentences[0]), e=x.effects[0];
  return e.target==="all_pokemon"&&e.players==="own"&&e.action==="heal"&&e.n===+m[1]&&keysIn(e,["i","sentence","target","players","action","n"]); };
function fuseHealAll(c,eff){ if(eff.kind!=="attack"||!c||!Array.isArray(eff.nodes)||eff.nodes.length!==3||eff.requires||(eff.restrictions||[]).length) return null; const [t,d,h]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onAttack"&&d.op==="damage"&&d.cat==="effect"&&h.cat==="effect"&&h.op==="heal_v11")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+d.id,d.id+"|flow>"+h.id].sort().join(",")) return null;
  const q=P(h); if(!(q.players==="own"&&q.tgt==="each_mine"&&Number.isInteger(q.n)&&q.n>=10&&keysIn(q,["players","n","tgt","i"]))) return null;
  if(cardTxt(c).indexOf("Heal "+q.n+" damage from each of your Pokémon.")<0) return null;
  return rep(eff,[t,d,x37(h.id,"healAll",{n:q.n},q.i)],[{from:t.id,out:"flow",to:d.id},{from:d.id,out:"flow",to:h.id}]); }
/* ---- S112 Wally's Compassion: heal całego Mega ex + Energie na rękę (S.wally: wallyFx, wybór człowieka pickOne, bot: najbardziej poobijany nie-Aktywny) ---- */
const RE_WALLY=[/^Heal all damage from 1 of your Mega Evolution Pokémon ex\.$/,/^If you healed any damage in this way, put all Energy attached to that Pokémon into your hand\.$/];
const okWally=(x,kind)=>{ if(kind!=="trainer"||!plain(x)||x.condition||!E1(x,2)||!sameTxt(x,RE_WALLY)) return false; const [a,b]=x.effects;
  return a.i===0&&a.target==="chosen"&&a.owner==="own"&&J(a.filter)==='{"tag":"Mega"}'&&a.action==="heal"&&a.n==="damage_counters * 10"&&keysIn(a,["i","sentence","target","owner","filter","action","n","notes"])
    &&b.i===1&&b.target==="chosen"&&b.owner==="own"&&b.action==="move_cards"&&b.from==="attached"&&b.to==="hand"&&b.what==="all_energy"&&b.if_succeeded===0&&keysIn(b,["i","sentence","target","owner","action","from","to","what","if_succeeded","notes"]); };
function fuseWally(c,eff){ if(eff.kind!=="trainer"||!c||!Array.isArray(eff.nodes)||eff.nodes.length!==4||eff.requires||(eff.restrictions||[]).length) return null; const [t,h,d,m]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onPlay"&&h.op==="heal_v11"&&d.cat==="if"&&d.op==="did"&&m.op==="move_cards")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+h.id,h.id+"|flow>"+d.id,d.id+"|then>"+m.id].sort().join(",")) return null;
  const q=P(h), r=P(m); if(!(q.owner==="own"&&J(q.filter)==='{"tag":"Mega"}'&&q.n==="damage_counters * 10"&&q.tgt==="chosen"&&keysIn(q,["owner","filter","n","tgt","i"])&&r.owner==="own"&&r.from==="attached"&&r.to==="hand"&&r.what==="all_energy"&&r.tgt==="chosen"&&keysIn(r,["owner","from","to","what","tgt","i"])&&keysIn(P(d),["ref","src"])&&P(d).ref===q.i)) return null;
  if(cardTxt(c).indexOf("Heal all damage from 1 of your Mega Evolution Pokémon ex. If you healed any damage in this way, put all Energy attached to that Pokémon into your hand.")<0) return null;
  return rep(eff,[t,x37(h.id,"wally",{},q.i)],[{from:t.id,out:"flow",to:h.id}]); }
/* ---- S159 AZ's Tranquility: zamiana + leczenie ex zrobi azFx w węźle switch_self starego toru (kopia gałęzi) – węzły did/gate/heal znikają ---- */
const RE_AZ=[/^Switch your Active Pokémon with 1 of your Benched Pokémon\.$/,/^If you moved a Pokémon ex to your Bench in this way, heal (\d+) damage from that Pokémon\.$/];
const okAz=(x,kind)=>{ if(kind!=="trainer"||!plain(x)||x.condition||!E1(x,2)||!sameTxt(x,RE_AZ)) return false; const [a,b]=x.effects, n=+RE_AZ[1].exec(x.sentences[1])[1];
  return a.i===0&&a.target==="own_active"&&a.action==="switch"&&a.from==="bench"&&keysIn(a,["i","sentence","target","action","from"])
    &&b.i===1&&b.target==="chosen"&&b.owner==="own"&&b.action==="heal"&&b.n===n&&b.if_succeeded===0&&J(b.condition)==='{"subject":"chosen","predicate":"has_tag","tag":"ex"}'&&keysIn(b,["i","sentence","target","owner","action","n","if_succeeded","condition","notes"]); };
function fuseAz(c,eff){ if(eff.kind!=="trainer"||!c||!Array.isArray(eff.nodes)||eff.nodes.length!==5||eff.requires||(eff.restrictions||[]).length) return null; const [t,s,d,g,h]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onPlay"&&s.op==="switch_self"&&d.cat==="if"&&d.op==="did"&&g.cat==="if"&&g.op==="gate"&&h.op==="heal_v11")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+s.id,s.id+"|flow>"+d.id,d.id+"|then>"+g.id,g.id+"|then>"+h.id].sort().join(",")) return null;
  const q=P(h), sq=P(s); if(!(q.owner==="own"&&q.tgt==="chosen"&&Number.isInteger(q.n)&&keysIn(q,["owner","n","tgt","i"])&&sq.with==="my_bench:1"&&keysIn(sq,["with","i"])&&P(d).ref===sq.i&&keysIn(P(d),["ref","src"])&&J(P(g).g)==='{"subject":"chosen","predicate":"has_tag","tag":"ex"}'&&keysIn(P(g),["g","src","gid"]))) return null;
  if(cardTxt(c).indexOf("If you moved a Pokémon ex to your Bench in this way, heal "+q.n+" damage from that Pokémon.")<0) return null;   /* leczenie robi azFx (regex na _sup karty) przy każdej zamianie z tej karty */
  return rep(eff,[t,s],[{from:t.id,out:"flow",to:s.id}]); }
/* ---- b1_29 Azurill Bouncy-Bounce Charge: Energia z talii na 1 Pokémona z Ławki, tasowanie (fx.deckAtt starego toru: {L:[{n:1,ty:""}],bench:true,self:false,any:1}) ---- */
const DA_AZ=J({L:[{n:1,ty:""}],bench:true,self:false,any:1});
const RE_DA=["Search your deck for an Energy card and attach it to 1 of your Benched Pokémon.","Then, shuffle your deck."];
const okDeckAtt=(x,kind)=>{ if(kind!=="attack"||!plain(x)||x.condition||!E1(x,3)||!sameTxt(x,RE_DA)) return false; const [a,b,d]=x.effects;
  return a.i===0&&a.target==="own_player"&&a.action==="search_deck"&&a.n===1&&a.filter==="Energy"&&a.to==="chosen_card"&&keysIn(a,["i","sentence","target","action","n","filter","to"])
    &&b.i===1&&b.target==="own_bench"&&b.scope==="chosen"&&b.action==="energy_attach"&&b.from==="chosen_card"&&b.n===1&&b.if_succeeded===0&&keysIn(b,["i","sentence","target","scope","action","from","n","if_succeeded"])
    &&d.i===2&&d.target==="own_player"&&d.action==="shuffle_deck"&&d.who==="own"&&d.after===0&&keysIn(d,["i","sentence","target","action","who","after"]); };
function fuseDeckAtt(c,eff){ if(eff.kind!=="attack"||!c||!Array.isArray(eff.nodes)||eff.nodes.length!==6||eff.requires||(eff.restrictions||[]).length) return null; const [t,ch,mv,d,ea,sh]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onAttack"&&ch.op==="choose_cards"&&mv.op==="move_card"&&d.cat==="if"&&d.op==="did"&&ea.op==="energy_attach"&&sh.op==="shuffle_deck")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+ch.id,ch.id+"|flow>"+mv.id,mv.id+"|flow>"+d.id,d.id+"|then>"+ea.id,d.id+"|flow>"+sh.id].sort().join(",")) return null;
  if(!/^\{"who":"me","zone":"deck","filter":"energy","min":[01],"max":1,"out":"sel","i":0\}$/.test(J(P(ch)))||J(P(mv))!==J({ref:"$sel",to:"chosen_card",i:0})||J(P(ea))!==J({scope:"chosen",from:"chosen_card",n:1,tgt:"my_bench_any",i:1})||J(P(sh))!==J({who:"me",i:2})||!keysIn(P(d),["ref","src"])) return null;
  if(cardTxt(c).indexOf("Search your deck for an Energy card and attach it to 1 of your Benched Pokémon.")<0) return null;
  return rep(eff,[t,x37(ea.id,"deckAtt",{D:JSON.parse(DA_AZ)},1)],[{from:t.id,out:"flow",to:ea.id}]); }
/* ---- S54 Undermine: mill rywala (fx.mill) i S32 Bounce Back: wymiana Aktywnego rywala (fx.pushD) – po węźle damage ---- */
const atkTail=(eff,n)=>{ if(eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.nodes.length!==n||eff.requires||(eff.restrictions||[]).length) return null; const t=eff.nodes[0], d=eff.nodes[1]; if(!(t.cat==="trigger"&&t.op==="onAttack"&&d.cat==="effect"&&d.op==="damage")) return null;
  const want=[]; for(let i=0;i<n-1;i++) want.push(eff.nodes[i].id+"|flow>"+eff.nodes[i+1].id); return edgesOf(eff)===want.sort().join(",")?eff.nodes:null; };
const okMill=(x,kind)=>{ if(kind!=="attack"||!plain(x)||x.condition||!E1(x,1)||!sameTxt(x,[/^Discard the top (\d+) cards? of your opponent's deck\.$/])) return false; const e=x.effects[0], m=/(\d+)/.exec(x.sentences[0]);
  return e.i===0&&e.target==="opp_player"&&e.action==="discard"&&e.what==="top_of_deck"&&e.n===+m[1]&&keysIn(e,["i","sentence","target","action","what","n"]); };
function fuseMill(c,eff){ const N=atkTail(eff,3); if(!N) return null; const [t,d,m]=N; if(!(m.cat==="effect"&&m.op==="discard")) return null; const q=P(m);
  if(!(q.what==="top_of_deck"&&q.tgt==="opp_player"&&Number.isInteger(q.n)&&q.n>=1&&q.n<=5&&keysIn(q,["what","n","tgt","i"]))) return null;
  if(cardTxt(c).indexOf("Discard the top "+q.n+" cards of your opponent's deck.")<0) return null;
  return rep(eff,[t,d,x37(m.id,"mill",{n:q.n},q.i)],[{from:t.id,out:"flow",to:d.id},{from:d.id,out:"flow",to:m.id}]); }
const RE_PUSH=[/^Switch out your opponent's Active Pokémon to the Bench\.$/,/^\(Your opponent chooses the new Active Pokémon\.\)$/];
const okPush=(x,kind)=>{ if(kind!=="attack"||!plain(x)||x.condition||!E1(x,2)||!sameTxt(x,RE_PUSH)) return false; const [a,b]=x.effects;
  return a.i===0&&a.target==="opp_active"&&a.action==="switch"&&a.to==="bench"&&keysIn(a,["i","sentence","target","action","to"])&&b.i===1&&b.target==="opp_player"&&b.action==="opp_choose_active"&&b.after===0&&keysIn(b,["i","sentence","target","action","after"]); };
function fusePush(c,eff){ const N=atkTail(eff,4); if(!N) return null; const [t,d,sw,oc]=N; if(!(sw.op==="switch"&&oc.op==="opp_choose_active")) return null;
  if(!(J(P(sw))===J({to:"bench",tgt:"opp_active",i:0})&&J(P(oc))===J({tgt:"opp_player",i:1}))) return null;
  if(cardTxt(c).indexOf("Switch out your opponent's Active Pokémon to the Bench. (Your opponent chooses the new Active Pokémon.)")<0) return null;
  return rep(eff,[t,d,x37(oc.id,"pushD",{},1)],[{from:t.id,out:"flow",to:d.id},{from:d.id,out:"flow",to:oc.id}]); }
/* ---- S157 Ruffian (S.ruff), S79 Tool Scrapper (S.scrap), S08 Crushing Hammer (S.hammer z rzutem): trenerki odrzucające rywalowi/obu stronom Narzędzia i Energie ---- */
const okRuff=(x,kind)=>{ if(kind!=="trainer"||!plain(x)||x.condition||!E1(x,2)||!sameTxt(x,[/^Discard a Pokémon Tool and a Special Energy from 1 of your opponent's Pokémon\.$/])) return false; const [a,b]=x.effects;
  return a.i===0&&a.target==="chosen"&&a.owner==="opp"&&a.action==="discard"&&a.what==="tool"&&a.n===1&&keysIn(a,["i","sentence","target","owner","action","what","n"])&&b.i===1&&b.target==="chosen"&&b.owner==="opp"&&b.action==="discard"&&b.what==="special_energy"&&b.n===1&&b.after===0&&keysIn(b,["i","sentence","target","owner","action","what","n","after","notes"]); };
function fuseRuff(c,eff){ if(eff.kind!=="trainer"||!c||!c._S||c._S.ruff!==1||!Array.isArray(eff.nodes)||eff.nodes.length!==3||eff.requires||(eff.restrictions||[]).length) return null; const [t,a,b]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onPlay"&&a.op==="discard"&&b.op==="discard")||edgesOf(eff)!==[t.id+"|flow>"+a.id,a.id+"|flow>"+b.id].sort().join(",")) return null;
  if(!(J(P(a))===J({owner:"opp",what:"tool",n:1,tgt:"chosen",i:0})&&J(P(b))===J({owner:"opp",what:"special_energy",n:1,tgt:"chosen",i:1}))) return null;
  if(cardTxt(c).indexOf("Discard a Pokémon Tool and a Special Energy from 1 of your opponent's Pokémon.")<0) return null;
  return rep(eff,[t,x37(a.id,"ruff",{},0)],[{from:t.id,out:"flow",to:a.id}]); }
const okScrap=(x,kind)=>{ if(kind!=="trainer"||!plain(x)||x.condition||!E1(x,1)||!sameTxt(x,[/^Choose up to (\d+) Pokémon Tools attached to Pokémon \(yours or your opponent's\) and discard them\.$/])) return false; const e=x.effects[0], m=/up to (\d+)/.exec(x.sentences[0]);
  return e.i===0&&e.target==="chosen"&&e.owner==="any"&&e.action==="discard"&&e.what==="tool"&&e.n===+m[1]&&e.up_to===true&&keysIn(e,["i","sentence","target","owner","action","what","n","up_to","notes"]); };
function fuseScrap(c,eff){ if(eff.kind!=="trainer"||!c||!c._S||!Number.isInteger(c._S.scrap)||!Array.isArray(eff.nodes)||eff.nodes.length!==2||eff.requires||(eff.restrictions||[]).length) return null; const [t,a]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onPlay"&&a.op==="discard")||edgesOf(eff)!==[t.id+"|flow>"+a.id].join(",")) return null; const q=P(a);
  if(!(J(q)===J({owner:"any",what:"tool",n:c._S.scrap,up_to:true,tgt:"chosen",i:0})&&c._S.scrap>=1&&c._S.scrap<=3)) return null;
  if(cardTxt(c).indexOf("Choose up to "+q.n+" Pokémon Tools attached to Pokémon (yours or your opponent's) and discard them.")<0) return null;
  return rep(eff,[t,x37(a.id,"scrap",{n:q.n},0)],[{from:t.id,out:"flow",to:a.id}]); }
const RE_HAM=[/^Flip a coin\.$/,/^If heads, discard an Energy from 1 of your opponent's Pokémon\.$/];
const okHammer=(x,kind)=>{ if(kind!=="trainer"||x.requires||(x.restrictions||[]).length||!x.when||x.when.type!=="on_use"||J(x.flip)!=='{"n":1}'||J(x.condition)!=='{"subject":"own_player","predicate":"cmp","var":"heads","op":">=","value":1}'||(x.mode&&x.mode!=="if")||!E1(x,1)||!sameTxt(x,RE_HAM)) return false; const e=x.effects[0];
  return e.i===0&&e.target==="chosen"&&e.owner==="opp"&&e.action==="discard"&&e.what==="energy"&&e.n===1&&keysIn(e,["i","sentence","target","owner","action","what","n"]); };
function fuseHammer(c,eff){ if(eff.kind!=="trainer"||!c||!c._S||!c._S.hammer||!c._S.hammer.coin||c._S.hammer.ko||c._S.hammer.spec||!Array.isArray(eff.nodes)||eff.nodes.length!==4||eff.requires||(eff.restrictions||[]).length) return null; const [t,f,g,d]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onPlay"&&f.op==="flip"&&g.cat==="if"&&g.op==="gate"&&d.op==="discard")||edgesOf(eff)!==[t.id+"|flow>"+f.id,f.id+"|flow>"+g.id,g.id+"|then>"+d.id].sort().join(",")) return null;
  if(!(J(P(f))==='{"n":1}'&&J(P(g).g)==='{"subject":"own_player","predicate":"cmp","var":"heads","op":">=","value":1}'&&J(P(d))===J({owner:"opp",what:"energy",n:1,tgt:"chosen",i:0}))) return null;
  if(cardTxt(c).indexOf("Flip a coin. If heads, discard an Energy from 1 of your opponent's Pokémon.")<0) return null;
  return rep(eff,[t,x37(d.id,"hammer",{},0)],[{from:t.id,out:"flow",to:d.id}]); }
/* fuseAz/okAz (S159) wyłączone: pełne partie 2111/2116 – bot w węźle switch_self wybiera nowego Aktywnego przez botWybor, stary tor wg wartości ataku; zostaje stary tor */
const FUSE=[fuseHealAct,fuseHealAll,fuseWally,fuseDeckAtt,fuseMill,fusePush,fuseRuff,fuseScrap,fuseHammer];
const OKS=[okHealAct,okHealAll,okWally,okDeckAtt,okMill,okPush,okRuff,okScrap,okHammer];
function ok(x,kind){ if(API.off||!x||!Array.isArray(x.effects)) return false; for(const f of OKS){ let r=false; try{ r=f(x,kind); }catch(e){ r=false; } if(r) return true; } return false; }
function fuse(c,eff){ if(!eff||!Array.isArray(eff.nodes)||API.off) return eff; for(const f of FUSE){ let r=null; try{ r=f(c,eff); }catch(e){ r=null; } if(r) return r; } return eff; }
function compile(prev,c,eff,src){ return prev(c,fuse(c,eff),src); }
const API={off:false,ok,fuse,compile,fuseAz,okAz};
root.CF11T37=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxc37=fxCompile; fxCompile=function(c,eff,src){ return CF11T37.compile(fxc37,c,eff,src); }; }   /* 3.7: fuzje kształtów v2 -> x37 */
FX_OPS.x37=(n,k)=>{ const q=n.params||{}; if(!Number.isInteger(q.i)) return false; const K=(a,t)=>Object.keys(q).every(x=>a.includes(x))&&t===k;
  switch(q.k){
    case "healAct": return K(["k","n","minE","i"],"trainer")&&Number.isInteger(q.n)&&q.n>=10&&Number.isInteger(q.minE)&&q.minE>=1&&q.minE<=10;
    case "wally": return K(["k","i"],"trainer");
    case "deckAtt": return K(["k","D","i"],"attack")&&JSON.stringify(q.D)==='{"L":[{"n":1,"ty":""}],"bench":true,"self":false,"any":1}';
    case "mill": return K(["k","n","i"],"attack")&&Number.isInteger(q.n)&&q.n>=1&&q.n<=5;
    case "pushD": return K(["k","i"],"attack");
    case "ruff": return K(["k","i"],"trainer");
    case "scrap": return K(["k","n","i"],"trainer")&&Number.isInteger(q.n)&&q.n>=1&&q.n<=3;
    case "hammer": return K(["k","i"],"trainer");
    case "healAll": return K(["k","n","i"],"attack")&&Number.isInteger(q.n)&&q.n>=10;
  } return false; };
/* flow-cf11-37-end */
