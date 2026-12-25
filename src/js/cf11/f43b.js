/* flow-cf11-43b-start */
/* CardFlow 1.1g – noc43b: ataki z `lasting` (okno opp_next_turn) wykonywane kopiami gałęzi starego toru (fx.freeze, fx.noAtkC, fx.shield{coin}).
   ok(x,kind) – adapter (v2), fuse(c,eff) – silnik (węzły adaptera → x43b). Dopasowanie ścisłe (keysIn + tekst karty): nieznane pole = brak fuzji = stary parser. */
(function(root){
"use strict";
const J=JSON.stringify, P=n=>n.params||{}, keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k)), cardTxt=c=>{ try{ return J(c); }catch(e){ return ""; } };
const rep=(eff,nodes,edges)=>Object.assign({},eff,{nodes,edges});
const edgesOf=eff=>(eff.edges||[]).map(e=>e.from+"|"+e.out+">"+e.to).sort().join(",");
const chain=ns=>{ const r=[]; for(let i=0;i+1<ns.length;i++) r.push({from:ns[i].id,out:"flow",to:ns[i+1].id}); return r; };
const eKey=(ns)=>{ const r=[]; for(let i=0;i+1<ns.length;i++) r.push(ns[i].id+"|flow>"+ns[i+1].id); return r.sort().join(","); };
const x43b=(id,k,i)=>({id,cat:"effect",st:"ok",op:"x43b",params:{k,i}});
const lastingX=x=>x.when&&x.when.type==="lasting"&&x.when.window==="opp_next_turn"&&keysIn(x.when,["type","window"])&&!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&!x.condition;
const RE_FZ=/^During your opponent's next turn, the Defending Pokémon can't (?:use attacks|attack)\.$/;
const S_NA="If heads, during your opponent's next turn, the Defending Pokémon can't attack.";
const S_SH="If heads, during your opponent's next turn, prevent all damage done to this Pokémon by attacks.";
const lockE=(e,si)=>e.i===0&&e.sentence===si&&e.target==="defender"&&e.action==="lock"&&e.what==="attack"&&keysIn(e,["i","sentence","target","action","what","notes"]);
const okFreeze=(x,kind)=>kind==="attack"&&lastingX(x)&&!x.flip&&(x.sentences||[]).length===1&&RE_FZ.test(x.sentences[0])&&(x.effects||[]).length===1&&lockE(x.effects[0],0);
const flip1=x=>x.flip&&x.flip.n===1&&keysIn(x.flip,["n"]);
const okNoAtkC=(x,kind)=>kind==="attack"&&lastingX(x)&&flip1(x)&&J(x.sentences)===J(["Flip a coin.",S_NA])&&(x.effects||[]).length===1&&lockE(x.effects[0],1);
const okShieldC=(x,kind)=>{ if(!(kind==="attack"&&lastingX(x)&&flip1(x)&&J(x.sentences)===J(["Flip a coin.",S_SH])&&(x.effects||[]).length===1)) return false; const e=x.effects[0];
  return e.i===0&&e.sentence===1&&e.target==="this_pokemon"&&e.action==="prevent_damage"&&J(e.source)==='{"owner":"opp","from":"attacks"}'&&keysIn(e,["i","sentence","target","action","source","notes"]); };
const LAST=(bind)=>n=>n.cat==="effect"&&n.op==="lasting"&&J(P(n))===J({window:"opp_next_turn",from:"now",until:"opp_turn_end",bind});
function fuseFreeze(c,eff){ if(eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.requires||(eff.restrictions||[]).length) return null; const N=eff.nodes, n=N.length; if(n!==3&&n!==4) return null; if(!(N[0].cat==="trigger"&&N[0].op==="onAttack")) return null;
  const l=N[n-2], k=N[n-1]; if(n===4&&!(N[1].cat==="effect"&&N[1].op==="damage")) return null; if(!LAST("defender")(l)||!(k.cat==="effect"&&k.op==="lock_v11"&&J(P(k))===J({what:"attack",tgt:"defender",i:0}))) return null;
  if(edgesOf(eff)!==eKey(N)) return null; const t=cardTxt(c); if(t.indexOf("During your opponent's next turn, the Defending Pokémon can't use attacks.")<0&&t.indexOf("During your opponent's next turn, the Defending Pokémon can't attack.")<0) return null;
  const nn=N.slice(0,n-2).concat([x43b(k.id,"freeze",0)]); return rep(eff,nn,chain(nn)); }
function fuseNoAtkC(c,eff){ if(eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.nodes.length!==6||eff.requires||(eff.restrictions||[]).length) return null; const [t,d,f,g,l,k]=eff.nodes;
  if(!(t.op==="onAttack"&&d.cat==="effect"&&d.op==="damage"&&f.op==="flip"&&J(P(f))===J({n:1})&&g.op==="gate"&&LAST("defender")(l)&&k.op==="lock_v11"&&J(P(k))===J({what:"attack",tgt:"defender",i:0}))) return null;
  if(J(P(g).g)!==J({subject:"own_player",predicate:"cmp",var:"heads",op:">=",value:1})||!keysIn(P(g),["g","src","gid"])) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+d.id,d.id+"|flow>"+f.id,f.id+"|flow>"+g.id,g.id+"|then>"+l.id,l.id+"|flow>"+k.id].sort().join(",")) return null;
  if(cardTxt(c).indexOf(S_NA)<0) return null; const nn=[t,d,x43b(k.id,"noAtkC",0)]; return rep(eff,nn,chain(nn)); }
