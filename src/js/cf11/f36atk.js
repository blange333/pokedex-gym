/* flow-cf11-36atk-start */
/* CardFlow 1.1g – Fala 3.6 (atk): nowe predykaty bramek wykonywane przez silnik.
   has_energy{name}: Energia o danej nazwie wśród kart dołączonych do Pokémona (S.att). Tylko "Team Rocket's Energy" (S74).
   in_zone{zone:"discard", filter:"Pokemon with X Ability", min:N} dla gracza: liczba Pokémonów ze zdolnością X na kupce >= N (S117, S120; stary tor: fx.discAb / fx.matcha).
   Ścisłe dopasowanie: nieznane pole = odrzucenie bramki = stary parser. */
(function(root){
"use strict";
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const KEYS=["subject","predicate","notes"];
const abName=f=>{ const m=/^Pokemon with (.{1,40}) Ability$/.exec(String(f||"")); return m?m[1]:null; };
function install(CF){ if(!CF||!CF.GATE_PRED) return;
  const he=CF.GATE_PRED.has_energy; if(he&&!he.n36){ const ok=["type","name"];
    CF.GATE_PRED.has_energy={n36:1,kinds:he.kinds,
      check:g=>{ if(!has(g,"name")) return he.check(g); if(has(g,"type")) return "has_energy name+type"; for(const k of Object.keys(g)) if(!KEYS.includes(k)&&!ok.includes(k)) return "nieznane pole "+k; return g.name==="Team Rocket's Energy"?"":"has_energy name "+g.name; },
      ev:(x,S,g,env)=>{ if(!has(g,"name")) return he.ev(x,S,g,env); return !!S&&Array.isArray(S.att)&&S.att.some(c=>c&&c.n===g.name); }}; }
  const iz=CF.GATE_PRED.in_zone; if(iz&&!iz.n36){
    CF.GATE_PRED.in_zone={n36:1,kinds:["mon","player"],
      check:(g,kind)=>{ if(kind!=="player") return iz.check(g,kind); for(const k of Object.keys(g)) if(!KEYS.includes(k)&&!["zone","filter","min"].includes(k)) return "nieznane pole "+k;
        if(g.zone!=="discard") return "in_zone player zone "+g.zone; if(!abName(g.filter)) return "in_zone filter "+g.filter; return Number.isInteger(g.min)&&g.min>=1&&g.min<=20?"":"in_zone min"; },
      ev:(x,S,g,env)=>{ if(g.zone!=="discard"||!has(g,"filter")) return iz.ev(x,S,g,env); const a=abName(g.filter); if(!a||!S||!Array.isArray(S.discard)) return false;
        return S.discard.filter(c=>c&&c.c==="P"&&(c.ab||[]).some(b=>b.n===a)).length>=g.min; }}; }
}

/* ---- fuzje kształtów v2 → x36 (skutki wykonuje kopia gałęzi STAREGO toru) ---- */
const J=JSON.stringify, P=n=>n.params||{}, keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k)), cardTxt=c=>{ try{ return J(c); }catch(e){ return ""; } };
const x36=(id,k,extra,i)=>({id,cat:"effect",st:"ok",op:"x36",params:Object.assign({k},extra||{},{i})});
const rep=(eff,nodes,edges)=>Object.assign({},eff,{nodes,edges});
const edgesOf=eff=>(eff.edges||[]).map(e=>e.from+"|"+e.out+">"+e.to).sort().join(",");
/* S120 Matcha Spin: gate{own_player in_zone discard „Pokemon with X Ability” min N} → counters_v11{opp, each_opp, n} ⇒ x36 matcha (fx.matcha starego toru: log „bez efektu” przy braku progu zostaje) */
function fuseMatcha(c,eff){ if(eff.kind!=="attack"||!c||!Array.isArray(eff.nodes)||eff.nodes.length!==3) return null; const [t,g,d]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onAttack"&&g.cat==="if"&&g.op==="gate"&&d.cat==="effect"&&d.op==="counters_v11")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+g.id,g.id+"|then>"+d.id].sort().join(",")||eff.requires||(eff.restrictions||[]).length) return null;
  const gg=P(g).g, q=P(d); if(!gg||!keysIn(P(g),["g","src","gid"])||!keysIn(gg,["subject","predicate","zone","filter","min"])||gg.subject!=="own_player"||gg.predicate!=="in_zone"||gg.zone!=="discard"||!Number.isInteger(gg.min)) return null;
  const ab=abName(gg.filter); if(!ab||!(q.players==="opp"&&q.tgt==="each_opp"&&Number.isInteger(q.n)&&q.n>=1&&q.n<=12&&keysIn(q,["players","n","tgt","i"]))) return null;
  const T=cardTxt(c), re=new RegExp("If you have "+gg.min+" or more Pokémon that have the "+ab.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+" Ability in your discard pile, place "+q.n+" damage counters on each of your opponent's Pokémon");
  if(!re.test(T)) return null;
  return rep(eff,[t,x36(d.id,"matcha",{n:gg.min,ab,c:q.n},q.i)],[{from:t.id,out:"flow",to:d.id}]); }
