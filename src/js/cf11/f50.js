/* flow-cf11-50-start */
/* CardFlow 1.1g – Fala 5.0 (noc 24/25.12): dalszy przyrost szkiców Fali 2 wykonywanych przez silnik (łatka 50, nakładana PO 42).
   Dwie warstwy o tych samych kształtach: ok(x,kind) – adapter (v2, zdejmuje blokery TYLKO dla dokładnych kształtów i tekstów), fuse(c,eff) – silnik (węzły adaptera -> x50 / x42 / dp50).
   Dopasowanie ścisłe (keysIn + tekst karty): nieznane pole = brak fuzji = stary parser. Rodziny: millSelfN, coinMill, coinTails, selfTypes, stadium (przez x42 stadDisc), refAxe, gnawPara, sweep, toolDisc, cond (nazwa stanu), specE, typeE, drag, gust. */
(function(root){
"use strict";
const J=JSON.stringify, P=n=>n.params||{}, keysIn=(o,ok)=>Object.keys(o||{}).every(k=>ok.includes(k)), cardTxt=c=>{ try{ return J(c); }catch(e){ return ""; } };
const canon=v=>Array.isArray(v)?"["+v.map(canon).join(",")+"]":(v&&typeof v==="object")?"{"+Object.keys(v).sort().map(k=>J(k)+":"+canon(v[k])).join(",")+"}":J(v);
const deq=(a,b)=>canon(a)===canon(b);
const TN={F:"Fighting",R:"Fire",W:"Water",G:"Grass",L:"Lightning",P:"Psychic",D:"Darkness",M:"Metal",N:"Dragon"};
const x50=(id,k,extra,i)=>({id,cat:"effect",st:"ok",op:"x50",params:Object.assign({k},extra||{},i===undefined?{}:{i})});
const dp50=(id,o50,extra,i)=>({id,cat:"effect",st:"ok",op:"damage_plus",params:Object.assign({tgt:"opp_active",o50},extra||{},i===undefined?{}:{i})});   /* D-faza */
const x42=(id,k,i)=>({id,cat:"effect",st:"ok",op:"x42",params:{k,i}});
const edgesOf=eff=>(eff.edges||[]).map(e=>e.from+"|"+e.out+">"+e.to).sort().join(",");
const linEdges=N=>N.slice(1).map((n,i)=>N[i].id+"|flow>"+n.id).sort().join(",");
const mk=(eff,nodes)=>Object.assign({},eff,{nodes,edges:nodes.slice(1).map((n,i)=>({from:nodes[i].id,out:"flow",to:n.id}))});
const sameTxt=(x,arr)=>{ const S=(x.sentences||[]).map(String); return S.length===arr.length&&S.every((s,i)=>arr[i] instanceof RegExp?arr[i].test(s):arr[i]===s); };
const plain=x=>!x.flip&&!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"])&&!x.condition;
const isD=n=>n&&n.cat==="effect"&&n.op==="damage"&&P(n).tgt==="opp_active"&&keysIn(P(n),["n","tgt","mod"]);
const base0=(eff,kinds)=>eff&&kinds.includes(eff.kind)&&Array.isArray(eff.nodes)&&!eff.requires&&!(eff.restrictions||[]).length;
const trig=(n,kind)=>n&&n.cat==="trigger"&&n.op===(kind==="trainer"?"onPlay":"onAttack");
/* ===== adapter: ok(x,kind) – lista kształtów v2 =====  S = zdania (string|RegExp), E = efekty (funkcja m->tablica), kinds */
const OKS=[];
const okShape=o=>OKS.push(o);
function okV2(x,kind){ if(!x||!Array.isArray(x.effects)) return false;
  for(const F of OKS){ if(!F.kinds.includes(kind)) continue; if(!(F.plain?F.plain(x):plain(x))) continue; let m=null; if(F.m){ m=F.m(x); if(!m) continue; } if(!sameTxt(x,F.S(m))) continue; if(deq(x.effects,F.E(m))) return true; } return false; }
const mm=(re,x)=>re.exec((x.sentences||[])[0]||"");
/* T0103/T0373: Discard the top N cards of your deck */
okShape({kinds:["attack"],m:x=>mm(/^Discard the top (\d+) cards of your deck\.$/,x),S:m=>[m[0]],E:m=>[{i:0,sentence:0,target:"own_player",action:"discard",what:"top_of_deck",n:+m[1]}]});
/* T0467: Flip N coins. For each heads, discard the top card of your opponent's deck. */
okShape({kinds:["attack"],plain:x=>!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"])&&!x.condition&&x.flip&&Number.isInteger(x.flip.n)&&keysIn(x.flip,["n"]),
  m:x=>{ const a=/^Flip (\d+) coins\.$/.exec((x.sentences||[])[0]||""); return a&&x.flip&&x.flip.n===+a[1]?a:null; },S:m=>[m[0],"For each heads, discard the top card of your opponent's deck."],E:()=>[{i:0,sentence:1,target:"opp_player",action:"discard",what:"top_of_deck",n:1,scale:{per:"heads"}}]});
/* T0229: You may discard a Stadium in play. */
okShape({kinds:["attack"],S:()=>["You may discard a Stadium in play."],E:()=>[{i:0,sentence:0,target:"both_players",action:"discard",what:"stadium",may:true,notes:"Discard the Stadium in play."}]});
/* T0114: If a Stadium is in play, this attack does N more damage. Then, discard that Stadium. */
okShape({kinds:["attack"],plain:x=>!x.flip&&!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"]),
  m:x=>{ const a=/^If a Stadium is in play, this attack does (\d+) more damage\.$/.exec((x.sentences||[])[0]||""); return a&&deq(x.condition,{subject:"any",predicate:"in_play",kind:"Stadium"})?a:null; },S:m=>[m[0],"Then, discard that Stadium."],
  E:m=>[{i:0,sentence:0,target:"opp_active",action:"damage",n:+m[1],op:"+"},{i:1,sentence:1,target:"both_players",action:"discard",what:"stadium",after:0,timing:"after_damage"}]});
/* T0346: Discard a Stadium in play. If you can't, this attack does nothing. */
okShape({kinds:["attack"],S:()=>["Discard a Stadium in play.","If you can't, this attack does nothing."],E:()=>[{i:0,sentence:1,target:"this_pokemon",action:"attack_fails",timing:"before_damage",condition:{op:"NOT",args:[{subject:"stadium",predicate:"in_play",kind:"Stadium"}]},notes:"No Stadium in play: the attack does nothing."},{i:1,sentence:0,target:"both_players",action:"discard",what:"stadium",after:0}]});
/* T0308: Before doing damage, discard all Pokémon Tools from this Pokémon. If you can't discard any, this attack does nothing. */
okShape({kinds:["attack"],S:()=>["Before doing damage, discard all Pokémon Tools from this Pokémon.","If you can't discard any, this attack does nothing."],E:()=>[{i:0,sentence:1,target:"this_pokemon",action:"attack_fails",condition:{op:"NOT",args:[{subject:"this_pokemon",predicate:"tool_attached"}]},notes:"Evaluated before the discard: no Tool to discard.",timing:"before_damage"},{i:1,sentence:0,target:"this_pokemon",action:"discard",what:"all_tools",timing:"before_damage",after:0}]});
/* T0309: Before doing damage, discard all Pokémon Tools from opp Active. If you discarded a Tool in this way, opp Active is now Paralyzed. */
okShape({kinds:["attack"],S:()=>["Before doing damage, discard all Pokémon Tools from your opponent's Active Pokémon.","If you discarded a Pokémon Tool in this way, your opponent's Active Pokémon is now Paralyzed."],E:()=>[{i:0,sentence:0,target:"opp_active",action:"discard",what:"all_tools",timing:"before_damage"},{i:1,sentence:1,target:"opp_active",action:"status",cond:"Paralyzed",if_succeeded:0}]});
/* T0362: Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon. */
okShape({kinds:[],S:()=>["Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon."],E:()=>[{i:0,sentence:0,target:"all_pokemon",action:"discard",players:"opp",what:"all_tools"},{i:1,sentence:0,target:"all_pokemon",action:"discard",players:"opp",what:"all_energy",filter:"Special Energy"}]});
/* T0361: Megaton Blower */
okShape({kinds:["trainer"],S:()=>["Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon, and discard a Stadium in play."],E:()=>[{i:0,sentence:0,target:"all_pokemon",action:"discard",players:"opp",what:"all_tools"},{i:1,sentence:0,target:"all_pokemon",action:"discard",players:"opp",what:"all_energy",filter:"Special Energy"},{i:2,sentence:0,target:"both_players",action:"discard",what:"stadium",notes:"Discard a Stadium in play."}]});
/* T0384: Discard up to N Pokémon Tools from your opponent's Pokémon. */
okShape({kinds:[],m:x=>mm(/^Discard up to (\d+) Pokémon Tools from your opponent's Pokémon\.$/,x),S:m=>[m[0]],E:m=>[{i:0,sentence:0,target:"all_pokemon",action:"discard",players:"opp",what:"tool",n:+m[1],up_to:true}]});
/* T0031/T0039: damage isn't affected by Resistance / by any effects on opp Active */
okShape({kinds:["attack"],m:x=>{ const a=/^This attack's damage isn't affected by Resistance\.$/.exec((x.sentences||[])[0]||""); if(a) a.rs=1; const e=(x.effects||[])[0]; if(a&&e&&typeof e.notes==="string") a.notes=e.notes; return a&&a.notes?a:null; },S:m=>[m[0]],E:m=>[{i:0,sentence:0,target:"opp_active",action:"ignore_effects",ignore:["resistance"],notes:m.notes}]});
okShape({kinds:["attack"],m:x=>{ const a=/^This attack's damage isn't affected by any effects on your opponent's Active Pokémon\.$/.exec((x.sentences||[])[0]||""); const e=(x.effects||[])[0]; if(a&&e&&typeof e.notes==="string") a.notes=e.notes; return a&&a.notes?a:null; },S:m=>[m[0]],E:m=>[{i:0,sentence:0,target:"opp_active",action:"ignore_effects",notes:m.notes}]});
/* T0485/T0486: Flip a coin until you get tails. For each heads, discard the top card of your opponent's deck. */
okShape({kinds:[],plain:x=>!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"])&&!x.condition&&deq(x.flip,{n:"until_tails"}),
  m:x=>/^Flip a coin until you get tails\.$/.exec((x.sentences||[])[0]||""),S:m=>[m[0],"For each heads, discard the top card of your opponent's deck."],E:()=>[{i:0,sentence:1,target:"opp_player",action:"discard",what:"top_of_deck",n:1,scale:{per:"heads"}}]});
/* T0232/T0876: [You may] search your deck for up to N cards (dowolne) and put them into your hand. Then, shuffle your deck. (filtr „any”; stary parser bez tekstu) */
okShape({kinds:["attack"],m:x=>/^(You may s)earch your deck for up to (\d+) cards and put them into your hand\.$/.exec((x.sentences||[])[0]||""),S:m=>[m[0],"Then, shuffle your deck."],E:m=>[Object.assign({i:0,sentence:0,target:"own_player",action:"search_deck",n:+m[2],up_to:true,to:"hand"},m[1].length>1?{may:true}:{}),{i:1,sentence:1,target:"own_player",action:"shuffle_deck",who:"own",after:0}]});
/* T0502: Flip a coin. If heads, search your deck for a card and put it into your hand. Then, shuffle your deck. (fx.stroll) */
okShape({kinds:[],plain:x=>!x.requires&&!(x.restrictions||[]).length&&(!x.mode||x.mode==="if")&&x.when&&x.when.type==="on_use"&&keysIn(x.when,["type"])&&deq(x.flip,{n:1})&&deq(x.condition,{subject:"own_player",predicate:"cmp",var:"heads",op:">=",value:1}),
  m:x=>/^Flip a coin\.$/.exec((x.sentences||[])[0]||""),S:m=>[m[0],"If heads, search your deck for a card and put it into your hand.","Then, shuffle your deck."],E:()=>[{i:0,sentence:1,target:"own_player",action:"search_deck",n:1,to:"hand",notes:"Any card."},{i:1,sentence:2,target:"own_player",action:"shuffle_deck",who:"own",after:0}]});
function ok(x,kind){ if(API.off||!x) return false; try{ return okV2(x,kind); }catch(e){ return false; } }
/* ===== silnik: fuse(c,eff) ===== */
const FUSE=[];
/* wspólne: [t, (damage), X] */
function tail(eff,kinds,pos){ if(!base0(eff,kinds)||eff.nodes.length<2||eff.nodes.length>3) return null; const N=eff.nodes; if(!trig(N[0],eff.kind)) return null; if(edgesOf(eff)!==linEdges(N)) return null;
  if(N.length===2) return {t:N[0],d:null,x:N[1]}; if(eff.kind!=="attack"||!isD(N[1])) return null; return {t:N[0],d:N[1],x:N[2]}; }
/* T0103/T0373: millSelfN */
FUSE.push(function millSelfN(c,eff){ const L=tail(eff,["attack"]); if(!L) return null; const X=L.x, q=P(X); if(!(X.cat==="effect"&&X.op==="discard"&&q.what==="top_of_deck"&&q.tgt==="own_player"&&Number.isInteger(q.n)&&q.n>=2&&q.n<=10&&keysIn(q,["what","n","tgt","i"]))) return null;
  if(cardTxt(c).indexOf("Discard the top "+q.n+" cards of your deck.")<0) return null; const n=x50(X.id,"millSelfN",{n:q.n},q.i); return mk(eff,L.d?[L.t,L.d,n]:[L.t,n]); });
/* flip N + [damage] + X(scale) – moneta w węźle x50 (jak coinDiscN) */
function flipTail(eff){ if(!base0(eff,["attack"])) return null; const N=eff.nodes; if(N.length!==3&&N.length!==4) return null; const t=N[0], f=N[1], X=N[N.length-1], d=N.length===4?N[2]:null;
  if(!(trig(t,"attack")&&f.cat==="effect"&&f.op==="flip"&&X.cat==="effect"&&X.op==="discard")) return null; if(d&&!isD(d)) return null; if(edgesOf(eff)!==linEdges(N)) return null; const pf=P(f); if(!(Number.isInteger(pf.n)&&pf.n>=1&&pf.n<=6&&keysIn(pf,["n"]))) return null; return {t,d,X,n:pf.n}; }
FUSE.push(function coinMill(c,eff){ const L=flipTail(eff); if(!L) return null; const q=P(L.X); if(!(q.what==="top_of_deck"&&q.n===1&&q.tgt==="opp_player"&&canon(q.scale)===canon({per:"heads"})&&keysIn(q,["what","n","tgt","scale","i"]))) return null;
  if(cardTxt(c).indexOf("Flip "+L.n+" coins. For each heads, discard the top card of your opponent's deck.")<0) return null; const n=x50(L.X.id,"coinMill",{n:L.n},q.i); return mk(eff,L.d?[L.t,L.d,n]:[L.t,n]); });
FUSE.push(function coinTails(c,eff){ const L=flipTail(eff); if(!L) return null; const q=P(L.X); if(!(q.what==="energy"&&q.n===1&&q.tgt==="this"&&canon(q.scale)===canon({per:"tails"})&&keysIn(q,["what","n","tgt","scale","i"]))) return null;
  if(cardTxt(c).indexOf("Flip "+L.n+" coins. For each tails, discard an Energy from this Pokémon.")<0) return null; const n=x50(L.X.id,"coinTails",{n:L.n},q.i); return mk(eff,L.d?[L.t,L.d,n]:[L.t,n]); });
/* T0342: Discard a R Energy, a W Energy, and a L Energy from this Pokémon. */
FUSE.push(function selfTypes(c,eff){ if(!base0(eff,["attack"])||eff.nodes.length<3||eff.nodes.length>5) return null; const N=eff.nodes; if(!trig(N[0],"attack")||edgesOf(eff)!==linEdges(N)) return null; let d=null, D=N.slice(1); if(isD(D[0])){ d=D[0]; D=D.slice(1); } if(D.length<2||D.length>3) return null;
  const ts=[]; for(const n of D){ const q=P(n); if(!(n.cat==="effect"&&n.op==="discard"&&q.what==="energy"&&q.n===1&&q.tgt==="this"&&/^\{[GRWLPFDMN]\}$/.test(String(q.filter))&&keysIn(q,["what","n","filter","tgt","i"]))) return null; ts.push(q.filter[1]); }
  if(new Set(ts).size!==ts.length) return null; const nm=t=>"a {"+t+"} Energy"; const txt="Discard "+(ts.length===2?nm(ts[0])+" and "+nm(ts[1]):nm(ts[0])+", "+nm(ts[1])+", and "+nm(ts[2]))+" from this Pokémon.";
  if(cardTxt(c).indexOf(txt)<0) return null; const n=x50(D[0].id,"selfTypes",{ts:ts.map(t=>TN[t])},P(D[0]).i); return mk(eff,d?[N[0],d,n]:[N[0],n]); });
/* Stadion: discard{stadium} -> x42 stadDisc (kopia fx.stadDisc) w T0229 (may), T0114 (po bramce), T0346 (po obrażeniach), T0361 (Trener, osobno) */
FUSE.push(function stadium(c,eff){ if(!base0(eff,["attack"])) return null; const N=eff.nodes; const idx=N.findIndex(n=>n.cat==="effect"&&n.op==="discard"&&P(n).what==="stadium"); if(idx<0||N.filter(n=>n.op==="discard").length!==1) return null; const X=N[idx], q=P(X);
  if(!(q.tgt==="both_players"&&Number.isInteger(q.i)&&keysIn(q,["what","tgt","i","timing"]))) return null; const T=cardTxt(c);
  const kind=N.length===5&&N[1].op==="damage"&&N[2].op==="may"&&N[3]?"may":null;
  const txtOk=T.indexOf("You may discard a Stadium in play.")>=0||T.indexOf("Then, discard that Stadium.")>=0||T.indexOf("Discard a Stadium in play. If you can't, this attack does nothing.")>=0; if(!txtOk) return null;
  /* tylko trzy znane układy grafu */
  const e=edgesOf(eff), [a,b,c2,d2,e2,f2]=N; let okG=false;
  if(N.length===4&&a.op==="onAttack"&&b.op==="damage"&&c2.op==="may"&&d2===X&&e===[a.id+"|flow>"+b.id,b.id+"|flow>"+c2.id,c2.id+"|then>"+X.id].sort().join(",")&&T.indexOf("You may discard a Stadium in play.")>=0) okG=true;
  if(N.length===6&&a.op==="onAttack"&&b.op==="damage"&&c2.op==="gate"&&d2.op==="damage_plus"&&e2.op==="gate"&&f2===X&&e===[a.id+"|flow>"+b.id,b.id+"|flow>"+c2.id,c2.id+"|then>"+d2.id,c2.id+"|flow>"+e2.id,e2.id+"|then>"+X.id].sort().join(",")&&T.indexOf("Then, discard that Stadium.")>=0) okG=true;
  if(N.length===5&&a.op==="onAttack"&&b.op==="gate"&&c2.op==="attack_fails"&&d2.op==="damage"&&e2===X&&e===[a.id+"|flow>"+b.id,b.id+"|then>"+c2.id,b.id+"|flow>"+d2.id,d2.id+"|flow>"+X.id].sort().join(",")&&T.indexOf("If you can't, this attack does nothing.")>=0) okG=true;
  if(!okG) return null; const nodes=N.map(n=>n===X?x42(X.id,"stadDisc",q.i):(n.cat==="if"&&n.op==="gate"&&P(n).g&&P(n).g.subject==="any"&&P(n).g.predicate==="in_play"&&P(n).g.kind==="Stadium"&&keysIn(P(n).g,["subject","predicate","kind"])?Object.assign({},n,{params:Object.assign({},n.params,{g:{subject:"stadium",predicate:"in_play",kind:"Stadium"}})}):n)); return Object.assign({},eff,{nodes}); });
/* T0308: refAxe -> [t, damage, dp50 refAxe, x50 refAxeD] (kopia fx.refAxe: 0 obrażeń bez Narzędzia; Narzędzie odrzucone po ataku) */
FUSE.push(function refAxe(c,eff){ if(!base0(eff,["attack"])||eff.nodes.length!==5) return null; const [t,g,af,ds,d]=eff.nodes; if(!(trig(t,"attack")&&g.cat==="if"&&g.op==="gate"&&af.op==="attack_fails"&&ds.op==="discard"&&isD(d))) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+g.id,g.id+"|then>"+af.id,g.id+"|flow>"+ds.id,ds.id+"|flow>"+d.id].sort().join(",")) return null;
  if(canon(P(g).g)!==canon({op:"NOT",args:[{subject:"this_pokemon",predicate:"tool_attached"}]})||!keysIn(P(g),["g","src","gid"])) return null; const q=P(ds); if(!(q.what==="all_tools"&&q.tgt==="this"&&keysIn(q,["what","timing","tgt","i"])&&q.timing==="before_damage")) return null; if(!keysIn(P(af),["timing","tgt","i"])||P(af).tgt!=="this") return null;
  if(cardTxt(c).indexOf("Before doing damage, discard all Pokémon Tools from this Pokémon. If you can't discard any, this attack does nothing.")<0) return null;
  return mk(eff,[t,d,dp50(af.id,"refAxe",{},undefined),x50(ds.id,"refAxeD",{},q.i)]); });
/* T0309: [t, disc all_tools opp_active before, damage, did, status] -> [t, dp50 gnawP, damage, x50 paraIf] */
FUSE.push(function gnawPara(c,eff){ if(!base0(eff,["attack"])||eff.nodes.length!==5) return null; const [t,ds,d,di,st]=eff.nodes; if(!(trig(t,"attack")&&ds.op==="discard"&&isD(d)&&di.cat==="if"&&di.op==="did"&&st.op==="status")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+ds.id,ds.id+"|flow>"+d.id,d.id+"|flow>"+di.id,di.id+"|then>"+st.id].sort().join(",")) return null; const q=P(ds), qs=P(st);
  if(!(q.what==="all_tools"&&q.timing==="before_damage"&&q.tgt==="opp_active"&&keysIn(q,["what","timing","tgt","i"])&&P(di).ref===q.i&&keysIn(P(di),["ref","src"])&&qs.who==="opp"&&canon(qs.s)===canon(["paralyzed"])&&qs.tgt==="opp_active"&&keysIn(qs,["who","s","tgt","i"]))) return null;
  if(cardTxt(c).indexOf("If you discarded a Pokémon Tool in this way, your opponent's Active Pokémon is now Paralyzed.")<0) return null;
  return mk(eff,[t,dp50(ds.id,"gnawP",{},undefined),d,x50(st.id,"paraIf",{},qs.i)]); });
/* T0362 / T0361: sweep: Narzędzia i Energie specjalne wszystkich Pokémonów rywala (+ Stadion w T0361) */
FUSE.push(function sweep(c,eff){ if(!base0(eff,["trainer"])) return null; const N=eff.nodes, st=eff.kind==="trainer"; if(N.length!==(st?4:3)||!trig(N[0],eff.kind)||edgesOf(eff)!==linEdges(N)) return null; const [t,a,b,s]=N;
  const qa=P(a), qb=P(b); if(!(a.op==="discard"&&b.op==="discard"&&qa.what==="all_tools"&&qa.players==="opp"&&qa.tgt==="each_opp"&&keysIn(qa,["players","what","tgt","i"])&&qb.what==="all_energy"&&qb.filter==="Special Energy"&&qb.players==="opp"&&qb.tgt==="each_opp"&&keysIn(qb,["players","what","filter","tgt","i"]))) return null;
  if(eff.kind==="attack"?cardTxt(c).indexOf("Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon.")<0:cardTxt(c).indexOf("Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon, and discard a Stadium in play.")<0) return null;
  if(st&&!(s.op==="discard"&&P(s).what==="stadium"&&P(s).tgt==="both_players"&&keysIn(P(s),["what","tgt","i","notes"]))) return null; const n=x50(a.id,"sweep",{stad:st?1:0},qa.i); return mk(eff,[t,n]); });
/* T0384: toolDisc (kopia fx.toolDisc) */
FUSE.push(function toolDisc(c,eff){ return null; const L=tail(eff,["attack"]); if(!L) return null; const X=L.x, q=P(X); if(!(X.op==="discard"&&q.what==="tool"&&q.players==="opp"&&q.tgt==="each_opp"&&q.up_to===true&&Number.isInteger(q.n)&&q.n>=1&&q.n<=4&&keysIn(q,["players","what","n","up_to","tgt","i"]))) return null;
  if(cardTxt(c).indexOf("Discard up to "+q.n+" Pokémon Tools from your opponent's Pokémon.")<0) return null; const n=x50(X.id,"toolDisc",{n:q.n},q.i); return mk(eff,L.d?[L.t,L.d,n]:[L.t,n]); });
/* T0031/T0039: ignore_effects v2 {ignore:["resistance"]} / {} -> format silnika {what:"resistance"} / {} (case ignore_effects: noR / pierce; kopie fx.noR, fx.pierce) */
FUSE.push(function ignoreFx(c,eff){ if(!base0(eff,["attack"])||eff.nodes.length!==3) return null; const [t,d,g]=eff.nodes; if(!(trig(t,"attack")&&isD(d)&&g.cat==="effect"&&g.op==="ignore_effects"&&edgesOf(eff)===linEdges(eff.nodes))) return null; const q=P(g); if(q.tgt!=="opp_active"||!Number.isInteger(q.i)) return null;
  const T=cardTxt(c); let np; if(canon(q.ignore)===canon(["resistance"])&&keysIn(q,["ignore","tgt","i"])){ if(T.indexOf("This attack's damage isn't affected by Resistance.")<0) return null; np={what:"resistance",tgt:"opp_active",i:q.i}; }
  else if(q.ignore===undefined&&keysIn(q,["tgt","i"])){ if(T.indexOf("This attack's damage isn't affected by any effects on your opponent's Active Pokémon.")<0) return null; np={tgt:"opp_active",i:q.i}; } else return null;
  return mk(eff,[t,d,Object.assign({},g,{params:np})]); });
/* T0055: Switch in 1 of opp Benched ... This attack does N damage to the new Active Pokémon -> [t, damage, dp50 drag{n}] (kopia fx.drag: wybór człowieka przed atakiem, bot jak stary tor) */
FUSE.push(function drag(c,eff){ if(!base0(eff,["attack"])||eff.nodes.length!==3) return null; const [t,g,d]=eff.nodes; if(!(trig(t,"attack")&&g.cat==="effect"&&g.op==="gust"&&d.cat==="effect"&&d.op==="damage"&&P(d).tgt==="opp_active"&&keysIn(P(d),["n","tgt","mod","i"])&&edgesOf(eff)===linEdges(eff.nodes))) return null; const q=P(g), n=P(d).n;
  if(!(q.scope==="chosen"&&q.count===1&&q.tgt==="opp_bench_any"&&keysIn(q,["scope","count","tgt","i"])&&Number.isInteger(n)&&n>0&&(P(d).mod===""||P(d).mod===undefined))) return null;
  if(cardTxt(c).indexOf("Switch in 1 of your opponent's Benched Pokémon to the Active Spot. This attack does "+n+" damage to the new Active Pokémon.")<0) return null; return mk(eff,[t,d,dp50(g.id,"drag",{n},undefined)]); });
/* flip until tails + X(scale heads): T0485/T0486 (mill, wg tekstu), T0484 (Energie rywala, kopia fx.hyperW) */
FUSE.push(function coinUntil(c,eff){ if(!base0(eff,["attack"])) return null; const N=eff.nodes; if(N.length!==3&&N.length!==4) return null; const t=N[0], f=N[1], X=N[N.length-1], d=N.length===4?N[2]:null; if(!(trig(t,"attack")&&f.op==="flip"&&canon(P(f))===canon({until:"tails"})&&X.cat==="effect"&&X.op==="discard")) return null; if(d&&!isD(d)) return null; if(edgesOf(eff)!==linEdges(N)) return null; const q=P(X);
  if(!(canon(q.scale)===canon({per:"heads"})&&q.n===1&&keysIn(q,["what","n","scale","tgt","i"]))) return null; let k=null, T=null;
  if(false&&q.what==="top_of_deck"&&q.tgt==="opp_player"){ k="coinUntilMill"; T="Flip a coin until you get tails. For each heads, discard the top card of your opponent's deck."; }
  else if(q.what==="energy"&&q.tgt==="opp_active"){ k="coinUntilE"; T="Flip a coin until you get tails. For each heads, discard an Energy from your opponent's Active Pokémon."; } else return null;
  if(cardTxt(c).indexOf(T)<0) return null; const n=x50(X.id,k,{},q.i); return mk(eff,d?[t,d,n]:[t,n]); });
/* T0504: Flip a coin. If heads, switch 1 of opp Benched with their Active -> gust w gałęzi orła = x50 pullC (kopia fx.pullC; moneta nadal rzucana przez węzeł flip) */
FUSE.push(function pullC(c,eff){ return null; if(!base0(eff,["attack"])||eff.nodes.length!==4) return null; const [t,f,g,x]=eff.nodes; if(!(trig(t,"attack")&&f.op==="flip"&&canon(P(f))===canon({n:1})&&g.cat==="if"&&g.op==="gate"&&x.cat==="effect"&&x.op==="gust")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+f.id,f.id+"|flow>"+g.id,g.id+"|then>"+x.id].sort().join(",")) return null; if(canon(P(g).g)!==canon({subject:"own_player",predicate:"cmp",var:"heads",op:">=",value:1})||!keysIn(P(g),["g","src","gid"])) return null; const q=P(x);
  if(!(q.scope==="chosen"&&q.count===1&&q.tgt==="opp_bench_any"&&keysIn(q,["scope","count","tgt","i"]))) return null; if(cardTxt(c).indexOf("Flip a coin. If heads, switch 1 of your opponent's Benched Pokémon with their Active Pokémon.")<0) return null;
  return Object.assign({},eff,{nodes:[t,f,g,x50(x.id,"pullC",{},q.i)]}); });
/* T0388: Draw N cards from the bottom of your deck (kopia fx.botDraw) */
FUSE.push(function botDraw(c,eff){ return null; const L=tail(eff,["attack"]); if(!L||L.d) return null; const X=L.x, q=P(X); if(!(X.op==="move_cards"&&q.to==="hand"&&q.from==="bottom_of_deck"&&q.tgt==="own_player"&&Number.isInteger(q.n)&&q.n>=1&&q.n<=10&&keysIn(q,["to","n","from","tgt","i"]))) return null;
  if(cardTxt(c).indexOf("Draw "+q.n+" cards from the bottom of your deck.")<0) return null; return mk(eff,[L.t,x50(X.id,"botDraw",{n:q.n},q.i)]); });
/* skala po Koszcie Wycofania {C} Aktywnego rywala (T0214 x, T0224 +, T0223 -) i po znacznikach obrażeń tego Pokémona (T0129 -) */
FUSE.push(function scaleRc(c,eff){ if(!base0(eff,["attack"])) return null; const N=eff.nodes; if(N.length<2||N.length>3||!trig(N[0],"attack")||edgesOf(eff)!==linEdges(N)) return null; const X=N[N.length-1], q=P(X); let m;
  if(N.length===2&&X.op==="damage_v11"&&(q.op==="x"||q.op==="-")) m=q.op; else if(N.length===3&&X.op==="damage_plus_v11"&&q.op==="+"&&N[1].op==="damage"&&isD(N[1])&&P(N[1]).mod==="+") m="+"; else return null;
  if(!(q.tgt==="opp_active"&&q.mod===q.op&&Number.isInteger(q.n)&&q.n>=10&&keysIn(q,["n","op","scale","tgt","mod","i"]))) return null; const T=cardTxt(c);
  if(canon(q.scale)===canon({per:"retreat_cost",subject:"opp_active",filter:"{C}"})){ if(T.indexOf("This attack does "+q.n+(m==="x"?" damage":m==="+"?" more damage":" less damage")+" for each {C} in your opponent's Active Pokémon's Retreat Cost.")<0) return null;
    const d=dp50(X.id,"rc",{n:q.n,m},q.i); return mk(eff,m==="+"?[N[0],N[1],d]:[N[0],d]); }
  if(m==="-"&&canon(q.scale)===canon({per:"damage_counters",subject:"this_pokemon"})){ if(T.indexOf("This attack does "+q.n+" less damage for each damage counter on this Pokémon.")<0) return null; return mk(eff,[N[0],dp50(X.id,"lessD",{n:q.n},q.i)]); }
  return null; });
/* T0056: This attack also does N damage to each of your Benched Pokémon (fx.selfBA; bez Słabości/Odporności) */
FUSE.push(function selfBA(c,eff){ const L=tail(eff,["attack"]); if(!L||!L.d) return null; const X=L.x, q=P(X); if(!(X.op==="damage_v11"&&q.scope==="each"&&q.tgt==="my_bench_each"&&q.mod===""&&canon(q.ignore)===canon(["weakness","resistance"])&&Number.isInteger(q.n)&&q.n>=10&&keysIn(q,["scope","n","ignore","tgt","mod","i"]))) return null;
  if(cardTxt(c).indexOf("This attack also does "+q.n+" damage to each of your Benched Pokémon.")<0) return null; return mk(eff,[L.t,L.d,x50(X.id,"selfBA",{n:q.n},q.i)]); });
/* T0232: You may search ... Then shuffle: tasowanie wisi poza gałęzią „may” – przenosimy je do gałęzi „then” (po wyszukaniu; bez wyszukania talia nie jest tasowana) */
FUSE.push(function mayShuf(c,eff){ if(!base0(eff,["attack"])||eff.nodes.length!==6) return null; const [t,d,m,cc,mv,sh]=eff.nodes; if(!(trig(t,"attack")&&isD(d)&&m.cat==="if"&&m.op==="may"&&cc.op==="choose_cards"&&mv.op==="move_card"&&sh.op==="shuffle_deck")) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+d.id,d.id+"|flow>"+m.id,m.id+"|then>"+cc.id,cc.id+"|flow>"+mv.id,m.id+"|flow>"+sh.id].sort().join(",")) return null; const q=P(cc);
  if(!(q.who==="me"&&q.zone==="deck"&&q.filter==="any"&&q.min===0&&Number.isInteger(q.max)&&q.max>=2&&q.max<=3&&keysIn(q,["who","zone","filter","min","max","out","i"])&&canon(P(mv))===canon({ref:"$sel",to:"hand",i:P(mv).i})&&canon(P(sh))===canon({who:"me",i:P(sh).i}))) return null;
  if(cardTxt(c).indexOf("You may search your deck for up to "+q.max+" cards and put them into your hand.")<0) return null;
  return Object.assign({},eff,{edges:[{from:t.id,out:"flow",to:d.id},{from:d.id,out:"flow",to:m.id},{from:m.id,out:"then",to:cc.id},{from:cc.id,out:"flow",to:mv.id},{from:mv.id,out:"flow",to:sh.id}]}); });
/* bramki: nazwa stanu v2 (cond:"Poisoned") -> condition:"poisoned" rozumiane przez rdzeń bramek */
const STN={Poisoned:"poisoned",Burned:"burned",Asleep:"asleep",Confused:"confused",Paralyzed:"paralyzed"};
FUSE.push(function condName(c,eff){ if(!base0(eff,["attack"])) return null; let ch=false; const nodes=eff.nodes.map(n=>{ if(!(n.cat==="if"&&n.op==="gate")) return n; const g=P(n).g; if(!(g&&g.predicate==="has_special_condition"&&Object.prototype.hasOwnProperty.call(STN,g.cond)&&keysIn(g,["subject","predicate","cond"])&&(g.subject==="opp_active"||g.subject==="this_pokemon"))) return n;
    ch=true; return Object.assign({},n,{params:Object.assign({},n.params,{g:{subject:g.subject,predicate:"has_special_condition",condition:STN[g.cond]}})}); }); return ch?Object.assign({},eff,{nodes}):null; });
/* bonus warunkowy liczony w D-fazie: [t, damage(+), gate, damage_plus] -> [t, damage, dp50 cond] */
function condBonus(c,eff,gOk,txt,mkq){ if(!base0(eff,["attack"])||eff.nodes.length!==4) return null; const [t,d,g,dp]=eff.nodes; if(!(trig(t,"attack")&&d.op==="damage"&&P(d).tgt==="opp_active"&&P(d).mod==="+"&&g.cat==="if"&&g.op==="gate"&&dp.op==="damage_plus"&&P(dp).tgt==="opp_active"&&keysIn(P(dp),["n","tgt","i"])&&Number.isInteger(P(dp).n))) return null;
  if(edgesOf(eff)!==[t.id+"|flow>"+d.id,d.id+"|flow>"+g.id,g.id+"|then>"+dp.id].sort().join(",")||!keysIn(P(g),["g","src","gid"])) return null; const r=gOk(P(g).g); if(!r) return null; if(cardTxt(c).indexOf(txt(r,P(dp).n))<0) return null; return mk(eff,[t,d,dp50(dp.id,"cond",Object.assign({n:P(dp).n},mkq(r)),P(dp).i)]); }
FUSE.push(function specE(c,eff){ return condBonus(c,eff,g=>deq(g,{subject:"this_pokemon",predicate:"has_energy",type:"Special"})?1:0,(r,n)=>"If this Pokémon has any Special Energy attached, this attack does "+n+" more damage.",()=>({cc:"specE"})); });
FUSE.push(function typeE(c,eff){ return condBonus(c,eff,g=>g&&g.subject==="own_player"&&g.predicate==="cmp"&&g.var==="energy_count"&&g.op===">="&&Number.isInteger(g.value)&&g.value>=1&&g.value<=8&&g.filter&&/^[GRWLPFDMN]$/.test(g.filter.type)&&keysIn(g.filter,["type"])&&keysIn(g,["subject","predicate","var","op","value","filter","notes"])?g:0,
  (g,n)=>"If you have at least "+g.value+" {"+g.filter.type+"} Energy in play, this attack does "+n+" more damage.",g=>({cc:"typeE",t:TN[g.filter.type],min:g.value})); });
function fuse(c,eff){ if(!eff||!Array.isArray(eff.nodes)||API.off) return eff; for(const f of FUSE){ let r=null; try{ r=f(c,eff); }catch(e){ r=null; } if(r) return r; } return eff; }
function compile(prev,c,eff,src){ return prev(c,fuse(c,eff),src); }
const KS=["selfBA","coinUntilMill","coinUntilE","pullC","botDraw","paraIf","millSelfN","coinMill","coinTails","selfTypes","refAxeD","sweep","toolDisc"];
const API={off:false,ok,fuse,compile,KS,FUSE};
root.CF11T50=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fxc50=fxCompile; fxCompile=function(c,eff,src){ return CF11T50.compile(fxc50,c,eff,src); }; }   /* 5.0: fuzje kształtów v2 -> x50 / dp50 / x42 */
FX_OPS.x50=(n,k)=>{ const q=n.params||{}; if(!(k==="attack"||(k==="trainer"&&["millSelfN","sweep"].includes(q.k)))||!Number.isInteger(q.i)||!CF11T50.KS.includes(q.k)) return false;
  const ks=["k","i"].concat(["millSelfN","coinMill","coinTails","toolDisc","botDraw","selfBA"].includes(q.k)?["n"]:q.k==="selfTypes"?["ts"]:q.k==="sweep"?["stad"]:[]);
  if(!Object.keys(q).every(x=>ks.includes(x))) return false; if(["millSelfN","coinMill","coinTails","toolDisc","botDraw"].includes(q.k)&&!(Number.isInteger(q.n)&&q.n>=1&&q.n<=10)) return false; if(q.k==="selfBA"&&!(Number.isInteger(q.n)&&q.n>=10&&q.n<=200)) return false; if(q.k==="selfTypes"&&!(Array.isArray(q.ts)&&q.ts.length>=2&&q.ts.length<=3&&q.ts.every(t=>typeof t==="string"))) return false; return true; };
{ const dpp50=FX_OPS.damage_plus; FX_OPS.damage_plus=(n,k)=>{ const q=n.params||{}; if(q.o50!==undefined){ if(!(k==="attack"&&q.tgt==="opp_active")) return false; const ks=["tgt","o50"].concat(q.o50==="cond"?["i","n","cc","t","min"]:q.o50==="drag"?["n"]:q.o50==="rc"?["i","n","m"]:q.o50==="lessD"?["i","n"]:[]);
    if(!Object.keys(q).every(x=>ks.includes(x))) return false; if(q.o50==="refAxe") return true; if(q.o50==="drag") return Number.isInteger(q.n)&&q.n>0; if(q.o50==="rc") return Number.isInteger(q.i)&&Number.isInteger(q.n)&&["x","+","-"].includes(q.m); if(q.o50==="lessD") return Number.isInteger(q.i)&&Number.isInteger(q.n); if(q.o50==="gnawP") return true; if(q.o50==="cond") return Number.isInteger(q.i)&&Number.isInteger(q.n)&&(q.cc==="specE"||(q.cc==="typeE"&&typeof q.t==="string"&&Number.isInteger(q.min))); return false; } return dpp50(n,k); }; }   /* 5.0: D-faza (o50) */
/* flow-cf11-50-end */