function fuseShieldC(c,eff){ if(eff.kind!=="attack"||!Array.isArray(eff.nodes)||eff.nodes.length!==5||eff.requires||(eff.restrictions||[]).length) return null; const [t,f,g,l,k]=eff.nodes;
  if(!(t.op==="onAttack"&&f.op==="flip"&&J(P(f))===J({n:1})&&g.op==="gate"&&LAST("this_instance")(l)&&k.op==="prevent_damage"&&J(P(k))===J({source:{owner:"opp",from:"attacks"},tgt:"this",i:0}))) return null;
  if(J(P(g).g)!==J({subject:"own_player",predicate:"cmp",var:"heads",op:">=",value:1})||!keysIn(P(g),["g","src","gid"])) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+f.id,f.id+"|flow>"+g.id,g.id+"|then>"+l.id,l.id+"|flow>"+k.id].sort().join(",")) return null;
  if(cardTxt(c).indexOf(S_SH)<0) return null; const nn=[t,x43b(k.id,"shieldC",0)]; return rep(eff,nn,chain(nn)); }
/* ---- snipe z odrzuceniem Energii / z premią za dodatkową Energię: kształt wykonuje blok snipe (flow-cf11-32.js); tu tylko adapter ---- */
const plainA=x=>!x.flip&&!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"]);
const RE_SD=/^Discard all Energy from this Pokémon, and this attack does (\d+) damage to 1 of your opponent's Pokémon\.$/;
const okSnipeDisc=(x,kind)=>{ if(kind!=="attack"||!plainA(x)||x.condition||(x.effects||[]).length!==2||J(x.sentences.slice(1))!==J(["(Don't apply Weakness and Resistance for Benched Pokémon.)"])) return false; const m=RE_SD.exec(x.sentences[0]); if(!m) return false; const [a,b]=x.effects;
  return a.i===0&&a.target==="this_pokemon"&&a.action==="discard"&&a.what==="all_energy"&&keysIn(a,["i","sentence","target","action","what"])&&b.i===1&&b.target==="chosen"&&b.owner==="opp"&&b.action==="damage"&&b.n===+m[1]&&b.count===1&&keysIn(b,["i","sentence","target","owner","action","n","count","notes"]); };
const RE_SX=/^If this Pokémon has at least (\d+) extra Energy attached \(in addition to this attack's cost\), this attack also does (\d+) damage to 1 of your opponent's Benched Pokémon\.$/;
const okSnipeX=(x,kind)=>{ if(kind!=="attack"||!plainA(x)||(x.effects||[]).length!==1||J(x.sentences.slice(1))!==J(["(Don't apply Weakness and Resistance for Benched Pokémon.)"])) return false; const m=RE_SX.exec(x.sentences[0]); if(!m) return false; const e=x.effects[0], c=x.condition;
  return !!c&&J(c)===J({subject:"this_pokemon",predicate:"cmp",var:"extra_energy",op:">=",value:+m[1]})&&e.i===0&&e.target==="opp_bench"&&e.scope==="chosen"&&e.action==="damage"&&e.n===+m[2]&&e.count===1&&J(e.ignore)===J(["weakness","resistance"])&&keysIn(e,["i","sentence","target","scope","action","n","count","ignore","notes"]); };
/* ---- kształty, które silnik już wykonuje (kompilator ok), blokowane tylko przez adapter: dopasowanie po id szkicu + dokładnych zdaniach */
const ENG_OK={"T0487_01": ["Flip a coin until you get tails.", "Search your deck for a number of cards up to the number of heads and put them into your hand.", "Then, shuffle your deck."], "T0502_01": ["Flip a coin.", "If heads, search your deck for a card and put it into your hand.", "Then, shuffle your deck."], "T0846_01": ["Search your deck for a number of cards up to the number of your Benched Pokémon and put them into your hand.", "Then, shuffle your deck."], "T0876_01": ["Search your deck for up to 2 cards and put them into your hand.", "Then, shuffle your deck."], "T0562_01": ["If there are 3 or fewer cards in your deck, this attack does 200 more damage."], "T0601_01": ["If this Pokémon's remaining HP is 50 or less, this attack does 170 more damage."], "T0657_01": ["If your opponent's Active Pokémon has no Retreat Cost, this attack does 80 more damage."], "T0357_01": ["Discard all Energy from this Pokémon.", "During your opponent's next turn, they can't play any Item cards from their hand."]};
const okEng=(x,kind)=>kind==='attack'&&API.engIds&&API.engIds.has(x.id)&&ENG_OK[x.id]&&J(ENG_OK[x.id])===J(x.sentences);
const FUSE=[fuseFreeze,fuseNoAtkC,fuseShieldC], OKS=[okFreeze,okNoAtkC,okShieldC,okSnipeDisc,okSnipeX,okEng];
function ok(x,kind){ if(API.off||!x||!Array.isArray(x.effects)) return false; for(const f of OKS){ let r=false; try{ r=f(x,kind); }catch(e){ r=false; } if(r) return true; } return false; }
function fuse(c,eff){ if(!eff||!Array.isArray(eff.nodes)||API.off) return eff; for(const f of FUSE){ let r=null; try{ r=f(c,eff); }catch(e){ r=null; } if(r) return r; } return eff; }
function compile(prev,c,eff,src){ return prev(c,fuse(c,eff),src); }
const API={off:false,engIds:new Set(["T0562_01","T0601_01"]),ok,fuse,compile};
root.CF11T43B=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxc43b=fxCompile; fxCompile=function(c,eff,src){ return CF11T43B.compile(fxc43b,c,eff,src); }; }   /* noc43b */
FX_OPS.x43b=(n,k)=>{ const q=n.params||{}; return k==="attack"&&q.i===0&&["freeze","noAtkC","shieldC"].includes(q.k)&&Object.keys(q).every(x=>["k","i"].includes(x)); };
/* flow-cf11-43b-end */