/* b0_18 Feather Rondo: damage_plus_v11{scale bench_count both_players + notes}: pole `notes` to komentarz szkicu – usuwane tylko przy dokładnym kształcie i tekście karty */
function fuseRondo(c,eff){ if(eff.kind!=="attack"||!c||!Array.isArray(eff.nodes)) return null; const d=eff.nodes.find(n=>n.op==="damage_plus_v11"); if(!d) return null; const q=P(d), sc=q.scale;
  if(!sc||!(sc.per==="bench_count"&&sc.subject==="both_players"&&typeof sc.notes==="string"&&keysIn(sc,["per","subject","notes"])&&Number.isInteger(q.n)&&q.n>=10&&q.tgt==="opp_active"&&keysIn(q,["n","op","tgt","mod","scale","i"]))) return null;
  if(!new RegExp("does "+q.n+" more damage for each Benched Pokémon \\(both yours and your opponent's\\)").test(cardTxt(c))) return null;
  return Object.assign({},eff,{nodes:eff.nodes.map(n=>n===d?Object.assign({},n,{params:Object.assign({},q,{scale:{per:sc.per,subject:sc.subject}})}):n)}); }
/* S33 Metallic Hammer / S189 Riotous Blasting: [damage, may{koszt: odrzuć Energię z siebie}, did → damage_plus] ⇒ [damage, damage_plus{o36}]. Pytanie człowieka (ynPick), decyzję bota i samo odrzucenie Energii nadal wykonuje stary tor (fx.optDE);
   przy fx={} (flow) stary tor pomija odrzucenie, więc robi je węzeł damage_plus{o36} (kopia gałęzi fx.optDE: discAtt, log, ruling) i dolicza premię (bez premii tylko gdy pytanie zadane i odrzucone: a._ask && !a._optY). */
const TN={F:"Fighting",R:"Fire",W:"Water",G:"Grass",L:"Lightning",P:"Psychic",D:"Darkness",M:"Metal",N:"Dragon"};
function fuseOptDE(c,eff){ if(eff.kind!=="attack"||!c||!Array.isArray(eff.nodes)||eff.nodes.length!==6||eff.requires||(eff.restrictions||[]).length) return null; const [t,d,m,k,di,dp]=eff.nodes;
  if(!(t.cat==="trigger"&&t.op==="onAttack"&&d.op==="damage"&&d.cat==="effect"&&m.cat==="if"&&m.op==="may"&&k.cat==="cost"&&k.op==="discard_energy"&&di.cat==="if"&&di.op==="did"&&dp.cat==="effect"&&dp.op==="damage_plus")) return null;   /* kształt PO fxPre: discard{this} ⇒ discard_energy{from:self} */
  if(edgesOf(eff)!==[t.id+"|flow>"+d.id,d.id+"|flow>"+m.id,m.id+"|then>"+k.id,m.id+"|flow>"+di.id,di.id+"|then>"+dp.id].sort().join(",")) return null;
  const kq=P(k), dq=P(dp), bq=P(d); if(!(kq.from==="self"&&dq.tgt==="opp_active"&&Number.isInteger(dq.n)&&dq.n>=10&&dq.n<=300&&keysIn(dq,["n","tgt","i"])&&keysIn(bq,["n","mod","tgt"])&&keysIn(P(m),["prompt","i","src"])&&keysIn(P(di),["ref","src"]))) return null;
  const T=cardTxt(c); let ok=false;
  if(kq.n===99&&!has(kq,"type")&&keysIn(kq,["from","n","i"])) ok=T.indexOf("You may discard all Energy from this Pokémon and have this attack do "+dq.n+" more damage")>=0;
  else if(Number.isInteger(kq.n)&&kq.n>=1&&kq.n<99&&/^\{[A-Z]\}$/.test(String(kq.type))&&keysIn(kq,["from","n","type","i"])) ok=T.indexOf("You may discard "+kq.n+" "+kq.type+" Energy from this Pokémon and have this attack do "+dq.n+" more damage")>=0;
  if(!ok||(has(kq,"type")&&!TN[String(kq.type)[1]])) return null;
  return rep(eff,[t,d,Object.assign({},dp,{params:{n:dq.n,tgt:"opp_active",i:dq.i,o36:1,dn:kq.n,dty:has(kq,"type")?TN[String(kq.type)[1]]:null}})],[{from:t.id,out:"flow",to:d.id},{from:d.id,out:"flow",to:dp.id}]); }
/* S95 Goldeen Whirlpool: [flip, damage, gate orzeł, discard{energy,opp_active}] ⇒ [damage, x36 coinDisc] (kopia gałęzi fx.coinDisc: moneta tylko gdy Aktywny rywala przeżył i ma Energię, wybór Energii przez człowieka, discE) */
function fuseCoinDisc(c,eff){ if(eff.kind!=="attack"||!c||!Array.isArray(eff.nodes)||eff.nodes.length!==5||eff.requires||(eff.restrictions||[]).length) return null; const [t,f,d,g,x]=eff.nodes;
  if(!(t.op==="onAttack"&&f.op==="flip"&&f.cat==="effect"&&d.op==="damage"&&g.cat==="if"&&g.op==="gate"&&x.cat==="effect"&&x.op==="discard")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+f.id,f.id+"|flow>"+d.id,d.id+"|flow>"+g.id,g.id+"|then>"+x.id].sort().join(",")) return null;
  const q=P(x), gg=P(g).g; if(!(q.what==="energy"&&q.n===1&&q.tgt==="opp_active"&&keysIn(q,["what","n","tgt","i"])&&J(P(f))==='{"n":1}'&&gg&&gg.subject==="own_player"&&gg.predicate==="cmp"&&gg.var==="heads"&&gg.op===">="&&gg.value===1&&keysIn(gg,["subject","predicate","var","op","value"]))) return null;
  if(!/Flip a coin\. If heads, discard an Energy from your opponent's Active Pokémon/.test(cardTxt(c))) return null;
  return rep(eff,[t,d,x36(x.id,"coinDisc",{},q.i)],[{from:t.id,out:"flow",to:d.id},{from:d.id,out:"flow",to:x.id}]); }   /* rzut i bramka znikają: stary tor rzuca monetą tylko gdy Aktywny rywala przeżył i ma Energię (RNG!) */
const FUSE=[fuseRondo,fuseOptDE,fuseCoinDisc]   /* fuseMatcha (S120) wyłączona: brak dowodu efektu u bota (bot nie wybiera ataku Matcha Spin w harnessie) – zostaje stary tor */;
function fuse(c,eff){ if(!eff||!Array.isArray(eff.nodes)||API.off) return eff; for(const f of FUSE){ let r=null; try{ r=f(c,eff); }catch(e){ r=null; } if(r) return r; } return eff; }
function compile(prev,c,eff,src){ return prev(c,fuse(c,eff),src); }
const API={off:false,install,abName,fuse,compile,fuseMatcha,fuseRondo,fuseOptDE,fuseCoinDisc};
root.CF11T36ATK=API;
if(typeof window!=="undefined"||root.CF11) install(root.CF11);
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxc36=fxCompile; fxCompile=function(c,eff,src){ return CF11T36ATK.compile(fxc36,c,eff,src); }; }   /* 3.6atk: fuzje kształtów v2 -> x36 */
FX_OPS.x36=(n,k)=>{ const q=n.params||{}; if(k!=="attack"||!Number.isInteger(q.i)) return false; if(q.k==="matcha") return Number.isInteger(q.n)&&q.n>=1&&q.n<=20&&Number.isInteger(q.c)&&q.c>=1&&q.c<=12&&typeof q.ab==="string"&&q.ab.length>0&&Object.keys(q).every(x=>["k","n","ab","c","i"].includes(x)); if(q.k==="coinDisc") return Object.keys(q).every(x=>["k","i"].includes(x)); return false; };
{ const dp36=FX_OPS.damage_plus; FX_OPS.damage_plus=(n,k)=>{ const q=n.params||{}; if(q.o36===1) return k==="attack"&&q.tgt==="opp_active"&&Number.isInteger(q.n)&&Number.isInteger(q.i)&&Number.isInteger(q.dn)&&q.dn>=1&&(q.dty===null||typeof q.dty==="string")&&Object.keys(q).every(x=>["n","tgt","i","o36","dn","dty"].includes(x)); return dp36(n,k); }; }   /* 3.6atk: premia optDE (flag o36) */
/* flow-cf11-36atk-end */
